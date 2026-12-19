// ============================================================================ vehicles.js - traffic, parked cars, driving, Animal Control vans, boats
'use strict';

const VEH = {
  sedan: { name: 'Sedan', wheel: 'wheel_car', wheels: [[-0.8, 0.34, 1.41], [0.8, 0.34, 1.41], [-0.8, 0.34, -1.41], [0.8, 0.34, -1.41]], r: 0.34, maxS: 38, acc: 9, turn: 2.2, seatY: 0.95, seatZ: -0.1, len: 2.2, wid: 0.95, value: 900 },
  taxi: { name: 'Taxi', wheel: 'wheel_car', wheels: [[-0.8, 0.34, 1.41], [0.8, 0.34, 1.41], [-0.8, 0.34, -1.41], [0.8, 0.34, -1.41]], r: 0.34, maxS: 36, acc: 9, turn: 2.2, seatY: 0.95, seatZ: -0.1, len: 2.2, wid: 0.95, value: 700 },
  suv: { name: 'SUV', wheel: 'wheel_suv', wheels: [[-0.85, 0.4, 1.5], [0.85, 0.4, 1.5], [-0.85, 0.4, -1.5], [0.85, 0.4, -1.5]], r: 0.4, maxS: 35, acc: 8, turn: 2.0, seatY: 1.15, seatZ: 0.0, len: 2.35, wid: 1.0, value: 1400 },
  van: { name: 'Animal Control Van', wheel: 'wheel_van', wheels: [[-0.9, 0.4, 1.55], [0.9, 0.4, 1.55], [-0.9, 0.4, -1.45], [0.9, 0.4, -1.45]], r: 0.4, maxS: 34, acc: 9, turn: 1.9, seatY: 1.4, seatZ: 1.2, len: 2.7, wid: 1.05, value: 2500 },
  truck: { name: 'Delivery Truck', wheel: 'wheel_truck', wheels: [[-0.95, 0.45, 2.3], [0.95, 0.45, 2.3], [-0.95, 0.45, -1.6], [0.95, 0.45, -1.6]], r: 0.45, maxS: 27, acc: 6, turn: 1.5, seatY: 1.6, seatZ: 2.5, len: 3.6, wid: 1.15, value: 1800 },
  cart: { name: 'Golf Cart', wheel: 'wheel_cart', wheels: [[-0.5, 0.24, 0.75], [0.5, 0.24, 0.75], [-0.5, 0.24, -0.75], [0.5, 0.24, -0.75]], r: 0.24, maxS: 16, acc: 7, turn: 2.6, seatY: 0.95, seatZ: -0.35, len: 1.1, wid: 0.6, value: 300 },
  scooter: { name: 'Scooter', wheel: 'wheel_scooter', wheels: [[0, 0.22, 0.62], [0, 0.22, -0.55]], r: 0.22, maxS: 30, acc: 10, turn: 3.0, seatY: 0.75, seatZ: -0.35, len: 0.9, wid: 0.3, value: 250, lean: 1 },
  airboat: { name: 'Airboat', wheel: null, wheels: [], r: 0, maxS: 26, acc: 5, turn: 1.4, seatY: 1.0, seatZ: -0.6, len: 2.2, wid: 1.0, value: 1200, boat: 1 },
};

// handling: mass (kg), grip (tyre friction), steer (max wheel angle, rad), power (how easily the tail steps out under
// throttle), roll / pitch (how much the body leans), brake (m/s^2). Rear-wheel drive unless fwd.
const HANDLING = {
  sedan: { mass: 1350, grip: 1.12, steer: 0.58, power: 0.55, roll: 0.022, pitch: 0.016, brake: 13 },
  taxi: { mass: 1450, grip: 1.08, steer: 0.56, power: 0.45, roll: 0.024, pitch: 0.017, brake: 12.5 },
  suv: { mass: 1950, grip: 1.0, steer: 0.52, power: 0.35, roll: 0.034, pitch: 0.02, brake: 11.5 },
  van: { mass: 2500, grip: 0.98, steer: 0.5, power: 0.3, roll: 0.036, pitch: 0.022, brake: 11 },
  truck: { mass: 4200, grip: 0.9, steer: 0.48, power: 0.2, roll: 0.04, pitch: 0.024, brake: 9 },
  cart: { mass: 420, grip: 0.95, steer: 0.62, power: 0.2, roll: 0.03, pitch: 0.02, brake: 9, fwd: 1 },
  scooter: { mass: 160, grip: 1.2, steer: 0.5, power: 0.1, roll: 0, pitch: 0.012, brake: 12, fwd: 1 },
  airboat: { mass: 900, grip: 0.34, steer: 0.5, power: 0, roll: 0.03, pitch: 0.02, brake: 3, fwd: 1 },
};
const GRAV = 17;

