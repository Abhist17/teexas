#!/usr/bin/env bash
# Copy the freshly built IDL and TS types into the SDK package.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cp "$ROOT/target/idl/teexas.json" "$ROOT/sdk/idl/teexas.json"
cp "$ROOT/target/types/teexas.ts" "$ROOT/sdk/idl/teexas.ts"
cp "$ROOT/target/idl/rogue.json" "$ROOT/sdk/idl/rogue.json"
echo "IDL synced into sdk/idl"
