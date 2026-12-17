// ============================================================================ wild.js
// Beyond the city. The Monkey Mountain Wilds lie west, where the highway's causeway runs out; Lighthouse Key sits at
// the east end of the highway and Skull Key at the south end; Ruins Isle, Coconut Cay and Gull Rock are boat-or-swim
// only. This file holds their terrain and ground texture, dirt roads, the lake and rivers, forests, the buildings
// (each with an interior), wildlife, hikers, viewpoints to sync, treasure, boat rentals and the park rangers.
'use strict';

// ---------------------------------------------------------------- noise
const _hh = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x, z) { const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
  const a = _hh(i, j), b = _hh(i + 1, j), c = _hh(i, j + 1), d = _hh(i + 1, j + 1); return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1; }
function fbm(x, z, o) { let s = 0, a = 1, f = 1, n = 0; for (let k = 0; k < o; k++) { s += vnoise(x * f + k * 17.1, z * f - k * 9.3) * a; n += a; a *= 0.5; f *= 2.03; } return s / n; }
function ridged(x, z, o) { let s = 0, a = 1, f = 1, n = 0; for (let k = 0; k < o; k++) { const v = 1 - Math.abs(vnoise(x * f - k * 31.7, z * f + k * 11.3)); s += v * v * a; n += a; a *= 0.5; f *= 2.1; } return s / n; }
function segInfo(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L2)); return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t]; }
function polyDist(pts, x, z) { let b = 1e9; for (let i = 0; i < pts.length - 1; i++) { const d = segInfo(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])[0]; if (d < b) b = d; } return b; }
const rectDist = (r, x, z) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3]));

// ---------------------------------------------------------------- layout
const DECK_Y = 8.4;                     // top of the highway deck; its three ends are at x = -1315, x = 1295 and z = -1315
const WILD = {
  box: [-1750, -690, -610, 650],        // the landmass (its coast wanders inside / around this)
  peaks: [[-1480, -300, 150, 235], [-1160, 445, 84, 165], [-1660, 330, 58, 150]],    // Mt. Primate, Howler Peak, Old Baldy
  lake: [-1080, -80, 92],               // Lake Bonobo
  rivers: [{ w: 8, pts: [[-1290, -165], [-1230, -140], [-1170, -108]] }, { w: 11, pts: [[-1005, -135], [-960, -235], [-910, -360], [-875, -480], [-855, -660]] }],
  lot: [-1372, -1316, 158, 204],        // Highway's End: where the causeway lands, at deck height
  pads: [  // flat ground for buildings: x, z, radius (height = the ground there)
    [-1005, 70, 22], [-1168, 412, 20], [-1612, 196, 16], [-1398, -200, 11], [-1480, -290, 13], [-1290, -430, 18], [-760, 95, 16] ],
};
const WILD_ROADS = [
  [[-1345, 162], [-1300, 112], [-1232, 72], [-1150, 42], [-1070, 32], [-985, 36], [-890, 60], [-805, 86], [-762, 95]],             // to Camp Kumbaya and Strait Beach
  [[-1300, 112], [-1380, 40], [-1440, -40], [-1470, -120], [-1424, -186], [-1466, -236], [-1480, -284]],                              // up Mt. Primate
  [[-1345, 202], [-1332, 280], [-1272, 350], [-1205, 398], [-1170, 414]],                                                             // to the ranger station
  [[-1366, 196], [-1462, 222], [-1560, 214], [-1608, 198]],                                                                           // to the hermit's hut
  [[-1232, 72], [-1250, -20], [-1278, -150], [-1300, -300], [-1292, -418]],                                                           // to the crash site
];
const ISLANDS = [
  { id: 'lighthouse', name: 'Lighthouse Key', x: 1388, z: 178, rx: 100, rz: 84, h: 22, seed: 3, lot: [1296, 1372, 150, 210], cut: 'e',
    pads: [[1458, 168, 11], [1420, 222, 12]], roads: [[[1360, 182], [1400, 150], [1440, 158], [1456, 168]], [[1372, 196], [1418, 220]]] },
  { id: 'skull', name: 'Skull Key', x: 246, z: -1398, rx: 92, rz: 100, h: 26, seed: 7, lot: [206, 274, -1384, -1316], cut: 's', rocky: 1,
    pads: [[288, -1452, 16], [178, -1452, 14]], roads: [[[240, -1380], [250, -1420], [278, -1446]], [[228, -1380], [196, -1430], [182, -1448]]] },
  { id: 'ruins', name: 'Ruins Isle', x: 792, z: -402, rx: 88, rz: 76, h: 12, seed: 11, pads: [[792, -402, 30], [716, -398, 8]], roads: [[[718, -398], [760, -400]]] },
  { id: 'cay', name: 'Coconut Cay', x: 652, z: 468, rx: 44, rz: 36, h: 3.5, seed: 5, pads: [] },
  { id: 'gull', name: 'Gull Rock', x: -282, z: -768, rx: 32, rz: 27, h: 14, seed: 9, rocky: 1, pads: [] },
];
const REGION_NAMES = { bay: 'Banana Bay', wilds: 'Monkey Mountain Wilds', lighthouse: 'Lighthouse Key', skull: 'Skull Key', ruins: 'Ruins Isle', cay: 'Coconut Cay', gull: 'Gull Rock', sea: 'Open Water' };

