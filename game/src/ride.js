// ============================================================================ ride.js - riding on top of cars and buses
// Jump onto a bus or any car and you stay on: each frame the vehicle under your feet carries you with it (and turns
// you with it), and when you jump off you keep its speed. Stand still on a bus roof and watch the city go by.
'use strict';
(() => { const hook = () => { if (typeof Vehicles === 'undefined' || typeof Player === 'undefined') return setTimeout(hook, 100); if (Vehicles.prototype._ride) return; Vehicles.prototype._ride = true;
    // remember where every vehicle was, to know how far it moved this frame
    // vehicle colliders stood only seat-high: a bus roof was 1.2 m up in the air of physics. Make them as tall as the body.
    const fit = (v, W) => { v._colH = true; const m = W.meshes[v.aid] || W.assets[v.aid], bb = m && m.bb;          /* the drawn mesh (roofs were rebuilt by drivers.js), not the source asset */ const top = bb ? (Array.isArray(bb[1]) ? bb[1][1] : bb[4]) : null; if (v.col && top > v.col.hy && top < 6) { v.col.hy = top * 0.97; v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); } };
    // parked cars stood with a wheel in the traffic lane (nobody noticed while traffic drove through them): line them up at the kerb
    const kerb = V => { const W = V.g.W, roads = W.world.roads, half = W.world.road / 2; for (const v of V.list) { if (!v.parked || v.player || v.traffic || !v.spec || v.spec.fly || v.spec.boat || v.spec.sub) continue;
        for (const q of roads) { const ns = q[0] === 'ns', along = ns ? v.pos[2] : v.pos[0]; if (along < q[2] || along > q[3]) continue; const o = (ns ? v.pos[0] : v.pos[2]) - q[1], ao = Math.abs(o), alongRoad = ns ? Math.abs(Math.cos(v.yaw)) > 0.7 : Math.abs(Math.sin(v.yaw)) > 0.7;
          if (!alongRoad || ao > half - 0.3) continue; const want = (Math.sign(o) || 1) * (half - Math.max(0.85, v.spec.wid) - 0.08);          /* also the few left in the middle of the street */ if (ns) v.pos[0] = q[1] + want; else v.pos[2] = q[1] + want; if (v.col) v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); break; } } };
    const vu = Vehicles.prototype.update; Vehicles.prototype.update = function (dt, ...a) { if (!this._kerb) { this._kerb = true; try { kerb(this); } catch (e) { } } for (const v of this.list) { if (!v._colH) fit(v, this.g.W); v._pp = v._pp || [0, 0, 0]; v._pp[0] = v.pos[0]; v._pp[1] = v.pos[1]; v._pp[2] = v.pos[2]; v._py = v.yaw; }
      const r = vu.call(this, dt, ...a); const p = this.g.player, W = this.g.W;
      // moving cars kept their collision box filed under the street they spawned on, so away from it nothing could stand on
      // (or bump into) them. Re-file each car's box under the cells it covers now.
      for (const v of this.list) { const c = v.col; if (!v.alive || !c || c.active === false) continue; const i0 = Math.floor(c.ax0 / HCELL), i1 = Math.floor(c.ax1 / HCELL), j0 = Math.floor(c.az0 / HCELL), j1 = Math.floor(c.az1 / HCELL), k = c._hk;
        if (k && k[0] === i0 && k[1] === i1 && k[2] === j0 && k[3] === j1) continue;
        if (k) { for (let i = k[0]; i <= k[1]; i++) for (let j = k[2]; j <= k[3]; j++) { const l = W.hash.get(i + ',' + j); if (l) { const x = l.indexOf(c); if (x >= 0) l.splice(x, 1); } } }
        else W.hashRemove(c);          /* a stale entry elsewhere is harmless: lookups test the box where it is now */
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const key = i + ',' + j; if (!W.hash.has(key)) W.hash.set(key, []); W.hash.get(key).push(c); } c._hk = [i0, i1, j0, j1]; } if (!p.vehicle && p.ride && p.ride.alive) { const v = p.ride, dx = v.pos[0] - v._pp[0], dy = v.pos[1] - v._pp[1], dz = v.pos[2] - v._pp[2], dyaw = wrapAngle(v.yaw - v._py);
        if (Math.abs(dx) + Math.abs(dz) < 6) { const rx = p.pos[0] - v._pp[0], rz = p.pos[2] - v._pp[2], c = Math.cos(dyaw), s = Math.sin(dyaw);              /* turn with it about its centre, then move with it */
          p.pos[0] = v._pp[0] + rx * c + rz * s + dx; p.pos[2] = v._pp[2] - rx * s + rz * c + dz; p.pos[1] += dy; p.yaw += dyaw; p.rideVel = [dx / Math.max(dt, 1e-3), dy / Math.max(dt, 1e-3), dz / Math.max(dt, 1e-3)]; } }
      return r; };
    // traffic slows right down for corners: it used to sweep round them at full speed, wide, into the shop fronts
    const TA = Vehicles.prototype.trafficAI; Vehicles.prototype.trafficAI = function (v, dt, dist) { if (v.next == null || v.wrecked || !(v.speedWant > 0)) return TA.call(this, v, dt, dist);
      const [tx, tz] = this.laneTarget(v, v.node, v.next), err = Math.abs(wrapAngle(Math.atan2(tx - v.pos[0], tz - v.pos[2]) - v.yaw)), base = v.speedWant;
      const cap = err > 0.9 ? 4.5 : err > 0.5 ? 6.5 : err > 0.25 ? 10 : 99; v.speedWant = Math.min(base, cap); try { return TA.call(this, v, dt, dist); } finally { if (v.speedWant === Math.min(base, cap)) v.speedWant = base; } };
    // which vehicle am I standing on? (feet within its footprint, on its roof)
    const pu = Player.prototype.update; Player.prototype.update = function (dt, input, ...a) { const was = this.ride, r = pu.call(this, dt, input, ...a); const g = this.game; this.ride = null;
      if (!this.vehicle && this.captured <= 0) { const P = this.pos; for (const v of g.vehicles.list) { if (!v.alive || v.remote || v.player) continue; const dx = P[0] - v.pos[0], dz = P[2] - v.pos[2]; if (dx * dx + dz * dz > 100) continue;
          const c = Math.cos(v.yaw), s = Math.sin(v.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c, top = v.col ? v.col.top : v.pos[1] + v.spec.seatY * 1.5;
          if (Math.abs(lx) < v.spec.wid + 0.25 && Math.abs(lz) < v.spec.len + 0.25 && P[1] - top > -0.45 && P[1] - top < 0.6 && this.vel[1] < 3) { this.ride = v; break; } } }
      if (was && !this.ride && this.rideVel && !this.vehicle) { this.vel[0] += this.rideVel[0]; this.vel[2] += this.rideVel[2]; if (this.rideVel[1] > 0) this.vel[1] += this.rideVel[1] * 0.5; this.rideVel = null; }          // jump off: keep the bus's speed
      if (this.ride && !was && (Math.hypot(this.ride.vel[0], this.ride.vel[1] || 0) > 3)) { g.ui.toast(`🚌 Riding on the ${this.ride.spec.name}!`, 1.6); if (this.addFlow) this.addFlow(8, 'ROOF RIDE'); }
      return r; };
  }; hook(); })();
