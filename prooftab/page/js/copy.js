// Every sentence of the page. English is the source; other languages get the same keys.
// The guided run has the wording of the guided spec. Technical words stand only under "See the math" (MATH).
import { CHAIN_STATUS, CLUSTER_NAME } from "./chain-status.js";
import { CLAIMS } from "./claims.js";

const EARLIER = "Example · an earlier PerpUp program on Devnet";

/** What the page knows about each proof. `chain` says whether there is a second step on Solana. */
export const PROOFS = {
  rule: { name: "Withdrawal rule, 6 parts", kicker: EARLIER, target: "Solution.target", chain: true, rule: true,
    result: "In the code you just checked, a withdrawal can't go through for less than your minimum." },
  example: { name: "Tiny example program, 26 parts", kicker: "Example · a tiny program that holds no money", target: "ChainRefines for Examples.Noop", chain: false,
    result: "All 352 bytes of the tiny example do what its source code says." },
  sum: { name: "A small rule of arithmetic, 8 parts", kicker: "Example · a small rule of arithmetic", target: "Nat.add_comm", chain: false,
    result: CLAIMS.sum.sentence },
  large: { name: "Invented proof, any number of parts", kicker: "Invented data · no such proof exists", target: "invented", chain: true, invented: true,
    result: "Invented data. This shows how a very large proof would look." },
};

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const inWords = (n) => WORDS[n] ?? count(n);
const number = new Intl.NumberFormat("en-US");
const day = new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", year: "numeric" });
export const count = (n) => number.format(n);
export const megabytes = (n) => (n / 1e6).toFixed(1);
export const clock = (ms) => (ms < 60_000 ? `${(ms / 1000).toFixed(1)} s` : `${Math.floor(ms / 60_000)} min ${String(Math.floor((ms % 60_000) / 1000)).padStart(2, "0")} s`);
const pageList = (ids) => new Intl.ListFormat("en-US").format(ids.map((id) => String(id + 1)));
/** "one page", "six pages", "26 pages". */
export const pages = (n) => `${inWords(n)} ${n === 1 ? "page" : "pages"}`;
const steps = (n) => `${count(n)} ${n === 1 ? "step" : "steps"}`;

/** What a page says about itself, inside its box. */
export const PAGE = { waiting: steps, loading: "loading", loaded: "loaded", counting: (done, of) => `${count(done)} of ${count(of)}`, checked: (n) => `${count(n)} checked` };

