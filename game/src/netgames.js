// ============================================================================ netgames.js
// Online games. Whoever starts a game hosts it: its state (phase, time left, scores, the route, the ball, the bananas)
// rides in the host's presence as `gm`; every player who joins keeps their own progress in `gp` and says which game
// they're in with `gj`. The host reads everyone's progress, decides when it's over and publishes the results; each
// page then pays its own winner. Moves that the host must settle (grab a banana, kick the ball, find a hider, vote)
// go through the event list (online2.js). If the host leaves, the game ends.
'use strict';

const NET_ROUTES = {
  downtown: { name: 'Downtown Loop', kind: 'car', veh: 'sports', start: [0, -150], cps: [[0, -60], [120, -60], [120, 120], [-120, 120], [-120, -120], [0, -120], [0, -160]], r: 12, time: 150 },
  rally: { name: 'Mt. Primate Rally', kind: 'car', veh: 'jeep', start: [-1345, 162], cps: [[-1300, 112], [-1380, 40], [-1440, -40], [-1470, -120], [-1424, -186], [-1466, -236], [-1480, -284]], r: 13, time: 150 },
  coast: { name: 'Banana Bay Coast Road', kind: 'car', veh: 'buggy', start: [-470, 261], cps: null, r: 14, time: 200 },
  highway: { name: 'Highway Sprint', kind: 'car', veh: 'muscle', start: [282, 191.5], cps: [[400, 191.5], [560, 181], [760, 181], [960, 181], [1160, 181]], r: 15, time: 120, deck: 1 },
  air: { name: 'Sky Rings', kind: 'air', veh: 'hoverbike', start: [560, 272], cps: [[700, 22, 272], [520, 38, 200], [330, 60, 80], [140, 80, -40], [-60, 70, 20], [-90, 55, 170], [110, 45, 240], [380, 32, 270], [600, 18, 300]], r: 9, time: 180 },
  water: { name: 'Coconut Cay Regatta', kind: 'water', veh: 'speedboat', start: [540, 425], cps: [[640, 440], [760, 470], [790, 560], [700, 630], [585, 600], [545, 470]], r: 13, time: 150 },
  foot: { name: 'Downtown Dash (on foot)', kind: 'foot', start: [0, -100], cps: [[0, -40], [60, -40], [60, 20], [0, 20], [-60, 20], [-60, -40], [0, -100]], r: 6, time: 150 },
  waypoint: { name: 'Race to the Waypoint', kind: 'any', time: 240 },
};
const NET_MODES = {
  race: { name: 'Race', icon: '🏁', min: 1, desc: 'Checkpoints, a start grid and a podium. Pick a route; everyone gets the same vehicle.' },
  hunt: { name: 'Banana Hunt', icon: '🍌', min: 1, dur: 120, desc: 'Golden bananas rain down around the host. Grab the most in two minutes.' },
  hill: { name: 'King of the Hill', icon: '👑', min: 2, dur: 150, slaps: 1, desc: 'Hold the ring on your own to score. Slaps are on: push them out.' },
  hide: { name: 'Hide & Seek', icon: '🙈', min: 2, dur: 210, desc: 'One seeker counts to 30 while everyone hides. Found hiders join the hunt.' },
  ball: { name: 'Monkey Ball', icon: '⚽', min: 2, dur: 180, desc: 'Red vs blue on the airfield runway. Run (or drive) into the ball to kick it.' },
  derby: { name: 'Demolition Derby', icon: '💥', min: 2, dur: 180, desc: 'Muscle cars on the airfield. Last car running wins; leave the platform and you\'re out.' },
  sumo: { name: 'Sumo Slap-off', icon: '🦍', min: 2, dur: 120, slaps: 1, desc: 'Slap everyone off the helipad. Last monkey on it wins.' },
  duel: { name: 'Slap Duel', icon: '🤚', min: 2, max: 2, dur: 120, slaps: 1, desc: 'One on one. First to land three slaps.' },
  bounty: { name: 'Bounty', icon: '🎯', min: 1, dur: 180, desc: 'Put $500 on a player. Hunters who land three slaps collect; if they survive, they get half.' },
  stunt: { name: 'Stunt Challenge', icon: '🤸', min: 1, dur: 120, desc: 'Longest air time in any vehicle wins. Find a ramp.' },
  follow: { name: 'Follow the Leader', icon: '🐒', min: 2, dur: 150, desc: 'The host leads; stay within 12 m of them to score.' },
  peel: { name: 'Peel Fight', icon: '🎯', min: 2, dur: 150, desc: 'Slingshots out: every hit on another player scores.' },
  vote: { name: 'Vote for the next game', icon: '🗳', min: 1, dur: 20, desc: 'Everyone picks one of three games; the winner starts right after.' },
};
const NET_VOTABLE = ['hunt', 'hill', 'hide', 'ball', 'derby', 'sumo', 'peel', 'follow', 'race:downtown', 'race:air', 'race:water', 'race:foot', 'race:highway'];
const netEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const netSXZ = (x, y, z, r) => { const m = M4.trs([x, y, z], 0, 1); m[0] *= r; m[1] *= r; m[2] *= r; m[8] *= r; m[9] *= r; m[10] *= r; return m; };
const netFmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m ? `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}` : s.toFixed(1); };

class NetGames {
  constructor(P) { this.P = P; this.on = P.on; this.g = P.g; this.host = null; this.cur = null; this.gp = {}; this.lastPh = null; this.runT = 0; this.results = null; this.pend = {}; this.kickCd = 0; this.myVote = -1; this.spawned = []; this.buildMeshes(); }
  me() { return this.on.myPeer || 'me'; }
  // ---------------------------------------------------------------- presence
  statePatch() { const H = this.host, r1 = x => Math.round(x * 10) / 10;
    const gm = H ? { id: H.id, k: H.k, ph: H.ph, tl: r1(this.timeLeft(H)), d: H.d, sc: H.sc, w: H.w || 0, pl: this.players().slice(0, 12), nm: H.nm } : 0;
    return { gm, gj: this.cur ? [this.cur.id, this.cur.host] : 0, gp: this.cur ? this.gp : 0 }; }
  oops(e, where) { const k = 'netgame ' + where + ': ' + (e && e.message), E = this.g.errs; if (E && !E.has(k)) { E.set(k, 1); console.warn(k, e && e.stack); } }
  timeLeft(H) { return H.ph === 'lobby' ? Math.max(0, 60 - H.t) : H.ph === 'count' ? Math.max(0, 5 - H.t) : H.ph === 'run' ? Math.max(0, H.dur - H.t) : Math.max(0, 9 - H.t); }
  // the host's list of players: me plus everyone whose presence says they're in this game
  players() { const H = this.host; if (!H) return []; const out = [this.me()]; for (const r of this.P.remotes()) { const gj = r.last.gj; if (Array.isArray(gj) && gj[0] === H.id && out.length < 12) out.push(r.peer); } return out; }
  // what I see of the game I'm in (as host or player)
  view() { const now = Date.now(); if (this.host) { const H = this.host; return { id: H.id, k: H.k, ph: H.ph, tl: this.timeLeft(H), d: H.d, sc: H.sc, w: H.w, pl: this.players(), hostPeer: this.me(), isHost: true, nm: H.nm }; }
    if (!this.cur) return null; const r = this.on.remotes.get(this.cur.host), gm = r && r.last && r.last.gm;
    if (!gm || gm.id !== this.cur.id || typeof gm.k !== 'string' || !NET_MODES[gm.k]) { if (this.cur.seen) this.P.toast('The game ended (the host left or closed it).'); this.cleanup(); this.cur = null; return null; }
    this.cur.seen = true; const age = r.lastT ? (now - r.lastT) / 1000 : 0; return { id: gm.id, k: gm.k, ph: String(gm.ph), tl: Math.max(0, netNum(gm.tl, 0, 9999, 0) - age), d: gm.d || {}, sc: gm.sc || {}, w: gm.w, pl: Array.isArray(gm.pl) ? gm.pl.filter(q => typeof q === 'string') : [], hostPeer: r.peer, isHost: false, hr: r, nm: cleanText(gm.nm, 40) }; }
  // everyone's progress in my game: [{peer, name, gp, r}]
  roster(V) { const out = []; for (const peer of V.pl) { if (peer === this.me()) out.push({ peer, name: 'You', gp: this.gp, me: true }); else { const r = this.on.remotes.get(peer); if (r && r.last) out.push({ peer, name: r.name(), gp: (r.last.gj && r.last.gj[0] === V.id && r.last.gp) || {}, r }); } } return out; }
  posOf(peer) { if (peer === this.me()) return this.g.player.pos; const r = this.on.remotes.get(peer); return r ? r.p.pos : null; }
  nameOf(peer) { if (peer === this.me()) return 'You'; const r = this.on.remotes.get(peer); return r ? r.name() : 'Someone'; }
  // games anyone around is hosting (for the lobby list and for bounties on me)
  openGames() { const out = []; for (const r of this.P.remotes()) { const gm = r.last.gm; if (gm && typeof gm.id === 'string' && NET_MODES[gm.k]) out.push({ r, gm }); } return out; }

