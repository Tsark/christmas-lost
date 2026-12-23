// Every ability in the game, as a snowflake: a center (learn it), six branches, three forks on each.
// Each hero path has 6 to cast and 6 passive; 12 more are shared by everyone. Only what sits in the
// Selected Abilities bar counts. build() turns what was bought into numbers; casts.js does the casting.
import { has, countBits } from './flake.js';

export const POINTS_PER_LEVEL = 3;
export const SLOT_KEYS = ['Q', 'R', 'T', 'F', 'Z'];       // how the game names the five slots inside
export const SLOT_LEVELS = [1, 1, 1, 10, 20];              // the level each slot opens at
export const slotsAt = (level) => SLOT_LEVELS.filter((l) => level >= l).length;
const pct = (x) => Math.round(x * 100) + '%', sec = (x) => x.toFixed(1) + ' s';

// colors of the magic: main, bright, deep, and two companions for sparks
export const PALS = {
  pepper: { c: '#ff5a5e', hi: '#ffd8d8', deep: '#4a1420', x: ['#ffffff', '#ff5a5e', '#ffb0b8'] },
  frost: { c: '#6fe0ff', hi: '#e3f8ff', deep: '#12365a', x: ['#ffffff', '#6fe0ff', '#9fb8ff'] },
  gold: { c: '#ffd36b', hi: '#fff6d8', deep: '#4a3410', x: ['#ffffff', '#ffd36b', '#ff9a3c'] },
  aurora: { c: '#6dffb0', hi: '#e0fff0', deep: '#103f3a', x: ['#6dffb0', '#7fe9ff', '#c98aff'] },
  ember: { c: '#ff7a3c', hi: '#ffe0a8', deep: '#451408', x: ['#ffd36b', '#ff7a3c', '#d8332b'] },
  toy: { c: '#ffb43c', hi: '#fff0c8', deep: '#3a2a50', x: ['#ff5a5e', '#5bd06a', '#5b9cff', '#ffd36b'] },
  hearth: { c: '#ffab6b', hi: '#ffeeda', deep: '#4a2410', x: ['#ffffff', '#ffab6b', '#ffd36b'] },
  blood: { c: '#ff3a4a', hi: '#ffc0b0', deep: '#2c0a12', x: ['#ff3a4a', '#8e1b2b', '#ff8a5a'] },
  soot: { c: '#b08aff', hi: '#e8dcff', deep: '#1c1430', x: ['#b08aff', '#5c4a80', '#ff7a5a'] },
  star: { c: '#ffe88a', hi: '#ffffff', deep: '#2a2a5a', x: ['#ffffff', '#ffe88a', '#9fc8ff'] },
};

