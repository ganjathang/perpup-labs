// The scripts that are both a tool and a module.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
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
