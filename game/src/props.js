// ============================================================================ props.js
// Street furniture you can knock about. A car, a kick or a dive turns a static prop into a tumbling body: cones and
// bins fly, benches skid, lamp posts and traffic lights topple from their base, hydrants burst into a geyser you can
// ride, ATMs and vending machines spill what's inside. Knocked props tidy themselves away once you're far off.
'use strict';

const PROP_KINDS = {
  traffic_cone: { mass: 4, kick: 1 }, trash_can: { mass: 14, kick: 1, spill: 1 }, trashbag: { mass: 5, kick: 1, spill: 1 }, ped_box: { mass: 18, kick: 1 }, umbrella: { mass: 8, kick: 1 },
  mailbox: { mass: 35, kick: 1 }, parkbench: { mass: 55 }, od_table: { mass: 40 }, hydrant: { mass: 60, geyser: 1 }, vending: { mass: 220, minSpeed: 8, snacks: 1 }, atm: { mass: 300, minSpeed: 9, cash: 1 },
  dumpster: { mass: 420, minSpeed: 10 }, street_lamp: { mass: 160, topple: 1, minSpeed: 5 }, traffic_light: { mass: 200, topple: 1, minSpeed: 6 }, busstop: { mass: 260, minSpeed: 9 }, od_tent0: { mass: 10 }, od_tent1: { mass: 10 }, od_tent2: { mass: 10 },
};

