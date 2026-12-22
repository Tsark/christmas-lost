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
  // the Elf
  volley: (r) => ({ n: 3 + Math.floor(r / 3), dmg: 0.6 + 0.07 * r }),
  fletch: (r) => 0.06 * r,
  quickdraw: (r) => 0.04 * r,
  trickshot: (r) => 0.1 * r,
  windup: (r) => ({ hp: 30 + 18 * r, dmg: 0.35 + 0.05 * r }),
  tinker: (r) => 0.08 * r,
  snare: (r) => ({ dmg: 0.9 + 0.12 * r, hold: 1.0 + 0.15 * r, rad: 42 + 2 * r }),
  jackbox: (r) => 0.25 + 0.1 * r,
  tinsel: (r) => ({ dmg: 0.8 + 0.1 * r }),
  nimble: (r) => 2 * r,
  pockets: (r) => 0.08 * r,
  vanish: (r) => 0.4 + 0.12 * r,
  // the Reindeer
  gore: (r) => ({ dmg: 1.8 + 0.2 * r }),
  sharpen: (r) => 0.06 * r,
  rampage: (r) => 0.04 * r,
  impale: (r) => 0.15 * r,
  buckstomp: (r) => ({ dmg: 1.6 + 0.2 * r, stun: 0.8 + 0.1 * r, rad: 50 + 3 * r }),
  sturdy: (r) => Math.round(r * 1.5),
  gallop: (r) => ({ dmg: 1.6 + 0.18 * r, stun: 0.4 + 0.06 * r }),
  shockhoof: (r) => 0.5 + 0.15 * r,
  leap: (r) => ({ dmg: 1.5 + 0.2 * r, rad: 54 + 3 * r }),
  stamina: (r) => 8 * r,
  harness: (r) => 0.06 * r,
  northstar: (r) => 0.3 * r,
  // Krampus
  chainhook: (r) => ({ dmg: 1.4 + 0.18 * r, len: 140 + 4 * r }),
  rattle: (r) => 0.04 * r,
  shackle: (r) => 0.3 + 0.1 * r,
  thrash: (r) => ({ dmg: 0.8 + 0.1 * r, rad: 46 + 2 * r }),
  howl: (r) => ({ dmg: 0.6 + 0.08 * r, stun: 1.0 + 0.12 * r, rad: 70 + 3 * r }),
  frenzy: (r) => 0.01 * r,
  pounce: (r) => ({ dmg: 1.7 + 0.2 * r, rad: 56 + 3 * r }),
  hunt: (r) => 0.02 * r,
  // the Yeti
  boulder: (r) => ({ dmg: 1.6 + 0.2 * r }),
  packed: (r) => 0.08 * r,
  rolling: (r) => Math.ceil(r / 3),
  roar: (r) => ({ dmg: 0.8 + 0.1 * r, stun: 0.8 + 0.1 * r, rad: 64 + 3 * r }),
  pound: (r) => ({ dmg: 1.2 + 0.15 * r, n: 8 + r }),
  yetileap: (r) => ({ dmg: 2.0 + 0.22 * r, rad: 60 + 3 * r }),
  mittens: (r) => 0.4 * r,
  // the Evil Snowman
  carrots: (r) => ({ n: 5 + Math.floor(r / 2), dmg: 0.55 + 0.07 * r }),
  coalfire: (r) => 0.06 * r,
  burn: (r) => 0.04 * r,
  snowlings: (r) => ({ hp: 35 + 18 * r, dmg: 0.35 + 0.05 * r }),
  crown: (r) => ({ dmg: 0.9 + 0.1 * r, freeze: 1.0 + 0.12 * r, rad: 60 + 3 * r, n: 10 + r }),
  deepcold: (r) => 0.15 * r,
  melt: (r) => ({ dmg: 0.9 + 0.1 * r }),
  refreeze: (r) => 0.03 * r,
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

