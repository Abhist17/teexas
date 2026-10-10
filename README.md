<div align="center">

# Teexas Hold'em

### Nobody sees your cards. Not even the house.

<img src="app/public/icon-192.png" width="72" alt="Teexas keyhole-spade logo" />

Trustless No-Limit Hold'em on Solana: **cash games** you can join and leave at any time, and **Sit & Go** tournaments. Cards are dealt inside a **MagicBlock Private Ephemeral Rollup** running on Intel TDX, shuffled by **MagicBlock VRF** mixed with player entropy, and paid out by a Solana vault.

**Play it: [teexas.vercel.app](https://teexas.vercel.app)** · live on devnet · program [`6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme`](https://explorer.solana.com/address/6J5ifUZP2CyDqoxMrdeFWBgMyfc4L1Q8E87wZvE8oyme?cluster=devnet)

**[▶ Watch the 2-minute demo](https://github.com/Abhist17/teexas/releases/download/v0.1.0/teexas-demo.mp4)** · pitch deck at `/pitch` in the app

Solana Blitz v9 · Crypto World's Fair

<img src="docs/media/table-proof.jpg" alt="A five-seat Teexas table on devnet. The Proof panel shows the TEE denying requests for the deck and every opponent's cards." width="100%" />

</div>

---

## For judges: try it in 60 seconds

1. Open **[teexas.vercel.app](https://teexas.vercel.app)** and press **Connect → Guest pass** for a burner wallet in your browser, no extension needed. It is topped up with test SOL automatically within seconds. Phantom works too, on any network setting: the app sends to devnet itself.
2. In the **Card Room**, pick some robots and press **Deal me in**. That's one signature; then play with the buttons or the keys `F` `C` `R` `A`.
3. Open the **Proof** tab and press **Try to peek** on any opponent or the deck. The TEE refuses.
4. Fold a hand, then press **Show my cards** (or `S`): only your key can make your hand public. Send a reaction with the ☺ button or keys `1`–`8`.
5. When the game ends, **Post to X** shares a generated result card, and your result appears on the **[leaderboard](https://teexas.vercel.app/leaderboard)**, written on-chain at settlement. Winners can mint a **trophy NFT**.
6. With a friend: open a **Cash game** and press **Invite**. They tap any empty seat (even mid-hand), choose their own buy-in, and leave whenever they like; their chips are paid back to their wallet in SOL.
7. On the landing page, **Go ahead. Try to peek.** sends the same requests to a live table and shows the Intel TDX attestation check.

## Why this exists

Online poker has one unsolved trust problem: **the dealer is a server, and the server sees every card.** In 2007 an Absolute Poker insider used a "superuser" account to watch players' hole cards; in 2008 the same scheme surfaced at UltimateBet. Players still have to trust the site's database, its random number generator, and its withdrawal desk.

Putting poker on a public blockchain makes it worse: every account is readable by anyone. Cryptographic "mental poker" fixes secrecy but costs seconds and many round-trips per action.

Teexas removes the trusted dealer without giving up speed:

| | Online card room | "Mental poker" (ZK / MPC) | **Teexas** |
|---|---|---|---|
| Who can see your cards | The operator | Nobody | **Nobody** |
| Shuffle you can verify | No | Yes | **Yes, VRF** |
| Time per action | Instant | Seconds, many round-trips | **~50 ms** |
| Gas per action | — | Every move | **Zero** |
| Payout | Withdrawal request | On-chain | **On-chain, automatic** |

## How it works

```mermaid
flowchart LR
    subgraph Solana["Solana (base layer)"]
        L[create_table / join_table<br/>buy-in → vault PDA]
        S[settle<br/>vault pays places 1-2]
    end
    subgraph PER["MagicBlock Private Ephemeral Rollup · Intel TDX"]
        T[(Table<br/>public)]
        D[(Deck<br/>no readers)]
        H[(Hand ×n<br/>player + session key only)]
        V{{VRF oracle}}
    end
    L -- "start_game + delegate" --> T & D & H
    T -- "start_hand: blinds, request randomness" --> V
    V -- "deal(randomness)" --> D
    D -- "hole cards" --> H
    T -- "finish_game: wipe secrets,<br/>commit + undelegate" --> S
```

1. **Sit down on Solana.** Creating or joining a table is one wallet signature: the buy-in goes into a program-owned vault, and you register a **session key** that can act only at this table and can never move your funds.
2. **The table moves into the TEE.** When the seats fill, the table, the deck and every hand are delegated to MagicBlock's TEE validator. From then on, every action is an ephemeral-rollup transaction: about 50 ms, no gas, no wallet popups.
3. **Private by construction.** Each account gets an ephemeral permission:
   - **Table:** public. Bets, the board and the pot are visible to everyone, including spectators.
   - **Your hand:** readable by your wallet and your session key only.
   - **The deck:** private with **no members at all**. Only the program, running inside the enclave, ever sees the card order.
4. **Showdown reveals only what poker reveals.** Hands that reach showdown flip to public. Folded hands are never revealed.
5. **Settle on Solana.** When one player holds every chip, the program wipes the deck and every hand, then commits and undelegates the table and deck. The vault pays the winners: 100% for 2–3 players, 65/35 for 4–6, minus a 2.5% protocol fee on paid tables. The wiped hands come back to Solana afterwards in small batches (`release_hands`), because one commit intent can only carry a few accounts.

### Cash games: sit down and leave at any time

A Sit & Go locks its seats and plays until one player has every chip. A cash game (`blind_increase_hands = 0`) never locks: blinds are fixed, there are no places, and players come and go while the table stays inside the TEE.

1. **Buy in on Solana.** `buy_in` takes the chips you choose (10 to 1,000 big blinds) and pays `chips × chip value` into the table's vault. It creates your hand and a `Ticket` that records what you bought. One wallet signature.
2. **Join the running table.** Your session key delegates the ticket and hand to the TEE (only your own ticket proves you may). Then `take_seat` sits you in the seat you tapped, even mid-hand: you are dealt in from the next hand. Away players are skipped and post no blinds.
3. **Leave whenever you like.** `stand_up` (between hands, or any time you're not in the hand) frees the seat, writes your final stack onto the ticket, wipes your hand and commits both back to Solana. `cash_out` then pays your chips from the vault to your wallet and returns all rent. Chips are conserved and there is no fee, so the vault always holds exactly what the seated players own.
4. **Nobody gets stuck.** A player who runs out of chips gets a moment to buy back in; one who has walked away is stood up after a minute. Their chips still go only to them, and any browser at the table (or the keeper) pays them out without them coming back.

### A table that feels alive

- **Show your cards, by choice.** Once a hand is over, `show_hand` updates the caller's own hand permission to public, for example to show a bluff. It checks that the signer is that seat's wallet or session key, so nobody can show someone else's cards. The next deal makes the hand private again.
- **Reactions, quick chat and throwables.** `emote` packs an emoji, a quick-chat phrase ("Nice hand!") or an item thrown at another seat (🍅 🍺 🌹 💣 👑) into one byte. Each is a rollup transaction: free and about 50 ms for everyone at the table. Thrown items fly across the felt and splat on the target.
- **Rabbit hunt.** When a hand ends before the river, `rabbit_hunt` turns over the cards that would have come, straight from the sealed deck with the same burns. Only the program inside the TEE can read the deck, so this is a controlled reveal of exactly those cards and nothing else. They are marked so they can never count as the real board.
- **Your own name.** `set_name` stores a table name on Solana (a `Profile` PDA per wallet), shown at tables and on the leaderboard.
- **Robots with styles.** Sparko the maniac (shows his bluffs), Trylon the rock, Perisphere the calling station, Futurama the gambler and Elektro the machine. They run in your browser with their own keys, under the same TEE rules as you.
- **On-chain leaderboard.** `settle` writes each human's result into a per-wallet `PlayerStats` account (games, wins, paid finishes, hands, SOL won) and bumps protocol-wide counters. Scores can't be submitted or edited by anyone; games against robots rank on their own board.
- **Share cards.** `/api/card` renders a 1200×630 result image; `/r` is the share page X previews.
- **Daily free-roll.** One free six-seat Sit & Go every day at 9:00 PM India time. Its table id comes from the date, so everyone lands on the same table; the site opens it on demand and it starts on time with whoever is seated. Results stay on-chain (free-roll tables are never closed) and feed a points board (1st 10, 2nd 6, 3rd 4…) on the leaderboard.
- **Player profiles.** `teexas.fun/p/<name or wallet>`: wins, games, best finish, hands, leaderboard rank and trophies, read from the player's on-chain record, with its own share image.
- **Table colours.** Green, navy or red felt, picked per player from the table header.
- **Trophy NFTs.** A winner can mint a Metaplex Core NFT into the Teexas Trophies collection, one per win recorded in their on-chain `PlayerStats`.
- **Take your SOL home.** The Guest pass is a burner wallet in the browser; **Send to my wallet** moves its balance to any address you own.
- **Real chips.** Bets are made up the way a dealer would make change (5, 25, 100, 500, 1K, 5K chips in the house colours), slide out from the player's seat, sweep into the pot when a betting round ends, and the pot slides to the winner.

### The shuffle nobody can predict

```
seed = SHA-256( VRF output ‖ entropy pool ‖ hand number )
```

- **MagicBlock VRF** is requested inside the rollup and delivered to the `deal` callback. The callback is authenticated by the VRF program's scoped identity, so the result can't be spoofed.
- **The entropy pool** lives in the private deck account. **Every player action stirs in 32 fresh random bytes** from that player's browser. The VRF oracle never learns the pool; players never learn the VRF output. Neither side alone can predict a deal.
- The pool is ratcheted with each hand's randomness, so no seed is ever reused. The table shows a public counter of how many times the pool was stirred.

### Anyone can keep a game alive

Every step that advances a game (deal, timeout, showdown, finish, and standing up an absent player at a cash table) is permissionless and free on the rollup. Nobody votes and nothing pauses: a player whose shot clock runs out is checked or folded for and marked **away**, and from then on their turns are played the instant they come up (they keep posting blinds, as in any tournament) until they press **I'm back**. In the app, every player's browser *and every spectator's* acts as a croupier. When everyone has left, a keeper finishes the game: it settles the prize pool, returns the hands and refunds every lamport of rent. At cash tables it stands up absent players and pays every finished ticket to its player. It runs around the clock on [GitHub Actions](.github/workflows/keeper.yml) and only touches tables nobody has moved for 20 seconds, so it never races players.

```bash
npx ts-node --transpile-only scripts/keeper.ts --network devnet --payer ~/.config/solana/id.json
```

## MagicBlock features used

| Feature | Where |
|---|---|
| **Private Ephemeral Rollup (TEE)** | Table, deck and hands are delegated to the TEE validator. `CreateEphemeralPermissionCpi` and `UpdateEphemeralPermissionCpi` make the deck member-less, each hand owner-only, and showdown hands public. |
| **Ephemeral Rollup** | Every betting action, ~50 ms and gasless. |
| **VRF** | `create_request_scoped_randomness_ix` from inside the rollup; the `#[vrf_callback]` `deal` instruction shuffles and deals. |
| **Delegation lifecycle** | `#[delegate]` on base; `MagicIntentBundleBuilder::commit_and_undelegate` returns the table and deck for settlement, and wiped hands in batches sized to the committor's intent limit. At cash tables, single players' hands and tickets are delegated and undelegated **while the game keeps running**. Commits are disabled during play (`commit_frequency_ms = u32::MAX`), so hidden state never reaches the base layer. |
| **TEE auth & attestation** | `getAuthToken` lets session keys read their own hands without popups. `verifyTeeRpcIntegrity` checks the Intel TDX quote in the browser. |
| **Session keys** | A table-scoped burner key registered on-chain at `join_table`. The program accepts it for gameplay only; payouts always go to the wallet. |
| **Player-controlled permissions** | `show_hand` lets a hand's owner (and only them) update its permission to public after a hand. |
| **Validator pinning** | `delegate_pda` only delegates to MagicBlock's TEE validator, so no account can be sent to a non-private rollup. |

## We attacked our own tables

[`tests/security.ts`](tests/security.ts) attacks a live table from every angle we could think of. **On devnet, against MagicBlock's production TEE:**

| Attack | Result |
|---|---|
| An opponent requests your hand from the rollup | `null`, not served |
| A stranger with their own valid auth token | `null`, not served |
| A request with no token at all | Refused |
| [A rogue on-chain program](programs/rogue/src/lib.rs) takes your hand as input and copies it into a public account and the logs | **`403 Forbidden: Access denied`** at the TEE gate |
| Read the deck after the game ends | Wiped before anything is committed back to Solana |

[`tests/griefing.ts`](tests/griefing.ts) and the heads-up suite cover the permissionless steps a stranger could abuse:

| Attempt | Result |
|---|---|
| A stranger delegates a seated player's hand before the table does (front-running the start) | Refused: only someone at the table may delegate |
| Delegate a hand to a validator other than the TEE | Refused |
| Pull a hand out of the rollup before the first deal (it holds no cards yet) | Refused: only dealt-then-wiped hands can be released |
| Settle a table while leaving the players' records out, to keep a result off the leaderboard | Refused: every human's record must be passed |
| Show another player's hand, or your own mid-hand | Refused |
| Cash game: delegate someone else's ticket or hand | Refused: only the ticket's player or session key |
| Cash game: stand up a player who is present and has chips | Refused: only for players who are away or out of chips, and their chips still go to them |
| Cash game: leave in the middle of a hand you're in | Refused: between hands only |
| Cash game: cancel someone else's buy-in | Refused: only the player can, before it's delegated |

## Tests

| Suite | What it covers |
|---|---|
| `cargo test -p teexas` | 13 Rust tests. Hand evaluator categories and ordering; heads-up and 3-way side pots; uncalled-bet refunds; min-raise rules; timeouts and sit-out; blind levels; a cash table that skips away players and never ends. Plus a **fuzz test: 400 random tournaments of 2–6 players** (random folds, raises, all-ins and timeouts) asserting chip conservation, empty busted seats, unique cards and a single winner. |
| `yarn test:local` / `yarn test:devnet` | 29 integration tests on a real rollup: **cash games** (buy-in limits, stranger delegation, a refunded cancel, picking a seat, joining mid-hand, leaving between hands for exactly your chips, buying back in with private cards, and every chip paid back when everyone leaves), griefing (front-running delegation, the wrong validator, an early hand release), lobby rules (leave and rejoin a seat; once the creator leaves, any seated player can start, a stranger can't), a full heads-up Sit & Go from lobby to payout (including showing a folded hand, refusing to show mid-hand or someone else's hand, reactions, and the player records written at settlement), a **six-player tournament** (many all-ins, side pots, bust order, batched hand release), and the security suite. **All pass on devnet against the real TEE.** |
| `node scripts/ui-e2e.mjs` | Headless Chrome plays a full practice tournament through the UI: guest wallet, robots, delegation, play, settlement. |
| `node scripts/first-time.mjs` | A brand-new visitor with an empty wallet: auto-funded by the faucet, first decision in under 20 s. |
| `node scripts/two-players.mjs` | Two humans in separate browsers plus a spectator: invite link, paid buy-in, play, payout, rent refunds. |
| `node scripts/cross-device.mjs` | A player reopens their seat on a second device and keeps playing with their wallet. |
| `node scripts/features.mjs` | Reactions, folding and showing your cards, the share card, one-click Play again, no raw errors in the ledger, and the leaderboard entry after settlement. |
| `node scripts/cash-ui.mjs` | A cash game in two browsers: open a table with your own buy-in, a friend joins from the invite link on a phone and picks their chips, they play, the friend leaves and is paid; then sits back down, closes the phone mid-game and is stood up and paid without coming back. |
| `node scripts/rejoin.mjs` | Two friends: leave and rejoin a lobby seat, reload, start, close the tab mid-game and come back through the invite link. |
| `node scripts/layout.mjs` | The table fits the window with no page scroll at 1280×720 to 1920×1080 and on a phone, with every seat clear of the bars; the shot clock shows; the account panel closes; results fit a laptop screen. |
| `node scripts/overflow.mjs <url>` | Lists anything wider than the screen at desktop and phone widths. |

The fuzz test earns its keep: it caught a bug where a busted player's stale bets leaked into later side pots. Without the fix it fails on game 1.

## Screens

| Landing · live peek demo | Card room |
|---|---|
| <img src="docs/media/landing-proof.jpg" alt="Landing page live proof: real requests to the TEE for a deck return null"> | <img src="docs/media/lobby.jpg" alt="Card room lobby with boarding and in-play tables"> |
| **Mid-hand, your cards only** | **Final standings, settled on Solana** |
| <img src="docs/media/table-midhand.jpg" alt="Five-seat table mid-hand"> | <img src="docs/media/results.jpg" alt="Final standings with the PAID seal"> |

The art direction is **security printing at the 1939 World's Fair**: banknote guilloché generated procedurally from layered polar waves (every player and every hand gets its own rosette), vermilion seals, Art Deco *Big Shoulders* type from Chicago (home of two World's Fairs), and a felt card room. The practice robots are named after the stars of the 1939 fair: Elektro, Sparko, Trylon, Perisphere and Futurama.

## Run it

**Prerequisites:** Rust, Solana CLI 3.x, Anchor 1.0.2, Node 20+, Yarn 1, and `npm i -g @magicblock-labs/ephemeral-validator`.

```bash
yarn install
yarn build                 # anchor build (TEE validator only) + copy IDL into sdk/
yarn localnet              # builds a --features localnet copy, then base + rollup + TEE emulator + VRF oracles
yarn test:local            # integration + security suites
cargo test -p teexas       # engine unit tests + fuzz
yarn dev                   # app on http://localhost:3000 against the local stack
```

Against devnet. Two settings matter when deploying the app (for example on Vercel, with Root Directory `app`):

| Env var | What it does |
|---|---|
| `FAUCET_SECRET_KEY` | A funded devnet keypair (JSON byte array) that pays the on-site free test SOL. Keep it out of git. |
| `NEXT_PUBLIC_FAUCET_CLOSES_AT` | When the free test SOL window ends (ISO time). Set it to launch time + 3 days; afterwards players bring their own devnet SOL from faucet.solana.com. |


```bash
./scripts/deploy-devnet.sh # refuses a localnet build, extends if needed, deploys, verifies the bytes
TEEXAS_NETWORK=devnet yarn test:devnet
cd app && NEXT_PUBLIC_NETWORK=devnet yarn dev
cd app && yarn build       # production build (defaults to devnet)
node scripts/hidden-players.mjs   # keep our own test wallets off the leaderboard
```

## Repository

```
programs/teexas/        Anchor program
  src/lib.rs            instructions: lobby, delegation, start_hand/deal (VRF), act, show_hand, emote, timeout,
                        showdown, finish, settle (+ player stats)
  src/poker/engine.rs   pure NLHE state machine: blinds, betting rounds, side pots, busting, places (+ fuzz test)
  src/poker/eval.rs     7-card hand evaluator
programs/rogue/         adversarial program used by the security suite
sdk/                    TypeScript client shared by tests, app and keeper
app/                    Next.js 16 app (landing, card room, table, faucet API)
tests/                  integration + security suites (localnet or devnet)
scripts/                localnet stack, keeper, UI e2e and screenshot capture
```

## Roadmap

- **Tournaments with more seats:** multi-table Sit & Gos that rebalance between rollups.
- **SPL buy-ins:** USDC via MagicBlock's Ephemeral SPL Token, with private balances.
- **One-step cash-out:** pay a leaving player inside the same commit with Magic Actions, instead of a separate `cash_out`.
- **A private-game SDK:** the "member-less deck + owner-only hands" pattern generalises to any hidden-information game (Blackjack, Liar's Dice, Mahjong, trading-card games).

## License

MIT
