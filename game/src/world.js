// ============================================================================ world.js
// Port Mango: loads the AssetForge export, builds the ground / roads / water, places every static asset, and keeps
// the collision world (yaw-aligned boxes in a spatial hash), swing anchors and interaction points.
'use strict';

const CELL = 100;      // render chunk size (m)
const HCELL = 16;      // collision hash cell (m)

// terrain height (mirrors ps_world.height): flat city, mansion hill, beach into the sea, docks quay, swamp basin, island edge
function terrainH(x, z) {
  const e0 = Math.max(Math.abs(x) - 540, -z - 540, z - 540);
  if (e0 > 0) { let h = Math.max(-60, cityH(x, z)); const o = outerH(x, z); return o > h ? o : h; }      // the wilds, the islands and the seabed (wild.js)
  return cityH(x, z);
}
function cityH(x, z) {
  let h = 0;
  const d = Math.hypot((x + 430) / 110, (z + 60) / 150);
  h += 7 * Math.pow(Math.max(0, 1 - d * d), 1.5);
  const bz = sstep(240, 205, z);
  if (x > 300) { const t = Math.min(1, (x - 300) / 105); h -= 1.8 * t * t * bz; }
  if (x > 405) h -= (x - 405) * 0.08 * bz;
  if (x > 60) { if (z > 482) h -= Math.min(6, (z - 482) * 3); if (x > 482 && z > 230) h -= Math.min(6, (x - 482) * 3) * (1 - bz); }
  if (z > 230 && x < -80) { const wz = 9 * Math.sin(x * 0.043 + 1.7) + 5 * Math.sin(x * 0.11 + 0.4) + 3 * Math.sin(x * 0.31), wx = 8 * Math.sin(z * 0.05 + 0.6) + 4 * Math.sin(z * 0.13 + 2);          /* a ragged shore, not a rectangle */
    const t = clamp((z - 250 + wz) / 40, 0, 1) * clamp((-100 - x + wx) / 25, 0, 1) * clamp((530 - z) / 25, 0, 1) * clamp((x + 530) / 25, 0, 1);
    h -= 1.2 * t; h += 0.5 * Math.sin(x * 0.05) * Math.cos(z * 0.07) * t; }
  const e = Math.max(Math.abs(x) - 540, -z - 540, z - 540); if (e > 0) h = cityEdgeH(x, z, h, e);          // the natural coast (bay.js)
  return h;
}
function districtAt(x, z) {
  if (Math.abs(x) > 560 || Math.abs(z) > 560) { const r = regionAt(x, z); return r === 'sea' && Math.abs(x) < 700 && Math.abs(z) < 700 && terrainH(x, z) > -1.9 ? 'coast' : r; }
  if (x > 300 && -450 < z && z < 200) return 'beach';
  if (x > 100 && z > 220) return 'docks';
  if (x < -100 && z > 250) return 'mangroves';
  if (x < -220 && -300 < z && z < 220) return 'estates';
  if (z < -120 && -220 < x && x < 220) return 'neon';
  if (-220 < x && x < 220 && -120 < z && z < 220) return 'midtown';
  return 'outskirts';
}
const inPark = (x, z) => x > -58 && x < 118 && z > 2 && z < 178;
// terrain texture weights per vertex: [grass, sand, pavement, mud]
function splatAt(x, z, y) {
  if (Math.abs(x) > 560 || Math.abs(z) > 560) return Math.abs(x) < 720 && Math.abs(z) < 720 && regionAt(x, z) === 'sea' ? splatCoast(x, z, y) : splatOuter(x, z, y);
  const n = Math.sin(x * 0.071 + 1.3) * Math.cos(z * 0.063 - 0.7) + 0.5 * Math.sin(x * 0.19 - z * 0.23 + 2.1);
  const edge = Math.max(Math.abs(x) - 540, -z - 540, z - 540);
  const d = districtAt(x, z);
  if (y < -0.6) return d === 'mangroves' ? [0.12, 0.18, 0, 0.7] : [0, 1, 0, 0];          // seabed + shallows (the swamp's floor is mud)
  let w;
  if (inPark(x, z)) w = n > 1.15 ? [0.75, 0, 0, 0.25] : [1, 0, 0, 0];
  else if (x > 299 && z > -470 && z < 215) w = [0, 1, 0, 0];                // the beach
  else if (d === 'mangroves') { const m = clamp(0.62 + n * 0.3, 0, 1); w = [1 - m, 0, 0, m]; }
  else if (d === 'docks' || (x > 240 && x < 300)) w = [0, 0, 1, 0];
  else if (d === 'estates') w = n > 1.0 ? [0.7, 0, 0, 0.3] : [1, 0, 0, 0];
  else if (d === 'neon' || d === 'midtown') w = [0, 0, 1, 0];
  else w = n > 0.8 ? [0.6, 0.1, 0, 0.3] : [0.92, 0.08, 0, 0];
  if (edge > -14) { const k = sstep(-14, -2, edge) * (cityFringeW(x, z) < 1 ? 1 : 1 - sstep(-0.5, 0.15, y)); w = [w[0] * (1 - k), w[1] * (1 - k) + k, w[2] * (1 - k), w[3] * (1 - k)]; }   // sand where the shore is (bay.js moved most of it outward)
  if (edge > -80) { const r = roadAt(x, z)[0]; if (r < 7) { const k = 1 - sstep(4.5, 7, r); w = w.map((v, i) => v * (1 - k) + [0.05, 0.2, 0, 0.75][i] * k); } }   // the coast road's dirt
  return w;
}
const DISTRICT_NAMES = { coast: 'Port Mango Coast', beach: 'Sunburn Beach', docks: 'The Docks', mangroves: 'The Mangroves', estates: 'Cul-de-Sac Estates', neon: 'Neon Mile', midtown: 'Midtown', outskirts: 'Outskirts', ...REGION_NAMES };

