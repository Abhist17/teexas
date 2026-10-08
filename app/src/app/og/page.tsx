import { LogoMark } from "@/components/brand/Logo";
import { Rosette } from "@/components/brand/Rosette";
import { Seal } from "@/components/brand/Seal";
import { PlayingCard } from "@/components/cards/PlayingCard";

/** 1200×630 social card, captured to public/og.png by scripts/og.mjs. */
export default function OgCard() {
  return (
    <div className="paper w-[1200px] h-[630px] relative overflow-hidden flex">
      <div className="absolute inset-[18px] border border-ink" />
      <div className="absolute inset-[24px] border border-ink/60" />
      <div className="relative z-10 pl-[72px] pt-[70px] w-[700px]">
        <div className="flex items-center gap-4 t-label text-ink-faint">
          <LogoMark className="w-9 h-9" />
          <span>Teexas Hold&apos;em</span>
          <span className="t-serial">Nº 0000001</span>
        </div>
        <h1 className="t-inline text-[112px] mt-5">
          Nobody sees
          <br />
          your cards.
        </h1>
        <p className="font-serif italic font-medium text-seal text-[52px] leading-[1.05] mt-4">Not even the house.</p>
        <p className="mt-7 text-[23px] text-ink-soft leading-snug max-w-[30ch]">
          No-Limit Hold&apos;em dealt inside a MagicBlock Private Ephemeral Rollup on Solana.
        </p>
      </div>
      <div className="absolute right-[40px] top-[45px] w-[540px] h-[540px]">
        <Rosette seed="hero" variant="lace" className="absolute inset-0 w-full h-full text-note" opacity={0.85} />
        <Rosette seed="hero-ring" variant="ring" className="absolute inset-[-4%] w-[108%] h-[108%] text-seal/50" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="relative flex">
            <div style={{ transform: "rotate(-9deg) translateX(18px)" }}>
              <PlayingCard card={null} size="xl" backSeed="hero-a" />
            </div>
            <div style={{ transform: "rotate(7deg) translateX(-18px) translateY(10px)" }}>
              <PlayingCard card={null} size="xl" backSeed="hero-b" />
            </div>
            <div className="absolute -right-16 -bottom-14 w-[150px] h-[150px]">
              <Seal word="SEALED" className="w-full h-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
