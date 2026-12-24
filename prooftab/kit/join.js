// Decides whether the reports of several chunks together prove one theorem.
//
// Input are only reports that checker.wasm wrote in this browser. Nothing is taken from the
// manifest or from the publisher. split/HOW-IT-HOLDS.md has the argument.

/** The checker computes with these by itself and trusts that the names mean what they usually mean. */
export const BUILT_IN = [
  "Nat", "Nat.zero", "Nat.succ", "Nat.add", "Nat.sub", "Nat.mul", "Nat.pow", "Nat.mod", "Nat.div", "Nat.beq",
  "Nat.ble", "Nat.gcd", "Nat.xor", "Nat.land", "Nat.lor", "Nat.shiftLeft", "Nat.shiftRight", "Bool.true",
  "Bool.false", "Char", "Char.ofNat", "List", "List.nil", "List.cons", "String", "String.ofList", "eagerReduce",
  "Quot", "Quot.mk", "Quot.lift", "Quot.ind",
];

const KINDS = new Set(["axiom", "theorem", "opaque", "definition", "quotient", "inductive"]);
/** Kinds of which later declarations may know the statement alone. */
const STATEMENT_IS_ENOUGH = new Set(["theorem", "opaque"]);
const HASH = /^[0-9a-f]{64}$/;

/** `parts` holds the numbers of the parts that are to blame. Empty when that is not known, for example when something is missing. */
export class Refusal extends Error {
  constructor(reason, parts = []) {
    super(reason);
    this.parts = [...new Set(parts.filter((part) => part !== undefined))].sort((a, b) => a - b);
  }
}

function refuse(reason, ...parts) { throw new Refusal(reason, parts); }

function parse(report, chunk) {
  return report.split("\n").slice(1).map((line) => {
    const [kind, state, statement, full, ...names] = line.split("\t");
    const hashed = { axiom: [true, false], theorem: [true, true], opaque: [true, true] }[kind] ?? [false, true];
    const good = KINDS.has(kind) && (state === "checked" || state === "assumed") && names.length > 0
      && names.every(Boolean) && HASH.test(statement) === hashed[0] && HASH.test(full) === hashed[1];
    if (!good) refuse(`the report of part ${chunk + 1} is damaged`, chunk);
    return { kind, state, statement, full, names, chunk };
  });
}

/** First line of a report: `shown` has the texts of checked declarations, `claim` the bytes in a statement. */
export function readHead(report) {
  return JSON.parse(report.slice(0, report.indexOf("\n")));
}

function parseHead(report, chunk) {
  try {
    return readHead(report);
  } catch {
    return refuse(`the report of part ${chunk + 1} is damaged`, chunk);
  }
}

/** Only the text of the declaration that counts, never the one of an assumption with the same name. */
function collectTexts(heads, checked) {
  const texts = {};
  for (const [chunk, { shown }] of heads.entries()) {
    for (const [name, { hash, text }] of Object.entries(shown)) {
      const unit = checked.get(name);
      if (!unit || hash !== (unit.statement === "-" ? unit.full : unit.statement)) {
        refuse(`part ${chunk + 1} shows a text for ${name} that does not belong to the checked declaration`, chunk);
      }
      Object.defineProperty(texts, name, { value: text, enumerable: true, configurable: true });
    }
  }
  return texts;
}

const same = (a, b) => a.kind === b.kind && a.statement === b.statement && a.full === b.full
  && a.names.length === b.names.length && a.names.every((n, i) => n === b.names[i]);

/** What was fully checked somewhere, by name. One name never stands for two things. */
function collectChecked(parts) {
  const checked = new Map();
  for (const unit of parts.flat()) {
    if (unit.state !== "checked") continue;
    if (unit.kind === "axiom") refuse(`axiom ${unit.names[0]} is reported as checked`, unit.chunk);
    for (const name of unit.names) {
      const other = checked.get(name);
      if (other && !same(other, unit)) refuse(`${name} has two different meanings in the parts`, other.chunk, unit.chunk);
      checked.set(name, unit);
    }
  }
  return checked;
}

