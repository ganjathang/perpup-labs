-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 01c6bfe26d876b8597dae8c234268b092ab117d9ee0be4f5e952d883d913e522

-- SyncPayload.lean.inc lines 7-16
private theorem seed_frame (b : Ptr) (l : AccountView) (z : UInt8) (s t : SvmState)
    (seeds : Ptr) (bound : b.toNat + 400 ≤ 2 ^ 64)
    (ok : writeAuthoritySeeds (b + 272) l z s = .ok seeds t)
    (x : UInt64) (hx : x.toNat < b.toNat + 265) : t.mem x = s.mem x := by
  unfold writeAuthoritySeeds storeU64 rawStoreU64 storeU32 rawStoreU32 storeU8 rawStoreU8 at ok
  simp only [Bind.bind, SolanaM.bind, Pure.pure, SolanaM.pure] at ok
  cases ok
  iterate 8 rw [mem_writeU64_outside_span] <;> try (simp [inSpan, UInt64.toNat_add] <;> omega)
  rw [mem_writeU8_ne] <;> try (intro he; subst x; simp [UInt64.toNat_add] at hx; omega)
  rw [mem_writeU32_outside] <;> simp [inSpan, UInt64.toNat_add] <;> omega

-- SyncPayload.lean.inc lines 36-70
private theorem queue_success (l p v r a : AccountView) (n : UInt64) (s t : SvmState)
    (room : StackRoom s 408) (ok : syncWalletOrders l p v r a n s = .ok () t) :
    ∃ q u, StackRoom u 400 ∧
      q.toNat = Bounty.queued (s.readU64 (l + (ABI.accDataOffset + 248))).toNat
        (s.readU64 (r + (ABI.accDataOffset + 72))).toNat n.toNat ∧
      sendQueue l p v r a q u = .ok () t := by
  have splitRun : syncWalletOrders l p v r a n = (do
      let reserved ← AccountView.readDataU64 l reserve
      SolanaM.require (reserved <= n) badAccounting
      let queued ← if reserved == 0 then pure 0 else
        mulDiv64 reserved (← AccountView.readDataU64 r 72) n
      sendQueue l p v r a queued) := by
    unfold syncWalletOrders sendQueue
    with_reducible rfl
  rw [splitRun] at ok
  obtain ⟨res,s1,hres,h⟩ := (bind_ok_iff ..).mp ok
  cases hres
  obtain ⟨_,s2,hbound,h⟩ := (bind_ok_iff ..).mp h
  have eq := ((require_ok_iff ..).mp hbound).2
  subst s2
  split at h
  · next zero =>
    obtain ⟨q,u,hq,run⟩ := (bind_ok_iff ..).mp h
    obtain ⟨eq1,eq2⟩ := (pure_ok_iff ..).mp hq
    subst q u
    refine ⟨0,s,room.mono (by decide),?_,run⟩
    have hz : s.readU64 (l + (ABI.accDataOffset + 248)) = 0 := eq_of_beq zero
    simp [hz,Bounty.queued]
  · obtain ⟨shares,st,read,h⟩ := (bind_ok_iff ..).mp h
    cases read
    obtain ⟨q,u,hq,run⟩ := (bind_ok_iff ..).mp h
    have spec := mulDiv64_full_spec _ _ _ _ _ _ (room.mono (by decide)) hq
    have step := spec.2.2.2.2.1
    exact ⟨q,u,by unfold StackRoom at room ⊢; unfold StackStep at step; omega,
      (PerpUpAccounting.queue_projection _ _ _ _ _ _ (room.mono (by decide)) hq).1,run⟩

