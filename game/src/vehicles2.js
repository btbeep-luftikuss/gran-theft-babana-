// ============================================================================ vehicles2.js
// Twenty more vehicles, built here from boxes, tubes and blobs: their specs and handling join VEH / HANDLING
// (vehicles.js), their meshes are made when the world is (buildNewVehicles), and placeNewVehicles parks them round the
// city, Banana Bay and the wilds. Some also turn up in traffic (Vehicles.spawnTraffic).
'use strict';

// ---------------------------------------------------------------- specs: wheels [x, y, z, mesh?] (front is +z), seat, size
const W4 = (x, y, zf, zr, m) => [[-x, y, zf, m], [x, y, zf, m], [-x, y, zr, m], [x, y, zr, m]];
Object.assign(VEH, {
  sports: { name: 'Banana GT', aid: 'veh_sports', wheel: 'wheel_car', wheels: W4(0.84, 0.34, 1.36, -1.32), r: 0.34, maxS: 52, acc: 13, turn: 2.3, seatY: 0.72, seatZ: -0.35, len: 2.15, wid: 0.97, value: 4200, tint: [1, 0.8, 0.08], paint: 1 },
  muscle: { name: 'Gorilla SS', aid: 'veh_muscle', wheel: 'wheel_car', wheels: W4(0.86, 0.36, 1.48, -1.42), r: 0.36, maxS: 47, acc: 12.5, turn: 2.1, seatY: 0.85, seatZ: -0.35, len: 2.3, wid: 1.0, value: 3200, tint: [0.62, 0.08, 0.06], paint: 1 },
  hatch: { name: 'Pip Hatchback', aid: 'veh_hatch', wheel: 'wheel_car', wheels: W4(0.78, 0.32, 1.12, -1.08), r: 0.32, maxS: 34, acc: 9, turn: 2.5, seatY: 0.95, seatZ: 0.0, len: 1.8, wid: 0.9, value: 600, tint: [0.3, 0.6, 0.85], paint: 1 },
  pickup: { name: 'Rancher Pickup', aid: 'veh_pickup', wheel: 'wheel_suv', wheels: W4(0.9, 0.4, 1.6, -1.55), r: 0.4, maxS: 35, acc: 8.5, turn: 2.0, seatY: 1.15, seatZ: 0.35, len: 2.5, wid: 1.02, value: 1300, tint: [0.75, 0.75, 0.72], paint: 1 },
  jeep: { name: 'Jungle Jeep', aid: 'veh_jeep', wheel: 'wheel_suv', wheels: W4(0.86, 0.4, 1.3, -1.3), r: 0.4, maxS: 34, acc: 9.5, turn: 2.2, seatY: 1.0, seatZ: 0.0, len: 1.95, wid: 1.0, value: 1500, tint: [0.36, 0.42, 0.24], paint: 1, open: 1 },
  limo: { name: 'Stretch Limo', aid: 'veh_limo', wheel: 'wheel_car', wheels: W4(0.86, 0.34, 2.7, -2.6), r: 0.34, maxS: 34, acc: 7, turn: 1.6, seatY: 0.95, seatZ: 1.3, len: 3.7, wid: 1.0, value: 3800, tint: [0.06, 0.06, 0.07], paint: 1 },
  bus: { name: 'City Bus', aid: 'veh_bus', wheel: 'wheel_truck', wheels: W4(1.05, 0.48, 3.2, -2.9), r: 0.48, maxS: 24, acc: 5, turn: 1.4, seatY: 1.6, seatZ: 3.9, len: 4.9, wid: 1.25, value: 2600, tint: [0.95, 0.55, 0.12], paint: 1 },
  icecream: { name: 'Mister Swirly', aid: 'veh_icecream', wheel: 'wheel_van', wheels: W4(0.9, 0.4, 1.6, -1.4), r: 0.4, maxS: 27, acc: 6.5, turn: 1.9, seatY: 1.35, seatZ: 1.3, len: 2.7, wid: 1.05, value: 1900, tint: [0.98, 0.78, 0.86], paint: 1, jingle: 1 },
  firetruck: { name: 'Fire Engine', aid: 'veh_firetruck', wheel: 'wheel_truck', wheels: W4(1.0, 0.46, 2.6, -2.2), r: 0.46, maxS: 31, acc: 7, turn: 1.5, seatY: 1.6, seatZ: 2.7, len: 3.9, wid: 1.2, value: 3500, tint: [0.78, 0.07, 0.05], paint: 1, lights: 'red' },
  ambulance: { name: 'Ambulance', aid: 'veh_ambulance', wheel: 'wheel_van', wheels: W4(0.92, 0.4, 1.65, -1.45), r: 0.4, maxS: 33, acc: 8.5, turn: 1.9, seatY: 1.4, seatZ: 1.3, len: 2.8, wid: 1.08, value: 2200, tint: [0.96, 0.96, 0.94], paint: 1, lights: 'blue' },
  monster: { name: 'Big Mama Monster Truck', aid: 'veh_monster', wheel: 'wheel_monster', wheels: W4(1.32, 0.95, 1.75, -1.75), r: 0.95, maxS: 36, acc: 10.5, turn: 1.9, seatY: 2.05, seatZ: 0.2, len: 2.6, wid: 1.6, value: 5000, tint: [0.2, 0.55, 0.95], paint: 1 },
  kart: { name: 'Go-Kart', aid: 'veh_kart', wheel: 'wheel_kart', wheels: W4(0.55, 0.16, 0.6, -0.55), r: 0.16, maxS: 31, acc: 15, turn: 3.0, seatY: 0.42, seatZ: -0.2, seatX: 0, len: 0.95, wid: 0.62, value: 450, tint: [0.95, 0.2, 0.15], paint: 1, open: 1 },
  buggy: { name: 'Dune Buggy', aid: 'veh_buggy', wheel: 'wheel_buggy', wheels: [[-0.78, 0.36, 1.15, 'wheel_quad'], [0.78, 0.36, 1.15, 'wheel_quad'], [-0.85, 0.42, -0.95], [0.85, 0.42, -0.95]], r: 0.42, maxS: 38, acc: 12, turn: 2.4, seatY: 0.85, seatZ: -0.1, seatX: 0, len: 1.6, wid: 0.95, value: 1100, tint: [0.98, 0.5, 0.08], paint: 1, open: 1 },
  quad: { name: 'Quad Bike', aid: 'veh_quad', wheel: 'wheel_quad', wheels: W4(0.55, 0.3, 0.62, -0.6), r: 0.3, maxS: 33, acc: 12, turn: 2.8, seatY: 0.92, seatZ: -0.15, seatX: 0, len: 1.05, wid: 0.65, value: 700, tint: [0.15, 0.5, 0.2], paint: 1, open: 1 },
  motorbike: { name: 'Viper 600', aid: 'veh_motorbike', wheel: 'wheel_bike', wheels: [[0, 0.33, 0.72], [0, 0.33, -0.7]], r: 0.33, maxS: 55, acc: 15, turn: 3.0, seatY: 0.85, seatZ: -0.25, len: 1.05, wid: 0.32, value: 2400, tint: [0.1, 0.35, 0.9], paint: 1, lean: 1, open: 1 },
  tuktuk: { name: 'Tuk-Tuk', aid: 'veh_tuktuk', wheel: 'wheel_scooter', wheels: [[0, 0.24, 0.95], [-0.6, 0.24, -0.62], [0.6, 0.24, -0.62]], r: 0.24, maxS: 20, acc: 7.5, turn: 2.6, seatY: 0.92, seatZ: 0.35, seatX: 0, len: 1.4, wid: 0.75, value: 500, tint: [0.1, 0.62, 0.55], paint: 1, open: 1 },
  tractor: { name: 'Tractor', aid: 'veh_tractor', wheel: 'wheel_tractorf', wheels: [[-0.78, 0.44, 1.35], [0.78, 0.44, 1.35], [-0.98, 0.82, -0.75, 'wheel_tractor'], [0.98, 0.82, -0.75, 'wheel_tractor']], r: 0.82, maxS: 15, acc: 4.5, turn: 1.8, seatY: 1.55, seatZ: -0.55, seatX: 0, len: 1.9, wid: 1.2, value: 1600, tint: [0.2, 0.55, 0.18], paint: 1, open: 1 },
  hotrod: { name: 'Hot Rod', aid: 'veh_hotrod', wheel: 'wheel_car', wheels: [[-0.78, 0.3, 1.45], [0.78, 0.3, 1.45], [-0.84, 0.42, -1.2, 'wheel_buggy'], [0.84, 0.42, -1.2, 'wheel_buggy']], r: 0.42, maxS: 49, acc: 14, turn: 2.1, seatY: 0.85, seatZ: -0.5, len: 2.15, wid: 0.95, value: 3600, tint: [0.1, 0.1, 0.14], paint: 1 },
  mixer: { name: 'Cement Mixer', aid: 'veh_mixer', wheel: 'wheel_truck', wheels: [[-1.0, 0.46, 2.4], [1.0, 0.46, 2.4], [-1.0, 0.46, -1.0], [1.0, 0.46, -1.0], [-1.0, 0.46, -2.1], [1.0, 0.46, -2.1]], r: 0.46, maxS: 24, acc: 5, turn: 1.4, seatY: 1.6, seatZ: 2.5, len: 3.6, wid: 1.2, value: 2000, tint: [0.92, 0.9, 0.86], paint: 1 },
  speedboat: { name: 'Speedboat', aid: 'veh_speedboat', wheel: null, wheels: [], r: 0, maxS: 36, acc: 7, turn: 1.6, seatY: 0.9, seatZ: -0.3, seatX: 0, len: 2.6, wid: 1.0, value: 2800, boat: 1, tint: [0.95, 0.95, 0.97], paint: 1 },
});
Object.assign(HANDLING, {
  sports: { mass: 1250, grip: 1.3, steer: 0.56, power: 0.65, roll: 0.014, pitch: 0.012, brake: 15 },
  muscle: { mass: 1600, grip: 1.04, steer: 0.54, power: 0.9, roll: 0.022, pitch: 0.018, brake: 12.5 },
  hatch: { mass: 1050, grip: 1.1, steer: 0.6, power: 0.3, roll: 0.026, pitch: 0.018, brake: 12.5, fwd: 1 },
  pickup: { mass: 2100, grip: 1.0, steer: 0.52, power: 0.45, roll: 0.034, pitch: 0.02, brake: 11.5 },
  jeep: { mass: 1700, grip: 1.08, steer: 0.55, power: 0.4, roll: 0.036, pitch: 0.022, brake: 12 },
  limo: { mass: 2600, grip: 1.0, steer: 0.46, power: 0.35, roll: 0.03, pitch: 0.012, brake: 11 },
  bus: { mass: 11000, grip: 0.9, steer: 0.48, power: 0.15, roll: 0.045, pitch: 0.018, brake: 8.5 },
  icecream: { mass: 2700, grip: 0.96, steer: 0.5, power: 0.25, roll: 0.045, pitch: 0.024, brake: 10 },
  firetruck: { mass: 9000, grip: 0.95, steer: 0.48, power: 0.25, roll: 0.035, pitch: 0.02, brake: 9.5 },
  ambulance: { mass: 3000, grip: 1.0, steer: 0.5, power: 0.3, roll: 0.038, pitch: 0.022, brake: 11 },
  monster: { mass: 4800, grip: 1.05, steer: 0.5, power: 0.6, roll: 0.03, pitch: 0.03, brake: 11 },
  kart: { mass: 170, grip: 1.42, steer: 0.6, power: 0.35, roll: 0.004, pitch: 0.006, brake: 14 },
  buggy: { mass: 650, grip: 1.15, steer: 0.58, power: 0.75, roll: 0.03, pitch: 0.026, brake: 12 },
  quad: { mass: 320, grip: 1.12, steer: 0.6, power: 0.5, roll: 0.03, pitch: 0.022, brake: 12 },
  motorbike: { mass: 210, grip: 1.32, steer: 0.5, power: 0.25, roll: 0, pitch: 0.014, brake: 14, fwd: 0 },
  tuktuk: { mass: 380, grip: 0.98, steer: 0.62, power: 0.2, roll: 0.06, pitch: 0.02, brake: 10, fwd: 1 },
  tractor: { mass: 3600, grip: 1.15, steer: 0.55, power: 0.15, roll: 0.03, pitch: 0.02, brake: 9 },
  hotrod: { mass: 1150, grip: 1.08, steer: 0.54, power: 0.95, roll: 0.02, pitch: 0.02, brake: 13 },
  mixer: { mass: 12000, grip: 0.9, steer: 0.46, power: 0.15, roll: 0.04, pitch: 0.02, brake: 8.5 },
  speedboat: { mass: 1100, grip: 0.38, steer: 0.5, power: 0, roll: 0.035, pitch: 0.03, brake: 3, fwd: 1 },
});
const NEW_VEH = Object.keys(VEH).filter(k => VEH[k].aid && VEH[k].aid.startsWith('veh_'));

