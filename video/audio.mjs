// Makes the promo's soundtrack from code: a 60-second music track, the New Year greeting's own festive music,
// and the sound effects the scenes use (soft notes for scene changes, fireworks, pops, a chime, coins, key clicks,
// a plane passing, wheels on a road). Nothing is downloaded,
// so there's no licence to worry about. Writes WAV files into src/audio/. Run: npm run audio   (from this folder)
import { mkdirSync, writeFileSync } from "node:fs";

const SR = 44100;
const OUT = "src/audio";
mkdirSync(OUT, { recursive: true });

// A fixed random sequence, so every run makes the same sounds
let seed = 7;
const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** Writes stereo 16-bit WAV from two Float32Arrays, peak-normalised to `peak`. */
function writeWav(name, left, right = left, peak = 0.89) {
  let max = 1e-9;
  for (let i = 0; i < left.length; i++) max = Math.max(max, Math.abs(left[i]), Math.abs(right[i]));
  const g = peak / max;
  const n = left.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.round(clamp(left[i] * g, -1, 1) * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(clamp(right[i] * g, -1, 1) * 32767), 46 + i * 4);
  }
  writeFileSync(`${OUT}/${name}.wav`, buf);
  console.log("wrote", `${OUT}/${name}.wav`, (n / SR).toFixed(2) + " s");
}

/** State-variable filter: call with a sample, cutoff (Hz) and resonance (0.5-2); returns {lp, bp, hp}. */
function svf() {
  let low = 0,
    band = 0;
  return (x, cutoff, q = 0.8) => {
    const f = 2 * Math.sin((Math.PI * clamp(cutoff, 20, SR / 6)) / SR);
    low += f * band;
    const high = x - low - q * band;
    band += f * high;
    return { lp: low, bp: band, hp: high };
  };
}

/** A small stereo reverb (Schroeder: four combs into two all-passes per side). */
function reverb(input, wet = 0.25, size = 1) {
  const out = [new Float32Array(input.length), new Float32Array(input.length)];
  [
    [1557, 1617, 1491, 1422, 225, 556],
    [1617, 1557, 1422, 1491, 248, 579],
  ].forEach((lens, side) => {
    const combs = lens.slice(0, 4).map((l) => ({ buf: new Float32Array(Math.round(l * size)), i: 0, store: 0 }));
    const aps = lens.slice(4).map((l) => ({ buf: new Float32Array(l), i: 0 }));
    for (let n = 0; n < input.length; n++) {
      let s = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.store = y * 0.8 + c.store * 0.2; // damping
        c.buf[c.i] = input[n] + c.store * 0.82;
        c.i = (c.i + 1) % c.buf.length;
        s += y;
      }
      s *= 0.25;
      for (const a of aps) {
        const y = a.buf[a.i];
        a.buf[a.i] = s + y * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        s = y - s * 0.5;
      }
      out[side][n] = input[n] * (1 - wet) + s * wet;
    }
  });
  return out;
}

