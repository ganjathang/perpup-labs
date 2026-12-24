import { CLAIMS } from "./claims.js";
import { node } from "./dom.js";
import { drawMath } from "./math.js";
import { apply, initial, summary, SETTLED } from "./model.js";
import { createPacer } from "./pace.js";
import { openDemo, openLive } from "./source.js";
import { createStage } from "./stage.js";
import { scene, spoken } from "./story.js";
import { ASKS, CHAIN_ONLY, END, MATH, MODES, PROOFS, SCENARIOS, STORY, TEN, madeUp } from "./copy.js";

const DOUBLE_PRESS_MS = 350, QUIET_MS = 1600, REPLAY_FROM_MS = 300;
const MEET_MS = 900; // the twin has slid into register and the frame has closed
const APART_MS = 700, FILLED_MS = 850; // the slab and its twin stand apart before the first slice shows; the last slice is seen before they meet
const $ = (selector) => document.querySelector(selector);
const main = $("main"), button = $(".act .btn"), quiet = $(".act .quiet"), form = $(".demo form"), live = $("[role=status]");
const title = $("#title"), say$ = $(".say");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const stage = createStage($(".stage"));
const query = new URLSearchParams(location.search);
const mode = "live"; // no recordings are published with this copy, so the demo cannot be chosen
/* A recording says so wherever a result can be read or heard. */
const { mark, long } = MODES[mode];
const marked = (text) => (mark ? `${mark}. ${text}` : text);
const setText = (el, text = "") => { if (el.textContent !== text) el.textContent = text; el.hidden = !text; };

/* One polite live region: turning points only, and the result always comes through. */
const speech = { last: 0, timer: 0 };
function say(text, urgent = false) {
  clearTimeout(speech.timer);
  speech.timer = setTimeout(() => { speech.last = performance.now(); live.textContent = marked(text); }, urgent ? 120 : Math.max(0, speech.last + QUIET_MS - performance.now()));
}

/* `view` is the one claim that is on screen. It never changes, a new picture gets a new one, and whatever was
   asked for an earlier one (events, storage) is compared with it and dropped. */
let source, view, choice, step, truth, shown, chain, player, pacer, known, saved, replay, revealed, reveal, parked = false, pressable = 0, turns = 0, last = {};
const checkedHere = { rule: false, file: false, key: false };

const current = () => scene({ step, proof: view.choice.proof, parts: view.parts, known: view.before, saved, truth, shown, replay, checker: source.checker(), names: view.names, chain: revealed ? chain : undefined, compared: Boolean(chain.result) });

function render() {
  const now = current();
  const before = last;
  last = now;
  main.dataset.moment = now.moment;
  main.dataset.phase = ["arrival", "rule"].includes(step) ? "idle" : (step === "run" ? shown.result : revealed) ? "done" : "running";
  setText(title, now.title);
  setText($(".lead"), now.text);
  setText($(".own"), now.own);
  setText($(".small"), now.small);
  setText($(".count"), now.status);
  if (before.moment !== now.moment || before.title !== now.title) say$.animate(still.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 240, easing: "cubic-bezier(.23, 1, .32, 1)" });

  const focused = document.activeElement === button;
  if (now.button?.label !== before.button?.label) pressable = performance.now() + DOUBLE_PRESS_MS;
  button.hidden = !now.button;
  if (now.button) { setText(button, now.button.label); button.dataset.action = now.button.action; }
  button.classList.toggle("main", !["pause", "skip"].includes(now.button?.action));
  quiet.hidden = !now.link;
  if (now.link) { setText(quiet, now.link.label); quiet.dataset.action = now.link.action; }
  // Focus follows the control: to the quiet link when the button goes, to the headline while there is neither, and back.
  if ((focused || parked) && !now.button && now.link) quiet.focus();
  else if (parked && now.button) button.focus();
  else if (focused && !now.button) title.focus({ preventScroll: true });
  parked = (focused || parked) && !now.button && !now.link;

  const proved = step === "solana" || (step === "run" && shown.result?.proof === "proved");
  $(".end").hidden = !(proved && PROOFS[view.choice.proof].rule);
  stage.label(marked(picture(now)));
}

function picture({ moment, title: heading }) {
  const n = view.parts.length, { pictures } = STORY;
  if (moment === "arrival") return pictures.arrival(n);
  if (moment === "rule") return pictures.rule;
  if (moment === "solana") return `${pictures.solana} ${heading}`;
  if (moment === "result") return `${pictures.result(n)} ${heading}`;
  return `${heading} ${pictures.run(summary(shown).settled, n)}`;
}

/* The question list: only what was really checked in this browser says so. */
function drawAsks() {
  $(".asks ul")?.replaceChildren(...ASKS.list.map(({ key, ask, note }) => {
    const state = !key ? "progress" : mode === "demo" ? "recording" : checkedHere[key] ? "checked" : "ready";
    const li = node("li", "", node("b", "", ask), node("span", "state", ASKS.states[state]), note && node("p", "", note));
    li.dataset.state = state;
    return li;
  }));
}

