import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { statements } from "../js/board.js";
import { NOTICES } from "../js/notices.js";
import { QUESTIONS } from "../js/questions.js";
import { textsOf } from "../js/ten-math.js";
import { claimFor } from "../js/ten-source.js";

const { entries } = JSON.parse(readFileSync(new URL("../data/questions.json", import.meta.url), "utf8"));
const theorems = Object.values(entries).flatMap((entry) => entry.theorems ?? []);

for (const question of QUESTIONS) {
  test(`question ${question.id} shows the text of every theorem of its pack`, () => {
    const claim = claimFor(question), texts = textsOf(claim, theorems);
    for (const name of question.needs) assert.ok(Object.hasOwn(statements(claim), name) && texts.get(name), name);
    for (const name of Object.keys(statements(claim))) assert.ok(texts.get(name), name);
  });
}

test("a text with another fingerprint is never shown for a pinned name", () => {
  const claim = claimFor(QUESTIONS[4]);
  const other = theorems.map((t) => ({ ...t, fingerprint: "0".repeat(64) }));
  assert.equal(textsOf(claim, other).size, 0);
});

test("the license texts name the checker and every compiled crate, with the license texts", () => {
  for (const word of ["nanoda_lib", "Apache License", "Version 2.0, January 2004", "Permission is hereby granted", "hashbrown", "serde_json", "num-bigint"]) assert.ok(NOTICES.includes(word), word);
});

test("the page serves the notices of the kit as they are", () => {
  for (const name of ["NOTICE", "LICENSE-nanoda", "THIRD-PARTY-LICENSES.txt"]) {
    assert.ok(NOTICES.includes(readFileSync(new URL(`../../kit/${name}`, import.meta.url), "utf8").trimEnd()), name);
  }
});
