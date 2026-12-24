// Facts about the files a check downloads, for a page that shows what came from where.

/** Where the browser took a response from, as far as its resource timing entry tells. */
export function cameFrom(entry) {
  if (!entry) return "unknown";
  if (entry.deliveryType === "cache") return "cache";
  const { transferSize: sent, encodedBodySize: body } = entry;
  if (sent > 0 && sent >= body) return "network";
  return body > 0 ? "cache" : "unknown"; // confirmed with the server, or taken without asking
}

/** The same for a response just read. `unknown` when the browser does not tell, as for some other origins. */
export async function sourceOf(url) {
  await new Promise((done) => setTimeout(done, 0)); // the entry can follow the last byte
  return cameFrom(globalThis.performance?.getEntriesByName?.(url).at(-1));
}

export const tooLong = (url) => Object.assign(new Error(`${url} is larger than announced`), { stage: "download" });

/** A server at its limit answers with one of these; the same request later is answered. */
const BUSY = new Set([429, 503]);
export const ATTEMPTS = 6;
export const MAX_WAIT_MS = 30_000;
/** How long one file is asked for while the server answers busy and says when to return. */
export const BUSY_LIMIT_MS = 300_000;
const FIRST_WAIT_MS = 1000;

/** How long to wait after busy answer number `attempt`. The random part keeps the askers from returning together. */
export function retryDelay(header, attempt, random = Math.random, now = Date.now()) {
  const value = header?.trim() ?? "";
  const asked = /^\d+$/.test(value) ? Number(value) * 1000 : /[a-z]{3},/i.test(value) ? Date.parse(value) - now : NaN;
  if (!(asked >= 0)) return Math.min(MAX_WAIT_MS, Math.round(FIRST_WAIT_MS * 2 ** (attempt - 1) * (1 + random() / 2)));
  const wait = Math.min(MAX_WAIT_MS, Math.max(FIRST_WAIT_MS, asked));
  return Math.min(MAX_WAIT_MS, Math.round(wait + random() * Math.max(FIRST_WAIT_MS, wait / 4)));
}

const pause = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) return reject(signal.reason);
  const stop = () => { clearTimeout(timer); reject(signal.reason); };
  const timer = setTimeout(() => { signal?.removeEventListener("abort", stop); resolve(); }, ms);
  signal?.addEventListener("abort", stop, { once: true });
});

/**
 * `fetch` that waits out a busy server. `onWait({ url, status, ms, attempt, attempts })` is called before each
 * wait, so that a page can say that it is waiting. A busy answer with `Retry-After` is waited out for up to
 * `BUSY_LIMIT_MS` (`attempts` is then Infinity), one without it for `ATTEMPTS` attempts. After that the busy answer
 * is returned as it is.
 */
export async function patientFetch(url, { signal, onWait = () => {}, sleep = pause, now = () => performance.now() } = {}) {
  let since;
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetch(url, signal && { signal });
    } catch (error) {
      signal?.throwIfAborted();
      throw Object.assign(new Error(`could not reach ${url}: ${error.message}`), { stage: "download" });
    }
    if (!BUSY.has(response.status)) return response;
    const header = response.headers.get("retry-after");
    const ms = retryDelay(header, attempt);
    since ??= now();
    if (header === null ? attempt >= ATTEMPTS : now() - since + ms > BUSY_LIMIT_MS) return response;
    response.body?.cancel().catch(() => {});
    signal?.throwIfAborted();
    onWait({ url: String(url), status: response.status, ms, attempt, attempts: header === null ? ATTEMPTS : Infinity });
    await sleep(ms, signal);
  }
}

/** One file, never more than announced. `from` is the address that answered. */
export async function download(url, size, onBytes, waiting) {
  const response = await patientFetch(url, waiting);
  if (!response.ok) throw Object.assign(new Error(`${url} answered with status ${response.status}`), { stage: "download" });
  const chunks = [];
  let received = 0;
  try {
    for (let reader = response.body.getReader(), step; !(step = await reader.read()).done;) {
      received += step.value.length;
      if (received > size) throw tooLong(url);
      chunks.push(step.value);
      onBytes(received);
    }
  } catch (error) {
    waiting?.signal?.throwIfAborted();
    if (error.stage) throw error;
    throw Object.assign(new Error(`the download of ${url} broke off: ${error.message}`), { stage: "download" });
  }
  return { blob: new Blob(chunks), from: response.url || url };
}
