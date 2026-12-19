// ============================================================================ soundscape.js - a world that sounds like a place
// Everything is still synthesised in the browser (no sound files), but now in layers that follow where you are, the time,
// the weather and what you're doing:
//  · the city: a traffic rumble and tyre hiss that rise with the cars around you, a murmur where people crowd, distant
//    horns by day; cars that pass you have their own engine, panned and pitch-shifted as they go by
//  · nature: birdsong by day, crickets and frogs at night, gulls and surf on the shore, insects and howler monkeys in the
//    jungle, wind that gets up on high ground, out at sea and whenever you move fast (falling, gliding, flying, driving)
//  · rain that you hear on the street, muffled once you're indoors; rooms with an echo; everything muffled under water
//  · footsteps that sound like what you walk on: grass, sand, pavement, wood, metal, water
//  · new music: a scheduler that keeps time on the audio clock (the old one drifted), calm and sparse while you explore by
//    day, moodier at night, driving drums and bass when Animal Control is after you (louder with each paw), and it steps
//    aside when the car radio is on
//  · a limiter on the whole mix, so a big crash doesn't clip
'use strict';
class Soundscape {
  constructor(A) { this.A = A; const c = this.c = A.ctx; this.t = 0; this.layers = {}; this.voices = []; this.ev = { bird: 0, cricket: 0, frog: 0, gull: 0, horn: 0, howl: 0, bubble: 0, bark: 0 }; this.mood = 'day'; this.lvl = 0; this.indoor = 0; this.wet = 0;
    // a limiter between the mix and the speakers
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    try { A.master.disconnect(); } catch (e) { } A.master.connect(comp); comp.connect(c.destination); this.comp = comp;
    // reverb: a generated impulse, fed by a send bus (rooms turn it up)
    this.rev = c.createConvolver(); this.rev.buffer = this.impulse(2.2, 2.6); this.revIn = c.createGain(); this.revIn.gain.value = 0.08; this.revIn.connect(this.rev); this.rev.connect(A.master);
    // the outside world goes through one low-pass, which closes indoors and under water
    this.outLP = c.createBiquadFilter(); this.outLP.type = 'lowpass'; this.outLP.frequency.value = 18000; this.outLP.Q.value = 0.5; this.outBus = c.createGain(); this.outBus.gain.value = 1.6 * (A.ambVol ?? 1); this.outBus.connect(this.outLP); this.outLP.connect(A.master); this.outLP.connect(this.revIn);
    this.fx = c.createGain(); this.fx.connect(A.master); this.fx.connect(this.revIn);
    this.white = A.noise; this.pink = this.noiseBuf('pink'); this.brown = this.noiseBuf('brown');
    const L = this.layers;
    L.city = this.loop(this.brown, [['lowpass', 210, 0.7]]); L.hiss = this.loop(this.pink, [['bandpass', 2400, 0.6]]); L.crowd = this.loop(this.pink, [['bandpass', 650, 1.4]]);
    L.wind = this.loop(this.pink, [['bandpass', 520, 0.9]]); L.waves = this.loop(this.brown, [['lowpass', 520, 0.6]]); L.surf = this.loop(this.white, [['bandpass', 1300, 0.5]]);
    L.rain = this.loop(this.white, [['highpass', 1100, 0.5], ['lowpass', 8500, 0.5]]); L.insects = this.loop(this.white, [['bandpass', 5600, 9]]); L.room = this.loop(this.brown, [['lowpass', 140, 0.7]], this.fx);
    this.trem = 0; this.swell = Math.random() * 10;
    this.timer = setInterval(() => { try { this.update(0.1); } catch (e) { } }, 100); }
  noiseBuf(kind) { const c = this.c, n = c.sampleRate * 4, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18; } } return b; }
  impulse(secs, decay) { const c = this.c, n = Math.floor(c.sampleRate * secs), b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay) * (i < 90 ? i / 90 : 1); } return b; }
  loop(buf, filters, out) { const c = this.c, s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = Math.random(); let node = s; const fl = [];
    for (const [type, f, q] of filters) { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; node.connect(b); node = b; fl.push(b); }
    const g = c.createGain(); g.gain.value = 0; node.connect(g); g.connect(out || this.outBus); s.start(0, Math.random() * 3); return { s, fl, g, v: 0 }; }
  set(name, v, tc) { const l = this.layers[name]; if (!l) return; v = Math.max(0, v); if (Math.abs(v - l.v) < 0.0005) return; l.v = v; l.g.gain.setTargetAtTime(v, this.c.currentTime, tc || 0.4); }
  // ---------------------------------------------------------------- where are we, what's around
  sense(g) { const p = g.player, pos = p.vehicle ? p.vehicle.pos : p.pos, x = pos[0], z = pos[2], W = g.W, Lt = g.R && g.R.light || {}, s = {};
    s.night = clamp(Lt.nightMix || 0, 0, 1); s.day = clamp(1 - s.night * 1.25, 0, 1); s.indoor = !!(g.interiors && g.interiors.inside); s.under = !!p.underwater;
    const city = Math.abs(x) < 560 && Math.abs(z) < 560, d = city ? districtAt(x, z) : null, reg = city ? null : (typeof regionAt === 'function' ? regionAt(x, z) : 'wilds');
    s.city = city ? (d === 'neon' || d === 'midtown' || d === 'docks' ? 1 : d === 'beach' || d === 'coast' ? 0.55 : 0.45) : (/heights|grove|resort|bay/.test(reg) ? 0.3 : 0);
    s.nature = city ? (typeof inPark === 'function' && inPark(x, z) ? 0.8 : d === 'estates' ? 0.55 : d === 'mangroves' ? 0.9 : d === 'beach' || d === 'coast' ? 0.35 : 0.12) : 1; s.jungle = reg === 'jungle' ? 1 : 0;
    let wet = 0; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, r = k % 2 ? 22 : 48, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (terrainH(qx, qz) < W.waterLevelAt(qx, qz) - 0.25) wet++; } s.coast = wet / 12;
    let cars = 0, near = []; for (const v of g.vehicles.list) { if (!v.alive || v.player || v === p.vehicle) continue; const sp = Math.abs(v.speed || 0); if (sp < 1.5) continue; const dd = Math.hypot(v.pos[0] - x, v.pos[2] - z); if (dd < 90) cars += (1 - dd / 90) * Math.min(1, sp / 10); if (dd < 48) near.push([dd, v]); }
    s.cars = cars; s.near = near.sort((a, b) => a[0] - b[0]).slice(0, 4).map(q => q[1]);
    let peds = 0; for (const n of g.npcs.peds) if (n.alive && Math.hypot(n.pos[0] - x, n.pos[2] - z) < 30) peds++; s.peds = peds;
    const sp = p.vehicle ? Math.hypot(p.vehicle.vel ? p.vehicle.vel[0] : 0, p.vehicle.vel ? p.vehicle.vel[1] : 0) || Math.abs(p.vehicle.speed || 0) : Math.hypot(p.vel[0], p.vel[1], p.vel[2]); s.speed = sp;
    s.alt = pos[1] - Math.max(terrainH(x, z), W.waterLevelAt(x, z)); s.high = clamp((pos[1] - 30) / 90, 0, 1); s.fly = !!(p.vehicle && p.vehicle.spec && p.vehicle.spec.fly && p.vehicle.air);
    const F = g.features; s.rain = F && F.weather ? clamp(F.weather.w || 0, 0, 1) * (F.weather.kind === 'cloudy' ? 0 : 1) : 0; s.radio = !!(p.vehicle && F && F.radio);
    s.lvl = g.systems ? g.systems.captureLevel : 0; s.pos = pos; return s; }
  // ---------------------------------------------------------------- 10 times a second: set the layers, fire the little events
  update(dt) { const g = window.game, A = this.A; if (!g || !g.started || !A.enabled || !this.c || this.c.state !== 'running') { if (g && !g.started) this.quiet(); return; }
    if (g.paused || g.mode === 'map') { this.quiet(0.6); return; }
    const s = this.sense(g); this.s = s; this.t += dt; const tc = this.c.currentTime;
    // muffling and echo
    const shut = s.under ? 380 : s.indoor ? 900 : 18000; this.outLP.frequency.setTargetAtTime(shut, tc, 0.15); this.revIn.gain.setTargetAtTime(s.indoor ? 0.32 : s.under ? 0.25 : 0.06, tc, 0.3);
    const out = s.indoor ? 0.55 : 1;
    // the city
    this.set('city', (0.012 + s.city * 0.03 + Math.min(1.5, s.cars) * 0.03) * out * (1 - s.night * 0.3));
    this.set('hiss', Math.min(1.5, s.cars) * 0.012 * (1 + s.rain) * out);
    this.trem = (this.trem + dt * 7) % TAU; this.set('crowd', Math.min(1, s.peds / 10) * 0.035 * (0.7 + 0.3 * Math.sin(this.trem * 1.7) * Math.sin(this.trem * 0.6)) * out, 0.15);
    if (this.layers.crowd.fl[0]) this.layers.crowd.fl[0].frequency.setTargetAtTime(560 + Math.random() * 260, tc, 0.08);
    // wind: height, open country and sea, speed
    const gust = 0.6 + 0.4 * Math.sin(this.t * 0.37) * Math.sin(this.t * 0.11 + 1), speedW = clamp((s.speed - 9) / 35, 0, 1) * (g.player.vehicle && !s.fly ? 0.45 : 1);
    this.set('wind', ((s.high * 0.05 + (1 - s.city) * 0.012 + s.coast * 0.012) * gust + speedW * 0.11) * (s.indoor ? 0.15 : 1), 0.3);
    this.layers.wind.fl[0].frequency.setTargetAtTime(380 + speedW * 900 + gust * 160, tc, 0.4);
    // the sea: a slow swell and surf on the peaks
    this.swell += dt * (0.12 + Math.random() * 0.02); const sw = Math.pow(0.5 + 0.5 * Math.sin(this.swell * TAU / 1.0), 2);
    this.set('waves', s.coast * (0.04 + 0.05 * sw) * out, 0.6); this.set('surf', s.coast * Math.max(0, sw - 0.55) * 0.09 * out, 0.25);
    // rain, insects, a room's hum
    this.set('rain', s.rain * (s.indoor ? 0.05 : 0.09)); this.set('insects', (s.jungle * (0.008 + s.night * 0.01) + s.nature * s.night * 0.004) * out * (1 - s.rain * 0.7), 0.8);
    this.layers.insects.g.gain.setTargetAtTime(this.layers.insects.v * (0.6 + 0.4 * Math.sin(this.t * 23)), tc, 0.02);
    this.set('room', s.indoor ? 0.02 : 0);
    // little events
    const r = Math.random, ev = this.ev, quietWx = 1 - s.rain * 0.8;
    if ((ev.bird -= dt) <= 0) { ev.bird = 0.6 + r() * 2.2 / Math.max(0.15, s.nature); if (s.day > 0.3 && s.nature > 0.25 && !s.indoor && r() < s.nature * quietWx) this.bird(s.jungle); }
    if ((ev.cricket -= dt) <= 0) { ev.cricket = 0.35 + r() * 0.5; if (s.night > 0.5 && s.nature > 0.3 && !s.indoor && s.rain < 0.6) this.cricket(s.nature); }
    if ((ev.frog -= dt) <= 0) { ev.frog = 1 + r() * 3; if (s.night > 0.4 && s.coast > 0.05 && s.nature > 0.4 && !s.indoor) this.frog(); }
    if ((ev.gull -= dt) <= 0) { ev.gull = 3 + r() * 8; if (s.day > 0.4 && s.coast > 0.25 && !s.indoor && s.rain < 0.5) this.gull(); }
    if ((ev.horn -= dt) <= 0) { ev.horn = 4 + r() * 12; if (s.city > 0.4 && s.cars > 0.3 && !s.indoor && r() < 0.6) this.horn(); }
    if ((ev.howl -= dt) <= 0) { ev.howl = 12 + r() * 25; if (s.jungle && !s.indoor) this.howl(); }
    if ((ev.bark -= dt) <= 0) { ev.bark = 10 + r() * 30; if (s.city > 0.3 && s.city < 0.6 && s.nature > 0.4 && !s.indoor) A.play('bark', 0.25); }
    if ((ev.bubble -= dt) <= 0) { ev.bubble = 0.3 + r() * 1.2; if (s.under) this.bubble(); }
    this.traffic(g, s); this.music(g, s); }
  quiet(k) { for (const n in this.layers) this.set(n, (this.layers[n].v || 0) * (k || 0), 0.3); for (const v of this.voices) v.g.gain.setTargetAtTime(0, this.c.currentTime, 0.2); }
  // ---------------------------------------------------------------- spot sounds
  pan(x, z) { const g = window.game, f = g && g.cam ? g.cam.forward() : [0, 0, -1], P = this.s ? this.s.pos : [0, 0, 0], dx = x - P[0], dz = z - P[2], l = Math.hypot(dx, dz) || 1, rx = -f[2], rz = f[0], rl = Math.hypot(rx, rz) || 1; return clamp((dx * rx + dz * rz) / (l * rl), -1, 1); }
  voice(at, panV, vol, build, out) { const c = this.c, t = at || c.currentTime, g = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null; g.gain.value = vol; if (pn) { pn.pan.value = clamp(panV || 0, -1, 1); g.connect(pn); pn.connect(out || this.outBus); } else g.connect(out || this.outBus); build(t, g); return g; }
  osc(t, dest, type, f0, f1, dur, vol, att) { const c = this.c, o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + (att || 0.008)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(e); e.connect(dest); o.start(t); o.stop(t + dur + 0.03); return o; }
  nz(t, dest, buf, type, f, q, dur, vol, att) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = buf; b.type = type; b.frequency.value = f; b.Q.value = q; e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + (att || 0.004)); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(dest); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03); }
  bird(jungle) { const r = Math.random, base = jungle ? 1400 + r() * 1800 : 2400 + r() * 2600, n = 2 + Math.floor(r() * 5), vol = 0.012 + r() * 0.02;
    this.voice(0, r() * 2 - 1, 1, (t, g) => { for (let i = 0; i < n; i++) { const f = base * (0.85 + r() * 0.35), up = r() < 0.5; this.osc(t + i * (0.09 + r() * 0.06), g, 'sine', up ? f * 0.8 : f * 1.15, up ? f * 1.2 : f * 0.75, 0.05 + r() * 0.07, vol); } }); }
  cricket(k) { const r = Math.random, f = 4300 + r() * 700, vol = 0.006 + 0.006 * k; this.voice(0, r() * 2 - 1, 1, (t, g) => { for (let i = 0; i < 3; i++) this.osc(t + i * 0.045, g, 'sine', f, f, 0.03, vol, 0.004); }); }
  frog() { const r = Math.random, f = 180 + r() * 120; this.voice(0, r() * 2 - 1, 1, (t, g) => { const lp = this.c.createBiquadFilter(); lp.type = 'bandpass'; lp.frequency.value = f * 2.5; lp.Q.value = 2; lp.connect(g); this.osc(t, lp, 'square', f, f * 0.8, 0.09, 0.05); this.osc(t + 0.14, lp, 'square', f * 1.05, f * 0.8, 0.11, 0.05); }); }
  gull() { const r = Math.random, f = 1100 + r() * 400, n = 2 + Math.floor(r() * 3); this.voice(0, r() * 2 - 1, 1, (t, g) => { const bp = this.c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 3; bp.connect(g); for (let i = 0; i < n; i++) this.osc(t + i * 0.22, bp, 'sawtooth', f * 1.1, f * 0.65, 0.18, 0.03); }); }
  horn() { const r = Math.random, f = 330 + r() * 180, far = 0.01 + r() * 0.025; this.voice(0, r() * 2 - 1, 1, (t, g) => { const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(g); const L = r() < 0.5 ? 0.18 : 0.45; this.osc(t, lp, 'square', f, f, L, far); this.osc(t, lp, 'square', f * 1.26, f * 1.26, L, far * 0.8); if (r() < 0.4) { this.osc(t + L + 0.12, lp, 'square', f, f, 0.15, far); } }); }
  howl() { const r = Math.random, n = 3 + Math.floor(r() * 4); this.voice(0, r() * 2 - 1, 1, (t, g) => { const lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g); for (let i = 0; i < n; i++) this.osc(t + i * 0.42, lp, 'sawtooth', 140 + r() * 40, 260 + r() * 60, 0.38, 0.03, 0.12); }); }
  bubble() { const r = Math.random, f = 380 + r() * 300; this.voice(0, r() * 2 - 1, 1, (t, g) => this.osc(t, g, 'sine', f, f * 2.2, 0.07, 0.03), this.fx); }
  // footsteps: what's underfoot
  surface(g) { const p = g.player, x = p.pos[0], z = p.pos[2], W = g.W; if (p.state === 'swim' || p.underwater || terrainH(x, z) < W.waterLevelAt(x, z) - 0.05 && Math.abs(p.pos[1] - W.waterLevelAt(x, z)) < 0.6) return 'water';
    const col = p.groundCol; if (col) { const o = col.owner, id = (o && (o.asset || o.aid || o.kind)) || col.kind || ''; if (/board|pier|dock|deck|tree|hut|stilt|cabin|shack|jetty|wood|raft|crate/.test(id)) return 'wood'; if (/car|bus|van|truck|veh|boat|ship|crane|container|metal|tank/.test(id) || col.vehicle) return 'metal'; return 'hard'; }
    const w = splatAt(x, z, p.pos[1]); const i = w.indexOf(Math.max(...w)); return ['grass', 'sand', 'hard', 'grass'][i] || 'hard'; }
  step(vol, land) { const g = window.game; if (!g || !this.c) return; const v = clamp(vol == null ? 1 : vol, 0, 2), r = Math.random, kind = this.surface(g), t = this.c.currentTime, k = land ? 2.2 : 1, out = this.fx;
    const go = (f) => this.voice(t, (r() - 0.5) * 0.2, 1, f, out);
    if (kind === 'grass') go((t, gg) => { this.nz(t, gg, this.pink, 'bandpass', 900 + r() * 300, 0.8, 0.08 * k, 0.07 * v * k); this.nz(t + 0.01, gg, this.white, 'highpass', 3800, 0.7, 0.06, 0.012 * v * k); });
    else if (kind === 'sand') go((t, gg) => this.nz(t, gg, this.white, 'bandpass', 2000 + r() * 600, 1.2, 0.09 * k, 0.04 * v * k));
    else if (kind === 'wood') go((t, gg) => { this.osc(t, gg, 'sine', 150 + r() * 30, 85, 0.09 * k, 0.08 * v * k); this.nz(t, gg, this.pink, 'bandpass', 700, 1.5, 0.04, 0.05 * v * k); });
    else if (kind === 'metal') go((t, gg) => { this.osc(t, gg, 'triangle', 620 + r() * 80, 600, 0.12, 0.025 * v * k); this.osc(t, gg, 'triangle', 935 + r() * 60, 900, 0.09, 0.015 * v * k); this.nz(t, gg, this.white, 'highpass', 2500, 0.7, 0.03, 0.03 * v * k); });
    else if (kind === 'water') go((t, gg) => { this.nz(t, gg, this.white, 'bandpass', 1300 + r() * 500, 0.9, 0.16 * k, 0.07 * v * k, 0.01); this.nz(t + 0.03, gg, this.brown, 'lowpass', 500, 0.7, 0.2, 0.08 * v * k); });
    else go((t, gg) => { this.nz(t, gg, this.white, 'bandpass', 1700 + r() * 500, 1.1, 0.035 * k, 0.05 * v * k); this.osc(t, gg, 'sine', 95, 60, 0.05 * k, 0.05 * v * k); }); }
  // ---------------------------------------------------------------- cars going past: up to four engines, panned, with a doppler slide
  traffic(g, s) { const c = this.c, t = c.currentTime; while (this.voices.length < 4) { const o = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), gg = c.createGain(), pn = c.createStereoPanner ? c.createStereoPanner() : null; o.type = 'sawtooth'; o2.type = 'square'; o2.detune.value = -1200; lp.type = 'lowpass'; lp.frequency.value = 300; gg.gain.value = 0;
      o.connect(lp); o2.connect(lp); lp.connect(gg); if (pn) { gg.connect(pn); pn.connect(this.outBus); } else gg.connect(this.outBus); o.start(); o2.start(); this.voices.push({ o, o2, lp, g: gg, pn, v: null }); }
    const P = s.pos; for (let i = 0; i < 4; i++) { const V = this.voices[i], v = s.near[i]; if (!v || s.indoor) { V.g.gain.setTargetAtTime(0, t, 0.25); V.v = null; continue; }
      const dx = v.pos[0] - P[0], dz = v.pos[2] - P[2], d = Math.hypot(dx, dz) || 1, f = v.fwd || [0, 0, 1], sp = v.speed || 0, radial = -(f[0] * dx + f[2] * dz) / d * sp, dop = clamp(343 / (343 - radial * 3), 0.7, 1.4);
      const heavy = v.spec && (v.spec.mass || 0) > 2200, base = (heavy ? 30 : 44) * (1 + Math.min(1, Math.abs(sp) / 22) * 2.2) * dop;
      if (V.v !== v) { V.o.frequency.setValueAtTime(base, t); V.v = v; } else V.o.frequency.setTargetAtTime(base, t, 0.08); V.o2.frequency.setTargetAtTime(base, t, 0.08); V.lp.frequency.setTargetAtTime(240 + Math.abs(sp) * 28, t, 0.1);
      V.g.gain.setTargetAtTime(0.045 * Math.pow(1 - d / 48, 2) * (0.35 + Math.min(1, Math.abs(sp) / 20)) * (v.spec && v.spec.fly ? 0 : 1), t, 0.12); if (V.pn) V.pn.pan.setTargetAtTime(this.pan(v.pos[0], v.pos[2]), t, 0.1); } }
  // ---------------------------------------------------------------- music
  music(g, s) { const A = this.A; const chase = s.lvl > 0, mood = chase ? 'chase' : s.night > 0.55 ? 'night' : 'day'; this.lvl = s.lvl;
    if (mood !== this.mood) { this.nextMood = mood; } let want = chase ? 0.32 + s.lvl * 0.05 : 0.15; if (s.radio) want = 0; if (s.indoor && !chase) want *= 0.6; if (s.under) want *= 0.5; if (A.musicWant === false) want = 0;
    if (A.musicBus) A.musicBus.gain.setTargetAtTime(want * (A.musicVol ?? 1), this.c.currentTime, 0.8); }
}

