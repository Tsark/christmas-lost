import { Input } from './input.js';
import { buildSanta, buildElf, buildHudArt, buildCombatArt, whiteOf } from './chars.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { AB, SLOT_KEYS, POINTS_PER_LEVEL, POOL_NAMES, slotsAt, poolOf } from './abilities.js';
import { iconArt, FULL } from './flake.js';
import { createSkyMenu } from './skymenu.js';
import { statsHtml } from './stats.js';
import { makeSnowman } from './props.js';
import { Combat, TYPES } from './combat.js';
import { clamp } from './util.js';
import { settings, ACTIONS, keyName, shortKey } from './settings.js';
import { MapView } from './mapview.js';
import { partyScale, MODE, corruption, lootBand, TIER_LEVEL, bossRage, LEVELS, DIALS, levelOf, setLevel } from './difficulty.js';
import { buildBossArt } from './bossart.js';
import { createBoss, BOSS_INFO } from './bosses.js';
import { initAudio, sfx, music, setVolumes } from './audio.js';
import { ITEMS, buildItemArt, START_INVENTORY } from './items.js';
import { buildCave, Krampus, PETER_LETTER } from './finale.js';
import { Chat, drawBubble } from './chat.js';
import { Intro } from './intro.js';
import { setupFullscreen, goFullscreen, installed } from './fullscreen.js';
import { VisionScene, LairScene, drawMemory } from './cine.js';
import { Weather, WEATHERS } from './weather.js';
import { buildMobArt } from './mobs.js';
import { buildCacheArt, Cache } from './caches.js';
import { createMultiplayer } from './mp.js';
import { createRoster } from './roster.js';
import { createPvp } from './pvp.js';
import { createWilds } from './critters.js';
import { recordOf } from './pvpnet.js';
import { pvpOf } from './ranks.js';
import { emblem, metal } from './emblems.js';
import { HEROES, HERO_ORDER, buildHeroArt, buildFriendArt, peterPortrait, makeToySoldier } from './heroes.js';
import { traitsKill } from './traits.js';
import { GEAR, RARITY, SLOT_NAMES, SPECIALS, ACTIVES, buildGearArt, rollItem, statLines, fits, priceOf, sellPrice, LOOT, SETS, setsWorn, bonusText } from './gear.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const ctx = canvas.getContext('2d');
const light = document.createElement('canvas');
const lctx = light.getContext('2d');
let VW = 480, VH = 300;
let ghostCv = null;
let weather = null, lastLights = [], lastWeatherT = 0;
const FG_PARALLAX = 1.3;
const WORLD_VER = 3; // 2: the guardian roads were tripled in length (2026-12-21); 3: roads, rivers and bridges relaid (2026-12-22)

const safe = { l: 0, r: 0 }, safeProbe = document.createElement('div');
safeProbe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
document.body.appendChild(safeProbe);
// Each game pixel is a whole number of device pixels, with the view about 300 game pixels tall.
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const dev = Math.max(1, Math.round((innerHeight * dpr) / 300));
  const css = dev / dpr;
  VW = Math.ceil(innerWidth / css); VH = Math.ceil(innerHeight / css);
  canvas.width = VW; canvas.height = VH;
  canvas.style.width = VW * css + 'px';
  canvas.style.height = VH * css + 'px';
  light.width = VW; light.height = VH;
  ctx.imageSmoothingEnabled = false;
  document.documentElement.style.setProperty('--gp', css + 'px');
  // keep the health bar and the keys clear of a phone's notch and rounded corners
  const q = getComputedStyle(safeProbe);
  safe.l = Math.ceil((parseFloat(q.paddingLeft) || 0) / css); safe.r = Math.ceil((parseFloat(q.paddingRight) || 0) / css);
}
addEventListener('resize', resize);
resize();

const input = new Input();
// browsers only allow sound after the player interacts with the page
const unlockAudio = () => { initAudio(); setVolumes(settings.music ?? 0.5, settings.sfx ?? 0.7); };
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);
document.body.classList.toggle('touch', input.touchMode);

let art, world, player, combat, mapView, mp = null;
let wilds = null, overworld = null, cave = null, doorSpot = null; // the forest, the ice cave, and the spot outside the cave door
const game = {
  state: 'loading', t: 0, cam: { x: 0, y: 0 }, view: { x: 0, y: 0 }, zone: null, keys: 0,
  flags: {}, checkpoint: null, deadT: 0, paused: false,
  // multiplayer groundwork: party size drives difficulty; menus don't pause the world in multiplayer
  multiplayer: false, partySize: 1,
  pvp: null, // while in the lobby or an arena (pvp.js)
};

function init() {
  const santa = buildSanta();
  const santaFlash = {};
  for (const d in santa) santaFlash[d] = santa[d].map(whiteOf);
  art = { santa, santaFlash, heroes: buildHeroArt(), friends: buildFriendArt(), soldier: makeToySoldier(), elf: buildElf(), mobs: buildMobArt(), caches: buildCacheArt(), gear: buildGearArt(), ...buildCombatArt(), ...buildHudArt(), snowman: makeSnowman().img };
  // a suit for each ability path
  art.suits = { classic: { set: santa, flash: santaFlash } };
  for (const k of ['crunch', 'magic']) { const st = buildSanta(k), fl = {}; for (const d in st) fl[d] = st[d].map(whiteOf); art.suits[k] = { set: st, flash: fl }; }
  art.boss = buildBossArt(santa);
  Object.assign(art, buildItemArt());
  for (const c of document.querySelectorAll('.item-ico')) c.getContext('2d').drawImage(art.potion, 0, 0);
  $('walletIco').getContext('2d').drawImage(art.cookie, 0, 0);
  world = overworld = buildWorld();
  // presents open: the game draws them, shut or opened, from the save
  for (const p of world.props) if (p.present) p.draw = (g, cx, cy, t) => drawPresent(g, p.present, cx, cy, t);
  const door = world.interact.find((i) => i.door);
  doorSpot = { x: Math.round(door.x), y: Math.round(door.y + 26) };
  wilds = createWilds(world, art);
  combat = new Combat(world, art);
  mapView = new MapView(world);
  weather = new Weather(1225, input.touchMode);
  player = new Player(world.start.x, world.start.y, art); combat.hero = player; dressPlayer();
  game.checkpoint = { ...world.start };
  mp = createMultiplayer({
    game, get player() { return player; }, get world() { return world; }, combat, art, chat, ui, Player,
    get weather() { return weather; }, save: () => save(), loadSave: () => loadSave(),
    startBoss: (z, remote) => startBoss(z, remote), onKeyRemote: (id) => onKeyRemote(id),
    respawnMember: (enc, i) => { const f = foeScale(); combat.spawnMember(enc, i, f.scale, f.party); },
    onJoined: () => onJoined(),
    enterCaveRemote: () => enterCaveRemote(), keysFromFlags: () => Object.keys(game.flags.beat || {}).filter((k) => game.flags.beat[k]).length,
  });
  game.cam.x = world.hub.x - VW / 2; game.cam.y = world.hub.y - VH / 2;
  window.__game = { get mp() { return mp; }, game, player, get world() { return world; }, get intro() { return intro; }, get weather() { return weather; }, step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) { update(dt); } render(); input.endFrame(); }, art, combat, dialog, refreshSkillUi: () => refreshSkillUi(), onDoor: (it) => onDoor(it), enterCave: () => enterCave(), get cine() { return cine; }, stepCine: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n && cine; i++) stepCine(dt); input.endFrame(); }, startGame: (c, h) => startGame(c, h), get pvp() { return game.pvp; }, input };
  game.state = 'title';
  $('loading').remove();
  try { localStorage.removeItem('christmas-lost-save-v1'); } catch { /* ignore */ }
  setupTitle();
  setupFullscreen(() => input.touchMode);
  arrive();
  requestAnimationFrame(frame);
}
setTimeout(init, 30);

/* ---------------------------------------------------------------- Saving */
// every character keeps a game of their own (see roster.js); these work on the one being played
const roster = createRoster({ nameOf: (c) => (HEROES[c] || HEROES.santa).name, firstName: () => settings.name });
const loadSave = () => roster.load();
function save() {
  // in the PvP lobby only what was learned, chosen or worn is kept: the story's save stays exactly as it was
  if (game.pvp) { const old = roster.load(); if (old) roster.write(game.pvp.saveFor(old, player)); return; }
  const s = {
    worldVer: WORLD_VER, checkpoint: game.checkpoint, keys: game.keys, flags: game.flags, explored: mapView.serialize(),
    p: { char: player.char || 'santa', shop: player.shop || null, rewarded: player.rewarded || {}, path: player.path, level: player.level, xp: player.xp, maxHp: player._b.maxHp, power: player._b.power, armor: player._b.armor, gear: player.gear, bag: player.bag, cookies: player.cookies || 0, points: player.points + combat.pickups.filter((k) => k.kind === 'star').length, flakes: player.flakes, slots: player.slots,
      inv: { ...player.inv, potion: (player.inv.potion || 0) + combat.pickups.filter((k) => k.kind === 'potion').length } },
  };
  const out = mp ? mp.saveFor(s) : s;
  roster.write(out);
}
// the hero of a saved game: stats, abilities, gear and bag. True if their points were handed back (a save from before the snowflakes)
function dressHero(pl, s) {
  let refunded = false;
  // own stats first (gear is put on afterwards, on top of them)
  pl.gear = { weapon: null, hat: null, robe: null, boots: null };
  pl.slots = [null, null, null, null, null]; pl.flakes = {};
  const sp = { ...(s.p || {}) };
  if (!sp.flakes) { // from before the snowflakes: every point comes back, at the new rate
    const had = (sp.points || 0) + Object.values(sp.ranks || {}).reduce((n, r) => n + r, 0), lv = sp.level || 1;
    sp.points = POINTS_PER_LEVEL * (lv - 1) + Math.max(0, had - 2 * (lv - 1)); sp.flakes = {}; sp.slots = [null, null, null, null, null];
    refunded = lv > 1;
  }
  delete sp.ranks; const { flakes, slots, ...rest } = sp;
  Object.assign(pl, { ...rest, gear: undefined });
  pl.flakes = Object.fromEntries(Object.entries(flakes).filter(([id]) => AB[id])); pl.slots = [0, 1, 2, 3, 4].map((i) => (slots && AB[slots[i]] ? slots[i] : null)); pl.uses = {}; pl.touchKit();
  pl.gear = { weapon: null, hat: null, robe: null, boots: null, ...((s.p && s.p.gear) || {}) };
  if (!Array.isArray(pl.bag)) pl.bag = [];
  pl._b.speed = (HEROES[pl.char] || HEROES.santa).stats.speed; // (not in the save: every hero has a pace of their own)
  return refunded;
}
function applySave(s) {
  game.keys = s.keys || 0; game.flags = s.flags || {}; game.checkpoint = s.checkpoint || { ...world.start };
  // a save from the smaller, older world: everything carries over except where Santa stood and the map
  const oldWorld = !(s.worldVer >= 2);
  if (oldWorld) { game.checkpoint = { ...world.start }; s.explored = null; }
  // the roads were relaid since: every place is where it was, but a tree or a river may now stand on the spot
  if (s.worldVer !== WORLD_VER) {
    const c = game.checkpoint, blocked = (x, y) => world.hitBox(x, y, 6, 4) || world.isIce(x, y);
    for (let k = 0; k < 400 && blocked(c.x, c.y); k++) { const a = k * 2.4, r = 6 + k * 2, x = Math.round(game.checkpoint.x + Math.cos(a) * r), y = Math.round(game.checkpoint.y + Math.sin(a) * r); if (!blocked(x, y)) { game.checkpoint = { x, y }; break; } }
  }
  if (dressHero(player, s)) game.refunded = true;
  if (!HEROES[player.char] || (HEROES[player.char].locked && !profile[HEROES[player.char].locked])) player.char = 'santa';
  player.cookies = player.cookies || 0;
  // guardian rewards are personal now (each player in a party earns their own)
  if (!player.rewarded) player.rewarded = { ...(s.flags?.rewarded || {}) };
  if (!player.inv || typeof player.inv !== 'object') player.inv = START_INVENTORY(); // saves from before the inventory existed
  mapView.load(s.explored);
  player.hp = player.maxHp;
  player.x = game.checkpoint.x; player.y = game.checkpoint.y;
  for (const enc of world.encounters) if (enc.first && game.flags.firstDone) enc.dead = enc.members.map(() => true);
  // a guardian beaten before the key was picked up leaves its key waiting in the arena
  for (const id in game.flags.defeated || {}) if (!game.flags.beat?.[id] && !SECRET_IDS.includes(id)) { const z = world.zone(id); if (z) dropKey(id, z.x, z.y); }
  // saves from before rewards existed get theirs now
  for (const id in game.flags.beat || {}) grantReward(id);
  player.hp = player.maxHp;
  refreshSkillUi();
}

/* ---------------------------------------------------------------- UI bits */
const ui = {
  bannerT: 0,
  banner(text) { const b = $('banner'); b.textContent = text; b.classList.add('on'); this.bannerT = 2.6; },
  prompt(text) { const p = $('prompt'); if (p.textContent !== text) p.textContent = text; p.classList.toggle('on', !!text); },
};

function objective() {
  if (game.pvp) return game.pvp.objective();
  if (!game.flags.firstDone) return 'Follow the claw tracks';
  if (!player.path) return `Open the ability menu (${input.touchMode ? 'tap i' : shortKey('menu')})`;
  if (!game.flags.sawDoor) return 'Follow the claw tracks to the ice cave';
  if (game.keys < 6) return `Defeat the six guardians and take their keys (${game.keys}/6)`;
  if (game.flags.won) return 'Merry Christmas';
  if (game.inCave) return game.bossFight ? 'Stop Krampus' : 'Find the creature';
  return 'Return to the ice cave';
}

let dialogTapped = false;
$('dialog').addEventListener('pointerdown', (e) => { e.stopPropagation(); dialogTapped = true; });
const dialog = {
  open: false, lines: [], i: 0, shown: 0, done: null,
  show(lines, done) {
    this.lines = lines.map((l) => (typeof l === 'string' ? { text: l } : l));
    this.i = 0; this.shown = 0; this.done = done || null; this.open = true;
    $('dialog').classList.add('on');
    this.enter();
    this.render();
  },
  // a line may switch the full-screen scene ({scene}) or start something happening ({on})
  enter() {
    const l = this.lines[this.i];
    if ('scene' in l) setScene(l.scene);
    if (l.on) l.on();
  },
  render() {
    const l = this.lines[this.i];
    $('dname').textContent = l.who || '';
    $('dname').style.display = l.who ? 'block' : 'none';
    $('dtext').textContent = l.text.slice(0, Math.floor(this.shown));
    $('dmore').style.visibility = this.shown >= l.text.length ? 'visible' : 'hidden';
  },
  update(dt) {
    const l = this.lines[this.i];
    if (this.shown < l.text.length) { this.shown = Math.min(l.text.length, this.shown + dt * 48); this.render(); }
    if (input.pressed('act') || input.pressed('attack') || input.pressed('start') || dialogTapped) {
      dialogTapped = false;
      if (this.shown < l.text.length) { this.shown = l.text.length; this.render(); return; }
      if (++this.i >= this.lines.length) {
        this.open = false;
        $('dialog').classList.remove('on');
        if (game.scene && game.scene.kind !== 'end') setScene(null);
        const d = this.done; this.done = null;
        if (d) d();
        return;
      }
      this.shown = 0; this.enter(); this.render();
    }
  },
};
// the hero's name, for gameplay text (the cutscenes stay Santa's story whoever you play)
const HERO_NAMES = { santa: 'Santa', elf: 'the Elf', reindeer: 'the Reindeer', krampus: 'Krampus', yeti: 'the Yeti', snowman: 'the Evil Snowman', direwolf: 'the Dire Wolf', lostboy: 'the Lost Boy', huntsman: 'the Huntsman' };
const heroName = () => HERO_NAMES[player.char] || 'Santa';
const HeroName = () => { const n = heroName(); return n[0].toUpperCase() + n.slice(1); };
const heroHis = () => (!player.char || player.char === 'santa' || player.char === 'krampus' || player.char === 'lostboy' || player.char === 'huntsman' ? 'his' : 'their');
const heroText = (s) => s.replace(/^\{N\}/, HeroName()).replace(/\{N\}/g, heroName()).replace(/\{his\}/g, heroHis());
function setScene(kind) {
  game.scene = kind ? { kind, t: 0 } : null;
  document.body.classList.toggle('cine', !!kind || game.finale?.stage === 'end');
}

/* ---------------------------------------------------------------- Ability menu (I) */
const menu = {
  open: false,
  toggle() { if (this.open) this.close(); else this.show(); },
  show() {
    if (dialog.open || game.state !== 'play') return;
    if (game.pvp?.locked('abilities')) { ui.banner(game.pvp.play ? 'Not in the middle of this' : 'Abilities are set until the match is over'); return; }
    if (player.level < 2) {
      dialog.show(['You must level up to level 2 before you can learn abilities.']);
      return;
    }
    this.open = true; syncPause(); this.hp0 = player.hp;
    if (!player.path) $('choice').classList.add('on'); else sky.show();
  },
  back() { if (!sky.on || !sky.stepBack()) this.close(); },
  close() {
    this.open = false; syncPause();
    $('choice').classList.remove('on'); sky.hide();
    refreshSkillUi(); save();
  },
};
const slotAct = (i) => 'a' + (i + 1);
let subject = null; // { id, pl }: whose abilities are open on the PvP screen
const sky = createSkyMenu({
  player: () => (subject ? subject.pl : player), touch: () => input.touchMode, sfx, keyName: (i) => (input.touchMode ? `button ${i + 1}` : shortKey(slotAct(i))),
  swapWhy: () => (subject ? null : game.pvp?.locked('abilities') ? 'Not now: your choices are set until this is over.' : game.bossFight ? 'Not during a guardian fight: your choices are set until it is over.' : null),
  changed: () => { if (subject) { keepSubject(); return; } refreshSkillUi(); save(); }, close: () => (subject ? closeSubject() : menu.close()), confirm: (text, yes) => confirmBox(text, yes),
  heroSprite: () => { const p = subject ? subject.pl : player, h = p.char !== 'santa' && art.heroes[p.char]; return (h || art.suits[p.path || 'classic']).set.down[1]; },
  title: () => (subject ? subject.name : HeroName()),
});
// what the stats panels call things
function dressPlayer() { player.slotName = (i) => (input.touchMode ? String(i + 1) : shortKey(slotAct(i))); player.passiveName = (id) => AB[id].name; }
for (const b of document.querySelectorAll('[data-path]')) {
  b.addEventListener('click', () => {
    if (player.path) return;
    player.path = b.dataset.path; player.touchKit();
    $('choice').classList.remove('on');
    sky.show();
    refreshSkillUi(); save();
  });
}

