// ============================================================================ islandlife.js - a little civilization on every island
// Each island gets a small settlement on the shore facing the city: a few huts, cottages or stilt houses (with insides
// you can walk into), a jetty with a couple of boats moored at it that you can take, lamps, a stall and some locals.
// Five new boats to find there: a dinghy, a fishing boat, a sailboat, a jet ski and a yacht.
'use strict';
Object.assign(VEH, {
  dinghy: { name: 'Dinghy', aid: 'veh_dinghy', wheel: null, wheels: [], r: 0, maxS: 15, acc: 4, turn: 1.8, seatY: 0.5, seatZ: -0.6, seatX: 0, len: 1.6, wid: 0.72, value: 500, boat: 1, tint: [0.6, 0.38, 0.2], paint: 1 },
  fishboat: { name: 'Fishing Boat', aid: 'veh_fishboat', wheel: null, wheels: [], r: 0, maxS: 20, acc: 4, turn: 1.0, seatY: 1.3, seatZ: -1.6, seatX: 0, len: 3.6, wid: 1.4, value: 3200, boat: 1, tint: [0.15, 0.35, 0.7], paint: 1 },
  sailboat: { name: 'Sailboat', aid: 'veh_sailboat', wheel: null, wheels: [], r: 0, maxS: 19, acc: 3.2, turn: 1.2, seatY: 0.75, seatZ: -1.6, seatX: 0, len: 3.0, wid: 0.95, value: 4500, boat: 1, tint: [0.95, 0.95, 0.96], paint: 1 },
  jetski: { name: 'Jet Ski', aid: 'veh_jetski', wheel: null, wheels: [], r: 0, maxS: 34, acc: 10, turn: 2.4, seatY: 0.75, seatZ: -0.25, seatX: 0, len: 1.45, wid: 0.55, value: 2500, boat: 1, tint: [0.95, 0.2, 0.15], paint: 1 },
  yacht: { name: 'Yacht', aid: 'veh_yacht', wheel: null, wheels: [], r: 0, maxS: 26, acc: 3.5, turn: 0.7, seatY: 2.4, seatZ: 1.2, seatX: 0, len: 6.5, wid: 2.1, value: 12000, boat: 1, tint: [0.97, 0.97, 0.98], paint: 1 },
});
Object.assign(HANDLING, {
  dinghy: { mass: 300, grip: 0.42, steer: 0.55, power: 0, roll: 0.05, pitch: 0.04, brake: 3, fwd: 1 }, fishboat: { mass: 4200, grip: 0.36, steer: 0.45, power: 0, roll: 0.03, pitch: 0.025, brake: 2.5, fwd: 1 },
  sailboat: { mass: 1800, grip: 0.4, steer: 0.48, power: 0, roll: 0.05, pitch: 0.03, brake: 2.5, fwd: 1 }, jetski: { mass: 350, grip: 0.45, steer: 0.6, power: 0, roll: 0.06, pitch: 0.04, brake: 3.5, fwd: 1 },
  yacht: { mass: 16000, grip: 0.34, steer: 0.42, power: 0, roll: 0.02, pitch: 0.015, brake: 2, fwd: 1 },
});
function buildIslandBoats(W) { if (W.meshes.veh_yacht) return; const R = W.R;
  const add = (k, build) => { const s = VEH[k], b = new MeshBuilder(); build(b); W.meshes[s.aid] = b.build(R, s.aid, { icap: 32 }); W.assets[s.aid] = { veh: k, bb: [[-s.wid, 0, -s.len], [s.wid, s.seatY * 1.6, s.len]] }; };
  const paint = b => b.group('paint', { rough: 0.3, metal: 0.2 }), trim = b => b.group('trim', { rough: 0.6 }), wood = b => b.group('vwood', { rough: 0.85 }), glass = b => b.group('glass', { rough: 0.05, metal: 0.3 }), cloth = b => b.group('vsail', { rough: 0.9, double: true });
  const box = (b, x0, y0, z0, x1, y1, z1, c) => OB.box(b, x0, y0, z0, x1, y1, z1, c), tube = (b, p0, p1, r0, r1, c, n) => OB.tube(b, p0, p1, r0, r1, n || 6, c);
  const W0 = [0.95, 0.95, 0.95], DK = [0.12, 0.12, 0.13], GL = [0.18, 0.25, 0.3], WD = [0.55, 0.38, 0.22];
  // a hull: a box that narrows to a bow over its front part
  const hull = (b, w, z0, z1, y0, y1, bow, col) => { box(b, -w, y0, z0, w, y1, z1, col); const n = 5; for (let i = 0; i < n; i++) { const t = i / n, ww = w * (1 - t * 0.85), zz = z1 + i * bow / n; box(b, -ww, y0 + t * (y1 - y0) * 0.6, zz, ww, y1, zz + bow / n, col); } };
  add('dinghy', b => { paint(b); hull(b, 0.7, -1.55, 0.9, -0.25, 0.35, 0.6, [0.6, 0.38, 0.2]); wood(b); box(b, -0.62, 0.3, -1.5, 0.62, 0.34, 0.85, [0.72, 0.55, 0.36]); for (const z of [-0.9, 0.2]) box(b, -0.62, 0.34, z - 0.15, 0.62, 0.42, z + 0.15, WD);
    trim(b); box(b, -0.18, 0.15, -1.85, 0.18, 0.75, -1.55, [0.15, 0.15, 0.17]); box(b, -0.06, -0.4, -1.78, 0.06, 0.15, -1.66, [0.2, 0.2, 0.22]); });
  add('fishboat', b => { paint(b); hull(b, 1.4, -3.6, 2.0, -0.5, 0.75, 1.6, [0.15, 0.35, 0.7]); trim(b); box(b, -1.35, 0.75, -3.55, 1.35, 0.8, 3.0, [0.82, 0.78, 0.7]); box(b, -1.42, 0.55, -3.6, 1.42, 0.68, 2.2, [0.95, 0.95, 0.95]);
    box(b, -1.0, 0.8, -2.9, 1.0, 2.5, -1.0, W0); box(b, -1.1, 2.5, -3.0, 1.1, 2.62, -0.9, [0.85, 0.25, 0.2]); glass(b); box(b, -0.9, 1.6, -1.01, 0.9, 2.3, -0.98, GL); for (const s of [-1, 1]) box(b, s * 1.0 - 0.01, 1.6, -2.6, s * 1.0 + 0.01, 2.3, -1.3, GL);
    trim(b); tube(b, [0, 2.6, -1.9], [0, 5.6, -1.9], 0.07, 0.05, DK); tube(b, [0, 4.4, -1.9], [0, 2.4, 2.4], 0.04, 0.04, DK); tube(b, [0, 4.0, -1.9], [1.2, 1.6, 1.0], 0.025, 0.02, DK); tube(b, [0, 4.0, -1.9], [-1.2, 1.6, 1.0], 0.025, 0.02, DK);
    b.group('vdeco', { rough: 0.5 }); for (const [x, z, c] of [[1.42, 0.5, [0.95, 0.4, 0.1]], [-1.42, -0.5, [0.95, 0.4, 0.1]], [1.42, -2.2, [0.95, 0.95, 0.95]]]) OB.blob(b, x, 0.6, z, 0.18, 0.18, 0.18, c, 1, 0, 4, 8);
    box(b, -0.8, 0.8, 0.6, 0.8, 1.15, 1.6, [0.25, 0.45, 0.3]); });
  add('sailboat', b => { paint(b); hull(b, 0.95, -3.0, 1.6, -0.4, 0.45, 1.4, W0); trim(b); box(b, -0.9, 0.45, -2.95, 0.9, 0.48, 1.6, [0.72, 0.58, 0.4]); box(b, -0.6, 0.48, -1.0, 0.6, 0.9, 0.6, W0); glass(b); box(b, -0.5, 0.6, 0.6, 0.5, 0.82, 0.62, GL);
    box(b, -0.98, 0.3, -3.0, -0.95, 0.38, 2.9, [0.1, 0.25, 0.55]); box(b, 0.95, 0.3, -3.0, 0.98, 0.38, 2.9, [0.1, 0.25, 0.55]); tube(b, [0, 0.45, 0.4], [0, 8.2, 0.4], 0.06, 0.04, [0.8, 0.8, 0.82]); tube(b, [0, 1.4, 0.4], [0, 1.4, -2.8], 0.045, 0.04, [0.8, 0.8, 0.82]);
    cloth(b); ocFin(b, [[0, 1.5, 0.3], [0, 8.0, 0.32], [0, 1.5, -2.75]], [0.98, 0.97, 0.94]); ocFin(b, [[0, 1.0, 0.55], [0, 7.4, 0.5], [0, 0.6, 2.9]], [0.95, 0.94, 0.9]); trim(b); box(b, -0.06, -1.1, -0.6, 0.06, -0.3, 0.4, DK); });
  add('jetski', b => { paint(b); hull(b, 0.55, -1.45, 0.7, -0.2, 0.35, 0.75, [0.95, 0.2, 0.15]); trim(b); box(b, -0.5, 0.0, -1.5, 0.5, 0.3, -0.6, [0.12, 0.12, 0.14]); b.group('vseat', { rough: 0.85 }); box(b, -0.22, 0.35, -1.2, 0.22, 0.6, 0.15, [0.12, 0.12, 0.14]);
    paint(b); box(b, -0.3, 0.35, 0.15, 0.3, 0.75, 0.6, [0.95, 0.2, 0.15]); trim(b); tube(b, [-0.4, 0.9, 0.35], [0.4, 0.9, 0.35], 0.03, 0.03, DK); tube(b, [0, 0.75, 0.45], [0, 0.9, 0.35], 0.04, 0.04, DK); glass(b); box(b, -0.25, 0.75, 0.55, 0.25, 0.85, 0.65, GL); });
  add('yacht', b => { paint(b); hull(b, 2.1, -6.5, 3.6, -0.8, 1.2, 2.9, W0); trim(b); box(b, -2.12, 0.55, -6.5, 2.12, 0.7, 3.8, [0.1, 0.2, 0.42]); box(b, -2.0, 1.2, -6.4, 2.0, 1.26, 4.6, [0.75, 0.6, 0.42]);
    paint(b); box(b, -1.7, 1.26, -4.8, 1.7, 2.9, 1.9, W0); box(b, -1.35, 2.9, -3.8, 1.35, 4.3, 0.6, W0); box(b, -0.9, 4.3, -2.6, 0.9, 4.55, -0.6, W0); glass(b); for (const s of [-1, 1]) { box(b, s * 1.7 - 0.01, 1.7, -4.5, s * 1.7 + 0.01, 2.5, 1.6, GL); box(b, s * 1.35 - 0.01, 3.3, -3.5, s * 1.35 + 0.01, 4.0, 0.3, GL); }
    box(b, -1.6, 1.7, 1.91, 1.6, 2.6, 1.93, GL); box(b, -1.25, 3.3, 0.61, 1.25, 4.05, 0.63, GL); trim(b); for (const s of [-1, 1]) { tube(b, [s * 1.95, 1.75, -6.3], [s * 1.95, 1.75, 3.4], 0.025, 0.025, [0.8, 0.82, 0.85]); for (let z = -6; z <= 3; z += 1.5) tube(b, [s * 1.95, 1.26, z], [s * 1.95, 1.75, z], 0.02, 0.02, [0.8, 0.82, 0.85]); }
    tube(b, [0, 4.55, -1.6], [0, 6.0, -1.6], 0.05, 0.04, DK); OB.blob(b, 0, 6.0, -1.6, 0.25, 0.06, 0.25, W0, 1, 0, 3, 8); box(b, -2.0, 0.9, -6.9, 2.0, 1.0, -6.5, [0.75, 0.6, 0.42]); });
}

