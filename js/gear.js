// Weapons and armor: swords for Christmas Crunch, wands for Arctic Magic, and hats, robes and boots, nearly
// a hundred and forty pieces in all. Many belong to a set (SETS): two, three or four pieces of one worn together
// give a bonus on top, and the fourth always does something of its own. Seven rarities, by tier. Blue items and better carry a special;
// gold weapons and better also give a castable ability on its own key. Resplendent and Ultra (tiers 6 and 7) come only from
// bosses fought again, Krampus and the Boss Challenge: never from the roads, never from Tinsel.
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
  { name: 'Resplendent', color: '#ff7ab8', price: 480 },
  { name: 'Ultra', color: '#6ffff0', price: 900 },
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
  // what the fourth piece of a set does
  timber: 'Every fifth blow lands twice as hard.',
  frostbite: 'Slowed and frozen foes take 15% more damage.',
  toll: 'Every fourth ability rings a great bell: foes all around are hurt and stunned.',
  lastlamp: 'Falling below a third of your health lights a lamp: it heals a quarter of it and throws foes back. Once every 45 seconds.',
  swiftwing: 'Dash and roll recharge 30% faster, and you leave each one at a run.',
  feast: 'Cookies heal three times as much, and each one gives 15% more damage for 6 seconds.',
  brambles: 'Whatever strikes you up close takes all of the damage back, and is slowed.',
  packheart: 'Each foe defeated gives 6% more damage and 4% more speed for 6 seconds, up to five times over.',
  aurorawake: 'Each ability cast gives 5% more damage for 6 seconds, up to five times over.',
  encore: 'One ability in five recharges the moment it is cast.',
  comettrail: 'Dashing burns: everything you pass through is struck.',
  company: 'You take 15% less damage and heal 1% of your health a second. Friends close by are warmed too.',
  champion: 'Deal 12% more damage, take 12% less, and move 10% faster.',
  midnight: 'Every twelfth blow lands four times as hard.',
  morning: 'Each ability cast heals 4% of your health and gives 8% more damage for 6 seconds, up to three times over.',
  shadow: 'Foes below a third of their health take 35% more damage, and each foe you defeat heals 4% of yours.',
  // on the finest single pieces
  radiant: 'While you are above three quarters of your health, everything you do hits 20% harder.',
  lastember: 'The lower your health, the harder you hit: up to 30% more.',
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
const W = (id, name, tier, kind, stats, special, active, look, shape) => ({ id, name, tier, slot: 'weapon', kind, stats, special, active, look, shape });
const A = (id, name, tier, slot, stats, special, look, shape) => ({ id, name, tier, slot, stats, special, look, shape });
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
  // the rest of the sets (the other pieces of each are further up)
  W('birchrod', "Woodcutter's Switch", 2, 'wand', { power: 5, hp: 8 }, null, null, ['#8a5a3a', '#d8433b']),
  A('woodcap', "Woodcutter's Cap", 1, 'hat', { armor: 1, hp: 8 }, null, ['#c4342e', '#1a1a22'], 'cap'),
  A('woodboots', "Woodcutter's Boots", 2, 'boots', { armor: 2, hp: 8, speed: 3 }, null, ['#5c3a27', '#c4342e']),
  A('frostcap', 'Frosted Cap', 1, 'hat', { hp: 6, speed: 2 }, null, ['#9fdcff', '#f5f9ff'], 'cap'),
  A('frostcoat', 'Frosted Coat', 2, 'robe', { armor: 3, hp: 10 }, null, ['#5b94cd', '#e3f3ff']),
  A('frostboots', 'Frosted Boots', 1, 'boots', { speed: 4 }, null, ['#9fdcff', '#5b94cd']),
  W('bellchime', 'Bellhollow Chime', 3, 'wand', { power: 9, cdr: 0.04 }, 'chain', null, ['#5c3a27', '#d4a84a'], 'bell'),
  A('bellcoat', "Bell-Ringer's Coat", 3, 'robe', { armor: 4, cdr: 0.04 }, null, ['#3f7a4a', '#d4a84a']),
  A('bellboots', "Bell-Ringer's Boots", 3, 'boots', { armor: 2, speed: 5, cdr: 0.03 }, null, ['#3f7a4a', '#d4a84a']),
  W('keepertaper', "Lantern-Keeper's Taper", 4, 'wand', { power: 12, regen: 0.8, hp: 10 }, 'pierce', null, ['#3a2a1a', '#ff8a2a'], 'lantern'),
  A('keepercoat', "Lantern-Keeper's Coat", 3, 'robe', { armor: 4, hp: 15, regen: 0.4 }, null, ['#5c3a27', '#ffd36b']),
  A('keeperboots', "Lantern-Keeper's Boots", 3, 'boots', { armor: 2, speed: 4, regen: 0.4 }, null, ['#3a2a1a', '#ffd36b']),
  W('owltalon', 'Post-Owl Talon', 3, 'sword', { power: 10, speed: 4 }, 'chill', null, ['#efe6d2', '#5b94cd'], 'fang'),
  A('owlhood', 'Post-Owl Hood', 3, 'hat', { hp: 10, speed: 4, cdr: 0.03 }, null, ['#efe6d2', '#5b94cd'], 'hood'),
  A('owlcape', 'Post-Owl Cape', 3, 'robe', { armor: 3, speed: 5 }, 'iceguard', ['#efe6d2', '#8a5a3a']),
  W('gingerspoon', 'Gingerbread Spoon', 3, 'wand', { power: 9, hp: 15 }, 'frost', null, ['#b8743a', '#f5f1ea'], 'spoon'),
  A('gingerboots', 'Gingerbread Boots', 3, 'boots', { armor: 2, hp: 15, speed: 3 }, null, ['#b8743a', '#f5f1ea']),
  W('briarblade', 'Thornbriar Blade', 4, 'sword', { power: 14, armor: 2 }, 'leech', null, ['#7ad07a', '#3f5a2a']),
  W('briarrod', 'Thornbriar Rod', 4, 'wand', { power: 13, armor: 2 }, 'pierce', null, ['#3f5a2a', '#d8433b']),
  A('briarcrown', 'Thornbriar Crown', 4, 'hat', { armor: 4, hp: 15 }, null, ['#3f5a2a', '#d8433b'], 'crown'),
  A('briarboots', 'Thornbriar Boots', 4, 'boots', { armor: 4, speed: 5 }, null, ['#3f5a2a', '#8a5a3a']),
  W('wolffang', 'Wolfwinter Fang', 4, 'sword', { power: 15, speed: 4 }, 'ember', null, ['#e8eef6', '#4a5a78'], 'fang'),
  W('wolfbone', 'Wolfwinter Bone', 4, 'wand', { power: 14, speed: 4 }, 'chain', null, ['#e8e2d4', '#9fdcff']),
  A('wolfhood', 'Wolfwinter Hood', 4, 'hat', { armor: 3, hp: 15, speed: 3 }, null, ['#5a6a8a', '#e8eef6'], 'hood'),
  A('wolfpelt', 'Wolfwinter Pelt', 4, 'robe', { armor: 5, hp: 20 }, 'warmth', ['#5a6a8a', '#e8eef6']),
  A('wolfpaws', 'Wolfwinter Paws', 4, 'boots', { armor: 2, speed: 7 }, 'sprint', ['#5a6a8a', '#2a3a58']),
  A('auroragown', 'Aurora Gown', 5, 'robe', { armor: 5, cdr: 0.08, hp: 20 }, null, ['#3a7a8a', '#6dffb0']),
  A('auroraslippers', 'Aurora Slippers', 4, 'boots', { speed: 7, cdr: 0.05 }, null, ['#6dffb0', '#8a4ac0']),
  W('starblade', "Stargazer's Edge", 5, 'sword', { power: 18, cdr: 0.08 }, 'quake', 'starfall', ['#fff1b0', '#2d5fc0']),
  A('starrobe', "Stargazer's Robe", 5, 'robe', { armor: 5, hp: 25, cdr: 0.06 }, 'iceguard', ['#2d5fc0', '#ffe066']),
  A('starboots', "Stargazer's Boots", 4, 'boots', { speed: 6, cdr: 0.04, hp: 10 }, 'featherfall', ['#2d5fc0', '#ffe066']),
  A('cometcrest', 'Comet Crest', 5, 'hat', { power: 4, speed: 5, hp: 20 }, null, ['#ff8a2a', '#fff1b0'], 'crown'),
  A('cometmantle', 'Comet Mantle', 5, 'robe', { armor: 5, hp: 25, speed: 6 }, null, ['#c4342e', '#ff8a2a']),
  W('secondcandle', 'The Second Candle', 5, 'wand', { power: 18, regen: 1, hp: 15 }, 'pierce', 'hearth', ['#d8433b', '#ffd36b'], 'lantern'),
  A('candlecrown', 'Candle Crown', 5, 'hat', { armor: 4, hp: 35, regen: 0.6 }, null, ['#ffd36b', '#f5f1ea'], 'crown'),
  A('tableboots', 'Hearthside Boots', 5, 'boots', { armor: 5, hp: 25, speed: 5 }, 'warmth', ['#7a1e1c', '#ffd36b']),
  // more legendary pieces. The first five are a set
  W('strokeblade', 'The Twelfth Stroke', 5, 'sword', { power: 19, speed: 5 }, 'quake', 'bells', ['#c9d4ff', '#3a3a7a']),
  W('strokechime', 'Midnight Chime', 5, 'wand', { power: 18, cdr: 0.08 }, 'chain', 'nova', ['#3a3a7a', '#c9d4ff'], 'bell'),
  A('strokehood', 'Midnight Hood', 5, 'hat', { armor: 3, hp: 25, cdr: 0.05 }, null, ['#2e2e62', '#c9d4ff'], 'hood'),
  A('strokecoat', 'Midnight Coat', 5, 'robe', { armor: 6, hp: 30, speed: 4 }, null, ['#2e2e62', '#c9d4ff']),
  A('strokeboots', 'Midnight Boots', 5, 'boots', { armor: 3, speed: 9, cdr: 0.03 }, 'sprint', ['#2e2e62', '#9fb0ff']),
  W('hollythorn', "The Holly King's Thorn", 5, 'sword', { power: 20, armor: 3 }, 'leech', 'stampede', ['#4fae5a', '#d8433b']),
  W('icebreaker', 'The Icebreaker', 5, 'sword', { power: 22 }, 'chill', 'nova', ['#e3f8ff', '#3f74a8']),
  W('shepherdstar', "The Shepherd's Star", 5, 'wand', { power: 19, hp: 20 }, 'frost', 'starfall', ['#8a5a3a', '#fff1b0'], 'star'),
  A('evergreencrown', 'Evergreen Crown', 5, 'hat', { armor: 3, hp: 40, regen: 0.8 }, 'luck', ['#3f7a4a', '#d8433b'], 'crown'),
  A('sleighcap', "Sleigh-Driver's Cap", 5, 'hat', { power: 5, speed: 4, hp: 15 }, 'starlight', ['#7a1e1c', '#d4a84a'], 'cap'),
  A('greatbear', 'Great Bear Pelt', 5, 'robe', { armor: 7, hp: 50 }, 'warmth', ['#5c3a27', '#efe6d2']),
  A('riverboots', 'Riverwalker Boots', 5, 'boots', { speed: 11, cdr: 0.05 }, 'featherfall', ['#2d5fc0', '#bfe9ff']),
  // resplendent. The first five are a set
  W('firstlight', 'First Light', 6, 'sword', { power: 25, hp: 25 }, 'cleave', 'hearth', ['#ffd9ea', '#ff7ab8']),
  W('dawnribbon', 'Ribbon of Dawn', 6, 'wand', { power: 24, cdr: 0.1 }, 'chain', 'comet', ['#ffd9ea', '#ff7ab8'], 'star'),
  A('papercrown', 'Paper Crown', 6, 'hat', { armor: 5, hp: 45, regen: 1 }, 'warmth', ['#ff7ab8', '#ffe9a0'], 'crown'),
  A('morninggown', 'Christmas Morning Gown', 6, 'robe', { armor: 9, hp: 60, resist: 0.05 }, 'iceguard', ['#ffb3d6', '#f5f1ea']),
  A('warmslippers', 'Warm Slippers', 6, 'boots', { armor: 4, speed: 11, hp: 20 }, 'sprint', ['#ff7ab8', '#f5f1ea']),
  W('polaris', 'Polaris', 6, 'sword', { power: 27, speed: 6 }, 'ember', 'starfall', ['#ffffff', '#6ab0ff']),
  W('queensceptre', "The Snow Queen's Sceptre", 6, 'wand', { power: 26, resist: 0.05 }, 'frost', 'nova', ['#c9d4ff', '#e3f8ff']),
  A('choirhalo', 'Choir Halo', 6, 'hat', { power: 5, hp: 35, cdr: 0.12 }, 'starlight', ['#ffe9a0', '#ffffff'], 'crown'),
  A('starcloak', 'Cloak of a Thousand Stars', 6, 'robe', { armor: 8, hp: 55, speed: 8 }, 'featherfall', ['#1c2456', '#ffe9a0']),
  A('cloudboots', 'Cloudstep Boots', 6, 'boots', { speed: 14, cdr: 0.06 }, 'featherfall', ['#e3f3ff', '#ffb3d6']),
  // ultra
  W('firsttree', 'Splinter of the First Tree', 7, 'sword', { power: 33, hp: 50, regen: 1.5 }, 'leech', 'stampede', ['#8dffb0', '#7a5a3a']),
  W('lastcandle', 'The Last Candle', 7, 'wand', { power: 32, cdr: 0.12, regen: 1.2 }, 'pierce', 'hearth', ['#6ffff0', '#ffd36b'], 'lantern'),
  A('midwintercrown', "Midwinter's Crown", 7, 'hat', { power: 8, armor: 6, hp: 60, cdr: 0.06 }, 'radiant', ['#6ffff0', '#ffffff'], 'crown'),
  A('whitenight', 'The White Night', 7, 'robe', { armor: 12, hp: 95, resist: 0.08 }, 'lastember', ['#ffffff', '#6ffff0']),
  A('northstrides', 'Northern Strides', 7, 'boots', { armor: 6, hp: 35, speed: 16, cdr: 0.05 }, 'swiftwing', ['#2a7a8a', '#6ffff0']),
  // what Krampus leaves behind: a set of ultra pieces that nobody else drops
  ...[W('ashchain', 'The Rattling Chain', 7, 'sword', { power: 34, armor: 4 }, 'ember', 'stampede', ['#8a8fa0', '#ff5a3c']), W('ashcenser', 'The Ember Censer', 7, 'wand', { power: 33, hp: 40 }, 'frost', 'comet', ['#4a4652', '#ff5a3c'], 'lantern'),
    A('ashhorns', 'The Broken Horns', 7, 'hat', { power: 9, armor: 6, hp: 55 }, null, ['#2a2430', '#ff5a3c'], 'crown'), A('ashhide', 'The Ashen Hide', 7, 'robe', { armor: 13, hp: 90, regen: 1.5 }, 'thorns', ['#2a2430', '#8a4a3a']),
    A('ashhooves', 'The Cloven Boots', 7, 'boots', { armor: 6, hp: 40, speed: 15 }, 'sprint', ['#2a2430', '#ff5a3c'])].map((g) => ({ ...g, krampus: true })),
  // the Champion's set: won in the mini games of Merrymeet, never dropped and never sold
  ...[W('champblade', "Champion's Blade", 5, 'sword', { power: 21, speed: 4, hp: 15 }, 'leech', 'bells', ['#ffffff', '#ffd36b']), W('champstaff', "Champion's Staff", 5, 'wand', { power: 20, cdr: 0.06, hp: 15 }, 'chain', 'comet', ['#f5f1ea', '#ffd36b'], 'star'),
    A('champlaurel', "Champion's Laurel", 5, 'hat', { power: 4, armor: 4, hp: 30 }, 'luck', ['#ffd36b', '#7ad07a'], 'crown'), A('champmantle', "Champion's Mantle", 5, 'robe', { armor: 7, hp: 45, resist: 0.04 }, 'iceguard', ['#f5f1ea', '#ffd36b']),
    A('champboots', "Champion's Boots", 5, 'boots', { armor: 4, speed: 9, hp: 15 }, 'sprint', ['#f5f1ea', '#d4a84a'])].map((g) => ({ ...g, games: true })),
  // one of a kind: found only in the secret places (never dropped, never sold)
  { ...A('yetimantle', "The Yeti's Mantle", 5, 'robe', { armor: 8, hp: 60, resist: 0.06 }, 'avalanche', ['#eef3f8', '#5a6a8a']), unique: true },
  { ...A('coaltophat', 'Coal-Eyed Top Hat', 5, 'hat', { armor: 4, hp: 25, cdr: 0.08 }, 'coaleyes', ['#2a2a30', '#ff3a2a']), unique: true },
  { ...A('firstrunners', 'Runners of the First Sleigh', 5, 'boots', { armor: 3, speed: 12, cdr: 0.06 }, 'sprint', ['#5c3a27', '#d8433b']), unique: true },
  { ...W('wishblade', 'The Wishing Blade', 5, 'sword', { power: 21, regen: 0.6 }, 'luck', 'starfall', ['#bfe9ff', '#ffd36b']), unique: true },
  { ...W('wishwand', 'The Wishing Wand', 5, 'wand', { power: 19, cdr: 0.1 }, 'luck', 'starfall', ['#bfe9ff', '#ffd36b']), unique: true },
];
export const GEAR = Object.fromEntries(LIST.map((g) => [g.id, g]));

