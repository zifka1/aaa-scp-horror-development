import * as THREE from 'three';
import type { CollisionWorld } from './Collision';
import { rand } from './state';

/**
 * Fully procedural spatial audio. Layers: ambient beds, scheduled one-shots, positional emitters
 * (HRTF panner + occlusion low-pass + reverb send), radio/PA voice processing, SCP-173 foley.
 * SoundPropagationSystem (below) turns geometry into occlusion / wetness for every positional sound.
 */
export class SoundPropagationSystem {
  constructor(private world: CollisionWorld) {}
  /** occlusion: 0 open air .. 1+ many walls. returns filter cutoff, gain and wetness */
  evaluate(l: THREE.Vector3, s: THREE.Vector3, roomReverb: number) {
    const occ = Math.min(3, this.world.occlusion(l.x, 1.4, l.z, s.x, Math.max(0.3, s.y), s.z));
    const dist = l.distanceTo(s);
    return { cutoff: Math.max(260, 14000 * Math.pow(0.28, occ) / (1 + dist * 0.025)), gain: Math.pow(0.55, occ), wet: Math.min(1, 0.15 + occ * 0.22 + dist * 0.01 + roomReverb * 0.25) };
  }
}

type SoundFn = (A: AudioManager, out: AudioNode, t: number, r: number) => number;

export class AudioManager {
  ctx!: AudioContext; master!: GainNode; dry!: GainNode; wetS!: GainNode; wetL!: GainNode; comp!: DynamicsCompressorNode;
  private convS!: ConvolverNode; private convL!: ConvolverNode;
  private nW!: AudioBuffer; private nP!: AudioBuffer; private nB!: AudioBuffer;
  volume = 0.8; ready = false; prop?: SoundPropagationSystem;
  listener = new THREE.Vector3(); private fwd = new THREE.Vector3(); private roomReverb = 0.3;
  private humGain!: GainNode; private rumble!: GainNode; private vent!: GainNode; private tone!: GainNode; private heart!: GainNode; private ambTimer = 6; private heartT = 0; private heartRate = 0;
  private busy = 0; private loopSrcs: AudioScheduledSourceNode[] = [];

