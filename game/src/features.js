// ============================================================================ features.js
// Ideas borrowed from a lot of other games, wired into Port Mango's heat, cash, map, phone and save:
// leaf glider, ground pound, haystack leaps, banana-peel traps, nitro / drifting / near misses / slipstream,
// unique stunt jumps, time trials, taxi fares / pizza runs / island boat tours, fishing, the fur groomer
// (Pay 'n' Spray), car radio, weather, businesses, a pet dog, cheat codes, ziplines, graffiti tags, photo
// bounties, Bigfoot, midnight fireworks, bullet-time dives, daily challenges and achievements.
'use strict';

Object.assign(ITEMS, { fish_snapper: { name: 'Red Snapper', value: 60, cat: 'food' }, fish_bass: { name: 'Lake Bass', value: 45, cat: 'food' }, fish_tuna: { name: 'Bluefin Tuna', value: 220, cat: 'food' },
  fish_gar: { name: 'Swamp Gar', value: 90, cat: 'food' }, fish_boot: { name: 'Old Boot', value: 2, cat: 'misc' }, fish_gold: { name: 'GOLDEN BANANAFISH', value: 2500, cat: 'legend' } });
const ACHIEVEMENTS = [
  ['sync1', 'Leap of Faith', 'Sync your first viewpoint'], ['syncall', 'Eagle Vision', 'Sync every viewpoint'], ['idol', 'Temple Run', 'Escape the temple with the Golden Idol'], ['dig', 'X Marks the Spot', 'Dig up the pirate treasure'],
  ['stunt1', 'Airtime', 'Land a unique stunt jump'], ['stuntall', 'Stunt Monkey', 'Land every unique stunt jump'], ['gold', 'Podium', 'Win gold in a time trial'], ['taxi', 'Crazy Primate', 'Complete 3 taxi fares'],
  ['pizza', 'Hot & Fresh', 'Finish a pizza run'], ['tour', 'Island Hopper', 'Finish an island boat tour'], ['fish', 'Gone Fishing', 'Catch a fish'], ['legend', 'Legendary Angler', 'Catch the Golden Bananafish'],
  ['drift', 'Sideways', 'Bank a 3,000 point drift'], ['geyser', 'Hydro Jump', 'Ride a hydrant geyser'], ['pet', 'Good Boy', 'Adopt a dog'], ['tags', 'Bananas Were Here', 'Spray every tag spot'],
  ['bigfoot', 'Believer', 'Photograph Bigfoot'], ['biz', 'Mogul', 'Own a business'], ['zip', 'Zip It', 'Ride a zipline end to end'], ['cheat', 'Cheater Cheater', 'Enter a cheat code'], ['fireworks', 'Happy New Day', 'Watch the midnight fireworks'] ];
const CHALLENGES = [['props smashed', 10, 'Smash 10 props'], ['pockets picked', 3, 'Pick 3 pockets'], ['fish caught', 2, 'Catch 2 fish'], ['near misses', 5, 'Get 5 near misses'], ['shops robbed', 1, 'Rob a till'],
  ['taxi fares', 1, 'Complete a taxi fare'], ['places discovered', 1, 'Discover a new place'], ['officers floored', 3, 'Floor 3 Animal Control officers'], ['stunt jumps', 1, 'Land a stunt jump'], ['drift points', 4000, 'Drift 4,000 points']];
const STATIONS = [{ name: 'Radio Off' }, { name: 'BANANA FM — island hits', bpm: 112, scale: [0, 2, 4, 7, 9], root: 60, wave: 'triangle' }, { name: 'JUNGLE BEAT — drums all day', bpm: 128, drums: 1, scale: [0, 3, 5, 7, 10], root: 45, wave: 'square' },
  { name: 'TALK PRIMATE — call-in radio', talk: 1, scale: [0, 4, 7], root: 72, wave: 'sine' }];
const DJ = ['Caller says a monkey stole his sandwich. Sir, that is the monkey\'s sandwich now.', 'Traffic: the causeway is clear, the wilds are wild, and Animal Control is out of coffee.', 'Weather: hot, sticky, chance of bananas.',
  'Reminder: the Last Stop sells bait AND gas. Do not mix them up.', 'Rumour has it something big walks Howler Peak at night. Probably just Gary.', 'Local man finds pirate treasure, refuses to say where. Wise man.', 'Up next: a song about coconuts. They are all about coconuts.'];