class Vehicle {
  constructor(game, aid, kind, pos, yaw, tint) { this.g = game; this.aid = aid; this.kind = kind; this.spec = VEH[kind]; this.pos = [...pos]; this.yaw = yaw; this.speed = 0; this.steer = 0; this.tint = tint || (this.spec.tint ? [...this.spec.tint, 0] : null); this.alive = true; this.player = false; this.ac = false; this.name = this.spec.name;
    this.wheelRot = 0; this.dents = 0; this.locked = true; this.parked = true; this.seg = null; this.dir = 1; this.t = 0; this.stuck = 0; this.honkT = 0; this.scareT = 0; this.tmp = []; this.contacts = []; this.siren = false; this.waitT = 0; this.horn = 0;
    // dynamics: planar velocity, yaw rate, vertical motion, front wheel angle, body lean (spring), gearbox
    this.vel = [0, 0]; this.w = 0; this.vy = 0; this.air = false; this.airT = 0; this.delta = 0; this.roll = 0; this.rollV = 0; this.pitch = 0; this.pitchV = 0; this.ax = 0; this.ay = 0;
    this.gear = 1; this.rpm = 0.2; this.shiftT = 0; this.slip = 0; this.speedOut = 0; this.slopeP = 0; this.slopeR = 0; this.lift = 0;
    const H = HANDLING[kind] || HANDLING.sedan, ws = this.spec.wheels; const zs = ws.map(w => w[2]); const a = Math.max(0.6, Math.max(...zs, 0.6)), b = Math.max(0.6, -Math.min(...zs, -0.6));
    this.P = { ...H, a, b, L: a + b, I: H.mass * a * b * 1.1, vmax: this.spec.maxS, acc: this.spec.acc * 1.25, hcg: 0.55 };
    this.col = game.W.addCollider([0, this.spec.seatY * 0.75, 0, this.spec.wid, this.spec.seatY * 0.75, this.spec.len, 'plat'], pos[0], pos[1], pos[2], yaw, 1, this); this.col.vehicle = this; }
  get fwd() { return [Math.sin(this.yaw), 0, Math.cos(this.yaw)]; }
  get wrecked() { return this.dents >= 14; }
  get mass() { return this.P.mass; }
  dent(n, from) { if (this.remote) return; this.dents += n; this.g.audio.play('crash', 0.5); if (this.wrecked && !this.wreckedAnnounced) { this.wreckedAnnounced = true; this.g.combat.boom([this.pos[0], this.pos[1] + 1, this.pos[2]], 1.2); if (this.ac) { this.g.player.addFlow(15, 'VAN WRECKED'); this.g.systems.stats['vans wrecked']++; } if (this.player) this.g.ui.toast('This ride is done.'); }
    if (this.driver) { this.driver.scared = 4; } }
  scare(pos) { this.scareT = 3; }
  // throttle -1..1 (negative brakes, then reverses), steer -1..1 (+ = left), brake = AI full stop, hb = handbrake
  physics(dt, throttle, steerIn, brake, hb) {
    const s = this.spec;
    if (this.wrecked) { throttle = 0; brake = true; }
    if (this.speed !== this.speedOut) { const f = this.fwd, vf = this.vel[0] * f[0] + this.vel[1] * f[2]; this.vel[0] += f[0] * (this.speed - vf); this.vel[1] += f[2] * (this.speed - vf); }  // someone set .speed directly
    this.steer = smooth(this.steer, clamp(steerIn, -1, 1), dt, 8);
    const n = Math.min(6, Math.ceil(dt / (Math.abs(this.speed) < 8 ? 1 / 120 : 1 / 70))), h = dt / n;
    for (let i = 0; i < n; i++) this.step(h, throttle, this.steer, brake, hb);
    this.collide(dt);
    this.wheelRot += this.speed * dt / Math.max(0.2, s.r || 0.3); this.col.move(this.pos[0], this.pos[1], this.pos[2], this.yaw); this.t += dt;
    // body lean: springs toward what the accelerations ask for (and the slope under the wheels)
    const P = this.P, near = this.player || Math.hypot(this.pos[0] - this.g.player.pos[0], this.pos[2] - this.g.player.pos[2]) < 70;
    if (near && !s.boat && !this.air && !this.fixedY) { const f = this.fwd, W = this.g.W, k = P.L * 0.5, wd = s.wid * 0.9, y0 = this.pos[1] + 0.6;
      const hf = W.groundAt(this.pos[0] + f[0] * k, this.pos[2] + f[2] * k, y0, 0, this.tmp, this.col).y, hb2 = W.groundAt(this.pos[0] - f[0] * k, this.pos[2] - f[2] * k, y0, 0, this.tmp, this.col).y;
      const hl = W.groundAt(this.pos[0] + f[2] * wd, this.pos[2] - f[0] * wd, y0, 0, this.tmp, this.col).y, hr = W.groundAt(this.pos[0] - f[2] * wd, this.pos[2] + f[0] * wd, y0, 0, this.tmp, this.col).y;
      this.slopeP = smooth(this.slopeP, Math.atan2(hb2 - hf, 2 * k), dt, 10); this.slopeR = smooth(this.slopeR, Math.atan2(hl - hr, 2 * wd), dt, 10); }
    else if (this.air) { this.slopeP = smooth(this.slopeP, clamp(-Math.atan2(this.vy, Math.max(4, Math.abs(this.speed))) * 0.7, -0.5, 0.5), dt, 2.5); this.slopeR = smooth(this.slopeR, 0, dt, 2); }
    const rt = clamp(this.ay * P.roll, -0.13, 0.13), pt = clamp(-this.ax * P.pitch, -0.09, 0.09);        // lean out of turns, squat / dive
    for (let i = 0, m = Math.min(15, Math.ceil(dt / 0.016)), h = dt / m; i < m; i++) {           // sub-stepped so a long frame can't blow the springs up
      this.rollV += ((rt - this.roll) * 90 - this.rollV * 11) * h; this.roll += this.rollV * h;
      this.pitchV += ((pt - this.pitch) * 110 - this.pitchV * 12) * h; this.pitch += this.pitchV * h; }
    if (!Number.isFinite(this.roll + this.pitch)) { this.roll = this.pitch = this.rollV = this.pitchV = 0; }
    this.lift = smooth(this.lift, 0, dt, 6);
    this.gearbox(dt, throttle);
  }
  step(h, thr, st, brake, hb) {
    const P = this.P, s = this.spec, y = this.yaw, fx = Math.sin(y), fz = Math.cos(y), sx = Math.cos(y), sz = -Math.sin(y);
    let vf = this.vel[0] * fx + this.vel[1] * fz, vl = this.vel[0] * sx + this.vel[1] * sz;
    const sp = Math.abs(vf), maxS = P.vmax * (this.dents > 8 ? 0.6 : 1);
    // the wheels can't turn as far at speed
    this.delta = smooth(this.delta, st * P.steer * (1 - 0.62 * clamp(sp / P.vmax, 0, 1)), h, 9);
    const d = this.delta, cd = Math.cos(d), sd = Math.sin(d);
    // engine, brakes, reverse
    let ax = 0; const shifting = this.shiftT > 0;
    if (thr > 0) { if (vf < -0.5) ax = P.brake * thr; else if (!shifting) ax = P.acc * thr * Math.max(0, 1 - Math.pow(Math.max(0, vf) / maxS, 2)) * (vf < 4 ? 1.25 : 1); }
    else if (thr < 0) { if (vf > 0.5) ax = -P.brake * -thr; else ax = -P.acc * 0.55 * -thr * Math.max(0, 1 - Math.pow(Math.max(0, -vf) / (maxS * 0.3), 2)); }
    if (brake) ax -= Math.sign(vf) * Math.min(P.brake, sp / h);
    if (hb) ax -= Math.sign(vf) * Math.min(4.5, sp / h);
    ax -= (0.0045 * vf * sp + 0.25 * Math.sign(vf) * Math.min(1, sp)) * (this.surface || 1);
    if (this.air) ax = 0;
    // weight moves forward when braking, back when accelerating
    const wt = clamp(-this.ax * P.hcg / (P.L * 9.81), -0.3, 0.3);
    const Nf = P.mass * 9.81 * (P.b / P.L + wt), Nr = P.mass * 9.81 * (P.a / P.L - wt);
    const mu = P.grip * (this.surfaceGrip || 1) * (this.air ? 0 : 1) * (this.g.features && !s.boat ? this.g.features.rainGrip || 1 : 1);          // wet roads in the rain
    if (hb && Math.abs(vf) > 7) this.driftT = 1.2; else if (this.driftT > 0) this.driftT -= h;
    let muR = mu * (hb ? 0.3 : 1);
    if (!hb && this.driftT > 0 && thr > 0.3 && Math.abs(vf) > 6) { muR = mu * 0.55; this.driftT = Math.max(this.driftT, 0.3); }          /* hold the slide on the throttle: a drift */
    if (!P.fwd && thr > 0.6 && vf > 1.5 && vf < maxS * 0.55) muR *= 1 - 0.3 * P.power * thr;          // power oversteer
    if (thr < -0.5 && vf > 6) muR *= 0.9;                                                               // braking into a corner lightens the rear
    // tyre slip angles -> lateral forces (linear, then capped by grip: that cap is what lets the car slide)
    const vlf = vl + P.a * this.w, vlong = vf * cd + vlf * sd, vlat = vlf * cd - vf * sd;
    const af = Math.atan2(vlat, Math.max(Math.abs(vlong), 0.8)), ar = Math.atan2(vl - P.b * this.w, Math.max(sp, 0.8));
    if (this.driftT > 0 && Math.abs(ar) > 0.95) muR = Math.max(muR, mu * 0.95);          /* past ~55 degrees the rear grips again: a drift, not a spin */
    const Ff = clamp(-mu * Nf / 0.1 * af * (this.driftT > 0 ? 1.15 : 1), -mu * Nf, mu * Nf), Fr = clamp(-mu * Nr / 0.1 * ar, -muR * Nr, muR * Nr);
    const along = ax - Ff * sd / P.mass, alat = (Ff * cd + Fr) / P.mass;
    this.w += (P.a * Ff * cd - P.b * Fr) / P.I * h; this.w *= 1 - 0.6 * h;
    // integrate in the world frame: the velocity only turns when the tyres push it round (that's what makes it slide)
    this.vel[0] += (fx * along + sx * alat) * h; this.vel[1] += (fz * along + sz * alat) * h;
    vf = this.vel[0] * fx + this.vel[1] * fz; vl = this.vel[0] * sx + this.vel[1] * sz;
    const k = clamp((sp - 1) / 3, 0, 1);
    if (thr === 0 && !hb && sp < 0.25 && Math.abs(vl) < 0.25) { vf = 0; vl = 0; this.w = 0; this.vel[0] = 0; this.vel[1] = 0; }
    if (k < 1 && !this.air) this.w = lerp(vf * Math.tan(d) / P.L, this.w, k);         // walking pace: plain rolling geometry, no tyre model
    this.ax = lerp(this.ax, along, Math.min(1, h * 12)); this.ay = lerp(this.ay, alat, Math.min(1, h * 12));
    this.slip = Math.max(Math.abs(ar) * (sp > 4 ? 1 : 0), (thr > 0.8 && vf < 6 && !P.fwd && !this.air) ? 0.5 * P.power : 0, (ax < -10 && sp > 6) ? 0.4 : 0);
    this.yaw += this.w * h;
    if (k < 1 && !this.air) { const nfx = Math.sin(this.yaw), nfz = Math.cos(this.yaw), nsx = Math.cos(this.yaw), nsz = -Math.sin(this.yaw), m = 1 - k, vl2 = vl * (1 - m * Math.min(1, 12 * h));
      this.vel[0] = lerp(this.vel[0], nfx * vf + nsx * vl2, m); this.vel[1] = lerp(this.vel[1], nfz * vf + nsz * vl2, m); }
    this.pos[0] += this.vel[0] * h; this.pos[2] += this.vel[1] * h;
    this.speed = this.speedOut = this.vel[0] * Math.sin(this.yaw) + this.vel[1] * Math.cos(this.yaw);
    // vertical: follow the ground, leave it over crests and ramp ends, land with a thump
    const W = this.g.W;
    if (s.boat) { const wl = W.waterLevelAt(this.pos[0], this.pos[2]), gy = terrainH(this.pos[0], this.pos[2]), land = gy > wl - 0.35;          // airboats skid up onto beaches and stall there
      this.pos[1] = land ? gy + 0.05 : wl - 0.1 + Math.sin(this.t * 2) * 0.05; this.surfaceGrip = land ? 0.5 : 1; if (land) { const k = Math.exp(-2.6 * h); this.vel[0] *= k; this.vel[1] *= k; } return; }
    if (this.fixedY) return;
    let gy = W.groundAt(this.pos[0], this.pos[2], this.pos[1] + 0.6, 0, this.tmp, this.col).y; if (this.g.features) gy = Math.max(gy, this.g.features.rampY(this.pos[0], this.pos[2], this.pos[1]));          // stunt ramps are smooth for wheels
    if (!this.air) { const pred = this.pos[1] + this.vy * h - 0.5 * GRAV * h * h;
      if (sp > 6 && (gy < pred - 0.14 || (this.vy > 1.2 && gy < pred - 0.04))) { this.air = true; this.airT = 0; }        // off a crest or a ramp's end
      else { const step = gy - this.pos[1];
        // a slope the wheels roll up gives vertical speed; a sudden step (curb, low wall, the edge of a lot) is soaked up by the
        // suspension instead - otherwise the car carries that step's speed into the next frame and launches itself
        if (step > Math.max(0.04, sp * h * 0.55)) { this.vy = Math.min(this.vy, 2); this.pitchV += Math.min(1.5, step * 6); this.lift = -Math.min(0.08, step * 0.3); }
        else this.vy = clamp(step / h, -8, Math.max(2, sp * 0.6));
        this.pos[1] = gy; } }
    if (this.air) { this.airT += h; this.vy -= GRAV * h; this.pos[1] += this.vy * h;
      if (this.pos[1] <= gy) { const imp = -this.vy; this.pos[1] = gy; this.air = false; this.vy = 0; this.pitchV += Math.min(3, imp * 0.25); this.lift = -Math.min(0.12, imp * 0.012);
        if (imp > 11 && this.t > (this.hitCd || 0)) { this.hitCd = this.t + 0.5; this.dent(imp > 16 ? 2 : 1); } if (this.player && imp > 5) { this.g.cam.shake = Math.min(0.4, imp * 0.025); this.g.audio.play('land', 0.6); } this.landed = imp; } }
    const wl = W.waterLevelAt(this.pos[0], this.pos[2]); if (wl > -1e8 && this.pos[1] < wl - 0.8) { this.dents = 99; }
  }
  // collisions: two spheres (front, back) against the world; impulses keep momentum, spin the car, push other cars
  collide(dt) {
    if (this.g.props) this.g.props.carSweep(this);                     // light street furniture goes flying instead of stopping the car
    const s = this.spec, f = this.fwd, r = s.wid + 0.1, P = this.P; this.contacts.length = 0; let worst = 0;
    // two big spheres down the middle plus four small ones at the corners, so noses and tails can't slide into walls or other cars
    const rx = f[2], rz = -f[0], probes = this._probes || (this._probes = [[-0.6, 0, r], [0.6, 0, r], [0.97, 0.88, 0.22], [0.97, -0.88, 0.22], [-0.97, 0.88, 0.22], [-0.97, -0.88, 0.22]]);
    for (const [kk, ss, pr] of probes) { const ox = f[0] * s.len * kk + rx * s.wid * ss, oz = f[2] * s.len * kk + rz * s.wid * ss;
      const c = [this.pos[0] + ox, this.pos[1] + 0.5, this.pos[2] + oz];          /* below a highway parapet's top, so a head-on hit pushes back instead of lifting the car over it */ const b0 = c[0], b2 = c[2]; const nc = this.contacts.length;
      this.g.W.resolveSphere(c, pr, this.tmp, this.contacts, this, this.air ? null : this.pos[1] + 0.3); const dx = c[0] - b0, dz = c[2] - b2; const L = Math.hypot(dx, dz); if (L < 1e-5) continue;
      const nx = dx / L, nz = dz / L; this.pos[0] += dx; this.pos[2] += dz;
      let other = null; for (let qi = nc; qi < this.contacts.length; qi++) { const o = this.contacts[qi].col && this.contacts[qi].col.vehicle; if (o && o !== this) { other = o; break; } }          /* no per-probe arrays */
      // velocity of this contact point (includes spin)
      const pvx = this.vel[0] + this.w * oz, pvz = this.vel[1] - this.w * ox;
      let rvx = pvx, rvz = pvz; if (other) { rvx -= other.vel[0]; rvz -= other.vel[1]; }
      const vn = rvx * nx + rvz * nz; if (vn >= 0) continue; worst = Math.max(worst, -vn);
      if (!other && -vn > 7 && this.g.destruct && !this.remote && (this.player || -vn > 10)) for (let qi = nc; qi < this.contacts.length; qi++) { const cc = this.contacts[qi].col; if (cc && cc.owner && this.g.destruct.vehicleHit(cc.owner, -vn, this, [b0, this.pos[1] + 1, b2])) break; }          /* buildings take the hit (destruct.js) */
      const e = 0.18, im1 = 1 / P.mass, im2 = other ? 1 / other.P.mass : 0;
      const rn = oz * nx - ox * nz, angTerm = rn * rn / P.I;          // torque arm of the contact about the car's centre
      const j = -(1 + e) * vn / (im1 + im2 + angTerm);
      this.vel[0] += j * nx * im1; this.vel[1] += j * nz * im1; this.w += j * rn / P.I * 0.6;
      // scrape: friction along the wall
      const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz; const jt = clamp(-vt / (im1 + im2), -0.35 * j, 0.35 * j); this.vel[0] += jt * tx * im1; this.vel[1] += jt * tz * im1;
      if (other) { other.vel[0] -= j * nx * im2; other.vel[1] -= j * nz * im2; other.w -= j * rn / other.P.I * 0.3; other.speed = other.speedOut = other.vel[0] * other.fwd[0] + other.vel[1] * other.fwd[2]; if (!other.player) other.pushT = Math.max(other.pushT || 0, 2.5);
        if (-vn > 7 && other.t > (other.hitCd || 0)) { other.hitCd = other.t + 0.6; other.dent(-vn > 15 ? 2 : 1); } if (other.traffic && other.driver !== undefined) other.scareT = 3; } }
    const fv = this.fwd; this.speed = this.speedOut = this.vel[0] * fv[0] + this.vel[1] * fv[2];
    if (worst > 0) { const carHit = this.contacts.some(c => c.col && c.col.vehicle && c.col.vehicle !== this);
      if (worst > (carHit ? 8 : 6) && this.t > (this.hitCd || 0)) { this.hitCd = this.t + 0.6; this.dent(worst > 16 ? 3 : worst > 11 ? 2 : 1); this.g.vehicles.sparks(this, worst); }
      if (this.player) { this.g.cam.shake = Math.max(this.g.cam.shake, Math.min(0.6, worst * 0.035)); if (worst > 3) this.g.audio.play(worst > 9 ? 'crash' : 'hit', Math.min(1, worst / 14)); } }
  }
  // automatic gearbox: the engine note climbs, drops on each shift
  gearbox(dt, thr) { const P = this.P, sp = Math.abs(this.speed), tops = [0, 0.24, 0.42, 0.6, 0.8, 1.02];
    if (this.shiftT > 0) this.shiftT -= dt;
    const top = tops[this.gear] * P.vmax; let r = sp / Math.max(1, top);
    if (r > 0.96 && this.gear < 5 && thr > 0) { this.gear++; this.shiftT = 0.16; if (this.player) this.g.audio.play('shift', 0.25); }
    else if (this.gear > 1 && sp < tops[this.gear - 1] * P.vmax * 0.62) this.gear--;
    r = sp / Math.max(1, tops[this.gear] * P.vmax); const target = this.air || (this.slip > 0.3 && thr > 0) ? Math.min(1.08, Math.max(r, 0.5) + 0.35 * thr) : 0.17 + r * 0.85 + (thr > 0 && sp < 1 ? 0.12 : 0);
    this.rpm = smooth(this.rpm, clamp(this.shiftT > 0 ? target * 0.72 : target, 0.15, 1.1), dt, this.shiftT > 0 ? 25 : 9); }
}