function refreshSkillUi() {
  const set = (act, icon, locked, name) => {
    for (const el of document.querySelectorAll(`[data-act="${act}"], [data-slot="${act}"]`)) {
      const ico = el.querySelector('.ico') || el;
      if (typeof icon === 'string') ico.textContent = icon;
      else if (ico.dataset.im !== name) { ico.textContent = ''; const c = document.createElement('canvas'); c.width = c.height = 15; c.getContext('2d').drawImage(icon, 0, 0); ico.appendChild(c); }
      ico.dataset.im = typeof icon === 'string' ? '' : name;
      el.classList.toggle('locked', locked);
      el.title = name;
    }
  };
  set('attack', player.char === 'elf' ? '\u27B6' : player.char === 'reindeer' ? '\u{1F98C}' : player.char === 'krampus' ? '\u26D3' : player.char === 'yeti' ? '\u{1F43E}' : player.char === 'snowman' ? '\u2B24' : player.char === 'direwolf' ? '\u{1F43A}' : player.char === 'lostboy' ? '\u2605' : player.char === 'huntsman' ? '\u{1F3F9}' : player.path === 'magic' ? '\u2726' : '\u2694', false, 'Attack');
  const n = slotsAt(player.level);
  SLOT_KEYS.forEach((s, i) => {
    const id = i < n && player.slots[i], ab = id && AB[id];
    set(slotAct(i), ab ? iconArt(ab.icon) : '+', !ab || ab.type === 'p', ab ? ab.name : 'Empty slot');
    for (const el of document.querySelectorAll(`[data-act="${slotAct(i)}"], [data-slot="${slotAct(i)}"]`)) { el.classList.toggle('shut', i >= n || !player.path); el.classList.toggle('pasv', !!ab && ab.type === 'p'); }
  });
  const act = player.gs().active;
  for (const el of document.querySelectorAll('[data-slot="gear"], [data-act="gear"]')) el.title = act ? ACTIVES[act].name : 'Weapon ability';
  for (const k of ['attack', 'a1', 'a2', 'a3', 'a4', 'a5', 'dash', 'roll', 'potion', 'gear']) { const el = document.querySelector(`[data-slot="${k}"] .key`); if (el) el.textContent = shortKey(k); }
  $('menuBtn').classList.toggle('glow', player.level >= 2 && (player.points > 0 || !player.path));
}

/* ---------------------------------------------------------------- Title */
function startGame(cont, hero = 'santa', name = '') {
  if (game.state !== 'title') return;
  document.activeElement?.blur?.();
  const s = cont ? loadSave() : null;
  if (!s) {
    // (a character who never got past the opening has nothing saved yet: they simply begin again)
    if (cont && roster.me()) hero = roster.me().char; else roster.create(name, HEROES[hero] ? hero : 'santa');
    // a new hero: their own starting stats, and (for the Elf and the Reindeer) their one ability path
    const H = HEROES[hero] || HEROES.santa;
    player.char = HEROES[hero] ? hero : 'santa';
    player._b = { ...H.stats }; player.hp = player.maxHp;
    player.path = H.path || null;
  }
  game.state = 'play';
  $('title').classList.add('off');
  document.body.classList.add('playing');
  if (input.touchMode) {
    if (!installed()) goFullscreen();
    else screen.orientation?.lock?.('landscape')?.catch?.(() => {});
  }
  if (s) applySave(s);
  // Krampus is the harder replay: his world is a Hard Winter
  else game.flags = { ...(game.flags || {}), hard: player.char === 'krampus', diff: newDiff };
  MODE.hard = !!game.flags.hard;
  refreshSkillUi();
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2;
  if (!s) startIntro();
  else { ui.banner(`Welcome back, ${roster.me()?.name || heroName()}`); if (game.refunded) { game.refunded = false; setTimeout(() => dialog.show(['The abilities have changed. Every one is a snowflake now, and all of your points are back in your hands.', `${input.touchMode ? 'Tap the glowing i button' : 'Press ' + shortKey('menu')} to look up at the sky and choose.`]), 1500); } }
}
// the opening cutscene plays first on a new game; Esc or the Skip button jumps ahead
let intro = null;
function startIntro() {
  intro = new Intro(art);
  game.state = 'intro';
  document.body.classList.add('cine', 'intro');
}
function finishIntro() {
  intro = null;
  game.state = 'play';
  document.body.classList.remove('cine', 'intro');
  $('nextIntro').classList.remove('on');
  music('overworld');
  game.fadeA = 1;
  const santa = !player.char || player.char === 'santa';
  setTimeout(() => dialog.show([
    ...(santa ? [
      'Thump. Santa lands in the soft, freshly fallen snow beneath the open window.',
      'Deep claw tracks tear through the drifts, leading off into the dark forest.',
      { who: 'Santa', text: "Whatever you are... those letters aren't yours to take." },
    ] : [
      `Thump. ${HeroName()} lands in the soft snow beneath the open window, close behind Santa.`,
      'Deep claw tracks tear through the drifts, leading off into the dark forest.',
      { who: 'Santa', text: 'Those letters are Christmas itself. Go! Follow those tracks, and I will be right behind you.' },
    ]),
    input.touchMode
      ? 'Controls: drag on the left to move. Right-side buttons attack, roll, dash and use abilities. \u270B talks, i opens abilities, \u2630 pauses, and the map button shows where you have been.'
      : `Controls: ${shortKey('up')}${shortKey('left')}${shortKey('down')}${shortKey('right')} to move, click or ${shortKey('attack')} to attack, ${shortKey('roll')} to roll, ${shortKey('dash')} to dash, ${shortKey('act')} to interact, ${shortKey('map')} for the map, ${shortKey('menu')} for abilities, ${shortKey('chat')} to chat, Esc for the menu.`,
  ]), 700);
}
$('skipIntro').addEventListener('click', (e) => { e.stopPropagation(); (cine || intro)?.skip(); });
$('nextIntro').addEventListener('click', (e) => { e.stopPropagation(); (cine || intro)?.next(); });
// a tap anywhere on the scene also continues (phones have no mouse click)
$('c').addEventListener('pointerdown', (e) => { if ((intro || cine) && e.pointerType !== 'mouse') input.anyTapIntro = true; });
function setupTitle() {
  const me = roster.me() || roster.all()[0], any = !!me;
  if (me) roster.select(me.id);
  $('btnLoad').hidden = $('btnChars').hidden = !any;
  $('btnLoad').textContent = any ? `Continue: ${me.name}` : '';
  $('btnStart').textContent = any ? 'New Character' : 'Start Game';
  $('btnStart').classList.toggle('ghost', any);
  (any ? $('btnLoad') : $('btnStart')).focus();
}
$('btnStart').addEventListener('click', () => openCharSelect(true));

/* ---------------------------------------------------------------- Saved characters */
// Changing character loads the page afresh, so nothing of one game can leak into another.
const GO_KEY = 'christmas-lost-go';
function travel(to) {
  if (game.state !== 'title') saveHere();
  if (to.startsWith('play:')) roster.select(to.slice(5));
  try { sessionStorage.setItem(GO_KEY, to); } catch { /* ignore */ }
  if (mp && mp.net.active) mp.leave();
  setTimeout(() => location.reload(), 150);
}
// just loaded, on the way to somebody
function arrive() {
  let to = null; try { to = sessionStorage.getItem(GO_KEY); sessionStorage.removeItem(GO_KEY); } catch { /* ignore */ }
  if (to === 'new') openCharSelect(true);
  else if (to === 'pvp') openPvp();
  else if (to && to.startsWith('play:') && roster.find(to.slice(5))) {
    startGame(true);
    // (a browser only allows full screen after a touch, so the first one brings it back)
    if (input.touchMode && !installed()) addEventListener('pointerup', () => goFullscreen(), { once: true });
  }
}
function aboutChar(c) {
  const s = roster.load(c.id), hero = heroLabel(c.char);
  if (!s) return [hero, 'About to set out'];
  const beat = Object.keys(s.flags?.beat || {}).filter((k) => !SECRET_IDS.includes(k)).length;
  const path = c.char === 'santa' && s.p?.path ? `, ${POOL_NAMES[s.p.path]}` : '';
  return [`${hero}${path}`, `Level ${s.p?.level || 1}  \u00B7  ${levelOf(s.flags?.diff).name}  \u00B7  ${s.flags?.won ? 'Found the letters' : `${beat} of 6 keys`}`];
}
function openRoster() {
  const box = $('rosterList'), playing = game.state !== 'title'; box.innerHTML = '';
  const btn = (text, cls, fn) => { const b = document.createElement('button'); b.className = 'pbtn ' + cls; b.textContent = text; b.addEventListener('click', fn); return b; };
  for (const c of roster.all()) {
    const here = playing && c.id === roster.cur, row = document.createElement('div'); row.className = 'ros' + (here ? ' here' : '');
    const suit = c.char === 'santa' ? roster.load(c.id)?.p?.path : null;
    row.appendChild(portrait(c.char, suit));
    const t = document.createElement('div'); t.className = 'ros-t'; const n = document.createElement('div'); n.className = 'ros-n'; n.textContent = c.name; t.appendChild(n);
    for (const l of aboutChar(c)) { const d = document.createElement('div'); d.textContent = l; t.appendChild(d); }
    row.appendChild(t);
    const bs = document.createElement('div'); bs.className = 'ros-b';
    if (here) { const h = document.createElement('div'); h.className = 'ros-here'; h.textContent = 'Playing now'; bs.appendChild(h); }
    else bs.appendChild(btn('Play', '', () => {
      const go = () => { if (playing) travel('play:' + c.id); else { roster.select(c.id); showOverlay('roster', false); startGame(true); } };
      if (playing && mp && mp.net.active) confirmBox(`Switching to ${c.name} leaves multiplayer. Go on?`, go); else go();
    }));
    const small = document.createElement('div'); small.className = 'ros-s';
    small.appendChild(btn('Rename', 'ghost', () => {
      const i = document.createElement('input'); i.maxLength = 14; i.value = c.name; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('aria-label', 'Name');
      let done = false; const end = (ok) => { if (done) return; done = true; if (ok) roster.rename(c.id, i.value); if (!playing) setupTitle(); openRoster(); };
      i.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }); i.addEventListener('blur', () => end(true));
      n.textContent = ''; n.appendChild(i); i.focus(); i.select();
    }));
    if (!here) small.appendChild(btn('Delete', 'ghost', () => confirmBox(`Delete ${c.name}? Everything ${c.name} has done will be gone for good.`, () => { roster.remove(c.id); if (!playing) setupTitle(); if (roster.all().length) openRoster(); else showOverlay('roster', false); })));
    bs.appendChild(small); row.appendChild(bs); box.appendChild(row);
  }
  showOverlay('roster', true);
}
$('btnChars').addEventListener('click', () => openRoster());
$('rosterBack').addEventListener('click', () => showOverlay('roster', false));
$('rosterNew').addEventListener('click', () => {
  if (game.state === 'title') { showOverlay('roster', false); openCharSelect(true); return; }
  const go = () => travel('new');
  if (mp && mp.net.active) confirmBox('Making a new character leaves multiplayer. Go on?', go); else go();
});

/* ---------------------------------------------------------------- Character select */
// unlocks live outside any one save (winning unlocks Krampus for every new game in this browser)
const PROFILE_KEY = 'christmas-lost-profile-v1';
const profile = (() => { try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}'); } catch { return {}; } })();
const saveProfile = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* ignore */ } };
let charPick = 'santa';
// the name under a hero in the menus
// (once the story has been finished, the boy has his name back, and a new glove. Nothing ever explains it.)
const heroLabel = (id) => (id === 'lostboy' && profile.krampus ? 'Peter' : (HEROES[id] || HEROES.santa).name);
function portrait(id, suit = null) {
  const c = document.createElement('canvas'); c.width = id === 'direwolf' ? 50 : 32; c.height = 48;
  const g = c.getContext('2d');
  const set = id === 'santa' ? (art.suits[suit] || art.suits.classic).set : art.heroes[id]?.set;
  if (id === 'lostboy' && profile.krampus) { const f = peterPortrait(); g.drawImage(f, 16 - (f.width >> 1), 48 - f.height - 4); return c; }
  if (id === 'direwolf') { const f = set.right[1]; g.drawImage(f, 0, 48 - f.height - 4); return c; }
  if (set) { const f = set.down[1]; g.drawImage(f, 16 - (f.width >> 1), 48 - f.height - 4); }
  else { g.fillStyle = '#ffffff'; g.font = '24px "Press Start 2P", monospace'; g.textAlign = 'center'; g.fillText('?', 16, 36); }
  return c;
}
function openCharSelect(fresh) {
  if (fresh) { $('charName').value = ''; newDiff = { id: 'medium' }; }
  $('charDiff').textContent = `Difficulty: ${levelOf(newDiff).name}`;
  const grid = $('charGrid'); grid.innerHTML = '';
  for (const id of HERO_ORDER) {
    const h = HEROES[id], b = document.createElement('div');
    const locked = !!h.locked && !profile[h.locked];
    b.className = 'char-card' + (locked ? ' locked' : '') + (id === charPick ? ' sel' : '');
    b.appendChild(portrait(id));
    const n = document.createElement('div'); n.textContent = heroLabel(id); b.appendChild(n);
    if (locked) { const l = document.createElement('div'); l.className = 'lock'; l.textContent = h.lock; b.appendChild(l); }
    else if (h.locked) { const l = document.createElement('div'); l.className = 'lock new'; l.textContent = id === 'krampus' ? 'Unlocked: Hard Winter' : 'Unlocked!'; b.appendChild(l); }
    if (!locked) b.addEventListener('click', () => { charPick = id; openCharSelect(); });
    grid.appendChild(b);
  }
  $('charInfo').textContent = HEROES[charPick].blurb;
  $('charName').placeholder = roster.freeName(charPick);
  showOverlay('charsel', true);
  $('charGo').focus();
}
$('charGo').addEventListener('click', () => { showOverlay('charsel', false); startGame(false, charPick, $('charName').value); });
$('charName').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') $('charGo').click(); else if (e.key === 'Escape') showOverlay('charsel', false); });
$('charBack').addEventListener('click', () => showOverlay('charsel', false));
$('btnLoad').addEventListener('click', () => startGame(true));
$('btnOptions').addEventListener('click', () => openOptions());


/* ---------------------------------------------------------------- PvP and Mini Games */
// The screen before the lobby: every character with their level, and (once one is picked) their stats, gear and selected
// abilities, the ability menu, and the way in. Nothing here plays their story; only abilities bought here are saved.
let pvpPick = null, pvpBusy = false, pvpWhy = '';
const pvpHero = (c) => { const s = roster.load(c.id); if (!s) return null; const pl = new Player(0, 0, art); dressHero(pl, s); pl.boons = { ...(s.flags?.beat || {}) }; pl.slotName = player.slotName; pl.passiveName = player.passiveName; pl.hp = pl.maxHp; return pl; };
const pvpBar = (c) => { const p = !c ? 'They have not set out yet. Play the start of their story first.' : c.level < 2 || !c.path ? 'They need to reach level 2 in the story and choose their path first.' : ''; return p; };
function openPvp() {
  const list = roster.all(); pvpWhy = ''; if (!list.some((c) => c.id === pvpPick)) pvpPick = (list.find((c) => c.id === roster.cur) || list[0])?.id || null;
  renderPvp(); showOverlay('pvp', true);
}
function closePvp() { if (pvpBusy) return; showOverlay('pvp', false); }
function renderPvp() {
  const box = $('pvpList'), list = roster.all(), top = box.scrollTop; box.innerHTML = '';
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  if (!list.length) box.appendChild(el('p', 'sub2', 'No characters yet. Start a game first: everybody here comes from the story.'));
  for (const c of list) {
    const pl = pvpHero(c), open = c.id === pvpPick, rec = recordOf(c.id), rank = pvpOf(rec.points), card = el('div', 'pv' + (open ? ' open' : '')), head = el('button', 'pv-head');
    head.setAttribute('aria-expanded', open); head.appendChild(portrait(c.char, c.char === 'santa' ? pl?.path : null));
    const t = el('div', 'pv-t'); t.appendChild(el('div', 'ros-n', c.name)); t.appendChild(el('div', '', `Level ${pl?.level || 1}  ${heroLabel(c.char)}${c.char === 'santa' && pl?.path ? ', ' + POOL_NAMES[pl.path] : ''}`)); head.appendChild(t);
    const r = el('div', 'pv-r'), im = emblem(rank.rank), cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; cv.getContext('2d').drawImage(im, 0, 0); r.appendChild(cv); const rt = el('div'); rt.appendChild(el('b', '', `PvP ${rank.level}`)); const ti = el('div', '', rank.title); ti.style.color = metal(rank.rank); rt.appendChild(ti); r.appendChild(rt); head.appendChild(r);
    head.addEventListener('click', () => { if (pvpBusy) return; pvpPick = open ? null : c.id; pvpWhy = ''; renderPvp(); }); card.appendChild(head);
    if (open) {
      const body = el('div', 'pv-body'), why = pvpBar(pl);
      if (pl) {
        const a = el('div', 'pv-col'); a.innerHTML = '<h3>Stats</h3>'; const st = el('div', 'pv-stats'); st.innerHTML = statsHtml(pl); a.appendChild(st); body.appendChild(a);
        const b = el('div', 'pv-col'); b.appendChild(el('h3', '', 'Selected abilities')); const n = slotsAt(pl.level);
        pl.slots.slice(0, n).forEach((id, i) => { const row = el('div', 'pv-row'), ab = id && AB[id]; const q = document.createElement('canvas'); q.width = q.height = 15; if (ab) q.getContext('2d').drawImage(iconArt(ab.icon), 0, 0); row.appendChild(q); const w = el('div'); w.appendChild(el('div', '', ab ? ab.name : 'Empty slot')); w.appendChild(el('small', '', ab ? (ab.type === 'p' ? 'passive' : input.touchMode ? `button ${i + 1}` : shortKey(slotAct(i))) : 'choose one in Abilities')); row.appendChild(w); b.appendChild(row); });
        b.appendChild(el('h3', '', 'Equipment')); for (const slot of ['weapon', 'hat', 'robe', 'boots']) { const id = pl.gear[slot], g = id && GEAR[id], row = el('div', 'pv-row'); row.appendChild(g ? gearIcon(id, '') : Object.assign(document.createElement('canvas'), { width: 16, height: 16 })); const w = el('div'), nm = el('div', '', g ? g.name : `No ${SLOT_NAMES[slot].toLowerCase()}`); if (g) nm.style.color = RARITY[g.tier].color; w.appendChild(nm); w.appendChild(el('small', '', g ? statLines(g).join(', ') : '')); row.appendChild(w); b.appendChild(row); } body.appendChild(b);
      }
      const go = el('div', 'pv-go'); if (why || pvpWhy) go.appendChild(el('p', 'sub2 pv-why', why || pvpWhy)); const pts = pl ? pl.points : 0;
      const ab = el('button', 'pbtn ghost', pts ? `Abilities (${pts} to spend)` : 'Abilities'); ab.disabled = !!why; ab.addEventListener('click', () => openSubject(c, pl)); const j = el('button', 'pbtn', pvpBusy ? 'Finding the lobby...' : 'Join Lobby'); j.id = 'pvpJoin'; j.disabled = !!why || pvpBusy; j.addEventListener('click', () => joinPvp(c, pl)); go.append(ab, j); body.appendChild(go); card.appendChild(body);
    }
    box.appendChild(card);
  }
  box.scrollTop = top;
}
// the ability menu for a character who isn't being played. Every change goes straight into their save
function openSubject(c, pl) { subject = { id: c.id, name: c.name, pl }; sky.show(); }
function keepSubject() { const s = roster.load(subject.id), p = subject.pl; if (s) roster.keep(subject.id, { ...s, p: { ...s.p, points: p.points, flakes: p.flakes, slots: p.slots, ranks: undefined } }); }
function closeSubject() { subject = null; sky.hide(); renderPvp(); }
let pvpOne = null;
// A browser may keep old files for ten minutes after an update, and so mix old with new. Ask for every one of them
// afresh, past its memory, and start again on this screen. Once only: if that didn't help, the message stays.
async function renew() {
  try {
    if (Date.now() - (+sessionStorage.getItem('christmas-lost-renewed') || 0) < 120000) return false;
    sessionStorage.setItem('christmas-lost-renewed', Date.now()); pvpWhy = 'There is a new version. Fetching it...'; renderPvp();
    const files = new Set([location.pathname, ...performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(location.origin) && /\.(js|css)(\?|$)/.test(u))]);
    await Promise.all([...files].map((u) => fetch(u, { cache: 'reload' }).catch(() => {})));
    sessionStorage.setItem(GO_KEY, 'pvp'); location.reload(); return true;
  } catch { return false; }
}
function pvpMake() {
  return createPvp({
    game, get player() { return player; }, combat, art, scenery: () => overworld.art, ui, chat, input, sfx, Player, touch: () => input.touchMode,
    setWorld: (w) => { world = w; combat.world = w; game.zone = null; smoke.length = 0; }, size: () => [VW, VH, safe.l], look: (x, y) => { game.cam.x = x - VW / 2; game.cam.y = y - 18 - VH / 2; game.lead = { x: 0, y: 0 }; }, eye: () => ({ x: game.cam.x + VW / 2, y: game.cam.y + VH / 2 }),
    save: () => save(), bossBar: (name) => { if (name) $('bossName').textContent = name; $('bossbar').classList.toggle('on', !!name); },
    refresh: () => refreshSkillUi(), talk: (lines) => dialog.show(lines), leave: (why) => leavePvp(why),
    closeMenus: () => { if (menu.open) menu.close(); for (const k of ['inv', 'pause', 'confirm', 'options']) if (overlays[k]) showOverlay(k, false); if (dialog.open) { dialog.open = false; dialog.done = null; $('dialog').classList.remove('on'); } },
  });
}
async function joinPvp(c, pl) {
  if (pvpBusy) return; pvpBusy = true; pvpWhy = ''; renderPvp(); unlockAudio();
  const one = (pvpOne = pvpOne || pvpMake());
  try { await one.connect({ id: c.id, name: c.name, char: pl.char, path: pl.path, level: pl.level }); } catch (e) {
    one.stop(); pvpWhy = e.message || String(e);
    if (e.why === 'version' && await renew()) return;
    pvpBusy = false; renderPvp(); return;
  }
  pvpBusy = false; showOverlay('pvp', false); roster.select(c.id); document.activeElement?.blur?.();
  game.state = 'play'; $('title').classList.add('off'); document.body.classList.add('playing', 'pvp');
  if (input.touchMode) { if (!installed()) goFullscreen(); else screen.orientation?.lock?.('landscape')?.catch?.(() => {}); }
  applySave(roster.load()); player.noPotion = true; one.start(); refreshSkillUi();
}
// back to the main menu (the page starts afresh, so nothing of the lobby can leak into a story)
function leavePvp(why) {
  if (!game.pvp) return; save(); game.pvp.stop(); if (why) { ui.banner(why); chat.add(why, 'sys'); }
  try { sessionStorage.setItem(GO_KEY, 'pvp'); } catch { /* ignore */ }
  setTimeout(() => location.reload(), why ? 2600 : 150);
}
$('btnPvp').addEventListener('click', () => openPvp());
$('pvpBack').addEventListener('click', () => closePvp());