// ------------------------------------------------------------------------------------------------ music
// 96 BPM, D major, I-V-vi-IV (D A Bm G), one chord a bar: 24 bars = 60 s. Two bars of pad to open, the beat
// for twenty, two bars to close on D.
function music() {
  const BPM = 96;
  const beat = 60 / BPM;
  const bar = beat * 4;
  const bars = 24;
  const len = Math.ceil((bars * bar + 2.5) * SR);
  const pad = new Float32Array(len);
  const keys = new Float32Array(len);
  const drumsL = new Float32Array(len);
  const drumsR = new Float32Array(len);
  const bass = new Float32Array(len);

  const CHORDS = [
    [50, 54, 57, 62], // D
    [45, 52, 57, 61], // A
    [47, 54, 59, 62], // Bm
    [43, 50, 55, 59], // G
  ];
  const chordAt = (b) => CHORDS[b % 4];

  // Pad: soft detuned tones, slow swell each bar, a gentle low-pass
  for (let b = 0; b < bars; b++) {
    const chord = b === bars - 1 ? CHORDS[0] : chordAt(b);
    const start = Math.floor(b * bar * SR);
    const dur = Math.floor((b === bars - 1 ? bar + 2.5 : bar + 0.4) * SR);
    for (const note of chord) {
      const f = hz(note + 12);
      for (const det of [-0.12, 0.12]) {
        const fr = f * 2 ** (det / 12);
        let ph = (rand() + 1) * Math.PI;
        for (let i = 0; i < dur && start + i < len; i++) {
          const t = i / SR;
          const env = Math.min(1, t / 0.6) * Math.min(1, (dur / SR - t) / 0.5);
          ph += (2 * Math.PI * fr) / SR;
          pad[start + i] += env * 0.05 * (Math.sin(ph) + 0.3 * Math.sin(2 * ph) + 0.12 * Math.sin(3 * ph));
        }
      }
    }
  }
  const lp = svf();
  for (let i = 0; i < len; i++) pad[i] = lp(pad[i], 1800, 1).lp;

  // Keys: a bell-like arpeggio in eighths over bars 2-21 (and quietly in the first two)
  const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
  for (let b = 0; b < bars - 1; b++) {
    const chord = chordAt(b);
    for (let e = 0; e < 8; e++) {
      const note = chord[pattern[e]] + 24;
      const start = Math.floor((b * bar + e * (beat / 2)) * SR);
      const vel = (b < 2 ? 0.5 : 1) * (e % 2 ? 0.75 : 1);
      const f = hz(note);
      const dur = Math.floor(0.9 * SR);
      for (let i = 0; i < dur && start + i < len; i++) {
        const t = i / SR;
        const mod = Math.sin(2 * Math.PI * f * 2 * t) * 1.2 * Math.exp(-t * 8);
        keys[start + i] += vel * 0.09 * Math.exp(-t * 4.5) * Math.sin(2 * Math.PI * f * t + mod);
      }
    }
  }

  // Bass: the root, on beat 1 and the "and" of 2 and on 3
  for (let b = 2; b < bars - 1; b++) {
    const root = chordAt(b)[0] - 12;
    for (const [pos, d] of [
      [0, 1.2],
      [1.5, 0.45],
      [2, 1.4],
    ]) {
      const start = Math.floor((b * bar + pos * beat) * SR);
      const f = hz(root);
      const dur = Math.floor(d * beat * SR);
      for (let i = 0; i < dur && start + i < len; i++) {
        const t = i / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t * 2.2) * Math.min(1, (dur - i) / (0.02 * SR));
        const s = Math.sin(2 * Math.PI * f * t);
        bass[start + i] += 0.32 * env * Math.tanh(s * 1.6);
      }
    }
  }

  // Drums: kick on 1 and 3, a clap on 2 and 4, hats on the off-beats, a fill into the last bar
  const add = (arrL, arrR, start, n, fn, pan = 0) => {
    for (let i = 0; i < n && start + i < len; i++) {
      const s = fn(i / SR);
      arrL[start + i] += s * (1 - pan);
      arrR[start + i] += s * (1 + pan);
    }
  };
  const kick = (t) => Math.sin(2 * Math.PI * (45 * t + (75 / 18) * (1 - Math.exp(-t * 18)))) * Math.exp(-t * 7) * 0.55;
  const clapF = svf();
  const clap = (t) => clapF(rand(), 1600, 1.2).bp * (Math.exp(-t * 22) + 0.4 * Math.exp(-Math.max(0, t - 0.012) * 30)) * 0.5;
  const hatF = svf();
  const hat = (t) => hatF(rand(), 9000, 0.6).hp * Math.exp(-t * 60) * 0.16;
  for (let b = 2; b < bars - 1; b++) {
    const s = (p) => Math.floor((b * bar + p * beat) * SR);
    add(drumsL, drumsR, s(0), 0.5 * SR, kick);
    add(drumsL, drumsR, s(2), 0.5 * SR, kick);
    if (b % 4 === 3) add(drumsL, drumsR, s(2.5), 0.5 * SR, (t) => kick(t) * 0.6);
    add(drumsL, drumsR, s(1), 0.3 * SR, clap, -0.1);
    add(drumsL, drumsR, s(3), 0.3 * SR, clap, 0.1);
    for (let e = 0; e < 4; e++) add(drumsL, drumsR, s(e + 0.5), 0.1 * SR, hat, e % 2 ? 0.25 : -0.25);
    if (b === bars - 2) for (let e = 0; e < 4; e++) add(drumsL, drumsR, s(3 + e * 0.25), 0.2 * SR, (t) => clap(t) * (0.5 + e * 0.15));
  }

  // Mix: the pad and keys get the reverb, keys sway a little left and right
  const [padL, padR] = reverb(pad, 0.35, 1.2);
  const [keyL, keyR] = reverb(keys, 0.3);
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const sway = 0.25 * Math.sin(t * 0.9);
    const fade = Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (60 - t) / 3.5)); // gone by the video's end
    L[i] = fade * (padL[i] + keyL[i] * (1 - sway) + bass[i] + drumsL[i]);
    R[i] = fade * (padR[i] + keyR[i] * (1 + sway) + bass[i] + drumsR[i]);
  }
  writeWav("music", L, R, 0.8);
}

