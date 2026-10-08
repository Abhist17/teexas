/**
 * Full stops for titles set in Big Shoulders Inline, whose own "." reads as a
 * smudge at display sizes: each one becomes a small seal-red square.
 */
export function Stop() {
  return (
    <>
      <span aria-hidden className="inline-block w-[0.11em] h-[0.11em] ml-[0.05em] bg-seal" />
      <span className="sr-only">.</span>
    </>
  );
}

/** `text` with every full stop drawn as a <Stop />. */
export function withStops(text: string) {
  const parts = text.split(".");
  return parts.map((part, i) => (
    <span key={i}>
      {part}
      {i < parts.length - 1 && <Stop />}
    </span>
  ));
}