// Sets. Each has a sword and a wand (either counts as its weapon), a hat, a robe and boots. bonus: pieces worn ->
// stats added, or a special of its own.
export const SETS = {
  woodcutter: { name: "The Woodcutter's Things", items: ['hatchet', 'birchrod', 'woodcap', 'woodsjacket', 'woodboots'], bonus: { 2: { power: 2 }, 3: { hp: 20 }, 4: 'timber' } },
  frost: { name: 'First Frost', items: ['icicleshiv', 'frostfeather', 'frostcap', 'frostcoat', 'frostboots'], bonus: { 2: { hp: 12 }, 3: { power: 3 }, 4: 'frostbite' } },
  bell: { name: "The Bell-Ringer's Rounds", items: ['bellhammer', 'bellchime', 'bellcap', 'bellcoat', 'bellboots'], bonus: { 2: { cdr: 0.05 }, 3: { power: 5 }, 4: 'toll' } },
  keeper: { name: "The Lantern-Keeper's Watch", items: ['keeperbrand', 'keepertaper', 'keeperhood', 'keepercoat', 'keeperboots'], bonus: { 2: { regen: 1 }, 3: { hp: 30 }, 4: 'lastlamp' } },
  owl: { name: 'Owl Post', items: ['owltalon', 'owlquill', 'owlhood', 'owlcape', 'owlslippers'], bonus: { 2: { speed: 5 }, 3: { cdr: 0.06 }, 4: 'swiftwing' } },
  ginger: { name: 'Fresh from the Oven', items: ['gingercleaver', 'gingerspoon', 'gingercrown', 'apron', 'gingerboots'], bonus: { 2: { hp: 30 }, 3: { regen: 1.2 }, 4: 'feast' } },
  briar: { name: 'Thornbriar', items: ['briarblade', 'briarrod', 'briarcrown', 'thornbriar', 'briarboots'], bonus: { 2: { armor: 4 }, 3: { hp: 35 }, 4: 'brambles' } },
  wolf: { name: 'Wolfwinter', items: ['wolffang', 'wolfbone', 'wolfhood', 'wolfpelt', 'wolfpaws'], bonus: { 2: { power: 5 }, 3: { speed: 6 }, 4: 'packheart' } },
  aurora: { name: 'The Northern Lights', items: ['auroraedge', 'auroraprism', 'auroracirclet', 'auroragown', 'auroraslippers'], bonus: { 2: { cdr: 0.06 }, 3: { power: 7 }, 4: 'aurorawake' } },
  star: { name: "The Stargazer's Night", items: ['starblade', 'starfallsceptre', 'startop', 'starrobe', 'starboots'], bonus: { 2: { cdr: 0.06 }, 3: { hp: 30, power: 3 }, 4: 'encore' } },
  comet: { name: "The Comet's Road", items: ['cometshorn', 'comettail', 'cometcrest', 'cometmantle', 'cometboots'], bonus: { 2: { speed: 7 }, 3: { power: 8 }, 4: 'comettrail' } },
  table: { name: 'The Long Table', items: ['firstcandle', 'secondcandle', 'candlecrown', 'longtablecoat', 'tableboots'], bonus: { 2: { hp: 40 }, 3: { resist: 0.06 }, 4: 'company' } },
  stroke: { name: 'The Stroke of Midnight', items: ['strokeblade', 'strokechime', 'strokehood', 'strokecoat', 'strokeboots'], bonus: { 2: { power: 6 }, 3: { cdr: 0.06 }, 4: 'midnight' } },
  morning: { name: 'Christmas Morning', items: ['firstlight', 'dawnribbon', 'papercrown', 'morninggown', 'warmslippers'], bonus: { 2: { hp: 60 }, 3: { power: 10 }, 4: 'morning' } },
  shadow: { name: 'What the Shadow Left', items: ['ashchain', 'ashcenser', 'ashhorns', 'ashhide', 'ashhooves'], bonus: { 2: { power: 12 }, 3: { hp: 120 }, 4: 'shadow' } },
  champion: { name: 'Champion of Merrymeet', items: ['champblade', 'champstaff', 'champlaurel', 'champmantle', 'champboots'], bonus: { 2: { power: 8 }, 3: { hp: 60 }, 4: 'champion' } },
};
for (const id in SETS) for (const i of SETS[id].items) GEAR[i].set = id;
// how many pieces of each set are worn: { setId: n }
export function setsWorn(gear) { const n = {}; for (const slot in gear || {}) { const s = GEAR[gear[slot]]?.set; if (s) n[s] = (n[s] || 0) + 1; } return n; }
export const bonusText = (b) => (typeof b === 'string' ? SPECIALS[b] : statLines({ stats: b }).join(', '));

