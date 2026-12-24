// Makes proof/ and altered/ from the pieces in ../tests/fixtures/add-comm: node example/make.mjs
// altered/ is what a dishonest publisher could serve: one piece has another proof term in one theorem,
// and the part list names the new piece correctly. Only checking it shows the difference.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const here = import.meta.dirname, fixture = join(here, "../tests/fixtures/add-comm");
const pack = (to, from) => execFileSync(process.execPath, [join(here, "../split/pack.mjs"), "Nat.add_comm", join(here, to), "manifest.json", from], { stdio: "inherit" });
const { chunks } = JSON.parse(readFileSync(join(fixture, "chunks.json")));

/** Gives the first checked theorem of the last piece its own statement as its proof. */
function alter(text, check) {
  const lines = text.trimEnd().split("\n").map((l) => JSON.parse(l));
  const declarations = lines.filter((l) => ["axiom", "def", "thm", "opaque", "quot", "inductive"].some((k) => k in l));
  const from = Number(check.split(/[-,]/)[0]);
  const theorem = declarations.slice(from).find((l) => "thm" in l).thm;
  theorem.value = theorem.type;
  return `${lines.map((l) => JSON.stringify(l)).join("\n")}\n`;
}

for (const folder of ["proof", "altered"]) rmSync(join(here, folder), { recursive: true, force: true });
pack("proof", fixture);
const changed = mkdtempSync(join(tmpdir(), "prooftab-"));
mkdirSync(changed, { recursive: true });
for (const [i, { file, check }] of chunks.entries()) {
  const text = readFileSync(join(fixture, file), "utf8");
  writeFileSync(join(changed, file), i === chunks.length - 1 ? alter(text, check) : text);
}
writeFileSync(join(changed, "chunks.json"), JSON.stringify({ chunks }));
pack("altered", changed);
rmSync(changed, { recursive: true, force: true });
