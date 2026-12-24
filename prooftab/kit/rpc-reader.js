import { DEVNET_GENESIS_HASH, MAINNET_GENESIS_HASH, publicKey } from "./solana.js";

const DEFAULT_TIMEOUT_MS = 5000;
const DEFAULT_MAX_RESPONSE_BYTES = 1024 * 1024;
const MAX_RETRIES = 2;
const GENESIS_FORMAT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const GENESIS = new Map([["devnet", DEVNET_GENESIS_HASH], ["mainnet", MAINNET_GENESIS_HASH]]);

const MESSAGES = {
  "wrong-node-chain": "The Solana node is on a different network.",
  "invalid-account-response": "The Solana node sent a response this check could not read.",
  "node-failed": "The Solana node could not provide the account.",
  "response-too-large": "The Solana node sent more data than this check can read.",
  timeout: "The Solana node took too long to respond.",
  cancelled: "The account check was cancelled.",
};

export class RpcReaderError extends Error {
  constructor(reason) {
    super(MESSAGES[reason]);
    this.name = reason === "cancelled" ? "AbortError" : "RpcReaderError";
    this.reason = reason;
  }
}

class RetryableRpcError extends RpcReaderError {
  constructor() {
    super("node-failed");
  }
}

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonnegativeInteger(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

function readEnvelope(text, id) {
  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new RpcReaderError("invalid-account-response");
  }
  if (!isRecord(payload) || payload.jsonrpc !== "2.0" || payload.id !== id ||
      Object.hasOwn(payload, "result") === Object.hasOwn(payload, "error")) {
    throw new RpcReaderError("invalid-account-response");
  }
  if (Object.hasOwn(payload, "error")) {
    const { error } = payload;
    if (!isRecord(error) || !Number.isSafeInteger(error.code) || typeof error.message !== "string") {
      throw new RpcReaderError("invalid-account-response");
    }
    throw new RpcReaderError("node-failed");
  }
  return payload.result;
}

function readAccounts(result, count) {
  if (!isRecord(result) || !isRecord(result.context) || !isNonnegativeInteger(result.context.slot) ||
      !Array.isArray(result.value) || result.value.length !== count) {
    throw new RpcReaderError("invalid-account-response");
  }
  return { slot: result.context.slot, accounts: result.value.map(readAccountValue) };
}

function readAccountValue(value) {
  if (value === null) return null;
  if (!isRecord(value) || !publicKey(value.owner) || typeof value.executable !== "boolean" ||
      !Array.isArray(value.data) || value.data.length !== 2 ||
      typeof value.data[0] !== "string" || value.data[1] !== "base64") {
    throw new RpcReaderError("invalid-account-response");
  }

  let decoded;
  try {
    decoded = atob(value.data[0]);
  } catch {
    throw new RpcReaderError("invalid-account-response");
  }
  if (btoa(decoded) !== value.data[0] || (Object.hasOwn(value, "space") && value.space !== decoded.length)) {
    throw new RpcReaderError("invalid-account-response");
  }
  return { owner: value.owner, executable: value.executable, data: Uint8Array.from(decoded, (byte) => byte.charCodeAt(0)) };
}

async function readResponseText(response, limit, signal) {
  if (Number(response.headers.get("content-length")) > limit) {
    void response.body?.cancel().catch(() => {});
    throw new RpcReaderError("response-too-large");
  }
  if (!response.body) throw new RpcReaderError("invalid-account-response");

  const reader = response.body.getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let text = "";
  let finished = false;
  signal.addEventListener("abort", cancel, { once: true });
  try {
    while (true) {
      let chunk;
      try {
        signal.throwIfAborted();
        chunk = await reader.read();
      } catch {
        signal.throwIfAborted();
        throw new RetryableRpcError();
      }
      signal.throwIfAborted();
      if (chunk.done) finished = true;
      else {
        size += chunk.value.byteLength;
        if (size > limit) throw new RpcReaderError("response-too-large");
      }
      try {
        text += decoder.decode(chunk.value, { stream: !finished });
      } catch {
        throw new RpcReaderError("invalid-account-response");
      }
      if (finished) return text;
    }
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!finished) cancel();
    reader.releaseLock();
  }
}

