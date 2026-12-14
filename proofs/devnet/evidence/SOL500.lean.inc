-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 e822726de42ac3fa2e3dd2e6b96659fd118a67dd44a7efa0b885ed261fd6135c

-- SOL500.lean.inc lines 11-41
theorem terms (data : Ptr) (v b : UInt8) (q : UInt64) (s t : SvmState)
    (ok : initTerms data v s = .ok (b,q) t) :
    v = 6 ∧ s.readU64 (data + 2) = 9500000000 ∧
    s.readU64 (data + 10) = 2000000000000 ∧ s.readU64 (data + 18) = 500000000 ∧
    s.readU64 (data + 26) = 0 ∧ q = 10000000000 := by
  unfold initTerms at ok
  obtain ⟨_,_,a,h1⟩ := (bind_ok_iff ..).mp ok
  cases a
  obtain ⟨_,_,a,h2⟩ := (bind_ok_iff ..).mp h1
  cases a
  obtain ⟨_,_,a,h3⟩ := (bind_ok_iff ..).mp h2
  cases a
  obtain ⟨_,u,g,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨limits,eu⟩ := (require_ok_iff ..).mp g
  subst u
  obtain ⟨_,_,a,h5⟩ := (bind_ok_iff ..).mp h4
  cases a
  obtain ⟨_,_,a,h6⟩ := (bind_ok_iff ..).mp h5
  cases a
  obtain ⟨_,_,add,h7⟩ := (bind_ok_iff ..).mp h6
  obtain ⟨_,sum,_,_⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
  obtain ⟨_,_,g2,doneEq⟩ := (bind_ok_iff ..).mp h7
  have zero := ((require_ok_iff ..).mp g2).1
  simp only [Bool.and_eq_true, beq_iff_eq] at limits zero
  obtain ⟨⟨⟨ver,target⟩,offset⟩,shares⟩ := limits
  have pair := ((pure_ok_iff ..).mp doneEq).1
  refine ⟨ver,offset,shares,target,zero.2,?_⟩
  have last := congrArg Prod.snd pair
  simp only at last
  rw [last,sum,offset,target]
  rfl

-- SOL500.lean.inc lines 45-48
theorem final_atom (shares : Nat) (floorBound : 1900000000000 ≤ shares) :
    buySpend 2 1 = 1 ∧ charge 1 = 1 ∧ 190 ≤ shares / 10000000000 := by
  refine ⟨by decide,by decide,?_⟩
  omega

-- SOL500.lean.inc lines 50-53
theorem candidate_quotes :
    buySpend 5047500 500000000 = 5000000 ∧ charge 5000000 = 47500 ∧
    5000000 * 2000000000000 / 9505000000 = (1052077853 : Nat) ∧
    saleFee 5528656 = 52523 ∧ 5528656 - saleFee 5528656 = 5476133 := by decide

-- SOL500.lean.inc lines 68-93
theorem release_time (h r : Ptr) (success : Bool) (s t : SvmState)
    (ok : clockGate h r success s = .ok () t) :
    ∃ now, unixNow s = .ok now t ∧
      (if success then (s.readU64 (h + 336)).toNat
       else (s.readU64 (r + 88)).toNat + 604800) ≤ now.toNat := by
  unfold clockGate at ok
  cases success <;> simp only [Bool.false_eq_true, ite_false, ite_true] at ok ⊢
  · obtain ⟨_,_,read,h1⟩ := (bind_ok_iff ..).mp ok
    cases read
    obtain ⟨d,u,add,h2⟩ := (bind_ok_iff ..).mp h1
    obtain ⟨_,_,sum,e⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
    subst u
    obtain ⟨n,v,clock,g⟩ := (bind_ok_iff ..).mp h2
    obtain ⟨guard,et⟩ := (require_ok_iff ..).mp g
    subst t
    simp only [Bool.and_eq_true,decide_eq_true_eq] at guard
    have le := UInt64.le_iff_toNat_le.mp guard.2
    rw [sum] at le
    exact ⟨n,clock,le⟩
  · obtain ⟨_,_,read,h1⟩ := (bind_ok_iff ..).mp ok
    cases read
    obtain ⟨n,v,clock,g⟩ := (bind_ok_iff ..).mp h1
    obtain ⟨guard,et⟩ := (require_ok_iff ..).mp g
    subst t
    simp only [Bool.and_eq_true,decide_eq_true_eq] at guard
    exact ⟨n,clock,UInt64.le_iff_toNat_le.mp guard.2⟩

