const QA: [string, string][] = [
  ["Is this real money?", "No. Teexas runs on Solana devnet with free test SOL, which isn't worth anything. Every game is free to play."],
  ["Do I need a wallet?", "No. Tap Connect, then Guest pass: you get a wallet in your browser in one tap, topped up with test SOL. Phantom works too."],
  ["Can anyone see my cards?", "Nobody: not the other players, not spectators, not us. Your hand can be read only with your key, inside an Intel TDX enclave. Open Proof at any table and try."],
  ["Is the shuffle fair?", "Every deck is shuffled from MagicBlock VRF mixed with randomness each player adds with every move. Neither the oracle nor any player can predict it."],
  ["What if someone leaves mid-game?", "Their clock runs out, the table checks or folds for them, and nobody waits. At a cash table their seat is freed after a minute and their chips go back to them."],
  ["Phone or computer?", "Both. It runs in the browser; nothing to install."],
];

export function Faq() {
  return (
    <section className="paper-deep border-b-2 border-ink">
      <div className="mx-auto max-w-[1360px] px-4 sm:px-8 py-20 sm:py-28 grid grid-cols-12 gap-y-10 lg:gap-x-8">
        <div className="col-span-12 lg:col-span-4">
          <div className="t-label text-seal">Questions</div>
          <h2 className="t-display text-[clamp(44px,6vw,84px)] mt-4">Before you sit down.</h2>
        </div>
        <div className="col-span-12 lg:col-span-8 border-t-2 border-ink">
          {QA.map(([q, a]) => (
            <details key={q} className="group border-b border-ink/25 py-5">
              <summary className="flex items-center justify-between gap-6 cursor-pointer list-none font-display font-extrabold uppercase text-[22px] sm:text-[26px] leading-tight">
                {q}
                <span className="shrink-0 w-8 h-8 border border-ink flex items-center justify-center text-[20px] transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 max-w-[62ch] text-[17px] leading-snug text-ink-soft">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
