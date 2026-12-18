// ============================================================================ outdoors.js
// Everything that stands on the wilds and the islands (terrain is in wild.js): procedural trees, rocks and buildings,
// where they go, the buildings' interiors, and the Wild system that runs it all in play - wildlife, hikers, viewpoints
// to sync, treasure chests and the buried pirate treasure, boat rentals, the temple idol run, and the park rangers.
'use strict';

// ---------------------------------------------------------------- mesh helpers (all double-sided, vertex-coloured)
const OB = {
  // vertical frustum around (cx, cz) from y0 (radius r0) to y1 (radius r1); n sides; top cap when r1 > 0
  cyl(b, cx, cz, y0, y1, r0, r1, n, c, cap) { const ring = []; const k = (r0 - r1) / Math.max(1e-3, y1 - y0);
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), L = Math.hypot(1, k); const nn = [ca / L, k / L, sa / L];
      ring.push([b.vert([cx + ca * r0, y0, cz + sa * r0], nn, c), b.vert([cx + ca * r1, y1, cz + sa * r1], nn, c)]); }
    for (let i = 0; i < n; i++) b.quad(ring[i + 1][0], ring[i][0], ring[i][1], ring[i + 1][1]);
    if (cap && r1 > 0.01) { const m = b.vert([cx, y1, cz], [0, 1, 0], c), rr = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU; rr.push(b.vert([cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1], [0, 1, 0], c)); } for (let i = 0; i < n; i++) b.tri(m, rr[i + 1], rr[i]); }
    return b; },
  cone(b, cx, cz, y0, y1, r, n, c) { return OB.cyl(b, cx, cz, y0, y1, r, 0, n, c); },
  // a tube between two points
  tube(b, p0, p1, r0, r1, n, c) { const d = V3.sub(p1, p0), L = V3.len(d) || 1, ax = V3.scale(d, 1 / L); const up = Math.abs(ax[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const u = V3.norm(V3.cross(ax, up)), w = V3.cross(u, ax); const ring = [];
    for (let i = 0; i <= n; i++) { const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a), nn = [u[0] * ca + w[0] * sa, u[1] * ca + w[1] * sa, u[2] * ca + w[2] * sa];
      ring.push([b.vert(V3.add(p0, V3.scale(nn, r0)), nn, c), b.vert(V3.add(p1, V3.scale(nn, r1)), nn, c)]); }
    for (let i = 0; i < n; i++) b.quad(ring[i][0], ring[i + 1][0], ring[i + 1][1], ring[i][1]); return b; },
  // a lumpy ellipsoid (rocks, canopies, the skull)
  blob(b, cx, cy, cz, rx, ry, rz, c, seed, jag, lat, lon) { lat = lat || 5; lon = lon || 8; const rows = [];
    for (let i = 0; i <= lat; i++) { const v = i / lat, ph = v * Math.PI, row = [];
      for (let j = 0; j <= lon; j++) { const th = (j % lon) / lon * TAU, nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
        const jj = 1 + (jag || 0) * (_hh(seed * 31 + i, (j % lon) * 7 + seed) - 0.5) * 2 * (i === 0 || i === lat ? 0 : 1);
        const col = c.length > 3 ? c : c.map(q => q * (0.9 + 0.2 * _hh(i + seed, j)));
        row.push(b.vert([cx + nx * rx * jj, cy + ny * ry * jj, cz + nz * rz * jj], [nx, ny, nz], col)); } rows.push(row); }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) b.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); return b; },
  // gable roof over x0..x1 (ridge along x) / z0..z1, eaves at y0, ridge at y1
  roof(b, x0, x1, z0, z1, y0, y1, c) { const zm = (z0 + z1) / 2, s = Math.hypot(y1 - y0, zm - z0), n1 = [0, (zm - z0) / s, -(y1 - y0) / s], n2 = [0, (zm - z0) / s, (y1 - y0) / s];
    let a = b.vert([x0, y0, z0], n1, c), q = b.vert([x1, y0, z0], n1, c), r = b.vert([x1, y1, zm], n1, c), t = b.vert([x0, y1, zm], n1, c); b.quad(a, q, r, t);
    a = b.vert([x0, y1, zm], n2, c); q = b.vert([x1, y1, zm], n2, c); r = b.vert([x1, y0, z1], n2, c); t = b.vert([x0, y0, z1], n2, c); b.quad(a, q, r, t);
    for (const [x, nx] of [[x0, -1], [x1, 1]]) b.tri(b.vert([x, y0, z0], [nx, 0, 0], c), b.vert([x, y0, z1], [nx, 0, 0], c), b.vert([x, y1, zm], [nx, 0, 0], c)); return b; },
  // a box under any transform (tilted planks, wrecks)
  rbox(b, M, hx, hy, hz, c) { const P = (x, y, z) => M4.xformP(M, [x, y, z]), N = v => V3.norm(M4.xformV(M, v));
    const F = [[[0, 0, 1], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]], [[0, 0, -1], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]]], [[1, 0, 0], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]]],
      [[-1, 0, 0], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]], [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]], [[0, -1, 0], [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]]];
    for (const [n, cs] of F) { const nn = N(n), id = cs.map(q => b.vert(P(q[0] * hx, q[1] * hy, q[2] * hz), nn, c)); b.quad(id[0], id[1], id[2], id[3]); } return b; },
  box(b, x0, y0, z0, x1, y1, z1, c) { return b.box([x0, y0, z0], [x1, y1, z1], c, 0); },
};
const OD_MAT = { bark: { rough: 0.95 }, leaf: { rough: 0.8 }, stone: { rough: 0.95 }, wood: { rough: 0.8 }, paint: { rough: 0.6 }, roof: { rough: 0.75 }, metal: { rough: 0.35, metal: 0.7 },
  glass: { rough: 0.1, metal: 0.3 }, lamp: { rough: 0.3, em: [1, 0.86, 0.55, 4] }, fire: { rough: 0.5, em: [1, 0.45, 0.12, 5] }, red: { rough: 0.3, em: [1, 0.1, 0.05, 3] }, gold: { rough: 0.25, metal: 1 },
  dark: { rough: 1 }, beam: { rough: 1, em: [1, 0.92, 0.6, 2.2] }, beacon: { rough: 0.3, em: [1, 0.8, 0.25, 3.5] } };
const odg = (b, m) => b.group('od_' + m, Object.assign({ double: true }, OD_MAT[m] || {}));
// windows that light up after dusk use the engine's 'windows' material flag
const odWin = (b) => b.group('windows', { double: true, rough: 0.2, em: [1, 0.78, 0.45, 2.2] });

