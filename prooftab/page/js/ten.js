// The ten questions: a board of tiles, and for each one a picture, the check and its answer. This file moves
// the screen. It decides no outcome: js/model.js does, and js/ten-story.js says what is read.
import { drawPrograms } from "./programs.js";
import { BY_NAME, QUESTIONS, questionOf } from "./questions.js";
import { nextUnchecked, recordValid, sizeText, statements, takesPress, tile } from "./board.js";
import { DOWNLOADS, PAGE, PIECE_INFO, PLAIN, TEN, megabytes, fileSize } from "./copy.js";
import { icon, node } from "./dom.js";
import { drawDownloads, forgetDrawn, mainRows, pieceRows, programRows } from "./downloads.js";
import { apply, initial, summary, SETTLED } from "./model.js";
import { createPacer } from "./pace.js";
import { group, missingBytes, tag, view as groupView } from "./pieces.js";
import { createStage } from "./stage.js";
import { isRule, nameOf, pieceInfo } from "./piece-info.js";
import { createStore } from "./store.js";
import { drawMath } from "./ten-math.js";
import { openTen } from "./ten-source.js";
import { initReading } from "./reading-view.js";
import { scene, spoken } from "./ten-story.js";
import { clipOf, tiles } from "./tiles.js";
import { initPlain } from "./plain.js";
import { createWatch, HEAVY_LIMIT_MS, LIMIT_MS } from "./watch.js";

const DOUBLE_PRESS_MS = 350, REPLAY_FROM_MS = 300, FAST_MS = 2000, PROGRESS_GAP_MS = 2000, OPEN_MS = 420, CHECKER_BYTES = 931_000;
const EASE = "cubic-bezier(.23, 1, .32, 1)";

const $ = (selector) => document.querySelector(selector);
const main = $("main"), boardView = $(".board-view"), q = $(".q"), ends = $(".ends");
const button = q.querySelector(".act .btn"), quiet = q.querySelector(".act .quiet"), second = q.querySelector(".second");
const title = $("#title"), live = $("[role=status]"), alarm = $("[role=alert]"), math = q.querySelector(".math"), loads = q.querySelector(".loads"), got = q.querySelector(".fetched");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const answers = $(".pa"), home = $(".home"), answersLink = $(".pa-top"), fromAnswer = q.querySelector(".q-from");
const opening = $(".opening"), reading = $(".reading"), rely = $(".rely"), slab = opening.querySelector(".promises");
const side = matchMedia("(min-width: 1100px) and (min-height: 600px)"); // the field and the board stand side by side
const wide = matchMedia("(min-width: 900px) and (min-height: 600px)");
const narrow = matchMedia("(max-width: 600px)");
const ROWS_BELOW_PX = 520; // a slab this narrow gives every piece a row of its own, so that its name is read
narrow.addEventListener("change", () => { if (current && got.open && !got.hidden) paintDownloads(); });
const store = createStore((() => { try { return localStorage; } catch { return undefined; } })() ?? { getItem: () => null, setItem() {}, removeItem() {} });
const stage = createStage(q.querySelector(".stage"), { earlier: PIECE_INFO.tick(TEN.earlier), checked: (n) => PIECE_INFO.tick(PAGE.checked(n)), rowsBelow: ROWS_BELOW_PX });
const setText = (el, text = "") => { if (el.textContent !== text) el.textContent = text ?? ""; el.hidden = !text; };

const supported = typeof WebAssembly === "object" && typeof Worker === "function" && typeof DecompressionStream === "function" && Boolean(globalThis.crypto?.subtle);
const phone = (matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 700) || (navigator.deviceMemory !== undefined && navigator.deviceMemory <= 4);

/* What the browser knows about each question: the proof, the pieces it keeps and the limits from the build. */
const proofs = new Map(), details = new Map(), theorems = [];
let source = { checker: () => 0 }, checkerSpent = false, pressable = 0, pressedAt = -Infinity;
/** The question on screen. A new screen gets a new object, so whatever was asked for an earlier one is dropped. */
let current;
let tileCells = [];

const checker = () => ({ total: source.checker() || CHECKER_BYTES, cost: checkerSpent ? 0 : source.checker() });
const proofOf = (id) => proofs.get(id);
const claimOf = (id) => proofOf(id)?.claim;
const record = (id) => {
  const found = store.saved(id), proof = proofOf(id);
  return found && recordValid(found, claimOf(id), proof) ? found : undefined;
};
const checked = () => new Set(QUESTIONS.filter((x) => record(x.id)).map((x) => x.id));

/* One polite live region and one alert. */
const say = (text) => { live.textContent = ""; live.textContent = text; };
const shout = (text) => { if (alarm.textContent !== text) alarm.textContent = text; };

async function refresh(id) {
  const proof = proofOf(id);
  if (proof?.status !== "ready") return;
  const known = new Set(await proof.remembered().catch(() => []));
  Object.assign(proof, { known, missing: missingBytes(proof.parts, known, checker().cost) });
}
async function refreshAll() {
  await Promise.all(QUESTIONS.map((x) => refresh(x.id)));
  drawBoard();
  if (current?.step === "picture") draw();
}

/* ---------- the board ---------- */
const list = boardView.querySelector("ol"), board = boardView.querySelector(".board"), boardKeys = board.querySelector(".keys");

