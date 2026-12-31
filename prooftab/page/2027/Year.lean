/- PerpUp · A year in primes. Lean 4.36.0, core only.
   Trial division checks every d from 2 while d*d ≤ n.
   A composite n has at least one such divisor since the smaller
   of two nontrivial factors has square at most n. -/
namespace Year

def trial (n : Nat) : Nat → Nat → Bool
  | 0, _ => true
  | fuel + 1, d =>
    if d*d > n then true
    else if n % d == 0 then false
    else trial n fuel (d+1)

def prime (n : Nat) : Bool := n >= 2 && trial n n 2

def qualifies (n rank : Nat) : Bool :=
  (prime (n-2) || prime (n+2)) && prime ((n-1)/2) && prime rank

-- Count every prime from 1, recording matches only from year 179.
-- The second field is in reverse chronological order.
def step (n : Nat) (state : Nat × List Nat) : Nat × List Nat :=
  match state with
  | (rank, hits) =>
    if prime n then
      (rank+1, if n >= 179 && qualifies n (rank+1) then n :: hits else hits)
    else (rank, hits)

-- Run count steps after the given year. Checkpoints keep the browser
-- stack small. Lean checks both the inputs and outputs of each block.
def advance (after : Nat) (initial : Nat × List Nat) : Nat → Nat × List Nat
  | 0 => initial
  | k+1 => step (after+k+1) (advance after initial k)

def scan (n : Nat) := advance 0 (0, []) n

theorem joinScan (n k : Nat) :
    scan (n+k) = advance n (scan n) k := by
  induction k with
  | zero => rfl
  | succ k ih =>
    change step (0+(n+k)+1) (scan (n+k)) = step (n+k+1) (advance n (scan n) k)
    rw [Nat.zero_add, ih]

set_option maxRecDepth 8192
set_option maxHeartbeats 0

theorem upto180 : scan 180 = (41, [179]) := rfl
theorem upto360 : scan 360 = (72, [179]) := by
  exact (joinScan 180 180).trans
    ((congrArg (fun st => advance 180 st 180) upto180).trans (by rfl))
theorem upto540 : scan 540 = (99, [179]) := by
  exact (joinScan 360 180).trans
    ((congrArg (fun st => advance 360 st 180) upto360).trans (by rfl))
theorem upto720 : scan 720 = (128, [179]) := by
  exact (joinScan 540 180).trans
    ((congrArg (fun st => advance 540 st 180) upto540).trans (by rfl))
theorem upto900 : scan 900 = (154, [179]) := by
  exact (joinScan 720 180).trans
    ((congrArg (fun st => advance 720 st 180) upto720).trans (by rfl))
theorem upto1080 : scan 1080 = (180, [179]) := by
  exact (joinScan 900 180).trans
    ((congrArg (fun st => advance 900 st 180) upto900).trans (by rfl))
theorem upto1260 : scan 1260 = (205, [179]) := by
  exact (joinScan 1080 180).trans
    ((congrArg (fun st => advance 1080 st 180) upto1080).trans (by rfl))
theorem upto1440 : scan 1440 = (228, [179]) := by
  exact (joinScan 1260 180).trans
    ((congrArg (fun st => advance 1260 st 180) upto1260).trans (by rfl))
theorem upto1620 : scan 1620 = (256, [179]) := by
  exact (joinScan 1440 180).trans
    ((congrArg (fun st => advance 1440 st 180) upto1440).trans (by rfl))
theorem upto1800 : scan 1800 = (278, [179]) := by
  exact (joinScan 1620 180).trans
    ((congrArg (fun st => advance 1620 st 180) upto1620).trans (by rfl))
theorem upto1980 : scan 1980 = (299, [179]) := by
  exact (joinScan 1800 180).trans
    ((congrArg (fun st => advance 1800 st 180) upto1800).trans (by rfl))
theorem upto2027 : scan 2027 = (307, [2027, 179]) := by
  exact (joinScan 1980 47).trans
    ((congrArg (fun st => advance 1980 st 47) upto1980).trans (by rfl))
