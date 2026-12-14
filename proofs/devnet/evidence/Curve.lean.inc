-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 c1ce4558b88eda95c4dea8542349921b34bb3c4ac53754826e678346235b43fe

-- Curve.lean.inc lines 41-44
theorem rejoin (l : AccountView) (p d : Ptr) (op : UInt8) (a : Bool) (tr : AccountView) :
    tradeOrRefund l p d op a tr = joined l p d op a tr := by
  unfold tradeOrRefund joined rawLeg
  with_reducible rfl

-- Curve.lean.inc lines 57-60
theorem budget_bound (budget remaining : Nat) :
    buySpend budget remaining + charge (buySpend budget remaining) ≤ budget := by
  unfold buySpend charge
  omega

-- Curve.lean.inc lines 102-104
private theorem atomMin (a b : UInt64) :
    (min a b).toNat = min a.toNat b.toNat := by
  simp only [UInt64.min_def, Nat.min_def, UInt64.le_iff_toNat_le, apply_ite UInt64.toNat]

-- Curve.lean.inc lines 106-130
private theorem sale_tail (x : Inputs) (gross : UInt64) (s t : SvmState)
    (room : 8 ≤ s.stackSp.toNat) (ok : sellTail x gross s = .ok () t) : Sale x gross s t := by
  simp only [sellTail, show ((2 : UInt8) == 2) = true by decide,
    show ((2 : UInt8) == 3) = false by decide, Bool.false_or, ite_true] at ok
  obtain ⟨nominal,u,hf,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,v,guard,calls⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨limits,eqv⟩ := (require_ok_iff ..).mp guard
  subst v
  simp only [Bool.and_eq_true, decide_eq_true_eq] at limits
  obtain ⟨⟨⟨cap,le⟩,minimum⟩,positive⟩ := limits
  refine ⟨nominal,(if gross > 0 then min nominal (gross - 1) else 0),_,u,cap,positive,minimum,?_,?_,hf,?_⟩
  · rw [UInt64.toNat_sub_of_le _ _ le]
    exact Nat.sub_add_cancel (UInt64.le_iff_toNat_le.mp le)
  · have eq := (mulDiv64Ceil_ok_spec _ _ _ _ _ _ room hf).2.1
    change nominal.toNat = charge gross.toNat at eq
    have pos : gross > 0 := by
      by_cases z : gross = 0
      · simp [z] at positive
      · exact UInt64.lt_iff_toNat_lt.mpr (Nat.pos_of_ne_zero (fun e => z (UInt64.toNat_inj.mp e)))
    simp only [pos, ite_true, saleFee, atomMin, eq, UInt64.toNat_sub_of_le gross 1
      (show 1 ≤ gross from pos)]
    rfl
  · simp only [positive,ite_true] at calls
    unfold saleCalls
    with_reducible exact calls

