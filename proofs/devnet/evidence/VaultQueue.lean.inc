-- Theorem excerpts only. Requires the original private elaboration context.
-- Source fragment SHA-256 d06cbce965474df2c701848fad3b7d43602fadc458019665a9b2ebd054885946

-- VaultQueue.lean.inc lines 7-14
private theorem check_readonly (account : AccountView) (id : Ptr) :
    PureM (checkPvVault account id) := by
  unfold checkPvVault
  exact PureM.bind (PureM.pubkeyEq _ _) fun _ =>
    PureM.bind (PureM.require _ _) fun _ =>
    PureM.bind (PureM.dataLen _) fun _ =>
    PureM.bind (PureM.require _ _) fun _ =>
    PureM.bind (PureM.loadU32 _ _) fun _ => PureM.require _ _

-- VaultQueue.lean.inc lines 16-22
private theorem read_step {α : Type} {m : SolanaM α} {f : α → SolanaM Unit}
    {s t : SvmState} (ok : (m >>= f) s = .ok () t) (read : PureM m) :
    ∃ a, m s = .ok a s ∧ f a s = .ok () t := by
  obtain ⟨a,u,first,last⟩ := (bind_ok_iff ..).mp ok
  have eq := read.eq_state first
  subst u
  exact ⟨a,first,last⟩

-- VaultQueue.lean.inc lines 24-49
private theorem final_writes (v r : Ptr) (amount aggregate slot old : UInt64)
    (s t : SvmState) (vb : v.toNat + 432 ≤ 2^64) (rb : r.toNat + 152 ≤ 2^64)
    (apart : v.toNat + 432 ≤ r.toNat ∨ r.toNat + 152 ≤ v.toNat)
    (ok : (do
      storeU64 v PvOff.totalPendingShares aggregate
      storeU64 r PvRecOff.pendingWithdrawShares amount
      storeU64 r PvRecOff.withdrawRequestSlot (if amount == 0 then 0 else slot)
      storeU64 r PvRecOff.withdrawUnlockSlot 0
      storeU64 r PvRecOff.exitCapPayout 0
      if amount < old then storeU64 r PvRecOff.startSlot slot) s = .ok () t) :
    t.readU64 (v+424) = aggregate ∧ t.readU64 (r+88) = amount := by
  simp only [bind_ok_iff, storeU64_ok_iff, PvOff.totalPendingShares, PvRecOff.pendingWithdrawShares,
    PvRecOff.withdrawRequestSlot, PvRecOff.withdrawUnlockSlot, PvRecOff.exitCapPayout,
    PvRecOff.startSlot, exists_eq_left] at ok
  obtain ⟨_,_,_,_,_,last⟩ := ok
  split at last
  · have eq := (storeU64_ok_iff ..).mp last
    subst t
    constructor
    · iterate 5 rw [readU64_writeU64_disjoint_span] <;> try (simp [spansDisjoint, UInt64.toNat_add] <;> omega)
    · iterate 4 rw [readU64_writeU64_disjoint_span] <;> try (simp [spansDisjoint, UInt64.toNat_add] <;> omega)
  · have eq := ((pure_ok_iff ..).mp last).2
    subst t
    constructor
    · iterate 4 rw [readU64_writeU64_disjoint_span] <;> try (simp [spansDisjoint, UInt64.toNat_add] <;> omega)
    · iterate 3 rw [readU64_writeU64_disjoint_span] <;> try (simp [spansDisjoint, UInt64.toNat_add] <;> omega)

