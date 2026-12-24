// What one question screen says. Pure: it reads states and decides no outcome (js/model.js does that).
// Success words appear in exactly two places: a run the model called proved, and a saved record that is still
// valid (js/board.js, recordValid). Nothing else can produce them.
import { sizeText } from "./board.js";
import { TEN, megabytes } from "./copy.js";
import { summary } from "./model.js";
import { nameOf } from "./piece-info.js";
import { group, missingBytes } from "./pieces.js";

const button = (label, action) => ({ label, action });
const kept = (parts, known) => parts.length - parts.filter((_, id) => !known.has(id)).length;

/** How a run that did not end in a result ended, in words. Never a success, never a refusal unless it was one. */
function failure(input) {
  const { shown, known, online, workers } = input;
  const f = shown.failure, k = known.size;
  // The words name a piece by what its box says, never by a number the screen does not show.
  const name = f?.id === undefined ? undefined : nameOf(input.proof.parts[f.id]?.sha256);
  if (shown.result.proof === "refused") return { moment: "refused", title: TEN.refused.title, text: TEN.refused.piece(f.ids.map((id) => nameOf(input.proof.parts[id]?.sha256)).filter(Boolean)), button: button(TEN.refused.button, "details"), alert: true };
  if (shown.result.proof === "other") return { moment: "other", title: TEN.other.title, text: TEN.other.text, button: button(TEN.other.button, "difference"), alert: true };
  if (shown.result.proof === "stopped") return { moment: "paused", title: TEN.paused.title, text: TEN.paused.text, button: button(TEN.paused.button, "continue") };
  if (f?.stage === "quiet" || /has not answered/.test(f?.reason ?? "")) return { moment: "quiet", title: TEN.quiet.title, text: [TEN.quiet.text(name), TEN.quiet.nothing, TEN.quiet.kept(k)].filter(Boolean).join(" "), button: button(TEN.quiet.button, "retry"), alert: true };
  if (f && /out of memory|memory|allocation/i.test(f.reason ?? "")) return { moment: "memory", title: TEN.memory.title, text: TEN.memory.text(k), button: workers > 1 ? button(TEN.memory.less, "less") : button(TEN.phone.send, "send"), link: workers > 1 ? button(TEN.phone.send, "send") : undefined, alert: true };
  if (!online) return { moment: "offline", title: TEN.offline.title, text: TEN.offline.text(k), button: button(TEN.offline.button, "retry"), alert: true };
  const why = !f ? TEN.unfinished.other : f.stage === "download" ? (/is not the announced file/.test(f.reason ?? "") && f.id !== undefined ? TEN.unfinished.mismatch(name) : TEN.unfinished.download(name)) : f.stage === "join" ? TEN.unfinished.join : TEN.unfinished.check(name);
  // The same failure twice on this device: trying once more is no longer the thing to offer first.
  if (input.again && f && f.stage !== "download") {
    const onward = input.next ? button(TEN.result.next, "next") : button(TEN.back, "board");
    return { moment: "elsewhere", title: TEN.unfinished.title, text: [why, TEN.unfinished.elsewhere, k ? TEN.unfinished.saved : ""].filter(Boolean).join(" "), button: onward, link: button(TEN.unfinished.button, "retry"), alert: true };
  }
  return { moment: "unavailable", title: TEN.unfinished.title, text: k ? `${why} ${TEN.unfinished.saved}` : why, button: button(TEN.unfinished.button, "retry"), alert: true };
}

/** The words of a check that has just run are never used for one from an earlier visit. */
const earlier = (sentence) => sentence.replace("In the code you just checked,", "In the code checked earlier,");

const result = (input, { date } = {}) => {
  const { question, next, last } = input;
  return {
    moment: "result", title: TEN.result.title, text: question.result, own: TEN.result.own, open: question.open, date,
    button: next ? button(TEN.result.next, "next") : last ? button(TEN.result.seeAll, "all") : button(TEN.back, "board"),
    second: next ? `${next.ask}${next.size ? ` · ${next.size}` : ""}` : undefined,
    link: button(TEN.result.again, "again"),
  };
};

/**
 * `input`: `{ question, proof, step, known, truth, shown, replay, saved, next, last, checker, online, workers,
 * phone, supported, lost, tryHere, steps }`. `step`: "picture" or "run". `proof`: `{ status, parts }`.
 * `known`: pieces kept in this browser. `saved`: a valid record of an earlier check, or nothing.
 */
