# PerpUp Labs

Reproduce the accounting of two LPs using one vault receipt. The experiment runs locally with disposable signers, synthetic accounts and the Launch and Vault executables pinned in [the release record](fixtures/release.json). The simulation runs offline. Initial setup reads public Devnet data using the Solana CLI. No user signature is required.

## Run

Install Rust through rustup, Cargo, a native linker, the Solana CLI and Node.js 22+. Tested on macOS arm64 with rustc 1.102.0-nightly (65ce8611f) and Node 24. From this directory run

```sh
rustup toolchain install nightly --profile minimal
cargo +nightly fetch --locked
node fetch-fixtures.mjs
node reproduce.mjs
```

Only setup needs a network. The last command builds offline and compares every measured field with the [recorded result](results/independent-withdrawals.json). A mismatch or failed transaction expectation exits nonzero. The runner checks SHA-256 before loading either executable. Use only a reviewed copy of the fixtures. Maintainers can regenerate a baseline with `node reproduce.mjs --record` after reviewing fixture and assertion changes. Inspect the diff before accepting it.

## Experiment 01

[Source](experiments/independent-withdrawals/main.rs) · [Method and limits](docs/method.md) · [Attribution and release status](NOTICE.md)

Alice reserves 25 units. Bob reserves 40. An attempt by Alice to cancel against Bob's record must fail. Alice then cancels her own request. Her balance returns to 1,000. Bob still has 960 available and 40 reserved. His complete order data must match the bytes before cancellation.

These are raw integer LP units. The outcome describes one execution in LiteSVM. It makes no claim about current Devnet state, liquidity, settlement timing or all possible order sequences.

The package omits compiled programs. If Devnet has upgraded since the recorded release, supply the matching archived executables in fixtures/. Never change the pinned hashes to accept a newer build.

## License

Original PerpUp source code in this package is licensed under the [Apache License, Version 2.0](LICENSE).
See [NOTICE.md](NOTICE.md) for upstream sources, changes and third-party attribution.
