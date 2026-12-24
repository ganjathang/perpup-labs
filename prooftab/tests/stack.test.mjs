// WebKit runs a checker it has not yet compiled with frames so large that the first run of a deep part overflows
// before a new stack is asked for. The same file passes once the code is compiled, so a run that ran out of stack
// is repeated. Only that: a refusal is final, and a check that keeps running out stays "could not be checked".
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openChecker } from "../kit/checker.js";

const wasm = readFileSync(new URL("../kit/checker.wasm", import.meta.url));
const part = readFileSync(new URL("fixtures/add-comm/chunk-000.ndjson", import.meta.url));
const job = { size: part.length, write: (view) => view().set(part), ranges: "0-3" };

/** The checker with its first `failing` runs ending in `error`, as the engine would throw it. */
async function failing(times, error) {
  const real = WebAssembly.instantiate;
  let runs = 0;
  WebAssembly.instantiate = async (module, imports) => {
    const { exports } = await real(module, imports);
    return { exports: { ...exports, check: (...args) => { if (++runs > times) return exports.check(...args); if (error) throw error; return 0; } } };
  };
  try {
    const result = await (await openChecker(wasm, { way: "none" }))(job);
    return { ...result, runs };
  } finally {
    WebAssembly.instantiate = real;
  }
}
const overflow = new RangeError("Maximum call stack size exceeded.");

test("a run that ran out of stack before the code was compiled is repeated", async () => {
  const result = await failing(1, overflow);
  assert.deepEqual([result.ok, result.runs], [true, 2]);
});

test("a check that keeps running out of stack stays unknown after three runs", async () => {
  const result = await failing(Infinity, overflow);
  assert.deepEqual([result.ok, result.resource, result.runs], [false, true, 3]);
});

test("running out of memory is not repeated", async () => {
  const result = await failing(Infinity, new RangeError("Out of memory"));
  assert.deepEqual([result.ok, result.resource, result.runs], [false, true, 1]);
});

test("a refusal is final", async () => {
  const result = await failing(1, null); // the checker answers "no" once and would say "yes" if asked again
  assert.deepEqual([result.ok, result.resource, result.runs], [false, false, 1]);
});

/** Every run ends as the checker (or the engine) says here. `message` is what the checker recorded. */
async function ending({ way = "none", trap, message = "" }) {
  const real = WebAssembly.instantiate, worker = globalThis.Worker;
  let runs = 0;
  globalThis.Worker = class { constructor() { setTimeout(() => this.onmessage({}), 0); } postMessage() {} terminate() {} };
  WebAssembly.instantiate = async (module, imports) => {
    const { exports } = await real(module, imports);
    const text = new TextEncoder().encode(message);
    let at = 0;
    const check = () => {
      runs += 1;
      at = exports.alloc(text.length);
      new Uint8Array(imports.env.memory.buffer).set(text, at);
      if (trap) throw trap;
      return 0;
    };
    return { exports: { ...exports, check, error_ptr: () => at, error_len: () => text.length } };
  };
  try {
    const result = await (await openChecker(wasm, { way }))(job);
    return { runs, ok: result.ok, resource: result.resource };
  } finally {
    WebAssembly.instantiate = real;
    globalThis.Worker = worker;
  }
}
const words = "Nat.call stack out of memory recursion allocation new stack [declaration 1 of 1, x]";
const unreachable = new WebAssembly.RuntimeError("unreachable");

test("three runs in total, also with the one without helpers before the assisted ones", async () => {
  assert.deepEqual(await ending({ way: "helpers", trap: overflow }), { runs: 3, ok: false, resource: true });
});

test("a refusal is final and a refusal, whatever words it holds", async () => {
  for (const way of ["none", "helpers"]) {
    for (const trap of [undefined, unreachable]) {
      assert.deepEqual(await ending({ way, trap, message: words }), { runs: 1, ok: false, resource: false }, `${way}, ${trap ? "a panic" : "an answer of no"}`);
    }
  }
});

test("a stop without a recorded reason says nothing about the proof and is not repeated", async () => {
  for (const message of ["", " [declaration 1 of 1, Nat.call stack]"]) {
    assert.deepEqual(await ending({ trap: unreachable, message }), { runs: 1, ok: false, resource: true });
  }
});

test("Firefox names an overflow differently and it is still one", async () => {
  assert.deepEqual(await ending({ trap: new Error("too much recursion") }), { runs: 3, ok: false, resource: true });
});
