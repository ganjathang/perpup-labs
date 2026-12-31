import assert from "node:assert/strict";
import test from "node:test";
import {
  BUILT, checkAnswers, checkSources, commandsOf, declares, exitStates, loadAll, ownRecordOnly, plainText, readDay, references, releasedCommandsOf, signerOf, tile,
} from "../tools/check-answers.mjs";
import { ACCOUNTS, CONFIG, CONFIG_MAGIC, base58, readsFrom, registerConfig, tokenAccount, upgradeAuthority } from "../tools/record-reads.mjs";
import { DEPLOYED } from "../js/deployed.js";

const real = loadAll();
const copy = () => structuredClone(real);
const HEADINGS = [
  "What happens if PerpUp disappears?", "Who can move my money?", "Who can change the rules?",
  "Where does the money for payouts come from?", "Can I get out now? Can everybody?",
  "What does a price crash do, and what if prices stop?", "Can I lose more than I put in?", "Can I check the proofs myself?",
  "Is the program on Solana the one that was built?",
];

/** The problems after `change` has been made to a copy of the files. */
function after(change) {
  const all = copy();
  change(all);
  return checkAnswers(all).join("\n");
}
const released = (all, id) => all.answers.questions.find((q) => q.id === id).released;
const proven = (all) => all.answers.questions.flatMap((q) => q.released.evidence).filter((l) => l.label === "Proven in Lean" && l.refs[0].kind === "theorem");

test("the answers as they stand have no problem", () => {
  assert.deepEqual(checkAnswers(real), []);
});

test("the nine questions are the table's, in its order", () => {
  assert.deepEqual(real.answers.questions.map((q) => q.question), HEADINGS);
});

test("a line without a label, with two, or with another one fails", () => {
  assert.match(after((all) => { delete released(all, "money").evidence[0].label; }), /exactly one label is needed, found 0/);
  assert.match(after((all) => { released(all, "money").evidence[0].label = ["Open", "Simulated"]; }), /exactly one label is needed, found 2/);
  assert.match(after((all) => { released(all, "money").evidence[0].kind = "Simulated"; }), /exactly one label is needed, found 2/);
  assert.match(after((all) => { released(all, "money").evidence[0].label = "Tested"; }), /unknown label "Tested"/);
});

test("an unknown state, a fourth lead sentence and two sentences in one fail", () => {
  assert.match(after((all) => { released(all, "leave").answers[0].state = "mostly"; }), /unknown state "mostly"/);
  assert.match(after((all) => { all.answers.questions.find((q) => q.id === "price").next.answers[0].lead.push("One more."); }), /4 lead sentences/);
  assert.match(after((all) => { released(all, "price").answers[0].lead[0] = "One thing. Another thing."; }), /not one sentence/);
});

test("every holding has exactly one answer in both versions", () => {
  assert.match(after((all) => { released(all, "leave").answers.pop(); }), /every holding needs exactly one answer/);
  assert.match(after((all) => { released(all, "rules").answers[0].holdings.push("curve"); }), /every holding needs exactly one answer/);
});

test("the next version says that it is not deployed and reads nothing from a chain", () => {
  assert.match(after((all) => { delete all.answers.questions[0].next.notice; }), /has to say that it is not deployed/);
  assert.match(after((all) => { all.answers.questions[0].next.evidence[0].label = "Verified on-chain"; }), /nothing of the next version is deployed/);
});

test("a model statement that does not say so fails", () => {
  const change = (all) => {
    const line = released(all, "rules").evidence.find((l) => l.model);
    line.model = false;
    line.scope = "For later curves.";
  };
  assert.match(after(change), /is about a model and the line does not say so/);
  assert.match(after((all) => { released(all, "rules").evidence.find((l) => l.model).scope = "For later curves."; }), /does not say so/);
});

test("words that promise more than the evidence fail, wherever a visitor reads them", () => {
  for (const { word } of real.words.words) {
    assert.match(after((all) => { released(all, "build").answers[0].lead[0] = `It is ${word} here.`; }), /promises too much/, word);
  }
  assert.match(after((all) => { all.answers.exits[0].next.needs = "Your money is safe."; }), /promises too much/);
  assert.match(after((all) => { released(all, "build").evidence[0].scope = "A verified program."; }), /promises too much/);
  assert.match(after((all) => { all.answers.exits[0].released.steps[0].text = "Sells safely."; }), /promises too much/);
  assert.match(after((all) => { all.answers.questions[0].note = "This is guaranteed."; }), /promises too much/);
  assert.match(after((all) => { released(all, "build").open[0].text = "Audited \u2014 later."; }), /a long dash/);
  for (const needed of ["safe", "secure", "audited", "guaranteed", "verified program", "protected funds", "everyone is covered", "collateral"]) {
    assert.ok(real.words.words.some((w) => w.word === needed), needed);
  }
});

