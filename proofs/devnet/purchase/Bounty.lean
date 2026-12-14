import Init

namespace Bounty

def spend (budget remaining : Nat) := min (budget * 10000 / 10095) remaining
def fee (s : Nat) := (s * 95 + 9999) / 10000

def buy (budget remaining quote shares minimum : Nat) : Option (Nat × Nat × Nat) :=
  let s := spend budget remaining
  let out := s * shares / (quote + s)
  if 0 < s ∧ 0 < out ∧ out < shares ∧ minimum ≤ out then some (s, fee s, out)
  else none

def Target : Prop := ∀ budget remaining quote shares minimum s f out,
  buy budget remaining quote shares minimum = some (s, f, out) →
  s ≤ remaining ∧ s + f ≤ budget ∧ (budget - (s + f)) + s + f = budget ∧
  f = fee s ∧ out = s * shares / (quote + s) ∧ minimum ≤ out ∧
  buy budget remaining quote shares (out + 1) = none ∧
  (remaining = 1 → s = 1 ∧ f = 1 ∧
    (quote = 9999999999 → 1900000000000 ≤ shares → 190 ≤ out))

end Bounty
