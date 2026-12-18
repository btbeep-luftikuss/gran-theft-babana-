// ============================================================================ cab.js - Banana Cabs: pick where you're going, ride there
// Call Banana Cabs (phone: Contacts, or the Cabs app) and pick a destination from the list (or your map waypoint). A cab
// drives over to you; walk up to it and you get in the back. The driver takes the streets there, stopping at red lights,
// while you watch the city go by. Skip (button, or Enter) gets you there at once; V gets you out early.
// Places past the city's streets (the wilds, the islands): the cab drives you to the edge of town, then the ferry and
// the highway take you the rest of the way.
'use strict';
class CabRide {
  constructor(g) { this.g = g; this.r = null;
    const b = document.createElement('div'); b.id = 'cabbar'; b.innerHTML = '<div class="cb-t"></div><div class="cb-s"></div><div class="cb-b"><span class="btn cb-skip">⏭ SKIP <small>Enter</small></span><span class="btn cb-x">✖ CANCEL</span></div>';
    document.body.appendChild(b); this.el = b; b.querySelector('.cb-skip').addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); this.skip(); });
    b.querySelector('.cb-x').addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); this.cancel(); }); }
  // ---------------------------------------------------------------- where you can go
  dests() { const g = this.g, W = g.W, p = g.player, out = [], seen = new Set();
    const add = (name, icon, x, z, s) => { if (!name || seen.has(name)) return; seen.add(name); out.push({ name, icon, x, z, s: s || '' }); };
    if (g.waypoint) add('Your map waypoint', '📍', g.waypoint[0], g.waypoint[1], 'set with M');
    const pts = W.points || [], first = (type, icon, s, n) => pts.filter(q => q.type === type).slice(0, n || 1).forEach(q => add(q.name || s, icon, q.x, q.z, s));
    first('base', '⌂', 'your hideout', 3); first('bank', '🏦', 'bank', 3); first('park', '🌳', 'park', 3); first('mansion', '🏰', 'Mansion Row', 1); first('drop', '⛲', 'city', 2);
    first('warehouse', '📦', 'the docks', 1); const hq = pts.find(q => q.type === 'achq'); if (hq) add('Animal Control HQ', '🚨', hq.x, hq.z, 'the pound');
    first('laundromat', '🧺', 'laundromat'); const sh = pts.filter(q => q.type === 'shop' && q.name); for (const n of ['TACOS', 'PIZZA', 'ARCADE', 'CAFE', 'GYM', 'BOOKS', 'TECH HUT', 'DONUTS']) { const q = sh.find(s => s.name === n); if (q) add(n[0] + n.slice(1).toLowerCase(), '🛍', q.x, q.z, 'shop'); }
    for (const r of W.rentals || []) if (r.id === 'city') add('Sunburn Beach', '🏖', r.x, r.z, 'beach + boat rental');
    const far = []; const found = (g.wild && g.wild.state && g.wild.state.seen) || {}; for (const q of W.wildPOI || []) if (q.name && (q.known || found[q.id])) far.push({ name: q.name, icon: q.icon || '★', x: q.x, z: q.z, s: (typeof REGION_NAMES !== 'undefined' && REGION_NAMES[q.region]) || q.region || 'out of town' });
    far.sort((a, b) => Math.hypot(a.x - p.pos[0], a.z - p.pos[2]) - Math.hypot(b.x - p.pos[0], b.z - p.pos[2])); for (const q of far) add(q.name, q.icon, q.x, q.z, q.s);
    return out; }
  fare(D) { const p = this.g.player; return Math.round(20 + Math.hypot(D.x - p.pos[0], D.z - p.pos[2]) * 0.04); }
  // ---------------------------------------------------------------- road routes (Dijkstra over the street junctions)
  route(from, to, ban) {          /* ban: a junction not to go straight back to (no U-turns) */ const V = this.g.vehicles, J = V.J, A = V.adj; if (from < 0 || to < 0) return null; if (from === to) return [];
    const dist = new Float64Array(J.length).fill(Infinity), prev = new Int32Array(J.length).fill(-1), done = new Uint8Array(J.length); dist[from] = 0;
    for (;;) { let u = -1, bd = Infinity; for (let i = 0; i < J.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; } if (u < 0 || u === to) break; done[u] = 1;
      for (const w of A[u]) { if (u === from && w === ban) continue; const nd = bd + Math.hypot(J[w][0] - J[u][0], J[w][1] - J[u][1]); if (nd < dist[w]) { dist[w] = nd; prev[w] = u; } } }
    if (!isFinite(dist[to])) return null; const path = []; for (let u = to; u !== from; u = prev[u]) path.unshift(u); return path; }
  nodeNear(x, z) { const V = this.g.vehicles; let b = -1, bd = 1e9; V.J.forEach((j, i) => { if (!V.adj[i].length) return; const d = Math.hypot(j[0] - x, j[1] - z); if (d < bd) { bd = d; b = i; } }); return b; }
  // ---------------------------------------------------------------- a ride
  request(D) { const g = this.g, p = g.player, S = g.systems, ph = g.phone;
    if (this.r) { g.ui.toast('You already have a cab on the way.', 2); return; }
    if ((S.captureLevel || 0) > 0) { g.ui.toast('🚕 "Not with Animal Control on your tail, pal. Lose them first."', 3); return; }
    if (g.interiors && g.interiors.inside) { g.ui.toast('🚕 "We pick up outside, buddy."', 2.5); return; }
    if (p.vehicle) { g.ui.toast('🚕 Get out of your ride first (V), then call again.', 3); return; }
    const d = Math.hypot(D.x - p.pos[0], D.z - p.pos[2]); if (d < 60) { g.ui.toast('🚕 "That\'s walking distance, pal."', 2.5); return; }
    const fare = this.fare(D); if (!(ph ? ph.pay(fare, 'Banana Cabs fare') : (S.cash >= fare && (S.cash -= fare, true)))) { g.ui.toast(`🚕 The fare's $${fare}. You're short.`, 2.5); return; }
    this.r = { D, fare, stage: 'coming', t: 0 }; if (!this.spawnCab()) { this.r = null; S.cash += fare; g.ui.toast('🚕 No cabs can reach you here. Try from a street.', 3); return; }
    g.ui.toast(`🚕 Banana Cabs: a cab is on its way. Going to ${D.name} · $${fare}`, 3.5); g.audio.play('uiopen'); }
  spawnCab() { const g = this.g, V = g.vehicles, p = g.player, J = V.J; const pick = this.nodeNear(p.pos[0], p.pos[2]); if (pick < 0 || Math.hypot(J[pick][0] - p.pos[0], J[pick][1] - p.pos[2]) > 160) return false;
    let best = -1, bd = 1e9; J.forEach((j, i) => { if (!V.adj[i].length || i === pick) return; const d = Math.hypot(j[0] - p.pos[0], j[1] - p.pos[2]); if (d > 55 && d < 150 && Math.abs(d - 90) < bd && this.route(i, pick)) { bd = Math.abs(d - 90); best = i; } });
    if (best < 0) best = V.adj[pick][0]; if (best == null || best < 0) return false;
    const j = J[best], v = new Vehicle(g, VEH.taxi.aid || 'car_taxi', 'taxi', [j[0], terrainH(j[0], j[1]), j[1]], 0, null); V.joinTraffic(v, j); if (!V.list.includes(v)) return false;
    // face whichever way gets it to you soonest
    const len = q => q.reduce((a, n, k) => a + Math.hypot(J[n][0] - J[k ? q[k - 1] : best][0], J[n][1] - J[k ? q[k - 1] : best][1]), 0); let bn = null, bl = 1e9;
    for (const n of V.adj[v.node]) { const q = n === pick ? [pick] : (() => { const r = this.route(n, pick, v.node); return r ? [n, ...r] : null; })(); if (q && len(q) < bl) { bl = len(q); bn = n; } }
    if (bn != null && bn !== v.next) { v.next = bn; const [tx, tz] = V.laneTarget(v, v.node, bn), jn = J[v.node]; v.pos[0] = jn[0]; v.pos[2] = jn[1]; v.yaw = Math.atan2(tx - v.pos[0], tz - v.pos[2]); v.pos[0] += Math.sin(v.yaw) * 6; v.pos[2] += Math.cos(v.yaw) * 6; v.pos[1] = terrainH(v.pos[0], v.pos[2]); v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); }
    v.cab = true; v.speedWant = 14; this.r.cab = v; this.r.pick = pick; this.go(v, pick); return true; }
  go(v, target) { let path = null; if (v.next != null && v.next !== v.node && v.next !== target) { const rest = this.route(v.next, target, v.node); if (rest) path = [v.next, ...rest]; } else if (v.next === target) path = [target];          // keep going the way it faces
    if (!path) path = this.route(v.node, target) || []; v.cabPath = path; v.cabStop = false; v.cabTarget = target; if (path.length) v.next = path[0]; else v.cabStop = true; }
  board() { const g = this.g, p = g.player, v = this.r.cab; p.vehicle = v; p.state = 'ground'; p.swing = null; p.aiming = false; p.held = null; p.vel = [0, 0, 0]; g.cam.snap = true; g.audio.play('uiopen');
    this.r.stage = 'ride'; this.r.t = 0; this.r.drop = this.nodeNear(this.r.D.x, this.r.D.z); v.speedWant = 17; v.cabStop = false;
    this.go(v, this.r.drop);
    g.ui.toast(`🚕 "${bgPickCab(['Where to? Oh right, you said. Buckle up.', 'Nice day for it. Hold on to your banana.', 'I know a shortcut. Kidding. I don\'t.', 'No eating in the cab. Especially bananas.'])}"`, 3); }
  // drop-off at the end of the road part
  arrive() { const g = this.g, R = this.r, v = R.cab, D = R.D; const off = Math.hypot(D.x - v.pos[0], D.z - v.pos[2]) > 70;
    if (off) { this.teleport(D, 'The cab takes the highway and the ferry the rest of the way...'); return; }
    this.leave(); g.ui.toast(`🚕 Here's ${D.name}. Thanks for riding Banana Cabs!`, 3); this.end(); }
  leave() { const g = this.g, p = g.player, v = this.r && this.r.cab; if (v && p.vehicle === v) { g.vehicles.exit(); v.parked = false; v.pushT = 0; } if (v) { v.cab = false; v.cabPath = null; v.cabStop = false; v.speedWant = 11; } }
  teleport(D, msg) { const g = this.g, v = this.r && this.r.cab; this.leave(); if (v && v.alive) v.alive = false;          /* gone behind the fade */
    const ph = g.phone; if (ph) { ph.fade.classList.add('on'); ph.tele = { t: 0.7, x: D.x, z: D.z, fare: 0 }; } if (msg) g.ui.toast('🚕 ' + msg, 2.5); this.end(); }
  skip() { if (!this.r) return; this.teleport(this.r.D, null); }
  cancel() { const g = this.g, R = this.r; if (!R) return; if (R.stage !== 'ride') { g.systems.cash += R.fare; if (R.cab) R.cab.alive = false; g.ui.toast('🚕 Ride cancelled. Fare refunded.', 2); } else { this.leave(); g.ui.toast('🚕 You hop out early. No refunds, pal.', 2.5); } this.end(); }
  end() { this.r = null; this.el.classList.remove('on'); }
  update(dt, input) { const g = this.g, R = this.r; const iv = !!g.player.vehicle; if (iv !== this._iv) { this._iv = iv; document.body.classList.toggle('invehicle', iv); }          /* the phone button steps up over the car panel */
    if (!R) { this.el.classList.remove('on'); return; } const p = g.player, v = R.cab; R.t += dt;
    if (!v || !v.alive) { if (R.stage === 'ride') { this.end(); return; } if (!this.spawnCab()) { this.cancel(); return; } return; }
    if (R.stage === 'ride' && p.vehicle !== v) { this.leave(); this.end(); return; }          // got out with V: the cab drives off
    if (input && input.enter && R.t > 0.5 && g.mode === 'play' && !(g.phone && g.phone.open)) { this.skip(); return; }
    const J = g.vehicles.J;
    if (R.stage === 'coming') { const pk = J[R.pick], dd = Math.hypot(v.pos[0] - pk[0], v.pos[2] - pk[1]); if (v.cabStop || dd < 12) { v.cabStop = true; R.stage = 'wait'; R.t = 0; g.audio.play('honk', 0.5); g.ui.toast('🚕 Your cab is here: walk up to it to get in.', 3); }
      if (R.t > 45) { v.pos[0] = pk[0] + 4; v.pos[2] = pk[1] + 4; v.vel = [0, 0]; v.node = R.pick; v.cabStop = true; } }
    if (R.stage === 'wait') { const d = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]); if (d < 6.5 && !p.vehicle && Math.abs(v.speed) < 3) this.board(); else if (d > 180) { v.pos = [p.pos[0], terrainH(p.pos[0], p.pos[2]), p.pos[2]]; R.stage = 'coming'; R.t = 0; v.node = this.nodeNear(p.pos[0], p.pos[2]); v.pos = [J[v.node][0] + 30, 0, J[v.node][1]]; v.pos[1] = terrainH(v.pos[0], v.pos[2]); this.go(v, R.pick); } }
    if (R.stage === 'ride') { const dn = J[R.drop]; if (v.cabStop && Math.abs(v.speed) < 1.5) { this.arrive(); return; } if (R.t > 240) { this.skip(); return; } R.left = Math.hypot(R.D.x - v.pos[0], R.D.z - v.pos[2]); R.toDrop = Math.hypot(dn[0] - v.pos[0], dn[1] - v.pos[2]); }
    // the bar
    this.el.classList.add('on'); const tt = this.el.querySelector('.cb-t'), ss = this.el.querySelector('.cb-s'), cx = this.el.querySelector('.cb-x');
    tt.textContent = `🚕 BANANA CABS → ${R.D.name}`; const dc = Math.round(Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]));
    ss.textContent = R.stage === 'coming' ? `Your cab is ${dc} m away and on its way · $${R.fare} paid` : R.stage === 'wait' ? `Your cab is waiting ${dc} m away: walk up to it` : `${Math.round(R.left)} m to go · ${v.atLight ? 'waiting at a red light' : Math.round(Math.abs(v.speed) * 3.6) + ' km/h'} · V hops out`;
    cx.textContent = R.stage === 'ride' ? '✖ GET OUT' : '✖ CANCEL'; }
  markers() { const R = this.r; if (!R || !R.cab) return []; const out = [{ x: R.D.x, z: R.D.z, col: '#ffd447', icon: '🚕', label: 'Cab destination: ' + R.D.name, big: true }]; if (R.stage !== 'ride') out.push({ x: R.cab.pos[0], z: R.cab.pos[2], col: '#ffd447', icon: '🚕', label: 'Your cab' }); return out; }
}
const bgPickCab = a => a[Math.floor(Math.random() * a.length)];

