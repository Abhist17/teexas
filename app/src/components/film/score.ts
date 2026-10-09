/**
 * The film's soundtrack, synthesized offline in the browser: a 96 BPM
 * jazz-noir progression (walking bass, Rhodes, brushes, ride) with a soft
 * electronic pulse, and every sound effect placed on the film's timeline.
 * Deterministic: the same WAV every render.
 */
import { BAR, DURATION, sfxEvents, type Sfx } from "./timeline";

const SR = 44100;
const midi = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function seeded(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
}

// D minor: i9 · iv9 · VImaj7 · V7b9, then a D major lift at the reveal.
const CHORDS = [
  [53, 57, 60, 64], // Dm9
  [58, 62, 65, 69], // Gm9
  [53, 57, 62, 70], // Bbmaj7
  [55, 61, 64, 70], // A7b9
];
const BASS = [
  [38, 41, 45, 42],
  [43, 46, 50, 47],
  [46, 41, 38, 44],
  [45, 49, 52, 39],
];
const FINAL = [54, 57, 61, 64, 69]; // Dmaj9

export async function renderScore(): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(SR * DURATION), SR);
  const rand = seeded(1939);

  const noiseBuf = ctx.createBuffer(1, SR * 2, SR);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = rand() * 2 - 1;

  const impulse = ctx.createBuffer(2, Math.floor(SR * 2.6), SR);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = (rand() * 2 - 1) * Math.pow(1 - i / d.length, 2.4);
  }

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18;
  comp.knee.value = 10;
  comp.ratio.value = 3;
  comp.attack.value = 0.01;
  comp.release.value = 0.3;
  comp.connect(ctx.destination);
  const master = ctx.createGain();
  master.gain.value = 0.95;
  master.connect(comp);
  const verb = ctx.createConvolver();
  verb.buffer = impulse;
  const verbOut = ctx.createGain();
  verbOut.gain.value = 0.32;
  verb.connect(verbOut).connect(master);
  const music = ctx.createGain();
  music.gain.value = 0.85;
  music.connect(master);
  const fx = ctx.createGain();
  fx.gain.value = 1;
  fx.connect(master);
  fx.connect(verb);
  const send = ctx.createGain();
  send.gain.value = 0.5;
  send.connect(verb);

  // ---- primitives -------------------------------------------------------

  const out = (node: AudioNode, dest: AudioNode, wet = 0) => {
    node.connect(dest);
    if (wet > 0) {
      const g = ctx.createGain();
      g.gain.value = wet;
      node.connect(g).connect(verb);
    }
  };

  function tone(t: number, freq: number, dur: number, peak: number, dest: AudioNode, type: OscillatorType = "sine", attack = 0.005, freqEnd?: number, wet = 0) {
    if (t < 0 || t > DURATION) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    o.connect(g);
    out(g, dest, wet);
    o.start(t);
    o.stop(t + attack + dur + 0.05);
  }

  function noise(
    t: number,
    dur: number,
    type: BiquadFilterType,
    freq: number,
    peak: number,
    dest: AudioNode,
    { q = 1, attack = 0.002, freqEnd, wet = 0 }: { q?: number; attack?: number; freqEnd?: number; wet?: number } = {},
  ) {
    if (t < 0 || t > DURATION) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    src.connect(f).connect(g);
    out(g, dest, wet);
    src.start(t, rand() * 1.5);
    src.stop(t + attack + dur + 0.05);
  }

  // ---- instruments ------------------------------------------------------

  function bass(t: number, m: number, len: number, vol = 0.5) {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 700;
    f.connect(music);
    tone(t, midi(m), len, vol, f, "sine", 0.008);
    tone(t, midi(m) * 2, len * 0.6, vol * 0.22, f, "triangle", 0.006);
    noise(t, 0.035, "bandpass", 900, vol * 0.12, music, { q: 2 });
  }

  function rhodes(t: number, notes: number[], len: number, vol = 0.05) {
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 2600;
    const trem = ctx.createGain();
    trem.gain.value = 0.85;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 4.6;
    const depth = ctx.createGain();
    depth.gain.value = 0.15;
    lfo.connect(depth).connect(trem.gain);
    lfo.start(t);
    lfo.stop(t + len + 1.5);
    lp.connect(trem);
    out(trem, music, 0.5);
    notes.forEach((m, i) => {
      const at = t + i * 0.012;
      tone(at, midi(m), len, vol, lp, "sine", 0.02);
      tone(at, midi(m) * 2, len * 0.5, vol * 0.2, lp, "sine", 0.01);
      tone(at, midi(m) * 3, len * 0.25, vol * 0.06, lp, "triangle", 0.005);
    });
  }

  const brush = (t: number, vol = 0.12, len = 0.22) => noise(t, len, "bandpass", 3200, vol, music, { q: 0.6, attack: 0.025, wet: 0.2 });
  const ride = (t: number, vol = 0.045) => {
    noise(t, 0.3, "highpass", 7200, vol, music, { wet: 0.3 });
    tone(t, 5180, 0.18, vol * 0.18, music, "sine", 0.001);
  };
  const kick = (t: number, vol = 0.45) => tone(t, 115, 0.32, vol, music, "sine", 0.002, 42);
  const pulse = (t: number, m: number, vol = 0.03) => {
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.setValueAtTime(1900, t);
    f.frequency.exponentialRampToValueAtTime(260, t + 0.14);
    f.Q.value = 4;
    f.connect(music);
    tone(t, midi(m), 0.14, vol, f, "sawtooth", 0.003);
  };

  // ---- arrangement ------------------------------------------------------

  const beat = BAR / 4;
  const bars = Math.round(DURATION / BAR);
  // A low D drone under the hook.
  tone(0.4, midi(26), 7.6, 0.16, music, "sine", 2.5);
  tone(0.4, midi(38), 7.0, 0.04, music, "triangle", 3.0);
  rhodes(0.6, [57, 64, 69], 6.6, 0.028);

  for (let bar = 3; bar < bars; bar++) {
    const t0 = bar * BAR;
    const k = bar % 4;
    const close = bar >= 33;
    if (close) continue;
    const reveal = bar >= 8 && bar < 12;
    const hand = bar >= 12 && bar < 22;
    const tech = bar >= 22 && bar < 28;
    const montage = bar >= 28 && bar < 33;
    const loud = reveal || hand || montage ? 1 : 0.7;

    // Chords: on the one, with a pushed stab on the "and" of 2 when the band is in.
    rhodes(t0, CHORDS[k], BAR * 0.95, 0.046 * loud);
    if (bar >= 8) rhodes(t0 + beat * 1.5, CHORDS[k].slice(1), 0.35, 0.03 * loud);

    // Walking bass.
    BASS[k].forEach((m, i) => bass(t0 + i * beat, m, beat * 0.92, (bar >= 8 ? 0.55 : 0.45) * (tech ? 0.9 : 1)));

    // Brushes on 2 and 4 (from bar 4), a sweep under every beat.
    if (bar >= 4) {
      for (let i = 0; i < 4; i++) noise(t0 + i * beat, beat * 0.95, "bandpass", 2400, 0.025 * loud, music, { q: 0.4, attack: beat * 0.6 });
      brush(t0 + beat, (montage ? 0.16 : 0.11) * loud);
      brush(t0 + beat * 3, (montage ? 0.16 : 0.11) * loud);
    }
    // Ride: ding, ding-ga, ding, ding-ga (swung).
    if (bar >= 5) {
      const swing = beat * 0.66;
      [0, 1, 1 + swing / beat, 2, 3, 3 + swing / beat].forEach((b, i) => ride(t0 + b * beat, (i === 0 || i === 3 ? 0.05 : 0.035) * (tech ? 0.7 : 1)));
    }
    // Kick on 1 and 3 when the band is in.
    if (reveal || hand || montage) {
      kick(t0, montage ? 0.5 : 0.36);
      kick(t0 + beat * 2, montage ? 0.42 : 0.3);
    }
    // Electronic pulse: eighths in the hand and montage, sixteenths in the tech section.
    if (hand || montage) {
      for (let i = 0; i < 8; i++) pulse(t0 + i * beat * 0.5, BASS[k][0] + 12, (i % 2 ? 0.018 : 0.026) * (montage ? 1.2 : 1));
    }
    if (tech) {
      for (let i = 0; i < 16; i++) pulse(t0 + i * beat * 0.25, BASS[k][0] + 24, i % 4 === 0 ? 0.02 : 0.011);
    }
  }
  // Close: bass and the lift to D major as the logo card turns over.
  bass(33 * BAR, 38, BAR * 0.9, 0.5);
  rhodes(33 * BAR, CHORDS[0], BAR * 0.9, 0.04);
  bass(34 * BAR, 38, 4.4, 0.55);
  bass(34 * BAR, 26, 4.6, 0.25);
  rhodes(34 * BAR, FINAL, 4.6, 0.06);
  ride(34 * BAR, 0.06);

  // ---- sound effects ----------------------------------------------------

  const fxs: Record<Sfx, (t: number) => void> = {
    whoosh: (t) => noise(t, 0.4, "bandpass", 500, 0.32, fx, { q: 0.8, attack: 0.18, freqEnd: 2600 }),
    snap: (t) => {
      noise(t, 0.05, "bandpass", 2800, 0.8, fx, { q: 1.2 });
      tone(t, 150, 0.09, 0.3, fx, "sine", 0.002, 70);
    },
    slide: (t) => noise(t, 0.32, "lowpass", 900, 0.2, fx, { attack: 0.05 }),
    lock: (t) => {
      noise(t, 0.03, "bandpass", 1800, 0.7, fx, { q: 2 });
      noise(t + 0.07, 0.04, "bandpass", 1400, 0.6, fx, { q: 2 });
      tone(t + 0.07, 95, 0.14, 0.35, fx, "sine", 0.002, 60);
    },
    unlock: (t) => {
      noise(t, 0.03, "bandpass", 1800, 0.5, fx, { q: 2 });
      tone(t + 0.03, 600, 0.12, 0.05, fx, "sine", 0.005, 1250);
    },
    scan: (t) => {
      tone(t, 220, 1.1, 0.05, fx, "sawtooth", 0.15);
      tone(t, 1760, 0.9, 0.012, fx, "sine", 0.2);
    },
    tick: (t) => {
      tone(t, 2400, 0.03, 0.07, fx, "triangle", 0.001);
      noise(t, 0.02, "highpass", 6000, 0.08, fx);
    },
    blip: (t) => {
      tone(t, 1320, 0.08, 0.06, fx, "sine", 0.003, 1760);
      tone(t + 0.02, 2640, 0.05, 0.02, fx, "sine", 0.002);
    },
    clack: (t) => {
      tone(t, 3100 + rand() * 300, 0.05, 0.1, fx, "triangle", 0.001);
      tone(t + 0.028, 2300 + rand() * 300, 0.06, 0.08, fx, "triangle", 0.001);
      noise(t, 0.03, "bandpass", 3600, 0.22, fx, { q: 1.5 });
    },
    cascade: (t) => {
      for (let i = 0; i < 9; i++) {
        const at = t + i * 0.055 + rand() * 0.02;
        tone(at, 2600 + rand() * 900, 0.05, 0.07, fx, "triangle", 0.001);
        noise(at, 0.025, "bandpass", 3400, 0.14, fx, { q: 1.5 });
      }
    },
    chime: (t) => {
      tone(t, 1568, 0.5, 0.05, fx, "sine", 0.004, undefined, 0.5);
      tone(t + 0.06, 2349, 0.5, 0.04, fx, "sine", 0.004, undefined, 0.5);
      tone(t + 0.12, 3136, 0.4, 0.025, fx, "sine", 0.004, undefined, 0.5);
    },
    riffle: (t) => {
      for (let i = 0; i < 24; i++) noise(t + i * 0.028 + (i > 12 ? 0.1 : 0), 0.02, "bandpass", 3000 + rand() * 900, 0.28, fx, { q: 1.4 });
      noise(t + 0.85, 0.06, "lowpass", 700, 0.3, fx);
    },
    flip: (t) => {
      noise(t, 0.05, "bandpass", 3300, 0.36, fx, { q: 1 });
      noise(t + 0.05, 0.06, "bandpass", 1900, 0.24, fx, { q: 1 });
      tone(t + 0.08, 2637, 0.35, 0.016, fx, "sine", 0.01, undefined, 0.6);
    },
    hit: (t) => {
      tone(t, 95, 0.55, 0.5, fx, "sine", 0.002, 38);
      noise(t, 1.4, "lowpass", 5200, 0.16, fx, { attack: 0.004, wet: 0.6 });
      noise(t, 0.08, "bandpass", 1500, 0.35, fx, { q: 0.8 });
    },
    splat: (t) => {
      noise(t, 0.12, "bandpass", 380, 1.0, fx);
      noise(t + 0.03, 0.25, "bandpass", 1000, 0.32, fx);
      tone(t + 0.01, 300, 0.16, 0.12, fx, "sine", 0.002, 80);
    },
    sparkle: (t) => [2637, 3136, 3520, 4186, 5274].forEach((f, i) => tone(t + i * 0.06, f, 0.45, 0.022, fx, "sine", 0.003, undefined, 0.7)),
    register: (t) => {
      tone(t, 1047, 0.3, 0.05, fx, "sine", 0.003, undefined, 0.4);
      tone(t + 0.08, 1319, 0.35, 0.05, fx, "sine", 0.003, undefined, 0.4);
      tone(t + 0.16, 1568, 0.45, 0.045, fx, "sine", 0.003, undefined, 0.4);
    },
    riser: (t) => {
      noise(t, 1.6, "bandpass", 300, 0.22, fx, { q: 0.8, attack: 1.5, freqEnd: 6000 });
      tone(t, 110, 1.6, 0.04, fx, "sawtooth", 1.5, 440);
    },
    swell: (t) => {
      noise(t, 0.9, "highpass", 2200, 0.2, fx, { attack: 0.85, wet: 0.5 });
      tone(t, midi(38), 1.0, 0.08, fx, "sine", 0.8);
    },
  };
  for (const [t, kind] of sfxEvents()) fxs[kind](t);

  // Fade the last second.
  master.gain.setValueAtTime(0.95, DURATION - 1.4);
  master.gain.linearRampToValueAtTime(0.0001, DURATION - 0.05);

  return ctx.startRendering();
}

/** 16-bit stereo WAV, peak-normalised to -1 dBFS, as base64. */
export async function renderScoreWav(): Promise<string> {
  const buf = await renderScore();
  const L = buf.getChannelData(0);
  const R = buf.getChannelData(1);
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  const gain = peak > 0 ? 0.89 / peak : 1;
  const n = L.length;
  const bytes = new Uint8Array(44 + n * 4);
  const v = new DataView(bytes.buffer);
  const str = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  str(0, "RIFF");
  v.setUint32(4, 36 + n * 4, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, SR, true);
  v.setUint32(28, SR * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  str(36, "data");
  v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i] * gain)) * 32767, true);
    v.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i] * gain)) * 32767, true);
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
