# PerpUp Labs

Experiments, benchmarks and proof models around the [PerpUp](https://perpup.fun) programs on Solana Devnet. The experiments and models run locally. Each entry below states what it needs to be reproduced.

> [!NOTE]
> Looking for the active protocol? **Generation 2 (`v0.2.1-alpha`, five immutable Solana Devnet programs, Lean 4 proofs and 9-module Rattle/AnTT suite)** lives in **[ganjathang/perpup-protocol](https://github.com/ganjathang/perpup-protocol)** (Generation 1 `v0.2.0-alpha` remains live for existing holders) (live app: [perpup.fun](https://perpup.fun)).
>
> This repository holds research on earlier Devnet generations. Each experiment names the exact programs it used. It makes no statement about the current deployment or about Mainnet.

## Built on

| Project | Used for |
| --- | --- |
| [Percolator Lean](https://github.com/aeyakovenko/percolator-lean) | The perpetual-futures engine the PerpUp programs run on, and the subject of the benchmarks. The experiment harness is adapted from its `svm-runner`. |
| [lean-svm](https://github.com/aeyakovenko/lean-svm) | The Lean 4 to sBPF compiler that builds the measured programs. |
| [Lean 4](https://github.com/leanprover/lean4) | Language and checker of the proof models (4.36.0). |
| [LiteSVM](https://github.com/LiteSVM/litesvm) | In-process Solana VM that executes the experiments and benchmarks. |

Pinned commits are listed with each experiment and in [NOTICE.md](NOTICE.md).

## Contents

| Directory | What it is | Reproduce |
| --- | --- | --- |
| [`experiments/dual-prover/`](experiments/dual-prover/README.md) | Retrospective comparison of **Lean 4.36.0** vs **AnTT** (from `anthropics/rattle`) on Generation 2 (`v0.2.1-alpha`) arithmetic lemmas ([web report](https://perpup.fun/labs/dual-prover/), [CI](https://github.com/ganjathang/perpup-protocol/actions/runs/50647017041/job/156279813103), [EPYC bench](https://github.com/ganjathang/perpup-labs/actions/runs/50649157175)) | `bash conformance/antt/check.sh` in `perpup-protocol` |
| [`experiments/independent-withdrawals/`](experiments/independent-withdrawals/main.rs) | Two LPs share one vault receipt. One cancels; the other's order must stay byte-identical. Runs the pinned Launch and Vault executables in LiteSVM. Needs the two historical binaries (see below) | `node reproduce.mjs` |
| [`benchmarks/`](benchmarks/README.md) | Archived series (closed 12 December 2026): compute units, transaction size and fees of vault and trade flows across 31 Percolator Lean commits, with every cost increase flagged ([comparison](benchmarks/comparison.md)) | [benchmarks/README.md](benchmarks/README.md) |
| [`proofs/devnet/`](proofs/devnet/README.md) | Eleven runnable Lean models of curve, vault and margin arithmetic, each with statement and proof. The excerpts of program-level theorems are historical evidence: only their hashes can be checked here | `python3 proofs/devnet/verify.py` |
| [`proofs/`](proofs/README.md) | Lean model of wallet reservations: a cancellation leaves other wallets' orders unchanged and conserves custody plus wallet balances | [proofs/README.md](proofs/README.md), needs a checkout of the proof checker |

## Quick start

The shared-receipt experiment needs rustup, a native linker, the Solana CLI and Node.js 22 or newer. Tested on macOS arm64.

```sh
rustup toolchain install nightly-2026-11-19 --profile minimal
cargo +nightly-2026-11-19 fetch --locked
node fetch-fixtures.mjs      # downloads the two program binaries from Devnet and checks their SHA-256
node reproduce.mjs           # builds offline, runs the experiment, compares with results/
```

`reproduce.mjs` exits non-zero on any mismatch with the [recorded result](results/independent-withdrawals.json) or on a failed transaction expectation. Method and limits: [docs/method.md](docs/method.md).

### Fixture availability

The experiment replays two exact program binaries, identified by SHA-256 in [`fixtures/release.json`](fixtures/release.json). `fetch-fixtures.mjs` reads the current Devnet deployment and cannot fetch a historical one, and this repository ships no binaries. Keep verified copies of `fixtures/launch.so` and `fixtures/vault.so` for offline runs. If the hashes no longer match, stop; do not change the expected hashes.

## Scope of the results

- **Experiments** show one execution in LiteSVM with synthetic accounts. They are regression tests, not proofs.
- **Benchmarks** describe the measured transactions only. Equal costs prove neither ABI compatibility nor economic safety.
- **Proof models** are statements about Lean models with explicit assumptions. None is a proof about compiled or deployed programs. Each README lists what its model assumes and omits.

## Licence

[Apache-2.0](LICENSE). The harness is adapted from Percolator Lean's `svm-runner`, Apache-2.0, see [LICENSE.upstream](LICENSE.upstream) and [NOTICE.md](NOTICE.md).
