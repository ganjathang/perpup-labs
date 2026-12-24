// What stands between a publisher's files and "proved": the pinned files and statements, and a watchdog over the
// workers. `checkParts` runs as on a page, with the real checker behind a stand-in for the Web Worker.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openChecker } from "../kit/checker.js";
import { openProof } from "../kit/live.js";
import { requirePinned } from "../kit/manifest.js";
import { checkParts } from "../kit/parts.js";

const bytesOf = (path) => readFileSync(new URL(path, import.meta.url));
const known = JSON.parse(bytesOf("../kit/known.json"));
const wasm = bytesOf("../kit/checker.wasm");
const run = await openChecker(wasm);
const GOAL = "Nat.add_comm";
const FIXTURE = "fixtures/add-comm";

const honest = () => JSON.parse(bytesOf(`${FIXTURE}/chunks.json`)).chunks
  .map(({ file, check }) => ({ lines: bytesOf(`${FIXTURE}/${file}`).toString().trimEnd().split("\n").map((l) => JSON.parse(l)), check }));
const textOf = (part) => `${part.lines.map((l) => JSON.stringify(l)).join("\n")}\n`;
const sha = (data) => createHash("sha256").update(data).digest("hex");

const files = new Map();
function published(parts) {
  return parts.map((part, i) => {
    const data = Buffer.from(textOf(part)), url = `file:///parts/${sha(data)}-${i}`;
    files.set(url, data);
    return { url, sha256: sha(data), bytes: data.length, unpacked: data.length, checks: 1, check: part.check };
  });
}
const pinsOf = (parts) => parts.map((p) => [p.sha256, p.check]);

/** What a worker does with a part. A test may replace it. */
async function checkIt({ id, url, check, show }, post) {
  const data = files.get(url);
  const result = await run({ size: data.length, write: (view) => view().set(data), ranges: check, show });
  post({ id, type: "done", ...result, downloadBytes: data.length, ms: { download: 0, unpack: 0, check: 0 } });
}
let behave = checkIt;
let ended = 0;
globalThis.Worker = class {
  postMessage(message) {
    const post = (data) => { if (!this.over) this.onmessage({ data }); };
    queueMicrotask(() => (message.wasm ? post({ type: "ready" }) : behave(message, post, this)));
  }
  terminate() { this.over = true; ended += 1; }
};
test.afterEach(() => { behave = checkIt; delete globalThis.document; });

const prove = (parts, options = {}) => checkParts({ wasm, known, parts: published(parts), theorem: GOAL, expected: null, workers: 2, workerUrl: "stand-in", ...options });
const STATEMENT = (await prove(honest())).proof.statement;
const other = "0".repeat(64);

test("the honest parts prove the pinned statement", async () => {
  assert.equal((await prove(honest(), { expected: { statement: STATEMENT } })).outcome, "proved");
});

/** The same name, proved for another valid statement: 1 = 1. */
function swapped() {
  const parts = honest();
  const part = parts.find((p) => p.lines.some((l) => l.thm && nameOf(p, l.thm.name) === GOAL));
  const next = { in: 1, il: 1, ie: 0 };
  for (const l of part.lines) for (const k of ["in", "il", "ie"]) if (k in l) next[k] = Math.max(next[k], l[k] + 1);
  const add = (kind, entry) => { // the checker refuses a second copy of an entry, so an existing one is used
    const wanted = JSON.stringify(entry);
    const old = part.lines.find((l) => { const { [kind]: at, ...rest } = l; return at !== undefined && JSON.stringify(rest) === wanted; });
    if (old) return old[kind];
    part.lines.push({ [kind]: next[kind], ...entry });
    return next[kind]++;
  };
  const name = (text) => text.split(".").reduce((pre, str) => add("in", { str: { pre, str } }), 0);
  const one = add("il", { succ: 0 });
  const constant = (n, us = []) => add("ie", { const: { name: name(n), us } });
  const app = (...list) => list.reduce((fn, arg) => add("ie", { app: { arg, fn } }));
  const number = add("ie", { natVal: "1" });
  const type = app(constant("Eq", [one]), constant("Nat"), number, number);
  const value = app(constant("Eq.refl", [one]), constant("Nat"), number);
  const line = part.lines.find((l) => l.thm && nameOf(part, l.thm.name) === GOAL);
  part.lines.splice(part.lines.indexOf(line), 1); // to the end, after everything it now uses
  part.lines.push({ thm: { ...line.thm, type, value } });
  return parts;
}
function nameOf(part, at) {
  if (at === 0) return "";
  const { str, num } = part.lines.find((l) => l.in === at);
  const pre = nameOf(part, (str ?? num).pre);
  return `${pre ? `${pre}.` : ""}${str ? str.str : num.i}`;
}

test("another valid statement under the same name ends as another statement", async () => {
  const result = await prove(swapped(), { expected: { statement: STATEMENT } });
  assert.equal(result.outcome, "other", result.reason);
});

