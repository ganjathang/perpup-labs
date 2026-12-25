import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { LINES } from "../js/lines.js";
import { QUESTIONS } from "../js/questions.js";
import { statements } from "../js/board.js";
import { claimFor } from "../js/ten-source.js";

const { entries } = JSON.parse(readFileSync(new URL("../data/questions.json", import.meta.url), "utf8"));
const theorems = Object.values(entries).flatMap((entry) => entry.theorems ?? []);
const flat = (text) => text.replace(/\s+/g, " ").trim();

test("every question has two to four pairs", () => {
  for (const question of QUESTIONS) {
    const { when, pairs } = LINES[question.id] ?? {};
    assert.ok(when, `question ${question.id}`);
    assert.ok(pairs.length >= 2 && pairs.length <= 4, `question ${question.id}: ${pairs.length}`);
  }
});

test("every piece is a literal part of the pinned statement of a theorem the question rests on", () => {
  for (const question of QUESTIONS) {
    const pinned = statements(claimFor(question));
    for (const { theorem, piece, says } of LINES[question.id].pairs) {
      assert.ok(question.needs.includes(theorem), `question ${question.id}: ${theorem}`);
      const found = theorems.find((x) => x.name === theorem && x.fingerprint === pinned[theorem]);
      assert.ok(found, theorem);
      assert.ok(flat(found.source).includes(flat(piece)), `question ${question.id}: ${piece}`);
      assert.equal(piece, flat(piece), "stored with its white space collapsed");
      assert.ok(says.endsWith("."), says);
    }
  }
});
