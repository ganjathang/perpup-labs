// State of one check. The only way to change it is an event, and an outcome is worked out here from
// what happened. No event can claim one.
export const SETTLED = new Set(["checked", "remembered"]);

export const initial = () => ({ phase: "idle", parts: [], workers: 0, t: 0, failure: null, joined: null, statement: null, require: {}, confirmed: {}, stopped: false, chain: { state: "waiting", slices: [] }, result: null });

const need = (condition, text) => { if (!condition) throw new Error(`event out of order: ${text}`); };

function partOf(state, { id, type }) {
  const part = state.parts[id];
  need(part, `${type} for unknown part ${id}`);
  need(!SETTLED.has(part.state) && part.state !== "failed", `${type} for finished part ${id}`);
  return part;
}

const HANDLERS = {
  planned(state, { parts, workers, require = {} }) {
    need(state.phase === "idle", "planned twice");
    need(parts.length > 0, "a plan without parts");
    state.parts = parts.map((part, id) => ({ ...part, id, state: "planned", received: 0, done: 0, total: part.checks, worker: null, step: null }));
    Object.assign(state, { workers, require, phase: "checking" });
  },
  remembered: (state, e) => { Object.assign(partOf(state, e), { state: "remembered", when: e.when }); },
  loading: (state, e) => { Object.assign(partOf(state, e), { state: "loading", waiting: false, worker: e.worker, received: e.received }); },
  /** The server is busy (503 or 429) and the piece is asked for again shortly. Nothing has failed. */
  waiting: (state, e) => { Object.assign(partOf(state, e), { state: "loading", waiting: true, worker: e.worker }); },
  checking: (state, e) => { Object.assign(partOf(state, e), { state: "checking", waiting: false, worker: e.worker, step: e.step, done: e.done, total: e.total }); },
  checked: (state, e) => { Object.assign(partOf(state, e), { state: "checked", ms: e.ms, memory: e.memory, received: state.parts[e.id].bytes }); },
  failed(state, e) {
    need(["refused", "unavailable"].includes(e.kind), "failed without a kind");
    if (e.stage === "chain") { Object.assign(state.chain, { state: "unavailable", reason: e.reason }); return; }
    // The page's watchdog may not know which piece went quiet.
    if (e.stage !== "join" && !(e.stage === "quiet" && e.id === undefined)) partOf(state, e).state = "failed";
    state.failure ??= { id: e.id, ids: e.ids ?? (e.id === undefined ? [] : [e.id]), stage: e.stage, kind: e.kind, reason: e.reason };
  },
  joining(state) {
    need(state.phase === "checking" && !state.failure && state.parts.every((p) => SETTLED.has(p.state)), "joining before every part is checked");
    state.phase = "joining";
  },
  joined(state, { statements, axioms }) {
    need(state.phase === "joining" && !state.failure, "joined without joining");
    state.joined = { statements, axioms };
  },
  statement(state, { text, fingerprint, expected }) {
    need(state.joined, "a statement before the parts were joined");
    state.statement = { text, fingerprint, expected, same: Boolean(fingerprint) && fingerprint === expected };
  },
  /** A further theorem of the same parts, with the fingerprint the joined parts have for it. */
  confirmed(state, { name, fingerprint }) {
    need(state.joined, "a statement before the parts were joined");
    state.confirmed[name] = Boolean(fingerprint) && fingerprint === state.require[name];
  },
  "chain.absent": (state) => { state.chain.state = "absent"; },
  "chain.reading": (state, { address }) => { state.phase = "chain"; Object.assign(state.chain, { state: "reading", address }); },
  "chain.read": (state, { type, t, ...facts }) => { Object.assign(state.chain, facts, { state: "comparing", slices: new Array(facts.of).fill(null) }); },
  "chain.compared": (state, { slice, same }) => {
    need(state.chain.state === "comparing" && slice in state.chain.slices, "compared before the program was read");
    state.chain.slices[slice] = same;
  },
  "chain.key": (state, { authority }) => { Object.assign(state.chain, { authority, keyKnown: true }); },
  stopped: (state) => { state.stopped = true; },
  result(state) { state.result = outcome(state); state.phase = "done"; },
};

export function outcome({ parts, failure, joined, statement, stopped, chain, require = {}, confirmed = {} }) {
  let proof = "unavailable";
  if (failure) proof = failure.kind;
  else if (joined && statement && (!statement.same || Object.values(confirmed).includes(false))) proof = "other";
  else if (joined && statement?.same && parts.length > 0 && parts.every((p) => SETTLED.has(p.state)) && Object.keys(require).every((name) => confirmed[name] === true)) proof = "proved";
  else if (stopped) proof = "stopped";
  let onChain = "unavailable";
  const finished = chain.slices.length > 0 && chain.slices.every((same) => same !== null) && chain.keyKnown;
  if (chain.state === "absent") onChain = "absent";
  else if (chain.slices.includes(false)) onChain = "different";
  else if (finished) onChain = "same";
  else if (stopped) onChain = "stopped";
  return { proof, chain: onChain };
}

/** Applies one event and returns the same state object. Throws when the event cannot follow what happened. */
export function apply(state, event) {
  need(state.phase !== "done", `${event.type} after the result`);
  const handler = Object.hasOwn(HANDLERS, event.type) ? HANDLERS[event.type] : undefined;
  need(handler, `unknown type ${event.type}`);
  handler(state, event);
  state.t = event.t ?? state.t;
  return state;
}

export const summary = ({ parts }) => parts.reduce((sum, p) => ({
  settled: sum.settled + SETTLED.has(p.state), remembered: sum.remembered + (p.state === "remembered"),
  received: sum.received + (p.state === "remembered" ? 0 : p.received), bytes: sum.bytes + (p.state === "remembered" ? 0 : p.bytes),
}), { settled: 0, remembered: 0, received: 0, bytes: 0 });
