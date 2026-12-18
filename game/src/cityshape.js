// ============================================================================ cityshape.js - a city that isn't one big square
// Port Mango was a perfect grid of identical 60 m blocks. This runs before the roads are built and loosens it up:
//  - Banyan Park loses the four streets that cut it into nine squares: one park with winding gravel paths, a pond with
//    an uneven shore, reeds and lily pads, low grassy hills and trees in clumps instead of rows;
//  - three streets become pedestrian promenades (Neon Walk, the Midtown Greenway, Palm Walk): a meandering paved path,
//    trees, benches, lamps and planting, so the blocks either side merge into long irregular superblocks;
//  - street trees lose their perfect spacing (nudged, resized, some gaps) and the mangrove shore goes ragged (world.js).
// The traffic graph, sidewalks, crosswalks and the map all come from the trimmed road list, so they follow along.
'use strict';
const CITY_CUTS = [
  ['ns', 0, 0, 180, 'park'], ['ns', 60, 0, 180, 'park'], ['ew', 60, -60, 120, 'park'], ['ew', 120, -60, 120, 'park'],
  ['ew', -300, -60, 60, 'Neon Walk'], ['ns', 180, -180, -60, 'Midtown Greenway'], ['ns', -180, 60, 180, 'Palm Walk']];
const PARK = { x0: -55, x1: 115, z0: 5, z1: 175 }, POND = { x: 56, z: 104, r: 16.5 };
// winding gravel paths (control points; a loop round the pond and spokes out to the park's edges and its sights)
const PARK_PATHS = [
  [[30, 85], [44, 82], [62, 81], [76, 90], [80, 104], [76, 120], [60, 128], [42, 126], [31, 114], [29, 98], [30, 85]],
  [[-55, 92], [-36, 86], [-14, 76], [4, 80], [18, 90], [30, 92]],
  [[30, 5], [34, 24], [26, 44], [33, 62], [31, 78], [30, 85]],
  [[115, 62], [98, 70], [86, 84], [80, 98]],
  [[62, 175], [68, 156], [61, 140], [60, 128]],
  [[-55, 168], [-34, 150], [-12, 136], [12, 128], [31, 114]],
  [[115, 172], [100, 152], [84, 136], [76, 120]],
  [[-55, 28], [-36, 34], [-20, 46], [-4, 62], [8, 76], [18, 90]],
  [[-20, 46], [-12, 22], [-26, 5]]];
const PARK_HILLS = [[-32, 112, 15, 1.5], [96, 38, 17, 1.3], [6, 160, 13, 1.1], [100, 158, 13, 1.4], [-38, 14, 10, 0.8], [88, 74, 9, 0.7]];
const PROMENADES = { 'Neon Walk': 1, 'Midtown Greenway': 1, 'Palm Walk': 1 };

function crSample(pts, step) { const out = []; const P = [pts[0], ...pts, pts[pts.length - 1]];
  for (let i = 1; i < P.length - 2; i++) { const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(L / step));
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map(c => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); } }
  out.push(pts[pts.length - 1]); return out; }
const PARK_LINES = PARK_PATHS.map(p => crSample(p, 2));
function parkPathDist(x, z) { let best = 99; for (const L of PARK_LINES) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1]; if (Math.abs(a[0] - x) > 12 && Math.abs(a[1] - z) > 12) continue; const r = segInfo(x, z, a[0], a[1], b[0], b[1]); if (r[0] < best) best = r[0]; } return best; }
// the pond's shore: a lumpy circle (negative inside)
function pondDist(x, z) { const dx = x - POND.x, dz = z - POND.z, a = Math.atan2(dz, dx); const r = POND.r + 3.6 * Math.sin(3 * a + 1.1) + 2.2 * Math.sin(5 * a + 2.4) + 1.3 * Math.sin(8 * a + 0.3); return Math.hypot(dx, dz) - r; }
const inParkBox = (x, z) => x > PARK.x0 - 3 && x < PARK.x1 + 3 && z > PARK.z0 - 3 && z < PARK.z1 + 3;

