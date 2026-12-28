<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- SPDX-FileCopyrightText: 2026 The PerpUp Authors -->
# ProofTab

Don't take our word for it. ProofTab checks the Lean proofs of [PerpUp](https://perpup.fun) on your own device, in a browser tab. You need no wallet and no account, and you install nothing.

**[Open ProofTab](https://prooftab.perpup.fun/)**

Built by PerpUp Labs. Checked by [nanoda](https://github.com/ammkrn/nanoda_lib), an independent open-source Lean checker.

## Where your money stands

The page starts with nine plain answers for trading money, curve shares and pool shares: when you can leave, what you wait for, who else has a say, and what is next to close. Every line of evidence says whether it was proven in Lean, read on Solana, simulated or compared with our build. [Where the answers come from](page/README.md#nine-plain-answers).

## Ten questions

1. Can a sale pay out less than its minimum?
2. Is my payout sent to me?
3. Can an old price be used on me?
4. Can someone take my money?
5. If I cancel, is everything returned?
6. What fees can a sale be charged?
7. Is everyone who's still owed counted?
8. What is worked out when a market closes?
9. How much can a liquidation take?
10. Can a healthy position be liquidated?

Pick one and press the button. Your browser loads the proof in pieces and checks every step of each piece. Then it checks that the pieces fit together and prove exactly the rule on the screen. The answer comes with what is next to close.

The [full answers](https://github.com/ganjathang/perpup-protocol/blob/main/protocol/generations/g0003/proofs/README.md) name every theorem and its limits.

## Then: is that what runs on Solana?

The page lists all eight programs on Devnet. Press Compare, and your browser reads each program from Solana's public Devnet node and checks its SHA-256 against the one we published. It asks Solana directly.

This comparison shows that the bytes on the chain are the ones we published. It does not show that they were built from the source code in the proof. One proof all the way from the source code to the program on Solana is the next step, and we are building it. The [deployment record](https://github.com/ganjathang/perpup-protocol/blob/main/docs/DEPLOYMENTS.md) lists the addresses and hashes.

## What it loads

The checker is 0.9 MB. Most questions add 1.6 to 7.3 MB of proof, the largest 25.4 MB. Pieces that two questions share load once, and a list on the page shows every file your browser downloaded, its size and where it came from. Nothing is uploaded. The two questions about liquidation are better on a computer.

Once everything has loaded, the check runs without a connection.

## What a check tells you

The proof is complete, it proves the stated rule, and it uses only Lean's three standard axioms. We wrote the proof and the rule, so read the rule too. It is on the page, under "See the math".

The proofs cover Lean functions and models. They say nothing about prices, and a pool still wins and loses with its traders.

## Built on

[nanoda](https://github.com/ammkrn/nanoda_lib) is an independent checker for Lean 4, written in Rust. We adapted it for the browser and compiled it to WebAssembly. Cutting a proof into pieces, joining them and the page are ours. The proofs are written in [Lean 4](https://github.com/leanprover/lean4) with [lean-svm](https://github.com/aeyakovenko/lean-svm) and [Percolator Lean](https://github.com/aeyakovenko/percolator-lean).

# For developers

This folder is ProofTab itself, so that you can check your own Lean 4 proofs in your visitors' browsers.

| Folder | What is in it |
| --- | --- |
| [kit/](kit/) | The browser library, with the built checker `checker.wasm`. No runtime dependencies. |
| [checker/](checker/) | The Rust wrapper around nanoda, our patch and the build script. |
| [split/](split/) | The tools that cut a Lean export into pieces, check them and write the part list. |
| [page/](page/) | The page at prooftab.perpup.fun. |
| [example/](example/) | A small proof that passes, and the same with one altered piece that does not. |
| [tests/](tests/) | Tests of the kit, among them inputs that try to pass a proof that should fail. |

## Quick start

With Node 24 or newer and git:

```sh
git clone https://github.com/ganjathang/perpup-labs
cd perpup-labs/prooftab
node example/serve.mjs      # open the address it prints
sh test.sh                  # all tests
```

[WALKTHROUGH.md](WALKTHROUGH.md) goes the whole way with a theorem of your own: export, pieces, fingerprint, page, and one altered piece that is refused.

The example page shows two results: the published proof of `Nat.add_comm` passes, and the one with an altered piece is refused by the checker.

## Use it on your own page

Copy `kit/` to your web server and call it from your page:

```js
import { openProof } from "./kit/live.js";

const proof = await openProof({
  manifest: "proofs/manifest.json",
  theorem: "My.theorem",
  statement: "…",   // the fingerprint, written into your page
});
const { proof: result } = await proof.start(onEvent).done;
result.outcome;     // "proved", "refused", "other" (a different statement), "unavailable" or "stopped"
```

`kit/live.d.ts` describes this entry point and `kit/kit.d.ts` the events. `proof.download()` fetches everything the proof check needs ahead of time. An optional chain comparison still needs an RPC connection.

Three rules keep the answer yours:

- **Give ProofTab its own origin**, for example its own subdomain. The browser remembers checked pieces, and any script on the same origin could write a false entry there.
- **Pin the statement fingerprint in your page.** It covers the statement and everything behind its constants, with one limit: of a theorem or an `opaque` constant it takes in the statement only, not the body. Never take it, or the checker, from whoever publishes the proof. A publisher supplies pieces and a part list, nothing else. The same holds for the whole of `kit/`, with `known.json`: a piece that passes the checker on its own proves nothing, and the joiner with that list decides.
- **Pin an `opaque` body yourself if you rely on it.** Two proofs whose `opaque P : Prop` hides a true and a false statement give `P → P` the same theorem fingerprint. If your application depends on what such a constant contains, compare `result.proof.meaning("My.constant").full` with the value your page holds for it, and accept the check only if they are equal. That value covers the body. Read it from a run on your own build.

When you publish a copy of `kit/`, keep its `NOTICE`, `LICENSE-nanoda` and `THIRD-PARTY-LICENSES.txt` with it. They carry the licences of what is compiled into `checker.wasm`.

Serve your pages with `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp`. Firefox needs them for deep proofs.

## Make pieces from your own proof

You need Rust 1.90.0 and an export of your proof from [lean4export](https://github.com/leanprover/lean4export) (format 3.1.0, Lean 4.36.0).

```sh
cargo build --release --locked --manifest-path split/Cargo.toml
split/target/release/prooftab-split export.ndjson pieces --keep My.theorem
node split/check-parts.mjs My.theorem pieces                       # prints the statement and its fingerprint
node split/pack.mjs My.theorem web/proofs manifest.json pieces      # what you upload
```

Run these on your own build of the proof. Read the printed statement, then copy its fingerprint into your page. `check-parts.mjs` also tells you that the pieces check before a visitor tries.

To build the checker yourself: `checker/build.sh`, with the Rust target `wasm32-unknown-unknown`.

`kit/checker.wasm` is the file the published page runs. A build of your own works the same way, but its bytes can differ, because the folder it is built in enters the file.

## What a pass means

The named theorem, with exactly the pinned statement, was accepted by the checker in this browser, piece by piece, and the pieces fit together. It rests on Lean's three standard axioms at most: `propext`, `Quot.sound` and `Classical.choice`. [split/HOW-IT-HOLDS.md](split/HOW-IT-HOLDS.md) has the argument and what it rests on, including one step that is reasoned and not machine-checked.

What it does not mean:

- It does not fix what an `opaque` constant contains. The pinned fingerprint takes in its statement only.
- It does not tell you that the statement says what you hope it says. Read the statement.
- It says nothing about the rest of the export. The splitter leaves out what the theorem does not need.
- It does not tie the proof to a deployed program. The kit can compare a program on Solana with a published hash, which is a separate question.

A download that breaks off, a browser that runs out of memory or a server that stays busy ends as "could not be checked", never as a failed proof.

## Limits

- Lean 4.36.0 is the supported version. A built-in name whose fingerprint differs from the one in `kit/known.json` is refused. An export is not refused for its version number, so other versions are untested and unsupported.
- A single declaration cannot be split, so a very large one makes a large piece.
- Large proofs need time and memory: our largest questions load about 25 MB and are better on a computer.
- Where a browser forbids the compilation of WebAssembly, or runs without it, as in some hardened modes, the answer is "could not be checked".
- The PerpUp page compares programs on Devnet. Its deployment record specifies both the cluster and the RPC endpoint.
- For a separate program comparison, pass `readAccounts: createRpcReader({ endpoint })` and an explicit `cluster` to `checkChain`. Import `createRpcReader` from `kit/rpc-reader.js` and `checkChain` from `kit/kit.js`. The reader supports `devnet` and `mainnet` and checks the node's genesis hash before reading accounts. Supply your own endpoint for the chosen cluster.

## What is whose

- **nanoda**, by Chris Bailey, Apache-2.0: reading the export and checking every declaration. [ammkrn/nanoda_lib](https://github.com/ammkrn/nanoda_lib) at commit [`7aa17cf`](https://github.com/ammkrn/nanoda_lib/tree/7aa17cf6d5aca6a298db935f5a317076db2d1e25). Our patch keeps the text of a refusal, continues deep recursions on a fresh call stack and makes a few fields readable. It changes no rule of the checker.
- **Ours**: the splitter, the piece format, the fingerprints, the joiner, the statement text, the browser library, the Solana reader, the page and the tests.

## Licence

Apache-2.0, like this repository. [NOTICE](NOTICE) lists the work of others with its licences. What the checker is built from is listed in [kit/NOTICE](kit/NOTICE).
