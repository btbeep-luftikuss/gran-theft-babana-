// ============================================================================ interior.js - every building can be entered
// Interiors are generated when you walk in (from the building's kind, its shop sign and a seed) and built in a pocket
// of space high above the building, so the street keeps running underneath. One interior exists at a time.
'use strict';

const INT_Y = 640;
const IMATS = {
  floor: { rough: 0.22 }, carpet: { rough: 0.97 }, wall: { rough: 0.88 }, trim: { rough: 0.5 }, wood: { rough: 0.55 }, metal: { rough: 0.3, metal: 0.75 },
  fabric: { rough: 0.96 }, glass: { rough: 0.04, metal: 0.25 }, lamp: { rough: 0.4, em: [1, 0.93, 0.8, 2.2] }, screen: { rough: 0.2, em: [0.6, 0.82, 1, 1.5] },
  neon: { rough: 0.3, em: [1, 0.35, 0.85, 2.6] }, neon2: { rough: 0.3, em: [0.3, 1, 0.9, 2.6] }, gold: { rough: 0.25, metal: 1 }, red: { rough: 0.3, em: [1, 0.12, 0.06, 3] }, green: { rough: 0.3, em: [0.2, 1, 0.45, 2.4] },
};
const SHOP_KIND = { PAWN: 'pawn', JEWELS: 'pawn', PIZZA: 'food', TACOS: 'food', NOODLES: 'food', DONUTS: 'food', CAFE: 'food', 'BANANA BAR': 'bar', 'CLUB PRIMAL': 'club', ARCADE: 'arcade', GYM: 'gym', BOOKS: 'books',
  DRIP: 'clothes', 'SURF SHACK': 'clothes', SUNSCREEN: 'clothes', 'TECH HUT': 'tech', LAUNDRY: 'laundry', 'BAIL BONDS': 'office', 'GATOR TOURS': 'office', 'ANIMAL CONTROL': 'office' };
const LOOT_POOL = { pawn: ['watch', 'jewelbox', 'trophy', 'phone', 'handbag'], food: ['donut', 'pizza_slice', 'burger', 'cash'], bar: ['cash', 'banana', 'phone'], club: ['cash', 'phone', 'watch', 'handbag'], arcade: ['cash', 'cash', 'phone'],
  gym: ['phone', 'watch', 'cash'], books: ['briefcase', 'cash'], clothes: ['handbag', 'watch', 'cash'], tech: ['laptop', 'phone', 'laptop'], laundry: ['cash', 'phone'], office: ['laptop', 'briefcase', 'cash'], shop: ['cash', 'phone', 'donut', 'watch'],
  apartment: ['laptop', 'jewelbox', 'watch', 'cash', 'phone', 'handbag'], house: ['laptop', 'jewelbox', 'watch', 'handbag', 'cash'], mansion: ['trophy', 'jewelbox', 'handbag', 'watch', 'briefcase'], warehouse: ['cash', 'laptop'], lobby: ['phone'], officefloor: ['laptop', 'briefcase', 'phone', 'laptop'] };

