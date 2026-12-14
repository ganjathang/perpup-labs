import Init

namespace Bounty

def redeem (lp held supply nav total minimum wallet pool capital : Nat) (market : Bool) :
    Option (Nat × Nat × Nat × Nat) :=
  let burned := lp * held / supply
  let paid := burned * nav / total
  if 0 < supply ∧ 0 < total ∧ 0 < lp ∧ lp ≤ supply ∧
      0 < burned ∧ burned ≤ held ∧ held ≤ total ∧
      minimum ≤ paid ∧ paid ≤ pool ∧ paid ≤ capital ∧
      (0 < paid ∨ (nav = 0 ∧ market = false)) then
    some (held - burned, wallet + paid, pool - paid, capital - paid)
  else none

def Target : Prop := ∀ lp held supply nav total minimum wallet pool capital market h w d c,
  redeem lp held supply nav total minimum wallet pool capital market = some (h,w,d,c) →
  let burn := lp * held / supply
  let paid := burn * nav / total
  h + burn = held ∧ 0 < burn ∧ w = wallet + paid ∧ minimum ≤ paid ∧
  d + paid = pool ∧ c + paid = capital ∧ w + d = wallet + pool ∧
  (w = wallet → minimum = 0 ∧ nav = 0 ∧ market = false) ∧
  (0 < paid → wallet < w ∧ d < pool)

end Bounty
