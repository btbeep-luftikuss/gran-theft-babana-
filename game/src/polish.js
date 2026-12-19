// ============================================================================ polish.js - feel and readability
//  · speed: the edges of the screen stream past when you go fast (driving, falling, gliding, flying, dashing); off in
//    Settings → Speed blur
//  · dust: hard landings kick up dust, and so does galloping or sliding across sand and dirt
//  · night: a soft light rides with the monkey after dark, so its fur doesn't turn into a black blob under a dark sky
//  · a "what's new" card the first time an updated game opens
'use strict';
const POLISH_NEWS = { v: 7, title: 'What\'s new in Port Mango', items: [
  ['🔊', 'A whole new soundscape: traffic and crowds, birds by day, crickets at night, surf, wind and rain, footsteps that match the ground, new music that follows the action. Settings has Volume, Music and Ambience.'],
  ['👁️', 'Your eyes adjust to the light now, so bright streets and dark alleys both read well. Streets on the hills no longer vanish under grass.'],
  ['🚨', 'Animal Control hunt you GTA-style: vision cones on the minimap, a search area when you break line of sight, nets on rooftops.'],
  ['🌍', 'Bananagram World: everyone\'s posts in one feed. New missions in the Journal: Off the Grid, Island Hopper, Influencer Monkey and Rooftop Runner.'] ] };
class Polish {
  constructor(g) { this.g = g; this.blur = 0; this.wasGround = true; this.peak = null; this.dustT = 0; this.shown = false; }
  update(dt) { const g = this.g, p = g.player, R = g.R, S = g.settings;
    // speed blur
    let sp = 0; const v = p.vehicle; if (v) { sp = Math.abs(v.speed || 0); if (v.spec && v.spec.fly) sp *= 0.55; } else { const fall = -Math.min(0, p.vel[1]); sp = Math.max(Math.hypot(p.vel[0], p.vel[2]) * 1.15, fall * 1.5); if (p.dashT > 0) sp = Math.max(sp, 34); }
    const want = S && S.v && S.v.speedfx === false ? 0 : clamp((sp - 24) / 40, 0, 0.9); this.blur += (want - this.blur) * (1 - Math.exp(-dt * (want > this.blur ? 6 : 3))); R.speedBlur = g.mode === 'photo' ? 0 : this.blur;
    // wet ground: it builds up while it rains and dries slowly after
    const F = g.features, wt = F && F.weather && (F.weather.kind === 'rain' || F.weather.kind === 'storm') ? clamp(F.weather.w || 0, 0, 1) : 0; this.wet = (this.wet || 0) + (wt - (this.wet || 0)) * (1 - Math.exp(-dt / (wt > (this.wet || 0) ? 12 : 50)));
    R.wet = g.interiors && g.interiors.inside ? 0 : this.wet;
    // dust
    const D = g.destruct; if (D && !v) { if (!p.onGround) this.peak = Math.max(this.peak ?? p.pos[1], p.pos[1]);
      else if (!this.wasGround) { const fall = (this.peak ?? p.pos[1]) - p.pos[1]; if (fall > 2.5 && p.state !== 'swim') { const n = fall > 8 ? 7 : 4; for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.random(); D.puff([p.pos[0] + Math.cos(a) * 0.4, p.pos[1] + 0.1, p.pos[2] + Math.sin(a) * 0.4], 0.45 + Math.min(1, fall / 12) * 0.6, 0.9, [Math.cos(a) * 2.2, 0.5, Math.sin(a) * 2.2]); } } this.peak = null; }
      this.wasGround = p.onGround; this.dustT -= dt; const hs = Math.hypot(p.vel[0], p.vel[2]);
      if (p.onGround && hs > 7 && this.dustT <= 0 && p.state !== 'swim' && !p.groundCol) { const w = splatAt(p.pos[0], p.pos[2], p.pos[1]); if (w[1] + w[3] > 0.45 || p.state === 'slide') { this.dustT = p.state === 'slide' ? 0.06 : 0.16; D.puff([p.pos[0] - p.vel[0] * 0.05, p.pos[1] + 0.05, p.pos[2] - p.vel[2] * 0.05], 0.3 + Math.random() * 0.15, 0.6, [-p.vel[0] * 0.12, 0.4, -p.vel[2] * 0.12]); } } }
    // news
    if (!this.shown && g.started && g.time > 4) { this.shown = true; this.news(); } }
  news() { let seen = 0; try { seen = +localStorage.getItem('ps-news') || 0; } catch (e) { } if (seen >= POLISH_NEWS.v) return; try { localStorage.setItem('ps-news', String(POLISH_NEWS.v)); } catch (e) { }
    const el = document.createElement('div'); el.id = 'newsCard'; const h = document.createElement('div'); h.className = 'nc-t'; h.textContent = POLISH_NEWS.title; el.appendChild(h);
    for (const [i, t] of POLISH_NEWS.items) { const r = document.createElement('div'); r.className = 'nc-r'; const a = document.createElement('span'); a.textContent = i; const b = document.createElement('span'); b.textContent = t; r.append(a, b); el.appendChild(r); }
    const x = document.createElement('div'); x.className = 'nc-x'; x.textContent = 'Got it'; x.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); el.remove(); }); el.appendChild(x); document.body.appendChild(el); setTimeout(() => el.remove(), 30000); }
}
(() => { const hook = () => { if (typeof Features === 'undefined' || typeof Game === 'undefined') return setTimeout(hook, 100); if (Features.prototype._polish) return; Features.prototype._polish = true;
    const fu = Features.prototype.update; Features.prototype.update = function (dt, input) { const r = fu.call(this, dt, input); const g = this.g; try { (g.polish || (g.polish = new Polish(g))).update(dt); } catch (e) { } return r; };
    // a soft light with the monkey after dark (outdoors), so it reads against the night
    const cl = Game.prototype.collectLights; Game.prototype.collectLights = function () { const out = cl.call(this), L = this.R.light, n = L.nightMix || 0; if (n < 0.25 || (this.interiors && this.interiors.inside)) return out;
      const p = this.player, c = this.cam, pos = p.vehicle ? p.vehicle.pos : p.pos, dx = c.eye[0] - pos[0], dz = c.eye[2] - pos[2], l = Math.hypot(dx, dz) || 1, k = (n - 0.25) / 0.75;
      out.push({ x: pos[0] + dx / l * 1.6, y: pos[1] + 2.2, z: pos[2] + dz / l * 1.6, r: p.vehicle ? 3.5 : 4.5, c: [0.42, 0.48, 0.66].map(q => q * 0.55 * k), d: 0 }); out.sort((a, b) => a.d - b.d); return out.slice(0, 10); };
  }; hook(); })();