(() => { const hook = () => { if (typeof Vehicles === 'undefined' || typeof Phone === 'undefined' || typeof Player === 'undefined' || typeof UI === 'undefined') return setTimeout(hook, 100); if (Vehicles.prototype._cab) return; Vehicles.prototype._cab = true;
    const cab = g => g.cab || (g.cab = new CabRide(g));
    // the cab follows its route; at the end of it, it pulls over and waits
    const TA = Vehicles.prototype.trafficAI; Vehicles.prototype.trafficAI = function (v, dt, dist) { if (!v.cab) return TA.call(this, v, dt, dist);
      if (v.cabStop) { v.physics(dt, Math.abs(v.speed) > 0.5 ? -1 : 0, 0, Math.abs(v.speed) < 2); return; }
      if (Math.abs(v.speed) < 0.5 && !v.atLight) { v.cabIdle = (v.cabIdle || 0) + dt; if (v.cabIdle > 5 && v.next != null) { const [tx, tz] = this.laneTarget(v, v.node, v.next), dx = tx - v.pos[0], dz = tz - v.pos[2], L = Math.hypot(dx, dz) || 1, k = Math.min(L - 4, 14) / L;          /* jammed: nudge past it */
          if (k > 0) { v.pos[0] += dx * k; v.pos[2] += dz * k; } v.yaw = Math.atan2(dx, dz); v.vel = [0, 0]; v.w = 0; v.pushT = 0; v.cabIdle = 0; } } else v.cabIdle = 0;
      const before = v.node, SG = this.signal; if (this.g.cab && this.g.cab.r && this.g.cab.r.stage === 'ride') this.signal = () => 0;          /* a cab with you in it runs the lights */
      let r; try { r = TA.call(this, v, dt, dist); } finally { this.signal = SG; }
      if (v.node !== before) { while (v.cabPath && v.cabPath.length && v.cabPath[0] === v.node) v.cabPath.shift(); if (v.node === v.cabTarget || !v.cabPath || !v.cabPath.length) { v.cabStop = true; } else v.next = v.cabPath[0]; }
      else if (v.cabPath && v.cabPath.length && v.next !== v.cabPath[0]) v.next = v.cabPath[0];
      if (!v.cabStop && v.node !== v.cabTarget && v.cabPath && v.cabPath.length === 1) { const t = this.J[v.cabTarget]; if (Math.hypot(t[0] - v.pos[0], t[1] - v.pos[2]) < 16) v.cabStop = true; }          // pull over just before the last corner
      return r; };
    // walking up to your waiting cab and pressing V gets you in (not a carjacking)
    const TE = Vehicles.prototype.tryEnter; Vehicles.prototype.tryEnter = function () { const c = this.g.cab, R = c && c.r; if (R && R.stage === 'wait' && R.cab && Math.hypot(R.cab.pos[0] - this.g.player.pos[0], R.cab.pos[2] - this.g.player.pos[2]) < 9) { c.board(); return; } return TE.call(this); };
    const VU = Vehicles.prototype.update; Vehicles.prototype.update = function (dt, input, ...a) { const r = VU.call(this, dt, input, ...a); try { cab(this.g).update(dt, input); } catch (e) { console.warn('cab', e); } return r; };
    // in the back seat, behind the passenger seat, hands in your lap
    const AN = Player.prototype.animate; Player.prototype.animate = function (dt, input, ...a) { const r = AN.call(this, dt, input, ...a); const v = this.vehicle; if (v && v.cab) { const rg = this.rig, b = rg.bone('pelvis') * 3;
        rg.trans[b] = -(v.spec.seatX ?? 0.3); rg.trans[b + 2] = (v.spec.seatZ || 0) - 0.72; rg.set('uarm_l', -0.4, 0, 0.15); rg.set('uarm_r', -0.4, 0, -0.15); rg.set('farm_l', -1.1, 0, 0); rg.set('farm_r', -1.1, 0, 0); rg.set('head', -0.05, Math.sin(this.game.time * 0.4) * 0.6, 0); } return r; };
    if (typeof World !== 'undefined') { const RS = World.prototype.resolveSphere; World.prototype.resolveSphere = function (p, r, tmp, contacts, ignore, stepTop) { const v = ignore && ignore.spec ? ignore : ignore && ignore.vehicle ? ignore.vehicle : null;          /* vehicles pass themselves as 'ignore' */
        if (!v || !v.cab) return RS.call(this, p, r, tmp, contacts, ignore, stepTop); const NC = this.nearColliders; this.nearColliders = function (x, z, rr, out) { const o = NC.call(this, x, z, rr, out); for (let i = o.length - 1; i >= 0; i--) if (o[i].vehicle) o.splice(i, 1); return o; };          /* the cab slips past other cars */
        try { return RS.call(this, p, r, tmp, contacts, ignore, stepTop); } finally { this.nearColliders = NC; } }; }
    const MK = UI.prototype.markers; UI.prototype.markers = function () { const out = MK.call(this); try { if (this.g.cab) out.push(...this.g.cab.markers()); } catch (e) { } return out; };
    // the phone: calling Banana Cabs (or opening the Cabs app) shows where you can go
    const DO = Phone.prototype.dialOut; Phone.prototype.dialOut = function (c) { if (c && c.id === 'cab') { this.openApp('cab'); return; } return DO.call(this, c); };
    const PR = Phone.prototype.rows; Phone.prototype.rows = function () { if (this.app !== 'cab') return PR.call(this); const g = this.g, C = cab(g), R = [], p = g.player;
      if (C.r) { R.push({ i: '🚕', t: `Going to ${C.r.D.name}`, s: C.r.stage === 'ride' ? 'riding' : 'your cab is on its way' }); R.push({ i: '⏭', t: 'Skip the ride', s: 'arrive now', act: () => { this.close(); C.skip(); } }); R.push({ i: '✖', t: C.r.stage === 'ride' ? 'Get out here' : 'Cancel (refund)', act: () => { C.cancel(); } }); return R; }
      for (const D of C.dests()) { const d = Math.hypot(D.x - p.pos[0], D.z - p.pos[2]); R.push({ i: D.icon, t: D.name, s: `${d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'} · $${C.fare(D)}${D.s ? ' · ' + D.s : ''}`, dim: d < 60, act: () => { this.close(); C.request(D); } }); }
      return R; };
    const TT = Phone.prototype.title; Phone.prototype.title = function () { if (this.app === 'cab') return 'Banana Cabs: where to?'; return TT.call(this); };
    const FF = Phone.prototype.footFor; Phone.prototype.footFor = function () { if (this.app === 'cab') return 'Enter: call a cab there · the fare is paid up front'; return FF.call(this); };
    const i = PHONE_APPS.findIndex(a => a[0] === 'gps'); if (i >= 0 && !PHONE_APPS.some(a => a[0] === 'cab')) PHONE_APPS.splice(i + 1, 0, ['cab', '🚕', 'Cabs', '#f4b400']);
    // menus show the mouse: whenever one is open (pause, phone, map, court, online, a cab ride with its SKIP button) the
    // pointer lock is let go and the cursor is visible, also over the game picture around the menu
    setInterval(() => { const g = window.game; if (!g || !g.started) return; const menu = (g.mode !== 'play' && g.mode !== 'photo') || g.paused || (g.phone && g.phone.open) || (g.cab && g.cab.r && g.cab.r.stage === 'ride') || (() => { const c = document.getElementById('controls'); return !!(c && c.style.display !== 'none' && c.offsetParent !== null); })();
      if (menu !== g._menu) { g._menu = menu; document.body.classList.toggle('menu', !!menu); } if (menu && document.pointerLockElement) try { document.exitPointerLock(); } catch (e) { } }, 100);
  }; hook(); })();
