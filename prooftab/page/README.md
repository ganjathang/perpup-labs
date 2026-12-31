# The ProofTab page

The page at [prooftab.perpup.fun](https://prooftab.perpup.fun/), as one example of the kit in use.

```sh
node page/serve.mjs          # http://127.0.0.1:8848/
node --test 'page/tests/*.test.mjs'
```

It uses the kit in `../kit`. The proof pieces are not in the repository; the server fetches the ones it lacks from the published site. The pins in `js/pins.js` decide which pieces are accepted.

## Nine plain answers

Above the ten questions the page shows "Where your money stands" in nine questions: what happens if PerpUp disappears, who can move your money, who can change the rules, where the money for payouts comes from, whether you and everybody else can get out now, what a price crash or a stop of prices does, whether you can lose more than you put in, what exactly is proved, and whether the program on Solana is the one that was built. Each answer says what a holder can do; conditions, assumptions and what comes next stand under "Details".

The words and the evidence behind them are in `data/answers.json`. Its on-chain lines rest on `data/recorded-reads.json`, one finalized read from Devnet that `node page/tools/record-reads.mjs` makes again. Opening the answers checks no proof and reads nothing from Solana.

To check the file against its sources, use a full clone of [perpup-protocol](https://github.com/ganjathang/perpup-protocol). The check reads the commit that the file names in `commits.evidence.commit` and looks up every theorem, test, command, file and account field named there:

```sh
git clone https://github.com/ganjathang/perpup-protocol
node page/tools/check-answers.mjs perpup-protocol
```

The first answer is also written into `index.html`; after changing the answers, run `node page/tools/static-first.mjs`.

## The page about 2027

`2027/` is a page of its own at [/2027](https://prooftab.perpup.fun/2027): a little arithmetic about the new year, its Lean source `Year.lean`, the proof, and an altered copy in which the statement stands where its proof belongs. `claim.js` pins the statement and the files. `check.js` counts the altered proof as refused only for the one expected reason. The proof files are in `2027/data`; `serve.mjs` serves them under `/kit/data`, as the site does.

## Records and counts

The deployment record in `js/deployed.js` names Devnet and the RPC endpoint used by the program list and the guided comparison.

The numbers on the opening ("94 lines are the promises") and every range in the reading list come from `../reading-count`, which counts them from Lean's own environment and states what it leaves out. `data/reading.json` and `data/texture.json` are its output. After a new count, copy both files to `data/` and run `node page/tools/reading-data.mjs`; `tests/reading.test.mjs` fails when what the page loads is not made from them.
