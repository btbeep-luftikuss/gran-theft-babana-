// ============================================================================ bay.js
// Banana Bay, the land south of Port Mango, and the natural coastline the city's square island grew.
// Banana Bay has a banana plantation with a farmhouse and a barn, Banana Ridge with a fire lookout to sync, a tidal
// creek, a lagoon with a stilt village and a pier, a beach bar on Monkey Beach, and jungle everywhere else. A coast
// road leaves the end of the mangroves' road, runs down the west shore and over the land bridge into the bay.
// Terrain here; the assets, the placements and the city's new trees, flowers and reeds are further down.
'use strict';

// ---------------------------------------------------------------- the city's coast
// How far natural land reaches past the old square edge: headlands and coves on the north shore, a narrow strip on the
// west (the strait to the wilds stays open), none at the docks or Sunburn Beach (they have their own shore), and wide in
// the south-west where it runs into Banana Bay. Sides blend over ~30 m so corners don't show a seam.
function cityFringeW(x, z) {
  const ex = Math.abs(x) - 540, en = -z - 540, es = z - 540, m = Math.max(ex, en, es);
  const wn = Math.exp((en - m) / 14), wx = Math.exp((ex - m) / 14), ws = Math.exp((es - m) / 14);
  const north = 16 + 92 * sstep(-0.18, 0.42, fbm(x / 165 + 3.3, 1.7, 3));
  let side = x < 0 ? 8 + 26 * sstep(-0.2, 0.45, fbm(z / 140 - 2.1, 4.4, 3)) : 0;
  if (x < 0 && z > 190) side = Math.max(side, 32 * sstep(190, 240, z));                        // the coast road to Banana Bay
  const south = x > 40 ? 0 : x > -110 ? 120 * sstep(40, -110, x) : 120 + 30 * fbm(x / 120, 7.7, 2);
  return (north * wn + side * wx + south * ws) / (wn + wx + ws);
}
// ground outside the square where the fringe is: a beach up from the sea, then dunes and grassy knolls (flat at the old
// edge so the city's ground meets it), rocky points on the bigger headlands
function fringeH(x, z, e, F) {
  const t = F - e;
  if (t <= 0) return Math.max(-60, -1.9 + t * 0.26 + Math.min(0, t + 46) * 0.7);
  let h = -1.9 + 1.9 * sstep(0, Math.min(26, F), t);
  const knolls = (3.2 + 6.5 * fbm(x / 85 + 9, z / 85 - 4, 3)) * sstep(12, 44, t) * sstep(0, 34, e);
  h += Math.max(0, knolls);
  if (F > 70) h += Math.max(0, ridged(x / 26, z / 26, 2) - 0.62) * 9 * sstep(6, 22, t) * sstep(70, 100, F);   // rocks on the headlands
  return h;
}
// ground texture on the city's new coast: sand down by the water, grass and earthy patches on the land, the road's dirt
function splatCoast(x, z, y) {
  if (y < -0.6) return [0, 1, 0, 0];
  const n = fbm(x / 45, z / 45, 2); let w = n > 0.2 ? [0.6, 0.05, 0, 0.35] : [0.9, 0.06, 0, 0.04];
  if (x < -90 && x > -560 && z > 530) { const k = (1 - sstep(540, 610, z + fbm(x / 30, 3.3, 2) * 25)) * 0.8; w = w.map((v, i) => v * (1 - k) + [0.3, 0, 0, 0.7][i] * k); }   // the mangroves' mud fades out
  const sand = 1 - sstep(-0.55, 0.2, y); w = w.map((v, i) => v * (1 - sand) + [0, 1, 0, 0][i] * sand);
  if (ridged(x / 26, z / 26, 2) > 0.7 && y > 1.5) w = [0.3, 0.1, 0.5, 0.1];
  const r = roadAt(x, z)[0]; if (r < 7) { const k = 1 - sstep(4.5, 7, r); w = w.map((v, i) => v * (1 - k) + [0.05, 0.2, 0, 0.75][i] * k); }
  return w; }
function cityEdgeH(x, z, h, e) {              // called by cityH for points outside the square
  const F = cityFringeW(x, z), old = h - e * 0.12 - Math.max(0, e - 70) * 0.6; if (F < 1) return old;
  let f = fringeH(x, z, e, F); f = corridorCap(applyRoads(f, x, z), x, z);
  return Math.max(old, f);
}

