// ============================================================================ online2.js
// Online+: everything added on top of online.js. It still runs on presence only (each player's own state, ten times a
// second), which works for everyone who can open the page. Two additions carry it:
//  * an event list (e2): each player keeps its last few actions (emote, gift, firework, game move...) in its presence
//    for 2.5 s with a counter, so every other page acts on each exactly once even if a presence update is dropped;
//  * a social block (x): crew, name colour, title, AFK / typing, stats, passenger seat, pings, graffiti, dropped cash,
//    taxi calls, shared time and weather.
// Games (netgames.js) put their state in the host's presence and each player's progress in its own.
// Nothing from another player is trusted as markup: names and text only ever go in through textContent.
'use strict';

const NET_EMOTES = [['dance', 'Dance', '💃'], ['laugh', 'Laugh', '😂'], ['clap', 'Clap', '👏'], ['point', 'Point', '👉'], ['beat', 'Chest beat', '🦍'],
  ['sit', 'Sit', '🪑'], ['bow', 'Bow', '🙇'], ['facepalm', 'Facepalm', '🤦'], ['hi5', 'High five', '✋'], ['wave', 'Wave', '👋']];
const NET_QUICK = ['Follow me!', 'Help!', 'Race me?', 'Nice one!', 'GG 🍌', 'Over here!', 'Wait up!', 'Need a ride!'];
const NET_COLORS = ['#ffffff', '#ffd447', '#ff8a3a', '#ff5ad0', '#b07aff', '#5ab0ff', '#5affc8', '#8aff5a'];
const NET_TAGCOLS = [[1, 0.85, 0.2], [1, 0.35, 0.6], [0.3, 0.9, 1], [0.5, 1, 0.4], [0.75, 0.5, 1], [1, 0.5, 0.2]];
const NET_ACH = [['net_first', 'First Contact', 'Meet another player online'], ['net_crew', 'Crew Up', 'Be in a crew with another player'], ['net_race', 'Checkered Flag', 'Win an online race'],
  ['net_hunt', 'Banana Baron', 'Win a Banana Hunt'], ['net_hill', 'King Kong', 'Win King of the Hill'], ['net_hide', 'Master of Disguise', 'Win Hide & Seek'], ['net_ball', 'Golden Boot', 'Score in Monkey Ball'],
  ['net_derby', 'Last Car Rolling', 'Win a Demolition Derby'], ['net_sumo', 'Sumo Champ', 'Win a Sumo slap-off'], ['net_duel', 'Duelist', 'Win a slap duel'], ['net_bounty', 'Bounty Hunter', 'Collect a bounty'],
  ['net_ride', 'Passenger Princess', "Ride in another player's vehicle"], ['net_gift', 'Generous Ape', 'Gift money to another player'], ['net_rescue', 'Rescue Ranger', 'Free a captured player'],
  ['net_hi5', 'Up Top!', 'High-five another player'], ['net_host', 'Party Host', 'Host an online game'], ['net_fw', 'Showtime', 'Launch fireworks for another player'], ['net_peel', 'Sharpshooter', 'Win a peel fight']];
if (typeof ACHIEVEMENTS !== 'undefined') for (const a of NET_ACH) if (!ACHIEVEMENTS.some(q => q[0] === a[0])) ACHIEVEMENTS.push(a);
const NET_TITLES = [['Rookie', () => true], ['Explorer', s => s.met >= 3], ['Slap Happy', s => s.slaps >= 20], ['Speed Demon', s => s.raceWins >= 3], ['Party Animal', s => s.wins >= 5],
  ['Generous Ape', s => s.gifted >= 1000], ['Rescue Ranger', s => s.rescues >= 2], ['Taxi Monkey', s => s.rides >= 5], ['Top Banana', s => s.wins >= 15], ['Wrecking Ball', (s, g) => (g.systems.stats['buildings wrecked'] || 0) >= 10]];
const netHex = (h, d) => /^#[0-9a-f]{6}$/i.test(h || '') ? h : d;
const netNum = (v, lo, hi, d) => { v = +v; return Number.isFinite(v) ? clamp(v, lo, hi) : d; };
const netPos = a => Array.isArray(a) && a.length >= 3 && a.slice(0, 3).every(Number.isFinite) && a.slice(0, 3).every(q => Math.abs(q) < 5000);

class OnlinePlus {
  constructor(on) { const g = on.g; this.on = on; this.g = g; this.q = []; this.feed = []; this.prompts = []; this.pings = []; this.myTags = []; this.myDrops = []; this.dropSeq = 0; this.emo = null; this.ride = null; this.spec = null;
    this.idleT = 0; this.nearSeen = {}; this.fwCd = 0; this.giftLog = []; this.lastHorn = 0; this.taxiT = 0; this.prevMet = new Set();
    const L = (k, d) => { try { return Object.assign(d, JSON.parse(localStorage.getItem(k) || '{}')); } catch (e) { return d; } };
    this.cfg = L('ps-net2', { crew: '', color: '#ffffff', title: '', seats: true, invites: true, effects: true, arrows: true, feedOn: true, syncWorld: true, prox: true, mute: {}, block: {}, fav: {} });
    this.stats = L('ps-netstats', { time: 0, met: 0, metIds: {}, games: 0, wins: 0, raceWins: 0, slaps: 0, tags: 0, gifted: 0, received: 0, rescues: 0, rides: 0, hi5: 0, fw: 0, best: {}, kinds: {} });
    this.buildMeshes(); this.buildUI(); if (typeof netWrapCamera === 'function') netWrapCamera(); }
  save() { try { localStorage.setItem('ps-net2', JSON.stringify(this.cfg)); localStorage.setItem('ps-netstats', JSON.stringify(this.stats)); } catch (e) { } }
  key(r) { return r.by || r.peer; }
  isBlocked(r) { return !!this.cfg.block[this.key(r)]; }
  isMuted(r) { return !!this.cfg.mute[this.key(r)] || this.isBlocked(r); }
  crewOf(r) { const c = r.last && r.last.x && r.last.x.cr; return typeof c === 'string' ? cleanText(c, 14).toLowerCase() : ''; }
  myCrew() { return cleanText(this.cfg.crew, 14).toLowerCase(); }
  inCrew(r) { const c = this.myCrew(); return !!c && this.crewOf(r) === c; }
  remotes() { return [...this.on.remotes.values()].filter(r => r.last && !this.isBlocked(r)); }
  byPeer(peer) { const r = this.on.remotes.get(peer); return r && !this.isBlocked(r) ? r : null; }
  near(r, d) { const p = this.g.player.pos, q = r.p.pos; return Math.hypot(q[0] - p[0], q[2] - p[2]) < d && Math.abs(q[1] - p[1]) < 4; }
  title() { const s = this.stats, ok = NET_TITLES.filter(([, f]) => f(s, this.g)).map(t => t[0]); return ok.includes(this.cfg.title) ? this.cfg.title : ok[ok.length - 1]; }
  ach(id) { if (this.g.features) this.g.features.ach(id); }

