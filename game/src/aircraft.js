// ============================================================================ aircraft.js
// Ten aircraft and five submarines. Their specs join VEH / HANDLING (vehicles.js) so entering, exiting, online sync,
// the HUD and the camera all treat them as vehicles; Vehicle.physics hands them to their own flight / dive models here.
//   heli    - helicopters, the hoverbike and the blimp: Space climbs, C / Ctrl descends, W/S fly forward/back, A/D turn
//   plane   - W/S throttle, A/D bank and turn, Space pulls up, C / Ctrl pushes down, Shift = afterburner (the jet)
//   balloon - Space fires the burner (rise), C vents (sink), W/S/A/D drift and turn the basket; the wind does the rest
//   sub     - W/S thrust, A/D turn, Space rises, C / Ctrl dives; it can't leave the water
// Bail out of anything flying high and the monkey pops a parachute. Meshes and the airfield: airmesh.js.
'use strict';

const AIRFIELD = { x: 706, z: 300, len: 440, wid: 96, rwz: -28, rww: 30, apz: 6,
  stands: [[-125, 18, 9, 7], [-80, 18, 9, 7], [-35, 18, 9.5, 7.5], [40, 22, 14, 8]], pads: [[-195, 26], [-170, 26]],
  hangars: [[-125, 40, 18, 7.5, 9], [-80, 40, 18, 7.5, 9], [-35, 40, 18, 7.5, 9]], tower: [150, 30], sock: [196, 8] };
const AIR_CEIL = 460;

