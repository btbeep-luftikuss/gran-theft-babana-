// ============================================================================ player.js
// Pockets: momentum movement (sprint / quad-sprint / slide / slide-hop / dash / wall-run / wall-jump / climb /
// mantle / swing / swim), the flow meter, procedural animation, melee, throwing and the slingshot.
'use strict';

const G_ACC = 26;
const PR = 0.32;            // capsule radius
const PH = 1.12;            // standing height

class Player {
  constructor(game, world, rigType) {
    this.game = game; this.W = world;
    this.rig = new RigInstance(rigType); this.rig.speed = 16;
    this.pos = [0, 0, 0]; this.vel = [0, 0, 0]; this.yaw = 0; this.state = 'ground'; this.prevState = 'ground';
    this.onGround = false; this.groundCol = null; this.groundY = 0; this.wall = null; this.wallN = [0, 0, 1]; this.wallCol = null;
    this.stamina = 100; this.flow = 0; this.flowTier = 0; this.combo = 0; this.chainT = 0;
    this.quadT = 0; this.quad = false; this.slideT = 0; this.dashT = 0; this.dashDir = [0, 0, 1]; this.dashCharges = 2; this.dashCd = 0;
    this.wallrunT = 0; this.climbT = 0; this.mantle = null; this.swing = null; this.jumpBuf = 0; this.coyote = 0; this.airT = 0;
    this.blend = false; this.aiming = false; this.melee = null; this.held = null; this.anim = { t: 0, phase: 0, bob: 0, blink: 0, look: [0, 0], lookT: 0, expr: 'cocky', exprT: 0, jaw: 0, talkT: 0 };
    this.hp = 100; this.capture = 0; this.captured = 0; this.stunT = 0; this.netT = 0; this.tranq = 0; this.lassoed = null; this.struggle = 0;
    this.vehicle = null; this.swimT = 0; this.tmp = []; this.contacts = []; this.ammoType = 0; this.lastSurface = 'ground';
    this.customize = { fur: '#3d2b1f', belly: '#ebdfc6', cloth: '#d8322a', outfit: { cap: false, bandana: false, shades: false, chain: false, vest: false } };
    this.applyLook(); this.fx = []; this.footT = 0; this.speedMul = 1;
  }
  applyLook() { const c = this.customize; this.rig.tintA = [...hexrgb(c.fur), 0]; const b = hexrgb(c.belly); const cl = hexrgb(c.cloth).map(v => Math.round(v * 255));
    this.rig.tintB = [b[0], b[1], b[2], cl[0] * 65536 + cl[1] * 256 + cl[2]]; for (const k in c.outfit) this.rig.show(k, c.outfit[k]); }
  get head() { return [this.pos[0], this.pos[1] + 1.0, this.pos[2]]; }
  get speed() { return Math.hypot(this.vel[0], this.vel[2]); }
  addFlow(n, label) { const mult = 1 + Math.min(this.combo, 8) * 0.25; this.flow = Math.min(100, this.flow + n * mult); this.combo++; this.chainT = 2.2; this.game.ui.styleHit(label, n * mult); }

  // ---------------------------------------------------------------- update
  update(dt, input, cam) {
    const a = this.anim; a.t += dt;
    if (this.vehicle) { this.updateInVehicle(dt, input); this.animate(dt, input); return; }
    if (this.captured > 0) { this.captured -= dt; this.animate(dt, input); return; }
    if (this.game.heists && this.game.heists.active) { this.vel = [0, 0, 0]; this.state = 'ground'; this.animate(dt, input); return; }      // inside a bank job
    // timers
    this.chainT -= dt; if (this.chainT <= 0) { this.combo = 0; this.flow = Math.max(0, this.flow - dt * 6); }
    this.flowTier = this.flow >= 80 ? 3 : this.flow >= 50 ? 2 : this.flow >= 25 ? 1 : 0;
    this.speedMul = 1 + this.flowTier * 0.05 + (this.game.skills.has('mv_quad') ? 0.05 : 0);
    this.dashCd -= dt; if (this.dashCd <= 0 && this.dashCharges < (this.game.skills.has('mv_dash2') ? 3 : 2)) { this.dashCharges++; this.dashCd = this.flowTier >= 2 ? 0.8 : 1.3; }
    if (this.stunT > 0) this.stunT -= dt; if (this.netT > 0) this.netT -= dt; if (this.counterT > 0) this.counterT -= dt; if (this.tranq > 0) this.tranq -= dt * 0.5;
    this.jumpBuf = input.jumpPressed ? 0.15 : Math.max(0, this.jumpBuf - dt);
    if (this.stamina < 100 && this.state !== 'climb') this.stamina = Math.min(100, this.stamina + dt * (this.onGround ? 22 : 8));
    // input direction in world space (camera relative)
    const cy = cam.yaw, mx = input.x, mz = input.z, mag = Math.hypot(mx, mz);
    const fwd = [-Math.sin(cy), 0, -Math.cos(cy)], right = [Math.cos(cy), 0, -Math.sin(cy)];
    const dir = mag > 0.01 ? V3.norm([fwd[0] * mz + right[0] * mx, 0, fwd[2] * mz + right[2] * mx]) : [0, 0, 0];
    this.inputDir = dir; this.inputMag = Math.min(1, mag);
    const tranqMul = this.tranq > 0 ? 0.55 : 1;
    if (this.lassoed) { this.updateLassoed(dt, input); }
    else if (this.netT > 0) { this.vel[0] *= 0.8; this.vel[2] *= 0.8; if (input.jumpPressed || input.meleePressed) { this.struggle += 0.34; if (this.struggle >= 1) { this.netT = 0; this.struggle = 0; this.game.ui.toast('Shredded the net!'); } } }
    else if (this.state === 'swing') this.updateSwing(dt, input, dir);
    else if (this.state === 'climb') this.updateClimb(dt, input, dir, cam);
    else if (this.mantle) this.updateMantle(dt);
    else if (this.state === 'swim') this.updateSwim(dt, input, dir, tranqMul);
    else this.updateLocomotion(dt, input, dir, cam, tranqMul);
    // integrate + collide (unless mantling / swinging handle it)
    if (!this.mantle && this.state !== 'climb') {
      const n = Math.min(6, Math.max(1, Math.ceil(V3.len(this.vel) * dt / 0.3))); const sdt = dt / n; this.wall = null; this.wallCol = null; this.bumpPrev = this.bump; this.bump = null;
      for (let i = 0; i < n; i++) { this.pos[0] += this.vel[0] * sdt; this.pos[1] += this.vel[1] * sdt; this.pos[2] += this.vel[2] * sdt; this.collide(sdt); }
    }
    // water
    const wl = this.W.waterLevelAt(this.pos[0], this.pos[2]);
    if (this.state !== 'swim' && this.state !== 'climb' && !this.mantle && this.pos[1] < wl - 0.5 && this.W.groundAt(this.pos[0], this.pos[2], this.pos[1], 0.3, this.tmp).y < wl - 0.9) { this.state = 'swim'; this.swing = null; this.game.audio.play('splash'); }
    if (this.state === 'swim' && (this.pos[1] > wl - 0.2 && this.onGround)) this.state = 'ground';
    // melee timing
    if (this.melee) { this.melee.t += dt; if (!this.melee.hit && this.melee.t > this.melee.dur * 0.45) { this.melee.hit = true; this.game.combat.meleeHit(this, this.melee); }
      if (this.melee.t > this.melee.dur) { this.melee = null; } }
    // dash (overrides velocity)
    if (this.dashT > 0) { this.dashT -= dt; const s = 24 * (this.dashT > 0.08 ? 1 : this.dashT / 0.08 + 0.4); this.vel[0] = this.dashDir[0] * s; this.vel[2] = this.dashDir[2] * s; if (!this.onGround) this.vel[1] = Math.max(this.vel[1], -1); }
    // world bounds
    this.pos[0] = clamp(this.pos[0], -OCEAN_LIM, OCEAN_LIM); this.pos[2] = clamp(this.pos[2], -OCEAN_LIM, OCEAN_LIM);          /* the sea goes on (ocean.js) */
    if (this.pos[1] < -8) { this.pos[1] = terrainH(this.pos[0], this.pos[2]) + 1; this.vel = [0, 0, 0]; }
    this.animate(dt, input);
    this.prevState = this.state;
  }