function buildBoard() {
  list.replaceChildren(...QUESTIONS.map((question) => {
    const b = node("button", "tile", node("span", "face"), node("span", "level"), node("span", "n", String(question.id)), node("span", "ask", question.ask), node("span", "state"));
    b.type = "button";
    b.dataset.id = String(question.id);
    b.addEventListener("click", () => open(question.id, { from: b, push: true }));
    return node("li", "", b);
  }));
}

function placeBoard() {
  const width = board.clientWidth;
  if (!width) return;
  const plan = tiles(width, wide.matches);
  board.style.height = `${plan.height}px`;
  tileCells = [...list.children].map((li, i) => {
    const at = plan.cells[i], b = li.firstChild;
    Object.assign(li.style, { left: `${at.x}px`, top: `${at.y}px`, width: `${at.w}px`, height: `${at.h}px` });
    b.style.setProperty("--right", `${at.right === null ? 0 : plan.tab}px`);
    b.style.setProperty("--down", `${at.down.length ? plan.tab : 0}px`);
    b.querySelector(".face").style.clipPath = b.querySelector(".level").style.clipPath = clipOf(at, plan);
    li.classList.toggle("large", i < 3);
    return at;
  });
  boardKeys.replaceChildren(...plan.keys.map(({ way, x, y }) => {
    const long = `${plan.half * 2}px`, short = `${plan.tab + 1}px`, key = node("i", "");
    Object.assign(key.style, way === "across" ? { left: `${x - 1}px`, top: `${y - plan.half}px`, width: short, height: long } : { left: `${x - plan.half}px`, top: `${y - 1}px`, width: long, height: short });
    return key;
  }));
}
// Placed in the next frame: placing changes sizes, which must not happen while the observer delivers.
new ResizeObserver(() => requestAnimationFrame(placeBoard)).observe(board);

function drawBoard() {
  const done = checked();
  for (const li of list.children) {
    const b = li.firstChild, question = questionOf(Number(b.dataset.id));
    const now = tile(question, { proof: proofOf(question.id), checked: done.has(question.id), started: store.started(question.id), phone, supported });
    b.dataset.kind = now.kind;
    b.style.setProperty("--share", now.share);
    b.querySelector(".state").textContent = now.line;
    b.setAttribute("aria-label", now.aria);
  }
  const all = done.size === QUESTIONS.length;
  setText(boardView.querySelector("#board-title"), all ? TEN.all.title : TEN.board.title);
  setText(boardView.querySelector(".lead"), all ? TEN.all.text : TEN.board.text);
  setText(boardView.querySelector(".count"), !all && done.size ? TEN.board.count(done.size) : "");
  setText(boardView.querySelector(".all-kicker"), all ? TEN.kicker : "");
  boardView.querySelector(".all-act").hidden = !all;
  board.toggleAttribute("data-closed", all);
  if (all && !boardView.hidden && !store.allShown()) {
    store.showedAll();
    board.dataset.closing = "";
    say(TEN.say.all);
  }
}

/* ---------- one question ---------- */
const fieldOf = (name, { lead, big, tail, phrase, figures }) => node("div", name,
  lead && node("p", "lead-in", lead),
  big && node("p", "amount", node("b", "", big), tail && node("span", tail.length > 14 ? "tail long" : "tail", tail)),
  phrase && node("p", "phrase", phrase),
  figures && node("ul", "figures", ...figures.map(([label, value]) => node("li", "", node("b", "", value), node("span", "", label)))));

function picture(question) {
  const takes = fieldOf("takes", question.top), gets = fieldOf("gets", question.bottom);
  takes.prepend(node("p", "example", TEN.example));
  return node("div", "gate", takes, node("div", "arrive", gets), icon("down", "flow"));
}

/** Names read from the statements of each piece, by its hash. */
const namesOf = (proof) => proof.parts.map((part) => nameOf(part.sha256));

/** A whole rule checked in an earlier question is one solid piece named after that question. */
function ruleOf(proof) {
  const rules = QUESTIONS.filter((x) => x.rule && x.id !== current.question.id && current.question.needs.includes(x.needs[0]) && record(x.id));
  const everywhere = proofs.size ? [...proofs.values()].filter((p) => p.status === "ready").map((p) => new Set(p.parts.map((part) => part.sha256))) : [];
  return (id) => {
    const hash = proof.parts[id].sha256;
    // Pieces that every proof has are basic ground, not the rule.
    if (everywhere.every((set) => set.has(hash))) return undefined;
    const found = rules.find((x) => proofOf(x.id).parts.some((part) => part.sha256 === hash));
    return found && `${found.rule} · checked in question ${found.id}`;
  };
}

function cut(proof, earlier) {
  return group(proof.parts, { names: namesOf(proof), solo: (id) => isRule(proof.parts[id].sha256), earlier, ruleOf: ruleOf(proof) });
}