test("a lead that is long or speaks the language of the programs fails, and the details may use it", () => {
  const lead = (text) => (all) => { released(all, "price").answers[0].lead = [text]; };
  assert.match(after(lead(`${"Word ".repeat(27).trim()}.`)), /a sentence of 27 words/);
  assert.match(after((all) => { released(all, "price").answers[0].lead = Array(3).fill(`${"Word ".repeat(20).trim()}.`); }), /a lead of 60 words/);
  assert.match(after((all) => { released(all, "price").answers[0].short = `${"Word ".repeat(29).trim()}.`; }), /a short sentence of 29 words/);
  for (const word of real.words.notInLeads) {
    assert.match(after(lead(`You wait for ${word} here.`)), /belongs in the details/, word);
    assert.match(after((all) => { released(all, "price").answers[0].short = `You wait for ${word} here.`; }), /belongs in the details/, word);
  }
  assert.equal(after((all) => { released(all, "price").answers[0].more.push("Then the wind-down starts."); }), "");
});

test("a limit of a loss says that it was read and that no theorem states it", () => {
  const drop = (all, version) => { const v = all.answers.questions.find((q) => q.id === "loss")[version]; v.evidence = v.evidence.filter((l) => !/No theorem states it/.test(l.scope)); };
  for (const version of ["released", "next"]) assert.match(after((all) => drop(all, version)), new RegExp(`loss.${version}: "${version === "released" ? "no" : "yes"}" for curve needs an open line`));
});

test("an exit has a name, what it needs, a kind and steps that can be taken in that order", () => {
  const way = (id, change) => (all) => change(all.answers.exits.find((e) => e.id === id).released);
  assert.match(after(way("request-pending", (w) => { w.kind = "sequence"; })), /execute and cancel are a choice/);
  assert.match(after(way("position-ended", (w) => { const at = w.steps.findIndex((s) => s.command === "claim"); w.steps.splice(at - 1, 2, w.steps[at], w.steps[at - 1]); })), /the end of a market goes/);
  assert.match(after(way("position-ended", (w) => { w.steps = w.steps.filter((s) => s.command !== "resolve"); })), /a claim needs the resolved market/);
  assert.match(after(way("position", (w) => { w.kind = "either"; })), /unknown kind "either"/);
  assert.match(after(way("position", (w) => { w.kind = "choose"; })), /a choice needs two steps/);
  assert.match(after(way("position", (w) => { w.steps = []; })), /a step is needed/);
  assert.match(after(way("position", (w) => { w.steps.push(w.steps[0]); })), /a command stands twice/);
  assert.match(after(way("position", (w) => { delete w.steps[0].text; })), /a step needs a command and a text/);
  assert.match(after(way("position", (w) => { delete w.needs; })), /needs is missing/);
  assert.match(after(way("position", (w) => { delete w.steps[0].signer; })), /close needs a signer/);
  assert.match(after(way("position", (w) => { w.steps[0].signer = "somebody"; })), /close needs a signer/);
  assert.match(after(way("position-ended", (w) => { w.after = "Anyone can send these steps."; })), /not anyone can send a step that you sign/);
  assert.match(after(way("position", (w) => { w.waitsFor = "Nothing."; })), /earlier shape/);
  assert.match(after((all) => { delete all.answers.exits[0].name; }), /name and state are needed/);
});

test("a proven line names one theorem and the question that checks it", () => {
  for (const line of proven(real)) {
    for (const n of [line.question, line.earlierQuestion]) if (n) assert.ok(tile(n).includes(line.refs[0].name), line.refs[0].name);
  }
  assert.match(after((all) => { proven(all)[0].question = 8; }), /question 8 does not check/);
  assert.match(after((all) => { delete proven(all)[0].question; }), /say which question checks it/);
  assert.match(after((all) => { proven(all)[0].question = null; }), /the page checks sell_runs in question 1/);
});

