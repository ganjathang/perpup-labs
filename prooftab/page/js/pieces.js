// From the real pieces of a proof (1 to about 40) to what the slab shows (at most seven), and the sizes a
// visitor is told. Pure. A visible piece holds one or more real ones; every count stays the real count.
import { SETTLED } from "./model.js";

export const MOST = 7;
export const NOTHING_UNDER = 100_000; // under 0.1 MB nothing is worth naming

const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
const contiguous = (ids) => ids.every((id, i) => i === 0 || id === ids[i - 1] + 1);

/** What is really missing: the pieces this browser has not kept, plus what the checker still costs. */
export const missingBytes = (parts, known, checker = 0) => parts.reduce((total, p, id) => total + (known.has(id) ? 0 : p.bytes), checker);

/**
 * `names[id]`: a name somebody confirmed against the statements of that piece, or nothing.
 * `earlier`: the pieces kept from an earlier check. `ruleOf(id)`: the label of an earlier question's rule
 * that this piece belongs to, if it was checked there. Returns the visible pieces in order.
 */
export function group(parts, { names = [], solo = () => false, earlier = new Set(), ruleOf = () => undefined, most = MOST } = {}) {
  const items = parts.map((part, id) => ({
    ids: [id], bytes: part.bytes, checks: part.checks, earlier: earlier.has(id),
    rule: earlier.has(id) ? ruleOf(id) : undefined, name: names[id], solo: solo(id),
  }));
  const merge = (a, b) => Object.assign(a, { ids: [...a.ids, ...b.ids].sort((x, y) => x - y), bytes: a.bytes + b.bytes, checks: a.checks + b.checks, earlier: a.earlier && b.earlier });
  const groups = [];
  for (const item of items) {
    // A whole rule checked earlier is one solid piece named after it, however few pieces the proof has.
    const same = item.rule ? groups.find((g) => g.rule === item.rule)
      : parts.length > most && item.name ? groups.find((g) => !g.rule && g.name === item.name && g.earlier === item.earlier) : undefined;
    if (same) merge(same, item);
    else groups.push(item);
  }
  // Every piece has a name: the two smallest join, wherever they stand, under the name of the larger one. A
  // question's own piece and a reused rule stay by themselves as long as anything else can join.
  const named = items.every((item) => item.name);
  while (named && groups.length > most) {
    const rank = (g) => (g.rule || g.solo ? 1 : 0);
    const [a, b] = [...groups].sort((x, y) => rank(x) - rank(y) || x.checks - y.checks);
    const into = a.checks > b.checks ? a : b, from = into === a ? b : a;
    merge(into, from);
    groups.splice(groups.indexOf(from), 1);
  }
  // Too many: join neighbours of the same kind, smallest first. Named pieces and rules are kept apart if possible.
  while (groups.length > most) {
    let best;
    for (const strict of [2, 1, 0]) {
      for (let i = 0; i + 1 < groups.length; i++) {
        const [a, b] = [groups[i], groups[i + 1]];
        if (strict > 0 && (a.rule || b.rule || a.earlier !== b.earlier)) continue;
        if (strict > 1 && (a.name || b.name)) continue;
        if (!best || a.bytes + b.bytes < best.size) best = { i, size: a.bytes + b.bytes };
      }
      if (best) break;
    }
    const [a, b] = [groups[best.i], groups[best.i + 1]];
    if (a.name !== b.name) a.name = undefined;
    if (a.rule !== b.rule) a.rule = undefined;
    merge(a, b);
    groups.splice(best.i + 1, 1);
  }
  return groups.sort((a, b) => a.ids[0] - b.ids[0]);
}

/** What a visible piece says at its top: its number or numbers, and the name if one is confirmed. */
export function tag({ ids, name, rule }) {
  const n = ids.length;
  if (rule) return { number: "", name: rule };
  if (n === 1) return { number: name ? "" : String(ids[0] + 1), name };
  if (name) return { number: "", name: `${name} · ${n} pieces` };
  return { number: "", name: contiguous(ids) ? `Pieces ${ids[0] + 1} to ${ids.at(-1) + 1}` : `${n} pieces` };
}

/**
 * The state of a visible piece from the real ones: area follows the summed bytes, fill the summed checked
 * steps, and it sets only when every real piece in it is checked. Same shape as a part of js/model.js.
 */
export function view(groupOf, parts, failure) {
  const members = groupOf.ids.map((id) => parts[id]);
  const total = sum(members, "checks");
  const done = members.reduce((n, p) => n + (SETTLED.has(p.state) ? p.checks : p.state === "checking" && p.step === "checking" && p.total ? Math.round((p.done / p.total) * p.checks) : 0), 0);
  const is = (test) => members.some(test);
  let state = "planned", step = null;
  if (is((p) => p.state === "failed")) state = "failed";
  else if (members.every((p) => SETTLED.has(p.state))) state = members.every((p) => p.state === "remembered") ? "remembered" : "checked";
  else if (done > 0 || is((p) => p.state === "checking" && p.step === "checking")) [state, step] = ["checking", "checking"];
  else if (is((p) => p.state === "loading")) state = "loading";
  else if (is((p) => p.state === "checking")) [state, step] = ["checking", "reading"];
  const refused = failure && groupOf.ids.some((id) => failure.ids.includes(id));
  if (refused && failure.stage === "join") state = "failed";
  return { bytes: groupOf.bytes, checks: total, state, step, done, total };
}
