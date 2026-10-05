import Link from "next/link";
import { SuitIcon } from "../cards/PlayingCard";

export function Wordmark({ tone = "ink", size = "md" }: { tone?: "ink" | "paper"; size?: "md" | "lg" }) {
  const color = tone === "ink" ? "text-ink" : "text-paper";
  return (
    <Link href="/" className={`group inline-flex items-end gap-2 ${color}`} aria-label="Teexas Hold'em home">
      <span className={`t-inline ${size === "lg" ? "text-[56px]" : "text-[34px]"} leading-none`}>Teexas</span>
      <span className="mb-[3px] flex flex-col items-start leading-none">
        <SuitIcon suit="s" className={`${size === "lg" ? "w-4 h-4" : "w-3 h-3"} text-seal group-hover:rotate-12 transition-transform`} color="var(--color-seal)" />
        <span className="t-label !text-[9px] !tracking-[0.2em] mt-1 opacity-70">Hold&apos;em</span>
      </span>
    </Link>
  );
}
