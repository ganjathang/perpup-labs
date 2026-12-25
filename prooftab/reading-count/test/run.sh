#!/usr/bin/env bash
# The rule on a toy file. Usage: run.sh   (the pinned Lean toolchain on PATH)
set -euo pipefail
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf -- "$work"' EXIT
cp "$here/Toy.lean" "$here/../ReadingCount.lean" "$work/"
cd "$work"
export LEAN_PATH="$work"
lean -o ReadingCount.olean ReadingCount.lean
lean -o Toy.olean Toy.lean
printf 'Toy.total_small\n' > names.txt
printf 'Toy\t%s\n' "$work/Toy.lean" > files.tsv
printf 'import Toy\nimport ReadingCount\n#reading_count "names.txt" "files.tsv" "out.json"\n' > Run.lean
lean Run.lean
python3 -I "$here/expect.py" out.json Toy.lean