test("an on-chain line rests on a recorded read with its value", () => {
  assert.match(after((all) => { all.reads.reads.find((r) => r.id === "register.noticeSeconds").value = "600"; }), /was read as 600, the line rests on 0/);
  assert.match(after((all) => { all.reads.reads.find((r) => r.id === "authority.core").value = "somebody"; }), /was read as somebody/);
  assert.match(after((all) => { all.reads.reads.shift(); }), /no recorded read "authority.register"/);
  assert.match(after((all) => { delete all.reads.slot; }), /slot is missing/);
  assert.equal(readDay({ time: "2026-01-02T23:59:59Z" }), "2 January 2026");
  assert.match(after((all) => { all.reads.time = "2027-01-02T03:04:05Z"; }), /a read is of one day, say "2 January 2027"/);
});

test("the three commits are separate and match the page's own records", () => {
  const { evidence, checkedProofs, builtPrograms } = real.answers.commits;
  assert.equal(new Set([evidence.commit, checkedProofs, builtPrograms]).size, 3);
  assert.match(after((all) => { all.answers.commits.checkedProofs = builtPrograms; }), /commit of the checked proofs/);
  assert.match(after((all) => { all.answers.commits.builtPrograms = checkedProofs; }), /commit of the built programs/);
});

/**
 * A stand-in for the protocol's sources that holds exactly what the files name, so that the check of the sources runs
 * here without a checkout. `tools/check-answers.mjs` runs the same check against the real commit.
 */
function sources(all) {
  const files = new Map();
  const add = (path, text) => files.set(path, `${files.get(path) ?? ""}${text}\n`);
  for (const { ref } of references(all.answers)) {
    if (ref.kind === "theorem") add(ref.file, `theorem ${ref.name} (x : Nat) : x = x := rfl`);
    if (ref.kind === "test") add(ref.file, `fn ${ref.name}() {}`);
    if (ref.kind === "case") add(ref.file, `s.group = "${ref.name}";`);
    if (ref.kind === "file") add(ref.file, ref.contains ?? "");
    if (ref.kind === "field") add(ref.file, ref.file.endsWith(".json") ? `"${ref.name}": 1` : `abbrev ${ref.name} : UInt64 := 0`);
  }
  for (const entry of Object.values(all.checked.entries)) {
    for (const t of entry.theorems) {
      for (const { line, ref } of all.answers.questions.flatMap((q) => q.released.evidence).map((line) => ({ line, ref: line.refs[0] }))) {
        if (line.question && ref?.kind === "theorem" && t.name.endsWith(`.${ref.name}`)) add(ref.file, t.source);
      }
    }
  }
  const register = "protocol/generations/g0003/sources/register/PerpUpG0003/Register";
  add(`${register}/Layout.lean`, Object.entries(CONFIG).map(([name, at]) => `abbrev ${name} : UInt64 := ${at}`).join("\n"));
  const instructions = [...all.answers.powers.operator, ...all.answers.powers.otherInstructions].map((p) => p.instruction);
  add(`${register}/Program.lean`, `${instructions.join("\n")}\nif op <= 12 then runGovernance`);
  const names = [...new Set(references(all.answers).filter(({ ref }) => ref.kind === "command" && ref.name !== "status").map(({ ref }) => ref.name))];
  add("protocol/generations/g0004/client/exits.mjs", `export const OPTIONS = {\n${names.map((n) => `  '${n}': [],`).join("\n")}\n};`);
  add("protocol/generations/g0004/client/released.mjs", `const END = ['liquid'];\nexport const RELEASED_COMMANDS = [${names.filter((n) => n !== "liquidate").map((n) => `'${n}'`).join(", ")}, ...END];`);
  const signer = new Map(all.answers.exits.flatMap((e) => [...e.next.steps, ...e.released.steps]).map((s) => [s.command, s.signer]));
  const calls = new Set(Object.values(BUILT).flatMap((line) => Object.entries(line)).map(([command, [path, call]]) => JSON.stringify([path, `${call}, {${signer.get(command) === "you" ? "holder" : "payer"}: wallet})`])));
  for (const built of calls) add(...JSON.parse(built));
  const rows = all.answers.exits.map((e) => `| ${e.state} | does | ${e.next.steps.map((s) => `\`${s.command} --x\``).join(", ")} | | |`);
  add("protocol/generations/g0004/README.md", `### What leaves how\n\n| State | a | Command | b | c |\n|---|---|---|---|---|\n${rows.join("\n")}`);
  files.set("protocol/devnet/releases/2026-12-24-g0003-devnet.json", JSON.stringify({ sourceCommit: all.answers.commits.builtPrograms, dexVault: ACCOUNTS.vault, quoteMint: ACCOUNTS.quoteMint, feedPublisher: "x", sha256: {} }));
  files.set("protocol/devnet/releases/2026-12-24-g0003-bringup.json", JSON.stringify({ accounts: { register: ACCOUNTS.register } }));
  return files;
}