class Collider { // yaw-aligned box
  constructor(cx, cy, cz, hx, hy, hz, yaw, kind, owner) {
    this.cx = cx; this.cy = cy; this.cz = cz; this.hx = hx; this.hy = hy; this.hz = hz; this.c = Math.cos(yaw); this.s = Math.sin(yaw);
    this.kind = kind; this.owner = owner; this.top = cy + hy; this.bottom = cy - hy; this.active = true;
    const ex = Math.abs(hx * this.c) + Math.abs(hz * this.s), ez = Math.abs(hx * this.s) + Math.abs(hz * this.c);
    this.ax0 = cx - ex; this.ax1 = cx + ex; this.az0 = cz - ez; this.az1 = cz + ez;
  }
  // world -> local (yaw about y). local x = c*dx - s*dz ... (matches M4.trs: world = R(yaw) * local)
  toLocal(x, z) { const dx = x - this.cx, dz = z - this.cz; return [this.c * dx - this.s * dz, this.s * dx + this.c * dz]; }
  toWorldDir(lx, lz) { return [this.c * lx + this.s * lz, -this.s * lx + this.c * lz]; }
  move(cx, cy, cz, yaw) { this.cx = cx; this.cy = cy; this.cz = cz; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.top = cy + this.hy; this.bottom = cy - this.hy;
    const ex = Math.abs(this.hx * this.c) + Math.abs(this.hz * this.s), ez = Math.abs(this.hx * this.s) + Math.abs(this.hz * this.c);
    this.ax0 = cx - ex; this.ax1 = cx + ex; this.az0 = cz - ez; this.az1 = cz + ez; }
}