{ const A = (o) => Object.assign({ wheel: null, wheels: [], r: 0.3, paint: 1 }, o);
  Object.assign(VEH, {
    heli: A({ camD: 4, camY: 0.6, name: 'Bananacopter', aid: 'air_heli', fly: 'heli', maxS: 40, acc: 10, turn: 1.7, climb: 9, tilt: 0.3, seatY: 1.25, seatZ: 0.9, seatX: 0.32, len: 2.3, wid: 1.0, value: 7000, tint: [0.98, 0.82, 0.1], tall: 3, cullR: 6,
      spin: [{ m: 'rot_main', p: [0, 2.45, 0], ax: 'y', k: 1 }, { m: 'rot_tail', p: [0.3, 1.95, -5.12], ax: 'x', k: 1.7 }] }),
    acheli: A({ camD: 4, camY: 0.6, name: 'Animal Control Chopper', aid: 'air_acheli', fly: 'heli', maxS: 44, acc: 11, turn: 1.8, climb: 10, tilt: 0.3, seatY: 1.25, seatZ: 0.9, seatX: 0.32, len: 2.3, wid: 1.0, value: 9000, tint: [0.96, 0.96, 0.95], tall: 3, cullR: 6, acHeli: 1,
      spin: [{ m: 'rot_main', p: [0, 2.45, 0], ax: 'y', k: 1 }, { m: 'rot_tail', p: [0.3, 1.95, -5.12], ax: 'x', k: 1.7 }] }),
    hoverbike: A({ camD: 1.5, camY: 0, name: 'Sky Scooter', aid: 'air_hoverbike', fly: 'heli', hover: 1.1, maxS: 46, acc: 16, turn: 2.3, climb: 9, tilt: 0.38, seatY: 1.2, seatZ: -0.2, len: 1.6, wid: 0.6, value: 5200, tint: [0.15, 0.85, 0.75], waterOK: 1, open: 1, cullR: 3,
      spin: [{ m: 'fan_hb', p: [0, 0.55, 1.35], ax: 'y', k: 1.5 }, { m: 'fan_hb', p: [0, 0.55, -1.25], ax: 'y', k: -1.5 }] }),
    cub: A({ camD: 7, camY: 0.6, name: 'Coconut Cub', aid: 'air_cub', fly: 'plane', maxS: 50, acc: 11, turn: 0.95, stall: 15, pitchRate: 0.85, agility: 1.8, seatY: 1.35, seatZ: 0.45, len: 2.6, wid: 0.7, span: 5.6, value: 6000, tint: [0.97, 0.9, 0.55], tall: 2.6, cullR: 7,
      spin: [{ m: 'prop2', p: [0, 1.3, 2.4], ax: 'z', k: 1.6 }] }),
    biplane: A({ camD: 6, camY: 0.5, name: 'Barnstormer', aid: 'air_biplane', fly: 'plane', maxS: 46, acc: 12, turn: 1.2, stall: 13, pitchRate: 1.0, agility: 2.2, seatY: 1.9, seatZ: -0.55, len: 2.4, wid: 0.7, span: 4.4, value: 6500, tint: [0.75, 0.12, 0.1], open: 1, tall: 2.8, cullR: 6,
      spin: [{ m: 'prop2', p: [0, 1.2, 2.45], ax: 'z', k: 1.6 }] }),
    seaplane: A({ camD: 7, camY: 0.8, name: 'Lagoon Hopper', aid: 'air_seaplane', fly: 'plane', maxS: 48, acc: 10, turn: 0.85, stall: 16, pitchRate: 0.8, agility: 1.7, seatY: 2.15, seatZ: 0.45, len: 2.8, wid: 0.8, span: 6.2, value: 7500, tint: [0.95, 0.95, 0.93], waterOK: 1, float: 1, tall: 3.4, cullR: 7,
      spin: [{ m: 'prop3', p: [0, 2.1, 2.6], ax: 'z', k: 1.6 }] }),
    jet: A({ camD: 8, camY: 0.5, name: 'Silverback Jet', aid: 'air_jet', fly: 'plane', maxS: 105, acc: 20, turn: 1.1, stall: 30, pitchRate: 1.15, agility: 3.2, boost: 1, seatY: 1.85, seatZ: 1.35, len: 4.5, wid: 0.9, span: 4.6, value: 25000, tint: [0.55, 0.58, 0.62], tall: 3.2, cullR: 7, spin: [] }),
    gyro: A({ camD: 4, camY: 0.6, name: 'Gyrocopter', aid: 'air_gyro', fly: 'plane', maxS: 32, acc: 10, turn: 1.3, stall: 9, pitchRate: 1.0, agility: 2.4, seatY: 1.1, seatZ: -0.3, len: 1.5, wid: 0.6, value: 4200, tint: [0.95, 0.5, 0.1], open: 1, gyro: 1, tall: 2.8, cullR: 5,
      spin: [{ m: 'rot_gyro', p: [0, 2.66, -0.2], ax: 'y', k: 0.9 }, { m: 'prop2', p: [0, 1.05, -1.4], ax: 'z', k: -1.6 }] }),
    balloon: A({ camD: 13, camY: 5, name: 'Hot Air Balloon', aid: 'air_balloon', fly: 'balloon', maxS: 7, acc: 1.2, turn: 0.6, climb: 5, seatY: 0.85, seatZ: 0, len: 0.8, wid: 0.8, value: 3000, waterOK: 1, open: 1, tall: 14, cullR: 9, cullY: 7, spin: [] }),
    blimp: A({ camD: 16, camY: 3.5, name: 'Banana Blimp', aid: 'air_blimp', fly: 'heli', maxS: 17, acc: 3, turn: 0.45, climb: 3.2, tilt: 0.06, seatY: 0.95, seatZ: 1.0, len: 2.0, wid: 0.9, value: 12000, tint: [0.98, 0.84, 0.15], waterOK: 1, blimp: 1, tall: 7.6, cullR: 12, cullY: 4,
      spin: [{ m: 'prop3', p: [1.8, 1.25, -0.6], ax: 'z', k: 1.2 }, { m: 'prop3', p: [-1.8, 1.25, -0.6], ax: 'z', k: -1.2 }] }),
    sub: A({ camD: 2, camY: 0.3, name: 'Banana Sub', aid: 'sub_banana', sub: 1, maxS: 13, acc: 4, turn: 0.9, dive: 4, draft: 1.0, seatY: 2.5, seatZ: 0.27, len: 3.0, wid: 1.1, value: 8000, tint: [0.98, 0.82, 0.12], open: 1, cullR: 4,
      spin: [{ m: 'prop_sub', p: [0, 1.05, -3.32], ax: 'z', k: 1.2 }] }),
    bubble: A({ camD: 1.5, camY: 0, name: 'Coral Explorer', aid: 'sub_bubble', sub: 1, maxS: 9, acc: 3.5, turn: 1.1, dive: 3.5, draft: 0.65, seatY: 1.05, seatZ: 0.15, len: 1.4, wid: 1.2, value: 6000, tint: [0.95, 0.95, 0.93], cullR: 3,
      spin: [{ m: 'prop_small', p: [1.35, 0.75, -1.38], ax: 'z', k: 1.5 }, { m: 'prop_small', p: [-1.35, 0.75, -1.38], ax: 'z', k: -1.5 }] }),
    seascoot: A({ camD: 0.5, camY: 0, name: 'Sea Scooter', aid: 'sub_scoot', sub: 1, maxS: 11, acc: 6, turn: 2.0, dive: 4.5, draft: 0.5, seatY: 1.05, seatZ: -0.2, len: 1.3, wid: 0.45, value: 1500, tint: [0.98, 0.55, 0.1], open: 1, cullR: 2,
      spin: [{ m: 'prop_small', p: [0, 0.55, -1.22], ax: 'z', k: 2 }] }),
    barracuda: A({ camD: 3, camY: 0, name: 'Barracuda', aid: 'sub_barracuda', sub: 1, maxS: 22, acc: 7, turn: 1.2, dive: 6, draft: 0.95, seatY: 1.25, seatZ: 1.5, len: 3.8, wid: 0.95, value: 14000, tint: [0.12, 0.14, 0.18], cullR: 5,
      spin: [{ m: 'prop_sub', p: [0, 0.95, -4.24], ax: 'z', k: 1.6 }] }),
    deepsea: A({ camD: 2, camY: 0, name: 'Deep Grouper', aid: 'sub_deep', sub: 1, maxS: 10, acc: 3, turn: 0.9, dive: 5, draft: 0.9, maxDepth: 58, seatY: 0.95, seatZ: 1.2, len: 2.2, wid: 1.05, value: 11000, tint: [0.95, 0.45, 0.1], cullR: 4,
      spin: [{ m: 'prop_small', p: [1.25, 1.0, -2.15], ax: 'z', k: 1.4 }, { m: 'prop_small', p: [-1.25, 1.0, -2.15], ax: 'z', k: -1.4 }] }),
  });
  const H = (mass) => ({ mass, grip: 1, steer: 0.5, power: 0, roll: 0, pitch: 0, brake: 6 });
  Object.assign(HANDLING, { heli: H(2200), acheli: H(2600), hoverbike: H(380), cub: H(900), biplane: H(1000), seaplane: H(1300), jet: H(6000), gyro: H(450), balloon: H(600), blimp: H(4000),
    sub: H(9000), bubble: H(3000), seascoot: H(140), barracuda: H(6000), deepsea: H(8000) });
}
const AIR_KINDS = ['heli', 'acheli', 'hoverbike', 'cub', 'biplane', 'seaplane', 'jet', 'gyro', 'balloon', 'blimp'], SUB_KINDS = ['sub', 'bubble', 'seascoot', 'barracuda', 'deepsea'];