  // ---------------------------------------------------------------- the event list
  send(type, ...a) { this.q.push([++this.on.seq, Date.now(), type, ...a]); while (this.q.length > 14) this.q.shift(); }
  statePatch() { const g = this.g, p = g.player, now = Date.now(), S = g.systems, F = g.features, st = this.stats;
    const x = { cr: this.cfg.crew ? cleanText(this.cfg.crew, 14) : 0, nc: this.cfg.color, ti: this.title(), afk: this.idleT > 60 ? 1 : 0, ty: this.on.chatOpen ? 1 : 0, ps: this.cfg.seats ? 1 : 0,
      em: this.emo ? [this.emo.id, Math.round(this.emo.t * 10) / 10] : 0, cap: p.lassoed || p.captured > 0 ? 1 : 0, nb: F && F.boosting ? 1 : 0, tx: this.taxiT > 0 ? 1 : 0, rd: this.ride ? [this.ride.peer] : 0,
      st: [Math.round(S.cash || 0), st.wins, st.raceWins, st.slaps, Math.round(st.gifted), st.rescues, S.stats['buildings wrecked'] || 0, Math.round(st.time / 60), p.flowTier || 0],
      gt: this.myTags.map(t => [Math.round(t.x * 10) / 10, Math.round(t.y * 10) / 10, Math.round(t.z * 10) / 10, Math.round(t.yaw * 100) / 100, t.c]).slice(-6),
      dr: this.myDrops.map(d => [d.id, Math.round(d.x * 10) / 10, Math.round(d.y * 10) / 10, Math.round(d.z * 10) / 10, d.amt]).slice(-6) };
    if (this.on.sessionName && this.isWorldHost()) x.tw = [Math.round(g.dayTime * 10000) / 10000, F ? F.weather.kind : 'clear'];
    const out = { e2: this.q.filter(e => now - e[1] < 2500).map(e => [e[0], e[2], ...e.slice(3)]), x };
    if (this.games) Object.assign(out, this.games.statePatch()); return out; }
  // called from Online.events for every presence update of every remote
  events(r, pr) { if (!Array.isArray(pr.e2)) return; const list = pr.e2.filter(e => Array.isArray(e) && Number.isFinite(e[0]) && typeof e[1] === 'string').sort((a, b) => a[0] - b[0]);
    if (r.seen2 == null) { r.seen2 = list.length ? list[list.length - 1][0] : 0; return; }          // what they did before you arrived is old news
    for (const e of list) { if (e[0] <= r.seen2) continue; r.seen2 = e[0]; if (this.isBlocked(r)) continue; try { this.handle(r, e[1], e.slice(2)); } catch (err) { } } }
  handle(r, type, a) { const g = this.g, p = g.player, me = this.on.myPeer, name = r.name();
    switch (type) {
      case 'emo': { const id = String(a[0]); if (NET_EMOTES.some(q => q[0] === id)) { r.emo = { id, t: 0 }; if (id === 'hi5') this.checkHi5(r); } break; }
      case 'say2': { if (this.isMuted(r)) break; const t = cleanText(a[0], 140), k = +a[1] || 0; if (!t) break;
        if (k === 3) { if (!this.inCrew(r)) break; this.on.addChat('[crew] ' + name, t); r.bubble = t; r.bubbleT = 5; }
        else if (k === 1) { this.on.addChat('*', name + ' ' + t); } else if (k === 2) { this.on.addChat('🎲', name + ' ' + t); r.bubble = t; r.bubbleT = 4; }
        else { this.on.addChat(name, t); r.bubble = t; r.bubbleT = 5; } break; }
      case 'gift': { if (a[0] !== me) break; const amt = Math.round(netNum(a[1], 0, 1000, 0)); const now = Date.now(); r.giftT = (r.giftT || []).filter(t => now - t < 10000); if (!amt || r.giftT.length >= 3) break; r.giftT.push(now);
        g.systems.cash += amt; g.audio.play('cash'); this.toast(`💸 ${name} gave you $${amt}!`); this.stats.received += amt; this.addFeed(`${name} gave you $${amt}`); break; }
      case 'free': { if (a[0] !== me) break; if (p.lassoed) { const o = p.lassoed; o.lasso = null; o.stun = Math.max(o.stun || 0, 2.5); p.lassoed = null; p.struggle = 0; }
        p.capture = Math.max(0, (p.capture || 0) - 40); p.stunT = 0; this.toast(`🦸 ${name} freed you! RUN!`); g.audio.play('levelup'); this.addFeed(`${name} rescued you`); break; }
      case 'ok_free': { if (a[0] !== me) break; this.stats.rescues++; this.ach('net_rescue'); this.toast(`You freed ${name}!`); p.addFlow && p.addFlow(15, 'RESCUE'); break; }
      case 'boom': { if (!netPos(a)) break; const d = Math.hypot(a[0] - p.pos[0], a[2] - p.pos[2]); if (d > 450) break; const C = g.combat; C.booms.push({ pos: [a[0], a[1], a[2]], t: 0.6, size: netNum(a[3], 0.2, 3, 1) }); g.audio.play('boom', clamp(1.4 - d / 300, 0.1, 1)); if (d < 25) g.cam.shake = Math.max(g.cam.shake || 0, 0.3); break; }
      case 'shot': { if (!netPos(a) || !netPos(a.slice(3))) break; if (Math.hypot(a[0] - p.pos[0], a[2] - p.pos[2]) > 300) break; const kind = typeof a[6] === 'string' ? a[6] : 'pebble', A = g.systems.AMMO && Object.values(g.systems.AMMO).find(q => q.id === kind);
        g.combat.projs.push({ pos: [a[0], a[1], a[2]], vel: [a[3], a[4], a[5]].map(v => clamp(v, -90, 90)), kind, t: 0, owner: 'net', from: r.peer, mesh: (A && g.W.meshes[A.mesh]) || g.W.meshes.pebble || null, scale: (A && A.scale) || 1, grav: 9 }); break; }
      case 'ow': { if (a[0] !== me) break; g.combat.hitFx([r.p.pos[0], r.p.pos[1] + 1.2, r.p.pos[2]]); g.audio.play('hit', 0.5); this.toast(`🎯 Hit ${name}!`); if (this.games) this.games.onShotHit(r); break; }
      case 'horn': { const d = Math.hypot(r.p.pos[0] - p.pos[0], r.p.pos[2] - p.pos[2]); if (d < 120 && this.cfg.effects) g.audio.play('honk', clamp(1 - d / 120, 0.05, 1)); break; }
      case 'fw': { if (!netPos(a)) break; this.burst(a[0], a[1], a[2], (+a[3] || 0) % 5); if (Math.hypot(a[0] - p.pos[0], a[2] - p.pos[2]) < 400) this.addFeed(`🎆 ${name} launched fireworks`); break; }
      case 'ping': { if (!netPos(a)) break; this.pings = this.pings.filter(q => q.peer !== r.peer); this.pings.push({ peer: r.peer, who: name, x: a[0], y: a[1], z: a[2], t: 12, col: netHex(r.last.x && r.last.x.nc, '#ff5ad0') }); g.audio.play('ui'); break; }
      case 'wp': { if (!Array.isArray(a) || !Number.isFinite(+a[0]) || !Number.isFinite(+a[1])) break; const w = [clamp(+a[0], -4000, 4000), clamp(+a[1], -4000, 4000)];
        if (this.inCrew(r)) { g.waypoint = w; this.toast(`📍 ${name} set the crew waypoint`); } else this.prompt(`📍 ${name} shared a waypoint.`, 'Set it', () => { g.waypoint = w; }); break; }
      case 'summon': { if (!this.inCrew(r) || !netPos(a)) break; this.prompt(`🦍 ${name} wants the crew over there.`, 'Warp', () => this.on.goTo(r)); break; }
      case 'grab': { if (a[0] !== me) break; const i = this.myDrops.findIndex(d => d.id === a[1]); if (i < 0) break; const d = this.myDrops[i]; this.myDrops.splice(i, 1); this.send('gave', r.peer, d.id, d.amt); this.addFeed(`${name} picked up your $${d.amt}`); break; }
      case 'gave': { if (a[0] !== me) break; const amt = Math.round(netNum(a[2], 0, 1000, 0)); if (!amt) break; g.systems.cash += amt; g.audio.play('cash'); this.toast(`+$${amt} (dropped by ${name})`); break; }
      case 'feed': { const t = cleanText(a[0], 90); if (t) this.addFeed(name + ' ' + t); break; }
      case 'hi5ok': { if (a[0] !== me) break; this.highFive(r, true); break; }
      default: if (this.games) this.games.handle(r, type, a);
    } }