export const STORY = {
  arrival: { title: "Don't take our word for it.", text: "PerpUp makes promises about your money. Here you can check one yourself, right in your browser. No wallet needed.", button: "Show me" },
  rule: { title: "Taking out 10? You get at least 10.", text: "Every withdrawal has a minimum. If it goes through, you get that much or more. Never less.",
    picture: [{ label: "You take out", amount: "10" }, { label: "You get", amount: "10", more: "or more" }], small: "We wrote the proof. Your device does the checking.",
    button: (bytes) => (bytes >= 100_000 ? `Check it · ${megabytes(bytes)} MB` : "Check it"), saved: "Your browser kept the pages from last time.", nothing: "Nothing to download." },
  checking: { title: (n) => `Checking ${steps(n)}`, status: (done, of) => `${done} of ${of}`, button: "Pause", earlier: "Checked earlier in this browser",
    // Said once, before the first page is done: why there are several.
    why: (n, workers) => (n === 1 ? "This proof fits on one page." : `The proof is long, so it's split into ${pages(n)}.${workers > 1 ? ` Your browser checks ${n === 2 ? "both" : "several"} at once.` : ""}`),
    text: (n) => (n === 1 ? "Like grading homework. Every line has to be right." : "Like grading homework, page by page. Every page has to be right."),
    now: (name, line) => `${name}. ${line}`, nowPages: (ids) => `Now on ${ids.length === 1 ? "page" : "pages"} ${pageList(ids)}.` },
  replay: { title: (ms) => `Done in ${clock(ms)}.`, text: "Here's what your browser just did.", button: "Skip" },
  joining: { title: (n) => (n === 1 ? "Does it prove the rule?" : "Putting it together"),
    text: (n) => (n === 1 ? "The page has to prove this exact rule, nothing else." : `${n === 2 ? "Both" : `All ${inWords(n)}`} pages have to fit and prove this exact rule.`) },
  result: { title: "It checks out.", own: "You didn't have to take our word for it. Your own device did the math.", button: "Now check Solana", again: "Run it again", invented: "Invented result." },
  solana: { title: "Is that what runs on Solana?", text: "Your browser compares our file with the one on the chain.", found: "Your browser has compared our file with the one on the chain.", button: "Pause",
    same: "Same file, byte for byte.", files: "That compares the two files. Tying the proved code to this exact file is the step we're building next.", nobody: "Nobody can change it.", somebody: "Somebody still holds a key that can change it.",
    different: "The files differ.", notOurs: "This isn't the program we published.", silent: "Solana didn't answer.", later: "Try again in a moment.", retry: "Try again" },
  refused: { title: "This one doesn't check out.", button: "See details",
    text: (ids) => (ids.length === 0 ? "There's a mistake in it, so the proof doesn't count."
      : ids.length === 1 ? `Page ${ids[0] + 1} has a mistake, so the proof doesn't count.` : `Pages ${pageList(ids)} don't agree, so the proof doesn't count.`) },
  unfinished: { title: "Couldn't finish.", saved: "Your progress is saved.", button: "Try again",
    download: "One page didn't load.", check: (id) => `Your device couldn't finish page ${id + 1}.`, join: "Your device couldn't put the pages together.", other: "Something went wrong on this page." },
  paused: { title: "Paused.", text: "Pick up where you left off.", button: "Continue" },
  other: { title: "Good math, wrong rule.", text: "This proof is for something else.", button: "See the difference" },
  broken: { title: "Couldn't start.", text: "The checker didn't load. Reload the page to try again." },
  loading: "Loading the checker.",
  back: "Back to the withdrawal rule",
  twins: ["Our file", "On Solana"],
  hallmark: (n, checks) => `${count(n)} ${n === 1 ? "page" : "pages"} · ${steps(checks)}`,
  started: (n) => `Checking started. ${count(n)} ${n === 1 ? "page" : "pages"}.`,
  progress: (done, n) => `${done} of ${n} pages are checked.`,
  pictures: {
    arrival: (n) => (n === 1 ? "One block: one page of proof, not checked yet." : `One block of ${pages(n)} of proof, fitted together, not checked yet.`),
    rule: "One withdrawal. You take out 10. You get 10 or more.",
    result: (n) => (n === 1 ? "One solid block." : `One solid block. Its ${pages(n)} are locked together.`),
    solana: "Our file and its twin from Solana.",
    run: (done, n) => (n === 1 ? (done ? "The page is in place." : "The page is not in place yet.") : `${done} of ${n} pages are in place.`),
  },
};

export const END = [
  ["What you checked", "One rule of the program. Prices still move, and pools win and lose with their traders."],
  ["What's next", "Today you check the code and the chain one after the other. Soon you'll check both in one go. It's new ground, so we're taking it step by step."],
  ["Where this is going", "Every promise a pool makes, open for anyone to check. No middleman, no \"trust us\". We're early and still experimenting, and more proofs join as they're ready."],
];

export const ASKS = {
  title: "What else can you check?",
  states: { checked: "Checked in this browser", ready: "Ready to check", progress: "Proof in progress", recording: "Demo" },
  list: [
    { key: "rule", ask: "Can a withdrawal pay me less than my minimum?", note: "In an earlier PerpUp program on Devnet." },
    { key: "file", ask: "Is the program on Solana the file we published?", note: "For that same earlier program." },
    { key: "key", ask: "Can somebody change that program?", note: "Your browser asks Solana." },
    { key: null, ask: "Can someone else take my money?" },
    { key: null, ask: "Do I get my full share when I leave?" },
    { key: null, ask: "Can the same share be paid out twice?" },
    { key: null, ask: "Can new deposits shrink my share?" },
  ],
};

