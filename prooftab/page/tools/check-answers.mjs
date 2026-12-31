// node tools/check-answers.mjs <perpup-protocol checkout>
// Holds data/answers.json to its sources. The page's own files are checked first, then every theorem, test, command,
// file and account field at the commit that the answers name. The checkout may stand anywhere: files are read out of
// that commit with git. It fails with one line for each problem.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { DEPLOYED } from "../js/deployed.js";
import { PINS } from "../js/pins.js";
import { QUESTIONS } from "../js/questions.js";
import { ACCOUNTS, CONFIG } from "./record-reads.mjs";

export const LABELS = ["Proven in Lean", "Verified on-chain", "Simulated", "Build matched", "Proved by its author", "Open"];
/** A statement of the trading engine's own proofs: credited, and said not to be checked here. */
const BY_AUTHOR = "Proved by its author";
export const STATES = ["yes", "no", "partly", "open"];
/** What a visitor reads first is one clear verdict and at most two sentences. The next version is told in one line. */
export const VERDICTS = ["yes", "no"];
/** A heading that asks yes or no gets a verdict. Any other heading is answered by the first sentence. */
export const asksVerdict = (question) => /^(Can|Is|Are|Do|Does)\b/.test(question ?? "");
export const HOLDINGS = ["trading", "curve", "pool"];
export const IDS = ["disappear", "money", "rules", "backing", "leave", "price", "loss", "proved", "build"];
const VERSIONS = { released: "protocol/generations/g0003", next: "protocol/generations/g0004" };
const LEDGER = ["holders_covered", "unpaid_is", "collected_le", "lots_apart"];
const EXITS_README = `${VERSIONS.next}/README.md`;
const COMMANDS_FILE = `${VERSIONS.next}/client/exits.mjs`;
/** A visitor reads a lead first, on a phone. */
const LEAD_WORDS = 56, SENTENCE_WORDS = 26, SHORT_WORDS = 28;
export const KINDS = ["sequence", "choose"];
/** The steps that end a market, in the only order that the programs take. */
const END_ORDER = ["wind-down", "clear", "resolve", "claim", "redeem"];
const CLIENT = `${VERSIONS.next}/client`;
const RELEASED_FILE = `${CLIENT}/released.mjs`;
export const SIGNERS = ["you", "anyone"];
const PORTFOLIO_FILE = `${CLIENT}/portfolio-commands.mjs`, POOL_FILE = `${CLIENT}/pool-commands.mjs`, RELEASED_END = `${CLIENT}/released-end.mjs`;
const BOTH = {
  sell: [COMMANDS_FILE, "sell({"], reopen: [COMMANDS_FILE, "reopen({"], withdraw: [PORTFOLIO_FILE, ".withdraw(site"], close: [PORTFOLIO_FILE, "line.trade(site"],
  refresh: [PORTFOLIO_FILE, "return refresh(site"],
};
/** Where the client builds the instruction of each command: the file and how the call begins. */
export const BUILT = {
  next: {
    ...BOTH, clear: [PORTFOLIO_FILE, "core.clearPosition("], liquidate: [PORTFOLIO_FILE, "[liquidation("], claim: [PORTFOLIO_FILE, "core.claimResolved("],
    "wind-down": [PORTFOLIO_FILE, "core.startWindDown("], resolve: [PORTFOLIO_FILE, "core.resolveMarket("],
    "request-redeem": [POOL_FILE, "lp.requestRedeem("], execute: [POOL_FILE, "lp.executeRequest("], cancel: [POOL_FILE, "lp.cancelRequest("],
    collect: [POOL_FILE, "lp.collectRequest("], "settle-fees": [POOL_FILE, "lp.settleFees("], "settle-locked": [POOL_FILE, "lp.settleLocked("],
    "collect-locked": [POOL_FILE, "lp.collectLocked("], redeem: [POOL_FILE, "lp.redeemResolved("],
  },
  released: {
    ...BOTH, clear: [RELEASED_END, "core.clearPosition("], claim: [RELEASED_END, "core.claimResolved("], "wind-down": [RELEASED_END, "core.startWindDown("],
    resolve: [RELEASED_END, "core.resolveMarket("], "settle-fees": [RELEASED_END, "lp.settleFees("], "settle-locked": [RELEASED_END, "lp.settleLocked("],
    redeem: [RELEASED_END, "lp.redeemResolved("], "request-redeem": [RELEASED_FILE, "lp.requestRedeem("], execute: [RELEASED_FILE, "lp.executeLpRequest("],
    cancel: [RELEASED_FILE, "lp.cancelLpRequest("], collect: [RELEASED_FILE, "lp.collectRequest("], "collect-locked": [RELEASED_FILE, "lp.collectLocked("],
  },
};
const REGISTER = `${VERSIONS.released}/sources/register/PerpUpG0003/Register`;
const MANIFEST = "protocol/devnet/releases/2026-12-24-g0003-devnet.json";
const BRINGUP = "protocol/devnet/releases/2026-12-24-g0003-bringup.json";
/** The last opcode of the released Register. */
const LAST_OPCODE = 12;

