import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { after, before, test } from "node:test";
import { compareImage, fromBase58, NotAProgram, readProgram, toBase58, Unavailable } from "../kit/solana.js";
import { createRpcReader } from "../kit/rpc-reader.js";
import { checkChain } from "../kit/kit.js";

const V3 = "BPFLoaderUpgradeab1e11111111111111111111111", V2 = "BPFLoader2111111111111111111111111111111111", V4 = "LoaderV411111111111111111111111111111111111";
const DEVNET = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const key = (n) => new Uint8Array(32).fill(n);
const [PROGRAM, DATA, OWNER] = [toBase58(key(7)), toBase58(key(8)), key(9)];
const FILE = Uint8Array.from([127, 69, 76, 70, 1, 2, 3, 0, 5]);
const le = (n, bytes) => Uint8Array.from({ length: bytes }, (_, i) => Number((BigInt(n) >> BigInt(8 * i)) & 255n));
const cat = (...parts) => Uint8Array.from(parts.flatMap((p) => [...p]));
const v3Program = cat(le(2, 4), key(8));
const v3Data = (authority, file = FILE) => cat(le(3, 4), le(1234, 8), authority ? cat([1], authority) : new Uint8Array(33), file, new Uint8Array(20));

let accounts, answer, seen, server, rpc, reads = 0;
before(() => new Promise((resolve) => {
  server = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    const { id, method, params } = JSON.parse(body);
    seen.push([method, params]);
    if (answer) return answer(res);
    if (method === "getGenesisHash") return res.end(JSON.stringify({ jsonrpc: "2.0", id, result: DEVNET }));
    assert.equal(method, "getMultipleAccounts");
    const now = typeof accounts === "function" ? accounts(reads++) : accounts;
    const value = params[0].map((address) => now[address]).map((found) => (found ? { owner: found[0], executable: found[2] ?? true, data: [Buffer.from(found[1]).toString("base64"), "base64"] } : null));
    res.end(JSON.stringify({ jsonrpc: "2.0", id, result: { context: { slot: 500 + reads }, value } }));
  }).listen(0, "127.0.0.1", () => { rpc = `http://127.0.0.1:${server.address().port}`; resolve(); });
}));
after(() => server.close());
const read = (found, how) => { accounts = found; answer = how; seen = []; reads = 0; return readProgram(reader(), PROGRAM); };
const reader = () => createRpcReader({ endpoint: rpc });

test("addresses survive the round trip, others are refused", () => {
  for (const bytes of [key(0), key(255), cat(new Uint8Array(3), new Uint8Array(29).fill(200))]) assert.deepEqual(fromBase58(toBase58(bytes)), bytes);
  assert.equal(toBase58(key(0)), "1".repeat(32));
  for (const bad of ["", "abc", "0".repeat(40), "1".repeat(33), "z".repeat(44), undefined, `${PROGRAM} `]) assert.equal(fromBase58(bad), undefined, bad);
});

test("loader v3 without a key: file, zeros and no authority", async () => {
  const r = await read({ [PROGRAM]: [V3, v3Program], [DATA]: [V3, v3Data(null), false] });
  assert.deepEqual([r.authority, r.deployedSlot, r.cluster, r.dataAddress], [null, 1234, "devnet", DATA]);
  assert.deepEqual(compareImage(r.image, FILE), { same: true, bytes: FILE.length, padding: 20 });
  assert.equal(seen[2][1][1].commitment, "finalized");
});

test("program and data account come from one answer, and the slot belongs to it", async () => {
  const other = cat(le(2, 4), key(6));
  const old = { [PROGRAM]: [V3, v3Program], [DATA]: [V3, v3Data(null), false] };
  const r = await read(() => old);
  assert.deepEqual([seen.at(-1)[1][0], r.slot], [[PROGRAM, DATA], 502]);
  // Between the two reads the address starts to point somewhere else, or the program is gone.
  await assert.rejects(read((n) => (n === 0 ? old : { ...old, [PROGRAM]: [V3, other] })), Unavailable);
  await assert.rejects(read((n) => (n === 0 ? old : { [DATA]: old[DATA] })), Unavailable);
});

test("an answer with too few accounts says nothing", async () => {
  await assert.rejects(read({}, (res) => res.end(JSON.stringify({ jsonrpc: "2.0", id: 1, result: DEVNET }))), Unavailable);
  const short = (body) => async (url, { body: sent }) => { const { id, method } = JSON.parse(sent); return new Response(JSON.stringify({ jsonrpc: "2.0", id, result: method === "getGenesisHash" ? DEVNET : body })); };
  for (const body of [{ context: { slot: 1 }, value: [] }, { context: { slot: 1 }, value: null }, { value: [null] }]) {
    await assert.rejects(readProgram(createRpcReader({ endpoint: rpc, fetch: short(body) }), PROGRAM), Unavailable);
  }
});

test("loader v3 with a key names it", async () => {
  assert.equal((await read({ [PROGRAM]: [V3, v3Program], [DATA]: [V3, v3Data(OWNER), false] })).authority, toBase58(OWNER));
});

test("loader v2 and v4", async () => {
  assert.equal((await read({ [PROGRAM]: [V2, FILE] })).authority, null);
  const v4 = (status) => cat(le(77, 8), OWNER, le(status, 8), FILE);
  assert.equal((await read({ [PROGRAM]: [V4, v4(1)] })).authority, toBase58(OWNER));
  assert.equal((await read({ [PROGRAM]: [V4, v4(2)] })).authority, null);
  await assert.rejects(read({ [PROGRAM]: [V4, v4(0)] }), NotAProgram);
});

