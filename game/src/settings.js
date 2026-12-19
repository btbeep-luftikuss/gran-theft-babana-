// ============================================================================ settings.js
// Graphics and performance settings: presets (Low, Medium, High, Ultra) plus every option on its own, kept in
// localStorage. The first time the game runs it looks at the computer (its graphics chip, memory, cores, screen) and picks
// a preset, so a weak laptop starts on Low instead of struggling. Applied live: resolution, dynamic resolution with a
// target frame rate, a frame cap, the FPS counter, anti-aliasing, shadows (on/near/full and map size), ambient occlusion,
// sun rays, bloom, draw distance, foliage density, grass distance, traffic, pedestrians and fur detail.
'use strict';
const SET_PRESETS = {
  low: { scale: 0.62, dyn: true, target: 30, cap: 0, msaa: 0, shadows: 1, shadowRes: 1024, ao: false, shafts: false, bloom: false, view: 0.6, foliage: 0.4, grass: 0.5, traffic: 0.6, peds: 0.55, fur: 0.45 },
  medium: { scale: 0.82, dyn: true, target: 45, cap: 0, msaa: 2, shadows: 1, shadowRes: 2048, ao: false, shafts: true, bloom: true, view: 0.8, foliage: 0.7, grass: 0.75, traffic: 0.85, peds: 0.8, fur: 0.7 },
  high: { scale: 1, dyn: true, target: 55, cap: 0, msaa: 4, shadows: 2, shadowRes: 2048, ao: true, shafts: true, bloom: true, view: 1, foliage: 1, grass: 1, traffic: 1, peds: 1, fur: 1 },
  ultra: { scale: 1.2, dyn: false, target: 60, cap: 0, msaa: 4, shadows: 2, shadowRes: 4096, ao: true, shafts: true, bloom: true, view: 1.35, foliage: 1, grass: 1.5, traffic: 1.25, peds: 1.25, fur: 1 },
};
const SET_ROWS = [
  ['Display'],
  ['scale', 'Resolution', 'range', 0.5, 1.25, 0.05, v => Math.round(v * 100) + '%', 'How many pixels the game draws. The biggest speed-up on a slow computer.'],
  ['dyn', 'Dynamic resolution', 'bool', null, null, null, null, 'Lowers the resolution by itself when the frame rate drops, and raises it again when there is room.'],
  ['target', 'Target frame rate', 'choice', [30, 45, 55, 60], null, null, v => v + ' fps', 'What dynamic resolution aims for.'],
  ['cap', 'Frame rate cap', 'choice', [0, 30, 60], null, null, v => v ? v + ' fps' : 'Off', 'Stops drawing faster than this: cooler, quieter, longer battery.'],
  ['fpsShow', 'Show FPS', 'bool', null, null, null, null, 'A frame-rate counter in the corner.'],
  ['Lighting and effects'],
  ['msaa', 'Anti-aliasing', 'choice', [0, 2, 4], null, null, v => v ? v + 'x' : 'Off', 'Smooths jagged edges. Costs a lot on weak graphics chips.'],
  ['shadows', 'Shadows', 'choice', [0, 1, 2], null, null, v => ['Off', 'Near only', 'Full'][v], 'Near only skips the distant shadow cascade.'],
  ['shadowRes', 'Shadow detail', 'choice', [1024, 2048, 4096], null, null, v => ({ 1024: 'Low', 2048: 'Medium', 4096: 'High' })[v], 'Sharper shadows use more memory.'],
  ['ao', 'Ambient occlusion', 'bool', null, null, null, null, 'Soft contact shadows in corners and under things.'],
  ['shafts', 'Sun rays', 'bool', null, null, null, null, 'Light shafts when looking towards the sun.'],
  ['bloom', 'Bloom', 'bool', null, null, null, null, 'The glow round neon, lamps and the sun.'],
  ['speedfx', 'Speed blur', 'bool', null, null, null, null, 'The edges of the screen blur when you go fast.'],
  ['adapt', 'Eye adaptation', 'bool', null, null, null, null, 'The picture adjusts to bright and dark places, like your eyes do.'],
  ['World'],
  ['view', 'Draw distance', 'range', 0.4, 1.5, 0.05, v => Math.round(v * 100) + '%', 'How far away buildings, trees and props are still drawn.'],
  ['foliage', 'Foliage density', 'range', 0.25, 1, 0.05, v => Math.round(v * 100) + '%', 'How many bushes, flowers, ferns, reeds and rocks are drawn.'],
  ['grass', 'Grass distance', 'range', 0.3, 1.6, 0.05, v => Math.round(v * 100) + '%', 'How far out the grass clumps go, and how far and thick the grass around you grows.'],
  ['traffic', 'Traffic', 'range', 0, 1.5, 0.05, v => Math.round(v * 100) + '%', 'How many cars drive round the city.'],
  ['peds', 'Pedestrians', 'range', 0, 1.5, 0.05, v => Math.round(v * 100) + '%', 'How many people walk the streets.'],
  ['fur', 'Fur detail', 'range', 0.3, 1, 0.05, v => Math.round(v * 100) + '%', "Layers in the monkey's fur up close."],
  ['Sound'],
  ['vol', 'Volume', 'range', 0, 1, 0.05, v => Math.round(v * 100) + '%', 'Everything together.'],
  ['music', 'Music', 'range', 0, 1.5, 0.05, v => Math.round(v * 100) + '%', 'The score: calm while you explore, faster when Animal Control is after you. The car radio has its own stations.'],
  ['amb', 'Ambience', 'range', 0, 1.5, 0.05, v => Math.round(v * 100) + '%', 'The world around you: traffic, birds, crickets, surf, wind and rain.'],
];
class Settings {
  constructor(g) {
    this.g = g; let saved = null; try { saved = JSON.parse(localStorage.getItem('ps-settings') || 'null'); } catch (e) { }
    if (saved && saved.v) { this.preset = saved.preset || 'custom'; this.v = Object.assign({}, SET_PRESETS.high, { fpsShow: false }, saved.v); this.detected = saved.detected; }
    else { const d = this.detect(); this.detected = d; this.preset = d.preset; this.v = Object.assign({ fpsShow: false }, SET_PRESETS[d.preset]); this.firstRun = true; }
    if (this.v.speedfx == null) this.v.speedfx = true; if (this.v.adapt == null) this.v.adapt = true; if (this.v.vol == null) this.v.vol = 0.7; if (this.v.music == null) this.v.music = 1; if (this.v.amb == null) this.v.amb = 1;
    this.fpsEl = null; this.lastDraw = 0; this.dynScale = 1; this.dynAcc = 0; this.dynN = 0; this.dynT = 0;
  }
  // how strong is this computer? the graphics chip's name, memory, cores and screen size decide the starting preset
  detect() {
    const out = { gpu: '', preset: 'high', why: [] };
    try { const gl = this.g.R.gl, ext = gl.getExtension('WEBGL_debug_renderer_info'); out.gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ''); } catch (e) { }
    const gpu = out.gpu.toLowerCase(), mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8, px = screen.width * screen.height * Math.min(2, devicePixelRatio || 1);
    let score = 3;
    if (/swiftshader|llvmpipe|software|basic render|microsoft basic/.test(gpu)) { score = 0; out.why.push('software graphics'); }
    else if (/mali|adreno|powervr|videocore|intel\(r\) hd|hd graphics [0-9]{3}\b|gma|celeron|pentium/.test(gpu)) { score = Math.min(score, 1); out.why.push('a basic graphics chip'); }
    else if (/intel|uhd|iris|apple m1|radeon\(tm\) graphics|vega [0-9] /.test(gpu)) { score = Math.min(score, 2); out.why.push('built-in graphics'); }
    if (mem <= 4) { score = Math.min(score, 1); out.why.push(mem + ' GB of memory'); } if (cores <= 2) { score = Math.min(score, 1); out.why.push(cores + ' cores'); }
    if (/android|iphone|ipad|cros/i.test(navigator.userAgent)) { score = Math.min(score, 1); out.why.push('a phone, tablet or Chromebook'); }
    if (px > 5e6 && score >= 2) { score = Math.min(score, 2); out.why.push('a very large screen'); }
    out.preset = ['low', 'low', 'medium', 'high'][score]; return out;
  }
  save() { try { localStorage.setItem('ps-settings', JSON.stringify({ preset: this.preset, v: this.v, detected: this.detected })); } catch (e) { } }
  setPreset(p) { if (p === 'auto') { this.detected = this.detect(); p = this.detected.preset; } this.preset = p; Object.assign(this.v, SET_PRESETS[p]); this.apply(true); this.save(); }
  set(key, val) { this.v[key] = val; this.preset = 'custom'; this.apply(key === 'scale' || key === 'msaa' || key === 'shadowRes'); this.save(); }
  // push everything into the renderer, the world and the crowds
  apply(heavy) {
    const g = this.g, R = g.R, v = this.v;
    g.quality = v.scale; if (heavy) { g.autoLevel = 0; this.dynScale = 1; g.resize(); }
    const A = g.audio; if (A) { A.setVolume(v.vol ?? 0.7); A.musicVol = v.music ?? 1; A.ambVol = v.amb ?? 1; if (A.scape) A.scape.outBus.gain.value = 1.6 * A.ambVol; }
    R.adaptOn = v.adapt !== false;
    R.msaaUser = v.msaa; R.setMSAA(v.msaa); R.aoOn = v.ao; R.shaftsOn = v.shafts; R.bloomOn = v.bloom; R.shadowsOn = v.shadows > 0; R.shadowFar = v.shadows > 1;
    if (R.setShadowRes && heavy) R.setShadowRes(v.shadowRes);
    g.userAO = v.ao; g.userShafts = v.shafts;
    if (g.W) { g.W.viewMul = v.view * v.view; g.W.foliage = v.foliage; g.W.grassMul = v.grass * v.grass; }
    R.furBase = v.fur;
    if (!this.fpsEl) { this.fpsEl = document.createElement('div'); this.fpsEl.id = 'fpsc'; document.body.appendChild(this.fpsEl); }
    this.fpsEl.style.display = v.fpsShow ? '' : 'none';
  }
  // called every frame by the game loop: the crowd sizes (other systems reset them), the frame cap, dynamic resolution, the counter
  frame(now, real) {
    const g = this.g, v = this.v;
    if (g.vehicles) g.vehicles.maxTraffic = Math.round(34 * v.traffic);          /* twice the traffic of old */
    if (g.npcs) g.npcs.densityMul = v.peds;
    if (v.fpsShow && this.fpsEl && (this.fpsT = (this.fpsT || 0) + real) > 0.25) { this.fpsT = 0; this.fpsEl.textContent = Math.round(g.fps) + ' FPS · ' + Math.round(this.renderPct()) + '% res'; }
    if (v.dyn && !document.hidden && real < 0.5) { this.dynAcc += real; this.dynN++;
      if (this.dynAcc > 1.5) { const fps = this.dynN / this.dynAcc; this.dynAcc = 0; this.dynN = 0;
        if (fps < v.target * 0.92) this.dynScale = Math.max(0.5, this.dynScale - (fps < v.target * 0.7 ? 0.1 : 0.05));
        else if (fps > v.target * 1.12 && this.dynScale < 1) this.dynScale = Math.min(1, this.dynScale + 0.04); } }
    else if (!v.dyn) this.dynScale = 1;
  }
  renderPct() { const g = this.g; return (g.resScale || 1) * g.quality * 100; }
  // true if this frame should be skipped to keep under the frame-rate cap
  skip(now) { const cap = this.v.cap; if (!cap) { this.lastDraw = now; return false; } if (now - this.lastDraw < 1000 / cap - 2) return true; this.lastDraw = now; return false; }
  // ---- the panel (inside the pause menu)
  render(el) {
    const v = this.v, esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const pre = ['low', 'medium', 'high', 'ultra'].map(p => `<span class="btn setpre ${this.preset === p ? 'on' : ''}" data-act="set_preset" data-arg="${p}">${p.toUpperCase()}</span>`).join('') + `<span class="btn setpre" data-act="set_preset" data-arg="auto" title="Pick for this computer">AUTO</span>`;
    let rows = '';
    for (const r of SET_ROWS) { if (r.length === 1) { rows += `<div class="sethead">${r[0]}</div>`; continue; }
      const [key, label, type, a, b, step, fmt, tip] = r, val = v[key]; let ctl = '';
      if (type === 'range') ctl = `<input type="range" min="${a}" max="${b}" step="${step}" value="${val}" data-set="${key}"><span class="setval" id="sv_${key}">${fmt(val)}</span>`;
      else if (type === 'bool') ctl = `<span class="btn setbtn ${val ? 'on' : ''}" data-act="set_toggle" data-arg="${key}">${val ? 'ON' : 'OFF'}</span>`;
      else ctl = a.map(o => `<span class="btn setbtn ${val === o ? 'on' : ''}" data-act="set_choice" data-arg="${key}:${o}">${fmt(o)}</span>`).join('');
      rows += `<div class="setrow" title="${esc(tip)}"><span class="setlab">${label}</span><span class="setctl">${ctl}</span></div>`; }
    const det = this.detected ? `Recommended for this computer: <b>${this.detected.preset.toUpperCase()}</b>${this.detected.why.length ? ' (' + esc(this.detected.why.join(', ')) + ')' : ''}` : '';
    el.innerHTML = `<div class="panel setpanel"><h1 style="font-size:24px">SETTINGS</h1><div class="dim small">${det}</div><div class="setpres">${pre}</div><div class="setscroll">${rows}</div>
      <div class="dim small">Now: ${Math.round(this.g.fps)} FPS at ${Math.round(this.renderPct())}% resolution · preset ${this.preset.toUpperCase()}</div><div class="btn big" data-act="set_back">BACK</div></div>`;
    el.querySelectorAll('input[data-set]').forEach(inp => { inp.addEventListener('input', () => { const k = inp.dataset.set, val = +inp.value, row = SET_ROWS.find(q => q[0] === k); this.v[k] = val; const sv = document.getElementById('sv_' + k); if (sv) sv.textContent = row[6](val); });
      inp.addEventListener('change', () => { this.set(inp.dataset.set, +inp.value); }); });
  }
  action(act, arg) {
    if (act === 'set_preset') this.setPreset(arg);
    else if (act === 'set_toggle') this.set(arg, !this.v[arg]);
    else if (act === 'set_choice') { const [k, val] = arg.split(':'); this.set(k, +val); }
    else if (act === 'set_back') { this.g.ui.settingsOpen = false; this.g.ui.renderPause(); return; }
    this.render(this.g.ui.el.pause);
  }
}