// ---------------------------------------------------------------- the settlements
const ISLAND_TOWNS = {
  lighthouse: { name: 'Keyport', rot: 1.3, huts: ['od_cottage', 'od_shack'], stilts: 1, boats: ['fishboat', 'dinghy'], stall: 1 },
  skull: { name: "Smugglers' Cove", rot: 1.5, huts: ['od_shack', 'od_shack'], tiki: 1, boats: ['sailboat', 'speedboat'] },
  ruins: { name: 'Dig Camp Landing', rot: 0.9, huts: ['od_cabin', 'od_tent1', 'od_tent2'], boats: ['dinghy', 'fishboat'] },
  cay: { name: 'Cay Beach Bar', rot: 0.4, tiki: 1, boats: ['jetski', 'sailboat'], small: 1 },
  gull: { name: 'Gull Rock Hut', rot: 0.2, stilts: 1, boats: ['dinghy', 'jetski'], small: 1 },
  jungle: { name: 'Banana Village', rot: 0.25, huts: ['od_shack', 'od_cabin'], stilts: 3, tiki: 1, boats: ['fishboat', 'dinghy'], stall: 1, big: 1 },
  volcano: { name: 'Mango Research Station', rot: 0.35, huts: ['od_ranger', 'od_shack'], boats: ['speedboat', 'fishboat'], stall: 0 },
  turtle: { name: 'Turtle Rescue Station', rot: -0.3, huts: ['od_cottage', 'od_shack'], stilts: 1, boats: ['dinghy', 'sailboat'], stall: 1 },
  atoll: { name: 'Sandbar Shack', rot: 0, tiki: 1, boats: ['jetski', 'sailboat'], small: 1 },
  atoll2: { name: 'Little Sandbar', rot: 0.3, boats: ['dinghy', 'jetski'], small: 1, none: 1 },
  farpoint: { name: 'Far Point Landing', rot: 0.5, huts: ['od_cottage'], stilts: 1, boats: ['fishboat', 'dinghy'] },
};
const TOWN_DOOR = { od_cottage: [3.6, 'cottage'], od_shack: [3.9, 'shack'], od_cabin: [3.6, 'hermit'], od_ranger: [3.6, 'ranger'] };
function genIslandTowns(W) { buildIslandBoats(W);
  const P = W.world.places, sea = W.seaY, put = (aid, x, z, yaw, sc, meta, y, tint) => { if (!W.assets[aid]) return null; const r = [aid, x, y != null ? y : terrainH(x, z), z, (yaw || 0) * 180 / Math.PI, sc || 1, tint || null, null, meta || null]; P.push(r); return r; };
  const hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join(''), pal = [[0.85, 0.15, 0.12], [0.15, 0.35, 0.8], [0.95, 0.95, 0.92], [0.95, 0.75, 0.1], [0.2, 0.55, 0.3], [0.95, 0.45, 0.1]];
  const boat = (k, x, z, yaw, i) => { const s = VEH[k]; if (!s) return; let tint = null; if (k === 'jetski' || k === 'fishboat' || k === 'dinghy') tint = hex(pal[(Math.abs(Math.round(x * 3 + z)) + i) % pal.length]); put(s.aid, x, z, yaw, 1, { car: 1 }, sea, tint); };
  const shoreFrom = (x, z, dx, dz, max) => { for (let d = 0; d < max; d += 2) { const qx = x + dx * d, qz = z + dz * d; if (terrainH(qx, qz) < sea + 0.2) return [qx, qz, d]; } return null; };
  const deepFrom = (x, z, dx, dz, need) => { for (let d = 0; d < 80; d += 2) { const qx = x + dx * d, qz = z + dz * d; if (terrainH(qx, qz) < sea - need) return [qx, qz, d]; } return [x + dx * 40, z + dz * 40, 40]; };
  const clear = [], shirts = ['#3a7ad8', '#e05a4a', '#f2c23c', '#2a9a6a', '#eeeeee', '#b05ad0'], names = ['Fisherman', 'Boat Captain', 'Island Local', 'Net Mender', 'Dock Hand', 'Beachcomber'];
  for (const [id, T] of Object.entries(ISLAND_TOWNS)) { const I = ISLANDS.find(q => q.id === id); if (!I) continue;
    // the shore facing the city (turned by 'rot' to keep clear of the highway, the temple and so on)
    const a0 = Math.atan2(-I.x, -I.z) + (T.rot || 0); let dx = Math.sin(a0), dz = Math.cos(a0); const S = shoreFrom(I.x, I.z, dx, dz, Math.max(I.rx, I.rz) * 2.2); if (!S) continue;
    const yaw = Math.atan2(dx, dz), rx = dz, rz = -dx, inland = T.small ? Math.min(10, S[2] * 0.5) : Math.min(30, S[2] * 0.45), C = [S[0] - dx * inland, S[1] - dz * inland];
    const town = { id, name: T.name, x: C[0], z: C[1], shore: [S[0], S[1]], yaw }; (W.islandTowns || (W.islandTowns = [])).push(town);
    // huts and cottages in a row facing the water, on flattened plots
    const huts = T.huts || []; huts.forEach((aid, k) => { const lat = (k - (huts.length - 1) / 2) * 15, back = 4 + (k % 2) * 6, x = C[0] + rx * lat - dx * back, z = C[1] + rz * lat - dz * back;
      if (islandNatural(I, x, z) < 0.6) return; if (typeof roadAt === 'function' && roadAt(x, z)[0] < 9) return; const p = [x, z, aid.startsWith('od_tent') ? 5 : 8]; p[3] = Math.max(1.1, islandNatural(I, x, z)); I.pads.push(p);
      const r = put(aid, x, z, yaw, 1, null, p[3]); if (!r) return; clear.push([x, z, 14]); const D = TOWN_DOOR[aid]; if (D) W.wildDoors.push({ x: x + dx * D[0], z: z + dz * D[0], yaw, kind: D[1], name: `${T.name.toUpperCase()}${k ? ' ' + (k + 1) : ''}` });
      W.wildLights.push([x + dx * 4.4, p[3] + 2.8, z + dz * 4.4, 10, [1, 0.75, 0.45]]); });
    // stilt houses along the waterline
    for (let k = 0; k < (T.stilts || 0); k++) { const lat = (k % 2 ? 1 : -1) * (18 + Math.floor(k / 2) * 13), sx0 = S[0] + rx * lat, sz0 = S[1] + rz * lat, E = shoreFrom(sx0 - dx * 30, sz0 - dz * 30, dx, dz, 70); if (!E) continue;
      const hx = E[0] - dx * 1.5, hz = E[1] - dz * 1.5, yy = Math.max(terrainH(hx, hz), sea + 0.2); put('od_stilt', hx, hz, yaw + Math.PI, 1, null, yy); W.wildDoors.push({ x: hx + Math.sin(yaw + Math.PI) * 3.9, z: hz + Math.cos(yaw + Math.PI) * 3.9, yaw: yaw + Math.PI, kind: 'stilt', name: ['THE NET MENDER', 'OLD SKIPPER', 'AUNTIE MAKO', 'THE BAIT HUT'][k % 4] }); clear.push([hx, hz, 10]); }
    // a tiki bar on the beach
    if (T.tiki) { const x = S[0] - dx * 7 + rx * (T.small ? 0 : -9), z = S[1] - dz * 7 + rz * (T.small ? 0 : -9); put('od_tikibar', x, z, yaw + Math.PI, 1); clear.push([x, z, 10]); W.wildLights.push([x, terrainH(x, z) + 3, z, 12, [1, 0.6, 0.3]]);
      W.wildPeds.push({ at: [x, z], peds: [{ x: x - dx * 2.2, z: z - dz * 2.2, yaw, act: 'idle', name: 'Bartender', shirt: '#f2c23c' }, { x: x + dx * 2.4 + rx * 1.2, z: z + dz * 2.4 + rz * 1.2, yaw: yaw + Math.PI, act: 'chat', name: 'Tourist', shirt: '#e05a4a' }] }); }
    // the jetty and its boats
    if (!T.none) put('pier', S[0] + dx * 10, S[1] + dz * 10, yaw, 1, null, 0);
    const B = T.boats || [], deep = deepFrom(S[0], S[1], dx, dz, 1.2), base = Math.max(12, deep[2] + 3); B.forEach((k, i) => { const side = i % 2 ? 1 : -1, along = base + Math.floor(i / 2) * (VEH[k] ? VEH[k].len * 2.2 : 6), wl = 3.2 + (VEH[k] ? VEH[k].wid : 1);
      boat(k, S[0] + dx * along + rx * side * wl, S[1] + dz * along + rz * side * wl, yaw + (i % 2 ? 0.08 : -0.08), i); });
    if (T.stall) { const x = C[0] + dx * 6 + rx * 8, z = C[1] + dz * 6 + rz * 8; put('stall', x, z, yaw + Math.PI, 1); clear.push([x, z, 6]); }
    // lamps, locals, a name on the map
    for (const s of [-1, 1]) { const x = S[0] - dx * 4 + rx * s * 7, z = S[1] - dz * 4 + rz * s * 7; if (terrainH(x, z) > sea + 0.3) { put('street_lamp', x, z, yaw, 1); W.wildLights.push([x, terrainH(x, z) + 4.4, z, 10, [1, 0.82, 0.55]]); } }
    const n = T.small ? 1 : T.big ? 4 : 2, peds = []; for (let k = 0; k < n; k++) { const x = C[0] + rx * (k * 3 - n) + dx * (6 + k), z = C[1] + rz * (k * 3 - n) + dz * (6 + k); if (terrainH(x, z) < sea + 0.4) continue; peds.push({ x, z, yaw: yaw + (k % 2 ? 2.4 : -0.6), act: ['idle', 'chat', 'phone', 'idle'][k % 4], name: names[(k + id.length) % names.length], shirt: shirts[(k + id.length) % shirts.length] }); }
    if (peds.length) W.wildPeds.push({ at: [C[0], C[1]], peds }); clear.push([C[0], C[1], T.small ? 12 : 24], [S[0], S[1], 12]);
    W.wildPOI.push({ id: id + '_town', name: T.name, x: C[0], z: C[1], icon: '⚓', region: id, known: id === 'lighthouse' || id === 'ruins' || id === 'cay' ? 1 : 0 }); }
  // more boats in the neighborhoods' harbors and at the resort
  const extra = (x, z, tx, tz, kinds) => { const L = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / L, dz = (tz - z) / L, S = shoreFrom(x, z, dx, dz, 200); if (!S) return; const yaw = Math.atan2(dx, dz), rx = dz, rz = -dx;
    kinds.forEach((k, i) => { const side = i % 2 ? 1 : -1, along = 26 + Math.floor(i / 2) * 15, wl = 6 + (VEH[k] ? VEH[k].wid : 1); boat(k, S[0] + dx * along + rx * side * wl, S[1] + dz * along + rz * side * wl, yaw, i); }); };
  if (typeof HOODS !== 'undefined') for (const Hd of Object.values(HOODS)) { const [x, z] = Hd.dock, I = Hd.I; extra(x, z, x + (x - I.x) * 0.6, z + (z - I.z) * 0.6, ['yacht', 'sailboat', 'jetski', 'fishboat']); }
  { const I = ISLANDS.find(q => q.id === 'resort'); if (I) extra(I.x, I.z - 30, I.x, I.z - 400, ['yacht', 'jetski', 'jetski']); }
  // clear the trees off the plots, jetties and beaches we just built on
  const veg = /^(od_pine|od_oak|od_dead|tree_banyan|palm$|bush$|od_flowers|grass_clump|od_boulder|od_fern|od_reeds|od_banana|od_pine_snow)/;
  for (let i = P.length - 1; i >= 0; i--) { const r = P[i]; if (!veg.test(r[0])) continue; if (clear.some(c => Math.hypot(r[1] - c[0], r[3] - c[1]) < c[2])) P.splice(i, 1); }
  // a few palms back in round the settlements
  for (const t of W.islandTowns || []) for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.5, x = t.x + Math.sin(a) * 18, z = t.z + Math.cos(a) * 18; if (terrainH(x, z) > sea + 0.5 && !clear.some(c => Math.hypot(x - c[0], z - c[1]) < c[2] - 4)) put('palm', x, z, a, 0.9 + k * 0.05, { wt: 'palm' }); }
}
(() => { const GO = genOutdoors; genOutdoors = function (W) { GO(W); try { genIslandTowns(W); } catch (e) { console.warn('island towns', e); } }; })();

