// The watchdog of the page: a piece that is being loaded or checked and reports nothing for too long ends the
// run as "could not be checked". Only time while the page can be seen counts, and a sleeping computer is not
// a silent piece.
export const LIMIT_MS = 30_000, HEAVY_LIMIT_MS = 90_000;
const TICK_MS = 1000;

export function createWatch({ limit = LIMIT_MS, onQuiet, visible = () => true, now = () => performance.now(), every = setInterval, clear = clearInterval }) {
  const silent = new Map(); // piece id to ms of silence
  let last = now(), since = 0, over = false;
  const timer = every(() => {
    const at = now(), passed = visible() ? Math.min(at - last, 2 * TICK_MS) : 0;
    last = at;
    since += passed;
    for (const [id, ms] of silent) silent.set(id, ms + passed);
    const worst = [...silent].sort((a, b) => b[1] - a[1])[0];
    // With pieces under way, one of them has to have been silent; between pieces, the whole check.
    if (worst ? worst[1] >= limit : since >= limit) { stop(); onQuiet(worst?.[0]); }
  }, TICK_MS);
  const stop = () => { if (!over) clear(timer); over = true; };
  return {
    stop,
    feed(event) {
      since = 0;
      if (event.type === "loading" || event.type === "checking") silent.set(event.id, 0);
      else if (event.type === "waiting") silent.set(event.id, -event.ms); // an announced pause is not silence
      else if (event.type === "checked" || event.type === "remembered") silent.delete(event.id);
      if (["joining", "result", "stopped", "failed"].includes(event.type)) stop(); // joining reports nothing while it works
    },
  };
}
