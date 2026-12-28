// Zero-asset procedural tactile audio engine (Web Audio API).
// Synthesizes a lubed PBT mechanical switch "thock", ultra-subtle studio
// room-air ambience, and gentle chapter transition harmonic breaths.
// Muted by default so autoplay policies and quiet environments are respected.

let enabled = false;
let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let airGain: GainNode | null = null;
let airSource: AudioBufferSourceNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let lastThockAt = 0;

const listeners = new Set<() => void>();
const CHAPTER_ROOTS = [110, 123.47, 130.81, 98, 146.83];

function notify() {
  listeners.forEach((fn) => fn());
}

function ensureContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(ctx.destination);

    // Pre-generate short white noise burst for switch stem transients.
    const len = Math.floor(ctx.sampleRate * 0.04);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

function startRoomAir(audio: AudioContext) {
  if (!masterGain || airSource) return;
  const len = audio.sampleRate * 2;
  const buf = audio.createBuffer(1, len, audio.sampleRate);
  const data = buf.getChannelData(0);
  // Soft brown noise for natural low-end room air.
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.03 * white) / 1.03;
    data[i] = last * 2.2;
  }
  const src = audio.createBufferSource();
  src.buffer = buf;
  src.loop = true;

  const filter = audio.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 190;
  filter.Q.value = 0.7;

  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, audio.currentTime);
  gain.gain.linearRampToValueAtTime(0.016, audio.currentTime + 0.45);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(masterGain);
  src.start();

  airSource = src;
  airGain = gain;
}

function stopRoomAir(audio: AudioContext) {
  if (!airGain || !airSource) return;
  const g = airGain;
  const s = airSource;
  airGain = null;
  airSource = null;
  const now = audio.currentTime;
  g.gain.cancelScheduledValues(now);
  g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), now);
  g.gain.linearRampToValueAtTime(0.0001, now + 0.25);
  window.setTimeout(() => {
    try {
      s.stop();
      s.disconnect();
      g.disconnect();
    } catch {
      /* already stopped */
    }
  }, 300);
}

export function isSoundEnabled(): boolean {
  return enabled;
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function toggleSound(): boolean {
  const audio = ensureContext();
  if (!audio) return false;
  enabled = !enabled;
  if (enabled) {
    startRoomAir(audio);
    playKeyThock({ pitch: 1.04, accent: true, volume: 0.78 });
  } else {
    stopRoomAir(audio);
  }
  notify();
  return enabled;
}

export interface ThockOptions {
  pitch?: number;
  accent?: boolean;
  volume?: number;
}

/** Synthesizes a damped, lubed PBT mechanical keycap "thock". */
export function playKeyThock(opts: ThockOptions = {}): void {
  if (!enabled || !ctx || !masterGain || !noiseBuf) return;
  const nowMs = performance.now();
  if (nowMs - lastThockAt < 34) return;
  lastThockAt = nowMs;

  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  const t = ctx.currentTime;
  const pitch = opts.pitch ?? 0.96 + Math.random() * 0.08;
  const accent = !!opts.accent;
  const vol = opts.volume ?? 1;

  // 1. Switch stem tactile transient (8ms bandpass noise burst).
  const stem = ctx.createBufferSource();
  stem.buffer = noiseBuf;
  const stemFilter = ctx.createBiquadFilter();
  stemFilter.type = "bandpass";
  stemFilter.frequency.setValueAtTime(2150 * pitch, t);
  stemFilter.Q.value = 1.8;
  const stemGain = ctx.createGain();
  stemGain.gain.setValueAtTime(0.045 * vol, t);
  stemGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.009);
  stem.connect(stemFilter);
  stemFilter.connect(stemGain);
  stemGain.connect(masterGain);
  stem.start(t, 0, 0.012);

  // 2. PBT bottom-out housing resonance ("thock").
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  const startFreq = (accent ? 148 : 182) * pitch;
  const endFreq = (accent ? 52 : 66) * pitch;
  osc.frequency.setValueAtTime(startFreq, t);
  osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.046);

  const bodyFilter = ctx.createBiquadFilter();
  bodyFilter.type = "lowpass";
  bodyFilter.frequency.setValueAtTime(460, t);

  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.14 * vol, t);
  bodyGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.058);

  osc.connect(bodyFilter);
  bodyFilter.connect(bodyGain);
  bodyGain.connect(masterGain);
  osc.start(t);
  osc.stop(t + 0.064);

  // 3. Subtle keycap upstroke micro-tick.
  const up = ctx.createBufferSource();
  up.buffer = noiseBuf;
  const upFilter = ctx.createBiquadFilter();
  upFilter.type = "highpass";
  upFilter.frequency.value = 2600;
  const upGain = ctx.createGain();
  upGain.gain.setValueAtTime(0.0001, t + 0.052);
  upGain.gain.linearRampToValueAtTime(0.014 * vol, t + 0.053);
  upGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  up.connect(upFilter);
  upFilter.connect(upGain);
  upGain.connect(masterGain);
  up.start(t + 0.052, 0.005, 0.01);
}

/** Gentle filtered fifth harmonic breath on chapter transitions. */
export function playChapterAtmosphere(chapter: number): void {
  if (!enabled || !ctx || !masterGain) return;
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  const root = CHAPTER_ROOTS[Math.max(0, Math.min(CHAPTER_ROOTS.length - 1, chapter))] ?? 110;
  const t = ctx.currentTime;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(380, t);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(0.018, t + 0.16);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

  filter.connect(gain);
  gain.connect(masterGain);

  for (const ratio of [1, 1.5]) {
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(root * ratio, t);
    osc.connect(filter);
    osc.start(t);
    osc.stop(t + 0.7);
  }
}
