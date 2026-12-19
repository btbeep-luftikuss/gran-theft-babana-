// ============================================================================ systems.js - economy, stealing, ransom, animal black market, hideouts, Animal Control heat, save/load
'use strict';

const ITEMS = {
  phone: { name: 'Smartphone', value: 180, cat: 'tech' }, laptop: { name: 'Laptop', value: 520, cat: 'tech' }, watch: { name: 'Gold Watch', value: 420, cat: 'jewelry' }, jewelbox: { name: 'Jewel Box', value: 900, cat: 'jewelry' },
  handbag: { name: 'Luxury Handbag', value: 650, cat: 'luxury' }, trophy: { name: 'Golf Trophy', value: 800, cat: 'luxury' }, briefcase: { name: 'Briefcase of Documents', value: 700, cat: 'documents' }, cashbag: { name: 'Bag of Cash', value: 300, cat: 'cash' },
  cash: { name: 'Wallet', value: 60, cat: 'cash' }, banana: { name: 'Banana', value: 5, cat: 'food' }, goldbanana: { name: 'GOLDEN BANANA', value: 1000, cat: 'legend' }, idol: { name: 'Golden Idol', value: 6000, cat: 'legend' }, coconut: { name: 'Coconut', value: 8, cat: 'food', throw: 1 },
  donut: { name: 'Donut', value: 12, cat: 'food' }, burger: { name: 'Burger', value: 15, cat: 'food' }, pizza_slice: { name: 'Pizza Slice', value: 10, cat: 'food' }, frying_pan: { name: 'Frying Pan', value: 30, cat: 'tools', throw: 1 }, bat: { name: 'Baseball Bat', value: 60, cat: 'tools' },
  till: { name: 'Shop Till', value: 250, cat: 'cash' }, crate: { name: 'Import Crate', value: 400, cat: 'tools' }, painting: { name: 'Oil Painting', value: 1500, cat: 'luxury' }, vase: { name: 'Ming Vase (replica)', value: 1100, cat: 'luxury' }, deed: { name: 'Property Deed', value: 1300, cat: 'documents' },
  drone_parts: { name: 'Drone Parts', value: 350, cat: 'tech' }, keys: { name: 'Yacht Keys', value: 950, cat: 'documents' }, wig: { name: 'Celebrity Wig', value: 600, cat: 'luxury' },
};
const OWNERS = ['Chadwick Flamingo III', 'Tiffani Yachtbro', 'The Flamingo Family', 'Kyle from Crypto', 'Bianca Bottomless', 'Mayor Sunscreen', 'Reverend Jetski', 'Coach Pickleball', 'Villa Influenza', 'Duchess Von Pool'];

