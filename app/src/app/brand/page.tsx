"use client";

import { CONCEPTS } from "@/components/brand/LogoConcepts";
import { Nav } from "@/components/ui/Nav";

/** Logo exploration: each concept at hero size, in lockups, at favicon size and as an X avatar. */
export default function Brand() {
  return (
    <>
      <Nav />
      <main className="mx-auto max-w-[1360px] px-4 sm:px-8 pb-24">
        <div className="t-label text-seal mt-6">Brand · logo concepts</div>
        <h1 className="t-inline text-[clamp(56px,8vw,110px)] mt-3">Pick a mark</h1>
        <p className="mt-4 text-[19px] text-ink-soft max-w-[60ch]">
          Four directions in the Teexas art direction. Each is shown large on paper and on the night felt, as a wordmark
          lockup, at favicon sizes, and cropped to a circle the way X shows profile pictures.
        </p>
        <div className="mt-12 space-y-10">
          {CONCEPTS.map(({ key, name, Mark, why }, i) => (
            <section key={key} className="frame paper p-6 sm:p-8" id={key}>
              <div className="flex flex-wrap items-baseline justify-between gap-4">
                <h2 className="t-display text-[44px]">
                  <span className="font-serif text-seal mr-3">{["A", "B", "C", "D"][i]}.</span>
                  {name}
                </h2>
                <p className="max-w-[62ch] text-[16px] text-ink-soft">{why}</p>
              </div>
              <div className="mt-6 grid grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr] gap-5">
                <div className="aspect-square border border-ink/20 flex items-center justify-center p-10 paper-deep">
                  <Mark className="w-full h-full" tone="ink" />
                </div>
                <div className="aspect-square night flex items-center justify-center p-10">
                  <Mark className="w-full h-full" tone="paper" />
                </div>
                <div className="col-span-2 lg:col-span-1 flex flex-col gap-5">
                  <div className="border border-ink/20 flex items-center gap-4 px-6 py-6">
                    <Mark className="w-16 h-16 shrink-0" tone="ink" />
                    <div>
                      <div className="t-inline text-[54px] leading-none">Teexas</div>
                      <div className="t-label text-ink-faint mt-1">Hold&apos;em · nobody sees your cards</div>
                    </div>
                  </div>
                  <div className="bg-ink flex items-center gap-4 px-6 py-6">
                    <Mark className="w-16 h-16 shrink-0" tone="paper" />
                    <div className="t-inline text-[54px] leading-none text-paper">Teexas</div>
                  </div>
                  <div className="flex items-end gap-6 border border-ink/20 px-6 py-5">
                    {[64, 32, 16].map((s) => (
                      <div key={s} className="flex flex-col items-center gap-1">
                        <div className="bg-ink flex items-center justify-center rounded-[18%]" style={{ width: s, height: s, padding: s * 0.12 }}>
                          <Mark className="w-full h-full" tone="paper" />
                        </div>
                        <span className="t-label !text-[9px] text-ink-faint">{s}px</span>
                      </div>
                    ))}
                    <div className="ml-auto flex items-center gap-3">
                      <div className="w-[72px] h-[72px] rounded-full overflow-hidden bg-ink flex items-center justify-center p-3.5 ring-4 ring-paper shadow">
                        <Mark className="w-full h-full" tone="paper" />
                      </div>
                      <div className="leading-tight">
                        <div className="font-semibold text-[15px]">Teexas Hold&apos;em</div>
                        <div className="text-[13px] text-ink-faint">@teexasholdem</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          ))}
        </div>
      </main>
    </>
  );
}
