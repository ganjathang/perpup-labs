import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import { EXPECTED_REFUSAL, reasonOfError, reasonOfResult, runCheck, supported } from "../2027/check.js";
import { CLAIMS, SOURCE, STATEMENT, THEOREM } from "../2027/claim.js";
import { SAID } from "../2027/year.js";
import { PINS } from "../js/pins.js";

const file = (path) => readFileSync(new URL("../" + path, import.meta.url));
const text = (path) => file(path).toString();
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");
const HTML = text("2027/index.html");

// What checker.wasm says about the altered proof, read out in Chromium and WebKit.
const REASON = "panicked at ./nanoda/src/tc.rs:1008:71:\nassertion failed: self.def_eq(u, v) [declaration 240 of 240, Year.special] RuntimeError: unreachable";

// The CDN keeps what lies under /kit/data/parts/, so both pieces are served from there. In the repository the
// lists and pieces of 2027 lie under 2027/data as they are served under /kit/data.
function unpacked(name) {
  assert.equal(CLAIMS[name].manifest, `/kit/data/2027-${name}.manifest.json`);
  const list = JSON.parse(text(`2027/data/2027-${name}.manifest.json`));
  assert.equal(list.theorem, THEOREM);
  assert.equal(list.parts.length, 1);
  const [part] = list.parts;
  assert.deepEqual(CLAIMS[name].parts, [[part.sha256, part.check]]);
  const packed = file(`2027/data/${part.file}`);
  const bytes = gunzipSync(packed);
  assert.equal(packed.length, part.bytes);
  assert.equal(bytes.length, part.unpacked);
  assert.equal(sha256(bytes), part.sha256);
  // Named by its content, so that the address never gets other bytes.
  assert.equal(part.file, `parts/2027/${part.sha256.slice(0, 32)}.part.gz`);
  return bytes.toString().trimEnd().split("\n");
}

test("both proofs are the files the page pins", () => {
  const proof = unpacked("proof"), altered = unpacked("altered");
  assert.equal(altered.length, proof.length);
  const changed = proof.flatMap((line, i) => (line === altered[i] ? [] : [i]));
  assert.deepEqual(changed, [proof.length - 1], "only the last declaration differs");
  const before = JSON.parse(proof.at(-1)).thm, after = JSON.parse(altered.at(-1)).thm;
  assert.deepEqual(after, { ...before, value: before.type }, "the statement stands where its proof belongs");
});

test("the checker and the built-in names are those of the ten questions", () => {
  assert.equal(CLAIMS.proof.origin.checker.sha256, PINS.origin.checker.sha256);
  assert.equal(CLAIMS.proof.origin.known.sha256, PINS.origin.known.sha256);
});

test("the Lean source is unchanged and the page shows its statement", () => {
  assert.equal(sha256(file(SOURCE.file)), SOURCE.sha256);
  const lean = text(SOURCE.file);
  const theorem = lean.slice(lean.indexOf("theorem special"), lean.indexOf(" := by", lean.indexOf("theorem special")));
  assert.equal(HTML.slice(HTML.indexOf("<pre><code>") + 11, HTML.indexOf("</code></pre>")), theorem);
});

test("the arithmetic in plain words is true", () => {
  const prime = (n) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d !== 0);
  const primes = Array.from({ length: 4800 }, (_, n) => n).filter(prime);
  assert.ok(prime(2027) && prime(2029));
  assert.equal(2026 / 2, 1013);
  assert.ok(prime(1013));
  assert.equal(primes.indexOf(2027) + 1, 307);
  assert.ok(prime(307));
  const all = primes.filter((n, i) => n >= 179 && n <= 4787 && (prime(n - 2) || prime(n + 2)) && prime((n - 1) / 2) && prime(i + 1));
  assert.deepEqual(all, [179, 2027, 4787]);
});

test("the page loads only files of its own host, with no inline script or style", () => {
  assert.doesNotMatch(HTML, /<script(?![^>]*\ssrc=)|<style|\sstyle=|\son[a-z]+=/);
  for (const [, address] of HTML.matchAll(/(?:src|href)="([^"]+)"/g)) assert.match(address, /^\/(?!\/)/, address);
  assert.match(HTML, /href="\/2027\/Year\.lean" download="Year\.lean"/);
  assert.match(HTML, /href="\/">Back to ProofTab</);
});

test("the page promises nothing it cannot prove", () => {
  const words = HTML + Object.values(SAID).map(({ word, text }) => word + " " + text).join(" ");
  assert.doesNotMatch(words, /\b(safe|secure|audited|guaranteed|market|price|invest)/i);
});

