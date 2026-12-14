-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 8be5cd4801ce9389537ba43faa282ca23d7f64aef31bf8a5e22de9b49b719b43

-- Arithmetic.lean lines 10-23
theorem queue_projection (reserved shares supply q : UInt64) (s t : SvmState)
    (room : StackRoom s 8)
    (ok : LeanSVM.Math.mulDiv64 reserved shares supply s = .ok q t) :
    q.toNat = Bounty.queued reserved.toNat shares.toNat supply.toNat ∧
    (q.toNat = 0 ↔ reserved.toNat * shares.toNat < supply.toNat) := by
  obtain ⟨positive, exactFloor, _⟩ :=
    mulDiv64_full_spec reserved shares supply q s t room ok
  have eq : q.toNat = Bounty.queued reserved.toNat shares.toNat supply.toNat := by
    rw [exactFloor]
    unfold Bounty.queued floorMulDiv
    split
    · next zero => simp [zero]
    · rfl
  exact ⟨eq, by rw [eq]; exact Residual.zero_queue _ _ _ positive⟩

-- Arithmetic.lean lines 27-36
theorem quote_projection (amount shares supply burn equity total paid : UInt64)
    (s t u v : SvmState) (room₁ : StackRoom s 8) (room₂ : StackRoom u 8)
    (one : LeanSVM.Math.mulDiv64 amount shares supply s = .ok burn t)
    (two : LeanSVM.Math.mulDiv64 burn equity total u = .ok paid v) :
    paid.toNat = (amount.toNat * shares.toNat / supply.toNat) *
      equity.toNat / total.toNat := by
  have first := (mulDiv64_full_spec amount shares supply burn s t room₁ one).2.1
  have second := (mulDiv64_full_spec burn equity total paid u v room₂ two).2.1
  rw [second, first]
  rfl

-- Arithmetic.lean lines 40-41
theorem margin_gate (paid equity im : Nat) (affordable : paid ≤ equity) :
    im ≤ (equity - paid) / 5 ↔ paid + 5 * im ≤ equity := by omega

-- Arithmetic.lean lines 52-66
theorem queue_fields (launch receipt mint : AccountView) (s t : SvmState)
    (reserved shares supply q : UInt64)
    (reserveRead : AccountView.readDataU64 launch 248 s = .ok reserved s)
    (receiptRead : AccountView.readDataU64 receipt 72 s = .ok shares s)
    (mintRead : AccountView.readDataU64 mint 36 s = .ok supply s)
    (room : StackRoom s 8)
    (ok : LeanSVM.Math.mulDiv64 reserved shares supply s = .ok q t) :
    q.toNat = Bounty.queued
      (s.readU64 (launch + (ABI.accDataOffset + 248))).toNat
      (s.readU64 (receipt + (ABI.accDataOffset + 72))).toNat
      (s.readU64 (mint + (ABI.accDataOffset + 36))).toNat := by
  cases reserveRead
  cases receiptRead
  cases mintRead
  exact (queue_projection _ _ _ _ _ _ room ok).1

-- Arithmetic.lean lines 70-91
theorem quote_fields (receiptData vaultData portfolioData : Ptr) (mint : AccountView)
    (amount shares supply burn capital locked equity total paid : UInt64)
    (s t u v : SvmState)
    (mintRead : AccountView.readDataU64 mint 36 s = .ok supply s)
    (receiptRead : loadU64 receiptData 72 s = .ok shares s)
    (totalRead : loadU64 vaultData 152 s = .ok total s)
    (capRead : loadU64 portfolioData 88 s = .ok capital s)
    (lockedRead : loadU64 portfolioData 16 s = .ok locked s)
    (nav : checkedAdd64 capital locked s = .ok equity s)
    (room₁ : StackRoom s 8) (room₂ : StackRoom u 8)
    (one : LeanSVM.Math.mulDiv64 amount shares supply s = .ok burn t)
    (two : LeanSVM.Math.mulDiv64 burn equity total u = .ok paid v) :
    paid.toNat = (amount.toNat * (s.readU64 (receiptData + 72)).toNat /
      (s.readU64 (mint + (ABI.accDataOffset + 36))).toNat) *
      ((s.readU64 (portfolioData + 88)).toNat + (s.readU64 (portfolioData + 16)).toNat) /
      (s.readU64 (vaultData + 152)).toNat := by
  cases mintRead
  have eq := quote_projection _ _ _ _ _ _ _ _ _ _ _ room₁ room₂ one two
  rw [(checkedAdd64_exact_spec _ _ _ _ _ nav).2.2.1,
      ((loadU64_ok_iff ..).mp receiptRead).1, ((loadU64_ok_iff ..).mp totalRead).1,
      ((loadU64_ok_iff ..).mp capRead).1, ((loadU64_ok_iff ..).mp lockedRead).1] at eq
  exact eq