/** The problems of the sources after `change` has been made to them. */
function without(change) {
  const files = sources(real);
  change(files);
  return checkSources(real, (path) => files.get(path) ?? null).join("\n");
}
const edit = (path, from, to) => (files) => {
  assert.ok(files.get(path)?.includes(from), `${path} holds ${from}`);
  files.set(path, files.get(path).replaceAll(from, to));
};
const first = (kind) => references(real.answers).find(({ ref }) => ref.kind === kind).ref;

test("sources that hold everything that is named pass", () => {
  assert.equal(without(() => {}), "");
});

test("a renamed theorem, test or case and a missing file, sentence or field fail", () => {
  for (const kind of ["theorem", "test", "case"]) {
    const ref = first(kind);
    assert.match(without(edit(ref.file, ref.name, `${ref.name}_renamed`)), new RegExp(ref.name), kind);
  }
  assert.match(without((files) => files.delete(first("theorem").file)), /does not exist/);
  assert.match(without(edit("docs/TRUST.md", "There is no deadline", "There is a deadline")), /does not say/);
  assert.match(without(edit("protocol/generations/g0003/sources/register/PerpUpG0003/Register/Layout.lean", "abbrev TARGET_MAX", "abbrev TARGET_TOP")), /no field TARGET_MAX/);
});

test("a removed command, a moved settings word, a new instruction and a new exit state fail", () => {
  assert.match(without(edit("protocol/generations/g0004/client/exits.mjs", "'liquidate'", "'liquidated'")), /no command "liquidate"/);
  assert.match(without(edit("protocol/generations/g0004/client/released.mjs", "'reopen', ", "")), /^$/);
  assert.match(without(edit("protocol/generations/g0004/client/released.mjs", "'claim'", "'claims'")), /does not send "claim" for the released version/);
  assert.match(without(edit("protocol/generations/g0004/client/pool-commands.mjs", "lp.redeemResolved(, {holder", "lp.redeemResolved(, {payer")), /shares-ended.next: "redeem" is signed by anyone, the step says you/);
  assert.match(without(edit("protocol/generations/g0004/client/released-end.mjs", "core.claimResolved(, {payer", "core.claimResolved(, {owner")), /released: "claim" is signed by you, the step says anyone/);
  assert.match(without(edit("protocol/generations/g0004/client/portfolio-commands.mjs", "[liquidation(", "[other(")), /who signs "liquidate" is not found/);
  assert.match(without(edit("protocol/generations/g0004/README.md", "| `sell --x` |", "| `sell --x`, `other` |")), /the table names other, the steps do not/);
  assert.match(without(edit("protocol/generations/g0004/README.md", "`close --x`", "")), /the table does not name close/);
  const layout = "protocol/generations/g0003/sources/register/PerpUpG0003/Register/Layout.lean";
  assert.match(without(edit(layout, "noticeSeconds : UInt64 := 192", "noticeSeconds : UInt64 := 200")), /does not stand at 192/);
  assert.match(without(edit("protocol/generations/g0003/sources/register/PerpUpG0003/Register/Program.lean", "op <= 12", "op <= 13")), /other instructions than the list/);
  assert.match(without((files) => files.set("protocol/generations/g0004/README.md", `${files.get("protocol/generations/g0004/README.md")}| A new state | does | \`sell\` | | |`)), /"A new state" is missing/);
});

test("a question that checks another statement of the theorem fails", () => {
  const line = proven(real).find((l) => l.question);
  const ref = line.refs[0];
  assert.match(without(edit(ref.file, "theorem " + ref.name + " {", "theorem " + ref.name + " (changed) {")), /checks another statement/);
});

