import Init

namespace Bounty

def gross (amount supply reserve quote shares : Nat) :=
  if amount = supply then reserve else amount * quote / (shares + amount)
def fee (g : Nat) := min ((95 * g + 9999) / 10000) (g - 1)

def sell (a supply reserve quote shares minimum : Nat) : Option (Nat × Nat × Nat) :=
  let g := gross a supply reserve quote shares
  if 0 < a ∧ a ≤ supply ∧ 0 < g ∧ g ≤ reserve ∧ minimum ≤ g - fee g then
    some (supply - a, g - fee g, fee g)
  else none

def Target : Prop := ∀ a supply reserve quote shares minimum left net f,
  sell a supply reserve quote shares minimum = some (left,net,f) →
  left + a = supply ∧ minimum ≤ net ∧ 0 < net ∧
  net + f = gross a supply reserve quote shares ∧ f = fee (net + f) ∧
  reserve - (net + f) + net + f = reserve ∧
  (a = supply → net + f = reserve) ∧
  sell a supply reserve quote shares (net + 1) = none

end Bounty
