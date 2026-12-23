"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Last-resort screen for an unexpected error in a page. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="min-h-svh flex items-center justify-center px-4">
      <div className="paper frame max-w-[520px] w-full p-8">
        <div className="t-label text-seal">Something went wrong</div>
        <h1 className="t-display text-[48px] mt-2">Misdeal</h1>
        <p className="mt-3 text-[18px] leading-snug text-ink-soft">
          The page hit an unexpected error. Your chips and buy-ins are safe: they live on Solana, not in this page.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button className="btn btn-ink" onClick={reset}>
            Try again
          </button>
          <Link href="/lobby" className="btn btn-paper">
            Card room
          </Link>
        </div>
      </div>
    </main>
  );
}
