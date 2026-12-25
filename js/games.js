// The mini games over the river: what they share, Endless Waves, the Boss Challenge and the Lamplighters.
// (The Sled Race has a file of its own, sled.js; the grounds are in land.js and grounds.js.)
//
// How a game is shared: every player runs their own hero and their own fight, exactly like multiplayer in the story.
// One of them is the host (the server says who, and picks another if they go): the host's game owns the foes, their health
// and the clock, and tells the others ten times a second. A guest's blows are sent to the host. Loot is everybody's own.
// Nobody earns experience here. Cookies and gear are kept (saveFor in pvp.js).
import { Enemy, makeElite, AFFIXES } from './combat.js';
import { createBoss, BOSS_INFO } from './bosses.js';
import { Krampus } from './finale.js';
import { FAMILIES } from './mobs.js';
import { corruption, TIER_LEVEL, bossRage } from './difficulty.js';
import { rollItem, GEAR, RARITY } from './gear.js';
import { buildArena, MODE_COLOR } from './land.js';
import { buildHamlet, buildCourse } from './grounds.js';
import { sledGame } from './sled.js';
import { AB, slotsAt } from './abilities.js';
import { countBits } from './flake.js';
const { hypot, min, max, round, floor, abs, cos, sin, PI, ceil } = Math, R = Math.random, TAU = PI * 2, clamp = (v, a, b) => max(a, min(b, v)), now = () => performance.now(), pick = (l) => l[floor(R() * l.length)];

// the numbers to turn when a game is too kind or too cruel
export const PLAY = {
  waves: { hp: 0.62, dmg: 0.5, hpUp: 1.115, dmgUp: 1.075, boss: 26, bossUp: 1.3, bossDmg: 0.5, bossDmgUp: 1.12 },
  trial: { hp: 200, more: 0.8, dmg: 1.0, pace: 1.6, tell: 1.38, shot: 1.38 },
  lamps: { hp: 0.55, dmg: 0.5, night: 240, feed: 26, decay: 1.1, sap: 11 },
};
export const worldFor = (m, art) => {
  const n = m.seats.length;
  if (m.mode === 'sled') return buildCourse(m.seed, art);
  if (m.mode === 'lamps') return buildHamlet(m.seed, art);
  if (m.mode === 'trial') return buildArena('ruins', m.seed, 2, art, { big: 1.12 + 0.05 * n, bare: true, name: 'The Giant\'s Table' });
  return buildArena(['pines', 'ember', 'ruins'][m.seed % 3], m.seed, 4, art, { big: 1.4, name: 'The Last Fence' });
};