/* ---------------------------------------------------------------- Pause, options, map */
const overlays = { pause: false, options: false, map: false, confirm: false, inv: false, mp: false, shop: false, charsel: false, roster: false, diff: false, pvp: false };
const overlayEl = { pause: 'pause', options: 'options', map: 'mapov', confirm: 'confirm', inv: 'invov', mp: 'mpov', shop: 'shopov', charsel: 'charsel', roster: 'roster', diff: 'diffov', pvp: 'pvpov' };
function syncPause() {
  game.paused = !game.multiplayer && !game.pvp && (menu.open || overlays.pause || overlays.options || overlays.map || overlays.confirm || overlays.inv || overlays.roster || overlays.diff);
}
function showOverlay(name, on) {
  overlays[name] = on;
  $(overlayEl[name]).classList.toggle('on', on);
  syncPause();
}
function saveHere() {
  if (game.pvp) { save(); return; }
  if (game.inCave) game.checkpoint = { ...doorSpot };
  else if (game.state === 'play' && !player.dead) game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  save();
}
const pauseMenu = {
  open() {
    const pv = game.pvp; document.querySelector('[data-pause="pvpquit"]').textContent = pv?.play ? 'Leave the Game' : pv?.match?.seat ? 'Give Up the Match' : 'Back to the Lobby'; document.querySelector('[data-pause="pvpquit"]').hidden = !pv?.busy() || !!pv.match.over;
    $('pauseNote').textContent = pv ? (pv.play ? 'It all goes on without you! What you have won is yours to keep.' : pv.match?.seat ? 'The match goes on! Giving up counts as a loss.' : 'The lobby carries on around you.') : game.multiplayer ? 'The world keeps moving in multiplayer!' : 'The game is paused.';
    $('mpStatus').textContent = mp ? mp.status() : '';
    $('pauseTitle').textContent = game.multiplayer || pv ? 'Menu' : 'Paused';
    document.querySelector('[data-pause="diff"]').textContent = `Difficulty: ${levelOf(game.flags.diff).name}`;
    document.body.classList.toggle('mp', !!(mp && mp.net.active));
    showOverlay('pause', true);
    document.querySelector('[data-pause="resume"]').focus();
  },
  close() { showOverlay('pause', false); document.activeElement?.blur?.(); },
};
for (const b of document.querySelectorAll('[data-pause]')) {
  b.addEventListener('click', () => {
    const a = b.dataset.pause;
    if (a === 'resume') pauseMenu.close();
    else if (a === 'save') { saveHere(); b.textContent = 'Saved!'; setTimeout(() => (b.textContent = 'Save Game'), 1200); }
    else if (a === 'map') { pauseMenu.close(); openMap(); }
    else if (a === 'inv') { pauseMenu.close(); openInventory(); }
    else if (a === 'abilities') { pauseMenu.close(); menu.show(); }
    else if (a === 'options') openOptions();
    else if (a === 'pvpquit') { pauseMenu.close(); game.pvp?.quit(); }
    else if (a === 'pvpleave') { const go = () => leavePvp(''); if (game.pvp?.inMatch() && game.pvp.match.seat && !game.pvp.match.over) confirmBox('Leave in the middle of a match? It counts as a loss.', go); else go(); }
    else if (a === 'diff') openDiff();
    else if (a === 'chars') { saveHere(); openRoster(); }
    else if (a === 'quit') { saveHere(); if (mp && mp.net.active) mp.leave(); setTimeout(() => location.reload(), 150); }
    else if (a === 'mphost') openMp('host');
    else if (a === 'mpjoin') openMp('join');
    else if (a === 'mpshow') openMp('show');
    else if (a === 'mpleave') confirmBox(mp.isGuest() ? 'Leave this world? Your Santa keeps everything earned here and goes back to your own game.' : 'Stop hosting? Everyone in your world will be sent back to their own games.', () => { mp.leave(); pauseMenu.close(); ui.banner('Left multiplayer'); });
  });
}

/* ---------------------------------------------------------------- Difficulty */
// A choice made for a new character waits in newDiff; in a game it lives in game.flags.diff, so it is saved
// with that world and reaches friends with the rest of the host's flags.
let newDiff = { id: 'medium' };
const DIFF_COLORS = { easy: '#7dd68a', medium: '#8fc7f0', hard: '#ffd36b', insane: '#ff9a4c', impossible: '#ff6a6a', custom: '#c9a8ff' };
const diffNow = () => (game.state === 'title' ? newDiff : game.flags.diff) || { id: 'medium' };
function setDiff(d) { if (game.state === 'title') newDiff = d; else { game.flags.diff = d; syncDifficulty(); } renderDiff(); }
function openDiff() { renderDiff(); showOverlay('diff', true); }
function closeDiff() {
  showOverlay('diff', false);
  if (game.state === 'title') { $('charDiff').textContent = `Difficulty: ${levelOf(newDiff).name}`; return; }
  document.querySelector('[data-pause="diff"]').textContent = `Difficulty: ${levelOf(game.flags.diff).name}`;
  save();
}
function renderDiff() {
  const d = diffNow(), L = levelOf(d), guest = !!(mp && mp.isGuest()), row = $('diffRow'), dials = $('diffDials'); row.innerHTML = '';
  for (const id in LEVELS) {
    const b = document.createElement('button'); b.className = 'pbtn ghost' + (id === L.id ? ' on' : ''); b.textContent = LEVELS[id].name; b.style.setProperty('--dc', DIFF_COLORS[id]); b.dataset.diff = id; b.disabled = guest && id !== L.id;
    // Custom starts from whatever was chosen before it, and remembers its own numbers after that
    b.addEventListener('click', () => setDiff({ ...diffNow(), id, custom: d.custom || (id === 'custom' ? Object.fromEntries(DIALS.map(([k]) => [k, L[k]])) : undefined) }));
    row.appendChild(b);
  }
  $('diffText').textContent = L.text;
  dials.innerHTML = ''; dials.classList.toggle('off', L.id !== 'custom');
  for (const [k, label, lo, hi, step, say] of DIALS) {
    const n = document.createElement('label'), i = document.createElement('input'), v = document.createElement('b');
    n.textContent = label; n.htmlFor = i.id = 'dial-' + k; i.type = 'range'; i.min = lo; i.max = hi; i.step = step; i.value = L[k]; i.disabled = guest || L.id !== 'custom'; v.textContent = say(L[k]);
    i.addEventListener('input', () => { const c = { ...levelOf(diffNow()) }; c[k] = +i.value; v.textContent = say(+i.value); const nd = { id: 'custom', custom: Object.fromEntries(DIALS.map(([q]) => [q, c[q]])) }; if (game.state === 'title') newDiff = nd; else { game.flags.diff = nd; syncDifficulty(); } });
    dials.append(n, i, v);
  }
  $('diffNote').textContent = guest ? 'The host chooses the difficulty of this world.' : game.bossFight ? 'This guardian stays as it is. The change counts from the next try.' : game.state === 'title' ? 'You can change this at any time.' : 'Changes count right away. Extra foes join as groups come back.';
}
$('charDiff').addEventListener('click', () => openDiff());
$('diffDone').addEventListener('click', () => closeDiff());
// put the world's difficulty into effect; foes already out there change with it
let diffIn = '';
function syncDifficulty() {
  const j = JSON.stringify(game.flags.diff || null);
  if (j === diffIn) return;
  const of = () => { const c = corruption(guardiansBeaten(), player.level), p = partyScale(game.partySize); return [c.hp * p.enemyHp, c.dmg * p.enemyDmg]; };
  const first = diffIn === '', a = of(), L = setLevel(game.flags.diff), b = of(); diffIn = j;
  for (const e of combat.enemies) if (e.enc && !e.boss && !e.object) {
    // (exact values are kept beside the rounded ones, so moving a slider back and forth doesn't wear them away)
    const part = e.hp / e.maxHp, near = (x, y) => x !== undefined && Math.abs(x - y) <= 1;
    e.hpF = (near(e.hpF, e.maxHp) ? e.hpF : e.maxHp) * (b[0] / a[0]); e.dmgF = (near(e.dmgF, e.dmg) ? e.dmgF : e.dmg) * (b[1] / a[1]);
    e.maxHp = Math.max(1, Math.round(e.hpF)); e.hp = Math.max(1, part * e.maxHp); e.dmg = Math.max(1, Math.round(e.dmgF));
  }
  if (!first && mp && mp.isGuest()) ui.banner(`Difficulty: ${L.name}`);
}

/* ---------------------------------------------------------------- Multiplayer window */
let mpMode = null;
function openMp(mode) {
  mpMode = mode;
  const hosting = mp.isHost(), code = mp.net.code ? 'XMAS-' + mp.net.code : '';
  $('mpName').value = settings.name || roster.me()?.name || 'Santa';
  $('mpMsg').textContent = '';
  $('mpNameRow').style.display = mode === 'show' ? 'none' : '';
  $('mpCodeRow').style.display = mode === 'join' ? '' : 'none';
  $('mpBig').textContent = mode === 'show' && hosting ? code : '';
  $('mpGo').style.display = mode === 'show' ? 'none' : '';
  $('mpCopy').style.display = mode === 'show' && hosting ? '' : 'none';
  $('mpGo').textContent = mode === 'host' ? 'Get a Code' : 'Join';
  $('mpTitle').textContent = mode === 'host' ? 'Host a Game' : mode === 'join' ? 'Join a Game' : 'Multiplayer';
  $('mpText').textContent = mode === 'host'
    ? 'Your friends will join this world with their own Santas. Everyone fights, everyone levels up, and the world (keys, guardians, presents) stays yours.'
    : mode === 'join'
      ? "Type the code your friend shared. You'll play in their world with the Santa you have now, and everything your Santa earns there is saved to your own game."
      : hosting ? 'Share this code. Friends press Esc, choose Enter Multiplayer Code, and type it in.' : mp.status();
  showOverlay('mp', true);
  setTimeout(() => (mode === 'join' ? $('mpCode') : mode === 'host' ? $('mpName') : $('mpClose')).focus(), 30);
}
async function mpGo() {
  const name = ($('mpName').value || '').trim().slice(0, 14) || 'Santa';
  settings.name = name; settings.save();
  $('mpGo').disabled = true;
  $('mpMsg').textContent = mpMode === 'host' ? 'Getting a code...' : 'Looking for the game...';
  try {
    if (mpMode === 'host') {
      const code = await mp.host(name);
      $('mpMsg').textContent = '';
      openMp('show');
      $('mpBig').textContent = code;
    } else {
      await mp.join($('mpCode').value, name);
      showOverlay('mp', false); pauseMenu.close();
    }
    document.body.classList.add('mp');
  } catch (e) {
    $('mpMsg').textContent = e.message || String(e);
  }
  $('mpGo').disabled = false;
}
$('mpGo').addEventListener('click', () => mpGo());
$('mpClose').addEventListener('click', () => showOverlay('mp', false));
$('mpCopy').addEventListener('click', () => { navigator.clipboard?.writeText($('mpBig').textContent).then(() => { $('mpCopy').textContent = 'Copied!'; setTimeout(() => ($('mpCopy').textContent = 'Copy Code'), 1200); }).catch(() => {}); });
for (const id of ['mpName', 'mpCode']) $(id).addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') mpGo(); else if (e.key === 'Escape') showOverlay('mp', false); });

function openOptions() {
  renderBinds();
  $('volMusic').value = settings.music; $('volSfx').value = settings.sfx;
  showOverlay('options', true);
}
for (const id of ['volMusic', 'volSfx']) {
  $(id).addEventListener('input', () => {
    settings.music = +$('volMusic').value; settings.sfx = +$('volSfx').value;
    settings.save(); initAudio(); setVolumes(settings.music, settings.sfx);
    if (id === 'volSfx') sfx('coin');
  });
}
function closeOptions() { input.capture = null; showOverlay('options', false); if (game.state === 'play') refreshSkillUi(); }
function renderBinds() {
  const list = $('bindList');
  list.innerHTML = '';
  for (const [a, label] of ACTIONS) {
    const l = document.createElement('div');
    l.textContent = label;
    list.appendChild(l);
    for (const slot of [0, 1]) {
      const b = document.createElement('button');
      b.className = 'bind-key';
      b.textContent = keyName(settings.binds[a][slot]);
      b.addEventListener('click', () => {
        for (const o of list.querySelectorAll('.wait')) o.classList.remove('wait');
        b.classList.add('wait'); b.textContent = 'Press a key';
        input.capture = (code) => {
          if (code === 'Escape' && a !== 'pause') { renderBinds(); return; }
          if (code === 'Backspace' || code === 'Delete') { settings.binds[a][slot] = null; settings.save(); }
          else settings.bind(a, slot, code);
          renderBinds();
        };
      });
      list.appendChild(b);
    }
  }
}
$('bindReset').addEventListener('click', () => { settings.reset(); renderBinds(); });
$('optClose').addEventListener('click', () => closeOptions());

function openMap() {
  if (game.state !== 'play' && game.state !== 'dead') return;
  if (game.inCave) { ui.banner("The map can't see inside the cave"); return; }
  if (game.pvp) { ui.banner('Four roads lead from the village, each past a sigil and over a bridge'); return; }
  $('mapHint').textContent = input.touchMode ? '' : `Press ${shortKey('map')} to close`;
  showOverlay('map', true);
  mapView.render($('mapc'), player, world.zones, game.t);
}
$('mapClose').addEventListener('click', () => showOverlay('map', false));