-- SOL500.lean.inc lines 100-128
theorem release_split (r : Ptr) (p a left due delta paid : UInt64) (active : Bool)
    (s t : SvmState) (prior : (s.readU64 (r + 80)).toNat = p.toNat / 20)
    (ok : lotMath r p a active s = .ok (left,due,delta,paid) t) :
    0 < a ∧ left.toNat + a.toNat = p.toNat ∧ due.toNat = left.toNat / 20 ∧
    due.toNat + delta.toNat = p.toNat / 20 ∧
    paid.toNat = a.toNat + (if active then delta.toNat else 0) := by
  unfold lotMath at ok
  obtain ⟨_,u,g,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨limits,e⟩ := (require_ok_iff ..).mp g
  subst u
  simp only [Bool.and_eq_true,decide_eq_true_eq] at limits
  obtain ⟨_,_,read,h2⟩ := (bind_ok_iff ..).mp h1
  cases read
  obtain ⟨d,v,sub,h3⟩ := (bind_ok_iff ..).mp h2
  obtain ⟨le,_,diff,ev⟩ := checkedSub64_exact_spec _ _ _ _ _ _ sub
  subst v
  have rest := UInt64.toNat_sub_of_le p a limits.2
  have cap := UInt64.le_iff_toNat_le.mp limits.2
  have bonus : ((p-a)/20).toNat = (p-a).toNat / 20 := UInt64.toNat_div ..
  have total : ((p-a)/20).toNat + d.toNat = p.toNat / 20 := by omega
  cases active <;> simp only [Bool.false_eq_true,ite_true,ite_false] at h3 ⊢
  · obtain ⟨_,_,pureA,ret⟩ := (bind_ok_iff ..).mp h3
    cases pureA
    cases ret
    exact ⟨limits.1,by omega,bonus,total,by omega⟩
  · obtain ⟨_,_,add,ret⟩ := (bind_ok_iff ..).mp h3
    have sum := (checkedAdd64_exact_spec _ _ _ _ _ add).2.2.1
    cases ret
    exact ⟨limits.1,by omega,bonus,total,sum⟩

-- SOL500.lean.inc lines 135-143
theorem bonus_conservation (p : Nat) (xs : List Nat) (valid : xs.sum ≤ p) :
    released p xs + (p - xs.sum) / 20 = p / 20 := by
  induction xs generalizing p with
  | nil => simp [released]
  | cons a xs ih =>
    simp only [List.sum_cons] at valid ⊢
    have step := ih (p - a) (by omega)
    rw [released, ← Nat.sub_sub]
    omega

-- SOL500.lean.inc lines 153-188
theorem payout_delta (wallet dex : AccountView) (portfolio : Ptr)
    (start paid capital before minimum nav : UInt64) (needs : Bool) (s t : SvmState)
    (ok : credit wallet dex portfolio start paid capital before minimum nav needs s = .ok () t) :
    balance t wallet = start.toNat + paid.toNat ∧ minimum ≤ paid ∧
    balance t dex + paid.toNat = before.toNat ∧
    (t.readU64 (portfolio + 88)).toNat + paid.toNat = capital.toNat ∧
    (paid = 0 → minimum = 0 ∧ needs = false ∧ nav = 0) := by
  unfold credit at ok
  obtain ⟨_,_,read,h1⟩ := (bind_ok_iff ..).mp ok
  cases read
  obtain ⟨n,u,sub,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨le,_,diff,e⟩ := checkedSub64_exact_spec _ _ _ _ _ _ sub
  subst u
  obtain ⟨_,_,cap,h3⟩ := (bind_ok_iff ..).mp h2
  cases cap
  obtain ⟨_,_,cash,h4⟩ := (bind_ok_iff ..).mp h3
  cases cash
  obtain ⟨_,v,g,g2⟩ := (bind_ok_iff ..).mp h4
  obtain ⟨eq,ev⟩ := (require_ok_iff ..).mp g
  subst v
  obtain ⟨limit,et⟩ := (require_ok_iff ..).mp g2
  subst t
  simp only [Bool.and_eq_true, Bool.or_eq_true, Bool.not_eq_true', beq_iff_eq,
    decide_eq_true_eq] at eq limit
  obtain ⟨⟨⟨⟨same,lc⟩,ld⟩,c⟩,d⟩ := eq
  rw [same] at limit diff
  unfold balance
  refine ⟨?_,limit.1,?_,?_,?_⟩
  · omega
  · rw [d, UInt64.toNat_sub_of_le _ _ ld]
    exact Nat.sub_add_cancel (UInt64.le_iff_toNat_le.mp ld)
  · rw [c, UInt64.toNat_sub_of_le _ _ lc]
    exact Nat.sub_add_cancel (UInt64.le_iff_toNat_le.mp lc)
  · intro zero
    rw [zero] at limit
    simpa using limit