export function createGame(P, H, X) {
  // X: { line, remotes, me(), id(), say(text), name }
  const MY = X.id(); X.id = () => MY; // (a new line may bring a new number: the game goes on under the old one)
  const C = H.combat, G = H.game, g = P.match, w = X.world, p = X.me();
  const S = { P, H, C, G, g, w, X, p, art: H.art, kills: 0, cookies0: p.cookies || 0, prizes: [], stats: new Map(), notes: [] };
  const synced = new Map(), felled = new Map(); let uid = 0, tSnap = 0, hits = new Map(), tHits = 0, big = null, told = false;
  S.host = () => P.orphan || g.host === MY;
  S.others = () => [...X.remotes.values()].filter((r) => r.seat && !r.gone);
  S.players = () => [{ id: X.id(), name: P.name, pl: p, me: true, level: p.level }, ...S.others().filter((r) => !r.away).map((r) => ({ id: r.id, name: r.name, pl: r.pl, r, level: r.level }))];
  S.standing = () => S.players().filter((q) => !q.pl.dead);
  S.send = (o, to) => { if (S.others().length) X.line.send({ t: 'g', ...o, ...(to ? { to } : {}) }); };
  S.time = () => (now() - g.t0) / 1000;
  S.big = (text, color = '#ffffff', secs = 2.2, small = '') => { big = { text, color, small, t: secs, max: secs }; };
  S.level = g.seats.reduce((a, s) => a + (s.id === X.id() ? p.level : s.level), 0) / g.seats.length;
  S.tier = TIER_LEVEL.filter((l) => l <= S.level).length - 1; S.cor = corruption(S.tier, S.level); C.ctier = S.tier;
  // the party's strength: power and health, gear and all (each player tells the rest)
  // (pow: about how much one of them does to a single foe in a second: plain blows, and each ability as far as it is built)
  const strength = () => { let act = 0, pas = 0; for (const id of p.slots.slice(0, slotsAt(p.level))) if (id && p.flakes[id] & 1 && AB[id]) { const q = countBits(p.flakes[id]) / 25; if (AB[id].type === 'a') act += 0.3 + 2.6 * q * q; else pas += q; } return { pow: (p._b.power + p.gs().power) * (3 + act) * (1 + 0.14 * pas), hp: p.maxHp }; }; S.stats.set(X.id(), strength());
  S.mean = (k) => { const l = [...S.stats.values()].map((q) => q[k]); return l.reduce((a, b) => a + b, 0) / (l.length || 1); };

  /* ---- foes */
  // a spot at the edge of the ground, out of everybody's reach
  S.rim = (d = 0.9) => { let best = [w.cx, w.cy], bd = -1; for (let k = 0; k < 14; k++) { const a = R() * TAU, x = w.cx + cos(a) * w.rx * d, y = w.cy + sin(a) * w.ry * d; if (w.hitBox(x, y, 9, 5)) continue; const q = min(...S.players().map((o) => hypot(o.pl.x - x, o.pl.y - y))); if (q > 150) return [x, y]; if (q > bd) { bd = q; best = [x, y]; } } return best; };
  const adopt = (e, id) => { e.gid = id; e.minion = true; e.state = e.state === 'idle' ? 'chase' : e.state; e.enc = null; synced.set(id, e); return e; };
  S.foe = (type, x, y, scale, affix) => { const e = new Enemy(type, x, y, null, 0, scale); if (affix) makeElite(e, affix); C.enemies.push(e); C.burst(x, y - 8, ['#2e2c33', '#ff8a2a', '#ffffff'], 12, 60); return adopt(e, 'f' + ++uid + X.id()); };
  S.foes = () => C.enemies.filter((e) => e instanceof Enemy && !e.dead);
  S.clear = () => { for (const e of C.enemies) if (e.onRemove) e.onRemove(C); C.enemies = []; C.proj = C.proj.filter((q) => q.team !== 'enemy'); C.groundFx = []; S.boss = null; };
  // creatures a boss calls: the host's are real, a guest waits to be told about them
  S.spawned = (e) => { if (S.host()) return adopt(e, 'c' + ++uid + X.id()); C.enemies = C.enemies.filter((q) => q !== e); return e; };
  S.target = (e, me) => { const t = mode.target && mode.target(e, me); if (t) return t; let best = null, bd = 1e9; for (const q of S.players()) { if (q.pl.dead) continue; const d = hypot(q.pl.x - e.x, q.pl.y - e.y); if (d < bd) { bd = d; best = q.pl; } } return best || me; };
  S.damage = (was, e, dmg, ang, kb, opts) => {
    const hp0 = e.hp; was(e, dmg, ang, kb, opts); if (mode.local || S.host() || !S.others().length) return;
    const id = e === S.boss ? 'B' : e.gid, d = hp0 - max(0, e.hp); if (!id || !(d > 0)) return;
    e.hitT = now(); const h = hits.get(id) || [id, 0, 0, 0, 0]; h[1] += d; h[2] = max(h[2], opts?.stun || 0); h[3] = max(h[3], opts?.slow || 0); if (e.dead) h[4] = 1; hits.set(id, h);
  };
  S.killed = (e) => { if (mode.local) { if (e.gid) { S.kills++; mode.fell(e); } return; } if (e.gid) { synced.delete(e.gid); felled.set(e.gid, now()); S.kills++; } if (e === S.boss) bossDown(); };
  S.bring = (o) => { // a boss, the same one in everybody's game
    const zone = { x: w.cx, y: w.cy, r: min(w.rx, w.ry * 1.25) / 0.9 * 0.97 }, rage = { ...bossRage(5), ...o.rage }, n = S.players().length, party = { enemyHp: 1, enemyDmg: 1, bossHp: 1, bossDmg: 1, minion: { hp: 1 + 0.2 * S.level } };
    Object.assign(rage, { minHp: S.cor.hp * (o.adds || 0.5), minDmg: S.cor.dmg * (o.adds || 0.5) * 0.8 }); void n; let b;
    if (o.id === 'krampus') { b = new Krampus({ id: 'krampus', x: w.cx, y: w.cy - 60, hp: o.hp, dmg: o.dmg, xp: 0, rage, party, art: H.art.boss, world: w, arena: { x: w.cx, y: w.cy, r: zone.r * 0.9 }, color3: '210,40,60' }); b.state = 'move'; b.swipeCd = 1.2; b.pounceCd = 3.5; b.holdingLetter = false; }
    else b = createBoss(o.id, zone, H.art.boss, w, 5, S.level, party);
    b.rage = rage; b.party = party; b.maxHp = b.hp = o.hp; b.dmg = o.dmg; b.gboss = true; C.enemies.push(b); S.boss = b; w.setArena({ x: w.cx, y: w.cy, r: zone.r * 0.9 });
    G.bossFight = { zone: { id: o.id }, boss: b, here: true }; H.bossBar(o.id === 'krampus' ? 'Krampus' : BOSS_INFO[o.id].name); H.sfx('roar'); C.shake(8); return b;
  };
  const bossOff = () => { G.bossFight = null; H.bossBar(null); w.setArena(null); };
  function bossDown() { const b = S.boss; if (!b) return; S.boss = null; bossOff(); C.proj = C.proj.filter((q) => q.team !== 'enemy'); C.groundFx = []; for (const e of [...C.enemies]) if (!e.dead && e !== b && !(e instanceof Enemy)) { if (e.onRemove) e.onRemove(C); C.enemies = C.enemies.filter((q) => q !== e); } H.sfx('finale', 1); if (mode.bossDown) mode.bossDown(b); }
  // (Krampus is bound, never killed; here he only bows out)
  S.krampusDown = () => { const b = S.boss; if (b && !b.dead) C.kill(b); };

  function snapshot() {
    const l = []; for (const e of C.enemies) if (e.gid && !e.dead) l.push([e.gid, e.type, round(e.x), round(e.y), round(e.hp), e.maxHp, e.dmg, e.affix || 0, e.called ? 1 : 0]);
    const b = S.boss; S.send({ k: 'en', l, b: b && !b.dead ? [round(b.x), round(b.y), round(b.hp), b.maxHp] : 0, m: mode.pack ? mode.pack() : undefined });
  }
  function apply(m) {
    const seen = new Set(), t = now(), n = (v) => (Number.isFinite(+v) ? +v : 0);
    for (const q of (Array.isArray(m.l) ? m.l : []).slice(0, 80)) {
      const [id, type, x, y, hp, maxHp, dmg, affix, called] = q; seen.add(id); if (t - (felled.get(id) || -1e9) < 2500) continue; let e = synced.get(id);
      if (!e) { if (!TYPE_OK(type)) continue; e = new Enemy(type, n(x), n(y), null, 0, { hp: 1, dmg: 1, xp: 0 }); if (AFFIXES.includes(affix)) { e.elite = true; e.affix = affix; } e.maxHp = max(1, n(maxHp)); e.hp = n(hp); e.dmg = n(dmg); C.enemies.push(e); adopt(e, id); if (called && S.boss) { e.summoner = S.boss; e.called = true; } C.burst(e.x, e.y - 8, ['#2e2c33', '#ff8a2a'], 8, 50); continue; }
      const dx = n(x) - e.x, dy = n(y) - e.y; if (hypot(dx, dy) > 80) { e.x += dx; e.y += dy; } else { e.x += dx * 0.3; e.y += dy * 0.3; } e.hp = t - (e.hitT || 0) < 400 ? min(e.hp, n(hp)) : n(hp);
    }
    for (const [id, e] of [...synced]) if (!seen.has(id)) { synced.delete(id); if (!e.dead && C.enemies.includes(e)) { e.gid = null; C.kill(e); S.kills++; } }
    const b = S.boss; if (b && !b.dead) { if (m.b) { const [x, y, hp, mx] = m.b.map(n), dx = x - b.x, dy = y - b.y, far = hypot(dx, dy) > 120; b.x += dx * (far ? 1 : 0.15); b.y += dy * (far ? 1 : 0.15); b.maxHp = mx || b.maxHp; b.hp = t - (b.hitT || 0) < 400 ? min(b.hp, hp) : hp; } else if (t - (S.bossAt || 0) > 1500) { b.hp = 0; C.kill(b); } }
    if (m.m && mode.unpack) mode.unpack(m.m);
  }
  function struckBy(l) { // a guest's blows
    for (const [id, d, stun, slow, dead] of l.slice(0, 60)) {
      const e = id === 'B' ? S.boss : synced.get(id); if (!e || e.dead || !(+d > 0)) continue;
      e.hp -= +d; e.flash = 0.1; if (stun > 0) e.stunT = max(e.stunT || 0, min(4, +stun) * (e.boss ? 0.25 : e.T.big ? 0.7 : 1)); if (slow > 0) e.slowT = max(e.slowT || 0, min(5, +slow));
      C.number(e.x, e.hitRect ? e.y - e.hitRect.h : e.y - 32, round(+d), '#e8d8ff'); if (e.hp <= 0 || (dead && !e.boss)) { if (e.krampus) { e.hp = 1; e.downed = true; } else C.kill(e); }
    }
  }

  /* ---- falling, and being helped up */
  S.rise = (part, x, y) => { p.dead = false; p.hp = round(p.maxHp * part); p.invuln = 2.2; p.graceT = 1; p.vx = p.vy = 0; if (x !== undefined) { p.x = x; p.y = y; H.look(x, y); } C.fx.blast(p.x, p.y, 40, { c: '#ffd36b', hi: '#ffffff', x: ['#ffd36b', '#ffffff'], deep: '#2a1a08' }, 0.7, 1, { cold: false }); H.sfx('finale', 0.6); told = false; };
  function fallen(dt) {
    if (p.dead && !told) { told = true; C.sentries = []; C.burst(p.x, p.y - 12, ['#ffffff', '#d8eeff', '#ffd36b'], 40, 130, 60, 1.2); C.shake(5); H.sfx('death', 0.8); if (S.others().length) X.say('You have fallen. A friend can help you up.'); }
    if (p.dead || mode.nolift) return;
    for (const r of S.others()) { const close = r.pl.dead && !r.away && hypot(r.pl.x - p.x, r.pl.y - p.y) < 30; r.lift = close ? (r.lift || 0) + dt : max(0, (r.lift || 0) - dt * 2); if (r.lift > 2.4) { r.lift = 0; S.send({ k: 'up' }, r.id); r.pl.dead = false; H.sfx('level', 0.6); } }
  }

  /* ---- prizes */
  S.cookies = (n, x = p.x, y = p.y) => { for (let i = 0; i < n; i++) { const a = R() * TAU; C.pickups.push({ x: x + cos(a) * (10 + R() * 34), y: y + sin(a) * (6 + R() * 22), z: 10, vz: 60 + R() * 70, t: 0, mine: true }); } };
  S.pay = (n) => { n = round(n); if (n > 0) p.cookies = (p.cookies || 0) + n; S.paid = (S.paid || 0) + n; };
  S.prize = (a, b) => { const mine = [...p.bag, ...Object.values(p.gear).filter(Boolean)], id = rollItem(a, b, Math.random, null, { path: p.path, games: true, not: mine }); p.bag.push(id); S.prizes.push(id); return id; };
  S.found = (id) => { const it = GEAR[id]; H.ui.banner(`${it.name} (${RARITY[it.tier].name}) is in your bag`); X.say(`Won: ${it.name}.`); H.sfx('key', 0.8); };
  S.finish = (res) => { if (g.over || !S.host()) return; X.line.send({ t: 'done', res }); S.fin(res); };
  S.fin = (res) => {
    if (g.over) return; if (p.dead) { p.dead = false; p.hp = 1; } S.clear(); bossOff(); const o = mode.result(res) || {}; g.over = { at: now(), ...o }; w.interact.length = 0;
    for (const k of C.pickups) if (k.mine && !k.taken) S.pay(1); C.pickups = []; if (o.mood !== 'bad') H.sfx('finale', 0.9); H.save();
  };

  /* ---- every frame */
  S.before = (dt) => { if (mode.before) mode.before(dt); };
  S.after = (dt) => {
    if (big && (big.t -= dt) <= 0) big = null;
    if (g.over) return;
    const pull = mode.free ? 0 : 74; if (pull && !p.dead) for (const k of C.pickups) { const d = hypot(k.x - p.x, k.y - p.y); if (k.t > 0.6 && d < pull && d > 2 && k.kind !== 'item') { const v = min(d, 170 * dt); k.x += ((p.x - k.x) / d) * v; k.y += ((p.y - k.y) / d) * v; } }
    if (!mode.local && S.host()) for (const e of C.enemies) if (e instanceof Enemy && !e.gid && !e.dead) adopt(e, 's' + ++uid + X.id()); // (a splitting foe's halves)
    if (!mode.local && !S.host()) C.enemies = C.enemies.filter((e) => !(e instanceof Enemy) || e.gid);
    fallen(dt); mode.after(dt);
    if (!mode.local && S.others().length) {
      if (S.host()) { if ((tSnap -= dt) <= 0) { tSnap = 0.11; snapshot(); } }
      else if ((tHits -= dt) <= 0 && hits.size) { tHits = 0.1; S.send({ k: 'h', l: [...hits.values()].slice(0, 50).map((q) => [q[0], round(q[1] * 10) / 10, q[2], q[3], q[4]]) }, g.host); hits = new Map(); }
    }
    if ((S.tMe = (S.tMe || 0) - dt) <= 0) { S.tMe = 4; S.stats.set(X.id(), strength()); S.send({ k: 'me', ...strength() }); }
  };
  S.hear = (m) => {
    const from = X.remotes.get(m.id); if (!from) return;
    if (m.k === 'en') { if (m.id === g.host && !S.host()) apply(m); } else if (m.k === 'h') { if (S.host() && Array.isArray(m.l)) struckBy(m.l); }
    else if (m.k === 'up') { if (p.dead) S.rise(0.4); } else if (m.k === 'me') { if (m.pow > 0 && m.hp > 0) S.stats.set(m.id, { pow: min(1e5, +m.pow), hp: min(50000, +m.hp) }); }
    else if (mode.hear) mode.hear(m, from);
  };
  S.left = (id) => { S.stats.delete(id); if (mode.left) mode.left(id); };
  S.onKill = (e) => { if (mode.onKill) mode.onKill(e); };
  S.frozen = () => p.dead || !!g.over || !!(mode.frozen && mode.frozen());
  S.locked = (what) => !g.over && (mode.locks === true || (mode.locks && mode.locks(what)));
  S.struck = (m) => { if (mode.struck) mode.struck(m); };
  S.strike = (e, dmg, ang, kb, opts) => { if (mode.strike) mode.strike(e, dmg, ang, kb, opts || {}); };
  S.drawables = (cx, cy, W, h) => (mode.drawables ? mode.drawables(cx, cy, W, h) : []);
  S.camera = () => (mode.camera ? mode.camera() : null);
  S.take = (it) => { if (it.take) it.take(); };
  S.end = () => { p.bless = null; p._gdirty = true; p.sled = null; bossOff(); C.ctier = 0; };

  /* ---- what is drawn over it all. t: draws outlined text */
  S.drawOver = (ctx, cx, cy, t, text) => {
    for (const r of S.others()) if (r.pl.dead && !r.away) { const x = round(r.pl.x - cx), y = round(r.pl.y - cy); text(ctx, r.name, x, y - 34, '#ff9a8a'); text(ctx, p.dead ? 'has fallen' : 'stand close to help', x, y - 23, '#e8d8b8'); if (r.lift > 0) { const u = r.lift / 2.4; ctx.fillStyle = '#ffd36b'; for (let i = 0; i < 40 * u; i++) { const a = -PI / 2 + (i / 40) * TAU; ctx.fillRect(round(x + cos(a) * 18), round(y - 6 + sin(a) * 12), 2, 2); } } }
    if (!g.over && !mode.local) for (const r of S.others()) if (!r.away) arrow(ctx, r.pl.x - cx, r.pl.y - 14 - cy, r.pl.dead ? '#ff6b5e' : '#7dff9a');
    if (mode.drawOver) mode.drawOver(ctx, cx, cy, t, text);
  };
  // the way to something out of sight
  const arrow = (S.arrow = (ctx, x, y, c) => {
    const W = ctx.canvas.width, h = ctx.canvas.height; if (x > -4 && y > -4 && x < W + 4 && y < h + 4) return; const a = Math.atan2(y - h / 2, x - W / 2), q = min((W / 2 - 14) / max(0.01, abs(cos(a))), (h / 2 - 26) / max(0.01, abs(sin(a)))), ax = W / 2 + cos(a) * q, ay = h / 2 + sin(a) * q;
    for (let i = 0; i < 7; i++) { ctx.fillStyle = i < 2 ? '#ffffff' : c; for (let j = -i; j <= i; j++) ctx.fillRect(round(ax - cos(a) * i - sin(a) * j * 0.7), round(ay - sin(a) * i + cos(a) * j * 0.7), 1, 1); }
  });
  S.drawHud = (ctx, W, h, l, text, huge) => {
    if (!g.over) {
      if (mode.hud) mode.hud(ctx, W, h, l, text, huge);
      if (big) { ctx.globalAlpha = min(1, big.t * 2, (big.max - big.t) * 5 + 0.2); huge(big.text, h * 0.26, big.color, big.text.length > 18 ? 12 : 16); if (big.small) text(ctx, big.small, W / 2, h * 0.26 + 24, '#dfe9f8'); ctx.globalAlpha = 1; }
      if (p.dead) { text(ctx, mode.fallText ? mode.fallText() : S.others().length ? 'You have fallen' : '', W / 2, h - 58, '#ff9a8a'); }
      return;
    }
    const o = g.over, u = min(1, (now() - o.at) / 500), wide = min(W - 20, 320), rows = o.rows || [], pz = S.prizes, H0 = 44 + rows.length * 13 + (pz.length ? 8 + pz.length * 20 : 0), y = round(h * 0.5 - H0 / 2);
    ctx.globalAlpha = 0.88 * u; ctx.fillStyle = '#0c1024'; ctx.fillRect(round(W / 2 - wide / 2), y, wide, H0); ctx.fillStyle = MODE_COLOR[g.mode]; ctx.fillRect(round(W / 2 - wide / 2), y, wide, 2); ctx.globalAlpha = u;
    huge(o.title, y + 13, o.mood === 'bad' ? '#cfe0f6' : '#ffd36b', o.title.length > 17 ? 12 : 16); rows.forEach((q, i) => text(ctx, q[0], W / 2, y + 38 + i * 13, q[1] || '#dfe9f8'));
    pz.forEach((id, i) => { const it = GEAR[id], yy = y + 44 + rows.length * 13 + i * 20, tw = ctx.measureText(it.name).width; ctx.drawImage(H.art.gear[id], round(W / 2 - tw / 2 - 20), yy); text(ctx, it.name, W / 2 + 4, yy + 4, RARITY[it.tier].color); });
    ctx.globalAlpha = 1;
  };
  S.song = () => (g.over ? [g.over.mood === 'bad' ? 'lantern' : 'victory', 0.6] : mode.song ? mode.song() : ['boss', 0.8]);
  S.objective = () => (g.over ? '' : mode.objective ? mode.objective() : '');
  S.earned = () => max(0, (p.cookies || 0) - S.cookies0);
  const mode = S.mode = { waves: wavesGame, trial: trialGame, lamps: lampsGame, sled: sledGame }[g.mode](S);
  return S;
}
const TYPE_OK = (t) => typeof t === 'string' && ALL_TYPES.has(t);
const ALL_TYPES = new Set(['coal', 'ember', 'brute', 'shade', 'wisp', 'gloom', ...Object.values(FAMILIES).flatMap((f) => Object.values(f))]);

