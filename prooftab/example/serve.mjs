// node example/serve.mjs [port] [folder], then open the address it prints. Local only. The folder holds the page
// (index.html, claim.js and the packed proofs); it is this one unless another is named. The kit is ../kit.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";

const kit = join(import.meta.dirname, "../kit");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".gz": "application/octet-stream" };

export function serve({ port = 8849, root = import.meta.dirname } = {}) {
  const server = createServer(async (req, res) => {
    const path = normalize(new URL(req.url, "http://x").pathname);
    const file = path.startsWith(`${sep}kit${sep}`) ? join(kit, path.slice(4)) : join(root, path === sep ? "index.html" : path);
    try {
      const type = TYPES[extname(file)];
      if (!type) throw new Error("not served");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": type, "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? 8849);
  await serve({ port, root: resolve(process.argv[3] ?? import.meta.dirname) });
  console.log(`http://127.0.0.1:${port}/`);
}
