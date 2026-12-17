// ============================================================================ rig.js
// Articulated characters: a RigType owns one mesh per bone (from the AssetForge rig export), a RigInstance owns
// a pose (per-bone Euler rotations + offsets) and world matrices. Many instances of a rig draw as instanced bones.
'use strict';

class RigType {
  constructor(R, id, data) {
    this.id = id; this.bones = []; this.index = {};
    data.bones.forEach((b, i) => {
      const mesh = b.mesh ? R.addMesh(id + ':' + b.name, b.mesh, { icap: 8 }) : null;
      this.bones.push({ name: b.name, parent: b.parent == null ? -1 : this.index[b.parent], off: b.off, mesh, extra: !!b.extra });
      this.index[b.name] = i;
    });
    // one skinned mesh for the whole body (hero-baked), driven by the same bone hierarchy
    if (data.skin) { const sk = data.skin;
      this.skin = R.addSkinMesh(id + ':skin', Renderer.unpackVB(sk), Renderer.unpackIB(sk), Renderer.b64(sk.bi, Uint8Array), Renderer.b64(sk.bw, Uint8Array), sk.groups);
      this.pivots = sk.pivots; this.nSkin = sk.pivots.length;
      if (id === 'pockets' && this.index.eye_l != null) { const c = hexrgb; this.eyeMesh = buildEyeball(R, '_eye_' + id, 0.0129, { pupil: c('#040302'), irisIn: c('#6a4220'), irisOut: c('#3e2410'), limbus: c('#140a05'), sclera: c('#2c1e17') }); } this.hasFur = sk.groups.some(g => g.fur); this.unbind = sk.unbind ? sk.unbind.map(u => u ? new Float32Array(u) : null) : null; this.capClip = sk.capClip ?? 0.905; }
  }
}

class RigInstance {
  constructor(type) {
    this.type = type; const n = type.bones.length;
    this.pos = [0, 0, 0]; this.yaw = 0; this.scale = 1; this.tilt = 0; this.roll = 0;
    this.rot = new Float32Array(n * 3);        // current pose (radians, x y z per bone)
    this.target = new Float32Array(n * 3);     // where the animation wants it
    this.trans = new Float32Array(n * 3);      // extra local translation per bone
    this.world = []; for (let i = 0; i < n; i++) this.world.push(M4.ident());
    this.visible = new Uint8Array(n).fill(1);
    this.tintA = [1, 1, 1, 0]; this.tintB = [1, 1, 1, 0];
    this.speed = 14;                             // pose smoothing
    this.bscale = new Float32Array(n * 3).fill(1);
    this._tmp = M4.ident(); this._tmp2 = M4.ident();
    this.skinMats = type.skin ? new Float32Array(type.nSkin * 16) : null; this.hidden = false;
    type.bones.forEach((b, i) => { if (b.extra) this.visible[i] = 0; });
  }
  bone(name) { return this.type.index[name]; }
  set(name, x, y, z) { const i = this.type.index[name]; if (i == null) return; this.target[i * 3] = x; this.target[i * 3 + 1] = y; this.target[i * 3 + 2] = z; }
  add(name, x, y, z) { const i = this.type.index[name]; if (i == null) return; this.target[i * 3] += x; this.target[i * 3 + 1] += y; this.target[i * 3 + 2] += z; }
  show(name, on) { const i = this.type.index[name]; if (i != null) this.visible[i] = on ? 1 : 0; }
  resetTargets() { this.target.fill(0); this.trans.fill(0); }
  snap() { this.rot.set(this.target); }
  update(dt, speed) {
    const k = 1 - Math.exp(-(speed || this.speed) * dt), r = this.rot, t = this.target;
    for (let i = 0; i < r.length; i++) r[i] += (t[i] - r[i]) * k;
    // root
    const root = this._tmp;
    M4.trs(this.pos, this.yaw, this.scale, root);
    if (this.tilt || this.roll) { const R = M4.rotXYZ(this.tilt, 0, this.roll, this._tmp2); M4.mul(root, R, root); }
    const bones = this.type.bones, W = this.world, loc = this._tmp2;
    for (let i = 0; i < bones.length; i++) {
      const b = bones[i];
      M4.rotXYZ(r[i * 3], r[i * 3 + 1], r[i * 3 + 2], loc);
      loc[12] = b.off[0] + this.trans[i * 3]; loc[13] = b.off[1] + this.trans[i * 3 + 1]; loc[14] = b.off[2] + this.trans[i * 3 + 2];
      const bs = this.bscale; if (bs[i * 3] !== 1 || bs[i * 3 + 1] !== 1 || bs[i * 3 + 2] !== 1) {
        for (let c = 0; c < 3; c++) { loc[c] *= bs[i * 3]; loc[4 + c] *= bs[i * 3 + 1]; loc[8 + c] *= bs[i * 3 + 2]; } }
      M4.mul(b.parent < 0 ? root : W[b.parent], loc, W[i]);
    }
  }
  draw(R, vis) { if (this.hidden) return; const T = this.type, bones = T.bones;
    if (T.skin) { const S = this.skinMats, W = this.world, P = T.pivots;
      for (let i = 0; i < T.nSkin; i++) { const w = W[i], o = i * 16, px = P[i][0], py = P[i][1], pz = P[i][2];
        for (let k = 0; k < 12; k++) S[o + k] = w[k];
        S[o + 12] = w[12] - (w[0] * px + w[4] * py + w[8] * pz); S[o + 13] = w[13] - (w[1] * px + w[5] * py + w[9] * pz); S[o + 14] = w[14] - (w[2] * px + w[6] * py + w[10] * pz); S[o + 15] = 1;
        const U = T.unbind && T.unbind[i]; if (U) {          // mesh baked with the arms held out: fold them back to rest first
          const t = this.tmp16 || (this.tmp16 = new Float32Array(16));
          for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) t[c * 4 + r] = S[o + r] * U[c * 4] + S[o + 4 + r] * U[c * 4 + 1] + S[o + 8 + r] * U[c * 4 + 2] + S[o + 12 + r] * U[c * 4 + 3];
          S.set(t, o); }
        if (T.eyeMesh && (i === T.index.eye_l || i === T.index.eye_r)) { S.fill(0, o, o + 12); S[o + 12] = w[12]; S[o + 13] = w[13]; S[o + 14] = w[14]; S[o + 15] = 1; } }   // baked eye folded away: a real eyeball is drawn instead
      let fur = null; if (T.hasFur) { const ci = T.index.cap; fur = this.furInfo || (this.furInfo = { clip: 99, vel: [0, 0, 0], len: 1 }); fur.clip = ci != null && this.visible[ci] ? T.capClip : 99; }
      R.pushSkinned(T.skin, S, T.nSkin, this.tintA, this.tintB, vis, fur);
      if (T.eyeMesh && ((vis || 3) & 1)) { const E = this.eyeM || (this.eyeM = [new Float32Array(16), new Float32Array(16)]), off = T.eyeOff || (T.eyeOff = M4.trs([0, -0.0006, -0.0052], 0, 0.9));   // set back into the socket
        M4.mul(this.world[T.index.eye_l], off, E[0]); M4.mul(this.world[T.index.eye_r], off, E[1]); R.push(T.eyeMesh, E[0], null, null, 1); R.push(T.eyeMesh, E[1], null, null, 1); } }
    for (let i = 0; i < bones.length; i++) if (this.visible[i] && bones[i].mesh) R.push(bones[i].mesh, this.world[i], this.tintA, this.tintB, vis); }
  // world position of a bone's pivot
  jointPos(name) { const i = this.type.index[name]; const w = this.world[i]; return [w[12], w[13], w[14]]; }
}

