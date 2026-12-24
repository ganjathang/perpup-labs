// Where each page of the slab sits. Pure: from the real sizes of the pages and the slab's size in whole pixels to
// rectangles, the tabs that reach into the neighbours, and what a page has room to say. Any number of pages.
const PAGE_ASPECT = 0.72; // width to height that a page should come close to
const FLOOR = 0.65, CEILING = 1.6; // a page is never drawn smaller or larger than this share of the mean, so that it stays readable
const TABS_UP_TO = 40, TAB_ROOM = 14, FULL_SIZE = 100;

/** How many pages stand in each row. */
export function rowsOf(n, aspect = 0.8) {
  let best = 1, least = Infinity;
  for (let rows = 1; rows <= n; rows++) {
    const off = Math.abs(Math.log((aspect * rows) / Math.ceil(n / rows) / PAGE_ASPECT));
    if (off < least) [best, least] = [rows, off];
  }
  const base = Math.floor(n / best), more = n % best;
  return Array.from({ length: best }, (_, row) => base + (row < more ? 1 : 0));
}

/** Cuts `total` whole pixels into shares that follow `weights` and add up exactly. */
function cut(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  let used = 0, passed = 0;
  return weights.map((weight) => {
    passed += weight;
    const end = Math.round((total * passed) / sum), size = end - used;
    used = end;
    return size;
  });
}

/**
 * Cuts a tab and its socket on every seam at least `seam` long. `cells` have `id` in reading order, `row`,
 * their rectangle, `right: null`, `down: []`, `left: null` and `up: []`. Returns the keys.
 */
export function interlock(cells, seam) {
  const keys = [];
  for (const cell of cells) {
    const next = cells[cell.id + 1];
    if (next?.row === cell.row && cell.h >= seam) {
      cell.right = next.left = Math.round(cell.h / 2);
      keys.push({ way: "across", x: cell.x + cell.w, y: cell.y + cell.right });
    }
    for (const below of cells) {
      if (below.row !== cell.row + 1) continue;
      const from = Math.max(cell.x, below.x), to = Math.min(cell.x + cell.w, below.x + below.w);
      if (to - from < seam) continue;
      const at = Math.round((from + to) / 2);
      cell.down.push(at - cell.x);
      below.up.push(at - below.x);
      keys.push({ way: "down", x: at, y: cell.y + cell.h });
    }
  }
  return keys;
}

/**
 * `sizes`: bytes of each page. `width`, `height`: the slab. `tab`: how far a tab reaches, `half`: half its length.
 * Returns `{ rows, cells, keys, tab, half, room }`. A cell has its rectangle, its place in the row (`dx`, `dy`, from
 * the middle), `right` (a tab to the next page, at this height), `down` (tabs into pages below, at these distances from
 * its left edge), and the sockets `left` and `up` cut for the tabs of its neighbours. `room` says what fits into every
 * page: "names", "numbers" or "none".
 */
export function layout(sizes, width, height, { tab = 8, half = 13, column = false } = {}) {
  const n = sizes.length, mean = sizes.reduce((a, b) => a + b, 0) / n || 1;
  // One row for each piece: the rows differ less, so that every one of them can hold its name.
  const [floor, ceiling] = column ? [0.85, 1.25] : [FLOOR, CEILING];
  const weights = sizes.map((size) => Math.min(ceiling, Math.max(floor, size / mean)));
  const rows = column ? Array(n).fill(1) : rowsOf(n, width / height);
  const starts = rows.map((_, row) => rows.slice(0, row).reduce((a, b) => a + b, 0));
  const heights = cut(height, rows.map((count, row) => weights.slice(starts[row], starts[row] + count).reduce((a, b) => a + b, 0)));
  const cells = [];
  let y = 0;
  rows.forEach((count, row) => {
    let x = 0;
    cut(width, weights.slice(starts[row], starts[row] + count)).forEach((w, col) => {
      cells.push({ id: starts[row] + col, row, col, x, y, w, h: heights[row], dx: col - (count - 1) / 2, dy: row - (rows.length - 1) / 2, right: null, down: [], left: null, up: [] });
      x += w;
    });
    y += heights[row];
  });

  const least = Math.min(...cells.map((c) => Math.min(c.w, c.h)));
  const scale = Math.min(1, Math.max(0.5, least / FULL_SIZE));
  const fits = n <= TABS_UP_TO && least >= 40;
  const reach = fits ? Math.round(tab * scale) : 0, span = fits ? Math.round(half * scale) : 0;
  const keys = fits ? interlock(cells, 2 * span + TAB_ROOM) : [];
  const narrow = Math.min(...cells.map((c) => c.w)), low = Math.min(...cells.map((c) => c.h));
  const room = column ? "rows" : narrow >= 80 && low >= 84 ? "names" : narrow >= 22 && low >= 22 ? "numbers" : "none";
  return { rows, cells, keys, tab: reach, half: span, room };
}

/**
 * The outline of a page inside its cell, `inset` pixels in from the cell's edge, as points for clip-path.
 * With an inset of half a pixel two neighbours leave a seam of one pixel that follows the tabs.
 */
export function outline(cell, { tab, half }, inset = 0.5) {
  const { w, h } = cell, o = inset, tongue = half + 0.5 - o, groove = half + 0.5 + o;
  const points = [[o, o]];
  for (const x of [...cell.up].sort((a, b) => a - b)) points.push([x - groove, o], [x - groove, o + tab], [x + groove, o + tab], [x + groove, o]);
  points.push([w - o, o]);
  if (cell.right !== null) points.push([w - o, cell.right - tongue], [w + tab - o, cell.right - tongue], [w + tab - o, cell.right + tongue], [w - o, cell.right + tongue]);
  points.push([w - o, h - o]);
  for (const x of [...cell.down].sort((a, b) => b - a)) points.push([x + tongue, h - o], [x + tongue, h + tab - o], [x - tongue, h + tab - o], [x - tongue, h - o]);
  points.push([o, h - o]);
  if (cell.left !== null) points.push([o, cell.left + groove], [o + tab, cell.left + groove], [o + tab, cell.left - groove], [o, cell.left - groove]);
  return points;
}
