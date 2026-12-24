import test from "node:test";
import assert from "node:assert/strict";
import { createPacer, PACE } from "../js/pace.js";

function clockwork() {
  let time = 0, timers = [];
  const delivered = [];
  const pacer = createPacer((event) => delivered.push([time, event.type]), {
    now: () => time,
    later: (fn, ms) => { const timer = { at: time + ms, fn }; timers.push(timer); return timer; },
    clear: (timer) => { timers = timers.filter((t) => t !== timer); },
  });
  const until = (end) => {
    for (;;) {
      const next = timers.filter((t) => t.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!next) break;
      timers = timers.filter((t) => t !== next);
      time = next.at;
      next.fn();
    }
    time = end;
  };
  return { pacer, delivered, until };
}
const RUN = [[0, "planned"], [300, "checked"], [1100, "checked"], [1200, "joining"], [1300, "joined"], [1300, "result"]];
const play = (run, factor = 1) => {
  const world = clockwork();
  for (const [at, type] of run) { world.until(at * factor); world.pacer.push({ type }); }
  return world;
};

test("a fast run is shown in order, slowly enough to follow and within five seconds", () => {
  const { delivered, pacer, until } = play(RUN);
  assert.ok(pacer.remaining() > 1000);
  until(10_000);
  assert.deepEqual(delivered.map(([, type]) => type), RUN.map(([, type]) => type));
  assert.ok(delivered.at(-1)[0] <= 5000);
  assert.ok(delivered[4][0] - delivered[3][0] >= PACE.joinMs);
});

test("nothing is shown before it happened", () => {
  for (const factor of [1, 4, 20]) {
    const { delivered, until } = play(RUN, factor);
    until(200_000);
    delivered.forEach(([at], i) => assert.ok(at >= RUN[i][0] * factor));
  }
});

test("a slow run is shown as it comes", () => {
  const { delivered, until } = play(RUN, 20);
  until(200_000);
  assert.equal(delivered[2][0], 1100 * 20);
});

test("skipping shows the rest at once, and what comes later as it comes", () => {
  const { pacer, delivered } = play(RUN.slice(0, 3));
  pacer.flush();
  assert.equal(delivered.length, 3);
  pacer.push({ type: "result" });
  assert.equal(delivered.length, 4);
});

test("a cancelled run shows nothing more", () => {
  const { pacer, delivered, until } = play(RUN);
  const before = delivered.length;
  pacer.cancel();
  until(10_000);
  assert.equal(delivered.length, before);
});
