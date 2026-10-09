# Teexas: the 90-second film

Two cuts, rendered frame by frame from the app's own cards, chips and guilloche art:

- `teexas-film-16x9.mp4`: 1920×1080, 60 fps, the master
- `teexas-film-9x16.mp4`: 1080×1920, 60 fps, for X, Instagram and phones

All on-screen text works with the sound off. The score and every sound effect are synthesized from the same timeline as the picture, so each card snap and chip clack lands on its frame. There is no narration track; the voiceover script below is timed to the cut if you want to record one.

Re-render (from the repo root, with the app served on port 3200, e.g. `next build && next start -p 3200`):

```bash
node scripts/film-render.mjs --out teexas-film-16x9.mp4
node scripts/film-render.mjs --aspect 916 --out teexas-film-9x16.mp4
```

Play it in the browser with sound at `/film?play=1` (click once to start), or hold any frame with `/film?t=51.4`.

---

## The brief

**Role.** Senior motion designer and technical explainer.

**Audience.** Hackathon judges (Solana Blitz v9, Colosseum). They should finish the film knowing what Teexas is, how a hand plays inside it, what powers it, and why it beats existing poker apps.

**Project in one line.** Teexas is No-Limit Texas Hold'em on Solana where nobody can see your cards, not even the house: the cards are dealt inside a MagicBlock Private Ephemeral Rollup running in an Intel TDX enclave.

**What makes it different.**

1. **Private by construction.** The deck's permission has no members, so nobody can read it; each hand is readable only by its player's wallet and session key; only hands that reach showdown go public.
2. **A shuffle nobody can predict.** MagicBlock VRF mixed with an entropy pool that every player action stirs: `seed = SHA-256(VRF ‖ entropy pool ‖ hand #)`.
3. **Fast and free to play.** About 50 ms a move on the rollup, no gas, no wallet popups (a table-scoped session key signs), with buy-ins and payouts in a Solana vault.

**Tech to show (only what exists).**

- Frontend: Next.js 16, React; session key in the browser; TEE auth token and Intel TDX attestation check.
- Game server: none. Every step that moves a game (deal, timeout, showdown, finish) is permissionless; any browser at the table and a keeper on GitHub Actions can crank it.
- Fairness: MagicBlock VRF plus player entropy; ephemeral permissions (deck: no readers; hands: owner only).
- Chain: Solana (devnet), Anchor program: lobby, buy-ins, vault PDA, settlement, on-chain leaderboard, cash-game tickets.
- Rollup: MagicBlock Private Ephemeral Rollup; delegate, then commit and undelegate with every secret wiped.
- Also: cash games (sit in any seat, leave any time, chips paid back in SOL), robots with five styles, reactions, quick chat and throws, show your cards, rabbit hunt, trophy NFTs (Metaplex Core), Guest pass wallet.

**Accuracy rules.** No invented users, volumes or stats. Every claim on screen comes from the build or its test suite: "~50 ms a move", "403 at the TEE gate" (`tests/security.ts`), "29 / 29 pass on devnet against the real TEE" (`yarn test:devnet`, 2026-10-09), and the 2007 insider case from the README.

**Look.** Casino noir: near-black felt green, gold `#e0bf74`, ivory card faces `#f8f2e4`, the seal red `#a73827`. Big Shoulders for titles and the wordmark, Newsreader italic for statements, IBM Plex Mono for technical labels. Diagrams in thin gold lines on dark with corner brackets. No slot-machine clichés, no confetti, no mascots.

**Motion rules.** A moving card means information moving; a moving chip means value moving. Cards lift off the felt as they turn (the shadow drops away) and land with a small overshoot. Objects carry between scenes (the hook card is taken by the server; chips become the logo; the table becomes the rollup in the diagram; the final card turns into the logo). One idea on screen at a time; key lines hold for at least two seconds. Tension builds through flop, turn and river (a riser and a slow river turn) and releases at showdown.

**Sound.** 96 BPM jazz-noir in D minor (walking bass, Rhodes, brushes, swung ride) with a soft electronic pulse under the hand and a sixteenth-note pulse under the architecture. Card snaps, flips, chip clacks, felt slides, lock clicks, VRF blips. The last chord lifts to D major as the logo card turns over. Mastered to about -15 LUFS.

---

## Storyboard

One bar of music = 2.5 s.

