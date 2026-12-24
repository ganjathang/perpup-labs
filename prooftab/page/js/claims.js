// What this page promises, bound to the exact statement that has to be proved. The fingerprint decides. Nothing here
// is ever read from a manifest. Whoever changes a sentence checks it against the statement behind the fingerprint.
import { PINS } from "./pins.js";
import { published, publishedOrigin } from "./public-source.js";

const ORIGIN = publishedOrigin(PINS.origin);

const PROOF_FILES = "kit/data/";

export const CLAIMS = {
  sum: {
    manifest: `${PROOF_FILES}sum.manifest.json`,
    theorem: "Nat.add_comm",
    statement: "32c3b512b6c66d39dad1f955b3d8de66842f8a2c932e2e389f0a4dece1c565d6",
    sentence: "Swapping two whole numbers in a sum never changes the result.",
  },
  rule: {
    manifest: `${PROOF_FILES}rule.manifest.json`,
    theorem: "Solution.target",
    statement: "54e71a84afcbb6ac8758b36b64620ee45f5ba1230252a0a06370f98160e77e6d",
    sentence: "In the source code we checked, a withdrawal that goes through pays at least the minimum you asked for.",
    // What each page mainly holds, by the hash of the page. Checked against the list of its statements on 23 December 2026.
    // A page with another hash shows only its number.
    pages: {
      "5a929da9ba17fbc27a3d95d5c4b2637a19138e4b051e906deaa8c8ccb522650e": { name: "Basic math", line: "Adding, comparing, dividing. The rest builds on it." },
      "a87246feab52f11e1b9ac4b472e60e70cc1991991c0d70baf7c3d58ae6ee0146": { name: "Our program", line: "How it reads accounts and handles your request." },
      "4611d893dbeda2583f62bc38fc81187cf4a6505994dcba7d3e3fda99d384e02f": { name: "Big numbers", line: "Multiplying large amounts without losing a digit." },
      "14f793aae3834cd212f11b564703e8caf7508c6a70ebb0a4eb918f66aeb9e01b": { name: "Payout math", line: "Working out what you get." },
      "700d501a59191c44828256e1e69cccd4c4317ab7cac00fa0a7b6b466f3c6d528": { name: "Right accounts", line: "The money and the accounts belong together." },
      "33fcfeaa8963eeaddede28c451c5450a4780a4cc1f1a06e71cd294f49b94cedb": { name: "Your minimum", line: "Puts it all together: you get your minimum or more." },
    },
    chain: {
      address: "2Rg8jx3hyFJXrpan3S6H4LZG59HVe23Q11w5A5GK9S2G",
      published: { sha256: "670bc4b0fc9207ce48bd6d17ad96586b457cc615a16eaed70380731f31259ff8", bytes: 97_648, url: `${PROOF_FILES}launch-2Rg8jx3h.so` },
    },
  },
  // Proved about source code built with test identities. Each sentence says no more
  // than the answer and limits in the proofs README. The three share their first two parts.
  sale: {
    manifest: `${PROOF_FILES}g3-sale.manifest.json`,
    parts: PINS.entries.sale.parts,
    links: published(PINS.entries.sale.links),
    base: PINS.base,
    origin: ORIGIN,
    theorem: "PerpUpG0003.CurveHandlers.sell_runs",
    statement: "952465599b76579cc9720e0a9f8f45cd2d8c34b9739694818df41e27a76f7197",
    sentence: "In the source code we checked, a sale on the curve goes through only if the payout it orders is at least the minimum you accepted.",
  },
  price: {
    manifest: `${PROOF_FILES}g3-price.manifest.json`,
    parts: PINS.entries.price.parts,
    links: published(PINS.entries.price.links),
    base: PINS.base,
    origin: ORIGIN,
    theorem: "PerpUpG0003.LpFreshness.executeLpRequest_current",
    statement: "c8f4d772d056f2bdea0f5c7725a4682a3c787d9b267e44b1baaf77d7d67b6ef1",
    sentence: "In the source code we checked, a pool deposit or redemption that gets priced uses a price reported as at most 60 seconds old or 30 seconds ahead, with a stated signing slot at most 286 slots old.",
  },
  collect: {
    manifest: `${PROOF_FILES}g3-collect.manifest.json`,
    parts: PINS.entries.collect.parts,
    links: published(PINS.entries.collect.links),
    base: PINS.base,
    origin: ORIGIN,
    theorem: "PerpUpG0003.LpDistinct.collect_request_owner",
    statement: "bb31d7e8411640deace95ce116af60222b38d7c53ba0aa899e4330e5f1e9008a",
    sentence: "In the source code we checked, collecting what a finished request still owes you orders payment only to accounts owned by the wallet recorded in that request.",
  },
};

/** The claim for one question (`q1` to `q10`), for loading it by name: pinned statements and files, no wording.
 *  Questions 8 and 9 are large. Load them only when the visitor asks. */
export const questionClaim = (name) => ({ manifest: `${PROOF_FILES}g3-${name}.manifest.json`, ...PINS.entries[name], links: published(PINS.entries[name].links), base: PINS.base, origin: ORIGIN });