class Props {
  constructor(g) { this.g = g; const W = g.W; this.W = W; this.bodies = []; this.geysers = []; this.colsOf = new Map(); this.t = 0;
    for (const c of W.colliders) { const s = c.owner; if (s && s.asset && PROP_KINDS[s.asset]) { if (!this.colsOf.has(s)) this.colsOf.set(s, []); this.colsOf.get(s).push(c); } }
    for (const [s, cs] of this.colsOf) if (s.knocked) { s.knocked = false; s.hidden = false; for (const c of cs) c.active = true; }          // a fresh game puts everything back
    const colR = new Map(); for (const [s, cs] of this.colsOf) colR.set(s, Math.max(...cs.map(c => Math.max(c.hx, c.hz))) + 0.08);          // size props by their collider (a lamp post is its pole, not its arm)
    // every knockable prop in an 8 m grid (some, like cones, have no collider at all)
    this.grid = new Map(); for (const s of W.statics) { if (!PROP_KINDS[s.asset]) continue; s.knocked = false; s.hidden = false; const bb = s.mesh.bb; s.pr = colR.has(s) ? Math.min(1.3, colR.get(s)) : Math.min(0.8, Math.max(0.25, bb ? Math.max(Math.abs(bb[0][0]), Math.abs(bb[1][0]), Math.abs(bb[0][2]), Math.abs(bb[1][2])) * s.scale : 0.5));
      const k = Math.floor(s.x / 8) + ',' + Math.floor(s.z / 8); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(s); }
    // hydrants and ATMs are pickups, not statics: give each a stand-in the same code can knock over
    for (const it of W.pickups) if ((it.aid === 'hydrant' || it.aid === 'atm') && W.meshes[it.aid]) { if (it.knockedByProp) { it.knockedByProp = false; it.taken = false; } const s = { asset: it.aid, x: it.x, y: it.y, z: it.z, yaw: it.yaw || 0, scale: it.scale || 1, mesh: W.meshes[it.aid], tA: null, tB: null, pickup: it, pr: 0.4 };
      s.M = M4.trs([s.x, s.y, s.z], s.yaw, s.scale); const k = Math.floor(s.x / 8) + ',' + Math.floor(s.z / 8); if (!this.grid.has(k)) this.grid.set(k, []); this.grid.get(k).push(s); } }
  near(x, z, r, out) { out.length = 0; for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const l = this.grid.get(i + ',' + j); if (l) for (const s of l) if (!s.knocked && !(s.pickup && s.pickup.taken)) out.push(s); } return out; }
  isProp(s) { return !!(s && s.asset && PROP_KINDS[s.asset] && !s.knocked); }
  // ---------------------------------------------------------------- knock a static prop loose: v = velocity to give it, from = where the hit came from
  knock(s, v, from, by) { const g = this.g, K = PROP_KINDS[s.asset]; if (!K || s.knocked) return false;
    s.knocked = true; s.hidden = true; for (const c of this.colsOf.get(s) || []) { c.active = false; } if (s.pickup) { s.pickup.taken = true; s.pickup.knockedByProp = true; }
    const m = s.mesh, c = m.center, sc = s.scale, pc = M4.xformP(s.M, c);
    const b = { s, K, mesh: m, c: [c[0] * sc, c[1] * sc, c[2] * sc], pos: pc, vel: [v[0], v[1], v[2]], yaw: s.yaw, pitch: 0, roll: 0, w: [0, 0, 0], rest: 0, sleep: false, M: M4.ident(), r: Math.max(0.15, (m.bb ? (m.bb[1][1] - m.bb[0][1]) : 1) * sc * 0.5), tA: s.tA, tB: s.tB, home: [s.x, s.z] };
    if (K.topple) { const d = from ? [s.x - from[0], s.z - from[2]] : [Math.sin(s.yaw), Math.cos(s.yaw)], L = Math.hypot(d[0], d[1]) || 1; b.topple = { ax: d[0] / L, az: d[1] / L, th: 0.04, om: 0.6 + Math.hypot(v[0], v[2]) * 0.12 }; b.base = [s.x, s.y, s.z]; }
    else { const sp = Math.hypot(v[0], v[2]); b.w = [(Math.random() - 0.5) * sp * 1.2, (Math.random() - 0.5) * sp * 0.8, (Math.random() - 0.5) * sp * 1.2]; }
    this.bodies.push(b); g.systems.stats['props smashed'] = (g.systems.stats['props smashed'] || 0) + 1;
    g.audio.play(K.mass > 100 ? 'thud' : 'hit', K.mass > 100 ? 0.8 : 0.4);
    if (K.geyser) { this.geysers.push({ x: s.x, y: s.y, z: s.z, t: 30 }); g.audio.play('whoosh', 0.8); }
    if (K.spill) for (let i = 0; i < 4; i++) g.combat.fx.push({ kind: 'smoke', pos: [s.x + (Math.random() - 0.5), s.y + 0.4, s.z + (Math.random() - 0.5)], t: 0.9, life: 0.9, s: 0.35, dark: 1 });
    if (K.cash) { for (let i = 0; i < 3; i++) g.systems.spawnDrop('cash', [s.x + (Math.random() - 0.5) * 2, s.y + 0.3, s.z + (Math.random() - 0.5) * 2]); g.ui.toast('The ATM coughed up its cash!', 2); g.systems.raiseCapture(1, 'property'); }
    if (K.snacks) for (let i = 0; i < 2; i++) g.systems.spawnDrop(Math.random() < 0.5 ? 'donut' : 'banana', [s.x + (Math.random() - 0.5) * 2, s.y + 0.3, s.z + (Math.random() - 0.5) * 2]);
    if (by === 'player' && g.player.addFlow) g.player.addFlow(2, 'SMASH');
    return true; }
  // a moving car (called from Vehicle.collide): flatten whatever light props its corners touch
  carSweep(v) { const sp = Math.hypot(v.vel[0], v.vel[1]); if (sp < 2.5) return; const W = this.W, f = v.fwd, s = v.spec, r = s.wid + 0.3, tmp = this._tmp || (this._tmp = []);
    const ax = v.pos[0] - f[0] * s.len, az = v.pos[2] - f[2] * s.len, bx = v.pos[0] + f[0] * s.len, bz = v.pos[2] + f[2] * s.len;
    for (const st of this.near(v.pos[0], v.pos[2], s.len + 2.5, tmp)) { { const K = PROP_KINDS[st.asset];
        if (!v.player && !(v.pushT > 0) && K.mass > 20) continue;          // AI traffic only bowls over light clutter; lamps, benches and hydrants stay solid for it
        if (sp < (K.minSpeed || 2.5) || Math.abs(st.y - v.pos[1]) > 2.2 || segInfo(st.x, st.z, ax, az, bx, bz)[0] > s.wid * 0.9 + st.pr) continue;
        const k = clamp(1.3 - K.mass / 400, 0.4, 1.3), up = K.mass < 80 ? 2 + sp * 0.25 : 0.8;
        this.knock(st, [v.vel[0] * k + (Math.random() - 0.5) * 2, up, v.vel[1] * k + (Math.random() - 0.5) * 2], v.pos, v.player ? 'player' : 'car');
        const loss = 1 - K.mass / (K.mass + v.P.mass) * 0.9; v.vel[0] *= loss; v.vel[1] *= loss; if (v.player && K.mass > 100) this.g.cam.shake = Math.max(this.g.cam.shake, 0.2); } }
    // and give anything already loose another shove
    for (const b of this.bodies) { if (b.topple) continue; const dx = b.pos[0] - v.pos[0], dz = b.pos[2] - v.pos[2]; if (dx * dx + dz * dz > (s.len + 0.5) ** 2 || Math.abs(b.pos[1] - v.pos[1]) > 2) continue;
      const along = dx * f[0] + dz * f[2], side = Math.abs(dx * f[2] - dz * f[0]); if (side > s.wid + 0.4 || Math.abs(along) > s.len + 0.3) continue; b.vel = [v.vel[0] * 1.1, 1.5 + sp * 0.15, v.vel[1] * 1.1]; b.sleep = false; b.rest = 0; b.w = b.w.map(q => q + (Math.random() - 0.5) * sp); } }
  // kicks and dives (combat.js)
  playerHit(p, r, power, dir) { let n = 0; const tmp = this._tmp2 || (this._tmp2 = []);
    for (const st of this.near(p.pos[0], p.pos[2], r + 1.5, tmp)) { if (!PROP_KINDS[st.asset].kick) continue; if (Math.hypot(st.x - p.pos[0], st.z - p.pos[2]) > r + st.pr || Math.abs(st.y - p.pos[1]) > 1.8) continue;
      const d = dir || [st.x - p.pos[0], st.z - p.pos[2]], L = Math.hypot(d[0], d[1]) || 1; this.knock(st, [d[0] / L * power, 3 + power * 0.25, d[1] / L * power], p.pos, 'player'); n++; }
    for (const b of this.bodies) { if (b.topple) continue; const dx = b.pos[0] - p.pos[0], dz = b.pos[2] - p.pos[2], L = Math.hypot(dx, dz); if (L > r + 0.4 || Math.abs(b.pos[1] - p.pos[1]) > 1.8) continue; const d = dir || [dx, dz], l2 = Math.hypot(d[0], d[1]) || 1;
      b.vel = [d[0] / l2 * power, 3 + power * 0.25, d[1] / l2 * power]; b.sleep = false; b.rest = 0; b.w = [(Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 10]; n++; }
    return n; }
  // ---------------------------------------------------------------- simulate
  update(dt) { const g = this.g, W = this.W, p = g.player, pp = p.pos; this.t += dt; const h = Math.min(dt, 1 / 30);
    for (const b of this.bodies) {
      if (b.topple) { const T = b.topple; if (T.th < Math.PI / 2 - 0.02) { T.om += 3.2 * Math.sin(T.th + 0.08) * h; T.th = Math.min(Math.PI / 2 - 0.02, T.th + T.om * h); if (T.th >= Math.PI / 2 - 0.02 && !T.landed) { T.landed = true; g.audio.play('thud', 0.9); g.cam.shake = Math.max(g.cam.shake, Math.hypot(b.base[0] - pp[0], b.base[2] - pp[2]) < 25 ? 0.25 : 0);
            const tip = [b.base[0] + T.ax * 6, b.base[1], b.base[2] + T.az * 6]; for (const n of g.npcs.peds) if (n.alive && Math.hypot(n.pos[0] - tip[0], n.pos[2] - tip[2]) < 2.2) n.knockDown(4, b.base); } }
        // rotate about the base, around the horizontal axis perpendicular to the fall direction
        const ax = [T.az, 0, -T.ax], R = axisAngle(ax, T.th); b.M = M4.mul(M4.mul(M4.translate(b.base[0], b.base[1], b.base[2]), R), M4.trs([0, 0, 0], b.s.yaw, b.s.scale)); continue; }
      if (b.sleep) continue;
      b.vel[1] -= 17 * h; for (let k = 0; k < 3; k++) b.pos[k] += b.vel[k] * h; b.yaw += b.w[1] * h; b.pitch += b.w[0] * h; b.roll += b.w[2] * h;
      const gy = W.groundAt(b.pos[0], b.pos[2], b.pos[1] + 1, 0, b.tmp || (b.tmp = [])).y, lo = gy + b.r * 0.55;
      if (b.pos[1] < lo) { b.pos[1] = lo; if (b.vel[1] < -1.5) { b.vel[1] = -b.vel[1] * 0.3; if (b.vel[1] > 2 && b.K.mass < 80) g.audio.play('hit', 0.15); } else b.vel[1] = 0;
        b.vel[0] *= 0.86; b.vel[2] *= 0.86; b.w = b.w.map(q => q * 0.8);
        // settle on its side or upright, whichever is nearer
        const tgt = (a) => Math.round(a / (Math.PI / 2)) * (Math.PI / 2); b.pitch += (tgt(b.pitch) - b.pitch) * Math.min(1, h * 6); b.roll += (tgt(b.roll) - b.roll) * Math.min(1, h * 6);
        if (Math.hypot(b.vel[0], b.vel[2]) < 0.25 && Math.abs(b.vel[1]) < 0.3) { b.rest += h; if (b.rest > 1.5) b.sleep = true; } else b.rest = 0; }
      // water: bob and drift
      const wl = W.waterLevelAt(b.pos[0], b.pos[2]); if (b.pos[1] < wl && W.groundAt(b.pos[0], b.pos[2], wl + 1, 0, b.tmp).y < wl) { b.vel[1] += 24 * h; b.vel = b.vel.map(q => q * 0.96); }
      const R = M4.rotXYZ(b.pitch, b.yaw, b.roll); b.M = M4.mul(M4.mul(M4.translate(b.pos[0], b.pos[1], b.pos[2]), R), M4.mul(M4.translate(-b.c[0], -b.c[1], -b.c[2]), M4.trs([0, 0, 0], 0, b.s.scale))); }
    // hydrant geysers: ride the column of water
    for (const q of this.geysers) { q.t -= dt; if (Math.hypot(q.x - pp[0], q.z - pp[2]) < 1.1 && pp[1] < q.y + 7 && !p.vehicle && q.t > 0) { p.vel[1] = Math.max(p.vel[1], 13); p.onGround = false; p.state = 'air'; if (!q.rode) { q.rode = true; p.addFlow(6, 'GEYSER'); g.audio.play('whoosh'); } }
      // a car driving over it gets one bump, not a ride into the sky
      for (const v of g.vehicles.list) if (q.t > 0 && !v.spec.boat && !v.air && Math.hypot(q.x - v.pos[0], q.z - v.pos[2]) < 1.6 && !(q.bumped || (q.bumped = new Set())).has(v)) { q.bumped.add(v); v.vy = 4; v.air = true; v.airT = 0; } }
    this.geysers = this.geysers.filter(q => q.t > 0);
    // tidy up: put props back once nobody is around to see it
    this.resetT = (this.resetT || 0) - dt; if (this.resetT <= 0) { this.resetT = 2; this.bodies = this.bodies.filter(b => { const far = Math.hypot(b.home[0] - pp[0], b.home[1] - pp[2]) > 230 && Math.hypot(b.pos[0] - pp[0], b.pos[2] - pp[2]) > 230;
        if (!far) return true; const s = b.s; s.knocked = false; s.hidden = false; for (const c of this.colsOf.get(s) || []) c.active = true; if (s.pickup) { s.pickup.taken = false; s.pickup.knockedByProp = false; } return false; }); } }
  draw(R) { const eye = this.g.cam.eye, t = this.t;
    for (const b of this.bodies) { const x = b.topple ? b.base[0] : b.pos[0], z = b.topple ? b.base[2] : b.pos[2]; if ((x - eye[0]) ** 2 + (z - eye[2]) ** 2 > 40000) continue; R.push(b.mesh, b.M, b.tA, b.tB, 3); }
    const pm = this.W.meshes.puff || this.W.meshes.rock; for (const q of this.geysers) { if ((q.x - eye[0]) ** 2 + (q.z - eye[2]) ** 2 > 22500) continue; const k = Math.min(1, q.t / 3);
      for (let i = 0; i < 10; i++) { const u = ((t * 1.6 + i / 10) % 1), y = q.y + 0.4 + u * 7.5 * k, sp = 0.25 + u * 0.9; R.push(pm, M4.trs([q.x + Math.sin(i * 2.4 + t) * sp * 0.4, y, q.z + Math.cos(i * 1.7 + t) * sp * 0.4], i, (0.5 + u * 0.7) * k), [0.75, 0.88, 1.0, 0], null, 1); } } }
}
// rotation by angle a about unit axis n (column-major 4x4)
function axisAngle(n, a) { const c = Math.cos(a), s = Math.sin(a), t = 1 - c, [x, y, z] = n; const m = M4.ident();
  m[0] = t * x * x + c; m[1] = t * x * y + s * z; m[2] = t * x * z - s * y; m[4] = t * x * y - s * z; m[5] = t * y * y + c; m[6] = t * y * z + s * x; m[8] = t * x * z + s * y; m[9] = t * y * z - s * x; m[10] = t * z * z + c; return m; }
