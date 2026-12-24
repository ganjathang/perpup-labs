// The one entry point for a page. It sends the events of kit.d.ts and leaves the outcome to the page's model.
import { download, patientFetch, sourceOf } from "./files.js";
import { check } from "./kit.js";
import { readManifest, requirePinned } from "./manifest.js";
import { forget, openMemory, recall } from "./memory.js";
import { sha256, startPool } from "./parts.js";
import { createRpcReader } from "./rpc-reader.js";

const MAX_WORKERS = 4;
const DEVNET = "https://api.devnet.solana.com";

const inside = (url, base) => (url.startsWith(base) ? url.slice(base.length) : new URL(url).pathname.slice(1));

/** What a page may show about one file: its role and address, and from the page's pins its origin and source links. */
function describe(claim, role, path, facts) {
  const origin = { checker: claim.origin?.checker, "built-in names": claim.origin?.known, "shared library": claim.origin?.library }[role] ?? claim.origin?.proof;
  const own = origin?.links ?? claim.links ?? [];
  const links = role === "proof part" ? [...own, ...(claim.origin?.proof.upstream ?? [])] : own;
  return { role, path, ...facts, origin: origin ?? null, links };
}

/** How long a file may send nothing, from the request to its last byte. */
const QUIET_LIMIT_MS = 30_000;

/** The answer and all its bytes. A file that stops arriving is given up, so that the page can offer to try again. */
async function arrived(url, { signal, onWait }) {
  const quiet = new AbortController();
  const giveUp = () => quiet.abort(signal.reason);
  signal?.addEventListener("abort", giveUp, { once: true });
  if (signal?.aborted) giveUp();
  let timer;
  const expect = (pause = 0) => {
    clearTimeout(timer);
    timer = setTimeout(() => quiet.abort(Object.assign(new Error(`${url} stopped arriving`), { stage: "download" })), pause + QUIET_LIMIT_MS);
  };
  try {
    expect();
    // A wait that a busy server asks for is not silence.
    const response = await patientFetch(url, { signal: quiet.signal, onWait: (wait) => { expect(wait.ms); onWait?.(wait); } });
    if (!response.ok) throw new Error(`${url} answered with status ${response.status}`);
    expect();
    const counted = response.body.pipeThrough(new TransformStream({ transform(chunk, out) { expect(); out.enqueue(chunk); } }));
    return { response, bytes: await new Response(counted).arrayBuffer() };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", giveUp);
  }
}

async function fetched(url, waiting) {
  const { response, bytes } = await arrived(url, waiting);
  const answered = response.url || String(url);
  return { bytes, url: answered, sha256: await sha256(bytes), from: await sourceOf(answered) };
}

/** Files every proof of a kit needs, kept for the visit once they have arrived. Each proof still checks the digest. */
const once = new Map();
export function kept(url, { signal, onWait } = {}) {
  if (signal?.aborted) return Promise.reject(signal.reason);
  const key = String(url);
  let file = once.get(key);
  if (!file) {
    file = { stop: new AbortController(), callers: new Set(), arrived: false };
    const { stop, callers } = file;
    file.done = fetched(url, { signal: stop.signal, onWait: (wait) => callers.forEach((caller) => caller.onWait?.(wait)) });
    const mine = file;
    const drop = () => { if (once.get(key) === mine) once.delete(key); };
    file.done.then(() => { mine.arrived = true; }, drop);
    once.set(key, file);
  }
  return join(file, key, { signal, onWait });
}

/** One caller's wait for a shared download. The download is given up only when its last caller has left. */
function join(file, key, caller) {
  file.callers.add(caller);
  return new Promise((resolve, reject) => {
    const leave = () => {
      file.callers.delete(caller);
      reject(caller.signal.reason);
      if (file.callers.size || file.arrived) return;
      if (once.get(key) === file) once.delete(key);
      file.stop.abort(caller.signal.reason);
    };
    caller.signal?.addEventListener("abort", leave, { once: true });
    const done = () => { caller.signal?.removeEventListener("abort", leave); file.callers.delete(caller); };
    file.done.then((value) => { done(); resolve(value); }, (error) => { done(); reject(error); });
  });
}

/** For tests. */
export const forgetChecker = () => once.clear();

/** One whole file. With a pinned digest another file is refused, after the page has heard about it. */
async function load(url, { role, path, pinned, claim, onFile, keep, waiting }) {
  const file = await (keep ? kept(url, waiting) : fetched(url, waiting));
  const digest = pinned ? (file.sha256 === pinned ? "same" : "different") : null;
  onFile(describe(claim, role, path, { url: file.url, bytes: file.bytes.byteLength, sha256: file.sha256, expected: pinned ?? null, digest, from: file.from }));
  if (digest === "different") {
    once.delete(String(url));
    throw new Error(`${path} is not the file this page has pinned`);
  }
  return file.bytes;
}

/** The published program, or nothing. Without it only the hash of the whole program can be compared. */
async function loadProgram({ url } = {}, options) {
  if (!url) return undefined;
  return load(url, { ...options, role: "published program", path: url }).then((bytes) => new Uint8Array(bytes), () => undefined);
}

const json = (bytes) => JSON.parse(new TextDecoder().decode(bytes));

