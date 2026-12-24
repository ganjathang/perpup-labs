<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- SPDX-FileCopyrightText: 2026 The PerpUp Authors -->
# ProofTab

Don't take our word for it. ProofTab checks PerpUp's Lean proofs on your own device, in a browser tab. You need no wallet and no account, and you install nothing.

**[Open ProofTab](https://prooftab.perpup.fun/)**

Built by PerpUp Labs. Checked by [nanoda](https://github.com/ammkrn/nanoda_lib), an independent open-source Lean checker.

## Ten questions

1. Can a sale pay out less than its minimum?
2. Is my payout sent to me?
3. Can an old price be used on me?
4. Can someone take my money?
5. If I cancel, is everything returned?
6. What fees can a sale be charged?
7. Is everyone who's still owed counted?
8. What is worked out when a market closes?
9. How much can a liquidation take?
10. Can a healthy position be liquidated?

Pick one and press the button. Your browser loads the proof in pieces and checks every step of each piece. Then it checks that the pieces fit together and prove exactly the rule on the screen. The answer comes with what is still open.

The [full answers](https://github.com/ganjathang/perpup-protocol/blob/main/protocol/generations/g0003/proofs/README.md) name every theorem and its limits.

## Then: is that what runs on Solana?

The page lists all eight programs on Devnet. Press Compare, and your browser reads each program from Solana's public Devnet node and checks its SHA-256 against the one we published. It asks Solana directly.

This comparison shows that the bytes on the chain are the ones we published. It does not show that they were built from the source code in the proof. One proof all the way from the source code to the program on Solana is the next step, and we are building it. The [deployment record](https://github.com/ganjathang/perpup-protocol/blob/main/docs/DEPLOYMENTS.md) lists the addresses and hashes.

## What it loads

The checker is 0.9 MB. Most questions add 1.6 to 7.3 MB of proof, the largest 25.4 MB. Pieces that two questions share load once, and a list on the page shows every file your browser downloaded, its size and where it came from. Nothing is uploaded. The two questions about liquidation are better on a computer.

Once everything has loaded, the check runs without a connection.

## What a check tells you

The proof is complete, it proves the stated rule, and it uses only Lean's three standard axioms. We wrote the proof and the rule, so read the rule too. It is on the page, under "See the math".

The proofs cover Lean functions and models. They say nothing about prices, and a pool still wins and loses with its traders.

## Built on

[nanoda](https://github.com/ammkrn/nanoda_lib) is an independent checker for Lean 4, written in Rust. We adapted it for the browser and compiled it to WebAssembly. Cutting a proof into pieces, joining them and the page are ours. The proofs are written in [Lean 4](https://github.com/leanprover/lean4) with [lean-svm](https://github.com/aeyakovenko/lean-svm) and [Percolator Lean](https://github.com/aeyakovenko/percolator-lean).