  // ---------------------------------------------------------------- hosting, joining, leaving
  hostGame(k, params) { const g = this.g, M = NET_MODES[k]; if (!M) return; if (this.on.status !== 'online' && M.min > 1) { this.P.toast('That game needs other players online.'); return; } if (this.host || this.cur) this.leave(true);
    const id = 'g' + Math.random().toString(36).slice(2, 8), H = { id, k, ph: 'lobby', t: 0, dur: M.dur || 120, d: {}, sc: {}, nm: M.name, params: params || {} };
    if (k === 'race') { const ro = this.buildRoute(params && params.route || 'downtown'); if (!ro) return; H.d = ro; H.dur = ro.time; H.nm = 'Race · ' + ro.nm; }
    if (k === 'bounty') { const t = params && params.target && this.on.remotes.get(params.target); if (!t) { this.P.toast('Pick a player to put the bounty on (O → Players).'); return; } if ((g.systems.cash || 0) < 500) { this.P.toast('A bounty costs $500.'); return; }
      g.systems.cash -= 500; H.d = { tg: t.peer, amt: 500, tn: t.name() }; H.nm = 'Bounty on ' + t.name(); H.escrow = 500; }
    if (k === 'duel') { const t = params && params.target && this.on.remotes.get(params.target); if (!t) { this.P.toast('Pick who to duel (O → Players).'); return; } H.d = { op: t.peer }; H.nm = 'Slap duel vs ' + t.name(); }
    if (k === 'vote') { const pool = NET_VOTABLE.slice().sort(() => Math.random() - 0.5); H.d = { opts: pool.slice(0, 3), v: [0, 0, 0] }; H.votes = {}; }
    this.host = H; this.cur = { id, host: this.me(), seen: true }; this.gp = {}; this.lastPh = null; this.P.stats.hosted = (this.P.stats.hosted || 0) + 1; this.P.ach('net_host');
    const target = k === 'duel' ? H.d.op : k === 'bounty' ? '*' : '*'; this.P.send('inv', target, id, H.nm); this.P.toast(`Hosting ${H.nm}. Others get an invite; press Start in O → Games when ready.`);
    if (k === 'bounty') this.P.send('feed', `put a $500 bounty on ${H.d.tn}!`); this.P.addFeed(`You started ${H.nm}`); }
  join(id, hostPeer) { const r = this.on.remotes.get(hostPeer), gm = r && r.last && r.last.gm; if (!gm || gm.id !== id) { this.P.toast('That game is gone.'); return; } if (gm.ph === 'end') { this.P.toast('That game just finished.'); return; }
    const M = NET_MODES[gm.k]; if (M.max && Array.isArray(gm.pl) && gm.pl.length >= M.max) { this.P.toast('That game is full.'); return; }
    if (gm.k === 'duel' && gm.d && gm.d.op !== this.me()) { this.P.toast('That duel is for someone else.'); return; } if (gm.k === 'bounty' && gm.d && gm.d.tg === this.me()) { this.P.toast("You can't hunt yourself. Run!"); return; }
    if (this.host) this.leave(true); this.cur = { id, host: hostPeer }; this.gp = {}; this.lastPh = null; this.P.toast(`Joined ${cleanText(gm.nm, 40)}. ${gm.ph === 'lobby' ? 'Waiting for the host to start.' : ''}`); this.g.audio.play('uiopen'); }
  leave(quiet) { const H = this.host; if (H && H.escrow && H.ph !== 'end') { this.g.systems.cash += H.escrow; if (!quiet) this.P.toast('Bounty cancelled: your $500 is back.'); } this.cleanup(); this.host = null; this.cur = null; this.gp = {}; this.results = null; if (!quiet) this.P.toast('Left the game.'); }
  start() { const H = this.host; if (!H || H.ph !== 'lobby') return; const M = NET_MODES[H.k], n = this.players().length; if (n < M.min) { this.P.toast(`${M.name} needs at least ${M.min} players (${n} now).`); return; } this.go('count'); }
  go(ph) { const H = this.host; H.ph = ph; H.t = 0; }
  cleanup() { const g = this.g; for (const v of this.spawned) if (v.alive && g.player.vehicle !== v) { v.alive = false; if (v.col) { v.col.active = false; g.W.hashRemove(v.col); } } g.vehicles.list = g.vehicles.list.filter(v => v.alive || !this.spawned.includes(v)); this.spawned = []; this.lastPh = null; }

