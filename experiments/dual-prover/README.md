# Experiment 05: Lean 4.36.0 vs AnTT on Generation 2 Arithmetic Lemmas

**Retrospective downstream data point.** Upstream [`aeyakovenko/percolator-antt`](https://github.com/aeyakovenko/percolator-antt) froze its AnTT comparison on 2026-12-19. Here **AnTT** means the proof checker from [`anthropics/rattle`](https://github.com/anthropics/rattle) (no Rattle language code and no sBPF backend are used).

- **Live report:** https://perpup.fun/labs/dual-prover/
- **Machine-readable summary:** [`result.json`](result.json)
- **Raw `n=5` samples:** [`raw-samples/macos-m2-max-5runs.json`](raw-samples/macos-m2-max-5runs.json) · [`raw-samples/ubuntu-24.04-epyc-5runs.json`](raw-samples/ubuntu-24.04-epyc-5runs.json)
- **Public `v0.2.1-alpha` CI (8/8 green):** [`50647017041`](https://github.com/ganjathang/perpup-protocol/actions/runs/50647017041) (`antt-check` job [`156279813103`](https://github.com/ganjathang/perpup-protocol/actions/runs/50647017041/job/156279813103))
- **`ubuntu-24.04` `n=5` benchmark workflow:** [`50649157175`](https://github.com/ganjathang/perpup-labs/actions/runs/50649157175)

## What this does not show

- **No speed ranking.** The two sides check different statements, arithmetic domains, dependency sets, and trust bases. No speedup ratio is claimed.
- **No TRACE-level proofs.** Both sides cover **STEP-scope** model/helper arithmetic lemmas only, without multi-step user-promise traces or non-vacuity witnesses.
- **No AnTT-to-bytecode link.** Our AnTT models are standalone transcriptions over unbounded naturals (`ℕ`) with no machine-checked refinement to Lean program sources or compiled sBPF binaries.
- **No slow-kernel AnTT replay.** AnTT ran with its normal checker kernel and `native-extensions: ["nat"]` (`1,181` admitted items used trusted native computation).
- **Lean lowering trusts the runtime stack.** Our Lean side links proved source to sBPF v3 ELFs via `lean-svm` refinement certificates (`refinement: CERTIFIED`); we trust `lean-svm`'s sBPF semantics, the Solana loader, Agave runtime syscalls, and the single trusted Devnet price publisher.

## Reproduce in one command

```bash
git clone --branch v0.2.1-alpha https://github.com/ganjathang/perpup-protocol.git
cd perpup-protocol
bash conformance/antt/check.sh
```

The GitHub Actions workflow [`.github/workflows/dual-prover-bench.yml`](../../.github/workflows/dual-prover-bench.yml) reproduces the full sequential `n=5` comparison for both provers on `ubuntu-24.04`.

## Dual-host `n=5` timings (absolute values, not a ranking)

| Metric | Apple M2 Max (12-core, `n=5`) | GitHub Actions `ubuntu-24.04` AMD EPYC 9V45 (4 vCPU, `n=5`) |
| --- | ---: | ---: |
| AnTT cold build (`cargo --release`, `nightly-2026-08-15`) | `9m 49s` (`589 s`) | `10m 14s` (`614.17 s`) |
| AnTT internal (`--no-cache`, 279 decls) | `0.63 s` (`0.63–0.74 s`) | `0.91 s` (`0.89–0.92 s`) |
| AnTT wall / CPU (`user+sys`) | `0.65 s` / `0.93 s` | `0.92 s` / `1.46 s` |
| Lean 4 `FEED` deps (warm) | `2.16 s` (runs 2–5: `2.08–2.22 s`; cold run 1: `10.70 s`) | `1.87 s` (`1.84–1.88 s`) |
| Lean 4 `Launch` deps | `8.77 s` (`8.66–8.87 s`) | `7.60 s` (`7.55–7.63 s`) |
| Lean 4 proof files (`FeedProofs` + `LaunchProofs`) | `2.68 s` (`2.64–2.73 s`; CPU `4.09 s`) | `2.59 s` (`2.55–2.66 s`; CPU `4.26 s`) |
| Lean 4 total w/ deps (warm) | `13.66 s` (runs 2–5: `13.45–13.72 s`; all-5 median `13.68 s`; cold run 1: `22.04 s`) | `12.06 s` (`11.96–12.12 s`; CPU `15.56 s`) |

## Dated erratum (2026-12-20)

- **Superseded:** Earlier single-run Lean observation `19.89 s` (`FEED` deps `8.71 s`, `n=1`) and AnTT `0.66 s` (`n=3`).
- **Replacement:** Dual-host `n=5` sequential medians above. The original `8.71 s` `FEED` deps time is consistent with cold OS page-cache effects (reproduced on M2 Max cold run 1 at `10.70 s` vs warm `2.08–2.22 s`); proof-file checking stayed ~`2.6–2.7 s` on both hosts.

## Proof size & specification strength

- **5 shared unbounded-natural (`ℕ`) lemmas:** `79` Lean lines vs `73` AnTT lines (AnTT shorter once, tied twice, longer twice — no consistent winner; formatting-dependent).
- **2 mixed-domain (`UInt64 / ℕ`) lemmas:** `55` Lean lines vs `21` AnTT lines — Lean's extra `34` lines discharge `UInt64` wrap-safety obligations AnTT never stated.
- **Specification-strength note (`availableQuote(600, 600, 10)`):** Both implementations compute `550`. Lean (`LaunchProofs.lean:47-73`) proves exact equality (`550`), whereas our three AnTT bound properties (`G2SettlePositionedModel.antt:58-73`) also admit `549`. Line counts alone do not imply equal specification strength.

## Pinned commits

- Lean 4: `v4.36.0` (`611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9`)
- `percolator-lean`: `32532530dbee5b96c6a50c11729ad4c57f9c7412`
- `lean-svm`: `be6aa017592af6034a825c413d400ad4cb792c9a`
- `anthropics/rattle`: `3237c1496bb7566637d2bacf51c67d8c984d4e56` (Rust `nightly-2026-08-15`)
- `aeyakovenko/svm-antt`: `c2e6cc17554550dbc2bcf3d65459b849867623d9`