// The composer: a small step sequencer that schedules notes a little ahead on the audio clock.
const SCAPE_SONGS = {
  day: { bpm: 92, root: 130.81, prog: [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17]], scale: [0, 2, 4, 7, 9], drums: 'soft', pad: 0.03, arp: 0.022, lead: 0.02, bass: 0.07 },
  night: { bpm: 84, root: 110, prog: [[0, 3, 7, 10], [-4, 0, 3, 7], [-7, -3, 0, 3], [-5, -1, 2, 5]], scale: [0, 3, 5, 7, 10], drums: 'brush', pad: 0.035, arp: 0.018, lead: 0.016, bass: 0.07 },
  chase: { bpm: 122, root: 82.41, prog: [[0, 3, 7, 10], [-4, 0, 3, 8], [-2, 2, 5, 9], [-1, 3, 6, 10]], scale: [0, 3, 5, 7, 10], drums: 'drive', pad: 0.022, arp: 0.03, lead: 0.022, bass: 0.11 } };
function scapeCompose(A) { const c = A.ctx, bus = c.createGain(); bus.gain.value = 0; bus.connect(A.master); A.musicBus = bus; A.musicOn = true; const S = A.scape;
  let song = SCAPE_SONGS.day, next = c.currentTime + 0.1, step = 0, motif = null;
  const hz = n => song.root * Math.pow(2, n / 12), r = Math.random;
  const note = (t, f, dur, type, vol, cut, att, rel) => { const o = c.createOscillator(), e = c.createGain(), lp = c.createBiquadFilter(); o.type = type; o.frequency.setValueAtTime(f, t); lp.type = 'lowpass'; lp.frequency.value = cut || 1200;
    e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(vol, t + (att || 0.01)); e.gain.setValueAtTime(vol, t + Math.max(att || 0.01, dur - (rel || 0.05))); e.gain.exponentialRampToValueAtTime(0.0001, t + dur + (rel || 0.05)); o.connect(lp); lp.connect(e); e.connect(bus); o.start(t); o.stop(t + dur + (rel || 0.05) + 0.05); };
  const kick = (t, v) => { const o = c.createOscillator(), e = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(e); e.connect(bus); o.start(t); o.stop(t + 0.3); };
  const noiseHit = (t, f, q, type, dur, v) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain(); s.buffer = A.noise; b.type = type; b.frequency.value = f; b.Q.value = q; e.gain.setValueAtTime(v, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(bus); s.start(t, r() * 1.5); s.stop(t + dur + 0.02); };
  const tick = () => { if (!A.ctx) return; const now = c.currentTime;
    while (next < now + 0.25) { const st = step++, bar = Math.floor(st / 16) % 4, beat = st % 16, t = next; const lvl = S ? S.lvl : 0;
      if (st % 64 === 0 || (st % 16 === 0 && S && (S.nextMood === 'chase' || S.mood === 'chase'))) { if (S && S.nextMood) { song = SCAPE_SONGS[S.nextMood]; S.mood = S.nextMood; S.nextMood = null; } motif = Array.from({ length: 8 }, () => r() < 0.55 ? song.scale[Math.floor(r() * song.scale.length)] + (r() < 0.3 ? 12 : 0) : null); }
      const ch = song.prog[bar], sp = 60 / song.bpm / 4; const dense = song.drums === 'drive' ? 1 : 0.6;
      if (beat === 0) for (const k of ch) note(t, hz(k + 12) * (1 + (r() - 0.5) * 0.004), sp * 15, 'triangle', song.pad * (0.7 + r() * 0.3), 1400, sp * 4, sp * 4);          // pad
      if (beat % 4 === 0 || (song.drums === 'drive' && beat % 2 === 0)) note(t, hz(ch[0] - 12), sp * (song.drums === 'drive' ? 1.6 : 3.2), 'sine', song.bass * (beat % 8 === 0 ? 1 : 0.8), 400);          // bass
      if (song.drums === 'drive' && beat % 2 === 1) note(t, hz(ch[0]), sp * 0.8, 'square', song.bass * 0.18, 700);
      if (beat % 2 === 0 && r() < dense + 0.3) note(t, hz(ch[(beat / 2) % 4] + 12 + (beat >= 8 ? 12 : 0)), sp * 1.4, 'triangle', song.arp, 2600, 0.005, 0.12);          // arpeggio
      if (beat % 2 === 0 && motif && motif[beat / 2] != null && bar % 2 === 1) note(t, hz(motif[beat / 2] + 24), sp * 2.6, 'sine', song.lead, 3200, 0.02, 0.2);          // a little tune, every other bar
      if (song.drums === 'soft') { if (beat % 8 === 0) kick(t, 0.12); if (beat % 4 === 2) noiseHit(t, 9000, 0.8, 'highpass', 0.04, 0.02); if (beat % 2 === 1 && r() < 0.5) noiseHit(t, 5000, 1, 'bandpass', 0.05, 0.012); }
      else if (song.drums === 'brush') { if (beat === 0 || beat === 10) kick(t, 0.1); if (beat % 4 === 2) noiseHit(t, 3000, 0.6, 'bandpass', 0.18, 0.018); }
      else { if (beat % 4 === 0) kick(t, 0.22 + lvl * 0.02); if (beat % 8 === 4) { noiseHit(t, 1800, 0.9, 'bandpass', 0.14, 0.09); note(t, 190, 0.06, 'triangle', 0.05, 900); } noiseHit(t, 8000, 0.8, 'highpass', beat % 2 ? 0.03 : 0.05, 0.02 + lvl * 0.004); if (lvl >= 3 && beat % 16 === 14) noiseHit(t, 1200, 0.7, 'bandpass', 0.3, 0.06); }
      next += sp; }
    A.musicTimer = setTimeout(tick, 50); };
  tick(); }