class Systems {
  constructor(game) {
    this.g = game; this.cash = 120; this.inventory = []; this.ammo = { marble: 10, paint: 4, stink: 3, firecracker: 2 }; this.captureLevel = 0; this.heat = 0; this.lostT = 0; this.seenByAC = false; this.day = 1;
    this.AMMO = [{ id: 'pebble', name: 'Pebble', inf: true, mesh: 'coconut', scale: 0.25 }, { id: 'marble', name: 'Marble', mesh: 'coconut', scale: 0.3 }, { id: 'paint', name: 'Paintball', mesh: 'coconut', scale: 0.35 }, { id: 'stink', name: 'Stink Bomb', mesh: 'coconut', scale: 0.5 }, { id: 'firecracker', name: 'Firecracker', mesh: 'dart', scale: 1.2 }, { id: 'peel', name: 'Banana Peel', mesh: 'banana', scale: 1.3 }];
    this.factions = [
      { id: 'raccoon', name: 'Trash Panda Syndicate', icon: '🦝', rep: 0, mult: { tech: 1.5, jewelry: 0.7, cash: 0.8, tools: 1.0, food: 0.8, luxury: 0.6, documents: 0.5, legend: 2 }, lines: ['Shiny. SHINY. Gimme.', 'Bandit Dupree don\'t ask questions. Bandit Dupree asks for the charger.', 'You bring me a phone with a cracked screen one more time...'] },
      { id: 'pigeon', name: 'The Pigeon Post', icon: '🐦', rep: 0, mult: { jewelry: 1.6, luxury: 1.1, tech: 0.6, cash: 0.9, documents: 1.0, food: 0.5, tools: 0.3, legend: 2 }, lines: ['Coo. Lady Coo appreciates the sparkle.', 'My birds saw everything. They always do.', 'Gold goes up. Bread goes down. Coo.'] },
      { id: 'seagull', name: 'The Pigeon Post', icon: '🐦', rep: 0, mult: { jewelry: 1.5, luxury: 1.0, tech: 0.6, cash: 0.9, documents: 1.0, food: 1.5, tools: 0.3, legend: 2 }, lines: ['MINE. Mine mine mine. Fine, here\'s the money.', 'Captain Squawk accepts fries as a currency.'] },
      { id: 'dog', name: 'The Stray Union', icon: '🐕', rep: 0, mult: { food: 3.0, luxury: 1.3, cash: 0.9, tools: 0.8, tech: 0.4, jewelry: 0.4, documents: 0.6, legend: 2 }, lines: ['Big Mutt smells... a handbag? Leather? Oh that\'s GOOD.', 'Who\'s a good thief? YOU are.', 'The Union takes care of its own, kid.'] },
      { id: 'cat', name: 'The Stray Union', icon: '🐈', rep: 0, mult: { food: 2.5, luxury: 1.4, cash: 0.9, tools: 0.5, tech: 0.5, jewelry: 0.9, documents: 0.6, legend: 2 }, lines: ['Duchess will consider it. ... Fine. Money.', 'Soft things. Warm things. Bring more.', 'I knocked a vase off a shelf once. Changed my life.'] },
      { id: 'gator', name: 'The Swamp Lords', icon: '🐊', rep: 0, mult: { tools: 1.6, documents: 1.4, cash: 1.0, tech: 0.7, jewelry: 0.8, luxury: 0.9, food: 1.2, legend: 2 }, lines: ['Grandpa Gums has eaten four golf carts. He wants a fifth.', 'Paperwork. Deeds. Titles. The swamp runs on paperwork, boy.', 'Slow down, monkey. Swamp time.'] },
    ];
    for (const f of this.factions) f.tier = () => f.rep >= 60 ? 'Family' : f.rep >= 30 ? 'Associate' : f.rep >= 10 ? 'Known' : 'Stranger';
    this.UPGRADES = { storage: { name: 'Storage', max: 3, cost: [300, 800, 1800] }, camo: { name: 'Camouflage', max: 3, cost: [250, 700, 1500] }, defense: { name: 'Defenses', max: 2, cost: [500, 1400] }, income: { name: 'Rent to animals', max: 3, cost: [400, 1000, 2200] }, garage: { name: 'Vehicle hideaway', max: 1, cost: [900] } };
    this.bases = this.g.W.points.filter(p => p.type === 'base').map((p, i) => ({ id: p.base, name: p.name, kind: { treehouse: 'Treehouse', pipeden: 'Storm drain', watertower: 'Rooftop nest', billboard: 'Billboard camp' }[p.base], x: p.x, z: p.z, y: p.y, owned: false, price: [0, 600, 1500, 2500][i] ?? 1000, upgrades: {}, stash: [], district: DISTRICT_NAMES[districtAt(p.x, p.z)], raidT: 0, incomeT: 0 }));
    this.drops = []; this.activeDrops = []; this.ransomRecords = []; this.hotwire = null; this.rob = null; this.stats = { 'items stolen': 0, 'pockets picked': 0, 'shops robbed': 0, 'cars jacked': 0, 'ransoms collected': 0, 'ransom cash': 0, 'sold to animals': 0, 'officers floored': 0, 'pedestrians flattened': 0, 'vans wrecked': 0, 'drones downed': 0, 'times captured': 0, 'times run over': 0, 'slingshot hits': 0, 'shots fired': 0, 'things thrown': 0, 'golden bananas': 0, 'best flow combo': 0 };
    this.totalEarned = 0; this.robbedShops = new Set(); this.robbedPoints = new Map(); this.lookUnlocks = { cap: true, bandana: true, shades: false, chain: false, vest: false }; this.raid = null; this.tutorial = 0; this.lastSave = 0; this.interactCd = 0; this.dropT = 0;
    this.pickupMeshes = {}; this.pickupInst = [];
  }
  carryCap() { return 6 + (this.g.skills.has('st_pockets') ? 4 : 0); }
  stashCap(b) { return 6 + (b.upgrades.storage || 0) * 6 + (this.g.skills.has('bb_vault') ? 6 : 0); }
  money(n) { return '$' + Math.round(n).toLocaleString(); }
  earn(n, why) { n = Math.round(n * (this.g.player.flowTier >= 3 ? 2 : 1)); this.cash += n; this.totalEarned += n; this.g.audio.play('cash'); this.g.ui.toast(`+${this.money(n)}${why ? ' · ' + why : ''}${this.g.player.flowTier >= 3 ? ' (ON FIRE ×2)' : ''}`); this.g.skills.addXp(n * 0.25); }
  // ---------------------------------------------------------------- update
  update(dt, input) {
    const g = this.g, p = g.player;
    // capture level decay / escalation
    if (this.captureLevel > 0 && g.wanted) g.wanted.tick(dt);          /* wanted.js: line of sight, search area, GTA-style */
    else if (this.captureLevel > 0) { if (this.seenByAC && !p.blend && p.captured <= 0) { this.lostT = 0; this.heat = Math.min(this.heat + dt * 0.02, this.captureLevel + 0.99); } else { this.lostT += dt; const near = this.baseAt(p.pos); const k = (near && near.owned ? 2.2 + (near.upgrades.camo || 0) * 0.6 : 1) * (g.skills.has('bb_camo') && near ? 1.5 : 1) * (p.blend ? 1.8 : 1);
        if (this.lostT > 6) this.heat -= dt * 0.11 * k; }
      this.heat = Math.max(0, this.heat); const lvl = Math.ceil(this.heat - 0.001); if (lvl < this.captureLevel) { this.captureLevel = lvl; g.ui.toast(lvl ? `Capture level ${lvl}` : 'You lost Animal Control. For now.', 2.5); if (!lvl) { p.capture = 0; g.audio.setMusic(0, true); } else g.audio.setMusic(Math.min(3, lvl), true); } }
    if (p.capture > 0 && !p.lassoed && p.netT <= 0 && p.tranq <= 0) p.capture = Math.max(0, p.capture - dt * 4);
    if (p.capture >= 100 && p.captured <= 0) this.getCaptured();
    if (p.captured > 0 && p.captured - dt <= 0) this.releaseFromPound();
    // ransom timers + heat
    for (const r of this.ransomRecords) if (!r.done) { r.held += dt; r.offer = Math.min(r.item.value * 2.2, r.item.value * (r.base + 0.08 * r.held / 60) * (r.demanded ? 1.3 : 1)); const stored = r.item.where !== 'carried'; r.heat = Math.min(100, r.heat + dt * (0.35 + r.item.value / 2500) * (stored ? 1 : 1.6) * (r.demanded ? 1.5 : 1));
      if (r.heat > 60 && !r.goons && Math.random() < dt * 0.05) { r.goons = true; const b = this.bases.find(bb => bb.id === r.baseId) || null; const at = b ? [b.x, 0, b.z] : [p.pos[0] + 20, 0, p.pos[2]]; for (let i = 0; i < 2; i++) g.npcs.spawnGoon([at[0] + 6 + i * 2, terrainH(at[0] + 6, at[2]), at[2] + 4], b || { x: p.pos[0], z: p.pos[2], none: true }); g.ui.toast(`${r.owner} hired RetrievCo to get the ${r.item.name} back!`, 4); g.audio.play('alert'); }
      if (this.captureLevel >= 3 && stored && !this.raid && Math.random() < dt * 0.02 * (1 - (this.baseById(r.baseId) ? (this.baseById(r.baseId).upgrades.camo || 0) * 0.25 : 0))) this.startRaid(this.baseById(r.baseId), r); }
    // income
    for (const b of this.bases) if (b.owned && b.upgrades.income) { b.incomeT += dt; if (b.incomeT > 60) { b.incomeT = 0; const n = b.upgrades.income * 25 * (g.skills.has('bb_landlord') ? 2 : 1); this.cash += n; this.totalEarned += n; g.ui.toast(`${b.name}: +$${n} rent from the animals`); } }
    if (this.raid) this.updateRaid(dt);
    // hotwire / robbery holds
    if (this.hotwire) { if (input.interactHeld && Math.hypot(this.hotwire.v.pos[0] - p.pos[0], this.hotwire.v.pos[2] - p.pos[2]) < 4.5) { this.hotwire.t += dt * (g.skills.has('st_lock') ? 2 : 1); g.ui.setPrompt({ key: 'E', text: `hotwiring ${this.hotwire.v.name}… ${Math.round(this.hotwire.t / 1.6 * 100)}%` }); if (this.hotwire.t >= 1.6) { const v = this.hotwire.v; this.hotwire = null; v.locked = false; if (g.npcs.peds.some(n => n.dist(v.pos) < 14)) { this.raiseCapture(1, 'witnessed car theft'); g.npcs.alarm(v.pos, 14); } g.vehicles.enter(v); this.stats['cars jacked']++; g.ui.toast('Hotwired! Monkey see, monkey drive.'); } return; } else this.hotwire = null; }
    if (this.rob) { if (input.interactHeld && Math.hypot(this.rob.x - p.pos[0], this.rob.z - p.pos[2]) < 3.5) { this.rob.t += dt * (g.skills.has('st_lock') ? 1.6 : 1); g.ui.setPrompt({ key: 'E', text: `${this.rob.verb}… ${Math.round(this.rob.t / this.rob.dur * 100)}%` }); if (this.rob.t >= this.rob.dur) { const r = this.rob; this.rob = null; r.done(); } return; } else this.rob = null; }
    // interactions
    this.interactCd -= dt; this.updatePrompt(input);
    this.dropT += dt; if (this.dropT > 1) { this.dropT = 0; this.drops = this.drops.filter(d => !d.taken && d.t < 120); for (const d of this.drops) d.t += 1; }
    // tutorial beats
    if (this.tutorial === 0 && g.time > 4) { this.tutorial = 1; g.ui.say('Pockets', 'Port Mango. Sun, crime, and a whole lot of pockets. Let\'s get to work.', 4); }
    if (this.tutorial === 1 && g.time > 9) { this.tutorial = 2; g.ui.toast('WASD or arrows move · Shift sprint (hold = gallop) · Space jump · run at walls to climb · R swings from lamps · Tab = phone', 8); }
    if (g.time - this.lastSave > 90) { this.lastSave = g.time; this.save(); }
    this.stats['best flow combo'] = Math.max(this.stats['best flow combo'], p.combo);
  }
  // ---------------------------------------------------------------- capture
  raiseCapture(n, why) { const g = this.g, p = g.player; if (p.blend && why !== 'assault') n *= 0.5; const before = this.captureLevel; this.heat = Math.min(5.99, this.heat + n); const lvl = Math.max(this.captureLevel, Math.min(5, Math.ceil(this.heat - 0.001)));
    if (lvl > before) { this.captureLevel = lvl; this.lostT = 0; g.ui.toast(`CAPTURE LEVEL ${lvl} — ${['', 'a wrangler van is coming', 'two vans, catch poles out', 'spotter drones + net launchers', 'the CONTAINMENT UNIT', 'citywide lockdown. Good luck, monkey.'][lvl]}`, 3.5); g.audio.play('alert'); g.audio.setMusic(Math.min(3, lvl), true); } }
  getCaptured() { const g = this.g, p = g.player; p.captured = 4; p.lassoed = null; p.netT = 0; p.swing = null; p.vel = [0, 0, 0]; g.ui.say('Animal Control', 'Gotcha! Off to the pound, buddy.', 4); g.audio.play('fail'); this.stats['times captured']++; g.cam.shake = 0.5;
    const lost = this.inventory.length; const fine = Math.min(this.cash, Math.round(this.cash * 0.15) + 50); this.cash -= fine; this.lostLoot = lost; this.lostFine = fine; g.missions.event('captured'); }
  releaseFromPound() { const g = this.g, p = g.player; const hq = g.W.points.find(q => q.type === 'achq'); p.pos = [hq.x - 30, terrainH(hq.x - 30, hq.z - 25), hq.z - 25]; p.vel = [0, 0, 0]; p.capture = 0; this.heat = 0; this.captureLevel = 0; p.state = 'ground'; p.tranq = 0; p.stunT = 0;
    this.inventory = []; for (const r of this.ransomRecords) if (r.item.where === 'carried' && !r.done) r.done = true; g.ui.toast(`Escaped the pound (again). Lost ${this.lostLoot} items and a $${this.lostFine} "processing fee".`, 5); g.audio.setMusic(0, true); g.cam.snap = true; for (const o of g.npcs.ac) o.alive = false; }
  // ---------------------------------------------------------------- interaction prompts
  nearestPed(p) { let best = null, bd = 1.9; for (const n of this.g.npcs.peds) { if (n.state === 'knocked') continue; const d = n.dist(p.pos); if (d > bd || Math.abs(n.pos[1] - p.pos[1]) > 1.5) continue;
      // must be behind them (their facing vs direction to the monkey)
      const toP = V3.norm([p.pos[0] - n.pos[0], 0, p.pos[2] - n.pos[2]]); const f = [Math.sin(n.yaw), 0, Math.cos(n.yaw)]; if (toP[0] * f[0] + toP[2] * f[2] > 0.45 && !p.blend) continue; bd = d; best = n; } return best; }
  nearestPoint(p, types, r) { let best = null, bd = r; for (const q of this.g.W.points) { if (!types.includes(q.type)) continue; const d = Math.hypot(q.x - p.pos[0], q.z - p.pos[2]); if (d >= bd) continue; if (q.y == null) q.y = terrainH(q.x, q.z); const dy = Math.abs(q.y - p.pos[1]); if (dy < 4) { bd = d; best = q; } } return best; }
  nearestPickup(p, r) { let best = null, bd = r; const W = this.g.W; for (const it of W.pickups) { if (it.taken) continue; const d = Math.hypot(it.x - p.pos[0], it.z - p.pos[2]); if (d < bd && Math.abs(it.y - p.pos[1]) < 2.5) { bd = d; best = it; } }
    for (const it of this.drops) { if (it.taken) continue; const d = Math.hypot(it.x - p.pos[0], it.z - p.pos[2]); if (d < bd && Math.abs(it.y - p.pos[1]) < 2.5) { bd = d; best = it; } } return best; }
  updatePrompt(input) {
    const g = this.g, p = g.player, ui = g.ui; ui.setPrompt(null); if (p.vehicle || p.captured > 0 || p.state === 'swing' || p.lassoed || p.netT > 0) return;
    const act = input.interact && this.interactCd <= 0;
    // 1. pickups
    const pk = this.nearestPickup(p, 2.2); if (pk) { const info = ITEMS[pk.kind] || { name: pk.kind, value: pk.value || 0, cat: pk.cat || 'misc' }; ui.setPrompt({ key: 'E', text: `grab ${info.name}${g.skills.has('st_eye') || info.value < 100 ? ` ($${info.value})` : ''}` }); if (act) { this.take(pk); } return; }
    // 2. market buyer
    const buyer = g.npcs.animals.find(a => a.kind === 'buyer' && a.dist(p.pos) < 3.5); if (buyer) { ui.setPrompt({ key: 'E', text: `sell to ${buyer.name} (${buyer.title})` }); if (act) this.sellTo(buyer); return; }
    // 3. base
    const base = this.baseAt(p.pos); if (base) { if (!base.owned) { ui.setPrompt({ key: 'E', text: base.price ? `claim ${base.name} for $${base.price}` : `claim ${base.name} (free - squatter's rights)` }); if (act) this.claimBase(base); return; } else { ui.setPrompt({ key: 'E', text: `${base.name}: stash loot (${this.inventory.length} items) · Tab manages upgrades` }); if (act) { this.stashAll(base.id); } return; } }
    // 4. ransom drop
    const drop = this.activeDrops.find(d => Math.hypot(d.x - p.pos[0], d.z - p.pos[2]) < 4); if (drop) { ui.setPrompt({ key: 'E', text: `hand over ${drop.rec.item.name} for $${Math.round(drop.rec.offer)}` }); if (act) this.completeDrop(drop); return; }
    // 4b. doors, everything indoors, armoured trucks
    if (g.interiors && g.interiors.prompt(input, act)) return;
    if (g.heists && g.heists.prompt(input, act)) return;
    if (g.wild && g.wild.prompt(input, act)) return;
    if (g.features && g.features.prompt(input, act)) return;
    // 5. shops / trucks / houses / warehouses / stalls
    const pt = this.nearestPoint(p, ['shop', 'truck', 'house', 'mansion', 'warehouse', 'stall'], 3.2);
    if (pt) { const last = this.robbedPoints.get(pt) || -999; const cool = g.time - last < 240; const verb = { shop: 'rob the till', truck: 'crack the truck', house: 'burgle the house', mansion: 'raid the mansion', warehouse: 'break into the warehouse', stall: 'raid the stall' }[pt.type];
      ui.setPrompt({ key: 'E', text: cool ? `${pt.name || pt.type}: already hit (come back later)` : `hold to ${verb}${pt.name ? ' · ' + pt.name : ''}` }); if (act && !cool) this.startRob(pt, verb); return; }
    // 6. pickpocket
    if (this.pick && this.pickUpdate(input)) return;
    const ped = this.nearestPed(p); if (ped && ped.loot) { const where = this.pocketOf(ped); ui.setPrompt({ key: 'E', text: `hold to lift ${ped.name}'s ${where}${ped.act === 'phone' || ped.state === 'chat' ? ' · distracted' : ''}` }); if (input.interactHeld && this.interactCd <= 0) this.pick = { ped, lift: 0, notice: ped.aware || 0, where, t: 0 }; return; }
    // 7. vehicles
    let bv = null, bd = 3.2; for (const v of g.vehicles.list) { const d = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]) - v.spec.len; if (d < bd && Math.abs(v.pos[1] - p.pos[1]) < 3 && !v.wrecked && !v.remote) { bd = d; bv = v; } }
    if (bv) { ui.setPrompt({ key: 'V', text: bv.locked && bv.parked ? `hotwire ${bv.name} (hold E)` : `get in ${bv.name}` }); if (act && bv.locked && bv.parked) this.startHotwire(bv); return; }
    // 8. statics: ATM / vending
    const st = this.nearestStatic(p, ['atm', 'vending'], 2.5); if (st) { const last = this.robbedPoints.get(st) || -999; if (g.time - last > 300) { ui.setPrompt({ key: 'E', text: st.asset === 'atm' ? 'hold to jimmy the ATM' : 'hold to shake the vending machine' }); if (act) this.startRob({ type: st.asset, x: st.x, z: st.z, static: st, value: st.asset === 'atm' ? 220 : 25 }, st.asset === 'atm' ? 'jimmying the ATM' : 'shaking the machine'); } return; }
  }
  nearestStatic(p, assets, r) { let best = null, bd = r; const cell = this.g.W.cells; for (const c of cell.values()) { if (Math.abs(c.x - p.pos[0]) > CELL || Math.abs(c.z - p.pos[2]) > CELL) continue; for (const s of c.items) if (assets.includes(s.asset)) { const d = Math.hypot(s.x - p.pos[0], s.z - p.pos[2]); if (d < bd && Math.abs(s.y - p.pos[1]) < 2) { bd = d; best = s; } } } return best; }
  // ---------------------------------------------------------------- taking things
  addItem(kind, opts) { const g = this.g; const info = ITEMS[kind] || { name: kind, value: 20, cat: 'misc' }; if (this.inventory.length >= this.carryCap()) { g.ui.toast('Pockets full! Stash loot at a hideout or sell to the animals.'); return null; }
    const it = { kind, name: info.name, value: Math.round(info.value * (0.85 + Math.random() * 0.3)), cat: info.cat, where: 'carried', id: Math.random().toString(36).slice(2) }; if (opts && opts.value) it.value = opts.value; this.inventory.push(it); this.stats['items stolen']++;
    if (it.value >= 400 && it.cat !== 'cash') this.makeRansomable(it); if (kind === 'goldbanana') { this.stats['golden bananas']++; g.ui.toast(`GOLDEN BANANA ${this.stats['golden bananas']}/${this.g.W.pickups.filter(q => q.kind === 'goldbanana').length + 1}! Legendary buyers pay double.`, 4); g.player.addFlow(20, 'GOLDEN BANANA'); }
    g.missions.event('item', it); return it; }
  take(pk) { const g = this.g; if (pk.kind === 'coconut' || (ITEMS[pk.kind] && ITEMS[pk.kind].throw)) { if (!g.player.held) { pk.taken = true; g.player.held = { name: ITEMS[pk.kind].name, mesh: g.W.meshes[pk.aid || pk.kind], item: pk.kind, scale: pk.scale || 1, heavy: pk.kind === 'frying_pan' }; g.ui.toast('Picked up a ' + ITEMS[pk.kind].name + ' (G to throw)'); g.audio.play('pickup'); return; } }
    const it = this.addItem(pk.kind, { value: pk.value && pk.value > 20 ? Math.round(pk.value * (0.9 + Math.random() * 0.2)) : null }); if (it) { pk.taken = true; g.audio.play('pickup'); g.player.addFlow(2, 'LOOT'); this.interactCd = 0.3; if (pk.ped) { } } }
  tryPickThrowable() { const g = this.g, p = g.player; const W = g.W; let best = null, bd = 2.4; for (const c of W.cells.values()) { if (Math.abs(c.x - p.pos[0]) > CELL || Math.abs(c.z - p.pos[2]) > CELL) continue; for (const s of c.items) { const as = W.assets[s.asset]; if (!as || !as.throw || s.hidden) continue; const d = Math.hypot(s.x - p.pos[0], s.z - p.pos[2]); if (d < bd && Math.abs(s.y - p.pos[1]) < 2) { bd = d; best = s; } } }
    const pk = this.nearestPickup(p, 2.2); if (pk && (pk.kind === 'coconut' || (ITEMS[pk.kind] && ITEMS[pk.kind].throw))) { this.take(pk); return; }
    if (best) { best.hidden = true; const cell = W.cells.get(Math.floor(best.x / CELL) + ',' + Math.floor(best.z / CELL)); const ix = cell.items.indexOf(best); if (ix >= 0) cell.items.splice(ix, 1); for (const col of W.colliders) if (col.owner === best) { col.active = false; }
      p.held = { name: best.asset.replace('_', ' '), mesh: best.mesh, scale: best.scale, tint: best.tA, heavy: best.asset === 'dumpster' || best.asset === 'trash_can' }; g.ui.toast('Grabbed a ' + p.held.name + ' (G to throw)'); g.audio.play('pickup'); return; }
    g.ui.toast('Nothing to throw nearby (cones, bins, boxes, coconuts…)', 1.5); }
  // ---------------------------------------------------------------- pickpocketing: hold to lift, don't get noticed
  pocketOf(n) { const k = n.loot; return k === 'phone' ? (n.act === 'phone' ? 'phone (in hand!)' : 'phone (jacket)') : k === 'handbag' ? 'handbag' : k === 'watch' ? 'watch (wrist)' : k === 'laptop' ? 'laptop bag' : k === 'jewelbox' ? 'jewellery pouch' : 'wallet (back pocket)'; }
  pickUpdate(input) { const g = this.g, p = g.player, q = this.pick, n = q.ped, dt = g.frameDt || 1 / 60; q.t += dt;
    const d = n.dist(p.pos); if (!input.interactHeld || d > 2.3 || n.state === 'knocked' || n.flying || !n.loot || p.vehicle) { if (q.lift > 0.15 && q.lift < 1) g.ui.toast('Backed off.', 1); this.pick = null; this.interactCd = 0.3; g.ui.pickMeter(null); return false; }
    // how hard this mark is: the pocket, what they're doing, who's around, whether they can see you
    const hard = { 'watch (wrist)': 1.7, 'phone (in hand!)': 1.5, handbag: 1.1, 'laptop bag': 1.2, 'jewellery pouch': 1.3 }[q.where] || 0.9;
    const distracted = n.act === 'phone' || n.state === 'chat' || n.state === 'film' || n.state === 'call' || (n.distractT || 0) > 0;
    const crowd = g.npcs.peds.filter(o => o !== n && o.dist(n.pos) < 3).length, night = g.R.light.nightMix || 0;
    const toP = Math.atan2(p.pos[0] - n.pos[0], p.pos[2] - n.pos[2]), facing = Math.abs(wrapAngle(toP - n.yaw)) < 1.2;
    const fingers = g.skills.has('st_fingers') ? 1.35 : 1, speed = Math.hypot(p.vel[0], p.vel[2]);
    q.lift += dt / (1.6 * hard) * fingers * (distracted ? 1.4 : 1) * (d < 1.3 ? 1 : 0.4);
    let nr = 0.16 * hard * (n.rich ? 1.4 : 1) * (distracted ? 0.35 : 1) * (crowd ? Math.max(0.45, 1 - crowd * 0.18) : 1) * (1 - night * 0.3) / fingers * (p.blend ? 0.75 : 1);
    if (facing) nr += 1.4; if (speed > 4) nr += 0.6; if (d > 1.5) nr += 0.25;              // in front of them, rushing, or reaching from too far
    q.notice = Math.min(1, q.notice + nr * dt); n.aware = q.notice;
    if (q.notice > 0.55 && !q.warned) { q.warned = true; g.npcs.bubble(n, ['Hm?', 'Is somebody…?', 'What was that?'][Math.floor(Math.random() * 3)], 0.9); n.yaw = angleLerp(n.yaw, toP, 0.3); }
    g.ui.setPrompt({ key: 'E', text: `lifting ${q.where}…` }); g.ui.pickMeter(q);
    if (q.notice >= 1) { this.pick = null; g.ui.pickMeter(null); this.pickpocket(n, true); return true; }
    if (q.lift >= 1) { this.pick = null; g.ui.pickMeter(null); this.pickpocket(n, false, q.notice); return true; }
    return true; }
  pickpocket(ped, caught, notice) { const g = this.g, p = g.player; this.interactCd = 0.8; if (caught === undefined) caught = Math.random() > 0.65 + (g.skills.has('st_fingers') ? 0.2 : 0);
    if (!caught) { const kind = ped.loot || 'cash'; const it = this.addItem(kind); if (it) { ped.loot = null; this.stats['pockets picked']++; g.audio.play('steal'); g.ui.toast(`Lifted a ${it.name} off ${ped.name}`); p.addFlow(4, 'PICKPOCKET'); g.missions.event('pickpocket', it); if (Math.random() < 0.08 + (notice || 0) * 0.35) { setTimeout(() => { if (!ped.flying) { ped.fleeT = 4; ped.threat = [...g.player.pos]; g.npcs.bubble(ped, 'Wait… where\'s my… MONKEY!', 1); this.raiseCapture(0.4, 'spotted'); } }, 2500 + Math.random() * 3000); } } }
    else { g.npcs.bubble(ped, ['HEY! That monkey\'s got hands!', 'Help! Primate! PRIMATE!', 'Get off me, you furry little felon!'][Math.floor(Math.random() * 3)], 1); ped.yaw = Math.atan2(p.pos[0] - ped.pos[0], p.pos[2] - ped.pos[2]); if (Math.random() < 0.4 && !p.blend) { p.stunT = Math.max(p.stunT, 0.6); p.vel[0] += (p.pos[0] - ped.pos[0]) * 4; p.vel[2] += (p.pos[2] - ped.pos[2]) * 4; g.audio.play("hit", 0.6); } /* a swat */ ped.fleeT = 5; ped.threat = [...p.pos]; g.npcs.alarm(ped.pos, 12); this.raiseCapture(0.6, 'failed pickpocket'); g.audio.play('fail'); } }
  startRob(pt, verb) { const g = this.g; const dur = { shop: 2.2, truck: 2.5, house: 3.0, mansion: 4.0, warehouse: 4.0, stall: 1.2, atm: 3.0, vending: 1.5 }[pt.type] || 2; this.rob = { x: pt.x, z: pt.z, t: 0, dur, verb, done: () => this.finishRob(pt) }; this.interactCd = 0.5; }
  finishRob(pt) { const g = this.g, p = g.player; this.robbedPoints.set(pt.static || pt, g.time);
    const pools = { shop: ['till', 'cash', 'phone', 'watch'], truck: ['crate', 'crate', 'laptop', 'drone_parts', 'cashbag'], house: ['laptop', 'jewelbox', 'watch', 'handbag', 'cash'], mansion: ['painting', 'vase', 'deed', 'trophy', 'jewelbox', 'keys', 'wig'], warehouse: ['crate', 'crate', 'drone_parts', 'laptop', 'cashbag'], stall: ['cash', 'banana', 'donut', 'burger'], atm: ['cashbag'], vending: ['donut', 'cash'] };
    const pool = pools[pt.type] || ['cash']; const n = { shop: 2, truck: 3, house: 3, mansion: 4, warehouse: 4, stall: 2, atm: 1, vending: 1 }[pt.type] || 1; let got = [];
    for (let i = 0; i < n; i++) { const k = pool[Math.floor(Math.random() * pool.length)]; const it = this.addItem(k, pt.value && i === 0 ? { value: Math.round(pt.value * 0.6) } : null); if (it) got.push(it.name); }
    if (pt.type === 'shop' || pt.type === 'stall' || pt.type === 'atm' || pt.type === 'vending') { const c = Math.round((pt.value || 60) * (0.5 + Math.random() * 0.5)); this.earn(c, pt.type === 'shop' ? 'from the till' : pt.type === 'atm' ? 'ATM' : 'register'); }
    const noise = { shop: 1.0, truck: 1.0, house: 0.8, mansion: 1.5, warehouse: 1.2, stall: 0.6, atm: 1.0, vending: 0.3 }[pt.type]; this.raiseCapture(noise, pt.type); g.npcs.alarm([pt.x, 0, pt.z], 14); this.stats['shops robbed']++;
    g.audio.play('steal'); g.ui.toast(`${got.length ? 'Got: ' + got.join(', ') : 'Took what you could'} — alarm tripped!`, 3.5); p.addFlow(10, 'ROBBERY'); g.missions.event('rob', pt); }
  startHotwire(v) { this.hotwire = { v, t: 0 }; this.interactCd = 0.5; }
  spawnDrop(kind, pos, ped) { const info = ITEMS[kind] || ITEMS.cash; const mesh = this.g.W.meshes[kind === 'cash' ? 'cashbag' : kind] ? (kind === 'cash' ? 'cashbag' : kind) : 'cashbag'; this.drops.push({ kind, aid: mesh, x: pos[0] + (Math.random() - 0.5), y: pos[1], z: pos[2] + (Math.random() - 0.5), yaw: Math.random() * TAU, scale: kind === 'cash' ? 0.6 : 1, taken: false, t: 0, value: info.value, cat: info.cat }); }
  spawnDropAt(kind, pos) { this.spawnDrop(kind, pos, null); }
  dropItem(i) { const it = this.inventory[i]; if (!it) return; this.inventory.splice(i, 1); const p = this.g.player.pos; this.spawnDrop(it.kind, [p[0] + Math.sin(this.g.player.yaw), p[1], p[2] + Math.cos(this.g.player.yaw)]); const r = this.ransomRecords.find(rr => rr.item === it); if (r) r.done = true; }
  // ---------------------------------------------------------------- selling
  bestPrice(it, faction) { const g = this.g; const f = faction || this.factions.reduce((a, b) => (b.mult[it.cat] || 0.5) > (a.mult[it.cat] || 0.5) ? b : a); let m = (f.mult[it.cat] || 0.5) * (1 + Math.floor(f.rep / 10) * 0.05); if (g.skills.has('bm_haggle')) m *= 1.15; if (g.skills.has('bm_night') && g.R.light.day < 0.3) m *= 1.25; return it.value * m; }
  sellTo(buyer) { const g = this.g; const f = this.factions.find(x => x.id === buyer.faction); if (!this.inventory.length) { g.ui.say(buyer.name, 'Empty pockets? Come back when you\'ve got something.', 2.5); return; }
    let total = 0, n = 0, keep = []; for (const it of this.inventory) { const mult = f.mult[it.cat] || 0.5; if (mult < 0.75 && it.value > 100) { keep.push(it); continue; } total += this.bestPrice(it, f); n++; const r = this.ransomRecords.find(rr => rr.item === it); if (r) r.done = true; }
    if (!n) { g.ui.say(buyer.name, `Not interested in ${this.inventory.map(i => i.cat).filter((v, i, a) => a.indexOf(v) === i).join(' or ')}. ${f.lines[0]}`, 3); return; }
    this.inventory = keep; const repGain = Math.round(n * 2 * (g.skills.has('bm_friend') ? 1.5 : 1)); f.rep = Math.min(100, f.rep + repGain); if (f.id === 'seagull' || f.id === 'pigeon') { const o = this.factions.find(x => x.id === (f.id === 'seagull' ? 'pigeon' : 'seagull')); o.rep = f.rep; } if (f.id === 'dog' || f.id === 'cat') { const o = this.factions.find(x => x.id === (f.id === 'dog' ? 'cat' : 'dog')); o.rep = f.rep; }
    this.earn(total, `${n} items to ${f.name}`); this.stats['sold to animals'] += n; g.ui.say(buyer.name, f.lines[Math.floor(Math.random() * f.lines.length)] + ` (+${repGain} rep, ${f.tier()})`, 4); g.audio.play(buyer.faction === 'dog' ? 'bark' : buyer.faction === 'pigeon' || buyer.faction === 'seagull' ? 'coo' : 'chatter'); g.missions.event('sell', { faction: f.id, n, total, buyer }); this.interactCd = 1; }
  sellRemote(i) { const it = this.inventory[i]; if (!it) return; this.inventory.splice(i, 1); this.earn(this.bestPrice(it) * 0.7, 'courier pigeon sale'); }
  // ---------------------------------------------------------------- ransom
  makeRansomable(it) { const g = this.g; const r = { item: it, owner: OWNERS[Math.floor(Math.random() * OWNERS.length)], held: 0, offer: it.value * 0.6, base: g.skills.has('st_nego') ? 0.9 : 0.6, heat: 0, done: false, demanded: false, goons: false, baseId: null }; it.ransom = r; this.ransomRecords.push(r);
    setTimeout(() => { if (!r.done) { g.ui.say(r.owner, `That ${it.name} is MINE. Name your price, ape. (Tab → Ransom app)`, 4); g.audio.play('ransom'); } }, 2500); }
  ransomables() { return this.ransomRecords.filter(r => !r.done).map((r, idx) => Object.assign({}, r.item, { idx: this.ransomRecords.indexOf(r), ransom: r })); }
  ransomAction(idx, act) { const g = this.g; const r = this.ransomRecords[idx]; if (!r || r.done) return; const it = r.item;
    if (act === 'accept') { if (this.activeDrops.some(d => d.rec === r)) { g.ui.toast('Drop already arranged — check the map.'); return; } const drops = g.W.points.filter(p => p.type === 'drop'); const d = drops[Math.floor(Math.random() * drops.length)]; this.activeDrops.push({ x: d.x, z: d.z, name: d.name, rec: r }); g.ui.toast(`${r.owner}: "Meet my guy at ${d.name}. Bring the ${it.name}." (marked ◎ on the map)`, 5); g.audio.play('ransom'); }
    else if (act === 'demand') { if (r.demanded) { g.ui.toast(`${r.owner} is done negotiating.`); return; } r.demanded = true; if (Math.random() < (g.skills.has('st_nego') ? 0.15 : 0.4)) { r.heat = Math.min(100, r.heat + 30); g.ui.say(r.owner, 'You greedy little… I\'m calling RetrievCo.', 3); } else g.ui.say(r.owner, 'Fine. FINE. Thirty percent more. You\'re a menace.', 3); }
    else if (act === 'damaged') { this.removeRansomItem(r); this.earn(it.value * 0.4, 'returned ' + it.name + ' (slightly chewed)'); r.done = true; this.stats['ransoms collected']++; g.ui.say(r.owner, 'It\'s… it\'s got bite marks. Whatever. Take the money.', 3); }
    else if (act === 'destroy') { this.removeRansomItem(r); r.done = true; for (const f of this.factions) f.rep = Math.min(100, f.rep + 3); g.ui.say(r.owner, 'You WHAT? You\'ll pay for this! ...somehow.', 3); g.ui.toast('Leverage: every animal faction respects the move (+3 rep each). Heat cleared.'); g.audio.play('boom', 0.5); }
    g.missions.event('ransom', { act, rec: r }); }
  removeRansomItem(r) { const it = r.item; const i = this.inventory.indexOf(it); if (i >= 0) this.inventory.splice(i, 1); for (const b of this.bases) { const j = b.stash.indexOf(it); if (j >= 0) b.stash.splice(j, 1); } }
  completeDrop(drop) { const g = this.g, r = drop.rec; const it = r.item; const have = this.inventory.includes(it); if (!have) { g.ui.toast(`You need the ${it.name} on you (it's ${it.where === 'carried' ? 'gone' : 'in your ' + it.where}).`); return; }
    this.removeRansomItem(r); r.done = true; this.activeDrops = this.activeDrops.filter(d => d !== drop); this.earn(r.offer, 'RANSOM for the ' + it.name); this.stats['ransoms collected']++; this.stats['ransom cash'] += r.offer; g.ui.say(r.owner, ['Pleasure doing business, you absolute animal.', 'Never contact me again. Same time next week?'][Math.floor(Math.random() * 2)], 3); g.player.addFlow(15, 'RANSOM PAID'); g.missions.event('ransom_paid', r); }
  // ---------------------------------------------------------------- bases
  baseAt(pos) { for (const b of this.bases) if (Math.hypot(b.x - pos[0], b.z - pos[2]) < 5 && Math.abs(b.y - pos[1]) < 3.5) return b; return null; }
  baseById(id) { return this.bases.find(b => b.id === id); }
  claimBase(b) { const g = this.g; if (this.cash < b.price) { g.ui.toast(`Need $${b.price} to claim this hideout.`); g.audio.play('fail'); return; } this.cash -= b.price; b.owned = true; g.ui.toast(`${b.name} is yours! Stash loot here, upgrade it from the phone, fast travel from the map.`, 5); g.audio.play('levelup'); g.missions.event('base', b); this.save(); }
  stashAll(id) { const b = this.baseById(id); if (!b || !b.owned) return; let n = 0; while (this.inventory.length && b.stash.length < this.stashCap(b)) { const it = this.inventory.shift(); it.where = b.name; if (it.ransom) it.ransom.baseId = b.id; b.stash.push(it); n++; }
    this.g.ui.toast(n ? `Stashed ${n} items in the ${b.kind.toLowerCase()}.` : this.inventory.length ? 'Stash is full — upgrade Storage.' : 'Nothing to stash.'); this.g.audio.play('ui'); this.g.missions.event('stash', b); }
  takeItem(id, j) { const b = this.baseById(id); const it = b && b.stash[j]; if (!it) return; if (this.inventory.length >= this.carryCap()) { this.g.ui.toast('Pockets full.'); return; } b.stash.splice(j, 1); it.where = 'carried'; if (it.ransom) it.ransom.baseId = null; this.inventory.push(it); }
  upgradeBase(id, k) { const b = this.baseById(id), U = this.UPGRADES[k]; if (!b || !U) return; const lv = b.upgrades[k] || 0; if (lv >= U.max) return; const cost = U.cost[lv]; if (this.cash < cost) { this.g.ui.toast(`Need $${cost}.`); this.g.audio.play('fail'); return; } this.cash -= cost; b.upgrades[k] = lv + 1; this.g.ui.toast(`${b.name}: ${U.name} level ${lv + 1}`); this.g.audio.play('levelup'); this.g.missions.event('upgrade', b); }
  fastTravel(id) { const b = this.baseById(id); if (!b || !b.owned) return; const p = this.g.player; if (this.captureLevel >= 3) { this.g.ui.toast('Too hot to travel — lose Animal Control first.'); return; } p.pos = [b.x, b.y + 0.1, b.z]; p.vel = [0, 0, 0]; p.state = 'ground'; p.swing = null; p.mantle = null; this.g.cam.snap = true; this.g.ui.toast(`Fast travelled to ${b.name}.`); this.day += 0.0; }
  craft(id) { if (this.cash < 40) { this.g.ui.toast('Need $40 for ammo supplies.'); return; } this.cash -= 40; const mul = this.g.skills.has('sl_pouch') ? 2 : 1; this.ammo.marble += 10 * mul; this.ammo.paint += 4 * mul; this.ammo.stink += 3 * mul; this.ammo.firecracker += 2 * mul; this.ammo.peel = (this.ammo.peel || 0) + 3 * mul; this.g.ui.toast('Crafted a batch of marbles, paintballs, stink bombs, firecrackers and banana peels.'); this.g.audio.play('ui'); }
  startRaid(b, r) { if (!b) return; const g = this.g; this.raid = { base: b, rec: r, t: 0, wave: 0, hp: 100 }; g.ui.toast(`RAID! Animal Control is hitting ${b.name} for the ${r.item.name}. Defend it for 90 s!`, 6); g.audio.play('alert'); const at = [b.x, b.z]; for (let i = 0; i < 3 + (b.upgrades.defense ? -1 : 0); i++) g.npcs.spawnOfficer([at[0] + 10 + i * 2, terrainH(at[0] + 10, at[1] + 8), at[1] + 8], 'wrangler'); g.missions.event('raid', b); }
  updateRaid(dt) { const g = this.g, R = this.raid, b = R.base; R.t += dt; const near = g.npcs.ac.filter(o => o.alive && Math.hypot(o.pos[0] - b.x, o.pos[2] - b.z) < 12 && o.state !== 'knocked');
    if (near.length) { R.hp -= dt * near.length * 2.5 * (1 - (b.upgrades.defense || 0) * 0.3); if (b.upgrades.defense && g.skills.has('bb_traps') && Math.random() < dt * 0.25) { const o = near[Math.floor(Math.random() * near.length)]; o.knockDown(4); g.ui.toast('Banana peel trap!'); } }
    if (R.t > 25 && R.wave < 2 && Math.hypot(g.player.pos[0] - b.x, g.player.pos[2] - b.z) < 60) { R.wave++; R.t = 0; for (let i = 0; i < 2; i++) g.npcs.spawnOfficer([b.x - 12 - i * 2, terrainH(b.x - 12, b.z + 6), b.z + 6], this.captureLevel >= 4 ? 'containment' : 'wrangler'); }
    if (R.hp <= 0) { this.removeRansomItem(R.rec); R.rec.done = true; g.ui.toast(`Raid lost: Animal Control recovered the ${R.rec.item.name}.`, 5); g.audio.play('fail'); this.raid = null; return; }
    if (R.t > 90 || (R.wave >= 2 && !near.length && R.t > 20)) { g.ui.toast('Raid repelled! The hideout holds.', 4); g.audio.play('levelup'); g.player.addFlow(20, 'RAID REPELLED'); this.raid = null; g.missions.event('raid_won', b); } }
  goonsFound(b) { const g = this.g; if (b.none) return; const hot = b.stash.filter(it => it.ransom && !it.ransom.done); if (hot.length) { const it = hot[0]; this.removeRansomItem(it.ransom); it.ransom.done = true; g.ui.toast(`RetrievCo found the ${it.name} in ${b.name} and took it back.`, 5); g.audio.play('fail'); } }
  // ---------------------------------------------------------------- looks
  unlockedLook(k) { return !!this.lookUnlocks[k]; }
  lookReq(k) { return { shades: 'sell $2,000 to the animals', chain: 'collect 3 ransoms', vest: 'own 2 hideouts' }[k] || ''; }
  setLook(arg) { const [k, v] = arg.split(':'); const c = this.g.player.customize; if (k === 'fur') { c.fur = v; c.belly = { '#3d2b1f': '#ebdfc6', '#8a5a38': '#e2c39a', '#4a3324': '#8c6a4c', '#c89a48': '#ead6a6', '#8a8a92': '#d6d6da', '#1e1917': '#4a3c34', '#c8622a': '#f0d8b0', '#efe6dc': '#fff8f0', '#3a4a8a': '#9ab0e8', '#c8508a': '#f0a8d0' }[v] || '#e2c39a'; } else if (k === 'cloth') c.cloth = v; else if (k === 'outfit') c.outfit[v] = !c.outfit[v]; this.g.player.applyLook(); this.g.audio.play('ui'); }
  checkUnlocks() { const s = this.stats; if (s['sold to animals'] >= 20 || this.totalEarned > 2000) this.lookUnlocks.shades = true; if (s['ransoms collected'] >= 3) this.lookUnlocks.chain = true; if (this.bases.filter(b => b.owned).length >= 2) this.lookUnlocks.vest = true; }
  // ---------------------------------------------------------------- draw pickups + drops
  draw(R) { const g = this.g, W = g.W, pp = g.player.pos, t = g.time; const eye = g.cam.eye;
    for (const it of W.pickups) { if (it.taken) continue; const dx = it.x - eye[0], dz = it.z - eye[2]; if (dx * dx + dz * dz > 14400) continue; const m = W.meshes[it.aid]; if (!m) continue; const bob = it.kind === 'goldbanana' ? Math.sin(t * 3 + it.x) * 0.15 + 0.3 : 0; const M = M4.trs([it.x, it.y + bob, it.z], it.yaw + (it.kind === 'goldbanana' ? t * 2 : 0), it.scale); R.push(m, M, it.kind === 'goldbanana' ? [1, 1, 1, 1.5] : (g.skills.has('st_eye') && it.value >= 400 ? [1, 1, 1, 0.8] : null)); }
    for (const it of this.drops) { if (it.taken) continue; const m = W.meshes[it.aid]; if (!m) continue; R.push(m, M4.trs([it.x, it.y, it.z], it.yaw, it.scale)); }
    for (const d of this.activeDrops) { const y = terrainH(d.x, d.z); R.push(W.meshes.loot_crate, M4.trs([d.x, y, d.z], t, 1), [0.3, 1, 0.5, 1.5]); }
    const p = g.player; if (p.held && p.held.mesh) { const h = p.rig.jointPos('hand_r'); const h2 = p.rig.jointPos('hand_l'); const c = [(h[0] + h2[0]) / 2, (h[1] + h2[1]) / 2 + 0.15, (h[2] + h2[2]) / 2 + 0.1]; R.push(p.held.mesh, M4.trs(c, p.yaw, p.held.scale), p.held.tint); }
    if (p.aiming || (p.fireCd > 0)) { const h = p.rig.jointPos('hand_l'); const M = M4.trs(h, p.yaw, 1); const Rm = M4.rotXYZ(-1.3, 0, 0); M4.mul(M, Rm, M); R.push(W.meshes.slingshot, M); }
    // rope while swinging
    if (p.swing) { const a = p.swing.a; const hp = [p.pos[0], p.pos[1] + 1.4, p.pos[2]]; const d = V3.sub([a.x, a.y, a.z], hp); const L = V3.len(d); const n = 12; for (let i = 0; i < n; i++) { const q = [hp[0] + d[0] * i / n, hp[1] + d[1] * i / n, hp[2] + d[2] * i / n]; R.push(W.meshes.bollard, M4.trs(q, 0, [0.12, L / n / 0.9, 0.12]), [0.45, 0.35, 0.2, 0]); } }
    // base markers (claimable glow)
    for (const b of this.bases) if (!b.owned && Math.hypot(b.x - pp[0], b.z - pp[2]) < 80) R.push(W.meshes.goldbanana, M4.trs([b.x, b.y + 1.5 + Math.sin(t * 2) * 0.2, b.z], t, 2), [1, 1, 1, 1]);
  }
  // ---------------------------------------------------------------- save / load
  worldSig() { const W = this.g.W; return 'w' + W.world.places.length + '_' + W.statics.length + '_' + W.points.length; }
  save() { if (this.g.noSave) return; try { const p = this.g.player; const d = { v: 2, world: this.worldSig(), cash: this.cash, inv: this.inventory, ammo: this.ammo, stats: this.stats, totalEarned: this.totalEarned, reps: this.factions.map(f => f.rep), bases: this.bases.map(b => ({ id: b.id, owned: b.owned, upgrades: b.upgrades, stash: b.stash })),
        skills: [...this.g.skills.owned], points: this.g.skills.points, xp: this.g.skills.xp, level: this.g.skills.level, look: p.customize, lookV: 3, pos: this.g.interiors && this.g.interiors.inside ? (d => [d.x + Math.sin(d.yaw) * 1.2, d.y + 0.1, d.z + Math.cos(d.yaw) * 1.2])(this.g.interiors.cur.door) : p.pos, day: this.g.dayTime, missions: this.g.missions.saveState(), unlocks: this.lookUnlocks, taken: this.g.W.pickups.map((it, i) => it.taken && !it.knockedByProp ? i : -1).filter(i => i >= 0), wild: this.g.wild ? this.g.wild.saveState() : null, feat: this.g.features ? this.g.features.saveState() : null };
      localStorage.setItem('primate-suspect-save', JSON.stringify(d, (k, v) => k === 'item' && v && typeof v === 'object' && v.ransom ? undefined : v)); } catch (e) { if (this.g.errs) this.g.errs.set('save: ' + e.message, 1); } }          // (a ransom record points back at its item: leave that link out, load() restores it)
  load() { try { const s = localStorage.getItem('primate-suspect-save'); if (!s) return; const d = JSON.parse(s); const g = this.g, p = g.player; this.cash = d.cash; this.inventory = d.inv || []; this.ammo = d.ammo || this.ammo; Object.assign(this.stats, d.stats || {}); this.totalEarned = d.totalEarned || 0;
      (d.reps || []).forEach((r, i) => { if (this.factions[i]) this.factions[i].rep = r; }); for (const bs of d.bases || []) { const b = this.baseById(bs.id); if (b) { b.owned = bs.owned; b.upgrades = bs.upgrades || {}; b.stash = bs.stash || []; } }
      if (g.wild && d.wild) g.wild.loadState(d.wild); if (g.features && d.feat) g.features.loadState(d.feat);
      g.skills.owned = new Set(d.skills || []); g.skills.points = d.points ?? 1; g.skills.xp = d.xp || 0; g.skills.level = d.level || 1; if (d.look && d.lookV === 3) { p.customize = Object.assign({}, p.customize, d.look, { outfit: Object.assign({}, p.customize.outfit, d.look.outfit || {}) }); p.applyLook(); }
      // a save from another version of the city keeps your progress but not your position (the buildings moved)
      const sameWorld = d.v === 2 && d.world === this.worldSig();
      if (sameWorld && Array.isArray(d.pos) && d.pos.length === 3 && d.pos.every(Number.isFinite) && this.posIsFree(d.pos)) p.pos = [...d.pos];
      if (d.day != null && Number.isFinite(d.day)) g.dayTime = d.day; if (d.unlocks) this.lookUnlocks = d.unlocks;
      for (const it of this.inventory) if (it.ransom) { it.ransom.item = it; this.ransomRecords.push(it.ransom); } for (const b of this.bases) for (const it of b.stash) if (it.ransom) { it.ransom.item = it; this.ransomRecords.push(it.ransom); }
      if (!Number.isFinite(this.cash)) this.cash = 120;
      if (d.missions) { try { g.missions.loadState(d.missions); } catch (e) { console.warn('mission state skipped', e); } }
      if (sameWorld) for (const i of d.taken || []) if (g.W.pickups[i]) g.W.pickups[i].taken = true;
      g.ui.toast(sameWorld ? 'Welcome back, Pockets. Save loaded.' : 'Welcome back, Pockets. Port Mango has been rebuilt since your last visit: your progress is kept, you start at the park.', 5); } catch (e) { console.warn('load failed', e); } }
  // is this spot outside every solid box (a place you can stand)?
  posIsFree(pos) { const W = this.g.W; try { const cols = W.nearColliders(pos[0], pos[2], 2); for (const c of cols) { if (c.kind !== 'solid' || !c.active) continue; const [lx, lz] = c.toLocal(pos[0], pos[2]);
        if (Math.abs(lx) < c.hx - 0.05 && Math.abs(lz) < c.hz - 0.05 && pos[1] + 0.6 > c.bottom && pos[1] + 0.6 < c.top) return false; } } catch (e) { return false; } return pos[1] > terrainH(pos[0], pos[2]) - 1.5; }
  reset() { try { localStorage.removeItem('primate-suspect-save'); } catch (e) { } }
}

