// The two skill trees. Each path has three branches; deeper nodes need points in the skills above.
// Active abilities sit on fixed keys: Q, R, T, F. Every skill has many small ranks, so each
// point is a real choice. V holds the numbers for each rank; the game and the menu both use it.
export const TIER_NEED = [0, 4, 10];
export const SLOTS = ['Q', 'R', 'T', 'F'];
const pct = (x) => Math.round(x * 100) + '%';

export const V = {
  slam: (r) => ({ dmg: 2.0 + 0.22 * r, stun: 0.9 + 0.1 * r, rad: 50 + 3 * r }),
  ironjaw: (r) => 0.06 * r,
  crack: (r) => 0.09 * r,
  aftershock: (r) => 0.3 + 0.12 * r,
  twirl: (r) => ({ dmg: 0.6 + 0.09 * r, dur: 1.1 + 0.06 * r }),
  sugar: (r) => 0.035 * r,
  hook: (r) => 0.16 * r,
  sticky: (r) => 0.3 * r,
  charge: (r) => ({ dmg: 1.6 + 0.18 * r, stun: 0.4 + 0.06 * r }),
  coat: (r) => Math.round(r * 1.5),
  bells: (r) => 0.06 * r,
  guard: (r) => ({ absorb: 40 + 15 * r, dur: 3.5 + 0.25 * r }),
  wind: (r) => 0.02 * r,
  blizzard: (r) => ({ dmg: 1.0 + 0.12 * r, freeze: 1.2 + 0.1 * r, rad: 54 + 2 * r }),
  deepfreeze: (r) => 0.15 * r,
  hail: (r) => ({ dmg: 0.25 + 0.04 * r, dur: 2 + 0.15 * r, rad: 38 + 2.5 * r }),
  shatter: (r) => 0.08 * r,
  beam: (r) => ({ dmg: 0.25 + 0.04 * r, dur: 1.0 + 0.08 * r }),
  glow: (r) => 0.25 * r,
  split: (r) => ({ extra: Math.ceil(r / 3), dmg: 0.03 * r }),
  warm: (r) => 1.5 * r,
  icearmor: (r) => r,
  chill: (r) => 0.05 * r,
  sentry: (r) => ({ hp: 40 + 20 * r, dmg: 0.4 + 0.05 * r }),
  frostbite: (r) => 35 + 6 * r,
};

