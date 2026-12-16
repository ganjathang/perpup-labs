# Can two holders redeem more than the starting capital?

For any finite sequence of successful redemptions in either order, combined wallet gains equal the debits to the pool and to capital. Remaining capital plus the two holders’ combined payouts equals starting capital. The proof preserves coverage, fees, realized credits, pending units, locked units and the original binding.

Assumes initial coverage, one flat receipt with 1,000 dead units, two disjoint holders, separate fee and realized debts, fixed terms, correct decoded identities, bounded arithmetic and atomic transitions. Only successful exits and changes of viewpoint are modeled. This does not establish protocol-wide solvency, price accuracy, position losses, recovery, inclusion or exit availability. The separate withdrawal credit example shows that a zero minimum at zero net asset value permits burning LP for zero.

Solana Devnet · Launch model. Immutable-B / SOL500 V3 (d2b4fb57), immutable · 2Rg8jx3hyFJXrpan3S6H4LZG59HVe23Q11w5A5GK9S2G. Reference ELF SHA-256 670bc4b0fc9207ce48bd6d17ad96586b457cc615a16eaed70380731f31259ff8. This Lean 4 proof applies exclusively to the model described above. The ELF hash identifies the reference build.