  // ---------------------------------------------------------------- per frame
  update(dt, input) { const g = this.g, p = g.player, on = this.on, now = Date.now();
    if (input) { const busy = input.x || input.z || input.jumpPressed || input.mdx || input.mdy || input.vehicle; this.idleT = busy ? 0 : this.idleT + dt; }
    const others = this.remotes(); if (others.length && on.status === 'online') this.stats.time += dt;
    for (const r of others) { const k = this.key(r); if (!this.prevMet.has(k)) { this.prevMet.add(k); if (!this.stats.metIds[k]) { this.stats.metIds[k] = 1; this.stats.met++; } this.ach('net_first');
        if (this.cfg.fav[k]) { this.toast(`⭐ ${r.name()} (favourite) is online!`); g.audio.play('levelup'); } }
      if (this.cfg.prox) { const d = Math.hypot(r.p.pos[0] - p.pos[0], r.p.pos[2] - p.pos[2]); if (d < 40 && now - (this.nearSeen[r.peer] || 0) > 90000) { this.nearSeen[r.peer] = now; this.toast(`${r.name()} is nearby`); } }
      if (this.inCrew(r)) this.ach('net_crew');
      // remote world sync: time & weather from the session's world host
      const tw = r.last.x && r.last.x.tw; if (tw && this.cfg.syncWorld && on.sessionName && !this.isWorldHost() && this.worldHost() === r) { const tgt = netNum(tw[0], 0, 1, g.dayTime); let d = tgt - g.dayTime; if (d > 0.5) d -= 1; if (d < -0.5) d += 1;
        g.dayTime = (g.dayTime + (Math.abs(d) > 0.05 ? d : d * Math.min(1, dt * 2)) + 1) % 1; if (g.features && typeof tw[1] === 'string' && ['clear', 'cloudy', 'rain', 'storm'].includes(tw[1]) && g.features.weather.kind !== tw[1]) g.features.setWeather(tw[1]); }
      // remote vehicle effects: nitro flames, tyre smoke
      if (this.cfg.effects && r.car && !r.car.spec.fly) { const v = r.car, f = v.fwd; r.fxT = (r.fxT || 0) - dt; if (r.fxT <= 0 && ((Math.abs(v.steer) > 0.55 && Math.abs(v.speed) > 12) || (r.last.x && r.last.x.nb))) { r.fxT = 0.08; for (const s of [-1, 1]) g.combat.fx.push({ pos: [v.pos[0] - f[0] * v.spec.len + f[2] * s * v.spec.wid * 0.8, v.pos[1] + 0.3, v.pos[2] - f[2] * v.spec.len - f[0] * s * v.spec.wid * 0.8], t: 0.7, kind: 'smoke', life: 0.7, s: 0.4 }); } }
      // dropped cash: walk over another player's bundle to claim it
      const dr = r.last.x && r.last.x.dr; if (Array.isArray(dr) && !p.vehicle) for (const d of dr) { if (!Array.isArray(d) || !netPos(d.slice(1))) continue; if (Math.hypot(d[1] - p.pos[0], d[3] - p.pos[2]) < 1.3 && Math.abs(d[2] - p.pos[1]) < 2 && !(r.asked || (r.asked = {}))[d[0]]) { r.asked[d[0]] = 1; this.send('grab', r.peer, d[0]); } } }
    for (const k of [...this.prevMet]) if (!others.some(r => this.key(r) === k)) this.prevMet.delete(k);
    // my own: the emote I'm doing, my horn, rides, taxi call, pings, tags, prompts, feed
    if (this.emo) { this.emo.t += dt; const len = this.emo.id === 'dance' || this.emo.id === 'sit' ? 8 : 3; if (this.emo.t > len || (input && (input.x || input.z || input.jumpPressed)) || p.vehicle) this.emo = null; }
    if (p.vehicle && input && input.horn && now - this.lastHorn > 600) { this.lastHorn = now; this.send('horn'); }
    if (this.taxiT > 0) { this.taxiT -= dt; if (p.vehicle || this.ride) this.taxiT = 0; }
    this.fwCd -= dt; for (const q of this.pings) q.t -= dt; this.pings = this.pings.filter(q => q.t > 0);
    if (this.ride) this.updateRide(dt, input);
    if (input && input.pressed) { const P = input.pressed; if (P.KeyZ) this.ping(); if (P.KeyX) this.toggleWheel(); if (P.KeyJ) this.answer(true); if (P.KeyK) { if (this.spec) this.stopSpectate(); else this.answer(false); } if (P.KeyE) this.tryRescue(); }
    this.scoreHeld = !!(input && input.keys && input.keys.KeyL); this.updatePrompts(dt); this.renderOverlay(dt); if ((this.saveT = (this.saveT || 0) - dt) <= 0) { this.saveT = 10; this.save(); }
    if (this.games) this.games.update(dt, input); }
  // the session's world host (time and weather come from them): the lowest peer label in the private session
  worldHost() { const all = this.remotes().filter(r => r.last.x); let best = null; for (const r of all) if (!best || r.peer < best.peer) best = r; return best && (!this.on.myPeer || best.peer < this.on.myPeer) ? best : null; }
  isWorldHost() { return !this.worldHost(); }

