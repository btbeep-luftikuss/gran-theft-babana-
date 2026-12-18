// ============================================================================ wildlife.js - animals out in nature
// Nineteen kinds of animal live in the wilds, Banana Bay, the islands, the jungle, the volcano, the neighborhoods'
// gardens and Banyan Park. They're spawned around you where they belong and drift out of existence far behind you:
//   deer (bound away), wild boar (charge if you get close), capybara (don't care), goats (on the steep slopes; they
//   headbutt), gorillas (the silverback beats his chest, then charges), elephants (herds with calves), a jaguar (stalks
//   and pounces), rabbits and frogs (hop), tortoises, crabs (scuttle sideways), ducks (paddle), flamingos (wade,
//   then fly off), parrots and toucans (flocks), eagles (soar over the peaks), bats and fireflies at night,
//   butterflies by day, and snakes in the jungle.
// Each new kind you see pays and is listed in the phone's Wildlife app; photos with an animal in them do well on
// Bananagram. The models are built here from blobs and tubes (no assets), with legs, heads, tails and wings that move.
'use strict';
const FAUNA = {
  deer: { name: 'Deer', icon: '🦌', big: 1, shy: 22, walk: 1.3, run: 9, R: 20, group: [2, 4], cap: 10, hint: 'meadows and forest edges in the wilds and on Palm Heights' },
  boar: { name: 'Wild boar', icon: '🐗', big: 1, aggro: 8, walk: 1.1, run: 7.5, R: 16, group: [1, 3], cap: 6, hint: 'forests in the wilds, the jungle and the volcano\'s foot. They charge!' },
  capybara: { name: 'Capybara', icon: '🦫', big: 1, shy: 3, walk: 0.7, run: 3, R: 10, group: [3, 6], cap: 10, hint: 'lake shores, Banana Bay and the jungle. Very chill.' },
  goat: { name: 'Mountain goat', icon: '🐐', big: 1, aggro: 3.5, walk: 1.1, run: 6, R: 18, group: [2, 4], cap: 8, hint: 'steep slopes: Mt. Primate, Mount Mango, Skull Key' },
  gorilla: { name: 'Gorilla', icon: '🦍', big: 1, aggro: 7, walk: 1, run: 6.5, R: 14, group: [3, 5], cap: 7, hint: 'deep in Big Banana Jungle. Mind the silverback.' },
  elephant: { name: 'Elephant', icon: '🐘', big: 1, aggro: 4, walk: 1.2, run: 5, R: 40, group: [3, 5], cap: 7, hint: 'the open parts of Big Banana Jungle' },
  jaguar: { name: 'Jaguar', icon: '🐆', big: 1, aggro: 11, walk: 1.4, run: 11, R: 30, group: [1, 1], cap: 1, hint: 'somewhere in Big Banana Jungle. It finds you.' },
  rabbit: { name: 'Rabbit', icon: '🐇', shy: 9, walk: 1.5, run: 7, R: 10, group: [1, 2], cap: 10, hop: 0.28, near: 1, hint: 'grass in the wilds, the bay, the neighborhoods and Banyan Park' },
  frog: { name: 'Frog', icon: '🐸', shy: 3, walk: 0.8, run: 3, R: 4, group: [1, 2], cap: 6, hop: 0.2, near: 1, hint: 'right by fresh water' },
  tortoise: { name: 'Giant tortoise', icon: '🐢', big: 1, shy: 0, walk: 0.25, run: 0.25, R: 8, group: [1, 2], cap: 5, hint: 'Turtle Island' },
  crab: { name: 'Crab', icon: '🦀', shy: 4, walk: 0.6, run: 2.8, R: 6, group: [2, 4], cap: 12, crab: 1, near: 1, hint: 'every beach' },
  duck: { name: 'Duck', icon: '🦆', shy: 5, walk: 0.6, run: 1.8, R: 10, group: [3, 6], cap: 10, swim: 1, hint: 'lakes, rivers and the park pond' },
  flamingo: { name: 'Flamingo', icon: '🦩', big: 1, shy: 14, walk: 0.5, run: 0.5, R: 10, group: [4, 8], cap: 12, wade: 1, hint: 'warm shallows: Banana Bay, Coconut Cay, Sandbar Atoll, the resort' },
  parrot: { name: 'Parrot', icon: '🦜', fly: 1, alt: [7, 15], R: 22, group: [2, 5], cap: 12, hint: 'the jungle, Ruins Isle, Banana Bay and Coconut Grove' },
  eagle: { name: 'Eagle', icon: '🦅', big: 1, fly: 1, alt: [45, 80], R: 90, group: [1, 1], cap: 3, hint: 'high over the mountains' },
  bat: { name: 'Bat', icon: '🦇', fly: 1, alt: [3, 9], R: 14, group: [2, 4], cap: 8, night: 1, hint: 'at night: the wilds, the jungle, the volcano' },
  butterfly: { name: 'Butterfly', icon: '🦋', fly: 1, alt: [0.6, 2.2], R: 6, group: [1, 3], cap: 12, day: 1, near: 1, hint: 'flowery meadows by day' },
  firefly: { name: 'Firefly', icon: '✨', fly: 1, alt: [0.5, 2.5], R: 6, group: [6, 10], cap: 30, night: 1, near: 1, hint: 'meadows and lakes at night' },
  snake: { name: 'Snake', icon: '🐍', aggro: 2.2, walk: 0.5, run: 1.6, R: 8, group: [1, 1], cap: 3, hint: 'the jungle and Ruins Isle' },
};
// ---------------------------------------------------------------- the models
function faunaMeshes(W) { if (W._fauna) return; W._fauna = true; const R = W.R;
  const mk = (id, fn, opts) => { const b = new MeshBuilder(); b.group(id + '_m', Object.assign({ rough: 0.85 }, opts || {})); fn(b); const m = b.build(R, id, { icap: 256 }); W.meshes[id] = m; return m; };
  const blob = (b, c, r, col, belly, rows) => ocBlob(b, c, r, col, belly, rows || 7), tube = (b, p0, p1, r0, r1, col, s) => reefTube(b, p0, p1, r0, r1, col, s || 6), fin = (b, pts, col) => ocFin(b, pts, col);
  const spots = (b, c, r, col, spot, belly) => { const rows = 9, cols = 13, V = []; for (let j = 0; j <= rows; j++) { const ph = j / rows * Math.PI, row = []; for (let i = 0; i <= cols; i++) { const th = i / cols * TAU, n = [Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)];
        const nn = V3.norm([n[0] / r[0], n[1] / r[1], n[2] / r[2]]), sp = _hh(i * 3 + 1, j * 7 + 5) > 0.62 && n[1] > -0.2; row.push(b.vert([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], nn, n[1] < -0.3 && belly ? belly : sp ? spot : col, [0, 0])); } V.push(row); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) b.quad(V[j][i], V[j][i + 1], V[j + 1][i + 1], V[j + 1][i]); };
  const ears = (b, y, z, col, s) => { fin(b, [[0.04 * s, y, z], [0.15 * s, y + 0.12 * s, z - 0.05 * s], [0.06 * s, y + 0.06 * s, z - 0.06 * s]], col); fin(b, [[-0.04 * s, y, z], [-0.15 * s, y + 0.12 * s, z - 0.05 * s], [-0.06 * s, y + 0.06 * s, z - 0.06 * s]], col); };
  const eyes = (b, x, y, z, r) => { blob(b, [x, y, z], [r, r, r], [0.05, 0.04, 0.04], null, 4); blob(b, [-x, y, z], [r, r, r], [0.05, 0.04, 0.04], null, 4); };
  const leg = (id, L, r0, r1, col, hoof) => mk(id, b => { tube(b, [0, 0.04, 0], [0, -L, 0], r0, r1, col); blob(b, [0, -L + r1, 0.01], [r1 * 1.15, r1, r1 * 1.3], hoof || col, null, 4); });
  // deer
  const dB = [0.56, 0.38, 0.22], dC = [0.9, 0.84, 0.72];
  mk('fa_deer', b => { blob(b, [0, 1.0, 0], [0.24, 0.3, 0.62], dB, dC); tube(b, [0, 1.1, 0.42], [0, 1.5, 0.66], 0.11, 0.08, dB); blob(b, [0, 1.02, -0.55], [0.16, 0.18, 0.09], dC); blob(b, [0, 1.13, -0.63], [0.05, 0.08, 0.05], [0.95, 0.93, 0.88]); });
  const dHead = antlers => b => { blob(b, [0, 0.02, 0.12], [0.08, 0.09, 0.19], dB, dC); blob(b, [0, -0.01, 0.3], [0.04, 0.04, 0.04], [0.08, 0.06, 0.06], null, 4); ears(b, 0.07, 0.03, dB, 1); eyes(b, 0.065, 0.05, 0.17, 0.018);
    if (antlers) for (const s of [-1, 1]) { const a = [0.04 * s, 0.09, 0.02], m = [0.13 * s, 0.32, -0.04], t = [0.2 * s, 0.5, -0.12], c = [0.62, 0.55, 0.42]; tube(b, a, m, 0.022, 0.016, c, 5); tube(b, m, t, 0.016, 0.008, c, 5); tube(b, m, [0.07 * s, 0.46, 0.06], 0.012, 0.006, c, 4); tube(b, [0.17 * s, 0.42, -0.08], [0.27 * s, 0.52, -0.02], 0.01, 0.005, c, 4); } };
  mk('fa_deer_head', dHead(0)); mk('fa_stag_head', dHead(1)); leg('fa_deer_leg', 0.84, 0.05, 0.03, dB, [0.12, 0.1, 0.09]);
  // boar
  const bB = [0.27, 0.21, 0.17];
  mk('fa_boar', b => { blob(b, [0, 0.6, 0], [0.3, 0.33, 0.62], bB, [0.34, 0.29, 0.24]); for (let i = 0; i < 9; i++) { const z = 0.4 - i * 0.1; fin(b, [[0, 0.88 - Math.abs(z) * 0.25, z + 0.05], [0, 1.0 - Math.abs(z) * 0.25, z], [0, 0.88 - Math.abs(z) * 0.25, z - 0.05]], [0.16, 0.13, 0.1]); } tube(b, [0, 0.66, -0.6], [0, 0.5, -0.72], 0.02, 0.01, bB, 4); });
  mk('fa_boar_head', b => { blob(b, [0, -0.04, 0.16], [0.17, 0.17, 0.25], bB); blob(b, [0, -0.1, 0.42], [0.08, 0.07, 0.04], [0.5, 0.36, 0.32], null, 5); ears(b, 0.1, 0.02, bB, 1); eyes(b, 0.09, 0.03, 0.27, 0.017); for (const s of [-1, 1]) tube(b, [0.07 * s, -0.12, 0.36], [0.11 * s, -0.01, 0.44], 0.018, 0.006, [0.95, 0.92, 0.84], 4); });
  leg('fa_boar_leg', 0.44, 0.06, 0.045, bB, [0.1, 0.08, 0.07]);
  // capybara
  const cB = [0.55, 0.4, 0.27];
  mk('fa_capy', b => { blob(b, [0, 0.42, 0], [0.28, 0.27, 0.52], cB, [0.48, 0.36, 0.25]); });
  mk('fa_capy_head', b => { blob(b, [0, 0, 0.14], [0.14, 0.14, 0.2], cB); blob(b, [0, -0.01, 0.31], [0.1, 0.09, 0.06], [0.38, 0.27, 0.2]); blob(b, [0.08, 0.13, 0.04], [0.035, 0.03, 0.02], [0.4, 0.28, 0.2], null, 4); blob(b, [-0.08, 0.13, 0.04], [0.035, 0.03, 0.02], [0.4, 0.28, 0.2], null, 4); eyes(b, 0.1, 0.06, 0.18, 0.016); });
  leg('fa_capy_leg', 0.28, 0.055, 0.045, cB, [0.2, 0.15, 0.12]);
  // goat
  const gB = [0.9, 0.88, 0.84];
  mk('fa_goat', b => { blob(b, [0, 0.74, 0], [0.22, 0.26, 0.46], gB, [0.8, 0.78, 0.74]); fin(b, [[0, 0.86, -0.42], [0, 1.02, -0.52], [0, 0.82, -0.5]], gB); tube(b, [0, 0.78, 0.32], [0, 0.98, 0.45], 0.09, 0.07, gB); });
  mk('fa_goat_head', b => { blob(b, [0, 0.02, 0.12], [0.08, 0.09, 0.16], gB); blob(b, [0, -0.1, 0.17], [0.03, 0.07, 0.03], [0.7, 0.68, 0.64], null, 4); eyes(b, 0.06, 0.05, 0.15, 0.015); ears(b, 0.04, 0.0, gB, 0.8);
    for (const s of [-1, 1]) { const c = [0.42, 0.38, 0.32]; tube(b, [0.04 * s, 0.09, 0.05], [0.08 * s, 0.2, -0.06], 0.022, 0.016, c, 5); tube(b, [0.08 * s, 0.2, -0.06], [0.1 * s, 0.15, -0.2], 0.016, 0.006, c, 5); } });
  leg('fa_goat_leg', 0.56, 0.045, 0.03, gB, [0.25, 0.22, 0.2]);
  // gorilla (and the silverback: a grey saddle)
  const kB = [0.12, 0.11, 0.11], kF = [0.27, 0.24, 0.24];
  const gor = silver => b => { blob(b, [0, 0.82, -0.22], [0.36, 0.36, 0.36], kB); blob(b, [0, 1.12, 0.22], [0.5, 0.36, 0.38], kB, kF); if (silver) blob(b, [0, 1.06, -0.12], [0.37, 0.22, 0.42], [0.55, 0.55, 0.56]); };
  mk('fa_gorilla', gor(0)); mk('fa_silverback', gor(1));
  mk('fa_gorilla_head', b => { blob(b, [0, 0.05, 0.06], [0.2, 0.22, 0.2], kB); blob(b, [0, 0.0, 0.2], [0.14, 0.13, 0.07], kF); blob(b, [0, 0.1, 0.21], [0.15, 0.04, 0.05], kB, null, 5); blob(b, [0, 0.23, 0.0], [0.09, 0.1, 0.13], kB, null, 5); eyes(b, 0.06, 0.06, 0.25, 0.02); });
  mk('fa_gorilla_arm', b => { tube(b, [0, 0.05, 0], [0, -1.0, 0.02], 0.13, 0.09, kB); blob(b, [0, -1.02, 0.06], [0.1, 0.07, 0.12], kF, null, 5); });
  mk('fa_gorilla_leg', b => { tube(b, [0, 0.05, 0], [0, -0.6, 0], 0.13, 0.1, kB); blob(b, [0, -0.62, 0.08], [0.1, 0.06, 0.16], kF, null, 5); });
  // elephant
  const eB = [0.52, 0.5, 0.5];
  mk('fa_elephant', b => { blob(b, [0, 1.9, 0], [0.85, 0.85, 1.3], eB, null, 9); tube(b, [0, 1.95, -1.25], [0, 1.2, -1.45], 0.06, 0.03, eB, 5); });
  mk('fa_elephant_head', b => { blob(b, [0, 0, 0.28], [0.55, 0.6, 0.5], eB, null, 8); for (const s of [-1, 1]) { fin(b, [[0.38 * s, 0.35, 0.15], [1.05 * s, 0.22, -0.2], [0.85 * s, -0.65, -0.12]], [0.56, 0.5, 0.5]); fin(b, [[0.38 * s, 0.35, 0.15], [0.85 * s, -0.65, -0.12], [0.36 * s, -0.42, 0.1]], [0.56, 0.5, 0.5]);
      tube(b, [0.25 * s, -0.35, 0.6], [0.3 * s, -0.75, 1.1], 0.07, 0.03, [0.96, 0.94, 0.86], 5); } eyes(b, 0.38, 0.12, 0.55, 0.035); });
  mk('fa_trunk', b => { const P = [[0, 0, 0], [0, -0.5, 0.22], [0, -1.05, 0.3], [0, -1.45, 0.22]]; for (let i = 0; i < 3; i++) tube(b, P[i], P[i + 1], 0.2 - i * 0.045, 0.16 - i * 0.045, eB, 7); });
  mk('fa_elephant_leg', b => { tube(b, [0, 0.1, 0], [0, -1.15, 0], 0.24, 0.2, eB, 8); blob(b, [0, -1.12, 0.02], [0.23, 0.08, 0.25], [0.6, 0.58, 0.56], null, 5); });
  // jaguar
  const jB = [0.86, 0.6, 0.26], jS = [0.18, 0.12, 0.07], jC = [0.94, 0.88, 0.74];
  mk('fa_jaguar', b => spots(b, [0, 0.62, 0], [0.22, 0.24, 0.7], jB, jS, jC));
  mk('fa_jaguar_head', b => { spots(b, [0, 0, 0.1], [0.15, 0.14, 0.17], jB, jS, null); blob(b, [0, -0.05, 0.24], [0.08, 0.06, 0.06], jC, null, 5); blob(b, [0.09, 0.12, 0.02], [0.04, 0.04, 0.02], jB, null, 4); blob(b, [-0.09, 0.12, 0.02], [0.04, 0.04, 0.02], jB, null, 4); eyes(b, 0.07, 0.04, 0.22, 0.016); });
  mk('fa_jaguar_tail', b => { tube(b, [0, 0, 0], [0, -0.12, -0.4], 0.05, 0.04, jB, 5); tube(b, [0, -0.12, -0.4], [0, -0.3, -0.75], 0.04, 0.03, jS, 5); });
  leg('fa_jaguar_leg', 0.56, 0.06, 0.045, jB, jC);
  // rabbit, frog, tortoise, crab
  mk('fa_rabbit', b => { blob(b, [0, 0.18, 0], [0.12, 0.13, 0.18], [0.6, 0.52, 0.42], [0.85, 0.8, 0.72]); blob(b, [0, 0.21, -0.18], [0.05, 0.05, 0.05], [0.97, 0.96, 0.94], null, 4); blob(b, [0, 0.07, 0.1], [0.05, 0.05, 0.08], [0.55, 0.47, 0.37], null, 4);
    blob(b, [0, 0.29, 0.17], [0.075, 0.075, 0.085], [0.6, 0.52, 0.42]); eyes(b, 0.055, 0.31, 0.21, 0.013); for (const s of [-1, 1]) tube(b, [0.03 * s, 0.34, 0.16], [0.05 * s, 0.53, 0.1], 0.026, 0.02, [0.62, 0.54, 0.44], 5); });
  mk('fa_frog', b => { blob(b, [0, 0.05, 0], [0.07, 0.05, 0.08], [0.3, 0.62, 0.22], [0.85, 0.85, 0.6], 5); blob(b, [0.035, 0.09, 0.05], [0.022, 0.022, 0.022], [0.95, 0.85, 0.2], null, 4); blob(b, [-0.035, 0.09, 0.05], [0.022, 0.022, 0.022], [0.95, 0.85, 0.2], null, 4);
    for (const s of [-1, 1]) { fin(b, [[0.05 * s, 0.02, -0.04], [0.11 * s, 0.0, -0.02], [0.08 * s, 0.0, -0.1]], [0.26, 0.55, 0.2]); fin(b, [[0.04 * s, 0.02, 0.05], [0.08 * s, 0.0, 0.08], [0.07 * s, 0.0, 0.03]], [0.26, 0.55, 0.2]); } });
  mk('fa_tortoise', b => { spots(b, [0, 0.3, 0], [0.42, 0.26, 0.52], [0.42, 0.34, 0.2], [0.3, 0.24, 0.14], null); blob(b, [0, 0.14, 0], [0.4, 0.08, 0.48], [0.62, 0.55, 0.36]); });
  mk('fa_tortoise_head', b => { tube(b, [0, 0, -0.05], [0, 0.03, 0.08], 0.07, 0.065, [0.5, 0.48, 0.34], 6); blob(b, [0, 0.04, 0.12], [0.08, 0.075, 0.11], [0.5, 0.48, 0.34]); eyes(b, 0.06, 0.07, 0.17, 0.012); });
  leg('fa_tortoise_leg', 0.17, 0.08, 0.08, [0.5, 0.48, 0.34]);
  mk('fa_crab', b => { const C = [0.88, 0.3, 0.15]; blob(b, [0, 0.09, 0], [0.15, 0.05, 0.1], C, [0.95, 0.7, 0.5], 5); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) { const z = -0.06 + i * 0.05; tube(b, [0.12 * s, 0.08, z], [0.22 * s, 0.1, z - 0.01], 0.012, 0.01, C, 4); tube(b, [0.22 * s, 0.1, z - 0.01], [0.27 * s, 0.0, z - 0.03], 0.01, 0.006, C, 4); }
      tube(b, [0.1 * s, 0.09, 0.07], [0.16 * s, 0.11, 0.16], 0.016, 0.014, C, 4); blob(b, [0.17 * s, 0.11, 0.2], [0.05, 0.035, 0.06], C, null, 4); tube(b, [0.03 * s, 0.12, 0.08], [0.04 * s, 0.17, 0.09], 0.008, 0.008, C, 4); blob(b, [0.04 * s, 0.18, 0.09], [0.015, 0.015, 0.015], [0.05, 0.05, 0.05], null, 3); } });
  // duck, flamingo
  mk('fa_duck', b => { blob(b, [0, 0.12, 0], [0.12, 0.1, 0.2], [0.52, 0.42, 0.32], [0.75, 0.72, 0.68], 6); blob(b, [0, 0.27, 0.15], [0.065, 0.07, 0.075], [0.12, 0.45, 0.22], null, 5); blob(b, [0, 0.21, 0.13], [0.06, 0.02, 0.05], [0.95, 0.95, 0.95], null, 4); blob(b, [0, 0.26, 0.23], [0.03, 0.018, 0.05], [0.95, 0.72, 0.15], null, 4); fin(b, [[0, 0.16, -0.16], [0, 0.24, -0.27], [0, 0.12, -0.24]], [0.2, 0.18, 0.18]); eyes(b, 0.05, 0.29, 0.19, 0.01); });
  mk('fa_duck_wing', b => fin(b, [[0, 0, 0.08], [0.32, 0.02, -0.02], [0.18, 0, -0.12], [0, 0, -0.06]].slice(0, 3), [0.45, 0.36, 0.28]));
  const fP = [0.98, 0.55, 0.62];
  mk('fa_flamingo', b => { blob(b, [0, 1.0, 0], [0.16, 0.15, 0.28], fP, null, 6); fin(b, [[0, 1.02, -0.22], [0, 1.08, -0.42], [0, 0.95, -0.36]], [0.95, 0.45, 0.52]); const N = [[0, 1.05, 0.2], [0, 1.3, 0.25], [0, 1.5, 0.12], [0, 1.64, 0.2]]; for (let i = 0; i < 3; i++) tube(b, N[i], N[i + 1], 0.04, 0.032, fP, 5);
    blob(b, [0, 1.66, 0.24], [0.05, 0.05, 0.06], fP, null, 5); tube(b, [0, 1.66, 0.28], [0, 1.58, 0.37], 0.022, 0.014, [0.95, 0.92, 0.85], 4); tube(b, [0, 1.58, 0.37], [0, 1.54, 0.36], 0.014, 0.006, [0.08, 0.08, 0.08], 4); eyes(b, 0.035, 1.68, 0.26, 0.008); });
  mk('fa_flamingo_leg', b => { tube(b, [0, 0, 0], [0, -0.92, 0], 0.016, 0.014, [0.95, 0.5, 0.55], 4); fin(b, [[0, -0.91, 0], [0.05, -0.92, 0.1], [-0.05, -0.92, 0.1]], [0.9, 0.45, 0.5]); });
  mk('fa_flamingo_wing', b => { fin(b, [[0, 0, 0.12], [0.7, 0.03, -0.05], [0.4, 0, -0.18]], fP); fin(b, [[0.4, 0, -0.18], [0.7, 0.03, -0.05], [0.72, 0.03, -0.12]], [0.1, 0.1, 0.1]); });
  // birds: parrots (three colours), eagle, bat
  const bird = (id, body, belly, head, beak, tail, big) => mk(id, b => { const s = big || 1; blob(b, [0, 0, 0], [0.07 * s, 0.08 * s, 0.16 * s], body, belly, 5); blob(b, [0, 0.06 * s, 0.13 * s], [0.06 * s, 0.06 * s, 0.065 * s], head, null, 5); blob(b, [0, 0.04 * s, 0.2 * s], [0.025 * s, 0.035 * s, big ? 0.07 : 0.035], beak, null, 4); fin(b, [[0, 0, -0.12 * s], [0.04 * s, -0.03 * s, -0.45 * s], [-0.04 * s, -0.03 * s, -0.45 * s]], tail); eyes(b, 0.05 * s, 0.08 * s, 0.16 * s, 0.01 * s); });
  bird('fa_parrot_red', [0.86, 0.12, 0.1], null, [0.88, 0.14, 0.1], [0.92, 0.9, 0.85], [0.2, 0.35, 0.9]); bird('fa_parrot_blue', [0.15, 0.4, 0.88], [0.98, 0.82, 0.15], [0.15, 0.42, 0.9], [0.12, 0.12, 0.12], [0.12, 0.3, 0.8]); bird('fa_toucan', [0.06, 0.06, 0.06], null, [0.98, 0.95, 0.6], [0.98, 0.55, 0.1], [0.06, 0.06, 0.06], 1.25);
  mk('fa_parrot_wing', b => { fin(b, [[0, 0, 0.06], [0.42, 0.02, -0.04], [0.2, 0, -0.14]], [0.2, 0.4, 0.9]); fin(b, [[0.2, 0, -0.14], [0.42, 0.02, -0.04], [0.44, 0.02, -0.1]], [0.98, 0.82, 0.15]); });
  mk('fa_toucan_wing', b => { fin(b, [[0, 0, 0.06], [0.42, 0.02, -0.04], [0.2, 0, -0.14]], [0.08, 0.08, 0.08]); });
  mk('fa_eagle', b => { blob(b, [0, 0, 0], [0.13, 0.13, 0.42], [0.36, 0.24, 0.14], null, 6); blob(b, [0, 0.05, 0.38], [0.09, 0.09, 0.1], [0.96, 0.96, 0.94], null, 5); blob(b, [0, 0.02, 0.49], [0.03, 0.04, 0.05], [0.98, 0.78, 0.15], null, 4); fin(b, [[0, 0, -0.35], [0.14, 0, -0.68], [-0.14, 0, -0.68]], [0.96, 0.96, 0.94]); });
  mk('fa_eagle_wing', b => { fin(b, [[0, 0, 0.16], [1.15, 0.06, -0.02], [0.95, 0.03, -0.26]], [0.34, 0.22, 0.13]); fin(b, [[0, 0, 0.16], [0.95, 0.03, -0.26], [0, 0, -0.14]], [0.3, 0.2, 0.12]); fin(b, [[1.15, 0.06, -0.02], [1.3, 0.07, -0.12], [0.95, 0.03, -0.26]], [0.12, 0.1, 0.08]); });
  mk('fa_bat', b => { blob(b, [0, 0, 0], [0.04, 0.04, 0.065], [0.12, 0.1, 0.1], null, 4); ears(b, 0.03, 0.05, [0.12, 0.1, 0.1], 0.4); });
  mk('fa_bat_wing', b => { fin(b, [[0, 0, 0.04], [0.24, 0.03, 0.02], [0.2, 0, -0.07]], [0.15, 0.12, 0.12]); fin(b, [[0, 0, 0.04], [0.2, 0, -0.07], [0.04, 0, -0.05]], [0.15, 0.12, 0.12]); });
  // insects
  for (const [k, c1, c2] of [['orange', [0.98, 0.55, 0.1], [0.1, 0.08, 0.06]], ['blue', [0.2, 0.55, 0.98], [0.1, 0.2, 0.5]], ['yellow', [0.98, 0.9, 0.3], [0.5, 0.45, 0.15]]]) mk('fa_bfly_' + k, b => { fin(b, [[0, 0, 0.01], [0.09, 0, 0.05], [0.08, 0, -0.03]], c1); fin(b, [[0, 0, -0.01], [0.07, 0, -0.03], [0.04, 0, -0.07]], c2); });
  mk('fa_bfly_body', b => tube(b, [0, 0, 0.03], [0, 0, -0.04], 0.006, 0.004, [0.08, 0.06, 0.05], 4));
  mk('fa_firefly', b => blob(b, [0, 0, 0], [0.035, 0.035, 0.035], [0.85, 1, 0.35], null, 4), { em: [0.75, 1, 0.3, 7] });
  // snake: one segment, drawn a dozen times along a wave
  mk('fa_snake_seg', b => blob(b, [0, 0.04, 0], [0.05, 0.045, 0.1], [0.25, 0.42, 0.18], [0.75, 0.72, 0.4], 5));
  mk('fa_snake_head', b => { blob(b, [0, 0.045, 0.04], [0.06, 0.045, 0.09], [0.22, 0.38, 0.16], null, 5); eyes(b, 0.035, 0.07, 0.1, 0.01); tube(b, [0, 0.03, 0.13], [0, 0.03, 0.2], 0.004, 0.002, [0.85, 0.15, 0.15], 3); });
}
// what each kind is made of: the body mesh, a head on a neck pivot, legs at the hips (and which pair moves together),
// wings at the shoulders. 'stand': hip height the body sits at; 'S': scale
const FAUNA_PARTS = {
  deer: { body: 'fa_deer', head: 'fa_deer_head', headAt: [0, 1.5, 0.66], leg: 'fa_deer_leg', hips: [[0.13, 0.86, 0.4, 0], [-0.13, 0.86, 0.4, 1], [0.13, 0.86, -0.42, 1], [-0.13, 0.86, -0.42, 0]], stride: 1.6 },
  boar: { body: 'fa_boar', head: 'fa_boar_head', headAt: [0, 0.66, 0.55], leg: 'fa_boar_leg', hips: [[0.16, 0.44, 0.38, 0], [-0.16, 0.44, 0.38, 1], [0.16, 0.44, -0.4, 1], [-0.16, 0.44, -0.4, 0]], stride: 0.9 },
  capybara: { body: 'fa_capy', head: 'fa_capy_head', headAt: [0, 0.56, 0.45], leg: 'fa_capy_leg', hips: [[0.15, 0.3, 0.32, 0], [-0.15, 0.3, 0.32, 1], [0.15, 0.3, -0.32, 1], [-0.15, 0.3, -0.32, 0]], stride: 0.6 },
  goat: { body: 'fa_goat', head: 'fa_goat_head', headAt: [0, 0.98, 0.45], leg: 'fa_goat_leg', hips: [[0.12, 0.58, 0.32, 0], [-0.12, 0.58, 0.32, 1], [0.12, 0.58, -0.32, 1], [-0.12, 0.58, -0.32, 0]], stride: 1.1 },
  gorilla: { body: 'fa_gorilla', head: 'fa_gorilla_head', headAt: [0, 1.32, 0.5], leg: 'fa_gorilla_leg', arm: 'fa_gorilla_arm', hips: [[0.46, 1.14, 0.34, 0, 'arm'], [-0.46, 1.14, 0.34, 1, 'arm'], [0.25, 0.64, -0.26, 1], [-0.25, 0.64, -0.26, 0]], stride: 1.3 },
  elephant: { body: 'fa_elephant', head: 'fa_elephant_head', headAt: [0, 2.25, 1.15], trunk: 'fa_trunk', trunkAt: [0, -0.15, 0.68], leg: 'fa_elephant_leg', hips: [[0.5, 1.22, 0.75, 0], [-0.5, 1.22, 0.75, 1], [0.5, 1.22, -0.75, 1], [-0.5, 1.22, -0.75, 0]], stride: 2.2 },
  jaguar: { body: 'fa_jaguar', head: 'fa_jaguar_head', headAt: [0, 0.74, 0.7], tail: 'fa_jaguar_tail', tailAt: [0, 0.72, -0.68], leg: 'fa_jaguar_leg', hips: [[0.13, 0.58, 0.45, 0], [-0.13, 0.58, 0.45, 1], [0.13, 0.58, -0.45, 1], [-0.13, 0.58, -0.45, 0]], stride: 1.5 },
  tortoise: { body: 'fa_tortoise', head: 'fa_tortoise_head', headAt: [0, 0.2, 0.48], leg: 'fa_tortoise_leg', hips: [[0.3, 0.17, 0.32, 0], [-0.3, 0.17, 0.32, 1], [0.3, 0.17, -0.32, 1], [-0.3, 0.17, -0.32, 0]], stride: 0.3 },
  rabbit: { body: 'fa_rabbit' }, frog: { body: 'fa_frog' }, crab: { body: 'fa_crab' },
  duck: { body: 'fa_duck', wing: 'fa_duck_wing', wingAt: [0.08, 0.16, 0.02] },
  flamingo: { body: 'fa_flamingo', leg: 'fa_flamingo_leg', hips: [[0.05, 0.92, 0, 0], [-0.05, 0.92, 0, 1]], wing: 'fa_flamingo_wing', wingAt: [0.1, 1.04, 0.05], stride: 0.7 },
  parrot: { body: 'fa_parrot_red', wing: 'fa_parrot_wing', wingAt: [0.05, 0.02, 0.02] }, eagle: { body: 'fa_eagle', wing: 'fa_eagle_wing', wingAt: [0.1, 0.03, 0.05] },
  bat: { body: 'fa_bat', wing: 'fa_bat_wing', wingAt: [0.03, 0, 0] }, butterfly: { body: 'fa_bfly_body', wing: 'fa_bfly_orange', wingAt: [0, 0, 0] }, firefly: { body: 'fa_firefly' }, snake: { body: 'fa_snake_seg' },
};

