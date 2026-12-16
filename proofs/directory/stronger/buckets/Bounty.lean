import Init

namespace Bounty

structure Dex where
  cash : Nat
  capital : Nat
  insurance : Nat
  residual : Nat
  fees : Nat
  buffer : Nat

def Balanced (d : Dex) : Prop :=
  d.cash = d.capital + d.insurance + d.residual + d.fees + d.buffer

def treasury (fee : Nat) := fee - fee * 7500 / 10000

-- Indices accumulate actual deposits, principal paid, net fees accrued and
-- fees collected. No new claim on capital is created for the LP share.
inductive Run (s : Dex) : Dex → Nat → Nat → Nat → Nat → Prop
  | start : Run s s 0 0 0 0
  | deposit {d deposits paid earned drawn} (v : Nat) :
    Run s d deposits paid earned drawn →
    Run s {d with cash := d.cash + v, capital := d.capital + v}
      (deposits + v) paid earned drawn
  | payment {d deposits paid earned drawn} (v : Nat) :
    Run s d deposits paid earned drawn → v ≤ d.capital →
    Run s {d with cash := d.cash - v, capital := d.capital - v}
      deposits (paid + v) earned drawn
  | tradeFee {d deposits paid earned drawn} (fee : Nat) :
    Run s d deposits paid earned drawn → fee ≤ d.capital →
    Run s {d with capital := d.capital - treasury fee, fees := d.fees + treasury fee}
      deposits paid (earned + treasury fee) drawn
  | collect {d deposits paid earned drawn} (v : Nat) :
    Run s d deposits paid earned drawn → v ≤ d.fees →
    Run s {d with cash := d.cash - v, fees := d.fees - v}
      deposits paid earned (drawn + v)

def initial : Dex := ⟨110,100,2,3,0,5⟩
def finalState : Dex := ⟨10,0,2,3,0,5⟩

def Target : Prop :=
  (∀ s d i p f c, Balanced s → Run s d i p f c →
    Balanced d ∧ d.cash + p + c = s.cash + i ∧ d.capital + p + f = s.capital + i ∧
    d.fees + c = s.fees + f ∧ d.insurance = s.insurance ∧
    d.residual = s.residual ∧ d.buffer = s.buffer ∧
    p + c ≤ s.capital + s.fees + i ∧ c ≤ s.fees + f) ∧
  (∀ fee, fee * 7500 / 10000 + treasury fee = fee ∧
    4 * treasury fee ≥ fee ∧ 4 * treasury fee < fee + 4) ∧
  (Balanced initial ∧ Run initial finalState 2 78 24 24) ∧
  (∀ d, ¬ Run initial d 2 79 24 24)

end Bounty
