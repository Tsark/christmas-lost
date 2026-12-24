// Co-op difficulty. Every extra player in the party makes the world tougher:
// more elves in each group, harder-hitting enemies, and beefier bosses.
// Single player is partySize 1 (no change). Multiplayer will pass the live party size.
// Hard Winter (a game started as Krampus, the harder replay) makes everything tougher on top.
export const MODE = { hard: false };

/* The difficulty a player picks (new character screen, or Esc > Difficulty; kept in the save as flags.diff, so in
   multiplayer everyone plays the host's). Each number multiplies what the rest of this file works out.
     hp, dmg     roadside foes, and the creatures guardians call     bhp, bdmg   guardians, Krampus, secret bosses
     extra       more foes in every group       elite   more chance of a corrupted foe
     follow      how much of the hero's own growth foes gain once he is ahead of the chapter (1 = all of it) */
export const LEVELS = {
  easy: { name: 'Easy', text: 'For the story. Foes are weaker and hit softly.', hp: 0.65, dmg: 0.6, bhp: 0.7, bdmg: 0.6, extra: 0, elite: 0, follow: 0.5 },
  medium: { name: 'Medium', text: 'The way the game was tuned: a fair fight that rewards good dodging.', hp: 1, dmg: 1, bhp: 1, bdmg: 1, extra: 0, elite: 0, follow: 0.8 },
  hard: { name: 'Hard', text: 'Foes are tougher and hit harder. Bring potions.', hp: 1.25, dmg: 1.25, bhp: 1.2, bdmg: 1.2, extra: 0, elite: 0.05, follow: 0.8 },
  insane: { name: 'Insane', text: 'Bigger groups, more corrupted foes, and very little room for mistakes.', hp: 1.6, dmg: 1.6, bhp: 1.5, bdmg: 1.45, extra: 1, elite: 0.12, follow: 0.85 },
  impossible: { name: 'Impossible', text: 'Nobody is expected to win this.', hp: 2.2, dmg: 2.3, bhp: 2, bdmg: 1.9, extra: 2, elite: 0.25, follow: 0.95 },
  custom: { name: 'Custom', text: 'Set every number yourself.' },
};
// the sliders of Custom: [key, label, lowest, highest, step, how it reads]
const pc = (v) => Math.round(v * 100) + '%';
export const DIALS = [
  ['hp', 'Foe health', 0.25, 4, 0.05, pc], ['dmg', 'Foe damage', 0.1, 4, 0.05, pc], ['bhp', 'Guardian health', 0.25, 4, 0.05, pc], ['bdmg', 'Guardian damage', 0.1, 4, 0.05, pc],
  ['extra', 'Extra foes per group', 0, 4, 1, (v) => '+' + v], ['follow', 'Foes keep up with your level', 0, 1, 0.05, pc],
];
// a saved choice, { id, custom }, as numbers (whatever it holds, the result is sane)
export function levelOf(d) {
  const id = d && LEVELS[d.id] ? d.id : 'medium';
  if (id !== 'custom') return { id, ...LEVELS[id] };
  const out = { id, name: 'Custom', text: LEVELS.custom.text, elite: 0 };
  for (const [k, , lo, hi] of DIALS) { const v = Number(d.custom?.[k] ?? LEVELS.medium[k]); out[k] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : LEVELS.medium[k]; }
  out.extra = Math.round(out.extra);
  return out;
}
let NOW = levelOf(null);
export const setLevel = (d) => (NOW = levelOf(d));
export function partyScale(partySize = 1) {
  const extra = Math.max(0, partySize - 1), h = MODE.hard;
  return {
    extraPerGroup: extra + (h ? 1 : 0) + NOW.extra, // one more elf per group for each extra player (and in Hard Winter)
    enemyHp: (1 + 0.4 * extra) * (h ? 1.5 : 1) * NOW.hp,     // +40% elf health per extra player
    enemyDmg: (1 + 0.18 * extra) * (h ? 1.3 : 1) * NOW.dmg,   // +18% elf damage per extra player
    bossHp: (1 + 0.75 * extra) * (h ? 1.5 : 1) * NOW.bhp,     // +75% boss health per extra player
    bossDmg: (1 + 0.1 * extra) * (h ? 1.3 : 1) * NOW.bdmg,     // +10% boss damage per extra player (more would kill in one blow)
  };
}

