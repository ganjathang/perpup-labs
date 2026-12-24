import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CLAIMS, questionClaim } from "../js/claims.js";
import { PINS } from "../js/pins.js";

const details = JSON.parse(readFileSync(new URL("../data/questions.json", import.meta.url)));
const statements = (claim) => ({ [claim.theorem]: claim.statement, ...claim.also });

test("the three claims on the page are bound to their pins", () => {
  for (const name of ["sale", "price", "collect"]) {
    const { theorem, statement, parts } = CLAIMS[name];
    assert.deepEqual({ theorem, statement, parts }, { theorem: PINS.entries[name].theorem, statement: PINS.entries[name].statement, parts: PINS.entries[name].parts }, name);
  }
});

test("all ten questions load by name, with the shared parts first and their details", () => {
  assert.ok(PINS.base.length > 0);
  for (let number = 1; number <= 10; number++) {
    const claim = questionClaim(`q${number}`), entry = details.entries[`q${number}`];
    assert.deepEqual(claim.parts.slice(0, PINS.base.length), PINS.base, `q${number} shared parts`);
    assert.equal(entry.question, number);
    assert.ok(entry.heading && entry.limits && Array.isArray(entry.leftOut));
    assert.deepEqual(Object.fromEntries(entry.theorems.map((t) => [t.name, t.fingerprint])), statements(claim), `q${number} statements`);
    for (const t of entry.theorems) assert.match(t.source, /^(private |protected )?theorem /);
    assert.equal(Boolean(entry.onRequest), number === 8 || number === 9);
  }
});

test("every claim carries the origin and source links of its files, and no local path ships", () => {
  for (const claim of [CLAIMS.sale, CLAIMS.price, CLAIMS.collect, questionClaim("q1")]) {
    assert.equal(claim.origin.checker.sha256.length, 64);
    assert.ok(claim.links.length > 0 && claim.base.length > 0);
    assert.ok(claim.links.every((l) => l.public === false || l.url.includes("/blob/")));
  }
  assert.doesNotMatch(JSON.stringify([PINS, details]), /\/Users\/|\/home\/|file:/);
});