// Playing alone, only things this hero can use turn up. path: null for anything goes (main.js keeps it up to date)
export const LOOT = { path: null };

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
  const worn = setsWorn(gear);
  for (const id in worn) for (const n in SETS[id].bonus) if (worn[id] >= n) { const b = SETS[id].bonus[n]; if (typeof b === 'string') s.specials.add(b); else for (const k in b) s[k] += b[k]; }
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
// games: also from the Champion's set. krampus: only what Krampus leaves behind. not: ids to leave out while there is anything else
export function rollItem(minT, maxT, rnd = Math.random, slot = null, { path = LOOT.path, games = false, krampus = false, not = null } = {}) {
  const tiers = [];
  for (let t = minT; t <= maxT; t++) tiers.push([t, Math.pow(0.45, t - minT)]);
  let r = rnd() * tiers.reduce((a, b) => a + b[1], 0), tier = minT;
  for (const [t, w] of tiers) { if ((r -= w) <= 0) { tier = t; break; } }
  let pool = LIST.filter((g) => g.tier === tier && !g.unique && (games || !g.games) && !!g.krampus === krampus && (!slot || g.slot === slot) && fits(g, path));
  if (not) { const fresh = pool.filter((g) => !not.includes(g.id)); if (fresh.length) pool = fresh; }
  return pool[Math.floor(rnd() * pool.length)].id;
}

