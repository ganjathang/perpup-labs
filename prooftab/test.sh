#!/bin/sh
# All tests: sh test.sh. Needs Node 24 or newer. With Rust installed (and crates fetched) add --rust.
# PERPUP_PROTOCOL=<absolute path of a perpup-protocol clone> also holds the page's answers to their sources.
set -eu
cd "$(dirname "$0")"
if [ "${1:-}" = "--rust" ]; then
  checker/build.sh # first, so that the tests run with the checker you built
  cargo build --release --locked --manifest-path split/Cargo.toml
fi
node --test 'tests/*.test.mjs'
node --test 'page/tests/*.test.mjs'
node split/make-known.mjs
if [ -n "${PERPUP_PROTOCOL:-}" ]; then
  node page/tools/check-answers.mjs "$PERPUP_PROTOCOL"
else
  echo "answers not held to their sources: set PERPUP_PROTOCOL (see page/README.md)"
fi
