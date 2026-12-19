// ============================================================================ chapter2.js - new missions
// Four missions that use what Port Mango learned lately, open as soon as Pockets Full is done (Journal / phone):
//  · Off the Grid      - get spotted, break line of sight, slip into a building unseen, wait out the search
//  · Island Hopper     - get a boat, sail to Keyport, post a photo from the islands
//  · Influencer Monkey - Bananagram posts: a wild animal, a selfie from up high, a shot mid-chase
//  · Rooftop Runner    - hold out on the rooftops under fire from net launchers, then lose them
'use strict';
const CH2 = g => { const after = id => gg => gg.missions.doneIds.has(id), mk = d => Object.assign(d, { done: false, step: 0, available: d.available || (() => true), objText: () => (d.steps[d.step] || {}).text || '' });
  return [
    mk({ id: 'x1', req: 'finish Pockets Full', title: 'Off the Grid', desc: 'Animal Control got smarter: they only chase what they can see. Learn to vanish.', reward: 700, available: after('m1'),
      intro: ['Pockets', 'Those wranglers see you, they chase you. They lose you, they guess. Let\'s make them guess wrong.'],
      steps: [{ on: 'level', n: 2, text: 'Get Animal Control after you: reach 2 paws (steal a car, rob a shop, cause trouble).' },
        { on: 'hide_unseen', text: 'Break their line of sight (the cones on the minimap), then slip into a building without being seen going in.', say: ['Pockets', 'Out of sight, into a doorway. Don\'t let them see which one.'] },
        { on: 'lose_ac', text: 'Stay hidden until the flashing paws go out.', say: ['Pockets', 'Now we wait. They\'ll try a few doors. Hope it isn\'t ours.'] }],
      outro: ['Pockets', 'Gone like a banana at a zoo. That\'s how it\'s done.'] }),
    mk({ id: 'x2', req: 'finish Pockets Full', title: 'Island Hopper', desc: 'The outer islands have towns now, and the towns have boats. Go and see.', reward: 800, available: after('m1'),
      intro: ['Captain Coco', 'Ahoy, land monkey. The islands are where the real money sleeps. Got sea legs?'],
      steps: [{ on: 'boat', text: 'Get a boat: rent one at Sunburn Beach (E at the boat rental) or take one from a pier.', x: 440, z: -100 },
        { on: 'goto', x: 1362, z: 241, r: 45, text: 'Sail out to Keyport on Lighthouse Key (east).', say: ['Captain Coco', 'Follow the lighthouse. Mind the reef.'] },
        { on: 'post', test: d => Math.abs(d.pos[0]) > 600 || Math.abs(d.pos[2]) > 600, text: 'Post a Bananagram photo from the islands (P for photo mode, B to post).' }],
      outro: ['Captain Coco', 'Postcards from paradise. Your followers are seasick with envy.'] }),
    mk({ id: 'x3', req: 'finish Pockets Full', title: 'Influencer Monkey', desc: 'Bananagram World is watching. Give them something to like.', reward: 650, available: after('m1'),
      intro: ['Lady Coo', 'Darling, nobody likes a monkey with no content. Let\'s fix your grid.'],
      steps: [{ on: 'post', test: d => !!d.c.animal, text: 'Post a photo with a wild animal in it (the wilds, the jungle, the park pond at night...).' },
        { on: 'post', test: d => !!d.c.selfie && d.height > 8, text: 'Post a selfie from up high: a rooftop, a tree or a lookout (F flips to selfie).' },
        { on: 'post', test: d => (d.c.wanted || 0) > 0, text: 'Post a photo while Animal Control is after you. Danger sells.' }],
      outro: ['Lady Coo', 'A star is born. Mostly fur, but a star.'] }),
    mk({ id: 'x4', req: 'finish Off the Grid', title: 'Rooftop Runner', desc: 'Up on the roofs they can\'t catch you. They can still net you.', reward: 900, available: after('x1'),
      intro: ['Pockets', 'Rooftops are ours. Animal Control brought net launchers about that. Let\'s see how good their aim is.'],
      steps: [{ on: 'level', n: 2, text: 'Get Animal Control after you (2 paws).' },
        { on: 'roof_time', secs: 20, text: 'Hold out on the rooftops for 20 seconds while they try to net you. Keep moving!', say: ['Pockets', 'Jump between roofs, don\'t stand still. A netted monkey is a caught monkey.'] },
        { on: 'lose_ac', text: 'Now lose them.' }],
      outro: ['Pockets', 'They\'ll be picking nets out of the gutters for a week.'] }) ]; };

(() => { const hook = () => { if (typeof Missions === 'undefined' || typeof Social === 'undefined') return setTimeout(hook, 100); if (Missions.prototype._ch2) return; Missions.prototype._ch2 = true;
    const df = Missions.prototype.define; Missions.prototype.define = function () { const L = df.call(this); if (!L.some(m => m.id === 'x1')) L.push(...CH2(this.g)); return L; };
    const mu = Missions.prototype.update; Missions.prototype.update = function (dt) { mu.call(this, dt); const m = this.active; if (!m) return; const st = m.steps[m.step]; if (!st) return; const g = this.g, p = g.player, S = g.systems, w = g.wanted;
      if (st.on === 'level') { if (S.captureLevel >= st.n) this.advance(); }
      else if (st.on === 'hide_unseen') { if (w && S.captureLevel > 0 && w.state === 'lost' && w.inside() && !w.knowInside) this.advance(); }
      else if (st.on === 'boat') { if (p.vehicle && p.vehicle.spec && p.vehicle.spec.boat) this.advance(); }
      else if (st.on === 'roof_time') { if (S.captureLevel > 0 && w && w.onRoof()) { st.t = (st.t || 0) + dt; if (Math.floor(st.t) !== Math.floor(st.t - dt) && st.t < st.secs) g.ui.toast(`🏠 Rooftops: ${Math.floor(st.t)} / ${st.secs} s`, 0.9); } if ((st.t || 0) >= st.secs) this.advance(); } };
    const po = Social.prototype.post; Social.prototype.post = function (img, c, cap) { const r = po.call(this, img, c, cap); try { const g = this.g, p = g.player, ctx = (r && r.c) || c || {}; g.missions.event('post', { c: ctx, pos: [...p.pos], height: p.pos[1] - terrainH(p.pos[0], p.pos[2]) }); } catch (e) { } return r; };
  }; hook(); })();
