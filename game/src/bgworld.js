// ============================================================================ bgworld.js - Bananagram World: one feed for every player
// Posts you make on Bananagram also go out to everyone playing, anywhere: through public Nostr relays (a worldwide, open
// network of message relays; works on GitHub Pages and any site) and, live, to the players in your online room.
// Likes, reactions and comments come back the same way. You can add other players as friends and hide anyone.
//
// Only game pictures, by design: a shared post carries no image. It carries the photo's "recipe" (where the camera was,
// what it looked at, the time of day, the filter, where your monkey stood) and every player's own game takes the photo
// again from it. Captions, reactions and comments are picked from the game's own lists, and nicknames are short plain
// names, so nothing anyone types or uploads ever reaches another player's screen.
'use strict';
const BGW_TAG = 'grantheftbanana-v1', BGW_KIND = 30078, BGW_RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://relay.nostr.band'];
const BGW_LIBS = ['https://cdn.jsdelivr.net/npm/nostr-tools@2.7.2/+esm', 'https://esm.sh/nostr-tools@2.7.2'];
const BGW_REACTS = [['like', '❤️'], ['lol', '😂'], ['wow', '😮'], ['fire', '🔥'], ['monkey', '🐒']];
const BGW_SAY = ['Nice shot!', 'Where is this?', 'LOL', 'Iconic 🍌', 'Wild!', 'Respect', 'RUN!!', 'Best view in Port Mango', 'Take me there', 'GG'];
const BGW_BLOCK = /(fuck|shit|bitch|cunt|dick|cock|pussy|nigg|fag|slut|whore|rape|nazi|porn|sex|kill|hitler)/i;
const bgwNum = (v, lo, hi, d) => Number.isFinite(+v) ? clamp(+v, lo, hi) : d, bgwV3 = (a, m) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite) ? a.map(v => clamp(v, -m, m)) : null;