export const TREES = {
  crunch: {
    name: 'Christmas Crunch',
    basic: 'Candy Cane Combo',
    perk: 'Jolly Grit: take 25% less damage, and heal 2% of the melee damage you deal.',
    branches: [
      {
        id: 'nut', name: 'Nutcracker', blurb: 'Heavy hits that stun',
        nodes: [
          { id: 'slam', name: 'Nutcracker Slam', icon: '\u2739', max: 8, tier: 0, slot: 'Q', cd: 5,
            desc: (r) => { const v = V.slam(r); return `ACTIVE. Smash the ground: ${pct(v.dmg)} damage around you and stun for ${v.stun.toFixed(1)}s.`; } },
          { id: 'ironjaw', name: 'Iron Jaw', icon: '\u{1F95C}', max: 10, tier: 0, desc: (r) => `+${pct(V.ironjaw(r))} melee damage.` },
          { id: 'crack', name: 'Crack Open', icon: '\u2726', max: 8, tier: 1, desc: (r) => `Stunned foes take +${pct(V.crack(r))} damage.` },
          { id: 'aftershock', name: 'Aftershock', icon: '\u224B', max: 7, tier: 2, req: 'slam', desc: (r) => `Nutcracker Slam strikes again in a wider ring for ${pct(V.aftershock(r))} of its damage.` },
        ],
      },
      {
        id: 'cane', name: 'Candy Cane', blurb: 'Fast, sweeping combos',
        nodes: [
          { id: 'twirl', name: 'Peppermint Twirl', icon: '\u{1F300}', max: 8, tier: 0, slot: 'R', cd: 6,
            desc: (r) => { const v = V.twirl(r); return `ACTIVE. Spin for ${v.dur.toFixed(2)}s, hitting everything around you for ${pct(v.dmg)} damage per spin. You take half damage while spinning.`; } },
          { id: 'sugar', name: 'Sugar Rush', icon: '\u{1F36C}', max: 10, tier: 0, desc: (r) => `+${(V.sugar(r) * 100).toFixed(1)}% attack speed.` },
          { id: 'hook', name: 'Sharp Hook', icon: '\u2694', max: 8, tier: 1, desc: (r) => `The third hit of each combo deals +${pct(V.hook(r))} damage.` },
          { id: 'sticky', name: 'Sticky Peppermint', icon: '\u2744', max: 7, tier: 2, desc: (r) => `Your swings slow foes for ${V.sticky(r).toFixed(1)}s.` },
        ],
      },
      {
        id: 'deer', name: 'Reindeer', blurb: 'Charge in and stay standing',
        nodes: [
          { id: 'charge', name: 'Reindeer Charge', icon: '\u{1F98C}', max: 8, tier: 0, slot: 'T', cd: 4,
            desc: (r) => `ACTIVE. Charge forward, bowling foes over for ${pct(V.charge(r).dmg)} damage.` },
          { id: 'coat', name: 'Thick Coat', icon: '\u{1F9E5}', max: 10, tier: 0, desc: (r) => `+${V.coat(r)} armor (less damage from every hit).` },
          { id: 'bells', name: 'Jingle Bells', icon: '\u{1F514}', max: 8, tier: 1, desc: (r) => `Dash and roll recharge ${pct(V.bells(r))} faster.` },
          { id: 'guard', name: 'Gingerbread Guard', icon: '\u{1F6E1}', max: 8, tier: 2, slot: 'F', cd: 10,
            desc: (r) => { const v = V.guard(r); return `ACTIVE. A gingerbread shield absorbs ${v.absorb} damage for ${v.dur.toFixed(2)}s.`; } },
          { id: 'wind', name: 'Second Wind', icon: '\u2764', max: 8, tier: 2, desc: (r) => `Heal ${(V.wind(r) * 100).toFixed(1)}% of your max health for every foe defeated.` },
        ],
      },
    ],
  },
  magic: {
    name: 'Arctic Magic',
    basic: 'Frost Bolt',
    branches: [
      {
        id: 'bliz', name: 'Blizzard', blurb: 'Freeze whole crowds',
        nodes: [
          { id: 'blizzard', name: 'Blizzard Burst', icon: '\u2744', max: 8, tier: 0, slot: 'Q', cd: 7,
            desc: (r) => { const v = V.blizzard(r); return `ACTIVE. Freeze every foe around you for ${v.freeze.toFixed(1)}s and deal ${pct(v.dmg)} damage.`; } },
          { id: 'deepfreeze', name: 'Deep Freeze', icon: '\u{1F9CA}', max: 10, tier: 0, desc: (r) => `Freezes last ${V.deepfreeze(r).toFixed(2)}s longer.` },
          { id: 'hail', name: 'Hailstorm', icon: '\u2601', max: 8, tier: 1, slot: 'T', cd: 9,
            desc: (r) => { const v = V.hail(r); return `ACTIVE. A storm pounds an area for ${v.dur.toFixed(2)}s, ${pct(v.dmg)} damage per stone.${r >= 6 ? ' It ends in a lightning strike.' : ''}`; } },
          { id: 'shatter', name: 'Shatter', icon: '\u2737', max: 8, tier: 2, desc: (r) => `Frozen foes take +${pct(V.shatter(r))} damage.` },
        ],
      },
      {
        id: 'aurora', name: 'Northern Lights', blurb: 'Beams and healing light',
        nodes: [
          { id: 'beam', name: 'Aurora Beam', icon: '\u2604', max: 8, tier: 0, slot: 'R', cd: 6,
            desc: (r) => { const v = V.beam(r); return `ACTIVE. Channel northern light for ${v.dur.toFixed(2)}s, ${pct(v.dmg)} damage many times a second.`; } },
          { id: 'glow', name: 'Glow of Home', icon: '\u2600', max: 10, tier: 0, desc: (r) => `Regenerate ${V.glow(r).toFixed(2)} health per second.` },
          { id: 'split', name: 'Starlight Bolts', icon: '\u2726', max: 7, tier: 1, desc: (r) => { const v = V.split(r); return `Frost Bolt fires ${v.extra} extra bolt${v.extra > 1 ? 's' : ''}, and bolts deal +${pct(v.dmg)} damage.`; } },
          { id: 'warm', name: 'Warm Heart', icon: '\u2665', max: 8, tier: 2, desc: (r) => `Heal ${V.warm(r).toFixed(1)} health whenever an ability hits.` },
        ],
      },
      {
        id: 'snow', name: 'Snowman', blurb: 'Allies and icy armor',
        nodes: [
          { id: 'icearmor', name: 'Ice Armor', icon: '\u{1F6E1}', max: 10, tier: 0, desc: (r) => `+${V.icearmor(r)} armor (less damage from every hit).` },
          { id: 'chill', name: 'Bitter Chill', icon: '\u2746', max: 10, tier: 0, desc: (r) => `Frost Bolt deals +${pct(V.chill(r))} damage.` },
          { id: 'sentry', name: 'Snowman Sentry', icon: '\u2603', max: 8, tier: 1, slot: 'F', cd: 14,
            desc: (r) => { const v = V.sentry(r); return `ACTIVE. Build a snowman friend that follows Santa and hurls snowballs (${pct(v.dmg)} damage) until it is knocked down. Sturdier with each rank (+${v.hp} health). Casting again rebuilds it.`; } },
          { id: 'frostbite', name: 'Frostbite Aura', icon: '\u2745', max: 7, tier: 2, desc: (r) => `Foes within ${V.frostbite(r)}px of you are slowed.` },
        ],
      },
    ],
  },
};

