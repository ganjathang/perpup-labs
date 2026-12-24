// Checks all parts of a proof in workers and joins the results.
import { join, Refusal } from "./join.js";
import { recall, store } from "./memory.js";

const DEFAULT_WORKERS = 4;
/** A worker that sends nothing for this long, while the page can be seen, counts as gone. Generous for slow phones. */
const STALL_MS = 180_000;
const TICK_MS = 1000;

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");
export const sha256 = async (bytes) => hex(await crypto.subtle.digest("SHA-256", bytes));

/**
 * One worker that takes parts from the queue until it is empty. A worker that stops answering without an error
 * (ended by the browser, or stuck) is noticed by its silence: only time since its last message counts, only while
 * the page is visible, and never more than two ticks for one, so that a sleeping computer is not a silent worker.
 */
function startWorker(url, wasm, stallMs, hold) {
  const worker = new Worker(url, { type: "module" });
  const tick = Math.min(TICK_MS, Math.max(1, stallMs / 4));
  let settle, timer, silent, last, hears = () => {};
  const rest = () => { clearInterval(timer); timer = undefined; };
  const watch = () => {
    const now = performance.now();
    if (globalThis.document?.visibilityState !== "hidden") silent += Math.min(now - last, 2 * tick);
    last = now;
    if (silent < stallMs) return;
    rest();
    worker.terminate();
    settle.reject(new Error(`the worker has not answered for ${Math.round(stallMs / 1000)} seconds`));
  };
  worker.onmessage = ({ data }) => {
    silent = 0;
    if (data.type === "done" || data.type === "ready") { rest(); settle.resolve(data); }
    else hears(data);
  };
  worker.onerror = (e) => { rest(); settle.reject(new Error(e.message || "the worker stopped")); };
  worker.onmessageerror = () => { rest(); settle.reject(new Error("the worker sent an unreadable message")); };
  const ask = (message) => new Promise((resolve, reject) => {
    settle = { resolve, reject };
    [silent, last] = [0, performance.now()];
    timer = setInterval(watch, tick);
    worker.postMessage(message);
  });
  const started = {
    ready: ask({ wasm, hold }),
    listen: (onMessage) => { hears = onMessage; },
    check: (part) => ask(part),
    gone: false,
    stop: () => { started.gone = true; rest(); worker.terminate(); },
  };
  started.ready.catch(() => {});
  return started;
}

/**
 * Workers started ahead of a check, with the checker already loaded, so that the check needs no network for them.
 * Pass them as `pool`. A finished check leaves them running; one that fails or is stopped ends them.
 */
export async function startPool(wasm, count, { workerUrl = new URL("part-worker.js", import.meta.url), stallMs = STALL_MS } = {}) {
  const pool = Array.from({ length: count }, () => startWorker(workerUrl, wasm, stallMs, true));
  try {
    await Promise.all(pool.map((worker) => worker.ready));
  } catch (error) {
    pool.forEach((worker) => worker.stop());
    throw error;
  }
  return pool;
}

/** Gives the messages of worker number `worker` the names of the events in kit.d.ts. */
const translate = (worker, onEvent, onFile) => ({ type, id, received, phase, done, total, name, file, ms, attempt }) => {
  if (type === "file") onFile({ id, ...file });
  else if (type === "waiting") onEvent({ type, id, worker, ms, attempt });
  else onEvent(type === "download" ? { type: "loading", id, worker, received } : { type: "checking", id, worker, step: phase, done, total, name });
};

/**
 * Types, events and outcomes: kit.d.ts. `expected.statement`, `known`, `wasm` and `theorem` have to come from
 * the page itself, never from the publisher of the proof.
 */