// ---------------------------------------------------------------- terrain
function wildNatural(x, z) {
  const B = WILD.box, hx = (B[1] - B[0]) / 2, hz = (B[3] - B[2]) / 2, cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2, rr = 150;
  const qx = Math.abs(x - cx) - hx + rr, qz = Math.abs(z - cz) - hz + rr;
  let sd = Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr;
  sd += fbm(x / 210, z / 210, 3) * 45 + vnoise(x / 55, z / 55) * 7;
  if (sd > 130) return -99;
  if (sd > 0) return -2.4 - sd * 0.1 - Math.max(0, sd - 50) * 0.6;              // the shelf into the sea, then the deep
  const inl = -sd; let h = -2.4 + Math.min(inl, 50) * 0.08;                      // beach
  const m = sstep(18, 150, inl);                                                 // hills only away from the shore
  h += m * (6 + 14 * fbm(x / 230 + 3.1, z / 230 - 1.7, 4) + 5 * fbm(x / 70, z / 70, 2));
  for (const P of WILD.peaks) { const d = Math.hypot(x - P[0], z - P[1]) / P[3]; if (d < 2.3) h += P[2] * Math.exp(-d * d * 1.6) * (0.85 + 0.5 * (ridged(x / 110 + P[0] * 0.01, z / 110, 4) - 0.5)) * m; }
  return h;
}
function wildCoast(x, z) {        // signed distance to the wilds' coast (negative inland)
  const B = WILD.box, hx = (B[1] - B[0]) / 2, hz = (B[3] - B[2]) / 2, cx = (B[0] + B[1]) / 2, cz = (B[2] + B[3]) / 2, rr = 150, qx = Math.abs(x - cx) - hx + rr, qz = Math.abs(z - cz) - hz + rr;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - rr + fbm(x / 210, z / 210, 3) * 45 + vnoise(x / 55, z / 55) * 7; }
function flattenLot(h, x, z, lot, blend) { const d = rectDist(lot, x, z); if (d >= blend) return h; return h + (DECK_Y - h) * (1 - sstep(0, blend, d)); }
function flattenPads(h, x, z, pads) { for (const p of pads) { const d = Math.hypot(x - p[0], z - p[1]); if (d < p[2] + 16) h += (p[3] - h) * (1 - sstep(p[2], p[2] + 16, d)); } return h; }
function wildBase(x, z) { let h = wildNatural(x, z); if (h < -90) return h; h = flattenLot(h, x, z, WILD.lot, 34); return flattenPads(h, x, z, WILD.pads); }