// ------------------------------------------------------------------------------------------------ new year
// The New Year greeting's music, 7 seconds in D major (the main music's key) at 120 BPM: a sparkling run up the
// scale to a big hit at 0.8 s, as "Happy New Year" springs in; then a happy bell tune over D, G and A with brass,
// bass, drums and tambourine; a drum roll; and a final hit on D at 4.8 s that rings out while the main music
// fades in underneath.
function newYear() {
  const len = Math.floor(7 * SR);
  const beat = 0.5;
  const HIT = 0.8;
  const at = (b) => HIT + b * beat; // the time of beat b, counted from the first hit
  const bells = new Float32Array(len);
  const brass = new Float32Array(len);
  const low = new Float32Array(len);
  const dL = new Float32Array(len);
  const dR = new Float32Array(len);

  /** Adds fn(t) into arr for `seconds`, starting at `start` seconds (pan -1 left .. 1 right, when given arrR). */
  const put = (arr, start, seconds, fn, arrR = null, pan = 0) => {
    const s0 = Math.floor(start * SR);
    for (let i = 0; i < Math.floor(seconds * SR) && s0 + i < len; i++) {
      const s = fn(i / SR);
      if (arrR) {
        arr[s0 + i] += s * (1 - pan);
        arrR[s0 + i] += s * (1 + pan);
      } else arr[s0 + i] += s;
    }
  };

  // A bell: a clear tone with a bright edge that fades fast, ringing on underneath (ratio 2 = in tune,
  // 3.5 = a glockenspiel's sparkle)
  const bell = (midi, vel, ring = 1, ratio = 2) => {
    const f = hz(midi);
    return (t) => {
      const mod = Math.sin(2 * Math.PI * f * ratio * t) * 1.4 * Math.exp(-t * 7);
      return vel * Math.min(1, t / 0.002) * (Math.sin(2 * Math.PI * f * t + mod) * Math.exp(-t * (2.6 / ring)) + 0.2 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 6));
    };
  };

  // The run up: ten notes up the D major scale in 0.8 s, getting louder, over a rising hiss
  [74, 76, 78, 79, 81, 83, 85, 86, 88, 90].forEach((m, k) => put(bells, k * 0.08, 0.8, bell(m, 0.05 + k * 0.012, 0.6, 3.5)));
  const riseF = svf();
  put(dL, 0, HIT, (t) => riseF(rand(), 1000 + 6000 * (t / HIT) ** 2, 1.2).bp * (t / HIT) ** 2 * 0.1, dR);

  // Brass: two slightly detuned saw-like voices per note, bright on the attack, mellowing as it holds
  const brassNote = (midi, dur, vel) => {
    const out = [];
    for (const det of [-0.08, 0.08]) {
      const f = hz(midi) * 2 ** (det / 12);
      const lp = svf();
      let ph = (rand() + 1) * Math.PI;
      out.push((t) => {
        ph += (2 * Math.PI * f * (1 + 0.003 * Math.sin(2 * Math.PI * 5.5 * t))) / SR;
        let saw = 0;
        for (let n = 1; n <= 10; n++) saw += Math.sin(n * ph) / n;
        const env = Math.min(1, t / 0.03) * (0.55 + 0.45 * Math.exp(-t * 3)) * Math.min(1, Math.max(0, (dur - t) / 0.2));
        return vel * env * lp(saw, 700 + 3800 * Math.exp(-t * 4), 0.9).lp;
      });
    }
    return out;
  };
  const CHORDS = [
    [0, 4, [62, 66, 69, 74]], // D, through the first bar
    [4, 2, [62, 67, 71, 74]], // G
    [6, 2, [61, 64, 69, 73]], // A
    [8, 4.4, [50, 62, 66, 69, 74, 78]], // D, the final hit, ringing out
  ];
  for (const [b, beats, notes] of CHORDS) {
    for (const m of notes) for (const voice of brassNote(m, beats * beat, 0.05)) put(brass, at(b), beats * beat, voice);
  }

  // The tune, on bells: up the D chord, then G, then A, home to D
  const TUNE = [
    [0, 90], [0.5, 93], [1, 98], [2, 95], [2.5, 93], [3, 90],
    [4, 91], [4.5, 95], [5, 98], [6, 97], [6.5, 95], [7, 93],
  ];
  for (const [b, m] of TUNE) put(bells, at(b), 1.4, bell(m, 0.15, b % 1 ? 0.8 : 1.1));
  for (const m of [86, 93, 98]) put(bells, at(0), 2, bell(m, 0.1, 1.4)); // the first hit
  for (const m of [86, 90, 93, 98]) put(bells, at(8), 2.2, bell(m, 0.12, 2)); // the last

  // Bass: the root on each beat, the octave above on the off-beat
  const ROOTS = [38, 38, 38, 38, 43, 43, 45, 45];
  const bassNote = (midi, vel) => (t) => vel * Math.min(1, t / 0.006) * Math.exp(-t * 4) * Math.tanh(1.8 * Math.sin(2 * Math.PI * hz(midi) * t));
  ROOTS.forEach((r, b) => {
    put(low, at(b), 0.45, bassNote(r, 0.3));
    put(low, at(b + 0.5), 0.25, bassNote(r + 12, 0.16));
  });
  put(low, at(8), 1.8, bassNote(38, 0.36));

  // Drums: a boom and a crash on each hit, a kick on every beat, claps on 2 and 4, a tambourine on the
  // eighths, and a snare roll through the last beat into the final hit
  const kick = (t) => Math.sin(2 * Math.PI * (48 * t + (80 / 16) * (1 - Math.exp(-t * 16)))) * Math.exp(-t * 6) * 0.5;
  const boom = (t) => Math.sin(2 * Math.PI * (38 * t + (60 / 9) * (1 - Math.exp(-t * 9)))) * Math.exp(-t * 3) * 0.7;
  const clapF = svf();
  const clap = (t) => clapF(rand(), 1500, 1.2).bp * (Math.exp(-t * 22) + 0.4 * Math.exp(-Math.max(0, t - 0.012) * 30)) * 0.45;
  const tambF = svf();
  const tamb = (t) => tambF(rand(), 7500, 0.7).bp * Math.exp(-t * 30) * 0.22;
  const snareF = svf();
  const snare = (t) => (snareF(rand(), 3000, 1).bp * 0.8 + Math.sin(2 * Math.PI * 190 * t) * 0.3) * Math.exp(-t * 28) * 0.4;
  const crash = () => {
    const f = svf();
    return (t) => f(rand(), 6000, 0.7).hp * Math.exp(-t * 1.6) * 0.22;
  };
  for (const b of [0, 8]) {
    put(dL, at(b), 2.5, boom, dR);
    put(dL, at(b), 3, crash(), dR, -0.3);
    put(dL, at(b), 3, crash(), dR, 0.3);
  }
  for (let b = 1; b < 7; b++) put(dL, at(b), 0.5, kick, dR);
  for (const b of [1, 3, 5]) put(dL, at(b), 0.3, clap, dR, b === 3 ? 0.1 : -0.1);
  for (let e = 0; e < 14; e++) put(dL, at(e * 0.5), 0.2, (t) => tamb(t) * (e % 2 ? 1 : 0.6), dR, 0.35);
  for (let s = 0; s < 8; s++) put(dL, at(7 + s / 8), 0.15, (t) => snare(t) * (0.4 + s * 0.09), dR);

  // Mix: bells and brass get the reverb; everything fades away by 7 s, under the main music
  const [bellL, bellR] = reverb(bells, 0.32, 1.2);
  const [brassL, brassR] = reverb(brass, 0.25, 1.1);
  const L = new Float32Array(len);
  const R = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const fade = Math.min(1, Math.max(0, (7 - t) / 1.6));
    L[i] = fade * (bellL[i] * 0.9 + brassL[i] + low[i] + dL[i]);
    R[i] = fade * (bellR[i] * 1.1 + brassR[i] + low[i] + dR[i]);
  }
  writeWav("newyear", L, R, 0.85);
}