class IBuild {   // collects boxes per material, colliders, props, lights, interactables
  constructor() { this.boxes = {}; this.cols = []; this.props = []; this.lights = []; this.acts = []; this.peds = []; this.loot = []; this.zones = []; }
  box(mat, x0, y0, z0, x1, y1, z1, col, collide) { (this.boxes[mat] || (this.boxes[mat] = [])).push([Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), col]);
    if (collide) this.cols.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, Math.abs(z1 - z0) / 2, collide === true ? 'solid' : collide]); return this; }
  prop(aid, x, y, z, yaw, sc, tint) { this.props.push({ aid, x, y, z, yaw: yaw || 0, sc: sc || 1, tint: tint || null }); }
  light(x, y, z, r, c) { this.lights.push({ x, y, z, r, c }); this.box('lamp', x - 0.5, y + 0.02, z - 0.5, x + 0.5, y + 0.08, z + 0.5, [1, 1, 1]); }
  act(kind, x, z, r, extra) { this.acts.push({ kind, x, z, r: r || 1.6, ...(extra || {}) }); }
  // a room: floor, ceiling, four walls (the front wall has the door you came in by), trim and lights
  room(W, D, H, pal) { const t = 0.3, hw = W / 2;
    this.box('floor', -hw - t, -0.4, -t, hw + t, 0, D + t, pal.floor, true); this.box('wall', -hw - t, H, -t, hw + t, H + 0.3, D + t, pal.ceil || [0.92, 0.92, 0.9], true);
    this.box('wall', -hw - t, 0, D, hw + t, H, D + t, pal.wall, true); this.box('wall', -hw - t, 0, -t, -hw, H, D + t, pal.wall2 || pal.wall, true); this.box('wall', hw, 0, -t, hw + t, H, D + t, pal.wall2 || pal.wall, true);
    this.box('wall', -hw - t, 0, -t, -0.9, H, 0, pal.wall, true); this.box('wall', 0.9, 0, -t, hw + t, H, 0, pal.wall, true); this.box('wall', -0.9, 2.3, -t, 0.9, H, 0, pal.wall, true);
    this.box('wood', -0.95, 0, -0.05, 0.95, 2.35, 0.04, [0.18, 0.12, 0.08], true);                           // the door (closed behind you)
    this.box('green', -0.35, 2.45, 0.02, 0.35, 2.62, 0.06, [0.2, 1, 0.4]);                                     // EXIT sign
    this.box('trim', -hw, 0, D - 0.06, hw, 0.12, D, pal.trim || [0.2, 0.2, 0.2]); this.box('trim', -hw, 0, 0, -hw + 0.06, 0.12, D, pal.trim || [0.2, 0.2, 0.2]); this.box('trim', hw - 0.06, 0, 0, hw, 0.12, D, pal.trim || [0.2, 0.2, 0.2]);
    const nx = Math.max(1, Math.round(W / 6)), nz = Math.max(1, Math.round(D / 6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.light(-hw + W * (i + 0.5) / nx, H - 0.1, D * (j + 0.5) / nz, Math.max(W, D) * 0.9, pal.lightC || [1, 0.86, 0.7]);
    this.exit = { x: 0, z: 0.9 }; this.W = W; this.D = D; this.H = H; }
  build(R, id) { const b = new MeshBuilder(); let any = false;
    for (const [mat, list] of Object.entries(this.boxes)) { b.group('int_' + mat, IMATS[mat] || { rough: 0.6 }); for (const q of list) { b.box([q[0], q[1], q[2]], [q[3], q[4], q[5]], q[6], 0); any = true; } }
    return any ? b.build(R, id, { icap: 1 }) : null; }
}

class Interiors {
  constructor(game) { this.g = game; const W = game.W; this.doors = []; this.grid = new Map(); this.cur = null; this.looted = new Map(); this.uid = 0;
    // shops (and banks / the laundromat): one door each, at the storefront
    for (const pt of W.points) if (pt.type === 'shop' || pt.type === 'bank' || pt.type === 'laundromat') { const y = (pt.yaw || 0) * Math.PI / 180; this.addDoor({ x: pt.x + Math.sin(y) * 0.6, z: pt.z + Math.cos(y) * 0.6, yaw: y, kind: pt.type === 'shop' ? (SHOP_KIND[pt.name] || 'shop') : pt.type, name: pt.name, pt }); }
    // every other building: its front door
    const houses = W.points.filter(p => p.type === 'house' || p.type === 'mansion' || p.type === 'warehouse');
    for (const s of W.statics) { const as = W.assets[s.asset]; if (!as || !as.cols) continue; const isB = !!as.bld, kind = isB ? (s.asset.startsWith('bld_tower') ? 'tower' : 'apartment') : s.asset === 'house' ? 'house' : s.asset === 'mansion' ? 'mansion' : s.asset === 'warehouse' ? 'warehouse' : null; if (!kind) continue;
      const c = as.cols[0], q = M4.xformP(s.M, [c[0], 0, c[2] + c[5] + 0.6]); if (this.nearestDoor(q[0], q[2], 4)) continue;
      const pt = isB ? null : houses.filter(h => h.type === kind).sort((a, b) => Math.hypot(a.x - q[0], a.z - q[2]) - Math.hypot(b.x - q[0], b.z - q[2]))[0];
      this.addDoor({ x: q[0], z: q[2], yaw: s.yaw, kind, name: kind === 'tower' ? ['MANGO TOWER', 'BAYVIEW PLAZA', 'CORAL CENTER', 'SUNSET FINANCIAL'][Math.floor(Math.abs(s.x * 7 + s.z) % 4)] : kind === 'apartment' ? ['The Flamingo', 'Palm Court', 'Seabreeze Apartments', 'Casa Mango', 'The Pelican'][Math.floor(Math.abs(s.x * 3 + s.z * 5) % 5)] : (pt && pt.name) || kind[0].toUpperCase() + kind.slice(1), pt, s }); }
    for (const d of W.wildDoors || []) this.addDoor({ ...d });          // cabins, the lighthouse, the mine, Skull Rock, the temple (outdoors.js)
    this.count = this.doors.length; }
  addDoor(d) { d.id = this.doors.length; d.y = terrainH(d.x, d.z); this.doors.push(d); const k = Math.floor(d.x / 40) + ',' + Math.floor(d.z / 40); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(d); }
  nearestDoor(x, z, r) { let best = null, bd = r; const cx = Math.floor(x / 40), cz = Math.floor(z / 40);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const d of this.grid.get((cx + i) + ',' + (cz + j)) || []) { if (d.disabled) continue; const dd = Math.hypot(d.x - x, d.z - z); if (dd < bd) { bd = dd; best = d; } } return best; }
  get inside() { return !!this.cur; }
  markers() { return []; }
  // ---------------------------------------------------------------- prompts
  prompt(input, act) { const g = this.g, p = g.player, ui = g.ui;
    if (!this.cur) { const d = this.nearestDoor(p.pos[0], p.pos[2], 2.4); if (!d || Math.abs(p.pos[1] - d.y) > 2.5) return false;
      const label = { bank: 'enter the bank', laundromat: 'enter Suds & Bucks', apartment: 'walk into the lobby', tower: 'walk into the lobby', house: 'sneak into the house', mansion: 'sneak into the mansion', warehouse: 'slip into the warehouse' }[d.kind] || 'go in';
      ui.setPrompt({ key: 'E', text: `${label} · ${d.name}` }); if (act) this.enter(d, 0); return true; }
    const c = this.cur, lx = p.pos[0] - c.base[0], lz = p.pos[2] - c.base[2];
    let best = null, bd = 99; for (const a of c.acts) { if (a.done) continue; const d = Math.hypot(a.x - lx, a.z - lz); if (d < a.r && d < bd) { bd = d; best = a; } }
    if (!best) return false; const g2 = this.g, S = g2.systems;
    const text = { exit: 'leave', elevator: c.floor ? 'take the elevator down' : 'take the elevator up', till: 'hold to empty the till', safe: 'hold to crack the safe', crate: 'hold to pry the crate open', vault: 'crack the vault', launder: '', case: '', desk: 'hold to rifle through the desk' }[best.kind];
    if (best.kind === 'launder') { g2.heists.launderPrompt(act); return true; }
    if (best.kind === 'vault') { const b = c.bank; if (c.alarm && !g2.heists.heist && b) b.cool = Math.max(b.cool, g2.time);          // an alarm locks the vault down
      if (!b || g2.time - b.cool < 600) { ui.setPrompt({ key: 'E', text: 'Vault: time-locked (come back later)' }); return true; } ui.setPrompt({ key: 'E', text: `hold to crack the vault · ${b.cased ? 'cased' : 'not cased'}` });
      if (input.interactHeld) { this.holdT = (this.holdT || 0) + g2.frameDt; if (this.holdT > 0.6) { this.holdT = 0; g2.heists.start(b); } } else this.holdT = 0; return true; }
    if (best.kind === 'custom') { ui.setPrompt({ key: 'E', text: best.text + (best.dur && best.hold ? '… ' + Math.round(best.hold / best.dur * 100) + '%' : '') });
      if (best.dur) { if (input.interactHeld) { best.hold = (best.hold || 0) + g2.frameDt; if (best.hold >= best.dur) { best.done = true; best.fn(this, best); } } else best.hold = 0; }
      else if (act) { best.done = !best.repeat; best.fn(this, best); } return true; }
    if (best.kind === 'exit' || best.kind === 'elevator') { ui.setPrompt({ key: 'E', text }); if (act) { if (best.kind === 'exit') this.exit(); else this.enter(c.door, c.floor ? 0 : 1 + Math.floor(Math.random() * 30)); } return true; }
    // hold-to-steal fixtures
    ui.setPrompt({ key: 'E', text: `${text}${best.hold ? '… ' + Math.round(best.hold / best.dur * 100) + '%' : ''}` });
    if (input.interactHeld) { best.hold = (best.hold || 0) + g2.frameDt * (g2.skills.has('st_lock') ? 1.6 : 1); if (best.hold >= best.dur) { best.done = true; this.steal(best); } } else best.hold = 0;
    return true; }
  // ---------------------------------------------------------------- enter / leave
  enter(door, floor) { const g = this.g, p = g.player, S = g.systems; if (this.cur) this.teardown(); const seed = door.id * 131 + floor * 17;
    const base = [door.x, INT_Y + (door.id % 7) * 40, door.z], ib = new IBuild(), rng = RNG(seed);
    const kind = floor ? (door.kind === 'tower' ? 'officefloor' : 'flat') : door.kind;
    GEN[kind] ? GEN[kind](ib, rng, door) : GEN.shop(ib, rng, door);
    const id = '_int' + (++this.uid);
    const mesh = ib.build(g.R, id), cols = ib.cols.map(c => g.W.addCollider(c, base[0], base[1], base[2], 0, 1, null));
    const props = ib.props.map(q => ({ mesh: g.W.meshes[q.aid], M: M4.trs([base[0] + q.x, base[1] + q.y, base[2] + q.z], q.yaw, q.sc), t: q.tint })).filter(q => q.mesh);
    const lights = ib.lights.map(l => ({ x: base[0] + l.x, y: base[1] + l.y, z: base[2] + l.z, r: l.r, c: l.c.map(v => v * 1.6), c0: l.c.map(v => v * 1.6) }));
    const key = door.id + ':' + floor, fresh = g.time - (this.looted.get(key) ?? -1e9) > 600;
    const c = this.cur = { door, floor, base, mesh, id, W: ib.W, D: ib.D, H: ib.H, cols, props, lights, acts: ib.acts.map(a => ({ ...a, dur: a.dur || 2.2 })), peds: [], key, kind, bank: door.kind === 'bank' ? g.heists.banks.find(b => b.pt === door.pt) : null, zones: ib.zones, cams: [], guards: [], alarm: false, spotT: 0, acT: 6 };
    if (!fresh) for (const a of c.acts) if (a.kind === 'till' || a.kind === 'safe' || a.kind === 'crate' || a.kind === 'desk') a.done = true;
    // people inside
    for (const q of ib.peds) { const n = this.makePed([base[0] + q.x, base[1], base[2] + q.z], q.yaw || 0, q); c.peds.push(n); if (q.guard) c.guards.push(n); }
    for (const q of (ib.cams || [])) c.cams.push({ ...q, t: Math.random() * 6 });
    if (fresh) for (const l of ib.loot) { S.spawnDrop(l.kind, [base[0] + l.x, base[1] + (l.y || 0), base[2] + l.z]); S.drops[S.drops.length - 1].int = id; }
    // put the monkey just inside the door
    p.pos = [base[0] + ib.exit.x, base[1] + 0.05, base[2] + ib.exit.z + (floor ? 0.4 : 0.6)]; p.vel = [0, 0, 0]; p.state = 'air'; p.onGround = false; p.yaw = 0; p.swing = null; p.mantle = null;
    g.cam.yaw = Math.PI; g.cam.pitch = 0.32; g.cam.snap = true; g.lastGood = [...p.pos];
    g.audio.play(floor ? 'uiopen' : 'thud', 0.4); if (!floor) g.ui.toast(door.name, 1.6);
    if (c.bank && !c.bank.introduced) { c.bank.introduced = true; g.ui.say('Pockets', 'Cameras on the ceiling, guards on the floor, tellers with panic buttons. Monkey mode keeps the people calm — not the cameras.', 5); }
    g.missions.event('enter', door); }
  makePed(pos, yaw, q) { const g = this.g, n = new NPC(g, g.W.rigTypes.human, 'ped'); n.pos = [...pos]; n.yaw = yaw; n.indoor = true; n.speed = 1.2; n.district = 'midtown'; n.name = q.name || NAMES[Math.floor(Math.random() * NAMES.length)];
    n.loot = q.loot || PED_LOOT.midtown[Math.floor(Math.random() * PED_LOOT.midtown.length)]; const sk = hexrgb(SKINS[Math.floor(Math.random() * SKINS.length)]).map(v => Math.round(v * 255));
    n.rig.tintA = [...hexrgb(q.shirt || SHIRTS[Math.floor(Math.random() * SHIRTS.length)]), 0]; const pc = hexrgb(q.pants || PANTS[Math.floor(Math.random() * PANTS.length)]); n.rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]];
    if (q.guard) { n.rig.show('cap', true); n.rig.show('vest', true); n.guard = { pts: q.patrol, i: 0, wait: 2 }; n.name = 'Security'; } if (q.teller) n.teller = true;
    n.scale = 0.92 + Math.random() * 0.15; n.rig.scale = n.scale; n.stride = 0.6; n.swing = 0.6; n.slouch = 0.03; n.look = [0, 0]; n.act = q.act || 'idle'; n.actT = 1e9; n.seed = Math.floor(Math.random() * 3); n.rig.snap(); g.npcs.peds.push(n); return n; }
  exit() { const g = this.g, p = g.player, c = this.cur; if (!c) return; const d = c.door; if (c.floor) { this.enter(d, 0); return; }
    this.teardown(); p.pos = [d.x + Math.sin(d.yaw) * 1.1, d.y + 0.1, d.z + Math.cos(d.yaw) * 1.1]; p.vel = [0, 0, 0]; p.state = 'air'; p.onGround = false; p.yaw = d.yaw;
    g.cam.yaw = d.yaw + Math.PI; g.cam.snap = true; g.lastGood = [...p.pos]; g.audio.play('thud', 0.4); }
  teardown() { const g = this.g, c = this.cur; if (!c) return; g.R.deleteMesh(c.id);
    for (const col of c.cols) { col.active = false; g.W.hashRemove(col); const i = g.W.colliders.indexOf(col); if (i >= 0) g.W.colliders.splice(i, 1); }
    const S = g.systems; S.drops = S.drops.filter(d => d.int !== c.id || d.taken);
    g.npcs.peds = g.npcs.peds.filter(n => !c.peds.includes(n)); for (const n of c.peds) n.alive = false;
    g.npcs.ac = g.npcs.ac.filter(o => { if (o.pos[1] > INT_Y - 50) { o.alive = false; return false; } return true; });       // officers who followed you in stay in there
    if (g.heists.heist) g.heists.leave(true); this.cur = null; }
  // ---------------------------------------------------------------- stealing fixtures
  steal(a) { const g = this.g, S = g.systems, c = this.cur, p = g.player; this.looted.set(c.key, g.time);
    const pool = a.kind === 'till' ? ['cash'] : a.kind === 'safe' ? (c.kind === 'mansion' ? ['jewelbox', 'trophy', 'watch', 'cash'] : ['cash', 'jewelbox', 'watch']) : a.kind === 'crate' ? ['laptop', 'phone', 'cash', 'briefcase'] : ['cash', 'laptop', 'phone'];
    const n = a.kind === 'safe' ? 3 : 1 + Math.floor(Math.random() * 2); const got = [];
    for (let i = 0; i < n; i++) { const it = S.addItem(pool[Math.floor(Math.random() * pool.length)]); if (it) got.push(it.name); }
    const cash = Math.round((a.kind === 'till' ? 80 + Math.random() * 220 : a.kind === 'safe' ? (c.kind === 'mansion' ? 1500 : 500) + Math.random() * 600 : 20 + Math.random() * 60) * (c.door.pt && c.door.pt.value ? 0.6 + c.door.pt.value / 400 : 1));
    S.earn(cash, a.kind === 'till' ? 'from the till' : a.kind === 'safe' ? 'from the safe' : 'pocketed'); g.audio.play('steal'); p.addFlow(a.kind === 'safe' ? 15 : 8, a.kind === 'safe' ? 'SAFECRACKER' : 'INSIDE JOB');
    g.ui.toast(got.length ? 'Got: ' + got.join(', ') : 'Took what you could', 3); S.stats['shops robbed']++;
    // anyone who saw that: scream, run, and call it in
    const witnesses = c.peds.filter(n => !n.guard && n.dist(p.pos) < 14 && this.sees(n, 14, 1.4));
    if (witnesses.length || a.kind === 'till') { g.npcs.alarm(p.pos, 16); S.raiseCapture(a.kind === 'till' ? 1.0 : 0.6, 'inside job'); if (witnesses.length) g.npcs.bubble(witnesses[0], ['HEY! PUT THAT BACK!', 'There\'s a monkey in the register!', 'Somebody call Animal Control!'][Math.floor(Math.random() * 3)], 1); }
    if (c.door.pt) { g.missions.event('rob', c.door.pt); S.robbedPoints.set(c.door.pt, g.time); }
    for (const q of c.guards) this.alertGuard(q, 'the theft'); }
  // can this person see the monkey? (cone, range, and monkey mode fools people)
  sees(n, range, cone) { const p = this.g.player, dx = p.pos[0] - n.pos[0], dz = p.pos[2] - n.pos[2], d = Math.hypot(dx, dz); if (d > range) return false;
    return Math.abs(wrapAngle(Math.atan2(dx, dz) - n.yaw)) < cone; }
  alertGuard(n, why) { const g = this.g; if (!n.guard || n.guard.alert) return; n.guard.alert = true; g.npcs.bubble(n, ['FREEZE, MONKEY!', 'Code Banana in the lobby!', 'Hold it right there!'][Math.floor(Math.random() * 3)], 1);
    const o = g.npcs.spawnOfficer(n.pos, 'wrangler'); o.name = 'Security'; o.pos[1] = n.pos[1]; o.yaw = n.yaw; n.alive = false; g.npcs.peds = g.npcs.peds.filter(q => q !== n);
    this.raiseAlarm(why); }
  raiseAlarm(why) { const g = this.g, c = this.cur; if (!c || c.alarm) return; c.alarm = true; g.audio.play('alarm'); const S = g.systems;
    S.heat = Math.max(S.heat, c.bank ? 3.4 : 1.6); S.raiseCapture(0.5, why || 'alarm'); g.ui.toast(c.bank ? `ALARM! ${c.bank.name} is going into lockdown.` : 'Alarm!', 3);
    if (c.bank && g.heists.heist) g.heists.trip('The alarm! Grab what you can and GO.'); for (const q of c.guards) if (q.alive !== false) this.alertGuard(q, why); }
  // ---------------------------------------------------------------- every frame inside
  update(dt, input) { const g = this.g, c = this.cur, p = g.player; if (!c) return; const S = g.systems;
    // you're not in the room any more (fell out of it, got captured and released, unstuck, a taxi, an online game putting you
    // somewhere): leave properly, or the street stays hidden and you're walking about an invisible city
    const away = Math.abs(p.pos[1] - c.base[1]) > 30 || Math.hypot(p.pos[0] - c.base[0], p.pos[2] - c.base[2]) > 80 || p.vehicle;
    if (away) { if (p.pos[1] > c.base[1] - 300 && !p.vehicle) this.exit(); else this.teardown(); return; }
    // patrolling guards: walk their beat, look around; seeing the monkey somewhere it shouldn't be (or not in monkey mode) = alert
    for (const n of c.guards) { if (n.alive === false || n.guard.alert || n.knock > 0 || n.flying) continue; const G = n.guard;
      if (G.wait > 0) { G.wait -= dt; n.yaw += Math.sin(g.time * 0.8 + n.phase) * dt * 0.8; n.act = 'idle'; } else { const q = G.pts[G.i], tp = [c.base[0] + q[0], 0, c.base[2] + q[1]]; const L = n.steer(dt, tp, 1.3); n.state = 'walk'; this.g.npcs.animHuman(n, dt, 1.3); if (L < 0.5) { G.i = (G.i + 1) % G.pts.length; G.wait = 2 + Math.random() * 2; } }
      const restricted = c.zones.some(z => { const lx = p.pos[0] - c.base[0], lz = p.pos[2] - c.base[2]; return lx > z[0] && lx < z[2] && lz > z[1] && lz < z[3]; });
      if (this.sees(n, restricted ? 13 : 8, 0.85) && (!p.blend || restricted || g.heists.bagCount())) { G.sus = (G.sus || 0) + dt * (restricted ? 2.2 : 1.0); if (G.sus > 0.5 && !G.warned) { G.warned = true; g.npcs.bubble(n, restricted ? 'Hey! Staff only back there!' : 'Is that... a monkey?', 0.9); } if (G.sus > 1.4) this.alertGuard(n, 'spotted by security'); }
      else G.sus = Math.max(0, (G.sus || 0) - dt * 0.5); }
    // tellers: a monkey behind the counter or near the vault = panic button
    for (const n of c.peds) if (n.teller && n.alive !== false && !c.alarm && n.knock <= 0 && !n.flying) { const lx = p.pos[0] - c.base[0], lz = p.pos[2] - c.base[2];
      const restricted = c.zones.some(z => lx > z[0] && lx < z[2] && lz > z[1] && lz < z[3]); if (restricted && n.dist(p.pos) < 7) { n.panic = (n.panic || 0) + dt; if (n.panic > 1.2) { g.npcs.bubble(n, '*presses the panic button*', 1); this.raiseAlarm('a teller hit the panic button'); } } }
    // ceiling cameras sweep; they see through monkey mode
    for (const cam of c.cams) { cam.t += dt; cam.yaw = cam.yaw0 + Math.sin(cam.t * 0.55) * 0.9; const cx = c.base[0] + cam.x, cz = c.base[2] + cam.z, dx = p.pos[0] - cx, dz = p.pos[2] - cz, d = Math.hypot(dx, dz);
      cam.sees = !c.alarm && d < 12 && Math.abs(wrapAngle(Math.atan2(dx, dz) - cam.yaw)) < 0.38; if (cam.sees) { cam.k = (cam.k || 0) + dt; if (cam.k > 0.9) { g.ui.toast('Caught on camera!', 2); this.raiseAlarm('caught on camera'); } } else cam.k = Math.max(0, (cam.k || 0) - dt); }
    // the alarm: lights flash red; Animal Control comes in through the front door
    if (c.alarm || S.captureLevel > 0) { for (const l of c.lights) l.c = c.alarm && Math.sin(g.time * 8) > 0 ? [l.c0[0] * 1.6, l.c0[1] * 0.15, l.c0[2] * 0.1] : l.c0;
      c.acT -= dt; const inside = g.npcs.ac.filter(o => o.alive && o.pos[1] > INT_Y - 50).length; if (S.captureLevel > 0 && c.acT <= 0 && inside < 1 + S.captureLevel && (c.alarm || !g.wanted || g.wanted.knowInside)) { c.acT = 7 - S.captureLevel; const o = g.npcs.spawnOfficer([c.base[0] + (Math.random() - 0.5) * 1.5, c.base[1] + 0.05, c.base[2] + 1.2], S.captureLevel >= 4 ? 'containment' : 'wrangler'); if (inside === 0) g.ui.toast('Animal Control is coming through the door!', 2); } }
    // casing the bank: monkey mode in the lobby
    if (c.bank && p.blend && !c.bank.cased && !c.alarm) { c.caseT = (c.caseT || 0) + dt; if (c.caseT > 6) { c.bank.cased = true; g.ui.toast(`Cased ${c.bank.name}: guard routes and camera sweeps noted. +18 s on the vault timer.`, 4); g.audio.play('levelup', 0.5); } } }
  draw(R) { const c = this.cur; if (!c) return; const I = M4.trs(c.base, 0, 1); if (c.mesh) R.push(c.mesh, I, null, null, 3); for (const q of c.props) R.push(q.mesh, q.M, q.t, null, 3);
    for (const cam of c.cams) { const M = M4.trs([c.base[0] + cam.x, c.base[1] + cam.y, c.base[2] + cam.z], cam.yaw, 1); R.push(this.camMesh(), M, null, null, 1); } }
  camMesh() { if (this.cm) return this.cm; const b = new MeshBuilder(); b.group('int_camb', { rough: 0.4 }); b.box([-0.12, -0.12, -0.2], [0.12, 0.12, 0.2], [0.85, 0.85, 0.82], 0); b.box([-0.04, 0.12, -0.04], [0.04, 0.4, 0.04], [0.3, 0.3, 0.3], 0);
    b.group('int_camr', IMATS.red); b.box([-0.03, 0.05, 0.2], [0.03, 0.09, 0.23], [1, 0.1, 0.1], 0); this.cm = b.build(this.g.R, '_seccam', { icap: 8, noShadow: true }); return this.cm; }
}

