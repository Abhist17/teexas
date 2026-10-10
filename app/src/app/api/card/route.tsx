import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { cardParams, placeLine } from "@/lib/share";

/**
 * Share card and trophy-NFT art for a finished game, 1200×630 (X / Open
 * Graph): a collectible on the felt, with the Teexas card, a gold place
 * medallion and the result. Everything is in the query string, so the image
 * needs no chain lookups, and the CDN caches it forever.
 */

const INK = "#17140f";
const IVORY = "#f8f2e4";
const SEAL = "#a73827";
const GOLD = "#e0bf74";
const GOLD_DEEP = "#b48a3c";

// Fonts ship with the site (SIL Open Font License), so a card never depends on
// a third-party request. Traced into the function by next.config.ts.
const FONT_DIR = join(process.cwd(), "src/app/api/card/fonts");
let fonts: Promise<[Buffer, Buffer]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(join(FONT_DIR, "BigShoulders-Black.ttf")),
    readFile(join(FONT_DIR, "IBMPlexMono-Medium.ttf")),
  ]).catch((e) => {
    fonts = null;
    throw e;
  }));

/** Banknote guilloché: layered polar waves, as on the site. */
function rosette(seed: number, color: string, lines = 16, width = 0.45) {
  const paths: string[] = [];
  const steps = 260;
  for (let k = 0; k < lines; k++) {
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = 70 + 14 * Math.sin(9 * t + (k * 2 * Math.PI) / lines) + 7 * Math.sin((5 + (seed % 3)) * t - (k * Math.PI) / lines);
      d += `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
    }
    paths.push(`<path d="${d}Z" fill="none" stroke="${color}" stroke-width="${width}"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200">${paths.join("")}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><mask id="k"><rect width="100" height="100" fill="#fff"/><circle cx="50" cy="50" r="9.5" fill="#000"/><path d="M45.5 54h9l3.2 17h-15.4z" fill="#000"/></mask></defs><path d="M50 5c30 25 44 40 44 57 0 13-10 22-22 22-8 0-15-4-18-10 1 9 5 16 13 22H33c8-6 12-13 13-22-3 6-10 10-18 10C16 84 6 75 6 62 6 45 20 30 50 5Z" fill="${SEAL}" mask="url(#k)"/></svg>`,
).toString("base64")}`;

const place = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 >= 11 && n % 100 <= 13 ? 0 : n % 10] ?? "th"}`;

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
            backgroundImage: "linear-gradient(160deg, #1d4b3b, #0d2e23)",
            boxShadow: "0 30px 60px rgba(0,0,0,.55)",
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
            boxShadow: "0 34px 70px rgba(0,0,0,.65)",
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
            boxShadow: "0 18px 36px rgba(0,0,0,.6)",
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