function drawBehind() {
  if (!$(".math").open) return;
  const rule = CLAIMS[view.choice.proof]?.chain;
  const actions = [
    [MATH.forget, "", forget],
    view.choice.proof === "example" && [STORY.back, "", () => pick("rule")],
  ].filter(Boolean);
  drawMath($(".math .in"), { state: truth, chain, view: { ...view, address: rule?.address, sha256: rule?.published.sha256 }, actions, link: MODES[mode] });
}

function openMath(part) {
  const fold = $(".math");
  fold.open = true;
  drawBehind();
  const target = fold.querySelector(`[data-part="${part}"]`);
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: "start" });
}

/** Ends what is under way for the picture on screen. */
function abandon() {
  turns += 1;
  player?.cancel();
  pacer?.cancel();
  player = pacer = undefined;
  clearTimeout(speech.timer);
  clearTimeout(reveal);
  live.textContent = "";
}

/* The end of the run is the start: the whole block, at rest. */
function reset() {
  abandon();
  const shape = source.shape(choice);
  const held = CLAIMS[choice.proof]?.pages ?? {};
  view = { choice: Object.freeze({ ...choice }), facts: PROOFS[choice.proof], parts: shape.parts, names: shape.parts.map((part) => held[part.sha256]), theorem: shape.theorem ?? PROOFS[choice.proof].target, before: new Set() };
  [step, truth, shown, chain, known, saved, replay, revealed, last] = ["arrival", initial(), initial(), initial(), new Set(), 0, false, false, {}];
  setText($(".kicker"), mark ? `${mark} · ${view.facts.kicker}` : view.facts.kicker);
  stage.rest(view.parts, { mark, names: view.names.map((page) => page?.name) });
  render();
  drawBehind();
}

/** Takes over what the form says. The picture changes at once. What storage knows is added when it answers. */
async function choose() {
  read();
  reset();
  const mine = view;
  const earlier = await source.known(mine.choice);
  if (view !== mine) return;
  for (const id of earlier) { known.add(id); mine.before.add(id); }
  render();
}

function start() {
  const again = ["unavailable", "paused"].includes(last.moment);
  abandon();
  const mine = view;
  mine.before = new Set(known);
  [step, truth, shown, chain, replay, revealed, saved] = ["run", initial(), initial(), initial(), false, false, 0];
  stage.begin();
  pacer = createPacer((event) => { if (view === mine) deliver(event); });
  const queue = pacer;
  let quarter = 0;
  render();
  player = source.start({ ...mine.choice, scenario: again ? "normal" : mine.choice.scenario }, known, (event) => {
    if (view !== mine || pacer !== queue) return;
    apply(truth, event);
    if (SETTLED.has(truth.parts[event.id]?.state)) known.add(event.id);
    if (event.type === "failed" || event.type === "stopped") pacer.flush();
    pacer.push(event);
    if (event.type === "planned") say(STORY.started(truth.parts.length), true);
    if (event.type === "checked") {
      const next = Math.floor((summary(truth).settled / truth.parts.length) * 4);
      if (next > quarter && next < 4) { quarter = next; say(STORY.progress(summary(truth).settled, truth.parts.length)); }
    }
    if (event.type === "result") finished(mine);
  });
}

/* The real result: said at once, even while the block is still catching up. */
async function finished(mine) {
  const run = pacer;
  // Pages still to be shown: a replay. Otherwise the block has kept up, and what has finished is not held back.
  const behind = summary(shown).settled < truth.parts.length && run.remaining() > REPLAY_FROM_MS;
  if (truth.result.proof === "proved" && behind) { replay = true; render(); }
  else run.flush();
  const count = await source.saved(mine.choice, summary(truth).settled).catch(() => 0);
  if (view !== mine || pacer !== run) return;
  saved = count;
  say(spoken(scene({ step: "run", proof: mine.choice.proof, parts: mine.parts, known: mine.before, saved, truth, shown: truth, replay: false })), true);
  render();
  drawBehind();
}

function deliver(event) {
  apply(shown, event);
  stage.update(shown, event);
  if (event.type === "result") {
    replay = false;
    stage.finish(shown.result);
    if (shown.result.proof === "proved" && view.facts.rule) { checkedHere.rule = true; drawAsks(); }
  }
  render();
}