-- SOL500.lean.inc lines 210-282
theorem redemption (wallet dex token userShares shares user launch vp vault receipt auth : AccountView)
    (portfolio buf header vd rd : Ptr)
    (amount minimum burn total live held : UInt64) (needs : Bool) (s t : SvmState)
    (room : StackRoom s 8)
    (bounds : (dex + (ABI.accDataOffset + 64)).toNat + 8 ≤ 2^64)
    (account : ∀ x, inSpan (dex + (ABI.accDataOffset + 64)) 8 x → ACC_MEM_LO ≤ x)
    (ok : redeem wallet dex token userShares shares user launch vp vault receipt auth
      portfolio buf header vd rd amount minimum burn total live held needs s = .ok () t) :
    let nav := (s.readU64 (portfolio + 88)).toNat + (s.readU64 (portfolio + 16)).toNat
    let paid := burn.toNat * nav / total.toNat
    balance t wallet = balance s wallet + paid ∧ minimum.toNat ≤ paid ∧
    balance t dex + paid = balance s dex ∧
    (t.readU64 (portfolio + 88)).toNat + paid = (s.readU64 (portfolio + 88)).toNat ∧
    (paid = 0 → minimum = 0 ∧ needs = false ∧ nav = 0) := by
  unfold redeem at ok
  obtain ⟨_,_,a,h1⟩ := (bind_ok_iff ..).mp ok
  cases a
  obtain ⟨_,_,a,h2⟩ := (bind_ok_iff ..).mp h1
  cases a
  obtain ⟨_,_,a,h3⟩ := (bind_ok_iff ..).mp h2
  cases a
  obtain ⟨nav,u,add,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨_,_,sum,e⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
  subst u
  obtain ⟨paid,v,mul,h5⟩ := (bind_ok_iff ..).mp h4
  have formula := (mulDiv64_ok_spec _ _ _ _ _ _ room.1 mul).2.1
  rw [sum] at formula
  obtain ⟨_,_,a,h6⟩ := (bind_ok_iff ..).mp h5
  cases a
  obtain ⟨_,_,_,h7⟩ := (bind_ok_iff ..).mp h6
  obtain ⟨_,_,_,h8⟩ := (bind_ok_iff ..).mp h7
  obtain ⟨_,_,_,h9⟩ := (bind_ok_iff ..).mp h8
  have tail : ∃ w, credit wallet dex portfolio (s.readU64 (wallet + (ABI.accDataOffset + 64)))
      paid (s.readU64 (portfolio + 88)) (v.readU64 (dex + (ABI.accDataOffset + 64)))
      minimum nav needs w = .ok () t := by
    split at h9
    · obtain ⟨_,_,_,afterSync⟩ := (bind_ok_iff ..).mp h9
      clear h9
      have h9 := afterSync
      obtain ⟨_,_,_,j1⟩ := (bind_ok_iff ..).mp h9
      obtain ⟨_,_,_,j2⟩ := (bind_ok_iff ..).mp j1
      obtain ⟨_,_,_,j3⟩ := (bind_ok_iff ..).mp j2
      obtain ⟨_,w,_,j4⟩ := (bind_ok_iff ..).mp j3
      split at j4
      · obtain ⟨_,_,_,j5⟩ := (bind_ok_iff ..).mp j4
        obtain ⟨_,_,_,j6⟩ := (bind_ok_iff ..).mp j5
        obtain ⟨_,z,_,j7⟩ := (bind_ok_iff ..).mp j6
        exact ⟨z,j7⟩
      · exact ⟨w,j4⟩
    · obtain ⟨_,_,_,j1⟩ := (bind_ok_iff ..).mp h9
      obtain ⟨_,_,_,j2⟩ := (bind_ok_iff ..).mp j1
      obtain ⟨_,_,_,j3⟩ := (bind_ok_iff ..).mp j2
      obtain ⟨_,w,_,j4⟩ := (bind_ok_iff ..).mp j3
      split at j4
      · obtain ⟨_,_,_,j5⟩ := (bind_ok_iff ..).mp j4
        obtain ⟨_,_,_,j6⟩ := (bind_ok_iff ..).mp j5
        obtain ⟨_,z,_,j7⟩ := (bind_ok_iff ..).mp j6
        exact ⟨z,j7⟩
      · exact ⟨w,j4⟩
  obtain ⟨w,success⟩ := tail
  obtain ⟨walletEq,limit,dexEq,capEq,empty⟩ := payout_delta _ _ _ _ _ _ _ _ _ _ _ _ success
  dsimp only
  rw [← formula]
  refine ⟨walletEq,UInt64.le_iff_toNat_le.mp limit,?_,capEq,?_⟩
  · obtain ⟨_,_,_,_,_,_,frame,_⟩ := mulDiv64_full_spec _ _ _ _ _ _ room mul
    have same : v.readU64 (dex + (ABI.accDataOffset + 64)) =
        s.readU64 (dex + (ABI.accDataOffset + 64)) :=
      readU64_eq_of_memEqRange bounds (fun x hx => frame x (account x hx))
    rw [same] at dexEq
    exact dexEq
  · intro zero
    obtain ⟨m,n,z⟩ := empty (UInt64.toNat_inj.mp zero)
    exact ⟨m,n,by rw [← sum,z]; rfl⟩

-- SOL500.lean.inc lines 313-329
theorem final_path (l tr cu r us sh auth : AccountView) (p : Ptr) (ix : LeanSVM.ByteSlice)
    (prior : UInt64) (locked : Bool) (s t : SvmState)
    (ok : finishing l tr cu r us sh auth p ix prior locked s = .ok () t) :
    ∃ a b c, tradeOrRefund l p ix.ptr 1 true tr s = .ok () a ∧
      (if locked then recordLot l cu r prior a = .ok () b else a = b) ∧
      settleVault l p ix.ptr 8 true b = .ok () c ∧
      afterVault l cu us sh auth c = .ok () t := by
  simp only [finishing,ite_true] at ok
  obtain ⟨_,a,trade,h⟩ := (bind_ok_iff ..).mp ok
  split at h
  · next yes =>
    obtain ⟨_,b,recallLot,h1⟩ := (bind_ok_iff ..).mp h
    obtain ⟨_,c,settle,rest⟩ := (bind_ok_iff ..).mp h1
    exact ⟨a,b,c,trade,by simpa [yes] using recallLot,settle,rest⟩
  · next no =>
    obtain ⟨_,c,settle,rest⟩ := (bind_ok_iff ..).mp h
    exact ⟨a,a,c,trade,by simp [no],settle,rest⟩

