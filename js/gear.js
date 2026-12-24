// Weapons and armor: 30 weapons (swords for Christmas Crunch, wands for Arctic Magic) and 30 pieces
// of armor (hats, robes, boots). Five rarities, by tier. Blue items and better carry a special;
// gold weapons also give a castable ability on its own key.
//
// Stats: power (damage), hp (max health), armor (less damage per hit), speed (walking),
// cdr (abilities recharge faster, 0.1 = 10%), resist (share of damage shrugged off), regen (health/s).
import { PixBuf, col, hash2 } from './util.js';

export const RARITY = [null,
  { name: 'Common', color: '#e8e2d4', price: 15 },
  { name: 'Uncommon', color: '#7ad07a', price: 35 },
  { name: 'Rare', color: '#6ab0ff', price: 70 },
  { name: 'Epic', color: '#c98aff', price: 140 },
  { name: 'Legendary', color: '#ffd36b', price: 260 },
];
export const SLOT_NAMES = { weapon: 'Weapon', hat: 'Hat', robe: 'Robe', boots: 'Boots' };

export const SPECIALS = {
  cleave: 'Swings sweep a much wider arc and reach a little farther.',
  quake: 'The third blow of every combo sends out a small shockwave.',
  leech: 'Melee hits heal Santa for 3% of the damage dealt.',
  ember: 'Blows burn hotter: +15% melee damage.',
  chill: 'Blows slow whatever they hit.',
  pierce: 'Frost Bolts fly straight through foes.',
  chain: 'Frost Bolts leap to a second foe nearby.',
  frost: 'Frost Bolts slow longer, and sometimes freeze a foe solid.',
  thorns: 'Foes that strike Santa up close take half the damage back.',
  iceguard: 'One hit in seven glances off completely.',
  luck: 'Finds half again as many cookies.',
  starlight: 'Santa earns 10% more experience.',
  sprint: 'Dash and roll recharge 25% faster.',
  featherfall: 'Rolls are longer and safer.',
  warmth: 'A steady warmth: regenerates health.',
  avalanche: 'For a moment after every roll, every blow lands with the weight of an avalanche: two and a half times the damage.',
  coaleyes: 'Every few seconds its coal eyes flare, and a burning coal flies at the nearest foe.',
};
export const ACTIVES = {
  bells: { name: 'Sleigh-Bell Shockwave', cd: 12, desc: 'A ringing shockwave that hurts and stuns everything around Santa.' },
  stampede: { name: 'Stampede', cd: 10, desc: 'A long, thundering reindeer charge that bowls foes over.' },
  hearth: { name: 'Hearthfire', cd: 16, desc: 'A ring of fire around Santa that also heals him by a quarter.' },
  starfall: { name: 'Starfall', cd: 12, desc: 'Stars rain down around the aimed spot.' },
  nova: { name: 'Frost Nova', cd: 12, desc: 'Freezes and hurts every foe near Santa.' },
  comet: { name: 'Comet', cd: 9, desc: 'A huge bolt that punches through everything in its path.' },
};

