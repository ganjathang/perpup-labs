// Runs checker.wasm on one file. Works in a worker, on a page and in Node.
//
// The checker needs more call stack than a page gets (about 1 MiB, not adjustable). When its stack
// is used up it asks the host for a new one. Three ways to give it one:
//   "suspend"  The running call is put aside and the next one starts on an empty stack
//              (WebAssembly.Suspending, Chromium and WebKit).
//   "helpers"  Helper workers on shared memory, each with its own stack. For browsers without the
//              first way. Needs a page that is cross-origin isolated. Used only for a file that
//              did not fit on one stack, because the helpers cost time and memory.
//   "none"     No new stack. Very deep proofs then end as "could not be checked".

const PAGE = 65536;
const MAX_PAGES = 65536;
const [IDLE, CALLED, FINISHED, BROKEN, REFUSED, LEAVE] = [0, 1, 2, 3, 4, 5];
const HELPERS = 40;
/** Stack requests answered on the current stack before one is passed on. Firefox workers have about 2 MiB. */
const REQUESTS_PER_HELPER = 12;

export function stackWay() {
  if (typeof WebAssembly.Suspending === "function") return "suspend";
  return globalThis.crossOriginIsolated && typeof Worker === "function" ? "helpers" : "none";
}

/** Sections of a wasm file as [id, start, content start, end]. */
function sections(bytes) {
  const number = (at) => {
    let value = 0, shift = 0, byte;
    do { byte = bytes[at++]; value += (byte & 127) * 2 ** shift; shift += 7; } while (byte > 127);
    return [value, at];
  };
  const found = [];
  for (let at = 8; at < bytes.length;) {
    const [length, content] = number(at + 1);
    found.push([bytes[at], at, content, content + length, number]);
    at = content + length;
  }
  return found;
}

/** Position of the limits of the imported memory: flag byte, then the initial page count. */
function memoryImport(bytes) {
  const [, , start, , number] = sections(bytes).find(([id]) => id === 2);
  let [count, at] = number(start);
  for (; count > 0; count--) {
    for (let i = 0; i < 2; i++) { const [length, text] = number(at); at = text + length; }
    const kind = bytes[at++];
    if (kind === 2) return { flag: at, pages: number(at + 1)[0] };
    if (kind !== 0) throw new Error("unexpected import in the checker");
    at = number(at)[1];
  }
  throw new Error("the checker does not import its memory");
}

/** The same code with a memory that several workers may use. `copy` leaves out the start data,
 *  which must be written only once. */
function sharedCode(bytes, flag, copy) {
  const shared = bytes.slice();
  shared[flag] = 3;
  if (!copy) return shared;
  const [, from, , to] = sections(shared).find(([id]) => id === 11);
  const out = new Uint8Array(shared.length - (to - from));
  out.set(shared.subarray(0, from));
  out.set(shared.subarray(to), from);
  return out;
}

/** nanoda refused inside a helper. Its reason stands in the shared memory. */
class HelperRefusal extends Error {}
const isRefusal = (trap) => trap instanceof HelperRefusal || (trap instanceof WebAssembly.RuntimeError && /unreachable/i.test(trap.message));

/** Hands a task to helper `index` and waits. Used by the first worker and by the helpers. */
function passOn(exports, slots, index, task) {
  if (index >= HELPERS) throw new RangeError("the proof needs more call stack than all helpers have");
  const slot = index * 4;
  slots[slot + 1] = task;
  slots[slot + 2] = exports.__stack_pointer.value;
  Atomics.store(slots, slot, CALLED);
  Atomics.notify(slots, slot);
  Atomics.wait(slots, slot, CALLED);
  const state = Atomics.load(slots, slot);
  Atomics.store(slots, slot, IDLE);
  if (state === REFUSED) throw new HelperRefusal("refused in a helper");
  if (state !== FINISHED) throw new RangeError("a helper ran out of call stack or stopped");
}

function requests(exports, slots, next) {
  let nested = 0;
  return (task) => {
    if (nested >= REQUESTS_PER_HELPER) return passOn(exports(), slots, next, task);
    nested++;
    exports().run_task(task);
    nested--;
  };
}

/** Body of a helper worker. Serves one check, until the owner says to leave; the worker can then serve the next. */
export function serveAsHelper({ module, memory, slots, index }) {
  let exports;
  const instance = new WebAssembly.Instance(module, {
    env: { memory },
    host: { progress() {}, new_stack: (task) => ask(task) },
  });
  exports = instance.exports;
  let ask;
  const slot = index * 4;
  postMessage("ready");
  for (;;) {
    Atomics.wait(slots, slot, IDLE);
    if (Atomics.load(slots, slot) === LEAVE) return;
    if (Atomics.load(slots, slot) !== CALLED) continue;
    let state = BROKEN;
    try {
      ask = requests(() => exports, slots, index + 1);
      exports.__stack_pointer.value = slots[slot + 2];
      exports.run_task(slots[slot + 1]);
      state = FINISHED;
    } catch (trap) {
      if (isRefusal(trap)) state = REFUSED;
    }
    Atomics.store(slots, slot, state);
    Atomics.notify(slots, slot);
    // Wait until the caller has read the state, so that the same call is not served twice.
    Atomics.wait(slots, slot, state);
  }
}

/** Sends each helper its message and waits for all of them to answer. */
const tellHelpers = (workers, message) => Promise.all(workers.map((worker, index) => new Promise((resolve, reject) => {
  worker.onmessage = () => resolve();
  worker.onerror = (e) => reject(new Error(`helper worker: ${e.message}`));
  worker.postMessage(message(index));
})));