| Time | Scene | Picture | On-screen text |
|---|---|---|---|
| 0:00–0:07 | **Hook** | Darkness. A spotlight opens on felt; a single card spins in (its face, the ace of spades, flashes past) and lands face down with a snap. | *Online poker asks you to* **trust the dealer.** |
| 0:07–0:11 | **Problem 1** | The card is carried into a dark server cabinet's porthole; it turns face up inside; a red scan line passes and an eye opens above it. | *The dealer is a server.* / **And the server sees every card.** · `2007 · an insider account watched players' hole cards` |
| 0:11–0:15 | **Problem 2** | Five cards face up on a scrolling public ledger of hex; ten eyes open around them. | *Put it on a public chain?* / **Now everyone sees every card.** · `every account on a public chain is readable by anyone` |
| 0:15–0:20 | **Problem 3** | A locked card inside rotating rings between Player A and Player B; messages bounce back and forth; a clock keeps turning. Everything sweeps away. | *Cryptographic poker hides them…* / **…but every move takes seconds.** · `many round-trips for every single move` |
| 0:20–0:30 | **Reveal** | Chips fly in from every edge and stack into the keyhole spade; a flash, and they become a gold mark with a sheen and a lit keyhole. TEEXAS rises letter by letter. | **TEEXAS** · HOLD'EM · *Nobody sees your cards.* / **Not even the house.** · `Trustless No-Limit Hold'em · Solana · MagicBlock` |
| 0:30–0:34 | **01 Join** | The table fades in; three seats; an architecture panel slides in (Browser, Solana, TEE rollup, VRF). A "Guest pass · 1 signature" tag; the browser node lights, a pulse runs to Solana; a key appears beside your seat. | `A session key plays for you. It can never move your funds.` |
| 0:34–0:39 | **02 Shuffle in the TEE** | A gold frame draws around the table: PRIVATE EPHEMERAL ROLLUP · INTEL TDX. The deck drops in; a VRF orb flies in and flashes; sparks of entropy fly from every seat; the formula types out; the deck riffles and locks. | `seed = SHA-256( VRF ‖ player entropy ‖ hand # )` · `Table, deck and every hand move into a sealed enclave.` · `The deck has no readers. Not even the house.` |
| 0:39–0:43 | **03 Deal** | Six cards arc out one by one with snaps; opponents' cards get locks; yours turn face up (A♠ K♠) with a foil sheen. | `Your cards: readable by your key only.` |
| 0:43–0:50 | **04 Bet** | Raise, call, call; the flop turns (K♦ 7♠ 2♠); bet, raise, call, fold (Brass Falcon's cards slide to the muck, still locked); the turn (9♣); bet, call; the river turns slowly (Q♠) while the camera leans in. Each move pulses from your browser to the rollup. | `~50 ms a move · no gas · no wallet popups` |
| 0:50–0:53 | **05 Showdown** | Velvet Comet's lock opens and their cards turn; the five spades glow; everything else dims. | **FLUSH · YOU WIN** · `Showdown hands go public. Folded hands never do.` |
| 0:53–0:55 | **06 Settle on Solana** | The pot slides to you; every card dissolves (secrets wiped); a pulse goes rollup → Solana → your browser. | `Secrets wiped, then back to Solana. The vault pays the winner.` |
| 0:55–1:06 | **Under the hood** | The full diagram builds on a drafting grid: the rollup with TABLE (public), DECK (no readers), HANDS (owner only); your browser; Solana; VRF; the keeper. Pulses run on every wire with real labels. | *No game server.* **The dealer is a program in a TEE.** |
| 1:06–1:10 | **Proof** | The diagram dims; three lines slide in. | **WE ATTACKED OUR OWN TABLES.** · *A rogue program tried to copy a hidden hand* → `403 · refused at the TEE gate` · *An opponent asked the rollup for your cards* → `null · not served` · *The full test suite, run against the real TEE on devnet* → `29 / 29 pass` |
| 1:10–1:22 | **Montage** (one per bar, cut on the downbeat) | 1 Cash games: an empty seat is tapped, the buy-in sheet slides up, 1,500 chips, sit down. 2 Robots: five styled badges. 3 A tomato arcs and splats; a crown flies back with sparkles. 4 A folded hand turns up, SHOWN BY CHOICE; two ghost rabbit cards. 5 A trophy card drops, stamped ON CHAIN. | Each card: title + one line (see the film). |
| 1:22–1:30 | **Close** | Back on the felt. A card spins in and lands; it turns over (foil sheen, a warm glow, the D major chord) to reveal the Teexas logo card. Fade to black. | *Play free on devnet.* · **teexas.vercel.app** · `Built on MagicBlock · Solana` |

---

## Voiceover script

Low and unhurried, about 170 words. Times are when each line starts.

| Start | Line |
|---|---|
| 0:01 | Every online poker game asks you for one thing. |
| 0:04 | Trust the dealer. |
| 0:08 | But the dealer is a server. And the server sees every card. |
| 0:12 | Put poker on a public chain, and everyone sees them. |
| 0:16 | Cryptographic poker hides the cards. But every move takes seconds. |
| 0:22 | Teexas. Nobody sees your cards. Not even the house. |
| 0:30 | You sit down with one signature. A session key plays for you, and it can never touch your funds. |
| 0:34 | The table moves into a MagicBlock private rollup, inside an Intel TDX enclave. The shuffle mixes VRF randomness with every player's entropy. The deck has no readers. |
| 0:40 | Your cards can be read by your key, and nobody else's. |
| 0:44 | Every move takes about fifty milliseconds. No gas. No popups. |
| 0:50 | At showdown, only the hands that reach it are revealed. |
| 0:53 | Then every secret is wiped, and a Solana vault pays the winner. |
| 0:56 | There's no game server. The dealer is a program running in a TEE, and anyone can keep a table moving. |
| 1:06 | We attacked our own tables. The enclave refused every time. |
| 1:11 | Cash games you can join and leave whenever you like. Robots with personalities. Throws, chat and rabbit hunts. Results and trophies on-chain. |
| 1:23 | Teexas. Play free on devnet, at teexas dot vercel dot app. |
