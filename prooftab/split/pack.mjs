// Packs parts for a web server and writes the manifest (format: web/manifest.js):
// node pack.mjs <theorem> <web folder> <manifest name> <parts folder>...
// Files are named after their content, so programs that share parts share the files. Shared folders come first.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { readManifest } from "../kit/manifest.js";
const [theorem, web, name, ...folders] = process.argv.slice(2);
mkdirSync(join(web, "parts"), { recursive: true });
const parts = folders.flatMap((from) => JSON.parse(readFileSync(join(from, "chunks.json"), "utf8")).chunks.map(({ file, check, checks }) => {
  const bytes = readFileSync(join(from, file));
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const packed = `parts/${sha256.slice(0, 32)}.part.gz`;
  if (!existsSync(join(web, packed))) writeFileSync(join(web, packed), gzipSync(bytes, { level: 9 }));
  return { file: packed, sha256, bytes: readFileSync(join(web, packed)).length, unpacked: bytes.length, checks, check };
}));
const manifest = { format: "prooftab/1", theorem, parts };
readManifest(manifest, pathToFileURL(join(web, name)));
writeFileSync(join(web, name), `${JSON.stringify(manifest, null, 1)}\n`);
console.log(`${name}: ${parts.length} parts, ${(parts.reduce((s, p) => s + p.bytes, 0) / 1e6).toFixed(1)} MB to download`);
