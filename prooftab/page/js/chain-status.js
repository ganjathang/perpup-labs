// The one place that says where the Generation 3 programs stand. The proofs cover the source code, never these bytes.
import { DEPLOYED } from "./deployed.js";

const NAMES = new Map([["devnet", "Devnet"], ["mainnet", "Mainnet"]]);
export const CLUSTER_NAME = NAMES.get(DEPLOYED.cluster);

export const CHAIN_STATUS = {
  math: `The programs on Solana ${CLUSTER_NAME} are built from the published source, and nobody can change them. The proof covers the source code, not the bytes on the chain.`,
  kicker: `Checked in the source code, with test addresses. Now on ${CLUSTER_NAME}.`,
  solana: `The programs are on Solana ${CLUSTER_NAME}, and nobody can change them anymore. The checks here cover the source code, not the bytes on the chain: tying the two together is the step we're building now.`,
  next: `The programs are on Solana ${CLUSTER_NAME}, and nobody can change them anymore. Your browser can compare each one with our build. Tying those bytes to the checked code is the step we're building now.`,
};
