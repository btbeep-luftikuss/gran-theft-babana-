// ============================================================================ brains.js - smarter people and Animal Control
// People see (a cone in front of them, blocked by walls) and hear (sprints, crashes, bangs). They REMEMBER the monkey after
// it robs them, bumps them, or they see it commit a crime, and they keep remembering - even after they've walked off and
// come back as the same person later - until something knocks them out. When they spot you again they act on their
// personality: the brave ones come at you swinging a handbag, the snitches phone it in, the scared ones run and warn
// everyone around them. People who remember you guard their pockets. Everyone flees smarter (away from walls and traffic)
// and dives out of the way of cars earlier.
// Animal Control officers work as a team: a chaser, a flanker and an interceptor who runs to where you're going; they
// radio your last known position and search there when they lose you, tackle you when you run, sidestep when you aim
// at them, and sometimes block a slap and shove back.
'use strict';
const BR_LINES = {
  recog: ['YOU! I remember you!', 'That\'s the monkey that robbed me!', 'Oh no. Not you again.', 'It\'s HIM! The banana guy!', 'I never forget a face. Or a tail.'],
  brave: ['Give it BACK!', 'Come here, you little thief!', 'Not this time, monkey!', 'I took a self-defence class!'],
  snitch: ['Yeah, it\'s the same monkey. Send everyone.', 'Animal Control? He\'s back. Corner of here and there.', 'I\'m filming you AND calling it in.'],
  scared: ['IT\'S HIM AGAIN!', 'Run, everybody! It\'s the monkey!', 'Not again not again not again!'],
  warn: ['Watch your pockets, that monkey\'s a thief!', 'Careful! That one steals!', 'Hold on to your bag!'],
  forgot: ['Wh-where am I?', 'Huh? What happened?', 'Who... are you? Cute monkey.', 'My head... what was I doing?'],
  noticed: ['My wallet! THAT MONKEY!', 'Hey! Where\'s my phone?!', 'I\'ve been ROBBED!'],
  radio: ['Suspect on foot, heading {d}!', 'I\'ll cut him off!', 'Flank left, flank left!', 'Lost visual! Check the last position!', 'Eyes on the monkey!', 'Spread out, he\'s around here somewhere.'],
  block: ['Blocked!', 'Nice try!', 'Not today!', 'I train for this!'],
  tackle: ['GOTCHA!', 'Hut hut HUT!', 'Down you go!'] };
const brPick = a => a[Math.floor(Math.random() * a.length)];
const brDir = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][((Math.round(Math.atan2(dx, -dz) / (Math.PI / 4)) % 8) + 8) % 8];

