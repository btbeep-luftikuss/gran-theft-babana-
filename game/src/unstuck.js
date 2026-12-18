// ============================================================================ unstuck.js
// A safety net for the open world: the game remembers the last few places the monkey (or its car) stood on open
// ground. If you hold a direction and go nowhere for a few seconds, a prompt offers U to get unstuck; U (or GET
// UNSTUCK in the pause menu) puts you back on the most recent safe spot a few metres away, the right way up.
'use strict';

class Unstuck {
  constructor(g) { this.g = g; this.spots = []; this.t = 0; this.still = 0; this.ref = null; this.hintT = 0; }
  safeHere() { const g = this.g, p = g.player, W = g.W, v = p.vehicle;
    if (g.interiors && g.interiors.inside) return null;
    if (v) { if (v.spec.fly || v.spec.sub || v.air || v.wrecked || Math.abs(v.speed) < 2) return null; return [v.pos[0], v.pos[1], v.pos[2]]; }
    if (!p.onGround || p.state !== 'ground' || p.captured > 0 || p.lassoed) return null;
    const x = p.pos[0], z = p.pos[2]; if (W.waterLevelAt(x, z) > p.pos[1] - 0.2) return null;
    // open ground only: nothing solid within a body length around (so a spot inside a tight gap never counts)
    for (const [dx, dz] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) { const gy = W.groundAt(x + dx, z + dz, p.pos[1] + 1.6, 0, []).y; if (Math.abs(gy - p.pos[1]) > 0.6) return null; }
    return [x, p.pos[1], z]; }
  update(dt, input) { const g = this.g, p = g.player; if (!p || g.mode !== 'play') return;
    this.t -= dt; if (this.t <= 0) { this.t = 0.8; const s = this.safeHere(); if (s) { const l = this.spots[0]; if (!l || Math.hypot(l[0] - s[0], l[2] - s[2]) > 3) { this.spots.unshift(s); if (this.spots.length > 12) this.spots.pop(); } } }
    // stuck: pushing on the stick (or the throttle) and not getting anywhere
    const pushing = input && (Math.abs(input.x) + Math.abs(input.z) > 0), v = p.vehicle, pos = v ? v.pos : p.pos;
    const busy = p.state === 'climb' || p.state === 'swing' || p.state === 'zip' || p.captured > 0 || p.lassoed || (v && (v.spec.sub || v.air));
    if (!this.ref || Math.hypot(pos[0] - this.ref[0], pos[1] - this.ref[1], pos[2] - this.ref[2]) > 0.8) { this.ref = [pos[0], pos[1], pos[2]]; this.still = 0; }
    else if (pushing && !busy) this.still += dt; else this.still = Math.max(0, this.still - dt * 0.5);
    if (this.still > 4 && this.hintT <= 0) { this.hintT = 10; g.ui.toast('Stuck? Press U to get unstuck.', 4); }
    this.hintT -= dt;
    if (input && input.pressed && input.pressed.KeyU) this.go(); }
  go() { const g = this.g, p = g.player, W = g.W;
    if (p.vehicle && (p.vehicle.spec.sub || p.vehicle.spec.fly)) g.vehicles.exit();          /* subs and aircraft stay where they are; the monkey goes back to land */
    const v = p.vehicle, pos = v ? v.pos : p.pos;
    let to = this.spots.find(s => Math.hypot(s[0] - pos[0], s[2] - pos[2]) > 2.5) || this.spots[0];
    if (!to) { const x = pos[0] + 6, z = pos[2]; to = [x, terrainH(x, z), z]; }
    const y = Math.max(W.groundAt(to[0], to[2], to[1] + 1.5, 0, []).y, terrainH(to[0], to[2])) + 0.15;
    if (v) { v.pos = [to[0], y + 0.2, to[2]]; v.vel = [0, 0]; v.vy = 0; v.speed = v.speedOut = 0; v.pitch = v.roll = v.slopeP = v.slopeR = 0; v.air = false; if (v.col) v.col.move(v.pos[0], v.pos[1], v.pos[2], v.yaw); p.pos = [...v.pos]; }
    else { p.pos = [to[0], y, to[2]]; p.vel = [0, 0, 0]; p.state = 'ground'; p.onGround = true; p.chute = false; }
    this.still = 0; this.ref = null; this.hintT = 6; g.ui.toast('Unstuck.', 1.4); if (g.audio) g.audio.play('whoosh'); }
}