// dirt roads: resampled every 8 m, heights from the ground they cross (smoothed), bucketed in a 32 m grid
const RGRID = new Map(), RG = 32, _road = [99, 0];
function buildRoadNet(list, baseFn, pinned) {
  for (const road of list) {
    const P = []; for (let i = 0; i < road.length - 1; i++) { const [ax, az] = road[i], [bx, bz] = road[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 8)); for (let k = 0; k < n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
    P.push(road[road.length - 1]);
    let y = P.map(p => baseFn(p[0], p[1])); const pin = P.map(p => pinned(p[0], p[1]));
    for (let pass = 0; pass < 6; pass++) y = y.map((v, i) => pin[i] != null ? pin[i] : (y[Math.max(0, i - 1)] + 2 * v + y[Math.min(y.length - 1, i + 1)]) / 4);
    for (let i = 0; i < P.length - 1; i++) { const s = [P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], y[i], y[i + 1]];
      for (let gx = Math.floor((Math.min(s[0], s[2]) - 14) / RG); gx <= Math.floor((Math.max(s[0], s[2]) + 14) / RG); gx++) for (let gz = Math.floor((Math.min(s[1], s[3]) - 14) / RG); gz <= Math.floor((Math.max(s[1], s[3]) + 14) / RG); gz++) {
        const k = gx + ',' + gz; if (!RGRID.has(k)) RGRID.set(k, []); RGRID.get(k).push(s); } }
  }
}
function roadAt(x, z) { const l = RGRID.get(Math.floor(x / RG) + ',' + Math.floor(z / RG)); _road[0] = 99; if (!l) return _road;
  for (const s of l) { const r = segInfo(x, z, s[0], s[1], s[2], s[3]); if (r[0] < _road[0]) { _road[0] = r[0]; _road[1] = s[4] + (s[5] - s[4]) * r[1]; } } return _road; }
function applyRoads(h, x, z) { const r = roadAt(x, z); if (r[0] < 11) h += (r[1] - h) * (1 - sstep(4.2, 11, r[0])); return h; }
// keep the ground clear under the elevated highway (it runs out to x = -1315 / x = 1295 / z = -1315)
function corridorCap(h, x, z) {
  if (x < -540 && x > -1316 && Math.abs(z - 180) < 70) h = Math.min(h, 5.2 + Math.max(0, Math.abs(z - 180) - 10) * 0.6);
  if (x > 540 && x < 1296 && Math.abs(z - 180) < 70) h = Math.min(h, 5.2 + Math.max(0, Math.abs(z - 180) - 10) * 0.6);
  if (z < -540 && z > -1316 && Math.abs(x - 240) < 70) h = Math.min(h, 5.2 + Math.max(0, Math.abs(x - 240) - 10) * 0.6);
  return h; }
function wildH(x, z) {
  let h = wildBase(x, z); if (h < -90) return h;
  for (const R of WILD.rivers) { const d = polyDist(R.pts, x, z); if (d < R.w * 0.5 + 70) h = Math.min(h, Math.max(-3.4, -3.4 + (d - R.w * 0.5) * 0.55)); }
  const L = WILD.lake, dl = Math.hypot(x - L[0], z - L[1]) + vnoise(x / 40, z / 40) * 6; if (dl < L[2] + 90) h = Math.min(h, Math.max(-5.5, -5.5 + (dl - L[2] * 0.8) * 0.3));
  // roads go on last, so where the lake's basin reaches a road the road stays level on an embankment instead of dipping
  h = applyRoads(h, x, z); return corridorCap(h, x, z);
}
function islandNatural(I, x, z) {
  const dx = (x - I.x) / I.rx, dz = (z - I.z) / I.rz, a = Math.atan2(dz, dx);
  const d = Math.hypot(dx, dz) * (1 + 0.14 * vnoise(Math.cos(a) * 2 + I.seed, Math.sin(a) * 2 - I.seed) + 0.05 * vnoise(x / 25, z / 25));
  if (d > 1.9) return -99;
  const core = 1 - d; let h = core > -0.16 ? -2.2 + clamp(core / 0.16, -1, 1) * 2.5 : Math.max(-60, -4.7 + (core + 0.16) * 20 + Math.min(0, core + 0.5) * 60);          // the shelf runs down to the deep, so no square of shallows round its patch of ground
  if (core > 0.16) { const t = (core - 0.16) / 0.84; h += I.h * Math.pow(t, I.rocky ? 0.75 : 1.25) * (0.85 + 0.3 * fbm(x / 60 + I.seed, z / 60, 3)) + (I.rocky ? Math.max(0, ridged(x / 30, z / 30, 2) - 0.55) * 10 * t : 0); }
  return h; }
