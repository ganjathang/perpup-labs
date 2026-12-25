// "The promise, line by line": two to four pairs for each question. `says` is a plain sentence, `piece` the exact
// part of the pinned statement of `theorem` it puts into words, with its white space collapsed. A test finds every
// piece in data/questions.json, so a statement that changes breaks the build instead of leaving a stale sentence.
// `when` says which runs the lines are about. A sentence says what its piece says and no more; where a piece uses a
// term (Usable, saleOut), the term's definition at the pinned commit was read for it.
const G3 = "PerpUpG0003";
const t = (name) => `${G3}.${name}`;
const sell = t("CurveHandlers.sell_runs");

export const LINES = {
  1: { when: "Each line is about a sale that goes through.", pairs: [
    { theorem: sell, piece: "s.readU64 (data + 9) ≤ out - fee", says: "What is left after the fee is at least the minimum the sale names." },
    { theorem: sell, piece: "(out - fee = 0 → s.readU8 (data + 17) = ACCEPT_ZERO)", says: "If nothing is left after the fee, the sale has to say that it accepts zero." },
    { theorem: sell, piece: "(out - fee).toNat + fee.toNat = out.toNat", says: "What is left and the fee add up to the whole sale amount." },
  ] },
  2: { when: "These lines describe a successful collection. They assume strict limits on what called programs write, which we haven't shown for real runs yet, and that the share destination is neither the money escrow nor the money destination.", pairs: [
    { theorem: t("LpDistinct.collect_request_owner"), piece: "let user := readPubkey s (a 2 + 88 + Req.user)", says: "“The user” is the wallet recorded in the request." },
    { theorem: t("LpDistinct.collect_request_owner"), piece: "paidTo ⟨a 9, a 3, a 7, a 5, a 1, s.readU64 (a 2 + 88 + Req.owedQuote)⟩ user", says: "Any money owed is ordered in full to a token account owned by that wallet. Zero means no money order." },
    { theorem: t("LpDistinct.collect_request_owner"), piece: "paidTo ⟨a 9, a 4, a 8, a 6, a 1, s.readU64 (a 2 + 88 + Req.owedShares)⟩ user", says: "Any shares owed are ordered in full to a token account owned by that wallet. Zero means no share order." },
  ] },
  3: { when: "Each line is about a pool request that goes through.", pairs: [
    { theorem: t("LpFreshness.executeLpRequest_current"), piece: "before.slot = s.slot ∧ before.unixTimestamp = s.unixTimestamp", says: "Whether the request gets a price is asked at the same slot and time the instruction started with." },
    { theorem: t("LpFreshness.executeLpRequest_current"), piece: "if priced then executePriced arr way (s.readU64 (arr + 8 * 14) + 88) clock after else returnAsset arr way (s.readU64 (arr + 8 * 14) + 88) after", says: "If the request qualifies for a price, the program checks its terms and may still return what you put in. If it doesn't qualify, it goes straight to that return." },
    { theorem: t("LpFreshness.executeLpRequest_current"), piece: "priced = true → Usable s (s.readU64 (arr + 8 * 5) + 88) (s.readU64 (arr + 8 * 13) + 88) s.slot s.unixTimestamp", says: "A price that is used matches the reference round's digest and time. That time is at most 60 seconds old or 30 seconds ahead. Its recorded signing slot is this slot or at most 286 slots back. The price movement limit is off." },
  ] },
  4: { when: "Each line is about a pool withdrawal or a sale on the curve that goes through.", pairs: [
    { theorem: t("LpPool.withdraw_runs"), piece: "Runs (withdrawal (fun i => s.readU64 (block + 8 * i)) dest amount (s.readU64 (v + Val.positioned)))", says: "A withdrawal makes at most one payment order: none for zero, otherwise one for the stated amount into the stated account." },
    { theorem: t("LpPool.withdraw_runs"), piece: "amount ≤ s.readU64 (v + Val.capital)", says: "The amount is never more than the pool's capital as read before." },
    { theorem: sell, piece: "s.readU8 (P 0 + 1) ≠ 0", says: "The account authorizing the sale must be marked as a signer. It can be a delegate." },
    { theorem: sell, piece: "out ≤ s.readU64 (c + Crv.reserve)", says: "A sale's amount is at most the reserve the curve has on record." },
  ] },
  5: { when: "These lines describe a successful cancellation.", pairs: [
    { theorem: t("LpReturn.cancel_request"), piece: "let pay := paid s (a 8) (readPubkey s (a 9 + 8)) (readPubkey s (a 6 + 8)) amount", says: "The amount ordered back is the full amount if the destination is an initialized, unfrozen token account for the right asset and owner. Otherwise it is zero." },
    { theorem: t("LpReturn.cancel_request"), piece: "paidTo ⟨a 10, a 7, a 9, a 8, a 1, pay⟩ (readPubkey s (a 5 + 88 + Req.user))", says: "That payment is ordered only into an account owned by the wallet recorded in the request." },
    { theorem: t("LpReturn.cancel_request"), piece: "Returned s t program a (amount - pay)", says: "Any unpaid amount is recorded on the finished request as collectible money or shares." },
  ] },
  6: { when: "Each line is about a sale or a treasury collection that goes through.", pairs: [
    { theorem: sell, piece: "fee.toNat ≤ (out.toNat * (s.readU64 (c + Crv.feeBps)).toNat + 9999) / 10000", says: "The fee is at most the whole sale amount times the curve's stored rate, rounded up to the smallest unit." },
    { theorem: t("LpHandlers.claim_fees"), piece: "let due := claimable (s.readU64 (a 0 + 88 + Pool.treasuryHeld)) (s.readU64 (a 1 + 88 + tokenAmount))", says: "The treasury can claim the smaller of two amounts: its recorded fees, or the fee account's balance." },
    { theorem: t("LpHandlers.claim_fees"), piece: "Asks ⟨a 4, a 1, a 2, a 3, a 0, due⟩ m i ∧ ownerIn m (a 3) = treasuryOwner", says: "The order is for that amount, into an account owned by the treasury named in the program." },
  ] },
  7: { when: "These lines are about the pool's records after any history of the steps the model allows. Its steps assume strict limits on what called programs write, which we haven't shown for real runs yet.", pairs: [
    { theorem: t("LpReach.reached_follows"), piece: "(s : Started pool start) (h : Reached pool start C)", says: "The pool passed its first checks and had no settlement records or locked lots. Since then it took only steps the model has." },
    { theorem: t("LpReach.reached_follows"), piece: "∃ L, Reach Ledger.empty L ∧ Inv L ∧ Follows C L", says: "Then a ledger that started empty keeps its rules and agrees with the records the pool tracks." },
    { theorem: t("LpReach.holders_covered"), piece: "(L.opened.map (dueOf L)).sum ≤ L.unpaid", says: "Lots not yet collected are together owed at most the recorded unpaid amount. A lot without a settlement record counts as zero." },
  ] },
  8: { when: "The first three lines are about a withdrawal that burns every share of a closed market's pool.", pairs: [
    { theorem: t("LpClosure.last_holder"), piece: "s.readU64 (data + 1) = poolShares w a", says: "The shares burned are all of the pool's shares." },
    { theorem: t("LpClosure.last_holder"), piece: "worth w a (s.readU64 (data + 1)) = poolEquity w a", says: "The amount worked out for them is the whole of the pool's equity." },
    { theorem: t("LpClosure.last_holder"), piece: "poolEquity w a ≤ w.readU64 (a 4 + 88 + Pfl.capital)", says: "That equity is at most the capital in the pool's portfolio." },
    { theorem: t("LpReach.holders_covered"), piece: "(L.opened.map (dueOf L)).sum ≤ L.unpaid", says: "This one is a separate theorem, for any ledger that follows the model's rules. What is due on uncollected locked lots adds up to at most the recorded unpaid amount." },
  ] },
  9: { when: "Each line is about a bankruptcy liquidation that goes through.", pairs: [
    { theorem: t("Trader.bankruptcy_takes_free_balance_and_one_position"), piece: "(PortfolioHeader.readBytes p'.data).capital = 0", says: "Afterwards the free balance of the portfolio is zero." },
    { theorem: t("Trader.bankruptcy_takes_free_balance_and_one_position"), piece: "(legAt p'.data j).active = 0", says: "The selected position is inactive afterwards." },
    { theorem: t("Trader.bankruptcy_takes_free_balance_and_one_position"), piece: "(∀ k < MAX_LEGS.toNat, k ≠ j → legAt p'.data k = legAt (c.acctOrEmpty pfl.key).data k)", says: "Every other position stays exactly as it was." },
    { theorem: t("Trader.bankruptcy_takes_free_balance_and_one_position"), piece: "(Market.readBytes m'.data).buffer.toNat = m0.buffer.toNat - Nat.min missing m0.buffer.toNat", says: "The market's buffer falls by the remaining shortfall or its old balance, whichever is smaller." },
  ] },
  10: { when: "These lines are about liquidating an account in a market with a minimum margin above zero.", pairs: [
    { theorem: t("Trader.healthy_single_position_is_refused"), piece: "(only : ∀ j < MAX_LEGS.toNat, j ≠ i → (legAt (c.acctOrEmpty pfl.key).data j).active = 0)", says: "No other position on the account is active." },
    { theorem: t("Trader.healthy_single_position_is_refused"), piece: "liqLegMmNat m0 l0.side l0.rawBasis + (if liqKSide m0 l0 < l0.entryK then Nat.min (liqRawLossNat m0 l0) (2 ^ 64 - 1) else 0) ≤ p0.capital.toNat + l0.lockedMm.toNat + l0.posPnl.toNat", says: "Healthy means the free balance, locked margin and pending profit cover the maintenance margin and any loss since entry. The loss comes from a fall in the position's price and funding index. It is scaled by the position's size, rounded up and capped at 2⁶⁴ − 1 units." },
    { theorem: t("Trader.healthy_single_position_is_refused"), piece: "coreOk c pid (dex :: mkt :: pfl :: liqTok :: mint :: vault :: tok :: rest) sg ix = false", says: "Then the liquidation is refused." },
    { theorem: t("Trader.healthy_single_position_is_refused"), piece: "(runCore c pid (dex :: mkt :: pfl :: liqTok :: mint :: vault :: tok :: rest) sg ix).accts = c.accts", says: "And no account changes." },
  ] },
};
