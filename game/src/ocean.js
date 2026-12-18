// ============================================================================ ocean.js - a lot more ocean, and life in it
// The sea now runs about 14 km out in every direction (you can sail or swim ~9.5 km before turning back). Past the
// modelled coast the seabed has a shape of its own: long ridges, sandbars and shallow seamounts rising to a few metres
// below the waves. Ground is built around you as you go wherever none existed, and the seabed comes in patches:
// kelp forests (tall swaying strands), rocky reefs (boulders, urchins), seagrass meadows, coral gardens in the
// shallows and sandy flats with shells and starfish. Fish schools, jellyfish, sea turtles, manta rays, sharks,
// dolphins (that jump and ride a boat's bow wave) and, far out, whales that spout and breach. First sightings pay.
'use strict';
const OCEAN_SEA = 14000, OCEAN_LIM = 9500;
const OCEAN_MOUNTS = [[1900, -900, 200, -6], [-2300, 1400, 260, -9], [2600, 1900, 180, -5], [-900, -2600, 220, -8], [3400, -2800, 240, -12], [-3600, -1800, 200, -7], [600, 3300, 260, -10], [-2900, 3600, 180, -6], [4600, 600, 230, -9], [-4800, 200, 250, -11]];
function ocN(x, z, s, o) { o = o || 0; return Math.sin(x * s + 1.3 + o) * Math.cos(z * s * 1.13 - 0.7 + o * 0.5) * 0.6 + Math.sin((x + z) * s * 1.71 + 2.1 + o) * 0.4; }
function oceanFloor(x, z) { const d = Math.hypot(x, z); if (d < 850) return -99;
  let h = -(34 + 12 * ocN(x, z, 0.0012) + 7 * ocN(x, z, 0.0041, 3) + 3 * ocN(x, z, 0.013, 7));
  const ridge = 1 - Math.abs(Math.sin(x * 0.0019 + z * 0.0011 + 0.4)); h += Math.pow(ridge, 6) * 16;                                 // long ridges and sandbars
  for (const [mx, mz, r, top] of OCEAN_MOUNTS) { const q = Math.hypot(x - mx, z - mz) / r; if (q < 2.4) h = Math.max(h, top - 8 * q * q + 2 * ocN(x, z, 0.03, mx)); }
  const k = clamp((d - 850) / 700, 0, 1); return -60 + (Math.min(h, -4) + 60) * k; }
function oceanBiome(x, z, d) { if (d < 1.5) return 'none'; if (d > 42) return 'deep';
  if (d < 14 && ocN(x + 500, z - 300, 0.0035, 1) > 0.32) return 'coral';
  if (d > 7 && d < 38 && ocN(x, z, 0.004, 2) > 0.28) return 'kelp';
  if (ocN(x - 900, z + 200, 0.006, 4) > 0.36) return 'rock';
  if (d < 20 && ocN(x + 200, z + 800, 0.005, 5) > 0.12) return 'grass';
  return 'sand'; }
function oceanSplat(x, z, y) { const d = -1.9 - y, b = oceanBiome(x, z, d);
  return b === 'grass' ? [0.65, 0.35, 0, 0] : b === 'rock' ? [0, 0.25, 0.65, 0.1] : b === 'kelp' ? [0.15, 0.3, 0.35, 0.2] : b === 'deep' ? [0, 0.55, 0.1, 0.35] : [0, 1, 0, 0]; }
// terrain: the modelled world wins where it exists; elsewhere the open-ocean seabed
(() => { if (typeof outerH !== 'function') return; const base = outerH; outerH = function (x, z) { const h = base(x, z); if (h > -40) return h; const o = oceanFloor(x, z); return o > h ? o : h; }; })();

// ---------------------------------------------------------------- meshes
function ocBlob(b, c, r, col, belly, rows) { rows = rows || 8; const cols = rows + 4, V = [];
  for (let j = 0; j <= rows; j++) { const ph = j / rows * Math.PI, row = []; for (let i = 0; i <= cols; i++) { const th = i / cols * TAU, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
      const nn = V3.norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]); row.push(b.vert([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], nn, belly && n[1] < -0.15 ? belly : col, [0, 0])); } V.push(row); }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) b.quad(V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]); }
function ocFin(b, pts, col) { const n = V3.norm(V3.cross([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]], [pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]]));
  const a = pts.map(p => b.vert(p, n, col, [0, 0])), c = pts.map(p => b.vert(p, [-n[0], -n[1], -n[2]], col, [0, 0])); b.tri(a[0], a[1], a[2]); b.tri(c[0], c[2], c[1]); }