/** The slab of the question, at rest, from the pieces and what is kept of them. */
function rest() {
  const proof = proofOf(current.id);
  const ready = proof?.status === "ready";
  current.earlier = new Set(ready ? proof.known : []);
  current.groups = ready ? cut(proof, current.earlier) : [{ ids: [0], bytes: 1, checks: 0 }];
  const parts = current.groups.map((g) => ({ bytes: g.bytes, checks: g.checks, sha256: "" }));
  const all = ready ? proof.parts.reduce((n, p) => n + p.checks, 0) : 0;
  stage.rest(parts, { tags: current.groups.map((g) => (ready ? tag(g) : { number: "" })), picture: picture(current.question), hallmark: ready ? TEN.hallmark(proof.parts.length, all) : "" });
  $(".stage").toggleAttribute("data-empty", !ready);
  keyboard();
}

/** A question checked on an earlier visit, or just now and reopened: the solid slab at once, without movement. */
function solid() {
  const proof = proofOf(current.id);
  stage.begin();
  const parts = current.groups.map((g, id) => ({ id, bytes: g.bytes, checks: g.checks, state: "remembered" }));
  stage.update({ parts, failure: null }, { type: "planned" });
  stage.update({ parts, failure: null }, { type: "joined" });
  stage.finish({ proof: "proved" });
}

function newRun() {
  return { truth: initial(), shown: initial(), again: false, replay: false, doneIn: undefined, player: undefined, pacer: undefined, watch: undefined, spokenAt: 0, groupsDone: new Set() };
}

function abandon() {
  if (!current) return;
  current.player?.cancel();
  current.pacer?.cancel();
  current.watch?.stop();
  if (current.step === "run" && !current.shown.result) store.end();
}

function input() {
  const { question, step, truth, shown, replay, id } = current, proof = proofOf(id);
  const done = checked();
  const next = nextUnchecked(id, (other) => proofOf(other)?.status === "ready", done);
  return {
    question, proof, step, truth, shown, replay, doneIn: current.doneIn, checker: checker(), phone, supported, lost: current.lost, tryHere: current.tryHere, fresh: current.fresh, again: current.again, pressed: current.pressed,
    known: proof?.known ?? new Set(), groups: current.groups.length, saved: step === "picture" ? record(id) : undefined, online: navigator.onLine,
    workers: current.workers ?? claimOf(id)?.workers ?? Math.min(4, navigator.hardwareConcurrency || 4),
    next: next && { ask: next.ask, size: sizeText(missingBytes(proofOf(next.id).parts, proofOf(next.id).known ?? new Set(), checker().cost)), id: next.id },
    last: done.size === QUESTIONS.length,
  };
}

let last = {};
function draw() {
  if (!current) return;
  const given = input(), now = scene(given), before = last;
  last = now;
  current.next = given.next;
  main.dataset.moment = now.moment;
  main.dataset.phase = current.step === "run" ? (current.shown.result ? "done" : "running") : "idle";
  setText(title, now.title);
  for (const [selector, text] of [[".say .lead", now.text], [".own", now.own], [".say .small", now.small], [".say .count", now.status], [".hall", now.date]]) setText(q.querySelector(selector), text);
  const limit = q.querySelector(".limit");
  limit.hidden = !now.open;
  setText(limit.querySelector("h2"), now.open ? TEN.result.open : "");
  setText(limit.querySelector("p"), now.open);
  q.querySelector(".solana").hidden = !now.open;
  math.hidden = given.proof?.status !== "ready";
  if (before.moment !== now.moment || before.title !== now.title) q.querySelector(".say").animate(still.matches ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: still.matches ? 150 : 240, easing: EASE });

  const focused = document.activeElement === button;
  if (now.button?.action !== before.button?.action) pressable = performance.now() + DOUBLE_PRESS_MS;
  button.hidden = !now.button;
  if (now.button) { setText(button, now.button.label); button.dataset.action = now.button.action; }
  button.classList.toggle("main", !["pause", "skip"].includes(now.button?.action));
  setText(second, now.second || sourceLine(given));
  quiet.hidden = !now.link;
  if (now.link) { setText(quiet, now.link.label); quiet.dataset.action = now.link.action; }
  // Focus follows the control. After a result it stays on the headline.
  const held = focused || current.parked;
  if (held && (!now.button || now.moment === "result")) title.focus({ preventScroll: true });
  else if (current.parked && now.button) button.focus({ preventScroll: true });
  current.parked = held && !now.button;
  shout(now.alert ? spoken(now) : "");
  label(given);
  drawLoads(given);
  current.given = given;
  drawGot(given);
  if (math.open) paintMath();
}

/** The slab says its true state in words. */
function label({ proof, step }) {
  const stageEl = $(".stage");
  if (proof?.status !== "ready") return stageEl.setAttribute("aria-label", current.question.spoken);
  const n = proof.parts.length, early = current.earlier.size;
  if (step === "picture" && record(current.id)) return stageEl.setAttribute("aria-label", `${n} ${n === 1 ? "piece" : "pieces"}, checked earlier.`);
  const now = step === "run" ? summary(current.shown).settled - early : record(current.id) ? n - early : 0;
  const state = `${n} ${n === 1 ? "piece" : "pieces"}, ${early} already checked from an earlier question, ${Math.max(0, now) || "none"} checked now.`;
  stageEl.setAttribute("aria-label", step === "picture" && !record(current.id) ? `${current.question.spoken} ${state}` : state);
}

