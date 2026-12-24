import assert from "node:assert/strict";
import test from "node:test";
import { PINS } from "../js/pins.js";
import { PUBLIC_SOURCE, filled, published, publishedOrigin } from "../js/public-source.js";
import { linkable } from "../js/sources.js";

const own = Object.values(PINS.entries).flatMap((e) => e.links).filter((l) => l.url === null);
const given = { ...PUBLIC_SOURCE, commit: "0123456789abcdef0123456789abcdef01234567" };

test("a filled commit gives every one of our proof files a link fit to show", () => {
  for (const link of published(own, given)) assert.ok(linkable(link), link.title);
  assert.equal(publishedOrigin(PINS.origin, given).proof.commit, given.commit);
});

test("the placeholder never becomes a link", () => {
  const source = { ...PUBLIC_SOURCE, commit: "PUBLIC_COMMIT" };
  assert.deepEqual(published(own, source), own);
  assert.equal(publishedOrigin(PINS.origin, source), PINS.origin);
});

test("a release holds no placeholder", () => {
  if (process.env.PROOFTAB_RELEASE !== "1") return;
  assert.ok(filled(PUBLIC_SOURCE), "fill in PUBLIC_COMMIT in js/public-source.js");
  for (const link of published(own)) assert.ok(linkable(link), link.title);
});
