// The scripts that are both a tool and a module, and the walkthrough's line that sets an earlier run aside.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

const here = (path) => join(import.meta.dirname, "..", path);

for (const script of ["example/serve.mjs", "page/serve.mjs", "split/make-known.mjs"]) {
  test(`${script} can be imported by a program whose argument is no path`, () => {
    const code = `await import(${JSON.stringify(pathToFileURL(here(script)).href)}); console.log("imported")`;
    const out = execFileSync(process.execPath, ["--input-type=module", "-e", code, "no-such-file"], { encoding: "utf8" });
    assert.equal(out, "imported\n");
  });
}

test("two walkthrough runs within one second set two folders aside", (t) => {
  const line = readFileSync(here("WALKTHROUGH.md"), "utf8").split("\n").find((l) => l.startsWith("if [ -e demo ]"));
  const folder = mkdtempSync(join(tmpdir(), "prooftab-walk-"));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  for (const run of ["first", "second"]) {
    mkdirSync(join(folder, "demo"));
    writeFileSync(join(folder, "demo", run), run);
    // A clock that stands still: both runs fall into the same second.
    execFileSync("sh", ["-eu", "-c", `date() { echo 20000101-000000; }\n${line}`], { cwd: folder });
  }
  const files = readdirSync(folder, { recursive: true, withFileTypes: true }).filter((e) => e.isFile());
  assert.deepEqual(files.map((e) => e.name).sort(), ["first", "second"]);
  const aside = readdirSync(folder);
  assert.equal(aside.length, 2, "one folder for each run, and no demo left");
  assert.ok(!aside.includes("demo"));
});
