import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro lp shares supply pos
  have zero : queue lp shares supply = 0 ↔ lp * shares < supply := by
    unfold queue
    rw [← Nat.lt_one_iff, Nat.div_lt_iff_lt_mul pos, Nat.one_mul]
  refine ⟨zero, ?_⟩
  intro p h
  exact Nat.lt_of_le_of_lt (by simpa using Nat.mul_le_mul_right shares p) (zero.mp h)