-- Curve.lean.inc lines 136-180
theorem sell (x : Inputs) (s t : SvmState)
    (room : ∀ u, checkFunding x.launch.dataPtr s = .ok () u → 16 ≤ u.stackSp.toNat)
    (ok : leg x 2 false s = .ok () t) :
    x.amount ≤ x.liveSupply ∧ ∃ (gross : UInt64) (u w : SvmState),
      checkFunding x.launch.dataPtr s = .ok () u ∧ grossPrice x u = .ok gross w ∧
      gross.toNat = sellQuote x ∧ Sale x gross w t := by
  simp only [leg, rawLeg, show ((2 : UInt8) == 1) = false by decide,
    show ((2 : UInt8) == 2) = true by decide, show ((2 : UInt8) == 3) = false by decide,
    Bool.false_or, Bool.false_eq_true, ite_false, ite_true] at ok
  obtain ⟨_,u,cap,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨le,eq⟩ := (require_ok_iff ..).mp cap
  subst u
  refine ⟨of_decide_eq_true le,?_⟩
  obtain ⟨_,st,check,h2⟩ := (bind_ok_iff ..).mp h1
  have safe := room st check
  split at h2
  · next full =>
    obtain ⟨g,w,pr,tail⟩ := (bind_ok_iff ..).mp h2
    obtain ⟨eg,ew⟩ := (pure_ok_iff ..).mp pr
    subst g w
    refine ⟨x.realQuote,st,st,check,?_,by simp [sellQuote,eq_of_beq full],?_⟩
    · simp [grossPrice,eq_of_beq full]
    · apply sale_tail x _ st t (by omega)
      simpa only [sellTail, show ((2 : UInt8) == 2) = true by decide,
        show ((2 : UInt8) == 3) = false by decide, Bool.false_or, ite_true] using tail
  · next portion =>
    obtain ⟨d,v,add,h3⟩ := (bind_ok_iff ..).mp h2
    obtain ⟨g,w,price,tail⟩ := (bind_ok_iff ..).mp h3
    obtain ⟨_,_,den,ev⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
    subst v
    obtain ⟨_,eq,step,_⟩ := mulDiv64_ok_spec _ _ _ _ _ _ (by omega) price
    rw [den] at eq
    have ne : x.amount ≠ x.supply := fun e => portion (by simp [e])
    refine ⟨g,st,w,check,?_,by simpa [sellQuote,ne] using eq,?_⟩
    · simp only [grossPrice,portion]
      exact (bind_ok_iff ..).mpr ⟨_,_,add,price⟩
    · have safe' : 8 ≤ w.stackSp.toNat := by
        rcases step with a | a
        · rw [a]; omega
        · rw [a, UInt64.toNat_sub_of_le st.stackSp 8 (by change 8 ≤ st.stackSp.toNat; omega)]
          change 8 ≤ st.stackSp.toNat - 8
          omega
      apply sale_tail x _ w t safe'
      simpa only [sellTail, show ((2 : UInt8) == 2) = true by decide,
        show ((2 : UInt8) == 3) = false by decide, Bool.false_or, ite_true] using tail

-- Curve.lean.inc lines 208-231
private theorem purchase_tail (x : Inputs) (spend : UInt64) (s t : SvmState)
    (bound : spend.toNat + charge spend.toNat ≤ x.amount.toNat)
    (room : 8 ≤ s.stackSp.toNat)
    (post : ∀ n o u, Priced x spend n o s u → 8 ≤ u.stackSp.toNat)
    (ok : buyTail x spend s = .ok () t) : Purchase x spend s t := by
  simp only [buyTail,ite_true] at ok
  obtain ⟨n,a,add,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,_,sum,ea⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
  subst a
  obtain ⟨o,b,price,h2⟩ := (bind_ok_iff ..).mp h1
  obtain ⟨_,c,guard,h3⟩ := (bind_ok_iff ..).mp h2
  obtain ⟨limits,ec⟩ := (require_ok_iff ..).mp guard
  subst c
  simp only [Bool.and_eq_true, decide_eq_true_eq] at limits
  obtain ⟨⟨positive,small⟩,minimum⟩ := limits
  obtain ⟨_,u,pay,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨fee,v,hf,calls⟩ := (bind_ok_iff ..).mp h4
  have reached : Priced x spend n o s u := ⟨b,add,price,positive,small,minimum,pay⟩
  have eq : fee.toNat = charge spend.toNat :=
    (mulDiv64Ceil_ok_spec _ _ _ _ _ _ (post n o u reached) hf).2.1
  refine ⟨n,o,fee,u,v,reached,sum,(mulDiv64_ok_spec _ _ _ _ _ _ room price).2.1,
    eq,by rw [eq]; exact bound,hf,?_⟩
  unfold buyCalls
  with_reducible exact calls

