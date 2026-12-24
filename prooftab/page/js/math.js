// "See the math": the statement, what it rests on, the figures of the run and the comparison. Every technical
// word of the page lives here.
import { MATH, PART_STATES, clock, count, megabytes } from "./copy.js";
import { node } from "./dom.js";
import { summary } from "./model.js";

const code = (text) => node("code", "", text);
const facts = (rows) => node("dl", "facts", ...rows.filter(([, value]) => value).map(([name, value, mono]) => node("div", "", node("dt", "", name), node("dd", "", mono ? code(value) : value))));
const scroller = (className, label, child) => {
  const el = node("div", className, child);
  el.tabIndex = 0;
  el.setAttribute("role", "region");
  el.setAttribute("aria-label", label);
  return el;
};
const section = (key, title, ...children) => {
  const el = node("section", "", node("h3", "", title), ...children);
  el.dataset.part = key;
  el.tabIndex = -1;
  return el;
};

function statement({ statement }) {
  if (!statement) return section("statement", MATH.statement, node("p", "", MATH.notYet));
  const print = (name, value) => node("p", "", `${name}: `, code(value ?? ""));
  return section("statement", MATH.statement, scroller("pre", MATH.statement, node("pre", "", code(statement.text ?? MATH.long))),
    ...(statement.same ? [print(MATH.print, statement.fingerprint)] : [print(MATH.expected, statement.expected), print(MATH.found, statement.fingerprint)]));
}

function assumed({ joined }) {
  if (!joined) return section("assumed", MATH.assumed, node("p", "", MATH.notYet), node("p", "", MATH.rest));
  return section("assumed", MATH.assumed, node("p", "", MATH.intro),
    node("ul", "", ...joined.axioms.map((name) => node("li", "", `${MATH.axioms[name] ?? MATH.unknown} `, code(name)))), node("p", "", MATH.rest));
}

function run(state, view) {
  const list = state.parts.length ? state.parts : view.parts.map((p, id) => ({ ...p, id, state: "planned" }));
  const memory = Math.max(0, ...list.map((p) => p.memory ?? 0));
  const { remembered } = summary(state);
  const table = node("table", "",
    node("caption", "", `All ${list.length} parts`),
    node("thead", "", node("tr", "", ...["Part", "State", "Statements", "MB", "Time", "Worker", "Fingerprint"].map((h) => { const th = node("th", "", h); th.scope = "col"; return th; }))),
    node("tbody", "", ...list.map((p) => node("tr", "", ...[String(p.id + 1), PART_STATES[p.state], count(p.checks), megabytes(p.bytes), p.ms === undefined ? "" : clock(p.ms), p.worker === null || p.worker === undefined ? "" : String(p.worker + 1), p.sha256 ? code(`${p.sha256.slice(0, 16)}…`) : "invented"].map((v) => node("td", "", v))))));
  return section("run", MATH.run, facts([
    ["Theorem", view.theorem, true],
    ["Statements checked", state.joined && count(state.joined.statements)],
    ["Parts taken from an earlier check", remembered > 0 && `${remembered} of ${list.length}`],
    ["Workers", state.workers > 0 && String(state.workers)],
    ["Most memory used by one checker", memory > 0 && `${count(Math.round(memory / 2 ** 20))} MiB`],
    ["Time of this check", state.t > 0 && clock(state.t)],
    ["Reason", state.failure?.reason],
  ]), scroller("table", "Table of all parts", table));
}

function solana(chain, view) {
  if (!view.facts.chain) return section("solana", MATH.solana, node("p", "", MATH.noChain));
  const { chain: c, result } = chain;
  const compared = c.slices.filter((s) => s !== null).length;
  return section("solana", MATH.solana, facts([
    ["Address", c.address ?? view.address, true],
    ["Result", c.state === "waiting" ? MATH.notCompared : compared > 0 && MATH.compared(c.slices.filter(Boolean).length, c.slices.length)],
    ["Program size and slot read", c.bytes && `${count(c.bytes)} bytes, ${c.cluster}, slot ${c.slot ? count(c.slot) : "not known"}`],
    ["SHA-256 of the program as read", c.sha256, true],
    ["SHA-256 of the published file", view.sha256, true],
    ["Key that can change the program", c.keyKnown && (c.authority ?? "none")],
    ["Reason", result?.chain === "unavailable" && c.reason],
  ]), node("p", "", MATH.what));
}

/** `actions`: `[label, note, run]` for the buttons at the end. `link`: the switch between real and recorded. */
export function drawMath(root, { state, chain, view, actions, link }) {
  const open = node("dl", "gaps", ...MATH.gaps.map(([term, text]) => node("div", "", node("dt", "", term), node("dd", "", text))));
  const tools = actions.map(([label, note, act]) => {
    const b = node("button", "link", label);
    b.type = "button";
    b.addEventListener("click", act);
    return node("div", "tool", b, note ? node("p", "", note) : undefined);
  });
  const other = link.other ? node("a", "link", link.other) : undefined;
  if (other) other.href = link.href;
  root.replaceChildren(statement(state), assumed(state), run(state, view), solana(chain, view), section("open", MATH.open, open), section("more", MATH.more, ...tools, other));
}
