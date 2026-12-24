// Reads the list of parts that a publisher supplies. Format 1:
//
//   { "format": "prooftab/1", "theorem": "Solution.target",
//     "parts": [{ "file": "5a92….part.gz", "sha256": "…", "bytes": 349428, "unpacked": 847092, "checks": 1983, "check": "0-343,345-536" }] }
//
// `file` lies next to the manifest or below it. `sha256` and `unpacked` belong to the unpacked part, `bytes` is the
// download. `check` selects the declarations that this part checks, `checks` is their number.
// A manifest cannot say what its proof means. It has no place for a statement, a fingerprint or a sentence.

const FORMAT = "prooftab/1";
const MAX_PARTS = 5000;
const FIELDS = ["file", "sha256", "bytes", "unpacked", "checks", "check"];
const FILE = /^(?:[\w-][\w.-]*\/)*[\w-][\w.-]*$/;
const RANGES = /^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/;

export class BadManifest extends Error {}

const plainObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const onlyFields = (value, fields) => plainObject(value) && Object.keys(value).length === fields.length && fields.every((f) => Object.hasOwn(value, f));
const size = (n) => Number.isSafeInteger(n) && n > 0;

/** Checks the form and returns `{ theorem, parts }`, each part with its full `url`. `url` is the address of the manifest. */
export function readManifest(value, url) {
  if (!plainObject(value) || value.format !== FORMAT) throw new BadManifest(`this is not a ${FORMAT} manifest`);
  if (!onlyFields(value, ["format", "theorem", "parts"])) throw new BadManifest("the manifest has missing or unknown fields");
  const { theorem, parts } = value;
  if (typeof theorem !== "string" || theorem === "" || /[\s\p{C}]/u.test(theorem)) throw new BadManifest("the manifest does not name a theorem");
  if (!Array.isArray(parts) || parts.length === 0 || parts.length > MAX_PARTS) throw new BadManifest(`a proof has 1 to ${MAX_PARTS} parts`);
  return {
    theorem,
    parts: parts.map((part, i) => {
      const good = onlyFields(part, FIELDS) && typeof part.file === "string" && FILE.test(part.file)
        && typeof part.sha256 === "string" && /^[0-9a-f]{64}$/.test(part.sha256)
        && size(part.bytes) && size(part.unpacked) && size(part.checks)
        && typeof part.check === "string" && RANGES.test(part.check);
      if (!good) throw new BadManifest(`part ${i + 1} of the manifest is damaged`);
      const { file, ...facts } = part;
      return { ...facts, url: String(new URL(file, url)) };
    }),
  };
}

/**
 * A page can pin the files of a proof: `[[sha256, check], …]` in the order of the manifest. Anything else is
 * refused before a part is loaded: another, a missing, an added, a moved or a repeated part, or another selection.
 */
export function requirePinned(parts, pinned) {
  const same = Array.isArray(pinned) && parts.length === pinned.length
    && parts.every((part, i) => part.sha256 === pinned[i][0] && part.check === pinned[i][1]);
  if (!same) throw new BadManifest("the manifest names other files than this page has pinned");
}
