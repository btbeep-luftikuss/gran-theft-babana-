// ============================================================================ online.js
// Online play over the artifact's live room (everyone who has the game open right now). Each player shares their own
// state as presence about ten times a second: where they are, what their monkey is doing, the car they're in, how
// they look, chat, emotes, slaps and Banana Tag. Every page draws the others with the same Player and Vehicle code as
// its own, so remote monkeys gallop, swing, climb and drive exactly like yours. Each player keeps their own city
// (traffic, pedestrians, Animal Control); what's shared is the players. Presence works for everyone who can open the
// page, view-only included, so nothing here uses event topics. Without the room (a local file, signed out) the game
// plays exactly as before.
'use strict';

const NET_HZ = 10, NET_DELAY = 0.15;          // send rate; how far behind real time remote players are drawn (smooths jitter)
const cleanText = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, '').replace(/</g, '‹').replace(/>/g, '›').replace(/&/g, '＆').replace(/"/g, '″').slice(0, n || 120);   // other players' text can end up in HTML: no tags, ever

class RemotePlayer {
  constructor(on, peer) { const g = on.g; this.on = on; this.g = g; this.peer = peer.peer; this.by = peer.by; this.guest = !!peer.guest;
    this.p = new Player(g, g.W, g.W.rigTypes.pockets); this.p.stepSound = () => { }; this.samples = []; this.last = null; this.car = null; this.seen = {}; this.looks = '';
    this.label = document.createElement('div'); this.label.className = 'netname'; on.labels.appendChild(this.label); this.bubbleT = 0; this.waveT = 0; this.alive = true; }
  push(pr, t) { if (!pr || pr.v !== 1) return; this.last = pr; if (Array.isArray(pr.p) && pr.p.length === 3 && pr.p.every(Number.isFinite)) { this.samples.push({ t, p: pr.p, y: +pr.y || 0, car: pr.car || null }); if (this.samples.length > 12) this.samples.shift(); } }
  name() { const pr = this.last || {}; return (cleanText(pr.nm, 24) || this.on.names[this.by] || 'Monkey ' + this.peer.slice(0, 4)); }
  // interpolated position NET_DELAY seconds in the past
  sample(now) { const S = this.samples; if (!S.length) return null; const t = now - NET_DELAY * 1000; let a = S[0], b = S[S.length - 1];
    if (t >= b.t) { const k = Math.min(0.25, (t - b.t) / 1000), prev = S.length > 1 ? S[S.length - 2] : b, dt = Math.max(1, b.t - prev.t) / 1000;       // a little extrapolation, then hold
      return { p: b.p.map((v, i) => v + (b.p[i] - prev.p[i]) / dt * k), y: b.y, vel: b.p.map((v, i) => (b.p[i] - prev.p[i]) / dt), car: b.car }; }
    for (let i = 0; i < S.length - 1; i++) if (S[i].t <= t && S[i + 1].t >= t) { a = S[i]; b = S[i + 1]; break; }
    const k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 1, dt = Math.max(1, b.t - a.t) / 1000;
    return { p: a.p.map((v, i) => v + (b.p[i] - v) * k), y: angleLerp(a.y, b.y, k), vel: a.p.map((v, i) => (b.p[i] - v) / dt), car: k < 0.5 ? a.car : b.car }; }
  update(dt, now) { const g = this.g, pr = this.last, s = this.sample(now); if (!pr || !s) return; const P = this.p;
    // looks
    const look = [pr.f, pr.b, pr.c, pr.o].join('|'); if (look !== this.looks) { this.looks = look; const hex = (h, d) => /^#[0-9a-f]{6}$/i.test(h || '') ? h : d, o = +pr.o || 0;
      P.customize = { fur: hex(pr.f, '#3d2b1f'), belly: hex(pr.b, '#ebdfc6'), cloth: hex(pr.c, '#d8322a'), outfit: { cap: !!(o & 1), bandana: !!(o & 2), shades: !!(o & 4), chain: !!(o & 8), vest: !!(o & 16) } }; P.applyLook(); }
    // their car: a kinematic copy that local cars can bump into
    const c = s.car; if (c && VEH[c[1]] && g.W.meshes[c[0]]) { if (!this.car || this.car.kind !== c[1] || !g.vehicles.list.includes(this.car)) { this.dropCar(); const v = new Vehicle(g, c[0], c[1], s.p, +c[2] || 0, Array.isArray(c[5]) ? c[5].slice(0, 3).map(Number) : null); v.remote = true; v.parked = false; v.locked = true; v.alive = true; g.vehicles.list.push(v); this.car = v; }
      const v = this.car, prevYaw = v.yaw; v.pos = [s.p[0], s.p[1], s.p[2]]; v.yaw = +c[2] || 0; v.vel = [s.vel[0], s.vel[2]]; v.speed = v.speedOut = (+c[3] || 0); v.steer = clamp(+c[4] || 0, -1, 1); v.w = wrapAngle(v.yaw - prevYaw) / Math.max(dt, 1e-3);
      v.wheelRot += v.speed * dt / 0.35; v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); P.vehicle = v;
      if (v.spec.fly || v.spec.sub) { v.slopeP = clamp(+c[6] || 0, -1.5, 1.5); v.slopeR = clamp(+c[7] || 0, -1.5, 1.5); v.eng = clamp(+c[8] || 0, 0, 1); v.burn = !!c[9]; v.air = true; } }
    else { this.dropCar(); P.vehicle = null; }
    // the monkey
    const oldYaw = P.yaw; P.pos = [s.p[0], s.p[1], s.p[2]]; P.vel = s.vel; P.yaw = s.y; P.turnRate = wrapAngle(s.y - oldYaw) / Math.max(dt, 1e-3);
    const st = ['ground', 'air', 'climb', 'swing', 'slide', 'swim', 'wallrun', 'ragdoll'].includes(pr.st) ? pr.st : 'ground'; P.state = st; const fl = +pr.a || 0;
    P.onGround = !!(fl & 1); P.blend = !!(fl & 2); P.aiming = !!(fl & 4); P.held = (fl & 8) ? { kind: 'box' } : null; P.stunT = (fl & 16) ? 0.3 : 0; P.dashT = (fl & 32) ? 0.1 : 0; P.inputMag = Math.hypot(s.vel[0], s.vel[2]) > 0.5 ? 1 : 0;
    P.rollT = Math.max(0, (P.rollT || 0) - dt); if ((fl & 64) && !this.rolling) P.rollT = 0.5; this.rolling = !!(fl & 64); P.vaultT = (fl & 128) ? 0.2 : 0; P.climbT = (fl & 256) ? 1 : 0;
    P.swing = Array.isArray(pr.sw) && pr.sw.length === 3 ? { a: { x: +pr.sw[0], y: +pr.sw[1], z: +pr.sw[2] } } : null; if (st === 'swing' && !P.swing) P.state = 'air';
    const m = pr.m; if (Array.isArray(m) && typeof m[0] === 'string' && m[0].length < 12) { if (!P.melee || P.melee.kind !== m[0] || P.melee.seq !== m[3]) P.melee = { kind: m[0], t: 0, dur: clamp(+m[2] || 0.35, 0.1, 1), hit: true, idx: 0, seq: m[3] }; else P.melee.t = Math.min(P.melee.dur, P.melee.t + dt); } else P.melee = null;
    P.flowTier = +pr.fl || 0; P.anim.t += dt;
    const S = g.systems, keepPick = S.pick; S.pick = null; try { P.animate(dt, {}); } finally { S.pick = keepPick; } P.fx.length = 0;
    if (this.waveT > 0) { this.waveT -= dt; const r = P.rig, w = Math.sin(this.waveT * 14); r.set('uarm_r', -2.7, 0, -0.5 + w * 0.3); r.set('farm_r', -0.5 + w * 0.4, 0, 0); r.update(dt, 16); }
    if (this.bubbleT > 0) this.bubbleT -= dt; }
  dropCar() { if (!this.car) return; const g = this.g, v = this.car; v.alive = false; v.col.active = false; g.W.hashRemove(v.col); const ci = g.W.colliders.indexOf(v.col); if (ci >= 0) g.W.colliders.splice(ci, 1); if (g.player.vehicle === v) g.player.vehicle = null; g.vehicles.list = g.vehicles.list.filter(q => q !== v); this.car = null; }
  remove() { this.alive = false; this.dropCar(); this.label.remove(); }
}