-- Curve.lean.inc lines 241-303
theorem buy (x : Inputs) (activate : Bool) (s t : SvmState)
    (room : ∀ a, Admitted x s a → 16 ≤ a.stackSp.toNat)
    (endless : ∀ g b u, Funded x g b s u → loadU64 x.launch.dataPtr deadline u = .ok 0 u)
    (post : ∀ g b u n o v, Funded x g b s u →
      Priced x (min b (g - x.realQuote)) n o u v → 8 ≤ v.stackSp.toNat)
    (ok : leg x 1 activate s = .ok () t) :
    ∃ (target budget spend : UInt64) (u : SvmState),
      Funded x target budget s u ∧
      spend.toNat = buySpend x.amount.toNat (target.toNat - x.realQuote.toNat) ∧
      x.realQuote.toNat + spend.toNat ≤ target.toNat ∧
      (activate = true ↔ x.realQuote.toNat + spend.toNat = target.toNat) ∧
      Purchase x spend u t := by
  simp only [leg, rawLeg, show ((1 : UInt8) == 1) = true by decide, ite_true] at ok
  obtain ⟨_,b,admit,h1⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,a,check,h2⟩ := (bind_ok_iff ..).mp h1
  have entry : Admitted x s a := ⟨b,admit,check⟩
  obtain ⟨g,c,read,h3⟩ := (bind_ok_iff ..).mp h2
  have ec : c = a := by cases read; rfl
  subst c
  obtain ⟨_,d,guard,h4⟩ := (bind_ok_iff ..).mp h3
  obtain ⟨lim,ed⟩ := (require_ok_iff ..).mp guard
  subst d
  have lt : x.realQuote < g := of_decide_eq_true lim
  obtain ⟨q,u,computeBudget,h5⟩ := (bind_ok_iff ..).mp h4
  have funded : Funded x g q s u := ⟨a,entry,read,lt,computeBudget⟩
  have safe := room a entry
  obtain ⟨_,eq,step,_⟩ := mulDiv64_ok_spec _ _ _ _ _ _ (by omega) computeBudget
  change q.toNat = x.amount.toNat * 10000 / 10095 at eq
  have safe' : 8 ≤ u.stackSp.toNat := by
    rcases step with r | r
    · rw [r]; omega
    · rw [r, UInt64.toNat_sub_of_le a.stackSp 8 (by change 8 ≤ a.stackSp.toNat; omega)]
      change 8 ≤ a.stackSp.toNat - 8
      omega
  let m := min q (g - x.realQuote)
  have diff := UInt64.toNat_sub_of_le g x.realQuote (UInt64.le_iff_toNat_le.mpr
    (Nat.le_of_lt (UInt64.lt_iff_toNat_lt.mp lt)))
  have exactSpend : m.toNat = buySpend x.amount.toNat (g.toNat - x.realQuote.toNat) := by
    rw [show m = min q (g - x.realQuote) from rfl, atomMin,eq,diff]; rfl
  have bound : m.toNat + charge m.toNat ≤ x.amount.toNat := by
    rw [exactSpend]; apply budget_bound
  have lt' := UInt64.lt_iff_toNat_lt.mp lt
  have within : x.realQuote.toNat + m.toNat ≤ g.toNat := by
    rw [exactSpend]; unfold buySpend; omega
  refine ⟨g,q,m,u,funded,exactSpend,within,?_⟩
  have finish := purchase_tail x m u t bound safe' (fun n o v => post g q u n o v funded)
  split at h5
  · next active =>
    obtain ⟨_,w,guard2,tail⟩ := (bind_ok_iff ..).mp h5
    obtain ⟨filled,ew⟩ := (require_ok_iff ..).mp guard2
    subst w
    have same : m = g - x.realQuote := eq_of_beq filled
    exact ⟨iff_of_true active (by rw [same,diff]; omega),finish tail⟩
  · next inactive =>
    obtain ⟨limit,w,dl,h6⟩ := (bind_ok_iff ..).mp h5
    rw [endless g q u funded] at dl
    cases dl
    simp only [beq_self_eq_true,ite_true] at h6
    obtain ⟨_,z,guard2,tail⟩ := (bind_ok_iff ..).mp h6
    obtain ⟨unfilled,ez⟩ := (require_ok_iff ..).mp guard2
    subst z
    have small : m.toNat < (g - x.realQuote).toNat := UInt64.lt_iff_toNat_lt.mp (of_decide_eq_true unfilled)
    exact ⟨iff_of_false inactive (by rw [diff] at small; omega),finish tail⟩

