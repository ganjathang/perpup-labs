// Serves this page and the kit beside it: node page/serve.mjs [port] [--offline]
// The proof pieces are too large for the repository. A piece that is not in kit/data/ is fetched from
// https://prooftab.perpup.fun unless --offline is given. The page checks every piece against its pins,
// so where a piece came from does not decide anything.
import { createServer } from "node:http";
import { existsSync, realpathSync } from "node:fs";
import { readFile, realpath } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";

/** The bytes of a file that really lies under `folder`: a link that leads out of it is not followed. */
async function inside(folder, file) {
  const real = await realpath(file);
  if (!real.startsWith((await realpath(folder)) + sep)) throw new Error("outside the served folder");
  return readFile(real);
}

const PUBLISHED = "https://prooftab.perpup.fun";
const root = import.meta.dirname, kit = join(root, "../kit");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".wasm": "application/wasm", ".gz": "application/octet-stream", ".so": "application/octet-stream", ".lean": "text/plain; charset=utf-8" };

export function serve({ port = 8848, fetchMissing = true } = {}) {
  const server = createServer(async (req, res) => {
    let path;
    try { path = normalize(new URL(req.url, "http://x").pathname); } catch { return res.writeHead(400).end(); }
    // The lists and pieces of 2027 are served under /kit/data and lie under 2027/data.
    const year = /^[\\/]kit[\\/]data[\\/](2027-[\w-]+\.manifest\.json|parts[\\/]2027[\\/][\w.]+)$/.exec(path)?.[1];
    const ofKit = !year && path.startsWith(`${sep}kit${sep}`);
    const file = year ? join(root, "2027/data", year) : ofKit ? join(kit, path.slice(4))
      : join(root, path === sep ? "index.html" : /^[\\/]2027[\\/]?$/.test(path) ? "2027/index.html" : path);
    // Cross-origin isolation: Firefox needs it for deep proofs.
    const headers = { "content-type": TYPES[extname(file)], "cache-control": "no-store", "cross-origin-opener-policy": "same-origin", "cross-origin-embedder-policy": "require-corp" };
    if (!headers["content-type"]) return res.writeHead(404).end();
    try {
      const body = await inside(ofKit ? kit : root, file);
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

if (process.argv[1] && existsSync(process.argv[1]) && realpathSync(process.argv[1]) === import.meta.filename) { // import.meta.main needs Node 24.2
  const args = process.argv.slice(2);
  const port = Number(args.find((a) => /^\d+$/.test(a)) ?? 8848);
  await serve({ port, fetchMissing: !args.includes("--offline") });
  console.log(`http://127.0.0.1:${port}/`);
}
