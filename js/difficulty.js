// Co-op difficulty. Every extra player in the party makes the world tougher:
// more elves in each group, harder-hitting enemies, and beefier bosses.
// Single player is partySize 1 (no change). Multiplayer will pass the live party size.
// Hard Winter (a game started as Krampus, the harder replay) makes everything tougher on top.
export const MODE = { hard: false };
export function partyScale(partySize = 1) {
  const extra = Math.max(0, partySize - 1), h = MODE.hard;
  return {
    extraPerGroup: extra + (h ? 1 : 0), // one more elf per group for each extra player (and in Hard Winter)
    enemyHp: (1 + 0.5 * extra) * (h ? 1.5 : 1),     // +50% elf health per extra player
    enemyDmg: (1 + 0.25 * extra) * (h ? 1.3 : 1),   // +25% elf damage per extra player
    bossHp: (1 + 0.75 * extra) * (h ? 1.5 : 1),     // +75% boss health per extra player
    bossDmg: (1 + 0.3 * extra) * (h ? 1.3 : 1),     // +30% boss damage per extra player
  };
}