// ---------------------------------------------------------------- assets
function buildOutdoorAssets(W) {
  const add = (id, info, build, opts) => { const b = new MeshBuilder(); build(b); const m = b.build(W.R, id, Object.assign({ icap: 64 }, opts || {})); if (opts && opts.noShadow) m.noShadow = true; W.meshes[id] = m; W.assets[id] = Object.assign({ od: 1 }, info || {}); return m; };
  const pineCols = [[0.16, 0.33, 0.2], [0.2, 0.38, 0.18], [0.13, 0.3, 0.26]];
  pineCols.forEach((col, k) => add('od_pine' + k, { tree: 1, wt: 'pine', cols: [[0, 2.6, 0, 0.3, 2.6, 0.3, 'solid'], [0, 5.4, 0, 1.3, 0.12, 1.3, 'plat']], anchors: [[0, 7.2, 0]] }, b => {
    odg(b, 'bark'); OB.cyl(b, 0, 0, -0.3, 3.4, 0.34, 0.2, 7, [0.34, 0.23, 0.15]);
    odg(b, 'leaf'); [[1.5, 5.4, 3.0], [3.4, 7.4, 2.45], [5.3, 9.4, 1.85], [7.3, 11.6, 1.15]].forEach(([y0, y1, r], i) => OB.cone(b, 0, 0, y0, y1, r * (1 + k * 0.04), 9, col.map(v => v * (0.82 + i * 0.09)))); }, { wind: 0.35 }));
  add('od_pine_snow', { tree: 1, wt: 'pine', cols: [[0, 2.6, 0, 0.3, 2.6, 0.3, 'solid']], anchors: [[0, 7.2, 0]] }, b => {
    odg(b, 'bark'); OB.cyl(b, 0, 0, -0.3, 3.4, 0.34, 0.2, 7, [0.3, 0.22, 0.16]);
    odg(b, 'leaf'); [[1.5, 5.4, 2.8], [3.4, 7.4, 2.3], [5.3, 9.4, 1.7], [7.3, 11.4, 1.05]].forEach(([y0, y1, r], i) => OB.cone(b, 0, 0, y0, y1, r, 9, i >= 2 ? [0.88, 0.91, 0.95] : [0.18, 0.3, 0.24].map(v => v * (0.9 + i * 0.1)))); }, { wind: 0.3 });
  [[0.24, 0.42, 0.16], [0.33, 0.46, 0.14]].forEach((col, k) => add('od_oak' + k, { tree: 1, wt: 'oak', cols: [[0, 2.2, 0, 0.45, 2.2, 0.45, 'solid'], [0, 5.6, 0, 2.3, 0.2, 2.3, 'plat']], anchors: [[1.9, 5.2, 0], [-1.9, 5.2, 0]] }, b => {
    odg(b, 'bark'); OB.cyl(b, 0, 0, -0.3, 4.2, 0.48, 0.3, 7, [0.36, 0.27, 0.2]); OB.tube(b, [0, 3.2, 0], [1.6, 5.0, 0.4], 0.2, 0.1, 5, [0.36, 0.27, 0.2]); OB.tube(b, [0, 3.4, 0], [-1.4, 5.2, -0.6], 0.2, 0.1, 5, [0.36, 0.27, 0.2]);
    odg(b, 'leaf'); [[0, 6.2, 0, 2.6], [1.7, 5.5, 0.6, 2.0], [-1.6, 5.7, -0.5, 2.1], [0.3, 5.4, -1.7, 1.9], [-0.2, 5.3, 1.7, 1.9]].forEach(([x, y, z, r], i) => OB.blob(b, x, y, z, r, r * 0.8, r, col.map(v => v * (0.85 + i * 0.06)), 40 + i + k * 9, 0.22, 4, 7)); }, { wind: 0.25 }));
  add('od_dead', { tree: 1, wt: 'dead', cols: [[0, 2.5, 0, 0.35, 2.5, 0.35, 'solid']], anchors: [[1.4, 5.6, 0.3]] }, b => { odg(b, 'bark'); const c = [0.42, 0.38, 0.34];
    OB.cyl(b, 0, 0, -0.3, 6.5, 0.38, 0.12, 6, c); OB.tube(b, [0, 3.5, 0], [1.8, 5.8, 0.4], 0.16, 0.04, 5, c); OB.tube(b, [0, 4.4, 0], [-1.5, 6.2, -0.8], 0.13, 0.03, 5, c); OB.tube(b, [0, 2.6, 0], [-0.6, 3.8, 1.6], 0.12, 0.03, 5, c); });
  [0, 1].forEach(k => add('od_boulder' + k, { cols: [[0, 1.0, 0, 1.7, 1.3, 1.5, 'solid']] }, b => { odg(b, 'stone'); OB.blob(b, 0, 0.9, 0, 2.1, 1.55, 1.8, k ? [0.52, 0.5, 0.46] : [0.46, 0.44, 0.42], 7 + k * 5, 0.3, 5, 8); }));
  add('od_log', { cols: [[0, 0.45, 0, 2.6, 0.45, 0.45, 'plat']] }, b => { odg(b, 'bark'); OB.tube(b, [-2.8, 0.45, 0], [2.8, 0.42, 0.1], 0.45, 0.4, 7, [0.38, 0.27, 0.18]); odg(b, 'wood'); OB.blob(b, 2.8, 0.42, 0.1, 0.05, 0.4, 0.4, [0.7, 0.55, 0.36], 3, 0, 3, 6); });
  // a log cabin (8 x 6, door on +z); tint: [wall, roof]
  const cabin = (b, wall, roofC, green) => { odg(b, 'wood'); for (let i = 0; i < 10; i++) { const y = i * 0.31, c = wall.map(v => v * (i % 2 ? 0.9 : 1.04));
      OB.box(b, -4, y, -3, 4, y + 0.31, -2.7, c); OB.box(b, -4, y, 2.7, -0.7, y + 0.31, 3, c); OB.box(b, 0.7, y, 2.7, 4, y + 0.31, 3, c); OB.box(b, -4, y, -3, -3.7, y + 0.31, 3, c); OB.box(b, 3.7, y, -3, 4, y + 0.31, 3, c); }
    OB.box(b, -0.7, 2.25, 2.7, 0.7, 3.1, 3, wall); OB.box(b, -0.6, 0, 2.82, 0.6, 2.25, 2.9, [0.22, 0.14, 0.08]);                       // over the door / the door
    OB.box(b, -4.6, -0.2, 3, 4.6, 0.25, 4.8, [0.48, 0.36, 0.24]); for (const x of [-4.3, 4.3]) OB.box(b, x - 0.12, 0.25, 4.5, x + 0.12, 3.0, 4.7, [0.4, 0.3, 0.2]);   // porch + posts
    OB.box(b, -4, -0.3, -3, 4, 0.05, 3, [0.4, 0.3, 0.22]);
    odg(b, 'roof'); OB.roof(b, -4.5, 4.5, -3.6, 4.9, 3.1, 5.3, roofC); odg(b, 'stone'); OB.box(b, 2.4, 3.5, -2.2, 3.2, 6.1, -1.4, [0.5, 0.48, 0.45]);
    odWin(b); for (const x of [-2.4, 2.4]) OB.box(b, x - 0.55, 1.2, 3.0, x + 0.55, 2.1, 3.05, [0.9, 0.75, 0.45]); OB.box(b, -4.05, 1.2, -0.6, -4.0, 2.1, 0.6, [0.9, 0.75, 0.45]);
    if (green) { odg(b, 'paint'); OB.box(b, -1.2, 3.25, 3.02, 1.2, 3.75, 3.1, [0.2, 0.45, 0.25]); } };
  const cabinCols = [[0, 1.55, 0, 4, 1.55, 3, 'solid'], [0, 4.4, 0.6, 4.4, 0.2, 2.0, 'plat'], [0, 0.12, 3.9, 4.6, 0.12, 0.9, 'plat']];
  add('od_cabin', { cols: cabinCols, building: 'cabin' }, b => cabin(b, [0.55, 0.38, 0.24], [0.35, 0.18, 0.12]));
  add('od_ranger', { cols: cabinCols, building: 'ranger' }, b => cabin(b, [0.42, 0.36, 0.26], [0.2, 0.32, 0.22], true));
  add('od_cottage', { cols: cabinCols, building: 'cottage' }, b => cabin(b, [0.92, 0.9, 0.86], [0.22, 0.36, 0.55]));
  // Last Stop Bait & Gas: shop box, flat roof, sign, a fuel canopy beside it
  add('od_shack', { cols: [[0, 1.7, 0, 5, 1.7, 3.5, 'solid'], [0, 3.5, 0, 5.2, 0.1, 3.7, 'plat']], building: 'shack' }, b => {
    odg(b, 'paint'); OB.box(b, -5, 0, -3.5, 5, 3.4, 3.5, [0.78, 0.72, 0.6]); OB.box(b, -5.2, 3.4, -3.7, 5.2, 3.6, 3.7, [0.35, 0.33, 0.3]); OB.box(b, -0.7, 0, 3.5, 0.7, 2.3, 3.56, [0.25, 0.18, 0.12]);
    OB.box(b, -5.3, 0, 3.5, 5.3, 0.15, 5.0, [0.5, 0.5, 0.48]);
    odg(b, 'red'); OB.box(b, -3.2, 3.7, 3.4, 3.2, 4.6, 3.6, [1, 0.25, 0.1]); odWin(b); for (const x of [-3, 3]) OB.box(b, x - 1, 1.0, 3.5, x + 1, 2.2, 3.56, [0.9, 0.8, 0.5]); });
  add('od_canopy', { cols: [[0, 4.2, 0, 3.6, 0.2, 3.0, 'plat'], [2.8, 2, 2.2, 0.12, 2, 0.12, 'solid'], [-2.8, 2, 2.2, 0.12, 2, 0.12, 'solid'], [2.8, 2, -2.2, 0.12, 2, 0.12, 'solid'], [-2.8, 2, -2.2, 0.12, 2, 0.12, 'solid'], [0, 0.8, 0, 0.4, 0.8, 0.3, 'solid']] }, b => {
    odg(b, 'metal'); for (const x of [-2.8, 2.8]) for (const z of [-2.2, 2.2]) OB.box(b, x - 0.12, 0, z - 0.12, x + 0.12, 4.0, z + 0.12, [0.8, 0.8, 0.82]); OB.box(b, -3.6, 4.0, -3, 3.6, 4.4, 3, [0.92, 0.92, 0.9]);
    odg(b, 'paint'); OB.box(b, -0.4, 0, -0.3, 0.4, 1.6, 0.3, [0.85, 0.15, 0.1]); odg(b, 'red'); OB.box(b, -3.6, 4.05, 2.98, 3.6, 4.35, 3.02, [1, 0.2, 0.1]); });
  // fire lookout tower: legs, braces, a ladder up the front, an open deck on top (floor at 14 m) under a roof on four posts.
  // The ladder stands just outside the deck and arrives at a gap in the waist-high railing, so you can climb in and step
  // (or jump, or glide) back out; the railing is low enough to hop over anywhere.
  add('od_lookout', { cols: [[0, 7.15, 2.62, 0.45, 7.15, 0.1, 'solid'], [0, 14.1, 0, 2.4, 0.15, 2.4, 'plat'], [-1.475, 14.75, 2.35, 0.925, 0.5, 0.06, 'thin'], [1.475, 14.75, 2.35, 0.925, 0.5, 0.06, 'thin'],
      [0, 14.75, -2.35, 2.4, 0.5, 0.06, 'thin'], [2.35, 14.75, 0, 0.06, 0.5, 2.4, 'thin'], [-2.35, 14.75, 0, 0.06, 0.5, 2.4, 'thin'], [0, 17.6, 0, 2.6, 0.2, 2.6, 'plat']], climb: 1 }, b => {
    odg(b, 'wood'); const c = [0.42, 0.32, 0.22]; for (const sx of [-1, 1]) for (const sz of [-1, 1]) OB.tube(b, [sx * 2.3, 0, sz * 2.3], [sx * 1.7, 14, sz * 1.7], 0.16, 0.12, 6, c);
    for (let y = 3; y < 14; y += 3.5) { const r = 2.3 - y * 0.043; for (const [a, q] of [[[-r, y, -r], [r, y, -r]], [[r, y, -r], [r, y, r]], [[r, y, r], [-r, y, r]], [[-r, y, r], [-r, y, -r]]]) OB.tube(b, a, q, 0.07, 0.07, 4, c); }
    for (const x of [-0.42, 0.42]) OB.box(b, x - 0.05, 0, 2.57, x + 0.05, 15.2, 2.67, c); for (let y = 0.4; y < 14.3; y += 0.42) OB.box(b, -0.42, y, 2.6, 0.42, y + 0.05, 2.65, c);
    for (const sx of [-1, 1]) OB.box(b, sx * 0.42 - 0.04, 13.9, 2.38, sx * 0.42 + 0.04, 13.98, 2.62, c);
    OB.box(b, -2.4, 13.95, -2.4, 2.4, 14.25, 2.4, [0.5, 0.4, 0.28]);
    // railings: a top rail and a mid rail on posts, 1 m high, with the gap at the ladder
    const rail = (x0, z0, x1, z1) => { for (const y of [14.72, 15.2]) OB.box(b, Math.min(x0, x1) - 0.04, y, Math.min(z0, z1) - 0.04, Math.max(x0, x1) + 0.04, y + 0.06, Math.max(z0, z1) + 0.04, c);
      const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 1.2)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; OB.box(b, x - 0.04, 14.25, z - 0.04, x + 0.04, 15.26, z + 0.04, c); } };
    rail(-2.35, -2.35, 2.35, -2.35); rail(-2.35, -2.35, -2.35, 2.35); rail(2.35, -2.35, 2.35, 2.35); rail(-2.35, 2.35, -0.55, 2.35); rail(0.55, 2.35, 2.35, 2.35);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) OB.box(b, sx * 2.3 - 0.08, 15.3, sz * 2.3 - 0.08, sx * 2.3 + 0.08, 17.4, sz * 2.3 + 0.08, c);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) OB.box(b, sx * 2.3 - 0.08, 14.25, sz * 2.3 - 0.08, sx * 2.3 + 0.08, 15.3, sz * 2.3 + 0.08, c);
    odg(b, 'roof'); OB.cyl(b, 0, 0, 17.4, 19.2, 3.4, 0.05, 4, [0.3, 0.2, 0.15]); OB.box(b, -2.45, 17.3, -2.45, 2.45, 17.45, 2.45, [0.36, 0.25, 0.17]); });
  // the lighthouse (door on +z, gallery at 24 m)
  add('od_lighthouse', { cols: [[0, 12, 0, 2.5, 12, 2.5, 'solid'], [0, 24.15, 0, 3.4, 0.15, 3.4, 'plat'], [0, 25.8, 0, 1.3, 1.5, 1.3, 'solid'], [0, 24.8, 3.35, 3.4, 0.5, 0.05, 'thin'], [0, 24.8, -3.35, 3.4, 0.5, 0.05, 'thin'], [3.35, 24.8, 0, 0.05, 0.5, 3.4, 'thin'], [-3.35, 24.8, 0, 0.05, 0.5, 3.4, 'thin'], [0, 28.4, 0, 1.4, 0.15, 1.4, 'plat']], building: 'lighthouse' }, b => {
    odg(b, 'paint'); for (let i = 0; i < 6; i++) { const y0 = i * 4, y1 = y0 + 4, r0 = 3.0 - y0 * 0.035, r1 = 3.0 - y1 * 0.035; OB.cyl(b, 0, 0, y0, y1, r0, r1, 14, i % 2 ? [0.82, 0.12, 0.1] : [0.95, 0.94, 0.9]); }
    OB.box(b, -0.7, 0, 2.85, 0.7, 2.3, 3.05, [0.2, 0.15, 0.1]); OB.cyl(b, 0, 0, 23.9, 24.3, 3.45, 3.45, 16, [0.2, 0.2, 0.22], true);
    odg(b, 'metal'); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; OB.box(b, Math.cos(a) * 3.3 - 0.04, 24.3, Math.sin(a) * 3.3 - 0.04, Math.cos(a) * 3.3 + 0.04, 25.4, Math.sin(a) * 3.3 + 0.04, [0.15, 0.15, 0.16]); }
    OB.cyl(b, 0, 0, 25.35, 25.45, 3.35, 3.35, 16, [0.15, 0.15, 0.16]); odg(b, 'lamp'); OB.cyl(b, 0, 0, 24.3, 27.2, 1.45, 1.45, 10, [1, 0.95, 0.75], false);
    odg(b, 'paint'); OB.cyl(b, 0, 0, 27.2, 28.3, 1.75, 0.3, 10, [0.8, 0.12, 0.1]); OB.cyl(b, 0, 0, 28.3, 29.0, 0.12, 0.05, 4, [0.2, 0.2, 0.2]);
    odWin(b); for (const y of [7, 13, 19]) OB.box(b, -0.4, y, 2.85 - y * 0.035, 0.4, y + 1.2, 2.95 - y * 0.035, [0.9, 0.8, 0.5]); });
  add('od_beam', {}, b => { odg(b, 'beam'); OB.tube(b, [0, 0, 0], [0, 0, 90], 0.25, 5.5, 8, [1, 0.95, 0.7]); OB.tube(b, [0, 0, 0], [0, 0, -90], 0.25, 5.5, 8, [1, 0.95, 0.7]); }, { noShadow: true });
  // camp
  [[0.95, 0.45, 0.1], [0.2, 0.55, 0.3], [0.2, 0.45, 0.85]].forEach((c, k) => add('od_tent' + k, { cols: [[0, 0.7, 0, 1.2, 0.7, 1.5, 'soft']] }, b => { odg(b, 'paint'); OB.roof(b, -1.3, 1.3, -1.25, 1.25, 0, 1.7, c);
    b.group('od_dark', { double: true, rough: 1 }); OB.box(b, 1.31, 0, -0.35, 1.33, 1.2, 0.35, [0.1, 0.08, 0.06]); }));
  add('od_campfire', { cols: [[0, 0.15, 0, 0.8, 0.15, 0.8, 'soft']] }, b => { odg(b, 'stone'); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; OB.blob(b, Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85, 0.22, 0.16, 0.2, [0.45, 0.43, 0.4], i, 0.2, 3, 5); }
    odg(b, 'bark'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; OB.tube(b, [Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6], [0, 0.55, 0], 0.09, 0.07, 5, [0.3, 0.2, 0.12]); }
    odg(b, 'fire'); OB.blob(b, 0, 0.12, 0, 0.35, 0.1, 0.35, [1, 0.5, 0.15], 2, 0.3, 3, 6); });
  add('od_flame', {}, b => { odg(b, 'fire'); OB.cone(b, 0, 0, 0, 1.1, 0.42, 6, [1, 0.55, 0.15]); OB.cone(b, 0.12, 0.05, 0, 0.75, 0.28, 5, [1, 0.8, 0.3]); }, { noShadow: true });
  add('od_table', { cols: [[0, 0.75, 0, 1.0, 0.05, 0.45, 'plat'], [0, 0.45, 0.75, 1.0, 0.03, 0.18, 'plat'], [0, 0.45, -0.75, 1.0, 0.03, 0.18, 'plat']] }, b => { odg(b, 'wood'); const c = [0.5, 0.36, 0.22];
    OB.box(b, -1, 0.7, -0.45, 1, 0.8, 0.45, c); for (const s of [-1, 1]) { OB.box(b, -1, 0.42, s * 0.75 - 0.18, 1, 0.48, s * 0.75 + 0.18, c); for (const x of [-0.8, 0.8]) OB.box(b, x - 0.05, 0, s * 0.4 - 0.05, x + 0.05, 0.75, s * 0.4 + 0.05, c); } });
  // the radio mast on Mt. Primate's summit (platform at 22 m)
  add('od_mast', { cols: [[0, 11, 0, 0.7, 11, 0.7, 'solid'], [0, 22.1, 0, 1.0, 0.1, 1.0, 'plat']], climb: 1 }, b => { odg(b, 'metal'); const c = [0.75, 0.75, 0.78], cr = [0.85, 0.2, 0.15];
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; OB.tube(b, [Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * 0.5, 22, Math.sin(a) * 0.5], 0.08, 0.06, 4, i ? c : cr); }
    for (let y = 2; y < 22; y += 2.5) { const r = 1.4 - y * 0.041; for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, a2 = (i + 1) / 3 * TAU; OB.tube(b, [Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a2) * r, y + 1.2, Math.sin(a2) * r], 0.04, 0.04, 3, c); } }
    OB.cyl(b, 0, 0, 21.95, 22.2, 1.0, 1.0, 8, [0.3, 0.3, 0.32], true); OB.tube(b, [0, 22, 0], [0, 27, 0], 0.07, 0.03, 4, c); odg(b, 'red'); OB.blob(b, 0, 27.1, 0, 0.2, 0.2, 0.2, [1, 0.1, 0.1], 1, 0, 3, 5); });
  // crashed bush plane
  add('od_plane', { cols: [[0, 1.1, 0, 1.3, 1.1, 5.5, 'solid'], [0, 1.25, 0.6, 6, 0.12, 1.1, 'plat']] }, b => {
    odg(b, 'paint'); const M = M4.mul(M4.trs([0, 1.1, 0], 0, 1), M4.rotXYZ(0.12, 0, 0.18)); OB.rbox(b, M, 1.1, 1.0, 5.2, [0.9, 0.85, 0.3]); OB.rbox(b, M4.mul(M, M4.trs([0, 0.2, 0.8], 0, 1)), 6.5, 0.1, 1.1, [0.85, 0.8, 0.28]);
    OB.rbox(b, M4.mul(M, M4.trs([0, 1.3, -4.6], 0, 1)), 0.08, 1.2, 0.7, [0.85, 0.2, 0.15]); OB.rbox(b, M4.mul(M, M4.trs([0, 0.4, -4.8], 0, 1)), 2.0, 0.08, 0.6, [0.85, 0.8, 0.28]);
    odg(b, 'glass'); OB.rbox(b, M4.mul(M, M4.trs([0, 0.95, 2.6], 0, 1)), 0.9, 0.45, 0.8, [0.3, 0.45, 0.5]); odg(b, 'metal'); OB.rbox(b, M4.mul(M, M4.mul(M4.trs([0, 0, 5.3], 0, 1), M4.rotXYZ(0, 0, 0.7))), 1.5, 0.1, 0.04, [0.2, 0.2, 0.2]); });
  // old mine entrance: timber frame in a pile of rock
  add('od_mine', { cols: [[-2.3, 1.8, -0.5, 1.1, 1.8, 1.6, 'solid'], [2.3, 1.8, -0.5, 1.1, 1.8, 1.6, 'solid'], [0, 4.0, -0.5, 3.4, 0.6, 1.6, 'plat']] }, b => {
    odg(b, 'stone'); OB.blob(b, -2.6, 1.6, -0.8, 1.8, 2.0, 1.9, [0.45, 0.42, 0.38], 3, 0.3); OB.blob(b, 2.6, 1.6, -0.8, 1.8, 2.1, 1.9, [0.42, 0.4, 0.37], 4, 0.3); OB.blob(b, 0, 4.2, -1.2, 3.6, 1.4, 2.2, [0.44, 0.41, 0.38], 5, 0.3);
    odg(b, 'wood'); for (const x of [-1.25, 1.25]) OB.box(b, x - 0.15, 0, 0.6, x + 0.15, 3.1, 0.9, [0.4, 0.28, 0.16]); OB.box(b, -1.6, 3.0, 0.55, 1.6, 3.35, 0.95, [0.4, 0.28, 0.16]);
    b.group('od_dark', { double: true, rough: 1 }); OB.box(b, -1.1, 0, 0.3, 1.1, 3.0, 0.5, [0.02, 0.02, 0.02]); odg(b, 'metal'); for (const x of [-0.45, 0.45]) OB.box(b, x - 0.04, 0.02, 0.5, x + 0.04, 0.08, 4, [0.35, 0.3, 0.28]); });
  // Skull Rock: a huge pale rock with eye sockets and a cave for a mouth (door on +z)
  add('od_skull', { cols: [[0, 6.5, -1, 8.5, 6.5, 7.5, 'solid'], [0, 13.4, -1, 5, 0.3, 4.5, 'plat']] }, b => {
    odg(b, 'stone'); OB.blob(b, 0, 8, -1, 10, 8.5, 9, [0.74, 0.7, 0.6], 21, 0.12, 7, 12); OB.blob(b, 0, 2.6, 4.5, 6.5, 3.0, 4.5, [0.68, 0.64, 0.55], 22, 0.15, 5, 9);
    b.group('od_dark', { double: true, rough: 1 }); for (const x of [-3.6, 3.6]) OB.blob(b, x, 9.5, 6.6, 2.4, 2.1, 1.6, [0.04, 0.035, 0.03], 3, 0.1, 4, 8); OB.blob(b, 0, 6.6, 7.6, 1.0, 1.3, 0.8, [0.04, 0.035, 0.03], 4, 0.1, 4, 6);
    OB.box(b, -1.5, 0, 8.6, 1.5, 3.0, 9.2, [0.03, 0.03, 0.03]); });
  // the wreck of the Salty Banana, half on the beach
  add('od_wreck', { cols: [[0, 1.0, 0, 2.6, 1.2, 8.5, 'solid'], [0, 2.4, -1, 2.4, 0.2, 6, 'plat']] }, b => {
    const M = M4.mul(M4.trs([0, 0.9, 0], 0, 1), M4.rotXYZ(0.08, 0, 0.32)); odg(b, 'wood'); const c = [0.42, 0.3, 0.2], d = [0.32, 0.22, 0.14];
    OB.rbox(b, M4.mul(M, M4.trs([0, -0.6, 0], 0, 1)), 1.2, 0.5, 8.5, d); for (const s of [-1, 1]) OB.rbox(b, M4.mul(M, M4.trs([s * 2.3, 0.6, 0], 0, 1)), 0.18, 1.6, 8.2, c);
    OB.rbox(b, M4.mul(M, M4.trs([0, 1.5, -1], 0, 1)), 2.3, 0.1, 6, [0.5, 0.38, 0.25]); OB.rbox(b, M4.mul(M, M4.mul(M4.trs([0, 1.7, 8], 0, 1), M4.rotXYZ(0.5, 0, 0))), 1.0, 0.8, 1.5, c);
    OB.tube(b, M4.xformP(M, [0, 1.5, 1]), M4.xformP(M, [0.6, 9, 1.4]), 0.2, 0.14, 6, d); OB.tube(b, M4.xformP(M, [-2.2, 6.5, 1.3]), M4.xformP(M, [2.6, 6.8, 1.3]), 0.1, 0.1, 5, d);
    odg(b, 'paint'); OB.rbox(b, M4.mul(M, M4.mul(M4.trs([0.2, 4.6, 1.4], 0, 1), M4.rotXYZ(0, 0, 0.1))), 2.0, 1.9, 0.03, [0.85, 0.8, 0.68]); });
  // Temple of the Golden Ape: five stepped tiers, stairs up the front (+z), a shrine on top, a doorway at the foot
  { const cols = []; const T = 5, hT = 2.6; for (let i = 0; i < T; i++) { const s = 15 - i * 2.8; cols.push([0, i * hT + hT / 2, 0, s, hT / 2, s, 'solid']); }
    for (let k = 0; k < 30; k++) { const y = (k + 1) * 0.433, z = 15.6 - k * 0.47; cols.push([0, y / 2, z, 2.2, y / 2, 0.24, 'plat']); }
    cols.push([0, 14.4, -0.2, 2.6, 1.4, 0.15, 'thin'], [-2.3, 14.4, 1.5, 0.15, 1.4, 1.8, 'thin'], [2.3, 14.4, 1.5, 0.15, 1.4, 1.8, 'thin'], [0, 16.2, 1.5, 2.7, 0.15, 2.0, 'plat']);
    add('od_temple', { cols, building: 'temple', climb: 1 }, b => { odg(b, 'stone');
      for (let i = 0; i < T; i++) { const s = 15 - i * 2.8, y0 = i * hT; OB.box(b, -s, y0, -s, s, y0 + hT, s, [0.5, 0.52, 0.42].map(v => v * (0.9 + (i % 2) * 0.08))); OB.box(b, -s - 0.15, y0 + hT - 0.3, -s - 0.15, s + 0.15, y0 + hT, s + 0.15, [0.44, 0.46, 0.36]); }
      for (let k = 0; k < 30; k++) { const y = (k + 1) * 0.433, z = 15.6 - k * 0.47; OB.box(b, -2.2, y - 0.433, z - 0.24, 2.2, y, z + 0.24, [0.56, 0.56, 0.48]); }
      for (const x of [-2.3, 2.3]) for (const z of [0.2, 2.8]) OB.box(b, x - 0.3, 13, z - 0.3, x + 0.3, 16, z + 0.3, [0.6, 0.58, 0.5]); OB.box(b, -2.7, 16, -0.4, 2.7, 16.4, 3.4, [0.52, 0.52, 0.44]); OB.box(b, -2.6, 13, -0.35, 2.6, 15.8, -0.05, [0.55, 0.55, 0.46]);
      b.group('od_dark', { double: true, rough: 1 }); OB.box(b, -1.3, 0, -15.1, 1.3, 2.4, -15.02, [0.03, 0.03, 0.02]);
      odg(b, 'gold'); OB.box(b, -0.5, 13, 1.0, 0.5, 13.9, 2.0, [0.9, 0.7, 0.25]);
      odg(b, 'leaf'); for (let i = 0; i < 26; i++) { const r = (k) => _hh(i * 7 + k, 99 + k); const side = Math.floor(r(1) * 4), tier = Math.floor(r(2) * 4), s = 15 - tier * 2.8 + 0.06, t = (r(3) - 0.5) * 2 * s, L = 1 + r(4) * 2.2, y1 = tier * hT + hT;
        const [x, z] = side === 0 ? [t, s] : side === 1 ? [t, -s] : side === 2 ? [s, t] : [-s, t]; if (side === 0 && Math.abs(t) < 2.6) continue; OB.box(b, x - 0.12, y1 - L, z - 0.12, x + 0.12, y1, z + 0.12, [0.2, 0.42, 0.15]); } }); }
  add('od_idol', {}, b => { odg(b, 'gold'); OB.blob(b, 0, 0.12, 0, 0.1, 0.12, 0.08, [1, 0.8, 0.3], 1, 0, 4, 6); OB.blob(b, 0, 0.29, 0, 0.07, 0.07, 0.07, [1, 0.8, 0.3], 2, 0, 4, 6); OB.blob(b, 0, 0.02, 0, 0.09, 0.03, 0.09, [0.9, 0.7, 0.25], 3, 0, 3, 6); });
  add('od_beacon', {}, b => { odg(b, 'beacon'); OB.cyl(b, 0, 0, 0, 0.7, 0, 0.5, 4, [1, 0.85, 0.3]); OB.cyl(b, 0, 0, 0.7, 1.4, 0.5, 0, 4, [1, 0.85, 0.3]); }, { noShadow: true });
  add('od_xmark', {}, b => { b.group('od_red', { double: true, rough: 0.9 }); OB.rbox(b, M4.trs([0, 0.03, 0], 0.785, 1), 0.12, 0.02, 1.0, [0.7, 0.08, 0.05]); OB.rbox(b, M4.trs([0, 0.03, 0], -0.785, 1), 0.12, 0.02, 1.0, [0.7, 0.08, 0.05]); }, { noShadow: true });
  add('od_chest', { cols: [[0, 0.35, 0, 0.6, 0.35, 0.4, 'plat']] }, b => { odg(b, 'wood'); OB.box(b, -0.6, 0, -0.4, 0.6, 0.55, 0.4, [0.45, 0.28, 0.14]); OB.cyl(b, 0, 0, 0.55, 0.72, 0.6, 0.6, 8, [0.42, 0.26, 0.13]);
    odg(b, 'gold'); for (const x of [-0.45, 0.45]) OB.box(b, x - 0.05, 0, -0.42, x + 0.05, 0.74, 0.42, [0.8, 0.62, 0.2]); OB.box(b, -0.08, 0.4, 0.4, 0.08, 0.58, 0.44, [0.9, 0.7, 0.25]); });
  // far-forest stand-ins (merged per cell, drawn instead of the trees beyond ~330 m)
  W.meshes.idol = W.meshes.od_idol;
  W.ffShapes = { pine: [[0, 1.2, 0, 10.6, 2.6, [0.15, 0.3, 0.19]]], oak: [[0, 3.2, 0, 7.6, 3.2, [0.25, 0.4, 0.16]]], dead: [], palm: [[0, 6.5, 0, 9.5, 2.4, [0.25, 0.45, 0.2]]], banyan: [[0, 5, 0, 15, 7, [0.22, 0.4, 0.18]]] };
}

