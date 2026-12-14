import Init

namespace Bounty

abbrev Step := Nat → Option Nat
def run (trade lot vault finish : Step) (locked : Bool) (start : Nat) : Nat :=
  let path := do
    let a ← trade start
    let b ← if locked then lot a else some a
    let c ← vault b
    finish c
  path.getD start

def Target : Prop := ∀ trade lot vault finish locked start,
  let stop := run trade lot vault finish locked start
  stop = start ∨ ∃ a b c, trade start = some a ∧
    (if locked then lot a = some b else a = b) ∧
    vault b = some c ∧ finish c = some stop

end Bounty
