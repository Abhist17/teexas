// Render the Teexas film (app route /film) frame by frame to MP4, with its
// synthesized score.
//   node scripts/film-render.mjs [--base http://localhost:3200] [--aspect 169|916]
//        [--from 0] [--to 90] [--fps 60] [--out docs/video/teexas-film.mp4]
//        [--stills 3.2,24,45] [--audio-only]
import { chromium } from "playwright-core";
import { spawn } from "child_process";
import fs from "fs";
import path from "path";

const arg = (name, dflt) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : dflt;
};
const BASE = arg("base", "http://localhost:3200");
const PORTRAIT = arg("aspect", "169") === "916";
const FROM = Number(arg("from", "0"));
const FPS = Number(arg("fps", "60"));
const OUT = arg("out", `.localnet/film/teexas-film-${PORTRAIT ? "9x16" : "16x9"}.mp4`);
const STILLS = arg("stills", "");
const AUDIO_ONLY = process.argv.includes("--audio-only");
const W = PORTRAIT ? 1080 : 1920;
const H = PORTRAIT ? 1920 : 1080;
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", headless: true, args: ["--force-color-profile=srgb", "--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
page.on("pageerror", (e) => log("pageerror", e.message));
await page.goto(`${BASE}/film?capture=1${PORTRAIT ? "&aspect=916" : ""}`);
await page.waitForFunction(() => window.__film?.ready === true, null, { timeout: 60000 });
const DURATION = await page.evaluate(() => window.__film.duration);
const TO = Number(arg("to", String(DURATION)));
// Warm up: touch a few times so fonts, rosettes and images are cached.
for (const t of [0.5, 25, 45, 60, 75, 86]) await page.evaluate((t) => window.__film.setTime(t), t);
await page.waitForTimeout(800);

if (STILLS) {
  const dir = OUT.replace(/\.mp4$/, "-stills");
  fs.mkdirSync(dir, { recursive: true });
  for (const t of STILLS.split(",").map(Number)) {
    await page.evaluate((t) => window.__film.setTime(t), t);
    await page.screenshot({ path: `${dir}/${t.toFixed(2).padStart(6, "0")}.jpg`, type: "jpeg", quality: 90 });
  }
  log(`stills in ${dir}`);
  await browser.close();
  process.exit(0);
}

const wavPath = OUT.replace(/\.mp4$/, ".wav");
if (!fs.existsSync(wavPath) || AUDIO_ONLY || process.argv.includes("--audio")) {
  log("rendering the score…");
  const b64 = await page.evaluate(() => window.__film.audio());
  fs.writeFileSync(wavPath, Buffer.from(b64, "base64"));
  log(`score: ${wavPath}`);
}
if (AUDIO_ONLY) {
  await browser.close();
  process.exit(0);
}

const silent = OUT.replace(/\.mp4$/, ".video.mp4");
const ff = spawn(
  "ffmpeg",
  ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", silent],
  { stdio: ["pipe", "inherit", "inherit"] },
);
const frames = Math.round((TO - FROM) * FPS);
const started = Date.now();
for (let i = 0; i < frames; i++) {
  const t = FROM + i / FPS;
  await page.evaluate((t) => window.__film.setTime(t), t);
  // A render error would leave the app's error page in every later frame: stop at once.
  if (i % 30 === 0 && !(await page.evaluate(() => !!document.querySelector(".film")))) throw new Error(`the film crashed at t=${t.toFixed(3)}`);
  const jpg = await page.screenshot({ type: "jpeg", quality: 93 });
  if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
  if (i % (FPS * 5) === 0) log(`t=${t.toFixed(1)}s  ${i}/${frames}  ${((Date.now() - started) / 1000).toFixed(0)}s elapsed`);
}
ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await browser.close();

// Master the score (glue compression, a limiter, -15 LUFS for the web), then
// mux it, trimmed to the rendered range.
const mastered = wavPath.replace(/\.wav$/, ".master.wav");
await new Promise((resolve, reject) => {
  const m = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-i", wavPath, "-af", "acompressor=threshold=-22dB:ratio=2.5:attack=8:release=160:makeup=2,alimiter=limit=0.9:attack=3:release=60,loudnorm=I=-15:TP=-1.5:LRA=9", "-ar", "48000", mastered],
    { stdio: "inherit" },
  );
  m.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg master exited ${code}`))));
});
await new Promise((resolve, reject) => {
  const mux = spawn(
    "ffmpeg",
    ["-v", "error", "-y", "-i", silent, "-ss", String(FROM), "-t", String(TO - FROM), "-i", mastered, "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", OUT],
    { stdio: "inherit" },
  );
  mux.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg mux exited ${code}`))));
});
fs.rmSync(silent);
log(`done: ${OUT} (${frames} frames in ${((Date.now() - started) / 1000).toFixed(0)}s)`);
