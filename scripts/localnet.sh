#!/usr/bin/env bash
# Boot a full local MagicBlock stack with Teexas preloaded:
#   client -> QFS :6699 (TEE emulation) -> ER :7799 -> base :8899
# plus two VRF oracles (base layer and ephemeral rollup).
# Logs go to .localnet/. Ctrl-C stops everything.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOGS="$ROOT/.localnet"
mkdir -p "$LOGS"
cd "$ROOT"

WALLET=$(solana-keygen pubkey "$HOME/.config/solana/id.json")

# A separate build for the local stack. The devnet/mainnet artifact in
# target/deploy only accepts MagicBlock's TEE validator.
echo "Building the localnet program..."
cargo build-sbf --tools-version v1.52 --manifest-path "$ROOT/programs/teexas/Cargo.toml" \
  --sbf-out-dir "$ROOT/target/localnet" --features localnet > "$LOGS/build-localnet.log" 2>&1 \
  || { tail -20 "$LOGS/build-localnet.log"; exit 1; }
rm -f "$ROOT/target/localnet/teexas-keypair.json"
PRELOAD=(
  --account mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev "$ROOT/scripts/mAGicPQYBMvcYveUZA5F5UNNwyHvfYh5xkLS2Fr1mev.json"
  # Built with --features localnet: delegation accepts the local validator.
  --upgradeable-program "$ROOT/target/deploy/teexas-keypair.json" "$ROOT/target/localnet/teexas.so" "$WALLET"
  # Adversarial program used by tests/security.ts.
  --upgradeable-program "$ROOT/target/deploy/rogue-keypair.json" "$ROOT/target/deploy/rogue.so" "$WALLET"
  # Empty VRF test queues: the bundled snapshots ship nearly full of stale requests.
  --account Sc9MJUngNbQXSXGP3F67KvKwVnhaYn6kcioxXNVowYT "$ROOT/scripts/fixtures/Sc9MJUngNbQXSXGP3F67KvKwVnhaYn6kcioxXNVowYT.json"
  --account GKE6d7iv8kCBrsxr78W3xVdjGLLLJnxsGiuzrsZCGEvb "$ROOT/scripts/fixtures/GKE6d7iv8kCBrsxr78W3xVdjGLLLJnxsGiuzrsZCGEvb.json"
  # Committor program: needed to commit accounts too large for a single tx.
  --url https://api.devnet.solana.com
  --clone-upgradeable-program ComtrB2KEaWgXsW1dhr1xYL4Ht4Bjj3gXnnL6KMdABq
)

cleanup() {
  pkill -f mb-stack 2>/dev/null || true
  pkill -f mb-test-validator 2>/dev/null || true
  pkill -f ephemeral-validator 2>/dev/null || true
  pkill -f query-filtering-service 2>/dev/null || true
  pkill -f vrf-oracle 2>/dev/null || true
}
trap cleanup EXIT INT TERM
cleanup
sleep 1
# The ER keeps its own account store; start from a clean slate every time.
rm -rf "$ROOT/magicblock-test-storage" "$ROOT/test-ledger"

echo "Starting mb-stack..."
RUST_LOG=info mb-stack --reset "${PRELOAD[@]}" > "$LOGS/mb-stack.log" 2>&1 < /dev/null &
for i in $(seq 1 120); do
  grep -q "MagicBlock stack is ready" "$LOGS/mb-stack.log" 2>/dev/null && break
  sleep 1
done
grep -q "MagicBlock stack is ready" "$LOGS/mb-stack.log" || { tail -50 "$LOGS/mb-stack.log"; exit 1; }
echo "mb-stack ready."

VRF_ORACLE_SKIP_PREFLIGHT=true RPC_URL=http://localhost:8899 WEBSOCKET_URL=ws://localhost:8900 \
  RUST_LOG=info vrf-oracle > "$LOGS/vrf-base.log" 2>&1 < /dev/null &
VRF_ORACLE_SKIP_PREFLIGHT=true RPC_URL=http://localhost:7799 WEBSOCKET_URL=ws://localhost:7800 \
  RUST_LOG=info vrf-oracle > "$LOGS/vrf-er.log" 2>&1 < /dev/null &
sleep 2
echo "VRF oracles running."
echo "LOCALNET READY  base=http://localhost:8899  er=http://localhost:7799  tee(qfs)=http://localhost:6699"
wait
