// ============================================================================ phone.js - a GTA-style phone
// Tab slides a handset up in the bottom-right corner while the game keeps running: WASD still moves you, the arrows,
// Enter and Backspace (or the mouse) work the phone. Contacts drop off cars, boats and helicopters, call a taxi, a lawyer
// or a doctor; texts arrive with tips and job offers; contacts ring you back; the BANQ stock market reacts to your
// crimes; Gus buys the cars on his export list; there's snake, a dialer with cheat numbers, a photo gallery, radio
// with headphones, weather orders, Trackify, Quick GPS and a bank statement. The old big phone screens open from the
// Jobs, Fences, Ransom, Hideouts, Skills, Wardrobe, Journal, Stats and Help apps.
const PHONE_APPS = [
  ['contacts', '📞', 'Contacts', '#21b35a'], ['messages', '💬', 'Messages', '#2f8cff'], ['social', '🍌', 'Bananagram', '#e1306c'], ['jobs', '📋', 'Jobs', '#e8b40c'], ['gps', '🧭', 'Quick GPS', '#14a3a3'], ['camera', '📷', 'Camera', '#5b6670'],
  ['stocks', '📈', 'BANQ', '#1f9d55'], ['bank', '🏦', 'Mango Bank', '#c43b2f'], ['radio', '🎧', 'Radio', '#8e44ad'], ['settings', '⚙️', 'Settings', '#7b8794'],
  ['gallery', '🖼', 'Gallery', '#d35400'], ['weather', '⛅', 'Weather', '#3aa0e0'], ['trackify', '📡', 'Trackify', '#2ecc71'], ['exports', '🚗', 'Exports', '#b03a2e'], ['online', '🌐', 'Online', '#ff4fa0'],
  ['market', '🛒', 'Fences', '#c0392b'], ['ransom', '💰', 'Ransom', '#27ae60'], ['bases', '⌂', 'Hideouts', '#a67c00'], ['skills', '⭐', 'Skills', '#f39c12'],
  ['look', '👕', 'Wardrobe', '#e84393'], ['journal', '📓', 'Journal', '#6c5ce7'], ['stats', '📊', 'Stats', '#0984e3'], ['dialer', '☎️', 'Dialer', '#00b894'], ['snake', '🐍', 'Peel Snake', '#55a630'],
  ['controls', '🎮', 'Controls', '#636e72'], ['help', '❓', 'Help', '#2d3436']];
const PHONE_BIG = { jobs: 'missions', market: 'market', ransom: 'ransom', bases: 'bases', skills: 'skills', look: 'look', journal: 'journal', stats: 'stats', help: 'help' };
const PHONE_WALLS = [['Sunset', 'linear-gradient(165deg,#ffcf3f,#ff7a2f 55%,#b8326b)'], ['Night city', 'linear-gradient(165deg,#24467f,#0d1b2a 70%)'], ['Jungle', 'linear-gradient(165deg,#3a9d4f,#0b3d1f)'],
  ['Bubblegum', 'radial-gradient(circle at 30% 20%,#ff9ad8,#5b2a86)'], ['Lagoon', 'linear-gradient(165deg,#00c2d6,#004d57)'], ['Midnight', 'linear-gradient(165deg,#333,#000)']];
const PHONE_SKINS = [['Graphite', '#1c1f26'], ['Silver', '#d9dbe0'], ['Gold', '#d4af37'], ['Banana', '#ffd21f'], ['Pink', '#ff4f9a'], ['Blue', '#2f7dff']];
const PHONE_RINGS = [['Banana Bells', [[659, 0.12], [784, 0.12], [988, 0.22]]], ['Old Phone', [[440, 0.35], [480, 0.35]]], ['Arpeggio', [[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.18]]], ['Beep Beep', [[880, 0.08], [0, 0.07], [880, 0.08]]]];
const PHONE_STOCKS = [['MBNK', 'Mango Bank', 42, 0.012], ['CCNT', 'Coconut Motors', 18, 0.02], ['PNDA', 'Trash Panda Tech', 7, 0.035], ['NETZ', 'ACME Nets & Lassos', 25, 0.015], ['GAIR', 'Gorilla Air', 61, 0.018], ['PEEL', 'Peel Pharma', 12, 0.03]];
const PHONE_CHEATS = ['BANANARAMA', 'NOCOPS', 'MOONJUMP', 'RAINDANCE', 'SUNNYDAY', 'BIGHEADS', 'FASTFORWARD', 'GOLDFINGER', 'PARTYTIME'];
const PHONE_T9 = w => [...w.toLowerCase()].map(c => '22233344455566677778889999'['abcdefghijklmnopqrstuvwxyz'.indexOf(c)] || '').join('');
const PHONE_EXPORTABLE = ['sports', 'muscle', 'hatch', 'pickup', 'jeep', 'limo', 'icecream', 'firetruck', 'ambulance', 'monster', 'kart', 'buggy', 'quad', 'motorbike', 'tuktuk', 'tractor', 'hotrod', 'mixer', 'taxi', 'suv', 'truck', 'cart', 'scooter', 'bus', 'sedan'];
const PHONE_TIPS = [
  ['Gus', 'Got a list of cars I need. Bring \'em to my garage (🔧 on the map), I pay cash. Check the Exports app.'],
  ['Mom', 'Sweetie, are you eating enough bananas? Call me sometime. 555-0001.'],
  ['Lawyer Lou', 'If Animal Control ever gets too friendly, call me. Lou fixes things. For a fee.'],
  ['BANQ', 'Market tip: bank robberies hit MBNK hard. Some monkeys short the bank... by buying before they rob it? Not legal advice.'],
  ['Bandit Dupree', 'The Trash Panda Syndicate pays best for tech. Phones, laptops. SHINY.'],
  ['Banana Cabs', 'Set a waypoint (M, click), then call us: we drop you right there. Not if you\'re wanted though.'],
  ['Gorilla Air', 'Need a chopper? We fly one to you for $600. Call 555-0133.'],
  ['Captain Coco', 'Boats and subs delivered to the nearest water. 555-0166. Arrr.'],
  ['Captain Coco', 'Ever seen Rainbow Reef? Coral all round Ruins Isle, fish, turtles. Take a sub down. Quick GPS has it.'],
  ['Port Mango Tourism', 'Ziplines (⇘), stunt jumps (⤴) and viewpoints (◆) are all over the island. Trackify finds the closest.'],
  ['Bongo', 'Bar\'s open late. Call me after dark for a party (fireworks!).'],
  ['Unknown number', 'I know what you did. ...wait, wrong monkey. Sorry.'],
  ['Doc Chimp', 'Bruised? I make house calls. $80, cash only. 555-0110.'],
  ['Pizza Pal', 'Hungry? A hot pizza to wherever you\'re standing. 555-0199.'],
  ['BananaNet', 'Online: press O to play with friends, X for emotes, Z to ping a spot.'],
  ['Unknown number', 'Psst. Dial 1-999 then a word on the keypad. Some words do things. You didn\'t hear it from me.'],
  ['Port Mango Weather', 'Don\'t like the weather? The Weather app takes orders. $300.'],
  ['Mom', 'Your cousin flies planes at the airfield now. Why can\'t you get a job like that?'],
  ['Gus', 'Damaged cars pay less. Drive nice. Or don\'t, I\'m not your mother.'],
  ['Fluff & Buff', 'Looking scruffy? The groomer (✂) does new fur colours.'],
  ['Unknown number', 'Stuck somewhere weird? Press U. Works every time.']];
const PHONE_CALLS = [
  ['mom', 'Hi sweetie! Just checking in. Wear a helmet. Love you!'],
  ['gus', 'Got a new export list up. Bring me something nice.'],
  ['dupree', 'Tip for you: one of the banks is light on guards tonight. I put it on your GPS.'],
  ['lou', 'Lou here. Just reminding you: I\'m one call away. 555-0177.'],
  ['bongo', 'Big party tonight! Come by the bar. Or call me after dark for fireworks.']];

class Phone {
  constructor(g) {
    // an always-there phone button (bottom left, over the minimap): a click opens it, whatever keyboard the player has
    if (!document.getElementById('phonebtn')) { const b = document.createElement('div'); b.id = 'phonebtn'; b.title = 'Phone (Tab, N or `)'; b.innerHTML = '<span>📱</span><i>Tab · N</i>';
      b.addEventListener('mousedown', e => { e.preventDefault(); e.stopPropagation(); const ph = g.phone; if (!ph) return; if (g.mode === 'play') ph.toggle(); }); document.body.appendChild(b); }
    this.g = g; this.open = false; this.app = null; this.sel = 0; this.page = 0; this.stack = []; this.call = null; this.dial = ''; this.tipT = 70; this.callT = 400 + Math.random() * 300; this.stockT = 0; this.liveT = 0; this.cool = {};
    let c = {}; try { c = JSON.parse(localStorage.getItem('ps-phone') || '{}') || {}; } catch (e) { }
    this.cfg = Object.assign({ wall: 0, skin: 0, ring: 0, dnd: false, tips: true, big: false, headphones: false, msgs: [], snakeBest: 0, own: {}, px: {}, hist: {}, ledger: [], exp: null, expDone: 0, lastCar: 'sports', seenTips: [] }, c);
    for (const [s, , p0] of PHONE_STOCKS) { if (!(this.cfg.px[s] > 0)) this.cfg.px[s] = p0; if (!Array.isArray(this.cfg.hist[s])) this.cfg.hist[s] = [this.cfg.px[s]]; }
    this.imp = {}; try { this.photos = JSON.parse(localStorage.getItem('ps-gallery') || '[]') || []; } catch (e) { this.photos = []; }
    if (!this.cfg.msgs.length) { this.text('Mom', 'Welcome to Port Mango, sweetie! I got you a phone. Press Tab to use it. Call me! 555-0001'); this.text('Gus', 'Heard you\'re new in town. I deliver cars and buy them too. Check Exports. -Gus'); }
    if (!this.cfg.exp) this.newExports();
    this.buildUI(); this.bindKeys(); }
  save() { try { const c = Object.assign({}, this.cfg); c.msgs = c.msgs.slice(-40); c.ledger = c.ledger.slice(-30); localStorage.setItem('ps-phone', JSON.stringify(c)); } catch (e) { } }

