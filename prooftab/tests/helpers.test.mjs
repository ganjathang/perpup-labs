// Firefox gets its new stacks from helper workers. A worker's script comes from the network, so a checker that
// is to check without one has to start its helpers before the network is gone and keep them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openChecker } from "../kit/checker.js";

const wasm = readFileSync(new URL("../kit/checker.wasm", import.meta.url));
const part = readFileSync(new URL("fixtures/add-comm/chunk-000.ndjson", import.meta.url));
const job = { size: part.length, write: (view) => view().set(part), ranges: "0-3" };

/** Two checks that only pass with helpers; counts the workers started before and during them. */
async function twice(options) {
  const real = WebAssembly.instantiate, worker = globalThis.Worker;
  let started = 0, ended = 0;
  globalThis.Worker = class {
    constructor() { started += 1; }
    postMessage() { setTimeout(() => this.onmessage({}), 0); }
    terminate() { ended += 1; }
  };
  let runs = 0;
  WebAssembly.instantiate = async (module, imports) => {
    const { exports } = await real(module, imports);
    return { exports: { ...exports, check: () => { if (++runs % 2) throw new RangeError("Maximum call stack size exceeded."); return 1; } } };
  };
  try {
    const run = await openChecker(wasm, { way: "helpers", ...options });
    const ahead = started;
    const ok = [(await run(job)).ok, (await run(job)).ok];
    return { ahead, during: started - ahead, ended, ok };
  } finally {
    WebAssembly.instantiate = real;
    globalThis.Worker = worker;
  }
}

test("a checker held for a check without the network starts its helpers ahead and keeps them", async () => {
  const result = await twice({ hold: true });
  assert.deepEqual([result.ok, result.during, result.ended], [[true, true], 0, 0]);
  assert.ok(result.ahead > 0);
});

test("any other checker starts its helpers for the check and ends them", async () => {
  const result = await twice({});
  assert.equal(result.ahead, 0);
  assert.equal(result.during, result.ended);
});
