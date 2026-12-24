// Serves this page and the kit beside it: node page/serve.mjs [port] [--offline]
// The proof pieces are too large for the repository. A piece that is not in kit/data/ is fetched from
// https://prooftab.perpup.fun unless --offline is given. The page checks every piece against its pins,
// so where a piece came from does not decide anything.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

const PUBLISHED = "https://prooftab.perpup.fun";
const root = import.meta.dirname, kit = join(root, "../kit");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".wasm": "application/wasm", ".gz": "application/octet-stream", ".so": "application/octet-stream" };

export function serve({ port = 8848, fetchMissing = true } = {}) {
  const server = createServer(async (req, res) => {
    const path = normalize(new URL(req.url, "http://x").pathname);
    const file = path.startsWith(`${sep}kit${sep}`) ? join(kit, path.slice(4)) : join(root, path === sep ? "index.html" : path);
    // Cross-origin isolation: Firefox needs it for deep proofs.
    const headers = { "content-type": TYPES[extname(file)], "cache-control": "no-store", "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" };
    if (!headers["content-type"]) return res.writeHead(404).end();
    try {
      const body = await readFile(file);
      return res.writeHead(200, headers).end(body);
    } catch {
      if (!fetchMissing || !path.startsWith(`${sep}kit${sep}data${sep}`)) return res.writeHead(404).end();
    }
    try {
      const upstream = await fetch(new URL(path, PUBLISHED));
      const retry = upstream.headers.get("retry-after");
      res.writeHead(upstream.status, { ...headers, ...(retry && { "retry-after": retry }) }).end(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.writeHead(502).end();
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve(server)));
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 8848);
  await serve({ port, fetchMissing: !args.includes("--offline") });
  console.log(`http://127.0.0.1:${port}/`);
}
