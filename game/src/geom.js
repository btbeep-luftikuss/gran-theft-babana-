// ============================================================================ geom.js - meshes built in JS (ground, roads, water, debug)
'use strict';
class MeshBuilder {
  constructor() { this.vb = []; this.ib = []; this.groups = []; this.nv = 0; this.cur = null; }
  group(mat, opts) { this.cur = { s: this.ib.length, n: 0, mat, ...(opts || {}) }; this.groups.push(this.cur); return this; }
  vert(p, n, c, uv) { this.vb.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c.length > 3 ? c[3] : 0, uv ? uv[0] : 0, uv ? uv[1] : 0); return this.nv++; }
  tri(a, b, c) { this.ib.push(a, b, c); this.cur.n += 3; }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  // axis-aligned box with per-face normals; c = srgb color [r,g,b]; uvScale per meter
  box(min, max, c, uvScale) {
    const [x0, y0, z0] = min, [x1, y1, z1] = max, s = uvScale || 0;
    const face = (p, n, u, v) => { const i = []; for (let k = 0; k < 4; k++) i.push(this.vert(p[k], n, c, [u[k] * s, v[k] * s])); this.quad(i[0], i[1], i[2], i[3]); };
    face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], [x0, x1, x1, x0], [y0, y0, y1, y1]);
    face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [0, 0, -1], [x1, x0, x0, x1], [y0, y0, y1, y1]);
    face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [1, 0, 0], [z1, z0, z0, z1], [y0, y0, y1, y1]);
    face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0], [z0, z1, z1, z0], [y0, y0, y1, y1]);
    face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [0, 1, 0], [x0, x1, x1, x0], [z1, z1, z0, z0]);
    face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], [x0, x1, x1, x0], [z0, z0, z1, z1]);
    return this;
  }
  // flat quad on y, corners in order (ccw seen from above)
  quadXZ(p0, p1, p2, p3, c, uvs) { const n = [0, 1, 0]; const i = [p0, p1, p2, p3].map((p, k) => this.vert(p, n, c, uvs ? uvs[k] : [p[0], p[2]])); this.quad(i[0], i[1], i[2], i[3]); return this; }
  // heightfield grid: fn(x,z) -> y, colfn(x,z,y) -> color
  grid(x0, z0, x1, z1, nx, nz, fn, colfn, uvScale) {
    const base = this.nv, dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, e = 0.01;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx, z = z0 + j * dz, y = fn(x, z);
      const n = V3.norm([fn(x - e, z) - fn(x + e, z), 2 * e, fn(x, z - e) - fn(x, z + e)]);
      this.vert([x, y, z], n, colfn ? colfn(x, z, y) : [1, 1, 1], [x * (uvScale || 1), z * (uvScale || 1)]); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; this.tri(a, c, b); this.tri(b, c, d); }
    return this;
  }
  // terrain grid: fn(x,z) -> y, splat(x,z,y) -> [w0,w1,w2,w3] texture-layer weights (stored in the vertex colour)
  gridSplat(x0, z0, x1, z1, nx, nz, fn, splat) {
    const base = this.nv, dx = (x1 - x0) / nx, dz = (z1 - z0) / nz, e = 0.5;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx, z = z0 + j * dz, y = fn(x, z);
      const n = V3.norm([fn(x - e, z) - fn(x + e, z), 2 * e, fn(x, z - e) - fn(x, z + e)]);
      this.vert([x, y, z], n, splat(x, z, y), [x, z]); }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; this.tri(a, c, b); this.tri(b, c, d); }
    return this;
  }
  build(R, id, opts) { const vb = new Float32Array(this.vb), ib = new Uint32Array(this.ib);
    let bb = null; if (this.nv) { bb = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < this.nv; i++) for (let k = 0; k < 3; k++) { const v = vb[i * 12 + k]; if (v < bb[0][k]) bb[0][k] = v; if (v > bb[1][k]) bb[1][k] = v; } }
    return R.addMeshRaw(id, vb, ib, { groups: this.groups, tris: ib.length / 3, bb }, opts); }
}
