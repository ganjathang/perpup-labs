// Understands the accounts of a deployed program: its bytes and who can still change it.
// The network part is rpc-reader.js. A server can lie: whoever wants more asks several.

export const LOADERS = {
  NativeLoader1111111111111111111111111111111: "native",
  BPFLoader1111111111111111111111111111111111: "v1",
  BPFLoader2111111111111111111111111111111111: "v2",
  BPFLoaderUpgradeab1e11111111111111111111111: "v3",
  LoaderV411111111111111111111111111111111111: "v4",
};
export const DEVNET_GENESIS_HASH = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
export const MAINNET_GENESIS_HASH = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

// Loader v3 accounts: u32 tag, then for a program the address of its data account; for a data
// account u64 slot, one byte "has a key", 32 bytes key. The bytes of the program start at 45.
const [V3_PROGRAM, V3_DATA] = [2, 3];
const V3_HEADER = 45;
// Loader v4: u64 slot, 32 bytes key or next version, u64 status.
const V4_HEADER = 48;
const V4_STATUS = ["retracted", "deployed", "finalized"];
const KEY_BYTES = 32;

/** The network or the server failed. Nothing is known. */
export class Unavailable extends Error {}
/** The answer is clear: this address does not hold a running program. */
export class NotAProgram extends Error {}

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function toBase58(bytes) {
  let n = bytes.reduce((v, b) => v * 256n + BigInt(b), 0n), text = "";
  for (; n > 0n; n /= 58n) text = ALPHABET[Number(n % 58n)] + text;
  const first = bytes.findIndex((b) => b !== 0);
  return "1".repeat(first < 0 ? bytes.length : first) + text;
}

/** 32 bytes of an address, or undefined when the text is not an address. */
export function fromBase58(text) {
  if (typeof text !== "string" || text.length < KEY_BYTES || text.length > 44) return undefined;
  let n = 0n;
  for (const c of text) {
    const digit = ALPHABET.indexOf(c);
    if (digit < 0) return undefined;
    n = n * 58n + BigInt(digit);
  }
  const out = new Uint8Array(KEY_BYTES);
  for (let i = KEY_BYTES - 1; i >= 0; i--, n /= 256n) out[i] = Number(n % 256n);
  return n === 0n && toBase58(out) === text ? out : undefined;
}

const u32 = (data, at) => new DataView(data.buffer, data.byteOffset).getUint32(at, true);
const u64 = (data, at) => new DataView(data.buffer, data.byteOffset).getBigUint64(at, true);

/** Data account of a loader v3 program. `authority` is null when nobody can change the program. */
export function readProgramData(data) {
  if (data.length < V3_HEADER || u32(data, 0) !== V3_DATA || data[12] > 1) throw new NotAProgram("the data account of this program is closed or damaged");
  return {
    image: data.subarray(V3_HEADER), deployedSlot: Number(u64(data, 4)),
    authority: data[12] === 1 ? toBase58(data.subarray(13, V3_HEADER)) : null,
  };
}

function readV4(data) {
  const status = data.length >= V4_HEADER ? V4_STATUS[Number(u64(data, 40))] : undefined;
  if (status !== "deployed" && status !== "finalized") throw new NotAProgram("this program is switched off");
  return {
    image: data.subarray(V4_HEADER), deployedSlot: Number(u64(data, 0)),
    authority: status === "finalized" ? null : toBase58(data.subarray(8, 40)),
  };
}

/** For rpc-reader.js, which only asks whether a text is an address. */
export const publicKey = (text) => fromBase58(text) ?? null;

async function read(readAccounts, addresses, options) {
  try {
    return await readAccounts(addresses, options);
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Unavailable(error.message);
  }
}

/**
 * `readAccounts(addresses, { cluster, commitment })` resolves to `{ slot, accounts }`, all from this one slot,
 * each account `{ owner, executable, data }` or null, from a slot not below `minContextSlot`, like `createRpcReader` in rpc-reader.js. It has to make
 * sure that it talks to the right network.
 * Resolves to `{ image, authority, deployedSlot, loader, slot, cluster, dataAddress }`. `image` is the program
 * file followed by whatever the account holds after it. Nothing is cut off here, because only a
 * comparison with the file in the theorem can tell where the file ends. A loader v3 program is read again
 * together with its data account, so that the pointer, the bytes and the key are from one moment.
 */
export async function readProgram(readAccounts, address, { cluster = "devnet" } = {}) {
  if (!fromBase58(address)) throw new NotAProgram(`${address} is not a Solana address`);
  const options = { cluster, commitment: "finalized" };
  const { slot, accounts: [found] } = await read(readAccounts, [address], options);
  if (!found) throw new NotAProgram("there is nothing at this address");
  const { owner, executable, data } = found;
  const loader = Object.hasOwn(LOADERS, owner) ? LOADERS[owner] : undefined;
  if (!loader || loader === "native" || (!executable && loader !== "v4")) throw new NotAProgram("there is no program at this address");
  const place = { loader, cluster, slot, dataAddress: address };
  if (loader === "v4") return { ...place, ...readV4(data) };
  if (loader !== "v3") return { ...place, image: data, deployedSlot: null, authority: null };
  if (data.length < 36 || u32(data, 0) !== V3_PROGRAM) throw new NotAProgram("there is no program at this address");
  const dataAddress = toBase58(data.subarray(4, 36));
  const together = await read(readAccounts, [address, dataAddress], { ...options, minContextSlot: slot });
  // The node is asked for this, and checked, because a node that is behind can answer all the same.
  if (!(together.slot >= slot)) throw new Unavailable("the second answer is older than the first one");
  const [again, second] = together.accounts;
  if (again?.owner !== owner || again.data.length !== data.length || again.data.some((b, i) => b !== data[i])) {
    throw new Unavailable("the program changed while it was read");
  }
  if (!again.executable) throw new NotAProgram("there is no program at this address");
  if (!second || second.owner !== owner) throw new NotAProgram("the data account of this program is closed");
  return { ...place, slot: together.slot, dataAddress, ...readProgramData(second.data) };
}

/** Whether the account holds exactly `file`, followed by zero bytes only. */
export function compareImage(image, file) {
  if (file.length === 0) return { same: false, reason: "the theorem names an empty file" };
  if (image.length < file.length) return { same: false, reason: `the program on Solana has ${image.length} bytes, the theorem is about ${file.length}` };
  const different = file.findIndex((b, i) => image[i] !== b);
  if (different >= 0) return { same: false, reason: `the first difference is at byte ${different}` };
  const rest = image.subarray(file.length).findIndex((b) => b !== 0);
  if (rest >= 0) return { same: false, reason: `the account holds other data after the file, at byte ${file.length + rest}` };
  return { same: true, bytes: file.length, padding: image.length - file.length };
}