// Fireworks, two of them: a soft whistle up (0.45 s, the rocket climbing on screen), a burst, then crackling
// sparks that thin out, each spark somewhere different left to right
function fireworks() {
  [0, 1].forEach((v) => {
    const d = 2.4;
    const WH = 0.45;
    const n = Math.floor(d * SR);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    const wf = svf();
    let ph = 0;
    for (let i = 0; i < WH * SR; i++) {
      const t = i / SR;
      const f = (v ? 1500 : 1250) + 1400 * (t / WH) ** 1.3;
      ph += (2 * Math.PI * f) / SR;
      const s = (Math.sin(ph) * 0.4 + wf(rand(), f, 2).bp * 0.6) * Math.min(1, t / 0.15) * 0.1;
      L[i] += s;
      R[i] += s;
    }
    const bf = svf();
    const w0 = Math.floor(WH * SR);
    for (let i = 0; i < 0.9 * SR && w0 + i < n; i++) {
      const t = i / SR;
      const s = Math.sin(2 * Math.PI * (55 + 45 * Math.exp(-t * 20)) * t) * Math.exp(-t * 7) * 0.5 + bf(rand(), v ? 1100 : 850, 0.9).lp * Math.exp(-t * 9);
      L[w0 + i] += s;
      R[w0 + i] += s;
    }
    const cf = svf();
    let next = WH + 0.1;
    while (next < d - 0.05) {
      const age = next - WH;
      const amp = 0.3 * Math.exp(-age * 1.4) * (0.4 + 0.6 * Math.abs(rand()));
      const pan = rand() * 0.8;
      const s0 = Math.floor(next * SR);
      for (let i = 0; i < 0.012 * SR && s0 + i < n; i++) {
        const s = cf(rand(), 5000, 1).hp * Math.exp((-i / SR) * 500) * amp;
        L[s0 + i] += s * (1 - pan);
        R[s0 + i] += s * (1 + pan);
      }
      next += 0.006 + Math.abs(rand()) * 0.03 * (1 + age * 2);
    }
    const [l] = reverb(L, 0.3, 1.2);
    const [, r] = reverb(R, 0.3, 1.2);
    writeWav(`firework${v}`, l, r, 0.55);
  });
}