// ---------------------------------------------------------------- generators (local coords: door at z = 0, the room runs to +z)
const furn = {
  counter(ib, x0, x1, z, h, col, top) { ib.box('wood', x0, 0, z - 0.35, x1, h - 0.06, z + 0.35, col, true); ib.box(top || 'trim', x0 - 0.05, h - 0.06, z - 0.4, x1 + 0.05, h, z + 0.4, [0.85, 0.83, 0.8]); },
  shelf(ib, x, z, len, rng, alongX) { const hx = alongX ? len / 2 : 0.28, hz = alongX ? 0.28 : len / 2; ib.box('metal', x - hx, 0, z - hz, x + hx, 1.9, z + hz, [0.75, 0.75, 0.78], true);
    for (let lv = 0; lv < 4; lv++) { const y = 0.15 + lv * 0.45; for (let k = 0; k < Math.floor(len / 0.32); k++) { const t = -len / 2 + 0.16 + k * 0.32, w = 0.11 + rng() * 0.05, h = 0.18 + rng() * 0.18, c = [rng() * 0.8 + 0.2, rng() * 0.8 + 0.2, rng() * 0.8 + 0.2];
      const px = alongX ? x + t : x, pz = alongX ? z : z + t; ib.box('trim', px - w, y, pz - w, px + w, y + h, pz + w, c); } } },
  table(ib, x, z, w, d, col) { ib.box('wood', x - w / 2, 0.72, z - d / 2, x + w / 2, 0.78, z + d / 2, col || [0.45, 0.3, 0.18], 'plat'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) ib.box('metal', x + sx * (w / 2 - 0.08) - 0.03, 0, z + sz * (d / 2 - 0.08) - 0.03, x + sx * (w / 2 - 0.08) + 0.03, 0.72, z + sz * (d / 2 - 0.08) + 0.03, [0.2, 0.2, 0.2]); },
  chair(ib, x, z, col) { ib.box('fabric', x - 0.22, 0.42, z - 0.22, x + 0.22, 0.48, z + 0.22, col || [0.6, 0.2, 0.2]); ib.box('fabric', x - 0.22, 0.48, z + 0.16, x + 0.22, 0.95, z + 0.22, col || [0.6, 0.2, 0.2]); ib.box('metal', x - 0.03, 0, z - 0.03, x + 0.03, 0.42, z + 0.03, [0.2, 0.2, 0.2]); },
  sofa(ib, x, z, w, col, face) { const s = face || 1; ib.box('fabric', x - w / 2, 0, z - 0.45, x + w / 2, 0.45, z + 0.45, col, 'plat'); ib.box('fabric', x - w / 2, 0.45, z + s * 0.3, x + w / 2, 0.95, z + s * 0.45, col); ib.box('fabric', x - w / 2, 0.45, z - 0.45, x - w / 2 + 0.18, 0.65, z + 0.45, col); ib.box('fabric', x + w / 2 - 0.18, 0.45, z - 0.45, x + w / 2, 0.65, z + 0.45, col); },
  bed(ib, x, z, col) { ib.box('wood', x - 0.85, 0, z - 1.05, x + 0.85, 0.35, z + 1.05, [0.4, 0.28, 0.18], 'plat'); ib.box('fabric', x - 0.8, 0.35, z - 1.0, x + 0.8, 0.55, z + 1.0, col); ib.box('fabric', x - 0.7, 0.55, z + 0.6, x + 0.7, 0.68, z + 0.95, [0.95, 0.95, 0.92]); ib.box('wood', x - 0.85, 0, z + 1.05, x + 0.85, 1.1, z + 1.15, [0.35, 0.24, 0.15], true); },
  tv(ib, x, z) { ib.box('wood', x - 0.9, 0, z - 0.25, x + 0.9, 0.5, z + 0.25, [0.2, 0.18, 0.16], true); ib.box('metal', x - 0.75, 0.55, z - 0.04, x + 0.75, 1.4, z + 0.04, [0.05, 0.05, 0.06]); ib.box('screen', x - 0.7, 0.6, z - 0.06, x + 0.7, 1.35, z - 0.045, [0.3, 0.5, 0.8]); },
  plant(ib, x, z) { ib.box('trim', x - 0.22, 0, z - 0.22, x + 0.22, 0.45, z + 0.22, [0.75, 0.42, 0.28], true); ib.prop('bush', x, 0.35, z, 0, 0.5); },
  rug(ib, x, z, w, d, col) { ib.box('carpet', x - w / 2, 0, z - d / 2, x + w / 2, 0.015, z + d / 2, col); },
  fridge(ib, x, z, w) { ib.box('metal', x - w / 2, 0, z - 0.35, x + w / 2, 2.0, z + 0.35, [0.85, 0.87, 0.9], true); ib.box('screen', x - w / 2 + 0.05, 0.2, z - 0.37, x + w / 2 - 0.05, 1.9, z - 0.355, [0.7, 0.85, 1]); },
  desk(ib, x, z, rng) { ib.box('wood', x - 0.7, 0.72, z - 0.4, x + 0.7, 0.77, z + 0.4, [0.85, 0.84, 0.8], 'plat'); ib.box('wood', x - 0.7, 0, z - 0.4, x - 0.62, 0.72, z + 0.4, [0.7, 0.7, 0.7]); ib.box('wood', x + 0.62, 0, z - 0.4, x + 0.7, 0.72, z + 0.4, [0.7, 0.7, 0.7]);
    ib.box('metal', x - 0.28, 0.77, z + 0.18, x + 0.28, 1.12, z + 0.22, [0.08, 0.08, 0.09]); ib.box('screen', x - 0.25, 0.8, z + 0.165, x + 0.25, 1.09, z + 0.18, [0.4, 0.6, 0.9]); furn.chair(ib, x, z - 0.65, [0.15, 0.15, 0.18]); },
};
const pal = (rng, kind) => { const walls = { shop: [[0.93, 0.9, 0.84], [0.85, 0.92, 0.95]], food: [[0.98, 0.88, 0.7], [0.9, 0.97, 0.88]], bank: [[0.88, 0.85, 0.78]], club: [[0.08, 0.06, 0.12]], arcade: [[0.1, 0.08, 0.16]], house: [[0.95, 0.9, 0.82], [0.86, 0.9, 0.84], [0.82, 0.88, 0.95]], office: [[0.9, 0.91, 0.92]] }[kind] || [[0.92, 0.9, 0.86]];
  const w = walls[Math.floor(rng() * walls.length)]; const floors = [[0.78, 0.76, 0.72], [0.55, 0.42, 0.3], [0.86, 0.86, 0.84], [0.3, 0.32, 0.36]]; return { wall: w, floor: floors[Math.floor(rng() * floors.length)], trim: [0.25, 0.22, 0.2] }; };