const load = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));
export const loadAll = () => ({ answers: load("data/answers.json"), reads: load("data/recorded-reads.json"), words: load("data/answer-words.json"), checked: load("data/questions.json") });

const isModel = (ref) => /(Model|LpLedger)\.lean$/.test(ref.file) || (ref.file.endsWith("LpReach.lean") && LEDGER.includes(ref.name));
/** The names that the check of one of the ten questions holds. */
export const tile = (n) => {
  const question = QUESTIONS.find((q) => q.id === n);
  const entry = question && PINS.entries[question.pack];
  return entry ? [entry.theorem, ...Object.keys(entry.also ?? {})].map((name) => name.split(".").at(-1)) : [];
};
export const tilesWith = (name) => QUESTIONS.map((q) => q.id).filter((n) => tile(n).includes(name));

const versions = (data) => data.questions.flatMap((q) => Object.keys(VERSIONS).map((v) => ({ at: `${q.id}.${v}`, id: q.id, v, heading: q.question, asks: q.asks, ...q[v] })));
const lines = (data) => versions(data).flatMap((v) => (v.evidence ?? []).map((line, i) => ({ at: `${v.at}.evidence[${i}]`, v: v.v, line })));

const ways = (data) => data.exits.flatMap((e) => Object.keys(VERSIONS).map((v) => ({ at: `exits.${e.id}.${v}`, v, name: e.name, state: e.state, way: e[v] ?? {} })));

/** Every piece of text a visitor reads, with where it stands. */
export function plainText(data) {
  const out = [];
  const add = (at, ...texts) => texts.flat().filter((t) => t !== undefined).forEach((text) => out.push({ at, text }));
  add("labels", Object.values(data.states), Object.values(data.holdings), Object.values(data.versions));
  data.questions.forEach((q) => add(q.id, q.question, q.asks, q.note));
  for (const v of versions(data)) {
    add(v.at, v.notice, v.line, v.note, v.changesWhen ?? [], v.assumptions ?? [], (v.open ?? []).map((o) => o.text));
    for (const answer of v.answers ?? []) add(v.at, answer.asks, answer.short, answer.lead, answer.more);
  }
  for (const { at, line } of lines(data)) add(at, line.text, line.scope);
  for (const p of [...data.powers.operator, ...data.powers.others]) add(`powers.${p.id}`, p.holder, p.what, p.bound);
  for (const p of data.powers.otherInstructions) add(`powers.${p.instruction}`, p.why);
  for (const { at, name, way } of ways(data)) add(at, name, way.needs, (way.steps ?? []).flatMap((s) => [s.text, s.when]), way.after);
  return out;
}

const oneSentence = (text) => /^[A-Z].*\.$/s.test(text) && !/[.!?]\s+[A-Z]/.test(text);
const ISSUE = /^ganjathang\/perpup-(protocol|labs)#\d+$/;

const wordsIn = (text) => text.trim().split(/\s+/).length;
const names = (text, word) => new RegExp(`(?<![\\w-])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\w-])`, "i").test(text);

