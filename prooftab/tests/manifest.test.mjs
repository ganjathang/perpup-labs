import assert from "node:assert/strict";
import test from "node:test";
import { BadManifest, readManifest } from "../kit/manifest.js";

const part = { file: "a1.part.gz", sha256: "a".repeat(64), bytes: 10, unpacked: 20, checks: 3, check: "0-1,5" };
const good = { format: "prooftab/1", theorem: "Solution.target", parts: [part] };
const read = (change) => readManifest({ ...good, ...change }, "https://proofs.example/x/proof.json");

test("a manifest gives the theorem and the full address of every part", () => {
  const { theorem, parts } = read({ parts: [part, { ...part, file: "parts/b.gz" }] });
  assert.equal(theorem, "Solution.target");
  assert.deepEqual(parts.map((p) => p.url), ["https://proofs.example/x/a1.part.gz", "https://proofs.example/x/parts/b.gz"]);
  assert.equal(parts[0].check, "0-1,5");
});

test("a manifest cannot bring a statement, a fingerprint or a sentence", () => {
  for (const field of ["statement", "sentence", "expected", "known", "wasm"]) assert.throws(() => read({ [field]: "x" }), BadManifest);
});

test("another version and damaged fields are refused", () => {
  for (const value of [null, [], "x", {}, { ...good, format: "prooftab/2" }]) assert.throws(() => readManifest(value, "https://x.example/"), BadManifest);
  for (const change of [{ theorem: "" }, { theorem: "a\tb" }, { theorem: 5 }, { parts: [] }, { parts: {} }]) assert.throws(() => read(change), BadManifest);
  for (const change of [{ file: "../a" }, { file: "/a" }, { file: "https://evil.example/a" }, { file: "//evil.example/a" }, { file: "a/../b" }, { file: "a?b" }, { file: "" },
    { sha256: "A".repeat(64) }, { sha256: 1 }, { bytes: 0 }, { bytes: 1.5 }, { unpacked: -1 }, { checks: "3" }, { check: "" }, { check: "all" }, { check: "1-2\n" }, { more: 1 }]) {
    assert.throws(() => read({ parts: [{ ...part, ...change }] }), BadManifest, JSON.stringify(change));
  }
});
