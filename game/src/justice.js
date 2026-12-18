// ============================================================================ justice.js - the pound, the court, and fairer Animal Control
// Getting caught now takes you to the Port Mango Pound. Choose: serve your time, try to break out, or take it to court.
// In court you can hire a lawyer (the free public defender, Lawyer Lou, or the very expensive Silverback & Sons); the
// judge asks questions about what you did and you pick your answers. A good lawyer sometimes whispers which answer
// helps. Win and the fine and confiscated loot come back; lose and you pay more and serve longer.
// Also: Animal Control escalate about half as fast (and not twice in quick succession), drones only spot you (no more
// tranquilizer darts), and none of them can touch you while you're under water.
'use strict';
const LAWYERS = [
  { id: 'pd', name: 'Public defender', who: 'Gary (first week on the job)', fee: 0, skill: 0, hint: 0.15, line: 'I\'ll... do my best. What\'s a "verdict"?' },
  { id: 'lou', name: 'Lawyer Lou', who: 'Lawyer Lou, Esq.', fee: 300, skill: 1, hint: 0.55, line: 'Relax, kid. Answer like I tell you.' },
  { id: 'sb', name: 'Silverback & Sons', who: 'Harriet Silverback, senior partner', fee: 1200, skill: 2.2, hint: 0.9, line: 'This court has never seen a defence like ours.' }];
// each question: text, answers [text, points]; points: + helps, - hurts. {crime} is filled in from what you've done.
const COURT_Q = [
  { q: 'The defendant was seen {crime}. How do you plead?', a: [['Not guilty, Your Honour.', 1], ['Guilty, but I\'m very sorry.', 0.5], ['Guilty and I\'d do it again!', -2], ['*throws a banana at the judge*', -3]] },
  { q: 'Where were you at the time of the incident?', a: [['Visiting my mom. She\'ll tell you.', 1.2], ['Up a tree. Minding my business.', 0.4], ['Right there, obviously. Did you see my backflip?', -1.5], ['I plead the fifth banana.', -0.2]] },
  { q: 'Officers say you resisted capture. Is that true?', a: [['I was scared. I\'m a small monkey.', 1], ['They lassoed ME. Look at my fur!', 0.6], ['Resisted? I slapped six of them.', -2], ['No comment.', 0]] },
  { q: 'Why were you carrying {loot}?', a: [['I found it. I was returning it.', 0.8], ['It\'s mine. I have a receipt somewhere.', 0.3], ['Shiny.', -0.8], ['Monkey business.', -1.2]] },
  { q: 'Several witnesses identified you. Anything to say to them?', a: [['They\'re mistaken. Lots of monkeys look like me.', 1], ['Hi Mom!', 0.3], ['I remember all of your faces.', -2], ['*makes a heart with hands*', 0.6]] },
  { q: 'If released, will you stay out of trouble?', a: [['Yes, Your Honour. Bananas only.', 1.2], ['Define "trouble".', -0.6], ['Probably not, but I\'ll be stylish.', -1], ['I\'ll volunteer at the zoo.', 0.8]] },
  { q: 'The prosecution says you\'re a menace to Port Mango. Respond.', a: [['I\'m a beloved local icon.', 0.7], ['I have 3 stars on Bananagram, that\'s more than you.', -0.3], ['The real menace is the price of bananas.', 0.9], ['*howls*', -1.5]] }];
const CRIMES = { 'cars jacked': 'stealing a car', 'shops robbed': 'robbing a shop', 'pockets picked': 'picking pockets', 'items stolen': 'stealing things', 'banks robbed': 'robbing a bank' };

