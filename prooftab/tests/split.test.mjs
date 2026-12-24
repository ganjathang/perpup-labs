// Attacks on splitting and joining, with the real checker: node --test tests/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openChecker } from "../kit/checker.js";
import { join } from "../kit/join.js";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const known = JSON.parse(read("../kit/known.json"));
const run = await openChecker(readFileSync(new URL("../kit/checker.wasm", import.meta.url)));
const GOAL = "Nat.add_comm";

const honest = () => JSON.parse(read("fixtures/add-comm/chunks.json")).chunks
  .map(({ file, check }) => new Part(read(`fixtures/add-comm/${file}`), check));

/** One chunk that a test can change. Appended entries get the next free number. */
class Part {
  constructor(text, check) {
    this.lines = text.trimEnd().split("\n").map((l) => JSON.parse(l));
    this.check = check;
    this.next = { in: 1, il: 1, ie: 0 };
    for (const l of this.lines) for (const k of ["in", "il", "ie"]) if (k in l) this.next[k] = l[k] + 1;
  }
  text() { return `${this.lines.map((l) => JSON.stringify(l)).join("\n")}\n`; }
  add(kind, entry) {
    const key = JSON.stringify(entry);
    const old = this.lines.find((l) => { const { [kind]: at, ...rest } = l; return at !== undefined && JSON.stringify(rest) === key; });
    if (old) return old[kind];
    const at = this.next[kind]++;
    this.lines.push({ [kind]: at, ...entry });
    return at;
  }
  name(text) { return text.split(".").reduce((pre, str) => this.add("in", { str: { pre, str } }), 0); }
  nameOf(at) {
    if (at === 0) return "";
    const { str, num } = this.lines.find((l) => l.in === at);
    const pre = this.nameOf((str ?? num).pre);
    return `${pre ? `${pre}.` : ""}${str ? str.str : num.i}`;
  }
  constant(name, us = []) { return this.add("ie", { const: { name: this.name(name), us } }); }
  app(...parts) { return parts.reduce((fn, arg) => this.add("ie", { app: { arg, fn } })); }
  number(n) { return this.add("ie", { natVal: String(n) }); }
  /** The declaration line that declares `name`, as [kind, body]. */
  find(name) {
    for (const line of this.lines) {
      const [[kind, body]] = Object.entries(line);
      const names = kind === "inductive" ? [...body.types, ...body.ctors, ...body.recs] : [body];
      if (["thm", "def", "axiom", "opaque", "quot", "inductive"].includes(kind) && names.some((n) => this.nameOf(n.name) === name)) return { line, kind, body };
    }
    return undefined;
  }
  /** `a = b` for two numbers. Needs Nat and Eq in the part. */
  equal(a, b) {
    const one = this.add("il", { succ: 0 });
    return this.app(this.constant("Eq", [one]), this.constant("Nat"), a, b);
  }
  theorem(name, type, value) { this.lines.push({ thm: { name: this.name(name), levelParams: [], type, value } }); }
  axiom(name, type) { this.lines.push({ axiom: { isUnsafe: false, name: this.name(name), levelParams: [], type } }); }
}

async function report(part, options = {}) {
  const bytes = new TextEncoder().encode(part.text());
  return run({ size: bytes.length, write: (v) => v().set(bytes), ranges: part.check, ...options });
}

/** Checks all parts and joins them. Every part has to pass, so that the joiner is what refuses. */
async function verify(parts, goal = GOAL) {
  const reports = [];
  for (const part of parts) {
    const result = await report(part);
    assert.ok(result.ok, `a part was refused: ${result.error}`);
    reports.push(result.report);
  }
  return join(reports, goal, known);
}

const partWith = (parts, wanted) => {
  const part = parts.find((p) => { const f = p.find(wanted.name); return f && f.kind === wanted.kind; });
  assert.ok(part, `no part has ${wanted.kind} ${wanted.name}`);
  return part;
};
/** A part that holds Nat and Eq and can take extra declarations, all of which are checked. */
const base = () => {
  const part = honest().find((p) => p.find("Eq") && p.find("Nat") && p.find("Nat.add"));
  const keep = new Set(["Nat", "Eq", "PProd", "PUnit", "Nat.casesOn", "Nat.below", "Nat.brecOn.go", "Nat.brecOn", "Nat.add.match_1", "Nat.add._f", "Nat.add"].map((n) => part.find(n)?.line));
  part.lines = part.lines.filter((l) => "meta" in l || "in" in l || "il" in l || "ie" in l || keep.has(l));
  part.check = "all";
  return part;
};

test("an honest set of parts proves the theorem", async () => {
  const result = await verify(honest());
  assert.equal(result.theorem, GOAL);
  assert.deepEqual(result.axioms, []);
});

