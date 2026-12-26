#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# SPDX-FileCopyrightText: 2026 The PerpUp Authors
#
# Usage: replay.sh [--local PATH]
#   --local PATH  use a trusted, clean percolator-lean checkout at the pinned
#                 revision, with .lake/packages/lean-svm present. Git network
#                 access is disabled; build output goes to its .lake cache.
set -euo pipefail
umask 077

readonly LEAN_VERSION=4.36.0
readonly UP_URL=https://github.com/aeyakovenko/percolator-lean.git
readonly UP_REV=54c7ebe641d4ea6b3f3f0e343fb0c023d74c83cd
readonly SVM_URL=https://github.com/aeyakovenko/lean-svm.git
readonly SVM_REV=e7a6bbd86d6be449ee9e404d8f8128a804ef06ad

die() { printf 'FAIL: %s\n' "$*" >&2; exit 1; }
step() { printf '==> %s\n' "$*"; }

local_path=
case $# in
  0) ;;
  2) [ "$1" = --local ] && [ -n "$2" ] || die "usage: replay.sh [--local PATH]"
     local_path=$2 ;;
  *) die "usage: replay.sh [--local PATH]" ;;
esac

for tool in git lean lake leanchecker; do
  command -v "$tool" >/dev/null 2>&1 || die "$tool not found on PATH"
done

# Isolate the run from ambient Lean, Git and locale settings.
unset CDPATH LEAN_PATH LEAN_SRC_PATH LEAN_SYSROOT LAKE_OVERRIDE_LEAN
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
export LC_ALL=C ELAN_TOOLCHAIN="leanprover/lean4:v$LEAN_VERSION"
export GIT_CONFIG_NOSYSTEM=1 GIT_CONFIG_GLOBAL=/dev/null
export GIT_TERMINAL_PROMPT=0 GIT_OPTIONAL_LOCKS=0
if [ -n "$local_path" ]; then
  export GIT_ALLOW_PROTOCOL=none
else
  export GIT_ALLOW_PROTOCOL=https
fi

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)
if [ -n "$local_path" ]; then
  up=$(cd -- "$local_path" && pwd -P) || die "cannot open $local_path"
fi
cd -- "$root"

work=
cleanup() { [ -z "$work" ] || rm -rf -- "$work"; }
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM
work=$(mktemp -d "${TMPDIR:-/tmp}/perpup-r17.XXXXXX")
[ -n "$local_path" ] || up=$work/percolator-lean
svm=$up/.lake/packages/lean-svm
case "$work$up" in *:*) die "paths containing ':' cannot be used in LEAN_PATH" ;; esac

run() { # label command...
  local label=$1
  shift
  step "$label"
  if ! "$@" >"$work/log" 2>&1; then
    tail -n 60 "$work/log" >&2
    die "$label"
  fi
}

fetch_pin() { # dir url rev
  git init -q "$1" &&
    git -C "$1" remote add origin "$2" &&
    git -C "$1" fetch -q --depth 1 --no-tags origin "$3" &&
    git -C "$1" checkout -q --detach "$3"
}

verify_pin() { # dir rev
  local head prefix changes
  head=$(git -C "$1" rev-parse --verify HEAD) || die "not a git checkout: $1"
  prefix=$(git -C "$1" rev-parse --show-prefix) || die "not a git checkout: $1"
  [ -z "$prefix" ] || die "not a checkout root: $1"
  [ "$head" = "$2" ] || die "$1 is at $head, expected $2"
  if [ -z "$local_path" ] && git -C "$1" symbolic-ref -q HEAD >/dev/null; then
    die "HEAD is not detached: $1"
  fi
  changes=$(git -C "$1" status --porcelain --untracked-files=all) ||
    die "git status failed: $1"
  [ -z "$changes" ] || die "checkout is not clean: $1"
}

verify_pins() {
  verify_pin "$up" "$UP_REV"
  verify_pin "$svm" "$SVM_REV"
}

version=$(lean --version) || die "lean --version failed"
case $version in
  "Lean (version $LEAN_VERSION,"*) step "$version" ;;
  *) die "Lean $LEAN_VERSION required, found: $version" ;;
esac

if [ -z "$local_path" ]; then
  run "fetch percolator-lean $UP_REV" fetch_pin "$up" "$UP_URL" "$UP_REV"
  run "fetch lean-svm $SVM_REV" fetch_pin "$svm" "$SVM_URL" "$SVM_REV"
fi
step "verify source pins"
verify_pins
if [ -n "$local_path" ]; then
  # Lake deletes and re-clones a package whose origin differs from the manifest.
  origin=$(git -C "$svm" remote get-url origin) || die "lean-svm has no origin remote"
  grep -Fq "\"url\": \"$origin\"" "$up/lake-manifest.json" ||
    die "lean-svm origin does not match lake-manifest.json; Lake would replace it"
