import Init

namespace Bounty

def queue (lp shares supply : Nat) := lp * shares / supply

def Target : Prop := ∀ lp shares supply, 0 < supply →
  (queue lp shares supply = 0 ↔ lp * shares < supply) ∧
  (0 < lp → queue lp shares supply = 0 → shares < supply)

end Bounty