// ---------------------------------------------------------------- neighborhood walkers: people strolling (and jogging) the sidewalks of
// Coconut Grove and Palm Heights, both sides of every street, turning round at the ends
(() => { const hook = () => { if (typeof Wild === 'undefined' || typeof HOODS === 'undefined') return setTimeout(hook, 100); if (Wild.prototype._walkers) return; Wild.prototype._walkers = true;
    let paths = null; const build = () => { paths = []; for (const [id, Hd] of Object.entries(HOODS)) for (const [nm, pts] of Hd.streets) { const L = typeof crSample === 'function' ? crSample(pts, 3) : pts; for (const sd of [-1, 1]) { const P = [];
          for (let i = 0; i < L.length; i++) { const a = L[Math.max(0, i - 1)], b = L[Math.min(L.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, x = L[i][0] + dz / l * 5.4 * sd, z = L[i][1] - dx / l * 5.4 * sd; if (terrainH(x, z) > 0.6) P.push([x, z]); else if (P.length > 6) { paths.push({ id, P: P.splice(0) }); } else P.length = 0; }
          if (P.length > 6) paths.push({ id, P }); } } };
    const names = ['Neighbor', 'Dog walker', 'Jogger', 'Resident', 'Mail carrier', 'Retiree', 'Teen', 'Gardener', 'Mom', 'Dad'], shirts = ['#e05a4a', '#3a7ad8', '#f2c23c', '#2a9a6a', '#b05ad0', '#f08a2a', '#eeeeee', '#ff6fae', '#5ad0c8'];
    const WU = Wild.prototype.update; Wild.prototype.update = function (dt, input) { const r = WU.call(this, dt, input); const g = this.g, p = g.player, N = g.npcs; if (!N || (g.interiors && g.interiors.inside)) return r;
      this.walkT = (this.walkT || 0) - dt; if (this.walkT > 0) return r; this.walkT = 0.4; if (!paths) build(); const P = p.vehicle ? p.vehicle.pos : p.pos;
      const inHood = Object.values(HOODS).some(Hd => Math.abs(P[0] - Hd.I.x) < Hd.I.rx * 1.25 && Math.abs(P[2] - Hd.I.z) < Hd.I.rz * 1.25); if (!inHood) return r;
      const mine = N.peds.filter(n => n.hoodPath).length, cap = Math.round(22 * (N.densityMul ?? 1)); if (mine >= cap) return r;
      for (let k = 0; k < 14; k++) { const pa = paths[Math.floor(Math.random() * paths.length)], i = Math.floor(Math.random() * pa.P.length), q = pa.P[i], d = Math.hypot(q[0] - P[0], q[1] - P[2]); if (d < 22 || d > 95) continue;
        const jog = Math.random() < 0.15, n = g.interiors.makePed([q[0], terrainH(q[0], q[1]), q[1]], Math.random() * TAU, { name: jog ? 'Jogger' : names[Math.floor(Math.random() * names.length)], shirt: shirts[Math.floor(Math.random() * shirts.length)] });
        n.indoor = false; n.act = 'walk'; n.actT = 0; n.hoodPath = pa.P; n.pi = i; n.dir = Math.random() < 0.5 ? 1 : -1; n.speed = jog ? 2.9 + Math.random() * 0.6 : 1.05 + Math.random() * 0.6; n.district = 'estates'; n.rich = Math.random() < 0.4; if (!N.peds.includes(n)) N.peds.push(n); break; }
      return r; };
  }; hook(); })();