export function scene(input) {
  const { question, proof, step, known, shown, truth, replay, saved, checker, phone, supported, lost, tryHere } = input;
  const head = { title: question.ask, text: question.promise };
  if (!supported) return { moment: "unsupported", ...head, small: `${TEN.unsupported.title} ${TEN.unsupported.text}` };
  // A press made while the files are on their way is kept (js/ten.js), so there is nothing left to press.
  if (!proof || proof.status === "loading") return { moment: "checker", ...head, small: input.pressed ? TEN.starting : TEN.checkerLoading(sizeText(checker.total)), button: input.pressed ? undefined : button(TEN.start, "check") };
  if (proof.status === "broken" && proof.retry && !proof.wrong) return { moment: "broken", ...head, small: `${TEN.noList.title} ${TEN.noList.text}`, button: button(TEN.noList.button, "reopen"), alert: true };
  if (proof.status !== "ready") {
    const why = proof.status === "unpackaged" ? TEN.unpackaged : proof.wrong ? { title: TEN.wrongFile.title, text: TEN.wrongFile.text(proof.wrong) } : TEN.broken;
    return { moment: proof.status, ...head, small: `${why.title} ${why.text}` };
  }
  const n = proof.parts.length, missing = missingBytes(proof.parts, known, checker.cost);
  if (step === "picture") {
    // An earlier verdict is told as one, never with the words of a check that has just run.
    if (saved) return { ...result(input), title: TEN.result.earlier(saved.when), text: earlier(question.result) };
    if (input.pressed) return { moment: "picture", ...head, small: TEN.starting };
    if (question.heavy && phone && !tryHere && kept(proof.parts, known) < n) {
      return { moment: "heavy-phone", ...head, small: `${TEN.phone.title} ${TEN.phone.text(sizeText(missingBytes(proof.parts, known, checker.cost)))}`, button: button(TEN.phone.start(sizeText(missingBytes(proof.parts, known, checker.cost))), "anyway"), link: button(TEN.phone.send, "send") };
    }
    const k = kept(proof.parts, known);
    const check = button(TEN.check(sizeText(missing)), "check");
    if (lost) return { moment: "lost", title: TEN.lost.title, text: TEN.lost.text, button: button(TEN.lost.button, "check"), link: button(TEN.phone.send, "send"), alert: true };
    const note = k ? TEN.reused(k, n) : question.note;
    return { moment: "picture", ...head, button: check, second: [note, tryHere && question.heavy ? TEN.phone.slow : "", TEN.wrote].filter(Boolean).join(" ") };
  }
  if (shown.result) {
    if (shown.result.proof === "proved") return result(input, { date: input.doneIn === undefined ? undefined : TEN.replay.title(input.doneIn) });
    return failure(input);
  }
  const total = shown.parts.length || n;
  const status = total > 1 ? TEN.checking.status(summary(shown).settled, total) : "";
  if (replay) return { moment: "replay", title: TEN.replay.title(truth.t), text: TEN.replay.text, button: button(TEN.replay.button, "skip"), status };
  const pause = button(TEN.pause, "pause");
  if (shown.phase === "joining") return { moment: "joining", title: TEN.joining.title, text: TEN.joining.text(total), status };
  const fresh = input.fresh ?? proof.parts.map((_, id) => id).filter((id) => !known.has(id));
  const steps = fresh.reduce((sum, id) => sum + proof.parts[id].checks, 0);
  const counting = shown.parts.some((p) => p.state === "checking" && p.step === "checking") || shown.parts.some((p) => p.state === "checked");
  const groups = input.groups ?? group(proof.parts).length;
  const why = summary(shown).settled > shown.parts.filter((p) => p.state === "remembered").length ? "" : TEN.checking.why(total, shown.workers);
  const small = total > groups ? TEN.checking.grouped(total, groups) : "";
  const loading = shown.parts.some((p) => p.state === "loading");
  if (fresh.length && !counting && (loading || !shown.parts.length)) {
    const got = fresh.reduce((sum, id) => sum + (shown.parts[id]?.received ?? 0), 0), all = fresh.reduce((sum, id) => sum + proof.parts[id].bytes, 0);
    return { moment: "loading", title: TEN.loading.title(fresh.length), text: TEN.loading.amount(megabytes(got), megabytes(all)), small, button: pause };
  }
  return { moment: "checking", title: steps ? TEN.checking.title(steps) : TEN.checking.earlier, text: why, small, status, button: pause };
}

/** The sentence a screen reader gets as soon as something has really happened. */
export const spoken = ({ title, text, open }) => [title, text, open].filter(Boolean).map((s) => (/[.?!]$/.test(s) ? s : `${s}.`)).join(" ");
