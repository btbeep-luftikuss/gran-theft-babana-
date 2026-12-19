// ============================================================================ npc.js - pedestrians, Animal Control, RetrievCo goons, animals, drones + combat
'use strict';

const SHIRTS = ['#3a7fc8', '#e8505a', '#f0b030', '#58c050', '#f05aa0', '#f8f4ec', '#2a2a30', '#8a5ad0', '#20b0a0', '#ff7a2a'];
const PANTS = ['#2c3440', '#8a7a60', '#f0ece0', '#3a4a8a', '#1a1a1e', '#c8c4bc'];
const SKINS = ['#f1c9a5', '#d9a98a', '#c68863', '#8d5524', '#5c3a1e', '#e8b8a0', '#ffdbac', '#a0673c'];
const NAMES = ['Chadwick Flamingo III', 'Tiffani Yachtbro', 'Dolores Fetch', 'Brayden Vale', 'Grandma Sunscreen', 'DJ Mangrove', 'Officer Pamela', 'Kyle from Crypto', 'Bianca Bottomless', 'Reverend Jetski', 'Trent Lifeguard', 'Coach Pickleball'];
const PED_LOOT = { neon: ['phone', 'watch', 'laptop', 'cash', 'cash', 'phone'], midtown: ['phone', 'cash', 'cash', 'watch', 'donut'], beach: ['phone', 'cash', 'handbag', 'watch', 'cash'], estates: ['watch', 'cash', 'handbag', 'jewelbox', 'phone'], docks: ['cash', 'phone', 'frying_pan', 'cash'], mangroves: ['cash', 'phone'], outskirts: ['cash'] };

class NPC {
  constructor(game, rigType, kind) { this.g = game; this.rig = new RigInstance(rigType); this.kind = kind; this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.alive = true; this.state = 'walk'; this.t = Math.random() * 10; this.phase = Math.random() * 6;
    this.target = null; this.stun = 0; this.knock = 0; this.speed = 1.4; this.r = 0.35; this.h = 1.7; this.tmp = []; this.contacts = []; this.fleeT = 0; this.alert = 0; this.lasso = null; this.cd = 0; this.hp = 1; this.vy = 0; this.onGround = true; this.said = 0; }
  dist(p) { return Math.hypot(this.pos[0] - p[0], this.pos[2] - p[2]); }
  move(dt, dir, speed) { const W = this.g.W; const sp = speed * dt; this.pos[0] += dir[0] * sp; this.pos[2] += dir[2] * sp;
    const g = W.groundAt(this.pos[0], this.pos[2], this.pos[1], 0.6, this.tmp); if (this.pos[1] <= g.y + 0.3) { this.pos[1] = g.y; this.vy = 0; this.onGround = true; } else { this.vy -= 20 * dt; this.pos[1] += this.vy * dt; this.onGround = false; if (this.pos[1] < g.y) { this.pos[1] = g.y; this.vy = 0; this.onGround = true; } }
    this.contacts.length = 0; const c = [this.pos[0], this.pos[1] + 0.6, this.pos[2]]; W.resolveSphere(c, this.r, this.tmp, this.contacts, null); this.pos[0] = c[0]; this.pos[2] = c[2];
    if (dir[0] || dir[2]) this.yaw = angleLerp(this.yaw, Math.atan2(dir[0], dir[2]), 1 - Math.exp(-10 * dt)); }
  // steer toward a point around obstacles (wall contact -> slide along it)
  steer(dt, tp, speed) { let d = [tp[0] - this.pos[0], 0, tp[2] - this.pos[2]]; const L = Math.hypot(d[0], d[2]); if (L < 0.05) return 0; d = [d[0] / L, 0, d[2] / L];
    if (this.contacts.length) { const n = this.contacts[0]; const dot = d[0] * n.nx + d[2] * n.nz; if (dot < 0) { d[0] -= n.nx * dot; d[2] -= n.nz * dot; const l2 = Math.hypot(d[0], d[2]) || 1; d[0] /= l2; d[2] /= l2; if (l2 < 0.3) { d = [n.nz, 0, -n.nx]; } } }
    this.move(dt, d, Math.min(speed, L / dt)); return L; }
  knockDown(secs, from) { if (!this.alive) return; this.knock = Math.max(this.knock, secs); this.state = 'knocked'; this.lasso = null; if (this.g.player.lassoed === this) this.g.player.lassoed = null; if (from) { const d = V3.sub(this.pos, from); const L = Math.hypot(d[0], d[2]) || 1; this.pos[0] += d[0] / L * 0.6; this.pos[2] += d[2] / L * 0.6; } }
}

