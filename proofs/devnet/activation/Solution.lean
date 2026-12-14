import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro trade lot vault finish locked start
  dsimp only [run]
  cases t : trade start with
  | none => exact Or.inl rfl
  | some a =>
    cases l : (if locked then lot a else some a) with
    | none => cases locked <;> simp_all
    | some b =>
      have branch : (if locked then lot a = some b else a = b) := by
        cases locked <;> simpa using l
      cases v : vault b with
      | none => cases locked <;> simp_all
      | some c =>
        cases f : finish c with
        | none => cases locked <;> simp_all
        | some z =>
          refine Or.inr ⟨a,b,c,rfl,branch,v,?_⟩
          cases locked <;> simp_all
