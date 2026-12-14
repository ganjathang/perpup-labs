-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 2b4510f4a8ca5e21b504be3e79b94779d62b49ed99faddb7e9e8e6241d252ce6

-- Credit.lean.inc lines 49-60
private theorem owned_read {a p n s t} (ok : owned a p n s = .ok () t) :
    readPubkey s a.ownerPtr = readPubkey s p.keyPtr ∧ t = s := by
  unfold owned at ok
  obtain ⟨_,u,k,h⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨eb,eu⟩ := (pubkeyEq_ok_iff ..).mp k
  subst u
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨yes,ev⟩ := (require_ok_iff ..).mp g
  subst v
  obtain ⟨_,_,a,b⟩ := (bind_ok_iff ..).mp h
  cases a
  exact ⟨of_decide_eq_true (eb.symm.trans yes), ((require_ok_iff ..).mp b).2⟩

-- Credit.lean.inc lines 62-75
private theorem token_read {a m u p s t} (ok : checkTokenAccount a m u p s = .ok () t) : t = s := by
  unfold checkTokenAccount at ok
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp ok
  have e := (owned_read g).2
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  have e := (matching _ _ _ _ g).2
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  have e := (matching _ _ _ _ g).2
  subst v
  obtain ⟨_,_,a,b⟩ := (bind_ok_iff ..).mp h
  cases a
  exact ((require_ok_iff ..).mp b).2

-- Credit.lean.inc lines 77-114
theorem authenticated {r s t} (ok : signedRoute r s = .ok () t) :
    t = s ∧ Identity r s ∧ checkTokenAccount r.wallet r.quote r.user r.token s = .ok () s := by
  unfold signedRoute authenticate at ok
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp ok
  cases a
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  have e := ((require_ok_iff ..).mp g).2
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨recKey,e⟩ := matching _ _ _ _ g
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨program,e⟩ := owned_read g
  subst v
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  have e := ((require_ok_iff ..).mp g).2
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨vault,e⟩ := matching _ _ _ _ g
  subst v
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨authority,e⟩ := matching _ _ _ _ g
  subst v
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,v,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨sig,e⟩ := (require_ok_iff ..).mp g
  subst v
  obtain ⟨_,v,lp,w⟩ := (bind_ok_iff ..).mp h
  have e := token_read lp
  subst v
  have e := token_read w
  subst t
  obtain ⟨shares,owner⟩ := token_owner _ _ _ _ _ _ lp
  exact ⟨rfl,⟨bne_iff_ne.mp sig,recKey,program,vault,authority,shares,owner,
    token_owner _ _ _ _ _ _ w⟩,w⟩

-- Credit.lean.inc lines 137-140
private theorem off_bound {b : Ptr} (h : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (i : UInt64) (hi : i.toNat ≤ 88) : b.toNat + i.toNat + 8 ≤ 2^64 := by
  have : STACK_MEM_HI.toNat ≤ 2^64 := by decide
  omega

-- Credit.lean.inc lines 142-153
private theorem mul_frame {a d q n s t} (room : StackRoom s 8)
    (ok : mulDiv64 a d n s = .ok q t) {b : Ptr}
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat) (lo : s.stackSp ≤ b)
    (i : UInt64) (h : i.toNat ≤ 88) :
    t.readU64 (b+i) = s.readU64 (b+i) := by
  have hb := off_bound hi i h
  have he : (b+i).toNat = b.toNat + i.toNat := u64_add_toNat_noWrap (by omega)
  apply readU64_eq_of_memEqRange (by rw [he]; omega)
  intro x hx
  apply (mulDiv64_ok_spec _ _ _ _ _ _ room.1 ok).2.2.2 x
  exact Or.inr (UInt64.le_iff_toNat_le.mpr
    (Nat.le_trans (UInt64.le_iff_toNat_le.mp lo) (by unfold inSpan at hx; rw [he] at hx; omega)))