// ---------------------------------------------------------------- placement
function genOutdoors(W) {
  buildOutdoorAssets(W); buildNewVehicles(W); buildAirVehicles(W); W.afterPlace = () => finishOutdoors(W);
  for (let i = W.world.places.length - 1; i >= 0; i--) if (W.world.places[i][0] === 'skyline') W.world.places.splice(i, 1);          // the old painted backdrop: there's a real world out there now
  const P = W.world.places, put = (aid, x, z, yaw, sc, meta, y) => { P.push([aid, x, y != null ? y : terrainH(x, z), z, (yaw || 0) * 180 / Math.PI, sc || 1, null, null, meta || null]); };
  const doorAt = (x, z, yaw, dz) => [x + Math.sin(yaw) * dz, z + Math.cos(yaw) * dz];
  W.wildDoors = []; W.wildPOI = []; W.viewpoints = []; W.chests = []; W.rentals = []; W.wildPeds = []; W.campfires = []; W.wildLights = []; W.lighthouses = [];
  const door = (x, z, yaw, dz, kind, name) => { const [dx, dzz] = doorAt(x, z, yaw, dz); W.wildDoors.push({ x: dx, z: dzz, yaw, kind, name }); };
  const poi = (id, name, x, z, icon, region, extra) => W.wildPOI.push({ id, name, x, z, icon, region, ...(extra || {}) });
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  // water's edge: walk from (x, z) toward (tx, tz) until the ground drops below the sea
  const shore = (x, z, tx, tz) => { const L = Math.hypot(tx - x, tz - z), n = Math.ceil(L / 2); for (let i = 0; i <= n; i++) { const qx = x + (tx - x) * i / n, qz = z + (tz - z) * i / n; if (terrainH(qx, qz) < W.seaY + 0.2) return [qx, qz]; } return [tx, tz]; };
  const clear = [];      // no trees here
  const keep = (x, z, r) => clear.push([x, z, r]);

  // ---- Highway's End: the lot where the causeway lands, a bait shop with a fuel canopy, a couple of parked cars
  put('od_shack', -1364, 189, Math.PI / 2); door(-1364, 189, Math.PI / 2, 3.9, 'shack', 'LAST STOP BAIT & GAS'); put('od_canopy', -1362, 167, Math.PI / 2);
  put('car_suv', -1338, 199, Math.PI, 1, { car: 1 }); put('cart', -1331, 200, Math.PI * 0.9, 1, { car: 1 }); put('car_sedan', -1326, 165, 0.2, 1, { car: 1 });
  W.wildLights.push([-1364 + 4.2, DECK_Y + 4.2, 189, 14, [1, 0.35, 0.2]]); poi('laststop', 'Last Stop Bait & Gas', -1364, 189, '⛽', 'wilds', { known: 1 }); keep(-1344, 181, 40);
  W.wildPeds.push({ at: [-1350, 178], peds: [{ x: -1352, z: 175, yaw: 1.2, act: 'phone', name: 'Road-tripper' }, { x: -1349, z: 177, yaw: -2, act: 'chat', name: 'Road-tripper' }] });
  // ---- Camp Kumbaya, on Lake Bonobo's north shore
  { const cx = -1005, cz = 70; put('od_tent0', cx - 12, cz - 9, 0.5); put('od_tent1', cx + 11, cz - 12, -0.4); put('od_tent2', cx - 6, cz + 13, 2.9); put('od_campfire', cx, cz); put('od_table', cx + 16, cz + 6, 0.3); put('od_log', cx - 3, cz - 4, 0.3, 0.6); put('od_log', cx + 4, cz + 3.5, 1.9, 0.6);
    W.campfires.push([cx, terrainH(cx, cz), cz]); W.wildLights.push([cx, terrainH(cx, cz) + 1.2, cz, 16, [1, 0.5, 0.18]]); keep(cx, cz, 30);
    const [bx, bz] = shore(-1060, 20, -1080, -80); put('airboat', bx - 2, bz - 7, 2.4, 1, { car: 1 }, W.seaY); put('od_table', bx + 4, bz + 6, 0.8); keep(bx, bz, 8);
    W.wildPeds.push({ at: [cx, cz], peds: [0, 1, 2, 3].map(i => ({ x: cx + Math.cos(i * 1.6) * 2.6, z: cz + Math.sin(i * 1.6) * 2.6, yaw: Math.atan2(-Math.cos(i * 1.6), -Math.sin(i * 1.6)), act: i === 1 ? 'phone' : 'chat', name: ['Scout Leader Deb', 'Hiker', 'Camper', 'Hiker'][i], shirt: ['#3a6a3a', '#c8622a', '#2a4a8a', '#d8b040'][i] })) });
    poi('camp', 'Camp Kumbaya', cx, cz, '⛺', 'wilds'); }
  // ---- Ranger station + fire lookout below Howler Peak
  { const x = -1166, z = 420, yaw = face(x, z, -1205, 398); put('od_ranger', x, z, yaw); door(x, z, yaw, 3.6, 'ranger', 'RANGER STATION'); put('od_lookout', -1182, 432, 0.3); keep(-1172, 424, 24);
    put('car_suv', -1150, 404, 2.2, 1, { car: 1 }); const ly = terrainH(-1182, 432);
    W.viewpoints.push({ id: 'lookout', name: 'Howler Peak Lookout', x: -1182, y: ly + 14.3, z: 432, reveals: ['ranger', 'hermit', 'camp', 'laststop', 'crash'] });
    W.wildLights.push([x + Math.sin(yaw) * 4.2, terrainH(x, z) + 2.9, z + Math.cos(yaw) * 4.2, 12, [1, 0.8, 0.5]]);
    W.wildPeds.push({ at: [x, z], peds: [{ x: x + Math.sin(yaw) * 6 + 1.5, z: z + Math.cos(yaw) * 6, yaw, act: 'idle', name: 'Ranger Rhonda', shirt: '#4a5a32', pants: '#3a3226' }] });
    poi('ranger', 'Ranger Station', x, z, '⌂', 'wilds'); }
  // ---- the hermit's hut, at the end of the west road
  { const x = -1618, z = 198, yaw = face(x, z, -1600, 198); put('od_cabin', x, z, yaw); door(x, z, yaw, 3.6, 'hermit', "HERMIT'S HUT"); keep(x, z, 16); put('od_log', x + 4, z - 7, 0.4); put('od_boulder1', x - 8, z + 9, 1, 0.8);
    W.wildLights.push([x + Math.sin(yaw) * 4.2, terrainH(x, z) + 2.9, z + Math.cos(yaw) * 4.2, 10, [1, 0.7, 0.4]]); put('goldbanana', x + 0.3, z - 0.4, 0, 1.4, null, terrainH(x, z) + 4.7); poi('hermit', "Hermit's Hut", x, z, '⌂', 'wilds'); }
  // ---- the old banana mine on Mt. Primate
  { const x = -1400, z = -204, yaw = face(x, z, -1430, -195); put('od_mine', x, z, yaw); door(x, z, yaw, 0.9, 'mine', 'OLD BANANA MINE'); keep(x, z, 14); poi('mine', 'Old Banana Mine', x, z, '⛏', 'wilds'); }
  // ---- the summit: a radio mast you can climb; the view from the top syncs the whole range
  { const x = -1484, z = -294, y = terrainH(x, z); put('od_mast', x, z, 0.4); keep(x, z, 16); put('goldbanana', x + 3, z + 2, 0, 1.4, null, y + 0.5);
    W.viewpoints.push({ id: 'summit', name: 'Mt. Primate Summit', x, y: y + 22.4, z, reveals: ['laststop', 'camp', 'mine', 'summit', 'crash', 'strait', 'hermit', 'ranger'] }); poi('summit', 'Mt. Primate Summit', x, z, '▲', 'wilds'); }
  // ---- a crashed bush plane in the southern forest (its cargo's still aboard)
  { const x = -1294, z = -434; put('od_plane', x, z, 0.6); keep(x, z, 20); put('od_chest', x + 7, z + 6, 2.2); W.chests.push({ id: 'crash', x: x + 7, z: z + 6, cash: 2400, items: ['laptop', 'briefcase'], name: 'the plane\'s cargo' });
    put('goldbanana', x - 1, z, 0, 1.4, null, terrainH(x, z) + 3.2); poi('crash', 'Crash Site', x, z, '✈', 'wilds'); }
  // ---- Strait Beach: a pier and a boat rental across from the city
  { const [sx, sz] = shore(-770, 95, -640, 95); put('pier', sx + 10, sz, Math.PI / 2, 1, null, 0); put('stall', -768, 102, Math.PI / 2); keep(-760, 95, 22);
    W.rentals.push({ id: 'strait', name: 'Strait Beach Boat Rental', x: -766, z: 100, spawn: [sx + 25, sz + 4], yaw: Math.PI / 2 });
    W.wildPeds.push({ at: [-766, 100], peds: [{ x: -765, z: 104, yaw: -Math.PI / 2, act: 'idle', name: 'Boat Rental Guy', shirt: '#f2c23c' }, { x: sx + 16, z: sz + 1.6, yaw: Math.PI / 2, act: 'idle', name: 'Fisherman', shirt: '#5a7a8a' }] });
    poi('strait', 'Strait Beach Boat Rental', -766, 100, '⛵', 'wilds'); }
  // ---- Lighthouse Key
  { const x = 1458, z = 168, yaw = face(x, z, 1440, 158); put('od_lighthouse', x, z, yaw); door(x, z, yaw, 3.3, 'lighthouse', 'LIGHTHOUSE'); keep(x, z, 14); const y = terrainH(x, z);
    W.lighthouses.push([x, y + 25.7, z]); W.wildLights.push([x, y + 25.7, z, 26, [1, 0.9, 0.6]]);
    W.viewpoints.push({ id: 'lighthouse', name: 'Lighthouse Gallery', x: x + 2.4, y: y + 24.4, z, reveals: ['lighthouse', 'cottage', 'cay', 'temple', 'skullrock', 'wreck', 'gull'] });
    put('goldbanana', x - 2.6, z + 1.0, 0, 1.4, null, y + 24.45);
    const cx2 = 1420, cz2 = 222, y2 = face(cx2, cz2, 1372, 196); put('od_cottage', cx2, cz2, y2); door(cx2, cz2, y2, 3.6, 'cottage', "KEEPER'S COTTAGE"); keep(cx2, cz2, 14);
    W.wildPeds.push({ at: [cx2, cz2], peds: [{ x: cx2 + Math.sin(y2) * 6, z: cz2 + Math.cos(y2) * 6, yaw: y2, act: 'idle', name: 'Keeper Morgan', shirt: '#22325a' }] });
    poi('lighthouse', 'Lighthouse', x, z, '☼', 'lighthouse'); poi('cottage', "Keeper's Cottage", cx2, cz2, '⌂', 'lighthouse'); }
  // ---- Skull Key
  { const x = 288, z = -1452, yaw = face(x, z, 250, -1420); put('od_skull', x, z, yaw); door(x, z, yaw, 9.6, 'cave', 'SKULL ROCK'); keep(x, z, 20);
    put('od_wreck', 172, -1462, 1.25); put('od_chest', 186, -1446, 0.4); W.chests.push({ id: 'wreck', x: 186, z: -1446, cash: 1800, items: ['watch', 'jewelbox'], name: "the Salty Banana's strongbox" }); keep(176, -1456, 16);
    put('goldbanana', 172.4, -1461, 0, 1.4, null, terrainH(172, -1462) + 8.5);
    let dx = 222, dz = -1466; for (let k = 0; k < 20 && terrainH(dx, dz) < 0.8; k++) { dx += 1.5; dz += 3; } W.digSpot = { x: dx, z: dz, y: terrainH(dx, dz) }; keep(dx, dz, 5);
    poi('skullrock', 'Skull Rock', x, z, '☠', 'skull'); poi('wreck', 'Wreck of the Salty Banana', 176, -1456, '⚓', 'skull'); }
  // ---- Ruins Isle: the Temple of the Golden Ape, and a little pier on the west beach
  { const x = 792, z = -402, yaw = -Math.PI / 2; put('od_temple', x, z, yaw); door(x, z, yaw + Math.PI, 15.3, 'temple', 'TEMPLE OF THE GOLDEN APE'); keep(x, z, 26); const y = terrainH(x, z);
    put('goldbanana', x + 1.5, z, 0, 1.4, null, y + 13.4);
    W.viewpoints.push({ id: 'temple', name: 'Temple Summit', x: x - 1.5, y: y + 16.5, z, reveals: ['temple', 'cay', 'gull', 'lighthouse'] });
    const [sx, sz] = shore(716, -398, 640, -398); put('pier', sx - 8, sz, Math.PI / 2, 1, null, 0); keep(716, -398, 12);
    W.rentals.push({ id: 'ruins', name: 'Ruins Isle Pier', x: sx + 2, z: sz + 3, spawn: [sx - 22, sz + 4], yaw: -Math.PI / 2, free: 1 });
    poi('temple', 'Temple of the Golden Ape', x, z, '△', 'ruins'); }
  // ---- Coconut Cay: palms, a hammock, a chest
  { const x = 652, z = 468; put('hammock', x, z, 0.3); put('od_chest', x + 3, z - 2, 1.1); W.chests.push({ id: 'cay', x: x + 3, z: z - 2, cash: 900, items: ['handbag'], name: 'a castaway\'s chest' }); keep(x, z, 4);
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, r = 9 + (i % 3) * 5; put('palm', x + Math.cos(a) * r, z + Math.sin(a) * r * 0.8, a * 2, 0.9 + (i % 4) * 0.08, { wt: 'palm' }); }
    put('goldbanana', x, z, 0, 1.4, null, terrainH(x, z) + 1.1); poi('cay', 'Coconut Cay', x, z, '🌴', 'cay'); }
  // ---- Gull Rock: a message in a bottle up top
  { const x = -282, z = -768; for (let i = 0; i < 7; i++) { const a = i * 0.9; put('od_boulder' + (i % 2), x + Math.cos(a) * (8 + i * 1.3), z + Math.sin(a) * (7 + i), a, 1.2 + (i % 3) * 0.5); }
    put('goldbanana', x, z, 0, 1.4, null, terrainH(x, z) + 0.4); poi('gull', 'Gull Rock', x, z, '✶', 'gull'); }
  // the city's own beach pier rents boats too
  { const pier = W.world.places.find(r => r[0] === 'pier'); if (pier) { const yaw = pier[4] * Math.PI / 180; W.rentals.push({ id: 'city', name: 'Sunburn Beach Boat Rental', x: pier[1] - Math.sin(yaw) * 11, z: pier[3] - Math.cos(yaw) * 11, spawn: [pier[1] + Math.sin(yaw) * 16 + Math.cos(yaw) * 5, pier[3] + Math.cos(yaw) * 16 - Math.sin(yaw) * 5], yaw }); poi('cityboats', 'Sunburn Beach Boat Rental', pier[1], pier[3], '⛵', 'city', { known: 1 }); } }

  genBay(W, put, door, poi, keep, shore, face);          // Banana Bay (bay.js)
  placeAirVehicles(W, poi, keep);          /* aircraft, subs and the airfield (aircraft.js) */
  placeNewVehicles(W); for (const r of W.world.places) if (r[8] && r[8].car && r[0].startsWith('veh_') && Math.max(Math.abs(r[1]), Math.abs(r[3])) > 540) keep(r[1], r[3], 6);          // the twenty new vehicles (vehicles2.js)
  // ---- vegetation: forests (pines up high, oaks and the odd banyan lower, palms on the beaches), bushes, boulders, grass, logs
  const near = (x, z) => { for (const c of clear) if (Math.hypot(x - c[0], z - c[1]) < c[2]) return true; return false; };
  const slope = (x, z) => Math.hypot(terrainH(x + 2, z) - terrainH(x - 2, z), terrainH(x, z + 2) - terrainH(x, z - 2)) / 4;
  const ok = (x, z, h) => h > 0.9 && !near(x, z) && roadAt(x, z)[0] > 8.5 && !(inBayBox(x, z, 0) && Math.max(Math.abs(x) - 540, -z - 540, z - 540) < 30) && !(x > -1335 && Math.abs(z - 180) < 18) && !(x < -1305 && x > -1382 && z > 150 && z < 212);
  const regions = [[WILD.box[0] - 40, WILD.box[1] + 40, WILD.box[2] - 40, WILD.box[3] + 40, 'wild'], [BAY.box[0] - 30, BAY.box[1] + 30, BAY.box[2] + 50, BAY.box[3] + 40, 'bay'], ...ISLANDS.map(I => [I.x - I.rx * 1.3, I.x + I.rx * 1.3, I.z - I.rz * 1.3, I.z + I.rz * 1.3, I.id])];
  for (const [x0, x1, z0, z1, rid] of regions) {
    if (rid === 'gull' || rid === 'cay') continue;
    const step = 11; for (let gx = x0; gx < x1; gx += step) for (let gz = z0; gz < z1; gz += step) {
      const r1 = _hh(Math.round(gx), Math.round(gz)), r2 = _hh(Math.round(gz) + 7, Math.round(gx) - 3), r3 = _hh(Math.round(gx) * 3 + 1, Math.round(gz) * 5 + 2);
      const x = gx + (r1 - 0.5) * 9, z = gz + (r2 - 0.5) * 9, h = terrainH(x, z); if (!ok(x, z, h) || h > 132) continue; const s = slope(x, z); if (s > 0.85) continue;
      const forest = sstep(-0.25, 0.35, fbm(x / 260 + 5, z / 260 - 2, 3)); let p = (0.1 + 0.72 * forest) * (h > 100 ? 0.45 : 1); if (rid === 'ruins') p = 0.62; if (rid === 'lighthouse') p *= 0.55; if (rid === 'skull') p *= 0.5; if (r3 > p) continue;
      const yaw = r1 * TAU, sc = 0.78 + r2 * 0.55; let aid;
      if (rid === 'bay') { const q = _hh(Math.round(x * 3), Math.round(z * 3)); aid = h < 2.4 || q < 0.16 ? 'palm' : h > 58 ? 'od_pine' + Math.floor(r2 * 3) : q < 0.42 ? 'tree_banyan' : q < 0.7 ? 'od_oak' + (q < 0.56 ? 0 : 1) : q < 0.82 ? 'palm' : 'od_banana' + Math.floor(r2 * 3); }
      else if ((h < 4.5 && (rid !== 'wild' || wildCoast(x, z) > -110)) || rid === 'skull' || (rid === 'ruins' && r2 < 0.5)) aid = rid === 'skull' && r2 < 0.3 ? 'od_dead' : 'palm';
      else if (rid === 'ruins') aid = r2 < 0.8 ? 'tree_banyan' : 'od_oak0';
      else if (h > 104) aid = 'od_pine_snow'; else if (h > 62) aid = 'od_pine' + Math.floor(r2 * 3);
      else { const q = _hh(Math.round(x * 3), Math.round(z * 3)); aid = q < 0.56 ? 'od_pine' + Math.floor(r2 * 3) : q < 0.9 ? 'od_oak' + (q < 0.73 ? 0 : 1) : q < 0.95 ? 'od_dead' : 'tree_banyan'; }
      put(aid, x, z, yaw, aid === 'tree_banyan' ? 0.7 + r2 * 0.3 : sc, { wt: aid === 'palm' ? 'palm' : aid === 'tree_banyan' ? 'banyan' : W.assets[aid].wt }); if (rid === 'bay' && r3 < p * 0.6) put('od_fern' + (r1 < 0.5 ? 0 : 1), x + 2.2, z - 1.6, r2 * TAU, 0.9 + r1 * 0.6); }
    for (let gx = x0; gx < x1; gx += 9) for (let gz = z0; gz < z1; gz += 9) { const r1 = _hh(Math.round(gx) + 11, Math.round(gz) - 5), r2 = _hh(Math.round(gz) * 7, Math.round(gx) + 1);
      const x = gx + (r1 - 0.5) * 7, z = gz + (r2 - 0.5) * 7, h = terrainH(x, z); if (!ok(x, z, h) || h > 110) continue; const k = _hh(Math.round(x), Math.round(z) + 77);
      if (rid === 'bay' && k < 0.16 && h > 1.5) put(k < 0.07 ? 'od_fern' + (r1 < 0.5 ? 0 : 1) : 'od_flowers' + Math.floor(r2 * 4), x, z, r1 * TAU, 0.8 + r2 * 0.6);
      else if (k < 0.12) put('bush', x, z, r1 * TAU, 0.8 + r2 * 0.7); else if (k < 0.16 && h > 1.5 && h < 60) put('od_flowers' + Math.floor(r2 * 4), x, z, r1 * TAU, 0.8 + r2 * 0.5); else if (k < 0.2 && h < 60) put('grass_clump', x, z, r2 * TAU, 0.8 + r1 * 0.5); else if (k < 0.215) put('od_boulder' + (r1 < 0.5 ? 0 : 1), x, z, r1 * TAU, 0.6 + r2 * 1.6); else if (k < 0.222) put('od_log', x, z, r2 * TAU, 0.8 + r1 * 0.4);
      else if (k > 0.96 && h > 0.2 && h < 1.6) put('od_reeds', x, z, r1 * TAU, 0.8 + r2 * 0.6); }
  }
  natureCity(W, put);          // the city's own trees, flowers and reeds (bay.js)
}