// ---------------------------------------------------------------- Banana Bay
const BAY = {
  box: [-760, 70, 588, 1236], rr: 165,
  peaks: [[-526, 1010, 74, 112], [-8, 1092, 34, 70], [-648, 790, 24, 66]],          // Banana Ridge, Coconut Knob, the west hill
  lagoon: [-190, 1166, 64],
  creek: { w: 10, pts: [[-436, 1034], [-366, 1070], [-296, 1108], [-238, 1144]] },
  channel: { w: 28, pts: [[-188, 1170], [-176, 1300]] },                            // the lagoon's mouth to the sea
  pads: [[-250, 846, 78], [-150, 764, 15], [-104, 806, 15], [-238, 1080, 22], [-520, 1004, 9], [-64, 1206, 13]],   // plantation, farmhouse, barn, village, ridge top, beach bar
};
const BAY_ROADS = [
  [[-480, 262], [-516, 264], [-548, 280], [-553, 350], [-554, 430], [-551, 510], [-540, 580], [-506, 646], [-440, 704], [-362, 748], [-292, 768], [-206, 766], [-152, 776]],   // the coast road
  [[-250, 770], [-246, 850], [-238, 930], [-230, 1006], [-234, 1068]],                                                                // through the plantation to the village
  [[-330, 760], [-398, 818], [-452, 878], [-494, 936], [-514, 992]],                                                                   // up Banana Ridge
  [[-152, 776], [-92, 842], [-44, 920], [-26, 1000], [-40, 1080], [-58, 1180], [-64, 1196]],                                         // over Coconut Knob to Monkey Beach
];
function bayNatural(x, z) {
  const B = BAY.box, hx = (B[1] - B[0]) / 2, hz = (B[3] - B[2]) / 2, cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2, rr = BAY.rr;
  const qx = Math.abs(x - cx) - hx + rr, qz = Math.abs(z - cz) - hz + rr;
  let sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr;
  sd += fbm(x / 190 - 6, z / 190 + 2, 3) * 42 + vnoise(x / 50, z / 50) * 6;
  if (sd > 130) return -99;
  if (sd > 0) return -2.4 - sd * 0.1 - Math.max(0, sd - 50) * 0.6;
  const inl = -sd; let h = -2.4 + Math.min(inl, 40) * 0.1;
  const m = sstep(14, 110, inl);
  h += m * (4.5 + 11 * Math.max(-0.25, fbm(x / 210 + 8.1, z / 210 - 3.7, 4)) + 3.5 * fbm(x / 60 - 2, z / 60, 2));
  for (const P of BAY.peaks) { const d = Math.hypot(x - P[0], z - P[1]) / P[3]; if (d < 2.3) h += P[2] * Math.exp(-d * d * 1.7) * (0.85 + 0.5 * (ridged(x / 95 + P[0] * 0.01, z / 95, 4) - 0.5)) * m; }
  return h;
}
function bayBase(x, z) { const h = bayNatural(x, z); if (h < -90) return h; return flattenPads(h, x, z, BAY.pads); }
function bayH(x, z) {
  let h = bayBase(x, z); if (h < -90) return h;
  for (const R of [BAY.creek, BAY.channel]) { const d = polyDist(R.pts, x, z); if (d < R.w * 0.5 + 60) h = Math.min(h, Math.max(-3.4, -3.4 + (d - R.w * 0.5) * 0.5)); }
  const L = BAY.lagoon, dl = Math.hypot(x - L[0], z - L[1]) + vnoise(x / 34, z / 34) * 5; if (dl < L[2] + 80) h = Math.min(h, Math.max(-4.6, -4.6 + (dl - L[2] * 0.82) * 0.26));
  return applyRoads(h, x, z);
}
function inBayBox(x, z, m) { const B = BAY.box; return x > B[0] - m && x < B[1] + m && z > B[2] - m && z < B[3] + m; }
for (const p of BAY.pads) p[3] = Math.max(0.8, bayNatural(p[0], p[1]));
buildRoadNet(BAY_ROADS, (x, z) => { const e = Math.max(Math.abs(x) - 540, -z - 540, z - 540); if (e <= 0) return cityH(x, z); const b = bayBase(x, z), F = cityFringeW(x, z); return Math.max(b, F >= 1 ? fringeH(x, z, e, F) : -99, 0.3); }, () => null);