/** What a visitor reads first is short and without the words of the programs. */
function checkFirst(at, a, terms, problem) {
  const lead = a.lead ?? [];
  if (wordsIn(lead.join(" ")) > LEAD_WORDS) problem(`${at}: a lead of ${wordsIn(lead.join(" "))} words, ${LEAD_WORDS} are allowed`);
  for (const text of lead) if (wordsIn(text) > SENTENCE_WORDS) problem(`${at}: a sentence of ${wordsIn(text)} words, ${SENTENCE_WORDS} are allowed: "${text}"`);
  if (a.short && wordsIn(a.short) > SHORT_WORDS) problem(`${at}: a short sentence of ${wordsIn(a.short)} words, ${SHORT_WORDS} are allowed: "${a.short}"`);
  for (const text of [...lead, a.short ?? ""]) for (const word of terms) if (names(text, word)) problem(`${at}: "${word}" belongs in the details: "${text}"`);
}

/** The first answer of the released version carries no warning. */
function checkCalm(at, a, warnings, problem) {
  for (const text of [...(a.lead ?? []), a.short ?? ""]) for (const word of warnings) if (names(text, word)) problem(`${at}: "${word}" is a warning, say the step or move it to the details: "${text}"`);
}

/**
 * A loss is called limited by a theorem, or by a line that says it was read in the source and that no theorem states it.
 * The released heading asks whether one can lose more, so its limit is a "no"; the next version keeps the earlier "yes".
 */
function checkLimit(v, problem) {
  const limited = v.v === "released" ? "no" : "yes";
  for (const h of (v.answers ?? []).filter((a) => a.state === limited).flatMap((a) => a.holdings)) {
    const about = (v.evidence ?? []).filter((l) => !l.holdings || l.holdings.includes(h));
    if (about.some((l) => l.label === "Proven in Lean" && l.holdings?.includes(h))) continue;
    if (!about.some((l) => l.label === "Open" && /read in the source/i.test(l.scope) && /no theorem states it/i.test(l.scope))) problem(`${v.at}: "${limited}" for ${h} needs an open line that says it was read in the source and that no theorem states it`);
  }
}

function checkWay({ at, name, state, way }, problem) {
  if (!name || !state) problem(`${at}: name and state are needed`);
  if (!way.needs) problem(`${at}: needs is missing`);
  if (!KINDS.includes(way.kind)) problem(`${at}: unknown kind "${way.kind}"`);
  for (const key of ["commands", "waitsFor", "cannot", "note"]) if (key in way) problem(`${at}: ${key} is of the earlier shape`);
  const steps = way.steps ?? [];
  if (!steps.length) problem(`${at}: a step is needed`);
  if (way.kind === "choose" && steps.length < 2) problem(`${at}: a choice needs two steps`);
  for (const s of steps) if (!SIGNERS.includes(s.signer)) problem(`${at}: ${s.command} needs a signer, "you" or "anyone"`);
  // One text for every step hides who signs which.
  if (steps.some((s) => s.signer === "you") && /anyone can send (these|each|every|all|them)/i.test([way.needs, way.after].join(" "))) problem(`${at}: not anyone can send a step that you sign`);
  const order = steps.map((s) => s.command);
  if (new Set(order).size !== order.length) problem(`${at}: a command stands twice`);
  for (const s of steps) if (!s.command || !s.text) problem(`${at}: a step needs a command and a text`);
  if (order.includes("execute") && order.includes("cancel") && way.kind !== "choose") problem(`${at}: execute and cancel are a choice, not a sequence`);
  const ends = order.filter((command) => END_ORDER.includes(command));
  if (ends.join() !== END_ORDER.filter((command) => ends.includes(command)).join()) problem(`${at}: the end of a market goes ${END_ORDER.join(", ")}, not ${ends.join(", ")}`);
  if (order.includes("claim") && !order.includes("resolve")) problem(`${at}: a claim needs the resolved market`);
}

