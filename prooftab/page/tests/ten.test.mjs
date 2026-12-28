import test from "node:test";
import assert from "node:assert/strict";
import { apply, initial, outcome } from "../js/model.js";
import { group, missingBytes, tag, view, MOST } from "../js/pieces.js";
import { PIECE } from "../js/copy.js";
import { nameOf, pieceInfo, subjectOf } from "../js/piece-info.js";
import { PIECES } from "../js/piece-names.js";
import { PINS } from "../js/pins.js";
import { nextUnchecked, recordValid, sizeText, statements, takesPress, tile } from "../js/board.js";
import { QUESTIONS } from "../js/questions.js";
import { scene, spoken } from "../js/ten-story.js";
import { createWatch } from "../js/watch.js";
import { tiles } from "../js/tiles.js";
import { wrap } from "../js/ten-source.js";

const print = (c) => c.repeat(64);
const parts = (n) => Array.from({ length: n }, (_, i) => ({ sha256: `h${i}`, bytes: 100_000 + ((i * 37) % 11) * 40_000, unpacked: 1, checks: 10 + i }));
const total = (list, key) => list.reduce((s, p) => s + p[key], 0);

test("at most seven pieces are shown, and every count stays the real one", () => {
  for (const n of [1, 5, 7, 8, 12, 35, 38]) {
    const real = parts(n), groups = group(real);
    assert.equal(groups.length, Math.min(n, MOST), `${n}`);
    assert.deepEqual(groups.flatMap((g) => g.ids).sort((a, b) => a - b), real.map((_, i) => i), "every real piece is in exactly one");
    assert.equal(total(groups, "bytes"), total(real, "bytes"));
    assert.equal(total(groups, "checks"), total(real, "checks"));
  }
});

test("unnamed neighbours group as Pieces 4 to 12, named pieces say how many they hold", () => {
  const groups = group(parts(38));
  for (const g of groups) assert.equal(tag(g).name, `Pieces ${g.ids[0] + 1} to ${g.ids.at(-1) + 1}`);
  assert.equal(tag(group(parts(3))[2]).number, "3");
  const names = Array(12).fill(undefined).map((_, i) => (i < 9 ? "Market calculations" : undefined));
  const named = group(parts(12), { names }).find((g) => g.name);
  assert.equal(tag(named).name, "Market calculations · 9 pieces");
});

test("pieces from an earlier check are never mixed with missing ones, and a whole rule is one piece", () => {
  const earlier = new Set([0, 1, 2]);
  for (const g of group(parts(20), { earlier })) assert.ok(g.ids.every((id) => earlier.has(id) === g.earlier));
  const groups = group(parts(6), { earlier: new Set([2, 4]), ruleOf: () => "The sale rule · checked in question 1" });
  const rule = groups.find((g) => g.rule);
  assert.deepEqual([rule.ids, rule.earlier, tag(rule).name], [[2, 4], true, "The sale rule · checked in question 1"]);
  assert.equal(groups.length, 5);
});

test("a group fills with the summed steps and sets only when every real piece is checked", () => {
  const real = parts(3).map((p, id) => ({ ...p, id, state: "planned", done: 0, total: p.checks }));
  const g = { ids: [0, 1, 2], bytes: 3, checks: 33 };
  assert.equal(view(g, real).state, "planned");
  real[0].state = "loading";
  assert.equal(view(g, real).state, "loading");
  Object.assign(real[0], { state: "checked" });
  Object.assign(real[1], { state: "checking", step: "checking", done: 1, total: 2 });
  const half = view(g, real);
  assert.deepEqual([half.state, half.done, half.total], ["checking", 10 + Math.round(11 / 2), 33]);
  real[1].state = real[2].state = "checked";
  assert.equal(view(g, real).state, "checked");
  for (const p of real) p.state = "remembered";
  assert.equal(view(g, real).state, "remembered");
});

