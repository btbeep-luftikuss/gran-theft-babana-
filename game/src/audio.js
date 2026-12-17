// ============================================================================ audio.js - synthesized sound: no files
'use strict';
class Audio {
  constructor() { this.ctx = null; this.master = null; this.enabled = true; this.music = null; this.musicLevel = 0; this.vol = 0.7; this.last = {}; this.sirens = new Map(); this.engine = null; }
  init() { if (this.ctx) return; try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = this.vol; this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.startAmbience(); this.startMusic(); } catch (e) { this.enabled = false; } }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
  setVolume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
  tone(f, dur, type, vol, f2, attack) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, c.currentTime);
    if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), c.currentTime + dur); g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(vol || 0.2, c.currentTime + (attack || 0.01));
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur); o.connect(g); g.connect(this.master); o.start(); o.stop(c.currentTime + dur + 0.02); }
  burst(dur, vol, hp, lp) { const c = this.ctx; if (!c) return; const s = c.createBufferSource(); s.buffer = this.noise; const g = c.createGain(); const f = c.createBiquadFilter(); f.type = lp ? 'lowpass' : 'highpass'; f.frequency.value = hp || 800;
    g.gain.setValueAtTime(vol || 0.2, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur); s.connect(f); f.connect(g); g.connect(this.master); s.start(); s.stop(c.currentTime + dur + 0.02); }
  play(name, vol) { if (!this.ctx || !this.enabled) return; const now = performance.now(); if (this.last[name] && now - this.last[name] < 40) return; this.last[name] = now; const v = vol == null ? 1 : vol;
    switch (name) {
      case 'step': this.burst(0.06, 0.08 * v, 400, true); break;
      case 'jump': this.tone(220, 0.18, 'triangle', 0.15 * v, 520); break;
      case 'land': this.burst(0.1, 0.18 * v, 300, true); break;
      case 'dash': this.burst(0.22, 0.25 * v, 1500); this.tone(600, 0.2, 'sawtooth', 0.05 * v, 150); break;
      case 'slide': this.burst(0.35, 0.15 * v, 600, true); break;
      case 'wallrun': this.burst(0.3, 0.12 * v, 900); break;
      case 'grab': this.tone(330, 0.08, 'square', 0.08 * v, 440); break;
      case 'whoosh': this.burst(0.15, 0.18 * v, 1200); break;
      case 'hit': this.burst(0.08, 0.3 * v, 200, true); this.tone(140, 0.12, 'square', 0.18 * v, 60); break;
      case 'twang': this.tone(180, 0.25, 'sawtooth', 0.18 * v, 70); this.burst(0.05, 0.1 * v, 2000); break;
      case 'splash': this.burst(0.5, 0.3 * v, 500, true); break;
      case 'cash': this.tone(880, 0.1, 'square', 0.12 * v); setTimeout(() => this.tone(1320, 0.18, 'square', 0.12 * v), 90); break;
      case 'pickup': this.tone(660, 0.12, 'triangle', 0.15 * v, 990); break;
      case 'steal': this.tone(520, 0.08, 'square', 0.1 * v); setTimeout(() => this.tone(390, 0.12, 'square', 0.1 * v), 70); break;
      case 'alert': this.tone(900, 0.25, 'square', 0.15 * v, 700); setTimeout(() => this.tone(900, 0.25, 'square', 0.15 * v, 700), 300); break;
      case 'screech': { const f = 900 + Math.random() * 600; this.tone(f, 0.3, 'sawtooth', 0.12 * v, f * 1.6); setTimeout(() => this.tone(f * 1.3, 0.18, 'square', 0.08 * v, f * 0.7), 120); break; }
      case 'chatter': { for (let i = 0; i < 4; i++) setTimeout(() => this.tone(500 + Math.random() * 500, 0.07, 'square', 0.06 * v, 400 + Math.random() * 400), i * 90); break; }
      case 'ui': this.tone(1200, 0.05, 'square', 0.06 * v); break;
      case 'uiopen': this.tone(500, 0.08, 'triangle', 0.1 * v, 900); break;
      case 'net': this.burst(0.3, 0.25 * v, 700); this.tone(300, 0.3, 'sawtooth', 0.1 * v, 120); break;
      case 'dart': this.tone(1800, 0.1, 'sine', 0.1 * v, 600); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.25, 'triangle', 0.14 * v), i * 110)); break;
      case 'fail': this.tone(300, 0.4, 'sawtooth', 0.15 * v, 90); break;
      case 'crash': this.burst(0.4, 0.4 * v, 150, true); this.tone(90, 0.4, 'sawtooth', 0.2 * v, 30); break;
      case 'honk': this.tone(420, 0.3, 'square', 0.12 * v); this.tone(530, 0.3, 'square', 0.1 * v); break;
      case 'boom': this.burst(0.6, 0.5 * v, 120, true); this.tone(60, 0.6, 'sine', 0.4 * v, 20); break;
      case 'coin': this.tone(1500, 0.08, 'square', 0.08 * v, 2200); break;
      case 'ransom': this.tone(440, 0.15, 'square', 0.1 * v); setTimeout(() => this.tone(440, 0.15, 'square', 0.1 * v), 200); setTimeout(() => this.tone(660, 0.3, 'square', 0.1 * v), 400); break;
      case 'bark': this.tone(250, 0.1, 'sawtooth', 0.15 * v, 120); break;
      case 'coo': this.tone(400, 0.2, 'sine', 0.1 * v, 300); break;
      case 'shift': this.burst(0.05, 0.08 * v, 900); break;
      case 'alarm': for (let i = 0; i < 6; i++) setTimeout(() => this.tone(i % 2 ? 760 : 980, 0.22, 'square', 0.12 * v), i * 240); break;
      case 'drill': this.tone(110 + Math.random() * 30, 0.25, 'sawtooth', 0.09 * v, 140); this.burst(0.25, 0.08 * v, 2500); break;
      case 'click': this.tone(2400, 0.03, 'square', 0.06 * v); break;
      case 'thud': this.burst(0.12, 0.3 * v, 120, true); break;
    } }
  startAmbience() { const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; const g = c.createGain(); g.gain.value = 0.05;
    s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.amb = g; const lfo = c.createOscillator(); lfo.frequency.value = 0.08; const lg = c.createGain(); lg.gain.value = 0.03; lfo.connect(lg); lg.connect(g.gain); lfo.start(); }
  // procedural synthwave: bass arpeggio + pad + hats; intensity rises with the capture level
  startMusic() { const c = this.ctx; const bus = c.createGain(); bus.gain.value = 0.0; bus.connect(this.master); this.musicBus = bus; this.musicT = 0; this.step = 0; this.musicOn = true;
    const chords = [[0, 3, 7, 10], [5, 8, 12, 15], [-2, 2, 5, 9], [3, 7, 10, 14]]; this.chords = chords; this.root = 110;
    const tick = () => { if (!this.ctx) return; const st = this.step++; const bar = Math.floor(st / 16) % 4, beat = st % 16; const ch = chords[bar]; const lvl = this.musicLevel;
      const n = ch[beat % 4] + (beat % 8 >= 4 ? 12 : 0); const f = this.root * Math.pow(2, n / 12);
      if (beat % 2 === 0) this.tone2(bus, f, 0.22, 'sawtooth', 0.09 + lvl * 0.02, 400 + lvl * 300);
      if (beat % 4 === 0) this.tone2(bus, this.root / 2 * Math.pow(2, ch[0] / 12), 0.5, 'square', 0.06, 200);
      if (beat % 4 === 2) this.hat(bus, 0.05 + lvl * 0.03);
      if (beat === 0 || beat === 8) for (const k of ch) this.tone2(bus, this.root * 2 * Math.pow(2, k / 12), 1.6, 'triangle', 0.025, 1200, 0.3);
      if (lvl >= 2 && beat % 4 === 0) this.tone2(bus, 55, 0.25, 'sine', 0.2, 100);
      if (lvl >= 3 && beat % 8 === 6) this.tone2(bus, this.root * 4 * Math.pow(2, ch[(bar + beat) % 4] / 12), 0.2, 'square', 0.05, 2000);
      this.musicTimer = setTimeout(tick, 60000 / 128 / 4 * 2); };
    tick(); }
  tone2(bus, f, dur, type, vol, cutoff, attack) { const c = this.ctx; const o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter(); o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cutoff || 800;
    g.gain.setValueAtTime(0.0001, c.currentTime); g.gain.exponentialRampToValueAtTime(vol, c.currentTime + (attack || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur); o.connect(fl); fl.connect(g); g.connect(bus); o.start(); o.stop(c.currentTime + dur + 0.05); }
  hat(bus, vol) { const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 6000; const g = c.createGain(); g.gain.setValueAtTime(vol, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.05); s.connect(f); f.connect(g); g.connect(bus); s.start(); s.stop(c.currentTime + 0.08); }
  setMusic(level, on) { this.musicLevel = level; if (this.musicBus) this.musicBus.gain.setTargetAtTime(on ? 0.35 + level * 0.1 : 0, this.ctx.currentTime, 0.5); }
  // continuous sources
  siren(id, on, pos, listener) { const c = this.ctx; if (!c) return; let s = this.sirens.get(id);
    if (on && !s) { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; g.gain.value = 0; o.connect(g); g.connect(this.master); o.start(); s = { o, g, t: 0 }; this.sirens.set(id, s); }
    if (!on && s) { s.o.stop(); this.sirens.delete(id); return; }
    if (s) { s.t += 0.016; const d = pos && listener ? V3.dist(pos, listener) : 10; s.o.frequency.setValueAtTime(Math.sin(s.t * 6) > 0 ? 640 : 480, c.currentTime); s.g.gain.setTargetAtTime(0.06 / (1 + d * 0.08), c.currentTime, 0.05); } }
  // engine: two detuned saws an octave apart through a filter that opens with revs and throttle; heavier = lower
  engineSound(on, rpm, load, mass) { const c = this.ctx; if (!c) return;
    if (on && !this.engine) { const g = c.createGain(), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 2.5; g.gain.value = 0; f.connect(g); g.connect(this.master);
      const o1 = c.createOscillator(), o2 = c.createOscillator(), o3 = c.createOscillator(), g3 = c.createGain(); o1.type = 'sawtooth'; o2.type = 'sawtooth'; o3.type = 'square'; o2.detune.value = 9; g3.gain.value = 0.35;
      o1.connect(f); o2.connect(f); o3.connect(g3); g3.connect(f); o1.start(); o2.start(); o3.start(); this.engine = { o1, o2, o3, g, f }; }
    if (!on && this.engine) { this.engine.g.gain.setTargetAtTime(0, c.currentTime, 0.2); const e = this.engine; setTimeout(() => { e.o1.stop(); e.o2.stop(); e.o3.stop(); }, 500); this.engine = null; }
    if (this.engine) { const e = this.engine, t = c.currentTime, base = (mass > 2200 ? 26 : mass < 500 ? 70 : 38) * (1 + rpm * 3.2), l = load || 0;
      e.o1.frequency.setTargetAtTime(base, t, 0.04); e.o2.frequency.setTargetAtTime(base * 0.5, t, 0.04); e.o3.frequency.setTargetAtTime(base * 0.25, t, 0.04);
      e.f.frequency.setTargetAtTime(260 + rpm * 1300 + l * 700, t, 0.05); e.g.gain.setTargetAtTime(0.045 + rpm * 0.045 + l * 0.035, t, 0.08); } }
  // tyre squeal: band-passed noise, level 0..1
  skid(level) { const c = this.ctx; if (!c) return; if (!this.sk) { if (level <= 0) return; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 6; const g = c.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(this.master); s.start(); this.sk = { s, f, g }; }
    this.sk.g.gain.setTargetAtTime(level * 0.16, c.currentTime, 0.05); this.sk.f.frequency.setTargetAtTime(1200 + level * 700 + Math.random() * 120, c.currentTime, 0.05); }
}