// ground: low hills in the park (kept off the paths) and the pond's basin
(() => { if (typeof cityH !== 'function') return; const base = cityH;
  cityH = function (x, z) { let h = base(x, z); if (!inParkBox(x, z)) return h;
    const edge = Math.min(x - PARK.x0, PARK.x1 - x, z - PARK.z0, PARK.z1 - z), inner = sstep(0, 10, edge);
    let hill = 0; for (const [hx, hz, r, a] of PARK_HILLS) { const d = Math.hypot(x - hx, z - hz) / r; if (d < 2.2) hill += a * Math.exp(-d * d * 1.7); }
    if (hill > 0.01) { const pd = parkPathDist(x, z); hill *= sstep(2.2, 7, pd); }
    const pdist = pondDist(x, z); if (pdist < 6) { hill *= sstep(-1, 6, pdist); h -= 1.9 * (1 - sstep(-6, 1.2, pdist)) + 0.25 * (1 - sstep(1.2, 4, pdist)); }
    return h + hill * inner; };
  const sp = splatAt; splatAt = function (x, z, y) { const w = sp(x, z, y); if (!inParkBox(x, z)) return w; const pd = pondDist(x, z);
    if (pd < 3.5) { const k = 1 - sstep(0.5, 3.5, pd); return [w[0] * (1 - k), w[1] * (1 - k) + k * 0.55, w[2] * (1 - k), w[3] * (1 - k) + k * 0.45]; } return w; };
})();