-- SOL500.lean.inc lines 333-343
theorem atomic_finish (l tr cu r us sh auth : AccountView) (p : Ptr) (ix : LeanSVM.ByteSlice)
    (prior : UInt64) (locked : Bool) (s : SvmState) :
    let t := executeTxn (fun _ => finishing l tr cu r us sh auth p ix prior locked) 0 s
    t = s ∨ ∃ a b c, tradeOrRefund l p ix.ptr 1 true tr s = .ok () a ∧
      (if locked then recordLot l cu r prior a = .ok () b else a = b) ∧
      settleVault l p ix.ptr 8 true b = .ok () c ∧
      afterVault l cu us sh auth c = .ok () t := by
  dsimp only [executeTxn]
  cases h : finishing l tr cu r us sh auth p ix prior locked s with
  | err _ _ => exact Or.inl rfl
  | ok _ _ => exact Or.inr (final_path _ _ _ _ _ _ _ _ _ _ _ _ _ h)

-- SOL500.lean.inc lines 345-348
theorem dispatch_rollback (input : Ptr) (s failed : SvmState) (err : UInt64)
    (h : dispatch input s = .err err failed) : executeTxn dispatch input s = s := by
  unfold executeTxn
  rw [h]

-- SOL500.lean.inc lines 353-361
private theorem matching (a : AccountView) (p : Ptr) (s t : SvmState)
    (ok : sameKey a p s = .ok () t) :
    readPubkey s a.keyPtr = readPubkey s p ∧ t = s := by
  unfold sameKey at ok
  obtain ⟨b,u,pr,g⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨eb,eu⟩ := (pubkeyEq_ok_iff ..).mp pr
  subst b u
  obtain ⟨yes,e⟩ := (require_ok_iff ..).mp g
  exact ⟨of_decide_eq_true yes,e⟩

-- SOL500.lean.inc lines 363-383
theorem original_claim (launch user : AccountView) (r data : Ptr) (s t : SvmState)
    (ok : original launch user r data s = .ok () t) :
    readPubkey s launch.keyPtr = readPubkey s (r + 8) ∧
    readPubkey s user.keyPtr = readPubkey s (r + 40) ∧
    s.readU64 (data + 9) = s.readU64 (r + 80) ∧ 0 < s.readU64 (data + 1) := by
  unfold original at ok
  obtain ⟨_,u,k,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨market,eu⟩ := matching _ _ _ _ k
  subst u
  obtain ⟨_,v,k2,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨owner,ev⟩ := matching _ _ _ _ k2
  subst v
  obtain ⟨_,_,a,h3⟩ := (bind_ok_iff ..).mp h2
  cases a
  obtain ⟨_,_,a,h4⟩ := (bind_ok_iff ..).mp h3
  cases a
  obtain ⟨_,_,a,h5⟩ := (bind_ok_iff ..).mp h4
  cases a
  have limits := ((require_ok_iff ..).mp h5).1
  simp only [Bool.and_eq_true,beq_iff_eq,decide_eq_true_eq] at limits
  exact ⟨market,owner,limits.2,limits.1⟩

-- SOL500.lean.inc lines 389-412
theorem opening (price mark : UInt64) (s t : SvmState)
    (room : 8 ≤ s.stackSp.toNat)
    (ok : priceBand price mark s = .ok () t) :
    0 < mark ∧ 0 < price ∧
    price.toNat * 10000 ≤ mark.toNat * 10075 ∧
    mark.toNat * 9925 ≤ price.toNat * 10000 := by
  unfold priceBand at ok
  obtain ⟨bound,u,mul,g⟩ := (bind_ok_iff ..).mp ok
  have rate : bound.toNat = mark.toNat * 75 / 10000 :=
    (mulDiv64_ok_spec _ _ _ _ _ _ room mul).2.1
  have limits := ((require_ok_iff ..).mp g).1
  simp only [Bool.and_eq_true,decide_eq_true_eq] at limits
  refine ⟨limits.1.1,limits.1.2,?_⟩
  have band := UInt64.le_iff_toNat_le.mp limits.2
  split at band
  · next gt =>
    have lt := UInt64.lt_iff_toNat_lt.mp gt
    rw [UInt64.toNat_sub_of_le _ _ (UInt64.le_iff_toNat_le.mpr (by omega))] at band
    omega
  · next notGt =>
    have le : price ≤ mark := UInt64.le_iff_toNat_le.mpr (Nat.le_of_not_gt (fun h => notGt (UInt64.lt_iff_toNat_lt.mpr h)))
    have cmp := UInt64.le_iff_toNat_le.mp le
    rw [UInt64.toNat_sub_of_le _ _ le] at band
    omega

