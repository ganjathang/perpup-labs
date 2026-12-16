import Bounty

open Bounty

private theorem account {s d i p f c} (h : Balanced s) (r : Run s d i p f c) :
    Balanced d ∧ d.cash + p + c = s.cash + i ∧ d.capital + p + f = s.capital + i ∧
    d.fees + c = s.fees + f ∧ d.insurance = s.insurance ∧
    d.residual = s.residual ∧ d.buffer = s.buffer ∧
    p + c ≤ s.capital + s.fees + i ∧ c ≤ s.fees + f := by
  unfold Balanced at *
  induction r with
  | start => simp [h]
  | deposit v _ ih => dsimp; omega
  | payment v _ bound ih => dsimp; omega
  | tradeFee fee _ bound ih => dsimp [treasury]; omega
  | collect v _ bound ih => dsimp; omega

theorem Solution.target : Bounty.Target := by
  have init : Balanced initial := by unfold Balanced; decide
  refine ⟨fun _ _ _ _ _ _ => account, ?_, ⟨init, ?_⟩, ?_⟩
  · intro fee
    unfold treasury
    omega
  · exact Run.collect 24 (Run.payment 78 (Run.tradeFee 95
      (Run.deposit 2 Run.start) (by decide)) (by decide)) (by decide)
  · intro d path
    have h := (account init path).2.2.1
    simp [initial] at h
