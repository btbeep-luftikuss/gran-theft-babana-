// ============================================================================ airmesh.js
// Meshes for the ten aircraft and five submarines (aircraft.js), their spinning parts (rotors, props, fans), the
// parachute, and Port Mango Airfield: a concrete apron and runway built out over the sea east of the docks.
// Every vehicle is built in its own frame: +z is the nose, +y up, +x the left side, y = 0 where it rests.
'use strict';

function buildAirVehicles(W) {
  const R = W.R;
  const add = (id, info, build, opts) => { const b = new MeshBuilder(); build(b); const m = b.build(R, id, Object.assign({ icap: 16 }, opts || {})); W.meshes[id] = m; W.assets[id] = Object.assign({ bb: [[-1, 0, -2], [1, 2, 2]] }, info); return m; };
  const G = {
    paint: b => b.group('paint', { rough: 0.3, metal: 0.4 }), trim: b => b.group('trim', { rough: 0.6 }), glass: b => b.group('glass', { rough: 0.05, metal: 0.3 }),
    chrome: b => b.group('vchrome', { rough: 0.15, metal: 1 }), seat: b => b.group('vseat', { rough: 0.85 }), rubber: b => b.group('vrubber', { rough: 0.95 }),
    deco: b => b.group('vdeco', { rough: 0.45 }), metal: b => b.group('ametal', { rough: 0.35, metal: 0.8 }), cloth: b => b.group('acloth', { rough: 0.9 }),
    red: b => b.group('vlight_r', { rough: 0.2, em: [1, 0.12, 0.1, 2.2] }), blue: b => b.group('vlight_b', { rough: 0.2, em: [0.2, 0.4, 1, 2.2] }),
    head: b => b.group('head', { rough: 0.2, em: [1, 0.96, 0.86, 0.9] }), green: b => b.group('alight_g', { rough: 0.2, em: [0.2, 1, 0.35, 1.8] }),
    glow: b => b.group('aglow', { rough: 0.3, em: [1, 0.55, 0.2, 2.6] }), cyan: b => b.group('aglow_c', { rough: 0.3, em: [0.2, 0.9, 1, 2.0] }),
  };
  const P = [0.92, 0.92, 0.92], DK = [0.1, 0.1, 0.11], GL = [0.2, 0.3, 0.36], CH = [0.85, 0.86, 0.88], WH = [0.94, 0.94, 0.92], ME = [0.6, 0.62, 0.65];
  const box = (b, x0, y0, z0, x1, y1, z1, c) => OB.box(b, x0, y0, z0, x1, y1, z1, c);
  const slab = (b, M, hx, hy, hz, c) => OB.rbox(b, M, hx, hy, hz, c);
  const at = (x, y, z, ax, ay, az) => M4.mul(M4.translate(x, y, z), M4.rotXYZ(ax || 0, ay || 0, az || 0));
  const tube = (b, p0, p1, r0, r1, c, n) => OB.tube(b, p0, p1, r0, r1, n || 8, c);
  const wheel = (b, x, y, z, r, w) => { G.rubber(b); tube(b, [x - w / 2, y, z], [x + w / 2, y, z], r, r, [0.08, 0.08, 0.09], 10); G.chrome(b); for (const s of [-1, 1]) OB.blob(b, x + s * (w / 2 + 0.01), y, z, 0.015, r * 0.55, r * 0.55, CH, 2, 0, 3, 8); };
  // a wing panel: span from x0 to x1, chord from zl (leading) to zt (trailing), tips raised by `dihedral` per metre
  const wing = (b, x0, x1, y, zl, zt, ztip, thick, c, dihedral) => { const hw = Math.abs(x1 - x0) / 2, sg = Math.sign(x1 - x0) || 1, d = dihedral || 0;
    slab(b, at((x0 + x1) / 2, y + hw * d, (zl + zt) / 2, 0, 0, sg * Math.atan(d)), hw, thick / 2, Math.abs(zl - zt) / 2, c); };
  const V = (k, build) => { const s = VEH[k]; return add(s.aid, { veh: k, bb: [[-Math.max(s.wid, s.span || 0), 0, -s.len], [Math.max(s.wid, s.span || 0), s.tall || s.seatY * 1.8, s.len]] }, build); };

  // ---------------------------------------------------------------- spinning parts
  const blades = (id, n, r, chord, thick, c, axis, hub) => add(id, {}, b => { G.trim(b); for (let i = 0; i < n; i++) { const a = i / n * TAU;
      if (axis === 'y') slab(b, M4.mul(M4.rotXYZ(0, a, 0), M4.mul(M4.translate(r / 2, 0, 0), M4.rotXYZ(0.12, 0, 0))), r / 2, thick, chord, c);
      else if (axis === 'x') slab(b, M4.mul(M4.rotXYZ(a, 0, 0), M4.translate(0, r / 2, 0)), thick, r / 2, chord, c);
      else slab(b, M4.mul(M4.rotXYZ(0, 0, a), M4.mul(M4.translate(r / 2, 0, 0), M4.rotXYZ(0.25, 0, 0))), r / 2, chord, thick, c); }
    G.metal(b); if (axis === 'y') OB.cyl(b, 0, 0, -0.12, 0.14, hub || 0.16, (hub || 0.16) * 0.8, 10, ME, true); else if (axis === 'z') OB.blob(b, 0, 0, 0.06, hub || 0.14, hub || 0.14, (hub || 0.14) * 1.6, ME, 1, 0, 4, 10); else tube(b, [-0.06, 0, 0], [0.06, 0, 0], hub || 0.1, hub || 0.1, ME); }, { noShadow: false });
  blades('rot_main', 4, 5.0, 0.16, 0.025, [0.16, 0.16, 0.17], 'y', 0.22); blades('rot_main2', 2, 6.0, 0.2, 0.03, [0.2, 0.2, 0.22], 'y', 0.26);
  blades('rot_tail', 2, 0.75, 0.08, 0.015, [0.18, 0.18, 0.2], 'x', 0.07); blades('rot_gyro', 2, 3.9, 0.15, 0.025, [0.85, 0.8, 0.25], 'y', 0.15);
  blades('prop2', 2, 1.0, 0.09, 0.03, [0.15, 0.13, 0.12], 'z', 0.15); blades('prop3', 3, 0.95, 0.1, 0.03, [0.12, 0.12, 0.13], 'z', 0.17);
  blades('prop_sub', 4, 0.5, 0.1, 0.03, [0.75, 0.6, 0.2], 'z', 0.1); blades('prop_small', 3, 0.32, 0.07, 0.02, [0.2, 0.2, 0.22], 'z', 0.06);
  blades('fan_hb', 5, 0.58, 0.1, 0.02, [0.22, 0.22, 0.24], 'y', 0.12);
  // the burner's flame (drawn only while it's lit) and the jet's afterburner
  add('air_flame', {}, b => { G.glow(b); OB.cyl(b, 0, 0, 0, 1.3, 0.28, 0, 8, [1, 0.6, 0.15]); OB.cyl(b, 0, 0, 0, 0.8, 0.16, 0, 6, [1, 0.95, 0.6]); }, { noShadow: true });
  add('air_burn', {}, b => { G.glow(b); tube(b, [0, 0, 0], [0, 0, -2.4], 0.42, 0.05, [1, 0.5, 0.15], 10); G.cyan(b); tube(b, [0, 0, 0], [0, 0, -1.2], 0.28, 0.04, [0.5, 0.85, 1], 8); }, { noShadow: true });
  // parachute: a striped canopy, lines down to a harness at the monkey's shoulders
  add('air_chute', {}, b => { G.cloth(b); const rows = 4, cols = 12, rr = 2.6, hh = 1.4;
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const p = (u, v) => { const ph = u / rows * Math.PI * 0.45, th = v / cols * TAU; return [Math.sin(ph) * Math.cos(th) * rr, 2.2 + Math.cos(ph) * hh, Math.sin(ph) * Math.sin(th) * rr]; };
      const c = j % 2 ? [0.95, 0.85, 0.15] : [0.9, 0.25, 0.15], n = q => V3.norm([q[0], q[1] - 1.2, q[2]]); const a = p(i, j), b2 = p(i, j + 1), c2 = p(i + 1, j + 1), d = p(i + 1, j);
      b.quad(b.vert(a, n(a), c), b.vert(b2, n(b2), c), b.vert(c2, n(c2), c), b.vert(d, n(d), c)); b.quad(b.vert(a, V3.scale(n(a), -1), c), b.vert(d, V3.scale(n(d), -1), c), b.vert(c2, V3.scale(n(c2), -1), c), b.vert(b2, V3.scale(n(b2), -1), c)); }
    G.trim(b); for (let j = 0; j < cols; j += 2) { const th = j / cols * TAU, ph = Math.PI * 0.45; tube(b, [0, 0, 0], [Math.sin(ph) * Math.cos(th) * rr, 2.2 + Math.cos(ph) * hh, Math.sin(ph) * Math.sin(th) * rr], 0.012, 0.012, [0.9, 0.9, 0.9], 3); } }, { noShadow: false });

  // ---------------------------------------------------------------- helicopters
  const heliBody = (b, o) => { G.paint(b); OB.blob(b, 0, 1.35, 0.35, 1.05, 0.98, 2.0, P, 1, 0, 7, 14); box(b, -0.7, 1.9, -0.9, 0.7, 2.25, 0.9, P);
    tube(b, [0, 1.55, -1.4], [0, 1.75, -5.2], 0.34, 0.12, P, 10); slab(b, at(0, 2.25, -5.05, -0.35), 0.05, 0.55, 0.32, P); slab(b, at(0, 1.72, -4.6), 0.75, 0.04, 0.22, P);
    G.glass(b); OB.blob(b, 0, 1.5, 1.35, 0.9, 0.78, 1.0, GL, 2, 0, 6, 12); for (const s of [-1, 1]) slab(b, at(s * 0.98, 1.5, 0.0, 0, 0, s * 0.12), 0.03, 0.42, 0.55, GL);
    G.trim(b); for (const s of [-1, 1]) { tube(b, [s * 0.95, 0.08, -1.5], [s * 0.95, 0.08, 1.7], 0.06, 0.06, DK, 6); tube(b, [s * 0.95, 0.08, 1.7], [s * 0.95, 0.28, 2.0], 0.06, 0.05, DK, 6);
      for (const z of [-0.7, 0.9]) tube(b, [s * 0.95, 0.08, z], [s * 0.55, 0.62, z], 0.05, 0.05, DK, 6); }
    OB.cyl(b, 0, 0, 2.2, 2.42, 0.12, 0.1, 8, DK); OB.cyl(b, 0, -5.2, 1.5, 1.95, 0.06, 0.06, 6, DK);
    if (o && o.stripe) { G.deco(b); for (const s of [-1, 1]) slab(b, at(s * 1.0, 1.2, 0.2, 0, 0, -s * 0.08), 0.02, 0.12, 1.4, o.stripe); tube(b, [0, 1.2, -1.45], [0, 1.4, -4.4], 0.345, 0.2, o.stripe, 10); }
    if (o && o.bar) { G.red(b); box(b, -0.45, 2.27, 0.3, -0.08, 2.38, 0.5, [1, 0.2, 0.1]); G.blue(b); box(b, 0.08, 2.27, 0.3, 0.45, 2.38, 0.5, [0.3, 0.5, 1]); G.head(b); OB.blob(b, 0, 0.62, 1.6, 0.2, 0.15, 0.2, [1, 1, 0.9], 1, 0, 3, 8); }
    G.red(b); box(b, -0.06, 2.65, -5.15, 0.06, 2.75, -5.0, [1, 0.1, 0.1]); G.green(b); box(b, 0.7, 1.72, -4.65, 0.8, 1.78, -4.55, [0.2, 1, 0.3]); };
  V('heli', b => heliBody(b, { stripe: [0.12, 0.12, 0.14] }));
  V('acheli', b => heliBody(b, { stripe: [0.95, 0.45, 0.08], bar: 1 }));
  // the hoverbike: a bike frame between two ducted fans
  V('hoverbike', b => { G.paint(b); OB.blob(b, 0, 0.72, 0.1, 0.38, 0.32, 0.9, P, 1, 0, 5, 10); slab(b, at(0, 0.85, 0.85, 0.35), 0.3, 0.12, 0.35, P);
    G.seat(b); box(b, -0.22, 0.95, -0.55, 0.22, 1.08, 0.15, [0.12, 0.12, 0.13]); G.chrome(b); tube(b, [-0.4, 1.12, 0.7], [0.4, 1.12, 0.7], 0.03, 0.03, CH); tube(b, [0, 0.95, 0.75], [0, 1.12, 0.7], 0.035, 0.035, CH);
    G.trim(b); for (const z of [-1.25, 1.35]) { OB.cyl(b, 0, z, 0.35, 0.7, 0.68, 0.68, 16, [0.15, 0.15, 0.17]); OB.cyl(b, 0, z, 0.7, 0.35, 0.62, 0.62, 16, [0.2, 0.2, 0.22]); for (const s of [-1, 1]) box(b, s * 0.05 - 0.04, 0.45, z - s * 0.66, s * 0.05 + 0.04, 0.6, z - s * 0.3, DK); }
    tube(b, [0, 0.55, -0.6], [0, 0.55, -0.9], 0.08, 0.08, DK); tube(b, [0, 0.55, 0.7], [0, 0.55, 0.9], 0.08, 0.08, DK);
    G.cyan(b); for (const s of [-1, 1]) box(b, s * 0.39 - 0.01, 0.62, -0.5, s * 0.39 + 0.01, 0.68, 0.7, [0.4, 0.9, 1]); G.head(b); box(b, -0.14, 0.86, 1.18, 0.14, 0.95, 1.21, [1, 1, 0.9]);
    G.trim(b); for (const s of [-1, 1]) tube(b, [s * 0.3, 0.45, 0.0], [s * 0.42, 0.05, 0.0], 0.04, 0.04, DK, 5); tube(b, [-0.42, 0.05, -0.5], [-0.42, 0.05, 0.5], 0.04, 0.04, DK, 5); tube(b, [0.42, 0.05, -0.5], [0.42, 0.05, 0.5], 0.04, 0.04, DK, 5); });

  // ---------------------------------------------------------------- planes
  V('cub', b => { G.paint(b); tube(b, [0, 1.3, 1.75], [0, 1.35, -0.6], 0.6, 0.62, P, 12); tube(b, [0, 1.35, -0.6], [0, 1.5, -4.3], 0.62, 0.14, P, 12); OB.blob(b, 0, 1.3, 1.9, 0.55, 0.55, 0.45, P, 1, 0, 5, 12);
    G.deco(b); tube(b, [0, 1.05, 1.0], [0, 1.25, -4.0], 0.42, 0.06, [0.85, 0.15, 0.1], 12);
    G.paint(b); wing(b, 0.45, 5.6, 2.02, 1.25, -0.35, 0.1, 0.12, P, 0.02); wing(b, -0.45, -5.6, 2.02, 1.25, -0.35, 0.1, 0.12, P, 0.02); box(b, -0.5, 1.95, -0.35, 0.5, 2.08, 1.25, P);
    wing(b, 0.1, 1.8, 1.48, -3.65, -4.35, 0.05, 0.06, P); wing(b, -0.1, -1.8, 1.48, -3.65, -4.35, 0.05, 0.06, P); slab(b, at(0, 2.05, -4.05, -0.25), 0.04, 0.6, 0.42, P);
    G.glass(b); slab(b, at(0, 1.78, 1.0, 0.65), 0.5, 0.03, 0.32, GL); for (const s of [-1, 1]) slab(b, at(s * 0.6, 1.65, 0.35), 0.03, 0.28, 0.55, GL);
    G.trim(b); for (const s of [-1, 1]) { tube(b, [s * 0.5, 1.0, 0.7], [s * 2.6, 1.98, 0.8], 0.03, 0.03, DK, 5); tube(b, [s * 0.5, 0.9, 0.85], [s * 0.85, 0.3, 0.9], 0.05, 0.05, DK, 5); }
    wheel(b, -0.92, 0.3, 0.9, 0.3, 0.14); wheel(b, 0.92, 0.3, 0.9, 0.3, 0.14); G.trim(b); tube(b, [0, 0.85, -3.2], [0, 0.35, -3.35], 0.04, 0.04, DK, 5); wheel(b, 0, 0.15, -3.35, 0.15, 0.08);
    G.red(b); box(b, 5.5, 2.0, 0.3, 5.62, 2.08, 0.6, [1, 0.1, 0.1]); G.green(b); box(b, -5.62, 2.0, 0.3, -5.5, 2.08, 0.6, [0.2, 1, 0.3]); });
  V('biplane', b => { G.paint(b); tube(b, [0, 1.2, 1.9], [0, 1.25, -0.4], 0.55, 0.58, P, 12); tube(b, [0, 1.25, -0.4], [0, 1.4, -4.1], 0.58, 0.12, P, 12); OB.blob(b, 0, 1.2, 2.05, 0.6, 0.6, 0.35, ME, 1, 0, 5, 12);
    G.deco(b); for (const y of [0.95, 2.55]) { wing(b, 0.3, 4.4, y, 1.35, 0.05, 0, 0.1, [0.95, 0.88, 0.75], 0.0); wing(b, -0.3, -4.4, y, 1.35, 0.05, 0, 0.1, [0.95, 0.88, 0.75], 0.0); } box(b, -0.35, 2.5, 0.05, 0.35, 2.6, 1.35, [0.95, 0.88, 0.75]);
    G.paint(b); wing(b, 0.1, 1.6, 1.4, -3.5, -4.15, 0, 0.06, P); wing(b, -0.1, -1.6, 1.4, -3.5, -4.15, 0, 0.06, P); slab(b, at(0, 1.95, -3.9, -0.25), 0.04, 0.55, 0.38, P);
    G.trim(b); for (const s of [-1, 1]) for (const x of [1.4, 3.6]) for (const z of [0.25, 1.15]) tube(b, [s * x, 1.0, z], [s * x, 2.55, z], 0.035, 0.035, DK, 5);
    for (const s of [-1, 1]) { tube(b, [s * 0.35, 1.25, 0.9], [s * 0.35, 2.55, 0.9], 0.035, 0.035, DK, 5); tube(b, [s * 0.35, 0.95, 1.0], [s * 0.8, 0.32, 1.1], 0.05, 0.05, DK, 5); }
    G.seat(b); box(b, -0.35, 1.55, -0.9, 0.35, 1.8, -0.2, [0.25, 0.15, 0.1]); G.glass(b); slab(b, at(0, 1.92, 0.0, 0.7), 0.3, 0.02, 0.12, GL);
    wheel(b, -0.85, 0.32, 1.1, 0.32, 0.14); wheel(b, 0.85, 0.32, 1.1, 0.32, 0.14); G.trim(b); tube(b, [0, 0.9, -3.6], [0, 0.12, -3.75], 0.04, 0.03, DK, 5); });
  V('seaplane', b => { G.paint(b); tube(b, [0, 2.1, 2.0], [0, 2.15, -0.6], 0.65, 0.68, P, 12); tube(b, [0, 2.15, -0.6], [0, 2.35, -4.6], 0.68, 0.14, P, 12); OB.blob(b, 0, 2.1, 2.1, 0.6, 0.6, 0.45, P, 1, 0, 5, 12);
    G.deco(b); tube(b, [0, 1.8, 1.4], [0, 2.05, -4.3], 0.45, 0.06, [0.1, 0.45, 0.75], 12);
    G.paint(b); wing(b, 0.45, 6.2, 2.85, 1.35, -0.3, 0.1, 0.12, P, 0.02); wing(b, -0.45, -6.2, 2.85, 1.35, -0.3, 0.1, 0.12, P, 0.02); box(b, -0.5, 2.78, -0.3, 0.5, 2.92, 1.35, P);
    wing(b, 0.1, 2.0, 2.3, -3.85, -4.6, 0.05, 0.06, P); wing(b, -0.1, -2.0, 2.3, -3.85, -4.6, 0.05, 0.06, P); slab(b, at(0, 2.95, -4.3, -0.25), 0.04, 0.65, 0.45, P);
    G.glass(b); slab(b, at(0, 2.62, 1.05, 0.65), 0.52, 0.03, 0.34, GL); for (const s of [-1, 1]) slab(b, at(s * 0.66, 2.5, 0.35), 0.03, 0.3, 0.6, GL);
    G.deco(b); for (const s of [-1, 1]) { OB.blob(b, s * 1.35, 0.38, 0.2, 0.32, 0.3, 2.7, [0.92, 0.92, 0.9], 1, 0, 5, 10); G.trim(b); for (const z of [-0.6, 1.0]) tube(b, [s * 1.35, 0.6, z], [s * 0.45, 1.8, z], 0.05, 0.05, DK, 5); G.deco(b); }
    G.trim(b); for (const s of [-1, 1]) tube(b, [s * 0.55, 1.95, 0.7], [s * 2.8, 2.8, 0.8], 0.03, 0.03, DK, 5); });
  V('jet', b => { G.paint(b); OB.blob(b, 0, 1.55, -0.2, 0.75, 0.72, 4.6, P, 1, 0, 7, 14); OB.blob(b, 0, 1.45, 4.0, 0.32, 0.32, 1.0, P, 1, 0, 5, 10);
    for (const s of [-1, 1]) { b.tri(b.vert([s * 0.6, 1.35, 1.2], [0, 1, 0], P), b.vert(s > 0 ? [s * 4.6, 1.2, -2.5] : [s * 0.6, 1.35, -2.8], [0, 1, 0], P), b.vert(s > 0 ? [s * 0.6, 1.35, -2.8] : [s * 4.6, 1.2, -2.5], [0, 1, 0], P));
      b.tri(b.vert([s * 0.6, 1.28, 1.2], [0, -1, 0], P), b.vert(s > 0 ? [s * 0.6, 1.28, -2.8] : [s * 4.6, 1.15, -2.5], [0, -1, 0], P), b.vert(s > 0 ? [s * 4.6, 1.15, -2.5] : [s * 0.6, 1.28, -2.8], [0, -1, 0], P));
      b.tri(b.vert([s * 0.4, 1.6, -3.4], [0, 1, 0], P), b.vert(s > 0 ? [s * 2.0, 1.5, -4.6] : [s * 0.4, 1.6, -4.7], [0, 1, 0], P), b.vert(s > 0 ? [s * 0.4, 1.6, -4.7] : [s * 2.0, 1.5, -4.6], [0, 1, 0], P));
      b.tri(b.vert([s * 0.4, 1.55, -3.4], [0, -1, 0], P), b.vert(s > 0 ? [s * 0.4, 1.55, -4.7] : [s * 2.0, 1.45, -4.6], [0, -1, 0], P), b.vert(s > 0 ? [s * 2.0, 1.45, -4.6] : [s * 0.4, 1.55, -4.7], [0, -1, 0], P));
      slab(b, at(s * 0.45, 2.45, -3.9, -0.45, 0, s * 0.25), 0.04, 0.85, 0.55, P); }
    G.glass(b); OB.blob(b, 0, 2.15, 1.5, 0.48, 0.45, 1.5, [0.15, 0.2, 0.3], 2, 0, 5, 10);
    G.metal(b); tube(b, [0, 1.55, -4.6], [0, 1.55, -5.05], 0.5, 0.42, [0.3, 0.3, 0.32], 12); G.glow(b); OB.blob(b, 0, 1.55, -5.0, 0.36, 0.36, 0.06, [1, 0.5, 0.2], 1, 0, 3, 10);
    G.deco(b); for (const s of [-1, 1]) slab(b, at(s * 0.74, 1.6, 0.0, 0, 0, s * 0.1), 0.01, 0.08, 3.6, [0.12, 0.12, 0.14]);
    G.trim(b); tube(b, [0, 1.0, 3.0], [0, 0.3, 3.05], 0.06, 0.05, DK, 5); wheel(b, 0, 0.25, 3.05, 0.25, 0.14); for (const s of [-1, 1]) { G.trim(b); tube(b, [s * 1.2, 1.2, -1.2], [s * 1.25, 0.32, -1.2], 0.07, 0.06, DK, 5); wheel(b, s * 1.25, 0.3, -1.2, 0.3, 0.18); }
    G.red(b); box(b, 4.5, 1.15, -2.6, 4.62, 1.25, -2.4, [1, 0.1, 0.1]); G.green(b); box(b, -4.62, 1.15, -2.6, -4.5, 1.25, -2.4, [0.2, 1, 0.3]); });
  V('gyro', b => { G.paint(b); OB.blob(b, 0, 0.95, 0.7, 0.45, 0.45, 0.9, P, 1, 0, 5, 10); G.glass(b); slab(b, at(0, 1.35, 1.15, 0.9), 0.35, 0.02, 0.22, GL);
    G.trim(b); tube(b, [0, 0.65, 1.4], [0, 0.6, -2.6], 0.07, 0.06, DK, 6); tube(b, [0, 0.7, -0.4], [0, 2.55, -0.2], 0.07, 0.06, DK, 6); OB.cyl(b, 0, -0.2, 2.5, 2.62, 0.1, 0.08, 8, DK);
    G.seat(b); box(b, -0.25, 0.85, -0.55, 0.25, 1.0, 0.0, [0.15, 0.15, 0.17]); box(b, -0.25, 1.0, -0.62, 0.25, 1.5, -0.5, [0.15, 0.15, 0.17]);
    G.metal(b); OB.blob(b, 0, 1.0, -0.95, 0.3, 0.3, 0.38, [0.45, 0.45, 0.48], 1, 0, 4, 8);
    G.paint(b); slab(b, at(0, 1.05, -2.5), 0.04, 0.45, 0.32, P); slab(b, at(0, 0.62, -2.5), 0.7, 0.03, 0.22, P);
    G.trim(b); for (const s of [-1, 1]) tube(b, [0, 0.65, -0.2], [s * 0.8, 0.28, -0.2], 0.04, 0.04, DK, 5); wheel(b, -0.85, 0.26, -0.2, 0.26, 0.12); wheel(b, 0.85, 0.26, -0.2, 0.26, 0.12); tube(b, [0, 0.65, 1.3], [0, 0.22, 1.45], 0.04, 0.04, DK, 5); wheel(b, 0, 0.2, 1.45, 0.2, 0.1); });

  // ---------------------------------------------------------------- lighter than air
  const envelope = (b, cy, rx, ry, rz, cols, bottomOpen) => { const lat = 10, lon = 16, rows = [];
    for (let i = 0; i <= lat; i++) { const ph = i / lat * Math.PI * (bottomOpen ? 0.86 : 1), row = []; for (let j = 0; j <= lon; j++) { const th = j / lon * TAU; const taper = bottomOpen ? 1 - 0.45 * Math.max(0, (ph - Math.PI * 0.55) / (Math.PI * 0.31)) : 1;
        const p = [Math.sin(ph) * Math.cos(th) * rx * taper, cy + Math.cos(ph) * ry, Math.sin(ph) * Math.sin(th) * rz * taper]; row.push(p); } rows.push(row); }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) { const c = cols[j % cols.length], q = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]], n = q.map(p => V3.norm([p[0] / rx, (p[1] - cy) / ry, p[2] / rz]));
      b.quad(b.vert(q[0], n[0], c), b.vert(q[1], n[1], c), b.vert(q[2], n[2], c), b.vert(q[3], n[3], c)); } };
  V('balloon', b => { G.cloth(b); envelope(b, 9.0, 4.6, 5.0, 4.6, [[0.92, 0.2, 0.15], [0.98, 0.8, 0.15], [0.15, 0.55, 0.85], [0.98, 0.8, 0.15]], true);
    G.deco(b); box(b, -0.75, 0, -0.75, 0.75, 1.05, 0.75, [0.55, 0.38, 0.2]); for (let i = 0; i < 4; i++) box(b, -0.77, 0.15 + i * 0.25, -0.77, 0.77, 0.2 + i * 0.25, 0.77, [0.42, 0.28, 0.14]);
    G.trim(b); for (const [x, z] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) tube(b, [x, 1.05, z], [x * 2.6, 4.65, z * 2.6], 0.025, 0.025, [0.3, 0.25, 0.2], 4);
    G.metal(b); box(b, -0.3, 2.2, -0.3, 0.3, 2.55, 0.3, [0.35, 0.35, 0.38]); for (const s of [-1, 1]) tube(b, [s * 0.3, 2.35, 0], [s * 0.72, 1.1, 0], 0.03, 0.03, ME, 4); }, { noShadow: false });
  V('blimp', b => { G.paint(b); OB.blob(b, 0, 4.7, 0, 2.9, 2.8, 10.5, P, 1, 0, 9, 16);
    G.deco(b); for (const s of [-1, 1]) slab(b, at(s * 2.55, 4.0, 0, 0, 0, s * 0.55), 0.03, 0.45, 7.5, [0.1, 0.1, 0.12]); OB.blob(b, 0, 4.7, 10.3, 0.7, 0.7, 0.35, [0.95, 0.5, 0.1], 1, 0, 4, 10);
    G.paint(b); for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) slab(b, M4.mul(M4.translate(0, 4.7, -8.6), M4.mul(M4.rotXYZ(0, 0, a), M4.translate(0, 2.6, 0))), 0.06, 1.25, 1.4, [0.95, 0.5, 0.1]);
    G.trim(b); box(b, -0.85, 0.35, -1.6, 0.85, 1.85, 2.0, [0.85, 0.85, 0.82]); G.glass(b); box(b, -0.86, 1.05, -1.4, 0.86, 1.6, 1.85, GL); slab(b, at(0, 1.3, 2.1, 0.3), 0.75, 0.3, 0.05, GL);
    G.trim(b); for (const s of [-1, 1]) { tube(b, [s * 0.85, 1.2, 0.2], [s * 1.7, 1.25, 0.2], 0.06, 0.06, DK, 5); OB.blob(b, s * 1.8, 1.25, 0.0, 0.22, 0.22, 0.55, [0.3, 0.3, 0.32], 1, 0, 4, 8); } tube(b, [0, 0.35, 0.2], [0, 0.1, 0.25], 0.05, 0.05, DK, 5); wheel(b, 0, 0.12, 0.25, 0.12, 0.08);
    G.red(b); OB.blob(b, 0, 7.5, 0, 0.12, 0.12, 0.12, [1, 0.1, 0.1], 1, 0, 3, 6); });

  // ---------------------------------------------------------------- submarines
  V('sub', b => { G.paint(b); OB.blob(b, 0, 1.05, 0, 1.15, 1.1, 3.2, P, 1, 0, 7, 14); box(b, -0.55, 1.9, -0.35, 0.55, 2.55, 0.9, P); OB.cyl(b, 0, 0.27, 2.55, 2.72, 0.42, 0.4, 10, P);
    G.metal(b); tube(b, [0.25, 2.55, 0.6], [0.25, 3.3, 0.6], 0.05, 0.05, ME, 6); tube(b, [0.25, 3.3, 0.6], [0.25, 3.3, 0.85], 0.06, 0.06, ME, 6);
    G.paint(b); for (const s of [-1, 1]) { slab(b, at(s * 0.95, 1.05, -2.6), 0.45, 0.04, 0.25, P); slab(b, at(s * 0.6, 2.1, 0.55), 0.35, 0.03, 0.18, P); } slab(b, at(0, 1.6, -2.85), 0.04, 0.55, 0.28, P); slab(b, at(0, 0.5, -2.85), 0.04, 0.4, 0.25, P);
    G.glass(b); for (const z of [-1.2, -0.2, 0.8, 1.8]) for (const s of [-1, 1]) OB.blob(b, s * (1.08 - Math.abs(z) * 0.06), 1.15, z, 0.06, 0.22, 0.22, [0.2, 0.4, 0.5], 1, 0, 3, 8);
    G.metal(b); OB.cyl(b, 0, 0, 1.05, 1.05, 0.1, 0.1, 6, ME); tube(b, [0, 1.05, -3.0], [0, 1.05, -3.3], 0.14, 0.1, ME, 8); G.head(b); OB.blob(b, 0, 1.0, 3.18, 0.18, 0.18, 0.06, [1, 1, 0.9], 1, 0, 3, 8); });
  V('bubble', b => { G.paint(b); box(b, -1.15, 0.45, -1.3, 1.15, 1.05, 1.3, P); OB.blob(b, 0, 0.75, -1.4, 1.0, 0.45, 0.5, P, 1, 0, 4, 10);
    G.glass(b); OB.blob(b, 0, 1.05, 0.15, 1.05, 1.0, 1.15, [0.55, 0.75, 0.8], 2, 0, 6, 14);
    G.deco(b); for (const s of [-1, 1]) { OB.blob(b, s * 1.35, 0.75, -0.1, 0.28, 0.28, 1.2, [0.1, 0.6, 0.6], 1, 0, 4, 10); OB.cyl(b, s * 1.35, -1.35, 0.5, 1.0, 0.3, 0.3, 10, [0.1, 0.45, 0.45]); }
    G.trim(b); for (const s of [-1, 1]) { tube(b, [s * 0.9, 0.05, -1.2], [s * 0.9, 0.05, 1.2], 0.06, 0.06, DK, 6); for (const z of [-0.8, 0.8]) tube(b, [s * 0.9, 0.05, z], [s * 0.9, 0.45, z], 0.05, 0.05, DK, 5); }
    G.head(b); for (const s of [-1, 1]) OB.blob(b, s * 0.85, 0.6, 1.32, 0.16, 0.16, 0.06, [1, 1, 0.9], 1, 0, 3, 8); G.cyan(b); box(b, -1.16, 0.95, -1.0, -1.15, 1.0, 1.0, [0.3, 0.9, 1]); box(b, 1.15, 0.95, -1.0, 1.16, 1.0, 1.0, [0.3, 0.9, 1]); });
  V('seascoot', b => { G.paint(b); OB.blob(b, 0, 0.55, 0.3, 0.34, 0.34, 1.25, P, 1, 0, 5, 12); G.seat(b); box(b, -0.2, 0.82, -0.5, 0.2, 0.95, 0.2, [0.1, 0.1, 0.12]);
    G.trim(b); tube(b, [0, 0.55, -0.95], [0, 0.55, -1.45], 0.36, 0.36, [0.15, 0.15, 0.17], 12); tube(b, [-0.45, 1.0, 0.85], [0.45, 1.0, 0.85], 0.03, 0.03, DK, 5); tube(b, [0, 0.85, 0.9], [0, 1.0, 0.85], 0.03, 0.03, DK, 5);
    G.head(b); OB.blob(b, 0, 0.55, 1.55, 0.14, 0.14, 0.05, [1, 1, 0.9], 1, 0, 3, 8); G.cyan(b); for (const s of [-1, 1]) box(b, s * 0.33 - 0.01, 0.5, -0.3, s * 0.33 + 0.01, 0.58, 0.8, [0.3, 0.9, 1]); });
  V('barracuda', b => { G.paint(b); OB.blob(b, 0, 0.95, 0, 0.95, 0.75, 4.0, P, 1, 0, 7, 14); slab(b, at(0, 1.65, -1.5, 0.15), 0.06, 0.45, 1.1, P);
    for (const s of [-1, 1]) { slab(b, at(s * 1.3, 0.85, 0.2, 0, 0, s * 0.15), 0.55, 0.04, 0.6, P); slab(b, at(s * 0.7, 0.95, -3.4, 0, 0, s * 0.3), 0.4, 0.03, 0.3, P); }
    G.glass(b); OB.blob(b, 0, 1.45, 1.6, 0.6, 0.45, 1.25, [0.12, 0.25, 0.35], 2, 0, 5, 10);
    G.cyan(b); for (const s of [-1, 1]) slab(b, at(s * 0.86, 0.9, -0.2, 0, 0, s * 0.35), 0.01, 0.05, 3.0, [0.2, 0.9, 1]); G.metal(b); tube(b, [0, 0.95, -3.85], [0, 0.95, -4.2], 0.22, 0.16, ME, 8);
    G.head(b); for (const s of [-1, 1]) OB.blob(b, s * 0.35, 0.8, 3.85, 0.12, 0.08, 0.05, [1, 1, 0.9], 1, 0, 3, 8); });
  V('deepsea', b => { G.paint(b); box(b, -1.05, 0.55, -2.2, 1.05, 1.75, 0.9, P); OB.blob(b, 0, 1.15, -2.25, 1.0, 0.6, 0.45, P, 1, 0, 4, 10); box(b, -0.3, 1.75, -1.6, 0.3, 2.3, 0.0, P);
    G.glass(b); OB.blob(b, 0, 1.15, 1.25, 0.95, 0.95, 0.95, [0.5, 0.72, 0.8], 2, 0, 6, 14);
    G.deco(b); for (const s of [-1, 1]) { OB.blob(b, s * 1.25, 1.0, -0.6, 0.3, 0.3, 1.5, [0.95, 0.95, 0.92], 1, 0, 4, 10); }
    G.metal(b); for (const s of [-1, 1]) { tube(b, [s * 0.75, 0.7, 0.9], [s * 0.95, 0.45, 1.9], 0.07, 0.06, ME, 6); tube(b, [s * 0.95, 0.45, 1.9], [s * 0.75, 0.25, 2.5], 0.06, 0.05, ME, 6); slab(b, at(s * 0.68, 0.22, 2.6, 0.4, 0, 0), 0.04, 0.04, 0.18, ME); slab(b, at(s * 0.82, 0.22, 2.6, -0.2, 0, 0), 0.04, 0.04, 0.18, ME); }
    G.trim(b); for (const s of [-1, 1]) { tube(b, [s * 0.85, 0.08, -2.0], [s * 0.85, 0.08, 1.2], 0.06, 0.06, DK, 6); for (const z of [-1.5, 0.5]) tube(b, [s * 0.85, 0.08, z], [s * 0.85, 0.55, z], 0.05, 0.05, DK, 5); }
    G.head(b); for (const s of [-1, 1]) { tube(b, [s * 1.05, 1.6, 0.6], [s * 1.05, 1.6, 0.85], 0.14, 0.17, [1, 1, 0.92], 8); } OB.blob(b, 0, 2.3, -0.2, 0.12, 0.08, 0.12, [1, 0.6, 0.2], 1, 0, 3, 6); });

  // a rooftop helipad: a dark disc, a white ring and a big H
  add('helipad', { far: 1 }, b => { const N = 28, wp = [0.92, 0.92, 0.88]; b.group('af_pad', { rough: 0.8 });
    for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU; for (const [r0, r1, c, y] of [[0, 7.2, [0.2, 0.22, 0.24], 0], [6.4, 7.2, wp, 0.01]]) {
        const p = (a, r) => [Math.cos(a) * r, y, Math.sin(a) * r]; b.quad(b.vert(p(a0, r0), [0, 1, 0], c), b.vert(p(a0, r1), [0, 1, 0], c), b.vert(p(a1, r1), [0, 1, 0], c), b.vert(p(a1, r0), [0, 1, 0], c)); } }
    b.group('af_paint', { rough: 0.7 }); for (const [x0, z0, x1, z1] of [[-2.2, -2.8, -1.2, 2.8], [1.2, -2.8, 2.2, 2.8], [-1.2, -0.45, 1.2, 0.45]]) OB.box(b, x0, 0.005, z0, x1, 0.02, z1, wp);
    b.group('af_lamp_g', { rough: 0.3, em: [0.2, 1, 0.4, 1.8] }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; OB.box(b, Math.cos(a) * 7.4 - 0.15, 0, Math.sin(a) * 7.4 - 0.15, Math.cos(a) * 7.4 + 0.15, 0.2, Math.sin(a) * 7.4 + 0.15, [0.3, 1, 0.4]); } }, { icap: 2, noShadow: true });
  // ---------------------------------------------------------------- Port Mango Airfield
  buildAirfield(W, add);
}

