// ============================================================================ wanted.js - a GTA-style wanted level for Animal Control
// Stars (paws) stay solid while any officer, van or drone can actually SEE you: each one has a cone of vision and the
// walls, buildings and hills between you block it (the cones show on the minimap, red when they're on you). Break the line
// of sight and the paws flash: Animal Control radio where you were last seen and guess where you went from how you were
// moving. A circle on the minimap is the area they're searching. Stay out of it and out of sight long enough and the whole
// level drops at once. Get seen again and the clock starts over. Someone calling in a new crime puts them back on you.
// Duck into a building where nobody saw you go in and they lose you: they search the streets and try the doors near where
// they think you went - and if they pick your door, they come in. Seen going in? They follow you inside.
// Up on a roof (or a wall, or the highway), officers back off for a clear shot and lob nets at you, two at a time.
// And they behave more like real officers: they shout commands when they spot you, radio what they see, walk the search
// area checking corners and looking around, hold a perimeter at high levels, carry torches at night, call for backup when
// one of them goes down, and when they give up they say so and leave.
'use strict';
const WT_EVADE = [0, 10, 16, 24, 32, 42];          // seconds out of sight to lose each level (faster outside the search area)
const WT_LINES = {
  spot: ['ANIMAL CONTROL! FREEZE!', 'There he is!', 'Stay right there, monkey!', 'Paws where I can see them!', 'Don\'t move!', 'Got eyes on the suspect!'],
  found: ['Visual re-acquired! He\'s near {area}!', 'Found him! Moving {d}!', 'There he is! All units, {area}!'],
  lost: ['Lost visual! Last seen near {area}.', 'He\'s out of sight! He was heading {d}.', 'Where\'d he go?! Fan out from the last position!', 'Lost him. Check everything {d} of {area}.'],
  search: ['Anything?', 'Negative, nothing here.', 'He can\'t have gone far.', 'Spread out. Check every corner.', 'Copy, sweeping the {d} side.', 'Check behind the cars.', 'Keep your eyes up. They like roofs.'],
  mutter: ['Here, monkey monkey...', 'Come out, we just want to talk!', 'I can smell bananas...', 'Clear.', 'Nothing here.', 'Where are you hiding...', 'Olly olly oxen free?', 'Check the bins.'],
  door: ['He might be inside. Checking.', 'I\'ll check this building.', 'Door\'s been opened. Going in.'],
  inside: ['He\'s in here! Coming in!', 'Got him, he\'s inside! Back me up!'],
  went: ['He went inside! Cover the door!', 'Suspect entered the building!'],
  roof: ['He\'s on the roof! Net him!', 'Get down from there!', 'Net away!', 'Firing net!', 'Rooftop! Get a clear shot!'],
  perim: ['Holding the perimeter.', 'Nobody gets past me.', 'In position.'],
  report: ['Dispatch: a caller reports the monkey near {area}.', 'Dispatch: new sighting near {area}. Units respond.', 'Dispatch: reports of a monkey causing trouble near {area}.'],
  clear: ['We lost him. All units stand down.', 'Search called off. That monkey\'s gone.', 'Negative contact. Back to base.'],
  bye: ['Ugh. Lost him.', 'Shift\'s over anyway.', 'Next time, monkey.', 'I hate this job.'],
  down: ['Officer down! Need backup!', 'Man down! Send another unit!', 'He took out one of ours!'] };
const wtPick = a => a[Math.floor(Math.random() * a.length)];

