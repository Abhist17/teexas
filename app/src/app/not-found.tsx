import Link from "next/link";
import { Rosette } from "@/components/brand/Rosette";
import { Nav } from "@/components/ui/Nav";

export const metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <>
      <Nav />
      <main className="relative mx-auto max-w-[1360px] px-4 sm:px-8 py-16 sm:py-24 overflow-hidden">
        <Rosette seed="not-found" variant="lace" className="absolute -right-40 -top-24 w-[560px] h-[560px] text-note/15 pointer-events-none" />
        <div className="relative">
          <div className="t-label text-seal">Error 404</div>
          <h1 className="t-inline text-[clamp(64px,11vw,150px)] mt-3">Folded</h1>
          <p className="mt-5 max-w-[42ch] text-[20px] leading-snug text-ink-soft">
            This page isn&apos;t on the table. It may have moved, or the link was mistyped.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link href="/lobby" className="btn btn-ink">
              Card room <span aria-hidden>→</span>
            </Link>
            <Link href="/" className="btn btn-paper">
              Home
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