// A concrete platform over the sea from the docks' east edge: the runway runs east-west along its north half; the
// apron, helipads, three hangars and the tower sit on the south half. Origin at the platform's centre, top at y = 0.
function buildAirfield(W, add) {
  const A = AIRFIELD, hx = A.len / 2, hz = A.wid / 2, top = 0, deep = -7;
  const cols = [];
  add('airfield', { far: 1 }, b => {
    const v = (p, n, c) => b.vert(p, n, c), quad = (a, c, d, e, n, col) => b.quad(v(a, n, col), v(c, n, col), v(d, n, col), v(e, n, col));
    const flat = (x0, z0, x1, z1, y, c) => quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], c);
    b.group('af_concrete', { rough: 0.92 });
    for (let x = -hx; x < hx - 0.1; x += 20) for (let z = -hz; z < hz - 0.1; z += 20) { const k = ((Math.floor(x / 20) + Math.floor(z / 20)) & 1) ? 0.6 : 0.63; flat(x, z, Math.min(x + 20, hx), Math.min(z + 20, hz), top, [k, k, k * 0.97]); }
    b.group('af_wall', { rough: 0.9 }); const wc = [0.5, 0.48, 0.45];
    quad([-hx, deep, hz], [hx, deep, hz], [hx, top, hz], [-hx, top, hz], [0, 0, 1], wc); quad([hx, deep, -hz], [-hx, deep, -hz], [-hx, top, -hz], [hx, top, -hz], [0, 0, -1], wc);
    quad([hx, deep, hz], [hx, deep, -hz], [hx, top, -hz], [hx, top, hz], [1, 0, 0], wc);
    // the runway: asphalt, edge lines, centre dashes, threshold bars and touchdown blocks at both ends
    b.group('af_asphalt', { rough: 0.85 }); const rz0 = A.rwz - A.rww / 2, rz1 = A.rwz + A.rww / 2, rx0 = -hx + 12, rx1 = hx - 10;
    flat(rx0, rz0, rx1, rz1, top + 0.02, [0.16, 0.16, 0.18]); flat(-hx + 30, rz1, -hx + 48, A.apz - 6, top + 0.02, [0.18, 0.18, 0.2]); flat(hx - 70, rz1, hx - 52, A.apz - 6, top + 0.02, [0.18, 0.18, 0.2]);
    b.group('af_paint', { rough: 0.7 }); const wp = [0.92, 0.92, 0.88], yp = [0.95, 0.78, 0.2];
    for (const z of [rz0 + 1, rz1 - 1.3]) flat(rx0 + 2, z, rx1 - 2, z + 0.3, top + 0.03, wp);
    for (let x = rx0 + 40; x < rx1 - 40; x += 24) flat(x, A.rwz - 0.3, x + 12, A.rwz + 0.3, top + 0.03, wp);
    for (const [xa, dir] of [[rx0 + 4, 1], [rx1 - 4, -1]]) { for (let i = -6; i <= 6; i++) { if (!i) continue; const z = A.rwz + i * 2.1; flat(Math.min(xa, xa + dir * 18), z - 0.6, Math.max(xa, xa + dir * 18), z + 0.6, top + 0.03, wp); }
      for (const s of [-1, 1]) flat(Math.min(xa + dir * 60, xa + dir * 82), A.rwz + s * 6.5 - 1.2, Math.max(xa + dir * 60, xa + dir * 82), A.rwz + s * 6.5 + 1.2, top + 0.03, wp); }
    for (const x of [-hx + 39, hx - 61]) flat(x - 0.25, rz1, x + 0.25, A.apz - 6, top + 0.03, yp);
    // apron stands and helipads: yellow boxes and big H's in circles
    for (const s of A.stands) { const [x, z, w, d] = s; for (const [a, c] of [[[x - w, z - d], [x + w, z - d + 0.3]], [[x - w, z + d - 0.3], [x + w, z + d]], [[x - w, z - d], [x - w + 0.3, z + d]], [[x + w - 0.3, z - d], [x + w, z + d]]]) flat(a[0], a[1], c[0], c[1], top + 0.03, yp); }
    for (const [x, z] of A.pads) { const N = 28; b.group('af_pad', { rough: 0.8 }); for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU; for (const [r0, r1, c] of [[0, 9, [0.22, 0.24, 0.26]], [8.2, 9, wp]]) {
        const p = (a, r) => [x + Math.cos(a) * r, top + (c === wp ? 0.035 : 0.025), z + Math.sin(a) * r]; quad(p(a0, r0), p(a1, r0), p(a1, r1), p(a0, r1), [0, 1, 0], c); } }
      b.group('af_paint', { rough: 0.7 }); flat(x - 2.6, z - 3.2, x - 1.4, z + 3.2, top + 0.04, wp); flat(x + 1.4, z - 3.2, x + 2.6, z + 3.2, top + 0.04, wp); flat(x - 1.4, z - 0.5, x + 1.4, z + 0.5, top + 0.04, wp); }
    // runway edge lights
    b.group('af_lamp', { rough: 0.3, em: [1, 0.85, 0.5, 1.6] }); for (let x = rx0; x <= rx1; x += 30) for (const z of [rz0 - 0.6, rz1 + 0.6]) OB.box(b, x - 0.2, top, z - 0.2, x + 0.2, top + 0.35, z + 0.2, [1, 0.9, 0.6]);
    b.group('af_lamp_g', { rough: 0.3, em: [0.2, 1, 0.4, 1.8] }); for (const x of [rx0 - 1, rx1 + 1]) for (let z = rz0; z <= rz1; z += 3) OB.box(b, x - 0.2, top, z - 0.2, x + 0.2, top + 0.3, z + 0.2, [0.3, 1, 0.4]);
    // hangars: a wall box with a curved roof and big doors facing the apron
    for (const [x, z, w, d, h] of A.hangars) { b.group('af_hangar', { rough: 0.6, metal: 0.4 }); const c = [0.78, 0.8, 0.82];
      OB.box(b, x - w, top, z - d, x + w, top + h, z + d, c); const N = 10; for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI, a1 = (i + 1) / N * Math.PI, p = (a, zz) => [x + Math.cos(a) * w, top + h + Math.sin(a) * w * 0.42, zz];
        quad(p(a1, z - d), p(a0, z - d), p(a0, z + d), p(a1, z + d), V3.norm([Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2) * 2.4, 0]), [0.66, 0.68, 0.7]);
        b.tri(v([x, top + h, z - d], [0, 0, -1], c), v(p(a1, z - d), [0, 0, -1], c), v(p(a0, z - d), [0, 0, -1], c)); b.tri(v([x, top + h, z + d], [0, 0, 1], c), v(p(a0, z + d), [0, 0, 1], c), v(p(a1, z + d), [0, 0, 1], c)); }
      b.group('af_door', { rough: 0.5, metal: 0.5 }); for (let i = 0; i < 6; i++) { const x0 = x - w * 0.85 + i * w * 1.7 / 6; OB.box(b, x0 + 0.1, top, z - d - 0.12, x0 + w * 1.7 / 6 - 0.1, top + h * 0.86, z - d, i % 2 ? [0.42, 0.45, 0.5] : [0.36, 0.4, 0.46]); }
      b.group('af_sign', { rough: 0.3, em: [1, 0.78, 0.25, 1.2] }); OB.box(b, x - w * 0.55, top + h * 0.9, z - d - 0.15, x + w * 0.55, top + h - 0.1, z - d - 0.05, [1, 0.8, 0.3]);
      cols.push([x, top + (h + w * 0.42) / 2, z, w, (h + w * 0.42) / 2, d, 'solid']); }
    // the control tower
    { const [x, z] = A.tower; b.group('af_tower', { rough: 0.7 }); OB.cyl(b, x, z, top, 17, 2.4, 2.0, 12, [0.85, 0.84, 0.8]); OB.cyl(b, x, z, 17, 18, 4.2, 4.2, 14, [0.3, 0.32, 0.35], true);
      b.group('glass', { rough: 0.05, metal: 0.3 }); OB.cyl(b, x, z, 18, 21, 4.0, 4.4, 14, [0.25, 0.4, 0.5]); b.group('af_tower', { rough: 0.7 }); OB.cyl(b, x, z, 21, 21.6, 4.6, 3.2, 14, [0.3, 0.32, 0.35], true);
      OB.cyl(b, x + 1, z, 21.6, 25, 0.08, 0.06, 5, [0.6, 0.6, 0.6]); b.group('vlight_r', { rough: 0.2, em: [1, 0.12, 0.1, 2.2] }); OB.box(b, x + 0.9, 25, z - 0.1, x + 1.1, 25.25, z + 0.1, [1, 0.1, 0.1]);
      OB.box(b, x - 4, top, z - 4, x + 4, top + 3.5, z + 4, [0.85, 0.84, 0.8]); cols.push([x, top + 10.5, z, 2.5, 10.5, 2.5, 'solid'], [x, top + 1.75, z, 4, 1.75, 4, 'solid']); }
    // windsock
    { const [x, z] = A.sock; b.group('trim', { rough: 0.6 }); OB.cyl(b, x, z, top, 7, 0.08, 0.06, 6, [0.6, 0.6, 0.62]); b.group('af_sock', { rough: 0.9 }); for (let i = 0; i < 5; i++) OB.box(b, x - 0.2, 6.3 - i * 0.12, z + 0.2 + i * 0.6, x + 0.2, 6.9 - i * 0.12, z + 0.8 + i * 0.6, i % 2 ? [0.95, 0.95, 0.95] : [0.95, 0.4, 0.1]); }
    // bollards along the edges so you can see where the platform ends
    b.group('af_bollard', { rough: 0.6 }); for (let x = -hx + 5; x < hx; x += 12) for (const z of [-hz + 0.6, hz - 0.6]) OB.box(b, x - 0.25, top, z - 0.25, x + 0.25, top + 0.9, z + 0.25, [0.95, 0.8, 0.15]);
    for (let z = -hz + 5; z < hz; z += 12) OB.box(b, hx - 0.85, top, z - 0.25, hx - 0.35, top + 0.9, z + 0.25, [0.95, 0.8, 0.15]);
  }, { icap: 2 });
  // the platform itself: solid blocks (top = the concrete) so wheels, feet and people all stand on it
  for (let x = -hx; x < hx - 0.1; x += 30) for (let z = -hz; z < hz - 0.1; z += 30) { const x1 = Math.min(x + 30, hx), z1 = Math.min(z + 30, hz); cols.push([(x + x1) / 2, (top + deep) / 2, (z + z1) / 2, (x1 - x) / 2, (top - deep) / 2, (z1 - z) / 2, 'solid']); }
  for (let x = -hx + 5; x < hx; x += 12) for (const z of [-hz + 0.6, hz - 0.6]) cols.push([x, 0.45, z, 0.25, 0.45, 0.25, 'thin']);
  W.assets.airfield.cols = cols; W.assets.airfield.bb = [[-hx, deep, -hz], [hx, 26, hz]];
}
