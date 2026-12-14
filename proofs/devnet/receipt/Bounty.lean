import Init

namespace Bounty

structure Claim where
  launch : Nat
  owner : Nat
  revision : Nat
  pending : Nat
  deriving BEq

def edit (c : Claim) (launch owner revision amount : Nat) (request : Bool) : Option Claim :=
  if launch = c.launch ∧ owner = c.owner ∧ revision = c.revision ∧
    revision < 18446744073709551615 ∧ 0 < amount ∧ amount < 18446744073709551616 ∧
    (if request then c.pending = 0 else amount ≤ c.pending) then
    some { c with revision := revision + 1,
                  pending := if request then amount else c.pending - amount }
  else none

def Target : Prop := ∀ c l w r a request d, edit c l w r a request = some d →
  l = c.launch ∧ w = c.owner ∧ d.launch = c.launch ∧ d.owner = c.owner ∧
  r = c.revision ∧ d.revision = r + 1 ∧ d.revision < 18446744073709551616 ∧
  (if request then c.pending = 0 ∧ d.pending = a else d.pending + a = c.pending) ∧
  ∀ n kind, edit d l w r n kind = none

end Bounty
