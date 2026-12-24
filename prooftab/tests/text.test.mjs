// The displayed text of a statement has one reading. Third outside review, finding 1.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openChecker } from "../kit/checker.js";

const run = await openChecker(readFileSync(new URL("../kit/checker.wasm", import.meta.url)));
const META = { meta: { exporter: { name: "lean4export", version: "3.1.0" }, format: { version: "3.1.0" }, lean: { githash: "0", version: "4.36.0" } } };

/** A small file. A name is a list of components: text or a number. A level is a number, a name or [max|imax, a, b] or ["+", a]. */
class File {
  lines = [META];
  ids = new Map();
  next = { in: 1, il: 1, ie: 0 };
  add(kind, entry) {
    const key = kind + JSON.stringify(entry);
    if (!this.ids.has(key)) {
      this.ids.set(key, this.next[kind]);
      this.lines.push({ [kind]: this.next[kind]++, ...entry });
    }
    return this.ids.get(key);
  }
  name(parts) { return parts.reduce((pre, p) => this.add("in", typeof p === "number" ? { num: { pre, i: p } } : { str: { pre, str: p } }), 0); }
  level(l) {
    if (l === 0) return 0;
    if (typeof l === "number") return this.add("il", { succ: this.level(l - 1) });
    if (l.param) return this.add("il", { param: this.name(l.param) });
    const [op, a, b] = l;
    return this.add("il", op === "+" ? { succ: this.level(a) } : { [op]: [this.level(a), this.level(b)] });
  }
  sort(l) { return this.add("ie", { sort: this.level(l) }); }
  constant(name, levels = []) { return this.add("ie", { const: { name: this.name(name), us: levels.map((l) => this.level(l)) } }); }
  bound(kind, type, body) { return this.add("ie", { [kind]: { binderInfo: "default", body, name: this.name(["x"]), type } }); }
  v(i) { return this.add("ie", { bvar: i }); }
  /** A parameter also has to be in the file as a level. */
  params(list) { return list.map((param) => { this.level({ param }); return this.name(param); }); }
  define(name, params, type, value) {
    const n = this.name(name);
    this.lines.push({ def: { all: [n], hints: "abbrev", levelParams: this.params(params), name: n, safety: "safe", type, value } });
  }
  theorem(name, params, type, value) { this.lines.push({ thm: { name: this.name(name), levelParams: this.params(params), type, value } }); }
  async report() {
    const bytes = new TextEncoder().encode(`${this.lines.map((l) => JSON.stringify(l)).join("\n")}\n`);
    return run({ size: bytes.length, write: (v) => v().set(bytes), ranges: "all", show: ["t"] });
  }
}

/** `theorem t : (x : Sort level) → C`, where C is a true proposition with the name `name` and the given levels. */
async function shown({ name, params = [], levels = [], level = 0, twice = false }) {
  const f = new File();
  const prop = f.sort(0);
  const truth = f.bound("forallE", prop, f.bound("forallE", f.v(0), f.v(1)));
  const proof = f.bound("lam", prop, f.bound("lam", f.v(0), f.v(0)));
  f.define(name, levels.map((_, i) => ["l", i]), prop, truth);
  const c = f.constant(name, levels);
  const [type, value] = twice ? [f.bound("forallE", c, c), f.bound("lam", c, f.v(0))] : [c, proof];
  f.theorem(["t"], params, f.bound("forallE", f.sort(level), type), f.bound("lam", f.sort(level), value));
  const result = await f.report();
  return { ...result, ...(result.ok && JSON.parse(result.report.split("\n")[0]).shown.t) };
}

test("a name that contains a universe does not read like one", async () => {
  const fake = await shown({ name: ["Eq", "{1}"] }), real = await shown({ name: ["Eq"], levels: [1] });
  assert.ok(fake.ok && real.ok, `${fake.error} ${real.error}`);
  assert.notEqual(fake.hash, real.hash);
  assert.notEqual(fake.text, real.text);
});

