// ============================================================================ drivers.js - people at the wheel
// Traffic cars used to drive themselves. Now there's someone in the driver's seat of every car near you: hands on the
// wheel turning with the steering, glancing at junctions and at the monkey, thumping the horn and waving a fist when
// stuck. Carjack a car and the driver is dragged out and runs off (remembering you, see brains.js). Hit a car hard and
// the driver may get out and come at you, leaving the car where it stopped.
'use strict';
const DRV_SKIP = /motorbike|scooter|kart|quad|bike|hover|jetski|cart/;
const DRV_ANGRY = ['HEY! My CAR!', 'Are you kidding me?!', 'I just had it washed!', 'That\'s coming out of your bananas!', 'You\'re paying for that, monkey!'];
const DRV_JACKED = ['MY CAR!', 'Somebody stop that monkey!', 'Not again!', 'Take it, take it!'];
// Cars are built with one solid block of tinted glass and nothing inside it. Swap that for an open cabin: windows
// down, the roof and pillars in the body colour, a dark interior with two seat backs, so you can see who's driving.
function openCabins(W) { W.cabins = {};
  for (const id in W._models) { const m = W._models[id]; if (!m || !m.groups || !/^(car_|veh_)/.test(id) || !W.meshes[id]) continue; const gi = m.groups.findIndex(g => g.mat === 'glass'); if (gi < 0) continue;
    try { const vb = Renderer.unpackVB(m), ib = Renderer.unpackIB(m), G = m.groups[gi], nv = vb.length / 12; const gv = new Set(); for (let i = G.s; i < G.s + G.n; i++) gv.add(ib[i]);
      let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const v of gv) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], vb[v * 12 + k]); hi[k] = Math.max(hi[k], vb[v * 12 + k]); }
      const H = hi[1] - lo[1], Wd = hi[0] - lo[0], L = hi[2] - lo[2]; if (H < 0.2 || H > 1.6 || Wd < 0.6 || L < 0.6) continue;
      const box = (sel) => { const b = [1e9, -1e9, 1e9, -1e9]; for (const v of gv) { const y = vb[v * 12 + 1]; if (!sel(y)) continue; b[0] = Math.min(b[0], vb[v * 12]); b[1] = Math.max(b[1], vb[v * 12]); b[2] = Math.min(b[2], vb[v * 12 + 2]); b[3] = Math.max(b[3], vb[v * 12 + 2]); } return b; };
      const T = box(y => y > hi[1] - H * 0.12), B = box(y => y < lo[1] + H * 0.12); if (!(T[1] > T[0]) || !(B[1] > B[0])) continue;
      const b = new MeshBuilder(), dark = [0.07, 0.07, 0.08], seat = [0.16, 0.14, 0.13], pc = [0.82, 0.82, 0.82];
      b.group('paint', { rough: 0.3, metal: 0.5 }); OB.box(b, T[0] - 0.01, hi[1] - 0.06, T[2] - 0.01, T[1] + 0.01, hi[1] + 0.005, T[3] + 0.01, pc);          // the roof
      b.group('trim', { rough: 0.6 });
      const yb = lo[1], yt = hi[1] - 0.04, zm = (B[2] + B[3]) / 2, zmt = (T[2] + T[3]) / 2;
      for (const [xb, xt] of [[B[0] + 0.04, T[0] + 0.04], [B[1] - 0.04, T[1] - 0.04]]) { reefTube(b, [xb, yb, B[3] - 0.03], [xt, yt, T[3] - 0.03], 0.045, 0.04, dark, 4); reefTube(b, [xb, yb, B[2] + 0.03], [xt, yt, T[2] + 0.03], 0.06, 0.05, dark, 4); reefTube(b, [xb, yb, zm], [xt, yt, zmt], 0.04, 0.035, dark, 4);
        reefTube(b, [xb, yb + 0.01, B[2] + 0.03], [xb, yb + 0.01, B[3] - 0.03], 0.03, 0.03, dark, 4); }
      OB.box(b, B[0] + 0.02, yb - 0.32, B[2] + 0.02, B[1] - 0.02, yb - 0.02, B[3] - 0.02, dark);                                                     // the inside of the tub
      for (const sx of [-1, 1]) { const cx = (B[0] + B[1]) / 2 + sx * Wd * 0.22, z = B[3] - L * 0.58; OB.box(b, cx - Wd * 0.17, yb - 0.25, z - 0.08, cx + Wd * 0.17, yb + H * 0.55, z + 0.06, seat); }   // seat backs
      OB.box(b, (B[0] + B[1]) / 2 + Wd * 0.22 - 0.16, yb + 0.02, B[3] - L * 0.2 - 0.03, (B[0] + B[1]) / 2 + Wd * 0.22 + 0.16, yb + 0.26, B[3] - L * 0.2, dark);   // the steering wheel
      const fvb = new Float32Array(b.vb), fib = b.ib, keep = []; for (let i = 0; i < ib.length; i++) if (i < G.s || i >= G.s + G.n) keep.push(ib[i]);
      const VB = new Float32Array(vb.length + fvb.length); VB.set(vb); VB.set(fvb, vb.length); const IB = new Uint32Array(keep.length + fib.length); IB.set(keep); for (let i = 0; i < fib.length; i++) IB[keep.length + i] = fib[i] + nv;
      const groups = m.groups.filter((g2, i) => i !== gi).map(g2 => Object.assign({}, g2, { s: g2.s > G.s ? g2.s - G.n : g2.s })); for (const fg of b.groups) groups.push(Object.assign({}, fg, { s: fg.s + keep.length }));
      const old = W.meshes[id]; const mesh = W.R.addMeshRaw(id + '_open', VB, IB, { groups, tris: IB.length / 3, bb: m.bb }, { icap: old.icap || 64 }); mesh.noShadow = old.noShadow; W.meshes[id] = mesh;
      W.cabins[id] = { lo, hi, B, T, Wd, L, H }; } catch (e) { console.warn('cabin', id, e); } } }