/* ---------------------------------------------------------------- blessings
   What Endless Waves offers between one wave and the next: three at a time, one to keep until the run is over.
   add: numbers added to player.bless; sp: a special, like those on gear. */
export const BLESSINGS = [
  { id: 'might', name: 'Heavier Hands', text: '12% more damage', c: '#ff9a5a', add: { power: 0.12 } }, { id: 'heart', name: 'Second Helping', text: '15% more health', c: '#ff8a9a', add: { hp: 0.15 } },
  { id: 'haste', name: 'Quick Fingers', text: 'Attack 10% faster', c: '#ffe066', add: { atk: 0.1 } }, { id: 'swift', name: 'Dry Socks', text: 'Move 8% faster', c: '#9fdcff', add: { speed: 0.08 } },
  { id: 'focus', name: 'Clear Head', text: 'Abilities recharge 10% faster', c: '#c98aff', add: { cdr: 0.1 } }, { id: 'warm', name: 'Coal in the Pocket', text: 'Heal 0.6% of your health a second', c: '#7dff9a', add: { regen: 0.006 } },
  { id: 'hide', name: 'Extra Layer', text: 'Take 8% less damage', c: '#b8c8e0', add: { resist: 0.08 } },
  { id: 'leech', name: 'Hot Cider', text: 'Close blows heal you a little', c: '#ff6b5e', sp: 'leech', melee: true }, { id: 'timber', name: 'Good Swing', text: 'Every fifth blow lands twice as hard', c: '#e0b070', sp: 'timber' },
  { id: 'frostbite', name: 'Bitter Cold', text: '15% more damage to the slowed and frozen', c: '#bfe9ff', sp: 'frostbite' }, { id: 'packheart', name: 'Running Hot', text: 'Each defeat quickens you, five times over', c: '#ff8a4a', sp: 'packheart' },
  { id: 'encore', name: 'Once More', text: 'One ability in five comes straight back', c: '#ffe9a0', sp: 'encore' }, { id: 'toll', name: 'The Big Bell', text: 'Every fourth ability rings, and stuns', c: '#ffd36b', sp: 'toll' },
  { id: 'brambles', name: 'Burrs', text: 'What strikes you up close is struck back', c: '#7ad07a', sp: 'brambles' }, { id: 'trail', name: 'Hot Heels', text: 'Dashing burns what you pass through', c: '#ff7a3a', sp: 'comettrail' },
  { id: 'lamp', name: 'A Lamp Left On', text: 'Low on health, it heals you. Every 45 s', c: '#ffcf7a', sp: 'lastlamp' }, { id: 'feast', name: 'Crumbs', text: 'Cookies heal more and give you strength', c: '#cf8c4a', sp: 'feast' }, { id: 'lights', name: 'Northern Lights', text: 'Each ability cast makes the next blows harder', c: '#6dffb0', sp: 'aurorawake' },
];
const bless = (p, B) => { const b = p.bless || {}, frac = p.hp / p.maxHp; for (const k in B.add || {}) b[k] = (b[k] || 0) + B.add[k]; if (B.sp) (b.sp = b.sp || new Set()).add(B.sp); (b.got = b.got || []).push(B); p.bless = b; p._gdirty = true; p.hp = max(p.hp, frac * p.maxHp); };

