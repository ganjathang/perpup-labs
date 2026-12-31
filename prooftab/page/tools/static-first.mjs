// node tools/static-first.mjs
// Writes the first question of data/answers.json into index.html, where it is read before and without scripts.
// Run it after every change of the answers; a test holds the page to the file.
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { answersFor, askOf, issueUrl } from "../js/plain-model.js";

const START = "<!-- first:start -->\n", END = "<!-- first:end -->";
const file = (path) => new URL(`../${path}`, import.meta.url);

const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const items = (list) => list.map((item) => `<li>${esc(item)}</li>`).join("");
const sentences = (list) => (list.length ? `<div class="pa-more">${list.map((s) => `<p>${esc(s)}</p>`).join("")}</div>` : "");

/** The first question as js/plain.js draws it for the first holding, without the folds that need scripts. */
export function staticFirst(data) {
  const q = data.questions[0], version = q.released, holdings = Object.keys(data.holdings);
  const { mine, others, shared } = answersFor(version, holdings[0]);
  const names = (a) => esc(a.holdings.map((h) => data.holdings[h]).join(" and "));
  const word = (a) => `<b class="pa-word" data-state="${esc(a.state)}">${esc(data.states[a.state])}</b>`;
  const who = mine.holdings.length === holdings.length ? "" : `<span class="pa-who">${mine.state ? `<span class="sr">. For </span>` : ""}${names(mine)}</span>`;
  const verdict = mine.state || who ? `<p class="pa-state${mine.state ? "" : " pa-plain"}">${mine.state ? word(mine) : ""}${who}</p>` : "";
  const other = (a) => (askOf(q, a) && askOf(q, a) !== askOf(q, mine) ? `<p class="pa-asks">${esc(askOf(q, a))}</p>` : "");
  const note = version.note ?? q.note, asks = askOf(q, mine);
  const part = (title, content) => `<div class="pa-part"><h3>${title}</h3>${content}</div>`;
  const issue = (o) => (o.issue ? ` <a class="pa-issue" href="${esc(issueUrl(o.issue) ?? "")}" target="_blank" rel="noopener noreferrer">Issue ${esc(o.issue.split("/")[1])}</a>` : "");
  return [
    `      <details class="pa-q" data-id="${esc(q.id)}" open>`,
    `        <summary><h2 class="pa-title"><span class="pa-n" aria-hidden="true">01</span><span class="pa-ask">${esc(q.question)}</span></h2></summary>`,
    `        <div class="pa-in">`,
    `          <div class="pa-mine">${asks ? `<p class="pa-asks">${esc(asks)}</p>` : ""}${verdict}<p class="pa-lead">${esc(mine.lead.join(" "))}</p></div>`,
    ...others.map((a) => `          <div class="pa-other"><div class="pa-head"><h3>${names(a)}</h3>${a.state ? `<p class="pa-state">${word(a)}</p>` : ""}</div>${other(a)}<p class="pa-short">${esc(a.short)}</p></div>`),
    `          <details class="pa-fold" data-key="details"><summary>Details</summary><div class="pa-body">`,
    `            ${sentences(mine.more)}`,
    ...others.map((a) => `            ${part(names(a), `<div><p>${esc(a.lead.join(" "))}</p>${sentences(a.more)}</div>`)}`),
    ...(shared.length ? [`            <p class="pa-shared">${esc(shared.join(" "))}</p>`] : []),
    ...(note ? [`            <p class="pa-note">${esc(note)}</p>`] : []),
    `            ${part("Assumes", `<ul>${items(version.assumptions)}</ul>`)}`,
    `            ${part("This changes when", `<ul>${items(version.changesWhen)}</ul>`)}`,
    ...(version.open.length ? [`            <p class="pa-next"><b>Next:</b>${version.open.map((o) => ` ${esc(o.text)}${issue(o)}`).join("")}</p>`] : []),
    `          </div></details>`,
    `        </div>`,
    `      </details>`,
  ].join("\n") + "\n";
}

/** The page with that block between its two marks. */
export function withFirst(html, data) {
  const from = html.indexOf(START), to = html.indexOf(END);
  if (from < 0 || to < from) throw new Error("index.html has no marks for the first question");
  return html.slice(0, from + START.length) + staticFirst(data) + html.slice(to);
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const data = JSON.parse(readFileSync(file("data/answers.json"), "utf8"));
  writeFileSync(file("index.html"), withFirst(readFileSync(file("index.html"), "utf8"), data));
}
