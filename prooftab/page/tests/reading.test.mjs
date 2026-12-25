import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { READ } from "../js/copy.js";
import { PUBLIC_SOURCE } from "../js/public-source.js";
import { QUESTIONS } from "../js/questions.js";
import { aboutPercolator, parseReading, parseTerms, parseTexture, placeOf, shortName, sourceLink } from "../js/reading.js";
import { build, merged } from "../tools/reading-data.mjs";

const read = (name) => readFileSync(new URL(`../data/${name}`, import.meta.url));
const json = (name) => JSON.parse(read(name));
const counted = json("reading.json");
const reading = parseReading(json("reading-summary.json"));
const terms = parseTerms(json("reading-terms.json"), reading.source);
const texture = parseTexture(json("texture.json"));

test("what the page loads is made from the count as it stands", () => {
  const made = build(read("reading.json").toString()), source = createHash("sha256").update(read("reading.json")).digest("hex");
  for (const [name, part] of [["reading-summary.json", made.summary], ["reading-terms.json", made.terms]]) {
    assert.equal(json(name).source, source, `${name}: run node tools/reading-data.mjs`);
    assert.deepEqual(json(name), JSON.parse(JSON.stringify(part)), `${name}: run node tools/reading-data.mjs`);
  }
});

test("ranges that touch or overlap become one, file by file", () => {
  const at = (file, from, to) => ({ file, from, to });
  assert.deepEqual(merged([at("b", 1, 2), at("a", 9, 9), at("a", 1, 3), at("a", 4, 5), at("a", 2, 4)]),
    [{ file: "a", ranges: [[1, 5], [9, 9]] }, { file: "b", ranges: [[1, 2]] }]);
});

test("the counts are there for all ten questions", () => {
  assert.ok(reading && terms);
  assert.deepEqual(reading.questions.map((q) => q.id), QUESTIONS.map((q) => q.id));
  for (const question of QUESTIONS) {
    const q = reading.questions[question.id - 1];
    const names = q.theorems.map((t) => t.name);
    for (const name of question.needs) assert.ok(names.includes(name), `question ${question.id}: ${name}`);
    const lines = terms.get(question.id).reduce((n, f) => n + f.ranges.reduce((m, [from, to]) => m + to - from + 1, 0), 0);
    assert.equal(lines, Object.values(q.kinds).reduce((a, b) => a + b, 0), `question ${question.id}`);
  }
  assert.deepEqual(reading.questions.filter(aboutPercolator).map((q) => q.id), [9, 10]);
});

test("the picture has one mark for each of our lines, orange for statements and pale for our terms", () => {
  assert.ok(texture);
  assert.equal(texture.lengths.length, reading.total);
  assert.equal(texture.statements.length, reading.statements);
  assert.equal(texture.terms.length, reading.ownTerms);
});

test("the count of the statements never stands without the lines of their terms", () => {
  const { theorems, statements, ours, beyond, total, ownTerms } = reading;
  const said = (n) => new Intl.NumberFormat("en-US").format(n);
  for (const text of [READ.list.intro(theorems, statements, ours, beyond, statements + (ours - statements) + beyond), READ.picture(total, statements, ownTerms, beyond), `${READ.promises(statements)} ${READ.terms(ours, beyond)}`]) {
    assert.ok(text.includes(said(beyond)), text);
    assert.doesNotMatch(text, /%|percent/);
  }
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(!page.includes(`${said(statements)} lines`), "no count is typed into the page");
});

test("a file that is missing a part is not shown at all", () => {
  assert.equal(parseReading(null), null);
  const summary = json("reading-summary.json");
  assert.equal(parseReading({ ...summary, total: {} }), null);
  assert.equal(parseReading({ ...summary, commit: "main" }), null);
  assert.equal(parseReading({ ...summary, questions: [{ id: 1 }] }), null);
  assert.equal(parseTerms({ questions: [{ id: 1, files: [{ file: "a", ranges: [[3, 1]] }] }] }), null);
  assert.equal(parseTexture([[1], [3], []]), null);
});

test("every question is there exactly once, and each has something to show", () => {
  const summary = json("reading-summary.json"), [first, ...rest] = summary.questions;
  for (const questions of [[], rest, [...summary.questions, first], [first, first, ...rest.slice(1)], [{ ...first, theorems: [] }, ...rest]]) {
    assert.equal(parseReading({ ...summary, questions }), null, JSON.stringify(questions.map((q) => q.id)));
  }
  const file = json("reading-terms.json"), [head, ...tail] = file.questions;
  for (const questions of [[], tail, [head, head, ...tail.slice(1)], [{ ...head, files: [] }, ...tail]]) {
    assert.equal(parseTerms({ ...file, questions }, file.source), null, JSON.stringify(questions.map((q) => q.id)));
  }
});

test("terms made from another count than the summary are not shown", () => {
  const file = json("reading-terms.json");
  assert.ok(parseTerms(file, reading.source));
  assert.equal(parseTerms({ ...file, source: "0".repeat(64) }, reading.source), null);
  assert.equal(parseReading({ ...json("reading-summary.json"), source: undefined }), null);
});

test("lines are linked only at the commit they were counted at", () => {
  const ours = { name: "n", file: `${PUBLIC_SOURCE.folder}/curve/proofs/CurveHandlers.lean`, from: 3, to: 9 };
  const at = { commit: PUBLIC_SOURCE.commit, pins: { leanSvm: "a".repeat(40) } };
  assert.equal(sourceLink(ours, at), `${PUBLIC_SOURCE.repository}/blob/${PUBLIC_SOURCE.commit}/${ours.file}#L3-L9`);
  assert.equal(sourceLink(ours, { ...at, commit: "0".repeat(40) }), undefined);
  assert.equal(sourceLink({ ...ours, file: "lean-svm/LeanSVM/Syscalls.lean" }, at), `https://github.com/aeyakovenko/lean-svm/blob/${"a".repeat(40)}/LeanSVM/Syscalls.lean#L3-L9`);
  assert.equal(sourceLink({ ...ours, file: "percolator-lean/Percolator.lean" }, at), undefined, "no pin, no link");
  assert.equal(sourceLink({ ...ours, file: "generated/curve/X.lean" }, at), undefined);
  assert.equal(placeOf(ours), "CurveHandlers.lean, lines 3 to 9");
  assert.equal(shortName("PerpUpG0003.CurveHandlers.sell_runs"), "CurveHandlers.sell_runs");
});

test("a release holds no stand-in counts", () => {
  if (process.env.PROOFTAB_RELEASE !== "1") return;
  assert.ok(!counted.fixture, "data/reading.json is a stand-in: copy the files of the reading count and run node tools/reading-data.mjs");
  assert.equal(counted.commit, PUBLIC_SOURCE.commit, "counted at another commit than the page links");
});

// The first words stand in the page itself, so that nothing moves when the script arrives.
test("the opening written in the page says what js/copy.js says", () => {
  const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const text of [READ.title, READ.lead, READ.go, READ.scope]) assert.ok(page.includes(`>${text}<`), text);
});
