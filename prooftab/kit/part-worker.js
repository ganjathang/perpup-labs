// Downloads one part after the other and checks it. The page only ever gets reports.
import { openChecker } from "./checker.js";
import { download, sourceOf, tooLong } from "./files.js";

const PROGRESS_EVERY_MS = 100;
let run;

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

/** The unpacked part. Stops at the announced size, so a small download cannot fill the memory. */
async function unpack(url, data, size) {
  const start = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  const packed = start[0] === 0x1f && start[1] === 0x8b;
  const out = new Uint8Array(size);
  let at = 0;
  try {
    const raw = new Response(data).body;
    const stream = packed ? raw.pipeThrough(new DecompressionStream("gzip")) : raw;
    for (let reader = stream.getReader(), step; !(step = await reader.read()).done; at += step.value.length) {
      if (at + step.value.length > size) throw tooLong(url);
      out.set(step.value, at);
    }
  } catch (error) {
    if (error.stage) throw error;
    throw Object.assign(new Error(`${url} cannot be unpacked: ${error.message}`), { stage: "download" });
  }
  return out.subarray(0, at);
}

async function checkPart({ id, url, sha256, bytes: size, unpacked, check, show, held }) {
  const tell = (type, data) => postMessage({ id, type, ...data });
  const times = { start: performance.now() };
  // `held` is a part the page has already downloaded, to be checked without the network. It is verified like any other.
  // No Blob is made of a held part: WebKit, told it is offline, cannot read one that a worker makes.
  const fetched = held ?? await download(url, size, (received) => tell("download", { received }),
    { onWait: ({ ms, attempt }) => tell("waiting", { ms, attempt }) });
  const data = held ? held.data : await fetched.blob.arrayBuffer();
  const answered = fetched.from;
  times.downloaded = performance.now();
  const source = held?.source ?? await sourceOf(answered);
  if (held) tell("download", { received: data.byteLength });
  const bytes = await unpack(url, data, unpacked);
  const found = hex(await crypto.subtle.digest("SHA-256", bytes));
  tell("file", { file: { url: answered, bytes: data.byteLength, sha256: found, digest: found === sha256 ? "same" : "different", from: source } });
  if (found !== sha256) throw Object.assign(new Error(`${url} is not the announced file (SHA-256 ${found}, announced ${sha256})`), { stage: "download" });
  times.ready = performance.now();
  let last = 0, phase = -1;
  const result = await run({
    size: bytes.length, write: (view) => view().set(bytes), ranges: check, show,
    onProgress: (now, done, total, name) => {
      const time = performance.now();
      if (now === phase && done !== total && time - last < PROGRESS_EVERY_MS) return;
      [last, phase] = [time, now];
      tell("progress", { phase: ["reading", "comparing", "checking"][now], done, total, name });
    },
  });
  tell("done", { ...result, downloadBytes: data.byteLength, ms: { download: times.downloaded - times.start, unpack: times.ready - times.downloaded, check: performance.now() - times.ready } });
}

onmessage = async ({ data }) => {
  try {
    if (data.wasm) {
      run = await openChecker(data.wasm, { hold: data.hold });
      postMessage({ type: "ready" });
    } else {
      await checkPart(data);
    }
  } catch (error) {
    postMessage({ id: data.id, type: "done", ok: false, resource: true, stage: error.stage ?? "check", error: error.message });
  }
};