// the surface under an aircraft: buildings, the airfield and terrain; water too for the ones that float or hover on it
function airGround(v) { const W = v.g.W, s = v.spec; let gy = W.groundAt(v.pos[0], v.pos[2], v.pos[1] + 0.6, 0, v.tmp, v.col).y;
  if (s.waterOK && !v.wrecked) gy = Math.max(gy, W.waterLevelAt(v.pos[0], v.pos[2]) - (s.float ? 0.08 : 0)); return gy; }

// ---------------------------------------------------------------- helicopters, the hoverbike, the blimp
function heliStep(v, dt, inp) {
  const s = v.spec, on = !!(v.player && inp && !v.wrecked);
  let up = on ? (inp.jump ? 1 : 0) - (inp.crouch ? 1 : 0) : 0; const thr = on ? inp.z : 0, st = on ? -inp.x : 0, boost = on && inp.sprint ? 1.3 : 1;
  v.eng = smooth(v.eng || 0, on ? 1 : 0, dt, on ? (s.blimp ? 2 : s.hover ? 4 : 1.6) : 0.35);
  const gy = airGround(v), alt = v.pos[1] - gy, power = s.blimp ? (v.wrecked ? 0 : 1) : clamp((v.eng - 0.55) / 0.35, 0, 1);
  // W on the ground lifts off gently (so it never just sits there); the hoverbike floats at its own hover height
  if (on && up === 0 && alt < 0.5 && (Math.abs(thr) > 0 || Math.abs(st) > 0)) up = 0.4;
  if (s.hover && on && up >= 0 && alt < s.hover) up = Math.max(up, (s.hover - alt) * 1.2);
  if (power > 0) v.vy = smooth(v.vy, up * s.climb * boost * (up < 0 ? 0.85 : 1) * power - (s.blimp ? 0 : (1 - power) * 5), dt, s.blimp ? 0.9 : 2.2);
  else v.vy -= GRAV * dt;
  const flying = alt > 0.3 || v.vy > 0.3, f = v.fwd;
  let vf = v.vel[0] * f[0] + v.vel[1] * f[2], vl = v.vel[0] * f[2] - v.vel[1] * f[0];
  const want = flying && power > 0 ? thr * s.maxS * boost * (thr < 0 ? 0.45 : 1) : 0;
  vf = smooth(vf, want, dt, flying ? s.acc / s.maxS : 5); vl = smooth(vl, 0, dt, flying ? (s.blimp ? 0.5 : 1.3) : 6);
  v.w = smooth(v.w, st * s.turn * (power > 0.3 ? 1 : 0) * (flying ? 1 : 0.4), dt, s.blimp ? 1.2 : 4);
  v.yaw += v.w * dt; const g2 = v.fwd;
  v.vel[0] = g2[0] * vf + g2[2] * vl; v.vel[1] = g2[2] * vf - g2[0] * vl;
  v.pos[0] += v.vel[0] * dt; v.pos[2] += v.vel[1] * dt; v.pos[1] = Math.min(v.pos[1] + v.vy * dt, AIR_CEIL);
  const gy2 = airGround(v);
  if (v.pos[1] <= gy2) { const imp = -v.vy; v.pos[1] = gy2; if (imp > 11 && v.t > (v.hitCd || 0)) { v.hitCd = v.t + 0.5; v.dent(imp > 16 ? 20 : 4); } if (v.vy < 0) v.vy = 0; }
  v.air = v.pos[1] - gy2 > 0.6; v.speed = v.speedOut = vf;
  v.slopeP = smooth(v.slopeP, flying ? clamp(vf / s.maxS * (s.tilt || 0.3) + (want - vf) / s.maxS * (s.blimp ? 0.05 : 0.3), -0.35, 0.45) : 0, dt, 3);
  v.slopeR = smooth(v.slopeR, flying ? clamp(-v.w * (s.blimp ? 0.1 : 0.3) * clamp(Math.abs(vf) / 10, 0.2, 1), -0.5, 0.5) : 0, dt, 3);
  v.rpm = 0.2 + 0.8 * v.eng * (0.75 + 0.25 * Math.abs(up)); v.thrUI = v.eng;
}