export const SCENARIOS = { normal: "First visit", again: "Second visit", wrong: "A wrong part", missing: "A missing file", other: "A different statement", nofit: "Parts that do not fit together", stop: "The visitor stops", changed: "A changed program on Solana", offline: "Solana does not answer" };
/** What of the shown run did not happen like this. Stands in the top bar. */
export function madeUp({ proof, scenario, speed }) {
  const data = { rule: "", example: "Invented: the time of each part.", large: "Invented: all proof data." }[proof];
  const event = { normal: "", again: "Rebuilt from the first visit: the second one.", stop: "Invented: the moment of the stop." }[scenario] ?? `Invented: ${{ wrong: "the wrong part", missing: "the missing file", other: "the different statement", nofit: "the conflict between parts", changed: "the changed program and its key", offline: "the silence of Solana" }[scenario]}.`;
  return [data, event].filter(Boolean).join(" ") || (speed === 1 ? "Recorded as shown." : "Recorded, played at another speed.");
}
export const CHAIN_ONLY = new Set(["changed", "offline"]);

export const MODES = {
  live: {}, // a visitor never meets the demo: nothing links to it
  demo: { bar: "Demo.", note: "Nothing is being checked right now.", mark: "Demo", long: "Demo. Nothing is being checked right now.", other: "Check for real", href: "?" },
};

/** Everything under "See the math". */
export const MATH = {
  title: "See the math",
  statement: "The exact statement (Lean 4)", long: "Too long to show here. The fingerprint stands for it.", notYet: "Shown after a check.",
  expected: "Fingerprint this page expects", found: "Fingerprint found in the proof", print: "Fingerprint of the statement",
  assumed: "What is assumed without proof",
  axioms: { propext: "Two statements that follow from each other count as equal.", "Classical.choice": "From anything that exists, one can be picked.", "Quot.sound": "Things declared equal may be treated as equal." },
  intro: "Three basic rules of mathematics that Lean proofs commonly use:", unknown: "Not a standard rule. Ask what it says.",
  rest: "Outside the proof: the checker, our program that joins the parts, your browser, and how Solana runs programs.",
  run: "This check",
  solana: "The program on Solana", compared: (equal, of) => (of > 1 ? `${equal} of ${of} slices are the same` : equal ? "The whole program is the same" : "The program is not the same"),
  what: "What is compared: the published program file, whose SHA-256 is written into this page, with the bytes in the program's account. No check here shows that this file was built from the source code in the statement.",
  noChain: "This proof has no program on Solana to compare.", notCompared: "Not compared yet.",
  open: "What is not proved yet",
  gaps: [
    ["Our programs down to their bytes", "Not possible today. The tool that links source code and bytes does not support our programs yet. So this page shows two separate checks and does not add them up."],
    ["The newest program", `The withdrawal proof on this page is about an earlier PerpUp program on Devnet and covers one rule of it. The ten questions are about the source code of the newer programs, not their bytes on ${CLUSTER_NAME}.`],
    ["Prices and losses", "No proof here shows that a price is right or that you will not lose money."],
    ["What you still have to trust", "The checker itself, our small program that joins the parts, your browser, and Solana."],
  ],
  more: "More",
  forget: "Forget saved checks", forgotten: "Saved checks are forgotten.",
};
/** The note under every screen. A name in [brackets] is a link (js/credits.js). Versions and commits stay in the
 *  list of downloads and sources. */
