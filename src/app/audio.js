// All sounds are synthesised; there are no audio files.
import { Rng } from '../rules/rng.js';

// Voice: [wave, from Hz, to Hz, start s, length s, gain]. "noise" uses filtered noise around the two frequencies.
export const SOUNDS = {
  tap: [['sine', 520, 780, 0, 0.07, 0.16]],
  step: [['noise', 500, 260, 0, 0.06, 0.05]],
  jump: [['sine', 280, 620, 0, 0.16, 0.14]],
  blip: [['triangle', 430, 400, 0, 0.045, 0.07]],
  coin: [
    ['triangle', 880, 880, 0, 0.09, 0.14],
    ['triangle', 1320, 1320, 0.08, 0.2, 0.14],
  ],
  learn: [
    ['triangle', 523, 523, 0, 0.14, 0.12],
    ['triangle', 659, 659, 0.1, 0.14, 0.12],
    ['triangle', 784, 784, 0.2, 0.3, 0.13],
  ],
  no: [['sine', 240, 180, 0, 0.18, 0.14]],
  day: [
    ['sine', 392, 392, 0, 0.5, 0.1],
    ['sine', 587, 587, 0.18, 0.5, 0.1],
    ['sine', 784, 784, 0.36, 0.8, 0.1],
  ],
  ember: [
    ['noise', 900, 300, 0, 0.28, 0.2],
    ['sawtooth', 220, 90, 0, 0.18, 0.06],
  ],
  wave: [
    ['noise', 500, 1500, 0, 0.35, 0.16],
    ['sine', 300, 180, 0, 0.3, 0.12],
  ],
  sprout: [
    ['triangle', 520, 900, 0, 0.09, 0.14],
    ['triangle', 700, 1200, 0.07, 0.1, 0.1],
  ],
  gale: [
    ['noise', 1500, 3200, 0, 0.3, 0.12],
    ['sine', 700, 1100, 0, 0.2, 0.05],
  ],
  hit: [
    ['square', 200, 90, 0, 0.09, 0.08],
    ['noise', 1200, 500, 0, 0.08, 0.14],
  ],
  strong: [
    ['square', 260, 70, 0, 0.18, 0.1],
    ['noise', 1800, 400, 0, 0.22, 0.2],
    ['triangle', 880, 1760, 0.03, 0.2, 0.12],
  ],
  ouch: [['sawtooth', 180, 80, 0, 0.2, 0.12]],
  roll: [['noise', 700, 1400, 0, 0.16, 0.1]],
  down: [
    ['sine', 500, 90, 0, 0.35, 0.16],
    ['noise', 800, 200, 0.05, 0.3, 0.12],
  ],
  win: [
    ['triangle', 523, 523, 0, 0.16, 0.14],
    ['triangle', 659, 659, 0.14, 0.16, 0.14],
    ['triangle', 784, 784, 0.28, 0.16, 0.14],
    ['triangle', 1047, 1047, 0.42, 0.6, 0.15],
  ],
  lose: [
    ['sine', 392, 370, 0, 0.3, 0.13],
    ['sine', 311, 290, 0.26, 0.6, 0.13],
  ],
};
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];

export class Sound {
  constructor(make) {
    this.make = make;
    this.ctx = null;
    this.on = true;
    this.music = true;
    this.next = 0;
    this.rng = new Rng(20);
    this.beat = 0;
  }
  /** Browsers allow audio only after a tap, so call this from an input handler. */
  wake() {
    if (this.ctx || !this.make) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    try {
      this.ctx = this.make();
    } catch {
      this.make = null;
      return;
    }
    const c = this.ctx;
    this.out = c.createGain();
    this.out.gain.value = 0.8;
    this.out.connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = this.rng.next() * 2 - 1;
  }
  voice([type, f0, f1, t0, len, gain], at = 0, pitch = 1) {
    const c = this.ctx,
      t = c.currentTime + t0 + at,
      g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.012, len / 3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(this.out);
    let s;
    if (type === 'noise') {
      s = c.createBufferSource();
      s.buffer = this.noise;
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.Q.value = 1.1;
      f.frequency.setValueAtTime(f0 * pitch, t);
      f.frequency.exponentialRampToValueAtTime(f1 * pitch, t + len);
      s.connect(f);
      f.connect(g);
    } else {
      s = c.createOscillator();
      s.type = type;
      s.frequency.setValueAtTime(f0 * pitch, t);
      s.frequency.exponentialRampToValueAtTime(f1 * pitch, t + len);
      s.connect(g);
    }
    s.start(t);
    s.stop(t + len + 0.02);
  }
  play(name, pitch = 1) {
    if (!this.ctx || !this.on || !SOUNDS[name]) return false;
    for (const v of SOUNDS[name]) this.voice(v, 0, pitch);
    return true;
  }
  /** A slow music box that never repeats exactly. mood: day, night or fight */
  update(mood) {
    if (!this.ctx || !this.on || !this.music || this.ctx.currentTime < this.next) return;
    const fight = mood === 'fight',
      len = fight ? 0.19 : mood === 'night' ? 0.62 : 0.42,
      root = mood === 'night' ? 196 : fight ? 220 : 262;
    this.next = this.ctx.currentTime + len;
    this.beat++;
    const note = (n, g, l, type) => this.voice([type, root * 2 ** (n / 12), root * 2 ** (n / 12), 0, l, g]);
    if (this.beat % 4 === 1) note([0, -5, -3, -7][(this.beat >> 3) % 4] - 12, 0.05, len * 3.5, 'sine');
    if (this.rng.chance(fight ? 0.8 : 0.6))
      note(this.rng.pick(SCALE) + (fight ? 0 : 12), fight ? 0.025 : 0.032, len * 2.4, 'triangle');
  }
}
