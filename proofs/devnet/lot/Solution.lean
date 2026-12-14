import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro purchase now p a phase left due paid h
  simp only [release] at h
  split at h
  · next valid =>
      cases h
      unfold bonus
      refine ⟨valid.2.2, by omega, rfl, ?_, ?_, ?_⟩
      · intro inactive
        simp [inactive]
      · intro active
        simp only [active,ite_true]
        omega
      · intro second _
        omega
  · contradiction