// [id, name, tier, stats, special, active, look]
const W = (id, name, tier, kind, stats, special, active, look) => ({ id, name, tier, slot: 'weapon', kind, stats, special, active, look });
const A = (id, name, tier, slot, stats, special, look) => ({ id, name, tier, slot, stats, special, look });
const LIST = [
  // swords
  W('caneclub', 'Candy Cane Cudgel', 1, 'sword', { power: 2 }, null, null, ['#d8433b', '#f5f1ea']),
  W('icicleshiv', 'Icicle Shiv', 1, 'sword', { power: 3, speed: 2 }, null, null, ['#bfe9ff', '#5b94cd']),
  W('hatchet', "Woodcutter's Hatchet", 1, 'sword', { power: 4 }, null, null, ['#a8adb8', '#8a5a3a']),
  W('runnerblade', 'Sled-Runner Blade', 2, 'sword', { power: 5, speed: 3 }, null, null, ['#d4a84a', '#7a1e1c']),
  W('pepsaber', 'Peppermint Saber', 2, 'sword', { power: 6 }, null, null, ['#f5f1ea', '#d8433b']),
  W('nutmace', "Nutcracker's Mace", 2, 'sword', { power: 7, armor: 1 }, null, null, ['#c4342e', '#d4a84a']),
  W('frostsword', 'Frostforged Shortsword', 3, 'sword', { power: 9 }, 'chill', null, ['#9fdcff', '#2d5fc0']),
  W('gingercleaver', 'Gingerbread Cleaver', 3, 'sword', { power: 10, hp: 15 }, 'leech', null, ['#b8743a', '#f5f1ea']),
  W('bellhammer', 'Bellhollow Hammer', 3, 'sword', { power: 11 }, 'quake', null, ['#d4a84a', '#5c3a27']),
  W('keeperbrand', "Lantern-Keeper's Brand", 4, 'sword', { power: 13, regen: 0.6 }, 'ember', null, ['#ff8a2a', '#3a2a1a']),
  W('antlerglaive', 'Reindeer Antler Glaive', 4, 'sword', { power: 14, speed: 5 }, 'cleave', null, ['#c9a54a', '#7a4a22']),
  W('auroraedge', 'Aurora Edge', 4, 'sword', { power: 15, cdr: 0.1 }, 'chill', null, ['#6dffb0', '#8a4ac0']),
  W('krampusbane', 'Krampus-Bane', 5, 'sword', { power: 18, resist: 0.08 }, 'cleave', 'bells', ['#ffe066', '#7a1e1c']),
  W('cometshorn', "Comet's Horn", 5, 'sword', { power: 17, speed: 8 }, 'leech', 'stampede', ['#fff1b0', '#c4342e']),
  W('firstcandle', 'The First Candle', 5, 'sword', { power: 20, regen: 1 }, 'ember', 'hearth', ['#ffd36b', '#d8433b']),
  // wands
  W('birchtwig', 'Birch Twig', 1, 'wand', { power: 2 }, null, null, ['#efe6d2', '#7fe9ff']),
  W('pinewand', 'Pinecone Wand', 1, 'wand', { power: 3, cdr: 0.03 }, null, null, ['#8a5a3a', '#7ad07a']),
  W('globerod', 'Snowglobe Rod', 1, 'wand', { power: 3, hp: 10 }, null, null, ['#5c3a27', '#bfe9ff']),
  W('hollysprig', 'Holly Sprig', 2, 'wand', { power: 5, regen: 0.4 }, null, null, ['#3f7a4a', '#d8433b']),
  W('frostfeather', 'Frost Feather', 2, 'wand', { power: 6 }, null, null, ['#f5f1ea', '#9fdcff']),
  W('glimmerwand', 'Glimmerstone Wand', 2, 'wand', { power: 6, cdr: 0.06 }, null, null, ['#5c3a27', '#c98aff']),
  W('iciclescepter', 'Icicle Scepter', 3, 'wand', { power: 8 }, 'pierce', null, ['#d4a84a', '#bfe9ff']),
  W('starbranch', 'Starlight Branch', 3, 'wand', { power: 9 }, 'chain', null, ['#8a5a3a', '#ffe066']),
  W('owlquill', 'Owl-Post Quill', 3, 'wand', { power: 9, speed: 4, cdr: 0.06 }, 'frost', null, ['#efe6d2', '#5b94cd']),
  W('grandlantern', "Grandmothers' Lantern", 4, 'wand', { power: 12, regen: 1, cdr: 0.08 }, 'frost', null, ['#d4a84a', '#6dffb0']),
  W('northwind', 'Northwind Staff', 4, 'wand', { power: 13, speed: 4 }, 'pierce', null, ['#a8adb8', '#9fdcff']),
  W('auroraprism', 'Aurora Prism', 4, 'wand', { power: 14 }, 'chain', null, ['#8a4ac0', '#6dffb0']),
  W('starfallsceptre', 'Starfall Sceptre', 5, 'wand', { power: 17 }, 'chain', 'starfall', ['#ffd36b', '#2d5fc0']),
  W('winterheart', 'Winter Heart', 5, 'wand', { power: 18, resist: 0.08 }, 'frost', 'nova', ['#e3f3ff', '#5b94cd']),
  W('comettail', 'Comet Tail Wand', 5, 'wand', { power: 16, cdr: 0.12 }, 'pierce', 'comet', ['#fff1b0', '#ff8a2a']),
  // hats
  A('beanie', 'Knit Beanie', 1, 'hat', { armor: 1, hp: 5 }, null, ['#c4342e', '#f5f1ea']),
  A('earmuffs', 'Earmuffs', 1, 'hat', { armor: 1, speed: 2 }, null, ['#e8a0a8', '#a8adb8']),
  A('antlerband', 'Reindeer Antler Band', 2, 'hat', { hp: 10, speed: 3 }, null, ['#8a5a3a', '#c9a54a']),
  A('keeperhood', "Lantern-Keeper's Hood", 2, 'hat', { armor: 2, regen: 0.4 }, null, ['#5c3a27', '#ffd36b']),
  A('ushanka', 'Fur Ushanka', 3, 'hat', { armor: 3, hp: 15 }, 'warmth', ['#7a5a3a', '#efe6d2']),
  A('bellcap', 'Bellhollow Cap', 3, 'hat', { armor: 2, cdr: 0.05 }, 'luck', ['#3f7a4a', '#d4a84a']),
  A('startop', 'Star-Topped Hat', 4, 'hat', { hp: 20, cdr: 0.05 }, 'starlight', ['#2d5fc0', '#ffe066']),
  A('gingercrown', 'Gingerbread Crown', 4, 'hat', { armor: 3, hp: 20 }, 'luck', ['#b8743a', '#d8433b']),
  A('auroracirclet', 'Aurora Circlet', 5, 'hat', { cdr: 0.1, resist: 0.05, hp: 15 }, 'starlight', ['#6dffb0', '#c98aff']),
  A('oldhat', "Santa's Old Hat", 5, 'hat', { armor: 4, hp: 30, regen: 1 }, 'warmth', ['#d8433b', '#f5f1ea']),
  // robes
  A('patchedcoat', 'Patched Coat', 1, 'robe', { armor: 2 }, null, ['#7a5a3a', '#c4342e']),
  A('woodsjacket', "Woodsman's Jacket", 1, 'robe', { armor: 3, hp: 10 }, null, ['#c4342e', '#1a1a22']),
  A('quiltrobe', 'Quilted Robe', 2, 'robe', { armor: 3, resist: 0.03 }, null, ['#3f7a4a', '#d4a84a']),
  A('hidecoat', 'Reindeer-Hide Coat', 2, 'robe', { armor: 4, hp: 15 }, null, ['#8a5a3a', '#efe6d2']),
  A('vestments', 'Chapel Vestments', 3, 'robe', { armor: 3, regen: 1 }, 'warmth', ['#efe6d2', '#d4a84a']),
  A('snowcloak', 'Snowdrift Cloak', 3, 'robe', { armor: 4, speed: 3 }, 'iceguard', ['#e3f3ff', '#5b94cd']),
  A('apron', "Mrs. Claus' Apron", 4, 'robe', { armor: 5, hp: 25, regen: 0.5 }, 'luck', ['#e8a0a8', '#f5f1ea']),
  A('thornbriar', 'Thornbriar Coat', 4, 'robe', { armor: 5, hp: 10 }, 'thorns', ['#3f5a2a', '#d8433b']),
  A('glimmermail', 'Glimmer Mail', 5, 'robe', { armor: 7, resist: 0.06 }, 'iceguard', ['#c98aff', '#e3f3ff']),
  A('longtablecoat', 'Coat of the Long Table', 5, 'robe', { armor: 6, hp: 40, resist: 0.05 }, 'thorns', ['#7a1e1c', '#ffd36b']),
  // boots
  A('woolsocks', 'Wool Socks', 1, 'boots', { speed: 3 }, null, ['#c4342e', '#efe6d2']),
  A('feltboots', 'Felt Boots', 1, 'boots', { armor: 1, speed: 3 }, null, ['#7a5a3a', '#a8adb8']),
  A('snowshoes', 'Snowshoes', 2, 'boots', { speed: 5 }, null, ['#8a5a3a', '#efe6d2']),
  A('sealskin', 'Sealskin Boots', 2, 'boots', { armor: 2, speed: 4 }, null, ['#5a5a64', '#efe6d2']),
  A('skateboots', 'Ice-Skate Boots', 3, 'boots', { speed: 7 }, 'featherfall', ['#efe6d2', '#bfe9ff']),
  A('herderboots', "Herder's Boots", 3, 'boots', { armor: 2, hp: 10, speed: 4 }, 'sprint', ['#5c3a27', '#c4342e']),
  A('owlslippers', 'Post-Owl Slippers', 4, 'boots', { speed: 8, cdr: 0.04 }, 'sprint', ['#efe6d2', '#d4a84a']),
  A('sledboots', 'Sled Boots', 4, 'boots', { armor: 3, speed: 6 }, 'featherfall', ['#c4342e', '#d4a84a']),
  A('cometboots', 'Comet Boots', 5, 'boots', { speed: 10, resist: 0.04 }, 'sprint', ['#fff1b0', '#ff8a2a']),
  A('lastmile', 'Boots of the Last Mile', 5, 'boots', { armor: 4, hp: 20, speed: 7 }, 'featherfall', ['#3a2a1a', '#ffd36b']),
  // one of a kind: found only in the secret places (never dropped, never sold)
  { ...A('yetimantle', "The Yeti's Mantle", 5, 'robe', { armor: 8, hp: 60, resist: 0.06 }, 'avalanche', ['#eef3f8', '#5a6a8a']), unique: true },
  { ...A('coaltophat', 'Coal-Eyed Top Hat', 5, 'hat', { armor: 4, hp: 25, cdr: 0.08 }, 'coaleyes', ['#2a2a30', '#ff3a2a']), unique: true },
  { ...A('firstrunners', 'Runners of the First Sleigh', 5, 'boots', { armor: 3, speed: 12, cdr: 0.06 }, 'sprint', ['#5c3a27', '#d8433b']), unique: true },
  { ...W('wishblade', 'The Wishing Blade', 5, 'sword', { power: 21, regen: 0.6 }, 'luck', 'starfall', ['#bfe9ff', '#ffd36b']), unique: true },
  { ...W('wishwand', 'The Wishing Wand', 5, 'wand', { power: 19, cdr: 0.1 }, 'luck', 'starfall', ['#bfe9ff', '#ffd36b']), unique: true },
];
export const GEAR = Object.fromEntries(LIST.map((g) => [g.id, g]));

