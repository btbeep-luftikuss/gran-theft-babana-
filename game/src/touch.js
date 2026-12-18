// ============================================================================ touch.js - playing on a phone or tablet
// Switches itself on for touch screens (or with the 👆 button). Left thumb: a joystick that appears where you touch it
// (push to the rim to gallop / floor it). Right thumb: drag anywhere empty to look around. Buttons on the right change
// with what you're doing: on foot (jump, hit, dash, swing, slide, use, aim, throw, car), driving or flying (brake/up,
// down, boost, horn, exit), in photo mode (snap). The top row has pause, phone, map, online, chat, emotes and photo.
// Everything is fed into the game's normal Input as if it were keys and mouse, so nothing else needs to know.
'use strict';
const TOUCH_BTNS = [
  // id, label, small text, key / mouse, position from the bottom-right corner [x, y], radius, contexts, hold
  ['jump', '⤒', 'JUMP', 'Space', [-86, -96], 46, 'foot'], ['hit', '✊', 'HIT', 'mouse:l', [-188, -62], 38, 'foot'], ['dash', '»', 'DASH', 'KeyQ', [-196, -164], 32, 'foot'],
  ['swing', '⤴', 'SWING', 'KeyR', [-92, -206], 32, 'foot'], ['slide', '⤓', 'SLIDE', 'KeyC', [-284, -96], 30, 'foot'], ['use', 'E', 'USE', 'KeyE', [-290, -190], 30, 'foot', 1],
  ['aim', '◎', 'AIM', 'mouse:r', [-388, -64], 30, 'foot', 'toggle'], ['throw', '🍌', 'THROW', 'KeyG', [-384, -160], 26, 'foot'], ['car', '🚗', 'CAR', 'KeyV', [-40, -300], 28, 'foot'],
  ['brake', '⏸', 'BRAKE / UP', 'Space', [-86, -96], 46, 'veh', 1], ['down', '⤓', 'DOWN', 'KeyC', [-196, -60], 34, 'veh', 1], ['boost', '🔥', 'BOOST', 'ShiftLeft', [-196, -168], 34, 'veh', 1],
  ['horn', '📯', 'HORN', 'KeyH', [-300, -90], 28, 'veh', 1], ['exit', '🚪', 'EXIT', 'KeyV', [-92, -214], 30, 'veh'], ['snap', '📸', 'SNAP', 'Enter', [-86, -96], 46, 'photo']];
const TOUCH_TOP = [['pause', '☰', 'Escape'], ['phone', '📱', 'Tab'], ['map', '🗺', 'KeyM'], ['online', '🌐', 'KeyO'], ['chat', '💬', 'KeyT'], ['emote', '😀', 'KeyX'], ['photo', '📷', 'KeyP'], ['unstuck', '⟲', 'KeyU']];

