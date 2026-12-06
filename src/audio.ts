// Small Web Audio drum machine: synthesised voices, master filter, metronome.

import type { VoiceType } from "./types";

let ctx: AudioContext | null = null;
let master!: GainNode;
let filter!: BiquadFilterNode;
let noiseBuf!: AudioBuffer;

export function audio(): AudioContext {
  if (!ctx) {
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    ctx = new Ctor();
    filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 20000;
    filter.Q.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    filter.connect(master).connect(comp).connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMasterVolume(v: number): void {
  const c = audio();
  master.gain.setTargetAtTime(v, c.currentTime, 0.02);
}

export function setFilter(amount: number): void {
  // amount 0..1 -> 200 Hz .. 20 kHz (exponential)
  const c = audio();
  const f = 200 * Math.pow(100, amount);
  filter.frequency.setTargetAtTime(f, c.currentTime, 0.02);
}

function env(
  g: GainNode,
  t: number,
  a: number,
  peak: number,
  decay: number,
): void {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + decay);
}

function noise(t: number, dur: number): AudioBufferSourceNode {
  const c = audio();
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  s.start(t, Math.random() * 1.5);
  s.stop(t + dur);
  return s;
}

function osc(
  type: OscillatorType,
  freq: number,
  t: number,
  dur: number,
): OscillatorNode {
  const c = audio();
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.start(t);
  o.stop(t + dur);
  return o;
}

interface VoiceOpts {
  time?: number;
  vel?: number;
  semis?: number;
  gain?: number;
}

// Play a voice. vel 0..1, semis = pitch offset, gain = channel volume.
export function trigger(
  type: VoiceType,
  { time, vel = 0.9, semis = 0, gain = 1 }: VoiceOpts = {},
): void {
  const c = audio();
  const t = time ?? c.currentTime;
  const p = Math.pow(2, semis / 12);
  const out = c.createGain();
  out.gain.value = vel * gain;
  out.connect(filter);
  const g = c.createGain();
  g.connect(out);

  switch (type) {
    case "kick": {
      const o = osc("sine", 150 * p, t, 0.6);
      o.frequency.exponentialRampToValueAtTime(42 * p, t + 0.12);
      env(g, t, 0.002, 1, 0.45);
      o.connect(g);
      const cl = osc("square", 900, t, 0.01);
      const cg = c.createGain();
      cg.gain.value = 0.15;
      cl.connect(cg).connect(out);
      break;
    }
    case "snare": {
      const n = noise(t, 0.3);
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1500;
      n.connect(hp).connect(g);
      env(g, t, 0.001, 0.7, 0.18);
      const o = osc("triangle", 190 * p, t, 0.2);
      const og = c.createGain();
      env(og, t, 0.001, 0.6, 0.1);
      o.connect(og).connect(out);
      break;
    }
    case "clap": {
      const n = noise(t, 0.4);
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1200 * p;
      bp.Q.value = 1.5;
      n.connect(bp).connect(g);
      g.gain.setValueAtTime(0.0001, t);
      [0, 0.01, 0.02].forEach((o) => {
        g.gain.setValueAtTime(0.8, t + o);
        g.gain.exponentialRampToValueAtTime(0.1, t + o + 0.009);
      });
      g.gain.setValueAtTime(0.7, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      break;
    }
    case "rim": {
      const o = osc("square", 1700 * p, t, 0.05);
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1700 * p;
      o.connect(bp).connect(g);
      env(g, t, 0.001, 0.8, 0.03);
      break;
    }
    case "chh":
    case "ohh":
    case "shaker": {
      const dur = type === "ohh" ? 0.35 : type === "shaker" ? 0.09 : 0.05;
      const n = noise(t, dur + 0.05);
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = (type === "shaker" ? 5000 : 7000) * p;
      n.connect(hp).connect(g);
      env(g, t, type === "shaker" ? 0.02 : 0.001, 0.5, dur);
      break;
    }
    case "crash": {
      const n = noise(t, 1.6);
      const hp = c.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 4000 * p;
      n.connect(hp).connect(g);
      env(g, t, 0.002, 0.5, 1.4);
      break;
    }
    case "tomL":
    case "tomM":
    case "tomH": {
      const f = { tomL: 90, tomM: 140, tomH: 200 }[type] * p;
      const o = osc("sine", f * 1.6, t, 0.5);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
      o.connect(g);
      env(g, t, 0.002, 0.9, 0.35);
      break;
    }
    case "cowbell": {
      [587, 845].forEach((f) => osc("square", f * p, t, 0.4).connect(g));
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 800 * p;
      g.disconnect();
      g.connect(bp).connect(out);
      env(g, t, 0.001, 0.25, 0.3);
      break;
    }
    case "bass": {
      const o = osc("sine", 55 * p, t, 0.6);
      const o2 = osc("triangle", 55 * p, t, 0.6);
      const g2 = c.createGain();
      g2.gain.value = 0.3;
      o.connect(g);
      o2.connect(g2).connect(g);
      env(g, t, 0.005, 0.9, 0.5);
      break;
    }
    case "pluck": {
      const o = osc("sawtooth", 220 * p, t, 0.5);
      const lp = c.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(4000, t);
      lp.frequency.exponentialRampToValueAtTime(300, t + 0.3);
      o.connect(lp).connect(g);
      env(g, t, 0.002, 0.4, 0.4);
      break;
    }
    case "stab": {
      [0, 4, 7].forEach((s) =>
        osc("sawtooth", 261.6 * p * Math.pow(2, s / 12), t, 0.4).connect(g),
      );
      env(g, t, 0.005, 0.18, 0.3);
      break;
    }
    case "blip":
    default: {
      const o = osc("square", 880 * p, t, 0.15);
      o.frequency.exponentialRampToValueAtTime(440 * p, t + 0.1);
      o.connect(g);
      env(g, t, 0.001, 0.25, 0.1);
    }
  }
}

export function click(time: number, accent: boolean): void {
  const c = audio();
  const o = osc("sine", accent ? 1760 : 1100, time, 0.05);
  const g = c.createGain();
  env(g, time, 0.001, 0.35, 0.04);
  o.connect(g).connect(master);
}