function drawLoads({ proof, step }) {
  const show = step === "picture" && proof?.status === "ready" && !record(current.id) && supported;
  loads.hidden = !show;
  if (!show) return;
  const { cost, total } = checker();
  const bytes = proof.parts.reduce((n, p) => n + p.bytes, 0);
  loads.querySelector("summary").textContent = TEN.loads.title;
  loads.querySelector("ul").replaceChildren(node("li", "", TEN.loads.checker(`${megabytes(total)} MB`, cost === 0)), node("li", "", TEN.loads.pieces(proof.parts.length, `${megabytes(bytes)} MB`, proof.known.size)));
}

/* What was downloaded: from the start of a check on. */
const kitAddress = new URL("../kit/", import.meta.url).href;
function paintDownloads() {
  const proof = proofOf(current.id);
  const files = [...mainRows(proof.got.main, Boolean(proof.claim.parts)), ...pieceRows(proof.files, proof.got.pieces, proof.claim.parts, current.truth),
    ...programRows(performance.getEntriesByType("resource"), kitAddress, cameFrom)];
  drawDownloads(got.querySelector(".rows"), { files, complete: true, compact: narrow.matches });
}
function drawGot({ proof, step }) {
  got.hidden = !(step === "run" && proof?.status === "ready");
  if (!got.hidden && got.open) paintDownloads();
}
got.addEventListener("toggle", () => got.open && paintDownloads());

const busy = (truth) => truth.parts.some((p) => p.waiting);

/** The line under the button while a check runs: how much, from where, or that nothing has to come. */
function sourceLine({ proof, step, truth }) {
  if (step !== "run" || proof?.status !== "ready" || truth.result || !truth.parts.length) return "";
  if (busy(truth)) return DOWNLOADS.line.busy;
  const fresh = proof.files.map((_, id) => id).filter((id) => truth.parts[id] && truth.parts[id].state !== "remembered");
  if (!fresh.length) return DOWNLOADS.line.kept;
  const size = fileSize(fresh.reduce((n, id) => n + proof.files[id].bytes, 0));
  const arrived = fresh.map((id) => proof.got.pieces.get(id)).filter((e) => e?.digest === "same");
  if (arrived.length === fresh.length && arrived.every((e) => e.from === "cache")) return DOWNLOADS.line.cache(size);
  const host = new URL(arrived[0]?.url ?? proof.files[fresh[0]].url).host;
  return DOWNLOADS.line[arrived.length === fresh.length ? "loaded" : "loading"](size, host);
}

function paintMath() {
  drawMath(math.querySelector(".in"), {
    question: current.question, claim: claimOf(current.id), state: current.truth, parts: proofOf(current.id)?.parts ?? [], details: details.get(current.question.readme), theorems,
  }, forget);
}
function openMath(key) {
  math.open = true;
  paintMath();
  const target = math.querySelector(`[data-part="${key}"]`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "start" });
}
math.addEventListener("toggle", () => math.open && paintMath());

/* The pieces are one tab stop; the arrow keys move between them. A tap, a click, Enter or a pointer over one
   opens what it holds: its line and the first of its statements. */
const info = q.querySelector(".tip");
let shownPiece;

function closeInfo() {
  info.hidden = true;
  shownPiece?.setAttribute("aria-expanded", "false");
  shownPiece = undefined;
}

function openInfo(el, i) {
  if ($(".stage").dataset.view !== "run" || $(".stage").hasAttribute("data-empty")) return;
  if (shownPiece === el) return;
  closeInfo();
  const proof = proofOf(current.id), members = current.groups[i].ids.map((id) => proof.parts[id].sha256);
  const { name, line, first } = pieceInfo(members, el.querySelector(".name")?.textContent, (n) => questionOf(n).promise);
  info.replaceChildren(node("b", "", name), node("p", "", line), ...(first.length ? [node("p", "first", PIECE_INFO.first), node("ul", "", ...first.map((x) => node("li", "", node("code", "", x))))] : []));
  // It never covers the piece it speaks about.
  info.toggleAttribute("data-below", el.offsetTop + el.offsetHeight / 2 < el.offsetParent.clientHeight / 2);
  info.hidden = false;
  shownPiece = el;
  el.setAttribute("aria-expanded", "true");
}

document.addEventListener("pointerdown", (e) => { if (shownPiece && !e.target.closest(".cell, .tip")) closeInfo(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeInfo(); });

function keyboard() {
  const cells = stage.cells();
  const label = (el) => `${el.querySelector(".name")?.textContent ?? `Piece ${el.querySelector("em")?.textContent}`}: ${el.querySelector(".status").textContent}`;
  closeInfo();
  cells.forEach((el, i) => {
    el.tabIndex = i === 0 ? 0 : -1;
    el.setAttribute("role", "button");
    el.setAttribute("aria-expanded", "false");
    el.setAttribute("aria-controls", info.id);
    el.addEventListener("focus", () => el.setAttribute("aria-label", label(el)));
    el.addEventListener("click", () => openInfo(el, i));
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") openInfo(el, i); });
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && document.activeElement !== el) closeInfo(); });
    el.addEventListener("blur", () => { if (!info.matches(":hover")) closeInfo(); });
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (shownPiece === el) closeInfo();
        else openInfo(el, i);
        return;
      }
      const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1 }[e.key];
      if (to === undefined || !cells[to]) return;
      e.preventDefault();
      el.tabIndex = -1;
      cells[to].tabIndex = 0;
      cells[to].focus();
    });
    el.setAttribute("aria-label", label(el));
  });
}