export async function checkParts({
  wasm, parts, theorem, expected, known, show: more = [], bytes, workers = DEFAULT_WORKERS, memory, signal, onEvent = () => {}, onFile = () => {},
  workerUrl = new URL("part-worker.js", import.meta.url), stallMs = STALL_MS, pool,
}) {
  if (!/^[0-9a-f]{64}$/.test(expected?.statement ?? "") && expected !== null) {
    throw new TypeError("name the expected statement fingerprint, or pass expected: null to check without one");
  }
  // `expected.also` names further theorems of the same parts, each with its fingerprint. All have to hold.
  const also = Object.entries(expected?.also ?? {});
  if (also.some(([, fingerprint]) => !/^[0-9a-f]{64}$/.test(fingerprint))) throw new TypeError("name the expected fingerprint of every further theorem");
  const show = [...new Set([theorem, ...also.map(([name]) => name), ...more])];
  const question = { show, theorem, bytes };
  const wanted = bytes ? [...show, `${theorem}\t${bytes.relation}\t${bytes.argument}`] : show;
  const checker = await sha256(wasm);
  const reports = new Array(parts.length);
  const stats = [];
  const count = Math.min(Math.max(1, Math.trunc(workers) || 1), Math.max(1, parts.length));
  onEvent({ type: "planned", workers: count, parts: parts.map(({ sha256: hash, bytes: size, unpacked, checks }) => ({ sha256: hash, bytes: size, unpacked, checks })) });

  const remembered = [];
  const queue = [];
  for (const [id, part] of parts.entries()) {
    const earlier = memory && await recall(memory, checker, part, question).catch(() => undefined);
    if (earlier) {
      reports[id] = earlier.report;
      remembered.push({ id, when: earlier.when });
      onEvent({ type: "remembered", id, when: earlier.when });
      onFile({ id, url: String(new URL(part.url, globalThis.location?.href)), bytes: 0, sha256: null, digest: null, from: "remembered" });
    } else queue.push(id);
  }
  // Large parts first, so that no worker is left alone with one at the end.
  queue.sort((a, b) => parts[b].bytes - parts[a].bytes);

  let over = false;
  const tell = (event) => { if (!over) onEvent(event); };
  const ready = (pool ?? []).filter((worker) => !worker.gone);
  const running = Array.from({ length: Math.min(count, queue.length) }, (_, i) => ready[i] ?? startWorker(workerUrl, wasm, stallMs));
  running.forEach((worker, i) => worker.listen(translate(i, tell, (file) => { if (!over) onFile(file); })));
  let finished = false;
  let stopWaiting;
  const aborted = new Promise((_, reject) => {
    stopWaiting = () => reject(signal.reason);
    signal?.addEventListener("abort", stopWaiting, { once: true });
  });
  /** The first failure ends the check. */
  const fail = (failure) => Object.assign(new Error(failure.reason), { failure });
  const work = Promise.all(running.map(async (worker, i) => {
    try {
      await worker.ready;
    } catch (error) {
      if (queue.length === 0) return; // the other workers have taken everything
      throw fail({ id: queue[0], stage: "check", kind: "unavailable", reason: error.message });
    }
    while (queue.length) {
      const id = queue.shift();
      tell({ type: "loading", id, worker: i, received: 0 });
      const answer = await worker.check({ id, ...parts[id], url: String(new URL(parts[id].url, globalThis.location?.href)), show: wanted })
        .catch((error) => { throw fail({ id, stage: "check", kind: "unavailable", reason: error.message }); });
      const { report, ...result } = answer;
      stats.push({ id, ...result });
      if (!result.ok) throw fail({ id, stage: result.stage ?? "check", kind: result.resource ? "unavailable" : "refused", reason: result.error });
      reports[id] = report;
      const { download, unpack, check } = result.ms;
      tell({ type: "checked", id, worker: i, ms: Math.round(download + unpack + check), memory: result.memoryBytes });
      if (memory) await store(memory, checker, parts[id], question, report).catch(() => {});
    }
  }));
  const failed = (failure) => {
    onEvent({ type: "failed", ...failure });
    return { outcome: failure.kind, ...failure, stats };
  };
  try {
    signal?.throwIfAborted();
    await Promise.race([work, aborted]);
    finished = true;
  } catch (error) {
    over = true;
    if (signal?.aborted) {
      onEvent({ type: "stopped" });
      return { outcome: "stopped", reason: "stopped by the visitor", stats };
    }
    if (!error.failure) throw error;
    return failed(error.failure);
  } finally {
    over = true;
    signal?.removeEventListener("abort", stopWaiting);
    running.forEach((w) => { if (!finished || !ready.includes(w)) w.stop(); });
  }

  onEvent({ type: "joining" });
  try {
    const proof = join(reports, theorem, known);
    onEvent({ type: "joined", statements: proof.checkedUnits, axioms: proof.axioms });
    onEvent({ type: "statement", text: proof.texts[theorem], fingerprint: proof.statement, expected: expected?.statement ?? null });
    const differs = also.find(([name, fingerprint]) => {
      const found = proof.meaning(name);
      return found?.kind !== "theorem" || found.statement !== fingerprint;
    });
    if (differs) return { outcome: "other", reason: `${differs[0]} is missing or is a different statement than the expected one`, proof, stats };
    if (expected && expected.statement !== proof.statement) {
      return { outcome: "other", reason: "this is a different statement than the expected one", proof, stats };
    }
    return { outcome: "proved", proof, sentence: expected?.sentence, remembered, stats };
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return failed({ stage: "join", kind: "refused", reason: error.message, ids: error.parts });
  }
}