/* ---------------------------------------------------------------- Endless Waves */
function wavesGame(S) {
  const { C, H, p, w, g } = S, K = PLAY.waves, best0 = H.best('waves'); let n = 0, phase = 'rest', t = 6, queue = [], tSpawn = 0, offer = [], order = [...['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'], 'yeti', 'snowman'].sort((a, b) => hash(a, g.seed) - hash(b, g.seed)), took = 0;
  p.bless = { sp: new Set(), got: [] }; p.inv = { potion: 2 };
  const N = () => S.players().length, fam = () => Object.keys(FAMILIES);
  function muster(k) {
    const F = fam(), f1 = F[(k + g.seed) % F.length], f2 = F[(k * 3 + 1 + g.seed) % F.length], boss = k % 5 === 0, count = min(34, round((5 + k * 1.35) * (1 + 0.45 * (N() - 1)) * (boss ? 0.35 : 1))), out = [];
    const sc = { hp: S.cor.hp * K.hp * K.hpUp ** (k - 1) * (1 + 0.22 * (N() - 1)), dmg: S.cor.dmg * K.dmg * K.dmgUp ** (k - 1) };
    for (let i = 0; i < count; i++) { const role = k >= 3 && i % 7 === 6 ? 'heavy' : R() < 0.34 ? 'shooter' : 'chaser'; out.push([FAMILIES[i % 2 ? f2 : f1][role], sc, R() < min(0.5, 0.035 * (k - 1)) ? pick(AFFIXES) : null]); } return out;
  }
  function begin(k, boss) { // in everybody's game
    n = k; phase = 'fight'; t = 0; settle(); S.big(k % 5 ? `Wave ${k}` : `Wave ${k}: ${BOSS_INFO[order[(k / 5 - 1) % order.length]].name}`, k % 5 ? '#ffffff' : '#ff8a9a', 2.4); H.sfx('warn', 0.8); C.pickups = C.pickups.filter((q) => q.t < 25);
    if (p.dead) S.rise(0.5, w.cx, w.cy + 40); if (boss) { S.bossAt = now(); S.bring(boss); }
  }
  // the three gifts between waves (each player's own)
  function lay() { const have = new Set((p.bless.got || []).filter((b) => b.sp).map((b) => b.id)), pool = BLESSINGS.filter((b) => !have.has(b.id) && !(b.sp && p.has(b.sp)) && !(b.melee && ['magic', 'elf', 'snowman', 'lostboy'].includes(p.path))).sort(() => R() - 0.5).slice(0, 3); offer = pool.map((B, i) => ({ B, x: w.cx + (i - 1) * 104, y: w.cy + 26 + (i === 1 ? 14 : 0), r: 24, label: `Take ${B.name}`, take: () => choose(B) })); w.interact.push(...offer); }
  function choose(B) { if (!offer.length) return; bless(p, B); took++; H.sfx('spell', 0.8); H.sfx('level', 0.5); C.ring(p.x, p.y - 10, 40, B.c, '#ffffff'); H.ui.banner(`${B.name}: ${B.text}`); sweep(); }
  const sweep = () => { for (const o of offer) { const i = w.interact.indexOf(o); if (i >= 0) w.interact.splice(i, 1); } offer = []; };
  const settle = () => { if (offer.length) choose(offer.slice().sort((a, b) => hypot(a.x - p.x, a.y - p.y) - hypot(b.x - p.x, b.y - p.y))[0].B); };
  function cleared(k) { // in everybody's game
    phase = 'rest'; t = k % 5 ? 9 : 13; S.big(`Wave ${k} is over`, '#7dff9a', 2, k % 5 ? 'Choose a gift before the next' : 'A chest, and a gift to choose'); H.sfx('key', 0.7); if (p.dead) S.rise(0.5, w.cx, w.cy + 40); p.hp = min(p.maxHp, p.hp + p.maxHp * 0.15);
    S.cookies(min(26, 3 + k), w.cx, w.cy - 20); if (k % 3 === 0) C.pickups.push({ kind: 'potion', x: w.cx, y: w.cy - 34, z: 16, vz: 110, t: 0 }); lay();
    if (k % 5 === 0) { const b = k / 5; S.found(S.prize(min(5, 2 + b), min(5, 3 + b))); S.pay(15 * b); } if (k > H.best('waves')) H.best('waves', k); H.save();
  }
  return {
    locks: (what) => what === 'abilities' && phase === 'fight',
    after(dt) {
      if (S.time() < 0) return;
      if (S.host()) {
        if (phase === 'rest' && (t -= dt) <= 0) {
          const k = n + 1, boss = k % 5 ? null : { id: order[(k / 5 - 1) % order.length], hp: round(S.mean('pow') * K.boss * K.bossUp ** (k / 5 - 1) * (1 + 0.65 * (N() - 1))), dmg: round(S.mean('hp') * K.bossDmg * K.bossDmgUp ** (k / 5 - 1)), adds: 0.35 + 0.05 * k / 5 };
          queue = muster(k); tSpawn = 0.6; S.send({ k: 'go', n: k, boss }); begin(k, boss);
        } else if (phase === 'fight') {
          if (queue.length && !queue[0]) queue = muster(n).slice(0, queue.length); // (this player has just become the host)
          t += dt; const live = S.foes().length, most = 8 + 3 * N() + min(8, n >> 1);
          if (queue.length && (tSpawn -= dt) <= 0 && live < most) { tSpawn = max(0.25, 0.9 - n * 0.03) / (1 + 0.3 * (N() - 1)); const [type, sc, af] = queue.shift(), [x, y] = S.rim(); S.foe(type, x, y, sc, af); }
          if (!queue.length && !live && !S.boss && t > 1.5) { S.send({ k: 'clear', n }); cleared(n); }
        }
        if (!S.standing().length && (S.gone = (S.gone || 0) + dt) > 1.6) S.finish({ n: phase === 'fight' ? n - 1 : n }); else if (S.standing().length) S.gone = 0;
      } else if (phase === 'rest') t = max(0, t - dt);
    },
    pack: () => [n, phase === 'rest' ? 1 : 0, round(t * 10) / 10, queue.length], unpack(q) { if (q[0] === n && (phase === 'rest') === !!q[1]) { t = q[2]; queue.length = min(60, max(0, q[3] | 0)); } else if (q[0] > n || (q[0] === n && q[1] && phase === 'fight')) { n = q[0]; phase = q[1] ? 'rest' : 'fight'; } },
    hear(m) { if (m.id !== g.host) return; if (m.k === 'go' && m.n > 0) begin(m.n | 0, m.boss && ['krampus', ...order].includes(m.boss.id) ? { ...m.boss, hp: +m.boss.hp || 1, dmg: +m.boss.dmg || 1 } : null); else if (m.k === 'clear') cleared(m.n | 0); },
    drawOver(ctx, cx, cy, tm, text) {
      for (const o of offer) {
        const x = round(o.x - cx), y = round(o.y - cy), bob = round(sin(tm * 2.4 + o.x) * 2), near = hypot(p.x - o.x, p.y - o.y) < 60; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(x, y - 16, 0, x, y - 16, 26); gr.addColorStop(0, o.B.c + '99'); gr.addColorStop(1, o.B.c + '00'); ctx.fillStyle = gr; ctx.fillRect(x - 26, y - 42, 52, 52); ctx.restore();
        ctx.fillStyle = '#120c14'; ctx.fillRect(x - 7, y - 23 + bob, 15, 14); ctx.fillStyle = o.B.c; ctx.fillRect(x - 6, y - 22 + bob, 13, 12); ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(x - 1, y - 22 + bob, 3, 12); ctx.fillRect(x - 6, y - 18 + bob, 13, 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 4, y - 25 + bob, 3, 3); ctx.fillRect(x + 2, y - 25 + bob, 3, 3);
        text(ctx, o.B.name, x, y - 28, o.B.c); if (near) text(ctx, o.B.text, clamp(x, ctx.measureText(o.B.text).width / 2 + 4, ctx.canvas.width - ctx.measureText(o.B.text).width / 2 - 4), y - 48, '#ffffff');
      }
    },
    hud(ctx, W, h, l, text) {
      text(ctx, n ? `Wave ${n}` : 'Get ready', W / 2, 22, '#ffffff'); if (phase === 'rest') text(ctx, `Next in ${ceil(t)}`, W / 2, 33, '#ffd36b'); else if (!S.boss) text(ctx, `${S.foes().length + queue.length} left`, W / 2, 33, '#bcd0ec');
      (p.bless.got || []).slice(-22).forEach((b, i) => { ctx.fillStyle = '#120c14'; ctx.fillRect(7 + l + (i % 11) * 8, 46 + floor(i / 11) * 8, 7, 7); ctx.fillStyle = b.c; ctx.fillRect(8 + l + (i % 11) * 8, 47 + floor(i / 11) * 8, 5, 5); });
    },
    song: () => (phase === 'rest' ? ['lantern', 1] : S.boss ? [S.boss.phase > 1 ? 'boss2' : 'boss', 0.8] : [n >= 10 ? 'boss2' : 'boss', 0.8]),
    objective: () => (phase === 'rest' ? (offer.length ? 'Choose a gift' : '') : ''),
    fallText: () => (S.others().length ? 'You have fallen. The next wave brings you back, or a friend can' : ''),
    result(res) { const k = max(0, (res?.n ?? n - 1) | 0); S.pay(k * 4); if (k >= 10) S.prize(4, 5); if (k > best0) H.best('waves', k); return { title: k ? `${k} wave${k > 1 ? 's' : ''} held` : 'Overrun', mood: k > 2 ? '' : 'bad', rows: [[k > best0 && k ? 'Your best so far!' : `Your best: ${max(best0, k)}`, k > best0 ? '#ffe066' : '#9fb0c8'], [`+${S.earned()} cookies`, '#e0b070'], [`${S.kills} foes, ${took} gift${took === 1 ? '' : 's'}`]] }; },
  };
}
const hash = (s, seed) => { let h = seed >>> 0; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 2654435761) >>> 0; return h; };