// ---------------------------------------------------------------- assets
function buildBayAssets(W) {
  const add = (id, info, build, opts) => { const b = new MeshBuilder(); build(b); const m = b.build(W.R, id, Object.assign({ icap: 64 }, opts || {})); if (opts && opts.noShadow) m.noShadow = true; W.meshes[id] = m; W.assets[id] = Object.assign({ bb: [[-1, 0, -1], [1, 1, 1]] }, info); };
  // a long leaf from p0 heading `a` (yaw), arching up then drooping; double-sided strip with a raised midrib
  const leaf = (b, p0, a, L, w, rise, droop, col, n) => { n = n || 6; const ca = Math.cos(a), sa = Math.sin(a), px = -sa, pz = ca; let prev = null;
    for (let i = 0; i <= n; i++) { const t = i / n, y = p0[1] + rise * t - droop * t * t, r = L * t, wd = w * Math.pow(Math.sin(Math.PI * Math.min(t * 1.08, 1)), 0.6) + 0.01;
      const c = [p0[0] + ca * r, y, p0[2] + sa * r], c2 = col.map(v => v * (0.85 + 0.25 * t)), nn = V3.norm([-ca * (rise - 2 * droop * t) * 0.4, 1, -sa * (rise - 2 * droop * t) * 0.4]);
      const l = b.vert([c[0] + px * wd, y - wd * 0.18, c[2] + pz * wd], nn, c2), m = b.vert([c[0], y + wd * 0.06, c[2]], nn, c2), rr = b.vert([c[0] - px * wd, y - wd * 0.18, c[2] - pz * wd], nn, c2);
      if (prev) { b.quad(prev[0], prev[1], m, l); b.quad(prev[1], prev[2], rr, m); } prev = [l, m, rr]; } };
  // banana plants: a pseudo-stem, big drooping leaves, a hanging bunch (and its purple flower) on most of them
  [0, 1, 2].forEach(k => add('od_banana' + k, { tree: 1, wt: 'banana', cols: [[0, 1.4, 0, 0.22, 1.4, 0.22, 'solid']] }, b => {
    odg(b, 'bark'); OB.cyl(b, 0, 0, -0.2, 2.7 + k * 0.35, 0.2, 0.13, 7, [0.38, 0.42, 0.2]);
    const top = 2.6 + k * 0.35; odg(b, 'leaf'); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + k * 0.7 + _hh(i, k) * 0.5, L = 2.2 + _hh(k, i) * 0.8;
      leaf(b, [Math.cos(a) * 0.1, top - 0.1 + _hh(i + 3, k) * 0.4, Math.sin(a) * 0.1], a, L, 0.42, 1.0 + _hh(i, k + 7) * 0.6, 2.0 + _hh(i + 9, k) * 0.8, k === 2 && i % 3 === 0 ? [0.46, 0.46, 0.16] : [0.2, 0.42, 0.14]); }
    if (k < 2) { OB.tube(b, [0.12, top - 0.2, 0], [0.55, top - 1.1, 0.1], 0.04, 0.03, 5, [0.35, 0.4, 0.2]); for (let r = 0; r < 4; r++) OB.blob(b, 0.5, top - 0.75 - r * 0.22, 0.1, 0.24 - r * 0.03, 0.12, 0.24 - r * 0.03, k ? [0.75, 0.72, 0.18] : [0.5, 0.62, 0.2], 30 + r, 0.15, 3, 7);
      odg(b, 'paint'); OB.blob(b, 0.56, top - 1.75, 0.12, 0.09, 0.18, 0.09, [0.45, 0.12, 0.25], 5, 0, 3, 6); } }, { wind: 0.4 }));
  // undergrowth: ferns, flowers, reeds (no colliders, small enough to vanish at a distance)
  [0, 1].forEach(k => add('od_fern' + k, {}, b => { odg(b, 'leaf'); const col = k ? [0.2, 0.4, 0.14] : [0.27, 0.46, 0.18];
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + k; leaf(b, [0, 0.05, 0], a, 0.95 + _hh(i, k + 3) * 0.4, 0.16, 0.65, 0.75, col, 5); } }, { noShadow: true, wind: 0.5 }));
  [[1, 0.85, 0.2], [0.95, 0.4, 0.6], [0.6, 0.45, 0.95], [1, 1, 1]].forEach((fc, k) => add('od_flowers' + k, {}, b => {
    odg(b, 'leaf'); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k; leaf(b, [Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3], a, 0.45, 0.07, 0.35, 0.3, [0.25, 0.45, 0.16], 3); }
    for (let i = 0; i < 11; i++) { const r = Math.sqrt(_hh(i, k + 40)) * 0.75, a = _hh(k, i + 40) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r, y = 0.28 + _hh(i + 5, k) * 0.25;
      odg(b, 'leaf'); OB.box(b, x - 0.012, 0, z - 0.012, x + 0.012, y, z + 0.012, [0.2, 0.4, 0.14]); odg(b, 'paint'); OB.blob(b, x, y + 0.03, z, 0.07, 0.04, 0.07, fc.map(v => v * (0.85 + _hh(i, k) * 0.15)), i + k, 0.25, 2, 5); OB.blob(b, x, y + 0.06, z, 0.025, 0.02, 0.025, [0.95, 0.8, 0.2], i, 0, 2, 4); } }, { noShadow: true, wind: 0.5 }));
  add('od_reeds', {}, b => { odg(b, 'leaf'); for (let i = 0; i < 16; i++) { const a = _hh(i, 11) * TAU, r = _hh(i, 12) * 0.55, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 1.0 + _hh(i, 13) * 0.9, lean = (_hh(i, 14) - 0.5) * 0.3;
      const p0 = b.vert([x - 0.03, 0, z], [0, 0.3, 1], [0.32, 0.42, 0.18]), p1 = b.vert([x + 0.03, 0, z], [0, 0.3, 1], [0.32, 0.42, 0.18]), p2 = b.vert([x + lean, h, z + lean * 0.5], [0, 0.3, 1], [0.55, 0.6, 0.3]); b.tri(p0, p1, p2);
      if (i % 4 === 0) { odg(b, 'bark'); OB.cyl(b, x + lean * 0.8, z + lean * 0.4, h * 0.78, h * 0.95, 0.035, 0.03, 5, [0.36, 0.22, 0.12]); odg(b, 'leaf'); } } }, { noShadow: true, wind: 0.6 });
  // the farmhouse: one storey, wraparound porch, tin roof, door on +z
  add('od_farmhouse', { building: 'farmhouse', cols: [[0, 1.7, 0, 5.2, 1.7, 4.0, 'solid'], [0, 0.15, 4.9, 5.8, 0.15, 0.9, 'plat'], [0, 4.0, 0, 5.4, 0.25, 4.2, 'plat']] }, b => {
    odg(b, 'paint'); OB.box(b, -5.2, 0, -4, 5.2, 3.3, 4, [0.95, 0.93, 0.86]); for (let y = 0.3; y < 3.3; y += 0.3) OB.box(b, -5.24, y, -4.04, 5.24, y + 0.04, 4.04, [0.82, 0.8, 0.74]);
    odg(b, 'wood'); OB.box(b, -5.8, -0.2, 4, 5.8, 0.3, 5.8, [0.5, 0.36, 0.24]); for (const x of [-5.5, -2.2, 2.2, 5.5]) OB.box(b, x - 0.12, 0.3, 5.5, x + 0.12, 3.0, 5.74, [0.9, 0.88, 0.82]);
    OB.box(b, -5.8, 2.95, 4, 5.8, 3.1, 5.8, [0.55, 0.42, 0.3]); OB.box(b, -0.65, 0, 3.98, 0.65, 2.3, 4.06, [0.35, 0.22, 0.14]);
    odg(b, 'metal'); OB.roof(b, -5.6, 5.6, -4.5, 4.5, 3.25, 5.4, [0.62, 0.22, 0.18]); odg(b, 'stone'); OB.box(b, 3.2, 3.6, -2.6, 4.0, 6.2, -1.8, [0.55, 0.42, 0.38]);
    odWin(b); for (const x of [-3.4, 3.4]) OB.box(b, x - 0.7, 1.1, 4.02, x + 0.7, 2.3, 4.07, [0.9, 0.78, 0.5]); for (const z of [-2, 2]) OB.box(b, -5.27, 1.1, z - 0.6, -5.22, 2.3, z + 0.6, [0.9, 0.78, 0.5]); });
  // the barn: red, white trim, a gambrel roof, big sliding doors on +z
  add('od_barn', { building: 'barn', cols: [[0, 2.6, 0, 6, 2.6, 4.5, 'solid'], [0, 7.4, 0, 6.2, 0.3, 2.4, 'plat']] }, b => {
    odg(b, 'paint'); OB.box(b, -6, 0, -4.5, 6, 5.2, 4.5, [0.62, 0.14, 0.11]); for (const z of [-4.52, 4.52]) for (let i = 0; i < 6; i++) { const y0 = 5.2 + i * 0.35, w = 6 - i * (i < 3 ? 0.35 : 1.05); OB.box(b, -w, y0, z - 0.02, w, y0 + 0.35, z + 0.02, [0.6, 0.13, 0.1]); }
    odg(b, 'wood'); OB.box(b, -2.6, 0, 4.5, 2.6, 4.2, 4.58, [0.92, 0.9, 0.85]); OB.box(b, -2.4, 0, 4.58, -0.05, 4.0, 4.66, [0.56, 0.12, 0.1]); OB.box(b, 0.05, 0, 4.58, 2.4, 4.0, 4.66, [0.56, 0.12, 0.1]);
    for (const s of [-1, 1]) OB.rbox(b, M4.mul(M4.translate(s * 1.2, 2.0, 4.68), M4.rotXYZ(0, 0, s * 0.52)), 0.06, 2.2, 0.03, [0.92, 0.9, 0.85]);
    for (const x of [-6.02, 6.02]) for (const z of [-4.52, 4.52]) OB.box(b, x - 0.1, 0, z - 0.1, x + 0.1, 5.2, z + 0.1, [0.92, 0.9, 0.85]);
    odg(b, 'roof'); OB.roof(b, -6.5, 6.5, -5, 5, 5.15, 6.4, [0.3, 0.3, 0.32]); OB.roof(b, -6.5, 6.5, -2.4, 2.4, 6.35, 7.6, [0.32, 0.32, 0.34]);
    odWin(b); OB.box(b, -0.7, 5.6, 4.55, 0.7, 6.6, 4.6, [0.9, 0.78, 0.5]); });
  add('od_haybale', { cols: [[0, 0.6, 0, 0.6, 0.6, 0.6, 'solid']] }, b => { odg(b, 'wood'); OB.tube(b, [-0.7, 0.62, 0], [0.7, 0.62, 0], 0.62, 0.62, 10, [0.85, 0.72, 0.38]); for (const x of [-0.7, 0.7]) OB.blob(b, x, 0.62, 0, 0.02, 0.6, 0.6, [0.78, 0.65, 0.33], 3, 0.05, 3, 10); });
  // stilt huts (door on +z, floor 2.3 m up, a ladder down the front), the village pier is the city's 'pier'
  const thatch = [0.62, 0.5, 0.3];
  add('od_stilt', { building: 'stilt', cols: [[0, 2.15, 0, 2.6, 0.15, 3.4, 'plat'], [0, 3.6, -0.6, 2.2, 1.35, 1.9, 'solid'], [0, 1.15, 3.2, 0.5, 1.15, 0.12, 'plat']] }, b => {
    odg(b, 'wood'); for (const x of [-2.4, 2.4]) for (const z of [-3.2, 3.2]) OB.cyl(b, x, z, -3, 2.1, 0.13, 0.12, 6, [0.42, 0.32, 0.2]);
    OB.box(b, -2.6, 2.0, -3.4, 2.6, 2.3, 3.4, [0.55, 0.42, 0.28]); OB.box(b, -2.2, 2.3, -2.5, 2.2, 4.9, 1.3, [0.68, 0.55, 0.36]); OB.box(b, -0.55, 2.3, 1.3, 0.55, 4.2, 1.36, [0.3, 0.2, 0.12]);
    for (let i = 0; i < 6; i++) OB.box(b, -0.5, 0.35 + i * 0.36, 3.35 + i * 0.0, 0.5, 0.42 + i * 0.36, 3.6, [0.45, 0.33, 0.2]); for (const x of [-0.55, 0.55]) OB.box(b, x - 0.05, -0.2, 3.5, x + 0.05, 2.4, 3.6, [0.42, 0.3, 0.18]);
    odg(b, 'roof'); OB.cyl(b, 0, -0.6, 4.8, 7.0, 3.5, 0.05, 4, thatch); odWin(b); OB.box(b, 2.21, 3.0, -1.2, 2.26, 3.9, 0.0, [0.9, 0.75, 0.45]); });
  // Monkey Beach's tiki bar
  add('od_tikibar', { cols: [[0, 0.55, 1.2, 2.6, 0.55, 0.35, 'solid'], [0, 3.6, 0, 3.4, 0.2, 2.8, 'plat']] }, b => {
    odg(b, 'wood'); for (const x of [-3, 3]) for (const z of [-2.4, 2.4]) OB.cyl(b, x, z, 0, 3.4, 0.14, 0.12, 6, [0.45, 0.33, 0.2]); OB.box(b, -2.6, 0, 0.85, 2.6, 1.05, 1.55, [0.5, 0.34, 0.2]); OB.box(b, -2.8, 1.05, 0.75, 2.8, 1.15, 1.65, [0.65, 0.48, 0.3]);
    for (let i = 0; i < 5; i++) { const x = -2.2 + i * 1.1; OB.cyl(b, x, 2.2, 0, 0.75, 0.05, 0.05, 5, [0.3, 0.3, 0.32]); OB.cyl(b, x, 2.2, 0.75, 0.82, 0.24, 0.24, 8, [0.85, 0.3, 0.2], true); }
    OB.box(b, -2.6, 0, -2.2, 2.6, 1.9, -1.9, [0.55, 0.4, 0.26]); odg(b, 'roof'); OB.cyl(b, 0, 0, 3.3, 5.2, 4.6, 0.05, 6, thatch);
    odWin(b); OB.box(b, -2.4, 1.2, -1.88, 2.4, 1.8, -1.84, [0.9, 0.6, 0.3]); odg(b, 'paint'); for (let i = 0; i < 6; i++) OB.blob(b, -2 + i * 0.8, 1.32, -2.05, 0.1, 0.16, 0.1, [[0.9, 0.3, 0.2], [0.3, 0.7, 0.3], [0.95, 0.8, 0.2]][i % 3], i, 0, 3, 6); });
  W.ffShapes.banana = [[0, 1.4, 0, 3.6, 2.4, [0.2, 0.42, 0.14]]];
}