  init() {
    if (this.ready) { this.ctx.resume(); return; }
    const C = (window.AudioContext || (window as any).webkitAudioContext); this.ctx = new C(); const c = this.ctx;
    this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -16; this.comp.ratio.value = 5; this.master = c.createGain(); this.master.gain.value = this.volume;
    this.comp.connect(this.master); this.master.connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.comp);
    this.convS = c.createConvolver(); this.convL = c.createConvolver(); this.convS.buffer = this.impulse(0.7, 3.2); this.convL.buffer = this.impulse(3.4, 2.2);
    this.wetS = c.createGain(); this.wetL = c.createGain(); this.wetS.gain.value = 0.3; this.wetL.gain.value = 0.1; this.wetS.connect(this.convS); this.wetL.connect(this.convL); this.convS.connect(this.comp); this.convL.connect(this.comp);
    this.nW = this.noiseBuf('w'); this.nP = this.noiseBuf('p'); this.nB = this.noiseBuf('b');
    this.startAmbient(); this.ready = true;
  }
  setVolume(v: number) { this.volume = v; if (this.ready) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
  suspend() { if (this.ready) this.ctx.suspend(); }
  resume() { if (this.ready) this.ctx.resume(); }
  stopAll() { this.loopSrcs.forEach((s) => { try { s.stop(); } catch { /* */ } }); this.loopSrcs = []; if (this.ready) { this.ctx.close(); this.ready = false; } }

  private impulse(sec: number, decay: number) {
    const n = Math.floor(this.ctx.sampleRate * sec); const b = this.ctx.createBuffer(2, n, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 400 ? i / 400 : 1); }
    return b;
  }
  private noiseBuf(k: 'w' | 'p' | 'b') {
    const n = this.ctx.sampleRate * 4; const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate); const d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (k === 'w') d[i] = w; else if (k === 'p') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; } else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } }
    return b;
  }
  noise(k: 'w' | 'p' | 'b', loop = false) { const s = this.ctx.createBufferSource(); s.buffer = k === 'w' ? this.nW : k === 'p' ? this.nP : this.nB; s.loop = loop; s.loopStart = Math.random() * 2; return s; }
  osc(type: OscillatorType, f: number) { const o = this.ctx.createOscillator(); o.type = type; o.frequency.value = f; return o; }
  gain(v: number) { const g = this.ctx.createGain(); g.gain.value = v; return g; }
  filt(type: BiquadFilterType, f: number, q = 1) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }

  private startAmbient() {
    const c = this.ctx;
    const mk = (src: AudioBufferSourceNode, chain: AudioNode[], g: GainNode) => { let n: AudioNode = src; for (const f of chain) { n.connect(f); n = f; } n.connect(g); g.connect(this.dry); src.start(); this.loopSrcs.push(src); };
    this.rumble = this.gain(0.5); mk(this.noise('b', true), [this.filt('lowpass', 110)], this.rumble);
    this.vent = this.gain(0.06); const vf = this.filt('bandpass', 420, 0.6); mk(this.noise('p', true), [vf], this.vent); const lfo = this.osc('sine', 0.12); const lg = this.gain(0.03); lfo.connect(lg); lg.connect(this.vent.gain); lfo.start(); this.loopSrcs.push(lfo);
    this.tone = this.gain(0.012); mk(this.noise('w', true), [this.filt('highpass', 3500), this.filt('lowpass', 7000)], this.tone);
    this.humGain = this.gain(0.0); for (const f of [50, 100.3, 150.6, 201]) { const o = this.osc(f < 120 ? 'sawtooth' : 'sine', f); const g = this.gain(f < 120 ? 0.09 : 0.03); const lp = this.filt('lowpass', 420); o.connect(lp); lp.connect(g); g.connect(this.humGain); o.start(); this.loopSrcs.push(o); } this.humGain.connect(this.dry);
    this.heart = this.gain(0); this.heart.connect(this.dry); void c;
  }

  /** per-frame listener sync + ambience control */
  update(dt: number, cam: THREE.Camera, roomReverb: number, hum: number, scpDist: number, scpActive: boolean) {
    if (!this.ready) return; const c = this.ctx, l = c.listener; cam.getWorldPosition(this.listener); cam.getWorldDirection(this.fwd);
    if (l.positionX) { const t = c.currentTime; l.positionX.setValueAtTime(this.listener.x, t); l.positionY.setValueAtTime(this.listener.y, t); l.positionZ.setValueAtTime(this.listener.z, t); l.forwardX.setValueAtTime(this.fwd.x, t); l.forwardY.setValueAtTime(this.fwd.y, t); l.forwardZ.setValueAtTime(this.fwd.z, t); l.upX.setValueAtTime(0, t); l.upY.setValueAtTime(1, t); l.upZ.setValueAtTime(0, t); }
    this.roomReverb += (roomReverb - this.roomReverb) * Math.min(1, dt * 2); this.wetL.gain.setTargetAtTime(0.05 + this.roomReverb * 0.35, c.currentTime, 0.4); this.wetS.gain.setTargetAtTime(0.35 - this.roomReverb * 0.2, c.currentTime, 0.4);
    this.humGain.gain.setTargetAtTime(hum * 0.6, c.currentTime, 0.6);
    this.ambTimer -= dt; if (this.ambTimer <= 0) { this.ambTimer = rand(5, 14); this.ambientEvent(hum); }
    // heartbeat when the sculpture is close
    const near = scpActive ? Math.max(0, 1 - scpDist / 14) : 0; this.heartRate = near;
    this.heartT -= dt; if (near > 0.05 && this.heartT <= 0) { this.heartT = 1.1 - near * 0.65; this.beat(near); }
  }
  private beat(k: number) {
    const c = this.ctx, t = c.currentTime; for (const [dt, v] of [[0, 1], [0.2, 0.7]]) { const o = this.osc('sine', 62); o.frequency.exponentialRampToValueAtTime(38, t + dt + 0.15); const g = this.gain(0); g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(0.5 * k * v, t + dt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dt + 0.2); o.connect(g); g.connect(this.dry); o.start(t + dt); o.stop(t + dt + 0.25); }
  }
  get tension() { return this.heartRate; }

  private ambientEvent(hum: number) {
    const r = Math.random(); const p = new THREE.Vector3(this.listener.x + rand(-22, 22), 1.5, this.listener.z + rand(-22, 22));
    if (r < 0.28) this.play('groan', { pos: p, vol: 0.7 }); else if (r < 0.5) this.play('pipe_knock', { pos: p, vol: 0.8 }); else if (r < 0.66) this.play('zap', { pos: p, vol: 0.5 }); else if (r < 0.78) this.play('creak', { pos: p, vol: 0.6 }); else if (r < 0.9) this.play('drip', { pos: p, vol: 0.6 }); else if (hum > 0.2) this.play('thud', { pos: p, vol: 0.7 }); else this.play('siren_far', { pos: p, vol: 0.5 });
  }

  /** build routing for a (possibly positional) one-shot */
  private route(pos: THREE.Vector3 | undefined, vol: number, soundName = ''): AudioNode {
    const c = this.ctx; const g = c.createGain(); g.gain.value = vol;
    if (!pos) { g.connect(this.dry); const s = c.createGain(); s.gain.value = 0.12; g.connect(s); s.connect(this.wetS); return g; }
    const raw = this.prop ? this.prop.evaluate(this.listener, pos, this.roomReverb) : { cutoff: 12000, gain: 1, wet: 0.3 };
    const creatureFoley = soundName === 'scp_step' || soundName === 'scp_move' || soundName === 'scp_stop';
    // Heavy stone footsteps must remain identifiable through corridor walls and at longer range.
    const ev = creatureFoley ? { cutoff: Math.max(650, raw.cutoff), gain: Math.max(0.78, raw.gain), wet: Math.max(0.22, raw.wet) } : raw;
    const lp = this.filt('lowpass', ev.cutoff, 0.7); g.gain.value = vol * ev.gain; const pn = c.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'inverse'; pn.refDistance = creatureFoley ? 3.5 : 2.5; pn.rolloffFactor = creatureFoley ? 0.68 : 1.35; pn.maxDistance = creatureFoley ? 110 : 80;
    pn.positionX.value = pos.x; pn.positionY.value = pos.y; pn.positionZ.value = pos.z; g.connect(lp); lp.connect(pn); pn.connect(this.dry);
    const w = c.createGain(); w.gain.value = ev.wet * 0.9; pn.connect(w); w.connect(this.wetS); const w2 = c.createGain(); w2.gain.value = ev.wet * this.roomReverb; pn.connect(w2); w2.connect(this.wetL);
    return g;
  }

  play(name: string, o: { pos?: THREE.Vector3; vol?: number; rate?: number } = {}) {
    if (!this.ready || this.busy > 40) return; const fn = SOUNDS[name]; if (!fn) return;
    this.busy++; const out = this.route(o.pos, o.vol ?? 1, name); const d = fn(this, out, this.ctx.currentTime + 0.005, o.rate ?? 1 + rand(-0.06, 0.06));
    setTimeout(() => { this.busy--; try { out.disconnect(); } catch { /* */ } }, (d + 1.2) * 1000);
  }
  /** Radio / PA transmission: formant babble through narrow-band + distortion + dropouts. Returns duration (s). */
  radio(text: string, pa = false): number {
    if (!this.ready) return Math.min(6, 1.5 + text.length * 0.05); const c = this.ctx, t0 = c.currentTime + 0.05; const dur = Math.min(7, 1.2 + text.length * 0.048);
    const out = this.gain(pa ? 0.5 : 0.65); const bp = this.filt('bandpass', pa ? 1400 : 1700, 0.55); const hp = this.filt('highpass', 380); const ws = c.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 3.2); } ws.curve = cv;
    out.connect(hp); hp.connect(bp); bp.connect(ws); const f = this.gain(1); ws.connect(f); f.connect(this.dry); const w = this.gain(pa ? 0.5 : 0.25); f.connect(w); w.connect(pa ? this.wetL : this.wetS);
    const sq = (t: number, len: number) => { const n = this.noise('w'); const g = this.gain(0); const b = this.filt('bandpass', 2200, 1.2); n.connect(b); b.connect(g); g.connect(out); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.01); g.gain.exponentialRampToValueAtTime(0.001, t + len); n.start(t); n.stop(t + len + 0.05); };
    sq(t0, 0.12); sq(t0 + dur + 0.1, 0.18);
    const stat = this.noise('w'); const sg = this.gain(0.09); const sb = this.filt('bandpass', 1800, 0.5); stat.connect(sb); sb.connect(sg); sg.connect(out); stat.start(t0); stat.stop(t0 + dur + 0.3);
    const base = pa ? 105 : rand(110, 150); let t = t0 + 0.15;
    while (t < t0 + dur) {
      const sl = rand(0.07, 0.17); const o = this.osc('sawtooth', base * rand(0.85, 1.25)); o.frequency.linearRampToValueAtTime(base * rand(0.8, 1.3), t + sl);
      const f1 = this.filt('bandpass', rand(350, 800), 4), f2 = this.filt('bandpass', rand(1100, 2400), 5); const g = this.gain(0); const mix = this.gain(1);
      o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix); mix.connect(g); g.connect(out);
      const drop = Math.random() < 0.08; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(drop ? 0 : 0.9, t + 0.02); g.gain.linearRampToValueAtTime(0, t + sl); o.start(t); o.stop(t + sl + 0.02);
      t += sl + (Math.random() < 0.18 ? rand(0.12, 0.3) : rand(0.005, 0.04));
    }
    setTimeout(() => { try { out.disconnect(); f.disconnect(); } catch { /* */ } }, (dur + 2) * 1000); return dur;
  }
  footstep(surface: string, run: boolean, crouch: boolean) { this.play('step_' + surface, { vol: crouch ? 0.3 : run ? 0.9 : 0.55, rate: (run ? 1.1 : 1) * (1 + rand(-0.12, 0.12)) }); }
}