test("the readers of the client's commands, the exit table and a declaration", () => {
  assert.deepEqual(commandsOf("export const OPTIONS = {\n  status: [],\n  refresh: ['portfolio'], close: ['limit'],\n  'wind-down': [],\n};"), ["status", "refresh", "close", "wind-down"]);
  assert.deepEqual(exitStates("### What leaves how\n\n| State | a | Command |\n|---|---|---|\n| Position (long) | b | `close --limit` |\n\n### Next"), [{ state: "Position", commands: "`close --limit`", waits: "" }]);
  assert.deepEqual(releasedCommandsOf("const END = ['resolve'];\nconst MORE = ['close', 'withdraw'];\nexport const RELEASED_COMMANDS = ['cancel', ...MORE, ...END];"), ["sell", "reopen", "cancel", "close", "withdraw", "resolve"]);
  assert.ok(declares("theorem Cancel.once_more {x} : True", "once_more"));
  assert.ok(!declares("theorem once_more' : True\n-- theorem once_more", "once_more"));
});

test("who signs is read from the whole call and from every one of them", () => {
  assert.equal(signerOf("x = [lp.redeem(pool, {a: f(b), holder: wallet})]", "lp.redeem("), "you");
  assert.equal(signerOf("[lp.settle(pool, {payer: wallet, fund: f(1)}), {owner: wallet}]", "lp.settle("), "anyone");
  assert.equal(signerOf("lp.run({payer: wallet}); lp.run({user: wallet})", "lp.run("), "you");
  assert.equal(signerOf("line.trade(site, pool, {taker, wallet, market})", "line.trade(site"), "you");
  assert.equal(signerOf("nothing", "lp.run("), null);
});

test("every text a visitor reads is collected for the word list", () => {
  const texts = plainText(real.answers).map((t) => t.text);
  for (const q of real.answers.questions) assert.ok(texts.includes(q.released.answers[0].lead[0]), q.id);
  assert.ok(texts.includes(real.answers.powers.others[0].bound) && texts.includes(real.answers.questions[0].note));
  for (const e of real.answers.exits) for (const way of [e.next, e.released]) for (const text of [e.name, way.needs, way.steps[0].text, ...(way.after ? [way.after] : [])]) assert.ok(texts.includes(text), text);
});

test("the recorded reads hold the eight programs, the settings, the token and the vault", () => {
  const ids = real.reads.reads.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(real.reads.reads.filter((r) => r.field === "upgradeAuthority").map((r) => r.account), DEPLOYED.programs.map((p) => p.address));
  for (const id of ["register.operator", "register.noticeSeconds", "register.curveTarget", "register.curveFeeBps", "quoteMint.freezeAuthority", "vault.owner", "vault.delegate", "vault.closeAuthority", "vault.state"]) assert.ok(ids.includes(id), id);
  assert.equal(real.reads.commitment, "finalized");
  assert.equal(real.reads.network, "devnet");
});

test("the reader of the accounts takes each value from its place", () => {
  assert.equal(base58(Buffer.alloc(32)), "1".repeat(32));
  const data = Buffer.alloc(256);
  assert.throws(() => upgradeAuthority(data), /not a program data account/);
  data.writeUInt32LE(3, 0);
  assert.equal(upgradeAuthority(data), "none");
  data[12] = 1;
  data.fill(7, 13, 45);
  assert.equal(upgradeAuthority(data), base58(Buffer.alloc(32, 7)));
  const config = Buffer.alloc(256);
  assert.throws(() => registerConfig(config), /not a Register config/);
  config.writeBigUInt64LE(CONFIG_MAGIC, 0);
  config.writeBigUInt64LE(600n, CONFIG.noticeSeconds);
  assert.equal(registerConfig(config).noticeSeconds, "600");
  assert.equal(registerConfig(config).pendingRelease, "none");
  const token = Buffer.alloc(165);
  token[108] = 2;
  token.writeUInt32LE(1, 72);
  token.fill(9, 76, 108);
  assert.deepEqual([tokenAccount(token).state, tokenAccount(token).delegate], ["frozen", base58(Buffer.alloc(32, 9))]);
  assert.throws(() => readsFrom([null]), /an account is missing/);
});

test("a command that finds only the signer's own request counts as signed by you", () => {
  const next = "export const POOL_COMMANDS = {\n  execute: async (site, node, wallet, {nonce}, pool) => {\n    const record = await requestOf(site, node, wallet, pool, 0, nonce);\n    return [lp.executeRequest(pool, {payer: wallet, record})];\n  },\n  'settle-fees': async (site, node, wallet, args, pool) => [lp.settleFees(pool)],\n};";
  assert.ok(ownRecordOnly(next, "execute"));
  assert.ok(!ownRecordOnly(next, "settle-fees"));
  const released = "const state = command === 'collect' ? 1 : 0;\n  const found = chooseRequest(await mine(site, node, wallet, key, 'request'), state);\n  if (command === 'execute') return [execution(site)];";
  assert.ok(ownRecordOnly(released, "execute"));
  assert.ok(!ownRecordOnly(released, "resolve"));
});

