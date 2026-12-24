// The real checker for the ten questions. One proof per question, opened against the pinned claim of the
// page. A proof whose manifest the server does not have is "not packaged": it is never simulated.
import * as claims from "./claims.js";
import { checkerBytes } from "./source.js";

const KIT = (file) => new URL(`../kit/${file}`, import.meta.url).href;

/** The pinned claim of a question, or nothing when this build has none. */
export function claimFor(question) {
  if (claims.CLAIMS[question.pack]) return claims.CLAIMS[question.pack];
  const found = claims.questionClaim?.(question.pack);
  return found?.statement && found.parts ? found : undefined;
}

/** Every theorem the sentence rests on is in the claim, with a pinned fingerprint. */
export function covers(claim, question) {
  const held = new Set([claim.theorem, ...Object.keys(claim.also ?? {})]);
  return question.needs.every((name) => held.has(name));
}

/**
 * Forwards the kit's events and adds what the page needs on top: the theorems that have to be confirmed, and
 * the fingerprint the joined pieces have for each, before the result. The kit's own verdict is not used.
 */
export function wrap(proof, claim) {
  const also = claim.also ?? {};
  return (onEvent, { workers } = {}) => {
    let held, over = false, last = 0;
    const emit = (event) => { if (!over) { last = event.t ?? last; onEvent(event); } };
    const own = { ...claim, workers: workers ?? claim.workers };
    // live.js reads `workers` from the claim it was opened with.
    if (own.workers === undefined) delete claim.workers;
    else claim.workers = own.workers;
    const run = proof.start((event) => {
      if (event.type === "chain.absent") return;
      if (event.type === "result") { held = event; return; }
      emit(event.type === "planned" ? { ...event, require: also } : event);
    });
    const done = run.done.then((outcome) => {
      const joined = outcome?.proof?.proof;
      if (joined) for (const name of Object.keys(also)) {
        const found = joined.meaning(name);
        emit({ t: last, type: "confirmed", name, fingerprint: found?.kind === "theorem" ? found.statement : "" });
      }
    }).finally(() => emit(held ?? { t: last, type: "result" }));
    done.catch((error) => reportError(error));
    return { stop: () => run.stop(), cancel: () => { over = true; run.cancel(); } };
  };
}

/** What a run reports about its pieces is about that run: the events of the one before are dropped first. */
export const perRun = (got, start) => (...args) => {
  got.pieces.clear();
  return start(...args);
};

/** `onWait` is told when the server is busy while a proof is being opened; the kit asks again by itself. */
/** `onProof(question, proof)` is called for each question as soon as its manifest is in. A list that did not load comes
 *  with `retry`, which asks for it again and reports the same way. */
export async function openTen(questions, onProof, onWait) {
  let live;
  // Named here so that the browser lists it among what it loaded: the workers of some browsers do not.
  import(KIT("checker.js")).catch(() => {});
  try { live = await import(KIT("live.js")); } catch {
    for (const q of questions) onProof(q, { status: "broken", parts: [] });
    return { checker: () => 0 };
  }
  const shared = new Map(); // two questions with one claim share one proof
  const openOne = async (question) => {
    const claim = claimFor(question);
    if (!claim || !covers(claim, question)) return onProof(question, { status: "unpackaged", parts: [] });
    let opening = shared.get(question.pack);
    if (!opening) {
      const own = { ...claim };
      // Everything the kit reports about the files it read: before the check, and per piece during it.
      const got = { main: [], pieces: new Map() };
      const onFile = (file) => { if (file.id === undefined) got.main.push(file); else got.pieces.set(file.id, file); };
      opening = live.openProof(own, { onFile, onWait }).then((proof) => ({ proof, claim: own, got }), (error) => { throw Object.assign(error, { got }); });
      shared.set(question.pack, opening);
    }
    try {
      const { proof, claim: own, got } = await opening;
      onProof(question, {
        status: "ready", parts: proof.parts, files: proof.files, got, claim, start: perRun(got, wrap(proof, own)),
        remembered: () => proof.remembered(), forget: () => proof.forget(),
      });
    } catch (error) {
      shared.delete(question.pack); // a later try asks the server again
      onProof(question, { retry: () => openOne(question), status: /status 404/.test(error.message) ? "unpackaged" : "broken", parts: [], reason: error.message, wrong: /is not the file this page has pinned/.test(error.message) ? error.message.split(" is not ")[0] : undefined });
    }
  };
  await Promise.all(questions.map(openOne));
  const checker = checkerBytes();
  return { checker: () => checker };
}