function checkAnswer(v, terms, warnings, problem) {
  const covered = (v.answers ?? []).flatMap((a) => a.holdings);
  if (covered.length !== HOLDINGS.length || !HOLDINGS.every((h) => covered.includes(h))) problem(`${v.at}: every holding needs exactly one answer, found ${covered.join(", ")}`);
  for (const a of v.answers ?? []) {
    checkFirst(v.at, a, terms, problem);
    if (v.v === "released") checkCalm(v.at, a, warnings, problem);
    const verdict = v.v === "released" && !asksVerdict(v.heading) ? "none" : "one";
    if (verdict === "none" && a.state !== undefined) problem(`${v.at}: "${v.heading}" asks no yes or no, so the first sentence answers and no verdict stands`);
    if (verdict === "none" && (a.asks ?? v.asks) !== undefined) problem(`${v.at}: a question beside the answer needs a verdict`);
    if (verdict === "one" && !STATES.includes(a.state)) problem(`${v.at}: unknown state "${a.state}"`);
    if (!a.lead?.length || a.lead.length > 3) problem(`${v.at}: ${a.lead?.length ?? 0} lead sentences, one to three are allowed`);
    if (v.v === "released" && !VERDICTS.includes(a.state) && STATES.includes(a.state)) problem(`${v.at}: "${a.state}" is no verdict, narrow the question until the answer is yes or no`);
    if (a.asks !== undefined && !/^[A-Z].*\?$/.test(a.asks)) problem(`${v.at}: what a state answers is a question: "${a.asks}"`);
    for (const text of [...(a.lead ?? []), ...(a.more ?? [])]) if (!oneSentence(text)) problem(`${v.at}: not one sentence: "${text}"`);
  }
  // Where holdings get different answers, the ones not chosen are told in one sentence each.
  if ((v.answers ?? []).length > 1) for (const a of v.answers) if (!a.short || !oneSentence(a.short)) problem(`${v.at}: ${a.holdings.join(", ")} needs one short sentence`);
  if (!Array.isArray(v.open)) problem(`${v.at}: open is missing`);
  for (const key of ["changesWhen", "assumptions", "evidence"]) if (!v[key]?.length) problem(`${v.at}: ${key} is missing`);
  if (v.id === "loss") checkLimit(v, problem);
  if (v.v === "next" && !v.notice?.includes("not deployed")) problem(`${v.at}: it has to say that it is not deployed`);
  if (v.v === "next" && (!v.line || !oneSentence(v.line) || wordsIn(v.line) > SENTENCE_WORDS)) problem(`${v.at}: the next version is told in one short line`);
  // What comes next is said as the step itself, not as what is missing.
  for (const o of v.open ?? []) if (!/^[A-Z][a-z]+ .*\.$/.test(o.text ?? "") || !oneSentence(o.text) || /\b(not|no|never)\b/i.test(o.text)) problem(`${v.at}: say the next step: "${o.text}"`);
}

/** The day of the recorded read, as the scope of a line says it. */
export const readDay = (reads) => {
  const time = new Date(reads.time);
  const part = (options) => new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" }).format(time);
  return `${part({ day: "numeric" })} ${part({ month: "long" })} ${part({ year: "numeric" })}`;
};

