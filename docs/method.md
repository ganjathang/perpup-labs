# Shared receipt method

The starting receipt carries 2,500 units. Custody holds 500 and two token accounts hold 1,000 each. Launch uses its authority PDA and a separate 104-byte order per wallet. Operations 17 and 18 request and release units. All signers are generated at runtime. Each transaction has a fresh blockhash.

The eight values in each snapshot are the two pending quantities (order offset 72), receipt pending (88), vault pending (424), custody, Alice and Bob SPL balances (64), and Alice's revision (80). All quantities use little-endian u64. The shared and vault totals must equal the two reservations. Combined token balances must stay at 2,500. A failed cross-wallet release is checked against the prior snapshot. After cancellation the runner compares all of Bob's order data.

The fixture bypasses market creation and initializes a minimal account layout. It does not test concurrent scheduling, oracle updates, partial settlement or shared receipt timing. A failed transaction establishes rejection in this case, not its unique cause. This is a regression test, not a formal proof.

The release metadata identifies the Devnet programs used as inputs.
The sourceCommit field identifies the [Percolator Lean base](https://github.com/aeyakovenko/percolator-lean/tree/8b17ebc624cfa87203f80e9bf97de523aca59d0b).
The compiler field identifies the [LeanSVM compiler](https://github.com/aeyakovenko/lean-svm/tree/0a4ed4d6cadd6152663a6fed441214e83908bf89)
locked by that base. PerpUp adapted Launch and Vault for its Devnet deployment.
This package contains the experiment source only. The upstream commit alone cannot
rebuild those programs. Their SHA-256 digests in fixtures/release.json identify the
required inputs. deployedSlot records provenance only. See README for availability.

The synthetic vault also sets the u64 at offset 152 to 3500. This separate field
is outside the token conservation calculation. The checks in the JSON record Rust
assertions that must pass before the runner prints its rows. In the negative case
Alice requests cancellation of 25 against Bob's record for 40 at revision 1.
foreignCancellationRejected means that particular transaction failed and the
checked state stayed unchanged. The amount differs too, so this cannot isolate
an authorization check or establish a general access-control property.
