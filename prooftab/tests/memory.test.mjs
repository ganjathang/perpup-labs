// A remembered result only answers the question it was made for. Third outside review, finding 2.
import assert from "node:assert/strict";
import test from "node:test";
import { recall, store } from "../kit/memory.js";

const CHECKER = "c".repeat(64), H = "1".repeat(64);
const part = { sha256: "a".repeat(64), check: "0-3" };
const memory = () => { const all = new Map(); return { all, get: async (k) => all.get(k), put: async (k, v) => { all.set(k, v); } }; };
const answer = { shown: { T: { hash: H, text: "theorem @T : @P" } }, claim: { T: { relation: "R", argument: 1, arguments: [H, null], bytes: "00" } } };
const report = (head, name = "T") => `${JSON.stringify({ declarations: 1, units: 1, checked: 1, shown: {}, ...head })}\ntheorem\tchecked\t${H}\t${H}\t${name}`;
const question = { show: ["T"], theorem: "T", bytes: { relation: "R", argument: 1 } };

test("the same question finds its answer", async () => {
  const m = memory();
  await store(m, CHECKER, part, question, report(answer));
  assert.equal((await recall(m, CHECKER, part, question)).report, report(answer));
});

test("another argument, relation, theorem, text, file, selection or checker finds nothing", async () => {
  const m = memory();
  await store(m, CHECKER, part, question, report(answer));
  for (const other of [
    { ...question, bytes: { relation: "R", argument: 0 } }, { ...question, bytes: { relation: "S", argument: 1 } }, { ...question, bytes: undefined },
    { ...question, theorem: "U" }, { ...question, show: ["T", "P"] }, { ...question, show: ["T\t"] },
  ]) assert.equal(await recall(m, CHECKER, part, other), undefined, JSON.stringify(other));
  assert.equal(await recall(m, "d".repeat(64), part, question), undefined);
  assert.equal(await recall(m, CHECKER, { ...part, check: "0-2" }, question), undefined);
  assert.equal(await recall(m, CHECKER, { ...part, sha256: "b".repeat(64) }, question), undefined);
});

test("a part without anything that was asked for serves other programs, but never a question about its content", async () => {
  const m = memory();
  await store(m, CHECKER, part, question, report({}, "Shared"));
  assert.ok(await recall(m, CHECKER, part, { show: ["Other"], theorem: "Other", bytes: { relation: "R", argument: 0 } }));
  assert.equal(await recall(m, CHECKER, part, { show: ["Other", "Shared"], theorem: "Other" }), undefined);
  assert.equal(await recall(m, CHECKER, part, { show: ["Other"], theorem: "Shared", bytes: { relation: "R", argument: 0 } }), undefined);
});

test("an answer in the wrong place is not used", async () => {
  const m = memory();
  await store(m, CHECKER, part, { show: ["X"], theorem: "X" }, report({}, "Shared"));
  const [[key]] = m.all;
  m.all.set(key, { report: report(answer), when: 1 });
  assert.equal(await recall(m, CHECKER, part, { show: ["X"], theorem: "X" }), undefined);
});
