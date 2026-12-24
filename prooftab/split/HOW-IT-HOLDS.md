<!-- SPDX-License-Identifier: Apache-2.0 -->
# Checking a proof in parts, and why the parts hold together

A tool cuts the export into parts. Each part is checked alone, in any order, in one or several workers. Then our joiner decides whether the parts together prove the theorem.

- `split/` cuts. It is not trusted.
- `checker/wrapper/src/chunk.rs` and `fingerprint.rs` run nanoda on one part and write a report. Trusted.
- `kit/join.js` decides. Trusted. About 150 lines.

### What a part contains

A part checks its *own* declarations. For everything else they use, it carries as little as the kernel needs:

- of a theorem or an `opaque` constant only the statement, written as an axiom with the same name,
- of a definition, an inductive block or `Quot` the complete declaration.

### What the report says

The checker writes one line per declaration, in file order: kind, *checked* or *assumed*, fingerprint, names. For a checked declaration that somebody asked for, the report also holds its text and the fingerprint the text belongs to, see [The displayed text](#the-displayed-text). *Checked* means that nanoda's own `check_declar` accepted it in this run. Everything else is *assumed*. An axiom is always *assumed*.

The fingerprint is a SHA-256 over what nanoda has read, not over the text of the file. It covers the name, the universe parameters, the type, the value, the reducibility hint, all marks and numbers of inductive types, and the recursor rules. Where a declaration mentions a constant, the fingerprint of that constant goes in as well. So it covers everything behind a declaration. Of a mentioned theorem or `opaque` constant only the statement goes in: **the body of an `opaque` constant is not covered** by the fingerprint of what mentions it, although the body is checked. An application that relies on such a body has to pin that constant's own `full` fingerprint, which the joiner returns through `meaning(name)`. **Names of bound variables are not part of the fingerprint**, nor are bracket kinds and the `nondep` mark, because the kernel gives them no meaning. Two statements with one fingerprint can therefore show different variable names.

### When the joiner says yes

All of these must hold:

1. **One name, one meaning.** Whatever is checked twice has the same fingerprint both times.
2. **No open assumption.** Every assumed definition, block or `Quot` is checked in some part with the same fingerprint. Every axiom has the name and the statement fingerprint of a theorem or `opaque` constant that is checked in some part, or it is one of the three standard axioms with its known fingerprint.
3. **No circle.** One order of all declarations exists that the order inside every part follows.
4. **Built-in names mean the usual thing.** nanoda computes with `Nat.add`, `String.ofList` and 29 other names by itself. Each of them must have its known fingerprint (`known.json`).
5. **The target** is a checked theorem.

### Why that is enough

Claim: if the joiner says yes, the checked declarations form one consistent environment, using only the listed axioms. The target theorem is part of it. ("Consistent" means that each one is valid on top of those before it. That Lean's axioms contain no contradiction is assumed, as everywhere.)

The claim is about this list and nothing else. It does not say that the original export is valid. With `--keep` the splitter leaves out what the target does not need, and a wrong declaration there goes unnoticed. nanoda would refuse the whole file.

1. Take the order from rule 3 and put every checked declaration in one list. Rule 1 makes this list well defined.
2. Go through the list. Let D be the next declaration and P the part in which it was checked.
3. nanoda checked D against the declarations that stand before D in P. By rule 3 all of them stand before D in the list too.
4. By rule 2 each of them is in the list in the same form, or is a theorem or `opaque` constant of the list with its content hidden, or is a standard axiom.
5. *This step is an argument, not a proven fact.* D was checked against a selection of the earlier list, with some proofs hidden. Every "yes" of nanoda (a type it worked out, a reduction, two equal terms) is a derivation from declarations it found. Each of them is true in the full list in the same form. A theorem with a hidden proof is a constant with the same type, and showing its proof only adds an equality. Lean's rules ask what *is* there, never what is missing, so the derivation stays valid in the full list. "Not found" and "not equal" lead nanoda only to refuse, to give up or to skip a shortcut.
6. The only things nanoda uses without finding them in the file are the built-in names. Rule 4 fixes them.
7. So D is valid on top of the full earlier list. By induction this holds for the whole list, and the target is in it.

What the code guarantees by itself: a declaration sees only what stands before it in its part, a constant that is used before its declaration is refused, every assumption is matched by fingerprint, and the 31 built-in names are the ones nanoda uses. Step 5 is what the code does not show.

What this rests on:

- nanoda is correct, and step 5 is true for its implementation. It does not say that nanoda itself would accept D again next to the full list. nanoda can unfold theorems, so it could take another way there and run out of memory. We followed every lookup of a declaration in `tc.rs`, `inductive.rs` and `quot.rs` that can find nothing, and the tests for `Prop`, structures, positivity and large elimination. In each case nanoda refuses, gives up or skips a shortcut. A field type that is stuck and still mentions the new type is refused. One check passes more easily when a declaration is missing: a temporary name must not hide an existing one. A declaration that is missing cannot be hidden. This is our reading, not a proof.
- SHA-256 has no collisions that somebody can produce.
- Our code does what is written here, and the browser runs it. For remembered parts also: no other script on the same web address changed the browser's storage.

It does not rest on the splitter, the manifest, the file names or the publisher.

### The displayed text

`checker/wrapper/src/statement.rs` writes it, not nanoda's printer. It is meant for reading. What counts is the fingerprint that the page has pinned.

- Every constant starts with `@` and shows all arguments and universes. Every universe parameter starts with `$`.
- A part of a name that is not a plain word stands in «», so `Eq` followed by a part `{1}` reads `@Eq.«{1}»` and the real equality `@Eq.{1}`.
- Every variable has a name that no other variable and no constant in the text has. If needed it is changed visibly (`y` becomes `y_1`).
- Unusual characters are written as `\u{..}`. A name of a constant or a universe with control or invisible characters is refused. Names of bound variables are not refused: they are not part of the fingerprint, and the text shows `x` for one that is not a plain ASCII word.
- A text longer than 200 KB is left out, and the result says so (`null`).

The aim is that two different statements never give the same text, **as long as the constants in them mean the same**. `tests/text.test.mjs` tries it with 6,000 generated statements. That is a test and no proof. It covers names, universes, binders and constants, not `let`, projections and literals. The text shows the names of constants, not their definitions: two proofs with different definitions of `P` can show the same text and have different fingerprints. Of an inductive type it shows the type only, not its constructors.

Only a checked declaration gets a text. The joiner takes it from the part that checked the declaration and compares its fingerprint.

### Attacks that were tried

`node --test 'tests/*.test.mjs'` runs them with the real checker. These inputs are refused. The list shows what was tried, not that nothing else exists:

- each part left out once, a part that checks less than announced,
- a theorem passed off as an axiom in all parts, an assumption with another statement than the proved one,
- a definition with another value or hint, a definition passed off as an axiom,
- an inductive type with changed marks, field counts or recursor rules,
- circles over two and three parts, a theorem that proves itself,
- one name with two meanings, names that only look alike, a constant name with a line break or an invisible character,
- a standard axiom name with a false statement,
- a built-in name such as `Nat.add` with another definition (rule 4),
- cut or damaged part files and reports.

### Limits

- A single declaration cannot be split. A large one makes a large part.
- A theorem whose proof has to be unfolded in another part would fail. That did not happen in the largest proof we tried (471 MB). nanoda would refuse the part, and the page would say that the proof does not check out although it is fine. So a publisher has to run the parts once before publishing. The splitter cannot carry such a proof in full yet.
- The list of axioms covers all parts, so it can name more than the target needs.