-- SOL500.lean.inc lines 433-471
theorem redemption_quote (wallet dex token userShares shares user launch vp vault receipt auth : AccountView)
    (portfolio buf header vd rd data : Ptr)
    (amount minimum burn total live held : UInt64) (needs : Bool) (initial prepared s t : SvmState)
    (firstRoom : 8 ≤ initial.stackSp.toNat)
    (first : convert data rd vd live initial = .ok (amount,minimum,held,total,burn) prepared)
    (room : StackRoom s 8)
    (bounds : (dex + (ABI.accDataOffset + 64)).toNat + 8 ≤ 2^64)
    (account : ∀ x, inSpan (dex + (ABI.accDataOffset + 64)) 8 x → ACC_MEM_LO ≤ x)
    (stable : balance s wallet = balance initial wallet)
    (second : redeem wallet dex token userShares shares user launch vp vault receipt auth
      portfolio buf header vd rd amount minimum burn total live held needs s = .ok () t) :
    let nav := (s.readU64 (portfolio + 88)).toNat + (s.readU64 (portfolio + 16)).toNat
    let converted := (initial.readU64 (data + 1)).toNat * (initial.readU64 (rd + 72)).toNat / live.toNat
    let paid := converted * nav / (initial.readU64 (vd + 152)).toNat
    0 < converted ∧ (initial.readU64 (data + 9)).toNat ≤ paid ∧
    balance t wallet = balance initial wallet + paid := by
  have result := redemption wallet dex token userShares shares user launch vp vault receipt auth
    portfolio buf header vd rd amount minimum burn total live held needs s t room bounds account second
  unfold convert at first
  obtain ⟨_,_,a,h1⟩ := (bind_ok_iff ..).mp first
  cases a
  obtain ⟨_,_,a,h2⟩ := (bind_ok_iff ..).mp h1
  cases a
  obtain ⟨_,u,g,h3⟩ := (bind_ok_iff ..).mp h2
  have eu := ((require_ok_iff ..).mp g).2
  subst u
  obtain ⟨_,_,a,h4⟩ := (bind_ok_iff ..).mp h3
  cases a
  obtain ⟨_,_,a,h5⟩ := (bind_ok_iff ..).mp h4
  cases a
  obtain ⟨v,_,mul,h6⟩ := (bind_ok_iff ..).mp h5
  have formula := (mulDiv64_ok_spec _ _ _ _ _ _ firstRoom mul).2.1
  obtain ⟨_,_,guard,ret⟩ := (bind_ok_iff ..).mp h6
  have limits := ((require_ok_iff ..).mp guard).1
  simp only [Bool.and_eq_true,decide_eq_true_eq] at limits
  cases ret
  dsimp only at result ⊢
  rw [← formula, ← stable]
  exact ⟨UInt64.lt_iff_toNat_lt.mp limits.1,result.2.1,result.1⟩

-- SOL500.lean.inc lines 475-496
theorem token_owner (wallet mint user tp : AccountView) (s t : SvmState)
    (ok : checkTokenAccount wallet mint user tp s = .ok () t) :
    readPubkey s mint.keyPtr = readPubkey s wallet.dataPtr ∧
    readPubkey s user.keyPtr = readPubkey s (wallet.dataPtr + 32) := by
  unfold checkTokenAccount at ok
  obtain ⟨_,u,authority,h1⟩ := (bind_ok_iff ..).mp ok
  unfold owned at authority
  obtain ⟨_,_,eq1,q1⟩ := (bind_ok_iff ..).mp authority
  have e1 := ((pubkeyEq_ok_iff ..).mp eq1).2
  cases e1
  obtain ⟨_,_,g,q2⟩ := (bind_ok_iff ..).mp q1
  have e2 := ((require_ok_iff ..).mp g).2
  cases e2
  obtain ⟨_,_,read,q3⟩ := (bind_ok_iff ..).mp q2
  cases read
  have e3 := ((require_ok_iff ..).mp q3).2
  subst u
  obtain ⟨_,v,k,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨asset,ev⟩ := matching _ _ _ _ k
  subst v
  obtain ⟨_,_,k2,_⟩ := (bind_ok_iff ..).mp h2
  exact ⟨asset,(matching _ _ _ _ k2).1⟩

