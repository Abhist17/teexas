// Lists elements wider than the viewport at desktop and phone widths: node scripts/overflow.mjs <url>
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true });
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const p = await b.newPage({ viewport: { width: w, height: h }, isMobile: w < 800 });
  await p.goto(process.argv[2], { waitUntil: "networkidle" }).catch(() => {});
  await p.waitForTimeout(2000);
  const r = await p.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = [];
    for (const el of document.querySelectorAll("body *")) {
      const rect = el.getBoundingClientRect();
      if (rect.right > vw + 1 && rect.width > 0) {
        // skip if an ancestor clips overflow
        let a = el.parentElement, clipped = false;
        while (a && a !== document.body) { const s = getComputedStyle(a); if (/(hidden|clip)/.test(s.overflowX)) { clipped = true; break; } a = a.parentElement; }
        if (!clipped) out.push(`${el.tagName}.${(el.className?.baseVal ?? el.className ?? "").toString().slice(0, 80)} right=${Math.round(rect.right)}`);
      }
    }
    return { vw, sw: document.documentElement.scrollWidth, out: out.slice(0, 8) };
  });
  console.log(w, JSON.stringify(r, null, 1));
}
await b.close();
