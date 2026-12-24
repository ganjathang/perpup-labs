// Which moment of the story is on screen and what it says. Pure: it reads states and decides no outcome
// (js/model.js does that). `shown` is what the block has played so far, `truth` is what has really happened.
import { PROOFS, STORY } from "./copy.js";
import { summary } from "./model.js";

const bytesLeft = (parts, known) => parts.reduce((sum, p, id) => sum + (known.has(id) ? 0 : p.bytes), 0);
const stepsLeft = (parts, known) => parts.reduce((sum, p, id) => sum + (known.has(id) ? 0 : p.checks), 0);

const button = (label, action) => ({ label, action });
const again = { label: STORY.result.again, action: "again" };
const back = { label: STORY.back, action: "back" };

function unfinished({ failure }, saved) {
  const why = !failure ? STORY.unfinished.other
    : failure.stage === "download" ? STORY.unfinished.download
    : failure.stage === "join" ? STORY.unfinished.join : STORY.unfinished.check(failure.id);
  return saved ? `${why} ${STORY.unfinished.saved}` : why;
}

function ending(input) {
  const { shown, saved, proof, claim } = input;
  const { result } = shown;
  if (result.proof === "refused") return { moment: "refused", title: STORY.refused.title, text: STORY.refused.text(shown.failure.ids), button: button(STORY.refused.button, "details") };
  if (result.proof === "unavailable") return { moment: "unavailable", title: STORY.unfinished.title, text: unfinished(shown, saved), button: button(STORY.unfinished.button, "retry") };
  if (result.proof === "stopped") return { moment: "paused", title: STORY.paused.title, text: saved ? STORY.paused.text : "", button: button(STORY.paused.button, "continue") };
  if (result.proof === "other") return { moment: "other", title: STORY.other.title, text: STORY.other.text, button: button(STORY.other.button, "difference") };
  return {
    moment: "result", title: claim.invented ? STORY.result.invented : STORY.result.title, text: claim.result, own: claim.invented ? "" : STORY.result.own,
    button: claim.chain ? button(STORY.result.button, "solana") : proof === "example" ? button(back.label, back.action) : undefined, link: again,
  };
}

function solana({ chain, compared }) {
  const { result, chain: facts } = chain ?? {};
  const base = { moment: "solana", title: STORY.solana.title, text: STORY.solana.text };
  // The answer is in and the picture is still catching up: nothing is worded as running, and there is nothing to pause.
  if (!result && compared) return { ...base, text: STORY.solana.found };
  if (!result) return { ...base, button: button(STORY.solana.button, "pause") };
  if (result.chain === "same") return { ...base, verdict: "same", title: STORY.solana.same, text: facts.authority === null ? STORY.solana.nobody : STORY.solana.somebody, small: STORY.solana.files, link: again };
  if (result.chain === "different") return { ...base, verdict: "different", title: STORY.solana.different, text: STORY.solana.notOurs, link: again };
  if (result.chain === "stopped") return { ...base, verdict: "stopped", title: STORY.paused.title, text: STORY.paused.text, button: button(STORY.paused.button, "solana"), link: again };
  return { ...base, verdict: "unavailable", title: STORY.solana.silent, text: STORY.solana.later, button: button(STORY.solana.retry, "solana"), link: again };
}

/**
 * `input`: `{ step, proof, parts, known, saved, truth, shown, replay, chain, compared, checker, names }`.
 * `step` is what the visitor last chose: arrival, rule, run or solana.
 */
export function scene(input) {
  const { step, proof, parts, known, shown, truth, replay, checker = 0, names = [] } = input;
  const claim = PROOFS[proof];
  // What the button names is what a check really loads: the pages still missing and the checker, if it came over the network.
  const pages = bytesLeft(parts, known), toCheck = pages + checker;
  const check = button(STORY.rule.button(toCheck), "check");
  if (step === "arrival") return { moment: "arrival", title: STORY.arrival.title, text: STORY.arrival.text, button: claim.rule ? button(STORY.arrival.button, "show") : check };
  if (step === "rule") return { moment: "rule", title: STORY.rule.title, text: STORY.rule.text, small: pages ? STORY.rule.small : toCheck ? STORY.rule.saved : `${STORY.rule.saved} ${STORY.rule.nothing}`, button: check };
  if (step === "solana") return solana(input);
  if (shown.result) return ending({ ...input, claim });

  const { settled } = summary(shown);
  const n = shown.parts.length || parts.length;
  const status = shown.parts.length > 1 ? STORY.checking.status(settled, n) : "";
  // One line on what is being looked at right now: the page's own sentence, or page numbers where pages have no names.
  const busy = shown.parts.filter((p) => p.state === "checking");
  const named = busy.find((p) => names[p.id]);
  const now = named ? STORY.checking.now(names[named.id].name, names[named.id].line) : "";
  // A replay shows what has already happened, so nothing in it is worded as running.
  if (replay) return { moment: "replay", title: STORY.replay.title(truth.t), text: STORY.replay.text, small: now, button: button(STORY.replay.button, "skip") };
  const pause = button(STORY.checking.button, "pause");
  if (shown.phase === "joining") return { moment: "joining", title: STORY.joining.title(n), text: STORY.joining.text(n), status, button: pause };
  const steps = stepsLeft(parts, known);
  const text = !steps ? "" : settled ? STORY.checking.text(n) : STORY.checking.why(n, shown.workers);
  return { moment: "checking", title: steps ? STORY.checking.title(steps) : STORY.checking.earlier, text, small: now || (busy.length && steps && n > 1 ? STORY.checking.nowPages(busy.map((p) => p.id)) : ""), status, button: pause };
}

/** The sentence a screen reader gets as soon as something has really happened. */
export const spoken = ({ title, text, own, small }) => [title, text, own, small].filter(Boolean).map((s) => (/[.?!]$/.test(s) ? s : `${s}.`)).join(" ");
