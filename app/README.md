# Teexas web app

The Next.js front end for Teexas Hold'em. See the [project README](../README.md).

```bash
yarn dev                           # talks to the local MagicBlock stack (../scripts/localnet.sh)
NEXT_PUBLIC_NETWORK=devnet yarn dev  # talks to Solana devnet + the MagicBlock TEE
yarn build                         # static export in ./out (defaults to devnet)
```