const counterStaff = (ib, x, z, extra) => ib.peds.push({ x, z, yaw: Math.PI, act: 'idle', ...(extra || {}) });
const customers = (ib, rng, n, W, D) => { for (let i = 0; i < n; i++) ib.peds.push({ x: (rng() - 0.5) * (W - 3), z: 2 + rng() * (D - 4), yaw: rng() * 6.28, act: rng() < 0.3 ? 'phone' : 'idle' }); };
const lootSome = (ib, rng, kind, spots) => { const pool = LOOT_POOL[kind] || LOOT_POOL.shop; for (const s of spots) if (rng() < 0.75) ib.loot.push({ kind: pool[Math.floor(rng() * pool.length)], x: s[0], y: s[1], z: s[2] }); };
const GEN = {
  shop(ib, rng, door) { const W = 10, D = 9, H = 3.6; ib.room(W, D, H, pal(rng, 'shop')); furn.counter(ib, -4.2, -1.2, D - 2.2, 1.05, [0.55, 0.35, 0.2]); ib.prop('atm', -3.6, 1.05, D - 2.2, Math.PI, 0.25);
    ib.act('till', -2.7, D - 3.2, 1.6, { dur: 2.2 }); counterStaff(ib, -2.7, D - 1.5); for (let k = 0; k < 3; k++) furn.shelf(ib, 0.8 + k * 1.6, D / 2 - 0.4, 4.6, rng, false); furn.fridge(ib, 4.2, D - 0.6, 1.4);
    customers(ib, rng, 1 + Math.floor(rng() * 2), W, D); lootSome(ib, rng, 'shop', [[1.6, 1.0, 2.5], [3.2, 1.0, 5.0], [-3.8, 1.07, D - 2.2]]); ib.act('exit', 0, 0.9, 1.4); },
  pawn(ib, rng, door) { const W = 10, D = 9, H = 3.6; ib.room(W, D, H, { wall: [0.3, 0.26, 0.22], floor: [0.55, 0.42, 0.3] });
    for (const z of [3, 5.5]) { ib.box('wood', -3.5, 0, z - 0.4, 3.5, 0.9, z + 0.4, [0.3, 0.2, 0.12], true); ib.box('glass', -3.5, 0.9, z - 0.4, 3.5, 1.0, z + 0.4, [0.7, 0.8, 0.85]); }
    furn.counter(ib, -2, 2, D - 1.8, 1.05, [0.3, 0.2, 0.12]); ib.act('till', 0, D - 2.8, 1.6); counterStaff(ib, 0, D - 1.0, { name: 'Pawn Pete' }); ib.act('safe', 4.2, D - 0.9, 1.4, { dur: 4 }); ib.box('metal', 3.7, 0, D - 0.75, 4.7, 1.2, D - 0.05, [0.25, 0.26, 0.28], true);
    lootSome(ib, rng, 'pawn', [[-2.5, 1.0, 3], [0, 1.0, 3], [2.5, 1.0, 3], [-2, 1.0, 5.5], [2, 1.0, 5.5]]); customers(ib, rng, 1, W, D); ib.act('exit', 0, 0.9, 1.4); },
  food(ib, rng, door) { const W = 11, D = 10, H = 3.8; ib.room(W, D, H, pal(rng, 'food')); furn.counter(ib, -4.5, 1, D - 2, 1.1, [0.8, 0.3, 0.2]); ib.act('till', -1.5, D - 3, 1.6); counterStaff(ib, -1.5, D - 1.2, { shirt: '#f04a3a' });
    ib.box('screen', -4.5, 2.2, D - 0.05, 1, 3.2, D - 0.02, [1, 0.9, 0.6]); for (let i = 0; i < 3; i++) { const z = 2.2 + i * 2; furn.table(ib, 3, z, 1.2, 0.9); furn.chair(ib, 2.4, z, [0.9, 0.7, 0.2]); furn.chair(ib, 3.6, z, [0.9, 0.7, 0.2]); }
    for (let i = 0; i < 2; i++) ib.peds.push({ x: 2.4, z: 2.2 + i * 2, yaw: Math.PI / 2, act: 'idle' }); lootSome(ib, rng, 'food', [[3, 0.8, 2.2], [3, 0.8, 4.2], [-3, 1.12, D - 2]]); ib.act('exit', 0, 0.9, 1.4); },
  bar(ib, rng, door) { GEN.food(ib, rng, door); ib.box('neon', -4.5, 2.6, D_(ib) - 0.08, 1, 2.7, D_(ib) - 0.03, [1, 0.8, 0.2]); },
  club(ib, rng, door) { const W = 14, D = 12, H = 4.2; ib.room(W, D, H, { wall: [0.08, 0.06, 0.12], floor: [0.12, 0.1, 0.15], lightC: [0.9, 0.3, 1] });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) ib.box((i + j) % 2 ? 'neon' : 'neon2', -2 + i, 0, 4 + j, -1.05 + i, 0.02, 4.95 + j, [1, 1, 1]); furn.counter(ib, -6, -3, D - 1.5, 1.1, [0.1, 0.1, 0.12]); ib.act('till', -4.5, D - 2.5, 1.6); counterStaff(ib, -4.5, D - 0.8);
    for (let i = 0; i < 5; i++) ib.peds.push({ x: -1.5 + rng() * 3, z: 4.5 + rng() * 3, yaw: rng() * 6.28, act: 'chat' }); lootSome(ib, rng, 'club', [[-5, 1.12, D - 1.5], [5, 0, 3], [5, 0, 8]]); ib.act('exit', 0, 0.9, 1.4); },
  arcade(ib, rng, door) { const W = 12, D = 10, H = 3.6; ib.room(W, D, H, { wall: [0.1, 0.08, 0.16], floor: [0.15, 0.12, 0.25], lightC: [0.6, 0.5, 1] });
    for (const x of [-5, 5]) for (let k = 0; k < 4; k++) { const z = 2 + k * 1.8, s = Math.sign(x); ib.box('metal', x - 0.45, 0, z - 0.4, x + 0.45, 1.8, z + 0.4, [rng(), rng() * 0.5, rng()], true); ib.box(k % 2 ? 'neon' : 'neon2', x - s * 0.46, 1.0, z - 0.32, x - s * 0.47, 1.6, z + 0.32, [1, 1, 1]); }
    ib.box('metal', -1, 0, D - 1.2, 1, 1.4, D - 0.4, [0.8, 0.7, 0.2], true); ib.act('till', 0, D - 2, 1.6, { dur: 2.5 }); customers(ib, rng, 3, 6, D); lootSome(ib, rng, 'arcade', [[0, 1.45, D - 0.8]]); ib.act('exit', 0, 0.9, 1.4); },
  gym(ib, rng, door) { const W = 14, D = 12, H = 4; ib.room(W, D, H, { wall: [0.85, 0.85, 0.86], floor: [0.2, 0.2, 0.22] }); ib.box('glass', -6.9, 0.3, D - 0.1, 6.9, 2.6, D - 0.05, [0.8, 0.85, 0.9]);
    for (let i = 0; i < 4; i++) { const x = -4.5 + i * 3; ib.box('metal', x - 0.4, 0, 3 - 0.9, x + 0.4, 1.2, 3 + 0.9, [0.15, 0.15, 0.17], true); ib.peds.push({ x, z: 3.1, yaw: 0, act: 'idle', shirt: '#30c0e0' }); }
    for (let i = 0; i < 3; i++) furn.table(ib, -3 + i * 3, 7.5, 1.6, 0.5, [0.1, 0.1, 0.1]); furn.counter(ib, 4, 6.5, 1.8, 1.05, [0.2, 0.2, 0.25]); ib.act('till', 5.2, 2.6, 1.4); counterStaff(ib, 5.2, 1.1);
    lootSome(ib, rng, 'gym', [[-3, 0.8, 7.5], [3, 0.8, 7.5]]); ib.act('exit', 0, 0.9, 1.4); },
  books(ib, rng, door) { const W = 11, D = 10, H = 4; ib.room(W, D, H, { wall: [0.4, 0.28, 0.18], floor: [0.5, 0.36, 0.24] }); for (let k = 0; k < 4; k++) furn.shelf(ib, -4 + k * 2.4, D / 2 + 0.5, 5, rng, false);
    furn.counter(ib, -5, -2.5, 1.8, 1.0, [0.35, 0.22, 0.12]); ib.act('till', -3.7, 2.7, 1.4); counterStaff(ib, -3.7, 1.0); furn.sofa(ib, 3.5, 2.2, 2.0, [0.5, 0.25, 0.15]); lootSome(ib, rng, 'books', [[3.5, 0.5, 2.2], [-4, 1.1, 1.8]]); ib.act('exit', 0, 0.9, 1.4); },
  clothes(ib, rng, door) { const W = 11, D = 10, H = 3.8; ib.room(W, D, H, pal(rng, 'shop')); for (let k = 0; k < 4; k++) { const x = -3.6 + k * 2.4; ib.box('metal', x - 0.9, 1.5, 4 - 0.03, x + 0.9, 1.55, 4 + 0.03, [0.7, 0.7, 0.72], true); ib.box('metal', x - 0.92, 0, 3.97, x - 0.86, 1.55, 4.03, [0.7, 0.7, 0.72]); ib.box('metal', x + 0.86, 0, 3.97, x + 0.92, 1.55, 4.03, [0.7, 0.7, 0.72]);
      for (let q = 0; q < 6; q++) ib.box('fabric', x - 0.8 + q * 0.3, 0.55, 3.85, x - 0.62 + q * 0.3, 1.5, 4.15, [rng(), rng(), rng()]); }
    ib.box('glass', -5.3, 0.2, 7, -5.25, 2.2, 9, [0.9, 0.95, 1]); furn.counter(ib, 1.5, 4.5, D - 1.6, 1.05, [0.9, 0.9, 0.9]); ib.act('till', 3, D - 2.6, 1.6); counterStaff(ib, 3, D - 0.8); customers(ib, rng, 2, W, D);
    lootSome(ib, rng, 'clothes', [[-3.6, 0, 5.5], [1.2, 0, 5.5], [2.5, 1.07, D - 1.6]]); ib.act('exit', 0, 0.9, 1.4); },
  tech(ib, rng, door) { GEN.shop(ib, rng, door); for (let i = 0; i < 3; i++) furn.table(ib, -3 + i * 3, 3, 1.4, 0.7, [0.9, 0.9, 0.92]); lootSome(ib, rng, 'tech', [[-3, 0.8, 3], [0, 0.8, 3], [3, 0.8, 3]]); },
  laundry(ib, rng, door) { const W = 11, D = 10, H = 3.6; ib.room(W, D, H, { wall: [0.82, 0.92, 0.96], floor: [0.85, 0.85, 0.82] });
    for (let k = 0; k < 6; k++) { const x = -4.4 + k * 1.1; ib.box('metal', x - 0.48, 0, D - 1.3, x + 0.48, 1.0, D - 0.3, [0.95, 0.95, 0.95], true); ib.box('glass', x - 0.28, 0.25, D - 1.32, x + 0.28, 0.8, D - 1.3, [0.2, 0.3, 0.4]); }
    for (let i = 0; i < 3; i++) furn.chair(ib, -3 + i * 1.2, 2.5, [0.3, 0.6, 0.9]); furn.counter(ib, 2.5, 4.8, 3.5, 1.05, [0.3, 0.55, 0.75]); counterStaff(ib, 3.6, 5.2, { name: 'Suds' }); customers(ib, rng, 2, W, 5);
    ib.act(door.kind === 'laundromat' ? 'launder' : 'till', 3.6, 2.6, 1.6); ib.act('exit', 0, 0.9, 1.4); },
  laundromat(ib, rng, door) { GEN.laundry(ib, rng, door); },
  office(ib, rng, door) { const W = 11, D = 9, H = 3.6; ib.room(W, D, H, pal(rng, 'office')); for (let i = 0; i < 3; i++) furn.desk(ib, -3 + i * 3, 4.5, rng); ib.peds.push({ x: -3, z: 3.85, yaw: 0, act: 'idle' }, { x: 3, z: 3.85, yaw: 0, act: 'phone' });
    ib.box('metal', 3.6, 0, D - 0.7, 5.2, 1.9, D - 0.1, [0.5, 0.52, 0.55], true); ib.act('desk', 0, 3.6, 1.4); furn.plant(ib, -5, D - 1); lootSome(ib, rng, 'office', [[-3, 0.78, 4.5], [3, 0.78, 4.5]]); ib.act('exit', 0, 0.9, 1.4); },
  // ---- residential and commercial towers: a lobby with an elevator up
  apartment(ib, rng, door) { const W = 12, D = 10, H = 4.2; ib.room(W, D, H, { wall: [0.95, 0.9, 0.8], floor: [0.85, 0.82, 0.76] }); furn.counter(ib, -2, 2, 3.5, 1.1, [0.5, 0.35, 0.2]); counterStaff(ib, 0, 4.6, { name: 'Doorman', shirt: '#2a2a40' });
    furn.sofa(ib, -4, 6.5, 2.2, [0.3, 0.45, 0.6]); furn.plant(ib, -5.4, D - 0.8); furn.plant(ib, 5.4, D - 0.8); furn.rug(ib, -4, 6.5, 3, 2.4, [0.6, 0.2, 0.2]);
    ib.box('metal', 2.6, 0, D - 0.12, 4.6, 2.6, D - 0.05, [0.7, 0.72, 0.75]); ib.box('lamp', 3.4, 2.8, D - 0.1, 3.8, 3.0, D - 0.05, [1, 1, 1]); ib.act('elevator', 3.6, D - 0.9, 1.4); ib.act('exit', 0, 0.9, 1.4); },
  tower(ib, rng, door) { const W = 16, D = 12, H = 5; ib.room(W, D, H, { wall: [0.82, 0.84, 0.86], floor: [0.2, 0.21, 0.24], trim: [0.7, 0.6, 0.3] }); furn.counter(ib, -3, 3, 4, 1.1, [0.15, 0.15, 0.17]);
    ib.peds.push({ x: 0, z: 5.1, yaw: Math.PI, act: 'idle', name: 'Reception' }, { x: -5, z: 6, yaw: 0, guard: true, patrol: [[-5, 4], [-5, 9], [5, 9], [5, 4]] }); furn.plant(ib, -7.2, D - 0.8); furn.plant(ib, 7.2, D - 0.8);
    for (const x of [-4, 4]) { ib.box('metal', x - 1, 0, D - 0.12, x + 1, 2.6, D - 0.05, [0.75, 0.75, 0.78]); ib.act('elevator', x, D - 0.9, 1.4); } furn.sofa(ib, 5, 2.5, 2.4, [0.15, 0.15, 0.18]); ib.act('exit', 0, 0.9, 1.4); },
  flat(ib, rng, door) { const W = 12, D = 10, H = 3.2; ib.room(W, D, H, pal(rng, 'house')); ib.box('wall', -0.1, 0, 5.5, 6, H, 5.7, [0.9, 0.88, 0.84], true);                         // bedroom wall
    furn.sofa(ib, -3, 3.2, 2.4, [rng() * 0.5 + 0.3, rng() * 0.4 + 0.2, rng() * 0.4 + 0.2], 1); furn.tv(ib, -3, 1.0); furn.rug(ib, -3, 2.3, 3.2, 2.2, [0.4, 0.5, 0.6]); furn.table(ib, -3, 2.1, 1.0, 0.5);
    furn.counter(ib, -5.5, -1.5, D - 0.6, 0.95, [0.9, 0.9, 0.88]); furn.fridge(ib, -0.8, D - 0.5, 0.8); furn.bed(ib, 3, 8.2, [0.6, 0.7, 0.85]); furn.plant(ib, 5.4, 4.8);
    ib.box('metal', 4.6, 0, 6.0, 5.6, 0.9, 6.7, [0.25, 0.26, 0.28], true); ib.act('safe', 4.6, 6.9, 1.3, { dur: 3.5 }); if (rng() < 0.7) ib.peds.push({ x: -3, z: 3.2, yaw: Math.PI, act: 'idle' });
    lootSome(ib, rng, 'apartment', [[-3, 0.8, 2.1], [3, 0.6, 8.2], [-3.5, 0.97, D - 0.6]]); ib.act('elevator', 0, 0.9, 1.4); ib.exit = { x: 0, z: 0.9 }; },
  officefloor(ib, rng, door) { const W = 18, D = 14, H = 3.4; ib.room(W, D, H, pal(rng, 'office'));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = -6 + i * 4, z = 3.5 + j * 3.2; furn.desk(ib, x, z, rng); ib.box('fabric', x - 0.75, 0, z + 0.45, x + 0.75, 1.25, z + 0.52, [0.45, 0.5, 0.55], true); if (rng() < 0.45) ib.peds.push({ x, z: z - 0.65, yaw: 0, act: rng() < 0.5 ? 'idle' : 'phone' }); }
    ib.box('metal', 7.6, 0, 1.0, 8.4, 1.3, 1.6, [0.4, 0.6, 0.9], true); ib.act('desk', -6, 2.9, 1.3); ib.act('desk', 6, 9.3, 1.3); lootSome(ib, rng, 'officefloor', [[-2, 0.78, 3.5], [2, 0.78, 6.7], [6, 0.78, 9.9], [-6, 0.78, 9.9]]);
    ib.act('elevator', 0, 0.9, 1.4); ib.exit = { x: 0, z: 0.9 }; },
  house(ib, rng, door) { const W = 11, D = 10, H = 3; ib.room(W, D, H, pal(rng, 'house')); ib.box('wall', -5.5, 0, 6, -1, H, 6.2, [0.9, 0.86, 0.8], true);
    furn.sofa(ib, 2.5, 3.5, 2.4, [0.55, 0.4, 0.3], 1); furn.tv(ib, 2.5, 1.0); furn.rug(ib, 2.5, 2.6, 3, 2.2, [0.7, 0.55, 0.3]); furn.counter(ib, -5, -2, 4, 0.95, [0.9, 0.9, 0.86]); furn.fridge(ib, -4.8, 1.2, 0.8);
    furn.table(ib, -3.2, 2.2, 1.2, 0.8); furn.chair(ib, -3.8, 2.2); furn.chair(ib, -2.6, 2.2); furn.bed(ib, -3.5, 8.2, [0.85, 0.6, 0.6]); ib.box('metal', 4.2, 0, D - 0.8, 5.2, 1.0, D - 0.1, [0.25, 0.26, 0.28], true); ib.act('safe', 4.7, D - 1.5, 1.3, { dur: 3.5 });
    if (rng() < 0.6) ib.peds.push({ x: 2.5, z: 3.5, yaw: Math.PI, act: 'idle' }); lootSome(ib, rng, 'house', [[-3.2, 0.8, 2.2], [2.5, 0.5, 3.5], [-3.5, 0.6, 8.2], [-4.6, 0.97, 4]]); ib.act('exit', 0, 0.9, 1.4); },
  mansion(ib, rng, door) { const W = 20, D = 16, H = 6.5; ib.room(W, D, H, { wall: [0.95, 0.93, 0.88], floor: [0.92, 0.9, 0.86], trim: [0.75, 0.6, 0.25] }); furn.rug(ib, 0, 7, 6, 9, [0.55, 0.1, 0.12]);
    ib.box('wood', -3, 0, 11, 3, 0.4, 16, [0.4, 0.2, 0.12], 'plat'); ib.box('wood', -3, 0.4, 12, 3, 0.8, 16, [0.4, 0.2, 0.12], 'plat'); ib.box('wood', -3, 0.8, 13, 3, 1.2, 16, [0.4, 0.2, 0.12], 'plat'); ib.box('wood', -10, 2.8, 13, 10, 3.0, 16, [0.4, 0.2, 0.12], 'plat');
    for (const x of [-7, 7]) { ib.box('trim', x - 0.35, 0, 7 - 0.35, x + 0.35, H, 7 + 0.35, [0.95, 0.95, 0.92], true); furn.plant(ib, x, 3); }
    for (let i = 0; i < 4; i++) { ib.box('gold', -9.95, 2, 2 + i * 3, -9.9, 3.6, 3.4 + i * 3, [0.8, 0.6, 0.2]); ib.box('trim', -9.9, 2.15, 2.15 + i * 3, -9.85, 3.45, 3.25 + i * 3, [rng(), rng() * 0.6, rng() * 0.5]); }
    furn.sofa(ib, 6, 4, 3, [0.9, 0.88, 0.8]); ib.box('metal', 8.4, 0, D - 1.0, 9.6, 1.4, D - 0.1, [0.2, 0.2, 0.22], true); ib.act('safe', 9, D - 1.8, 1.4, { dur: 5 });
    ib.peds.push({ x: 0, z: 9, yaw: Math.PI, act: 'idle', name: 'Butler', shirt: '#1a1a1e' }, { x: 5, z: 6, yaw: 0, guard: true, patrol: [[5, 4], [5, 12], [-5, 12], [-5, 4]] });
    lootSome(ib, rng, 'mansion', [[6, 0.5, 4], [-6, 0, 10], [3, 3.0, 15], [-8, 3.0, 15]]); ib.act('exit', 0, 0.9, 1.4); },
  warehouse(ib, rng, door) { const W = 22, D = 26, H = 9; ib.room(W, D, H, { wall: [0.55, 0.57, 0.6], floor: [0.45, 0.45, 0.44], lightC: [0.9, 0.95, 1] });
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) { const x = -7 + i * 7, z = 5 + j * 5.2; const h = 1 + Math.floor(rng() * 3);
      for (let k = 0; k < h; k++) ib.prop('loot_crate', x + (rng() - 0.5) * 0.2, k * 0.62, z, rng() * 0.2, 1.6); ib.cols.push([x, h * 0.31, z, 0.75, h * 0.31, 0.5, 'solid']); if (rng() < 0.5) ib.act('crate', x, z - 1.2, 1.3, { dur: 2.5 }); }
    ib.prop('truck', 8, 0, 4, Math.PI / 2, 1, [0.3, 0.35, 0.4, 0]); ib.cols.push([8, 1.4, 4, 3.7, 1.4, 1.2, 'solid']); ib.peds.push({ x: -8, z: 3, yaw: 0, guard: true, patrol: [[-8, 3], [-8, 22], [8, 22], [8, 10]] });
    lootSome(ib, rng, 'warehouse', [[0, 0, 12], [-7, 0, 22], [7, 0, 18]]); ib.act('exit', 0, 0.9, 1.4); },
  // ---- the bank: a high-pressure job
  bank(ib, rng, door) { const W = 18, D = 17, H = 5; ib.room(W, D, H, { wall: [0.86, 0.82, 0.74], floor: [0.9, 0.88, 0.84], trim: [0.75, 0.6, 0.25], lightC: [1, 0.92, 0.8] });
    // teller line with glass
    ib.box('wood', -8, 0, 8.2, 8, 1.15, 9.0, [0.35, 0.2, 0.12], true); ib.box('glass', -8, 1.15, 8.55, 8, 2.4, 8.62, [0.75, 0.85, 0.9]); ib.box('gold', -8, 2.4, 8.4, 8, 2.5, 8.8, [0.8, 0.62, 0.25]);
    ib.box('wood', 6.4, 0, 9.0, 8, 1.15, 9.2, [0.35, 0.2, 0.12]); ib.zones.push([-9, 9.0, 9, 17]);                                     // behind the counter = staff only
    for (let i = 0; i < 3; i++) ib.peds.push({ x: -5 + i * 4, z: 10, yaw: Math.PI, act: 'idle', teller: true, shirt: '#e8e4dc', pants: '#2c3440' });
    for (let i = 0; i < 2; i++) ib.peds.push({ x: -6 + i * 12, z: 4, yaw: 0, guard: true, patrol: i ? [[6, 3], [6, 7], [2, 7], [2, 3]] : [[-6, 3], [-6, 7], [-2, 7], [-2, 3]] });
    customers(ib, rng, 2, 10, 7); furn.rug(ib, 0, 4.5, 5, 5, [0.2, 0.3, 0.55]); for (const x of [-7.5, 7.5]) furn.plant(ib, x, 1.2);
    // the vault: a round steel door in the back wall
    ib.box('metal', -2.2, 0, D - 0.4, 2.2, 3.6, D - 0.05, [0.42, 0.44, 0.48], true); ib.box('gold', -1.6, 0.4, D - 0.45, 1.6, 3.2, D - 0.4, [0.62, 0.6, 0.55]); ib.box('metal', -0.35, 1.45, D - 0.6, 0.35, 2.15, D - 0.45, [0.85, 0.85, 0.8]);
    ib.act('vault', 0, D - 1.3, 1.6); ib.act('exit', 0, 0.9, 1.4); ib.cams = [{ x: -8.4, y: H - 0.4, z: 1, yaw0: 0.6 }, { x: 8.4, y: H - 0.4, z: 15.8, yaw0: Math.PI + 0.6 }, { x: -8.4, y: H - 0.4, z: 15.8, yaw0: Math.PI - 0.6 }];
    ib.box('red', -8.6, H - 0.6, 1, -8.5, H - 0.5, 1.1, [1, 0, 0]); },
};
const D_ = (ib) => ib.D;
