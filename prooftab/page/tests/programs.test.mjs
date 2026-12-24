import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";

const endpoint = "https://rpc.example.invalid/prooftab";
const genesis = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
const file = Buffer.from([1, 2, 3]);
const program = { name: "Fixture", address: "11111111111111111111111111111111", bytes: file.length, sha256: createHash("sha256").update(file).digest("hex") };
const deployment = { cluster: "mainnet", endpoint, programs: [program] };

// Use the same /kit mount as page/serve.mjs. Only the unrelated proof loading is stubbed.
const kit = new URL("../kit/", import.meta.url);
const realKit = new URL("../../kit/", import.meta.url);
const fixture = (source) => "data:text/javascript," + encodeURIComponent(source);
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./deployed.js") return nextResolve(fixture(`export const DEPLOYED = ${JSON.stringify(deployment)};`), context);
    if (specifier === kit.href + "live.js") return nextResolve(fixture("export async function openProof() { return {}; }"), context);
    if (specifier.startsWith(kit.href)) return nextResolve(realKit.href + specifier.slice(kit.href.length), context);
    return nextResolve(specifier, context);
  },
});
test.after(() => hooks.deregister());

const { drawPrograms } = await import("../js/programs.js");
const { openChain, openLive } = await import("../js/source.js");
const { TEN } = await import("../js/copy.js");

function stubNode(t) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    if (!options) return new Response(null, { status: 404 });
    const { id, method, params } = JSON.parse(options.body);
    calls.push({ url, method, params });
    const result = method === "getGenesisHash" ? genesis : {
      context: { slot: 1 },
      value: [{ owner: "BPFLoader2111111111111111111111111111111111", executable: true, data: [file.toString("base64"), "base64"] }],
    };
    return Response.json({ jsonrpc: "2.0", id, result });
  });
  return calls;
}

function element(tag) {
  return {
    tag, children: [], dataset: {},
    append(...children) { this.children.push(...children); },
    setAttribute() {},
    addEventListener(type, handler) { this[type] = handler; },
  };
}

test("the program list compares on the record's cluster and shows the match", async (t) => {
  const calls = stubNode(t);
  globalThis.document = { createElement: element };
  t.after(() => { delete globalThis.document; });
  const root = element("details");
  drawPrograms(root);
  const [, description, button, status, rows] = root.children;
  assert.match(TEN.solana.title, /Mainnet/);
  assert.match(description.children[0], /Mainnet/);
  assert.equal(new URL(rows.children[0].children[1].href).searchParams.get("cluster"), deployment.cluster);
  await button.click();
  assert.deepEqual(calls.map(({ url, method }) => [url, method]), [[endpoint, "getGenesisHash"], [endpoint, "getMultipleAccounts"]]);
  assert.deepEqual(calls[1].params[0], [program.address]);
  assert.equal(rows.children[0].children.at(-1).dataset.state, "same");
  assert.equal(status.textContent, "All 1 are the same as our build, and none can be changed.");
});

test("the guided comparison also reads from the deployment record", { timeout: 5000 }, async (t) => {
  const calls = stubNode(t);
  globalThis.location = { href: "https://page.example.invalid/" };
  t.after(() => { delete globalThis.location; });
  const source = await openLive();
  const events = await new Promise((resolve) => {
    const seen = [];
    source.compare({ proof: "rule" }, (event) => {
      seen.push(event);
      if (event.type === "result") resolve(seen);
    });
  });
  assert.deepEqual(calls.map(({ url, method }) => [url, method]), [[endpoint, "getGenesisHash"], [endpoint, "getMultipleAccounts"]]);
  assert.equal(events.find(({ type }) => type === "chain.read").cluster, "mainnet");
  assert.equal(events.find(({ type }) => type === "chain.compared").same, false);
});

test("a deployment record must name its cluster and endpoint", async (t) => {
  const calls = stubNode(t);
  await assert.rejects(openChain({ endpoint }), /needs a cluster/);
  await assert.rejects(openChain({ cluster: "mainnet" }), TypeError);
  assert.deepEqual(calls, []);
});