class NPCs {
  constructor(game) { this.g = game; this.peds = []; this.ac = []; this.goons = []; this.animals = []; this.drones = []; this.spawnT = 0; this.maxPeds = 56; this.setupBuyers(); this.acSpawnT = 0; this.droneT = 0; this.lostT = 0; }
  // ---------------------------------------------------------------- animals at the markets (+ a few wanderers)
  setupBuyers() { const g = this.g; for (const p of g.W.points.filter(p => p.type === 'market')) { const a = new NPC(g, g.W.rigTypes[p.faction], 'buyer'); a.pos = [p.x, p.y != null ? p.y : terrainH(p.x, p.z), p.z]; a.faction = p.faction; a.name = p.name; a.title = p.title; a.point = p; a.yaw = Math.random() * TAU; this.tintAnimal(a); this.animals.push(a); }
    for (const p of g.W.points.filter(p => p.type === 'iguana')) { const a = new NPC(g, g.W.rigTypes.iguana, 'wild'); a.pos = [p.x, p.y, p.z]; a.faction = 'iguana'; a.wander = true; this.tintAnimal(a); this.animals.push(a); }
    const rng = RNG(99); for (let i = 0; i < 14; i++) { const k = ['pigeon', 'pigeon', 'seagull', 'dog', 'cat'][i % 5]; const a = new NPC(g, g.W.rigTypes[k], 'wild'); a.faction = k; a.wander = true; a.flock = k === 'pigeon' || k === 'seagull';
      const spots = { pigeon: [[30, 90], [0, -300], [60, 160]], seagull: [[440, -100], [300, 0], [460, 430]], dog: [[-250, 80], [-330, -100]], cat: [[-270, 40], [-390, 150]] }[k]; const s = spots[i % spots.length];
      a.home = [s[0] + rng() * 20 - 10, s[1] + rng() * 20 - 10]; a.pos = [a.home[0], terrainH(a.home[0], a.home[1]), a.home[1]]; this.tintAnimal(a); this.animals.push(a); } }
  tintAnimal(a) { const f = a.faction; const col = { raccoon: ['#8a8a8e', '#e8e4dc'], pigeon: ['#8a8f9a', '#4a7a4a'], seagull: ['#f0f0ec', '#9aa0a8'], dog: [['#b8864e', '#5a3a22', '#e8dcc4', '#2a2622'][Math.floor(Math.random() * 4)], '#e8dcc4'], cat: [['#8a8a90', '#e8a040', '#2a2a2e', '#f0ece0'][Math.floor(Math.random() * 4)], '#e8e4dc'], gator: ['#4a6a3a', '#c8c4a0'], iguana: ['#6aa040', '#c8d890'] }[f] || ['#888', '#aaa'];
    a.rig.tintA = [...hexrgb(col[0]), 0]; a.rig.tintB = [...hexrgb(col[1]), 0]; }
  // ---------------------------------------------------------------- pedestrians
  spawnPed(near) { const g = this.g, W = g.W; const segs = W.roadSegs; let seg = null; for (let k = 0; k < 12; k++) { const s = segs[Math.floor(Math.random() * segs.length)]; const cx = (s[0] + s[2]) / 2, cz = (s[1] + s[3]) / 2; const d = Math.hypot(cx - near[0], cz - near[2]); if (d > 25 && d < 110) { seg = s; break; } }
    if (!seg) return; const p = new NPC(g, W.rigTypes.human, 'ped'); const t = Math.random(); const side = Math.random() < 0.5 ? -1 : 1; const off = W.world.road / 2 + 1.0;
    const ns = Math.abs(seg[2] - seg[0]) < 0.1; const x = ns ? seg[0] + side * off : lerp(seg[0], seg[2], t), z = ns ? lerp(seg[1], seg[3], t) : seg[1] + side * off;
    p.pos = [x, terrainH(x, z), z]; p.seg = seg; p.side = side; p.dir = Math.random() < 0.5 ? 1 : -1; p.speed = 1.2 + Math.random() * 0.8; p.yaw = Math.random() * TAU;
    const dist = districtAt(x, z); p.district = dist; p.name = NAMES[Math.floor(Math.random() * NAMES.length)]; p.loot = (PED_LOOT[dist] || PED_LOOT.midtown)[Math.floor(Math.random() * (PED_LOOT[dist] || PED_LOOT.midtown).length)]; p.rich = dist === 'estates' || (dist === 'neon' && Math.random() < 0.4);
    const sk = hexrgb(SKINS[Math.floor(Math.random() * SKINS.length)]).map(v => Math.round(v * 255)); p.rig.tintA = [...hexrgb(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]), 0]; const pc = hexrgb(PANTS[Math.floor(Math.random() * PANTS.length)]); p.rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]];
    if (dist === 'beach' && Math.random() < 0.5) p.rig.show('hat', true); if (Math.random() < 0.3) p.rig.show('shades', true);
    // everyone walks a little differently: height, stride, arm swing, posture, pace
    p.scale = 0.9 + Math.random() * 0.18; p.rig.scale = p.scale; p.stride = 0.5 + Math.random() * 0.25; p.swing = 0.45 + Math.random() * 0.5; p.slouch = Math.random() * 0.12; p.look = [0, 0];
    const night = this.g.R.light.nightMix || 0, roll = Math.random();
    if (roll < 0.14) p.act = 'phone', p.speed *= 0.8;
    else if (roll < 0.24 && night < 0.5) { p.act = 'jog'; p.speed = 3.0 + Math.random() * 0.8; p.rig.tintA = [...hexrgb(['#ff4a6a', '#20c0e0', '#f0f0f0', '#a0e040'][Math.floor(Math.random() * 4)]), 0]; p.rig.show('hat', false); }
    else if (roll < 0.36) { p.act = 'chat'; p.actT = 15 + Math.random() * 25; this.spawnPartner(p); }
    else if (roll < 0.44) { p.act = 'idle'; p.actT = 6 + Math.random() * 14; }
    else if (roll < 0.52) { const b = this.freeBench(p.pos, 45); if (b) { p.act = 'bench'; p.bench = b; b.taken = p; p.actT = 25 + Math.random() * 40; } else p.act = 'walk'; }
    else p.act = 'walk';
    p.rig.snap(); this.peds.push(p); return p; }
  // a second person to talk to: same spot, facing each other
  spawnPartner(p) { const g = this.g, q = new NPC(g, g.W.rigTypes.human, 'ped'); const a = Math.random() * TAU; q.pos = [p.pos[0] + Math.sin(a) * 1.1, p.pos[1], p.pos[2] + Math.cos(a) * 1.1]; q.seg = p.seg; q.side = p.side; q.dir = -p.dir; q.speed = 1.3; q.district = p.district; q.name = NAMES[Math.floor(Math.random() * NAMES.length)];
    q.loot = PED_LOOT[q.district][Math.floor(Math.random() * PED_LOOT[q.district].length)]; const sk = hexrgb(SKINS[Math.floor(Math.random() * SKINS.length)]).map(v => Math.round(v * 255)); q.rig.tintA = [...hexrgb(SHIRTS[Math.floor(Math.random() * SHIRTS.length)]), 0]; const pc = hexrgb(PANTS[Math.floor(Math.random() * PANTS.length)]); q.rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]];
    q.scale = 0.9 + Math.random() * 0.18; q.rig.scale = q.scale; q.stride = 0.6; q.swing = 0.7; q.slouch = Math.random() * 0.1; q.look = [0, 0]; q.act = 'chat'; q.actT = p.actT; q.partner = p; p.partner = q; q.rig.snap(); this.peds.push(q); }
  freeBench(pos, r) { if (!this.benches) this.benches = this.g.W.statics.filter(s => s.asset === 'parkbench'); let best = null, bd = r;
    for (const b of this.benches) { if (b.knocked || (b.taken && b.taken.alive !== false && this.peds.includes(b.taken))) continue; const d = Math.hypot(b.x - pos[0], b.z - pos[2]); if (d < bd) { bd = d; best = b; } } return best; }
  spawnOfficer(pos, kind) { const g = this.g; const o = new NPC(g, g.W.rigTypes.human, 'ac'); o.pos = [...pos]; o.ac = kind || 'wrangler'; o.speed = o.ac === 'containment' ? 6.2 : 6.6; o.r = 0.4;
    const sk = hexrgb(SKINS[Math.floor(Math.random() * SKINS.length)]).map(v => Math.round(v * 255)); o.rig.tintA = [...hexrgb(o.ac === 'containment' ? '#1f3b48' : '#2a8f8c'), 0]; const pc = hexrgb(o.ac === 'containment' ? '#1f3b48' : '#2b2f36'); o.rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]];
    if (o.ac === 'containment') { o.rig.show('helmet', true); o.rig.show('armor', true); o.tool = Math.random() < 0.6 ? 'net' : 'pole'; } else { o.rig.show('cap', true); o.rig.show('vest', true); o.tool = Math.random() < 0.25 && g.systems.captureLevel >= 3 ? 'net' : 'pole'; }
    o.name = 'Wrangler ' + ['Dale', 'Pam', 'Rico', 'Shelby', 'Gus', 'Marisol'][Math.floor(Math.random() * 6)]; o.hp = o.maxHp = o.ac === 'containment' ? 5 : 3; o.rig.snap(); o.cd = 1 + Math.random(); this.ac.push(o); return o; }
  spawnGoon(pos, base) { const g = this.g; const o = new NPC(g, g.W.rigTypes.human, 'goon'); o.pos = [...pos]; o.speed = 5.8; o.r = 0.4; o.base = base; o.tool = 'pole'; const sk = hexrgb(SKINS[2]).map(v => Math.round(v * 255)); o.rig.tintA = [...hexrgb('#ff8800'), 0]; const pc = hexrgb('#1a1a1e'); o.rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]]; o.rig.show('shades', true); o.name = 'RetrievCo'; o.rig.snap(); this.goons.push(o); return o; }
  spawnDrone(pos) { const g = this.g; const d = { pos: [pos[0], pos[1] + 8, pos[2]], yaw: 0, t: 0, alive: true, cd: 2.5, hp: 2, rot: 0, ang: Math.random() * TAU }; this.drones.push(d); return d; }
  // ---------------------------------------------------------------- update
  update(dt) {
    const g = this.g, p = g.player, S = g.systems, pp = p.pos;
    // spawn / despawn pedestrians around the player
    const night = g.R.light.nightMix || 0, busy = districtAt(pp[0], pp[2]) === 'neon' ? 1 : 1 - night * 0.6;      // quieter at night (except the neon strip)
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.35; if (this.peds.length < Math.round(this.maxPeds * busy * (this.densityMul ?? 1)) && !(g.interiors && g.interiors.inside)) this.spawnPed(pp); }
    this.peds = this.peds.filter(n => { if (n.dist(pp) > 150) { if (n.bench && n.bench.taken === n) n.bench.taken = null; return false; } return true; });
    this.cars = g.vehicles.list.filter(v => v.alive && Math.abs(v.speed) > 4 && Math.hypot(v.pos[0] - pp[0], v.pos[2] - pp[2]) < 120);
    this.bubbleT = (this.bubbleT || 0) - dt; this.callCd = (this.callCd || 0) - dt;
    for (const n of this.peds) this.updatePed(n, dt);
    for (const a of this.animals) this.updateAnimal(a, dt);
    // Animal Control
    this.updateAC(dt);
    for (const o of this.ac) this.updateOfficer(o, dt);
    this.ac = this.ac.filter(o => o.alive);
    for (const o of this.goons) this.updateGoon(o, dt);
    this.goons = this.goons.filter(o => o.alive);
    for (const d of this.drones) this.updateDrone(d, dt);
    this.drones = this.drones.filter(d => d.alive);
  }
  updatePed(n, dt) {
    const g = this.g, p = g.player, d = n.dist(p.pos); n.t += dt; n.look = n.look || [0, 0];
    // hit by a car: fly, land, slide, lie there a while
    if (n.flying) { n.vy -= 20 * dt; n.pos[0] += n.fv[0] * dt; n.pos[2] += n.fv[1] * dt; n.pos[1] += n.vy * dt; n.spin += n.spinV * dt; const gy = g.W.groundAt(n.pos[0], n.pos[2], n.pos[1] + 0.5, 0.6, n.tmp).y;
      if (n.pos[1] <= gy) { n.pos[1] = gy; if (n.vy < -4) { n.vy = -n.vy * 0.25; g.audio.play('thud', 0.4); } else { n.vy = 0; const k = Math.max(0, 1 - 6 * dt); n.fv[0] *= k; n.fv[1] *= k; n.spinV *= k; if (Math.hypot(n.fv[0], n.fv[1]) < 0.3) n.flying = false; } }
      const c = [n.pos[0], n.pos[1] + 0.5, n.pos[2]]; g.W.resolveSphere(c, 0.35, n.tmp, n.contacts, null); n.pos[0] = c[0]; n.pos[2] = c[2]; n.state = 'knocked'; this.animHuman(n, dt, 0); return; }
    if (n.knock > 0) { n.knock -= dt; n.state = 'knocked'; if (n.knock <= 0) { n.state = 'flee'; n.fleeT = 5; this.bubble(n, ['My back!', 'I\'m suing!', 'Did anyone get that plate?!', 'Ow. Ow. OW.'][Math.floor(Math.random() * 4)], 0.6); } this.animHuman(n, dt, 0); return; }
    if (n.stun > 0) { n.stun -= dt; this.animHuman(n, dt, 0); return; }
    if (n.guard && !n.guard.alert) return;                    // security guards indoors walk their own beat (interior.js)
    // a bump: the monkey brushes past at speed. They stumble and look the other way for a moment (the classic lift setup)
    if (n.distractT > 0) n.distractT -= dt; if (n.bumpCd > 0) n.bumpCd -= dt;
    if (!p.vehicle && d < 0.9 && p.speed > 5 && !(n.bumpCd > 0)) { n.bumpCd = 4; n.distractT = 2.5; n.aware = Math.min(1, (n.aware || 0) + 0.25); n.yaw += (Math.random() < 0.5 ? -1 : 1) * 1.2; this.bubble(n, ['Hey! Watch it!', 'Rude!', 'Was that a… dog?'][Math.floor(Math.random() * 3)], 0.6); g.audio.play('hit', 0.3); }
    if ((n.aware || 0) > 0 && !(g.systems.pick && g.systems.pick.ped === n)) n.aware = Math.max(0, n.aware - dt * 0.08);
    const visibleMonkey = !p.blend && !p.vehicle && d < 9 && p.state !== 'climb';
    this.lookAt(n, visibleMonkey || (p.vehicle && d < 7) ? p.pos : n.partner && n.partner.alive !== false ? n.partner.pos : null, dt);
    // a car coming straight at me: jump out of the way
    if (n.dodgeT > 0) { n.dodgeT -= dt; n.move(dt, n.dodgeDir, 4.5); n.state = 'dodge'; this.animHuman(n, dt, 0); return; }
    for (const v of this.cars) { const rx = n.pos[0] - v.pos[0], rz = n.pos[2] - v.pos[2], dd = Math.hypot(rx, rz); if (dd > 6 || dd < 0.5) continue; const vs = Math.hypot(v.vel[0], v.vel[1]); if (vs < 5) continue;
      const along = (rx * v.vel[0] + rz * v.vel[1]) / vs, side = Math.abs(rx * v.vel[1] - rz * v.vel[0]) / vs; if (along > 0 && side < 1.8) { const sd = Math.sign(rx * v.vel[1] - rz * v.vel[0]) || 1; n.dodgeDir = [v.vel[1] / vs * sd, 0, -v.vel[0] / vs * sd]; n.dodgeT = 0.45; n.vy = 3; n.onGround = false;
        if (Math.random() < 0.5) this.bubble(n, ['WATCH IT!', 'Are you kidding me?!', 'It\'s a SIDEWALK!', 'Learn to drive, monkey!'][Math.floor(Math.random() * 4)], 0.7); return; } }
    // after something scary: cower, run, then maybe call it in
    if (n.cowerT > 0) { n.cowerT -= dt; n.state = 'cower'; this.animHuman(n, dt, 0); if (n.cowerT <= 0) { n.fleeT = 4 + Math.random() * 3; } return; }
    if (n.fleeT > 0) { n.fleeT -= dt; n.state = 'flee'; const th = n.threat || p.pos; const away = V3.norm([n.pos[0] - th[0] + 1e-3, 0, n.pos[2] - th[2]]); n.steer(dt, [n.pos[0] + away[0] * 5, 0, n.pos[2] + away[2] * 5], 4.4); this.animHuman(n, dt, 4.4); if (n.fleeT <= 0) { n.state = 'walk'; if (n.willCall) { n.willCall = false; n.callT = 4 + Math.random() * 2; this.bubble(n, ['Hello, Animal Control? There\'s a MONKEY...', 'Yes, it\'s still here. It took my stuff!', '911? No— Animal Control. Monkey. Yes. A monkey.'][Math.floor(Math.random() * 3)], 0.9); } } return; }
    if (n.callT > 0) { n.callT -= dt; n.state = 'call'; this.animHuman(n, dt, 0); if (n.callT <= 0 && d < 70 && !p.blend && this.callCd <= 0) { this.callCd = 18; g.systems.raiseCapture(0.6, 'witness'); g.ui.toast('A witness called Animal Control.', 2.5); } return; }
    if (n.panicT > 0) { n.panicT -= dt; n.state = 'panic'; const dir = [Math.sin(n.t * 7), 0, Math.cos(n.t * 5)]; n.move(dt, V3.norm(dir), 3); this.animHuman(n, dt, 3); return; }
    // the monkey walks up: some film it, some back off, most just stare
    if (visibleMonkey && !n.reacted && d < 7) { n.reacted = true; const r = Math.random();
      if (r < 0.22) { n.filmT = 4 + Math.random() * 4; this.bubble(n, ['Oh my god, this is going straight on the feed.', 'Hold still, little guy. Smile!', 'Nobody\'s going to believe this.'][Math.floor(Math.random() * 3)], 0.8); }
      else if (r < 0.4) { n.backT = 1.6; if (Math.random() < 0.5) this.bubble(n, ['Nope. Nope nope nope.', 'Honey, don\'t make eye contact.', 'Is that... a monkey?'][Math.floor(Math.random() * 3)], 0.6); }
      else if (r < 0.48) this.bubble(n, ['Cute! Wait. Where\'s my phone?', 'The HOA said nothing about monkeys.', 'This city, I swear.', 'Is it wearing... no. It\'s just a monkey.'][Math.floor(Math.random() * 4)], 0.5); }
    if (n.filmT > 0) { n.filmT -= dt; n.state = 'film'; n.yaw = angleLerp(n.yaw, Math.atan2(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]), 1 - Math.exp(-6 * dt)); this.animHuman(n, dt, 0); if (n.filmT <= 0) n.state = 'walk'; return; }
    if (n.backT > 0) { n.backT -= dt; const away = V3.norm([n.pos[0] - p.pos[0] + 1e-3, 0, n.pos[2] - p.pos[2]]); n.move(dt, away, 1.4); n.yaw = angleLerp(n.yaw, Math.atan2(-away[0], -away[2]), 1 - Math.exp(-8 * dt)); n.state = 'walk'; this.animHuman(n, dt, 1.2); return; }
    if (d > 12) n.reacted = false;
    // what they were doing anyway
    if (n.act === 'chat' && n.actT > 0) { n.actT -= dt; n.state = 'chat'; const q = n.partner; if (q && this.peds.includes(q) && q.state === 'chat') n.yaw = angleLerp(n.yaw, Math.atan2(q.pos[0] - n.pos[0], q.pos[2] - n.pos[2]), 1 - Math.exp(-4 * dt)); else n.actT = 0; this.animHuman(n, dt, 0); if (n.actT <= 0) n.act = 'walk'; return; }
    if (n.act === 'idle' && n.actT > 0) { n.actT -= dt; n.state = 'idle'; this.animHuman(n, dt, 0); if (n.actT <= 0) n.act = 'walk'; return; }
    if (n.act === 'bench' && n.bench && n.bench.knocked) { n.bench.taken = null; n.bench = null; n.act = 'walk'; }
    if (n.act === 'bench' && n.bench) { const b = n.bench, bp = M4.xformP(b.M, [0, 0, 0.3]); const L = Math.hypot(bp[0] - n.pos[0], bp[2] - n.pos[2]);
      if (L > 0.4 && !n.seated) { n.steer(dt, bp, n.speed); n.state = 'walk'; this.animHuman(n, dt, n.speed); return; }
      n.seated = true; n.pos[0] = bp[0]; n.pos[2] = bp[2]; n.yaw = angleLerp(n.yaw, b.yaw, 1 - Math.exp(-8 * dt)); n.actT -= dt; n.state = 'sit'; this.animHuman(n, dt, 0);
      if (n.actT <= 0) { n.act = 'walk'; n.seated = false; if (b.taken === n) b.taken = null; n.bench = null; } return; }
    if (!n.seg && n.hoodPath) { const P = n.hoodPath, t = P[n.pi]; const L = n.steer(dt, [t[0], 0, t[1]], n.speed); n.pos[1] = terrainH(n.pos[0], n.pos[2]); n.state = 'walk'; this.animHuman(n, dt, n.speed);          // neighborhood sidewalks (islands2.js)
      if (L < 0.7) { n.pi += n.dir; if (n.pi < 0 || n.pi >= P.length) { n.dir = -n.dir; n.pi = Math.max(0, Math.min(P.length - 1, n.pi + n.dir * 2)); } } return; }
    if (!n.seg) { n.state = n.act === 'phone' ? 'call' : n.act === 'chat' ? 'chat' : 'idle'; this.animHuman(n, dt, 0); return; }      // indoors: no sidewalk to walk
    // walk along the sidewalk; at the end of the block turn back or cross the street (looking for cars first)
    const s = n.seg; const ns = Math.abs(s[2] - s[0]) < 0.1; const off = g.W.world.road / 2 + 1.0;
    if (n.crossing) { const c = n.crossing; if (!c.go) { c.wait -= dt; n.state = 'idle'; const busy = this.cars.some(v => Math.hypot(v.pos[0] - n.pos[0], v.pos[2] - n.pos[2]) < 26); if (!busy || c.wait < -6) c.go = true; this.animHuman(n, dt, 0); return; }
      const L = n.steer(dt, c.to, 1.9); n.state = 'walk'; this.animHuman(n, dt, 1.9); if (L < 0.6) { n.crossing = null; n.side = -n.side; } return; }
    const tx = ns ? s[0] + n.side * off : (n.dir > 0 ? s[2] : s[0]), tz = ns ? (n.dir > 0 ? s[3] : s[1]) : s[1] + n.side * off;
    // keep a little space from other people (and from the monkey)
    let ax = tx, az = tz; for (const o of this.peds) { if (o === n) continue; const rx = n.pos[0] - o.pos[0], rz = n.pos[2] - o.pos[2], dd = rx * rx + rz * rz; if (dd < 1.4 && dd > 1e-4) { const k = (1.2 - Math.sqrt(dd)) * 3; ax += rx * k; az += rz * k; } }
    if (d < 1.6 && !p.vehicle) { ax += (n.pos[0] - p.pos[0]) * 3; az += (n.pos[2] - p.pos[2]) * 3; }
    const sp = n.act === 'phone' ? n.speed * 0.85 : n.speed;
    const L = n.steer(dt, [ax, 0, az], sp); n.state = n.act === 'jog' ? 'jog' : n.act === 'phone' ? 'phone' : 'walk';
    if (L < 1.2 || Math.hypot(tx - n.pos[0], tz - n.pos[2]) < 1.2) { if (Math.random() < 0.4 && n.act !== 'jog') { const acr = off * 2; n.crossing = { to: ns ? [n.pos[0] - n.side * acr, 0, n.pos[2]] : [n.pos[0], 0, n.pos[2] - n.side * acr], wait: 1 + Math.random() * 2, go: false }; } else { n.dir = -n.dir; } }
    if (n.act === 'walk' && Math.random() < dt * 0.01) { n.act = 'idle'; n.actT = 3 + Math.random() * 6; }       // stop to look at something now and then
    this.animHuman(n, dt, sp);
  }
  lookAt(n, tp, dt) { let yaw = 0, pitch = 0; if (tp) { const a = Math.atan2(tp[0] - n.pos[0], tp[2] - n.pos[2]); yaw = clamp(wrapAngle(a - n.yaw), -1.1, 1.1); if (Math.abs(wrapAngle(a - n.yaw)) > 1.9) yaw = 0; pitch = clamp(-Math.atan2(tp[1] - (n.pos[1] + 1.6), Math.hypot(tp[0] - n.pos[0], tp[2] - n.pos[2]) + 0.1), -0.6, 0.6) * 0.6; }
    n.look[0] = smooth(n.look[0], yaw, dt, 5); n.look[1] = smooth(n.look[1], pitch, dt, 5); }
  // a car hit them: they go flying (the car's speed, a bit of lift, a tumble)
  launch(n, vel, up) { n.flying = true; n.fv = [vel[0], vel[1]]; n.vy = up; n.spin = 0; n.spinV = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.hypot(vel[0], vel[1]) * 0.4); n.knock = Math.max(n.knock, 3.5); n.state = 'knocked'; n.pos[1] += 0.3; }
  // speech bubble over someone's head (rate-limited so the street isn't a wall of text)
  bubble(n, text, prio) { if (this.bubbleT > 0 && (prio || 0) < 0.8) return; this.bubbleT = 1.2; if (this.g.ui.bubble) this.g.ui.bubble(n, text, 2.8); }
  alarm(pos, radius, source) { let shout = false; for (const n of this.peds) { const dd = n.dist(pos); if (dd < radius && n.state !== 'knocked' && !n.flying) { n.threat = [...pos]; n.filmT = 0; n.act = 'walk'; n.crossing = null; if (n.seated) { n.seated = false; if (n.bench && n.bench.taken === n) n.bench.taken = null; n.bench = null; }
      if (dd < 6 && Math.random() < 0.35) n.cowerT = 1.5 + Math.random() * 1.5; else n.fleeT = 4 + Math.random() * 3; if (dd > 5 && Math.random() < 0.3) n.willCall = true;
      if (!shout && Math.random() < 0.6) { shout = true; this.bubble(n, ['AAAH!', 'MONKEY!', 'Somebody DO something!', 'Not again!', 'Run!'][Math.floor(Math.random() * 5)], 0.9); } } } }
  stink(pos, radius) { for (const n of this.peds) if (n.dist(pos) < radius) { n.panicT = 5; } for (const o of this.ac) if (o.dist(pos) < radius) o.stun = Math.max(o.stun, 3); }
  // ---------------------------------------------------------------- Animal Control dispatch
  updateAC(dt) {
    const g = this.g, S = g.systems, p = g.player, lvl = S.captureLevel;
    if (lvl <= 0) { for (const o of this.ac) if (o.dist(p.pos) > 40) o.alive = false; for (const d of this.drones) d.alive = false; return; }
    const want = [0, 2, 4, 6, 8, 11][lvl]; const wantDrones = lvl >= 3 ? (lvl >= 5 ? 3 : lvl - 2) : 0;
    this.acSpawnT -= dt;
    if (this.ac.length < want && this.acSpawnT <= 0) { this.acSpawnT = lvl >= 4 ? 2.5 : 4.5; g.vehicles.dispatchVan(lvl); }
    if (g.interiors && g.interiors.inside) { for (const d of this.drones) d.alive = false; this.droneT = 6; }
    this.droneT -= dt; if (this.drones.length < wantDrones && this.droneT <= 0 && !(g.interiors && g.interiors.inside)) { this.droneT = 6; const a = Math.random() * TAU; this.spawnDrone([p.pos[0] + Math.cos(a) * 30, p.pos[1], p.pos[2] + Math.sin(a) * 30]); g.ui.toast('Dart drone inbound!'); }
    // line of sight / losing them
    let seen = false; for (const o of this.ac) if (o.alive && o.dist(p.pos) < (p.blend ? 6 : 45) && o.state !== 'knocked') seen = true;
    for (const d of this.drones) if (d.alive && Math.hypot(d.pos[0] - p.pos[0], d.pos[2] - p.pos[2]) < 60) seen = true;
    for (const v of g.vehicles.list) if (v.ac && v.alive && !v.parkedAC && Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]) < (v.unloaded ? 50 : 220) && !v.wrecked) seen = true;
    S.seenByAC = seen;
  }
  updateOfficer(o, dt) {
    const g = this.g, p = g.player, S = g.systems; o.t += dt; const d = o.dist(p.pos);
    if (o.knock > 0) { o.knock -= dt; o.state = 'knocked'; if (o.knock <= 0) o.state = 'chase'; this.animHuman(o, dt, 0); return; }
    if (o.stun > 0) { o.stun -= dt; o.state = o.staggered ? 'stagger' : 'stunned'; if (o.stun <= 0) o.staggered = false; this.animHuman(o, dt, 0); return; }
    if (o.blind > 0) { o.blind -= dt; o.state = 'blind'; o.move(dt, [Math.sin(o.t * 3), 0, Math.cos(o.t * 2)], 1.5); this.animHuman(o, dt, 1.5); return; }
    const above = p.pos[1] - o.pos[1];
    if (o.lasso) { // holding the pole on the monkey
      o.state = 'hold'; o.yaw = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]); if (d > 3.5 || above > 1.5 || p.vehicle) { o.lasso = null; if (p.lassoed === o) p.lassoed = null; }
      this.animHuman(o, dt, 0); return; }
    // the monkey is sitting in a car that isn't going anywhere: run to the driver's door and drag it out
    const car = p.vehicle;
    if (car && !car.remote && S.captureLevel >= 1 && p.captured <= 0 && Math.abs(car.speed) < 3.2 && d < 30 && Math.abs(car.pos[1] - o.pos[1]) < 2.2 && !car.spec.boat && !car.submerged && !(car.spec.fly && car.air)) {
      const f = car.fwd, side = car.spec.wid + 0.75, door = [car.pos[0] + f[2] * side, 0, car.pos[2] - f[0] * side], dd = Math.hypot(o.pos[0] - door[0], o.pos[2] - door[2]);
      if (dd > 1.4) { o.state = 'chase'; o.steer(dt, door, o.ac === 'containment' ? 4.6 : 4.0); this.animHuman(o, dt, 4.0);
        if (!o.saidCar && dd < 12) { o.saidCar = true; this.bubble(o, ['Out of the car!', 'Hands where I can see them!', 'Step out of the vehicle, primate!'][Math.floor(Math.random() * 3)], 1.6); } return; }
      o.state = 'hold'; o.yaw = Math.atan2(car.pos[0] - o.pos[0], car.pos[2] - o.pos[2]);
      if (!(p.carGrab > 0.02)) { g.ui.toast(`${o.name} is yanking your door open! DRIVE!`, 2); g.audio.play('alert'); }
      p.carGrab = Math.min(1, (p.carGrab || 0) + dt / (o.ac === 'containment' ? 1.5 : 2.3)); p.carGrabT = g.time; p.carGrabBy = o;
      if (p.carGrab >= 1) { p.carGrab = 0; p.carGrabBy = null; g.vehicles.exit(); p.stunT = Math.max(p.stunT, 0.8); p.vel = [0, 0, 0]; p.capture = Math.min(100, p.capture + 30); o.lasso = p; p.lassoed = o; p.struggle = 0; g.cam.shake = 0.4; g.audio.play('crash', 0.5);
        g.ui.toast(`Dragged out of the ${car.name}! Mash Space / click to break free`, 3); S.stats['dragged from cars'] = (S.stats['dragged from cars'] || 0) + 1; }
      this.animHuman(o, dt, 0); return; }
    if (p.vehicle || (p.blend && d > 6) || p.captured > 0) { // lost interest: patrol slowly
      o.state = 'search'; if (!o.target || o.dist(o.target) < 2) o.target = [p.pos[0] + (Math.random() - 0.5) * 30, 0, p.pos[2] + (Math.random() - 0.5) * 30]; o.steer(dt, o.target, 2.2); this.animHuman(o, dt, 2.2); return; }
    o.state = 'chase'; o.cd -= dt;
    const reach = o.tool === 'net' ? 14 : 2.3;
    if (o.tool === 'net' && d < reach && d > 4 && o.cd <= 0 && above < 4) { o.cd = 4.5; o.yaw = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]); g.combat.fireNet(o, p); this.animHuman(o, dt, 0); return; }
    // the catch pole: one officer at a time winds up (a red flash says when), the rest circle and wait their turn
    if (o.windT > 0) { o.windT -= dt; o.state = 'windup'; o.yaw = angleLerp(o.yaw, Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]), 1 - Math.exp(-8 * dt)); this.animHuman(o, dt, 0);
      if (o.windT <= 0) { o.cd = 2.0 + Math.random(); if (this.attackToken === o) this.attackToken = null; const late = g.time - (p.lastDashAt || -9);
        if (late < 0.3 && d < 3.4) { p.counterT = 1.3; g.slowMo = 0.7; p.addFlow(14, 'PERFECT DODGE'); g.audio.play('whoosh'); o.stun = 1.0; this.bubble(o, 'Whoa—!', 0.5); }
        else if (d < 2.6 && above < 1.6 && p.dashT <= 0 && (p.rollT || 0) <= 0 && !p.lassoed && p.netT <= 0 && p.state !== 'climb') { o.lasso = p; p.lassoed = o; p.struggle = 0; g.ui.toast(`${o.name} got the catch pole on you! Mash Space / click to break free`, 2.5); g.audio.play('alert'); }
        else { o.stun = 0.7; g.audio.play('whoosh', 0.4); } }
      return; }
    if (o.tool === 'pole' && d < 3.0 && above < 1.6 && above > -2 && o.cd <= 0 && !p.lassoed && p.netT <= 0 && !p.swing && p.state !== 'climb' && (!this.attackToken || this.attackToken === o || !this.attackToken.alive || this.attackToken.knock > 0)) { this.attackToken = o; o.windT = o.ac === 'containment' ? 0.5 : 0.65; g.audio.play('grab', 0.4); this.animHuman(o, dt, 0); return; }
    if (this.attackToken && this.attackToken !== o && this.attackToken.alive && d < 7 && o.tool !== 'net') { o.ringA = o.ringA ?? Math.random() * TAU; o.ringA += dt * 0.35; const tp = [p.pos[0] + Math.sin(o.ringA) * 4, 0, p.pos[2] + Math.cos(o.ringA) * 4];   // circle, waiting for an opening
      o.steer(dt, tp, 2.4); o.yaw = angleLerp(o.yaw, Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]), 1 - Math.exp(-6 * dt)); o.state = 'chase'; this.animHuman(o, dt, 2.4); return; }
    if (above > 3 && d < 8) { // can't climb: wait below and call it in
      o.state = 'wait'; o.yaw = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]); if (Math.random() < dt * 0.08) g.ui.say(o.name, ['Get down from there, you little... primate!', 'Requesting a drone at my position.', 'He went up. They always go up.', 'I did NOT sign up for this.'][Math.floor(Math.random() * 4)], 2.5); this.animHuman(o, dt, 0); return; }
    const sp = o.speed * (S.captureLevel >= 4 ? 1.08 : 1) * (p.tranq > 0 ? 1.1 : 1);
    o.steer(dt, p.pos, sp); this.animHuman(o, dt, sp);
    if (d > 170) o.alive = false;
  }
  updateGoon(o, dt) { const g = this.g, p = g.player, S = g.systems; o.t += dt; const d = o.dist(p.pos);
    if (o.knock > 0) { o.knock -= dt; o.state = 'knocked'; if (o.knock <= 0) o.state = 'chase'; this.animHuman(o, dt, 0); return; }
    if (o.stun > 0) { o.stun -= dt; this.animHuman(o, dt, 0); return; }
    if (o.lasso) { o.state = 'hold'; o.yaw = Math.atan2(p.pos[0] - o.pos[0], p.pos[2] - o.pos[2]); if (d > 3.5 || p.pos[1] - o.pos[1] > 1.5) { o.lasso = null; if (p.lassoed === o) p.lassoed = null; } this.animHuman(o, dt, 0); return; }
    const b = o.base; const bd = Math.hypot(b.x - o.pos[0], b.z - o.pos[2]);
    if (d < 12 && p.pos[1] - o.pos[1] < 2) { o.cd -= dt; if (d < 2.3 && o.cd <= 0 && !p.lassoed) { o.cd = 2.5; if (Math.random() < 0.6) { o.lasso = p; p.lassoed = o; p.struggle = 0; g.ui.toast('RetrievCo has you! Break free!'); } } o.steer(dt, p.pos, o.speed); this.animHuman(o, dt, o.speed); }
    else if (bd > 3) { o.steer(dt, [b.x, 0, b.z], 4); this.animHuman(o, dt, 4); }
    else { o.state = 'search'; o.searchT = (o.searchT || 0) + dt; this.animHuman(o, dt, 0); if (o.searchT > 12) { S.goonsFound(b); o.alive = false; } }
    if (o.t > 240) o.alive = false; }
  updateDrone(d, dt) { const g = this.g, p = g.player; d.t += dt; d.rot += dt * 40; d.ang += dt * 0.6; const R = 7, ty = p.pos[1] + 6.5 + Math.sin(d.t) * 0.5;
    const tx = p.pos[0] + Math.cos(d.ang) * R, tz = p.pos[2] + Math.sin(d.ang) * R; d.pos[0] = smooth(d.pos[0], tx, dt, 2); d.pos[2] = smooth(d.pos[2], tz, dt, 2); d.pos[1] = smooth(d.pos[1], ty, dt, 2);
    d.yaw = Math.atan2(p.pos[0] - d.pos[0], p.pos[2] - d.pos[2]); d.cd -= dt; const dist = V3.dist(d.pos, p.pos);
    if (d.cd <= 0 && dist < 18 && !p.vehicle && !p.blend) { d.cd = 3.2; /* drones spot you, they don't shoot (justice.js) */ }
    if (d.hp <= 0) { d.alive = false; g.combat.boom(d.pos, 1.0); g.ui.toast('Drone down!'); g.player.addFlow(10, 'DRONE KILL'); g.systems.stats['drones downed']++; }
    if (g.systems.captureLevel < 3) d.alive = false; }
  updateAnimal(a, dt) { const g = this.g, p = g.player, r = a.rig; a.t += dt; const d = a.dist(p.pos); r.resetTargets();
    if (a.pet && g.features) g.features.petUpdate(a, dt, d);
    else if (a.wander) { if (a.flock && d < 4 && !a.flying) { a.flying = 6; a.vel = V3.norm([a.pos[0] - p.pos[0], 0, a.pos[2] - p.pos[2]]); g.audio.play(a.faction === 'seagull' ? 'bark' : 'coo', 0.3); g.player.addFlow(1, 'FLUSHED'); }
      if (a.flying > 0) { a.flying -= dt; a.pos[0] += a.vel[0] * 7 * dt; a.pos[2] += a.vel[2] * 7 * dt; a.pos[1] += (a.flying > 3 ? 3 : -2) * dt; const gy = terrainH(a.pos[0], a.pos[2]); if (a.pos[1] < gy) a.pos[1] = gy; a.yaw = Math.atan2(a.vel[0], a.vel[2]); const f = Math.sin(a.t * 30); r.set('body', 0, 0, 0); r.add('body', -0.3, 0, f * 0.15); if (a.flying <= 0) a.pos[1] = gy; }
      else { if (!a.target || a.dist(a.target) < 0.5 || Math.random() < dt * 0.1) a.target = [a.home ? a.home[0] + (Math.random() - 0.5) * 16 : a.pos[0] + (Math.random() - 0.5) * 10, 0, a.home ? a.home[1] + (Math.random() - 0.5) * 16 : a.pos[2] + (Math.random() - 0.5) * 10];
        if (Math.sin(a.t * 0.5 + a.phase) > 0) { const L = a.steer(dt, a.target, a.faction === 'dog' ? 2.2 : 1.0); a.walking = L > 0.5; } else a.walking = false; }
      if (a.faction === 'dog' && d < 8 && Math.random() < dt * 0.3) g.audio.play('bark', 0.3); }
    else { if (d < 5) a.yaw = angleLerp(a.yaw, Math.atan2(p.pos[0] - a.pos[0], p.pos[2] - a.pos[2]), 1 - Math.exp(-4 * dt)); }
    // tiny animal animation
    const ph = a.t * (a.walking ? 10 : 1.5) + a.phase;
    r.set('head', Math.sin(ph * 0.7) * 0.1 + (d < 5 && !a.wander ? -0.15 : 0), Math.sin(ph * 0.4) * 0.3, 0); r.set('tail', 0, 0, Math.sin(ph * (a.faction === 'dog' && d < 6 ? 6 : 1.3)) * 0.5);
    r.trans[r.bone('body') * 3 + 1] = a.walking ? Math.abs(Math.sin(ph)) * 0.03 : Math.sin(ph) * 0.005;
    if (a.faction === 'gator' && d < 4 && Math.sin(a.t * 2) > 0.9) r.set('head', 0.3, 0, 0);
    r.pos = [...a.pos]; r.yaw = a.yaw; r.update(dt); }
  // ---------------------------------------------------------------- human animation
  // procedural human animation. Rig conventions: -x swings an arm or thigh forward, +x on a shin bends the knee,
  // -x on a forearm bends the elbow, +x on the torso / head leans forward
  animHuman(n, dt, speed) { const r = n.rig; r.resetTargets(); const t = n.t; const stride = n.stride || 0.6;
    const G = this.gaitStyle(n), L = (speed > 2.6 ? 2.35 : 1.32 + Math.max(0, speed - 1.3) * 0.35) * G.len * (n.scale || 1);
    n._pdt = dt; n.phase += dt * Math.PI * 2 * Math.max(0.45, speed) / L;      // one stride (two steps) per L metres: about 1.8 steps a second at a walk, 3 at a run
    const ph = n.phase; let tilt = 0, roll = 0, pelv = 0; const P = r.bone('pelvis') * 3 + 1, look = n.look || [0, 0];
    const head = (x, y) => r.set('head', x + look[1], y + look[0] * 0.8, 0), arms = (l, rr, fl, fr) => { r.set('uarm_l', l, 0, 0.14); r.set('uarm_r', rr, 0, -0.14); r.set('farm_l', fl, 0, 0); r.set('farm_r', fr, 0, 0); };
    const st = n.state;
    if (st === 'knocked') { tilt = 1.5; pelv = -0.72; arms(-0.4, -0.2, -0.3, -0.5); r.set('uarm_l', -0.4, 0, 1.1); r.set('uarm_r', -0.2, 0, -1.0); r.set('thigh_l', -0.3, 0, 0.3); r.set('thigh_r', -0.1, 0, -0.25); r.set('shin_l', 0.5, 0, 0); r.set('head', 0.3, 0.4, 0);
      if (n.flying) { tilt = 1.5 + Math.sin(n.spin) * 0.8; roll = Math.cos(n.spin) * 1.2; pelv = -0.3; r.set('uarm_l', -2.4, 0, 0.8); r.set('uarm_r', -2.2, 0, -0.9); r.set('thigh_l', -1.0, 0, 0.4); r.set('shin_l', 1.2, 0, 0); } }
    else if (st === 'stunned' || st === 'blind') { const w = Math.sin(t * 8) * 0.2; r.set('head', w, w * 2, 0); r.set('uarm_l', -1.2, 0, 0.4 + w); r.set('uarm_r', -1.2, 0, -0.4 - w); r.set('farm_l', -1.6, 0, 0); r.set('farm_r', -1.6, 0, 0); tilt = w * 0.3; }
    else if (st === 'windup') { tilt = -0.12; r.set('uarm_r', -2.5, 0, -0.35); r.set('farm_r', -1.1, 0, 0); r.set('uarm_l', -1.6, 0, 0.3); r.set('farm_l', -1.0, 0, 0); r.set('torso', -0.15, -0.4, 0); r.set('thigh_r', 0.3, 0, -0.1); r.set('thigh_l', -0.4, 0, 0.1); r.set('shin_l', 0.4, 0, 0); }
    else if (st === 'stagger') { tilt = -0.3; r.set('uarm_l', -0.6, 0, 0.9); r.set('uarm_r', -0.6, 0, -0.9); r.set('head', -0.4, 0.3, 0); r.set('thigh_l', -0.4, 0, 0.1); r.set('shin_l', 0.5, 0, 0); }
    else if (st === 'hold') { r.set('uarm_l', -1.3, 0, 0.1); r.set('uarm_r', -1.0, 0, -0.1); r.set('farm_l', -0.4, 0, 0); r.set('farm_r', -0.9, 0, 0); r.set('thigh_l', -0.5, 0, 0.2); r.set('shin_l', 0.6, 0, 0); tilt = 0.25; }
    else if (st === 'wait') { r.set('uarm_r', -2.8, 0, -0.3); r.set('farm_r', -0.4, 0, 0); r.set('head', -0.5, 0, 0); r.set('uarm_l', 0.1 + Math.sin(t * 2) * 0.05, 0, 0.2); }
    else if (st === 'cower') { pelv = -0.42; tilt = 0.55; r.set('thigh_l', -1.3, 0, 0.3); r.set('thigh_r', -1.3, 0, -0.3); r.set('shin_l', 1.9, 0, 0); r.set('shin_r', 1.9, 0, 0); r.set('uarm_l', -2.6, 0, 0.3); r.set('uarm_r', -2.6, 0, -0.3); r.set('farm_l', -1.9, 0, 0); r.set('farm_r', -1.9, 0, 0); r.set('head', 0.6, Math.sin(t * 9) * 0.1, 0); }
    else if (st === 'sit') { pelv = -0.46; r.set('thigh_l', -1.5, 0, 0.1); r.set('thigh_r', -1.5, 0, -0.1); r.set('shin_l', 1.5, 0, 0); r.set('shin_r', 1.5, 0, 0); r.set('torso', -0.08 + Math.sin(t * 1.4) * 0.015, 0, 0);
      arms(-0.5, -0.45, -0.7, -0.8); head(0.1 + Math.sin(t * 0.3) * 0.15, Math.sin(t * 0.21) * 0.5); }
    else if (st === 'call') { arms(0.05, -0.5, -0.2, -2.5); r.set('uarm_r', -0.5, 0, -0.55); head(0.15, 0); r.set('torso', 0, Math.sin(t * 0.8) * 0.15, 0); r.set('thigh_l', -0.08, 0, 0.08); pelv = -0.01; }
    else if (st === 'film') { arms(-1.25, -1.25, -1.15, -1.15); r.set('uarm_l', -1.25, 0, 0.32); r.set('uarm_r', -1.25, 0, -0.32); head(0.1, 0); }
    else if (st === 'chat') { const g1 = Math.sin(t * 2.3 + n.phase), g2 = Math.sin(t * 1.7); arms(-0.3 - Math.max(0, g1) * 0.6, -0.15 - Math.max(0, g2) * 0.5, -0.9 - g1 * 0.3, -0.7 - g2 * 0.4); head(Math.sin(t * 1.1) * 0.08, Math.sin(t * 0.5) * 0.15); r.set('torso', 0, Math.sin(t * 0.6) * 0.06, Math.sin(t * 0.4) * 0.03); r.set('thigh_l', -0.06, 0, 0.1); pelv = Math.sin(t * 0.4) * 0.01; }
    else if (st === 'idle') { const k = Math.floor((n.seed ?? (n.seed = Math.random() * 3)) % 3);
      if (k === 0) { arms(-0.45, -0.45, -1.7, -1.7); r.set('uarm_l', -0.45, 0, 0.35); r.set('uarm_r', -0.45, 0, -0.35); }        // arms crossed
      else if (k === 1) { arms(0.1, 0.1, -1.3, -1.3); r.set('uarm_l', 0.15, 0, 0.55); r.set('uarm_r', 0.15, 0, -0.55); }        // hands on hips
      else { arms(0.05, -0.55, -0.2, -1.6); if (Math.sin(t * 0.5) > 0.6) r.set('head', 0.5, 0, 0); }                         // checks a watch now and then
      head(Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.33) * 0.6); r.set('torso', Math.sin(t * 1.5) * 0.015, 0, 0); r.set('thigh_r', -0.05, 0, -0.12); pelv = -0.01; }
    else if (st === 'dodge') { tilt = -0.25; arms(-1.6, -1.6, -0.6, -0.6); r.set('uarm_l', -1.6, 0, 0.6); r.set('uarm_r', -1.6, 0, -0.6); r.set('thigh_l', -0.7, 0, 0.2); r.set('shin_l', 0.9, 0, 0); r.set('head', -0.3, 0, 0); }
    else if (speed > 0.3) { this.gaitHuman(n, r, ph, speed, st, t, head); tilt = n._g.tilt; roll = n._g.roll; pelv = n._g.pelv; }
    else { this.standHuman(n, r, t, head); pelv = n._g.pelv; roll = n._g.roll; }
    r.trans[P] = pelv; r.pos = [...n.pos]; r.yaw = n.yaw; r.tilt = smooth(r.tilt, tilt, dt, n.flying ? 30 : 8); r.roll = smooth(r.roll || 0, roll, dt, n.flying ? 30 : 8); r.update(dt); }
  // ---------------------------------------------------------------- how a person walks
  // Everyone gets a style: stride, arm swing, bounce, hip sway, posture, how far the feet turn out.
  gaitStyle(n) { if (n._gs) return n._gs; const R = Math.random; n._g = { tilt: 0, roll: 0, pelv: 0 };
    return (n._gs = { len: 0.92 + R() * 0.16, arm: (n.swing || 0.7) * (0.8 + R() * 0.5), bounce: 0.7 + R() * 0.6, hip: 0.4 + R() * 1.2, out: 0.04 + R() * 0.1, elbow: 0.15 + R() * 0.25, lean: R() * 0.05, shift: R() * 6.28, rest: R() < 0.5 ? 'l' : 'r', fidget: 4 + R() * 6 }); }
  // A real walk cycle (left leg at phase ph, right at ph + pi): the hip swings further forward than back; the knee stays
  // nearly straight through stance (a little give at heel strike) and folds about 60 degrees just after toe-off; the foot
  // lands toes-up, rolls flat, then pushes off toes-down. The pelvis rises over the standing leg, turns with the swinging
  // leg and drops on the swing side; the shoulders turn the other way and the head steadies itself against all of it.
  // Running: longer reach, the heel kicks up high, arms pump bent at 90 degrees, a lean into the pace and into turns.
  gaitHuman(n, r, ph, speed, st, t, head) { const G = this.gaitStyle(n), O = n._g, run = clamp((speed - 2.2) / 1.2, 0, 1), walk = 1 - run, sc = clamp(speed / 1.4, 0.55, 1.15);
    const hipA = (0.34 * sc) * walk + 0.68 * run, hipB = 0.06 * walk + 0.12 * run;
    const leg = (sd, p) => { const sn = Math.sin(p), cs = Math.cos(p);
      const hip = hipA * sn + hipB;                                                                                // + = thigh forward
      const swingK = Math.pow(Math.max(0, Math.cos(p + 0.55)), 1.4) * (0.95 * walk + 1.85 * run);                     // knee fold just after toe-off
      const loadK = Math.pow(Math.max(0, Math.cos(p - 2.0)), 2) * (0.16 * walk + 0.4 * run);                         // give at heel strike / mid-stance
      const knee = 0.06 + swingK + loadK;
      const push = Math.pow(Math.max(0, Math.cos(p + 1.25)), 3) * (0.5 * walk + 0.7 * run), heel = Math.pow(Math.max(0, Math.cos(p - 1.45)), 4) * 0.22 * walk;
      const k = sd === 'l' ? 1 : -1;
      r.set('thigh_' + sd, -hip, k * G.out * 0.5, 0.04 * k); r.set('shin_' + sd, knee, 0, 0);
      r.set('foot_' + sd, (hip - knee) * 0.92 + push - heel, 0, 0); return hip; };          /* sole kept level against hip + knee, then heel strike and push-off */
    const hl = leg('l', ph), hr = leg('r', ph + Math.PI);
    // pelvis: up over the standing leg (twice a stride), turning with the legs, dropping toward the swing side
    const s1 = Math.sin(ph), c2 = Math.cos(ph * 2);
    O.pelv = (walk * (0.022 * G.bounce * c2 - 0.012) + run * (-0.035 * c2 * G.bounce - 0.03)) * sc;
    const pYaw = s1 * (0.09 * walk + 0.12 * run) * G.hip, pRoll = Math.cos(ph) * 0.045 * G.hip * walk;
    r.set('pelvis', 0, pYaw, pRoll);
    const lean = (0.035 + G.lean) * walk + 0.2 * run + (n.slouch || 0) * 0.5;
    r.set('torso', (n.slouch || 0) + 0.02 * run * c2, -pYaw * 2.1, -pRoll * 0.8);
    // arms: opposite to the legs, a beat behind them; the elbow bends more as the arm comes forward
    const aA = (0.3 * walk * sc + 0.62 * run) * G.arm, el = G.elbow * walk + 1.45 * run;
    for (const [sd, hip, k] of [['l', hl, 1], ['r', hr, -1]]) { const lag = Math.sin((sd === 'l' ? ph : ph + Math.PI) - 0.25);
      const sw = -lag * aA; r.set('uarm_' + sd, sw, 0, (0.1 + 0.05 * run) * k); r.set('farm_' + sd, -el - Math.max(0, -sw) * (0.55 * walk + 0.35 * run), 0, 0); r.set('hand_' + sd, -0.1 - 0.15 * run, 0, 0); }
    // lean into turns at a run; the head stays level and looks where it's going (or at the phone)
    const turn = clamp(wrapAngle(n.yaw - (n._py ?? n.yaw)) / Math.max(1e-3, n._pdt || 0.016), -3, 3); n._py = n.yaw;
    O.tilt = lean; O.roll = -turn * 0.05 * run;
    head(-lean * 0.75 + (st === 'phone' ? 0.45 : 0) + c2 * 0.015 * walk, (st === 'phone' ? 0 : Math.sin(t * 0.37) * 0.12) + pYaw * 1.2);
    if (st === 'phone') { r.set('uarm_r', -0.9, 0, -0.25); r.set('farm_r', -1.6, 0, 0); r.set('hand_r', -0.3, 0, 0); r.set('uarm_l', -Math.sin(ph) * aA * 0.5, 0, 0.12); }
    if (n.tool === 'pole' && n.kind !== 'ped') { r.set('uarm_r', -0.9, 0, -0.2); r.set('farm_r', -0.8, 0, 0); }
    if (n.tool === 'net') { r.set('uarm_r', -1.2, 0, -0.2); r.set('farm_r', -1.0, 0, 0); r.set('uarm_l', -1.0, 0, 0.5); r.set('farm_l', -1.4, 0, 0); } }
  // Standing: nobody stands still. Weight sits on one leg with the other knee relaxed and swaps every few seconds,
  // the hips sway a little, they breathe, and look about.
  standHuman(n, r, t, head) { const G = this.gaitStyle(n), O = n._g; const per = G.fidget, w = Math.sin(t * Math.PI * 2 / (per * 2) + G.shift), side = w > 0 ? 1 : -1, k = Math.min(1, Math.abs(w) * 3);
    const breath = Math.sin(t * 1.6 + G.shift) * 0.018;
    r.set('pelvis', 0, side * 0.05 * k, side * 0.06 * k); O.roll = 0; O.pelv = -0.012 * k;
    const relaxed = side > 0 ? 'r' : 'l', loaded = side > 0 ? 'l' : 'r';
    r.set('thigh_' + relaxed, -0.12 * k, 0, 0); r.set('shin_' + relaxed, 0.28 * k, 0, 0); r.set('foot_' + relaxed, -0.12 * k, 0, 0); r.set('thigh_' + loaded, 0.02, 0, 0); r.set('shin_' + loaded, 0.03, 0, 0);
    r.set('torso', breath - 0.01, -side * 0.04 * k, -side * 0.05 * k);
    head(Math.sin(t * 0.7) * 0.04 + breath, Math.sin(t * 0.4 + G.shift) * 0.3);
    r.set('uarm_l', 0.04 + breath * 0.5, 0, 0.1 + breath); r.set('uarm_r', 0.04 + breath * 0.5, 0, -0.1 - breath); r.set('farm_l', -0.22, 0, 0); r.set('farm_r', -0.22, 0, 0);
    if (n.tool === 'pole') { r.set('uarm_r', -0.6, 0, -0.2); r.set('farm_r', -0.9, 0, 0); } }
  // ---------------------------------------------------------------- draw
  draw(R) { const W = this.g.W; const pp = this.g.player.pos; const P = this.g.player;
    if (P.netT > 0) { const M = M4.trs([pp[0], pp[1] + 0.9, pp[2]], P.anim.t * 2, 0.7); const Rm = M4.rotXYZ(Math.sin(P.anim.t * 20) * 0.1, 0, Math.cos(P.anim.t * 17) * 0.1); M4.mul(M, Rm, M); R.push(W.meshes.net, M, [1, 0.9, 0.3, 0.3]); }
    const py = pp[1]; for (const n of this.peds) if (Math.abs(n.pos[1] - py) < 60) n.rig.draw(R);
    const camY = this.g.cam.yaw; for (const o of this.ac) if (o.alive && Math.abs(o.pos[1] - py) < 60) { o.rig.draw(R); this.drawTool(R, o); if (o.windT > 0 && this.g.vehicles.lamp) { const h = o.rig.jointPos('head'); R.push(this.g.vehicles.lamp[2], M4.trs([h[0], h[1] + 0.55, h[2]], camY, 2.2 + Math.sin(this.g.time * 30) * 0.3), null, null, 1); } }
    for (const o of this.goons) if (o.alive) { o.rig.draw(R); this.drawTool(R, o); }
    for (const a of this.animals) if (a.dist(pp) < 160) a.rig.draw(R);
    for (const d of this.drones) if (d.alive) { const M = M4.trs([d.pos[0], d.pos[1] - 0.5, d.pos[2]], d.yaw, 1); R.push(W.meshes.drone, M); const rot = W.meshes.rotor; for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const q = M4.xformP(M, [sx * 0.5, 0.6, sz * 0.5]); R.push(rot, M4.trs(q, d.rot + sx * sz, 1)); } } }
  drawTool(R, o) { const W = this.g.W; const h = o.rig.jointPos('hand_r'); const m = o.tool === 'net' ? W.meshes.netlauncher : W.meshes.catchpole; if (!m) return;
    const M = M4.trs(h, o.yaw, 1);
    if (o.tool === 'pole') { let pitch = -1.25; if (o.lasso) { const p = this.g.player.pos; const d = Math.hypot(p[0] - h[0], p[2] - h[2]); pitch = -Math.atan2(d, p[1] + 0.9 - h[1]); } const Rm = M4.rotXYZ(pitch, 0, 0); M4.mul(M, Rm, M); M[13] -= 0.05; }
    else { M[13] -= 0.15; } R.push(m, M); }
  // all living hostiles + peds near a point
  targetsNear(pos, r) { const out = []; for (const l of [this.peds, this.ac, this.goons]) for (const n of l) if (n.alive && n.dist(pos) < r && n.state !== 'knocked') out.push(n); return out; }
}

