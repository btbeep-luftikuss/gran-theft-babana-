// ============================================================================ ramps.js
// Roads up onto the highway bridges. The highway runs 8.4 m over the city's streets and used to touch the ground only on
// the islands and in the wilds; now three ramps climb to it from the streets: on the beach east of Ocean Drive, at the
// north end of the avenue under the Skull Key bridge, and at the west end of the estates by the strait. Each one is a
// sloped road with a wall on its outer side and pillars under it, then a level stretch beside the deck where the
// highway's own rail is gone, so you drive straight across onto the bridge.
// The sloped surface is a W.slopes entry that groundAt (world.js) reads, so cars, the monkey, people and props all use it;
// solid boxes under it stop anything driving in from the side.
'use strict';
const RAMPS = [
  { id: 'east', name: 'Beach on-ramp', x: 303, z: 191.5, dir: [1, 0], len: 92, flat: 76, hw: 4.2 },
  { id: 'north', name: 'Skull Key on-ramp', x: 251.6, z: -472, dir: [0, -1], len: 93, flat: 76, hw: 4.2 },
  { id: 'west', name: 'Strait on-ramp', x: -424, z: 191.6, dir: [-1, 0], len: 111, flat: 76, hw: 4.2 },
];
function rampProfile(R, u) {              // height of the road surface u metres up the ramp
  const b = 12, L = R.len, k = (R.y1 - R.y0) / (L - b);
  if (u <= 0) return R.y0; if (u >= L) return R.y1;
  if (u < b) return R.y0 + k * u * u / (2 * b);
  if (u > L - b) { const v = L - u; return R.y1 - k * v * v / (2 * b); }
  return R.y0 + k * (u - b / 2);
}
// sloped surfaces for groundAt: returns the surface height at (x, z) if it's within reach of y + step, else -Infinity
function slopeAt(S, x, z, y, step) {
  const dx = x - S.x, dz = z - S.z, u = dx * S.dir[0] + dz * S.dir[1], v = -dx * S.dir[1] + dz * S.dir[0];
  if (u < -0.2 || u > S.len + S.flat + 0.2 || Math.abs(v) > S.hw + 0.05) return -Infinity;
  const h = rampProfile(S, u); return h <= y + step ? h : -Infinity;
}
function buildRamps(W) {
  W.slopes = W.slopes || [];
  const P = W.world.places;
  for (const R of RAMPS) {
    R.y0 = Math.max(terrainH(R.x, R.z), W.seaY + 0.3); R.y1 = DECK_Y; R.yaw = Math.atan2(R.dir[0], R.dir[1]);
    const lx = [Math.cos(R.yaw), -Math.sin(R.yaw)];                      // world direction of the ramp's local +x
    // which side the highway is on: its centreline is the nearer of z = 180 / x = 240 to the ramp
    const toHwy = Math.abs(R.dir[1]) < 0.5 ? [0, 180 - R.z] : [240 - R.x, 0]; R.inner = Math.sign(toHwy[0] * lx[0] + toHwy[1] * lx[1]) || 1;
    const total = R.len + R.flat, hw = R.hw, inner = R.inner;
    const W2 = (u, v) => [R.x + R.dir[0] * u + lx[0] * v, R.z + R.dir[1] * u + lx[1] * v];
    // clear small things standing on its footprint
    for (let i = P.length - 1; i >= 0; i--) { const r = P[i]; if (r[0] === 'highway' || r[0] === 'pillar') continue; const dx = r[1] - R.x, dz = r[3] - R.z, u = dx * R.dir[0] + dz * R.dir[1], v = dx * lx[0] + dz * lx[1];
      if (u > -6 && u < total + 3 && Math.abs(v) < hw + 2.5) { const a = W.assets[r[0]]; const big = a && a.bb && Math.max(a.bb[1][0] - a.bb[0][0], a.bb[1][2] - a.bb[0][2]) > 12; if (!big) P.splice(i, 1); } }
    // the mesh, in the ramp's own frame (origin at the low end, +z up the ramp)
    const b = new MeshBuilder(), cols = [];
    const road = [0.2, 0.2, 0.22], wall = [0.72, 0.7, 0.66], line = [0.92, 0.9, 0.8], yel = [0.95, 0.78, 0.2];
    const quad = (a, c, d, e, n, col) => b.quad(b.vert(a, n, col), b.vert(c, n, col), b.vert(d, n, col), b.vert(e, n, col));
    const N = Math.ceil(total / 2.5);
    b.group('ramp_road', { rough: 0.9 });
    for (let i = 0; i < N; i++) { const u0 = i * total / N, u1 = (i + 1) * total / N, h0 = rampProfile(R, u0), h1 = rampProfile(R, u1);
      quad([-hw, h0, u0], [-hw, h1, u1], [hw, h1, u1], [hw, h0, u0], [0, 1, 0], road);
      quad([-hw, h0 - 0.8, u0], [hw, h0 - 0.8, u0], [hw, h1 - 0.8, u1], [-hw, h1 - 0.8, u1], [0, -1, 0], wall);
      if (h0 > 0.5) for (const s of [-1, 1]) quad([s * hw, h0 - 0.8, u0], [s * hw, h1 - 0.8, u1], [s * hw, h1, u1], [s * hw, h0, u0], [s, 0, 0], wall); }
    b.group('ramp_paint', { rough: 0.7 });
    for (let u = 2; u < total - 2; u += 6) { const u1 = Math.min(u + 3, total - 1), h0 = rampProfile(R, u) + 0.03, h1 = rampProfile(R, u1) + 0.03; quad([-0.08, h0, u], [-0.08, h1, u1], [0.08, h1, u1], [0.08, h0, u], [0, 1, 0], line); }
    for (const s of [-1, 1]) for (let i = 0; i < N; i++) { const u0 = i * total / N, u1 = (i + 1) * total / N, x = s * (hw - 0.35); quad([x - 0.06, rampProfile(R, u0) + 0.03, u0], [x - 0.06, rampProfile(R, u1) + 0.03, u1], [x + 0.06, rampProfile(R, u1) + 0.03, u1], [x + 0.06, rampProfile(R, u0) + 0.03, u0], [0, 1, 0], s === inner ? yel : line); }
    // the outer wall (and the inner one, low down where the deck beside it is still high above), then the end wall
    b.group('ramp_wall', { rough: 0.85 });
    const wallRun = (s, uA, uB) => { const M = Math.max(1, Math.ceil((uB - uA) / 2.5)); for (let i = 0; i < M; i++) { const u0 = uA + i * (uB - uA) / M, u1 = uA + (i + 1) * (uB - uA) / M, h0 = rampProfile(R, u0), h1 = rampProfile(R, u1), x0 = s * hw, x1 = s * (hw + 0.35);
        quad([x0, h0, u0], [x0, h1, u1], [x0, h1 + 0.9, u1], [x0, h0 + 0.9, u0], [-s, 0, 0], wall); quad([x1, h0 - 0.8, u0], [x1, h0 + 0.9, u0], [x1, h1 + 0.9, u1], [x1, h1 - 0.8, u1], [s, 0, 0], wall);
        quad([x0, h0 + 0.9, u0], [x0, h1 + 0.9, u1], [x1, h1 + 0.9, u1], [x1, h0 + 0.9, u0], [0, 1, 0], wall); }
      for (let u = uA; u < uB - 0.1; u += 6) { const u1 = Math.min(u + 6, uB), hs = rampProfile(R, u), he = rampProfile(R, u1);
        cols.push([s * (hw + 0.17), (hs + he) / 2 + 0.3, (u + u1) / 2, 0.18, (he - hs) / 2 + 0.75, (u1 - u) / 2, 'thin']); } };
    wallRun(-inner, 0, total); wallRun(inner, 0, Math.max(0, R.len - 22));
    { const u = total, h = R.y1; OB.box(b, -hw - 0.35, h - 0.8, u, hw + 0.35, h + 0.9, u + 0.35, wall); for (let i = -2; i <= 2; i++) OB.box(b, i * 1.6 - 0.35, h + 0.2, u - 0.02, i * 1.6 + 0.35, h + 0.8, u, i % 2 ? [0.95, 0.85, 0.2] : [0.12, 0.12, 0.12]);
      cols.push([0, h + 0.35, u + 0.17, hw + 0.35, 1.0, 0.18, 'thin']); }
    // pillars and the solid body under the road (stops cars coming in from the side; its top stays under the surface)
    b.group('ramp_pillar', { rough: 0.85 });
    for (let u = 10; u < total - 2; u += 13) { const h = rampProfile(R, u); if (h < 1.6) continue; const [wx, wz] = W2(u, 0), gy = Math.min(terrainH(wx, wz), h - 1) - 2.5;
      for (const s of [-1, 1]) OB.box(b, s * (hw - 1.2) - 0.45, gy, u - 0.45, s * (hw - 1.2) + 0.45, h - 0.8, u + 0.45, wall); OB.box(b, -hw + 0.4, h - 1.4, u - 0.6, hw - 0.4, h - 0.8, u + 0.6, wall); }
    for (let u = 0; u < total - 0.1; u += 5) { const u1 = Math.min(u + 5, total), top = rampProfile(R, u) - 0.9; if (top < 0.3) continue; /* well under the road so wheels never touch it */ const [wx, wz] = W2(u + 2.5, 0), gy = Math.min(terrainH(wx, wz), top - 0.5) - 1;
      cols.push([0, (top + gy) / 2, (u + u1) / 2, hw, (top - gy) / 2, (u1 - u) / 2, 'solid']); }
    const aid = 'ramp_' + R.id, m = b.build(W.R, aid, { icap: 2 }); W.meshes[aid] = m;
    W.assets[aid] = { cols, bb: [[-hw - 0.4, -10, 0], [hw + 0.4, R.y1 + 1, total + 0.4]], far: 1 };
    P.push([aid, R.x, 0, R.z, R.yaw * 180 / Math.PI, 1, null, null, { far: 1 }]);
    W.slopes.push(R);
  }
  buildHwyJunction(W);
}
// The Skull Key highway (north-south, x = 240) stopped 17.5 m short of the east-west highway and the east-west deck's north
// rail ran straight across where they meet: from the bridge you dropped through the gap, from the east-west highway you hit
// a low wall where the map shows a junction. This fills the gap with a deck and opens the rail (openRampJoins swaps the two
// segments' meshes and removes their north rail colliders; the pieces of rail either side of the opening are rebuilt here).
const HWY_JUNCTION = { x: 240, z: 163.75, len: 17.5, hw: 7.5 };
function buildHwyJunction(W) {
  const J = HWY_JUNCTION, Wd = W.world, XN = Wd.hwy_ns_x ?? 240, ZE = Wd.hwy_ew_z ?? 180; if (XN !== 240 || ZE !== 180) return;
  const b = new MeshBuilder(), cols = [], y = DECK_Y, hl = J.len / 2, hw = J.hw;
  const road = [0.2, 0.2, 0.22], conc = [0.72, 0.7, 0.66], line = [0.92, 0.9, 0.8], yel = [0.95, 0.78, 0.2];
  const quad = (a, c, d, e, n, col) => b.quad(b.vert(a, n, col), b.vert(c, n, col), b.vert(d, n, col), b.vert(e, n, col));
  b.group('jn_road', { rough: 0.9 }); quad([-hw, y, -hl], [-hw, y, hl], [hw, y, hl], [hw, y, -hl], [0, 1, 0], road);
  b.group('jn_conc', { rough: 0.85 }); quad([-hw, y - 1, -hl], [hw, y - 1, -hl], [hw, y - 1, hl], [-hw, y - 1, hl], [0, -1, 0], conc);
  for (const s of [-1, 1]) { quad([s * hw, y - 1, -hl], [s * hw, y - 1, hl], [s * hw, y, hl], [s * hw, y, -hl], [s, 0, 0], conc);
    OB.box(b, s > 0 ? hw - 0.5 : -hw, y, -hl, s > 0 ? hw : -hw + 0.5, y + 0.5, hl, conc); cols.push([s * (hw - 0.25), y, 0, 0.25, 0.45, hl, 'thin']); }
  OB.box(b, -1.1, 0, -1.1, 1.1, y - 1, 1.1, conc); cols.push([0, (y - 1) / 2, 0, 1.1, (y - 1) / 2, 1.1, 'solid']);
  cols.push([0, y - 1, 0, hw, 1, hl, 'solid']);
  // the east-west highway's north rail, either side of the opening (z = 172.8 in the world)
  const rz = 172.8 - J.z; for (const [x0, x1] of [[215 - J.x, -hw], [hw, 275 - J.x]]) { OB.box(b, x0, y, rz - 0.25, x1, y + 0.5, rz + 0.25, conc); cols.push([(x0 + x1) / 2, y, rz, (x1 - x0) / 2, 0.45, 0.25, 'thin']); }
  b.group('jn_paint', { rough: 0.7 }); for (let z = -hl + 1; z < hl - 1; z += 6) { const z1 = Math.min(z + 3, hl - 0.5); quad([-0.1, y + 0.02, z], [-0.1, y + 0.02, z1], [0.1, y + 0.02, z1], [0.1, y + 0.02, z], [0, 1, 0], yel); }
  for (const s of [-1, 1]) { const x = s * (hw - 1.0); quad([x - 0.08, y + 0.02, -hl], [x - 0.08, y + 0.02, hl], [x + 0.08, y + 0.02, hl], [x + 0.08, y + 0.02, -hl], [0, 1, 0], line); }
  const m = b.build(W.R, 'hwy_junction', { icap: 2 }); W.meshes.hwy_junction = m;
  W.assets.hwy_junction = { cols, bb: [[215 - J.x, 0, -hl], [275 - J.x, y + 1, rz + 0.5]], far: 1 };
  W.world.places.push(['hwy_junction', J.x, 0, J.z, 0, 1, null, null, { far: 1 }]); W._hwyJunction = true; }
