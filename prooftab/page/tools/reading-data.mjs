// node tools/reading-data.mjs: makes what the page loads from the two files of the reading count. Run it after a new
// count. data/reading.json stays as counted; each file made from it names its SHA-256.
//   data/reading-summary.json   the counts and the statements, loaded with the page
//   data/reading-terms.json     the lines of the terms of each question, loaded when the reading list opens
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

/** The kinds of term lines the page tells apart. */
const KIND = { ours: "ours", models: "ours", percolator: "percolator", leansvm: "leansvm", generated: "generated" };

/** The ranges of each file in file order, with those that touch or overlap made one. */
export function merged(entries) {
  const files = new Map();
  for (const { file, from, to } of entries) {
    if (!files.has(file)) files.set(file, []);
    files.get(file).push([from, to]);
  }
  return [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([file, ranges]) => {
    const joined = [];
    for (const [from, to] of ranges.sort((a, b) => a[0] - b[0])) {
      const last = joined.at(-1);
      if (last && from <= last[1] + 1) last[1] = Math.max(last[1], to);
      else joined.push([from, to]);
    }
    return { file, ranges: joined };
  });
}

const lines = (files) => files.reduce((sum, { ranges }) => sum + ranges.reduce((n, [from, to]) => n + to - from + 1, 0), 0);

export function build(text) {
  const data = JSON.parse(text), source = createHash("sha256").update(text).digest("hex");
  const { commit, pins, total, statements, union, axioms, fixture } = data;
  const questions = data.questions.map((q) => {
    const kinds = {};
    for (const kind of new Set(Object.values(KIND))) kinds[kind] = lines(merged(q.terms.filter((t) => KIND[t.class] === kind)));
    return { id: q.id, statementLines: q.statementLines, kinds, theorems: q.theorems.map(({ name, file, from, to }) => ({ name, file, from, to })) };
  });
  return {
    summary: {
      source, fixture, commit, pins,
      total: { programs: total.programs, proofs: total.proofs },
      statements: { theorems: statements.theorems, lines: statements.lines },
      union: { lines: union.lines, fromProgramAndProofFiles: union.fromProgramAndProofFiles },
      axioms: [...new Set(Object.values(axioms).flat())].sort(),
      questions,
    },
    terms: { source, questions: data.questions.map((q) => ({ id: q.id, files: merged(q.terms) })) },
  };
}

if (import.meta.main) {
  const data = new URL("../data/", import.meta.url);
  const read = (name) => readFileSync(new URL(name, data));
  const write = (name, body) => writeFileSync(new URL(name, data), body);
  const { summary, terms } = build(read("reading.json").toString());
  write("reading-summary.json", `${JSON.stringify(summary)}\n`);
  write("reading-terms.json", `${JSON.stringify(terms)}\n`);
}