function checkLine({ at, v, line }, reads, problem) {
  const labels = [line.label, line.labels, line.kind].flat().filter((x) => x !== undefined);
  if (labels.length !== 1 || typeof line.label !== "string") return problem(`${at}: exactly one label is needed, found ${labels.length}`);
  if (!LABELS.includes(line.label)) return problem(`${at}: unknown label "${line.label}"`);
  if (!line.text || !line.scope) problem(`${at}: text and scope are needed`);
  if ((line.holdings ?? []).some((h) => !HOLDINGS.includes(h))) problem(`${at}: unknown holding`);
  if (line.issue && !ISSUE.test(line.issue)) problem(`${at}: unknown issue "${line.issue}"`);
  const refs = line.refs ?? [];
  const theorems = refs.filter((r) => r.kind === "theorem");
  const saysModel = /\bmodel\b/i.test(`${line.text} ${line.scope}`);
  if (typeof line.model !== "boolean") problem(`${at}: model has to be true or false`);
  if (line.model && !saysModel) problem(`${at}: a statement about a model does not say so`);
  if (line.label === "Proven in Lean" && theorems.some(isModel) && !line.model) problem(`${at}: ${theorems[0].name} is about a model and the line does not say so`);
  if (v === "next" && (line.label === "Verified on-chain" || line.label === "Build matched")) problem(`${at}: nothing of the next version is deployed`);
  if (line.label === "Proven in Lean") checkProven(at, v, line, theorems, problem);
  else if (line.question !== undefined) problem(`${at}: only a proven line names a question`);
  if (line.label === "Verified on-chain") {
    const wanted = Object.entries(line.reads ?? {});
    if (!wanted.length) problem(`${at}: a read is needed`);
    if (!line.scope?.includes(readDay(reads))) problem(`${at}: a read is of one day, say "${readDay(reads)}"`);
    for (const [id, value] of wanted) {
      const read = reads.reads.find((r) => r.id === id);
      if (!read) problem(`${at}: no recorded read "${id}"`);
      else if (read.value !== value) problem(`${at}: ${id} was read as ${read.value}, the line rests on ${value}`);
    }
  }
  if (line.label === "Simulated" && !refs.some((r) => r.kind === "test" || r.kind === "case")) problem(`${at}: name what was run`);
  if ((line.label === "Build matched" || line.label === "Open" || line.label === BY_AUTHOR) && !refs.length) problem(`${at}: a reference is needed`);
  if (line.label === BY_AUTHOR && !/not checked on this page/.test(line.text ?? "")) problem(`${at}: a statement of its author says "not checked on this page"`);
  if (line.label === BY_AUTHOR && !/percolator-lean by Anatoly Yakovenko/.test(line.scope ?? "")) problem(`${at}: a statement of its author carries the credit`);
  if (line.label === BY_AUTHOR && v === "next") problem(`${at}: the credit is recorded for the released version only`);
}

function checkProven(at, v, line, theorems, problem) {
  if (line.question === undefined) problem(`${at}: say which question checks it, or null`);
  if (line.tenQuestions) return;
  if (theorems.length !== 1) return problem(`${at}: a proven line names exactly one theorem`);
  const { name } = theorems[0];
  const found = tilesWith(name);
  for (const n of [line.question, line.earlierQuestion]) {
    if (n !== null && n !== undefined && !found.includes(n)) problem(`${at}: question ${n} does not check ${name}`);
  }
  if (v === "next" && (line.question || line.earlierQuestion)) problem(`${at}: the page checks no theorem of the next version`);
  if (v === "released" && found.length && !line.question && !line.earlierQuestion) problem(`${at}: the page checks ${name} in question ${found[0]}`);
}

/** What can be checked without the sources of the programs. */
export function checkAnswers({ answers: data, reads, words, checked }) {
  const problems = [];
  const problem = (text) => problems.push(text);
  if (data.questions.map((q) => q.id).join() !== IDS.join()) problem("the nine questions are not the nine, in order");
  if (Object.keys(data.states).join() !== STATES.join()) problem("the states are not yes, no, partly, open");
  if (data.commits.checkedProofs !== checked.revision) problem("the commit of the checked proofs is not the one of data/questions.json");
  if (data.commits.builtPrograms !== DEPLOYED.sourceCommit) problem("the commit of the built programs is not the one of js/deployed.js");
  if (!/^[0-9a-f]{40}$/.test(data.commits.evidence.commit)) problem("the commit of the evidence is not a full commit");
  for (const key of ["network", "slot", "time", "recordedBy"]) if (!reads[key]) problem(`data/recorded-reads.json: ${key} is missing`);
  for (const read of reads.reads) if (!read.account || !read.field || read.value === undefined) problem(`data/recorded-reads.json: ${read.id} is incomplete`);
  for (const v of versions(data)) checkAnswer(v, words.notInLeads, words.notInFirst ?? [], problem);
  for (const entry of ways(data)) checkWay(entry, problem);
  for (const entry of lines(data)) checkLine(entry, reads, problem);
  for (const { at, text } of plainText(data)) {
    if (text.includes("\u2014")) problem(`${at}: a long dash: "${text}"`);
    for (const { word } of words.words) {
      if (names(text, word)) problem(`${at}: "${word}" promises too much: "${text}"`);
    }
  }
  return problems;
}