  // ---------------------------------------------------------------- emotes and high fives
  emote(id) { const g = this.g; if (g.player.vehicle || this.ride) { this.toast('Emotes work on foot.'); return; } if (id === 'wave') { this.on.wave(); return; } this.emo = { id, t: 0 }; this.send('emo', id); g.player.anim.talkT = id === 'laugh' ? 2 : 0;
    if (id === 'hi5') for (const r of this.remotes()) if (r.emo && r.emo.id === 'hi5' && r.emo.t < 2.5 && this.near(r, 3)) { this.highFive(r); this.send('hi5ok', r.peer); break; } }
  checkHi5(r) { if (this.emo && this.emo.id === 'hi5' && this.emo.t < 2.5 && this.near(r, 3)) { this.highFive(r); this.send('hi5ok', r.peer); } }
  highFive(r, them) { const g = this.g, p = g.player; if (this.lastHi5 && Date.now() - this.lastHi5 < 1500) return; this.lastHi5 = Date.now(); this.stats.hi5++; this.ach('net_hi5'); g.audio.play('hit'); g.combat.hitFx([(p.pos[0] + r.p.pos[0]) / 2, p.pos[1] + 1.9, (p.pos[2] + r.p.pos[2]) / 2]);
    if (p.addFlow) p.addFlow(20, 'HIGH FIVE'); this.toast(`✋ HIGH FIVE with ${r.name()}!`); }
  // a pose layered over the rig after its normal animation (used for me and for remote monkeys)
  static pose(P, id, t, dt) { const r = P.rig, s = Math.sin, pel = r.bone('pelvis');
    switch (id) {
      case 'dance': { const b = s(t * 7); r.set('uarm_l', -2.2 + b * 0.5, 0, 0.6); r.set('uarm_r', -2.2 - b * 0.5, 0, -0.6); r.set('farm_l', -0.8, 0, 0); r.set('farm_r', -0.8, 0, 0); r.set('torso', 0.1, b * 0.4, b * 0.15); r.set('head', 0, -b * 0.3, b * 0.2);
        r.set('thigh_l', -0.3 + Math.max(0, b) * 0.6, 0, 0.2); r.set('thigh_r', -0.3 + Math.max(0, -b) * 0.6, 0, -0.2); if (pel != null) r.trans[pel * 3] = b * 0.08; break; }
      case 'laugh': { const b = s(t * 18) * 0.06; r.set('torso', -0.25 + b, 0, 0); r.set('head', -0.5 + b * 2, 0, 0); r.set('jaw', 0.5, 0, 0); r.set('uarm_l', -0.6, 0, 0.3); r.set('uarm_r', -0.6, 0, -0.3); r.set('farm_l', -1.7, 0, 0); r.set('farm_r', -1.7, 0, 0); break; }
      case 'clap': { const b = Math.abs(s(t * 9)); r.set('uarm_l', -1.4, -0.2, 0.35 + b * 0.5); r.set('uarm_r', -1.4, 0.2, -0.35 - b * 0.5); r.set('farm_l', -0.6, 0, 0); r.set('farm_r', -0.6, 0, 0); r.set('head', -0.1, 0, 0); break; }
      case 'point': r.set('uarm_r', -1.55, 0, -0.1); r.set('farm_r', 0, 0, 0); r.set('head', -0.05, 0, 0); r.set('uarm_l', 0.2, 0, 0.4); break;
      case 'beat': { const b = s(t * 12); r.set('torso', -0.25, 0, 0); r.set('head', -0.4, 0, 0); r.set('jaw', 0.4, 0, 0); r.set('uarm_l', -0.9 + Math.max(0, b) * 0.5, 0, 0.9); r.set('uarm_r', -0.9 + Math.max(0, -b) * 0.5, 0, -0.9); r.set('farm_l', -1.9, 0, 0); r.set('farm_r', -1.9, 0, 0); break; }
      case 'sit': r.set('thigh_l', -1.5, 0, 0.35); r.set('thigh_r', -1.5, 0, -0.35); r.set('shin_l', 1.5, 0, 0); r.set('shin_r', 1.5, 0, 0); r.set('torso', -0.1, 0, 0); r.set('uarm_l', -0.4, 0, 0.3); r.set('uarm_r', -0.4, 0, -0.3); r.set('farm_l', -0.8, 0, 0); r.set('farm_r', -0.8, 0, 0); if (pel != null) r.trans[pel * 3 + 1] = -0.42; break;
      case 'bow': r.set('torso', 0.9 * Math.min(1, t * 2), 0, 0); r.set('head', 0.3, 0, 0); r.set('uarm_l', 0.3, 0, 0.2); r.set('uarm_r', -1.2, 0, -0.2); r.set('farm_r', -1.4, 0, 0); break;
      case 'facepalm': r.set('uarm_r', -1.3, 0, -0.1); r.set('farm_r', -2.1, 0, 0); r.set('head', 0.45, 0.1, 0); r.set('torso', 0.15, 0, 0); break;
      case 'hi5': r.set('uarm_r', -2.9, 0, -0.35); r.set('farm_r', -0.15, 0, 0); r.set('head', -0.2, 0, 0); break;
      default: return; }
    r.update(dt, 14); }

  // ---------------------------------------------------------------- chat: /me, /roll, /coin, /c crew
  chatCommand(text) { const t = cleanText(text, 140).trim(); if (!t) return false; const g = this.g;
    const m = t.match(/^\/(\w+)\s*(.*)$/); if (!m) { this.stats.chats = (this.stats.chats || 0) + 1; return false; }
    const cmd = m[1].toLowerCase(), rest = m[2];
    if (cmd === 'me' && rest) { this.send('say2', rest, 1); this.on.addChat('*', 'You ' + rest); return true; }
    if (cmd === 'roll') { const n = Math.max(2, Math.min(1000, parseInt(rest) || 100)), v = 1 + Math.floor(Math.random() * n), s = `rolled ${v} (1-${n})`; this.send('say2', s, 2); this.on.addChat('🎲', 'You ' + s); return true; }
    if (cmd === 'coin' || cmd === 'flip') { const s = 'flipped a coin: ' + (Math.random() < 0.5 ? 'HEADS' : 'TAILS'); this.send('say2', s, 2); this.on.addChat('🪙', 'You ' + s); return true; }
    if (cmd === 'c' || cmd === 'crew') { if (!this.myCrew()) { this.toast('Join a crew first (O → Crew).'); return true; } if (rest) { this.send('say2', rest, 3); this.on.addChat('[crew] You', rest); } return true; }
    if (cmd === 'help') { this.on.addChat('?', '/me action · /roll [n] · /coin · /c crew message'); return true; }
    return false; }
  quick(i) { const t = NET_QUICK[i]; if (!t) return; this.on.sendChat(t); }

