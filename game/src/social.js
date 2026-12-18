// ============================================================================ social.js - Bananagram (the city's photo app) + selfie camera
// Take photos (P, or the phone's Camera), flip to a selfie with F, and post them: B snaps and posts at once, or pick one
// from your Gallery in the Bananagram app. Likes, comments and followers depend on what's in the picture: a selfie on top
// of a moving bus with Animal Control after you beats a sunset in the park. Followers unlock paying sponsors. The city
// posts too: people photograph you mid-crime, and online players' posts show up in your feed.
'use strict';
const BG_SPONSORS = [[50, 'Peel & Co. Sunglasses', 250], [200, 'Mango Cola', 600], [1000, 'Bananaphone', 1500], [5000, 'Gorilla Grips', 4000], [20000, 'Jungle Juice', 10000], [100000, 'Port Mango Tourism Board', 25000]];
const BG_PEOPLE = ['coco_loco', 'brayden_vale', 'mango_mia', 'tourist_tina', 'surfer_sol', 'gran_gloria', 'deejay_dex', 'nina_nails', 'pastor_pete', 'kayla.k', 'big_tuna', 'reef_rita', 'officer_o_hara', 'banana_ben', 'lil_peel'];
const BG_CM = {
  any: ['😂😂😂', 'iconic', 'no way 😳', 'who let him have a phone', 'living his best life', '🔥🔥', 'this city is wild', 'lmaooo', 'certified Port Mango moment', 'ok but the lighting 😍'],
  selfie: ['the confidence 😭', 'cute fur ngl', 'main character energy', 'smile for the cameras!'],
  wanted: ['ANIMAL CONTROL IS RIGHT BEHIND YOU', 'bro is posting DURING the chase 💀', 'reported 🚨', 'run monkey run', 'the audacity'],
  roof: ['GET OFF THE BUS 😭', 'my bus driver is screaming', 'roof rider supremacy 🚌', 'this is how I want to commute'],
  water: ['the reef looks unreal 🐠', 'can monkeys even swim??', 'ocean vibes 🌊'],
  car: ['is that... your car?', 'nice whip 👀', 'that car looks stolen tbh', 'vroom vroom'],
  night: ['city lights 🌃', 'night shift', 'go to sleep 😭'],
};
const BG_CAP = {
  selfie: ['Selfie in {area} 🍌', 'Me, myself and {area}', 'Feeling cute, might rob a bank later', 'Hi from {area} 👋'],
  wanted: ['Animal Control can\'t catch me 😎 #wanted', 'Running from the law in {area} 🚨', 'They\'ll never take me alive 🐒'],
  roof: ['Riding on top of a {roof} like a legend 🚌', 'Best seat on the {roof}', 'Commute: roof class'],
  water: ['Down where the fish are 🐠', 'Ocean days 🌊', 'Swim break in {area}'],
  car: ['New whip: {veh} 🏎️', 'Cruising {area} in the {veh}', 'Borrowed it. Will return it. Maybe.'],
  night: ['Port Mango by night 🌙', '{area} after dark ✨'],
  any: ['Vibes in {area} ✨', 'Just {area} things', 'Another day in Port Mango 🌴', 'Postcard from {area}'],
};
const bgPick = a => a[Math.floor(Math.random() * a.length)];
const bgFmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'k' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'k' : String(Math.round(n));