test("the size is what is really missing, plus the checker while it has not been paid for", () => {
  const real = [{ bytes: 900_000 }, { bytes: 1_800_000 }];
  assert.equal(sizeText(missingBytes(real, new Set(), 900_000)), "3.6 MB");
  assert.equal(sizeText(missingBytes(real, new Set([1]))), "0.9 MB");
  assert.equal(sizeText(missingBytes(real, new Set([0, 1]))), "nothing to download");
  assert.equal(sizeText(99_999), "nothing to download");
});

/* A run as the page sees it: the pinned claim holds a second theorem. */
const claim = { theorem: "T.a", statement: print("a"), also: { "T.b": print("b") } };
const proof = { status: "ready", parts: parts(3), claim };
const events = (over = {}) => [
  { type: "planned", workers: 2, parts: proof.parts, require: claim.also },
  ...proof.parts.flatMap((_, id) => [{ type: "loading", id, worker: 0, received: 1 }, { type: "checking", id, worker: 0, step: "checking", done: 1, total: 2 }, { type: "checked", id, worker: 0, ms: 1 }]),
  { type: "joining" }, { type: "joined", statements: 3, axioms: [] },
  { type: "statement", text: null, fingerprint: over.a ?? print("a"), expected: print("a") },
  ...(over.b === null ? [] : [{ type: "confirmed", name: "T.b", fingerprint: over.b ?? print("b") }]),
  { type: "result" },
];
const screen = (shown, more = {}) => scene({
  question: QUESTIONS[0], proof, step: "run", truth: shown, shown, known: new Set(), replay: false, checker: { total: 1, cost: 0 },
  phone: false, supported: true, online: true, workers: 2, groups: 3, ...more,
});
const SUCCESS = /checks out|did the math|you just checked/i;

test("only the finished, matching run says it checks out", () => {
  const shown = initial();
  for (const e of events()) {
    if (e.type !== "result") {
      apply(shown, e);
      assert.doesNotMatch(spoken(screen(shown)), SUCCESS, `after ${e.type}`);
    }
  }
  apply(shown, { type: "result" });
  assert.equal(screen(shown).title, "It checks out.");
  assert.match(screen(shown).text, /^In the code you just checked,/);
});

test("a wrong or unconfirmed second theorem, or a wrong first one, is never a success", () => {
  for (const [over, expected] of [[{ b: print("c") }, "other"], [{ a: print("c") }, "other"], [{ b: null }, "unavailable"]]) {
    const shown = events(over).reduce(apply, initial());
    assert.equal(shown.result.proof, expected);
    assert.doesNotMatch(spoken(screen(shown)), SUCCESS);
  }
  assert.equal(outcome({ parts: [], failure: null, joined: {}, statement: { same: true }, stopped: false, chain: initial().chain }).proof, "unavailable");
});

test("failures keep their own words: no refusal for memory, network or silence, and none of them succeed", () => {
  const fail = (extra, more) => {
    const shown = initial();
    [events()[0], { type: "loading", id: 0, worker: 0, received: 0 }, { type: "failed", id: 0, stage: "check", kind: "unavailable", reason: "x", ...extra }, { type: "result" }].forEach((e) => apply(shown, e));
    return screen(shown, more);
  };
  const cases = [
    [fail({ stage: "download" }), "unavailable", "Couldn't finish."],
    [fail({ stage: "download" }, { online: false }), "offline", "You're offline."],
    [fail({ stage: "quiet" }), "quiet", "The check went quiet."],
    [fail({ reason: "out of memory" }), "memory", "Your device ran out of memory."],
    [fail({ kind: "refused" }), "refused", "This one doesn't check out."],
  ];
  for (const [now, moment, title] of cases) {
    assert.deepEqual([now.moment, now.title], [moment, title]);
    assert.doesNotMatch(spoken(now), SUCCESS);
  }
  assert.equal(fail({ reason: "out of memory" }, { workers: 1 }).button.action, "send");
});

test("a question that is not packaged, or a browser that cannot check, offers no check and claims nothing", () => {
  for (const more of [{ proof: { status: "unpackaged", parts: [] } }, { proof: { status: "broken", parts: [] } }, { supported: false }]) {
    const now = screen(initial(), { step: "picture", ...more });
    assert.equal(now.button, undefined);
    assert.doesNotMatch(spoken(now), SUCCESS);
  }
});