-- Curve.lean.inc lines 306-314
theorem sell_minimum (x : Inputs) (s t : SvmState)
    (room : ∀ u, checkFunding x.launch.dataPtr s = .ok () u → 16 ≤ u.stackSp.toNat)
    (tooHigh : sellQuote x - saleFee (sellQuote x) < x.minimum.toNat) :
    leg x 2 false s ≠ .ok () t := by
  intro ok
  obtain ⟨_,g,_,_,_,_,eq,_,f,n,_,_,_,mn,splitQuote,fee,_⟩ := sell x s t room ok
  have limit := UInt64.le_iff_toNat_le.mp mn
  rw [← eq, ← fee] at tooHigh
  omega

-- Curve.lean.inc lines 316-332
theorem buy_minimum (x : Inputs) (activate : Bool) (s t : SvmState)
    (room : ∀ a, Admitted x s a → 16 ≤ a.stackSp.toNat)
    (endless : ∀ g b u, Funded x g b s u → loadU64 x.launch.dataPtr deadline u = .ok 0 u)
    (post : ∀ g b u n o v, Funded x g b s u →
      Priced x (min b (g - x.realQuote)) n o u v → 8 ≤ v.stackSp.toNat)
    (tooHigh : ∀ g b u, Funded x g b s u →
      let spend := buySpend x.amount.toNat (g.toNat - x.realQuote.toNat)
      spend * x.vShares.toNat / (x.vQuote.toNat + spend) < x.minimum.toNat) :
    leg x 1 activate s ≠ .ok () t := by
  intro ok
  obtain ⟨g,b,m,u,funded,amount,_,_,n,o,_,_,_,priced,sum,output,_⟩ :=
    buy x activate s t room endless post ok
  obtain ⟨_,_,_,_,_,mn,_⟩ := priced
  have high := tooHigh g b u funded
  dsimp only at high
  rw [← amount, ← sum, ← output] at high
  exact Nat.not_lt_of_ge (UInt64.le_iff_toNat_le.mp mn) high

-- Curve.lean.inc lines 336-347
theorem sale_posting (gross fee net reserveBefore escrowBefore userBefore treasuryBefore
    burn sharesBefore liveBefore issuedBefore : Nat)
    (splitQuote : net + fee = gross) (backing : gross ≤ reserveBefore)
    (held : reserveBefore ≤ escrowBefore) (free : burn ≤ sharesBefore)
    (minted : sharesBefore ≤ liveBefore) (issued : liveBefore ≤ issuedBefore) :
    (userBefore + net) + (escrowBefore - gross) + (treasuryBefore + fee) =
      userBefore + escrowBefore + treasuryBefore ∧
    (escrowBefore - gross) - (reserveBefore - gross) = escrowBefore - reserveBefore ∧
    reserveBefore - gross + net + fee = reserveBefore ∧
    sharesBefore - burn + burn = sharesBefore ∧
    liveBefore - burn + burn = liveBefore ∧
    issuedBefore - burn + burn = issuedBefore := by omega

-- Curve.lean.inc lines 349-357
theorem buy_posting (spend fee budget reserveBefore escrowBefore userBefore treasuryBefore
    output sharesBefore liveBefore issuedBefore : Nat)
    (within : spend + fee ≤ budget) (funds : spend + fee ≤ userBefore) :
    (userBefore - (spend + fee)) + (escrowBefore + spend) + (treasuryBefore + fee) =
      userBefore + escrowBefore + treasuryBefore ∧
    escrowBefore + spend - (reserveBefore + spend) = escrowBefore - reserveBefore ∧
    budget - (spend + fee) + spend + fee = budget ∧
    liveBefore + output - (sharesBefore + output) = liveBefore - sharesBefore ∧
    issuedBefore + output - (liveBefore + output) = issuedBefore - liveBefore := by omega

-- Curve.lean.inc lines 359-362
theorem boundary_atoms :
    buySpend 100 1 = 1 ∧ charge 1 = 1 ∧ 100 - (buySpend 100 1 + charge 1) = 98 ∧
    saleFee 1 = 0 ∧ saleFee 2 = 1 ∧ 2 - saleFee 2 < 2 ∧
    buySpend 1 1 = 0 := by decide
