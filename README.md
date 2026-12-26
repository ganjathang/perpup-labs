# PerpUp Labs

**[perpup.fun](https://perpup.fun) · [ProofTab](https://prooftab.perpup.fun/) · [PerpUp Protocol](https://github.com/ganjathang/perpup-protocol)**

Can one liquidity provider cancel a withdrawal without changing another provider's order? Try the [two-wallet experiment](#quick-start) in LiteSVM, or read the [Lean proof](proofs/README.md) for the reservation model.

For the current markets, go to [PerpUp Protocol](https://github.com/ganjathang/perpup-protocol). You can [try PerpUp on Solana Devnet](https://perpup.fun) with test USDC. The [protocol proofs](https://github.com/ganjathang/perpup-protocol/blob/main/docs/PROOFS.md) answer ten questions about your money, and [ProofTab](https://prooftab.perpup.fun/) checks them in your browser.

## Contents

| Project | What to check |
| --- | --- |
| [Percolator client tests](experiments/percolator-r17/README.md) | Test the R17 collateral instruction builders and compare 28 of 43 Lean examples. |
| [ProofTab](prooftab/README.md) | Pick a question about your money and let your own browser check the proof. [Open the page](https://prooftab.perpup.fun/) or [use it for your own proofs](prooftab/WALKTHROUGH.md). |
| [Devnet proof models](proofs/devnet/README.md) | Run Lean models and examples covering curve, vault and margin arithmetic. The checker verifies historical source excerpts by hash. |
| [Wallet reservations](proofs/README.md) | See why a successful cancellation in the model preserves other wallets' orders. |
| [Independent withdrawals](experiments/independent-withdrawals/main.rs) | Run two historical programs against synthetic accounts and compare the other wallet's order byte for byte. |
| [Benchmarks](benchmarks/README.md) | Compare compute units, transaction sizes and fees across [31 Percolator Lean revisions](benchmarks/comparison.md). |

An [earlier experiment](experiments/dual-prover/README.md) compared ways to check price and pool arithmetic.

## Quick start

The shared-receipt experiment needs rustup, a native linker, the Solana CLI and Node.js 22 or newer. Tested on macOS arm64.

```sh
rustup toolchain install nightly-2026-11-19 --profile minimal
cargo +nightly-2026-11-19 fetch --locked
node fetch-fixtures.mjs      # downloads the two program binaries from Devnet and checks their SHA-256
node reproduce.mjs           # builds offline, runs the experiment, compares with results/
```

`reproduce.mjs` exits non-zero on any mismatch with the [recorded result](results/independent-withdrawals.json) or on a failed transaction expectation. See the [method and limits](docs/method.md).

### Fixture availability

The experiment replays two exact program binaries, identified by SHA-256 in [`fixtures/release.json`](fixtures/release.json). `fetch-fixtures.mjs` reads the current Devnet deployment and cannot fetch a historical one, and this repository ships no binaries. Keep verified copies of `fixtures/launch.so` and `fixtures/vault.so` for offline runs. Stop if the hashes differ. Keep the original hashes for comparison.

## Scope of the results

The experiment tests one execution. The Lean models establish properties under their stated assumptions. These proofs do not cover compiled or deployed programs.

## Built on

| Project | Used for |
| --- | --- |
| [Percolator Lean](https://github.com/aeyakovenko/percolator-lean) | The perpetual-futures engine the PerpUp programs run on, and the subject of the benchmarks. The experiment harness is adapted from its `svm-runner`. |
| [lean-svm](https://github.com/aeyakovenko/lean-svm) | The Lean 4 to sBPF compiler that builds the measured programs. |
| [Lean 4](https://github.com/leanprover/lean4) | Language and checker of the proof models. |
| [LiteSVM](https://github.com/LiteSVM/litesvm) | In-process Solana VM that executes the experiments and benchmarks. |

Pinned commits are listed with each experiment and in [NOTICE.md](NOTICE.md).

## Licence

[Apache-2.0](LICENSE). The harness is adapted from Percolator Lean's `svm-runner`, Apache-2.0, see [LICENSE.upstream](LICENSE.upstream) and [NOTICE.md](NOTICE.md).
