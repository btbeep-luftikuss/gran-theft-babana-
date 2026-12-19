// ============================================================================ islands2.js - the outer islands: the map, three times over
// Nine more islands out in the open sea, two of them whole neighborhoods:
//   Coconut Grove  - a flat island suburb: curving streets, houses with yards, pools, palms, parked cars, a harbor
//   Palm Heights   - a hill suburb: streets winding up the slopes, mansions round the top, a lookout
//   Big Banana Jungle (the biggest island), Mount Mango (a volcano with a lava crater), Pearl Resort, Turtle Island,
//   Sandbar Atoll and Far Point lighthouse.
// Every house is a real house: it has a front door and an inside (interior.js), and you can burgle it. Boats at each
// neighborhood's harbor; Banana Cabs (cab.js) goes there too. The map (M) now shows the whole archipelago.
'use strict';
const HOODS = {};          // id -> { streets: [[name, pts]], houses: [{x, z, yaw, kind, street, n}], docks: [] }
(() => {
  const isle = (o) => ({ pads: [], roads: [], ...o });
  const NEW = [
    isle({ id: 'grove', name: 'Coconut Grove', x: 2350, z: -650, rx: 380, rz: 300, h: 7, seed: 21, hood: 1 }),
    isle({ id: 'heights', name: 'Palm Heights', x: 600, z: 2450, rx: 420, rz: 340, h: 36, seed: 25, hood: 1 }),
    isle({ id: 'jungle', name: 'Big Banana Jungle', x: -3150, z: 1100, rx: 700, rz: 560, h: 64, seed: 31, cell: 8 }),
    isle({ id: 'volcano', name: 'Mount Mango', x: -2600, z: -2500, rx: 520, rz: 480, h: 150, seed: 37, rocky: 1, volcano: 1, cell: 8 }),
    isle({ id: 'resort', name: 'Pearl Resort Isle', x: 3100, z: -2900, rx: 260, rz: 200, h: 6, seed: 41 }),
    isle({ id: 'turtle', name: 'Turtle Island', x: -900, z: 3100, rx: 240, rz: 200, h: 14, seed: 59 }),
    isle({ id: 'atoll', name: 'Sandbar Atoll', x: 3300, z: 1600, rx: 120, rz: 70, h: 2.5, seed: 43 }),
    isle({ id: 'atoll2', name: 'Sandbar Atoll', x: 3480, z: 1790, rx: 90, rz: 60, h: 2.2, seed: 47 }),
    isle({ id: 'farpoint', name: 'Far Point', x: 300, z: -3300, rx: 110, rz: 90, h: 34, seed: 53, rocky: 1 }),
  ];
  // Mount Mango: a crater at the top
  const IN = islandNatural; islandNatural = function (I, x, z) { let h = IN(I, x, z); if (I.volcano && h > -90) { const d = Math.hypot((x - I.x) / I.rx, (z - I.z) / I.rz); if (d < 0.2) h -= (1 - d / 0.2) ** 1.6 * I.h * 0.42; } return h; };
  // ---------------------------------------------------------------- neighborhood street plans
  const TAU2 = Math.PI * 2, ellipse = (I, R, n, wob) => { const out = []; for (let a = 0; a <= n; a++) { const t = a / n * TAU2; out.push([I.x + Math.cos(t) * I.rx * R * (1 + wob * Math.sin(3 * t + I.seed)), I.z + Math.sin(t) * I.rz * R * (1 + wob * Math.cos(2 * t + I.seed))]); } return out; };
  const line = (a, b, n, bend) => { const out = []; for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(t * Math.PI) * bend, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; out.push([a[0] + dx * t - dz / L * s, a[1] + dz * t + dx / L * s]); } return out; };
  const G = NEW[0], H = NEW[1];
  HOODS.grove = { I: G, streets: [['Coconut Loop', ellipse(G, 0.52, 28, 0.07)], ['Mango Avenue', line([G.x - G.rx * 0.82, G.z + 6], [G.x + G.rx * 0.8, G.z - 4], 10, 18)], ['Lime Street', line([G.x + 8, G.z - G.rz * 0.8], [G.x - 6, G.z + G.rz * 0.8], 8, -14)],
      ['Harbor Road', line([G.x - G.rx * 0.82, G.z + 6], [G.x - G.rx * 1.02, G.z + 30], 3, 0)], ['Papaya Court', line([G.x + G.rx * 0.3, G.z + G.rz * 0.25], [G.x + G.rx * 0.62, G.z + G.rz * 0.5], 4, 10)]], houses: [], dock: [G.x - G.rx * 1.02, G.z + 30] };
  HOODS.heights = { I: H, streets: [['Palm Heights Drive', ellipse(H, 0.62, 30, 0.06)], ['Crest Circle', ellipse(H, 0.28, 18, 0.08)], ['Summit Road', line([H.x + H.rx * 0.62, H.z + 8], [H.x + H.rx * 0.28, H.z - 4], 6, 26)],
      ['Switchback Lane', line([H.x - H.rx * 0.55, H.z - H.rz * 0.3], [H.x - H.rx * 0.22, H.z - H.rz * 0.16], 6, -22)], ['Bayview Road', line([H.x - 10, H.z - H.rz * 0.62], [H.x - 20, H.z - H.rz * 1.03], 4, 8)]], houses: [], dock: [H.x - 20, H.z - H.rz * 1.03] };
  // houses: both sides of every street, facing it, on a flattened pad; mansions round the top of Palm Heights
  for (const [id, Hd] of Object.entries(HOODS)) { const I = Hd.I, all = Hd.streets.map(s => s[1]); let num = 10;
    for (const [sname, pts] of Hd.streets) { if (/Harbor|Bayview/.test(sname)) continue; let acc = 0;
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = (acc > 0 ? 28 - acc : 0); s < L; s += 28) { const t = s / L, px = a[0] + (b[0] - a[0]) * t, pz = a[1] + (b[1] - a[1]) * t, nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
          for (const sd of [-1, 1]) { const top = id === 'heights' && sname === 'Crest Circle', off = top ? 24 : 18, x = px + nx * sd * off, z = pz + nz * sd * off;
            if (IN(I, x, z) < 1.6 || IN(I, x + nx * sd * 10, z + nz * sd * 10) < 1.0) continue; if (all.some(q => polyDist(q, x, z) < (top ? 20 : 14))) continue; if (Hd.houses.some(h => Math.hypot(h.x - x, h.z - z) < (top ? 34 : 23))) continue;
            Hd.houses.push({ x, z, yaw: Math.atan2(px - x, pz - z), kind: top ? 'mansion' : 'house', street: sname, n: num, nx: nx * sd, nz: nz * sd }); num += 2; I.pads.push([x, z, top ? 16 : 11]); } }
        acc = (acc + L) % 28; } }
    for (const [, pts] of Hd.streets) I.roads.push(pts); }
  // a little shopping strip on Mango Avenue and a lookout on top of Palm Heights
  HOODS.grove.plaza = [G.x + 60, G.z - 34]; G.pads.push([G.x + 60, G.z - 34, 22]); HOODS.heights.lookout = [H.x + 4, H.z + 2]; H.pads.push([H.x + 4, H.z + 2, 14]);
  // the resort: one big flat lot; Far Point: a pad for the lighthouse
  NEW[4].pads.push([NEW[4].x, NEW[4].z, 40]); NEW[8].pads.push([NEW[8].x + 30, NEW[8].z - 20, 10]);
  for (const I of NEW) { ISLANDS.push(I); REGION_NAMES[I.id] = I.name; if (typeof DISTRICT_NAMES !== 'undefined') DISTRICT_NAMES[I.id] = I.name; for (const p of I.pads) p[3] = Math.max(0.9, IN(I, p[0], p[1])); if (I.roads.length) buildRoadNet(I.roads, (x, z) => islandBase(I, x, z), () => null); }
})();

