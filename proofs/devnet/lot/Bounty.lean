import Init

namespace Bounty

def bonus (p : Nat) := p / 20
def release (purchase now principal amount : Nat) (graduated : Option Nat) :
    Option (Nat × Nat × Nat) :=
  let left := principal - amount
  let change := bonus principal - bonus left
  if 0 < amount ∧ amount ≤ principal ∧ graduated.getD purchase + 604800 ≤ now then
    some (left, bonus left, if graduated.isSome then amount + change else amount)
  else none

def Target : Prop := ∀ purchase now p a phase left due paid,
  release purchase now p a phase = some (left, due, paid) →
  phase.getD purchase + 604800 ≤ now ∧ left + a = p ∧ due = bonus left ∧
  (phase = none → paid = a) ∧ (phase.isSome → paid + due = a + bonus p) ∧
  ∀ second, second ≤ left →
    (bonus p - due) + (due - bonus (left - second)) = bonus p - bonus (left - second)

end Bounty