/* ---------------------------------------------------------------- Inventory (B) */
let invSel = 'potion';
function openInventory() {
  if (game.state !== 'play') return;
  if (game.pvp?.locked('gear')) { ui.banner(game.pvp.play ? 'Not in the middle of this' : 'Gear is set until the match is over'); return; }
  $('invHint').textContent = input.touchMode ? '' : `Press ${shortKey('inv')} to close`;
  renderInventory();
  showOverlay('inv', true);
}
// The inventory: four things worn (weapon, hat, robe, boots), the bag (gear, plus potions first),
// and a panel describing whatever is picked, compared with what is worn now.
function gearIcon(id, cls = 'gear-ico') { const c = document.createElement('canvas'); c.width = 16; c.height = 16; c.className = cls; c.getContext('2d').drawImage(art.gear[id], 0, 0); return c; }
function describeGear(g, worn) {
  const lines = [];
  const kind = g.slot === 'weapon' ? (g.kind === 'sword' ? 'Sword' : 'Wand') : SLOT_NAMES[g.slot];
  lines.push(`<h3 style="color:${RARITY[g.tier].color}">${g.name}</h3><p>${RARITY[g.tier].name} ${kind.toLowerCase()}</p>`);
  // each stat, and (for something in the bag) how it compares with what's worn in that slot now
  const compare = !!(worn && worn !== g), mine = g.stats, cur = compare ? worn.stats : {};
  const NAMES = { power: 'damage', hp: 'max health', armor: 'armor', speed: 'speed', cdr: 'ability recharge', resist: 'damage resistance', regen: 'health regeneration' };
  const fmt = (k, v) => (k === 'cdr' || k === 'resist' ? Math.round(v * 100) + '%' : Math.round(v * 10) / 10);
  for (const k of Object.keys(NAMES)) {
    const a = mine[k] || 0, b = cur[k] || 0;
    if (!a && !b) continue;
    const diff = a - b, cls = compare && diff ? (diff > 0 ? 'better' : 'worse') : 'stat';
    const text = a ? statLines({ stats: { [k]: a } })[0] : `No ${NAMES[k]} bonus`;
    lines.push(`<div class="${cls}">${text}${compare && diff ? ` (${diff > 0 ? '+' : ''}${fmt(k, diff)})` : ''}</div>`);
  }
  if (g.special) lines.push(`<div class="spec">${SPECIALS[g.special]}</div>`);
  if (g.active) lines.push(`<div class="act">Ability (${input.touchMode ? 'the star button' : shortKey('gear')}): ${ACTIVES[g.active].name}. ${ACTIVES[g.active].desc}</div>`);
  if (g.set) lines.push(describeSet(g.set));
  if (!fits(g, player.path)) lines.push(`<div class="worse">${{ crunch: 'Christmas Crunch Santa fights with swords.', magic: 'Arctic Magic Santa casts with wands.', elf: 'The Elf works with wands.', reindeer: 'The Reindeer fights with swords.' }[player.path] || `${HeroName()} ${['direwolf', 'huntsman', 'krampus', 'yeti'].includes(player.path) ? 'fights with swords' : 'works with wands'}.`}</div>`);
  return lines.join('');
}
// a set, piece by piece (what is worn, what is in the bag) and what each step of it gives
function describeSet(id) {
  const S = SETS[id], n = setsWorn(player.gear)[id] || 0, worn = Object.values(player.gear);
  const mine = S.items.filter((i) => fits(GEAR[i], player.path));
  return `<div class="gset"><b>${S.name} (${Math.min(n, 4)} of 4)</b>${mine.map((i) => `<span class="${worn.includes(i) ? 'on' : player.bag.includes(i) ? 'have' : ''}">${GEAR[i].name}</span>`).join('')}${Object.keys(S.bonus).map((k) => `<em class="${n >= k ? 'on' : ''}">${k}: ${bonusText(S.bonus[k])}</em>`).join('')}</div>`;
}
let invPick = null; // { from: 'bag'|'worn'|'potion', id, slot }
function renderInventory() {
  $('invStats').innerHTML = statsHtml(player);
  const gearBox = $('invGear'); gearBox.innerHTML = '';
  for (const slot of ['weapon', 'hat', 'robe', 'boots']) {
    const id = player.gear[slot], b = document.createElement('button');
    b.className = 'inv-cell' + (id ? ' r' + GEAR[id].tier : ' empty') + (invPick && invPick.from === 'worn' && invPick.slot === slot ? ' sel' : '');
    if (id) b.appendChild(gearIcon(id));
    const n = document.createElement('span'); n.className = 'slot-name'; n.textContent = SLOT_NAMES[slot]; b.appendChild(n);
    if (id) b.addEventListener('click', () => { invPick = { from: 'worn', id, slot }; renderInventory(); });
    gearBox.appendChild(b);
  }
  const grid = $('invGrid'); grid.innerHTML = '';
  const cells = [];
  if (player.inv.potion > 0) cells.push({ potion: true });
  player.bag.forEach((id, i) => cells.push({ id, i }));
  for (let k = 0; k < Math.max(BAG_SIZE + 1, cells.length); k++) { // (a prize from a mini game always finds room)
    const c = cells[k], b = document.createElement('button');
    if (!c) { b.className = 'inv-cell empty'; grid.appendChild(b); continue; }
    if (c.potion) {
      b.className = 'inv-cell' + (invPick && invPick.from === 'potion' ? ' sel' : '');
      const cv = document.createElement('canvas'); cv.width = 12; cv.height = 16; cv.getContext('2d').drawImage(ITEMS.potion.art, 0, 0); b.appendChild(cv);
      const n = document.createElement('span'); n.className = 'count'; n.textContent = player.inv.potion; b.appendChild(n);
      b.addEventListener('click', () => { invPick = { from: 'potion' }; renderInventory(); });
    } else {
      const g = GEAR[c.id];
      b.className = 'inv-cell r' + g.tier + (fits(g, player.path) ? '' : ' misfit') + (invPick && invPick.from === 'bag' && invPick.i === c.i ? ' sel' : '');
      b.appendChild(gearIcon(c.id));
      b.addEventListener('click', () => { invPick = { from: 'bag', id: c.id, i: c.i }; renderInventory(); });
    }
    grid.appendChild(b);
  }
  $('invWallet').innerHTML = ''; { const cv = document.createElement('canvas'); cv.width = 11; cv.height = 11; cv.getContext('2d').drawImage(art.cookie, 0, 0); $('invWallet').append(cv, `${player.cookies || 0} cookies  ·  bag ${player.bag.length}/${BAG_SIZE}`); }
  const info = $('invInfo');
  if (invPick && invPick.from === 'bag' && player.bag[invPick.i] !== invPick.id) invPick = null;
  if (invPick && invPick.from === 'worn' && player.gear[invPick.slot] !== invPick.id) invPick = null;
  if (!invPick) {
    info.innerHTML = '<h3>Your bag</h3><p>Pick something to see what it does. Gear turns up on foes, in caches and presents, from the guardians, and at the trading post in the clearing.</p>';
    return;
  }
  if (invPick.from === 'potion') {
    const key = input.touchMode ? 'the potion button' : shortKey('potion');
    info.innerHTML = `<h3>${ITEMS.potion.name}  x${player.inv.potion}</h3><p>${ITEMS.potion.desc}</p><p style="color:#9fb0c8">Quick-drink in battle: ${key}</p>`;
    const use = document.createElement('button'); use.className = 'pbtn'; use.textContent = 'Use';
    use.addEventListener('click', () => { player.useItem('potion', combat); if (player.itemMsg) { info.querySelector('p').textContent = player.itemMsg; player.itemMsg = null; return; } renderInventory(); save(); });
    info.appendChild(use);
    return;
  }
  const g = GEAR[invPick.id], wornId = player.gear[g.slot];
  info.innerHTML = describeGear(g, invPick.from === 'bag' && wornId ? GEAR[wornId] : null);
  const row = document.createElement('div'); row.className = 'btnrow';
  const btn = (txt, fn, ghost) => { const b = document.createElement('button'); b.className = 'pbtn' + (ghost ? ' ghost' : ''); b.textContent = txt; b.addEventListener('click', fn); row.appendChild(b); };
  if (invPick.from === 'bag') {
    if (fits(g, player.path)) btn('Wear', () => { player.equip(g.id); invPick = { from: 'worn', id: g.id, slot: g.slot }; sfx('pickup'); refreshSkillUi(); renderInventory(); save(); });
  } else {
    btn('Take off', () => { if (player.bag.length >= BAG_SIZE) { info.querySelector('p').textContent = 'The bag is full.'; return; } player.unequip(g.slot); invPick = null; refreshSkillUi(); renderInventory(); save(); }, true);
  }
  info.appendChild(row);
}
$('invClose').addEventListener('click', () => showOverlay('inv', false));

/* ---------------------------------------------------------------- Tinsel's trading post */
// Prices are in cookies. The stock changes whenever Santa rests at a fire (or every few minutes),
// and grows finer as Santa grows stronger. Each player has their own stock and their own cookies.
const SHOP_GREETS = [
  '"Prices in cookies, same as always. Directions are free. Company\'s free too."',
  '"Everything here was traded fair. Mostly for gingersnaps."',
  '"Back from the roads? Sit a minute. Then buy something."',
  '"I don\'t take gold. Never have. You can\'t eat it."',
];
const POTION_PRICE = 20;
let shopTab = 'buy', shopPick = null;
function restockShop() {
  const [minT, maxT] = lootBand(guardiansBeaten(), 'shop');
  const items = [];
  // always something for Santa's own hand, then a spread of everything else
  items.push(rollItem(minT, maxT, Math.random, 'weapon'));
  for (let k = 0; items.length < 7 && k < 40; k++) {
    const id = rollItem(minT, maxT);
    if (!items.includes(id)) items.push(id);
  }
  player.shop = { items, at: game.playT || 0 };
}
function openShop() {
  // (alone, Tinsel only lays out what this hero can use)
  if (!player.shop || (game.playT || 0) - player.shop.at > 480 || (!game.multiplayer && player.shop.items.some((id) => !fits(GEAR[id], player.path)))) restockShop();
  shopPick = null;
  $('shopGreet').textContent = 'Tinsel looks up from the counter. ' + SHOP_GREETS[Math.floor(Math.random() * SHOP_GREETS.length)];
  renderShop();
  showOverlay('shop', true);
}
function renderShop() {
  for (const b of document.querySelectorAll('[data-shop]')) b.classList.toggle('on', b.dataset.shop === shopTab);
  $('shopWallet').textContent = `${player.cookies || 0} cookies`;
  const list = $('shopList'), info = $('shopInfo');
  list.innerHTML = ''; info.innerHTML = '';
  const row = (iconCv, name, color, price, pick, sel) => {
    const r = document.createElement('div'); r.className = 'shop-row' + (sel ? ' sel' : '');
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = name; if (color) nm.style.color = color;
    const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = price;
    r.append(iconCv, nm, pr); r.addEventListener('click', () => { shopPick = pick; renderShop(); });
    list.appendChild(r);
  };
  const potionIco = () => { const c = document.createElement('canvas'); c.width = 12; c.height = 16; c.getContext('2d').drawImage(ITEMS.potion.art, 0, 0); return c; };
  if (shopTab === 'buy') {
    row(potionIco(), 'Healing Potion', null, `${POTION_PRICE} cookies`, { potion: true }, shopPick && shopPick.potion);
    player.shop.items.forEach((id, i) => { const g = GEAR[id]; row(gearIcon(id, ''), g.name, RARITY[g.tier].color, `${priceOf(g)} cookies`, { id, i }, shopPick && shopPick.i === i && !shopPick.sell); });
    if (!player.shop.items.length) list.insertAdjacentHTML('beforeend', '<p class="sub2">Sold out! Tinsel restocks whenever you rest at a fire.</p>');
  } else {
    player.bag.forEach((id, i) => { const g = GEAR[id]; row(gearIcon(id, ''), g.name, RARITY[g.tier].color, `+${sellPrice(g)}`, { id, i, sell: true }, shopPick && shopPick.sell && shopPick.i === i); });
    if (!player.bag.length) list.insertAdjacentHTML('beforeend', '<p class="sub2">Nothing in the bag to sell. (Worn gear has to be taken off first.)</p>');
  }
  if (!shopPick) { info.innerHTML = '<p class="sub2">Pick something to see more.</p>'; return; }
  const btn = (txt, fn, ok = true) => { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = txt; b.disabled = !ok; b.addEventListener('click', fn); info.appendChild(b); };
  const note = (t) => { const p = document.createElement('p'); p.className = 'sub2'; p.textContent = t; info.appendChild(p); };
  if (shopPick.potion) {
    info.innerHTML = `<h3>Healing Potion</h3><p>${ITEMS.potion.desc}</p><p>You have ${player.inv.potion || 0}.</p>`;
    btn(`Buy for ${POTION_PRICE}`, () => { if (player.cookies < POTION_PRICE) return; player.cookies -= POTION_PRICE; player.inv.potion = (player.inv.potion || 0) + 1; sfx('coin'); save(); renderShop(); }, player.cookies >= POTION_PRICE);
    return;
  }
  const g = GEAR[shopPick.id];
  info.innerHTML = describeGear(g, player.gear[g.slot] ? GEAR[player.gear[g.slot]] : null);
  if (shopPick.sell) {
    btn(`Sell for ${sellPrice(g)}`, () => { const i = player.bag.indexOf(g.id); if (i < 0) return; player.bag.splice(i, 1); player.cookies += sellPrice(g); sfx('coin'); shopPick = null; save(); renderShop(); });
  } else {
    const price = priceOf(g), full = player.bag.length >= BAG_SIZE;
    btn(`Buy for ${price}`, () => {
      if (player.cookies < price || player.bag.length >= BAG_SIZE) return;
      player.cookies -= price; player.bag.push(g.id); player.shop.items.splice(shopPick.i, 1);
      sfx('coin'); sfx('pickup'); shopPick = null; save(); renderShop();
      ui.banner(`Bought: ${g.name}. Wear it from the inventory (${input.touchMode ? 'the bag button' : shortKey('inv')}).`);
    }, player.cookies >= price && !full);
    if (player.cookies < price) note(`You need ${price - player.cookies} more cookies.`);
    if (full) note('Your bag is full.');
  }
}
for (const b of document.querySelectorAll('[data-shop]')) b.addEventListener('click', () => { shopTab = b.dataset.shop; shopPick = null; renderShop(); });
$('shopClose').addEventListener('click', () => showOverlay('shop', false));

let confirmCb = null;
function confirmBox(text, yes) { $('confirmText').textContent = text; confirmCb = yes; showOverlay('confirm', true); $('confirmNo').focus(); }
$('confirmYes').addEventListener('click', () => { showOverlay('confirm', false); const f = confirmCb; confirmCb = null; f && f(); });
$('confirmNo').addEventListener('click', () => { showOverlay('confirm', false); confirmCb = null; });