class BgWorld {
  constructor(g) { this.g = g; this.posts = new Map(); this.byId = new Map(); this.reacts = new Map(); this.thumbs = new Map(); this.queue = []; this.status = 'offline'; this.mine = new Set();
    const L = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch (e) { return d; } };
    this.friends = new Set(L('ps-bgw-friends', [])); this.hidden = new Set(L('ps-bgw-hidden', [])); this.sharing = L('ps-bgw-share', true) !== false; this.start(); }
  save() { try { localStorage.setItem('ps-bgw-friends', JSON.stringify([...this.friends])); localStorage.setItem('ps-bgw-hidden', JSON.stringify([...this.hidden])); localStorage.setItem('ps-bgw-share', JSON.stringify(this.sharing)); } catch (e) { } }
  // ---------------------------------------------------------------- the worldwide part (Nostr)
  async lib() { if (window.__nostrMock) return window.__nostrMock; for (const u of BGW_LIBS) { try { const m = await import(/* webpackIgnore: true */ u); if (m && m.SimplePool && m.finalizeEvent) return m; } catch (e) { } } throw new Error('no nostr'); }
  async start() { try { const NT = this.NT = await this.lib(); let sk = null; try { const a = JSON.parse(localStorage.getItem('ps-bgw-key') || 'null'); if (Array.isArray(a) && a.length === 32) sk = new Uint8Array(a); } catch (e) { }
      if (!sk) { sk = NT.generateSecretKey(); try { localStorage.setItem('ps-bgw-key', JSON.stringify(Array.from(sk))); } catch (e) { } } this.sk = sk; this.pk = NT.getPublicKey(sk); this.pool = new NT.SimplePool(); this.status = 'connecting';
      this.sub = this.pool.subscribeMany(BGW_RELAYS, [{ kinds: [BGW_KIND], '#t': [BGW_TAG], limit: 80 }, { kinds: [7], '#t': [BGW_TAG], limit: 600 }], { onevent: e => this.onNostr(e), oneose: () => { this.status = 'online'; } });
      setTimeout(() => { if (this.status === 'connecting') this.status = 'online'; }, 8000); } catch (e) { this.status = 'offline'; } }
  publishNostr(kind, tags, content) { if (!this.pool || !this.sk) return null; try { const ev = this.NT.finalizeEvent({ kind, created_at: Math.floor(Date.now() / 1000), tags: [...tags, ['t', BGW_TAG]], content }, this.sk);
      try { const r = this.pool.publish(BGW_RELAYS, ev); if (Array.isArray(r)) r.forEach(q => q && q.catch && q.catch(() => { })); } catch (e) { } this.onNostr(ev); return ev; } catch (e) { return null; } }
  onNostr(e) { if (!e || typeof e !== 'object' || typeof e.id !== 'string' || typeof e.pubkey !== 'string') return; const tags = Array.isArray(e.tags) ? e.tags : [];
    if (e.kind === BGW_KIND) { let o = null; try { o = JSON.parse(String(e.content).slice(0, 4000)); } catch (x) { return; } this.addPost(o, 'n:' + e.id, 'n:' + e.pubkey, (+e.created_at || 0) * 1000); }
    else if (e.kind === 7) { const t = tags.find(q => Array.isArray(q) && q[0] === 'e'); if (!t) return; this.addReact('n:' + String(t[1]).slice(0, 80), 'n:' + e.pubkey, String(e.content).slice(0, 8), (+e.created_at || 0) * 1000); } }
  // ---------------------------------------------------------------- posts and reactions, from anywhere, checked
  clean(o) { if (!o || typeof o !== 'object' || o.v !== 1) return null; const id = String(o.id || ''); if (!/^[a-z0-9]{6,16}$/.test(id)) return null;
    let nick = String(o.nick || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16); if (nick.length < 3 || BGW_BLOCK.test(nick)) nick = 'monkey_' + id.slice(0, 4);
    const ck = Object.keys(BG_CAP).includes(o.ck) || o.ck === 'animal' ? o.ck : 'any', ci = Math.floor(bgwNum(o.ci, 0, 9, 0));
    const areas = new Set([...Object.values(typeof DISTRICT_NAMES !== 'undefined' ? DISTRICT_NAMES : {}), ...Object.values(typeof REGION_NAMES !== 'undefined' ? REGION_NAMES : {}), ...Object.values(typeof ISLAND_TOWNS !== 'undefined' ? ISLAND_TOWNS : {}).map(t => t.name), 'Port Mango']);
    const area = areas.has(o.area) ? o.area : 'Port Mango', names = new Set(Object.values(typeof FAUNA !== 'undefined' ? FAUNA : {}).map(f => f.name));
    const an = names.has(o.an) ? o.an : null, vk = o.vk && VEH[o.vk] ? o.vk : null, rf = o.rf && VEH[o.rf] ? o.rf : null;
    const r = o.r && typeof o.r === 'object' ? { e: bgwV3(o.r.e, 6000), t: bgwV3(o.r.t, 6000), f: bgwNum(o.r.f, 0.3, 1.7, 1.05), d: bgwNum(o.r.d, 0, 1, 0.5), fl: Math.floor(bgwNum(o.r.fl, 0, 4, 0)), pp: bgwV3(o.r.pp, 6000), py: bgwNum(o.r.py, -10, 10, 0) } : null;
    if (r && (!r.e || !r.t)) return null; return { v: 1, id, nick, ck, ci, area, an, vk, rf, w: Math.floor(bgwNum(o.w, 0, 5, 0)), sf: !!o.sf, r }; }
  caption(P) { const fill = s => s.replace('{area}', P.area).replace('{roof}', (P.rf ? VEH[P.rf].name : 'bus').replace(/^City /, '')).replace('{veh}', P.vk ? VEH[P.vk].name : 'car');
    if (P.ck === 'animal' && P.an) { const a = P.an.toLowerCase(), F = Object.values(FAUNA).find(f => f.name === P.an), ic = F ? F.icon : '🐾', L = [`Met a wild ${a} ${ic}`, `${P.an} spotted in ${P.area}! ${ic}`, `Me and my new friend the ${a} ${ic}`, `Nature is healing ${ic}`]; return L[P.ci % L.length]; } const L = BG_CAP[P.ck] || BG_CAP.any; return fill(L[P.ci % L.length]); }
  isMine(P) { return this.mine.has(P.id) || P.who === 'me' || (!!this.pk && P.who === 'n:' + this.pk); }
  addPost(o, key, who, t) { const P = this.clean(o); if (!P || this.posts.has(key)) return; const ex = this.byId.get(P.id);
    if (ex) { const E = this.posts.get(ex); if (E && key.startsWith('n:') && !ex.startsWith('n:')) { const m = this.reacts.get(ex); if (m) { this.reacts.delete(ex); const n = this.reacts.get(key) || new Map(); m.forEach((v, k) => n.set(k, v)); this.reacts.set(key, n); }
        this.posts.delete(ex); E.key = key; if (E.who !== 'me') E.who = who; this.posts.set(key, E); this.byId.set(P.id, key); } return; }
    P.key = key; P.who = who; P.t = Math.min(Date.now(), t || Date.now()); P.text = this.caption(P); this.byId.set(P.id, key); this.posts.set(key, P); if (this.posts.size > 120) { const old = [...this.posts.values()].sort((a, b) => a.t - b.t)[0]; this.posts.delete(old.key); this.byId.delete(old.id); this.reacts.delete(old.key); }
    if (!this.isMine(P) && !this.hidden.has(who) && this.g.social) { this.g.social.unseen++; if (this.friends.has(who)) this.g.social.note(`👥 @${P.nick} posted: ${P.text}`); } }
  addReact(key, who, k, t) { if (!BGW_REACTS.some(r => r[0] === k) && !/^c[0-9]$/.test(k)) return; let m = this.reacts.get(key); if (!m) { m = new Map(); this.reacts.set(key, m); } const id = who + ':' + k; if (m.has(id)) return; m.set(id, { who, k, t: t || Date.now() });
    const P = this.posts.get(key); if (P && this.isMine(P) && who !== this.meWho(key) && who !== 'me' && !this.hidden.has(who) && this.g.social) { this.g.social.unseen++; this.g.social.note(/^c/.test(k) ? `💬 Someone commented: ${BGW_SAY[+k[1]]}` : `${(BGW_REACTS.find(r => r[0] === k) || [0, '❤️'])[1]} Someone in the world reacted to your post`); } }
  meWho(key) { return String(key).startsWith('n:') ? 'n:' + this.pk : 'room:me'; }
  // ---------------------------------------------------------------- sharing my post
  nick() { const on = this.g.online, s = this.g.social; const n = String((on && on.nick) || '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 16); return n.length >= 3 && !BGW_BLOCK.test(n) ? n : s ? s.st.handle : 'monkey'; }
  share(c, cap) { if (!this.sharing || !c) return; const id = Math.random().toString(36).slice(2, 12).replace(/[^a-z0-9]/g, 'x').padEnd(8, '0'); this.mine.add(id);
    const kinds = this.g.social ? this.g.social.kinds(c) : ['any'], ck = c.animal ? 'animal' : kinds[0] || 'any', o = { v: 1, id, nick: this.nick(), ck, ci: Math.floor(Math.random() * 4), area: c.area, an: c.animal || null, vk: c.vkind || null, rf: c.rkind || null, w: c.wanted || 0, sf: !!c.selfie, r: c.rc || null };
    if (cap) { const C = this.clean(o); if (C) find: for (const k of [...(c.animal ? ['animal'] : []), ...kinds, 'any']) for (let i = 0; i < 4; i++) if (this.caption(Object.assign(C, { ck: k, ci: i })) === cap) { o.ck = k; o.ci = i; break find; } }          // the same words you saw when you posted
    this.addPost(o, 'local:' + id, 'me', Date.now()); this.publishNostr(BGW_KIND, [['d', 'gtb-' + id]], JSON.stringify(o)); const on = this.g.online; if (on && on.status === 'online' && on.plus) try { on.plus.send('bgw', JSON.stringify(o)); } catch (e) { } }
  react(P, k) { const ev = String(P.key).startsWith('n:') ? this.publishNostr(7, [['e', P.key.slice(2)]], k) : null; if (!ev) this.addReact(P.key, 'me', k, Date.now());
    const on = this.g.online; if (on && on.status === 'online' && on.plus) try { on.plus.send('bgr', P.id, k); } catch (e) { } }
  counts(P) { const m = this.reacts.get(P.key), c = {}; let likes = 0, cm = []; if (m) for (const r of m.values()) { if (r.k[0] === 'c') cm.push(r); else { c[r.k] = (c[r.k] || 0) + 1; likes++; } } return { c, likes, cm: cm.sort((a, b) => a.t - b.t) }; }
  iReacted(P, k) { const m = this.reacts.get(P.key); return !!m && (m.has(this.meWho(P.key) + ':' + k) || m.has('me:' + k)); }
  list(which) { return [...this.posts.values()].filter(P => !this.hidden.has(P.who) && (which !== 'friends' || this.friends.has(P.who))).sort((a, b) => b.t - a.t).slice(0, 40); }
  // ---------------------------------------------------------------- taking the photo again, in this player's own game
  thumb(P) { if (!P.r || P.r.e[1] > INT_Y - 100) return null; const t = this.thumbs.get(P.key); if (t) return t; if (!this.queue.includes(P.key)) this.queue.push(P.key); return null; }
  renderNext() { const g = this.g; if (!this.queue.length || window.__noRender || !g.R) return; const key = this.queue.shift(), P = this.posts.get(key); if (!P || !P.r) return; const r = P.r, cam = g.cam, rig = g.player.rig;
    const I = g.interiors, sv = { eye: cam.eye, target: cam.target, fov: cam.fov, day: g.dayTime, rp: rig.pos, ry: rig.yaw, rot: rig.rot.slice(), tr: rig.trans.slice(), tilt: rig.tilt, roll: rig.roll, mode: g.mode, cur: I ? I.cur : null }; let url = null;
    try { cam.eye = r.e.slice(); cam.target = r.t.slice(); cam.fov = r.f; g.dayTime = r.d; g.mode = 'photo'; if (I) I.cur = null; if (r.pp) { rig.pos = r.pp.slice(); rig.yaw = r.py; } else rig.pos = [0, -900, 0]; rig.rot.fill(0); rig.trans.fill(0); rig.tilt = rig.roll = 0; rig.update(0);          // standing, whatever you happen to be doing
      g.render(0); const c = g.canvas, off = document.createElement('canvas'); off.width = 240; off.height = Math.max(1, Math.round(240 * c.height / c.width)); const x = off.getContext('2d'); x.filter = UI.FILTERS[r.fl] || 'none'; x.drawImage(c, 0, 0, off.width, off.height); url = off.toDataURL('image/jpeg', 0.75); }
    catch (e) { url = null; } finally { cam.eye = sv.eye; cam.target = sv.target; cam.fov = sv.fov; g.dayTime = sv.day; g.mode = sv.mode; if (I) I.cur = sv.cur; rig.pos = sv.rp; rig.yaw = sv.ry; rig.rot.set(sv.rot); rig.trans.set(sv.tr); rig.tilt = sv.tilt; rig.roll = sv.roll; try { rig.update(0); } catch (e) { } }
    try { g.render(0); } catch (e) { }          // and draw the real view again at once, so there's no flash of somewhere else
    if (url) { this.thumbs.set(key, url); if (this.thumbs.size > 60) this.thumbs.delete(this.thumbs.keys().next().value); } }
  // ---------------------------------------------------------------- the phone screens
  rows(ph, sub) { const R = [], g = this.g, ago = t => g.social.ago(t);
    if (sub === 'world' || sub === 'friends') { const L = this.list(sub); R.push({ i: sub === 'world' ? '🌍' : '👥', t: sub === 'world' ? `Bananagram World · ${this.status}` : `Friends · ${this.friends.size}`, s: sub === 'world' ? 'Posts from players everywhere. Their photos are taken again in your game.' : 'Add friends from any post in the World feed' });
      if (!L.length) R.push({ i: '🍃', t: sub === 'world' ? (this.status === 'offline' ? 'Can\'t reach the world feed right now' : 'Nothing yet. Be the first: post a photo!') : 'No friends\' posts yet', dim: true });
      for (const P of L) { const n = this.counts(P); R.push({ img: this.thumb(P) || null, i: !P.r ? '📝' : P.r.e[1] > INT_Y - 100 ? '🏠' : '⏳', t: `@${P.nick}${this.friends.has(P.who) ? ' 👥' : ''}${this.isMine(P) ? ' (you)' : ''}: ${P.text}`, s: `❤️ ${n.likes} · 💬 ${n.cm.length} · ${P.area} · ${ago(P.t)}`, act: () => ph.go('social', 'w:' + P.key) }); }
      return R; }
    if (sub.startsWith('w:')) { const P = this.posts.get(sub.slice(2)); if (!P) return R; const n = this.counts(P), me = this.isMine(P);
      const img = this.thumb(P); if (img) R.push({ img, big: true, t: '' }); else if (P.r && P.r.e[1] > INT_Y - 100) R.push({ i: '🏠', t: 'Taken indoors', dim: true }); else if (P.r) R.push({ i: '⏳', t: 'Taking this photo in your game…', dim: true });
      R.push({ i: '🐒', t: `@${P.nick}: ${P.text}`, s: `${P.area}${P.an ? ' · ' + P.an : ''}${P.vk ? ' · in a ' + VEH[P.vk].name : ''}${P.w ? ' · wanted ' + '★'.repeat(P.w) : ''} · ${ago(P.t)}` });
      R.push({ i: '❤️', t: BGW_REACTS.map(([k, e]) => `${e} ${n.c[k] || 0}`).join('   '), s: 'React:' });
      for (const [k, e] of BGW_REACTS) if (!this.iReacted(P, k)) R.push({ i: e, t: `React ${e}`, act: () => this.react(P, k) });
      for (const c of n.cm) R.push({ i: '💬', t: BGW_SAY[+c.k[1]] || '…', s: c.who === 'me' || c.who === this.meWho(P.key) ? 'you' : 'a player' });
      R.push({ i: '💬', t: 'Comment…', s: 'pick something to say', act: () => ph.go('social', 'c:' + P.key) });
      if (!me) { R.push(this.friends.has(P.who) ? { i: '👥', t: `Remove @${P.nick} from friends`, act: () => { this.friends.delete(P.who); this.save(); } } : { i: '➕', t: `Add @${P.nick} as a friend`, act: () => { this.friends.add(P.who); this.save(); g.ui.toast(`👥 @${P.nick} added to your friends`, 2); } });
        R.push({ i: '🙈', t: `Hide @${P.nick}`, s: 'you won\'t see their posts again', act: () => { this.hidden.add(P.who); this.save(); ph.back(); } }); }
      if (P.r) R.push({ i: '📍', t: 'Set GPS to where this was taken', act: () => { g.waypoint = [P.r.pp ? P.r.pp[0] : P.r.t[0], P.r.pp ? P.r.pp[2] : P.r.t[2]]; g.ui.toast('📍 Waypoint set', 1.5); } });
      return R; }
    if (sub.startsWith('c:')) { const P = this.posts.get(sub.slice(2)); if (!P) return R; BGW_SAY.forEach((s, i) => R.push({ i: '💬', t: s, act: () => { this.react(P, 'c' + i); ph.back(); } })); return R; }
    return R; }
}

// ---------------------------------------------------------------- hooks
(() => { const hook = () => { if (typeof Social === 'undefined' || typeof Phone === 'undefined' || typeof Game === 'undefined') return setTimeout(hook, 100); if (Social.prototype._world) return; Social.prototype._world = true;
    const W = g => g.bgw || (g.bgw = new BgWorld(g));
    // what's in a photo now includes how to take it again
    const CX = Social.prototype.context; Social.prototype.context = function () { const c = CX.call(this), g = this.g, cam = g.cam, p = g.player; try { const r3 = a => a.map(v => Math.round(v * 100) / 100);
        c.rc = { e: r3(cam.eye), t: r3(cam.target), f: Math.round(cam.fov * 100) / 100, d: Math.round(g.dayTime * 1000) / 1000, fl: g.ui ? g.ui.photoFilter : 0, pp: p.vehicle ? null : r3(p.pos), py: Math.round(p.yaw * 100) / 100 }; c.vkind = p.vehicle ? p.vehicle.kind : null; c.rkind = p.ride && p.ride.alive ? p.ride.kind : null; } catch (e) { } return c; };
    const PO = Social.prototype.post; Social.prototype.post = function (img, c, cap) { const r = PO.call(this, img, c, cap); try { W(this.g).share(r && r.c || c || this.context(), r && r.cap); } catch (e) { } return r; };
    // the World and Friends feeds inside Bananagram
    const SR = Social.prototype.rows; Social.prototype.rows = function (ph) { const sub = ph.sub, w = W(this.g); if (typeof sub === 'string' && (sub === 'world' || sub === 'friends' || /^[wc]:/.test(sub))) return w.rows(ph, sub);
      const R = SR.call(this, ph); if (ph.sub == null) { const at = R.findIndex(r => /Post from your Gallery/.test(r.t)); const extra = [{ i: '🌍', t: 'Bananagram World', s: `${w.list('world').length} posts from players everywhere · ${w.status}`, act: () => ph.go('social', 'world') }, { i: '👥', t: 'Friends', s: `${w.friends.size} friends`, act: () => ph.go('social', 'friends') }, { i: w.sharing ? '📡' : '🔒', t: w.sharing ? 'Sharing your posts with the world: ON' : 'Sharing your posts with the world: OFF', s: 'shared posts carry your nickname and where the photo was taken', act: () => { w.sharing = !w.sharing; w.save(); } }];
        R.splice(at >= 0 ? at + 1 : R.length, 0, ...extra); } return R; };
    const TT = Phone.prototype.title; Phone.prototype.title = function () { if (this.app === 'social' && typeof this.sub === 'string') { if (this.sub === 'world') return 'Bananagram World'; if (this.sub === 'friends') return 'Friends'; if (this.sub.startsWith('w:')) return 'Post'; if (this.sub.startsWith('c:')) return 'Comment'; } return TT.call(this); };
    // one photo retaken per frame while the feed is on screen
    const SRn = Game.prototype.safeRender; Game.prototype.safeRender = function (dt) { SRn.call(this, dt); const w = this.bgw; if (w && w.queue.length && this.phone && this.phone.open && this.phone.app === 'social') { try { w.renderNext(); } catch (e) { } } };
    // the live room: posts and reactions from players online with you
    if (typeof OnlinePlus !== 'undefined') { const H = OnlinePlus.prototype.handle; OnlinePlus.prototype.handle = function (r, type, a) { if (type !== 'bgw' && type !== 'bgr') return H.call(this, r, type, a); const w = W(this.g);
        if (type === 'bgw') { let o = null; try { o = JSON.parse(String(a[0]).slice(0, 4000)); } catch (e) { return; } w.addPost(o, 'room:' + String(r.peer).slice(0, 40) + ':' + String(o && o.id).slice(0, 16), 'room:' + String(r.peer).slice(0, 40), Date.now()); }
        else { const key = w.byId.get(String(a[0] || '').slice(0, 16)), k = String(a[1] || '').slice(0, 8); if (key && !key.startsWith('n:')) w.addReact(key, 'room:' + String(r.peer).slice(0, 40), k, Date.now()); } }; }
    // start listening as soon as the game is running
    const PU = Phone.prototype.update; Phone.prototype.update = function (dt, input) { const r = PU.call(this, dt, input); if (this.g.started && !this.g.bgw) W(this.g); return r; };
  }; hook(); })();
