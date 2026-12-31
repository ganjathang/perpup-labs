// Runs one of the two checks and says which of a few things happened. Only an answer of the checker about the proof
// itself counts as a result; everything that keeps it from giving one is named for what it is.
import { CLAIMS } from "./claim.js";

// The one refusal the altered proof has to get: the value given for the theorem does not have its type.
export const EXPECTED_REFUSAL = /tc\.rs:\d+:\d+:\s*assertion failed: self\.def_eq\(u, v\) \[declaration \d+ of \d+, Year\.special\]/;
/** This long without any sign from the download or the checker, and the check is given up. The whole check takes seconds. */
export const QUIET_LIMIT_MS = 60_000;

export const supported = (scope = globalThis) => ["Worker", "WebAssembly", "DecompressionStream", "TransformStream"]
  .every((name) => scope[name] !== undefined) && scope.crypto?.subtle !== undefined;

/** The kit is loaded on the first press, so that a failure to load it is reported like any other missing file. */
const loadKit = () => import("/kit/live.js");

const TIMED_OUT = /stopped arriving|has not answered for/;
const NOT_ARRIVED = /answered with status|could not reach|broke off|not the announced file|is larger than announced|cannot be unpacked|not the file this page has pinned/;

/** For an error thrown before the checker had anything to say. */
export function reasonOfError(error) {
  const text = String(error?.message ?? error);
  if (TIMED_OUT.test(text)) return "timeout";
  if (error?.stage === "download" || NOT_ARRIVED.test(text)) return "download";
  // A list of files that cannot be read, or that names other files than pinned above.
  if (error instanceof SyntaxError || error?.name === "Error" && /manifest/.test(text)) return "download";
  return "unknown";
}

/** For the result of the checker. `which` is "proof" or "altered". */
export function reasonOfResult(which, result) {
  const { outcome, stage, reason = "" } = result;
  if (outcome === "proved") return which === "proof" ? "proved" : "accepted";
  if (outcome === "other") return "statement";
  if (outcome === "refused") {
    if (which === "proof") return "refused-proof";
    return stage === "check" && EXPECTED_REFUSAL.test(reason) ? "refused" : "other-refusal";
  }
  if (outcome === "unavailable") {
    if (TIMED_OUT.test(reason)) return "timeout";
    if (stage === "download") return "download";
  }
  return "unknown";
}

/** Returns `{ kind, raw }`. `raw` is what the checker or the browser said, for the details. */
export async function runCheck(which, { load = loadKit, scope = globalThis, quietMs = QUIET_LIMIT_MS, onBusy = () => {} } = {}) {
  if (!supported(scope)) return { kind: "unsupported", raw: "" };
  const stop = new AbortController();
  let timer, job, giveUp;
  const silent = new Promise((resolve) => { giveUp = resolve; });
  const heard = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      stop.abort(new Error("the check stopped arriving"));
      job?.cancel();
      giveUp({ kind: "timeout", raw: `No sign from the download or the checker for ${Math.round(quietMs / 1000)} seconds.` });
    }, quietMs);
  };
  // A server at its limit asks to wait, and the kit asks again. The page is told when this begins and ends.
  let busy = false;
  const waiting = (now) => {
    heard();
    if (now !== busy) onBusy((busy = now));
  };
  const work = async () => {
    let kit;
    try { kit = await load(); } catch (error) { return { kind: "download", raw: String(error?.message ?? error) }; }
    heard();
    try {
      const proof = await kit.openProof(CLAIMS[which], { signal: stop.signal, onFile: heard, onWait: () => waiting(true) });
      // Checked anew each time: nothing is taken from an earlier visit.
      await proof.forget();
      heard();
      job = proof.start((event) => waiting(event.type === "waiting"));
      const { proof: result } = await job.done;
      return { kind: reasonOfResult(which, result), raw: result.reason ?? `outcome: ${result.outcome}` };
    } catch (error) {
      return { kind: reasonOfError(error), raw: String(error?.message ?? error) };
    }
  };
  heard();
  try {
    return await Promise.race([work(), silent]);
  } finally {
    clearTimeout(timer);
  }
}