// after the statics exist: mark the trees, build one merged far-forest mesh per render cell
function finishOutdoors(W) {
  for (const s of W.statics) if (s.meta && s.meta.wt) { s.wt = s.meta.wt; s.lim = 480 * 480; }
  let n = 0; for (const cell of W.cells.values()) { const trees = cell.items.filter(s => s.wt); if (trees.length < 4) continue;
    const b = new MeshBuilder(); b.group('od_leaf', { double: true, rough: 0.85 }); let ymin = 1e9, ymax = -1e9;
    for (const s of trees) for (const q of W.ffShapes[s.wt] || []) { const sc = s.scale; OB.cyl(b, s.x + q[0], s.z + q[2], s.y + q[1] * sc, s.y + q[3] * sc, q[4] * sc, 0.2 * sc, 5, q[5], false); ymin = Math.min(ymin, s.y); ymax = Math.max(ymax, s.y + q[3] * sc); }
    if (!b.nv) continue; cell.ff = b.build(W.R, '_ff' + (n++), { icap: 1 }); cell.ff.noShadow = true; cell.fy = (ymin + ymax) / 2; cell.fr = Math.hypot(cell.r, (ymax - ymin) / 2); }
}

// ---------------------------------------------------------------- interiors for the outdoor buildings
Object.assign(IMATS, { stone: { rough: 0.95 }, rock: { rough: 1 }, fire: { rough: 0.5, em: [1, 0.45, 0.12, 4] }, dark: { rough: 1 } });
Object.assign(LOOT_POOL, { shack: ['cash', 'donut', 'phone', 'banana'], ranger: ['laptop', 'briefcase', 'phone', 'cash'], cabin: ['cash', 'watch', 'banana', 'coconut'], hermit: ['jewelbox', 'watch', 'cash', 'coconut'],
  cottage: ['watch', 'laptop', 'cash', 'jewelbox'], lighthouse: ['phone', 'cash'], mine: ['cash', 'cashbag'], cave: ['jewelbox', 'watch', 'cashbag'], temple: ['jewelbox', 'trophy'] });
