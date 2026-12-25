// What the hero is made of, line by line, for the ability menu and the inventory: heroStats (the whole panel), and the
// totals an ability upgrade or a piece of gear would lead to (abilityRows, gearRows).
// Each group of heroStats: { name, rows: [label, main text, added text or ''] }.
import { SLOT_KEYS, slotsAt, facts } from './abilities.js';
import { SETS, setsWorn } from './gear.js';
const r = Math.round, pct = (x) => r(x * 100) + '%';
// the default attack: [name, damage, finishing blow or 0, seconds between, kind]
const BASIC = { classic: ['Cane Swing', 1, 0, 0.38, 'm'], crunch: ['Candy Cane Combo', 1.5, 2.55, 0.36, 'm'], magic: ['Frost Bolt', 1.1, 0, 0.34, 'r'], elf: ['Toy Bow', 0.95, 0, 0.32, 'r'], reindeer: ['Antler Toss', 1.4, 2.94, 0.38, 'm'], krampus: ['Chain Lash', 1.3, 0, 0.42, 'm'], yeti: ['Big Paws', 1.5, 2, 0.47, 'm'], snowman: ['Coal Toss', 1, 0, 0.36, 'r'], direwolf: ['Bite, Bite, Claw', 1.25, 2.5, 0.33, 'm'], lostboy: ['Folded Stars', 1.05, 0, 0.36, 'r'], huntsman: ['Knife', 1.25, 1.6, 0.29, 'm'] };
const added = (v, d = 0) => (Math.abs(v) < 0.05 ? '' : (v > 0 ? '+' : '') + (d ? v.toFixed(d) : r(v)));

