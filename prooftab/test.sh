#!/bin/sh
# All tests: sh test.sh. Needs Node 24 or newer. With Rust installed (and crates fetched) add --rust.
set -eu
cd "$(dirname "$0")"
if [ "${1:-}" = "--rust" ]; then
  checker/build.sh # first, so that the tests run with the checker you built
  cargo build --release --locked --manifest-path split/Cargo.toml
fi
node --test 'tests/*.test.mjs'
node --test 'page/tests/*.test.mjs'
node split/make-known.mjs
