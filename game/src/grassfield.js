// ============================================================================ grassfield.js
// Thick grass around the monkey wherever the ground is grassy (parks, meadows, hillsides, Banana Bay), and plants that
// bend out of the way. The blades are instanced tufts in 16 m tiles, built a couple of tiles per frame as you move and
// thinned out towards the edge of the patch; their colour comes from the terrain's own grass layer (engine.js, flag
// 1024), so they blend into the ground. Every frame up to eight "benders" (the monkey and the trail it leaves, the car
// it drives, nearby people, animals and traffic, a helicopter's downwash) go to the vertex shader, which pushes grass,
// ferns, flowers, reeds, bushes and banana plants away from them. The Grass setting scales how far and how thick it is.
'use strict';

class GrassField {
  constructor(g) { this.g = g; this.W = g.W; this.R = g.R; this.TS = 16; this.tiles = new Map(); this.trail = []; this.trailT = 0; this.tmp = [];
    this.build(); this.paved = this.pavedIndex();
    // the plants that already dot the world bend too: soft ones a lot, bushes and banana plants a little
    const bend = { grass_clump: 1, od_fern0: 0.75, od_fern1: 0.75, od_flowers0: 0.85, od_flowers1: 0.85, od_flowers2: 0.85, od_flowers3: 0.85, od_reeds: 0.8, bush: 0.32, od_banana0: 0.22, od_banana1: 0.22, od_banana2: 0.22 };
    for (const id in bend) if (this.W.meshes[id]) this.W.meshes[id].bend = bend[id]; }
  // one tuft: seven tapered blades leaning out from the middle, normals mostly up so they light like the ground
  build() { const b = new MeshBuilder(); b.group('gfield', { flags: 1024 | 2, double: true, keepn: true, rough: 0.92 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + _hh(i, 3) * 0.7, r = 0.04 + _hh(i, 7) * 0.16, x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, h = 0.2 + _hh(i, 11) * 0.24, w = 0.022 + _hh(i, 5) * 0.016;
      const lean = 0.05 + _hh(i, 13) * 0.12, ya = a + Math.PI / 2 + (_hh(i, 17) - 0.5) * 0.8, cx = Math.cos(ya) * w, cz = Math.sin(ya) * w, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
      const n = V3.norm([Math.cos(a) * 0.25, 1, Math.sin(a) * 0.25]), col = t => [0.7 + 0.5 * t, t * t, 0, 1];
      const v0 = b.vert([x0 - cx, 0, z0 - cz], n, col(0)), v1 = b.vert([x0 + cx, 0, z0 + cz], n, col(0)), v2 = b.vert([x0 + cx * 0.65 + lx * 0.4, h * 0.5, z0 + cz * 0.65 + lz * 0.4], n, col(0.55)),
        v3 = b.vert([x0 - cx * 0.65 + lx * 0.4, h * 0.5, z0 - cz * 0.65 + lz * 0.4], n, col(0.55)), v4 = b.vert([x0 + lx, h, z0 + lz], n, col(1));
      b.quad(v0, v1, v2, v3); b.tri(v3, v2, v4); }
    this.mesh = b.build(this.R, 'grassfield', { icap: 8192, noShadow: true, wind: 26 }); this.mesh.bend = 1; this.mesh.noShadow = true; }
  // every street's asphalt, as segments with a half-width, filed by grass tile: the city's streets lie flat on the ground,
  // so the 'anything on top' test below can't see them, and grass used to come up through them
  pavedIndex() { const TS = this.TS, idx = new Map(), add = (ax, az, bx, bz, hw) => { const m = hw + 0.5;
      for (let tx = Math.floor((Math.min(ax, bx) - m) / TS); tx <= Math.floor((Math.max(ax, bx) + m) / TS); tx++) for (let tz = Math.floor((Math.min(az, bz) - m) / TS); tz <= Math.floor((Math.max(az, bz) + m) / TS); tz++) {
        const k = tx + ',' + tz; let l = idx.get(k); if (!l) idx.set(k, l = []); l.push([ax, az, bx, bz, hw]); } };
    const Wd = this.W.world; if (Wd && Wd.roads) { const hw = Wd.road / 2 + 0.4; for (const r of Wd.roads) { if (r[0] === 'ns') add(r[1], r[2], r[1], r[3], hw); else add(r[2], r[1], r[3], r[1], hw); } }
    if (typeof HOODS !== 'undefined' && typeof crSample === 'function') for (const Hd of Object.values(HOODS)) for (const [, pts] of Hd.streets) { const L = crSample(pts, 3); for (let i = 0; i < L.length - 1; i++) add(L[i][0], L[i][1], L[i + 1][0], L[i + 1][1], 4.1); }
    return idx; }
  // a tile's tufts: a jittered grid on grassy, gentle, open ground (no water, roads, decks or buildings on top)
  makeTile(tx, tz) { const W = this.W, TS = this.TS, x0 = tx * TS, z0 = tz * TS, step = 0.8, list = [], pv = this.paved && this.paved.get(tx + ',' + tz); let ys = 0;
    // the grass weight and the ground height on a coarse grid (2 m in the city's parks, 4 m outside), interpolated per tuft
    const city = Math.abs(x0 + TS / 2) < 570 && Math.abs(z0 + TS / 2) < 570, cs = city ? 2 : 4, n = TS / cs + 1, gw = new Float32Array(n * n), gh = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = x0 + i * cs, z = z0 + j * cs, h = terrainH(x, z); gh[j * n + i] = h; gw[j * n + i] = splatAt(x, z, h)[0]; }
    const at = (A, u, v) => { const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), fu = u - i, fv = v - j; return (A[j * n + i] * (1 - fu) + A[j * n + i + 1] * fu) * (1 - fv) + (A[(j + 1) * n + i] * (1 - fu) + A[(j + 1) * n + i + 1] * fu) * fv; };
    let any = false; for (let q = 0; q < gw.length; q++) if (gw[q] > 0.5) { any = true; break; } if (!any) return { list, cx: x0 + TS / 2, cz: z0 + TS / 2, cy: gh[0] };
    for (let gx = 0; gx < TS; gx += step) for (let gz = 0; gz < TS; gz += step) { const ix = Math.round((x0 + gx) * 10), iz = Math.round((z0 + gz) * 10);
      const x = x0 + gx + _hh(ix, iz) * step, z = z0 + gz + _hh(iz + 7, ix - 3) * step, u = (x - x0) / cs, v = (z - z0) / cs;
      if (at(gw, u, v) < 0.55) continue; const h = terrainH(x, z); if (h < W.waterLevelAt(x, z) + 0.3) continue;
      const i = Math.min(n - 2, Math.floor(u)), j = Math.min(n - 2, Math.floor(v)), sx = (gh[j * n + i + 1] - gh[j * n + i]) / cs, sz = (gh[(j + 1) * n + i] - gh[j * n + i]) / cs; if (sx * sx + sz * sz > 0.8) continue;
      if (typeof roadAt === 'function' && roadAt(x, z)[0] < 5.0) continue;
      if (pv && pv.some(q => segInfo(x, z, q[0], q[1], q[2], q[3])[0] < q[4])) continue;          /* never on a street */
      if (W.groundAt(x, z, h + 2.2, 0, this.tmp).y > h + 0.08) continue;          /* anything on top, even a 15 cm sidewalk */
      const k = _hh(iz * 3 + 1, ix * 5 + 2); list.push(M4.trs([x, h - 0.03, z], k * TAU * 9, 0.8 + k * 0.5)); ys += h; }
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(_hh(tx * 131 + i, tz * 71 - i) * (i + 1)); const t = list[i]; list[i] = list[j]; list[j] = t; }   // shuffled: drawing the first n thins it evenly
    return { list, cx: x0 + TS / 2, cz: z0 + TS / 2, cy: list.length ? ys / list.length : terrainH(x0 + TS / 2, z0 + TS / 2) }; }
  get lin() { return Math.sqrt(this.W.grassMul ?? 1); }          /* the Grass setting itself (grassMul is its square) */
  get radius() { const l = this.lin; return l < 0.2 ? 0 : 38 * Math.min(l, 1.3); }
  update(dt) { const g = this.g, p = g.player, R = this.R, B = R.benders || (R.benders = new Float32Array(32)); B.fill(0); let k = 0;
    const put = (x, y, z, r) => { if (k >= 8 || !(r > 0)) return; B[k * 4] = x; B[k * 4 + 1] = y; B[k * 4 + 2] = z; B[k * 4 + 3] = r; k++; };
    // the monkey (or what it's driving), then the trail it just left, which springs back up as it fades
    const v = p.vehicle; let me = p.pos, rad = 1.2;
    if (v) { const s = v.spec, f = v.fwd;
      if (s.fly && v.air) { const gy = terrainH(v.pos[0], v.pos[2]), alt = v.pos[1] - gy; if (s.fly === 'heli' && !s.blimp && alt < 16 && (v.eng || 0) > 0.6) put(v.pos[0], gy + 0.3, v.pos[2], (s.hover ? 4 : 10) * (1 - alt / 16) + 1.5); me = null; }
      else { rad = s.wid + 1.1; me = v.pos; if (s.len > 1.6) put(v.pos[0] + f[0] * s.len * 0.7, v.pos[1], v.pos[2] + f[2] * s.len * 0.7, rad * 0.9); } }
    if (me) put(me[0], me[1], me[2], rad);
    this.trailT -= dt; const last = this.trail[0];
    if (me && this.trailT <= 0) { this.trailT = 0.12; if (!last || Math.hypot(me[0] - last[0], me[2] - last[2]) > 0.25) { this.trail.unshift([me[0], me[1], me[2], rad, g.time]); if (this.trail.length > 8) this.trail.pop(); } }
    for (const t of this.trail) { const age = g.time - t[4]; if (age > 1.6) continue; if (age > 0.15) put(t[0], t[1], t[2], t[3] * (1 - age / 1.6) * 0.85); if (k >= 4) break; }
    // nearby people, animals and cars, closest first
    if (k < 8) { const near = [], pp = p.pos, add = (q, r) => { const d = Math.hypot(q[0] - pp[0], q[2] - pp[2]); if (d < 35) near.push([d, q, r]); };
      for (const n of g.npcs.peds) if (n.alive !== false) add(n.pos, 0.75); for (const n of g.npcs.ac) if (n.alive !== false) add(n.pos, 0.8); for (const n of g.npcs.animals) add(n.pos, 0.7);
      for (const c of g.vehicles.list) if (c.alive && c !== v && Math.abs(c.speed) > 0.5) add(c.pos, c.spec.wid + 1);
      near.sort((a, b) => a[0] - b[0]); for (const [, q, r] of near) { if (k >= 8) break; put(q[0], q[1], q[2], r); } }
    // keep the tiles around the monkey built, a couple per frame, nearest first
    const rr = this.radius; if (!rr) return; const TS = this.TS, cx = Math.floor(p.pos[0] / TS), cz = Math.floor(p.pos[2] / TS), n = Math.ceil(rr / TS) + 1, want = [];
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const key = (cx + i) + ',' + (cz + j); if (this.tiles.has(key)) continue; const d = Math.hypot((cx + i + 0.5) * TS - p.pos[0], (cz + j + 0.5) * TS - p.pos[2]); if (d < rr + TS) want.push([d, cx + i, cz + j, key]); }
    want.sort((a, b) => a[0] - b[0]); const t0 = performance.now();          // a time budget: never more than ~2 ms a frame on new tiles
    for (let q = 0; q < want.length; q++) { const [, tx, tz, key] = want[q]; this.tiles.set(key, this.makeTile(tx, tz)); if (performance.now() - t0 > 1.6) break; }
    if (this.tiles.size > 120) for (const [key, t] of this.tiles) if (Math.hypot(t.cx - p.pos[0], t.cz - p.pos[2]) > rr + TS * 3) this.tiles.delete(key); }
  draw(R, eye, planes) { const rr = this.radius, p = this.g.player; if (!rr || !this.mesh) return; if (eye[1] - terrainH(eye[0], eye[2]) > 70) return;
    const dens = Math.min(1, this.lin), near = rr * 0.5;
    for (const t of this.tiles.values()) { if (!t.list.length) continue; const d = Math.hypot(t.cx - p.pos[0], t.cz - p.pos[2]); if (d > rr + 11) continue;
      if (planes && !sphereVisible(planes, t.cx, t.cy + 0.3, t.cz, 12)) continue;
      const frac = d < near ? 1 : Math.max(0.15, 1 - (d - near) / (rr + 11 - near)), cnt = Math.floor(t.list.length * frac * dens);
      for (let i = 0; i < cnt; i++) R.push(this.mesh, t.list[i], null, null, 1); } }
}