const G = () => window.game;
const wildOnce = (id) => !(G().wild && G().wild.state.once[id]);
Object.assign(GEN, {
  shack(ib, rng, door) { const W = 10, D = 7, H = 3.2; ib.room(W, D, H, { wall: [0.72, 0.66, 0.54], floor: [0.5, 0.46, 0.4] }); furn.counter(ib, -4.2, -1.6, D - 2.0, 1.05, [0.45, 0.3, 0.2]); ib.act('till', -2.9, D - 3.0, 1.6, { dur: 2.2 });
    counterStaff(ib, -2.9, D - 1.3, { name: 'Bait Shop Barb', shirt: '#7a5a3a' }); for (let k = 0; k < 2; k++) furn.shelf(ib, 1.5 + k * 1.8, D / 2 - 0.6, 4, rng, false); furn.fridge(ib, 4.2, D - 0.6, 1.4);
    ib.box('metal', 3.4, 0, 0.6, 4.6, 0.9, 1.6, [0.3, 0.45, 0.5], true); ib.box('screen', 3.5, 0.9, 0.7, 4.5, 0.95, 1.5, [0.2, 0.5, 0.6]);           // the bait tank
    lootSome(ib, rng, 'shack', [[-3.4, 1.07, D - 2.0], [1.5, 0.9, 2.0], [3.3, 0.9, 2.0]]); ib.act('exit', 0, 0.9, 1.4); },
  ranger(ib, rng, door) { const W = 8, D = 6, H = 3; ib.room(W, D, H, { wall: [0.5, 0.4, 0.28], floor: [0.42, 0.32, 0.22], lightC: [1, 0.85, 0.6] }); furn.desk(ib, -2, 3.5, rng); ib.act('desk', -2, 2.6, 1.4);
    ib.box('wood', -3.8, 1.2, D - 0.15, -0.6, 2.6, D - 0.05, [0.8, 0.75, 0.55]); ib.box('screen', 2.4, 0.8, D - 0.6, 3.6, 1.2, D - 0.3, [0.2, 0.5, 0.25]);           // trail map, radio
    ib.box('metal', 2.8, 0, 0.5, 3.8, 1.3, 1.2, [0.25, 0.28, 0.22], true); ib.act('safe', 3.3, 1.8, 1.3, { dur: 3.5 }); furn.bed(ib, 2.6, 4.2, [0.4, 0.5, 0.35]);
    ib.peds.push({ x: 1.0, z: 2.0, yaw: 0, guard: true, patrol: [[1, 2], [1, 4.5], [-2.5, 4.5], [-2.5, 2]], name: 'Ranger' }); lootSome(ib, rng, 'ranger', [[-2, 0.78, 3.5], [2.6, 0.6, 4.2]]); ib.act('exit', 0, 0.9, 1.4); },
  hermit(ib, rng, door) { const W = 8, D = 6, H = 2.9; ib.room(W, D, H, { wall: [0.45, 0.32, 0.2], floor: [0.35, 0.26, 0.18], lightC: [1, 0.7, 0.4] });
    ib.box('stone', 2.6, 0, D - 0.9, 3.8, 1.4, D - 0.1, [0.4, 0.38, 0.35], true); ib.box('fire', 2.9, 0.1, D - 0.7, 3.5, 0.5, D - 0.4, [1, 0.5, 0.2]); ib.light(3.2, 0.9, D - 1.2, 6, [1, 0.55, 0.25]);
    furn.bed(ib, -2.8, 4.4, [0.5, 0.35, 0.25]); furn.table(ib, 0, 2.6, 1.2, 0.8); furn.chair(ib, 0.8, 2.6); for (let i = 0; i < 6; i++) ib.box('wood', -3.8 + i * 0.5, 0, 0.4, -3.45 + i * 0.5, 0.5 + rng() * 0.8, 0.9, [0.5 + rng() * 0.2, 0.4, 0.25], true);
    ib.peds.push({ x: -0.6, z: 2.6, yaw: 1.4, act: 'idle', name: 'Old Man Jenkins', shirt: '#6a5a3a', pants: '#3a3226' }); ib.act('crate', -3.0, 1.5, 1.3, { dur: 2.2 });
    lootSome(ib, rng, 'hermit', [[0, 0.8, 2.6], [-2.8, 0.6, 4.4]]); ib.act('exit', 0, 0.9, 1.4); },
  cottage(ib, rng, door) { const W = 8, D = 6, H = 2.9; ib.room(W, D, H, pal(rng, 'house')); furn.sofa(ib, 2, 3.8, 2.2, [0.3, 0.4, 0.6], 1); furn.table(ib, -2.4, 2.4, 1.2, 0.8); furn.chair(ib, -3, 2.4); furn.bed(ib, -2.6, 4.6, [0.6, 0.7, 0.85]);
    ib.box('wood', 2.8, 0, 0.4, 3.8, 1.6, 0.9, [0.4, 0.28, 0.18], true);
    // the keeper's logbook: a page torn from an old chart
    if (wildOnce('logbook')) ib.act('custom', -2.4, 2.4, 1.4, { text: "read the keeper's logbook", fn: () => G().wild.findMap() });
    lootSome(ib, rng, 'cottage', [[-2.4, 0.8, 2.4], [3.3, 1.65, 0.65]]); ib.act('exit', 0, 0.9, 1.4); },
  lighthouse(ib, rng, door) { const W = 5, D = 5, H = 4; ib.room(W, D, H, { wall: [0.92, 0.9, 0.86], floor: [0.5, 0.48, 0.45] }); for (let i = 0; i < 8; i++) ib.box('metal', 0.6 + i * 0.25, i * 0.45, D - 1.6, 1.3 + i * 0.25, i * 0.45 + 0.08, D - 0.6, [0.3, 0.3, 0.32], 'plat');
    ib.act('custom', 2, D - 1.1, 1.5, { text: 'climb the stairs to the gallery', repeat: 1, fn: (I) => G().wild.toGallery(I) }); lootSome(ib, rng, 'lighthouse', [[-1.6, 0.1, 3]]); ib.act('exit', 0, 0.9, 1.4); },
  mine(ib, rng, door) { const W = 5, D = 34, H = 3.4; ib.room(W, D, H, { wall: [0.36, 0.33, 0.3], floor: [0.3, 0.27, 0.24], ceil: [0.3, 0.28, 0.25], lightC: [1, 0.7, 0.35] });
    ib.lights.length = 0; ib.boxes.lamp = []; for (let z = 4; z < D; z += 7) { ib.light(1.9, 2.4, z, 7, [1, 0.62, 0.28]); for (const x of [-2.3, 2.3]) ib.box('wood', x - 0.15, 0, z - 0.15, x + 0.15, H, z + 0.15, [0.42, 0.3, 0.18], true); ib.box('wood', -2.5, H - 0.3, z - 0.15, 2.5, H, z + 0.15, [0.42, 0.3, 0.18]); }
    for (const x of [-0.45, 0.45]) ib.box('metal', x - 0.04, 0, 1, x + 0.04, 0.06, D - 1, [0.35, 0.3, 0.28]); ib.box('metal', -0.6, 0.1, 18, 0.6, 1.0, 19.6, [0.3, 0.27, 0.25], true);
    for (let i = 0; i < 3; i++) ib.box('wood', -2.0, 0, 8 + i * 8, -1.2, 0.8, 8.8 + i * 8, [0.5, 0.36, 0.2], true); ib.act('crate', -1.6, 10.5, 1.4, { dur: 2.2 }); ib.act('crate', -1.6, 26.5, 1.4, { dur: 2.2 });
    if (wildOnce('vein')) { ib.box('gold', 2.2, 0.8, D - 3, 2.5, 2.2, D - 1.6, [1, 0.8, 0.3]); ib.act('custom', 1.4, D - 2.3, 1.5, { text: 'hold to chip out the gold vein', dur: 3, fn: () => G().wild.goldVein() }); }
    lootSome(ib, rng, 'mine', [[-1.6, 0.85, 16.4], [1.5, 0.05, 22]]); ib.act('exit', 0, 0.9, 1.4); },
  cave(ib, rng, door) { const W = 14, D = 16, H = 6; ib.room(W, D, H, { wall: [0.35, 0.33, 0.3], floor: [0.42, 0.38, 0.3], ceil: [0.3, 0.28, 0.26], lightC: [0.9, 0.7, 0.45] });
    ib.lights.length = 0; ib.boxes.lamp = []; ib.light(-4, 2.5, 6, 10, [1, 0.6, 0.3]); ib.light(4, 2.5, 12, 10, [1, 0.6, 0.3]); ib.box('screen', -6.5, 0.01, 8, -1.5, 0.05, 14, [0.1, 0.25, 0.3]);       // a black pool
    for (let i = 0; i < 7; i++) ib.box('rock', -7 + rng() * 12, 0, 2 + rng() * 12, -6 + rng() * 12 + 1.2, 0.6 + rng() * 2.5, 3 + rng() * 12, [0.36, 0.34, 0.3], true);
    for (let i = 0; i < 4; i++) ib.box('wood', 3 + (i % 2) * 1.1, 0, 2 + Math.floor(i / 2) * 1.1, 3.9 + (i % 2) * 1.1, 0.9, 2.9 + Math.floor(i / 2) * 1.1, [0.45, 0.3, 0.18], true);
    ib.box('trim', 1.5, 0, D - 1.2, 2.4, 0.15, D - 0.5, [0.9, 0.88, 0.8]); ib.box('trim', 1.8, 0.15, D - 1.0, 2.1, 0.4, D - 0.7, [0.9, 0.88, 0.8]);          // what's left of the last visitor
    if (wildOnce('smuggler')) { ib.box('wood', 4.4, 0, D - 2.2, 5.8, 0.8, D - 1.2, [0.45, 0.28, 0.14], true); ib.box('gold', 4.4, 0.8, D - 2.2, 5.8, 0.95, D - 1.2, [0.9, 0.7, 0.25]);
      ib.act('custom', 5.1, D - 3.0, 1.5, { text: "hold to open the smuggler's chest", dur: 2.5, fn: () => G().wild.openChest({ id: 'smuggler', cash: 3500, items: ['jewelbox', 'watch', 'watch'], name: "the smuggler's chest" }) }); }
    lootSome(ib, rng, 'cave', [[3.5, 0.95, 2.5], [-3, 0.05, 4]]); ib.act('exit', 0, 0.9, 1.4); },
  temple(ib, rng, door) { const W = 12, D = 18, H = 7; ib.room(W, D, H, { wall: [0.45, 0.46, 0.38], floor: [0.4, 0.4, 0.34], ceil: [0.35, 0.36, 0.3], lightC: [1, 0.75, 0.45] });
    ib.lights.length = 0; ib.boxes.lamp = []; for (const z of [5, 11]) for (const x of [-4.5, 4.5]) { ib.light(x, 2.6, z, 9, [1, 0.6, 0.25]); ib.box('stone', x - 0.6, 0, z - 0.6, x + 0.6, H, z + 0.6, [0.5, 0.5, 0.42], true); ib.box('fire', x - 0.2, 2.3, z - 0.75, x + 0.2, 2.7, z - 0.6, [1, 0.5, 0.2]); }
    ib.box('stone', -2, 0, D - 3.5, 2, 0.5, D - 0.5, [0.5, 0.5, 0.42], 'plat'); ib.box('stone', -0.5, 0.5, D - 2.4, 0.5, 1.3, D - 1.6, [0.55, 0.55, 0.46], true);
    if (wildOnce('idol')) { ib.prop('od_idol', 0, 1.3, D - 2, Math.PI, 2.2); ib.act('custom', 0, D - 4.0, 1.6, { text: 'take the Golden Idol', fn: (I) => G().wild.takeIdol(I) }); }
    lootSome(ib, rng, 'temple', [[-4.5, 0.05, 8], [4.5, 0.05, 14]]); ib.act('exit', 0, 0.9, 1.4); },
});