/* ---- the branches. [stem name, stem text, [fork name, fork text] x3, apply(S, part)]; part 0 = stem, 1-3 = forks */
const mul = (S, k, m) => { if (S[k]) S[k] *= m; };
const BR = {
  dmg: ['Damage', 'Hits 20% harder.', ['Heavier', 'Hits 25% harder again.'], ['Finisher', 'Hits 40% harder on foes below a third of their health.'], ['Giant-Slayer', 'Hits guardians and Krampus 15% harder.'],
    (S, p) => { if (p < 2) S.dmg *= p ? 1.25 : 1.2; else if (p === 2) S.exec = 0.4; else S.bossMul = 0.15; }],
  range: ['Range', 'Reaches 20% farther.', ['Farther', 'Reaches 20% farther again.'], ['Wider', 'Covers a 25% wider area.'], ['Far Edge', 'Foes at the far edge take 25% more damage.'],
    (S, p) => { if (p < 2) { mul(S, 'r', 1.2); mul(S, 'len', 1.2); } else if (p === 2) { mul(S, 'w', 1.25); mul(S, 'half', 1.25); if (!S.w && !S.half) mul(S, 'r', 1.2); } else S.edge = 0.25; }],
  dur: ['Duration', 'Lasts 25% longer.', ['Lasting', 'Lasts 25% longer again.'], ['Afterglow', 'Leaves foes slowed for 1.5 seconds.'], ['Brittle', 'Foes it touches take 15% more damage from everything for 3 seconds.'],
    (S, p) => { if (p < 2) S.dur *= 1.25; else if (p === 2) S.linger = 1.5; else S.brittle = 0.15; }],
  cd: ['Cooldown', 'Recharges 10% faster.', ['Quicker', 'Recharges 10% faster again.'], ['Momentum', 'Each foe it defeats takes a second off the wait.'], ['Second Charge', 'Store one extra use.'],
    (S, p) => { if (p < 2) S.cd *= 0.9; else if (p === 2) S.refund = 1; else S.charges = 2; }],
  push: ['Pushback', 'Throws foes 30% farther.', ['Harder Throw', 'Throws foes 30% farther again.'], ['Into the Wall', 'Foes thrown into something solid take half the damage again.'], ['Domino', 'Thrown foes hurt whoever they are thrown into.'],
    (S, p) => { if (p < 2) S.kb = Math.max(120, S.kb || 0) * 1.3; else if (p === 2) S.wall = 0.5; else S.domino = 0.25; }],
  chain: ['Chaining', 'Leaps to one more foe.', ['Longer Chain', 'Leaps to one more foe again.'], ['Unbroken', 'Loses no strength from one foe to the next.'], ['Full Circle', 'The last leap returns to the first foe.'],
    (S, p) => { if (p < 2) S.chain = (S.chain || 0) + 1; else if (p === 2) S.nofade = true; else S.ret = true; }],
  hold: ['Hold', 'Holds foes 0.3 seconds longer.', ['Tighter', 'Holds foes 0.3 seconds longer again.'], ['Contagious', 'Spreads to foes standing close.'], ['Helpless', 'Foes already held take 20% more damage from it.'],
    (S, p) => { if (p < 2) S.hold = (S.hold || 0) + 0.3; else if (p === 2) S.spread = true; else S.heldMul = 0.2; }],
  count: ['Count', 'One more.', ['Another', 'And one more again.'], ['Piercing', 'Passes straight through foes.'], ['Seeking', 'Curves toward the nearest foe.'],
    (S, p, ab) => { if (p < 2) S.n += ab.base.nStep || 1; else if (p === 2) S.pierce = true; else S.homing = true; }],
  helper: ['Helper', 'Your helper has 30% more health.', ['Eager', 'Your helper strikes 25% faster.'], ['Twin', 'A second helper joins in, at 60% strength.'], ['Last Hurrah', 'Your helper bursts when it falls.'],
    (S, p) => { if (!p) S.hhp *= 1.3; else if (p === 1) S.eager = 0.8; else if (p === 2) S.twin = 0.6; else S.hburst = true; }],
  heal: ['Healing', 'Heals you a little when it lands.', ['Warmer', 'Heals you more.'], ['Overflow', 'Healing you have no room for becomes a shield.'], ['Shared Warmth', 'Friends close to you are healed too.'],
    (S, p, ab) => { if (p < 2) S.heal = (S.heal || 0) + (ab.base.healStep || 0.02); else if (p === 2) S.over = true; else S.share = true; }],
  guard: ['Guard', 'You take 15% less damage for a moment.', ['Sturdier', 'You take 15% less again.'], ['Unmoved', 'Nothing can knock you back meanwhile.'], ['Clean Break', 'Shakes off anything slowing you.'],
    (S, p) => { if (p < 2) { S.guard = (S.guard || 0) + 0.15; mul(S, 'absorb', 1.25); } else if (p === 2) S.firm = true; else S.cleanse = true; }],
  move: ['Movement', 'Carries you 20% farther.', ['Second Wind', 'A burst of speed afterward.'], ['Untouchable', 'Nothing can touch you for a moment longer.'], ['Nimble', 'Steer as you go.'],
    (S, p) => { if (!p) S.move *= 1.2; else if (p === 1) S.burst = 1.5; else if (p === 2) S.iframe = 0.3; else S.steer = true; }],
};
// the forks of a signature branch: every ability's own twist can grow the same three ways
const SIG = [['Brighter', 'Half again as strong.'], ['Greater', 'Covers a 30% larger area.'], ['Twofold', 'Happens twice.']];
// passives: the first number is the stem, the others the forks. A passive's own effect grows with `more`.
const PB = {
  more: ['Deepen', 'This passive is 25% stronger.', ['Deeper', '20% stronger again.'], ['Deepest', '20% stronger once more.'], ['Backs to the Wall', 'Half again as strong while you are below half health.']],
  life: ['Heart', '+20 health.', ['Big Heart', '+20 health.'], ['Mending', 'Heal 0.5 health a second.'], ['Great Heart', '+30 health.'], [{ hp: 20 }, { hp: 20 }, { regen: 0.5 }, { hp: 30 }]],
  armor: ['Hide', '+3 armor.', ['Thicker', '+3 armor.'], ['Giant-Proof', 'Guardians hurt you 5% less.'], ['Shrug', 'Take 3% less damage.'], [{ armor: 3 }, { armor: 3 }, { bossResist: 0.05 }, { resist: 0.03 }]],
  speed: ['Swiftness', '+5 speed.', ['Swifter', '+5 speed.'], ['Light Feet', 'Dash and roll recharge 10% faster.'], ['The Chase', 'A burst of speed after each foe defeated.'], [{ speed: 5 }, { speed: 5 }, { mob: 0.1 }, { chase: 1 }]],
  haste: ['Rhythm', 'Attack 5% faster.', ['Quick Rhythm', 'Attack 5% faster.'], ['Focus', 'Abilities recharge 5% faster.'], ['Clear Mind', 'Abilities recharge 5% faster.'], [{ atk: 0.05 }, { atk: 0.05 }, { cdr: 0.05 }, { cdr: 0.05 }]],
  crit: ['Luck', '5% chance for a blow to land double.', ['Lucky Streak', '5% more often.'], ['Jackpot', 'Lucky blows hit half again as hard.'], ['Good Cheer', 'Lucky blows heal you a little.'], [{ crit: 0.05 }, { crit: 0.05 }, { critMul: 0.5 }, { critHeal: 0.01 }]],
  fortune: ['Fortune', '15% chance to find an extra cookie.', ['Sweet Tooth', 'Cookies heal half again as much.'], ['Old Stories', 'Earn 8% more experience.'], ['Full Pockets', '15% more often.'], [{ luck: 0.15 }, { cookie: 0.5 }, { xp: 0.08 }, { luck: 0.15 }]],
  frost: ['Chill', 'Your blows slow foes for a moment.', ['Cold Bite', '4% chance for a blow to freeze.'], ['Frostbitten', 'Held foes take 10% more damage.'], ['Bitter Cold', '4% more often.'], [{ slow: 0.8 }, { froze: 0.04 }, { held: 0.1 }, { froze: 0.04 }]],
  thorns: ['Prickles', 'Foes that strike you take 80% of it back.', ['Sharper', '40% more.'], ['Cold Shoulder', 'And they are slowed.'], ['Bramble', '40% more again.'], [{ thorns: 0.8 }, { thorns: 0.4 }, { thornSlow: 1 }, { thorns: 0.4 }]],
  leech: ['Vigor', 'Melee blows heal 1% of the damage you deal.', ['Hearty', '1% more.'], ['Second Helping', 'Heal 2% of your health for each foe defeated.'], ['Feast', '1% more again.'], [{ leech: 0.01 }, { leech: 0.01 }, { killHeal: 0.02 }, { leech: 0.01 }]],
  power: ['Spirit', 'Everything you do hits 5% harder.', ['Strong Spirit', '5% harder.'], ['Bold Spirit', '6% harder against guardians.'], ['Bright Spirit', '5% harder.'], [{ all: 0.05 }, { all: 0.05 }, { bossMul: 0.06 }, { all: 0.05 }]],
  allies: ['Fellowship', 'Helpers strike 15% harder.', ['Sturdy Friends', 'Helpers have 25% more health.'], ['Good Friends', 'Helpers strike 15% harder.'], ['Stand Together', 'Take 4% less damage while a helper stands.'], [{ hdmg: 0.15 }, { hhp: 0.25 }, { hdmg: 0.15 }, { together: 0.04 }]],
};
// what each number a passive changes is called
export const PFX = {
  melee: ['Melee damage', (v) => '+' + pct(v)], ranged: ['Shot damage', (v) => '+' + pct(v)], all: ['All damage', (v) => '+' + pct(v)], atk: ['Attack speed', (v) => '+' + pct(v)],
  hp: ['Health', (v) => '+' + Math.round(v)], armor: ['Armor', (v) => '+' + Math.round(v)], speed: ['Speed', (v) => '+' + Math.round(v)], mob: ['Dash and roll', (v) => pct(v) + ' faster'],
  regen: ['Health a second', (v) => '+' + v.toFixed(1)], moveRegen: ['Health a second, moving', (v) => '+' + v.toFixed(1)], crit: ['Lucky blows', (v) => pct(v)], critMul: ['Lucky blows hit', (v) => '+' + pct(v)], critHeal: ['Healed by lucky blows', (v) => pct(v)],
  leech: ['Healed by melee', (v) => (v * 100).toFixed(1) + '%'], cdr: ['Abilities recharge', (v) => pct(v) + ' faster'], killHeal: ['Healed per foe defeated', (v) => (v * 100).toFixed(1) + '%'], slow: ['Blows slow for', sec], froze: ['Chance to freeze', (v) => pct(v)],
  held: ['Damage to held foes', (v) => '+' + pct(v)], thorns: ['Damage sent back', (v) => pct(v)], luck: ['Extra cookies', (v) => pct(v)], cookie: ['Cookies heal', (v) => '+' + pct(v)], potion: ['Potions heal', (v) => '+' + pct(v)], xp: ['Experience', (v) => '+' + pct(v)],
  resist: ['Damage taken', (v) => '-' + pct(v)], bossResist: ['Damage from guardians', (v) => '-' + pct(v)], bossMul: ['Damage to guardians', (v) => '+' + pct(v)], hook: ['Finishing blow', (v) => '+' + pct(v)], aura: ['Aura reach', (v) => Math.round(v)], auraDmg: ['Aura damage', (v) => pct(v)],
  warm: ['Healed by abilities', (v) => '+' + Math.round(v)], split: ['Extra bolts', (v) => '+' + Math.round(v)], ricochet: ['Ricochets', (v) => pct(Math.min(1, v))], sneak: ['Shot after a roll', (v) => '+' + pct(v)], last: ['Ready again after', (v) => Math.round(90 / v) + ' s'], company: ['Damage per friend near', (v) => '+' + pct(v)],
  steady: ['Slows shaken off', (v) => pct(Math.min(1, v))], cold: ['Freezes every', (v) => Math.max(4, Math.round(10 / v)) + ' hits'], rebuild: ['Back with', (v) => pct(v) + ' health'], hdmg: ['Helper damage', (v) => '+' + pct(v)], hhp: ['Helper health', (v) => '+' + pct(v)], together: ['Damage taken beside a helper', (v) => '-' + pct(v)],
  chase: ['Speed after a defeat', () => 'yes'], thornSlow: ['Slows who strikes you', () => 'yes'],
};

