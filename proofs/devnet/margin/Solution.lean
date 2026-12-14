import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro equity paid initialMargin
  simp only [permits,decide_eq_true_eq]
  omega