// ---------------------------------------------------------------- placing everything (after the wilds and islands are generated)
(() => { const GO = genOutdoors; genOutdoors = function (W) { GO(W); try { genIslands2(W); } catch (e) { console.warn('islands2', e); } }; })();
function genIslands2(W) {
  const P = W.world.places, put = (aid, x, z, yaw, sc, meta, y) => { if (!W.assets[aid]) return; P.push([aid, x, y != null ? y : terrainH(x, z), z, (yaw || 0) * 180 / Math.PI, sc || 1, null, null, meta || null]); };
  const poi = (id, name, x, z, icon, region, extra) => W.wildPOI.push({ id, name, x, z, icon, region, ...(extra || {}) });
  const R = (a, b) => { let s = (Math.abs(a * 73856093 ^ b * 19349663) % 100003) / 100003; return s; };
  const veg = /^(od_pine|od_oak|od_dead|tree_banyan|palm$|bush$|od_flowers|grass_clump|od_boulder|od_fern|od_reeds|od_banana|od_pine_snow)/;
  // 1. clear the generated forest off house lots, the plaza, the resort and the crater
  const clear = []; for (const Hd of Object.values(HOODS)) { for (const h of Hd.houses) clear.push([h.x, h.z, h.kind === 'mansion' ? 20 : 15]); }
  clear.push([...HOODS.grove.plaza, 34], [...HOODS.heights.lookout, 20]); const RS = ISLANDS.find(i => i.id === 'resort'), VO = ISLANDS.find(i => i.id === 'volcano'), FP = ISLANDS.find(i => i.id === 'farpoint');
  clear.push([RS.x, RS.z, 70], [VO.x, VO.z, VO.rx * 0.24], [FP.x + 30, FP.z - 20, 14]);
  const thin = { jungle: 0.72, volcano: 0.5, grove: 0.4, heights: 0.55 }; const inIsle = (id, x, z) => { const I = ISLANDS.find(i => i.id === id); return I && Math.abs(x - I.x) < I.rx * 1.4 && Math.abs(z - I.z) < I.rz * 1.4; };
  for (let i = P.length - 1; i >= 0; i--) { const r = P[i]; if (!veg.test(r[0])) continue; const x = r[1], z = r[3];
    if (clear.some(c => Math.hypot(x - c[0], z - c[1]) < c[2])) { P.splice(i, 1); continue; }
    let gone = false; for (const id in thin) if (inIsle(id, x, z) && R(Math.round(x), Math.round(z)) > thin[id]) { P.splice(i, 1); gone = true; break; } if (gone) continue;
    // Big Banana Jungle is a jungle: banyans, palms and banana plants instead of pines and oaks
    if (/^od_(pine|oak|dead)/.test(r[0]) && inIsle('jungle', x, z)) { const q = R(Math.round(x) + 5, Math.round(z) - 9), aid = q < 0.38 ? 'tree_banyan' : q < 0.62 ? 'palm' : 'od_banana' + Math.floor(q * 30) % 3; if (W.assets[aid]) { r[0] = aid; r[5] = aid === 'tree_banyan' ? 0.7 + q * 0.4 : 0.85 + q * 0.4; r[8] = { wt: aid === 'palm' ? 'palm' : aid === 'tree_banyan' ? 'banyan' : W.assets[aid].wt }; } } }
  // 2. the neighborhoods
  const asphalt = (pts, id) => { const b = new MeshBuilder(); b.group(id + '_m', { rough: 0.9 }); let minx = 1e9, maxx = -1e9, minz = 1e9, maxz = -1e9; const L = typeof crSample === 'function' ? crSample(pts, 3) : pts; const cx = L.reduce((s, p) => s + p[0], 0) / L.length, cz = L.reduce((s, p) => s + p[1], 0) / L.length; let prev = null, prevC = null;
    for (let i = 0; i < L.length; i++) { const p = L[i], q = L[Math.min(L.length - 1, i + 1)], o = L[Math.max(0, i - 1)], dx = q[0] - o[0], dz = q[1] - o[1], l = Math.hypot(dx, dz) || 1, nx = dz / l, nz = -dx / l;
      const A = [p[0] + nx * 3.6, p[1] + nz * 3.6], B = [p[0] - nx * 3.6, p[1] - nz * 3.6], ya = terrainH(A[0], A[1]) + 0.12, yb = terrainH(B[0], B[1]) + 0.12, col = [0.25, 0.26, 0.28].map(v => v * (0.95 + 0.08 * _hh(i, 5)));
      const ia = b.vert([A[0] - cx, ya, A[1] - cz], [0, 1, 0], col, [A[0] / 4, A[1] / 4]), ib = b.vert([B[0] - cx, yb, B[1] - cz], [0, 1, 0], col, [B[0] / 4, B[1] / 4]); if (prev) b.quad(prev[1], ib, ia, prev[0]); prev = [ia, ib];
      const cA = [p[0] + nx * 0.12, p[1] + nz * 0.12], cB = [p[0] - nx * 0.12, p[1] - nz * 0.12], yc = (ya + yb) / 2 + 0.02, dash = (i % 4) < 2 ? [0.95, 0.8, 0.2] : col;          // a dashed yellow centre line
      const ja = b.vert([cA[0] - cx, yc, cA[1] - cz], [0, 1, 0], dash, [0, 0]), jb = b.vert([cB[0] - cx, yc, cB[1] - cz], [0, 1, 0], dash, [0, 0]); if (prevC) b.quad(prevC[1], jb, ja, prevC[0]); prevC = [ja, jb];
      for (const v of [A, B]) { minx = Math.min(minx, v[0]); maxx = Math.max(maxx, v[0]); minz = Math.min(minz, v[1]); maxz = Math.max(maxz, v[1]); } }
    W.meshes[id] = b.build(W.R, id, { icap: 2 }); W.meshes[id].noShadow = true; W.assets[id] = { cols: [], bb: [[minx - cx, -2, minz - cz], [maxx - cx, 30, maxz - cz]], far: 1 }; P.push([id, cx, 0, cz, 0, 1, null, null, { far: 1 }]); };
  const shore = (x, z, tx, tz) => { const L = Math.hypot(tx - x, tz - z), n = Math.ceil(L / 2); for (let i = 0; i <= n; i++) { const qx = x + (tx - x) * i / n, qz = z + (tz - z) * i / n; if (terrainH(qx, qz) < W.seaY + 0.2) return [qx, qz]; } return [tx, tz]; };
  const shirts = ['#e05a4a', '#3a7ad8', '#f2c23c', '#2a9a6a', '#b05ad0', '#f08a2a', '#eeeeee'], who = ['Resident', 'Neighbor', 'Dog walker', 'Jogger', 'Gardener', 'Retiree', 'Teen'];
  let si = 0; for (const [id, Hd] of Object.entries(HOODS)) { const I = Hd.I;
    Hd.streets.forEach(([nm, pts], k) => asphalt(pts, `hood_${id}_${k}`));
    // street lamps along every street
    for (const [, pts] of Hd.streets) { let acc = 0, side = 1; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 46 - acc; s < L; s += 46) { const t = s / L, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, nx = (b[1] - a[1]) / L * side, nz = -(b[0] - a[0]) / L * side; side = -side;
          const lx = x + nx * 5.2, lz = z + nz * 5.2; if (terrainH(lx, lz) < 0.8) continue; put('street_lamp', lx, lz, Math.atan2(-nx, -nz), 1); if ((si++) % 2 === 0) W.wildLights.push([lx, terrainH(lx, lz) + 4.4, lz, 11, [1, 0.82, 0.55]]); } acc = (acc + L) % 46; } }
    // the houses and their yards
    for (const h of Hd.houses) { const y = terrainH(h.x, h.z), fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), rx = fz, rz = -fx, r1 = R(Math.round(h.x), Math.round(h.z)), r2 = R(Math.round(h.z) + 7, Math.round(h.x) - 3);
      put(h.kind, h.x, h.z, h.yaw, h.kind === 'mansion' ? 1 : 0.95 + r1 * 0.12, null, y);
      const name = `${h.n} ${h.street}`; W.points.push({ type: h.kind, x: h.x + fx * 7, z: h.z + fz * 7, y, name, yaw: h.yaw * 180 / Math.PI, hood: id });
      put('mailbox', h.x + fx * 12.5 + rx * 3, h.z + fz * 12.5 + rz * 3, h.yaw, 1); put(r2 < 0.5 ? 'palm' : 'street_palm', h.x + fx * 9 - rx * 6, h.z + fz * 9 - rz * 6, r1 * 6, 0.8 + r2 * 0.3, { wt: 'palm' });
      if (r1 < 0.55) put('palm', h.x - fx * 8 + rx * 7, h.z - fz * 8 + rz * 7, r2 * 6, 0.9 + r1 * 0.3, { wt: 'palm' }); if (r2 > 0.35) put('bush', h.x + fx * 6 + rx * 5, h.z + fz * 6 + rz * 5, r1 * 6, 0.9);
      put('od_flowers' + Math.floor(r2 * 4), h.x + fx * 7 - rx * 2, h.z + fz * 7 - rz * 2, r1 * 6, 1);
      if (r1 > 0.6 || h.kind === 'mansion') put('pool', h.x - fx * (h.kind === 'mansion' ? 14 : 10), h.z - fz * (h.kind === 'mansion' ? 14 : 10), h.yaw, 1, null, y);
      if (r2 < 0.24) put(r1 < 0.5 ? 'car_sedan' : 'car_suv', h.x + fx * 6 + rx * 8.5, h.z + fz * 6 + rz * 8.5, h.yaw + Math.PI / 2 * (r1 < 0.25 ? 1 : -1), 1, { car: 1 });
      for (const sd of [-1, 1]) put('fence', h.x + rx * sd * 9 - fx * 2, h.z + rz * sd * 9 - fz * 2, h.yaw + Math.PI / 2, 1);
      if (r2 > 0.5) { const two = r1 > 0.55, q = [{ x: h.x + fx * 8.5, z: h.z + fz * 8.5, yaw: h.yaw, act: two ? 'chat' : r1 < 0.3 ? 'idle' : 'phone', name: who[Math.floor(r1 * who.length)], shirt: shirts[Math.floor(r2 * shirts.length) % shirts.length] }]; if (two) q.push({ x: h.x + fx * 8.5 + rx * 1.3, z: h.z + fz * 8.5 + rz * 1.3, yaw: h.yaw + Math.PI * 0.8, act: 'chat', name: who[Math.floor(r2 * who.length)], shirt: shirts[(Math.floor(r1 * 9)) % shirts.length] }); W.wildPeds.push({ at: [h.x, h.z], peds: q }); } }
    // a harbor: pier + boat rental, facing the city
    const [dx, dz] = Hd.dock, [sx, sz] = shore(dx, dz, dx + (dx - I.x) * 0.6, dz + (dz - I.z) * 0.6), yaw = Math.atan2(sx - dx, sz - dz);
    put('pier', sx + Math.sin(yaw) * 10, sz + Math.cos(yaw) * 10, yaw, 1, null, 0); put('stall', dx, dz, yaw + Math.PI, 1);
    W.rentals.push({ id: 'hood_' + id, name: `${I.name} Harbor`, x: dx, z: dz, spawn: [sx + Math.sin(yaw) * 26 + Math.cos(yaw) * 5, sz + Math.cos(yaw) * 26 - Math.sin(yaw) * 5], yaw });
    poi(id, I.name, I.x, I.z, '🏡', id, { known: 1 }); poi(id + '_harbor', `${I.name} Harbor`, dx, dz, '⛵', id, { known: 1 }); }
  // Coconut Grove's shops; Palm Heights' lookout
  { const [px, pz] = HOODS.grove.plaza, y = terrainH(px, pz); const shops = Object.keys(W.assets).filter(k => /^bld_shops_\d/.test(k)); for (let i = 0; i < 3 && shops.length; i++) put(shops[(i * 2) % shops.length], px - 22 + i * 22, pz - 8, 0, 0.8, null, y);
    put('parkbench', px - 10, pz + 10, Math.PI, 1); put('parkbench', px + 10, pz + 10, Math.PI, 1); put('palm', px - 28, pz + 12, 0, 1, { wt: 'palm' }); put('palm', px + 28, pz + 12, 1, 1, { wt: 'palm' }); put('car_sedan', px + 4, pz + 14, Math.PI / 2, 1, { car: 1 });
    W.wildPeds.push({ at: [px, pz], peds: [{ x: px - 4, z: pz + 6, yaw: Math.PI, act: 'chat', name: 'Shopper', shirt: '#f08a2a' }, { x: px - 2, z: pz + 7, yaw: 0, act: 'chat', name: 'Shopper', shirt: '#3a7ad8' }] }); poi('grove_plaza', 'Grove Plaza', px, pz, '🛍', 'grove', { known: 1 }); }
  { const [lx, lz] = HOODS.heights.lookout, y = terrainH(lx, lz); put('od_lookout', lx, lz, 0.3, 1, null, y); put('parkbench', lx + 8, lz + 5, 2, 1); W.viewpoints.push({ id: 'heights', name: 'Palm Heights Lookout', x: lx, y: y + 14.3, z: lz, reveals: ['heights', 'grove', 'turtle', 'jungle'] }); poi('heights_lookout', 'Palm Heights Lookout', lx, lz, '▲', 'heights'); }
  // 3. the wild islands
  { const I = ISLANDS.find(i => i.id === 'jungle'), x = I.x + 80, z = I.z - 40, y = terrainH(x, z); put('od_cabin', x, z, 0.4, 1, null, y); W.wildDoors.push({ x: x + Math.sin(0.4) * 3.6, z: z + Math.cos(0.4) * 3.6, yaw: 0.4, kind: 'hermit', name: "EXPLORER'S CAMP" });
    put('od_tent0', x - 10, z + 6, 0.8); put('od_campfire', x - 4, z + 10); W.campfires.push([x - 4, terrainH(x - 4, z + 10), z + 10]); W.wildLights.push([x - 4, terrainH(x - 4, z + 10) + 1.2, z + 10, 14, [1, 0.5, 0.18]]);
    put('od_chest', x + 6, z + 8, 1.1); W.chests.push({ id: 'jungle', x: x + 6, z: z + 8, cash: 3000, items: ['jewelbox', 'watch'], name: 'the explorer\'s footlocker' }); poi('jungle', 'Big Banana Jungle', I.x, I.z, '🌴', 'jungle'); poi('jungle_camp', "Explorer's Camp", x, z, '⛺', 'jungle'); }
  { const I = VO, y = terrainH(I.x, I.z); const b = new MeshBuilder(); b.group('lava', { rough: 0.6, em: [1, 0.35, 0.06, 6] }); const n = 24, r = I.rx * 0.12; const c = b.vert([0, 0, 0], [0, 1, 0], [1, 0.4, 0.1], [0, 0]); let first = -1, last = -1;
    for (let k = 0; k <= n; k++) { const a = k / n * Math.PI * 2, v = b.vert([Math.cos(a) * r, 0, Math.sin(a) * r], [0, 1, 0], [1, 0.3 + 0.2 * Math.sin(a * 5), 0.05], [0, 0]); if (last >= 0) b.tri(c, v, last); else first = v; last = v; }
    W.meshes.lava_pool = b.build(W.R, 'lava_pool', { icap: 1 }); W.meshes.lava_pool.noShadow = true; W.assets.lava_pool = { cols: [], bb: [[-r, -1, -r], [r, 1, r]], far: 1 };
    let ly = y; for (let k = 0; k < 8; k++) ly = Math.min(ly, terrainH(I.x + Math.cos(k) * r * 0.7, I.z + Math.sin(k) * r * 0.7)); P.push(['lava_pool', I.x, ly + 0.6, I.z, 0, 1, null, null, { far: 1 }]);
    W.wildLights.push([I.x, ly + 6, I.z, 60, [1, 0.35, 0.08]]); const rim = [I.x + I.rx * 0.21, I.z]; const ry = terrainH(rim[0], rim[1]);
    W.viewpoints.push({ id: 'volcano', name: 'Mount Mango Crater Rim', x: rim[0], y: ry + 2, z: rim[1], reveals: ['volcano', 'jungle', 'farpoint'] }); put('od_chest', rim[0] - 3, rim[1] + 4, 0.2); W.chests.push({ id: 'volcano', x: rim[0] - 3, z: rim[1] + 4, cash: 5000, items: ['trophy'], name: 'a volcanologist\'s strongbox' });
    poi('volcano', 'Mount Mango (volcano)', I.x, I.z, '🌋', 'volcano'); }
  { const I = RS, y = terrainH(I.x, I.z); put('mansion', I.x, I.z, Math.PI, 1.3, null, y); W.points.push({ type: 'mansion', x: I.x, z: I.z - 12, name: 'The Pearl Resort', yaw: 180, hood: 'resort' });
    for (let k = 0; k < 3; k++) put('pool', I.x - 22 + k * 22, I.z - 28, 0, 1, null, y); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; put('palm', I.x + Math.cos(a) * 48, I.z + Math.sin(a) * 40, a, 1, { wt: 'palm' }); }
    put('stall', I.x + 30, I.z - 36, 0, 1); put('cart', I.x - 30, I.z - 40, 0.4, 1, { car: 1 }); put('hammock', I.x + 12, I.z - 52, 0.2, 1);
    W.wildPeds.push({ at: [I.x, I.z - 30], peds: [0, 1, 2, 3, 4].map(k => ({ x: I.x - 20 + k * 9, z: I.z - 36, yaw: Math.PI, act: k % 2 ? 'phone' : 'idle', name: ['Tourist', 'Lifeguard', 'Tourist', 'Bartender', 'Tourist'][k], shirt: shirts[k] })) });
    const [sx, sz] = shore(I.x, I.z - 30, I.x, I.z - 400); put('pier', sx, sz - 10, Math.PI, 1, null, 0); W.rentals.push({ id: 'resort', name: 'Pearl Resort Marina', x: sx, z: sz + 8, spawn: [sx + 5, sz - 26], yaw: Math.PI, free: 1 });
    poi('resort', 'Pearl Resort', I.x, I.z, '🏨', 'resort', { known: 1 }); }
  { const I = FP, x = I.x + 30, z = I.z - 20, y = terrainH(x, z), yaw = Math.atan2(I.x - x, I.z - z); put('od_lighthouse', x, z, yaw, 1, null, y); W.wildDoors.push({ x: x + Math.sin(yaw) * 3.3, z: z + Math.cos(yaw) * 3.3, yaw, kind: 'lighthouse', name: 'FAR POINT LIGHT' });
    W.lighthouses.push([x, y + 25.7, z]); W.wildLights.push([x, y + 25.7, z, 26, [1, 0.9, 0.6]]); W.viewpoints.push({ id: 'farpoint', name: 'Far Point Gallery', x: x + 2.4, y: y + 24.4, z, reveals: ['farpoint', 'volcano', 'resort'] }); poi('farpoint', 'Far Point Light', x, z, '☼', 'farpoint'); }
  { const I = ISLANDS.find(i => i.id === 'turtle'); put('hammock', I.x, I.z, 0.3); put('od_chest', I.x + 4, I.z - 3, 1.2); W.chests.push({ id: 'turtle', x: I.x + 4, z: I.z - 3, cash: 1500, items: ['handbag', 'watch'], name: 'a beachcomber\'s chest' }); poi('turtle', 'Turtle Island', I.x, I.z, '🐢', 'turtle'); }
  for (const id of ['atoll', 'atoll2']) { const I = ISLANDS.find(i => i.id === id); for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2 + I.seed; put('palm', I.x + Math.cos(a) * I.rx * 0.4, I.z + Math.sin(a) * I.rz * 0.4, a, 0.9, { wt: 'palm' }); } }
  { const I = ISLANDS.find(i => i.id === 'atoll'); put('od_chest', I.x, I.z, 0.5); W.chests.push({ id: 'atoll', x: I.x, z: I.z, cash: 1200, items: ['watch'], name: 'a castaway\'s stash' }); poi('atoll', 'Sandbar Atoll', I.x, I.z, '🏝', 'atoll'); }
}