// How strong each ability's own (sixth) branch is, measured against practice dummies so that no single
// snowflake runs away with the game (1 = as written in casts.js)
const SK = { grapple: 0.37, slam: 0.37, charge: 0.65, bell: 0.11, blizzard: 0.24, hail: 0.69, volley: 0.4, snare: 0.23, tinsel: 0.15, train: 0.38, gore: 0.21, buckstomp: 0.25, gallop: 0.53, leap: 0.91, sleigh: 0.15, cocoa: 0.22, sled: 0.73, wrap: 0.04, chainhook: 0.58, howl: 0.25, sack: 0.3, smoke: 0.27, roar: 0.74, pound: 0.59, yetileap: 0.07, melt: 0.09, hat: 0.35, fort: 0.1, barrage: 0.58, carol: 0.15, windup: 0.71, startop: 0.84 };
/* ---- the abilities ---- */
export const AB = {};
const POOLS = {};
let vary = 0;
function add(pool, id, name, type, icon, pal, desc, br, base, extra = {}) {
  AB[id] = { id, name, type, icon, pal: PALS[pal], desc, br: br.split(' '), base, pool, sk: SK[id], v: vary++ % 6, ...extra };
  (POOLS[pool] = POOLS[pool] || []).push(id);
}
const A = (pool, id, name, icon, pal, cd, br, base, sig, desc) => add(pool, id, name, 'a', icon, pal, desc, br, { cd, ...base }, { sig, kind: base.kind || 'm' });
const P = (pool, id, name, icon, pal, br, base, desc, sigs) => add(pool, id, name, 'p', icon, pal, desc, br, base, { sigs });