class Social {
  constructor(g) { this.g = g; this.unseen = 0; this.toastT = 0; this.npcT = 40 + Math.random() * 30; this.crimes = []; this.spotPending = false; this.lastPostT = 0;
    let s = {}; try { s = JSON.parse(localStorage.getItem('ps-bgram') || '{}') || {}; } catch (e) { }
    this.st = Object.assign({ handle: 'pockets_' + (100 + Math.floor(Math.random() * 900)), followers: 0, fol: 0, ms: 0, posts: [], feed: [], seq: 1 }, s);
    if (!Array.isArray(this.st.posts)) this.st.posts = []; if (!Array.isArray(this.st.feed)) this.st.feed = []; this.save(); }
  save() { try { localStorage.setItem('ps-bgram', JSON.stringify(this.st)); } catch (e) { this.st.posts = this.st.posts.slice(0, 6); try { localStorage.setItem('ps-bgram', JSON.stringify(this.st)); } catch (e2) { } } }
  // ---------------------------------------------------------------- what's in the picture
  context() { const g = this.g, p = g.player, S = g.systems, h = g.dayTime * 24; const c = { area: (g.ui && g.ui.areaName) || 'Port Mango', wanted: Math.round(S.captureLevel || 0), veh: p.vehicle ? p.vehicle.name : null, roof: p.ride && p.ride.alive ? p.ride.spec.name : null,
      water: p.underwater ? 'under' : p.state === 'swim' ? 'swim' : null, night: h < 5.5 || h > 19.5, selfie: !!g.cam.selfie, filter: g.ui ? g.ui.photoFilter : 0, speed: p.vehicle ? Math.round(Math.hypot(p.vehicle.vel[0], p.vehicle.vel[1])) : 0 };
    if (p.ride && p.ride.alive) c.speed = Math.round(Math.hypot(p.ride.vel[0], p.ride.vel[1])); return c; }
  kinds(c) { const k = []; if (c.wanted > 0) k.push('wanted'); if (c.roof) k.push('roof'); if (c.water) k.push('water'); if (c.veh) k.push('car'); if (c.selfie) k.push('selfie'); if (c.night) k.push('night'); k.push('any'); return k; }
  caption(c) { const k = this.kinds(c)[0]; return bgPick(BG_CAP[k]).replace('{area}', c.area).replace('{roof}', (c.roof || 'bus').replace(/^City /, '')).replace('{veh}', c.veh || 'car'); }
  hype(c) { let m = 1; if (c.selfie) m *= 1.35; if (c.roof) m *= 1.4 + Math.min(1, c.speed / 15); if (c.wanted) m *= 1 + 0.6 * c.wanted; if (c.veh) m *= 1.2 + Math.min(0.6, c.speed / 40); if (c.water === 'under') m *= 1.7; else if (c.water) m *= 1.25; if (c.night) m *= 1.15; if (c.filter) m *= 1.1; return m; }
  // ---------------------------------------------------------------- posting
  post(img, c, cap) { const g = this.g, now = Date.now(); c = c || this.context(); let m = this.hype(c); if (now - this.lastPostT < 60000) m *= 0.55;          // spamming the feed wears people out
    this.lastPostT = now; const f = this.st.followers; const target = Math.max(3, Math.round((12 + f * 0.35) * m * (0.7 + Math.random() * 0.6)));
    const P = { id: this.st.seq++, by: 'me', img, cap: cap || this.caption(c), c, t: now, likes: 0, target, cm: [], cmT: 4 + Math.random() * 6, hot: 150 };
    this.st.posts.unshift(P); if (this.st.posts.length > 15) this.st.posts.length = 15; this.save();
    g.ui.toast(`🍌 Posted to Bananagram: "${P.cap}"`, 3); g.audio.play('ui');
    const on = g.online; if (on && on.status === 'online' && on.plus) try { on.plus.send('bgpost', P.cap.slice(0, 90), c.area.slice(0, 30)); } catch (e) { }
    return P; }
  // a photo just taken: remember what was in it (and post it, if B was pressed)
  onSnap(postNow) { const ph = this.g.phone; if (!ph || !ph.photos.length) return; const c = this.context(); ph.photoMeta = ph.photoMeta || []; ph.photoMeta.unshift(c); ph.photoMeta.length = Math.min(ph.photoMeta.length, ph.photos.length); try { localStorage.setItem('ps-gallery-meta', JSON.stringify(ph.photoMeta)); } catch (e) { }
    if (postNow) this.post(ph.photos[0], c); }
  // ---------------------------------------------------------------- the city talks
  npcPost(text, img, by) { const P = { id: this.st.seq++, by: by || bgPick(BG_PEOPLE), img: img || null, cap: text, t: Date.now(), likes: Math.round(5 + Math.random() * 300), target: 0, cm: [] }; this.st.feed.unshift(P); if (this.st.feed.length > 25) this.st.feed.length = 25; this.unseen++; this.save(); return P; }
  npcTick() { const g = this.g, S = g.systems, p = g.player, now = Date.now(), recent = this.crimes.filter(q => now - q.t < 120000);
    if (recent.length && Math.random() < 0.7) { const q = bgPick(recent), near = g.npcs && g.npcs.peds ? g.npcs.peds.some(n => !(n.knock > 0) && Math.hypot(n.pos[0] - p.pos[0], n.pos[2] - p.pos[2]) < 30) : true;
      const line = bgPick([`did anyone else just see a monkey ${q.why} in ${q.area}??`, `MONKEY ON THE LOOSE in ${q.area} 😭 (${q.why})`, `${q.area} is not safe today. a monkey. ${q.why}. i can't`, `Port Mango news: monkey suspect wanted for "${q.why}" 🚨`]);
      if (near && (S.captureLevel || 0) >= 1) { this.spotPending = line; return; }          // they filmed it: the next frame becomes the picture
      this.npcPost(line); this.note(`🍌 Bananagram: someone posted about you!`); return; }
    const pool = ['Rainbow Reef is unreal today 🐠 #PortMango', 'traffic on the bridge AGAIN 🙄', 'who keeps riding on top of the buses??', 'best tacos in the city, fight me 🌮', 'the pond in Banyan Park has turtles now 🐢', 'sunset from Palm Walk 🌅', 'Animal Control vans everywhere today. what is going on', 'saw a whale off the coast!!! 🐋', 'Coconut Grove block party this weekend 🎉', 'Palm Heights view at night >>>', 'monkey sightings up 400% this month, says the news', 'my car got jacked by a MONKEY. a MONKEY.'];
    this.npcPost(bgPick(pool)); }
  onCrime(why) { this.crimes.push({ why: String(why || 'cause chaos').replace(/_/g, ' '), area: (this.g.ui && this.g.ui.areaName) || 'Port Mango', t: Date.now() }); if (this.crimes.length > 8) this.crimes.shift(); }
  note(t) { if (this.toastT > 0) return; this.toastT = 6; this.g.ui.toast(t, 2.4); }
  // ---------------------------------------------------------------- likes, comments, followers, sponsors
  update(dt) { const g = this.g; if (!g.started) return; this.toastT -= dt; this.npcT -= dt; if (this.npcT <= 0) { this.npcT = 55 + Math.random() * 60; try { this.npcTick(); } catch (e) { } }
    let dirty = false;
    for (const P of this.st.posts) { if (!(P.hot > 0)) continue; P.hot -= dt; const before = P.likes; P.likes = Math.min(P.target, P.likes + Math.max(dt * 0.5, (P.target - P.likes) * dt * 0.045)); const got = Math.floor(P.likes) - Math.floor(before);
      if (got > 0) { dirty = true; this.st.fol += got * (0.3 + 0.12 * Math.min(2, this.hype(P.c || {}))); const nf = Math.floor(this.st.fol); if (nf > 0) { this.st.followers += nf; this.st.fol -= nf; }
        for (const m of [10, 50, 100, 500, 1000, 5000, 10000]) if (before < m && P.likes >= m) { this.note(`❤️ Your post hit ${bgFmt(m)} likes!`); this.unseen++; } }
      P.cmT -= dt; if (P.cmT <= 0 && P.cm.length < 6 && P.target > 4) { P.cmT = 7 + Math.random() * 14; const k = this.kinds(P.c || {}); const pool = BG_CM[bgPick(k)] || BG_CM.any; const who = bgPick(BG_PEOPLE), t = bgPick(pool); P.cm.push([who, t]); dirty = true; this.unseen++; this.note(`💬 @${who}: ${t}`); } }
    const next = BG_SPONSORS[this.st.ms]; if (next && this.st.followers >= next[0]) { this.st.ms++; dirty = true; g.systems.earn(next[2], 'sponsor'); g.ui.toast(`🤝 ${next[1]} wants to sponsor you: +$${next[2]}`, 4); if (g.phone) g.phone.text(next[1], `Love your Bananagram! ${bgFmt(next[0])} followers 🍌 Here's $${next[2]} to keep posting. Tag us!`); }
    if (dirty) { this.saveT = (this.saveT || 0) - dt; if (this.saveT <= 0) { this.saveT = 3; this.save(); } } }
  // ---------------------------------------------------------------- phone screens
  rows(ph) { const g = this.g, R = [], sub = ph.sub, me = '@' + this.st.handle; this.unseen = 0;
    if (sub === 'pick') { const M = ph.photoMeta || []; if (!ph.photos.length) R.push({ i: '📷', t: 'No photos yet', s: 'Press P (or open Camera), then Enter. F flips to a selfie.', dim: true });
      ph.photos.forEach((u, i) => { const c = M[i] || { area: 'Port Mango' }; R.push({ img: u, t: this.caption(c), s: `${c.area}${c.selfie ? ' · selfie' : ''}${c.roof ? ' · on a ' + c.roof : ''}${c.wanted ? ' · wanted ' + '★'.repeat(c.wanted) : ''}`, act: () => { this.post(u, c); ph.back(); } }); }); return R; }
    if (typeof sub === 'string' && sub.startsWith('p:')) { const id = +sub.slice(2), P = this.st.posts.find(q => q.id === id) || this.st.feed.find(q => q.id === id); if (!P) return R; const mine = P.by === 'me';
      if (P.img) R.push({ img: P.img, big: true, t: '' }); R.push({ i: mine ? '🐒' : '👤', t: `${mine ? me : '@' + P.by}: ${P.cap}`, s: this.ago(P.t) });
      R.push({ i: '❤️', t: `${bgFmt(P.likes)} likes`, s: mine && P.hot > 0 ? 'still going up…' : '' }); for (const [w, t] of P.cm || []) R.push({ i: '💬', t: '@' + w, s: t });
      if (mine) R.push({ i: '🗑', t: 'Delete post', act: () => { this.st.posts = this.st.posts.filter(q => q !== P); this.save(); ph.back(); } }); return R; }
    const next = BG_SPONSORS[this.st.ms]; const likes = this.st.posts.reduce((a, q) => a + Math.floor(q.likes), 0);
    R.push({ i: '🐒', t: `${me} · ${bgFmt(this.st.followers)} followers`, s: `${this.st.posts.length} posts · ${bgFmt(likes)} likes${next ? ` · next sponsor at ${bgFmt(next[0])}` : ' · fully sponsored'}` });
    R.push({ i: '🤳', t: 'Take a selfie', s: 'F flips the camera · Enter saves · B posts it', act: () => { ph.close(); g.ui.open('photo'); g.cam.selfie = true; g.cam.sYaw = null; g.ui.toast('🤳 Selfie: mouse to frame · W/S zoom · E pose · B post · F flip · P close', 4); } });
    R.push({ i: '🖼', t: 'Post from your Gallery', s: `${ph.photos.length} photo${ph.photos.length === 1 ? '' : 's'}`, act: () => ph.go('social', 'pick') });
    const all = [...this.st.posts, ...this.st.feed].sort((a, b) => b.t - a.t).slice(0, 24);
    for (const P of all) { const mine = P.by === 'me'; R.push({ img: P.img || null, i: P.img ? null : mine ? '🐒' : P.net ? '🌐' : '👤', t: `${mine ? me : '@' + P.by}: ${P.cap}`, s: `❤️ ${bgFmt(P.likes)} · 💬 ${(P.cm || []).length} · ${this.ago(P.t)}`, act: () => ph.go('social', 'p:' + P.id) }); }
    return R; }
  ago(t) { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + 'm' : s < 86400 ? Math.floor(s / 3600) + 'h' : Math.floor(s / 86400) + 'd'; }
}

