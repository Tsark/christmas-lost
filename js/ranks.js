// PvP levels, titles and points, and the kinds of match and mini game. Shared by the game and the lobby server (server/lobby.js), so both always agree.
// Points are only ever gained. A win against someone stronger is worth more; whoever loses still earns a little.
export const PVP_VERSION = 2; // raise it when old and new games can no longer play together
export const TITLES = [
  [1, 'Recruit'], [2, 'Soldier'], [4, 'Fighter'], [6, 'Warrior'], [8, 'Veteran'], [10, 'Vanguard'], [12, 'Gladiator'], [15, 'Captain'],
  [18, 'Commander'], [21, 'General'], [24, 'High General'], [28, 'Warlord'], [32, 'High Warlord'], [36, 'Supreme Commander'],
  [40, 'Champion of the North'], [50, 'Legend of the Pole'],
];
export const MAX_PVP = 99;
// points needed to go from level L to the next one
export const stepOf = (L) => 100 + 15 * (L - 1);
// { level, into, need, title, rank }: rank is the title's place in the list (which symbol to draw)
export function pvpOf(points) {
  let level = 1, left = Math.max(0, Math.floor(+points || 0));
  while (level < MAX_PVP && left >= stepOf(level)) { left -= stepOf(level); level++; }
  let rank = 0; TITLES.forEach(([at], i) => { if (level >= at) rank = i; });
  return { level, into: left, need: stepOf(level), title: TITLES[rank][1], rank };
}

// how each kind of match works. even: everyone fights with the same base health and damage
export const MODES = {
  duel: { name: 'Duel', short: 'One on one, levels evened', min: 2, max: 2, team: 1, even: true },
  open: { name: 'Open Duel', short: 'One on one, real levels', min: 2, max: 2, team: 1, even: false },
  teams: { name: 'Teams', short: 'Two against two, levels evened', min: 4, max: 4, team: 2, even: true },
  ffa: { name: 'Free-for-all', short: 'Three to six, levels evened', min: 3, max: 6, team: 1, even: true },
  // the mini games, beyond the river. One to four, no points: the prizes are cookies and gear
  waves: { name: 'Endless Waves', short: 'Hold out together. One to four', min: 1, max: 4, game: true, coop: true, hours: 4 },
  trial: { name: 'Boss Challenge', short: 'One to four, and a legend to win', min: 1, max: 4, game: true, coop: true, hours: 0.6 },
  sled: { name: 'Sled Race', short: 'Downhill, all the way. One to four', min: 1, max: 4, game: true, coop: false, hours: 0.25 },
  lamps: { name: 'Lamplighters', short: 'Keep the lamps lit till dawn. One to four', min: 1, max: 4, game: true, coop: true, hours: 0.4 },
};
// who is waiting in the Boss Challenge: a new one every hour, the same for everybody
export const BOSS_TURN = ['phone', 'yeti', 'mirror', 'laptop', 'snowman', 'sportscar', 'chocolate', 'krampus', 'money'], HOUR = 3600000;
export const bossAt = (ms) => BOSS_TURN[Math.floor(ms / HOUR) % BOSS_TURN.length];
export const ARENAS = ['lake', 'ruins', 'pines', 'ember'];
export const COUNTDOWN = 10;       // seconds on the sigil once enough have come
export const READY = 4;            // seconds to find your feet in the arena before the fight
export const STORM_AT = 180;       // seconds until the blizzard closes in
export const STORM_FOR = 60;       // seconds it takes to close

const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// me: { pvp, level }, foes: the same for everyone on another side. won: true/false. place and of: only for a free-for-all
export function pointsFor({ me, foes, won, even, place = 0, of = 0 }) {
  const f = 1 + 0.06 * (mean(foes.map((q) => q.pvp)) - me.pvp) + (even ? 0 : 0.08 * (mean(foes.map((q) => q.level)) - me.level));
  if (won) return Math.round((100 + (of > 2 ? 30 * (of - 2) : 0)) * clamp(f, 0.5, 2.5));
  return Math.round((of > 2 ? 20 + (50 * (of - place)) / (of - 1) : 25) * clamp(f, 0.6, 1.6));
}
