# Wallet reservation proofs

[Statement](statement/Bounty.lean) · [Proof](solution/Solution.lean) · [Local result](proof.json)

What happens to Bob's reservation when Alice cancels her own request? This Lean model checks LP accounting for a graduated market. For successful steps it proves that the signer and revision match, other orders stay unchanged, the updated values fit in 64 bits, and the wallet's available and pending LP units add up to the same amount as before. It also checks custody, the reserve and the pending total for other vault receipts.

The model assumes authenticated identities, correctly bound accounts, exact intermediate arithmetic and atomic execution. This is a local model proof. No hosted checker verdict, deployed bytecode proof, payout guarantee or liquidity claim is implied.

## Reproduce

From the repository root, use Python 3.11, Node 22+, Git and Lean 4.36.0 on PATH with leanexport, leanchecker and nanoda_bin from the same distribution. The local run used macOS arm64. Use a fresh checkout of the checker.

```sh
git clone https://github.com/MidTermDev/lean-proofs.git ../lean-proofs
git -C ../lean-proofs checkout --detach 148332da1cbdf44c31bf00677afaafb038bf62a0
python3 proofs/verify.py ../lean-proofs
```

The script verifies the numeric evidence against the model, rebuilds the two archives in a temporary directory, checks the package format and lint rules, runs both kernels and compares the exported statement with the solution. No keys or program binaries are required. The native run does not reproduce the hosted Docker environment. Archive hashes can differ with a different gzip implementation. The statement hash covers the unpacked files. The release field identifies the Percolator Lean base commit in [the fixture record](../fixtures/release.json).

## Evidence

[Cases.lean](Cases.lean) checks 16 LiteSVM cases with synthetic account states and eight historical balance transitions. The two rehearsal markets have identical LP balances, so each of the four historical equalities appears twice. The verifier checks the recorded projections offline. It does not execute the original transactions or fetch chain history. The [repository's LP experiment](../README.md) reproduces the initial request and cancellation scenario.

[trace.json](trace.json) uses integer arrays. Read them with an integer-preserving parser. Each vector records free balance, pending units and revision for Alice, then Bob, followed by custody, Launch reserve, mint supply, shared receipt shares, receipt pending and vault pending. Order indices 0 and 1 designate Alice and Bob. The later fixtures deliberately change receipt shares, pending amounts from other receipts and the revision. With 1,667 receipt shares and supply 2,500, reserving 25 queues 16. Releasing 24 leaves one LP pending and zero receipt shares queued.

[history.json](history.json) contains recorded SOL and TRUMP rehearsal balances only. [Bridge.lean](Bridge.lean) relates requests and full cancellation to the original abstract ledger. A partial cancellation restores LP units. The separate settlement projection assumes successful atomic redemption and a burn of the released amount. The historical examples infer burned units from the reduction in pending LP.

The statement package is the statement directory. The solution archive contains only Solution.lean. Bridge, concrete examples and the recorded traces are separate local checks. See the [Apache-2.0 license](../LICENSE).
