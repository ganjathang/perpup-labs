// All parts without a browser, one after another: node check-split.mjs <theorem> <folder>...
import { readFileSync } from "node:fs";
import { join as path } from "node:path";
import { openChecker } from "../kit/checker.js";
import { join } from "../kit/join.js";
const [theorem, ...folders] = process.argv.slice(2);
const here = (file) => readFileSync(new URL(`../kit/${file}`, import.meta.url));
const run = await openChecker(here("checker.wasm"));
const reports = [];
const start = performance.now();
for (const folder of folders) for (const { file, check } of JSON.parse(readFileSync(path(folder, "chunks.json"), "utf8")).chunks) {
  const bytes = readFileSync(path(folder, file));
  const t = performance.now();
  let parsed;
  const result = await run({ size: bytes.length, write: (v) => v().set(bytes), ranges: check, show: [theorem], onProgress: (phase) => { if (phase === 2) parsed ??= performance.now(); } });
  console.log(`${file} ${result.ok ? "ok" : `REFUSED ${result.error}`} ${Math.round(performance.now() - t)} ms (reading ${Math.round((parsed ?? t) - t)}), ${(result.memoryBytes / 1048576).toFixed(0)} MiB, report ${result.report?.length}`);
  if (!result.ok) process.exit(1);
  reports.push(result.report);
}
const t = performance.now();
const { meaning, ...proved } = join(reports, theorem, JSON.parse(here("known.json")));
console.log(proved, `join ${Math.round(performance.now() - t)} ms, total ${Math.round(performance.now() - start)} ms`);
