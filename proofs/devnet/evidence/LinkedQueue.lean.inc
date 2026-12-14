-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 7a53c3f1fde235750ca65e51c5b087b2adae615e1d7f98ba7948eaa10af39620

-- LinkedQueue.lean.inc lines 9-35
private theorem copied_word (pre cs : SvmState) (inv : CpiInvocation)
    (pid : Pubkey) (inner : VerifyCpiHandler)
    (marshal : marshalCpiCalleeStateWith pid pre.mem inv inner = some cs)
    (len : inv.dataLen = 9) :
    let ptr := afterAccsPtr ACC_MEM_LO (cpiCalleeAccSpecs pre.mem inv) + 8
    cs.readU8 ptr = pre.readU8 inv.dataPtr ∧
    cs.readU64 (ptr+1) = pre.readU64 (inv.dataPtr+1) := by
  let ptr := afterAccsPtr ACC_MEM_LO (cpiCalleeAccSpecs pre.mem inv) + 8
  have byte (i : Nat) (hi : i < 9) :
      cs.mem (ptr + UInt64.ofNat i) = pre.mem (inv.dataPtr + UInt64.ofNat i) :=
    marshalCpiCalleeState_ix_byte marshal (by rw [len]; exact hi)
  constructor
  · have e := byte 0 (by decide)
    rw [show UInt64.ofNat 0 = 0 from rfl, u64_add_0, u64_add_0] at e
    exact e
  · change cs.readU64 (ptr+1) = _
    unfold SvmState.readU64 SvmState.readU32
    simp only [u64_add_assoc]
    have b1 : cs.mem (ptr+1) = pre.mem (inv.dataPtr+1) := byte 1 (by decide)
    have b2 : cs.mem (ptr+2) = pre.mem (inv.dataPtr+2) := byte 2 (by decide)
    have b3 : cs.mem (ptr+3) = pre.mem (inv.dataPtr+3) := byte 3 (by decide)
    have b4 : cs.mem (ptr+4) = pre.mem (inv.dataPtr+4) := byte 4 (by decide)
    have b5 : cs.mem (ptr+5) = pre.mem (inv.dataPtr+5) := byte 5 (by decide)
    have b6 : cs.mem (ptr+6) = pre.mem (inv.dataPtr+6) := byte 6 (by decide)
    have b7 : cs.mem (ptr+7) = pre.mem (inv.dataPtr+7) := byte 7 (by decide)
    have b8 : cs.mem (ptr+8) = pre.mem (inv.dataPtr+8) := byte 8 (by decide)
    simp only [UInt64.reduceAdd, b1,b2,b3,b4,b5,b6,b7,b8]

-- LinkedQueue.lean.inc lines 42-72
theorem linked_queue (l p v r a : AccountView) (n : UInt64) (s t : SvmState)
    (space : StackRoom s 408) (ok : syncWalletOrders l p v r a n s = .ok () t) :
    ∃ (b seeds : Ptr) (pre : SvmState),
      sysInvokeSignedC b (b+88) 3 seeds 1 pre = .ok 0 t ∧
      (queueCall pre b seeds).progKeyPtr = p.keyPtr ∧
      ∀ (pid : Pubkey) (inner : VerifyCpiHandler) (cs out : SvmState),
        let inv := queueCall pre b seeds
        let accounts := cpiCalleeAccSpecs pre.mem inv
        let vault := AccountView.dataPtr (accPtr ACC_MEM_LO accounts 0)
        let receipt := AccountView.dataPtr (accPtr ACC_MEM_LO accounts 1)
        marshalCpiCalleeStateWith pid pre.mem inv inner = some cs →
        vault.toNat + 432 ≤ 2^64 → receipt.toNat + 152 ≤ 2^64 →
        (vault.toNat + 432 ≤ receipt.toNat ∨ receipt.toNat + 152 ≤ vault.toNat) →
        Percolator.PercolatorVault.dispatch ACC_MEM_LO cs = .ok () out →
        (out.readU64 (receipt+88)).toNat =
          Bounty.queued (s.readU64 (l + (ABI.accDataOffset + 248))).toNat
            (s.readU64 (r + (ABI.accDataOffset + 72))).toNat n.toNat ∧
        (out.readU64 (vault+424)).toNat - (out.readU64 (receipt+88)).toNat =
          (cs.readU64 (vault+424)).toNat - (cs.readU64 (receipt+88)).toNat := by
  obtain ⟨b,seeds,pre,key,_,ptr,len,tag,word,call⟩ := sync_payload l p v r a n s t space ok
  refine ⟨b,seeds,pre,call,?_,?_⟩
  · exact key
  intro pid inner cs out inv accounts vault receipt marshal vb rb apart run
  have size : inv.dataLen = 9 := len
  have addr : inv.dataPtr = b+256 := ptr
  obtain ⟨opcode,quantity⟩ := copied_word pre cs inv pid inner marshal size
  rw [addr] at opcode quantity
  have valid := marshalCpiCalleeState_valid_input marshal
  obtain ⟨_,result,_,_,others⟩ := Percolator.PercolatorVault.dispatch_queue
    _ _ _ _ _ valid (opcode.trans tag) vb rb apart run
  exact ⟨(congrArg UInt64.toNat (result.trans quantity)).trans word,others⟩