(() => {
  if (typeof NPCs === 'undefined') return;
  const NP = NPCs.prototype, tmpA = [];
  // ---------------------------------------------------------------- perception
  NP.canSee = function (n, maxD) { const g = this.g, p = g.player, d = n.dist(p.pos); if (d > (maxD || 24) || p.underwater) return false; if (p.blend && d > 3) return false; if (p.vehicle && d > 9) return false;
    const toP = Math.atan2(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]); if (d > 4 && Math.abs(wrapAngle(toP - n.yaw)) > 1.25 && !(n.alertT > 0)) return false;
    n.losT = (n.losT || 0) - 1; if (n.losT > 0) return n.los; n.losT = 6 + Math.floor(Math.random() * 4);
    const o = [n.pos[0], n.pos[1] + 1.55, n.pos[2]], t = [p.pos[0] - o[0], p.pos[1] + 0.6 - o[1], p.pos[2] - o[2]], L = Math.hypot(t[0], t[1], t[2]) || 1;
    const hit = g.W.raycast(o, [t[0] / L, t[1] / L, t[2] / L], L, tmpA); n.los = hit >= L - 0.6; return n.los; };
  NP.hear = function (pos, radius, what) { for (const n of this.peds) { if (n.dist(pos) > radius) continue; n.alertT = 3; if (!(n.knock > 0) && !n.flying && !(n.fleeT > 0)) n.yaw = angleLerp(n.yaw, Math.atan2(pos[0] - n.pos[0], pos[2] - n.pos[2]), 0.6); } };
  // ---------------------------------------------------------------- memory
  NP.remember = function (n, k, why) { if (!n || n.kind !== 'ped' || n.knock > 0 || n.flying) return; const m = n.mem || (n.mem = { grudge: 0, why: '', t: 0 }); m.grudge = Math.min(1, m.grudge + k); m.why = why || m.why; m.t = this.g.time; if (!n.pers) this.personality(n); };
  NP.personality = function (n) { const r = Math.random(); n.pers = (n.act === 'jog' ? r < 0.4 : r < 0.18) ? 'brave' : r < 0.55 ? 'snitch' : 'scared'; };
  const kd = NPC.prototype.knockDown; NPC.prototype.knockDown = function (secs, from) { const had = this.mem && this.mem.grudge > 0.05; kd.call(this, secs, from); if (this.kind === 'ped' && secs >= 1.2) { if (had) this.forgot = true; this.mem = null; this.confront = null; } };
  const al = NP.alarm; NP.alarm = function (pos, radius, source) { al.call(this, pos, radius, source); const p = this.g.player; for (const n of this.peds) { const d = n.dist(pos); if (d > radius + 6) continue; if (this.canSee(n, radius + 10) || d < 6) this.remember(n, d < 10 ? 0.7 : 0.45, source || 'crime'); } };
  // ---------------------------------------------------------------- people
  const up = NP.updatePed; NP.updatePed = function (n, dt) { const g = this.g, p = g.player; if (!n._br) this.brainInit(n);
    if (n.forgot && !(n.knock > 0) && !n.flying) { n.forgot = false; this.bubble(n, brPick(BR_LINES.forgot), 0.7); }
    if (this.brainPed(n, dt)) return; up.call(this, n, dt); };
  NP.brainInit = function (n) { n._br = true; n.hadLoot = !!n.loot; const R = this.witnesses || (this.witnesses = []);
    if (R.length && Math.random() < 0.3) { const w = R.shift(); n.name = w.name || n.name; n.mem = w.mem; n.pers = w.pers; n.mem.back = true; } };
  NP.brainPed = function (n, dt) { const g = this.g, p = g.player, d = n.dist(p.pos);
    if (n.alertT > 0) n.alertT -= dt; if (n.recogCd > 0) n.recogCd -= dt;
    if (n.flying || n.knock > 0 || n.stun > 0 || (n.guard && !n.guard.alert)) return false;
    // robbed: they notice a moment later (unless you were very smooth), and they won't forget it
    if (n.hadLoot && !n.loot) { n.hadLoot = false; if (Math.random() < 0.65) { n.noticeT = 1.5 + Math.random() * 2.5; } } else if (n.loot) n.hadLoot = true;
    if (n.noticeT > 0) { n.noticeT -= dt; if (n.noticeT <= 0) { this.remember(n, 1, 'theft'); n.recogCd = 0; this.bubble(n, brPick(BR_LINES.noticed), 0.9); n.alertT = 4; } }
    if (n.bumpCd > 3.9) this.remember(n, 0.15, 'bump');
    if (n.filmT > 0 && n.filmT < dt * 1.5) { this.remember(n, 0.3, 'film'); if (Math.random() < 0.5 && g.systems) { g.systems.heat = Math.min(100, (g.systems.heat || 0) + 2); } }
    // they guard their pockets around a monkey they know
    if (n.mem && n.mem.grudge > 0.25 && d < 15) n.aware = Math.max(n.aware || 0, 0.6);
    // cars: dive out of the way early (time to impact, not just distance)
    if (!(n.dodgeT > 0)) for (const v of this.cars) { const rx = n.pos[0] - v.pos[0], rz = n.pos[2] - v.pos[2], dd = Math.hypot(rx, rz); if (dd > 16 || dd < 0.5) continue; const vs = Math.hypot(v.vel[0], v.vel[1]); if (vs < 6) continue;
      const along = (rx * v.vel[0] + rz * v.vel[1]) / vs, side = Math.abs(rx * v.vel[1] - rz * v.vel[0]) / vs; if (along > 0 && side < 2.2 && along / vs < 1.1) { const sd = Math.sign(rx * v.vel[1] - rz * v.vel[0]) || 1;
        n.dodgeDir = [v.vel[1] / vs * sd, 0, -v.vel[0] / vs * sd]; n.dodgeT = 0.55; n.vy = 3.4; n.onGround = false; n.alertT = 3; if (v.player) this.remember(n, 0.2, 'car'); if (Math.random() < 0.35) this.bubble(n, brPick(['WHOA!', 'Are you CRAZY?!', 'Look out!', 'Maniac!']), 0.7); break; } }
    if (n.dodgeT > 0) return false;
    // a brave one, coming at you
    if (n.confront) return this.confrontTick(n, dt, d);
    // spotting a monkey they remember
    if (n.mem && n.mem.grudge > 0.2 && !(n.recogCd > 0) && !(n.cowerT > 0) && this.canSee(n, 20)) { n.recogCd = 30; const back = n.mem.back; n.mem.back = false;
      this.bubble(n, back ? 'Remember me? ' + brPick(BR_LINES.recog) : brPick(BR_LINES.recog), 0.95); n.alertT = 5; g.ui.toast('👁 Someone recognised you', 1.6);
      const pers = n.pers || (this.personality(n), n.pers);
      if (pers === 'brave' && !p.vehicle && d < 16) { n.confront = { t: 0, wind: 0, said: false }; n.fleeT = 0; n.filmT = 0; return this.confrontTick(n, dt, d); }
      if (pers === 'snitch' || p.vehicle) { n.callT = 3.2 + Math.random() * 1.5; n.fleeT = 0; setTimeout(() => this.bubble(n, brPick(BR_LINES.snitch), 0.8), 1200); return false; }
      n.threat = [...p.pos]; n.fleeT = 6 + Math.random() * 3; this.warnOthers(n); return false; }
    // smarter fleeing: pick a way out that's away from the threat, not into a wall, not into traffic
    if (n.fleeT > dt * 2 && !(n.cowerT > 0)) { n.fleeT -= dt; n.state = 'flee'; const th = n.threat || p.pos; n.fdT = (n.fdT || 0) - dt;
      if (n.fdT <= 0 || !n.fdir) { n.fdT = 0.5; n.fdir = this.fleeDir(n, th); }
      const sp = 4.6 + (n.act === 'jog' ? 0.8 : 0); n.steer(dt, [n.pos[0] + n.fdir[0] * 5, 0, n.pos[2] + n.fdir[2] * 5], sp); this.animHuman(n, dt, sp);
      if (!n.warned && Math.random() < dt * 0.8) { n.warned = true; this.warnOthers(n); } return true; }
    return false; };
  NP.fleeDir = function (n, th) { const W = this.g.W, ax = n.pos[0] - th[0], az = n.pos[2] - th[2], aL = Math.hypot(ax, az) || 1; let best = null, bs = -1e9;
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a); let s = (dx * ax + dz * az) / aL * 2;
      const wall = W.raycast([n.pos[0], n.pos[1] + 0.8, n.pos[2]], [dx, 0, dz], 4, tmpA); if (wall < 4) s -= (4 - wall) * 0.9;
      for (const v of this.cars) { const rx = v.pos[0] - n.pos[0], rz = v.pos[2] - n.pos[2], dd = Math.hypot(rx, rz); if (dd < 12 && (rx * dx + rz * dz) / (dd || 1) > 0.6) s -= 2; }
      if (n.fdir) s += (dx * n.fdir[0] + dz * n.fdir[2]) * 0.4; if (s > bs) { bs = s; best = [dx, 0, dz]; } } return best; };
  NP.warnOthers = function (n) { let told = 0; for (const o of this.peds) { if (o === n || o.dist(n.pos) > 12 || o.knock > 0 || o.flying) continue; this.remember(o, 0.3, 'warned'); o.alertT = 4; if (o.mem.grudge > 0.5 && !(o.fleeT > 0)) { o.threat = [...this.g.player.pos]; o.fleeT = 3 + Math.random() * 3; } told++; }
    if (told && Math.random() < 0.7) this.bubble(n, brPick(BR_LINES.warn), 0.85); };
  NP.confrontTick = function (n, dt, d) { const g = this.g, p = g.player, C = n.confront; C.t += dt;
    if (p.vehicle || d > 20 || C.t > 9 || p.captured > 0) { n.confront = null; n.callT = 3; this.bubble(n, 'Fine. I\'m calling Animal Control.', 0.8); return false; }
    if (!C.said) { C.said = true; this.bubble(n, brPick(BR_LINES.brave), 0.95); }
    const toP = Math.atan2(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]);
    if (C.wind > 0) { C.wind -= dt; n.state = 'windup'; n.yaw = angleLerp(n.yaw, toP, 1 - Math.exp(-10 * dt)); this.animHuman(n, dt, 0);
      if (C.wind <= 0) { C.cd = 1.4; const late = g.time - (p.lastDashAt || -9);
        if (late < 0.3 && d < 3) { n.stun = 1.4; p.addFlow(12, 'PERFECT DODGE'); g.slowMo = 0.7; g.audio.play('whoosh'); this.bubble(n, 'Huh?!', 0.6); }
        else if (d < 2.3 && p.dashT <= 0 && !(p.rollT > 0) && p.state !== 'climb') { p.stunT = Math.max(p.stunT, 0.45); const k = 5 / Math.max(0.5, d); p.vel[0] += Math.sin(toP) * k; p.vel[2] += Math.cos(toP) * k; p.vel[1] = Math.max(p.vel[1], 2.5); g.cam.shake = 0.25; g.audio.play('hit', 0.6); g.ui.toast('👜 Handbag to the face!', 1.4); g.hitStop = 0.05; }
        else g.audio.play('whoosh', 0.35); } return true; }
    if (C.cd > 0) C.cd -= dt;
    if (d < 1.9 && !(C.cd > 0)) { C.wind = 0.55; g.audio.play('grab', 0.3); n.state = 'windup'; this.animHuman(n, dt, 0); return true; }
    const sp = d > 4 ? 4.2 : 2.6; n.state = 'chase'; n.steer(dt, p.pos, sp); this.animHuman(n, dt, sp); return true; };
  // people who remember you and walk out of range are remembered too: they can turn up again later
  const upd = NP.update; NP.update = function (dt) { const before = this.peds.filter(n => n.mem && n.mem.grudge > 0.25); upd.call(this, dt);
    if (before.length) { const now = new Set(this.peds), R = this.witnesses || (this.witnesses = []); for (const n of before) if (!now.has(n) && !n.flying) { R.push({ name: n.name, mem: n.mem, pers: n.pers }); if (R.length > 16) R.shift(); } } };

  // ---------------------------------------------------------------- Animal Control: a team, not a crowd
  const uo = NP.updateOfficer; NP.updateOfficer = function (o, dt) { if (this.brainOfficer(o, dt)) return; uo.call(this, o, dt); };
  NP.roleOf = function (o) { const L = this.ac.filter(q => q.alive && !(q.knock > 0)); const i = L.indexOf(o); return i <= 0 ? 'chase' : ['flank', 'cut', 'chase', 'flank'][(i - 1) % 4]; };
  NP.brainOfficer = function (o, dt) { const g = this.g, p = g.player, S = g.systems, d = o.dist(p.pos);
    if (o.knock > 0 || o.stun > 0 || o.blind > 0 || o.lasso || o.windT > 0) return false;
    if (p.underwater && !p.vehicle) { o.state = 'search'; if (d > 6) o.steer(dt, [p.pos[0], 0, p.pos[2]], 2); this.animHuman(o, dt, d > 6 ? 2 : 0); if (Math.random() < dt * 0.05) this.radio(o, 'He went under! Nobody brought a snorkel?'); return true; }
    if (o.sideT > 0) { o.sideT -= dt; o.move(dt, o.sideDir, 5.2); o.state = 'chase'; o.yaw = angleLerp(o.yaw, Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]), 1 - Math.exp(-8 * dt)); this.animHuman(o, dt, 5.2); return true; }
    if (o.tackleT > 0) { o.tackleT -= dt; o.move(dt, o.tackleDir, 9.5); o.state = 'chase'; this.animHuman(o, dt, 9.5);
      if (o.tackleT <= 0) { if (d < 1.7 && p.dashT <= 0 && !(p.rollT > 0) && !p.vehicle && p.state !== 'climb') { p.stunT = Math.max(p.stunT, 0.75); p.vel = [0, p.vel[1], 0]; p.capture = Math.min(100, p.capture + 14); g.cam.shake = 0.35; g.audio.play('thud'); g.ui.toast(`${o.name} TACKLED you!`, 1.6); this.bubble(o, brPick(BR_LINES.tackle), 0.9); }
        else { o.stun = 1.3; o.staggered = true; this.bubble(o, 'Oof... missed.', 0.5); } } return true; }
    if (o.alertT > 0) o.alertT -= dt; if (o.sideCd > 0) o.sideCd -= dt; if (o.tackleCd > 0) o.tackleCd -= dt; if (o.blockCd > 0) o.blockCd -= dt;
    if (S.captureLevel <= 0 || p.vehicle || p.captured > 0 || p.lassoed) return false;
    // eyes on the monkey? the whole team shares what one of them sees
    const sees = this.canSee(o, 50) || d < 3; const T = this.acIntel || (this.acIntel = { t: -99, pos: null, vel: [0, 0, 0] });
    if (sees) { o.alertT = 3; T.t = g.time; T.pos = [...p.pos]; T.vel = [...p.vel]; if (T.lost) { T.lost = false; this.radio(o, BR_LINES.radio[4]); } }
    // aiming at me? step aside
    const inp = g.lastInput; if (inp && inp.aim && d < 28 && !(o.sideCd > 0) && sees) { const f = g.cam.forward ? g.cam.forward() : null; if (f) { const tx = o.pos[0] - g.cam.eye[0], tz = o.pos[2] - g.cam.eye[2], tl = Math.hypot(tx, tz) || 1; if ((tx * f[0] + tz * f[2]) / tl / (Math.hypot(f[0], f[2]) || 1) > 0.975 && Math.random() < 0.5) {
      o.sideCd = 2.2; o.sideT = 0.45; const s = Math.random() < 0.5 ? 1 : -1; o.sideDir = [tz / tl * s, 0, -tx / tl * s]; return true; } else o.sideCd = 0.6; } }
    // lost you: go where you were last seen, then search around it
    if (!sees && g.time - T.t > 2.5 && T.pos && d > 6) { if (!T.lost) { T.lost = true; this.radio(o, BR_LINES.radio[3]); }
      if (!o.sx || o.dist(o.sx) < 2.5 || o.sxT <= 0) { const age = Math.min(12, g.time - T.t), r = 4 + age * 2.2, a = Math.random() * Math.PI * 2; o.sx = [T.pos[0] + T.vel[0] * 1.5 + Math.sin(a) * r, 0, T.pos[2] + T.vel[2] * 1.5 + Math.cos(a) * r]; o.sxT = 6; }
      o.sxT -= dt; o.state = 'search'; o.steer(dt, o.sx, 3.0); this.animHuman(o, dt, 3.0); if (Math.random() < dt * 0.05) this.radio(o, BR_LINES.radio[5]); return true; }
    if (!sees) return false;
    const above = p.pos[1] - o.pos[1], ps = Math.hypot(p.vel[0], p.vel[2]);
    // running away and close: dive tackle
    if (d > 2.2 && d < 5.5 && ps > 4.5 && above < 1.2 && above > -1 && !(o.tackleCd > 0) && o.tool !== 'net') { const away = ((p.pos[0] - o.pos[0]) * p.vel[0] + (p.pos[2] - o.pos[2]) * p.vel[2]) / (d * ps);
      if (away > 0.3 && Math.random() < dt * 3) { o.tackleCd = 5 + Math.random() * 3; o.tackleT = 0.38; const lead = [p.pos[0] + p.vel[0] * 0.35 - o.pos[0], 0, p.pos[2] + p.vel[2] * 0.35 - o.pos[2]], L = Math.hypot(lead[0], lead[2]) || 1; o.tackleDir = [lead[0] / L, 0, lead[2] / L]; o.yaw = Math.atan2(o.tackleDir[0], o.tackleDir[2]); g.audio.play('whoosh', 0.5); return true; } }
    // team roles while closing in: flank to the side, or run to where you're going
    const role = this.roleOf(o); if (d > 7 && above < 3 && role !== 'chase') { let tx, tz;
      if (role === 'cut') { const lead = Math.min(2.2, d / (o.speed || 4)); tx = p.pos[0] + p.vel[0] * lead; tz = p.pos[2] + p.vel[2] * lead; }
      else { const dx = p.pos[0] - o.pos[0], dz = p.pos[2] - o.pos[2], L = Math.hypot(dx, dz) || 1, s = (o.flankS = o.flankS || (Math.random() < 0.5 ? 1 : -1)); const k = Math.min(9, d * 0.5); tx = p.pos[0] - dx / L * 2 + dz / L * k * s; tz = p.pos[2] - dz / L * 2 - dx / L * k * s; }
      const sp = (o.speed || 4) * (S.captureLevel >= 4 ? 1.12 : 1.04); o.state = 'chase'; this.stuckCheck(o, dt, tx, tz); o.steer(dt, [tx + (o.detour ? o.detour[0] : 0), 0, tz + (o.detour ? o.detour[1] : 0)], sp); this.animHuman(o, dt, sp);
      if (Math.random() < dt * 0.06) this.radio(o, role === 'cut' ? BR_LINES.radio[1] : BR_LINES.radio[2]); else if (Math.random() < dt * 0.04) this.radio(o, BR_LINES.radio[0].replace('{d}', brDir(p.vel[0], p.vel[2]))); return true; }
    return false; };
  NP.stuckCheck = function (o, dt, tx, tz) { o.stk = o.stk || { t: 0, at: [...o.pos] }; o.stk.t += dt; if (o.detourT > 0) { o.detourT -= dt; if (o.detourT <= 0) o.detour = null; }
    if (o.stk.t > 1.2) { const moved = Math.hypot(o.pos[0] - o.stk.at[0], o.pos[2] - o.stk.at[2]); if (moved < 0.8) { const dx = tx - o.pos[0], dz = tz - o.pos[2], L = Math.hypot(dx, dz) || 1, s = Math.random() < 0.5 ? 1 : -1; o.detour = [dz / L * 8 * s, -dx / L * 8 * s]; o.detourT = 1.4; } o.stk = { t: 0, at: [...o.pos] }; } };
  NP.radio = function (o, text) { const g = this.g; if ((this.radioCd || 0) > g.time) return; this.radioCd = g.time + 7; if (g.ui.say) g.ui.say('📻 ' + (o.name || 'Animal Control'), text, 2.2); };

  // ---------------------------------------------------------------- a trained officer sometimes blocks a slap and shoves back
  if (typeof Combat !== 'undefined') { const mh = Combat.prototype.meleeHit; Combat.prototype.meleeHit = function (p, m) { const g = this.g, N = g.npcs, blocked = [];
    if (m && (m.kind === 'jab' || m.kind === 'hook')) for (const o of N.ac) { if (!o.alive || o.knock > 0 || o.stun > 0 || (o.blockCd > 0) || o.dist(p.pos) > 2.6) continue; const toP = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]);
      if (Math.abs(wrapAngle(toP - o.yaw)) > 0.9) continue; const ch = Math.min(0.35, 0.1 + (g.systems.captureLevel || 0) * 0.05); if (Math.random() > ch) { o.blockCd = 1.2; continue; }
      o.blockCd = 3.5; o.alive = false; blocked.push(o); }
    try { mh.call(this, p, m); } finally { for (const o of blocked) o.alive = true; }
    for (const o of blocked) { this.hitFx([o.pos[0], o.pos[1] + 1.3, o.pos[2]]); g.audio.play('hit', 0.3); N.bubble(o, brPick(BR_LINES.block), 0.8); const a = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]); p.vel[0] += Math.sin(a) * 4; p.vel[2] += Math.cos(a) * 4; p.stunT = Math.max(p.stunT, 0.3); g.ui.toast('Blocked! Dash (Q) through, counter, or hit them from behind', 1.8); } }; }
  // sprinting, crashes and bangs make people look
  if (typeof Combat !== 'undefined') { const bm = Combat.prototype.boom; Combat.prototype.boom = function (pos, size) { bm.call(this, pos, size); try { this.g.npcs.hear(pos, 25 + (size || 1) * 20, 'boom'); } catch (e) { } }; }
  // the map shows people who remember you (orange dots) once you've been seen
  if (typeof UI !== 'undefined') { const mk = UI.prototype.markers; UI.prototype.markers = function () { const out = mk.call(this), g = this.g, pp = g.player.pos; for (const n of g.npcs.peds) if (n.mem && n.mem.grudge > 0.25 && n.dist(pp) < 90) out.push({ x: n.pos[0], z: n.pos[2], col: '#ffa040', icon: '', dot: true, r: 2 }); return out; }; }
})();