export const FOOTER = {
  line: "Built by [PerpUp Labs]. Checked by [nanoda], an independent open-source Lean checker by [Chris Bailey].",
  guide: "Want to check your own Lean proofs this way? [Read the guide].",
  more: "What ProofTab is built on",
  licenses: "Licenses",
  licensesFailed: "The license texts could not be loaded. Open this again to retry.",
  about: [
    "ProofTab checks Lean proofs right in your browser. It uses [nanoda] by [Chris Bailey], an independent open-source checker that goes through a proof step by step. The proofs are written in [Lean 4], an open-source language for programs and mathematical proofs.",
    "PerpUp's programs are built with [lean-svm] by [Anatoly Yakovenko], which describes in Lean how a Solana program runs. The engine behind trading and liquidations is his [percolator-lean], and our proofs about it build on his. [PerpUp Labs] wrote the proofs about PerpUp and built what brings a check into a browser tab: it splits a proof into pieces, compares their fingerprints and joins the results.",
  ],
};

export const PART_STATES = { planned: "waiting", loading: "loading", checking: "being checked", checked: "checked now", remembered: "checked earlier", failed: "failed" };

/** The ten questions: every sentence of the board and the question screens that is not about one question. */
export const TEN = {
  board: { title: "Don't take our word for it.", text: "Ten questions about your money. Pick one, and your own device checks the proof. No wallet needed.", count: (n) => `${n} of 10 checked in this browser`, label: "The ten questions" },
  all: { title: "All ten check out.", text: "Ten rules of our source code, checked on your own device under the conditions each proof names.", math: "See the math" },
  kicker: CHAIN_STATUS.kicker,
  back: "All ten questions",
  example: "Example",
  check: (size) => `Check it · ${size}`,
  wrote: "We wrote the proof. Your device does the checking.",
  loads: { title: "What this loads", checker: (size, here) => `The checker · ${size}${here ? " · already here" : ""}`, pieces: (n, size, k) => `${count(n)} proof ${n === 1 ? "piece" : "pieces"} · ${size} · ${count(k)} already here` },
  reused: (k, n) => `${k} of ${n} pieces are already checked from an earlier question.`,
  earlier: "checked earlier",
  unpackaged: { title: "Not packaged yet.", text: "This development build doesn't hold this proof yet, so nothing can be checked here." },
  wrongFile: { title: "Couldn't start.", text: (file) => `${file} isn't the file this page expects, so nothing runs.` },
  broken: { title: "Couldn't start.", text: "The checker didn't load. Reload the page to try again." },
  checkerLoading: (size) => `Loading the checker · ${size}`,
  start: "Check it",
  starting: "Starting. It begins as soon as the files are here.",
  noList: { title: "Couldn't start.", text: "The list of files for this proof didn't load.", button: "Try again" },
  loading: { title: (n) => `Loading ${count(n)} ${n === 1 ? "piece" : "pieces"}`, amount: (a, b) => `${a} of ${b} MB` },
  checking: { title: (n) => `Checking ${steps(n)}`, status: (done, of) => `${done} of ${of}`, earlier: "Checked earlier in this browser",
    why: (n, workers) => (n === 1 ? "This proof fits in one piece." : `The proof is long, so it's split into ${count(n)} pieces.${workers > 1 ? " Your browser checks several at once." : ""}`),
    grouped: (n, g) => `${count(n)} pieces, shown here in ${g} groups.` },
  replay: { title: (ms) => `Done in ${clock(ms)}.`, text: "Here's what your browser just did.", button: "Skip" },
  joining: { title: "Putting it together", text: (n) => `All ${count(n)} pieces have to fit and prove this exact rule.` },
  result: { title: "It checks out.", own: "You didn't have to take our word for it. Your own device did the math.", open: "Next to close", next: "Next question", seeAll: "See all ten", again: "Run it again", earlier: (when) => `Checked earlier on ${day.format(when)}.` },
  hallmark: (n, checks) => `${count(n)} ${n === 1 ? "piece" : "pieces"} · ${steps(checks)}`,
  pause: "Pause",
  paused: { title: "Paused.", text: "Pick up where you left off.", button: "Continue" },
  refused: { title: "This one doesn't check out.", button: "See details", piece: (names) => {
    const said = [...new Set(names)].map((name) => `“${name}”`);
    if (!said.length) return "There's a mistake in it, so the proof doesn't count.";
    return said.length === 1 ? `A piece of ${said[0]} has a mistake, so the proof doesn't count.` : `Pieces of ${new Intl.ListFormat("en-US").format(said)} don't agree, so the proof doesn't count.`;
  } },
  other: { title: "Good math, wrong rule.", text: "This proof is for something else.", button: "See the difference" },
  unfinished: { title: "Couldn't finish.", download: (name) => (name ? `A piece of “${name}” didn't load.` : "One piece didn't load."), mismatch: (name) => `A piece of “${name}” isn't the file this page expects. The check stopped.`, check: (name) => (name ? `Your device couldn't finish a piece of “${name}”.` : "Your device couldn't finish one piece."), join: "Your device couldn't put the pieces together.", other: "Something went wrong on this page.", saved: "Your progress is saved.", button: "Try again", elsewhere: "This one needs another browser or a computer. That says nothing about the proof." },
  quiet: { title: "The check went quiet.", text: (name) => (name ? `A piece of “${name}” stopped answering, so we stopped waiting.` : "The check stopped answering, so we stopped waiting."), nothing: "That says nothing about the proof.", kept: (k) => (k ? `The ${count(k)} ${k === 1 ? "piece" : "pieces"} already checked ${k === 1 ? "is" : "are"} kept.` : ""), button: "Try again" },
  offline: { title: "You're offline.", text: (k) => `${k ? `The ${count(k)} ${k === 1 ? "piece" : "pieces"} already checked ${k === 1 ? "is" : "are"} kept. ` : ""}Connect and carry on.`, button: "Try again" },
  memory: { title: "Your device ran out of memory.", text: (k) => `That says nothing about the proof.${k ? ` The ${count(k)} ${k === 1 ? "piece" : "pieces"} already checked ${k === 1 ? "is" : "are"} kept.` : ""}`, less: "Continue with less memory" },
  lost: { title: "The last check stopped.", text: "Carry on here.", button: "Continue" },
  phone: { title: "About a minute on a recent phone.", text: (size) => `This is one of the biggest proofs here: ${size} and about 1 GB of memory. Keep this tab open.`, start: (size) => `Check it here · ${size}`, line: "About a minute", send: "Send it to my computer", copied: "Link copied.", slow: "About a minute on a recent phone. Keep this tab open." },
  unsupported: { title: "This browser can't run the checker.", text: "Everything here reads the same. To check for yourself, open the page in a current Chrome, Safari or Firefox." },
  solana: { title: `Now on Solana ${CLUSTER_NAME}.`, text: CHAIN_STATUS.solana, link: "Try the Solana step on an earlier program" },
  guidedBack: "Back to the ten questions",
  ends: [
    ["What's next", CHAIN_STATUS.next],
    ["Where this is going", "Every promise a pool makes, open for anyone to check. No middleman, no \"trust us\". We're early and still experimenting. More rules come here as we prove them."],
  ],
  say: {
    started: (n, earlier) => `Checking started. ${count(n)} pieces${earlier ? `, ${count(earlier)} already checked` : ""}.`,
    progress: (done, n) => `${count(done)} of ${count(n)} pieces checked.`,
    result: (sentence) => `It checks out. ${sentence}`,
    paused: "Paused.", continued: "Continued.", board: (n) => `${n} of 10 questions checked.`, all: "All ten check out.", forgotten: "Saved checks are forgotten.",
  },
  math: {
    source: `Source code of Generation 3, built with test identities. ${CHAIN_STATUS.math} Assumes the account layout and stack space specified in the proof.`,
    theorem: "Theorem", statements: "The exact statements (Lean 4)", limits: "Limits, as the proofs README says them", noLimits: "The limits are printed once this proof is packaged.",
    pieces: (n) => `All ${count(n)} pieces`, head: ["Piece", "State", "Statements", "MB", "Time", "Worker", "Fingerprint"],
    generation: "Generation 3", needs: "The sentence on this page rests on", also: "The same files also check",
    states: { planned: "waiting", loading: "loading", checking: "being checked", checked: "checked now", remembered: "checked earlier", failed: "failed" },
  },
};