function shapeCity(W) {
  const Wd = W.world, P = Wd.places, R = Wd.road || 10, SW = Wd.sw || 2;
  // no more vape shops: each becomes another kind of shop (its sign, its name, and the interior that goes with the name)
  { const SWAP = ['TECH HUT', 'CAFE', 'BOOKS', 'ARCADE', 'TACOS', 'PIZZA', 'NOODLES', 'DONUTS'], V = (Wd.points || []).filter(q => q.name === 'VAPE'); V.forEach((q, i) => { q.name = SWAP[i % SWAP.length]; q.wasVape = true; });
    for (const p of P) if (p[0] === 'sign_vape') { let best = null, bd = 1e9; for (const q of V) { const d = Math.hypot(q.x - p[1], q.z - p[3]); if (d < bd) { bd = d; best = q; } } const nm = best ? best.name : 'TECH HUT', id = 'sign_' + nm.toLowerCase().replace(/ /g, '_'); if (W.assets[id] || (W._models && W._models[id])) p[0] = id; } }
  // 1. cut the streets
  for (const [dir, c, a, b] of CITY_CUTS) { const out = [];
    for (const rd of Wd.roads) { if (rd[0] !== dir || Math.abs(rd[1] - c) > 0.1 || rd[3] <= a || rd[2] >= b) { out.push(rd); continue; }
      if (rd[2] < a - 0.1) out.push([dir, c, rd[2], a]); if (rd[3] > b + 0.1) out.push([dir, c, b, rd[3]]); }
    Wd.roads = out; }
  const inCut = (x, z, pad) => CITY_CUTS.some(([dir, c, a, b]) => dir === 'ns' ? Math.abs(x - c) < pad && z > a - 1 && z < b + 1 : Math.abs(z - c) < pad && x > a - 1 && x < b + 1);
  // junctions left after the cut (for traffic lights)
  const ns = Wd.roads.filter(r => r[0] === 'ns'), ew = Wd.roads.filter(r => r[0] === 'ew'), J = [];
  for (const q of ns) for (const e of ew) if (q[1] >= e[2] - 0.1 && q[1] <= e[3] + 0.1 && e[1] >= q[2] - 0.1 && e[1] <= q[3] + 0.1) J.push([q[1], e[1]]);
  const nearJ = (x, z) => J.some(j => Math.abs(j[0] - x) < 13 && Math.abs(j[1] - z) < 13);
  const streetThing = /^(car_|veh_(?!icecream)|traffic_light|traffic_cone|busstop|mailbox|hydrant|bollard|ped_box|phone$|sign_stop|sign_street)/;
  const keep = []; let removed = 0;
  for (const p of P) { const id = String(p[0]), x = p[1], z = p[3];
    if (Math.abs(x) < 560 && Math.abs(z) < 560) {
      if (id === 'traffic_light' && !nearJ(x, z)) { removed++; continue; }
      if (inCut(x, z, R / 2 + SW + 2.5) && (streetThing.test(id) || (id === 'street_lamp' && inParkBox(x, z)))) { removed++; continue; }
      if (pondDist(x, z) < 2.5 && inParkBox(x, z) && !/treehouse|stall|tree_banyan|goldbanana|briefcase|handbag/.test(id)) { removed++; continue; }
      // street trees stop standing in perfect rows: nudged, resized, turned, a few gaps
      if (/^(street_palm|palm|od_oak)$/.test(id) && !inParkBox(x, z)) { const h = _hh(Math.round(x * 7), Math.round(z * 13)); if (h < 0.09) { removed++; continue; }
        p[1] = x + (_hh(Math.round(z * 3), Math.round(x * 5)) - 0.5) * 1.6; p[3] = z + (_hh(Math.round(x * 11), Math.round(z * 2)) - 0.5) * 1.6; p[4] = h * 360; p[5] = (p[5] || 1) * (0.82 + h * 0.4); } }
    keep.push(p); }
  Wd.places = keep;
  const add = (id, x, z, yaw, sc, opts) => { Wd.places.push([id, x, terrainH(x, z), z, yaw || 0, sc || 1, null, null, opts || null]); };
  const ok = (x, z, r) => !Wd.places.some(q => Math.abs(q[1] - x) < r && Math.abs(q[3] - z) < r && !/grass_clump|od_flowers/.test(q[0]));
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // 2. Banyan Park: clumps of trees, bushes and rocks off the paths, benches along them, reeds and lily pads round the pond
  for (let k = 0; k < 2600; k++) { const x = PARK.x0 + 4 + rnd() * (PARK.x1 - PARK.x0 - 8), z = PARK.z0 + 4 + rnd() * (PARK.z1 - PARK.z0 - 8);
    const pd = parkPathDist(x, z), wd = pondDist(x, z); if (pd < 3.2 || wd < 2) continue; const clump = Math.sin(x * 0.07 + 1) * Math.cos(z * 0.06 - 0.5) + 0.6 * Math.sin(x * 0.17 + z * 0.11);
    if (clump > 0.28 && ok(x, z, 7)) add(rnd() < 0.55 ? 'od_oak' : 'palm', x, z, rnd() * 360, 0.8 + rnd() * 0.5, { tree: 1 });
    else if (clump > 0.15 && ok(x, z, 2.4) && k % 2 === 0) add('bush', x, z, rnd() * 360, 0.7 + rnd() * 0.6);
    else if (clump < -0.9 && ok(x, z, 3) && k % 7 === 0) add('rock', x, z, rnd() * 360, 0.6 + rnd() * 0.8);
    else if (k % 5 === 0 && pd > 4 && ok(x, z, 1.2)) add('od_flowers', x, z, rnd() * 360, 0.8 + rnd() * 0.5); }
  for (const L of PARK_LINES) for (let i = 6; i < L.length - 2; i += 13) { const a = L[i], b = L[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l, sd = i % 2 ? 1 : -1;
    const x = a[0] + nx * 2.6 * sd, z = a[1] + nz * 2.6 * sd; if (pondDist(x, z) > 1 && ok(x, z, 2.5)) add(i % 3 ? 'parkbench' : 'street_lamp', x, z, Math.atan2(-nx * sd, -nz * sd) * 180 / Math.PI, 1); }
  for (let k = 0; k < 64; k++) { const a = k / 64 * TAU + _hh(k, 3) * 0.08, x0 = POND.x + Math.cos(a) * POND.r * 1.4, z0 = POND.z + Math.sin(a) * POND.r * 1.4; let lo = 0, hi = 1;
    for (let it = 0; it < 18; it++) { const m = (lo + hi) / 2, x = POND.x + (x0 - POND.x) * m, z = POND.z + (z0 - POND.z) * m; if (pondDist(x, z) < 0) lo = m; else hi = m; }
    const x = POND.x + (x0 - POND.x) * lo, z = POND.z + (z0 - POND.z) * lo; if (parkPathDist(x, z) < 3) continue; if (k % 3 !== 2) add('od_reeds', x + (_hh(k, 9) - 0.5) * 1.5, z + (_hh(k, 5) - 0.5) * 1.5, _hh(k, 1) * 360, 0.8 + _hh(k, 2) * 0.6); else if (k % 6 === 5) add('rock', x, z, _hh(k, 4) * 360, 0.7 + _hh(k, 6) * 0.5); }
  // 3. promenades: a meandering paved walk, trees and planting staggered either side, benches and lamps
  const proms = [];
  for (const [dir, c, a, b, name] of CITY_CUTS) { if (!PROMENADES[name]) continue; const pts = [], n = Math.round((b - a) / 9);
    for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n, off = i === 0 || i === n ? 0 : Math.sin(i * 1.3 + c * 0.01) * 2.6 + Math.sin(i * 0.55) * 1.2; pts.push(dir === 'ns' ? [c + off, u] : [u, c + off]); }
    const L = crSample(pts, 2); proms.push({ name, L, w: 4.2 });
    for (let i = 0; i < L.length - 1; i += 3) { const p = L[i], q = L[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l; const h = _hh(Math.round(p[0] * 3 + i), Math.round(p[1] * 5));
      for (const sd of [-1, 1]) { const x = p[0] + nx * sd * (4 + h * 2), z = p[1] + nz * sd * (4 + h * 2), k = (i / 3 + (sd > 0 ? 1 : 0)) % 4;
        if (k === 0 && ok(x, z, 6)) add(name === 'Palm Walk' ? 'palm' : (h < 0.5 ? 'od_oak' : 'palm'), x, z, h * 360, 0.75 + h * 0.4, { tree: 1 });
        else if (k === 2 && ok(x, z, 3)) add(h < 0.35 ? 'parkbench' : h < 0.6 ? 'street_lamp' : 'bush', x, z, Math.atan2(-nx * sd, -nz * sd) * 180 / Math.PI, h < 0.6 ? 1 : 0.8 + h * 0.4);
        else if (ok(x, z, 1.5)) add('od_flowers', x, z, h * 360, 0.8 + h * 0.6); } } }
  // 4. path ribbons (the ground mesh is too coarse to paint a 3 m path on): gravel in the park, pale paving on the walks
  const ribbon = (L, w, col, id, rough) => { const b = new MeshBuilder(); b.group(id + '_m', { rough }); let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9;
    const cx = L.reduce((s, p) => s + p[0], 0) / L.length, cz = L.reduce((s, p) => s + p[1], 0) / L.length; let prev = null;
    for (let i = 0; i < L.length; i++) { const p = L[i], q = L[Math.min(L.length - 1, i + 1)], o = L[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
      const ww = w * (0.92 + 0.16 * Math.sin(i * 0.7)) / 2, A = [p[0] + nx * ww, p[1] + nz * ww], B = [p[0] - nx * ww, p[1] - nz * ww];
      const ya = terrainH(A[0], A[1]) + 0.05, yb = terrainH(B[0], B[1]) + 0.05, tint = col.map(v => v * (0.94 + 0.08 * _hh(i, 17)));
      const ia = b.vert([A[0] - cx, ya, A[1] - cz], [0, 1, 0], tint, [A[0] / 3, A[1] / 3]), ib = b.vert([B[0] - cx, yb, B[1] - cz], [0, 1, 0], tint, [B[0] / 3, B[1] / 3]);
      if (prev) b.quad(prev[1], ib, ia, prev[0]); prev = [ia, ib]; for (const v of [A, B]) { minx = Math.min(minx, v[0]); maxx = Math.max(maxx, v[0]); minz = Math.min(minz, v[1]); maxz = Math.max(maxz, v[1]); } }
    W.meshes[id] = b.build(W.R, id, { icap: 2 }); W.meshes[id].noShadow = true; W.assets[id] = { cols: [], bb: [[minx - cx, -1, minz - cz], [maxx - cx, 2, maxz - cz]], far: 1 };
    Wd.places.push([id, cx, 0, cz, 0, 1, null, null, { far: 1 }]); };
  PARK_LINES.forEach((L, i) => ribbon(L, 3.0, [0.72, 0.65, 0.52], 'park_path' + i, 0.95));
  proms.forEach((P2, i) => ribbon(P2.L, P2.w, [0.8, 0.77, 0.72], 'prom_path' + i, 0.8));
  // 5. lily pads on the pond
  { const b = new MeshBuilder(); b.group('lily_m', { rough: 0.55 }); for (let k = 0; k < 26; k++) { const a = _hh(k, 31) * TAU, rr = POND.r * (0.35 + 0.5 * _hh(k, 37)), x = Math.cos(a) * rr, z = Math.sin(a) * rr, s = 0.35 + 0.35 * _hh(k, 41), c = [0.2 + 0.1 * _hh(k, 2), 0.45 + 0.15 * _hh(k, 3), 0.18];
      const ctr = b.vert([x, 0, z], [0, 1, 0], c, [0, 0]), ring = []; for (let i = 0; i <= 10; i++) { const t = 0.35 + i / 10 * (TAU - 0.6); ring.push(b.vert([x + Math.cos(t) * s, 0, z + Math.sin(t) * s], [0, 1, 0], c, [0, 0])); } for (let i = 0; i < 10; i++) b.tri(ctr, ring[i + 1], ring[i]);
      if (k % 4 === 0) OB.box(b, x - 0.06, 0, z - 0.06, x + 0.06, 0.12, z + 0.06, [0.95, 0.6, 0.75]); }
    W.meshes.pond_lilies = b.build(W.R, 'pond_lilies', { icap: 2 }); W.meshes.pond_lilies.noShadow = true; W.assets.pond_lilies = { cols: [], bb: [[-POND.r, -0.2, -POND.r], [POND.r, 0.4, POND.r]], far: 1 }; Wd.places.push(['pond_lilies', POND.x, -0.33, POND.z, 0, 1, null, null, { far: 1 }]); }
  Wd.water.push(['pond', POND.x - POND.r - 9, POND.z - POND.r - 9, POND.x + POND.r + 9, POND.z + POND.r + 9, -0.36]);
  // places of interest for the map and the phone
  W.points.push({ type: 'park', x: POND.x, z: POND.z, name: 'Banyan Park Pond' });
  for (const P2 of proms) { const m = P2.L[Math.floor(P2.L.length / 2)]; W.points.push({ type: 'park', x: m[0], z: m[1], name: P2.name }); }
  W.cityShape = { cuts: CITY_CUTS, removed, promenades: proms.map(p => p.name) };
}