fi

sed -nE 's/^import ((Percolator|LeanSVM)\..*)/\1/p' \
  interface/PerpUpG0004/*.lean interface/*.lean | sort -u >"$work/imports"
[ -s "$work/imports" ] || die "no upstream imports found"
imports=()
while read -r name; do imports+=("$name"); done <"$work/imports"

build_upstream() { (cd -- "$up" && lake build "${imports[@]}"); }
run "build ${#imports[@]} upstream modules (may take a while)" build_upstream
step "re-verify source pins"
verify_pins

mkdir -p "$work/out/PerpUpG0004"
export LEAN_PATH="$work/out:$up/.lake/build/lib/lean:$svm/.lake/build/lib/lean"
for module in Meta Core Bytes EmitTables CoreProofs OracleAdapter Token OracleAdapterProofs; do
  run "compile PerpUpG0004.$module" lean -DwarningAsError=true -R interface \
    -o "$work/out/PerpUpG0004/$module.olean" "interface/PerpUpG0004/$module.lean"
done
run "kernel re-check with leanchecker (1/2): PerpUpG0004.CoreProofs" \
  env LEAN_NUM_THREADS=1 leanchecker -v PerpUpG0004.CoreProofs
run "kernel re-check with leanchecker (2/2): PerpUpG0004.OracleAdapterProofs" \
  env LEAN_NUM_THREADS=1 leanchecker -v PerpUpG0004.OracleAdapterProofs

step "check claims against declared theorems"
count() { grep -Ec "$1" claims.txt || true; }
suffix="\\.(Data|Accounts)\\.[A-Za-z0-9_.']+\$"
[ "$(count '^')" = 40 ] || die "claims.txt must have exactly 40 lines"
[ "$(count "^PerpUpG0004\\.Core$suffix")" = 33 ] || die "expected 33 Core claims"
[ "$(count "^PerpUpG0004\\.OracleAdapter$suffix")" = 7 ] ||
  die "expected 7 OracleAdapter claims"
sort claims.txt >"$work/claims"
[ -z "$(uniq -d "$work/claims")" ] || die "duplicate names in claims.txt"
awk '
  FNR == 1 { ns = "" }
  /^namespace[ \t]/ { ns = $2 }
  /^end[ \t]/ && $2 == ns { ns = "" }
  /^theorem[ \t]/ { name = $2; sub(/[({:[].*/, "", name); print ns "." name }
' interface/PerpUpG0004/CoreProofs.lean interface/PerpUpG0004/OracleAdapterProofs.lean |
  sort >"$work/declared"
if ! cmp -s "$work/claims" "$work/declared"; then
  diff "$work/claims" "$work/declared" >&2 || true
  die "claims.txt differs from the declared theorems"
fi

step "check axioms of all 40 theorems"
{
  printf 'import PerpUpG0004.CoreProofs\nimport PerpUpG0004.OracleAdapterProofs\n'
  sed 's/^/#print axioms /' claims.txt
} >"$work/axioms.lean"
if ! lean --stdin <"$work/axioms.lean" >"$work/axioms" 2>&1; then
  tail -n 60 "$work/axioms" >&2
  die "axiom query failed"
fi
awk -v q="'" '
  NR == FNR { want[++n] = $0; next }
  {
    prefix = q want[++m] q " "
    rest = substr($0, length(prefix) + 1)
    if (index($0, prefix) != 1 ||
        (rest != "does not depend on any axioms" &&
         rest != "depends on axioms: [propext]" &&
         rest != "depends on axioms: [propext, Classical.choice, Quot.sound]")) {
      print "unexpected: " $0
      bad = 1
    }
  }
  END { exit !(n == 40 && m == n && !bad) }
' claims.txt "$work/axioms" >&2 || die "unexpected axiom report"

export PERPUP_KEYS="$PWD/fixtures/keys.json" PERPUP_ACCOUNTS="$PWD/fixtures/accounts.json"
check_fixture() { # program fixture
  step "reproduce fixtures/$2 with $1.lean"
  if ! lean -R interface "interface/$1.lean" >"$work/$2"; then
    tail -n 60 "$work/$2" >&2
    die "$1.lean failed"
  fi
  cmp "$work/$2" "fixtures/$2" || die "fixtures/$2 is not byte-identical"
}
check_fixture Emit lean.json
check_fixture Decode decoded.json

printf 'PASS: 33+7 theorems checked (33 Core, 7 OracleAdapter); axioms within propext, Classical.choice, Quot.sound\n'
printf 'PASS: fixtures/lean.json and fixtures/decoded.json are byte-identical\n'
