// ============================================================================ ui.js - HUD, phone, map, minimap, prompts, photo mode
'use strict';

class UI {
  constructor(game) {
    this.g = game; this.toasts = []; this.hits = []; this.prompt = null; this.sub = null; this.subT = 0; this.phoneTab = 'missions'; this.sel = 0; this.hud = true; this.photoFilter = 0; this.lastTab = 'missions';
    this.el = {}; ['hud', 'toasts', 'style', 'prompt', 'sub', 'phone', 'map', 'photo', 'pause', 'minimap', 'loader', 'center', 'compass', 'capture', 'reticle', 'vehicle', 'mmwrap', 'bars', 'area'].forEach(id => this.el[id] = document.getElementById(id));
    this.areaName = ''; this.areaT = 0;
    this.mini = this.el.minimap.getContext('2d'); this.mapCtx = this.el.map.querySelector('canvas').getContext('2d');
    this.buildMapImage(); this.el.loader.style.display = 'none';
    this.phoneTabs = ['missions', 'ransom', 'market', 'bases', 'skills', 'look', 'journal', 'stats', 'help'];
    this.el.phone.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t) { this.action(t.dataset.act, t.dataset.arg); e.preventDefault(); } const tab = e.target.closest('[data-tab]'); if (tab) { this.phoneTab = tab.dataset.tab; this.sel = 0; this.renderPhone(); } });
    this.el.pause.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t) this.action(t.dataset.act, t.dataset.arg); });
  }
  // pickpocket meters: how far the lift is, how close they are to noticing
  pickMeter(q) { let el = document.getElementById('pick'); if (!el) { el = document.createElement('div'); el.id = 'pick'; el.innerHTML = '<div class="pl"><span>LIFT</span><i><b></b></i></div><div class="pn"><span>NOTICE</span><i><b></b></i></div>'; document.body.appendChild(el); }
    if (!q) { el.style.display = 'none'; return; } el.style.display = 'block'; el.querySelector('.pl b').style.width = Math.round(q.lift * 100) + '%'; const nb = el.querySelector('.pn b'); nb.style.width = Math.round(q.notice * 100) + '%'; nb.style.background = q.notice > 0.7 ? '#ff4040' : q.notice > 0.4 ? '#ffb020' : '#7fd0ff'; }
  // speech bubbles above people, projected every frame
  bubble(n, text, secs) { let host = document.getElementById('bubbles'); if (!host) { host = document.createElement('div'); host.id = 'bubbles'; document.body.appendChild(host); } this.bubbles = this.bubbles || [];
    const old = this.bubbles.find(b => b.n === n); if (old) { old.el.textContent = text; old.t = secs; return; } if (this.bubbles.length >= 4) { const b = this.bubbles.shift(); b.el.remove(); }
    const el = document.createElement('div'); el.className = 'bubble'; el.textContent = text; host.appendChild(el); this.bubbles.push({ n, el, t: secs, max: secs }); }
  drawBubbles(dt) { if (!this.bubbles || !this.bubbles.length) return; const g = this.g, VP = g.VP, W = innerWidth, H = innerHeight, eye = g.cam.eye;
    for (const b of this.bubbles) { b.t -= dt; const n = b.n, h = 1.95 * (n.scale || 1) + 0.25, x = n.pos[0], y = n.pos[1] + h, z = n.pos[2];
      const cx = VP[0] * x + VP[4] * y + VP[8] * z + VP[12], cy = VP[1] * x + VP[5] * y + VP[9] * z + VP[13], cw = VP[3] * x + VP[7] * y + VP[11] * z + VP[15], dist = Math.hypot(x - eye[0], z - eye[2]);
      if (cw <= 0.1 || dist > 40 || document.body.classList.contains('photo')) { b.el.style.display = 'none'; continue; }
      b.el.style.display = ''; b.el.style.transform = `translate(${(cx / cw * 0.5 + 0.5) * W}px, ${(0.5 - cy / cw * 0.5) * H}px) translate(-50%, -100%) scale(${clamp(9 / dist, 0.6, 1)})`; b.el.style.opacity = clamp(b.t * 2, 0, 1) * clamp((40 - dist) / 8, 0, 1); }
    this.bubbles = this.bubbles.filter(b => { if (b.t > 0 && b.n.alive !== false) return true; b.el.remove(); return false; }); }
  toast(msg, secs) { this.toasts.push({ msg, t: secs || 2.5 }); if (this.toasts.length > 5) this.toasts.shift(); }
  styleHit(label, n) { this.hits.push({ label, n: Math.round(n), t: 1.2 }); if (this.hits.length > 4) this.hits.shift(); }
  say(who, text, secs) { this.sub = { who, text }; this.subT = secs || 3.5; if (who === 'Pockets') { this.g.player.anim.talkT = Math.min(secs || 3, 2.5); this.g.audio.play('chatter'); } }
  setPrompt(p) { this.prompt = p; }
  // ---------------------------------------------------------------- input / modes
  handleInput(i) {
    const g = this.g;
    if (i.esc) { if (g.mode !== 'play') this.closeAll(); else { g.paused = !g.paused; this.el.pause.style.display = g.paused ? '' : 'none'; if (g.paused) this.renderPause(); g.input.wantLock = !g.paused; if (g.paused) document.exitPointerLock(); } return; }
    if (g.paused) return;
    if (i.phone) { if (g.phone) { if (g.mode !== 'play') this.closeAll(); g.phone.toggle(); } else if (g.mode === 'phone') this.closeAll(); else this.open('phone'); return; }          /* everything opens on Pockets' own phone now */
    if (i.online) { if (g.mode === 'online') this.closeAll(); else this.open('online'); return; }
    if (i.chat && g.mode === 'play' && g.online) { g.online.openChat(); return; } if (i.wave && g.mode === 'play' && g.online) g.online.wave();
    if (i.map) { if (g.mode === 'map') this.closeAll(); else this.open('map'); return; }
    if (i.photo) { if (g.mode === 'photo') this.closeAll(); else this.open('photo'); return; }
    if (i.hud && g.mode === 'play' && !g.player.vehicle) { this.hud = !this.hud; this.el.hud.style.display = this.hud ? '' : 'none'; this.el.mmwrap.style.display = this.hud ? '' : 'none'; }
    if (g.mode === 'phone') this.phoneKeys(i);
    if (g.mode === 'photo') { if (i.num) { this.photoFilter = i.num - 1; this.applyFilter(); } if (i.enter) this.snapPending = true; if (i.interact) { g.player.anim.expr = 'pose'; } }
    if (g.mode === 'map' && i.interact) this.fastTravelSelected();
  }
  open(mode) { const g = this.g; g.mode = mode; document.body.classList.toggle('photo', mode === 'photo'); this.el.phone.style.display = mode === 'phone' ? '' : 'none'; this.el.map.style.display = mode === 'map' ? '' : 'none'; this.el.photo.style.display = mode === 'photo' ? '' : 'none'; const on = document.getElementById('online'); if (on) on.style.display = mode === 'online' ? '' : 'none'; if (mode === 'online' && g.online) g.online.renderPanel();
    if (mode !== 'photo') { g.input.wantLock = false; document.exitPointerLock(); } else { g.cam.freePos = null; }
    if (mode === 'phone') this.renderPhone(); if (mode === 'map') { this.mapSel = 0; this.mv = null; this.renderMap(); } if (mode === 'photo') this.applyFilter(); g.audio.play('uiopen'); }
  closeAll() { const g = this.g; g.mode = 'play'; document.body.classList.remove('photo'); g.canvas.style.filter = 'none'; g.paused = false; this.el.phone.style.display = 'none'; this.el.map.style.display = 'none'; this.el.photo.style.display = 'none'; this.el.pause.style.display = 'none'; const on = document.getElementById('online'); if (on) on.style.display = 'none'; g.input.wantLock = true; g.cam.snap = true; g.audio.play('ui'); }
  phoneKeys(i) { const tabs = this.phoneTabs; let ti = tabs.indexOf(this.phoneTab); if (i.pressed.KeyA || i.pressed.ArrowLeft) ti = (ti + tabs.length - 1) % tabs.length; if (i.pressed.KeyD || i.pressed.ArrowRight) ti = (ti + 1) % tabs.length;
    if (tabs[ti] !== this.phoneTab) { this.phoneTab = tabs[ti]; this.sel = 0; this.renderPhone(); } if (i.pressed.KeyW || i.pressed.ArrowUp) { this.sel = Math.max(0, this.sel - 1); this.renderPhone(); } if (i.pressed.KeyS || i.pressed.ArrowDown) { this.sel++; this.renderPhone(); }
    if (i.enter || i.interact) { const b = this.el.phone.querySelector('.row.sel [data-act]') || this.el.phone.querySelector('.row.sel'); if (b && b.dataset.act) this.action(b.dataset.act, b.dataset.arg); } }
  action(act, arg) { const g = this.g, S = g.systems; g.audio.play('ui');
    switch (act) {
      case 'resume': this.closeAll(); break;
      case 'unstuck': this.closeAll(); if (g.unstuck) g.unstuck.go(); break;
      case 'online_open': this.open('online'); break;
      case 'phone_open': this.closeAll(); if (g.phone) g.phone.show(); break;
      case 'controls': if (typeof showControls === 'function') showControls(true); break;
      case 'save': S.save(); this.toast('Game saved.'); break;
      case 'newgame': this.confirmNew = true; this.renderPause(); break;
      case 'newgame_yes': this.confirmNew = false; this.el.pause.innerHTML = '<div class="panel"><h1>STARTING OVER…</h1></div>'; g.newGame(); break;
      case 'newgame_no': this.confirmNew = false; this.renderPause(); break;
      case 'settings': this.settingsOpen = true; g.settings.render(this.el.pause); break;
      case 'set_preset': case 'set_toggle': case 'set_choice': case 'set_back': g.settings.action(act, arg); break;
      case 'volume': g.audio.setVolume(g.audio.vol > 0.01 ? 0 : (g.settings && g.settings.v.vol) || 0.7); this.renderPause(); break;
      case 'mission': g.missions.setActive(arg); this.renderPhone(); break;
      case 'ransom_accept': S.ransomAction(+arg, 'accept'); this.renderPhone(); break;
      case 'ransom_demand': S.ransomAction(+arg, 'demand'); this.renderPhone(); break;
      case 'ransom_damaged': S.ransomAction(+arg, 'damaged'); this.renderPhone(); break;
      case 'ransom_destroy': S.ransomAction(+arg, 'destroy'); this.renderPhone(); break;
      case 'sell_remote': S.sellRemote(+arg); this.renderPhone(); break;
      case 'skill': g.skills.buy(arg); this.renderPhone(); break;
      case 'look': S.setLook(arg); this.renderPhone(); break;
      case 'base_upgrade': S.upgradeBase(arg.split(':')[0], arg.split(':')[1]); this.renderPhone(); break;
      case 'base_travel': S.fastTravel(arg); this.closeAll(); break;
      case 'base_stash': S.stashAll(arg); this.renderPhone(); break;
      case 'base_take': S.takeItem(arg.split(':')[0], +arg.split(':')[1]); this.renderPhone(); break;
      case 'base_craft': S.craft(arg); this.renderPhone(); break;
      case 'drop': S.dropItem(+arg); this.renderPhone(); break;
      case 'tab': this.phoneTab = arg; this.renderPhone(); break;
    } }
  // ---------------------------------------------------------------- per-frame
  update(dt, input) {
    for (const t of this.toasts) t.t -= dt; this.toasts = this.toasts.filter(t => t.t > 0);
    for (const h of this.hits) h.t -= dt; this.hits = this.hits.filter(h => h.t > 0);
    if (this.subT > 0) { this.subT -= dt; if (this.subT <= 0) this.sub = null; }
  }
  setH(el, html) { if (el && el.__h !== html) { el.__h = html; el.innerHTML = html; } }
  draw(dt) {
    const g = this.g, p = g.player, S = g.systems; this.drawBubbles(dt);
    // district name card when you cross into a new part of town
    const dn = DISTRICT_NAMES[districtAt(p.pos[0], p.pos[2])];
    if (dn !== this.areaName && g.started) { this.areaName = dn; this.areaT = 4.5; this.setH(this.el.area, `<small>PORT MANGO</small>${dn}`); }
    if (this.areaT > 0) { this.areaT -= dt; this.el.area.style.opacity = this.areaT > 0.8 ? 1 : Math.max(0, this.areaT / 0.8); }
    if (g.frames % 3 === 0) {
      const cash = '$' + S.cash.toLocaleString(); const WH = g.wanted ? g.wanted.hud(S) : null; const paws = WH ? WH.paws : '🐾'.repeat(S.captureLevel) + '<span class="dim">' + '🐾'.repeat(5 - S.captureLevel) + '</span>';
      const tier = ['FLOW', 'GROOVE', 'FLOW', 'ON FIRE'][p.flowTier];
      const held = p.held ? `<div class="held">${p.held.name} · G to throw</div>` : '';
      const ammo = S.AMMO[p.ammoType]; const ammoN = ammo.inf ? '∞' : S.ammo[ammo.id] || 0;
      const dash = '◆'.repeat(p.dashCharges) + '◇'.repeat(Math.max(0, (g.skills.has('mv_dash2') ? 3 : 2) - p.dashCharges));
      this.setH(this.el.hud, `<div class="cash">${cash}</div><div class="paws">${paws}</div>${WH ? WH.tag : S.captureLevel ? `<div class="wanted">ANIMAL CONTROL${S.captureLevel >= 4 ? ' · CONTAINMENT UNIT' : ''}</div>` : ''}
        <div class="weapon">SLINGSHOT · ${ammo.name.toUpperCase()} ${ammoN} <small>1-5</small></div><div class="weapon" style="font-size:16px;margin-top:4px">DASH ${dash}${p.blend ? ' · <span class="ok">BLENDING IN</span>' : ''}</div>${held}`);
      this.setH(this.el.bars, `<div style="flex:1"><div class="bar stam"><div style="width:${p.stamina}%"></div></div></div><div style="flex:1"><div class="bar flow${p.flowTier >= 3 ? ' fire' : ''}"><div style="width:${p.flow}%"></div></div></div>` +
        (p.capture > 0 ? `<div style="flex:1"><div class="bar cap"><div style="width:${p.capture}%"></div></div></div>` : ''));
      this.el.bars.insertAdjacentHTML('afterend', '');
      if (!this.el.barlbl) { this.el.barlbl = document.createElement('div'); this.el.barlbl.className = 'barlbl'; this.el.mmwrap.appendChild(this.el.barlbl); }
      this.setH(this.el.barlbl, `<span>GRIP</span><span>${tier} ×${(1 + Math.min(p.combo, 8) * 0.25).toFixed(2)}</span>${p.capture > 0 ? '<span style="color:#ff6a5a">CAPTURE</span>' : ''}`);
      this.setH(this.el.toasts, this.toasts.map(t => `<div class="toast" style="opacity:${Math.min(1, t.t * 2)}">${t.msg}</div>`).join(''));
      this.setH(this.el.style, this.hits.map((h, i) => `<div class="hit" style="opacity:${Math.min(1, h.t)};transform:translateY(${-i * 4}px) scale(${1 + Math.max(0, h.t - 0.9) * 2})">${h.label} <b>+${h.n}</b></div>`).join(''));
      this.setH(this.el.prompt, this.prompt ? `<span class="key">${this.prompt.key}</span>${this.prompt.text}` : ''); this.el.prompt.style.display = this.prompt ? '' : 'none';
      this.setH(this.el.sub, this.sub ? `<b>${this.sub.who}:</b> ${this.sub.text}` : ''); this.el.sub.style.display = this.sub ? '' : 'none';
      this.el.reticle.style.display = p.aiming ? '' : 'none';
      const m = g.missions.active; this.setH(this.el.center, m ? `<div class="mission"><b>${m.title}</b>${m.objText()}</div>` : '');
      this.drawMinimap();
      if (p.vehicle) { const v = p.vehicle, grab = p.carGrab > 0.02 ? `<br><span style="color:#ff6a5a"><b>⚠ ANIMAL CONTROL AT THE DOOR ${Math.round(p.carGrab * 100)}%</b> — drive!</span>` : ''; this.setH(this.el.vehicle, ((typeof airHud === 'function' && airHud(v)) || `<b>${v.name}</b> &nbsp;${Math.round(v.speed * 3.6)} km/h<br><span class="dim">V exit · Space brake · H horn</span>`) + grab); this.el.vehicle.style.display = ''; } else this.el.vehicle.style.display = 'none';
    }
  }
  clock() { const h = Math.floor(this.g.dayTime * 24), m = Math.floor((this.g.dayTime * 24 - h) * 60); return `${String(h).padStart(2, '0')}:${String(Math.floor(m / 10) * 10).padStart(2, '0')}`; }
  // ---------------------------------------------------------------- minimap / map
  buildMapImage() { // one top-down picture of the whole world, drawn once (terrain sampled from the world, roads and buildings on top)
    const W = this.g.W, B = { x0: -1840, x1: 1550, z0: -1560, z1: 1350 }, k = 0.93, ox = -B.x0, oz = -B.z0;
    const c = document.createElement('canvas'); c.width = Math.round((B.x1 - B.x0) * k); c.height = Math.round((B.z1 - B.z0) * k); const x = c.getContext('2d');
    const T = (px, pz) => [(px + ox) * k, (pz + oz) * k]; this.mapB = B;
    // terrain: heights first, then colour with hill shading (light from the north-west), faint 25 m contours in the hills,
    // water by depth, and coastlines blended over half a metre of height so they stay smooth when the map is zoomed in
    const st = 3.6, sw = Math.round((B.x1 - B.x0) / st), sh = Math.round((B.z1 - B.z0) / st), img = new ImageData(sw, sh), sea = W.seaY, Hh = new Float32Array(sw * sh);
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) Hh[j * sw + i] = terrainH(B.x0 + (i + 0.5) / sw * (B.x1 - B.x0), B.z0 + (j + 0.5) / sh * (B.z1 - B.z0));
    const cols = [[96, 150, 78], [232, 214, 160], [150, 150, 146], [96, 92, 62]];
    for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) { const wx = B.x0 + (i + 0.5) / sw * (B.x1 - B.x0), wz = B.z0 + (j + 0.5) / sh * (B.z1 - B.z0), o = (j * sw + i) * 4, h = Hh[j * sw + i];
      const hA = Hh[j * sw + Math.max(0, i - 1)], hB = Hh[j * sw + Math.min(sw - 1, i + 1)], hC = Hh[Math.max(0, j - 1) * sw + i], hD = Hh[Math.min(sh - 1, j + 1) * sw + i];
      const city = Math.abs(wx) <= 560 && Math.abs(wz) <= 560;
      let r = 0, gg = 0, b = 0;
      if (h > sea - 0.4) {
        if (!city) { const f = sstep(-0.25, 0.35, fbm(wx / 260 + 5, wz / 260 - 2, 3));        // the wilds and islands: sand, meadow, forest, bare rock
          if (h < 1.6) { r = 228; gg = 210; b = 158; } else if (h > 98) { r = 150; gg = 146; b = 140; } else { r = lerp(104, 46, f); gg = lerp(156, 104, f); b = lerp(80, 52, f); } const sh2 = clamp(h / 140, 0, 1) * 30; r += sh2; gg += sh2; b += sh2; }
        else { const w = splatAt(wx, wz, h); for (let q = 0; q < 4; q++) { r += cols[q][0] * w[q]; gg += cols[q][1] * w[q]; b += cols[q][2] * w[q]; }
          const swz = W.waterZones.find(z => z.kind === 'swamp' && wx >= z.x0 && wx <= z.x1 && wz >= z.z0 && wz <= z.z1); if (swz && h < swz.y) { r = 64; gg = 96; b = 74; } }
        const slope = ((hB - hA) + (hD - hC)) / (2 * st), shade = clamp(1 + slope * 0.55, 0.62, 1.32); r *= shade; gg *= shade; b *= shade;
        if (!city && h > 3 && (Math.floor(h / 25) !== Math.floor(hB / 25) || Math.floor(h / 25) !== Math.floor(hD / 25))) { r *= 0.86; gg *= 0.86; b *= 0.86; } }
      if (h < sea + 0.4) { const d = sea - h, k2 = sstep(0, 22, d), wr = lerp(118, 26, k2), wg = lerp(208, 98, k2), wb = lerp(212, 160, k2), foam = d < 0.7 ? (0.7 - Math.max(0, d)) * 0.5 : 0;
        const land = clamp((h - sea) / 0.8 + 0.5, 0, 1); r = lerp(wr + foam * 120, r, land); gg = lerp(wg + foam * 60, gg, land); b = lerp(wb + foam * 40, b, land); }
      img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255; }
    const tmp = document.createElement('canvas'); tmp.width = sw; tmp.height = sh; tmp.getContext('2d').putImageData(img, 0, 0);
    x.imageSmoothingEnabled = true; x.drawImage(tmp, 0, 0, c.width, c.height);
    const Wd = W.world, R = Wd.road;
    x.lineCap = 'butt';
    x.strokeStyle = '#d8d6cf'; x.lineWidth = (R + 4) * k; for (const r of Wd.roads) { x.beginPath(); if (r[0] === 'ns') { const a = T(r[1], r[2]), b = T(r[1], r[3]); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } else { const a = T(r[2], r[1]), b = T(r[3], r[1]); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } x.stroke(); }
    x.strokeStyle = '#3c3f45'; x.lineWidth = R * k; for (const r of Wd.roads) { x.beginPath(); if (r[0] === 'ns') { const a = T(r[1], r[2]), b = T(r[1], r[3]); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } else { const a = T(r[2], r[1]), b = T(r[3], r[1]); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); } x.stroke(); }
    x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#a8825a'; x.lineWidth = 7 * k; for (const rd of [...WILD_ROADS, ...BAY_ROADS, ...ISLANDS.flatMap(I => I.roads || [])]) { x.beginPath(); rd.forEach((p, i) => { const q = T(p[0], p[1]); if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.stroke(); }
    const hx = Wd.hwy_ns_x ?? 232, hz = Wd.hwy_ew_z ?? 180; x.lineCap = 'butt';
    // the elevated highway: a dark casing, an amber deck, a dashed centre line; the on-ramps the same way
    const hwyPath = () => { x.beginPath(); let a = T(-1315, hz), b = T(1295, hz); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); a = T(hx, -1315); b = T(hx, hz); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); };
    const rampPaths = (grow) => { if (typeof RAMPS === 'undefined') return; for (const R2 of RAMPS) { const L2 = R2.len + R2.flat, lx = -R2.dir[1], lz = R2.dir[0], w = R2.hw + grow; const P4 = [[0, -w], [L2, -w], [L2, w], [0, w]].map(([u, s2]) => T(R2.x + R2.dir[0] * u + lx * s2, R2.z + R2.dir[1] * u + lz * s2));
      x.beginPath(); P4.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.fill(); } };
    x.fillStyle = '#2b2d33'; rampPaths(1.6); x.strokeStyle = '#2b2d33'; x.lineWidth = 20 * k; hwyPath(); x.stroke();
    x.fillStyle = '#e0a640'; rampPaths(0); x.strokeStyle = '#e0a640'; x.lineWidth = 15 * k; hwyPath(); x.stroke();
    x.strokeStyle = '#fff4c8'; x.lineWidth = 1.4; x.setLineDash([7, 7]); hwyPath(); x.stroke(); x.setLineDash([]);
    // Port Mango Airfield (aircraft.js): the platform, runway, taxiways, hangars, pads and tower
    if (typeof AIRFIELD !== 'undefined') { const A = AIRFIELD, R0 = (lx0, lz0, lx1, lz1, c) => { const p0 = T(A.x + lx0, A.z + lz0), p1 = T(A.x + lx1, A.z + lz1); x.fillStyle = c; x.fillRect(p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]); };
      R0(-A.len / 2 - 1.5, -A.wid / 2 - 1.5, A.len / 2 + 1.5, A.wid / 2 + 1.5, '#5c6066'); R0(-A.len / 2, -A.wid / 2, A.len / 2, A.wid / 2, '#c4c4bf');
      R0(-A.len / 2 + 12, A.rwz - A.rww / 2, A.len / 2 - 10, A.rwz + A.rww / 2, '#34363c'); R0(-A.len / 2 + 30, A.rwz + A.rww / 2, -A.len / 2 + 48, A.apz - 6, '#3c3e44'); R0(A.len / 2 - 70, A.rwz + A.rww / 2, A.len / 2 - 52, A.apz - 6, '#3c3e44');
      x.strokeStyle = '#f2f2ea'; x.lineWidth = 1.2; x.setLineDash([8, 8]); { const a = T(A.x - A.len / 2 + 40, A.z + A.rwz), b = T(A.x + A.len / 2 - 40, A.z + A.rwz); x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } x.setLineDash([]);
      for (const [hx2, hz2, w, d] of A.hangars) R0(hx2 - w, hz2 - d, hx2 + w, hz2 + d, '#8e959e');
      for (const [px2, pz2] of A.pads) { const q = T(A.x + px2, A.z + pz2); x.fillStyle = '#2e3236'; x.beginPath(); x.arc(q[0], q[1], 9 * k, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = `900 ${Math.round(10 * k)}px system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('H', q[0], q[1] + 0.5); }
      { const q = T(A.x + A.tower[0], A.z + A.tower[1]); x.fillStyle = '#e9e7e0'; x.beginPath(); x.arc(q[0], q[1], 4.5 * k, 0, TAU); x.fill(); } }
    const rgb = (t, d) => t ? `rgb(${Math.round(t[0] * 255)},${Math.round(t[1] * 255)},${Math.round(t[2] * 255)})` : d;
    for (const s of W.statics) { const as = W.assets[s.asset]; if (as && (as.bld || as.building || s.asset === 'house' || s.asset === 'mansion' || s.asset === 'warehouse') && as.cols) { const c0 = as.cols[0]; x.save(); const p = T(s.x, s.z); x.translate(p[0], p[1]); x.rotate(-s.yaw);
        x.fillStyle = as.building ? '#c8a878' : s.asset.startsWith('bld_tower') ? '#8fb4cf' : s.asset === 'house' ? '#f0e2c4' : s.asset === 'mansion' ? '#f4ead2' : s.asset === 'warehouse' ? '#a4a6ae' : s.asset.startsWith('bld_shops') ? rgb(s.tA, '#c48a72') : rgb(s.tA, '#d8ccb8');
        x.fillRect(-c0[3] * k * s.scale, -c0[5] * k * s.scale, c0[3] * 2 * k * s.scale, c0[5] * 2 * k * s.scale); x.strokeStyle = '#0003'; x.lineWidth = 1; x.strokeRect(-c0[3] * k * s.scale, -c0[5] * k * s.scale, c0[3] * 2 * k * s.scale, c0[5] * 2 * k * s.scale); x.restore(); }
      else if (as && as.tree && !s.meta) { const p = T(s.x, s.z); x.fillStyle = '#2f7a2f'; x.beginPath(); x.arc(p[0], p[1], 2.6 * k, 0, TAU); x.fill(); }
      else if (s.asset === 'container') { const p = T(s.x, s.z); x.fillStyle = rgb(s.tA, '#c44'); x.fillRect(p[0] - 3 * k, p[1] - 1.3 * k, 6 * k, 2.6 * k); } }
    this.mapImg = c; this.mapT = T; this.mapK = k;
    this.mapLabels = [['MONKEY MOUNTAIN WILDS', -1230, 250, 1], ['MT. PRIMATE', -1480, -345], ['LAKE BONOBO', -1080, -80], ['HOWLER PEAK', -1160, 470], ['STRAIT BEACH', -770, 60], ['LIGHTHOUSE KEY', 1395, 110, 1], ['SKULL KEY', 246, -1500, 1], ['RUINS ISLE', 792, -500, 1], ['COCONUT CAY', 652, 525], ['GULL ROCK', -282, -815], ['PORT MANGO', 0, -560, 1], ['NEON MILE', 0, -330], ['MIDTOWN', -120, 40], ['BANYAN PARK', 30, 90], ['OCEAN DRIVE', 270, -200], ['SUNBURN BEACH', 370, -100], ['THE DOCKS', 300, 400], ['PORT MANGO AIRFIELD', 706, 372, 1], ['CUL-DE-SAC ESTATES', -360, -40], ['THE MANGROVES', -300, 380], ['BANANA BAY', -300, 900, 1], ['BANANA RIDGE', -526, 1050], ['THE PLANTATION', -250, 860], ['LAGOON VILLAGE', -236, 1050], ['MONKEY BEACH', -64, 1250], ['COCONUT KNOB', -8, 1130]];
  }
  markers() { const g = this.g, S = g.systems, out = [];
    for (const b of S.bases) out.push({ x: b.x, z: b.z, col: b.owned ? '#ffd447' : '#aaa', icon: '⌂', label: b.name });
    for (const p of g.W.points) if (p.type === 'market') out.push({ x: p.x, z: p.z, col: '#ff8ad8', icon: '$', label: p.title });
    for (const d of S.activeDrops) out.push({ x: d.x, z: d.z, col: '#40ff80', icon: '◎', label: 'Ransom drop: ' + d.name });
    const m = g.missions.active; if (m && m.marker) out.push({ x: m.marker[0], z: m.marker[1], col: '#ffe040', icon: '★', label: m.title, big: true });
    for (const u of g.npcs.ac) if (u.alive) out.push({ x: u.pos[0], z: u.pos[2], col: '#ff3030', icon: '', dot: true });
    for (const v of g.vehicles.list) if (v.ac && v.alive) out.push({ x: v.pos[0], z: v.pos[2], col: '#ff3030', icon: '', dot: true, r: 3 });
    for (const r of g.npcs.goons) if (r.alive) out.push({ x: r.pos[0], z: r.pos[2], col: '#ff8800', icon: '', dot: true });
    for (const v of g.vehicles.list) if (v.alive && !v.player && !v.remote && !v.wrecked && (v.spec.fly || v.spec.sub)) out.push({ x: v.pos[0], z: v.pos[2], col: v.spec.sub ? '#5fd0ff' : '#cfeeff', icon: v.spec.sub ? '▼' : '✈', label: v.name });
    if (g.heists) out.push(...g.heists.markers()); if (g.features) out.push(...g.features.markers()); if (g.wild) out.push(...g.wild.markers()); if (g.online) out.push(...g.online.markers());
    return out; }
  drawMinimap() { // GTA-style: a rounded rectangle that turns with the camera, you in the lower middle
    const g = this.g, p = g.player, x = this.mini, Wc = 540, Hc = 330; x.clearRect(0, 0, Wc, Hc);
    x.save(); const rr = 12; x.beginPath(); x.moveTo(rr, 0); x.arcTo(Wc, 0, Wc, Hc, rr); x.arcTo(Wc, Hc, 0, Hc, rr); x.arcTo(0, Hc, 0, 0, rr); x.arcTo(0, 0, Wc, 0, rr); x.closePath(); x.clip();
    x.fillStyle = '#3a8cc0'; x.fillRect(0, 0, Wc, Hc);
    const pv = p.vehicle, alt = pv && pv.spec.fly ? Math.max(0, pv.pos[1] - terrainH(pv.pos[0], pv.pos[2])) : 0;
    this.miniZoom = smooth(this.miniZoom || 3, pv ? clamp(1.7 - Math.abs(pv.speed) / 70 - alt / 140, 0.45, 1.7) : 3.0, Math.min(0.1, g.frameDt || 0.016), 2);
    const zoom = this.miniZoom; const cx = Wc / 2, cy = Hc * 0.62;
    x.translate(cx, cy); x.rotate(g.cam.yaw); x.scale(zoom, zoom); const c = this.mapT(p.pos[0], p.pos[2]); x.translate(-c[0], -c[1]); x.drawImage(this.mapImg, 0, 0);
    const route = this.gpsRoute(); if (route) { x.strokeStyle = '#c050ff'; x.lineWidth = 5 / zoom * 2; x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); route.forEach((q, i) => { const r = this.mapT(q[0], q[1]); if (i) x.lineTo(r[0], r[1]); else x.moveTo(r[0], r[1]); }); x.stroke(); }
    if (g.wanted) try { g.wanted.drawMini(x, this, zoom); } catch (e) { }
    for (const m of this.markers()) { const q = this.mapT(m.x, m.z); x.fillStyle = m.col; if (m.dot) { x.beginPath(); x.arc(q[0], q[1], (m.r || 2.5) / zoom * 2, 0, TAU); x.fill(); continue; }
      x.save(); x.translate(q[0], q[1]); x.rotate(-g.cam.yaw); const fs = (m.big ? 30 : 24) / zoom; x.font = `900 ${fs}px Inter, system-ui`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.beginPath(); x.arc(0, 0, fs * 0.72, 0, TAU); x.fillStyle = '#000b'; x.fill(); x.fillStyle = m.col; x.fillText(m.icon || '•', 0, fs * 0.05); x.restore(); }
    x.restore();
    // you: a white arrow pointing where you face, relative to the camera
    x.save(); x.translate(cx, cy); x.rotate(g.cam.yaw - p.yaw + Math.PI); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -15); x.lineTo(10, 11); x.lineTo(0, 5); x.lineTo(-10, 11); x.closePath(); x.stroke(); x.fill(); x.restore();
    // north marker on the rim
    const ang = g.cam.yaw, ex = cx + Math.sin(ang) * 1000, ey = cy - Math.cos(ang) * 1000; const t = Math.min(Math.abs((Wc / 2 - 18) / (ex - cx || 1e-6)), Math.abs((ey > cy ? Hc - cy - 18 : cy - 18) / (ey - cy || 1e-6)));
    const nx = cx + (ex - cx) * t, ny = cy + (ey - cy) * t; x.beginPath(); x.arc(nx, ny, 15, 0, TAU); x.fillStyle = '#000c'; x.fill(); x.fillStyle = '#fff'; x.font = '900 18px Inter, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('N', nx, ny + 1);
  }
  // ---------------------------------------------------------------- pause map: drag to pan, wheel to zoom, click to set a waypoint (right-click clears)
  mapInit() { const c = this.el.map.querySelector('canvas'); if (this.mapBound) return; this.mapBound = true; let drag = null;
    const toWorld = (e) => { const r = c.getBoundingClientRect(), v = this.mv, sx = (e.clientX - r.left) / r.width * c.width, sy = (e.clientY - r.top) / r.height * c.height; return [v.cx + (sx - c.width / 2) / v.z, v.cz + (sy - c.height / 2) / v.z]; };
    c.addEventListener('mousedown', e => { drag = { x: e.clientX, y: e.clientY, cx: this.mv.cx, cz: this.mv.cz, moved: false, b: e.button }; e.preventDefault(); });
    addEventListener('mousemove', e => { if (!drag || this.g.mode !== 'map') return; const r = c.getBoundingClientRect(), dx = (e.clientX - drag.x) / r.width * c.width, dy = (e.clientY - drag.y) / r.height * c.height; if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (drag.moved) { this.mv.cx = drag.cx - dx / this.mv.z; this.mv.cz = drag.cz - dy / this.mv.z; this.renderMap(); } });
    addEventListener('mouseup', e => { if (!drag || this.g.mode !== 'map') { drag = null; return; } if (!drag.moved) { if (drag.b === 2) this.g.waypoint = null; else { const w = toWorld(e); this.g.waypoint = w; this.g.audio.play('uiopen'); } this.gpsT = 0; this.renderMap(); } drag = null; });
    c.addEventListener('mousemove', e => { if (drag && drag.moved) return; const r = c.getBoundingClientRect(); this.mapMouse = [(e.clientX - r.left) / r.width * c.width, (e.clientY - r.top) / r.height * c.height]; const now = performance.now(); if (now - (this.mapHoverT || 0) > 40) { this.mapHoverT = now; this.renderMap(); } });
    c.addEventListener('mouseleave', () => { this.mapMouse = null; });
    const key = this.el.map.querySelector('.mapkey'); if (key) key.addEventListener('click', e => { if (e.target.closest('.mkhead')) { this.mapKeyMin = !this.mapKeyMin; this.renderMap(); return; } const t = e.target.closest('.mk'); if (!t) return; const ic = t.dataset.ic; this.mapHide[ic] = !this.mapHide[ic]; this.renderMap(); });
    const btns = this.el.map.querySelector('.mapbtns'); if (btns) btns.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = this.mv, p = this.g.player;
      if (b.dataset.z === 'in') v.z = clamp(v.z * 1.4, 0.07, 3.2); else if (b.dataset.z === 'out') v.z = clamp(v.z / 1.4, 0.07, 3.2); else if (b.dataset.z === 'me') { v.cx = p.pos[0]; v.cz = p.pos[2]; } else if (b.dataset.z === 'wp' && this.g.waypoint) { v.cx = this.g.waypoint[0]; v.cz = this.g.waypoint[1]; } this.renderMap(); });
    c.addEventListener('wheel', e => { const before = toWorld(e); this.mv.z = clamp(this.mv.z * (e.deltaY > 0 ? 0.8 : 1.25), 0.07, 3.2); const after = toWorld(e); this.mv.cx += before[0] - after[0]; this.mv.cz += before[1] - after[1]; this.renderMap(); e.preventDefault(); }, { passive: false }); }
  renderMap() { const g = this.g, p = g.player, x = this.mapCtx, c = this.el.map.querySelector('canvas'); this.mapInit();
    const cw = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)) || 1400, ch = Math.round(c.clientHeight * Math.min(2, devicePixelRatio || 1)) || 900; if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    if (!this.mv) this.mv = { cx: p.pos[0], cz: p.pos[2], z: 0.55 * cw / 1400 }; const v = this.mv, k = this.mapK, B = this.mapB, S = (wx, wz) => [(wx - v.cx) * v.z + cw / 2, (wz - v.cz) * v.z + ch / 2];
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#245a7a'; x.fillRect(0, 0, cw, ch);
    x.setTransform(v.z / k, 0, 0, v.z / k, cw / 2 - (v.cx - B.x0) * v.z, ch / 2 - (v.cz - B.z0) * v.z); x.imageSmoothingEnabled = true; x.drawImage(this.mapImg, 0, 0); x.setTransform(1, 0, 0, 1, 0, 0);
    const route = this.gpsRoute(); if (route) { x.strokeStyle = '#c050ff'; x.lineWidth = Math.max(3, 9 * v.z); x.lineJoin = 'round'; x.lineCap = 'round'; x.beginPath(); route.forEach((q, i) => { const r = S(q[0], q[1]); if (i) x.lineTo(r[0], r[1]); else x.moveTo(r[0], r[1]); }); x.stroke(); }
    x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = '#0009'; x.fillStyle = '#fff';
    for (const [n, px, pz, big] of this.mapLabels) { if (!big && v.z < 0.35) continue; x.font = `400 ${Math.round((big ? 34 : 24) * Math.min(1.6, Math.max(0.7, v.z * 1.6)))}px 'Bebas Neue', Impact, sans-serif`; const q = S(px, pz); x.strokeText(n, q[0], q[1]); x.fillText(n, q[0], q[1]); }
    const hide = this.mapHide || (this.mapHide = {}), all = this.markers().filter(m => !m.dot), ms = all.filter(m => !hide[m.icon]);
    const mr = clamp(13 * Math.sqrt(v.z / 0.6), 11, 19); x.textBaseline = 'middle';
    for (const m of ms) { const q = S(m.x, m.z); if (q[0] < -30 || q[1] < -30 || q[0] > cw + 30 || q[1] > ch + 30) continue; x.fillStyle = '#000b'; x.beginPath(); x.arc(q[0], q[1], mr, 0, TAU); x.fill(); x.lineWidth = 2; x.strokeStyle = m.col + ''; x.globalAlpha = 0.55; x.stroke(); x.globalAlpha = 1;
      x.font = `900 ${Math.round(mr * (m.icon && m.icon.length > 1 ? 0.95 : 1.25))}px system-ui`; x.fillStyle = m.col; x.fillText(m.icon || '•', q[0], q[1] + 1); }
    x.textBaseline = 'alphabetic';
    if (g.waypoint) { const q = S(g.waypoint[0], g.waypoint[1]); x.fillStyle = '#c050ff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[0] - 11, q[1] - 26); x.lineTo(q[0] + 11, q[1] - 26); x.closePath(); x.fill(); x.stroke(); }
    const q = S(p.pos[0], p.pos[2]); x.save(); x.translate(q[0], q[1]); x.rotate(-p.yaw + Math.PI); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.lineWidth = 3; x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 10); x.lineTo(0, 4); x.lineTo(-10, 10); x.closePath(); x.stroke(); x.fill(); x.restore();
    // the label of whatever is under the mouse (or nearest the middle when there is no mouse)
    const mp = this.mapMouse || [cw / 2, ch / 2]; let best = null, bd = this.mapMouse ? 26 : 60; for (const m of ms) { const r = S(m.x, m.z), d = Math.hypot(r[0] - mp[0], r[1] - mp[1]); if (d < bd) { bd = d; best = m; } }
    if (best && best.label) { x.font = 'bold 18px system-ui'; const r = S(best.x, best.z), dist = Math.round(Math.hypot(best.x - p.pos[0], best.z - p.pos[2])), txt = `${best.label} · ${dist < 1000 ? dist + ' m' : (dist / 1000).toFixed(1) + ' km'}`, tw = x.measureText(txt).width;
      x.fillStyle = '#000d'; x.fillRect(r[0] - tw / 2 - 8, r[1] - mr - 34, tw + 16, 26); x.fillStyle = '#fff'; x.fillText(txt, r[0], r[1] - mr - 15); }
    // scale bar and north
    { const nice = [25, 50, 100, 200, 500, 1000, 2000].find(L => L * v.z >= 90) || 2000, px = nice * v.z, bx = cw - 40 - px, by = ch - 34; x.fillStyle = '#000b'; x.fillRect(bx - 12, by - 30, px + 24, 44);
      x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.moveTo(bx, by - 6); x.lineTo(bx, by); x.lineTo(bx + px, by); x.lineTo(bx + px, by - 6); x.stroke(); x.font = 'bold 15px system-ui'; x.fillStyle = '#fff'; x.fillText(nice >= 1000 ? nice / 1000 + ' km' : nice + ' m', bx + px / 2, by - 10); }
    { const nx = cw - 52, ny = 52; x.fillStyle = '#000b'; x.beginPath(); x.arc(nx, ny, 26, 0, TAU); x.fill(); x.fillStyle = '#ff5a4a'; x.beginPath(); x.moveTo(nx, ny - 20); x.lineTo(nx + 7, ny); x.lineTo(nx - 7, ny); x.closePath(); x.fill();
      x.fillStyle = '#ddd'; x.beginPath(); x.moveTo(nx, ny + 20); x.lineTo(nx + 7, ny); x.lineTo(nx - 7, ny); x.closePath(); x.fill(); x.font = '900 13px system-ui'; x.fillStyle = '#fff'; x.fillText('N', nx, ny - 24 + 0); }
    // the key: every kind of marker on the map, click to hide / show it
    const NAMES = { '⌂': 'Hideouts', '$': 'Fences & buyers', '$$': 'Banks', '◎': 'Ransom drops', '★': 'Missions', '◆': 'Viewpoints', '⛵': 'Boat rentals', '✈': 'Aircraft & airfield', '▼': 'Submarines', '✂': 'Groomer', '⤴': 'Stunt jumps', '🍌': 'Golden bananas', '⚑': 'Races', '▲': 'Peaks', '⛺': 'Camps', '⛽': 'Gas', '☠': 'Danger', '🌴': 'Islands', '⚓': 'Harbours' };
    const groups = new Map(); for (const m of all) { const k2 = m.icon || '•'; const gq = groups.get(k2) || { n: 0, col: m.col, label: NAMES[k2] || (m.label || '').replace(/[:·].*$/, '').slice(0, 22) }; gq.n++; groups.set(k2, gq); }
    if (this.mapKeyMin === undefined) this.mapKeyMin = innerWidth < 1100;
    const key = this.el.map.querySelector('.mapkey'); if (key) { const html = `<b class="mkhead" style="cursor:pointer">MAP KEY ${this.mapKeyMin ? '▸' : '▾'}</b>` + (this.mapKeyMin ? '' : '<div class="dim" style="margin:2px 0 6px">click to hide / show</div>' + [...groups].sort((p1, p2) => p2[1].n - p1[1].n).map(([ic, gq]) => `<div class="mk${hide[ic] ? ' off' : ''}" data-ic="${ic}"><span class="ic" style="color:${gq.col}">${ic}</span><span>${gq.label}</span><span class="dim">${gq.n}</span></div>`).join('')); if (key._h !== html) { key._h = html; key.innerHTML = html; } }
    const bases = g.systems.bases.filter(b => b.owned); const sel = bases[this.mapSel % Math.max(1, bases.length)];
    const wd = g.waypoint ? Math.round(Math.hypot(g.waypoint[0] - p.pos[0], g.waypoint[1] - p.pos[2])) : 0;
    this.el.map.querySelector('.maplegend').innerHTML = `<b>PORT MANGO & BEYOND</b> &nbsp; <span class="dim">[M] close · drag to pan · wheel / + − to zoom · click: set waypoint · right-click: clear</span>${g.waypoint ? `<br><span style="color:#d080ff">Waypoint ${wd} m away — follow the purple line</span>` : ''}<br>` +
      (bases.length ? `Fast travel: ${bases.map((b, i) => `<span class="${b === sel ? 'sel' : ''}">${b.name}</span>`).join(' · ')} &nbsp;<span class="dim">[W/S] choose · [E] travel</span>` : '<span class="dim">Claim a hideout to unlock fast travel.</span>'); }
  // GPS: along the street grid when there is one between you and the waypoint, straight the rest of the way (recomputed every ~1.5 s)
  gpsRoute() { const g = this.g, wp = g.waypoint, p = g.player; if (!wp) return null; if (Math.hypot(wp[0] - p.pos[0], wp[1] - p.pos[2]) < 12) { g.waypoint = null; g.ui.toast('Waypoint reached'); return null; }
    if (this.gps && g.time - this.gpsT < 1.5 && this.gpsFor === wp) return this.gps; this.gpsT = g.time; this.gpsFor = wp;
    const V = g.vehicles, inCity = (q) => Math.abs(q[0]) < 540 && Math.abs(q[2] ?? q[1]) < 540, a = V.nearestJunction(p.pos[0], p.pos[2]), b = V.nearestJunction(wp[0], wp[1]);
    let pts = [[p.pos[0], p.pos[2]]];
    if (a >= 0 && b >= 0 && inCity(p.pos) && Math.hypot(V.J[a][0] - p.pos[0], V.J[a][1] - p.pos[2]) < 90) { const path = V.path(a, b) || []; for (const j of path) pts.push([V.J[j][0], V.J[j][1]]); }
    pts.push([wp[0], wp[1]]); this.gps = pts; return pts; }
  fastTravelSelected() { const bases = this.g.systems.bases.filter(b => b.owned); if (!bases.length) return; const b = bases[this.mapSel % bases.length]; this.g.systems.fastTravel(b.id); this.closeAll(); }
  // ---------------------------------------------------------------- phone
  renderPhone() { const g = this.g, S = g.systems, p = g.player; const tabs = this.phoneTabs.map(t => `<span class="tab${t === this.phoneTab ? ' on' : ''}" data-tab="${t}">${t.toUpperCase()}</span>`).join('');
    let body = ''; const row = (i, html, act, arg) => `<div class="row${i === this.sel ? ' sel' : ''}" ${act ? `data-act="${act}" data-arg="${arg ?? ''}"` : ''}>${html}</div>`;
    const money = n => '$' + Math.round(n).toLocaleString();
    switch (this.phoneTab) {
      case 'missions': { const ms = g.missions.list; body = ms.map((m, i) => row(i, `<b>${m.done ? '✓ ' : m === g.missions.active ? '▶ ' : ''}${m.title}</b><br><span class="dim">${m.desc}</span>${m.done ? '' : `<br><span class="small">${m.available(g) ? (m === g.missions.active ? 'ACTIVE' : '[E] set active') : 'locked: ' + m.req}</span>`}`, m.available(g) && !m.done ? 'mission' : null, m.id)).join(''); break; }
      case 'ransom': { const items = S.ransomables(); body = items.length ? items.map((it, i) => { const r = it.ransom; return row(i, `<b>${it.name}</b> <span class="dim">owner: ${r.owner} · ${it.where}</span><br>offer <b class="ok">${money(r.offer)}</b> (${Math.round(r.offer / it.value * 100)}% of value) · heat <span class="${r.heat > 60 ? 'warn' : ''}">${Math.round(r.heat)}%</span> · held ${Math.floor(r.held / 60)}m${Math.floor(r.held % 60)}s<br>
          <span class="btn" data-act="ransom_accept" data-arg="${it.idx}">ACCEPT → drop point</span> <span class="btn" data-act="ransom_demand" data-arg="${it.idx}">DEMAND MORE</span> <span class="btn" data-act="ransom_damaged" data-arg="${it.idx}">RETURN DAMAGED (40%)</span> <span class="btn" data-act="ransom_destroy" data-arg="${it.idx}">DESTROY (leverage)</span>`); }).join('')
          : `<div class="dim">No ransomable items. Steal something worth $400+ (handbags, jewel boxes, briefcases, trophies, laptops) and the owner will start calling.</div>`;
        body += `<div class="small dim">Offers grow the longer you hold an item (up to 2.2× value). Heat grows too: past 60% the owners hire RetrievCo recovery teams, and Animal Control raids hideouts holding hot items at capture level 3+.</div>`; break; }
      case 'market': { const inv = S.inventory; body = `<div class="small">Carrying ${inv.length}/${S.carryCap()} · ${S.factions.map(f => `${f.icon} ${f.name}: rep ${f.rep} (${f.tier()})`).join(' · ')}</div>` +
          (inv.length ? inv.map((it, i) => row(i, `<b>${it.name}</b> <span class="dim">${it.cat} · worth ${money(it.value)}</span>${g.skills.has('bm_courier') && it.value <= 200 ? ` <span class="btn" data-act="sell_remote" data-arg="${i}">COURIER SELL (${money(S.bestPrice(it) * 0.7)})</span>` : ''} <span class="btn" data-act="drop" data-arg="${i}">drop</span>`)).join('') : '<div class="dim">Pockets are empty. Pickpocket pedestrians [E] behind them, rob shops, raid trucks and mansions.</div>');
        body += `<div class="small dim">Buyers: 🦝 Trash Panda Syndicate (tech ×1.5) under the highway by the storm drain · 🐦 Pigeon Post (jewelry ×1.6) at the pier · 🐕🐈 Stray Union (food ×3, luxury ×1.3) at the Estates dog park · 🐊 Swamp Lords (tools ×1.6, documents ×1.4, vehicles) in the Mangroves.</div>`; break; }
      case 'bases': { body = S.bases.map((b, i) => { const here = S.baseAt(p.pos) === b; const up = b.owned ? Object.keys(S.UPGRADES).map(k => { const lv = b.upgrades[k] || 0, U = S.UPGRADES[k]; return lv >= U.max ? `<span class="dim">${U.name} MAX</span>` : `<span class="btn" data-act="base_upgrade" data-arg="${b.id}:${k}">${U.name} ${lv + 1} (${money(U.cost[lv])})</span>`; }).join(' ') : '';
          const st = b.owned ? `<br>stash ${b.stash.length}/${S.stashCap(b)}: ${b.stash.map((it, j) => `${it.name}${it.ransom ? '🔥' : ''}${here ? ` <span class="btn" data-act="base_take" data-arg="${b.id}:${j}">take</span>` : ''}`).join(', ') || '<span class="dim">empty</span>'}` : '';
          return row(i, `<b>${b.owned ? '⌂ ' : ''}${b.name}</b> <span class="dim">${b.kind} · ${b.district}</span> ${b.owned ? `<span class="ok">OWNED</span>` : `<span class="warn">${money(b.price)} to claim (go there and press E)</span>`}${st}<br>${up}${b.owned && here ? ` <span class="btn" data-act="base_stash" data-arg="${b.id}">STASH ALL LOOT</span> <span class="btn" data-act="base_craft" data-arg="${b.id}">CRAFT AMMO ($40)</span>` : ''}${b.owned && !here ? ` <span class="btn" data-act="base_travel" data-arg="${b.id}">FAST TRAVEL</span>` : ''}`); }).join('');
        body += `<div class="small dim">Hideouts store loot and ransom items, craft slingshot ammo, earn rent (Landlord upgrade) and are fast-travel points. Camouflage lowers raid odds; Defenses knock out raiders.</div>`; break; }
      case 'skills': { const sk = g.skills; body = `<div class="small">Skill points: <b>${sk.points}</b> · level ${sk.level} · XP ${Math.round(sk.xp)}/${sk.next()}</div>`; let i = 0;
        for (const tree of sk.trees) { body += `<div class="treehead">${tree.name}</div>`; for (const n of tree.nodes) { const owned = sk.has(n.id); const ok = !owned && sk.canBuy(n.id); body += row(i++, `<b>${owned ? '✓ ' : ''}${n.name}</b> <span class="dim">${n.desc}</span> ${owned ? '' : ok ? `<span class="btn" data-act="skill" data-arg="${n.id}">BUY (${n.cost} SP)</span>` : `<span class="small dim">needs ${n.cost} SP${n.req ? ' + ' + n.req : ''}</span>`}`, ok ? 'skill' : null, n.id); } } break; }
      case 'look': { const c = p.customize; const furs = [['Capuchin', '#3d2b1f'], ['Chocolate', '#8a5a38'], ['Golden', '#c89a48'], ['Silver', '#8a8a92'], ['Midnight', '#1e1917'], ['Ginger', '#c8622a'], ['Albino', '#efe6dc'], ['Blue', '#3a4a8a'], ['Pink', '#c8508a']];
        let i = 0; body = `<div class="treehead">FUR</div>` + furs.map(([n, h]) => row(i++, `<span class="sw" style="background:${h}"></span> ${n}${c.fur === h ? ' ✓' : ''}`, 'look', 'fur:' + h)).join('');
        body += `<div class="treehead">CLOTHING COLOUR</div>` + [['Red', '#d8322a'], ['Teal', '#1f8f8c'], ['Gold', '#f2c23c'], ['Purple', '#7a3ab8'], ['Black', '#1a1a1e'], ['White', '#f0ece0']].map(([n, h]) => row(i++, `<span class="sw" style="background:${h}"></span> ${n}${c.cloth === h ? ' ✓' : ''}`, 'look', 'cloth:' + h)).join('');
        body += `<div class="treehead">OUTFIT</div>` + [['cap', 'Snapback (backwards, obviously)'], ['bandana', 'Bandana'], ['shades', 'Shades'], ['chain', 'Gold chain'], ['vest', 'Vest']].map(([k, n]) => row(i++, `${c.outfit[k] ? '☑' : '☐'} ${n}${S.unlockedLook(k) ? '' : ' <span class="dim">(locked: ' + S.lookReq(k) + ')</span>'}`, S.unlockedLook(k) ? 'look' : null, 'outfit:' + k)).join(''); break; }
      case 'stats': { const st = S.stats; body = `<div class="row"><b>Pockets</b> · level ${g.skills.level} · ${money(S.cash)} cash · ${S.totalEarned ? money(S.totalEarned) + ' earned' : ''}</div>` + Object.entries(st).map(([k, v]) => `<div class="row small">${k}: <b>${typeof v === 'number' ? Math.round(v).toLocaleString() : v}</b></div>`).join('') +
          `<div class="row small dim">Day ${S.day} · ${this.clock()} · ${g.frames} frames · ${Math.round(g.fps)} fps · ${g.R.stats.draws} draws · ${Math.round(g.R.stats.tris / 1000)}k tris</div>`; break; }
      case 'journal': { const F = g.features, s = F.state, W = g.W, wd = g.wild.state; const n = (o) => Object.keys(o || {}).length;
        body = `<div class="treehead">TODAY'S CHALLENGES</div>` + (s.chal || []).map(q => `<div class="row small">${q.done ? '✓' : '○'} ${q.label} <span class="dim">· ${money(q.reward)} · ${Math.min(q.n, Math.round((S.stats[q.k] || 0) - (s.chalBase[q.k] || 0))).toLocaleString()}/${q.n.toLocaleString()}</span></div>`).join('');
        body += `<div class="treehead">PROGRESS</div><div class="row small">Viewpoints ${n(wd.synced)}/${W.viewpoints.length} · Stunt jumps ${n(s.stunts)}/${F.ramps.length} · Tags ${n(s.tags)}/${F.tags.length} · Ziplines ${n(s.zips)}/${F.zips.length} · Golden bananas ${S.stats['golden bananas'] || 0}/${W.pickups.filter(q => q.kind === 'goldbanana').length + 1} · Photo bounties ${n(s.bounties)}/6 · Places ${n(wd.seen)}/${W.wildPOI.length}</div>`;
        body += `<div class="row small">Time trials: ${F.trials.map(T => `${T.name} ${s.trials[T.id] ? '<b>' + s.trials[T.id] + ' s</b>' : '<span class="dim">—</span>'}`).join(' · ')}</div>`;
        body += `<div class="row small">Businesses: ${F.biz.filter(b => s.owned[b.id]).map(b => b.name + ' (+' + money(b.income) + '/day)').join(', ') || '<span class="dim">none yet — look for $ on the map</span>'} · Weather: ${F.weather.kind}</div>`;
        body += `<div class="treehead">ACHIEVEMENTS ${n(s.ach)}/${ACHIEVEMENTS.length}</div>` + ACHIEVEMENTS.map(a => `<div class="row small">${s.ach[a[0]] ? '🏆 <b>' + a[1] + '</b>' : '<span class="dim">🔒 ' + a[1] + '</span>'} <span class="dim">· ${a[2]}</span></div>`).join('');
        body += `<div class="small dim">B in a taxi / on a scooter / in an airboat starts a side job · B at a ⚑ start line starts a time trial · R in a vehicle changes the radio station · Shift in a car = nitro · hold Space while falling = glide (after your first viewpoint) · Ctrl in mid-air = ground pound · banana peels are slingshot ammo.</div>`; break; }
      case 'help': body = `<div class="row"><b>MOVE</b> WASD · <b>sprint</b> Shift (hold 1 s → all-fours gallop) · <b>jump</b> Space · <b>slide</b> C/Ctrl while sprinting (jump out = slide-hop) · <b>dash</b> Q (ground/air, 2 charges) · <b>swing</b> R near lamps, palms, cranes, signs (W climbs the rope, Space releases)</div>
        <div class="row"><b>CLIMB</b> run or jump into any building, container, tree or pillar and hold toward it · WASD moves on the wall · Space wall-jumps · running along a wall at speed = wall-run · near the top you scramble over automatically · grip drains while climbing</div>
        <div class="row"><b>STEAL</b> E behind a pedestrian = pickpocket · E at a shop door = rob the till (go loud!) · E at a delivery truck / mansion / warehouse door · E on a parked car = hotwire · E on loose items = grab · F = act like a normal monkey (Animal Control and pedestrians lose interest)</div>
        <div class="row"><b>FIGHT</b> Left click = melee combo (3rd hit tail whip) · click while falling = dive kick · Right click = aim slingshot, left click fires · 1-5 ammo · G = pick up / throw cones, bins, coconuts</div>
        <div class="row"><b>EMPIRE</b> Tab = phone (contacts, texts, jobs, GPS, stocks, exports, ransom, market, hideouts, skills, look...) · M = map + fast travel · P = photo mode · V = enter/exit vehicles · H = hide HUD · Esc = pause</div>
        <div class="row dim small">Capture level: Animal Control sends vans, wranglers with catch poles and net launchers, dart drones and the Containment Unit. Lose them (hide in a hideout, blend in with F, or out-climb them) and the paws fade. Get caught and you wake up at the pound minus your loose loot.</div>`; break;
    }
    this.el.phone.innerHTML = `<div class="phonetop">📱 <b>POCKETS' PHONE</b> <span class="dim">[Tab] close · [A/D] tabs · [W/S] rows · [E] select</span></div><div class="tabs">${tabs}</div><div class="body">${body}</div>`;
    const selRow = this.el.phone.querySelector('.row.sel'); if (selRow) selRow.scrollIntoView({ block: 'nearest' }); }
  renderPause() { const g = this.g; this.el.pause.innerHTML = `<div class="panel"><h1 style="font-size:27px">GRAN THEFT BANANA</h1><div class="dim">Paused · Port Mango</div>
    <div class="btn big" data-act="resume">RESUME</div><div class="btn big" data-act="save">SAVE GAME</div><div class="btn big" data-act="phone_open">📱 PHONE</div><div class="btn big" data-act="online_open">ONLINE</div><div class="btn big" data-act="controls">CONTROLS</div><div class="btn big" data-act="unstuck">GET UNSTUCK</div><div class="btn big" data-act="settings">SETTINGS · ${(g.settings ? g.settings.preset : 'high').toUpperCase()}</div><div class="btn big" data-act="volume">SOUND: ${g.audio.vol > 0.1 ? 'ON' : 'OFF'}</div>${this.confirmNew ? '<div class="row warn" style="margin:10px 0 4px">Start over? Your cash, hideouts and progress will be wiped.</div><div class="btn big warn" data-act="newgame_yes">YES, START OVER</div><div class="btn big" data-act="newgame_no">NO, KEEP PLAYING</div>' : '<div class="btn big warn" data-act="newgame">NEW GAME</div>'}
    <div class="small dim">Made with AssetForge · no guns were modelled in the making of this game</div></div>`; }
  static FILTERS = ['none', 'sepia(0.6) contrast(1.1)', 'saturate(1.8) contrast(1.15)', 'grayscale(1) contrast(1.3)', 'hue-rotate(300deg) saturate(1.4) contrast(1.1)'];
  applyFilter() { this.g.canvas.style.filter = this.g.mode === 'photo' ? UI.FILTERS[this.photoFilter] || 'none' : 'none'; const names = ['Natural', 'Vice Sepia', 'Neon Pop', 'Noir', 'Mango Dream']; if (this.g.mode === 'photo') this.toast('Filter: ' + names[this.photoFilter], 1.2); }
  snapshot() { try { if (this.g.features) this.g.features.onPhoto(); } catch (e) { } try { const c = this.g.canvas; const off = document.createElement('canvas'); off.width = c.width; off.height = c.height; const x = off.getContext('2d'); x.filter = UI.FILTERS[this.photoFilter] || 'none'; x.drawImage(c, 0, 0);
      x.filter = 'none'; x.font = `bold ${Math.round(c.height * 0.03)}px system-ui`; x.fillStyle = '#ffd447'; x.textAlign = 'right'; x.fillText('GRAN THEFT BANANA · PORT MANGO', c.width - 24, c.height - 24);
      const url = off.toDataURL('image/png'); const box = document.getElementById('photobox'); box.innerHTML = `<div class="photoinner"><img src="${url}"><div class="small">Your photo · right-click or long-press the image to save it · <span class="btn" id="photoclose">close</span></div></div>`; box.style.display = '';
      document.getElementById('photoclose').onclick = () => { box.style.display = 'none'; }; this.toast('Photo taken.'); } catch (e) { this.toast('Could not take the photo here.'); } }
}

