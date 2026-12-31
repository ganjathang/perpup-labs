// The first layer without a browser. The words come from data/answers.json and may change; what is held here is
// their shape, the order, the links and that the page says nothing the file does not.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  answersFor, commitUrl, drawable, exitsFor, fileUrl, holdingOrder, issueUrl, linesFor, powersByHolder, proofOfLine, readStamp, REPOSITORY, wayOf,
} from "../js/plain-model.js";
import { staticFirst, withFirst } from "../tools/static-first.mjs";

const file = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const data = JSON.parse(file("data/answers.json"));
const html = file("index.html");
const holdings = Object.keys(data.holdings);

test("the first question stands in the page as the answers give it (node tools/static-first.mjs writes it)", () => {
  assert.equal(withFirst(html, data), html);
});

test("the static block says what the state answers before the state, and escapes what it is given", () => {
  const made = structuredClone(data);
  made.questions[0].asks = "Is <this> it & that?";
  for (const answer of made.questions[0].released.answers) answer.state = "yes";
  made.questions[0].note = "For everybody.";
  const block = staticFirst(made);
  assert.ok(block.includes("Is &lt;this&gt; it &amp; that?"));
  assert.ok(block.indexOf("pa-asks") < block.indexOf("pa-state"));
  assert.equal(block.split("For everybody.").length, 2, "a note stands once");
});

test("the static block gives one verdict, the question of the chosen holding, and what comes next inside the details", () => {
  const made = structuredClone(data);
  for (const answer of made.questions[0].released.answers) answer.state = "yes";
  made.questions[0].released.answers[0].asks = "Is this mine?";
  made.questions[0].released.answers[1].asks = "Is that theirs?";
  const block = staticFirst(made), fold = block.indexOf('data-key="details"');
  assert.ok(block.includes("Is this mine?") && block.includes("Is that theirs?") && !block.includes("pa-open") && !block.includes("Next to close"));
  assert.ok(!staticFirst(data).includes("pa-word"), "a heading that asks no yes or no gets no verdict");
  assert.ok(fold > 0 && block.indexOf("pa-next") > fold && block.indexOf("pa-note") > fold);
  for (const state of ["partly", "open"]) assert.ok(!staticFirst(data).includes(`data-state="${state}"`), state);
});

test("the answers can be drawn whole, and a broken file is refused before anything is replaced", () => {
  assert.ok(drawable(data));
  const broken = [
    (d) => d.questions[0].released.evidence.push(null),
    (d) => delete d.questions[1].next.open,
    (d) => (d.questions[2].released.answers[0].state = "maybe"),
    (d) => (d.questions[3].released.answers = []),
    (d) => (d.exits[0].released = { name: "x", steps: [{ command: "sell" }] }),
    (d) => (d.questions[1].released.evidence[0].refs = [{ kind: "file", file: 5 }]),
    (d) => (d.questions[1].released.evidence[0].refs = [{ kind: "file", file: "a", name: {} }]),
    (d) => (d.questions[1].released.open[0].issue = 7),
    (d) => (d.exits[0].released.after = []),
    (d) => delete d.holdings,
    (d) => (d.powers.operator = null),
  ];
  for (const harm of broken) {
    const copy = structuredClone(data);
    harm(copy);
    assert.ok(!drawable(copy), String(harm));
  }
  assert.ok(!drawable(null) && !drawable([]) && !drawable({}));
});

test("the chosen holding comes first and the others stay", () => {
  for (const q of data.questions) {
    for (const version of ["released", "next"]) {
      for (const holding of holdings) {
        const { mine, others, shared } = answersFor(q[version], holding);
        assert.ok(mine.holdings.includes(holding));
        assert.equal(1 + others.length, q[version].answers.length);
        const said = [mine, ...others].flatMap((a) => a.more).concat(shared);
        for (const sentence of q[version].answers.flatMap((a) => a.more ?? [])) assert.ok(said.includes(sentence), sentence);
        assert.equal(linesFor(q[version], holding).length, q[version].evidence.length);
      }
    }
  }
  assert.equal(holdingOrder(data.holdings, "pool")[0], "pool");
  assert.equal(exitsFor(data.exits, data.holdings, "pool")[0].holding, "pool");
  assert.equal(exitsFor(data.exits, data.holdings, "pool").length, data.exits.length);
});

