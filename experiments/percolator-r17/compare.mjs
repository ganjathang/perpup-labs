// SPDX-License-Identifier: Apache-2.0
// Compares the CLI's instruction builders with the examples in ./lean.json. Offline, with synthetic keys.
// Run in the root of the pinned CLI repository: node --import tsx compare.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PublicKey, SystemProgram } from "@solana/web3.js";
import * as c from "./src/next/core.ts";
import * as a from "./src/next/adapter.ts";
import * as wire from "./src/next/wire.ts";

const SPL_TOKEN = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const INSTRUCTIONS_SYSVAR = new PublicKey("Sysvar1nstructions1111111111111111111111111");
assert.ok(wire.TOKEN_PROGRAM.equals(SPL_TOKEN), "wire.ts names another token program");

// One distinct key for each account role. A role that is not listed here is rejected.
const ROLES = ("program oracleProgram dex payer mint vault token sys market oracle adapter authority core feed " +
  "quoteFeed mkt pfl owner goal source buyer seller buyerOwner sellerOwner market0 market1 taker takerOwner " +
  "maker matcher ctx instructions auth dest portfolio loser").split(" ");
const k = Object.fromEntries(ROLES.map((role, i) => [role, new PublicKey(Buffer.alloc(32, i + 1))]));
k.token = SPL_TOKEN;
k.sys = SystemProgram.programId;
k.instructions = INSTRUCTIONS_SYSVAR;
k.authority = PublicKey.findProgramAddressSync([Buffer.from("orac"), k.adapter.toBuffer()], k.oracleProgram)[0];

// A shape is a predicate, a tuple of shapes, or an object with exactly the named fields.
const is = (expected) => (v) => v === expected;
const bool = (v) => typeof v === "boolean";
const bit = (v) => v === "0" || v === "1";
const u64 = (v) => typeof v === "string" && /^(0|[1-9][0-9]{0,19})$/.test(v) && BigInt(v) <= wire.U64_MAX;
const hexKey = (v) => typeof v === "string" && /^[0-9a-f]{64}$/.test(v);
const hexBytes = (v) => typeof v === "string" && /^([0-9a-f]{2})+$/.test(v);
const isObject = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
function matches(v, shape) {
  if (typeof shape === "function") return shape(v);
  if (Array.isArray(shape)) {
    return Array.isArray(v) && v.length === shape.length && shape.every((s, i) => matches(v[i], s));
  }
  return isObject(v) && Object.keys(v).length === Object.keys(shape).length &&
    Object.entries(shape).every(([field, s]) => Object.hasOwn(v, field) && matches(v[field], s));
}
const accountList = (v) =>
  Array.isArray(v) && v.every((entry) => matches(entry, [(role) => ROLES.includes(role), bool, bool]));

const d = { program: k.program, dex: k.dex, mint: k.mint, vault: k.vault };
const ref = (i) => ({ market: k[`market${i}`], marketId: BigInt(i + 1) });
const holder = (owner, ...markets) => ({ owner, legs: markets.map(ref), matcherCtx: k.ctx });

const example = (call, args, build) => ({ call, args, build });
const excluded = (call, args, reason) => ({ call, args, reason });

const KEY_TERMS = ["rewardRecipient", "insuranceAuth", "bufferAuth", "rentTo"];
const U64_TERMS = ["imBps", "mmBps", "liqFeeBps", "tradeFeeBps", "maxMoveBps", "maxOi", "maxStaleness", "minMm",
  "fundingCfg", "maxFrontBps"];
// Where two examples share a builder, a pinned argument tells them apart.
const createMarket = (imBps) => example(
  "createMarket",
  {
    ...Object.fromEntries(U64_TERMS.map((t) => [t, u64])),
    ...Object.fromEntries(KEY_TERMS.map((t) => [t, hexKey])),
    imBps: is(imBps),
  },
  (z) => c.createMarket(d, k.market, k.oracle, Object.fromEntries(Object.entries(z).map(
    ([t, v]) => [t, KEY_TERMS.includes(t) ? new PublicKey(Buffer.from(v, "hex")) : BigInt(v)]))),
);
const deposit = (call, amount = u64) =>
  example(call, { amount }, (z) => c[call](d, k.goal, k.payer, k.source, BigInt(z.amount)));
const payout = (call) =>
  example(call, { amount: u64 }, (z) => c[call](d, k.mkt, k.auth, k.dest, BigInt(z.amount)));

const LINE = { sellerOnlyReduces: bool, quantity: u64, price: u64, buyerOnlyReduces: bool };
const trade = (buyerMarkets, lines) => example("trade", { orders: Array(lines).fill(LINE) }, (z) => c.trade(d, {
  buyerKey: k.buyer, buyer: holder(k.buyerOwner, ...buyerMarkets),
  sellerKey: k.seller, seller: holder(k.sellerOwner),
  orders: z.orders
    .map((o, i) => ({ ...ref(i), ...o, qty: BigInt(o.quantity), price: BigInt(o.price) }))
    .filter((o) => o.qty),
}));