// ---------------------------------------------------------------- planes (and the gyrocopter)
function planeStep(v, dt, inp) {
  const s = v.spec, on = !!(v.player && inp && !v.wrecked);
  const pitchIn = on ? (inp.jump ? 1 : 0) - (inp.crouch ? 1 : 0) : 0, bankIn = on ? -inp.x : 0, thrIn = on ? inp.z : 0, boost = !!(on && inp.sprint && s.boost);
  v.thr = clamp((v.thr || 0) + (on ? thrIn * 0.75 : -1.5) * dt, 0, 1); v.boostOn = boost && v.thr > 0.4;
  v.eng = smooth(v.eng || 0, on ? 0.3 + 0.7 * v.thr : 0, dt, 2);
  let as = v.as || 0; const T = v.wrecked ? 0 : s.acc * v.thr * (boost ? 1.7 : 1), D = s.acc / (s.maxS * s.maxS) * as * as;
  if (!v.air) {
    const brake = thrIn < 0 && v.thr < 0.05 ? 9 : 0.5;
    as = Math.max(0, as + (T - D - brake * Math.min(1, as)) * dt);
    v.pp = 0; v.bank = smooth(v.bank || 0, 0, dt, 4);
    v.w = bankIn * 0.75 * clamp(as / 5, 0, 1) * (as > s.stall ? 0.4 : 1); v.yaw += v.w * dt;
    if (as > s.stall * 1.08 && (pitchIn > 0 || as > s.stall * 1.5)) { v.air = true; v.pp = 0.16; v.sink = 0; if (v.player) v.g.ui.toast('Airborne!', 1.2); }
  } else {
    as = Math.max(0, as + (T - D - GRAV * 0.8 * Math.sin(v.pp || 0)) * dt);
    const lift = s.gyro ? clamp(as / s.stall, 0, 1) : clamp((as - s.stall * 0.7) / (s.stall * 0.3), 0, 1);
    v.pp = (v.pp || 0) + pitchIn * s.pitchRate * dt * clamp(as / s.stall, 0.25, 1.2);
    if (!pitchIn) v.pp = smooth(v.pp, 0, dt, 0.35);
    if (lift < 1) v.pp -= (1 - lift) * (s.gyro ? 0.4 : 1.1) * dt;
    v.pp = clamp(v.pp, -1.25, 0.8);
    v.bank = smooth(v.bank || 0, bankIn * 0.9, dt, 2.6);
    v.w = clamp(11 * Math.tan(v.bank) / Math.max(as, 8) * (s.agility || 1.6), -s.turn, s.turn) * Math.max(lift, 0.3); v.yaw += v.w * dt;
    v.sink = smooth(v.sink || 0, (1 - lift) * (s.gyro ? 5 : 13), dt, 1.2);
  }
  v.as = as; const cp = Math.cos(v.pp || 0), f = v.fwd;
  v.vel[0] = f[0] * as * cp; v.vel[1] = f[2] * as * cp; v.vy = v.air ? as * Math.sin(v.pp) - (v.sink || 0) : 0;
  v.pos[0] += v.vel[0] * dt; v.pos[2] += v.vel[1] * dt; v.pos[1] = Math.min(v.pos[1] + v.vy * dt, AIR_CEIL);
  const gy = airGround(v);
  if (v.air) { if (v.pos[1] <= gy) { const imp = -v.vy, hard = imp > 7.5 || v.pp < -0.38 || Math.abs(v.bank) > 0.6;
      v.pos[1] = gy; v.air = false; v.sink = 0; v.pp = 0;
      if (hard && v.t > (v.hitCd || 0)) { v.hitCd = v.t + 0.6; v.dent(imp > 13 || as > s.maxS * 0.7 ? 20 : 5); v.as *= 0.5; if (v.player) v.g.cam.shake = 0.6; }
      else if (v.player) { v.g.audio.play('land', 0.5); v.g.cam.shake = Math.min(0.3, imp * 0.04); if (imp < 3.5 && !v.wrecked) v.g.player.addFlow(10, 'SMOOTH LANDING'); } } }
  else { if (gy < v.pos[1] - 0.6) { v.air = true; v.pp = -0.05; } else v.pos[1] = gy; }
  v.speed = v.speedOut = as;
  v.slopeP = -(v.pp || 0); v.slopeR = -(v.bank || 0) + (v.air ? 0 : 0);
  v.rpm = 0.2 + 0.85 * v.eng; v.thrUI = v.thr;
}

// ---------------------------------------------------------------- hot air balloon
function balloonStep(v, dt, inp) {
  const s = v.spec, on = !!(v.player && inp && !v.wrecked);
  v.burn = on && inp.jump; const vent = on && inp.crouch;
  v.heat = clamp((v.heat ?? 0.35) + (v.burn ? 0.42 : -0.07) * dt - (vent ? 0.3 * dt : 0), 0, 1);
  v.vy = smooth(v.vy, (v.heat - 0.42) * 9, dt, 0.8);
  const gy = airGround(v), aloft = v.pos[1] - gy > 0.4;
  const wind = aloft ? [1.4 * Math.min(1, (v.pos[1] - gy) / 30), 0.7 * Math.min(1, (v.pos[1] - gy) / 30)] : [0, 0];
  v.w = smooth(v.w, (on ? -inp.x : 0) * s.turn, dt, 2); v.yaw += v.w * dt;
  const f = v.fwd, push = on ? inp.z * s.maxS * (aloft ? 1 : 0.15) : 0;
  v.vel[0] = smooth(v.vel[0], wind[0] + f[0] * push, dt, aloft ? 0.5 : 4); v.vel[1] = smooth(v.vel[1], wind[1] + f[2] * push, dt, aloft ? 0.5 : 4);
  v.pos[0] += v.vel[0] * dt; v.pos[2] += v.vel[1] * dt; v.pos[1] = Math.min(v.pos[1] + v.vy * dt, AIR_CEIL);
  const g2 = airGround(v); if (v.pos[1] <= g2) { if (v.vy < -6 && v.t > (v.hitCd || 0)) { v.hitCd = v.t + 1; v.dent(2); } v.pos[1] = g2; if (v.vy < 0) v.vy = 0; }
  v.air = v.pos[1] - g2 > 0.6; v.speed = v.speedOut = Math.hypot(v.vel[0], v.vel[1]);
  v.slopeP = smooth(v.slopeP, 0, dt, 2); v.slopeR = smooth(v.slopeR, Math.sin(v.t * 0.7) * 0.02, dt, 2);
  v.eng = v.burn ? 1 : smooth(v.eng || 0, 0, dt, 3); v.rpm = 0.15 + 0.5 * v.eng; v.thrUI = v.heat;
}

