import assert from "node:assert/strict";
import test from "node:test";
import { createRpcReader } from "../kit/rpc-reader.js";

const DEVNET = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
const MAINNET = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
const PROGRAM = "11111111111111111111111111111111";

for (const [cluster, genesis, otherCluster] of [["devnet", DEVNET, "mainnet"], ["mainnet", MAINNET, "devnet"]]) {
  test(`the ${cluster} reader checks the node's genesis before reading any accounts`, async () => {
    const calls = [];
    const readAccounts = createRpcReader({ endpoint: "https://rpc.example.invalid", fetch: async (_, { body }) => {
      const { id, method } = JSON.parse(body);
      calls.push(method);
      const result = method === "getGenesisHash" ? genesis : { context: { slot: 1 }, value: [null] };
      return Response.json({ jsonrpc: "2.0", id, result });
    } });
    await assert.rejects(readAccounts([PROGRAM], { cluster: otherCluster }), { reason: "wrong-node-chain" });
    assert.deepEqual(calls, ["getGenesisHash"]);
    assert.deepEqual(await readAccounts([PROGRAM], { cluster }), { slot: 1, accounts: [null] });
    assert.deepEqual(calls, ["getGenesisHash", "getMultipleAccounts"]);
  });
}

test("the reader refuses unsupported clusters before contacting the node", async () => {
  let calls = 0;
  const readAccounts = createRpcReader({ endpoint: "https://rpc.example.invalid", fetch: async () => { calls++; } });
  for (const cluster of ["testnet", "mainnet-beta", "", null, "constructor"]) {
    await assert.rejects(readAccounts([PROGRAM], { cluster }), TypeError);
  }
  assert.equal(calls, 0);
});
