// The field of the opening: one mark for each line of code and proofs, as long as the line. Statement lines are
// orange, our own term lines pale orange, the rest grey. Once, the orange marks send a copy down into the slab.
const GATHER_MS = 900, ROW_PX = 1;

export function createField(canvas, { still }) {
  let texture, plan, frame = 0;

  function measure() {
    const width = canvas.clientWidth, height = canvas.clientHeight, ratio = Math.min(devicePixelRatio || 1, 3);
    if (!width || !height || !texture) return false;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const rows = Math.floor(height / ROW_PX), columns = Math.ceil(texture.lengths.length / rows);
    plan = { width, height, ratio, rows, column: width / columns };
    return true;
  }

  const at = (i) => ({ x: Math.floor(i / plan.rows) * plan.column, y: (i % plan.rows) * ROW_PX });

  /** Draws the field. `travel`: how far the copies of the orange marks are on their way, or undefined. */
  function paint(travel) {
    const { width, height, ratio, column } = plan, context = canvas.getContext("2d");
    if (!context) return;
    const style = getComputedStyle(canvas), color = (name) => style.getPropertyValue(name).trim();
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    const orange = new Set(texture.statements), pale = new Set(texture.terms);
    context.fillStyle = color("--edge");
    for (let i = 0; i < texture.lengths.length; i++) {
      if (orange.has(i) || pale.has(i)) continue;
      const { x, y } = at(i);
      context.fillRect(x, y, Math.max(0.35, (column - 0.6) * Math.min(1, texture.lengths[i] / 110)), ROW_PX * 0.75);
    }
    // Over the grey, and a little larger than their row, so that a few lines are still seen.
    for (const [set, fill] of [[texture.terms, color("--pale")], [texture.statements, color("--pool")]]) {
      context.fillStyle = fill;
      for (const i of set) { const { x, y } = at(i); context.fillRect(x, y - 0.3, Math.max(1.5, column), ROW_PX + 0.8); }
    }
    if (travel === undefined) return;
    const eased = 1 - (1 - travel) ** 4;
    context.fillStyle = color("--pool");
    context.globalAlpha = 1 - travel ** 3;
    for (const i of texture.statements) {
      const { x, y } = at(i);
      context.fillRect(x + (width / 2 - x) * eased, y + (height - 2 - y) * eased, Math.max(1.5, column), 2);
    }
    context.globalAlpha = 1;
  }

  function redraw() {
    cancelAnimationFrame(frame);
    if (measure()) paint();
  }

  function gather() {
    if (still.matches || !plan) return;
    let began;
    const step = (now) => {
      began ??= now;
      const travel = Math.min(1, (now - began) / GATHER_MS);
      paint(travel < 1 ? travel : undefined);
      if (travel < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  new ResizeObserver(() => requestAnimationFrame(() => { if (canvas.clientWidth !== plan?.width || canvas.clientHeight !== plan?.height) redraw(); })).observe(canvas);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);

  return { show(data) { texture = data; redraw(); gather(); } };
}