async function withAbort(signal, work) {
  signal.throwIfAborted();
  let onAbort;
  const aborted = new Promise((_, reject) => {
    onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
  });
  try {
    return await Promise.race([aborted, work()]);
  } finally {
    signal.removeEventListener("abort", onAbort);
  }
}

/**
 * A finalized Solana reader for one check or group of checks. The caller supplies the endpoint.
 * `(addresses, { cluster, commitment, minContextSlot }) => { slot, accounts }`. One call is one request, so all accounts of an
 * answer are from the same slot. The node's genesis hash must match `devnet` (the default) or `mainnet`.
 */
export function createRpcReader({
  endpoint,
  fetch: fetchImpl = globalThis.fetch?.bind(globalThis),
  signal,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  maxResponseBytes = DEFAULT_MAX_RESPONSE_BYTES,
}) {
  const url = new URL(endpoint);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.hash) {
    throw new TypeError("Use an HTTP or HTTPS RPC endpoint without credentials or a fragment.");
  }
  if (typeof fetchImpl !== "function" || !Number.isSafeInteger(timeoutMs) || timeoutMs < 1 ||
      timeoutMs > 2_147_483_647 || !Number.isSafeInteger(maxResponseBytes) || maxResponseBytes < 1) {
    throw new TypeError("The RPC reader needs fetch and positive response and time limits.");
  }

  let nextId = 0;
  let genesisCheck;

  async function attempt(method, params) {
    const controller = new AbortController();
    const cancel = () => controller.abort(new RpcReaderError("cancelled"));
    if (signal?.aborted) cancel();
    signal?.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(() => controller.abort(new RpcReaderError("timeout")), timeoutMs);
    const attemptSignal = controller.signal;
    const id = ++nextId;
    try {
      return await withAbort(attemptSignal, async () => {
        let response;
        try {
          response = await fetchImpl(url.href, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ jsonrpc: "2.0", id, method, params }),
            redirect: "error",
            credentials: "omit",
            signal: attemptSignal,
          });
        } catch {
          attemptSignal.throwIfAborted();
          throw new RetryableRpcError();
        }
        if (attemptSignal.aborted || !response.ok) {
          void response.body?.cancel().catch(() => {});
          attemptSignal.throwIfAborted();
          if (response.status === 429) throw new RetryableRpcError();
          throw new RpcReaderError("node-failed");
        }
        return readEnvelope(await readResponseText(response, maxResponseBytes, attemptSignal), id);
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    }
  }

  async function request(method, params) {
    for (let retry = 0; ; retry++) {
      try {
        return await attempt(method, params);
      } catch (error) {
        if (signal?.aborted) throw new RpcReaderError("cancelled");
        if (!(error instanceof RetryableRpcError) || retry === MAX_RETRIES) throw error;
      }
      // The next window starts after the current window ends.
      const delay = 100 * 2 ** retry * (1 + Math.random() / 2);
      let timer;
      const wait = () => new Promise((resolve) => { timer = setTimeout(resolve, delay); });
      try {
        await (signal ? withAbort(signal, wait) : wait());
      } catch {
        throw new RpcReaderError("cancelled");
      } finally {
        clearTimeout(timer);
      }
    }
  }

  return async (addresses, { cluster = "devnet", commitment = "finalized", minContextSlot } = {}) => {
    if (signal?.aborted) throw new RpcReaderError("cancelled");
    const expectedGenesis = GENESIS.get(cluster);
    if (!Array.isArray(addresses) || addresses.length === 0 || !addresses.every(publicKey) || !expectedGenesis || commitment !== "finalized" ||
        (minContextSlot !== undefined && !isNonnegativeInteger(minContextSlot))) {
      throw new TypeError("Use valid Solana addresses and a finalized Devnet or Mainnet read.");
    }
    genesisCheck ??= request("getGenesisHash", []).then((genesis) => {
      if (typeof genesis !== "string" || !GENESIS_FORMAT.test(genesis)) {
        throw new RpcReaderError("invalid-account-response");
      }
      return genesis;
    }).catch((error) => {
      genesisCheck = undefined;
      throw error;
    });
    if (await genesisCheck !== expectedGenesis) throw new RpcReaderError("wrong-node-chain");
    return readAccounts(await request("getMultipleAccounts", [addresses, { encoding: "base64", commitment, ...(minContextSlot !== undefined && { minContextSlot }) }]), addresses.length);
  };
}
