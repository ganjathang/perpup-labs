// A server that caps parallel downloads answers 503 or 429. Only that is waited out; anything wrong with a file is final.
import assert from "node:assert/strict";
import test from "node:test";
import { ATTEMPTS, BUSY_LIMIT_MS, download, MAX_WAIT_MS, retryDelay } from "../kit/files.js";

/** Answers with the given statuses in turn, then with the file. Waits pass at once and are noted. */
async function served(statuses, { headers = {}, signal, onAsk = () => {}, size = 3, body = "abc" } = {}) {
  const real = globalThis.fetch;
  let asked = 0;
  const waits = [];
  globalThis.fetch = async () => {
    onAsk(++asked);
    const status = statuses[asked - 1];
    return status ? new Response("busy", { status, headers }) : new Response(body);
  };
  const sleep = async (ms, stop) => { stop?.throwIfAborted(); };
  try {
    const { blob } = await download("https://kit.test/a", size, () => {}, { signal, sleep, onWait: (w) => waits.push(w) });
    return { asked, waits, text: await blob.text() };
  } catch (error) {
    return { asked, waits, error };
  } finally {
    globalThis.fetch = real;
  }
}

test("503 and 429 are asked again and the page is told that it waits", async () => {
  const { asked, waits, text } = await served([503, 429]);
  assert.deepEqual([asked, text], [3, "abc"]);
  assert.deepEqual(waits.map((w) => [w.url, w.status, w.attempt, w.attempts]), [["https://kit.test/a", 503, 1, ATTEMPTS], ["https://kit.test/a", 429, 2, ATTEMPTS]]);
  assert.ok(waits.every((w) => w.ms > 0 && w.ms <= MAX_WAIT_MS));
});

test("a server that stays busy ends the download after a fixed number of attempts", async () => {
  const { asked, error } = await served(Array(99).fill(503));
  assert.equal(asked, ATTEMPTS);
  assert.match(error.message, /status 503/);
  assert.equal(error.stage, "download");
});

test("any other answer, and a file longer than announced, are final", async () => {
  for (const status of [404, 500, 502, 403]) assert.equal((await served([status])).asked, 1, String(status));
  const long = await served([], { body: "abcd" });
  assert.equal(long.asked, 1);
  assert.match(long.error.message, /larger than announced/);
});

test("a cancelled download stops waiting and asks no more", async () => {
  const stop = new AbortController();
  const { asked, error } = await served([503, 503], { signal: stop.signal, onAsk: () => stop.abort() });
  assert.equal(asked, 1);
  assert.equal(error.name, "AbortError");
});

test("the wait follows Retry-After up to a bound, else it grows with a random part", () => {
  const never = () => 0, most = () => 0.999;
  assert.equal(retryDelay("2", 1, never), 2000);
  assert.ok(retryDelay("2", 1, most) < 3000);
  assert.equal(retryDelay("3600", 1, most), MAX_WAIT_MS);
  assert.equal(retryDelay(new Date(10_000).toUTCString(), 1, never, 4000), 6000);
  for (const header of [null, "soon", "-1"]) assert.deepEqual([1, 2, 3].map((n) => retryDelay(header, n, never)), [1000, 2000, 4000]);
  assert.ok(retryDelay(null, 1, most) > 1000);
  assert.equal(retryDelay(null, 20, most), MAX_WAIT_MS);
});

test("the part worker waits out a busy server and never asks again for a wrong file", async () => {
  const messages = [], real = globalThis.fetch;
  globalThis.onmessage = null;
  globalThis.postMessage = (message) => messages.push(message);
  await import("../kit/part-worker.js");
  const worker = globalThis.onmessage;
  let asked = 0;
  globalThis.fetch = async () => (++asked === 1 ? new Response("busy", { status: 503, headers: { "retry-after": "0" } }) : new Response("abc"));
  try {
    await worker({ data: { id: 1, url: "https://kit.test/a", sha256: "0".repeat(64), bytes: 3, unpacked: 3, check: "0", show: [] } });
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(asked, 2);
  assert.deepEqual(messages.filter((m) => m.type === "waiting").map((m) => [m.id, m.attempt]), [[1, 1]]);
  assert.match(messages.at(-1).error, /not the announced file/);
});

/** A server that refuses until `until` milliseconds of a clock that only the waits move. */
async function refusingFor(until, header, { status = 503 } = {}) {
  const real = globalThis.fetch;
  let time = 0, asked = 0;
  const waits = [];
  globalThis.fetch = async () => (++asked, time < until ? new Response("busy", { status, headers: header === null ? {} : { "retry-after": header } }) : new Response("abc"));
  try {
    await download("https://kit.test/a", 3, () => {}, { now: () => time, sleep: async (ms) => { time += ms; }, onWait: (w) => waits.push(w.ms) });
    return { ok: true, asked, waits, time };
  } catch (error) {
    return { ok: false, asked, waits, time, error };
  } finally {
    globalThis.fetch = real;
  }
}

test("a server that says when to return is asked again for up to five minutes", async () => {
  for (const status of [503, 429]) {
    const { ok, asked } = await refusingFor(60_000, "5", { status });
    assert.deepEqual([ok, asked > ATTEMPTS], [true, true]);
  }
  const late = await refusingFor(280_000, "10");
  assert.equal(late.ok, true);
  const never = await refusingFor(Infinity, "10");
  assert.equal(never.ok, false);
  assert.ok(never.time <= BUSY_LIMIT_MS && never.time > BUSY_LIMIT_MS - MAX_WAIT_MS, String(never.time));
  assert.match(never.error.message, /status 503/);
});

test("a huge, zero, negative or unreadable Retry-After is kept within bounds", async () => {
  for (const header of ["999999", "0", "-7", "soon", "Thu, 01 Jan 1970 00:00:00 GMT"]) {
    const { ok, waits } = await refusingFor(60_000, header);
    assert.equal(ok, true, header);
    assert.ok(waits.every((ms) => ms >= 1000 && ms <= MAX_WAIT_MS), `${header}: ${waits}`);
  }
});

test("without Retry-After it stays at six attempts", async () => {
  const { ok, asked } = await refusingFor(Infinity, null);
  assert.deepEqual([ok, asked], [false, ATTEMPTS]);
});