// ---------------------------------------------------------------- meshes
function buildNewVehicles(W) {
  const R = W.R;
  const add = (id, info, build, opts) => { const b = new MeshBuilder(); build(b); const m = b.build(R, id, Object.assign({ icap: 32 }, opts || {})); W.meshes[id] = m; W.assets[id] = Object.assign({ bb: [[-1, 0, -2], [1, 2, 2]] }, info); return m; };
  const G = {
    paint: (b) => b.group('paint', { rough: 0.28, metal: 0.45 }), trim: (b) => b.group('trim', { rough: 0.6 }), glass: (b) => b.group('glass', { rough: 0.05, metal: 0.3 }),
    chrome: (b) => b.group('vchrome', { rough: 0.15, metal: 1 }), seat: (b) => b.group('vseat', { rough: 0.85 }), rubber: (b) => b.group('vrubber', { rough: 0.95 }),
    head: (b) => b.group('head', { rough: 0.2, em: [1, 0.96, 0.86, 0.8] }), tail: (b) => b.group('tail', { rough: 0.2, em: [1, 0.13, 0.13, 0.6] }),
    red: (b) => b.group('vlight_r', { rough: 0.2, em: [1, 0.12, 0.1, 2.2] }), blue: (b) => b.group('vlight_b', { rough: 0.2, em: [0.2, 0.4, 1, 2.2] }), sign: (b) => b.group('vsign', { rough: 0.3, em: [1, 0.75, 0.3, 1.4] }),
    deco: (b) => b.group('vdeco', { rough: 0.45 }),
  };
  const P = [0.92, 0.92, 0.92], DK = [0.1, 0.1, 0.11], GL = [0.2, 0.28, 0.33], CH = [0.85, 0.86, 0.88];
  const box = (b, x0, y0, z0, x1, y1, z1, c) => OB.box(b, x0, y0, z0, x1, y1, z1, c);
  const slab = (b, M, hx, hy, hz, c) => OB.rbox(b, M, hx, hy, hz, c);
  const tilt = (y, z, ax, x) => M4.mul(M4.translate(x || 0, y, z), M4.rotXYZ(ax, 0, 0));          // ax > 0 lowers the front edge (windscreens > 0, rear windows < 0)
  const lamps = (b, w, y, zf, zr, hw) => { G.head(b); for (const s of [-1, 1]) box(b, s * w - (hw || 0.16), y - 0.07, zf - 0.02, s * w + (hw || 0.16), y + 0.07, zf + 0.03, [1, 0.98, 0.9]);
    G.tail(b); for (const s of [-1, 1]) box(b, s * w - (hw || 0.16), y - 0.06, zr - 0.03, s * w + (hw || 0.16), y + 0.06, zr + 0.02, [1, 0.2, 0.2]); };
  const xtube = (b, x0, x1, y, z, r, c, n) => OB.tube(b, [x0, y, z], [x1, y, z], r, r, n || 8, c);
  // ---- wheels (axis along x)
  const wheel = (id, r, w, opts) => add(id, {}, b => { opts = opts || {}; G.rubber(b); xtube(b, -w / 2, w / 2, 0, 0, r, [0.08, 0.08, 0.09], 14);
      for (const s of [-1, 1]) OB.blob(b, s * w / 2, 0, 0, 0.02, r * 0.98, r * 0.98, [0.07, 0.07, 0.08], 3, 0, 4, 14);
      if (opts.lugs) for (let i = 0; i < opts.lugs; i++) { const a = i / opts.lugs * TAU; slab(b, M4.mul(M4.translate(0, Math.sin(a) * r, Math.cos(a) * r), M4.rotXYZ(a, 0, 0)), w * 0.48, opts.lh || 0.05, r * 0.12, [0.06, 0.06, 0.07]); }
      G.chrome(b); for (const s of [-1, 1]) OB.blob(b, s * (w / 2 + 0.012), 0, 0, 0.02, r * (opts.rim || 0.55), r * (opts.rim || 0.55), opts.rimC || CH, 5, 0, 3, 10); }, { noShadow: false });
  wheel('wheel_monster', 0.95, 0.72, { lugs: 18, lh: 0.07, rim: 0.5, rimC: [0.95, 0.75, 0.15] });
  wheel('wheel_tractor', 0.82, 0.48, { lugs: 16, lh: 0.06, rim: 0.55, rimC: [0.95, 0.8, 0.15] });
  wheel('wheel_tractorf', 0.44, 0.26, { rim: 0.6, rimC: [0.95, 0.8, 0.15] });
  wheel('wheel_kart', 0.16, 0.2, { rim: 0.6 });
  wheel('wheel_buggy', 0.42, 0.34, { lugs: 14, lh: 0.035, rim: 0.5 });
  wheel('wheel_quad', 0.3, 0.26, { lugs: 12, lh: 0.03, rim: 0.5 });
  wheel('wheel_bike', 0.33, 0.13, { rim: 0.75 });
  const V = (k, build) => add(VEH[k].aid, { veh: k, bb: [[-VEH[k].wid, 0, -VEH[k].len], [VEH[k].wid, VEH[k].seatY * 1.6, VEH[k].len]] }, build);

  // 1 sports coupe: low wedge, glass canopy, a wing
  V('sports', b => { G.paint(b); box(b, -0.95, 0.22, -2.05, 0.95, 0.68, 1.2, P); slab(b, tilt(0.5, 1.62, 0.2), 0.95, 0.14, 0.48, P); slab(b, tilt(0.72, 0.85, 0.12), 0.9, 0.06, 0.45, P);
    box(b, -0.95, 0.66, -2.05, 0.95, 0.75, -1.1, P); box(b, -0.98, 0.3, 0.9, -0.92, 0.62, 1.75, P); box(b, 0.92, 0.3, 0.9, 0.98, 0.62, 1.75, P);
    G.glass(b); slab(b, tilt(0.98, 0.35, 0.55), 0.82, 0.03, 0.42, GL); box(b, -0.82, 0.75, -1.05, 0.82, 1.08, 0.0, GL); slab(b, tilt(0.93, -1.25, -0.5), 0.8, 0.03, 0.38, GL);
    G.trim(b); box(b, -0.92, 1.05, -1.0, 0.92, 1.1, 0.02, DK); box(b, -0.9, 0.12, -2.08, 0.9, 0.3, 2.0, DK); box(b, -0.9, 1.0, -2.05, 0.9, 1.05, -1.75, DK);
    for (const s of [-0.7, 0.7]) box(b, s - 0.04, 0.72, -1.95, s + 0.04, 1.0, -1.85, DK); box(b, -0.5, 0.36, 2.0, 0.5, 0.5, 2.06, DK);
    lamps(b, 0.68, 0.55, 2.04, -2.06, 0.2); });
  // 2 muscle car: long hood with a scoop, racing stripes, chrome bumpers
  V('muscle', b => { G.paint(b); box(b, -1.0, 0.3, -2.25, 1.0, 0.86, 2.25, P); box(b, -0.25, 0.86, 0.6, 0.25, 1.0, 1.4, P);
    G.glass(b); slab(b, tilt(1.08, 0.52, 0.6), 0.85, 0.03, 0.32, GL); box(b, -0.86, 0.86, -1.0, 0.86, 1.28, 0.3, GL); slab(b, tilt(1.05, -1.1, -0.7), 0.84, 0.03, 0.3, GL);
    G.paint(b); box(b, -0.88, 1.27, -0.95, 0.88, 1.34, 0.28, P);
    G.deco(b); for (const s of [-0.18, 0.18]) box(b, s - 0.08, 0.861, -2.25, s + 0.08, 0.865, 2.25, [0.95, 0.95, 0.92]);
    G.chrome(b); box(b, -1.02, 0.3, 2.22, 1.02, 0.48, 2.34, CH); box(b, -1.02, 0.3, -2.34, 1.02, 0.48, -2.22, CH); for (const s of [-0.55, 0.55]) OB.tube(b, [s, 0.28, -2.3], [s, 0.26, -2.55], 0.06, 0.06, 6, CH);
    lamps(b, 0.72, 0.66, 2.26, -2.26); });
  // 3 hatchback: short and tall
  V('hatch', b => { G.paint(b); box(b, -0.9, 0.28, -1.75, 0.9, 0.9, 1.75, P); slab(b, tilt(0.86, 1.35, 0.25), 0.9, 0.06, 0.42, P);
    G.glass(b); slab(b, tilt(1.18, 0.65, 0.62), 0.82, 0.03, 0.34, GL); box(b, -0.86, 0.9, -1.55, 0.86, 1.42, 0.42, GL);
    G.paint(b); box(b, -0.84, 1.42, -1.6, 0.84, 1.5, 0.45, P); G.trim(b); box(b, -0.92, 0.18, -1.78, 0.92, 0.34, 1.78, DK);
    lamps(b, 0.62, 0.72, 1.76, -1.76, 0.14); });
  // 4 pickup: cab and an open bed
  V('pickup', b => { G.paint(b); box(b, -1.02, 0.45, 0.9, 1.02, 1.12, 2.5, P); box(b, -1.02, 0.45, -0.25, 1.02, 1.2, 0.9, P); box(b, -1.0, 1.2, -0.2, 1.0, 1.85, 0.85, P);
    box(b, -1.02, 0.45, -2.5, 1.02, 0.6, -0.25, P); box(b, -1.02, 0.6, -2.5, -0.92, 1.12, -0.25, P); box(b, 0.92, 0.6, -2.5, 1.02, 1.12, -0.25, P); box(b, -1.02, 0.6, -2.52, 1.02, 1.12, -2.42, P);
    G.glass(b); slab(b, tilt(1.5, 0.98, 0.95), 0.92, 0.03, 0.34, GL); for (const s of [-1, 1]) box(b, s * 1.005 - 0.01, 1.25, -0.1, s * 1.005 + 0.01, 1.75, 0.75, GL); box(b, -0.9, 1.25, -0.22, 0.9, 1.75, -0.2, GL);
    G.chrome(b); box(b, -1.04, 0.38, 2.48, 1.04, 0.62, 2.6, CH); box(b, -0.7, 0.68, 2.5, 0.7, 1.05, 2.53, CH); G.trim(b); box(b, -1.04, 0.36, -2.6, 1.04, 0.52, -2.48, DK);
    lamps(b, 0.75, 0.9, 2.52, -2.53, 0.14); });
  // 5 jungle jeep: open top, roll bar, spare wheel, seats
  V('jeep', b => { G.paint(b); box(b, -0.98, 0.5, -1.7, 0.98, 1.05, 1.0, P); box(b, -0.86, 0.6, 1.0, 0.86, 1.08, 1.85, P); for (const s of [-1, 1]) slab(b, M4.translate(s * 0.98, 0.95, 1.35), 0.08, 0.06, 0.55, P);
    G.trim(b); box(b, -0.7, 0.62, 1.86, 0.7, 1.0, 1.9, DK); for (let i = -3; i <= 3; i++) box(b, i * 0.18 - 0.04, 0.66, 1.9, i * 0.18 + 0.04, 0.96, 1.93, [0.3, 0.3, 0.3]);
    G.seat(b); for (const x of [-0.45, 0.45]) { box(b, x - 0.3, 0.95, -0.4, x + 0.3, 1.1, 0.2, [0.25, 0.22, 0.2]); box(b, x - 0.3, 1.1, -0.45, x + 0.3, 1.6, -0.32, [0.25, 0.22, 0.2]); } box(b, -0.85, 0.95, -1.5, 0.85, 1.1, -0.9, [0.25, 0.22, 0.2]);
    G.trim(b); for (const s of [-0.9, 0.9]) { OB.tube(b, [s, 1.05, -1.1], [s, 2.05, -1.0], 0.05, 0.05, 6, DK); OB.tube(b, [s, 1.05, 0.95], [s, 1.75, 0.85], 0.04, 0.04, 6, DK); } xtube(b, -0.9, 0.9, 2.05, -1.0, 0.05, DK); xtube(b, -0.9, 0.9, 1.75, 0.85, 0.04, DK);
    G.glass(b); slab(b, tilt(1.38, 0.92, 1.3), 0.85, 0.02, 0.3, GL); G.rubber(b); xtube(b, -0.18, 0.18, 0.95, -1.88, 0.38, [0.08, 0.08, 0.09], 12);
    lamps(b, 0.6, 0.9, 1.92, -1.72, 0.1); });
  // 6 limo: long, chrome, a row of dark side windows
  V('limo', b => { G.paint(b); box(b, -1.0, 0.28, -3.7, 1.0, 0.85, 3.7, P); box(b, -0.92, 1.3, -2.6, 0.92, 1.36, 1.6, P);
    G.glass(b); slab(b, tilt(1.07, 1.95, 0.65), 0.88, 0.03, 0.36, GL); box(b, -0.94, 0.85, -2.6, 0.94, 1.3, 1.6, [0.08, 0.1, 0.12]); slab(b, tilt(1.05, -2.95, -0.65), 0.86, 0.03, 0.34, GL);
    G.chrome(b); for (const s of [-1, 1]) box(b, s * 1.0 - 0.01, 0.5, -3.6, s * 1.0 + 0.01, 0.55, 3.6, CH); box(b, -1.02, 0.28, 3.62, 1.02, 0.45, 3.76, CH); box(b, -1.02, 0.28, -3.76, 1.02, 0.45, -3.62, CH); box(b, -0.35, 0.55, 3.7, 0.35, 0.8, 3.74, CH);
    lamps(b, 0.75, 0.66, 3.72, -3.72); });
  // 7 city bus: a long box, a band of windows, a lit destination sign
  V('bus', b => { G.paint(b); box(b, -1.25, 0.4, -4.85, 1.25, 1.4, 4.85, P); box(b, -1.25, 2.55, -4.85, 1.25, 3.05, 4.85, P); for (let z = -4.7; z <= 4.7; z += 1.45) for (const s of [-1, 1]) box(b, s * 1.25 - 0.04, 1.4, z - 0.08, s * 1.25 + 0.04, 2.55, z + 0.08, P);
    G.glass(b); box(b, -1.22, 1.4, -4.83, 1.22, 2.55, 4.83, GL); box(b, -1.2, 0.95, 4.84, 1.2, 2.55, 4.88, GL);
    G.deco(b); for (const s of [-1, 1]) box(b, s * 1.255 - 0.005, 1.0, -4.8, s * 1.255 + 0.005, 1.15, 4.8, [0.95, 0.95, 0.92]); G.trim(b); box(b, 1.255, 0.45, 2.6, 1.27, 2.5, 3.8, [0.15, 0.17, 0.2]); box(b, -1.2, 0.3, -4.9, 1.2, 0.55, 4.9, DK);
    G.sign(b); box(b, -0.9, 2.65, 4.86, 0.9, 2.95, 4.9, [1, 0.8, 0.3]); lamps(b, 0.9, 0.7, 4.9, -4.9); });
  // 8 ice cream truck: pastel box, a serving hatch, a giant cone on the roof
  V('icecream', b => { G.paint(b); box(b, -1.05, 0.45, -2.7, 1.05, 2.5, 1.0, P); box(b, -1.0, 0.45, 1.0, 1.0, 1.25, 2.6, P); box(b, -1.0, 1.25, 1.0, 1.0, 2.1, 1.55, P);
    G.glass(b); slab(b, tilt(1.7, 1.8, 1.0), 0.92, 0.03, 0.42, GL); box(b, 1.051, 1.3, -1.9, 1.06, 2.0, -0.2, [0.35, 0.3, 0.32]);
    G.deco(b); box(b, 1.06, 1.25, -2.0, 1.4, 1.32, -0.1, [0.95, 0.95, 0.9]); for (let i = 0; i < 6; i++) box(b, -1.06, 0.9 + i * 0.2, -2.6, -1.055, 1.0 + i * 0.2, 0.9, i % 2 ? [0.55, 0.85, 0.95] : [1, 0.95, 0.9]);
    G.sign(b); box(b, -0.6, 2.5, -1.2, 0.6, 2.75, -1.1, [1, 0.6, 0.7]);
    G.deco(b); OB.cyl(b, 0, -0.4, 2.5, 3.2, 0.06, 0.34, 8, [0.85, 0.62, 0.32]); OB.blob(b, 0, 3.35, -0.4, 0.42, 0.35, 0.42, [1, 0.85, 0.9], 3, 0.05, 4, 8); OB.blob(b, 0, 3.7, -0.4, 0.28, 0.3, 0.28, [0.6, 0.35, 0.25], 4, 0.05, 4, 8); OB.blob(b, 0, 3.98, -0.4, 0.08, 0.08, 0.08, [0.9, 0.1, 0.1], 1, 0, 3, 6);
    lamps(b, 0.72, 0.85, 2.61, -2.71); });
  // 9 fire engine: cab, ladder on top, hose reels, light bar
  V('firetruck', b => { G.paint(b); box(b, -1.2, 0.5, 1.3, 1.2, 2.5, 3.85, P); box(b, -1.2, 0.5, -3.85, 1.2, 2.0, 1.3, P);
    G.glass(b); box(b, -1.1, 1.5, 3.86, 1.1, 2.3, 3.9, GL); for (const s of [-1, 1]) box(b, s * 1.2 - 0.01, 1.55, 2.4, s * 1.2 + 0.01, 2.3, 3.5, GL);
    G.chrome(b); for (let z = -3.6; z < 1.2; z += 0.9) for (const s of [-1, 1]) box(b, s * 1.2 - 0.02, 0.9, z, s * 1.2 + 0.02, 1.8, z + 0.75, CH);
    box(b, -0.5, 2.1, -3.6, -0.42, 2.18, 1.6, CH); box(b, 0.42, 2.1, -3.6, 0.5, 2.18, 1.6, CH); for (let z = -3.4; z < 1.6; z += 0.4) box(b, -0.46, 2.12, z, 0.46, 2.16, z + 0.05, CH);
    G.deco(b); xtube(b, -0.9, 0.9, 2.3, -0.4, 0.28, [0.85, 0.8, 0.7], 10); G.trim(b); box(b, -1.22, 0.4, 3.85, 1.22, 0.7, 4.0, DK);
    G.red(b); box(b, -0.9, 2.5, 3.1, 0.9, 2.68, 3.4, [1, 0.15, 0.1]); lamps(b, 0.85, 0.9, 4.0, -3.86); });
  // 10 ambulance: white box, red stripe, blue light bar
  V('ambulance', b => { G.paint(b); box(b, -1.08, 0.45, -2.8, 1.08, 2.5, 1.0, P); box(b, -1.0, 0.45, 1.0, 1.0, 1.3, 2.7, P); box(b, -1.0, 1.3, 1.0, 1.0, 2.15, 1.5, P);
    G.glass(b); slab(b, tilt(1.72, 1.75, 1.0), 0.92, 0.03, 0.42, GL); G.deco(b); for (const s of [-1, 1]) box(b, s * 1.085 - 0.005, 1.2, -2.75, s * 1.085 + 0.005, 1.45, 0.95, [0.85, 0.1, 0.1]);
    for (const s of [-1, 1]) { box(b, s * 1.09 - 0.004, 1.6, -1.25, s * 1.09 + 0.004, 2.2, -1.05, [0.85, 0.1, 0.1]); box(b, s * 1.09 - 0.004, 1.8, -1.45, s * 1.09 + 0.004, 2.0, -0.85, [0.85, 0.1, 0.1]); }
    G.blue(b); box(b, -0.8, 2.5, 0.6, 0.8, 2.65, 0.9, [0.3, 0.5, 1]); G.red(b); box(b, -0.8, 2.5, -2.75, -0.5, 2.62, -2.55, [1, 0.15, 0.1]); box(b, 0.5, 2.5, -2.75, 0.8, 2.62, -2.55, [1, 0.15, 0.1]);
    lamps(b, 0.72, 0.85, 2.71, -2.81); });
  // 11 monster truck: a pickup body on a lift kit
  V('monster', b => { G.paint(b); box(b, -1.25, 1.45, -2.55, 1.25, 2.1, 2.55, P); box(b, -1.2, 2.1, -0.6, 1.2, 2.75, 0.8, P); for (const s of [-1, 1]) box(b, s * 1.25 - 0.04, 2.1, -2.55, s * 1.25 + 0.04, 2.45, -0.7, P);
    G.glass(b); slab(b, tilt(2.43, 1.0, 0.9), 1.12, 0.03, 0.34, GL); for (const s of [-1, 1]) box(b, s * 1.205 - 0.01, 2.15, -0.5, s * 1.205 + 0.01, 2.65, 0.7, GL);
    G.trim(b); box(b, -0.5, 0.75, -2.0, 0.5, 1.45, 2.0, DK); for (const z of [-1.75, 1.75]) { xtube(b, -1.3, 1.3, 0.95, z, 0.12, DK); for (const s of [-1, 1]) OB.tube(b, [s * 0.6, 0.95, z], [s * 1.0, 1.5, z + (z > 0 ? -0.3 : 0.3)], 0.08, 0.08, 6, [0.85, 0.75, 0.15]); }
    G.deco(b); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) box(b, s * 1.255 - 0.005, 1.55 + i * 0.12, -2.4 + i * 0.5, s * 1.255 + 0.005, 1.62 + i * 0.12, -1.0 + i * 0.5, [1, 0.6, 0.1]);
    G.chrome(b); box(b, -1.28, 1.4, 2.5, 1.28, 1.62, 2.65, CH); G.red(b); for (let i = 0; i < 4; i++) box(b, -0.6 + i * 0.4 - 0.08, 2.76, 0.6, -0.6 + i * 0.4 + 0.08, 2.86, 0.7, [1, 0.9, 0.5]);
    lamps(b, 0.85, 1.85, 2.56, -2.56, 0.18); });
  // 12 go-kart: a frame, a seat, a steering wheel, an engine
  V('kart', b => { G.trim(b); box(b, -0.5, 0.1, -0.85, 0.5, 0.16, 0.75, DK); G.paint(b); box(b, -0.35, 0.14, 0.55, 0.35, 0.32, 0.98, P); for (const s of [-1, 1]) box(b, s * 0.62 - 0.08, 0.12, -0.35, s * 0.62 + 0.08, 0.28, 0.35, P);
    G.seat(b); box(b, -0.25, 0.16, -0.5, 0.25, 0.3, -0.05, [0.12, 0.12, 0.14]); box(b, -0.25, 0.3, -0.55, 0.25, 0.72, -0.45, [0.12, 0.12, 0.14]);
    G.trim(b); OB.tube(b, [0, 0.2, 0.35], [0, 0.52, 0.12], 0.025, 0.025, 5, DK); OB.blob(b, 0, 0.54, 0.1, 0.14, 0.03, 0.14, DK, 1, 0, 2, 10);
    G.chrome(b); box(b, -0.18, 0.16, -0.85, 0.18, 0.42, -0.6, [0.6, 0.6, 0.62]); OB.tube(b, [0.12, 0.35, -0.75], [0.25, 0.3, -1.0], 0.04, 0.04, 6, CH); box(b, -0.45, 0.12, -0.95, 0.45, 0.2, -0.88, CH); });
  // 13 dune buggy: a tube cage over a little tub, big knobbly rears
  V('buggy', b => { G.paint(b); box(b, -0.62, 0.35, -1.25, 0.62, 0.65, 1.0, P); slab(b, tilt(0.62, 1.25, 0.35), 0.55, 0.05, 0.35, P); for (const s of [-1, 1]) box(b, s * 0.85 - 0.18, 0.75, 0.8, s * 0.85 + 0.18, 0.8, 1.5, P);
    G.seat(b); box(b, -0.3, 0.62, -0.6, 0.3, 0.8, -0.05, [0.15, 0.15, 0.16]); box(b, -0.3, 0.8, -0.7, 0.3, 1.3, -0.55, [0.15, 0.15, 0.16]);
    G.trim(b); for (const s of [-0.6, 0.6]) { OB.tube(b, [s, 0.62, -1.1], [s * 0.85, 1.65, -0.75], 0.045, 0.045, 6, DK); OB.tube(b, [s * 0.85, 1.65, -0.75], [s * 0.85, 1.6, 0.35], 0.045, 0.045, 6, DK); OB.tube(b, [s * 0.85, 1.6, 0.35], [s, 0.65, 0.9], 0.045, 0.045, 6, DK); }
    xtube(b, -0.52, 0.52, 1.65, -0.75, 0.045, DK); xtube(b, -0.52, 0.52, 1.6, 0.35, 0.045, DK);
    G.chrome(b); box(b, -0.4, 0.45, -1.45, 0.4, 0.85, -1.2, [0.55, 0.55, 0.57]); for (const s of [-0.18, 0.18]) OB.tube(b, [s, 0.8, -1.4], [s, 1.15, -1.55], 0.05, 0.05, 6, CH);
    G.head(b); for (const s of [-0.35, 0.35]) OB.blob(b, s, 1.68, 0.38, 0.1, 0.1, 0.06, [1, 0.98, 0.9], 1, 0, 3, 8); });
  // 14 quad bike
  V('quad', b => { G.paint(b); box(b, -0.35, 0.38, -0.7, 0.35, 0.72, 0.75, P); for (const z of [-0.6, 0.62]) for (const s of [-1, 1]) slab(b, tilt(0.66, z, z > 0 ? 0.15 : -0.15, s * 0.55), 0.18, 0.04, 0.35, P);
    G.seat(b); box(b, -0.24, 0.72, -0.6, 0.24, 0.86, 0.15, [0.12, 0.12, 0.13]);
    G.trim(b); OB.tube(b, [0, 0.75, 0.5], [0, 1.08, 0.42], 0.04, 0.04, 5, DK); xtube(b, -0.42, 0.42, 1.08, 0.42, 0.03, DK); box(b, -0.5, 0.75, 0.85, 0.5, 0.82, 0.92, DK); box(b, -0.45, 0.72, -0.95, 0.45, 0.8, -0.75, DK);
    G.head(b); for (const s of [-0.15, 0.15]) box(b, s - 0.07, 0.6, 0.75, s + 0.07, 0.68, 0.78, [1, 0.98, 0.9]); });
  // 15 sport bike: fairing, tank, tail
  V('motorbike', b => { G.paint(b); slab(b, tilt(0.85, 0.5, 0.5), 0.16, 0.22, 0.32, P); box(b, -0.16, 0.7, -0.05, 0.16, 0.98, 0.35, P); slab(b, tilt(0.95, -0.55, 0.35), 0.12, 0.08, 0.32, P);
    G.seat(b); box(b, -0.15, 0.86, -0.5, 0.15, 0.95, -0.05, [0.1, 0.1, 0.11]);
    G.trim(b); box(b, -0.12, 0.35, -0.3, 0.12, 0.7, 0.35, [0.2, 0.2, 0.22]); for (const s of [-0.09, 0.09]) OB.tube(b, [s, 0.33, 0.72], [s, 1.0, 0.45], 0.03, 0.03, 5, CH); xtube(b, -0.32, 0.32, 1.0, 0.42, 0.025, DK);
    OB.tube(b, [0, 0.33, -0.7], [0, 0.6, -0.2], 0.035, 0.035, 5, DK); G.chrome(b); OB.tube(b, [0.12, 0.42, -0.2], [0.14, 0.62, -0.75], 0.05, 0.06, 6, CH);
    G.glass(b); slab(b, tilt(1.12, 0.5, 0.9), 0.13, 0.015, 0.12, GL); G.head(b); box(b, -0.08, 0.86, 0.73, 0.08, 0.96, 0.78, [1, 0.98, 0.9]); G.tail(b); box(b, -0.07, 0.94, -0.82, 0.07, 1.0, -0.79, [1, 0.2, 0.2]); });
  // 16 tuk-tuk: three wheels, a canopy, open sides
  V('tuktuk', b => { G.paint(b); box(b, -0.2, 0.3, 0.6, 0.2, 0.95, 1.1, P); box(b, -0.75, 0.32, -1.05, 0.75, 0.7, 0.55, P); box(b, -0.78, 1.85, -1.2, 0.78, 1.95, 1.05, P); slab(b, tilt(1.4, 1.1, 0.35), 0.62, 0.04, 0.5, P);
    G.trim(b); for (const [x, z] of [[-0.74, -1.0], [0.74, -1.0], [-0.6, 0.6], [0.6, 0.6]]) OB.cyl(b, x, z, 0.7, 1.86, 0.03, 0.03, 5, DK); box(b, -0.75, 0.7, -1.05, 0.75, 1.3, -0.95, DK);
    G.seat(b); box(b, -0.65, 0.7, -0.9, 0.65, 0.9, -0.4, [0.55, 0.15, 0.12]); box(b, -0.25, 0.7, 0.2, 0.25, 0.92, 0.55, [0.12, 0.12, 0.13]);
    G.deco(b); for (let i = 0; i < 9; i++) box(b, -0.75 + i * 0.17, 1.78, 1.04, -0.68 + i * 0.17, 1.86, 1.08, i % 2 ? [1, 0.85, 0.2] : [0.9, 0.2, 0.3]);
    G.glass(b); slab(b, tilt(1.3, 0.9, 1.35), 0.45, 0.015, 0.25, GL); G.trim(b); xtube(b, -0.35, 0.35, 1.02, 0.8, 0.025, DK); G.head(b); box(b, -0.08, 0.85, 1.1, 0.08, 0.97, 1.14, [1, 0.98, 0.9]); });
  // 17 tractor: hood, a cab frame with a roof, an exhaust stack, big rear wheels
  V('tractor', b => { G.paint(b); box(b, -0.42, 0.55, 0.3, 0.42, 1.35, 1.95, P); box(b, -0.55, 0.5, -1.3, 0.55, 1.3, 0.35, P); for (const s of [-1, 1]) slab(b, tilt(1.5, -0.75, 0, s * 0.98), 0.28, 0.04, 0.85, P);
    G.trim(b); box(b, -0.44, 0.6, 1.95, 0.44, 1.3, 2.0, [0.15, 0.15, 0.15]); for (let i = 0; i < 6; i++) box(b, -0.4, 0.65 + i * 0.11, 2.0, 0.4, 0.7 + i * 0.11, 2.03, [0.5, 0.5, 0.5]);
    for (const [x, z] of [[-0.62, -1.4], [0.62, -1.4], [-0.62, -0.1], [0.62, -0.1]]) OB.cyl(b, x, z, 1.3, 2.55, 0.035, 0.035, 5, DK); G.paint(b); box(b, -0.75, 2.55, -1.55, 0.75, 2.65, 0.05, P);
    G.seat(b); box(b, -0.25, 1.3, -1.1, 0.25, 1.45, -0.6, [0.15, 0.15, 0.16]); box(b, -0.25, 1.45, -1.15, 0.25, 1.85, -1.05, [0.15, 0.15, 0.16]);
    G.trim(b); OB.tube(b, [0, 1.35, -0.1], [0, 1.7, -0.35], 0.03, 0.03, 5, DK); OB.blob(b, 0, 1.72, -0.37, 0.17, 0.03, 0.17, DK, 1, 0, 2, 10);
    G.chrome(b); OB.cyl(b, 0.25, 1.4, 1.3, 2.5, 0.06, 0.05, 6, [0.35, 0.35, 0.36]); G.head(b); for (const s of [-0.28, 0.28]) box(b, s - 0.07, 1.05, 2.0, s + 0.07, 1.15, 2.04, [1, 0.98, 0.9]); });
  // 18 hot rod: open engine with chrome stacks, flames, fat rears
  V('hotrod', b => { G.paint(b); box(b, -0.62, 0.32, 0.4, 0.62, 0.82, 1.85, P); box(b, -0.85, 0.35, -2.1, 0.85, 0.95, 0.4, P); box(b, -0.8, 0.95, -1.5, 0.8, 1.4, 0.15, P);
    G.glass(b); box(b, -0.76, 1.0, 0.1, 0.76, 1.35, 0.14, GL); for (const s of [-1, 1]) box(b, s * 0.8 - 0.01, 1.0, -1.35, s * 0.8 + 0.01, 1.32, -0.1, GL);
    G.chrome(b); box(b, -0.35, 0.82, 0.5, 0.35, 1.15, 1.4, [0.6, 0.6, 0.62]); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) OB.cyl(b, s * 0.15, 0.6 + i * 0.25, 1.15, 1.5, 0.07, 0.07, 6, CH); box(b, -0.6, 0.3, 1.82, 0.6, 0.5, 1.95, CH);
    for (const s of [-1, 1]) OB.tube(b, [s * 0.62, 0.55, 0.9], [s * 0.9, 0.4, -1.2], 0.06, 0.06, 6, CH);
    G.deco(b); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) slab(b, M4.mul(M4.translate(s * 0.625, 0.58, 1.2 - i * 0.22), M4.rotXYZ(0, 0, 0.5 + i * 0.1)), 0.004, 0.12, 0.18 - i * 0.02, i % 2 ? [1, 0.45, 0.05] : [1, 0.8, 0.1]);
    G.trim(b); box(b, -0.86, 0.3, -2.15, 0.86, 0.42, -2.05, DK); lamps(b, 0.45, 0.62, 1.87, -2.12, 0.1); });
  // 19 cement mixer: cab and a fat drum
  V('mixer', b => { G.paint(b); box(b, -1.2, 0.55, 1.6, 1.2, 2.55, 3.55, [0.95, 0.85, 0.2]); G.trim(b); box(b, -1.15, 0.45, -3.6, 1.15, 0.85, 1.6, DK);
    G.glass(b); box(b, -1.1, 1.55, 3.56, 1.1, 2.35, 3.6, GL); for (const s of [-1, 1]) box(b, s * 1.2 - 0.01, 1.6, 2.4, s * 1.2 + 0.01, 2.35, 3.3, GL);
    G.paint(b); OB.tube(b, [0, 2.1, 1.25], [0, 2.4, -1.0], 0.75, 1.1, 12, P); OB.tube(b, [0, 2.4, -1.0], [0, 2.85, -3.1], 1.1, 0.55, 12, P);
    G.deco(b); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; OB.tube(b, [Math.cos(a) * 0.95, 2.4 + Math.sin(a) * 0.95, 0.4], [Math.cos(a + 0.8) * 1.05, 2.5 + Math.sin(a + 0.8) * 1.05, -1.6], 0.06, 0.06, 4, [0.85, 0.2, 0.15]); }
    G.trim(b); OB.tube(b, [0, 2.6, -3.15], [0, 1.5, -3.9], 0.18, 0.15, 6, DK); lamps(b, 0.85, 0.95, 3.6, -3.62); });
  // 20 speedboat: a white hull, a windscreen, an outboard
  V('speedboat', b => { G.paint(b); box(b, -1.0, -0.35, -2.4, 1.0, 0.55, 1.2, P); for (let i = 0; i < 5; i++) { const t = i / 5, w = 1.0 * (1 - t * 0.85); box(b, -w, -0.35 + t * 0.4, 1.2 + i * 0.32, w, 0.55, 1.52 + i * 0.32, P); }
    G.deco(b); for (const s of [-1, 1]) box(b, s * 1.005 - 0.005, 0.15, -2.35, s * 1.005 + 0.005, 0.32, 1.4, [0.1, 0.3, 0.75]); box(b, -0.95, 0.55, -2.35, 0.95, 0.58, 1.1, [0.85, 0.75, 0.6]);
    G.seat(b); for (const x of [-0.45, 0.45]) { box(b, x - 0.3, 0.58, -0.6, x + 0.3, 0.8, -0.1, [0.92, 0.92, 0.9]); box(b, x - 0.3, 0.8, -0.65, x + 0.3, 1.25, -0.52, [0.92, 0.92, 0.9]); } box(b, -0.9, 0.58, -2.2, 0.9, 0.85, -1.5, [0.92, 0.92, 0.9]);
    G.glass(b); slab(b, tilt(0.9, 0.55, 0.7), 0.9, 0.02, 0.28, [0.4, 0.5, 0.55]); G.trim(b); OB.tube(b, [0.3, 0.6, 0.3], [0.3, 0.95, 0.15], 0.025, 0.025, 5, DK); OB.blob(b, 0.3, 0.97, 0.13, 0.15, 0.03, 0.15, DK, 1, 0, 2, 10);
    G.trim(b); box(b, -0.25, 0.1, -2.75, 0.25, 0.95, -2.4, [0.15, 0.15, 0.17]); box(b, -0.08, -0.6, -2.68, 0.08, 0.1, -2.5, [0.2, 0.2, 0.22]); G.tail(b); box(b, -0.85, 0.5, -2.42, -0.7, 0.58, -2.38, [1, 0.2, 0.2]); });
}