// every total, as plain numbers: abilities, gear, sets and rewards all counted
export function numbers(P) {
  const K = P.kit().pas, k = (n) => K[n] || 0, g = P.gs(), B = BASIC[P.path || 'classic'], all = 1 + k('all'), kind = (q) => 1 + k(q === 'm' ? 'melee' : 'ranged');
  const natural = P._b.power, pw = natural + g.power, bolts = P.path === 'magic' ? 1 + r(k('split')) : 1, hit = (m, q) => pw * m * kind(q === 'r' ? 'r' : 'm') * all, blade = g.specials.has('ember') && B[4] === 'm' ? 1.15 : 1;
  const arm = P.armorTotal(), maxHp = P.maxHp;
  let taken = 30 / (30 + Math.max(0, arm)); if (P.path === 'crunch') taken *= 0.75; if (P.char === 'reindeer') taken *= 0.85; if (P.char === 'yeti') taken *= 0.8; taken *= (1 - g.resist) * (1 - Math.min(0.4, k('resist')));
  const mob = P.mobilityMult(), regen = g.regen + k('regen');
  return {
    k, g, B, natural, bolts, hit, maxHp, arm, regen, blocked: 1 - taken,
    one: (hit(B[1], B[4]) * blade) / Math.pow(bolts, 0.42), fin: B[2] ? hit(B[2] + (P.path === 'crunch' ? 1.5 : 1.4) * k('hook'), B[4]) * blade : 0, bow: P.path === 'huntsman' ? hit(1.2, 'r') : 0,
    pace: ((1 + k('atk')) * (1 + k('katk'))) / B[3], crit: k('crit'), moveRegen: k('moveRegen') ? regen + k('moveRegen') : 0,
    leech: (P.path === 'crunch' ? 0.02 : 0) + (g.specials.has('leech') ? 0.03 : 0) + k('leech'), killHeal: k('killHeal') + (g.specials.has('shadow') ? 0.04 : 0),
    speed: P.speed * (P.boons?.phone ? 1.1 : 1), dash: 2 * mob, roll: 1.5 * mob, luck: P.cookieBonus(), quick: 1 / P.recharge() - 1,
    wait: (s) => s * P.recharge(), heal: (f) => maxHp * f * (1 + k('healed')), helper: (hhp, id) => (hhp + maxHp * 0.25) * (1 + k('hhp')) * (id === 'pack' || id === 'toys' ? 1 + 0.05 * (P.level || 1) : 1),
  };
}
export function heroStats(P) {
  const N = numbers(P), { k, B, natural } = N;
  const attack = [[B[0], String(r(natural * B[1])), added(N.one - natural * B[1])]];
  if (B[2]) attack.push(['Finishing blow', String(r(natural * B[2])), added(N.fin - natural * B[2])]);
  if (N.bow) attack.push(['Bow', String(r(natural * 1.2)), added(N.bow - natural * 1.2)]);
  if (N.bolts > 1) attack.push(['Bolts at once', String(N.bolts), '']);
  attack.push(['Attacks a second', (1 / B[3]).toFixed(1), added(N.pace - 1 / B[3], 1)]);
  if (N.crit) attack.push(['Lucky blows', pct(N.crit), '']);
  const abil = [];
  SLOT_KEYS.slice(0, slotsAt(P.level)).forEach((s, i) => {
    const a = P.kit().act[s], id = P.slots[i];
    if (a) abil.push([`${P.slotName ? P.slotName(i) : s}  ${a.ab.name}`, a.S.dmg ? String(r(N.hit(a.S.dmg, a.ab.kind))) : '-', `${N.wait(a.S.cd).toFixed(1)}s`, 'cd']);
    else if (id && P.passiveName) abil.push([P.passiveName(id), 'passive', '']);
  });
  const hpN = P._b.maxHp, sp = P._b.speed;
  const surv = [['Health', String(r(hpN)), added(N.maxHp - hpN)], ['Armor', String(r(P._b.armor)), added(N.arm - P._b.armor)], ['Damage blocked', pct(N.blocked), ''], ['Health a second', '0', added(N.regen, 1)]];
  if (N.moveRegen) surv.push(['  while moving', '0', added(N.moveRegen, 1)]);
  if (N.leech) surv.push(['Healed by melee', (N.leech * 100).toFixed(1) + '%', '']);
  if (N.killHeal) surv.push(['Healed per defeat', (N.killHeal * 100).toFixed(1) + '%', '']);
  const move = [['Speed', String(r(sp)), added(N.speed - sp)], ['Dash recharge', N.dash.toFixed(1) + ' s', ''], ['Roll recharge', N.roll.toFixed(1) + ' s', '']];
  if (N.luck) move.push(['Extra cookies', pct(N.luck), '']);
  const worn = setsWorn(P.gear), sets = Object.keys(worn).filter((id) => worn[id] > 1).map((id) => [SETS[id].name, `${Math.min(4, worn[id])} of 4`, '']);
  return [...(sets.length ? [{ name: 'Sets', rows: sets }] : []), { name: 'Attack', rows: attack }, { name: 'Damage per hit', rows: abil.length ? abil : [['Nothing selected yet', '', '']] }, { name: 'Survival', rows: surv }, { name: 'Movement', rows: move }];
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const statsHtml = (P) => heroStats(P).map((g) => `<h3>${g.name}</h3>` + g.rows.map(([a, b, c, k]) => `<div class="st"><span>${esc(a)}</span><span>${esc(b)}${c ? ` <i class="${k || ''}">${esc(c)}</i>` : ''}</span></div>`).join('')).join('');

/* ---- totals: before, after, and the difference between them ---- */
// the hero's own totals, as [key, label, text]
function totals(P) {
  const N = numbers(P), o = [['one', 'Attack damage', String(r(N.one))]];
  if (N.fin) o.push(['fin', 'Finishing blow', String(r(N.fin))]);
  if (N.bow) o.push(['bow', 'Bow', String(r(N.bow))]);
  o.push(['pace', 'Attacks a second', N.pace.toFixed(1)], ['quick', 'Abilities recharge', pct(N.quick) + ' faster'], ['maxHp', 'Health', String(r(N.maxHp))], ['arm', 'Armor', String(r(N.arm))], ['blocked', 'Damage blocked', pct(N.blocked)], ['regen', 'Health a second', N.regen.toFixed(1)]);
  o.push(['crit', 'Lucky blows', pct(N.crit)], ['leech', 'Healed by melee', (N.leech * 100).toFixed(1) + '%'], ['killHeal', 'Healed per defeat', (N.killHeal * 100).toFixed(1) + '%'], ['speed', 'Speed', String(r(N.speed))], ['dash', 'Dash recharge', N.dash.toFixed(1) + ' s'], ['roll', 'Roll recharge', N.roll.toFixed(1) + ' s'], ['luck', 'Extra cookies', pct(N.luck)]);
  return o;
}
// for these, a smaller number is the better one
const LESS = new Set(['cd', 'dash', 'roll', 'last', 'breath', 'neverleave', 'cold']);
const PART = /^(\D*?)(-?\d+(?:\.\d+)?)(.*)$/;
// damage in special cases is measured against the plain hit until it has a number of its own
const FROM = { exec: 'dmg', bossMul: 'dmg', edge: 'dmg', heldMul: 'dmg', wall: 'dmg' }, FRESH = new Set(['sig', 'wide', 'twice', 'cd']);
// [label, total, difference, 1 better / -1 worse / 0 the same]
function compare(now, next) {
  const was = new Map(now.map((q) => [q[0], q])); if (!was.has('charges')) was.set('charges', ['charges', '', '1']); // (everything can be used once)
  return next.map(([k, label, text]) => {
    const b = PART.exec(text), had = was.get(k) || was.get(FROM[k]), a = had && PART.exec(had[2]);
    if (was.has(k) && had[2] === text) return [label, text, '', 0];
    if (!b || (!had && FRESH.has(k))) return [label, text, '', 1];
    const v = b[2] - (a ? a[2] : 0), d = Math.max(...[a, b].map((q) => (q && q[2].split('.')[1] || '').length)), unit = /^\s*(%|s\b)/.exec(b[3]);
    if (!v) return [label, text, '', 0];
    return [label, text, `${v > 0 ? '+' : '-'}${Math.abs(v).toFixed(d)}${unit ? unit[0] : ''}`, (v > 0) !== LESS.has(k) || !had ? 1 : -1];
  });
}
// a row that has changed shows its new total and the difference, green for better and red for worse
export const rowsHtml = (rows) => rows.map(([a, b, d, s]) => `<div class="st"><span>${esc(a)}</span><span class="${s > 0 ? 'up' : s < 0 ? 'down' : ''}">${esc(b)}${d ? ` (${esc(d)})` : ''}</span></div>`).join('');

// the hero with this much of an ability's snowflake bought, and the ability in a slot (it counts for nothing outside one)
function withFlake(P, id, mask) {
  const c = Object.create(P), n = slotsAt(P.level); c.flakes = { ...P.flakes, [id]: mask }; c.touchKit();
  if (!P.slots.slice(0, n).includes(id)) { const s = P.slots.slice(), i = s.findIndex((v, k) => !v && k < n); s[i >= 0 ? i : n - 1] = id; c.slots = s; }
  return c;
}
// what an ability comes to with these parts, compared with those (now = null: only the totals). `all` lists what stays the same too
export function abilityRows(P, ab, now, next, all = false) {
  const of = (m) => { const c = withFlake(P, ab.id, m), f = m & 1 ? facts(ab, m, numbers(c)) : []; return ab.type === 'p' ? [f, totals(c).map((q) => ['t_' + q[0], ...q.slice(1)])] : [f, []]; };
  const [f1, t1] = of(next), [f0, t0] = now === null ? [f1, t1] : of(now), learn = now === 0;
  // (a passive changes the hero: show the hero's own new totals under what the passive says of itself)
  const rows = [...compare(f0, f1).map((q) => (learn ? [q[0], q[1], '', 1] : q)), ...compare(t0.map((q) => [q[0].slice(2), ...q.slice(1)]), t1.map((q) => [q[0].slice(2), ...q.slice(1)])).filter((q) => q[2]).map((q) => ['Your ' + q[0][0].toLowerCase() + q[0].slice(1), ...q.slice(1)])];
  return all ? rows : rows.filter((q) => q[3]);
}
// the hero's totals with another piece in a slot (id null: nothing there), compared with now. back: compare the other way round
export function gearRows(P, slot, id, back = false) {
  const c = Object.create(P); c.gear = { ...P.gear, [slot]: id }; c._gdirty = true; c._gs = null; c.touchKit();
  const other = totals(c), mine = totals(P);
  return (back ? compare(other, mine) : compare(mine, other)).filter((q) => q[2]);
}