/** Types and rules: live.d.ts. Loads everything except the parts. */
export async function openProof(claim, { rpc = DEVNET, onFile = () => {}, onWait, signal } = {}) {
  const { theorem, statement, also, chain } = claim;
  const manifestUrl = new URL(claim.manifest, globalThis.location?.href);
  const options = { claim, onFile, waiting: { onWait, signal } };
  const [value, wasm, known, memory, program] = await Promise.all([
    load(manifestUrl, { ...options, role: "part list", path: claim.manifest }).then(json),
    load(new URL("checker.wasm", import.meta.url), { ...options, role: "checker", path: "checker.wasm", pinned: claim.origin?.checker.sha256, keep: true }),
    load(new URL("known.json", import.meta.url), { ...options, role: "built-in names", path: "known.json", pinned: claim.origin?.known.sha256 }).then(json),
    openMemory().catch(() => undefined), // without storage nothing is remembered, the check itself works
    loadProgram(chain?.published, options),
  ]);
  const manifest = readManifest(value, manifestUrl);
  if (manifest.theorem !== theorem) throw new Error(`the manifest is about ${manifest.theorem}, this page expects ${theorem}`);
  const { parts } = manifest;
  if (claim.parts) requirePinned(parts, claim.parts);
  const checker = await sha256(wasm);
  const shared = new Set((claim.base ?? []).map(([hash]) => hash));
  const files = parts.map(({ url, bytes, unpacked, sha256: pinned }) => describe(claim, shared.has(pinned) ? "shared library" : "proof part",
    inside(url, String(new URL(".", manifestUrl))), { url, bytes, unpacked, sha256: pinned }));
  const question = { show: [theorem, ...Object.keys(also ?? {})], theorem };

  const count = Math.min(claim.workers ?? MAX_WORKERS, MAX_WORKERS, navigator.hardwareConcurrency || MAX_WORKERS);
  let held, pool;

  return {
    parts,
    /**
     * Downloads every part and starts the checkers, so that `start` needs no network afterwards. Nothing is checked
     * yet. `onProgress(received, total)` counts bytes. Rejects when a file does not arrive; call again to retry.
     */
    async download(onProgress = () => {}, { signal, onWait } = {}) {
      const total = parts.reduce((sum, { bytes }) => sum + bytes, 0);
      const received = parts.map(() => 0);
      const files = new Array(parts.length);
      const queue = [...parts.keys()];
      // One failed file, or the caller's cancel, ends every other download and wait.
      const stop = new AbortController();
      const cancel = () => stop.abort(signal.reason);
      if (signal?.aborted) cancel();
      signal?.addEventListener("abort", cancel, { once: true });
      const waiting = { signal: stop.signal, onWait };
      try {
        await Promise.all(Array.from({ length: count }, async () => {
          while (queue.length) {
            const id = queue.shift();
            const { url, bytes } = parts[id];
            const { blob, from } = await download(url, bytes, (n) => { received[id] = n; onProgress(received.reduce((a, b) => a + b, 0), total); }, waiting);
            // Held as plain bytes, which need nothing from the browser later on.
            files[id] = { data: await blob.arrayBuffer(), from, source: await sourceOf(from) };
          }
        }));
      } catch (error) {
        stop.abort(error);
        throw error;
      } finally {
        signal?.removeEventListener("abort", cancel);
      }
      signal?.throwIfAborted();
      pool?.forEach((worker) => worker.stop());
      pool = await startPool(wasm, Math.min(count, parts.length));
      held = files;
    },
    /** Every file of the proof before its download: role, path, sizes, pinned digest, origin and links. */
    files,
    statements: parts.reduce((sum, { checks }) => sum + checks, 0),
    async remembered() {
      if (!memory) return [];
      const found = await Promise.all(parts.map((part) => recall(memory, checker, part, question).catch(() => undefined)));
      return found.flatMap((entry, id) => (entry ? [id] : []));
    },
    async forget() { if (memory) await Promise.all(parts.map((part) => forget(memory, checker, part, question))); },
    start(onEvent) {
      const stop = new AbortController();
      const start = performance.now();
      let over = false;
      const tell = ({ verdict, ...event }) => { // the page decides by itself, so it gets no verdict
        if (over) return;
        over = event.type === "result";
        onEvent(event);
      };
      const done = check({
        wasm, known, pool, parts: held ? parts.map((part, id) => ({ ...part, held: held[id] })) : parts, theorem, expected: { statement, also }, memory, signal: stop.signal, onEvent: tell,
        onFile: ({ id, ...facts }) => {
          if (over) return;
          const { role, path, sha256: pinned, unpacked, origin, links } = files[id];
          onFile({ role, path, id, ...facts, unpacked, expected: pinned, origin, links });
        },
        workers: count,
        chain: chain && { address: chain.address, published: { ...chain.published, file: program }, readAccounts: createRpcReader({ endpoint: rpc, signal: stop.signal }) },
      }).catch((error) => {
        // A mistake in the page or the kit. Whatever was not reached counts as not checked.
        tell({ t: Math.round(performance.now() - start), type: "result" });
        throw error;
      });
      return { done, stop: () => stop.abort(), cancel: () => { over = true; stop.abort(); } };
    },
  };
}