// The Elf and the Reindeer each have a single path, chosen with the hero.
TREES.elf = {
  name: "Toymaker's Craft",
  basic: 'Toy Bow',
  perk: 'Light-Footed: dash and roll recharge 20% faster.',
  branches: [
    {
      id: 'bow', name: 'Bowstring', blurb: 'Arrows, and plenty of them',
      nodes: [
        { id: 'volley', name: 'Volley', icon: '\u{1F3F9}', max: 8, tier: 0, slot: 'Q', cd: 6,
          desc: (r) => { const v = V.volley(r); return `ACTIVE. Loose a fan of ${v.n} arrows, ${pct(v.dmg)} damage each.`; } },
        { id: 'fletch', name: 'Goose Fletching', icon: '\u{1FAB6}', max: 10, tier: 0, desc: (r) => `+${pct(V.fletch(r))} arrow damage.` },
        { id: 'quickdraw', name: 'Quick Draw', icon: '\u27B6', max: 8, tier: 1, desc: (r) => `Shoot ${pct(V.quickdraw(r))} faster.` },
        { id: 'trickshot', name: 'Trick Shot', icon: '\u{1F3AF}', max: 7, tier: 2, desc: (r) => `Arrows have a ${pct(V.trickshot(r))} chance to ricochet to another foe.` },
      ],
    },
    {
      id: 'shop', name: 'Workshop', blurb: 'Toys that fight for you',
      nodes: [
        { id: 'windup', name: 'Wind-Up Soldier', icon: '\u{1F482}', max: 8, tier: 0, slot: 'R', cd: 14,
          desc: (r) => { const v = V.windup(r); return `ACTIVE. Wind up a toy soldier that marches after you firing corks (${pct(v.dmg)} damage) until it is knocked down. Sturdier with each rank (+${v.hp} health).`; } },
        { id: 'tinker', name: 'Tinkering', icon: '\u2699', max: 10, tier: 0, desc: (r) => `Toy soldiers hit ${pct(V.tinker(r))} harder.` },
        { id: 'snare', name: 'Ribbon Snare', icon: '\u{1F380}', max: 8, tier: 1, slot: 'T', cd: 9,
          desc: (r) => { const v = V.snare(r); return `ACTIVE. Toss a snare at the aimed spot. A moment later it snaps shut: ${pct(v.dmg)} damage, holding foes for ${v.hold.toFixed(1)}s.`; } },
        { id: 'jackbox', name: 'Jack-in-the-Box', icon: '\u{1F381}', max: 7, tier: 2, desc: (r) => `Snares burst open for ${pct(V.jackbox(r))} more damage in a wider ring.` },
      ],
    },
    {
      id: 'mischief', name: 'Mischief', blurb: 'Too quick to catch',
      nodes: [
        { id: 'tinsel', name: 'Tinsel Dash', icon: '\u2728', max: 8, tier: 0, slot: 'F', cd: 8,
          desc: (r) => `ACTIVE. Dart forward in a streak of tinsel that cuts every foe along the way for ${pct(V.tinsel(r).dmg)} damage.` },
        { id: 'nimble', name: 'Nimble Feet', icon: '\u{1F45F}', max: 10, tier: 0, desc: (r) => `+${V.nimble(r)} speed.` },
        { id: 'pockets', name: 'Deep Pockets', icon: '\u{1F36A}', max: 8, tier: 1, desc: (r) => `${pct(V.pockets(r))} chance to find an extra cookie.` },
        { id: 'vanish', name: 'Now You See Me', icon: '\u{1F47B}', max: 7, tier: 2, desc: (r) => `After a roll, your next arrow deals +${pct(V.vanish(r))} damage.` },
      ],
    },
  ],
};
TREES.reindeer = {
  name: "The Herd's Strength",
  basic: 'Antler Toss',
  perk: 'Thick Hide: take 15% less damage.',
  branches: [
    {
      id: 'antlers', name: 'Antlers', blurb: 'Gore and toss',
      nodes: [
        { id: 'gore', name: 'Gore', icon: '\u{1F98C}', max: 8, tier: 0, slot: 'Q', cd: 6,
          desc: (r) => `ACTIVE. Sweep your antlers in a wide arc for ${pct(V.gore(r).dmg)} damage, tossing foes aside.` },
        { id: 'sharpen', name: 'Sharp Tines', icon: '\u2694', max: 10, tier: 0, desc: (r) => `+${pct(V.sharpen(r))} melee damage.` },
        { id: 'rampage', name: 'Rampage', icon: '\u{1F4A2}', max: 8, tier: 1, desc: (r) => `Attack ${pct(V.rampage(r))} faster.` },
        { id: 'impale', name: 'Toss', icon: '\u2191', max: 7, tier: 2, desc: (r) => `The third blow of each combo deals +${pct(V.impale(r))} damage.` },
      ],
    },
    {
      id: 'hooves', name: 'Hooves', blurb: 'Stomp and gallop',
      nodes: [
        { id: 'buckstomp', name: 'Buck Stomp', icon: '\u2739', max: 8, tier: 0, slot: 'R', cd: 7,
          desc: (r) => { const v = V.buckstomp(r); return `ACTIVE. Rear up and stomp: ${pct(v.dmg)} damage around you, stunning for ${v.stun.toFixed(1)}s.`; } },
        { id: 'sturdy', name: 'Winter Coat', icon: '\u{1F9E5}', max: 10, tier: 0, desc: (r) => `+${V.sturdy(r)} armor.` },
        { id: 'gallop', name: 'Gallop', icon: '\u{1F40E}', max: 8, tier: 1, slot: 'T', cd: 5,
          desc: (r) => `ACTIVE. Gallop forward, bowling foes over for ${pct(V.gallop(r).dmg)} damage.` },
        { id: 'shockhoof', name: 'Thunder Hooves', icon: '\u26A1', max: 7, tier: 2, desc: (r) => `Gallops end in a stomp for ${pct(V.shockhoof(r))} damage.` },
      ],
    },
    {
      id: 'sky', name: 'Sky Runner', blurb: 'Born to pull the sleigh',
      nodes: [
        { id: 'leap', name: 'Leap', icon: '\u{1F319}', max: 8, tier: 0, slot: 'F', cd: 10,
          desc: (r) => `ACTIVE. Leap into the sky and land on the aimed spot for ${pct(V.leap(r).dmg)} damage. Nothing can touch you in the air.` },
        { id: 'stamina', name: 'Stamina', icon: '\u2764', max: 10, tier: 0, desc: (r) => `+${V.stamina(r)} max health.` },
        { id: 'harness', name: 'Sleigh Harness', icon: '\u{1F514}', max: 8, tier: 1, desc: (r) => `Dash and roll recharge ${pct(V.harness(r))} faster.` },
        { id: 'northstar', name: 'North Star', icon: '\u2B50', max: 7, tier: 2, desc: (r) => `Regenerate ${V.northstar(r).toFixed(1)} health a second while moving.` },
      ],
    },
  ],
};

