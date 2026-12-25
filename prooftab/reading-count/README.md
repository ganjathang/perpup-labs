# How much a person must read to know what ProofTab's ten answers say

Counted from Lean's own environment, not by text search. Source: perpup-protocol commit
`39b7c3de5049875e42bb155da5bb22c7060711b0`, `protocol/generations/g0003/sources`. Pins: percolator-lean
`6655750bab025f10365ccdbc0953364709e09d12`, lean-svm `82b05a6123e7655fecdeae77a544747364f3cfad`.

## The rule

1. For each theorem the ten questions `needs`, start with its **statement** (type) only, never its proof.
2. Follow every constant it uses, recursively. Definitions, abbreviations, instances: type and body.
   Structures and inductives: type and constructors. Theorems met on the way are listed, not entered: their
   proofs say nothing about what a statement means. A `def` whose type is a proposition counts as a theorem.
3. Stop at Lean, Std and Mathlib. Everything else is classed: `ours` (program sources), `models` (proof files),
   `percolator`, `leansvm`, and `generated` (files the check scripts write before compiling: the test
   identities `Ids.lean` and the decision table `LpTable.lean`).
4. Each constant is mapped to its declaration's source lines, doc comment included (generated auxiliaries
   count as the enclosing declaration). Lines are distinct physical lines, deduplicated over all questions.
   A statement runs from the `theorem` keyword to the end of its type.
5. Axioms are those `#print axioms` reports.

`lines` includes comments and blank lines inside a declaration; `codeLines` does not.

## What the number leaves out

- Some definitions carry a proof inside themselves (termination, bounds, a value that travels with its soundness
  proof). Those lines are counted; `tacticProofLinesInDefinitionsRough` estimates them.
- Notation and macros are expanded before Lean records a constant, so their definitions are not counted.
- `variable`, `open` and `namespace` lines around a declaration are not counted.
- Lean's core and standard library are assumed known.
- A counted line is not an easy line: the count says nothing about how hard it is to follow.
- It is what the *statements* mean. Whether the theorems answer the plain-language question, whether the
  compiled programs behave like the Lean functions, and whether the models match Solana, is not in it.

## Run it

Needs the pinned Lean toolchain and Node on `PATH`, lean-svm built at the pin, and percolator-lean at the pin
with the imports of `TraderFacts.lean` built (`lake build <those modules>`).

```bash
bash test/run.sh                       # the rule on a toy file
bash build.sh <perpup-protocol> <percolator-lean> <lean-svm> <work>
python3 run.py <work> <percolator-lean> <lean-svm> ../page/js/questions.js
```

`run.py` writes `reading.json` and `texture.json` here; the page keeps them in `../page/data/`. `reading.json` holds the numbers and, per question, every declaration with file and line range.
`texture.json` is `[line lengths capped at 120, statement line indexes, our own term line indexes]` over all
program files and then all proof files, each in sorted path order.