// ---------------------------------------------------------------- placements
// called by genOutdoors (outdoors.js) with its helpers, before the forests are scattered
function genBay(W, put, door, poi, keep, shore, face) {
  buildBayAssets(W);
  const P = W.world.places;
  // the coast road leaves the city through the mangroves: clear anything standing on it
  for (let i = P.length - 1; i >= 0; i--) { const r = P[i]; if (!W.assets[r[0]] || W.assets[r[0]].veh) continue; if (Math.max(Math.abs(r[1]) - 540, -r[3] - 540, r[3] - 540) > -70 && roadAt(r[1], r[3])[0] < 7) P.splice(i, 1); }
  const pad = (i) => BAY.pads[i];
  // ---- the farmhouse, the barn, the water tower
  { const [x, z] = pad(1), yaw = Math.PI * 0.95; put('od_farmhouse', x, z, yaw); door(x, z, yaw, 4.9, 'farmhouse', 'BANANA FARMHOUSE'); keep(x, z, 22);
    W.wildLights.push([x + Math.sin(yaw) * 5, terrainH(x, z) + 2.8, z + Math.cos(yaw) * 5, 12, [1, 0.8, 0.5]]); put('car_suv', x + 9, z + 6, 2.0, 1, { car: 1 });
    W.wildPeds.push({ at: [x, z], peds: [{ x: x + Math.sin(yaw) * 7, z: z + Math.cos(yaw) * 7 + 1, yaw, act: 'idle', name: 'Farmer Fran', shirt: '#9a4a3a', pants: '#3a4a6a' }] });
    poi('farm', 'Banana Plantation', x, z, '🍌', 'bay'); }
  { const [x, z] = pad(2), yaw = Math.PI * 0.75; put('od_barn', x, z, yaw); door(x, z, yaw, 5.0, 'barn', 'THE BARN'); keep(x, z, 22);
    for (let i = 0; i < 5; i++) put('od_haybale', x + 9 + (i % 3) * 1.5, z - 7 + Math.floor(i / 3) * 1.5, Math.PI / 2, 1, null, terrainH(x + 9, z - 7) + (i >= 3 ? 1.2 : 0));
    put('watertower', x - 12, z - 10, 0.4); keep(x - 12, z - 10, 8); put('truck', x + 4, z + 12, 1.2, 1, { car: 1 }); }
  // ---- the plantation: rows of banana plants on the flat
  { const [cx, cz, r] = pad(0); keep(cx, cz, r + 8);
    for (let gx = -r; gx <= r; gx += 6.5) for (let gz = -r; gz <= r; gz += 4.2) { const x = cx + gx + (_hh(gx * 7, gz) - 0.5) * 1.2, z = cz + gz + (_hh(gz * 3, gx) - 0.5) * 1.0;
      if (Math.hypot(gx, gz) > r - 4 || roadAt(x, z)[0] < 5.5 || Math.abs(gx) < 4.5) continue; const k = _hh(Math.round(x * 3), Math.round(z * 3));
      put('od_banana' + (k < 0.45 ? 0 : k < 0.85 ? 1 : 2), x, z, k * TAU * 7, 0.8 + _hh(Math.round(z), Math.round(x)) * 0.45, { wt: 'banana' }); }
    W.wildPeds.push({ at: [cx, cz], peds: [{ x: cx + 18, z: cz - 6, yaw: 1.2, act: 'idle', name: 'Picker' }, { x: cx - 22, z: cz + 30, yaw: -0.4, act: 'phone', name: 'Picker' }] }); }
  // ---- Banana Ridge: the fire lookout to sync
  { const [x, z] = pad(4), y = terrainH(x, z); put('od_lookout', x, z, 0.6); keep(x, z, 14);
    W.viewpoints.push({ id: 'ridge', name: 'Banana Ridge Lookout', x, y: y + 14.3, z, reveals: ['farm', 'village', 'beachbar', 'lagoon'] }); poi('ridge', 'Banana Ridge', x, z, '▲', 'bay'); }
  // ---- the lagoon: stilt village, its pier (boat rental), a chest on the sandbar
  { const L = BAY.lagoon, [vx, vz] = pad(3);
    const huts = [[-262, 1096, 0.5], [-222, 1102, -0.2], [-196, 1094, -0.6]];
    huts.forEach(([x, z, yaw], i) => { const [sx, sz] = shore(x, z - 30, L[0], L[1]); const hx = sx + Math.sin(yaw + Math.PI) * 1.5, hz = sz + Math.cos(yaw + Math.PI) * 1.5;
      const yy = Math.max(terrainH(hx, hz), W.seaY + 0.2); put('od_stilt', hx, hz, yaw + Math.PI, 1, null, yy); door(hx, hz, yaw + Math.PI, 3.9, 'stilt', ['THE NET MENDER', 'AUNTIE COCO', 'THE OLD SKIPPER'][i]); keep(hx, hz, 9); });
    const [px, pz] = shore(-232, 1060, L[0], L[1]); const pyaw = Math.atan2(L[0] - px, L[1] - pz); put('pier', px + Math.sin(pyaw) * 10, pz + Math.cos(pyaw) * 10, pyaw, 1, null, 0); keep(px, pz, 16);
    W.rentals.push({ id: 'lagoon', name: 'Lagoon Boat Rental', x: px + Math.sin(pyaw) * 2, z: pz + Math.cos(pyaw) * 2, spawn: [px + Math.sin(pyaw) * 26 + Math.cos(pyaw) * 4, pz + Math.cos(pyaw) * 26 - Math.sin(pyaw) * 4], yaw: pyaw });
    put('stall', vx + 6, vz - 6, 0.3); put('od_table', vx - 6, vz - 2, 1.1); put('od_campfire', vx - 2, vz + 4); W.campfires.push([vx - 2, terrainH(vx - 2, vz + 4), vz + 4]); keep(vx, vz, 26);
    W.wildLights.push([vx - 2, terrainH(vx - 2, vz + 4) + 1.2, vz + 4, 16, [1, 0.5, 0.18]]);
    W.wildPeds.push({ at: [vx, vz], peds: [{ x: vx + 3, z: vz + 2, yaw: 2.2, act: 'chat', name: 'Villager' }, { x: vx + 1, z: vz + 4, yaw: -1, act: 'chat', name: 'Villager' }, { x: vx + 7, z: vz - 4, yaw: 3.1, act: 'idle', name: 'Fishmonger', shirt: '#3a6a8a' }] });
    poi('village', 'Lagoon Village', vx, vz, '⛵', 'bay');
    const sb = [L[0] + 34, L[1] + 10]; if (terrainH(sb[0], sb[1]) > W.seaY - 0.2) { put('od_chest', sb[0], sb[1], 1.1); W.chests.push({ id: 'sandbar', x: sb[0], z: sb[1], cash: 2200, items: ['watch', 'coconut'], name: 'the lagoon chest' }); }
    else { const c = shore(L[0] + 70, L[1] - 10, L[0], L[1]); put('od_chest', c[0], c[1], 1.1); W.chests.push({ id: 'sandbar', x: c[0], z: c[1], cash: 2200, items: ['watch', 'coconut'], name: 'the lagoon chest' }); }
    poi('lagoon', 'Banana Lagoon', L[0], L[1], '≈', 'bay'); }
  // ---- Monkey Beach: the tiki bar, umbrellas, a lifeguard tower
  { const [x, z] = pad(5); const [sx, sz] = shore(x, z, x + 6, z + 120); const yaw = Math.atan2(sx - x, sz - z) + Math.PI; put('od_tikibar', x, z, yaw); keep(x, z, 14);
    for (let i = 0; i < 5; i++) { const ux = x - 30 + i * 14, uz = (z + sz) / 2 + (i % 2) * 5; if (terrainH(ux, uz) > W.seaY + 0.4) { put('umbrella', ux, uz, i); keep(ux, uz, 4); } }
    put('lifeguard', sx + 24, sz - 10, Math.PI); W.wildLights.push([x, terrainH(x, z) + 3, z, 12, [1, 0.6, 0.35]]);
    W.wildPeds.push({ at: [x, z], peds: [{ x: x + Math.sin(yaw) * 3, z: z + Math.cos(yaw) * 3, yaw: yaw + Math.PI, act: 'idle', name: 'Bartender Bongo', shirt: '#e0a030' }, { x: x - 10, z: z + 12, yaw: 2, act: 'phone', name: 'Tourist' }, { x: x + 12, z: z + 14, yaw: -2, act: 'chat', name: 'Tourist' }] });
    poi('beachbar', 'Monkey Beach', x, z, '🍹', 'bay'); }
}