function islandBase(I, x, z) { let h = islandNatural(I, x, z); if (h < -90) return h; if (I.lot) h = flattenLot(h, x, z, I.lot, 36); return flattenPads(h, x, z, I.pads); }
function islandH(I, x, z) { let h = islandBase(I, x, z); if (h < -90) return h; return corridorCap(applyRoads(h, x, z), x, z); }
// everything outside the city's square (called by terrainH there); -99 where there is only sea
function outerH(x, z) {
  const B = WILD.box; let h = -99;
  if (x > B[0] - 140 && x < B[1] + 140 && z > B[2] - 140 && z < B[3] + 140) h = wildH(x, z);
  for (const I of ISLANDS) if (Math.abs(x - I.x) < I.rx * 1.9 && Math.abs(z - I.z) < I.rz * 1.9) { const v = islandH(I, x, z); if (v > h) h = v; }
  if (inBayBox(x, z, 140)) { const v = bayH(x, z); if (v > h) h = v; }          // Banana Bay (bay.js)
  return h; }
function regionAt(x, z) {
  const B = WILD.box; if (x > B[0] - 60 && x < B[1] + 20 && z > B[2] - 60 && z < B[3] + 60) return 'wilds';
  if (inBayBox(x, z, 40) && bayNatural(x, z) > -2.4) return 'bay';
  for (const I of ISLANDS) if (Math.hypot((x - I.x) / I.rx, (z - I.z) / I.rz) < 1.25) return I.id;
  return 'sea'; }
// ground texture weights [grass, sand, pavement/rock, mud]
function splatOuter(x, z, y) {
  if (y < -0.6) return [0, 1, 0, 0];
  const e = 2, s = Math.hypot(terrainH(x + e, z) - terrainH(x - e, z), terrainH(x, z + e) - terrainH(x, z - e)) / (2 * e);
  const n = fbm(x / 45, z / 45, 2), r = roadAt(x, z)[0];
  let w = n > 0.15 ? [0.55, 0, 0, 0.45] : [0.9, 0.05, 0, 0.05];                  // meadow / forest floor
  if (y > 96) w = [0.25, 0.25, 0.5, 0];                                          // bare high ground
  const rock = sstep(0.55, 0.95, s); w = w.map((v, i) => v * (1 - rock) + [0, 0.15, 0.55, 0.3][i] * rock);
  const bay = inBayBox(x, z, 0) && x > -700, sand = bay ? 1 - sstep(0.3, 1.3, y) : 1 - sstep(0.9, 2.4, y); w = w.map((v, i) => v * (1 - sand) + [0, 1, 0, 0][i] * sand);
  if (r < 7) { const k = 1 - sstep(4.5, 7, r); w = w.map((v, i) => v * (1 - k) + [0.05, 0.2, 0, 0.75][i] * k); }
  const lot = [WILD.lot, ...ISLANDS.filter(I => I.lot).map(I => I.lot)].some(L => rectDist(L, x, z) < 1); if (lot) w = [0, 0.25, 0.45, 0.3];
  return w; }

// heights of the building pads: the ground there before flattening (+ the lots pinned at deck height on the roads)
for (const p of WILD.pads) p[3] = wildNatural(p[0], p[1]);
for (const I of ISLANDS) for (const p of I.pads) p[3] = Math.max(0.6, islandNatural(I, p[0], p[1]));
WILD.pads[6][3] = Math.max(1.2, WILD.pads[6][3]);
buildRoadNet(WILD_ROADS, wildBase, (x, z) => rectDist(WILD.lot, x, z) < 0.5 ? DECK_Y : null);
for (const I of ISLANDS) if (I.roads) buildRoadNet(I.roads, (x, z) => islandBase(I, x, z), (x, z) => I.lot && rectDist(I.lot, x, z) < 0.5 ? DECK_Y : null);