/* ---------------------------------------------------------------- Chat and admin commands */
// Plain text: a speech bubble over Santa's head (other players will see it in multiplayer).
// "/" commands: testing tools. In multiplayer, only the host's world will obey them.
const chat = new Chat({
  onSay: (text) => { player.bubble = { text, t: 6 }; if (game.pvp) { chat.add(text, 'say', game.pvp.name); game.pvp.say(text); return; } chat.add(text, 'say', mp && mp.net.active ? mp.name : 'Santa'); if (mp) mp.say(text); },
  onCommand: (line) => runCommand(line),
});
// on phones the keyboard only opens if focus happens inside the tap itself
$('chatBtn').addEventListener('click', () => { if (game.state !== 'play') return; chat.show(); chat.input.focus(); });
const BOSS_IDS = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'];
const SECRET_IDS = ['yeti', 'snowman'];
const ALIAS = { evil: 'snowman', 'evil-snowman': 'snowman', sleigh: 'first-sleigh', pond: 'wishing-pond', hollow: 'yeti-s-hollow', garden: 'snowmen-s-garden', car: 'sportscar', choco: 'chocolate', food: 'chocolate', smartphone: 'phone', center: 'hub', clearing: 'hub', home: 'workshop', santa: 'workshop', door: 'cave' };
const COMMANDS = {
  help: ['/help', 'list the commands'],
  tp: ['/tp <place> | /tp <x> <y> | /tp list', 'teleport'],
  keys: ['/keys <0-6|all>', 'set how many guardian keys you hold'],
  key: ['/key <guardian>', "take one guardian's key (counts as beaten)"],
  unbeat: ['/unbeat <guardian|all>', 'let a guardian be fought again'],
  boss: ['/boss <guardian|yeti|snowman>', "teleport into a guardian's (or secret boss's) arena to fight it"],
  phase: ['/phase <2|3>', 'skip the current boss to that phase'],
  god: ['/god', 'toggle invincibility'],
  noclip: ['/noclip', 'toggle walking through anything'],
  speed: ['/speed <multiplier>', 'movement speed (1 = normal)'],
  heal: ['/heal', 'full health'],
  level: ['/level <n>', 'raise Santa to level n'],
  xp: ['/xp <n>', 'gain experience'],
  points: ['/points <n>', 'gain ability points'],
  flake: ['/flake <ability|all> [parts]', 'fill in a snowflake (all: every one you can use)'],
  path: ['/path <crunch|magic|reset>', 'pick or reset the ability path (refunds points)'],
  potions: ['/potions <n>', 'set healing potions'],
  kill: ['/kill [all]', 'defeat nearby foes (all: every foe, bosses too)'],
  spawn: ['/spawn <type> [n]', 'summon foes beside you (/spawn list for types)'],
  respawn: ['/respawn', 'bring every defeated elf back now'],
  reveal: ['/reveal', 'uncover the whole map'],
  cave: ['/cave', 'go inside the ice cave (the finale)'],
  give: ['/give <item|tier 1-5|cookies n>', 'put an item (or a random one of a tier, or cookies) in your bag'],
  caches: ['/caches [reset]', 'how many caches and presents are left (reset: put them all back)'],
  weather: ['/weather [calm|flurries|steady|heavy|blizzard]', 'show or set the weather (holds for 4 minutes)'],
  pos: ['/pos', 'show where you are'],
  save: ['/save', 'save now'],
  clear: ['/clear', 'clear the chat'],
};
function placeList() {
  const out = [{ id: 'hub', name: 'Central clearing', x: world.hub.x, y: world.hub.y }];
  for (const d of world.dests) out.push({ id: d.id, name: d.name || d.id, x: d.x, y: d.y + (d.boss ? d.r * 0.75 : 0) });
  for (const p of world.pois) out.push({ id: (p.name || '').toLowerCase().replace(/^the /, '').replace(/[^a-z]+/g, '-'), name: p.name, x: p.x, y: p.y });
  for (const z of world.secrets) out.push({ id: z.name.toLowerCase().replace(/^the /, '').replace(/[^a-z]+/g, '-'), name: z.name + ' (secret)', x: z.x, y: z.y + (z.boss ? z.r * 0.75 : 40) });
  return out;
}
function findPlace(q) {
  q = ALIAS[q] || q;
  const all = placeList();
  return all.find((p) => p.id === q) || all.find((p) => p.id.startsWith(q)) || all.find((p) => (p.name || '').toLowerCase().includes(q));
}
function bossId(q, any = true) { q = ALIAS[q] || q; return (any ? [...BOSS_IDS, ...SECRET_IDS] : BOSS_IDS).find((b) => b === q || b.startsWith(q)); }
function leaveFight() {
  if (!game.bossFight || game.inCave) return;
  const b = game.bossFight.boss;
  if (b.onRemove) b.onRemove(combat);
  combat.enemies = combat.enemies.filter((e) => e !== b && e.summoner !== b);
  combat.proj = combat.proj.filter((q) => q.team !== 'enemy'); combat.groundFx = [];
  endBossFight();
}
function teleport(x, y) {
  if (game.inCave) return 'Leave the cave first (finish or restart the finale).';
  leaveFight();
  player.x = x; player.y = y; player.vx = player.vy = 0;
  for (const s of combat.sentries) { s.x = x + 20; s.y = y + 6; }
  mapView.reveal(x, y, 320);
  return null;
}
function takeKey(id, quiet) {
  game.flags.beat = game.flags.beat || {}; game.flags.defeated = game.flags.defeated || {};
  if (game.flags.beat[id]) return false;
  game.flags.beat[id] = true; game.flags.defeated[id] = true; game.flags.sawDoor = true; game.flags.firstDone = true;
  combat.pickups = combat.pickups.filter((k) => !(k.kind === 'key' && k.id === id));
  game.keys = Object.keys(game.flags.beat).filter((k) => game.flags.beat[k]).length;
  grantReward(id);
  return true;
}
function runCommand(line) {
  const [cmd0, ...args] = line.trim().split(/\s+/);
  const cmd = (cmd0 || '').toLowerCase(), a0 = (args[0] || '').toLowerCase(), num = Number(args[0]);
  if (game.state === 'title') return 'Start or load a game first.';
  if (game.pvp) return 'Commands are switched off in the PvP lobby.';
  if (mp && mp.isGuest()) return 'Only the host can use commands in multiplayer.';
  switch (cmd) {
    case 'help': case '?':
      return ['Commands:', ...Object.values(COMMANDS).map(([u, d]) => `${u}  ${d}`)];
    case 'tp': case 'teleport': {
      if (!a0 || a0 === 'list') return ['Places: ' + placeList().map((p) => p.id).join(', '), 'Or: /tp <x> <y>'];
      if (args.length >= 2 && !isNaN(num) && !isNaN(Number(args[1]))) { const x = clamp(num, 240, world.W - 240), y = clamp(Number(args[1]), 240, world.H - 240); return teleport(x, y) || `Teleported to ${Math.round(x)}, ${Math.round(y)}.`; }
      if (a0 === 'cache' || a0 === 'present') {
        const list = a0 === 'cache' ? world.caches.filter((q) => !game.flags.broken?.[q.id]) : world.presents.filter((q) => !game.flags.presents?.[q.id]);
        if (!list.length) return `No ${a0}s left. (/caches reset puts them back.)`;
        list.sort((u, v) => Math.hypot(u.x - player.x, u.y - player.y) - Math.hypot(v.x - player.x, v.y - player.y));
        return teleport(list[0].x, list[0].y + 34) || `Teleported beside the nearest ${a0}.`;
      }
      const pl = findPlace(args.join(' ').toLowerCase());
      if (!pl) return `No place called "${args.join(' ')}". Try /tp list`;
      // land on open ground near the spot
      let tx = pl.x, ty = pl.y;
      for (let k = 0; k < 60 && world.hitBox(tx, ty, 6, 4); k++) { const a = k * 2.4, r = 10 + k * 4; tx = pl.x + Math.cos(a) * r; ty = pl.y + Math.sin(a) * r; }
      return teleport(tx, ty) || `Teleported to ${pl.name}.`;
    }
    case 'keys': {
      const n = a0 === 'all' ? 6 : Math.round(num);
      if (isNaN(n) || n < 0 || n > 6) return 'Usage: /keys <0-6|all>';
      if (n < game.keys) { for (const id of BOSS_IDS.slice(n)) { if (game.flags.beat) delete game.flags.beat[id]; if (game.flags.defeated) delete game.flags.defeated[id]; } game.keys = n; }
      for (const id of BOSS_IDS) { if (game.keys >= n) break; takeKey(id); }
      save();
      return `You now hold ${game.keys} of 6 keys.`;
    }
    case 'key': {
      const id = bossId(a0, false);
      if (!id) return 'Usage: /key <phone|mirror|laptop|car|chocolate|money>';
      if (!takeKey(id)) return 'You already have that key.';
      save();
      return `Took ${BOSS_INFO[id].name}'s key (${game.keys}/6).`;
    }
    case 'unbeat': case 'reset': {
      const ids = a0 === 'all' ? [...BOSS_IDS, ...SECRET_IDS] : [bossId(a0)].filter(Boolean);
      if (!ids.length) return 'Usage: /unbeat <guardian|all>';
      for (const id of ids) { if (game.flags.beat) delete game.flags.beat[id]; if (game.flags.defeated) delete game.flags.defeated[id]; combat.pickups = combat.pickups.filter((k) => !(k.kind === 'key' && k.id === id)); }
      game.keys = Object.keys(game.flags.beat || {}).filter((k) => game.flags.beat[k]).length;
      save();
      return `${ids.length > 1 ? 'Every guardian' : BOSS_INFO[ids[0]].name} can be fought again. (Rewards already earned are kept.) Keys: ${game.keys}/6.`;
    }
    case 'boss': case 'fight': {
      const id = bossId(a0);
      if (!id) return 'Usage: /boss <phone|mirror|laptop|car|chocolate|money|yeti|snowman>';
      if (game.flags.beat) delete game.flags.beat[id];
      if (game.flags.defeated) delete game.flags.defeated[id];
      game.flags.sawDoor = true; game.flags.firstDone = true;
      game.keys = Object.keys(game.flags.beat || {}).filter((k) => game.flags.beat[k]).length;
      const z = world.bossZone(id);
      if (!z) return 'That place could not be found in this world.';
      return teleport(z.x, z.y + 12) || `Into ${BOSS_INFO[id].name}'s arena.`;
    }
    case 'phase': {
      const b = game.bossFight?.boss;
      if (!b) return 'Not in a boss fight.';
      if (b.krampus) {
        // Krampus has five phases: jump straight there (the in-between transformations are skipped)
        if (!(num >= 2 && num <= 5)) return 'Usage: /phase <2-5> (Krampus)';
        b.phase = num - 1; b.trans3 = 0; b.pending3 = false; b.transT = 0; b.hp = Math.min(b.hp, b.maxHp * [0, 0, 0.79, 0.59, 0.39, 0.19][num]);
        return `Skipping to phase ${num}.`;
      }
      if (![2, 3].includes(num)) return 'Usage: /phase <2|3>';
      if (num === 3 && b.phase === 1) { b.hp = b.maxHp * 0.6; b.phase = 2; b.transT = 0; if (b.onPhase2) b.onPhase2(combat); }
      b.hp = Math.min(b.hp, b.maxHp * (num === 2 ? 0.65 : 0.32));
      return `Skipping to phase ${num}.`;
    }
    case 'god': player.god = !player.god; return `Invincible: ${player.god ? 'ON' : 'off'}.`;
    case 'noclip': player.noclip = !player.noclip; return `Walk through anything: ${player.noclip ? 'ON' : 'off'}.`;
    case 'speed': {
      if (!(num > 0 && num <= 6)) return 'Usage: /speed <0.2-6>  (1 = normal)';
      player.speed = 104 * num; return `Speed x${num}.`;
    }
    case 'heal': player.hp = player.maxHp; player.dead = false; return 'Fully healed.';
    case 'level': {
      const n = Math.round(num);
      if (!(n >= 1 && n <= 99)) return 'Usage: /level <n>';
      if (n <= player.level) return `Santa is already level ${player.level} (levels only go up).`;
      while (player.level < n) player.addXp(player.xpNeeded() - player.xp);
      refreshSkillUi(); save();
      return `Level ${player.level}. Skill points to spend: ${player.points}.`;
    }
    case 'xp': {
      if (!(num > 0)) return 'Usage: /xp <n>';
      const l0 = player.level; player.addXp(Math.round(num)); refreshSkillUi(); save();
      return `+${Math.round(num)} XP${player.level > l0 ? ` (level ${player.level})` : ''}.`;
    }
    case 'points': {
      if (!(num > 0)) return 'Usage: /points <n>';
      player.points += Math.round(num); refreshSkillUi(); save();
      return `${player.points} ability points to spend.`;
    }
    case 'flake': {
      if (!player.path) return 'Choose a path first.';
      const all = [...poolOf(player.path), ...poolOf('all')], ids = a0 === 'all' ? all : all.filter((id) => id === a0 || AB[id].name.toLowerCase().replace(/\W/g, '').startsWith((a0 || '?').toLowerCase()));
      if (!ids.length) return `Usage: /flake <ability|all>. Yours: ${all.join(', ')}`;
      for (const id of ids) player.flakes = { ...player.flakes, [id]: FULL }; player.touchKit(); refreshSkillUi(); save();
      return `Complete: ${ids.map((id) => AB[id].name).join(', ')}.`;
    }
    case 'path': {
      if (!['crunch', 'magic', 'reset', 'none'].includes(a0)) return 'Usage: /path <crunch|magic|reset>';
      player.points += player.spent(); player.flakes = {}; player.slots = [null, null, null, null, null]; player.touchKit();
      player.path = a0 === 'reset' || a0 === 'none' ? null : a0;
      refreshSkillUi(); save();
      return player.path ? `Path set to ${POOL_NAMES[player.path]}. ${player.points} points to spend.` : `Path cleared. ${player.points} points to spend.`;
    }
    case 'potions': case 'potion': {
      if (!(num >= 0)) return 'Usage: /potions <n>';
      player.inv.potion = Math.round(num); save();
      return `${player.inv.potion} healing potions.`;
    }
    case 'kill': {
      let n = 0;
      for (const e of [...combat.enemies]) {
        if (e.dead) continue;
        if (a0 !== 'all' && (e.boss || Math.hypot(e.x - player.x, e.y - player.y) > 420)) continue;
        if (e.boss && e.transT > 0) e.transT = 0;
        combat.damage(e, e.hp + 99999, 0, 0); n++;
      }
      return `Defeated ${n} foe${n === 1 ? '' : 's'}.`;
    }
    case 'spawn': {
      const type = a0 || 'coal', n = Math.min(20, Math.max(1, Math.round(Number(args[1]) || 1)));
      if (!TYPES[type]) return ['Usage: /spawn <type> [n]', 'Types: ' + Object.keys(TYPES).join(', ')];
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; combat.spawnMinion(type, player.x + Math.cos(a) * 70, player.y + Math.sin(a) * 50, foeScale().scale); }
      return `Summoned ${n} ${TYPES[type].name}${n === 1 ? '' : 's'}.`;
    }
    case 'respawn': {
      for (const enc of world.encounters) { enc.dead = []; enc.deadAt = []; }
      resetEncounters();
      return 'Every defeated elf is back.';
    }
    case 'reveal': {
      for (let y = 0; y < world.H; y += 500) for (let x = 0; x < world.W; x += 500) mapView.reveal(x, y, 420);
      save();
      return 'The whole map is uncovered.';
    }
    case 'cave': {
      if (game.inCave) return 'Already inside.';
      leaveFight();
      if (game.keys < 6) { while (game.keys < 6) takeKey(BOSS_IDS.find((id) => !game.flags.beat?.[id])); }
      game.flags.sawDoor = true; game.flags.firstDone = true;
      teleport(doorSpot.x, doorSpot.y + 10);
      save();
      return 'All six keys in hand. Walk up to the door and press interact to enter.';
    }
    case 'give': {
      if (a0 === 'cookies') { const n = Math.max(0, Math.round(Number(args[1]) || 100)); player.cookies = (player.cookies || 0) + n; save(); return `+${n} cookies (${player.cookies}).`; }
      if (!a0 || a0 === 'list') return ['Items: ' + Object.keys(GEAR).join(', '), 'Or /give 1-5 for a random item of that tier, or /give cookies 100.'];
      const t = Number(a0), id = t >= 1 && t <= 5 ? rollItem(t, t) : GEAR[a0] ? a0 : Object.keys(GEAR).find((k) => GEAR[k].name.toLowerCase().includes(args.join(' ').toLowerCase()));
      if (!id) return `No item called "${args.join(' ')}". Try /give list`;
      if (player.bag.length >= BAG_SIZE) return 'The bag is full.';
      player.bag.push(id); save();
      return `${GEAR[id].name} (${RARITY[GEAR[id].tier].name}) is in your bag.`;
    }
    case 'caches': case 'presents': {
      if (a0 === 'reset') { game.flags.broken = {}; game.flags.presents = {}; save(); return 'Every cache and present is back.'; }
      const cl = world.caches.filter((q) => !game.flags.broken?.[q.id]), pl = world.presents.filter((q) => !game.flags.presents?.[q.id]);
      return [`Caches left: ${cl.length} of ${world.caches.length}. Presents left: ${pl.length} of ${world.presents.length}.`, 'Use /tp cache or /tp present to go to the nearest one.'];
    }
    case 'weather': {
      if (!a0) return `The weather is ${weather.name} (wind ${Math.round(weather.speed)}). Options: ${Object.keys(WEATHERS).join(', ')}`;
      if (!weather.force(a0)) return `Unknown weather. Options: ${Object.keys(WEATHERS).join(', ')}`;
      return `The weather turns to ${a0}.`;
    }
    case 'pos': return `x ${Math.round(player.x)}, y ${Math.round(player.y)}  ${world.zoneAt(player.x, player.y)?.name || 'the woods'}`;
    case 'save': save(); return 'Saved.';
    case 'clear': chat.clear(); return null;
    default: return `Unknown command "/${cmd}". Type /help`;
  }
}

// Esc / M / I, in priority order: the top-most screen handles the key
function handleMenuKeys() {
  if (input.capture) return;
  if (chat.open) return;
  if (game.state === 'play' && !dialog.open && !overlays.pause && !overlays.options && !overlays.map && !overlays.inv && !menu.open && input.pressed('chat')) {
    chat.show(input.just.has('Slash') ? '/' : '');
    return;
  }
  if (input.pressed('pause') || input.pressed('back')) {
    if (subject) { if (overlays.confirm) showOverlay('confirm', false); else if (!sky.stepBack()) closeSubject(); return; }
    if (overlays.confirm) showOverlay('confirm', false);
    else if (overlays.diff) closeDiff();
    else if (overlays.roster) showOverlay('roster', false);
    else if (overlays.charsel) showOverlay('charsel', false);
    else if (overlays.pvp) closePvp();
    else if (overlays.mp) showOverlay('mp', false);
    else if (overlays.shop) showOverlay('shop', false);
    else if (overlays.options) closeOptions();
    else if (overlays.map) showOverlay('map', false);
    else if (overlays.inv) showOverlay('inv', false);
    else if (menu.open) menu.back();
    else if (overlays.pause) pauseMenu.close();
    else if (game.state === 'play' && !dialog.open) pauseMenu.open();
    return;
  }
  if (game.state === 'title' || overlays.options || overlays.pause || overlays.confirm || overlays.roster || overlays.diff) return;
  if (menu.open && sky.on && input.pressed('act')) { sky.enter(); return; }
  if (input.pressed('inv')) { if (overlays.inv) showOverlay('inv', false); else if (!menu.open && !overlays.map) openInventory(); return; }
  if (overlays.inv) return;
  if (input.pressed('map')) { if (overlays.map) showOverlay('map', false); else if (!menu.open) openMap(); }
  else if (input.pressed('menu') && !overlays.map) menu.toggle();
}

/* ---------------------------------------------------------------- Story beats */
// Santa levels up slowly: only a quarter of the experience he used to get
const XP_RATE = 0.25;
// what a defeat does for the hero's own passives and gear
function killPerks(e) {
  if (e.object) return;
  if (player.pas('killHeal')) { player.hp = Math.min(player.maxHp, player.hp + player.maxHp * player.pas('killHeal')); combat.fx.motes(player.x, player.y - 6, 5, 12, ['#7dff9a', '#ffffff'], { flake: 0 }); }
  if (player.pas('chase')) player.burstT = 1.5;
  traitsKill(player, e, combat);
}
function onKill(e) {
  if (e.object) return; // a broken cache: its loot is already on the snow
  const enc = e.enc;
  const first = !!(enc && enc.first && !game.flags.firstDone);
  // the very first foe always lifts Santa to level 2, so the ability menu opens up right away
  const xp = first ? Math.max(e.T.xp, player.xpNeeded() - player.xp) : Math.max(1, Math.round((e.xpValue ?? e.T.xp) * (e.xpMul || 1) * XP_RATE * ((player.has('starlight') ? 1.1 : 1) + player.pas('xp'))));
  player.addXp(xp, (lvl) => {
    ui.banner(slotsAt(lvl) > slotsAt(lvl - 1) ? `Level ${lvl}!  A new ability slot opens` : `Level ${lvl}!  +${POINTS_PER_LEVEL} ability points`);
    sfx('level');
    combat.ring(player.x, player.y - 10, 40, '#ffe066', '#ffffff');
    refreshSkillUi();
  });
  killPerks(e);
  if (e.boss) { onBossDefeated(e); return; }
  if (first) {
    game.flags.firstDone = true;
    save();
    const how = input.touchMode ? 'Tap the glowing i button' : `Press ${shortKey('menu')}`;
    setTimeout(() => dialog.show([
      'The creature crumbles into a pile of smoking coal.',
      { who: 'Santa', text: 'An elf made of coal? That is no work of mine.' },
      `${HeroName()} feels a surge of Christmas spirit: level 2, and 3 ability points!`,
      player.char === 'santa' || !player.char ? `${how} to open the ability menu, choose Santa's path and spend his points. Then follow the claw tracks to the ice cave.` : `${how} to open the ability menu and spend the points. Then follow the claw tracks to the ice cave.`,
    ]), 600);
  }
}

// the scenes at the ice cave play like the opening (cine.js); `done` runs when one ends or is skipped
let cine = null, cineDone = null;
function playCine(scene, done) {
  cine = scene; cineDone = done;
  document.body.classList.add('cine', 'intro');
  $('banner').classList.remove('on'); ui.bannerT = 0;
}
function endCine() {
  const f = cineDone; cine = cineDone = null;
  document.body.classList.remove('cine', 'intro');
  $('nextIntro').classList.remove('on');
  dialogTapped = false;
  game.fadeA = 1;
  if (f) f();
}
function onDoor(it) {
  // the first time Santa touches the door, the ice shows him what happened inside
  const vision = !game.flags.sawVision && !game.flags.won;
  const withVision = (then) => (vision ? playCine(new VisionScene(art), () => { game.flags.sawVision = true; save(); then(); }) : then());
  if (game.flags.won) {
    dialog.show(['The great door stands open. Inside there is only torn paper, and it is quiet.']);
  } else if (!game.flags.sawDoor) {
    dialog.show([
      'A colossal door of ice seals the cave. The claw tracks end here.',
    ], () => withVision(() => dialog.show([
      'Six terrible things roam the forest now, and each one carries a key. Coal elves prowl the trails.',
    ], () => {
      game.flags.sawDoor = true;
      save();
    })));
  } else if (game.keys >= 6 && mp && mp.isGuest()) {
    dialog.show(['Six keyholes blaze gold. The door waits for the host of this world to open it.']);
  } else if (game.keys >= 6) {
    const open = game.flags.doorOpen
      ? ['The great door stands open. Somewhere in the dark, paper rustles.']
      : [
        'Santa fits the sixth key into the ice. One by one, the keyholes blaze gold.',
        'With a sound like a frozen lake cracking, the great door groans open...',
        'Warm air drifts out of the dark, and with it, the smell of old paper.',
      ];
    withVision(() => dialog.show(open, () => {
      game.flags.doorOpen = true;
      save();
      if (mp) mp.caveOpened();
      enterCave();
    }));
  } else {
    withVision(() => dialog.show([`The door will not budge. ${game.keys} of 6 keyholes are filled. Each guardian in the forest holds a key.`]));
  }
}

