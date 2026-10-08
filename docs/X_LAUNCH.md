# @teexas_ launch kit

Everything needed to set up and launch the X account. Assets are in `docs/brand/x/`. Regenerate them with `node scripts/brand-assets.mjs` while the app is running.

The site is live at https://teexas.vercel.app.

## Profile

| Field | Value |
|---|---|
| Profile photo | `docs/brand/x/teexas-pfp.png` (keyhole spade, 800×800) |
| Header | `docs/brand/x/teexas-banner.png` (3000×1000, the 1500×500 layout at 2×) |
| Name | Teexas Hold'em |
| Bio | Poker where nobody sees your cards. Not even the house. No-Limit Hold'em dealt inside a @magicblock TEE on @solana. Play free on devnet ↓ |
| Location | Solana |
| Website | teexas.vercel.app |

The bio is 137 characters (X allows 160).

## Pinned launch thread

Attach the demo video to post 1, and the images where noted. Every post is under 280 characters.

**1/** (attach `teexas-demo.mp4` from the GitHub release)
> In 2007, an insider at a major poker site watched every player's hole cards.
>
> We built poker where that's impossible.
>
> Teexas Hold'em: nobody sees your cards. Not even the house. 🧵

**2/**
> Online poker has one unfixed flaw: the dealer is a server, and the server sees every card.
>
> Put poker on a public chain and it's worse: every account is readable by anyone.

**3/** (attach `docs/media/table-proof.jpg`)
> Teexas deals every hand inside a @magicblock Private Ephemeral Rollup running on Intel TDX.
>
> Your two cards are readable by your key alone.
> The deck is readable by no one.

**4/**
> The shuffle nobody can predict:
>
> seed = SHA-256(VRF output ‖ secret entropy ‖ hand #)
>
> Every action you take stirs 32 random bytes into a pool only the enclave sees. The oracle can't know the pool. Players can't know the VRF.

**5/** (attach `docs/brand/x/teexas-post-peek.png`)
> We tried to cheat our own tables.
>
> An opponent asking for your hand → null
> No token → refused
> A rogue on-chain program copying your hand to a public account → 403, access denied by the TEE
>
> Tested on devnet against the real enclave.

**6/**
> It plays like a real card room:
>
> · one signature to sit
> · ~50 ms per action, zero gas, no popups
> · side pots, rising blinds, timeouts
> · winner paid from a @solana vault automatically
> · anyone watching can keep a game moving

**7/**
> Play free right now on devnet: a Guest pass funds itself in seconds, no wallet extension needed. Warm up against Elektro, Sparko and the other robots of the 1939 World's Fair.
>
> teexas.vercel.app

**8/**
> Built for #SolanaBlitz v9 (Crypto World's Fair) with @magicblock: Private ER, VRF, ephemeral permissions.
>
> Code: github.com/Abhist17/teexas
>
> Come take a seat. 🂠

## The first 7 days

| Day | Post | Attach |
|---|---|---|
| 1 | The pinned thread above | Demo video |
| 2 | "Go ahead. Try to peek." The live peek button on the landing page sends real requests for a table's deck, and the enclave refuses. Link to `teexas.vercel.app/#proof`. | `teexas-post-peek.png` |
| 3 | A design post: the guilloché patterns are generated from layered polar waves, the same technique banknotes use against forgery, and every hand gets its own card back. | `docs/media/landing-hero.jpg` |
| 4 | An engineering post: our fuzz test plays 400 random tournaments and caught a real bug where busted players' stale bets leaked into later side pots. | A screenshot of the test output |
| 5 | Meet the robots: Sparko the maniac (he shows his bluffs), Trylon the rock, Perisphere the calling station, Futurama the gambler and Elektro the machine. Even they can't see your cards. | `docs/media/table-midhand.jpg` |
| 6 | A challenge: "Beat the robots and press Post to X on the results screen." Repost the best result cards, and the top of teexas.vercel.app/leaderboard. | A result card from `/api/card` |
| 7 | Recap with the real numbers from the leaderboard page (hands dealt, players, tables) and what's next: mainnet free rolls and USDC buy-ins. | Screenshot of teexas.vercel.app/leaderboard |

Any day: "Fold, then show." Showing a bluff is a permission change only the card's owner can make. A 10-second clip of the Show my cards button and the "Shown by choice" ribbon makes a good standalone post.

## Engagement

- **Tag:** @magicblock (every post about the tech), @solana, and @colosseum when submitting to the Crypto World's Fair.
- **Hashtags:** #SolanaBlitz, plus one more at most (#Solana). More than two looks spammy.
- **Reply** under MagicBlock's Blitz announcement with a one-line pitch and the demo video.
- **Quote-post** anyone who plays it. Early players are the best marketing.
- **Post the demo video natively** on X instead of linking out; native video gets far more reach.

## Reply templates

- **"Is this real money?"** → "On devnet it's free test SOL, so anyone can play right now. Mainnet starts with free rolls."
- **"How do I know the dealer can't cheat?"** → "The dealer is code running inside an Intel TDX enclave. Try it yourself: the Proof tab asks the enclave for your opponent's cards and it refuses. teexas.vercel.app/#proof"
- **"TEEs can be broken."** → "True, a TEE is a hardware trust assumption, not math. We picked it because it's the only option fast enough for real-time poker today, and we publish exactly what's private and why."
