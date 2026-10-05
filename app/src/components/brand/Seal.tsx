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
          fontFamily="var(--font-shoulders-stencil)"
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
