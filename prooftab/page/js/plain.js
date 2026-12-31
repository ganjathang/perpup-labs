// The first layer of the page: "Where your money stands" and nine answers in plain words, each one verdict and what
// a holder can do; conditions stand once behind "Details". It asks for no proof and
// reads no chain. The answers come from data/answers.json; the recorded reads are fetched when evidence is opened.
import { node } from "./dom.js";
import { drawPrograms } from "./programs.js";
import {
  answersFor, askOf, commitUrl, drawable, exitsFor, fileUrl, issueUrl, linesFor, powersByHolder, proofOfLine, readStamp, wayOf,
} from "./plain-model.js";
import { PUBLIC_COMMIT } from "./public-source.js";

const SIGNERS = { you: "You sign", anyone: "Anyone can send it" };
const DATA = (name) => new URL(`../data/${name}`, import.meta.url);
const PROGRAMS_QUESTION = "build", EXIT_QUESTIONS = ["disappear", "leave"], POWER_QUESTION = "rules";

const fetched = async (name) => {
  const response = await fetch(DATA(name));
  if (!response.ok) throw new Error(`${name}: status ${response.status}`);
  return response.json();
};

/** A link that leaves the page. Without an address it is its words alone. */
function outward(words, href, className = "") {
  if (!href) return node("span", className, words);
  const a = node("a", className, words);
  a.href = href;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

const state = (data, key) => {
  const word = node("b", "pa-word", data.states[key]);
  word.dataset.state = key;
  return word;
};
const names = (data, holdings) => holdings.map((h) => data.holdings[h]).join(" and ");
const paragraph = (className, sentences) => (sentences.length ? node("p", className, sentences.join(" ")) : null);
/** What follows the lead: a line for each sentence, so that none is lost in a block of text. */
const more = (sentences) => (sentences.length ? node("div", "pa-more", ...sentences.map((s) => node("p", "", s))) : null);
const list = (className, items) => node("ul", className, ...items.map((item) => node("li", "", item)));

/** A disclosure whose content is made when it is first opened. `key` keeps it open over a new choice of holding. */
function fold(key, title, make) {
  const summary = node("summary", "", ...[title].flat()), body = node("div", "pa-body");
  const box = node("details", "pa-fold", summary, body);
  box.dataset.key = key;
  let made = false;
  box.fill = () => {
    if (made) return;
    made = true;
    body.replaceChildren(...[make()].flat());
  };
  box.addEventListener("toggle", () => box.open && box.fill());
  return box;
}

export function initPlain({ root, toQuestions, openProof }) {
  const questionsBox = root.querySelector(".pa-list"), choice = root.querySelector(".pa-hold");
  const problem = root.querySelector(".pa-problem"), live = root.querySelector(".pa-live");
  // Its own live region, with no status role: the ten questions look theirs up by that role.
  const say = (text) => { live.textContent = ""; live.textContent = text; };
  let data, reads, record, holding = "trading", loading, compared;

  /** Read once, when somebody first opens evidence. */
  const recorded = () => (reads ??= fetched("recorded-reads.json").then((all) => (record = all)));

  /**
   * The chosen holding. A verdict stands only where the heading asks yes or no; a narrower question stands above it.
   * Elsewhere the first sentence is the answer.
   */
  function mineAnswer(q, a) {
    const all = a.holdings.length === Object.keys(data.holdings).length, asks = askOf(q, a);
    const who = all ? null : node("span", "pa-who", a.state ? node("span", "sr", ". For ") : null, names(data, a.holdings));
    return node("div", "pa-mine",
      asks ? node("p", "pa-asks", asks) : null,
      a.state || who ? node("p", a.state ? "pa-state" : "pa-state pa-plain", a.state ? state(data, a.state) : null, who) : null,
      paragraph("pa-lead", a.lead));
  }

  /** Another holding: its verdict where there is one, its own question where it differs, and one sentence. */
  const otherAnswer = (q, a, mine) => node("div", "pa-other",
    node("div", "pa-head", node("h3", "", names(data, a.holdings)), a.state ? node("p", "pa-state", state(data, a.state)) : null),
    askOf(q, a) && askOf(q, a) !== askOf(q, mine) ? node("p", "pa-asks", askOf(q, a)) : null,
    node("p", "pa-short", a.short));

  function refLinks(refs = []) {
    const files = refs.filter((r) => r.file);
    if (!files.length) return null;
    const links = files.map((r) => outward(node("code", "", r.name ?? r.file.split("/").at(-1)), fileUrl(data.commits.evidence.commit, r.file)));
    return node("p", "pa-refs", "In the source: ", ...links.flatMap((a, i) => (i ? [", ", a] : [a])));
  }

  function proofPart(q, line, versionKey, at) {
    const proof = proofOfLine(line);
    if (!proof) return null;
    if (proof.kind === "none") return node("p", "pa-check", "This page does not check it yet.");
    if (proof.kind === "ten") {
      const link = node("a", "pa-check", "Go to the ten questions");
      link.href = "#questions";
      link.addEventListener("click", (e) => { e.preventDefault(); toQuestions(); });
      return link;
    }
    const earlier = proof.kind === "earlier";
    const link = node("a", "pa-check", earlier
      ? `This page checks an earlier version of this statement: question ${proof.id} of the ten`
      : `Check it: question ${proof.id} of the ten`);
    link.href = `?q=${proof.id}`;
    link.dataset.ref = `${versionKey}:${at}`;
    link.addEventListener("click", (e) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openProof(proof.id, {
        place: { holding, question: q.id, version: versionKey, ref: link.dataset.ref, top: link.getBoundingClientRect().top },
        note: { question: q.question, text: line.text, scope: line.scope, earlier },
      });
    });
    return link;
  }

  function reading(line) {
    const box = node("div", "pa-reads", node("p", "", "Loading the record ..."));
    const failed = () => box.replaceChildren(node("p", "", "The record could not be loaded. Reload the page."));
    const show = (all) => {
      const rows = Object.keys(line.reads).map((id) => all?.reads?.find((r) => r.id === id));
      if (!rows.every(Boolean)) return failed();
      box.replaceChildren(node("p", "pa-stamp", readStamp(all)), list("", rows.map((r) => node("span", "",
        `${r.accountName}, ${r.field}: `, node("code", "", r.value),
        node("span", "pa-at", "Account ", node("code", "", r.account))))));
    };
    // Once it is here it is drawn at once, so that a page drawn again has its full height straight away.
    if (record) show(record);
    else recorded().then(show, () => { reads = undefined; failed(); });
    return box;
  }

  function evidence(q, versionKey) {
    const version = q[versionKey];
    return node("ul", "pa-lines", ...linesFor(version, holding).map(({ line, at }) => {
      const label = node("p", "pa-label", line.label);
      label.dataset.label = line.label;
      return node("li", "", label,
        line.holdings ? node("p", "pa-for", `About: ${names(data, line.holdings)}`) : null,
        node("p", "pa-text", line.text), node("p", "pa-scope", line.scope),
        line.reads ? reading(line) : null,
        refLinks(line.refs),
        line.issue ? outward(`Open issue ${line.issue.split("/")[1]}`, issueUrl(line.issue), "pa-issue") : null,
        proofPart(q, line, versionKey, at));
    }));
  }

  function exits(versionKey) {
    // The link has its own line: as a target for a finger it is taller than a line of text.
    const intro = [node("p", "pa-scope", "Commands of the public command line client. The exit commands have not run against a public node."),
      node("p", "pa-scope", outward("The client", fileUrl(data.commits.evidence.commit, "protocol/generations/g0004/client", "tree")))];
    return [...intro, node("ul", "pa-exits", ...exitsFor(data.exits, data.holdings, holding).map((exit) => {
      const way = wayOf(exit, versionKey);
      const step = (s) => node("li", "",
        node("p", "pa-step-head", node("code", "", s.command), s.signer ? node("span", "pa-signer", SIGNERS[s.signer]) : null),
        node("p", "", s.text), s.when ? node("p", "pa-when", `Only if: ${s.when}`) : null);
      return node("li", "", node("h4", "", way.name),
        way.needs ? node("p", "", `Needs: ${way.needs}`) : null,
        way.kind === "choose" && way.steps.length ? node("p", "pa-pick", "One of these:") : null,
        way.steps.length ? node(way.kind === "choose" ? "ul" : "ol", "pa-steps", ...way.steps.map(step)) : null,
        way.after ? node("p", "pa-scope", way.after) : null);
    }))];
  }

  const powers = () => node("div", "pa-powers", ...powersByHolder(data.powers).map(([holder, held]) => node("section", "",
    node("h4", "", holder[0].toUpperCase() + holder.slice(1)),
    node("ul", "", ...held.map((p) => node("li", "", node("p", "", p.what), node("p", "pa-scope", p.bound)))))));

  const issueLink = (issue) => outward(`Issue ${issue.split("/")[1]}`, issueUrl(issue), "pa-issue");

  const noteOf = (q, version) => paragraph("pa-note", [version.note ?? q.note].filter(Boolean));

  /** What comes next, in one line at the end of the details. */
  const nextLine = (version) => node("p", "pa-next", node("b", "", "Next:"),
    ...version.open.flatMap((o) => [` ${o.text}`, ...(o.issue ? [" ", issueLink(o.issue)] : [])]));

  /**
   * Everything else about an answer, once: the conditions of each holding, the note, assumptions, changes, and what
   * comes next. Of a version that is not drawn above, `whole` gives the chosen holding with its lead as well.
   */
  function details(q, version, whole = false) {
    const { mine, others, shared } = answersFor(version, holding);
    const part = (title, ...content) => node("div", "pa-part", node("h3", "", title), ...content);
    const full = (a) => part(names(data, a.holdings), node("div", "", paragraph("", a.lead), more(a.more)));
    return [
      whole ? full(mine) : more(mine.more),
      ...others.map(full),
      paragraph("pa-shared", shared),
      noteOf(q, version),
      part("Assumes", list("", version.assumptions)),
      part("This changes when", list("", version.changesWhen)),
      version.open.length ? nextLine(version) : null,
    ].filter(Boolean);
  }

  /** What is seen of an open question: the chosen holding with its verdict, the others in a sentence each. */
  function answers(q, versionKey) {
    const { mine, others } = answersFor(q[versionKey], holding);
    return [mineAnswer(q, mine), ...others.map((a) => otherAnswer(q, a, mine))];
  }

  /** The page's own comparison of the eight programs, built once so that a result stays through a new choice. */
  function comparison() {
    if (compared) return compared;
    compared = node("details", "programs pa-programs");
    compared.dataset.key = "programs";
    drawPrograms(compared, say);
    const status = compared.querySelector("[role=status]");
    status.removeAttribute("role");
    status.setAttribute("aria-live", "polite");
    return compared;
  }

  function body(q) {
    const released = q.released;
    const parts = [...answers(q, "released"), fold("details", "Details", () => details(q, released))];
    if (EXIT_QUESTIONS.includes(q.id)) parts.push(fold("exits", "Ways out, state by state", () => exits("released")));
    if (q.id === POWER_QUESTION) parts.push(fold("powers", "Who holds which power", powers));
    parts.push(fold("evidence", `Evidence, ${released.evidence.length} lines`, () => evidence(q, "released")));
    if (q.id === PROGRAMS_QUESTION) parts.push(comparison());
    parts.push(fold("next", [node("span", "", "Next version"), node("b", "pa-flag", "Not deployed")], () => [
      node("p", "pa-notice", q.next.line),
      fold("next-details", "Details", () => details(q, q.next, true)),
      ...(EXIT_QUESTIONS.includes(q.id) ? [fold("next-exits", "Ways out in the next version", () => exits("next"))] : []),
      fold("next-evidence", `Evidence, ${q.next.evidence.length} lines`, () => evidence(q, "next")),
    ]));
    return parts;
  }

  /** Draws one question anew and keeps what was open in it, and the focus on the same link or fold. */
  function draw(box, q) {
    const inner = box.querySelector(".pa-in");
    const open = [...box.querySelectorAll("details[data-key][open]")].map((d) => d.dataset.key);
    const name = (e) => [e.tagName, e.closest("details[data-key]")?.dataset.key, e.getAttribute("href"), e.textContent].join("|");
    const held = inner.contains(document.activeElement) ? name(document.activeElement) : null;
    inner.replaceChildren(...body(q));
    reopen(box, open);
    if (held) [...inner.querySelectorAll("a, summary, button")].find((e) => name(e) === held)?.focus({ preventScroll: true });
  }

  /** Opens folds by their keys, outer ones first, and makes their content at once. */
  function reopen(box, keys) {
    for (const key of ["details", "exits", "powers", "evidence", "programs", "next", "next-details", "next-exits", "next-evidence"]) {
      if (!keys.includes(key)) continue;
      const fold = box.querySelector(`details[data-key="${key}"]`);
      if (!fold) continue;
      fold.open = true;
      fold.fill?.();
    }
  }

  const questionBox = (id) => questionsBox.querySelector(`.pa-q[data-id="${id}"]`);

  function drawAll() {
    const boxes = data.questions.map((q, i) => {
      const old = questionBox(q.id);
      const box = old ?? node("details", "pa-q");
      box.dataset.id = q.id;
      if (!box.querySelector(".pa-in")) {
        box.replaceChildren(node("summary", "", node("h2", "pa-title", node("span", "pa-n", String(i + 1).padStart(2, "0")), node("span", "pa-ask", q.question))), node("div", "pa-in"));
        box.open = i === 0;
      }
      box.querySelector(".pa-n").setAttribute("aria-hidden", "true");
      draw(box, q);
      return box;
    });
    // The first question stands in the page already: it is filled in place, so that nothing jumps or loses focus.
    boxes.forEach((box, i) => { if (questionsBox.children[i] !== box) questionsBox.insertBefore(box, questionsBox.children[i] ?? null); });
  }

  function choose(value) {
    holding = value;
    const input = choice.querySelector(`input[value="${value}"]`);
    if (input) input.checked = true;
    if (data) drawAll();
  }

  choice.addEventListener("change", (e) => {
    choose(e.target.value);
    say(`${data?.holdings[holding] ?? "Your choice"} comes first in every answer.`);
  });

  /** Commits of the answers, of the proofs checked here and of the built programs, each as its own fact. */
  function facts() {
    const { evidence: read, builtPrograms } = data.commits;
    const commit = (words, sha) => node("p", "", `${words} `, outward(node("code", "", String(sha).slice(0, 7)), commitUrl(sha)));
    root.querySelector(".pa-facts").replaceChildren(commit("Answers read at", read.commit),
      commit("Proofs checked on this page, published in:", PUBLIC_COMMIT), commit("Programs on Devnet built from:", builtPrograms));
  }

  function load() {
    loading ??= fetched("answers.json").then((found) => {
      // The whole file is looked at first: a bad one leaves the answer that stands in the page as it is.
      if (!drawable(found)) throw new Error("answers.json: not complete");
      data = found;
      problem.hidden = true;
      choose(choice.querySelector("input:checked")?.value ?? holding);
      facts();
      choice.disabled = false;
    }).catch(() => {
      loading = undefined;
      problem.hidden = false;
      say(problem.textContent);
    });
    return loading;
  }

  for (const control of root.querySelectorAll("[data-scripted]")) control.hidden = false;
  // The step to the ten stands where it is seen: under the answers on one column, under the choice on two.
  const wide = matchMedia("(min-width: 900px)"), step = root.querySelector(".pa-step");
  const place = () => (wide.matches ? root.querySelector(".pa-rail") : root).append(step);
  wide.addEventListener("change", place);
  place();

  return {
    load,
    /** Comes back to the question, the holding and the line that was left for one of the ten. */
    async restore(place) {
      // Whoever does something while the page is still on its way back is left where they are.
      let moved = false;
      const mark = () => (moved = true), signs = ["click", "pointerdown", "keydown", "wheel", "touchstart"];
      for (const sign of signs) addEventListener(sign, mark, { capture: true, passive: true });
      try {
        await load();
        if (!data || moved) return;
        if (place.holding !== holding) choose(place.holding);
        const box = questionBox(place.question);
        if (!box) return;
        box.open = true;
        reopen(box, place.version === "next" ? ["next", "next-evidence"] : ["evidence"]);
        // After a reload the record of the reads is still on its way, and it changes the height above the line.
        if (!record && box.querySelector(".pa-reads")) await recorded().catch(() => {});
        if (moved || root.hidden) return;
        const link = box.querySelector(`[data-ref="${place.ref}"]`);
        if (!link) return void box.querySelector("summary").focus();
        scrollBy(0, link.getBoundingClientRect().top - place.top);
        link.focus({ preventScroll: true });
      } finally {
        for (const sign of signs) removeEventListener(sign, mark, { capture: true });
      }
    },
  };
}