-- Credit.lean.inc lines 155-199
theorem table_built {r : Route} {b data live amount minimum held total burn s u v w}
    (seed : seedTable b r.vault r.receipt r.authority r.dex r.portfolio s = .ok () u)
    (room : StackRoom u 8) (lo : u.stackSp = b) (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (first : convert data r.receipt.dataPtr r.vault.dataPtr live u =
      .ok (amount,minimum,held,total,burn) v)
    (middle : prepare b r.wallet r.va r.quote r.pool r.token r.core r.market v = .ok () w) :
    Table r b w ∧ w.stackSp ≤ b := by
  unfold convert at first
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp first
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,z,g,h⟩ := (bind_ok_iff ..).mp h
  have ez := ((require_ok_iff ..).mp g).2
  subst z
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,_,mul,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,z,g,ret⟩ := (bind_ok_iff ..).mp h
  have ez := ((require_ok_iff ..).mp g).2
  subst z
  cases ret
  have preserve := mul_frame room mul hi (by rw [lo]; exact UInt64.le_refl _)
  have sp := (mulDiv64_ok_spec _ _ _ _ _ _ room.1 mul).2.2.1
  have less : v.stackSp ≤ b := by
    rw [← lo]
    rcases sp with e|e
    · rw [e]; exact UInt64.le_refl _
    · rw [e]
      have h8 : (8 : UInt64) ≤ u.stackSp := UInt64.le_iff_toNat_le.mpr room.1
      apply UInt64.le_iff_toNat_le.mpr
      rw [UInt64.toNat_sub_of_le _ _ h8]
      omega
  unfold seedTable storeU64 rawStoreU64 at seed
  simp only [Bind.bind,SolanaM.bind] at seed
  cases seed
  unfold prepare storeU64 rawStoreU64 at middle
  simp only [Bind.bind,SolanaM.bind] at middle
  cases middle
  refine ⟨?_,less⟩
  unfold Table
  simp (disch := first | decide | exact off_bound hi _ (by decide)) only
    [readU64_writeU64_same', readU64_writeU64_field_disj, preserve, and_self]

-- Credit.lean.inc lines 215-234
private theorem next_forward {b m i off mo io w sg k s t a}
    (read : SvmState.readU64 s (b+off) = a)
    (mb : (m+mo).toNat + 16 ≤ b.toNat) (ib : (i+io).toNat + 56 ≤ b.toNat)
    (ok : forward b m i off mo io w sg k s = .ok () t) :
    ∃ u v, writeMeta (m+mo) a w sg s = .ok () u ∧
      writeAccountInfo (i+io) a u = .ok () v ∧
      (∀ x, b ≤ x → v.mem x = s.mem x) ∧ k v = .ok () t := by
  unfold forward at ok
  obtain ⟨_,_,a0,h⟩ := (bind_ok_iff ..).mp ok
  cases a0
  obtain ⟨_,u,mr,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,v,info,tail⟩ := (bind_ok_iff ..).mp h
  subst a
  refine ⟨u,v,mr,info,?_,tail⟩
  have hb := UInt64.toNat_lt b
  obtain ⟨_,_,_,_,_,_,_,fm⟩ := writeMeta_ok_spec _ _ _ _ _ _ (by omega) mr
  obtain ⟨_,_,_,_,_,_,_,_,_,_,_,fi⟩ := writeAccountInfo_ok_spec _ _ _ _ (by omega) info
  intro x hx
  have lx := UInt64.le_iff_toNat_le.mp hx
  exact (fi x (by unfold inSpanNat; omega)).trans (fm x (by unfold inSpanNat; omega))

-- Credit.lean.inc lines 270-302
private theorem resolved {b p k t} (xs : List Row)
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat) (fit : p.toNat + 1152 ≤ b.toNat)
    (s : SvmState)
    (spec : ∀ x ∈ xs, x.off.toNat ≤ 88 ∧ x.mo.toNat ≤ 176 ∧ x.io.toNat ≤ 616 ∧
      s.readU64 (b+x.off) = x.account)
    (ok : viaTable b (p+40) (p+232) k xs s = .ok () t) :
    direct (p+40) (p+232) k xs s = .ok () t := by
  induction xs generalizing s with
  | nil => exact ok
  | cons x xs ih =>
    obtain ⟨_,hm,hi',rd⟩ := spec x (by simp)
    have top := UInt64.toNat_lt b
    have c1 : (40 : UInt64).toNat = 40 := rfl
    have c2 : (232 : UInt64).toNat = 232 := rfl
    have mb : (p+40+x.mo).toNat + 16 ≤ b.toNat := by
      have j : (p+40).toNat = p.toNat + 40 := u64_add_toNat_noWrap (by omega)
      rw [u64_add_toNat_noWrap (by omega)]; omega
    have ib : (p+232+x.io).toNat + 56 ≤ b.toNat := by
      have j : (p+232).toNat = p.toNat + 232 := u64_add_toNat_noWrap (by omega)
      rw [u64_add_toNat_noWrap (by omega)]; omega
    rw [viaTable] at ok
    obtain ⟨u,v,mr,info,frame,tail⟩ := next_forward rd mb ib ok
    rw [direct]
    refine (bind_ok_iff ..).mpr ⟨(),u,mr,(bind_ok_iff ..).mpr ⟨(),v,info,ih v ?_ tail⟩⟩
    intro y hy
    obtain ⟨ho,hm,hi',eq⟩ := spec y (List.mem_cons_of_mem _ hy)
    refine ⟨ho,hm,hi',Eq.trans ?_ eq⟩
    have bound := off_bound hi y.off ho
    have he : (b+y.off).toNat = b.toNat + y.off.toNat := u64_add_toNat_noWrap (by omega)
    apply readU64_eq_of_memEqRange (by omega)
    intro z hz
    unfold inSpan at hz
    exact frame z (UInt64.le_iff_toNat_le.mpr (by omega))

-- Credit.lean.inc lines 321-357
theorem cpi_roles {r b n needs s t} (table : Table r b s)
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (room : 1152 ≤ s.stackSp.toNat) (lo : s.stackSp ≤ b)
    (ok : invokeVault r.launch r.vp b 3 n needs 0 s = .ok () t) :
    Wire r n needs s t := by
  unfold invokeVault at ok
  obtain ⟨p,u,a,h⟩ := (bind_ok_iff ..).mp ok
  refine ⟨p,u,a,?_⟩
  obtain ⟨eq,eu⟩ := (stackAlloc_ok_iff ..).mp a
  change p = s.stackSp - 1152 at eq
  have fit : p.toNat + 1152 ≤ b.toNat := by
    have large : (1152 : UInt64) ≤ s.stackSp := UInt64.le_iff_toNat_le.mpr room
    have c : (1152 : UInt64).toNat = 1152 := rfl
    rw [eq, UInt64.toNat_sub_of_le _ _ large]
    have := UInt64.le_iff_toNat_le.mp lo
    omega
  obtain ⟨_,_,read,h⟩ := (bind_ok_iff ..).mp h
  cases read
  obtain ⟨_,_,read,h⟩ := (bind_ok_iff ..).mp h
  cases read
  obtain ⟨_,z,g,h⟩ := (bind_ok_iff ..).mp h
  have e := ((require_ok_iff ..).mp g).2
  subst z
  apply resolved _ hi fit
  · intro x hx
    have table : Table r b u := by subst u; exact table
    unfold Table at table
    obtain ⟨t0,t1,t2,t3,t4,t5,t6,t7,t8,t9,t10,t11⟩ := table
    have member : x ∈ rows r true := by
      cases needs
      · exact List.mem_append_left _ (by simpa [rows] using hx)
      · exact hx
    simp only [rows, ite_true, List.cons_append, List.nil_append, List.mem_cons,
      List.not_mem_nil, or_false] at member
    rcases member with rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl <;>
      exact ⟨by dsimp only; decide,by dsimp only; decide,by dsimp only; decide,by assumption⟩
  · cases needs <;> exact h

-- Credit.lean.inc lines 415-495
private theorem split5 {r b data n u t} (ok : tail5 r b data n u = .ok () t) :
    ∃ live amount minimum held total burn initial v w,
      Path r b data n live amount minimum held total burn u initial v w t := by
  unfold tail5 at ok
  obtain ⟨_,_,p1,h⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,_,p2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,p3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,p4,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,initial,p5,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨live,_,p6,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,q,p7,h⟩ := (bind_ok_iff ..).mp h
  cases p6
  have eq := ((require_ok_iff ..).mp p7).2
  subst q
  obtain ⟨_,_,a1,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a4,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a5,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a6,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a7,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a8,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a9,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a10,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a11,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,checked,a12,h⟩ := (bind_ok_iff ..).mp h
  have auth : signedRoute r initial = .ok () checked := by
    unfold signedRoute authenticate
    refine (bind_ok_iff ..).mpr ⟨_,_,a1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a7,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a8,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a9,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a10,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,a11,?_⟩
    exact a12
  have stay := (authenticated auth).1
  subst checked
  obtain ⟨amount,_,c1,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨minimum,_,c2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,c3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨held,_,c4,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨total,_,c5,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨burn,_,c6,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,v,c7,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d1,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d4,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d5,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,d6,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,w,d7,h⟩ := (bind_ok_iff ..).mp h
  refine ⟨_,amount,minimum,held,total,burn,initial,v,w,⟨?_,?_,auth,?_,?_,h⟩⟩
  · unfold seedTable
    refine (bind_ok_iff ..).mpr ⟨_,_,p1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,p2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,p3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,p4,?_⟩
    exact p5
  · rfl
  · unfold convert
    refine (bind_ok_iff ..).mpr ⟨_,_,c1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c6,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,c7,?_⟩
    rfl
  · unfold prepare
    refine (bind_ok_iff ..).mpr ⟨_,_,d1,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,d2,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,d3,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,d4,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,d5,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,d6,?_⟩
    exact d7

-- Credit.lean.inc lines 506-508
private theorem eq5 (l program data has) :
    settleVault l program data 5 has = routed l program has data := by
  rfl

-- Credit.lean.inc lines 515-518
private theorem bind_choice {α β : Type} (p : Prop) [Decidable p]
    (x y : SolanaM α) (f : α → SolanaM β) :
    ((if p then x else y) >>= f) = if p then x >>= f else y >>= f := by
  by_cases h : p <;> simp only [h,ite_true,ite_false]

-- Credit.lean.inc lines 520-532
theorem from_handler {l program data has s t}
    (ok : settleVault l program data 5 has s = .ok () t) :
    ∃ r n b u live amount minimum held total burn initial v w,
      route l program has s = .ok (r,n,b) u ∧
      Path r b data n live amount minimum held total burn u initial v w t := by
  have eq : settleVault l program data 5 has =
      (route l program has >>= fun result => tail5 result.1 result.2.2 data result.2.1) := by
    rw [eq5]
    simp only [route, routed, bind_assoc, pure_bind, bind_choice]
  rw [eq] at ok
  obtain ⟨⟨r,n,b⟩,u,parsed,tail⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨live,a,m,h,d,burn,initial,v,w,path⟩ := split5 tail
  exact ⟨r,n,b,u,live,a,m,h,d,burn,initial,v,w,parsed,path⟩

-- Credit.lean.inc lines 541-570
theorem dispatch5 {input s t count l ix program parsed}
    (ok : dispatch input s = .ok () t)
    (accounts : Input.parseIxOnly input s = .ok (count,l,ix,program) parsed)
    (op : parsed.mem ix.ptr = 5) :
    ix.len = 17 ∧ (count = 18 ∨ count = 17) ∧
    ∃ last u, checkDistinctAccounts l count parsed = .ok last u ∧
      settleVault l program ix.ptr 5 (count >= 18) u = .ok () t := by
  unfold dispatch at ok
  obtain ⟨_,_,p,h⟩ := (bind_ok_iff ..).mp ok
  rw [accounts] at p
  cases p
  obtain ⟨_,z,g,h⟩ := (bind_ok_iff ..).mp h
  have ez := ((require_ok_iff ..).mp g).2
  subst z
  obtain ⟨code,v,read,h⟩ := (bind_ok_iff ..).mp h
  have read5 : loadU8 ix.ptr 0 parsed = .ok 5 parsed := by
    unfold loadU8 rawLoadU8
    rw [UInt64.add_zero, SvmState.readU8, op]
  rw [read5] at read
  cases read
  change (do
    SolanaM.require (true && (ix.len == 17) && ((count == 18) || (true && count == 17)))
      Err.invalidInstructionData
    let _ ← checkDistinctAccounts l count
    settleVault l program ix.ptr 5 (count >= 18)) parsed = .ok () t at h
  obtain ⟨_,z,g,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨good,ez⟩ := (require_ok_iff ..).mp g
  subst z
  simp only [Bool.and_eq_true, Bool.or_eq_true, beq_iff_eq, true_and] at good
  exact ⟨good.1,good.2,(bind_ok_iff ..).mp h⟩

-- Credit.lean.inc lines 602-662
theorem sent_roles {r b data n live amount minimum held total burn u initial v w t}
    (path : Path r b data n live amount minimum held total burn u initial v w t)
    (room : StackRoom initial 8) (lo : initial.stackSp = b)
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (scratch : StackRoom w 8) (frame : BurnFrame r b amount burn total w) :
    Sent r live amount minimum held total burn n w t := by
  obtain ⟨table,sp⟩ := table_built path.seeded room lo hi path.first path.prepared
  have ok := path.redeemed
  unfold redeem at ok
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp ok
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨nav,j,add,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,_,ej⟩ := checkedAdd64_exact_spec _ _ _ _ _ add
  subst j
  obtain ⟨paid,x,mul,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,y,spl,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,z,call,tail⟩ := (bind_ok_iff ..).mp h
  have down : x.stackSp ≤ b := by
    rcases (mulDiv64_ok_spec _ _ _ _ _ _ scratch.1 mul).2.2.1 with e|e
    · rw [e]; exact sp
    · have h8 : (8 : UInt64) ≤ w.stackSp := UInt64.le_iff_toNat_le.mpr scratch.1
      rw [e,UInt64.le_iff_toNat_le,UInt64.toNat_sub_of_le _ _ h8]
      exact Nat.le_trans (Nat.sub_le ..) (UInt64.le_iff_toNat_le.mp sp)
  have pre : beforeBurn r.wallet r.pool r.portfolio.dataPtr burn total w =
      .ok (w.readU64 (r.wallet + (ABI.accDataOffset + 64)),w.readU64 (r.portfolio.dataPtr+88),
        nav,paid,x.readU64 (r.pool + (ABI.accDataOffset + 64))) x := by
    unfold beforeBurn
    iterate 3 refine (bind_ok_iff ..).mpr ⟨_,_,rfl,?_⟩
    refine (bind_ok_iff ..).mpr ⟨_,_,add,(bind_ok_iff ..).mpr ⟨_,_,mul,?_⟩⟩
    rfl
  obtain ⟨space,lower,safe⟩ := frame x y _ pre spl down
  have same (i : UInt64) (h : i.toNat ≤ 88) :
      y.readU64 (b+i) = w.readU64 (b+i) := by
    refine Eq.trans ?_ (mul_frame scratch mul hi sp i h)
    have bound := off_bound hi i h
    have he : (b+i).toNat = b.toNat + i.toNat := u64_add_toNat_noWrap (by omega)
    apply readU64_eq_of_memEqRange (by omega)
    intro q hq
    unfold inSpan at hq
    have h8 : (8 : UInt64).toNat = 8 := rfl
    exact safe q (by unfold inSpanNat; omega)
  have ready : Table r b y := by
    unfold Table at table ⊢
    simpa only [same 0 (by decide),same 8 (by decide),
      same 16 (by decide),
      same 24 (by decide),
      same 32 (by decide),
      same 40 (by decide),
      same 48 (by decide),
      same 56 (by decide),
      same 64 (by decide),
      same 72 (by decide),
      same 80 (by decide),
      same 88 (by decide)] using table
  exact ⟨_,_,nav,paid,_,x,y,z,pre,spl,cpi_roles ready hi space lower call,tail⟩

-- Credit.lean.inc lines 683-708
theorem allocation {l program has s r n b u initial}
    (ok : route l program has s = .ok (r,n,b) u)
    (seed : seedTable b r.vault r.receipt r.authority r.dex r.portfolio u = .ok () initial) :
    initial.stackSp = b ∧ ∃ pre, preAlloc l program has s = .ok (r,n) pre ∧
      (StackRoom pre 96 → b.toNat + 96 ≤ STACK_MEM_HI.toNat) := by
  have eq : route l program has = (do
      let x ← preAlloc l program has
      let p ← stackAlloc 96
      pure (x.1,x.2,p)) := by
    simp only [route,preAlloc,bind_assoc,pure_bind,bind_choice]
  rw [eq] at ok
  obtain ⟨⟨r',n'⟩,pre,parsed,h⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,_,a,ret⟩ := (bind_ok_iff ..).mp h
  cases ret
  obtain ⟨ptr,eu⟩ := (stackAlloc_ok_iff ..).mp a
  subst u
  unfold seedTable storeU64 rawStoreU64 at seed
  simp only [Bind.bind,SolanaM.bind] at seed
  cases seed
  refine ⟨rfl,pre,parsed,?_⟩
  intro room
  have enough : (96 : UInt64) ≤ pre.stackSp := UInt64.le_iff_toNat_le.mpr room.1
  have c : (96 : UInt64).toNat = 96 := rfl
  change _ = pre.stackSp - 96 at ptr
  rw [ptr,UInt64.toNat_sub_of_le _ _ enough,c,Nat.sub_add_cancel room.1]
  exact room.2

-- Credit.lean.inc lines 744-797
theorem authorized_credit {r b data n live amount minimum held total burn u initial v w t}
    (path : Path r b data n live amount minimum held total burn u initial v w t)
    (mem : MemoryConditions r b initial w) :
    CreditResult r data n live amount minimum held total burn initial w t := by
  obtain ⟨_,identity,owner⟩ := authenticated path.signed
  have span (i : UInt64) (h : i.toNat ≤ 88) :
      (b+i).toNat + 8 ≤ STACK_MEM_HI.toNat := by
    have := off_bound mem.high i h
    have hi := mem.high
    rw [u64_add_toNat_noWrap (by omega)]
    omega
  have linked := linked_credit r.wallet r.pool r.token r.lp r.shares r.user r.launch r.vp r.vault
    r.receipt r.authority r.va r.quote r.core r.market r.portfolio.dataPtr b r.launch.dataPtr
    r.vault.dataPtr r.receipt.dataPtr data amount minimum burn total live held n initial v w t initial
    owner mem.first path.first span path.prepared mem.second mem.bounds mem.accounts path.redeemed
  have delta := redemption r.wallet r.pool r.token r.lp r.shares r.user r.launch r.vp r.vault
    r.receipt r.authority r.portfolio.dataPtr b r.launch.dataPtr r.vault.dataPtr
    r.receipt.dataPtr amount minimum burn total live held n w t mem.second
    (mem.bounds r.pool (by simp)) (mem.accounts r.pool (by simp)) path.redeemed
  have stable : balance w r.pool = balance initial r.pool := by
    apply congrArg UInt64.toNat
    apply readU64_eq_of_memEqRange (mem.bounds r.pool (by simp))
    intro x h
    have hx := mem.accounts r.pool (by simp) x h
    exact (prepare_frame _ _ _ _ _ _ _ _ _ _ span path.prepared x hx).trans
      (conversion_frame _ _ _ _ _ _ _ _ _ _ _ mem.first path.first x hx)
  have first := path.first
  unfold convert at first
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp first
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,z,g,h⟩ := (bind_ok_iff ..).mp h
  have ez := ((require_ok_iff ..).mp g).2
  subst z
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,_,a,h⟩ := (bind_ok_iff ..).mp h
  cases a
  obtain ⟨_,_,mul,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,_,ret⟩ := (bind_ok_iff ..).mp h
  cases ret
  have formula := (mulDiv64_ok_spec _ _ _ _ _ _ mem.first.1 mul).2.1
  dsimp only at linked delta
  rw [← formula] at linked
  obtain ⟨mint,user,positive,limit,creditEq⟩ := linked
  obtain ⟨_,_,debit,capital,zero⟩ := delta
  rw [stable] at debit
  refine ⟨identity,rfl,rfl,rfl,rfl,formula,positive,creditEq,limit,debit,capital,zero,?_,?_⟩
  · intro paid aliasEq
    rw [aliasEq] at creditEq
    omega
  · rintro ⟨key,m,o⟩
    exact ⟨key,m.trans mint.symm,o.trans user.symm⟩

-- Credit.lean.inc lines 799-819
theorem dispatch_credit {input s t count l ix program parsed}
    (ok : dispatch input s = .ok () t)
    (accounts : Input.parseIxOnly input s = .ok (count,l,ix,program) parsed)
    (op : parsed.mem ix.ptr = 5) :
    ix.len = 17 ∧ (count = 18 ∨ count = 17) ∧
    ∃ last entry r n b u live amount minimum held total burn initial v w,
      checkDistinctAccounts l count parsed = .ok last entry ∧
      route l program (count >= 18) entry = .ok (r,n,b) u ∧
      Path r b ix.ptr n live amount minimum held total burn u initial v w t ∧
      Identity r initial ∧ initial.stackSp = b ∧
      (∃ pre, preAlloc l program (count >= 18) entry = .ok (r,n) pre ∧
        (StackRoom pre 96 → b.toNat + 96 ≤ STACK_MEM_HI.toNat)) ∧
      (MemoryConditions r b initial w →
        CreditResult r ix.ptr n live amount minimum held total burn initial w t ∧
        (BurnFrame r b amount burn total w → Sent r live amount minimum held total burn n w t)) := by
  obtain ⟨len,arity,last,entry,distinct,handler⟩ := dispatch5 ok accounts op
  obtain ⟨r,n,b,u,live,a,m,h,d,burn,i,v,w,routeOk,path⟩ := from_handler handler
  obtain ⟨top,space⟩ := allocation routeOk path.seeded
  exact ⟨len,arity,last,entry,r,n,b,u,live,a,m,h,d,burn,i,v,w,distinct,routeOk,
    path,(authenticated path.signed).2.1,top,space,fun mem =>
      ⟨authorized_credit path mem,sent_roles path mem.first top mem.high mem.second⟩⟩

-- Credit.lean.inc lines 903-916
theorem vault_roles {b dex pf va dest mint pool tp s t}
    (hi : b.toNat + 56 ≤ STACK_MEM_HI.toNat)
    (ok : vaultStore b dex pf va dest mint pool tp s = .ok () t) :
    vaultRead b t = .ok (dex,pf,va,dest,mint,pool,tp) t := by
  have bound (i : UInt64) (h : i.toNat ≤ 48) : b.toNat + i.toNat + 8 ≤ 2^64 := by
    have : STACK_MEM_HI.toNat ≤ 2^64 := by decide
    omega
  unfold vaultStore storeU64 rawStoreU64 at ok
  simp only [Bind.bind,SolanaM.bind] at ok
  cases ok
  unfold vaultRead loadU64 rawLoadU64
  simp (disch := first | decide | exact bound _ (by decide)) only
    [Bind.bind, SolanaM.bind, Pure.pure, SolanaM.pure,
     readU64_writeU64_same', readU64_writeU64_field_disj]

-- Credit.lean.inc lines 964-979
theorem memory_example :
    ∃ r b initial w, MemoryConditions r b initial w := by
  let r := {fixture with pool := ACC_MEM_LO + 2000, wallet := ACC_MEM_LO + 1000}
  let s := {SvmState.empty with stackSp := STACK_MEM_LO + 4096}
  refine ⟨r,STACK_MEM_LO + 4096,s,s,?_,?_,?_,?_,?_⟩
  · exact ⟨by decide,by decide⟩
  · decide
  · exact ⟨by decide,by decide⟩
  · intro a ha
    simp only [List.mem_cons,List.not_mem_nil,or_false] at ha
    rcases ha with rfl|rfl <;> decide
  · intro a ha x hx
    have low : ACC_MEM_LO ≤ a + (ABI.accDataOffset + 64) := by
      simp only [List.mem_cons,List.not_mem_nil,or_false] at ha
      rcases ha with rfl|rfl <;> decide
    exact UInt64.le_iff_toNat_le.mpr (Nat.le_trans (UInt64.le_iff_toNat_le.mp low) hx.1)