  // ---------------------------------------------------------------- the handset
  buildUI() {
    if (!document.getElementById('phonecss')) { const st = document.createElement('style'); st.id = 'phonecss'; st.textContent = `
#phonehs { position: fixed; right: 30px; bottom: -600px; width: 258px; height: min(520px, calc(100vh - 100px)); border-radius: 36px; padding: 10px; box-sizing: border-box; z-index: 60; transition: bottom .28s cubic-bezier(.2,.9,.3,1.15); box-shadow: 0 18px 50px #000b, inset 0 0 0 2px #ffffff22; pointer-events: auto; font: 13px system-ui, sans-serif; color: #fff; user-select: none; }
#phonehs.open { bottom: 26px; } #phonehs.big { transform: scale(1.22); transform-origin: bottom right; }
#phonehs .scr { position: relative; width: 100%; height: 100%; border-radius: 28px; overflow: hidden; display: flex; flex-direction: column; }
#phonehs .notch { position: absolute; top: 6px; left: 50%; width: 70px; height: 18px; margin-left: -35px; background: #000; border-radius: 10px; z-index: 3; }
#phonehs .stat { display: flex; justify-content: space-between; padding: 7px 18px 2px; font-size: 11px; font-weight: 700; text-shadow: 0 1px 2px #0008; height: 18px; }
#phonehs .ttl { padding: 6px 14px 6px; font-weight: 800; font-size: 16px; text-shadow: 0 1px 3px #0009; display: flex; align-items: center; gap: 6px; min-height: 22px; }
#phonehs .ttl .bk { cursor: pointer; opacity: .8; font-size: 18px; } #phonehs .body { flex: 1; overflow-y: auto; overflow-x: hidden; padding: 0 8px 8px; scrollbar-width: none; }
#phonehs .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px 6px; padding: 18px 6px 4px; }
#phonehs .app { display: flex; flex-direction: column; align-items: center; gap: 5px; cursor: pointer; font-size: 10.5px; text-align: center; text-shadow: 0 1px 2px #000a; border-radius: 14px; padding: 4px 0; position: relative; }
#phonehs .app .ic { width: 50px; height: 50px; border-radius: 14px; display: grid; place-items: center; font-size: 26px; box-shadow: 0 3px 8px #0006, inset 0 1px 0 #fff4; }
#phonehs .app.sel { background: #ffffff38; outline: 2px solid #fff; } #phonehs .app .bd { position: absolute; top: 0; right: 10px; background: #ff3b30; border-radius: 9px; padding: 0 5px; font-size: 10px; font-weight: 800; }
#phonehs .dots { display: flex; justify-content: center; gap: 6px; padding: 8px; } #phonehs .dots i { width: 7px; height: 7px; border-radius: 50%; background: #fff6; } #phonehs .dots i.on { background: #fff; }
#phonehs .row { background: #000000a8; border-radius: 12px; padding: 8px 10px; margin: 0 0 5px; cursor: pointer; display: flex; align-items: center; gap: 8px; border: 2px solid transparent; }
#phonehs .row img.th { width: 44px; height: 44px; object-fit: cover; border-radius: 8px; flex: none; } #phonehs .row.pic { padding: 3px; } #phonehs .row img.bigpic { width: 100%; border-radius: 10px; display: block; }
#phonehs .row.sel { border-color: #ffd447; background: #1d1d1dd8; } #phonehs .row .ri { font-size: 18px; width: 22px; text-align: center; } #phonehs .row .tx { flex: 1; min-width: 0; }
#phonehs .row .t { font-weight: 700; overflow: hidden; text-overflow: ellipsis; } #phonehs .row .s { font-size: 11px; opacity: .75; margin-top: 1px; } #phonehs .row .r { font-weight: 800; font-size: 12px; white-space: nowrap; }
#phonehs .row.dim { opacity: .55; } #phonehs .row.unread .t::after { content: ' •'; color: #4fb3ff; } #phonehs .up { color: #5dff8f; } #phonehs .dn { color: #ff6b6b; }
#phonehs .foot { font-size: 10px; text-align: center; opacity: .7; padding: 4px 6px 12px; text-shadow: 0 1px 2px #000; }
#phonehs .callscr { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; gap: 10px; text-align: center; padding: 0 12px; }
#phonehs .av { width: 84px; height: 84px; border-radius: 50%; display: grid; place-items: center; font-size: 44px; background: #ffffff2a; box-shadow: 0 0 0 6px #ffffff14; }
#phonehs .av.ring { animation: phring 1s infinite; } @keyframes phring { 50% { box-shadow: 0 0 0 16px #ffffff00, 0 0 0 6px #ffffff30; } }
#phonehs .cbtn { display: inline-block; padding: 9px 16px; border-radius: 22px; font-weight: 800; cursor: pointer; margin: 4px; } #phonehs .ok { background: #21b35a; } #phonehs .no { background: #ff3b30; }
#phonehs .keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 6px 10px; } #phonehs .key { background: #ffffff24; border-radius: 50%; aspect-ratio: 1; display: grid; place-items: center; font-size: 20px; font-weight: 700; cursor: pointer; line-height: 1; }
#phonehs .key small { display: block; font-size: 8px; opacity: .7; letter-spacing: 1px; } #phonehs .disp { text-align: center; font-size: 24px; font-weight: 700; letter-spacing: 1px; min-height: 32px; padding: 10px 0 4px; overflow: hidden; }
#phonehs .gal { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; } #phonehs .gal img { width: 100%; border-radius: 8px; border: 2px solid transparent; cursor: pointer; display: block; } #phonehs .gal img.sel { border-color: #ffd447; }
#phonehs canvas { display: block; margin: 4px auto; border-radius: 10px; background: #102010; }
#phonebadge { position: fixed; right: 30px; bottom: 26px; z-index: 55; background: #000a; border-radius: 16px; padding: 5px 10px; font: 700 14px system-ui; color: #fff; display: none; pointer-events: none; }
#phonebadge b { background: #ff3b30; border-radius: 8px; padding: 0 6px; margin-left: 5px; font-size: 11px; } #phonebadge.ring { animation: phshake .25s infinite; } @keyframes phshake { 50% { transform: rotate(8deg); } }
#phonefade { position: fixed; inset: 0; background: #000; opacity: 0; pointer-events: none; z-index: 58; transition: opacity .5s; } #phonefade.on { opacity: 1; }
#phonehs .xclose { display: none; }
#phonehs.full { left: 0; right: 0; margin: 0 auto; height: calc(100vh - 16px); width: min(calc((100vh - 16px) * 0.5), 96vw); bottom: -105vh; border-radius: clamp(28px, 5.5vh, 52px); padding: clamp(7px, 1.3vh, 13px); transform: none !important; transition: bottom .3s cubic-bezier(.2,.9,.3,1.05); box-shadow: 0 24px 70px #000c, inset 0 0 0 2px #ffffff26; }
#phonehs.full.open { bottom: 8px; } #phonehs.full .scr { border-radius: clamp(22px, 4.6vh, 42px); } #phonehs.full .notch { width: 28%; height: clamp(16px, 2.6vh, 26px); margin-left: -14%; top: clamp(6px, 1.2vh, 12px); }
#phonehs.full .xclose { display: grid; place-items: center; position: absolute; top: clamp(34px, 5vh, 54px); right: 14px; width: 40px; height: 40px; border-radius: 50%; background: #0007; font-size: 22px; font-weight: 800; cursor: pointer; z-index: 4; }
#phonehs.full .xclose:hover { background: #000a; }
#phonehs.full .stat { font-size: clamp(11px, 1.7vh, 16px); padding: clamp(8px, 1.4vh, 14px) clamp(18px, 3vh, 30px) 2px; height: clamp(18px, 2.8vh, 26px); }
#phonehs.full .ttl, #phonehs.full .body, #phonehs.full .foot { width: 100%; max-width: 1000px; margin: 0 auto; box-sizing: border-box; }
#phonehs.full .ttl { font-size: clamp(17px, 3vh, 28px); padding: clamp(6px, 1.2vh, 12px) 64px clamp(6px, 1.2vh, 12px) clamp(14px, 2.4vh, 24px); } #phonehs.full .ttl .bk { font-size: clamp(22px, 3.6vh, 34px); } #phonehs.full .body { padding: 0 clamp(10px, 1.8vh, 18px) 12px; font-size: clamp(13px, 1.9vh, 16px); }
#phonehs.full .grid { grid-template-columns: repeat(var(--cols, 4), 1fr); gap: clamp(6px, 2.2vh, 24px) 6px; padding: clamp(6px, 2.4vh, 26px) 4px 6px; }
#phonehs.full .app { font-size: clamp(10px, 1.6vh, 14px); gap: clamp(4px, 1.2vh, 9px); border-radius: 22px; padding: clamp(4px, 1.2vh, 10px) 0; } #phonehs.full .app .ic { width: clamp(42px, 8vh, 80px); height: clamp(42px, 8vh, 80px); border-radius: clamp(12px, 2.2vh, 22px); font-size: clamp(22px, 4.4vh, 42px); } #phonehs.full .app .bd { right: 22%; font-size: 13px; padding: 1px 7px; }
#phonehs.full .dots { gap: 10px; padding: 14px; } #phonehs.full .dots i { width: 11px; height: 11px; cursor: pointer; }
#phonehs.full .row { padding: 13px 18px; border-radius: 16px; margin-bottom: 9px; gap: 14px; } #phonehs.full .row .t { font-size: 18px; } #phonehs.full .row .s { font-size: 14px; margin-top: 3px; } #phonehs.full .row .r { font-size: 16px; }
#phonehs.full .row .ri { font-size: 28px; width: 38px; } #phonehs.full .row img.th { width: 72px; height: 72px; border-radius: 12px; } #phonehs.full .row img.bigpic { max-height: 62vh; object-fit: contain; background: #0006; }
#phonehs.full .foot { font-size: clamp(10px, 1.5vh, 14px); padding: 6px 10px clamp(8px, 1.6vh, 18px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } #phonehs.full .gal { grid-template-columns: repeat(4, 1fr); gap: 10px; }
#phonehs.full .keys { max-width: 380px; margin: 0 auto; gap: 14px; } #phonehs.full .key { font-size: 30px; } #phonehs.full .key small { font-size: 11px; } #phonehs.full .disp { font-size: 40px; min-height: 52px; }
#phonehs.full canvas { width: min(92%, 640px); height: auto; image-rendering: pixelated; } #phonehs.full .snakehud { max-width: 640px; margin: 0 auto; font-size: 16px; }
#phonehs.full .callscr { gap: 18px; } #phonehs.full .av { width: 150px; height: 150px; font-size: 78px; } #phonehs.full .callscr { font-size: 20px; } #phonehs.full .cbtn { padding: 15px 30px; font-size: 19px; }
#phonehs .bigapp .row { display: block; line-height: 1.45; } #phonehs .bigapp .dim { opacity: .7; } #phonehs .bigapp .small { font-size: .85em; } #phonehs .bigapp .ok { color: #7dff9a; } #phonehs .bigapp .warn { color: #ff6a4a; font-weight: 700; }
#phonehs .bigapp .treehead { font-size: .8em; font-weight: 900; letter-spacing: .12em; color: #ffd447; margin: 12px 2px 6px; text-shadow: 0 1px 2px #000; }
#phonehs .bigapp .btn { display: inline-block; background: #243040; border: 1px solid #3a4a60; color: #fff; padding: 4px 11px; border-radius: 8px; font-size: .9em; cursor: pointer; margin: 4px 4px 0 0; } #phonehs .bigapp .btn:hover { background: #ffd447; color: #000; }
#phonehs .bigapp .sw { display: inline-block; width: 18px; height: 18px; border-radius: 4px; vertical-align: middle; border: 1px solid #fff4; } #phonehs .bigapp > :not(.row):not(.treehead) { text-shadow: 0 1px 2px #000a; }
#phonehs .snakehud { display: flex; justify-content: space-between; padding: 0 6px; font-size: 12px; font-weight: 700; }`; document.head.appendChild(st); }
    const el = this.el = document.createElement('div'); el.id = 'phonehs'; el.className = 'ui full';
    el.innerHTML = '<div class="scr"><div class="notch"></div><div class="stat"><span class="clk"></span><span class="sig">▂▄▆ 5G 🔋</span></div><div class="ttl"></div><div class="body"></div><div class="foot"></div><div class="xclose" title="Close (Tab, N or Esc)">✕</div></div>';
    document.body.appendChild(el); this.badge = document.createElement('div'); this.badge.id = 'phonebadge'; document.body.appendChild(this.badge);
    this.fade = document.createElement('div'); this.fade.id = 'phonefade'; document.body.appendChild(this.fade);
    this.q = s => el.querySelector(s);
    el.addEventListener('mousedown', () => { this.mDown = true; }); addEventListener('mouseup', () => setTimeout(() => { this.mDown = false; }, 0));          // no live refresh in the middle of a click
    el.addEventListener('click', e => { const a = e.target.closest('[data-i]'); if (a) { const i = +a.dataset.i; if (this.app) { this.sel = i; this.activate(); } else { this.sel = i % this.perPage(); this.activate(); } return; }
      const b = e.target.closest('[data-b]'); if (b) { const k = b.dataset.b; if (k === 'back') this.back(); else if (k === 'answer') this.answer(true); else if (k === 'decline' || k === 'hang') this.answer(false); else if (k.startsWith('key')) this.dialKey(k.slice(3)); else if (k === 'dial') this.dialCall(); return; }
      if (e.target.closest('.xclose')) { this.close(); return; }
      const ba = e.target.closest('.bigapp [data-act]'); if (ba) { const r = ba.closest('.row'), rs = [...this.el.querySelectorAll('.bigapp .row')]; if (r && rs.indexOf(r) >= 0) this.sel = rs.indexOf(r); this.bigAct(ba.dataset.act, ba.dataset.arg); return; }
      const br = e.target.closest('.bigapp .row'); if (br) { this.sel = [...this.el.querySelectorAll('.bigapp .row')].indexOf(br); this.render(); return; }
      const d = e.target.closest('[data-pg]'); if (d) { this.page = +d.dataset.pg; this.sel = 0; this.render(); } });
    el.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
    this.applyLook(); }
  applyLook() { const s = PHONE_SKINS[this.cfg.skin % PHONE_SKINS.length][1]; this.el.style.background = s; this.q('.scr').style.background = PHONE_WALLS[this.cfg.wall % PHONE_WALLS.length][1]; this.el.classList.toggle('big', !!this.cfg.big); this.q('.stat').style.color = '#fff'; }
  bindKeys() { addEventListener('keydown', e => { if (!this.open || !this.g.started) return; if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const c = e.code, stop = () => { e.preventDefault(); e.stopPropagation(); };
      if (this.app === 'snake' && this.snakeKey(c)) { stop(); return; }
      if (this.app === 'dialer' && !this.call) { if (/^(Digit|Numpad)[0-9]$/.test(c)) { this.dialKey(c.slice(-1)); stop(); return; } if (c === 'Backspace' && this.dial) { this.dial = this.dial.slice(0, -1); this.render(); stop(); return; } if (c === 'Enter' || c === 'NumpadEnter') { this.dialCall(); stop(); return; } }
      if (this.call) { if (c === 'Enter' || c === 'NumpadEnter') { this.answer(true); stop(); } else if (c === 'Backspace' || c === 'Escape') { this.answer(false); stop(); } else if (c.startsWith('Arrow')) stop(); return; }
      if (c === 'ArrowUp' || c === 'ArrowDown' || c === 'ArrowLeft' || c === 'ArrowRight') { this.nav(c.slice(5)); stop(); }
      else if (c === 'Enter' || c === 'NumpadEnter') { this.activate(); stop(); } else if (c === 'Backspace' || c === 'Escape') { this.back(); stop(); } }, true); }
  toggle() { if (this.open) this.close(); else this.show(); }
  show(app) { const g = this.g; if (g.mode !== 'play') return; this.open = true; this.el.classList.add('open'); g.input.wantLock = false; g.input.arrowsBusy = true; try { document.exitPointerLock(); } catch (e) { } g.player.phoneUp = true;
    if (app) { this.app = app; this.sel = 0; } this.g.audio.tone(1320, 0.05, 'sine', 0.08); this.render(); }
  close() { const g = this.g; this.open = false; this.el.classList.remove('open'); g.input.arrowsBusy = false; g.player.phoneUp = false; if (g.mode === 'play') g.input.wantLock = true; if (this.call && this.call.st !== 'in') this.endCall(); this.g.audio.tone(990, 0.05, 'sine', 0.06); }
  apps() { return PHONE_APPS; }
  gridC() { return this.el && this.el.classList.contains('full') ? (this.el.clientWidth > 300 ? 4 : 3) : 3; } gridR() { return this.el && this.el.classList.contains('full') ? (innerHeight < 700 ? 4 : innerHeight < 900 ? 5 : 6) : 3; } perPage() { return this.gridC() * this.gridR(); }
  nav(d) { if (PHONE_BIG[this.app]) { if (d === 'Up') this.sel = Math.max(0, this.sel - 1); else if (d === 'Down') this.sel = Math.min(Math.max(0, (this.bigN || 1) - 1), this.sel + 1); this.render(); return; }
    if (!this.app) { const C = this.gridC(), Rw = this.gridR(), PP = C * Rw, n = this.apps().length, pages = Math.ceil(n / PP); let col = this.sel % C, row = Math.floor(this.sel / C);
      if (d === 'Left') { if (col > 0) col--; else if (this.page > 0) { this.page--; col = C - 1; } } else if (d === 'Right') { if (col < C - 1) col++; else if (this.page < pages - 1) { this.page++; col = 0; } }
      else if (d === 'Up') row = Math.max(0, row - 1); else row = Math.min(Rw - 1, row + 1); this.sel = row * C + col; const onPage = Math.min(PP, n - this.page * PP); if (this.sel >= onPage) this.sel = onPage - 1; }
    else if (this.app === 'gallery' && this.sub == null) { const n = this.photos.length; if (!n) return; const st = { Up: -2, Down: 2, Left: -1, Right: 1 }[d]; this.sel = Math.max(0, Math.min(n - 1, this.sel + st)); }
    else { const rows = this.rows(); if (!rows.length) return; if (d === 'Up') this.sel = (this.sel + rows.length - 1) % rows.length; else if (d === 'Down') this.sel = (this.sel + 1) % rows.length; else if (d === 'Left') { this.back(); return; } else { this.activate(); return; } }
    this.g.audio.tone(1500, 0.025, 'square', 0.03); this.render(); }
  back() { if (this.call) { this.answer(false); return; } if (this.stack.length) { const s = this.stack.pop(); this.app = s[0]; this.sel = s[1]; this.sub = s[2]; this.render(); return; } if (this.app) { const i = this.apps().findIndex(a => a[0] === this.app); this.app = null; this.sub = null; if (i >= 0) { this.page = Math.floor(i / this.perPage()); this.sel = i % this.perPage(); } this.render(); return; } this.close(); }
  go(app, sub) { this.stack.push([this.app, this.sel, this.sub]); this.app = app; this.sub = sub; this.sel = 0; this.render(); }
  activate() { const g = this.g; if (PHONE_BIG[this.app]) { const b = this.q('.bigapp .row.sel [data-act]') || this.q('.bigapp .row.sel[data-act]'); if (b) this.bigAct(b.dataset.act, b.dataset.arg); return; } if (this.app === 'gallery' && this.sub == null) { if (this.photos[this.sel]) this.go('gallery', this.sel); return; } if (!this.app) { const a = this.apps()[this.page * this.perPage() + this.sel]; if (!a) return; this.openApp(a[0]); return; }
    const r = this.rows()[this.sel]; if (r && r.act) { g.audio.tone(1200, 0.04, 'sine', 0.05); try { r.act(); } catch (e) { console.warn('phone', e); } this.render(); } }
  openApp(id) { const g = this.g; g.audio.tone(1000, 0.05, 'sine', 0.06);
    if (PHONE_BIG[id]) { this.stack = []; this.app = id; this.sub = null; this.sel = 0; g.ui.phoneTab = PHONE_BIG[id]; g.ui.sel = 0; this.render(); return; }
    if (id === 'camera') { this.close(); g.ui.open('photo'); g.ui.toast('📷 Enter: take a photo · 1-8 filters · photos go to the phone Gallery', 4); return; }
    if (id === 'online') { this.close(); g.ui.open('online'); return; }
    if (id === 'controls') { this.close(); if (typeof showControls === 'function') showControls(true); return; }
    if (id === 'snake') this.snakeNew(); if (id === 'dialer') this.dial = '';
    this.stack = [];
    this.app = id; this.sub = null; this.sel = 0; this.render(); }

