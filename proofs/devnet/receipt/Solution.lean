import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro c l w r a request d h
  cases request <;> simp only [edit, Bool.false_eq_true, ite_false, ite_true] at h ⊢
  all_goals
    split at h
    · next valid =>
        cases h
        refine ⟨valid.1,valid.2.1,rfl,rfl,valid.2.2.1,rfl,by dsimp only <;> omega,?_,?_⟩
        · simp <;> omega
        · intro n kind
          simp
    · contradiction