-- SOL500.lean.inc lines 518-607
theorem final_entry (op : UInt8) (count : UInt64) (l : AccountView)
    (ix : LeanSVM.ByteSlice) (p : Ptr) (s t : SvmState)
    (finalOp : op = 21 ∨ op = 23)
    (ok : entry op count l ix p s = .ok () t) :
    ∃ tr cu r us sh auth prior u a b c,
      setup op count l ix p s = .ok (tr,cu,r,us,sh,auth,prior) u ∧
      finishing l tr cu r us sh auth p ix prior (op == 21) u = .ok () t ∧
      tradeOrRefund l p ix.ptr 1 true tr u = .ok () a ∧
      (if op == 21 then recordLot l cu r prior a = .ok () b else a = b) ∧
      settleVault l p ix.ptr 8 true b = .ok () c ∧
      afterVault l cu us sh auth c = .ok () t := by
  have act : (op != 20) = true := by rcases finalOp with rfl|rfl <;> decide
  have lock : (op != 23) = (op == 21) := by rcases finalOp with rfl|rfl <;> decide
  simp only [entry,act,lock,ite_true] at ok
  obtain ⟨_,_,step1,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,_,step2,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨tr,_,step3,h3⟩ := (bind_ok_iff ..).mp h2
  obtain ⟨cu,_,step4,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨_,_,step5,h5⟩ := (bind_ok_iff ..).mp h4
  obtain ⟨_,_,step6,h6⟩ := (bind_ok_iff ..).mp h5
  obtain ⟨_,_,step7,h7⟩ := (bind_ok_iff ..).mp h6
  obtain ⟨_,_,step8,h8⟩ := (bind_ok_iff ..).mp h7
  obtain ⟨auth,_,step9,h9⟩ := (bind_ok_iff ..).mp h8
  obtain ⟨sh,_,step10,h10⟩ := (bind_ok_iff ..).mp h9
  obtain ⟨us,_,step11,h11⟩ := (bind_ok_iff ..).mp h10
  have project (r prior u) (run : finishing l tr cu r us sh auth p ix prior (op == 21) u = .ok () t) :
      ∃ a b c, tradeOrRefund l p ix.ptr 1 true tr u = .ok () a ∧
        (if op == 21 then recordLot l cu r prior a = .ok () b else a = b) ∧
        settleVault l p ix.ptr 8 true b = .ok () c ∧
        afterVault l cu us sh auth c = .ok () t :=
    final_path _ _ _ _ _ _ _ _ _ _ _ _ _ run
  by_cases locked : (op == 21) = true
  · simp only [locked,ite_true] at h11
    obtain ⟨r,_,pre1,j1⟩ := (bind_ok_iff ..).mp h11
    obtain ⟨_,_,pre2,j2⟩ := (bind_ok_iff ..).mp j1
    obtain ⟨_,_,pre3,j3⟩ := (bind_ok_iff ..).mp j2
    obtain ⟨_,_,pre4,j4⟩ := (bind_ok_iff ..).mp j3
    obtain ⟨_,_,pre5,j5⟩ := (bind_ok_iff ..).mp j4
    obtain ⟨_,_,pre6,j6⟩ := (bind_ok_iff ..).mp j5
    obtain ⟨prior,u,pre7,j7⟩ := (bind_ok_iff ..).mp j6
    have run : finishing l tr cu r us sh auth p ix prior (op == 21) u = .ok () t := by
      simp only [finishing,locked,ite_true]
      exact j7
    obtain ⟨a,b,c,h⟩ := project r prior u run
    refine ⟨tr,cu,r,us,sh,auth,prior,u,a,b,c,?_,run,h⟩
    simp only [setup,act,lock,ite_true]
    refine (bind_ok_iff ..).mpr ⟨_,_,step1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step7,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step8,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step9,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step10,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step11,?_⟩
    simp only [locked,ite_true]
    refine (bind_ok_iff ..).mpr ⟨_,_,pre1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre7,?_⟩
    rfl
  · simp only [locked] at h11
    obtain ⟨r,_,pre1,j1⟩ := (bind_ok_iff ..).mp h11
    obtain ⟨prior,u,pre2,j2⟩ := (bind_ok_iff ..).mp j1
    have run : finishing l tr cu r us sh auth p ix prior (op == 21) u = .ok () t := by
      simp only [finishing,locked,ite_true]
      exact j2
    obtain ⟨a,b,c,h⟩ := project r prior u run
    refine ⟨tr,cu,r,us,sh,auth,prior,u,a,b,c,?_,run,h⟩
    simp only [setup,act,lock,ite_true]
    refine (bind_ok_iff ..).mpr ⟨_,_,step1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step7,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step8,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step9,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step10,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step11,?_⟩
    simp only [locked]
    refine (bind_ok_iff ..).mpr ⟨_,_,pre1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,pre2,?_⟩
    rfl

-- SOL500.lean.inc lines 616-630
theorem final_priced (x : Inputs) (s t : SvmState)
    (purchase : Purchase x 1 s t) (vq : x.vQuote.toNat = 9999999999)
    (vs : 1900000000000 ≤ x.vShares.toNat) :
    ∃ n o f u v, Priced x 1 n o s u ∧ n.toNat = 10000000000 ∧
      190 ≤ o.toNat ∧ f.toNat = 1 ∧ mulDiv64Ceil 1 95 10000 u = .ok f v ∧
      buyCalls x 1 n o f v = .ok () t := by
  obtain ⟨n,o,f,u,v,path,sum,q,fee,_,cost,calls⟩ := purchase
  rw [vq] at sum
  change n.toNat = 10000000000 at sum
  rw [sum] at q
  refine ⟨n,o,f,u,v,path,sum,?_,fee,cost,calls⟩
  rw [q]
  change 190 ≤ 1 * x.vShares.toNat / 10000000000
  rw [Nat.one_mul]
  exact (final_atom _ vs).2.2