  // ---------------------------------------------------------------- crew & friends
  gift(r, amt) { const S = this.g.systems; amt = Math.min(amt, 1000); if ((S.cash || 0) < amt) { this.toast("You don't have that much cash."); return; } const now = Date.now(); this.giftLog = this.giftLog.filter(t => now - t < 10000); if (this.giftLog.length >= 3) { this.toast('Easy, big spender. Wait a few seconds.'); return; }
    this.giftLog.push(now); S.cash -= amt; this.send('gift', r.peer, amt); this.stats.gifted += amt; this.ach('net_gift'); this.toast(`You gave ${r.name()} $${amt}.`); this.g.audio.play('cash'); this.addFeed(`You gave ${r.name()} $${amt}`); }
  tryRescue() { const g = this.g, p = g.player; if (p.vehicle || this.ride) return; for (const r of this.remotes()) { const x = r.last.x; if (x && x.cap && this.near(r, 2.6)) { this.send('free', r.peer); this.send('ok_free', this.on.myPeer); this.stats.rescues++; this.ach('net_rescue'); this.toast(`You pulled ${r.name()} free!`); g.audio.play('whoosh'); this.addFeed(`You rescued ${r.name()}`); return true; } } return false; }
  summon() { if (!this.myCrew()) { this.toast('Set a crew name first (O → Crew).'); return; } const p = this.g.player.pos; this.send('summon', p[0], p[1], p[2]); this.toast('Asked your crew to come over.'); }
  shareWaypoint() { const w = this.g.waypoint; if (!w) { this.toast('Set a waypoint on the map first (M, click).'); return; } this.send('wp', w[0], w[1]); this.toast(this.myCrew() ? 'Waypoint sent to your crew (others can accept it).' : 'Waypoint shared.'); }
  callTaxi() { this.taxiT = 120; this.toast('🚕 Ride requested: other players see you on their map.'); this.send('say2', 'needs a ride! 🚕', 1); }

  // ---------------------------------------------------------------- pings, fireworks, graffiti, dropped cash
  ping() { const g = this.g, cam = g.cam, e = cam.eye; if (!e) return; const cy = Math.cos(cam.pitch || 0), d = [-Math.sin(cam.yaw) * cy, -Math.sin(cam.pitch || 0), -Math.cos(cam.yaw) * cy], L = V3.len(d) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    let t = g.W.raycast(e, d, 400, []); if (!(t < 400)) t = 60; const h = [e[0] + d[0] * t, e[1] + d[1] * t, e[2] + d[2] * t]; h[1] = Math.max(h[1], terrainH(h[0], h[2]));
    this.send('ping', +h[0].toFixed(1), +h[1].toFixed(1), +h[2].toFixed(1)); this.pings = this.pings.filter(q => q.peer !== 'me'); this.pings.push({ peer: 'me', who: 'You', x: h[0], y: h[1], z: h[2], t: 12, col: this.cfg.color }); g.audio.play('ui'); }
  burst(x, y, z, ci) { const F = this.g.features; if (!F) return; if (!F.fireworks) F.fireworks = { t: 0, next: 99 }; const c = [[1, 0.3, 0.3], [0.3, 1, 0.5], [0.4, 0.6, 1], [1, 0.9, 0.3], [1, 0.4, 1]][ci | 0];
    (F.fireworks.bursts || (F.fireworks.bursts = [])).push({ x, y, z, t: 0, c, ci: ci | 0 }); F.fireworks.t = Math.max(F.fireworks.t, 0.01); setTimeout(() => { try { this.g.audio.tone(90, 0.5, 'sawtooth', 0.05, 40); } catch (e) { } }, 450); }
  fireworks() { if (this.fwCd > 0) { this.toast('Reloading the fireworks…'); return; } this.fwCd = 2.5; const p = this.g.player.pos; for (let i = 0; i < 3; i++) { const x = p[0] + (Math.random() - 0.5) * 30, y = p[1] + 45 + Math.random() * 25, z = p[2] + (Math.random() - 0.5) * 30, ci = Math.floor(Math.random() * 5);
      setTimeout(() => { this.burst(x, y, z, ci); this.send('fw', +x.toFixed(1), +y.toFixed(1), +z.toFixed(1), ci); }, i * 350); } this.stats.fw++; if (this.remotes().some(r => this.near(r, 200))) this.ach('net_fw'); }
  sprayTag() { const g = this.g, p = g.player; if (p.vehicle || this.ride) return; const d = [Math.sin(p.yaw), 0, Math.cos(p.yaw)], o = [p.pos[0], p.pos[1] + 1.3, p.pos[2]], t = g.W.raycast(o, d, 3.5, []);
    if (!(t < 3.5)) { this.toast('Face a wall up close to spray a tag.'); return; } const c = this.myTags.length % NET_TAGCOLS.length;
    this.myTags.push({ x: o[0] + d[0] * (t - 0.06), y: o[1] + 0.2, z: o[2] + d[2] * (t - 0.06), yaw: p.yaw + Math.PI, c }); if (this.myTags.length > 6) this.myTags.shift(); g.audio.play('whoosh'); this.toast('🎨 Tagged! Everyone online sees it while you\'re here.'); this.stats.tags++; }
  dropCash(amt) { const g = this.g, S = g.systems, p = g.player; if ((S.cash || 0) < amt) { this.toast("You don't have that much cash."); return; } if (this.myDrops.length >= 6) { this.toast('You already have 6 bundles lying around.'); return; }
    S.cash -= amt; const a = Math.random() * TAU; this.myDrops.push({ id: ++this.dropSeq, x: p.pos[0] + Math.sin(a) * 1.8, y: p.pos[1], z: p.pos[2] + Math.cos(a) * 1.8, amt }); g.audio.play('cash'); this.toast(`Dropped $${amt} for someone to grab.`); }
  // remote projectiles: they only ever hit me (the shooter's own page handles everything else)
  netProj(pr) { const g = this.g, p = g.player; if (p.vehicle || this.ride) return; const dp = [p.pos[0], p.pos[1] + 0.7, p.pos[2]]; if (V3.dist(dp, pr.pos) > 0.85) return; pr.dead = true; const r = this.byPeer(pr.from); if (!r) return;
    g.combat.hitFx(pr.pos); g.audio.play('hit', 0.6); const fight = this.games && this.games.peelFight(r); if (fight || (this.on.opts.pvp && r.last.pvp && !this.inCrew(r))) { p.stunT = Math.max(p.stunT || 0, 0.35); p.vel[0] += pr.vel[0] * 0.15; p.vel[2] += pr.vel[2] * 0.15; this.send('ow', r.peer); this.toast(`Splat! ${r.name()} got you.`); if (this.games) this.games.onShotTaken(r); } }

