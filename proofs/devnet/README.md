# PerpUp Devnet proofs

[PerpUp Labs](https://perpup.fun/labs/#proofs) · [Wallet reservations](../README.md) · [File hashes](SHA256SUMS)

**Can the share queue show zero while a wallet request stays open?** Yes. With 1,667 receipt shares and 2,500 LP units, a reservation of 25 units maps to 16 shares. Releasing 24 LP units can leave one pending unit that maps to zero shares. Read the wallet order to determine the remainder. [Residual.lean](Residual.lean) checks cancellation, stale revisions and examples of order-dependent rounding. The [earlier model](../statement/Bounty.lean) also checks custody and the other wallet's order. Cancellation returns LP units. It pays no quote tokens.

## Reproduce locally

Use a checkout of this repository, Python 3.11 and Lean 4.36.0 (commit `611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9`). Select this version for the whole process. With elan installed and the toolchain available, run from the repository root

```sh
ELAN_TOOLCHAIN=leanprover/lean4:v4.36.0 python3 -I -S -B proofs/devnet/verify.py
```

The checker verifies file hashes, compiles the original wallet pair from the parent directory and six residual results, checks the starting reservation and then checks each of the 11 independent models in its own temporary directory. Use a clean checkout. The manifest checks integrity relative to that checkout. It cannot authenticate the publisher. It treats warnings as errors, checks the reported axioms and runs 44 synthetic examples. Each folder contains a statement (`Bounty.lean`) and a proof with its helpers (`Solution.lean`). The filenames follow the Lean proof format. No hosted verdict or bounty is implied. The [source excerpts](evidence/) are hashed only. Their original contexts are required for elaboration.

## What the models say

Quantities are integer atoms. These are projections using natural numbers and explicit conditions. Unless stated, assume coherent inputs, fixed terms, sufficient machine bounds, authenticated roles and atomic execution. The examples test boundaries. The theorems quantify over the inputs in each statement. A passing model alone cannot identify a program or predict a fill.

| User question | Statement and proof | Scope |
| --- | --- | --- |
| What can a purchase spend? | [Purchase](purchase/Bounty.lean) · [Proof](purchase/Solution.lean) | Spend is capped by the remaining target. The rounded-up 95 bp fee fits the budget. The minimum applies to LP output. At one atom remaining, a successful purchase costs two atoms including the fee. The 190 LP lower bound requires the specified virtual balances. |
| Is the sale minimum gross or net? | [Sale](sale/Bounty.lean) · [Proof](sale/Solution.lean) | Net after fees. The fee leaves at least one atom on success. Selling the recorded supply uses real reserves. Raising either minimum by one beyond its output rejects that quote. No actual token movement follows. |
| What happens to a partial lock? | [Lot](lot/Bounty.lean) · [Proof](lot/Solution.lean) | The clock starts at purchase or the supplied graduation time. Release requires 604,800 seconds. Only the graduated case adds the reduction in floor(principal / 20) to the payout. Bonus differences telescope. The model assumes a coherent phase and timestamps. It does not check whether graduation precedes purchase. |
| Can a failed final step leave the buy committed? | [Activation](activation/Bounty.lean) · [Proof](activation/Solution.lean) | In the rollback model, any changed state requires a connected trade, optional lot, Vault and final step. States are abstract labels. The model defines rollback and says nothing about network charges or market availability. |
| Can the same revision be reused? | [Receipt](receipt/Bounty.lean) · [Proof](receipt/Solution.lean) | Each accepted reservation or cancellation matches the supplied launch and owner and advances a bounded revision. An immediate stale retry fails. Discovery, signature verification, historical refunds and long-term persistence remain separate. |
| When does a reservation round to zero? | [Remainder](remainder/Bounty.lean) · [Proof](remainder/Solution.lean) | For positive supply, exactly when LP units times receipt shares are less than supply. A zero projection leaves the status of the underlying wallet request open. |
| How does a redemption balance? | [Redemption](redemption/Bounty.lean) · [Proof](redemption/Solution.lean) | Two integer floors determine burn and payment. Modeled wallet credit, pool debit and capital reduction agree. Zero requires zero minimum, zero NAV and no market requirement. The projection assumes postings to distinct ledgers. Capital tracks the same payment. |
| Where is the destination passed? | [Roles](roles/Bounty.lean) · [Proof](roles/Solution.lean) | Assuming the ordered keys survive delivery, the fourth fixed Core argument is the wallet destination and the sixth is the pool. Swapping distinct keys changes the list. This says nothing about privileges or settlement. |
| What does initial margin leave? | [Margin](margin/Bounty.lean) · [Proof](margin/Solution.lean) | For fixed inputs the gate is equivalent to payment plus five times initial margin fitting equity. A refresh can change these inputs. |
| How close must the price be? | [Price](price/Bounty.lean) · [Proof](price/Solution.lean) | The integer distance test is equivalent to a 75 bp band around a positive supplied mark. It does not validate the mark or an order. |
| What does the close helper cap? | [Capacity](capacity/Bounty.lean) · [Proof](capacity/Solution.lean) | A single reduction respects the side and leg bounds and consumes the leg basis at the cap. In this model, if the cap is zero and the guards pass, zero quantity consumes the entire leg basis. The caller must enforce any positive quantity requirement. No executable close, reversal protection or liquidity promise follows. |

## Reading the residual examples

The historical arithmetic uses fixed inputs from isolated replay scenarios with synthetic wallets. No runtime traces are included here. In `historical_rounding`, 25,000,000 and 24,999,999 LP units each convert to 748 receipt shares. The partial case leaves one LP unit worth zero additional shares. The ratio uses 62,523,999 shares held by the receipt, while the payment denominator is 62,524,999 total Vault shares. The assumed equity of 61,953,432 plus 1,000,000 gives a payment of 753 quote atoms. This is separate from releasing LP units back to a wallet.

In `order_matters`, a second fixture uses total equity of 62,943,772 without any further offset. One wallet burns 749 shares for 754 quote atoms if first, or 750 for 755 after the other wallet consumes 748 shares and receives 753 atoms. This example establishes no general bound on the difference. It uses a different equity input from the preceding example.

## How these relate to the programs

The [evidence files](evidence/) contain 99 excerpts from top-level theorem declarations, including helper proofs. The local export counted the excerpts. The kit checks file hashes only for these excerpts. The export omits the surrounding definitions, attributes and documentation. Each header identifies the original fragment by SHA-256. Line numbers refer to that fragment before assembly. These are excerpts for inspection. Rechecking them requires the matching generated programs, private definitions, insertion contexts, Lean-SVM libraries and compiler objects. This repository does not distribute those inputs. The runnable pairs above are separate abstractions. No proof of their equivalence to every instruction, compiler output or deployed program is claimed.

The table maps the fragment hashes in the linked files to the version fingerprints below. Source checks, rebuilds and binary comparisons are reported local observations. Only the models can be checked with this kit.

| Version | Local source evidence | Limits |
| --- | --- | --- |
| Historical Devnet 8b17 | [Arithmetic](evidence/Arithmetic.lean.inc), [Launch payload](evidence/SyncPayload.lean.inc), [Vault queue](evidence/VaultQueue.lean.inc), [link](evidence/LinkedQueue.lean.inc), [writeback](evidence/Writeback.lean.inc) | Under the linked handler and memory assumptions, opcode 9 updates the receipt while preserving the other queued shares. The [original tests](../proof.json) cover a separate wallet model and selected traces. Local rebuilds matched the three historical files. |
| Historical Devnet v6, 250 net USDC | [Curve](evidence/Curve.lean.inc) | Fee-enabled branch math, minimum rejection, transfer arguments and conditional ledger identities. Requires valid accounts and stack space. Historical Launch file hash matched the release record. |
| SOL500 V3 Devnet candidate, 500 net USDC | [Curve](evidence/Curve.lean.inc), [initializer and lifecycle](evidence/SOL500.lean.inc), [credit](evidence/Credit.lean.inc), [rights and capacity](evidence/Rights.lean.inc), [Vault dispatch](evidence/VaultDispatch.lean.inc) | The common curve proofs were checked against this candidate separately. Its initializer differs. The successful Launch path constrains the observed credit under memory assumptions. The relay connects withdrawal arguments to the specified Vault dispatcher under model marshalling, ordered nonduplicate keys (MatchesWire) and stack bounds. Only one synthetic fixture exercises MatchesWire, with and without a market. The synthetic authority lacks the requested signer privilege. This fixture cannot establish an authorized invocation. The positive branch constructs the Core call. Runtime program selection, PDA privileges, key persistence, transfer effects and execution success remain external. |

### Version fingerprints

SHA-256 values identify the files compared locally. No current chain read or installation of the candidate is asserted. Historical generations retain their original terms. No Mainnet claim is made.

| Context | Source | Executable |
| --- | --- | --- |
| 8b17 Launch | Base `8b17ebc624cfa87203f80e9bf97de523aca59d0b` | `3e4fe1b817401ea85d16215a31068a495d7e5d007e15e0600236cdc5e74da19d` |
| 8b17 Vault | Same base | `152fb503ac88dfe21622cb7d5a9c0dc3386f7edbf1c29f9136a716efb7073320` |
| 8b17 Core | Same base | `0a392f7fa16ada301af6a1c04c6e440bf607046c86aa1fccbb28c9d7c32fabc8` |
| v6 Launch | `adff0807bd19e416dc0ea9dc40d9500f0f52b45646a257f1ac11e2268f859ca4` | `21827f1674dbcfbaf0ffeb10c29fe95e8b89f51bbb94b1dc3bf313344e098fa6` |
| SOL500 V3 Launch | `81af19e3935f0a51507201116df37ce3d2d2670b18c443fde9351e77e28cab09` | `08bf3105760b2504a47b6af232b0525307bf34523e1fd6f787edccff1ed1068d` |
| SOL500 V3 Vault | `11eb3d587371836e0c180e89606802e1f46702ea4acd9dbe6462af92de09cd0e` | `c84d7e23e01ff3ef5065b36208d593fdac60309da92f061d9cd53ad6ced3630b` |
| SOL500 V3 Core | Core arithmetic module (Kernels) `25b7d715b75facceb2a6cc737b291609e572dc26be630d9996df9d4c66cfef29` | `bf5628dbf3e0d11fc1daabcbbcc9469040464c99dc43e53087555862b78274ba` |

The [upstream base](https://github.com/aeyakovenko/percolator-lean/tree/8b17ebc624cfa87203f80e9bf97de523aca59d0b) and Lean-SVM revision `0a4ed4d6cadd6152663a6fed441214e83908bf89` identify dependencies. The source proofs assume their semantics. Neither numerical tests nor matching hashes establish general bytecode correctness.