class World {
  constructor(R, data) {
    this.R = R; this.data = data; this.world = data.world; this.meshes = {}; this.assets = data.models;
    this.statics = []; this.cells = new Map(); this.colliders = []; this.hash = new Map(); this.anchors = []; this.points = this.world.points;
    this.pickups = []; this.vehicles = []; this.dynamics = []; this.time = 0; this.seaY = this.world.sea_y ?? -1.9;
    // meshes for every asset
    this._models = data.models;
    for (const id in data.models) { const m = data.models[id]; if (!m) continue; if (/^bld_tower_/.test(id)) for (const g of m.groups) if (g.mat === 'windows') g.flags = (g.flags || 0) | 256;   // towers: procedural curtain-wall windows
      if (/^bld_(apt|shops)_/.test(id)) for (const g of m.groups) if (g.mat === 'facade') g.flags = (g.flags || 0) | 512;   // apartments and shops: punched windows on the upper floors
      this.meshes[id] = R.addMesh(id, m, { icap: 64, wind: m.wind || 0 }); if (m.noshadow) this.meshes[id].noShadow = true; }
    this.rigTypes = {}; for (const id in data.rigs) this.rigTypes[id] = new RigType(R, id, data.rigs[id]);
    this.waterTris = []; this.waterZones = [];
    if (typeof genOutdoors === 'function') genOutdoors(this);          // the wilds and the islands add their own assets and placements (outdoors.js)
    if (typeof buildRamps === 'function') buildRamps(this);          // roads up onto the highway bridges (ramps.js)
    if (typeof shapeCity === 'function') shapeCity(this);            // fewer squares: a real park, promenades, looser street trees (cityshape.js)
    if (typeof Reef === 'function') Reef.build(this);                // coral round Ruins Isle and Coconut Cay (reef.js)
    this.buildRoads(); this.buildGround(); this.buildStreetscape(); this.place(); if (typeof openCabins === 'function') openCabins(this); if (typeof oceanWorld === 'function') { oceanWorld(this); oceanHooks(); } this.buildWater(); if (this.afterPlace) this.afterPlace();
    if (typeof openRampJoins === 'function') openRampJoins(this);
  }
  // ---------------------------------------------------------------- ground: one splat-textured terrain mesh
  buildGround() {
    // the terrain in 6 x 6 chunks so the ones behind the camera are skipped (one big mesh was 139k triangles every frame)
    this.groundChunks = []; const N = 6, S = 1440 / N, cells = 264 / N, E = 720;          // out to 720 m: the city's new coast and its shelf
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = -E + i * S, z0 = -E + j * S;
      const b = new MeshBuilder(); b.group('terrain', { flags: 4, rough: 0.92 }); b.gridSplat(x0, z0, x0 + S, z0 + S, cells, cells, terrainH, splatAt);
      const m = b.build(this.R, '_ground' + i + '_' + j, { icap: 1 }); m.noShadow = true; let hmin = 1e9, hmax = -1e9;
      for (let q = 0; q <= 8; q++) for (let r = 0; r <= 8; r++) { const h = terrainH(x0 + S * q / 8, z0 + S * r / 8); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
      this.groundChunks.push({ mesh: m, x: x0 + S / 2, y: (hmin + hmax) / 2, z: z0 + S / 2, r: Math.hypot(S / 2, S / 2, (hmax - hmin) / 2) }); }
    // the wilds and the islands: coarser cells, only where there is land
    // islands get their whole shelf (out to 1.9 radii) so there's no square of shallow water round them; nothing overlaps the city's square
    const clipSq = (r) => { const [x0, x1, z0, z1] = r; if (x1 <= -E || x0 >= E || z1 <= -E || z0 >= E) return r; const o = [[E - x0, 0], [x1 + E, 1], [E - z0, 2], [z1 + E, 3]].sort((a, b) => a[0] - b[0])[0];
      const q = [...r]; if (o[1] === 0) q[0] = E; else if (o[1] === 1) q[1] = -E; else if (o[1] === 2) q[2] = E; else q[3] = -E; return q[1] - q[0] > 8 && q[3] - q[2] > 8 ? q : null; };
    const outer = [[-1780, -E, -720, 720, 5, 6], [-820, 260, E, 1390, 6, 4], ...ISLANDS.map(I => { const R = I.rx > 150 ? 1.4 : 1.9; return clipSq([I.x - I.rx * R, I.x + I.rx * R, I.z - I.rz * R, I.z + I.rz * R, Math.max(1, Math.ceil(I.rx * R / 150)), Math.max(1, Math.ceil(I.rz * R / 150)), I.cell || 6]); })].filter(Boolean);
    let n = 0; for (const [x0, x1, z0, z1, nx, nz, cs0] of outer) { const cs = cs0 || 6; const sx = (x1 - x0) / nx, sz = (z1 - z0) / nz;
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = x0 + i * sx, c = z0 + j * sz; let hmin = 1e9, hmax = -1e9;
        for (let q = 0; q <= 10; q++) for (let r = 0; r <= 10; r++) { const h = terrainH(a + sx * q / 10, c + sz * r / 10); hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
        if (hmax < this.seaY - 1.5) continue;                                                     // all under water
        const cx = Math.max(8, Math.round(sx / cs)), cz = Math.max(8, Math.round(sz / cs));
        const b = new MeshBuilder(); b.group('terrain', { flags: 4, rough: 0.92 }); b.gridSplat(a, c, a + sx, c + sz, cx, cz, terrainH, splatAt);
        const m = b.build(this.R, '_groundO' + (n++), { icap: 1 }); m.noShadow = true;
        this.groundChunks.push({ mesh: m, x: a + sx / 2, y: (hmin + hmax) / 2, z: c + sz / 2, r: Math.hypot(sx / 2, sz / 2, (hmax - hmin) / 2) }); (this.groundRects || (this.groundRects = [])).push([a, a + sx, c, c + sz]); } }
    this.groundMesh = this.groundChunks[0].mesh;
  }
  // Cul-de-Sac Estates was laid out with a few houses (and their pools, fences, palms and parked cars) right on its
  // east-west streets, and the mansions' pools on the street in front of them. Those streets used to be buried under
  // the hill, so it didn't show; now that the streets follow the ground, nothing may stand on them.
  clearEstateStreets() { const W = this.world, half = W.road / 2, est = (x, z) => x < -235 && z > -250 && z < 230; if (!W.places || !W.roads) return;
    const onRoad = (x, z, m) => W.roads.some(r => r[0] === 'ns' ? Math.abs(x - r[1]) < half + m && z > r[2] - half && z < r[3] + half : Math.abs(z - r[1]) < half + m && x > r[2] - half && x < r[3] + half);
    const gone = [], drop = /^(house|mansion|pool|fence|palm|bush|grass_clump|car_|trashbag|parkbench)/;
    W.places = W.places.filter(r => { const [aid, x, , z] = r; if (!est(x, z) || !drop.test(aid)) return true; const m = /^house|^mansion/.test(aid) ? 6 : /^pool|^fence/.test(aid) ? 2.5 : 1; if (!onRoad(x, z, m)) return true; if (/^house/.test(aid)) gone.push([x, z]); return false; });
    // the robbable spot and the yard bits that went with each house that was moved off the street
    W.places = W.places.filter(r => { const [aid, x, , z] = r; return !(est(x, z) && /^(pool|fence|palm|grass_clump|car_)/.test(aid) && gone.some(([hx, hz]) => Math.abs(x - hx) < 16 && Math.abs(z - hz) < 17)); });
    if (W.points) W.points = W.points.filter(pt => { const x = pt.x ?? pt[1], z = pt.z ?? pt[3]; return !(Number.isFinite(x) && Number.isFinite(z) && gone.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 8)); });
    this.points = W.points; this.estateCleared = gone.length; }
  // ---------------------------------------------------------------- roads: asphalt segments between junctions + junction squares
  buildRoads() {
    const W = this.world, R = W.road, seg = this.meshes.road_seg, jn = this.meshes.junction;
    this.roadInst = [];
    const junctions = new Map();
    const ns = W.roads.filter(r => r[0] === 'ns'), ew = W.roads.filter(r => r[0] === 'ew');
    for (const a of ns) for (const b of ew) if (a[1] >= b[2] - 0.1 && a[1] <= b[3] + 0.1 && b[1] >= a[2] - 0.1 && b[1] <= a[3] + 0.1) junctions.set(a[1] + ',' + b[1], [a[1], b[1]]);
    const isJ = (x, z) => junctions.has(x + ',' + z);
    const segs = [];
    for (const rd of W.roads) {
      if (rd[0] === 'ns') { const x = rd[1]; const cuts = [rd[2], ...ew.filter(b => x >= b[2] - 0.1 && x <= b[3] + 0.1 && b[1] > rd[2] && b[1] < rd[3]).map(b => b[1]).sort((p, q) => p - q), rd[3]];
        for (let i = 0; i < cuts.length - 1; i++) { let z0 = cuts[i], z1 = cuts[i + 1]; const j0 = isJ(x, z0), j1 = isJ(x, z1); if (j0) z0 += R / 2; if (j1) z1 -= R / 2; segs.push({ x0: x, z0, x1: x, z1, ns: true, j0, j1 }); } }
      else { const z = rd[1]; const cuts = [rd[2], ...ns.filter(a => z >= a[2] - 0.1 && z <= a[3] + 0.1 && a[1] > rd[2] && a[1] < rd[3]).map(a => a[1]).sort((p, q) => p - q), rd[3]];
        for (let i = 0; i < cuts.length - 1; i++) { let x0 = cuts[i], x1 = cuts[i + 1]; const j0 = isJ(x0, z), j1 = isJ(x1, z); if (j0) x0 += R / 2; if (j1) x1 -= R / 2; segs.push({ x0, z0: z, x1, z1: z, ns: false, j0, j1 }); } }
    }
    // Streets lie on the ground. Where it's flat, one stretched road piece per block (as before). Where it isn't (the hill in
    // Cul-de-Sac Estates, the Mangroves, the slopes down to the shore), the street is built to follow the ground, so it is
    // never buried under the grass or left floating over a dip.
    const flatH = (pts, y) => pts.every(([x, z]) => Math.abs(terrainH(x, z) + 0.03 - y) < 0.05), bentM = (b, id, cx, cz, r) => { const m = b.build(this.R, id, { icap: 1 }); m.noShadow = true; return { mesh: m, M: M4.translate(cx, 0, cz), x: cx, y: terrainH(cx, cz), z: cz, r }; };
    const nrm = (x, z) => { const e = 0.8, dx = terrainH(x + e, z) - terrainH(x - e, z), dz = terrainH(x, z + e) - terrainH(x, z - e), l = Math.hypot(dx, 2 * e, dz); return [-dx / l, 2 * e / l, -dz / l]; };
    const G0 = seg.groups[0] || {}, J0 = jn.groups[0] || {}, mat = G => ({ tex: G.tex, ntex: G.ntex, otex: G.otex, rough: G.rough ?? 1, flags: G.flags || 0 }); let nBent = 0;
    for (const s of segs) { const L = Math.hypot(s.x1 - s.x0, s.z1 - s.z0); if (L < 0.5) continue; const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2;
      const yaw = s.ns ? 0 : Math.PI / 2; const y = terrainH(cx, cz) + 0.03, dx = (s.x1 - s.x0) / L, dz = (s.z1 - s.z0) / L, ax = -dz, az = dx, probe = [];
      for (let t = 0; t <= L + 0.01; t += 2) for (const o of [-R / 2, 0, R / 2]) probe.push([s.x0 + dx * t + ax * o, s.z0 + dz * t + az * o]);
      if (flatH(probe, y)) { this.roadInst.push({ mesh: seg, M: M4.trs([cx, y, cz], yaw, [1, 1, L / 52]), x: cx, y, z: cz, r: L / 2 + R }); continue; }
      const b = new MeshBuilder(); b.group('road', mat(G0)); const n = Math.max(1, Math.ceil(L / 2.5)), K = 4; let prev = null;
      for (let i = 0; i <= n; i++) { const t = L * i / n, row = [];
        for (let k = 0; k <= K; k++) { const o = -R / 2 + R * k / K, x = s.x0 + dx * t + ax * o, z = s.z0 + dz * t + az * o; row.push(b.vert([x - cx, terrainH(x, z) + 0.03, z - cz], nrm(x, z), [1, 1, 1], [k / K, (t - L / 2) / R])); }
        if (prev) for (let k = 0; k < K; k++) b.quad(prev[k], prev[k + 1], row[k + 1], row[k]); prev = row; }
      this.roadInst.push(bentM(b, 'road_bent_' + nBent++, cx, cz, L / 2 + R)); }
    for (const [x, z] of junctions.values()) { const y = terrainH(x, z) + 0.03, K = 4, probe = []; for (let i = 0; i <= K; i++) for (let k = 0; k <= K; k++) probe.push([x - R / 2 + R * i / K, z - R / 2 + R * k / K]);
      if (flatH(probe, y)) { this.roadInst.push({ mesh: jn, M: M4.trs([x, y, z], 0, 1), x, y: terrainH(x, z), z, r: R }); continue; }
      const b = new MeshBuilder(); b.group('junction', mat(J0)); const rows = [];
      for (let i = 0; i <= K; i++) { const row = []; for (let k = 0; k <= K; k++) { const ox = -R / 2 + R * i / K, oz = -R / 2 + R * k / K; row.push(b.vert([ox, terrainH(x + ox, z + oz) + 0.03, oz], nrm(x + ox, z + oz), [1, 1, 1], [ox / 4, oz / 4])); } rows.push(row); }
      for (let i = 0; i < K; i++) for (let k = 0; k < K; k++) b.quad(rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]);
      this.roadInst.push(bentM(b, 'junction_bent_' + nBent++, x, z, R)); }
    this.bentRoads = nBent;
    // road graph for traffic: nodes at junctions, edges along segments
    this.roadSegs = segs.filter(s => Math.hypot(s.x1 - s.x0, s.z1 - s.z0) > 0.5).map(s => [s.x0, s.z0, s.x1, s.z1]);
    this.segs = segs; this.junctions = [...junctions.values()];
  }
  // ---------------------------------------------------------------- streetscape: raised sidewalks with curbs, crosswalks, stop lines
  buildStreetscape() {
    const W = this.world, R = W.road, S = W.sw, H = 0.15, named = this.data.named || {};
    const b = new MeshBuilder();
    const top = b.group('sidewalk', Object.assign({ rough: 0.92 }, named.sidewalk || {})).cur;
    const side = new MeshBuilder(); side.group('curb', Object.assign({ rough: 0.85 }, named.curb || {}));
    const paint = new MeshBuilder(); paint.group('paint', Object.assign({ rough: 0.6 }, named.paint || {}));
    const white = [1, 1, 1];
    // a raised slab x0..x1 / z0..z1 following the terrain, cut into pieces <= 12 m
    const slab = (x0, z0, x1, z1) => {
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05) return;
      const along = (x1 - x0) > (z1 - z0); const L = along ? x1 - x0 : z1 - z0; const n = Math.max(1, Math.ceil(L / 12));
      for (let i = 0; i < n; i++) {
        const a0 = i / n, a1 = (i + 1) / n;
        const px0 = along ? x0 + (x1 - x0) * a0 : x0, px1 = along ? x0 + (x1 - x0) * a1 : x1, pz0 = along ? z0 : z0 + (z1 - z0) * a0, pz1 = along ? z1 : z0 + (z1 - z0) * a1;
        const h00 = terrainH(px0, pz0) + H, h10 = terrainH(px1, pz0) + H, h11 = terrainH(px1, pz1) + H, h01 = terrainH(px0, pz1) + H;
        const v = (x, y, z) => b.vert([x, y, z], [0, 1, 0], white, [x / 4, z / 4]);
        const i0 = v(px0, h00, pz0), i1 = v(px1, h10, pz0), i2 = v(px1, h11, pz1), i3 = v(px0, h01, pz1); b.quad(i0, i3, i2, i1);
        const face = (ax, az, bx, bz, ha, hb, nx, nz) => { const ga = ha - H - 0.05, gb = hb - H - 0.05; const u0 = (ax + az) / 2, u1 = (bx + bz) / 2;
          const j0 = side.vert([ax, ga, az], [nx, 0, nz], white, [u0, 0]), j1 = side.vert([bx, gb, bz], [nx, 0, nz], white, [u1, 0]), j2 = side.vert([bx, hb, bz], [nx, 0, nz], white, [u1, 0.1]), j3 = side.vert([ax, ha, az], [nx, 0, nz], white, [u0, 0.1]); side.quad(j0, j1, j2, j3); };
        face(px0, pz1, px1, pz1, h01, h11, 0, 1); face(px1, pz0, px0, pz0, h10, h00, 0, -1); face(px1, pz1, px1, pz0, h11, h10, 1, 0); face(px0, pz0, px0, pz1, h00, h01, -1, 0);
        const cx = (px0 + px1) / 2, cz = (pz0 + pz1) / 2, ty = Math.max(h00, h10, h11, h01);
        this.addColliderWorld(cx, ty - 0.3, cz, (px1 - px0) / 2, 0.3, (pz1 - pz0) / 2, 0, 'curb', null);
      }
    };
    const core = (x, z) => x >= -245 && x <= 295 && z >= -485 && z <= 305;
    for (const s of this.segs) {
      if (s.ns) { const x = s.x0; const z0 = s.z0, z1 = s.z1; if (z1 - z0 < 0.5) continue;
        slab(x - R / 2 - S, z0, x - R / 2, z1); slab(x + R / 2, z0, x + R / 2 + S, z1); }
      else { const z = s.z0; const x0 = s.x0 + (s.j0 ? S : 0), x1 = s.x1 - (s.j1 ? S : 0); if (x1 - x0 < 0.5) continue;
        slab(x0, z - R / 2 - S, x1, z - R / 2); slab(x0, z + R / 2, x1, z + R / 2 + S); }
    }
    // junction sides with no road leaving that way: close the sidewalk across; crosswalks over every arm in the city core
    const arm = (x, z, dx, dz) => this.segs.some(s => (s.ns ? dz !== 0 && Math.abs(s.x0 - x) < 0.1 && (dz < 0 ? Math.abs(s.z1 - (z - R / 2)) < 0.2 : Math.abs(s.z0 - (z + R / 2)) < 0.2)
                                                       : dx !== 0 && Math.abs(s.z0 - z) < 0.1 && (dx < 0 ? Math.abs(s.x1 - (x - R / 2)) < 0.2 : Math.abs(s.x0 - (x + R / 2)) < 0.2)));
    const stripe = (x0, z0, x1, z1) => { const y = terrainH((x0 + x1) / 2, (z0 + z1) / 2) + 0.05; paint.quadXZ([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], white, [[x0 / 4, z0 / 4], [x0 / 4, z1 / 4], [x1 / 4, z1 / 4], [x1 / 4, z0 / 4]]); };
    for (const [x, z] of this.junctions) {
      const arms = { n: arm(x, z, 0, -1), s: arm(x, z, 0, 1), e: arm(x, z, 1, 0), w: arm(x, z, -1, 0) };
      if (!arms.n) { slab(x - R / 2 - S, z - R / 2 - S, x + R / 2 + S, z - R / 2); }
      if (!arms.s) { slab(x - R / 2 - S, z + R / 2, x + R / 2 + S, z + R / 2 + S); }
      if (!arms.e) { slab(x + R / 2, z - R / 2, x + R / 2 + S, z + R / 2); }
      if (!arms.w) { slab(x - R / 2 - S, z - R / 2, x - R / 2, z + R / 2); }
      if (!core(x, z)) continue;
      const cw = 3.2, gap = 0.55;
      if (arms.n) { for (let u = -R / 2 + 0.6; u < R / 2 - 0.5; u += gap * 2) stripe(x + u, z - R / 2 - 0.4 - cw, x + u + gap, z - R / 2 - 0.4); stripe(x, z - R / 2 - cw - 1.4, x + R / 2 - 0.3, z - R / 2 - cw - 1.0); }
      if (arms.s) { for (let u = -R / 2 + 0.6; u < R / 2 - 0.5; u += gap * 2) stripe(x + u, z + R / 2 + 0.4, x + u + gap, z + R / 2 + 0.4 + cw); stripe(x - R / 2 + 0.3, z + R / 2 + cw + 1.0, x, z + R / 2 + cw + 1.4); }
      if (arms.e) { for (let u = -R / 2 + 0.6; u < R / 2 - 0.5; u += gap * 2) stripe(x + R / 2 + 0.4, z + u, x + R / 2 + 0.4 + cw, z + u + gap); stripe(x + R / 2 + cw + 1.0, z, x + R / 2 + cw + 1.4, z + R / 2 - 0.3); }
      if (arms.w) { for (let u = -R / 2 + 0.6; u < R / 2 - 0.5; u += gap * 2) stripe(x - R / 2 - 0.4 - cw, z + u, x - R / 2 - 0.4, z + u + gap); stripe(x - R / 2 - cw - 1.4, z - R / 2 + 0.3, x - R / 2 - cw - 1.0, z); }
    }
    this.walkMesh = b.build(this.R, '_sidewalks', { icap: 1 }); this.walkMesh.noShadow = true;
    this.curbMesh = side.build(this.R, '_curbs', { icap: 1 }); this.curbMesh.noShadow = true;
    this.paintMesh = paint.build(this.R, '_paint', { icap: 1 }); this.paintMesh.noShadow = true;
  }
  addColliderWorld(cx, cy, cz, hx, hy, hz, yaw, kind, owner) { const col = new Collider(cx, cy, cz, hx, hy, hz, yaw, kind, owner); this.colliders.push(col); this.hashInsert(col); return col; }
  // ---------------------------------------------------------------- water: the sea all round the island, the swamp, pools
  buildWater() {
    const bodies = [];
    const quad = (x0, z0, x1, z1, y) => [x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0];
    for (const w of this.world.water) { const [kind, x0, z0, x1, z1, y] = w; if (kind === 'sea') { this.seaY = y; bodies.push({ kind: 'sea', verts: quad(x0, z0, x1, z1, y) }); } else { bodies.push({ kind, verts: quad(x0, z0, x1, z1, y) }); this.waterZones.push({ kind, x0, z0, x1, z1, y }); } }
    if (this.waterTris.length) bodies.push({ kind: 'pool', verts: this.waterTris });
    this.R.setWater(bodies);
  }
  // swamp / pool level where there is one, else the sea (callers compare it with the ground)
  waterLevelAt(x, z) { for (const w of this.waterZones) if (x >= w.x0 && x <= w.x1 && z >= w.z0 && z <= w.z1) return w.y; return this.seaY; }
  // ---------------------------------------------------------------- placement
  place() {
    this.clearEstateStreets();
    const tint = s => { if (!s) return null; const [a, b] = s.split(':'); const c = hexrgb(a); let p = 0; if (b) { const q = hexrgb(b); p = Math.round(q[0] * 255) * 65536 + Math.round(q[1] * 255) * 256 + Math.round(q[2] * 255); } return [c[0], c[1], c[2], p]; };
    for (const rec of this.world.places) {
      const [aid, x, y, z, yawDeg, sc] = rec; const tintA = rec[6], tintB = rec[7], meta = rec[8] || null;
      const mesh = this.meshes[aid]; if (!mesh) continue;
      const yaw = yawDeg * Math.PI / 180;
      const asset = this.assets[aid];
      if (asset.veh && meta && meta.car) { this.vehicles.push({ aid, x, y, z, yaw, tint: tintA ? tint(tintA) : null, meta }); continue; }
      if (asset.pick && !(meta && meta.base)) { this.pickups.push({ aid, x, y, z, yaw, scale: sc, kind: asset.pick, value: asset.value || 0, cat: asset.cat || 'misc', taken: false, meta }); continue; }
      const M = M4.trs([x, y, z], yaw, sc);
      const c = M4.xformP(M, mesh.center);
      const s = { asset: aid, mesh, M, x, y, z, yaw, scale: sc, tA: tint(tintA), tB: tint(tintB), meta, r: mesh.radius * sc, cx: c[0], cy: c[1], cz: c[2],
        far: !!asset.far || !!(meta && meta.far), grass: !!asset.grass, noShadow: !!mesh.noShadow,
        decor: !!asset.grass || /^(od_fern|od_flowers|od_reeds|grass_clump|bush|od_boulder|od_log|rock)/.test(aid), hsh: _hh(Math.round(x * 3.1), Math.round(z * 2.7)) };
      this.statics.push(s);
      const key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
      if (!this.cells.has(key)) this.cells.set(key, { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, items: [], r: 0 });
      const cell = this.cells.get(key); cell.items.push(s); cell.r = Math.max(cell.r, Math.hypot(s.cx - cell.x, s.cz - cell.z) + s.r);
      if (asset.cols) for (const c of asset.cols) this.addCollider(c, x, y, z, yaw, sc, s);
      if (asset.anchors) for (const a of asset.anchors) { const p = M4.xformP(M, a); this.anchors.push({ x: p[0], y: p[1], z: p[2], owner: s }); }
      if (asset.water) for (const c of asset.water) { const p = M4.xformP(M, [c[0], c[1], c[2]]); this.waterZones.push({ kind: 'pool', x0: p[0] - c[3] * sc, x1: p[0] + c[3] * sc, z0: p[2] - c[5] * sc, z1: p[2] + c[5] * sc, y: p[1] + 0.05 });
        this.waterTris.push(p[0] - c[3], p[1] + 0.05, p[2] - c[5], p[0] - c[3], p[1] + 0.05, p[2] + c[5], p[0] + c[3], p[1] + 0.05, p[2] + c[5], p[0] - c[3], p[1] + 0.05, p[2] - c[5], p[0] + c[3], p[1] + 0.05, p[2] + c[5], p[0] + c[3], p[1] + 0.05, p[2] - c[5]); }
    }
    // anchor hash (coarse)
    this.anchorCells = new Map(); for (const a of this.anchors) { const k = Math.floor(a.x / 32) + ',' + Math.floor(a.z / 32); if (!this.anchorCells.has(k)) this.anchorCells.set(k, []); this.anchorCells.get(k).push(a); }
  }
  addCollider(c, x, y, z, yaw, sc, owner) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const lx = c[0] * sc, ly = c[1] * sc, lz = c[2] * sc;
    const wx = x + cy * lx + sy * lz, wz = z - sy * lx + cy * lz;
    let cy2 = y + ly, hy2 = c[4] * sc;
    if ((c[6] === 'solid' || c[6] === 'thin') && (c[1] - c[4]) * sc < 0.5) { cy2 -= 1.5; hy2 += 1.5; }   // ground-standing boxes reach below ground: no escaping downward
    const col = new Collider(wx, cy2, wz, c[3] * sc, hy2, c[5] * sc, yaw, c[6], owner);
    this.colliders.push(col); this.hashInsert(col); return col;
  }
  hashInsert(col) { for (let i = Math.floor(col.ax0 / HCELL); i <= Math.floor(col.ax1 / HCELL); i++) for (let j = Math.floor(col.az0 / HCELL); j <= Math.floor(col.az1 / HCELL); j++) {
      const k = i + ',' + j; if (!this.hash.has(k)) this.hash.set(k, []); this.hash.get(k).push(col); } }
  hashRemove(col) { for (let i = Math.floor(col.ax0 / HCELL); i <= Math.floor(col.ax1 / HCELL); i++) for (let j = Math.floor(col.az0 / HCELL); j <= Math.floor(col.az1 / HCELL); j++) {
      const l = this.hash.get(i + ',' + j); if (l) { const ix = l.indexOf(col); if (ix >= 0) l.splice(ix, 1); } } }
  nearColliders(x, z, r, out) { out = out || []; out.length = 0; const seen = new Set();
    for (let i = Math.floor((x - r) / HCELL); i <= Math.floor((x + r) / HCELL); i++) for (let j = Math.floor((z - r) / HCELL); j <= Math.floor((z + r) / HCELL); j++) {
      const l = this.hash.get(i + ',' + j); if (!l) continue; for (const c of l) if (c.active && !seen.has(c)) { seen.add(c); out.push(c); } } return out; }
  nearAnchors(x, z, r) { const out = []; for (let i = Math.floor((x - r) / 32); i <= Math.floor((x + r) / 32); i++) for (let j = Math.floor((z - r) / 32); j <= Math.floor((z + r) / 32); j++) {
      const l = this.anchorCells.get(i + ',' + j); if (l) for (const a of l) if (!a.owner.knocked && Math.hypot(a.x - x, a.z - z) < r) out.push(a); } return out; }
  // ---------------------------------------------------------------- queries
  // highest walkable surface under (x, z) at or below y + step, considering terrain + box tops that contain the point
  groundAt(x, z, y, step, tmp, ignore) { let best = terrainH(x, z), bestCol = null; const cols = this.nearColliders(x, z, 0.5, tmp);
    for (const c of cols) { if (c.kind === 'soft' || (ignore && c === ignore)) continue; /* ignore: a vehicle's own box (low ones would climb it) */ const [lx, lz] = c.toLocal(x, z); if (Math.abs(lx) <= c.hx + 0.02 && Math.abs(lz) <= c.hz + 0.02) { if (c.top <= y + step && c.top > best) { best = c.top; bestCol = c; } } }
    if (this.slopes) for (const S of this.slopes) { const h = slopeAt(S, x, z, y, step); if (h > best) { best = h; bestCol = null; } }          // the bridge ramps (ramps.js)
    return { y: best, col: bestCol }; }
  // push a sphere out of the boxes; returns list of contacts {nx, nz, ny, col}
  resolveSphere(p, r, tmp, contacts, ignore, stepTop) { const cols = this.nearColliders(p[0], p[2], r + 0.5, tmp);
    for (const c of cols) { if (c.kind === 'soft' || c.kind === 'curb' || c === ignore || (c.owner && c.owner === ignore)) continue;
      if (stepTop != null && c.top <= stepTop) continue; /* low enough for wheels to roll onto (a deck's edge level with the road) */
      if (p[1] + r < c.bottom || p[1] - r > c.top) continue;
      const [lx, lz] = c.toLocal(p[0], p[2]); const ly = p[1] - c.cy;
      const qx = Math.max(Math.abs(lx) - c.hx, 0), qy = Math.max(Math.abs(ly) - c.hy, 0), qz = Math.max(Math.abs(lz) - c.hz, 0);
      const d2 = qx * qx + qy * qy + qz * qz;
      if (d2 >= r * r) continue;
      let nx, ny, nz, depth;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = (qx / d) * Math.sign(lx); ny = (qy / d) * Math.sign(ly); nz = (qz / d) * Math.sign(lz); depth = r - d; }
      else { // inside: push along the smallest penetration axis
        const px = c.hx - Math.abs(lx), py = c.hy - Math.abs(ly), pz = c.hz - Math.abs(lz);
        if (py <= px && py <= pz) { nx = 0; ny = Math.sign(ly) || 1; nz = 0; depth = py + r; }
        else if (px <= pz) { nx = Math.sign(lx) || 1; ny = 0; nz = 0; depth = px + r; } else { nx = 0; ny = 0; nz = Math.sign(lz) || 1; depth = pz + r; } }
      const [wx, wz] = c.toWorldDir(nx, nz);
      p[0] += wx * depth; p[1] += ny * depth; p[2] += wz * depth;
      if (contacts) contacts.push({ nx: wx, ny, nz: wz, col: c }); } }
  // ray vs boxes (for aiming / line of sight): returns t or Infinity
  raycast(o, d, maxT, tmp, noVeh) { let best = maxT; const cols = this.nearColliders(o[0] + d[0] * maxT / 2, o[2] + d[2] * maxT / 2, maxT / 2 + 2, tmp);
    for (const c of cols) { if (c.kind === 'soft' || c.kind === 'curb' || (noVeh && c.vehicle)) continue;          /* noVeh: the camera looks past cars (yours included) */ const [lx, lz] = c.toLocal(o[0], o[2]); const ly = o[1] - c.cy;
      const dx = c.c * d[0] - c.s * d[2], dz = c.s * d[0] + c.c * d[2], dy = d[1];
      let t0 = 0, t1 = best; const L = [lx, ly, lz], D = [dx, dy, dz], H = [c.hx, c.hy, c.hz]; let ok = true;
      for (let k = 0; k < 3 && ok; k++) { if (Math.abs(D[k]) < 1e-9) { if (Math.abs(L[k]) > H[k]) ok = false; }
        else { let a = (-H[k] - L[k]) / D[k], b = (H[k] - L[k]) / D[k]; if (a > b) [a, b] = [b, a]; if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) ok = false; } }
      if (ok && t0 < best) best = t0; }
    // terrain
    for (let t = 0; t < best; t += 2) { const y = o[1] + d[1] * t; if (y < terrainH(o[0] + d[0] * t, o[2] + d[2] * t)) { best = Math.min(best, t); break; } }
    return best; }
  // walkable height at (x, z) for crowds: terrain, or the sidewalk slab on top of it
  surfaceY(x, z, tmp) { return this.groundAt(x, z, terrainH(x, z) + 0.3, 0.4, tmp).y; }
  // ---------------------------------------------------------------- drawing (frustum + distance culling, shadow-only casters)
  drawStatics(R, eye, planes, shC, shR, nC, nR) {
    // small things vanish sooner; shadows only from what can reach a cascade (and the near one only near the player).
    // The settings scale the distances (draw distance, grass distance) and thin out the decoration (foliage density).
    const vm = this.viewMul ?? 1, gm = this.grassMul ?? 1, fol = this.foliage ?? 1;
    const lim = (s) => s.lim ? s.lim : s.far ? 1e12 : s.grass ? 4900 * gm : (s.r < 1.2 ? 12000 : s.r < 2.5 ? 22000 : s.r < 9 ? 90000 : 810000) * vm;
    const I = this.I || (this.I = M4.ident());
    for (const cell of this.cells.values()) {
      const dx = cell.x - eye[0], dz = cell.z - eye[2];
      const cd = Math.max(0, Math.hypot(dx, dz) - cell.r);
      const ffar = cell.ff && cd > 330 * Math.min(1, vm + 0.2); if (ffar && cd < 2100 && sphereVisible(planes, cell.x, cell.fy, cell.z, cell.fr)) R.push(cell.ff, I, null, null, 1);      // distant forest: one merged mesh per cell
      if (cd > 900 * Math.sqrt(vm) && !cell.hasFar) { let anyFar = false; for (const s of cell.items) if (s.far) { anyFar = true; break; } cell.hasFar = anyFar; if (!anyFar) continue; }
      // whole cells: skip one that's out of view and can't throw a shadow into either cascade (most of the city, most frames)
      if (cell.ylo == null) { let lo = 1e9, hi = -1e9; for (const s of cell.items) { lo = Math.min(lo, s.cy - s.r); hi = Math.max(hi, s.cy + s.r); } cell.ylo = lo; cell.yhi = hi; }
      const cy = (cell.ylo + cell.yhi) / 2, cr = Math.hypot(cell.r, (cell.yhi - cell.ylo) / 2);
      if (!sphereVisible(planes, cell.x, cy, cell.z, cr)) { if (!shC) continue; const hx = cell.x - shC[0], hz = cell.z - shC[2]; if (hx * hx + hz * hz > (shR + cell.r) * (shR + cell.r)) continue; }
      for (const s of cell.items) {
        if ((ffar && s.wt) || s.hidden || (s.decor && s.hsh > fol)) continue;
        const sx = s.cx - eye[0], sz = s.cz - eye[2], d2 = sx * sx + sz * sz;
        if (d2 > lim(s)) continue;
        const vis = sphereVisible(planes, s.cx, s.cy, s.cz, s.r);
        let sh = false, near = false; if (!s.noShadow && shC) { const hx = s.cx - shC[0], hz = s.cz - shC[2]; sh = hx * hx + hz * hz < (shR + s.r) * (shR + s.r);
          if (sh && nC) { const nx = s.cx - nC[0], nz = s.cz - nC[2]; near = nx * nx + nz * nz < (nR + s.r) * (nR + s.r); } if (sh && !near && nC && s.r < 1.4) sh = false; }
        if (vis) R.push(s.mesh, s.M, s.tA, s.tB, sh ? (near || !nC ? 3 : 11) : 1); else if (sh) R.push(s.mesh, s.M, s.tA, s.tB, near || !nC ? 2 : 10);
      }
    }
    for (const rd of this.roadInst) { const dx = rd.x - eye[0], dz = rd.z - eye[2]; if (dx * dx + dz * dz < 640000 && sphereVisible(planes, rd.x, rd.y, rd.z, rd.r)) R.push(rd.mesh, rd.M, null, null, 1); }
    for (const c of this.groundChunks) if (sphereVisible(planes, c.x, c.y, c.z, c.r)) R.push(c.mesh, I, null, null, 1); R.push(this.walkMesh, I, null, null, 1); R.push(this.curbMesh, I, null, null, 1); R.push(this.paintMesh, I, null, null, 1);
  }
}
// frustum planes from a view-projection matrix (column-major), normalized; sphere test
function frustumPlanes(m) { const out = []; const row = i => [m[i], m[4 + i], m[8 + i], m[12 + i]]; const r0 = row(0), r1 = row(1), r2 = row(2), r3 = row(3);
  for (const [a, sg] of [[r0, 1], [r0, -1], [r1, 1], [r1, -1], [r2, 1], [r2, -1]]) { const q = [r3[0] + sg * a[0], r3[1] + sg * a[1], r3[2] + sg * a[2], r3[3] + sg * a[3]]; const l = Math.hypot(q[0], q[1], q[2]) || 1; out.push([q[0] / l, q[1] / l, q[2] / l, q[3] / l]); }
  return out; }
function sphereVisible(P, x, y, z, r) { for (let i = 0; i < 6; i++) { const q = P[i]; if (q[0] * x + q[1] * y + q[2] * z + q[3] < -r) return false; } return true; }