/* ---------------------------------------------------------------- The finale */
function enterCave() {
  if (!cave) cave = buildCave();
  combat.clearAll();
  for (const enc of overworld.encounters) enc.spawned = false;
  world = cave; combat.world = cave;
  game.inCave = true; game.zone = null;
  cave.door.state = 'open'; cave.door.grow = 0;
  player.x = cave.start.x; player.y = cave.start.y; player.vx = player.vy = 0; player.dir = 'up';
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2 - 60;
  game.fadeA = 1;
  spawnKrampus();
  game.finale = { stage: 'approach' };
}
function spawnKrampus() {
  const { c: cor, party: p0 } = foeScale();
  const party = { ...p0, bossHp: p0.bossHp * cor.catchUp.hp, bossDmg: p0.bossDmg * cor.catchUp.dmg };
  const rage = bossRage(6, true);
  const k = new Krampus({
    id: 'krampus', x: cave.pile.x + 4, y: cave.pile.y + 30, hp: Math.round(17000 * rage.hp * party.bossHp), dmg: Math.round(66 * rage.dmg * party.bossDmg), xp: 0, rage, party,
    art: art.boss, world: cave, arena: { x: cave.CX, y: cave.CY, r: 330 }, color3: '210,40,60',
  });
  k.holdingLetter = true; k.dir = 'left';
  combat.enemies.push(k);
  game.krampus = k;
}
function krampusIntro() {
  const again = game.finale.stage === 'approach2';
  game.finale.stage = 'intro';
  // the first meeting is a scene of its own; after a fall, the fight starts again quickly
  if (!again) { playCine(new LairScene(art), startKrampusFight); return; }
  dialog.show([
    'The creature is waiting, crouched in the paper, the letter clutched to its chest.',
    { who: 'Krampus', text: 'YOU WILL NOT TAKE IT FROM ME!', on: () => { sfx('roar', 1.4); combat.shake(10); } },
  ], startKrampusFight);
}
function startKrampusFight() {
  const k = game.krampus;
  k.state = 'move'; k.swipeCd = 1.2; k.pounceCd = 3.5;
  game.finale.stage = 'fight';
  game.bossFight = { zone: { id: 'krampus' }, boss: k };
  $('bossName').textContent = 'Krampus';
  $('bossbar').classList.add('on');
  cave.door.state = 'closed';
  sfx('crash'); combat.shake(6);
}
// Krampus is never killed: when his strength runs out, Santa binds him.
function krampusDown() {
  const k = game.krampus;
  game.bossFight = null;
  $('bossbar').classList.remove('on');
  combat.proj = []; combat.groundFx = []; combat.timers = []; k.waves = [];
  combat.enemies = combat.enemies.filter((e) => e === k);
  player.invuln = 1e9;
  // Santa steps up beside the bound creature, facing it
  for (const side of [1, -1]) {
    const x = k.x + side * 64;
    if (!cave.hitBox(x, k.y, 5, 3)) { player.x = x; player.y = k.y; player.dir = side > 0 ? 'left' : 'right'; k.dir = side > 0 ? 'right' : 'left'; break; }
  }
  player.vx = player.vy = 0;
  document.body.classList.add('cine');
  k.ribbon = 0; k.flash = 0; k.lift = 0; k.lift3 = 0;
  sfx('boom', 1.5); sfx('freeze', 1.5); combat.shake(10); combat.flash(0.6, '255,230,150');
  game.finale = { stage: 'end', t: 0, started: false };
}
function letterFlight() {
  const k = game.krampus;
  k.holdingLetter = false;
  game.finale.letter = { t: 0, dur: 1.8, x0: k.x - 30, y0: k.y - 30 };
  sfx('magic');
}
function endingLines() {
  const k = game.krampus, f = game.finale;
  return [
    'Golden ribbons of Christmas light coil around the creature and pin it to the ice. It thrashes once... then lies still.',
    { text: 'A single letter slips from its claws, the only one in the cave left whole. It spins up into the air...', on: letterFlight },
    '...and Santa catches it. He unfolds it, and reads it quietly to himself.',
    { who: 'Krampus', text: 'GIVE IT BACK! THAT ONE IS MINE!', on: () => { sfx('roar', 1.5); combat.shake(10); } },
    { who: 'Santa', text: 'This was written to me, by a child. What could you want with it?' },
    { who: 'Krampus', text: '...It is my son\'s.' },
    'The ribbons go slack. The creature does not try to stand.',
    { who: 'Krampus', text: 'Peter. He walked it to the post himself. He would not let me look. He said it was a secret, between him and you.' },
    { who: 'Krampus', text: 'That was last week. It is the last thing he wrote. The house is... it is very quiet now.' },
    { who: 'Krampus', text: 'I only wanted to know what it was. I went through every letter on your desk, and all I could think of was everything the other children have.' },
    { who: 'Krampus', text: 'There was always something I was going to get him.' },
    'Santa looks back at the door of ice, and the six keys standing in it.',
    { who: 'Krampus', text: 'I found it, and I cannot read it. The words will not hold still. Please. You read it.' },
    { text: 'Santa unfolds the letter, and reads it aloud.', on: () => { f.peter = true; } },
    { who: "Peter's letter", text: `"${PETER_LETTER}"`, scene: 'letter' },
    { text: 'For a long moment, the cave is silent.', scene: null },
    { text: 'Then the creature falls to its knees. The black fur crumbles away like ash, the claws soften into hands...', on: () => { f.man = true; sfx('magic', 1.4); sfx('freeze', 1.2); } },
    'Kneeling on the ice is only a man.',
    { who: "Peter's father", text: 'Pedals... He wore the last ones out on the hill. I could never keep up with him.' },
    { who: "Peter's father", text: 'And three arrows. We lost three in the hedge.' },
    { who: "Peter's father", text: "But that's not... That's only what we did on Saturdays." },
    'Santa reads the letter again, all the way to the end.',
    { who: 'Santa', text: 'I have read these all my life. I thought they were lists.' },
    { text: 'Santa reaches into his sack, and draws out a set of bicycle pedals, a brand-new baseball glove, and three arrows fletched in red and green.', on: () => { k.giftsGiven = true; sfx('key'); combat.burst(k.x, k.y - 10, ['#f0c94e', '#ffffff', '#d8433b'], 40, 90, 40, 1.2); } },
    { who: 'Santa', text: 'These were always going to your house. Don\'t put them on a shelf.' },
    'The man picks up the glove. It is much too small for him. He puts his hand in it anyway.',
    { who: "Peter's father", text: '...Thank you.' },
    'Outside, the snow keeps falling.',
    { text: 'Back at the workshop, the fire has been built up again. The clock above the desk reads a quarter to four.', scene: 'study' },
    'The letters the creature left behind are stacked on the desk, a little crumpled. Santa picks up the first one.',
    { who: 'Santa', text: '"I\'ll get to them tomorrow"...' },
    { who: 'Santa', text: 'No. Not tomorrow. Tonight. Every last one of them.' },
  ];
}
function finishGame() {
  game.flags.won = true;
  profile.krampus = true; saveProfile();
  game.checkpoint = { ...doorSpot };
  save();
  game.finale.stage = 'credits';
  setScene('end');
}
function updateFinale(dt) {
  const f = game.finale, k = game.krampus;
  if (!f || !k) return;
  if ((f.stage === 'approach' || f.stage === 'approach2') && !dialog.open && Math.hypot(player.x - k.x, player.y - k.y) < 190) krampusIntro();
  if (cave.door.state === 'closed') cave.door.grow = Math.min(1, cave.door.grow + dt * 1.5);
  if (f.stage !== 'end' && f.stage !== 'credits') return;
  f.t += dt;
  k.ribbon = Math.min(1, (k.ribbon || 0) + dt / 1.8);
  if (Math.random() < dt * 10 && !k.manAlpha) combat.parts.push({ x: k.x + (Math.random() - 0.5) * 50, y: k.y - Math.random() * 40, vx: 0, vy: -20, life: 0.8, max: 0.8, c: '#f0c94e', size: 1, grav: -10 });
  if (!f.started && f.t > 2) { f.started = true; dialog.show(endingLines(), finishGame); }
  if (f.letter) f.letter.t += dt;
  if (f.man && (k.manAlpha || 0) < 1) {
    k.manAlpha = Math.min(1, (k.manAlpha || 0) + dt / 2.6);
    k.light = { h: 24, r: 30 + 60 * k.manAlpha };
    if (Math.random() < dt * 40) combat.parts.push({ x: k.x + (Math.random() - 0.5) * 50, y: k.y - Math.random() * 50, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 1.2, max: 1.2, c: Math.random() < 0.5 ? '#1d1820' : '#fff1b0', size: 2, grav: -20 });
  }
  if (f.stage === 'credits' && game.scene && game.scene.t > 9 && (input.pressed('start') || input.pressed('attack') || input.anyTap)) location.reload();
}

// with foes on your heels there is no time to sit down, but the fire is still yours to come back to
function claimFire() {
  game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  save(); sfx('coin'); ui.banner('Respawn set at this fire');
}
function rest(it) {
  player.hp = player.maxHp;
  restockShop(); // Tinsel has new things in
  game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  if (!combat.enemies.some(isFighting)) resetEncounters(); // (a friend may be fighting somewhere else)
  save();
  dialog.show(it.text.slice(0, 1).concat([`${HeroName()} rests by the fire. Health restored. Progress saved.`]));
}

// Clears the elves currently on screen (they reappear, at home, the next time Santa comes near).
// Defeated elves stay defeated: only the 2-minute timer brings them back.
function resetEncounters() {
  combat.clearAll();
  for (const enc of world.encounters) enc.spawned = false;
}

const isFighting = (e) => !e.dead && !e.object && e.state !== 'idle' && e.state !== 'return';
const RESPAWN_SECONDS = 120;
const BAG_SIZE = 24;
// how corrupted the world is: one step for each guardian beaten (see difficulty.js)
function guardiansBeaten() { return BOSS_IDS.filter((id) => game.flags.defeated?.[id]).length; }
function foeScale() {
  syncDifficulty();
  const c = corruption(guardiansBeaten(), player.level), p = partyScale(game.partySize);
  return { c, scale: { hp: c.hp, dmg: c.dmg, xp: c.xp, tier: c.tier, elite: c.elite }, party: { ...p, extraPerGroup: p.extraPerGroup + c.extra } };
}
function manageEncounters() {
  const { scale, party, c: cor } = foeScale();
  combat.ctier = cor.tier;
  combat.now = game.playT;
  // after a fall, groups that live right beside the spot you come back to keep away until you have left it
  // (alone only: with friends about, they may be in the middle of a fight)
  if (game.haven && (game.multiplayer || Math.hypot(game.haven.x - player.x, game.haven.y - player.y) > 620)) game.haven = null;
  for (const enc of world.encounters) {
    if (game.haven && !enc.spawned && Math.hypot(enc.x - game.haven.x, enc.y - game.haven.y) < 330) continue;
    // only the lone first elf exists until Santa has seen the cave door
    const active = enc.first ? !game.flags.firstDone : !!game.flags.sawDoor;
    if (!active) continue;
    // the clearing is a safe place: no groups gather within a stone's throw of the campfire
    if (Math.hypot(enc.x - world.hub.x, enc.y - world.hub.y) < world.hub.r + 320) continue;
    // fallen elves come back two minutes later, but only while Santa (and every friend) is away from
    // the spot. In someone else's world the host decides when they come back.
    const d = Math.hypot(enc.x - player.x, enc.y - player.y);
    const guest = mp && mp.isGuest(), dAll = mp && mp.net.active ? mp.nearestPlayer(enc.x, enc.y) : d;
    if (!enc.first && enc.dead && dAll > 600 && !guest) {
      enc.dead.forEach((dead, i) => {
        if (!dead || game.playT - (enc.deadAt?.[i] ?? game.playT) < RESPAWN_SECONDS) return;
        enc.dead[i] = false;
        if (enc.spawned) combat.spawnMember(enc, i, scale, party); // out of sight, so it simply appears
      });
    }
    const allDead = enc.dead && enc.dead.length && enc.members.every((_, i) => enc.dead[i]);
    // the host keeps foes awake near any player, so it always knows about the fights its friends are in
    const dNear = guest ? d : dAll;
    if (!enc.spawned && dNear < 520 && !allDead && !game.bossFight) combat.spawnEncounter(enc, scale, party);
    else if (enc.spawned && dNear > 900 && !combat.enemies.some((e) => e.enc === enc && e.state !== 'idle')) combat.despawn(enc);
  }
}

/* ---------------------------------------------------------------- Caches and presents */
// caches appear as Santa comes near and are left out of the world once broken
const liveCaches = new Map();
function manageCaches() {
  if (game.state !== 'play') return;
  for (const def of world.caches) {
    if (game.flags.broken?.[def.id]) continue;
    const d = Math.hypot(def.x - player.x, def.y - player.y);
    let c = liveCaches.get(def.id);
    if (c && c.dead) { game.flags.broken = game.flags.broken || {}; game.flags.broken[def.id] = true; liveCaches.delete(def.id); continue; }
    if (c && !combat.enemies.includes(c)) { liveCaches.delete(def.id); c = null; }
    if (!c && d < 700) { c = new Cache(def, art.caches, world); combat.enemies.push(c); liveCaches.set(def.id, c); }
    else if (c && d > 1000) { c.onRemove(); combat.enemies = combat.enemies.filter((e) => e !== c); liveCaches.delete(def.id); }
  }
}
function openPresent(id) {
  const pr = world.presents.find((q) => q.id === id);
  if (!pr || game.flags.presents?.[id]) return;
  game.flags.presents = game.flags.presents || {};
  game.flags.presents[id] = true;
  sfx('key', 0.8); sfx('coin', 0.6);
  combat.burst(pr.x, pr.y - 10, ['#f0c94e', '#ffffff', '#e8a0a8', '#7fe9ff'], 30, 90, 120, 1);
  const loot = Array(8 + Math.floor(Math.random() * 6)).fill(undefined);
  const got = [`${loot.length} cookies`];
  const gift = rollItem(...lootBand(guardiansBeaten(), 'present')); combat.dropItem(pr.x, pr.y + 12, gift); got.push(GEAR[gift].name);
  if (Math.random() < 0.5) { loot.push('potion'); got.push('a healing potion'); }
  if (Math.random() < 0.2) { loot.push('star'); got.push('an ability point'); }
  loot.forEach((kind, k) => { const a = (k / loot.length) * Math.PI * 2; combat.pickups.push({ kind, x: pr.x + Math.cos(a) * 16, y: pr.y + 8 + Math.sin(a) * 7, z: 12, vz: 80 + Math.random() * 50, t: 0 }); });
  ui.banner('A present! Inside: ' + got.join(', ') + '.');
  save();
}
function drawPresent(g, pr, cx, cy, t) {
  const open = !!game.flags.presents?.[pr.id], img = art.caches.present[pr.hue][open ? 'open' : 'shut'];
  const x = Math.round(pr.x - cx), y = Math.round(pr.y - cy);
  g.fillStyle = 'rgba(20,30,70,0.32)'; g.fillRect(x - 7, y - 1, 14, 3);
  g.drawImage(img, x - 8, y - 17 + (open ? 0 : Math.round(Math.sin(t * 2 + pr.x) * 0.6)));
  // an unopened present glints now and then, so a sharp eye can spot it through the trees
  if (!open && Math.sin(t * 1.3 + pr.x * 0.01) > 0.93) { g.fillStyle = '#ffffff'; g.fillRect(x + 3, y - 18, 1, 3); g.fillRect(x + 2, y - 17, 3, 1); }
}

/* ---------------------------------------------------------------- Bosses */
function manageBoss() {
  // a friend's fight is already on: walking into the arena seals Santa in with them
  const bf = game.bossFight;
  if (bf && !bf.here && !game.inCave && bf.zone.r && Math.hypot(player.x - bf.zone.x, (player.y - bf.zone.y) * 1.25) < bf.zone.r * 0.55) {
    bf.here = true; world.setArena({ x: bf.zone.x, y: bf.zone.y, r: bf.zone.r * 0.9 }); sfx('roar');
  }
  if (!game.flags.sawDoor || game.state !== 'play' || game.bossFight) return;
  for (const z of [...world.dests, ...world.secrets]) {
    if (!z.boss || game.flags.beat?.[z.id] || game.flags.defeated?.[z.id]) continue;
    if (Math.hypot(player.x - z.x, (player.y - z.y) * 1.25) < z.r * 0.55) { startBoss(z); return; }
  }
}
function startBoss(z, remote) {
  // shoo stray elves out of the arena, then seal it (in multiplayer the fight may start because a
  // friend walked in: Santa is only sealed in if he's standing inside)
  combat.enemies = combat.enemies.filter((e) => {
    const inside = Math.hypot(e.x - z.x, e.y - z.y) < z.r * 1.1;
    if (inside && e.enc) e.enc.spawned = false;
    return !inside;
  });
  const here = Math.hypot(player.x - z.x, (player.y - z.y) * 1.25) < z.r * 0.9;
  if (here) world.setArena({ x: z.x, y: z.y, r: z.r * 0.9 });
  const { c: cor, party } = foeScale();
  const boss = createBoss(z.id, z, art.boss, world, game.keys, player.level, { ...party, bossHp: party.bossHp * cor.catchUp.hp, bossDmg: party.bossDmg * cor.catchUp.dmg, minion: { hp: cor.rawHp } });
  combat.enemies.push(boss);
  game.bossFight = { zone: z, boss, here };
  $('bossName').textContent = BOSS_INFO[z.id].name;
  $('bossbar').classList.add('on');
  if (here) { dialog.show([BOSS_INFO[z.id].intro]); sfx('roar'); }
  else ui.banner(`${BOSS_INFO[z.id].name} has awoken!`);
  if (!remote && mp) mp.bossStarted(z.id);
}
function endBossFight() {
  world.setArena(null);
  game.bossFight = null;
  $('bossbar').classList.remove('on');
}
function onBossDefeated(boss) {
  const z = game.bossFight?.zone;
  const id = z ? z.id : boss.id;
  endBossFight();
  game.flags.defeated = game.flags.defeated || {};
  game.flags.defeated[id] = true;
  save();
  if (SECRET_IDS.includes(id)) { onSecretDefeated(id, boss); return; }
  dropKey(id, boss.x, boss.y + 6);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.9;
    combat.pickups.push({ kind: 'potion', x: boss.x + Math.cos(a + Math.PI) * -34, y: boss.y + 14 + Math.sin(a) * -10, z: 20, vz: 110 + i * 20, t: 0 });
  }
  // a guardian's hoard: a fine piece of gear and a heap of cookies
  combat.dropItem(boss.x + 30, boss.y + 10, rollItem(game.keys >= 2 ? 4 : 3, 5));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; combat.pickups.push({ x: boss.x + Math.cos(a) * 40, y: boss.y + 12 + Math.sin(a) * 18, z: 14, vz: 70 + (i % 4) * 25, t: 0 }); }
  ui.banner(`${boss.T.name} is defeated!`);
  game.victoryT = 4.5;
  // the world grows more corrupted: every foe is re-tuned for the next chapter
  const t = guardiansBeaten();
  if (t < 6) setTimeout(() => ui.banner(`The corruption spreads... (${t} of 6) Foes grow stronger${t >= 1 ? ', and some are corrupted elites' : ''}.`), 4200);
  combat.enemies = combat.enemies.filter((e) => e.boss || !e.enc || (e.enc.spawned = false));
  // Santa's parting words to the guardian
  if (BOSS_INFO[id]?.outro) setTimeout(() => { if (!dialog.open) dialog.show([{ who: 'Santa', text: BOSS_INFO[id].outro }]); }, 900);
}
// the secret bosses: no key (they are not Krampus' doing), but a one-of-a-kind treasure, and a new hero
const SECRET_LOOT = { yeti: 'yetimantle', snowman: 'coaltophat' };
function onSecretDefeated(id, boss) {
  player.rewarded = player.rewarded || {};
  if (!player.rewarded[id]) { player.rewarded[id] = true; combat.dropItem(boss.x, boss.y + 16, SECRET_LOOT[id]); }
  else combat.dropItem(boss.x, boss.y + 16, rollItem(5, 5));
  for (let i = 0; i < 3; i++) combat.pickups.push({ kind: 'potion', x: boss.x - 30 + i * 30, y: boss.y + 30, z: 20, vz: 110 + i * 20, t: 0 });
  combat.pickups.push({ kind: 'star', x: boss.x + 40, y: boss.y + 4, z: 20, vz: 140, t: 0 });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; combat.pickups.push({ x: boss.x + Math.cos(a) * 46, y: boss.y + 12 + Math.sin(a) * 20, z: 14, vz: 70 + (i % 4) * 25, t: 0 }); }
  const fresh = !profile[id];
  profile[id] = true; saveProfile();
  ui.banner(`${boss.T.name} is defeated!`);
  game.victoryT = 4.5;
  save();
  setTimeout(() => {
    if (dialog.open) return;
    const lines = [{ who: 'Santa', text: BOSS_INFO[id].outro }, ...(BOSS_INFO[id].outro2 ? [{ who: 'Santa', text: BOSS_INFO[id].outro2 }] : [])];
    if (fresh) lines.push(`A new hero has been unlocked: ${id === 'yeti' ? 'the Yeti' : 'the Evil Snowman'}.`);
    dialog.show(lines);
  }, 900);
}
// the two easter eggs: the First Sleigh and the Wishing Pond
function onSecretSpot(it) {
  player.rewarded = player.rewarded || {};
  if (it.secret === 'firstsleigh') {
    if (player.rewarded.firstsleigh) { dialog.show([`The old sleigh sleeps in its ice. Its runners are gone: ${heroName()} is wearing them.`]); return; }
    player.rewarded.firstsleigh = true;
    const z = world.zone('firstsleigh');
    combat.dropItem(z.spot.x + 26, z.spot.y + 6, 'firstrunners');
    sfx('level', 0.8); combat.burst(z.spot.x, z.spot.y - 10, ['#ffd36b', '#ffffff', '#bfe9ff'], 30, 90);
    dialog.show([...it.text, `${HeroName()} works the runners free. They are light as a feather, and still warm somehow.`]);
    save();
    return;
  }
  if (it.secret === 'pond') {
    const first = !player.rewarded.pond;
    if (player.cookies < 1) { dialog.show([`${HeroName()} has no cookies to toss. The star under the ice seems to wait patiently.`]); return; }
    player.cookies -= 1;
    const z = world.zone('pond');
    combat.burst(z.x, z.y, ['#ffe9a0', '#ffffff', '#bfe9ff'], 24, 70); sfx('magic', 0.8);
    if (first) {
      player.rewarded.pond = true;
      const id = ['crunch', 'reindeer', 'krampus', 'yeti', 'direwolf', 'huntsman'].includes(player.path) ? 'wishblade' : 'wishwand';
      combat.dropItem(z.x, z.y + 20, id);
      sfx('level', 0.8);
      dialog.show([`${HeroName()} tosses a cookie onto the ice. It slides to the very middle, right above the sleeping star...`, 'The ice glows from underneath. When the light fades, something lies on the ice that was not there before.']);
    } else {
      player.hp = player.maxHp;
      dialog.show([['The cookie slides across the ice. The star beneath it twinkles, just once.', `The ice hums. ${HeroName()} feels warm all the way through.`, 'Somewhere far off, a child laughs in their sleep.'][Math.floor(Math.random() * 3)]]);
    }
    save();
  }
}