  // ---------------------------------------------------------------- riding along in another player's vehicle
  seatFor(v) { const s = v.spec, sx = s.seatX ?? (s.wheels && s.wheels.length > 2 ? 0.3 : 0); if (Math.abs(sx) > 0.05) return { x: -sx, y: s.seatY, z: s.seatZ || 0 }; return { x: 0, y: s.seatY + 0.05, z: (s.seatZ || 0) - 0.7 }; }
  canRide(r) { return r.car && r.car.alive && r.last.x && r.last.x.ps && !this.isBlocked(r); }
  startRide(r) { const g = this.g, p = g.player; this.ride = { peer: r.peer }; p.vel = [0, 0, 0]; this.toast(`🚗 Riding with ${r.name()}. V to hop out.`); this.stats.rides++; this.ach('net_ride'); this.addFeed(`You hopped in with ${r.name()}`); g.audio.play('ui'); this.taxiT = 0; }
  stopRide(msg) { const g = this.g, p = g.player, r = this.ride && this.byPeer(this.ride.peer); this.ride = null; if (r && r.car) { const v = r.car, f = v.fwd, s = this.seatFor(v); p.pos = [v.pos[0] - f[2] * (s.x > 0 ? -1 : 1) * (v.spec.wid + 0.9), v.pos[1] + 0.3, v.pos[2] + f[0] * (s.x > 0 ? -1 : 1) * (v.spec.wid + 0.9)];
      p.vel = [v.vel[0] * 0.4, 0, v.vel[1] * 0.4]; if (v.spec.fly && v.pos[1] - terrainH(v.pos[0], v.pos[2]) > 9) { p.chute = true; this.toast('🪂 Bailed out! Parachute open.'); } }
    p.state = 'air'; p.onGround = false; g.cam.snap = true; if (msg) this.toast(msg); }
  updateRide(dt, input) { const r = this.byPeer(this.ride.peer); if (!r || !this.canRide(r) || this.g.player.vehicle) { this.stopRide('Your ride is gone.'); return; } if (input && input.vehicle) { this.stopRide(); input.vehicle = false; } }
  // called instead of Player.update while riding: sit in the seat
  rideTick(P, dt) { const r = this.byPeer(this.ride.peer), v = r && r.car; if (!v) return; const s = this.seatFor(v); P.pos = [v.pos[0], v.pos[1], v.pos[2]]; P.vel = [v.vel[0], 0, v.vel[1]]; P.yaw = v.yaw; P.state = 'ground'; P.onGround = true; P.chute = false;
    const proxy = { spec: Object.assign({}, v.spec, { seatX: s.x, seatY: s.y, seatZ: s.z, wheels: v.spec.wheels || [] }), steer: 0, slopeP: v.slopeP, slopeR: v.slopeR, pitch: v.pitch || 0, roll: v.roll || 0 };
    P.vehicle = proxy; try { P.animate(dt, {}); } finally { P.vehicle = null; } }

  // ---------------------------------------------------------------- feed, prompts, toasts
  toast(t) { this.g.ui.toast(t, 3); }
  addFeed(t) { if (!this.cfg.feedOn) return; this.feed.push({ t: cleanText(t, 120), time: 0 }); if (this.feed.length > 6) this.feed.shift(); this.feedDirty = true; }
  prompt(text, yes, fn, no) { if (!this.cfg.invites && /invit/i.test(text)) return; if (this.prompts.length > 4) this.prompts.shift(); this.prompts.push({ text: cleanText(text, 140), yes, fn, no, t: 15 }); this.promptDirty = true; this.g.audio.play('uiopen'); }
  answer(ok) { const q = this.prompts.shift(); if (!q) return; this.promptDirty = true; if (ok) { try { q.fn && q.fn(); } catch (e) { } } else if (q.no) { try { q.no(); } catch (e) { } } }
  updatePrompts(dt) { const q = this.prompts[0]; if (q) { q.t -= dt; if (q.t <= 0) { this.prompts.shift(); this.promptDirty = true; } } for (const f of this.feed) f.time += dt; const n = this.feed.length; this.feed = this.feed.filter(f => f.time < 9); if (n !== this.feed.length) this.feedDirty = true; }

  // ---------------------------------------------------------------- spectating another player
  spectate(r) { if (this.g.player.vehicle) this.g.vehicles.exit(); this.spec = r.peer; this.g.ui.closeAll(); this.toast(`👀 Watching ${r.name()}. K to stop.`); }
  stopSpectate() { this.spec = null; this.g.cam.snap = true; this.toast('Back to your monkey.'); }
  specTarget() { const r = this.spec && this.byPeer(this.spec); if (this.spec && !r) this.spec = null; return r ? r.p : null; }

