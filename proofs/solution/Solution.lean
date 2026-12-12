import Bounty

open Bounty

theorem Solution.safe {n : Nat} (h : n ≤ limit) : roundtrip n := by
  apply UInt64.toNat_ofNat_of_lt'
  exact Nat.lt_succ_of_le h

theorem Solution.lossless {a : Order} {p : Pool} (h : fits a p) : stored a p := by
  obtain ⟨f, n, r, c, rs, s, _, _, qv, v⟩ := h
  exact ⟨Solution.safe f, Solution.safe n, Solution.safe r, Solution.safe c,
    Solution.safe (Nat.le_trans rs s), Solution.safe (Nat.le_trans qv v), Solution.safe v⟩

theorem Solution.target : Bounty.Target := by
  intro l p signer owner rev n request b u h
  cases request <;> simp only [step, Bool.false_eq_true, ite_false, ite_true] at h
  all_goals
    split at h
    · next valid =>
        obtain ⟨auth, fresh, _, _, _, _, _, op⟩ := valid
        split at h
        · next bounded =>
            cases h
            refine ⟨auth, fresh, rfl, bounded, Solution.lossless bounded, fun k ne => by simp [update, ne], ?_, ?_, ?_, rfl, ?_, ?_⟩
            all_goals simp <;> omega
        · contradiction
    · contradiction