  updateLocomotion(dt, input, dir, cam, tranqMul) {
    const skills = this.game.skills;
    const sprint = input.sprint && this.inputMag > 0.3 && !this.aiming && !this.blend;
    // full gallop: hold sprint without sharp turns for half a second
    if (sprint && this.onGround && this.speed > 8) this.quadT += dt; else this.quadT = Math.max(0, this.quadT - dt * 2);
    this.quad = this.quadT > 0.45 || (this.quad && this.quadT > 0.15);
    if (input.blendPressed) { this.blend = !this.blend; this.game.ui.toast(this.blend ? 'Just a regular monkey. Nothing to see here.' : 'Back to business.'); }
    if (this.blend && (sprint || input.jumpPressed)) this.blend = false;
    const base = this.blend ? 3.0 : this.aiming ? 3.8 : sprint ? (this.quad ? 17.0 : 12.5) : 7.0;
    const bagMul = this.game.heists ? this.game.heists.bagMul() : 1; if (bagMul < 0.8) { this.quad = false; this.quadT = 0; }     // bags of cash are heavy
    const maxS = (bagMul < 0.8 && sprint ? 12.5 : base) * this.speedMul * tranqMul * bagMul;
    // ---- slide
    if (this.state === 'slide') {
      this.slideT += dt; const sp = this.speed; const decel = (this.groundSlope > 0.05 ? 1 : 4.5) * dt;
      const ns = Math.max(0, sp - decel); if (sp > 0) { this.vel[0] *= ns / sp; this.vel[2] *= ns / sp; }
      if (dir[0] || dir[2]) { this.vel[0] += dir[0] * 6 * dt; this.vel[2] += dir[2] * 6 * dt; }
      if (ns < 2.8 || !input.crouch || !this.onGround) { this.state = this.onGround ? 'ground' : 'air'; }
      if (this.jumpBuf > 0 && this.onGround) { this.jumpBuf = 0; this.vel[1] = 8.5; const s2 = this.speed; if (s2 > 0) { const k = (s2 + 2.0) / s2; this.vel[0] *= k; this.vel[2] *= k; }
        this.state = 'air'; this.onGround = false; this.addFlow(8, 'SLIDE HOP'); this.game.audio.play('jump'); }
      this.vel[1] -= G_ACC * dt; return;
    }
    // ---- wall-run
    if (this.state === 'wallrun') {
      this.wallrunT -= dt; const n = this.wallN; const tan = [n[2] * this.wrDir, 0, -n[0] * this.wrDir]; const sp = Math.max(this.wrSpeed, 9);
      this.vel[0] = tan[0] * sp - n[0] * 2; this.vel[2] = tan[2] * sp - n[2] * 2; this.vel[1] = Math.max(this.vel[1] - G_ACC * 0.18 * dt, -3);
      if (this.jumpBuf > 0) { this.jumpBuf = 0; this.vel[0] = n[0] * 7 + tan[0] * sp * 0.85; this.vel[2] = n[2] * 7 + tan[2] * sp * 0.85; this.vel[1] = 8.5; this.state = 'air'; this.addFlow(12, 'WALL KICK'); this.game.audio.play('jump'); return; }
      if (this.wallrunT <= 0 || this.onGround || !this.wall) { this.state = this.onGround ? 'ground' : 'air'; }
      return;
    }
    // ---- ground / air movement
    const accel = this.onGround ? 64 : 18 + (skills.has('mv_air') ? 8 : 0);
    const tv = [dir[0] * maxS * this.inputMag, 0, dir[2] * maxS * this.inputMag];
    let vx = this.vel[0], vz = this.vel[2];
    if (this.onGround) {
      const hs = Math.hypot(vx, vz);
      if (this.inputMag < 0.1) { const f = Math.max(0, hs - 30 * dt); if (hs > 0) { vx *= f / hs; vz *= f / hs; } }
      else if (hs < 1.2) { const k = accel / Math.max(maxS, 1); vx = smooth(vx, tv[0], dt, k * 1.4); vz = smooth(vz, tv[2], dt, k * 1.4); }          // from a standstill: snap into motion
      else {  // moving: steer the velocity itself (tight turns keep their momentum), and change speed separately
        const want = maxS * this.inputMag, cur = Math.atan2(vx, vz), da = wrapAngle(Math.atan2(dir[0], dir[2]) - cur);
        if (hs > 7 && Math.abs(da) > 2.3) {                                                                              // hard reversal at speed: plant and skid
          if (!this.skidFx) { this.skidFx = 0.35; this.fx.push({ kind: 'step', t: 0 }); this.fx.push({ kind: 'step', t: 0.1 }); this.game.audio.play('slide', 0.4); }
          const ns = Math.max(0, hs - 42 * dt); vx *= ns / hs; vz *= ns / hs; this.skidTurn = 0.25; }
        else { const tr = lerp(15, 5.5, clamp((hs - 3) / 16, 0, 1)) * (this.stunT > 0 ? 0.3 : 1), na = cur + clamp(da, -tr * dt, tr * dt);
          const sp = hs < want ? Math.min(want, hs + (hs < 6 ? 40 : 28) * dt * (accel / 64)) : Math.max(want, hs - (hs > maxS * 1.05 ? 7 : 26) * dt);   // overspeed (slide-hops, ramps) bleeds off slowly
          vx = Math.sin(na) * sp; vz = Math.cos(na) * sp; } }
      if (this.skidFx > 0) this.skidFx -= dt; else this.skidFx = 0;
    } else {
      // air: keep momentum, steer
      if (this.inputMag > 0.1) { const cur = Math.hypot(vx, vz); vx += dir[0] * accel * dt; vz += dir[2] * accel * dt; const nn = Math.hypot(vx, vz); const cap = Math.max(cur, maxS);
        if (nn > cap) { vx *= cap / nn; vz *= cap / nn; } }
    }
    this.vel[0] = vx; this.vel[2] = vz;
    // facing
    const hs = Math.hypot(vx, vz);
    const y0 = this.yaw; if (this.aiming) this.yaw = cam.yaw; else if (hs > 0.5) this.yaw = angleLerp(this.yaw, Math.atan2(-vx, -vz) + Math.PI, 1 - Math.exp(-14 * dt));
    this.turnRate = smooth(this.turnRate || 0, wrapAngle(this.yaw - y0) / Math.max(dt, 1e-3), dt, 10);
    // jump
    if (this.onGround) { this.coyote = 0.12; this.airT = 0; } else { this.coyote -= dt; this.airT += dt; this.peakY = Math.max(this.peakY ?? this.pos[1], this.pos[1]); }
    if (this.jumpBuf > 0 && this.coyote > 0 && this.stunT <= 0) { this.jumpBuf = 0; this.coyote = 0; this.vel[1] = this.quad ? 9.2 : 8.4; this.onGround = false; this.state = 'air'; this.game.audio.play('jump'); this.jumpedAt = this.pos[1]; }
    if (input.jumpReleased && this.vel[1] > 3) this.vel[1] = 3;   // short hop
    // crouch -> slide
    if (input.crouchPressed && this.onGround && hs > 5.5 && this.stunT <= 0) { this.state = 'slide'; this.slideT = 0; this.addFlow(3, 'SLIDE'); this.game.audio.play('slide'); return; }
    // dash
    if (input.dashPressed && this.dashCharges > 0 && this.dashT <= 0 && this.stunT <= 0) { this.dashCharges--; this.dashT = 0.2; this.lastDashAt = this.game.time; const d = this.inputMag > 0.1 ? dir : [Math.sin(this.yaw), 0, Math.cos(this.yaw)];
      this.dashDir = [d[0], 0, d[2]]; this.yaw = Math.atan2(d[0], d[2]); if (this.melee) this.melee = null; this.addFlow(5, this.onGround ? 'DASH' : 'AIR DASH'); this.game.audio.play('dash'); this.fx.push({ kind: 'dash', t: 0 }); }
    // gravity
    if (!this.onGround) { this.vel[1] -= G_ACC * dt * (this.vel[1] < 0 ? 1.32 : Math.abs(this.vel[1]) < 1.6 && input.jump ? 0.7 : 1); if (this.vel[1] < -42) this.vel[1] = -42; }   // floaty apex, quick fall
    // wall interactions (airborne)
    if (!this.onGround && this.wall && this.stunT <= 0) {
      const n = this.wallN; const toward = -(dir[0] * n[0] + dir[2] * n[2]);
      const hsp = Math.hypot(this.vel[0], this.vel[2]); const vdir = hsp > 0.1 ? [this.vel[0] / hsp, 0, this.vel[2] / hsp] : [0, 0, 0];
      const along = Math.abs(vdir[0] * n[2] - vdir[2] * n[0]);
      const climbable = this.wallCol && this.wallCol.kind === 'solid';
      // mantle: wall top just above
      if (climbable && this.wallCol.top > this.pos[1] + 0.3 && this.wallCol.top < this.pos[1] + 1.7 && toward > 0.2) { this.startMantle(); return; }
      if (climbable && hsp > 6.5 && along > 0.75 && this.wallrunT <= -0.3 && this.airT > 0.08 && this.vel[1] > -6) {
        this.state = 'wallrun'; this.wallrunT = skills.has('mv_wallrun') ? 1.7 : 1.15; this.wrDir = (vdir[0] * n[2] - vdir[2] * n[0]) > 0 ? 1 : -1; this.wrSpeed = hsp; this.vel[1] = Math.max(this.vel[1], 2.5); this.addFlow(8, 'WALL RUN'); this.game.audio.play('wallrun'); return; }
      if (climbable && (toward > 0.3 || input.jump) && this.stamina > 5 && this.wallCol.top > this.pos[1] + 0.5) { this.startClimb(); return; }
    }
    // vault: running at something low (a bench, a planter, a car) carries you over it instead of stopping you dead
    const bump = this.bump || this.bumpPrev;
    if (this.onGround && bump && (bump.col.kind === 'solid' || bump.col.kind === 'plat') && (this.lastHS || 0) > 3.5 && !this.aiming && this.stunT <= 0 && this.inputMag > 0.4) {
      const n = bump.n, toward = -(dir[0] * n[0] + dir[2] * n[2]), rise = bump.col.top - this.pos[1];
      if (toward > 0.45 && rise > 0.2 && rise < (bump.col.vehicle && this.lastHS > 7 ? 1.95 : 1.45)) {          // cars can be vaulted at a sprint const sp = Math.max(this.lastHS, 6.5); this.vel[1] = Math.sqrt(2 * G_ACC * (rise + 0.35)); this.vel[0] = dir[0] * sp; this.vel[2] = dir[2] * sp;
        this.pos[1] += 0.05; this.onGround = false; this.state = 'air'; this.vaultT = 0.42; this.peakY = this.pos[1]; this.addFlow(5, rise > 1.0 ? 'BIG VAULT' : 'VAULT'); this.game.audio.play('whoosh', 0.5); return; } }
    // on the ground: pushing into a climbable wall starts a climb (monkeys don't wait for a ladder)
    if (this.onGround && this.wall && this.wallCol && this.wallCol.kind === 'solid' && this.stunT <= 0 && !this.aiming && !this.blend) {
      const n = this.wallN; const toward = -(dir[0] * n[0] + dir[2] * n[2]) * this.inputMag;
      this.pushT = toward > 0.5 ? (this.pushT || 0) + dt : 0;
      if (toward > 0.5 && (this.pushT > 0.22 || input.sprint) && this.wallCol.top > this.pos[1] + 1.4 && this.stamina > 5) { this.startClimb(); return; }
    } else this.pushT = 0;
    if (this.wallrunT > -1) this.wallrunT -= dt;
    // swing
    if (input.swingPressed && this.stunT <= 0) this.trySwing();
    // landing
    if (this.onGround && this.prevState === 'air') { const fall = (this.peakY ?? this.pos[1]) - this.pos[1]; this.peakY = null; this.game.audio.play('land', clamp(0.4 + fall * 0.08, 0.4, 1)); this.game.cam.dipV = (this.game.cam.dipV || 0) - clamp(0.8 + fall * 0.55, 0, 4.5) * (this.rollT > 0 ? 0.5 : 1); this.landT = 0.18; if (fall > 2) for (let i = 0; i < Math.min(3, fall / 2); i++) this.fx.push({ kind: 'land', t: i * 0.05 });
      if (fall > 3.2 && hs > 3) { this.rollT = 0.5; this.addFlow(4, 'ROLL'); this.game.audio.play('slide', 0.5); }
      else if (fall > 6.5) { this.stunT = Math.max(this.stunT, 0.35); this.game.cam.shake = 0.25; this.vel[0] *= 0.3; this.vel[2] *= 0.3; } if (this.airT > 0.9) this.addFlow(4, 'AIR TIME'); if (this.melee && this.melee.kind === 'dive') { this.game.combat.diveLand(this); } this.fx.push({ kind: 'land', t: 0 }); }
    this.state = this.onGround ? 'ground' : 'air'; this.lastHS = Math.hypot(this.vel[0], this.vel[2]);
    if (this.vaultT > 0) this.vaultT -= dt; if (this.rollT > 0) this.rollT -= dt; if (this.skidTurn > 0) this.skidTurn -= dt; if (this.landT > 0) this.landT -= dt;
  }