class Features {
  constructor(g) { const W = g.W; this.g = g; this.W = W; this.t = 0;
    this.state = { stunts: {}, trials: {}, owned: {}, bounties: {}, tags: {}, ach: {}, pet: false, day: -1, chal: null, chalBase: {}, zips: {} };
    this.peels = []; this.job = null; this.race = null; this.fish = null; this.zip = null; this.glide = false; this.pound = false; this.nitro = 0.5; this.drift = null; this.passes = new Map(); this.radio = 0; this.radioNext = 0; this.radioStep = 0;
    this.weather = { kind: 'clear', w: 0, target: 0, next: 400 + Math.random() * 300, flash: 0, thunderT: 0 }; this.bigfoot = null; this.fireworks = null; this.lastDay = g.dayTime; this.cheatBuf = '';
    this.buildMeshes(); this.buildWorld();
    g.systems.stuntLanding = (v) => this.stuntLanding(v);
    this.hud = document.getElementById('feat'); if (!this.hud) { this.hud = document.createElement('div'); this.hud.id = 'feat'; this.hud.className = 'ui'; document.body.appendChild(this.hud); }
    if (!window.__cheatBound) { window.__cheatBound = true; addEventListener('keydown', e => { if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const f = window.game && window.game.features; if (f && /^Key[A-Z]$/.test(e.code)) f.cheatKey(e.code[3]); }); } }
  // ---------------------------------------------------------------- meshes (built once per page)
  buildMeshes() { const W = this.W; if (W.meshes.od_hay) return; const add = (id, build, opts) => { const b = new MeshBuilder(); build(b); const m = b.build(W.R, id, Object.assign({ icap: 32 }, opts || {})); if (opts && opts.noShadow) m.noShadow = true; W.meshes[id] = m; return m; };
    add('od_hay', b => { odg(b, 'wood'); for (let i = 0; i < 3; i++) OB.box(b, -1.6 + i * 1.07, 0, -1.1, -0.55 + i * 1.07, 0.9, 1.1, [0.86, 0.72, 0.36]); OB.blob(b, 0, 0.9, 0, 1.7, 0.7, 1.2, [0.9, 0.78, 0.4], 5, 0.25, 4, 8); });
    add('od_ramp', b => { odg(b, 'wood'); const c = [0.55, 0.42, 0.28], s = [0.45, 0.33, 0.2]; const P = (x, y, z) => [x, y, z];
      const q = (a, bq, cq, d, n, col) => { const i = [a, bq, cq, d].map(p => b.vert(p, n, col)); b.quad(i[0], i[1], i[2], i[3]); };
      const L = 10, H = 2.6, w = 2.5, nl = Math.hypot(H, L); q(P(-w, 0, 0), P(w, 0, 0), P(w, H, L), P(-w, H, L), [0, L / nl, -H / nl], c); q(P(-w, 0, L), P(w, 0, L), P(w, H, L), P(-w, H, L), [0, 0, 1], s);
      for (const sx of [-1, 1]) { const x = sx * w; b.tri(b.vert(P(x, 0, 0), [sx, 0, 0], s), b.vert(P(x, 0, L), [sx, 0, 0], s), b.vert(P(x, H, L), [sx, 0, 0], s)); }
      b.group('od_red', { double: true, rough: 0.6 }); for (let i = 0; i < 5; i++) { const z = i * 2 + 0.5; OB.box(b, -2.4, z / L * H + 0.01, z, 2.4, z / L * H + 0.05, z + 0.25, [0.9, 0.85, 0.2]); } });
    add('od_gate', b => { b.group('od_gate', { double: true, rough: 0.3, em: [0.2, 0.9, 1, 3] }); for (const x of [-5, 5]) OB.box(b, x - 0.2, 0, -0.2, x + 0.2, 5, 0.2, [0.3, 0.9, 1]); OB.box(b, -5, 4.8, -0.15, 5, 5.2, 0.15, [0.3, 0.9, 1]); }, { noShadow: true });
    add('od_leaf', b => { odg(b, 'leaf'); OB.blob(b, 0, 0, 0, 1.5, 0.12, 0.8, [0.3, 0.6, 0.2], 3, 0.1, 3, 10); odg(b, 'bark'); OB.tube(b, [0, -0.05, -0.9], [0, -0.1, 1.0], 0.04, 0.03, 4, [0.4, 0.5, 0.2]); });
    add('od_rain', b => { b.group('od_rainm', { rough: 0.2, em: [0.5, 0.56, 0.66, 0.06] }); OB.box(b, -0.006, 0, -0.006, 0.006, 0.55, 0.006, [0.62, 0.68, 0.78]); }, { noShadow: true, icap: 1400 });
    add('od_splash', b => { b.group('od_splashm', { rough: 0.15, em: [0.6, 0.66, 0.75, 0.04] }); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, c = Math.cos(a), s = Math.sin(a); OB.box(b, c * 0.07 - 0.012, 0, s * 0.07 - 0.012, c * 0.07 + 0.012, 0.05 + (k % 2) * 0.03, s * 0.07 + 0.012, [0.78, 0.84, 0.92]); } }, { noShadow: true, icap: 256 });
    [[1, 0.3, 0.3], [0.3, 1, 0.5], [0.4, 0.6, 1], [1, 0.9, 0.3], [1, 0.4, 1]].forEach((c, k) => add('od_spark' + k, b => { b.group('od_spark' + k, { rough: 0.3, em: [...c, 6] }); OB.cyl(b, 0, 0, -0.5, 0, 0, 0.5, 4, c); OB.cyl(b, 0, 0, 0, 0.5, 0.5, 0, 4, c); }, { noShadow: true, icap: 128 }));
  add('od_bobber', b => { b.group('od_red', { rough: 0.5 }); OB.blob(b, 0, 0.06, 0, 0.08, 0.08, 0.08, [0.9, 0.1, 0.1], 1, 0, 3, 6); odg(b, 'paint'); OB.blob(b, 0, 0.13, 0, 0.05, 0.03, 0.05, [1, 1, 1], 2, 0, 3, 6); });
    add('od_tag', b => { b.group('od_tagm', { double: true, rough: 0.5, em: [1, 0.85, 0.2, 2.2] }); OB.box(b, -0.9, -0.55, 0, 0.9, 0.55, 0.03, [1, 0.8, 0.15]); b.group('od_tagd', { double: true, rough: 0.6, em: [1, 0.25, 0.6, 2.2] });
      OB.box(b, -0.55, 0.05, 0.03, -0.25, 0.35, 0.05, [1, 0.3, 0.7]); OB.box(b, 0.25, 0.05, 0.03, 0.55, 0.35, 0.05, [1, 0.3, 0.7]); OB.box(b, -0.5, -0.4, 0.03, 0.5, -0.25, 0.05, [1, 0.3, 0.7]); }, { noShadow: true });
    add('od_tagspot', b => { b.group('od_dark', { double: true, rough: 1 }); for (const [x0, y0, x1, y1] of [[-0.9, 0.5, 0.9, 0.55], [-0.9, -0.55, 0.9, -0.5], [-0.9, -0.55, -0.85, 0.55], [0.85, -0.55, 0.9, 0.55]]) OB.box(b, x0, y0, 0, x1, y1, 0.02, [0.95, 0.85, 0.2]); }, { noShadow: true }); }
  // ---------------------------------------------------------------- placements (ramps get colliders, so only once per page)
  buildWorld() { const W = this.W; if (W.feat) { Object.assign(this, W.feat); return; } const F = {};
    const vp = (id) => W.viewpoints.find(v => v.id === id) || { x: 0, y: 0, z: 0 };
    F.ramps = [[-1340, 156, Math.PI, 'Highway\'s End Drop'], [-786, 95, Math.PI / 2, 'Strait Beach Launch'], [-1112, 36, 1.69, 'Camp Road Hop'], [-1418, -8, 0.64, 'Mountain Switchback'], [30, 30, 0, 'Banyan Park Bounce'], [330, -260, Math.PI / 2, 'Surf\'s Up'], [1362, 180, Math.PI / 2, 'Lighthouse Leap'], [240, -1376, Math.PI, 'Skull Key Plunge']]
      .map(([x, z, yaw, name], i) => ({ id: 'r' + i, x, z, yaw, name, y: terrainH(x, z) }));
    for (const r of F.ramps) { for (let k = 0; k < 10; k++) { const h = (k + 0.5) / 10 * 2.6 - 0.13; W.addCollider([0, h / 2, k + 0.5, 2.5, Math.max(0.05, h / 2), 0.5, 'curb'], r.x, r.y, r.z, r.yaw, 1, { asset: 'od_ramp' }); } r.M = M4.trs([r.x, r.y, r.z], r.yaw, 1); }
    const hay = [[-1176, 437], [1452, 176], [-1478, -290], [776, -396], [-1612, 206]]; const towers = W.statics.filter(s => s.asset && s.asset.startsWith('bld_tower') && W.assets[s.asset].cols).map(s => ({ s, top: s.y + (W.assets[s.asset].cols[0][1] + W.assets[s.asset].cols[0][4]) * s.scale })).sort((a, b) => b.top - a.top);
    for (const t of towers.slice(0, 3)) { const c = W.assets[t.s.asset].cols[0]; const q = M4.xformP(t.s.M, [c[0] + c[3] * 0.6, 0, c[2] + c[5] + 2.2]); hay.push([q[0], q[2]]); }
    F.hay = hay.map(([x, z]) => ({ x, z, y: terrainH(x, z), M: M4.trs([x, terrainH(x, z), z], x * 0.1, 1) }));
    // ziplines: from the high points down
    const top = towers[0], tc = top && W.assets[top.s.asset].cols[0], tp = top ? M4.xformP(top.s.M, [tc[0], 0, tc[2]]) : [0, 0, 0];
    F.zips = [[vp('summit'), [-1160, 0, -20], 'Summit to Lake Bonobo'], [vp('lookout'), [-1030, 0, 110], 'Lookout to Camp Kumbaya'], [vp('lighthouse'), [1408, 0, 236], 'Lighthouse to the Cove'], [vp('temple'), [728, 0, -402], 'Temple to the Pier'],
      [{ x: tp[0], y: (top ? top.top : 40) + 0.2, z: tp[2] }, [30, 0, 95], 'Tower to Banyan Park']].map(([a, b, name], i) => { const A = [a.x, a.y + 2.6, a.z], B = [b[0], terrainH(b[0], b[2]) + 2.2, b[2]]; return { id: 'z' + i, A, B, name, L: V3.dist(A, B) }; });
    F.zips.forEach((z, i) => { const b = new MeshBuilder(); odg(b, 'metal'); const n = 24; for (let k = 0; k < n; k++) { const p0 = this.zipAt(z, k / n), p1 = this.zipAt(z, (k + 1) / n); OB.tube(b, p0, p1, 0.035, 0.035, 4, [0.25, 0.25, 0.27]); }
      for (const P of [z.A, z.B]) OB.tube(b, [P[0], P[1] - 2.7, P[2]], [P[0], P[1] + 0.3, P[2]], 0.12, 0.1, 5, [0.4, 0.32, 0.22]); z.mesh = b.build(W.R, '_zip' + i, { icap: 1 }); });
    // graffiti tag spots on building fronts, spread around the city
    const blds = W.statics.filter(s => W.assets[s.asset] && W.assets[s.asset].bld && W.assets[s.asset].cols && Math.abs(s.x) < 520 && Math.abs(s.z) < 520).sort((a, b) => (a.x * 0.013 + a.z * 0.007) - (b.x * 0.013 + b.z * 0.007));
    F.tags = []; for (let i = 0; i < 12 && blds.length; i++) { const s = blds[Math.floor((i + 0.5) / 12 * blds.length)], c = W.assets[s.asset].cols[0]; const q = M4.xformP(s.M, [c[0] - c[3] * 0.55, 2.6, c[2] + c[5] + 0.06]); F.tags.push({ id: 't' + i, x: q[0], y: s.y + 2.6, z: q[2], yaw: s.yaw, M: M4.trs([q[0], s.y + 2.6, q[2]], s.yaw, 1) }); }
    // the fur groomer, next to a clothes shop
    const drip = W.points.find(q => q.type === 'shop' && (q.name === 'DRIP' || q.name === 'SURF SHACK')) || { x: 60, z: 0, yaw: 0 }; const dy = (drip.yaw || 0) * Math.PI / 180;
    F.groomer = { x: drip.x + Math.cos(dy) * 4.5 + Math.sin(dy) * 1.5, z: drip.z - Math.sin(dy) * 4.5 + Math.cos(dy) * 1.5 };
    const laund = W.points.find(q => q.type === 'laundromat') || { x: 0, z: 0 }, ls = W.wildPOI.find(q => q.id === 'laststop') || {}, camp = W.wildPOI.find(q => q.id === 'camp') || {}, rent = W.rentals.find(r => r.id === 'strait') || {}, cot = W.wildPOI.find(q => q.id === 'cottage') || {};
    F.biz = [{ id: 'laststop', name: 'Last Stop Bait & Gas', x: ls.x + 5, z: ls.z - 5, price: 12000, income: 260 }, { id: 'boats', name: 'Strait Beach Boat Rental', x: rent.x, z: rent.z + 3, price: 8000, income: 180 },
      { id: 'camp', name: 'Camp Kumbaya', x: camp.x + 16, z: camp.z + 6, price: 6000, income: 130 }, { id: 'suds', name: 'Suds & Bucks Laundromat', x: laund.x + 2, z: laund.z + 2, price: 20000, income: 420 }, { id: 'bnb', name: "Keeper's Cottage B&B", x: cot.x + 5, z: cot.z, price: 9000, income: 200 }];
    // fishing: the ends of every pier, the lake shore, the strait beach
    F.fishSpots = []; for (const s of W.statics) if (s.asset === 'pier') { for (const e of [-11, 11]) { const q = M4.xformP(s.M, [0, 2.1, e]); if (terrainH(q[0], q[2]) < W.seaY - 0.5) F.fishSpots.push({ x: q[0], y: q[1], z: q[2], water: 'sea' }); } }
    F.fishSpots.push({ x: -1050, z: 22, water: 'lake' }, { x: -1100, z: -168, water: 'lake' }, { x: -712, z: 60, water: 'sea' }, { x: -440, z: 300, water: 'swamp' });
    for (const f of F.fishSpots) if (f.y == null) f.y = terrainH(f.x, f.z);
    // time trials
    F.trials = [{ id: 'city', name: 'Port Mango Sprint', start: [0, -150, 0], cps: [[0, -60], [120, -60], [120, 120], [-120, 120], [-120, -120], [0, -120], [0, -160]], medals: [70, 85, 105] },
      { id: 'rally', name: 'Mt. Primate Rally', start: [-1345, 162, 2.4], cps: [[-1300, 112], [-1380, 40], [-1440, -40], [-1470, -120], [-1424, -186], [-1466, -236], [-1480, -284]], medals: [52, 66, 85] }];
    W.feat = F; Object.assign(this, F); }
  zipAt(z, u) { const A = z.A, B = z.B, sag = Math.min(6, z.L * 0.025) * 4 * u * (1 - u); return [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - sag, A[2] + (B[2] - A[2]) * u]; }
  // smooth ramp surfaces for cars (the colliders underneath are steps, for walking)
  rampY(x, z, y) { let best = -1e9; for (const r of this.ramps) { const dx = x - r.x, dz = z - r.z, c = Math.cos(r.yaw), s = Math.sin(r.yaw), lx = c * dx - s * dz, lz = s * dx + c * dz; if (Math.abs(lx) > 2.6 || lz < 0 || lz > 10) continue; const h = r.y + lz / 10 * 2.6; if (y > h - 1.6 && h > best) best = h; } return best; }
  ach(id) { const g = this.g; if (this.state.ach[id]) return; const a = ACHIEVEMENTS.find(q => q[0] === id); if (!a) return; this.state.ach[id] = 1; g.ui.toast(`🏆 ACHIEVEMENT · ${a[1]} — ${a[2]}`, 4.5); g.audio.play('levelup'); g.skills.addXp(100); }
  stat(k, n) { const S = this.g.systems.stats; S[k] = (S[k] || 0) + (n == null ? 1 : n); }
  // ---------------------------------------------------------------- per frame
  update(dt, input) { const g = this.g, p = g.player, S = g.systems; this.t += dt; if (S.ammo.peel == null) S.ammo.peel = 5;
    this.updateWeather(dt); this.updateDay(); this.updateFireworks(dt); this.updateBigfoot(dt);
    if (g.interiors && g.interiors.inside) { this.renderHud(); return; }
    this.updateMoves(dt, input); this.updateZip(dt, input); this.updatePeels(dt);
    if (p.vehicle) this.updateDriving(dt, input); else { this.drift = null; if (this.radio && !this.headphones) this.setRadio(0, true); }
    this.updateRace(dt); this.updateJob(dt, input); this.updateFishing(dt, input); this.updateRadio();
    if (input.pressed && input.pressed.KeyB) this.startActivity();
    if (input.pressed && input.pressed.KeyR && p.vehicle) this.setRadio((this.radio + 1) % STATIONS.length);
    this.renderHud(); }
  // ---------------------------------------------------------------- movement extras: glider, ground pound, haystacks, bullet time, geysers
  updateMoves(dt, input) { const g = this.g, p = g.player, W = this.W; if (p.vehicle || this.zip) { this.glide = false; return; }
    const unlocked = Object.keys(g.wild.state.synced).length > 0;
    if (unlocked && !this.state.gliderTold) { this.state.gliderTold = 1; g.ui.say('Pockets', 'A banana leaf the size of a surfboard. Hold SPACE while falling to glide. This changes everything.', 5); }
    const gy = W.groundAt(p.pos[0], p.pos[2], p.pos[1] + 0.2, 0, p.tmp).y, h = p.pos[1] - gy;
    // glide: hold jump while falling
    if (unlocked && p.state === 'air' && input.jump && p.vel[1] < -1.5 && h > 2.2 && !p.melee && !p.swing && p.stunT <= 0) { if (!this.glide) { this.glide = true; g.audio.play('whoosh', 0.5); }
      p.vel[1] = Math.max(p.vel[1], -2.4) + 0.5 * dt; const f = p.inputMag > 0.1 ? p.inputDir : [Math.sin(p.yaw), 0, Math.cos(p.yaw)], hs = Math.hypot(p.vel[0], p.vel[2]), want = 10.5;
      p.vel[0] += (f[0] * want - p.vel[0]) * Math.min(1, dt * 1.6); p.vel[2] += (f[2] * want - p.vel[2]) * Math.min(1, dt * 1.6); p.peakY = p.pos[1]; p.stamina = Math.max(0, p.stamina - dt * 4); if (hs > 3) p.yaw = Math.atan2(p.vel[0], p.vel[2]); }
    else this.glide = false;
    // ground pound: crouch in the air
    if (p.state === 'air' && input.crouchPressed && h > 1.8 && !this.pound) { this.pound = true; p.vel = [0, -30, 0]; g.audio.play('whoosh'); }
    if (this.pound && (p.onGround || p.state !== 'air')) { this.pound = false; g.cam.shake = 0.35; g.hitStop = 0.06; g.audio.play('thud'); p.addFlow(8, 'GROUND POUND'); p.stunT = 0; p.rollT = 0;
      for (const t of g.npcs.targetsNear(p.pos, 3.6)) g.combat.hitNPC(t, 2.5, p.pos); if (g.props) g.props.playerHit(p, 3.6, 7); for (let i = 0; i < 6; i++) p.fx.push({ kind: 'land', t: i * 0.02 }); }
    // haystacks: land in one from anywhere and walk away
    if (p.onGround && p.prevAirFall > 3) { for (const hb of this.hay) if (Math.hypot(hb.x - p.pos[0], hb.z - p.pos[2]) < 2.4) { p.stunT = 0; p.rollT = 0; p.vel = [0, 0, 0]; p.addFlow(10, 'LEAP OF FAITH'); g.audio.play('slide'); for (let i = 0; i < 6; i++) g.combat.fx.push({ kind: 'smoke', pos: [hb.x + (Math.random() - 0.5) * 2, hb.y + 1, hb.z + (Math.random() - 0.5) * 2], t: 1, life: 1, s: 0.5 }); if (!g.systems.seenByAC) g.systems.heat = Math.max(0, g.systems.heat - 0.6); break; } }
    p.prevAirFall = p.state === 'air' ? Math.max(p.prevAirFall || 0, (p.peakY ?? p.pos[1]) - p.pos[1]) : 0;
    // bullet time: dash while aiming in mid-air
    if (p.state === 'air' && p.aiming && input.dashPressed && !(g.slowMo > 0)) { g.slowMo = 1.4; p.addFlow(6, 'BULLET TIME'); }
    if (g.props) for (const q of g.props.geysers) if (q.rode && !q.counted) { q.counted = true; this.ach('geyser'); } }
  // ---------------------------------------------------------------- ziplines
  updateZip(dt, input) { const z = this.zip; if (!z) return; const g = this.g, p = g.player; z.u = Math.min(1, z.u + dt * 17 / z.line.L * (z.u < 0.1 ? 0.6 + z.u * 4 : 1)); const q = this.zipAt(z.line, z.u);
    p.pos = [q[0], q[1] - 1.55, q[2]]; p.vel = [(z.line.B[0] - z.line.A[0]) / z.line.L * 17, 0, (z.line.B[2] - z.line.A[2]) / z.line.L * 17]; p.state = 'air'; p.onGround = false; p.peakY = p.pos[1]; p.yaw = Math.atan2(p.vel[0], p.vel[2]);
    if (Math.random() < dt * 20) g.audio.play('whoosh', 0.06);
    if (z.u >= 1 || input.jumpPressed) { if (z.u >= 1) { this.state.zips[z.line.id] = 1; this.ach('zip'); p.addFlow(8, 'ZIPLINE'); } this.zip = null; p.vel[1] = 2; } }
  // ---------------------------------------------------------------- banana peels (slingshot ammo, key 1-6 / wheel)
  addPeel(pos) { const y = this.W.groundAt(pos[0], pos[2], pos[1] + 0.5, 0, this.g.player.tmp).y; this.peels.push({ x: pos[0], y, z: pos[2], t: 60 }); }
  updatePeels(dt) { const g = this.g; for (const pl of this.peels) { pl.t -= dt; if (pl.t <= 0) continue;
      for (const l of [g.npcs.peds, g.npcs.ac, g.npcs.goons]) for (const n of l) if (n.alive && n.knock <= 0 && Math.hypot(n.pos[0] - pl.x, n.pos[2] - pl.z) < 0.7 && Math.abs(n.pos[1] - pl.y) < 1) { n.knockDown(2.5, [pl.x - 0.5, pl.y, pl.z]); pl.t = 0; g.audio.play('slide'); g.npcs.bubble && g.npcs.bubble(n, 'WHOA—', 0.6); g.player.addFlow(6, 'SLIPPED'); if (n.kind === 'ac') g.systems.stats['officers floored']++; break; }
      if (pl.t > 0) for (const v of g.vehicles.list) if (v.alive && !v.remote && Math.hypot(v.pos[0] - pl.x, v.pos[2] - pl.z) < 1.4 && Math.abs(v.speed) > 5) { v.w += (Math.random() < 0.5 ? -1 : 1) * 3.5; v.vel[0] *= 0.85; v.vel[1] *= 0.85; pl.t = 0; g.audio.play('skid'); if (!v.player) g.player.addFlow(6, 'SPIN OUT'); break; } }
    this.peels = this.peels.filter(q => q.t > 0); }
  // ---------------------------------------------------------------- driving: nitro, drifting, near misses, slipstream
  updateDriving(dt, input) { const g = this.g, p = g.player, v = p.vehicle; if (!v || v.spec.boat) { this.drift = null; return; }
    const sp = Math.hypot(v.vel[0], v.vel[1]), f = v.fwd;
    // nitro: hold Shift
    this.boosting = input.sprint && this.nitro > 0.01 && input.z > 0 && !v.air; if (this.boosting) { this.nitro = Math.max(0, this.nitro - dt * 0.28); if (sp < v.spec.maxS * 1.45) { v.vel[0] += f[0] * 15 * dt; v.vel[1] += f[2] * 15 * dt; }
      if (Math.random() < dt * 30) g.combat.fx.push({ kind: 'fire', pos: [v.pos[0] - f[0] * v.spec.len * 0.95, v.pos[1] + 0.45, v.pos[2] - f[2] * v.spec.len * 0.95], t: 0.25, life: 0.25, s: 0.45 }); }
    g.cam.fovBoost = smooth(g.cam.fovBoost || 0, this.boosting ? 0.14 : 0, dt, 5);
    // drifting: sustained slip at speed banks points
    const slip = sp > 1 ? Math.abs(wrapAngle(Math.atan2(v.vel[0], v.vel[1]) - v.yaw)) : 0, sl = Math.min(slip, Math.PI - slip);
    if (sp > 9 && sl > 0.32 && sl < 1.4 && !v.air) { if (!this.drift) this.drift = { pts: 0, cool: 0 }; this.drift.pts += sp * sl * dt * 33; this.drift.cool = 0; this.nitro = Math.min(1, this.nitro + dt * 0.05); }
    else if (this.drift) { this.drift.cool += dt; if (this.drift.cool > 0.7 || v.air) { const pts = Math.round(this.drift.pts); if (pts > 150) { const cash = Math.round(pts / 8); g.systems.earn(cash, `DRIFT ${pts.toLocaleString()} pts`); this.stat('drift points', pts); p.addFlow(Math.min(20, pts / 200), 'DRIFT'); if (pts >= 3000) this.ach('drift'); } this.drift = null; } }
    if (this.drift && v.lastHit && g.time - v.lastHit < 0.1) this.drift = null;          // a crash ends it, no points
    // near misses and slipstream against traffic
    for (const o of g.vehicles.list) { if (o === v || !o.alive) continue; const dx = o.pos[0] - v.pos[0], dz = o.pos[2] - v.pos[2], d = Math.hypot(dx, dz); if (d > 14) { this.passes.delete(o); continue; }
      const rel = Math.hypot(o.vel[0] - v.vel[0], o.vel[1] - v.vel[1]); let st = this.passes.get(o); if (!st) { st = { min: 99, t0: g.time }; this.passes.set(o, st); } if (rel > 10) st.min = Math.min(st.min, d - (o.spec.wid + v.spec.wid) * 0.6);
      if (d > 7 && st.min < 1.1 && st.min > -0.2 && !(v.lastHit && g.time - v.lastHit < 1)) { st.min = 99; g.systems.earn(40, 'NEAR MISS'); this.nitro = Math.min(1, this.nitro + 0.12); this.stat('near misses'); p.addFlow(5, 'NEAR MISS'); }
      const along = dx * f[0] + dz * f[2], side = Math.abs(dx * f[2] - dz * f[0]); if (along > 3 && along < 11 && side < 1.6 && sp > 14 && Math.abs(wrapAngle(o.yaw - v.yaw)) < 0.3) { v.vel[0] += f[0] * 2.5 * dt; v.vel[1] += f[2] * 2.5 * dt; this.nitro = Math.min(1, this.nitro + dt * 0.04); this.slip = 0.3; } }
    if (this.slip > 0) this.slip -= dt;
    // stunt jumps: leaving one of the ramps
    if (v.air && !this.stuntOn) for (const r of this.ramps) { const ex = r.x + Math.sin(r.yaw) * 10, ez = r.z + Math.cos(r.yaw) * 10; if (Math.hypot(v.pos[0] - ex, v.pos[2] - ez) < 6 && sp > 13) { this.stuntOn = { r, t: 0 }; g.slowMo = 1.0; g.audio.play('whoosh'); break; } }
    if (this.stuntOn) this.stuntOn.t += dt; }
  stuntLanding(v) { const g = this.g; const sj = this.stuntOn; this.stuntOn = null; if (!v.player) return; this.nitro = Math.min(1, this.nitro + 0.2); if (!sj || v.airT < 0.85) { if (v.airT > 1.0) { g.systems.earn(Math.round(v.airT * 60), 'AIRTIME'); g.player.addFlow(6, 'AIRTIME'); } return; }
    const r = sj.r, first = !this.state.stunts[r.id]; this.state.stunts[r.id] = 1; const n = Object.keys(this.state.stunts).length;
    g.systems.earn(first ? 500 : 120, first ? `UNIQUE STUNT JUMP ${n}/${this.ramps.length} · ${r.name}` : 'STUNT JUMP'); g.player.addFlow(15, 'STUNT JUMP'); this.stat('stunt jumps'); this.ach('stunt1'); if (n >= this.ramps.length) this.ach('stuntall'); g.systems.save(); }
  // ---------------------------------------------------------------- B: start whatever activity fits (time trial at a start line, taxi / pizza / boat tour jobs)
  startActivity() { const g = this.g, p = g.player, v = p.vehicle; if (this.race || this.job) { this.endActivity('Cancelled.'); return; }
    if (!v) { g.ui.toast('Side jobs start from a vehicle: taxi = fares, scooter = pizza run, airboat = island tour. Time trials: B at a ★ start line.', 4); return; }
    for (const T of this.trials) if (Math.hypot(T.start[0] - v.pos[0], T.start[1] - v.pos[2]) < 14) { this.race = { T, i: 0, t: -3, cd: 3 }; g.ui.toast(`${T.name}: ${T.cps.length} gates. Gold ${T.medals[0]} s.`, 3); g.audio.play('uiopen'); return; }
    const kind = v.kind === 'taxi' ? 'taxi' : v.kind === 'scooter' ? 'pizza' : v.spec.boat ? 'tour' : null; if (!kind) { g.ui.toast('This vehicle has no side job. Taxis, scooters and airboats do.', 3); return; }
    this.job = { kind, n: 0, pay: 0 }; this.nextLeg(); }
  endActivity(msg) { const g = this.g; if (msg) g.ui.toast(msg, 3); this.race = null; this.job = null; }
  nextLeg() { const g = this.g, j = this.job, p = g.player, V = g.vehicles; const pick = (min, max) => { for (let k = 0; k < 40; k++) { const q = V.J[Math.floor(Math.random() * V.J.length)]; const d = Math.hypot(q[0] - p.pos[0], q[1] - p.pos[2]); if (d > min && d < max) return [q[0] + 6, q[1] + 6]; } return null; };
    if (j.kind === 'taxi') { if (!j.pass) { const q = pick(60, 260); if (!q) return this.endActivity('No fares around here.'); j.to = q; j.stage = 'pickup'; j.t = 60; g.ui.toast('A fare is waving — pick them up (stop next to the marker).', 3); }
      else { const q = pick(250, 700); j.to = q; j.stage = 'drop'; j.dist = Math.hypot(q[0] - p.pos[0], q[1] - p.pos[2]); j.t = j.dist / 10 + 12; g.ui.toast(`"${['Downtown, and step on it!', 'The beach, please. No, the OTHER beach.', 'Follow that... never mind. Just drive.', 'Get me to the Neon Mile, monkey!'][Math.floor(Math.random() * 4)]}"`, 3); } }
    else if (j.kind === 'pizza') { const houses = g.W.points.filter(q => q.type === 'house' || q.type === 'shop'); const q = houses.sort(() => Math.random() - 0.5).find(h => { const d = Math.hypot(h.x - p.pos[0], h.z - p.pos[2]); return d > 80 && d < 420; }); if (!q) return this.endActivity('No hungry customers nearby.'); j.to = [q.x, q.z]; j.stage = 'drop'; j.t = Math.hypot(q.x - p.pos[0], q.z - p.pos[2]) / 9 + 10; }
    else if (j.kind === 'tour') { const dests = [...g.W.rentals.filter(r => Math.hypot(r.x - p.pos[0], r.z - p.pos[2]) > 300).map(r => [r.x, r.z]), [652, 455], [-282, -790], [1430, 128]]; const q = dests.sort((a, b) => Math.hypot(a[0] - p.pos[0], a[1] - p.pos[2]) - Math.hypot(b[0] - p.pos[0], b[1] - p.pos[2]))[0];
      j.to = q; j.stage = 'drop'; j.t = Math.hypot(q[0] - p.pos[0], q[1] - p.pos[2]) / 12 + 25; g.ui.toast('Tourists aboard! Get them to the marker before they get seasick.', 3); }
    g.waypoint = [j.to[0], j.to[1]]; g.ui.gpsT = -9; }
  updateJob(dt) { const j = this.job; if (!j) return; const g = this.g, p = g.player, v = p.vehicle; if (!v) return this.endActivity('Job over: you left the vehicle.'); j.t -= dt; if (j.t <= 0) return this.endActivity(j.kind === 'taxi' && j.pass ? 'Out of time — the fare stormed off without paying.' : 'Out of time!');
    const d = Math.hypot(j.to[0] - v.pos[0], j.to[1] - v.pos[2]), slow = Math.abs(v.speed) < 3;
    if (j.kind === 'taxi') { if (d < 9 && slow) { if (j.stage === 'pickup') { j.pass = true; g.audio.play('uiopen'); this.nextLeg(); } else { const fare = Math.round(j.dist * 0.45 + j.t * 6); g.systems.earn(fare, 'TAXI FARE'); j.n++; j.pass = false; this.stat('taxi fares'); if (j.n >= 3) this.ach('taxi'); g.skills.addXp(30); this.nextLeg(); } } }
    else if (j.kind === 'pizza') { if (d < 7) { j.n++; g.systems.earn(60 + Math.round(j.t * 4), `PIZZA ${j.n}/4`); g.audio.play('cash'); if (j.n >= 4) { g.systems.earn(150, 'PIZZA RUN BONUS'); this.ach('pizza'); g.waypoint = null; return this.endActivity('Pizza run complete!'); } this.nextLeg(); } }
    else if (j.kind === 'tour') { if (d < 14 && slow) { g.systems.earn(350 + Math.round(j.t * 5), 'ISLAND TOUR'); this.ach('tour'); g.skills.addXp(60); g.waypoint = null; this.endActivity('The tourists loved it. Mostly.'); } } }
  // ---------------------------------------------------------------- time trials
  updateRace(dt) { const r = this.race; if (!r) return; const g = this.g, p = g.player, v = p.vehicle; if (!v) return this.endActivity('Time trial abandoned.');
    if (r.t < 0) { r.t += dt; const c = Math.ceil(-r.t); if (c !== r.cd) { r.cd = c; g.audio.play(c > 0 ? 'click' : 'levelup'); } if (r.t < 0) { v.vel[0] *= 0.9; v.vel[1] *= 0.9; } return; }
    r.t += dt; const cp = r.T.cps[r.i]; if (Math.hypot(cp[0] - v.pos[0], cp[1] - v.pos[2]) < 9) { r.i++; g.audio.play('uiopen'); if (r.i >= r.T.cps.length) { const t = r.t, M = r.T.medals, medal = t <= M[0] ? 'GOLD' : t <= M[1] ? 'SILVER' : t <= M[2] ? 'BRONZE' : null; const best = this.state.trials[r.T.id];
        g.systems.earn(medal === 'GOLD' ? 1500 : medal === 'SILVER' ? 800 : medal === 'BRONZE' ? 400 : 100, `${r.T.name} · ${t.toFixed(2)} s${medal ? ' · ' + medal : ''}${!best || t < best ? ' · NEW RECORD' : ''}`); if (!best || t < best) this.state.trials[r.T.id] = +t.toFixed(2); if (medal === 'GOLD') this.ach('gold'); this.race = null; g.systems.save(); } }
    if (r.t > 240) this.endActivity('Time trial timed out.'); }
  // ---------------------------------------------------------------- fishing: cast, wait for the bite, then keep the line tension in the green
  updateFishing(dt, input) { const f = this.fish; if (!f) return; const g = this.g, p = g.player; f.t += dt; if (p.vehicle || Math.hypot(p.pos[0] - f.x, p.pos[2] - f.z) > 4) { this.fish = null; return; }
    if (f.stage === 'wait') { if (f.t > f.bite) { f.stage = 'bite'; f.t = 0; g.audio.play('alert', 0.5); } if (input.interact && f.t > 0.3) { this.fish = null; g.ui.toast('Reeled in. Nothing.'); } return; }
    if (f.stage === 'bite') { if (input.interact) { f.stage = 'reel'; f.t = 0; f.tension = 0.4; f.prog = 0; } else if (f.t > 0.8) { this.fish = null; g.ui.toast('It got away. Too slow!'); } return; }
    const pull = 0.35 + Math.sin(f.t * 2.3 + f.seed) * 0.35 + Math.sin(f.t * 5.1) * 0.15; f.tension += ((input.interactHeld ? 0.85 : -0.6) + pull * 0.45 - 0.2) * dt * 1.3; f.tension = clamp(f.tension, 0, 1.05);
    if (f.tension > 0.25 && f.tension < 0.8) f.prog += dt * (input.interactHeld ? 0.3 : 0.08); else if (f.tension <= 0.25) f.prog = Math.max(0, f.prog - dt * 0.12);
    if (f.tension >= 1) { this.fish = null; g.ui.toast('SNAP! The line broke.'); g.audio.play('fail'); return; }
    if (f.prog >= 1) { this.fish = null; const S = g.systems, w = f.water, r = Math.random(); let k = w === 'lake' ? (r < 0.6 ? 'fish_bass' : r < 0.85 ? 'fish_gar' : 'fish_boot') : w === 'swamp' ? (r < 0.7 ? 'fish_gar' : 'fish_boot') : (r < 0.55 ? 'fish_snapper' : r < 0.8 ? 'fish_tuna' : 'fish_boot');
      if (w === 'lake' && !this.state.legendFish && g.R.light.nightMix > 0.5 && Math.random() < 0.35) { k = 'fish_gold'; this.state.legendFish = 1; this.ach('legend'); }
      const it = S.addItem(k); g.ui.toast(it ? `Caught: ${it.name}!` : 'Pockets full — threw it back.', 3); g.audio.play('cash'); this.stat('fish caught'); this.ach('fish'); g.player.addFlow(5, 'CATCH'); } }
  // ---------------------------------------------------------------- E prompts: ziplines, fishing, groomer, businesses, dogs
  prompt(input, act) { const g = this.g, p = g.player, ui = g.ui, S = g.systems, pp = p.pos; if (p.vehicle || this.zip) return false;
    if (this.fish) { const f = this.fish; ui.setPrompt({ key: 'E', text: f.stage === 'wait' ? 'waiting for a bite… (E to reel in)' : f.stage === 'bite' ? 'BITE! Press E!' : 'hold E to reel — keep the tension in the green' }); return true; }
    for (const z of this.zips) if (Math.hypot(z.A[0] - pp[0], z.A[2] - pp[2]) < 2.6 && Math.abs(z.A[1] - 2.6 - pp[1]) < 2.2) { ui.setPrompt({ key: 'E', text: `ride the zipline · ${z.name}` }); if (act) { this.zip = { line: z, u: 0 }; g.audio.play('whoosh'); } return true; }
    for (const f of this.fishSpots) if (Math.hypot(f.x - pp[0], f.z - pp[2]) < 2.6 && Math.abs(f.y - pp[1]) < 2.5) { ui.setPrompt({ key: 'E', text: 'fish here' }); if (act) { const yaw = p.yaw; this.fish = { x: pp[0], z: pp[2], water: f.water, stage: 'wait', t: 0, bite: 2 + Math.random() * 5, seed: Math.random() * 9, bob: [pp[0] + Math.sin(yaw) * 6, this.W.seaY, pp[2] + Math.cos(yaw) * 6] }; g.audio.play('twang'); } return true; }
    if (Math.hypot(this.groomer.x - pp[0], this.groomer.z - pp[2]) < 2.8) { ui.setPrompt({ key: 'E', text: 'Fluff & Buff groomer: new fur, lose the heat · $150' }); if (act) this.groom(); return true; }
    for (const b of this.biz) if (!this.state.owned[b.id] && Math.hypot(b.x - pp[0], b.z - pp[2]) < 3) { ui.setPrompt({ key: 'E', text: `buy ${b.name} · $${b.price.toLocaleString()} (+$${b.income}/day)` }); if (act) { if (S.cash < b.price) { ui.toast(`Need $${b.price.toLocaleString()}.`); g.audio.play('fail'); } else { S.cash -= b.price; this.state.owned[b.id] = 1; g.audio.play('levelup'); ui.toast(`You own ${b.name}! It pays $${b.income} every day.`, 4); this.ach('biz'); S.save(); } } return true; }
    for (const s of this.tags) if (!this.state.tags[s.id] && Math.hypot(s.x - pp[0], s.z - pp[2]) < 2.2) { ui.setPrompt({ key: 'E', text: `hold to spray a tag${this.sprayT ? '… ' + Math.round(this.sprayT / 1.4 * 100) + '%' : ''}` });
      if (input.interactHeld) { this.sprayT = (this.sprayT || 0) + g.frameDt; if (this.sprayT >= 1.4) { this.sprayT = 0; this.state.tags[s.id] = 1; const n = Object.keys(this.state.tags).length; g.skills.addXp(30); ui.toast(`TAG ${n}/${this.tags.length}`, 2); g.audio.play('steal'); if (n >= this.tags.length) { S.earn(3000, 'ALL TAGS SPRAYED'); this.ach('tags'); } S.raiseCapture(0.3, 'vandalism'); } } else this.sprayT = 0; return true; }
    if (!this.state.pet) { const dog = g.npcs.animals.find(a => a.faction === 'dog' && !a.pet && a.dist(pp) < 2.6); const food = S.inventory.findIndex(it => ['banana', 'donut', 'burger', 'pizza_slice'].includes(it.kind));
      if (dog) { ui.setPrompt({ key: 'E', text: food >= 0 ? `feed the dog your ${S.inventory[food].name}` : 'the dog looks hungry (bring a banana or a donut)' }); if (act && food >= 0) { S.inventory.splice(food, 1); this.adopt(dog); } return true; } }
    return false; }
  groom() { const g = this.g, S = g.systems, p = g.player; if (S.cash < 150) { g.ui.toast('Need $150.'); g.audio.play('fail'); return; } S.cash -= 150; const furs = ['#3d2b1f', '#8a5a38', '#c89a48', '#8a8a92', '#1e1917', '#c8622a', '#efe6dc'];
    p.customize.fur = furs.filter(f => f !== p.customize.fur)[Math.floor(Math.random() * (furs.length - 1))]; p.applyLook(); const watched = g.npcs.ac.some(o => o.alive && o.dist(p.pos) < 45);
    if (!watched) { S.heat = 0; S.captureLevel = 0; S.lostT = 0; g.ui.toast('Fresh fur! Nobody saw you go in — heat cleared.', 4); } else g.ui.toast('Fresh fur... but Animal Control watched you walk in.', 4); g.audio.play('cash'); S.save(); }
  adopt(a) { const g = this.g; a.pet = true; a.wander = false; this.state.pet = true; this.ach('pet'); g.ui.say('Pockets', 'He is mine now. His name is Banana Bread. He bites Animal Control.', 4); g.audio.play('bark'); g.systems.save(); }
  petUpdate(a, dt, d) { const g = this.g, p = g.player; if (d > 70 || (p.vehicle && d > 25)) { a.pos = [p.pos[0] - Math.sin(p.yaw) * 2, p.pos[1], p.pos[2] - Math.cos(p.yaw) * 2]; return; }
    const tgt = [p.pos[0] - Math.sin(p.yaw) * 1.6, 0, p.pos[2] - Math.cos(p.yaw) * 1.6]; if (d > 2.4) { const L = a.steer(dt, tgt, Math.min(11, 2 + d * 1.3)); a.walking = L > 0.3; } else a.walking = false;
    a.biteCd = (a.biteCd || 0) - dt; const o = p.lassoed || g.npcs.ac.find(q => q.alive && q.knock <= 0 && q.dist(a.pos) < 6); if (o && a.biteCd <= 0 && (p.lassoed || Math.random() < dt * 0.4)) { a.biteCd = 18; o.stun = Math.max(o.stun, 2.2); o.lasso = null; if (p.lassoed === o) p.lassoed = null; g.audio.play('bark'); g.npcs.bubble(o, 'OW! The dog!', 0.8); p.addFlow(6, 'GOOD BOY'); } }
  // ---------------------------------------------------------------- car radio (R in a vehicle), all synthesised
  setRadio(i, quiet) { this.radio = i; this.radioStep = 0; this.radioNext = 0; if (!quiet) this.g.ui.toast('📻 ' + STATIONS[i].name, 2); }
  updateRadio() { const st = STATIONS[this.radio], A = this.g.audio, c = A.ctx; if (!st || !st.bpm && !st.talk || !c || !A.enabled) return; const now = c.currentTime; if (this.radioNext < now) this.radioNext = now + 0.05;
    const beat = 60 / (st.bpm || 96) / 2; while (this.radioNext < now + 0.25) { const s = this.radioStep++, t = this.radioNext, sc = st.scale, oct = (s % 16 < 8) ? 0 : 12, n = sc[(s * 3 + Math.floor(s / 4)) % sc.length] + st.root + oct;
      const play = (f, d, type, vol) => { const o = c.createOscillator(), gg = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); gg.gain.setValueAtTime(0, t); gg.gain.linearRampToValueAtTime(vol, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0005, t + d); o.connect(gg); gg.connect(A.master || c.destination); o.start(t); o.stop(t + d + 0.02); };
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
      if (st.talk) { if (s % 64 === 0) this.g.ui.say('TALK PRIMATE', DJ[Math.floor(s / 64) % DJ.length], 4.5); if (s % 64 < 6) play(hz(n + 12), beat * 0.9, 'sine', 0.035); }
      else { if (s % 2 === 0 || Math.random() < 0.3) play(hz(n), beat * 1.6, st.wave, 0.03); if (s % 4 === 0) play(hz(st.root - 24 + sc[(s / 4) % sc.length]), beat * 3, 'sine', 0.06);
        if (st.drums) { if (s % 4 === 0) play(55, 0.18, 'sine', 0.12); if (s % 4 === 2) play(180, 0.06, 'square', 0.03); } }
      this.radioNext += beat; } }
  // ---------------------------------------------------------------- weather: clear / cloudy / rain / storm
  updateWeather(dt) { const w = this.weather, g = this.g; w.next -= dt; if (w.next <= 0) { const opts = ['clear', 'clear', 'cloudy', 'rain', 'storm'], k = opts[Math.floor(Math.random() * opts.length)]; this.setWeather(k); }
    w.w += (w.target - w.w) * Math.min(1, dt * 0.15); if (w.flash > 0) w.flash -= dt * 3;
    if (w.kind === 'storm' && w.w > 0.6) { w.thunderT -= dt; if (w.thunderT <= 0) { w.thunderT = 6 + Math.random() * 14; w.flash = 1; setTimeout(() => { try { g.audio.tone(40, 1.6, 'sawtooth', 0.09, 25); g.audio.tone(70, 0.8, 'square', 0.03, 30); } catch (e) { } }, 300 + Math.random() * 1500); } }
    g.npcs.maxPeds = Math.round(56 * (1 - w.w * 0.55)); this.rainGrip = 1 - w.w * 0.18; }
  setWeather(k, now) { const w = this.weather; w.kind = k; w.target = { clear: 0, cloudy: 0.45, rain: 0.8, storm: 1 }[k]; w.next = 300 + Math.random() * 420; if (now) w.w = w.target; this.g.ui.toast({ clear: '☀ Skies clearing', cloudy: '☁ Clouding over', rain: '🌧 Rain rolling in — roads get slick', storm: '⛈ Storm warning!' }[k], 3); }
  applyWeather(L) { const w = this.weather.w, f = this.weather.flash; if (w < 0.01 && f <= 0) return; const grey = (c, k) => c.map(v => v * (1 - k) + (c[0] + c[1] + c[2]) / 3 * k);
    L.cloud = 0.5 + w * 1.1; L.KC = L.KC.map(v => v * (1 - w * 0.72)); L.ZEN = grey(L.ZEN, w * 0.7).map(v => v * (1 - w * 0.35)); L.HOR = grey(L.HOR, w * 0.6).map(v => v * (1 - w * 0.25)); L.FOG = grey(L.FOG, w * 0.6).map(v => v * (1 - w * 0.3));
    L.fogD *= 1 + w * 2.2; L.sat *= 1 - w * 0.25; L.shafts = (L.shafts || 0) * (1 - w); if (f > 0) { L.amb += f * 2.5; L.exposure *= 1 + f * 0.8; } }
  // ---------------------------------------------------------------- days: business income, a new set of daily challenges
  updateDay() { const g = this.g, S = g.systems, d = g.dayTime; if (this.lastDay > 0.9 && d < 0.1) this.newDay(); this.lastDay = d;
    if (!this.state.chal) this.rollChallenges(); const c = this.state.chal; for (const q of c) if (!q.done && (S.stats[q.k] || 0) - (this.state.chalBase[q.k] || 0) >= q.n) { q.done = true; S.earn(q.reward, 'CHALLENGE · ' + q.label); g.skills.addXp(80); } }
  newDay() { const g = this.g, S = g.systems; let inc = 0; for (const b of this.biz) if (this.state.owned[b.id]) inc += b.income; if (inc) S.earn(inc, 'business income'); this.rollChallenges(); this.fireworks = { t: 50, next: 0 }; g.ui.toast('🎆 Midnight! Fireworks over the bay.', 3); }
  rollChallenges() { const S = this.g.systems, pick = CHALLENGES.slice().sort(() => Math.random() - 0.5).slice(0, 3); this.state.chal = pick.map(([k, n, label]) => ({ k, n, label, reward: 300 + Math.round(Math.random() * 4) * 100, done: false })); this.state.chalBase = {}; for (const [k] of pick) this.state.chalBase[k] = S.stats[k] || 0; }
  updateFireworks(dt) { const F = this.fireworks; if (!F) return; F.t -= dt; F.next -= dt; const g = this.g; if (F.next <= 0 && F.t > 0) { F.next = 0.4 + Math.random() * 0.9; const ci = Math.floor(Math.random() * 5), c = [[1, 0.3, 0.3], [0.3, 1, 0.5], [0.4, 0.6, 1], [1, 0.9, 0.3], [1, 0.4, 1]][ci];
      (F.bursts || (F.bursts = [])).push({ x: 380 + Math.random() * 120, y: 70 + Math.random() * 50, z: -200 + Math.random() * 300, t: 0, c, ci }); setTimeout(() => { try { g.audio.tone(90, 0.5, 'sawtooth', 0.05, 40); } catch (e) { } }, 500); }
    if (F.bursts) F.bursts = F.bursts.filter(b => (b.t += dt) < 2.2); if (Math.hypot(g.player.pos[0] - 300, g.player.pos[2] + 50) < 700) this.ach('fireworks'); if (F.t <= -3) this.fireworks = null; }
  // ---------------------------------------------------------------- Bigfoot: some nights, at the edge of the trees below Howler Peak
  updateBigfoot(dt) { const g = this.g, p = g.player, B = this.bigfoot, night = g.R.light.nightMix || 0;
    if (!B) { this.bfT = (this.bfT ?? 20) - dt; if (this.bfT > 0) return; this.bfT = 25; if (night < 0.6 || Math.hypot(p.pos[0] + 1200, p.pos[2] - 380) > 360 || Math.random() > 0.35) return;
      const a = Math.random() * TAU, x = p.pos[0] + Math.sin(a) * 80, z = p.pos[2] + Math.cos(a) * 80, h = terrainH(x, z); if (h < 1) return; const r = new RigInstance(this.W.rigTypes.pockets); r.scale = 2.4; r.tintA = [0.16, 0.11, 0.08, 0]; r.tintB = [0.25, 0.18, 0.12, 0];
      for (const k of ['cap', 'shirt', 'shorts', 'shoes', 'vest', 'glasses', 'hat', 'chain', 'backpack']) r.show(k, false); this.bigfoot = { rig: r, pos: [x, h, z], yaw: Math.atan2(p.pos[0] - x, p.pos[2] - z), t: 0, life: 22 }; return; }
    B.t += dt; const d = Math.hypot(B.pos[0] - p.pos[0], B.pos[2] - p.pos[2]); if (B.t > 4) { B.yaw = Math.atan2(B.pos[0] - p.pos[0], B.pos[2] - p.pos[2]); B.pos[0] += Math.sin(B.yaw) * 2.2 * dt; B.pos[2] += Math.cos(B.yaw) * 2.2 * dt; B.pos[1] = terrainH(B.pos[0], B.pos[2]); }
    if (d < 28 || B.t > B.life) { this.bigfoot = null; if (d < 28) g.ui.toast('...it was right there. Wasn\'t it?', 3); return; }
    const r = B.rig, w = B.t * 3.5; r.resetTargets(); r.pos = B.pos; r.yaw = B.yaw; r.set('torso', -0.15, 0, 0); r.set('uarm_l', 0.2 + Math.sin(w) * 0.4, 0, 0.25); r.set('uarm_r', 0.2 - Math.sin(w) * 0.4, 0, -0.25); r.set('thigh_l', Math.sin(w) * 0.4, 0, 0); r.set('thigh_r', -Math.sin(w) * 0.4, 0, 0); r.set('head', 0.1, 0.4 * Math.sin(B.t * 0.7), 0); r.update(dt); }
  // photo mode: some things pay to be photographed (Pokémon Snap)
  onPhoto() { const g = this.g, VP = g.VP; if (!VP) return; const vis = (q, maxD) => { const s = g.project(q); return s && s[2] < maxD && s[0] > 0 && s[0] < innerWidth && s[1] > 0 && s[1] < innerHeight; }; const S = g.systems;
    const T = [['bigfoot', 'Bigfoot', this.bigfoot && [this.bigfoot.pos[0], this.bigfoot.pos[1] + 2.5, this.bigfoot.pos[2]], 140, 5000], ['gator', 'A gator', (g.npcs.animals.find(a => a.faction === 'gator' && a.dist(g.cam.eye) < 30) || {}).pos, 30, 250],
      ['lighthouse', 'The lighthouse at night', (g.R.light.nightMix || 0) > 0.5 && (this.W.lighthouses[0] || null), 400, 400], ['skull', 'Skull Rock', [288, 10, -1452], 220, 300], ['temple', 'The Temple of the Golden Ape', [792, 18, -402], 220, 300], ['fireworks', 'Fireworks', this.fireworks && this.fireworks.bursts && this.fireworks.bursts[0] && [this.fireworks.bursts[0].x, this.fireworks.bursts[0].y, this.fireworks.bursts[0].z], 900, 300]];
    for (const [id, name, pos, d, pay] of T) if (pos && !this.state.bounties[id] && vis(pos, d)) { this.state.bounties[id] = 1; S.earn(pay, `PHOTO BOUNTY · ${name}`); if (id === 'bigfoot') this.ach('bigfoot'); } S.save(); }
  // ---------------------------------------------------------------- cheat codes: just type them
  cheatKey(ch) { const g = this.g; this.cheatBuf = (this.cheatBuf + ch).slice(-14); const S = g.systems, p = g.player;
    const C = { BANANARAMA: () => { S.cash += 25000; return '$25,000'; }, NOCOPS: () => { S.heat = 0; S.captureLevel = 0; return 'heat cleared'; }, MOONJUMP: () => { this.moonT = 60; return 'low gravity for a minute'; }, RAINDANCE: () => { this.setWeather('storm', true); return 'storm'; },
      SUNNYDAY: () => { this.setWeather('clear', true); return 'sunshine'; }, BIGHEADS: () => { this.bigHeads = !this.bigHeads; return 'big heads ' + (this.bigHeads ? 'on' : 'off'); }, FASTFORWARD: () => { g.dayTime = (g.dayTime + 0.25) % 1; return 'six hours later'; },
      GOLDFINGER: () => { this.goldT = 90; return 'golden bananas on the map'; }, PARTYTIME: () => { this.fireworks = { t: 30, next: 0 }; return 'fireworks'; } };
    for (const k in C) if (this.cheatBuf.endsWith(k)) { this.cheatBuf = ''; const msg = C[k](); g.ui.toast(`CHEAT · ${k}: ${msg}`, 3); g.audio.play('levelup'); this.ach('cheat'); } }
  postPlayer(dt) { const p = this.g.player; if (this.moonT > 0) { this.moonT -= dt; if (!p.onGround && p.state === 'air') p.vel[1] += 12 * dt; } if (this.goldT > 0) this.goldT -= dt;
    for (const l of [this.g.npcs.peds, this.g.npcs.ac]) for (const n of l) { const i = n.rig.type.index.head; if (i != null) { const s = this.bigHeads ? 2.2 : 1; n.rig.bscale[i * 3] = s; n.rig.bscale[i * 3 + 1] = s; n.rig.bscale[i * 3 + 2] = s; } } }
  // ---------------------------------------------------------------- drawing
  draw(R) { const g = this.g, W = this.W, eye = g.cam.eye, t = this.t, p = g.player, near = (x, z, d) => (x - eye[0]) ** 2 + (z - eye[2]) ** 2 < d * d;
    for (const r of this.ramps) if (near(r.x, r.z, 400)) R.push(W.meshes.od_ramp, r.M, null, null, 3);
    for (const h of this.hay) if (near(h.x, h.z, 250)) R.push(W.meshes.od_hay, h.M, null, null, 3);
    for (const z of this.zips) if (near(z.A[0], z.A[2], 900) || near(z.B[0], z.B[2], 900)) R.push(z.mesh, M4.ident(), null, null, 1);
    for (const s of this.tags) if (near(s.x, s.z, 120)) R.push(this.state.tags[s.id] ? W.meshes.od_tag : W.meshes.od_tagspot, s.M, null, null, 1);
    for (const pl of this.peels) if (near(pl.x, pl.z, 120)) R.push(W.meshes.banana, M4.trs([pl.x, pl.y + 0.03, pl.z], pl.x, 1.4), null, null, 1);
    if (this.glide) { const M = M4.mul(M4.trs([p.pos[0], p.pos[1] + 2.1, p.pos[2]], p.yaw + Math.PI / 2, 1), M4.rotXYZ(0, 0, Math.sin(t * 3) * 0.06)); R.push(W.meshes.od_leaf, M, null, null, 3); }
    if (this.fish) { const f = this.fish, bob = f.stage === 'bite' ? Math.sin(t * 30) * 0.08 - 0.1 : Math.sin(t * 2) * 0.03; R.push(W.meshes.od_bobber, M4.trs([f.bob[0], f.bob[1] + bob, f.bob[2]], 0, 1.4), null, null, 1); }
    const race = this.race; if (race) { const cps = race.T.cps; for (let k = race.i; k < Math.min(cps.length, race.i + 2); k++) { const c = cps[k], nx = cps[k + 1] || cps[k], prev = k ? cps[k - 1] : [race.T.start[0], race.T.start[1]]; const yaw = Math.atan2(nx[0] - prev[0], nx[1] - prev[1]) + Math.PI / 2; R.push(W.meshes.od_gate, M4.trs([c[0], terrainH(c[0], c[1]), c[1]], yaw, k === race.i ? 1 : 0.7), null, null, 1); } }
    if (!race && p.vehicle) for (const T of this.trials) if (near(T.start[0], T.start[1], 200)) R.push(W.meshes.od_gate, M4.trs([T.start[0], terrainH(T.start[0], T.start[1]), T.start[1]], T.start[2] + Math.PI / 2, 1), null, null, 1);
    if (this.job && this.job.to) { const q = this.job.to; R.push(W.meshes.od_beacon, M4.trs([q[0], terrainH(q[0], q[1]) + 3 + Math.sin(t * 3) * 0.3, q[1]], t * 2, 2.5), null, null, 1); }
    // rain around the camera
    this.drawRain(R, W, eye, t);
    if (this.fireworks && this.fireworks.bursts) for (const b of this.fireworks.bursts) { const k = b.t / 2.2, m = W.meshes['od_spark' + (b.ci || 0)]; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU * 3, e = ((i % 7) / 6 - 0.5) * 2.4, r = 3 + b.t * 11 * (1 - b.t * 0.12); R.push(m, M4.trs([b.x + Math.cos(a) * Math.cos(e) * r, b.y + Math.sin(e) * r - b.t * b.t * 1.4, b.z + Math.sin(a) * Math.cos(e) * r], a, 1.1 * (1 - k * 0.8)), null, null, 1); } }
    if (this.bigfoot) this.bigfoot.rig.draw(R);
    if (this.goldT > 0) for (const it of W.pickups) if (!it.taken && it.kind === 'goldbanana') R.push(W.meshes.od_beacon, M4.trs([it.x, it.y + 6 + Math.sin(t * 2) * 0.5, it.z], t, 3), null, null, 1); }
  // rain: the streaks live in the final image (engine uRain); here a few hundred world drops that stay put in the world (so you move
  // through them), slanted by the wind, and splashes on the ground. None indoors, and only distant rain under a roof or a bridge.
  drawRain(R, W, eye, t) { const g = this.g, w = this.weather.w, inside = g.interiors && g.interiors.inside; const k = w > 0.5 && !inside ? Math.min(1, (w - 0.5) / 0.4) : 0;
    this.coverT = (this.coverT || 0) - 1; if (this.coverT <= 0 && k > 0) { this.coverT = 10; const top = W.groundAt(eye[0], eye[2], eye[1] + 60, 0, []).y; this.covered = top > eye[1] + 1.2; }
    const cov = k > 0 && this.covered, storm = this.weather.kind === 'storm'; R.rain = k * (cov ? 0.25 : 1) * (storm ? 1 : 0.75); R.rainT = t; const wind = storm ? 0.32 : 0.16; R.rainSlant = 0.06 + wind * 0.5;
    if (k <= 0) return; const S = 26, n = Math.round(k * (storm ? 420 : 300)), m = W.meshes.od_rain, wx = wind, wz = wind * 0.4, fallV = 11, tilt = M4.rotXYZ(wz, 0, -wx);
    for (let i = 0; i < n; i++) { const hy = _hh(i, 11); let x = _hh(i, 7) * S, z = _hh(i, 3) * S; x = eye[0] + (((x - eye[0]) % S) + S * 1.5) % S - S / 2; z = eye[2] + (((z - eye[2]) % S) + S * 1.5) % S - S / 2;
      const dx = x - eye[0], dz = z - eye[2], d2 = dx * dx + dz * dz; if (d2 < 16 || (cov && d2 < 64)) continue; const ph = (t * fallV / 18 + hy) % 1, y = eye[1] + 9 - ph * 18;
      R.push(m, M4.mul(M4.trs([x + wx * ph * 6, y, z + wz * ph * 6], 0, 1), tilt), null, null, 1); }
    const sp = W.meshes.od_splash, per = 0.45; for (let i = 0, ns = Math.round(n * 0.12); i < ns; i++) { const u = t / per + _hh(i, 13), ph = u % 1, cyc = Math.floor(u), a = _hh(i * 31 + cyc, 5) * TAU, r = 1.5 + Math.sqrt(_hh(i * 17 + cyc, 9)) * 13;
      if (cov && r < 8) continue; const x = eye[0] + Math.sin(a) * r, z = eye[2] + Math.cos(a) * r, y = terrainH(x, z); if (y < W.waterLevelAt(x, z) - 0.05 || Math.abs(y - eye[1]) > 12) continue; R.push(sp, M4.trs([x, y + 0.02, z], a, [0.5 + ph * 1.6, 1 - ph, 0.5 + ph * 1.6]), null, null, 1); } }
  lights(pp, night, out) { if (this.fireworks && this.fireworks.bursts) for (const b of this.fireworks.bursts.slice(-2)) out.push({ x: b.x, y: b.y, z: b.z, r: 120, c: b.c.map(v => v * 3 * (1 - b.t / 2.2)), d: Math.hypot(b.x - pp[0], b.z - pp[2]) }); }
  markers() { const out = [], s = this.state; out.push({ x: this.groomer.x, z: this.groomer.z, col: '#ff9ad8', icon: '✂', label: 'Fluff & Buff Groomer' });
    for (const b of this.biz) out.push({ x: b.x, z: b.z, col: s.owned[b.id] ? '#7dff9a' : '#c0ffd0', icon: '$', label: (s.owned[b.id] ? 'Your business: ' : 'For sale: ') + b.name });
    for (const T of this.trials) out.push({ x: T.start[0], z: T.start[1], col: '#4fe0ff', icon: '⚑', label: `Time trial: ${T.name}${s.trials[T.id] ? ' · best ' + s.trials[T.id] + ' s' : ''}` });
    for (const r of this.ramps) if (!s.stunts[r.id]) out.push({ x: r.x, z: r.z, col: '#ffb030', icon: '⤴', label: 'Stunt jump: ' + r.name });
    for (const z of this.zips) out.push({ x: z.A[0], z: z.A[2], col: '#d0d0d0', icon: '⇘', label: 'Zipline: ' + z.name });
    if (this.job && this.job.to) out.push({ x: this.job.to[0], z: this.job.to[1], col: '#ffe040', icon: '★', label: 'Job', big: true }); if (this.race) { const c = this.race.T.cps[this.race.i]; if (c) out.push({ x: c[0], z: c[1], col: '#4fe0ff', icon: '◎', label: 'Next gate', big: true }); }
    if (this.goldT > 0) for (const it of this.W.pickups) if (!it.taken && it.kind === 'goldbanana') out.push({ x: it.x, z: it.z, col: '#ffd700', icon: '🍌', label: 'Golden banana' }); return out; }
  renderHud() { const g = this.g, p = g.player, parts = []; const v = p.vehicle;
    if (v && !v.spec.boat) parts.push(`<div class="fbar"><span>NITRO</span><i style="width:${Math.round(this.nitro * 100)}%;background:${this.boosting ? '#ff9030' : '#40c8ff'}"></i></div>${this.slip > 0 ? '<b class="fslip">SLIPSTREAM</b>' : ''}`);
    if (this.drift) parts.push(`<b class="fdrift">DRIFT ${Math.round(this.drift.pts).toLocaleString()}</b>`);
    if (this.race) { const r = this.race; parts.push(r.t < 0 ? `<b class="fbig">${Math.ceil(-r.t) || 'GO!'}</b>` : `<b>${r.T.name}</b> · gate ${r.i + 1}/${r.T.cps.length} · <b>${r.t.toFixed(1)} s</b> <span class="dim">(gold ${r.T.medals[0]} s · B to quit)</span>`); }
    if (this.job) { const j = this.job; parts.push(`<b>${j.kind === 'taxi' ? (j.pass ? 'TAXI · drop off' : 'TAXI · pick up') : j.kind === 'pizza' ? `PIZZA RUN ${j.n}/4` : 'ISLAND TOUR'}</b> · ${Math.ceil(j.t)} s · ${j.to ? Math.round(Math.hypot(j.to[0] - p.pos[0], j.to[1] - p.pos[2])) + ' m' : ''} <span class="dim">(B to quit)</span>`); }
    if (this.fish && this.fish.stage === 'reel') { const f = this.fish; parts.push(`<div class="fbar fish"><span>LINE</span><i style="width:${Math.round(f.tension * 95)}%;background:${f.tension > 0.8 ? '#ff4040' : f.tension > 0.25 ? '#40e070' : '#e0c040'}"></i></div><div class="fbar"><span>CATCH</span><i style="width:${Math.round(f.prog * 100)}%;background:#9ad0ff"></i></div>`); }
    if (this.zip) parts.push('<b>ZIPLINE</b> <span class="dim">(Space to let go)</span>');
    const html = parts.join('<br>'); if (html !== this.lastHud) { this.lastHud = html; this.hud.innerHTML = html; this.hud.style.display = html ? '' : 'none'; } }
  saveState() { return this.state; }
  loadState(d) { if (!d) return; for (const k of ['stunts', 'trials', 'owned', 'bounties', 'tags', 'ach', 'zips']) this.state[k] = Object.assign({}, d[k] || {}); for (const k of ['pet', 'legendFish', 'gliderTold']) this.state[k] = d[k] || false; this.state.chal = d.chal || null; this.state.chalBase = d.chalBase || {};
    if (this.state.pet) { const dog = this.g.npcs.animals.find(a => a.faction === 'dog'); if (dog) { dog.pet = true; dog.wander = false; const p = this.g.player; dog.pos = [p.pos[0] + 1.5, p.pos[1], p.pos[2] + 1]; } } }
}
