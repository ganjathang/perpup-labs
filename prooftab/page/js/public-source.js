// Where our own proof files can be read. A new proof release needs its public commit in the one
// line below; without one the files carry no link, and `PROOFTAB_RELEASE=1 node --test` fails.
export const PUBLIC_COMMIT = "39b7c3de5049875e42bb155da5bb22c7060711b0"; // the full 40-character commit of the public repository

export const PUBLIC_SOURCE = { repository: "https://github.com/ganjathang/perpup-protocol", folder: "protocol/generations/g0003/sources", commit: PUBLIC_COMMIT };

export const filled = (source) => /^[0-9a-f]{40}$/.test(source.commit);

/** The folder of each proof file the page links to, under `folder`. */
export const PATHS = {
  "CurveHandlers.lean": "curve/proofs/CurveHandlers.lean",
  "CurveModel.lean": "curve/proofs/CurveModel.lean",
  "FeedHandlers.lean": "feed/proofs/FeedHandlers.lean",
  "FeedObserve.lean": "feed/proofs/FeedObserve.lean",
  "LpCancel.lean": "wrapper/proofs/LpCancel.lean",
  "LpClosure.lean": "wrapper/proofs/LpClosure.lean",
  "LpDeposit.lean": "wrapper/proofs/LpDeposit.lean",
  "LpDistinct.lean": "wrapper/proofs/LpDistinct.lean",
  "LpDrawn.lean": "wrapper/proofs/LpDrawn.lean",
  "LpExits.lean": "wrapper/proofs/LpExits.lean",
  "LpFees.lean": "wrapper/proofs/LpFees.lean",
  "LpFreshness.lean": "wrapper/proofs/LpFreshness.lean",
  "LpHandlers.lean": "wrapper/proofs/LpHandlers.lean",
  "LpLots.lean": "wrapper/proofs/LpLots.lean",
  "LpModel.lean": "wrapper/proofs/LpModel.lean",
  "LpOwner.lean": "wrapper/proofs/LpOwner.lean",
  "LpPool.lean": "wrapper/proofs/LpPool.lean",
  "LpReach.lean": "wrapper/proofs/LpReach.lean",
  "LpReturn.lean": "wrapper/proofs/LpReturn.lean",
  "LpRunning.lean": "wrapper/proofs/LpRunning.lean",
  "LpSettleLocked.lean": "wrapper/proofs/LpSettleLocked.lean",
  "TraderFacts.lean": "policy/proofs/trader/TraderFacts.lean",
  "VerifierFreshness.lean": "verifier/proofs/VerifierFreshness.lean",
};

/** The pinned links, with those of our own proof files pointing to the public commit, once there is one. */
export function published(links, source = PUBLIC_SOURCE) {
  if (!filled(source)) return links;
  return links.map((link) => (link.url === null && PATHS[link.title]
    ? { title: link.title, url: `${source.repository}/blob/${source.commit}/${source.folder}/${PATHS[link.title]}`, public: true }
    : link));
}

/** The pinned origin of the files, naming the same commit as the links. */
export function publishedOrigin(origin, source = PUBLIC_SOURCE) {
  return filled(source) ? { ...origin, proof: { ...origin.proof, repository: source.repository, commit: source.commit, public: true } } : origin;
}
