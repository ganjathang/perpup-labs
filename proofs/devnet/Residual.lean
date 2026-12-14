import Solution

namespace Residual
open Bounty

/-- Characterize the entire rounding interval, including zero receipt shares. -/
theorem zero_queue (reserved shares supply : Nat) (positive : 0 < supply) :
    queued reserved shares supply = 0 ↔ reserved * shares < supply := by
  unfold queued
  split
  · subst reserved
    simp [positive]
  · rw [← Nat.lt_one_iff, Nat.div_lt_iff_lt_mul positive, Nat.one_mul]

/-- Every successful step consumes its revision, including a partial release. -/
theorem stale_retry (a b : Order) (p u : Pool) (signer owner rev n : Nat)
    (request : Bool) (success : step a p signer owner rev n request = some (b,u))
    (amount : Nat) (action : Bool) :
    step b u signer owner rev amount action = none := by
  have next := (Solution.target (fun _ => a) p signer owner rev n request b u success).2.2.1
  have stale : rev ≠ b.revision := by omega
  simp [step, stale]

/-- LiteSVM roundedRelease. The other seven queued vault shares are unaffected. -/
theorem residual :
    step ⟨975,25,3⟩ ⟨525,25,2500,1667,16,23⟩ 0 0 3 24 false =
    some (⟨999,1,4⟩,⟨501,1,2500,1667,0,7⟩) := by decide

theorem last_atom :
    step ⟨999,1,4⟩ ⟨501,1,2500,1667,0,7⟩ 0 0 4 1 false =
    some (⟨1000,0,5⟩,⟨500,0,2500,1667,0,7⟩) := by decide

/-- The two independent branches in the historical replay burn the same receipt
    shares. The remaining LP atom on the partial branch buys zero shares. -/
theorem historical_rounding :
    queued 25000000 62523999 2087109197370 = 748 ∧
    queued 24999999 62523999 2087109197370 = 748 ∧
    queued 1 (62523999 - 748) (2087109197370 - 24999999) = 0 ∧
    748 * (61953432 + 1000000) / 62524999 = 753 := by decide

#print axioms Residual.historical_rounding
#print axioms Residual.zero_queue
#print axioms Residual.stale_retry
#print axioms Residual.residual
#print axioms Residual.last_atom
end Residual

namespace OrderBoundary
open Bounty

def shareBurn (first second : Nat) :=
  queued second (62523999 - queued first 62523999 2087109197370)
    (2087109197370 - first)

theorem order_matters :
    queued 25035697 62523999 2087109197370 = 749 ∧
    shareBurn 25000000 25035697 = 750 ∧
    queued 25000000 62523999 2087109197370 = 748 ∧
    shareBurn 25035697 25000000 = 748 ∧
    749 * 62943772 / 62524999 = 754 ∧
    750 * (62943772 - 753) / (62524999 - 748) = 755 := by decide

#print axioms OrderBoundary.order_matters
end OrderBoundary