test("the home page does not link to it", () => {
  assert.doesNotMatch(text("index.html"), /2027\/?["']/);
});

test("only the expected refusal counts for the altered proof", () => {
  const refused = (reason, stage = "check") => reasonOfResult("altered", { outcome: "refused", stage, reason });
  assert.match(REASON, EXPECTED_REFUSAL);
  assert.equal(refused(REASON), "refused");
  assert.equal(refused(REASON.replace("unreachable", "Unreachable code should not be executed")), "refused");
  assert.equal(refused(REASON, "join"), "other-refusal");
  assert.equal(refused(REASON.replace("Year.special", "Year.other")), "other-refusal");
  assert.equal(refused("panicked at ./nanoda/src/parser.rs:1:1:\nbad file"), "other-refusal");
  assert.equal(refused("Year.special was not checked in any part", "join"), "other-refusal");
  assert.equal(reasonOfResult("altered", { outcome: "proved" }), "accepted");
});

test("every other answer of the checker is named for what it is", () => {
  const unavailable = (stage, reason) => reasonOfResult("altered", { outcome: "unavailable", stage, reason });
  assert.equal(reasonOfResult("proof", { outcome: "proved" }), "proved");
  assert.equal(reasonOfResult("proof", { outcome: "refused", stage: "check", reason: REASON }), "refused-proof");
  assert.equal(reasonOfResult("proof", { outcome: "other" }), "statement");
  assert.equal(unavailable("download", "x answered with status 404"), "download");
  assert.equal(unavailable("check", "the worker has not answered for 180 seconds"), "timeout");
  assert.equal(unavailable("check", "RangeError: Maximum call stack size exceeded"), "unknown");
  assert.equal(reasonOfResult("proof", { outcome: "stopped" }), "unknown");
});

test("errors before the check are a missing file, a timeout or unknown", () => {
  for (const reason of ["/kit/data/2027-proof.manifest.json answered with status 404", "kit/checker.wasm is not the file this page has pinned"]) {
    assert.equal(reasonOfError(new Error(reason)), "download", reason);
  }
  assert.equal(reasonOfError(Object.assign(new Error("could not reach x"), { stage: "download" })), "download");
  assert.equal(reasonOfError(new SyntaxError("Unexpected token")), "download");
  assert.equal(reasonOfError(new Error("the manifest names other files than this page has pinned")), "download");
  assert.equal(reasonOfError(new Error("x stopped arriving")), "timeout");
  assert.equal(reasonOfError(new TypeError("boom")), "unknown");
});

const BROWSER = { Worker: 1, WebAssembly: 1, DecompressionStream: 1, TransformStream: 1, crypto: { subtle: 1 } };
const kit = (result, { open, silent } = {}) => async () => ({
  async openProof() {
    if (open) throw open;
    return {
      async forget() {},
      start() { return { cancel() {}, done: silent ? new Promise(() => {}) : Promise.resolve({ proof: result }) }; },
    };
  },
});
const run = (which, options) => runCheck(which, { scope: BROWSER, ...options });

test("a run ends in exactly one of these", async () => {
  assert.equal((await run("proof", { load: kit({ outcome: "proved" }) })).kind, "proved");
  assert.deepEqual(await run("altered", { load: kit({ outcome: "refused", stage: "check", reason: REASON }) }), { kind: "refused", raw: REASON });
  assert.equal((await run("altered", { load: async () => { throw new TypeError("Importing a module script failed."); } })).kind, "download");
  assert.equal((await run("altered", { load: kit(null, { open: new Error("x answered with status 404") }) })).kind, "download");
  assert.equal((await run("altered", { load: kit(null, { open: new TypeError("boom") }) })).kind, "unknown");
  assert.equal((await run("altered", { load: kit(null, { silent: true }), quietMs: 20 })).kind, "timeout");
  assert.equal((await run("altered", { load: () => new Promise(() => {}), quietMs: 20 })).kind, "timeout");
});

test("a browser without what the checker needs is told so, and nothing is loaded", async () => {
  assert.ok(supported(BROWSER));
  for (const name of Object.keys(BROWSER)) {
    const scope = { ...BROWSER, [name]: undefined };
    assert.equal((await runCheck("proof", { scope, load: () => assert.fail("loaded") })).kind, "unsupported", name);
  }
});

test("there is a word and a sentence for every end", () => {
  const kinds = ["running", "busy", "proved", "refused", "refused-proof", "accepted", "other-refusal", "statement", "download", "timeout", "unsupported", "unknown"];
  assert.deepEqual(Object.keys(SAID), kinds);
  assert.equal(STATEMENT.length, 64);
});

test("while the server asks to wait, the run says so, and takes it back when the download goes on", async () => {
  const busy = [];
  const load = async () => ({
    async openProof(claim, { onWait }) {
      onWait({ status: 503, ms: 5000 });
      return {
        async forget() {},
        start(onEvent) {
          for (const type of ["planned", "loading", "waiting", "waiting", "loading", "checked"]) onEvent({ type });
          return { cancel() {}, done: Promise.resolve({ proof: { outcome: "proved" } }) };
        },
      };
    },
  });
  assert.equal((await run("proof", { load, onBusy: (now) => busy.push(now) })).kind, "proved");
  assert.deepEqual(busy, [true, false, true, false]);
  assert.equal(SAID.busy.text, "Busy. Trying again.");
});

test("a page whose scripts do not arrive says so and offers a reload", () => {
  assert.match(HTML, /<p class="year-load"[^>]*>The check has not loaded\. <a class="link" href="\/2027">Reload the page<\/a><\/p>/);
});
