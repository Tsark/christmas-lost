// Balance measurement (paste into the browser console of a running game, or load as a module).
// A simple bot plays Santa against roadside groups at each stage of the game and reports how long
// each fight takes and how much health it costs. Not part of the game itself.
export async function setupSim() {
  const G = window.__game, P = G.player, C = G.combat, W = G.world;
  const S = await import('/js/skills.js'), GE = await import('/js/gear.js'), D = await import('/js/difficulty.js');
  const BOSS_IDS = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'];
  const closeD = () => { if (G.dialog.open) { G.dialog.open = false; document.getElementById('dialog').classList.remove('on'); } };

  // ---- the bot's "controller"
  const bot = { press: new Set(), hold: new Set(), mv: { x: 0, y: 0 }, aimAt: null };
  const fake = { pressed: (a) => bot.press.has(a), held: (a) => bot.hold.has(a), move: () => bot.mv, get aimAt() { return bot.aimAt; } };
  if (!P.__orig) { P.__orig = P.update; P.update = function (dt, inp, w, fr, c) { return P.__orig.call(this, dt, window.__simOn ? fake : inp, w, fr, c); }; }

  // ---- a Santa of a given stage
  function gearFor(tier, path) {
    const out = { weapon: null, hat: null, robe: null, boots: null };
    for (const slot of Object.keys(out)) {
      const pool = Object.values(GE.GEAR).filter((g) => g.slot === slot && g.tier === tier && !g.unique && GE.fits(g, path));
      if (pool.length) out[slot] = pool[Math.floor(pool.length / 2)].id;
    }
    return out;
  }
  function makeSanta(path, level, gearTier, beaten) {
    P.char = 'santa'; P.path = path; P.level = level; P.xp = 0;
    P._b = { maxHp: 100 + 15 * (level - 1), power: 10 + 3 * (level - 1), armor: 0, speed: 104 };
    // guardian rewards earned so far (mirror +3 armor, chocolate +30 health, money +15% damage)
    const order = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'].slice(0, beaten);
    if (order.includes('mirror')) P._b.armor += 3;
    if (order.includes('chocolate')) P._b.maxHp += 30;
    if (order.includes('money')) P._b.power = Math.round(P._b.power * 1.15);
    P.boons = Object.fromEntries(order.map((k) => [k, true]));
    // skill points: active abilities first, then everything round-robin
    P.ranks = {}; let pts = 2 * (level - 1);
    const nodes = S.TREES[path].branches.flatMap((b) => b.nodes);
    const actives = nodes.filter((n) => n.slot), passives = nodes.filter((n) => !n.slot);
    for (const n of actives) if (pts > 0) { P.ranks[n.id] = 1; pts--; }
    for (let guard = 0; pts > 0 && guard < 400; guard++) for (const n of [...actives, ...passives]) { if (pts > 0 && (P.ranks[n.id] || 0) < n.max) { P.ranks[n.id] = (P.ranks[n.id] || 0) + 1; pts--; } }
    P.gear = gearFor(gearTier, path); P._gdirty = true; P.bag = [];
    P.hp = P.maxHp; P.dead = false; P.god = false; P.potions = 0;
    for (const k in P.cd) P.cd[k] = 0;
    G.game.flags.sawDoor = true; G.game.flags.firstDone = true;
    G.game.flags.defeated = Object.fromEntries(order.map((k) => [k, true]));
    G.game.flags.beat = { ...G.game.flags.defeated }; G.game.keys = beaten;
    C.sentries = [];
  }

  // ---- one fight against one roadside group
  async function fight(enc, maxSecs = 50, react = 0.6) {
    C.enemies = []; C.proj = []; C.groundFx = []; C.timers = [];
    enc.dead = []; enc.deadAt = []; enc.spawned = false;
    P.x = enc.x + 110; P.y = enc.y + 10; P.vx = P.vy = 0; P.hp = P.maxHp;
    let taken = 0, healed = 0, t = 0, dead = false;
    const oh = P.hurt;
    P.hurt = function (...a) { const h0 = this.hp; const r = oh.apply(this, a); taken += Math.max(0, h0 - this.hp); this.hp = this.maxHp; return r; };
    window.__simOn = true;
    const mine = () => C.enemies.filter((e) => !e.dead && (e.enc === enc || e.minion));
    for (let f = 0; f < maxSecs * 15; f++) {
      bot.press.clear(); bot.hold.clear(); bot.mv = { x: 0, y: 0 }; bot.aimAt = null;
      const foes = mine();
      if (f > 30 && !foes.length) break;
      let tg = null, td = 1e9;
      for (const e of foes) { const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < td) { td = d; tg = e; } }
      if (tg) {
        bot.aimAt = { x: tg.x, y: tg.y - 10 };
        // danger: a foe winding up close by, or a shot about to land
        const threat = foes.find((e) => e.state === 'windup' && Math.hypot(e.x - P.x, e.y - P.y) < (e.T.aoe ? e.T.aoe + 20 : (e.T.range || 20) + 26) && !e.T.ranged)
          || C.proj.find((q) => q.team === 'enemy' && Math.hypot(q.x - P.x, q.y - (P.y - 12)) < 46 && ((P.x - q.x) * q.vx + (P.y - q.y) * q.vy) > 0);
        if (threat && Math.random() < react * 0.25) {
          const a = Math.atan2(P.y - threat.y, P.x - threat.x) + (Math.random() - 0.5);
          bot.mv = { x: Math.cos(a), y: Math.sin(a) }; bot.press.add(P.cd.roll <= 0 ? 'roll' : 'dash');
        } else {
          const want = P.path === 'magic' ? 110 : 26;
          const dx = tg.x - P.x, dy = tg.y - P.y, d = Math.hypot(dx, dy) || 1;
          if (d > want + 10) bot.mv = { x: dx / d, y: dy / d };
          else if (d < want - 30) bot.mv = { x: -dx / d, y: -dy / d };
          else bot.mv = { x: -dy / d * 0.4, y: dx / d * 0.4 };
          if (d < (P.path === 'magic' ? 190 : 50)) bot.hold.add('attack');
          ['a1', 'a2', 'a3', 'a4'].forEach((a) => { if (d < (P.path === 'magic' ? 150 : 60) && Math.random() < 0.08) bot.press.add(a); });
        }
      }
      const hp0 = P.hp;
      try { G.step(1 / 60, 4); } catch (e) { window.__simOn = false; P.hurt = oh; throw e; }
      healed += Math.max(0, P.hp - hp0);
      closeD(); t += 4 / 60;
    }
    window.__simOn = false; P.hurt = oh;
    const left = mine().length;
    return { secs: +t.toFixed(1), taken: Math.round((taken / P.maxHp) * 100), left };
  }
  const roads = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'];
  function pickEncs() {
    const out = [];
    for (const r of roads) {
      const t = W.debug.trails.find((tr) => tr.dest.id === r);
      const e = W.encounters.filter((en) => !en.first && en.fam === r && en.members.length >= 4);
      if (e.length) out.push(e[Math.floor(e.length / 2)]);
    }
    return out;
  }
  window.__sim = { makeSanta, fight, pickEncs, D, G };
  return 'ready';
}
