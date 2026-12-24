// What a box on the slab says about the real pieces in it. Pure.
import { PIECE, PIECE_INFO } from "./copy.js";
import { PIECES } from "./piece-names.js";

const MIXED_BELOW = 60; // percent of a piece's statements its name has to cover before it goes without "mostly"
const RULE = /^rule(\d+)$/;

export const subjectOf = (sha256) => PIECES[sha256]?.[0];
export const nameOf = (sha256) => PIECE[subjectOf(sha256)]?.[0];
export const isRule = (sha256) => RULE.test(subjectOf(sha256) ?? "");

/** For one visible piece: `members` are the hashes of its real pieces, `promiseOf(n)` the promise of question n. */
export function pieceInfo(members, name, promiseOf) {
  const known = members.map((sha) => PIECES[sha]).filter(Boolean);
  const named = known.filter(([key]) => PIECE[key][0] === name);
  const [key, share] = [...(named.length ? named : known)].sort((a, b) => b[2] - a[2])[0] ?? [];
  if (!key) return { name, line: "", first: [] };
  const rule = RULE.exec(key);
  const own = rule ? PIECE_INFO.rule(promiseOf(Number(rule[1]))) : PIECE[key][1];
  const mixed = !rule && (share < MIXED_BELOW || named.length < members.length);
  const first = [...named, ...known].flatMap((entry) => entry[3]).filter((x, i, all) => all.indexOf(x) === i).slice(0, 4);
  return { name, line: [mixed ? PIECE_INFO.mixed : "", own, members.length > 1 ? PIECE_INFO.count(members.length) : ""].filter(Boolean).join(" "), first };
}