  // ---------------------------------------------------------------- meshes and drawing
  buildMeshes() { const W = this.g.W, R = W.R || this.g.R; if (W.meshes.net_beam) return;
    const mk = (id, f) => { const b = new MeshBuilder(); f(b); W.meshes[id] = b.build(R, id, { icap: 64, noShadow: true }); };
    const hexc = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
    NET_COLORS.forEach((h, i) => mk('net_beam' + i, b => { const c = hexc(h); b.group('net_beam' + i, { rough: 0.3, em: [...c, 2.4] }); OB.cyl(b, 0, 0, 0, 60, 0.18, 0.05, 8, c); OB.cyl(b, 0, 0, 0, 0.12, 1.2, 1.2, 16, c, true); }));
    for (let i = 0; i < NET_TAGCOLS.length; i++) mk('net_tag' + i, b => { b.group('net_tag' + i, { double: true, rough: 0.5, em: [...NET_TAGCOLS[i], 1.4] }); const c = NET_TAGCOLS[i], k = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
      // a monkey face in spray paint: head, ears, muzzle, eyes, and a drip or two
      const disc = (cx, cy, r, col, z) => { const N = 18; for (let j = 0; j < N; j++) { const a0 = j / N * TAU, a1 = (j + 1) / N * TAU; b.tri(b.vert([cx, cy, z], [0, 0, 1], col), b.vert([cx + Math.cos(a0) * r, cy + Math.sin(a0) * r, z], [0, 0, 1], col), b.vert([cx + Math.cos(a1) * r, cy + Math.sin(a1) * r, z], [0, 0, 1], col)); } };
      disc(0, 0, 0.55, c, 0); disc(-0.55, 0.12, 0.22, c, 0); disc(0.55, 0.12, 0.22, c, 0); disc(0, -0.18, 0.3, [1, 0.95, 0.85], 0.005); disc(-0.2, 0.15, 0.08, k, 0.01); disc(0.2, 0.15, 0.08, k, 0.01);
      OB.box(b, -0.3, -0.95, 0, -0.26, -0.45, 0.004, c); OB.box(b, 0.18, -0.8, 0, 0.22, -0.45, 0.004, c); });
    mk('net_cash', b => { b.group('net_cash', { rough: 0.6, em: [0.3, 1, 0.4, 0.4] }); OB.box(b, -0.28, 0, -0.14, 0.28, 0.16, 0.14, [0.35, 0.75, 0.35]); b.group('net_band', { rough: 0.5 }); OB.box(b, -0.06, -0.005, -0.145, 0.06, 0.165, 0.145, [0.95, 0.85, 0.3]); });
    mk('net_star', b => { b.group('net_star', { rough: 0.3, em: [1, 0.9, 0.3, 2] }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU, a2 = a + TAU / 10, a3 = a - TAU / 10; b.tri(b.vert([0, 0, 0], [0, 0, 1], [1, 0.9, 0.3]), b.vert([Math.sin(a3) * 0.06, Math.cos(a3) * 0.06, 0], [0, 0, 1], [1, 0.9, 0.3]), b.vert([Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0], [0, 0, 1], [1, 0.9, 0.3]));
        b.tri(b.vert([0, 0, 0], [0, 0, 1], [1, 0.9, 0.3]), b.vert([Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0], [0, 0, 1], [1, 0.9, 0.3]), b.vert([Math.sin(a2) * 0.06, Math.cos(a2) * 0.06, 0], [0, 0, 1], [1, 0.9, 0.3])); } });
    for (const id of ['net_star']) W.meshes[id].double = true; }
  draw(R) { const g = this.g, W = g.W, eye = g.cam.eye, t = g.time, inside = g.interiors && g.interiors.inside; if (inside || !eye) return;
    const far = (x, z, d) => (x - eye[0]) ** 2 + (z - eye[2]) ** 2 > d * d;
    for (const q of this.pings) if (!far(q.x, q.z, 900)) { const ci = Math.max(0, NET_COLORS.indexOf(String(q.col).toLowerCase())), m = W.meshes['net_beam' + (ci || 3)]; R.push(m, M4.trs([q.x, q.y, q.z], t, Math.min(1, q.t / 1.5)), null, null, 1); }
    const tags = this.myTags.map(q => [q.x, q.y, q.z, q.yaw, q.c]); for (const r of this.remotes()) { const gt = r.last.x && r.last.x.gt; if (Array.isArray(gt)) for (const q of gt.slice(0, 6)) if (netPos(q)) tags.push(q); }
    for (const q of tags) if (!far(q[0], q[2], 200)) { const m = W.meshes['net_tag' + ((+q[4] | 0) % NET_TAGCOLS.length)]; if (m) R.push(m, M4.trs([q[0], q[1], q[2]], +q[3] || 0, 0.9), null, null, 1); }
    const drops = this.myDrops.map(d => [d.x, d.y, d.z]); for (const r of this.remotes()) { const dr = r.last.x && r.last.x.dr; if (Array.isArray(dr)) for (const d of dr.slice(0, 6)) if (Array.isArray(d) && netPos(d.slice(1))) drops.push(d.slice(1)); }
    for (const d of drops) if (!far(d[0], d[2], 150)) R.push(W.meshes.net_cash, M4.trs([d[0], d[1] + 0.35 + Math.sin(t * 3 + d[0]) * 0.08, d[2]], t * 1.5 + d[2], 1.4), null, null, 3);
    for (const r of this.remotes()) { const x = r.last.x || {}, q = r.p.pos; if (far(q[0], q[2], 120)) continue;
      if ((r.last.a & 16) || x.cap) for (let i = 0; i < 3; i++) { const a = t * 3 + i * TAU / 3; R.push(W.meshes.net_star, M4.trs([q[0] + Math.sin(a) * 0.45, q[1] + 1.75, q[2] + Math.cos(a) * 0.45], -g.cam.yaw, 1), null, null, 1); }
      if (x.nb && r.car && W.meshes.air_burn && this.cfg.effects) { const v = r.car, f = v.fwd; R.push(W.meshes.air_burn, M4.trs([v.pos[0] - f[0] * (v.spec.len + 0.2), v.pos[1] + 0.55, v.pos[2] - f[2] * (v.spec.len + 0.2)], v.yaw, 0.6), null, null, 1); } }
    if (this.games) this.games.draw(R); }
  markers() { const out = []; for (const q of this.pings) out.push({ x: q.x, z: q.z, col: q.col, icon: '⌖', label: q.who + ': ping', big: true });
    for (const r of this.remotes()) { const x = r.last.x || {}; if (x.tx) out.push({ x: r.p.pos[0], z: r.p.pos[2], col: '#ffd447', icon: '🚕', label: r.name() + ' needs a ride', big: true });
      const dr = x.dr; if (Array.isArray(dr)) for (const d of dr.slice(0, 6)) if (Array.isArray(d) && netPos(d.slice(1))) out.push({ x: d[1], z: d[3], col: '#5aff8a', icon: '$', label: `$${netNum(d[4], 0, 1000, 0)} dropped by ${r.name()}` }); }
    if (this.games) out.push(...this.games.markers()); return out; }
}

