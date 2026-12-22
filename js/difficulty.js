// Co-op difficulty. Every extra player in the party makes the world tougher:
// more elves in each group, harder-hitting enemies, and beefier bosses.
// Single player is partySize 1 (no change). Multiplayer will pass the live party size.
export function partyScale(partySize = 1) {
  const extra = Math.max(0, partySize - 1);
  return {
    extraPerGroup: extra,         // one more elf per group for each extra player
    enemyHp: 1 + 0.5 * extra,     // +50% elf health per extra player
    enemyDmg: 1 + 0.25 * extra,   // +25% elf damage per extra player
    bossHp: 1 + 0.75 * extra,     // +75% boss health per extra player
    bossDmg: 1 + 0.3 * extra,     // +30% boss damage per extra player
  };
}
