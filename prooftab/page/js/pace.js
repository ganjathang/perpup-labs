// Plays events to the block at a pace a person can follow. A run that is faster than that is shown a little
// later, in the recorded real order. It only ever delays: nothing is shown before it happened, and a slow run
// is shown as it comes. The true state does not wait for this (js/app.js keeps it apart).
export const PACE = {
  stretch: 3, // a fast run takes three times as long on screen ...
  capMs: 4000, // ... but everything that happened by then is on screen after four seconds
  openMs: 450, // the pages have come apart before they fill
  joinMs: 700, // "Putting it together" stays long enough to be read
};

export function createPacer(deliver, { now = () => performance.now(), later = setTimeout, clear = clearTimeout, pace = PACE } = {}) {
  let queue = [], start, last = 0, floor = 0, timer, live = false;

  function due(event, arrival) {
    const offset = arrival - start;
    const at = Math.max(arrival, start + Math.min(offset * pace.stretch, pace.capMs), last, floor);
    floor = at + (event.type === "planned" ? pace.openMs : event.type === "joining" ? pace.joinMs : 0);
    return at;
  }
  function run() {
    timer = undefined;
    while (queue.length && queue[0].at <= now()) deliver(queue.shift().event);
    if (queue.length) timer = later(run, Math.max(0, queue[0].at - now()));
  }
  return {
    push(event) {
      if (live) return deliver(event);
      const arrival = now();
      start ??= arrival;
      last = due(event, arrival);
      queue.push({ event, at: last });
      if (timer === undefined) run();
    },
    /** How long until everything that has happened is on screen. */
    remaining: () => (queue.length ? Math.max(0, last - now()) : 0),
    /** Shows everything that has happened, now, and whatever comes later as it comes. */
    flush() {
      live = true;
      clear(timer);
      timer = undefined;
      while (queue.length) deliver(queue.shift().event);
    },
    cancel() {
      clear(timer);
      timer = undefined;
      queue = [];
    },
  };
}