  collide(dt) {
    const p = this.pos, tmp = this.tmp; this.contacts.length = 0;
    // ground
    const g = this.W.groundAt(p[0], p[2], p[1], 0.5, tmp); const wasGround = this.onGround;
    if (p[1] <= g.y + 0.05 && this.vel[1] <= 0.5) { p[1] = g.y; this.vel[1] = 0; this.onGround = true; this.groundCol = g.col; this.groundY = g.y; }
    else if (wasGround && p[1] <= g.y + 0.45 && this.vel[1] <= 0 && this.state !== 'air') { p[1] = g.y; this.vel[1] = 0; this.onGround = true; this.groundCol = g.col; }  // step down / stay stuck to slopes
    else this.onGround = false;
    this.groundSlope = 0;
    // walls: three spheres
    const r = PR, hs = [r, 0.6, PH - r];
    for (let k = 0; k < 3; k++) { const c = [p[0], p[1] + hs[k], p[2]]; const before = [c[0], c[2]];
      this.W.resolveSphere(c, r, tmp, this.contacts, null);
      p[0] += c[0] - before[0]; p[2] += c[2] - before[1];
      if (k === 0 && c[1] > p[1] + hs[0] + 0.01) { p[1] = c[1] - hs[0]; if (this.vel[1] < 0) this.vel[1] = 0; this.onGround = true; }
      if (k === 2 && c[1] < p[1] + hs[2] - 0.01 && this.vel[1] > 0) { this.vel[1] = 0; } }
    for (const ct of this.contacts) if (Math.abs(ct.ny) < 0.3 && ct.col.kind !== 'soft') { const l = Math.hypot(ct.nx, ct.nz); if (l > 0.5) this.bump = { n: [ct.nx / l, 0, ct.nz / l], col: ct.col }; }   // anything in the way (for vaults)
    for (const ct of this.contacts) { if (Math.abs(ct.ny) < 0.3 && ct.col.kind !== 'plat' || (ct.col.kind === 'plat' && Math.abs(ct.ny) < 0.3 && ct.col.hy > 0.6)) {
        const n = [ct.nx, 0, ct.nz]; const l = Math.hypot(n[0], n[2]); if (l < 0.5) continue; n[0] /= l; n[2] /= l;
        // remove velocity into the wall
        const vn = this.vel[0] * n[0] + this.vel[2] * n[2]; if (vn < 0) { this.vel[0] -= n[0] * vn; this.vel[2] -= n[2] * vn; }
        this.wall = n; this.wallN = n; this.wallCol = ct.col; } }
    if (this.onGround && p[1] < g.y) p[1] = g.y;
  }

