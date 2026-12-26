/**
 * Synthesised sound effects for the slice game (Web Audio, no asset files):
 *  - swoosh: filtered-noise sweep when a swipe starts
 *  - cut:    crisp juicy slice (bright shk + wet squish + crunch ticks + bubble blips), no bass
 * Browsers keep audio locked until a user gesture (click/tap/key); `unlock()` resumes it.
 */
export type SoundState = "locked" | "on" | "off";

export interface SliceAudio {
  unlock: () => void;
  /** locked = waiting for a click/tap/key; on = playing; off = muted by the user */
  state: () => SoundState;
  setMuted: (m: boolean) => void;
  subscribe: (fn: () => void) => () => void;
  swoosh: (speed: number) => void;
  cut: (speed: number) => void;
  destroy: () => void;
}

let shared: SliceAudio | null | undefined;
/** One shared audio engine for the page, so a click anywhere can unlock it. */
export function getSliceAudio(): SliceAudio | null {
  if (shared === undefined) shared = createSliceAudio();
  return shared;
}

function createSliceAudio(): SliceAudio | null {
  const Ctor: typeof AudioContext | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  let ctx: AudioContext | null = null;
  let noise: AudioBuffer | null = null;
  let lastSwoosh = 0;
  let lastCut = 0;
  let muted = false;
  const subs = new Set<() => void>();
  const notify = () => subs.forEach((f) => f());

  const ensure = () => {
    if (!ctx) {
      ctx = new Ctor();
      ctx.onstatechange = notify;
      const len = ctx.sampleRate; // 1s of white noise
      noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return ctx;
  };
  const ready = () => (ctx && ctx.state === "running" && !muted ? ctx : null);
  const rand = (a: number, b: number) => a + Math.random() * (b - a);

  const noiseBurst = (c: AudioContext, t: number, dur: number, type: BiquadFilterType, f0: number, f1: number, q: number, vol: number) => {
    const src = c.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const filt = c.createBiquadFilter();
    filt.type = type;
    filt.Q.value = q;
    filt.frequency.setValueAtTime(f0, t);
    filt.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filt).connect(g).connect(c.destination);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  };

  const tone = (c: AudioContext, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = "sine") => {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  };

  return {
    unlock() {
      const c = ensure();
      if (c.state === "suspended") void c.resume().then(notify, () => {});
    },
    state: () => (muted ? "off" : ctx && ctx.state === "running" ? "on" : "locked"),
    setMuted(m) {
      muted = m;
      if (!m) {
        const c = ensure();
        if (c.state === "suspended") void c.resume().then(notify, () => {});
      }
      notify();
    },
    subscribe(fn) {
      subs.add(fn);
      return () => subs.delete(fn);
    },
    swoosh(speed) {
      const c = ready();
      const now = performance.now();
      if (!c || now - lastSwoosh < 180) return;
      lastSwoosh = now;
      const t = c.currentTime;
      const v = Math.min(0.13, 0.05 + speed / 40000);
      const up = Math.random() < 0.5;
      noiseBurst(c, t, 0.22, "bandpass", up ? 500 : 2200, up ? 2400 : 600, 1.0, v);
    },
    cut(speed) {
      const c = ready();
      const now = performance.now();
      if (!c || now - lastCut < 45) return;
      lastCut = now;
      const t = c.currentTime;
      const k = rand(0.9, 1.15);
      const v = Math.min(1, 0.75 + speed / 9000);
      // Crisp, juicy slice: no low end (that read as a kick). A bright "shk" sweep, a resonant
      // wet squish with a flutter, a cluster of tiny crunch ticks, and rising bubble blips.
      noiseBurst(c, t, 0.075, "bandpass", 6500 * k, 1900, 1.3, 0.3 * v); // shk
      noiseBurst(c, t + 0.01, 0.13, "bandpass", 1500 * k, 520, 3.2, 0.22 * v); // wet squish
      for (let i = 0; i < 6; i++) {
        noiseBurst(c, t + rand(0, 0.07), 0.012, "highpass", rand(1800, 3600), 6000, 0.7, rand(0.05, 0.11) * v); // crunch ticks
      }
      const bubbles = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < bubbles; i++) {
        const f = rand(380, 800) * k;
        tone(c, t + rand(0.03, 0.2), f, f * rand(1.5, 2.1), rand(0.025, 0.05), rand(0.03, 0.06) * v); // bloop
      }
    },
    destroy() {
      void ctx?.close();
      ctx = null;
    },
  };
}