class TouchPad {
  constructor() { this.on = false; this.ids = new Map(); this.stick = null; this.look = [0, 0]; this.aimOn = false;
    this.auto = (matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window || navigator.maxTouchPoints > 1;
    let pref = null; try { pref = localStorage.getItem('ps-touch'); } catch (e) { }
    this.build(); this.set(pref ? pref === '1' : this.auto); }
  build() { const st = document.createElement('style'); st.textContent = `
#touchui { position: fixed; inset: 0; z-index: 40; pointer-events: none; display: none; touch-action: none; user-select: none; -webkit-user-select: none; font: 700 12px system-ui, sans-serif; color: #fff; }
body.touch #touchui { display: block; } body.touch canvas { touch-action: none; }
#touchui .tb { position: absolute; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffffff40, #00000055); border: 2px solid #ffffff70; display: grid; place-items: center; pointer-events: auto; box-shadow: 0 2px 8px #0006; text-shadow: 0 1px 2px #000; }
#touchui .tb b { font-size: 22px; line-height: 1; } #touchui .tb i { position: absolute; bottom: -15px; font-style: normal; font-size: 9px; opacity: .85; letter-spacing: .5px; white-space: nowrap; }
#touchui .tb.down { background: radial-gradient(circle at 35% 30%, #ffd84a90, #b8860b90); border-color: #ffe27a; transform: scale(0.94); } #touchui .tb.lit { border-color: #ffd447; box-shadow: 0 0 12px #ffd447; }
#touchui .top { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); display: flex; gap: 6px; pointer-events: auto; }
#touchui .top span { width: 38px; height: 38px; border-radius: 12px; background: #000a; border: 1px solid #ffffff40; display: grid; place-items: center; font-size: 18px; }
#touchui .stick { position: absolute; width: 130px; height: 130px; margin: -65px 0 0 -65px; border-radius: 50%; border: 2px solid #ffffff60; background: #00000030; display: none; }
#touchui .knob { position: absolute; left: 50%; top: 50%; width: 56px; height: 56px; margin: -28px 0 0 -28px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #fff, #bbb); opacity: .85; }
#touchui .hint { position: absolute; left: 18%; bottom: 22%; transform: translateX(-50%); opacity: .5; font-size: 11px; text-align: center; }
#touchtoggle { position: fixed; right: 6px; bottom: 6px; z-index: 41; width: 26px; height: 26px; border-radius: 9px; background: #0008; color: #fff; display: grid; place-items: center; font-size: 15px; cursor: pointer; border: 1px solid #fff4; }
#rotatehint { position: fixed; inset: 0; z-index: 90; background: #000d; color: #fff; display: none; place-items: center; text-align: center; font: 700 18px system-ui; padding: 30px; }
@media (orientation: portrait) { body.touch.playing #rotatehint.show { display: grid; } }
body:not(.playing) #touchui .top, body:not(.playing) #touchui .tb, body:not(.playing) #touchui .hint { display: none; }
body.touch #mmwrap { left: 12px; bottom: 12px; width: 200px; opacity: .9; } body.touch #hint, body.touch #keyhint { display: none !important; }`;
    document.head.appendChild(st);
    const ui = this.ui = document.createElement('div'); ui.id = 'touchui'; document.body.appendChild(ui);
    this.stickEl = document.createElement('div'); this.stickEl.className = 'stick'; this.knob = document.createElement('div'); this.knob.className = 'knob'; this.stickEl.appendChild(this.knob); ui.appendChild(this.stickEl);
    const hint = document.createElement('div'); hint.className = 'hint'; hint.textContent = 'move here · look by dragging on the right'; ui.appendChild(hint); this.hint = hint;
    this.btns = TOUCH_BTNS.map(([id, label, sub, key, pos, r, ctx, hold]) => { const e = document.createElement('div'); e.className = 'tb'; e.style.width = e.style.height = r * 2 + 'px'; e.style.right = (-pos[0] - r) + 'px'; e.style.bottom = (-pos[1] - r) + 'px';
      const bl = document.createElement('b'); bl.textContent = label; const sm = document.createElement('i'); sm.textContent = sub; e.appendChild(bl); e.appendChild(sm); ui.appendChild(e); const B = { id, key, ctx, hold, el: e }; e.dataset.tb = id; return B; });
    const top = document.createElement('div'); top.className = 'top'; for (const [id, label, key] of TOUCH_TOP) { const e = document.createElement('span'); e.textContent = label; e.dataset.top = key; e.title = id; top.appendChild(e); } ui.appendChild(top);
    top.addEventListener('pointerdown', e => { const k = e.target.closest('[data-top]'); if (!k) return; e.preventDefault(); e.stopPropagation(); this.tap(k.dataset.top); });
    const tg = document.createElement('div'); tg.id = 'touchtoggle'; tg.textContent = '👆'; tg.title = 'Touch controls on/off'; tg.addEventListener('click', () => this.set(!this.on, true)); document.body.appendChild(tg);
    const rh = document.createElement('div'); rh.id = 'rotatehint'; rh.className = 'show'; rh.textContent = '🔄 Turn your phone sideways to play'; rh.addEventListener('click', () => rh.classList.remove('show')); document.body.appendChild(rh);
    // all pointers: buttons, the stick (left 45% of the screen) and look (the rest)
    addEventListener('pointerdown', e => this.down(e), { passive: false }); addEventListener('pointermove', e => this.move(e), { passive: false });
    addEventListener('pointerup', e => this.up(e)); addEventListener('pointercancel', e => this.up(e));
    addEventListener('touchmove', e => { if (this.on && this.game && this.game.mode !== 'title' && !e.target.closest('.ui, .scroll, #phonehs, input, textarea')) e.preventDefault(); }, { passive: false }); }
  get game() { return window.game; }
  set(on, saved) { this.on = on; document.body.classList.toggle('touch', on); if (saved) try { localStorage.setItem('ps-touch', on ? '1' : '0'); } catch (e) { } if (!on) this.releaseAll(); }
  inp() { return this.game && this.game.input; }
  key(code, down) { const I = this.inp(); if (!I) return; if (code.startsWith('mouse:')) { const b = code.slice(6); if (b === 'l') { if (down) { I.mouse.l = true; I.mouse.lp = true; } else { I.mouse.l = false; I.mouse.lr = true; } } else { if (down) { I.mouse.r = true; I.mouse.rp = true; } else I.mouse.r = false; } return; }
    if (down) { I.keys[code] = true; I.pressed[code] = true; } else { I.keys[code] = false; I.released[code] = true; } }
  tap(code) { this.key(code, true); setTimeout(() => this.key(code, false), 60); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { } }
  ctx() { const g = this.game; if (!g || !g.started) return 'none'; if (g.mode === 'photo') return 'photo'; if (g.mode !== 'play') return 'menu'; return g.player.vehicle ? 'veh' : 'foot'; }
  down(e) { if (!this.on || e.pointerType === 'mouse') return; const g = this.game; if (!g) return; const tb = e.target.closest && e.target.closest('[data-tb]');
    if (tb) { const B = this.btns.find(b => b.id === tb.dataset.tb); if (!B) return; e.preventDefault(); if (B.hold === 'toggle') { this.aimOn = !this.aimOn; this.key(B.key, this.aimOn); B.el.classList.toggle('lit', this.aimOn); return; }
      this.ids.set(e.pointerId, { kind: 'btn', B }); B.el.classList.add('down'); this.key(B.key, true); if (navigator.vibrate) try { navigator.vibrate(6); } catch (er) { } return; }
    const c = this.ctx(); if (c !== 'foot' && c !== 'veh' && c !== 'photo') return; if (e.target.closest && e.target.closest('.ui, #phonehs, #touchtoggle, button, input, a')) return;
    if (e.target !== g.canvas && e.target !== this.ui && e.target.id !== 'touchui') { /* HUD bits with pointer-events: let it through to the game */ }
    e.preventDefault(); if (e.clientX < innerWidth * 0.45 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; this.ids.set(e.pointerId, { kind: 'stick' }); this.stickEl.style.display = 'block'; this.stickEl.style.left = e.clientX + 'px'; this.stickEl.style.top = e.clientY + 'px'; this.knob.style.transform = ''; this.hint.style.display = 'none'; }
    else this.ids.set(e.pointerId, { kind: 'look', x: e.clientX, y: e.clientY }); }
  move(e) { const t = this.ids.get(e.pointerId); if (!t) return; e.preventDefault();
    if (t.kind === 'stick') { const S = this.stick, R = 60; let dx = e.clientX - S.x, dy = e.clientY - S.y; const L = Math.hypot(dx, dy); if (L > R) { dx *= R / L; dy *= R / L; } S.dx = dx / R; S.dy = dy / R; this.knob.style.transform = `translate(${dx}px, ${dy}px)`; }
    else if (t.kind === 'look') { const k = 2.2; this.look[0] += (e.clientX - t.x) * k; this.look[1] += (e.clientY - t.y) * k; t.x = e.clientX; t.y = e.clientY; } }
  up(e) { const t = this.ids.get(e.pointerId); if (!t) return; this.ids.delete(e.pointerId);
    if (t.kind === 'btn') { t.B.el.classList.remove('down'); this.key(t.B.key, false); } else if (t.kind === 'stick') { this.stick = null; this.stickEl.style.display = 'none'; } }
  releaseAll() { for (const [, t] of this.ids) if (t.kind === 'btn') { t.B.el.classList.remove('down'); this.key(t.B.key, false); } this.ids.clear(); this.stick = null; if (this.stickEl) this.stickEl.style.display = 'none'; if (this.aimOn) { this.aimOn = false; this.key('mouse:r', false); } }
  // merged into the frame's input: analog stick, look deltas, sprint at the rim; buttons shown for the context
  apply(s) { if (!this.on) return; const c = this.ctx(); if (c !== this.lastCtx) { this.lastCtx = c; for (const B of this.btns) B.el.style.display = B.ctx === c ? '' : 'none'; if (c !== 'foot' && this.aimOn) { this.aimOn = false; this.key('mouse:r', false); this.btns.forEach(B => B.el.classList.remove('lit')); } }
    const g = this.game; document.body.classList.toggle('playing', !!(g && g.started));
    if (this.stick) { const S = this.stick, m = Math.hypot(S.dx, S.dy); if (m > 0.12) { const k = Math.min(1, (m - 0.12) / 0.8) / m; s.x = S.dx * k; s.z = -S.dy * k; if (m > 0.93) s.sprint = true; } }
    s.mdx += this.look[0]; s.mdy += this.look[1]; this.look[0] = this.look[1] = 0; }
}
// install: wrap the game's input once it exists
(() => { let pad = null; const hook = () => { if (typeof Input === 'undefined') return setTimeout(hook, 200); if (Input.prototype._touch) return; Input.prototype._touch = true; const fr = Input.prototype.frame;
    Input.prototype.frame = function () { const s = fr.call(this); if (pad) try { pad.apply(s); } catch (e) { } return s; }; };
  const start = () => { pad = window.touchPad = new TouchPad(); hook(); };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start(); })();