  // ---------------------------------------------------------------- climbing / mantling
  startClimb() { this.state = 'climb'; this.climbT = 0; this.vel = [0, 0, 0]; this.yaw = Math.atan2(-this.wallN[0], -this.wallN[2]); this.addFlow(2, 'CLIMB'); this.game.audio.play('grab'); }
  updateClimb(dt, input, dir, cam) {
    const n = this.wallN, c = this.wallCol; if (!c || !c.active) { this.state = 'air'; return; }
    const tan = [n[2], 0, -n[0]];
    // input: W up, S down, A/D along the wall (camera relative projected onto the wall)
    let up = input.z, side = (dir[0] * tan[0] + dir[2] * tan[2]) * this.inputMag; if (Math.abs(input.z) < 0.2 && this.inputMag > 0.2) up = -(dir[0] * n[0] + dir[2] * n[2]) * 0.6;
    const sp = (this.game.skills.has('mv_climb') ? 5.6 : 4.6) * (this.tranq > 0 ? 0.6 : 1);
    this.pos[0] += tan[0] * side * sp * dt; this.pos[2] += tan[2] * side * sp * dt; this.pos[1] += up * sp * dt;
    this.stamina -= dt * (this.game.skills.has('mv_climb') ? 7 : 11) * (Math.abs(up) + Math.abs(side) > 0.1 ? 1 : 0.35);
    this.climbT += dt; this.climbMove = Math.abs(up) + Math.abs(side);
    // stick to the wall surface
    const [lx, lz] = c.toLocal(this.pos[0], this.pos[2]);
    const px = clamp(lx, -c.hx, c.hx), pz = clamp(lz, -c.hz, c.hz);
    // the face we are on: the axis with the largest penetration-normal; re-derive the normal from local position
    let nx = 0, nz = 0; if (Math.abs(lx) / c.hx > Math.abs(lz) / c.hz) nx = Math.sign(lx); else nz = Math.sign(lz);
    const [wx, wz] = c.toWorldDir(nx, nz); this.wallN = [wx, 0, wz];
    const onFaceX = nx !== 0; const edge = onFaceX ? Math.abs(lz) > c.hz + 0.05 : Math.abs(lx) > c.hx + 0.05;
    const tx = onFaceX ? nx * (c.hx + PR) : px, tz = onFaceX ? pz : nz * (c.hz + PR);
    const [wdx, wdz] = c.toWorldDir(tx, tz); this.pos[0] = c.cx + wdx; this.pos[2] = c.cz + wdz;
    this.yaw = Math.atan2(-wx, -wz);
    // top reached -> mantle; bottom -> drop
    if (this.pos[1] + 1.0 > c.top && up >= 0) { this.startMantle(); return; }
    if (this.pos[1] < c.bottom - 0.2 || edge) { this.state = 'air'; this.vel[1] = -1; return; }
    const gnd = this.W.groundAt(this.pos[0], this.pos[2], this.pos[1] + 0.3, 0.5, this.tmp).y; if (this.pos[1] < gnd + 0.02 && up < 0) { this.pos[1] = gnd; this.state = 'ground'; this.onGround = true; return; }
    if (this.jumpBuf > 0) { this.jumpBuf = 0; this.vel = [wx * 6.5 + dir[0] * 2, 8.5, wz * 6.5 + dir[2] * 2]; this.state = 'air'; this.onGround = false; this.airT = 0.1; this.addFlow(10, 'WALL JUMP'); this.game.audio.play('jump'); this.wallrunT = 0.2; return; }
    if (input.crouchPressed || this.stamina <= 0) { this.state = 'air'; this.vel = [wx * 1.5, -1, wz * 1.5]; if (this.stamina <= 0) this.game.ui.toast('Arms gave out!'); return; }
    if (input.swingPressed) this.trySwing();
  }
  startMantle() { const c = this.wallCol; const n = this.wallN; const top = c.top;
    const to = [this.pos[0] - n[0] * (PR + 0.35), top + 0.02, this.pos[2] - n[2] * (PR + 0.35)];
    this.mantle = { from: [...this.pos], to, t: 0, dur: 0.42 }; this.vel = [0, 0, 0]; this.state = 'ground'; this.onGround = true; this.addFlow(6, 'LEDGE SCRAMBLE'); this.game.audio.play('grab'); }
  updateMantle(dt) { const m = this.mantle; m.t += dt; const t = Math.min(1, m.t / m.dur); const e = t * t * (3 - 2 * t);
    this.pos[0] = lerp(m.from[0], m.to[0], e); this.pos[2] = lerp(m.from[2], m.to[2], e); this.pos[1] = lerp(m.from[1], m.to[1], Math.min(1, t * 1.6)) + Math.sin(t * Math.PI) * 0.25;
    if (t >= 1) { this.mantle = null; this.pos[1] = m.to[1]; const hs = this.inputMag; this.vel = [Math.sin(this.yaw) * 3 * hs, 0, Math.cos(this.yaw) * 3 * hs]; this.onGround = true; this.state = 'ground'; } }

  // ---------------------------------------------------------------- swinging
  trySwing() {
    if (this.swing) return;
    const near = this.W.nearAnchors(this.pos[0], this.pos[2], 9).concat(this.game.dynAnchors || []);
    let best = null, bd = 1e9; for (const a of near) { const dy = a.y - (this.pos[1] + 1.0); if (dy < 0.8) continue; const d = Math.hypot(a.x - this.pos[0], dy, a.z - this.pos[2]); if (d < 9 && d < bd) { bd = d; best = a; } }
    if (!best) { if (this.onGround) this.game.ui.toast('No swing point in reach (look for lamps, cranes, palms, signs)', 1.2); return; }
    this.swing = { a: best, L: Math.max(2.0, bd - 0.2), t: 0 }; this.state = 'swing'; this.onGround = false; this.mantle = null; this.addFlow(8, 'SWING'); this.game.audio.play('grab');
  }
  updateSwing(dt, input, dir) {
    const s = this.swing, a = s.a; s.t += dt;
    this.vel[1] -= G_ACC * dt;
    if (dir[0] || dir[2]) { this.vel[0] += dir[0] * 11 * dt; this.vel[2] += dir[2] * 11 * dt; }
    const hp = [this.pos[0], this.pos[1] + 1.0, this.pos[2]];
    const d = [hp[0] - a.x, hp[1] - a.y, hp[2] - a.z]; const L = V3.len(d);
    if (L > s.L) { const n = V3.scale(d, 1 / L); const vr = V3.dot(this.vel, n); if (vr > 0) { this.vel[0] -= n[0] * vr; this.vel[1] -= n[1] * vr; this.vel[2] -= n[2] * vr; }
      this.pos[0] = a.x + n[0] * s.L; this.pos[1] = a.y + n[1] * s.L - 1.0; this.pos[2] = a.z + n[2] * s.L; }
    // shorten rope with W (climb the rope)
    if (input.z > 0.5) s.L = Math.max(1.6, s.L - 2.5 * dt);
    const hs = this.speed; if (hs > 0.5) this.yaw = angleLerp(this.yaw, Math.atan2(this.vel[0], this.vel[2]), 1 - Math.exp(-8 * dt));
    if ((this.jumpBuf > 0 || input.swingPressed) && s.t > 0.15) { this.jumpBuf = 0; this.swing = null; this.state = 'air'; this.vel[1] += 3.5; const k = Math.max(1, Math.min(1.25, 13 / Math.max(hs, 1))); this.vel[0] *= k; this.vel[2] *= k; this.addFlow(10, 'RELEASE'); this.game.audio.play('jump'); this.jumpedAt = this.pos[1]; }
  }
  updateSwim(dt, input, dir, tranqMul) {
    const wl = this.W.waterLevelAt(this.pos[0], this.pos[2]); const target = wl - 0.55;
    this.vel[1] = smooth(this.vel[1], (target - this.pos[1]) * 4, dt, 6);
    const sp = 4.2 * tranqMul; this.vel[0] = smooth(this.vel[0], dir[0] * sp, dt, 4); this.vel[2] = smooth(this.vel[2], dir[2] * sp, dt, 4);
    if (this.speed > 0.5) this.yaw = angleLerp(this.yaw, Math.atan2(this.vel[0], this.vel[2]), 1 - Math.exp(-6 * dt));
    this.swimT += dt; this.onGround = false;
    if (this.jumpBuf > 0 && this.wall && this.wallCol && this.wallCol.kind !== 'thin') { this.jumpBuf = 0; this.startClimb(); return; }
    const g = this.W.groundAt(this.pos[0], this.pos[2], this.pos[1] + 0.5, 0.6, this.tmp); if (g.y > wl - 0.6) { this.state = 'ground'; this.pos[1] = g.y; this.onGround = true; }
    if (this.jumpBuf > 0) { this.jumpBuf = 0; this.vel[1] = 5.5; this.state = 'air'; }
  }
  updateLassoed(dt, input) {
    const o = this.lassoed; if (!o || !o.alive) { this.lassoed = null; return; }
    const d = [o.pos[0] - this.pos[0], 0, o.pos[2] - this.pos[2]]; const L = Math.hypot(d[0], d[2]);
    if (L > 2.2) { this.pos[0] += d[0] / L * (L - 2.2) * 0.5; this.pos[2] += d[2] / L * (L - 2.2) * 0.5; }
    this.vel[0] *= 0.7; this.vel[2] *= 0.7; this.vel[1] -= G_ACC * dt;
    if (input.jumpPressed || input.meleePressed || input.dashPressed) { this.struggle += 0.25; this.fx.push({ kind: 'struggle', t: 0 }); if (this.struggle >= 1) { this.struggle = 0; o.lasso = null; this.lassoed = null; o.stun = 1.5; this.game.ui.toast('Slipped the catch pole!'); this.addFlow(6, 'ESCAPE'); } }
    this.capture = Math.min(100, this.capture + dt * 22);
  }
  updateInVehicle(dt, input) { this.pos = [...this.vehicle.pos]; this.yaw = this.vehicle.yaw; }