// The unlockable heroes: one path each, like the Elf and the Reindeer.
TREES.krampus = {
  name: 'The Old Ways',
  basic: 'Chain Lash',
  perk: 'Hard Winter: playing Krampus is the harder replay. Foes and guardians are tougher, and drop more cookies.',
  branches: [
    {
      id: 'chains', name: 'Chains', blurb: 'Bind and drag',
      nodes: [
        { id: 'chainhook', name: 'Chain Hook', icon: '\u26D3', max: 8, tier: 0, slot: 'Q', cd: 7,
          desc: (r) => { const v = V.chainhook(r); return `ACTIVE. Fling a chain ${v.len} paces: ${pct(v.dmg)} damage, dragging every foe it catches back to you.`; } },
        { id: 'sharpen', name: 'Iron Claws', icon: '\u2694', max: 10, tier: 0, desc: (r) => `+${pct(V.sharpen(r))} melee damage.` },
        { id: 'rattle', name: 'Rattling Chains', icon: '\u27B0', max: 8, tier: 1, desc: (r) => `Chain Lash ${pct(V.rattle(r))} faster.` },
        { id: 'shackle', name: 'Shackle', icon: '\u{1F512}', max: 7, tier: 2, desc: (r) => `Foes caught by Chain Hook are held for ${V.shackle(r).toFixed(1)}s.` },
      ],
    },
    {
      id: 'birch', name: 'Birch Switch', blurb: 'The fury of the season',
      nodes: [
        { id: 'thrash', name: 'Thrash', icon: '\u{1F33F}', max: 8, tier: 0, slot: 'R', cd: 8,
          desc: (r) => `ACTIVE. Three wild blows all around you, ${pct(V.thrash(r).dmg)} damage each.` },
        { id: 'sturdy', name: 'Matted Hide', icon: '\u{1F9E5}', max: 10, tier: 0, desc: (r) => `+${V.sturdy(r)} armor.` },
        { id: 'howl', name: 'Dread Howl', icon: '\u{1F4E2}', max: 8, tier: 1, slot: 'T', cd: 12,
          desc: (r) => { const v = V.howl(r); return `ACTIVE. A howl that freezes foes with dread for ${v.stun.toFixed(1)}s (${pct(v.dmg)} damage).`; } },
        { id: 'frenzy', name: 'Frenzy', icon: '\u{1FA78}', max: 7, tier: 2, desc: (r) => `Melee hits heal you for ${pct(V.frenzy(r))} of the damage dealt.` },
      ],
    },
    {
      id: 'night', name: 'Night Hunter', blurb: 'Out of the dark',
      nodes: [
        { id: 'pounce', name: 'Pounce', icon: '\u{1F319}', max: 8, tier: 0, slot: 'F', cd: 9,
          desc: (r) => `ACTIVE. Bound to the aimed spot and come down for ${pct(V.pounce(r).dmg)} damage. Nothing can touch you in the air.` },
        { id: 'stamina', name: 'Old Strength', icon: '\u2764', max: 10, tier: 0, desc: (r) => `+${V.stamina(r)} max health.` },
        { id: 'harness', name: 'Night Running', icon: '\u{1F463}', max: 8, tier: 1, desc: (r) => `Dash and roll recharge ${pct(V.harness(r))} faster.` },
        { id: 'hunt', name: 'The Hunt', icon: '\u{1F356}', max: 7, tier: 2, desc: (r) => `Each Pounce heals you for ${pct(V.hunt(r))} of your max health.` },
      ],
    },
  ],
};
TREES.yeti = {
  name: 'Mountain Heart',
  basic: 'Big Paws',
  perk: 'Thick Fur: takes 20% less damage.',
  branches: [
    {
      id: 'avalanche', name: 'Avalanche', blurb: 'Snow, packed hard',
      nodes: [
        { id: 'boulder', name: 'Hurl Boulder', icon: '\u26AA', max: 8, tier: 0, slot: 'Q', cd: 6,
          desc: (r) => `ACTIVE. Hurl a huge snowball that bowls through foes for ${pct(V.boulder(r).dmg)} damage.` },
        { id: 'sharpen', name: 'Heavy Paws', icon: '\u{1F43E}', max: 10, tier: 0, desc: (r) => `+${pct(V.sharpen(r))} melee damage.` },
        { id: 'packed', name: 'Packed Snow', icon: '\u2744', max: 8, tier: 1, desc: (r) => `Snowballs hit ${pct(V.packed(r))} harder.` },
        { id: 'rolling', name: 'Rolling Thunder', icon: '\u{1F3D4}', max: 7, tier: 2, desc: (r) => `Hurl Boulder throws ${V.rolling(r)} more snowball${V.rolling(r) > 1 ? 's' : ''}.` },
      ],
    },
    {
      id: 'roar', name: 'Roar', blurb: 'Shake the mountains',
      nodes: [
        { id: 'roar', name: 'Mountain Roar', icon: '\u{1F4E2}', max: 8, tier: 0, slot: 'R', cd: 10,
          desc: (r) => { const v = V.roar(r); return `ACTIVE. A roar that hurls foes back and stuns them for ${v.stun.toFixed(1)}s (${pct(v.dmg)} damage).`; } },
        { id: 'sturdy', name: 'Thick Fur', icon: '\u{1F9E5}', max: 10, tier: 0, desc: (r) => `+${V.sturdy(r)} armor.` },
        { id: 'pound', name: 'Ground Pound', icon: '\u2739', max: 8, tier: 1, slot: 'T', cd: 8,
          desc: (r) => { const v = V.pound(r); return `ACTIVE. Pound the ground: ${pct(v.dmg)} damage nearby, and ${v.n} shards of ice fly out.`; } },
        { id: 'frenzy', name: 'Wild Heart', icon: '\u{1FA78}', max: 7, tier: 2, desc: (r) => `Melee hits heal you for ${pct(V.frenzy(r))} of the damage dealt.` },
      ],
    },
    {
      id: 'peaks', name: 'High Peaks', blurb: 'Home is the mountain',
      nodes: [
        { id: 'yetileap', name: 'Avalanche Leap', icon: '\u{1F3D4}', max: 8, tier: 0, slot: 'F', cd: 10,
          desc: (r) => `ACTIVE. Leap onto the aimed spot and crash down for ${pct(V.yetileap(r).dmg)} damage. Nothing can touch you in the air.` },
        { id: 'stamina', name: 'Mountain Blood', icon: '\u2764', max: 10, tier: 0, desc: (r) => `+${V.stamina(r)} max health.` },
        { id: 'harness', name: 'Snow Stride', icon: '\u{1F463}', max: 8, tier: 1, desc: (r) => `Dash and roll recharge ${pct(V.harness(r))} faster.` },
        { id: 'mittens', name: 'Lost Mittens', icon: '\u{1F9E4}', max: 7, tier: 2, desc: (r) => `All those mittens keep you warm: regenerate ${V.mittens(r).toFixed(1)} health a second.` },
      ],
    },
  ],
};
TREES.snowman = {
  name: "Winter's Grudge",
  basic: 'Coal Toss',
  perk: 'Made of Snow: regenerates 2 health a second while standing still.',
  branches: [
    {
      id: 'carrot', name: 'Carrot and Coal', blurb: 'Everything it has, thrown',
      nodes: [
        { id: 'carrots', name: 'Carrot Volley', icon: '\u{1F955}', max: 8, tier: 0, slot: 'Q', cd: 6,
          desc: (r) => { const v = V.carrots(r); return `ACTIVE. Fling a fan of ${v.n} carrots that pierce foes, ${pct(v.dmg)} damage each.`; } },
        { id: 'coalfire', name: 'Burning Coal', icon: '\u{1F525}', max: 10, tier: 0, desc: (r) => `Coal and carrots hit ${pct(V.coalfire(r))} harder.` },
        { id: 'quickdraw', name: 'Quick Hands', icon: '\u27B6', max: 8, tier: 1, desc: (r) => `Toss coal ${pct(V.quickdraw(r))} faster.` },
        { id: 'burn', name: 'Cinders', icon: '\u2668', max: 7, tier: 2, desc: (r) => `Coal has a ${pct(V.burn(r))} chance to freeze a foe solid.` },
      ],
    },
    {
      id: 'garden', name: 'The Garden', blurb: 'Never alone again',
      nodes: [
        { id: 'snowlings', name: 'Build Snowlings', icon: '\u26C4', max: 8, tier: 0, slot: 'R', cd: 14,
          desc: (r) => { const v = V.snowlings(r); return `ACTIVE. Build a snowling that follows you and throws snowballs (${pct(v.dmg)} damage) until it is knocked down. Sturdier with each rank (+${v.hp} health).`; } },
        { id: 'tinker', name: 'Good Snow', icon: '\u2744', max: 10, tier: 0, desc: (r) => `Snowlings hit ${pct(V.tinker(r))} harder.` },
        { id: 'crown', name: 'Blizzard Crown', icon: '\u{1F451}', max: 8, tier: 1, slot: 'T', cd: 12,
          desc: (r) => { const v = V.crown(r); return `ACTIVE. Freeze every foe around you for ${v.freeze.toFixed(1)}s (${pct(v.dmg)} damage) and spin out ${v.n} icicles.`; } },
        { id: 'deepcold', name: 'Deep Cold', icon: '\u2603', max: 7, tier: 2, desc: (r) => `Blizzard Crown freezes ${V.deepcold(r).toFixed(2)}s longer.` },
      ],
    },
    {
      id: 'thaw', name: 'Thaw', blurb: 'Melt away, freeze again',
      nodes: [
        { id: 'melt', name: 'Melt', icon: '\u{1F4A7}', max: 8, tier: 0, slot: 'F', cd: 8,
          desc: (r) => `ACTIVE. Melt into a puddle and slide forward, chilling every foe you pass for ${pct(V.melt(r).dmg)} damage. Nothing can touch a puddle.` },
        { id: 'stamina', name: 'Bigger Snowballs', icon: '\u2764', max: 10, tier: 0, desc: (r) => `+${V.stamina(r)} max health.` },
        { id: 'nimble', name: 'Hop Along', icon: '\u{1F463}', max: 8, tier: 1, desc: (r) => `+${V.nimble(r)} speed.` },
        { id: 'refreeze', name: 'Refreeze', icon: '\u{1F9CA}', max: 7, tier: 2, desc: (r) => `Each Melt heals you for ${pct(V.refreeze(r))} of your max health.` },
      ],
    },
  ],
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
