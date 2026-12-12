# Percolator Lean benchmarks

[See the measured costs and changes](comparison.md) · [Browse the vault history](https://perpup.fun/labs/benchmarks/)

The snapshot covers 31 first-parent commits through `14ab47d34ce199970c87d62fcd172bd8d3fcce72`. Each scenario runs three times per commit in a fresh LiteSVM process. The harness stays at [8b17ebc6](https://github.com/aeyakovenko/percolator-lean/tree/8b17ebc624cfa87203f80e9bf97de523aca59d0b/svm-runner). It uses disposable synthetic identities, deterministic inputs and no wallet or RPC. The results describe these transactions only.

## Set up on macOS

Tested on Apple Silicon. Use Python 3.11, Git, Xcode command line tools, rustup, [Lean 4.36.0](https://github.com/leanprover/lean4/releases/tag/v4.36.0) and macOS sandbox-exec. Set LEAN_ROOT to the absolute path of the unpacked Lean distribution containing bin/lean. Run from this directory in a fresh checkout. Review pinned source before building. Setup needs network access and several GB of space. The compiler and its libraries are trusted prerequisites. The candidate builds require the sandbox.

```sh
set -eu
mkdir -p .build/candidate .build/upgrade-8b17-source/.lake/packages
rustup toolchain install nightly-2026-11-19 --profile minimal
cp -R "$LEAN_ROOT" .build/candidate/toolchain
export PATH="$PWD/.build/candidate/toolchain/bin:$PATH"
svm=.build/upgrade-8b17-source/.lake/packages/lean-svm
git clone https://github.com/aeyakovenko/lean-svm.git "$svm"
git -C "$svm" checkout --detach 0a4ed4d6cadd6152663a6fed441214e83908bf89
(cd "$svm" && lake build lean-svm)
git clone --bare --no-tags --single-branch --branch main https://github.com/aeyakovenko/percolator-lean.git .build/labs-upstream.git
git -C .build/labs-upstream.git archive 8b17ebc624cfa87203f80e9bf97de523aca59d0b svm-runner | tar -x -C .build
cargo +nightly-2026-11-19 fetch --locked --manifest-path .build/svm-runner/Cargo.toml
git -C .build/labs-upstream.git update-ref refs/heads/main 14ab47d34ce199970c87d62fcd172bd8d3fcce72
```

## Reproduce the snapshot

```sh
set -eu
python3 -m unittest discover -s src
python3 src/run.py --offline --verify
python3 src/positions.py --verify
python3 src/report.py
diff -u comparison.md .build/labs-bench/comparison.md
```

Run the commands sequentially. For newer upstream commits omit `--offline` on run.py and inspect the new comparison instead of expecting a clean diff. A changed compiler, toolchain or incompatible program layout can stop the run. Keep failed runs separate. Never interpret missing measurements as zero. The first run may take minutes per distinct build. Subsequent runs reuse identical verified executables. File timestamps and local build keys may differ.

## What the numbers cover

- `outbox/` under `.build/labs-bench/` contains the flat vault series. Create a market and vault, deposit 5 and 2, request and cancel 1, request again and settle 1. Settlement measures the last instruction only. The matcher is bound but no trade uses it.
- `direct-positions-v1/` measures direct matched core trades. Open one unit at 100, add two, close one, then close two. Both traders post 200. One-sided notional divided by total deposited collateral measures exposure in this fixture. It is not a leverage limit. After flattening, initialize a second portfolio for the same owner, withdraw 200 and redeposit it. This excludes migration across program versions, market graduation and inventory-limited fills.
- Each JSON report includes three samples, compute units, signed legacy bytes and simulated lamports. Setup, account rent and priority fees are excluded. The comparison flags every cost increase against its immediate predecessor. Matching costs prove neither ABI compatibility nor economic safety.

## Attribution

Apache-2.0 under the [project license](../LICENSE). PerpUp adapted the pinned Percolator Lean tests for deterministic keys, instrumentation, measured operations and state checks. The upstream Rust harness is read from the pinned Git object and modified locally. See [NOTICE](../NOTICE.md). No program binaries are included.