  // ---------------------------------------------------------------- animation
  animate(dt, input) {
    const r = this.rig, a = this.anim, s = this.state; r.resetTargets();
    const sp = this.speed, t = a.t;
    const ph = a.phase; const spd = clamp(sp / 9, 0, 1.4);
    a.phase += dt * Math.PI * 2 * Math.max(0.6, sp) / (0.55 + Math.max(0.6, sp) * 0.15);
    let rigSpeed = 16;
    // breathing + blink + look
    a.blink -= dt; if (a.blink < -0.15) a.blink = 2 + Math.random() * 3;
    const blink = a.blink < 0 ? 0.1 : 1; r.bscale[r.bone('eye_l') * 3 + 1] = blink; r.bscale[r.bone('eye_r') * 3 + 1] = blink;
    a.lookT -= dt; if (a.lookT < 0) { a.lookT = 1 + Math.random() * 2.5; a.rlook = [(Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3]; }
    const gz = this.gazeTarget(dt), want = gz ? gz : (a.rlook || [0, 0]); a.look = a.look || [0, 0]; a.look[0] = smooth(a.look[0], want[0], dt, gz ? 7 : 4); a.look[1] = smooth(a.look[1], want[1], dt, gz ? 7 : 4);
    const breath = Math.sin(t * 2.2) * 0.02;
    // expression: brows
    let browY = 0, browL = 0, browR = 0, jaw = 0;
    if (this.flowTier >= 2 || this.melee) { browY = -0.35; browL = 0.25; browR = -0.25; }      // fierce
    else if (this.stunT > 0 || this.netT > 0) { browY = 0.3; jaw = 0.5; }
    else { browY = -0.12; browL = 0.12; browR = -0.05; }                                          // cocky
    if (a.talkT > 0) { a.talkT -= dt; jaw = 0.25 + Math.abs(Math.sin(t * 18)) * 0.35; }
    r.set('brow_l', browY, 0, browL); r.set('brow_r', browY, 0, browR); r.set('jaw', jaw, 0, 0);
    const ex = clamp(a.look[1] * 0.45, -0.3, 0.3), ey = clamp(a.look[0] * 0.4, -0.42, 0.42); r.set('eye_l', ex, ey, 0); r.set('eye_r', ex, ey, 0);
    let tiltX = 0, roll = 0, pelvY = 0, pelvZ = 0, headX = a.look[1] * 0.6, headY = clamp(a.look[0] * 0.75, -0.95, 0.95);
    const tailWag = (amp, f) => { for (let i = 1; i <= 4; i++) r.set('tail' + i, Math.sin(t * f + i * 0.9) * amp * 0.3 + (i === 1 ? -0.3 : 0.2), 0, Math.sin(t * f * 0.7 + i * 0.6) * amp); };
    const legs = (amp, k) => { const f = Math.sin(ph), g = Math.cos(ph);
      r.set('thigh_l', -f * amp, 0, 0.05); r.set('thigh_r', f * amp, 0, -0.05);
      r.set('shin_l', Math.max(0, -g) * amp * 1.3 * k, 0, 0); r.set('shin_r', Math.max(0, g) * amp * 1.3 * k, 0, 0);
      r.set('foot_l', -Math.max(0, f) * 0.3, 0, 0); r.set('foot_r', Math.max(0, f) * 0.3, 0, 0); };
    const arms = (amp, out, bend) => { const f = Math.sin(ph);
      r.set('uarm_l', f * amp, 0, out); r.set('uarm_r', -f * amp, 0, -out);
      r.set('farm_l', -bend - Math.max(0, f) * 0.5, 0, 0); r.set('farm_r', -bend - Math.max(0, -f) * 0.5, 0, 0); };
    if (this.vehicle) {
      const v = this.vehicle; pelvY = -0.15; r.set('torso', -0.15, 0, 0); r.set('thigh_l', -1.4, 0, 0.3); r.set('thigh_r', -1.4, 0, -0.3); r.set('shin_l', 1.6, 0, 0); r.set('shin_r', 1.6, 0, 0);
      r.set('uarm_l', -1.0, 0, 0.25); r.set('uarm_r', -1.0, 0, -0.25); r.set('farm_l', -0.6 + v.steer * 0.3, 0, 0); r.set('farm_r', -0.6 - v.steer * 0.3, 0, 0);
      r.set('head', -0.1 + Math.sin(t * 3) * 0.03, v.steer * 0.3, 0); tailWag(0.3, 4);
      r.trans[r.bone('pelvis') * 3] = v.spec.seatX ?? (v.spec.wheels.length > 2 ? 0.3 : 0); r.trans[r.bone('pelvis') * 3 + 1] = v.spec.seatY - 0.5; r.trans[r.bone('pelvis') * 3 + 2] = v.spec.seatZ || 0;   // in the driver's seat
      tiltX = (v.slopeP || 0) + (v.pitch || 0); roll = (v.slopeR || 0) + (v.roll || 0);
    } else if (this.captured > 0 || this.stunT > 0.5 && this.onGround) {
      tiltX = this.captured > 0 ? 0 : 1.3; pelvY = this.captured > 0 ? -0.2 : -0.45; r.set('uarm_l', 0.8, 0, 1.2); r.set('uarm_r', 0.8, 0, -1.2); r.set('thigh_l', 0.4, 0, 0.4); r.set('thigh_r', 0.4, 0, -0.4); r.set('head', 0.3, Math.sin(t * 2) * 0.4, 0); tailWag(0.2, 2);
    } else if (this.netT > 0 || this.lassoed) {
      const sh = Math.sin(t * 25) * 0.25; r.set('uarm_l', -0.6 + sh, 0, 0.9); r.set('uarm_r', -0.6 - sh, 0, -0.9); r.set('farm_l', -1.2, 0, 0); r.set('farm_r', -1.2, 0, 0);
      r.set('thigh_l', -0.5 - sh, 0, 0.3); r.set('thigh_r', -0.5 + sh, 0, -0.3); r.set('head', -0.2, sh, 0); tailWag(0.8, 12); roll = sh * 0.3;
    } else if (s === 'swing') {
      const sw = this.swing; const d = [sw.a.x - this.pos[0], sw.a.y - this.pos[1] - 1, sw.a.z - this.pos[2]]; const L = V3.len(d) || 1;
      // body hangs from the hands: lean toward the rope
      const lx = Math.sin(this.yaw) * d[0] / L + Math.cos(this.yaw) * d[2] / L; tiltX = -clamp(lx, -1, 1) * 0.8;
      r.set('uarm_l', 2.9, 0, 0.3); r.set('uarm_r', 2.9, 0, -0.3); r.set('farm_l', -0.3, 0, 0); r.set('farm_r', -0.3, 0, 0);
      r.set('thigh_l', 0.3 + Math.sin(t * 6) * 0.2, 0, 0.2); r.set('thigh_r', 0.1 - Math.sin(t * 6) * 0.2, 0, -0.2); r.set('shin_l', 0.6, 0, 0); r.set('shin_r', 0.8, 0, 0);
      r.set('head', -0.4, headY, 0); r.set('torso', 0.1, 0, 0); tailWag(0.7, 7); pelvY = 0.0;
    } else if (s === 'climb') {
      const ph2 = this.climbT * 7 * (this.climbMove > 0.1 ? 1 : 0); const f = Math.sin(ph2);
      tiltX = 0.25; pelvZ = -0.05;
      r.set('uarm_l', 2.6 + f * 0.5, 0, 0.5); r.set('uarm_r', 2.6 - f * 0.5, 0, -0.5); r.set('farm_l', -0.6 - f * 0.3, 0, 0); r.set('farm_r', -0.6 + f * 0.3, 0, 0);
      r.set('thigh_l', -1.0 + f * 0.6, 0, 0.5); r.set('thigh_r', -1.0 - f * 0.6, 0, -0.5); r.set('shin_l', 1.3, 0, 0); r.set('shin_r', 1.3, 0, 0);
      r.set('head', -0.7, headY * 0.5, 0); tailWag(0.5, 6);
    } else if (s === 'wallrun') {
      roll = -this.wrDir * 0.55; tiltX = 0.35; r.set('uarm_l', Math.sin(ph) * 1.2, 0, 0.6); r.set('uarm_r', -Math.sin(ph) * 1.2, 0, -0.6); r.set('farm_l', -1.2, 0, 0); r.set('farm_r', -1.2, 0, 0);
      legs(1.1, 1); r.set('head', -0.3, headY, roll * 0.5); tailWag(0.9, 10);
    } else if (s === 'slide') {
      tiltX = -0.7; pelvY = -0.4; r.set('thigh_l', -1.2, 0, 0.3); r.set('thigh_r', -0.4, 0, -0.3); r.set('shin_l', 0.3, 0, 0); r.set('shin_r', 1.4, 0, 0);
      r.set('uarm_l', 0.9, 0, 0.5); r.set('farm_l', -0.4, 0, 0); r.set('uarm_r', -2.2, 0, -0.4); r.set('head', -0.5, headY, 0); tailWag(0.6, 8);
    } else if (s === 'swim') {
      tiltX = 1.25; pelvY = -0.35; const f = Math.sin(t * 7); r.set('uarm_l', 1.5 + f, 0, 0.6); r.set('uarm_r', 1.5 - f, 0, -0.6); r.set('farm_l', -0.8, 0, 0); r.set('farm_r', -0.8, 0, 0);
      legs(0.6, 0.5); r.set('head', -1.1, headY, 0); tailWag(0.5, 5);
    } else if (this.dashT > 0) {
      tiltX = 0.6; r.set('uarm_l', -2.4, 0, 0.3); r.set('uarm_r', -2.4, 0, -0.3); r.set('farm_l', 0.2, 0, 0); r.set('farm_r', 0.2, 0, 0);
      r.set('thigh_l', 0.5, 0, 0.1); r.set('thigh_r', 0.5, 0, -0.1); r.set('shin_l', 0.6, 0, 0); r.set('shin_r', 0.6, 0, 0); r.set('head', -0.6, 0, 0); tailWag(0.3, 20);
    } else if (this.melee) {
      this.poseMelee(r, this.melee, t);
      tailWag(0.6, 12);
    } else if (!this.onGround || this.mantle) {
      const up = this.vel[1]; const rising = up > 1;
      if (this.mantle) { tiltX = 0.5; r.set('uarm_l', 2.2, 0, 0.5); r.set('uarm_r', 2.2, 0, -0.5); r.set('farm_l', -0.8, 0, 0); r.set('farm_r', -0.8, 0, 0); r.set('thigh_l', -1.6, 0, 0.4); r.set('shin_l', 1.6, 0, 0); r.set('thigh_r', -0.4, 0, -0.3); r.set('head', -0.5, 0, 0); }
      else if (rising) { r.set('uarm_l', 2.0, 0, 0.9); r.set('uarm_r', 2.0, 0, -0.9); r.set('farm_l', -0.9, 0, 0); r.set('farm_r', -0.9, 0, 0); r.set('thigh_l', -1.3, 0, 0.3); r.set('thigh_r', -0.5, 0, -0.3); r.set('shin_l', 1.5, 0, 0); r.set('shin_r', 0.8, 0, 0); r.set('head', -0.2, headY, 0); tiltX = 0.15; }
      else { const fl = Math.sin(t * 9) * 0.3; r.set('uarm_l', 1.2 + fl, 0, 1.3); r.set('uarm_r', 1.2 - fl, 0, -1.3); r.set('farm_l', -0.6, 0, 0); r.set('farm_r', -0.6, 0, 0); r.set('thigh_l', -0.6 + fl, 0, 0.4); r.set('thigh_r', -0.6 - fl, 0, -0.4); r.set('shin_l', 0.9, 0, 0); r.set('shin_r', 0.9, 0, 0); r.set('head', 0.2, headY, 0); tiltX = -0.1; }
      tailWag(0.7, 9);
    } else if (this.aiming) {
      r.set('uarm_l', -1.45, 0, 0.1); r.set('farm_l', -0.1, 0, 0); r.set('uarm_r', -1.2, 0, -0.35); r.set('farm_r', -1.75, 0, 0); r.set('head', -0.15, 0.25, 0);
      legs(0.4 * spd, 1); r.set('torso', 0, -0.35, 0); tailWag(0.3, 5);
    } else if (this.held) {
      // carrying something: capuchins walk upright on two legs with their hands full
      if (sp > 0.6) { const run = spd > 0.55; legs(run ? 0.9 : 0.55, 1); tiltX = run ? 0.22 : 0.06;
        r.set('head', -tiltX * 0.8 + headX, headY, 0); r.trans[r.bone('pelvis') * 3 + 1] = Math.abs(Math.sin(ph)) * (run ? 0.05 : 0.02); rigSpeed = 30; this.stepSound(a, 0.5); }
      else { r.set('thigh_l', -0.35, 0, 0.12); r.set('thigh_r', -0.35, 0, -0.12); r.set('shin_l', 0.7, 0, 0); r.set('shin_r', 0.7, 0, 0); r.set('foot_l', -0.35, 0, 0); r.set('foot_r', -0.35, 0, 0); pelvY = -0.05; r.set('head', headX, headY, 0); }
      tailWag(0.4, 3); a.idleT = 0;
    } else if (sp > 0.6 || (this.blend && this.inputMag > 0.1)) {
      a.idleT = 0; rigSpeed = 26 + sp * 3; pelvY = this.quadGait(r, ph, sp, headX, headY, t);
      if (this.blend) { r.set('head', -1.0, headY + Math.sin(t * 0.9) * 0.4, 0); }
    } else {
      // standing on all fours, looking around; after a few seconds it sits back on its haunches
      a.idleT = (a.idleT || 0) + dt; rigSpeed = 7;
      if (a.idleT < 2.6 && !this.blend) pelvY = this.quadGait(r, ph, 0, headX, headY, t);
      else pelvY = this.sitPose(r, t, headX, headY, this.blend);
    }
    // reaching into a pocket
    if (this.game.systems.pick && !this.vehicle) { r.set('uarm_r', -1.0, 0, -0.25); r.set('farm_r', -0.4, 0, 0); r.set('hand_r', -0.4, 0, 0); r.set('head', 0.2, 0, 0); }
    // held object pose: carried overhead in both hands
    if (this.held) { r.set('uarm_r', -2.6, 0, -0.25); r.set('farm_r', -0.7, 0, 0); r.set('uarm_l', -2.6, 0, 0.25); r.set('farm_l', -0.7, 0, 0); }
    // vault: hands planted on the obstacle, legs tucked through
    if (this.vaultT > 0 && !this.vehicle) { const k = 1 - this.vaultT / 0.42; tiltX = 0.9 - k * 0.8; r.set('uarm_l', -1.2 - k, 0, 0.25); r.set('uarm_r', -1.2 - k, 0, -0.25); r.set('farm_l', -0.2, 0, 0); r.set('farm_r', -0.2, 0, 0);
      r.set('thigh_l', -1.6, 0, 0.2); r.set('thigh_r', -1.5, 0, -0.2); r.set('shin_l', 1.9, 0, 0); r.set('shin_r', 1.9, 0, 0); r.set('head', -0.8, 0, 0); }
    // body dynamics on foot: follow the slope, lean with acceleration, dip and bounce back on landing, pant when tired
    if (!this.vehicle) { const ground = s === 'ground' && this.onGround && !this.mantle;
      a.acc = smooth(a.acc || 0, (sp - (a.psp ?? sp)) / Math.max(dt, 1e-3), dt, 6); a.psp = sp;
      if (ground && sp > 0.3 && this.pos[1] - terrainH(this.pos[0], this.pos[2]) < 0.3) { const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
        const hF = terrainH(this.pos[0] + fx * 0.4, this.pos[2] + fz * 0.4), hB = terrainH(this.pos[0] - fx * 0.4, this.pos[2] - fz * 0.4); a.slope = smooth(a.slope || 0, clamp(Math.atan2(hF - hB, 0.8), -0.6, 0.6), dt, 8); }
      else a.slope = smooth(a.slope || 0, 0, dt, 6);
      if (ground) { tiltX += -a.slope * 0.8 + clamp(a.acc * 0.03, -0.2, 0.2); headX += a.slope * 0.5; }
      if (this.onGround && !a.wasGround && (a.pvy || 0) < -4.5) { a.lv = (a.lv || 0) + clamp(a.pvy * 0.045, -1.2, 0); this.game.cam.shake = Math.max(this.game.cam.shake, clamp(-a.pvy * 0.012, 0, 0.25)); }
      a.wasGround = this.onGround; a.pvy = this.vel[1];
      a.lx = (a.lx || 0) + (a.lv || 0) * dt; a.lv = (a.lv || 0) + (-140 * a.lx - 13 * (a.lv || 0)) * dt; if (Math.abs(a.lx) < 1e-4 && Math.abs(a.lv) < 1e-3) { a.lx = 0; a.lv = 0; }
      pelvY += a.lx; tiltX += -a.lx * 1.8; headX += a.lx * 1.2;
      if (this.stamina < 45 && !this.melee) { const k = (45 - this.stamina) / 45, pf = t * (7 + k * 4); r.set('jaw', Math.max(jaw, 0.15 + k * 0.25 + Math.sin(pf) * 0.1), 0, 0); r.add('torso', Math.sin(pf) * 0.03 * k, 0, 0); } }
    // the tail lags behind: it swings out of turns and lifts when falling (a damped spring per axis)
    { const tt = [clamp(-(this.turnRate || 0) * Math.min(sp, 10) * 0.045, -0.75, 0.75), clamp((this.onGround ? -a.acc * 0.02 : -this.vel[1] * 0.06), -0.6, 0.6)];
      a.ts = a.ts || [0, 0, 0, 0]; for (let k = 0; k < 2; k++) { a.ts[k] += a.ts[k + 2] * dt; a.ts[k + 2] += ((tt[k] - a.ts[k]) * 45 - a.ts[k + 2] * 7) * dt; }
      if (!this.vehicle) for (let i = 1; i <= 4; i++) r.add('tail' + i, a.ts[1] * (0.12 + i * 0.06), 0, a.ts[0] * (0.1 + i * 0.07)); }
    // lean into turns when running
    if (s === 'ground' && this.onGround && sp > 3 && !this.vehicle) roll += clamp(-(this.turnRate || 0) * sp * 0.012, -0.32, 0.32);
    // apply root (a landing roll spins the whole body once, unsmoothed)
    r.pos[0] = this.pos[0]; r.pos[1] = this.pos[1]; r.pos[2] = this.pos[2]; r.yaw = this.yaw;
    if (this.rollT > 0 && !this.vehicle) { const k = 1 - this.rollT / 0.5; r.tilt = k * Math.PI * 2; pelvY -= Math.sin(k * Math.PI) * 0.25; r.set('thigh_l', -1.8, 0, 0.1); r.set('thigh_r', -1.8, 0, -0.1); r.set('shin_l', 2.1, 0, 0); r.set('shin_r', 2.1, 0, 0); r.set('uarm_l', -2.0, 0, 0.3); r.set('uarm_r', -2.0, 0, -0.3); r.set('head', 0.8, 0, 0); }
    else { if (r.tilt > Math.PI) r.tilt -= Math.PI * 2; r.tilt = smooth(r.tilt, tiltX, dt, 10); }
    r.roll = smooth(r.roll, roll, dt, 10);
    r.trans[r.bone('pelvis') * 3 + 1] += pelvY; r.trans[r.bone('pelvis') * 3 + 2] += pelvZ;
    if (this.phoneUp && !this.vehicle && this.state !== 'climb' && this.state !== 'swing' && !(this.rollT > 0)) { r.set('uarm_r', -0.95, 0.2, -0.35); r.set('farm_r', -1.8, 0.3, 0); r.set('head', 0.38, 0, 0); }   // looking at the phone
    r.show('cap', this.customize.outfit.cap); r.update(dt, rigSpeed);
    this.posture = smooth(this.posture || 0, (s === 'ground' || s === 'slide') && this.onGround && !this.held && !this.aiming && !this.melee && !this.vehicle ? 1 : 0, dt, 4);
    if (r.furInfo) { r.furInfo.vel[0] = this.vel[0]; r.furInfo.vel[1] = this.vel[1]; r.furInfo.vel[2] = this.vel[2]; }
  }
  // what the monkey looks at: Animal Control first, then a car coming at it, another player, a person close in front.
  // Returns [yaw, pitch] relative to the body, or null to let the eyes wander.
  gazeTarget(dt) { const a = this.anim, g = this.game; a.gzT = (a.gzT || 0) - dt;
    if (a.gzT <= 0) { a.gzT = 0.35; a.gz = null; if (!this.vehicle && !(this.melee) && !this.aiming) { const P = this.pos; let best = null, bs = 0;
      const cand = (pos, h, score) => { const dx = pos[0] - P[0], dz = pos[2] - P[2], d = Math.hypot(dx, dz); if (d < 0.6) return; const rel = wrapAngle(Math.atan2(dx, dz) - this.yaw); if (Math.abs(rel) > 2.0) return; const sc = score / (1 + d * 0.15) * (Math.abs(rel) < 1.2 ? 1 : 0.6); if (sc > bs) { bs = sc; best = [pos[0], pos[1] + h, pos[2]]; } };
      const N = g.npcs; for (const o of N.ac) if (o.alive && o.dist(P) < 20) cand(o.pos, 1.6, 5);
      for (const v of N.cars || []) { const sp = Math.hypot(v.vel[0], v.vel[1] || 0); if (sp > 5 && Math.hypot(v.pos[0] - P[0], v.pos[2] - P[2]) < 14) cand(v.pos, 0.8, 3.2); }
      if (g.online) for (const r of g.online.remotes.values()) if (r.p && r.p.pos && Math.hypot(r.p.pos[0] - P[0], r.p.pos[2] - P[2]) < 10) cand(r.p.pos, 0.5, 2.5);
      for (const n of N.peds) if (n.alive && n.dist(P) < 6.5) cand(n.pos, n.state === 'knocked' ? 0.2 : 1.55, n.state === 'flee' || n.state === 'chase' ? 2.4 : 1.2);
      a.gz = best; } }
    if (!a.gz) return null; const P = this.pos, dx = a.gz[0] - P[0], dz = a.gz[2] - P[2], d = Math.hypot(dx, dz);
    return [clamp(wrapAngle(Math.atan2(dx, dz) - this.yaw), -1.3, 1.3), clamp(-Math.atan2(a.gz[1] - (P[1] + 0.55), d), -0.6, 0.5)]; }
  stepSound(a, vol) { const n = Math.floor(a.phase / Math.PI); if (n !== a.lastStep) { a.lastStep = n; this.game.audio.play('step', vol); if (this.speed > 9) this.fx.push({ kind: 'step', t: 0 }); } }
  // on all fours. Primates walk with a diagonal sequence (hind left, fore right, hind right, fore left) and break into a
  // bound at speed (hinds together, fores together, the back flexing and extending, a moment in the air every stride).
  // Rotation conventions of this rig: +x pitches a bone forward for the trunk, backward for an arm; -x swings a thigh forward.
  quadGait(r, ph, sp, headX, headY, t) {
    const Q = this.Q || (this.Q = { pp: 0.85, tp: 0.7, crouch: 0.3, knee: 0.6, arm: -1.46, sh: 0.045, head: -1.25, pel: -0.026 });
    const P2 = Math.PI * 2, bound = clamp((sp - 7.5) / 3, 0, 1), walk = clamp(sp / 2.5, 0, 1);
    const amp = sp < 0.01 ? 0 : (0.32 + 0.2 * walk) * (1 - bound) + 0.85 * bound, lift = sp < 0.01 ? 0 : (0.55 + 0.35 * walk) * (1 - bound) + 1.0 * bound;
    const flex = Math.sin(ph) * 0.24 * bound, breath = sp < 0.01 ? Math.sin(t * 2.2) * 0.02 : 0;
    const pp = Q.pp + flex - 0.06 * bound, tp = Q.tp - flex * 1.3 + 0.05 * bound + breath;
    r.set('pelvis', pp, 0, Math.sin(ph) * 0.05 * (1 - bound) * walk); r.set('torso', tp, -Math.sin(ph) * 0.1 * walk * (1 - bound), 0);
    const off = (k, w, b) => (w * (1 - bound) + b * bound) * P2;               // phase offsets: walk (diagonal sequence) vs bound
    const hind = (side, o) => { const s = Math.sin(ph + o), c = Math.cos(ph + o), sd = side === 'l' ? 1 : -1;
      r.set('thigh_' + side, -pp - Q.crouch - s * amp, 0, 0.06 * sd); r.set('shin_' + side, Q.knee + Math.max(0, c) * lift, 0, 0);
      r.set('foot_' + side, -(Q.knee - Q.crouch) + 0.8 * s * amp - Math.max(0, c) * lift * 0.5, 0, 0); };     // sole flat on the ground through the stance
    const fore = (side, o) => { const s = Math.sin(ph + o), c = Math.cos(ph + o), sd = side === 'l' ? 1 : -1, bn = r.bone('uarm_' + side);
      r.set('uarm_' + side, Q.arm - (tp - Q.tp) - (pp - Q.pp) - s * amp * 0.9, 0, 0.07 * sd); r.set('farm_' + side, -0.12 - Math.max(0, c) * lift * 1.1, 0, 0);
      r.set('hand_' + side, -0.55 + Math.max(0, c) * lift * 0.6, 0, 0); r.trans[bn * 3 + 2] += Q.sh; };
    hind('l', off(0, 0, 0)); hind('r', off(0, 0.5, 0.1)); fore('l', off(0, 0.75, 0.5)); fore('r', off(0, 0.25, 0.6));
    const look = sp < 0.01 ? 1 : 0.4;
    r.set('head', Q.head - (tp - Q.tp) - (pp - Q.pp) + headX * look - flex * 0.3, headY * look, 0);
    for (let i = 1; i <= 4; i++) r.set('tail' + i, (i === 1 ? -0.75 : 0.3) + Math.sin(t * (2 + sp * 0.6) + i * 0.9) * 0.08 * (1 + bound) - flex * 0.3, 0, Math.sin(t * 1.3 + i * 0.6) * (0.12 + 0.1 * walk));
    if (sp > 0.6) this.stepSound(this.anim, bound > 0.5 ? 0.7 : 0.4);
    r.trans[r.bone('pelvis') * 3 + 1] = bound * Math.max(0, Math.sin(ph + 0.6)) * 0.1 + (1 - bound) * Math.abs(Math.sin(ph * 2)) * 0.012 * walk;
    return Q.pel - 0.03 * bound;
  }
  // sitting on its haunches, knees up, hands down between the feet; in disguise it scratches and grooms
  sitPose(r, t, headX, headY, scratchy) {
    const S = this.S || (this.S = { pp: -0.15, tp: 0.35, thigh: -1.85, shin: 1.15, foot: 0.85, uarm: -0.12, farm: -0.85, pel: -0.35, head: -0.25 });
    const breath = Math.sin(t * 2.2) * 0.015, scratch = scratchy || Math.sin(t * 0.37) > 0.8 ? Math.sin(t * 15) : 0;
    r.set('pelvis', S.pp, 0, 0); r.set('torso', S.tp + breath, Math.sin(t * 0.6) * 0.08, 0);
    for (const sd of ['l', 'r']) { const k = sd === 'l' ? 1 : -1; r.set('thigh_' + sd, S.thigh, 0, 0.22 * k); r.set('shin_' + sd, S.shin, 0, 0); r.set('foot_' + sd, S.foot, 0, -0.1 * k); }
    r.set('uarm_l', S.uarm, 0, 0.12); r.set('farm_l', S.farm, 0, 0); r.set('hand_l', -0.6, 0, 0);
    if (scratch) { r.set('uarm_r', -2.3, 0, -0.5); r.set('farm_r', -1.9 - scratch * 0.25, 0, 0); r.set('head', S.head + 0.2, headY - 0.3, 0.25); }
    else { r.set('uarm_r', S.uarm, 0, -0.12); r.set('farm_r', S.farm, 0, 0); r.set('hand_r', -0.6, 0, 0); r.set('head', S.head + headX, headY, 0); }
    for (let i = 1; i <= 4; i++) r.set('tail' + i, i === 1 ? 0.15 : 0.12 + Math.sin(t * 0.8 + i) * 0.06, 0, Math.sin(t * 0.5 + i * 0.7) * 0.15);
    return S.pel + breath * 0.3;
  }
  poseMelee(r, m, t) {
    const p = clamp(m.t / m.dur, 0, 1); const sw = Math.sin(p * Math.PI);
    if (m.kind === 'counter') { r.set('uarm_r', -2.0 * sw - 0.3, 0, -0.3); r.set('farm_r', -0.3, 0, 0); r.set('uarm_l', -1.8 * sw, 0, 0.3); r.set('thigh_l', -1.2 * sw, 0, 0.2); r.set('shin_l', 0.3, 0, 0); r.set('torso', 0.3 * sw, -0.5 * sw, 0); }
    else if (m.kind === 'finisher') { r.set('uarm_l', -2.6 + sw * 1.6, 0, 0.3); r.set('uarm_r', -2.6 + sw * 1.6, 0, -0.3); r.set('farm_l', -0.4, 0, 0); r.set('farm_r', -0.4, 0, 0); r.set('torso', sw * 0.8, 0, 0); r.set('head', 0.6 * sw, 0, 0); }
    else if (m.kind === 'jab') { r.set('uarm_r', -1.5 * sw - 0.3, 0, -0.2); r.set('farm_r', -1.4 * (1 - sw) - 0.1, 0, 0); r.set('uarm_l', -0.6, 0, 0.5); r.set('farm_l', -1.6, 0, 0); r.set('torso', 0, -0.4 * sw, 0); r.set('head', -0.2, 0.3 * sw, 0); r.set('thigh_l', -0.5, 0, 0.3); r.set('thigh_r', 0.2, 0, -0.3); r.set('shin_l', 0.7, 0, 0); r.set('shin_r', 0.3, 0, 0); }
    else if (m.kind === 'hook') { r.set('uarm_l', -1.4 * sw - 0.5, 0, 1.0 * (1 - sw) + 0.2); r.set('farm_l', -1.2, 0, 0); r.set('uarm_r', -0.6, 0, -0.5); r.set('farm_r', -1.6, 0, 0); r.set('torso', 0, 0.6 * sw - 0.2, 0); r.set('head', -0.2, -0.4 * sw, 0); r.set('thigh_r', -0.5, 0, -0.3); r.set('shin_r', 0.7, 0, 0); }
    else if (m.kind === 'whip') { const spin = p * Math.PI * 2; r.set('torso', 0.2, spin, 0); r.set('head', -0.3, 0, 0); r.set('uarm_l', -0.2, 0, 1.4); r.set('uarm_r', -0.2, 0, -1.4); for (let i = 1; i <= 4; i++) r.set('tail' + i, -0.2, 0, Math.sin(spin + i * 0.5) * 0.8); r.set('thigh_l', -0.8, 0, 0.5); r.set('shin_l', 1.2, 0, 0); r.set('thigh_r', -0.3, 0, -0.4); r.trans[r.bone('pelvis') * 3 + 1] = -0.2; }
    else if (m.kind === 'dive') { r.set('thigh_l', -1.5, 0, 0.3); r.set('shin_l', 0.1, 0, 0); r.set('thigh_r', 0.4, 0, -0.3); r.set('shin_r', 1.3, 0, 0); r.set('uarm_l', -2.4, 0, 0.5); r.set('uarm_r', -2.4, 0, -0.5); r.set('head', -0.4, 0, 0); r.set('torso', 0.2, 0, 0); }
  }
  // ---------------------------------------------------------------- combat
  startMelee() {
    if (this.melee || this.stunT > 0 || this.netT > 0 || this.vehicle) return false;
    if (!this.onGround && this.vel[1] < -2 && !this.mantle) { this.melee = { kind: 'dive', t: 0, dur: 0.6, hit: true }; this.vel[1] = -16; const f = [Math.sin(this.yaw), 0, Math.cos(this.yaw)]; this.vel[0] += f[0] * 6; this.vel[2] += f[2] * 6; this.game.audio.play('whoosh'); return true; }
    const kinds = ['jab', 'hook', 'whip']; const idx = (this.meleeIdx || 0) % 3; this.meleeIdx = idx + 1; this.meleeResetT = 0.9;
    this.melee = { kind: kinds[idx], t: 0, dur: idx === 2 ? 0.5 : 0.32, hit: false, idx };
    if (this.counterT > 0) { this.counterT = 0; this.melee = { kind: 'counter', t: 0, dur: 0.38, hit: false, idx: 1 };                     // after a perfect dodge: zip to whoever swung
      const tg = this.game.npcs.ac.concat(this.game.npcs.goons).filter(t => t.alive && t.state !== 'knocked' && t.dist(this.pos) < 8).sort((a, b) => a.dist(this.pos) - b.dist(this.pos))[0];
      if (tg) { const d = V3.sub(tg.pos, this.pos), L = Math.hypot(d[0], d[2]) || 1; this.yaw = Math.atan2(d[0], d[2]); if (L > 1.3) { this.pos[0] += d[0] / L * (L - 1.2); this.pos[2] += d[2] / L * (L - 1.2); this.fx.push({ kind: 'dash', t: 0 }); } this.vel = [0, this.vel[1], 0]; return true; } }
    else { const down = [...this.game.npcs.ac, ...this.game.npcs.goons, ...this.game.npcs.peds].find(t => t.alive && t.state === 'knocked' && !t.flying && t.dist(this.pos) < 2.0 && t.knock < 14); if (down) { this.melee = { kind: 'finisher', t: 0, dur: 0.45, hit: false, idx: 2 }; const d = V3.sub(down.pos, this.pos); this.yaw = Math.atan2(d[0], d[2]); return true; } }
    // lunge toward the nearest target
    const tgt = this.game.combat.nearestTarget(this.pos, 3.2, this.yaw); if (tgt) { const d = V3.sub(tgt.pos, this.pos); const L = Math.hypot(d[0], d[2]) || 1; this.yaw = Math.atan2(d[0] / L, d[2] / L); if (L > 1.2) { this.vel[0] += d[0] / L * 5; this.vel[2] += d[2] / L * 5; } }
    else { this.vel[0] += Math.sin(this.yaw) * 2.5; this.vel[2] += Math.cos(this.yaw) * 2.5; }
    this.game.audio.play('whoosh'); return true;
  }
  handPos() { return this.rig.jointPos('hand_r'); }
}
