// "See the math" of one question: the exact statements and fingerprints, the pieces, the figures of the run,
// the limits from the proofs README and the credits. Every technical word of a question stands here.
import { statements } from "./board.js";
import { MATH, TEN, clock, count, megabytes } from "./copy.js";
import { node } from "./dom.js";
import { summary } from "./model.js";

const code = (text) => node("code", "", text);
const facts = (rows) => node("dl", "facts", ...rows.filter(([, value]) => value).map(([name, value, mono]) => node("div", "", node("dt", "", name), node("dd", "", mono ? code(value) : value))));
const section = (key, title, ...children) => {
  const el = node("section", "", node("h3", "", title), ...children);
  el.dataset.part = key;
  el.tabIndex = -1;
  return el;
};
const scroller = (className, label, child) => {
  const el = node("div", className, child);
  el.tabIndex = 0;
  el.setAttribute("role", "region");
  el.setAttribute("aria-label", label);
  return el;
};

/** The text of every theorem of a claim, taken from any entry of data/questions.json: one with the same name and
 *  the pinned fingerprint. A question can rest on a theorem whose text stands with another question. */
export function textsOf(claim, theorems) {
  const pinned = statements(claim);
  return new Map(theorems.filter((t) => t.source && pinned[t.name] === t.fingerprint).map((t) => [t.name, t.source]));
}

/** `theorems`: those of all entries of data/questions.json, when the build has them. */
function statementSection({ question, claim, state, theorems = [] }) {
  const M = TEN.math;
  if (!claim) return section("statement", M.statements, node("p", "", MATH.notYet));
  const pinned = statements(claim);
  const source = textsOf(claim, theorems);
  const found = (name) => (name === claim.theorem ? state.statement?.fingerprint : state.confirmed[name] === undefined ? undefined : state.confirmed[name] ? pinned[name] : "another one");
  const item = (name) => {
    const text = source.get(name) ?? (name === claim.theorem ? state.statement?.text : undefined);
    return node("li", "", node("p", "", code(name)), text ? scroller("pre", name, node("pre", "", code(text))) : undefined,
      facts([[MATH.expected, pinned[name], true], [MATH.found, found(name), true]]));
  };
  const needs = question.needs.filter((name) => Object.hasOwn(pinned, name)), rest = Object.keys(pinned).filter((name) => !needs.includes(name));
  return section("statement", M.statements, node("p", "", `${M.needs}:`), node("ul", "theorems", ...needs.map(item)),
    ...(rest.length ? [node("details", "also", node("summary", "", `${M.also} (${count(rest.length)})`), node("ul", "theorems", ...rest.map(item)))] : []));
}

function piecesSection({ parts, state }) {
  const M = TEN.math;
  if (!parts.length) return undefined;
  const list = state.parts.length ? state.parts : parts.map((p, id) => ({ ...p, id, state: "planned" }));
  const memory = Math.max(0, ...list.map((p) => p.memory ?? 0));
  const { remembered } = summary(state);
  const table = node("table", "",
    node("caption", "", M.pieces(list.length)),
    node("thead", "", node("tr", "", ...M.head.map((h) => { const th = node("th", "", h); th.scope = "col"; return th; }))),
    node("tbody", "", ...list.map((p) => node("tr", "", ...[String(p.id + 1), M.states[p.state], count(p.checks), megabytes(p.bytes), p.ms === undefined ? "" : clock(p.ms), p.worker === null || p.worker === undefined ? "" : String(p.worker + 1), code(`${p.sha256.slice(0, 16)}…`)].map((v) => node("td", "", v))))));
  return section("run", MATH.run, facts([
    ["Statements checked", state.joined && count(state.joined.statements)],
    ["Pieces taken from an earlier check", remembered > 0 && `${remembered} of ${list.length}`],
    ["Workers", state.workers > 0 && String(state.workers)],
    ["Most memory used by one checker", memory > 0 && `${count(Math.round(memory / 2 ** 20))} MiB`],
    ["Time of this check", state.t > 0 && clock(state.t)],
    ["Reason", state.failure?.reason],
  ]), scroller("table", "Table of all pieces", table));
}

function assumedSection({ question, state }) {
  const M = TEN.math;
  const axioms = state.joined ? node("ul", "", ...state.joined.axioms.map((name) => node("li", "", `${MATH.axioms[name] ?? MATH.unknown} `, code(name)))) : node("p", "", MATH.notYet);
  return section("assumed", MATH.assumed, node("p", "", M.source), question.assumes && node("p", "", question.assumes), node("p", "", MATH.intro), axioms, node("p", "", MATH.rest));
}

export function drawMath(root, input, forget) {
  const M = TEN.math, { details } = input;
  const limits = section("limits", M.limits, details?.limits ? node("p", "", details.limits) : node("p", "", M.noLimits),
    ...(details?.leftOut ?? []).map((line) => node("p", "", line)));
  const button = node("button", "link", MATH.forget);
  button.type = "button";
  button.addEventListener("click", forget);
  root.replaceChildren(...[statementSection(input), assumedSection(input), limits, piecesSection(input),
    section("more", MATH.more, button)].filter(Boolean));
}