// ------------------------------------------------------------------ icons (16x16)
const K = (h) => col(h);
const O = K('#120c14');
function icon(g) {
  const pb = new PixBuf(16, 16), [a, b] = g.look.map(K), hi = K('#ffffff');
  const after = []; // details drawn on top of the outline (thin lines would otherwise vanish into it)
  if (g.shape === 'fang') {
    pb.poly([[4, 12], [8, 3], [14, 0], [13, 6], [7, 13]], a); pb.thick(1.5, 14.5, 5, 11, 3, b); pb.thick(3, 9, 8, 14, 2, b);
    after.push(() => { pb.line(8, 8, 12, 2, hi); });
  } else if (g.slot === 'weapon' && ['bell', 'lantern', 'spoon', 'star'].includes(g.shape)) {
    pb.thick(2.5, 14.5, 10, 7, 3, g.shape === 'spoon' ? a : K('#7a5a3a'));
    if (g.shape === 'spoon') { pb.ellipse(11.5, 4, 3.5, 3.5, a); after.push(() => { pb.circle(11.5, 4, 1.6, b); pb.set(10, 2, hi); }); }
    else if (g.shape === 'bell') { pb.poly([[11, 0], [15, 7], [7, 7]], b); after.push(() => { pb.rect(10, 8, 2, 2, hi); pb.set(11, 3, hi); }); }
    else if (g.shape === 'lantern') { pb.rect(8, 1, 7, 8, a); after.push(() => { pb.rect(9, 2, 5, 6, b); pb.rect(11, 3, 2, 4, hi); }); }
    else { pb.poly([[11, 0], [12, 3], [15, 4], [12, 6], [12, 9], [10, 6], [7, 6], [9, 4], [8, 1]], b); after.push(() => { pb.set(11, 4, hi); }); }
  } else if (g.slot === 'hat' && g.shape) {
    if (g.shape === 'cap') { pb.ellipse(8, 9, 5, 5, a); pb.rect(2, 10, 12, 3, b); pb.circle(8, 3, 1.5, b); }
    else if (g.shape === 'hood') { pb.ellipse(8, 8, 5.5, 6, a); pb.poly([[8, 0], [3, 7], [13, 7]], a); after.push(() => { pb.ellipse(8, 9, 3, 4, O); pb.rect(3, 13, 11, 1, b); pb.set(5, 5, b); }); }
    else { pb.poly([[2, 12], [2, 4], [5, 8], [8, 2], [11, 8], [14, 4], [14, 12]], a); after.push(() => { pb.rect(3, 11, 11, 1, b); pb.set(8, 5, hi); pb.set(3, 6, b); pb.set(13, 6, b); }); }
  } else if (g.slot === 'weapon' && g.kind === 'sword') {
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
  if (g.tier >= 6) { const w = K('#ffffff'), c = K(RARITY[g.tier].color); for (const [x, y] of g.tier > 6 ? [[13, 13], [2, 2]] : [[13, 13]]) { pb.set(x, y, w); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) pb.set(x + dx, y + dy, c); } } // the finest catch the light
  if (g.unique) { const w = K('#ffffff'); pb.set(1, 1, w); pb.set(0, 1, w); pb.set(2, 1, w); pb.set(1, 0, w); pb.set(1, 2, w); }
  return pb.toCanvas();
}
export function buildGearArt() {
  const out = {};
  for (const g of LIST) out[g.id] = icon(g);
  return out;
}
