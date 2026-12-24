// Builds the event list of one run from recordings and plays it. The page does not know that it is a recording.
const STEP_NAMES = ["reading", "comparing", "checking"];
const PROGRESS_MS = 100;
const DAY_MS = 86_400_000;
export const WORKERS = 4;

// README of browser-lean: 80 s of checking in total, the slowest part 11.3 s, 27 s with 4 workers. Times per part were
// not kept. The slowest is taken to be the part with a single statement, the rest is shared out by size.
const EXAMPLE = { sumMs: 80_000, slowestMs: 11_300, downloadBytesPerMs: 50_000 };
const OTHER = { text: "theorem Solution.target : True := _", fingerprint: "invented fingerprint of another statement" };
const INVENTED = { text: "Invented. No such statement exists.", fingerprint: "invented fingerprint" };
const LARGE = { parts: 300, meanBytes: 1_600_000, meanMs: 3000, downloadBytesPerMs: 12_000 };

function random(seed) {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

/** A trace with steady progress, for proofs without a recording of every part. */
function steadyTrace({ bytes, unpacked, checks }, checkMs, bytesPerMs, memory) {
  const steps = [];
  const loadMs = bytes / bytesPerMs;
  for (let t = 0; t < loadMs; t += PROGRESS_MS) steps.push([t, -1, Math.round((bytes * t) / loadMs)]);
  steps.push([loadMs, -1, bytes]);
  const readMs = checkMs * 0.12;
  steps.push([loadMs + 1, 0, 0, unpacked], [loadMs + readMs, 0, unpacked, unpacked]);
  for (let t = readMs; t < checkMs; t += PROGRESS_MS) steps.push([loadMs + t, 2, Math.floor((checks * (t - readMs)) / (checkMs - readMs)), checks]);
  steps.push([loadMs + checkMs, 2, checks, checks]);
  return { ms: loadMs + checkMs, memory, steps };
}

function example({ parts }) {
  const single = parts.findIndex((p) => p.checks === 1);
  const rest = parts.reduce((sum, p, i) => sum + (i === single ? 0 : p.unpacked), 0);
  return parts.map((p, i) => steadyTrace(p, i === single ? EXAMPLE.slowestMs : ((EXAMPLE.sumMs - EXAMPLE.slowestMs) * p.unpacked) / rest, EXAMPLE.downloadBytesPerMs, i === single ? 1190 * 2 ** 20 : undefined));
}

function large(count = LARGE.parts) {
  const next = random(7);
  const parts = Array.from({ length: count }, () => {
    const size = 0.35 + 1.3 * next() ** 1.4;
    return { sha256: "", bytes: Math.round(LARGE.meanBytes * size), unpacked: Math.round(LARGE.meanBytes * size * 2.2), checks: 20 + Math.floor(next() * 400) };
  });
  return { parts, traces: parts.map((p) => steadyTrace(p, (LARGE.meanMs * p.bytes) / LARGE.meanBytes, LARGE.downloadBytesPerMs)) };
}

/** `pages`: how many parts the invented proof has. */
export function proofOf(recordings, proof, timing, pages) {
  if (proof === "large") { const made = large(pages); return { ...made, statements: made.parts.reduce((s, p) => s + p.checks, 0), axioms: recordings.rule.axioms, statement: INVENTED }; }
  const { runs, ...facts } = recordings[proof];
  return { ...facts, traces: runs ? runs[timing].traces : example(facts) };
}

function chainEvents(recordings, { proof, scenario }, start) {
  if (proof === "example") return [];
  const program = recordings.chain[proof === "rule" ? "proved" : "current"];
  const events = [{ t: start, type: "chain.reading", address: program.address }];
  if (scenario === "offline") return [...events, { t: start + 10_000, type: "failed", stage: "chain", kind: "unavailable", reason: "The Solana server did not answer within 10 seconds." }];
  const read = start + program.readMs;
  const changed = scenario === "changed";
  const of = program.slices.length;
  events.push({ t: read, type: "chain.read", of, bytes: program.bytes, slot: program.slot, deployedSlot: program.deployedSlot, sha256: program.sha256, cluster: program.cluster });
  const different = new Set(changed ? [9, 10, 11, 12, 20, 27] : []);
  for (let slice = 0; slice < of; slice++) events.push({ t: read + (program.compareMs * (slice + 1)) / of, type: "chain.compared", slice, same: !different.has(slice) });
  events.push({ t: read + program.compareMs, type: "chain.key", authority: changed ? "invented address" : program.authority });
  return events;
}

/**
 * All events of one run, ordered by time in ms. `known` holds the numbers of parts from an earlier visit.
 * Scenarios: normal, again, wrong, other, missing, nofit, stop, changed, offline.
 */
export function script(recordings, { proof, scenario = "normal", timing = "chromium", known = new Set(), now = Date.now(), pages }) {
  const { parts, traces, statements, axioms, statement } = proofOf(recordings, proof, timing, pages);
  const ids = parts.map((_, id) => id);
  const earlier = scenario === "again" ? new Set(ids) : known;
  const events = [{ t: 0, type: "planned", workers: WORKERS, parts }];
  for (const id of ids) if (earlier.has(id)) events.push({ t: 0, type: "remembered", id, when: now - DAY_MS });
  if (proof === "example") events.push({ t: 0, type: "chain.absent" });
  const queue = ids.filter((id) => !earlier.has(id)).sort((a, b) => parts[b].bytes - parts[a].bytes);
  const broken = ["wrong", "missing"].includes(scenario) ? (queue[Math.floor(queue.length / 2)] ?? ids[0]) : undefined;
  if (broken !== undefined && queue.length === 0) return script(recordings, { proof, scenario: "normal", timing, known, now, pages });

  const free = new Array(WORKERS).fill(0);
  let failedAt = Infinity, end = 0;
  while (queue.length) {
    const worker = free.indexOf(Math.min(...free));
    const start = free[worker];
    if (start >= failedAt) break;
    const id = queue.shift();
    const { ms, memory, steps } = traces[id];
    const cut = id !== broken ? Infinity : scenario === "missing" ? 0 : ms * 0.7;
    events.push({ t: start, type: "loading", id, worker, received: 0 });
    for (const [dt, step, done, total] of steps) {
      if (dt >= cut) break;
      events.push(step < 0 ? { t: start + dt, type: "loading", id, worker, received: done } : { t: start + dt, type: "checking", id, worker, step: STEP_NAMES[step], done, total });
    }
    free[worker] = start + Math.min(ms, id === broken && scenario === "missing" ? 90 : cut);
    if (id === broken) {
      failedAt = free[worker];
      events.push(scenario === "missing"
        ? { t: failedAt, type: "failed", id, stage: "download", kind: "unavailable", reason: "One file could not be loaded. The server answered with status 404." }
        : { t: failedAt, type: "failed", id, stage: "check", kind: "refused", reason: "The checker refused one statement in this part: the proof given does not have the type it claims." });
    } else events.push({ t: free[worker], type: "checked", id, worker, ms: Math.round(ms), memory });
    end = Math.max(end, free[worker]);
  }
  // The first failure ends the work on all parts.
  if (failedAt < Infinity) { end = failedAt; events.splice(0, events.length, ...events.filter((e) => e.t < failedAt || e.type === "failed")); }
  if (broken === undefined) {
    const joinMs = Math.max(8, statements / 110);
    events.push({ t: end, type: "joining" });
    end += joinMs;
    events.push(scenario === "nofit"
      ? { t: end, type: "failed", stage: "join", kind: "refused", ids: [0, Math.min(3, ids.length - 1)], reason: "One name has two different meanings in these parts." }
      : { t: end, type: "joined", statements, axioms });
    if (scenario !== "nofit") events.push({ t: end, type: "statement", ...(scenario === "other" ? OTHER : statement), expected: statement.fingerprint });
  }
  const chain = chainEvents(recordings, { proof, scenario }, end);
  events.push(...chain);
  end = Math.max(end, ...chain.map((e) => e.t));
  events.push({ t: end, type: "result" });
  events.forEach((e, order) => { e.order = order; });
  events.sort((a, b) => a.t - b.t || a.order - b.order);
  for (const e of events) delete e.order;
  if (scenario !== "stop") return events;
  const checking = events.find((e) => e.type === "joining")?.t ?? end;
  const at = checking * 0.55;
  return [...events.filter((e) => e.t <= at), { t: at, type: "stopped" }, { t: at, type: "result" }];
}

/** Plays events at their own times. `speed` 1 is the speed of the recording. Returns `{ stop }`. */
export function play(events, onEvent, { speed = 1 } = {}) {
  const start = performance.now();
  let next = 0, timer;
  const now = () => (performance.now() - start) * speed;
  const tick = () => {
    while (next < events.length && events[next].t <= now()) onEvent(events[next++]);
    if (next < events.length) timer = setTimeout(tick, Math.max(0, (events[next].t - now()) / speed));
  };
  tick();
  return {
    stop() {
      if (next >= events.length) return;
      clearTimeout(timer);
      next = events.length;
      const t = now();
      onEvent({ t, type: "stopped" });
      onEvent({ t, type: "result" });
    },
    cancel() { clearTimeout(timer); next = events.length; },
  };
}