// ---------------------------------------------------------------- submarines
function subStep(v, dt, inp) {
  const s = v.spec, W = v.g.W, on = !!(v.player && inp && !v.wrecked);
  const thr = on ? inp.z : 0, st = on ? -inp.x : 0, up = on ? (inp.jump ? 1 : 0) - (inp.crouch ? 1 : 0) : 0, boost = on && inp.sprint ? 1.3 : 1;
  const wl = W.waterLevelAt(v.pos[0], v.pos[2]), top = wl - s.draft, f = v.fwd;
  let vf = v.vel[0] * f[0] + v.vel[1] * f[2], vl = v.vel[0] * f[2] - v.vel[1] * f[0];
  vf = smooth(vf, thr * s.maxS * boost * (thr < 0 ? 0.45 : 1), dt, s.acc / s.maxS); vl = smooth(vl, 0, dt, 2.5);
  v.w = smooth(v.w, st * s.turn * clamp(Math.abs(vf) / 3 + 0.35, 0, 1), dt, 3); v.yaw += v.w * dt;
  v.vy = smooth(v.vy, up * s.dive, dt, 1.6);
  const g2 = v.fwd; v.vel[0] = g2[0] * vf + g2[2] * vl; v.vel[1] = g2[2] * vf - g2[0] * vl;
  const nx = v.pos[0] + v.vel[0] * dt, nz = v.pos[2] + v.vel[1] * dt, bedN = terrainH(nx, nz), wlN = W.waterLevelAt(nx, nz);
  if (bedN < v.pos[1] - 0.05 && bedN < wlN - s.draft - 0.15) { v.pos[0] = nx; v.pos[2] = nz; }
  else { const imp = Math.abs(vf); v.vel[0] *= -0.25; v.vel[1] *= -0.25; if (v.player && imp > 3 && v.t > (v.hitCd || 0)) { v.hitCd = v.t + 0.6; v.g.audio.play('hit', 0.6); v.g.cam.shake = 0.25; if (imp > 9) v.dent(1); } }
  v.pos[1] += v.vy * dt;
  const bed = terrainH(v.pos[0], v.pos[2]), floor = Math.max(bed + 0.12, wl - (s.maxDepth || 45));
  if (v.pos[1] > top) { v.pos[1] = top + Math.sin(v.t * 1.7) * 0.04; if (v.vy > 0) v.vy = 0; }
  if (v.pos[1] < floor) { v.pos[1] = floor; if (v.vy < 0) v.vy = 0; }
  v.submerged = v.pos[1] < top - 1.2; v.air = false; v.speed = v.speedOut = vf;
  v.slopeP = smooth(v.slopeP, clamp(-v.vy * 0.07 + (v.submerged ? 0 : Math.sin(v.t * 1.3) * 0.02), -0.3, 0.3), dt, 2); v.slopeR = smooth(v.slopeR, clamp(-v.w * 0.25, -0.25, 0.25), dt, 2);
  v.eng = smooth(v.eng || 0, on ? 0.3 + 0.7 * Math.abs(thr) : 0, dt, 2); v.rpm = 0.2 + 0.6 * v.eng; v.thrUI = v.eng; v.depth = Math.max(0, top - v.pos[1]);
  if (v.submerged && Math.abs(vf) > 1 && v.player) { v.bubT = (v.bubT || 0) - dt; if (v.bubT <= 0) { v.bubT = 0.12; const b = v.fwd; v.g.combat.fx.push({ pos: [v.pos[0] - b[0] * s.len, v.pos[1] + 0.9, v.pos[2] - b[2] * s.len], t: 0.9, kind: 'smoke', life: 0.9, s: 0.25 }); } }
}