// ---------------------------------------------------------------- the map: a second, coarser picture of the whole archipelago under the detailed one
(() => { const hook = () => { if (typeof UI === 'undefined') return setTimeout(hook, 100); if (UI.prototype._outer) return; UI.prototype._outer = true;
    const BM = UI.prototype.buildMapImage; UI.prototype.buildMapImage = function (...a) { const r = BM.apply(this, a); try { buildOuterMap(this); if (Array.isArray(this.mapLabels)) for (const I of ISLANDS) if (I.seed >= 21 && I.id !== 'atoll2') this.mapLabels.push([I.name.toUpperCase(), I.x, I.z + I.rz * 1.15 + 40, 1]); } catch (e) { console.warn('outer map', e); } return r; };
    const DI = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (img, ...rest) { const ui = window.__mapUI;
      if (ui && img === ui.mapImg && rest.length === 2 && ui.mapOuter) { const B = ui.mapB, k = ui.mapK || 0.93, O = ui.mapOuter; DI.call(this, O.c, (O.B.x0 - B.x0) * k + rest[0], (O.B.z0 - B.z0) * k + rest[1], O.c.width * k / O.k, O.c.height * k / O.k); }
      return DI.call(this, img, ...rest); }; }; hook(); })();
function buildOuterMap(ui) { const B = { x0: -4100, x1: 4100, z0: -3900, z1: 3900 }, k = 0.26, sea = ui.g.W.seaY; window.__mapUI = ui;
  const c = document.createElement('canvas'); c.width = Math.round((B.x1 - B.x0) * k); c.height = Math.round((B.z1 - B.z0) * k); const x = c.getContext('2d');
  const st = 12, sw = Math.round((B.x1 - B.x0) / st), sh = Math.round((B.z1 - B.z0) / st), img = new ImageData(sw, sh), Hh = new Float32Array(sw * sh);
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const wx = B.x0 + (i + 0.5) * st, wz = B.z0 + (j + 0.5) * st; Hh[j * sw + i] = Math.max(-80, terrainH(wx, wz)); }
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const h = Hh[j * sw + i], o = (j * sw + i) * 4; let r, g, b;
    const wx = B.x0 + (i + 0.5) * st, wz = B.z0 + (j + 0.5) * st; r = 0; g = 0; b = 0;
    if (h > sea - 0.4) { const f = sstep(-0.25, 0.35, fbm(wx / 260 + 5, wz / 260 - 2, 3)); if (h < 1.6) { r = 228; g = 210; b = 158; } else if (h > 98) { r = 150; g = 146; b = 140; } else { r = lerp(104, 46, f); g = lerp(156, 104, f); b = lerp(80, 52, f); } const s2 = clamp(h / 140, 0, 1) * 30; r += s2; g += s2; b += s2;
      const slope = ((Hh[j * sw + Math.min(sw - 1, i + 1)] - Hh[j * sw + Math.max(0, i - 1)]) + (Hh[Math.min(sh - 1, j + 1) * sw + i] - Hh[Math.max(0, j - 1) * sw + i])) / (2 * st), shade = clamp(1 + slope * 0.55, 0.62, 1.32); r *= shade; g *= shade; b *= shade; }
    if (h < sea + 0.4) { const d = sea - h, k2 = sstep(0, 22, d), wr = lerp(118, 26, k2), wg = lerp(208, 98, k2), wb = lerp(212, 160, k2), land = clamp((h - sea) / 0.8 + 0.5, 0, 1); r = lerp(wr, r, land); g = lerp(wg, g, land); b = lerp(wb, b, land); }
    img.data[o] = r; img.data[o + 1] = g; img.data[o + 2] = b; img.data[o + 3] = 255; }
  const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh; tmp.getContext('2d').putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.drawImage(tmp, 0, 0, c.width, c.height);
  const T = (px, pz) => [(px - B.x0) * k, (pz - B.z0) * k];
  // the neighborhoods' streets and houses
  x.lineCap = 'round'; x.lineJoin = 'round'; for (const Hd of Object.values(HOODS)) { x.strokeStyle = '#4a4c52'; x.lineWidth = 8 * k * 1.6; for (const [, pts] of Hd.streets) { x.beginPath(); pts.forEach((p, i) => { const q = T(p[0], p[1]); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.stroke(); }
    for (const h of Hd.houses) { const q = T(h.x, h.z); x.fillStyle = h.kind === 'mansion' ? '#f0d9b5' : '#e8c9a0'; x.fillRect(q[0] - 2.2, q[1] - 2.2, 4.4, 4.4); } }
  ui.mapOuter = { c, B, k }; }
