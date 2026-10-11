import { useId } from "react";

/**
 * Rubber-stamp seal with text running around the rim and a slightly
 * irregular ink edge (SVG turbulence displacement).
 */
export function Seal({
  word = "SEALED",
  rim = "PRIVATE EPHEMERAL ROLLUP · INTEL TDX · ",
  className,
  color = "var(--color-seal)",
  animate = false,
}: {
  word?: string;
  rim?: string;
  className?: string;
  color?: string;
  animate?: boolean;
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 200 200" className={`${className ?? ""} ${animate ? "stamp-in" : ""}`} aria-label={word} role="img" style={{ transform: animate ? undefined : "rotate(-9deg)" }}>
      <defs>
        <filter id={`ink-${id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="3.2" />
        </filter>
        <path id={`rim-${id}`} d="M100,100 m-74,0 a74,74 0 1,1 148,0 a74,74 0 1,1 -148,0" />
      </defs>
      <g filter={`url(#ink-${id})`} fill="none" stroke={color} opacity="0.92">
        <circle cx="100" cy="100" r="94" strokeWidth="4" />
        <circle cx="100" cy="100" r="87" strokeWidth="1.4" />
        <circle cx="100" cy="100" r="58" strokeWidth="1.4" />
        <text fill={color} stroke="none" fontFamily="var(--font-plex-mono)" fontSize="12.5" fontWeight="600" letterSpacing="2.4">
          <textPath href={`#rim-${id}`}>{rim.repeat(3).slice(0, 62)}</textPath>
        </text>
        <text
          x="100"
          y="112"
          textAnchor="middle"
          fill={color}
          stroke="none"
          fontFamily="var(--font-shoulders)"
          fontWeight="800"
          fontSize={word.length > 7 ? 26 : 34}
          letterSpacing="2"
        >
          {word}
        </text>
        <path d="M100 66 l3.5 7 7.6 1.1 -5.5 5.4 1.3 7.6 -6.9 -3.6 -6.9 3.6 1.3 -7.6 -5.5 -5.4 7.6 -1.1z" fill={color} stroke="none" />
      </g>
    </svg>
  );
}

/**
 * Padlock stamp: one line arched over the top, one under the bottom, the
 * same rough ink edge as Seal.
 */
export function LockSeal({
  top = "SEALED ON-CHAIN",
  bottom = "PROVABLY FAIR",
  className,
  color = "var(--color-seal)",
}: {
  top?: string;
  bottom?: string;
  className?: string;
  color?: string;
}) {
  const id = useId().replace(/:/g, "");
  const paper = "var(--color-paper)";
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label={`${top} · ${bottom}`}>
      <defs>
        <filter id={`lk-${id}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="11" />
          <feDisplacementMap in="SourceGraphic" scale="3.6" />
        </filter>
        {/* Top text sits outside its arc, bottom text inside its arc, so both read upright. */}
        <path id={`tp-${id}`} d="M36,100 a64,64 0 0,1 128,0" />
        <path id={`bt-${id}`} d="M23,100 a77,77 0 0,0 154,0" />
      </defs>
      <g filter={`url(#lk-${id})`} opacity="0.9">
        <g fill="none" stroke={color}>
          <circle cx="100" cy="100" r="94" strokeWidth="5" />
          <circle cx="100" cy="100" r="86.5" strokeWidth="1.5" />
          <circle cx="100" cy="100" r="49" strokeWidth="2.2" />
        </g>
        <g fill={color} fontFamily="var(--font-shoulders)" fontWeight="800" fontSize="19" letterSpacing="1.4">
          <text textAnchor="middle">
            <textPath href={`#tp-${id}`} startOffset="50%">
              {top}
            </textPath>
          </text>
          <text textAnchor="middle">
            <textPath href={`#bt-${id}`} startOffset="50%">
              {bottom}
            </textPath>
          </text>
        </g>
        <path d="M30 100l3-6 3 6-3 6zM164 100l3-6 3 6-3 6z" fill={color} />
        {/* Padlock */}
        <path d="M86 95v-10a14 14 0 0 1 28 0v10" fill="none" stroke={color} strokeWidth="7" />
        <rect x="76" y="93" width="48" height="36" rx="4" fill={color} />
        <circle cx="100" cy="107" r="5" fill={paper} />
        <path d="M97.6 109h4.8l1.6 11h-8z" fill={paper} />
      </g>
    </svg>
  );
}