/** The opening, the reading list and the lines of one promise. Every count is put in from data/reading.json. */
export const READ = {
  title: "How much do I need to read?",
  lead: "You read the promises. Your browser checks the proofs.",
  go: "See the ten questions",
  scope: "These proofs cover Lean functions and models. The deployed program is outside their scope.",
  all: (n) => `Our code and proofs: ${count(n)} lines in all.`,
  key: "Orange: the promises. Pale orange: our own terms they use. Grey: the rest of our lines.",
  // The count of the statements never stands without the lines their terms add: each sentence below carries both.
  promises: (n) => `${count(n)} lines are the promises`,
  terms: (ours, beyond) => `With every term they use: ${count(ours)} lines of our code, and ${count(beyond)} from elsewhere.`,
  picture: (all, promises, own, beyond) => `${count(all)} marks, one for each line of our code and proofs. Orange: the ${count(promises)} lines that are the promises. Pale orange: the ${count(own)} lines of our own terms they use. Those terms also take ${count(beyond)} lines from outside these files.`,
  open: "Open the reading list",
  failed: "The line counts didn't load. Reload the page to try again.",
  loading: "Counting lines",
  list: {
    title: "The reading list",
    back: "Back",
    intro: (theorems, promises, ours, beyond, all) => `${count(theorems)} statements behind ten questions span ${count(promises)} lines. With every term they use, that is ${count(ours)} lines of our code and ${count(beyond)} from elsewhere, ${count(all)} distinct lines altogether. Elsewhere means Percolator, lean-svm and the IDs our build writes.`,
    rule: "Questions share terms, and each line counts once, comments and blank lines included. The count is what the answers mean, taken from Lean itself. We assume Lean's standard libraries and leave out the proofs of the theorems. It is not a measure of what is left to trust.",
    axioms: (names) => `Axioms the proofs use: ${new Intl.ListFormat("en-US").format(names)}.`,
    kinds: { statement: "Statement", ours: "Our terms", percolator: "Terms from Percolator", leansvm: "Terms from lean-svm", generated: "IDs our build writes" },
    lines: (n) => `${count(n)} ${n === 1 ? "line" : "lines"}`,
    percolator: "This question covers Percolator's trading engine.",
    terms: "The lines of its terms",
    loading: "Loading the lines",
    failed: "These lines didn't load. Close and open this again to retry.",
    check: (id) => `Check question ${id}`,
    opens: "(opens github.com in a new tab)",
  },
  lines: { title: "The promise, line by line", whole: (name) => `Read the whole of ${name} on GitHub` },
  rely: {
    title: "What you still rely on",
    lead: "A proof covers its own promise. These parts stand outside it.",
    items: [
      ["Lean", "Its checker and three standard axioms. In this tab, also your browser and our code that splits and joins the proofs."],
      ["The compiler", "It turns the source we prove into the program that runs. The proofs use test addresses."],
      ["Solana", "Our models match it, and called programs carry out their orders. Questions 2 and 7 also assume strict limits on what those programs write, which we haven't shown for real runs yet. If a transaction fails, the programs' changes roll back. Its fee is still paid."],
      ["The price", "On Devnet, one publisher signs both observations. The program checks signatures, age and agreement, not whether the market was read honestly."],
      ["Devnet USDC", "Circle can freeze token accounts."],
      ["Not proved yet", "Trading charges and the spread."],
    ],
    all: "All limits",
  },
};

