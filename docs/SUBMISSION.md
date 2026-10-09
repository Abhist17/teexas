# Teexas Hold'em: submission kit

Copy-paste answers for the Solana Blitz v9 form (build.magicblock.app) and the Colosseum Crypto World's Fair form.

## Links

| | |
|---|---|
| Live app | https://teexas.vercel.app |
| Code | https://github.com/Abhist17/teexas |
| Pitch deck | https://teexas.vercel.app/pitch |
| Leaderboard | https://teexas.vercel.app/leaderboard |
| X | https://x.com/teexas_ |
| Program (devnet) | [`6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme`](https://explorer.solana.com/address/6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme?cluster=devnet) |
| Demo video | https://github.com/Abhist17/teexas/releases/download/v0.1.0/teexas-demo.mp4 |

## Name

Teexas Hold'em

## One-liner (under 100 characters)

> Texas Hold'em dealt inside a TEE rollup on Solana. Nobody sees your cards, not even the house.

## Short description (about 280 characters)

> Teexas is No-Limit Hold'em where the dealer is a MagicBlock Private Ephemeral Rollup running on Intel TDX. Your hole cards are readable only by you, the deck by no one. Shuffles mix MagicBlock VRF with player entropy, actions take about 50 ms with no gas or popups, and Solana pays the winners.

## Long description

**The problem.** Every online card room asks players to trust the dealer, and the dealer is a server that sees every card. In 2007 an Absolute Poker insider used a "superuser" account to watch players' hole cards, and the same thing happened at UltimateBet a year later. Players can't inspect the shuffle, and their winnings sit in the operator's bank account. Moving poker onto a public blockchain makes secrecy worse, and cryptographic "mental poker" costs seconds and many round-trips per action.

**What we built.** Teexas Hold'em is a complete Sit & Go poker product for 2 to 6 players on Solana:

- **Lobby and money on Solana.** Buy-ins go into a program-owned vault. Sitting down takes one wallet signature, which also registers a table-scoped session key.
- **Gameplay in a MagicBlock Private Ephemeral Rollup.** The table, the deck and every hand are delegated to the TEE validator. The deck's permission has *no members*, so only the program, inside the enclave, ever sees the card order. Each hand is readable only by its owner's wallet and session key. Hands that reach showdown become public; folded hands never do.
- **A shuffle nobody can predict.** Each hand is seeded by `SHA-256(MagicBlock VRF output, a private entropy pool, hand number)`. Every player action stirs 32 fresh random bytes into the pool, so neither the VRF oracle nor any player can predict a deal.
- **Real-time play.** Every action is an ephemeral-rollup transaction: about 50 ms, zero gas, no wallet popups.
- **Automatic settlement.** When one player holds every chip, the program wipes the deck and hands, commits the table back to Solana, and the vault pays the winners (65/35 for 4 to 6 players) minus a 2.5% protocol fee.
- **Unstoppable.** A player who misses their shot clock is marked away and auto-checked or folded from then on, so one absent player never stalls a table. Every step that advances a game is permissionless and free on the rollup. Every player's browser, and every *spectator's*, acts as a croupier, and a keeper running around the clock on GitHub Actions finishes abandoned games, pays the winners and refunds the rent.

**A table that feels alive.**

- **Show your cards, by choice.** After a hand, a player can flip their own hand public (`show_hand`), for example to show off a bluff. Only the owner's key can do it. It is an ephemeral permission update, and the next deal makes the hand private again.
- **Reactions, quick chat and throwables.** Emojis, tap-to-send phrases, and items you throw at another player (🍅 flies across the table and splats). All rollup transactions: free, about 50 ms.
- **Rabbit hunt.** When everyone folds, the program turns over the cards that would have come, straight from the sealed deck. Only the TEE can read the deck, so it's a controlled reveal of exactly those cards.
- **Your own name**, saved on Solana and shown at tables and on the leaderboard.
- **Five house robots, five styles.** A maniac who shows his bluffs, a rock, a calling station, a gambler and a machine. They run in the player's browser under the same TEE rules as humans, so anyone can play a full tournament alone.
- **An on-chain leaderboard.** `settle` writes each human's result into a per-wallet `PlayerStats` account (games, wins, paid finishes, SOL won), plus protocol-wide counters. Nobody submits a score and nobody can edit one. Games against robots rank on a separate board.
- **Share your result.** The results screen posts to X with a generated card ("I won. Nobody saw my cards.").

**Proof, not promises.**

- A security suite attacks live tables as an opponent, as a stranger, without a token, and with a **rogue on-chain program that copies a private hand into a public account**. On devnet, MagicBlock's production TEE answers that last attack with `403 Access denied`.
- The landing page sends real requests for a live table's deck and a player's hand, and shows the enclave refusing. The browser also verifies the TEE's Intel TDX attestation.
- 12 Rust tests, including a fuzz test of 400 random tournaments that checks chip conservation, plus 19 integration tests that all pass on devnet against the real TEE (griefing, lobby rules, heads-up, six-max, show-your-cards, reactions, stats and the security suite).
- Every permissionless step is hardened against strangers: only someone at the table can delegate it, only to the TEE validator; a hand can't be pulled out of the rollup before the deal; a settlement can't drop a player's result.

**Design.** The art direction is "security printing at the 1939 World's Fair": procedurally generated banknote guilloché (every player and every hand gets its own rosette), vermilion seals, and Art Deco *Big Shoulders* type. The practice robots are named after the stars of the 1939 fair: Elektro, Sparko, Trylon, Perisphere and Futurama.

## MagicBlock features used

- **Private Ephemeral Rollup (TEE).** Delegation to the TEE validator; ephemeral permissions created and updated by CPI (a member-less deck, owner-only hands, showdown reveals); auth tokens for session-key reads; `verifyTeeRpcIntegrity` in the browser.
- **Ephemeral Rollup.** All betting at rollup speed with zero fees.
- **VRF.** Scoped randomness requested from inside the rollup, with a `#[vrf_callback]` that shuffles and deals.
- **Delegation lifecycle.** `#[delegate]`, `#[commit]`, `#[ephemeral]` and `MagicIntentBundleBuilder::commit_and_undelegate`, with batched hand release sized to the committor's intent limit.
- **Session-key pattern.** A table-scoped burner key for popup-free play that can never move funds.
- **Player-controlled permissions.** `show_hand` lets a hand's owner update its ephemeral permission to public; nobody else can.

## Business model (Colosseum)

- **Protocol fee.** 2.5% of every paid prize pool, collected on-chain at settlement. This is already implemented.
- **Tournament products.** Scheduled multi-table tournaments, sponsored freerolls and guaranteed prize pools.
- **A private-game engine for studios.** The "member-less deck + owner-only hands" pattern generalises to any hidden-information game (Blackjack, Liar's Dice, Mahjong, trading-card games). We plan to license it as an SDK.
- **Compliance-friendly by construction.** MagicBlock's Private ER enforces geofencing and sanctions screening at the node's ingress, which is a requirement for real-money games.

## What's next

1. A mainnet beta with freerolls and USDC buy-ins through the Ephemeral SPL Token.
2. Cash games with join and leave at any time, paid out by Magic Actions on exit.
3. Multi-table tournaments and a mobile wrapper for Solana Seeker.
4. Extracting the private-game SDK.

## Tech stack

Anchor 1.0 (Rust) · ephemeral-rollups-sdk 0.16 · MagicBlock VRF · TypeScript SDK shared by the tests, app and keeper · Next.js 16 on Vercel (with a devnet faucet route and generated share images) · Tailwind 4 · Motion.
