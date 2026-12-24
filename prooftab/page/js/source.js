// Where a run comes from: the real checker, or recordings in demo mode. Both send the events of events.d.ts.
// `start` checks the proof, `compare` reads Solana. The visitor starts each of the two.
import { CLAIMS } from "./claims.js";
import { PROOFS } from "./copy.js";
import { DEPLOYED } from "./deployed.js";

export const WORKERS = 4;
const KIT = (file) => new URL(`../kit/${file}`, import.meta.url).href;
const onChain = (event) => event.type.startsWith("chain.") || event.stage === "chain";

function chainReader(createRpcReader, { cluster, endpoint }, options) {
  if (typeof cluster !== "string" || !cluster) throw new TypeError("The deployment record needs a cluster.");
  return { cluster, readAccounts: createRpcReader({ endpoint, ...options }) };
}

/** Bytes the checker itself took from the network on this visit: every file of the kit once, proofs not counted. Nothing if the browser had them. */
export function checkerBytes() {
  const sizes = new Map();
  for (const { name, transferSize, encodedBodySize } of performance.getEntriesByType("resource")) {
    if (name.startsWith(KIT("")) && !name.startsWith(KIT("data/"))) sizes.set(name, Math.max(sizes.get(name) ?? 0, transferSize ?? encodedBodySize ?? 0));
  }
  return [...sizes.values()].reduce((sum, bytes) => sum + bytes, 0);
}

/** The published program file, or nothing. Without it only the hash of the whole program can be compared. */
async function published({ url }) {
  const response = await fetch(new URL(url, location.href)).catch(() => undefined);
  return response?.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
}

/** Checks for real. Only this file knows the kit: `openProof` for the proof, `checkChain` for Solana. */
export async function openLive() {
  const [{ openProof }, { checkChain }, { createRpcReader }] = await Promise.all([import(KIT("live.js")), import(KIT("kit.js")), import(KIT("rpc-reader.js"))]);
  // The guided run has its own proofs. The three of the board are opened by js/ten-source.js.
  const names = Object.keys(CLAIMS).filter((name) => Object.hasOwn(PROOFS, name));
  // The kit would compare right after the proof. It is asked without the program, so that Solana waits for the visitor.
  const proofs = Object.fromEntries(await Promise.all(names.map(async (name) => [name, await openProof({ ...CLAIMS[name], chain: undefined })])));
  const known = ({ proof }) => proofs[proof].remembered();
  const checker = checkerBytes();
  return {
    names,
    checker: () => checker,
    shape: ({ proof }) => ({ ...proofs[proof], theorem: CLAIMS[proof].theorem }),
    known,
    saved: async (choice) => (await known(choice)).length,
    forget: (proof) => proofs[proof].forget(),
    start({ proof }, _, onEvent) {
      const run = proofs[proof].start((event) => { if (!(PROOFS[proof].chain && event.type === "chain.absent")) onEvent(event); });
      run.done.catch((error) => reportError(error));
      return run;
    },
    compare({ proof }, onEvent) {
      const { address, published: expected } = CLAIMS[proof].chain;
      const stop = new AbortController();
      const began = performance.now();
      let over = false;
      const tell = (event) => {
        if (over) return;
        over = event.type === "result";
        onEvent({ t: Math.round(performance.now() - began), ...event });
      };
      published(expected)
        .then((file) => checkChain({ address, published: { ...expected, file }, ...chainReader(createRpcReader, DEPLOYED, { signal: stop.signal }), onEvent: tell }))
        .catch((error) => reportError(error)) // a mistake in the page or the kit: whatever was not reached counts as not compared
        .finally(() => tell({ type: "result" }));
      return { stop: () => stop.abort(), cancel: () => { over = true; stop.abort(); } };
    },
  };
}

/** Reads programs from the deployment record's Solana node for comparison with our build. */
export async function openChain(deployment) {
  const [{ checkChain }, { createRpcReader }] = await Promise.all([import(KIT("kit.js")), import(KIT("rpc-reader.js"))]);
  const reader = chainReader(createRpcReader, deployment, { timeoutMs: 20_000 });
  return ({ address, bytes, sha256 }) => checkChain({ address, published: { bytes, sha256 }, ...reader });
}

/** Plays recordings. Nothing is checked. */
export async function openDemo() {
  const { play, proofOf, script } = await import("./simulator.js");
  const recordings = await (await fetch(new URL("../data/recordings.json", import.meta.url))).json();
  return {
    names: Object.keys(PROOFS).filter((name) => name === "large" || Object.hasOwn(recordings, name)),
    checker: () => 0, // a recording loads no checker
    shape: ({ proof, timing, pages }) => proofOf(recordings, proof, timing, pages),
    known: async ({ proof, timing, scenario, pages }) => (scenario === "again" ? proofOf(recordings, proof, timing, pages).parts.map((_, id) => id) : []),
    saved: async (_, settled) => settled,
    forget: async () => {},
    start(choice, known, onEvent) {
      const events = script(recordings, { ...choice, known: new Set(known) }).filter((e) => !onChain(e) || e.type === "chain.absent");
      events.at(-1).t = events.at(-2).t; // the result of the proof does not wait for the recorded Solana read
      return play(events, onEvent, { speed: choice.speed });
    },
    compare(choice, onEvent) {
      const events = script(recordings, { ...choice, scenario: choice.scenario === "stop" ? "normal" : choice.scenario }).filter((e) => onChain(e) && e.type !== "chain.absent");
      const from = events[0].t;
      return play([...events, { t: events.at(-1).t, type: "result" }].map((e) => ({ ...e, t: e.t - from })), onEvent, { speed: choice.speed });
    },
  };
}
