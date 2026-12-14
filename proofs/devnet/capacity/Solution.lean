import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro oi raw leg qty red h
  simp only [reduce] at h
  split at h
  · next valid =>
      cases h
      have limits := Nat.le_min.mp valid.2.2.1
      refine ⟨limits.2,limits.1,valid.2.2.2.1,valid.2.2.2.2.2,by omega,?_⟩
      intro full
      simp [reduction,full]
  · contradiction
