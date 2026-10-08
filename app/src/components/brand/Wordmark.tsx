import Link from "next/link";
import { LogoMark } from "./Logo";

export function Wordmark({ tone = "ink", size = "md" }: { tone?: "ink" | "paper"; size?: "md" | "lg" }) {
  const color = tone === "ink" ? "text-ink" : "text-paper";
  return (
    <Link href="/" className={`group inline-flex items-center gap-2.5 ${color}`} aria-label="Teexas Hold'em home">
      <LogoMark className={`${size === "lg" ? "w-12 h-12" : "w-8 h-8"} transition-transform group-hover:-rotate-6`} />
      <span className={`t-inline ${size === "lg" ? "text-[56px]" : "text-[34px]"} leading-none`}>Teexas</span>
      <span className="hidden sm:inline t-label !text-[10px] !tracking-[0.2em] self-end mb-[3px] opacity-70">Hold&apos;em</span>
    </Link>
  );
}
