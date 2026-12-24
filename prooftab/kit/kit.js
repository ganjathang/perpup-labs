// ProofTab by PerpUp Labs: checks a proof and compares the program on Solana with it.
// The page passes everything that decides what is checked. A publisher only supplies the parts.
import { checkParts, sha256 } from "./parts.js";
import { compareImage, NotAProgram, readProgram, Unavailable } from "./solana.js";

const SLICES = 32;

/** The bytes in the theorem, but only when the statement uses the known words of the known model. */
function bytesInProof(proof, { relation, argument, meanings, fixedArguments }) {
  const { claim } = proof;
  if (!claim || claim.relation !== relation || claim.argument !== argument) return { reason: "the statement does not name any program bytes" };
  for (const [name, fingerprint] of Object.entries(meanings)) {
    if (proof.meaning(name)?.full !== fingerprint) return { reason: `${name} has another meaning in this proof` };
  }
  // Compared as fingerprints of the expressions. The displayed text decides nothing.
  for (const [at, fingerprint] of Object.entries(fixedArguments)) {
    if (claim.arguments[at] !== fingerprint) return { reason: `argument ${Number(at) + 1} of ${relation} is another one than expected` };
  }
  return { file: Uint8Array.from(claim.bytes.match(/../g) ?? [], (pair) => parseInt(pair, 16)) };
}

/** Compares slice by slice for the page. `compareImage` alone decides, and the last slice includes what follows the file. */
function compareFile(image, file) {
  const verdict = compareImage(image, file);
  const of = Math.min(SLICES, Math.max(1, file.length));
  const size = Math.ceil(file.length / of) || 1;
  const slices = Array.from({ length: Math.max(1, Math.ceil(file.length / size)) }, (_, slice) => {
    const part = file.subarray(slice * size, (slice + 1) * size);
    return part.length > 0 && part.every((b, i) => image[slice * size + i] === b);
  });
  if (!verdict.same && slices.every(Boolean)) slices[slices.length - 1] = false;
  return { verdict, slices };
}

/**
 * `published` is `{ sha256, bytes, file? }`. The hash decides which file is meant. The file itself is only used
 * when it has this hash, and then every slice is compared. Otherwise the whole program is one slice.
 */
async function comparePublished(image, published) {
  if (published.file?.length === published.bytes && await sha256(published.file) === published.sha256) return compareFile(image, published.file);
  const file = image.subarray(0, published.bytes);
  const same = file.length === published.bytes && await sha256(file) === published.sha256 && compareImage(image, file).same;
  const verdict = same ? { same, bytes: file.length } : { same, reason: "the program on Solana is not the published file" };
  return { verdict, slices: [same] };
}

/** Compares a program on Solana with `file` (bytes) or `published`. Can be repeated alone after a failed connection. */
export async function checkChain({ address, cluster = "devnet", readAccounts, file, published, onEvent = () => {} }) {
  onEvent({ type: "chain.reading", address });
  try {
    const { image, authority, ...facts } = await readProgram(readAccounts, address, { cluster });
    const { verdict, slices } = file ? compareFile(image, file) : await comparePublished(image, published);
    const size = file?.length ?? published.bytes;
    const hash = await sha256(image.slice(0, size));
    onEvent({ type: "chain.read", of: slices.length, bytes: size, sha256: hash, ...facts });
    slices.forEach((same, slice) => onEvent({ type: "chain.compared", slice, same }));
    onEvent({ type: "chain.key", authority });
    return { outcome: verdict.same ? "same" : "different", reason: verdict.reason, authority, sha256: hash, bytes: size, ...facts };
  } catch (error) {
    if (error?.name === "AbortError") {
      onEvent({ type: "stopped" });
      return { outcome: "stopped", reason: "stopped by the visitor" };
    }
    if (error instanceof NotAProgram) {
      // A clear answer: what the proof speaks about does not run there.
      onEvent({ type: "chain.read", of: 1, bytes: 0, sha256: null, slot: null, deployedSlot: null, cluster });
      onEvent({ type: "chain.compared", slice: 0, same: false });
      return { outcome: "different", reason: error.message };
    }
    if (!(error instanceof Unavailable)) throw error;
    onEvent({ type: "failed", stage: "chain", kind: "unavailable", reason: error.message });
    return { outcome: "unavailable", reason: error.message };
  }
}

function verdictOf(proof, chain) {
  if (proof.outcome === "refused" || proof.outcome === "other" || chain.outcome === "different") return "does-not-check-out";
  return proof.outcome === "proved" && (chain.outcome === "same" || chain.outcome === "absent") ? "checks-out" : "could-not-be-checked";
}

/**
 * The whole check. Without `chain` nothing is compared. With `chain.model` the bytes come out of the checked
 * statement, with `chain.published` only from a hash, and then the proof says nothing about these bytes.
 */
export async function check({ chain: target, onEvent = () => {}, ...proofOptions }) {
  if (!proofOptions.expected) throw new TypeError("a page has to know which statement it expects");
  const start = performance.now();
  const tell = (event) => onEvent({ t: Math.round(performance.now() - start), ...event });
  const { model } = target ?? {};
  const proof = await checkParts({ ...proofOptions, bytes: model && { relation: model.relation, argument: model.argument }, onEvent: tell });

  let chain;
  if (proof.outcome === "stopped") chain = { outcome: "stopped" };
  else if (!target) {
    chain = { outcome: "absent" };
    tell({ type: "chain.absent" });
  } else {
    const found = !model ? {} : proof.outcome === "proved" ? bytesInProof(proof.proof, model) : { reason: "without an accepted proof there are no bytes to compare" };
    if (found.reason) {
      chain = { outcome: "unavailable", reason: found.reason };
      tell({ type: "failed", stage: "chain", kind: "unavailable", reason: found.reason });
    } else chain = await checkChain({ ...target, file: found.file, onEvent: tell });
  }
  const result = {
    verdict: verdictOf(proof, chain), proof, chain,
    bytesAreProved: Boolean(model) && proof.outcome === "proved" && chain.outcome === "same",
  };
  tell({ type: "result", verdict: result.verdict });
  return result;
}
