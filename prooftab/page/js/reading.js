// The counts and line ranges the page shows, checked before anything is drawn, and the addresses built from them.
// Pure. They are made from data/reading.json by tools/reading-data.mjs, at one commit of our repository; no number
// on the page is typed anywhere else.
import { PUBLIC_SOURCE, filled } from "./public-source.js";
import { QUESTIONS } from "./questions.js";
import { linkable } from "./sources.js";

const isCount = (n) => Number.isInteger(n) && n >= 0;
const isRange = (e) => typeof e?.name === "string" && typeof e.file === "string" && isCount(e.from) && isCount(e.to) && e.from >= 1 && e.to >= e.from;
/** The ten questions, each exactly once and in the board's order. */
const everyQuestion = (list) => Array.isArray(list) && list.length === QUESTIONS.length && QUESTIONS.every((q, i) => list[i]?.id === q.id);
const isHash = (s) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
const KINDS = ["ours", "percolator", "leansvm", "generated"];

/**
 * data/reading-summary.json as the page uses it, or null when any part of it that would be shown is missing or of
 * another kind. `ours` are the lines in our program and proof files, statements included; `beyond` all others.
 */
export function parseReading(data) {
  const statements = data?.statements?.lines, union = data?.union?.lines, ours = data?.union?.fromProgramAndProofFiles;
  const theorems = data?.statements?.theorems;
  if (![data?.total?.programs, data?.total?.proofs, theorems, statements, union, ours].every(isCount)) return null;
  if (ours < statements || union < ours || !/^[0-9a-f]{40}$/.test(data.commit) || !isHash(data.source) || !everyQuestion(data.questions)) return null;
  const sound = (q) => isCount(q?.id) && isCount(q.statementLines) && KINDS.every((k) => isCount(q.kinds?.[k]))
    && Array.isArray(q.theorems) && q.theorems.length > 0 && q.theorems.every(isRange);
  if (!data.questions.every(sound)) return null;
  return {
    fixture: data.fixture === true,
    commit: data.commit,
    source: data.source,
    theorems,
    pins: data.pins ?? {},
    total: data.total.programs + data.total.proofs,
    statements,
    ours,
    ownTerms: ours - statements,
    beyond: union - ours,
    axioms: (Array.isArray(data.axioms) ? data.axioms : []).filter((name) => typeof name === "string"),
    questions: data.questions,
  };
}

/** data/reading-terms.json, made from the same count as the summary (`source`): for each question id its files, each
 *  with its line ranges. Null when it is not that. */
export function parseTerms(data, source) {
  const range = (r) => Array.isArray(r) && r.length === 2 && r.every(isCount) && r[0] >= 1 && r[1] >= r[0];
  const sound = (q) => Array.isArray(q.files) && q.files.length > 0 && q.files.every((f) => typeof f?.file === "string" && Array.isArray(f.ranges) && f.ranges.every(range));
  if (data?.source !== source || !everyQuestion(data.questions) || !data.questions.every(sound)) return null;
  return new Map(data.questions.map((q) => [q.id, q.files]));
}

const UPSTREAM = {
  "percolator-lean/": { repository: "https://github.com/aeyakovenko/percolator-lean", pin: "percolatorLean" },
  "lean-svm/": { repository: "https://github.com/aeyakovenko/lean-svm", pin: "leanSvm" },
};

/**
 * Where these lines can be read, or nothing: a file written by the build has no public page, our own lines are
 * linked only when they were counted at the commit this page names, upstream lines only at their counted pin.
 */
export function sourceLink(entry, reading, source = PUBLIC_SOURCE) {
  const upstream = Object.entries(UPSTREAM).find(([prefix]) => entry.file.startsWith(prefix));
  let address;
  if (upstream) {
    const [prefix, { repository, pin }] = upstream, commit = reading.pins[pin];
    if (typeof commit === "string") address = `${repository}/blob/${commit}/${entry.file.slice(prefix.length)}`;
  } else if (entry.file.startsWith(`${source.folder}/`) && filled(source) && reading.commit === source.commit) {
    address = `${source.repository}/blob/${source.commit}/${entry.file}`;
  }
  const url = address && `${address}#L${entry.from}-L${entry.to}`;
  return url && linkable({ url, public: true }) ? url : undefined;
}

export const fileName = (file) => file.split("/").at(-1);

/** `lines 12 to 20`, or `line 12`. */
export const rangeOf = (from, to) => (from === to ? `line ${from}` : `lines ${from} to ${to}`);

/** `Lean file, lines 12 to 20`: the folder names are long and add nothing a reader needs before the click. */
export const placeOf = ({ file, from, to }) => `${fileName(file)}, ${rangeOf(from, to)}`;

/** The name without the programs' namespace. */
export const shortName = (name) => name.replace(/^PerpUpG\d+\./, "");

/** Whether the statement speaks about the trading engine's own code (the Trader theorems). */
export const aboutPercolator = (question) => question.theorems.some((t) => shortName(t.name).startsWith("Trader."));

/** [line lengths, indexes of statement lines, indexes of our own term lines], or null. */
export function parseTexture(data) {
  if (!Array.isArray(data) || data.length !== 3 || !data.every((part) => Array.isArray(part) && part.every(isCount))) return null;
  const [lengths, statements, terms] = data;
  return [statements, terms].every((set) => set.every((i) => i < lengths.length)) ? { lengths, statements, terms } : null;
}
