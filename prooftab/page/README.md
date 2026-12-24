# The ProofTab page

The page at [prooftab.perpup.fun](https://prooftab.perpup.fun/), as one example of the kit in use.

```sh
node page/serve.mjs          # http://127.0.0.1:8848/
node --test 'page/tests/*.test.mjs'
```

It uses the kit in `../kit`. The proof pieces are not in the repository; the server fetches the ones it lacks from the published site. The pins in `js/pins.js` decide which pieces are accepted.

The deployment record in `js/deployed.js` names Devnet and the RPC endpoint used by the program list and the guided comparison.