// after the world's statics exist: open the highway's rail where each ramp's level stretch runs beside it, so you can cross
function openRampJoins(W) {
  if (!W._hwyOpen) W._hwyOpen = {};
  const variant = (side) => {             // a highway segment without the rail and parapet on one side (local x sign)
    const id = 'highway_open' + (side > 0 ? 'R' : 'L'); if (W.meshes[id]) return W.meshes[id];
    const src = W._models && W._models.highway; if (!src) return null;
    const vb = Renderer.unpackVB(src), ib = Renderer.unpackIB(src), groups = [], out = [];
    for (const g of src.groups) { const s0 = out.length;
      for (let i = g.s; i < g.s + g.n; i += 3) { const a = ib[i], c = ib[i + 1], d = ib[i + 2]; const cx = (vb[a * 12] + vb[c * 12] + vb[d * 12]) / 3, cy = (vb[a * 12 + 1] + vb[c * 12 + 1] + vb[d * 12 + 1]) / 3;
        if (side * cx > 6.85 && cy > 7.9) continue; out.push(a, c, d); }
      groups.push(Object.assign({}, g, { s: s0, n: out.length - s0 })); }
    const m = W.R.addMeshRaw(id, vb, Uint32Array.from(out), Object.assign({}, src, { groups }), { icap: 8 }); W.meshes[id] = m; return m; };
  for (const R of RAMPS) {
    const lx = [Math.cos(R.yaw), -Math.sin(R.yaw)], mid = R.len + R.flat / 2;
    for (const s of W.statics) { if (s.asset !== 'highway') continue; const dx = s.x - R.x, dz = s.z - R.z, u = dx * R.dir[0] + dz * R.dir[1], v = dx * lx[0] + dz * lx[1];
      if (Math.abs(u - mid) > R.flat / 2 - 14.5 || Math.abs(Math.abs(v) - (R.hw + 7.5)) > 1.5) continue;
      // this segment lies wholly beside the level stretch: take away its rail on the ramp's side (collider and mesh), and
      // widen its deck box over the ramp so a car crossing never meets the deck's edge as a wall
      const sideLocal = Math.sign((R.x - s.x) * Math.cos(s.yaw) - (R.z - s.z) * Math.sin(s.yaw));          /* the ramp's side in the segment's own x */
      for (const c of W.colliders.filter(c => c.owner === s)) { const dxc = c.cx - s.x, dzc = c.cz - s.z, tv = dxc * lx[0] + dzc * lx[1];
        if (c.kind === 'thin' && Math.sign(tv) === Math.sign(-v)) { c.active = false; W.hashRemove(c); }
        else if (c.kind === 'solid' && c.hx > 6) { c.active = false; W.hashRemove(c); const sh = sideLocal * R.hw;
          W.addColliderWorld(c.cx + Math.cos(s.yaw) * sh, c.cy, c.cz - Math.sin(s.yaw) * sh, c.hx + R.hw, c.hy, c.hz, s.yaw, 'solid', s); } }
      const m = variant(sideLocal); if (m) s.mesh = m; W._hwyOpen[R.id] = (W._hwyOpen[R.id] || 0) + 1; }
  }
  if (W._hwyJunction) for (const s of W.statics) { if (s.asset !== 'highway' || Math.abs(s.z - 180) > 1 || (s.x !== 230 && s.x !== 260 && Math.abs(s.x - 230) > 1 && Math.abs(s.x - 260) > 1)) continue;
    const side = Math.sign(7 * Math.sin(s.yaw)) || 1;          /* the north edge (world z = 172.8) in the segment's own x */
    for (const c of W.colliders.filter(c => c.owner === s)) if (c.kind === 'thin' && c.cz < s.z - 5) { c.active = false; W.hashRemove(c); }
    const m = variant(side); if (m) s.mesh = m; W._hwyOpen.junction = (W._hwyOpen.junction || 0) + 1; }
}
