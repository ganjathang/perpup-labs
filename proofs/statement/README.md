# PerpUp · wallet reservation accounting

Model-level statement for Launch operations 17 and 18 and the aggregate update in Vault operation 9. If a checked accounting step succeeds, the signer and revision match, the next revision fits, unrelated orders are unchanged, LP balances are conserved, and the total for other vault receipts is unchanged. Cancelling releases exactly the amount requested, including a partial cancellation. The model uses natural numbers with explicit unsigned 64-bit input and output bounds and exact intermediate multiplication for the ratio.

This projection assumes distinct, correctly bound accounts, authenticated identities, correct token transfers and atomic execution. It does not prove any property of the deployed bytes, compiler, account parser, instruction dispatch, instruction success, slot accounting, settlement or payout availability. No binary is included.