// ---------------------------------------------------------------- hooks into the vehicle code
{
  const _phys = Vehicle.prototype.physics;
  Vehicle.prototype.physics = function (dt, thr, st, brake, hb) {
    const s = this.spec; if (!s.fly && !s.sub) return _phys.call(this, dt, thr, st, brake, hb);
    const inp = this.player ? this.inp : null, n = Math.min(6, Math.max(1, Math.ceil(dt * 60))), h = dt / n;
    for (let i = 0; i < n; i++) { if (s.sub) subStep(this, h, inp); else if (s.fly === 'plane') planeStep(this, h, inp); else if (s.fly === 'balloon') balloonStep(this, h, inp); else heliStep(this, h, inp); }
    // walls, buildings and other cars: the shared two-sphere collision; near the ground, ignore what's just underneath
    const airKeep = this.air; if (s.fly) this.air = this.pos[1] - airGround(this) > 1.6;
    const before = Math.hypot(this.vel[0], this.vel[1]); this.collide(dt); const lost = before - Math.hypot(this.vel[0], this.vel[1]); this.air = airKeep;
    if (s.fly === 'plane') { if (lost > 2) this.as = Math.max(0, (this.as || 0) - lost); this.speed = this.speedOut = this.as || 0; if (this.air && lost > 14) this.dent(20); }
    else if (s.fly && this.air && lost > 16) this.dent(20);
    if (s.fly) { const W = this.g.W, wl = W.waterLevelAt(this.pos[0], this.pos[2]);
      if (!s.waterOK && this.pos[1] < wl - 0.4 && !this.wrecked) { this.dent(30); if (this.player) this.g.ui.toast('Splashdown. That one is going to the bottom.', 2.5); }
      if (this.wrecked && this.pos[1] < wl) { this.pos[1] = Math.max(terrainH(this.pos[0], this.pos[2]) + 0.1, this.pos[1] - 1.2 * dt); this.vel[0] *= 0.95; this.vel[1] *= 0.95; } }
    if (!this.pos.every(Number.isFinite)) { this.pos = [this.col.cx || 0, 2, this.col.cz || 0]; this.vel = [0, 0]; this.vy = 0; this.as = 0; }
    this.col.move(this.pos[0], this.pos[1], this.pos[2], this.yaw); this.t += dt;
  };
  const V = Vehicles.prototype;
  // flying / diving: the usual drive() only while rolling on the ground or floating at the surface (horn, people in the way)
  const _drive = V.drive;
  V.drive = function (v, dt, input) { const s = v.spec; if (!s.fly && !s.sub) return _drive.call(this, v, dt, input);
    v.inp = input; if (!v.air && !v.submerged) return _drive.call(this, v, dt, input);
    v.physics(dt, input.z, -input.x, false, false); this.g.audio.engineSound(true, v.rpm, Math.max(0, v.thrUI || 0), v.P.mass);
    if (input.horn && v.horn <= 0) { v.horn = 0.5; this.g.audio.play('honk'); } v.horn -= dt; };
  // aircraft left in the air keep flying (and falling); subs and balloons settle
  const _update = V.update;
  V.update = function (dt, input) { _update.call(this, dt, input);
    // Animal Control at the car door (npc.js): the grab fades when they let go; pulling away hard knocks the officer down
    const p = this.g.player; if (p.carGrab > 0) { const held = this.g.time - (p.carGrabT || 0) < 0.25, o = p.carGrabBy;
      if (p.vehicle && o && o.alive && Math.abs(p.vehicle.speed) > 5 && this.g.time - (p.carGrabT || 0) < 0.5) { o.stun = 1.4; o.staggered = true; p.carGrabBy = null; p.carGrab = Math.max(0, p.carGrab - 0.35); this.g.ui.toast('Shook them off!', 1.4); p.addFlow(8, 'DOOR SLAM'); }
      else if (!held || !p.vehicle) p.carGrab = Math.max(0, p.carGrab - dt * 0.7); }
    for (const v of this.list) { const s = v.spec; if (!v.alive || v.player || v.remote || !(s.fly || s.sub) || v.pushT > 0) continue;
      if (v.air || (v.eng || 0) > 0.02 || Math.abs(v.speed) > 0.2 || Math.abs(v.vy || 0) > 0.05 || (s.fly === 'balloon' && v.pos[1] - airGround(v) > 0.1)) v.physics(dt, 0, 0, false, false); } };
  const _enter = V.enter;
  V.enter = function (v) { const g = this.g; _enter.call(this, v); if (!v || g.player.vehicle !== v) return; const s = v.spec;
    if (s.acHeli && !v.stolen) { v.stolen = true; g.ui.toast('You stole an ANIMAL CONTROL CHOPPER. They will not let this go.', 3); g.systems.raiseCapture(2, 'chopper'); }
    if (!s.fly && !s.sub) return;
    const tip = s.sub ? 'W/S thrust · A/D turn · Space rise · C dive · V exit' : s.fly === 'plane' ? 'W/S throttle · A/D bank · Space pull up · C dive' + (s.boost ? ' · Shift afterburner' : '') + ' · V bail out'
      : s.fly === 'balloon' ? 'Space burner (rise) · C vent (sink) · W/A/S/D drift · V jump out' : (s.blimp || s.hover ? '' : 'let the rotor spool up, then ') + 'Space climb · C descend · W/S fly · A/D turn · V bail out';
    g.ui.toast((s.sub ? '🌊 ' : '✈ ') + v.name + ': ' + tip, 4); if (s.sub || s.fly) { g.systems.stats.flights = (g.systems.stats.flights || 0) + (s.fly ? 1 : 0); } };
  const _exit = V.exit;
  V.exit = function () { const g = this.g, p = g.player, v = p.vehicle; _exit.call(this); if (!v || !(v.spec.fly || v.spec.sub)) return; v.inp = null; const W = g.W;
    if (v.spec.fly) { const alt = v.pos[1] - airGround(v); if (alt > 9) { p.chute = true; p.pos = [p.pos[0], v.pos[1] - 1.2, p.pos[2]]; p.vel = [v.vel[0] * 0.35, -1, v.vel[1] * 0.35]; g.ui.toast('🪂 Bailed out! Parachute open.', 2.2); g.audio.play('whoosh'); } }
    if (v.spec.sub) { const wl = W.waterLevelAt(v.pos[0], v.pos[2]); if (v.pos[1] < wl - 1.5) { const f = v.fwd; p.pos = [v.pos[0] + f[2] * 2, wl - 0.6, v.pos[2] - f[0] * 2]; p.vel = [0, 0, 0]; p.state = 'swim'; g.ui.toast('You kick up to the surface.', 1.8); } } };
  // rotors, props and fans spin; the burner flame and afterburner glow; the monkey's parachute
  const _draw = V.draw;
  V.draw = function (R) { _draw.call(this, R); const g = this.g, W = g.W, eye = g.cam.eye, planes = g.planes, fdt = Math.min(0.1, g.frameDt || 1 / 60);
    for (const v of this.list) { const s = v.spec; if (!v.alive || !(s.fly || s.sub)) continue; const d = Math.hypot(v.pos[0] - eye[0], v.pos[2] - eye[2]); if (d > 320) continue;
      if (planes && !sphereVisible(planes, v.pos[0], v.pos[1] + (s.cullY || 1), v.pos[2], s.cullR || 4)) continue;
      const M = M4.trs([v.pos[0], v.pos[1] + (v.lift || 0), v.pos[2]], v.yaw, 1), rp = (v.slopeP || 0) + (v.pitch || 0), rr = (v.slopeR || 0) + (v.roll || 0); if (rp || rr) M4.mul(M, M4.rotXYZ(rp, 0, rr), M);
      const spinRate = s.gyro ? Math.max(v.eng || 0, Math.min(1, (v.as || 0) / 15)) : (v.eng || 0); v.spinA = ((v.spinA || 0) + spinRate * 34 * fdt) % (TAU * 1000);
      for (const sp of s.spin || []) { const mesh = W.meshes[sp.m]; if (!mesh) continue; const a = v.spinA * sp.k;
        const L = sp.ax === 'y' ? M4.trs(sp.p, a, 1) : sp.ax === 'x' ? M4.mul(M4.translate(sp.p[0], sp.p[1], sp.p[2]), M4.rotXYZ(a, 0, 0)) : M4.mul(M4.translate(sp.p[0], sp.p[1], sp.p[2]), M4.rotXYZ(0, 0, a));
        R.push(mesh, M4.mul(M, L), null, null, d < 70 ? 3 : 1); }
      if (s.fly === 'balloon' && v.burn) R.push(W.meshes.air_flame, M4.mul(M, M4.translate(0, 2.55, 0)), null, null, 1);
      if (s.boost && v.boostOn) R.push(W.meshes.air_burn, M4.mul(M, M4.translate(0, 1.55, -5.0)), null, null, 1); }
    const p = g.player; if (p.chute && !p.vehicle) R.push(W.meshes.air_chute, M4.trs([p.pos[0], p.pos[1] + 1.0, p.pos[2]], p.yaw, 1), null, null, 3); };
  // the parachute: a slow, steerable fall that ends on anything solid or in the water
  const _pu = Player.prototype.update;
  Player.prototype.update = function (dt, input, ...rest) { _pu.call(this, dt, input, ...rest);
    if (this.chute) { if (this.vehicle || this.onGround || this.state === 'swim' || this.state === 'climb' || this.state === 'swing' || this.captured > 0) this.chute = false;
      else { if (this.vel[1] < -4.2) this.vel[1] = smooth(this.vel[1], -4.2, dt, 7); this.state = 'air'; } } };
}