// ---------------------------------------------------------------- skills
class Skills {
  constructor(game) { this.g = game; this.owned = new Set(); this.points = 1; this.xp = 0; this.level = 1;
    this.trees = [
      { name: 'MOVEMENT TECH', nodes: [{ id: 'mv_dash2', name: 'Triple Dash', desc: 'A third dash charge.', cost: 1 }, { id: 'mv_wallrun', name: 'Long Wall-run', desc: 'Wall-runs last 50% longer.', cost: 1 }, { id: 'mv_air', name: 'Air Control', desc: 'Steer harder mid-air.', cost: 1 }, { id: 'mv_climb', name: 'Iron Grip', desc: 'Climb faster, grip drains slower.', cost: 2 }, { id: 'mv_quad', name: 'Quad Burst', desc: '+5% all speeds; gallop sooner.', cost: 2 }] },
      { name: 'SLINGSHOT & THROWING', nodes: [{ id: 'sl_aim', name: 'Steady Aim', desc: 'Tighter reticle, faster shots.', cost: 1 }, { id: 'sl_pouch', name: 'Bigger Pouch', desc: 'Carry 2× ammo.', cost: 1 }, { id: 'sl_heavy', name: 'Heavy Pebbles', desc: 'Pebbles stagger instead of stun.', cost: 2 }, { id: 'sl_arm', name: 'Cannon Arm', desc: 'Thrown objects fly 40% faster.', cost: 2 }] },
      { name: 'MELEE', nodes: [{ id: 'me_whip', name: 'Tail Cyclone', desc: 'Tail whip radius 4 m.', cost: 1 }, { id: 'me_heavy', name: 'Heavy Hands', desc: 'Melee knocks down longer.', cost: 1 }, { id: 'me_dive', name: 'Dive Bomb', desc: 'Dive kicks shockwave on landing.', cost: 2 }, { id: 'me_counter', name: 'Pole Reversal', desc: 'Struggle out of catch poles 2× faster.', cost: 2 }] },
      { name: 'STEALING & RANSOM', nodes: [{ id: 'st_fingers', name: 'Light Fingers', desc: '+20% pickpocket success.', cost: 1 }, { id: 'st_pockets', name: 'Deep Pockets', desc: 'Carry 4 more items.', cost: 1 }, { id: 'st_lock', name: 'Lockpick', desc: 'Hotwire cars and tills 2× faster.', cost: 1 }, { id: 'st_nego', name: 'Silver Tongue', desc: 'Ransom offers start at 90% and demands rarely backfire.', cost: 2 }, { id: 'st_eye', name: 'Fence Eye', desc: 'See item values from afar; luxury items glow.', cost: 2 }] },
      { name: 'ANIMAL BLACK MARKET', nodes: [{ id: 'bm_haggle', name: 'Haggler', desc: '+15% at every animal buyer.', cost: 1 }, { id: 'bm_courier', name: 'Courier Pigeons', desc: 'Sell small items from the phone at 70%.', cost: 1 }, { id: 'bm_friend', name: 'Faction Friend', desc: 'Reputation gains ×1.5.', cost: 2 }, { id: 'bm_night', name: 'Night Market', desc: 'Buyers pay +25% at night.', cost: 2 }] },
      { name: 'BASE BUILDING', nodes: [{ id: 'bb_camo', name: 'Camo Instinct', desc: 'Animal Control loses you faster near your hideouts.', cost: 1 }, { id: 'bb_vault', name: 'Vault', desc: '+6 stash slots everywhere.', cost: 1 }, { id: 'bb_traps', name: 'Trap Master', desc: 'Banana-peel traps around hideouts floor raiders.', cost: 2 }, { id: 'bb_landlord', name: 'Landlord', desc: 'Rent income ×2.', cost: 2 }] }];
    this.all = {}; for (const t of this.trees) for (const n of t.nodes) this.all[n.id] = n; }
  has(id) { return this.owned.has(id); }
  canBuy(id) { const n = this.all[id]; return n && !this.owned.has(id) && this.points >= n.cost; }
  buy(id) { if (!this.canBuy(id)) return false; this.points -= this.all[id].cost; this.owned.add(id); this.g.ui.toast('Skill unlocked: ' + this.all[id].name); this.g.audio.play('levelup'); return true; }
  next() { return 100 * this.level * this.level; }
  addXp(n) { this.xp += n; while (this.xp >= this.next()) { this.xp -= this.next(); this.level++; this.points++; this.g.ui.toast(`LEVEL ${this.level}! +1 skill point (Tab → Skills)`, 4); this.g.audio.play('levelup'); } }
}