// ---------------------------------------------------------------- where they are
// a share of the city's parked cars become the new small ones, and the rest have homes: bus stops, the docks, the beach,
// Banana Bay, the wilds, the piers
function placeNewVehicles(W) {
  const P = W.world.places, tint = (c) => c ? '#' + c.map(v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0')).join('') : null;
  const park = (kind, x, z, yaw, col, y) => { const v = VEH[kind]; P.push([v.aid, x, y != null ? y : terrainH(x, z), z, yaw * 180 / Math.PI, 1, tint(col || v.tint), null, { car: 1 }]); };
  const swaps = [['hatch', 0.08], ['pickup', 0.04], ['sports', 0.02], ['muscle', 0.025], ['hotrod', 0.012], ['tuktuk', 0.012], ['motorbike', 0.015], ['jeep', 0.012]];
  const pal = [[0.85, 0.15, 0.12], [0.15, 0.35, 0.8], [0.95, 0.95, 0.92], [0.12, 0.12, 0.14], [0.95, 0.75, 0.1], [0.2, 0.55, 0.3], [0.65, 0.3, 0.75], [0.95, 0.45, 0.1], [0.55, 0.6, 0.65]];
  let n = 0; for (const r of P) { if (!(r[0] === 'car_sedan' || r[0] === 'car_suv') || !(r[8] && r[8].car) || Math.max(Math.abs(r[1]), Math.abs(r[3])) > 540) continue;
    const q = _hh(Math.round(r[1] * 7), Math.round(r[3] * 3)); let acc = 0; for (const [k, p] of swaps) { acc += p; if (q < acc) { r[0] = VEH[k].aid; r[6] = k === 'jeep' || k === 'hotrod' ? null : tint(pal[Math.floor(_hh(n, 7) * pal.length)]); n++; break; } } }
  // the city's special ones
  const bs = P.filter(r => r[0] === 'busstop'); [bs[3], bs[9]].forEach(r => { if (!r) return; const yaw = r[4] * Math.PI / 180; park('bus', r[1] + Math.sin(yaw) * 4.6 + Math.cos(yaw) * 6, r[3] + Math.cos(yaw) * 4.6 - Math.sin(yaw) * 6, yaw + Math.PI / 2); });
  park('icecream', 96, 112, Math.PI / 2); park('icecream', 405, -60, 0, [0.7, 0.9, 0.98]);
  park('firetruck', 120, -96, Math.PI / 2); park('ambulance', 112, -78, Math.PI / 2);
  park('mixer', 300, 380, 0); park('mixer', 330, 400, Math.PI / 2, [0.95, 0.55, 0.15]);
  park('kart', 210, 360, 0); park('kart', 214, 360, 0, [0.15, 0.4, 0.95]); park('kart', 218, 360, 0, [0.95, 0.85, 0.15]);
  park('monster', 360, -250, Math.PI); park('buggy', 380, 20, Math.PI * 0.6); park('quad', 370, -380, 0.4);
  park('limo', -44, -46, 0); park('motorbike', 60, -205, Math.PI / 2); park('sports', -470, -100, Math.PI / 2, [0.95, 0.95, 0.95]); park('hotrod', -470, 40, Math.PI / 2);
  park('speedboat', 470, -80, Math.PI / 2, null, W.seaY); park('tuktuk', -120, -300, 0);
  // Banana Bay and the wilds
  const bp = BAY.pads; park('tractor', bp[2][0] + 10, bp[2][1] + 4, 0.4); park('pickup', bp[1][0] - 9, bp[1][1] + 8, 2.3, [0.55, 0.15, 0.12]);
  park('jeep', bp[3][0] + 10, bp[3][1] - 8, 1.0); park('tuktuk', bp[3][0] - 8, bp[3][1] - 10, 2.0, [0.95, 0.5, 0.1]); park('buggy', bp[5][0] + 14, bp[5][1] - 6, 1.6, [0.2, 0.75, 0.95]); park('quad', -340, 768, 1.2);
  park('quad', -1336, 214, 0.5, [0.85, 0.3, 0.1]); park('jeep', -1158, 400, 2.6); park('monster', -1320, 120, 1.0, [0.95, 0.3, 0.6]);
  const L = BAY.lagoon; { let sx = L[0], sz = L[1] - L[2] * 0.6; park('speedboat', sx + 18, sz, 2.6, [0.95, 0.85, 0.3], W.seaY); }
  W.newVehCount = n;
}