test("the order in which parts arrive does not matter", async () => {
  await verify(honest().reverse());
});

test("every single missing part is noticed", async () => {
  for (let i = 0; i < honest().length; i++) {
    await assert.rejects(verify(honest().filter((_, at) => at !== i)), /not checked in any part|not proved in any part/);
  }
});

test("a part that checks less than it should is noticed", async () => {
  const parts = honest();
  partWith(parts, { kind: "inductive", name: "Nat" });
  parts[0].check = "";
  await assert.rejects(verify(parts), /not checked in any part/);
});

test("a theorem handed over as an assumption everywhere is refused", async () => {
  const parts = honest();
  const { line, body } = partWith(parts, { kind: "thm", name: "Nat.succ_add" }).find("Nat.succ_add");
  delete line.thm;
  line.axiom = { isUnsafe: false, levelParams: body.levelParams, name: body.name, type: body.type };
  await assert.rejects(verify(parts), /Nat\.succ_add is assumed but was not proved/);
});

test("an assumption with another statement than the proved one is refused", async () => {
  const part = base();
  part.axiom("Nat.succ_add", part.equal(part.number(0), part.number(1)));
  await assert.rejects(verify([...honest(), part]), /assumes something else under the name Nat\.succ_add/);
});

test("another content of an assumed definition is refused", async () => {
  const changes = [
    (b) => { b.hints = "opaque"; },
    (b) => { b.value = b.type; },
  ];
  for (const change of changes) {
    const part = base();
    change(part.find("Nat.add").body);
    part.check = "";
    await assert.rejects(verify([...honest(), part]), /Nat\.add is used in part \d+ in another form/);
  }
});

test("changed marks and rules of an assumed inductive type are refused", async () => {
  const changes = [
    (b) => { b.types[0].isRec = !b.types[0].isRec; },
    (b) => { b.recs[0].rules[0].rhs = b.recs[0].rules[1].rhs; },
    (b) => { b.recs[0].k = true; },
    (b) => { b.ctors[1].numFields = 0; },
  ];
  for (const change of changes) {
    const part = base();
    change(part.find("Nat").body);
    part.check = "";
    await assert.rejects(verify([...honest(), part]), /another form|not checked in any part/);
  }
});

test("a definition handed over as an axiom is refused", async () => {
  const part = base();
  const { line, body } = part.find("Nat.add");
  delete line.def;
  line.axiom = { isUnsafe: false, levelParams: body.levelParams, name: body.name, type: body.type };
  part.check = "";
  await assert.rejects(verify([...honest(), part]), /assumes something else under the name Nat\.add/);
});

test("two parts that prove each other's assumption are refused", async () => {
  const circle = [["Lie.a", "Lie.b"], ["Lie.b", "Lie.a"]].map(([assumed, proved]) => {
    const part = base();
    const lie = part.equal(part.number(0), part.number(1));
    part.axiom(assumed, lie);
    part.theorem(proved, lie, part.constant(assumed));
    return part;
  });
  await assert.rejects(verify([...honest(), ...circle], "Lie.a"), /in a circle/);
});

test("a circle over three parts is refused", async () => {
  const circle = [["Lie.a", "Lie.b"], ["Lie.b", "Lie.c"], ["Lie.c", "Lie.a"]].map(([assumed, proved]) => {
    const part = base();
    const lie = part.equal(part.number(0), part.number(1));
    part.axiom(assumed, lie);
    part.theorem(proved, lie, part.constant(assumed));
    return part;
  });
  await assert.rejects(verify([...honest(), ...circle], "Lie.b"), /in a circle/);
});

test("a theorem cannot prove itself inside one part", async () => {
  const part = base();
  const lie = part.equal(part.number(0), part.number(1));
  part.axiom("Lie", lie);
  part.theorem("Lie", lie, part.constant("Lie"));
  assert.equal((await report(part)).ok, false);
});

test("one name with two proved statements is refused", async () => {
  const [one, two] = [1, 2].map((n) => {
    const part = base();
    const level = part.add("il", { succ: 0 });
    part.theorem("Same", part.equal(part.number(n), part.number(n)), part.app(part.constant("Eq.refl", [level]), part.constant("Nat"), part.number(n)));
    return part;
  });
  await assert.rejects(verify([...honest(), one, two], "Same"), /Same has two different meanings/);
});

test("names that look alike stay different", async () => {
  const part = base();
  const lie = part.equal(part.number(0), part.number(1));
  const joined = part.add("in", { str: { pre: 0, str: "Nat.succ_add" } });
  part.lines.push({ axiom: { isUnsafe: false, name: joined, levelParams: [], type: lie } });
  await assert.rejects(verify([...honest(), part]), /«Nat\.succ_add» is assumed but was not proved/);
});

