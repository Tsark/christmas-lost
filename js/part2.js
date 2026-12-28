// Part Two: getting from the ice cave to the valley, and what happens there. main.js owns the loop, the hero and the save;
// this file owns the choice in the cave, the packing of the sleigh, the valley's story and the presents that bite.
//   game.place      '' the forest, 'cave', 'hall' (the workshop), 'valley', 'deep' (the cave under the tree), 'room' (the child's room) or 'den' (the kitchen). A party is always all in one place
//   game.flags.p2   { father, pack: {w0..w3, t0..t3}, flown, saw, ... }: only ever added to, so co-op can share it
import { sfx } from './audio.js';
import { FatherScene, SleighScene, deer } from './cine2.js';
import { buildHall, buildValley, addPresents, HALL, SPOT, VALLEY_BOSSES } from './valley.js';
import { buildDeep, DEEP, DEEP_BOSSES } from './deep.js';
import { buildRoom, buildDen } from './room.js';
import { DecoyScene, RescueScene, HomeScene } from './cine3.js';
import { valleyArt } from './valleyart.js';
import { MapView } from './mapview.js';
import { BOSS_INFO } from './bosses.js';
import { flying, flyGifts, drawGift, GIFT_FULL } from './gifts.js';
import './yule.js';
import './deepboss.js';
import './gryla.js';

const { hypot, round, sin, cos, min, max, floor, PI } = Math;
export const P2_BOSSES = [...VALLEY_BOSSES, ...DEEP_BOSSES, 'gryla'];

// ---- the words (also listed in the game script PDF) ----
export const PACK_TEXT = {
  w0: ['The heaviest hammer in the shop. {N} wraps it in blue paper. It still looks exactly like a hammer.'],
  w1: ['A snow globe with a whole winter loose inside it. The label says DO NOT SHAKE. {N} ties the ribbon round the label.'],
  w2: ['The loudest drum ever made here. It was sent back once, with a letter from the parents.'],
  w3: ['A spinning top with a temper. It has been growling on that shelf for a hundred and twelve years. In it goes.'],
  t0: ['Dasher is halfway out of the stall before the gate is open. Dancer makes him wait, and goes first.'],
  t1: ['Prancer has to be told that this is not the parade. Vixen has known since yesterday, and is already warm.'],
  t2: ['Comet and Cupid look at the sack. The sack clanks. They look at each other, and trot off to their places.'],
  t3: ['Donner stands like a rock while the harness goes on. Blitzen has eaten the list of who goes where, and is sorry, and is not.'],
};
export const HALL_TEXT = [{ who: 'Santa', text: 'Four from the top shelves, wrapped. And the whole team. Quickly now.' }];
export const HALL_DONE = [{ who: 'Santa', text: "That's everything. Somebody get the doors." }];
export const LANDED_TEXT = ['The snow comes up past the runners. No wind gets down here, and no moon. The cold has been here a long time, and is used to having the place to itself.', { who: 'Santa', text: 'Right between the two highest. The tree is up there somewhere, past those woods.' }];
export const SAW_TEXT = ['Past the end of the road, where the two peaks lean together, something black stands up out of the snow. A tree, taller than any steeple, without one leaf on it.', { who: 'Santa', text: 'There you are.' }];
export const MOUTH_TEXT = { shut: ['Under the tree there is a cave, just as the glass showed it. Roots as thick as barrels lie across the way in, wound tight, like fingers over a mouth.', 'They are not growing there. They are being held.', 'From somewhere behind them, a long way down, comes a sound like humming.'], left: ['Nothing will move them from this side.'], open: ['The last of the roots has let go. The dark goes down, and down, and the air that comes up out of it is warm.', { who: 'Santa', text: "Peter? ...Hold on. I'm coming." }] };
export const DEEP_TEXT = ['It goes down a long way. The roots make a sort of stair of it, and then there are no more roots. It smells of wet wool and onions.', { who: 'Santa', text: 'My wife said I would be glad of this.' }, 'It is an ordinary flashlight, with a dent in it. It has been to every house in the world, and never once been switched on.'];
export const DEEP_OPEN = { sniffer: ['Somewhere ahead a bolt slides back.'], slammer: ['A door opens. Quietly, this time.'], candle: ['{N} has the light back. Past the last door there is another one, small and yellow, a long way off.'] };
export const DOOR_OPEN = ['The handle is low. It turns. It was never locked.', 'The door swings open, and makes no noise at all.'];
export const HOME_TEXT = ['The valley is very quiet now. Somebody has knocked the snow off a place beside the fire, and gone away again.'];
export const BOONS = { clod: '{N} stands a little taller: +40 max health.', gawk: 'Nothing gets past {N} so easily now: +5 armor.', meathook: '{N} swings a little harder: +10% damage.', sniffer: '{N} breathes easier than before: +60 max health.', slammer: '{N} would be hard to move now: +8 armor.', candle: 'Something in {N} burns brighter: +12% damage.', gryla: '{N} has carried worse than this, and further: +80 max health, +10% damage.' };