// Santa, Christmas Crunch
A('crunch', 'grapple', 'Snow Grapple', 'grapple', 'frost', 6, 'range dur dmg push cd chain', { dmg: 3.62, len: 130, w: 15, dur: 1.4, kb: 260, chain: 0 }, null, 'Grapple your enemies, pushing them back and then freezing them in place.');
A('crunch', 'slam', 'Nutcracker Slam', 'slam', 'gold', 5, 'dmg range hold cd push *', { dmg: 2.35, r: 56, hold: 0.9, kb: 200 }, ['Aftershock', 'A moment later the ground heaves again, wider.'], 'Bring a giant nutcracker\'s mallet down on the snow, stunning everything around you.');
A('crunch', 'twirl', 'Peppermint Twirl', 'twirl', 'pepper', 6, 'dmg range dur cd guard *', { dmg: 0.36, r: 42, dur: 1.3 }, ['Undertow', 'The whirl drags foes toward you.'], 'Spin in a storm of peppermint, striking everything near you. You take half damage while spinning.');
A('crunch', 'charge', 'Reindeer Charge', 'charge', 'hearth', 4, 'dmg move hold cd push *', { dmg: 1.88, move: 1, hold: 0.5, kb: 260 }, ['Crash Landing', 'The charge ends in a blast.'], 'A spectral herd carries you forward, bowling foes over.');
A('crunch', 'guard', 'Gingerbread Guard', 'guard', 'hearth', 10, 'guard dur heal cd range *', { absorb: 75, dur: 4.5, r: 58, healStep: 0.05 }, ['Crumble', 'When the shield breaks or fades, it bursts.'], 'Walls of gingerbread and icing rise around you and soak up blows.');
A('crunch', 'bell', 'Sleigh Bell Toss', 'bell', 'gold', 5, 'dmg range chain hold cd *', { dmg: 2.38, len: 180, hold: 0.4, chain: 2 }, ['Resound', 'Every foe it strikes rings out, hurting those around it.'], 'Throw a heavy bell that rings from foe to foe and flies back to your hand.');
P('crunch', 'jaw', 'Iron Jaw', 'jaw', 'gold', 'more x0 x1 crit life power', { melee: 0.35 }, 'Your melee blows land far harder.', [['Sharp Hook', 'The third swing of each combo hits 60% harder.', { hook: 0.6 }], ['Crack Open', 'Stunned and frozen foes take 30% more damage.', { held: 0.3 }]]);
P('crunch', 'sugar', 'Sugar Rush', 'sugar', 'pepper', 'more haste speed crit leech fortune', { atk: 0.25 }, 'You swing much faster.');
P('crunch', 'wind', 'Second Wind', 'wind', 'pepper', 'more life leech armor speed haste', { killHeal: 0.08 }, 'Every foe you defeat gives you back some health.');
P('crunch', 'jingle', 'Jingle Bells', 'boots', 'gold', 'more speed haste thorns fortune life', { mob: 0.3, speed: 6 }, 'Dash and roll recharge much faster.');
P('crunch', 'coat', 'Thick Coat', 'coat', 'pepper', 'more armor life thorns frost leech', { armor: 13 }, 'A coat thick enough to turn aside the worst of a blow.');
P('crunch', 'sticky', 'Sticky Peppermint', 'cane', 'pepper', 'more frost power crit haste thorns', { slow: 1.6, melee: 0.12 }, 'Your blows leave foes stuck and slow.');
// Santa, Arctic Magic
A('magic', 'blizzard', 'Blizzard Burst', 'l6,0,6,12b l0,6,12,6b l2,2,10,10b l10,2,2,10b c6,6,2w', 'frost', 7, 'dmg range hold cd heal *', { kind: 'r', dmg: 4.72, r: 64, hold: 1.5, kb: 60 }, ['Deep Winter', 'The ground stays frozen, biting whoever stands on it.'], 'Winter bursts out of you, freezing every foe around you.');
A('magic', 'beam', 'Aurora Beam', 'p0,12,3,12,12,3,12,0,9,0,0,9G p0,10,2,12,10,2,8,1b l1,11,11,1w', 'aurora', 6, 'dmg range dur cd chain *', { kind: 'r', dmg: 0.23, len: 170, w: 8, dur: 1.3 }, ['Prism', 'The light splits into side beams.'], 'Hold the northern lights in your hands and pour them out.');
A('magic', 'hail', 'Hailstorm', 'c4,4,3s c8,4,3s c6,3,3w c3,9,1b c7,10,1b c10,8,1b l5,7,4,9w l9,6,8,8w', 'frost', 9, 'dmg range dur cd hold *', { kind: 'r', dmg: 0.24, r: 52, dur: 2.8 }, ['Thunderhead', 'The storm ends in a stroke of lightning.'], 'Call down a storm that hammers the ground where you point.');
A('magic', 'sentry', 'Snowman Sentry', 'c6,9,4w c6,4,3w r4,0,5,1k r5,0,3,2k d5,4k d7,4k l6,5,9,5o', 'frost', 14, 'helper dmg range count cd *', { kind: 'r', dmg: 0.38, hhp: 90, n: 1, len: 180 }, ['Cold Embrace', 'Now and then it breathes out a ring of frost.'], 'Build a snowman friend that follows you and hurls snowballs until it is knocked down.');
A('magic', 'icewall', 'Ice Wall', 'p0,12,2,3,4,12b p3,12,6,0,9,12b p8,12,10,4,12,12b l6,2,6,11w l2,5,2,11w l10,6,10,11w', 'frost', 10, 'range dur dmg cd hold *', { kind: 'r', dmg: 3.24, len: 96, dur: 3.5, hold: 0.6, r: 30 }, ['Splitting Ice', 'Your shots split in three as they pass through.'], 'Raise a wall of ice that stops foes and their shots, then shatters outward.');
A('magic', 'globe', 'Snow Globe', 'c6,5,5b c5,4,3w c6,6,3B r2,10,9,2n r3,9,7,1N d4,3w d7,6w d5,7w', 'star', 12, 'range dur dmg cd guard *', { kind: 'r', dmg: 0.28, r: 56, dur: 3.5 }, ['Shake It', 'The globe is shaken at the end, and everything inside with it.'], 'Seal a patch of ground under glass: foes inside are slowed, and no shot gets in.');
P('magic', 'starlight', 'Starlight Bolts', 'p6,0,7,5,12,6,7,7,6,12,5,7,0,6,5,5y c6,6,1w d1,1w d11,2w', 'star', 'more x0 crit haste frost power', { split: 1.6, ranged: 0.1 }, 'Frost Bolt splits into a spread of bolts.', [['Bitter Chill', 'Your bolts hit 25% harder.', { ranged: 0.25 }]]);
P('magic', 'shatter', 'Shatter', 'p6,0,10,4,6,6b p1,3,5,1,5,7b p7,7,12,6,9,12b p1,8,5,8,4,12b l6,1,8,4w', 'frost', 'more frost crit power haste life', { held: 0.45 }, 'Frozen and stunned foes take far more damage.');
P('magic', 'glow', 'Glow of Home', 'p1,6,6,1,11,6n r3,6,7,6N r5,8,3,4y d6,4y', 'hearth', 'more life armor leech speed fortune', { regen: 2.2 }, 'A light left on for you: your health comes back steadily.');
P('magic', 'warm', 'Warm Heart', 'c4,4,3r c8,4,3r p1,5,11,5,6,12r c4,3,1p r5,5,3,3y', 'hearth', 'more life haste power armor frost', { warm: 8 }, 'Your abilities heal you when they land.');
P('magic', 'icearmor', 'Ice Armor', 'p1,1,6,0,11,1,11,7,6,12,1,7b p3,3,6,2,9,3,9,6,6,10,3,6B l6,2,6,9w', 'frost', 'more armor thorns frost life haste', { armor: 12 }, 'Plates of ice turn blows aside.');
P('magic', 'frostbite', 'Frostbite Aura', 'c6,6,6B c6,6,4k c6,6,2b d6,0w d6,12w d0,6w d12,6w d2,2w d10,10w d10,2w d2,10w', 'frost', 'more frost armor power life thorns', { aura: 58, auraDmg: 0.3 }, 'The cold around you slows foes and bites them.');
// the Elf
A('elf', 'volley', 'Volley', 'l0,12,10,2t l2,12,12,5t l0,9,7,0t c10,2,1y c12,5,1y c7,0,1y d0,12r d2,12r d0,9r', 'gold', 6, 'dmg count range cd chain *', { kind: 'r', dmg: 0.74, n: 5, len: 260 }, ['Second Volley', 'Another flight follows the first.'], 'Loose a fan of bright arrows.');
A('elf', 'windup', 'Wind-Up Soldier', 'r4,0,5,3D r4,3,5,3p r3,6,7,4r r4,10,2,3k r7,10,2,3k l10,6,12,4y c12,8,1y d5,4k d7,4k', 'toy', 14, 'helper dmg count range cd *', { kind: 'r', dmg: 0.29, hhp: 80, n: 1, len: 185 }, ['Cannonade', 'Every few shots it fires a cannon.'], 'Wind up a toy soldier that marches after you, firing until it is knocked down.');
A('elf', 'snare', 'Ribbon Snare', 'r5,1,3,11r r1,5,11,3r c3,3,2p c9,3,2p c6,6,2w', 'pepper', 9, 'dmg range hold cd count *', { kind: 'r', dmg: 1.75, r: 48, hold: 1.6, n: 1 }, ['Jack-in-the-Box', 'Something springs out of the ribbon.'], 'Toss a ribbon that snaps shut a moment later, holding whoever it catches.');
A('elf', 'tinsel', 'Tinsel Dash', 'l0,10,12,2y l0,8,10,1w l2,12,12,5r d3,3w d9,10y d5,1y d11,9r', 'gold', 7, 'dmg move hold cd chain *', { dmg: 1.67, move: 1, kb: 120 }, ['Razor Tinsel', 'The streak hangs in the air and keeps cutting.'], 'Dart forward in a streak of tinsel, cutting everything along the way.');
A('elf', 'train', 'Toy Train', 'r1,5,6,4r r6,2,4,7D r2,3,2,2k c3,10,2y c8,10,2y l0,1,2,2s d8,4y r0,9,1,1k', 'toy', 11, 'dmg range count push cd *', { kind: 'r', dmg: 1.21, len: 270, n: 3, kb: 300, w: 15 }, ['Round the Tree', 'The train laps around you before it leaves.'], 'A train of light steams across the snow, knocking foes aside.');
A('elf', 'decoy', 'Decoy Present', 'r1,4,11,8g r5,4,3,8y r1,3,11,2G c4,2,1r c8,2,1r d6,2r', 'toy', 12, 'dmg dur range hold cd *', { kind: 'r', dmg: 6.53, dur: 3, r: 58, hold: 0.8 }, ['Fireworks', 'Rockets fly out of it while it waits.'], 'Set down a present foes cannot resist. They crowd around it, and it goes off.');
P('elf', 'fletch', 'Goose Fletching', 'p10,0,12,2,4,11,1,12,2,9w l2,11,11,1s l6,4,9,6b l4,7,7,9b', 'gold', 'more crit power frost haste life', { ranged: 0.35 }, 'Your arrows and spells hit far harder.');
P('elf', 'quickdraw', 'Quick Draw', 'l3,0,9,6n l9,6,3,12n l3,0,3,12w l0,6,10,6t c11,6,1y', 'gold', 'more haste speed crit power fortune', { atk: 0.25 }, 'You shoot much faster.');
P('elf', 'trickshot', 'Trick Shot', 'c4,4,4r c4,4,2w c4,4,1r l7,10,12,5t l7,10,4,6t c12,5,1y', 'toy', 'more crit frost power haste speed', { ricochet: 0.5, ranged: 0.1 }, 'Your shots leap on to another foe.');
P('elf', 'nimble', 'Nimble Feet', 'r2,1,4,7g r2,8,9,3g p9,8,12,5,12,9g r2,1,4,2w c12,5,1y r1,11,10,1N', 'aurora', 'more speed haste life fortune thorns', { speed: 16, mob: 0.12 }, 'Quicker on your feet than anyone has a right to be.');
P('elf', 'pockets', 'Deep Pockets', 'p1,2,11,2,10,12,2,12n r1,2,11,2N c4,7,2y c8,8,2y d4,7N d8,8N', 'hearth', 'more fortune power life speed crit', { luck: 0.4, all: 0.1 }, 'You find more cookies, and hit a little harder for them.');
P('elf', 'vanish', 'Now You See Me', 'c6,5,5v r1,5,11,6v p1,11,3,9,5,11v p5,11,7,9,9,11v c4,5,1k c8,5,1k', 'soot', 'more crit speed power haste frost', { sneak: 1.0, mob: 0.1 }, 'After a roll, your next shot hits twice as hard.');
// the Reindeer
A('reindeer', 'gore', 'Gore', 'l6,12,3,5t l3,5,0,1t l3,5,4,0t l6,12,9,5t l9,5,12,1t l9,5,8,0t c6,12,1n', 'hearth', 6, 'dmg range push cd heal *', { dmg: 3.26, r: 58, half: 1.5, kb: 360 }, ['Skyward', 'Tossed foes come down hard, hurting those beneath.'], 'Sweep antlers of light in a wide arc, tossing foes aside.');
A('reindeer', 'buckstomp', 'Buck Stomp', 'p3,0,9,0,10,7,2,7n p2,7,10,7,11,11,1,11k l6,7,6,11N d0,12y d12,12y d1,9y d11,9y', 'gold', 7, 'dmg range hold cd guard *', { dmg: 3.58, r: 60, hold: 1.1, kb: 200 }, ['Second Stomp', 'And again, harder.'], 'Rear up and come down with the weight of the whole herd.');
A('reindeer', 'gallop', 'Gallop', 'charge', 'hearth', 5, 'dmg move hold cd push *', { dmg: 2.41, move: 1.1, hold: 0.5, kb: 260 }, ['Thunder Hooves', 'The gallop ends in a stomp of thunder.'], 'Gallop through your foes with the herd at your shoulder.');
A('reindeer', 'leap', 'Leap', 'c7,5,5y c9,4,4k d2,10w d4,12w d1,7w l3,11,6,8w', 'star', 10, 'dmg range move cd hold *', { dmg: 5.03, r: 62, len: 165, move: 1, hold: 0.6, kb: 240 }, ['Falling Stars', 'Stars come down with you.'], 'Leap into the sky and land where you point. Nothing can touch you in the air.');
A('reindeer', 'sleigh', 'Sleigh Run', 'p1,3,4,3,5,6,9,6,10,2,12,2,11,9,2,9r l0,11,11,11y l3,9,3,11y l9,9,9,11y l12,10,11,11y', 'gold', 12, 'dmg dur move guard cd *', { dmg: 2.58, dur: 2.0, move: 1, w: 30, kb: 260 }, ['Runners of Light', 'The runners leave burning tracks.'], 'Pull a ghostly sleigh behind you for a few seconds, trampling whatever it crosses.');
A('reindeer', 'kick', 'Back Kick', 'l1,1,7,5n l2,1,8,5n r7,4,4,4k l0,7,4,8y l1,10,5,9y l10,1,12,0y d12,6y d11,10y', 'ember', 5, 'dmg push range hold cd *', { dmg: 4.1, r: 48, half: 1.1, kb: 520, hold: 0.8 }, ['Return to Sender', 'Kicks shots back where they came from.'], 'Kick out behind you, hard enough to send a foe flying into the rest.');
P('reindeer', 'tines', 'Sharp Tines', 'l6,12,6,4t l6,7,1,2t l6,7,11,2t l4,5,4,0t l8,5,8,0t l1,2,0,5t l11,2,12,5t', 'hearth', 'more x0 crit life power armor', { melee: 0.35 }, 'Your melee blows land far harder.', [['Toss', 'The third blow of each combo hits 60% harder.', { hook: 0.6 }]]);
P('reindeer', 'rampage', 'Rampage', 'p6,0,8,4,12,3,9,7,12,11,7,9,6,12,5,9,0,11,3,7,0,3,4,4o c6,6,2y', 'ember', 'more haste speed crit leech power', { atk: 0.25 }, 'You strike much faster.');
P('reindeer', 'wcoat', 'Winter Coat', 'coat', 'hearth', 'more armor life thorns frost leech', { armor: 13 }, 'Fur thick enough for the far north.');
P('reindeer', 'stamina', 'Stamina', 'wind', 'pepper', 'more life armor leech speed haste', { hp: 90 }, 'You can take a great deal more.');
P('reindeer', 'harness', 'Sleigh Harness', 'c6,6,5n c6,6,3k c2,9,1y c6,11,1y c10,9,1y c1,5,1y c11,5,1y', 'gold', 'more speed haste thorns life fortune', { mob: 0.3, speed: 6 }, 'Dash and roll recharge much faster.');
P('reindeer', 'northstar', 'North Star', 'p6,0,7,5,12,6,7,7,6,12,5,7,0,6,5,5w c6,6,2y', 'star', 'more life speed armor power leech', { moveRegen: 2.6, speed: 5 }, 'Your health comes back while you keep moving.');
// Krampus
A('krampus', 'chainhook', 'Chain Hook', 'c2,10,2s c2,10,1k c5,7,2s c5,7,1k c8,4,2s c8,4,1k l9,2,12,0s l12,0,12,4s l12,4,10,5s', 'blood', 7, 'dmg range cd count chain *', { dmg: 1.43, len: 150, w: 15, n: 1, hold: 0.3 }, ['Shackle', 'Those it catches are held in irons.'], 'Fling a burning chain, dragging every foe it catches back to you.');
A('krampus', 'thrash', 'Thrash', 'l1,0,12,8R l0,3,10,12R l4,0,12,4n l0,7,6,12n d6,5y d8,8y', 'blood', 8, 'dmg range count cd heal *', { dmg: 0.91, r: 52, n: 3, kb: 150 }, ['Open Wounds', 'Foes go on bleeding.'], 'Wild blows of the birch, all around you.');
A('krampus', 'howl', 'Dread Howl', 'p0,4,4,4,8,1,8,11,4,8,0,8k l10,3,10,9r l12,1,12,11r p1,5,4,5,7,3,7,9,4,7,1,7S', 'soot', 12, 'dmg range hold cd guard *', { dmg: 2.58, r: 84, hold: 1.4, kb: 120 }, ['Terror', 'A second howl rolls out after the first.'], 'A howl from the old dark that roots foes where they stand.');
A('krampus', 'pounce', 'Pounce', 'c5,5,4k l2,3,0,0t l8,3,11,0t d4,5r d7,5r l2,12,3,9s l5,12,6,9s l8,12,9,9s', 'blood', 9, 'dmg range move cd hold *', { dmg: 6.26, r: 62, len: 175, move: 1, hold: 0.5, kb: 240 }, ['The Hunt', 'Each foe it catches gives you back some health.'], 'Bound out of the dark onto the spot you point to. Nothing can touch you in the air.');
A('krampus', 'sack', 'Sack Snatch', 'p3,2,9,2,8,4,12,9,10,12,2,12,0,9,4,4n l3,3,9,3y l5,7,7,9N l7,7,5,9N', 'ember', 9, 'dmg range hold heal cd *', { dmg: 4.3, len: 80, r: 50, hold: 0.8, kb: 260 }, ['Room for Two', 'Another foe goes into the sack.'], 'Bag the nearest foe and throw it at the rest.');
A('krampus', 'smoke', 'Chimney Smoke', 'r4,7,5,6R r3,6,7,2n c5,4,2S c8,3,2s c6,1,1S d5,9N d7,11N', 'soot', 10, 'dmg dur move guard cd *', { dmg: 3.64, dur: 1.6, r: 56, move: 1, kb: 100 }, ['Choking Soot', 'The smoke stays behind and chokes foes.'], 'Vanish in a burst of soot. Your next blow out of it hits twice as hard.');
P('krampus', 'claws', 'Iron Claws', 'l1,0,4,12s l2,0,5,12s l5,0,8,12s l6,0,9,12s l9,0,12,12s', 'blood', 'more x0 crit leech power life', { melee: 0.35 }, 'Your blows land far harder.', [['Rend', 'Held foes take 30% more damage.', { held: 0.3 }]]);
P('krampus', 'rattle', 'Rattling Chains', 'c3,3,3s c3,3,1k c9,9,3s c9,9,1k c6,6,2S c6,6,1k', 'ember', 'more haste crit speed power frost', { atk: 0.25 }, 'You lash out much faster.');
P('krampus', 'hide', 'Matted Hide', 'c6,6,6N l2,3,4,8n l5,1,6,6n l8,2,10,7n l4,8,6,12n l9,7,8,11n', 'ember', 'more armor life thorns leech frost', { armor: 13 }, 'A hide that has seen a hundred winters.');
P('krampus', 'frenzy', 'Frenzy', 'p6,0,10,7,9,11,6,12,3,11,2,7r c5,8,1p', 'blood', 'more leech haste crit life power', { leech: 0.045 }, 'Your melee blows give you back health.');
P('krampus', 'strength', 'Old Strength', 'wind', 'blood', 'more life armor power leech thorns', { hp: 90 }, 'You can take a great deal more.');
P('krampus', 'nightrun', 'Night Running', 'c8,4,4y c10,3,4k l0,8,6,8v l1,10,7,10v l0,12,5,12v', 'soot', 'more speed haste crit fortune life', { mob: 0.3, speed: 6 }, 'Dash and roll recharge much faster.');
// the Yeti
A('yeti', 'boulder', 'Hurl Boulder', 'c6,6,6w c7,7,5s c5,5,4w l9,2,11,5b d3,4b d6,9b', 'frost', 6, 'dmg range count cd push *', { kind: 'r', dmg: 2.66, n: 1, len: 280, kb: 200 }, ['Snowballing', 'It grows as it rolls, and bursts at the end.'], 'Hurl a boulder of packed snow that bowls through everything.');
A('yeti', 'roar', 'Mountain Roar', 'p0,12,4,3,7,8,9,5,12,12B p4,3,5,6,3,6w p9,5,10,8,8,8w l2,1,1,0w l6,1,6,0w l10,1,11,0w', 'frost', 10, 'dmg range hold cd push *', { dmg: 2.51, r: 78, hold: 1.1, kb: 340 }, ['Rockfall', 'Ice breaks loose above and comes down.'], 'A roar the mountains answer, hurling foes back.');
A('yeti', 'pound', 'Ground Pound', 'r4,0,5,6w r3,5,7,3s l6,9,2,12b l6,9,10,12b l6,9,6,12b l3,9,0,10b l9,9,12,10b', 'frost', 8, 'dmg range count cd hold *', { dmg: 2.19, r: 58, n: 10, nStep: 3, hold: 0.4, kb: 220 }, ['Standing Ice', 'The ice stays up, cutting whoever is near.'], 'Pound the ground until shards of ice fly out of it.');
A('yeti', 'yetileap', 'Avalanche Leap', 'p0,12,6,0,12,12w p3,12,6,5,9,12b l6,0,4,4b l6,0,8,4b', 'frost', 10, 'dmg range move cd hold *', { dmg: 5.04, r: 66, len: 165, move: 1, hold: 0.6, kb: 280 }, ['Snowslide', 'Snow pours outward from where you land.'], 'Leap onto the spot you point to and bring the mountain down with you.');
A('yeti', 'avalanche', 'Rolling Avalanche', 'c3,8,3w c7,7,3w c10,9,3w c5,5,2b c9,4,2b r0,10,13,3w', 'frost', 11, 'dmg range push hold cd *', { kind: 'r', dmg: 5.58, len: 200, w: 46, kb: 380, hold: 0.6 }, ['Buried', 'It buries foes at the end of its run.'], 'A wall of snow rolls out ahead of you, carrying foes with it.');
A('yeti', 'breath', 'Frozen Breath', 'c1,6,1w p2,6,12,0,12,12b p3,6,10,3,10,9w d8,5B d10,8B', 'frost', 9, 'dmg range dur hold cd *', { kind: 'r', dmg: 0.4, r: 112, half: 0.45, dur: 1.4, hold: 0.7 }, ['Frozen Air', 'Enemy shots freeze and drop out of the air.'], 'Breathe out the deep cold of the peaks: slowing, then freezing.');
P('yeti', 'paws', 'Heavy Paws', 'c6,8,4w c2,4,1w c5,2,1w c8,2,1w c11,4,1w c6,8,2p', 'frost', 'more x0 crit power life armor', { melee: 0.35 }, 'Your blows land far harder.', [['Packed Snow', 'Everything you throw hits 25% harder.', { ranged: 0.25 }]]);
P('yeti', 'fur', 'Thick Fur', 'c6,6,6w l2,4,3,9s l5,1,5,6s l8,3,9,9s l6,8,6,12s', 'frost', 'more armor life thorns frost leech', { armor: 13 }, 'Fur no blade gets through easily.');
P('yeti', 'wild', 'Wild Heart', 'wind', 'ember', 'more leech life crit haste power', { leech: 0.045 }, 'Your melee blows give you back health.');
P('yeti', 'blood', 'Mountain Blood', 'p0,12,6,1,12,12S p4,5,6,1,8,5w c6,9,2r', 'pepper', 'more life armor power thorns leech', { hp: 100 }, 'You can take a great deal more.');
P('yeti', 'stride', 'Snow Stride', 'boots', 'frost', 'more speed haste life thorns fortune', { mob: 0.3, speed: 8 }, 'Dash and roll recharge much faster.');
P('yeti', 'mittens', 'Lost Mittens', 'c5,4,4r r2,4,7,5r r2,9,7,3w c10,6,2r', 'pepper', 'more life frost armor fortune speed', { regen: 2.4 }, 'All those mittens keep you warm: your health comes back steadily.');
// the Evil Snowman
A('snowman', 'carrots', 'Carrot Volley', 'p0,12,3,5,8,9o p2,10,8,5,10,8o l9,5,12,1g l9,5,12,4g l8,4,9,0g', 'ember', 6, 'dmg count range cd chain *', { kind: 'r', dmg: 0.99, n: 6, len: 280, pierce: true }, ['Kitchen Garden', 'The carrots take root where they land, then burst.'], 'Fling a fan of carrots that fly straight through foes.');
A('snowman', 'snowlings', 'Build Snowlings', 'c4,9,3w c4,5,2w c10,10,2w c10,7,1w d3,5k d5,5k d10,7k', 'frost', 14, 'helper dmg count range cd *', { kind: 'r', dmg: 0.29, hhp: 75, n: 1, len: 185 }, ['Good Snow', 'Now and then its snowball freezes a whole group.'], 'Build a snowling that follows you, throwing snowballs until it is knocked down.');
A('snowman', 'crown', 'Blizzard Crown', 'p0,10,1,2,4,6,6,0,8,6,11,2,12,10b r1,10,11,2w c6,4,1w', 'frost', 12, 'dmg range hold count cd *', { kind: 'r', dmg: 4.21, r: 66, hold: 1.4, n: 12, nStep: 3 }, ['Deep Cold', 'The crown stays, circling you.'], 'Freeze every foe around you and spin out a crown of icicles.');
A('snowman', 'melt', 'Melt', 'p6,0,10,7,9,10,6,11,3,10,2,7b c5,8,1w l0,12,12,12b', 'frost', 8, 'dmg move heal cd range *', { kind: 'r', dmg: 3.78, move: 1, len: 26, heal: 0.04 }, ['Black Ice', 'The ground freezes behind you.'], 'Melt into a puddle and slide away, chilling every foe you pass. Nothing can touch a puddle.');
A('snowman', 'hat', 'Hat Trick', 'r3,1,7,7k r0,8,13,3k r3,6,7,2r', 'soot', 7, 'dmg range move guard cd *', { kind: 'r', dmg: 2.72, len: 180, r: 46, move: 1, kb: 200 }, ['Left Behind', 'Something is left where you stood, and it bursts.'], 'Throw your hat where you point, and appear beneath it.');
A('snowman', 'fort', 'Snow Fort', 'r0,5,13,7w r0,3,3,3w r5,3,3,3w r10,3,3,3w l0,8,12,8s l4,5,4,8s l8,8,8,11s', 'frost', 13, 'dur range guard heal cd *', { kind: 'r', dur: 4.5, r: 34, absorb: 85, dmg: 1.63, healStep: 0.05 }, ['Battery', 'Snowballs fly from the walls on every side.'], 'Pack up a ring of snow around you that stops shots and soaks up blows.');
P('snowman', 'coal', 'Burning Coal', 'c6,7,5k c5,6,2o c8,8,1o d6,5y l4,1,5,0o l8,1,7,0y', 'ember', 'more crit power frost haste life', { ranged: 0.35 }, 'Everything you throw hits far harder.');
P('snowman', 'quick', 'Quick Hands', 'l0,2,6,8N l12,2,6,8N l0,2,1,0N l12,2,11,0N c6,9,2w l2,11,10,11y', 'ember', 'more haste speed crit power fortune', { atk: 0.25 }, 'You throw much faster.');
P('snowman', 'cinders', 'Cinders', 'c3,9,2k c8,10,2k c6,6,2k d3,9o d8,10o d6,6y l3,5,4,2o l9,6,8,2o l6,3,6,0y', 'frost', 'more frost crit power haste thorns', { froze: 0.15, ranged: 0.1 }, 'Your blows sometimes freeze a foe solid.');
P('snowman', 'bigsnow', 'Bigger Snowballs', 'c6,6,6w c8,8,4s c5,5,4w', 'frost', 'more life armor thorns power leech', { hp: 90 }, 'There is a good deal more of you to hit.');
P('snowman', 'hop', 'Hop Along', 'c6,3,3w c6,9,3w l1,12,3,11b l9,11,11,12b d5,3k d7,3k', 'aurora', 'more speed haste life fortune thorns', { speed: 16, mob: 0.12 }, 'For something without legs, you are very quick.');
P('snowman', 'rebuilt', 'Rebuilt', 'c3,10,2w c9,10,2w c6,5,2w r4,0,5,2k l3,7,5,6b l9,7,7,6b', 'star', 'more life armor frost leech haste', { rebuild: 0.3 }, 'Once a minute, a blow that would finish you leaves you in pieces instead, and you roll back together.');
// for everyone
A('all', 'cocoa', 'Hot Cocoa', 'r1,4,8,8R r9,6,3,4R r9,7,2,2k r1,4,8,2w c4,4,1w l3,0,4,2s l6,0,5,2s', 'hearth', 16, 'heal dur range cd guard *', { heal: 0.26, healStep: 0.05, dur: 4, r: 60 }, ['Steam', 'A scalding cloud rolls out as you drink.'], 'Drink something hot. Your health comes back over the next few seconds.');
A('all', 'startop', 'Star Topper', 'p6,0,8,4,12,5,9,8,10,12,6,10,2,12,3,8,0,5,4,4y c6,6,1w', 'star', 18, 'range dur dmg heal cd *', { kind: 'r', r: 66, dur: 6, dmg: 0.35, heal: 0.015, healStep: 0.006 }, ['Falling Star', 'It arrives with a blast.'], 'Plant a star. Its light hurts foes, heals you and your friends, and strengthens your blows.');
A('all', 'sled', 'Sled Ride', 'l0,9,11,9y l11,9,12,6y r1,5,8,2r l2,7,2,9n l8,7,8,9n l9,5,12,5r', 'pepper', 9, 'dmg dur move push cd *', { dmg: 3.69, dur: 1.0, move: 1, w: 20, kb: 280 }, ['Parcels', 'Parcels fall off the back and burst.'], 'Jump on a sled and steer it straight through them.');
A('all', 'wrap', 'Gift Wrap', 'r1,3,11,9r r5,3,3,9y r1,6,11,3y c4,1,1y c8,1,1y', 'toy', 10, 'dmg hold range chain cd *', { kind: 'r', dmg: 3.54, hold: 2.2, len: 180, r: 30 }, ['Surprise Inside', 'The parcel bursts when it opens.'], 'Wrap a foe up tight, bow and all.');
A('all', 'barrage', 'Snowball Barrage', 'c2,10,2w c6,7,2w c10,4,2w c4,3,1b c9,10,1b l11,1,12,0b', 'frost', 7, 'dmg count range chain cd *', { kind: 'r', dmg: 0.38, n: 7, nStep: 2, len: 230, hold: 0 }, ['The Big One', 'The last snowball is enormous.'], 'Snowball after snowball after snowball.');
A('all', 'carol', 'Carol', 'l4,1,4,9y l5,1,5,9y l4,1,11,0y l10,0,10,7y l11,0,11,7y c3,10,2y c9,8,2y', 'gold', 18, 'dur range heal cd dmg *', { kind: 'r', dur: 6, r: 88, dmg: 2.18, healStep: 0.06 }, ['Encore', 'The chorus comes round again.'], 'Raise a song. You, your friends and your helpers strike faster and harder while it lasts.');
P('all', 'lastlight', 'Last Light', 'r5,5,3,7w r3,11,7,2Y p6,0,8,3,6,5,4,3y d6,3o', 'hearth', 'more life armor leech haste thorns', { last: 1 }, 'A blow that would finish you leaves you standing instead, once in a while.');
P('all', 'luckybell', 'Lucky Bell', 'bell', 'gold', 'more crit power fortune haste speed', { crit: 0.16 }, 'Some of your blows ring out for double damage.');
P('all', 'company', 'Good Company', 'c3,4,2p c9,4,2p r1,6,5,6r r7,6,5,6g r5,8,3,1w', 'hearth', 'more allies power life haste armor', { company: 0.12, hdmg: 0.2, all: 0.08 }, 'You are stronger for every friend and helper beside you.');
P('all', 'stocking', 'Full Stocking', 'r3,0,6,3w r3,3,6,5r p3,8,9,8,12,10,11,12,4,12r', 'pepper', 'more life fortune speed armor leech', { potion: 0.6, cookie: 1, hp: 30 }, 'Potions and cookies do you far more good.');
P('all', 'steady', 'Steady Boots', 'r3,0,5,8N r3,8,8,3N r2,11,10,1s d3,12s d6,12s d9,12s r3,0,5,2n', 'hearth', 'more speed armor life thorns power', { steady: 0.6, armor: 6, speed: 8 }, 'You keep your feet: no slipping on ice, and slows wear off quickly.');
P('all', 'coldsnap', 'Cold Snap', 'l6,0,6,12b l1,3,11,9b l11,3,1,9b c6,6,2w c6,6,1b', 'frost', 'more frost haste power crit armor', { cold: 1, all: 0.05 }, 'Every tenth blow you land freezes.');