// All examples of the fixture, in its order.
const EXAMPLES = {
  initDex: example("initDex", { allowFreeze: bit }, (z) => c.initDex(d, k.payer, z.allowFreeze === "1")),
  createFirstMarket: createMarket("3334"),
  createSecondMarket: createMarket("2500"),
  adapterInit: excluded("adapterInit", isObject, "hybrid"),
  recordBase: example("adapterRecord", { quote: is(false), format: is("1") },
    (z) => a.record(k.oracleProgram, k.adapter, k.feed, Number(z.format))),
  recordQuote: excluded("adapterRecord", { quote: is(true), format: is("1") }, "quote"),
  crank: example("adapterCrank", {}, () => a.crank(k.oracleProgram, k.core, k.adapter, k.market)),
  ...Object.fromEntries(Array.from({ length: 13 }, (_, i) =>
    [`price${i}`, excluded("updateOracle", { amount: u64 }, "direct update")])),
  initPortfolio: example("initPortfolio", {}, () => c.initPortfolio(d, k.pfl, k.owner)),
  depositLarge: deposit("depositCollateral", is("1000000000")),
  depositSmall: deposit("depositCollateral", is("130000000")),
  openFirst: trade([], 1),
  openSecond: trade([0], 2),
  // The buyer's positions are in reverse order: the builder has to sort the markets.
  closeSome: trade([1, 0], 2),
  matcherFill: example("tradeWithMatcher",
    { orders: [{ takerBuys: bool, quantity: u64, onlyReduces: bool, limit: u64 }] },
    (z) => c.tradeWithMatcher(d, {
      takerKey: k.taker, taker: holder(k.takerOwner), makerKey: k.maker, maker: holder(k.owner),
      matcherProgram: k.matcher,
      orders: z.orders.map((o, i) => ({
        ...ref(i), takerBuys: o.takerBuys, onlyReduce: o.onlyReduces, maxQty: BigInt(o.quantity), limit: BigInt(o.limit),
      })),
    })),
  depositInsurance: deposit("depositInsurance"),
  depositBuffer: deposit("depositBuffer"),
  withdrawInsurance: payout("withdrawInsurance"),
  withdrawBuffer: payout("withdrawBuffer"),
  claimReward: payout("claimReward"),
  withdrawCollateral: example("withdrawCollateral", { amount: u64 },
    (z) => c.withdrawCollateral(d, k.pfl, holder(k.owner, 0), k.dest, BigInt(z.amount))),
  refresh: example("refreshPortfolio", {}, () => c.refresh(d, k.portfolio, holder(k.owner, 0))),
  setMatcher: example("setMatcher", {}, () => c.setMatcher(k.program, k.pfl, k.owner, k.ctx)),
  takeover: example("takeover", { quantities: [u64] }, (z) => c.takeover(d, {
    market: k.market0, loserKey: k.loser, loser: holder(k.buyerOwner, 0), takerKey: k.taker, taker: holder(k.owner),
    contracts: BigInt(z.quantities[0]),
  })),
  liquidate: example("liquidate", {}, () => c.closeBroke(d, k.portfolio, holder(k.owner, 0))),
  startWindDown: example("startWindDown", {}, () => c.startWindDown(k.program, k.mkt)),
  clearPosition: example("clearPosition", {}, () => c.clearPosition(k.program, k.mkt, k.pfl)),
  resolve: example("resolveMarket", {}, () => c.resolveMarket(k.program, k.mkt)),
  claimResolved: example("claimResolved", { place: is("1") },
    (z) => c.claimResolved(k.program, k.mkt, k.pfl, Number(z.place))),
  closePortfolio: example("closePortfolio", {}, () => c.closePortfolio(k.program, k.pfl, k.owner)),
  closeMarket: example("closeMarket", {}, () => c.closeMarket(k.program, k.mkt, k.dest)),
};
const ADAPTER_CALLS = new Set(["adapterRecord", "adapterCrank"]);

const { calls } = JSON.parse(readFileSync(new URL("./lean.json", import.meta.url), "utf8"));
assert.ok(Array.isArray(calls), "lean.json: calls is not a list");
assert.equal(Object.keys(EXAMPLES).length, 43);
assert.deepEqual(calls.map((row) => row?.name), Object.keys(EXAMPLES),
  "lean.json: not the expected 43 examples in the expected order");
// Every row is validated before any builder runs.
for (const row of calls) {
  const { call, args } = EXAMPLES[row.name];
  const shape = {
    name: is(row.name), data: hexBytes, call: is(call), args: (v) => matches(v, args), accounts: accountList,
  };
  assert.ok(matches(row, shape), `lean.json: ${row.name} is malformed or has unexpected content`);
}

const matched = { data: 0, keys: 0, signer: 0, writable: 0, programId: 0 };
const skipped = [];
let compared = 0;
for (const row of calls) {
  const { build, reason } = EXAMPLES[row.name];
  if (!build) {
    skipped.push(`${row.name} (${reason})`);
    continue;
  }
  const ix = build(row.args);
  const sameCount = ix.keys.length === row.accounts.length;
  const every = (ok) => sameCount && ix.keys.every((meta, i) => ok(meta, ...row.accounts[i]));
  const result = {
    data: ix.data.toString("hex") === row.data,
    keys: every((meta, role) => meta.pubkey.equals(k[role])),
    signer: every((meta, _role, signer) => meta.isSigner === signer),
    writable: every((meta, _role, _signer, writable) => meta.isWritable === writable),
    programId: ix.programId.equals(ADAPTER_CALLS.has(row.call) ? k.oracleProgram : k.program),
  };
  compared++;
  for (const [field, ok] of Object.entries(result)) matched[field] += Number(ok);
  if (Object.values(result).includes(false)) {
    console.error("mismatch", row.name, result, {
      data: ix.data.toString("hex"), flags: ix.keys.map((m) => [m.isSigner, m.isWritable]), expected: row,
    });
  }
}

console.log(`compared ${compared}, excluded ${skipped.length}`);
console.log("matched:", matched);
console.log(`excluded: ${skipped.join(", ")}`);
assert.deepEqual([compared, skipped.length], [28, 15]);
if (Object.values(matched).some((n) => n !== compared)) process.exitCode = 1;
