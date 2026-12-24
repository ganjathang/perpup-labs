// node example/serve.mjs [port] [folder], then open the address it prints. Local only. The folder holds the page
// (index.html, claim.js and the packed proofs); it is this one unless another is named. The kit is ../kit. Keep only
// files meant to be served in the folder: the server hands them to whoever asks for them.
import { createServer } from "node:http";
import { existsSync, realpathSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const kit = join(import.meta.dirname, "../kit");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".gz": "application/octet-stream" };

/** The bytes of a file that really lies under `folder`: a link that leads out of it is not followed. */
async function inside(folder, file) {
  const real = await realpath(file);
  if (!real.startsWith((await realpath(folder)) + sep)) throw new Error("outside the served folder");
  return readFile(real);
}

export function serve({ port = 8849, root = import.meta.dirname } = {}) {
  const server = createServer(async (req, res) => {
    let path;
    try { path = normalize(new URL(req.url, "http://x").pathname); } catch { return res.writeHead(400).end(); }
    const file = path.startsWith(`${sep}kit${sep}`) ? join(kit, path.slice(4)) : join(root, path === sep ? "index.html" : path);
    try {
      const type = TYPES[extname(file)];
      if (!type) throw new Error("not served");
      const body = await inside(path.startsWith(`${sep}kit${sep}`) ? kit : root, file);
      res.writeHead(200, { "content-type": type, "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const port = Number(process.argv[2] ?? 8849);
  await serve({ port, root: resolve(process.argv[3] ?? import.meta.dirname) });
  console.log(`http://127.0.0.1:${port}/`);
}