test("execute is yours to sign in this client, and the exit says that the program lets anyone", () => {
  for (const exit of real.answers.exits) {
    for (const way of [exit.released, exit.next]) {
      if (!way.steps.some((s) => s.command === "execute")) continue;
      assert.equal(way.steps.find((s) => s.command === "execute").signer, "you", exit.id);
      assert.match(way.after, /program lets anyone execute a request, but this client sends .*only for the wallet that signs/, exit.id);
    }
  }
});

test("a curve share is not said to be sellable through the pause of a full curve", () => {
  const curve = released(real, "disappear").answers.find((a) => a.holdings.includes("curve"));
  assert.match(curve.short, /while the curve is open, and sales pause after it first fills up/);
});

test("what comes next is said as the step itself, in one sentence", () => {
  for (const q of real.answers.questions) {
    for (const { text } of [...q.released.open, ...q.next.open]) assert.match(text, /^[A-Z][a-z]+ [^.]*\.$/, text);
  }
  assert.match(after((all) => { released(all, "build").open[0].text = "No proof connects a source theorem to the built bytes."; }), /say the next step/);
  assert.equal(after((all) => { released(all, "build").open = []; }), "", "without an issue or a place in the plan there is no line");
});

test("a verdict stands only under a heading that asks yes or no, and it is yes or no", () => {
  assert.match(after((all) => { released(all, "leave").answers[0].state = "partly"; }), /"partly" is no verdict/);
  assert.match(after((all) => { released(all, "leave").answers[0].state = "open"; }), /"open" is no verdict/);
  assert.match(after((all) => { delete released(all, "leave").answers[0].state; }), /unknown state/);
  assert.match(after((all) => { released(all, "price").answers[0].state = "yes"; }), /asks no yes or no/);
  assert.match(after((all) => { released(all, "price").answers[0].asks = "Can you still leave?"; }), /needs a verdict/);
  assert.match(after((all) => { all.answers.questions.find((q) => q.id === "rules").asks = "Are they fixed?"; }), /needs a verdict/);
  const shown = real.answers.questions.flatMap((q) => q.released.answers.map((a) => a.state)).filter(Boolean);
  assert.ok(shown.includes("yes") && shown.includes("no") && shown.length < 21, "not every answer is a verdict");
});

test("a first answer carries no warning, and a question beside it is a question", () => {
  for (const word of real.words.notInFirst) {
    assert.match(after((all) => { released(all, "price").answers[0].lead = [`What you get ${word} here.`]; }), /is a warning/, word);
    assert.match(after((all) => { released(all, "price").answers[0].short = `What you get ${word} here.`; }), /is a warning/, word);
    assert.equal(after((all) => { released(all, "price").answers[0].more.push(`What you get ${word} here.`); }), "", word);
  }
  assert.match(after((all) => { released(all, "leave").answers[0].asks = "Only you."; }), /is a question/);
});

test("a statement proved by the author of the trading program says so, with the credit, and is not called open", () => {
  const lines = real.answers.questions.flatMap((q) => q.released.evidence).filter((l) => l.label === "Proved by its author");
  assert.equal(lines.length, 2);
  assert.ok(!real.answers.questions.flatMap((q) => q.released.evidence).some((l) => l.label === "Open" && /author of the trading program proved/.test(l.text)));
  const line = (all) => released(all, "money").evidence.find((l) => l.label === "Proved by its author");
  assert.match(after((all) => { line(all).text = "The author proved it."; }), /says "not checked on this page"/);
  assert.match(after((all) => { line(all).scope = "For its source."; }), /carries the credit/);
  assert.match(after((all) => { line(all).refs = []; }), /a reference is needed/);
});

test("the next version is told in one short line", () => {
  assert.match(after((all) => { delete all.answers.questions[0].next.line; }), /told in one short line/);
  assert.match(after((all) => { all.answers.questions[0].next.line = "One thing. Another thing."; }), /told in one short line/);
});

test("the limit of a trader's loss rests on a proven line about that holding", () => {
  const drop = (all) => { const v = released(all, "loss"); v.evidence = v.evidence.filter((l) => !(l.label === "Proven in Lean" && l.holdings?.includes("trading"))); };
  assert.match(after(drop), /loss.released: "no" for trading needs an open line/);
});
