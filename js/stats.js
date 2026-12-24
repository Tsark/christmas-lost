// What the hero is made of, line by line, for the ability menu and the inventory.
// Each group: { name, rows: [label, main text, added text or ''] }.
import { SLOT_KEYS, slotsAt } from './abilities.js';
import { SETS, setsWorn } from './gear.js';
const r = Math.round, pct = (x) => r(x * 100) + '%';
// the default attack: [name, damage, finishing blow or 0, seconds between, kind]
const BASIC = { classic: ['Cane Swing', 1, 0, 0.38, 'm'], crunch: ['Candy Cane Combo', 1.5, 2.55, 0.36, 'm'], magic: ['Frost Bolt', 1.1, 0, 0.34, 'r'], elf: ['Toy Bow', 0.95, 0, 0.32, 'r'], reindeer: ['Antler Toss', 1.4, 2.94, 0.38, 'm'], krampus: ['Chain Lash', 1.3, 0, 0.42, 'm'], yeti: ['Big Paws', 1.5, 2, 0.47, 'm'], snowman: ['Coal Toss', 1, 0, 0.36, 'r'], direwolf: ['Bite, Bite, Claw', 1.25, 2.5, 0.33, 'm'], lostboy: ['Folded Stars', 1.05, 0, 0.36, 'r'], huntsman: ['Knife', 1.25, 1.6, 0.29, 'm'] };
const added = (v, d = 0) => (Math.abs(v) < 0.05 ? '' : (v > 0 ? '+' : '') + (d ? v.toFixed(d) : r(v)));
export function heroStats(P) {
  const K = P.kit().pas, k = (n) => K[n] || 0, g = P.gs(), B = BASIC[P.path || 'classic'], all = 1 + k('all'), kind = (q) => 1 + k(q === 'm' ? 'melee' : 'ranged');
  const natural = P._b.power, pw = natural + g.power, bolts = P.path === 'magic' ? 1 + r(k('split')) : 1, hit = (m, q) => pw * m * kind(q) * all, blade = g.specials.has('ember') && B[4] === 'm' ? 1.15 : 1;
  const base = natural * B[1], one = (hit(B[1], B[4]) * blade) / Math.pow(bolts, 0.42);
  const attack = [[B[0], String(r(base)), added(one - base)]];
  if (B[2]) attack.push(['Finishing blow', String(r(natural * B[2])), added(hit(B[2] + (P.path === 'crunch' ? 1.5 : 1.4) * k('hook'), B[4]) * blade - natural * B[2])]);
  if (P.path === 'huntsman') { const b = natural * 1.2; attack.push(['Bow', String(r(b)), added(hit(1.2, 'r') - b)]); }
  if (bolts > 1) attack.push(['Bolts at once', String(bolts), '']);
  attack.push(['Attacks a second', (1 / B[3]).toFixed(1), added(((1 + k('atk')) * (1 + k('katk')) - 1) / B[3], 1)]);
  if (k('crit')) attack.push(['Lucky blows', pct(k('crit')), '']);
  const abil = [];
  SLOT_KEYS.slice(0, slotsAt(P.level)).forEach((s, i) => {
    const a = P.kit().act[s], id = P.slots[i];
    if (a) abil.push([`${P.slotName ? P.slotName(i) : s}  ${a.ab.name}`, a.S.dmg ? String(r(hit(a.S.dmg, a.ab.kind))) : '-', `${(a.S.cd * P.recharge()).toFixed(1)}s`, 'cd']);
    else if (id && P.passiveName) abil.push([P.passiveName(id), 'passive', '']);
  });
  const hpN = P._b.maxHp, arm = P.armorTotal();
  let taken = 30 / (30 + Math.max(0, arm)); if (P.path === 'crunch') taken *= 0.75; if (P.char === 'reindeer') taken *= 0.85; if (P.char === 'yeti') taken *= 0.8; taken *= (1 - g.resist) * (1 - Math.min(0.4, k('resist')));
  const regen = g.regen + k('regen'), sp = P._b.speed, live = P.speed * (P.boons?.phone ? 1.1 : 1), mob = P.mobilityMult();
  const surv = [['Health', String(r(hpN)), added(P.maxHp - hpN)], ['Armor', String(r(P._b.armor)), added(arm - P._b.armor)], ['Damage blocked', pct(1 - taken), ''], ['Health a second', '0', added(regen, 1)]];
  if (k('moveRegen')) surv.push(['  while moving', '0', added(regen + k('moveRegen'), 1)]);
  const leech = (P.path === 'crunch' ? 0.02 : 0) + (g.specials.has('leech') ? 0.03 : 0) + k('leech');
  if (leech) surv.push(['Healed by melee', (leech * 100).toFixed(1) + '%', '']);
  if (k('killHeal')) surv.push(['Healed per defeat', (k('killHeal') * 100).toFixed(1) + '%', '']);
  const move = [['Speed', String(r(sp)), added(live - sp)], ['Dash recharge', (2 * mob).toFixed(1) + ' s', ''], ['Roll recharge', (1.5 * mob).toFixed(1) + ' s', '']];
  const luck = P.cookieBonus(); if (luck) move.push(['Extra cookies', pct(luck), '']);
  const worn = setsWorn(P.gear), sets = Object.keys(worn).filter((id) => worn[id] > 1).map((id) => [SETS[id].name, `${Math.min(4, worn[id])} of 4`, '']);
  return [...(sets.length ? [{ name: 'Sets', rows: sets }] : []), { name: 'Attack', rows: attack }, { name: 'Damage per hit', rows: abil.length ? abil : [['Nothing selected yet', '', '']] }, { name: 'Survival', rows: surv }, { name: 'Movement', rows: move }];
}
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export const statsHtml = (P) => heroStats(P).map((g) => `<h3>${g.name}</h3>` + g.rows.map(([a, b, c, k]) => `<div class="st"><span>${esc(a)}</span><span>${esc(b)}${c ? ` <i class="${k || ''}">${esc(c)}</i>` : ''}</span></div>`).join('')).join('');