// ---------------------------------------------------------------- the city's trees, flowers and reeds
// groves and single trees on the estates' lawns, the outskirts, the park and the new coast; flowers in the meadows;
// reeds at the water's edge. Nothing on roads, sidewalks, lots or near anything that's already there.
function natureCity(W, put) {
  const P = W.world.places, G = new Map(), GS = 20, gk = (x, z) => Math.floor(x / GS) + ',' + Math.floor(z / GS);
  for (const r of P) { const a = W.assets[r[0]]; if (!a) continue; const bb = a.bb || [[-1, 0, -1], [1, 1, 1]], rad = Math.max(1.5, Math.hypot(bb[1][0] - bb[0][0], bb[1][2] - bb[0][2]) / 2 * (r[5] || 1));
    const k = gk(r[1], r[3]); if (!G.has(k)) G.set(k, []); G.get(k).push([r[1], r[3], rad]); }
  for (const p of W.points || []) { const k = gk(p.x, p.z); if (!G.has(k)) G.set(k, []); G.get(k).push([p.x, p.z, 4]); }
  const taken = (x, z, pad) => { const cx = Math.floor(x / GS), cz = Math.floor(z / GS); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of G.get((cx + i) + ',' + (cz + j)) || []) if (Math.hypot(q[0] - x, q[1] - z) < q[2] + pad) return true; return false; };
  const roads = W.world.roads, R = W.world.road / 2 + W.world.sw + 2.5;
  const nearRoad = (x, z) => { for (const r of roads) { if (r[0] === 'ns') { if (Math.abs(x - r[1]) < R && z > r[2] - R && z < r[3] + R) return true; } else if (Math.abs(z - r[1]) < R && x > r[2] - R && x < r[3] + R) return true; } return roadAt(x, z)[0] < 8; };
  const hwy = (x, z) => Math.abs(z - 180) < 16 || (Math.abs(x - 240) < 16 && z < 200);
  const lots = (W.world.lots || []).filter(l => l[0] === 'concrete' || l[0] === 'sand');
  const inLot = (x, z) => lots.some(l => x > l[1] - 4 && x < l[3] + 4 && z > l[2] - 4 && z < l[4] + 4);
  const add = (aid, x, z, yaw, sc, meta) => { put(aid, x, z, yaw, sc, meta); const k = gk(x, z); if (!G.has(k)) G.set(k, []); G.get(k).push([x, z, meta && meta.wt ? 2.2 * sc : 0.6]); };
  let nTree = 0, nSmall = 0;
  for (let gx = -650; gx <= 650; gx += 8) for (let gz = -650; gz <= 650; gz += 8) {
    const r1 = _hh(gx * 3 + 101, gz * 5 - 7), r2 = _hh(gz * 7 + 3, gx * 2 + 9), r3 = _hh(gx + gz * 13, gz - gx * 11);
    const x = gx + (r1 - 0.5) * 7, z = gz + (r2 - 0.5) * 7, e = Math.max(Math.abs(x) - 540, -z - 540, z - 540);
    if (inBayBox(x, z, 0) && e > 40) continue;                                        // Banana Bay has its own forests
    const h = terrainH(x, z); if (h < W.seaY + 0.25 || hwy(x, z) || nearRoad(x, z) || inLot(x, z)) continue;
    const inside = e < -2, d = inside ? districtAt(x, z) : 'coast';
    if (inside) { if (d === 'neon' || d === 'midtown' || d === 'docks' || d === 'beach') { if (!(inPark(x, z))) continue; } const w = splatAt(x, z, h); if (w[0] + w[3] < 0.7) continue; }
    if (taken(x, z, 2.5)) continue;
    const grove = sstep(-0.1, 0.45, fbm(x / 110 + 21, z / 110 - 13, 3));
    let pTree = inside ? (d === 'estates' ? 0.08 + 0.42 * grove : d === 'mangroves' ? 0 : inPark(x, z) ? 0.07 : 0.06 + 0.36 * grove) : 0.08 + 0.55 * grove * sstep(0.6, 3, h);
    const beachy = h < 1.4;
    if (r3 < pTree) { let aid; const q = _hh(Math.round(x * 5), Math.round(z * 5));
      if (beachy || (!inside && q < 0.3)) aid = 'palm'; else if (d === 'mangroves') aid = 'mangrove'; else aid = q < 0.45 ? 'od_oak' + (q < 0.22 ? 0 : 1) : q < 0.62 ? 'tree_banyan' : q < 0.82 ? 'palm' : 'od_pine' + Math.floor(q * 30) % 3;
      if (!W.assets[aid]) continue; const sc = aid === 'tree_banyan' ? 0.55 + r2 * 0.25 : 0.75 + r2 * 0.45;
      add(aid, x, z, r1 * TAU, sc, { wt: aid === 'palm' ? 'palm' : aid === 'tree_banyan' ? 'banyan' : W.assets[aid].wt || 'oak' }); nTree++; continue; }
    const k = (r3 - pTree) / (1 - pTree);
    if (beachy) { if (k < 0.12 && h < 0.4 && h > W.seaY + 0.3) { add('od_reeds', x, z, r1 * TAU, 0.8 + r2 * 0.6); nSmall++; } continue; }
    if (k < 0.08) { add('bush', x, z, r1 * TAU, 0.7 + r2 * 0.6); nSmall++; }
    else if (k < 0.26) { add('od_flowers' + Math.floor(r2 * 4), x, z, r1 * TAU, 0.9 + r1 * 0.5); nSmall++; }
    else if (k < 0.34) { add('grass_clump', x, z, r2 * TAU, 0.8 + r1 * 0.5); nSmall++; }
    else if (k < 0.36 && !inside) { add('od_boulder' + (r1 < 0.5 ? 0 : 1), x, z, r1 * TAU, 0.5 + r2); nSmall++; }
  }
  // reeds round the mangroves' swamp edge and Lake Bonobo, ferns under the wilds' oaks come from outdoors.js
  W.natureCount = { trees: nTree, small: nSmall };
}