/* The files of a question may still be on their way when it is opened or pressed. */
async function arrived(id) {
  const mine = current;
  if (mine?.id !== id || mine.step !== "picture") return;
  await refresh(id);
  if (current !== mine || mine.step !== "picture") return;
  rest();
  if (record(id)) solid(); else stage.rule();
  const { pressed } = mine;
  mine.pressed = false;
  draw();
  // Only where the screen now offers the check itself: not over a saved result, nor past the warning for a phone.
  if (pressed && proofOf(id).status === "ready" && last.button?.action === "check") start();
}
/** Keeps the press until the files are here. */
function waitFor() {
  current.pressed = true;
  draw();
}
function reopen() {
  const { retry } = proofOf(current.id);
  proofs.delete(current.id);
  waitFor();
  retry();
}

/* ---------- a run ---------- */
function start({ workers, continued } = {}) {
  const proof = proofOf(current.id);
  if (proof?.status !== "ready") return;
  abandon();
  const mine = current;
  Object.assign(mine, newRun(), { step: "run", lost: false, workers: workers ?? (phone ? 1 : undefined), fresh: proof.parts.map((_, id) => id).filter((id) => !proof.known.has(id)) });
  store.drop(mine.id);
  store.start(mine.id);
  store.run(mine.id);
  checkerSpent = true;
  rest();
  stage.begin();
  // Pieces from an earlier question stand solid from the first frame.
  const solidNow = mine.groups.map((g, id) => ({ id, bytes: g.bytes, checks: g.checks, state: g.earlier ? "remembered" : "planned" }));
  stage.update({ parts: solidNow, failure: null }, { type: "planned" });
  keyboard();
  draw();
  mine.pacer = createPacer((event) => { if (current === mine) deliver(event); });
  mine.watch = createWatch({
    limit: mine.question.heavy ? HEAVY_LIMIT_MS : LIMIT_MS, visible: () => document.visibilityState !== "hidden",
    onQuiet: (id) => {
      if (current !== mine) return;
      mine.player.cancel();
      hear({ type: "failed", stage: "quiet", kind: "unavailable", id, reason: "nothing was heard for too long" });
      hear({ type: "result" });
    },
  });
  function hear(event) {
    if (current !== mine) return;
    mine.watch.feed(event);
    const e = { t: mine.truth.t, ...event }, waited = busy(mine.truth);
    apply(mine.truth, e);
    if (e.type === "waiting") {
      // Only the line under the button says so; the slab has nothing new to show.
      if (!waited) say(DOWNLOADS.line.busy);
      return draw();
    }
    if (SETTLED.has(mine.truth.parts[e.id]?.state)) proof.known.add(e.id);
    if (e.type === "failed" || e.type === "stopped") mine.pacer.flush();
    mine.pacer.push(e);
    if (e.type === "planned") say(TEN.say.started(mine.truth.parts.length, mine.earlier.size));
    if (e.type === "checked") progress(mine);
    if (e.type === "result") finished(mine);
  }
  mine.player = { ...proof.start(hear, { workers: mine.workers }) };
  if (continued) say(TEN.say.continued);
}

function progress(mine) {
  const { truth } = mine, total = truth.parts.length, done = summary(truth).settled;
  if (done >= total) return;
  if (total > mine.groups.length) {
    // Grouped proofs: once per finished group.
    const full = mine.groups.findIndex((g, i) => !mine.groupsDone.has(i) && !g.earlier && g.ids.every((id) => SETTLED.has(truth.parts[id].state)));
    if (full < 0) return;
    mine.groupsDone.add(full);
  } else if (performance.now() - mine.spokenAt < PROGRESS_GAP_MS) return;
  mine.spokenAt = performance.now();
  say(TEN.say.progress(done, total));
}

/* The real result is said at once, even while the slab is still catching up. */
function finished(mine) {
  const { truth, pacer } = mine, claim = claimOf(mine.id);
  store.end();
  const f = truth.failure;
  if (f && truth.result.proof !== "proved" && f.stage !== "download") mine.again = store.failed([mine.id, proofOf(mine.id).parts[f.id]?.sha256 ?? "", f.stage, (f.reason ?? "").slice(0, 80)].join(" ")) > 1;
  const proved = truth.result.proof === "proved";
  if (proved) {
    store.save(mine.id, { when: Date.now(), statements: statements(claim), parts: proofOf(mine.id).parts.map((p) => p.sha256) });
    say(TEN.say.result(mine.question.result));
  } else if (truth.result.proof === "stopped") say(TEN.say.paused);
  const behind = summary(mine.shown).settled < truth.parts.length && pacer.remaining() > REPLAY_FROM_MS;
  // Reduced motion: no replay. A fast run says how long it took, beside its result.
  if (still.matches && truth.t < FAST_MS) mine.doneIn = truth.t;
  if (proved && behind && truth.t < FAST_MS && !still.matches) { mine.replay = true; draw(); } else pacer.flush();
  refreshAll();
}