/* Corruption. Each guardian that falls spreads Krampus' grief a little further: every foe in the
   world is re-tuned for the next chapter. Within a chapter foes stay put, so each level, skill and
   weapon makes Santa visibly stronger against them; when a guardian falls they jump to match the
   next chapter. A Santa who out-levels the corruption by more than two levels pulls it up with him,
   but a little slower than he grows, so every level still leaves him stronger than before. */
export const TIER_LEVEL = [1, 4, 6, 8, 10, 12, 14];
// roadside foes at every stage (tuned by simulated fights, see tools/balance-sim.js)
export const FOE = { hp: 3.2, dmg: 3.3, xp: 1.8 };
export const hpAt = (L) => Math.pow(1.16, L - 1);   // foe health for a foe of level L
export const dmgAt = (L) => 1 + 0.19 * (L - 1);     // foe damage
export function corruption(beaten, playerLevel) {
  const tier = Math.max(0, Math.min(6, beaten || 0));
  // each chapter's foes sit a level above where Santa is expected to arrive (a step up when it begins)
  const base = TIER_LEVEL[tier] + (tier ? 1 : 0);
  // levels beyond what this chapter expects: foes gain most of what the hero has gained since (+3 damage
  // and +15 health a level; the share is the difficulty's `follow`, never over 1), so they follow, and can never overtake him
  const over = Math.max(0, (playerLevel || 1) - 2 - base), level = base + over / 2;
  const grow = { hp: (1 + (3 * over) / (10 + 3 * (base + 1))) ** NOW.follow, dmg: (1 + (15 * over) / (100 + 15 * (base + 1))) ** NOW.follow };
  return {
    tier, level,
    hp: FOE.hp * hpAt(base) * grow.hp * (1 + 0.07 * tier), dmg: FOE.dmg * dmgAt(base) * grow.dmg * (1 + 0.04 * tier), xp: FOE.xp * (1 + 0.15 * (level - 1)), rawHp: hpAt(base) * grow.hp,
    extra: tier >= 2 ? 1 : 0,                             // bigger groups
    elite: Math.min(0.6, 0.05 * tier + NOW.elite),                                   // chance each foe is a corrupted elite
    // a boss tuned for this chapter grows with a Santa who has out-levelled it
    catchUp: grow,
  };
}
/* How corruption drives a boss: harder blows, a quicker pace, and creatures called in from the roads.
   tier = guardians already beaten (0-5; Krampus is always fought at 6).
     hp, dmg    multiply the boss's own numbers (bosses.js, finale.js)
     pace       how fast it moves, attacks and recovers; its warnings only ever quicken by TELL_PACE
     shot       bullet speed
     every      seconds between calls for help; count = creatures per call; cap = most alive at once
     heavy      whether one of each call is the road's big brute; elite = chance each is corrupted
     minHp/minDmg   the called creatures' strength (weaker than roadside foes: there are more of them) */
export const TELL_PACE = 1.2;
export function bossRage(tier, krampus = false) {
  const t = Math.max(0, Math.min(6, tier)), L = TIER_LEVEL[t] + (t ? 1 : 0);
  const r = {
    tier: t, hp: 1.35 + 0.2 * t, dmg: 1.55 + 0.32 * t, pace: 1.1 + 0.07 * t, shot: 1.08 + 0.03 * t,
    every: 14 - 0.8 * t, count: 2 + Math.floor(t / 2), cap: 3 + t, heavy: t >= 1, elite: t >= 2 ? 0.06 * t : 0,
    minHp: 1.6 * hpAt(L), minDmg: (0.36 + 0.05 * t) * FOE.dmg * dmgAt(L),
  };
  return krampus ? { ...r, hp: 3.3, dmg: 3.9, pace: 1.45, shot: 1.25, every: 11, count: 4, cap: 8, elite: 0.3 } : r;
}
// gear found in a more corrupted world is finer
export function lootBand(tier, kind = 'foe') {
  if (kind === 'cache') return [Math.min(4, 2 + Math.floor(tier / 3)), Math.min(5, 3 + Math.floor(tier / 2))];
  if (kind === 'present') return [Math.min(4, 2 + Math.floor(tier / 3)), Math.min(5, 4 + Math.floor(tier / 3))];
  if (kind === 'shop') return [Math.min(4, 1 + Math.floor(tier / 2)), Math.min(5, 2 + Math.ceil(tier / 2))];
  return [[1, 2], [1, 3], [2, 3], [2, 4], [3, 5], [3, 5], [4, 5]][Math.min(6, tier)];
}