-- SOL500.lean.inc lines 641-663
private theorem conversion_frame (data rd vd : Ptr) (live amount minimum held total burn : UInt64)
    (s t : SvmState) (room : StackRoom s 8)
    (first : convert data rd vd live s = .ok (amount,minimum,held,total,burn) t)
    (x : UInt64) (hx : ACC_MEM_LO ≤ x) : t.mem x = s.mem x := by
  unfold convert at first
  obtain ⟨_,_,a,h1⟩ := (bind_ok_iff ..).mp first
  cases a
  obtain ⟨_,_,a,h2⟩ := (bind_ok_iff ..).mp h1
  cases a
  obtain ⟨_,u,g,h3⟩ := (bind_ok_iff ..).mp h2
  have eu := ((require_ok_iff ..).mp g).2
  subst u
  obtain ⟨_,_,a,h4⟩ := (bind_ok_iff ..).mp h3
  cases a
  obtain ⟨_,_,a,h5⟩ := (bind_ok_iff ..).mp h4
  cases a
  obtain ⟨_,_,mul,h6⟩ := (bind_ok_iff ..).mp h5
  obtain ⟨_,_,_,_,_,_,frame,_⟩ := mulDiv64_full_spec _ _ _ _ _ _ room mul
  obtain ⟨_,v,guard,ret⟩ := (bind_ok_iff ..).mp h6
  have ev := ((require_ok_iff ..).mp guard).2
  subst v
  cases ret
  exact frame x hx

-- SOL500.lean.inc lines 665-673
private theorem prepare_frame (buf : Ptr) (wallet va quote dex token core market : AccountView)
    (s t : SvmState) (span : ∀ off : UInt64, off.toNat ≤ 88 →
      (buf + off).toNat + 8 ≤ STACK_MEM_HI.toNat)
    (ok : prepare buf wallet va quote dex token core market s = .ok () t)
    (x : UInt64) (hx : ACC_MEM_LO ≤ x) : t.mem x = s.mem x := by
  unfold prepare storeU64 rawStoreU64 at ok
  simp only [Bind.bind,SolanaM.bind] at ok
  cases ok
  iterate 7 rw [writeU64_stack_preserves_acc_mem _ _ _ x (span _ (by decide)) hx]

-- SOL500.lean.inc lines 677-709
theorem linked_credit (wallet dex token userShares shares user launch vp vault receipt auth
    va quote core market : AccountView) (portfolio buf header vd rd data : Ptr)
    (amount minimum burn total live held : UInt64) (needs : Bool)
    (initial prepared s t checked : SvmState)
    (owner : checkTokenAccount wallet quote user token initial = .ok () checked)
    (firstRoom : StackRoom initial 8)
    (first : convert data rd vd live initial = .ok (amount,minimum,held,total,burn) prepared)
    (span : ∀ off : UInt64, off.toNat ≤ 88 → (buf + off).toNat + 8 ≤ STACK_MEM_HI.toNat)
    (middle : prepare buf wallet va quote dex token core market prepared = .ok () s)
    (room : StackRoom s 8)
    (bounds : ∀ a ∈ [dex,wallet], (a + (ABI.accDataOffset + 64)).toNat + 8 ≤ 2^64)
    (account : ∀ a ∈ [dex,wallet], ∀ x, inSpan (a + (ABI.accDataOffset + 64)) 8 x → ACC_MEM_LO ≤ x)
    (second : redeem wallet dex token userShares shares user launch vp vault receipt auth
      portfolio buf header vd rd amount minimum burn total live held needs s = .ok () t) :
    let nav := (s.readU64 (portfolio + 88)).toNat + (s.readU64 (portfolio + 16)).toNat
    let converted := (initial.readU64 (data + 1)).toNat * (initial.readU64 (rd + 72)).toNat / live.toNat
    let paid := converted * nav / (initial.readU64 (vd + 152)).toNat
    readPubkey initial quote.keyPtr = readPubkey initial wallet.dataPtr ∧
    readPubkey initial user.keyPtr = readPubkey initial (wallet.dataPtr + 32) ∧
    0 < converted ∧ (initial.readU64 (data + 9)).toNat ≤ paid ∧
    balance t wallet = balance initial wallet + paid := by
  have stable : balance s wallet = balance initial wallet := by
    unfold balance
    apply congrArg UInt64.toNat
    apply readU64_eq_of_memEqRange (bounds wallet (by simp))
    intro x h
    have hx := account wallet (by simp) x h
    exact (prepare_frame _ _ _ _ _ _ _ _ _ _ span middle x hx).trans
      (conversion_frame _ _ _ _ _ _ _ _ _ _ _ firstRoom first x hx)
  obtain ⟨mint,walletOwner⟩ := token_owner _ _ _ _ _ _ owner
  exact ⟨mint,walletOwner,redemption_quote wallet dex token userShares shares user launch vp vault
    receipt auth portfolio buf header vd rd data amount minimum burn total live held needs initial
    prepared s t firstRoom.1 first room (bounds dex (by simp)) (account dex (by simp)) stable second⟩

