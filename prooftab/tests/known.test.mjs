import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { makeKnown } from "../split/make-known.mjs";

test("known.json is what the committed export of the official Lean gives", async () => {
  assert.equal(readFileSync(new URL("../kit/known.json", import.meta.url), "utf8"), await makeKnown());
});