class Online {
  constructor(g) { this.g = g; this.room = null; this.lobby = null; this.user = null; this.status = 'offline'; this.remotes = new Map(); this.names = {}; this.myPeer = null; this.myId = null; this.sendT = 0; this.seq = 0;
    this.sessionName = null; this.session = null; this.chat = []; this.say = null; this.emote = null; this.hit = null; this.tagEv = null; this.it = false; this.itT = 0; this.tagScore = 0; this.noTagFrom = null; this.noTagT = 0;
    this.opts = { pvp: false, tag: false, names: true }; try { Object.assign(this.opts, JSON.parse(localStorage.getItem('ps-online') || '{}')); } catch (e) { } this.nick = cleanText(localStorage.getItem('ps-nick') || '', 24);
    this.labels = document.createElement('div'); this.labels.id = 'netlabels'; this.labels.className = 'ui'; document.body.appendChild(this.labels);
    this.hud = document.createElement('div'); this.hud.id = 'nethud'; this.hud.className = 'ui'; document.body.appendChild(this.hud);
    this.log = document.createElement('div'); this.log.id = 'netchat'; this.log.className = 'ui'; document.body.appendChild(this.log);
    this.input = document.createElement('input'); this.input.id = 'netinput'; this.input.maxLength = 120; this.input.placeholder = 'Say something… (Enter to send, Esc to cancel)'; this.input.style.display = 'none'; document.body.appendChild(this.input);
    this.input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { this.sendChat(this.input.value); this.closeChat(); } else if (e.key === 'Escape') this.closeChat(); });
    this.panel = document.getElementById('online'); this.renderHud(); this.connect(); }
  // ---------------------------------------------------------------- connection
  async connect() { const C = window.claude; this.status = 'connecting'; this.renderHud(); let room = null, user = null;
    if (C && typeof C.use === 'function') { try { [room, user] = await Promise.all([C.use('room'), C.use('user')]); } catch (e) { room = null; } }
    // not on claude.ai (GitHub Pages, any other site): peer-to-peer rooms, as in Tiny Titans (p2p.js)
    if (!room && typeof window.p2pLobby === 'function') { try { const L = window.p2pLobby(); room = await L.join('public'); room.join = n => L.join(n); this.via = 'p2p'; } catch (e) { room = null; this.p2pErr = (e && e.message) || 'unreachable'; } }
    // PeerJS or its server unreachable: find each other over Nostr relays instead (p2p.js: Trystero)
    if (!room && typeof window.tryLobby === 'function') { try { const L = window.tryLobby(); room = await L.join('public'); room.join = n => L.join(n); this.via = 'trystero'; } catch (e) { room = null; this.p2pErr = (this.p2pErr ? this.p2pErr + '; ' : '') + ((e && e.message) || 'unreachable'); } }
    if (!room) { this.status = 'offline'; this.renderHud(); return; } this.lobby = room; this.user = user;
    if (user) { try { this.myId = await user.id(); } catch (e) { this.myId = null; } }
    room.onConnection(c => { this.status = c ? 'online' : 'connecting'; this.renderHud(); }, () => { this.status = 'offline'; this.renderHud(); });
    this.use(room); }
  use(room) { if (this.unsub) this.unsub(); this.room = room; for (const r of this.remotes.values()) r.remove(); this.remotes.clear();
    this.unsub = room.onPeers(ch => this.onPeers(ch), () => { if (room === this.session) this.leaveSession(true); else { this.status = 'offline'; this.renderHud(); } }); }
  onPeers(ch) { const now = Date.now();
    for (const pe of ch.peers) { if (pe.isMe && pe.sameTab) { this.myPeer = pe.peer; continue; } if (pe.kind !== 'viewer') continue; const pr = pe.presence || {};
      let r = this.remotes.get(pe.peer); if (!r && pr.v === 1 && Array.isArray(pr.p)) { r = new RemotePlayer(this, pe); r.last = pr; this.remotes.set(pe.peer, r); for (const k of ['say', 'em', 'hit', 'tag', 'bd']) if (Array.isArray(pr[k])) r.seen[k] = pr[k][0];          /* what they did before you arrived is old news */ this.toast(`${r.name()} joined`); this.resolveNames(); }
      if (r && pe !== r.peerObj) { r.peerObj = pe; r.push(pr, pe.updatedAt || now); this.events(r, pr); } }
    for (const pe of ch.left) { const r = this.remotes.get(pe.peer); if (r) { this.toast(`${r.name()} left`); r.remove(); this.remotes.delete(pe.peer); } }
    for (const [k, r] of this.remotes) if (!ch.peers.some(pe => pe.peer === k) || !(r.last && Array.isArray(r.last.p))) { r.remove(); this.remotes.delete(k); }
    if (this.g.mode === 'online') this.renderPanel(); }
  async resolveNames() { if (!this.user) return; const ids = [...this.remotes.values()].map(r => r.by).filter(Boolean); if (!ids.length) return; try { const ps = await this.user.profiles(ids); for (const id of ids) if (ps[id] && ps[id].name) this.names[id] = cleanText(ps[id].name, 32); } catch (e) { } }
  // things another player did, carried in their presence with a counter so each is acted on once
  events(r, pr) { const g = this.g, p = g.player, fresh = (k, ev) => Array.isArray(ev) && Number.isFinite(ev[0]) && ev[0] !== r.seen[k] && ((r.seen[k] = ev[0]), true);
    if (fresh('say', pr.say)) { const t = cleanText(pr.say[1]); if (t) { r.bubble = t; r.bubbleT = 6; this.addChat(r.name(), t); } }
    if (fresh('em', pr.em) && pr.em[1] === 'wave') r.waveT = 2;
    if (fresh('bd', pr.bd) && g.destruct) for (const i of pr.bd.slice(1, 6)) if (Number.isInteger(i) && i >= 0 && i < g.W.statics.length) g.destruct.collapseIdx(i, true, r.name());          /* a building they brought down */
    if (fresh('hit', pr.hit) && pr.hit[1] === this.myPeer && this.opts.pvp && pr.pvp && !p.vehicle) { const d = Math.hypot(r.p.pos[0] - p.pos[0], r.p.pos[2] - p.pos[2]); if (d < 5) { const dx = clamp(+pr.hit[2] || 0, -1, 1), dz = clamp(+pr.hit[3] || 0, -1, 1);
        p.vel = [dx * 8, 5, dz * 8]; p.onGround = false; p.state = 'air'; p.stunT = 0.6; g.cam.shake = 0.3; g.audio.play('hit'); g.combat.hitFx([p.pos[0], p.pos[1] + 1.2, p.pos[2]]); this.toast(`${r.name()} slapped you!`); } }
    if (fresh('tag', pr.tag) && pr.tag[1] === this.myPeer && this.opts.tag && !this.it && !(this.noTagFrom === r.peer && this.noTagT > 0)) { this.it = true; this.itT = 0; this.noTagFrom = r.peer; this.noTagT = 3; this.toast(`${r.name()} tagged you — you're IT! 🍌`); this.g.audio.play('alert'); } }
  // ---------------------------------------------------------------- my presence
  state() { const g = this.g, p = g.player, v = p.vehicle, r = (x, n) => Math.round(x * n) / n, c = p.customize, o = c.outfit || {};
    const fl = (p.onGround ? 1 : 0) | (p.blend ? 2 : 0) | (p.aiming ? 4 : 0) | (p.held ? 8 : 0) | (p.stunT > 0 || p.netT > 0 ? 16 : 0) | (p.dashT > 0 ? 32 : 0) | ((p.rollT || 0) > 0 ? 64 : 0) | ((p.vaultT || 0) > 0 ? 128 : 0) | (p.state === 'climb' ? 256 : 0);
    const inside = g.interiors && g.interiors.inside;
    return { v: 1, id: this.myId || null, nm: this.nick || null, p: [r(p.pos[0], 100), r(p.pos[1], 100), r(p.pos[2], 100)], y: r(p.yaw, 1000), st: p.state, a: fl, fl: p.flowTier || 0,
      m: p.melee ? [p.melee.kind, 0, r(p.melee.dur || 0.35, 100), p.melee.seq || 0] : 0, sw: p.swing && p.swing.a ? [r(p.swing.a.x, 100), r(p.swing.a.y, 100), r(p.swing.a.z, 100)] : 0,
      car: v ? [v.aid, v.kind, r(v.yaw, 1000), r(v.speed, 10), r(v.steer || 0, 100), v.tint ? v.tint.slice(0, 3).map(q => r(q, 100)) : 0, r(v.slopeP || 0, 100), r(v.slopeR || 0, 100), r(v.eng || 0, 10), v.burn ? 1 : 0] : 0,
      f: c.fur, b: c.belly, c: c.cloth, o: (o.cap ? 1 : 0) | (o.bandana ? 2 : 0) | (o.shades ? 4 : 0) | (o.chain ? 8 : 0) | (o.vest ? 16 : 0),
      say: this.say || 0, em: this.emote || 0, hit: this.hit || 0, tag: this.tagEv || 0, bd: this.bd || 0, pvp: this.opts.pvp ? 1 : 0, tg: this.opts.tag ? 1 : 0, it: this.opts.tag && this.it ? 1 : 0,
      w: g.systems.captureLevel || 0, rg: inside ? 'inside' : districtAt(p.pos[0], p.pos[2]) }; }
  // ---------------------------------------------------------------- per frame
  update(dt) { const g = this.g, now = Date.now(); if (g.player.melee && !g.player.melee.seq) g.player.melee.seq = ++this.seq;
    if (this.room && this.status === 'online') { this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1 / NET_HZ; this.room.presence(this.state()).catch(() => { }); } }
    for (const r of this.remotes.values()) r.update(dt, now);
    this.updateTag(dt); this.renderLabels(); if ((this.hudT = (this.hudT || 0) - dt) <= 0) { this.hudT = 0.5; this.renderHud(); } }
  ev(k, payload) { this[k] = [++this.seq, ...payload]; }
  sendChat(text) { const t = cleanText(text).trim(); if (!t) return; this.ev('say', [t]); this.addChat('You', t); this.g.player.anim.talkT = 1.5; }
  addChat(who, text) { this.chat.push({ who, text, t: Date.now() }); if (this.chat.length > 6) this.chat.shift(); this.renderChat(); }
  openChat() { if (!this.room) { this.toast('Chat works when you play online.'); return; } this.chatOpen = true; this.input.style.display = ''; this.input.value = ''; this.g.input.wantLock = false; document.exitPointerLock(); setTimeout(() => this.input.focus(), 0); }
  closeChat() { this.chatOpen = false; this.input.style.display = 'none'; this.input.blur(); this.g.input.keys = {}; this.g.input.wantLock = true; }
  wave() { this.ev('emote', ['wave']); this.myWaveT = 2; }
  // slaps (called from combat when you swing): anyone in reach and in front, if you both have PvP on
  melee(p, r) { if (!this.opts.pvp) return 0; let n = 0; for (const rm of this.remotes.values()) { const q = rm.p.pos, dx = q[0] - p.pos[0], dz = q[2] - p.pos[2], d = Math.hypot(dx, dz); if (d > r + 0.4 || Math.abs(q[1] - p.pos[1]) > 1.8 || !(rm.last && rm.last.pvp)) continue;
      if ((dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)) / (d || 1) < 0.2) continue; this.ev('hit', [rm.peer, +(dx / (d || 1)).toFixed(2), +(dz / (d || 1)).toFixed(2)]); this.g.combat.hitFx([q[0], q[1] + 1.2, q[2]]); this.g.audio.play('hit', 0.6); n++; break; } return n; }
  // Banana Tag: whoever is IT chases; touch someone to pass it on (no tag-backs for 3 s)
  updateTag(dt) { if (!this.opts.tag) { this.it = false; return; } const g = this.g, p = g.player, players = [...this.remotes.values()].filter(r => r.last && r.last.tg);
    if (this.noTagT > 0) this.noTagT -= dt; if (this.it) this.itT += dt; else if (players.length) this.tagScore += dt;
    const claimed = players.filter(r => r.last.it); if (this.it && claimed.some(r => r.peer < (this.myPeer || ''))) this.it = false;          // two IT at once: the lower label keeps it
    if (!this.it && !claimed.length && players.length) { this.noItT = (this.noItT || 0) + dt; if (this.noItT > 3 && this.myPeer && players.every(r => r.peer > this.myPeer)) { this.it = true; this.itT = 0; this.toast("Nobody was IT, so you are! Touch another player. 🍌"); } } else this.noItT = 0;
    if (this.it && this.itT > 1.5) for (const r of players) { const q = r.p.pos; if (Math.hypot(q[0] - p.pos[0], q[2] - p.pos[2]) < 1.6 && Math.abs(q[1] - p.pos[1]) < 1.8 && !(this.noTagFrom === r.peer && this.noTagT > 0)) {
        this.ev('tagEv', [r.peer]); this.it = false; this.noTagFrom = r.peer; this.noTagT = 3; g.audio.play('hit'); g.player.addFlow(10, 'TAGGED'); this.toast(`You tagged ${r.name()}!`); break; } } }
  // ---------------------------------------------------------------- private sessions (named rooms)
  async joinSession(code) { code = String(code || '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 40); if (!code || !this.lobby) return; try { const s = await this.lobby.join('ps-' + code); if (this.session && this.session !== s) await this.session.leave();
      this.session = s; this.sessionName = code; this.lobby.presence({ v: null, p: null, car: null, priv: 1 }).catch(() => { }); this.use(s); this.toast(`Joined private session "${code}"`); } catch (e) { this.toast('Could not join that session right now.'); } this.renderPanel(); }
  async leaveSession(lost) { const s = this.session; this.session = null; this.sessionName = null; if (s && !lost) { try { await s.leave(); } catch (e) { } } if (this.lobby) { this.lobby.presence({ priv: null }).catch(() => { }); this.use(this.lobby); } this.toast(lost ? 'Private session ended.' : 'Back in the public lobby.'); this.renderPanel(); }
  // ---------------------------------------------------------------- drawing
  draw(R) { const eye = this.g.cam.eye, gb = this.g.W.meshes.goldbanana, inside = this.g.interiors && this.g.interiors.inside; for (const r of this.remotes.values()) { const q = r.p.pos; if ((q[0] - eye[0]) ** 2 + (q[2] - eye[2]) ** 2 > 300 * 300) continue;
      if (inside ? Math.abs(q[1] - eye[1]) > 30 : r.last && r.last.rg === 'inside') continue; r.p.rig.draw(R);
      if (r.last && r.last.it && gb) R.push(gb, M4.trs([q[0], q[1] + 2.4 + Math.sin(this.g.time * 3) * 0.1, q[2]], this.g.time * 2, 2.2), [1, 1, 1, 2], null, 1); }
    const p = this.g.player; if (this.it && gb) R.push(gb, M4.trs([p.pos[0], p.pos[1] + 2.4 + Math.sin(this.g.time * 3) * 0.1, p.pos[2]], this.g.time * 2, 2.2), [1, 1, 1, 2], null, 1); }
  // my own wave (the player's rig is posed in its update; this layers the wave on top)
  postPlayer(dt) { if (this.myWaveT > 0) { this.myWaveT -= dt; const r = this.g.player.rig, w = Math.sin(this.myWaveT * 14); r.set('uarm_r', -2.7, 0, -0.5 + w * 0.3); r.set('farm_r', -0.5 + w * 0.4, 0, 0); r.update(dt, 16); } }
  renderLabels() { const g = this.g; if (!g.VP) return; for (const r of this.remotes.values()) { const q = r.p.pos, d = Math.hypot(q[0] - g.cam.eye[0], q[2] - g.cam.eye[2]); const s = d < 220 && this.opts.names ? g.project([q[0], q[1] + (r.p.vehicle ? 2.2 : 1.4), q[2]]) : null;
      if (!s || g.mode === 'map') { if (r.label.style.display !== 'none') r.label.style.display = 'none'; continue; }
      const stars = r.last && r.last.w ? ' ' + '★'.repeat(Math.min(5, +r.last.w || 0)) : '', txt = r.name() + stars + (r.last && r.last.it ? ' · IT' : '');
      if (r.label.dataset.t !== txt + '|' + (r.bubbleT > 0 ? r.bubble : '')) { r.label.dataset.t = txt + '|' + (r.bubbleT > 0 ? r.bubble : ''); r.label.textContent = ''; if (r.bubbleT > 0) { const b = document.createElement('div'); b.className = 'netbubble'; b.textContent = r.bubble; r.label.appendChild(b); } const n = document.createElement('div'); n.textContent = txt; r.label.appendChild(n); }
      r.label.style.display = ''; r.label.style.transform = `translate(${Math.round(s[0])}px, ${Math.round(s[1])}px) translate(-50%, -100%) scale(${clamp(30 / d, 0.6, 1.1).toFixed(2)})`; } }
  renderChat() { const now = Date.now(); this.log.textContent = ''; for (const c of this.chat) { if (now - c.t > 30000) continue; const row = document.createElement('div'), b = document.createElement('b'); b.textContent = c.who + ': '; row.appendChild(b); row.appendChild(document.createTextNode(c.text)); this.log.appendChild(row); } }
  renderHud() { const n = this.remotes.size, s = this.status, t = s === 'online' ? `● ONLINE${this.sessionName ? ' · ' + this.sessionName : ''} · ${n} other${n === 1 ? '' : 's'} here` : s === 'connecting' ? '○ connecting…' : '○ offline';
    const tag = this.opts.tag ? (this.it ? ` · 🍌 YOU'RE IT (${Math.floor(this.itT)} s)` : ` · tag: ${Math.floor(this.tagScore)} s free`) : ''; const html = t + tag + (s === 'online' ? ' <span class="dim">· O menu · T chat · X emotes · Z ping · L scores</span>' : s === 'offline' ? ' <span class="dim">· O</span>' : '');
    if (html !== this.hudHtml) { this.hudHtml = html; this.hud.innerHTML = html; this.hud.className = 'ui ' + s; } if (this.chat.length) this.renderChat(); }
  markers() { const out = []; for (const r of this.remotes.values()) out.push({ x: r.p.pos[0], z: r.p.pos[2], col: r.last && r.last.it ? '#ffd700' : '#ff5ad0', icon: '●', label: r.name(), big: true }); return out; }
  toast(t) { this.g.ui.toast(t, 3); }
  // another player's car only knocks you down if you both have PvP on
  carCanHit(v) { if (!this.opts.pvp) return false; for (const r of this.remotes.values()) if (r.car === v) return !!(r.last && r.last.pvp); return false; }
  carOwnerName(v) { for (const r of this.remotes.values()) if (r.car === v) return r.name(); return 'another player'; }
  // ---------------------------------------------------------------- the online menu (O)
  renderPanel() { const P = document.getElementById('online'); if (!P) return; const body = P.querySelector('.netbody'); body.textContent = ''; const g = this.g, me = g.player, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
    const st = el('div', 'netstatus', this.status === 'online' ? `Online · ${this.sessionName ? 'private session "' + this.sessionName + '"' : 'public lobby (everyone with the game open)'}` : this.status === 'connecting' ? 'Connecting…' : 'Offline — online play works when the game is open on claude.ai. Share it so friends can join.'); body.appendChild(st);
    const nameRow = el('div', 'netrow'); nameRow.appendChild(el('span', null, 'Nickname (others see this instead of your Claude name):')); const ni = el('input'); ni.maxLength = 24; ni.value = this.nick; ni.addEventListener('keydown', e => e.stopPropagation()); ni.addEventListener('change', () => { this.nick = cleanText(ni.value, 24); localStorage.setItem('ps-nick', this.nick); }); nameRow.appendChild(ni); body.appendChild(nameRow);
    const opts = el('div', 'netrow'); for (const [k, label] of [['pvp', 'PvP slaps (both players need it on)'], ['tag', 'Play Banana Tag'], ['names', 'Show name tags']]) { const l = el('label'), cb = el('input'); cb.type = 'checkbox'; cb.checked = !!this.opts[k]; cb.addEventListener('change', () => { this.opts[k] = cb.checked; if (k === 'tag' && !cb.checked) this.it = false; localStorage.setItem('ps-online', JSON.stringify(this.opts)); this.renderHud(); }); l.appendChild(cb); l.appendChild(document.createTextNode(' ' + label)); opts.appendChild(l); } body.appendChild(opts);
    const list = el('div', 'netlist'); list.appendChild(el('div', 'treehead', `PLAYERS (${this.remotes.size + 1})`)); const row = (name, info, fn) => { const r = el('div', 'netplayer'); r.appendChild(el('b', null, name)); r.appendChild(el('span', 'dim', ' ' + info)); if (fn) { const b = el('button', null, 'Go to'); b.addEventListener('click', fn); r.appendChild(b); } list.appendChild(r); };
    row('You' + (this.nick ? ' (' + this.nick + ')' : ''), `· ${DISTRICT_NAMES[districtAt(me.pos[0], me.pos[2])] || ''}`);
    for (const r of this.remotes.values()) { const q = r.p.pos, d = Math.round(Math.hypot(q[0] - me.pos[0], q[2] - me.pos[2])), L = r.last || {}; row(r.name() + (r.guest ? ' (guest)' : ''), `· ${L.rg === 'inside' ? 'indoors' : DISTRICT_NAMES[L.rg] || ''} · ${d} m${r.p.vehicle ? ' · driving' : ''}${L.w ? ' · ' + '★'.repeat(Math.min(5, +L.w || 0)) : ''}${L.it ? ' · IT' : ''}`, () => this.goTo(r)); }
    if (!this.remotes.size && this.status === 'online') list.appendChild(el('div', 'dim', 'Nobody else here yet. Share the game and send your friends the link, or meet in a private session.')); body.appendChild(list);
    const ses = el('div', 'netrow'); ses.appendChild(el('span', null, 'Private session code: ')); const si = el('input'); si.maxLength = 40; si.placeholder = 'e.g. banana-crew'; si.value = this.sessionName || ''; si.addEventListener('keydown', e => e.stopPropagation()); ses.appendChild(si);
    const jb = el('button', null, this.sessionName ? 'Switch' : 'Join'); jb.addEventListener('click', () => this.joinSession(si.value || Math.random().toString(36).slice(2, 8))); ses.appendChild(jb);
    if (this.sessionName) { const lb = el('button', null, 'Back to public lobby'); lb.addEventListener('click', () => this.leaveSession()); ses.appendChild(lb); } if (this.status === 'online') body.appendChild(ses);
    body.appendChild(el('div', 'dim small', 'Everyone keeps their own traffic, pedestrians and Animal Control; you see each other, chat, bump cars, slap (PvP) and play tag. Esc or O closes this.')); }
  goTo(r) { const g = this.g, p = g.player, q = r.p.pos; if (g.systems.captureLevel > 0) { this.toast("Can't warp while Animal Control is after you."); return; } if (r.last && r.last.rg === 'inside') { this.toast(`${r.name()} is indoors right now.`); return; }
    if (p.vehicle) g.vehicles.exit(); const a = Math.random() * TAU; p.pos = [q[0] + Math.sin(a) * 3, q[1] + 0.5, q[2] + Math.cos(a) * 3]; p.vel = [0, 0, 0]; p.state = 'air'; g.cam.snap = true; g.ui.closeAll(); this.toast(`Warped to ${r.name()}`); }
}