// How grand an ability looks: 0 (just learned) to 3 (fully mastered)
export function visualTier(path, id, r) {
  const n = findNode(path, id)?.node;
  if (!n || !r) return 0;
  if (r >= n.max) return 3;
  const f = r / n.max;
  return f < 0.35 ? 0 : f < 0.7 ? 1 : 2;
}

export function findNode(path, id) {
  for (const b of TREES[path].branches) for (const n of b.nodes) if (n.id === id) return { node: n, branch: b };
  return null;
}
export function branchPoints(ranks, branch) {
  return branch.nodes.reduce((s, n) => s + (ranks[n.id] || 0), 0);
}
// points spent on the skills above (lower tiers) in a branch
export function pointsBelow(ranks, branch, tier) {
  return branch.nodes.filter((n) => n.tier < tier).reduce((s, n) => s + (ranks[n.id] || 0), 0);
}
// Why a node can't be learned right now (or null if it can).
export function blockReason(path, ranks, points, id) {
  const { node, branch } = findNode(path, id);
  const r = ranks[id] || 0;
  if (r >= node.max) return 'Fully learned';
  const need = TIER_NEED[node.tier];
  if (pointsBelow(ranks, branch, node.tier) < need) return `Needs ${need} points in the ${branch.name} skills above`;
  if (node.req && !ranks[node.req]) return `Needs ${findNode(path, node.req).node.name}`;
  if (points <= 0) return 'No points left';
  return null;
}
// Can one rank of `id` be taken back without breaking anything learned after it?
export function canRefund(path, ranks, id) {
  if (!ranks[id]) return false;
  const test = { ...ranks, [id]: ranks[id] - 1 };
  for (const b of TREES[path].branches)
    for (const n of b.nodes) {
      if (!test[n.id]) continue;
      if (n.tier && pointsBelow(test, b, n.tier) < TIER_NEED[n.tier]) return false;
      if (n.req && !test[n.req]) return false;
    }
  return true;
}
export function activeForSlot(path, ranks, slot) {
  if (!path) return null;
  for (const b of TREES[path].branches) for (const n of b.nodes) if (n.slot === slot) return { node: n, rank: ranks[n.id] || 0 };
  return null;
}
