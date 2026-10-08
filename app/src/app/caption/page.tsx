"use client";

import { withStops } from "@/components/brand/Stop";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { GuillocheBand, Rosette } from "@/components/brand/Rosette";

/** Full-screen caption card for the demo video: /caption?k=01&t=Title&s=Subtitle&tone=night */
function Card() {
  const q = useSearchParams();
  const night = q.get("tone") === "night";
  return (
    <div className={`${night ? "night text-paper" : "paper text-ink"} w-screen h-screen relative overflow-hidden flex items-center`}>
      <Rosette
        seed={`caption-${q.get("k") ?? ""}`}
        variant="lace"
        className={`absolute -right-40 top-1/2 -translate-y-1/2 w-[900px] h-[900px] ${night ? "text-brass-light/20" : "text-note/30"}`}
      />
      <div className="absolute inset-[22px] border border-current opacity-30" />
      <div className="relative px-[120px] max-w-[1100px]">
        <div className={`t-label ${night ? "text-brass-light" : "text-seal"}`}>
          {q.get("k") ? `Nº ${q.get("k")} · ` : ""}Teexas Hold&apos;em
        </div>
        <h1 className="t-inline text-[110px] mt-6 leading-[0.9]">{withStops(q.get("t") ?? "")}</h1>
        {q.get("s") && <p className="mt-8 text-[34px] leading-snug opacity-80 max-w-[36ch]">{q.get("s")}</p>}
        <GuillocheBand className={`w-[520px] h-8 mt-12 ${night ? "text-brass-light/50" : "text-note/60"}`} waves={24} lines={6} />
      </div>
    </div>
  );
}

export default function Caption() {
  return (
    <Suspense>
      <Card />
    </Suspense>
  );
}