function deliver(event) {
  apply(current.shown, event);
  const { shown, groups } = current;
  const failure = shown.failure && { ...shown.failure, ids: groups.map((g, i) => (g.ids.some((id) => shown.failure.ids.includes(id)) ? i : -1)).filter((i) => i >= 0) };
  // Pieces kept from an earlier check are solid from the first frame, before the run has said so again.
  const parts = () => groups.map((g, id) => {
    const now = groupView(g, shown.parts, shown.failure);
    return { id, ...now, state: g.earlier && now.state !== "failed" ? "remembered" : now.state };
  });
  if (event.type === "planned" || event.type === "joined") stage.update({ parts: parts(), failure }, { type: event.type });
  else if (event.id !== undefined) {
    const id = groups.findIndex((g) => g.ids.includes(event.id));
    stage.update({ parts: parts(), failure }, { type: event.type, id });
  } else if (event.type === "failed" && event.stage === "join") stage.update({ parts: parts(), failure }, { type: "failed", stage: "join" });
  if (event.type === "result") {
    current.replay = false;
    stage.finish(shown.result);
    if (shown.result.proof !== "proved") closeInfo();
  }
  draw();
}

/* ---------- moving between the board and a question ---------- */
function fade(nodes, keyframes, options) { for (const el of nodes) el.animate(keyframes, { fill: "backwards", easing: EASE, ...options }); }

/** A copy of what is leaving, laid where it was, fading out. */
function leaving(el) {
  if (!el.clientHeight) return;
  const at = el.getBoundingClientRect(), ghost = el.cloneNode(true);
  ghost.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
  ghost.removeAttribute("id");
  ghost.setAttribute("aria-hidden", "true");
  ghost.inert = true;
  ghost.classList.add("ghost");
  Object.assign(ghost.style, { left: `${at.left}px`, top: `${at.top + scrollY}px`, width: `${at.width}px` });
  document.body.append(ghost);
  ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: still.matches ? 150 : 160, fill: "forwards" }).finished.finally(() => ghost.remove());
}

/** `el` grows out of (or shrinks into) the rectangle `from`, translated and scaled. */
function grow(el, from) {
  const to = el.getBoundingClientRect();
  if (still.matches || !from || !to.width) return el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 });
  return el.animate([{ transformOrigin: "0 0", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: OPEN_MS, easing: EASE });
}

/** `note`: the plain answer that sent the visitor here, so that the screen says what this check is for. */
function open(id, { from: origin, push, lost = false, instant = false, note, place } = {}) {
  // The same entry drawn again, after "Forget saved checks" or a check taken up again, keeps what led to it.
  if (!push && history.state?.q === id) note ??= history.state.note;
  abandon();
  // The home entry says where this was opened from, so that the browser's way back ends at that very place.
  const fromHome = !answers.hidden;
  const fromRect = origin?.getBoundingClientRect();
  if (!instant && !note && !boardView.hidden) leaving(boardView);
  current = { id, question: questionOf(id), step: "picture", ...newRun(), lost, tryHere: false, earlier: new Set(), groups: [], note };
  last = {};
  alarm.textContent = "";
  math.open = got.open = false;
  got.querySelector(".rows").replaceChildren();
  forgetDrawn();
  reading.hidden = true;
  showHome(false);
  q.hidden = false;
  main.dataset.screen = "question";
  q.querySelector(".kicker").textContent = TEN.kicker;
  drawNote(note);
  scrollTo(0, 0);
  rest();
  if (record(id)) solid(); else stage.rule();
  draw();
  readingView.promise(q.querySelector(".lines"), id);
  if (push) {
    if (fromHome) history.replaceState(place ? { plain: place } : {}, "");
    history.pushState({ q: id, note }, "", `?q=${id}`);
  }
  if (!instant) {
    grow($(".stage"), fromRect);
    fade([q.querySelector(".say"), q.querySelector(".act"), q.querySelector(".q-back"), q.querySelector(".kicker")], [{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: still.matches ? 0 : OPEN_MS - 160 });
    title.focus({ preventScroll: true });
  }
}

/** One line on what this check establishes for the answer that led here, and the way back to that answer. */
function drawNote(note) {
  fromAnswer.hidden = !note;
  q.querySelector(".back").textContent = note ? PLAIN.back : TEN.back;
  if (note) fromAnswer.replaceChildren(node("b", "", note.earlier ? PLAIN.earlier(note.question) : PLAIN.from(note.question)), ` ${note.text} ${note.scope}`);
}

/* ---------- the opening and the reading list ---------- */
function showHome(shown) {
  answers.hidden = answersLink.hidden = opening.hidden = boardView.hidden = rely.hidden = ends.hidden = !shown;
  if (shown) plain.load();
}

/** To the board: beside the field where they stand side by side, below the opening otherwise. */
function toQuestions() { (side.matches ? home : boardView).scrollIntoView({ block: "start" }); }

/** `back`: where the list was left for a question, and by which link. */
function toList({ push, back } = {}) {
  abandon();
  current = undefined;
  q.hidden = true;
  showHome(false);
  reading.hidden = false;
  main.dataset.screen = main.dataset.moment = "read";
  alarm.textContent = "";
  if (push) history.pushState({ read: true }, "", "?read");
  const link = back?.from && reading.querySelector(`a[data-q="${back.from}"]`);
  scrollTo(0, link ? back.at : 0);
  (link || reading.querySelector("h1")).focus({ preventScroll: true });
}

function toOpening({ push } = {}) {
  reading.hidden = true;
  showHome(true);
  main.dataset.screen = main.dataset.moment = "board";
  if (push) history.pushState({}, "", location.pathname);
  drawBoard();
  placeBoard();
  home.scrollIntoView({ block: "start" });
  // The slab is not there when the counts did not load.
  (slab.offsetParent ? slab : opening.querySelector("h1")).focus({ preventScroll: true });
}

/** A plain click on a link of the page stays in the page; a new tab or window is left to the browser. */
const followed = (e) => !e.defaultPrevented && e.button === 0 && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
slab.addEventListener("click", (e) => { if (followed(e)) { e.preventDefault(); toList({ push: true }); } });
reading.querySelector(".back").addEventListener("click", () => toOpening({ push: true }));
reading.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-q]");
  if (!link || !followed(e)) return;
  e.preventDefault();
  const id = Number(link.dataset.q);
  history.replaceState({ at: scrollY, from: id }, "");
  open(id, { push: true });
});
for (const link of [opening.querySelector(".go"), document.querySelector(".skip")]) link.addEventListener("click", (e) => {
  if (boardView.hidden) return;
  e.preventDefault();
  toQuestions();
  boardView.querySelector("#board-title").focus({ preventScroll: true });
});
const readingView = initReading({ opening, list: reading, rely, still });
const plain = initPlain({
  root: answers, toQuestions: () => { toQuestions(); boardView.querySelector("#board-title").focus({ preventScroll: true }); },
  openProof(id, { place, note }) { open(id, { push: true, note, place }); },
});
answersLink.hidden = false;
for (const link of [answers.querySelector(".pa-step"), answersLink]) link.addEventListener("click", (e) => {
  if (!followed(e)) return;
  e.preventDefault();
  toQuestions();
  boardView.querySelector("#board-title").focus({ preventScroll: true });
});

