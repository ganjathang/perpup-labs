// The opening of the page, the reading list and the lines of one promise. The numbers and line ranges come from
// data/reading.json through js/reading.js. None of this needs the checker: it stands even when nothing can run.
import { READ } from "./copy.js";
import { node } from "./dom.js";
import { PUBLIC_SOURCE, filled } from "./public-source.js";
import { createField } from "./field.js";
import { LINES } from "./lines.js";
import { QUESTIONS } from "./questions.js";
import { aboutPercolator, fileName, parseReading, parseTerms, parseTexture, placeOf, rangeOf, shortName, sourceLink } from "./reading.js";

const DATA = (name) => new URL(`../data/${name}`, import.meta.url);
const L = READ.list;

async function fetched(name) {
  const response = await fetch(DATA(name));
  if (!response.ok) throw new Error(`${name}: status ${response.status}`);
  return response;
}

const json = async (name) => (await fetched(name)).json();

/** A link to the lines on GitHub, or the words alone when they have no public page. */
function place(entry, reading, label = placeOf(entry)) {
  const url = sourceLink(entry, reading);
  if (!url) return node("span", "place", label);
  const a = node("a", "place", label, node("span", "sr", ` ${L.opens}`));
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

/** The terms of one question, file by file. */
const termList = (reading, files) => node("ul", "files", ...files.map(({ file, ranges }) => node("li", "",
  node("code", "", fileName(file)),
  node("ul", "ranges", ...ranges.map(([from, to]) => node("li", "", place({ file, from, to }, reading, rangeOf(from, to))))))));

function questionSection(reading, counted, terms) {
  const question = QUESTIONS[counted.id - 1];
  const check = node("a", "link", L.check(question.id));
  check.href = `?q=${question.id}`;
  check.dataset.q = String(question.id);
  const rows = Object.entries({ statement: counted.statementLines, ...counted.kinds }).filter(([kind, lines]) => kind !== "generated" || lines > 0)
    .map(([kind, lines]) => node("div", "", node("dt", "", L.kinds[kind]), node("dd", "", L.lines(lines))));
  const body = node("div", "");
  const folded = node("details", "terms", node("summary", "", L.terms), body);
  let drawn = false;
  folded.addEventListener("toggle", async () => {
    if (!folded.open || drawn) return;
    drawn = true;
    body.replaceChildren(node("p", "small", L.loading));
    const files = await terms().then((all) => all.get(question.id), () => undefined);
    drawn = Boolean(files);
    body.replaceChildren(files ? termList(reading, files) : node("p", "small", L.failed));
  });
  return node("article", "", node("h2", "", question.ask), node("p", "promise", question.promise),
    ...(aboutPercolator(counted) ? [node("p", "engine", L.percolator)] : []),
    node("dl", "counts", ...rows),
    node("ul", "places", ...counted.theorems.map((t) => node("li", "", node("code", "", shortName(t.name)), place(t, reading)))),
    folded, check);
}

function drawList(root, reading, terms) {
  root.replaceChildren(
    node("p", "lead", L.intro(reading.theorems, reading.statements, reading.ours, reading.beyond, reading.statements + reading.ownTerms + reading.beyond)),
    node("p", "small", L.rule),
    ...(reading.axioms.length ? [node("p", "small", L.axioms(reading.axioms))] : []),
    ...reading.questions.filter((q) => QUESTIONS[q.id - 1]).map((q) => questionSection(reading, q, terms)));
}

function drawRely(root) {
  const R = READ.rely;
  const all = node("a", "link", R.all, node("span", "sr", ` ${L.opens}`));
  all.href = `${PUBLIC_SOURCE.repository}/blob/${PUBLIC_SOURCE.commit}/docs/TRUST.md`;
  all.target = "_blank";
  all.rel = "noopener noreferrer";
  root.replaceChildren(node("h2", "", R.title), node("p", "lead", R.lead),
    node("dl", "", ...R.items.map(([name, text]) => node("div", "", node("dt", "", name), node("dd", "", text)))),
    ...(filled(PUBLIC_SOURCE) ? [node("p", "limits", all)] : []));
}

/**
 * Draws what needs no data at once, then the counts, then the picture. `opening`, `list` and `rely` are the
 * elements of the three places; `promise(root, id)` of the result draws the lines of one question.
 */
export function initReading({ opening, list, rely, still }) {
  const find = (selector) => opening.querySelector(selector);
  opening.querySelector("h1").textContent = READ.title;
  find(".lead").textContent = READ.lead;
  find(".go").textContent = READ.go;
  find(".scope").textContent = READ.scope;
  find(".promises .open").textContent = READ.open;
  find(".promises .figure").textContent = READ.loading;
  list.querySelector("h1").textContent = L.title;
  list.querySelector(".back").textContent = L.back;
  drawRely(rely);

  let reading, current, terms;
  const body = list.querySelector(".list-body");
  // Asked for when the first list of terms is opened, and again after a failure.
  const allTerms = () => (terms ??= json("reading-terms.json").then((data) => {
    const parsed = parseTerms(data, reading.source);
    if (!parsed) throw new Error("reading-terms.json: not the expected shape");
    return parsed;
  }).catch((error) => { terms = undefined; throw error; }));

  function lines(root, id) {
    const { when, pairs } = LINES[id];
    const sources = reading?.questions.find((q) => q.id === id)?.theorems ?? [];
    const used = sources.filter((t) => pairs.some((p) => p.theorem === t.name) && sourceLink(t, reading));
    root.replaceChildren(node("h2", "", READ.lines.title), node("p", "when", when),
      node("ul", "pairs", ...pairs.map(({ says, piece }) => node("li", "", node("p", "", says), node("code", "", piece)))),
      ...used.map((t) => node("p", "whole", place(t, reading, READ.lines.whole(shortName(t.name))))));
  }

  const loaded = json("reading-summary.json").then((data) => {
    reading = parseReading(data);
    if (!reading) throw new Error("reading-summary.json: not the expected shape");
    find(".all").textContent = READ.all(reading.total);
    find(".field-key").textContent = READ.key;
    find(".promises .figure").textContent = READ.promises(reading.statements);
    find(".promises .union").textContent = READ.terms(reading.ours, reading.beyond);
    find("canvas").setAttribute("aria-label", READ.picture(reading.total, reading.statements, reading.ownTerms, reading.beyond));
    drawList(body, reading, allTerms);
    if (current) lines(current.root, current.id);
    return reading;
  });

  loaded.then(async () => {
    const texture = parseTexture(await json("texture.json"));
    if (texture) createField(find("canvas"), { still }).show(texture);
    else find("figure").classList.add("empty");
  }).catch((error) => {
    // Without the counts there is nothing to open; without the picture alone the counts stay.
    if (!reading) {
      opening.classList.add("uncounted");
      find(".all").textContent = READ.failed;
      body.replaceChildren(node("p", "lead", READ.failed));
    }
    find("figure").classList.add("empty");
    console.warn(error);
  });

  return { promise(root, id) { current = { root, id }; lines(root, id); } };
}