// lasting rewards: some are stat gains (saved with Santa), others come from the beaten list
function grantReward(id) {
  player.rewarded = player.rewarded || {};
  if (!player.rewarded[id]) {
    player.rewarded[id] = true;
    if (id === 'mirror') player.armor += 3;
    if (id === 'chocolate') { player.maxHp += 30; player.hp += 30; }
    if (id === 'money') player.power = Math.round(player.power * 1.15);
  }
  player.boons = { ...(game.flags.beat || {}) };
}
function dropKey(id, x, y) {
  if (!combat.pickups.some((k) => k.kind === 'key' && k.id === id)) combat.pickups.push({ kind: 'key', id, x, y, z: 0, vz: 0, t: 0 });
}
function onKey(id) {
  game.flags.beat = game.flags.beat || {};
  const newKey = !game.flags.beat[id];
  player.rewarded = player.rewarded || {};
  // in multiplayer a friend may already have taken this key for the world; Santa still gets his reward
  if (!newKey && player.rewarded[id]) return;
  if (newKey) { game.flags.beat[id] = true; game.keys = Object.keys(game.flags.beat).filter((k) => game.flags.beat[k]).length; if (mp) mp.keyTaken(id); }
  save();
  grantReward(id);
  save();
  const info = BOSS_INFO[id];
  const lines = [
    `${HeroName()} picks up a key of carved ice. (${game.keys} of 6)`,
    'A torn scrap of a letter flutters out of the wreckage.',
    { who: info.scrap[1], text: `"${info.scrap[0]}"` },
    { who: 'Santa', text: info.reply },
    heroText(info.reward),
  ];
  if (game.keys === 6) lines.push('All six keys! The ice cave is waiting.');
  dialog.show(lines);
}

// joining a friend's world: start at the clearing (no foes there), and at level 2 at least, so a
// brand-new Santa can pick an ability path straight away
function onJoined() {
  const h = world.hub;
  player.x = h.x + 46; player.y = h.y + 70; player.vx = player.vy = 0; player.dead = false; player.hp = player.maxHp;
  for (const s of combat.sentries) { s.x = player.x + 20; s.y = player.y + 6; }
  game.checkpoint = { x: Math.round(h.x), y: Math.round(h.y + 40) };
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2;
  if (player.level < 2) {
    while (player.level < 2) player.addXp(player.xpNeeded() - player.xp);
    refreshSkillUi();
    setTimeout(() => ui.banner(`Level 2! Press ${input.touchMode ? 'the i button' : shortKey('menu')} to choose your abilities.`), 1800);
  }
  save();
}

// a friend picked up a guardian's key in this (the host's) world
function onKeyRemote(id) {
  game.flags.beat = game.flags.beat || {};
  if (game.flags.beat[id]) return;
  game.flags.beat[id] = true; game.flags.defeated = game.flags.defeated || {}; game.flags.defeated[id] = true;
  game.keys = Object.keys(game.flags.beat).filter((k) => game.flags.beat[k]).length;
  ui.banner(`A friend took ${BOSS_INFO[id].name}'s key! (${game.keys} of 6)`);
  save();
}
// the host opened the great door: the whole party goes in
function enterCaveRemote() {
  if (game.inCave) return;
  if (cine) { cineDone = null; endCine(); }
  dialog.open = false; $('dialog').classList.remove('on');
  ui.banner('The great door is open! Into the cave...');
  enterCave();
}

/* ---------------------------------------------------------------- Region music */
// Each corner of the forest has its own quiet song. A new song only starts after Santa has
// spent a few seconds in the new area, so walking along a border doesn't flip between them.
let regionNow = 'overworld', regionWant = 'overworld', regionT = 0;
function regionSong(dt) {
  const dx = player.x - world.hub.x, dy = player.y - world.hub.y;
  let want = 'overworld';
  const ws = world.zone('workshop');
  // the main theme plays at home: the clearing and Santa's Workshop
  if (ws && Math.hypot(player.x - ws.x, player.y - ws.y) < ws.r + 380) want = 'overworld';
  else if (Math.hypot(dx, dy) > 750) {
    const a = (Math.atan2(dy, dx) * 180) / Math.PI;
    want = a < -150 || a > 70 ? 'hollow' : a < -20 ? 'snowfall' : 'lantern';
  }
  if (want !== regionWant) { regionWant = want; regionT = 0; }
  regionT += dt;
  if (regionWant !== regionNow && regionT > 3) regionNow = regionWant;
  return regionNow;
}

/* ---------------------------------------------------------------- Update */
const smoke = [];
function updateSmoke(dt, cx, cy) {
  for (const s of world.smokes) {
    if (s.x < cx - 60 || s.x > cx + VW + 60 || s.y < cy - 120 || s.y > cy + VH + 260) continue;
    s.t -= dt;
    if (s.t <= 0) { s.t = 0.28 + Math.random() * 0.2; smoke.push({ x: s.x, y: s.y, vx: 4 + Math.random() * 4, vy: -14 - Math.random() * 6, life: 0, max: 3 + Math.random() * 1.5 }); }
  }
  for (let i = smoke.length - 1; i >= 0; i--) {
    const p = smoke[i];
    p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx += 3 * dt;
    if (p.life > p.max) smoke.splice(i, 1);
  }
}

function update(dt) {
  game.t += dt;
  MODE.hard = !!game.flags?.hard; // (in multiplayer the host's world decides)
  if (game.state === 'title') {
    const a = game.t * 0.05;
    game.cam.x = world.hub.x + Math.cos(a) * 380 - VW / 2;
    game.cam.y = world.hub.y + Math.sin(a) * 260 - VH / 2;
    wilds.update(dt, game.cam.x + VW / 2, game.cam.y + VH / 2, []);
    handleMenuKeys();
    music('overworld');
    return;
  }
  handleMenuKeys();
  if (mp) mp.update(dt);
  if (overlays.map && Math.floor(game.t * 4) !== Math.floor((game.t - dt) * 4)) mapView.render($('mapc'), player, world.zones, game.t);
  if (game.paused) { updateHudDom(); return; }
  game.playT = (game.playT || 0) + dt;
  if (!game.inCave && !game.pvp && Math.floor(game.t * 5) !== Math.floor((game.t - dt) * 5)) mapView.reveal(player.x, player.y, 320);

  // the mouse aims attacks at the cursor while clicking or holding
  const m = input.click || (input.mouseDown && !input.touchMode ? input.mouse : null);
  input.aimAt = m ? { x: game.view.x + (m.x / innerWidth) * VW, y: game.view.y + (m.y / innerHeight) * VH } : null;

  if (combat.stopT > 0) { combat.stopT -= dt; dt *= 0.12; } // a heavy blow lands
  if (menu.open && game.multiplayer && player.hp < menu.hp0 - 1) menu.close(); // hurt while choosing: back to the fight
  const busy = dialog.open || game.finale?.stage === 'credits';
  const talking = dialog.open; // the press that closes a message must not open it again
  if (dialog.open) dialog.update(dt);
  const pvp = game.pvp; if (pvp) pvp.before(dt);
  LOOT.path = game.multiplayer && !pvp ? null : player.path; // alone, everything found or sold is something this hero can use
  if (!pvp && !game.inCave) wilds.update(dt, player.x, player.y, [player, ...(mp ? [...mp.remotes.values()].map((r) => r.pl) : []), ...combat.enemies.filter((e) => !e.object && isFighting(e))]);
  player.update(dt, input, world, busy || !!pvp?.frozen(), combat);
  if (player.itemMsg) { ui.banner(player.itemMsg); player.itemMsg = null; }
  if (player.lastBlocked) {
    player.lastBlocked = null;
    const how = input.touchMode ? 'tap i' : 'press ' + shortKey('menu');
    ui.banner(player.level < 2 ? 'Reach level 2 to unlock abilities' : !player.path ? `Choose an ability path (${how})` : `Nothing is in that slot yet (${how})`);
  }
  if (game.inCave && (game.finale?.stage === 'end' || game.finale?.stage === 'credits')) combat.update(dt, player);
  else if (!busy || pvp) {
    if (!game.inCave && !pvp) { manageEncounters(); manageBoss(); manageCaches(); }
    combat.update(dt, player);
    for (const ev of combat.events) {
      if (ev.type === 'kill') { if (pvp) { killPerks(ev.e); pvp.onKill(ev.e); } else onKill(ev.e); }
      else if (ev.type === 'key') onKey(ev.id);
      else if (ev.type === 'krampusDown') { if (pvp) pvp.krampusDown(); else krampusDown(); }
      else if (ev.type === 'cache') { game.flags.broken = game.flags.broken || {}; game.flags.broken[ev.id] = true; ui.banner('The cache breaks open!'); save(); }
      else if (ev.type === 'gear') {
        const g = GEAR[ev.id];
        if (player.bag.length >= BAG_SIZE) { ev.k.taken = false; ev.k.t = -1.5; ui.banner('Your bag is full! Sell or wear something first.'); }
        else { player.bag.push(ev.id); sfx('pickup'); ui.banner(`Found: ${g.name} (${RARITY[g.tier].name})`); chat.add(`Found ${g.name}.`, 'sys'); save(); }
      }
      else if (ev.type === 'point') { player.points++; refreshSkillUi(); ui.banner(`+1 ability point  (${player.points} to spend)`); save(); }
      else if (ev.type === 'item') { player.inv[ev.id] = (player.inv[ev.id] || 0) + 1; ui.banner(`+1 ${ITEMS[ev.id].name}  (${player.inv[ev.id]})`); save(); }

    }
    combat.events.length = 0;
  }
  if (pvp) pvp.after(dt);
  if (game.inCave) updateFinale(dt);
  if (game.scene) game.scene.t += dt;
  game.fadeA = Math.max(0, (game.fadeA || 0) - dt * 0.8);

  if (player.dead && game.state === 'play' && !pvp) {
    game.state = 'dead'; game.deadT = 0;
    const dp = $('death').querySelectorAll('p');
    if (dp.length > 1) { dp[0].textContent = `${HeroName()} falls in the snow...`; dp[1].textContent = `The spirit of Christmas lifts ${heroName() === 'Santa' ? 'him' : heroName()} back to ${heroHis()} feet.`; }
    $('death').classList.add('on');
    sfx('death');
  }
  if (game.state === 'dead') {
    game.deadT += dt;
    if (game.deadT > 3 || (game.deadT > 1.2 && (input.pressed('start') || input.pressed('attack') || input.anyTap))) {
      $('death').classList.remove('on');
      player.dead = false; player.hp = player.maxHp; player.invuln = 3; player.graceT = 4; // time to get your bearings
      player.vx = player.vy = 0;
      resetEncounters();
      endBossFight();
      if (game.inCave) {
        player.x = cave.start.x; player.y = cave.start.y; player.dir = 'up';
        cave.door.state = 'open'; cave.door.grow = 0;
        spawnKrampus();
        game.finale = { stage: 'approach2' };
      } else { player.x = game.checkpoint.x; player.y = game.checkpoint.y; game.haven = { ...game.checkpoint }; }
      game.state = 'play';
    }
  }

  // in a boss fight, frame both Santa and the boss so incoming attacks stay on screen
  const k = Math.min(1, dt * 6);
  game.lead = game.lead || { x: 0, y: 0 };
  const lk = Math.min(1, dt * 2.5);
  game.lead.x += (clamp(player.vx * 0.22, -34, 34) - game.lead.x) * lk;
  game.lead.y += (clamp(player.vy * 0.18, -24, 24) - game.lead.y) * lk;
  let fx = player.x + (game.bossFight ? 0 : game.lead.x), fy = player.y - 18 + (game.bossFight ? 0 : game.lead.y);
  const bf = game.bossFight?.boss;
  const at = pvp?.camera(); if (at) { fx = at.x; fy = at.y - 18; }
  const focus = bf || (game.inCave && game.finale?.stage !== 'approach' && game.finale?.stage !== 'approach2' ? game.krampus : null);
  if (focus && !focus.dead) {
    fx += clamp((focus.x - player.x) * 0.4, -VW * 0.3, VW * 0.3);
    fy += clamp((focus.y - 30 - player.y) * 0.4, -VH * 0.28, VH * 0.28);
  }
  game.cam.x += (fx - VW / 2 - game.cam.x) * k;
  game.cam.y += (fy - VH / 2 - game.cam.y) * k;
  // music follows the action
  game.victoryT = Math.max(0, (game.victoryT || 0) - dt);
  const sk = game.scene?.kind;
  if (sk) music(['letter', 'end'].includes(sk) ? 'peter' : 'lair', 1);
  else if (bf && bf.krampus) music(bf.phase >= 4 && !(bf.phase === 5 && bf.pending3) ? 'krampus3' : bf.phase >= 2 ? 'krampus2' : 'krampus');
  else if (game.inCave) music(game.finale?.peter ? 'peter' : 'lair', 1.5);
  else if (bf && !bf.dead) music(bf.phase === 3 && !bf.pending3 ? 'boss3' : bf.phase >= 2 ? 'boss2' : 'boss');
  else if (pvp) music(...pvp.song());
  else if (game.victoryT > 0) music('victory');
  else music(regionSong(dt), 1.5);

  const z = world.zoneAt(player.x, player.y);
  if (z && z !== game.zone) ui.banner(z.name);
  if (z) game.zone = z;
  if (ui.bannerT > 0 && (ui.bannerT -= dt) <= 0) $('banner').classList.remove('on');

  let near = null;
  if (!dialog.open && !player.dead && !pvp?.inMatch()) for (const it of world.interact) if (Math.hypot(it.x - player.x, it.y - player.y) < it.r && !(it.present && game.flags.presents?.[it.present])) { near = it; break; }
  const fighting = combat.enemies.some((e) => isFighting(e) && Math.hypot(e.x - player.x, e.y - player.y) < 260);
  ui.prompt(near ? (fighting && near.rest ? (input.touchMode ? 'Tap \u270B to set your respawn here' : `[${shortKey('act')}] Set respawn here`) : input.touchMode ? `Tap \u270B to ${near.label}` : `[${shortKey('act')}] ${near.label}`) : '');
  if (near && !dialog.open && !talking && !cine && input.pressed('act')) {
    if (pvp && pvp.act(near)) { /* a sigil, or somebody to talk to */ }
    else if (near.rest) { if (fighting) claimFire(); else rest(near); }
    else if (near.door) onDoor(near);
    else if (near.present) openPresent(near.present);
    else if (near.shop) openShop();
    else if (near.secret) onSecretSpot(near);
    else dialog.show(near.text);
  }
  updateHudDom();
}

/* ---------------------------------------------------------------- Render */
const flakes = Array.from({ length: 220 }, () => ({ x: Math.random(), y: Math.random(), s: 0.2 + Math.random() * 0.8, ph: Math.random() * 6 }));