function oceanMeshes(W) { const R = W.R, M = {}, mk = (id, fn, opts) => { const b = new MeshBuilder(); b.group(id + '_m', Object.assign({ rough: 0.55 }, opts || {})); fn(b); const m = b.build(R, id, { icap: 512, wind: (opts && opts.wind) || 0 }); m.noShadow = true; W.meshes[id] = m; M[id] = m; return m; };
  // seabed
  mk('sea_kelp', b => { const g = [0.42, 0.36, 0.12]; reefTube(b, [0, 0, 0], [0, 1, 0], 0.012, 0.008, g, 4); for (let i = 1; i < 14; i++) { const y = i / 14, s = i % 2 ? 1 : -1, w = 0.035 + 0.03 * Math.sin(i); ocFin(b, [[0, y, 0], [s * 0.09, y + 0.05, w * s], [s * 0.02, y + 0.09, 0]], [0.5, 0.42, 0.14]); } }, { wind: 70 });
  mk('sea_weed', b => { for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, h = 0.4 + 0.5 * _hh(i, 3), x = Math.cos(a) * 0.15, z = Math.sin(a) * 0.15; reefTube(b, [x, 0, z], [x * 2.2, h, z * 2.2], 0.02, 0.006, [0.28 + 0.1 * _hh(i, 5), 0.42, 0.12], 3); reefBlob(b, [x * 2.2, h, z * 2.2], 0.05, [0.55, 0.45, 0.15], 0.1, 3, false); } }, { wind: 45 });
  for (let k = 0; k < 3; k++) mk('sea_boulder' + k, b => { reefBlob(b, [0, 0.1, 0], 1, [[0.42, 0.4, 0.37], [0.36, 0.33, 0.3], [0.48, 0.45, 0.4]][k], 0.22 + k * 0.05, 7); if (k !== 1) for (let i = 0; i < 4; i++) { const a = _hh(i, k + 9) * TAU; reefBlob(b, [Math.cos(a) * 0.6, 0.55, Math.sin(a) * 0.6], 0.16, [0.3, 0.45, 0.2], 0.2, 3, true); } });
  mk('sea_urchin', b => { reefBlob(b, [0, 0.08, 0], 0.09, [0.15, 0.08, 0.2], 0, 4); for (let i = 0; i < 22; i++) { const a = _hh(i, 1) * TAU, e = _hh(i, 2) * 1.4; reefTube(b, [0, 0.08, 0], [Math.cos(a) * Math.sin(e) * 0.22, 0.08 + Math.cos(e) * 0.22, Math.sin(a) * Math.sin(e) * 0.22], 0.008, 0.002, [0.12, 0.05, 0.16], 3); } });
  mk('sea_shell', b => { reefBlob(b, [0, 0, 0], 0.09, [0.95, 0.82, 0.7], 0.25, 4, true); });
  // sea life
  mk('oc_tuna', b => { ocBlob(b, [0, 0, 0], [0.12, 0.16, 0.5], [0.25, 0.32, 0.45], [0.85, 0.88, 0.9]); ocFin(b, [[0, 0, -0.45], [0, 0.22, -0.72], [0, -0.22, -0.72]], [0.3, 0.35, 0.45]); ocFin(b, [[0, 0.14, 0.05], [0, 0.32, -0.12], [0, 0.14, -0.2]], [0.85, 0.75, 0.2]); });
  mk('oc_jelly', b => { ocBlob(b, [0, 0, 0], [0.3, 0.22, 0.3], [0.95, 0.6, 0.85], [0.95, 0.75, 0.9], 6); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; reefTube(b, [Math.cos(a) * 0.2, -0.02, Math.sin(a) * 0.2], [Math.cos(a) * 0.24, -0.75 - 0.3 * _hh(i, 4), Math.sin(a) * 0.24], 0.012, 0.004, [1, 0.75, 0.9], 3); } }, { em: [1, 0.55, 0.85, 0.35] });
  mk('oc_dolphin', b => { const g = [0.42, 0.48, 0.56], w = [0.85, 0.87, 0.9]; ocBlob(b, [0, 0, 0], [0.32, 0.35, 1.15], g, w); ocBlob(b, [0, -0.05, 1.2], [0.08, 0.08, 0.25], g, w, 5);
    ocFin(b, [[0, 0.3, 0.1], [0, 0.65, -0.3], [0, 0.3, -0.35]], g); ocFin(b, [[0, 0, -1.05], [0.5, 0.02, -1.45], [0, 0, -1.3]], g); ocFin(b, [[0, 0, -1.05], [-0.5, 0.02, -1.45], [0, 0, -1.3]], g); ocFin(b, [[0.25, -0.15, 0.4], [0.6, -0.3, 0.1], [0.25, -0.15, 0.15]], g); ocFin(b, [[-0.25, -0.15, 0.4], [-0.6, -0.3, 0.1], [-0.25, -0.15, 0.15]], g); });
  mk('oc_shark', b => { const g = [0.38, 0.42, 0.47], w = [0.88, 0.88, 0.86]; ocBlob(b, [0, 0, 0], [0.42, 0.45, 1.7], g, w); ocFin(b, [[0, 0.4, 0.2], [0, 1.05, -0.35], [0, 0.4, -0.45]], g); ocFin(b, [[0, 0, -1.6], [0, 0.85, -2.3], [0, 0, -1.9]], g); ocFin(b, [[0, 0, -1.6], [0, -0.45, -2.1], [0, 0, -1.85]], g);
    ocFin(b, [[0.35, -0.2, 0.5], [1.0, -0.5, -0.1], [0.35, -0.2, 0.05]], g); ocFin(b, [[-0.35, -0.2, 0.5], [-1.0, -0.5, -0.1], [-0.35, -0.2, 0.05]], g); OB.box(b, -0.36, 0.08, 1.2, -0.3, 0.14, 1.26, [0.05, 0.05, 0.05]); OB.box(b, 0.3, 0.08, 1.2, 0.36, 0.14, 1.26, [0.05, 0.05, 0.05]); });
  mk('oc_ray', b => { const t = [0.18, 0.2, 0.25]; ocBlob(b, [0, 0, 0], [0.55, 0.15, 0.7], t, [0.92, 0.92, 0.9], 6); reefTube(b, [0, 0, -0.6], [0, 0, -2.0], 0.04, 0.01, t, 4); ocFin(b, [[0.2, 0, 0.75], [0.3, 0, 1.0], [0.35, 0, 0.7]], t); ocFin(b, [[-0.2, 0, 0.75], [-0.3, 0, 1.0], [-0.35, 0, 0.7]], t); });
  mk('oc_raywing', b => ocFin(b, [[0, 0, 0.6], [1.9, 0, -0.1], [0, 0, -0.55]], [0.18, 0.2, 0.25]));
  mk('oc_whale', b => { const g = [0.2, 0.24, 0.3], w = [0.75, 0.76, 0.78]; ocBlob(b, [0, 0, 0], [1.9, 1.8, 7.0], g, w, 10); ocBlob(b, [0, -0.3, 5.6], [1.5, 1.2, 2.2], g, w, 7); ocFin(b, [[0, 1.6, -2.6], [0, 2.3, -3.6], [0, 1.4, -4.0]], g);
    ocFin(b, [[0, 0, -6.6], [3.2, 0.1, -8.6], [0, 0, -7.8]], g); ocFin(b, [[0, 0, -6.6], [-3.2, 0.1, -8.6], [0, 0, -7.8]], g); ocFin(b, [[1.6, -0.8, 3.2], [5.2, -1.6, 0.6], [1.5, -0.8, 1.5]], w); ocFin(b, [[-1.6, -0.8, 3.2], [-5.2, -1.6, 0.6], [-1.5, -0.8, 1.5]], w); });
  mk('oc_turtle', b => { reefBlob(b, [0, 0, 0], 0.55, [0.42, 0.36, 0.2], 0.05, 6, true); reefBlob(b, [0, -0.04, 0], 0.5, [0.75, 0.7, 0.5], 0.0, 5, true); reefBlob(b, [0, 0.05, 0.62], 0.14, [0.5, 0.55, 0.35], 0, 4); });
  mk('oc_tfin', b => OB.box(b, 0, -0.03, -0.12, 0.55, 0.03, 0.12, [0.5, 0.55, 0.35]));
  mk('oc_spray', b => OB.box(b, -0.15, -0.15, -0.15, 0.15, 0.15, 0.15, [0.95, 0.97, 1]), { em: [1, 1, 1, 0.2] });
  return M; }

