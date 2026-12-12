# Percolator Lean · LiteSVM measurements

31 consecutive revisions from `8b17ebc6` through `14ab47d3`. Three matching samples per operation and revision.

## Transaction costs at the latest revision

Each block represents about 250 compute units. Bytes include signatures. Fees exclude rent and priority fees.

| Operation | Compute units | CU | Bytes | Lamports |
|---|---|---:|---:|---:|
| Open | ████████████████ | 3,999 | 513 | 15,000 |
| Increase | █████████████████ | 4,364 | 513 | 15,000 |
| Partial close | ████████████ | 3,038 | 513 | 15,000 |
| Full close | ███████████ | 2,693 | 513 | 15,000 |
| Initialize portfolio | ████ | 1,077 | 333 | 10,000 |
| Withdraw collateral | ████████ | 2,067 | 473 | 10,000 |
| Deposit collateral | ███████ | 1,686 | 473 | 10,000 |
| Create market | █████ | 1,227 | 479 | 10,000 |
| Initialize vault | ████████████ | 3,056 | 501 | 10,000 |
| First deposit | █████████████████ | 4,301 | 636 | 15,000 |
| Repeat deposit | █████████████████ | 4,235 | 572 | 10,000 |
| Request | ███ | 869 | 407 | 10,000 |
| Cancel | ██ | 445 | 333 | 10,000 |
| Settle | ███████████████████ | 4,724 | 605 | 10,000 |

## Capital use

One-sided open notional divided by total collateral of both traders. Fixed price 100 and combined collateral 400.

- Open  █████ 25%
- Increase  ███████████████ 75%
- Partial close  ██████████ 50%
- Full close   0%

The last three portfolio operations move flat collateral within one DEX. They do not prove cross-version migration or a fill at an inventory limit.

## Changes between adjacent commits

Each cost increase is flagged, even below 5%. A decrease is shown separately. Changes describe this fixture only.

No measured cost changed in either scenario.
