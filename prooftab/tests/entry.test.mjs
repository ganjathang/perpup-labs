// The scripts that are both a tool and a module, and the walkthrough's step that sets an earlier run aside.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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

/** The first block of commands under the walkthrough's first step, run as a reader's shell would run it. */
function firstStep(stubs, demo) {
  const text = readFileSync(here("WALKTHROUGH.md"), "utf8");
  const block = text.slice(text.indexOf("## 1.")).split("```sh\n")[1].split("```")[0];
  const folder = mkdtempSync(join(tmpdir(), "prooftab-walk-"));
  if (demo) { mkdirSync(join(folder, "demo")); writeFileSync(join(folder, "demo", "Demo.lean"), demo); }
  const run = () => spawnSync("sh", ["-c", `lean() { :; }\n${stubs}\n${block}`], { cwd: folder, encoding: "utf8" });
  return { folder, run, read: (...path) => readFileSync(join(folder, ...path), "utf8"), drop: () => rmSync(folder, { recursive: true, force: true }) };
}

test("two walkthrough runs within one second set two folders aside", (t) => {
  // A clock that stands still: both runs fall into the same second.
  const step = firstStep("date() { echo 20000101-000000; }", "first");
  t.after(step.drop);
  assert.equal(step.run().status, 0);
  writeFileSync(join(step.folder, "demo", "Demo.lean"), "second");
  assert.equal(step.run().status, 0);
  const aside = readdirSync(step.folder).filter((name) => name !== "demo");
  assert.equal(aside.length, 2, "one folder for each earlier run");
  assert.deepEqual(aside.map((name) => step.read(name, "demo", "Demo.lean")).sort(), ["first", "second"]);
});

// `mv` is a stand-in here: with no new folder, a wrong line would aim the move at the root of the disk.
for (const [failing, stubs] of [["mktemp", 'mktemp() { return 1; }\nmv() { echo "$@" >> moved; return 1; }'], ["mv", "mv() { return 1; }"]]) {
  test(`when ${failing} fails, the earlier run is left as it was`, (t) => {
    const step = firstStep(stubs, "earlier work");
    t.after(step.drop);
    assert.notEqual(step.run().status, 0);
    assert.equal(step.read("demo", "Demo.lean"), "earlier work");
    assert.ok(!existsSync(join(step.folder, "moved")), "nothing is moved without a folder to move it to");
  });
}
