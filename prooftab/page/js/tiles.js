// The board as one keyed slab: where each of the ten tiles sits, cut with the tabs of the proof slab.
import { interlock, outline } from "./layout.js";

const SEAM = 96; // a tab stands on every seam longer than this
const WIDE = { side: 600, rows: [{ h: 240, n: 3 }, { h: 180, n: 4 }, { h: 180, n: 3 }], tab: 11, half: 18 };

/** Phone: the three connected questions full width, then two columns, then the last one. */
export function phoneRows(width) {
  const low = width < 290 ? 96 : 84;
  return [{ h: 64, n: 1 }, { h: 64, n: 1 }, { h: 64, n: 1 }, { h: low, n: 2 }, { h: low, n: 2 }, { h: low, n: 2 }, { h: 64, n: 1 }];
}

/** `{ cells, keys, tab, half, width, height }` in whole pixels. */
export function tiles(width, wide) {
  const scale = wide ? width / WIDE.side : 1;
  const rows = wide ? WIDE.rows.map(({ h, n }) => ({ h: Math.round(h * scale), n })) : phoneRows(width);
  const tab = wide ? Math.round(WIDE.tab * scale) : 8, half = wide ? Math.round(WIDE.half * scale) : 13;
  const cells = [];
  let y = 0;
  rows.forEach(({ h, n }, row) => {
    for (let col = 0, x = 0; col < n; col++) {
      const w = Math.round((width * (col + 1)) / n) - x;
      cells.push({ id: cells.length, row, x, y, w, h, right: null, down: [], left: null, up: [] });
      x += w;
    }
    y += h;
  });
  const keys = interlock(cells, SEAM + 1);
  return { cells, keys, tab, half, width, height: y };
}

/** The clip path of a tile's face, which reaches `tab` further right and down than the tile itself. */
export const clipOf = (cell, plan) => `polygon(${outline(cell, plan).map(([x, y]) => `${x}px ${y}px`).join(",")})`;