/** Workers with the helper script loaded. From then on they need no network. */
async function spawnHelpers(helperUrl) {
  const workers = Array.from({ length: HELPERS }, () => new Worker(helperUrl, { type: "module" }));
  await tellHelpers(workers, () => null);
  return workers;
}

/** Puts the helpers to work on one memory. `stop` ends them, or only their work when they are held. */
async function startHelpers(module, memory, helperUrl, held) {
  const slots = new Int32Array(new SharedArrayBuffer(HELPERS * 16));
  const workers = held ?? Array.from({ length: HELPERS }, () => new Worker(helperUrl, { type: "module" }));
  await tellHelpers(workers, (index) => ({ module, memory, slots, index }));
  const leave = (_, index) => { Atomics.store(slots, index * 4, LEAVE); Atomics.notify(slots, index * 4); };
  return { slots, stop: () => workers.forEach(held ? leave : (w) => w.terminate()) };
}

/** At most this often the same check is run when it overflows. */
const RUNS = 3;

/**
 * Prepares the checker once. The returned function checks one file with a fresh memory each time:
 * `run(size, write, ranges, show, onProgress)`. `write(view)` fills the file into the view it gets.
 * It returns `{ ok: true, report }`, or `{ ok: false, error, resource }`, where `resource` says that the
 * browser gave up and nothing is known about the proof.
 */
export async function openChecker(wasm, { way = stackWay(), helperUrl = new URL("helper.js", import.meta.url), hold = false } = {}) {
  // `hold`: the check may have to run without the network, so the helpers are started now and kept.
  const held = hold && way === "helpers" ? await spawnHelpers(helperUrl) : undefined;
  const bytes = new Uint8Array(wasm);
  const { flag, pages } = memoryImport(bytes);
  const module = await WebAssembly.compile(bytes);
  let sharedModules;
  const compileShared = async () => sharedModules ??= await Promise.all([false, true].map((copy) => WebAssembly.compile(sharedCode(bytes, flag, copy))));

  async function attempt(stacks, { size, write, ranges = "all", show = [], onProgress = () => {} }) {
    const shared = stacks === "helpers";
    const [main, helperModule] = shared ? await compileShared() : [module];
    const memory = new WebAssembly.Memory({ initial: pages, maximum: MAX_PAGES, shared });
    const view = (at, length) => new Uint8Array(memory.buffer, at >>> 0, length);
    // slice() also copies out of shared memory, which TextDecoder does not accept.
    const text = (at, length) => new TextDecoder().decode(view(at, length).slice());
    let exports, ask;
    const progress = (phase, done, total, name, length) => onProgress(phase, done, total, length ? text(name, length) : "");
    const host = { progress, new_stack: stacks === "suspend" ? new WebAssembly.Suspending((task) => ask(task)) : (task) => ask(task) };
    ({ exports } = await WebAssembly.instantiate(main, { env: { memory }, host }));

    let check = exports.check, helpers;
    if (stacks === "suspend") {
      ask = WebAssembly.promising(exports.run_task);
      check = WebAssembly.promising(exports.check);
    } else if (shared) {
      helpers = await startHelpers(helperModule, memory, helperUrl, held);
      ask = requests(() => exports, helpers.slots, 0);
    } else {
      ask = exports.run_task;
    }

    const put = async (length, fill) => {
      const at = exports.alloc(length);
      await fill(() => view(at, length));
      return [at, length];
    };
    const putText = (s) => { const b = new TextEncoder().encode(s); return put(b.length, (v) => v().set(b)); };
    try {
      const args = [...await put(size, write), ...await putText(ranges), ...await putText(show.join("\n"))];
      if (await check(...args) === 1) {
        return { ok: true, report: text(exports.output_ptr(), exports.output_len()), memoryBytes: memory.buffer.byteLength };
      }
      return { ok: false, resource: false, error: text(exports.error_ptr(), exports.error_len()), memoryBytes: memory.buffer.byteLength };
    } catch (trap) {
      const said = text(exports.error_ptr(), exports.error_len());
      const error = `${said} ${trap}`.trim();
      // nanoda refuses by recording a reason and ending in "unreachable". That is final, whatever words the reason
      // holds, names of the proof among them. A stop without a reason, as when memory cannot be had, says nothing.
      if (isRefusal(trap) && !/^\s*(\[|$)/.test(said)) return { ok: false, resource: false, error, memoryBytes: memory.buffer.byteLength };
      // Otherwise only the engine's own exception decides what happened.
      const overflow = /call stack|too much recursion/i.test(trap?.message);
      const resource = overflow || isRefusal(trap) || trap instanceof RangeError || /out of bounds|out of memory/i.test(trap?.message);
      return { ok: false, resource, overflow, error, memoryBytes: memory.buffer.byteLength };
    } finally {
      helpers?.stop();
    }
  }

  // Code the engine has not yet compiled has far larger frames, and in WebKit such a run can overflow before the
  // first new stack is asked for. The failed run has compiled it, so the same check is run again. Only an overflow
  // is repeated, at most RUNS runs in all, and success still needs one complete run that the checker accepts.
  return async function run(job) {
    let stacks = way === "helpers" ? "none" : way;
    let result = await attempt(stacks, job);
    let runs = 1;
    if (way === "helpers" && !result.ok && result.resource) {
      [stacks, runs] = ["helpers", 2];
      result = await attempt(stacks, job);
    }
    for (; runs < RUNS && result.overflow; runs++) result = await attempt(stacks, job);
    return result;
  };
}