// ---------------------------------------------------------------- the Wild system (in play)
class Wild {
  constructor(g) { this.g = g; const W = g.W; this.W = W; this.t = 0; this.pedT = 0; this.discT = 0; this.region = null;
    this.state = { synced: {}, seen: {}, once: {}, chests: {}, map: false, dug: false };
    this.rangers = 0; this.boats = []; this.idolRun = null; this.syncCam = null;
    // wildlife
    const N = g.npcs, add = (k, x, z, n, r) => { for (let i = 0; i < n; i++) { const rt = W.rigTypes[k]; if (!rt) return; const a = new NPC(g, rt, 'wild'); a.faction = k; a.wander = true;
      a.home = [x + (Math.random() - 0.5) * r, z + (Math.random() - 0.5) * r]; a.pos = [a.home[0], terrainH(a.home[0], a.home[1]), a.home[1]]; N.tintAnimal(a); N.animals.push(a); } };
    add('gator', -1012, -20, 2, 18); add('gator', -1150, -150, 1, 10); add('gator', -930, -300, 1, 12); add('raccoon', -1000, 20, 2, 30); add('raccoon', -1600, 210, 1, 20); add('raccoon', -1380, 190, 1, 20);
    add('seagull', 1430, 150, 3, 40); add('seagull', 220, -1460, 3, 40); add('seagull', -282, -768, 4, 20); add('seagull', 652, 468, 2, 20); add('iguana', 780, -420, 4, 40); add('dog', -1160, 414, 1, 8);
    add('seagull', -64, 1236, 3, 40); add('seagull', -190, 1166, 2, 30); add('iguana', -330, 980, 3, 70); add('raccoon', -140, 790, 2, 24); add('dog', -150, 772, 1, 8); add('gator', -300, 1100, 1, 14); }
  inWild(p) { return Math.abs(p[0]) > 565 || Math.abs(p[2]) > 565; }
  // ---------------------------------------------------------------- frame
  update(dt, input) { const g = this.g, p = g.player, W = this.W; this.t += dt; if (g.interiors && g.interiors.inside) { this.updateIdol(dt); return; }
    const pp = p.pos;
    // discover places by going there
    this.discT -= dt; if (this.discT <= 0) { this.discT = 0.5; for (const q of W.wildPOI) if (!q.known && !this.state.seen[q.id] && Math.hypot(q.x - pp[0], q.z - pp[2]) < 45) { this.state.seen[q.id] = 1; g.ui.toast(`Discovered: ${q.name}`, 3); g.skills.addXp(40); g.audio.play('uiopen'); g.systems.stats['places discovered'] = (g.systems.stats['places discovered'] || 0) + 1; } }
    // hikers, rangers, keepers: put them back when you come near
    this.pedT -= dt; if (this.pedT <= 0) { this.pedT = 1; for (const grp of W.wildPeds) { const d = Math.hypot(grp.at[0] - pp[0], grp.at[1] - pp[2]);
      if (d < 130 && !(grp.live && grp.live.some(n => g.npcs.peds.includes(n)))) grp.live = grp.peds.map(q => { const n = g.interiors.makePed([q.x, terrainH(q.x, q.z), q.z], q.yaw, q); n.indoor = false; n.wildPed = true; return n; }); } }
    this.updateIdol(dt); this.updateSync(dt); }
  // ---------------------------------------------------------------- prompts (E)
  prompt(input, act) { const g = this.g, p = g.player, ui = g.ui, S = g.systems, pp = p.pos, W = this.W; if (p.vehicle) return false;
    for (const v of W.viewpoints) if (!this.state.synced[v.id] && Math.hypot(v.x - pp[0], v.z - pp[2]) < 2.6 && Math.abs(v.y - pp[1]) < 1.8) { ui.setPrompt({ key: 'E', text: `sync viewpoint · ${v.name}` }); if (act) this.sync(v); return true; }
    for (const c of W.chests) if (!this.state.chests[c.id] && Math.hypot(c.x - pp[0], c.z - pp[2]) < 2.0) { ui.setPrompt({ key: 'E', text: `hold to pry open ${c.name}${this.holdT ? '… ' + Math.round(this.holdT / 1.6 * 100) + '%' : ''}` });
      if (input.interactHeld) { this.holdT = (this.holdT || 0) + g.frameDt; if (this.holdT >= 1.6) { this.holdT = 0; this.openChest(c); } } else this.holdT = 0; return true; }
    const D = W.digSpot; if (D && this.state.map && !this.state.dug && Math.hypot(D.x - pp[0], D.z - pp[2]) < 2.2) { ui.setPrompt({ key: 'E', text: `hold to dig where X marks the spot${this.digT ? '… ' + Math.round(this.digT / 3 * 100) + '%' : ''}` });
      if (input.interactHeld) { this.digT = (this.digT || 0) + g.frameDt; p.anim.digT = 0.2; if (Math.random() < g.frameDt * 6) g.combat.fx.push({ kind: 'smoke', pos: [D.x, D.y + 0.2, D.z], t: 0.6, life: 0.6, s: 0.4 }); if (this.digT >= 3) { this.digT = 0; this.dig(); } } else this.digT = 0; return true; }
    for (const r of W.rentals) if (Math.hypot(r.x - pp[0], r.z - pp[2]) < 3.2) { const cost = r.free ? 0 : 40; ui.setPrompt({ key: 'E', text: cost ? `rent an airboat · $${cost}` : 'take the island skiff' });
      if (act) { if (S.cash < cost) { ui.toast(`Need $${cost}.`); g.audio.play('fail'); return true; } this.rentBoat(r, cost); } return true; }
    return false; }
  rentBoat(r, cost) { const g = this.g, S = g.systems; const old = g.vehicles.list.find(v => v.rented === r.id && v.alive && Math.hypot(v.pos[0] - r.spawn[0], v.pos[2] - r.spawn[1]) < 40); if (old) { g.ui.toast('Your boat is waiting at the end of the pier.'); return; }
    if (cost) { S.cash -= cost; g.audio.play('cash'); } const v = new Vehicle(g, 'airboat', 'airboat', [r.spawn[0], this.W.seaY, r.spawn[1]], r.yaw, null); v.parked = true; v.locked = false; v.rented = r.id; g.vehicles.list.push(v);
    g.ui.toast(cost ? `Airboat rented. It's at the end of the pier.` : 'The skiff is tied up at the end of the pier.', 3); }
  // ---------------------------------------------------------------- viewpoints: climb up, press E, the camera swoops round and the map fills in
  sync(v) { const g = this.g; this.state.synced[v.id] = 1; for (const id of v.reveals) this.state.seen[id] = 1; g.skills.addXp(150); g.player.addFlow(20, 'SYNCHRONIZED'); g.audio.play('levelup');
    g.ui.toast(`VIEWPOINT SYNCED · ${v.name} — new places marked on your map`, 4); g.systems.stats['viewpoints synced'] = (g.systems.stats['viewpoints synced'] || 0) + 1; this.syncCam = { v, t: 0, yaw0: g.cam.yaw }; g.missions.event && g.missions.event('sync', v); g.systems.save(); }
  updateSync(dt) { const s = this.syncCam; if (!s) return; const g = this.g; s.t += dt; g.cam.yaw = s.yaw0 + s.t * 1.6; g.cam.pitch = smooth(g.cam.pitch, 0.1, dt, 2); g.cam.dist = smooth(g.cam.dist, 9, dt, 2); if (s.t > 3.2) { this.syncCam = null; g.cam.dist = 4.6; } }
  // ---------------------------------------------------------------- treasure
  openChest(c) { const g = this.g, S = g.systems; if (this.state.chests[c.id] || this.state.once[c.id]) return; this.state.chests[c.id] = 1; this.state.once[c.id] = 1; const got = [];
    for (const k of c.items || []) { const it = S.addItem(k); if (it) got.push(it.name); } S.earn(c.cash || 0, 'from ' + c.name); g.audio.play('steal'); g.player.addFlow(12, 'TREASURE');
    g.ui.toast(got.length ? 'Found: ' + got.join(', ') : 'Found the stash', 3.5); S.stats['treasure found'] = (S.stats['treasure found'] || 0) + 1; S.save(); }
  findMap() { const g = this.g; this.state.once.logbook = 1; this.state.map = true; g.audio.play('uiopen'); g.ui.say('Pockets', "A page torn from an old chart... a skull, a wreck, and an X on the beach between them. Skull Key! Bring a shovel. Or hands. I have hands.", 6);
    g.ui.toast('TREASURE MAP: an X on Skull Key, between Skull Rock and the wreck', 5); g.systems.save(); }
  dig() { const g = this.g, S = g.systems; this.state.dug = true; S.earn(8000, 'PIRATE TREASURE'); for (const k of ['jewelbox', 'watch', 'trophy']) S.addItem(k); g.player.addFlow(25, 'X MARKS THE SPOT'); g.audio.play('levelup');
    g.ui.say('Pockets', 'Doubloons! Well, dollars. Doubloons sounded better.', 4); S.stats['treasure found'] = (S.stats['treasure found'] || 0) + 1; S.save(); }
  goldVein() { const g = this.g; this.state.once.vein = 1; g.systems.addItem('goldbanana'); g.audio.play('levelup'); g.ui.toast('A GOLDEN BANANA, grown right into the rock. The miners were right.', 4); g.systems.save(); }
  // the temple idol: grab it and the temple starts coming down - get out before it does
  takeIdol(I) { const g = this.g; this.state.once.idol = 1; const it = g.systems.addItem('idol'); if (!it) { this.state.once.idol = 0; g.ui.toast('No room to carry the idol!'); return; }
    if (I.cur) I.cur.props = I.cur.props.filter(q => q.mesh !== this.W.meshes.od_idol);
    this.idolRun = { t: 16, item: it }; g.cam.shake = 0.6; g.audio.play('alarm'); g.ui.say('Pockets', 'Oh no. Oh no no no. RUN!', 2.5); }
  updateIdol(dt) { const r = this.idolRun; if (!r) return; const g = this.g, I = g.interiors; if (!I.inside) { this.idolRun = null; g.player.addFlow(30, 'TEMPLE RUN'); g.ui.toast('ESCAPED WITH THE GOLDEN IDOL!', 4); g.audio.play('levelup'); g.systems.stats['idols stolen'] = (g.systems.stats['idols stolen'] || 0) + 1; g.systems.save(); return; }
    r.t -= dt; g.cam.shake = Math.max(g.cam.shake, 0.18); if (Math.random() < dt * 8) { const c = I.cur; g.combat.fx.push({ kind: 'smoke', pos: [c.base[0] + (Math.random() - 0.5) * 10, c.base[1] + 6, c.base[2] + Math.random() * 16], t: 1.2, life: 1.2, s: 0.8 }); }
    if (Math.ceil(r.t) !== r.shown) { r.shown = Math.ceil(r.t); g.ui.say('THE TEMPLE IS COLLAPSING', `Get out! ${r.shown}`, 1.2); }
    if (r.t <= 0) { this.idolRun = null; const S = g.systems, k = S.inventory.indexOf(r.item); if (k >= 0) S.inventory.splice(k, 1); this.state.once.idol = 0; I.exit(); g.player.stunT = 1.5; g.cam.shake = 1;
      g.ui.say('Pockets', 'The idol... lost under a thousand tons of rock. It will reset. Temples always reset.', 4); } }
  toGallery(I) { const g = this.g, L = this.W.viewpoints.find(v => v.id === 'lighthouse'); I.exit(); if (L) { g.player.pos = [L.x - 0.6, L.y + 0.2, L.z]; g.player.vel = [0, 0, 0]; g.player.state = 'air'; g.cam.snap = true; } }
  // ---------------------------------------------------------------- park rangers instead of vans out here
  dispatch(lvl) { const g = this.g, p = g.player; if (!this.inWild(p.pos)) return null; const n = lvl >= 4 ? 3 : 2;
    for (let k = 0; k < 12; k++) { const a = g.cam.yaw + (Math.random() - 0.5) * 1.6, d = 48 + Math.random() * 20, x = p.pos[0] + Math.sin(a) * d, z = p.pos[2] + Math.cos(a) * d, h = terrainH(x, z); if (h < this.W.seaY + 0.4) continue;
      for (let i = 0; i < n; i++) { const o = g.npcs.spawnOfficer([x + i * 1.5, h, z + i], lvl >= 4 && i === 0 ? 'containment' : 'wrangler'); if (o) { o.name = 'Ranger ' + ['Hank', 'Lou', 'Bea', 'Moss', 'Fern'][Math.floor(Math.random() * 5)]; o.ranger = true; } }
      g.ui.toast('Park Rangers are closing in!', 2); g.audio.play('alert'); return true; } return null; }
  // ---------------------------------------------------------------- drawing
  draw(R) { const g = this.g, W = this.W, t = this.t, night = g.R.light.nightMix || 0, eye = g.cam.eye;
    for (const c of W.campfires) if (Math.hypot(c[0] - eye[0], c[2] - eye[2]) < 160) { for (let i = 0; i < 3; i++) R.push(W.meshes.od_flame, M4.trs([c[0] + Math.sin(t * 7 + i) * 0.06, c[1] + 0.1, c[2] + Math.cos(t * 5 + i * 2) * 0.06], t * (1 + i) + i * 2, [0.9 + 0.25 * Math.sin(t * 13 + i * 3), 0.8 + 0.35 * Math.sin(t * 9 + i), 0.9]), null, null, 1);
      if (Math.random() < 0.05) g.combat.fx.push({ kind: 'smoke', pos: [c[0], c[1] + 1.2, c[2]], t: 2.2, life: 2.2, s: 0.5 }); }
    if (night > 0.25) for (const L of W.lighthouses) if (Math.hypot(L[0] - eye[0], L[2] - eye[2]) < 2200) R.push(W.meshes.od_beam, M4.trs(L, t * 0.9, 1), null, null, 1);
    for (const v of W.viewpoints) if (!this.state.synced[v.id] && Math.hypot(v.x - eye[0], v.z - eye[2]) < 900) R.push(W.meshes.od_beacon, M4.trs([v.x, v.y + 2.2 + Math.sin(t * 2) * 0.25, v.z], t * 1.5, 1.2), null, null, 1);
    const D = W.digSpot; if (D && this.state.map && !this.state.dug && Math.hypot(D.x - eye[0], D.z - eye[2]) < 150) R.push(W.meshes.od_xmark, M4.trs([D.x, terrainH(D.x, D.z), D.z], 0, 1), null, null, 1); }
  lights(pp, night, out) { if (night < 0.05) return; for (const L of this.W.wildLights) { const d = Math.hypot(L[0] - pp[0], L[2] - pp[2]); if (d < 90) out.push({ x: L[0], y: L[1], z: L[2], r: L[3], c: L[4].map(v => v * 1.4 * night * (L[3] === 16 ? 0.85 + 0.15 * Math.sin(this.t * 11) : 1)), d }); } }
  markers() { const out = []; for (const q of this.W.wildPOI) if (q.known || this.state.seen[q.id]) out.push({ x: q.x, z: q.z, col: '#9fe0ff', icon: q.icon, label: q.name });
    for (const v of this.W.viewpoints) if (!this.state.synced[v.id]) out.push({ x: v.x, z: v.z, col: '#ffcc33', icon: '◆', label: 'Viewpoint: ' + v.name });
    if (this.state.map && !this.state.dug && this.W.digSpot) out.push({ x: this.W.digSpot.x, z: this.W.digSpot.z, col: '#ff4030', icon: '✕', label: 'Buried treasure' }); return out; }
  saveState() { return this.state; }
  loadState(d) { if (!d) return; Object.assign(this.state, d); for (const k of ['synced', 'seen', 'once', 'chests']) this.state[k] = Object.assign({}, d[k] || {}); }
}
