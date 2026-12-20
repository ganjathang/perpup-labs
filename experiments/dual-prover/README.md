<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- SPDX-FileCopyrightText: 2026 The PerpUp Authors -->
# Experiment 02 · Lean 4.36.0 vs Rattle/AnTT on Generation 2

Empirical side-by-side comparison of **Lean 4.36.0 + `lean-svm`** and
**Rattle/AnTT + `svm-antt`** on overlapping **PerpUp Generation 2 (`v0.2.1-alpha`)**
DeFi invariants: positioned `SettleLocked`, forward-priced LP requests and
cancellation floors, two-hop WSOL conversion with a time-scaled circuit breaker,
and permissionless underfunded curve resets.

- **Web report:** [perpup.fun/labs/dual-prover/](https://perpup.fun/labs/dual-prover/)
- **Machine-readable data:** [`result.json`](result.json)
- **Full comparison doc:** [`DUAL-PROVER-COMPARISON.md`](https://github.com/ganjathang/perpup-protocol/blob/v0.2.1-alpha/docs/DUAL-PROVER-COMPARISON.md)
- **Verified CI job (`antt-check`):** [GitHub Actions job 156231640017](https://github.com/ganjathang/perpup-protocol/actions/runs/50631672151/job/156231640017)

## Side-by-side summary

| Metric | Lean 4.36.0 + `lean-svm` | Rattle/AnTT (`--no-cache`) |
| --- | --- | --- |
| Cold toolchain setup | Prebuilt archive (seconds) | `9m 49s` (`cargo build --locked --release`, `nightly-2026-08-15`) |
| G2 source / models | `4,022` committed LoC (`4,622` incl. generated) | `588` LoC (4 G2 models), `1,467` LoC (all 9 `.antt` modules) |
| Proofs / checks | `712` LoC · `28` theorems (`16` FEED + `12` Launch) | `106` G2 decls (`35` `refl` + `31` universal) · **`279` total** (`10` modules incl. `Lib`, `1,181` native-computation items) |
| Check time (Apple Silicon) | `17.29 s` deps + `2.60 s` proofs (`19.89 s` real) | **`0.66 s` median** (`0.66 / 0.66 / 0.71 s`) |
| Trust base | `propext`, `Quot.sound` (+ `Classical.choice` on 6 theorems; 0 `sorryAx`) | `native-extensions: ["nat"]`; 0 project axioms, 0 holes, 0 rejections, 0 G2 warnings |
| sBPF compilation | Yes (`perpup_feed.so` 27,648 B, `perpup_launch.so` 134,360 B, `CERTIFIED`) | No sBPF backend |

## Key takeaways

1. **Rattle/AnTT does not shorten pure `ℕ` proofs automatically.** `twoHop_depth_monotone` is 6 lines in both systems; `settleLocked_non_dilutive` is 17 lines in Lean vs 20 in AnTT. Where AnTT is much shorter (`circuitAllowedBps_bounded`: 5 vs 28 lines), it works over unbounded `ℕ` while Lean discharges `UInt64` wrap obligations.
2. **Sub-second iteration once cached.** After the `9m 49s` cold build, `antt check --no-cache src` checks all 9 modules (`279` declarations, `51` dependencies) in **`0.66 s`**, making it a fast secondary checker for state-machine logic (`grind_qf`).
3. **Real checkers catch silent bugs.** Running `antt check` immediately rejected syntax errors across all four initial G2 `.antt` models that regex-based JS checks had missed.
4. **Lean 4 + `lean-svm` remains required for shipping programs.** Rattle has no sBPF backend; `UInt64` overflow safety, bit-level IEEE-754 rent rounding, PDA tag distinctness, and certified sBPF v3 compilation are Lean-only today.

## Shared theorem line counts

| Invariant | Lean 4 | AnTT | Lines (Lean vs AnTT) | Note |
| --- | --- | --- | ---: | --- |
| Positioned `SettleLocked` non-dilution | `settleLocked_non_dilutive` | `G2SettlePositionedModel.settleLocked_non_dilutive` | 17 vs 20 | Both unbounded naturals (`Nat` / `ℕ`) |
| `5× IM` reserve preservation | `settleLocked_preserves_reserve` | `G2SettlePositionedModel.settleLocked_preserves_reserve` | 6 vs 6 | Equivalent reserve bound |
| `availableQuote` specification | `availableQuote_spec` (`UInt64`) | 3 `availableQuote_*` properties (`ℕ`) | 27 vs 16 | Lean proves stronger `UInt64` wrap-free equality |
| Two-hop WSOL interval containment | `twoHop_interval_containment` | `G2TwoHopAggregateModel.twoHop_interval_containment` | 38 vs 24 | Both unbounded naturals; AnTT uses `satSub` |
| Two-hop WSOL depth monotonicity | `twoHop_depth_monotone` | `G2TwoHopAggregateModel.twoHop_depth_monotone` | 6 vs 6 | Both unbounded naturals |
| Circuit breaker allowed bps `[500, 3500]` | `circuitAllowedBps_bounded` (`UInt64`) | `G2TwoHopAggregateModel.circuitAllowedBps_bounded` (`ℕ`) | 28 vs 5 | Lean discharges `UInt64` wrap; AnTT is 1-line `grind_qf` |
| Zero-dust reset refund conservation | `resetRefund_bounded` | `refundDue_final_holder_exact` + `refundDue_bounded` | 12 vs 17 | `Pre.lean` additionally rejects `shares == 0` |

## Reproduce

```sh
git clone --branch v0.2.1-alpha https://github.com/ganjathang/perpup-protocol.git
cd perpup-protocol
bash conformance/antt/check.sh
```

See [`DUAL-PROVER-COMPARISON.md`](https://github.com/ganjathang/perpup-protocol/blob/v0.2.1-alpha/docs/DUAL-PROVER-COMPARISON.md) for Lean 4.36.0 replay commands and exact pinned commits.

## Limits

- The AnTT models are standalone transcriptions over unbounded naturals, not machine-checked refinements of the Lean program sources.
- Neither prover verifies compiled sBPF binaries, Agave runtime syscalls, or the single trusted Devnet price publisher.
- AnTT ran with its normal checker kernel and `native-extensions: ["nat"]`, not a slow-kernel replay.
- All timings were measured on a single Apple Silicon macOS host; CI proves admission and count reproduction, not identical wall-clock speed.
