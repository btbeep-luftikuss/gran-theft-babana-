// ============================================================================ reef.js - Rainbow Reef and the Coconut Cay reef
// Coral grows on the shallow shelf round Ruins Isle (the big one) and Coconut Cay (a small patch by the airfield), only
// where the water is 2 to 12 m deep: brain coral, staghorn, table coral, sea fans, tube sponges, anemones and sea grass
// (fans, anemones and grass sway with the current), starfish and rocks. Shallow water gets the bright branching corals,
// deeper water the fans and sponges. Schools of fish wheel round the reef and scatter when you swim or drive a sub
// through them; sea turtles cruise slow loops. Find it by boat, by sub (Captain Coco delivers) or by swimming out.
'use strict';
const REEF_SITES = [{ name: 'Rainbow Reef', isle: 'Ruins Isle', n: 2300, schools: 7, turtles: 3 }, { name: 'Coconut Cay Reef', isle: 'Coconut Cay', n: 520, schools: 3, turtles: 1 }];
const REEF_COLS = { brain: [[0.95, 0.55, 0.3], [0.85, 0.8, 0.35], [0.55, 0.75, 0.45], [0.9, 0.45, 0.6]], stag: [[0.95, 0.45, 0.55], [0.6, 0.45, 0.95], [0.95, 0.75, 0.3], [0.35, 0.85, 0.85]],
  table: [[0.55, 0.8, 0.6], [0.85, 0.65, 0.4], [0.7, 0.55, 0.85]], fan: [[0.85, 0.3, 0.55], [0.95, 0.6, 0.2], [0.55, 0.35, 0.9]], tube: [[0.95, 0.55, 0.15], [0.55, 0.3, 0.75], [0.9, 0.8, 0.3]],
  anem: [[0.95, 0.45, 0.65], [0.6, 0.9, 0.55], [0.95, 0.85, 0.5]], grass: [[0.35, 0.62, 0.3]], star: [[0.95, 0.35, 0.25], [0.95, 0.65, 0.2], [0.4, 0.45, 0.95]], rock: [[0.52, 0.5, 0.46]] };
const FISH_COLS = [[[1, 0.55, 0.1], [1, 1, 1]], [[0.2, 0.45, 1], [1, 0.9, 0.2]], [[1, 0.9, 0.2], [0.1, 0.1, 0.1]], [[0.9, 0.3, 0.7], [0.4, 0.9, 1]], [[0.75, 0.85, 0.9], [0.5, 0.6, 0.7]], [[0.2, 0.85, 0.6], [1, 0.4, 0.3]]];

// ---------------------------------------------------------------- geometry helpers
function reefTube(b, p0, p1, r0, r1, col, sides) { sides = sides || 6; const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]], L = Math.hypot(...d) || 1, ax = d.map(v => v / L);
  const up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], u = V3.norm(V3.cross(ax, up)), v = V3.cross(ax, u), ring = (p, r) => { const o = []; for (let i = 0; i < sides; i++) { const a = i / sides * TAU, n = [u[0] * Math.cos(a) + v[0] * Math.sin(a), u[1] * Math.cos(a) + v[1] * Math.sin(a), u[2] * Math.cos(a) + v[2] * Math.sin(a)]; o.push(b.vert([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, col, [i / sides, 0])); } return o; };
  const A = ring(p0, r0), B = ring(p1, r1); for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; b.quad(A[i], A[j], B[j], B[i]); } const tip = b.vert(p1, ax, col, [0, 1]); for (let i = 0; i < sides; i++) b.tri(B[i], B[(i + 1) % sides], tip); }
function reefBlob(b, c, r, col, bump, rows, flat) { rows = rows || 7; const cols = rows * 2, V = [];
  for (let j = 0; j <= rows; j++) { const ph = j / rows * Math.PI * (flat ? 0.5 : 1); const row = []; for (let i = 0; i <= cols; i++) { const th = i / cols * TAU, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const k = 1 + bump * Math.sin(th * 9 + ph * 7) * Math.sin(ph * 11 - th * 3), cc = col.map(q => q * (0.85 + 0.15 * Math.sin(th * 9 + ph * 5))); row.push(b.vert([c[0] + n[0] * r * k, c[1] + n[1] * r * k * 0.8, c[2] + n[2] * r * k], n, cc, [i / cols, j / rows])); } V.push(row); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) b.quad(V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]); }
function reefMesh(R, id, fn, wind) { const b = new MeshBuilder(); b.group(id + '_m', { rough: 0.7 }); fn(b); const m = b.build(R, id, { icap: 256, wind: wind || 0 }); return m; }