function render() {
  // (a small arena on a very wide screen: keep it in the middle)
  let cx = Math.round(world.W < VW ? (world.W - VW) / 2 : clamp(game.cam.x, 0, world.W - VW));
  let cy = Math.round(world.H < VH ? (world.H - VH) / 2 : clamp(game.cam.y, 0, world.H - VH));
  game.view.x = cx; game.view.y = cy;
  if (combat.shakeA > 0) { cx += Math.round((Math.random() - 0.5) * combat.shakeA * 2); cy += Math.round((Math.random() - 0.5) * combat.shakeA * 2); }
  ctx.globalAlpha = 1;
  world.drawGround(ctx, cx, cy, VW, VH);
  if (game.state !== 'title') { if (!game.inCave) player.drawPrints(ctx, cx, cy); combat.drawGround(ctx, cx, cy, game.t); }
  world.prefetch(cx, cy, VW, VH);
  updateSmoke(1 / 60, cx, cy);

  const playing = game.state !== 'title';
  const list = world.visibleProps(cx, cy, VW, VH).map((p) => ({ y: p.flat ? -1e9 + p.y : p.y, p }));
  if (!game.inCave && !game.pvp) for (const d of wilds.drawables(cx, cy, VW, VH)) list.push(d);
  if (playing) {
    if (!game.pvp?.hidden()) list.push({ y: player.y, who: player });
    if (game.pvp) for (const d of game.pvp.drawables(cx, cy, VW, VH)) list.push(d);
    if (mp) for (const d of mp.drawables()) list.push(d);
    for (const d of combat.drawables()) list.push(d);
  }
  list.sort((a, b) => a.y - b.y);
  let coverCount = 0;
  for (const d of list) {
    if (d.who) { d.who.draw(ctx, cx, cy, game.t); continue; }
    if (d.draw) { d.draw(ctx, cx, cy, game.t); continue; }
    const p = d.p;
    if (p.custom) { p.draw(ctx, cx, cy, game.t); continue; }
    if (p.kind === 'tree' && p.h > 60) ctx.drawImage(art.shadowT, Math.round(p.x - cx - 18), Math.round(p.y - cy - 4));
    let alpha = 1;
    const hides = (o) => (p.kind === 'tree' || p.kind === 'building') && p.y > o.y && p.y - p.oy < o.y - 10 && Math.abs(p.x - o.x) < p.w * 0.42;
    if (playing && (hides(player) || (game.bossFight && hides(game.bossFight.boss)))) alpha = 0.4;
    // in the woods, every tree in front of Santa near him thins out, so he (and whatever is after him) stays visible
    if (playing && p.kind === 'tree' && p.y > player.y - 6 && p.y < player.y + 120) {
      const left = p.x - p.ox, top = p.y - p.oy, nx = clamp(player.x, left, left + p.w), ny = clamp(player.y - 16, top, p.y);
      const dd = Math.hypot(nx - player.x, (ny - (player.y - 16)) * 0.9);
      if (dd < 64) { alpha = Math.min(alpha, 0.22 + 0.5 * Math.max(0, (dd - 30) / 34)); coverCount++; }
    }
    ctx.globalAlpha = alpha;
    const img = p.frames ? p.frames[Math.floor(game.t * (p.fps || 6)) % p.frames.length] : p.img;
    ctx.drawImage(img, Math.round(p.x - p.ox - cx), Math.round(p.y - p.oy - cy));
    ctx.globalAlpha = 1;
  }
  // deep among the trees: a faint Santa drawn over everything so he is never lost
  if (playing && coverCount >= 2 && !player.dead && !game.pvp?.hidden()) {
    const gc = ghostCv || (ghostCv = Object.assign(document.createElement('canvas'), { width: 72, height: 72 })), gx = gc.getContext('2d');
    gx.clearRect(0, 0, 72, 72);
    player.draw(gx, Math.round(player.x) - 36, Math.round(player.y) - 54, game.t);
    ctx.globalAlpha = 0.4; ctx.drawImage(gc, Math.round(player.x) - 36 - Math.round(cx), Math.round(player.y) - 54 - Math.round(cy)); ctx.globalAlpha = 1;
  }
  for (const s of smoke) {
    const t = s.life / s.max, r = 2 + t * 6;
    ctx.fillStyle = `rgba(200,210,226,${0.45 * (1 - t)})`;
    ctx.fillRect(Math.round(s.x - cx - r / 2), Math.round(s.y - cy - r / 2), Math.round(r), Math.round(r));
  }
  if (playing) combat.drawEffects(ctx, cx, cy);
  // falling snow lives in the world: each flake is lit by the lights it falls through
  const outside = !game.inCave;
  if (outside && weather) {
    const wdt = Math.min(0.05, Math.max(0, game.t - lastWeatherT)); lastWeatherT = game.t;
    weather.update(wdt, cx, cy, VW, VH);
  }

  drawLighting(cx, cy);
  if (outside && weather) weather.draw(ctx, cx, cy, VW, VH, lastLights.map((v) => ({ x: v.x, y: v.y, r: v.r, cold: v.L.cold })), playing ? { x: player.x - cx, y: player.y - 18 - cy, r: 105 } : null);
  // while the night hushes around a spell, whoever cast it stays lit
  if (playing && combat.fx.hushA > 0.12 && !game.scene && !player.dead && !game.pvp?.hidden()) player.draw(ctx, cx, cy, game.t);
  if (playing) combat.drawOver(ctx, cx, cy, game.t);
  if (game.pvp) { game.pvp.drawStorm(ctx, cx, cy, game.t); game.pvp.drawOver(ctx, cx, cy, game.t); }
  else if (playing && mp && !game.scene) mp.drawOver(ctx, cx, cy);
  if (playing && player.bubble && !game.scene) drawBubble(ctx, player.x - cx, player.y - cy - 40, player.bubble.text, Math.min(1, player.bubble.t * 2));
  if (playing && game.inCave) drawFinaleOver(cx, cy);
  if (playing && combat.flashA > 0) { ctx.fillStyle = `rgba(${combat.flashRGB},${combat.flashA})`; ctx.fillRect(0, 0, VW, VH); }
  if (!game.bossFight) drawForeground(cx, cy, playing);
  if (outside && weather) weather.drawNear(ctx, VW, VH);
  if (playing && !game.scene && game.finale?.stage !== 'end') { combat.drawNumbers(ctx, cx, cy); if (game.pvp) game.pvp.drawHud(ctx); else drawHud(); }
  if (game.scene) drawScene();
  if (game.fadeA > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, game.fadeA * 1.4)})`; ctx.fillRect(0, 0, VW, VH); }
}

/* ---------------------------------------------------------------- Finale drawing */
// the letter spinning up out of Krampus' claws and into Santa's hand
function drawFinaleOver(cx, cy) {
  const L = game.finale?.letter;
  if (!L) return;
  const u = Math.min(1, L.t / L.dur);
  const x1 = player.x + 7, y1 = player.y - 24;
  const x = L.x0 + (x1 - L.x0) * u, y = L.y0 + (y1 - L.y0) * u - Math.sin(u * Math.PI) * 80;
  const w = u < 1 ? Math.max(1, Math.round(Math.abs(Math.cos(L.t * 9)) * 10)) : 10;
  const sx = Math.round(x - cx), sy = Math.round(y - cy);
  const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, 22);
  g.addColorStop(0, 'rgba(255,230,160,0.45)'); g.addColorStop(1, 'rgba(255,230,160,0)');
  ctx.fillStyle = g; ctx.fillRect(sx - 22, sy - 22, 44, 44);
  ctx.fillStyle = '#3a2a1a'; ctx.fillRect(sx - (w >> 1) - 1, sy - 5, w + 2, 9);
  ctx.fillStyle = '#efe6d2'; ctx.fillRect(sx - (w >> 1), sy - 4, w, 7);
  if (w > 5) { ctx.fillStyle = '#c94a3a'; ctx.fillRect(sx - 1, sy - 1, 2, 2); ctx.fillStyle = '#7a8aa8'; ctx.fillRect(sx - (w >> 1) + 1, sy - 3, w - 2, 1); }
}

function sceneText(text, y, size, color, alpha) {
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `${size}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000'; ctx.fillText(text, Math.round(VW / 2) + 1, Math.round(y) + 1);
  ctx.fillStyle = color; ctx.fillText(text, Math.round(VW / 2), Math.round(y));
  ctx.globalAlpha = 1;
}
// full-screen scenes: the vision in the ice, the memories, and the end
let epilogue = null;
function drawScene() {
  const s = game.scene, t = s.t, a = Math.min(1, t * 2);
  if (s.kind === 'study') { if (!epilogue) epilogue = Intro.epilogue(art); epilogue.at = t; epilogue.draw(ctx, VW, VH); return; }
  if (s.kind === 'letter') {
    // the three memories drift past while the letter is read
    const kinds = ['bike', 'catch', 'bow'], P = 3.6, i = Math.floor(t / P) % 3, f = t % P;
    drawMemory(ctx, VW, VH, kinds[i], f, t, a);
    const dark = f < 0.5 && t > P ? 1 - f / 0.5 : f > P - 0.5 ? (f - (P - 0.5)) / 0.5 : 0;
    if (dark > 0) { ctx.fillStyle = `rgba(30,18,8,${dark})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (s.kind === 'end') {
    ctx.fillStyle = `rgba(4,6,16,${Math.min(1, t / 2)})`; ctx.fillRect(0, 0, VW, VH);
    drawSnow();
    sceneText('Christmas Lost', VH * 0.3, 16, '#f0c94e', t - 1.5);
    sceneText('Merry Christmas', VH * 0.45, 8, '#ffffff', t - 3.5);
    sceneText('Thank you for playing.', VH * 0.58, 8, '#bcd0ec', t - 5.5);
    sceneText(input.touchMode ? 'Tap to return to the title' : 'Press Enter to return to the title', VH * 0.82, 8, '#7f8fa8', t > 9 ? 0.5 + 0.5 * Math.sin(t * 3) : 0);
    return;
  }
}

function drawLighting(cx, cy) {
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VW, VH);
  const kp = game.inCave && game.bossFight ? game.bossFight.boss.phase : 0;
  // the night slowly turns a sickly red as the corruption spreads
  const ct = game.inCave || game.pvp ? 0 : guardiansBeaten();
  lctx.fillStyle = game.inCave ? `rgba(4,6,20,${kp >= 5 ? 0.86 : kp >= 4 ? 0.8 : kp >= 2 ? 0.7 : 0.62})` : game.pvp ? `rgba(${world.tint || '8,11,36'},${world.dark})` : `rgba(${8 + ct * 6},11,${36 - ct * 3},0.6)`;
  lctx.fillRect(0, 0, VW, VH);
  const vg = lctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
  vg.addColorStop(0, 'rgba(4,6,20,0)');
  vg.addColorStop(1, `rgba(${4 + ct * 9},6,${20 - ct * 2},${0.45 + ct * 0.02})`);
  lctx.fillStyle = vg;
  lctx.fillRect(0, 0, VW, VH);
  lctx.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, a) => {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g; lctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const vis = [];
  const all = game.state === 'title' ? world.lights : world.lights.concat(combat.lights());
  for (const L of all) {
    const x = L.x - cx, y = L.y - cy;
    if (x < -L.r || y < -L.r || x > VW + L.r || y > VH + L.r) continue;
    const r = L.flicker ? L.r * (0.94 + 0.06 * Math.sin(game.t * 13 + L.x) * Math.sin(game.t * 7.3)) : L.r;
    hole(x, y, r * 1.15, L.c ? 0.45 : 1);
    vis.push({ L, x, y, r });
  }
  if (game.state !== 'title' && !game.pvp?.hidden()) hole(player.x - cx, player.y - 18 - cy, 105, 0.72);
  if (game.pvp) for (const q of game.pvp.lights(cx, cy)) hole(q.x, q.y, 95, 0.66);
  if (mp && game.state !== 'title') for (const q of mp.lightSpots(cx, cy)) hole(q.x, q.y, 95, 0.66);
  lastLights = vis;
  ctx.drawImage(light, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (const { L, x, y, r } of vis) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.8);
    g.addColorStop(0, L.c ? `rgba(${L.c},0.34)` : L.cold ? 'rgba(110,190,255,0.3)' : 'rgba(255,140,50,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  if (game.state !== 'title') combat.fx.drawHush(ctx, cx, cy);
}

// Big, dark trees close to the camera that slide past faster than the ground,
// as if we are watching Santa from just inside the tree line.
function drawForeground(cx, cy, playing) {
  const mx = cx + VW / 2, my = cy + VH / 2;
  const px = playing ? player.x - cx : -999, py = playing ? player.y - 18 - cy : -999;
  for (const t of world.fgTrees) {
    const fade = clamp((t.y - my - VH * 0.28) / (VH * 0.22), 0, 1);
    if (fade <= 0) continue;
    const sx = (t.x - mx) * FG_PARALLAX + VW / 2, sy = (t.y - my) * FG_PARALLAX + VH / 2;
    const left = sx - t.ox, top = sy - t.oy;
    if (left > VW || left + t.w < 0 || top > VH) continue;
    const covers = px > left + t.w * 0.15 && px < left + t.w * 0.85 && py > top;
    ctx.globalAlpha = fade * (covers ? 0.35 : 1);
    ctx.drawImage(t.img, Math.round(left), Math.round(top));
  }
  ctx.globalAlpha = 1;
}

let lastFlake = 0;
function drawSnow() {
  const dt = game.t - lastFlake; lastFlake = game.t;
  const gust = Math.max(0, Math.sin(game.t * 0.21)) ** 6;
  ctx.fillStyle = '#ffffff';
  for (const f of flakes) {
    f.y += (dt * (10 + f.s * 24)) / VH;
    f.x += (dt * (-6 - gust * 70 * f.s + Math.sin(game.t * 0.8 + f.ph) * 5)) / VW;
    if (f.y > 1) { f.y -= 1; f.x = Math.random(); }
    if (f.x < 0) f.x += 1;
    const sz = f.s > 0.8 ? 2 : 1;
    ctx.globalAlpha = 0.45 + f.s * 0.55;
    ctx.fillRect(Math.round(f.x * VW), Math.round(f.y * VH), sz + (gust > 0.3 && f.s > 0.5 ? 2 : 0), sz);
  }
  ctx.globalAlpha = 1;
}

function drawHud() {
  const X = safe.l;
  ctx.fillStyle = '#1a1220'; ctx.fillRect(6 + X, 6, 84, 13);
  ctx.fillStyle = '#5a1e22'; ctx.fillRect(7 + X, 7, 82, 7);
  const w = Math.round((82 * player.hp) / player.maxHp);
  ctx.fillStyle = '#d8433b'; ctx.fillRect(7 + X, 7, w, 7);
  ctx.fillStyle = '#ff8a7a'; ctx.fillRect(7 + X, 7, w, 1);
  ctx.fillStyle = '#3a3018'; ctx.fillRect(7 + X, 15, 82, 3);
  ctx.fillStyle = '#f0c94e'; ctx.fillRect(7 + X, 15, Math.round((82 * player.xp) / player.xpNeeded()), 3);
  for (let i = 0; i < 6; i++) ctx.drawImage(i < game.keys ? art.key : art.keyEmpty, VW - safe.r - 10 - (6 - i) * 10, 5);
}

let hudCache = '';
function updateHudDom() {
  if (game.bossFight) $('bossFill').style.width = Math.max(0, (100 * game.bossFight.boss.hp) / game.bossFight.boss.maxHp) + '%';
  const pts = player.level >= 2 && (player.points > 0 || !player.path) ? `   ${player.points} pts [${input.touchMode ? 'i' : shortKey('menu')}]` : '';
  const txt = `Lv ${player.level}  ${Math.ceil(player.hp)}/${player.maxHp}${pts}`;
  const obj = objective();
  const key = txt + obj;
  if (key !== hudCache) { hudCache = key; $('lvl').textContent = txt; $('objective').textContent = obj; refreshSkillUi(); }
  const pc = String(player.inv?.potion || 0);
  for (const el of document.querySelectorAll('.item-slot')) {
    const c = el.querySelector('.count');
    if (c.textContent !== pc) { c.textContent = pc; el.classList.toggle('empty', pc === '0'); }
  }
  const wn = String(player.cookies || 0);
  if ($('walletN').textContent !== wn) $('walletN').textContent = wn;
  document.body.classList.toggle('has-active', !!player.gs().active);
  const map = { attack: 'basic', a1: 'Q', a2: 'R', a3: 'T', a4: 'F', a5: 'Z', dash: 'dash', roll: 'roll', potion: 'potion', gear: 'gear' };
  for (const k in map) {
    if (k === 'a5' && player.level < 20) continue;
    const f = Math.min(1, player.cd[map[k]] / (player.cdMax[map[k]] || 1));
    for (const el of document.querySelectorAll(`[data-act="${k}"], [data-slot="${k}"]`)) el.style.setProperty('--cd', f.toFixed(3));
  }
}

/* ---------------------------------------------------------------- Loop */
let last = performance.now();
function stepCine(dt) {
  if (input.pressed('back')) cine.skip();
  else if (input.pressed('start') || input.pressed('act') || input.pressed('attack') || input.anyTapIntro) cine.next();
  input.anyTapIntro = false;
  if (mp && mp.net.active) mp.update(dt); // friends carry on in the meantime
  cine.update(dt);
  $('nextIntro').classList.toggle('on', !!cine.waiting);
  cine.draw(ctx, VW, VH);
  if (cine.done) endCine();
}
let slowF = 1 / 60;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // on a slow phone, spells throw fewer sparks (everything else about them stays)
  if (combat && combat.fx.list.length > 3) { slowF += (dt - slowF) * 0.06; combat.fx.quality = slowF > 0.03 ? 0.35 : slowF > 0.022 ? 0.65 : 1; }
  // whatever goes wrong in one frame, there is always a next one
  try { runFrame(dt); } catch (e) { reportOnce(e); }
  input.endFrame();
  requestAnimationFrame(frame);
}
const reported = new Set();
function reportOnce(e) { const k = String(e && e.stack || e).slice(0, 200); if (!reported.has(k) && reported.size < 20) { reported.add(k); console.error('game:', e); } }
function runFrame(dt) {
  if (player && player.bubble) { player.bubble.t -= dt; if (player.bubble.t <= 0) player.bubble = null; }
  chat.tick();
  if (game.state === 'intro' && intro) {
    if (input.pressed('back')) intro.skip();
    else if (input.pressed('start') || input.pressed('act') || input.pressed('attack') || input.anyTapIntro) intro.next();
    input.anyTapIntro = false;
    intro.update(dt);
    $('nextIntro').classList.toggle('on', !!intro.waiting);
    intro.draw(ctx, VW, VH);
    if (intro.done) finishIntro();
    return;
  }
  if (cine) { stepCine(dt); return; }
  update(dt);
  render();
}

/* ---------------------------------------------------------------- Multiplayer in a hidden tab */
// Browsers stop drawing a tab nobody is looking at. When friends are connected the game has to go on, or
// their world freezes with it: a small worker keeps time, and the game runs on without being drawn.
let lastHidden = 0;
function hiddenTick() {
  const now = performance.now(), dt = Math.min(0.1, (now - lastHidden) / 1000);
  lastHidden = now;
  if (!document.hidden || !(game.pvp || (mp && mp.net.active)) || game.state === 'title' || game.state === 'intro') return;
  try {
    if (!game.pvp) player.invuln = Math.max(player.invuln, 0.5); // nobody is at the controls
    if (cine) mp.update(dt); else update(dt);
  } catch (e) { reportOnce(e); }
  input.endFrame();
}
try {
  const src = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
  new Worker(src).onmessage = hiddenTick;
} catch { setInterval(hiddenTick, 250); }
// a phone that dims and sleeps drops out of the game: ask it to stay awake while friends are connected
let awake = null;
setInterval(async () => {
  const want = !!(game.pvp || (mp && mp.net.active)) && !document.hidden;
  if (want && !awake && navigator.wakeLock) { try { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } catch { /* not allowed: fine */ } }
  else if (!want && awake) { awake.release().catch(() => {}); awake = null; }
}, 4000);
