// node example/serve.mjs [port], then open the address it prints. Local only.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const root = import.meta.dirname, kit = join(root, "../kit");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".json": "application/json", ".wasm": "application/wasm", ".gz": "application/octet-stream" };

export function serve({ port = 8849 } = {}) {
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
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (import.meta.main) {
  const port = Number(process.argv[2] ?? 8849);
  await serve({ port });
  console.log(`http://127.0.0.1:${port}/`);
}
