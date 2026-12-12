# Shared receipt method

The starting receipt carries 2,500 units. Custody holds 500 and two token accounts hold 1,000 each. Launch uses its authority PDA and a separate 104-byte order per wallet. Operations 17 and 18 request and release units. All signers are generated at runtime. Each transaction has a fresh blockhash.

The eight values in each snapshot are the two pending quantities (order offset 72), receipt pending (88), vault pending (424), custody, Alice and Bob SPL balances (64), and Alice's revision (80). All quantities use little-endian u64. The shared and vault totals must equal the two reservations. Combined token balances must stay at 2,500. A failed cross-wallet release is checked against the prior snapshot. After cancellation the runner compares all of Bob's order data.

The fixture bypasses market creation and initializes a minimal account layout. It does not test concurrent scheduling, oracle updates, partial settlement or shared receipt timing. A failed transaction establishes rejection in this case, not its unique cause. This is a regression test, not a formal proof.

The release metadata identifies the Devnet programs used as inputs. Verify independently with the archived release hashes. Program IDs alone are insufficient because upgrades can change the bytes.