test("an exit takes what holds for every version and what this version says of its own", () => {
  const exit = { name: "A request", needs: "A price.", kind: "choose", steps: [{ command: "execute", text: "Run it." }], next: { kind: "sequence", after: "Then collect." } };
  assert.deepEqual(wayOf(exit, "released"), { name: "A request", needs: "A price.", kind: "choose", steps: exit.steps, after: undefined });
  assert.equal(wayOf(exit, "next").kind, "sequence");
  assert.equal(wayOf(exit, "next").after, "Then collect.");
});

test("a proven line says where the page checks it, or that it does not", () => {
  for (const line of data.questions.flatMap((q) => [...q.released.evidence, ...q.next.evidence])) {
    const proof = proofOfLine(line);
    if (line.label !== "Proven in Lean") assert.equal(proof, null);
    else assert.ok(["tile", "earlier", "ten", "none"].includes(proof.kind));
    if (line.earlierQuestion) assert.deepEqual(proof, { kind: "earlier", id: line.earlierQuestion });
  }
});

test("every power stands once under its holder", () => {
  const held = powersByHolder(data.powers);
  assert.equal(held.reduce((n, [, list]) => n + list.length, 0), data.powers.operator.length + data.powers.others.length);
  assert.ok(held.every(([holder, list]) => list.every((p) => p.holder === holder)));
});

test("links go to the public repository only, whatever the file names", () => {
  const sha = "a".repeat(40);
  assert.equal(issueUrl("ganjathang/perpup-labs#5"), "https://github.com/ganjathang/perpup-labs/issues/5");
  assert.equal(issueUrl("somebody/else#5"), undefined);
  assert.equal(fileUrl(sha, "docs/TRUST.md"), `${REPOSITORY}/blob/${sha}/docs/TRUST.md`);
  assert.equal(commitUrl(sha), `${REPOSITORY}/commit/${sha}`);
  for (const path of ["../x", "a/../../b", "/etc/x", "https://example.test/x", "a b", "x?y", "x#y"]) assert.equal(fileUrl(sha, path), undefined, path);
  for (const commit of ["main", "abc", `${sha}/x`, undefined]) assert.equal(commitUrl(commit), undefined);
  assert.doesNotMatch(file("js/plain.js"), /\.repository/, "the address of the repository is not read from the file");
});

test("a recorded read is told with network, slot, time and who recorded it", () => {
  assert.equal(readStamp({ slot: 1234567, time: "2026-01-02T03:04:05Z" }), "Devnet, slot 1,234,567, January 2, 2026 at 03:04 UTC, recorded by us.");
});

test("the first layer asks for no proof and no chain", () => {
  const plain = file("js/plain.js") + file("js/plain-model.js");
  assert.doesNotMatch(plain, /kit\/|openLive|openTen|openChain|api\.devnet|\.part\.gz/);
  const asked = [...plain.matchAll(/fetched\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.deepEqual(asked.sort(), ["answers.json", "recorded-reads.json"]);
});

test("an address of the ten hides the answers before the first paint", () => {
  assert.match(html, /<script src="js\/first\.js"><\/script>/);
  for (const name of ['"q"', '"read"', '"proof"', '"mode"']) assert.ok(file("js/first.js").includes(name), name);
});

test("in the page as it is served the step to the ten stands after the answers", () => {
  assert.ok(html.indexOf('class="pa-step"') > html.indexOf('class="pa-main"'));
});

test("the commit line of the checked proofs leads to the public repository, not to the private revision", () => {
  const page = readFileSync(new URL("../js/plain.js", import.meta.url), "utf8");
  assert.match(page, /commit\("Proofs checked on this page, published in:", PUBLIC_COMMIT\)/);
  assert.ok(!page.includes("checkedProofs"));
});
