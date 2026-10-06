"use client";

import { useId } from "react";
import { SUIT_PATHS } from "../cards/PlayingCard";

/** The Teexas mark: a spade with a keyhole cut through it — poker, sealed. */
export function LogoMark({ className, color = "var(--color-seal)", title = "Teexas" }: { className?: string; color?: string; title?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={title}>
      <defs>
        <mask id={`teexas-kh-${id}`}>
          <rect width="100" height="100" fill="white" />
          <circle cx="50" cy="50" r="9.5" fill="black" />
          <path d="M45.5 54 h9 l3.2 17 h-15.4z" fill="black" />
        </mask>
      </defs>
      <path d={SUIT_PATHS.s} fill={color} mask={`url(#teexas-kh-${id})`} />
    </svg>
  );
}
