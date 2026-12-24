#!/bin/sh
# Builds ../../kit/checker.wasm from the pinned nanoda source, our patch and the wrapper in this folder.
# Needs Rust 1.90.0 with the target wasm32-unknown-unknown, and git. Local paths are replaced so that
# they do not end up in the file. NANODA_REPO may name a local clone of nanoda.
set -eu
cd "$(dirname "$0")"
top=$(pwd)
commit=7aa17cf6d5aca6a298db935f5a317076db2d1e25
if [ ! -d nanoda ]; then
  git clone --quiet "${NANODA_REPO:-https://github.com/ammkrn/nanoda_lib}" nanoda
  git -C nanoda checkout --quiet "$commit"
  git -C nanoda apply ../nanoda-wasm.patch
fi
[ "$(git -C nanoda rev-parse HEAD)" = "$commit" ] || { echo "nanoda/ is not at $commit: remove the folder" >&2; exit 1; }
cd wrapper
RUSTFLAGS="-C link-arg=-zstack-size=33554432 -C link-arg=--import-memory -C link-arg=--max-memory=4294967296 -C link-arg=--export=__stack_pointer --remap-path-prefix=$top=. --remap-path-prefix=${CARGO_HOME:-$HOME/.cargo}=cargo" \
  CARGO_TARGET_DIR="$top/target" cargo build --release --locked --lib -j2 ${CARGO_OFFLINE:+--offline}
cp "$top/target/wasm32-unknown-unknown/release/nanoda_browser.wasm" ../../kit/checker.wasm
shasum -a 256 ../../kit/checker.wasm
