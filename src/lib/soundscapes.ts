/**
 * Ambient soundscapes synthesized with the Web Audio API — no audio files.
 * Each `play()` builds a fresh layer that fades in; `stop()` fades the layer out and tears it down.
 */

export type SoundscapeKind = "rain" | "cafe" | "fire" | "brown";

export const SOUNDSCAPES: { id: SoundscapeKind | "off"; label: string }[] = [
  { id: "off", label: "Off" },
  { id: "rain", label: "Rain" },
  { id: "cafe", label: "Café" },
  { id: "fire", label: "Fireplace" },
  { id: "brown", label: "Brown noise" },
];

type Layer = { gain: GainNode; sources: AudioScheduledSourceNode[]; timers: ReturnType<typeof setTimeout>[]; kind: SoundscapeKind };

const FADE = 0.8;

function noiseBuffer(ctx: AudioContext, kind: "white" | "brown", seconds = 4) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") data[i] = white;
    else {
      // Integrated (leaky) white noise → brown noise; ×3.5 restores roughly unit loudness.
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  }
  return buf;
}

export class Soundscape {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private layer: Layer | null = null;
  private volume = 0.5;
  private white: AudioBuffer | null = null;
  private brown: AudioBuffer | null = null;

  /** Browsers start audio suspended until a user gesture; call this from any click as well. */
  resume() {
    if (this.ctx?.state === "suspended") this.ctx.resume().catch(() => {});
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx && this.master) this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
  }

  get playing(): SoundscapeKind | null {
    return this.layer?.kind ?? null;
  }

  play(kind: SoundscapeKind) {
    if (this.layer?.kind === kind) return this.resume();
    this.stop();
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    this.resume();

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(1, ctx.currentTime + FADE);
    gain.connect(this.master);
    const layer: Layer = { gain, sources: [], timers: [], kind };
    this.layer = layer;

    if (kind === "brown") this.loop(layer, this.brown!, [lowpass(ctx, 900)], 0.9);
    if (kind === "rain") {
      this.loop(layer, this.white!, [highpass(ctx, 900), lowpass(ctx, 7500)], 0.32, 0.12);
      this.loop(layer, this.brown!, [lowpass(ctx, 350)], 0.5);
    }
    if (kind === "cafe") {
      this.loop(layer, this.brown!, [bandpass(ctx, 420, 0.6)], 1.1, 0.25);
      this.loop(layer, this.white!, [bandpass(ctx, 1600, 1.2)], 0.035);
      this.scheduleClinks(layer);
    }
    if (kind === "fire") {
      this.loop(layer, this.brown!, [lowpass(ctx, 420)], 1.1, 0.2);
      this.scheduleCrackles(layer);
    }
  }

  stop() {
    const layer = this.layer;
    const ctx = this.ctx;
    this.layer = null;
    if (!layer || !ctx) return;
    layer.timers.forEach(clearTimeout);
    layer.gain.gain.cancelScheduledValues(ctx.currentTime);
    layer.gain.gain.setValueAtTime(layer.gain.gain.value, ctx.currentTime);
    layer.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE / 2);
    setTimeout(() => {
      layer.sources.forEach((s) => {
        try {
          s.stop();
        } catch {}
      });
      layer.gain.disconnect();
    }, (FADE / 2) * 1000 + 50);
  }

  dispose() {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    this.master = null;
    if (ctx) setTimeout(() => ctx.close().catch(() => {}), FADE * 1000);
  }

  private ensure() {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined" || !("AudioContext" in window)) return null;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(ctx.destination);
    this.white = noiseBuffer(ctx, "white");
    this.brown = noiseBuffer(ctx, "brown");
    return ctx;
  }

  /** A looping noise source through a filter chain; `wobble` adds a slow, gentle swell. */
  private loop(layer: Layer, buffer: AudioBuffer, filters: BiquadFilterNode[], level: number, wobble = 0) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    src.loopStart = Math.random(); // different start points so stacked loops don't phase
    const g = ctx.createGain();
    g.gain.value = level;
    let node: AudioNode = src;
    for (const f of filters) node = node.connect(f);
    node.connect(g).connect(layer.gain);
    src.start(0, Math.random() * buffer.duration);
    layer.sources.push(src);
    if (wobble) {
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      lfo.frequency.value = 0.07 + Math.random() * 0.08;
      depth.gain.value = level * wobble;
      lfo.connect(depth).connect(g.gain);
      lfo.start();
      layer.sources.push(lfo);
    }
  }

  private scheduleCrackles(layer: Layer) {
    const tick = () => {
      if (this.layer !== layer || !this.ctx) return;
      const ctx = this.ctx;
      const n = Math.random() < 0.25 ? 3 : 1; // occasional little clusters
      for (let i = 0; i < n; i++) {
        const t = ctx.currentTime + i * (0.015 + Math.random() * 0.04);
        const src = ctx.createBufferSource();
        src.buffer = this.white!;
        src.playbackRate.value = 0.6 + Math.random() * 0.8;
        const hp = highpass(ctx, 1500 + Math.random() * 2500);
        const g = ctx.createGain();
        const peak = 0.12 + Math.random() * 0.35;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02 + Math.random() * 0.06);
        src.connect(hp).connect(g).connect(layer.gain);
        src.start(t, Math.random() * 3);
        src.stop(t + 0.12);
      }
      layer.timers.push(setTimeout(tick, 70 + Math.random() * 520));
    };
    tick();
  }

  private scheduleClinks(layer: Layer) {
    const tick = () => {
      if (this.layer !== layer || !this.ctx) return;
      const ctx = this.ctx;
      const t = ctx.currentTime + 0.01;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = 1900 + Math.random() * 1600;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.025 + Math.random() * 0.03, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(layer.gain);
      o.start(t);
      o.stop(t + 0.4);
      layer.timers.push(setTimeout(tick, 1400 + Math.random() * 5200));
    };
    layer.timers.push(setTimeout(tick, 900));
  }
}

function filter(ctx: AudioContext, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}
const lowpass = (ctx: AudioContext, f: number) => filter(ctx, "lowpass", f);
const highpass = (ctx: AudioContext, f: number) => filter(ctx, "highpass", f);
const bandpass = (ctx: AudioContext, f: number, q: number) => filter(ctx, "bandpass", f, q);