  // ---------------------------------------------------------------- Pockets' menus, drawn by the UI and shown inside the phone
  drawBig(body) { const ui = this.g.ui, real = ui.el.phone, tmp = document.createElement('div'); ui.el.phone = tmp; ui.phoneTab = PHONE_BIG[this.app]; ui.sel = this.sel;
    try { ui.renderPhone(); } catch (e) { console.warn('phone app', e); } finally { ui.el.phone = real; }
    const src = tmp.querySelector('.body'), box = this.E('div', 'bigapp'); box.innerHTML = src ? src.innerHTML : ''; body.appendChild(box);          // the game's own menu markup (the same the old menu showed)
    this.bigN = box.querySelectorAll('.row').length; if (this.sel >= this.bigN && this.bigN) { this.sel = this.bigN - 1; return this.render(); } const s = box.querySelector('.row.sel'); if (s) s.scrollIntoView({ block: 'nearest' }); }
  bigAct(act, arg) { const g = this.g, ui = g.ui; try { ui.action(act, arg); } catch (e) { console.warn('phone action', e); } if (!this.open) return;
    const id = Object.keys(PHONE_BIG).find(k => PHONE_BIG[k] === ui.phoneTab); if (id && id !== this.app) { this.app = id; this.sel = 0; } if (g.mode !== 'play') { this.close(); return; } this.render(); }
  // ---------------------------------------------------------------- drawing
  E(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  render() { if (!this.open) return; const g = this.g, body = this.q('.body'), ttl = this.q('.ttl'), foot = this.q('.foot'); body.textContent = ''; ttl.textContent = ''; foot.textContent = '';
    this.q('.clk').textContent = this.clock();
    if (this.call) { this.drawCall(body); return; }
    if (!this.app) { const PP = this.perPage(), apps = this.apps(), pages = Math.ceil(apps.length / PP), gr = this.E('div', 'grid'); gr.style.setProperty('--cols', this.gridC()); if (this.page >= pages) this.page = Math.max(0, pages - 1); ttl.appendChild(this.E('span', '', this.greeting()));
      apps.slice(this.page * PP, this.page * PP + PP).forEach((a, i) => { const d = this.E('div', 'app' + (i === this.sel ? ' sel' : '')); d.dataset.i = i; const ic = this.E('div', 'ic', a[1]); ic.style.background = a[3]; d.appendChild(ic); d.appendChild(this.E('span', '', a[2]));
        const n = this.badgeFor(a[0]); if (n) d.appendChild(this.E('span', 'bd', String(n))); gr.appendChild(d); }); body.appendChild(gr);
      const dots = this.E('div', 'dots'); for (let i = 0; i < pages; i++) { const d = this.E('i', i === this.page ? 'on' : ''); d.dataset.pg = i; dots.appendChild(d); } body.appendChild(dots);
      foot.textContent = 'arrows + Enter · Backspace back · Tab close'; return; }
    const a = PHONE_APPS.find(q => q[0] === this.app), bk = this.E('span', 'bk', '‹'); bk.dataset.b = 'back'; ttl.appendChild(bk); ttl.appendChild(this.E('span', '', this.title() || (a ? a[2] : this.app)));
    if (PHONE_BIG[this.app]) { this.drawBig(body); foot.textContent = '↑↓ choose · Enter or click: select · Backspace: back'; return; }
    if (this.app === 'snake') { this.drawSnake(body); foot.textContent = 'arrows steer · Enter restart · Backspace quit'; return; }
    if (this.app === 'dialer') { this.drawDialer(body); foot.textContent = 'type digits · Enter call · 911 · 1-999-...'; return; }
    if (this.app === 'gallery' && this.sub == null) { this.drawGallery(body); foot.textContent = 'arrows pick · Enter open'; return; }
    if (this.app === 'stocks' && this.sub) { const cv = this.E('canvas'); cv.width = 216; cv.height = 90; body.appendChild(cv); this.spark(cv, this.sub); }
    if (this.app === 'gallery' && this.sub != null) { const im = this.E('img'); im.src = this.photos[this.sub] || ''; im.style.cssText = 'width:100%;border-radius:10px;margin-bottom:6px'; body.appendChild(im); }
    const rows = this.rows(); if (this.sel >= rows.length) this.sel = Math.max(0, rows.length - 1);
    rows.forEach((r, i) => { const d = this.E('div', 'row' + (i === this.sel ? ' sel' : '') + (r.dim ? ' dim' : '') + (r.unread ? ' unread' : '')); d.dataset.i = i; if (r.img && r.big) { d.classList.add('pic'); const im = this.E('img', 'bigpic'); im.src = r.img; d.appendChild(im); body.appendChild(d); return; } if (r.img) { const im = this.E('img', 'th'); im.src = r.img; d.appendChild(im); } else if (r.i) d.appendChild(this.E('span', 'ri', r.i));
      const tx = this.E('div', 'tx'); tx.appendChild(this.E('div', 't', r.t)); if (r.s) tx.appendChild(this.E('div', 's', r.s)); d.appendChild(tx); if (r.r != null) { const rr = this.E('span', 'r ' + (r.rc || ''), r.r); d.appendChild(rr); } body.appendChild(d); });
    if (!rows.length) body.appendChild(this.E('div', 'foot', 'Nothing here yet.'));
    const s = body.querySelector('.row.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
    foot.textContent = this.footFor(); }
  clock() { const t = this.g.dayTime * 24, h = Math.floor(t), m = Math.floor((t - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
  greeting() { const h = this.g.dayTime * 24; return h < 5 ? 'Late night' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }
  badgeFor(id) { if (id === 'messages') return this.unread(); if (id === 'social' && this.g.social) return this.g.social.unseen; if (id === 'exports' && this.expReady()) return '!'; return 0; }
  unread() { return this.cfg.msgs.filter(m => !m.read).length; }
  title() { if (this.app === 'messages' && this.sub != null) { const m = this.cfg.msgs[this.sub]; return m ? m.from : ''; } if (this.app === 'stocks' && this.sub) { const s = PHONE_STOCKS.find(q => q[0] === this.sub); return s ? s[1] : ''; } return ''; }
  footFor() { return { contacts: 'Enter: call', messages: this.sub != null ? '' : 'Enter: read', stocks: this.sub ? '' : 'Prices move every few seconds', gps: 'Enter: set waypoint', trackify: 'Enter: set waypoint', radio: 'Headphones keep it playing on foot', exports: 'Deliver to Gus\'s Garage 🔧 · damage lowers the price' }[this.app] || ''; }
  money(n) { return this.g.systems.money(n); }

  // ---------------------------------------------------------------- app screens (rows are rebuilt on every draw, so they stay live)
  rows() { const g = this.g, S = g.systems, p = g.player, F = g.features, R = [];
    switch (this.app) {
      case 'contacts': { for (const c of this.contacts()) R.push({ i: c.icon, t: c.name, s: c.blurb + ' · ' + c.num, act: () => this.dialOut(c) });
        if (g.online && g.online.plus) for (const r of g.online.plus.remotes()) R.push({ i: '📡', t: r.name(), s: 'online player · ring them', act: () => this.netRing(r) }); break; }
      case 'messages': { if (this.sub != null) { const m = this.cfg.msgs[this.sub]; if (m) { m.read = true; R.push({ t: m.body, s: this.ago(m.t) }); if (m.wp) R.push({ i: '📍', t: 'Set GPS to the spot', act: () => this.setWp(m.wp[0], m.wp[1], m.from) }); R.push({ i: '🗑', t: 'Delete', act: () => { this.cfg.msgs.splice(this.sub, 1); this.back(); } }); } break; }
        const L = this.cfg.msgs.map((m, i) => [m, i]).reverse(); for (const [m, i] of L) R.push({ i: m.from === 'Mom' ? '👩' : '💬', t: m.from, s: m.body.slice(0, 44) + (m.body.length > 44 ? '…' : ''), unread: !m.read, act: () => { m.read = true; this.go('messages', i); } });
        if (L.length) R.push({ i: '🧹', t: 'Mark all read', act: () => this.cfg.msgs.forEach(m => m.read = true) }); break; }
      case 'gps': { const P = p.pos, near = (pts, lab, ic) => { let b = null, bd = 1e9; for (const q of pts) { const d = Math.hypot(q.x - P[0], q.z - P[2]); if (d < bd) { bd = d; b = q; } } if (b) R.push({ i: ic, t: lab, s: (b.title || b.name || '') + '', r: this.dist(bd), act: () => this.setWp(b.x, b.z, lab) }); };
        const pts = k => g.W.points.filter(q => q.type === k); near(pts('bank'), 'Nearest bank', '🏦'); near(pts('shop'), 'Nearest shop', '🏪'); near(pts('market'), 'Nearest fence', '🦝'); near(pts('laundromat'), 'Laundromat', '🧺'); near(pts('reef'), 'Coral reef', '🐠'); near(pts('park'), 'Park or promenade', '🌳');
        near(S.bases.filter(b => b.owned).length ? S.bases.filter(b => b.owned) : S.bases, 'Nearest hideout', '⌂'); near([this.garage()].filter(Boolean), 'Gus\'s Garage', '🔧');
        if (typeof AIRFIELD !== 'undefined') near([{ x: AIRFIELD.x, z: AIRFIELD.z, name: 'Port Mango Airfield' }], 'Airfield', '✈'); if (F && F.groomer) near([F.groomer], 'Groomer', '✂');
        const m = g.missions.active; if (m && m.marker) R.push({ i: '★', t: 'Current job', s: m.title, act: () => this.setWp(m.marker[0], m.marker[1], m.title) });
        if (g.waypoint) R.push({ i: '✖', t: 'Clear waypoint', act: () => { g.waypoint = null; g.ui.toast('Waypoint cleared'); } }); break; }
      case 'trackify': { const P = p.pos, s = F ? F.state : {}, add = (list, lab, ic) => { let b = null, bd = 1e9; for (const q of list) { const d = Math.hypot(q.x - P[0], q.z - P[2]); if (d < bd) { bd = d; b = q; } } R.push(b ? { i: ic, t: lab, s: `${b.name || b.title || ''} · ${list.length} left`, r: this.dist(bd) + ' ' + this.arrow(b.x, b.z), act: () => this.setWp(b.x, b.z, lab) } : { i: ic, t: lab, s: 'all found!', r: '✔', dim: true }); };
        if (F) { add((F.ramps || []).filter(r => !s.stunts[r.id]), 'Stunt jumps', '⤴'); add((F.tags || []).filter(t => !s.tags[t.id]).map(t => ({ x: t.x, z: t.z, name: 'graffiti spot' })), 'Graffiti spots', '🎨'); add((F.biz || []).filter(b => !s.owned[b.id]), 'Businesses for sale', '💼'); add((F.trials || []).map(T => ({ x: T.start[0], z: T.start[1], name: T.name })), 'Time trials', '⚑'); add((F.zips || []).map(z => ({ x: z.A[0], z: z.A[2], name: z.name })), 'Ziplines', '⇘'); }
        if (g.wild && g.W.wildPOI) add(g.W.wildPOI.filter(q => !(g.wild.state.seen || {})[q.id]), 'Undiscovered places', '🗺'); add(g.W.points.filter(q => q.reveals && !q.synced).map(q => ({ x: q.x, z: q.z, name: q.name })), 'Viewpoints', '◆'); break; }
      case 'stocks': { if (this.sub) { const k = this.sub, px = this.cfg.px[k], own = this.cfg.own[k] || 0, h = this.cfg.hist[k], ch = (px / (h[Math.max(0, h.length - 10)] || px) - 1) * 100;
          R.push({ t: `${this.money2(px)} a share`, s: `${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(1)}% lately · you own ${own}`, r: own ? this.money(own * px) : '' });
          const buy = n => { n = Math.min(n, Math.floor(S.cash / px)); if (n < 1) { g.ui.toast('Not enough cash.'); g.audio.play('fail'); return; } S.cash -= Math.round(n * px); this.cfg.own[k] = own + n; this.log(-Math.round(n * px), `bought ${n} ${k}`); g.audio.play('cash'); this.save(); };
          R.push({ i: '🟢', t: 'Buy 1', r: this.money(px), act: () => buy(1) }, { i: '🟢', t: 'Buy 10', r: this.money(px * 10), act: () => buy(10) }, { i: '🟢', t: 'Buy max', r: String(Math.floor(S.cash / px)), act: () => buy(1e6) });
          if (own) R.push({ i: '🔴', t: `Sell all ${own}`, r: this.money(own * px), act: () => { const v = Math.round(own * px); S.cash += v; this.cfg.own[k] = 0; this.log(v, `sold ${own} ${k}`); g.audio.play('cash'); g.ui.toast(`Sold ${own} ${k} for ${this.money(v)}`); this.save(); } }); break; }
        let worth = 0; for (const [k, nm] of PHONE_STOCKS) { const px = this.cfg.px[k], h = this.cfg.hist[k], ch = (px / (h[Math.max(0, h.length - 10)] || px) - 1) * 100, own = this.cfg.own[k] || 0; worth += own * px;
          R.push({ t: `${k} · ${this.money2(px)}`, s: nm + (own ? ` · own ${own}` : ''), r: `${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%`, rc: ch >= 0 ? 'up' : 'dn', act: () => this.go('stocks', k) }); }
        R.unshift({ i: '💼', t: 'Portfolio', s: 'cash ' + this.money(S.cash), r: this.money(worth) }); break; }
      case 'bank': { let worth = 0; for (const [k] of PHONE_STOCKS) worth += (this.cfg.own[k] || 0) * this.cfg.px[k];
        R.push({ i: '💵', t: 'Cash', r: this.money(S.cash) }, { i: '📈', t: 'Shares (BANQ)', r: this.money(worth) }, { i: '🏆', t: 'Earned all-time', r: this.money(S.totalEarned || 0) });
        if (S.marked) R.push({ i: '🧺', t: 'Marked bills (launder them)', r: this.money(S.marked) });
        for (const l of this.cfg.ledger.slice().reverse().slice(0, 25)) R.push({ t: l.w || '—', s: this.ago(l.t), r: (l.n >= 0 ? '+' : '−') + this.money(Math.abs(l.n)), rc: l.n >= 0 ? 'up' : 'dn' }); break; }
      case 'radio': { const st = typeof STATIONS !== 'undefined' ? STATIONS : []; st.forEach((q, i) => R.push({ i: i === (F && F.radio) ? '🔊' : '📻', t: q.name, act: () => { if (!F) return; if (!p.vehicle && i && !this.cfg.headphones) { this.cfg.headphones = true; g.ui.toast('🎧 Headphones on'); } F.headphones = !!this.cfg.headphones; F.setRadio(i); this.save(); } }));
        R.push({ i: '🎧', t: 'Headphones on foot', r: this.cfg.headphones ? 'ON' : 'OFF', act: () => { this.cfg.headphones = !this.cfg.headphones; if (F) F.headphones = this.cfg.headphones; if (!this.cfg.headphones && !p.vehicle && F) F.setRadio(0, true); this.save(); } }); break; }
      case 'weather': { const w = F && F.weather; if (w) { const ic = { clear: '☀', cloudy: '☁', rain: '🌧', storm: '⛈' }[w.kind] || '⛅', h = g.dayTime * 24, tc = Math.round((w.kind === 'clear' ? 27 : w.kind === 'cloudy' ? 23 : 19) + Math.sin((h - 9) / 24 * 6.28) * 4);
          R.push({ i: ic, t: `${w.kind[0].toUpperCase() + w.kind.slice(1)} · ${tc}°C`, s: 'Port Mango right now' }, { i: '⏱', t: 'Next change', r: `~${Math.max(1, Math.round(w.next / 60))} min` });
          for (const k of ['clear', 'cloudy', 'rain', 'storm']) R.push({ i: { clear: '☀', cloudy: '☁', rain: '🌧', storm: '⛈' }[k], t: `Order ${k === 'clear' ? 'sunshine' : k}`, r: '$300', dim: w.kind === k, act: () => { if (w.kind === k) return; if (S.cash < 300) { g.ui.toast('Not enough cash.'); return; } S.cash -= 300; this.log(-300, 'weather order: ' + k); F.setWeather(k); } }); } break; }
      case 'settings': { const c = this.cfg; R.push({ i: '🖼', t: 'Wallpaper', r: PHONE_WALLS[c.wall % PHONE_WALLS.length][0], act: () => { c.wall = (c.wall + 1) % PHONE_WALLS.length; this.applyLook(); this.save(); } },
          { i: '🎨', t: 'Phone colour', r: PHONE_SKINS[c.skin % PHONE_SKINS.length][0], act: () => { c.skin = (c.skin + 1) % PHONE_SKINS.length; this.applyLook(); this.save(); } },
          { i: '🔔', t: 'Ringtone', r: PHONE_RINGS[c.ring % PHONE_RINGS.length][0], act: () => { c.ring = (c.ring + 1) % PHONE_RINGS.length; this.ringTone(); this.save(); } },
          { i: '🌙', t: 'Do not disturb', s: 'no calls or texts', r: c.dnd ? 'ON' : 'OFF', act: () => { c.dnd = !c.dnd; this.save(); } }, { i: '💡', t: 'Tips by text', r: c.tips ? 'ON' : 'OFF', act: () => { c.tips = !c.tips; this.save(); } },
          { i: '🔍', t: 'Big phone', r: c.big ? 'ON' : 'OFF', act: () => { c.big = !c.big; this.applyLook(); this.save(); } }, { i: '🗑', t: 'Delete all messages', act: () => { c.msgs = []; this.save(); } }); break; }
      case 'exports': { const G = this.garage(), E = this.cfg.exp; R.push({ i: '🔧', t: 'Gus\'s Garage', s: 'deliver here', r: G ? this.dist(Math.hypot(G.x - p.pos[0], G.z - p.pos[2])) : '', act: () => G && this.setWp(G.x, G.z, 'Gus\'s Garage') });
        for (const e of E.list) { const sp = VEH[e.k]; R.push({ i: e.done ? '✔' : '🚗', t: sp ? sp.name : e.k, s: e.done ? 'delivered' : (this.nearestOf(e.k) || 'find one'), r: this.money(e.pay), dim: e.done, act: () => { const v = this.nearestVeh(e.k); if (v) this.setWp(v.pos[0], v.pos[2], sp.name); else g.ui.toast('None parked nearby. Keep an eye on traffic.'); } }); }
        R.push({ i: '📦', t: 'Cars delivered', r: String(this.cfg.expDone || 0) }); break; }
      case 'gallery': { if (this.sub != null) { R.push({ i: '🗑', t: 'Delete photo', act: () => { this.photos.splice(this.sub, 1); this.savePhotos(); this.back(); } }); } break; }
    }
    return R; }
  dist(d) { return d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km'; }
  money2(n) { return '$' + n.toFixed(2); }
  arrow(x, z) { const p = this.g.player, cam = this.g.cam, a = Math.atan2(x - p.pos[0], z - p.pos[2]), yaw = cam && cam.yaw != null ? cam.yaw : p.yaw; const r = ((a - yaw) / (Math.PI * 2) * 8 + 8.5) % 8 | 0; return ['↑', '↖', '←', '↙', '↓', '↘', '→', '↗'][r] || '•'; }
  ago(t) { const s = Math.max(0, (Date.now() - t) / 1000); return s < 60 ? 'just now' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago'; }
  setWp(x, z, lab) { this.g.waypoint = [x, z]; this.g.ui.toast('📍 GPS: ' + lab, 2.5); }
  log(n, w) { this.cfg.ledger.push({ n: Math.round(n), w, t: Date.now() }); if (this.cfg.ledger.length > 40) this.cfg.ledger.shift(); }

  // ---------------------------------------------------------------- contacts and calls
  contacts() { return [
    { id: 'mom', name: 'Mom', icon: '👩', num: '555-0001', blurb: 'she worries', act: () => { const p = this.g.player; p.hp = Math.min(100, p.hp + 10); return ['Eat something, sweetie. I\'m so proud of you. Mostly.', 'Are you wearing the sweater I knitted?', 'Your father says hi. He\'s up a tree again.', 'Don\'t let those Animal Control people catch you, okay?'][Math.floor(Math.random() * 4)]; } },
    { id: 'gus', name: 'Gus · Grease Monkey Garage', icon: '🔧', num: '555-0142', blurb: 'delivers your car · $150', act: () => this.deliverCar() },
    { id: 'cab', name: 'Banana Cabs', icon: '🚕', num: '555-0101', blurb: 'ride to your waypoint', act: () => this.taxi() },
    { id: 'lou', name: 'Lawyer Lou', icon: '⚖️', num: '555-0177', blurb: 'makes heat go away', act: () => this.lawyer() },
    { id: 'doc', name: 'Doc Chimp', icon: '🩺', num: '555-0110', blurb: 'patches you up · $80', act: () => this.doctor() },
    { id: 'pizza', name: 'Pizza Pal', icon: '🍕', num: '555-0199', blurb: 'hot pizza · $15', act: () => this.pizza() },
    { id: 'air', name: 'Gorilla Air', icon: '🚁', num: '555-0133', blurb: 'helicopter drop · $600', act: () => this.deliverAir() },
    { id: 'coco', name: 'Captain Coco', icon: '⛵', num: '555-0166', blurb: 'boat or sub at the water · $250', act: () => this.deliverBoat() },
    { id: 'dupree', name: 'Bandit Dupree', icon: '🦝', num: '555-0123', blurb: 'Trash Panda tips', act: () => this.tip() },
    { id: 'bongo', name: 'Bongo the Bartender', icon: '🍹', num: '555-0188', blurb: 'parties after dark', act: () => this.party() },
    { id: '911', name: 'Animal Control (911)', icon: '🚨', num: '911', blurb: 'prank call?', act: () => this.prank() }]; }
  cooldown(id, s) { const now = this.g.time, t = this.cool[id] || -1e9; if (now - t < s) return Math.ceil(s - (now - t)); this.cool[id] = now; return 0; }
  pay(n, why) { const S = this.g.systems; if (S.cash < n) { this.g.audio.play('fail'); return false; } S.cash -= n; this.log(-n, why); return true; }
  dialOut(c) { this.call = { c, st: 'out', t: 0, nr: 0 }; this.render(); }
  answer(ok) { const C = this.call; if (!C) return; if (C.st === 'in') { if (ok) { C.st = 'talk'; C.t = 0; C.line = C.net ? this.netAnswer(C) : (C.fn ? C.fn() : C.line); this.render(); } else { if (!C.net) this.text(C.c.name, 'Missed call. ' + (C.line || '')); this.endCall(); } return; } if (!ok || C.st === 'talk' || C.st === 'end') this.endCall(); }
  endCall() { this.call = null; if (this.wasClosed) { this.wasClosed = false; this.close(); } else this.render(); }
  ringIn(c, line, fn, net) { if (this.call || this.cfg.dnd) return false; this.call = { c, st: 'in', t: 0, nr: 0, line, fn, net }; if (!this.open) { this.wasClosed = true; this.show(); } else this.render(); return true; }
  drawCall(body) { const C = this.call, w = this.E('div', 'callscr'), av = this.E('div', 'av' + (C.st === 'in' || C.st === 'out' ? ' ring' : ''), C.c.icon || '👤'); w.appendChild(av); w.appendChild(this.E('div', '', C.c.name)).style.cssText = 'font-size:18px;font-weight:800';
    const st = C.st === 'in' ? 'incoming call…' : C.st === 'out' ? 'calling ' + (C.c.num || '') + '…' : '0:' + String(Math.floor(C.t)).padStart(2, '0'); w.appendChild(this.E('div', '', st)).style.opacity = '.75';
    if (C.st === 'talk' && C.line) { const l = this.E('div', '', '“' + C.line + '”'); l.style.cssText = 'background:#000a;border-radius:12px;padding:8px 10px;font-size:12.5px;line-height:1.35'; w.appendChild(l); }
    const b = this.E('div'); if (C.st === 'in') { const a = this.E('span', 'cbtn ok', 'Answer ⏎'); a.dataset.b = 'answer'; const d = this.E('span', 'cbtn no', 'Decline ⌫'); d.dataset.b = 'decline'; b.appendChild(a); b.appendChild(d); } else { const h = this.E('span', 'cbtn no', 'Hang up ⌫'); h.dataset.b = 'hang'; b.appendChild(h); } w.appendChild(b); body.appendChild(w); }
  updateCall(dt) { const C = this.call; if (!C) return; C.t += dt; const g = this.g;
    if (C.st === 'out') { if (C.t > C.nr) { C.nr += 1.4; g.audio.tone(425, 0.45, 'sine', 0.05); } if (C.t > 1.6) { C.st = 'talk'; C.t = 0; let line = ''; try { line = C.c.act ? C.c.act() : ''; } catch (e) { console.warn('phone call', e); line = '...the line went dead.'; } C.line = line || '...'; g.audio.tone(880, 0.06, 'sine', 0.05); } this.liveT = 1; }
    else if (C.st === 'in') { if (C.t > C.nr) { C.nr += 1.8; this.ringTone(); } if (C.t > 12) { if (!C.net) this.text(C.c.name, 'Missed call. ' + (C.line || '')); this.endCall(); return; } }
    else if (C.st === 'talk') { if (C.t > 4.5 + (C.line || '').length * 0.03) this.endCall(); }
    if (Math.floor(C.t) !== Math.floor(C.t - dt)) this.render(); }
  ringTone() { const A = this.g.audio, R = PHONE_RINGS[this.cfg.ring % PHONE_RINGS.length][1]; let t = 0; for (const [f, d] of R) { if (f) setTimeout(() => A.tone(f, d * 0.9, 'triangle', 0.09), t * 1000); t += d; } this.badge.classList.add('ring'); setTimeout(() => this.badge.classList.remove('ring'), 900); }

  // what each contact actually does
  roadSpot(minD, maxD) { const g = this.g, p = g.player, J = g.vehicles.J || []; let best = null, bd = 1e9; const want = (minD + maxD) / 2;
    for (const j of J) { const d = Math.hypot(j[0] - p.pos[0], j[1] - p.pos[2]); if (d < minD || d > maxD) continue; const e = Math.abs(d - want); if (e < bd) { bd = e; best = j; } } return best ? [best[0] + 3.5, best[1] + 3.5] : null; }
  openSpot(dist) { const g = this.g, p = g.player, W = g.W; for (let k = 0; k < 16; k++) { const a = p.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = p.pos[0] + Math.sin(a) * dist, z = p.pos[2] + Math.cos(a) * dist, h = terrainH(x, z);
      if (h < W.waterLevelAt(x, z) + 0.3) continue; const gy = W.groundAt(x, z, h + 40, 0, []).y; if (gy - h < 0.6 || k > 10) return [x, gy, z]; } return null; }
  waterSpot() { const g = this.g, p = g.player, W = g.W; for (let r = 20; r <= 220; r += 20) for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, x = p.pos[0] + Math.sin(a) * r, z = p.pos[2] + Math.cos(a) * r; if (terrainH(x, z) < W.waterLevelAt(x, z) - 1.6) return [x, W.waterLevelAt(x, z), z]; } return null; }
  spawn(kind, x, y, z, yaw) { const g = this.g, sp = VEH[kind]; if (!sp) return null; const gy = y != null ? y : g.W.groundAt(x, z, terrainH(x, z) + 30, 0, []).y; const v = new Vehicle(g, sp.aid || 'car_' + kind, kind, [x, gy + 0.08, z], yaw || 0, sp.paint ? null : [0.95, 0.75, 0.12, 0]);
    v.parked = true; v.locked = false; v.delivered = true; g.vehicles.list.push(v); this.dropped = { v, t: 0 }; return v; }
  indoors() { const g = this.g; return g.interiors && g.interiors.inside; }
  deliverCar() { const g = this.g; if (this.indoors()) return 'You\'re inside somewhere. Step out and call me back.'; const w = this.cooldown('gus', 25); if (w) return `I'm on it, give me ${w} seconds.`;
    const s = this.roadSpot(18, 90); if (!s) { delete this.cool.gus; return 'No road I can reach from there, pal. Get closer to town.'; } if (!this.pay(150, 'Gus car drop-off')) { delete this.cool.gus; return 'Delivery\'s $150. You\'re short.'; }
    const k = VEH[this.cfg.lastCar] && !VEH[this.cfg.lastCar].fly && !VEH[this.cfg.lastCar].sub && !VEH[this.cfg.lastCar].boat ? this.cfg.lastCar : 'sports', v = this.spawn(k, s[0], null, s[1], Math.atan2(g.player.pos[0] - s[0], g.player.pos[2] - s[1]));
    if (v) this.setWp(s[0], s[1], 'your ' + VEH[k].name); return `Your ${VEH[k].name} is parked on the road nearby. It's on your GPS. Don't scratch it.`; }
  deliverAir() { const g = this.g; if (this.indoors()) return 'Can\'t land a chopper indoors. Go outside.'; const w = this.cooldown('air', 40); if (w) return `Pilot's still in the air. ${w} seconds.`; const s = this.openSpot(26);
    if (!s) { delete this.cool.air; return 'No clear spot to land near you.'; } if (!this.pay(600, 'Gorilla Air drop')) { delete this.cool.air; return 'That\'s $600, sir. Cash only.'; } this.spawn('heli', s[0], s[1], s[2], g.player.yaw); this.setWp(s[0], s[2], 'your Bananacopter'); return 'Bananacopter delivered right behind you. Space to climb, C to drop. Fly safe!'; }
  deliverBoat() { const g = this.g; const w = this.cooldown('coco', 30); if (w) return `Still rigging the last one. ${w} seconds, matey.`; const s = this.waterSpot(); if (!s) { delete this.cool.coco; return 'No water near you, landlubber. Head for the coast.'; }
    const v = g.player.vehicle, k = v && v.spec.boat ? 'sub' : 'speedboat'; if (!this.pay(250, 'Captain Coco boat')) { delete this.cool.coco; return 'Two hundred and fifty, matey. You\'re short.'; } this.spawn(k, s[0], s[1], s[2], 0); this.setWp(s[0], s[2], 'your ' + VEH[k].name); return `A ${VEH[k].name} is waiting at the water. ${k === 'speedboat' ? 'Call again from the boat for a sub!' : 'Space up, C down. Arrr.'}`; }
  taxi() { const g = this.g, wp = g.waypoint, S = g.systems; if ((S.captureLevel || 0) > 0) return 'Not with Animal Control on your tail, pal. Lose them first.'; if (!wp) return 'Where to? Set a waypoint on the map (M, click) and call back.'; if (this.indoors()) return 'We pick up outside, buddy.';
    const d = Math.hypot(wp[0] - g.player.pos[0], wp[1] - g.player.pos[2]), fare = Math.round(20 + d * 0.04); if (d < 60) return 'That\'s walking distance, pal.'; if (!this.pay(fare, 'Banana Cabs fare')) return `Fare's ${this.money(fare)}. Come back with cash.`;
    let x = wp[0], z = wp[1]; const J = g.vehicles.J || []; let best = null, bd = 140; for (const j of J) { const e = Math.hypot(j[0] - x, j[1] - z); if (e < bd) { bd = e; best = j; } } if (best) { x = best[0] + 3; z = best[1] + 3; }
    if (terrainH(x, z) < g.W.waterLevelAt(x, z) + 0.2) { S.cash += fare; return 'Can\'t drive into the sea, pal. Pick a spot on land.'; }
    this.fade.classList.add('on'); this.tele = { t: 0.7, x, z, fare }; return `On our way! That'll be ${this.money(fare)}. Sit back...`; }
  lawyer() { const g = this.g, S = g.systems, lvl = S.captureLevel || 0, heat = S.heat || 0; if (lvl === 0 && heat < 8) return 'You\'re clean, kid. Call me when you\'re not.'; const w = this.cooldown('lou', 120); if (w) return `I'm still making calls for you. Give it ${w} seconds.`;
    const fee = 250 + lvl * 300 + Math.round(heat * 3); if (!this.pay(fee, 'Lawyer Lou')) { delete this.cool.lou; return `For this mess? ${this.money(fee)}. Come back when you have it.`; } this.louT = 5; return `${this.money(fee)}, wired. Give me five seconds... I know a guy at Animal Control.`; }
  doctor() { const g = this.g, p = g.player; if (p.hp >= 99) return 'You look fine to me. That\'ll be... nothing. Free advice.'; if (!this.pay(80, 'Doc Chimp')) return '$80, cash. No insurance, no service.'; p.hp = 100; g.audio.play('levelup'); return 'All patched up. Try not to fall off any more buildings.'; }
  pizza() { const g = this.g, p = g.player; if (!this.pay(15, 'Pizza Pal')) return 'Fifteen bucks for the pie, pal.'; p.hp = Math.min(100, p.hp + 40); if (p.addFlow) p.addFlow(10, 'PIZZA'); return 'Banana-pepperoni, extra cheese, delivered! (+40 health)'; }
  tip() { const g = this.g; const banks = g.W.points.filter(q => q.type === 'bank'); const w = this.cooldown('dupree', 60); if (w) return 'I already told you everything. Go do it.'; if (!banks.length) return 'Nothing shiny today.';
    const b = banks[Math.floor(Math.random() * banks.length)]; const bn = b.title || b.name || 'the bank on your GPS'; this.setWp(b.x, b.z, bn); return `${bn}: guard swap is slow tonight. I marked it. Bring me tech, not trouble.`; }
  party() { const g = this.g, F = g.features, h = g.dayTime * 24; if (h > 6 && h < 19) return 'Parties start after dark, pal. Call me tonight.'; const w = this.cooldown('bongo', 180); if (w) return 'The fireworks guy needs a break. Later!'; if (F) F.fireworks = { t: 25, next: 0 }; return 'PARTY! Look up. 🎆'; }
  prank() { const g = this.g, S = g.systems; const w = this.cooldown('911', 90); if (w) return 'This line is busy. (They\'re onto you.)';
    if ((S.captureLevel || 0) > 0 && Math.random() < 0.55) { S.captureLevel = Math.max(0, S.captureLevel - 1); return '"A monkey? Robbing the harbour? On our way!" They believed you. (−1 capture level)'; }
    S.heat = Math.min(100, (S.heat || 0) + 12); return '"We traced this call." Uh oh. (+heat)'; }

  // ---------------------------------------------------------------- online players can ring each other
  netRing(r) { const P = this.g.online.plus, p = this.g.player; if (!P) return; P.send('call', r.peer, Math.round(p.pos[0]), Math.round(p.pos[2])); this.call = { c: { name: r.name(), icon: '📡', num: 'online' }, st: 'out', t: 0, nr: 0, netOut: true }; this.call.c.act = () => `Ringing ${r.name()}... if they answer, you both get each other on GPS.`; this.render(); }
  netCall(r, a) { const x = +a[1], z = +a[2]; if (!isFinite(x) || !isFinite(z)) return; this.ringIn({ name: String(r.name()).slice(0, 24), icon: '📡' }, '', null, { r, x, z }); }
  netAnswer(C) { const P = this.g.online.plus, p = this.g.player; this.setWp(C.net.x, C.net.z, C.c.name); if (P) P.send('callok', C.net.r.peer, Math.round(p.pos[0]), Math.round(p.pos[2])); return `You and ${C.c.name} are on each other's GPS now.`; }
  netOk(r, a) { const x = +a[1], z = +a[2]; if (!isFinite(x) || !isFinite(z)) return; this.setWp(x, z, String(r.name()).slice(0, 24)); this.g.ui.toast(`📞 ${String(r.name()).slice(0, 24)} picked up. They're on your GPS.`, 3); }

  // ---------------------------------------------------------------- texts
  text(from, body, wp) { if (this.cfg.dnd && this.cfg.msgs.length > 1) return; this.cfg.msgs.push({ from, body: String(body), t: Date.now(), read: false, wp }); if (this.cfg.msgs.length > 40) this.cfg.msgs.shift(); if (this.g.started) { this.g.audio.tone(1568, 0.07, 'sine', 0.06); setTimeout(() => this.g.audio.tone(2093, 0.09, 'sine', 0.06), 90); this.g.ui.toast(`💬 ${from}: ${String(body).slice(0, 60)}${body.length > 60 ? '…' : ''}`, 3.5); } this.save(); if (this.open) this.render(); }

  // ---------------------------------------------------------------- dialer + cheats
  drawDialer(body) { body.appendChild(this.E('div', 'disp', this.dial ? this.fmtNum(this.dial) : ' ')); const k = this.E('div', 'keys');
    for (const [d, s] of [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['⌫', ''], ['0', ''], ['📞', '']]) { const b = this.E('div', 'key', d); if (s) b.appendChild(this.E('small', '', s)); b.dataset.b = d === '⌫' ? 'keyX' : d === '📞' ? 'dial' : 'key' + d; if (d === '📞') b.style.background = '#21b35a'; k.appendChild(b); } body.appendChild(k); }
  fmtNum(s) { return s.length > 7 && s.startsWith('1999') ? '1-999-' + s.slice(4) : s.length > 3 && s.length <= 7 ? s.slice(0, 3) + '-' + s.slice(3) : s; }
  dialKey(d) { if (d === 'X') this.dial = this.dial.slice(0, -1); else if (this.dial.length < 16) { this.dial += d; this.g.audio.tone(697 + (+d) * 40, 0.08, 'sine', 0.05); } this.render(); }
  dialCall() { const g = this.g, n = this.dial.replace(/\D/g, ''); if (!n) return; this.dial = '';
    const c = this.contacts().find(q => q.num.replace(/\D/g, '') === n); if (c) { this.dialOut(c); return; }
    if (n.startsWith('1999')) { const w = n.slice(4), F = g.features; const hit = PHONE_CHEATS.find(k => PHONE_T9(k) === w); if (hit && F) { for (const ch of hit) F.cheatKey(ch); this.render(); return; }
      const P = g.player, ex = { [PHONE_T9('COMET')]: ['COMET', 'sports'], [PHONE_T9('BUZZOFF')]: ['BUZZOFF', 'heli'], [PHONE_T9('SPLASH')]: ['SPLASH', 'speedboat'], [PHONE_T9('MONSTER')]: ['MONSTER', 'monster'], [PHONE_T9('KART')]: ['KART', 'kart'] }[w];
      if (ex) { if (this.indoors()) { g.ui.toast('Go outside first.'); return; } let s = ex[1] === 'speedboat' ? this.waterSpot() : this.openSpot(ex[1] === 'heli' ? 18 : 8); if (!s) { g.ui.toast('No room here.'); return; } this.spawn(ex[1], s[0], s[1], s[2], P.yaw); g.ui.toast(`CHEAT · ${ex[0]}: ${VEH[ex[1]].name} spawned`, 3); g.audio.play('levelup'); if (F) F.ach('cheat'); this.render(); return; } }
    this.call = { c: { name: this.fmtNum(n), icon: '☎️', num: '', act: () => ['The number you have dialled is not in service.', 'Hello? ...Hello? *click*', 'You\'ve reached the voicemail of a banana. Please leave a peel.'][Math.floor(Math.random() * 3)] }, st: 'out', t: 0, nr: 0 }; this.render(); }

  // ---------------------------------------------------------------- Peel Snake (a little phone game)
  snakeNew() { this.sn = { b: [[6, 8], [5, 8], [4, 8]], d: [1, 0], nd: [1, 0], f: [10, 8], t: 0, sp: 0.16, sc: 0, over: false }; }
  snakeKey(c) { const S = this.sn; if (!S) return false; const m = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }[c];
    if (m) { if (m[0] !== -S.d[0] || m[1] !== -S.d[1]) S.nd = m; return true; } if (c === 'Enter' || c === 'NumpadEnter') { if (S.over) this.snakeNew(); return true; } return false; }
  snakeTick(dt) { const S = this.sn; if (!S || S.over) return; S.t += dt; if (S.t < S.sp) return; S.t = 0; S.d = S.nd; const h = [S.b[0][0] + S.d[0], S.b[0][1] + S.d[1]];
    if (h[0] < 0 || h[1] < 0 || h[0] >= 15 || h[1] >= 17 || S.b.some(q => q[0] === h[0] && q[1] === h[1])) { S.over = true; this.g.audio.play('fail'); if (S.sc > this.cfg.snakeBest) { this.cfg.snakeBest = S.sc; this.save(); this.g.ui.toast('🐍 New Peel Snake best: ' + S.sc); } this.render(); return; }
    S.b.unshift(h); if (h[0] === S.f[0] && h[1] === S.f[1]) { S.sc++; S.sp = Math.max(0.065, S.sp * 0.95); this.g.audio.tone(990 + S.sc * 20, 0.05, 'square', 0.04); for (let k = 0; k < 50; k++) { S.f = [Math.floor(Math.random() * 15), Math.floor(Math.random() * 17)]; if (!S.b.some(q => q[0] === S.f[0] && q[1] === S.f[1])) break; } } else S.b.pop();
    this.drawSnakeCanvas(); }
  drawSnake(body) { const h = this.E('div', 'snakehud'); h.appendChild(this.E('span', '', '🍌 ' + (this.sn ? this.sn.sc : 0))); h.appendChild(this.E('span', '', 'best ' + this.cfg.snakeBest)); body.appendChild(h); const cv = this.E('canvas'); cv.width = 210; cv.height = 238; cv.className = 'snk'; body.appendChild(cv); this.drawSnakeCanvas(); }
  drawSnakeCanvas() { const cv = this.q('canvas.snk'), S = this.sn; if (!cv || !S) return; const x = cv.getContext('2d'), c = 14; x.fillStyle = '#12301a'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#183d22'; for (let i = 0; i < 15; i++) for (let j = 0; j < 17; j++) if ((i + j) % 2) x.fillRect(i * c, j * c, c, c);
    x.fillStyle = '#ffd21f'; x.beginPath(); x.arc(S.f[0] * c + 7, S.f[1] * c + 7, 5.5, 0.3, Math.PI * 1.3); x.arc(S.f[0] * c + 9, S.f[1] * c + 5, 4, Math.PI * 1.3, 0.3, true); x.fill();
    S.b.forEach((q, i) => { x.fillStyle = i ? (i % 2 ? '#7bd34a' : '#69c23a') : '#a6f06a'; x.fillRect(q[0] * c + 1, q[1] * c + 1, c - 2, c - 2); }); const hd = S.b[0]; x.fillStyle = '#000'; x.fillRect(hd[0] * c + 4, hd[1] * c + 4, 2, 2); x.fillRect(hd[0] * c + 8, hd[1] * c + 4, 2, 2);
    const hud = this.q('.snakehud span'); if (hud) hud.textContent = '🍌 ' + S.sc;
    if (S.over) { x.fillStyle = '#000b'; x.fillRect(0, 90, cv.width, 60); x.fillStyle = '#fff'; x.font = 'bold 18px system-ui'; x.textAlign = 'center'; x.fillText('GAME OVER · ' + S.sc, 105, 118); x.font = '12px system-ui'; x.fillText('Enter to play again', 105, 138); } }

  // ---------------------------------------------------------------- gallery
  addPhoto(url) { this.photos.unshift(url); if (this.photos.length > 12) this.photos.length = 12; this.savePhotos(); }
  savePhotos() { for (let n = this.photos.length; n >= 0; n--) { try { localStorage.setItem('ps-gallery', JSON.stringify(this.photos.slice(0, n))); return; } catch (e) { } } }
  drawGallery(body) { if (!this.photos.length) { body.appendChild(this.E('div', 'foot', 'No photos yet. Open the Camera app (or press P) and press Enter to take one.')); return; } const gl = this.E('div', 'gal');
    this.photos.forEach((u, i) => { const im = this.E('img', i === this.sel ? 'sel' : ''); im.src = u; im.dataset.i = i; gl.appendChild(im); }); body.appendChild(gl); }

  // ---------------------------------------------------------------- BANQ stock market
  spark(cv, k) { const h = this.cfg.hist[k] || [], x = cv.getContext('2d'); x.fillStyle = '#0b1410'; x.fillRect(0, 0, cv.width, cv.height); if (h.length < 2) return; const lo = Math.min(...h), hi = Math.max(...h), r = hi - lo || 1;
    x.strokeStyle = h[h.length - 1] >= h[0] ? '#5dff8f' : '#ff6b6b'; x.lineWidth = 2; x.beginPath(); h.forEach((v, i) => { const X = 6 + i / (h.length - 1) * (cv.width - 12), Y = cv.height - 8 - (v - lo) / r * (cv.height - 16); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.stroke(); }
  stockTick() { for (const [k, , p0, vol] of PHONE_STOCKS) { const px = this.cfg.px[k], im = this.imp[k] || 0, pull = (p0 - px) / p0 * 0.01; let r = (Math.random() - 0.5) * 2 * vol + pull + im * 0.35; this.imp[k] = im * 0.65;
      const n = Math.max(0.5, px * (1 + r)); this.cfg.px[k] = Math.round(n * 100) / 100; const h = this.cfg.hist[k]; h.push(this.cfg.px[k]); if (h.length > 48) h.shift(); } }
  bump(k, v) { this.imp[k] = (this.imp[k] || 0) + v; }
  onEarn(n, why) { this.log(n, why || 'income'); const w = String(why || ''); if (/bank|vault|savings|trust|credit|heist/i.test(w)) this.bump('MBNK', -0.12); if (/ransom|tech|laptop|phone/i.test(w)) this.bump('PNDA', 0.06);
    if (/stunt|drift|race|trial/i.test(w)) this.bump('CCNT', 0.04); if (/fl(y|ight)|air|ring/i.test(w)) this.bump('GAIR', 0.04); if (/floor|officer|escape/i.test(w)) this.bump('NETZ', -0.05); if (/heal|doc/i.test(w)) this.bump('PEEL', 0.03); }

  // ---------------------------------------------------------------- car exports for Gus
  garage() { if (this.gar) return this.gar; const J = this.g.vehicles.J || []; let best = null, bd = 1e9; for (const j of J) { const d = Math.hypot(j[0] + 60, j[1] + 60); if (d < bd) { bd = d; best = j; } } if (!best) return null; this.gar = { x: best[0] + 7, z: best[1] + 7, name: 'Gus\'s Garage' }; return this.gar; }
  newExports() { const pool = PHONE_EXPORTABLE.filter(k => VEH[k]).sort(() => Math.random() - 0.5).slice(0, 3); this.cfg.exp = { list: pool.map(k => ({ k, pay: Math.max(300, Math.round(((VEH[k].value || 1500) * 0.4) / 50) * 50), done: false })) }; }
  expReady() { const v = this.g.player.vehicle; return v && this.cfg.exp.list.some(e => !e.done && e.k === v.kind); }
  nearestVeh(k) { const p = this.g.player; let b = null, bd = 1e9; for (const v of this.g.vehicles.list) if (v.alive && !v.remote && v.kind === k && !v.ac) { const d = Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2]); if (d < bd) { bd = d; b = v; } } return b; }
  nearestOf(k) { const v = this.nearestVeh(k), p = this.g.player; return v ? 'nearest ' + this.dist(Math.hypot(v.pos[0] - p.pos[0], v.pos[2] - p.pos[2])) : ''; }
  updateExports() { const g = this.g, p = g.player, v = p.vehicle, G = this.garage(); if (!v || !G || v.remote) return; const e = this.cfg.exp.list.find(q => !q.done && q.k === v.kind); if (!e) return;
    const d = Math.hypot(v.pos[0] - G.x, v.pos[2] - G.z); if (d > 9) { if (d < 60 && !this.expHint) { this.expHint = true; g.ui.toast(`🔧 Gus wants this ${v.spec.name}! Stop at the garage.`, 3); } return; } if (Math.abs(v.speed || 0) > 3) { g.ui.toast('🔧 Stop the car to hand it over', 1); return; }
    const pay = Math.round(e.pay * Math.max(0.35, 1 - (v.dents || 0) * 0.012) / 10) * 10; e.done = true; this.expHint = false; g.vehicles.exit(); v.alive = false; this.cfg.expDone = (this.cfg.expDone || 0) + 1; g.systems.earn(pay, `export: ${v.spec.name} for Gus`); this.bump('CCNT', 0.03);
    if (this.cfg.exp.list.every(q => q.done)) { g.systems.earn(500, 'Gus\'s full list bonus'); this.newExports(); this.text('Gus', 'Full list! Here\'s a bonus. New list is up in Exports.'); } else this.text('Gus', `Nice ${v.spec.name}. ${pay < e.pay ? 'Bit dented though.' : 'Not a scratch!'} Two more on the list.`); this.save(); }

  // ---------------------------------------------------------------- every frame
  update(dt, input) { const g = this.g, p = g.player, S = g.systems; if (!g.started) return;
    if (p.vehicle && !p.vehicle.remote && p.vehicle.kind && !p.vehicle.ac && !p.vehicle.netGame) { const k = p.vehicle.kind, sp = VEH[k]; if (sp && !sp.fly && !sp.sub && !sp.boat && k !== this.cfg.lastCar) { this.cfg.lastCar = k; } }
    if (g.features) g.features.headphones = !!this.cfg.headphones;
    this.updateCall(dt); if (this.open && this.app === 'snake') this.snakeTick(dt);
    this.stockT -= dt; if (this.stockT <= 0) { this.stockT = 6; const lv = S.captureLevel || 0; if (lv > (this.lastLv || 0)) this.bump('NETZ', 0.04); this.lastLv = lv; this.stockTick(); if (this.open && (this.app === 'stocks' || this.app === 'bank')) this.render(); }
    this.liveT -= dt; if (this.liveT <= 0) { this.liveT = 1; if (this.open && !this.call && this.app && !this.mDown && this.app !== 'snake' && this.app !== 'dialer' && this.app !== 'gallery') { const s = this.q('.body'), y = s.scrollTop; this.render(); s.scrollTop = y; } else if (this.open) this.q('.clk').textContent = this.clock(); }
    if (this.tele) { this.tele.t -= dt; if (this.tele.t <= 0) { const T = this.tele; this.tele = null; if (p.vehicle) g.vehicles.exit(); const y = g.W.groundAt(T.x, T.z, terrainH(T.x, T.z) + 3, 0, []).y; p.pos = [T.x, y + 0.2, T.z]; p.vel = [0, 0, 0]; p.state = 'air'; p.onGround = false; g.cam.snap = true; setTimeout(() => this.fade.classList.remove('on'), 350); g.ui.toast('🚕 You\'ve arrived. Thanks for riding Banana Cabs!', 3); } }
    if (this.louT > 0) { this.louT -= dt; if (this.louT <= 0) { S.captureLevel = 0; S.heat = 0; g.audio.play('levelup'); g.ui.toast('⚖️ Lawyer Lou: "It\'s handled." Animal Control called off.', 3); this.text('Lawyer Lou', 'Done. You were never there. Pleasure doing business.'); } }
    if (this.dropped) { this.dropped.t += dt; if (p.vehicle === this.dropped.v || this.dropped.t > 600) this.dropped = null; }
    this.updateExports();
    // texts and calls arrive by themselves now and then
    if (!this.cfg.dnd) { this.tipT -= dt; if (this.tipT <= 0) { this.tipT = 150 + Math.random() * 140; if (this.cfg.tips) { const seen = this.cfg.seenTips, pool = PHONE_TIPS.map((t, i) => i).filter(i => !seen.includes(i)); if (!pool.length) this.cfg.seenTips = []; else { const i = pool[Math.floor(Math.random() * pool.length)]; seen.push(i); this.text(...PHONE_TIPS[i]); } } }
      if ((S.captureLevel || 0) >= 3 && !this.louTold) { this.louTold = true; this.text('Lawyer Lou', 'Saw you on the news. Call me: 555-0177. I can make this go away.'); } if (!(S.captureLevel > 0)) this.louTold = false;
      this.callT -= dt; if (this.callT <= 0 && g.mode === 'play' && !(S.captureLevel > 0) && !this.indoors()) { this.callT = 420 + Math.random() * 360; const [id, line] = PHONE_CALLS[Math.floor(Math.random() * PHONE_CALLS.length)], c = this.contacts().find(q => q.id === id);
        if (c) this.ringIn(c, line, () => { if (id === 'dupree') { delete this.cool.dupree; return this.tip(); } if (id === 'mom') { p.hp = Math.min(100, p.hp + 10); } return line; }); } }
    const n = this.unread(), bk = (!this.open && (n || this.call) && g.mode === 'play') ? 'on' + n : 'off'; if (bk !== this.bk) { this.bk = bk; this.badge.style.display = bk === 'off' ? 'none' : ''; this.badge.textContent = '📱 Tab'; if (n) this.badge.appendChild(this.E('b', '', String(n))); }
    if (this.open && g.mode !== 'play') this.close(); }
  markers() { const out = [], G = this.garage(); if (G) out.push({ x: G.x, z: G.z, col: '#ff9f43', icon: '🔧', label: 'Gus\'s Garage (car exports)' }); if (this.dropped && this.dropped.v.alive) out.push({ x: this.dropped.v.pos[0], z: this.dropped.v.pos[2], col: '#7dff9a', icon: '🚗', label: 'Your delivery', big: true }); return out; }
}

// ---------------------------------------------------------------- hooks into the rest of the game
(() => {
  const E = Systems.prototype.earn; Systems.prototype.earn = function (n, why) { E.call(this, n, why); const ph = this.g && this.g.phone; if (ph) try { ph.onEarn(n, why); } catch (e) { } };
  const M = UI.prototype.markers; UI.prototype.markers = function () { const out = M.call(this), ph = this.g.phone; if (ph) try { out.push(...ph.markers()); } catch (e) { } return out; };
  const SN = UI.prototype.snapshot; UI.prototype.snapshot = function (...a) { SN.apply(this, a); const ph = this.g.phone; if (!ph) return; try { const c = this.g.canvas, off = document.createElement('canvas'); off.width = 240; off.height = Math.max(1, Math.round(240 * c.height / c.width));
    const x = off.getContext('2d'); x.filter = UI.FILTERS[this.photoFilter] || 'none'; x.drawImage(c, 0, 0, off.width, off.height); ph.addPhoto(off.toDataURL('image/jpeg', 0.72)); } catch (e) { } };
  if (typeof OnlinePlus !== 'undefined') { const H = OnlinePlus.prototype.handle; OnlinePlus.prototype.handle = function (r, type, a) { const ph = this.g.phone, me = this.on.myPeer;
    if (type === 'call') { if (a[0] === me && ph) ph.netCall(r, a); return; } if (type === 'callok') { if (a[0] === me && ph) ph.netOk(r, a); return; } return H.call(this, r, type, a); }; }
})();
