/** Shared by the image routes (share card, profile card): colours, fonts and art. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const INK = "#17140f";
export const IVORY = "#f8f2e4";
export const SEAL = "#a73827";
export const GOLD = "#e0bf74";
export const GOLD_DEEP = "#b48a3c";

// Fonts ship with the site (SIL Open Font License), so a card never depends on
// a third-party request. Traced into the function by next.config.ts.
const FONT_DIR = join(process.cwd(), "src/app/api/card/fonts");
let fonts: Promise<[Buffer, Buffer]> | null = null;
export const loadFonts = () =>
  (fonts ??= Promise.all([
    readFile(join(FONT_DIR, "BigShoulders-Black.ttf")),
    readFile(join(FONT_DIR, "IBMPlexMono-Medium.ttf")),
  ]).catch((e) => {
    fonts = null;
    throw e;
  }));

/** Banknote guilloché: layered polar waves, as on the site. */
export function rosette(seed: number, color: string, lines = 16, width = 0.45) {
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

export const LOGO = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><mask id="k"><rect width="100" height="100" fill="#fff"/><circle cx="50" cy="50" r="9.5" fill="#000"/><path d="M45.5 54h9l3.2 17h-15.4z" fill="#000"/></mask></defs><path d="M50 5c30 25 44 40 44 57 0 13-10 22-22 22-8 0-15-4-18-10 1 9 5 16 13 22H33c8-6 12-13 13-22-3 6-10 10-18 10C16 84 6 75 6 62 6 45 20 30 50 5Z" fill="${SEAL}" mask="url(#k)"/></svg>`,
).toString("base64")}`;

export const place = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 >= 11 && n % 100 <= 13 ? 0 : n % 10] ?? "th"}`;

