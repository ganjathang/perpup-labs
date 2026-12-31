// The ten questions, in board order. Copy is the build spec with the corrections of the independent read against
// the theorems. `pack` names the pinned claim in js/claims.js that has to be confirmed before anything says the
// question checks out; `needs` are the theorems the visible sentence rests on, all of which that claim must hold.
// `readme` is the number of the question in the proofs README whose limits "See the math" prints.
const G3 = "PerpUpG0003";
const t = (name) => `${G3}.${name}`;

/** A field of the picture: `lead` small, `big` a number, `tail` beside it, `phrase` words at mid size, `figures` named numbers. */
export const QUESTIONS = [
  {
    id: 1, pack: "sale", readme: 3, needs: [t("CurveHandlers.sell_runs")], rule: "The sale rule",
    ask: "Can a sale pay out less than its minimum?",
    top: { lead: "The sale says: at least", big: "10" },
    bottom: { lead: "The code orders", big: "10", tail: "or more" },
    spoken: "Example. The sale says at least 10. The code orders 10 or more.",
    promise: "A sale goes through only at the minimum it names, or more.",
    result: "In the code you just checked, a sale on the curve that goes through meets the minimum it names. Only a sale that clearly accepts zero can end without a payment order.",
    open: "Buying and pool withdrawals have proofs of their own and come to this page next. Whoever signs the sale names the minimum and the account that gets paid, and that can be someone you allowed to sell for you.",
  },
  {
    id: 2, pack: "collect", readme: 2, needs: [t("LpDistinct.collect_request_owner")],
    ask: "Is my payout sent to me?",
    top: { lead: "A finished request still owes", big: "10" },
    bottom: { lead: "Ordered to", phrase: "an account owned by the wallet on record" },
    spoken: "Example. A finished request still owes 10. It is ordered to an account owned by the wallet on record.",
    promise: "Collection orders payment only to accounts owned by the wallet on record.",
    result: "In the code you just checked, collecting from a finished request orders payment only to accounts whose owner is the wallet recorded in that request.",
    open: "Some amounts wait until you collect them, and a sale on the curve orders payment to the account its signer names. The limits this proof assumes for other programs are the part still to show for real runs.",
    assumes: "Assumes strict limits on what called programs write, not yet shown for real runs, and that the share destination differs from the quote escrow and the quote destination.",
  },
  {
    id: 3, pack: "price", readme: 4, needs: [t("LpFreshness.executeLpRequest_current")],
    ask: "Can an old price be used on me?",
    top: { lead: "A price report says", big: "61", tail: "seconds old" },
    bottom: { phrase: "A pool deposit isn't priced with it" },
    spoken: "Example. A price report says 61 seconds old. A pool deposit isn't priced with it.",
    promise: "The pool prices a request only with a report 60 seconds old at most.",
    result: "In the code you just checked, when a pool deposit or withdrawal goes through with a price, that price reports a time at most 60 seconds old or 30 seconds ahead.",
    open: "This proof is about the age of a price for pool deposits and withdrawals. Markets whose price is read on chain, without a key of ours, come with the next version.",
    assumes: "The time is the one the report states. The signing slot it states has to be recent too: at most 286 slots, one to two minutes. The proof says how old a price may be, not whether it is right, and it covers pool requests, not trades.",
  },
  {
    id: 4, pack: "q1", readme: 1, needs: [t("LpPool.withdraw_runs"), t("CurveHandlers.sell_runs")],
    ask: "Can someone take my money?",
    top: { lead: "The pool holds 100 · a withdrawal asks for", big: "10" },
    bottom: { lead: "One order for", big: "10", tail: "to the named account" },
    spoken: "Example. The pool holds 100. A withdrawal asks for 10. One order for 10 to the named account.",
    promise: "A pool withdrawal makes at most one payment order, for the stated amount.",
    result: "In the code you just checked, a pool withdrawal makes at most one order: the stated amount, never more than the pool's capital, into the stated account.",
    open: "You checked two of the ways money moves, this one and the sale. The other rows of the list follow, and some are read in the code for now. Anyone you allow to sell your shares chooses where the proceeds go.",
  },
  {
    id: 5, pack: "q2", readme: 5, needs: [t("LpReturn.cancel_request")],
    ask: "If I cancel, is everything returned?",
    top: { lead: "A request for", big: "10", tail: "is cancelled" },
    bottom: { lead: "The code orders", big: "10", tail: "back, or records 10 as owed" },
    spoken: "Example. A request for 10 is cancelled. The code orders 10 back, or records 10 as owed.",
    promise: "Cancellation orders everything back or records the full amount as owed.",
    result: "In the code you just checked, a cancelled request orders the whole amount back to an account owned by the wallet recorded in it, or records all of it as owed to that wallet.",
    open: "The next part to prove is that cancelling and collecting go through. A request can be cancelled at set moments, not at every one.",
  },
  {
    id: 6, pack: "q10", readme: 10, needs: [t("LpHandlers.claim_fees"), t("CurveHandlers.sell_runs")],
    ask: "What fees can a sale be charged?",
    top: { lead: "A sale of 1,000 at a stored rate of", big: "1%" },
    bottom: { lead: "Fee at most", big: "10" },
    spoken: "Example. A sale of 1,000 at a stored rate of 1 percent. The fee is at most 10.",
    promise: "A sale's fee stays within the stored rate, rounded up to the smallest unit.",
    result: "In the code you just checked, a sale that goes through is charged at most the curve's stored rate, rounded up to the next smallest unit. The pool orders its treasury fees only to the named treasury, never more than it has recorded for it.",
    open: "This covers the curve and the pool's fee account. Trading charges and the spread in a running market have no proof of their own yet.",
  },
  {
    id: 7, pack: "q6", readme: 6, needs: [t("LpReach.holders_covered"), t("LpReach.reached_follows")],
    ask: "Is everyone who's still owed counted?",
    top: { lead: "Three payouts are still owed:", phrase: "10, 20 and 30" },
    bottom: { lead: "The pool's books say", big: "60", tail: "or more" },
    spoken: "Example. Three payouts are still owed: 10, 20 and 30. The pool's books say 60 or more.",
    promise: "After settlement, the pool's books cover all uncollected payouts from settled rounds.",
    result: "In the code you just checked, the pool's count of unpaid money covers every payout of a settled round that nobody has collected yet, all of them together.",
    open: "This proof is about the books. Comparing the records of a pool with its accounts, live in your browser, is the step that follows.",
    assumes: "Relies on the pool's other instructions leaving the books alone, which we checked by reading, and on strict limits on what other programs write, not yet shown for real runs. Whether the tokens sit behind the books is a separate question.",
    rule: "Everyone counted",
    note: "A few seconds on our laptop, longer on a phone.",
  },
  {
    id: 8, pack: "q7", readme: 7, needs: [t("LpClosure.last_holder"), t("LpReach.holders_covered")],
    ask: "What is worked out when a market closes?",
    top: { phrase: "The pool is worth 50 · one withdrawal holds every share left" },
    bottom: { lead: "Worked out for it", big: "50" },
    spoken: "Example. The pool is worth 50 and one withdrawal holds every share left. 50 is worked out for it.",
    promise: "The last shares are worked out as the pool's whole value.",
    result: "In the code you just checked, when a withdrawal burns all of the pool's shares, the amount calculated for it is the whole of the pool's equity.",
    open: "This is the calculation. Holders collect their payments themselves, and that a settlement or a withdrawal goes through is the next part to prove.",
  },
  {
    id: 9, pack: "q8", readme: 8, heavy: true, needs: [t("Trader.bankruptcy_takes_free_balance_and_one_position")],
    ask: "How much can a liquidation take?",
    top: { lead: "Bankruptcy", figures: [["free balance", "100"], ["this position", "40"], ["another position", "60"]] },
    bottom: { phrase: "The 100 goes. This position closes. The 60 stays untouched." },
    spoken: "Example. Bankruptcy. Free balance 100, this position 40, another position 60. The 100 goes. This position closes. The 60 stays untouched.",
    promise: "Bankruptcy closes one position and leaves the others untouched.",
    result: "In the code you just checked, a bankruptcy liquidation takes the whole free balance and closes one position. Every other position stays exactly as it was.",
    open: "Your positions share that free balance, and the closed position's margin and unpaid profit go with it. This check covers bankruptcy liquidation.",
    note: "The biggest proof here. About 11 seconds and 1 GB of memory on our laptop.",
  },
  {
    id: 10, pack: "q9", readme: 9, heavy: true, needs: [t("Trader.healthy_single_position_is_refused")],
    ask: "Can a healthy position be liquidated?",
    top: { lead: "The only position needs 10 after losses and has", big: "15" },
    bottom: { phrase: "Liquidation is refused. Accounts stay unchanged." },
    spoken: "Example. The only position needs 10 after losses and has 15. Liquidation is refused. Accounts stay unchanged.",
    promise: "The only position, healthy, in a market with a minimum margin: liquidation is refused.",
    result: "In the code you just checked, liquidation of an account's only active position is refused while it is healthy and the market requires a positive minimum margin. All accounts stay unchanged.",
    open: "This check covers an account with one position. With several, a weak one can be taken over while the rest stay as they are, and a market that winds down or deleverages closes positions by its own rules.",
    note: "One of the biggest proofs here. About 11 seconds and 1 GB of memory on our laptop.",
  },
];

/** Old direct addresses of the three connected proofs. */
export const BY_NAME = { sale: 1, collect: 2, price: 3 };

export const questionOf = (id) => QUESTIONS[id - 1];