-- SyncPayload.lean.inc lines 74-137
theorem sync_payload (l p v r a : AccountView) (n : UInt64) (s t : SvmState)
    (room : StackRoom s 408) (ok : syncWalletOrders l p v r a n s = .ok () t) :
    ∃ (b seeds : Ptr) (pre : SvmState),
      pre.readU64 b = p.keyPtr ∧ pre.readU64 (b+16) = 3 ∧
      pre.readU64 (b+24) = b+256 ∧ pre.readU64 (b+32) = 9 ∧
      pre.mem (b+256) = 9 ∧
      (pre.readU64 (b+256+1)).toNat =
        Bounty.queued (s.readU64 (l + (ABI.accDataOffset + 248))).toNat
          (s.readU64 (r + (ABI.accDataOffset + 72))).toNat n.toNat ∧
      sysInvokeSignedC b (b+88) 3 seeds 1 pre = .ok 0 t := by
  obtain ⟨q,u,space,calculated,h⟩ := queue_success l p v r a n s t room ok
  unfold sendQueue at h
  obtain ⟨b,s0,alloc,h⟩ := (bind_ok_iff ..).mp h
  have bound : b.toNat + 400 ≤ 2^64 := by
    have pos := space.1
    have eq : b = u.stackSp - 400 := ((stackAlloc_ok_iff ..).mp alloc).1
    have hle : (400 : UInt64) ≤ u.stackSp := UInt64.le_iff_toNat_le.mpr pos
    have high := u.stackSp.toNat_lt
    rw [eq, UInt64.toNat_sub_of_le _ _ hle, show (400 : UInt64).toNat = 400 from rfl]
    omega
  obtain ⟨_,s1,tag,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s2,word,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s3,m1,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s4,m2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s5,m3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s6,i1,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s7,i2,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,s8,i3,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨z,sz,read,h⟩ := (bind_ok_iff ..).mp h
  cases read
  obtain ⟨seeds,s9,seed,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,pre,header,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨rc,post,call,accept⟩ := (bind_ok_iff ..).mp h
  obtain ⟨pass,final⟩ := (require_ok_iff ..).mp accept
  have success : rc = 0 := eq_of_beq pass
  subst rc post
  obtain ⟨_,_,_,_,key,_,count,ptr,len,fr⟩ :=
    writeInstruction_ok_spec _ _ _ _ _ _ _ _ (by omega) header
  refine ⟨b,seeds,pre,key,count,ptr,len,?_,?_,call⟩
  all_goals
    have keep : ∀ x : UInt64, b.toNat + 256 ≤ x.toNat → x.toNat < b.toNat + 265 →
        pre.mem x = s2.mem x := by
      intro x lo hi
      obtain ⟨_,_,_,_,_,_,_,fm1⟩ := writeMeta_ok_spec _ _ _ _ _ _ (by simp [UInt64.toNat_add]; omega) m1
      obtain ⟨_,_,_,_,_,_,_,fm2⟩ := writeMeta_ok_spec _ _ _ _ _ _ (by simp [UInt64.toNat_add]; omega) m2
      obtain ⟨_,_,_,_,_,_,_,fm3⟩ := writeMeta_ok_spec _ _ _ _ _ _ (by simp [UInt64.toNat_add]; omega) m3
      obtain ⟨_,_,_,_,_,_,_,_,_,_,_,fi1⟩ := writeAccountInfo_ok_spec _ _ _ _ (by simp [UInt64.toNat_add]; omega) i1
      obtain ⟨_,_,_,_,_,_,_,_,_,_,_,fi2⟩ := writeAccountInfo_ok_spec _ _ _ _ (by simp [UInt64.toNat_add]; omega) i2
      obtain ⟨_,_,_,_,_,_,_,_,_,_,_,fi3⟩ := writeAccountInfo_ok_spec _ _ _ _ (by simp [UInt64.toNat_add]; omega) i3
      rw [fr x (by unfold inSpanNat; omega), seed_frame b _ _ _ _ _ bound seed x hi,
          fi3 x,fi2 x,fi1 x,fm3 x,fm2 x,fm1 x] <;> simp [inSpanNat,UInt64.toNat_add] <;> omega
  · rw [keep _ (by simp [UInt64.toNat_add]; omega) (by simp [UInt64.toNat_add]; omega)]
    rw [(storeU64_ok_iff ..).mp word, mem_writeU64_outside_span]
    · rw [(storeU8_ok_iff ..).mp tag,u64_add_0,mem_writeU8_same]
    · simp [UInt64.toNat_add]; omega
    · simp [inSpan,UInt64.toNat_add]; omega
  · have eq : pre.readU64 (b+256+1) = s2.readU64 (b+256+1) := by
      apply readU64_eq_of_memEqRange
      · simp [UInt64.toNat_add]; omega
      intro x hx
      simp [inSpan,UInt64.toNat_add] at hx
      exact keep x (by omega) (by omega)
    rw [eq,(storeU64_ok_iff ..).mp word,readU64_writeU64_same']
    exact calculated