// the vehicle HUD line for anything that flies or dives
function airHud(v) { const s = v.spec; if (!s.fly && !s.sub) return null; const g = v.g;
  if (s.sub) { const d = Math.round(v.depth || 0); return `<b>${v.name}</b> &nbsp;${Math.round(Math.abs(v.speed) * 1.94)} kn · ${d ? 'DEPTH ' + d + ' m' : 'SURFACED'}<br><span class="dim">W/S thrust · A/D turn · Space rise · C dive · V exit</span>`; }
  const alt = Math.max(0, Math.round(v.pos[1] - airGround(v))), kmh = Math.round(Math.abs(v.speed) * 3.6);
  if (s.fly === 'plane') { const stall = v.air && (v.as || 0) < s.stall * 1.05; return `<b>${v.name}</b> &nbsp;${kmh} km/h · ALT ${alt} m · THR ${Math.round((v.thr || 0) * 100)}%${stall ? ' · <span style="color:#ff6a5a">STALL</span>' : ''}<br><span class="dim">W/S throttle · A/D bank · Space up · C down${s.boost ? ' · Shift burner' : ''} · V bail</span>`; }
  if (s.fly === 'balloon') return `<b>${v.name}</b> &nbsp;ALT ${alt} m · HEAT ${Math.round((v.heat ?? 0.35) * 100)}%<br><span class="dim">Space burner · C vent · WASD drift · V jump</span>`;
  return `<b>${v.name}</b> &nbsp;${kmh} km/h · ALT ${alt} m${(v.eng || 0) < 0.85 && !s.blimp ? ' · <span style="color:#ffd447">SPOOLING</span>' : ''}<br><span class="dim">Space climb · C descend · W/S fly · A/D turn · V bail</span>`; }

