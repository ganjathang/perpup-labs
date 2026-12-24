import test from "node:test";
import assert from "node:assert/strict";
import { layout, outline, rowsOf } from "../js/layout.js";

const sizes = (n) => Array.from({ length: n }, (_, i) => 300_000 + ((i * 7919) % 11) * 40_000);
const SLABS = [[342, 420, { tab: 8, half: 13 }], [288, 208, { tab: 8, half: 13 }], [600, 720, { tab: 11, half: 18 }]];

for (const n of [1, 2, 5, 6, 7, 12, 26, 60]) test(`${n} pages fill the slab exactly, in whole pixels`, () => {
  for (const [width, height, tabs] of SLABS) {
    const plan = layout(sizes(n), width, height, tabs);
    assert.equal(plan.cells.length, n);
    assert.equal(plan.rows.reduce((a, b) => a + b, 0), n);
    assert.ok(Math.max(...plan.rows) - Math.min(...plan.rows) <= 1, `rows ${plan.rows}`);
    let area = 0;
    for (const c of plan.cells) {
      for (const value of [c.x, c.y, c.w, c.h]) assert.ok(Number.isInteger(value));
      assert.ok(c.w > 0 && c.h > 0 && c.x >= 0 && c.y >= 0 && c.x + c.w <= width && c.y + c.h <= height);
      area += c.w * c.h;
    }
    assert.equal(area, width * height, "no gap and no overlap");
    plan.rows.forEach((_, row) => assert.equal(plan.cells.filter((c) => c.row === row).reduce((sum, c) => sum + c.w, 0), width));
    // Every tab has its socket: same place on the seam, seen from both pages.
    for (const c of plan.cells) {
      const next = plan.cells[c.id + 1];
      if (c.right !== null) assert.deepEqual([next.row, next.left], [c.row, c.right]);
      for (const at of c.down) assert.ok(plan.cells.some((below) => below.row === c.row + 1 && below.up.includes(c.x + at - below.x) && at >= plan.half && at <= c.w - plan.half));
      for (const points of [outline(c, plan), outline(c, plan, 2)]) assert.ok(points.length >= 4 && points.flat().every(Number.isFinite));
    }
    assert.equal(plan.keys.length, plan.cells.reduce((sum, c) => sum + (c.right !== null) + c.down.length, 0));
    if (n === 1) assert.deepEqual([plan.keys.length, plan.cells[0].w, plan.cells[0].h], [0, width, height]);
    if (n === 60) assert.equal(plan.tab, 0, "too many pages for tabs: plain seams");
  }
});

test("a larger page gets more room, within limits that keep every page readable", () => {
  const plan = layout([100, 100, 400], 300, 100);
  const [a, b, c] = plan.cells.map((cell) => cell.w);
  assert.ok(a === b && c > a && c < 3 * a);
  assert.deepEqual(layout([1, 1, 1, 1, 1, 1], 342, 420).cells.map((cell) => cell.w), [114, 114, 114, 114, 114, 114]);
});

test("pages say less the smaller they get", () => {
  assert.equal(layout([349428, 355043, 488605, 467361, 472815, 499853], 288, 208).room, "names", "the six pages of the rule, on the smallest phone");
  assert.equal(layout(sizes(26), 342, 420).room, "numbers");
  assert.equal(layout(sizes(300), 342, 420).room, "none");
  assert.deepEqual(rowsOf(1), [1]);
  assert.deepEqual(rowsOf(5), [3, 2]);
  assert.deepEqual(rowsOf(7), [3, 2, 2]);
});
