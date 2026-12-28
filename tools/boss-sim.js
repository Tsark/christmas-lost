// Boss measurement: a bot with fair reflexes fights the real bosses and reports how long each fight takes
// and how many full health bars it costs (it is healed instead of dying, so every fight runs to the end).
// In the browser console, in a running game:
//   const S = await (await import('/tools/boss-sim.js')).setupBossSim();
//   S.run('phone', { tier: 0, path: 'elf' })      tier = guardians already beaten (0-5); 'krampus' is always tier 6
// It starts fights and moves the hero about: back up the save first, and reload afterwards.
import { setupSim } from './balance-sim.js';
// the Santa expected at each stage: level, and gear rarity
const FAR = new Set(['magic', 'elf', 'snowman', 'lostboy', 'huntsman']);
const STAGE = [[4, 1], [6, 2], [8, 2], [10, 3], [12, 3], [13, 4], [15, 4]];

export async function setupBossSim({ blind = true } = {}) {
  await setupSim();
  const { makeSanta, G } = window.__sim, P = G.player, C = G.combat;
  if (blind) for (const k of ['drawImage', 'fillRect', 'fillText', 'stroke', 'fill', 'putImageData']) CanvasRenderingContext2D.prototype[k] = () => {}; // no drawing: much faster
  const bot = { press: new Set(), hold: new Set(), mv: { x: 0, y: 0 }, aimAt: null };
  const pad = { pressed: (a) => bot.press.has(a), held: (a) => bot.hold.has(a), move: () => bot.mv, get aimAt() { return bot.aimAt; } };
  P.update = function (dt, inp, w, fr, c) { return P.__orig.call(this, dt, window.__bossOn ? pad : inp, w, fr, c); };
  const shut = () => { if (G.dialog.open) { G.dialog.open = false; document.getElementById('dialog').classList.remove('on'); } };

  function run(id, { tier = 0, path = 'crunch', react = 0.75, secs = 240, level = 0, gear = 0 } = {}) {
    const last = id === 'krampus', deep = { sniffer: 27, slammer: 29, candle: 31, gryla: 33 }[id], valley = !!deep || ['clod', 'gawk', 'meathook'].includes(id); if (last || valley) tier = 6;
    C.clearAll(); G.game.bossFight = null; G.game.finale = null; G.world.setArena(null);
    makeSanta(path, level || deep || (valley ? 20 : STAGE[tier][0]), gear || (valley ? 5 : STAGE[tier][1]), Math.min(6, tier));
    // the guardian being fought must still be standing
    const order = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'].filter((k) => k !== id).slice(0, last || valley ? 6 : tier);
    if (last) order.push(...['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'].filter((k) => !order.includes(k)));
    G.game.flags.defeated = Object.fromEntries(order.map((k) => [k, true])); G.game.flags.beat = { ...G.game.flags.defeated }; G.game.keys = order.length; G.game.flags.sawVision = true;
    G.game.flags.sawDoor = true; if (valley && G.game.place !== (id === 'gryla' ? 'den' : deep ? 'deep' : 'valley')) { G.game.flags.p2 = { father: true, flown: true, saw: true, under: true }; G.goPlace(id === 'gryla' ? 'den' : deep ? 'deep' : 'valley'); }
    if (last) {
      if (!G.game.inCave) G.enterCave();
      const k = G.game.krampus; P.x = k.x; P.y = k.y + 150; G.step(1 / 60, 2);
      if (G.cine) { G.cine.skip(); G.stepCine(1 / 60, 2); } shut(); G.step(1 / 60, 1);
    } else { const z = G.world.bossZone(id); P.x = z.x; P.y = z.y + 60; G.step(1 / 60, 2); shut(); }
    const boss = G.game.bossFight && G.game.bossFight.boss;
    if (!boss) return { id, error: 'no fight started' };
    let taken = 0, hits = 0, big = 0, t = 0, seen = new Set(), think = 0, plan = null;
    const hurt = P.hurt;
    P.hurt = function (...a) { const h0 = this.hp, r = hurt.apply(this, a), d = Math.max(0, h0 - this.hp); if (d) { taken += d; hits++; big = Math.max(big, d); } this.hp = this.maxHp; this.dead = false; return r; };
    window.__bossOn = true;
    try {
      while (t < secs && !boss.dead && !boss.bound) {
        bot.press.clear(); bot.hold.clear(); bot.aimAt = null;
        for (const e of C.enemies) if (!e.boss) seen.add(e);
        const foes = C.enemies.filter((e) => !e.dead && !e.boss && !e.object && !e.untargetable);
        let near = null, nd = 1e9; for (const e of foes) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < nd) { nd = d; near = e; } }
        const open = boss.vulnerable > 0, tg = near && nd < 70 && !open ? near : boss, d = Math.hypot(tg.x - P.x, tg.y - P.y) || 1, py = P.y - 12;
        // danger: shots about to land, marked ground underfoot, or a swing being wound up close by
        const shot = C.proj.find((q) => { if (q.team !== 'enemy') return false; const dx = P.x - q.x, dy = py - q.y, L = Math.hypot(dx, dy); return L < 60 && dx * q.vx + dy * q.vy > 0 && Math.abs(dx * q.vy - dy * q.vx) / (Math.hypot(q.vx, q.vy) || 1) < 16; });
        const mark = C.groundFx.find((g) => g.r && g.t < 1.2 && Math.hypot(g.x - P.x, (g.y - P.y) * 1.3) < g.r + 8);
        const swing = C.enemies.find((e) => !e.dead && /Tell|windup|swipe|tail|slamUp|poundUp|buzz|inflate|flare|crouch|aim/.test(e.state || '') && Math.hypot(e.x - P.x, e.y - P.y) < (e.boss ? 105 : 46));
        think -= 1 / 30;
        if ((shot || mark || swing) && think <= 0) {
          think = 0.14;
          if (Math.random() < react) {
            const s = shot || mark || swing; let a = shot ? Math.atan2(s.vy, s.vx) + (Math.random() < 0.5 ? 1 : -1) * 1.57 : Math.atan2(P.y - s.y, P.x - s.x) + (Math.random() - 0.5);
            plan = { x: Math.cos(a), y: Math.sin(a), t: 0.22 };
            if (P.cd.roll <= 0) bot.press.add('roll'); else if (P.cd.dash <= 0) bot.press.add('dash');
          }
        }
        if (plan && (plan.t -= 1 / 30) > 0) bot.mv = plan; else {
          const want = FAR.has(path) ? 120 : open || tg !== boss ? 22 : 40, ux = (tg.x - P.x) / d, uy = (tg.y - P.y) / d;
          bot.mv = d > want + 8 ? { x: ux, y: uy } : d < want - 12 ? { x: -ux, y: -uy } : { x: -uy * 0.8, y: ux * 0.8 };
        }
        bot.aimAt = { x: tg.x, y: tg.y - (tg.hitRect ? tg.hitRect.h * 0.4 : 10) };
        if (d < (FAR.has(path) ? 200 : 62)) { bot.hold.add('attack'); for (const a of ['a1', 'a2', 'a3', 'a4', 'a5']) if (Math.random() < 0.06) bot.press.add(a); }
        G.step(1 / 60, 2); t += 1 / 30; if (boss.dead) break; shut();
      }
    } finally { window.__bossOn = false; P.hurt = hurt; }
    const r = { id, tier, path, secs: Math.round(t), beaten: !!(boss.dead || boss.bound), left: Math.round((100 * Math.max(0, boss.hp)) / boss.maxHp), bars: +(taken / P.maxHp).toFixed(1), perMin: +((taken / P.maxHp) * 60 / t).toFixed(2), hits, biggest: Math.round((100 * big) / P.maxHp), called: [...seen].filter((e) => e.called).length, bossDmg: boss.dmg, bossHp: boss.maxHp };
    for (const e of C.enemies) if (e.onRemove) e.onRemove(C);
    C.clearAll(); G.game.bossFight = null; G.world.setArena(null); G.dialog.open = false;
    return r;
  }
  return { run };
}
