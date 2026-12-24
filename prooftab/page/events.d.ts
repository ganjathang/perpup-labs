/**
 * What the page needs from the checker, in this order. The page moves only on these events and works out the
 * outcome itself (js/model.js). An event that cannot follow the earlier ones throws.
 * The page asks for two such lists: the proof run (without the chain events when there is a program to compare),
 * and, when the visitor asks for it, the comparison: chain events, `stopped`, `result`.
 *
 * The kit (browser-lean, wrapper/web/kit.d.ts) sends every type below.
 */
export type PageEvent = { /** ms since the start, measured */ t: number } & (Plan | PartEvent | Failed | Join | Chain | End);

/** First and once. The position in `parts` is the `id` of a part. `bytes` is the download size and sets the area. */
type Plan = { type: "planned"; /** Further theorems the page's sentence rests on: name to pinned fingerprint. */ require?: Record<string, string>; workers: number; parts: { sha256: string; bytes: number; unpacked: number; checks: number }[] };

/** `worker` counts from 0 and is smaller than `planned.workers`. One worker has one part at a time. */
type PartEvent =
  /** Checked on an earlier visit. No other event follows for this part. `when` is a Unix time in ms. */
  | { type: "remembered"; id: number; when: number }
  /** Once with `received: 0` when the worker takes the part, then with every piece of the download. */
  | { type: "loading"; id: number; worker: number; received: number }
  /** `done` never falls within one step. At most about ten per second and part. */
  | { type: "checking"; id: number; worker: number; step: "reading" | "comparing" | "checking"; done: number; total: number }
  | { type: "checked"; id: number; worker: number; ms: number; memory?: number };

/**
 * refused: something is wrong. unavailable: file, memory, browser or network gave up, nothing is known.
 * The first failure of a part ends the work on all parts. Then come the chain events, if any, and `result`.
 */
type Failed = { type: "failed"; kind: "refused" | "unavailable"; reason: string } & (
  /** The failed part is required, also when its worker died. */
  | { stage: "download" | "check"; id: number }
  /** The page's own watchdog: nothing was heard for too long. `id`: the piece that was silent, if one was. */
  | { stage: "quiet"; id?: number }
  /** `ids`: the parts to blame, if the joiner knows them. Otherwise the page marks none. */
  | { stage: "join"; ids?: number[] }
  | { stage: "chain" });

type Join =
  /** Only when every part is checked or remembered. */
  | { type: "joining" }
  | { type: "joined"; statements: number; axioms: string[] }
  /** Right after `joined`. Without it nothing is proved. `text: null` when it is too long to show. `expected` comes from the page. */
  | { type: "statement"; text: string | null; fingerprint: string; expected: string }
  /** After `statement`, once per name in `planned.require`. Without all of them nothing is proved. */
  | { type: "confirmed"; name: string; fingerprint: string };

/** After the proof, also after a failed one. Not after `stopped`. */
type Chain =
  | { type: "chain.absent" }
  | { type: "chain.reading"; address: string }
  /** `of` is the number of slices really compared: 1 when only the hash of the published file is known. */
  | { type: "chain.read"; of: number; bytes: number; sha256: string | null; slot: number | null; cluster: string }
  | { type: "chain.compared"; slice: number; same: boolean }
  /** null: nobody can change the program. Leave the event out when it is not known. */
  | { type: "chain.key"; authority: string | null };

type End =
  /** The visitor stopped. Only `result` follows. */
  | { type: "stopped" }
  /** Last and once. The page does not use a verdict sent along. */
  | { type: "result"; verdict?: string };