(() => { if (typeof Audio === 'undefined' || !Audio.prototype || !Audio.prototype.startMusic) return;
  const AP = Audio.prototype;
  AP.startMusic = function () { try { this.scape = this.scape || new Soundscape(this); } catch (e) { this.scape = null; } try { scapeCompose(this); } catch (e) { } };
  AP.setMusic = function (level, on) { this.musicLevel = level; this.musicWant = on !== false; };          // the soundscape decides the volume from the game's state
  const ini = AP.init; AP.init = function () { ini.call(this); try { if (this.ctx && !this.scape) this.scape = new Soundscape(this); if (this.amb) this.amb.gain.value = 0; } catch (e) { } };
  const st = AP.startAmbience; AP.startAmbience = function () { st.call(this); if (this.amb) { this.amb.gain.cancelScheduledValues(0); this.amb.gain.value = 0; this.amb.disconnect(); } };          // the old single noise bed: replaced
  const pl = AP.play; AP.play = function (name, vol) { if ((name === 'step' || name === 'land') && this.scape && this.ctx && this.enabled) { const now = performance.now(); if (this.last[name] && now - this.last[name] < 40) return; this.last[name] = now; try { this.scape.step(vol, name === 'land'); } catch (e) { } return; } return pl.call(this, name, vol); };
})();