class Wanted {
  constructor(g) { this.g = g; this.state = 'none'; this.lastPos = null; this.lastVel = [0, 0, 0]; this.lastT = -99; this.lostT = 0; this.evade = 0; this.est = null; this.r = 0; this.knowInside = false;
    this.seen = false; this.wasInside = false; this.knownUntil = 0; this.checked = new Map(); this.radioT = 0; this.tmp = []; this.lastChecked = false; }
  get active() { return this.g.systems.captureLevel > 0; }
  need() { return WT_EVADE[Math.min(5, this.g.systems.captureLevel)] || 10; }
  inside() { const I = this.g.interiors; return !!(I && I.cur); }
  // where the monkey is, for anyone outside: a car, or the door of the building you're in
  pp() { const g = this.g, p = g.player, I = g.interiors; if (I && I.cur) { const d = I.cur.door; return [d.x, d.y, d.z]; } return p.vehicle ? p.vehicle.pos : p.pos; }
  vel() { const p = this.g.player; return p.vehicle ? [p.vehicle.vel[0], 0, p.vehicle.vel[1]] : [p.vel[0], 0, p.vel[2]]; }
  area(x, z) { try { return DISTRICT_NAMES[districtAt(x, z)] || 'Port Mango'; } catch (e) { return 'Port Mango'; } }
  fill(s, pos, vel) { const v = vel || this.lastVel; return s.replace('{area}', this.area(pos[0], pos[2])).replace('{d}', Math.hypot(v[0], v[2]) > 1 ? brDir(v[0], v[2]) : 'every way'); }
  radio(o, text, force) { const g = this.g; if (!force && this.radioT > g.time) return; this.radioT = g.time + 4.5; if (g.ui.say) g.ui.say('📻 ' + (o && o.name || 'Animal Control'), text, 2.4); }
  // ---------------------------------------------------------------- who can see the monkey
  eyes(o, kind) { const g = this.g, p = g.player, P = this.pp(), inside = this.inside(), oIn = o.pos[1] > INT_Y - 100;
    if (inside !== oIn || (kind !== 'off' && inside)) return false;          // walls between you
    const Q = inside ? p.pos : P, dx = Q[0] - o.pos[0], dz = Q[2] - o.pos[2], d = Math.hypot(dx, dz); const night = (g.R && g.R.light && g.R.light.nightMix) || 0;
    let range = (kind === 'drone' ? 60 : kind === 'van' ? 75 : 55) * (1 - 0.35 * night); if (p.vehicle) range *= 1.25; if (p.blend && !p.vehicle) range = Math.min(range, 4); if (p.underwater) range = Math.min(range, 3); if (inside) range = Math.min(range, 30);
    const half = kind === 'van' ? 0.9 : (o.alertT > 0 || o.wAlert > 0) ? 2.4 : 1.1; o.wRange = range; o.wHalf = half;
    if (d > range || Math.abs(Q[1] - o.pos[1]) > range) return false;
    if (d > 4.5 && kind !== 'drone') { const fy = kind === 'van' ? Math.atan2(o.fwd[0], o.fwd[2]) : o.yaw; if (Math.abs(wrapAngle(Math.atan2(dx, dz) - fy)) > half) return false; }
    o.wLosT = (o.wLosT || 0) - 1; if (o.wLosT > 0 && o.wLosD != null && Math.abs(o.wLosD - d) < 3) return o.wLos;          // one ray every few frames each
    o.wLosT = 4 + Math.floor(Math.random() * 3); const e = [o.pos[0], o.pos[1] + (kind === 'van' ? 1.9 : kind === 'drone' ? -0.4 : 1.6), o.pos[2]];
    const t = [Q[0] - e[0], Q[1] + (p.vehicle ? 1.0 : 0.7) - e[1], Q[2] - e[2]], L = Math.hypot(t[0], t[1], t[2]) || 1;
    const hit = g.W.raycast(e, [t[0] / L, t[1] / L, t[2] / L], L, this.tmp, true); o.wLos = hit >= L - 0.8; o.wLosD = d; return o.wLos; }
  sight() { const g = this.g, N = g.npcs, P = this.pp(); let by = null;
    for (const o of N.ac) { o.wSees = false; if (!o.alive || o.knock > 0 || o.flying || o.stun > 0 || o.blind > 0 || o.dist(P) > 130) continue; if (this.eyes(o, 'off')) { o.wSees = true; o.wAlert = 2.5; by = by || o; } }
    for (const d of N.drones) if (d.alive && this.eyes(d, 'drone')) by = by || d;
    for (const v of g.vehicles.list) if (v.ac && v.alive && !v.parkedAC && !v.unloaded && !v.wrecked && !v.player && !v.remote && this.eyes(v, 'van')) by = by || v;
    return by; }
  // ---------------------------------------------------------------- the level itself (called by Systems.update while you're wanted)
  start() { const g = this.g; this.state = 'seen'; this.lastPos = [...this.pp()]; this.lastVel = this.vel(); this.lastT = g.time; this.knownUntil = g.time + 2.5; this.lostT = 0; this.evade = 0; this.lastChecked = false; this.checked.clear();
    this.knowInside = this.inside(); for (const o of g.npcs.ac) o.wLeave = false; }
  tick(dt) { const g = this.g, S = g.systems, p = g.player, N = g.npcs, lvl = S.captureLevel, P = this.pp(); if (this.state === 'none') this.start();
    if (this.radioDown > 0) this.radioDown -= dt;
    const inside = this.inside(), I = g.interiors;
    if (inside && !this.wasInside) { this.knowInside = g.time - this.lastT < 1.3 || g.time < this.knownUntil; if (this.knowInside) this.radio(null, wtPick(WT_LINES.went)); }
    if (!inside && this.wasInside) this.knowInside = false; this.wasInside = inside; if (inside && I.cur.alarm) this.knowInside = true;
    const by = this.sight(); this.seen = !!by; S.seenByAC = this.seen;
    if (by || g.time < this.knownUntil) {          // seen (or a caller is still on the line describing where you are)
      if (by && this.state !== 'seen') { if (this.state === 'lost') this.radio(by.name ? by : null, this.fill(wtPick(WT_LINES.found), P, this.vel()), true); if (by.kind === 'ac') N.bubble(by, wtPick(WT_LINES.spot), 1); g.audio.play('alert', 0.5); }
      this.state = 'seen'; this.lastPos = [...P]; this.lastVel = this.vel(); if (by) this.lastT = g.time; this.lostT = 0; this.evade = 0; this.est = [...P]; this.r = 0; this.lastChecked = false;
      S.lostT = 0; S.heat = Math.min(S.heat + dt * 0.02, lvl + 0.99); N.acIntel = { t: g.time, pos: [...P], vel: [...this.lastVel], lost: false }; return; }
    if (this.state === 'seen' && g.time - this.lastT < 1.0) return;          // a lamp post between you for a moment
    if (this.state !== 'lost') { this.state = 'lost'; this.lostT = 0; this.evade = 0; this.lastChecked = false; this.radio(null, this.fill(wtPick(WT_LINES.lost), this.lastPos), true); }
    this.lostT += dt; S.lostT = this.lostT; const k = Math.min(this.lostT, 3.5) * 0.6, lp = this.lastPos, lv = this.lastVel, sp = Math.hypot(lv[0], lv[2]);
    this.est = [lp[0] + lv[0] * k, lp[1], lp[2] + lv[2] * k]; this.r = Math.min(120, 18 + 7 * lvl + this.lostT * 2.4 + (sp > 12 ? 20 : 0));
    const out = Math.hypot(P[0] - this.est[0], P[2] - this.est[2]) > this.r; let rate = out ? 1.7 : 1; if (inside && !this.knowInside) rate *= 1.4; if (p.blend) rate *= 1.4;
    const b = S.baseAt(P); if (b && b.owned) rate *= 2 + (b.upgrades.camo || 0) * 0.5;
    this.evade += dt * rate; if (Math.random() < dt * 0.06) this.radio(null, this.fill(wtPick(WT_LINES.search), this.est));
    if (this.evade >= this.need()) this.clear(); }
  report(why) { const g = this.g, P = this.pp(), j = () => (Math.random() - 0.5) * 16; if (why === 'driving') return; this.lastPos = [P[0] + j(), P[1], P[2] + j()]; this.lastVel = this.vel(); this.lostT = 0; this.evade *= 0.4; this.knownUntil = g.time + 1.5;
    this.radio(null, this.fill(wtPick(WT_LINES.report), P), true); }
  clear() { const g = this.g, S = g.systems, p = g.player; S.heat = 0; S.captureLevel = 0; S.lostT = 0; p.capture = 0; this.state = 'none'; this.est = null; this.knowInside = false; this.seen = false;
    g.ui.toast('🐾 You lost Animal Control', 3); g.audio.setMusic(0, true); this.radio(null, wtPick(WT_LINES.clear), true); for (const o of g.npcs.ac) { o.wLeave = true; o.wSaidBye = false; if (o.tool0) o.tool = o.tool0; } }
  onRoof() { const p = this.g.player; if (p.vehicle || this.inside() || p.underwater) return false; const h = p.pos[1] - terrainH(p.pos[0], p.pos[2]); return h > 2.6 && (p.onGround || p.state === 'climb' || p.state === 'swing' || h > 4); }
  // ---------------------------------------------------------------- what an officer does (true = handled here)
  officer(N, o, dt) { const g = this.g, p = g.player, S = g.systems;
    if (o.knock > 0 || o.stun > 0 || o.blind > 0 || o.lasso || o.windT > 0 || o.tackleT > 0 || o.sideT > 0) return false;
    if (o.wLeave && S.captureLevel <= 0) return this.leave(N, o, dt);
    if (S.captureLevel <= 0 || p.captured > 0 || p.lassoed) return false;
    if (o.pos[1] > INT_Y - 100) return false;          // inside with you: the indoor chase
    if (o.wAlert > 0) o.wAlert -= dt;
    if (this.state === 'lost') return this.search(N, o, dt);
    if (this.onRoof()) return this.roof(N, o, dt);
    if (o.tool0 && o.tool !== o.tool0) o.tool = o.tool0;          // net launcher away, catch pole out
    return false; }
  leave(N, o, dt) { const g = this.g, p = g.player, d = o.dist(p.pos); if (!o.wSaidBye) { o.wSaidBye = true; if (d < 40 && Math.random() < 0.5) N.bubble(o, wtPick(WT_LINES.bye), 0.6); }
    if (o.pos[1] > INT_Y - 100) { const c = g.interiors.cur; if (!c) { o.alive = false; return true; } const ex = [c.base[0], 0, c.base[2] + 1.2]; o.steer(dt, ex, 2.2); N.animHuman(o, dt, 2.2); if (o.dist(ex) < 1.5) o.alive = false; return true; }
    const away = [o.pos[0] + (o.pos[0] - p.pos[0]), 0, o.pos[2] + (o.pos[2] - p.pos[2])]; o.state = 'walk'; o.steer(dt, away, 2.2); N.animHuman(o, dt, 2.2); if (d > 48) o.alive = false; return true; }
  searchers() { return this.g.npcs.ac.filter(o => o.alive && !(o.knock > 0) && o.pos[1] < INT_Y - 100); }
  pickPoint(o) { const g = this.g, est = this.est, r = this.r, list = this.searchers(), k = list.indexOf(o), lvl = g.systems.captureLevel;
    if (!this.lastChecked && k <= 0) { this.lastChecked = true; return { p: [...this.lastPos], run: true }; }          // straight to where you were last seen
    if (lvl >= 3 && k > 0 && k % 3 === 2) { const a = (k * 2.39) % TAU; return { p: [est[0] + Math.sin(a) * r * 0.9, 0, est[2] + Math.cos(a) * r * 0.9], perim: true }; }          // hold the edge
    const I = g.interiors; if (I && Math.random() < 0.4) { const ds = I.doors.filter(d => Math.hypot(d.x - est[0], d.z - est[2]) < r && !(g.time - (this.checked.get(d.id) || -99) < 40) && Math.abs(d.y - o.pos[1]) < 6);
      if (ds.length) { const d = ds[Math.floor(Math.random() * ds.length)]; this.checked.set(d.id, g.time); return { p: [d.x + Math.sin(d.yaw) * 1.6, 0, d.z + Math.cos(d.yaw) * 1.6], door: d }; } }          // did he go in here?
    const lv = this.lastVel, moving = Math.hypot(lv[0], lv[2]) > 1.5, a = moving ? Math.atan2(lv[0], lv[2]) + (Math.random() - 0.5) * 2.2 : Math.random() * TAU, dd = Math.sqrt(Math.random()) * r;
    return { p: [est[0] + Math.sin(a) * dd, 0, est[2] + Math.cos(a) * dd] }; }
  search(N, o, dt) { const g = this.g; o.state = 'search';
    if (o.wLook > 0) { o.wLook -= dt; o.wLookT = (o.wLookT || 0) + dt; o.yaw = (o.wYaw0 ?? o.yaw) + Math.sin(o.wLookT * 1.7) * 1.25; N.animHuman(o, dt, 0);          // stop and look around
      if (o.wDoor && o.wLook <= 0.6) { const d = o.wDoor; o.wDoor = null; this.checkDoor(N, o, d); }
      if (o.wPerim && o.wLook <= 0) o.wLook = 3 + Math.random() * 3;          // the perimeter stays put
      return true; }
    if (!o.wsp || o.wspT <= 0) { const q = this.pickPoint(o); o.wsp = q.p; o.wRun = !!q.run; o.wDoor = q.door || null; o.wPerim = !!q.perim; o.wspT = 14; if (q.perim && Math.random() < 0.5) N.bubble(o, wtPick(WT_LINES.perim), 0.3); }
    o.wspT -= dt; const sp = o.wRun || o.wPerim ? 4.4 : 2.9; N.stuckCheck(o, dt, o.wsp[0], o.wsp[2]); o.steer(dt, [o.wsp[0] + (o.detour ? o.detour[0] : 0), 0, o.wsp[2] + (o.detour ? o.detour[1] : 0)], sp); N.animHuman(o, dt, sp);
    if (o.dist(o.wsp) < 2.2) { o.wsp = null; o.wLook = o.wDoor ? 2.2 : 1.6 + Math.random() * 2.2; o.wLookT = 0; o.wYaw0 = o.wDoor ? o.wDoor.yaw + Math.PI : o.yaw; if (!o.wDoor && Math.random() < 0.3) N.bubble(o, wtPick(WT_LINES.mutter), 0.3); }
    return true; }
  checkDoor(N, o, d) { const g = this.g, I = g.interiors, lvl = g.systems.captureLevel; N.bubble(o, wtPick(WT_LINES.door), 0.6);
    if (I && I.cur && I.cur.door === d && Math.random() < 0.45 + 0.1 * lvl) { this.knowInside = true; I.cur.acT = 0; this.radio(o, wtPick(WT_LINES.inside), true); g.ui.toast('🚪 Animal Control is checking this building!', 2.5); } }
  roof(N, o, dt) { const g = this.g, p = g.player, d = o.dist(p.pos), above = p.pos[1] - o.pos[1]; if (above < 2) { if (o.tool0 && o.tool !== o.tool0) o.tool = o.tool0; return false; }
    if (!o.tool0) o.tool0 = o.tool; o.tool = 'net';          // everyone has a net launcher for this
    const face = () => { o.yaw = angleLerp(o.yaw, Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]), 1 - Math.exp(-8 * dt)); };
    if (o.wAim > 0) { o.wAim -= dt; o.state = 'windup'; face(); N.animHuman(o, dt, 0); if (o.wAim <= 0) { this.lobNet(o); o.wNetCd = 3.2 + Math.random() * 2.2; } return true; }
    // you're tangled in a net up there: the nearest officer climbs up after you
    if (o.wClimbT > 0) { o.wClimbT -= dt; o.state = 'hold'; face(); N.animHuman(o, dt, 0); if (o.wClimbT <= 0) this.climbUp(N, o); return true; }
    if (p.netT > 0.6 && !(this.climbCd > g.time) && d < 30 && N.ac.filter(q => q.alive && !(q.knock > 0) && q.dist(p.pos) < d - 0.5 && q.pos[1] < p.pos[1] - 2).length === 0) { this.climbCd = g.time + 9; o.wClimbT = 1.6; N.bubble(o, 'I\'m coming up!', 1); return true; }
    if (o.wNetCd > 0) o.wNetCd -= dt;
    const want = 15 + (o.wRingD ?? (o.wRingD = Math.random() * 6));
    if ((o.wSees || this.seen) && d > 7 && d < 38 && !(o.wBlockT > 0) && (o.wSees || d > want - 4)) { face(); o.state = 'hold'; N.animHuman(o, dt, 0);          // lobbed, so a net can clear the roof edge
      if (!(o.wNetCd > 0) && N.ac.filter(q => q.wAim > 0).length < 2) { const s = this.shot(o); if (o.wSees || this.arcClear(s)) { o.wAim = 0.75; if (Math.random() < 0.5) N.bubble(o, wtPick(WT_LINES.roof), 0.7); if (Math.random() < 0.3) this.radio(o, 'He\'s up on the roof! Nets out!'); }
        else { o.wBlockT = 1.2; o.wRingD = Math.min(20, o.wRingD + 4); o.wRingA = (o.wRingA || 0) + 0.5; } } return true; }
    if (o.wBlockT > 0) o.wBlockT -= dt;
    // no clear shot: circle the building at a distance until there is one
    o.wRingA = (o.wRingA ?? Math.atan2(o.pos[0] - p.pos[0], o.pos[2] - p.pos[2])) + (o.wSees ? 0 : dt * 0.2); const t = [p.pos[0] + Math.sin(o.wRingA) * want, 0, p.pos[2] + Math.cos(o.wRingA) * want];
    o.state = 'chase'; N.stuckCheck(o, dt, t[0], t[2]); o.steer(dt, [t[0] + (o.detour ? o.detour[0] : 0), 0, t[2] + (o.detour ? o.detour[1] : 0)], 4.2); N.animHuman(o, dt, 4.2); return true; }
  climbUp(N, o) { const g = this.g, p = g.player; if (!o.alive || o.knock > 0 || !this.onRoof()) return;
    for (let i = 0; i < 12; i++) { const a = Math.atan2(o.pos[0] - p.pos[0], o.pos[2] - p.pos[2]) + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5, x = p.pos[0] + Math.sin(a) * 2.6, z = p.pos[2] + Math.cos(a) * 2.6, top = g.W.groundAt(x, z, p.pos[1] + 2, 0, []).y;
      if (Math.abs(top - p.pos[1]) < 0.7) { o.pos = [x, top, z]; o.vy = 0; o.yaw = Math.atan2(p.pos[0] - x, p.pos[2] - z); if (o.tool0) o.tool = o.tool0; o.wClimbed = true; N.bubble(o, 'Gotcha now, monkey!', 1); g.ui.toast('🪜 An officer climbed up after you!', 2.2); g.audio.play('thud', 0.5); return; } } }
  shot(o) { const p = this.g.player, from = [o.pos[0], o.pos[1] + 1.45, o.pos[2]], P = [p.pos[0], p.pos[1] + 0.6, p.pos[2]];
    const L = Math.hypot(P[0] - from[0], P[2] - from[2]), T = clamp(L / 13, 0.75, 1.8), tx = P[0] + p.vel[0] * T * 0.75, ty = P[1] + 0.3, tz = P[2] + p.vel[2] * T * 0.75;
    return { from, T, vel: [(tx - from[0]) / T, (ty - from[1]) / T + 4.9 * T, (tz - from[2]) / T] }; }
  arcClear(s) { const W = this.g.W, n = 8; let a = s.from; for (let i = 1; i <= n; i++) { const t = s.T * i / n * 0.94, b = [s.from[0] + s.vel[0] * t, s.from[1] + s.vel[1] * t - 4.9 * t * t, s.from[2] + s.vel[2] * t], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1;
      if (W.raycast(a, [d[0] / L, d[1] / L, d[2] / L], L, this.tmp, true) < L) return false; a = b; } return true; }
  lobNet(o) { const g = this.g, s = this.shot(o); g.combat.projs.push({ pos: s.from, vel: s.vel, kind: 'net', t: 0, owner: 'ac', mesh: g.W.meshes.net, scale: 0.4, grav: 9.8 }); g.audio.play('net'); }
  // ---------------------------------------------------------------- minimap: vision cones, the search area, flashing officer dots
  drawMini(x, ui, zoom) { const g = this.g; if (!this.active) return; const P = this.pp(), t = g.time, s = 2 / zoom;
    if (this.state === 'lost' && this.est) { const c = ui.mapT(this.est[0], this.est[2]), e = ui.mapT(this.est[0] + this.r, this.est[2]), R = Math.hypot(e[0] - c[0], e[1] - c[1]), blink = Math.sin(t * 5) > 0;
      x.beginPath(); x.arc(c[0], c[1], R, 0, TAU); x.fillStyle = blink ? 'rgba(255,60,60,0.16)' : 'rgba(60,130,255,0.16)'; x.fill(); x.lineWidth = 2.5 * s; x.strokeStyle = blink ? 'rgba(255,80,80,0.85)' : 'rgba(80,150,255,0.85)'; x.setLineDash([10 * s, 6 * s]); x.stroke(); x.setLineDash([]); }
    const inside = this.inside();
    for (const o of g.npcs.ac) { if (!o.alive || (o.pos[1] > INT_Y - 100) !== inside || o.dist(inside ? g.player.pos : P) > 120) continue; const c = ui.mapT(o.pos[0], o.pos[2]);
      if (!(o.knock > 0) && o.wRange) { const e = ui.mapT(o.pos[0] + Math.sin(o.yaw) * o.wRange, o.pos[2] + Math.cos(o.yaw) * o.wRange), Lm = Math.hypot(e[0] - c[0], e[1] - c[1]), am = Math.atan2(e[1] - c[1], e[0] - c[0]), h = Math.min(o.wHalf || 1.1, 1.3);
        const gr = x.createRadialGradient(c[0], c[1], 0, c[0], c[1], Lm); const col = o.wSees ? '255,50,50' : '90,160,255'; gr.addColorStop(0, `rgba(${col},0.45)`); gr.addColorStop(1, `rgba(${col},0)`);
        x.beginPath(); x.moveTo(c[0], c[1]); x.arc(c[0], c[1], Lm, am - h, am + h); x.closePath(); x.fillStyle = gr; x.fill(); }
      x.beginPath(); x.arc(c[0], c[1], 3.2 * s, 0, TAU); x.fillStyle = (Math.sin(t * 9 + o.pos[0]) > 0) ? '#ff3b3b' : '#3b8bff'; x.fill(); x.lineWidth = 1 * s; x.strokeStyle = '#000'; x.stroke(); }
    for (const v of g.vehicles.list) if (v.ac && v.alive && !v.parkedAC && !v.player && Math.hypot(v.pos[0] - P[0], v.pos[2] - P[2]) < 160) { const c = ui.mapT(v.pos[0], v.pos[2]); x.fillStyle = (Math.sin(t * 9) > 0) ? '#ff3b3b' : '#3b8bff'; x.fillRect(c[0] - 4 * s, c[1] - 4 * s, 8 * s, 8 * s); } }
  // HUD: the paws flash while they're searching, with how close you are to losing them
  hud(S) { const lvl = S.captureLevel, g = this.g, dim = this.state === 'lost' && Math.sin(g.time * 7) > 0;
    const paws = `<span style="opacity:${dim ? 0.3 : 1}">${'🐾'.repeat(lvl)}</span><span class="dim">${'🐾'.repeat(5 - lvl)}</span>`;
    if (!lvl) return { paws, tag: '' }; const unit = lvl >= 4 ? ' · CONTAINMENT UNIT' : '';
    const tag = this.state === 'lost' ? `<div class="wanted lost">SEARCHING · STAY OUT OF SIGHT${unit}<span class="wbar"><i style="width:${Math.round(Math.min(1, this.evade / this.need()) * 20) * 5}%"></i></span></div>`
      : `<div class="wanted">ANIMAL CONTROL · SPOTTED${unit}</div>`; return { paws, tag }; }
}