// ---------------------------------------------------------------- world build: a much bigger sea and a record of where ground exists
function oceanWorld(W) { for (const w of W.world.water) if (w[0] === 'sea') { w[1] = -OCEAN_SEA; w[2] = -OCEAN_SEA; w[3] = OCEAN_SEA; w[4] = OCEAN_SEA; }
  W.oceanMeshes = oceanMeshes(W); }

class Ocean {
  constructor(g) { this.g = g; this.W = g.W; this.chunks = new Map(); this.cells = new Map(); this.life = null; this.seen = new Set(); try { for (const s of JSON.parse(localStorage.getItem('ps-sealife') || '[]')) this.seen.add(s); } catch (e) { } this.t = 0; }
  covered(x, z, rects) { if (Math.abs(x) < 720 && Math.abs(z) < 720) return true; for (const r of rects || this.W.groundRects || []) if (x > r[0] && x < r[1] && z > r[2] && z < r[3]) return true; return false; }
  // seabed ground, 128 m chunks, built around you where the world had none
  chunk(ix, iz) { const key = ix + ',' + iz; if (this.chunks.has(key)) return this.chunks.get(key); const S = 128, N = 32, x0 = ix * S, z0 = iz * S, dx = S / N;
    // which quads need seabed at all (land and the city have their own ground); none: nothing to build
    const RR = (this.W.groundRects || []).filter(r => r[1] > x0 && r[0] < x0 + S && r[3] > z0 && r[2] < z0 + S), need = new Uint8Array(N * N); let quads = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!this.covered(x0 + (i + 0.5) * dx, z0 + (j + 0.5) * dx, RR)) { need[j * N + i] = 1; quads++; }
    if (!quads) { this.chunks.set(key, false); return null; }
    // heights once per grid point (with a one-cell border), normals from the grid: a fifth of the terrain lookups
    const M = N + 3, Hs = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) Hs[j * M + i] = terrainH(x0 + (i - 1) * dx, z0 + (j - 1) * dx);
    const b = new MeshBuilder(); b.group('terrain', { flags: 4, rough: 0.92 }); const base = b.nv; let hmin = 1e9, hmax = -1e9;
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = x0 + i * dx, z = z0 + j * dx, q = (j + 1) * M + (i + 1), y = Hs[q]; hmin = Math.min(hmin, y); hmax = Math.max(hmax, y);
      const n = V3.norm([Hs[q - 1] - Hs[q + 1], 2 * dx, Hs[q - M] - Hs[q + M]]); b.vert([x, y, z], n, oceanSplat(x, z, y), [x, z]); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (!need[j * N + i]) continue; const a = base + j * (N + 1) + i, c = a + N + 1; b.tri(a, c, a + 1); b.tri(a + 1, c, c + 1); }
    const id = '_seabed' + key; const m = b.build(this.W.R, id, { icap: 1 }); m.noShadow = true; const C = { mesh: m, id, x: x0 + S / 2, y: (hmin + hmax) / 2, z: z0 + S / 2, r: Math.hypot(S / 2, S / 2, (hmax - hmin) / 2), seabed: true }; this.W.groundChunks.push(C);
    this.chunks.set(key, C); return C; }
  streamGround(eye) { const S = 128, cx = Math.floor(eye[0] / S), cz = Math.floor(eye[2] / S); let built = 0;
    for (let r = 0; r <= 3 && built < 1; r++) for (let j = -r; j <= r && built < 1; j++) for (let i = -r; i <= r && built < 1; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const k = (cx + i) + ',' + (cz + j); if (this.chunks.has(k)) continue; this.chunk(cx + i, cz + j); built++; }
    if (this.chunks.size > 90) for (const [k, C] of this.chunks) { const [ix, iz] = k.split(',').map(Number); if (Math.max(Math.abs(ix - cx), Math.abs(iz - cz)) > 5) { if (C) { const L = this.W.groundChunks, q = L.indexOf(C); if (q >= 0) L.splice(q, 1); try { this.W.R.deleteMesh(C.id); } catch (e) { } } this.chunks.delete(k); } } }
  // seabed things: 20 m cells around the camera, decided by depth and patchy noise
  cell(ix, iz) { const key = ix + ',' + iz; let L = this.cells.get(key); if (L) return L; L = []; const S = 20, W = this.W, sea = W.seaY, rm = n => W.meshes[n];
    const cx = ix * S + S / 2, cz = iz * S + S / 2, d0 = sea - terrainH(cx, cz), bio = oceanBiome(cx, cz, d0); let seed = Math.abs((ix * 73856093) ^ (iz * 19349663)) % 2147483646 + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const inReef = (W.reefSites || []).some(R2 => Math.hypot(cx - R2.x, cz - R2.z) < R2.r * 0.8);
    const counts = { coral: 16, kelp: 13, rock: 9, grass: 12, sand: 3, deep: 2, none: 0 }, n = inReef ? 2 : counts[bio] || 0;
    for (let k = 0; k < n; k++) { const x = ix * S + rnd() * S, z = iz * S + rnd() * S, y = terrainH(x, z), d = sea - y; if (d < 1.5) continue; const r = rnd(); let id, sc = 0.7 + rnd() * 0.7, sy = null;
      if (bio === 'kelp') { if (r < 0.72) { id = 'sea_kelp'; const h = Math.min(d * (0.55 + rnd() * 0.35), 22); sc = 1 + rnd() * 0.5; sy = h; } else if (r < 0.9) id = 'sea_boulder' + Math.floor(rnd() * 3), sc = 0.8 + rnd() * 1.8; else id = 'sea_urchin'; }
      else if (bio === 'rock') { id = r < 0.6 ? 'sea_boulder' + Math.floor(rnd() * 3) : r < 0.8 ? 'sea_urchin' : r < 0.9 ? 'sea_weed' : 'reef_anem' + Math.floor(rnd() * 3); if (id.startsWith('sea_boulder')) sc = 0.6 + rnd() * 2.6; }
      else if (bio === 'grass') { id = r < 0.7 ? 'reef_grass0' : r < 0.85 ? 'sea_weed' : r < 0.93 ? 'reef_star' + Math.floor(rnd() * 3) : 'sea_shell'; sc = 0.8 + rnd() * 0.8; }
      else if (bio === 'coral') { const T = ['reef_brain', 'reef_stag', 'reef_table', 'reef_tube', 'reef_anem', 'reef_fan', 'reef_grass', 'sea_boulder'], t = T[Math.floor(r * T.length)]; id = t === 'reef_grass' ? 'reef_grass0' : t === 'sea_boulder' ? 'sea_boulder0' : t + Math.floor(rnd() * (t === 'reef_brain' || t === 'reef_stag' ? 4 : 3)); if (t === 'reef_fan') sc = 0.5 + rnd() * 0.5; }
      else if (bio === 'deep') id = r < 0.5 ? 'sea_boulder' + Math.floor(rnd() * 3) : 'reef_tube' + Math.floor(rnd() * 3), sc = 0.8 + rnd() * 1.5;
      else id = r < 0.5 ? 'sea_shell' : r < 0.8 ? 'reef_star' + Math.floor(rnd() * 3) : 'sea_weed';
      const m = rm(id); if (!m) continue; L.push([m, M4.trs([x, y - 0.05, z], rnd() * TAU, sy ? [sc, sy, sc] : sc)]); }
    this.cells.set(key, L); if (this.cells.size > 1600) { const it = this.cells.keys(); for (let i = 0; i < 400; i++) this.cells.delete(it.next().value); } return L; }
  update(dt) { const g = this.g, W = this.W, eye = g.cam.eye, sea = W.seaY; this.t += dt;
    const p = g.player, P = p.vehicle ? p.vehicle.pos : p.pos; this.wet = eye[1] < sea + 45 && terrainH(eye[0], eye[2]) < sea - 1; this.under = eye[1] < sea - 0.2;
    if (Math.hypot(eye[0], eye[2]) > 600 || this.wet) this.streamGround(eye);
    if (!this.life) this.life = new OceanLife(g, this); if (this.wet || this.under) this.life.update(dt, eye, P); else this.life.idle = true; }
  draw(R) { const g = this.g, eye = g.cam.eye; if (!this.wet && !this.under) return; const S = 20, rad = this.under ? 95 : 70, cx = Math.floor(eye[0] / S), cz = Math.floor(eye[2] / S), n = Math.ceil(rad / S);
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const L = this.cell(cx + i, cz + j); for (const it of L) R.push(it[0], it[1], null, null, 1); }
    if (this.life) this.life.draw(R); }
}

