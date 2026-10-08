#!/usr/bin/env bash
# Upgrade the Teexas program on devnet, safely:
#  1. refuse a binary built for the local stack (it would accept the local
#     validator instead of MagicBlock's TEE);
#  2. extend the program account if the new binary is larger;
#  3. deploy, then check the on-chain bytes match the local build.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
RPC="${RPC:-https://api.devnet.solana.com}"
SO="target/deploy/teexas.so"
PROGRAM_ID=$(solana-keygen pubkey target/deploy/teexas-keypair.json)

node -e '
const { PublicKey } = require("@solana/web3.js");
const b = require("fs").readFileSync(process.argv[1]);
const tee = new PublicKey("MTEWGuqxUpYZGFJQcp8tLN7x5v9BSeoFHYWQQ3n3xzo").toBuffer();
const local = new PublicKey("mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev").toBuffer();
if (!b.includes(tee) || b.includes(local)) {
  console.error("refusing: " + process.argv[1] + " is not a TEE build (run `yarn build`)");
  process.exit(1);
}' "$SO"

have=$(solana program show "$PROGRAM_ID" -u "$RPC" | awk '/Data Length/ {print $3}')
need=$(stat -c %s "$SO")
if [ "$need" -gt "$have" ]; then
  echo "Extending the program account by $((need - have + 20000)) bytes"
  solana program extend "$PROGRAM_ID" $((need - have + 20000)) -u "$RPC"
fi

solana program deploy "$SO" --program-id target/deploy/teexas-keypair.json -u "$RPC" --with-compute-unit-price 50000

tmp=$(mktemp)
solana program dump "$PROGRAM_ID" "$tmp" -u "$RPC" > /dev/null
node -e '
const fs = require("fs");
const a = fs.readFileSync(process.argv[1]), b = fs.readFileSync(process.argv[2]);
const ok = a.subarray(0, b.length).equals(b) && a.subarray(b.length).every((x) => x === 0);
console.log(ok ? "on-chain program matches " + process.argv[2] : "MISMATCH");
process.exit(ok ? 0 : 1);' "$tmp" "$SO"
rm -f "$tmp"
