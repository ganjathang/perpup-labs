import Init

namespace Bounty

def allowed (price mark : Nat) : Bool :=
  let d := mark * 75 / 10000
  decide (0 < mark ∧ 0 < price ∧ max price mark - min price mark ≤ d)

def Target : Prop := ∀ price mark, allowed price mark = true ↔
  0 < mark ∧ 0 < price ∧ mark * 9925 ≤ price * 10000 ∧ price * 10000 ≤ mark * 10075

end Bounty