// underwater: thick blue-green fog, dim green light, no sky
function underwaterLight(g, L) { const e = g.cam.eye; if (!e || (g.interiors && g.interiors.inside)) { g.uw = 0; return; }
  const wl = g.W.waterLevelAt(e[0], e[2]), depth = wl - e[1]; if (depth <= 0.05) { g.uw = 0; return; } g.uw = depth;
  const sun = Math.max(0.06, Math.min(1, (L.KC[0] + L.KC[1] + L.KC[2]) / 10)), k = (0.25 + 0.75 * sun) * Math.exp(-depth * 0.025);
  const c = [0.025 * k, 0.17 * k, 0.22 * k]; L.FOG = c; L.ZEN = c.map(q => q * 1.25); L.HOR = c; L.GND = c.map(q => q * 0.6);
  L.KC = L.KC.map((q, i) => q * [0.3, 0.6, 0.7][i] * Math.exp(-depth * 0.035)); L.fogD = 0.05; L.fogB = 0.0008; L.shafts = 0; L.cloud = 0; L.amb = (L.amb || 1) * 0.8; }

// ---------------------------------------------------------------- where they all start
function placeAirVehicles(W, poi, keep) {
  const P = W.world.places, A = AIRFIELD, tint = c => c ? '#' + c.map(q => Math.round(clamp(q, 0, 1) * 255).toString(16).padStart(2, '0')).join('') : null;
  const park = (kind, x, z, yaw, y, col) => { const v = VEH[kind]; P.push([v.aid, x, y != null ? y : terrainH(x, z), z, yaw * 180 / Math.PI, 1, tint(col || v.tint), null, { car: 1 }]); if (keep) keep(x, z, Math.max(6, (v.span || v.len) + 3)); };
  // the airfield: platform, two helipads, three hangars with a plane parked in front of each, the blimp, the tower
  P.push(['airfield', A.x, 0, A.z, 0, 1, null, null, { far: 1 }]);
  const L = (x, z) => [A.x + x, A.z + z];
  { const [x, z] = L(...A.pads[0]); park('acheli', x, z, Math.PI, 0); }
  { const [x, z] = L(...A.pads[1]); park('hoverbike', x, z, Math.PI, 0); }
  { const [x, z] = L(-125, 18); park('cub', x, z, Math.PI, 0); }
  { const [x, z] = L(-80, 18); park('biplane', x, z, Math.PI, 0); }
  { const [x, z] = L(-35, 17); park('jet', x, z, Math.PI, 0); }
  { const [x, z] = L(40, 22); park('blimp', x, z, -Math.PI / 2, 0); }
  { const [x, z] = L(-60, 66); park('seaplane', x, z, Math.PI / 2, W.seaY); }
  // a helipad on the tallest tower downtown, with the Bananacopter on it
  // (the highest flat roof at least 18 x 13 m: its top collider, nothing standing higher on it)
  let best = null; for (const r of P) { if (!/^bld_apt/.test(r[0]) || Math.abs(r[1]) > 300 || Math.abs(r[3]) > 320) continue; const a = W.assets[r[0]]; if (!a || !a.cols) continue; const sc = r[5] || 1;
    let roof = null; for (const c of a.cols) if (c[6] === 'solid' && c[3] * 2 >= 18 && c[5] * 2 >= 13 && (!roof || c[1] + c[4] > roof[1] + roof[4])) roof = c; if (!roof) continue;
    const ry = roof[1] + roof[4]; if (a.cols.some(c => c !== roof && c[1] + c[4] > ry + 0.3)) continue; const top = (r[2] || 0) + ry * sc; if (!best || top > best.top) best = { r, a, sc, top, roof }; }
  if (best) { const { r, sc, top, roof } = best, yaw = (r[4] || 0) * Math.PI / 180, cx = roof[0] * sc, cz = roof[2] * sc;
    const x = r[1] + Math.cos(yaw) * cx + Math.sin(yaw) * cz, z = r[3] - Math.sin(yaw) * cx + Math.cos(yaw) * cz; W.roofPad = { x, z, y: top };
    P.push(['helipad', x, top + 0.02, z, 0, 1, null, null, { far: 1 }]); park('heli', x, z, yaw, top); }
  // the balloon on the beach, the gyrocopter on Banana Ridge
  park('balloon', 380, -30, 0.6, null); park('gyro', -520 - Math.sin(0.6) * 7.5, 1004 - Math.cos(0.6) * 7.5, 0.6 + Math.PI, null);          /* behind the lookout, facing off the ridge */
  // subs: at the docks, Coconut Cay, Lighthouse Key, Ruins Isle and the city pier
  for (const [kind, x, z, yaw] of AIR_SUB_SPOTS) { const s = VEH[kind]; park(kind, x, z, yaw, W.seaY - s.draft); }
  poi('airfield', 'Port Mango Airfield', A.x, A.z, '✈', 'air', { known: true });
  W.airCount = AIR_KINDS.length; W.subCount = SUB_KINDS.length;
}
const AIR_SUB_SPOTS = [['sub', 560, 392, Math.PI / 2], ['seascoot', 530, 372, Math.PI / 2], ['bubble', 679, 512, Math.PI], ['barracuda', 1282, 82, -Math.PI / 2], ['deepsea', 726, -494, 2.2]];