/* ---------------------------------------------------------------- the Boss Challenge */
function trialGame(S) {
  const { C, H, p, w, g } = S, K = PLAY.trial, id = g.boss || 'phone', name = id === 'krampus' ? 'Krampus' : BOSS_INFO[id].name; let on = false, tStar = 5, tired = 0, won = false, tGo = 0;
  p.inv = { potion: 2 };
  const start = (o) => { on = true; S.bossAt = now(); const b = S.bring(o); b.y = w.cy - 70; S.big(name, '#ffe066', 3, 'as you have never seen it'); };
  // the roof comes in: marks on the floor, then ice
  function stars(n) { for (let k = 0; k < n; k++) { const a = R() * TAU, d = k ? 26 + R() * 96 : R() * 10, x = p.x + cos(a) * d + p.vx * 0.35, y = p.y + sin(a) * d * 0.7 + p.vy * 0.35, dmg = S.boss.dmg * 0.55; C.groundFx.push({ x, y, r: 19, t: 1.0, max: 1.0,
    update(dt, pl, c, q) { if (!q.done && q.t < 0.08) { q.done = true; H.sfx('shatter', 0.5); c.burst(q.x, q.y - 4, ['#ffffff', '#ffe066', '#bfe9ff'], 12, 90); if (hypot(pl.x - q.x, (pl.y - q.y) * 1.3) < q.r + 3) pl.hurt(dmg, q.x, q.y - 20, c); } },
    draw(ctx, cx, cy, t, q) { const u = 1 - q.t / q.max, X = round(q.x - cx), Y = round(q.y - cy); ctx.fillStyle = `rgba(40,20,10,${0.25 + 0.35 * u})`; for (let i = -6; i <= 6; i++) { const W = round(q.r * u * Math.sqrt(1 - (i / 7) ** 2)); ctx.fillRect(X - W, Y + i, W * 2, 1); } ctx.fillStyle = `rgba(255,224,102,${0.4 + 0.6 * u})`; for (let i = 0; i < 22; i++) { const a2 = (i / 22) * TAU; ctx.fillRect(round(X + cos(a2) * q.r), round(Y + sin(a2) * q.r * 0.5), 2, 1); } const iy = round(Y - (1 - u) * 170); ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 1, iy - 14, 3, 14); ctx.fillStyle = '#ffe066'; ctx.fillRect(X - 3, iy - 8, 7, 5); } }); } }
  return {
    locks: true,
    after(dt) {
      const t = S.time(); if (t < 0) return;
      if (S.host() && !on) { const n = S.players().length, o = { id, hp: round(S.mean('pow') * K.hp * (1 + K.more * (n - 1))), dmg: round(S.mean('hp') * K.dmg), rage: { pace: K.pace, tell: K.tell, shot: K.shot, every: 10, count: 3 + n, cap: 6 + n * 2, heavy: true, elite: 0.35 }, adds: 0.6 }; S.send({ k: 'boss', o }); start(o); }
      const b = S.boss; if (b && !b.dead && !p.dead) {
        if ((tStar -= dt) <= 0 && !(b.transT > 0)) { tStar = [4.4, 3.4, 2.5, 2.2, 1.9][min(4, b.phase - 1)]; stars(2 + b.phase); H.sfx('warn', 0.25); }
        // it does not get tired. You do
        const q = floor(max(0, (t - 330) / 20)); if (q > tired) { tired = q; b.dmg = round(b.dmg * 1.1); if (q === 1) H.ui.banner(`${name} is losing patience`); }
      }
      if (won && (tGo += dt) > 2.6) S.finish({ won: true, t: round(t) });
      if (S.host() && !won && on && !S.standing().length && (S.gone = (S.gone || 0) + dt) > 1.6) S.finish({ won: false, left: S.boss ? round((100 * S.boss.hp) / S.boss.maxHp) : 0 }); else if (S.standing().length) S.gone = 0;
    },
    bossDown() { won = true; S.big(`${name} bows out`, '#ffe066', 2.6); C.shake(12); for (let k = 0; k < 6; k++) C.later(k * 0.25, () => C.burst(w.cx + (R() - 0.5) * 260, w.cy + (R() - 0.5) * 160, ['#ffe066', '#ffffff', '#ff8a9a', '#7dff9a'], 40, 160, 60, 1.4)); },
    hear(m) { if (m.id === g.host && m.k === 'boss' && !on && m.o && m.o.id === id) start({ ...m.o, hp: +m.o.hp || 1, dmg: +m.o.dmg || 1 }); },
    hud(ctx, W, h, l, text) { if (!on) text(ctx, `${name} is waiting`, W / 2, 22, '#ffe066'); },
    song: () => { const b = S.boss; return won ? ['victory', 0.6] : !b ? ['lair', 1] : b.krampus ? [b.phase >= 4 ? 'krampus3' : b.phase >= 2 ? 'krampus2' : 'krampus', 0.8] : [b.phase >= 3 ? 'boss3' : b.phase >= 2 ? 'boss2' : 'boss', 0.8]; },
    result(res) {
      if (res?.won) { const tm = res.t | 0, was = H.best('trial_' + id); S.pay(150); S.prize(5, 6); if (!was || tm < was) H.best('trial_' + id, tm); return { title: `${name} is beaten!`, rows: [[`${floor(tm / 60)}:${String(tm % 60).padStart(2, '0')}${was && tm >= was ? `  (your best: ${floor(was / 60)}:${String(was % 60).padStart(2, '0')})` : '  Your best time!'}`, '#ffffff'], [`+${S.earned()} cookies, and a legend:`, '#e0b070']] }; }
      const left = clamp(res?.left ?? 100, 0, 100); S.pay(5 + (100 - left) * 0.35); return { title: 'Not this time', mood: 'bad', rows: [[`${name} had ${left}% left`, '#ff9a8a'], [`+${S.earned()} cookies for trying`, '#e0b070'], ['It stays until the hour is out', '#9fb0c8']] };
    },
  };
}