test("a line break in a name, which could forge a line of the report, is refused", async () => {
  const part = base();
  const lie = part.equal(part.number(0), part.number(1));
  const forged = part.add("in", { str: { pre: 0, str: `x\ntheorem\tchecked\t${"0".repeat(64)}\t${"0".repeat(64)}\tLie` } });
  part.lines.push({ axiom: { isUnsafe: false, name: forged, levelParams: [], type: lie } });
  await assert.rejects(verify([...honest(), part], "Lie"), /a name has invisible characters/);
});

test("an axiom with a trusted name and a false statement is refused", async () => {
  const part = base();
  const lie = part.equal(part.number(0), part.number(1));
  part.axiom("propext", lie);
  part.theorem("Lie", lie, part.constant("propext"));
  await assert.rejects(verify([...honest(), part], "Lie"), /propext is not the standard axiom/);
});

test("a goal that is no theorem, or not there, is refused", async () => {
  await assert.rejects(verify(honest(), "Nat.add"), /is not a theorem/);
  await assert.rejects(verify(honest(), "Nat.nothing"), /was not checked in any part/);
});

test("a hole in the list of reports is refused", async () => {
  const { report: good } = await report(honest()[0]);
  const list = [good];
  list.length = 2;
  assert.throws(() => join(list, GOAL, known), /part 2 has no report/);
});

test("damaged reports are refused", async () => {
  const { report: good } = await report(honest()[0]);
  for (const bad of [good.replace("\tchecked\t", "\tfine\t"), `${good}\n`, good.replace(/[0-9a-f]{64}/, "0"), `${good}\naxiom\tchecked\t${"0".repeat(64)}\t-\tx`]) {
    assert.throws(() => join([bad], GOAL, known), /damaged|reported as checked/);
  }
});

// Input 1 of the first outside review: the displayed conclusion must not point at another variable.
const pi = (part, name, type, body) => part.add("ie", { forallE: { binderInfo: "default", body, name: part.name(name), type } });
const lam = (part, name, type, body) => part.add("ie", { lam: { binderInfo: "default", body, name: part.name(name), type } });
/** `t : ∀ P : Prop, P → ∀ Q : Prop, P`, with the given names for the three variables. */
function firstProposition(part, [p, h, q]) {
  const v = (i) => part.add("ie", { bvar: i });
  const prop = part.add("ie", { sort: 0 });
  part.theorem("t", pi(part, p, prop, pi(part, h, v(0), pi(part, q, prop, v(2)))), lam(part, p, prop, lam(part, h, v(0), lam(part, q, prop, v(1)))));
  return part;
}

test("two variables with one name are told apart in the text", async () => {
  const { report: text } = await report(firstProposition(base(), ["P", "h", "P"]), { show: ["t"] });
  assert.equal(join([text], "t", known).texts.t, "theorem @t : ∀ (P : Prop), ∀ (h : P), ∀ (P_1 : Prop), P");
});

test("a variable cannot take the name of a constant, a keyword, a number or an earlier replacement", async () => {
  for (const names of [["Nat", "Prop", "Prop"], ["P", "P_1", "P"], ["5", "a b", "x"], ["Р", "P", "a\nb"], ["", "", ""], ["@P", "(P", "P)"]]) {
    const { report: text } = await report(firstProposition(base(), names), { show: ["t"] });
    const shown = join([text], "t", known).texts.t;
    const [, p, h, , q, end] = shown.match(/^theorem @t : ∀ \((\S+) : Prop\), ∀ \((\S+) : (\S+)\), ∀ \((\S+) : Prop\), (\S+)$/);
    assert.equal(new Set([p, h, q]).size, 3, shown);
    assert.equal(end, p);
    assert.doesNotMatch(shown, /[^\x20-\x7e∀]/);
  }
});

// Input 2: the interface of a theorem must not replace the text of the checked theorem.
test("the text comes from the checked declaration, whatever the order of the parts", async () => {
  const checked = firstProposition(base(), ["P", "h", "Q"]);
  const user = firstProposition(base(), ["A", "b", "C"]);
  const { thm } = user.lines.pop();
  user.lines.push({ axiom: { isUnsafe: false, levelParams: [], name: thm.name, type: thm.type } });
  user.theorem("uses", thm.type, user.constant("t"));
  const reports = [];
  for (const part of [checked, user]) reports.push((await report(part, { show: ["t"] })).report);
  for (const order of [reports, [...reports].reverse()]) {
    assert.equal(join(order, "uses", known).texts.t, "theorem @t : ∀ (P : Prop), ∀ (h : P), ∀ (Q : Prop), P");
  }
});