-- SOL500.lean.inc lines 723-759
theorem unlock_written (launch custody userShares shares auth : AccountView) (s t : SvmState)
    (ok : afterVault launch custody userShares shares auth s = .ok () t) :
    ∃ u v now, mintPhase launch custody userShares shares auth s = .ok () u ∧ unixNow u = .ok now v ∧
      (t.readU64 (launch.dataPtr + 336)).toNat = now.toNat + 604800 := by
  unfold afterVault at ok
  obtain ⟨_,_,step1,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,_,step2,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨_,_,step3,h3⟩ := (bind_ok_iff ..).mp h2
  obtain ⟨_,_,step4,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨_,_,step5,h5⟩ := (bind_ok_iff ..).mp h4
  obtain ⟨_,_,step6,h6⟩ := (bind_ok_iff ..).mp h5
  obtain ⟨_,_,step7,h7⟩ := (bind_ok_iff ..).mp h6
  obtain ⟨_,_,step8,h8⟩ := (bind_ok_iff ..).mp h7
  obtain ⟨_,_,step9,h9⟩ := (bind_ok_iff ..).mp h8
  obtain ⟨_,_,step10,h10⟩ := (bind_ok_iff ..).mp h9
  obtain ⟨_,_,step11,h11⟩ := (bind_ok_iff ..).mp h10
  obtain ⟨_,u,step12,h12⟩ := (bind_ok_iff ..).mp h11
  obtain ⟨now,v,clock,h13⟩ := (bind_ok_iff ..).mp h12
  obtain ⟨_,_,add,h14⟩ := (bind_ok_iff ..).mp h13
  obtain ⟨_,_,store,ret⟩ := (bind_ok_iff ..).mp h14
  cases ret
  refine ⟨u,v,now,?_,clock,?_⟩
  · unfold mintPhase
    refine (bind_ok_iff ..).mpr ⟨_,_,step1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step7,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step8,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step9,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step10,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,step11,?_⟩
    exact step12
  rw [(storeU64_ok_iff ..).mp store, readU64_writeU64_same']
  exact (checkedAdd64_exact_spec _ _ _ _ _ add).2.2.1

-- SOL500.lean.inc lines 761-772
theorem graduated_wait (launch custody userShares shares auth : AccountView) (r : Ptr)
    (s t later result : SvmState)
    (activation : afterVault launch custody userShares shares auth s = .ok () t)
    (preserved : later.readU64 (launch.dataPtr + 336) = t.readU64 (launch.dataPtr + 336))
    (gate : clockGate launch.dataPtr r true later = .ok () result) :
    ∃ u v atGraduation atRelease, mintPhase launch custody userShares shares auth s = .ok () u ∧
      unixNow u = .ok atGraduation v ∧ unixNow later = .ok atRelease result ∧
      atGraduation.toNat + 604800 ≤ atRelease.toNat := by
  obtain ⟨u,v,g,mint,clock,setTime⟩ := unlock_written _ _ _ _ _ _ _ activation
  obtain ⟨n,read,le⟩ := release_time _ _ _ _ _ gate
  simp only [ite_true, preserved, setTime] at le
  exact ⟨u,v,g,n,mint,clock,read,le⟩

-- SOL500.lean.inc lines 780-808
theorem receipt_after_release (h r : Ptr) (active : Bool) (p a left due delta paid : UInt64)
    (s u t : SvmState) (prior : (s.readU64 (r + 80)).toNat = p.toNat / 20)
    (math : lotMath r p a active s = .ok (left,due,delta,paid) u)
    (writes : writeRelease h r active left due delta u = .ok () t)
    (fits : r.toNat + 88 ≤ 2^64) :
    (t.readU64 (r + 80)).toNat = (t.readU64 (r + 72)).toNat / 20 ∧
    (t.readU64 (r + 72)).toNat + a.toNat = p.toNat ∧
    (t.readU64 (r + 80)).toNat + delta.toNat = p.toNat / 20 ∧
    paid.toNat = a.toNat + (if active then delta.toNat else 0) := by
  obtain ⟨_,principal,eq,total,payout⟩ := release_split _ _ _ _ _ _ _ _ _ _ prior math
  have post : ∃ v : SvmState, t = (v.writeU64 (r + 72) left).writeU64 (r + 80) due := by
    unfold writeRelease at writes
    split at writes
    · obtain ⟨_,_,_,h1⟩ := (bind_ok_iff ..).mp writes
      obtain ⟨_,_,_,h2⟩ := (bind_ok_iff ..).mp h1
      obtain ⟨_,v,_,h3⟩ := (bind_ok_iff ..).mp h2
      obtain ⟨_,_,a1,a2⟩ := (bind_ok_iff ..).mp h3
      cases a1
      cases a2
      exact ⟨v,rfl⟩
    · obtain ⟨_,_,a1,a2⟩ := (bind_ok_iff ..).mp writes
      cases a1
      cases a2
      exact ⟨u,rfl⟩
  obtain ⟨v,et⟩ := post
  rw [et,readU64_writeU64_same',readU64_writeU64_disjoint_span,
    readU64_writeU64_same']
  · exact ⟨eq,principal,total,payout⟩
  all_goals simp [spansDisjoint, UInt64.toNat_add] <;> omega
