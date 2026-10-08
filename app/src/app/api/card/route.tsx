import { ImageResponse } from "next/og";
import { cardParams, placeLine } from "@/lib/share";

/**
 * Share card for a finished game, 1200×630 (X / Open Graph). Everything is in
 * the query string, so the image needs no chain lookups and caches forever.
 */

const INK = "#17140f";
const PAPER = "#eee6d3";
const SEAL = "#c2412d";
const FAINT = "#7a705f";
const NOTE = "#2f5b4c";

const fonts = new Map<string, Promise<ArrayBuffer>>();
function googleFont(family: string, weight: number) {
  const key = `${family}:${weight}`;
  if (!fonts.has(key)) {
    fonts.set(
      key,
      (async () => {
        // Without a browser user agent Google Fonts serves TrueType, which Satori reads.
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}`)).text();
        const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
        if (!url) throw new Error(`font ${key} not found`);
        return (await fetch(url)).arrayBuffer();
      })(),
    );
  }
  return fonts.get(key)!;
}

/** Banknote guilloché: layered polar waves, as on the site. */
function rosette(seed: number, color: string) {
  const paths: string[] = [];
  const steps = 260;
  const lines = 16;
  for (let k = 0; k < lines; k++) {
    let d = "";
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const r = 70 + 14 * Math.sin(9 * t + (k * 2 * Math.PI) / lines) + 7 * Math.sin((5 + (seed % 3)) * t - (k * Math.PI) / lines);
      d += `${i ? "L" : "M"}${(r * Math.cos(t)).toFixed(2)} ${(r * Math.sin(t)).toFixed(2)}`;
    }
    paths.push(`<path d="${d}Z" fill="none" stroke="${color}" stroke-width="0.45"/>`);
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-100 -100 200 200">${paths.join("")}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><mask id="k"><rect width="100" height="100" fill="#fff"/><circle cx="50" cy="50" r="9.5" fill="#000"/><path d="M45.5 54h9l3.2 17h-15.4z" fill="#000"/></mask></defs><path d="M50 5c30 25 44 40 44 57 0 13-10 22-22 22-8 0-15-4-18-10 1 9 5 16 13 22H33c8-6 12-13 13-22-3 6-10 10-18 10C16 84 6 75 6 62 6 45 20 30 50 5Z" fill="${SEAL}" mask="url(#k)"/></svg>`,
).toString("base64")}`;

export async function GET(req: Request) {
  const q = cardParams(new URL(req.url).searchParams);
  const [display, mono] = await Promise.all([googleFont("Big+Shoulders", 900), googleFont("IBM+Plex+Mono", 500)]);
  const won = q.place === 1;
  const headline = won ? "I won." : placeLine(q.place, q.players);

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, fontFamily: "Mono", position: "relative" }}>
        {/* Frame */}
        <div style={{ position: "absolute", top: 22, left: 22, width: 1156, height: 586, border: `3px solid ${INK}`, display: "flex" }} />
        <div style={{ position: "absolute", top: 32, left: 32, width: 1136, height: 566, border: `1px solid ${INK}`, display: "flex" }} />
        {/* Guilloché */}
        <img src={rosette(q.seed, NOTE)} width={620} height={620} style={{ position: "absolute", right: -120, top: 6, opacity: 0.32 }} />

        <div style={{ display: "flex", flexDirection: "column", padding: "62px 70px", width: "100%" }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 19, letterSpacing: 4, color: FAINT }}>
            <img src={LOGO} width={34} height={34} style={{ marginRight: 14 }} />
            TEEXAS HOLD&apos;EM · TABLE {q.serial}
          </div>

          <div style={{ display: "flex", fontFamily: "Display", fontSize: 168, lineHeight: 0.9, marginTop: 34, textTransform: "uppercase", color: won ? SEAL : INK }}>
            {headline}
          </div>
          <div style={{ display: "flex", fontFamily: "Display", fontSize: 76, lineHeight: 1, marginTop: 14, textTransform: "uppercase" }}>
            Nobody saw my cards.
          </div>

          <div style={{ display: "flex", marginTop: "auto", alignItems: "flex-end", justifyContent: "space-between" }}>
            <div style={{ display: "flex", flexDirection: "column", fontSize: 21, letterSpacing: 2, maxWidth: 740 }}>
              <div style={{ display: "flex", textTransform: "uppercase" }}>
                {q.name} · {q.players} players · {q.hands} hands{q.practice ? " · vs. robots" : ""}
              </div>
              <div style={{ display: "flex", color: FAINT, marginTop: 8, fontSize: 17 }}>
                Dealt inside a MagicBlock TEE rollup · settled on Solana
              </div>
            </div>
            {q.won > 0 && (
              <div
                style={{
                  display: "flex",
                  border: `4px solid ${SEAL}`,
                  color: SEAL,
                  padding: "10px 18px",
                  fontFamily: "Display",
                  fontSize: 44,
                  transform: "rotate(-6deg)",
                  textTransform: "uppercase",
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                  background: PAPER,
                }}
              >
                Paid {q.wonSol} SOL
              </div>
            )}
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Display", data: await display, weight: 900, style: "normal" },
        { name: "Mono", data: await mono, weight: 500, style: "normal" },
      ],
      headers: { "cache-control": "public, max-age=31536000, immutable" },
    },
  );
}
