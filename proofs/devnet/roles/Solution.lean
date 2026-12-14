import Bounty

open Bounty

theorem Solution.target : Bounty.Target := by
  intro r market received transport
  subst received
  cases market <;> constructor
  all_goals first | rfl | (intro distinct <;> simp [forward,wire,distinct])