// a glossy eyeball: dense rings round the pupil so the iris edge and the dark limbal ring stay crisp up close
function buildEyeball(R, id, rad, cols) { const b = new MeshBuilder(); b.group(id, { rough: 0.06, metal: 0 });
  const th = [0, 0.05, 0.1, 0.15, 0.185, 0.2, 0.215, 0.25, 0.29, 0.33, 0.37, 0.405, 0.43, 0.45, 0.47, 0.5, 0.56, 0.66, 0.82, 1.05, 1.35, 1.75, 2.2, 2.7, Math.PI], N = 40;
  const mix = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, a[2] + (c[2] - a[2]) * t];
  const colAt = (t) => t < 0.2 ? cols.pupil : t < 0.43 ? mix(cols.irisIn, cols.irisOut, (t - 0.2) / 0.23) : t < 0.475 ? cols.limbus : mix(cols.limbus, cols.sclera, Math.min(1, (t - 0.475) / 0.08));
  const rows = th.map(t => { const row = [], bulge = 1 + 0.07 * Math.pow(Math.max(0, Math.cos(t * 1.6)), 3);    // a slight cornea bulge catches the light
    for (let k = 0; k <= (t === 0 || t === Math.PI ? 0 : N - 1); k++) { const f = k / N * Math.PI * 2, n = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)];
      row.push(b.vert([n[0] * rad * bulge, n[1] * rad * bulge, n[2] * rad * bulge], n, colAt(t), [0, 0])); } return row; });
  for (let i = 0; i < rows.length - 1; i++) { const A = rows[i], B = rows[i + 1];
    if (A.length === 1) { for (let k = 0; k < N; k++) b.tri(A[0], B[k], B[(k + 1) % N]); }
    else if (B.length === 1) { for (let k = 0; k < N; k++) b.tri(A[k], B[0], A[(k + 1) % N]); }
    else for (let k = 0; k < N; k++) b.quad(A[k], B[k], B[(k + 1) % N], A[(k + 1) % N]); }
  return b.build(R, id, { icap: 16, noShadow: true }); }
