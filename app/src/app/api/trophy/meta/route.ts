/** Metadata JSON for trophy NFTs (and the collection). Everything comes from the query string. */
import { cardParams, placeLine } from "@/lib/share";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const q = url.searchParams;
  if (q.get("collection") === "1") {
    return Response.json({
      name: "Teexas Trophies",
      symbol: "TEEXAS",
      description: "Trophies for Teexas Hold'em wins. Poker dealt inside a MagicBlock TEE rollup on Solana: nobody saw their cards, not even the house.",
      image: `${origin}/icon-512.png`,
      external_url: `${origin}/leaderboard`,
    });
  }
  const k = Math.max(1, Math.min(10_000, Number.parseInt(q.get("k") ?? "1", 10) || 1));
  const r = cardParams(q);
  const card = new URLSearchParams();
  for (const key of ["p", "n", "h", "who", "t", "w", "bots"]) {
    const v = q.get(key);
    if (v !== null) card.set(key, v);
  }
  return Response.json(
    {
      name: `Teexas Trophy #${k}`,
      symbol: "TEEXAS",
      description: `${r.name} won a Teexas Hold'em table (${placeLine(r.place, r.players)}, ${r.hands} hands${r.practice ? ", vs. the robots" : ""}). Nobody saw their cards. Not even the house.`,
      image: `${origin}/api/card?${card.toString()}`,
      external_url: `${origin}/leaderboard`,
      attributes: [
        { trait_type: "Place", value: placeLine(r.place, r.players) },
        { trait_type: "Players", value: r.players },
        { trait_type: "Hands", value: r.hands },
        { trait_type: "Opponents", value: r.practice ? "Robots" : "Humans" },
        { trait_type: "Win number", value: k },
      ],
      properties: { files: [{ uri: `${origin}/api/card?${card.toString()}`, type: "image/png" }], category: "image" },
    },
    { headers: { "cache-control": "public, max-age=31536000, immutable" } },
  );
}
