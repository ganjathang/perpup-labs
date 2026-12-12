import Init

/- A model of the LP accounting projection of Launch 17/18 and Vault 9.
   Identity, well-formed account binding and atomic SPL/CPI execution are assumptions.
   Keys index distinct order records. A release returns LP tokens, never quote. -/
namespace Bounty

def limit : Nat := 18446744073709551615

structure Order where
  free : Nat
  pending : Nat
  revision : Nat
  deriving DecidableEq

structure Pool where
  custody : Nat
  reserved : Nat
  supply : Nat
  shares : Nat
  queued : Nat
  vault : Nat
  deriving DecidableEq

def fits (a : Order) (p : Pool) : Prop :=
  a.free ≤ limit ∧ a.pending ≤ limit ∧ a.revision ≤ limit ∧
  p.custody ≤ limit ∧ p.reserved ≤ p.supply ∧ p.supply ≤ limit ∧
  p.shares ≤ limit ∧ p.queued ≤ p.shares ∧ p.queued ≤ p.vault ∧ p.vault ≤ limit

instance (a : Order) (p : Pool) : Decidable (fits a p) := by unfold fits; infer_instance

def queued (r s t : Nat) := if r = 0 then 0 else r * s / t

def step (a : Order) (p : Pool) (signer owner rev n : Nat) (request : Bool) :
    Option (Order × Pool) :=
  if signer = owner ∧ rev = a.revision ∧ rev < limit ∧ 0 < n ∧ n ≤ limit ∧
      fits a p ∧ 0 < p.supply ∧
      (if request then a.pending = 0 ∧ n ≤ a.free
       else n ≤ a.pending ∧ n ≤ p.custody ∧ n ≤ p.reserved) then
    let b : Order := if request then ⟨a.free - n, n, rev + 1⟩
                     else ⟨a.free + n, a.pending - n, rev + 1⟩
    let c := if request then p.custody + n else p.custody - n
    let r := if request then p.reserved + n else p.reserved - n
    let q := queued r p.shares p.supply
    let u : Pool := ⟨c, r, p.supply, p.shares, q, p.vault - p.queued + q⟩
    if fits b u then some (b,u) else none
  else none

def update (l : Nat → Order) (owner : Nat) (b : Order) (key : Nat) :=
  if key = owner then b else l key

def roundtrip (n : Nat) := (UInt64.ofNat n).toNat = n

def stored (a : Order) (p : Pool) :=
  roundtrip a.free ∧ roundtrip a.pending ∧ roundtrip a.revision ∧
  roundtrip p.custody ∧ roundtrip p.reserved ∧ roundtrip p.queued ∧ roundtrip p.vault

def Target : Prop := ∀ (l : Nat → Order) (p : Pool) (signer owner rev n : Nat)
    (request : Bool) (b : Order) (u : Pool),
  step (l owner) p signer owner rev n request = some (b,u) →
  signer = owner ∧ rev = (l owner).revision ∧ b.revision = rev + 1 ∧ fits b u ∧ stored b u ∧
  (∀ k, k ≠ owner → update l owner b k = l k) ∧
  b.free + b.pending = (l owner).free + (l owner).pending ∧
  u.custody + b.free = p.custody + (l owner).free ∧
  u.reserved + (l owner).pending = p.reserved + b.pending ∧
  u.queued = queued u.reserved p.shares p.supply ∧
  u.vault - u.queued = p.vault - p.queued ∧
  (request = false → b.free = (l owner).free + n ∧
    b.pending = (l owner).pending - n ∧
    (b.pending = 0 ↔ n = (l owner).pending))

end Bounty
