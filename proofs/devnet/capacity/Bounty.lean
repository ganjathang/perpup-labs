import Init

namespace Bounty

def cap (oi raw leg : Nat) := min (leg * oi / raw) oi
def reduction (oi raw leg qty : Nat) :=
  let rounded := max 1 ((qty * raw + oi - 1) / oi)
  let proportional := if oi = 0 then leg else if oi = raw then min qty leg else min rounded leg
  if qty = cap oi raw leg then leg else proportional
def reduce (oi raw leg qty : Nat) : Option Nat :=
  let red := reduction oi raw leg qty
  if 0 < leg ∧ 0 < raw ∧ qty ≤ cap oi raw leg ∧ 0 < red ∧ red ≤ leg ∧ red ≤ raw then
    some red
  else none

def Target : Prop := ∀ oi raw leg qty red,
  reduce oi raw leg qty = some red →
  qty ≤ oi ∧ qty ≤ leg * oi / raw ∧ 0 < red ∧ red ≤ raw ∧
  leg - red + red = leg ∧ (qty = cap oi raw leg → red = leg)

end Bounty
