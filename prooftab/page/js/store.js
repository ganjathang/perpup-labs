// What the board keeps between visits, one key each. Storage can be missing or full: then nothing is kept.
// A success that was dropped stays dropped for this visit, whatever the storage does with it.
const KEYS = { saved: "prooftab.saved", board: "prooftab.board", running: "prooftab.running", failed: "prooftab.failed" };

export function createStore(storage) {
  const read = (key, fallback) => {
    try { return JSON.parse(storage.getItem(KEYS[key])) ?? fallback; } catch { return fallback; }
  };
  const write = (key, value) => {
    try { value === null ? storage.removeItem(KEYS[key]) : storage.setItem(KEYS[key], JSON.stringify(value)); return true; } catch { return false; }
  };
  const gone = new Set();
  const board = () => ({ started: [], allShown: false, ...read("board", {}) });
  return {
    saved: (id) => (gone.has(String(id)) ? undefined : read("saved", {})[id]),
    /** A new run takes the earlier verdict with it: only what the new run finds may be said again. */
    drop(id) {
      gone.add(String(id));
      // A record that cannot be rewritten must not come back on the next visit: then all of them go.
      if (!write("saved", Object.fromEntries(Object.entries(read("saved", {})).filter(([key]) => key !== String(id))))) write("saved", null);
    },
    save(id, record) {
      gone.delete(String(id));
      write("saved", { ...read("saved", {}), [id]: record });
    },
    started: (id) => board().started.includes(id),
    start(id) { write("board", { ...board(), started: [...new Set([...board().started, id])] }); },
    allShown: () => board().allShown,
    showedAll() { write("board", { ...board(), allShown: true }); },
    /** The mark of a run under way. It is cleared at every ending, so one found on load means the tab went away. */
    running: () => read("running", null),
    run: (id) => write("running", id),
    end: () => write("running", null),
    /** Counts one failure, told apart by question, piece and reason, and says how often it has happened here. */
    failed(key) {
      const all = read("failed", {}), times = (all[key] ?? 0) + 1;
      write("failed", { ...all, [key]: times });
      return times;
    },
    forget() {
      for (const id of Object.keys(read("saved", {}))) gone.add(id);
      for (const key of Object.keys(KEYS)) write(key, null);
    },
  };
}
