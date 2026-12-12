import Bounty
namespace Bounty.Sanity
def emptyOrder : Order := ⟨1000,0,0⟩
def pool : Pool := ⟨500,0,2500,2500,0,0⟩
theorem satisfiable : ∃ b u, step emptyOrder pool 1 1 0 25 true = some (b,u) := by
  exact ⟨⟨975,25,1⟩,⟨525,25,2500,2500,25,25⟩,by decide⟩
-- A deliberately incorrect release that forgets to debit pending breaks conservation.
def broken (a : Order) (n : Nat) : Order := ⟨a.free + n, a.pending, a.revision + 1⟩
theorem discriminates : ∃ a : Order, ∃ n : Nat, 0 < n ∧ n ≤ a.pending ∧
    (broken a n).free + (broken a n).pending ≠ a.free + a.pending := by
  exact ⟨⟨960,40,1⟩,15,by decide⟩
end Bounty.Sanity
