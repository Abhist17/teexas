# Demo video: 2 min 30 s

Record at 1440×900 against devnet. `node scripts/record-demo.mjs` captures the raw footage automatically (see the end of this file); add the voiceover on top.

| Time | On screen | Voiceover |
|---|---|---|
| 0:00 – 0:12 | Landing hero. Hover the cards so they flip to A♠ K♠, then move away so they seal again. | "Online poker has one unsolved problem: the dealer is a server, and the server sees every card. In 2007 and 2008, insiders at two big poker sites did exactly that." |
| 0:12 – 0:25 | Scroll through the three exhibits: Sealed, Shuffled, Settled. | "Teexas is Texas Hold'em where the dealer is a MagicBlock Private Ephemeral Rollup running on Intel TDX. Your cards are encrypted to you. The deck is encrypted to no one." |
| 0:25 – 0:45 | Live proof section. Click **Try to peek**: the table returns 200, then the deck and a hand return `null`, and **ACCESS DENIED** stamps in. Point at the green "TEE attestation verified". | "This isn't a mock-up. The button sends real requests to the private rollup on devnet. The table is public; the deck and the player's hand are refused. The browser has just verified the enclave's Intel TDX attestation." |
| 0:45 – 1:00 | Card room. Pick four robots and press **Deal me in**. Show the one wallet signature. | "Sitting down is one signature: the buy-in goes into a Solana vault and a session key is registered. When the seats fill, the table, the deck and every hand are delegated to the TEE." |
| 1:00 – 1:30 | Play a hand: call, check the flop, raise the turn. Show the hand label ("Pair of Aces"), the timer ring, and the ledger filling in. | "Every action is a rollup transaction: about 50 milliseconds, no gas, no popups. Each shuffle mixes MagicBlock VRF with entropy that every action stirs in, so neither the oracle nor any player can predict a deal." |
| 1:30 – 1:50 | Open the **Proof** tab. Click **Try to peek** on each robot and the deck: every one says DENIED. | "Even our own robots can't see my cards, and I can't see theirs. Here the table checks it live." |
| 1:50 – 2:05 | Showdown: the winning five cards light up and the unused card dims. Folded hands stay face-down. | "At showdown only the hands that reach it are revealed. Folded hands stay sealed forever, just like real poker." |
| 2:05 – 2:20 | Results: final standings, then the **PAID** stamp, then "Prize pool settled on Solana" with the transaction link. | "When one player holds every chip, the program wipes every secret, returns the table to Solana, and the vault pays the winners automatically." |
| 2:20 – 2:30 | The README "We attacked our own tables" table, ending on the rogue program's `403`. Then the logo. | "We even deployed a malicious program to steal cards from inside the rollup. The TEE refused it. Teexas: nobody sees your cards. Not even the house." |

## Capturing the footage

```bash
cd app && NEXT_PUBLIC_NETWORK=devnet yarn dev --port 3100   # in one terminal
FUND_FROM=~/.config/solana/id.json node scripts/record-demo.mjs http://localhost:3100   # in another
```

The script plays a scripted session through the real app and writes `.localnet/demo/*.webm`, one file per scene. Trim them and lay the voiceover on top in any editor.