test("the heavy questions do not start on a phone by themselves", () => {
  const now = screen(initial(), { step: "picture", question: QUESTIONS[8], phone: true });
  assert.deepEqual([now.moment, now.button.action, now.link.action], ["heavy-phone", "anyway", "send"]);
});

test("a saved check counts only for exactly the statements and pieces pinned now", () => {
  const record = { when: 0, statements: statements(claim), parts: proof.parts.map((p) => p.sha256) };
  assert.equal(recordValid(record, claim, proof), true);
  assert.equal(recordValid({ ...record, statements: { ...record.statements, "T.b": print("c") } }, claim, proof), false);
  assert.equal(recordValid({ ...record, parts: ["h0"] }, claim, proof), false);
  assert.equal(recordValid(record, claim, { status: "unpackaged", parts: [] }), false);
  assert.equal(recordValid(undefined, claim, proof), false);
});

test("tiles say what is true, and the next question is the next one that can be checked", () => {
  const at = (more) => tile(QUESTIONS[1], { proof: { status: "ready", parts: parts(6), known: new Set(), missing: 1_100_000 }, checked: false, started: false, phone: false, supported: true, ...more });
  assert.deepEqual([at().line, at().aria], ["1.1 MB", "Question 2 of 10. Is my payout sent to me? Not checked yet. 1.1 megabytes."]);
  const paused = at({ started: true, proof: { status: "ready", parts: parts(6), known: new Set([0, 1, 2]), missing: 1 } });
  assert.equal(paused.line, "3 of 6 pieces");
  assert.equal(at({ checked: true }).line, "Checked");
  assert.equal(at({ supported: false }).line, "Read only");
  assert.equal(at({ proof: { status: "unpackaged" } }).line, "Not packaged yet");
  assert.equal(nextUnchecked(1, (id) => id !== 2, new Set([3])).id, 4);
  assert.equal(nextUnchecked(3, (id) => id <= 3, new Set([1, 2])), undefined);
});

test("the board is one slab: ten tiles that fill it, with tabs on the long seams", () => {
  for (const [width, wide, height] of [[342, false, 508], [600, true, 600]]) {
    const plan = tiles(width, wide);
    assert.equal(plan.cells.length, 10);
    assert.equal(plan.height, height);
    assert.equal(plan.cells.reduce((s, c) => s + c.w * c.h, 0), width * height);
    assert.ok(plan.keys.length > 6);
  }
});

test("the watchdog ends a silent run, names the silent piece and waits while the page is hidden", () => {
  let now = 0, tick, quiet = [], visible = true;
  const watch = createWatch({ limit: 30_000, visible: () => visible, now: () => now, every: (f) => { tick = f; return 1; }, clear: () => { tick = undefined; }, onQuiet: (id) => quiet.push(id) });
  const pass = (seconds) => { for (let i = 0; i < seconds && tick; i++) { now += 1000; tick(); } };
  watch.feed({ type: "loading", id: 3 });
  visible = false; pass(100); visible = true;
  assert.deepEqual(quiet, []);
  pass(20);
  watch.feed({ type: "checking", id: 3 });
  pass(29);
  assert.deepEqual(quiet, []);
  pass(2);
  assert.deepEqual(quiet, [3]);
});

test("the further theorems are confirmed from the joined pieces before the result is passed on", async () => {
  const seen = [];
  const fake = {
    start(on) {
      for (const e of events({ b: null })) on(e);
      return { done: Promise.resolve({ proof: { proof: { meaning: () => ({ kind: "theorem", statement: print("b") }) } } }), stop() {}, cancel() {} };
    },
  };
  wrap(fake, { ...claim })((e) => seen.push(e));
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(seen.slice(-2).map((e) => e.type), ["confirmed", "result"]);
  assert.equal(seen.reduce(apply, initial()).result.proof, "proved");
});