// ============================================================================ combat: projectiles, thrown things, nets, darts, melee resolution
class Combat {
  constructor(game) { this.g = game; this.projs = []; this.thrown = []; this.fx = []; this.booms = []; }
  nearestTarget(pos, r, yaw) { const ts = this.g.npcs.targetsNear(pos, r).concat(this.g.npcs.drones.filter(d => d.alive && V3.dist(d.pos, pos) < r + 2).map(d => ({ pos: d.pos, drone: d, dist: () => V3.dist(d.pos, pos) }))); let best = null, bd = 1e9;
    for (const t of ts) { const d = V3.sub(t.pos, pos); const L = Math.hypot(d[0], d[2]) || 1; const ang = Math.acos(clamp((d[0] / L) * Math.sin(yaw) + (d[2] / L) * Math.cos(yaw), -1, 1)); if (ang > 1.6) continue; const sc = L + ang; if (sc < bd) { bd = sc; best = t; } } return best; }
  meleeHit(p, m) { const g = this.g, r = m.kind === 'whip' ? (g.skills.has('me_whip') ? 4 : 2.8) : m.kind === 'finisher' ? 2.2 : 2.3; let hit = 0;
    if (m.kind === 'finisher') { for (const l of [g.npcs.ac, g.npcs.goons, g.npcs.peds]) for (const t of l) if (t.alive && t.state === 'knocked' && t.dist(p.pos) < r) { t.knock = Math.max(t.knock, 14) + 1; t.hp = t.maxHp || 1; this.hitFx([t.pos[0], t.pos[1] + 0.4, t.pos[2]]); hit++; p.addFlow(12, 'TAKEDOWN'); if (t.kind === 'ac') g.systems.stats['officers floored']++; break; } }
    const ts = m.kind === 'finisher' ? [] : g.npcs.targetsNear(p.pos, r);
    const heavy = g.skills.has('me_heavy') ? 1 : 0, dmg = { jab: 1, hook: 1, whip: 2, counter: 4, dive: 3 }[m.kind] || 1;
    for (const t of ts) { if (m.kind !== 'whip') { const d = V3.sub(t.pos, p.pos); const L = Math.hypot(d[0], d[2]) || 1; if ((d[0] / L) * Math.sin(p.yaw) + (d[2] / L) * Math.cos(p.yaw) < 0.2) continue; }
      // from behind, and they didn't know you were there: lights out, quietly
      const behind = Math.abs(wrapAngle(Math.atan2(p.pos[0] - t.pos[0], p.pos[2] - t.pos[2]) - t.yaw)) > 2.0, unaware = t.guard ? !t.guard.alert : t.kind === 'ac' ? (t.state === 'search') : false;
      if (behind && unaware) { t.knockDown(12, p.pos); t.silent = true; this.hitFx([t.pos[0], t.pos[1] + 1.2, t.pos[2]]); p.addFlow(15, 'SNEAK TAKEDOWN'); g.hitStop = 0.08; hit++; if (t.kind === 'ac') g.systems.stats['officers floored']++; continue; }
      t.hp = (t.hp ?? 1) - dmg - heavy;
      if (t.hp > 0 && t.kind !== 'ped') { t.stun = Math.max(t.stun, 0.45 + dmg * 0.1); t.staggered = true; t.windT = 0; const d = V3.sub(t.pos, p.pos), L = Math.hypot(d[0], d[2]) || 1; t.pos[0] += d[0] / L * 0.7; t.pos[2] += d[2] / L * 0.7; this.hitFx([t.pos[0], t.pos[1] + 1.4, t.pos[2]]); if (Math.random() < 0.3) g.npcs.bubble(t, ['Oof!', 'Hey!', 'Ow, my pride!'][Math.floor(Math.random() * 3)], 0.4); hit++; continue; }
      this.hitNPC(t, (3 + heavy) * (m.kind === 'whip' ? 1.3 : 1) * (m.kind === 'counter' ? 1.6 : 1), p.pos); t.hp = t.maxHp || 1; hit++; }
    for (const d of g.npcs.drones) if (d.alive && V3.dist(d.pos, p.pos) < 2.5) { d.hp -= 1; hit++; this.hitFx(d.pos); }
    for (const v of g.vehicles.list) if (v.alive && !v.player && Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]) < 3.2) { v.dent(1, p.pos); hit++; }
    if (g.online && m.kind !== 'finisher') hit += g.online.melee(p, r); if (!hit && g.destruct && g.destruct.melee(p, m.kind === 'finisher' ? 'finisher' : m.kind === 'counter' ? 'kick' : 'punch')) { hit++; this.hitFx([p.pos[0] + Math.sin(p.yaw) * 1.1, p.pos[1] + 1.1, p.pos[2] + Math.cos(p.yaw) * 1.1]); }
    if (g.props && m.kind !== 'finisher') hit += g.props.playerHit(p, m.kind === 'whip' ? r : 1.7, m.kind === 'whip' ? 9 : 7, m.kind === 'whip' ? null : [Math.sin(p.yaw), Math.cos(p.yaw)]);          // kick the cones about
    if (hit) { g.audio.play('hit'); p.addFlow(4 + hit * 2, m.kind === 'whip' ? 'TAIL WHIP' : m.kind === 'counter' ? 'COUNTER' : 'HIT'); g.cam.shake = 0.15 + (m.kind === 'counter' ? 0.15 : 0); g.hitStop = Math.max(g.hitStop || 0, m.kind === 'counter' || m.kind === 'whip' ? 0.09 : 0.05); } }
  diveLand(p) { const g = this.g; if (g.destruct) g.destruct.melee(p, 'dive'); const r = g.skills.has('me_dive') ? 4 : 2.6; const ts = g.npcs.targetsNear(p.pos, r); for (const t of ts) this.hitNPC(t, 4, p.pos); if (g.props) g.props.playerHit(p, r, 8); if (ts.length) { g.audio.play('hit'); p.addFlow(10 + ts.length * 3, 'DIVE KICK'); } this.boom(p.pos, 0.5); g.cam.shake = 0.3; p.melee = null; }
  hitNPC(t, secs, from) { const g = this.g; t.knockDown(secs, from); this.hitFx([t.pos[0], t.pos[1] + 1.2, t.pos[2]]);
    if (t.kind === 'ped' && t.guard && !t.guard.alert) { const I = g.interiors, seen = I && I.cur && I.cur.peds.some(o => o !== t && o.alive !== false && o.knock <= 0 && I.sees(o, 9, 1.2)); if (!seen) { g.systems.stats['officers floored']++; return; } if (I && I.cur) I.raiseAlarm('a guard went down in front of witnesses'); }
    if (t.kind === 'ped') { if (t.loot && !t.dropped) { t.dropped = true; g.systems.spawnDrop(t.loot, t.pos, t); } g.npcs.alarm(t.pos, 14, 'assault'); g.systems.raiseCapture(0.5, 'assault'); g.systems.stats['pedestrians flattened']++; }
    else { g.systems.stats['officers floored']++; }
  }
  hitFx(pos) { this.fx.push({ pos: [...pos], t: 0.35, kind: 'hit' }); }
  boom(pos, size) { this.booms.push({ pos: [...pos], t: 0.6, size }); this.g.audio.play('boom', size); if (this.g.destruct) this.g.destruct.blast(pos, size); }
  // slingshot
  fire(p, type) { const g = this.g, cam = g.cam; const A = g.systems.AMMO[type]; if (!A.inf) { if (!(g.systems.ammo[A.id] > 0)) { g.ui.toast('Out of ' + A.name + '. Craft more at a hideout.'); return; } g.systems.ammo[A.id]--; }
    const dir = cam.forward(); const o = p.handPos(); const sp = g.skills.has('sl_aim') ? 46 : 38; const spread = g.skills.has('sl_aim') ? 0.006 : 0.014;
    // aim at what the reticle points at: ray from the camera through the centre
    const hitT = g.W.raycast(cam.eye, dir, 80, p.tmp); const tgt = [cam.eye[0] + dir[0] * Math.min(hitT, 80), cam.eye[1] + dir[1] * Math.min(hitT, 80), cam.eye[2] + dir[2] * Math.min(hitT, 80)];
    const d = V3.norm(V3.sub(tgt, o)); d[0] += (Math.random() - 0.5) * spread; d[1] += (Math.random() - 0.5) * spread; d[2] += (Math.random() - 0.5) * spread;
    this.projs.push({ pos: [...o], vel: V3.scale(V3.norm(d), sp), kind: A.id, t: 0, owner: 'player', mesh: g.W.meshes[A.mesh] || null, scale: A.scale || 1, grav: 9 });
    g.audio.play('twang'); p.rig.anim && 0; g.systems.stats['shots fired']++; }
  fireNet(o, p) { const from = [o.pos[0], o.pos[1] + 1.3, o.pos[2]]; const to = [p.pos[0], p.pos[1] + 0.6, p.pos[2]]; const d = V3.sub(to, from); const L = V3.len(d); const t = L / 16; const vel = [d[0] / t, d[1] / t + 4.9 * t, d[2] / t];
    this.projs.push({ pos: from, vel, kind: 'net', t: 0, owner: 'ac', mesh: this.g.W.meshes.net, scale: 0.4, grav: 9.8 }); this.g.audio.play('net'); }
  fireDart(dr, p) { const from = [...dr.pos]; const d = V3.sub([p.pos[0], p.pos[1] + 0.7, p.pos[2]], from); const L = V3.len(d) || 1; this.projs.push({ pos: from, vel: V3.scale(d, 28 / L), kind: 'dart', t: 0, owner: 'ac', mesh: this.g.W.meshes.dart, scale: 1.5, grav: 2 }); this.g.audio.play('dart'); }
  throwHeld(p) { const g = this.g, h = p.held; if (!h) return; p.held = null; const dir = g.cam.forward(); const o = p.handPos(); const sp = (g.skills.has('sl_arm') ? 22 : 16) + p.speed * 0.5;
    this.thrown.push({ pos: [o[0], o[1] + 0.2, o[2]], vel: [dir[0] * sp + p.vel[0] * 0.3, dir[1] * sp + 4, dir[2] * sp + p.vel[2] * 0.3], mesh: h.mesh, scale: h.scale || 1, t: 0, rot: 0, name: h.name, item: h.item, tint: h.tint, grav: 14, heavy: h.heavy });
    g.audio.play('whoosh'); p.addFlow(2, 'THROW'); g.systems.stats['things thrown']++; }
  update(dt, input) {
    const g = this.g, p = g.player, W = g.W, S = g.systems;
    // slingshot input
    if (!p.vehicle && p.captured <= 0 && p.netT <= 0 && !p.lassoed) {
      p.aiming = input.aim && p.state !== 'climb' && p.state !== 'swing' && p.state !== 'swim'; if (input.wheel) { p.ammoType = (p.ammoType + input.wheel + S.AMMO.length) % S.AMMO.length; g.ui.toast('Ammo: ' + S.AMMO[p.ammoType].name, 1); } if (input.num && input.num <= S.AMMO.length) { p.ammoType = input.num - 1; g.ui.toast('Ammo: ' + S.AMMO[p.ammoType].name, 1); }
      if (p.aiming && input.fire) { if (!p.fireCd || p.fireCd <= 0) { this.fire(p, p.ammoType); p.fireCd = g.skills.has('sl_aim') ? 0.28 : 0.42; } }
      else if (input.meleePressed && !p.aiming && !p.held) p.startMelee();
      if (p.fireCd > 0) p.fireCd -= dt;
      if (p.meleeResetT > 0) { p.meleeResetT -= dt; if (p.meleeResetT <= 0) p.meleeIdx = 0; }
      if (input.throwPressed) { if (p.held) this.throwHeld(p); else S.tryPickThrowable(); }
    } else p.aiming = false;
    // projectiles
    for (const pr of this.projs) { pr.t += dt; pr.vel[1] -= pr.grav * dt; const nx = pr.pos[0] + pr.vel[0] * dt, ny = pr.pos[1] + pr.vel[1] * dt, nz = pr.pos[2] + pr.vel[2] * dt;
      const L = V3.len(pr.vel) * dt; const hitT = W.raycast(pr.pos, V3.norm(pr.vel), L + 0.1, p.tmp);
      if (hitT < L) { pr.dead = true; if (pr.owner === 'net') { this.hitFx(pr.pos); if (pr.kind === 'firecracker') this.booms.push({ pos: [...pr.pos], t: 0.6, size: 0.7 }); } else this.onProjectileHitWorld(pr); continue; }
      pr.pos = [nx, ny, nz]; if (pr.t > 4 || pr.pos[1] < terrainH(nx, nz)) { pr.dead = true; continue; }
      if (pr.owner === 'net') { if (g.online && g.online.plus) g.online.plus.netProj(pr); }          /* another player's shot: drawn here, it can only hit me (online2.js) */
      else if (pr.owner === 'player') { for (const t of g.npcs.targetsNear(pr.pos, 1.2)) { if (Math.abs(t.pos[1] + 0.9 - pr.pos[1]) < 1.2) { pr.dead = true; this.onProjectileHitNPC(pr, t); break; } }
        if (!pr.dead) for (const d of g.npcs.drones) if (d.alive && V3.dist(d.pos, pr.pos) < 0.9) { pr.dead = true; d.hp -= pr.kind === 'marble' ? 2 : 1; this.hitFx(pr.pos); g.audio.play('hit'); }
        if (!pr.dead) for (const v of g.vehicles.list) if (v.alive && !v.player && Math.hypot(v.pos[0] - pr.pos[0], v.pos[2] - pr.pos[2]) < 2.2 && Math.abs(v.pos[1] + 1 - pr.pos[1]) < 1.5) { pr.dead = true; v.dent(pr.kind === 'firecracker' ? 3 : 1, pr.pos); if (pr.kind === 'firecracker') this.boom(pr.pos, 0.6); this.hitFx(pr.pos); } }
      else { const dp = [p.pos[0], p.pos[1] + 0.6, p.pos[2]]; if (V3.dist(dp, pr.pos) < (pr.kind === 'net' ? 1.3 : 0.7)) { pr.dead = true; this.onProjectileHitPlayer(pr); } } }
    for (const pr of this.projs) if (pr.dead && pr.kind === 'peel' && g.features) g.features.addPeel(pr.pos);          // banana peels stay where they land
    this.projs = this.projs.filter(x => !x.dead);
    // thrown objects
    for (const th of this.thrown) { th.t += dt; th.vel[1] -= th.grav * dt; th.rot += dt * 6; const L = V3.len(th.vel) * dt; if (L > 0.001) { const hitT = W.raycast(th.pos, V3.norm(th.vel), L + 0.15, p.tmp);
        if (hitT < L + 0.1) { if (th.flying !== false) { th.flying = false; g.audio.play('land', 0.6); this.onThrownLand(th); } th.vel = [th.vel[0] * 0.3, Math.abs(th.vel[1]) * 0.25, th.vel[2] * 0.3]; if (V3.len(th.vel) < 1) th.vel = [0, 0, 0]; }
        else { th.pos[0] += th.vel[0] * dt; th.pos[1] += th.vel[1] * dt; th.pos[2] += th.vel[2] * dt; } }
      const gy = terrainH(th.pos[0], th.pos[2]); if (th.pos[1] < gy) { th.pos[1] = gy; th.vel = [0, 0, 0]; if (th.flying !== false) { th.flying = false; this.onThrownLand(th); } }
      if (th.flying !== false) for (const t of g.npcs.targetsNear(th.pos, 1.3)) { if (Math.abs(t.pos[1] + 0.9 - th.pos[1]) < 1.3) { th.flying = false; this.hitNPC(t, th.heavy ? 4 : 2.5, th.pos); g.audio.play('hit'); p.addFlow(6, 'DIRECT HIT'); th.vel = [th.vel[0] * -0.2, 2, th.vel[2] * -0.2]; break; } }
      if (th.t > 40) th.dead = true; }
    this.thrown = this.thrown.filter(x => !x.dead);
    for (const f of this.fx) f.t -= dt; this.fx = this.fx.filter(f => f.t > 0); for (const b of this.booms) b.t -= dt; this.booms = this.booms.filter(b => b.t > 0);
  }
  onProjectileHitWorld(pr) { const g = this.g; if (pr.kind === 'firecracker') { this.boom(pr.pos, 0.7); g.npcs.alarm(pr.pos, 12); for (const t of g.npcs.targetsNear(pr.pos, 3)) t.stun = Math.max(t.stun, 2); for (const v of g.vehicles.list) if (Math.hypot(v.pos[0] - pr.pos[0], v.pos[2] - pr.pos[2]) < 8) v.scare(pr.pos); g.systems.raiseCapture(0.3, 'noise'); }
    else if (pr.kind === 'stink') { g.npcs.stink(pr.pos, 9); this.fx.push({ pos: [...pr.pos], t: 3, kind: 'stink' }); }
    else if (pr.kind === 'paint') this.fx.push({ pos: [...pr.pos], t: 2, kind: 'paint' }); else this.hitFx(pr.pos); }
  onProjectileHitNPC(pr, t) { const g = this.g, p = g.player;
    switch (pr.kind) {
      case 'pebble': if (g.skills.has('sl_heavy')) t.knockDown(1.5, pr.pos); else t.stun = Math.max(t.stun, 1.2); t.lasso = null; if (p.lassoed === t) p.lassoed = null; break;
      case 'marble': this.hitNPC(t, 2.5, pr.pos); break;
      case 'paint': t.blind = 6; t.lasso = null; if (p.lassoed === t) p.lassoed = null; this.fx.push({ pos: [...pr.pos], t: 2, kind: 'paint' }); break;
      case 'stink': g.npcs.stink(pr.pos, 9); this.fx.push({ pos: [...pr.pos], t: 3, kind: 'stink' }); break;
      case 'firecracker': this.boom(pr.pos, 0.7); this.hitNPC(t, 3, pr.pos); for (const o of g.npcs.targetsNear(pr.pos, 3)) o.stun = Math.max(o.stun, 2); break; }
    this.hitFx(pr.pos); g.audio.play('hit'); p.addFlow(5, 'SLINGSHOT HIT'); if (t.kind === 'ped') { g.npcs.alarm(t.pos, 10); g.systems.raiseCapture(0.4, 'assault'); } g.systems.stats['slingshot hits']++; }
  onProjectileHitPlayer(pr) { const g = this.g, p = g.player; if (pr.kind === 'net') { if (p.dashT > 0 || p.state === 'swing') { g.ui.toast('Dodged the net!'); p.addFlow(6, 'DODGE'); return; } p.netT = 2.8 - (g.skills.has('me_counter') ? 0.8 : 0); p.struggle = 0; p.swing = null; if (p.state === 'climb') { p.state = 'air'; } g.ui.toast('NETTED! Mash Space / click to tear free', 2.5); g.audio.play('net'); g.cam.shake = 0.3; }
    else if (pr.kind === 'dart') { p.tranq = Math.min(10, p.tranq + 4); p.capture = Math.min(100, p.capture + 18); g.ui.toast('Tranq dart! Everything feels... slow...', 2.5); g.audio.play('dart'); g.cam.shake = 0.2; } }
  onThrownLand(th) { const g = this.g; if (th.item) g.systems.spawnDropAt(th.item, th.pos); for (const v of g.vehicles.list) if (v.alive && !v.player && Math.hypot(v.pos[0] - th.pos[0], v.pos[2] - th.pos[2]) < 2.5) v.dent(th.heavy ? 3 : 1, th.pos); }
  draw(R) { const W = this.g.W; for (const pr of this.projs) if (pr.mesh) { const M = M4.trs(pr.pos, Math.atan2(pr.vel[0], pr.vel[2]), pr.scale); if (pr.kind === 'net') { const Rm = M4.rotXYZ(pr.t * 4, 0, 0); M4.mul(M, Rm, M); } R.push(pr.mesh, M); }
    for (const th of this.thrown) if (th.mesh) { const M = M4.trs(th.pos, th.rot, th.scale); if (th.flying !== false) { const Rm = M4.rotXYZ(th.rot * 0.7, 0, 0.3); M4.mul(M, Rm, M); } R.push(th.mesh, M, th.tint); }
    const pb = W.meshes.puff || W.meshes.coconut, boom = W.meshes.rock;
    for (const f of this.fx) { if (f.kind === 'hit') { const s = 0.2 + (0.35 - f.t) * 2; R.push(W.meshes.goldbanana, M4.trs(f.pos, f.t * 20, s), [1, 1, 1, 2]); } else if (f.kind === 'stink') { for (let i = 0; i < 4; i++) R.push(W.meshes.bush, M4.trs([f.pos[0] + Math.sin(i * 2 + f.t) * 2, f.pos[1] + (3 - f.t) * 0.5, f.pos[2] + Math.cos(i * 2.5 + f.t) * 2], i, 1.2), [0.5, 0.9, 0.3, 0.2]); } else if (f.kind === 'paint') { R.push(W.meshes.rock, M4.trs(f.pos, 0, 0.5 * f.t), [0.2, 0.6, 1.0, 1]); }
      else if (f.kind === 'smoke' || f.kind === 'fire') { const k = 1 - f.t / f.life, pm = W.meshes.puff || W.meshes.rock; if (!f.seed) f.seed = Math.random() * 6.28;   // tyre smoke, engine smoke, flames
        const sc = (f.s || 0.6) * (0.35 + k * (f.kind === 'fire' ? 0.6 : 1.6)) * (f.kind === 'fire' ? 1 - k * 0.6 : 1), q = [f.pos[0] + Math.sin(f.seed) * k * 0.6, f.pos[1] + k * (f.kind === 'fire' ? 1.0 : 1.8), f.pos[2] + Math.cos(f.seed) * k * 0.6];
        const g = f.kind === 'fire' ? [1, 0.42 + 0.3 * (1 - k), 0.08, 1] : f.dark ? [0.12, 0.12, 0.12, 0] : [0.7 - k * 0.1, 0.7 - k * 0.1, 0.72 - k * 0.1, 0]; R.push(pm, M4.trs(q, f.seed + k, sc), g, null, 1); } }
    for (const b of this.booms) { const s = (0.6 - b.t) * 4 * b.size + 0.3; R.push(boom, M4.trs(b.pos, b.t * 10, s), [1, 0.6, 0.2, 2.5]); }
    // dust puffs from the monkey's feet
    const P = this.g.player, fdt = this.g.frameDt ?? 1 / 60; for (const f of P.fx) { f.t += fdt; if (f.t > 0.45) { f.dead = true; continue; } if (!f.pos) { f.pos = [P.pos[0] + (Math.random() - 0.5) * 0.4, P.pos[1] + 0.05, P.pos[2] + (Math.random() - 0.5) * 0.4]; f.n = f.kind === 'land' ? 4 : f.kind === 'dash' ? 5 : 2; f.seed = Math.random() * 10; }
      const k = f.t / 0.45; for (let i = 0; i < f.n; i++) { const a = f.seed + i * 2.1; const r = 0.2 + k * (f.kind === 'dash' ? 1.4 : 0.8); R.push(pb, M4.trs([f.pos[0] + Math.cos(a) * r, f.pos[1] + k * 0.5, f.pos[2] + Math.sin(a) * r], a, (0.45 + k * 0.8) * (1 - k * 0.7) * (f.kind === 'step' ? 0.6 : 1)), [0.72, 0.66, 0.56, 0]); } }
    P.fx = P.fx.filter(f => !f.dead); }
}
