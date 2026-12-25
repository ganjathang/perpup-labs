namespace Toy

/-- A pair of numbers.
Second line of the comment. -/
structure Pair where
  left : Nat
  right : Nat

/-- Used by the statement. -/
def total (p : Pair) : Nat :=
  match p with
  | ⟨a, b⟩ => a + b

/-- Used only by the proof. -/
def proofOnly (p : Pair) : Nat := total p

/-- A lemma about a needed term: proof material. -/
theorem total_eq (p : Pair) : proofOnly p = p.left + p.right := rfl

def bounded : Nat := 3

theorem bound_ok : bounded < 4 := by decide

/-- A value that carries a proof. -/
def small : Fin 4 := ⟨bounded, bound_ok⟩

opaque hidden : Nat

/-- Statement below. -/
theorem total_small (p : Pair) (h : total p = small.val) :
    let x := total p
    x + hidden = 3 + hidden := by
  have := total_eq p
  simp only [h]
  rfl

end Toy
