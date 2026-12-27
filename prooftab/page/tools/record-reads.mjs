// node tools/record-reads.mjs [node url]
// Reads, from a Solana node at "finalized", who may still change what: the upgrade authority of the eight programs,
// the Register's operator and settings, the quote token's freeze authority and the state of the vault. One request,
// so every value belongs to one slot. It writes data/recorded-reads.json. Read only: it signs and sends nothing.
import { existsSync, realpathSync, writeFileSync } from "node:fs";
import { DEPLOYED } from "../js/deployed.js";

export const ENDPOINT = DEPLOYED.endpoint;
export const DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
export const ACCOUNTS = {
  register: "Hbrv8iXc1Jm8PEevB9b1PJ2DmK5CGEogNQu76enBv2Ns",
  quoteMint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
  vault: "Gxc77La8pq36TYvaopZvB5UgXoF7UFvruNiUMTTwp6pm",
};
/** Offsets of the Register's config account, as `Cfg` in register/PerpUpG0003/Register/Layout.lean. */
export const CONFIG = { operator: 16, pendingOperator: 48, pendingRelease: 136, curveTarget: 176, curveFeeBps: 184, noticeSeconds: 192 };
export const CONFIG_MAGIC = 0x3346434745525550n;
const LOADER = "BPFLoaderUpgradeab1e11111111111111111111111";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const SLICE = 256;

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(bytes) {
  let n = BigInt(`0x${Buffer.from(bytes).toString("hex") || "0"}`);
  let out = "";
  for (; n > 0n; n /= 58n) out = ALPHABET[Number(n % 58n)] + out;
  for (let i = 0; i < bytes.length && bytes[i] === 0; i++) out = `1${out}`;
  return out;
}

const must = (ok, what) => { if (!ok) throw new Error(what); };
const key = (data, at) => base58(data.subarray(at, at + 32));
/** An optional key of an SPL account: a four byte tag and the key. */
const option = (data, at) => (data.readUInt32LE(at) === 0 ? "none" : key(data, at + 4));

export function programData(data) {
  must(data.readUInt32LE(0) === 2, "not a program account");
  return key(data, 4);
}

export function upgradeAuthority(data) {
  must(data.readUInt32LE(0) === 3, "not a program data account");
  return data[12] === 0 ? "none" : key(data, 13);
}

export function registerConfig(data) {
  must(data.readBigUInt64LE(0) === CONFIG_MAGIC, "not a Register config account");
  const word = (at) => data.readBigUInt64LE(at).toString();
  const slot = (at) => (data.subarray(at, at + 32).every((b) => b === 0) ? "none" : key(data, at));
  return {
    operator: key(data, CONFIG.operator), pendingOperator: slot(CONFIG.pendingOperator), pendingRelease: slot(CONFIG.pendingRelease),
    curveTarget: word(CONFIG.curveTarget), curveFeeBps: word(CONFIG.curveFeeBps), noticeSeconds: word(CONFIG.noticeSeconds),
  };
}

export const freezeAuthority = (data) => option(data, 46);

export function tokenAccount(data) {
  return { owner: key(data, 32), delegate: option(data, 72), closeAuthority: option(data, 129), state: ["uninitialized", "initialized", "frozen"][data[108]] };
}

/** The reads of one answer of `getMultipleAccounts`; `accounts` are in the order of `requested`. */
export function readsFrom(accounts) {
  const eight = DEPLOYED.programs.length;
  must(accounts.length === 2 * eight + 3 && accounts.every(Boolean), "an account is missing");
  const bytes = accounts.map((a) => Buffer.from(a.data[0], "base64"));
  const reads = [];
  const add = (id, account, accountName, field, value) => reads.push({ id, account, accountName, field, value });
  DEPLOYED.programs.forEach(({ name, address }, i) => {
    must(accounts[i].owner === LOADER && accounts[eight + i].owner === LOADER, `${name}: unexpected owner`);
    const id = `authority.${name.toLowerCase().replaceAll(" ", "-")}`;
    add(id, address, `${name} program`, "upgradeAuthority", upgradeAuthority(bytes[eight + i]));
    reads.at(-1).programData = programData(bytes[i]);
  });
  const [config, mint, vault] = bytes.slice(2 * eight);
  for (const [field, value] of Object.entries(registerConfig(config))) add(`register.${field}`, ACCOUNTS.register, "Register config", field, value);
  must(accounts[2 * eight + 1].owner === TOKEN_PROGRAM && accounts[2 * eight + 2].owner === TOKEN_PROGRAM, "not token accounts");
  add("quoteMint.freezeAuthority", ACCOUNTS.quoteMint, "Quote token mint", "freezeAuthority", freezeAuthority(mint));
  for (const [field, value] of Object.entries(tokenAccount(vault))) add(`vault.${field}`, ACCOUNTS.vault, "Vault", field, value);
  return reads;
}

async function rpc(url, method, params = []) {
  const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
  must(response.ok, `${method}: HTTP ${response.status}`);
  const { result, error } = await response.json();
  must(!error, `${method}: ${error?.message}`);
  return result;
}

export async function record(url = ENDPOINT) {
  must((await rpc(url, "getGenesisHash")) === DEVNET_GENESIS, "this node is not Devnet");
  const read = (keys, more) => rpc(url, "getMultipleAccounts", [keys, { encoding: "base64", commitment: "finalized", dataSlice: { offset: 0, length: SLICE }, ...more }]);
  const programs = DEPLOYED.programs.map((p) => p.address);
  const first = await read(programs);
  const data = first.value.map((a) => programData(Buffer.from(a.data[0], "base64")));
  const { context, value } = await read([...programs, ...data, ACCOUNTS.register, ACCOUNTS.quoteMint, ACCOUNTS.vault], { minContextSlot: first.context.slot });
  const time = await rpc(url, "getBlockTime", [context.slot]);
  return {
    recordedBy: "PerpUp", network: "devnet", genesisHash: DEVNET_GENESIS, endpoint: url, commitment: "finalized",
    slot: context.slot, time: new Date(time * 1000).toISOString(), reads: readsFrom(value),
  };
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const result = await record(process.argv[2]);
  writeFileSync(new URL("../data/recorded-reads.json", import.meta.url), `${JSON.stringify(result, null, 1)}\n`);
  console.log(`slot ${result.slot}, ${result.time}: ${result.reads.length} reads`);
}