export function createPart2(H) {
  // H: { game, player(), combat, art(), ui, dialog, play(scene, done), save(), mp(), move(place, at, dir), text(s), touch(), key(action), doorSpot(), overworld(), drawPresent, rematch(), leaveCave(), confirm(text, yes), reward(id, boss) , bag(q) }
  const G = H.game; let hall = null, valley = null, map = null, V = null, deep = null, deepMap = null, small = null, kitchen = null; let hold = null; const tune = { now: null, want: null, at: 0 };
  const F = () => (G.flags.p2 = G.flags.p2 || {}), pack = () => (F().pack = F().pack || {}), beaten = () => VALLEY_BOSSES.filter((id) => G.flags.defeated?.[id]).length;
  const count = (c) => [0, 1, 2, 3].filter((k) => pack()[c + k]).length, packed = () => count('w') === 4 && count('t') === 4;
  const guest = () => !!H.mp()?.isGuest();

  /* ---------------------------------------------------------------- the workshop */
  // where each reindeer is (it walks from its stall to its place in the harness): [x, y]
  const walk = Array.from({ length: 8 }, () => ({ x: 0, y: 0, u: 0 }));
  function buildH() {
    V = valleyArt(); hall = buildHall(H.art().land); const { cx, cy } = hall, own = (x, y, draw) => hall.props.push({ x, y, ox: 90, oy: 90, w: 180, h: 180, custom: true, draw });
    HALL.racks.forEach(([dx, dy], k) => {
      const x = cx + dx, y = cy + dy; own(x, y, (g, ox, oy, t) => { const P = V.pedestal, X = round(x - ox), Y = round(y - oy); g.drawImage(P.img, X - P.ox, Y - P.oy); if (!pack()['w' + k]) { const W = V.wrapped[k]; g.drawImage(W.img, X - W.ox, Y - W.oy - 19 + round(sin(t * 2 + k) * 1)); } });
      hall.interact.push({ x, y: y + 12, r: 34, label: 'Pack it', pack: 'w' + k, gone: () => pack()['w' + k] });
    });
    HALL.pens.forEach(([dx, dy], k) => { hall.interact.push({ x: cx + dx, y: cy + dy - 30, r: 50, label: `Harness ${['Dasher and Dancer', 'Prancer and Vixen', 'Comet and Cupid', 'Donner and Blitzen'][k]}`, pack: 't' + k, gone: () => pack()['t' + k] }); });
    for (let i = 0; i < 8; i++) { const k = i >> 1, [dx, dy] = HALL.pens[k], w = walk[i]; w.home = [cx + dx + (i % 2 ? 22 : -22), cy + dy - 3]; const T = HALL.team[7 - i]; w.to = [cx + T[0], cy + T[1]]; [w.x, w.y] = w.home; w.u = pack()['t' + k] ? 1 : 0; const p = { x: 0, y: 0, ox: 90, oy: 90, w: 180, h: 180, custom: true, draw: (g, ox, oy, t) => { const go = w.u > 0 && w.u < 1; deer(g, w.x - ox, w.y - oy - 14, go ? t * 13 : sin(t * 1.4 + i) * 0.5, 0, i, 1.25); } }; w.p = p; hall.props.push(p); }
    const [sx, sy] = HALL.sleigh, X = cx + sx - 6, Y = cy + sy + 22; own(X, Y, (g, ox, oy) => { const S = count('w') === 4 ? V.sleigh : V.empty; g.drawImage(S.img, round(X - S.ox - ox), round(Y - S.oy - oy)); if (count('t')) { g.fillStyle = '#e0b04a'; const n = max(...walk.filter((w) => w.u >= 1).map((w) => w.x), X); if (n > X) for (let x = X + 40; x < n; x += 2) g.fillRect(round(x - ox), round(Y - 26 - oy), 2, 1); } });
    hall.dyn.push({ x0: X - 44, x1: X + 40, y0: Y - 16, y1: Y }); hall.interact.push({ x: X, y: Y + 14, r: 54, label: 'Climb aboard', board: true, gone: () => !packed() });
    place(0, true); return hall;
  }
  function place(dt, now) {
    walk.forEach((w, i) => { const go = pack()['t' + (i >> 1)]; if (go) w.u = now ? 1 : min(1, w.u + dt * 0.55); const u = w.u, a = min(1, u * 2.2), b = max(0, (u - 0.45) / 0.55), mid = w.to[1]; w.x = w.home[0] + (w.to[0] - w.home[0]) * b * b * (3 - 2 * b); w.y = w.home[1] + (mid - w.home[1]) * a * a * (3 - 2 * a); w.p.x = round(w.x); w.p.y = round(w.y); });
    hall.props.sort((a, b) => a.y - b.y);
  }

  /* ------------------------------------------------------------------ the valley */
  function buildV() {
    valley = buildValley(H.art().land);
    // (the team, resting by the fire)
    [[-34, -34], [36, -40], [-66, 6], [74, 2], [-120, -14], [-150, -34], [-6, -62], [104, 8]].forEach(([dx, dy], i) => { const x = valley.hub.x + dx, y = valley.hub.y + dy; valley.props.push({ x, y, ox: 30, oy: 40, w: 60, h: 44, custom: true, draw: (g, ox, oy, t) => { g.save(); g.translate(round(x - ox), round(y - oy)); g.fillStyle = 'rgba(20,30,70,0.32)'; g.fillRect(-13, -2, 26, 4); if (dx > 0) g.scale(-1, 1); deer(g, 0, -14, sin(t * (0.9 + (i % 3) * 0.2) + i) * 0.5, 0, i, 1.2); g.restore(); } }); });
    addPresents(valley, H.drawPresent); map = new MapView(valley); if (G.seen2) map.load(G.seen2); for (const r of valley.roots) r.grow = G.flags.defeated?.[r.id] ? 0 : 1; map.reveal(SPOT.camp[0], SPOT.camp[1], 340); if (F().home) valley.fell(); return valley;
  }

  /* ------------------------------------------------------- the cave under the tree */
  const down = () => DEEP_BOSSES.filter((id) => G.flags.defeated?.[id]).length;
  function buildD() {
    deep = buildDeep(H.art().land); addPresents(deep, H.drawPresent); deepMap = new MapView(deep); if (G.seen3) deepMap.load(G.seen3);
    for (const id of DEEP_BOSSES) deep.setGate(id, !!G.flags.defeated?.[id]); deepMap.reveal(DEEP.coats[0], DEEP.coats[1], 300); return deep;
  }

  /* ------------------------------------------------- the small room, and next door */
  function buildR() { small = buildRoom(H.art().land); return small; }
  function buildK() { // (once it is over she is still there, in the middle of a sentence)
    kitchen = buildDen(H.art().land); const { cx, cy } = kitchen, y = cy - 214; kitchen.props.push({ x: cx - 4, y, ox: 120, oy: 220, w: 240, h: 230, custom: true, draw: (g, ox, oy) => { if (!G.flags.defeated?.gryla || G.bossFight) return; const A = H.art().boss.gryla.stone, X = round(cx - ox), Y = round(y - oy); g.drawImage(A.body, X - 88, Y - 131); [[-58, -140], [0, -160], [56, -136]].forEach(([dx, dy], k) => { g.fillStyle = '#6a6874'; for (let i = 0; i < 9; i++) g.fillRect(round(X + dx * (0.5 + i / 18) - 5), round(Y - 104 + ((dy + 118) * i) / 9 - 4), 10, 8); g.drawImage(A.heads[k], X + dx - 34, Y + dy - 40); }); } }); kitchen.props.sort((a, b) => a.y - b.y); return kitchen;
  }
  // how it ends. (Told again from here if somebody leaves in the middle of it)
  function ending() { if (ending.on) return; ending.on = true; H.gather(); H.play(new RescueScene(H.combat.art), () => H.play(new HomeScene(H.combat.art), () => { ending.on = false; F().home = true; if (valley) valley.fell(); const p = H.player(); p.dead = false; p.hp = p.maxHp; H.save(); H.end('end2'); })); }

  const M = {
    hall: () => hall || buildH(), valley: () => valley || buildV(), deep: () => deep || buildD(), room: () => small || buildR(), den: () => kitchen || buildK(), get map() { if (G.place === 'deep') { M.deep(); return deepMap; } M.valley(); return map; }, seen: (w) => (w === 'deep' ? (deepMap ? deepMap.serialize() : G.seen3) : map ? map.serialize() : G.seen2), beaten, isBoss: (id) => P2_BOSSES.includes(id), flown: () => !!F().flown,
    here: () => ['hall', 'valley', 'deep', 'room', 'den'].includes(G.place),
    objective() {
      if (G.place === 'hall') return packed() ? 'Climb aboard the sleigh' : `Pack the sack (${count('w')}/4) and harness the team (${count('t') * 2}/8)`;
      if (F().home) return 'Merry Christmas';
      if (G.place === 'room') return F().decoy ? 'Get Peter back' : 'Find Peter'; if (G.place === 'den') return 'Get Peter back';
      if (G.place === 'deep') return down() < 3 ? `Go deeper (${down()}/3)` : 'Find the small door';
      const n = beaten(); return !F().saw && !n ? 'Find the tree' : n < 3 ? `Break the hold on the roots (${n}/3)` : 'Go in under the tree';
    },
    song() { // (a new tune only starts once somebody has been in a place for a few seconds)
      if (G.place === 'hall') return 'overworld'; if (G.place === 'room') return F().decoy ? 'deep' : 'cradle'; if (G.place === 'deep' || G.place === 'den') return 'deep'; if (G.place !== 'valley') return null;
      const p = H.player(), d = (q) => hypot(p.x - q[0], p.y - q[1]), want = d(SPOT.camp) < 430 ? 'landing' : d(SPOT.tree) < 620 ? 'tree' : 'valley';
      if (want !== tune.want) { tune.want = want; tune.at = G.playT || 0; } if (!tune.now || (G.playT || 0) - tune.at > 2.5) tune.now = tune.want; return tune.now;
    },

    /* -------------------------------------------------------------- moving on */
    // what the party does next. The host decides; everybody's game is told
    ask(what, wait = 'The light waits for the host of this world to step into it.') { if (guest()) { H.dialog.show([wait]); return; } H.mp()?.go(what); M.go(what); },
    next: () => (!F().father ? 'father' : !F().flown ? 'hall' : 'valley'),
    go(what) {
      if (what === 'fight') return H.rematch(); if (what === 'out') return H.leaveCave();
      if (what === 'father') return H.play(new FatherScene(H.combat.art), () => { F().father = true; M.enter('hall'); H.save(); });
      if (what === 'sleigh') return H.play(new SleighScene(H.combat.art), () => { F().flown = true; M.enter('valley', true); H.save(); });
      if (what === 'decoy') return H.play(new DecoyScene(H.combat.art), () => { F().decoy = true; M.enter('den'); H.save(); });
      if (what === 'shut') { M.deep(); G.cp3 = { x: DEEP.door[0], y: DEEP.door[1] - 60 }; M.enter('deep'); H.player().dir = 'down'; H.save(); return; }
      if (what === 'up') { M.valley(); H.move('valley', { x: SPOT.tree[0], y: SPOT.tree[1] + 60 }, 'down'); H.save(); return; }
      if (what === 'back') { H.move('', H.doorSpot(), 'down'); H.ui.banner('Back at the ice cave'); H.save(); return; }
      M.enter(what); H.save();
    },
    enter(where, first) {
      if (where === 'hall') { const w = M.hall(); place(0, true); H.move('hall', w.start, 'up'); if (!count('w') && !count('t')) setTimeout(() => { if (G.place === 'hall' && !H.dialog.open) H.dialog.show(HALL_TEXT); }, 700); return; }
      if (where === 'room') { const w = M.room(); w.st.broken = !!F().decoy; H.move('room', G.fromDen ? { x: w.cx + 104, y: w.cy - 70 } : w.start, G.fromDen ? 'down' : 'up'); G.fromDen = false; return; }
      if (where === 'den') { const w = M.den(); H.move('den', w.start, 'up'); if (G.flags.defeated?.gryla && !F().home) setTimeout(() => { if (G.place === 'den' && !G.bossFight) ending(); }, 900); return; }
      if (where === 'deep') {
        const w = M.deep(), new1 = !F().under; F().under = true; for (const id of DEEP_BOSSES) w.setGate(id, !!G.flags.defeated?.[id]); H.move('deep', G.cp3 || w.start, G.cp3 ? 'down' : 'up');
        if (new1) setTimeout(() => { if (G.place === 'deep' && !H.dialog.open) { sfx('pop', 0.8); H.dialog.show(DEEP_TEXT); } }, 900); return;
      }
      const w = M.valley(); if (first) G.cp2 = null; tune.now = null; H.move('valley', G.cp2 || w.start, G.cp2 ? 'down' : 'up'); const p = H.player();
      if (!(p.inv.gift > 0) && !p.gotGifts) { p.inv.gift = GIFT_FULL; p.gotGifts = true; }
      if (first) setTimeout(() => { if (G.place === 'valley' && !H.dialog.open) H.dialog.show([...LANDED_TEXT, H.touch() ? 'The sack is full of wrapped weapons. Tap the present button to throw one.' : `The sack is full of wrapped weapons. Press ${H.key('gift')} to throw one where you are aiming.`]); }, 900);
    },
    // somebody pressed Interact beside something of ours. True if it was
    act(it) {
      if (it.p2) { M.ask(it.p2 === 'next' ? M.next() : it.p2); return true; }
      if (it.pack) { if (pack()[it.pack]) return true; pack()[it.pack] = true; sfx(it.pack[0] === 'w' ? 'chain' : 'bell', 0.9); sfx('pickup'); const all = packed(); H.dialog.show([...PACK_TEXT[it.pack].map(H.text), ...(all ? HALL_DONE : [])]); H.save(); return true; }
      if (it.board) { M.ask('sleigh'); return true; }
      if (it.fly) { if (guest()) H.dialog.show(['The reindeer look past you, for the host of this world.']); else H.confirm('Fly back to the ice cave? You can come back here from the light in the cave whenever you like.', () => M.ask('back')); return true; }
      if (it.mouth) { const n = beaten(), go = () => M.ask('deep', 'The dark waits for the host of this world to go first.'); F().saw = true; if (n < 3) { H.dialog.show(F().mouth ? MOUTH_TEXT.left : MOUTH_TEXT.shut); F().mouth = true; H.save(); return true; } if (F().under) go(); else H.dialog.show(MOUTH_TEXT.open, go); return true; }
      if (it.up) { if (guest()) H.dialog.show(['It is up to the host of this world when to climb out.']); else H.confirm('Climb back up to the valley? The way down will still be here.', () => M.ask('up')); return true; }
      if (it.child) { const go = () => M.ask('room', 'The host of this world has to be the one to open it.'); if (F().decoy) go(); else H.dialog.show(it.text, () => { if (guest()) go(); else H.dialog.show(DOOR_OPEN, go); }); return true; }
      if (it.boy) { M.ask('decoy', 'The host of this world is the one to go to him.'); return true; }
      if (it.den) { M.ask('den', 'The host of this world has to go first.'); return true; }
      if (it.room) { if (guest()) H.dialog.show(['The host of this world has to go first.']); else { G.fromDen = true; M.ask('room'); } return true; }
      if (it.out3) { M.ask('shut', 'The host of this world has to go first.'); return true; }
      return false;
    },
    // after the end card: the valley, and nobody in it who needs anything
    afterEnd() { G.cp2 = null; M.enter('valley'); H.player().invuln = 2; H.save(); setTimeout(() => { if (G.place === 'valley' && !H.dialog.open) H.dialog.show(HOME_TEXT); }, 1200); },
    // a rest at any fire of the valley fills the sack again
    rested() { const p = H.player(); if (G.place !== 'hall' && M.here() && (p.inv.gift || 0) < GIFT_FULL) { p.inv.gift = GIFT_FULL; return true; } return false; },

    /* ------------------------------------------------------------- every frame */
    update(dt) {
      flyGifts(dt, H.combat, H.player());
      if (G.place === 'hall') { place(dt); return; }
      if (G.place === 'deep') {
        // the doors follow what has been done; one of them is watched as it opens (main.js moves the camera)
        const v = G.far; for (const id of DEEP_BOSSES) { const held = v?.gate === id ? v.t < 1.3 : hold === id; if (G.flags.defeated?.[id] && !held && !deep.gates.find((g) => g.id === id).open) { deep.setGate(id, true); const g = deep.gates.find((q) => q.id === id); sfx('chain', 1); sfx('crash', 0.6); H.combat.shake(5); H.combat.burst(g.x, g.y, ['#8c6546', '#b7bfcd', '#6b6478'], 26, 90); } }
        const bf = G.bossFight?.boss; for (const id of DEEP_BOSSES) for (const k of deep.candles[id]) { if (k.out && !(bf && bf.id === id)) k.out = false; k.light.r = k.out ? 0 : k.r; }
        return;
      }
      if (G.place !== 'valley') return;
      const p = H.player();
      if (!F().saw && !G.bossFight && !H.dialog.open && hypot(p.x - 3410, p.y - 2140) < 200 && !H.combat.enemies.some((e) => !e.dead && !e.object && e.state !== 'idle' && e.state !== 'return')) { F().saw = true; H.save(); G.look = { x: SPOT.tree[0], y: SPOT.tree[1] - 90, t: 4.4 }; sfx('howl', 0.5); map.reveal(SPOT.tree[0], SPOT.tree[1], 380); setTimeout(() => { if (!H.dialog.open) H.dialog.show(SAW_TEXT); }, 1500); }
      if (!F().saw && hypot(p.x - SPOT.tree[0], p.y - SPOT.tree[1]) < 560) F().saw = true;
      valley.glow.r = beaten() < 3 ? 90 : 0; // (nothing shines out of the cave itself)
      // one of the roots letting go, watched from where the camera has been taken (main.js)
      const v = G.far; if (v?.root) { const u = v.t - 0.95; if (u > 0 && v.root.grow > 0) { if (v.root.grow === 1) { sfx('crash', 0.6); sfx('charge', 0.7); } const was = v.root.grow; v.root.grow = max(0, 1 - u / 2.1); H.combat.shake(was > 0.64 ? 3 : 1.5); if (was > 0.64 && v.root.grow <= 0.64) { sfx('crash', 1.5); sfx('boom', 1.3); H.combat.shake(12); H.combat.burst(valley.mouth.x, valley.mouth.y - 40, ['#e6eef8', '#5a5070', '#8478a0', '#ffffff'], 60, 170, 200, 1.4); } if (Math.random() < dt * 40) H.combat.burst(valley.mouth.x + (Math.random() - 0.5) * 140, valley.mouth.y - Math.random() * 60, ['#e6eef8', '#5a5070'], 2, 60); if (v.root.grow === 0) { sfx('land', 1.4); H.combat.burst(valley.mouth.x, valley.mouth.y + 8, ['#ffffff', '#c9d6e6'], 40, 110, 160, 1); } } }
    },
    drawables: () => flying.map((f) => ({ y: f.y, draw: (g, cx, cy, t) => drawGift(g, f, cx, cy, t) })),
    // names over the two lights in the cave (above the dark, so they can be read)
    drawOver(g, cx, cy, cave) {
      if (G.place !== 'cave' || !cave?.choice) return; g.save(); g.font = '8px "Press Start 2P", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const s of cave.sigils) { const X = round(s.x - cx), Y = round(s.y - cy - 46), n = s.p2 === 'next' ? 'Continue campaign' : 'Fight Krampus again', words = n.split(' '), rows = [words[0], words.slice(1).join(' ')]; rows.forEach((r, i) => { g.fillStyle = '#000000'; g.fillText(r, X + 1, Y + i * 11 + 1); g.fillStyle = s.hot ? '#ffffff' : s.c; g.fillText(r, X, Y + i * 11); }); } g.restore();
    },

    /* --------------------------------------------------------- one of them falls */
    fell(id, boss, again) {
      const p = H.player(), c = H.combat; p.rewarded = p.rewarded || {}; const first = !p.rewarded[id];
      if (first) { p.rewarded[id] = true; if (id === 'clod') { p.maxHp += 40; p.hp += 40; } if (id === 'gawk') p.armor += 5; if (id === 'meathook') p.power = round(p.power * 1.1); if (id === 'sniffer') { p.maxHp += 60; p.hp += 60; } if (id === 'slammer') p.armor += 8; if (id === 'candle') p.power = round(p.power * 1.12); if (id === 'gryla') { p.maxHp += 80; p.hp += 80; p.power = round(p.power * 1.1); } }
      for (let i = 0; i < 3; i++) c.pickups.push({ kind: i < 2 ? 'potion' : 'gift', x: boss.x - 34 + i * 34, y: boss.y + 26, z: 20, vz: 110 + i * 20, t: 0 }); c.pickups.push({ kind: 'gift', x: boss.x, y: boss.y + 40, z: 20, vz: 130, t: 0 });
      for (let i = 0; i < 30; i++) { const a = (i / 30) * PI * 2; c.pickups.push({ x: boss.x + cos(a) * 46, y: boss.y + 12 + sin(a) * 20, z: 14, vz: 70 + (i % 4) * 25, t: 0 }); }
      if (id === 'gryla') { if (!again || !F().home) { p.invuln = 8; setTimeout(ending, 2600); } return; }
      if (again) return;
      if (DEEP_BOSSES.includes(id)) { // then a look at the door he was minding
        const say = [{ who: 'Santa', text: BOSS_INFO[id].outro }, ...(first ? [H.text(BOONS[id])] : [])], g = deep?.gates.find((q) => q.id === id); if (!g || G.place !== 'deep') { H.dialog.show(say); return; }
        hold = id; setTimeout(() => { hold = null; if (G.place === 'deep') G.far = { t: 0, T: 3.4, x: g.x, y: g.y - 40, gate: id, done: () => H.dialog.show([...say, ...DEEP_OPEN[id].map(H.text)]) }; }, 1700); return;
      }
      const n = beaten(), words = [{ who: 'Santa', text: BOSS_INFO[id].outro }, ...(first ? [H.text(BOONS[id])] : []), ...(n === 3 ? ['There is nothing across the mouth of the cave now.'] : [])];
      // then a look at the tree, far away, where one of the roots has lost whoever was holding it
      const root = valley.roots.find((r) => r.id === id); if (!root || G.place !== 'valley') { H.dialog.show(words); return; }
      F().saw = true; map.reveal(SPOT.tree[0], SPOT.tree[1], 380);
      setTimeout(() => { if (G.place === 'valley') G.far = { t: 0, T: 4.2, x: valley.mouth.x, y: valley.mouth.y - 60, root, done: () => { root.grow = 0; H.dialog.show(words); } }; else root.grow = 0; }, 1700);
    },
  };
  return M;
}