class Reef {
  constructor(g) { this.g = g; this.sites = []; this.found = new Set(); try { for (const n of JSON.parse(localStorage.getItem('ps-reef') || '[]')) this.found.add(n); } catch (e) { } }
  // build the coral meshes and scatter them on the shelf (called while the world is being built, before placement)
  static build(W) { const R = W.R, sea = (W.world.water.find(w => w[0] === 'sea') || [0, 0, 0, 0, 0, -1.9])[5], ids = {};
    const reg = (id, fn, wind, bb) => { W.meshes[id] = reefMesh(R, id, fn, wind); W.meshes[id].noShadow = true; W.assets[id] = { cols: [], bb: bb || [[-1.5, 0, -1.5], [1.5, 2, 1.5]] }; return id; };
    for (const [k, cols] of Object.entries(REEF_COLS)) ids[k] = cols.map((col, ci) => reg('reef_' + k + ci, b => {
      const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(1234 + ci * 77 + k.length * 31);
      if (k === 'brain') reefBlob(b, [0, 0, 0], 0.7, col, 0.07, 8, true);
      else if (k === 'stag') { const grow = (p, d, len, r, depth) => { const q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len]; reefTube(b, p, q, r, r * 0.7, col.map(v => v * (0.8 + depth * 0.06)), 5);
          if (depth < 3) for (let i = 0; i < 2 + (depth < 1 ? 1 : 0); i++) { const a = rnd() * TAU, s = 0.5 + rnd() * 0.4, nd = V3.norm([d[0] + Math.cos(a) * s, d[1] + 0.25, d[2] + Math.sin(a) * s]); grow(q, nd, len * 0.72, r * 0.72, depth + 1); } };
        for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rnd(); grow([Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15], V3.norm([Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5]), 0.45, 0.06, 0); } }
      else if (k === 'table') { reefTube(b, [0, 0, 0], [0, 0.5, 0], 0.12, 0.08, col.map(v => v * 0.7), 6); const N = 24, ctr = b.vert([0, 0.58, 0], [0, 1, 0], col, [0, 0]), ring = [], under = b.vert([0, 0.5, 0], [0, -1, 0], col.map(v => v * 0.6), [0, 0]), ring2 = [];
        for (let i = 0; i <= N; i++) { const a = i / N * TAU, r = 1.0 + 0.12 * Math.sin(a * 5) + 0.06 * Math.sin(a * 11); ring.push(b.vert([Math.cos(a) * r, 0.55 + 0.04 * Math.sin(a * 7), Math.sin(a) * r], [0, 1, 0], col, [0, 0])); ring2.push(b.vert([Math.cos(a) * r, 0.5, Math.sin(a) * r], [0, -1, 0], col.map(v => v * 0.55), [0, 0])); }
        for (let i = 0; i < N; i++) { b.tri(ctr, ring[i + 1], ring[i]); b.tri(under, ring2[i], ring2[i + 1]); b.quad(ring2[i], ring[i], ring[i + 1], ring2[i + 1]); } }
      else if (k === 'fan') { const rows = 5, cols = 12, G = [];                                                          // a lacy fan: a curved sheet (both sides) with darker ribs
        for (let j = 0; j <= rows; j++) { const row = []; for (let i = 0; i <= cols; i++) { const a = -1.05 + i / cols * 2.1, r = (j / rows) * (1.05 + 0.08 * Math.sin(i * 1.7)), x = Math.sin(a) * r, y = Math.cos(a) * r * 1.1 + 0.05, zz = 0.06 * Math.sin(i * 0.9 + j);
            const c = col.map(v => v * ((i % 3 === 0 || j % 2 === 0) ? 0.7 : 1.0)); row.push([b.vert([x, y, zz], [0, 0, 1], c, [0, 0]), b.vert([x, y, zz], [0, 0, -1], c, [0, 0])]); } G.push(row); }
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { if (j > 0 && (i * 7 + j * 3) % 5 === 0) continue;          /* holes: lace, not a sheet */ b.quad(G[j][i][0], G[j][i + 1][0], G[j + 1][i + 1][0], G[j + 1][i][0]); b.quad(G[j][i][1], G[j + 1][i][1], G[j + 1][i + 1][1], G[j][i + 1][1]); }
        reefTube(b, [0, 0, 0], [0, 0.35, 0], 0.05, 0.03, col.map(v => v * 0.6), 5); }
      else if (k === 'tube') { for (let i = 0; i < 6; i++) { const a = rnd() * TAU, r = rnd() * 0.3, h = 0.4 + rnd() * 0.7, x = Math.cos(a) * r, z = Math.sin(a) * r; reefTube(b, [x, 0, z], [x * 1.3, h, z * 1.3], 0.1, 0.13, col, 7); OB.box(b, x * 1.3 - 0.07, h - 0.02, z * 1.3 - 0.07, x * 1.3 + 0.07, h + 0.005, z * 1.3 + 0.07, col.map(v => v * 0.5)); } }
      else if (k === 'anem') { reefBlob(b, [0, 0, 0], 0.22, col.map(v => v * 0.7), 0.05, 5, true); for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rnd() * 0.2, x = Math.cos(a) * r, z = Math.sin(a) * r; reefTube(b, [x, 0.12, z], [x * 2.4 + (rnd() - 0.5) * 0.1, 0.45 + rnd() * 0.2, z * 2.4], 0.025, 0.012, col, 4); } }
      else if (k === 'grass') { for (let i = 0; i < 22; i++) { const x = (rnd() - 0.5) * 1.4, z = (rnd() - 0.5) * 1.4, h = 0.5 + rnd() * 0.9; OB.box(b, x - 0.025, 0, z - 0.005, x + 0.025, h, z + 0.005, col.map(v => v * (0.8 + rnd() * 0.4))); } }
      else if (k === 'star') { const ctr = b.vert([0, 0.05, 0], [0, 1, 0], col, [0, 0]), P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 0.07 : 0.2; P.push(b.vert([Math.cos(a) * r, 0.02, Math.sin(a) * r], [0, 1, 0], col, [0, 0])); } for (let i = 0; i < 10; i++) b.tri(ctr, P[i + 1], P[i]); }
      else if (k === 'rock') { reefBlob(b, [0, -0.1, 0], 0.9, col, 0.18, 6); for (let i = 0; i < 5; i++) { const a = rnd() * TAU; reefBlob(b, [Math.cos(a) * 0.5, 0.45, Math.sin(a) * 0.5], 0.18, [0.6 + rnd() * 0.3, 0.35 + rnd() * 0.3, 0.5 + rnd() * 0.3], 0.1, 4, true); } }
    }, k === 'fan' ? 22 : k === 'anem' ? 40 : k === 'grass' ? 24 : 0, k === 'table' ? [[-1.2, 0, -1.2], [1.2, 0.7, 1.2]] : k === 'fan' ? [[-1.3, 0, -0.1], [1.3, 1.4, 0.1]] : null));
    // scatter on the shelf: patches by noise, bright branching coral in the shallows, fans and sponges deeper
    const P = W.world.places, out = [];
    for (const S of REEF_SITES) { const I = ISLANDS.find(i => i.name === S.isle); if (!I) continue; let seed = 99 + S.n; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let placed = 0, cx = 0, cz = 0;
      for (let k = 0; k < S.n * 14 && placed < S.n; k++) { const a = rnd() * TAU, rr = 0.85 + rnd() * 1.25, x = I.x + Math.cos(a) * I.rx * rr, z = I.z + Math.sin(a) * I.rz * rr, h = terrainH(x, z), dep = sea - h;
        if (dep < 2.2 || dep > 12) continue; const patch = Math.sin(x * 0.09 + 1.3) * Math.cos(z * 0.08 - 0.4) + 0.6 * Math.sin(x * 0.23 - z * 0.19); if (patch < -0.35 && rnd() < 0.85) continue;
        const r = rnd(), t = dep < 5 ? (r < 0.3 ? 'stag' : r < 0.5 ? 'brain' : r < 0.62 ? 'anem' : r < 0.74 ? 'table' : r < 0.86 ? 'grass' : r < 0.93 ? 'star' : 'rock')
          : (r < 0.24 ? 'fan' : r < 0.42 ? 'tube' : r < 0.56 ? 'brain' : r < 0.68 ? 'table' : r < 0.8 ? 'grass' : r < 0.88 ? 'anem' : r < 0.94 ? 'rock' : 'stag');
        const v = ids[t][Math.floor(rnd() * ids[t].length)], sc = t === 'fan' ? 0.55 + rnd() * 0.5 : (t === 'rock' ? 0.8 + rnd() * 1.4 : t === 'table' ? 0.7 + rnd() * 1.0 : t === 'star' ? 0.8 + rnd() * 0.5 : 0.6 + rnd() * 0.9) * (dep > 7 ? 1.25 : 1);
        P.push([v, x, h - 0.05, z, rnd() * 360, sc, null, null, null]); placed++; cx += x; cz += z; }
      if (placed) { cx /= placed; cz /= placed; out.push({ name: S.name, x: cx, z: cz, isle: I, r: Math.max(I.rx, I.rz) * 2.2, schools: S.schools, turtles: S.turtles }); W.points.push({ type: 'reef', x: cx, z: cz, name: S.name }); } }
    W.reefSites = out; reefHooks(); }
  // fish and turtles
  initLife() { const W = this.g.W, R = W.R, sea = W.seaY; this.sea = sea;
    this.fishMesh = FISH_COLS.map((c, i) => reefMesh(R, 'reef_fish' + i, b => { reefBlob(b, [0, 0, 0], 0.09, c[0], 0.02, 5); for (let k = 0; k < 3; k++) OB.box(b, -0.093, -0.03 + k * 0.03 - 0.004, -0.04 + k * 0.035, 0.093, -0.03 + k * 0.03 + 0.004, -0.04 + k * 0.035 + 0.01, c[1]);
      const t0 = b.vert([0, 0, -0.07], [1, 0, 0], c[0], [0, 0]), t1 = b.vert([0, 0.07, -0.17], [1, 0, 0], c[1], [0, 0]), t2 = b.vert([0, -0.07, -0.17], [1, 0, 0], c[1], [0, 0]); b.tri(t0, t1, t2); b.tri(t0, t2, t1); }));
    this.turtleBody = reefMesh(R, 'reef_turtle', b => { reefBlob(b, [0, 0, 0], 0.55, [0.42, 0.36, 0.2], 0.05, 6, true); reefBlob(b, [0, -0.04, 0], 0.5, [0.75, 0.7, 0.5], 0.0, 5, true); reefBlob(b, [0, 0.05, 0.62], 0.14, [0.5, 0.55, 0.35], 0, 4); });
    this.turtleFin = reefMesh(R, 'reef_tfin', b => OB.box(b, 0, -0.03, -0.12, 0.55, 0.03, 0.12, [0.5, 0.55, 0.35]));
    this.schools = []; this.turtles = [];
    for (const S of W.reefSites || []) { for (let i = 0; i < S.schools; i++) { const n = 14 + Math.floor(_hh(i, S.x) * 16), fish = []; for (let k = 0; k < n; k++) fish.push({ o: [(_hh(k, 1 + i) - 0.5) * 3, (_hh(k, 3 + i) - 0.5) * 1.4, (_hh(k, 5 + i) - 0.5) * 3], ph: _hh(k, 7) * 9, pos: null, yaw: 0, pitch: 0 });
        this.schools.push({ site: S, a: _hh(i, 11) * TAU, rad: S.isle.rx * (1.05 + _hh(i, 13) * 0.6), sp: 0.03 + _hh(i, 17) * 0.03, dir: i % 2 ? 1 : -1, mesh: this.fishMesh[i % this.fishMesh.length], fish, scare: [0, 0], c: [0, 0, 0] }); }
      for (let i = 0; i < S.turtles; i++) this.turtles.push({ site: S, a: _hh(i, 21) * TAU, rad: S.isle.rx * (1.1 + _hh(i, 23) * 0.5), sp: 0.012 + _hh(i, 25) * 0.01, y: 0, t: _hh(i, 27) * 9 }); } }
  depthAt(x, z) { return Math.max(1.4, this.sea - terrainH(x, z)); }
  update(dt) { const g = this.g; if (!g.W.reefSites) return; if (!this.schools) this.initLife();
    const p = g.player, P = p.vehicle ? p.vehicle.pos : p.pos, under = P[1] < this.sea - 0.4;
    for (const S of g.W.reefSites) { const d = Math.hypot(P[0] - S.x, P[2] - S.z); if (d < S.r && !this.found.has(S.name) && (under || (p.vehicle && (p.vehicle.spec.boat || p.vehicle.spec.sub)))) { this.found.add(S.name); try { localStorage.setItem('ps-reef', JSON.stringify([...this.found])); } catch (e) { } g.ui.toast(`🐠 Discovered ${S.name}!`, 3.5); g.audio.play('levelup'); if (g.systems) g.systems.earn(150, 'discovered ' + S.name); } }
    const eye = g.cam.eye; this.near = (g.W.reefSites || []).some(S => Math.hypot(eye[0] - S.x, eye[2] - S.z) < S.r + 120); if (!this.near) return;
    for (const s of this.schools) { s.a += s.sp * s.dir * dt; const S = s.site, bx = S.isle.x + Math.cos(s.a) * s.rad, bz = S.isle.z + Math.sin(s.a) * s.rad * (S.isle.rz / S.isle.rx);
      const dep = this.depthAt(bx, bz), by = this.sea - dep * (0.45 + 0.2 * Math.sin(s.a * 3)); const dx = bx + s.scare[0] - P[0], dz = bz + s.scare[1] - P[2], dd = Math.hypot(dx, dz);
      if (dd < 7 && Math.abs(by - P[1]) < 5) { s.scare[0] += dx / (dd || 1) * dt * 9; s.scare[1] += dz / (dd || 1) * dt * 9; } else { s.scare[0] *= 1 - dt * 0.4; s.scare[1] *= 1 - dt * 0.4; }
      const c = [bx + s.scare[0], by, bz + s.scare[1]], vx = c[0] - s.c[0], vz = c[2] - s.c[2]; s.c = c; const hd = Math.atan2(vx, vz);
      for (const f of s.fish) { const w = g.time * 0.7 + f.ph, tgt = [c[0] + f.o[0] + Math.sin(w) * 0.6, c[1] + f.o[1] + Math.sin(w * 1.3) * 0.2, c[2] + f.o[2] + Math.cos(w * 0.9) * 0.6];
        if (!f.pos) f.pos = tgt.slice(); const mx = tgt[0] - f.pos[0], my = tgt[1] - f.pos[1], mz = tgt[2] - f.pos[2], k = 1 - Math.exp(-3 * dt); f.pos[0] += mx * k; f.pos[1] += my * k; f.pos[2] += mz * k;
        if (f.pos[1] > this.sea - 0.3) f.pos[1] = this.sea - 0.3; const sp = Math.hypot(mx, mz); f.yaw = sp > 0.05 ? angleLerp(f.yaw, Math.atan2(mx, mz), 1 - Math.exp(-6 * dt)) : angleLerp(f.yaw, hd, 1 - Math.exp(-2 * dt)); f.pitch = clamp(-my * 0.8, -0.5, 0.5); } }
    for (const t of this.turtles) { t.t += dt; t.a += t.sp * dt; const S = t.site; t.x = S.isle.x + Math.cos(t.a) * t.rad; t.z = S.isle.z + Math.sin(t.a) * t.rad * (S.isle.rz / S.isle.rx); t.yaw = Math.atan2(-Math.sin(t.a), Math.cos(t.a) * (S.isle.rz / S.isle.rx)) ; t.y = this.sea - this.depthAt(t.x, t.z) * 0.55 + Math.sin(t.t * 0.4) * 0.4; } }
  draw(R) { if (!this.near || !this.schools) return; const eye = this.g.cam.eye, tmp = [0, 0, 0];
    for (const s of this.schools) { if (Math.hypot(s.c[0] - eye[0], s.c[2] - eye[2]) > 90) continue; for (const f of s.fish) { if (!f.pos) continue; const M = M4.trs(f.pos, f.yaw + Math.sin(this.g.time * 14 + f.ph) * 0.18, 1.7); M4.mul(M, M4.rotXYZ(f.pitch, 0, 0), M); R.push(s.mesh, M, null, null, 1); } }
    for (const t of this.turtles) { if (t.x == null || Math.hypot(t.x - eye[0], t.z - eye[2]) > 110) continue; const B = M4.trs([t.x, t.y, t.z], t.yaw, 1.3); R.push(this.turtleBody, B, null, null, 1); const fl = Math.sin(t.t * 1.6) * 0.55;
      for (const [sx, sz, ph] of [[0.35, 0.3, 0], [-0.35, 0.3, Math.PI], [0.3, -0.35, 0.5], [-0.3, -0.35, Math.PI + 0.5]]) { const M = M4.mul(B, M4.trs([sx, 0, sz], sx > 0 ? -0.4 : Math.PI + 0.4, sz > 0 ? 1 : 0.6)); M4.mul(M, M4.rotXYZ(0, 0, (sx > 0 ? 1 : -1) * Math.sin(t.t * 1.6 + ph) * 0.55), M); R.push(this.turtleFin, M, null, null, 1); } } }
}
// hooks: build during world construction, update and draw with the other features
function reefHooks() { if (reefHooks.done || typeof Features === 'undefined') return; reefHooks.done = true;
  const fu = Features.prototype.update; Features.prototype.update = function (dt, ...a) { const r = fu.call(this, dt, ...a); try { (this.g.reef || (this.g.reef = new Reef(this.g))).update(dt); } catch (e) { const k = 'reef: ' + e.message; if (this.g.errs && !this.g.errs.has(k)) { this.g.errs.set(k, 1); console.warn(k, e.stack); } } return r; };
  const fd = Features.prototype.draw; Features.prototype.draw = function (R, ...a) { const r = fd.call(this, R, ...a); if (this.g.reef) try { this.g.reef.draw(R); } catch (e) { } return r; }; }
