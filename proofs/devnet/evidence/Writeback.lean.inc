-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 f8f5d819c39cca4c7a17f90826ec9610e27ad80963cacc8d218915ebe303bc7c

-- Writeback.lean.inc lines 33-43
private theorem word_input {i off : Nat} {pre cs : SvmState} {pid : Pubkey}
    {inv : CpiInvocation} {infos : List CpiAccountInfo} {target : Ptr}
    (marshal : marshalCpiCalleeState pid pre.mem inv = some cs)
    (w : WordWindow i off pre.mem inv infos target) :
    cs.readU64 (AccountView.dataPtr (accPtr ACC_MEM_LO (cpiCalleeAccSpecs pre.mem inv) i) + UInt64.ofNat off) =
      pre.readU64 (target + UInt64.ofNat off) := by
  rw [← w.addr, ← memReadU64_eq_readU64 pre]
  have bound := w.bounded
  have fits := w.fits
  exact marshalCpiCalleeState_data_u64 (innerCpi := defaultCpiHandler) marshal
    w.resolved w.idx w.canonical w.fits (by omega)

-- Writeback.lean.inc lines 45-84
private theorem word_return {i off : Nat} (mem : Ptr → UInt8) (inv : CpiInvocation)
    (out t : SvmState) (infos : List CpiAccountInfo) (target : Ptr)
    (w : WordWindow i off mem inv infos target)
    (bound : (AccountView.dataPtr (accPtr ACC_MEM_LO (cpiCalleeAccSpecs mem inv) i)).toNat + off + 8 ≤ 2^64)
    (wb : ∀ x, t.mem x = if cpiAddrWritable mem (commitCpiCalleeWritable mem inv out) inv x
      then commitCpiCalleeWritable mem inv out x else mem x) :
    t.readU64 (target+UInt64.ofNat off) =
      out.readU64 (AccountView.dataPtr (accPtr ACC_MEM_LO (cpiCalleeAccSpecs mem inv) i)+UInt64.ofNat off) := by
  have h := commitCpiCalleeWritable_data_u64 mem inv out w.resolved w.idx off
    w.canonical w.writable w.owned w.bounded bound w.fits w.separate w.later
  rw [← w.addr, ← memReadU64_eq_readU64]
  refine Eq.trans ?_ h
  let info := infos[i]'w.idx
  let p := info.dataPtr + UInt64.ofNat off
  let proposed := commitCpiCalleeWritable mem inv out
  have byte (k : Nat) (hk : k < 8) :
      t.mem (p + UInt64.ofNat k) = proposed (p + UInt64.ofNat k) := by
    have inside : p + UInt64.ofNat k - info.dataPtr < info.dataLen := by
      have fits : off + 8 ≤ info.dataLen.toNat := w.fits
      unfold p
      rw [u64_add_assoc, UInt64.add_comm info.dataPtr, UInt64.add_sub_cancel]
      apply UInt64.lt_iff_toNat_lt.mpr
      have hoff : off < 2^64 := by omega
      have conv : (UInt64.ofNat off).toNat = off := by
        rw [UInt64.toNat_ofNat', Nat.mod_eq_of_lt hoff]
      rw [u64_add_ofNat_toNat_noWrap (by rw [conv]; omega), conv]
      omega
    rw [wb, ite_eq_left (cpiAddrWritable_of_owned_data mem proposed inv info _ w.member
      w.writable w.owned w.growth inside)]
  change memReadU64 t.mem p = memReadU64 proposed p
  have b0 : t.mem p = proposed p := by simpa [u64_add_0] using byte 0 (by decide)
  have b1 : t.mem (p+1) = proposed (p+1) := byte 1 (by decide)
  have b2 : t.mem (p+2) = proposed (p+2) := byte 2 (by decide)
  have b3 : t.mem (p+3) = proposed (p+3) := byte 3 (by decide)
  have b4 : t.mem (p+4) = proposed (p+4) := byte 4 (by decide)
  have b5 : t.mem (p+5) = proposed (p+5) := byte 5 (by decide)
  have b6 : t.mem (p+6) = proposed (p+6) := byte 6 (by decide)
  have b7 : t.mem (p+7) = proposed (p+7) := byte 7 (by decide)
  unfold memReadU64 memReadU32
  simp only [u64_add_assoc, UInt64.reduceAdd, b0,b1,b2,b3,b4,b5,b6,b7]

-- Writeback.lean.inc lines 88-129
theorem returned_queue (l p v r a : AccountView) (n : UInt64) (s t : SvmState)
    (space : StackRoom s 408) (ok : syncWalletOrders l p v r a n s = .ok () t) :
    ∃ (b seeds : Ptr) (pre : SvmState),
      sysInvokeSignedC b (b+88) 3 seeds 1 pre = .ok 0 t ∧
      (queueCall pre b seeds).progKeyPtr = p.keyPtr ∧
      ∀ (pid : Pubkey) (fallback : VerifyCpiHandler) (infos : List CpiAccountInfo),
        let inv := queueCall pre b seeds
        let accounts := cpiCalleeAccSpecs pre.mem inv
        let vault := AccountView.dataPtr (accPtr ACC_MEM_LO accounts 0)
        let receipt := AccountView.dataPtr (accPtr ACC_MEM_LO accounts 1)
        pre.cpiHandler = calleeLinkedProgramCpiHandler pid Percolator.PercolatorVault.dispatch fallback →
        isProgInv pid pre.mem inv →
        ReceiptWindow pre.mem inv infos (AccountView.dataPtr r) →
        vault.toNat + 432 ≤ 2^64 → receipt.toNat + 152 ≤ 2^64 →
        (vault.toNat + 432 ≤ receipt.toNat ∨ receipt.toNat + 152 ≤ vault.toNat) →
        (t.readU64 (AccountView.dataPtr r + 88)).toNat =
          Bounty.queued (s.readU64 (l + (ABI.accDataOffset + 248))).toNat
            (s.readU64 (r + (ABI.accDataOffset + 72))).toNat n.toNat ∧
        (VaultWindow pre.mem inv infos (AccountView.dataPtr v) →
            (t.readU64 (AccountView.dataPtr v + 424)).toNat -
              (t.readU64 (AccountView.dataPtr r + 88)).toNat =
            (pre.readU64 (AccountView.dataPtr v + 424)).toNat -
              (pre.readU64 (AccountView.dataPtr r + 88)).toNat) := by
  obtain ⟨b,seeds,pre,call,key,link⟩ := linked_queue l p v r a n s t space ok
  refine ⟨b,seeds,pre,call,key,?_⟩
  intro pid fallback infos inv accounts vault receipt handler prog window vb rb apart
  obtain ⟨_,_,_,proposed,called,_,_,_,_,wb⟩ :=
    sysInvokeSignedC_ok0_elim b (b+88) 3 seeds 1 pre t call
  rw [handler] at called
  obtain ⟨cs,out,marshal,_,run,commit⟩ := calleeLinkedProgramCpiHandler_callee_ok
    pid Percolator.PercolatorVault.dispatch fallback pre.mem proposed inv prog called
  rw [commit] at wb
  have result := link pid defaultCpiHandler cs out marshal vb rb apart run
  have rbound : receipt.toNat + 88 + 8 ≤ 2^64 := by omega
  have vbound : vault.toNat + 424 + 8 ≤ 2^64 := by omega
  erw [word_return pre.mem inv out t infos _ window rbound wb]
  refine ⟨result.1, ?_⟩
  intro total
  erw [word_return pre.mem inv out t infos _ total vbound wb]
  have conserved := result.2
  erw [word_input (pre := pre) marshal total, word_input (pre := pre) marshal window] at conserved
  exact conserved
