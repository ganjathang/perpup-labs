import Bounty
import WalletReservations

open Bounty

namespace Bridge

def project (a : Order) (burned : Nat) : WalletReservations.Account :=
  ⟨a.free, a.pending, burned⟩

theorem request_refines (a b : Order) (p u : Pool) (s o r n burned : Nat)
    (h : step a p s o r n true = some (b,u)) :
    WalletReservations.transition (project a burned) (.request n) = some (project b burned) := by
  simp only [step, ite_true] at h
  split at h
  · next valid =>
      obtain ⟨_, _, _, pos, _, _, _, zero, enough⟩ := valid
      split at h
      · cases h
        simp [WalletReservations.transition, project, pos, zero, enough]
      · contradiction
  · contradiction

theorem cancel_refines (a b : Order) (p u : Pool) (s o r burned : Nat)
    (h : step a p s o r a.pending false = some (b,u)) :
    WalletReservations.transition (project a burned) .cancel = some (project b burned) := by
  simp only [step, Bool.false_eq_true, ite_false] at h
  split at h
  · next valid =>
      obtain ⟨_, _, _, pos, _⟩ := valid
      split at h
      · cases h
        simp [WalletReservations.transition, project, pos]
      · contradiction
  · contradiction

-- Conditional projection of the two instructions in withdrawal-settle.
-- Assume successful atomic redemption burns exactly the released units.
theorem settle_refines (a b : Order) (p u : Pool) (s o r n burned : Nat)
    (h : step a p s o r n false = some (b,u)) :
    WalletReservations.transition (project a burned) (.settle n) =
      some ⟨b.free - n, b.pending, burned + n⟩ := by
  simp only [step, Bool.false_eq_true, ite_false] at h
  split at h
  · next valid =>
      obtain ⟨_, _, _, pos, _, _, _, enough, _⟩ := valid
      split at h
      · cases h
        simp [WalletReservations.transition, project, pos, enough]
      · contradiction
  · contradiction

-- A partial cancellation is neither a burn nor a full cancellation.
example : WalletReservations.transition ⟨960,40,0⟩ (.settle 15) ≠ some ⟨975,25,0⟩ := by decide
example : WalletReservations.transition ⟨960,40,0⟩ .cancel ≠ some ⟨975,25,0⟩ := by decide

end Bridge