class Fauna {
  constructor(g) { this.g = g; this.W = g.W; this.list = []; this.spawnT = 0; this.seenT = 0; this.callT = 0; this.knockT = 0;
    this.seen = new Set(); try { for (const s of JSON.parse(localStorage.getItem('ps-wildlife') || '[]')) this.seen.add(s); } catch (e) { } faunaMeshes(this.W); }
  night() { const h = this.g.dayTime * 24; return h < 5.8 || h > 19.6; }
  // ---------------------------------------------------------------- where each kind lives
  habitat(x, z, small) { const W = this.W, sea = W.seaY, h = terrainH(x, z), wl = W.waterLevelAt(x, z), night = this.night(), L = [];
    const park = x > -60 && x < 125 && z > -5 && z < 185; if (Math.abs(x) < 560 && Math.abs(z) < 560 && !park) return L;
    const reg = park ? 'park' : (typeof regionAt === 'function' ? regionAt(x, z) : 'wilds'); if (reg === 'sea') return L;
    const add = (k, w) => { if (w > 0 && !!FAUNA[k].near === !!small) L.push([k, w]); }, warm = /^(bay|cay|atoll|atoll2|resort|turtle|lighthouse|grove)$/.test(reg);
    if (h < wl - 0.15) { const d = wl - h; if (d < 0.8 && warm) add('flamingo', 4); if (d > 0.35 && d < 6 && (wl > sea + 0.2 || reg === 'park' || reg === 'wilds')) add('duck', 4); if (d < 1.2 && /wilds|bay|jungle/.test(reg)) add('capybara', 1.5); return L; }
    const e = 2, s = Math.hypot(terrainH(x + e, z) - terrainH(x - e, z), terrainH(x, z + e) - terrainH(x, z - e)) / (2 * e), forest = sstep(-0.25, 0.35, fbm(x / 260 + 5, z / 260 - 2, 3)), beach = h - sea < 2.2 && wl <= sea + 0.01;
    const fresh = wl > sea + 0.1 || W.waterLevelAt(x + 6, z) > sea + 0.1 || W.waterLevelAt(x - 6, z) > sea + 0.1 || W.waterLevelAt(x, z + 6) > sea + 0.1 || W.waterLevelAt(x, z - 6) > sea + 0.1;
    if (beach && reg !== 'park') { add('crab', 5); if (reg === 'turtle') add('tortoise', 5); if (warm) add('flamingo', 0.6); return L; }
    if (night) { add('firefly', /wilds|bay|jungle|park|grove|heights/.test(reg) && s < 0.5 ? (forest < 0.5 || fresh ? 5 : 2) : 0); add('bat', /wilds|jungle|volcano|bay|ruins/.test(reg) ? 2 : 0); }
    else add('butterfly', /wilds|bay|jungle|park|grove|heights|resort|ruins|turtle/.test(reg) && s < 0.4 && forest < 0.6 ? 3 : 0);
    if (fresh || (h < 3 && /wilds|jungle|bay|park/.test(reg))) add('frog', night ? 4 : 2);
    switch (reg) {
      case 'wilds': add('deer', s < 0.6 && h < 90 ? 5 : 0); add('boar', forest > 0.3 && h < 80 ? 3 : 0); add('rabbit', forest < 0.5 && s < 0.4 ? 4 : 0); add('capybara', h < 6 || fresh ? 3 : 0); add('goat', s > 0.55 || h > 70 ? 5 : 0); add('eagle', h > 35 ? 1.2 : 0.3); break;
      case 'bay': add('capybara', h < 8 ? 3 : 1); add('deer', s < 0.5 ? 2 : 0); add('rabbit', 3); add('parrot', 2); add('boar', forest > 0.4 ? 1 : 0); break;
      case 'jungle': add('gorilla', 3); add('elephant', forest < 0.6 && s < 0.35 ? 2.5 : 0); add('parrot', 5); add('jaguar', 0.6); add('snake', 1.2); add('capybara', h < 6 || fresh ? 2 : 0); add('boar', 1.5); add('eagle', h > 40 ? 0.8 : 0); break;
      case 'volcano': add('goat', s > 0.3 ? 5 : 1); add('eagle', 1.6); add('boar', h < 40 ? 2 : 0); break;
      case 'grove': add('rabbit', 4); add('parrot', 2.5); break;
      case 'heights': add('rabbit', 3); add('deer', s < 0.5 ? 2 : 0); add('parrot', 1); break;
      case 'park': add('rabbit', 3); break;
      case 'ruins': add('parrot', 4); add('snake', 1); add('capybara', 1); break;
      case 'turtle': add('tortoise', 4); add('parrot', 1.5); break;
      case 'resort': case 'cay': case 'atoll': case 'atoll2': add('parrot', 1.5); break;
      case 'skull': case 'farpoint': case 'gull': add('goat', s > 0.3 ? 3 : 1); add('eagle', reg === 'farpoint' ? 1 : 0); break;
      case 'lighthouse': add('rabbit', 1.5); add('goat', 1); break;
    }
    return L; }
  // ---------------------------------------------------------------- spawning and despawning
  spawnAround(P) { const counts = {}; for (const a of this.list) counts[a.kind] = (counts[a.kind] || 0) + 1; if (this.list.length > 95) return;
    for (const small of [false, true]) { const ang = Math.random() * TAU, d = small ? 22 + Math.random() * 45 : 60 + Math.random() * 110, x = P[0] + Math.sin(ang) * d, z = P[2] + Math.cos(ang) * d;
      const L = this.habitat(x, z, small).filter(([k]) => (counts[k] || 0) < FAUNA[k].cap); if (!L.length) continue; let r = Math.random() * L.reduce((s, q) => s + q[1], 0), kind = L[0][0]; for (const [k, w] of L) { r -= w; if (r <= 0) { kind = k; break; } }
      const F = FAUNA[kind], n = F.group[0] + Math.floor(Math.random() * (F.group[1] - F.group[0] + 1)), spread = kind === 'elephant' ? 12 : kind === 'firefly' ? 5 : 5;
      for (let i = 0; i < n; i++) { const ax = x + (Math.random() - 0.5) * spread * 2, az = z + (Math.random() - 0.5) * spread * 2; if ((counts[kind] || 0) >= F.cap) break; if (!this.okAt(kind, ax, az)) continue; this.make(kind, ax, az, i, n); counts[kind] = (counts[kind] || 0) + 1; } } }
  okAt(kind, x, z) { const F = FAUNA[kind], W = this.W, h = terrainH(x, z), wl = W.waterLevelAt(x, z); if (F.fly) return true; if (F.swim) return h < wl - 0.3; if (F.wade) return h < wl + 0.6 && h > wl - 0.9; if (kind === 'capybara') return h > wl - 1.2; return h > wl - 0.05; }
  make(kind, x, z, i, n) { const F = FAUNA[kind], W = this.W, P = FAUNA_PARTS[kind]; const a = { kind, F, P, pos: [x, 0, z], yaw: Math.random() * TAU, home: [x, z], t: Math.random() * 10, ph: Math.random() * TAU, spd: 0, state: 'idle', stT: 2 + Math.random() * 4, S: 1, target: null, cool: 0, gy: terrainH(x, z) };
    if (kind === 'deer') a.head = i === 0 && Math.random() < 0.6 ? 'fa_stag_head' : 'fa_deer_head';
    if (kind === 'gorilla') { a.silver = i === 0; a.S = a.silver ? 1.15 : 0.82 + Math.random() * 0.12; a.body = a.silver ? 'fa_silverback' : 'fa_gorilla'; }
    if (kind === 'elephant') a.S = i < Math.max(2, n - 2) ? 0.95 + Math.random() * 0.15 : 0.5 + Math.random() * 0.12;
    if (kind === 'parrot') { const v = ['red', 'blue', 'toucan'][Math.floor(Math.random() * 3)]; a.body = v === 'red' ? 'fa_parrot_red' : v === 'blue' ? 'fa_parrot_blue' : 'fa_toucan'; a.wing = v === 'toucan' ? 'fa_toucan_wing' : 'fa_parrot_wing'; }
    if (kind === 'butterfly') a.wing = 'fa_bfly_' + ['orange', 'blue', 'yellow'][Math.floor(Math.random() * 3)];
    if (kind === 'goat' || kind === 'boar' || kind === 'capybara' || kind === 'deer') a.S = 0.85 + Math.random() * 0.25;
    if (F.fly) { const al = F.alt; a.alt = al[0] + Math.random() * (al[1] - al[0]); a.orb = (kind === 'eagle' ? 40 : kind === 'parrot' ? 10 : 2.5) * (0.6 + Math.random() * 0.8); a.dir = Math.random() < 0.5 ? 1 : -1; a.pos[1] = a.gy + a.alt; }
    else if (F.swim) a.pos[1] = W.waterLevelAt(x, z) - 0.04; else a.pos[1] = a.gy;
    if (kind === 'flamingo') a.oneLeg = Math.random() < 0.5;
    this.list.push(a); return a; }
  // ---------------------------------------------------------------- behaviour
  update(dt) { const g = this.g, p = g.player, W = this.W; if (g.interiors && g.interiors.inside) return; const P = p.vehicle ? p.vehicle.pos : p.pos;
    this.spawnT -= dt; if (this.spawnT <= 0) { this.spawnT = 0.3; try { this.spawnAround(P); } catch (e) { } }
    this.knockT -= dt; this.callT -= dt; const pv = p.vehicle, pSpeed = pv ? Math.abs(pv.speed) : Math.hypot(p.vel[0], p.vel[2]);
    for (let i = this.list.length - 1; i >= 0; i--) { const a = this.list[i], dx = a.pos[0] - P[0], dz = a.pos[2] - P[2], d = Math.hypot(dx, dz);
      if (d > (a.F.near ? 110 : 240) || (a.F.night && !this.night() && d > 30) || (a.F.day && this.night() && d > 30)) { this.list.splice(i, 1); continue; }
      a.t += dt; a.d = d; if (d > 150 && (a.t * 10 | 0) % 4) continue;          // far away: a quarter of the frames is plenty
      try { if (a.F.fly) this.flyer(a, dt, P, d); else this.walker(a, dt, P, d, pv, pSpeed); } catch (e) { this.list.splice(i, 1); } }
    // spotting new kinds (within 30 m, on screen)
    this.seenT -= dt; if (this.seenT <= 0) { this.seenT = 0.5; const pl = g.planes; for (const a of this.list) { if (this.seen.has(a.kind) || a.d > 30) continue; if (pl && !sphereVisible(pl, a.pos[0], a.pos[1] + 0.5, a.pos[2], 1)) continue; this.spot(a); break; } } }
  spot(a) { const g = this.g; this.seen.add(a.kind); try { localStorage.setItem('ps-wildlife', JSON.stringify([...this.seen])); } catch (e) { } const n = this.seen.size, N = Object.keys(FAUNA).length;
    g.ui.toast(`${a.F.icon} New animal spotted: ${a.F.name} (${n} of ${N}) +$60`, 3.2); g.systems.earn(60, 'wildlife'); g.audio.play('levelup', 0.4);
    if (n === N) { g.ui.toast('🏆 Wildlife expert: you\'ve seen every animal! +$2000', 5); g.systems.earn(2000, 'wildlife'); } }
  call(a, kind) { if (this.callT > 0 || a.d > 45) return; this.callT = 1.2; const au = this.g.audio, v = Math.max(0.15, 1 - a.d / 45);
    try { ({ boar: () => au.tone(120, 0.28, 'square', 0.05 * v, 80), gorilla: () => { for (let i = 0; i < 5; i++) setTimeout(() => au.tone(85, 0.09, 'sine', 0.35 * v, 60), i * 110); }, elephant: () => au.tone(480, 0.9, 'sawtooth', 0.06 * v, 780, 0.05),
      goat: () => au.tone(520, 0.35, 'sawtooth', 0.04 * v, 380), duck: () => au.tone(420, 0.12, 'square', 0.04 * v, 300), frog: () => au.tone(170, 0.16, 'square', 0.04 * v, 120), parrot: () => au.tone(1500, 0.15, 'sawtooth', 0.025 * v, 900),
      eagle: () => au.tone(1900, 0.6, 'sine', 0.03 * v, 1300), jaguar: () => au.tone(95, 0.6, 'sawtooth', 0.06 * v, 60), snake: () => au.tone(4000, 0.4, 'sine', 0.01 * v, 3000), deer: () => au.tone(700, 0.18, 'sine', 0.03 * v, 500) }[kind || a.kind] || (() => { }))(); } catch (e) { } }
  ground(a, x, z) { const F = a.F, W = this.W; if (F.swim) return W.waterLevelAt(x, z) - 0.04; return terrainH(x, z); }
  walker(a, dt, P, d, pv, pSpeed) { const g = this.g, p = g.player, F = a.F, W = this.W; a.cool -= dt; a.stT -= dt;
    const threat = pv ? (pSpeed > 4 ? (F.shy || 6) * 1.6 + 6 : 0) : (F.shy || 0) * (pSpeed > 4.5 ? 1.25 : 0.8);
    // aggressive kinds: charge when you're close (not when you're in a vehicle)
    if (F.aggro && !pv && a.cool <= 0 && a.state !== 'charge' && d < F.aggro && !(a.kind === 'gorilla' && !a.silver)) { if (a.kind === 'gorilla' && a.state !== 'beat') { a.state = 'beat'; a.stT = 1.6; this.call(a); } else if (a.kind !== 'gorilla' || a.stT <= 0) { a.state = 'charge'; a.stT = 4; this.call(a); } }
    if (a.kind === 'gorilla' && a.silver && a.state === 'idle' && d < 16 && !pv && a.cool <= 0) { a.state = 'beat'; a.stT = 2.2; this.call(a); }
    if (a.kind === 'jaguar' && a.state === 'idle' && d < 35 && !pv && a.cool <= 0) { a.state = 'stalk'; a.stT = 12; }
    if (a.kind === 'elephant' && a.state !== 'charge' && d < 5 && (pSpeed > 5 || pv) && a.cool <= 0) { a.state = 'charge'; a.stT = 3; this.call(a); }
    if (threat > 0 && d < threat && a.state !== 'charge' && a.state !== 'flee') { a.state = 'flee'; a.stT = 3 + Math.random() * 2; if (a.kind === 'flamingo') { a.state = 'takeoff'; a.stT = 6; } if (a.kind === 'duck' || a.kind === 'deer' || a.kind === 'frog') this.call(a); }
    let want = 0, ty = null;
    switch (a.state) {
      case 'idle': if (a.stT <= 0) { a.state = 'walk'; a.stT = 4 + Math.random() * 6; const r = F.R * Math.random(); for (let k = 0; k < 4; k++) { const an = Math.random() * TAU, tx = a.home[0] + Math.sin(an) * r, tz = a.home[1] + Math.cos(an) * r; if (this.okAt(a.kind, tx, tz)) { a.target = [tx, tz]; break; } } } break;
      case 'walk': if (!a.target || a.stT <= 0 || Math.hypot(a.target[0] - a.pos[0], a.target[1] - a.pos[2]) < 0.8) { a.state = 'idle'; a.stT = 2 + Math.random() * 6; a.target = null; if (Math.random() < 0.15) this.call(a); break; } want = F.walk; ty = Math.atan2(a.target[0] - a.pos[0], a.target[1] - a.pos[2]); break;
      case 'flee': want = F.run; ty = Math.atan2(a.pos[0] - P[0], a.pos[2] - P[2]) + Math.sin(a.t * 1.3 + a.ph) * 0.4; if (a.stT <= 0 && d > threat) { a.state = 'idle'; a.stT = 1 + Math.random() * 3; a.home = [a.pos[0], a.pos[2]]; } break;
      case 'stalk': want = 1.2; ty = Math.atan2(P[0] - a.pos[0], P[2] - a.pos[2]); if (d < 11) { a.state = 'charge'; a.stT = 3; this.call(a); } if (a.stT <= 0 || d > 45 || pv) { a.state = 'idle'; a.stT = 3; } break;
      case 'beat': want = 0; ty = Math.atan2(P[0] - a.pos[0], P[2] - a.pos[2]); if (a.stT <= 0) { if (d < (a.F.aggro || 7)) { a.state = 'charge'; a.stT = 3; } else { a.state = 'idle'; a.stT = 3; a.cool = 4; } } break;
      case 'charge': want = F.run; ty = Math.atan2(P[0] - a.pos[0], P[2] - a.pos[2]); if (d < (a.kind === 'elephant' ? 2.6 : a.kind === 'snake' ? 0.9 : 1.3) * a.S) { this.knock(a, P); a.state = 'flee'; a.stT = 2.5; a.cool = 9; } else if (a.stT <= 0 || pv) { a.state = 'idle'; a.stT = 2; a.cool = 5; } break;
      case 'takeoff': { a.flyT = (a.flyT || 0) + dt; a.pos[1] += dt * Math.min(5, a.flyT * 3); const fy = Math.atan2(a.pos[0] - P[0], a.pos[2] - P[2]); a.yaw = angleLerp(a.yaw, fy, 1 - Math.exp(-2 * dt)); a.pos[0] += Math.sin(a.yaw) * 7 * dt; a.pos[2] += Math.cos(a.yaw) * 7 * dt; if (a.stT <= 0) a.dead = true; a.spd = 0; return; }
    }
    if (a.kind === 'tortoise') want = Math.min(want, 0.25);
    if (ty != null) a.yaw = angleLerp(a.yaw, ty, 1 - Math.exp(-(a.state === 'charge' ? 6 : 3) * dt));
    a.spd += (want - a.spd) * (1 - Math.exp(-4 * dt)); if (a.spd > 0.02) { const fx = F.crab && a.state !== 'charge' ? Math.cos(a.yaw) : Math.sin(a.yaw), fz = F.crab && a.state !== 'charge' ? -Math.sin(a.yaw) : Math.cos(a.yaw), nx = a.pos[0] + fx * a.spd * dt, nz = a.pos[2] + fz * a.spd * dt;
      if (this.okAt(a.kind, nx, nz)) { a.pos[0] = nx; a.pos[2] = nz; } else { a.yaw += Math.PI * 0.6; if (a.state === 'walk') { a.state = 'idle'; a.stT = 1; } } }
    a.gy = this.ground(a, a.pos[0], a.pos[2]); a.ph += a.spd * dt * TAU / ((a.P.stride || 0.5) * a.S); a.pos[1] = a.gy;
    // big animals are solid: push the monkey out of them
    if (F.big && !pv && d < 2.2 * a.S && Math.abs(p.pos[1] - a.gy) < 2.5 * a.S) { const r = (a.kind === 'elephant' ? 1.5 : a.kind === 'gorilla' ? 0.7 : 0.5) * a.S; if (d < r && d > 1e-3) { p.pos[0] = a.pos[0] - (a.pos[0] - P[0]) / d * r; p.pos[2] = a.pos[2] - (a.pos[2] - P[2]) / d * r; } }
    if (a.dead) { const i = this.list.indexOf(a); if (i >= 0) this.list.splice(i, 1); } }
  knock(a, P) { const g = this.g, p = g.player; if (this.knockT > 0 || p.vehicle) return; this.knockT = 2; const dx = P[0] - a.pos[0], dz = P[2] - a.pos[2], L = Math.hypot(dx, dz) || 1, f = a.kind === 'elephant' ? 13 : a.kind === 'snake' ? 3 : 8;
    p.vel = [dx / L * f, a.kind === 'snake' ? 3 : 6.5, dz / L * f]; p.onGround = false; p.state = 'air'; p.stunT = a.kind === 'snake' ? 0.6 : 1.1; p.hitCd = 1.2; g.audio.play('hit', 0.6); if (g.cam) g.cam.shake = Math.max(g.cam.shake || 0, 0.4);
    g.ui.toast({ boar: '🐗 A wild boar flattened you!', gorilla: '🦍 The silverback sent you flying. His family, his rules.', elephant: '🐘 BOOF. Elephants do not like being crowded.', jaguar: '🐆 The jaguar pounced!', goat: '🐐 Headbutted by a goat.', snake: '🐍 Sssnake bite! Ow.' }[a.kind] || 'Ow!', 2.4); }
  flyer(a, dt, P, d) { const F = a.F, g = this.g; a.cool -= dt; if (!a.gyT || a.t > a.gyT) { a.gyT = a.t + 0.5; a.gy = Math.max(terrainH(a.pos[0], a.pos[2]), this.W.waterLevelAt(a.pos[0], a.pos[2])); }
    // scatter from you; otherwise orbit or flutter round home
    if (d < (a.kind === 'eagle' ? 0 : a.kind === 'firefly' ? 1.5 : 5) && a.cool <= 0 && a.pos[1] - P[1] < 6) { a.cool = 6; const an = Math.atan2(a.pos[0] - P[0], a.pos[2] - P[2]); a.home = [a.pos[0] + Math.sin(an) * 30, a.pos[2] + Math.cos(an) * 30]; if (a.kind === 'parrot') this.call(a); }
    const k = a.kind, sp = k === 'eagle' ? 0.12 : k === 'parrot' ? 0.6 : k === 'bat' ? 1.3 : 0.9, wob = k === 'butterfly' || k === 'firefly' || k === 'bat';
    a.ang = (a.ang || Math.random() * TAU) + a.dir * dt * sp * (wob ? 1 + Math.sin(a.t * 2.1 + a.ph) * 0.8 : 1);
    const r = a.orb * (wob ? 0.6 + 0.4 * Math.sin(a.t * 0.7 + a.ph) : 1), tx = a.home[0] + Math.cos(a.ang) * r, tz = a.home[1] + Math.sin(a.ang) * r, ty = a.gy + a.alt + (wob ? Math.sin(a.t * 3 + a.ph) * 0.4 : Math.sin(a.t * 0.4) * 2);
    const ox = a.pos[0], oz = a.pos[2], kk = 1 - Math.exp(-(wob ? 2.2 : 1.6) * dt); a.pos[0] += (tx - a.pos[0]) * kk; a.pos[2] += (tz - a.pos[2]) * kk; a.pos[1] += (ty - a.pos[1]) * kk;
    const vx = a.pos[0] - ox, vz = a.pos[2] - oz; if (Math.hypot(vx, vz) > 1e-4) a.yaw = angleLerp(a.yaw, Math.atan2(vx, vz), 1 - Math.exp(-6 * dt)); a.bank = clamp(-a.dir * (k === 'eagle' ? 0.35 : 0.25), -0.6, 0.6);
    if (k === 'parrot' && Math.random() < dt * 0.05) this.call(a); if (k === 'eagle' && Math.random() < dt * 0.03) this.call(a); }
  // ---------------------------------------------------------------- drawing
  draw(R) { const g = this.g, eye = g.cam.eye, pl = g.planes, t = g.time; if (g.interiors && g.interiors.inside) return; const M = this.W.meshes;
    const T = (m, x, y, z) => M4.mul(m, M4.translate(x, y, z)), Rx = (m, a) => M4.mul(m, M4.rotXYZ(a, 0, 0)), push = (id, m, vis) => { const mesh = M[id]; if (mesh) R.push(mesh, m, null, null, vis); };
    for (const a of this.list) { const F = a.F, P = a.P, dd = Math.hypot(a.pos[0] - eye[0], a.pos[2] - eye[2]); if (dd > (F.near ? 70 : F.big ? 230 : 120)) continue; if (pl && !sphereVisible(pl, a.pos[0], a.pos[1] + 0.6 * a.S, a.pos[2], 2.5 * a.S + 1)) continue;
      const vis = F.big ? 3 : 1, S = a.S, moving = a.spd > 0.15, sw = moving ? Math.sin(a.ph) * clamp(a.spd / Math.max(1, F.walk) * 0.35, 0.25, 0.85) : 0;
      if (F.fly) { this.drawFlyer(a, push, T, t); continue; }
      if (a.kind === 'snake') { const n = 12; let px = 0, pz = 0; for (let i = 0; i < n; i++) { const z = -i * 0.16, x = Math.sin(a.t * 3 - i * 0.7) * 0.18 * Math.min(1, i / 3); const m = M4.mul(M4.trs(a.pos, a.yaw, S), M4.translate(x, 0, z)); push(i === 0 ? 'fa_snake_head' : 'fa_snake_seg', i === 0 ? m : M4.mul(m, M4.rotXYZ(0, Math.atan2(x - px, 0.16), 0)), 1); px = x; pz = z; } continue; }
      // the body (with a hop for rabbits and frogs, a bob for the walkers, rearing for a chest-beating silverback)
      let by = 0, pitch = 0; if (F.hop && moving) by = Math.abs(Math.sin(a.ph * 0.5)) * F.hop; else if (moving) by = Math.abs(Math.sin(a.ph)) * 0.025 * S; if (a.kind === 'capybara' && a.state === 'idle' && Math.sin(a.ph + a.t * 0.05) > 0.5) by = -0.08;
      if (a.state === 'beat') { pitch = -0.7; by = 0.15; } if (a.state === 'stalk') by = -0.12 * S; if (a.state === 'takeoff') pitch = -0.25;
      const B = M4.trs([a.pos[0], a.pos[1] + by, a.pos[2]], a.yaw, S); if (pitch) M4.mul(B, M4.rotXYZ(pitch, 0, 0), B); if (a.kind === 'crab' && moving) M4.mul(B, M4.rotXYZ(0, 0, Math.sin(a.t * 12) * 0.08), B);
      push(a.body || P.body, B, vis);
      if (P.head) { const graze = a.state === 'idle' && /deer|goat|capybara|boar|elephant|tortoise/.test(a.kind) && Math.sin(a.t * 0.6 + a.ph) > 0.1, look = a.d < 12 && !graze ? clamp(wrapAngle(Math.atan2(g.player.pos[0] - a.pos[0], g.player.pos[2] - a.pos[2]) - a.yaw), -0.9, 0.9) : Math.sin(a.t * 0.3 + a.ph) * 0.3;
        const Hm = M4.mul(T(B, ...P.headAt), M4.rotXYZ(graze ? (a.kind === 'elephant' ? 0.25 : 0.9) : Math.sin(a.t * 1.7) * 0.05, look, 0)); push(a.head || P.head, Hm, vis);
        if (P.trunk) push(P.trunk, Rx(T(Hm, ...P.trunkAt), Math.sin(a.t * 0.9 + a.ph) * 0.25 + (a.state === 'charge' ? -0.9 : 0)), vis); }
      if (P.tail) push(P.tail, M4.mul(T(B, ...P.tailAt), M4.rotXYZ(0, Math.sin(a.t * 2 + a.ph) * 0.5, 0)), vis);
      if (P.hips) for (const hp of P.hips) { let ang = hp[3] ? -sw : sw; const arm = hp[4] === 'arm';
        if (a.state === 'beat' && arm) ang = -1.9 + Math.sin(t * 16 + hp[3] * Math.PI) * 0.45; if (a.kind === 'flamingo' && a.oneLeg && !moving && hp[3]) ang = 2.3; if (a.state === 'takeoff') ang = 1.2;
        push(arm ? P.arm : P.leg, Rx(T(B, hp[0], hp[1], hp[2]), ang), vis); }
      if (P.wing && (a.kind === 'duck' || a.kind === 'flamingo')) { const flap = a.state === 'takeoff' ? Math.sin(t * 14) * 0.8 : -0.05, folded = a.state !== 'takeoff'; for (const s of [-1, 1]) { const m = T(B, P.wingAt[0] * s, P.wingAt[1], P.wingAt[2]); M4.mul(m, M4.rotXYZ(0, folded ? s * -0.1 : 0, folded ? 0 : s * flap), m); if (s < 0) M4.mul(m, M4.trs([0, 0, 0], 0, [-1, 1, 1]), m); if (folded) M4.mul(m, M4.trs([0, 0, 0], 0, [0.35, 1, 0.9]), m); push(P.wing, m, vis); } } } }
  drawFlyer(a, push, T, t) { const k = a.kind, P = a.P, S = a.S; const B = M4.trs(a.pos, a.yaw, S); M4.mul(B, M4.rotXYZ(k === 'eagle' ? 0 : -0.1, 0, a.bank || 0), B);
    if (k === 'firefly') { if (Math.sin(t * 2.3 + a.ph * 3) > -0.2) push('fa_firefly', B, 1); return; }
    push(a.body || P.body, B, k === 'eagle' ? 3 : 1);
    const rate = k === 'butterfly' ? 16 : k === 'bat' ? 14 : k === 'parrot' ? 9 : 3, amp = k === 'butterfly' ? 1.1 : k === 'eagle' ? (Math.sin(t * 0.3 + a.ph) > 0.85 ? 0.45 : 0.06) : 0.85, f = Math.sin(t * rate + a.ph) * amp + (k === 'eagle' ? 0.12 : 0);
    for (const s of [-1, 1]) { const m = T(B, P.wingAt[0] * s, P.wingAt[1], P.wingAt[2]); M4.mul(m, M4.rotXYZ(0, 0, s * f), m); if (s < 0) M4.mul(m, M4.trs([0, 0, 0], 0, [-1, 1, 1]), m); push(a.wing || P.wing, m, k === 'eagle' ? 3 : 1); } }
  // the animal nearest the middle of the picture (for Bananagram)
  inView(maxD) { const g = this.g, eye = g.cam.eye, fw = g.cam.forward ? g.cam.forward() : null; let best = null, bs = -1; for (const a of this.list) { const dx = a.pos[0] - eye[0], dy = a.pos[1] - eye[1], dz = a.pos[2] - eye[2], L = Math.hypot(dx, dy, dz); if (L > maxD || L < 0.5) continue;
      const c = fw ? (dx * fw[0] + dy * fw[1] + dz * fw[2]) / L : 1; if (c > 0.82 && c > bs) { bs = c; best = a; } } return best; }
}

