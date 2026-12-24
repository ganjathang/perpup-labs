// What never answers: the browser's storage.
import assert from "node:assert/strict";
import test from "node:test";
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