// can this Santa use it? swords for Christmas Crunch, wands for Arctic Magic, either before a path is chosen
export function fits(item, path) {
  if (!item || item.slot !== 'weapon' || !path) return true;
  return ['crunch', 'reindeer', 'krampus', 'yeti', 'direwolf', 'huntsman'].includes(path) ? item.kind === 'sword' : ['magic', 'elf', 'snowman', 'lostboy'].includes(path) ? item.kind === 'wand' : true;
}
export const priceOf = (g) => RARITY[g.tier].price;
export const sellPrice = (g) => Math.max(3, Math.round(priceOf(g) / 3));

// the sum of everything worn
export function gearStats(gear) {
  const s = { power: 0, hp: 0, armor: 0, speed: 0, cdr: 0, resist: 0, regen: 0, specials: new Set(), active: null };
  for (const slot in gear || {}) {
    const g = GEAR[gear[slot]];
    if (!g) continue;
    for (const k in g.stats) s[k] += g.stats[k];
    if (g.special) s.specials.add(g.special);
    if (g.active) s.active = g.active;
  }
  s.cdr = Math.min(0.4, s.cdr); s.resist = Math.min(0.35, s.resist);
  return s;
}
export function statLines(g) {
  const st = g.stats, out = [];
  if (st.power) out.push(`+${st.power} damage`);
  if (st.hp) out.push(`+${st.hp} max health`);
  if (st.armor) out.push(`+${st.armor} armor`);
  if (st.speed) out.push(`+${st.speed} speed`);
  if (st.cdr) out.push(`Abilities recharge ${Math.round(st.cdr * 100)}% faster`);
  if (st.resist) out.push(`Shrugs off ${Math.round(st.resist * 100)}% of damage`);
  if (st.regen) out.push(`Regenerates ${st.regen} health a second`);
  return out;
}