class Vehicles {
  constructor(game) { this.g = game; this.list = []; const W = game.W;
    for (const v of W.vehicles) { const kind = W.assets[v.aid].veh; const veh = new Vehicle(game, v.aid, kind, [v.x, v.y, v.z], v.yaw, v.tint); if (v.meta && v.meta.van) { veh.ac = true; veh.parkedAC = true; } if (v.meta && v.meta.hwy) { veh.highway = true; veh.parked = false; veh.locked = false; veh.traffic = true; veh.hwyDir = v.yaw; veh.fixedY = true; } this.list.push(veh); }
    this.trafficT = 0; this.maxTraffic = 34; this.buildGraph(); this.buildSignals(); this.skids = []; this.skidHead = 0; this.makeMeshes(); }
  // ---------------------------------------------------------------- traffic signals: every junction of the core grid cycles N-S / E-W
  buildSignals() { const W = this.g.W; this.lights = W.statics.filter(s => s.asset === 'traffic_light'); this.sigJ = new Set();
    for (const L of this.lights) { const j = this.nearestJunction(L.x, L.z); if (j >= 0 && Math.hypot(this.J[j][0] - L.x, this.J[j][1] - L.z) < 14) { this.sigJ.add(j); L.j = j; } } }
  // 0 green, 1 amber, 2 red for a car travelling north-south (ns) or east-west through junction j
  signal(j, ns) { if (!this.sigJ.has(j)) return 0; const J = this.J[j], off = ((J[0] * 0.37 + J[1] * 0.11) % 24 + 24) % 24, t = (this.g.time + off) % 24;
    const nsState = t < 10 ? 0 : t < 12.5 ? 1 : 2, ewState = t < 12.5 ? 2 : t < 22 ? 0 : 1; return ns ? nsState : ewState; }
  makeMeshes() { const R = this.g.R, mk = (id, col, em) => { const b = new MeshBuilder(); b.group(id, em ? { em, rough: 0.3 } : { rough: 0.5 }); const c = []; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; c.push(b.vert([Math.cos(a) * 0.105, Math.sin(a) * 0.105, 0], [0, 0, 1], col, [0, 0])); } const m0 = b.vert([0, 0, 0], [0, 0, 1], col, [0, 0]); for (let i = 0; i < 8; i++) b.tri(m0, c[i], c[(i + 1) % 8]); return b.build(R, id, { icap: 64, noShadow: true }); };
    this.lamp = [mk('_sig_g', [0.2, 1, 0.45], [0.23, 1, 0.48, 2.6]), mk('_sig_a', [1, 0.75, 0.15], [1, 0.76, 0.16, 2.6]), mk('_sig_r', [1, 0.25, 0.18], [1, 0.23, 0.16, 2.6])]; this.lampOff = mk('_sig_off', [0.12, 0.12, 0.12], null);
    const b = new MeshBuilder(); b.group('_skid', { rough: 0.95 }); const q = [b.vert([-0.5, 0, 0], [0, 1, 0], [0.11, 0.11, 0.12], [0, 0]), b.vert([0.5, 0, 0], [0, 1, 0], [0.11, 0.11, 0.12], [1, 0]), b.vert([0.5, 0, 1], [0, 1, 0], [0.11, 0.11, 0.12], [1, 1]), b.vert([-0.5, 0, 1], [0, 1, 0], [0.11, 0.11, 0.12], [0, 1])]; b.quad(q[0], q[3], q[2], q[1]); this.skidMesh = b.build(R, '_skid', { icap: 512, noShadow: true }); }
  // tyre marks from the rear wheels while sliding / locking up / spinning; smoke off the tyres when it's bad
  tyres(v, dt) { if (v.air || v.spec.boat || !v.spec.wheels.length) { v.skidLast = null; return; }
    const marking = v.slip > 0.16 && Math.abs(v.speed) > 2.5;
    if (!marking) { v.skidLast = null; if (v.player) this.g.audio.skid(0); return; }
    if (v.player) this.g.audio.skid(clamp((v.slip - 0.1) * 2.2, 0, 1));
    const f = v.fwd, right = [f[2], 0, -f[0]], back = -v.P.b * 0.95, pts = [-1, 1].map(sd => [v.pos[0] + f[0] * back + right[0] * sd * v.spec.wid * 0.8, v.pos[1] + 0.03, v.pos[2] + f[2] * back + right[2] * sd * v.spec.wid * 0.8]);
    if (v.skidLast) { const d = Math.hypot(pts[0][0] - v.skidLast[0][0], pts[0][2] - v.skidLast[0][2]); if (d > 0.45) { for (let i = 0; i < 2; i++) this.addSkid(v.skidLast[i], pts[i]); v.skidLast = pts; } } else v.skidLast = pts;
    v.smokeT = (v.smokeT || 0) - dt; if (v.slip > 0.3 && v.smokeT <= 0) { v.smokeT = 0.07; const p = pts[Math.random() < 0.5 ? 0 : 1]; this.g.combat.fx.push({ pos: [p[0], p[1] + 0.2, p[2]], t: 1.1, kind: 'smoke', life: 1.1, s: 0.5 + v.slip }); } }
  addSkid(a, b) { const len = Math.hypot(b[0] - a[0], b[2] - a[2]); if (len < 0.05 || len > 3) return; const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
    const M = M4.trs(a, yaw, 1); M[8] *= len; M[9] *= len; M[10] *= len; M[0] *= 0.24; M[1] *= 0.24; M[2] *= 0.24;
    const rec = { M, t: this.g.time, x: a[0], z: a[2] }; if (this.skids.length < 500) this.skids.push(rec); else { this.skids[this.skidHead] = rec; this.skidHead = (this.skidHead + 1) % 500; } }
  sparks(v, imp) { const f = v.fwd; for (let i = 0; i < Math.min(6, imp / 3); i++) this.g.combat.fx.push({ pos: [v.pos[0] + f[0] * v.spec.len * (Math.random() < 0.5 ? 0.9 : -0.9) + (Math.random() - 0.5), v.pos[1] + 0.6, v.pos[2] + f[2] * v.spec.len * 0.9 + (Math.random() - 0.5)], t: 0.35, kind: 'hit' }); }
  buildGraph() { const W = this.g.W; const J = W.junctions; this.J = J; this.adj = J.map(() => []); const key = (x, z) => x + ',' + z; const idx = new Map(J.map((j, i) => [key(j[0], j[1]), i]));
    for (const s of W.roadSegs) { const ns = Math.abs(s[2] - s[0]) < 0.1; // segment endpoints are junction-adjacent (offset by road/2) -> snap
      const a = ns ? [s[0], s[1] - W.world.road / 2] : [s[0] - W.world.road / 2, s[1]], b = ns ? [s[2], s[3] + W.world.road / 2] : [s[2] + W.world.road / 2, s[3]];
      const ia = idx.get(key(a[0], a[1])), ib = idx.get(key(b[0], b[1])); if (ia != null && ib != null) { this.adj[ia].push(ib); this.adj[ib].push(ia); } } }
  nearestJunction(x, z) { let b = -1, bd = 1e9; this.J.forEach((j, i) => { const d = Math.hypot(j[0] - x, j[1] - z); if (d < bd) { bd = d; b = i; } }); return b; }
  path(from, to) { if (from === to) return [to]; const prev = new Map([[from, -1]]); const q = [from]; while (q.length) { const c = q.shift(); if (c === to) break; for (const n of this.adj[c]) if (!prev.has(n)) { prev.set(n, c); q.push(n); } }
    if (!prev.has(to)) return null; const out = []; let c = to; while (c !== -1) { out.push(c); c = prev.get(c); } return out.reverse(); }
  spawnTraffic(near) { const W = this.g.W; if (!this.J.length) return; const j = this.J[Math.floor(Math.random() * this.J.length)]; const d = Math.hypot(j[0] - near[0], j[1] - near[2]); if (d < 60 || d > 160) return;
    const kinds = ['sedan', 'sedan', 'taxi', 'suv', 'hatch', 'hatch', 'pickup', 'sedan', 'suv', 'taxi', 'sports', 'muscle', 'limo', 'bus', 'bus', 'bus', 'icecream', 'motorbike', 'tuktuk', 'sedan', 'hatch']; const kind = kinds[Math.floor(Math.random() * kinds.length)]; const sp = VEH[kind];
    if (sp.paint && !['hatch', 'pickup', 'sports', 'muscle'].includes(kind)) { const v = new Vehicle(this.g, sp.aid, kind, [j[0], terrainH(j[0], j[1]), j[1]], 0, null); return this.joinTraffic(v, j); }
    const v = new Vehicle(this.g, sp.aid || 'car_' + kind, kind, [j[0], terrainH(j[0], j[1]), j[1]], 0, kind === 'taxi' ? null : [...hexrgb(['#c8302a', '#2a5ac8', '#e8e8e4', '#1e2024', '#f0c020', '#3a7a4a', '#b05ad0'][Math.floor(Math.random() * 7)]), 0]);
    this.joinTraffic(v, j); }
  joinTraffic(v, j) {
    v.parked = false; v.locked = false; v.traffic = true; v.node = this.nearestJunction(j[0], j[1]); v.next = this.adj[v.node][Math.floor(Math.random() * this.adj[v.node].length)]; if (v.next == null) { v.col.active = false; this.g.W.hashRemove(v.col); const ci = this.g.W.colliders.lastIndexOf(v.col); if (ci >= 0) this.g.W.colliders.splice(ci, 1); return; } v.speedWant = 9 + Math.random() * 5;
    const [tx, tz] = this.laneTarget(v, v.node, v.next); v.yaw = Math.atan2(tx - v.pos[0], tz - v.pos[2]); const d0 = V3.norm([tx - v.pos[0], 0, tz - v.pos[2]]); v.pos[0] += d0[0] * 6; v.pos[2] += d0[2] * 6; v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); this.list.push(v); }
  dispatchVan(lvl) { const g = this.g, p = g.player; if (g.wild && g.wild.inWild(p.pos)) return g.wild.dispatch(lvl); const pj = this.nearestJunction(p.pos[0], p.pos[2]); if (pj < 0) return; let best = null;
    for (let k = 0; k < 30; k++) { const j = Math.floor(Math.random() * this.J.length); const d = Math.hypot(this.J[j][0] - p.pos[0], this.J[j][1] - p.pos[2]); if (d > 70 && d < 160 && this.adj[j].length) { best = j; break; } } if (best == null) return g.wild ? g.wild.dispatch(lvl) : undefined;
    const jp = this.J[best]; const route = this.path(best, pj) || [best]; const nxt = this.J[route[1] || best]; const yaw0 = Math.atan2(nxt[0] - jp[0], nxt[1] - jp[1]);
    const v = new Vehicle(g, 'van', 'van', [jp[0], terrainH(jp[0], jp[1]), jp[1]], yaw0, null); v.ac = true; v.parked = false; v.locked = false; v.node = best; v.chase = true; v.siren = true; v.crew = lvl >= 4 ? 3 : 2; v.speedWant = 16 + lvl * 2.5; v.route = route; v.ri = 1; v.targetJ = pj; this.list.push(v);
    g.ui.toast('Animal Control dispatched a van!', 2); g.audio.play('alert'); return v; }
  update(dt, input) {
    const g = this.g, p = g.player, S = g.systems, pp = p.pos;
    this.trafficT -= dt; if (this.trafficT <= 0) { this.trafficT = 0.6; const n = this.list.filter(v => v.traffic && !v.highway).length; if (n < this.maxTraffic) this.spawnTraffic(pp); }
    for (const v of this.list) {
      if (!v.alive) continue; const d = Math.hypot(v.pos[0] - pp[0], v.pos[2] - pp[2]);
      if (v.player) this.drive(v, dt, input);
      else if (v.highway) this.highwayAI(v, dt);
      else if (v.remote) { }                                                   // another player's car: online.js moves it
      else if (v.ac && !v.parkedAC) this.vanAI(v, dt);
      else if (v.traffic) this.trafficAI(v, dt, d);
      else if (v.pushT > 0) { v.pushT -= dt; v.physics(dt, 0, 0, false, v.speed !== 0 && Math.abs(v.speed) < 3); }
      // run over the monkey
      if (!v.player && (!v.remote || (g.online && g.online.carCanHit(v))) && Math.abs(v.speed) > 3 && d < v.spec.len + 0.6 && Math.abs(v.pos[1] - pp[1]) < 1.5 && p.state !== 'climb' && !p.vehicle) { const f = v.fwd; const rel = [pp[0] - v.pos[0], 0, pp[2] - v.pos[2]]; const along = rel[0] * f[0] + rel[2] * f[2]; const side = Math.abs(rel[0] * f[2] - rel[2] * f[0]);
        if (side < v.spec.wid + 0.4 && Math.abs(along) < v.spec.len + 0.3 && p.hitCd <= 0) { p.hitCd = 1.5; p.vel = [f[0] * v.speed * 0.8 + (Math.random() - 0.5) * 3, 7, f[2] * v.speed * 0.8]; p.onGround = false; p.state = 'air'; p.stunT = 1.2; if (!v.remote) p.capture = Math.min(100, p.capture + 10); g.audio.play('crash'); g.cam.shake = 0.5; g.ui.toast(v.ac ? 'Rammed by Animal Control!' : v.remote ? 'Run over by ' + g.online.carOwnerName(v) + '!' : 'Hit by a ' + v.name + '!'); if (!v.ac) p.addFlow(8, 'HIT AND RUN'); S.stats['times run over']++; } }
      if (v.traffic && !v.highway && d > 200) { v.alive = false; }
      if (v.ac && S.captureLevel <= 0 && d > 60 && (!v.parkedAC || v.roadblock)) v.alive = false;
      if (v.ac && !v.player && !(v.parkedAC && !v.roadblock) && (v.unloaded || v.wrecked || v.roadblock) && d > 260) v.alive = false;          // spent vans far behind you are towed away, so long chases don't pile them up
      if (v.alive && v.siren) g.audio.siren(v, true, v.pos, pp); else g.audio.siren(v, false);
    }
    for (const v of this.list) if (!v.alive) { v.col.active = false; g.W.hashRemove(v.col); g.audio.siren(v, false); const ci = g.W.colliders.lastIndexOf(v.col); if (ci >= 0) g.W.colliders.splice(ci, 1); }
    this.list = this.list.filter(v => v.alive);
    if (p.hitCd > 0) p.hitCd -= dt; else p.hitCd = 0;
    // enter / exit
    if (input.vehicle) { if (p.vehicle) this.exit(); else this.tryEnter(); }
    if (!p.vehicle) { g.audio.engineSound(false, 0); g.audio.skid(0); }
    for (const v of this.list) if (!v.player && v.alive && (v.traffic || v.ac || v.pushT > 0) && v.slip > 0.16 && Math.hypot(v.pos[0] - pp[0], v.pos[2] - pp[2]) < 80) this.tyres(v, dt);
    for (const v of this.list) if (v.alive && !v.wrecked && v.dents > 7 && Math.hypot(v.pos[0] - pp[0], v.pos[2] - pp[2]) < 90) { v.smoke2 = (v.smoke2 || 0) - dt; if (v.smoke2 <= 0) { const f = v.fwd, hot = v.dents > 11; v.smoke2 = hot ? 0.08 : 0.25; this.g.combat.fx.push({ pos: [v.pos[0] + f[0] * v.spec.len * 0.75, v.pos[1] + v.spec.seatY + 0.2, v.pos[2] + f[2] * v.spec.len * 0.75], t: hot ? 0.8 : 1.6, kind: hot ? 'fire' : 'smoke', life: hot ? 0.8 : 1.6, s: hot ? 0.6 : 0.8, dark: hot }); } }
  }
  // ---------------------------------------------------------------- AI
  laneTarget(v, from, to) { const a = this.J[from], b = this.J[to]; const d = V3.norm([b[0] - a[0], 0, b[1] - a[1]]); const right = [-d[2], 0, d[0]]; const lane = 1.95; return [b[0] + right[0] * lane, b[1] + right[2] * lane, d]; }
  // ---------------------------------------------------------------- smarter traffic
  // Drivers follow their lane (aiming a little way up it, not at the far corner), keep a two-second gap, slow for
  // corners, wait their turn at junctions without lights, go round parked or broken-down cars when the other lane is
  // clear, and back up and try again when they're boxed in.
  laneFrame(v, from, to) { const a = this.J[from], b = this.J[to], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, d = [dx / L, dz / L], r = [-d[1], d[0]]; return { a, b, L, d, r }; }
  inMyLane(v, o, F, off) { const rx = o.pos[0] - v.pos[0], rz = o.pos[2] - v.pos[2], along = rx * F.d[0] + rz * F.d[1]; const lat = (o.pos[0] - F.a[0]) * F.r[0] + (o.pos[2] - F.a[1]) * F.r[1] - off; return { along, lat }; }
  trafficAI(v, dt, dist) {
    if (v.next == null) { v.alive = false; return; }
    if (v.pushT > 0 || v.wrecked) { v.pushT -= dt; v.physics(dt, 0, 0, true); return; }        // shunted / wrecked: no driving until it settles
    const g = this.g, p = g.player; v.uid = v.uid || (this._uid = (this._uid || 0) + 1);
    if (v.revT > 0) { v.revT -= dt; v.physics(dt, -0.55, v.revSteer || 0, false); return; }        // backing out of a tight spot
    const F = this.laneFrame(v, v.node, v.next), lane = 1.95, sp = v.speed, f = v.fwd;
    const s0 = (v.pos[0] - F.a[0]) * F.d[0] + (v.pos[2] - F.a[1]) * F.d[1], toEnd = F.L - s0;
    // overtaking: drive in the other lane until the obstacle is behind us
    let off = lane; if (v.pass) { const q = v.pass.o, rel = this.inMyLane(v, q, F, lane); if (!q.alive || rel.along < -7 || v.pass.t > 9 || toEnd < 12) v.pass = null; else { v.pass.t += dt; off = -lane; } }
    // where to steer: a point up the lane, or the corner itself once we're close to it
    const look = 6 + Math.abs(sp) * 0.6; let tx, tz; if (s0 + look < F.L - 2) { const s = Math.max(0, s0) + look; tx = F.a[0] + F.d[0] * s + F.r[0] * off; tz = F.a[1] + F.d[1] * s + F.r[1] * off; } else { tx = F.b[0] + F.r[0] * lane; tz = F.b[1] + F.r[1] * lane; }
    const [jx, jz] = [F.b[0] + F.r[0] * lane, F.b[1] + F.r[1] * lane], L = Math.hypot(jx - v.pos[0], jz - v.pos[2]);
    let want = v.speedWant;
    // what's ahead in this lane: follow a moving car; plan to pass a stopped one
    let lead = null, ld = 1e9; const range = 8 + Math.abs(sp) * 1.8;
    for (const o of this.list) { if (o === v || !o.alive || o.highway || (o.spec && (o.spec.fly || o.spec.boat || o.spec.sub))) continue; const ox = o.pos[0] - v.pos[0], oz = o.pos[2] - v.pos[2]; if (Math.abs(ox) > range + 6 || Math.abs(oz) > range + 6) continue;
      const rel = this.inMyLane(v, o, F, off); if (rel.along < 1 || rel.along > range || Math.abs(rel.lat) > (v.spec.wid + (o.spec ? o.spec.wid : 0.9)) * 0.9) continue;          /* overlapping my lane, not just parked at the kerb beside it */ const gap = rel.along - v.spec.len - o.spec.len; if (gap < ld) { ld = gap; lead = o; } }
    v._lead = lead; v._ld = ld; if (lead) { const oSp = Math.abs(lead.speed) < 0.5 ? 0 : lead.speed * ((lead.fwd[0] * f[0] + lead.fwd[2] * f[2]) > 0 ? 1 : -1); want = Math.min(want, Math.max(0, Math.min(oSp + ld * 0.5, ld * 0.9)));
      const stopped = Math.abs(lead.speed) < 0.5, why = lead.parked || lead.wrecked || lead.player || !lead.traffic || (lead.idleT || 0) > 3.5, lj = this.J[v.next], leadToJ = Math.hypot(lead.pos[0] - lj[0], lead.pos[2] - lj[1]);
      if (stopped && why && !lead.atLight && !v.pass && ld < 12 && ((leadToJ > 16 && s0 > 6) || (v.waitT || 0) > 4 || (stopped && (lead.parked || lead.wrecked) && ld < 3))) { v.waitT = (v.waitT || 0) + dt;
        if (v.waitT > 1.2 && this.laneClear(v, F, 38)) { v.pass = { o: lead, t: 0 }; v.waitT = 0; v.honkT = 0.5; } else if (v.waitT > 1.2) { v.honkT -= dt; if (v.honkT <= 0) { v.honkT = 2.5 + Math.random() * 2; if (dist < 70) g.audio.play('honk', 0.3); } } } }
    else v.waitT = 0;
    if (L < 14) want = Math.min(want, 7);                                                   // slow for the corner
    // traffic lights: stop at the line on red (and on amber if there's room to)
    const ns = Math.abs(F.d[1]) > Math.abs(F.d[0]), sig = this.signal(v.next, ns), jn = this.J[v.next], toJ = Math.hypot(jn[0] - v.pos[0], jn[1] - v.pos[2]);
    if (sig && toJ > 9.5 && toJ < 40 && !(sig === 1 && toJ < 9.5 + sp * 0.6)) { want = Math.min(want, Math.max(0, (toJ - 10.5) * 0.9)); v.atLight = toJ < 13; } else v.atLight = false;
    // no lights here: take turns. Whoever's in the junction or reaches it first goes; ties go by number; nobody waits forever
    if (!sig && toJ < 18 && toJ > 6 && !v.pass) { let yieldTo = null; const myT = toJ / Math.max(1.5, sp);
      for (const o of this.list) { if (o === v || !o.alive || !(o.traffic || o.player || o.ac) || o.highway || Math.abs(o.speed) < 0.6) continue; const dx = o.pos[0] - jn[0], dz = o.pos[2] - jn[1], od = Math.hypot(dx, dz); if (od > 22) continue;
        const crossing = Math.abs(o.fwd[0] * f[0] + o.fwd[2] * f[2]) < 0.6; if (!crossing) continue; const coming = (-dx * o.fwd[0] - dz * o.fwd[2]) > -3; if (!coming) continue;
        const oT = od / Math.max(1.5, Math.abs(o.speed)); if (od < 7 || oT < myT - 0.3 || (Math.abs(oT - myT) < 0.3 && (o.uid || 0) < v.uid) || o.player) { yieldTo = o; break; } }
      if (yieldTo) { v.yieldT = (v.yieldT || 0) + dt; if (v.yieldT < 4) want = Math.min(want, Math.max(0, (toJ - 9) * 0.8)); } else v.yieldT = 0; } else v.yieldT = 0;
    // people in the road: stop and lean on the horn
    let blocked = false; const inPath = (q) => { const rx = q[0] - v.pos[0], rz = q[2] - v.pos[2], al = rx * f[0] + rz * f[2]; return al > 1.5 && al < 5 + Math.abs(sp) * 0.9 && Math.abs(rx * f[2] - rz * f[0]) < v.spec.wid + 0.9; };
    if (!p.vehicle && inPath(p.pos)) blocked = true; else for (const n of g.npcs.peds) if (!n.down && inPath(n.pos)) { blocked = true; n.carNear = v; break; }
    if (blocked) { want = 0; v.honkT -= dt; if (v.honkT <= 0 && Math.abs(sp) < 3) { v.honkT = 1.6 + Math.random() * 2; g.audio.play('honk', 0.4); } }
    if (v.scareT > 0) { v.scareT -= dt; want = 0; }
    if (v.driver && v.driver.scared > 0) { want = Math.max(want, 14); }
    const steer = this.steerTo(v, tx, tz), brakeHard = sp > want + 4;
    v.physics(dt, sp < want - 0.3 ? clamp((want - sp) * 0.35, 0.25, 1) : sp > want + 0.8 ? -clamp((sp - want) * 0.25, 0.15, 1) : 0, steer, brakeHard && want === 0 && sp < 2);
    if (L < 3.5 || (toEnd < 1.5 && L < 6)) { const prev = v.node; v.node = v.next; const opts = this.adj[v.node].filter(n => n !== prev); v.next = opts.length ? opts[Math.floor(Math.random() * opts.length)] : prev; v.pass = null; }
    // boxed in: something solid in the way and no reason to be standing still -> reverse a little, then try again;
    // if that keeps failing somewhere you can't see, the car quietly moves on to its lane
    v.idleT = Math.abs(sp) < 0.4 ? (v.idleT || 0) + dt : 0;
    const hemmed = lead && Math.abs(lead.speed) < 0.5 && (lead.parked || lead.wrecked || !lead.traffic) && (v.waitT || 0) > 6;          // parked in, and no way round yet
    if (Math.abs(sp) < 0.5 && (want > 1 || hemmed)) { v.stuck += dt; if (v.stuck > 2.2) { v.stuck = 0; v.tries = (v.tries || 0) + 1; const hit = v.contacts && v.contacts.length;
        if (hit || v.tries < 3) { v.revT = 1.1; v.revSteer = -clamp(wrapAngle(Math.atan2(tx - v.pos[0], tz - v.pos[2]) - v.yaw) * 2, -1, 1); }
        if (v.tries >= 3 && (dist > 60 || !(g.planes && sphereVisible(g.planes, v.pos[0], v.pos[1] + 1, v.pos[2], 3)))) { const s = Math.min(F.L - 4, Math.max(6, s0 + 10)); v.pos[0] = F.a[0] + F.d[0] * s + F.r[0] * lane; v.pos[2] = F.a[1] + F.d[1] * s + F.r[1] * lane; v.yaw = Math.atan2(F.d[0], F.d[1]); v.vel = [0, 0]; v.w = 0; v.tries = 0; v.pass = null; } } }
    else { v.stuck = 0; if (Math.abs(sp) > 3) v.tries = 0; }
  }
  // is the other lane free for a pass? (nothing coming within reach, nothing parked in it either)
  laneClear(v, F, reach) { for (const o of this.list) { if (o === v || !o.alive || o.highway) continue; const rel = this.inMyLane(v, o, F, -1.95); if (rel.along < -4 || rel.along > reach || Math.abs(rel.lat) > (v.spec.wid + (o.spec ? o.spec.wid : 0.9)) * 0.9) continue; return false; } const g = this.g, p = g.player;
    if (!p.vehicle) { const rel = this.inMyLane(v, { pos: p.pos }, F, -1.95); if (rel.along > -2 && rel.along < 20 && Math.abs(rel.lat) < 2) return false; } return true; }
  highwayAI(v, dt) { const y = this.g.W.world.hwy_y; const f = v.fwd; let want = 26;
    for (const o of this.list) { if (o === v || !o.alive) continue; const rx = o.pos[0] - v.pos[0], rz = o.pos[2] - v.pos[2]; if (Math.abs(rx) > 60 || Math.abs(rz) > 60 || Math.abs(o.pos[1] - y) > 3) continue; const al = rx * f[0] + rz * f[2], lat = Math.abs(rx * f[2] - rz * f[0]);
      if (al > 1 && al < 55 && lat < 2.2) { const gap = al - v.spec.len - (o.spec ? o.spec.len : 2), os = Math.abs(o.speed) < 0.5 ? 0 : o.speed * Math.sign(o.fwd[0] * f[0] + o.fwd[2] * f[2]); want = Math.min(want, Math.max(0, Math.min(os + gap * 0.5, gap * 0.9 - 2))); } }          // keep a gap; stop for a stopped car
    if (want < 1 && Math.abs(v.speed) < 1) { v.honkT = (v.honkT || 0) - dt; if (v.honkT <= 0) { v.honkT = 3 + Math.random() * 3; if (Math.hypot(v.pos[0] - this.g.player.pos[0], v.pos[2] - this.g.player.pos[2]) < 60) this.g.audio.play('honk', 0.35); } }
    v.physics(dt, v.speed < want - 0.5 ? 1 : v.speed > want + 1 ? -1 : 0, 0, want < 0.5 && Math.abs(v.speed) < 2); v.pos[1] = y;
    const Wd = this.g.W.world, E = (Wd.hwy_ext || 505) - 5, ZE = Wd.hwy_ew_z ?? 180, XN = Wd.hwy_ns_x ?? 232;
    // the causeways end on Lighthouse Key, Skull Key and in the wilds: out of sight, cars wrap round; in sight, they turn round at the end
    const P = this.g.player.pos, clearAt = (x, z) => !this.list.some(o => o !== v && o.alive && Math.hypot(o.pos[0] - x, o.pos[2] - z) < 14) && Math.hypot(P[0] - x, P[2] - z) > 160, far = Math.hypot(v.pos[0] - P[0], v.pos[2] - P[2]) > 170, uturn = () => { v.yaw += Math.PI; v.vel[0] *= -0.3; v.vel[1] *= -0.3; };
    if (Math.abs(f[0]) > 0.5) { if (v.pos[0] > 1180 && far && clearAt(-1170, v.pos[2])) v.pos[0] = -1170; else if (v.pos[0] < -1180 && far && clearAt(1170, v.pos[2])) v.pos[0] = 1170; else if (Math.abs(v.pos[0]) > 1285 && v.pos[0] * f[0] > 0) uturn(); v.pos[2] = ZE + (Math.sin(v.yaw) > 0 ? -3.5 : 3.5); }
    else { if (v.pos[2] > ZE - 10 && clearAt(v.pos[0], -1170)) v.pos[2] = -1170; if (v.pos[2] < -1180 && far && clearAt(v.pos[0], ZE - 10)) v.pos[2] = ZE - 10; else if (v.pos[2] < -1285 && f[2] < 0) uturn(); v.pos[0] = XN + (Math.cos(v.yaw) > 0 ? -3.5 : 3.5); } v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); }
  vanAI(v, dt) {
    const g = this.g, p = g.player; const dist = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]);
    if (v.wrecked) { v.physics(dt, 0, 0, true); v.siren = false; if (!v.unloaded) this.unload(v); return; }
    if (dist < 26 && !v.unloaded && (p.pos[1] - v.pos[1]) < 6) { v.physics(dt, 0, 0, true); if (Math.abs(v.speed) < 1) { this.unload(v); } return; }
    if (v.unloaded) { // wait, then leave if far; ram if close
      if (dist < 14 && Math.abs(p.pos[1] - v.pos[1]) < 2 && !p.vehicle) { const steer = this.steerTo(v, p.pos[0], p.pos[2]); v.physics(dt, 1, steer, false); return; }
      v.physics(dt, 0, 0, true); if (g.systems.captureLevel >= 2 && dist > 40) { v.unloaded = false; v.node = this.nearestJunction(v.pos[0], v.pos[2]); } return; }
    // navigate the road graph toward the player's nearest junction
    const pj = this.nearestJunction(p.pos[0], p.pos[2]);
    if (v.targetJ !== pj || !v.route) { v.targetJ = pj; const from = v.node != null ? v.node : this.nearestJunction(v.pos[0], v.pos[2]); v.route = this.path(from, pj) || [pj]; v.ri = 0; }
    const tj = v.route[Math.min(v.ri, v.route.length - 1)]; const prevJ = v.route[Math.max(0, Math.min(v.ri, v.route.length - 1) - 1)]; const [lx, lz] = tj !== prevJ ? this.laneTarget(v, prevJ, tj) : [this.J[tj][0], this.J[tj][1]]; const L = Math.hypot(lx - v.pos[0], lz - v.pos[2]);
    const last = v.ri >= v.route.length - 1;
    if (L < 5) { v.node = tj; if (!last) v.ri++; else { v.route = null; } } const tgt = (last && dist < 70) ? [p.pos[0], p.pos[2]] : [lx, lz];
    const steer = this.steerTo(v, tgt[0], tgt[1]); let want = (L < 14 && !last) ? 8 : v.speedWant; const ahead = this.carAhead(v, 9); if (ahead && !ahead.player) { want = Math.min(want, Math.max(2, ahead.speed)); if (ahead.traffic) ahead.scareT = 2; } v.physics(dt, v.speed < want ? 1 : v.speed > want + 2 ? -0.3 : 0, steer, Math.abs(steer) > 0.9 && v.speed > 8);
    if (Math.abs(v.speed) < 0.5) { v.stuck += dt; if (v.stuck > 3) { v.stuck = 0; v.speed = -6; v.unstickT = 1; } } else v.stuck = 0;
    if (v.unstickT > 0) { v.unstickT -= dt; v.physics(dt, -1, -steer, false); }
  }
  unload(v) { v.unloaded = true; const g = this.g; const f = v.fwd; const right = [-f[2], 0, f[0]]; for (let i = 0; i < v.crew; i++) { const pos = [v.pos[0] + right[0] * (i % 2 ? 2 : -2) + f[0] * (-1 + i), v.pos[1], v.pos[2] + right[2] * (i % 2 ? 2 : -2) + f[2] * (-1 + i)]; g.npcs.spawnOfficer(pos, g.systems.captureLevel >= 4 && i === 0 ? 'containment' : 'wrangler'); }
    const lvl = g.systems.captureLevel; const lines = lvl >= 4 ? ['Containment Unit on scene. Nets hot.', 'Lock it down. Nobody climbs out of this one.', 'Chief Fetch wants the primate in a cage by sundown.'] : lvl >= 2 ? ['Code Banana! I repeat, Code Banana!', 'Easy now, little fella. Nobody wants to get tranqed today.', 'Second unit on scene. Poles out.'] : ['Dispatch, we have eyes on the primate. Deploying poles.', 'Probably just a raccoon. ...That is not a raccoon.', 'Hey! Monkey! Stay right there!'];
    g.ui.say('Animal Control', lines[Math.floor(Math.random() * lines.length)], 3); }
  carAhead(v, range) { const f = v.fwd; for (const o of this.list) { if (o === v || !o.alive) continue; const rel = [o.pos[0] - v.pos[0], 0, o.pos[2] - v.pos[2]]; const along = rel[0] * f[0] + rel[2] * f[2]; if (along < 1 || along > range) continue; const side = Math.abs(rel[0] * f[2] - rel[2] * f[0]); if (side < 2.2) return o; } return null; }
  steerTo(v, tx, tz) { const a = Math.atan2(tx - v.pos[0], tz - v.pos[2]); return clamp(wrapAngle(a - v.yaw) * 2.2 - v.w * 0.25, -1, 1) * (v.speed < 0 ? -1 : 1); }
  // ---------------------------------------------------------------- player driving
  drive(v, dt, input) { const g = this.g; const th = input.z, st = -input.x; v.physics(dt, th, st * (v.spec.lean ? 1.1 : 1), false, input.brake);
    this.tyres(v, dt); g.audio.engineSound(true, v.rpm, Math.max(0, th), v.P.mass); if (v.landed > 0 && v.airT > 0.6) { g.systems.stuntLanding && g.systems.stuntLanding(v); } v.landed = 0;
    if (input.horn && v.horn <= 0) { if (v.spec.jingle && g.audio.tone) { v.horn = 2.2; [659, 587, 523, 587, 659, 659, 659].forEach((f, i) => setTimeout(() => g.audio.tone(f, 0.22, 'triangle', 0.12), i * 260)); } else { v.horn = 0.5; g.audio.play('honk'); } g.npcs.alarm(v.pos, 10); } v.horn -= dt;
    // run over pedestrians / officers
    const f = v.fwd; for (const n of g.npcs.targetsNear(v.pos, v.spec.len + 1.5)) { const rel = [n.pos[0] - v.pos[0], 0, n.pos[2] - v.pos[2]]; const along = rel[0] * f[0] + rel[2] * f[2]; const side = Math.abs(rel[0] * f[2] - rel[2] * f[0]); if (side < v.spec.wid + 0.5 && Math.abs(along) < v.spec.len + 0.5 && Math.abs(v.speed) > 3) { if (n.flying) continue; g.combat.hitNPC(n, 4, v.pos); g.audio.play('hit'); if (n.kind === 'ped') { const sd = Math.sign(rel[0] * f[2] - rel[2] * f[0]) || 1; g.npcs.launch(n, [v.vel[0] * 0.75 + f[2] * sd * 2, v.vel[1] * 0.75 - f[0] * sd * 2], 2.5 + Math.abs(v.speed) * 0.22); v.vel[0] *= 0.94; v.vel[1] *= 0.94; } else n.pos[1] += 0.5; if (n.kind === 'ac') g.player.addFlow(10, 'WRANGLER BOWLING'); } }
    if (g.systems.seenByAC && Math.abs(v.speed) > 15) g.systems.raiseCapture(0.1 * dt, 'driving'); }
  tryEnter() { const g = this.g, p = g.player; if (p.state === 'climb' || p.state === 'swing' || p.netT > 0 || p.lassoed) return; let best = null, bd = 3.5;
    for (const v of this.list) { if (!v.alive || v.wrecked || v.remote) continue; const d = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]); if (d < bd + v.spec.len && Math.abs(v.pos[1] - p.pos[1]) < 3) { bd = d - v.spec.len; best = v; } }
    if (!best) return; const v = best;
    if (v.locked && v.parked) { g.systems.startHotwire(v); return; }
    this.enter(v); }
  enter(v) { const g = this.g, p = g.player; if (!v || v.remote) return; if (v.traffic && !v.ac) { g.ui.toast('Carjacked a ' + v.name + '! The driver legs it.'); g.systems.raiseCapture(1, 'carjack'); g.npcs.alarm(v.pos, 15); g.systems.stats['cars jacked']++; }
    if (v.ac) { g.ui.toast('You stole an ANIMAL CONTROL VAN. Bold.'); g.systems.raiseCapture(1.5, 'van'); g.systems.stats['cars jacked']++; v.siren = false; }
    v.player = true; v.traffic = false; v.parked = false; v.locked = false; v.ac = false; v.driver = null; p.vehicle = v; p.state = 'ground'; p.swing = null; p.aiming = false; p.held = null; p.blend = false; g.cam.snap = true; g.audio.play('uiopen'); g.missions.event('vehicle', v); }
  exit() { const g = this.g, p = g.player, v = p.vehicle; if (!v) return; v.player = false; v.parked = true; v.locked = false; p.vehicle = null; const f = v.fwd; const right = [-f[2], 0, f[0]]; p.pos = [v.pos[0] + right[0] * -(v.spec.wid + 0.8), v.pos[1] + 0.2, v.pos[2] + right[2] * -(v.spec.wid + 0.8)]; p.vel = [f[0] * v.speed * 0.5, 2, f[2] * v.speed * 0.5]; p.state = 'air'; p.onGround = false; g.cam.snap = true; v.speed *= 0.3; v.pushT = 3; }
  // ---------------------------------------------------------------- draw
  draw(R) { const W = this.g.W, eye = this.g.cam.eye, planes = this.g.planes, nC = this.g.shadowNear, night = R.light.nightMix || 0;
    for (const v of this.list) { if (!v.alive) continue; const d = Math.hypot(v.pos[0] - eye[0], v.pos[2] - eye[2]); if (d > 300) continue;
      const seen = !planes || sphereVisible(planes, v.pos[0], v.pos[1] + (v.spec.cullY || 1), v.pos[2], v.spec.cullR || 3.5), shadow = d < 140; if (!seen && !shadow) continue;   // off screen and too far to throw a shadow into view
      const near = nC && Math.hypot(v.pos[0] - nC[0], v.pos[2] - nC[2]) < 34, vis = (seen ? 1 : 0) | (shadow ? (near ? 2 : 10) : 0);
      // body: yaw, then the ground's slope and the suspension's lean
      const M = M4.trs([v.pos[0], v.pos[1] + v.lift, v.pos[2]], v.yaw, 1);
      const lean = v.spec.lean ? -v.steer * 0.35 * clamp(v.speed / 8, 0, 1) : 0, rp = v.slopeP + v.pitch, rr = v.slopeR + v.roll + lean;
      if (rp || rr) { const Rm = M4.rotXYZ(rp, 0, rr); M4.mul(M, Rm, M); }
      if (v.wrecked) { M[13] -= 0.15; const Rm = M4.rotXYZ(0.05, 0, 0.08); M4.mul(M, Rm, M); }
      const burnt = v.wrecked ? 0.22 : 1 - Math.min(0.35, v.dents * 0.02), tint = v.tint ? [v.tint[0] * burnt, v.tint[1] * burnt, v.tint[2] * burnt, v.ac && v.siren ? 1.5 : 0] : (v.ac && v.siren ? [1, 1, 1, 1.5] : v.wrecked ? [0.25, 0.25, 0.25, 0] : null);
      R.push(W.meshes[v.aid], M, tint, null, vis);
      const wm = W.meshes[v.spec.wheel]; if (seen && d < 120) for (const w of v.spec.wheels) { const front = w[2] > 0, wmesh = w[3] ? W.meshes[w[3]] : wm; if (!wmesh) continue;
        const q = M4.xformP(M, w); const Wm = M4.trs(q, v.yaw + (front ? v.delta * 1.0 : 0), 1); if (rr) { const Rr = M4.rotXYZ(0, 0, rr * 0.5); M4.mul(Wm, Rr, Wm); }
        const spin = M4.rotXYZ(v.wheelRot * (v.spec.r / (w[1] || v.spec.r)), 0, 0); M4.mul(Wm, spin, Wm); R.push(wmesh, Wm, null, null, d < 40 ? 3 : 1); }
      if (v.dents > 8 && !v.wrecked && this.g.frames % 4 === 0) this.g.combat.fx.push({ pos: [v.pos[0] + (Math.random() - 0.5), v.pos[1] + 1.5, v.pos[2] + v.fwd[2] * 1.5], t: 0.4, kind: 'hit' }); }
    // skid marks (fade by narrowing over half a minute)
    const now = this.g.time; for (const k of this.skids) { const age = now - k.t; if (age > 40) continue; const dx = k.x - eye[0], dz = k.z - eye[2]; if (dx * dx + dz * dz > 6400) continue;
      if (age > 25) { const sh = Math.max(0.05, 1 - (age - 25) / 15); const M = k.Mf || (k.Mf = new Float32Array(16)); M.set(k.M); M[0] *= sh; M[1] *= sh; M[2] *= sh; R.push(this.skidMesh, M, null, null, 1); } else R.push(this.skidMesh, k.M, null, null, 1); }
    // signal lamps over the traffic lights' baked red
    if (this.lights) for (const L of this.lights) { if (L.j == null || L.knocked) continue; const dx = L.x - eye[0], dz = L.z - eye[2]; if (dx * dx + dz * dz > 22500 || !sphereVisible(planes, L.x, L.y + 3.8, L.z, 1)) continue;
      const st = this.signal(L.j, true), ys = [3.48, 3.8, 4.12]; const base = L.M;
      const on = M4.mul(base, M4.trs([0, ys[st], 0.392], 0, 1)); R.push(this.lamp[st], on, null, null, 1);
      if (st !== 2) R.push(this.lampOff, M4.mul(base, M4.trs([0, 4.12, 0.394], 0, 1.05)), null, null, 1); }
  }

}