// ---------------------------------------------------------------- hooks
(() => { const hook = () => { if (typeof Phone === 'undefined' || typeof UI === 'undefined' || typeof Game === 'undefined' || typeof Camera === 'undefined') return setTimeout(hook, 100); if (Phone.prototype._bg) return; Phone.prototype._bg = true;
    const soc = g => g.social || (g.social = new Social(g));
    const PU = Phone.prototype.update; Phone.prototype.update = function (dt, input) { if (!this.photoMeta) { try { this.photoMeta = JSON.parse(localStorage.getItem('ps-gallery-meta') || '[]') || []; } catch (e) { this.photoMeta = []; } } const r = PU.call(this, dt, input); try { soc(this.g).update(dt); } catch (e) { console.warn('bananagram', e); } return r; };
    const PR = Phone.prototype.rows; Phone.prototype.rows = function () { if (this.app === 'social') return soc(this.g).rows(this); return PR.call(this); };
    const FF = Phone.prototype.footFor; Phone.prototype.footFor = function () { if (this.app === 'social') return this.sub == null ? 'Enter: open · likes and followers earn sponsors' : this.sub === 'pick' ? 'Enter: post this photo' : ''; return FF.call(this); };
    const TT = Phone.prototype.title; Phone.prototype.title = function () { if (this.app === 'social') return this.sub === 'pick' ? 'Pick a photo' : this.sub ? 'Post' : 'Bananagram'; return TT.call(this); };
    const SN = UI.prototype.snapshot; UI.prototype.snapshot = function (...a) { SN.apply(this, a); const g = this.g, post = this.postNext; this.postNext = false; try { soc(g).onSnap(post); } catch (e) { } if (post) { const box = document.getElementById('photobox'); if (box) box.style.display = 'none'; } };
    // photo mode: F flips to a selfie, B snaps and posts
    const HI = UI.prototype.handleInput; UI.prototype.handleInput = function (i) { const g = this.g; if (g.mode === 'photo' && i.pressed) { if (i.pressed.KeyF) { g.cam.selfie = !g.cam.selfie; g.cam.sYaw = null; this.toast(g.cam.selfie ? '🤳 Selfie camera' : '📷 Free camera', 1.2); if (g.cam.selfie) g.player.anim.expr = 'pose'; } if (i.pressed.KeyB) { this.snapPending = true; this.postNext = true; } } return HI.call(this, i); };
    const CA = UI.prototype.closeAll; UI.prototype.closeAll = function (...a) { if (this.g.cam) this.g.cam.selfie = false; return CA.apply(this, a); };
    // the selfie camera: held at arm's length in front of the monkey, looking back at it
    const UF = Camera.prototype.updateFree; Camera.prototype.updateFree = function (dt, input, player) { if (!this.selfie) return UF.call(this, dt, input, player);
      if (this.sYaw == null) { this.sYaw = player.yaw; this.sPitch = 0.12; this.sDist = player.vehicle ? 2.6 : 1.5; }
      this.sYaw -= input.mdx * 0.004; this.sPitch = clamp(this.sPitch + input.mdy * 0.003, -0.45, 1.0); this.sDist = clamp(this.sDist - (input.z || 0) * dt * 1.6, 0.8, 5);
      const hy = player.vehicle ? 1.3 : 0.95, h = [player.pos[0], player.pos[1] + hy, player.pos[2]], c = Math.cos(this.sPitch);
      this.eye = [h[0] + Math.sin(this.sYaw) * c * this.sDist, h[1] + Math.sin(this.sPitch) * this.sDist + 0.08, h[2] + Math.cos(this.sYaw) * c * this.sDist]; this.target = h; this.freePos = null; };
    // people film you: right after a frame is drawn, it can become a stranger's post
    const SR = Game.prototype.safeRender; Game.prototype.safeRender = function (dt) { SR.call(this, dt); const s = this.social; if (!s || !s.spotPending || window.__noRender) return; const line = s.spotPending; s.spotPending = false;
      try { const c = this.canvas, off = document.createElement('canvas'); off.width = 240; off.height = Math.max(1, Math.round(240 * c.height / c.width)); off.getContext('2d').drawImage(c, 0, 0, off.width, off.height); s.npcPost(line, off.toDataURL('image/jpeg', 0.7)); } catch (e) { s.npcPost(line); }
      s.note('📸 Someone filmed you and posted it on Bananagram!'); };
    // crimes feed the gossip
    const RC = Systems.prototype.raiseCapture; Systems.prototype.raiseCapture = function (n, why, ...a) { const r = RC.call(this, n, why, ...a); try { if (this.g && n > 0) soc(this.g).onCrime(why); } catch (e) { } return r; };
    // online players' posts
    if (typeof OnlinePlus !== 'undefined') { const H = OnlinePlus.prototype.handle; OnlinePlus.prototype.handle = function (r, type, a) { if (type !== 'bgpost') return H.call(this, r, type, a);
        const s = soc(this.g), cap = cleanText(a[0], 90), area = cleanText(a[1], 30); if (!cap) return; const P = s.npcPost(cap + (area ? ` · ${area}` : ''), null, cleanText(r.name(), 24) || 'player'); P.net = true; this.addFeed && this.addFeed(`🍌 ${cleanText(r.name(), 24)} posted on Bananagram`); }; }
  }; hook(); })();