// ---------------------------------------------------------------- hooks
(() => { const hook = () => { if (typeof Systems === 'undefined' || typeof NPCs === 'undefined' || typeof Vehicles === 'undefined' || typeof UI === 'undefined' || typeof Game === 'undefined' || !NPCs.prototype.brainOfficer) return setTimeout(hook, 100);
    if (Systems.prototype._wanted) return; Systems.prototype._wanted = true; const W = g => g.wanted || (g.wanted = new Wanted(g));
    const su = Systems.prototype.update; Systems.prototype.update = function (dt, ...a) { W(this.g); return su.call(this, dt, ...a); };
    const rc = Systems.prototype.raiseCapture; Systems.prototype.raiseCapture = function (n, why) { const w = W(this.g), lv = this.captureLevel; rc.call(this, n, why); if (this.captureLevel > 0 && lv === 0) w.start(); else if (this.captureLevel > 0 && w.state === 'lost') w.report(why); };
    const NP = NPCs.prototype;
    const bo = NP.brainOfficer; NP.brainOfficer = function (o, dt) { const w = this.g.wanted; if (w) { try { if (w.officer(this, o, dt)) return true; } catch (e) { } } return bo.call(this, o, dt); };
    const ua = NP.updateAC; NP.updateAC = function (dt) { const w = W(this.g); ua.call(this, dt); this.g.systems.seenByAC = w.active ? w.seen : false; };
    // while they've lost you, vans and drones head for where they THINK you are, not where you are
    const believe = (g, f) => { const w = g.wanted, p = g.player; if (!w || w.state !== 'lost' || !w.est) return f(); const real = p.pos; p.pos = [w.est[0], terrainH(w.est[0], w.est[2]), w.est[2]]; try { return f(); } finally { p.pos = real; } };
    const va = Vehicles.prototype.vanAI; Vehicles.prototype.vanAI = function (v, dt) { return believe(this.g, () => va.call(this, v, dt)); };
    const dv = Vehicles.prototype.dispatchVan; Vehicles.prototype.dispatchVan = function (lvl) { return believe(this.g, () => dv.call(this, lvl)); };
    const ud = NP.updateDrone; NP.updateDrone = function (d, dt) { const g = this.g, w = g.wanted; if (!w || w.state !== 'lost' || !w.est) return ud.call(this, d, dt);
      d.wsa = (d.wsa || Math.random() * TAU) + dt * 0.35; const r = w.r * 0.55, real = g.player.pos; g.player.pos = [w.est[0] + Math.cos(d.wsa) * r, terrainH(w.est[0], w.est[2]) + 4, w.est[2] + Math.sin(d.wsa) * r]; try { return ud.call(this, d, dt); } finally { g.player.pos = real; } };
    // an officer going down gets a radio call
    const kd = NPC.prototype.knockDown; NPC.prototype.knockDown = function (secs, from) { const was = this.knock > 0; kd.call(this, secs, from); const w = this.g && this.g.wanted; if (this.kind === 'ac' && !was && w && w.active && !(w.radioDown > 0)) { w.radioDown = 12; w.radio(this, wtPick(WT_LINES.down), true); } };
    // torches at night while they hunt for you
    const cl = Game.prototype.collectLights; Game.prototype.collectLights = function () { const out = cl.call(this), L = this.R.light, night = L.nightMix || 0, w = this.wanted; if (night < 0.15 || !w || !w.active || (this.interiors && this.interiors.inside)) return out;
      const pp = this.player.pos; for (const o of this.npcs.ac) { if (!o.alive || o.knock > 0) continue; const d = o.dist(pp); if (d > 60) continue; out.push({ x: o.pos[0] + Math.sin(o.yaw) * 3, y: o.pos[1] + 0.9, z: o.pos[2] + Math.cos(o.yaw) * 3, r: 8, c: [0.8, 0.88, 1].map(v => v * 1.4 * night), d: d + 5 }); }
      out.sort((a, b) => a.d - b.d); return out.slice(0, 10); };
  }; hook(); })();
