import Init

namespace Bounty

def permits (equity paid initialMargin : Nat) :=
  decide (paid ≤ equity ∧ initialMargin ≤ (equity - paid) / 5)

def Target : Prop := ∀ equity paid initialMargin,
  permits equity paid initialMargin = true ↔ paid + 5 * initialMargin ≤ equity

end Bounty