// ---------------------------------------------------------------- sea life that lives around you while you're at sea
class OceanLife {
  constructor(g, O) { this.g = g; this.O = O; this.M = g.W.meshes; this.a = []; this.spray = []; this.idle = true; }
  depth(x, z) { return this.g.W.seaY - terrainH(x, z); }
  spawn(kind, eye, ahead) { const g = this.g, sea = g.W.seaY, fw = g.cam.forward ? g.cam.forward() : [0, 0, 1], R = { fish: [20, 70], jelly: [10, 55], turtle: [15, 60], ray: [15, 60], shark: [25, 80], dolphin: [50, 130], whale: [140, 320] }[kind];
    for (let tries = 0; tries < 12; tries++) { const a = Math.atan2(fw[0], fw[2]) + (ahead ? (Math.random() - 0.5) * 2.2 : Math.random() * TAU), r = R[0] + Math.random() * (R[1] - R[0]), x = eye[0] + Math.sin(a) * r, z = eye[2] + Math.cos(a) * r, d = this.depth(x, z);
      const need = { fish: 3, jelly: 4, turtle: 3, ray: 5, shark: 9, dolphin: 4, whale: 14 }[kind]; if (d < need) continue; if (kind === 'whale' && Math.hypot(x, z) < 950) continue;
      const y = kind === 'dolphin' || kind === 'whale' ? sea - 1.2 : kind === 'jelly' ? sea - 1 - Math.random() * Math.min(8, d - 2) : kind === 'ray' ? sea - d + 1.5 + Math.random() * 3 : sea - 1.5 - Math.random() * Math.max(0.5, Math.min(d - 3, 22));
      const o = { kind, pos: [x, y, z], yaw: Math.random() * TAU, sp: { fish: 1.4, jelly: 0.15, turtle: 0.9, ray: 1.3, shark: 2.2, dolphin: 6, whale: 2.4 }[kind] * (0.8 + Math.random() * 0.4), t: Math.random() * 20, turn: 0, pitch: 0 };
      if (kind === 'fish') { o.mesh = Math.random() < 0.25 ? this.M.oc_tuna : this.M['reef_fish' + Math.floor(Math.random() * 6)]; o.big = o.mesh === this.M.oc_tuna; o.fish = []; const n = o.big ? 8 + Math.floor(Math.random() * 8) : 14 + Math.floor(Math.random() * 20); for (let k = 0; k < n; k++) o.fish.push({ o: [(Math.random() - 0.5) * 4, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 4], ph: Math.random() * 9, pos: null, yaw: o.yaw }); }
      if (kind === 'dolphin') { o.pod = []; const n = 3 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) o.pod.push({ off: [(Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 8], ph: Math.random() * TAU, jump: 0 }); }
      return o; } return null; }
  update(dt, eye, P) { const g = this.g, sea = g.W.seaY; this.idle = false; const want = { fish: this.O.under ? 9 : 4, jelly: this.O.under ? 12 : 4, turtle: 2, ray: 2, shark: 2, dolphin: 1, whale: Math.hypot(eye[0], eye[2]) > 900 ? 1 : 0 };
    const have = {}; for (const o of this.a) have[o.kind] = (have[o.kind] || 0) + 1;
    for (const k in want) if ((have[k] || 0) < want[k] && Math.random() < dt * 3) { const o = this.spawn(k, eye, true); if (o) this.a.push(o); }
    const keep = []; for (const o of this.a) { const dx = o.pos[0] - eye[0], dz = o.pos[2] - eye[2], far = { fish: 95, jelly: 80, turtle: 90, ray: 90, shark: 110, dolphin: 220, whale: 450 }[o.kind]; if (dx * dx + dz * dz > far * far) continue; this.move(o, dt, P, sea); keep.push(o); this.sighted(o, eye); } this.a = keep;
    for (const s of this.spray) { s.t += dt; s.p[0] += s.v[0] * dt; s.p[1] += s.v[1] * dt; s.p[2] += s.v[2] * dt; s.v[1] -= 9 * dt; } this.spray = this.spray.filter(s => s.t < 1.6); }
  move(o, dt, P, sea) { const g = this.g; o.t += dt; const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), ahead = [o.pos[0] + fx * 6, o.pos[2] + fz * 6];
    const dShallow = this.depth(ahead[0], ahead[1]); o.turn = smooth(o.turn, dShallow < (o.kind === 'whale' ? 12 : o.kind === 'shark' ? 7 : 2.5) ? 1.2 : Math.sin(o.t * 0.23 + o.sp) * 0.25, dt, 2); o.yaw += o.turn * dt * (o.kind === 'whale' ? 0.15 : 0.6);
    const toP = [P[0] - o.pos[0], P[1] - o.pos[1], P[2] - o.pos[2]], dP = Math.hypot(toP[0], toP[2]);
    if ((o.kind === 'fish' || o.kind === 'turtle' || o.kind === 'ray') && dP < 6 && Math.abs(toP[1]) < 5) { o.yaw = angleLerp(o.yaw, Math.atan2(-toP[0], -toP[2]), 1 - Math.exp(-4 * dt)); o.boost = 2.5; }
    if (o.kind === 'shark' && dP < 30 && this.O.under) { const a = Math.atan2(toP[0], toP[2]) + 1.3; o.yaw = angleLerp(o.yaw, a, 1 - Math.exp(-0.6 * dt)); }                                  // circles a swimmer, curious
    const pv = g.player.vehicle; if (o.kind === 'dolphin' && pv && pv.spec.boat && dP < 60 && Math.abs(pv.speed || 0) > 5) { const tgt = [pv.pos[0] + Math.sin(pv.yaw) * 8, pv.pos[2] + Math.cos(pv.yaw) * 8]; o.yaw = angleLerp(o.yaw, Math.atan2(tgt[0] - o.pos[0], tgt[1] - o.pos[2]), 1 - Math.exp(-2 * dt)); o.sp = Math.max(o.sp, Math.abs(pv.speed) * 0.95); o.riding = true; } else o.riding = false;
    o.boost = Math.max(1, (o.boost || 1) - dt * 1.2); const v = o.sp * o.boost; o.pos[0] += Math.sin(o.yaw) * v * dt; o.pos[2] += Math.cos(o.yaw) * v * dt;
    const floor = sea - this.depth(o.pos[0], o.pos[2]); if (o.kind === 'jelly') o.pos[1] += Math.sin(o.t * 0.7) * 0.1 * dt; if (o.kind === 'whale' || o.kind === 'dolphin') o.pos[1] = sea - 1.2 + Math.sin(o.t * 0.3) * 0.4;
    o.pos[1] = clamp(o.pos[1], floor + 0.8, sea - 0.5);
    if (o.kind === 'fish') { const c = o.pos; for (const f of o.fish) { const w = o.t * 0.8 + f.ph, tgt = [c[0] + f.o[0] + Math.sin(w) * 0.5, c[1] + f.o[1] + Math.sin(w * 1.3) * 0.2, c[2] + f.o[2] + Math.cos(w * 0.9) * 0.5]; if (!f.pos) f.pos = tgt.slice(); const k = 1 - Math.exp(-3 * dt), mx = tgt[0] - f.pos[0], mz = tgt[2] - f.pos[2]; f.pos[0] += mx * k; f.pos[1] += (tgt[1] - f.pos[1]) * k; f.pos[2] += mz * k; f.yaw = angleLerp(f.yaw, Math.hypot(mx, mz) > 0.05 ? Math.atan2(mx, mz) : o.yaw, 1 - Math.exp(-5 * dt)); f.pos[1] = Math.min(f.pos[1], sea - 0.3); } }
    if (o.kind === 'dolphin') for (const d of o.pod) { d.jump -= dt; if (d.jump < -3 - Math.random() * 6 * (o.riding ? 0.3 : 1)) { d.jump = 1.1; this.splash([o.pos[0] + d.off[0], sea, o.pos[2] + d.off[2]], 6); g.audio.play('splash', 0.25); } }
    if (o.kind === 'whale') { o.spT = (o.spT || 6) - dt; if (o.spT <= 0) { o.spT = 7 + Math.random() * 8; const h = [o.pos[0] + Math.sin(o.yaw) * 4, sea + 0.5, o.pos[2] + Math.cos(o.yaw) * 4]; for (let i = 0; i < 18; i++) this.spray.push({ p: h.slice(), v: [(Math.random() - 0.5) * 1.6, 7 + Math.random() * 3, (Math.random() - 0.5) * 1.6], t: 0 }); }
      o.brT = (o.brT || 25 + Math.random() * 30) - dt; if (o.brT <= 0) { o.brT = 40 + Math.random() * 40; o.breach = 3.2; } if (o.breach > 0) { o.breach -= dt; const q = 1 - o.breach / 3.2; o.pos[1] = sea - 1.2 + Math.sin(q * Math.PI) * 8; o.bp = -0.9 + q * 1.8; if (o.breach <= 0) { this.splash([o.pos[0], sea, o.pos[2]], 40); g.audio.play('boom', 0.3); g.cam.shake = Math.max(g.cam.shake, 0.15); } } else o.bp = 0; } }
  splash(p, n) { for (let i = 0; i < n; i++) this.spray.push({ p: [p[0] + (Math.random() - 0.5) * 2, p[1], p[2] + (Math.random() - 0.5) * 2], v: [(Math.random() - 0.5) * 3, 2 + Math.random() * 4, (Math.random() - 0.5) * 3], t: 0.6 }); }
  sighted(o, eye) { const O = this.O, g = this.g, d = Math.hypot(o.pos[0] - eye[0], o.pos[2] - eye[2]); if (O.seen.has(o.kind) || d > (o.kind === 'whale' ? 160 : o.kind === 'dolphin' ? 60 : 22)) return; if (!O.under && !(o.kind === 'whale' || o.kind === 'dolphin')) return;
    O.seen.add(o.kind); try { localStorage.setItem('ps-sealife', JSON.stringify([...O.seen])); } catch (e) { } const nm = { fish: '🐟 a school of fish', jelly: '🪼 jellyfish', turtle: '🐢 a sea turtle', ray: 'a manta ray', shark: '🦈 a shark', dolphin: '🐬 dolphins', whale: '🐋 a whale' }[o.kind];
    g.ui.toast(`Spotted ${nm}! (${O.seen.size}/7 sea life)`, 3); if (g.systems) g.systems.earn(o.kind === 'whale' ? 200 : 50, 'spotted ' + o.kind); }
  draw(R) { if (this.idle) return; const M = this.M, t = this.g.time, sea = this.g.W.seaY, Q = (p, yaw, s, pitch, roll) => { const m = M4.trs(p, yaw, s); if (pitch || roll) M4.mul(m, M4.rotXYZ(pitch || 0, 0, roll || 0), m); return m; };
    for (const o of this.a) { const w = Math.sin(o.t * 6) * 0.12;
      if (o.kind === 'fish') { for (const f of o.fish) if (f.pos) R.push(o.mesh, Q(f.pos, f.yaw + Math.sin(t * 13 + f.ph) * 0.15, o.big ? 1 : 1.7), null, null, 1); }
      else if (o.kind === 'jelly') { const pl = 1 + Math.sin(o.t * 2.2) * 0.12; R.push(M.oc_jelly, Q(o.pos, o.yaw, [pl, 1 / pl, pl]), null, null, 1); }
      else if (o.kind === 'shark') R.push(M.oc_shark, Q(o.pos, o.yaw + w * 0.6, 1.2), null, null, 1);
      else if (o.kind === 'ray') { const B = Q(o.pos, o.yaw, 1.3, Math.sin(o.t * 0.5) * 0.1); R.push(M.oc_ray, B, null, null, 1); const fl = Math.sin(o.t * 1.4) * 0.45; for (const s of [1, -1]) { const m = M4.mul(B, M4.trs([s * 0.45, 0, 0], s > 0 ? 0 : Math.PI, 1)); M4.mul(m, M4.rotXYZ(0, 0, fl), m); R.push(M.oc_raywing, m, null, null, 1); } }
      else if (o.kind === 'turtle') { const B = Q(o.pos, o.yaw, 1.1); R.push(M.oc_turtle, B, null, null, 1); for (const [sx, sz, ph] of [[0.35, 0.3, 0], [-0.35, 0.3, Math.PI], [0.3, -0.35, 0.5], [-0.3, -0.35, Math.PI + 0.5]]) { const m = M4.mul(B, M4.trs([sx, 0, sz], sx > 0 ? -0.4 : Math.PI + 0.4, sz > 0 ? 1 : 0.6)); M4.mul(m, M4.rotXYZ(0, 0, (sx > 0 ? 1 : -1) * Math.sin(o.t * 1.6 + ph) * 0.55), m); R.push(M.oc_tfin, m, null, null, 1); } }
      else if (o.kind === 'dolphin') for (const d of o.pod) { const ph = d.jump > 0 ? 1 - d.jump / 1.1 : 0, y = d.jump > 0 ? sea + Math.sin(ph * Math.PI) * 2.6 - 0.4 : o.pos[1] + Math.sin(o.t * 2 + d.ph) * 0.35, c = Math.cos(o.yaw), s = Math.sin(o.yaw);
        const p = [o.pos[0] + d.off[0] * c + d.off[2] * s + (d.jump > 0 ? s * ph * 4 : 0), y, o.pos[2] - d.off[0] * s + d.off[2] * c + (d.jump > 0 ? c * ph * 4 : 0)]; R.push(M.oc_dolphin, Q(p, o.yaw, 1, d.jump > 0 ? -0.9 + ph * 1.8 : Math.sin(o.t * 2 + d.ph) * 0.15), null, null, 1); }
      else if (o.kind === 'whale') R.push(M.oc_whale, Q(o.pos, o.yaw + w * 0.2, 1, o.bp || Math.sin(o.t * 0.4) * 0.05), null, null, 1); }
    for (const s of this.spray) R.push(M.oc_spray, M4.trs(s.p, 0, 0.6 + s.t * 0.8), null, null, 1); }
}
// hooks (features.js loads later, so install when the world is built)
function oceanHooks() { if (oceanHooks.done || typeof Features === 'undefined') return; oceanHooks.done = true;
  const fu = Features.prototype.update; Features.prototype.update = function (dt, ...a) { const r = fu.call(this, dt, ...a); try { (this.g.ocean || (this.g.ocean = new Ocean(this.g))).update(dt); } catch (e) { const k = 'ocean: ' + e.message; if (this.g.errs && !this.g.errs.has(k)) { this.g.errs.set(k, 1); console.warn(k, e.stack); } } return r; };
  const fd = Features.prototype.draw; Features.prototype.draw = function (R, ...a) { const r = fd.call(this, R, ...a); if (this.g.ocean) try { this.g.ocean.draw(R); } catch (e) { } return r; }; }