class Drivers {
  constructor(g) { this.g = g; this.pool = []; this.used = new Map(); }
  seatable(v) { const sp = v.spec; return v.alive && v.traffic && !v.player && !v.remote && !v.parked && !v.ac && v.driver !== null && sp && !sp.fly && !sp.boat && !sp.sub && (sp.wheels || []).length >= 4 && !DRV_SKIP.test(v.kind); }
  look(rig, v) { const pick = a => a[Math.floor(Math.random() * a.length)];
    const sk = hexrgb(pick(SKINS)).map(q => Math.round(q * 255)), pc = hexrgb(pick(PANTS)); rig.tintA = [...hexrgb(pick(SHIRTS)), 0]; rig.tintB = [pc[0], pc[1], pc[2], sk[0] * 65536 + sk[1] * 256 + sk[2]];
    rig.show('hat', Math.random() < 0.15); rig.show('shades', Math.random() < 0.35); }
  rigFor(v) { let d = this.used.get(v); if (d) return d; const W = this.g.W; d = this.pool.pop() || { rig: new RigInstance(W.rigTypes.human) }; this.look(d.rig, v);
    d.t = Math.random() * 9; d.lookT = 0; d.lookY = 0; d.rage = 0; d.name = NAMES[Math.floor(Math.random() * NAMES.length)]; d.rig.snap(); this.used.set(v, d); return d; }
  free(v) { const d = this.used.get(v); if (d) { this.used.delete(v); this.pool.push(d); } }
  // the pose: seated, hands at ten and two turning with the wheel, head checking about; a fist when blocked
  pose(d, v, dt) { const r = d.rig, sp = v.spec, g = this.g, p = g.player; r.resetTargets(); d.t += dt; const steer = clamp(v.steer || 0, -1, 1);
    r.set('pelvis', 0, 0, 0); r.set('torso', -0.12 + Math.sin(d.t * 1.3) * 0.01, steer * 0.08, steer * 0.04);
    for (const [sd, k] of [['l', 1], ['r', -1]]) { r.set('thigh_' + sd, -1.45, 0, 0.12 * k); r.set('shin_' + sd, 1.5, 0, 0); r.set('foot_' + sd, -0.15, 0, 0); }
    const wl = -1.05 + steer * 0.35, wr = -1.05 - steer * 0.35; r.set('uarm_l', wl, 0, 0.22); r.set('uarm_r', wr, 0, -0.22); r.set('farm_l', -0.75 - steer * 0.25, 0, 0); r.set('farm_r', -0.75 + steer * 0.25, 0, 0);
    d.lookT -= dt; if (d.lookT <= 0) { d.lookT = 1.2 + Math.random() * 3; const dp = Math.hypot(p.pos[0] - v.pos[0], p.pos[2] - v.pos[2]); if (dp < 14 && Math.random() < 0.6) { d.lookY = clamp(wrapAngle(Math.atan2(p.pos[0] - v.pos[0], p.pos[2] - v.pos[2]) - v.yaw), -1.2, 1.2); } else d.lookY = Math.random() < 0.5 ? 0 : (Math.random() - 0.5) * 1.6; }
    d.hy = smooth(d.hy || 0, d.lookY + steer * 0.4, dt, 5); r.set('head', 0.05 + Math.sin(d.t * 2.1) * 0.02, d.hy, 0);
    if (v.honkT > 1.2 && Math.abs(v.speed) < 3) { d.rage = 1.2; } if (d.rage > 0) { d.rage -= dt; r.set('uarm_r', -2.4, 0, -0.35); r.set('farm_r', -0.6 + Math.sin(d.t * 14) * 0.35, 0, 0); r.set('head', -0.1, 0.4, 0); }
    if (v.driver && v.driver.scared > 0) { r.set('uarm_l', -2.3, 0, 0.5); r.set('uarm_r', -2.3, 0, -0.5); r.set('farm_l', -1.6, 0, 0); r.set('farm_r', -1.6, 0, 0); r.set('head', 0.2, 0, 0); }
    r.pos = [v.pos[0], v.pos[1], v.pos[2]]; r.yaw = v.yaw; r.tilt = (v.slopeP || 0) + (v.pitch || 0); r.roll = (v.slopeR || 0) + (v.roll || 0);
    const C = this.g.W.cabins && this.g.W.cabins[v.aid || (v.spec && v.spec.aid)], P = r.bone('pelvis') * 3, sc = 0.78; r.scale = sc;
    const off = r.type.bones[P / 3].off;                                                       // where the hips sit when standing: the seat is measured from there
    const want = C ? [(C.B[0] + C.B[1]) / 2 + C.Wd * 0.22, C.lo[1] - 0.24, C.B[3] - C.L * 0.52] : [sp.seatX ?? 0.35, sp.seatY - 0.35, (sp.seatZ || 0) + 0.02];
    r.trans[P] = want[0] / sc - off[0]; r.trans[P + 1] = want[1] / sc - off[1]; r.trans[P + 2] = want[2] / sc - off[2]; r.update(dt, 10); }
  update(dt) { const g = this.g, eye = g.cam.eye, near = new Set();
    for (const v of g.vehicles.list) { if (!this.seatable(v)) continue; const d2 = (v.pos[0] - eye[0]) ** 2 + (v.pos[2] - eye[2]) ** 2; if (d2 > 90 * 90) continue; near.add(v); }
    for (const v of [...this.used.keys()]) if (!near.has(v)) this.free(v);
    let n = 0; for (const v of near) { if (n++ > 28) break; this.pose(this.rigFor(v), v, dt); } }
  draw(R) { for (const [v, d] of this.used) if (v.alive && this.seatable(v)) d.rig.draw(R); }
  // a driver gets out (carjacked or angry): a pedestrian appears at the driver's door
  bail(v, mode) { const g = this.g, N = g.npcs, W = g.W, d = this.used.get(v); const s = v.spec.seatX ?? 0.35, side = (v.spec.wid || 0.9) + 0.6;
    const x = v.pos[0] + Math.cos(v.yaw) * (s + side), z = v.pos[2] - Math.sin(v.yaw) * (s + side);
    const n = new NPC(g, W.rigTypes.human, 'ped'); n.pos = [x, terrainH(x, z), z]; n.yaw = v.yaw + Math.PI / 2; n.name = d ? d.name : NAMES[Math.floor(Math.random() * NAMES.length)];
    if (d) { n.rig.tintA = d.rig.tintA.slice(); n.rig.tintB = d.rig.tintB.slice(); } else this.look(n.rig, v); n.scale = 0.95; n.rig.scale = 0.95; n.stride = 0.6; n.swing = 0.7; n.slouch = 0.05; n.look = [0, 0]; n.loot = null; n.district = districtAt(x, z); n.phase = 0; n.t = 0; n.act = 'walk'; n.dir = 1; n.side = 1;
    let best = null, bd = 1e9; for (const s2 of W.roadSegs || []) { const r2 = segInfo(x, z, s2[0], s2[1], s2[2], s2[3])[0]; if (r2 < bd) { bd = r2; best = s2; } } n.seg = best; n.side = 1; n.dir = 1; n.speed = 1.4; n.state = 'flee'; n.rig.snap(); N.peds.push(n); this.free(v);
    if (mode === 'jacked') { n.threat = [...g.player.pos]; n.fleeT = 7; n.stun = 0.6; N.bubble(n, DRV_JACKED[Math.floor(Math.random() * DRV_JACKED.length)], 0.95); if (N.remember) N.remember(n, 1, 'carjack'); }
    else { N.bubble(n, DRV_ANGRY[Math.floor(Math.random() * DRV_ANGRY.length)], 0.95); if (N.remember) { N.remember(n, 1, 'crash'); n.pers = 'brave'; n.recogCd = 0; n.alertT = 5; } v.traffic = false; v.parked = true; v.locked = false; v.driver = null; v.speed = 0; }
    return n; }
}
(() => {
  const hook = () => { if (typeof Vehicles === 'undefined' || typeof NPCs === 'undefined') return setTimeout(hook, 100); if (Vehicles.prototype._drv) return; Vehicles.prototype._drv = true;
    const D = g => g.drivers || (g.drivers = new Drivers(g));
    const vd = Vehicles.prototype.draw; Vehicles.prototype.draw = function (R, ...a) { const r = vd.call(this, R, ...a); try { D(this.g).draw(R); } catch (e) { } return r; };
    const nu = NPCs.prototype.update; NPCs.prototype.update = function (dt, ...a) { const r = nu.call(this, dt, ...a); try { D(this.g).update(dt); } catch (e) { const k = 'drivers: ' + e.message; if (this.g.errs && !this.g.errs.has(k)) { this.g.errs.set(k, 1); console.warn(k, e.stack); } } return r; };
    // carjacking: drag the driver out
    const en = Vehicles.prototype.enter; Vehicles.prototype.enter = function (v) { const jack = v && v.traffic && !v.ac && !v.remote && D(this.g).seatable(v); const r = en.call(this, v); if (jack) try { D(this.g).bail(v, 'jacked'); } catch (e) { } return r; };
    // a hard knock from the player's car: sometimes the driver gets out to have words
    const VU = Vehicles.prototype.update; Vehicles.prototype.update = function (dt, ...a) { const r = VU.call(this, dt, ...a); const g = this.g, pv = g.player.vehicle;
      if (pv) for (const v of this.list) { if (v === pv || !v.traffic || !(v.hitCd > v.t - 0.05) || v._rageChecked === v.hitCd) continue; v._rageChecked = v.hitCd; if (Math.random() < 0.35 && Math.abs(v.speed) < 6 && D(g).seatable(v)) try { D(g).bail(v, 'angry'); } catch (e) { } }
      return r; };
  }; hook(); })();