  // ---------------------------------------------------------------- per frame
  update(dt, input) { const g = this.g; this.kickCd -= dt; if (this.host) this.hostTick(dt); const V = this.view();
    if (!V) { this.lastPh = null; return; }
    if (V.ph !== this.lastPh) { this.phaseChanged(V, this.lastPh); this.lastPh = V.ph; }
    if (V.ph === 'run') this.runT += dt; const fn = this['tick_' + V.k]; if (fn && (V.ph === 'run' || V.ph === 'count')) { try { fn.call(this, V, dt, input); } catch (e) { this.oops(e, 'tick_' + V.k); } }
    if (V.ph === 'count' && this.hold) this.holdStill();
    if (V.ph === 'end' && V.isHost === false && !this.results) this.showResults(V); }
  phaseChanged(V, prev) { const g = this.g, p = g.player;
    if (V.ph === 'count') { this.runT = 0; this.gp = {}; this.results = null; const S = g.systems; S.heat = 0; S.captureLevel = 0; p.capture = 0; if (p.lassoed) { p.lassoed.lasso = null; p.lassoed = null; }
      const idx = Math.max(0, V.pl.indexOf(this.me())); try { this['place_' + V.k] && this['place_' + V.k](V, idx); } catch (e) { this.oops(e, 'place_' + V.k); } g.audio.play('alert'); this.P.toast(`${V.nm || NET_MODES[V.k].name}: starting in 5…`); }
    if (V.ph === 'run') { this.runT = 0; this.hold = null; g.audio.play('levelup'); this.P.toast('GO!'); }
    if (V.ph === 'end') { this.showResults(V); } }
  holdStill() { const H = this.hold, g = this.g, p = g.player; if (!H) return; const v = p.vehicle; if (v) { v.pos = [...H.pos]; v.yaw = H.yaw; v.vel = [0, 0]; v.speed = v.speedOut = 0; v.vy = 0; if (v.as) v.as = 0; v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); p.pos = [...v.pos]; } else { p.pos = [H.pos[0], Math.max(p.pos[1], H.pos[1]), H.pos[2]]; p.vel[0] = p.vel[2] = 0; } }
  hostTick(dt) { const H = this.host, M = NET_MODES[H.k]; H.t += dt;
    if (H.ph === 'lobby') { if (H.t > 60 && this.players().length >= M.min) this.go('count'); else if (H.t > 60) { this.P.toast(`Nobody joined ${H.nm}. Closed it.`); this.leave(true); } }
    else if (H.ph === 'count') { if (H.t >= 5) this.go('run'); }
    else if (H.ph === 'run') { const fn = this['host_' + H.k]; if (fn) { try { fn.call(this, H, dt); } catch (e) { this.oops(e, 'host_' + H.k); } } this.scoreFromProgress(H); if (H.t >= H.dur || (this['done_' + H.k] && this['done_' + H.k](H))) this.finish(); }
    else if (H.ph === 'end') { if (H.t >= 9) { this.cleanup(); this.host = null; this.cur = null; } } }
  // the host turns everyone's reported progress into scores
  scoreFromProgress(H) { const V = this.view(), ro = this.roster(V), k = H.k;
    for (const q of ro) { const gp = q.gp || {}; if (k === 'race') H.sc[q.peer] = gp.fin ? 10000 - gp.fin : (netNum(gp.i, 0, 99, 0) * 100 - netNum(gp.dn, 0, 99, 99) / 10);
      else if (k === 'hill') H.sc[q.peer] = Math.round(netNum(gp.h, 0, 999, 0) * 10) / 10; else if (k === 'stunt') H.sc[q.peer] = Math.round(netNum(gp.b, 0, 99, 0) * 10) / 10;
      else if (k === 'follow' && q.peer !== this.me()) H.sc[q.peer] = Math.round(netNum(gp.s, 0, 999, 0) * 10) / 10; else if (k === 'peel' || k === 'duel') H.sc[q.peer] = netNum(gp.hits, 0, 99, 0);
      else if (k === 'bounty' && q.peer !== H.d.tg) H.sc[q.peer] = netNum(gp.hits, 0, 99, 0);
      else if ((k === 'derby' || k === 'sumo') && gp.out && !(H.outAt || (H.outAt = {}))[q.peer]) H.outAt[q.peer] = H.t; } }
  finish() { const H = this.host, V = this.view(), ro = this.roster(V), k = H.k; let rank;
    if (k === 'race') rank = ro.slice().sort((a, b) => (H.sc[b.peer] || 0) - (H.sc[a.peer] || 0)).map(q => ({ p: q.peer, s: q.gp.fin ? netFmt(q.gp.fin) : 'DNF' }));
    else if (k === 'derby' || k === 'sumo') { const O = H.outAt || {}; rank = ro.slice().sort((a, b) => (O[a.peer] == null ? 1e9 : O[a.peer]) < (O[b.peer] == null ? 1e9 : O[b.peer]) ? 1 : -1).map(q => ({ p: q.peer, s: O[q.peer] == null ? 'survived' : 'out at ' + netFmt(O[q.peer]) })); }
    else if (k === 'hide') { const f = H.d.fAt || {}, s0 = H.d.sk0 || [], fi = H.finds || {}, val = q => s0.includes(q.peer) ? (fi[q.peer] || 0) * 50 : f[q.peer] == null ? 10000 : f[q.peer];
      rank = ro.slice().sort((a, b) => val(b) - val(a)).map(q => ({ p: q.peer, s: s0.includes(q.peer) ? 'seeker · ' + (fi[q.peer] || 0) + ' found' : f[q.peer] == null ? 'never found!' : 'found at ' + netFmt(f[q.peer]) })); }
    else if (k === 'ball') { const s = H.d.s || [0, 0], win = s[0] > s[1] ? 0 : s[1] > s[0] ? 1 : -1; rank = ro.slice().sort((a, b) => (this.team(V, b.peer) === win ? 1 : 0) - (this.team(V, a.peer) === win ? 1 : 0) || (H.sc[b.peer] || 0) - (H.sc[a.peer] || 0)).map(q => ({ p: q.peer, s: (this.team(V, q.peer) ? 'BLUE' : 'RED') + ' · ' + (H.sc[q.peer] || 0) + ' goals' })); H.draw = win < 0; }
    else if (k === 'bounty') { const tg = H.d.tg, hunters = ro.filter(q => q.peer !== tg).sort((a, b) => (H.sc[b.peer] || 0) - (H.sc[a.peer] || 0)), won = hunters[0] && (H.sc[hunters[0].peer] || 0) >= 3;
      rank = won ? hunters.map(q => ({ p: q.peer, s: (H.sc[q.peer] || 0) + ' hits' })) : [{ p: tg, s: 'survived the bounty' }, ...hunters.map(q => ({ p: q.peer, s: (H.sc[q.peer] || 0) + ' hits' }))];
      const gone = !this.on.remotes.get(tg), pay = won ? hunters[0].peer : gone ? this.me() : tg, amt = won || gone ? H.d.amt : Math.round(H.d.amt / 2); H.escrow = 0; if (pay === this.me()) { this.g.systems.earn(amt, 'bounty'); } else this.P.send('prize', pay, H.id, amt); if (won) this.P.send('feed', `'s bounty was collected by ${this.nameOf(pay)}`); }
    else if (k === 'vote') { const v = H.d.v, best = v.indexOf(Math.max(...v)); rank = H.d.opts.map((o, i) => ({ p: 'opt' + i, s: v[i] + ' votes', label: this.optName(o) })).sort((a, b) => parseInt(b.s) - parseInt(a.s)); H.next = H.d.opts[best]; }
    else rank = (k === 'follow' ? ro.filter(q => q.peer !== this.me()) : ro).slice().sort((a, b) => (H.sc[b.peer] || 0) - (H.sc[a.peer] || 0)).map(q => ({ p: q.peer, s: (H.sc[q.peer] || 0) + (k === 'hunt' ? ' 🍌' : k === 'hill' ? ' s held' : k === 'stunt' ? ' s air' : k === 'follow' ? ' s close' : ' hits') }));
    if (k === 'follow') rank.push({ p: this.me(), s: 'leader' });
    H.w = rank.slice(0, 10); H.n = ro.length; this.go('end');
    if (k === 'vote' && H.next) { const players = this.players().filter(q => q !== this.me()), next = H.next; setTimeout(() => { const [kk, route] = next.split(':'); this.hostGame(kk, route ? { route } : {}); if (this.host) { this.P.send('inv', '*', this.host.id, this.host.nm, 1, players.join(',')); setTimeout(() => this.host && this.host.ph === 'lobby' && this.start(), 6000); } }, 3000); } }
  optName(o) { const [k, route] = String(o).split(':'); return route && NET_ROUTES[route] ? 'Race · ' + NET_ROUTES[route].name : (NET_MODES[k] || {}).name || k; }
  team(V, peer) { return Math.max(0, V.pl.indexOf(peer)) % 2; }
  showResults(V) { if (this.results === V.id) return; this.results = V.id; const g = this.g, w = Array.isArray(V.w) ? V.w : [], mine = w.findIndex(q => q && q.p === this.me()), n = Math.max(V.pl.length, w.length), k = V.k;
    if (k !== 'vote' && mine >= 0) { this.P.stats.games++; this.P.stats.kinds[k] = (this.P.stats.kinds[k] || 0) + 1;
      const scored = !/^(hunt|hill|stunt|peel|duel|follow)$/.test(k) || parseFloat(w[mine].s) > 0, solo = n < 2, first = scored && mine === 0 && !(k === 'ball' && V.d && V.d.s && V.d.s[0] === V.d.s[1]), ballWin = k === 'ball' && V.d && V.d.s && V.d.s[this.team(V, this.me())] > V.d.s[1 - this.team(V, this.me())];
      if ((first && !solo) || ballWin) { this.P.stats.wins++; if (k === 'race') this.P.stats.raceWins++; this.P.ach({ race: 'net_race', hunt: 'net_hunt', hill: 'net_hill', hide: 'net_hide', derby: 'net_derby', sumo: 'net_sumo', duel: 'net_duel', bounty: 'net_bounty', peel: 'net_peel' }[k]); }
      const prize = !scored ? 50 : k === 'ball' ? (ballWin ? 600 : V.d && V.d.s && V.d.s[0] === V.d.s[1] ? 200 : 100) : solo ? (first ? 150 : 0) : [750, 400, 200][mine] || 50; if (prize && k !== 'bounty') g.systems.earn(prize, `${V.nm || NET_MODES[k].name} · ${solo ? 'finished' : ['1st', '2nd', '3rd'][mine] || 'played'}`);
      if (k === 'race' && this.gp.fin && V.d && V.d.ro) { const b = this.P.stats.best, key = V.d.ro; if (!b[key] || this.gp.fin < b[key]) { b[key] = +this.gp.fin.toFixed(2); this.P.toast(`New personal best on ${V.d.nm}: ${netFmt(this.gp.fin)}`); } } }
    this.resultV = { V, t: 9 }; this.P.addFeed(`${V.nm || NET_MODES[k].name}: ${w[0] ? (w[0].label || this.nameOf(w[0].p)) : 'nobody'} ${k === 'vote' ? 'wins the vote' : 'wins'}`); this.cleanup(); }

  // ---------------------------------------------------------------- events the host settles
  handle(r, type, a) { const g = this.g, me = this.me(), H = this.host;
    if (type === 'inv') { const to = a[0]; if (to !== '*' && to !== me) return; const id = a[1], nm = cleanText(a[2], 50); if (typeof id !== 'string') return;
      if (a[3] && typeof a[4] === 'string' && a[4].split(',').includes(me)) { this.join(id, r.peer); return; }          // a vote I took part in picked this game: join it
      const gm0 = r.last.gm; if (gm0 && gm0.id === id && gm0.k === 'bounty' && gm0.d && gm0.d.tg === me) { this.P.toast(`🎯 ${r.name()} put a $${netNum(gm0.d.amt, 0, 1000, 500)} bounty on YOU. Watch your back!`); this.g.audio.play('alert'); return; }
      if (this.cur && this.cur.id !== id) return; this.P.prompt(`🎮 ${r.name()} invites you to ${nm}`, 'Join', () => this.join(id, r.peer)); return; }
    if (type === 'prize') { if (a[0] !== me) return; const amt = Math.round(netNum(a[2], 0, 1000, 0)); const gm = r.last.gm; if (!amt || !gm || gm.id !== a[1] || gm.k !== 'bounty') return; g.systems.earn(amt, 'bounty from ' + r.name()); if (gm.d && gm.d.tg !== me) { this.P.ach('net_bounty'); } return; }
    if (!H || a[0] !== H.id) return; const inGame = this.players().includes(r.peer);
    if (type === 'bgrab' && inGame && H.k === 'hunt') { const i = (H.d.it || []).findIndex(q => q[0] === a[1]); if (i >= 0) { H.d.it.splice(i, 1); H.sc[r.peer] = (H.sc[r.peer] || 0) + 1; } }
    if (type === 'kick' && inGame && H.k === 'ball' && H.ball && !H.ball.pause) { const v = a.slice(1, 4).map(q => clamp(+q || 0, -40, 40)); H.ball.v = v; H.ball.last = r.peer; }
    if (type === 'found' && H.k === 'hide') this.found(H, a[1], r.peer);
    if (type === 'vote' && inGame && H.k === 'vote') { const i = +a[1]; if (i >= 0 && i < 3) { H.votes[r.peer] = i; H.d.v = [0, 0, 0]; for (const k in H.votes) H.d.v[H.votes[k]]++; } } }

  // ---------------------------------------------------------------- slaps and shots in games
  myGameWith(r) { const V = this.view(); if (!V || V.ph !== 'run') return null; return V.pl.includes(r.peer) ? V : null; }
  slapsWith(r) { const V = this.myGameWith(r); if (V && NET_MODES[V.k].slaps) return true; if (V && V.k === 'bounty' && (V.d.tg === r.peer)) return true;
    for (const { r: hr, gm } of this.openGames()) if (gm.k === 'bounty' && gm.ph === 'run' && gm.d && gm.d.tg === this.me() && Array.isArray(gm.pl) && gm.pl.includes(r.peer)) return true;          // hunters may slap me
    return false; }
  takeSlap(r, hit) { const g = this.g, p = g.player; if (p.vehicle) return; const dx = clamp(+hit[2] || 0, -1, 1), dz = clamp(+hit[3] || 0, -1, 1), V = this.myGameWith(r), k = V && V.k, f = k === 'sumo' ? 11 : 8;
    p.vel = [dx * f, 5.5, dz * f]; p.onGround = false; p.state = 'air'; p.stunT = 0.5; g.cam.shake = 0.3; g.audio.play('hit'); g.combat.hitFx([p.pos[0], p.pos[1] + 1.2, p.pos[2]]); this.P.toast(`${r.name()} slapped you!`); }
  onSlap(r) { const V = this.myGameWith(r) || this.bountyOn(r); if (!V) return; if (V.k === 'duel' || V.k === 'peel') this.gp.hits = (this.gp.hits || 0) + (V.k === 'duel' ? 1 : 0); if (V.k === 'bounty' && V.d.tg === r.peer) { this.gp.hits = (this.gp.hits || 0) + 1; this.P.toast(`Bounty hit ${this.gp.hits}/3`); } }
  bountyOn(r) { const V = this.view(); return V && V.k === 'bounty' && V.ph === 'run' && V.d.tg === r.peer ? V : null; }
  peelFight(r) { const V = this.myGameWith(r); return !!(V && V.k === 'peel'); }
  onShotHit(r) { const V = this.myGameWith(r); if (V && V.k === 'peel') this.gp.hits = (this.gp.hits || 0) + 1; }
  onShotTaken() { }
  hideMarker(r) { const V = this.view(); if (!V || V.k !== 'hide' || V.ph !== 'run') return false; const sk = V.d.sk || []; return sk.includes(this.me()) && !sk.includes(r.peer) && V.pl.includes(r.peer); }

  // ---------------------------------------------------------------- shared helpers
  tp(x, y, z, yaw) { const g = this.g, p = g.player; if (this.P.ride) this.P.stopRide(); if (p.vehicle) g.vehicles.exit(); p.pos = [x, y, z]; p.vel = [0, 0, 0]; p.yaw = yaw; p.state = 'air'; p.onGround = false; p.chute = false; g.cam.snap = true; this.hold = { pos: [x, y, z], yaw }; }
  spawnVeh(kind, x, z, yaw, y) { const g = this.g, sp = VEH[kind]; if (!sp) return null; const gy = y != null ? y : Math.max(terrainH(x, z), g.W.groundAt(x, z, terrainH(x, z) + 30, 0, []).y);
    const v = new Vehicle(g, sp.aid || 'car_' + kind, kind, [x, gy + 0.05, z], yaw, sp.paint ? null : [0.95, 0.75, 0.1, 0]); v.parked = false; v.locked = false; v.netGame = true; g.vehicles.list.push(v); this.spawned.push(v);
    const p = g.player; if (p.vehicle) g.vehicles.exit(); p.pos = [...v.pos]; g.vehicles.enter(v); this.hold = { pos: [...v.pos], yaw }; return v; }
  grid(start, yaw, idx) { const row = Math.floor(idx / 2), side = idx % 2 ? 1 : -1, f = [Math.sin(yaw), Math.cos(yaw)], r = [Math.cos(yaw), -Math.sin(yaw)]; return [start[0] - f[0] * row * 8 + r[0] * side * 3.2, start[1] - f[1] * row * 8 + r[1] * side * 3.2]; }
  ring(c, radius, idx, n) { const a = idx / Math.max(1, n) * TAU; return [c[0] + Math.sin(a) * radius, c[1] + Math.cos(a) * radius, a + Math.PI]; }

  // ================================================================ RACES
  buildRoute(id) { const g = this.g, W = g.W, R = NET_ROUTES[id]; if (!R) return null; const p = g.player;
    let cps, start;
    if (id === 'waypoint') { if (!g.waypoint) { this.P.toast('Set a waypoint on the map (M, click) first, then host the race.'); return null; } const w = g.waypoint; cps = [[w[0], terrainH(w[0], w[1]), w[1], 16]]; start = [p.pos[0], p.pos[2]]; }
    else { const src = id === 'coast' ? BAY_ROADS[0].slice(1).filter((q, i) => i % 1 === 0) : R.cps; start = R.start;
      cps = src.map(q => { let x = q[0], z = q.length > 2 ? q[2] : q[1], y = q.length > 2 ? q[1] : null;
        if (R.kind === 'air') { const below = Math.max(terrainH(x, z), W.groundAt(x, z, 400, 0, []).y); y = Math.max(y, below + 26); }
        else if (R.kind === 'water') y = W.waterLevelAt(x, z);
        else if (R.deck) y = W.groundAt(x, z, 30, 0, []).y; else y = terrainH(x, z);
        return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, R.r]; }); }
    const sy = Math.atan2(cps[0][0] - start[0], cps[0][2] - start[1]);
    return { ro: id, nm: R.name, kd: R.kind, vh: R.veh || '', cps, st: [Math.round(start[0] * 10) / 10, Math.round(start[1] * 10) / 10, Math.round(sy * 100) / 100], time: R.time }; }
  place_race(V, idx) { const d = V.d, g = this.g, st = d.st, [x, z] = this.grid([st[0], st[1]], st[2], idx);
    if (d.kd === 'foot' || d.kd === 'any') { const y = Math.max(terrainH(x, z), g.W.groundAt(x, z, terrainH(x, z) + 30, 0, []).y); if (d.kd === 'foot') this.tp(x, y + 0.2, z, st[2]); else if (!g.player.vehicle) this.tp(x, y + 0.2, z, st[2]); else this.hold = { pos: [...g.player.vehicle.pos], yaw: g.player.vehicle.yaw }; return; }
    const y = d.kd === 'water' ? g.W.seaY : null; this.spawnVeh(d.vh, x, z, st[2], y); }
  tick_race(V, dt) { const d = V.d, g = this.g, p = g.player, gp = this.gp, cps = d.cps || []; if (V.ph !== 'run' || gp.fin) return; gp.i = gp.i || 0; const c = cps[gp.i]; if (!c) return;
    if (d.kd === 'foot' && p.vehicle) { g.vehicles.exit(); this.P.toast('On foot only!'); }
    const pos = p.vehicle ? p.vehicle.pos : p.pos, dx = c[0] - pos[0], dz = c[2] - pos[2], dy = c[1] - pos[1], dist = d.kd === 'air' ? Math.hypot(dx, dy, dz) : Math.hypot(dx, dz); gp.dn = Math.round(dist * 10) / 10;
    if (dist < c[3] && (d.kd === 'air' || Math.abs(dy) < 7)) { gp.i++; g.audio.play(gp.i >= cps.length ? 'levelup' : 'ui'); if (gp.i >= cps.length) { gp.fin = Math.round(this.runT * 100) / 100; this.P.toast(`🏁 Finished in ${netFmt(gp.fin)}!`); } } }
  done_race(H) { const ro = this.roster(this.view()); const fins = ro.filter(q => q.gp && q.gp.fin); if (fins.length === ro.length && ro.length) return true; if (fins.length && !H.firstFin) H.firstFin = H.t; return H.firstFin && H.t - H.firstFin > 30; }

  // ================================================================ BANANA HUNT
  host_hunt(H, dt) { const g = this.g, W = g.W; H.d.it = H.d.it || []; if (!H.d.c) H.d.c = [g.player.pos[0], g.player.pos[2]]; H.seq = H.seq || 0; let guard = 0;
    while (H.d.it.length < 8 && guard++ < 30) { const a = Math.random() * TAU, rr = 12 + Math.random() * 80, x = H.d.c[0] + Math.sin(a) * rr, z = H.d.c[1] + Math.cos(a) * rr, h = terrainH(x, z); if (h < W.waterLevelAt(x, z) + 0.2) continue;
      const y = Math.max(h, W.groundAt(x, z, h + 3, 0, []).y); H.d.it.push([++H.seq, Math.round(x * 10) / 10, Math.round((y + 0.9) * 10) / 10, Math.round(z * 10) / 10]); }
    const p = g.player.pos; for (let i = H.d.it.length - 1; i >= 0; i--) { const q = H.d.it[i]; if (Math.hypot(q[1] - p[0], q[3] - p[2]) < 1.6 && Math.abs(q[2] - p[1] - 0.9) < 2.2) { H.d.it.splice(i, 1); H.sc[this.me()] = (H.sc[this.me()] || 0) + 1; g.audio.play('cash'); } } }
  tick_hunt(V, dt) { if (V.isHost || V.ph !== 'run') return; const p = this.g.player.pos, now = Date.now(); for (const q of V.d.it || []) { if (!Array.isArray(q)) continue; if (this.pend[q[0]] && now - this.pend[q[0]] < 2000) continue;
      if (Math.hypot(q[1] - p[0], q[3] - p[2]) < 1.6 && Math.abs(q[2] - p[1] - 0.9) < 2.2) { this.pend[q[0]] = now; this.P.send('bgrab', V.id, q[0]); this.g.audio.play('cash'); } } }
  place_hunt() { this.hold = null; }

  // ================================================================ KING OF THE HILL
  place_hill(V, idx) { if (V.isHost && !V.d.z) { const p = this.g.player.pos; this.host.d.z = [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, Math.round(p[2] * 10) / 10, 9]; } const z = (this.host ? this.host.d.z : V.d.z); if (!z) return; const [x, zz, yaw] = this.ring([z[0], z[2]], 16, idx, V.pl.length); this.tp(x, Math.max(z[1], terrainH(x, zz)) + 0.3, zz, yaw); }
  tick_hill(V, dt) { if (V.ph !== 'run') return; const z = V.d.z, p = this.g.player; if (!z) return; const inside = q => q && Math.hypot(q[0] - z[0], q[2] - z[2]) < z[3] && Math.abs(q[1] - z[1]) < 5;
    if (!inside(p.pos) || p.vehicle) { this.inHill = false; return; } const others = V.pl.filter(q => q !== this.me()).some(q => inside(this.posOf(q))); this.inHill = !others; if (!others) this.gp.h = Math.round(((this.gp.h || 0) + dt) * 100) / 100; this.contested = others; }

  // ================================================================ HIDE & SEEK
  place_hide(V, idx) { this.hold = null; if (V.isHost && !this.host.d.sk) { const pl = this.players(); const s = pl[Math.floor(Math.random() * pl.length)]; this.host.d.sk = [s]; this.host.d.sk0 = [s]; this.host.d.fAt = {}; this.host.finds = {}; } }
  tick_hide(V, dt) { const g = this.g, p = g.player, sk = V.d.sk || [], seeker = sk.includes(this.me()); if (V.ph !== 'run') return;
    if (seeker && this.runT < 30) { p.vel[0] = p.vel[2] = 0; if (p.vehicle) { p.vehicle.vel = [0, 0]; p.vehicle.speed = 0; } this.blind = true; return; } this.blind = false;
    if (seeker) for (const peer of V.pl) { if (sk.includes(peer) || (V.d.fAt && V.d.fAt[peer] != null)) continue; const q = this.posOf(peer); if (q && Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]) < 2 && Math.abs(q[1] - p.pos[1]) < 2.5) {
        if (V.isHost) this.found(this.host, peer, this.me()); else if (!(this.pend['f' + peer] > Date.now() - 2000)) { this.pend['f' + peer] = Date.now(); this.P.send('found', V.id, peer); } g.audio.play('alert'); this.P.toast(`Found ${this.nameOf(peer)}!`); } } }
  found(H, peer, by) { if (!H.d.sk || H.d.sk.includes(peer) || !this.players().includes(peer) || H.t < 29) return; H.d.fAt[peer] = Math.round(H.t * 10) / 10; H.d.sk.push(peer); H.finds[by] = (H.finds[by] || 0) + 1; H.sc[by] = (H.sc[by] || 0) + 1; }
  done_hide(H) { const pl = this.players(); return H.d.sk && pl.length > 1 && pl.every(q => H.d.sk.includes(q)); }

  // ================================================================ MONKEY BALL
  field() { const A = AIRFIELD; return { cx: A.x - 95, cz: A.z + A.rwz, hx: 44, hz: 13.5, y: 0, gw: 5.5 }; }
  place_ball(V, idx) { const F = this.field(), team = idx % 2, n = Math.floor(idx / 2); this.tp(F.cx + (team ? 18 : -18) + (n % 2) * (team ? 6 : -6), F.y + 0.3, F.cz - 8 + n * 5, team ? -Math.PI / 2 : Math.PI / 2); }
  host_ball(H, dt) { const F = this.field(); if (!H.ball) H.ball = { p: [F.cx, 3, F.cz], v: [0, 0, 0], pause: 0 }; const B = H.ball; H.d.s = H.d.s || [0, 0];
    if (B.pause > 0) { B.pause -= dt; if (B.pause <= 0) { B.p = [F.cx, 3, F.cz]; B.v = [0, 0, 0]; } } else {
      // my own kicks as host
      this.kickTest(H.d, B.p, v => { B.v = v; B.last = this.me(); });
      B.v[1] -= 20 * dt; for (let i = 0; i < 3; i++) B.p[i] += B.v[i] * dt; const R0 = 0.7;
      if (B.p[1] < F.y + R0) { B.p[1] = F.y + R0; if (B.v[1] < 0) B.v[1] = -B.v[1] * 0.55; if (Math.abs(B.v[1]) < 1) B.v[1] = 0; const k = Math.exp(-0.9 * dt); B.v[0] *= k; B.v[2] *= k; }
      if (Math.abs(B.p[2] - F.cz) > F.hz) { B.p[2] = F.cz + Math.sign(B.p[2] - F.cz) * F.hz; B.v[2] = -B.v[2] * 0.7; }
      if (Math.abs(B.p[0] - F.cx) > F.hx) { const side = Math.sign(B.p[0] - F.cx); if (Math.abs(B.p[2] - F.cz) < F.gw && B.p[1] < 4) { const team = side > 0 ? 0 : 1; H.d.s[team]++; if (B.last) H.sc[B.last] = (H.sc[B.last] || 0) + (this.team(this.view(), B.last) === team ? 1 : 0); B.pause = 2.5; H.d.goal = [team, ++H.goals || (H.goals = 1)]; this.g.audio.play('levelup'); }
        else { B.p[0] = F.cx + side * F.hx; B.v[0] = -B.v[0] * 0.7; } } }
    H.d.b = [...B.p, ...B.v].map(q => Math.round(q * 100) / 100); }
  ballPos(V) { const b = V.d.b; if (!Array.isArray(b) || b.length < 6) return null; if (V.isHost) return b.slice(0, 3); const age = Math.min(0.2, V.hr && V.hr.lastT ? (Date.now() - V.hr.lastT) / 1000 : 0); const p = [b[0] + b[3] * age, Math.max(this.field().y + 0.7, b[1] + b[4] * age - 10 * age * age), b[2] + b[5] * age];
    if (this.kickPred && Date.now() - this.kickPred.t < 300) { const k = (Date.now() - this.kickPred.t) / 1000; return [this.kickPred.p[0] + this.kickPred.v[0] * k, this.kickPred.p[1] + this.kickPred.v[1] * k, this.kickPred.p[2] + this.kickPred.v[2] * k]; } return p; }
  kickTest(d, bp, apply) { if (this.kickCd > 0) return; const p = this.g.player, v = p.vehicle, me = v ? v.pos : p.pos, rr = v ? v.spec.wid + 1.6 : 1.45, dx = bp[0] - me[0], dz = bp[2] - me[2], dist = Math.hypot(dx, dz);
    if (dist > rr || Math.abs(bp[1] - me[1] - 0.6) > 2) return; const n = [dx / (dist || 1), dz / (dist || 1)], sp = v ? Math.abs(v.speed) : Math.hypot(p.vel[0], p.vel[2]), power = v ? 6 + sp * 1.3 : 7 + sp * 1.1;
    this.kickCd = 0.3; const kv = [n[0] * power, v ? 4 + sp * 0.15 : 3.5, n[1] * power].map(q => Math.round(clamp(q, -40, 40) * 100) / 100); apply(kv); this.g.audio.play('hit', 0.7); }
  tick_ball(V, dt) { if (V.ph !== 'run' || V.isHost) return; const bp = this.ballPos(V); if (!bp) return; this.kickTest(V.d, bp, kv => { this.P.send('kick', V.id, ...kv); this.kickPred = { p: bp, v: kv, t: Date.now() }; }); }

  // ================================================================ DEMOLITION DERBY and SUMO
  place_derby(V, idx) { const A = AIRFIELD, [x, z, yaw] = this.ring([A.x + 40, A.z - 10], 30, idx, V.pl.length); this.spawnVeh('muscle', x, z, yaw, 0); }
  tick_derby(V, dt) { if (V.ph !== 'run' || this.gp.out) return; const g = this.g, p = g.player, v = p.vehicle, A = AIRFIELD, pos = v ? v.pos : p.pos;
    if (!v) this.outT = (this.outT || 0) + dt; else this.outT = 0;
    const off = Math.abs(pos[0] - A.x) > A.len / 2 + 2 || Math.abs(pos[2] - A.z) > A.wid / 2 + 2 || pos[1] < -1;
    if ((v && (v.wrecked || v.dents >= 14)) || this.outT > 4 || off) { this.gp.out = 1; this.P.toast(off ? 'Off the platform: you\'re out!' : 'Wrecked: you\'re out!'); g.audio.play('crash'); } }
  done_derby(H) { const ro = this.roster(this.view()); const alive = ro.filter(q => !q.gp.out); return ro.length > 1 ? alive.length <= 1 : alive.length === 0; }
  pad() { const A = AIRFIELD; return [A.x + A.pads[0][0], 0, A.z + A.pads[0][1], 9]; }
  place_sumo(V, idx) { const c = this.pad(), [x, z, yaw] = this.ring([c[0], c[2]], 4.5, idx, V.pl.length); this.tp(x, 0.3, z, yaw); }
  tick_sumo(V, dt) { if (V.ph !== 'run' || this.gp.out) return; const c = this.pad(), p = this.g.player, pos = p.pos; if (p.vehicle) this.g.vehicles.exit();
    if (Math.hypot(pos[0] - c[0], pos[2] - c[2]) > c[3] + 0.5 || pos[1] < -0.6) { this.gp.out = 1; this.P.toast('Out of the ring!'); this.g.audio.play('crash'); } }
  done_sumo(H) { return this.done_derby(H); }

  // ================================================================ DUEL, BOUNTY, PEEL FIGHT, STUNTS, FOLLOW THE LEADER
  place_duel(V, idx) { if (V.isHost && !this.host.d.z) { const p = this.g.player.pos; this.host.d.z = [p[0], p[1], p[2]]; } const z = this.host ? this.host.d.z : V.d.z; if (!z) return; const s = idx ? 1 : -1; this.tp(z[0] + s * 3, z[1] + 0.3, z[2], s > 0 ? -Math.PI / 2 : Math.PI / 2); }
  done_duel(H) { return Object.values(H.sc).some(v => v >= 3); }
  place_bounty() { this.hold = null; }
  done_bounty(H) { return Object.entries(H.sc).some(([k, v]) => k !== H.d.tg && v >= 3) || !this.on.remotes.get(H.d.tg); }
  place_peel(V, idx) { this.hold = null; this.g.systems.ammo.marble = Math.max(this.g.systems.ammo.marble || 0, 20); }
  place_stunt() { this.hold = null; this.airNow = 0; }
  tick_stunt(V, dt) { const v = this.g.player.vehicle; if (V.ph !== 'run' || !v) return; if (v.air) this.airNow = (this.airNow || 0) + dt; else if (this.airNow > 0) { if (this.airNow > (this.gp.b || 0)) { this.gp.b = Math.round(this.airNow * 10) / 10; if (this.airNow > 1) this.P.toast(`New best air: ${this.gp.b} s`); } this.airNow = 0; } }
  place_follow() { this.hold = null; }
  tick_follow(V, dt) { if (V.ph !== 'run' || V.isHost) return; const q = this.posOf(V.hostPeer), p = this.g.player, me = p.vehicle ? p.vehicle.pos : p.pos; if (!q) return; this.close = Math.hypot(q[0] - me[0], q[2] - me[2]) < 12 && Math.abs(q[1] - me[1]) < 6; if (this.close) this.gp.s = Math.round(((this.gp.s || 0) + dt) * 100) / 100; }
  place_vote() { this.hold = null; }
  vote(i) { const V = this.view(); if (!V || V.k !== 'vote') return; this.myVote = i; if (V.isHost) { this.host.votes[this.me()] = i; this.host.d.v = [0, 0, 0]; for (const k in this.host.votes) this.host.d.v[this.host.votes[k]]++; } else this.P.send('vote', V.id, i); this.P.toast('Vote cast: ' + this.optName(V.d.opts[i])); }

  // ---------------------------------------------------------------- drawing, markers, HUD
  buildMeshes() { const W = this.g.W, R = this.g.R; if (W.meshes.net_ring) return; const mk = (id, f, o) => { const b = new MeshBuilder(); f(b); W.meshes[id] = b.build(R, id, Object.assign({ icap: 32, noShadow: true }, o || {})); };
    mk('net_ring', b => { b.group('net_ring', { rough: 0.3, em: [0.3, 0.9, 1, 2.2], double: true }); const N = 32, R0 = 1, t = 0.07; for (let i = 0; i < N; i++) { const a0 = i / N * TAU, a1 = (i + 1) / N * TAU; for (let j = 0; j < 6; j++) { const b0 = j / 6 * TAU, b1 = (j + 1) / 6 * TAU;
      const P = (a, bb) => [Math.cos(a) * (R0 + Math.cos(bb) * t), Math.sin(a) * (R0 + Math.cos(bb) * t), Math.sin(bb) * t], Nn = (a, bb) => [Math.cos(a) * Math.cos(bb), Math.sin(a) * Math.cos(bb), Math.sin(bb)], c = [0.4, 0.9, 1];
      b.quad(b.vert(P(a0, b0), Nn(a0, b0), c), b.vert(P(a1, b0), Nn(a1, b0), c), b.vert(P(a1, b1), Nn(a1, b1), c), b.vert(P(a0, b1), Nn(a0, b1), c)); } } });
    mk('net_hill', b => { b.group('net_hill', { rough: 0.3, em: [1, 0.8, 0.2, 1.8], double: true }); OB.cyl(b, 0, 0, 0, 0.5, 1, 1, 40, [1, 0.85, 0.3]); });
    mk('net_ringred', b => { b.group('net_ringred', { rough: 0.3, em: [1, 0.3, 0.25, 1.8], double: true }); OB.cyl(b, 0, 0, 0, 0.35, 1, 1, 40, [1, 0.4, 0.3]); });
    mk('net_ball', b => { b.group('net_ball', { rough: 0.35 }); OB.blob(b, 0, 0, 0, 0.7, 0.7, 0.7, [0.97, 0.97, 0.95], 2, 0, 10, 16); b.group('net_ballp', { rough: 0.4 }); for (let i = 0; i < 12; i++) { const a = i * 2.39996, y = 1 - (i + 0.5) / 6, r0 = Math.sqrt(1 - y * y); OB.blob(b, Math.cos(a) * r0 * 0.66, y * 0.66, Math.sin(a) * r0 * 0.66, 0.16, 0.16, 0.16, [0.12, 0.12, 0.14], 1, 0, 4, 8); } }, { noShadow: false });
    mk('net_goal', b => { b.group('net_goal', { rough: 0.4, em: [1, 1, 1, 0.6] }); const w = 5.5, h = 3.2; for (const z of [-w, w]) OB.cyl(b, 0, z, 0, h, 0.12, 0.12, 8, [0.95, 0.95, 0.95]); OB.box(b, -0.12, h - 0.12, -w, 0.12, h + 0.12, w, [0.95, 0.95, 0.95]);
      b.group('net_netm', { rough: 0.9, double: true }); for (let i = 0; i <= 10; i++) { const z = -w + i * w / 5; OB.box(b, 0.9, 0, z - 0.02, 0.94, h, z + 0.02, [0.85, 0.85, 0.85]); } for (let j = 0; j <= 6; j++) OB.box(b, 0.9, j * h / 6 - 0.02, -w, 0.94, j * h / 6 + 0.02, w, [0.85, 0.85, 0.85]); }, { noShadow: false }); }
  draw(R) { const V = this.view(), g = this.g, W = g.W, t = g.time; if (!V || (V.ph !== 'run' && V.ph !== 'count')) return; const d = V.d || {};
    if (V.k === 'race' && Array.isArray(d.cps)) { const i = this.gp.i || 0, cps = d.cps; for (let k = i; k < Math.min(cps.length, i + 2); k++) { const c = cps[k]; if (!netPos(c)) continue; const prev = k ? cps[k - 1] : [d.st[0], c[1], d.st[1]], nx = cps[k + 1] || c, yaw = Math.atan2(c[0] - prev[0], c[2] - prev[2]);
        if (d.kd === 'air') R.push(W.meshes.net_ring, M4.trs([c[0], c[1], c[2]], yaw, k === i ? c[3] : c[3] * 0.8), null, null, 1);
        else R.push(W.meshes.od_gate || W.meshes.net_ring, M4.trs([c[0], c[1], c[2]], yaw + Math.PI / 2, k === i ? 1.2 : 0.85), null, null, 1); } }
    if (V.k === 'hunt' && W.meshes.goldbanana) for (const q of d.it || []) if (Array.isArray(q) && !this.pend[q[0]]) R.push(W.meshes.goldbanana, M4.trs([q[1], q[2] + Math.sin(t * 3 + q[0]) * 0.15, q[3]], t * 2 + q[0], 2.2), [1, 1, 1, 2], null, 1);
    if (V.k === 'hill' && netPos(d.z)) R.push(W.meshes.net_hill, netSXZ(d.z[0], d.z[1] - 0.1, d.z[2], d.z[3] || 9), null, null, 1);
    if (V.k === 'sumo') { const c = this.pad(); R.push(W.meshes.net_ringred, netSXZ(c[0], 0.02, c[2], c[3]), null, null, 1); }
    if (V.k === 'ball') { const F = this.field(); for (const s of [-1, 1]) R.push(W.meshes.net_goal, M4.trs([F.cx + s * F.hx, F.y, F.cz], s > 0 ? 0 : Math.PI, 1), null, null, 3); const bp = this.ballPos(V); if (bp) R.push(W.meshes.net_ball, M4.trs(bp, t * 3, 1), null, null, 3); } }
  markers() { const V = this.view(), out = []; if (!V || V.ph === 'end' || V.ph === 'lobby') return out; const d = V.d || {};
    if (V.k === 'race' && Array.isArray(d.cps)) { const c = d.cps[this.gp.i || 0]; if (c) out.push({ x: c[0], z: c[2], col: '#4fe0ff', icon: '◎', label: 'Next checkpoint', big: true }); }
    if (V.k === 'hunt') for (const q of d.it || []) if (Array.isArray(q)) out.push({ x: q[1], z: q[3], col: '#ffd447', icon: '🍌', label: 'Golden banana' });
    if (V.k === 'hill' && d.z) out.push({ x: d.z[0], z: d.z[2], col: '#ffd447', icon: '👑', label: 'The hill', big: true });
    if (V.k === 'ball') { const bp = this.ballPos(V); if (bp) out.push({ x: bp[0], z: bp[2], col: '#ffffff', icon: '⚽', label: 'Ball', big: true }); }
    if (V.k === 'follow' && !V.isHost) { const q = this.posOf(V.hostPeer); if (q) out.push({ x: q[0], z: q[2], col: '#5aff8a', icon: '★', label: 'Leader', big: true }); }
    if (V.k === 'bounty' && V.d.tg && V.d.tg !== this.me()) { const q = this.posOf(V.d.tg); if (q) out.push({ x: q[0], z: q[2], col: '#ff4a4a', icon: '🎯', label: 'Bounty target', big: true }); }
    return out; }
  // the HUD banner (HTML; every name goes through netEsc)
  hud() { const V = this.view(); const bountyMe = this.openGames().find(({ gm }) => gm.k === 'bounty' && gm.ph === 'run' && gm.d && gm.d.tg === this.me());
    if (!V) return bountyMe ? `<b style="color:#ff6a5a">🎯 A $${netNum(bountyMe.gm.d.amt, 0, 1000, 500)} BOUNTY IS ON YOU</b> · hunters: ${netEsc((bountyMe.gm.pl || []).length)} · survive ${netFmt(netNum(bountyMe.gm.tl, 0, 999, 0))}` : '';
    const M = NET_MODES[V.k], nm = netEsc(V.nm || M.name), d = V.d || {}, ro = this.roster(V), sc = V.sc || {};
    if (V.ph === 'lobby') return `<b>${M.icon} ${nm}</b> · lobby · ${ro.length} player${ro.length === 1 ? '' : 's'} · ${V.isHost ? 'press <b>Start</b> in O → Games' : 'waiting for the host'} · starts by itself in ${Math.ceil(V.tl)} s`;
    if (V.ph === 'count') return `<b class="fbig">${Math.ceil(V.tl) || 'GO!'}</b> &nbsp;${M.icon} ${nm}`;
    if (V.ph === 'end') return `<b>${M.icon} ${nm}</b> · results`;
    const time = `<b>${netFmt(V.tl)}</b> left`, mine = sc[this.me()] || 0, place = ro.slice().sort((a, b) => (sc[b.peer] || 0) - (sc[a.peer] || 0)).findIndex(q => q.me) + 1, pl = `${place}/${ro.length}`;
    switch (V.k) {
      case 'race': { const n = (d.cps || []).length, i = Math.min(n, this.gp.i || 0); return `🏁 <b>${netEsc(d.nm)}</b> · checkpoint ${i}/${n} · position <b>${pl}</b> · ${this.gp.fin ? 'finished ' + netFmt(this.gp.fin) : netFmt(this.runT)}${this.P.stats.best[d.ro] ? ' · best ' + netFmt(this.P.stats.best[d.ro]) : ''} · ${time}`; }
      case 'hunt': return `🍌 Banana Hunt · you <b>${mine}</b> · ${pl} · ${time}`;
      case 'hill': return `👑 King of the Hill · held <b>${netFmt(this.gp.h || 0)}</b> · ${this.inHill ? '<span style="color:#7f7">HOLDING</span>' : this.contested ? '<span style="color:#fa4">CONTESTED</span>' : 'get in the ring'} · ${pl} · ${time}`;
      case 'hide': { const sk = d.sk || [], seeker = sk.includes(this.me()), left = ro.filter(q => !sk.includes(q.peer)).length; return seeker ? (this.runT < 30 ? `🙈 You're SEEKING. Counting… <b>${Math.ceil(30 - this.runT)}</b>` : `🔎 Seek! ${left} still hidden · touch them · ${time}`) : (d.fAt && d.fAt[this.me()] != null ? `You were found: help seek! ${left} left · ${time}` : `🙈 HIDE! Seeker${sk.length > 1 ? 's' : ''}: ${netEsc(sk.map(q => this.nameOf(q)).join(', '))} · ${left} hidden · ${time}`); }
      case 'ball': { const s = d.s || [0, 0], team = this.team(V, this.me()); return `⚽ <span style="color:#ff6a5a">RED ${s[0]}</span> – <span style="color:#6ab0ff">${s[1]} BLUE</span> · you're <b>${team ? 'BLUE (attack ←)' : 'RED (attack →)'}</b> · ${time}`; }
      case 'derby': case 'sumo': { const alive = ro.filter(q => !q.gp.out).length; return `${M.icon} ${M.name} · ${this.gp.out ? '<span style="color:#fa4">OUT</span> (watch)' : 'still in'} · ${alive}/${ro.length} left · ${time}`; }
      case 'duel': return `🤚 Slap duel · you <b>${this.gp.hits || 0}</b> – ${Math.max(0, ...ro.filter(q => !q.me).map(q => netNum(q.gp.hits, 0, 9, 0)))} · first to 3 · ${time}`;
      case 'bounty': return `🎯 ${nm} · your hits <b>${this.gp.hits || 0}</b>/3 · ${time}`;
      case 'stunt': return `🤸 Stunt Challenge · best air <b>${(this.gp.b || 0).toFixed(1)} s</b> · ${pl} · ${this.g.player.vehicle ? '' : 'get a vehicle! '}${time}`;
      case 'follow': return V.isHost ? `🐒 You're the LEADER: lead them somewhere wild · ${time}` : `🐒 Follow the Leader · ${this.close ? '<span style="color:#7f7">CLOSE</span>' : 'catch up!'} · <b>${netFmt(this.gp.s || 0)}</b> · ${time}`;
      case 'peel': return `🎯 Peel Fight · hits <b>${this.gp.hits || 0}</b> · ${pl} · right-click aim, click fire · ${time}`;
      case 'vote': return `🗳 Vote (O → Games): ${(d.opts || []).map((o, i) => `${i + 1}. ${netEsc(this.optName(o))} (${(d.v || [])[i] || 0})`).join(' · ')} · ${time}`;
    } return ''; }
}
