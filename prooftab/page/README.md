# The ProofTab page

The page at [prooftab.perpup.fun](https://prooftab.perpup.fun/), as one example of the kit in use.

```sh
node page/serve.mjs          # http://127.0.0.1:8848/
node --test 'page/tests/*.test.mjs'
```

It uses the kit in `../kit`. The proof pieces are not in the repository; the server fetches the ones it lacks from the published site. The pins in `js/pins.js` decide which pieces are accepted.

## Nine plain answers

Above the ten questions the page answers "Can I get my money back?" through nine questions: what happens if PerpUp disappears, who can move your money and what can stop it, who can change the rules, whether the money is there for what everybody is owed, whether you and everybody else can get out now, what a price crash or a stop of prices does, whether you can lose more than you put in, what exactly is proved, and whether the program on Solana is the one that was built. Each answer says what is still open.

The words and the evidence behind them are in `data/answers.json`. Its on-chain lines rest on `data/recorded-reads.json`, one finalized read from Devnet that `node page/tools/record-reads.mjs` makes again. Opening the answers checks no proof and reads nothing from Solana.

To check the file against its sources, use a full clone of [perpup-protocol](https://github.com/ganjathang/perpup-protocol). The check reads the commit that the file names in `commits.evidence.commit` and looks up every theorem, test, command, file and account field named there:

```sh
git clone https://github.com/ganjathang/perpup-protocol
node page/tools/check-answers.mjs perpup-protocol
```

The first answer is also written into `index.html`; after changing the answers, run `node page/tools/static-first.mjs`.

The deployment record in `js/deployed.js` names Devnet and the RPC endpoint used by the program list and the guided comparison.

The numbers on the opening ("94 lines are the promises") and every range in the reading list come from `../reading-count`, which counts them from Lean's own environment and states what it leaves out. `data/reading.json` and `data/texture.json` are its output. After a new count, copy both files to `data/` and run `node page/tools/reading-data.mjs`; `tests/reading.test.mjs` fails when what the page loads is not made from them.
