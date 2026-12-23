// UI polish gate: no sideways scroll, no wrapped buttons, a visible focus ring, at least 24 fps while scrolling.
// node scripts/polish.mjs [base url] [screenshot folder]
import { chromium } from "playwright-core";
const base = process.argv[2] ?? "http://localhost:3000";
const shots = process.argv[3];
const PAGES = ["/", "/lobby", "/leaderboard", "/table", "/nope"];
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
let bad = 0;
const check = (ok, msg) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", msg); };

// Five loads at a time; the frame-rate test further down runs alone so nothing skews it.
const jobs = PAGES.flatMap((path) => [320, 390, 768, 1024, 1440].map((w) => [path, w]));
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let job; (job = jobs.shift()); ) {
    const [path, w] = job;
    const p = await b.newPage({ viewport: { width: w, height: w < 800 ? 844 : 900 }, isMobile: w < 800, hasTouch: w < 800 });
    await p.goto(base + path, { waitUntil: "load" });
    await p.waitForTimeout(2500);
    // Scroll through once so everything that reveals on scroll is on screen.
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      scrollTo(0, 0);
    });
    await p.waitForTimeout(800);
    const r = await p.evaluate(() => {
      const vw = document.documentElement.clientWidth;
      const clipped = (el) => { for (let a = el.parentElement; a; a = a.parentElement) if (a !== document.body && a !== document.documentElement && /(hidden|clip|auto|scroll)/.test(getComputedStyle(a).overflowX)) return true; return false; };
      const wide = [...document.querySelectorAll("body *")].filter((e) => { const q = e.getBoundingClientRect(); return q.width > 0 && q.right > vw + 1 && !clipped(e); }).map((e) => `${e.tagName}.${String(e.className?.baseVal ?? e.className).slice(0, 60)}`);
      const wrapped = [...document.querySelectorAll(".btn, button, [role=button]")].filter((e) => {
        // Cards that happen to be buttons hold blocks of text; only plain labels must stay on one line.
        if (!e.offsetWidth || e.querySelector("div, p, svg, br, img")) return false;
        const range = document.createRange(); range.selectNodeContents(e);
        const tops = [...range.getClientRects()].filter((q) => q.width > 1).map((q) => q.top);
        return tops.length && Math.max(...tops) - Math.min(...tops) > parseFloat(getComputedStyle(e).fontSize) * 0.8;
      }).map((e) => e.textContent.trim().slice(0, 40));
      return { wide: wide.slice(0, 4), wrapped };
    });
    check(!r.wide.length, `${path} ${w}px no sideways scroll ${r.wide.join(" | ")}`);
    check(!r.wrapped.length, `${path} ${w}px buttons on one line ${r.wrapped.join(" | ")}`);
    if (shots && (w === 390 || w === 1440)) await p.screenshot({ path: `${shots}/${path.slice(1) || "home"}-${w}.png`, fullPage: true });
    await p.close();
  }
}));

const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
await p.goto(base, { waitUntil: "load" });
await p.waitForTimeout(2500);
const noRing = new Set();
for (let i = 0; i < 40; i++) {
  await p.keyboard.press("Tab");
  const miss = await p.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body || e.tagName === "NEXTJS-PORTAL") return null;
    const s = getComputedStyle(e);
    return s.outlineStyle === "none" || parseFloat(s.outlineWidth) < 2 ? e.outerHTML.slice(0, 80) : null;
  });
  if (miss) noRing.add(miss);
}
check(!noRing.size, `focus ring on every tab stop ${[...noRing].join(" | ")}`);
const cdp = await p.context().newCDPSession(p);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
const fps = await p.evaluate(async () => {
  scrollTo(0, 0);
  const t = [];
  const end = performance.now() + 5000;
  await new Promise((done) => requestAnimationFrame(function f(n) { t.push(n); scrollBy(0, 24); n < end ? requestAnimationFrame(f) : done(); }));
  const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
  return { avg: Math.round(1000 / (d.reduce((a, b) => a + b) / d.length)), p95: Math.round(1000 / d[Math.floor(d.length * 0.95)]) };
});
check(fps.p95 >= 24, `scrolling the landing page at 4x CPU slowdown: ${fps.avg} fps average, ${fps.p95} fps at the slowest 5%`);
await b.close();
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
