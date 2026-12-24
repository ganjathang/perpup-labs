// The example as a browser would run it: the kit's own entry point, a local server and the real checker.
// A stand-in replaces the Web Worker, because Node has none of the browser's kind.
import assert from "node:assert/strict";
import test from "node:test";
import { claim } from "../example/claim.js";
import { serve } from "../example/serve.mjs";

const server = await serve({ port: 0 });
const address = `http://127.0.0.1:${server.address().port}/`;
let inWorker;
globalThis.location = { href: address };
globalThis.postMessage = (message) => inWorker.onmessage({ data: message });
globalThis.onmessage = null;
await import("../kit/part-worker.js");
const worker = globalThis.onmessage;
globalThis.Worker = class {
  postMessage(message) { inWorker = this; this.queue = (this.queue ?? Promise.resolve()).then(() => worker({ data: message })); }
  terminate() { this.onmessage = () => {}; }
};
const { openProof } = await import("../kit/live.js");
const realFetch = globalThis.fetch;
// Node's fetch takes no file address, and the kit's own files are read from the server like all others.
globalThis.fetch = (url, options) => realFetch(String(url).startsWith("file:") ? `${address}kit/${String(url).split("/kit/")[1]}` : url, options);

async function run(folder) {
  const proof = await openProof({ ...claim(folder), workers: 1 });
  return (await proof.start(() => {}).done).proof;
}

test.after(() => { server.close(); });
test("the published proof passes", async () => assert.equal((await run("proof")).outcome, "proved"));
test("the proof with one altered piece is refused", async () => assert.equal((await run("altered")).outcome, "refused"));
