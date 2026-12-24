// One download of the checker serves every proof of a visit. Each caller waits and cancels for itself only.
import assert from "node:assert/strict";
import test from "node:test";
import { forgetChecker, kept } from "../kit/live.js";

const URL_ = "https://kit.test/checker.wasm";
const tick = () => new Promise((r) => setTimeout(r, 5));
/** Until a wait has ended; hashing the file takes its own time. */
const ended = async (...seen) => { for (let i = 0; i < 400 && seen.some((s) => s.is === "open"); i++) await tick(); };

/** A server that answers only when the test says so. Each request is noted with its signal. */
async function withServer(run) {
  const real = globalThis.fetch, asked = [];
  globalThis.fetch = (url, { signal } = {}) => new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    asked.push({ signal, answer: () => resolve(new Response("abc")) });
    signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
  forgetChecker();
  try {
    await run(asked);
  } finally {
    globalThis.fetch = real;
  }
}
/** How a wait stands: "open", the size of the file, or the name of its error. */
function watch(promise) {
  const seen = { is: "open" };
  promise.then((file) => { seen.is = file.bytes.byteLength; }, (error) => { seen.is = error.name; });
  return seen;
}
const caller = () => {
  const stop = new AbortController();
  return { stop: () => stop.abort(), seen: watch(kept(URL_, { signal: stop.signal })) };
};

test("cancelling one caller ends its wait and leaves the other's download alone", () => withServer(async (asked) => {
  for (const leaver of [0, 1]) {
    forgetChecker();
    asked.length = 0;
    const two = [caller(), caller()];
    await tick();
    two[leaver].stop();
    await tick();
    assert.deepEqual([asked.length, asked[0].signal.aborted, two[leaver].seen.is, two[1 - leaver].seen.is], [1, false, "AbortError", "open"]);
    asked[0].answer();
    await ended(two[1 - leaver].seen);
    assert.equal(two[1 - leaver].seen.is, 3);
  }
}));

test("the download ends with its last caller, and the next one starts afresh", () => withServer(async (asked) => {
  const two = [caller(), caller()];
  await tick();
  two.forEach((c) => c.stop());
  assert.equal(asked[0].signal.aborted, true);
  const next = caller();
  await tick();
  assert.equal(asked.length, 2);
  asked[1].answer();
  await ended(next.seen);
  assert.deepEqual([next.seen.is, two[0].seen.is, two[1].seen.is], [3, "AbortError", "AbortError"]);
  assert.equal((await kept(URL_)).bytes.byteLength, 3);
  assert.equal(asked.length, 2, "an arrived file is kept");
}));

test("a caller that has already cancelled joins nothing", () => withServer(async (asked) => {
  await assert.rejects(kept(URL_, { signal: AbortSignal.abort() }), { name: "AbortError" });
  assert.equal(asked.length, 0);
}));