// ------------------------------------------------------------------------------------------------ effects
function render(seconds, fn) {
  const n = Math.floor(seconds * SR);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = fn(i / SR, i);
  return out;
}

// A soft marimba note for each scene change, in the music's key: four of them (D, F#, A, B), so the scene
// changes step through the chord instead of repeating one sound. Rounded tone, quick to fade, a little reverb.
function notes() {
  [74, 78, 81, 83].forEach((midi, k) => {
    const f = hz(midi);
    const lp = svf();
    const s = render(1.2, (t) => {
      const attack = Math.min(1, t / 0.004);
      const tone = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 5) + 0.18 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t * 22);
      return lp(tone * attack, 2600, 0.9).lp;
    });
    const [L, R] = reverb(s, 0.3, 1.1);
    writeWav(`note${k}`, L, R, 0.6);
  });
}

// A short pop for things arriving on screen
function pop() {
  const s = render(0.18, (t) => {
    const f = 520 + 600 * (1 - Math.exp(-t * 60));
    return Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 28) + rand() * Math.exp(-t * 400) * 0.3;
  });
  writeWav("pop", s, s, 0.6);
}

// A lighter tick for the service cards
function tick() {
  const f = svf();
  const s = render(0.09, (t) => Math.sin(2 * Math.PI * 1900 * t) * Math.exp(-t * 70) * 0.7 + f(rand(), 4000, 1).bp * Math.exp(-t * 120));
  writeWav("tick", s, s, 0.5);
}

