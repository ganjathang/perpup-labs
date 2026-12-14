import Bounty

open Bounty

theorem Solution.budget (b r : Nat) : spend b r + fee (spend b r) ≤ b := by
  unfold spend fee
  omega

theorem Solution.target : Bounty.Target := by
  intro b r q v m s f out h
  simp only [buy] at h
  split at h
  · next valid =>
      cases h
      have low := Nat.min_le_right (b * 10000 / 10095) r
      change spend b r ≤ r at low
      have bound := Solution.budget b r
      refine ⟨low, bound, by omega, rfl, rfl, valid.2.2.2, ?_, ?_⟩
      · simp [buy]
      · intro one
        have exactSpend : spend b r = 1 := by omega
        rw [exactSpend]
        refine ⟨rfl, by decide, ?_⟩
        intro eq plenty
        rw [eq, Nat.one_mul]
        omega
  · contradiction