test("a universe with the name 0 does not read like Prop", async () => {
  for (const zero of [["0"], [0]]) {
    const { ok, error, text } = await shown({ name: ["C"], params: [zero], level: { param: zero } });
    assert.ok(ok, error);
    assert.doesNotMatch(text, /Prop/);
  }
});

test("names with control or invisible characters are refused", async () => {
  for (const c of ["\0", "\n", "\t", "\u00a0", "\u00ad", "\u034f", "\u200b", "\u200d", "\u202e", "\u2028", "\u2060", "\u3000", "\u3164", "\ufe0f", "\ufeff", "\u{e0041}"]) {
    for (const wrong of [{ name: [`C${c}`] }, { name: ["C"], params: [[`u${c}`]] }]) {
      const { ok, error } = await shown(wrong);
      assert.equal(ok, false, JSON.stringify(c));
      assert.match(error, /invisible/);
    }
  }
  assert.ok((await shown({ name: ["C D"] })).ok);
});

// A fixed sequence, so that a failure can be repeated.
const random = (seed) => () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const PARTS = ["Eq", "u", "A", "А", "Α", "x", "x_1", "0", "1", "{1}", "{u}", ".{1}", "{0, 1}", "u, v", "$u", "@u", "@Eq", "Eq.{1}", "a.b", "a", "b", "", " ", "a b", "«", "»", "«a»", "«a", "\\", "\\u{41}", "u{41}",
  "Prop", "Type", "Sort", "max", "imax", "(max", "0)", "+1", "u+1", "(u+1)", ")", "(", ":", "∀", "→", "é", "e\u0301", "ﬁ", "＄u", "｛1｝", "[anonymous]", 0, 1, 2, 10];

test("two statements with different fingerprints never have the same text", async () => {
  const next = random(20261223);
  const pick = (list) => list[Math.floor(next() * list.length)];
  const name = () => Array.from({ length: 1 + Math.floor(next() * 3) }, () => pick(PARTS));
  const byText = new Map(), byHash = new Map();
  for (let i = 0; i < 6000; i++) {
    const params = [...new Map(Array.from({ length: Math.floor(next() * 3) }, name).map((p) => [JSON.stringify(p), p])).values()];
    const level = (depth = 0) => {
      const kind = next();
      if (kind < 0.35 && params.length) return { param: pick(params) };
      if (kind < 0.6 || depth > 1) return pick([0, 1, 2]);
      return kind < 0.75 ? ["+", level(depth + 1)] : [pick(["max", "imax"]), level(depth + 1), level(depth + 1)];
    };
    const input = { name: next() < 0.5 ? [pick(PARTS)] : name(), params, levels: Array.from({ length: Math.floor(next() * 3) }, () => level()), level: level(), twice: next() < 0.3 };
    if (input.name.join() === "t") continue;
    const { ok, error, hash, text } = await shown(input);
    assert.ok(ok, `${JSON.stringify(input)}: ${error}`);
    assert.match(text, /^[\x20-\x7e∀«»]+$/);
    const before = byText.get(text);
    assert.ok(!before || before.hash === hash, `${text}\n${JSON.stringify(before?.input)}\n${JSON.stringify(input)}`);
    byText.set(text, { hash, input });
    // The other direction holds here because all variables have the same name.
    assert.equal(byHash.get(hash) ?? text, text);
    byHash.set(hash, text);
  }
  assert.ok(byText.size > 4000, `${byText.size} different texts`);
});

test("no name shows a letter outside ASCII", async () => {
  // Greek nu looks like Latin v, and a subscript digit like a small digit.
  for (const c of ["ν", "α", "ι", "₁"]) {
    for (const input of [{ name: [`C${c}`] }, { name: ["C", c] }, { name: ["C"], params: [[`u${c}`]], level: { param: [`u${c}`] } }]) {
      const { ok, error, text } = await shown(input);
      assert.ok(ok, error);
      assert.ok(!text.includes(c), text);
      assert.ok(text.includes(`\\u{${c.codePointAt(0).toString(16)}}`), text);
    }
  }
});
