// What never answers: the browser's storage, and a server that stops after the headers or before them.
import assert from "node:assert/strict";
import test from "node:test";
import { forgetChecker, kept } from "../kit/live.js";
import { openMemory } from "../kit/memory.js";

const turn = () => new Promise((resolve) => setImmediate(resolve));
/** Moves the mocked clock a second at a time, so that what a timer sets off gets to run. */
async function pass(t, seconds) {
  for (let i = 0; i < seconds; i++) { await turn(); t.mock.timers.tick(1000); }
  await turn();
}
const watch = (promise) => {
  const seen = {};
  promise.then((value) => { seen.value = value; }, (error) => { seen.error = error; });
  return seen;
};
/** For an answer that should come: the digest takes real time, so the clock goes on until it is there. */
async function settled(t, promise) {
  const seen = watch(promise);
  while (!seen.value && !seen.error) await pass(t, 1);
  if (seen.error) throw seen.error;
  return seen.value;
}
/** A body whose chunks the test hands out. Like a fetched one, it breaks off when the request is given up. */
function body(signal) {
  let out;
  const stream = new ReadableStream({ start(controller) { out = controller; signal?.addEventListener("abort", () => controller.error(signal.reason)); } });
  return { response: new Response(stream), send: (text) => out.enqueue(new TextEncoder().encode(text)), end: () => out.close() };
}
function server(t, answer) {
  const real = globalThis.fetch;
  t.after(() => { globalThis.fetch = real; forgetChecker(); });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  globalThis.fetch = answer;
}

test("storage that never opens is given up, and closed should it open later", async (t) => {
  const opening = {};
  globalThis.indexedDB = { open: () => opening };
  t.after(() => { delete globalThis.indexedDB; });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const seen = watch(openMemory());
  await pass(t, 3);
  assert.match(seen.error?.message ?? "still waiting", /storage does not answer/);
  let closed = false;
  opening.result = { close: () => { closed = true; } };
  opening.onsuccess();
  assert.ok(closed);
});

test("a request that is never answered is given up", async (t) => {
  server(t, (url, { signal } = {}) => new Promise((_, reject) => signal?.addEventListener("abort", () => reject(signal.reason))));
  const seen = watch(kept("https://kit.test/silent"));
  await pass(t, 31);
  assert.match(seen.error?.message ?? "still waiting", /could not reach|stopped arriving/);
});

test("a file that stops arriving after its headers is given up and asked for again", async (t) => {
  let asked = 0;
  server(t, async (url, { signal } = {}) => {
    const file = body(signal);
    file.send("{");
    if (++asked > 1) file.end();
    return file.response;
  });
  const seen = watch(kept("https://kit.test/stalled"));
  await pass(t, 31);
  assert.match(seen.error?.message ?? "still waiting", /stopped arriving/);
  const again = kept("https://kit.test/stalled");
  assert.equal((await settled(t, again)).bytes.byteLength, 1);
});

test("a slow file that keeps arriving is not given up", async (t) => {
  let file;
  server(t, async (url, { signal } = {}) => (file = body(signal)).response);
  const done = kept("https://kit.test/slow");
  for (const text of ["a", "b", "c"]) { await pass(t, 20); file.send(text); }
  file.end();
  assert.equal((await settled(t, done)).bytes.byteLength, 3);
});

test("the wait a busy server asks for does not count against the file", async (t) => {
  let asked = 0;
  server(t, async () => (++asked === 1 ? new Response("busy", { status: 503, headers: { "retry-after": "30" } }) : new Response("abc")));
  const done = kept("https://kit.test/busy");
  assert.equal((await settled(t, done)).bytes.byteLength, 3);
});
