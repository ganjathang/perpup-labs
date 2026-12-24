// "What your browser downloaded": one row per file of the check on screen. What arrived, from where and with
// which digest is what the kit reports for each file; origin and links are the page's pins. What neither says is
// shown as unknown.
import { DOWNLOADS as D, fileSize } from "./copy.js";
import { node } from "./dom.js";
import { linkName, linkable } from "./sources.js";

const ROLES = { checker: "checker", "built-in names": "names", "part list": "list", "shared library": "shared", "proof part": "piece", "published program": "other" };

/** The files the kit read for this proof before the check: the checker, the built-in names, the list of pieces. */
export const mainRows = (events, pinnedPieces) => events.map((e) => ({
  role: ROLES[e.role] ?? "other", url: e.url, bytes: e.bytes, sha256: e.sha256, from: e.from, origin: e.origin, links: e.links,
  // The kit refuses a list that names other pieces than the page pins, so an opened proof had exactly these.
  status: e.digest === "same" ? "matched" : e.digest === "different" ? "mismatch" : e.role === "part list" && pinnedPieces ? "listed" : "unpinned",
}));

/**
 * One row per piece. A tick only for a digest the kit found equal, now or in the earlier check it remembers,
 * and only for a fingerprint this page pins. `listed` is proof.files, `events` the file events by piece.
 */
export function pieceRows(listed, events, pinned, run) {
  return listed.map((file, id) => {
    const event = events.get(id), now = run.parts[id]?.state;
    const status = now === "remembered" || event?.from === "remembered" ? "kept"
      : event?.digest === "different" ? "mismatch"
        : event?.digest === "same" ? "matched"
          : now === "failed" ? "missing" : "waiting";
    const got = status === "matched" || status === "mismatch";
    return {
      role: ROLES[file.role] ?? "piece", id, of: listed.length, url: got ? event.url : file.url, origin: file.origin, links: file.links,
      bytes: got ? event.bytes : file.bytes, sha256: got ? event.sha256 : file.sha256, status,
      from: got ? event.from : status === "kept" ? "remembered" : status === "missing" ? "none" : "waiting",
      pinned: pinned?.[id]?.[0] === file.sha256,
    };
  });
}

/** The kit's program files, as far as the browser lists what it loaded. Nothing pins them. */
export function programRows(timings, kit, came) {
  const rows = new Map();
  for (const entry of timings) {
    if (!entry.name.startsWith(kit) || !entry.name.endsWith(".js") || entry.name.slice(kit.length).startsWith("data/")) continue;
    const before = rows.get(entry.name), from = came(entry);
    rows.set(entry.name, {
      role: "program", url: entry.name, bytes: entry.encodedBodySize || before?.bytes, status: "none",
      from: before?.from === "network" || from === "network" ? "network" : from !== "unknown" ? from : before?.from ?? "unknown",
    });
  }
  return [...rows.values()].sort((a, b) => a.url.localeCompare(b.url));
}

/** Bytes that reached this check, by what is known about where they came from. */
export function totals(files) {
  const sum = { network: 0, cache: 0, unknown: 0 };
  for (const { bytes, from } of files) if (bytes && Object.hasOwn(sum, from)) sum[from] += bytes;
  return { ...sum, all: sum.network + sum.cache + sum.unknown };
}

const ORDER = ["checker", "names", "list", "other", "shared", "piece"];
const fileName = (url) => new URL(url).pathname.split("/").pop();
const name = (file) => (file.role === "piece" || file.role === "shared" ? D.names[file.role](file.id + 1, file.of) : file.role === "program" || file.role === "other" ? fileName(file.url) : D.names[file.role]);

function outside(address, label) {
  const mark = node("span", "mark", "↗");
  mark.setAttribute("aria-hidden", "true");
  const a = node("a", "out", label, mark, node("span", "sr", ` ${D.opens}`));
  a.href = address;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  return a;
}

/** A link for each target that is public and pinned, otherwise what the source is, in words. */
function sourceLine(file) {
  const open = (file.links ?? []).filter(linkable);
  if (open.length) return node("p", "src", ...open.map((link) => outside(link.url, D.linked(linkName(link.url)))));
  const words = D.source(file.role, file.origin);
  return words ? node("p", "src", node("span", "", words)) : "";
}

/** A file that has not arrived in this run has no size and no fingerprint of its own yet: both are expected ones. */
export const arrived = (file) => !["waiting", "none", "remembered"].includes(file.from);
export const sizeSaid = (file) => (!file.bytes ? D.unknownSize : arrived(file) ? fileSize(file.bytes) : D.expected(fileSize(file.bytes)));

