// ============================================================================ heist.js - bank jobs, armoured trucks, laundering dirty money
'use strict';

// Marked bills from a bank or a truck: heavy, worth a lot, and no buyer will touch them until they're laundered.
ITEMS.heistbag = { name: 'Bag of Marked Bills', value: 2500, cat: 'dirty' };

class Heists {
  constructor(game) {
    this.g = game; const W = game.W, shops = W.points.filter(p => p.type === 'shop');
    // three banks: the grandest storefront in each busy district
    const pick = (dist, name, vault) => { const old = W.points.find(p => p.type === 'bank' && p.name === name); if (old) return { pt: old, name, vault, cool: -1e9, cased: false };   // a reset keeps the same banks
      const c = shops.filter(s => s.district === dist && !s.converted).sort((a, b) => (b.value || 0) - (a.value || 0))[0]; if (!c) return null; c.type = 'bank'; c.converted = true; c.name = name; return { pt: c, name, vault, cool: -1e9, cased: false }; };
    this.banks = [pick('midtown', 'PORT MANGO SAVINGS & LOAN', 9000), pick('neon', 'FIRST NEON TRUST', 14000), pick('beach', 'COCONUT CREDIT UNION', 7000)].filter(Boolean);
    // a laundromat that asks no questions (for a fee)
    const l = W.points.find(p => p.type === 'laundromat') || shops.filter(s => !s.converted && s.district === 'midtown').sort((a, b) => b.z - a.z)[0] || shops.find(s => !s.converted); if (l) { l.type = 'laundromat'; l.converted = true; l.name = 'SUDS & BUCKS LAUNDROMAT'; } this.laundromat = l;
    this.heist = null; this.truckT = 75 + Math.random() * 60; this.truck = null; this.caseT = 0; this.ui = null; this.introduced = false; this.uiT = 0;
  }
  get active() { return !!this.heist; }
  bagCount() { return this.g.systems.inventory.filter(i => i.kind === 'heistbag').length; }
  // how much the bags slow you down
  bagMul() { const n = this.bagCount(); return n ? Math.max(0.62, 1 - 0.11 * n) : 1; }
  markers() { const out = [];
    for (const b of this.banks) out.push({ x: b.pt.x, z: b.pt.z, col: this.g.time - b.cool < 600 ? '#777' : '#3cff9a', icon: '$$', label: b.name });
    if (this.laundromat) out.push({ x: this.laundromat.x, z: this.laundromat.z, col: '#8ad8ff', icon: '~', label: 'Laundromat (launder marked bills)' });
    if (this.truck && this.truck.alive && !this.truck.robbed) out.push({ x: this.truck.pos[0], z: this.truck.pos[2], col: '#3cff9a', icon: '▣', label: 'Armoured truck' });
    return out; }
  // ---------------------------------------------------------------- prompts at banks, the laundromat, the truck
  prompt(input, act) { const g = this.g, p = g.player, ui = g.ui, S = g.systems;
    const t = this.truck; if (t && t.alive && !t.robbed) { const f = t.fwd, rear = [t.pos[0] - f[0] * (t.spec.len + 0.6), t.pos[2] - f[2] * (t.spec.len + 0.6)];
      if (Math.hypot(rear[0] - p.pos[0], rear[1] - p.pos[2]) < 2.6) { if (Math.abs(t.speed) > 1.2) { ui.setPrompt({ key: 'E', text: 'Armoured truck: wait till it stops (red lights!) or ram it open' }); return true; }
        ui.setPrompt({ key: 'E', text: `hold to crack the back doors… ${Math.round((this.truckHold || 0) / 3 * 100)}%` });
        if (input.interactHeld) { this.truckHold = (this.truckHold || 0) + g.frameDt * (g.skills.has('st_lock') ? 1.6 : 1); t.scareT = Math.max(t.scareT, 0.5); if (this.truckHold >= 3) this.burstTruck(t); } else this.truckHold = 0;
        return true; } }
    return false; }
  // the laundromat counter (inside Suds & Bucks)
  launderPrompt(act) { const g = this.g, S = g.systems, ui = g.ui; const bags = S.inventory.filter(i => i.cat === 'dirty'); const sum = bags.reduce((a, i) => a + i.value, 0), rate = g.skills.has('bm_haggle') ? 0.9 : 0.8;
    ui.setPrompt({ key: 'E', text: bags.length ? `launder ${bags.length} bag${bags.length > 1 ? 's' : ''}: $${sum.toLocaleString()} → $${Math.round(sum * rate).toLocaleString()} clean` : 'Suds: "Bring me marked bills and I\'ll make them sparkle."' });
    if (!act || !bags.length) return; if (S.captureLevel > 0) { g.ui.say('Suds', 'Not with Animal Control on your tail, pal. Lose them first.', 3); S.interactCd = 1; return; }
    S.inventory = S.inventory.filter(i => i.cat !== 'dirty'); const clean = Math.round(sum * rate); S.earn(clean, 'laundered'); S.stats['money laundered'] = (S.stats['money laundered'] || 0) + clean; g.audio.play('cash');
    g.ui.say('Suds', ['Clean as a whistle. Pleasure doing business.', 'Spin cycle\'s done. Smells like money.', 'I didn\'t see a thing. I never do.'][Math.floor(Math.random() * 3)], 3); S.interactCd = 1; g.missions.event('launder', sum); }
  // ---------------------------------------------------------------- the bank job (at the vault door, inside the bank)
  start(b) { const g = this.g, p = g.player, night = g.R.light.nightMix || 0;
    const time = 55 + (b.cased ? 18 : 0) + Math.round(night * 12) + (g.skills.has('st_lock') ? 8 : 0);
    const targets = []; while (targets.length < 3) { const v = Math.floor(Math.random() * 100); if (targets.every(q => Math.abs(q - v) > 12)) targets.push(v); }
    this.heist = { bank: b, phase: 'dial', t: time, max: time, dial: Math.floor(Math.random() * 100), targets, idx: 0, bags: [], bagCap: 3000, cash: 0, alarm: false, lootLeft: b.vault * (0.85 + Math.random() * 0.3), tickT: 0 };
    p.vel = [0, 0, 0]; p.blend = false; g.audio.play('uiopen'); this.openUI(); g.ui.toast('Crack it before the time lock re-arms. Watch the guards and the cameras.', 3.5); }
  update(dt, input) { const g = this.g, p = g.player, S = g.systems;
    // casing: hang around the door in monkey mode
    let near = null; for (const b of this.banks) if (Math.hypot(b.pt.x - p.pos[0], b.pt.z - p.pos[2]) < 10) near = b;
    if (near && !near.cased && p.blend && !this.heist && !(g.interiors && g.interiors.inside)) { this.caseT += dt; if (this.caseT > 6) { near.cased = true; this.caseT = 0; g.ui.toast(`Cased ${near.name}: guard rotation and camera blind spots noted. +18 s in the vault.`, 4); g.audio.play('levelup', 0.5); } } else if (!near) this.caseT = 0;
    this.updateTruck(dt);
    const h = this.heist; if (!h) return;
    h.t -= dt; if (h.t <= 0 && !h.alarm) this.trip('The alarm! Grab what you can and GO.');
    if (h.phase === 'dial') {
      // A / D turn the dial; the clicks get louder near a number; Space sets the pin
      const spd = (input.sprint ? 60 : 26) * dt; h.dial = (h.dial + input.x * spd + 100) % 100;
      const tgt = h.targets[h.idx], dd = Math.min(Math.abs(h.dial - tgt), 100 - Math.abs(h.dial - tgt)); h.near = dd;
      h.tickT -= dt; if (Math.abs(input.x) > 0.1 && h.tickT <= 0) { h.tickT = 0.09; g.audio.play('click', clamp(1.1 - dd / 18, 0.12, 1.2)); if (dd < 2.5) g.cam.shake = 0.05; }
      if (input.jumpPressed) { if (dd <= 2.5) { h.idx++; g.audio.play('grab'); if (h.idx >= 3) { h.phase = 'loot'; g.audio.play('thud'); g.audio.play('levelup', 0.6); g.ui.toast('Vault open! Mash E to stuff the bags. Space to leave.', 3); } }
        else { h.t -= 6; g.audio.play('fail', 0.6); g.cam.shake = 0.15; h.flash = 0.4; } }
      if (input.vehicle || input.dashPressed) this.leave();
    } else if (h.phase === 'loot') {
      if (input.interact && h.lootLeft > 0) { if (!h.bags.length || h.bags[h.bags.length - 1] >= h.bagCap) { if (h.bags.length >= 3) { g.ui.toast('Three bags is all a monkey can carry.', 1.5); } else h.bags.push(0); }
        const b = h.bags.length - 1; if (h.bags[b] < h.bagCap) { const grab = Math.min(h.lootLeft, h.bagCap - h.bags[b], 140 + Math.random() * 160); h.bags[b] += grab; h.lootLeft -= grab; h.cash += grab; g.audio.play('coin', 0.5); } }
      if (input.jumpPressed || input.vehicle) this.leave();
    }
    if (h.flash > 0) h.flash -= dt;
    this.uiT -= dt; if (this.uiT <= 0) { this.uiT = 1 / 20; this.drawUI(); } }
  trip(msg) { const g = this.g, h = this.heist; if (!h || h.alarm) return; h.alarm = true; g.audio.play('alarm'); g.ui.toast(msg, 3); const b = h.bank;
    g.systems.heat = Math.max(g.systems.heat, 3.6); g.systems.raiseCapture(0.6, 'bank alarm'); g.npcs.alarm(g.player.pos, 30);
    if (g.interiors && g.interiors.inside) g.interiors.raiseAlarm('the vault alarm');
    for (let i = 0; i < 2; i++) g.npcs.spawnOfficer([b.pt.x + Math.sin(b.pt.yaw * Math.PI / 180) * 6 + (i - 0.5) * 3, terrainH(b.pt.x, b.pt.z), b.pt.z + Math.cos(b.pt.yaw * Math.PI / 180) * 6], 'wrangler');   // and a welcome party outside
    this.roadblocks(b); }
  // vans parked across the roads around the bank
  roadblocks(b) { const g = this.g, V = g.vehicles; const near = V.J.map((j, i) => [i, Math.hypot(j[0] - b.pt.x, j[1] - b.pt.z)]).filter(q => q[1] < 90).sort((a, c) => a[1] - c[1]).slice(0, 3);
    for (const [i] of near) { const j = V.J[i]; const v = new Vehicle(g, 'van', 'van', [j[0], terrainH(j[0], j[1]), j[1]], Math.random() * Math.PI, null); v.ac = true; v.parkedAC = true; v.parked = true; v.siren = true; v.roadblock = true; V.list.push(v);
      g.npcs.spawnOfficer([j[0] + 3, terrainH(j[0], j[1]), j[1] + 3], g.systems.captureLevel >= 4 ? 'containment' : 'wrangler'); } }
  leave(teardown) { const g = this.g, p = g.player, S = g.systems, h = this.heist; if (!h) return; const b = h.bank;
    let got = 0; for (const v of h.bags) { if (v < 50) continue; const it = S.addItem('heistbag', { value: Math.round(v) }); if (it) got += Math.round(v); else { S.spawnDrop('heistbag', p.pos); S.drops[S.drops.length - 1].value = Math.round(v); } }
    b.cool = g.time; b.cased = false; this.heist = null; this.closeUI();
    if (got > 0) { S.stats['banks robbed'] = (S.stats['banks robbed'] || 0) + 1; p.addFlow(25, 'BANK JOB'); g.missions.event('bank', got); g.audio.play('steal');
      g.ui.toast(`$${got.toLocaleString()} in marked bills. Now get OUT — then lose Animal Control and launder it at Suds & Bucks.`, 5);
      if (!teardown && g.interiors && g.interiors.inside) g.interiors.raiseAlarm('the open vault'); else if (!h.alarm) { S.heat = Math.max(S.heat, 2.6); S.raiseCapture(0.5, 'bank'); } }
    else g.ui.toast('Walked away from the vault empty-handed.', 2.5); }
  // ---------------------------------------------------------------- armoured trucks
  updateTruck(dt) { const g = this.g, V = g.vehicles, p = g.player;
    if (this.truck && (!this.truck.alive || !V.list.includes(this.truck))) this.truck = null;
    if (this.truck && !this.truck.robbed && this.truck.dents >= 5) this.burstTruck(this.truck);
    if (this.truck) return; this.truckT -= dt; if (this.truckT > 0) return; this.truckT = 220 + Math.random() * 140;
    for (let k = 0; k < 30; k++) { const j = Math.floor(Math.random() * V.J.length), jp = V.J[j], d = Math.hypot(jp[0] - p.pos[0], jp[1] - p.pos[2]); if (d < 90 || d > 170 || !V.adj[j].length) continue;
      const t = new Vehicle(g, 'truck', 'truck', [jp[0], terrainH(jp[0], jp[1]), jp[1]], 0, [0.22, 0.34, 0.27, 0]); t.parked = false; t.locked = true; t.traffic = true; t.armored = true; t.name = 'Armoured Truck'; t.node = j; t.next = V.adj[j][0]; t.speedWant = 10; t.P.mass *= 1.8;
      const [tx, tz] = V.laneTarget(t, t.node, t.next); t.yaw = Math.atan2(tx - t.pos[0], tz - t.pos[2]); V.list.push(t); this.truck = t; g.ui.toast('An armoured truck is making its rounds. Catch it at a red light, or ram the doors open. ★★', 5); g.audio.play('alert', 0.5); return; } }
  burstTruck(t) { const g = this.g, S = g.systems; t.robbed = true; t.traffic = false; t.parked = true; t.scareT = 99; this.truckHold = 0; const f = t.fwd;
    for (let i = 0; i < 3; i++) { S.spawnDrop('heistbag', [t.pos[0] - f[0] * (t.spec.len + 1.2) + (i - 1) * 0.8, t.pos[1] + 0.2, t.pos[2] - f[2] * (t.spec.len + 1.2)]); S.drops[S.drops.length - 1].value = 900 + Math.round(Math.random() * 700); }
    g.audio.play('boom', 0.5); g.audio.play('alarm', 0.7); S.raiseCapture(1.8, 'armoured truck'); g.npcs.alarm(t.pos, 25); g.ui.toast('The back doors burst open! Grab the bags!', 3); S.stats['trucks cracked'] = (S.stats['trucks cracked'] || 0) + 1; }
  // ---------------------------------------------------------------- the vault screen
  openUI() { let el = document.getElementById('heist'); if (!el) { el = document.createElement('div'); el.id = 'heist'; document.body.appendChild(el); } el.style.display = 'block'; this.ui = el; document.body.classList.add('inheist'); this.drawUI(); }
  closeUI() { if (this.ui) this.ui.style.display = 'none'; document.body.classList.remove('inheist'); }
  drawUI() { const h = this.heist, el = this.ui; if (!h || !el) return; const pct = clamp(h.t / h.max, 0, 1), secs = Math.max(0, Math.ceil(h.t));
    const ticks = Array.from({ length: 20 }, (_, i) => { const a = i / 20 * Math.PI * 2; return `<line x1="${100 + Math.sin(a) * 78}" y1="${100 - Math.cos(a) * 78}" x2="${100 + Math.sin(a) * (i % 5 ? 70 : 64)}" y2="${100 - Math.cos(a) * (i % 5 ? 70 : 64)}" />`; }).join('');
    const nums = [0, 25, 50, 75].map(v => { const a = v / 100 * Math.PI * 2; return `<text x="${100 + Math.sin(a) * 52}" y="${104 - Math.cos(a) * 52}">${v}</text>`; }).join('');
    const ang = -h.dial / 100 * 360, glow = h.phase === 'dial' ? clamp(1 - h.near / 10, 0, 1) : 0;
    const pins = h.targets.map((_, i) => `<span class="pin ${i < h.idx ? 'on' : ''}"></span>`).join('');
    const bags = [0, 1, 2].map(i => { const v = h.bags[i] || 0; return `<div class="bag ${v ? 'on' : ''}"><div style="height:${Math.round(v / h.bagCap * 100)}%"></div><span>$${Math.round(v / 100) / 10}k</span></div>`; }).join('');
    el.innerHTML = `<div class="hh"><b>${h.bank.name}</b><span class="${h.alarm ? 'alarm' : ''}">${h.alarm ? 'ALARM — GET OUT' : 'ALARM IN ' + secs + 's'}</span></div><div class="bar"><div style="width:${pct * 100}%;background:${pct < 0.3 ? '#ff4040' : '#3cff9a'}"></div></div>` +
      (h.phase === 'dial' ? `<div class="dialwrap ${h.flash > 0 ? 'bad' : ''}"><svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="88" class="rim" style="stroke:rgba(60,255,154,${0.25 + glow * 0.75})"/><g class="tk">${ticks}</g><g transform="rotate(${ang} 100 100)"><circle cx="100" cy="100" r="80" class="face"/><g class="num">${nums}</g><circle cx="100" cy="100" r="18" class="hub"/></g><polygon points="100,6 92,-6 108,-6" class="ptr" transform="translate(0,14)"/></svg>
        <div class="side"><div class="pins">${pins}</div><div class="read">${Math.floor(h.dial).toString().padStart(2, '0')}</div><p><b>A / D</b> turn the dial (Shift = fast)<br>listen for the click to get loud<br><b>Space</b> set the pin · wrong pins cost 6 s<br><b>V</b> bail out</p></div></div>`
        : `<div class="loot"><div class="bags">${bags}</div><div class="side"><div class="read">$${Math.round(h.cash).toLocaleString()}</div><p><b>mash E</b> stuff the bags (they're heavy outside)<br>vault: $${Math.round(h.lootLeft).toLocaleString()} left<br><b>Space</b> leave with what you've got</p></div></div>`); }
}