// A bright chime for the name and the closing lotus: bell partials, slowly fading
function chime() {
  const partials = [
    [1, 1],
    [2.01, 0.5],
    [3.02, 0.25],
    [4.17, 0.15],
    [5.43, 0.08],
  ];
  const base = hz(86); // D6
  const s = render(3, (t) => {
    let v = 0;
    for (const [m, a] of partials) v += a * Math.sin(2 * Math.PI * base * m * t) * Math.exp(-t * (1.2 + m * 0.6));
    const second = t > 0.12 ? partials.reduce((acc, [m, a]) => acc + a * Math.sin(2 * Math.PI * hz(93) * m * (t - 0.12)) * Math.exp(-(t - 0.12) * (1.4 + m * 0.6)), 0) : 0;
    return (v + 0.7 * second) * Math.min(1, t / 0.003);
  });
  const [L, R] = reverb(s, 0.35, 1.3);
  writeWav("chime", L, R, 0.6);
}

// Coins: two small metallic clinks
function coins() {
  const hit = (t) => [2630, 3910, 5270, 6830].reduce((v, f, k) => v + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (18 + k * 8)) / (k + 1), 0);
  const s = render(0.7, (t) => hit(t) + (t > 0.11 ? 0.7 * hit(t - 0.11) * 1 : 0) + (t > 0.24 ? 0.4 * hit(t - 0.24) : 0));
  const [L, R] = reverb(s, 0.2);
  writeWav("coins", L, R, 0.55);
}

// A key click, for the website address typing itself
function key() {
  const f = svf();
  const s = render(0.06, (t) => f(rand(), 3200, 1.6).bp * Math.exp(-t * 110) + Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t * 90) * 0.3);
  writeWav("key", s, s, 0.5);
}

// A plane passing overhead: a long whoosh with a jet's hiss, louder in the middle, moving left to right
function plane() {
  const d = 4;
  const fL = svf();
  const fH = svf();
  const n = Math.floor(d * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = t / d;
    const env = Math.sin(Math.PI * x) ** 2;
    const doppler = 1 + 0.25 * Math.cos(Math.PI * x); // higher as it comes, lower as it goes
    const s = fL(rand(), 500 * doppler, 1).lp * 1.2 + fH(rand(), 2400 * doppler, 1.6).bp * 0.6;
    const pan = -1 + 2 * x;
    L[i] = s * env * (1 - pan * 0.7);
    R[i] = s * env * (1 + pan * 0.7);
  }
  writeWav("plane", L, R, 0.6);
}

// Something passing on the road: a low rumble that swells and fades, moving left to right
function road() {
  const d = 1.8;
  const f = svf();
  const n = Math.floor(d * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const x = t / d;
    const env = Math.sin(Math.PI * x) ** 2;
    const s = f(rand(), 240 + 160 * Math.sin(Math.PI * x), 1.1).lp * 1.6 + Math.sin(2 * Math.PI * 62 * t) * 0.15;
    const pan = -1 + 2 * x;
    L[i] = s * env * (1 - pan * 0.6);
    R[i] = s * env * (1 + pan * 0.6);
  }
  writeWav("road", L, R, 0.55);
}

music();
newYear();
fireworks();
notes();
pop();
tick();
chime();
coins();
key();
plane();
road();
