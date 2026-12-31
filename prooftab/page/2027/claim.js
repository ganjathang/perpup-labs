// What the page about 2027 promises. The fingerprint of the statement and the files of both proofs are pinned here, and
// nothing of this is read from a manifest. The staging of the site reads this module too, so it imports nothing.
export const STATEMENT = "7cbe58e5f18c97842ffeeac272e8137e603e693371fd66e0ffe29ddb42131e24";
export const THEOREM = "Year.special";
export const SOURCE = { file: "2027/Year.lean", sha256: "fab54efa6c5281b826aa0befdf11c1d8ba9e6d4723df94e17d4637066b5d65bf" };

// The same checker and built-in names as the ten questions use.
const ORIGIN = {
  checker: { sha256: "d034721eb63028dd8763e24fb2cfdc75065690376aa957839ddc1d626b606fb2" },
  known: { sha256: "28ec19fcbd1a687236ad474eec78574b5ae678ca7b8c057e573abc1b5d39f8e8" },
  proof: {},
};

// Both lists and both pieces are served under /kit/data, the pieces below parts/ like every other piece, so that the
// CDN keeps them. In the repository they lie under 2027/data.
const claim = (name, sha256) => ({
  manifest: `/kit/data/2027-${name}.manifest.json`, theorem: THEOREM, statement: STATEMENT, parts: [[sha256, "0-239"]], origin: ORIGIN,
});

export const CLAIMS = {
  proof: claim("proof", "2c6c09ee96300280f4a302d843407d3936ff6aab697815fde49de395e74b9325"),
  // The same statement, but the statement itself stands where its proof belongs.
  altered: claim("altered", "3446135d1556835eaabc07c657fb0d17ffb33b38c060ccd0e64a03167e897f33"),
};
