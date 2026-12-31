import assert from "node:assert/strict";
import test from "node:test";
import { CLAIMS } from "../js/claims.js";
import { PIECE } from "../js/copy.js";
import { initial } from "../js/model.js";
import { QUESTIONS } from "../js/questions.js";
import { createStore } from "../js/store.js";
import { scene } from "../js/ten-story.js";

/** Storage that holds one saved success and then refuses to be written. */
const refusing = ({ removable = true } = {}) => {
  const held = new Map([["prooftab.saved", JSON.stringify({ 1: { when: 0 }, 2: { when: 0 } })]]);
  return { held, getItem: (k) => held.get(k) ?? null, setItem() { throw new Error("full"); },
    removeItem(k) { if (!removable) throw new Error("locked"); held.delete(k); } };
};

test("a dropped success stays dropped when storage refuses the write, and the saved key goes", () => {
  const storage = refusing(), store = createStore(storage);
  store.drop(1);
  assert.equal(store.saved(1), undefined);
  assert.equal(storage.held.has("prooftab.saved"), false);
});

test("a dropped or forgotten success stays gone when storage refuses every change", () => {
  const store = createStore(refusing({ removable: false }));
  store.drop(1);
  assert.equal(store.saved(1), undefined);
  assert.ok(store.saved(2));
  store.forget();
  assert.equal(store.saved(2), undefined);
});

test("a result from an earlier visit is told as one", () => {
  for (const question of QUESTIONS) {
    const now = scene({ step: "picture", question, proof: { status: "ready", parts: [] }, known: new Set(), truth: initial(), shown: initial(), checker: { total: 1, cost: 1 }, supported: true, saved: { when: 0 } });
    assert.match(now.text, /^In the code checked earlier, /);
  }
});

test("the reviewed wording", () => {
  const ask = (id) => QUESTIONS.find((q) => q.id === id);
  assert.match(ask(3).assumes, /The signing slot it states has to be recent too: at most 286 slots, one to two minutes\./);
  assert.doesNotMatch(ask(3).open + ask(3).assumes + CLAIMS.price.sentence, /freshly signed|signed at most/);
  assert.equal(ask(10).promise, "The only position, healthy, in a market with a minimum margin: liquidation is refused.");
  assert.deepEqual(PIECE.math, ["Market calculations", "How the market updates its records."]);
});