/** The list of the programs on Devnet and the comparison with our build (js/programs.js). */
export const PROGRAMS = {
  title: "The eight programs",
  text: `Compare reads each program from Solana's public ${CLUSTER_NAME} node and checks its SHA-256 against our build from the published source.`,
  compare: "Compare with Solana", again: "Compare again",
  hash: (sha256) => `SHA-256 ${sha256}`,
  explorer: (name, address) => `${name}, ${address}, on Solana Explorer (opens in a new tab)`,
  reading: (done, of) => `Reading from Solana… ${done} of ${of}`,
  row: { same: "Same as our build. Can't be changed.", different: "Not the same as our build.", changeable: "Same file, but someone can still change it.", none: "Not compared." },
  result: (states, of) => {
    const wrong = states.filter((state) => state !== "same").length;
    if (wrong) return `${wrong} of ${of} ${wrong === 1 ? "doesn't" : "don't"} match what we say here. See below.`;
    if (states.length < of) return `Solana's ${CLUSTER_NAME} node didn't answer, so ${states.length ? `only ${states.length} of ${of} were` : "nothing was"} compared. Try again in a moment.`;
    return `All ${of} are the same as our build, and none can be changed.`;
  },
};

/** "What your browser downloaded", and the line during a check. */
const short = (hex) => hex?.slice(0, 7);
const NAMED = {
  checker: (o) => o?.repository && `${o.repository.split("/").pop()} ${short(o.commit)}`,
  library: (o) => o?.lean && `Lean ${o.lean}`,
  proof: (o) => o?.provenRevision && `our proof files, revision ${short(o.provenRevision)}`,
};
// Which source a row has, and which of them are ours. Only ours say that there is no public link yet.
const KIND = { checker: "checker", names: undefined, shared: "library", list: "proof", piece: "proof" };
const OURS = new Set(["names", "list", "piece"]);