// ============================================================================ missions
class Missions {
  constructor(game) { this.g = game; this.active = null; this.list = this.define(); this.doneIds = new Set(); this.state = {}; }
  setActive(id) { const m = this.list.find(x => x.id === id); if (!m || m.done || !m.available(this.g) || m === this.active) return; this.active = m; m.step = 0; m.started = true; this.g.ui.toast('Mission: ' + m.title, 3); if (m.intro) this.g.ui.say(m.intro[0], m.intro[1], 5); }
  saveState() { return { done: [...this.doneIds], active: this.active ? this.active.id : null, step: this.active ? this.active.step : 0, s: this.state }; }
  loadState(d) { this.doneIds = new Set(d.done || []); for (const m of this.list) m.done = this.doneIds.has(m.id); this.state = d.s || {}; const a = this.list.find(m => m.id === d.active); if (a && !a.done) { this.active = a; a.step = d.step || 0; } else { this.active = null; const nx = this.list.find(m => !m.done && m.available(this.g)); if (nx) this.setActive(nx.id); } }
  complete(m) { const g = this.g; m.done = true; this.doneIds.add(m.id); g.systems.earn(m.reward, 'mission: ' + m.title); g.skills.addXp(200); g.ui.toast(`MISSION COMPLETE: ${m.title}`, 5); g.audio.play('levelup'); if (m.outro) g.ui.say(m.outro[0], m.outro[1], 5); this.active = null; g.systems.checkUnlocks();
    const nx = this.list.find(x => !x.done && x.available(g)); if (nx) setTimeout(() => { if (!this.active) this.setActive(nx.id); }, 6000); g.systems.save(); }
  event(kind, data) { const m = this.active; if (!m) return; const st = m.steps[m.step]; if (!st) return; if (st.on === kind && (!st.test || st.test(data, this.g))) this.advance(); }
  advance() { const m = this.active; m.step++; this.g.audio.play('coin'); if (m.step >= m.steps.length) this.complete(m); else { const st = m.steps[m.step]; if (st.say) this.g.ui.say(st.say[0], st.say[1], 5); this.g.ui.toast('Objective: ' + this.objTextFor(m), 4); } }
  update(dt) { const m = this.active; if (!m) return; const st = m.steps[m.step]; if (!st) return; const g = this.g, p = g.player;
    if (st.on === 'goto') { const d = Math.hypot(st.x - p.pos[0], st.z - p.pos[2]); if (d < (st.r || 6) && (st.y == null || Math.abs(p.pos[1] - st.y) < 4)) this.advance(); }
    if (st.on === 'survive') { st.t = (st.t || 0) + dt; if (st.t >= st.secs) this.advance(); }
    if (st.on === 'lose_ac' && g.systems.captureLevel === 0 && g.systems.heat <= 0) this.advance();
    if (st.on === 'capture_level' && g.systems.captureLevel >= st.n) this.advance();
    if (st.on === 'flow' && p.flow >= st.n) this.advance();
    if (st.on === 'height' && p.pos[1] >= st.y) this.advance();
    if (st.on === 'cash' && g.systems.cash >= st.n) this.advance();
    if (st.on === 'inventory' && g.systems.inventory.filter(it => !st.cat || it.cat === st.cat).length >= st.n) this.advance();
    if (st.on === 'hold' ) { const r = g.systems.ransomRecords.find(rr => !rr.done); if (r) { st.t = (st.t || 0) + dt; if (st.t >= st.secs) this.advance(); } }
    if (st.on === 'knock' && g.systems.stats['officers floored'] >= (this.state.knockBase || 0) + st.n) this.advance();
    if (st.on === 'bases' && g.systems.bases.filter(b => b.owned).length >= st.n) this.advance();
    if (st.on === 'golden' && g.systems.stats['golden bananas'] >= st.n) this.advance();
    m.marker = st.x != null ? [st.x, st.z] : (st.marker ? st.marker(g) : null); }
  objTextFor(m) { const st = m.steps[m.step]; return st ? st.text : ''; }
  get activeMission() { return this.active; }
  define() { const g = this.g; const base = (id) => g.systems.bases.find(b => b.id === id); const mk = (d) => { d.done = false; d.step = 0; d.available = d.available || (() => true); d.objText = () => this.objTextFor(d); return d; };
    return [
      mk({ id: 'm1', title: 'Pockets Full', desc: 'Learn the trade: lift a wallet, climb something tall, and get your hands on a hideout.', reward: 300, intro: ['Pockets', 'Rule one of Port Mango: everything that isn\'t nailed down is a tip.'],
        steps: [{ on: 'pickpocket', text: 'Sneak up behind a pedestrian on the sidewalk and press E to pickpocket them.' }, { on: 'height', y: 9, text: 'Climb something tall (run into a wall and hold forward, or climb the big tree in Banyan Park).', say: ['Pockets', 'Nice. Now let\'s see the city from where the pigeons see it.'] },
          { on: 'flow', n: 40, text: 'Build FLOW to 40: chain dashes (Q), wall-runs, swings (R) and slides (C) without stopping.', say: ['Pockets', 'Movement is money. Speed is style. Let\'s dance.'] }, { on: 'base', text: 'Claim the Banyan Treehouse on top of the big banyan in the park (climb the trunk or the rope ladder, then press E).', x: -20, z: 40 }],
        outro: ['Pockets', 'A treehouse. Humble. Mine. Now for the empire.'] }),
      mk({ id: 'm2', req: 'finish Pockets Full', title: 'Trash Panda Pact', desc: 'Bandit Dupree wants shiny tech. Steal two phones or laptops and bring them to the raccoons under the highway.', reward: 400, available: g => g.missions.doneIds.has('m1'), intro: ['Bandit Dupree', 'Monkey! Word is you\'ve got hands. I want phones. Shiny ones. Under the highway, by the drain.'],
        steps: [{ on: 'inventory', n: 2, cat: 'tech', text: 'Carry 2 tech items (pickpocket downtown, rob a shop, or raid a delivery truck at the Docks).' }, { on: 'sell', test: d => d.faction === 'raccoon', text: 'Sell them to Bandit Dupree by the storm drain under the highway (south edge of Banyan Park).', x: 46, z: 172 }],
        outro: ['Bandit Dupree', 'The Syndicate welcomes you. Don\'t touch my dumpster.'] }),
      mk({ id: 'm3', req: 'finish Trash Panda Pact', title: 'The Flamingo Handbag', desc: 'Steal something worth ransoming from Cul-de-Sac Estates, hide it, and make the owner pay.', reward: 600, available: g => g.missions.doneIds.has('m2'), intro: ['Lady Coo', 'The Flamingo Family keeps their handbags in the houses on the hill. Take one. Then make them beg. Coo.'],
        steps: [{ on: 'rob', test: d => d.type === 'house' || d.type === 'mansion', text: 'Burgle a house or mansion in Cul-de-Sac Estates (west). Hold E at the front door.', x: -330, z: -60 }, { on: 'stash', text: 'Get a ransomable item ($400+) and stash it in your treehouse so RetrievCo can\'t grab it off you.', x: -20, z: 40, y: 13.8 },
          { on: 'hold', secs: 60, text: 'Keep it hidden for 60 seconds. The offer grows while you wait (Tab → Ransom app). Watch the heat.' }, { on: 'ransom_paid', text: 'Accept the offer, take the item to the drop point and collect.', marker: g => { const d = g.systems.activeDrops[0]; return d ? [d.x, d.z] : [-20, 40]; } }],
        outro: ['Pockets', 'Kidnapping is wrong. Bag-napping is a business model.'] }),
      mk({ id: 'm4', req: 'finish Trash Panda Pact', title: 'Stray Union Dues', desc: 'Big Mutt and Duchess are hungry. Hit the beach stalls and the pizza place, then deliver dinner to the dog park.', reward: 450, available: g => g.missions.doneIds.has('m2'), intro: ['Big Mutt', 'Kid. The Union\'s got pups to feed. Food, soft stuff, anything that smells like a Tuesday.'],
        steps: [{ on: 'inventory', n: 3, cat: 'food', text: 'Carry 3 food items (raid the stalls in Banyan Park, the pier, or rob a food shop).', x: 30, z: 21 }, { on: 'sell', test: d => d.faction === 'dog' || d.faction === 'cat', text: 'Deliver to the Stray Union at the dog park in the Estates.', x: -250, z: 60 }],
        outro: ['Big Mutt', 'You\'re family now. Family gets bitten last.'] }),
      mk({ id: 'm5', req: 'finish The Flamingo Handbag', title: 'Hot Potato', desc: 'Crack a delivery truck at the Docks and keep the crate for 2 minutes while Animal Control and RetrievCo hunt it.', reward: 900, available: g => g.missions.doneIds.has('m3'), intro: ['Grandpa Gums', 'Boy. The Docks. A crate. Keep it two minutes without getting netted and the Swamp Lords will pay triple.'],
        steps: [{ on: 'rob', test: d => d.type === 'truck' || d.type === 'warehouse', text: 'Crack a delivery truck or warehouse at the Docks (south-east).', x: 180, z: 310 }, { on: 'survive', secs: 120, text: 'Survive 2 minutes without being captured. Move it between hideouts, climb, swing — stay unpredictable.' }, { on: 'sell', test: d => d.faction === 'gator', text: 'Sell your loot to Grandpa Gums at the swamp boardwalk (south-west).', x: -220, z: 440 }],
        outro: ['Grandpa Gums', 'Slow and steady, like a gator. Or fast and stupid, like you. Both work.'] }),
      mk({ id: 'm6', req: 'finish The Flamingo Handbag', title: 'Rooftop Real Estate', desc: 'Expand the empire: claim the water-tower nest in Midtown and the storm drain den.', reward: 700, available: g => g.missions.doneIds.has('m3'), intro: ['Pockets', 'One treehouse is a hobby. Three hideouts is an empire.'],
        steps: [{ on: 'bases', n: 2, text: 'Own 2 hideouts (the Storm Drain Den is at the park\'s south edge, the Water Tower Nest is on a Midtown roof at the marked ⌂).', x: 30, z: 178 }, { on: 'bases', n: 3, text: 'Own 3 hideouts. Upgrade Camouflage from the phone so raids are rarer.', x: -150, z: -70, y: 23 }],
        outro: ['Pockets', 'Treehouse, drain, water tower. Diversified.'] }),
      mk({ id: 'm7', req: 'finish Trash Panda Pact', title: 'Wrangler Wrangling', desc: 'Animal Control is getting cocky. Floor 6 wranglers in one chase, then lose them.', reward: 800, available: g => g.missions.doneIds.has('m2'), intro: ['Chief Dolores Fetch', 'This is Chief Fetch. You\'re on every van\'s dashboard, monkey. Enjoy it while it lasts.'],
        steps: [{ on: 'capture_level', n: 2, text: 'Get a capture level of 2 (rob a shop or two in the Neon Mile).', x: 0, z: -300 }, { on: 'knock', n: 6, text: 'Floor 6 wranglers (melee combos, dive kicks, thrown bins, slingshot marbles).' }, { on: 'lose_ac', text: 'Lose Animal Control completely: hide in a hideout, blend in with F, or out-climb them.' }],
        outro: ['Chief Dolores Fetch', 'Unbelievable. UNBELIEVABLE. Get me the Containment Unit.'] }),
      mk({ id: 'm8', req: 'Rooftop Real Estate + Wrangler Wrangling', title: 'Raid Night', desc: 'Hold a hot ransom item in a hideout at capture level 3 and repel the Animal Control raid.', reward: 1200, available: g => g.missions.doneIds.has('m6') && g.missions.doneIds.has('m7'), intro: ['Pockets', 'They want to come to MY house? Let them try the stairs.'],
        steps: [{ on: 'raid', text: 'Stash a ransomable item in a hideout, get capture level 3+, and wait for the raid (upgrade Defenses first).', marker: g => { const b = g.systems.bases.find(b => b.owned); return b ? [b.x, b.z] : null; } }, { on: 'raid_won', text: 'Repel the raid: keep wranglers away from the stash for 90 seconds.' }],
        outro: ['Pockets', 'Home is where the banana peel traps are.'] }),
      mk({ id: 'm9', req: 'finish The Flamingo Handbag', title: 'The Pigeon Post', desc: 'Lady Coo wants jewelry from the mansions on the hill, delivered to the pier.', reward: 1000, available: g => g.missions.doneIds.has('m3'), intro: ['Lady Coo', 'The villas on the hill drip with gold. My birds want it. Bring it to the pier, and coo-ordinate with no one.'],
        steps: [{ on: 'inventory', n: 2, cat: 'jewelry', text: 'Carry 2 jewelry items (mansions on the Estates hill, rich pedestrians, the JEWELS shops).', x: -447, z: -60 }, { on: 'sell', test: d => d.faction === 'pigeon' || d.faction === 'seagull', text: 'Sell to Lady Coo at the end of the pier (or Captain Squawk at the docks).', x: 470, z: -92 }],
        outro: ['Lady Coo', 'Glorious. The Post will remember you. Coo.'] }),
      mk({ id: 'm10', req: 'finish Hot Potato', title: 'Grand Theft Golf Cart', desc: 'Grandpa Gums wants a vehicle. Steal a golf cart or any car and drive it into the Mangroves.', reward: 900, available: g => g.missions.doneIds.has('m5'), intro: ['Grandpa Gums', 'Bring me something with wheels, boy. I\'ll eat it. Don\'t ask.'],
        steps: [{ on: 'vehicle', text: 'Steal a vehicle (hold E on a parked car to hotwire it, or jump into traffic).' }, { on: 'goto', x: -300, z: 262, r: 14, text: 'Drive it to the swamp road at the Mangroves boardwalk (south-west).' }],
        outro: ['Grandpa Gums', 'Crunchy. The Swamp Lords are in your debt.'] }),
      mk({ id: 'm11', req: 'Wrangler Wrangling + Raid Night', title: 'Containment', desc: 'Push Animal Control to capture level 4, survive the Containment Unit for 90 seconds, then vanish.', reward: 1500, available: g => g.missions.doneIds.has('m7') && g.missions.doneIds.has('m8'), intro: ['Chief Dolores Fetch', 'Containment Unit is live. Nets, darts, drones. Say goodbye to the trees, primate.'],
        steps: [{ on: 'capture_level', n: 4, text: 'Reach capture level 4 (rob the mansions, steal a van, go loud in the Neon Mile).' }, { on: 'survive', secs: 90, text: 'Survive 90 seconds against the Containment Unit.' }, { on: 'lose_ac', text: 'Lose them completely.' }],
        outro: ['Chief Dolores Fetch', '...I quit. No. I don\'t. I will NEVER quit.'] }),
      mk({ id: 'm12', req: 'finish Pockets Full', title: 'The Big Banana', desc: 'Find all 10 golden bananas hidden on the city\'s highest, strangest spots.', reward: 5000, available: g => g.missions.doneIds.has('m1'), intro: ['Pockets', 'Legend says ten golden bananas are hidden where only a monkey would look. Legend is correct.'],
        steps: [{ on: 'golden', n: 3, text: 'Collect 3 golden bananas (crane tops, billboard, pier end, mansion roof, containers, highway…).' }, { on: 'golden', n: 6, text: 'Collect 6 golden bananas.' }, { on: 'golden', n: 10, text: 'Collect all 10 golden bananas.' }],
        outro: ['Pockets', 'Ten golden bananas. I am the richest primate in Port Mango. Possibly the only one.'] }),
    ]; }
}