function compare() {
  abandon();
  const mine = view;
  [step, chain, revealed] = ["solana", initial(), false];
  stage.solana(chain);
  render();
  say(spoken(last), true);
  const turn = ++turns;
  // The picture follows at a pace that can be read; the answer itself is said at once.
  let due = performance.now() + (still.matches ? 0 : APART_MS);
  const picture = (event, then) => {
    due = Math.max(due, performance.now()) + (event.type === "result" && !still.matches ? FILLED_MS : 0);
    setTimeout(() => { if (view === mine && turn === turns) { stage.solana(chain, event); then?.(); } }, due - performance.now());
  };
  player = source.compare(mine.choice, (event) => {
    if (view !== mine || turn !== turns) return;
    apply(chain, event);
    if (event.type !== "result") return picture(event);
    const { result } = chain;
    if (mine.facts.rule) {
      checkedHere.file ||= ["same", "different"].includes(result.chain);
      checkedHere.key ||= Boolean(chain.chain.keyKnown);
      drawAsks();
    }
    say(spoken(scene({ step: "solana", proof: mine.choice.proof, parts: mine.parts, known: mine.before, saved, truth, shown, chain })), true);
    render();
    const show = () => { revealed = true; render(); drawBehind(); };
    picture(event, () => { if (still.matches || result.chain !== "same") show(); else reveal = setTimeout(show, MEET_MS); });
  });
}

async function forget() {
  const mine = view;
  await source.forget(mine.choice.proof);
  if (view !== mine) return;
  if (mine.choice.scenario === "again") { form.elements.scenario.value = "normal"; read(); }
  reset();
  say(MATH.forgotten);
  $(".math summary").focus();
}

async function runAgain() {
  const mine = view;
  await source.forget(mine.choice.proof);
  if (view !== mine) return;
  known.clear();
  start();
}

async function pick(proof, then) {
  form.elements.proof.value = proof;
  const chosen = choose();
  $(".math").open = false;
  scrollTo(0, 0);
  title.focus({ preventScroll: true });
  const mine = view;
  await chosen;
  if (then && view === mine) start();
}

const ACTIONS = {
  show: () => { step = "rule"; stage.rule(); render(); say(spoken(last), true); },
  check: start, retry: start, continue: start,
  pause: () => (step === "run" && truth.result ? pacer.flush() : player?.stop()),
  skip: () => pacer.flush(),
  solana: compare,
  again: runAgain,
  back: () => pick("rule"),
  details: () => openMath("run"),
  difference: () => openMath("statement"),
};
const press = (el) => el.addEventListener("click", () => { if (performance.now() >= pressable || el === quiet) ACTIONS[el.dataset.action]?.(); });
press(button);
press(quiet);

function read() {
  const { proof, scenario, timing, speed } = form.elements;
  const example = proof.value === "example" || proof.value === "sum";
  for (const option of scenario.options) option.disabled = example && CHAIN_ONLY.has(option.value);
  if (scenario.selectedOptions[0]?.disabled) scenario.value = "normal";
  timing.disabled = proof.value !== "rule";
  choice = { proof: proof.value, scenario: scenario.value, timing: timing.value, speed: Number(speed.value), pages: Number(query.get("pages")) || undefined };
  $(".demo-now").textContent = mode === "demo" ? `${PROOFS[choice.proof].name}. ${SCENARIOS[choice.scenario]}.` : "";
  $(".demo-made").textContent = mode === "demo" ? madeUp(choice) : "";
}

/* The last entry closes the page: its sentences stand on their own lines, the first ones at display size. */
const sentences = (text) => text.split(/(?<=\.)\s+/);
// The board is the list of questions now; an older list beside it would say things that are no longer true.
$(".asks").remove();
const back_ = document.querySelector(".guided-back");
back_.textContent = TEN.guidedBack;
back_.hidden = false;
$(".end").replaceChildren(...END.map(([heading, text], i) => (i < END.length - 1 ? node("div", "", node("h2", "", heading), node("p", "", text))
  : node("div", "ahead", node("h2", "", heading), ...sentences(text).map((line, at, all) => node("p", at < all.length - 1 ? "big" : "then", line))))), ...(long ? [node("p", "recording", long)] : []));
$(".math summary").textContent = MATH.title;
$(".math").addEventListener("toggle", drawBehind);
$(".demo").hidden = mode === "live";
$(".demo-mode").textContent = MODES.demo.bar;
$(".demo-note").textContent = MODES.demo.note;
drawAsks();

button.hidden = true;
setText($(".lead"), STORY.loading);
source = await (mode === "demo" ? openDemo() : openLive()).catch((error) => {
  setText(title, STORY.broken.title);
  setText($(".lead"), STORY.broken.text);
  main.dataset.moment = "broken";
  say(`${STORY.broken.title} ${STORY.broken.text}`, true);
  throw error;
});

const options = (select, entries) => select.append(...entries.map(([value, text]) => new Option(text, value)));
options(form.elements.proof, source.names.map((name) => [name, PROOFS[name].name]));
options(form.elements.scenario, Object.entries(SCENARIOS));
if (source.names.includes("rule")) form.elements.proof.value = "rule";
for (const [name, value] of query) {
  const field = form.elements.namedItem(name);
  if (field && [...field.options].some((o) => o.value === value)) field.value = value;
}
form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("change", choose);
await choose();
document.documentElement.dataset.ready = "";
