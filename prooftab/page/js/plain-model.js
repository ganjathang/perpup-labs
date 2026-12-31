// What the nine plain answers say, and in which order, for one holding. No screen here: js/plain.js draws it, and
// every word comes from data/answers.json.

/** The chosen holding first, the others after it in their usual order. */
export const holdingOrder = (holdings, chosen) => [chosen, ...Object.keys(holdings).filter((h) => h !== chosen)];

/** A sentence that every answer of a question repeats is said once, below them. */
export function answersFor(version, chosen) {
  const { answers } = version;
  const all = answers.map((a) => ({ ...a, more: a.more ?? [] }));
  const shared = all.length > 1 ? all[0].more.filter((s) => all.every((a) => a.more.includes(s))) : [];
  const own = all.map((a) => ({ ...a, more: a.more.filter((s) => !shared.includes(s)) }));
  const mine = own.find((a) => a.holdings.includes(chosen));
  return { mine, others: own.filter((a) => a !== mine), shared };
}

/** The narrower question that a verdict answers. Without a verdict there is none. */
export const askOf = (q, a) => (a.state ? a.asks ?? q.asks : undefined);

/** The lines about the chosen holding, or about all of them, come first. The number is the line's place in the file. */
export function linesFor(version, chosen) {
  const lines = version.evidence.map((line, at) => ({ line, at }));
  const about = ({ line }) => !line.holdings || line.holdings.includes(chosen);
  return [...lines.filter(about), ...lines.filter((entry) => !about(entry))];
}

/** Where a proven line is checked: in one of the ten, in an earlier form, in all ten, or not on this page. */
export function proofOfLine(line) {
  if (line.label !== "Proven in Lean") return null;
  if (line.tenQuestions) return { kind: "ten" };
  if (line.question) return { kind: "tile", id: line.question };
  if (line.earlierQuestion) return { kind: "earlier", id: line.earlierQuestion };
  return { kind: "none" };
}

/** The exits, those of the chosen holding first. */
export const exitsFor = (exits, holdings, chosen) => {
  const order = holdingOrder(holdings, chosen);
  return [...exits].sort((a, b) => order.indexOf(a.holding) - order.indexOf(b.holding));
};

/** One exit as one version gives it: what the row says for every version, overridden by what it says for this one. */
export function wayOf(exit, versionKey) {
  const way = { ...exit, ...exit[versionKey] };
  return { name: way.name ?? way.state, needs: way.needs, kind: way.kind, steps: way.steps ?? [], after: way.after };
}

/** Every power under the one who holds it, in the order of the file. */
export function powersByHolder({ operator, others }) {
  const by = new Map();
  for (const power of [...operator, ...others]) by.set(power.holder, [...(by.get(power.holder) ?? []), power]);
  return [...by];
}

export function issueUrl(issue) {
  const [, repository, number] = issue.match(/^(ganjathang\/perpup-(?:protocol|labs))#(\d+)$/) ?? [];
  return repository ? `https://github.com/${repository}/issues/${number}` : undefined;
}

/** Source links lead to this repository and nowhere else, whatever the data names. */
export const REPOSITORY = "https://github.com/ganjathang/perpup-protocol";
const isCommit = (sha) => typeof sha === "string" && /^[0-9a-f]{40}$/.test(sha);
const isPath = (path) => typeof path === "string" && /^[\w@-][\w.@/-]*$/.test(path) && !path.split("/").includes("..");

export const fileUrl = (commit, path, kind = "blob") => (isCommit(commit) && isPath(path) ? `${REPOSITORY}/${kind}/${commit}/${path}` : undefined);
export const commitUrl = (sha) => (isCommit(sha) ? `${REPOSITORY}/commit/${sha}` : undefined);

const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
const isText = (v) => typeof v === "string" && v !== "";
const every = (v, test) => Array.isArray(v) && v.every(test);
const texts = (v) => every(v, isText);

/** Whether the answers can be drawn whole. It is asked before anything on the page is replaced. */
export function drawable(data) {
  const may = (v, test) => v === undefined || test(v);
  const string = (v) => typeof v === "string";
  if (!isObject(data) || !isObject(data.states) || !isObject(data.holdings) || !isObject(data.commits?.evidence)) return false;
  if (!Object.values(data.states).every(isText) || !Object.values(data.holdings).every(isText)) return false;
  const holdings = Object.keys(data.holdings);
  const answer = (a, many) => isObject(a) && (a.state === undefined || a.state in data.states) && texts(a.holdings) && texts(a.lead)
    && may(a.more, texts) && may(a.asks, isText) && (!many || isText(a.short));
  // Everything that drawing a line reads, down to the parts of a reference.
  const ref = (r) => isObject(r) && isText(r.kind) && may(r.file, isText) && may(r.name, isText);
  const line = (l) => isObject(l) && isText(l.label) && isText(l.text) && isText(l.scope)
    && may(l.refs, (refs) => every(refs, ref)) && may(l.reads, isObject) && may(l.holdings, texts) && may(l.issue, isText);
  const version = (v) => isObject(v) && every(v.answers, (a) => answer(a, v.answers.length > 1))
    && holdings.every((h) => v.answers.some((a) => a.holdings.includes(h)))
    && every(v.open, (o) => isText(o?.text) && may(o.issue, isText)) && texts(v.assumptions) && texts(v.changesWhen)
    && every(v.evidence, line) && may(v.notice, string) && may(v.note, string);
  const step = (s) => isText(s?.command) && isText(s?.text) && may(s.when, string) && may(s.signer, (w) => w === "you" || w === "anyone");
  const exit = (e) => isObject(e) && holdings.includes(e.holding) && ["released", "next"].every((v) => {
    const way = wayOf(e, v);
    return isText(way.name) && may(way.needs, string) && may(way.after, string) && every(way.steps, step);
  });
  const power = (p) => isText(p?.holder) && isText(p?.what) && isText(p?.bound);
  return every(data.questions, (q) => isText(q?.id) && isText(q?.question) && may(q.asks, string) && may(q.note, string)
    && version(q.released) && version(q.next) && isText(q.next.notice) && isText(q.next.line))
    && data.questions.length > 0 && every(data.exits, exit) && every(data.powers?.operator, power) && every(data.powers?.others, power);
}

const day = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "UTC" });
/** When and where the accounts were read, and by whom. */
export const readStamp = (reads) => `Devnet, slot ${new Intl.NumberFormat("en-US").format(reads.slot)}, ${day.format(new Date(reads.time))} UTC, recorded by us.`;