/* ---------------------------------------------------------------- the Lamplighters
   Seven cold lamps around a hearth, and a night to get through. Standing beside a lamp feeds its flame; shades come out of
   the dark and pinch it out. Away from any light the cold bites. What still burns at dawn decides the prize. */
function lampsGame(S) {
  const { C, H, p, w, g } = S, K = PLAY.lamps, L = w.lamps, NIGHT = K.night, dark0 = w.dark; let t = 0, tSpawn = 5, act = 0, cold = 0, tFall = 0, sawOut = false; p.inv = { potion: 2 };
  L.forEach((l, i) => { l.f = 0; l.i = i; l.me = { x: l.x, y: l.y + 4, dead: false, slowT: 0, lamp: l, hurt: () => { if (S.host() && l.f > 0) { l.f = max(0, l.f - K.sap); l.hit = 0.3; if (!l.f) out(l); } return true; } }; });
  const out = (l) => { H.sfx('freeze', 0.7); C.burst(l.x, l.y - 36, ['#5b7aa8', '#2c3660', '#ffffff'], 18, 70); if (!g.over) { X('A lamp has gone out'); } }, X = (s) => { S.big('', '#ffffff', 0.01); H.ui.banner(s); };
  const catching = (l) => { H.sfx('spell', 0.6); C.fx.wave(l.x, l.y, 40, { c: '#ffbe6b', hi: '#ffffff' }); C.burst(l.x, l.y - 36, ['#ffd36b', '#ffffff', '#ff8a2a'], 20, 80); };
  const lit = () => L.filter((l) => l.f > 0).length, N = () => S.players().length, HOURS = [[0, 'Eleven o\'clock', 'Light the lamps'], [0.33, 'Midnight', 'Something larger is awake'], [0.7, 'The hour before dawn', 'All of them, now']];
  // is there any light here?
  const inLight = (x, y) => hypot(x - w.hearth.x, y - w.hearth.y) < 150 || L.some((l) => l.f > 0 && hypot(l.x - x, l.y - y) < 60 + l.f * 0.6);
  function shade() {
    const u = t / NIGHT, [x, y] = S.rim(0.93), type = u > 0.33 && R() < 0.13 + 0.1 * u ? 'gloom' : R() < 0.24 ? 'wisp' : 'shade', sc = { hp: S.cor.hp * K.hp * (0.8 + 0.9 * u) * (1 + 0.2 * (N() - 1)), dmg: S.cor.dmg * K.dmg * (0.85 + 0.6 * u) };
    const e = S.foe(type, x, y, sc, u > 0.45 && R() < 0.2 * u ? pick(AFFIXES) : null); eyes(e);
  }
  const eyes = (e) => { if (e.eyed) return; e.eyed = true; const b = e.T.big; e.drawOver = (ctx, cx, cy) => { const X0 = round(e.x - cx), Y = round(e.y - cy - (b ? 22 : e.T.float ? 19 : 14)); ctx.fillStyle = '#d8f2ff'; ctx.fillRect(X0 - (b ? 4 : 2), Y, b ? 3 : 2, b ? 2 : 1); ctx.fillRect(X0 + (b ? 2 : 1), Y, b ? 3 : 2, b ? 2 : 1); }; };
  return {
    nolift: false,
    // a shade makes for the light, unless somebody is in its way
    target(e) {
      if (e.type === 'wisp') return null; const close = S.standing().find((q) => hypot(q.pl.x - e.x, q.pl.y - e.y) < (e.stunT > 0 || e.flash > 0 ? 130 : 58)); if (close) return null;
      if (!e.goal || !(e.goal.f > 0)) { const l = L.filter((q) => q.f > 0).sort((a, b) => hypot(a.x - e.x, a.y - e.y) * (1 + (hash(e.gid || '', a.i) % 7) * 0.14) - hypot(b.x - e.x, b.y - e.y) * (1 + (hash(e.gid || '', b.i) % 7) * 0.14)); e.goal = l[0] || null; } return e.goal ? e.goal.me : null;
    },
    after(dt) {
      if (S.time() < 0) return; t += dt; const u = clamp(t / NIGHT, 0, 1), dawn = clamp((u - 0.86) / 0.14, 0, 1);
      while (act < HOURS.length && u >= HOURS[act][0]) { S.big(HOURS[act][1], '#ffbe6b', 3, HOURS[act][2]); H.sfx('bell', 1); act++; }
      w.dark = dark0 + (0.3 - dark0) * dawn; w.tint = `${round(3 + 50 * dawn)},${round(5 + 18 * dawn)},${round(20 + 28 * dawn)}`;
      for (const e of S.foes()) eyes(e);
      if (S.host()) {
        for (const l of L) { let feed = 0; for (const q of S.standing()) if (hypot(q.pl.x - l.x, q.pl.y - l.y) < 34) feed++; const was = l.f; if (feed) { if (l.f > 0) l.f = min(100, l.f + K.feed * feed * dt); else if ((l.warm = (l.warm || 0) + feed * dt) > 1.5) { l.warm = 0; l.f = 34; } } else { l.warm = max(0, (l.warm || 0) - dt); if (l.f > 0) l.f = max(0, l.f - K.decay * dt); } if (was <= 0 && l.f > 0) catching(l); if (was > 0 && l.f <= 0) out(l); }
        if ((tSpawn -= dt) <= 0 && S.foes().length < 10 + 4 * N()) { tSpawn = max(0.9, 4.2 - 3.0 * u) / (1 + 0.45 * (N() - 1)) * (0.8 + R() * 0.4); shade(); if (u > 0.7 && R() < 0.4) shade(); }
        if (lit()) sawOut = true;
        if (t >= NIGHT) S.finish({ lit: lit(), dawn: true }); else if (t > 48 && !lit() && (S.night = (S.night || 0) + dt) > 4) S.finish({ lit: 0, dawn: false, t: round(t) }); else if (lit()) S.night = 0;
      }
      for (const l of L) { l.hit = max(0, (l.hit || 0) - dt); const f = l.f > 0 ? l.f / 100 : 0; l.light.r = f ? 70 + 70 * f : 1; l.glow.r = f ? 60 + 60 * f : 1; if (f && R() < dt * 3) C.parts.push({ x: l.x + (R() - 0.5) * 6, y: l.y - 38, vx: 0, vy: -14, life: 0.7, max: 0.7, c: '#ffd36b', size: 1, grav: -8 }); }
      // the cold
      if (!p.dead) { if (inLight(p.x, p.y) || dawn > 0.5) { cold = max(0, cold - dt * 3); if (hypot(p.x - w.hearth.x, p.y - w.hearth.y) < 90) p.hp = min(p.maxHp, p.hp + p.maxHp * 0.03 * dt); } else { cold = min(8, cold + dt); if (cold > 5) { p.hp -= p.maxHp * 0.035 * dt; if ((S.shiver = (S.shiver || 0) - dt) <= 0) { S.shiver = 1; C.number(p.x, p.y - 40, round(p.maxHp * 0.035), '#bfe9ff'); H.sfx('freeze', 0.25); } if (p.hp <= 0) { p.hp = 0; p.dead = true; } } } tFall = 0; }
      else if ((tFall += dt) > 8) { S.rise(0.6, w.hearth.x, w.hearth.y + 40); cold = 0; }
    },
    pack: () => [round(t * 10) / 10, ...L.map((l) => round(l.f))], unpack(q) { if (abs(q[0] - t) > 0.6) t = q[0]; L.forEach((l, i) => { const v = clamp(+q[i + 1] || 0, 0, 100); if (l.f <= 0 && v > 0) catching(l); if (l.f > 0 && v <= 0) out(l); if (v < l.f - 6) l.hit = 0.3; l.f = v; }); },
    drawOver(ctx, cx, cy, tm, text) {
      for (const l of L) {
        const x = round(l.x - cx), y = round(l.y - cy), near = !p.dead && hypot(p.x - l.x, p.y - l.y) < 34; if (x > -30 && x < ctx.canvas.width + 30 && y > -30 && y < ctx.canvas.height + 60) { ctx.fillStyle = '#120c14'; ctx.fillRect(x - 14, y - 52, 28, 5); ctx.fillStyle = l.hit > 0 ? '#ffffff' : l.f > 40 ? '#ffd36b' : '#ff8a4a'; if (l.f > 0) ctx.fillRect(x - 13, y - 51, round(26 * l.f / 100), 3); else if (near) text(ctx, 'it is catching...', x, y - 58, '#ffd9a0'); }
        else if (l.f <= 0 || l.hit > 0 || l.f < 25) S.arrow(ctx, x, y - 20, l.f > 0 ? '#ff8a4a' : '#7a8ab0');
      }
      if (cold > 3 && !p.dead) { const a = clamp((cold - 3) / 5, 0, 1), W = ctx.canvas.width, h = ctx.canvas.height, gr = ctx.createRadialGradient(W / 2, h / 2, h * 0.3, W / 2, h / 2, W * 0.62); gr.addColorStop(0, 'rgba(190,226,255,0)'); gr.addColorStop(1, `rgba(190,226,255,${0.5 * a})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, h); if (cold > 4) text(ctx, 'Get back to the light', W / 2, h * 0.36, '#bfe9ff'); }
    },
    hud(ctx, W, h, l, text) {
      // the moon crossing, and seven small lamps under it
      const u = clamp(t / NIGHT, 0, 1), x0 = round(W / 2 - 60); for (let i = 0; i <= 30; i++) { ctx.fillStyle = i / 30 <= u ? '#ffbe6b' : '#3a4a70'; ctx.fillRect(x0 + i * 4, round(32 - sin((i / 30) * PI) * 12), 2, 1); } const mx = round(x0 + 120 * u), my = round(32 - sin(u * PI) * 12); ctx.fillStyle = u > 0.86 ? '#ffd36b' : '#eef4ff'; for (let k = -4; k <= 4; k++) { const q = round(Math.sqrt(16 - k * k)); ctx.fillRect(mx - q, my + k, q * 2 + 1, 1); }
      L.forEach((q, i) => { const x = round(W / 2 - 42 + i * 14); ctx.fillStyle = '#120c14'; ctx.fillRect(x - 3, 38, 7, 9); ctx.fillStyle = q.f > 0 ? (q.hit > 0 ? '#ffffff' : q.f > 40 ? '#ffd36b' : '#ff8a4a') : '#2c3660'; ctx.fillRect(x - 2, 39, 5, 7); });
    },
    song: () => (t / NIGHT > 0.86 ? ['lantern', 2] : t / NIGHT > 0.7 ? ['boss', 1] : ['hollow', 1.5]),
    objective: () => (sawOut || lit() ? 'Keep the lamps lit until dawn' : 'Stand beside a lamp to light it'),
    fallText: () => `You wake by the hearth in ${max(0, ceil(8 - tFall))}`,
    result(res) {
      const k = clamp(res?.lit | 0, 0, LAMPS_N), best = H.best('lamps'); if (!res?.dawn) { S.pay(8); return { title: 'The dark has it', mood: 'bad', rows: [['Every lamp went out', '#9fb0c8'], [`+${S.earned()} cookies`, '#e0b070']] }; }
      S.pay(20 + k * 12); if (k > best) H.best('lamps', k); if (k === LAMPS_N) S.prize(5, 5); else if (k >= 5) S.prize(4, 5); else if (k >= 2) S.prize(3, 4); return { title: 'Morning!', rows: [[k ? `${k} of ${LAMPS_N} lamps still burning` : 'You are still here. The lamps are not', '#ffd36b'], [k > best ? 'Your best night!' : `Your best: ${max(best, k)}`, '#9fb0c8'], [`+${S.earned()} cookies`, '#e0b070']] };
    },
  };
}
const LAMPS_N = 7;