test("every further theorem has to be there with its own statement", async () => {
  const found = (await prove(honest(), { show: ["Nat.succ_add"] })).proof.meaning("Nat.succ_add").statement;
  assert.equal((await prove(honest(), { expected: { statement: STATEMENT, also: { "Nat.succ_add": found } } })).outcome, "proved");
  for (const also of [{ "Nat.succ_add": other }, { "Nat.no_such": found }, { "Nat.add": found }]) {
    assert.equal((await prove(honest(), { expected: { statement: STATEMENT, also } })).outcome, "other", JSON.stringify(also));
  }
});

test("an extra axiom is refused", async () => {
  const parts = honest();
  const part = parts.find((p) => p.lines.some((l) => l.thm && nameOf(p, l.thm.name) === GOAL));
  const line = part.lines.find((l) => l.thm && nameOf(part, l.thm.name) === GOAL);
  const free = (kind) => Math.max(0, ...part.lines.map((l) => l[kind] ?? 0)) + 1;
  const name = free("in"), value = free("ie");
  part.lines.splice(part.lines.indexOf(line), 1);
  part.lines.push({ in: name, str: { pre: 0, str: "Cheat" } }, { axiom: { isUnsafe: false, name, levelParams: [], type: line.thm.type } },
    { ie: value, const: { name, us: [] } }, { thm: { ...line.thm, value } });
  part.check = "all";
  const result = await prove(parts);
  assert.notEqual(result.outcome, "proved");
});

test("a missing part is refused by the joiner, a changed list by the pins", async () => {
  const good = published(honest()), pins = pinsOf(good);
  requirePinned(good, pins);
  assert.equal((await prove(honest().slice(1))).outcome, "refused");
  const base = honest();
  base[0].lines.push({ in: 999999, str: { pre: 0, str: "unused" } }); // still proves the same, but is another file
  const changed = {
    "another shared part": published(base), "a missing part": good.slice(1), "another order": [...good].reverse(),
    "a repeated part": [...good, good[0]], "another selection": good.map((p, i) => (i ? p : { ...p, check: "0" })),
  };
  for (const [what, parts] of Object.entries(changed)) assert.throws(() => requirePinned(parts, pins), /pinned/, what);
});

test("a page with pins refuses another manifest before it loads a part", async () => {
  const parts = published(honest());
  const manifest = (list) => ({ format: "prooftab/1", theorem: GOAL, parts: list.map(({ url, ...p }) => ({ ...p, file: url.slice("file:///".length) })) });
  const real = globalThis.fetch;
  let served;
  globalThis.fetch = async (url) => {
    const path = String(url);
    if (path.endsWith("manifest.json")) return new Response(JSON.stringify(served));
    if (path.endsWith("checker.wasm")) return new Response(wasm);
    if (path.endsWith("known.json")) return new Response(JSON.stringify(known));
    throw new Error(`unexpected ${path}`);
  };
  const claim = { manifest: "file:///manifest.json", theorem: GOAL, statement: STATEMENT, parts: pinsOf(parts) };
  try {
    served = manifest(parts);
    await openProof(claim);
    served = manifest([...parts].reverse());
    await assert.rejects(openProof(claim), /pinned/);
  } finally {
    globalThis.fetch = real;
  }
});

const unavailable = async (options, wanted) => {
  const events = [], before = ended;
  const result = await prove(honest(), { stallMs: 60, onEvent: (e) => events.push(e), ...options });
  assert.equal(result.outcome, "unavailable", result.reason);
  assert.match(result.reason, wanted);
  assert.equal(events.at(-1).type, "failed");
  assert.ok(ended > before, "the workers are ended");
};

test("a worker that is killed without a word ends as unavailable", async () => {
  behave = () => {};
  await unavailable({}, /has not answered/);
});

test("a worker that stops reporting in the middle ends as unavailable", async () => {
  behave = ({ id }, post) => post({ id, type: "download", received: 1 });
  await unavailable({}, /has not answered/);
});

test("a worker that fails with an error ends as unavailable", async () => {
  behave = (_, __, worker) => worker.onerror({ message: "the worker stopped" });
  await unavailable({ stallMs: 60_000 }, /stopped/);
});

test("running out of memory ends as unavailable, never as proved or refused", async () => {
  behave = ({ id }, post) => post({ id, type: "done", ok: false, resource: true, error: "out of memory" });
  await unavailable({ stallMs: 60_000 }, /out of memory/);
});

test("a slow worker that keeps reporting is waited for", async () => {
  behave = async (message, post) => {
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 20));
      post({ id: message.id, type: "progress", phase: "checking", done: i, total: 10, name: "" });
    }
    await checkIt(message, post);
  };
  assert.equal((await prove(honest(), { stallMs: 80 })).outcome, "proved");
});

test("silence does not count while the page is hidden", async () => {
  globalThis.document = { visibilityState: "hidden" };
  behave = async (message, post) => {
    await new Promise((r) => setTimeout(r, 150));
    await checkIt(message, post);
  };
  assert.equal((await prove(honest(), { stallMs: 60 })).outcome, "proved");
});