/** Every reference of the file, with where it stands. */
export function references(data) {
  return [
    ...lines(data).flatMap(({ at, line }) => (line.refs ?? []).map((ref) => ({ at, ref }))),
    ...[...data.powers.operator, ...data.powers.others].flatMap((p) => p.refs.map((ref) => ({ at: `powers.${p.id}`, ref }))),
    ...ways(data).flatMap(({ at, way }) => (way.refs ?? []).map((ref) => ({ at, ref }))),
  ];
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const flat = (s) => s.replace(/\s+/g, " ");
export const declares = (source, name) => new RegExp(`^(?:private |protected )?theorem (?:[\\w.]+\\.)?${escape(name)}(?![\\w'])`, "m").test(source);

/** The command names of the client: the keys of `OPTIONS` in exits.mjs. */
export function commandsOf(source) {
  const block = source.match(/export const OPTIONS = \{(.*?)\n\};/s)?.[1] ?? "";
  return [...block.matchAll(/(?:^\s*|\], )'?([a-z-]+)'?: \[/gm)].map((m) => m[1]);
}

/** The commands that the client takes for a released coin: `RELEASED_COMMANDS` with the lists it spreads, and the two of the curve. */
export function releasedCommandsOf(source) {
  const list = (name) => source.match(new RegExp(`\\b${name} = \\[([^\\]]*)\\]`))?.[1] ?? "";
  const quoted = (text) => [...text.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
  const all = list("RELEASED_COMMANDS");
  return ["sell", "reopen", ...quoted(all), ...[...all.matchAll(/\.\.\.(\w+)/g)].flatMap((m) => quoted(list(m[1])))];
}

/**
 * Who signs what a call of the client builds: "you" where the wallet stands in it as the user, holder, owner, taker or
 * caller of the record, "anyone" where it only pays or is not named. Null without such a call.
 */
export function signerOf(source, call) {
  const found = [];
  for (let at = source.indexOf(call); at >= 0; at = source.indexOf(call, at + 1)) {
    let depth = 0, end = at + call.indexOf("(");
    do { depth += { "(": 1, ")": -1 }[source[end]] ?? 0; end += 1; } while (depth > 0 && end < source.length);
    found.push(/\b(user|holder|owner|caller): wallet\b|\btaker, wallet\b/.test(source.slice(at, end)) ? "you" : "anyone");
  }
  return found.length ? (found.includes("you") ? "you" : "anyone") : null;
}

/**
 * Whether a command finds its request only among those of the signing wallet. The program may let anyone send it; the
 * client then still sends it for that wallet only.
 */
export function ownRecordOnly(source, command) {
  const own = source.match(new RegExp(`\\n  '?${command}'?: async [^\\n]*\\{\\n([\\s\\S]*?)\\n  \\},`))?.[1];
  if (own !== undefined) return /\brequestOf\(site, node, wallet\b/.test(own);
  // The released line picks the request once for collect, execute and cancel.
  const shared = source.split("const state = command === 'collect'")[1] ?? "";
  return shared.includes("mine(site, node, wallet, key, 'request')") && shared.includes(`command === '${command}'`);
}

/** State, command and wait of the table "What leaves how". */
export function exitStates(readme) {
  const table = readme.split("### What leaves how")[1]?.split("\n### ")[0] ?? "";
  return table.split("\n").filter((row) => row.startsWith("|")).slice(2).map((row) => {
    const cells = row.split("|").map((c) => c.trim());
    return { state: cells[1].replace(/\s*\(.*\)$/, ""), commands: cells[3], waits: cells[4] ?? "" };
  });
}

function checkRef({ at, ref }, { read, reads, commands }, problem) {
  if (ref.kind === "command") {
    if (!commands.includes(ref.name)) problem(`${at}: the client has no command "${ref.name}"`);
    return;
  }
  const source = read(ref.file);
  if (source === null) return problem(`${at}: ${ref.file} does not exist`);
  if (ref.kind === "theorem" && !declares(source, ref.name)) problem(`${at}: ${ref.file} declares no theorem ${ref.name}`);
  if (ref.kind === "test" && !new RegExp(`\\bfn ${escape(ref.name)}\\b`).test(source)) problem(`${at}: ${ref.file} has no test ${ref.name}`);
  if (ref.kind === "case" && !source.includes(`s.group = "${ref.name}"`)) problem(`${at}: ${ref.file} has no case ${ref.name}`);
  if (ref.kind === "file" && ref.contains && !flat(source).includes(flat(ref.contains))) problem(`${at}: ${ref.file} does not say "${flat(ref.contains)}"`);
  if (ref.kind === "field") {
    if (!new RegExp(`(\\babbrev ${escape(ref.name)}\\b|"${escape(ref.name)}"\\s*:)`).test(source)) problem(`${at}: ${ref.file} has no field ${ref.name}`);
    if (ref.read && !reads.reads.some((r) => r.id === ref.read)) problem(`${at}: no recorded read "${ref.read}"`);
  }
  if (!["theorem", "test", "case", "file", "field"].includes(ref.kind)) problem(`${at}: unknown kind of reference "${ref.kind}"`);
}

/** A line says which question checks its theorem only where the page checks this very statement. */
function checkStatements(data, checked, read, problem) {
  const statements = Object.values(checked.entries).flatMap((e) => e.theorems);
  for (const { at, v, line } of lines(data)) {
    const ref = line.refs?.find((r) => r.kind === "theorem");
    if (v !== "released" || line.label !== "Proven in Lean" || !ref) continue;
    const shown = statements.find((t) => t.name.endsWith(`.${ref.name}`));
    if (!shown) continue;
    const same = flat(read(ref.file) ?? "").includes(flat(shown.source));
    if (line.question && !same) problem(`${at}: question ${line.question} checks another statement of ${ref.name}`);
    if (line.earlierQuestion && same) problem(`${at}: question ${line.earlierQuestion} checks this very statement of ${ref.name}`);
  }
}

function checkPowers(data, read, problem) {
  const program = read(`${REGISTER}/Program.lean`) ?? "";
  const listed = [...data.powers.operator.filter((p) => p.opcode !== undefined), ...data.powers.otherInstructions];
  const codes = listed.map((p) => p.opcode).sort((a, b) => a - b);
  if (codes.join() !== Array.from({ length: LAST_OPCODE + 1 }, (_, i) => i).join()) problem(`powers: the instructions are not 0 to ${LAST_OPCODE}: ${codes.join()}`);
  if (!program.includes(`op <= ${LAST_OPCODE} then runGovernance`)) problem("powers: the Register takes other instructions than the list");
  for (const p of listed) if (!new RegExp(`\\b${p.instruction}\\b`).test(program + (read(`${REGISTER}/Governance.lean`) ?? ""))) problem(`powers: no instruction ${p.instruction}`);
}

function checkExits(data, read, problem) {
  const rows = exitStates(read(EXITS_README) ?? "");
  if (!rows.length) return problem(`exits: ${EXITS_README} has no table "What leaves how"`);
  for (const row of rows) if (!data.exits.some((e) => e.state === row.state)) problem(`exits: the state "${row.state}" is missing`);
  for (const e of data.exits) {
    const row = rows.find((r) => r.state === e.state);
    if (!row) { problem(`exits.${e.id}: the table has no state "${e.state}"`); continue; }
    const steps = e.next.steps.map((s) => s.command);
    // The wait of a row names the steps that end the market, "the listed blockers" among them.
    const ending = /`(wind-down|resolve)`/.test(row.commands + row.waits) ? ["wind-down", "clear", "liquidate", "resolve", "claim", "settle-locked"] : [];
    const named = [...row.commands.matchAll(/`([a-z-]+)[^`]*`/g)].map((m) => m[1]);
    for (const command of steps) if (!named.includes(command) && !ending.includes(command)) problem(`exits.${e.id}: the table does not name ${command} for this state`);
    for (const command of named) if (!steps.includes(command)) problem(`exits.${e.id}: the table names ${command}, the steps do not`);
  }
}

/** What needs the sources. `read(path)` gives a file at the commit of the evidence, or null. */
export function checkSources({ answers: data, reads, checked }, read) {
  const problems = [];
  const problem = (text) => problems.push(text);
  const commands = ["status", ...commandsOf(read(COMMANDS_FILE) ?? "")];
  for (const entry of references(data)) checkRef(entry, { read, reads, commands }, problem);
  checkStatements(data, checked, read, problem);
  checkPowers(data, read, problem);
  checkExits(data, read, problem);
  const released = releasedCommandsOf(read(RELEASED_FILE) ?? "");
  for (const { at, v, way } of ways(data)) {
    for (const { command, signer } of way.steps ?? []) {
      const [file, call] = BUILT[v][command] ?? [];
      const source = file ? read(file) ?? "" : "";
      const built = file ? signerOf(source, call) : null;
      const signs = built !== null && ownRecordOnly(source, command) ? "you" : built;
      if (signs === null) problem(`${at}: who signs "${command}" is not found in the client`);
      else if (signs !== signer) problem(`${at}: "${command}" is signed by ${signs}, the step says ${signer}`);
      if (!commands.includes(command)) problem(`${at}: the client has no command "${command}"`);
      else if (v === "released" && !released.includes(command)) problem(`${at}: the client does not send "${command}" for the released version`);
    }
  }
  const layout = read(`${REGISTER}/Layout.lean`) ?? "";
  for (const [name, offset] of Object.entries(CONFIG)) {
    if (!new RegExp(`abbrev ${name}\\s*:\\s*UInt64 := ${offset}\\b`).test(layout)) problem(`record-reads: ${name} does not stand at ${offset} in the Register's layout`);
  }
  const manifest = JSON.parse(read(MANIFEST) ?? "{}");
  if (manifest.sourceCommit !== data.commits.builtPrograms) problem("the release record names another commit for the built programs");
  if (manifest.dexVault !== ACCOUNTS.vault || manifest.quoteMint !== ACCOUNTS.quoteMint) problem("record-reads: the release record names another vault or quote token");
  const bringup = read(BRINGUP) ?? "{}";
  if (JSON.parse(bringup).accounts?.register !== ACCOUNTS.register) problem("record-reads: the setup record names another settings account of the Register");
  return problems;
}

/** Reads files out of one commit of a checkout. */
export function commitReader(checkout, commit) {
  const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  git("cat-file", "-e", `${commit}^{commit}`);
  return (path) => {
    try { return git("show", `${commit}:${path}`); } catch { return null; }
  };
}

/** The proofs that the answers cite have to be about the program source that was built. */
export function changedSources(checkout, built, evidence) {
  const paths = ["curve", "feed", "policy", "register", "verifier", "wrapper"].map((p) => `${VERSIONS.released}/sources/${p}/PerpUpG0003`);
  return execFileSync("git", ["-C", checkout, "diff", "--name-only", built, evidence, "--", ...paths], { encoding: "utf8" }).trim();
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const checkout = process.argv[2];
  if (!checkout) {
    console.error("usage: node tools/check-answers.mjs <perpup-protocol checkout>");
    process.exit(2);
  }
  const all = loadAll();
  const { evidence, builtPrograms } = all.answers.commits;
  const problems = [...checkAnswers(all), ...checkSources(all, commitReader(checkout, evidence.commit))];
  const changed = changedSources(checkout, builtPrograms, evidence.commit);
  if (changed) problems.push(`the program source changed between the build and the evidence: ${changed.replaceAll("\n", ", ")}`);
  for (const text of problems) console.error(text);
  console.log(problems.length ? `${problems.length} problems` : `answers agree with ${evidence.commit.slice(0, 7)}: ${references(all.answers).length} references`);
  process.exit(problems.length ? 1 : 0);
}
