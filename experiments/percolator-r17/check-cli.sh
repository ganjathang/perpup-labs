#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Compares the pinned CLI with fixtures/lean.json and runs its core tests with collateral.patch, in a temporary copy.
# Usage: check-cli.sh [--local PATH]
# PATH is a trusted CLI checkout at the pinned commit with its dependencies installed. It is only read.
set -euo pipefail

readonly URL=https://github.com/aeyakovenko/percolator-cli.git
readonly COMMIT=9aa6ff63b80e403426ba4390a1e23ddefb0c7159

die() {
  echo "check-cli: $*" >&2
  exit 1
}

# Inherited Git variables could point the commands below at another repository.
unset CDPATH GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_COMMON_DIR GIT_OBJECT_DIRECTORY

local_repo=
if [[ $# -eq 2 && $1 == --local && -n $2 ]]; then
  local_repo=$(cd -- "$2" && pwd -P) || die "no such directory: $2"
elif [[ $# -ne 0 ]]; then
  die "usage: check-cli.sh [--local PATH]"
fi

here=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
for file in compare.mjs fixtures/lean.json collateral.patch; do
  [[ -f $here/$file ]] || die "missing $here/$file"
done

tmp=$(mktemp -d "${TMPDIR:-/tmp}/perpup-r17.XXXXXXXX")
trap 'rm -rf -- "$tmp"' EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
work=$tmp/cli
# A repository of its own, so that "git apply" never resolves paths against an enclosing one.
git init -q "$work"

if [[ -z $local_repo ]]; then
  git -C "$work" remote add origin "$URL"
  git -C "$work" fetch -q --depth 1 --no-tags --filter=blob:none origin "$COMMIT"
  # Cone mode keeps the files in the root.
  git -C "$work" sparse-checkout set --cone src/next tests/next
  git -C "$work" checkout -q --detach FETCH_HEAD
  [[ $(git -C "$work" rev-parse HEAD) == "$COMMIT" ]] || die "fetched another commit than $COMMIT"
  (cd -- "$work" && pnpm install --frozen-lockfile --ignore-scripts)
else
  [[ $(git -C "$local_repo" rev-parse HEAD) == "$COMMIT" ]] || die "$local_repo is not at $COMMIT"
  [[ -d $local_repo/node_modules ]] || die "no node_modules in $local_repo"
  # Takes tracked files of the pinned commit only, not the working tree.
  GIT_NO_LAZY_FETCH=1 GIT_NO_REPLACE_OBJECTS=1 git -C "$local_repo" archive "$COMMIT" \
    package.json tsconfig.json src/next tests/next | tar -xf - -C "$work"
  # "rm -rf" removes this link and does not follow it.
  ln -s "$local_repo/node_modules" "$work/node_modules"
fi

cp -- "$here/compare.mjs" "$work/compare.mjs"
cp -- "$here/fixtures/lean.json" "$work/lean.json"
cd -- "$work"

[[ $(git apply --numstat "$here/collateral.patch" | cut -f3) == tests/next/core.test.ts ]] ||
  die "collateral.patch must change tests/next/core.test.ts and nothing else"
git apply --check "$here/collateral.patch"
git apply "$here/collateral.patch"

node --import tsx compare.mjs
node --import tsx --test tests/next/core.test.ts
