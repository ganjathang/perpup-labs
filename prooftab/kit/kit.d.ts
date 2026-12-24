/** What the page itself keeps about a proof. Never take any of this from the publisher. */
export type Expected = {
  /** Fingerprint of the exact statement. Names of variables are not part of it. */
  statement: string;
  /** The plain sentence for visitors. It belongs to this fingerprint and comes back only when it matches. */
  sentence?: string;
  /** Further theorems of the same parts, name to fingerprint. All of them have to hold. */
  also?: Record<string, string>;
};

export type Part = { url: string; sha256: string; bytes: number; unpacked: number; checks: number; check: string };

/** Fingerprints of the checker's built-in names and of the three standard axioms: known.json. */
export type Known = { axioms: Record<string, string[]>; builtIn: Record<string, string[]> };

/** How to find program bytes in a statement: lean-svm.json for one lean-svm version. */
export type Model = {
  relation: string;
  argument: number;
  meanings: Record<string, string>;
  /** Position to fingerprint of the expression that has to stand there. */
  fixedArguments: Record<string, string>;
};

export type Failure = {
  stage: "download" | "check" | "join" | "chain";
  /** refused: something is wrong. unavailable: browser or network gave up, nothing is known. */
  kind: "refused" | "unavailable";
  reason: string;
  /** Number of the part, when one part is to blame. */
  id?: number;
  /** For the stage join: the parts that are to blame, often two that contradict each other. Missing or empty: not known. */
  ids?: number[];
};

/** In this order. Every number is measured. `t` is the time since the start in ms. */
export type CheckEvent = { t?: number } & (
  | { type: "planned"; workers: number; parts: Pick<Part, "sha256" | "bytes" | "unpacked" | "checks">[] }
  | { type: "remembered"; id: number; when: number }
  | { type: "loading"; id: number; worker: number; received: number }
  /** The server is at its limit (503 or 429); this part is asked for again in `ms` milliseconds. */
  | { type: "waiting"; id: number; worker: number; ms: number; attempt: number }
  | { type: "checking"; id: number; worker: number; step: "reading" | "comparing" | "checking"; done: number; total: number; name: string }
  | { type: "checked"; id: number; worker: number; ms: number; memory: number }
  | ({ type: "failed" } & Failure)
  | { type: "joining" }
  | { type: "joined"; statements: number; axioms: string[] }
  | { type: "statement"; text: string | null; fingerprint: string; expected: string | null }
  | { type: "chain.absent" }
  | { type: "chain.reading"; address: string }
  | { type: "chain.read"; of: number; bytes: number; sha256: string | null; slot: number | null; deployedSlot: number | null; cluster: string }
  | { type: "chain.compared"; slice: number; same: boolean }
  | { type: "chain.key"; authority: string | null }
  | { type: "stopped" }
  | { type: "result"; verdict: Verdict }
);

export type Proof = {
  theorem: string;
  statement: string;
  /** Standard axioms used anywhere in the parts, so possibly more than the theorem needs. */
  axioms: string[];
  /**
   * Exact text of the checked declarations asked for. null: too long to show. It is for people. It names
   * constants without their definitions, and only the type of an inductive type. The fingerprint decides.
   */
  texts: Record<string, string | null>;
  claim?: { relation: string; argument: number; /** Fingerprints. */ arguments: string[]; bytes: string };
  checkedUnits: number;
};

export type ProofResult =
  | { outcome: "proved"; proof: Proof; sentence?: string; remembered: { id: number; when: number }[]; stats: unknown[] }
  /** The parts are fine, but they prove another statement than the page expects. */
  | { outcome: "other"; reason: string; proof: Proof; stats: unknown[] }
  | ({ outcome: "refused" | "unavailable"; stats: unknown[] } & Failure)
  | { outcome: "stopped"; reason: string; stats: unknown[] };

export type ChainResult = {
  outcome: "same" | "different" | "unavailable" | "stopped" | "absent";
  reason?: string;
  /** null: nobody can change the program. Missing: not known. */
  authority?: string | null;
  sha256?: string;
  bytes?: number;
};

export type Verdict = "checks-out" | "does-not-check-out" | "could-not-be-checked";

/** Reads all accounts in one request, so that they are from one slot. */
export type ReadAccounts = (addresses: string[], options: { cluster: string; commitment: "finalized"; minContextSlot?: number }) =>
  Promise<{ slot: number; accounts: ({ owner: string; executable: boolean; data: Uint8Array } | null)[] }>;

/** `file` is used only when it has this hash. Then the comparison has up to 32 slices, otherwise one. */
export type Published = { sha256: string; bytes: number; file?: Uint8Array };

export type ChainTarget = {
  address: string;
  cluster?: string;
  readAccounts: ReadAccounts;
} & ({ model: Model } | { published: Published });

export function check(options: {
  wasm: ArrayBuffer | Uint8Array;
  known: Known;
  parts: Part[];
  theorem: string;
  expected: Expected;
  /** More declarations whose exact text is wanted. */
  show?: string[];
  chain?: ChainTarget;
  workers?: number;
  memory?: { get(key: string): Promise<{ report: string; when: number } | undefined>; put(key: string, value: { report: string; when: number }): Promise<unknown> };
  signal?: AbortSignal;
  onEvent?: (event: CheckEvent) => void;
  /** One per part when it has arrived, or when it was remembered. See FileEvent in live.d.ts. */
  onFile?: (file: { id: number; url: string; bytes: number; sha256: string | null; digest: "same" | "different" | null; from: string }) => void;
}): Promise<{
  verdict: Verdict;
  proof: ProofResult;
  chain: ChainResult;
  /** true only when the compared bytes stand in the checked statement itself. */
  bytesAreProved: boolean;
}>;

/** With `createRpcReader` from rpc-reader.js, use `devnet` (the default) or `mainnet` and supply the reader's endpoint. */
export function checkChain(options: { address: string; cluster?: string; readAccounts: ReadAccounts; onEvent?: (event: CheckEvent) => void }
  & ({ file: Uint8Array } | { published: Published })): Promise<ChainResult>;