// ---------------------------------------------------------------- interiors: the farmhouse, the barn, the stilt huts
Object.assign(LOOT_POOL, { farmhouse: ['cash', 'watch', 'banana', 'jewelbox', 'phone'], barn: ['banana', 'coconut', 'cash', 'cashbag'], stilt: ['coconut', 'banana', 'watch', 'cash'] });
Object.assign(GEN, {
  farmhouse(ib, rng, door) { const W = 10, D = 7.5, H = 3; ib.room(W, D, H, { wall: [0.95, 0.9, 0.78], floor: [0.55, 0.4, 0.26], lightC: [1, 0.85, 0.6] });
    furn.table(ib, -2.6, 3.4, 1.8, 1.0, [0.5, 0.34, 0.2]); for (const [x, z] of [[-3.4, 3.4], [-1.8, 3.4], [-2.6, 2.6], [-2.6, 4.2]]) furn.chair(ib, x, z, [0.5, 0.36, 0.22]);
    furn.sofa(ib, 2.8, 4.6, 2.4, [0.6, 0.5, 0.3], 1); furn.rug(ib, 2.8, 3.4, 2.6, 1.8, [0.6, 0.25, 0.2]); furn.counter(ib, -4.6, -1.6, D - 0.6, 0.95, [0.55, 0.4, 0.26]); furn.fridge(ib, -0.9, D - 0.6, 0.9);
    ib.box('wood', 3.6, 0, D - 1.0, 4.8, 1.9, D - 0.3, [0.42, 0.28, 0.18], true); ib.act('safe', 4.2, D - 1.8, 1.3, { dur: 3.2 });           // grandpa's cabinet
    ib.peds.push({ x: 1.0, z: 2.2, yaw: 0, guard: true, patrol: [[1, 2.2], [1, 5.5], [-3.5, 5.5], [-3.5, 2.2]], name: 'Grandpa Gus', shirt: '#8a6a4a', pants: '#4a4a5a' });
    lootSome(ib, rng, 'farmhouse', [[-2.6, 0.8, 3.4], [-3.2, 1.0, D - 0.6], [2.8, 0.5, 4.6]]); ib.act('exit', 0, 0.9, 1.4); },
  barn(ib, rng, door) { const W = 12, D = 9, H = 6; ib.room(W, D, H, { wall: [0.5, 0.2, 0.15], floor: [0.5, 0.42, 0.3], ceil: [0.42, 0.3, 0.2], lightC: [1, 0.8, 0.55] });
    for (let i = 0; i < 9; i++) { const x = -5 + (i % 3) * 1.4, z = D - 1.2 - Math.floor(i / 3) * 1.4; ib.box('wood', x - 0.6, 0, z - 0.6, x + 0.6, 1.2, z + 0.6, [0.85, 0.72, 0.38], 'plat'); }
    for (let i = 0; i < 4; i++) ib.box('wood', 4.8 - (i % 2) * 1.0, 0, 1.2 + Math.floor(i / 2) * 1.0, 5.6 - (i % 2) * 1.0, 0.8, 1.9 + Math.floor(i / 2) * 1.0, [0.5, 0.36, 0.2], true);
    ib.box('metal', 1.0, 0, D - 2.6, 3.4, 1.4, D - 0.6, [0.3, 0.45, 0.25], true); ib.box('metal', 1.2, 1.4, D - 2.3, 2.2, 2.1, D - 1.4, [0.3, 0.45, 0.25]);        // a tractor's worth of parts
    ib.act('crate', 5.2, 3.2, 1.4, { dur: 2.2 });
    if (!(window.game && window.game.wild && window.game.wild.state.once.strongbox)) { ib.box('metal', -5.3, 1.2, D - 1.5, -4.5, 1.8, D - 0.9, [0.3, 0.3, 0.32], true);
      ib.act('custom', -4.9, D - 2.4, 1.5, { text: "hold to crack the plantation's strongbox", dur: 3, fn: () => window.game.wild.openChest({ id: 'strongbox', cash: 4000, items: ['cashbag', 'banana', 'banana'], name: "the plantation's strongbox" }) }); }
    lootSome(ib, rng, 'barn', [[-3.6, 1.25, D - 1.2], [4.8, 0.85, 1.6], [2.2, 1.45, D - 1.6]]); ib.act('exit', 0, 0.9, 1.4); },
  stilt(ib, rng, door) { const W = 5, D = 4.5, H = 2.6; ib.room(W, D, H, { wall: [0.68, 0.55, 0.36], floor: [0.55, 0.42, 0.28], lightC: [1, 0.75, 0.45] });
    ib.box('fabric', -2.3, 0, D - 1.2, -0.7, 0.45, D - 0.2, [0.75, 0.45, 0.3], 'plat'); furn.table(ib, 1.2, 2.2, 1.0, 0.8, [0.5, 0.36, 0.22]); furn.chair(ib, 1.2, 1.4, [0.5, 0.36, 0.22]);
    for (let i = 0; i < 3; i++) ib.box('wood', 1.6, 0, D - 0.8 + 0, 2.3, 0.5 + i * 0.5, D - 0.2, [0.45, 0.3, 0.18], true); ib.act('crate', 2.0, D - 1.4, 1.2, { dur: 2.0 });
    ib.peds.push({ x: -1.2, z: 2.0, yaw: 0.8, act: 'idle', name: door.name === 'AUNTIE COCO' ? 'Auntie Coco' : 'Fisher', shirt: '#3a7a8a', pants: '#4a3a2a' });
    lootSome(ib, rng, 'stilt', [[1.2, 0.8, 2.2], [-1.5, 0.5, D - 0.7]]); ib.act('exit', 0, 0.9, 1.4); },
});