-- VaultQueue.lean.inc lines 51-102
theorem sync_accounting (input : Ptr) (s t : SvmState)
    (vault receipt owner : AccountView) (ix : LeanSVM.ByteSlice) (progId : Ptr)
    (parsed : parseStrict3 input PErr.aliasedAccounts s = .ok (vault,receipt,owner,ix,progId) s)
    (vb : vault.dataPtr.toNat + 432 ≤ 2^64) (rb : receipt.dataPtr.toNat + 152 ≤ 2^64)
    (apart : vault.dataPtr.toNat + 432 ≤ receipt.dataPtr.toNat ∨
      receipt.dataPtr.toNat + 152 ≤ vault.dataPtr.toNat)
    (ok : syncWalletOrders input s = .ok () t) :
    ix.len = 9 ∧
    t.readU64 (receipt.dataPtr+88) = s.readU64 (ix.ptr+1) ∧
    (t.readU64 (receipt.dataPtr+88)).toNat ≤ (s.readU64 (receipt.dataPtr+72)).toNat ∧
    (s.readU64 (receipt.dataPtr+88)).toNat ≤ (s.readU64 (vault.dataPtr+424)).toNat ∧
    (t.readU64 (vault.dataPtr+424)).toNat =
      (s.readU64 (vault.dataPtr+424)).toNat - (s.readU64 (receipt.dataPtr+88)).toNat +
      (s.readU64 (ix.ptr+1)).toNat := by
  unfold syncWalletOrders at ok
  obtain ⟨res,st,read,h⟩ := (bind_ok_iff ..).mp ok
  rw [parsed] at read
  cases read
  obtain ⟨_,_,h⟩ := read_step h (PureM.isWritable _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.isWritable _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.isSigner _)
  obtain ⟨_,hw,h⟩ := read_step h (PureM.require _ _)
  have size := ((require_ok_iff ..).mp hw).1
  simp only [Bool.and_eq_true,beq_iff_eq] at size
  obtain ⟨_,_,h⟩ := read_step h (check_readonly _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.loadU64 _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.pubkeyEq _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.pubkeyEq _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.dataLen _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.loadU32 _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.pubkeyEq _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.pubkeyEq _ _)
  obtain ⟨_,_,h⟩ := read_step h (PureM.require _ _)
  obtain ⟨pending,hp,h⟩ := read_step h (PureM.loadU64 _ _)
  obtain ⟨old,ho,h⟩ := read_step h (PureM.loadU64 _ _)
  obtain ⟨shares,hs,h⟩ := read_step h (PureM.loadU64 _ _)
  obtain ⟨_,cap,h⟩ := read_step h (PureM.require _ _)
  obtain ⟨total,ht,h⟩ := read_step h (PureM.loadU64 _ _)
  obtain ⟨other,u,sub,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨now,w,_,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨_,x,_,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨agg,y,add,h⟩ := (bind_ok_iff ..).mp h
  obtain ⟨endTotal,endPending⟩ := final_writes vault.dataPtr receipt.dataPtr pending agg now old y t vb rb apart h
  obtain ⟨bound,_,diff,_⟩ := checkedSub64_exact_spec _ _ _ _ _ _ sub
  have sum := (checkedAdd64_exact_spec _ _ _ _ _ add).2.2.1
  have enough : pending ≤ shares := of_decide_eq_true ((require_ok_iff ..).mp cap).1
  cases hp
  cases ho
  cases hs
  cases ht
  rw [endTotal,endPending,sum,diff]
  exact ⟨size.1.1.1,rfl,UInt64.le_iff_toNat_le.mp enough,bound,rfl⟩

-- VaultQueue.lean.inc lines 107-143
theorem dispatch_queue (input : Ptr) (s t : SvmState)
    (accounts : List SerializedAccSpec) (length : UInt64)
    (valid : ValidSerializedInput s input accounts length)
    (op : s.readU8 (afterAccsPtr input accounts + 8) = 9)
    (vb : (AccountView.dataPtr (accPtr input accounts 0)).toNat + 432 ≤ 2^64)
    (rb : (AccountView.dataPtr (accPtr input accounts 1)).toNat + 152 ≤ 2^64)
    (apart : (AccountView.dataPtr (accPtr input accounts 0)).toNat + 432 ≤ (AccountView.dataPtr (accPtr input accounts 1)).toNat ∨
      (AccountView.dataPtr (accPtr input accounts 1)).toNat + 152 ≤ (AccountView.dataPtr (accPtr input accounts 0)).toNat)
    (ok : dispatch input s = .ok () t) :
    let v := (AccountView.dataPtr (accPtr input accounts 0))
    let r := (AccountView.dataPtr (accPtr input accounts 1))
    length = 9 ∧
    t.readU64 (r+88) = s.readU64 (afterAccsPtr input accounts + 8 + 1) ∧
    (t.readU64 (r+88)).toNat ≤ (s.readU64 (r+72)).toNat ∧
    (t.readU64 (r+88)).toNat ≤ (t.readU64 (v+424)).toNat ∧
    (t.readU64 (v+424)).toNat - (t.readU64 (r+88)).toNat =
      (s.readU64 (v+424)).toNat - (s.readU64 (r+88)).toNat := by
  unfold dispatch at ok
  obtain ⟨args,u,first,h⟩ := (bind_ok_iff ..).mp ok
  rw [valid.parseIxOnly_valid] at first
  cases first
  obtain ⟨_,_,h⟩ := read_step h (PureM.require _ _)
  obtain ⟨code,read,h⟩ := read_step h (PureM.loadU8 _ _)
  have hc : code = 9 := by
    rw [((loadU8_ok_iff ..).mp read).1,u64_add_0]
    exact op
  subst code
  have success : syncWalletOrders input s = .ok () t := h
  have step := success
  unfold syncWalletOrders at step
  obtain ⟨⟨v,r,a,ix,id⟩,state,parsed,_⟩ := (bind_ok_iff ..).mp step
  obtain ⟨eq,_,hv,hr,_,hi,_⟩ := valid.parseStrict3_ok parsed
  subst state v r ix
  obtain ⟨len,quantity,cap,_,total⟩ := sync_accounting _ _ _ _ _ _ _ _ parsed vb rb apart success
  refine ⟨len,quantity,cap,?_,?_⟩
  · rw [total,quantity]; exact Nat.le_add_left _ _
  · rw [total,quantity]; exact Nat.add_sub_cancel _ _
