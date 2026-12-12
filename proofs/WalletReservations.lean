/- Abstract ledger of unlocked LP units for one graduated market.
   Authenticated signers, exact natural numbers and atomic execution are assumptions.
   No statement about bytecode, custody, payout amounts, timing or liveness. -/
namespace WalletReservations

structure Account where
  free : Nat
  pending : Nat
  burned : Nat
  deriving DecidableEq, Repr

def Account.total (a : Account) := a.free + a.pending + a.burned
abbrev Ledger := Nat → Account

inductive Action where
  | request (amount : Nat)
  | cancel
  | settle (amount : Nat)

def transition (a : Account) : Action → Option Account
  | .request n =>
      if 0 < n ∧ n ≤ a.free ∧ a.pending = 0 then
        some ⟨a.free - n, n, a.burned⟩
      else none
  | .cancel =>
      if 0 < a.pending then some ⟨a.free + a.pending, 0, a.burned⟩ else none
  | .settle n =>
      if 0 < n ∧ n ≤ a.pending then some ⟨a.free, a.pending - n, a.burned + n⟩ else none

def applyOrder (l : Ledger) (signer owner : Nat) (op : Action) : Option Ledger :=
  if signer = owner then
    (transition (l owner) op).map fun updated w => if w = owner then updated else l w
  else none

theorem authorization (l : Ledger) (s w : Nat) (op : Action) (h : s ≠ w) :
    applyOrder l s w op = none := by simp [applyOrder, h]

theorem isolation {l l' : Ledger} {s w other : Nat} {op : Action}
    (h : applyOrder l s w op = some l') (ne : other ≠ w) :
    l' other = l other := by
  unfold applyOrder at h
  split at h
  · cases e : transition (l w) op <;> simp [e] at h
    subst l'
    simp [ne]
  · contradiction

theorem conservation {a b : Account} {op : Action}
    (h : transition a op = some b) : b.total = a.total := by
  cases op <;> simp only [transition] at h <;> split at h <;> simp at h
  all_goals subst b; simp [Account.total] <;> omega

theorem cancel_restores (a : Account) (h : 0 < a.pending) :
    transition a .cancel = some ⟨a.free + a.pending, 0, a.burned⟩ := by
  simp [transition, h]

theorem partial_settlement (a : Account) (n : Nat) (h : 0 < n) (k : n < a.pending) :
    transition a (.settle n) = some ⟨a.free, a.pending - n, a.burned + n⟩ ∧
    0 < a.pending - n := by
  simp [transition, h, Nat.le_of_lt k, Nat.sub_pos_of_lt k]

example : transition ⟨1000,0,0⟩ (.request 25) = some ⟨975,25,0⟩ := by decide
example : transition ⟨960,40,0⟩ (.settle 41) = none := by decide
example : transition ⟨960,40,0⟩ (.request 1) = none := by decide
example : transition ⟨960,40,0⟩ (.settle 15) = some ⟨960,25,15⟩ := by decide
example : transition ⟨960,25,15⟩ .cancel = some ⟨985,0,15⟩ := by decide

#print axioms authorization
#print axioms isolation
#print axioms conservation
#print axioms cancel_restores
#print axioms partial_settlement
end WalletReservations
