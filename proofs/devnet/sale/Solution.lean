import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro a s r q v m left net f h
  simp only [sell] at h
  split at h
  · next valid =>
      cases h
      generalize hg : gross a s r q v = g at *
      have small : fee g ≤ g - 1 := Nat.min_le_right _ _
      have sum : g - fee g + fee g = g := by omega
      refine ⟨by omega, by omega, by omega, sum, by rw [sum], by omega, ?_, ?_⟩
      · intro full
        rw [sum, ← hg]
        simp [gross,full]
      · simp [sell,hg]
  · contradiction
