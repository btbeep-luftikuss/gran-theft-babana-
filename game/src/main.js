// ============================================================================ main.js - bootstrap, input, camera, loop
'use strict';

class Input {
  constructor(canvas) {
    this.keys = {}; this.pressed = {}; this.released = {}; this.mouse = { dx: 0, dy: 0, wheel: 0, l: false, r: false, lp: false, rp: false, lr: false }; this.locked = false; this.canvas = canvas; this.enabled = true;
    addEventListener('keydown', e => { if (e.repeat || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return; this.keys[e.code] = true; this.pressed[e.code] = true; if (['Space', 'Tab', 'KeyF', 'KeyQ', 'KeyE', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace'].includes(e.code)) e.preventDefault(); });
    addEventListener('keyup', e => { this.keys[e.code] = false; this.released[e.code] = true; });
    addEventListener('mousemove', e => { if (this.locked || (this.wantLock && this.enabled && (e.target === canvas || !e.target.closest || !e.target.closest('.ui')))) { this.mouse.dx += e.movementX || 0; this.mouse.dy += e.movementY || 0; } });
    addEventListener('mousedown', e => { if (e.target.closest && e.target.closest('.ui')) return; if (e.button === 0) { this.mouse.l = true; this.mouse.lp = true; } if (e.button === 2) { this.mouse.r = true; this.mouse.rp = true; } });
    addEventListener('mouseup', e => { if (e.button === 0) { this.mouse.l = false; this.mouse.lr = true; } if (e.button === 2) this.mouse.r = false; });
    addEventListener('wheel', e => { this.mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
    addEventListener('contextmenu', e => e.preventDefault());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    canvas.addEventListener('click', () => { if (!this.locked && this.wantLock) { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { this.noLock = true; }); } catch (e) { this.noLock = true; } } });
    document.addEventListener('pointerlockerror', () => { this.noLock = true; });
    this.wantLock = true; this.touch = null;
  }
  frame() { // -> snapshot for this frame
    const k = this.keys, p = this.pressed, r = this.released;
    const ar = !this.arrowsBusy, s = { x: (k.KeyD || ar && k.ArrowRight ? 1 : 0) - (k.KeyA || ar && k.ArrowLeft ? 1 : 0), z: (k.KeyW || ar && k.ArrowUp ? 1 : 0) - (k.KeyS || ar && k.ArrowDown ? 1 : 0), sprint: !!k.ShiftLeft || !!k.ShiftRight, jump: !!k.Space, jumpPressed: !!p.Space, jumpReleased: !!r.Space,
      crouch: !!k.ControlLeft || !!k.KeyC, crouchPressed: !!p.ControlLeft || !!p.KeyC, dashPressed: !!p.KeyQ, swingPressed: !!p.KeyR, interact: !!p.KeyE, interactHeld: !!k.KeyE, throwPressed: !!p.KeyG, blendPressed: !!p.KeyF,
      meleePressed: this.mouse.lp, aim: this.mouse.r, aimPressed: this.mouse.rp, fire: this.mouse.lp, phone: !!(p.Tab || p.Backquote || p.KeyN),          /* Tab can be taken by the browser or the page around the game: N and ` open it too */ map: !!p.KeyM, online: !!p.KeyO, chat: !!p.KeyT, wave: !!p.KeyY, photo: !!p.KeyP, vehicle: !!p.KeyV, esc: !!p.Escape, mdx: this.mouse.dx, mdy: this.mouse.dy, wheel: this.mouse.wheel,
      num: [1, 2, 3, 4, 5].find(n => p['Digit' + n]) || 0, pressed: p, keys: k, enter: !!p.Enter, horn: !!k.KeyH, brake: !!k.Space, hud: !!p.KeyH };
    if (this.gamepad) this.applyGamepad(s);
    this.mouse.dx = this.mouse.dy = 0; this.mouse.wheel = 0; this.mouse.lp = this.mouse.rp = this.mouse.lr = false; this.pressed = {}; this.released = {};
    if (!this.enabled) { s.x = s.z = 0; s.jumpPressed = s.dashPressed = s.meleePressed = s.fire = false; s.sprint = false; s.aim = false; }
    return s;
  }
  applyGamepad(s) { const gp = navigator.getGamepads && navigator.getGamepads()[0]; if (!gp) return; const dz = v => Math.abs(v) < 0.15 ? 0 : v;
    s.x = s.x || dz(gp.axes[0]); s.z = s.z || -dz(gp.axes[1]); s.mdx += dz(gp.axes[2]) * 12; s.mdy += dz(gp.axes[3]) * 12; const b = i => gp.buttons[i] && gp.buttons[i].pressed; const was = this.gpPrev || {}; const now = {};
    for (let i = 0; i < 16; i++) now[i] = b(i); const pr = i => now[i] && !was[i]; this.gpPrev = now;
    s.jump = s.jump || now[0]; s.jumpPressed = s.jumpPressed || pr(0); s.dashPressed = s.dashPressed || pr(1); s.interact = s.interact || pr(2); s.swingPressed = s.swingPressed || pr(3); s.sprint = s.sprint || now[10]; s.crouch = s.crouch || now[11]; s.crouchPressed = s.crouchPressed || pr(11);
    s.meleePressed = s.meleePressed || pr(5); s.fire = s.fire || pr(7); s.aim = s.aim || now[6]; s.throwPressed = s.throwPressed || pr(4); s.phone = s.phone || pr(9); s.map = s.map || pr(8); }
}

class Camera {
  constructor() { this.yaw = 0; this.pitch = 0.28; this.dist = 4.6; this.eye = [0, 2, 5]; this.target = [0, 1, 0]; this.fov = 1.05; this.shake = 0; this.aimZoom = 0; this.free = false; this.freePos = null; this.ortho = false; this.smoothEye = null; }
  update(dt, player, input, W, mode) {
    if (mode === 'photo') { this.updateFree(dt, input, player); return; }
    if (mode === 'vehicle') { const v = player.vehicle, sp = Math.abs(v.speed);
      if (Math.abs(input.mdx) + Math.abs(input.mdy) > 0.5) this.lookT = 1.4; else this.lookT = Math.max(0, (this.lookT || 0) - dt);
      // swing in behind the car (faster at speed, and toward where it's actually going in a slide); the mouse overrides for a moment
      const vh = sp > 4 ? Math.atan2(v.vel[0], v.vel[1]) : v.yaw, head = angleLerp(v.yaw, v.speed < -2 ? v.yaw : vh, 0.35);
      const fl = v.spec.fly, path = fl ? Math.atan2(v.vy || 0, Math.max(5, sp)) : 0;          // aircraft: sit behind the flight path, below it in a climb, above it in a dive
      if (this.lookT <= 0) { this.yaw = angleLerp(this.yaw, head + Math.PI, 1 - Math.exp(-(1.6 + sp * 0.12) * dt)); this.pitch = smooth(this.pitch, clamp((fl ? 0.17 : v.spec.boat ? 0.24 : 0.2 + (v.air ? 0.08 : 0)) - path * 0.85, -0.55, 0.95), dt, fl ? 2.6 : 1.5); }
      this.yaw += -input.mdx * 0.0025; this.pitch = clamp(this.pitch - input.mdy * 0.002, -0.2, 1.0); }
    else { this.yaw -= input.mdx * 0.0025; this.pitch = clamp(this.pitch + input.mdy * 0.0022, -0.5, 1.2);
      // leave the mouse alone while running and the camera eases round behind you
      this.idleLook = Math.abs(input.mdx) + Math.abs(input.mdy) > 0.5 ? 0 : (this.idleLook || 0) + dt; const hs = Math.hypot(player.vel[0], player.vel[2]);
      if (this.idleLook > 1.6 && hs > 4 && !player.aiming && player.state !== 'climb' && player.state !== 'swing' && mode !== 'photo') this.yaw = angleLerp(this.yaw, Math.atan2(player.vel[0], player.vel[2]) + Math.PI, 1 - Math.exp(-Math.min(1, (this.idleLook - 1.6) * 0.8) * 1.1 * dt)); }
    { let r = Math.min(dt, 0.1); while (r > 0) { const h = Math.min(r, 1 / 120); this.dipV = (this.dipV || 0) + (-(this.dip || 0) * 110 - (this.dipV || 0) * 13) * h; this.dip = clamp((this.dip || 0) + this.dipV * h, -0.45, 0.25); r -= h; } }   // landing dip spring
    const aiming = player.aiming; this.aimZoom = smooth(this.aimZoom, aiming ? 1 : 0, dt, 12);
    const veh = mode === 'vehicle' ? player.vehicle : null, vk = veh ? clamp(Math.abs(veh.speed) / veh.spec.maxS, 0, 1) : 0;
    const VS = veh ? this.vehSize(veh, W) : null, dist = lerp(veh ? VS.d * (1 + vk * (veh.spec.fly ? 0.12 : 0.2)) : this.dist * (W.game && W.game.interiors && W.game.interiors.inside ? 0.72 : 1), 2.0, this.aimZoom) * (player.quad ? 1.1 : 1) * (mode === 'vehicle' ? 1 : 1 - 0.34 * (player.posture || 0));   // closer when it's down on all fours
    const tgt = [player.pos[0], player.pos[1] + (veh ? VS.h + (veh.spec.camY || 0) * 0.5 : 1.05 - 0.32 * (player.posture || 0)), player.pos[2]];
    if (veh) { const vs = Math.abs(veh.speed), la = Math.min(0.1, dist * 0.35 / Math.max(1, vs)); tgt[0] += veh.vel[0] * la; tgt[2] += veh.vel[1] * la; if (veh.spec.fly) tgt[1] += (veh.vy || 0) * la; }          // look a little ahead (not so far ahead that a fast jet leaves the picture)
    else tgt[1] += this.dip || 0;
    if (aiming) { const rx = Math.cos(this.yaw), rz = -Math.sin(this.yaw); tgt[0] += rx * 0.55; tgt[2] += rz * 0.55; tgt[1] += 0.2; }
    const kv = veh ? 10 + Math.min(22, Math.abs(veh.speed) * 0.3) : 18; this.target = this.target && !this.snap ? [smooth(this.target[0], tgt[0], dt, kv), smooth(this.target[1], tgt[1], dt, veh ? (veh.spec.fly ? kv : 6) : 12), smooth(this.target[2], tgt[2], dt, kv)] : tgt; this.snap = false;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const dir = [Math.sin(this.yaw) * cp, sp, Math.cos(this.yaw) * cp];     // from target toward the camera
    // collision: pull in if a wall is in the way (and tilt up when cornered)
    let d = dist; const t = W.raycast(this.target, dir, dist + 0.3, player.tmp, true); if (t < dist + 0.3) d = Math.max(1.1, t - 0.3);
    const indoors = W.game && W.game.interiors && W.game.interiors.inside;
    if (t < 1.8 && this.pitch < 0.55 && mode !== 'vehicle' && !indoors) this.pitch = smooth(this.pitch, 0.65, dt, 2.5);
    if (indoors && mode !== 'photo') this.pitch = clamp(this.pitch, -0.3, 0.42);          // rooms are small: stay low behind the shoulder
    this.eye = [this.target[0] + dir[0] * d, this.target[1] + dir[1] * d, this.target[2] + dir[2] * d];
    const th = terrainH(this.eye[0], this.eye[2]) + 0.4; if (this.eye[1] < th) this.eye[1] = th;
    if (this.shake > 0) { this.shake -= dt; this.eye[0] += (Math.random() - 0.5) * this.shake * 0.4; this.eye[1] += (Math.random() - 0.5) * this.shake * 0.4; }
    this.fov = lerp(1.05, 0.7, this.aimZoom) + (veh ? vk * (veh.spec.fly ? 0.12 : 0.16) : Math.min(0.17, player.speed * 0.0085)) + (this.fovBoost || 0);
  }
  // how far back and how high to sit for a vehicle: from the size of its model (a jet ski is not a blimp)
  vehSize(v, W) { if (v._cam && v._cam.aid === v.aid) return v._cam; const m = (W.meshes && W.meshes[v.aid]) || (W.assets && W.assets[v.aid]), bb = m && m.bb, s = v.spec;
    let hx = s.wid || 1, hz = s.len || 2, hy = (s.seatY || 1) * 1.6; if (bb && bb[0] && bb[1]) { hx = Math.max(Math.abs(bb[0][0]), Math.abs(bb[1][0])); hz = Math.max(Math.abs(bb[0][2]), Math.abs(bb[1][2])); hy = Math.max(0.6, bb[1][1]); }
    const r = Math.max(hz, hx * 1.15, hy * 0.85); return v._cam = { aid: v.aid, d: 3.0 + r * 2.15 + (s.camD || 0) * 0.3, h: Math.min(hy * 0.75 + 0.55, 1.1 + hy * 0.45) }; }
  updateFree(dt, input, player) { if (!this.freePos) this.freePos = [...this.eye]; this.yaw -= input.mdx * 0.0025; this.pitch = clamp(this.pitch + input.mdy * 0.0022, -1.4, 1.4);
    const cp = Math.cos(this.pitch); const f = [-Math.sin(this.yaw) * cp, -Math.sin(this.pitch), -Math.cos(this.yaw) * cp], r = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)]; const sp = (input.sprint ? 18 : 6) * dt;
    this.freePos[0] += (f[0] * input.z + r[0] * input.x) * sp; this.freePos[1] += (f[1] * input.z + (input.jump ? 1 : 0) * sp * 0.6 - (input.crouch ? 1 : 0) * sp * 0.6) * (input.z ? sp : 1) + f[1] * input.z * 0; this.freePos[2] += (f[2] * input.z + r[2] * input.x) * sp;
    this.eye = [...this.freePos]; this.target = [this.eye[0] + f[0], this.eye[1] + f[1], this.eye[2] + f[2]]; }
  // title screen: a slow dolly down Ocean Drive at golden hour, the hotels' neon to the left
  cinematic(t) { const u = (t * 0.035) % 1, z = -330 + u * 260; this.eye = [322, 3.4 + Math.sin(t * 0.21) * 0.4, z]; this.target = [270, 11, z - 46]; this.fov = 0.95; }
  view() { return M4.lookAt(this.eye, this.target, [0, 1, 0]); }
  forward() { return V3.norm(V3.sub(this.target, this.eye)); }
}

class Game {
  constructor(canvas, data) {
    this.canvas = canvas; this.data = data; this.R = new Renderer(canvas); this.input = new Input(canvas); this.cam = new Camera(); this.audio = new Audio();
    this.time = 0; this.dayTime = 0.665; this.timeScale = 1 / 1440;    // a day lasts 24 minutes; we start in the golden afternoon
    this.W = new World(this.R, data); this.W.game = this; this.skills = new Skills(this); this.ui = new UI(this);
    this.player = new Player(this, this.W, this.W.rigTypes.pockets);
    const sp = this.W.points.find(p => p.type === 'spawn'); this.player.pos = [sp.x, terrainH(sp.x, sp.z) + 0.1, sp.z]; this.cam.yaw = Math.PI;
    this.npcs = new NPCs(this); this.vehicles = new Vehicles(this); this.combat = new Combat(this); this.systems = new Systems(this); this.missions = new Missions(this); this.heists = new Heists(this); this.interiors = new Interiors(this); this.wild = new Wild(this); this.props = new Props(this); this.features = new Features(this); this.online = new Online(this);
    this.destruct = new Destruction(this);          // breakable buildings (destruct.js)
    this.grass = new GrassField(this); this.unstuck = new Unstuck(this);          // thick grass that bends (grassfield.js), the get-unstuck safety net (unstuck.js)
    this.mode = 'play'; this.paused = false; this.frames = 0; this.fps = 60; this.quality = 1; this.resScale = 1; this.dynAnchors = [];
    this.autoLevel = 0; this.perfAcc = 0; this.perfFrames = 0; this.lastLevelChange = 0; this.errs = new Map(); this.lastGood = null; this.ctxLost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.onContextLost(); });
    canvas.addEventListener('webglcontextrestored', () => { try { location.reload(); } catch (e) { } });
    this.R.loadTextures(data.tex, data.roles || data.tex.map(() => 'srgb'), () => { this.texturesReady = true; });
    if (data.terrain) this.R.loadTerrain(data.terrain.layers, data.terrain.normals, data.terrain.size);
    this.settings = new Settings(this); this.settings.apply(true);          // graphics settings: saved, or picked for this computer (settings.js)
    this.systems.load(); this.resize(); addEventListener('resize', () => this.resize());
    this.last = performance.now(); this.loop = this.loop.bind(this); requestAnimationFrame(this.loop);
    this.started = false; this.input.wantLock = false; const title = document.getElementById('title'); title.style.display = '';
    const start = () => { if (this.started) return; this.started = true; title.style.display = 'none'; document.body.classList.remove('title'); document.body.classList.add('playing'); this.missions.setActive('m1'); this.input.wantLock = true; try { const r = this.canvas.requestPointerLock && this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { this.input.noLock = true; }); } catch (e) { this.input.noLock = true; }
      setTimeout(() => { if (!this.input.locked) this.ui.toast('Mouse look works without pointer lock here: keep the cursor over the game.', 5); }, 1500); this.audio.init(); this.audio.resume(); this.audio.setMusic(0, true); this.ui.toast('Welcome to Port Mango. Try not to get caught.', 5); if (this.settings && this.settings.firstRun) setTimeout(() => this.ui.toast('Graphics set to ' + this.settings.preset.toUpperCase() + ' for this computer. Change it in Esc → Settings.', 6), 2500); this.cam.snap = true; };
    document.getElementById('start').addEventListener('click', start); title.addEventListener('click', e => { if (e.target.id === 'start') return; }); addEventListener('keydown', e => { if (!this.started && (e.code === 'Enter' || e.code === 'Space')) start(); });
  }
  resize() { const d = Math.min(window.devicePixelRatio || 1, 1.25) * this.quality; this.canvas.width = Math.floor(innerWidth * d); this.canvas.height = Math.floor(innerHeight * d); this.canvas.style.width = innerWidth + 'px'; this.canvas.style.height = innerHeight + 'px'; }
  // one misbehaving system must never stop the frame (an exception here used to freeze the picture)
  safe(label, f) { try { f(); } catch (e) { const k = label + ': ' + (e && e.message); const n = (this.errs.get(k) || 0) + 1; this.errs.set(k, n); if (n === 1) console.error('[recovered] ' + k, e); } }
  loop(now) {
    requestAnimationFrame(this.loop);
    if (this.ctxLost) return;
    if (this.settings && this.settings.skip(now)) return;          // the frame-rate cap
    const real = (now - this.last) / 1000; if (this.settings) this.settings.frame(now, real); let dt = Math.min(window.__slow ? 0.25 : 0.05, Math.max(0, real)); this.last = now; this.frames++; this.fps = lerp(this.fps, 1 / Math.max(real, 1e-3), 0.05);
    let input; try { input = this.input.frame(); } catch (e) { return; } window.__frames = this.frames; this.lastInput = input;
    if (this.frames > 2 && !this.audio.ctx && (input.jumpPressed || input.meleePressed || input.interact || this.input.locked)) this.safe('audio', () => this.audio.init());
    this.safe('ui.input', () => this.ui.handleInput(input));
    if (!this.started) { this.titleT = (this.titleT || 0) + dt; this.time += dt; this.cam.cinematic(this.titleT); this.safe('anim', () => this.player.animate(dt, input)); this.safeRender(0); return; }
    if (this.paused || this.mode === 'phone' || this.mode === 'map' || this.mode === 'justice') { this.safeRender(0); return; }
    if (this.mode === 'photo') { this.safe('cam', () => this.cam.update(dt, this.player, input, this.W, 'photo')); this.safeRender(0); return; }
    this.watchPerf(real);
    if (this.player.tranq > 0) dt *= 0.8;
    if (this.hitStop > 0) { this.hitStop -= real; dt *= 0.06; }                       // hit-stop: a few frames of freeze on a solid hit
    else if (this.slowMo > 0) { this.slowMo -= real; dt *= 0.35; }                // perfect dodge: slow motion
    this.time += dt; this.dayTime = (this.dayTime + dt * this.timeScale) % 1;
    this.W.time = this.time;
    this.safe('vehicles', () => this.vehicles.update(dt, input));          // cars first, so a driver sits where the car is this frame
    this.safe('player', () => this.player.update(dt, input, this.cam));
    this.safe('npcs', () => this.npcs.update(dt));
    this.safe('combat', () => this.combat.update(dt, input));
    this.safe('systems', () => this.systems.update(dt, input));
    this.safe('missions', () => this.missions.update(dt));
    this.safe('heists', () => this.heists.update(dt, input));
    this.safe('interiors', () => this.interiors.update(dt, input));
    this.safe('wild', () => this.wild.update(dt, input));
    this.safe('props', () => this.props.update(dt));
    this.safe('features', () => { this.features.update(dt, input); this.features.postPlayer(dt); });
    this.safe('online', () => { this.online.update(dt); this.online.postPlayer(dt); });
    this.safe('phone', () => { if (typeof Phone !== 'undefined') (this.phone || (this.phone = new Phone(this))).update(dt, input); });
    this.safe('destruct', () => { if (this.destruct) this.destruct.update(dt); });
    this.safe('grass', () => { if (this.grass) this.grass.update(dt); }); this.safe('unstuck', () => { if (this.unstuck) this.unstuck.update(dt, input); });
    this.guardPlayer();
    this.safe('cam', () => this.cam.update(dt, this.player, input, this.W, this.player.vehicle ? 'vehicle' : 'play'));
    if (window.__camOv) { const o = window.__camOv(this); if (o) { this.cam.eye = o.eye; this.cam.target = o.target; } }          /* test harness: a fixed camera for close-ups */
    this.safe('ui', () => this.ui.update(dt, input));
    this.safeRender(dt);
  }
  safeRender(dt) { if (window.__noRender) return;          /* test harness: logic only */ this.frameDt = dt; try { this.render(dt); } catch (e) { const k = 'render: ' + (e && e.message); const n = (this.errs.get(k) || 0) + 1; this.errs.set(k, n); if (n === 1) console.error('[recovered] ' + k, e); } }
  // keep the player (and the camera) out of NaN land and out of the void
  guardPlayer() { const p = this.player, ok = v => v.every(Number.isFinite);
    if (!ok(p.pos) || !ok(p.vel) || p.pos[1] < -60) {
      const g = this.lastGood || this.spawnPos(); if (p.vehicle) this.safe('exit', () => this.vehicles.exit());
      p.pos = [...g]; p.vel = [0, 0, 0]; p.state = 'air'; p.swing = null; p.mantle = null; p.onGround = false; this.cam.snap = true; return; }
    if (p.onGround && !p.vehicle && (this.frames & 15) === 0) this.lastGood = [...p.pos];
    if (!ok(this.cam.eye) || !Number.isFinite(this.cam.yaw) || !Number.isFinite(this.cam.pitch)) { this.cam.yaw = p.yaw + Math.PI; this.cam.pitch = 0.28; this.cam.snap = true; this.cam.smoothEye = null; this.cam.eye = [p.pos[0], p.pos[1] + 2, p.pos[2] + 4]; }
  }
  spawnPos() { const sp = this.W.points.find(p => p.type === 'spawn'); return [sp.x, terrainH(sp.x, sp.z) + 0.1, sp.z]; }
  // resolution: never reallocates every frame. If the game stays slow it steps the 3D resolution down (twice at most).
  watchPerf(real) {
    if (this.settings) return;          // settings.js runs dynamic resolution now
    if (real > 0.5 || document.hidden) { this.perfAcc = 0; this.perfFrames = 0; return; }
    this.perfAcc += real; this.perfFrames++;
    if (this.perfAcc < 4) return;
    const avg = this.perfFrames / this.perfAcc; this.perfAcc = 0; this.perfFrames = 0;
    const now = performance.now();
    if (this.time > 6 && avg < 40 && this.autoLevel < 3 && now - this.lastLevelChange > 6000) { this.autoLevel++; this.lastLevelChange = now; this.applyAutoLevel(); console.info('lowering quality to keep the frame rate up, fps', avg.toFixed(1)); }
    else if (avg > 57 && this.autoLevel > 0 && now - this.lastLevelChange > 20000) { this.autoLevel--; this.lastLevelChange = now; this.applyAutoLevel(); }   // headroom again: step back up
  }
  // automatic quality steps: 0 full, 1 lighter fur, 2 lower resolution + 2x MSAA, 3 lower again without SSAO / sun shafts
  applyAutoLevel() { const R = this.R, l = this.autoLevel, q = this.quality >= 1;
    R.setMSAA(R.msaaUser != null ? Math.min(R.msaaUser, l >= 2 ? 2 : 4) : l >= 2 ? 2 : q ? 4 : 2); R.aoOn = this.userAO !== false && l < 3; R.shaftsOn = this.userShafts !== false && l < 3; }
  renderScale() { const W = this.canvas.width, H = this.canvas.height; const cap = Math.min(1, Math.sqrt(2.1e6 / Math.max(1, W * H))); return cap * (this.mode === 'photo' ? 1 : [1, 0.92, 0.8, 0.68][this.autoLevel] * (this.settings ? this.settings.dynScale : 1)); }
  onContextLost() { this.ctxLost = true; try { this.systems.save(); } catch (e) { }
    let o = document.getElementById('ctxlost'); if (!o) { o = document.createElement('div'); o.id = 'ctxlost'; document.body.appendChild(o); }
    o.innerHTML = '<div><b>The graphics driver reset.</b><br>Your progress was saved.<br><span class="btn big" id="ctxreload">RELOAD</span></div>';
    const b = document.getElementById('ctxreload'); if (b) b.onclick = () => { try { location.reload(); } catch (e) { } }; }
  // New Game: wipe the save and start over (reload; if the page can't reload itself, reset in place)
  newGame() {
    this.systems.reset(); this.noSave = true;
    try { sessionStorage.setItem('ps-newgame', '1'); } catch (e) { }
    try { location.reload(); } catch (e) { }
    setTimeout(() => this.softReset(), 1200);
  }
  softReset() {
    const W = this.W;
    this.safe('reset', () => { if (this.player.vehicle) this.vehicles.exit(); });
    for (const v of this.vehicles.list) { if (v.col) { v.col.active = false; W.hashRemove(v.col); const i = W.colliders.indexOf(v.col); if (i >= 0) W.colliders.splice(i, 1); } try { this.audio.siren(v, false); } catch (e) { } }
    for (const it of W.pickups) it.taken = false;
    this.skills = new Skills(this);
    this.player = new Player(this, W, W.rigTypes.pockets); this.player.pos = this.spawnPos(); this.lastGood = null;
    if (this.destruct) for (const e of this.destruct.list) if (e.state !== 'ok') this.destruct.rebuild(e);
    this.npcs = new NPCs(this); this.vehicles = new Vehicles(this); this.combat = new Combat(this); this.systems = new Systems(this); this.missions = new Missions(this); this.heists = new Heists(this); this.interiors = new Interiors(this); this.wild = new Wild(this); this.props = new Props(this); this.features = new Features(this);
    this.destruct = new Destruction(this);
    this.dayTime = 0.665; this.time = 0; this.cam.yaw = Math.PI; this.cam.snap = true; this.noSave = false;
    this.ui.closeAll(); this.missions.setActive('m1'); this.ui.toast('New game. Welcome to Port Mango.', 4);
  }
  render(dt) {
    const R = this.R, W = this.W, cam = this.cam, outW = this.canvas.width, outH = this.canvas.height;
    const rs = this.resScale = this.renderScale(); R.furQuality = [1, 0.7, 0.6, 0.45][this.autoLevel || 0] * (R.furBase ?? 1);
    R.ensureTargets(Math.max(320, Math.round(outW * rs)), Math.max(180, Math.round(outH * rs)));
    skyRig(this.dayTime, R.light); if (this.features) this.features.applyWeather(R.light); if (typeof underwaterLight === 'function') underwaterLight(this, R.light); R.time = this.time; R.rain = 0;          /* features.drawRain sets it again when it rains outdoors */
    R.pointLights = this.collectLights();
    const near = 0.25, far = 2500;
    const V = cam.view(), P = M4.persp(cam.fov, outW / outH, near, far), VP = M4.mul(P, V);
    const planes = frustumPlanes(VP);
    const fwd = cam.forward(); const fx = fwd[0], fz = fwd[2], fl = Math.hypot(fx, fz) || 1;
    const pc = this.mode === 'photo' ? cam.eye : this.player.pos;
    const c0 = [pc[0] + fx / fl * 14, pc[1], pc[2] + fz / fl * 14], c1 = [pc[0] + fx / fl * 100, pc[1], pc[2] + fz / fl * 100];
    R.cascade(0, c0, 30); R.cascade(1, c1, 165);
    R.begin();
    this.planes = planes; this.shadowNear = c0;
    const inside = this.interiors && this.interiors.inside;          // indoors: the street isn't drawn at all
    if (!inside) { if (R.shadowsOn === false) W.drawStatics(R, cam.eye, planes, null, 0, null, 0); else if (R.shadowFar === false) W.drawStatics(R, cam.eye, planes, c0, 30, null, 0); else W.drawStatics(R, cam.eye, planes, c1, 165, c0, 30); this.wild.draw(R); if (this.grass) this.grass.draw(R, cam.eye, planes); this.props.draw(R); this.features.draw(R); } else this.interiors.draw(R);
    this.player.rig.draw(R); if (this.online) this.online.draw(R);
    this.npcs.draw(R); if (!inside) { this.vehicles.draw(R); if (this.destruct) this.destruct.draw(R); } this.combat.draw(R); this.systems.draw(R);
    R.upload();
    // the sun's position on screen (for god rays)
    const L = R.light.L; const sp = [cam.eye[0] + L[0] * 1000, cam.eye[1] + L[1] * 1000, cam.eye[2] + L[2] * 1000];
    const cx = VP[0] * sp[0] + VP[4] * sp[1] + VP[8] * sp[2] + VP[12], cy = VP[1] * sp[0] + VP[5] * sp[1] + VP[9] * sp[2] + VP[13], cw = VP[3] * sp[0] + VP[7] * sp[1] + VP[11] * sp[2] + VP[15];
    const sunUV = cw > 0 ? [cx / cw * 0.5 + 0.5, cy / cw * 0.5 + 0.5] : null;
    R.renderFrame({ VP, V, P, invVP: M4.invert(VP), invP: M4.invert(P), eye: cam.eye, near, far }, outW, outH, sunUV && sunUV[0] > -0.3 && sunUV[0] < 1.3 && sunUV[1] > -0.3 && sunUV[1] < 1.3 ? sunUV : null);
    this.VP = VP;
    if (this.ui.snapPending) { this.ui.snapPending = false; this.safe('snapshot', () => this.ui.snapshot(true)); }
    this.safe('ui.draw', () => this.ui.draw(dt));
  }
  // the 10 nearest street lamps / neon signs / sirens become point lights at night
  collectLights() { const L = this.R.light; const pp = this.player.pos; if (this.interiors && this.interiors.inside) return this.interiors.cur.lights.slice().sort((a, b) => Math.hypot(a.x - pp[0], a.z - pp[2]) - Math.hypot(b.x - pp[0], b.z - pp[2])).slice(0, 10);
    const night = L.nightMix; if (night < 0.05) return []; const out = [];
    const cand = this.W.nearAnchors(pp[0], pp[2], 70);
    for (const a of cand) { if (a.owner.asset === 'street_lamp' && !a.owner.knocked) out.push({ x: a.x, y: a.y, z: a.z, r: 16, c: [1.0, 0.75, 0.4].map(v => v * 0.9 * night), d: Math.hypot(a.x - pp[0], a.z - pp[2]) }); }
    for (const cell of this.W.cells.values()) { if (Math.abs(cell.x - pp[0]) > 120 || Math.abs(cell.z - pp[2]) > 120) continue; for (const s of cell.items) if (s.asset === 'neonbanana') { const d = Math.hypot(s.x - pp[0], s.z - pp[2]); if (d < 70) out.push({ x: s.x, y: s.y + 3, z: s.z, r: 22, c: [1.0, 0.6, 0.9].map(v => v * 1.2 * night), d }); } }
    for (const v of this.vehicles.list) if (v.ac && v.siren && v.alive) { const d = Math.hypot(v.pos[0] - pp[0], v.pos[2] - pp[2]); if (d < 80) out.push({ x: v.pos[0], y: v.pos[1] + 2.5, z: v.pos[2], r: 18, c: (Math.sin(this.time * 12) > 0 ? [1.0, 0.45, 0.1] : [0.2, 0.7, 1.0]).map(v => v * 1.5), d }); }
    if (this.wild) this.wild.lights(pp, night, out); if (this.features) this.features.lights(pp, night, out);
    out.sort((a, b) => a.d - b.d); return out.slice(0, 10); }
  // world -> screen
  project(p) { const v = this.VP; const x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13], w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
    if (w <= 0.01) return null; return [(x / w * 0.5 + 0.5) * innerWidth, (0.5 - y / w * 0.5) * innerHeight, w]; }
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('c');
  try { window.game = new Game(canvas, window.PS_ASSETS); window.__frames = 0; }
  catch (e) { const gl2 = (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (q) { return false; } })();
    document.getElementById('loader').innerHTML = '<div class="err">Could not start: ' + String(e.message || e).replace(/[<>&]/g, '') + '<br><small>' + (gl2 ? 'This computer has WebGL2 but ran out of graphics memory or hit a driver problem. Close other tabs and reload; the game will start on Low settings.' : 'Gran Theft Banana needs WebGL2. Try the latest Chrome, Edge or Firefox, and make sure hardware acceleration is on (Chrome: Settings → System → Use graphics acceleration when available). On school computers WebGL can be turned off by the administrator.') + '</small></div>';
    try { if (gl2) localStorage.setItem('ps-settings', JSON.stringify({ preset: 'low', v: SET_PRESETS.low })); } catch (q) { } console.error(e); }
});
