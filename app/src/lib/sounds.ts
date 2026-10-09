/** Tiny WebAudio sound kit — no audio files, everything is synthesized. */
let ctx: AudioContext | null = null;
let muted = false;

export const setMuted = (m: boolean) => {
  muted = m;
  try {
    window.localStorage.setItem("teexas:muted", m ? "1" : "0");
  } catch {}
};
export const isMuted = () => {
  try {
    muted = window.localStorage.getItem("teexas:muted") === "1";
  } catch {}
  return muted;
};

function audio() {
  if (typeof window === "undefined" || muted) return null;
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

function noise(a: AudioContext, duration: number, freq: number, gain: number, when = 0) {
  const len = Math.floor(a.sampleRate * duration);
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 1.2;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(a.currentTime + when);
}

function tone(a: AudioContext, freq: number, duration: number, gain: number, when = 0, type: OscillatorType = "sine") {
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, a.currentTime + when);
  g.gain.linearRampToValueAtTime(gain, a.currentTime + when + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + when + duration);
  o.connect(g).connect(a.destination);
  o.start(a.currentTime + when);
  o.stop(a.currentTime + when + duration + 0.05);
}

/** A tone that glides from one pitch to another while fading out. */
function sweep(a: AudioContext, from: number, to: number, duration: number, gain: number, when = 0, type: OscillatorType = "sine") {
  const o = a.createOscillator();
  const g = a.createGain();
  const t = a.currentTime + when;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + duration);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + duration + 0.05);
}

export const sfx = {
  deal() {
    const a = audio();
    if (!a) return;
    noise(a, 0.07, 2600, 0.5);
    noise(a, 0.07, 2400, 0.4, 0.09);
  },
  chip() {
    const a = audio();
    if (!a) return;
    tone(a, 3200, 0.05, 0.12, 0, "triangle");
    tone(a, 2400, 0.06, 0.1, 0.035, "triangle");
  },
  check() {
    const a = audio();
    if (!a) return;
    noise(a, 0.04, 700, 0.9);
    noise(a, 0.04, 700, 0.7, 0.08);
  },
  fold() {
    const a = audio();
    if (!a) return;
    noise(a, 0.16, 1400, 0.35);
  },
  turn() {
    const a = audio();
    if (!a) return;
    tone(a, 880, 0.35, 0.08);
    tone(a, 1320, 0.45, 0.06, 0.12);
  },
  win() {
    const a = audio();
    if (!a) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(a, f, 0.5, 0.07, i * 0.09, "triangle"));
  },
  /** Shot clock running out. */
  tick() {
    const a = audio();
    if (!a) return;
    tone(a, 1760, 0.05, 0.05, 0, "square");
  },
  /** The pot pushed to a winner: a short cascade of chips. */
  cascade() {
    const a = audio();
    if (!a) return;
    for (let i = 0; i < 6; i++) {
      tone(a, 2600 + Math.random() * 900, 0.05, 0.07, i * 0.06, "triangle");
      tone(a, 1900 + Math.random() * 600, 0.06, 0.05, i * 0.06 + 0.025, "triangle");
    }
  },
  /** Something thrown across the table (a bomb's fuse fizzes on the way). */
  launch(item: string) {
    const a = audio();
    if (!a) return;
    noise(a, 0.35, 900, 0.25);
    tone(a, 520, 0.3, 0.03, 0.05, "sine");
    if (item === "💣") noise(a, 0.8, 5200, 0.14);
  },
  /** ...and landing: each item has its own sound. */
  land(item: string) {
    const a = audio();
    if (!a) return;
    switch (item) {
      case "🍺": // clink, clink, then fizz
        tone(a, 2637, 0.25, 0.08, 0, "triangle");
        tone(a, 3520, 0.2, 0.05, 0.01, "triangle");
        tone(a, 2349, 0.22, 0.06, 0.13, "triangle");
        noise(a, 0.6, 6500, 0.1, 0.12);
        break;
      case "🌹": // a soft chime
        [1047, 1319, 1568, 2093].forEach((f, i) => tone(a, f, 0.6, 0.05, i * 0.08, "sine"));
        break;
      case "💣": // boom
        sweep(a, 130, 32, 0.7, 0.45);
        noise(a, 0.7, 160, 1.4);
        noise(a, 0.4, 900, 0.45, 0.02);
        break;
      case "👑": // a little fanfare with sparkle
        [784, 988, 1175].forEach((f, i) => tone(a, f, 0.18, 0.06, i * 0.09, "triangle"));
        tone(a, 1568, 0.55, 0.07, 0.27, "triangle");
        tone(a, 3136, 0.12, 0.025, 0.45, "sine");
        tone(a, 2637, 0.12, 0.025, 0.55, "sine");
        break;
      default: // 🍅 a wet splat
        noise(a, 0.12, 380, 1.0);
        noise(a, 0.25, 1000, 0.35, 0.03);
        sweep(a, 300, 80, 0.16, 0.12, 0.01);
    }
  },
  /** A reaction bubble. */
  pop() {
    const a = audio();
    if (!a) return;
    tone(a, 660, 0.09, 0.07, 0, "sine");
    tone(a, 990, 0.12, 0.05, 0.05, "sine");
  },
  /** Cards turned face up by choice. */
  flip() {
    const a = audio();
    if (!a) return;
    noise(a, 0.05, 3200, 0.45);
    noise(a, 0.06, 1800, 0.3, 0.06);
  },
  /** Knocked out of the tournament. */
  bust() {
    const a = audio();
    if (!a) return;
    [392, 330, 262].forEach((f, i) => tone(a, f, 0.42, 0.07, i * 0.16, "triangle"));
  },
  /** Won the whole tournament. */
  fanfare() {
    const a = audio();
    if (!a) return;
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(a, f, i === 6 ? 1.1 : 0.32, 0.075, i * 0.11, "triangle"));
  },
};

/** Short vibration on phones (ignored elsewhere). */
export function buzz(pattern: number | number[]) {
  if (muted) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
