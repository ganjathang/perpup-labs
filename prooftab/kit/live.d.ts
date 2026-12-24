import type { CheckEvent, Part } from "./kit.d.ts";

/** A source of a file, pinned to a commit or tag. Show it as a link only when `public` is true. */
export type Link = { url: string | null; public: boolean };

/** Where a kind of file comes from: repository, commit, versions. From the page's pins, never from the publisher. */
export type Origin = { links?: Link[] } & Record<string, unknown>;

type Described = {
  role: "checker" | "built-in names" | "part list" | "shared library" | "proof part" | "published program";
  path: string;
  origin: Origin | null;
  links: Link[];
};

/** A busy server (503 or 429) is asked again after `ms`; show a calm line, nothing has failed. */
export type Wait = { url: string; status: number; ms: number; attempt: number; attempts: number };

/** A file of the proof before its download. `bytes` is the download, `unpacked` and `sha256` belong to the unpacked file. */
export type ListedFile = Described & { url: string; bytes: number; unpacked: number; sha256: string };

/**
 * One per file when it has arrived. `url` is where the response came from and `bytes` what was received. `sha256` is the
 * digest found, of the unpacked file for a part, and `digest` compares it with `expected`. A remembered part is not
 * downloaded again: `from` is "remembered", nothing was received and no digest was taken.
 */
export type FileEvent = Described & {
  url: string;
  bytes: number;
  sha256: string | null;
  expected: string | null;
  digest: "same" | "different" | null;
  from: "network" | "cache" | "unknown" | "remembered";
  /** For parts: the number of the part and its unpacked size. */
  id?: number;
  unpacked?: number;
};

/** What a page promises. It belongs into the code of the page. Nothing of it may come from a manifest. */
export type Claim = {
  /** Address of the manifest, relative to the page. */
  manifest: string;
  theorem: string;
  /** Fingerprint of the exact statement. The plain sentence of the page belongs to this fingerprint. */
  statement: string;
  /** Further theorems of the same parts, name to fingerprint. All of them have to hold. */
  also?: Record<string, string>;
  /** The files of the proof, `[sha256, check]` in order. With it any other manifest is refused. */
  parts?: [string, string][];
  /** The shared parts among `parts`. */
  base?: [string, string][];
  /** Origin and links per kind of file. A checker or a list of built-in names with another digest is refused. */
  origin?: { checker: Origin & { sha256: string }; known: Origin & { sha256: string }; library: Origin; proof: Origin };
  /** Source links of this proof, for the part list and the proof parts. */
  links?: Link[];
  /** At most this many checkers at once, for large proofs. */
  workers?: number;
  /** `url`: the published program file. With it the comparison has up to 32 slices, without it one. */
  chain?: { address: string; published: { sha256: string; bytes: number; url?: string } };
};

export type Proof = {
  parts: Part[];
  files: ListedFile[];
  /** Downloads all parts and starts the checkers, so only an optional chain comparison needs the network. */
  download(onProgress?: (received: number, total: number) => void, options?: { signal?: AbortSignal; onWait?: (wait: Wait) => void }): Promise<void>;
  /** How many declarations all parts check, for the picture before the start. */
  statements: number;
  /** Numbers of the parts that were checked earlier in this browser. */
  remembered(): Promise<number[]>;
  forget(): Promise<void>;
  /** A new check with its own events, from `planned` to `result`. */
  start(onEvent: (event: CheckEvent) => void): {
    /** The visitor stops: `stopped` and `result` follow within moments. */
    stop(): void;
    /** The page has moved on: no event follows. */
    cancel(): void;
    /** Rejects only on a mistake in the page or the kit. `result` has been sent before. */
    done: Promise<unknown>;
  };
};

/**
 * Rejects when files are missing or the manifest is damaged or about another theorem. That says nothing about the proof.
 * The optional chain comparison uses Devnet. `rpc` overrides its Devnet endpoint.
 */
export function openProof(claim: Claim, options?: { rpc?: string; onFile?: (file: FileEvent) => void; onWait?: (wait: Wait) => void; signal?: AbortSignal }): Promise<Proof>;