/* ---------------------------------------------------------------- synthesized sounds ---------------------------------------------------------------- */
const env = (A: AudioManager, t: number, a: number, d: number, peak: number) => { const g = A.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0008, t + a + d); return g; };
const burst = (A: AudioManager, out: AudioNode, t: number, type: BiquadFilterType, f: number, q: number, a: number, d: number, peak: number, kind: 'w' | 'p' | 'b' = 'w') => { const n = A.noise(kind); const b = A.filt(type, f, q); const g = env(A, t, a, d, peak); n.connect(b); b.connect(g); g.connect(out); n.start(t); n.stop(t + a + d + 0.05); };
const thump = (A: AudioManager, out: AudioNode, t: number, f0: number, f1: number, d: number, peak: number) => { const o = A.osc('sine', f0); o.frequency.exponentialRampToValueAtTime(f1, t + d); const g = env(A, t, 0.004, d, peak); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); };
const tone = (A: AudioManager, out: AudioNode, t: number, f: number, d: number, peak: number, type: OscillatorType = 'sine', f2?: number) => { const o = A.osc(type, f); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); const g = env(A, t, 0.005, d, peak); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05); };

const SOUNDS: Record<string, SoundFn> = {
  step_concrete: (A, o, t, r) => { burst(A, o, t, 'lowpass', 700 * r, 0.8, 0.003, 0.09, 0.55); thump(A, o, t, 110 * r, 55, 0.12, 0.6); burst(A, o, t + 0.01, 'highpass', 3500, 1, 0.001, 0.03, 0.08); return 0.2; },
  step_metal: (A, o, t, r) => { burst(A, o, t, 'bandpass', 1400 * r, 2, 0.002, 0.1, 0.4); thump(A, o, t, 140 * r, 70, 0.1, 0.5); tone(A, o, t, 680 * r, 0.16, 0.05, 'triangle', 540); return 0.3; },
  step_tile: (A, o, t, r) => { burst(A, o, t, 'bandpass', 2200 * r, 1.4, 0.001, 0.05, 0.35); thump(A, o, t, 120 * r, 60, 0.09, 0.45); return 0.2; },
  step_carpet: (A, o, t, r) => { burst(A, o, t, 'lowpass', 380 * r, 0.7, 0.01, 0.12, 0.5, 'p'); thump(A, o, t, 80, 50, 0.1, 0.3); return 0.2; },
  door_manual_open: (A, o, t, r) => { const f = A.osc('sawtooth', 90 * r); f.frequency.linearRampToValueAtTime(150 * r, t + 0.8); const b = A.filt('bandpass', 520, 7); const g = env(A, t, 0.08, 0.8, 0.22); f.connect(b); b.connect(g); g.connect(o); f.start(t); f.stop(t + 1); burst(A, o, t, 'highpass', 2500, 1, 0.001, 0.03, 0.4); thump(A, o, t + 0.95, 90, 45, 0.15, 0.4); return 1.1; },
  door_manual_close: (A, o, t) => { thump(A, o, t + 0.5, 80, 38, 0.25, 0.9); burst(A, o, t + 0.5, 'bandpass', 900, 1, 0.002, 0.15, 0.5); burst(A, o, t + 0.62, 'highpass', 3000, 2, 0.001, 0.04, 0.5); tone(A, o, t, 140, 0.5, 0.1, 'sawtooth', 100); return 1.0; },
  door_slide: (A, o, t, r) => { const s = A.osc('sawtooth', 160 * r); s.frequency.linearRampToValueAtTime(330 * r, t + 0.5); const b = A.filt('lowpass', 900, 2); const g = env(A, t, 0.06, 0.65, 0.12); s.connect(b); b.connect(g); g.connect(o); s.start(t); s.stop(t + 0.8); burst(A, o, t, 'bandpass', 3200, 1, 0.05, 0.6, 0.12); thump(A, o, t + 0.65, 100, 60, 0.18, 0.5); burst(A, o, t + 0.65, 'highpass', 2000, 1, 0.001, 0.05, 0.3); return 0.9; },
  door_blast: (A, o, t) => { burst(A, o, t, 'lowpass', 220, 1, 0.1, 1.4, 0.7, 'b'); tone(A, o, t, 45, 1.6, 0.35, 'sawtooth', 70); burst(A, o, t + 0.1, 'bandpass', 700, 3, 0.2, 1.2, 0.25); thump(A, o, t + 1.5, 60, 30, 0.5, 1); burst(A, o, t + 1.5, 'bandpass', 500, 1.5, 0.002, 0.4, 0.6); return 2.2; },
  door_locked: (A, o, t) => { tone(A, o, t, 190, 0.11, 0.25, 'square'); tone(A, o, t + 0.16, 190, 0.11, 0.25, 'square'); burst(A, o, t, 'highpass', 4000, 1, 0.001, 0.02, 0.2); return 0.4; },
  beep_ok: (A, o, t) => { tone(A, o, t, 880, 0.1, 0.18, 'square'); tone(A, o, t + 0.11, 1320, 0.16, 0.18, 'square'); return 0.4; },
  beep_no: (A, o, t) => { tone(A, o, t, 150, 0.28, 0.22, 'sawtooth'); return 0.4; },
  beep: (A, o, t) => { tone(A, o, t, 1500, 0.06, 0.12, 'square'); return 0.2; },
  keycard: (A, o, t) => { burst(A, o, t, 'highpass', 3000, 1, 0.001, 0.05, 0.4); burst(A, o, t + 0.08, 'bandpass', 2200, 3, 0.001, 0.03, 0.35); return 0.3; },
  pickup: (A, o, t) => { burst(A, o, t, 'bandpass', 1600, 0.8, 0.01, 0.12, 0.3, 'p'); thump(A, o, t, 200, 120, 0.05, 0.2); return 0.3; },
  paper: (A, o, t) => { for (let i = 0; i < 6; i++) burst(A, o, t + i * 0.04 + Math.random() * 0.02, 'highpass', 3000 + Math.random() * 2000, 1, 0.002, 0.03, 0.12 + Math.random() * 0.1); return 0.4; },
  locker_open: (A, o, t) => { burst(A, o, t, 'bandpass', 1100, 2.5, 0.004, 0.25, 0.4); tone(A, o, t, 220, 0.3, 0.08, 'sawtooth', 160); thump(A, o, t + 0.22, 130, 60, 0.12, 0.5); return 0.6; },
  switch: (A, o, t) => { burst(A, o, t, 'bandpass', 2400, 2, 0.001, 0.04, 0.5); thump(A, o, t, 170, 90, 0.08, 0.5); return 0.2; },
  lever: (A, o, t) => { burst(A, o, t, 'bandpass', 800, 2, 0.002, 0.2, 0.5); thump(A, o, t, 90, 40, 0.3, 0.9); tone(A, o, t + 0.05, 300, 0.2, 0.08, 'sawtooth', 200); return 0.6; },
  key_tick: (A, o, t) => { burst(A, o, t, 'highpass', 4000, 1, 0.001, 0.015, 0.25); return 0.1; },
  scp_step: (A, o, t, r) => {
    // Layered heavy stone footfall: sub-bass body, mid-range impact and a short concrete scrape.
    thump(A, o, t, 49 * r, 25 * r, 0.32, 1.25);
    burst(A, o, t, 'lowpass', 165 * r, 0.9, 0.002, 0.27, 1.0, 'b');
    burst(A, o, t + 0.012, 'bandpass', 390 * r, 1.1, 0.002, 0.16, 0.62);
    burst(A, o, t + 0.025, 'bandpass', 1050 * r, 1.4, 0.001, 0.075, 0.28);
    thump(A, o, t + 0.045, 78 * r, 40 * r, 0.13, 0.62);
    return 0.43;
  },
  scp_move: (A, o, t, r) => {
    const n = A.noise('w'); const b = A.filt('bandpass', 380 * r, 2.2); b.frequency.exponentialRampToValueAtTime(1100 * r, t + 0.32); const am = A.gain(0.5); const lf = A.osc('square', 28 * r); const lg = A.gain(0.5); lf.connect(lg); lg.connect(am.gain);
    const g = env(A, t, 0.015, 0.38, 0.9); n.connect(b); b.connect(am); am.connect(g); g.connect(o); n.start(t); n.stop(t + 0.5); lf.start(t); lf.stop(t + 0.5);
    thump(A, o, t, 68 * r, 36, 0.32, 0.8); burst(A, o, t + 0.05, 'lowpass', 260, 1, 0.02, 0.3, 0.7, 'b'); return 0.6;
  },
  scp_stop: (A, o, t, r) => { thump(A, o, t, 150 * r, 62, 0.22, 1); burst(A, o, t, 'bandpass', 900, 1.2, 0.001, 0.1, 0.6); burst(A, o, t + 0.04, 'lowpass', 400, 1, 0.002, 0.18, 0.5); return 0.4; },
  scp_grit: (A, o, t) => { burst(A, o, t, 'bandpass', 1800, 3, 0.01, 0.2, 0.18, 'p'); return 0.3; },
  attack: (A, o, t) => { burst(A, o, t, 'highpass', 1800, 0.7, 0.001, 0.05, 1.4); thump(A, o, t, 140, 30, 0.5, 1.6); burst(A, o, t + 0.03, 'bandpass', 600, 1, 0.001, 0.4, 0.9); tone(A, o, t + 0.1, 4200, 2.4, 0.07, 'sine'); burst(A, o, t, 'lowpass', 200, 1, 0.01, 1.2, 0.8, 'b'); return 3; },
  groan: (A, o, t, r) => { const s = A.osc('sawtooth', 55 * r); s.frequency.linearRampToValueAtTime(48 * r, t + 2.4); const b = A.filt('bandpass', 180, 6); b.frequency.linearRampToValueAtTime(320, t + 2.2); const g = env(A, t, 0.6, 2.2, 0.35); s.connect(b); b.connect(g); g.connect(o); s.start(t); s.stop(t + 3); burst(A, o, t, 'bandpass', 600, 4, 0.5, 2, 0.1); return 3; },
  pipe_knock: (A, o, t, r) => { const n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { const tt = t + i * rand(0.12, 0.4); thump(A, o, tt, 220 * r, 150, 0.4, 0.5); tone(A, o, tt, 420 * r, 0.8, 0.12, 'triangle', 380); burst(A, o, tt, 'bandpass', 1200, 4, 0.001, 0.05, 0.4); } return 2; },
  zap: (A, o, t) => { for (let i = 0; i < 9; i++) burst(A, o, t + i * 0.03 * Math.random() * 2, 'highpass', 2500 + Math.random() * 3000, 1, 0.001, 0.02, 0.4); tone(A, o, t, 120, 0.4, 0.06, 'sawtooth'); return 0.6; },
  spark: (A, o, t) => { for (let i = 0; i < 14; i++) burst(A, o, t + Math.random() * 0.25, 'highpass', 3000 + Math.random() * 3000, 1, 0.001, 0.015, 0.35); thump(A, o, t, 90, 50, 0.1, 0.4); return 0.4; },
  creak: (A, o, t, r) => { const s = A.osc('sawtooth', 70 * r); s.frequency.linearRampToValueAtTime(120 * r, t + 0.7); s.frequency.linearRampToValueAtTime(80 * r, t + 1.4); const b = A.filt('bandpass', 700, 9); const g = env(A, t, 0.2, 1.3, 0.2); s.connect(b); b.connect(g); g.connect(o); s.start(t); s.stop(t + 1.6); return 1.7; },
  drip: (A, o, t, r) => { tone(A, o, t, 1500 * r, 0.09, 0.2, 'sine', 700); return 0.3; },
  thud: (A, o, t) => { thump(A, o, t, 70, 28, 0.5, 1); burst(A, o, t, 'lowpass', 300, 1, 0.005, 0.5, 0.8, 'b'); burst(A, o, t + 0.02, 'bandpass', 500, 1, 0.002, 0.25, 0.4); return 1; },
  bang: (A, o, t) => { thump(A, o, t, 100, 34, 0.6, 1.4); burst(A, o, t, 'bandpass', 800, 1, 0.001, 0.5, 1); tone(A, o, t, 260, 1.8, 0.2, 'triangle', 240); burst(A, o, t + 0.1, 'highpass', 2000, 1, 0.002, 0.6, 0.3); return 2; },
  siren_far: (A, o, t) => { for (let i = 0; i < 3; i++) tone(A, o, t + i * 1.3, 520, 1.2, 0.18, 'sawtooth', 820); return 4; },
  siren: (A, o, t) => { for (let i = 0; i < 4; i++) { tone(A, o, t + i * 1.2, 620, 1.1, 0.35, 'sawtooth', 980); } return 5.5; },
  klaxon: (A, o, t) => { for (let i = 0; i < 6; i++) tone(A, o, t + i * 0.6, i % 2 ? 420 : 560, 0.5, 0.35, 'square'); return 4; },
  collapse: (A, o, t) => { burst(A, o, t, 'lowpass', 400, 1, 0.05, 3.2, 1.4, 'b'); thump(A, o, t, 60, 22, 1.6, 1.8); for (let i = 0; i < 24; i++) burst(A, o, t + 0.2 + Math.random() * 2, 'bandpass', 500 + Math.random() * 2500, 2, 0.001, 0.08, 0.3 + Math.random() * 0.4); burst(A, o, t, 'bandpass', 1000, 0.6, 0.1, 2.5, 0.5); return 4; },
  gen_start: (A, o, t) => { for (let i = 0; i < 6; i++) { thump(A, o, t + i * 0.4, 70, 40, 0.3, 0.8); burst(A, o, t + i * 0.4, 'bandpass', 500, 1, 0.01, 0.2, 0.4); } const s = A.osc('sawtooth', 30); s.frequency.exponentialRampToValueAtTime(90, t + 4.5); const f = A.filt('lowpass', 300, 1); const g = env(A, t + 1.5, 3, 2.5, 0.6); s.connect(f); f.connect(g); g.connect(o); s.start(t + 1.5); s.stop(t + 6.5); burst(A, o, t + 3.5, 'bandpass', 900, 0.8, 0.5, 2.5, 0.3); return 7; },
  power_up: (A, o, t) => { tone(A, o, t, 60, 1.4, 0.5, 'sawtooth', 240); burst(A, o, t + 1, 'highpass', 2500, 1, 0.001, 0.05, 0.6); thump(A, o, t + 1, 80, 40, 0.5, 0.8); return 2; },
  lift: (A, o, t) => { burst(A, o, t, 'lowpass', 140, 1, 1, 5, 0.7, 'b'); tone(A, o, t, 52, 5.5, 0.25, 'sawtooth', 60); for (let i = 0; i < 5; i++) burst(A, o, t + 0.6 + i * 1.0, 'bandpass', 400 + Math.random() * 300, 3, 0.01, 0.3, 0.2); return 6.5; },
  ding: (A, o, t) => { tone(A, o, t, 1320, 1.2, 0.3, 'sine'); tone(A, o, t, 1980, 0.8, 0.1, 'sine'); return 1.4; },
  breaker: (A, o, t) => { thump(A, o, t, 150, 70, 0.1, 0.8); burst(A, o, t, 'bandpass', 1600, 2, 0.001, 0.06, 0.7); return 0.3; },
  static: (A, o, t) => { burst(A, o, t, 'bandpass', 2000, 0.5, 0.01, 0.5, 0.3); return 0.6; },
  thud_far: (A, o, t) => { thump(A, o, t, 60, 30, 0.7, 0.8); burst(A, o, t, 'lowpass', 250, 1, 0.01, 0.7, 0.6, 'b'); return 1.2; },
  metal_scrape: (A, o, t) => { const n = A.noise('w'); const b = A.filt('bandpass', 700, 8); b.frequency.linearRampToValueAtTime(1500, t + 1.2); const g = env(A, t, 0.3, 1.2, 0.35); n.connect(b); b.connect(g); g.connect(o); n.start(t); n.stop(t + 1.8); return 2; },
};