test("every pinned piece has a confirmed name", () => {
  const pinned = [...PINS.base, ...Object.values(PINS.entries).flatMap((entry) => entry.parts)].map(([sha]) => sha);
  assert.deepEqual(pinned.filter((sha) => !nameOf(sha)), [], "every pinned piece needs an entry in js/piece-names.js");
  for (const [sha, [key, share, total]] of Object.entries(PIECES)) assert.ok(PIECE[key] && share > 0 && share <= 100 && total > 0, sha);
});

test("with names, at most seven boxes, none of them a number, and the question's own piece stays by itself", () => {
  for (const pack of ["sale", "collect", "price", "q1", "q2", "q10", "q6", "q7", "q8", "q9"]) {
    const list = PINS.entries[pack].parts.map(([sha]) => sha), real = parts(list.length);
    const own = (id) => /^rule/.test(subjectOf(list[id]));
    const groups = group(real, { names: list.map(nameOf), solo: own });
    assert.ok(groups.length <= MOST, pack);
    assert.deepEqual(groups.flatMap((g) => g.ids).sort((a, b) => a - b), real.map((_, i) => i), pack);
    for (const g of groups) assert.ok(tag(g).name && tag(g).number === "", `${pack} ${JSON.stringify(tag(g))}`);
    for (const g of groups.filter((x) => x.ids.some(own))) assert.equal(g.ids.length, 1, pack);
  }
});

test("a box says what it mostly holds", () => {
  const [sha] = Object.entries(PIECES).find(([, [key, share]]) => key === "steps" && share < 60);
  assert.match(pieceInfo([sha], "Program steps", () => "").line, /^This, plus shared groundwork\./);
  const [rule] = Object.entries(PIECES).find(([, [key]]) => key === "rule1");
  assert.equal(pieceInfo([rule], "The minimum", (n) => `promise ${n}`).line, "Puts it all together: promise 1");
});

test("the same failure twice on a device offers the next question first, without blaming the proof", () => {
  const sha = PINS.base[0][0];
  const shown = { result: { proof: "unavailable" }, failure: { stage: "check", id: 0, reason: "stack" }, parts: [] };
  const input = { question: { ask: "a", promise: "b" }, proof: { status: "ready", parts: [{ sha256: sha, bytes: 1, checks: 1 }] }, step: "run", known: new Set(), shown, truth: shown, online: true, workers: 1, supported: true, checker: { cost: 0, total: 0 }, next: { ask: "next one", id: 2 } };
  const first = scene(input), second = scene({ ...input, again: true });
  assert.deepEqual([first.button.action, first.text], ["retry", "Your device couldn't finish a piece of “Basic math”."]);
  assert.deepEqual([second.button.action, second.link.action], ["next", "retry"]);
  assert.match(second.text, /needs another browser or a computer\. That says nothing about the proof\./);
});

test("a press on a check is taken at once, unless the same button was just pressed", () => {
  const press = (over) => takesPress({ action: "check", now: 1000, pressable: 1300, pressedAt: -Infinity, repeated: false, gap: 350, ...over });
  assert.equal(press(), true, "a question that has just opened");
  assert.equal(press({ pressedAt: 900 }), false, "the second press on “Next question”");
  assert.equal(press({ repeated: true }), false, "the second click of a double click");
  assert.equal(press({ pressedAt: 900, now: 1300 }), true, "after the gap");
  assert.equal(press({ action: "pause" }), false, "another button that has just appeared");
  assert.equal(press({ action: "next", now: 1300 }), true);
});

test("a press that is kept while pieces are cleaned up leaves nothing to press", () => {
  const input = { step: "picture", question: QUESTIONS[0], proof: { status: "ready", parts: parts(3) }, known: new Set(), truth: initial(), shown: initial(), checker: { total: 1, cost: 1 }, supported: true };
  assert.equal(scene(input).button.action, "check");
  const now = scene({ ...input, pressed: true });
  assert.deepEqual([now.button, now.link], [undefined, undefined]);
  assert.match(now.small, /^Starting/);
  assert.equal(scene({ ...input, question: { ...QUESTIONS[0], heavy: true }, phone: true, pressed: true }).button, undefined);
});
