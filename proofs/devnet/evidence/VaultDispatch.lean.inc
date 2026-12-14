-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 6a96c910b096e685bc7a0441cb2ad3ea61697d22cc93f759f6b1c6dbd495224e

-- VaultDispatch.lean.inc lines 62-64
theorem vault_handler (input : Ptr) :
    handleWithdrawVault input = (walk input >>= body) := by
  simp only [handleWithdrawVault,walk,body,book,pay,bind_assoc,pure_bind,bind_choice]

-- VaultDispatch.lean.inc lines 66-69
private theorem step {α β : Type} {m : SolanaM α} {s s' : SvmState} {x : α}
    (h : m s = .ok x s') (f : α → SolanaM β) :
    (m >>= f) s = f x s' := by
  simp only [Bind.bind,SolanaM.bind,h]

-- VaultDispatch.lean.inc lines 76-97
theorem vault_walk {s accs}
    (valid : ValidSerializedInput s ACC_MEM_LO accs 9)
    (arity : accs.length = 11 ∨ accs.length = 12) :
    walk ACC_MEM_LO s = .ok (received accs) s := by
  unfold walk
  rw [step valid.parseIxOnly_valid]
  have passed : SolanaM.require (UInt64.ofNat accs.length >= 11 && (9 : UInt64) >= 9)
      Err.invalidInstructionData s = .ok () s := by
    rcases arity with h|h <;> rw [h] <;> rfl
  dsimp only
  rw [step passed]
  rw [step (valid.nextCursor_at (k:=0) (by omega))]
  rw [step (valid.nextCursor_at (k:=1) (by omega))]
  rw [step (valid.nextCursor_at (k:=2) (by omega))]
  rw [step (valid.nextCursor_at (k:=3) (by omega))]
  rw [step (valid.nextCursor_at (k:=4) (by omega))]
  rw [step (valid.nextCursor_at (k:=5) (by omega))]
  rw [step (valid.nextCursor_at (k:=6) (by omega))]
  rw [step (valid.nextCursor_at (k:=7) (by omega))]
  rw [step (valid.nextCursor_at (k:=8) (by omega))]
  rw [step (valid.nextCursor_at (k:=9) (by omega))]
  rfl

-- VaultDispatch.lean.inc lines 99-114
theorem vault_dispatch {s accs}
    (valid : ValidSerializedInput s ACC_MEM_LO accs 9)
    (arity : accs.length = 11 ∨ accs.length = 12)
    (opcode : s.readU8 (afterAccsPtr ACC_MEM_LO accs + 8) = 3) :
    Percolator.PercolatorVault.dispatch ACC_MEM_LO s = body (received accs) s := by
  unfold Percolator.PercolatorVault.dispatch
  rw [step valid.parseIxOnly_valid]
  dsimp only
  have guard : SolanaM.require (decide ((9 : UInt64) >= 1)) Err.invalidInstructionData s = .ok () s := rfl
  rw [step guard]
  have code : loadU8 (afterAccsPtr ACC_MEM_LO accs + 8) 0 s = .ok 3 s := by
    unfold loadU8 rawLoadU8
    rw [UInt64.add_zero,opcode]
  rw [step code]
  change handleWithdrawVault ACC_MEM_LO s = _
  rw [vault_handler,step (vault_walk valid arity)]

-- VaultDispatch.lean.inc lines 139-142
theorem core_handler (program b amount key bump trail count) :
    cpiVaultTransfer7 program b IxOp.withdrawCollateral amount key bump 1 trail count =
      packedCall program b amount key bump trail count := by
  simp only [cpiVaultTransfer7,packedCall,vaultRead,callCore,bind_assoc,pure_bind]

-- VaultDispatch.lean.inc lines 170-187
theorem core_roles (a : Received) (b payout start count) (s : SvmState)
    (fits : b.toNat + 56 ≤ STACK_MEM_HI.toNat) :
    issue a b payout start count s = explicitCall a b payout start count s := by
  have stores : ∃ t, pack a b s = .ok () t := by exact ⟨_,rfl⟩
  obtain ⟨t,packed⟩ := stores
  have loaded := vault_roles fits (show vaultStore b a.dex a.portfolio a.va a.wallet
    a.mint a.pool a.token s = .ok () t from packed)
  simp only [issue,explicitCall,core_handler,packedCall,bind_assoc]
  rw [step packed,step packed]
  have read : loadU8 a.vault.dataPtr PvOff.pdaBump t =
      .ok (t.readU8 (a.vault.dataPtr+PvOff.pdaBump)) t := rfl
  rw [step read,step read]
  by_cases small : count <= MAX_LEGS
  · have guard : SolanaM.require (count <= MAX_LEGS) PErr.invalidParams t = .ok () t :=
      (require_ok_iff ..).mpr ⟨decide_eq_true small,rfl⟩
    rw [step guard,step guard,step loaded]
  · simp only [Bind.bind,SolanaM.bind,SolanaM.require,decide_eq_false small,Bool.false_eq_true,
      ite_false,SolanaM.fail]

-- VaultDispatch.lean.inc lines 189-193
theorem withdrawal_branches (a : Received) (amount start count) :
    pay a amount start count =
    (if amount > 0 then (stackAlloc 56 >>= fun b => issue a b amount start count)
     else pvRequireExitGate a.portfolio.dataPtr amount) := by
  simp only [pay,issue,pack,vaultStore,bind_assoc]

-- VaultDispatch.lean.inc lines 218-235
theorem payout_path (a : Received) (s : SvmState) (space : RoomAfterBook a s) :
    body a s = outcome a s := by
  unfold body outcome
  cases h : book a s with
  | err e u => simp only [Bind.bind,SolanaM.bind,h]
  | ok x u =>
    obtain ⟨amount,start,count⟩ := x
    rw [step h,withdrawal_branches]
    by_cases pos : amount > 0
    · have room := space _ _ _ _ h pos
      have fits : (u.stackSp - 56).toNat + 56 ≤ STACK_MEM_HI.toNat := by
        have le : (56 : UInt64) ≤ u.stackSp := UInt64.le_iff_toNat_le.mpr room.1
        rw [UInt64.toNat_sub_of_le _ _ le,show (56 : UInt64).toNat = 56 from rfl,
          Nat.sub_add_cancel room.1]
        exact room.2
      simp only [pos,ite_true]
      exact core_roles a _ amount start count {u with stackSp := u.stackSp - 56} fits
    · simp only [pos,ite_false]

-- VaultDispatch.lean.inc lines 253-265
private theorem seed_keeps (b : Ptr) (l : AccountView) (s t : SvmState)
    (bound : b.toNat + 1152 ≤ 2 ^ 64) (ok : seedBlock b l s = .ok () t)
    (x : UInt64) (hx : x.toNat < b.toNat + 913) : t.mem x = s.mem x := by
  unfold seedBlock AccountView.readDataU8 storeU64 rawStoreU64 storeU32 rawStoreU32
    storeU8 rawStoreU8 rawLoadU8 at ok
  simp only [Bind.bind,SolanaM.bind] at ok
  cases ok
  iterate 8 rw [mem_writeU64_outside_span] <;> try (simp [inSpan, UInt64.toNat_add] <;> omega)
  rw [mem_writeU8_ne] <;> try (intro he; subst x; simp [UInt64.toNat_add] at hx; omega)
  rw [mem_writeU32_outside] <;> try (simp [inSpan, UInt64.toNat_add] <;> omega)
  iterate 8 rw [mem_writeU64_outside_span] <;> try (simp [inSpan, UInt64.toNat_add] <;> omega)
  rw [mem_writeU8_ne] <;> try (intro he; subst x; simp [UInt64.toNat_add] at hx; omega)
  rw [mem_writeU32_outside] <;> simp [inSpan, UInt64.toNat_add] <;> omega

-- VaultDispatch.lean.inc lines 280-311
theorem launch_payload {r} {b : Ptr} {amount count s pre}
    (bound : b.toNat + 1152 ≤ 2^64)
    (ok : header3 r b amount count s = .ok () pre) :
    let inv := invocation3 pre b count
    inv.progKeyPtr = r.vp.keyPtr ∧ inv.metasPtr = b+40 ∧ inv.metasLen = count ∧
    inv.dataLen = 9 ∧ pre.readU8 inv.dataPtr = 3 ∧ pre.readU64 (inv.dataPtr+1) = amount := by
  unfold header3 at ok
  obtain ⟨_,_,tag,h⟩ := (bind_ok_iff ..).mp ok
  obtain ⟨_,s2,word,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,seeds,ix⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,_,_,_,key,mp,num,ptr,len,fr⟩ :=
    writeInstruction_ok_spec _ _ _ _ _ _ _ _ (by omega) ix
  have keep : ∀ x : UInt64, b.toNat + 904 ≤ x.toNat → x.toNat < b.toNat + 913 →
      pre.mem x = s2.mem x := by
    intro x lo hi
    exact (fr x (by unfold inSpanNat; omega)).trans (seed_keeps _ _ _ _ bound seeds x hi)
  dsimp only [invocation3,decodeCpiInvocation]
  simp only [memReadU64_eq_readU64,ptr]
  refine ⟨key,mp,num,len,?_,?_⟩
  · unfold SvmState.readU8
    rw [keep _ (by simp [UInt64.toNat_add]; omega) (by simp [UInt64.toNat_add]; omega)]
    rw [(storeU64_ok_iff ..).mp word,mem_writeU64_outside_span]
    · rw [(storeU8_ok_iff ..).mp tag,u64_add_0,mem_writeU8_same]
    · simp [UInt64.toNat_add]; omega
    · simp [inSpan,UInt64.toNat_add]; omega
  · have eq : pre.readU64 (b+904+1) = s2.readU64 (b+904+1) := by
      apply readU64_eq_of_memEqRange
      · simp [UInt64.toNat_add]; omega
      intro x hx
      simp [inSpan,UInt64.toNat_add] at hx
      exact keep x (by omega) (by omega)
    rw [eq,(storeU64_ok_iff ..).mp word,readU64_writeU64_same']

-- VaultDispatch.lean.inc lines 316-331
theorem launch_split (r : Route) (b amount : UInt64) (needs : Bool) :
    direct (b+40) (b+232) (send r.launch r.vp b amount (if needs then 12 else 11)) (rows r needs) =
    (prepare3 r b amount needs >>= fun _ => syscall3 b (if needs then 12 else 11)) := by
  have eq (m i : Ptr) (k f : SolanaM Unit) (xs : List Row) :
      (direct m i k xs >>= fun _ => f) = direct m i (k >>= fun _ => f) xs := by
    induction xs with
    | nil => rfl
    | cons x xs ih => simp only [direct,bind_assoc,ih]
  unfold prepare3
  rw [eq]
  have join : send r.launch r.vp b amount (if needs then 12 else 11) =
      (header3 r b amount (if needs then 12 else 11) >>= fun _ =>
        syscall3 b (if needs then 12 else 11)) := by
    simp only [send,header3,seedBlock,syscall3,bind_assoc]
    rfl
  rw [join]

-- VaultDispatch.lean.inc lines 341-350
private theorem header_reached {m i k xs s t}
    (ok : direct m i k xs s = .ok () t) :
    ∃ u, k u = .ok () t := by
  induction xs generalizing s with
  | nil => exact ⟨s,ok⟩
  | cons x xs ih =>
    rw [direct] at ok
    obtain ⟨_,_,_,h⟩ := (bind_ok_iff ..).mp ok
    obtain ⟨_,_,_,tail⟩ := (bind_ok_iff ..).mp h
    exact ih tail

-- VaultDispatch.lean.inc lines 352-358
private theorem marshalled_count {pid mem inv inner cs}
    (h : marshalCpiCalleeStateWith pid mem inv inner = some cs) :
    (cpiCalleeAccSpecs mem inv).length = inv.metasLen.toNat := by
  have bounds := (marshalCpiCalleeStateWith_elim h).1
  cases res : resolveCpiInfos mem inv with
  | none => simp [CpiCalleeMarshalBounds,res] at bounds
  | some xs => exact (cpiCalleeAccSpecs_length res).trans (resolveCpiInfos_length res)

-- VaultDispatch.lean.inc lines 372-389
theorem keys_from_specs {r n pre cs accs len}
    (valid : ValidSerializedInput cs ACC_MEM_LO accs len)
    (matched : MatchesWire r n pre accs) : PreservesKeys r n pre cs accs := by
  intro i x row
  have eq := congrArg (fun l : List Pubkey => l[i]?) matched.1
  simp only [List.getElem?_map, row, Option.map_some] at eq
  cases h : accs[i]? with
  | none => simp [h] at eq
  | some a =>
    obtain ⟨bound,same⟩ := List.getElem?_eq_some_iff.mp h
    subst a
    have nd := List.all_eq_true.mp matched.2 _ (List.getElem_mem bound)
    have slot := valid.slotsValid i bound
    simp only [Bool.not_eq_true'] at nd
    simp only [ValidAccSlot,nd,Bool.false_eq_true,ite_false] at slot
    have k := slot.2.2.2.2.1
    simp only [h,Option.map_some,Option.some.injEq] at eq
    exact k.trans eq

-- VaultDispatch.lean.inc lines 402-432
private theorem projected {r n pre cs accs}
    (keys : PreservesKeys r n pre cs accs)
    (pid : readPubkey cs (afterAccsPtr ACC_MEM_LO accs + 8 + 9) = accKey pre r.vp) :
    BoundRoles r (received accs) pre cs ∧
    (n = true → accKey cs (accPtr ACC_MEM_LO accs 11) = accKey pre r.market) := by
  have k0 : accKey cs (accPtr ACC_MEM_LO accs 0) = accKey pre r.vault := by
    exact keys 0 ⟨0,0,0,1,0,r.vault⟩ (rfl)
  have k1 : accKey cs (accPtr ACC_MEM_LO accs 1) = accKey pre r.receipt := by
    exact keys 1 ⟨8,16,56,1,0,r.receipt⟩ (rfl)
  have k2 : accKey cs (accPtr ACC_MEM_LO accs 2) = accKey pre r.authority := by
    exact keys 2 ⟨16,32,112,1,1,r.authority⟩ (rfl)
  have k3 : accKey cs (accPtr ACC_MEM_LO accs 3) = accKey pre r.wallet := by
    exact keys 3 ⟨24,48,168,1,0,r.wallet⟩ (rfl)
  have k4 : accKey cs (accPtr ACC_MEM_LO accs 4) = accKey pre r.dex := by
    exact keys 4 ⟨32,64,224,1,0,r.dex⟩ (rfl)
  have k5 : accKey cs (accPtr ACC_MEM_LO accs 5) = accKey pre r.portfolio := by
    exact keys 5 ⟨40,80,280,1,0,r.portfolio⟩ (rfl)
  have k6 : accKey cs (accPtr ACC_MEM_LO accs 6) = accKey pre r.va := by
    exact keys 6 ⟨48,96,336,0,0,r.va⟩ (rfl)
  have k7 : accKey cs (accPtr ACC_MEM_LO accs 7) = accKey pre r.quote := by
    exact keys 7 ⟨56,112,392,0,0,r.quote⟩ (rfl)
  have k8 : accKey cs (accPtr ACC_MEM_LO accs 8) = accKey pre r.pool := by
    exact keys 8 ⟨64,128,448,1,0,r.pool⟩ (rfl)
  have k9 : accKey cs (accPtr ACC_MEM_LO accs 9) = accKey pre r.token := by
    exact keys 9 ⟨72,144,504,0,0,r.token⟩ (rfl)
  have k10 : accKey cs (accPtr ACC_MEM_LO accs 10) = accKey pre r.core := by
    exact keys 10 ⟨80,160,560,0,0,r.core⟩ (rfl)
  have k11 (h : n = true) : accKey cs (accPtr ACC_MEM_LO accs 11) = accKey pre r.market := by
    exact keys 11 ⟨88,176,616,0,0,r.market⟩ (by subst n; rfl)
  refine ⟨⟨pid,k0,k1,k2,k10,?_⟩,k11⟩
  simp only [received,List.map,k3,k4,k5,k6,k7,k8,k9]

-- VaultDispatch.lean.inc lines 437-470
theorem delivered {r amount n s pre} {b : Ptr}
    (bound : b.toNat + 1152 ≤ 2^64)
    (prepared : prepare3 r b amount n s = .ok () pre)
    (inner : VerifyCpiHandler) (cs : SvmState) :
    let inv := invocation3 pre b (if n then 12 else 11)
    let accs := cpiCalleeAccSpecs pre.mem inv
    let a := received accs
    marshalCpiCalleeStateWith (accKey pre r.vp) pre.mem inv inner = some cs →
    inv.progKeyPtr = r.vp.keyPtr ∧
    accs.length = (if n then 12 else 11) ∧
    cs.readU8 a.ix.ptr = 3 ∧ cs.readU64 (a.ix.ptr+1) = amount ∧
    Percolator.PercolatorVault.dispatch ACC_MEM_LO cs = body a cs ∧
    (RoomAfterBook a cs → Percolator.PercolatorVault.dispatch ACC_MEM_LO cs = outcome a cs) ∧
    (PreservesKeys r n pre cs accs → BoundRoles r a pre cs ∧
      (n = true → accKey cs (accPtr ACC_MEM_LO accs 11) = accKey pre r.market)) := by
  intro inv accs a marshal
  unfold prepare3 at prepared
  obtain ⟨u,h⟩ := header_reached prepared
  obtain ⟨key,_,num,len,tag,word⟩ := launch_payload bound h
  have valid := marshalCpiCalleeState_valid_input marshal
  have prog := marshalCpiCalleeState_progId marshal
  have arity : accs.length = (if n then 12 else 11) := by
    have size := marshalled_count marshal
    change inv.metasLen = _ at num
    rw [num] at size
    cases n <;> exact size
  have count : accs.length = 11 ∨ accs.length = 12 := by
    rw [arity]; split <;> simp
  change inv.dataLen = 9 at len
  rw [len] at valid prog
  obtain ⟨op,arg⟩ := copied_word _ _ _ _ _ marshal len
  have run := vault_dispatch valid count (op.trans tag)
  exact ⟨key,arity,op.trans tag,arg.trans word,run,fun room => run.trans (payout_path a cs room),
    fun keys => projected keys prog⟩

-- VaultDispatch.lean.inc lines 480-498
private theorem total_stores (r : Route) (b p amount count : UInt64) (xs : List Row)
    (s : SvmState) :
    ∃ pre, viaTable b (p+40) (p+232) (header3 r p amount count) xs s = .ok () pre := by
  induction xs generalizing s with
  | nil => exact ⟨_,rfl⟩
  | cons x xs ih =>
    rw [viaTable]
    unfold forward
    have read : loadU64 b x.off s = .ok (s.readU64 (b+x.off)) s := rfl
    rw [step read]
    have metaStep : ∃ t, writeMeta (p+40+x.mo) (s.readU64 (b+x.off)) x.writable x.signer s =
        .ok () t := ⟨_,rfl⟩
    obtain ⟨t,m⟩ := metaStep
    rw [step m]
    have infoStep : ∃ u, writeAccountInfo (p+232+x.io) (s.readU64 (b+x.off)) t = .ok () u :=
      ⟨_,rfl⟩
    obtain ⟨u,i⟩ := infoStep
    rw [step i]
    exact ih u

-- VaultDispatch.lean.inc lines 500-508
private theorem factor (b p amount count : UInt64) (r : Route) (xs : List Row) :
    viaTable b (p+40) (p+232) (send r.launch r.vp p amount count) xs =
      (viaTable b (p+40) (p+232) (header3 r p amount count) xs >>= fun _ => syscall3 p count) := by
  induction xs with
  | nil =>
    simp only [viaTable,send,header3,seedBlock,syscall3,bind_assoc]
    rfl
  | cons x xs ih =>
    simp only [viaTable,forward,bind_assoc,ih]

-- VaultDispatch.lean.inc lines 512-558
theorem launch_attempt {r b s} (amount : UInt64) (n : Bool) (table : Table r b s)
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (room : 1152 ≤ s.stackSp.toNat) (lo : s.stackSp ≤ b) :
    let p := s.stackSp - 1152
    let u := {s with stackSp := p}
    ∃ pre, p.toNat + 1152 ≤ 2^64 ∧ prepare3 r p amount n u = .ok () pre ∧
      invokeVault r.launch r.vp b 3 amount n 0 s =
        syscall3 p (if n then 12 else 11) pre := by
  intro p u
  let count : UInt64 := if n then 12 else 11
  have fit : p.toNat + 1152 ≤ b.toNat := by
    have large : (1152 : UInt64) ≤ s.stackSp := UInt64.le_iff_toNat_le.mpr room
    have c : (1152 : UInt64).toNat = 1152 := rfl
    unfold p
    rw [UInt64.toNat_sub_of_le _ _ large,c,Nat.sub_add_cancel room]
    exact UInt64.le_iff_toNat_le.mp lo
  have raw : invokeVault r.launch r.vp b 3 amount n 0 s =
      viaTable b (p+40) (p+232) (send r.launch r.vp p amount count) (rows r n) u := by
    unfold invokeVault
    have alloc : stackAlloc 1152 s = .ok p u := rfl
    have load : loadU64 b 8 u = .ok (u.readU64 (b+8)) u := rfl
    have data : AccountView.readDataU32 (u.readU64 (b+8)) 0 u =
        .ok (u.readU32 ((u.readU64 (b+8)) + (ABI.accDataOffset + 0))) u := rfl
    rw [step alloc,step load,step data]
    have guard : SolanaM.require (count <= 12) badAccount u = .ok () u := by
      unfold count
      cases n <;> rfl
    change (SolanaM.require (count <= 12) badAccount >>= _) u = _
    rw [step guard]
    unfold count
    cases n <;> rfl
  obtain ⟨pre,ok⟩ := total_stores r b p amount count (rows r n) u
  have high := b.toNat_lt
  refine ⟨pre,by omega,?_,?_⟩
  · refine resolved _ hi fit _ ?_ ok
    intro x hx
    have tu : Table r b u := table
    obtain ⟨t0,t1,t2,t3,t4,t5,t6,t7,t8,t9,t10,t11⟩ := tu
    have member : x ∈ rows r true := by
      cases n
      · exact List.mem_append_left _ (by simpa [rows] using hx)
      · exact hx
    simp only [rows,ite_true,List.cons_append,List.nil_append,List.mem_cons,
      List.not_mem_nil,or_false] at member
    rcases member with rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl|rfl <;>
      exact ⟨by dsimp only; decide,by dsimp only; decide,by dsimp only; decide,by assumption⟩
  · rw [raw,factor,step ok]

-- VaultDispatch.lean.inc lines 618-635
theorem core_wire (a : Received) (amount : UInt64) (bump : UInt8) (start count : UInt64) :
    callCore a.core a.dex a.portfolio a.va a.wallet a.mint a.pool a.token
      amount a.vault.keyPtr bump start count =
    (do
      let buf ← stackAlloc 1208
      let metas := buf + 40
      let infos := buf + 280
      let data := buf + 1120
      storeU8 data 0 IxOp.withdrawCollateral
      storeU64 data 1 amount
      vaultEmit metas infos a.dex a.portfolio a.va a.wallet a.mint a.pool a.token
      if count > 0 then appendTrailReadonlyLoop start (metas+112) (infos+392) 0 count
      writeInstruction buf a.core.keyPtr metas (7+count) data 9
      let seeds ← writePvPdaSeeds (buf+1136) a.vault.keyPtr bump
      let rc ← sysInvokeSignedC buf infos (7+count) seeds 1
      SolanaM.require (rc == 0) rc) := by
  have yes : ((1 : UInt8) != 0) = true := by decide
  simp only [callCore,vaultEmit,yes,ite_true,bind_assoc]

-- VaultDispatch.lean.inc lines 637-660
theorem relay {r b s} (amount : UInt64) (n : Bool) (table : Table r b s)
    (hi : b.toNat + 96 ≤ STACK_MEM_HI.toNat)
    (room : 1152 ≤ s.stackSp.toNat) (lo : s.stackSp ≤ b) :
    let p := s.stackSp - 1152
    let count : UInt64 := if n then 12 else 11
    ∃ pre, prepare3 r p amount n {s with stackSp := p} = .ok () pre ∧
      invokeVault r.launch r.vp b 3 amount n 0 s = syscall3 p count pre ∧
      ∀ (inner : VerifyCpiHandler) (cs : SvmState),
        let inv := invocation3 pre p count
        let accs := cpiCalleeAccSpecs pre.mem inv
        let a := received accs
        marshalCpiCalleeStateWith (accKey pre r.vp) pre.mem inv inner = some cs →
        cs.readU64 (a.ix.ptr+1) = amount ∧
        Percolator.PercolatorVault.dispatch ACC_MEM_LO cs = body a cs ∧
        (MatchesWire r n pre accs → BoundRoles r a pre cs) ∧
        (RoomAfterBook a cs →
          Percolator.PercolatorVault.dispatch ACC_MEM_LO cs = outcome a cs) := by
  intro p count
  obtain ⟨pre,bound,prep,same⟩ := launch_attempt amount n table hi room lo
  refine ⟨pre,prep,same,?_⟩
  intro inner cs inv accs a marshal
  obtain ⟨_,_,_,word,run,branch,roles⟩ := delivered bound prep inner cs marshal
  exact ⟨word,run,fun matched => (roles (keys_from_specs
    (marshalCpiCalleeState_valid_input marshal) matched)).1,branch⟩
