#!/bin/sh
# All tests: sh test.sh. Needs Node 24 or newer. With Rust installed (and crates fetched) add --rust.
set -eu
cd "$(dirname "$0")"
node --test 'tests/*.test.mjs'
node --test 'page/tests/*.test.mjs'
node split/make-known.mjs
if [ "${1:-}" = "--rust" ]; then
  checker/build.sh
  cargo build --release --locked --manifest-path split/Cargo.toml
fi
