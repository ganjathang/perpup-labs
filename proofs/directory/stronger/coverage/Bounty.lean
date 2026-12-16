import Init

namespace Bounty

structure Binding where
  program : Nat
  launch : Nat
  vault : Nat
  receipt : Nat
  portfolio : Nat
  pool : Nat
  lpMint : Nat
  quoteMint : Nat
  deriving DecidableEq

structure Wallet where
  owner : Nat
  burn : Nat
  dest : Nat
  lp : Nat
  cash : Nat
  deriving DecidableEq

structure Ledger where
  route : Binding
  a : Wallet
  b : Wallet
  locked : Nat
  pending : Nat
  supply : Nat
  held : Nat
  total : Nat
  capital : Nat
  pool : Nat
  fees : Nat
  realized : Nat
  deriving DecidableEq

-- The two LP buckets are disjoint from transferable balances. Fees and realized
-- credits are fixed external debts outside LP capital in this model.
def Covered (s : Ledger) : Prop :=
  s.supply = s.a.lp + s.b.lp + s.locked + s.pending ∧
  s.total = s.held + 1000 ∧ s.capital + s.fees + s.realized ≤ s.pool ∧
  s.a.owner ≠ s.b.owner ∧ s.a.burn ≠ s.b.burn ∧ s.a.dest ≠ s.b.dest

structure Order where
  route : Binding
  signer : Option Nat
  burn : Nat
  dest : Nat
  qty : Nat
  minimum : Nat
  deriving DecidableEq

def units (s : Ledger) (q : Nat) := q * s.held / s.supply
def pay (s : Ledger) (q : Nat) := units s q * s.capital / s.total

-- Select the authorized holder as a. swap permits arbitrary interleavings.
def swap (s : Ledger) := {s with a := s.b, b := s.a}

def settle (s : Ledger) (o : Order) : Option Ledger :=
  if o.route = s.route ∧ o.signer = some s.a.owner ∧ o.burn = s.a.burn ∧
     o.dest = s.a.dest ∧ 0 < o.qty ∧ o.qty ≤ s.a.lp ∧ 0 < units s o.qty ∧
     o.minimum ≤ pay s o.qty ∧ (0 < pay s o.qty ∨ s.capital = 0) then
    some {s with
      a := {s.a with lp := s.a.lp - o.qty, cash := s.a.cash + pay s o.qty}
      supply := s.supply - o.qty
      held := s.held - units s o.qty
      total := s.total - units s o.qty
      capital := s.capital - pay s o.qty
      pool := s.pool - pay s o.qty}
  else none

inductive Path : Ledger → Ledger → Nat → Prop
  | start (s) : Path s s 0
  | change {s t paid} : Path s t paid → Path s (swap t) paid
  | exit {s t u paid o} : Path s t paid → settle t o = some u →
      Path s u (paid + pay t o.qty)

def route : Binding := ⟨1,2,3,4,5,6,7,8⟩
def start : Ledger :=
  ⟨route, ⟨9,10,11,60000000000,17⟩, ⟨12,13,14,40000000000,29⟩,
   0,0,100000000000,499999000,500000000,510000001,510000001,0,0⟩
def order : Order := ⟨route,some 9,10,11,12345678901,62962836⟩

def Target : Prop :=
  (∀ s t paid, Covered s → Path s t paid →
    Covered t ∧ t.pool + paid = s.pool ∧ t.capital + paid = s.capital ∧
    t.a.cash + t.b.cash = s.a.cash + s.b.cash + paid ∧ t.route = s.route ∧ paid ≤ s.capital ∧
    t.fees = s.fees ∧ t.realized = s.realized ∧
    t.pending = s.pending ∧ t.locked = s.locked) ∧
  (Covered start ∧ ∃ t, Path start t 62962836 ∧ t.pool = 447037165)

end Bounty