test("a text with another fingerprint than the checked declaration is refused", async () => {
  const { report: good } = await report(firstProposition(base(), ["P", "h", "Q"]), { show: ["t"] });
  const [head, ...lines] = good.split("\n");
  const changed = JSON.parse(head);
  changed.shown.t.hash = "0".repeat(64);
  assert.throws(() => join([[JSON.stringify(changed), ...lines].join("\n")], "t", known), /does not belong to the checked declaration/);
});

// Input 3: a wrong declaration that no part contains does not matter for the target, and the result
// claims nothing about it.
test("a result speaks only about what the parts contain", async () => {
  const whole = firstProposition(base(), ["P", "h", "Q"]);
  whole.theorem("u", whole.equal(whole.number(0), whole.number(1)), whole.constant("t"));
  assert.equal((await report(whole)).ok, false);
  const kept = firstProposition(base(), ["P", "h", "Q"]);
  const { report: text } = await report(kept);
  const proof = join([text], "t", known);
  assert.equal(proof.meaning("u"), undefined);
  assert.throws(() => join([text], "u", known), /was not checked in any part/);
});

test("a text shows universes, arguments and number literals", async () => {
  const part = base();
  const level = part.add("il", { succ: 0 });
  part.theorem("two", part.equal(part.number(2), part.number(2)), part.app(part.constant("Eq.refl", [level]), part.constant("Nat"), part.number(2)));
  const { report: text } = await report(part, { show: ["two", "Eq.refl"] });
  const { texts } = join([text], "two", known);
  assert.equal(texts.two, "theorem @two : @Eq.{1} @Nat 2 2");
  assert.equal(texts["Eq.refl"], "constructor @Eq.refl.{$u_1} : ∀ {x : Sort $u_1}, ∀ (a : x), @Eq.{$u_1} x a a");
});

// Second outside review.
test("a variable with the name of a constant is renamed visibly", async () => {
  const part = base();
  const one = part.add("il", { succ: 0 });
  const [nat, zero] = [part.constant("Nat"), part.constant("Nat.zero")];
  const y = part.name("y");
  part.lines.push({ def: { all: [y], hints: "abbrev", levelParams: [], name: y, safety: "safe", type: nat, value: zero } });
  const claim = part.app(part.constant("Eq", [one]), nat, zero, part.constant("y"));
  part.theorem("Fake", pi(part, "y", nat, claim), lam(part, "y", nat, part.app(part.constant("Eq.refl", [one]), nat, zero)));
  const { report: text } = await report(part, { show: ["Fake"] });
  assert.equal(join([text], "Fake", known).texts.Fake, "theorem @Fake : ∀ (y_1 : @Nat), @Eq.{1} @Nat @Nat.zero @y");
});

test("arguments that Lean usually hides are in the text", async () => {
  const part = base();
  const one = part.add("il", { succ: 0 });
  const [nat, zero, prop] = [part.constant("Nat"), part.constant("Nat.zero"), part.add("ie", { sort: 0 })];
  const hidden = (kind, body) => part.add("ie", { [kind]: { binderInfo: "implicit", body, name: part.name("n"), type: nat } });
  const p = part.name("P");
  const value = hidden("lam", part.app(part.constant("Eq", [one]), nat, part.add("ie", { bvar: 0 }), zero));
  part.lines.push({ def: { all: [p], hints: "abbrev", levelParams: [], name: p, safety: "safe", type: hidden("forallE", prop), value } });
  part.theorem("Good", part.app(part.constant("P"), zero), part.app(part.constant("Eq.refl", [one]), nat, zero));
  const { report: text } = await report(part, { show: ["Good"] });
  assert.equal(join([text], "Good", known).texts.Good, "theorem @Good : @P @Nat.zero");
});

test("a part that checks nothing emits no text", async () => {
  const part = firstProposition(base(), ["P", "h", "Q"]);
  part.check = "";
  const { report: text } = await report(part, { show: ["t"], ranges: "" });
  assert.deepEqual(JSON.parse(text.split("\n")[0]).shown, {});
});

test("a conflict names the parts that contradict each other, a gap names none", async () => {
  const parts = honest();
  const blamed = async (list, goal) => verify(list, goal).then(() => assert.fail("accepted"), (error) => error.parts);
  const [one, two] = [1, 2].map((n) => {
    const part = base();
    part.theorem("Same", part.equal(part.number(n), part.number(n)), part.app(part.constant("Eq.refl", [part.add("il", { succ: 0 })]), part.constant("Nat"), part.number(n)));
    return part;
  });
  assert.deepEqual(await blamed([...parts, one, two], "Same"), [parts.length, parts.length + 1]);
  assert.deepEqual(await blamed(parts.slice(1)), []);
});
