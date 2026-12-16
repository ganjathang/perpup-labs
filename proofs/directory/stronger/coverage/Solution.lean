import Bounty

open Bounty

private theorem floor_bound {q n d : Nat} (h : q ≤ d) (hd : 0 < d) :
    q * n / d ≤ n := by
  apply Nat.le_of_mul_le_mul_right _ hd
  exact Nat.le_trans (Nat.div_mul_le_self _ _) (by
    rw [Nat.mul_comm n d]
    exact Nat.mul_le_mul_right _ h)

theorem exact_credit {s o t} (hs : Covered s) (ok : settle s o = some t) :
    o.route = s.route ∧ o.signer = some s.a.owner ∧ o.dest = s.a.dest ∧
    o.burn = s.a.burn ∧ o.minimum ≤ pay s o.qty ∧
    t.a.cash = s.a.cash + pay s o.qty ∧ t.pool + pay s o.qty = s.pool ∧
    t.capital + pay s o.qty = s.capital ∧ t.a.lp + o.qty = s.a.lp ∧
    t.supply + o.qty = s.supply ∧ t.held + units s o.qty = s.held ∧
    t.total + units s o.qty = s.total ∧ t.b = s.b ∧ t.route = s.route ∧
    t.locked = s.locked ∧ t.pending = s.pending ∧
    t.fees = s.fees ∧ t.realized = s.realized ∧ Covered t := by
  unfold settle at ok
  split at ok
  · next h =>
      rcases h with ⟨r, sig, burn, dst, pos, enough, _, minOk, _⟩
      rcases hs with ⟨supply, total, cap, owners, burns, destinations⟩
      have u : units s o.qty ≤ s.held := floor_bound (by omega) (by omega)
      have p : pay s o.qty ≤ s.capital := floor_bound (by omega) (by omega)
      cases ok
      refine ⟨r, sig, dst, burn, minOk, rfl, ?_, ?_, ?_, ?_, ?_, ?_, rfl, rfl,
        rfl, rfl, rfl, rfl, ?_, ?_, ?_, owners, burns, destinations⟩ <;> dsimp <;> omega
  · contradiction

theorem bounded_exits {s t paid} (hs : Covered s) (path : Path s t paid) :
    Covered t ∧ t.pool + paid = s.pool ∧ t.capital + paid = s.capital ∧
    t.a.cash + t.b.cash = s.a.cash + s.b.cash + paid ∧ t.route = s.route := by
  induction path with
  | start => exact ⟨hs, rfl, rfl, rfl, rfl⟩
  | change _ ih =>
    rcases ih with ⟨⟨supply, total, cap, own, burn, dst⟩, pool, capital, cash, route⟩
    exact ⟨⟨by simp only [swap]; omega, total, cap,
      Ne.symm own, Ne.symm burn, Ne.symm dst⟩, pool, capital, by simp only [swap]; omega, route⟩
  | exit _ ok ih =>
    rcases ih with ⟨inv, pool, cap, cash, route⟩
    rcases exact_credit inv ok with
      ⟨_, _, _, _, _, add, debit, dec, _, _, _, _, other, same, _, _, _, _, inv'⟩
    exact ⟨inv', by omega, by omega, by rw [other]; omega, same.trans route⟩

theorem witness : Covered start ∧ units start order.qty = 61728271 ∧
    settle start order = some {start with
      a := {start.a with lp := 47654321099, cash := 62962853}
      supply := 87654321099, held := 438270729, total := 438271729
      capital := 447037165, pool := 447037165} := by
  unfold Covered
  decide

theorem Solution.target : Bounty.Target := by
  constructor
  · intro s t paid hs p
    obtain ⟨ht, pool, cap, cash, routeEq⟩ := bounded_exits hs p
    refine ⟨ht, pool, cap, cash, routeEq, by omega, ?_⟩
    clear ht pool cap cash routeEq
    induction p with
    | start => exact ⟨rfl,rfl,rfl,rfl⟩
    | change _ ih => exact ih
    | exit prior ok ih =>
      have inv := (bounded_exits hs prior).1
      rcases exact_credit inv ok with
        ⟨_, _, _, _, _, _, _, _, _, _, _, _, _, _, l, q, f, r, _⟩
      exact ⟨f.trans ih.1, r.trans ih.2.1, q.trans ih.2.2.1, l.trans ih.2.2.2⟩
  · exact ⟨witness.1, _, Path.exit (Path.start start) witness.2.2, rfl⟩
