import { ImageResponse } from "next/og";
import { cardParams, placeLine } from "@/lib/share";
import { GOLD, GOLD_DEEP, INK, IVORY, LOGO, SEAL, loadFonts, place, rosette } from "@/lib/cardArt";

/**
 * Share card and trophy-NFT art for a finished game, 1200×630 (X / Open
 * Graph): a collectible on the felt, with the Teexas card, a gold place
 * medallion and the result. Everything is in the query string, so the image
 * needs no chain lookups, and the CDN caches it forever.
 */

export async function GET(req: Request) {
  const q = cardParams(new URL(req.url).searchParams);
  const [display, mono] = await loadFonts();
  const won = q.place === 1;
  const headline = won ? "Winner" : placeLine(q.place, q.players);
  const field = q.practice ? `vs ${q.players - 1} robot${q.players > 2 ? "s" : ""}` : `${q.players} players`;
  const pills = [`${q.hands} hand${q.hands === 1 ? "" : "s"}`, field];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          fontFamily: "Mono",
          color: IVORY,
          backgroundImage: "radial-gradient(circle at 26% 50%, #1d6149 0%, #0f3a2c 38%, #071f17 70%, #030b08 100%)",
        }}
      >
        {/* Frame */}
        <div style={{ position: "absolute", top: 18, left: 18, width: 1164, height: 594, border: `2px solid ${GOLD}`, opacity: 0.7, display: "flex" }} />
        <div style={{ position: "absolute", top: 26, left: 26, width: 1148, height: 578, border: `1px solid ${GOLD}`, opacity: 0.35, display: "flex" }} />
        {/* Guilloché behind the cards */}
        <img src={rosette(q.seed, GOLD, 18, 0.5)} width={640} height={640} style={{ position: "absolute", left: -40, top: -5, opacity: 0.28 }} />

        {/* A face-down card peeking from behind */}
        <div
          style={{
            position: "absolute",
            left: 196,
            top: 92,
            width: 290,
            height: 406,
            transform: "rotate(9deg)",
            borderRadius: 18,
            border: `2px solid ${GOLD}`,
            backgroundImage: "linear-gradient(160deg, #1d4b3b 0%, #1a4636 20%, #153d2f 50%, #0f3328 80%, #0d2e23 100%)",
            boxShadow: "0 30px 60px rgb(var(--shade)/.55)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <img src={rosette(q.seed + 1, GOLD, 12, 0.6)} width={250} height={250} style={{ opacity: 0.8 }} />
        </div>
        {/* The Teexas card */}
        <div
          style={{
            position: "absolute",
            left: 92,
            top: 104,
            width: 290,
            height: 406,
            transform: "rotate(-7deg)",
            borderRadius: 18,
            border: `2px solid ${INK}`,
            background: IVORY,
            boxShadow: "0 34px 70px rgb(var(--shade)/.65)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ position: "absolute", top: 12, left: 12, width: 262, height: 378, borderRadius: 12, border: `1.5px solid ${GOLD_DEEP}`, display: "flex" }} />
          <div style={{ position: "absolute", top: 22, left: 26, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ display: "flex", fontFamily: "Display", fontSize: 44, color: SEAL, lineHeight: 1 }}>T</div>
            <img src={LOGO} width={28} height={28} />
          </div>
          <img src={LOGO} width={150} height={150} style={{ marginTop: -10 }} />
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 40, letterSpacing: 6, color: INK, marginTop: 18 }}>TEEXAS</div>
        </div>
        {/* Place medallion */}
        <div
          style={{
            position: "absolute",
            left: 318,
            top: 410,
            width: 150,
            height: 150,
            borderRadius: 999,
            border: `4px solid ${INK}`,
            backgroundImage: "radial-gradient(circle at 35% 30%, #fff1c9 0%, #e0bf74 45%, #b48a3c 100%)",
            boxShadow: "0 18px 36px rgb(var(--shade)/.6)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: INK,
          }}
        >
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 62, lineHeight: 1 }}>{place(q.place).toUpperCase()}</div>
          <div style={{ display: "flex", fontSize: 14, letterSpacing: 4, marginTop: 2 }}>PLACE</div>
        </div>

        {/* The result */}
        <div style={{ position: "absolute", left: 560, top: 70, width: 580, display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 18, letterSpacing: 4, color: GOLD }}>TEEXAS HOLD&apos;EM · TABLE {q.serial}</div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: won ? 150 : 128, lineHeight: 0.92, marginTop: 22, color: GOLD, textTransform: "uppercase" }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 58, lineHeight: 1, marginTop: 14, textTransform: "uppercase", color: IVORY }}>{q.name}</div>
          <div style={{ display: "flex", marginTop: 26 }}>
            {pills.map((p) => (
              <div key={p} style={{ display: "flex", border: `1.5px solid ${GOLD}`, color: GOLD, fontSize: 19, letterSpacing: 2, padding: "7px 14px", marginRight: 12, textTransform: "uppercase" }}>
                {p}
              </div>
            ))}
            {q.won > 0 && (
              <div style={{ display: "flex", background: GOLD, color: INK, fontSize: 19, letterSpacing: 2, padding: "7px 14px", textTransform: "uppercase" }}>+{q.wonSol} SOL</div>
            )}
          </div>
          <div style={{ display: "flex", fontSize: 22, marginTop: 34, color: IVORY, opacity: 0.92 }}>Nobody saw my cards. Not even the house.</div>
        </div>
        <div style={{ position: "absolute", left: 560, bottom: 54, display: "flex", fontSize: 16, letterSpacing: 2, color: GOLD, opacity: 0.8 }}>
          DEALT IN A MAGICBLOCK TEE · SOLANA · TEEXAS.FUN
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Display", data: display, weight: 900, style: "normal" },
        { name: "Mono", data: mono, weight: 500, style: "normal" },
      ],
      // Cached by the CDN for good: the same link always draws the same card.
      headers: { "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" },
    },
  );
}
