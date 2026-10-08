/** Casino chip with dashed edge spots and an engraved inner ring. */
const PALETTE = [
  { min: 0, body: "#eee6d3", edge: "#17140f", text: "#17140f" },
  { min: 25, body: "#a73827", edge: "#eee6d3", text: "#eee6d3" },
  { min: 100, body: "#1b2a44", edge: "#e0bf74", text: "#e0bf74" },
  { min: 500, body: "#17140f", edge: "#a73827", text: "#e0bf74" },
  { min: 2500, body: "#b48a3c", edge: "#17140f", text: "#17140f" },
];

export function chipColors(amount: number) {
  return [...PALETTE].reverse().find((p) => amount >= p.min) ?? PALETTE[0];
}

export function Chip({ amount, size = 22, className }: { amount: number; size?: number; className?: string }) {
  const c = chipColors(amount);
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden>
      <circle cx="20" cy="20" r="19" fill={c.body} stroke="#0b0a08" strokeWidth="1" />
      <circle cx="20" cy="20" r="16.5" fill="none" stroke={c.edge} strokeWidth="4.5" strokeDasharray="5.2 3.4" />
      <circle cx="20" cy="20" r="11" fill={c.body} stroke={c.edge} strokeWidth="0.8" />
      <circle cx="20" cy="20" r="8.5" fill="none" stroke={c.edge} strokeWidth="0.4" strokeDasharray="1 1.2" />
    </svg>
  );
}

/** A small stack of chips that grows with the amount. */
export function ChipStack({ amount, className }: { amount: number; className?: string }) {
  const n = Math.min(5, Math.max(1, Math.ceil(Math.log10(Math.max(amount, 1) + 1) * 1.6)));
  return (
    <div className={`relative ${className ?? ""}`} style={{ width: 22, height: 22 + (n - 1) * 3 }}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="absolute left-0" style={{ bottom: i * 3 }}>
          <Chip amount={amount} size={22} />
        </div>
      ))}
    </div>
  );
}