// a random item, by tier band. weights favour the low end of the band.
export function rollItem(minT, maxT, rnd = Math.random, slot = null) {
  const tiers = [];
  for (let t = minT; t <= maxT; t++) tiers.push([t, Math.pow(0.45, t - minT)]);
  let r = rnd() * tiers.reduce((a, b) => a + b[1], 0), tier = minT;
  for (const [t, w] of tiers) { if ((r -= w) <= 0) { tier = t; break; } }
  const pool = LIST.filter((g) => g.tier === tier && !g.unique && (!slot || g.slot === slot));
  return pool[Math.floor(rnd() * pool.length)].id;
}

// ------------------------------------------------------------------ icons (16x16)
const K = (h) => col(h);
const O = K('#120c14');
function icon(g) {
  const pb = new PixBuf(16, 16), [a, b] = g.look.map(K), hi = K('#ffffff');
  const after = []; // details drawn on top of the outline (thin lines would otherwise vanish into it)
  if (g.slot === 'weapon' && g.kind === 'sword') {
    pb.thick(5, 11, 14, 2, 4, a);           // blade
    pb.thick(2, 8, 8, 14, 3, b);            // crossguard
    pb.thick(1.5, 14.5, 4.5, 11.5, 3, b);   // grip
    after.push(() => { pb.line(6, 10, 13, 3, hi); if (g.tier >= 4) { pb.set(15, 0, hi); pb.set(14, 1, a); } });
  } else if (g.slot === 'weapon') {
    pb.thick(2.5, 14.5, 11, 6, 3, K('#7a5a3a')); // the wand
    pb.circle(12, 4, 3.2, b);                     // its stone
    after.push(() => { pb.line(3, 13, 9, 7, K('#a87048')); pb.set(11, 3, hi); pb.set(12, 3, a); if (g.tier >= 3) { pb.set(15, 0, b); pb.set(8, 1, b); pb.set(15, 7, b); } });
  } else if (g.slot === 'hat') {
    pb.poly([[3, 12], [8, 2], [13, 12]], a); pb.rect(2, 11, 12, 3, b); pb.circle(8, 2, 1.6, b);
    if (g.id === 'earmuffs') { pb.rect(2, 8, 12, 2, b); pb.circle(3, 10, 2.5, a); pb.circle(13, 10, 2.5, a); }
  } else if (g.slot === 'robe') {
    pb.poly([[4, 2], [12, 2], [14, 14], [2, 14]], a); pb.rect(7, 2, 2, 12, b); pb.rect(2, 12, 12, 2, b); pb.rect(3, 3, 2, 5, a); pb.rect(11, 3, 2, 5, a);
  } else {
    pb.rect(3, 3, 5, 9, a); pb.rect(3, 10, 11, 4, a); pb.rect(3, 13, 11, 1, b); pb.rect(3, 3, 5, 2, b);
  }
  pb.outline(O);
  for (const f of after) f();
  if (g.unique) { const w = K('#ffffff'); pb.set(1, 1, w); pb.set(0, 1, w); pb.set(2, 1, w); pb.set(1, 0, w); pb.set(1, 2, w); }
  return pb.toCanvas();
}
export function buildGearArt() {
  const out = {};
  for (const g of LIST) out[g.id] = icon(g);
  return out;
}