class Justice {
  constructor(g) { this.g = g; this.el = null; }
  ui() { if (this.el) return this.el; const st = document.createElement('style'); st.textContent = `
#justice { position: fixed; inset: 0; z-index: 70; pointer-events: auto; background: radial-gradient(circle at 50% 30%, #2b2a33ee, #0b0b10f8); color: #fff; display: none; align-items: center; justify-content: center; font: 15px system-ui, sans-serif; }
#justice .card { width: min(640px, 92vw); max-height: 92vh; overflow-y: auto; background: #17161ce8; border: 1px solid #ffffff22; border-radius: 18px; padding: 22px 24px; box-shadow: 0 20px 60px #000a; }
#justice h2 { margin: 0 0 4px; font-size: 24px; letter-spacing: .5px; } #justice .sub { opacity: .7; margin-bottom: 14px; } #justice .scene { font-size: 54px; text-align: center; margin: 6px 0 10px; }
#justice .q { background: #000a; border-radius: 12px; padding: 12px 14px; margin: 10px 0; font-size: 16px; line-height: 1.4; } #justice .who { font-weight: 800; color: #ffd447; margin-right: 6px; }
#justice .opt { display: block; width: 100%; text-align: left; margin: 7px 0; padding: 11px 14px; border-radius: 12px; border: 1px solid #ffffff30; background: #ffffff12; color: #fff; font: 600 14px system-ui; cursor: pointer; }
#justice .opt:hover, #justice .opt:focus { background: #ffd44730; border-color: #ffd447; outline: none; } #justice .opt small { opacity: .7; font-weight: 400; } #justice .opt.hint { border-color: #5dff8f; }
#justice .meter { height: 10px; border-radius: 6px; background: #ffffff1a; overflow: hidden; margin: 8px 0 2px; } #justice .meter i { display: block; height: 100%; background: linear-gradient(90deg, #ff5d5d, #ffd447, #5dff8f); transition: width .4s; }
#justice .bars { display: flex; gap: 6px; justify-content: center; margin: 8px 0; } #justice .bars span { width: 10px; height: 64px; background: #888; border-radius: 4px; }`; document.head.appendChild(st);
    this.el = document.createElement('div'); this.el.id = 'justice'; this.el.className = 'ui'; document.body.appendChild(this.el);
    addEventListener('keydown', e => { if (!this.open || !/^Digit[1-9]$/.test(e.code)) return; const b = this.el.querySelectorAll('.opt')[+e.code.slice(5) - 1]; if (b) { e.preventDefault(); e.stopPropagation(); b.click(); } }, true); return this.el; }
  show(build) { const g = this.g, el = this.ui(); this.open = true; g.mode = 'justice'; g.input.wantLock = false; try { document.exitPointerLock(); } catch (e) { } el.style.display = 'flex'; el.textContent = ''; const card = document.createElement('div'); card.className = 'card'; el.appendChild(card); build(card); }
  hide() { const g = this.g; this.open = false; if (this.el) this.el.style.display = 'none'; g.mode = 'play'; g.input.wantLock = true; }
  E(card, tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; card.appendChild(e); return e; }
  opt(card, text, small, fn, hint) { const b = this.E(card, 'button', 'opt' + (hint ? ' hint' : ''), text); if (small) { b.appendChild(document.createElement('br')); const s = document.createElement('small'); s.textContent = small; b.appendChild(s); } b.addEventListener('click', () => { this.g.audio.play('ui'); fn(); }); return b; }
  money(n) { return this.g.systems.money(n); }
  // ---------------------------------------------------------------- the pound
  pound() { const g = this.g, S = g.systems, fine = S.lostFine || 0, loot = S.lostLoot || 0; this.case = { fine, loot, time: 30 + (S.stats['times captured'] || 1) * 5 };
    this.show(card => { this.E(card, 'h2', '', '🔒 Port Mango Pound'); this.E(card, 'div', 'sub', `Animal Control took ${this.money(fine)}${loot ? ' and ' + loot + ' stolen item' + (loot > 1 ? 's' : '') : ''}. You're in a cell that smells of wet dog.`);
      const bars = this.E(card, 'div', 'bars'); for (let i = 0; i < 9; i++) bars.appendChild(document.createElement('span'));
      this.opt(card, '⏳ Serve your time', `${this.case.time} seconds. Keep the fine as it is.`, () => this.serve(this.case.time, 'You served your time. The guard waves you out.'));
      this.opt(card, '⚖️ Take it to court', 'Hire a lawyer, answer the judge. Win and you get it all back.', () => this.lawyers());
      this.opt(card, '🥄 Try to break out', 'Dig with a spoon. If you\'re caught, you serve double.', () => this.escape());
      if (S.cash >= 150) this.opt(card, '💸 Pay bail ($150)', 'Out right now. The fine stays paid.', () => { S.cash -= 150; this.release('Bail paid. Don\'t leave town. (You will.)'); }); }); }
  serve(secs, msg) { const g = this.g; this.show(card => { this.E(card, 'h2', '', '⏳ Doing time'); const t = this.E(card, 'div', 'q', ''); const m = this.E(card, 'div', 'meter'); const bar = document.createElement('i'); m.appendChild(bar);
      const tips = ['You count the ceiling tiles. There are 46.', 'Your cellmate, a raccoon, offers you half a sandwich.', 'A guard drops a banana. You don\'t take it. Character growth.', 'You write a song about bananas. It slaps.', 'The pigeon on the windowsill judges you.'];
      let left = secs; const step = () => { if (!this.open) return; left -= 1; bar.style.width = (100 * (1 - left / secs)) + '%'; t.textContent = tips[Math.floor((secs - left) / 6) % tips.length]; g.dayTime = (g.dayTime + 0.003) % 1;
        if (left <= 0) this.release(msg); else setTimeout(step, 250); }; step(); this.opt(card, 'Skip (sleep through it)', null, () => { left = 1; }); }); }
  escape() { const g = this.g; this.show(card => { this.E(card, 'h2', '', '🥄 Break out'); this.E(card, 'div', 'sub', 'Mash the button (or E) to dig before the guard comes back.'); const m = this.E(card, 'div', 'meter'); const bar = document.createElement('i'); m.appendChild(bar); const g2 = this.E(card, 'div', 'q', 'The guard is at the end of the corridor...');
      let dug = 0, t = 6; const dig = () => { dug += 7 + Math.random() * 4; bar.style.width = Math.min(100, dug) + '%'; if (dug >= 100) { done(true); } }; const b = this.opt(card, 'DIG!', null, dig); const key = e => { if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); dig(); } }; addEventListener('keydown', key, true);
      const tick = () => { if (!this.open || t === null) return; t -= 0.25; g2.textContent = t > 3 ? 'The guard is at the end of the corridor...' : t > 1.5 ? 'Footsteps getting closer!' : 'HE\'S COMING BACK!'; if (t <= 0) done(false); else setTimeout(tick, 250); };
      const done = ok => { t = null; removeEventListener('keydown', key, true); if (ok) { this.g.systems.raiseCapture(1.5, 'escape'); this.release('You squeeze out through the drain. Animal Control is NOT happy.', true); } else this.serve(this.case.time * 2, 'Caught digging. Double time served. The spoon was confiscated.'); }; tick(); }); }
  release(msg, keepHeat) { const g = this.g, S = g.systems; const lv = S.captureLevel, h = S.heat; S.releaseFromPound(); if (keepHeat) { S.heat = Math.max(1.2, h); S.captureLevel = Math.max(1, lv); } this.hide(); g.ui.toast(msg, 4); }
  // ---------------------------------------------------------------- court
  lawyers() { const S = this.g.systems; this.show(card => { this.E(card, 'h2', '', '⚖️ Hire a lawyer'); this.E(card, 'div', 'sub', 'The better the lawyer, the more the judge listens, and the more often they tell you the right answer.');
      for (const L of LAWYERS) { const can = S.cash >= L.fee; this.opt(card, `${L.name} · ${L.fee ? this.money(L.fee) : 'free'}`, `${L.who}: "${L.line}"${can ? '' : ' (you can\'t afford this one)'}`, () => { if (!can) return; S.cash -= L.fee; this.court(L); }); }
      this.opt(card, '← Back', null, () => this.pound()); }); }
  court(L) { const S = this.g.systems; const top = Object.entries(S.stats).filter(([k, v]) => CRIMES[k] && v > 0).sort((a, b) => b[1] - a[1]); const crime = top.length ? CRIMES[top[0][0]] : 'causing general monkey chaos';
    const qs = COURT_Q.slice().sort(() => Math.random() - 0.5).slice(0, 4); this.trial = { L, qs, i: 0, score: L.skill * 0.9 - 0.5, crime }; this.ask(); }
  ask() { const T = this.trial, Q = T.qs[T.i]; if (!Q) return this.verdict(); const text = Q.q.replace('{crime}', T.crime).replace('{loot}', (this.case.loot ? this.case.loot + ' stolen items' : 'a suspicious amount of bananas'));
    const hintAt = Math.random() < T.L.hint ? Q.a.reduce((b, a, i) => a[1] > Q.a[b][1] ? i : b, 0) : -1;
    this.show(card => { this.E(card, 'h2', '', `🏛 Court · question ${T.i + 1} of ${T.qs.length}`); this.E(card, 'div', 'scene', '🧑‍⚖️ 🐒 🦍'); const m = this.E(card, 'div', 'meter'); const bar = document.createElement('i'); bar.style.width = clamp(50 + T.score * 12, 3, 100) + '%'; m.appendChild(bar);
      const q = this.E(card, 'div', 'q', ''); const w = document.createElement('span'); w.className = 'who'; w.textContent = 'Judge Gorilla:'; q.appendChild(w); q.appendChild(document.createTextNode(text));
      if (hintAt >= 0) this.E(card, 'div', 'sub', `${T.L.name} whispers: "Go with the ${['first', 'second', 'third', 'fourth'][hintAt]} one."`); else if (T.L.id === 'pd' && Math.random() < 0.3) this.E(card, 'div', 'sub', 'Gary whispers: "I think we\'re doing great?"');
      Q.a.slice().forEach((a, i) => this.opt(card, `${i + 1}. ${a[0]}`, null, () => { T.score += a[1] * (1 + T.L.skill * 0.15); T.i++; this.react(a[1]); }, i === hintAt)); }); }
  react(pts) { const lines = pts > 0.9 ? ['The judge nods slowly.', 'A juror wipes away a tear.', '"Interesting," says the judge.'] : pts > 0 ? ['The judge raises an eyebrow.', 'Murmurs in the courtroom.'] : pts > -1.5 ? ['The prosecutor smirks.', 'The judge sighs deeply.'] : ['GASPS in the courtroom!', 'The judge bangs the gavel. "ORDER!"'];
    this.g.ui.toast(lines[Math.floor(Math.random() * lines.length)], 1.6); this.ask(); }
  verdict() { const g = this.g, S = g.systems, T = this.trial, C = this.case, s = T.score; let title, msg, fn;
    if (s >= 2.5) { title = '🎉 NOT GUILTY'; msg = `Case dismissed! Your ${this.money(C.fine)} fine is refunded${C.loot ? ' and your loot is back' : ''}.`; fn = () => { S.cash += C.fine; const back = S.lostItems || []; this.release('Free monkey! The court has spoken.'); S.inventory.push(...back); }; }
    else if (s >= 0.5) { title = '⚖️ A slap on the wrist'; msg = 'Guilty, but the judge is lenient: half your fine back and no jail time.'; fn = () => { S.cash += Math.round(C.fine / 2); this.release('Released with a warning. And a stern look.'); }; }
    else { const extra = Math.min(S.cash, 100 + Math.round(C.fine * 0.5)); title = '🔨 GUILTY'; msg = `The judge throws the book at you: another ${this.money(extra)} fine and ${C.time} seconds inside.`; fn = () => { S.cash -= extra; this.serve(C.time, 'Time served. You\'re free... for now.'); }; }
    this.show(card => { this.E(card, 'h2', '', title); this.E(card, 'div', 'scene', s >= 2.5 ? '🧑‍⚖️ 🎉 🐒' : s >= 0.5 ? '🧑‍⚖️ 😐 🐒' : '🧑‍⚖️ 🔨 🐒'); this.E(card, 'div', 'q', msg); this.opt(card, 'Continue', null, fn); }); }
}
// ---------------------------------------------------------------- hooks
(() => { const hook = () => { if (typeof Systems === 'undefined' || typeof NPCs === 'undefined' || typeof Combat === 'undefined') return setTimeout(hook, 100); if (Systems.prototype._justice) return; Systems.prototype._justice = true;
    const J = g => g.justice || (g.justice = new Justice(g));
    // the pound instead of an instant release
    const rel = Systems.prototype.releaseFromPound; Systems.prototype.releaseFromPound = function () { if (this._direct || !this.g.started) return rel.call(this); J(this.g).pound(); };
    const Jrel = Justice.prototype.release; Justice.prototype.release = function (msg, keepHeat) { const S = this.g.systems; S._direct = true; try { return Jrel.call(this, msg, keepHeat); } finally { S._direct = false; } };
    const cap = Systems.prototype.getCaptured; Systems.prototype.getCaptured = function () { const before = this.inventory.slice(); cap.call(this); this.lostItems = before; };
    // escalation: about half as fast, and no second level-up within 20 s of the last (a real assault still counts)
    const rc = Systems.prototype.raiseCapture; Systems.prototype.raiseCapture = function (n, why) { const g = this.g, p = g.player; if (p.underwater) return; n *= why === 'assault' ? 0.7 : 0.5;
      const recent = g.time - (this.lastLevelUp || -99) < 20; if (recent && this.captureLevel > 0) { this.heat = Math.min(this.captureLevel + 0.0, this.heat + n); return; }
      const lv = this.captureLevel; rc.call(this, n, why); if (this.captureLevel > lv) this.lastLevelUp = g.time; };
    // under water: nobody can see or catch you
    const su = Systems.prototype.update; Systems.prototype.update = function (dt, ...a) { const g = this.g, p = g.player, W = g.W; const v = p.vehicle;
      p.underwater = !!((p.state === 'swim' || p.diving) && p.pos[1] < W.waterLevelAt(p.pos[0], p.pos[2]) - 0.35) || !!(v && v.spec && v.spec.sub && v.pos[1] < W.seaY - 1.2);
      if (p.underwater) { p.capture = Math.max(0, p.capture - dt * 6); if (p.lassoed) { p.lassoed = null; } p.netT = 0; p.tranq = Math.max(0, p.tranq - dt * 2); }
      return su.call(this, dt, ...a); };
    if (typeof Combat !== 'undefined') { const fd = Combat.prototype.fireDart; Combat.prototype.fireDart = function (dr, p) { if (p && p.underwater) return; return fd.call(this, dr, p); }; }
  }; hook(); })();