test("no program at the address", async () => {
  const system = "11111111111111111111111111111111";
  await assert.rejects(read({}), NotAProgram);
  await assert.rejects(read({ [PROGRAM]: [system, FILE] }), NotAProgram);
  await assert.rejects(read({ [PROGRAM]: [V3, v3Program] }), NotAProgram);
  await assert.rejects(read({ [PROGRAM]: [V3, v3Program], [DATA]: [system, v3Data(null)] }), NotAProgram);
  await assert.rejects(read({ [PROGRAM]: [V3, v3Program], [DATA]: [V3, cat(le(0, 4), new Uint8Array(60))] }), NotAProgram);
  await assert.rejects(readProgram(reader(), "nonsense"), NotAProgram);
});

test("a server that fails says nothing about the program", async () => {
  await assert.rejects(read({}, (res) => { res.statusCode = 429; res.end(); }), Unavailable);
  await assert.rejects(read({}, (res) => res.end("<html>")), Unavailable);
  await assert.rejects(read({}, (res) => res.end('{"error":{"message":"busy"}}')), Unavailable);
  await assert.rejects(read({}, (res) => res.end('{"result":{}}')), Unavailable);
  await assert.rejects(readProgram(createRpcReader({ endpoint: "http://127.0.0.1:1" }), PROGRAM), Unavailable);
});

test("only the exact file followed by zeros counts as the same", () => {
  const image = cat(FILE, new Uint8Array(4));
  assert.equal(compareImage(image, FILE).same, true);
  assert.equal(compareImage(FILE, FILE).same, true);
  assert.equal(compareImage(image, FILE.subarray(0, 8)).same, false);
  assert.equal(compareImage(FILE.subarray(0, 8), FILE).same, false);
  assert.equal(compareImage(cat(FILE, [0, 0, 1]), FILE).same, false);
  assert.equal(compareImage(cat([0], FILE), FILE).same, false);
  assert.equal(compareImage(image, new Uint8Array()).same, false);
});

test("the comparison tells every step and ends the same way as its events", async () => {
  const run = async (found, wanted, how) => {
    [accounts, answer, seen] = [found, how, []];
    const events = [];
    const result = await checkChain({ address: PROGRAM, readAccounts: reader(), onEvent: (e) => events.push(e), ...wanted });
    const compared = events.filter((e) => e.type === "chain.compared").map((e) => e.same);
    return [result, compared, events.map((e) => e.type)];
  };
  const live = { [PROGRAM]: [V3, v3Program], [DATA]: [V3, v3Data(null), false] };
  const published = { sha256: createHash("sha256").update(FILE).digest("hex"), bytes: FILE.length };
  for (const wanted of [{ file: FILE }, { published }]) {
    const [result, compared, types] = await run(live, wanted);
    assert.deepEqual([result.outcome, result.authority, compared.every(Boolean)], ["same", null, true]);
    assert.deepEqual([types[0], types[1], types.at(-1)], ["chain.reading", "chain.read", "chain.key"]);
  }
  // The published file gives real slices. A file with another hash is not used.
  const slices = async (file) => (await run(live, { published: { ...published, file } }))[1];
  assert.deepEqual([await slices(FILE), await slices(FILE.with(0, 1)), await slices(FILE.subarray(1))], [FILE.length, 1, 1].map((n) => Array(n).fill(true)));
  const tail = cat(FILE, [9]);
  for (const [image, wanted] of [[tail, { file: FILE }], [tail, { published }], [tail, { published: { ...published, file: FILE } }], [FILE.with(4, 9), { published: { ...published, file: FILE } }], [FILE.with(4, 9), { file: FILE }], [FILE.with(4, 9), { published }], [FILE, { file: cat(FILE, new Uint8Array(40)) }], [FILE, { file: new Uint8Array() }]]) {
    const [result, compared] = await run({ ...live, [DATA]: [V3, v3Data(OWNER, image), false] }, wanted);
    assert.deepEqual([result.outcome, compared.includes(false)], ["different", true]);
  }
  const [gone, compared] = await run({}, { file: FILE });
  assert.deepEqual([gone.outcome, compared], ["different", [false]]);
  const [busy, , types] = await run(live, { file: FILE }, (res) => { res.statusCode = 500; res.end(); });
  assert.deepEqual([busy.outcome, types], ["unavailable", ["chain.reading", "failed"]]);
});

// Third outside review, split: the joint read can come from a node that is behind.
const good = () => ({ [PROGRAM]: [V3, v3Program], [DATA]: [V3, v3Data(null), false] });
const scripted = (second) => {
  const calls = [];
  const account = (address) => { const [owner, data, executable = true] = good()[address]; return { owner, data, executable }; };
  const readAccounts = async (addresses, options) => {
    calls.push(options);
    const answer = { slot: calls.length === 1 ? 200 : 201, accounts: addresses.map(account) };
    return calls.length === 1 ? answer : second(answer);
  };
  return { calls, readAccounts };
};

test("the joint read must not be older than the read that found the data account", async () => {
  await assert.rejects(readProgram(scripted((a) => ({ ...a, slot: 100 })).readAccounts, PROGRAM), Unavailable);
  const same = scripted((a) => ({ ...a, slot: 200 }));
  assert.equal((await readProgram(same.readAccounts, PROGRAM)).slot, 200);
  assert.equal(same.calls[1].minContextSlot, 200);
});

test("the node is told the oldest slot it may answer from", async () => {
  await read(() => good());
  assert.equal(seen.at(-1)[1][1].minContextSlot, 501);
  assert.equal(seen[1][1][1].minContextSlot, undefined);
});

test("the joint read must still show an executable program", async () => {
  const off = scripted((a) => ({ ...a, accounts: [{ ...a.accounts[0], executable: false }, a.accounts[1]] }));
  await assert.rejects(readProgram(off.readAccounts, PROGRAM), NotAProgram);
});
