// ============================================================================ destruct.js
// Breakable buildings. Houses, apartments, shops, towers, warehouses and the outback's huts and barns take damage from
// crashes (heavy vehicles hit much harder), explosions and the monkey's fists. Hits shake the building and throw dust
// and chunks; damage darkens it; when it gives out, it collapses: it shakes, drops into a cloud of dust and spits
// debris, and leaves a rubble heap you can climb. Wrecking a building raises your wanted level. The city rebuilds it a
// while later when you're not looking. Buildings that matter (banks, hideouts, anything with a collectible, a tag spot,
// a zip line or a lookout on it) can't be broken. Collapses are shared with other players in online play.
'use strict';
const DESTRUCT_RE = /^(bld_|house$|mansion$|warehouse$|od_shack|od_cabin|od_cottage|od_farmhouse|od_barn|od_stilt|od_tikibar|od_ranger)/;
class Destruction {
  constructor(g) {
    this.g = g; const W = g.W; this.list = []; this.by = new Map(); this.debris = []; this.dust = []; this.recent = [];
    W.statics.forEach((s, i) => { s.idx = i; });
    const protectPts = this.protectedPoints();
    for (const s of W.statics) { const a = W.assets[s.asset]; if (!a || !a.cols || !DESTRUCT_RE.test(s.asset)) continue;
      const bb = a.bb || [[-4, 0, -4], [4, 6, 4]], sc = s.scale || 1, hx = (bb[1][0] - bb[0][0]) / 2 * sc, hz = (bb[1][2] - bb[0][2]) / 2 * sc, h = bb[1][1] * sc;
      const ox = (bb[1][0] + bb[0][0]) / 2 * sc, oz = (bb[1][2] + bb[0][2]) / 2 * sc, c = Math.cos(s.yaw), sn = Math.sin(s.yaw);
      const e = { s, hx, hz, h, fx: s.x + ox * c + oz * sn, fz: s.z - ox * sn + oz * c, hp: 0, max: Math.round(clamp(45 + hx * hz * 4 * h * 0.018, 60, 900)), state: 'ok', t: 0, cols: W.colliders.filter(q => q.owner === s), tA0: s.tA ? [...s.tA] : null };
      e.hp = e.max; e.prot = protectPts.some(p => this.inside(e, p[0], p[1], 2.5));
      this.list.push(e); this.by.set(s, e); }
    if (!W.meshes.debris0) this.makeMeshes(); this.nBreakable = this.list.filter(e => !e.prot).length;
  }
  // places a building must keep standing for: banks, the laundromat, hideouts, collectibles, tags, zip lines, lookouts, chests
  protectedPoints() { const g = this.g, W = g.W, P = [];
    for (const p of W.points) if (/bank|laundromat|base|golden|mission|spawn/.test(p.type)) P.push([p.x, p.z]);
    for (const p of W.pickups || []) if (p.y > 3 || /gold/.test(p.aid)) P.push([p.x, p.z]);
    const F = g.features; if (F) { for (const t of F.tags || []) P.push([t.x, t.z]); for (const z of F.zips || []) for (const q of [z[0], z[1], z.A, z.B]) if (Array.isArray(q)) P.push([q[0], q[2]]); }
    for (const v of W.viewpoints || []) P.push([v.x, v.z]); for (const c of W.chests || []) P.push([c.x, c.z]);
    if (g.systems && g.systems.bases) for (const b of g.systems.bases) P.push([b.x, b.z]);
    return P.filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1])); }
  inside(e, x, z, pad) { const dx = x - e.fx, dz = z - e.fz, c = Math.cos(e.s.yaw), s = Math.sin(e.s.yaw), lx = c * dx - s * dz, lz = s * dx + c * dz; return Math.abs(lx) < e.hx + (pad || 0) && Math.abs(lz) < e.hz + (pad || 0); }
  distTo(e, x, z) { const dx = x - e.fx, dz = z - e.fz, c = Math.cos(e.s.yaw), s = Math.sin(e.s.yaw), lx = c * dx - s * dz, lz = s * dx + c * dz; return Math.hypot(Math.max(0, Math.abs(lx) - e.hx), Math.max(0, Math.abs(lz) - e.hz)); }
  makeMeshes() { const W = this.g.W, R = W.R;
    const chunk = (id, sx, sy, sz) => { const b = new MeshBuilder(); b.group('paint', { rough: 0.85 }); OB.box(b, -sx, -sy, -sz, sx, sy, sz, [0.9, 0.88, 0.84]); b.group('debris_raw', { rough: 0.95 }); OB.box(b, -sx * 0.6, sy, -sz * 0.6, sx * 0.4, sy + 0.04, sz * 0.5, [0.45, 0.42, 0.4]); W.meshes[id] = b.build(R, id, { icap: 96 }); };
    chunk('debris0', 0.35, 0.25, 0.3); chunk('debris1', 0.7, 0.35, 0.5); chunk('debris2', 1.2, 0.4, 0.8);
    { const b = new MeshBuilder(); b.group('dust', { rough: 1 }); OB.blob(b, 0, 0, 0, 1, 0.8, 1, [0.5, 0.46, 0.4], 3, 0.25, 5, 9); W.meshes.dustpuff = b.build(R, 'dustpuff', { icap: 128, noShadow: true }); W.meshes.dustpuff.noShadow = true; }
    // rubble heaps (unit footprint, unit height; scaled to the building), three variations
    for (let k = 0; k < 3; k++) { const b = new MeshBuilder(); b.group('paint', { rough: 0.9 });
      for (let i = 0; i < 26; i++) { const x = (_hh(i, k + 1) - 0.5) * 1.7, z = (_hh(k + 3, i) - 0.5) * 1.7, r = 1 - Math.max(Math.abs(x), Math.abs(z)) * 0.55, hgt = (0.25 + _hh(i + 7, k) * 0.75) * r, w = 0.08 + _hh(i, k + 9) * 0.16;
        const M = M4.mul(M4.translate(x * 0.5, hgt * 0.5, z * 0.5), M4.rotXYZ((_hh(i, 4) - 0.5) * 0.9, _hh(i, 5) * 3, (_hh(i, 6) - 0.5) * 0.9)); OB.rbox(b, M, w, Math.max(0.05, hgt * 0.5), w * (0.6 + _hh(i, 8)), i % 3 ? [0.86, 0.84, 0.8] : [0.6, 0.57, 0.53]); }
      b.group('debris_raw', { rough: 0.95 }); for (let i = 0; i < 8; i++) OB.blob(b, (_hh(i, k + 20) - 0.5) * 0.8, 0.1, (_hh(k + 21, i) - 0.5) * 0.8, 0.18, 0.12, 0.18, [0.42, 0.38, 0.34], i, 0.3, 3, 6);
      b.group('vchrome', { rough: 0.4, metal: 0.8 }); for (let i = 0; i < 5; i++) OB.tube(b, [(_hh(i, k + 30) - 0.5) * 0.9, 0.15, (_hh(k, i + 30) - 0.5) * 0.9], [(_hh(i, k + 31) - 0.5) * 0.9, 0.55, (_hh(k, i + 31) - 0.5) * 0.9], 0.012, 0.012, 4, [0.5, 0.35, 0.3]);
      W.meshes['rubble' + k] = b.build(R, 'rubble' + k, { icap: 8 }); }
  }
  // ---- damage
  damage(e, n, at, why) { if (!e || e.prot || e.state !== 'ok' || !(n > 0)) return false; const g = this.g;
    e.hp -= n; e.shake = Math.min(0.5, (e.shake || 0) + n / e.max * 2 + 0.05); e.lastHit = g.time;
    const frac = 1 - Math.max(0, e.hp) / e.max; if (e.tA0) e.s.tA = [e.tA0[0] * (1 - frac * 0.45), e.tA0[1] * (1 - frac * 0.48), e.tA0[2] * (1 - frac * 0.5), e.tA0[3]];
    if (at) { for (let i = 0; i < Math.min(6, 1 + n / 10); i++) this.puff([at[0] + (Math.random() - 0.5), at[1] + Math.random(), at[2] + (Math.random() - 0.5)], 0.6 + Math.random() * 0.8, 1.6);
      for (let i = 0; i < Math.min(5, n / 12); i++) this.chunk([at[0], at[1] + 0.5, at[2]], [(Math.random() - 0.5) * 6, 3 + Math.random() * 4, (Math.random() - 0.5) * 6], e, 0); }
    if (e.hp <= 0) this.collapse(e, false, why); else if (frac > 0.5 && !e.warned && g.player && Math.hypot(e.fx - g.player.pos[0], e.fz - g.player.pos[2]) < 60) { e.warned = true; g.ui.toast('The building is cracking!', 2); }
    return true; }
  vehicleHit(owner, impact, v, at) { const e = this.by.get(owner); if (!e || impact < 7) return false; const mass = v.P ? v.P.mass : 1500;
    const n = Math.pow(impact - 6, 2) * 0.24 * clamp(mass / 1500, 0.3, 8); return this.damage(e, n, at || [v.pos[0], v.pos[1] + 1, v.pos[2]], 'crash'); }
  blast(pos, size) { const R = 8 + size * 10; for (const e of this.list) { if (e.state !== 'ok' || Math.abs(e.fx - pos[0]) > R + e.hx + e.hz || Math.abs(e.fz - pos[2]) > R + e.hx + e.hz) continue;
      const d = this.distTo(e, pos[0], pos[2]); if (d < R) this.damage(e, 75 * size * size * (1 - d / R), [pos[0], pos[1], pos[2]], 'blast'); } }          // a car going up hurts; a firecracker barely scratches
  // the monkey's fists (and kicks, dives, finishers) on a wall right in front of it
  melee(p, kind) { const g = this.g, f = [Math.sin(p.yaw), Math.cos(p.yaw)], x = p.pos[0] + f[0] * 1.1, z = p.pos[2] + f[1] * 1.1;
    for (const c of g.W.nearColliders(x, z, 0.8, [])) { const e = c.owner && this.by.get(c.owner); if (!e || p.pos[1] > e.s.y + e.h - 0.5) continue; const [lx, lz] = c.toLocal(x, z); if (Math.abs(lx) > c.hx + 0.7 || Math.abs(lz) > c.hz + 0.7) continue;
      const n = kind === 'finisher' ? 16 : kind === 'dive' ? 8 : kind === 'kick' ? 5 : 3.5; return this.damage(e, n * (g.skills && g.skills.has && g.skills.has('me_power') ? 1.5 : 1), [x, p.pos[1] + 1, z], 'fists'); }
    return false; }
  // ---- collapse and rebuild
  collapse(e, remote, why) { if (e.state !== 'ok') return; const g = this.g, W = g.W, s = e.s; e.state = 'collapsing'; e.t = 0; e.hp = 0;
    for (const c of e.cols) if (c.active !== false) { c.active = false; W.hashRemove(c); }
    // doors into it are gone
    e.doors = []; if (g.interiors) for (const d of g.interiors.doors) if (!d.disabled && this.inside(e, d.x, d.z, 2)) { d.disabled = true; e.doors.push(d); }
    // a cloud of dust round the base and chunks flying out
    const n = Math.min(26, 10 + Math.round((e.hx + e.hz) * 0.8));
    for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = 0.8 + Math.random() * 0.3, x = e.fx + Math.cos(a) * e.hx * rr, z = e.fz + Math.sin(a) * e.hz * rr; this.puff([x, s.y + Math.random() * 3, z], 2 + Math.random() * 2.5, 4 + Math.random() * 2, [Math.cos(a) * 3, 0.6, Math.sin(a) * 3]); }
    for (let i = 0; i < Math.min(40, 14 + Math.round(e.h)); i++) { const a = Math.random() * TAU; this.chunk([e.fx + (Math.random() - 0.5) * e.hx * 1.6, s.y + Math.random() * e.h * 0.8, e.fz + (Math.random() - 0.5) * e.hz * 1.6], [Math.cos(a) * (4 + Math.random() * 7), 2 + Math.random() * 7, Math.sin(a) * (4 + Math.random() * 7)], e, Math.random() < 0.3 ? 2 : Math.random() < 0.5 ? 1 : 0); }
    g.audio.play('boom', 1.2); g.audio.play('crash', 1); const pp = g.player.pos, d = Math.hypot(e.fx - pp[0], e.fz - pp[2]); if (d < 120) g.cam.shake = Math.max(g.cam.shake, 0.7 * (1 - d / 120));
    if (!remote) { g.npcs.alarm([e.fx, 0, e.fz], 40); if (g.systems.raiseCapture) g.systems.raiseCapture(e.h > 30 ? 2 : 1.2, 'wrecked a building'); g.player.addFlow && g.player.addFlow(20, 'DEMOLITION');
      g.systems.stats['buildings wrecked'] = (g.systems.stats['buildings wrecked'] || 0) + 1; g.ui.toast(e.h > 30 ? 'You brought down a tower! Animal Control is furious.' : 'Building down!', 3);
      this.recent = [s.idx, ...this.recent.filter(q => q !== s.idx)].slice(0, 5); if (g.online) g.online.ev('bd', this.recent); }
    else g.ui.toast((why || 'Another player') + ' brought a building down!', 3);
    // anyone standing on it falls; the monkey on the roof gets a ride down
    // (it stands on the colliders that just switched off, so gravity takes over by itself)
  }
  collapseIdx(idx, remote, who) { const s = this.g.W.statics[idx], e = s && this.by.get(s); if (e) this.collapse(e, remote, who); }
  rubble(e) { const g = this.g, W = g.W, s = e.s, k = s.idx % 3, rh = clamp(e.h * 0.12, 1.2, 4.5), sx = e.hx * 2.1, sz = e.hz * 2.1;
    const M = M4.trs([e.fx, s.y, e.fz], s.yaw, 1); for (let i = 0; i < 3; i++) { M[i] *= sx; M[4 + i] *= rh; M[8 + i] *= sz; }
    const tA = e.tA0 ? [e.tA0[0] * 0.7, e.tA0[1] * 0.7, e.tA0[2] * 0.68, e.tA0[3]] : [0.75, 0.72, 0.68, 0];
    const r = { asset: 'rubble', mesh: W.meshes['rubble' + k], M, x: e.fx, y: s.y, z: e.fz, yaw: s.yaw, scale: 1, tA, tB: null, r: Math.hypot(sx, sz, rh) / 2, cx: e.fx, cy: s.y + rh / 2, cz: e.fz, far: false, noShadow: false, hsh: 0 };
    const key = Math.floor(e.fx / CELL) + ',' + Math.floor(e.fz / CELL), cell = W.cells.get(key); if (cell) { cell.items.push(r); cell.ylo = null; } e.rub = r; e.rubCell = cell;
    e.rubCol = W.addColliderWorld(e.fx, s.y + rh * 0.35, e.fz, e.hx * 0.92, rh * 0.35, e.hz * 0.92, s.yaw, 'plat', r);
    e.rubCol2 = W.addColliderWorld(e.fx, s.y + rh * 0.7, e.fz, e.hx * 0.5, rh * 0.3, e.hz * 0.5, s.yaw, 'plat', r); }
  rebuild(e) { const W = this.g.W, s = e.s; s.hidden = false; s.M = M4.trs([s.x, s.y, s.z], s.yaw, s.scale); if (e.tA0) s.tA = [...e.tA0];
    for (const c of e.cols) { c.active = true; W.hashInsert(c); } for (const d of e.doors || []) d.disabled = false; e.doors = [];
    if (e.rub && e.rubCell) { const i = e.rubCell.items.indexOf(e.rub); if (i >= 0) e.rubCell.items.splice(i, 1); } for (const c of [e.rubCol, e.rubCol2]) if (c) { c.active = false; W.hashRemove(c); const i = W.colliders.lastIndexOf(c); if (i >= 0) W.colliders.splice(i, 1); }
    e.rub = e.rubCol = e.rubCol2 = null; e.state = 'ok'; e.hp = e.max; e.warned = false; e.shake = 0; }
  // ---- particles
  puff(p, size, life, vel) { if (this.dust.length > 160) this.dust.shift(); this.dust.push({ p: [...p], v: vel ? [...vel] : [(Math.random() - 0.5) * 1.2, 0.8 + Math.random(), (Math.random() - 0.5) * 1.2], s0: size * 0.4, s1: size, t: 0, life, spin: Math.random() * 6 }); }
  chunk(p, v, e, k) { if (this.debris.length > 220) this.debris.shift(); const t = e && e.tA0 ? [e.tA0[0] * 0.85, e.tA0[1] * 0.85, e.tA0[2] * 0.85, e.tA0[3]] : [0.8, 0.78, 0.74, 0];
    this.debris.push({ p: [...p], v: [...v], k, rot: [Math.random() * 6, Math.random() * 6], w: [(Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8], t: 0, life: 14 + Math.random() * 6, tint: t, rest: false }); }
  update(dt) { const g = this.g, W = g.W, pp = g.player.pos;
    for (const e of this.list) {
      if (e.state === 'ok') { if (e.shake > 0) { e.shake = Math.max(0, e.shake - dt * 1.6); const a = e.shake * 0.12 * Math.sin(g.time * 47); e.s.M = M4.trs([e.s.x + a, e.s.y, e.s.z + a * 0.6], e.s.yaw, e.s.scale); } continue; }
      if (e.state === 'collapsing') { e.t += dt; const T = 2.6 + Math.min(2, e.h / 40), k = Math.min(1, e.t / T), drop = e.h * 1.05 * (k * k * (3 - 2 * k)), sh = (1 - k) * 0.35 * Math.sin(g.time * 38), tilt = k * 0.06 * ((e.s.idx % 2) ? 1 : -1);
        e.s.M = M4.mul(M4.trs([e.s.x + sh, e.s.y - drop, e.s.z + sh * 0.7], e.s.yaw, e.s.scale), M4.rotXYZ(tilt, 0, tilt * 0.5));
        if (Math.random() < dt * 14) { const a = Math.random() * TAU; this.puff([e.fx + Math.cos(a) * e.hx, e.s.y + Math.random() * 2, e.fz + Math.sin(a) * e.hz], 2.5 + Math.random() * 3, 4, [Math.cos(a) * 2.5, 1.2, Math.sin(a) * 2.5]); }
        if (k >= 1) { e.s.hidden = true; e.state = 'rubble'; e.t = 0; this.rubble(e); } continue; }
      if (e.state === 'rubble') { e.t += dt; if (e.t > 420 && Math.hypot(e.fx - pp[0], e.fz - pp[2]) > 140) this.rebuild(e); }          // rebuilt about seven minutes later, out of sight
    }
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i]; d.t += dt; if (d.t > d.life) { this.debris.splice(i, 1); continue; }
      if (!d.rest) { d.v[1] -= 18 * dt; d.p[0] += d.v[0] * dt; d.p[1] += d.v[1] * dt; d.p[2] += d.v[2] * dt; d.rot[0] += d.w[0] * dt; d.rot[1] += d.w[1] * dt;
        const gy = terrainH(d.p[0], d.p[2]) + 0.25 + d.k * 0.15; if (d.p[1] < gy) { d.p[1] = gy; if (Math.abs(d.v[1]) < 2.5) { d.rest = true; } else { d.v[1] = -d.v[1] * 0.3; d.v[0] *= 0.55; d.v[2] *= 0.55; d.w[0] *= 0.5; d.w[1] *= 0.5; } } }
      else if (d.t > d.life - 2) d.p[1] -= dt * 0.4; }
    for (let i = this.dust.length - 1; i >= 0; i--) { const q = this.dust[i]; q.t += dt; if (q.t > q.life) { this.dust.splice(i, 1); continue; } q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.v[0] *= 1 - dt * 0.8; q.v[2] *= 1 - dt * 0.8; q.v[1] *= 1 - dt * 0.5; }
  }
  draw(R) { const W = this.g.W, eye = this.g.cam.eye;
    for (const d of this.debris) { if (Math.abs(d.p[0] - eye[0]) > 200 || Math.abs(d.p[2] - eye[2]) > 200) continue; R.push(W.meshes['debris' + d.k], M4.mul(M4.translate(d.p[0], d.p[1], d.p[2]), M4.rotXYZ(d.rot[0], d.rot[1], 0)), d.tint, null, 3); }
    for (const q of this.dust) { if (Math.abs(q.p[0] - eye[0]) > 250 || Math.abs(q.p[2] - eye[2]) > 250) continue; const k = q.t / q.life, s = q.s0 + (q.s1 - q.s0) * Math.sqrt(k), fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      R.push(W.meshes.dustpuff, M4.trs([q.p[0], q.p[1] - (1 - fade) * s, q.p[2]], q.spin, s * (0.4 + 0.6 * fade)), null, null, 1); } }
}