theorem upto2200 : scan 2200 = (327, [2027, 179]) := by
  exact (joinScan 2027 173).trans
    ((congrArg (fun st => advance 2027 st 173) upto2027).trans (by rfl))
theorem upto2380 : scan 2380 = (352, [2027, 179]) := by
  exact (joinScan 2200 180).trans
    ((congrArg (fun st => advance 2200 st 180) upto2200).trans (by rfl))
theorem upto2560 : scan 2560 = (375, [2027, 179]) := by
  exact (joinScan 2380 180).trans
    ((congrArg (fun st => advance 2380 st 180) upto2380).trans (by rfl))
theorem upto2740 : scan 2740 = (399, [2027, 179]) := by
  exact (joinScan 2560 180).trans
    ((congrArg (fun st => advance 2560 st 180) upto2560).trans (by rfl))
theorem upto2920 : scan 2920 = (422, [2027, 179]) := by
  exact (joinScan 2740 180).trans
    ((congrArg (fun st => advance 2740 st 180) upto2740).trans (by rfl))
theorem upto3100 : scan 3100 = (442, [2027, 179]) := by
  exact (joinScan 2920 180).trans
    ((congrArg (fun st => advance 2920 st 180) upto2920).trans (by rfl))
theorem upto3280 : scan 3280 = (462, [2027, 179]) := by
  exact (joinScan 3100 180).trans
    ((congrArg (fun st => advance 3100 st 180) upto3100).trans (by rfl))
theorem upto3460 : scan 3460 = (483, [2027, 179]) := by
  exact (joinScan 3280 180).trans
    ((congrArg (fun st => advance 3280 st 180) upto3280).trans (by rfl))
theorem upto3640 : scan 3640 = (509, [2027, 179]) := by
  exact (joinScan 3460 180).trans
    ((congrArg (fun st => advance 3460 st 180) upto3460).trans (by rfl))
theorem upto3820 : scan 3820 = (529, [2027, 179]) := by
  exact (joinScan 3640 180).trans
    ((congrArg (fun st => advance 3640 st 180) upto3640).trans (by rfl))
theorem upto4000 : scan 4000 = (550, [2027, 179]) := by
  exact (joinScan 3820 180).trans
    ((congrArg (fun st => advance 3820 st 180) upto3820).trans (by rfl))
theorem upto4180 : scan 4180 = (574, [2027, 179]) := by
  exact (joinScan 4000 180).trans
    ((congrArg (fun st => advance 4000 st 180) upto4000).trans (by rfl))
theorem upto4360 : scan 4360 = (595, [2027, 179]) := by
  exact (joinScan 4180 180).trans
    ((congrArg (fun st => advance 4180 st 180) upto4180).trans (by rfl))
theorem upto4540 : scan 4540 = (615, [2027, 179]) := by
  exact (joinScan 4360 180).trans
    ((congrArg (fun st => advance 4360 st 180) upto4360).trans (by rfl))
theorem upto4720 : scan 4720 = (635, [2027, 179]) := by
  exact (joinScan 4540 180).trans
    ((congrArg (fun st => advance 4540 st 180) upto4540).trans (by rfl))
theorem upto4787 : scan 4787 = (643, [4787, 2027, 179]) := by
  exact (joinScan 4720 67).trans
    ((congrArg (fun st => advance 4720 st 67) upto4720).trans (by rfl))


theorem special :
    prime 2027 = true ∧ 2027 + 2 = 2029 ∧ prime 2029 = true ∧
    (2027 - 1) / 2 = 1013 ∧ prime 1013 = true ∧
    (scan 2027).1 = 307 ∧ prime 307 = true ∧
    (scan 4787).2 = [4787, 2027, 179] := by
  exact ⟨rfl, rfl, rfl, rfl, rfl, congrArg Prod.fst upto2027, rfl, congrArg Prod.snd upto4787⟩
#print axioms special
end Year
