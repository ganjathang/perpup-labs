-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 cae4347e7bc0ced6e5fe4fba3b236c9015a837b760b24abc51d27c7e57c82bd3

-- Rights.lean.inc lines 25-31
private theorem update_words (s : SvmState) (r rev value : UInt64) (fits : r.toNat + 88 ≤ 2^64) :
    let t := (s.writeU64 (r+80) rev).writeU64 (r+72) value
    t.readU64 (r+80) = rev ∧ t.readU64 (r+72) = value := by
  dsimp only
  rw [readU64_writeU64_same',readU64_writeU64_disjoint_span,readU64_writeU64_same']
  · exact ⟨rfl,rfl⟩
  all_goals simp [spansDisjoint, UInt64.toNat_add] <;> omega

-- Rights.lean.inc lines 33-79
theorem receipt_edit {reserveNow l user} {r : Ptr} {data s t} (fits : r.toNat + 88 ≤ 2^64)
    (ok : edit reserveNow l user r data s = .ok () t) :
    readPubkey s l.keyPtr = readPubkey s (r+8) ∧
    readPubkey s user.keyPtr = readPubkey s (r+40) ∧
    s.readU64 (data+9) = s.readU64 (r+80) ∧ 0 < s.readU64 (data+1) ∧
    Change reserveNow r data s t := by
  cases reserveNow <;> simp only [edit, Bool.false_eq_true, ite_false, ite_true,
    cancelEdit,reserveEdit] at ok
  all_goals
    obtain ⟨_,u,k,h⟩ := (bind_ok_iff ..).mp ok
    obtain ⟨market,eu⟩ := matching _ _ _ _ k
    subst u
    obtain ⟨_,v,k,h⟩ := (bind_ok_iff ..).mp h
    obtain ⟨owner,ev⟩ := matching _ _ _ _ k
    subst v
    obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
    cases a
    obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
    cases a
    obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
    cases a
    obtain ⟨_,u,g,h⟩ := (bind_ok_iff ..).mp h
    obtain ⟨limits,eu⟩ := (require_ok_iff ..).mp g
    subst u
    simp only [Bool.and_eq_true,beq_iff_eq,decide_eq_true_eq] at limits
    obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
    cases a
    obtain ⟨rev,v,add,h⟩ := (bind_ok_iff ..).mp h
    obtain ⟨_,_,sum,ev⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
    subst v
    obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
    cases a
    obtain ⟨_,w,g,write⟩ := (bind_ok_iff ..).mp h
    obtain ⟨bound,ew⟩ := (require_ok_iff ..).mp g
    subst w
    cases write
    refine ⟨market,owner,limits.2,limits.1,?_⟩
    unfold Change
    dsimp only
    rw [limits.2]
  · have le := of_decide_eq_true bound
    obtain ⟨next,left⟩ := update_words s r rev (s.readU64 (r+72) - s.readU64 (data+1)) fits
    rw [next,left,UInt64.toNat_sub_of_le _ _ le]
    exact ⟨sum,Nat.sub_add_cancel (UInt64.le_iff_toNat_le.mp le)⟩
  · obtain ⟨next,left⟩ := update_words s r rev (s.readU64 (data+1)) fits
    rw [next,left,beq_iff_eq.mp bound]
    exact ⟨sum,rfl,rfl⟩

-- Rights.lean.inc lines 81-89
theorem revision_once {a b l user} {r : Ptr} {data s t u} (fits : r.toNat + 88 ≤ 2^64)
    (first : edit a l user r data s = .ok () t)
    (same : t.readU64 (data+9) = s.readU64 (data+9)) :
    edit b l user r data t ≠ .ok () u := by
  intro second
  have advance := (receipt_edit fits first).2.2.2.2.1
  have eq := (receipt_edit fits second).2.2.1
  rw [← eq, same] at advance
  omega

-- Rights.lean.inc lines 101-155
theorem effective_cap {oi raw leg qty red} {s t : SvmState}
    (room : 8 ≤ s.stackSp.toNat)
    (ok : sideCapAndRedU64 oi raw leg qty s = .ok red t) :
    let cap := min (leg.toNat * oi.toNat / raw.toNat) oi.toNat
    qty.toNat ≤ cap ∧ 0 < red ∧ red ≤ leg ∧ red ≤ raw ∧
    (leg - red).toNat + red.toNat = leg.toNat ∧
    (qty.toNat = cap → red = leg) := by
  unfold sideCapAndRedU64 at ok
  obtain ⟨_,u,g,h⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨limits,eu⟩ := (require_ok_iff ..).mp g
  subst u
  simp only [Bool.and_eq_true,decide_eq_true_eq] at limits
  have pos := UInt64.lt_iff_toNat_lt.mp limits.2
  have finish (q : UInt64) (v : SvmState)
      (formula : q.toNat = leg.toNat * oi.toNat / raw.toNat)
      (tail : (do
        let cap := if q < oi then q else oi
        SolanaM.require (qty <= cap) PErr.invalidParams
        let red0 ← proportionalRawRedU64 qty leg raw oi
        let sub := if qty == cap then leg else red0
        SolanaM.require (sub > 0 && leg >= sub && raw >= sub) PErr.invalidParams
        return sub) v = .ok red t) :
      let cap := min (leg.toNat * oi.toNat / raw.toNat) oi.toNat
      qty.toNat ≤ cap ∧ 0 < red ∧ red ≤ leg ∧ red ≤ raw ∧
      (leg - red).toNat + red.toNat = leg.toNat ∧
      (qty.toNat = cap → red = leg) := by
    obtain ⟨_,_,a,j⟩ := (bind_ok_iff ..).mp tail
    have le := of_decide_eq_true ((require_ok_iff ..).mp a).1
    obtain ⟨_,_,_,j⟩ := (bind_ok_iff ..).mp j
    obtain ⟨_,_,b,ret⟩ := (bind_ok_iff ..).mp j
    have safe := ((require_ok_iff ..).mp b).1
    simp only [Bool.and_eq_true,decide_eq_true_eq] at safe
    cases ret
    have capEq : (if q < oi then q else oi).toNat =
        min (leg.toNat * oi.toNat / raw.toNat) oi.toNat := by
      rw [← formula]
      split
      · rename_i hq
        exact (Nat.min_eq_left (Nat.le_of_lt (UInt64.lt_iff_toNat_lt.mp hq))).symm
      · rename_i hq
        exact (Nat.min_eq_right (Nat.le_of_not_gt (fun h => hq (UInt64.lt_iff_toNat_lt.mpr h)))).symm
    dsimp only
    rw [← capEq, UInt64.toNat_sub_of_le _ _ safe.1.2]
    refine ⟨UInt64.le_iff_toNat_le.mp le,safe.1.1,safe.1.2,safe.2,
      Nat.sub_add_cancel (UInt64.le_iff_toNat_le.mp safe.1.2),?_⟩
    intro eq
    rw [UInt64.toNat_inj.mp eq,beq_self_eq_true]
    rfl
  split at h
  · rename_i eq
    have same := beq_iff_eq.mp eq
    apply finish leg s _ h
    rw [same, Nat.mul_div_cancel _ pos]
  · obtain ⟨q,v,mul,tail⟩ := (bind_ok_iff ..).mp h
    exact finish q v (mulDiv64_ok_spec _ _ _ _ _ _ room mul).2.1 tail