export const DOWNLOADS = {
  title: "What your browser downloaded",
  legend: "Fingerprints cover the unpacked pieces. The list is checked against the pieces this page expects.",
  names: {
    checker: "The Lean checker", names: "The basic rules it starts from", list: "The list of pieces",
    shared: (i, n) => `Piece ${i} of ${n}: shared groundwork`, piece: (i, n) => `Piece ${i} of ${n}: the proof for this question`,
  },
  what: { checker: "Does the checking, on your device.", names: "What the checker takes as given.", list: "Says which pieces make up the proof.", shared: "Definitions that many questions build on.", piece: "What the checker checks.", program: "Our code that runs the checker in your browser.", other: "Used by the checker." },
  adapted: "An open-source Lean checker, adapted by us for the browser.",
  from: { network: "from the network", cache: "already on this device", unknown: "network or device, unknown", remembered: "checked earlier, not downloaded now", waiting: "not received yet", none: "not received" },
  states: { matched: "✓ Fingerprint matches", kept: "✓ Fingerprint matched in an earlier check", listed: "✓ Names exactly the pieces this page expects", unpinned: "No fingerprint in this page to compare with", waiting: "", none: "", missing: "✗ Didn't load. The check stopped.", mismatch: "✗ Doesn't match its fingerprint. The check stopped." },
  unknownSize: "size unknown",
  expected: (size) => `${size} expected`,
  expectedSha: "Expected SHA-256",
  programs: (n) => `The checker's program files (${count(n)})`,
  total: (all, split, one) => (one ? `Total ${all}, all ${split}.` : `Total ${all}${split ? `: ${split}` : ""}.`),
  all: { network: "from the network", cache: "already on this device", unknown: "of unknown origin" },
  split: { network: (s) => `${s} from the network`, cache: (s) => `${s} already on this device`, unknown: (s) => `${s} unknown` },
  nothingUp: "Nothing is uploaded. Your browser only downloads.",
  besides: "This page's own files are not listed.",
  linked: (name) => `Source: ${name}`,
  source: (role, origin) => {
    const name = NAMED[KIND[role]]?.(origin);
    if (!OURS.has(role)) return name ? `Source: ${name}` : "";
    return name ? `Source: ${name}. No public link yet.` : "Source: ours. No public link yet.";
  },
  group: {
    shared: (pieces) => `${pieces}: shared groundwork`,
    piece: (pieces) => `${pieces}: the proof for this question`,
    pieces: (ids) => {
      const n = ids.map((id) => id + 1);
      if (n.length > 2 && n.at(-1) - n[0] === n.length - 1) return `Pieces ${n[0]} to ${n.at(-1)}`;
      return `Pieces ${n.length === 2 ? n.join(" and ") : `${n.slice(0, -1).join(", ")} and ${n.at(-1)}`}`;
    },
    matched: "✓ All fingerprints match",
    kept: "✓ All fingerprints matched, some in an earlier check",
    some: (k, n) => (k ? `${k} of ${n} fingerprints matched so far` : "Not received yet"),
    bad: "✗ One piece failed. The check stopped.",
  },
  opens: "(opens github.com in a new tab)",
  technical: "For technical readers",
  address: "Address",
  sha: "SHA-256",
  notReported: "not reported",
  originKeys: { repository: "Repository", commit: "Commit", version: "Version", license: "License", adaptation: "Our change", compiler: "Built with", compilerCommit: "Compiler commit", lean: "Lean version", leanCommit: "Lean commit", provenRevision: "Proved revision", leanSvmCommit: "lean-svm commit", percolatorCommit: "Percolator commit" },
  line: {
    loading: (size, host) => `Downloading the proof · ${size} from ${host}`,
    loaded: (size, host) => `Proof downloaded · ${size} from ${host}`,
    cache: (size) => `Saved on this device · ${size}, not fetched again`,
    kept: "Checked earlier and saved on this device. Nothing to download.",
    busy: "Busy right now. Trying again in a moment.",
  },
};

