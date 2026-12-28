// The two local servers: only files of the served folders, and no request ends them.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { get } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { serve as example } from "../example/serve.mjs";
import { serve as page } from "../page/serve.mjs";

const folder = mkdtempSync(join(tmpdir(), "prooftab-serve-"));
const root = join(folder, "site");
mkdirSync(root);
mkdirSync(join(folder, "elsewhere"));
writeFileSync(join(folder, "elsewhere", "private.json"), '"private"');
writeFileSync(join(root, "claim.js"), "export default 1;");
symlinkSync(join(folder, "elsewhere", "private.json"), join(root, "file-link.json"));
symlinkSync(join(folder, "elsewhere"), join(root, "folder-link"));
symlinkSync(join(root, "claim.js"), join(root, "inner-link.js"));

const servers = [await example({ port: 0, root }), await page({ port: 0, fetchMissing: false })];
test.after(() => { servers.forEach((server) => server.close()); rmSync(folder, { recursive: true, force: true }); });

/** `path` goes out as written: `fetch` would tidy it first. */
const status = (server, path) => new Promise((resolve, reject) => {
  get({ host: "127.0.0.1", port: server.address().port, path }, (res) => { res.resume(); resolve(res.statusCode); }).on("error", reject);
});

test("a file of the folder is served, also through a link that stays inside", async () => {
  assert.equal(await status(servers[0], "/claim.js"), 200);
  assert.equal(await status(servers[0], "/inner-link.js"), 200);
  assert.equal(await status(servers[0], "/kit/live.js"), 200);
});

test("the page's icon is served", async () => {
  assert.equal(await status(servers[1], "/favicon.svg"), 200);
});

test("a link that leads out of the folder is not followed", async () => {
  assert.equal(await status(servers[0], "/file-link.json"), 404);
  assert.equal(await status(servers[0], "/folder-link/private.json"), 404);
});

test("a request target that cannot be read gets a 400, and the server goes on", async () => {
  for (const server of servers) {
    assert.equal(await status(server, "//"), 400);
    assert.equal(await status(server, "/kit/live.js"), 200);
  }
});