function toBoard({ push, focus = true, place } = {}) {
  if (!current) return;
  const id = current.id, stageRect = $(".stage").getBoundingClientRect(), wasChecked = Boolean(record(id));
  abandon();
  leaving(q);
  current = undefined;
  q.hidden = true;
  showHome(true);
  main.dataset.screen = "board";
  main.dataset.moment = "board";
  alarm.textContent = "";
  if (push) history.pushState({}, "", location.pathname);
  drawBoard();
  placeBoard();
  if (place) return void plain.restore(place);
  const b = list.children[id - 1].firstChild;
  toQuestions();
  if (focus) b.focus({ preventScroll: true });
  grow(b, stageRect);
  fade([...list.children].filter((li) => li.firstChild !== b), [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  fade([boardView.querySelector(".intro")], [{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
  // A tile that was checked while it was away lights up after it has landed.
  if (wasChecked && !still.matches) b.querySelector(".face").animate([{ backgroundColor: "var(--page)" }, { backgroundColor: "var(--pool)" }], { duration: 300, delay: OPEN_MS, fill: "backwards" });
  const n = checked().size;
  if (n) say(TEN.say.board(n));
}

async function sendLink() {
  const url = `${location.origin}${location.pathname}?q=${current.id}`;
  if (navigator.share) return void navigator.share({ url }).catch(() => {});
  const note = q.querySelector(".say .small");
  try { await navigator.clipboard.writeText(url); setText(note, TEN.phone.copied); say(TEN.phone.copied); } catch { setText(note, url); }
}

/* Dropping an earlier success: it is gone from the screen before the pieces are cleaned up, which can fail. */
function unproved() {
  if (!current) return drawBoard();
  abandon();
  Object.assign(current, newRun(), { step: "picture" });
  rest();
  stage.rule();
  draw();
}

/** A check that did not come to an end, said as such. */
function unfinished() {
  Object.assign(current, { step: "run", shown: { ...initial(), result: { proof: "unavailable" } } });
  draw();
}

async function forget() {
  store.forget();
  checkerSpent = false;
  unproved();
  const mine = current;
  const cleaned = await Promise.all(QUESTIONS.map((x) => proofOf(x.id)?.forget?.())).then(() => true, () => false);
  await refreshAll();
  if (current !== mine) return;
  if (!cleaned) return mine ? unfinished() : undefined;
  say(TEN.say.forgotten);
  if (mine) { open(mine.id, { instant: true }); $(".math summary").focus(); }
}

async function runAgain() {
  const { id } = current;
  store.drop(id);
  // This starts the check by itself: nothing is left to press while the kept pieces are removed.
  current.pressed = true;
  unproved();
  const mine = current;
  const cleaned = await proofOf(id).forget().then(() => true, () => false);
  await refresh(id);
  if (current !== mine) return;
  // The press is gone if the page was left meanwhile; one made since may already have started the run.
  const wanted = mine.pressed;
  mine.pressed = false;
  if (mine.step !== "picture") return;
  if (!cleaned) unfinished();
  else if (wanted) start();
  else draw();
}

const ACTIONS = {
  check: () => (proofOf(current.id)?.status === "ready" ? start() : waitFor()), reopen, continue: () => start({ continued: true }), retry: () => start(), less: () => start({ workers: 1 }),
  pause: () => (current.truth.result ? current.pacer.flush() : current.player.stop()),
  skip: () => current.pacer.flush(),
  again: runAgain,
  next: () => open(current.next.id, { push: true }),
  all: () => toBoard({ push: true }),
  board: () => toBoard({ push: true }),
  send: sendLink,
  anyway: () => { current.tryHere = true; start({ workers: 1 }); },
  details: () => openMath("run"),
  difference: () => openMath("statement"),
};
quiet.addEventListener("click", () => ACTIONS[quiet.dataset.action]?.());
button.addEventListener("click", (e) => {
  const { action } = button.dataset, now = performance.now();
  if (!takesPress({ action, now, pressable, pressedAt, repeated: e.detail > 1, gap: DOUBLE_PRESS_MS })) return;
  pressedAt = now;
  ACTIONS[action]?.();
});
/** Back to where the visitor came from: the answer that led here, or the board. */
const leave = () => (current.note ? history.back() : toBoard({ push: true }));
q.querySelector(".back").addEventListener("click", leave);
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (current) leave();
  else if (!reading.hidden) toOpening({ push: true });
});
// Every step puts the page where it belongs itself; the browser would set the place after it.
history.scrollRestoration = "manual";
/** The question an address asks for; `proof` is the older form of the link. */
const addressed = (query) => Number(query.get("q")) || BY_NAME[query.get("proof")];
addEventListener("popstate", (e) => {
  const query = new URLSearchParams(location.search), id = addressed(query), place = e.state?.plain;
  if (questionOf(id)) open(id, { from: list.children[id - 1].firstChild, note: e.state?.note });
  else if (query.has("read")) toList({ back: e.state });
  else if (current) toBoard({ place });
  else if (!reading.hidden) { toOpening(); if (place) plain.restore(place); }
});
addEventListener("pagehide", () => {
  if (current?.step === "run" && !current.truth.result) store.end();
  // A browser may keep the page and bring it back: a press that is still waiting must not start anything then.
  if (current?.pressed) { current.pressed = false; draw(); }
});
boardView.querySelector(".all-math").addEventListener("click", () => { open(1, { push: true }); openMath("statement"); });
boardView.querySelector(".forget").addEventListener("click", forget);

/* ---------- start ---------- */
boardView.querySelector(".all-math").textContent = TEN.all.math;
boardView.querySelector(".forget").textContent = "Forget saved checks";
q.querySelector(".solana h2").textContent = TEN.solana.title;
drawPrograms(q.querySelector(".programs"), say);
q.querySelector(".solana p").textContent = TEN.solana.text;
q.querySelector(".solana > a").textContent = TEN.solana.link;
math.querySelector("summary").textContent = TEN.all.math;
got.querySelector("summary").textContent = DOWNLOADS.title;
performance.setResourceTimingBufferSize?.(1000);
// The kit's own reading of a resource entry: network, cache or unknown.
const { cameFrom } = await import("../kit/files.js").catch(() => ({ cameFrom: () => "unknown" }));
const sentences = (text) => text.split(/(?<=\.)\s+/);
ends.replaceChildren(...TEN.ends.map(([heading, text], i) => (i < TEN.ends.length - 1 ? node("div", "", node("h2", "", heading), node("p", "", text))
  : node("div", "ahead", node("h2", "", heading), ...sentences(text).map((line, at, all) => node("p", at < all.length - 1 ? "big" : "then", line))))));
ends.append(node("p", "to-math"));
const toMath = node("button", "link", TEN.all.math);
toMath.type = "button";
toMath.addEventListener("click", () => { open(1, { push: true }); openMath("statement"); });
ends.querySelector(".to-math").append(toMath);

buildBoard();
main.dataset.screen = main.dataset.moment = "board";
placeBoard();
drawBoard();

fetch(new URL("../data/questions.json", import.meta.url)).then((r) => (r.ok ? r.json() : undefined)).then((data) => {
  for (const entry of Object.values(data?.entries ?? {})) {
    if (entry.question) details.set(entry.question, entry);
    theorems.push(...(entry.theorems ?? []));
  }
}).catch(() => {});

// Before the lists are awaited: what the address asks for must never undo what the visitor does meanwhile.
const query = new URLSearchParams(location.search);
const asked = addressed(query);
const stopped = store.running(), linked = questionOf(asked) ? asked : query.has("read") ? "read" : undefined;
// A link somebody follows comes first. A check that was cut off is taken up on its own link or a plain visit.
if (questionOf(stopped) && (!linked || linked === stopped)) { store.end(); open(stopped, { instant: true, lost: true }); }
else if (questionOf(asked)) open(asked, { instant: true, note: history.state?.note });
else if (query.has("read")) toList();
else {
  plain.load();
  if (history.state?.plain) plain.restore(history.state.plain);
}
// From here on the screen itself says what is shown; the address no longer hides the answers.
delete document.documentElement.dataset.deep;

if (supported) {
  source = await openTen(QUESTIONS, (question, proof) => { proofs.set(question.id, { known: new Set(), missing: 0, ...proof }); arrived(question.id); },
    () => { setText(boardView.querySelector(".count"), DOWNLOADS.line.busy); say(DOWNLOADS.line.busy); });
  await refreshAll();
} else drawBoard();

document.documentElement.dataset.ready = "";