/** Every assumption of every part has to be something that was checked, or a known axiom. */
function settleAssumptions(parts, checked, known) {
  const axioms = new Map();
  for (const unit of parts.flat()) {
    if (unit.state !== "assumed") continue;
    const name = unit.names[0];
    const proof = checked.get(name);
    if (unit.kind !== "axiom") {
      if (!proof) refuse(`${name} is used in part ${unit.chunk + 1} but was not checked in any part`);
      if (!same(proof, unit)) refuse(`${name} is used in part ${unit.chunk + 1} in another form than the checked one`, unit.chunk, proof.chunk);
    } else if (proof) {
      if (!STATEMENT_IS_ENOUGH.has(proof.kind) || proof.statement !== unit.statement) {
        refuse(`part ${unit.chunk + 1} assumes something else under the name ${name} than what was checked`, unit.chunk, proof.chunk);
      }
    } else {
      if (!Object.hasOwn(known.axioms, name)) refuse(`${name} is assumed but was not proved in any part`);
      if (!known.axioms[name].includes(unit.statement)) refuse(`${name} is not the standard axiom of that name`, unit.chunk);
      axioms.set(name, unit.statement);
    }
  }
  return axioms;
}

/** There has to be one order of all declarations that every part follows. This rules out circles. */
function checkOrder(parts) {
  const next = new Map(), waiting = new Map();
  for (const part of parts) {
    for (const [i, { names: [name] }] of part.entries()) {
      if (!next.has(name)) { next.set(name, []); waiting.set(name, 0); }
      if (i === 0) continue;
      next.get(part[i - 1].names[0]).push(name);
      waiting.set(name, waiting.get(name) + 1);
    }
  }
  const ready = [...waiting].filter(([, n]) => n === 0).map(([name]) => name);
  let placed = 0;
  for (; ready.length; placed++) {
    for (const name of next.get(ready.pop())) {
      const left = waiting.get(name) - 1;
      waiting.set(name, left);
      if (left === 0) ready.push(name);
    }
  }
  if (placed !== next.size) refuse("the parts use each other in a circle");
}

/**
 * `known` holds the accepted fingerprints: `{ axioms: { name: [hash] }, builtIn: { name: [hash] } }`.
 * Returns the proved statement's fingerprint, the axioms of all parts and the texts of the checked
 * declarations that were asked for (null when a text is too long), or throws a `Refusal`.
 * It says nothing about declarations of the original file that are in none of the parts.
 */
export function join(reports, theorem, known) {
  if (reports.length === 0) refuse("no part was checked");
  // Array.from also visits holes, which map() would silently skip.
  const parts = Array.from(reports, (report, i) => (typeof report === "string" ? parse(report, i) : refuse(`part ${i + 1} has no report`)));
  const checked = collectChecked(parts);
  const axioms = settleAssumptions(parts, checked, known);
  checkOrder(parts);
  for (const name of BUILT_IN) {
    const unit = checked.get(name);
    if (unit && !(Object.hasOwn(known.builtIn, name) && known.builtIn[name].includes(unit.full))) {
      refuse(`${name} is not the standard definition of that name`, unit.chunk);
    }
    if (axioms.has(name)) refuse(`${name} is assumed`);
  }
  const target = checked.get(theorem);
  if (!target) refuse(`${theorem} was not checked in any part`);
  if (target.kind !== "theorem") refuse(`${theorem} is not a theorem`);
  const heads = reports.map(parseHead);
  return {
    theorem,
    statement: target.statement,
    full: target.full,
    axioms: [...axioms.keys()].sort(),
    texts: collectTexts(heads, checked),
    // Written only by the part that checked the theorem, after the check.
    claim: heads.find(({ claim }) => claim && Object.hasOwn(claim, theorem))?.claim[theorem],
    checkedUnits: new Set(checked.values()).size,
    meaning: (name) => { const u = checked.get(name); return u && { kind: u.kind, statement: u.statement, full: u.full }; },
  };
}