// ---------------------------------------------------------------- hooks
(() => { const hook = () => { if (typeof Wild === 'undefined' || typeof Phone === 'undefined') return setTimeout(hook, 100); if (Wild.prototype._fauna) return; Wild.prototype._fauna = true;
    const fa = g => g.fauna || (g.fauna = new Fauna(g));
    const WU = Wild.prototype.update; Wild.prototype.update = function (dt, input) { const r = WU.call(this, dt, input); try { fa(this.g).update(dt); } catch (e) { console.warn('fauna', e); } return r; };
    const WD = Wild.prototype.draw; Wild.prototype.draw = function (R) { const r = WD.call(this, R); try { if (this.g.fauna) this.g.fauna.draw(R); } catch (e) { console.warn('fauna draw', e); } return r; };
    // the phone: a Wildlife app listing what you've seen and where to look for the rest
    const i = PHONE_APPS.findIndex(a => a[0] === 'gallery'); if (i >= 0 && !PHONE_APPS.some(a => a[0] === 'wildlife')) PHONE_APPS.splice(i + 1, 0, ['wildlife', '🐾', 'Wildlife', '#3d8b37']);
    const PR = Phone.prototype.rows; Phone.prototype.rows = function () { if (this.app !== 'wildlife') return PR.call(this); const F = fa(this.g), R = [], N = Object.keys(FAUNA).length; R.push({ i: '🐾', t: `${F.seen.size} of ${N} animals seen`, s: '$60 for each new one · see them all for a $2000 bonus' });
      for (const [k, s] of Object.entries(FAUNA)) { const ok = F.seen.has(k); R.push({ i: ok ? s.icon : '❔', t: ok ? s.name : '???', s: (ok ? '' : 'Look in ') + s.hint, dim: !ok }); } return R; };
    const TT = Phone.prototype.title; Phone.prototype.title = function () { if (this.app === 'wildlife') return 'Wildlife'; return TT.call(this); };
    // Bananagram: an animal in the picture
    if (typeof Social !== 'undefined') { const CX = Social.prototype.context; Social.prototype.context = function () { const c = CX.call(this); try { const a = this.g.fauna && this.g.fauna.inView(30); if (a) { c.animal = a.F.name; c.animalIcon = a.F.icon; } } catch (e) { } return c; };
      const HY = Social.prototype.hype; Social.prototype.hype = function (c) { return HY.call(this, c) * (c && c.animal ? 1.6 : 1); };
      const CP = Social.prototype.caption; Social.prototype.caption = function (c) { if (c && c.animal && Math.random() < 0.8) { const a = c.animal.toLowerCase(); return [`Met a wild ${a} ${c.animalIcon}`, `${c.animal} spotted in ${c.area}! ${c.animalIcon}`, `Me and my new friend the ${a} ${c.animalIcon}`, `Nature is healing ${c.animalIcon}`][Math.floor(Math.random() * 4)]; } return CP.call(this, c); }; }
  }; hook(); })();
