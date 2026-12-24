import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { FOOTER, MATH } from "../js/copy.js";
import { CREDIT_LINKS, segments } from "../js/credits.js";
import { PINS } from "../js/pins.js";

const NAMED = /nanoda|Chris Bailey|Lean 4|lean-svm|percolator-lean|Anatoly Yakovenko|PerpUp Labs/g;

test("every named project or person in the footer carries its link", () => {
  assert.equal(FOOTER.about.length, 2);
  for (const texts of [[FOOTER.line], FOOTER.about]) {
    const parts = texts.flatMap(segments);
    for (const [words, url] of parts) {
      if (url === undefined) assert.doesNotMatch(words, NAMED, words);
      else assert.match(url, /^https:\/\/github\.com\//);
    }
    assert.ok(parts.some(([, url]) => url));
  }
  const linked = (texts) => texts.flatMap(segments).filter(([, url]) => url).map(([words]) => words);
  assert.deepEqual(linked([FOOTER.line]), ["PerpUp Labs", "nanoda", "Chris Bailey"]);
  assert.deepEqual(linked(FOOTER.about), ["nanoda", "Chris Bailey", "Lean 4", "lean-svm", "Anatoly Yakovenko", "percolator-lean", "PerpUp Labs"]);
  assert.doesNotMatch([FOOTER.line, ...FOOTER.about].join(" "), /\d\.\d|[0-9a-f]{7}|example/i);
});

test("the footer links the guide to using ProofTab", () => {
  assert.deepEqual(FOOTER.guide.split(/[[\]]/).length, 3);
  assert.deepEqual(segments(FOOTER.guide).filter(([, url]) => url), [["Read the guide", "https://github.com/ganjathang/perpup-labs/tree/main/prooftab"]]);
});

test("the paragraphs stand in the footer only", () => {
  assert.equal(MATH.credit, undefined);
  const users = readdirSync(new URL("../js/", import.meta.url)).filter((file) => /FOOTER\.about/.test(readFileSync(new URL(`../js/${file}`, import.meta.url), "utf8")));
  assert.deepEqual(users, ["credits.js"]);
});

test("the addresses are those of the list of sources", () => {
  const listed = JSON.stringify(PINS.origin);
  for (const [name, url] of Object.entries(CREDIT_LINKS)) if (!url.startsWith(CREDIT_LINKS["PerpUp Labs"])) assert.ok(listed.includes(url), name);
});
