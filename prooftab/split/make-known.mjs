// Fingerprints of the built-in names and the standard axioms, from an export of an official Lean:
// node make-known.mjs          compares web/known.json with tests/fixtures/builtins.ndjson.gz
// node make-known.mjs --write  writes it. Review the difference before you commit it.
// How the export is made: README, "Known fingerprints".
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { openChecker } from "../kit/checker.js";
import { BUILT_IN } from "../kit/join.js";
const here = (path) => new URL(path, import.meta.url);

export async function makeKnown() {
  const bytes = gunzipSync(readFileSync(here("../tests/fixtures/builtins.ndjson.gz")));
  const run = await openChecker(readFileSync(here("../kit/checker.wasm")));
  const result = await run({ size: bytes.length, write: (view) => view().set(bytes), ranges: "all" });
  if (!result.ok) throw new Error(result.error);
  const { version } = JSON.parse(bytes.subarray(0, bytes.indexOf(10)).toString()).meta.lean;
  const known = { lean: [version], axioms: { propext: [], "Quot.sound": [], "Classical.choice": [] }, builtIn: Object.fromEntries(BUILT_IN.map((name) => [name, []])) };
  for (const line of result.report.split("\n").slice(1)) {
    const [kind, , statement, full, ...names] = line.split("\t");
    for (const name of names) {
      const list = kind === "axiom" ? known.axioms[name] : known.builtIn[name];
      list?.push(kind === "axiom" ? statement : full);
    }
  }
  for (const [name, list] of [...Object.entries(known.axioms), ...Object.entries(known.builtIn)]) {
    if (list.length !== 1) throw new Error(`${name} appears ${list.length} times in the export`);
  }
  return `${JSON.stringify(known, null, 1)}\n`;
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const made = await makeKnown();
  const same = made === readFileSync(here("../kit/known.json"), "utf8");
  if (process.argv.includes("--write")) writeFileSync(here("../kit/known.json"), made);
  console.log(same ? "known.json is what the export gives" : "known.json differs from what the export gives");
  process.exitCode = same || process.argv.includes("--write") ? 0 : 1;
}
