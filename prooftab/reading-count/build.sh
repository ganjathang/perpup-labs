#!/usr/bin/env bash
# Usage: build.sh <perpup-protocol checkout> <built percolator-lean> <built lean-svm> <work folder>
# Exports the sources at the counted commit and compiles, as the proof check scripts do, the three environments
# that hold the theorems (curve, wrapper, trader). Needs the pinned Lean toolchain on PATH and Node 20 or later.
# percolator-lean must have the modules TraderFacts imports built (lake build of those modules).
set -euo pipefail
commit=39b7c3de5049875e42bb155da5bb22c7060711b0
here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd -- "$1" && pwd)" pl="$(cd -- "$2" && pwd)" svm="$(cd -- "$3" && pwd)"
mkdir -p "$4"
work="$(cd -- "$4" && pwd)"
[[ "$(git -C "$pl" rev-parse HEAD)" == 6655750bab025f10365ccdbc0953364709e09d12 ]] || { echo "percolator-lean is not at the pin" >&2; exit 1; }
[[ "$(git -C "$svm" rev-parse HEAD)" == 82b05a6123e7655fecdeae77a544747364f3cfad ]] || { echo "lean-svm is not at the pin" >&2; exit 1; }
rm -rf -- "$work/src" "$work/trees" && mkdir -p "$work/src" "$work/trees"
git -C "$repo" archive "$commit" protocol/generations/g0003/sources | tar -x -C "$work/src"
src="$work/src/protocol/generations/g0003/sources"
svmlib="$svm/.lake/build/lib/lean"
compile() { local m; for m in "$@"; do (cd "$tree" && lean --root=. -o "PerpUpG0003/$m.olean" "PerpUpG0003/$m.lean"); done; }

# curve
tree="$work/trees/curve" && mkdir -p "$tree/PerpUpG0003/Curve"
cp "$src"/curve/PerpUpG0003/Curve/*.lean "$tree/PerpUpG0003/Curve/"
node "$src/curve/generate.mjs" draft "$tree/PerpUpG0003/Curve"
cp "$src"/tools/proofs/{Steps,Payment,Orders}.lean "$src/curve/proofs/CurveHandlers.lean" "$tree/PerpUpG0003/"
(export LEAN_PATH="$svmlib:$tree"
 compile Curve/{Layout,Ids,Support,Token,Open,Trade,Reset,Sweep,Handover} Steps Payment Orders CurveHandlers)

# wrapper, with the freshness proof
tree="$work/trees/wrapper" && mkdir -p "$tree"/PerpUpG0003/{Feed,Verifier,Wrapper}
cp "$src/policy/PerpUpG0003/Policy.lean" "$tree/PerpUpG0003/"
cp "$src/feed/PerpUpG0003/Feed/Math.lean" "$tree/PerpUpG0003/Feed/"
cp "$src"/wrapper/PerpUpG0003/Wrapper/*.lean "$tree/PerpUpG0003/Wrapper/"
cp "$src"/verifier/PerpUpG0003/Verifier/{Layout,Support,Pool}.lean "$tree/PerpUpG0003/Verifier/"
node "$src/verifier/generate.mjs" draft "$tree/PerpUpG0003/Verifier"
node "$src/wrapper/generate.mjs" draft "$tree/PerpUpG0003/Wrapper"
(cd "$tree" && node "$src/wrapper/proofs/table.mjs" > PerpUpG0003/Wrapper/LpTable.lean)
cp "$src"/tools/proofs/{Steps,Payment,Orders,Timeless}.lean "$src"/wrapper/proofs/*.lean "$tree/PerpUpG0003/"
(export LEAN_PATH="$svmlib:$tree"
 compile Policy Feed/Math Wrapper/{Layout,Ids,Support,Create,Calls,LpLayout,LpMath,LpRules,LpSupport,LpRecords,LpCalls,LpMarket,LpFees,LpCollect,LpExecute,LpSettle,LpRequest,LpTable,Graduate} \
   Verifier/{Layout,Ids,Support,Pool} Steps Payment Orders Timeless LpModel \
   LpHandlers LpLots LpReturn LpPool LpFees LpExits LpDistinct LpGraduate LpRunning LpOwner LpDeposit LpCreate LpRequests \
   LpRedeemRequest LpRedeemLot LpSettleLocked LpDrawn LpCancel LpRecreate LpProvenance LpCohort LpClosure LpStart LpReach LpFreshness)

# trader
tree="$work/trees/trader" && mkdir -p "$tree/PerpUpG0003"
cp "$src/policy/PerpUpG0003/Policy.lean" "$src/policy/proofs/trader/TraderFacts.lean" "$tree/PerpUpG0003/"
(export LEAN_PATH="$pl/.lake/build/lib/lean:$svmlib:$tree"
 compile Policy TraderFacts)
echo "built: $work/trees"