// ---------------------------------------------------------------- hooks into online.js and the rest of the game
{
  const O = Online.prototype, RP = RemotePlayer.prototype;
  const plus = on => on.plus || (on.g.player ? (on.plus = new OnlinePlus(on), on.games = on.plus.games = typeof NetGames === 'function' ? new NetGames(on.plus) : null, on.plus) : null);
  const _state = O.state; O.state = function () { const s = _state.call(this), P = plus(this); if (P) Object.assign(s, P.statePatch()); return s; };
  const _events = O.events;
  O.events = function (r, pr) { const P = plus(this);
    // slaps inside a slap game (sumo, duel, bounty) land even with PvP switched off; crewmates never slap each other
    if (P && Array.isArray(pr.hit) && pr.hit[0] !== r.seen.hit && pr.hit[1] === this.myPeer) { const ok = P.games && P.games.slapsWith(r), crew = P.inCrew(r);
      if (ok || crew) { r.seen.hit = pr.hit[0]; if (ok && !crew) P.games.takeSlap(r, pr.hit); } }
    // blocked players are ignored on the old channels too (chat, waves, slaps, tags); muted ones only lose their chat
    if (P && (P.isBlocked(r) || P.isMuted(r))) for (const k of P.isBlocked(r) ? ['say', 'em', 'hit', 'tag'] : ['say']) { const key = k === 'em' ? 'em' : k; if (Array.isArray(pr[k])) r.seen[key] = pr[k][0]; }
    _events.call(this, r, pr); if (P) P.events(r, pr); };
  const _update = O.update; O.update = function (dt) { _update.call(this, dt); const P = plus(this); if (P) P.update(dt, this.g.lastInput); };
  const _draw = O.draw; O.draw = function (R) { const P = plus(this), keep = []; if (P) for (const r of this.remotes.values()) if (P.isBlocked(r)) keep.push(r);
    if (P && keep.length) { const all = this.remotes; this.remotes = new Map([...all].filter(([, r]) => !keep.includes(r))); try { _draw.call(this, R); } finally { this.remotes = all; } } else _draw.call(this, R); if (P) P.draw(R); };
  const _markers = O.markers; O.markers = function () { const P = plus(this); let out = _markers.call(this); if (P) { out = out.filter(m => !this.remotes.size || ![...this.remotes.values()].some(r => P.isBlocked(r) && r.name() === m.label));
      for (const m of out) { const r = [...this.remotes.values()].find(q => q.name() === m.label); if (r) { m.dir = r.p.yaw; if (P.inCrew(r)) m.col = '#5aff8a'; if (P.games && P.games.hideMarker(r)) m.hide = true; } } out = out.filter(m => !m.hide); out.push(...P.markers()); } return out; };
  const _sendChat = O.sendChat; O.sendChat = function (text) { const P = plus(this); if (P && P.chatCommand(text)) return; _sendChat.call(this, text); };
  const _addChat = O.addChat; O.addChat = function (who, text) { _addChat.call(this, who, text); const P = plus(this); if (P) { (P.history || (P.history = [])).push({ who: cleanText(who, 40), text: cleanText(text, 160), t: Date.now() }); if (P.history.length > 80) P.history.shift(); } };
  // my melee: PvP as before, plus slap games; never a crewmate
  O.melee = function (p, rr) { const P = plus(this); let n = 0; for (const rm of this.remotes.values()) { if (!rm.last) continue; const slapGame = P && P.games && P.games.slapsWith(rm), crew = P && P.inCrew(rm); if (crew || (P && P.isBlocked(rm))) continue; if (!slapGame && !(this.opts.pvp && rm.last.pvp)) continue;
      const q = rm.p.pos, dx = q[0] - p.pos[0], dz = q[2] - p.pos[2], d = Math.hypot(dx, dz); if (d > rr + 0.4 || Math.abs(q[1] - p.pos[1]) > 1.8) continue; if ((dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1) < 0.2) continue;
      this.ev('hit', [rm.peer, +(dx / (d || 1)).toFixed(2), +(dz / (d || 1)).toFixed(2)]); this.g.combat.hitFx([q[0], q[1] + 1.2, q[2]]); this.g.audio.play('hit', 0.6); n++; if (P) { P.stats.slaps++; if (P.games) P.games.onSlap(rm); } break; } return n; };
  const _wave = O.wave; O.wave = function () { _wave.call(this); };
  // the remote monkey: emotes, riding in someone's seat, hidden if blocked or hiding in Hide & Seek
  RP.update = (function (_u) { return function (dt, now) { _u.call(this, dt, now); const P = this.on.plus; if (!P || !this.last) return; const x = this.last.x || {};
    // their emote is part of their state: shown while they're doing it (late joiners see it too)
    const em = x.em; if (Array.isArray(em) && typeof em[0] === 'string' && NET_EMOTES.some(q => q[0] === em[0]) && !this.p.vehicle) { if (!this.emo || this.emo.id !== em[0]) this.emo = { id: em[0], t: netNum(em[1], 0, 10, 0) }; else this.emo.t += dt; OnlinePlus.pose(this.p, this.emo.id, this.emo.t, dt); }
    else if (this.emo && (this.emo.t += dt) > 0.6) this.emo = null;
    if (Array.isArray(x.rd) && typeof x.rd[0] === 'string') { const host = x.rd[0] === this.on.myPeer ? this.g.player.vehicle : (this.on.remotes.get(x.rd[0]) || {}).car; if (host && host.alive) { const P2 = this.p, s = P.seatFor(host);
        P2.pos = [...host.pos]; P2.yaw = host.yaw; const proxy = { spec: Object.assign({}, host.spec, { seatX: s.x, seatY: s.y, seatZ: s.z, wheels: host.spec.wheels || [] }), steer: 0, slopeP: host.slopeP, slopeR: host.slopeR, pitch: host.pitch || 0, roll: host.roll || 0 }; P2.vehicle = proxy; try { P2.animate(dt, {}); } finally { P2.vehicle = null; } this.riding = true; } } else this.riding = false; }; })(RP.update);
  // adaptive smoothing: draw each player as far in the past as their update rhythm needs (less jerky on slow links)
  RP.push = (function (_p) { return function (pr, t) { const n = this.samples.length, last = n ? this.samples[n - 1].t : 0; _p.call(this, pr, t); this.lastT = Date.now(); if (n && t > last) { const iv = clamp((t - last) / 1000, 0.02, 1); this.iv = this.iv ? this.iv * 0.85 + iv * 0.15 : iv; } }; })(RP.push);
  RP.sample = (function (_s) { return function (now) { if (!this.iv) return _s.call(this, now); const shift = (clamp(this.iv * 1.6, 0.12, 0.4) - NET_DELAY) * 1000; return _s.call(this, now - shift); }; })(RP.sample);
  // my monkey: emotes over its animation; sitting in someone's seat instead of walking while riding
  const PU = Player.prototype.update; Player.prototype.update = function (dt, input, ...rest) { const g = this.game, P = g && g.online && g.online.plus;
    if (P && this === g.player && P.ride) { P.rideTick(this, dt); return; } PU.call(this, dt, input, ...rest); if (P && this === g.player && P.emo) OnlinePlus.pose(this, P.emo.id, P.emo.t, dt); };
  // riding as a passenger: V next to a friend's car (if they leave seats open) puts you in it
  const _try = Vehicles.prototype.tryEnter; Vehicles.prototype.tryEnter = function () { const g = this.g, p = g.player, P = g.online && g.online.plus;
    if (P) { let best = null, bd = 2.6; for (const r of P.remotes()) { if (!P.canRide(r)) continue; const v = r.car, d = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]) - v.spec.len; if (d < bd && Math.abs(v.pos[1] - p.pos[1]) < 3) { bd = d; best = r; } }
      if (best) { let local = 99; for (const v of this.list) if (v.alive && !v.remote && !v.wrecked) local = Math.min(local, Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]) - v.spec.len); if (bd <= local) { P.startRide(best); return; } } }
    return _try.call(this); };
  // explosions and slingshot shots show up on everyone's screen
  const _boom = Combat.prototype.boom; Combat.prototype.boom = function (pos, size) { _boom.call(this, pos, size); const P = this.g.online && this.g.online.plus; if (P && !this.netBoom) P.send('boom', +pos[0].toFixed(1), +pos[1].toFixed(1), +pos[2].toFixed(1), +(+size || 1).toFixed(2)); };
  const _fire = Combat.prototype.fire; Combat.prototype.fire = function (p, type) { const n = this.projs.length; _fire.call(this, p, type); const P = this.g.online && this.g.online.plus; const pr = this.projs[this.projs.length - 1];
    if (P && this.projs.length > n && pr && pr.owner === 'player') P.send('shot', ...pr.pos.map(v => +v.toFixed(2)), ...pr.vel.map(v => +v.toFixed(2)), pr.kind); };
  // the crew bonus: a heist or bank job pays 25% more with a crewmate close by
  const _earn = Systems.prototype.earn; Systems.prototype.earn = function (n, why) { const P = this.g.online && this.g.online.plus;
    if (P && n > 0 && /heist|bank|vault|score|robbery|loot/i.test(why || '') && P.remotes().some(r => P.inCrew(r) && P.near(r, 90))) { n = Math.round(n * 1.25); why = (why ? why + ' · ' : '') + 'CREW BONUS +25%'; } return _earn.call(this, n, why); };
}