export const POOL_NAMES = { crunch: 'Christmas Crunch', magic: 'Arctic Magic', elf: "Toymaker's Craft", reindeer: "The Herd's Strength", krampus: 'The Old Ways', yeti: 'Mountain Heart', snowman: "Winter's Grudge", all: 'For Everyone' };
export const PERKS = {
  crunch: ['Candy Cane Combo', 'Jolly Grit: take 25% less damage, and heal 2% of the melee damage you deal.'], magic: ['Frost Bolt', 'Stargazer: abilities recharge 10% faster.'], elf: ['Toy Bow', 'Light-Footed: dash and roll recharge 20% faster.'],
  reindeer: ['Antler Toss', 'Thick Hide: take 15% less damage.'], krampus: ['Chain Lash', 'Hard Winter: foes and guardians are tougher, and drop more cookies.'], yeti: ['Big Paws', 'Thick Fur: take 20% less damage.'], snowman: ['Coal Toss', 'Made of Snow: heal 2 health a second while standing still.'],
};
export const poolOf = (k) => POOLS[k] || [];
export const usable = (path, id) => !!AB[id] && (AB[id].pool === 'all' || AB[id].pool === path);

/* ---- what a branch is called, and what its parts do ---- */
export function branch(ab, arm) {
  const k = ab.br[arm];
  if (k === '*') return { name: ab.sig[0], stem: ab.sig[1], forks: SIG };
  if (k[0] === 'x') { const s = ab.sigs[+k[1]]; return { name: s[0], stem: s[1], forks: [['Stronger', 'A quarter stronger.'], ['Stronger Still', 'A quarter stronger again.'], ['Mastered', 'A quarter stronger once more.']] }; }
  const b = (ab.type === 'a' ? BR : PB)[k];
  const count = k === 'count' ? { stem: `${ab.base.nStep || 1} more.`, f0: `And ${ab.base.nStep || 1} more again.` } : null;
  return { name: b[0], stem: count ? count.stem : b[1], forks: [count ? [b[2][0], count.f0] : b[2], b[3], b[4]] };
}
// the numbers of an ability with these parts bought
export function build(ab, mask) {
  if (ab.type === 'a') {
    const S = { kb: 0, chain: 0, hold: 0, charges: 1, move: 0, dmg: 0, ...ab.base };
    for (let a = 0; a < 6; a++) {
      if (!has(mask, a, -1)) continue;
      const k = ab.br[a];
      if (k === '*') { S.sig = { mul: ab.sk || 1, wide: 1, twice: false }; if (has(mask, a, 0)) S.sig.mul *= 1.5; if (has(mask, a, 1)) S.sig.wide = 1.3; if (has(mask, a, 2)) S.sig.twice = true; continue; }
      const f = BR[k][5]; f(S, 0, ab);
      for (let i = 0; i < 3; i++) if (has(mask, a, i)) f(S, i + 1, ab);
    }
    S.bought = countBits(mask) - 1; S.p = Math.max(0, S.bought) / 24;               // 0 just learned ... 1 complete
    S.tier = S.p >= 1 ? 4 : S.bought >= 15 ? 3 : S.bought >= 8 ? 2 : S.bought >= 3 ? 1 : 0; // how grand it looks
    return S;
  }
  const out = { ...ab.base }, plus = {}, bump = (o, n = 1) => { for (const k in o) plus[k] = (plus[k] || 0) + o[k] * n; };
  let m = 1, low = 1;
  for (let a = 0; a < 6; a++) {
    if (!has(mask, a, -1)) continue;
    const k = ab.br[a], f = [0, 1, 2].filter((i) => has(mask, a, i));
    if (k === 'more') { m *= 1.25; for (const i of f) if (i < 2) m *= 1.2; else low = 1.5; }
    else if (k[0] === 'x') bump(ab.sigs[+k[1]][2], 1 + 0.25 * f.length);
    else { const e = PB[k][5]; bump(e[0]); for (const i of f) bump(e[i + 1]); }
  }
  for (const k in out) out[k] *= m;
  const lo = {}; for (const k in out) lo[k] = out[k] * low;
  for (const k in plus) { out[k] = (out[k] || 0) + plus[k]; lo[k] = (lo[k] || 0) + plus[k]; }
  return { pas: out, low: lo };
}
const HOLD = { grapple: 'Freezes for', blizzard: 'Freezes for', crown: 'Freezes for' };
const COUNT = { volley: 'Arrows', carrots: 'Carrots', barrage: 'Snowballs', train: 'Carriages', thrash: 'Blows', boulder: 'Boulders', snare: 'Ribbons', pound: 'Shards', crown: 'Icicles', chainhook: 'Chains' };
// the numbers worth showing, as [key, label, text]
export function facts(ab, mask) {
  const B = build(ab, mask), o = [];
  if (ab.type === 'p') { for (const k in B.pas) if (PFX[k]) o.push([k, PFX[k][0], PFX[k][1](B.pas[k])]); return o; }
  const S = B;
  if (S.dmg) o.push(['dmg', 'Damage per hit', pct(S.dmg)]);
  if (S.n) o.push(['n', COUNT[ab.id] || 'Shots at once', String(S.n)]);
  if (S.absorb) o.push(['absorb', 'Absorbs', String(Math.round(S.absorb))]);
  if (S.hhp) o.push(['hhp', 'Helper health', String(Math.round(S.hhp))]);
  if (S.r || S.len) o.push(['r', 'Reach', String(Math.round(S.len || S.r))]);
  if (S.w || S.half) o.push(['w', 'Width', String(Math.round(S.w || S.half * 40))]);
  if (S.dur) o.push(['dur', HOLD[ab.id] && ab.id === 'grapple' ? 'Freezes for' : 'Lasts', sec(S.dur)]);
  if (S.hold) o.push(['hold', HOLD[ab.id] || 'Holds for', sec(S.hold)]);
  if (S.kb) o.push(['kb', 'Pushback', String(Math.round(S.kb))]);
  if (S.chain) o.push(['chain', 'Leaps', String(S.chain)]);
  if (S.heal) o.push(['heal', 'Heals', (S.heal * 100).toFixed(1) + '%']);
  if (S.guard) o.push(['guard', 'Damage taken', '-' + pct(S.guard)]);
  if (S.move) o.push(['move', 'Distance', pct(S.move)]);
  o.push(['cd', 'Recharge', sec(S.cd)]);
  if (S.charges > 1) o.push(['charges', 'Stored uses', String(S.charges)]);
  return o;
}
// can this part be bought? null if yes, otherwise why not
export function blockWhy(mask, arm, fork, points) {
  if (has(mask, arm, fork)) return 'Yours';
  if (arm >= 0 && !(mask & 1)) return 'Learn the ability first (its center)';
  if (fork >= 0 && !has(mask, arm, -1)) return 'Buy this branch first';
  if (points <= 0) return 'No points to spend';
  return null;
}
