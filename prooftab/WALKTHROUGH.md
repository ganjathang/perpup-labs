<!-- SPDX-License-Identifier: Apache-2.0 -->
# From a theorem to a checked page

You write a small theorem, export it, cut the export into pieces, check them, pin the fingerprint in a page and watch a browser accept the proof. Then you change one piece and watch the browser refuse it. Run every command from this folder, `perpup-labs/prooftab`, in one terminal.

## What you need

- Lean 4.36.0. Its toolchain includes the exporter, `leanexport` ([lean4export](https://github.com/leanprover/lean4export)).
- Rust 1.90.0, to build the splitter.
- Node 24 or newer.

This puts the toolchain's own programs on your path:

```sh
export PATH="$(lean --print-prefix)/bin:$PATH"
lean --version
```

```text
Lean (version 4.36.0, arm64-apple-darwin24.6.0, commit 611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9, Release)
```

## 1. Write a theorem

Appending a list to itself doubles its length. Everything goes into a new folder `demo`. If one is left from an earlier run, the first line moves it into a new folder named after the date and time, so nothing is deleted and nothing old gets in the way. If that fails, the rest of the block does not run.

```sh
{ [ ! -e demo ] || { aside="$(mktemp -d "demo-$(date +%Y%m%d-%H%M%S)-XXXXXX")" && mv demo "$aside/"; }; } &&
mkdir demo &&
cat > demo/Demo.lean <<'END' &&
theorem Demo.length_twice (xs : List Nat) : (xs ++ xs).length = 2 * xs.length := by
  simp [Nat.two_mul]
END
lean -o demo/Demo.olean demo/Demo.lean
```

Lean prints nothing: your computer accepts the proof.

## 2. Export it

The export holds the theorem and everything it rests on.

```sh
LEAN_PATH=demo leanexport Demo -- Demo.length_twice > demo/export.ndjson
wc -lc demo/export.ndjson
```

```text
    4075  213890 demo/export.ndjson
```

## 3. Cut it into pieces

Each piece is checked on its own. The default piece size is 20 MB, so this small proof would be one piece. `--target-mb 0.05` makes several, and `--text` keeps them readable, which you need in step 7. Leave both out for your own proofs.

```sh
cargo build --release --locked --manifest-path split/Cargo.toml
split/target/release/prooftab-split demo/export.ndjson demo/pieces --keep Demo.length_twice --target-mb 0.05 --text
```

```text
    Finished `release` profile [optimized] target(s) in 0.05s
chunk-000.ndjson: 0.0 MB, checks 29, carries 0
chunk-001.ndjson: 0.1 MB, checks 29, carries 29
chunk-002.ndjson: 0.1 MB, checks 22, carries 59
chunk-003.ndjson: 0.1 MB, checks 24, carries 50
chunk-004.ndjson: 0.1 MB, checks 7, carries 64
```

"Carries" counts what a piece takes as given from the others. The pieces only count together, when each of those is checked in another piece or is one of Lean's standard axioms that are allowed.

## 4. Check the pieces and read the statement

This runs the same checker as the browser, `kit/checker.wasm`, and the same joiner.

```sh
node split/check-parts.mjs Demo.length_twice demo/pieces
```

```text
chunk-000.ndjson ok 16 ms (reading 10), 32 MiB, report 2987
chunk-001.ndjson ok 7 ms (reading 6), 32 MiB, report 6283
chunk-002.ndjson ok 8 ms (reading 5), 33 MiB, report 8948
chunk-003.ndjson ok 6 ms (reading 4), 33 MiB, report 8370
chunk-004.ndjson ok 5 ms (reading 4), 33 MiB, report 7947
{
  theorem: 'Demo.length_twice',
  statement: '1357f89e6f63d35df71ce0671b36947550de3442894d8e716a7e63c7dc901777',
  full: '88477476d50eb606d225c9e96f388c042af3d593c56fde6f07f9bcf6f90e4a94',
  axioms: [ 'propext' ],
  texts: {
    'Demo.length_twice': 'theorem @Demo.length_twice : ∀ (xs : @List.{0} @Nat), @Eq.{1} @Nat (@List.length.{0} @Nat (@HAppend.hAppend.{0, 0, 0} (@List.{0} @Nat) (@List.{0} @Nat) (@List.{0} @Nat) (@instHAppendOfAppend.{0} (@List.{0} @Nat) (@List.instAppend.{0} @Nat)) xs xs)) (@HMul.hMul.{0, 0, 0} @Nat @Nat @Nat (@instHMul.{0} @Nat @instMulNat) (@OfNat.ofNat.{0} @Nat 2 (@instOfNatNat 2)) (@List.length.{0} @Nat xs))'
  },
  claim: undefined,
  checkedUnits: 111
} join 2 ms, total 47 ms
```

Read the text under `texts`. It is the statement that was proved, with every argument written out. `statement` is its fingerprint. `axioms` lists what the proof rests on.

## 5. Pin the fingerprint and pack

The page states what it expects. Write the fingerprint from step 4 into the page's own code. `demo/site` is your web folder; the page is the one from [example/](example/).

```sh
mkdir -p demo/site
cp example/index.html demo/site/
cat > demo/site/claim.js <<'END'
export const claim = (folder) => ({
  manifest: `${folder}/manifest.json`,
  theorem: "Demo.length_twice",
  statement: "1357f89e6f63d35df71ce0671b36947550de3442894d8e716a7e63c7dc901777",
});
END
node split/pack.mjs Demo.length_twice demo/site/proof manifest.json demo/pieces
```

```text
manifest.json: 5 parts, 0.1 MB to download
```

## 6. Open the page and see it pass

The server hands out the files of the folder you name, so keep only files meant to be served in it.

```sh
node example/serve.mjs 8849 demo/site
```

```text
http://127.0.0.1:8849/
```

Open that address and leave the server running. The page shows:

```text
Proved: the statement this page expects holds.

Could not be checked. http://127.0.0.1:8849/altered/manifest.json answered with status 404
```

The second line is expected: there is nothing in `demo/site/altered` yet.

## 7. Change one piece and see it refused

Open a second terminal in the same folder. Copy the pieces, then replace the proof of the last theorem in the last piece, which is yours, with its own statement. That is a proof of nothing.

```sh
cp -R demo/pieces demo/altered
node -e '
const fs = require("fs"), file = "demo/altered/chunk-004.ndjson";
const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n");
const at = lines.findLastIndex((line) => line.startsWith("{\"thm\""));
const changed = JSON.parse(lines[at]);
changed.thm.value = changed.thm.type;
lines[at] = JSON.stringify(changed);
fs.writeFileSync(file, lines.join("\n") + "\n");
'
node split/pack.mjs Demo.length_twice demo/site/altered manifest.json demo/altered
```

```text
manifest.json: 5 parts, 0.1 MB to download
```

The part list names the changed piece correctly, so nothing about the files looks wrong. Only checking shows it. Reload the page:

```text
Proved: the statement this page expects holds.

Refused. panicked at ./nanoda/src/tc.rs:1008:71: assertion failed: self.def_eq(u, v) [declaration 7 of 7, Demo.length_twice] RuntimeError: unreachable
```

Chrome words it like this; other browsers end the line a little differently. One refused piece refuses the whole proof. The same check in the terminal shows that the first four pieces pass and the fifth does not:

```sh
node split/check-parts.mjs Demo.length_twice demo/altered
```

```text
chunk-000.ndjson ok 18 ms (reading 11), 32 MiB, report 2987
chunk-001.ndjson ok 8 ms (reading 6), 32 MiB, report 6283
chunk-002.ndjson ok 8 ms (reading 5), 33 MiB, report 8948
chunk-003.ndjson ok 7 ms (reading 5), 33 MiB, report 8370
chunk-004.ndjson REFUSED panicked at ./nanoda/src/tc.rs:1008:71:
assertion failed: self.def_eq(u, v) [declaration 7 of 7, Demo.length_twice] RuntimeError: unreachable 5 ms (reading 4), 33 MiB, report undefined
```

Press Ctrl+C in the first terminal to stop the server.

## With your own proof

- Export your theorem from your own build as in step 2, with your module's and theorem's names, and `LEAN_PATH` naming the folders with your compiled files.
- Use your theorem's name wherever this page says `Demo.length_twice`, and drop `--target-mb` and `--text`.
- Put `kit/` on your web server and call `openProof` from your page, as [README.md](README.md#use-it-on-your-own-page) shows, with its three rules.