function row(file, at, all) {
  const first = all.findIndex((other) => other.role === file.role) === at; // the explanation once per kind
  const state = file.status === "matched" || file.status === "kept" ? (file.pinned === false ? D.states.unpinned : D.states[file.status]) : D.states[file.status];
  const facts = [new URL(file.url).host, sizeSaid(file), D.from[file.from] ?? D.from.unknown].join(" · ");
  const li = node("li", "", node("p", "name", name(file)), ...(first ? [node("p", "what", D.what[file.role])] : []), ...(file.role === "checker" && file.origin?.adaptation ? [node("p", "what", D.adapted)] : []), node("p", "facts-line", facts));
  if (state) {
    const p = node("p", "state", state);
    p.dataset.state = file.status === "mismatch" || file.status === "missing" ? "bad" : "";
    li.append(p);
  }
  if (file.role !== "program") li.append(sourceLine(file));
  return li;
}

function technical(file) {
  const facts = [[D.address, file.url], [arrived(file) ? D.sha : D.expectedSha, file.sha256 ?? D.notReported],
    ...Object.entries(file.origin ?? {}).filter(([key, value]) => D.originKeys[key] && typeof value === "string" && key !== "sha256").map(([key, value]) => [D.originKeys[key], value])];
  return node("li", "", node("p", "name", name(file)), node("dl", "", ...facts.map(([k, v]) => node("div", "", node("dt", "", k), node("dd", "", node("code", "", v))))));
}

/** The one tick line of a group of pieces: a tick only when every piece has one. */
export function groupState(files) {
  if (files.some((f) => f.status === "mismatch" || f.status === "missing")) return "bad";
  const good = files.filter((f) => (f.status === "matched" || f.status === "kept") && f.pinned);
  if (good.length < files.length) return { some: good.length };
  return files.some((f) => f.status === "kept") ? "kept" : "matched";
}

/** The rows in order. With `compact`, shared pieces and proof pieces each fold into one row that opens. */
function listed(files, compact) {
  const items = files.map(row);
  if (!compact) return items;
  return files.flatMap((file, at) => {
    const group = D.group[file.role] ? files.filter((f) => f.role === file.role) : [];
    if (group.length < 2) return [items[at]];
    if (group[0] !== file) return [];
    const state = groupState(group);
    const line = node("span", "state", typeof state === "string" ? D.group[state] : D.group.some(state.some, group.length));
    line.dataset.state = state === "bad" ? "bad" : "";
    const total = fileSize(group.reduce((n, f) => n + f.bytes, 0));
    const size = node("span", "facts-line", group.every(arrived) ? total : D.expected(total));
    const el = fold(file.role, [node("span", "name", D.group[file.role](D.group.pieces(group.map((f) => f.id)))), size, line]);
    el.append(node("ul", "files", ...items.slice(at, at + group.length)));
    return [node("li", "", el)];
  });
}

const fold = (key, title, ...children) => {
  const el = node("details", "more", node("summary", "", ...[title].flat()), ...children);
  el.dataset.key = key;
  return el;
};

let drawn = "";

/** Redraws only when something changed, and keeps what was open and focused. */
export function drawDownloads(root, { files, complete, compact }) {
  const signature = JSON.stringify([files, complete, compact]);
  if (signature === drawn) return;
  drawn = signature;
  const open = new Set([...root.querySelectorAll("details[open]")].map((el) => el.dataset.key));
  const held = root.contains(document.activeElement) ? document.activeElement.closest("details.more")?.dataset.key : undefined;
  const sum = totals(files);
  const split = ["network", "cache", "unknown"].filter((k) => sum[k]).map((k) => D.split[k](fileSize(sum[k])));
  const programs = files.filter((f) => f.role === "program");
  root.replaceChildren(
    node("p", "legend", D.legend),
    node("ul", "files", ...listed(files.filter((f) => f.role !== "program").sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role)), compact)),
    ...(programs.length ? [fold("programs", D.programs(programs.length), node("ul", "files", ...programs.map(row)))] : []),
    node("p", "total", D.total(fileSize(sum.all), split.length === 1 ? D.all[["network", "cache", "unknown"].find((k) => sum[k])] : split.join(", "), split.length === 1)),
    ...(complete ? [node("p", "upload", D.nothingUp)] : []),
    node("p", "legend", D.besides),
    fold("technical", D.technical, node("ul", "files", ...files.map(technical))),
  );
  for (const el of root.querySelectorAll("details.more")) {
    el.open = open.has(el.dataset.key);
    if (el.dataset.key === held) el.querySelector("summary").focus({ preventScroll: true });
  }
}

export const forgetDrawn = () => { drawn = ""; };