export const fileSize = (bytes) => (bytes < 100_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${megabytes(bytes)} MB`);

/** What a piece of a proof holds, by subject (js/piece-names.js): its name and its one line. */
export const PIECE = {
  basic: ["Basic math", "Adding, comparing, dividing. Everything else builds on it."],
  big: ["Big numbers", "Large amounts, multiplied and divided without losing a digit."],
  solana: ["Solana accounts", "How a program reads accounts and tokens."],
  running: ["Running a program", "How the program runs in the model."],
  steps: ["Program steps", "How each instruction is followed, one step at a time."],
  curve: ["The curve", "Our program for buying and selling before a market opens."],
  pool: ["The pool", "Our program for deposits, withdrawals and payouts."],
  fees: ["Fees", "How fees are counted and paid out."],
  market: ["The market", "The program that holds positions and margin."],
  math: ["Market calculations", "How the market updates its records."],
  liquidation: ["Liquidation", "Taking a position over when its margin runs short."],
  price: ["Price reports", "How a price report is read and dated."],
  payout: ["Payment orders", "Working out what is paid."],
  owners: ["Right accounts", "Which wallet an account belongs to."],
  books: ["The pool's books", "The pool's records, followed through every step it can take."],
  rule1: ["The minimum"], rule2: ["The recorded wallet"], rule3: ["60 seconds"], rule4: ["One order"], rule5: ["All of it"],
  rule6: ["The fee account"], rule7: ["Everyone counted"], rule8: ["The last shares"], rule9: ["One position"], rule10: ["Healthy stays"],
};
export const PIECE_INFO = {
  rule: (promise) => `Puts it all together: ${promise}`,
  mixed: "This, plus shared groundwork.",
  count: (n) => `${n} pieces together.`,
  first: "Some of what it checks:",
  tick: (text) => `✓ ${text}`,
};

/** The line on a question of the ten that a plain answer led to. */
export const PLAIN = {
  back: "Back to your answer",
  from: (question) => `For your question \u201c${question}\u201d:`,
  earlier: (question) => `For your question \u201c${question}\u201d. This check is an earlier version of the statement:`,
};
