import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro price mark
  simp only [allowed,decide_eq_true_eq]
  omega
