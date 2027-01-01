import { Input } from './input.js';
import { createPadMenu } from './pad.js';
import { buildSanta, buildElf, buildHudArt, buildCombatArt, whiteOf } from './chars.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { AB, SLOT_KEYS, POINTS_PER_LEVEL, POOL_NAMES, slotsAt, poolOf } from './abilities.js';
import { iconArt, FULL } from './flake.js';
import { createSkyMenu } from './skymenu.js';
import { statsHtml, gearRows, rowsHtml } from './stats.js';
import { makeSnowman } from './props.js';
import { Combat, TYPES } from './combat.js';
import { clamp } from './util.js';
import { settings, ACTIONS, keyName, shortKey, padsFor, padName } from './settings.js';
import { MapView, MapScreen } from './mapview.js';
import { partyScale, MODE, corruption, lootBand, TIER_LEVEL, bossRage, LEVELS, DIALS, levelOf, setLevel } from './difficulty.js';
import { buildBossArt } from './bossart.js';
import { createBoss, BOSS_INFO } from './bosses.js';
import { echo } from './shots.js';
import { initAudio, audioWaits, sfx, music, setVolumes } from './audio.js';
import { ITEMS, buildItemArt, START_INVENTORY } from './items.js';
import { buildCave, Krampus } from './finale.js';
import { Chat, drawBubble } from './chat.js';
import { Intro } from './intro.js';
import { setupFullscreen, goFullscreen, installed } from './fullscreen.js';
import { VisionScene, LairScene, EndingScene } from './cine.js';
import { createPart2, P2_BOSSES } from './part2.js';
import { VALLEY_VER } from './valley.js';
import { GIFT_MOST } from './gifts.js';
import { createTrade } from './trade.js';
import { Weather, WEATHERS } from './weather.js';
import { buildMobArt } from './mobs.js';
import { buildCacheArt, Cache } from './caches.js';
import { createMultiplayer } from './mp.js';
import { createRoster } from './roster.js';
import { createPvp } from './pvp.js';
import { createWilds } from './critters.js';
import { recordOf } from './pvpnet.js';
import { pvpOf, MODES } from './ranks.js';
import { MODE_COLOR } from './land.js';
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
// Zoomed out, that number is seldom whole: the picture is then blown up sharply on a canvas of its own (c2), a little
// too big, and the browser brings it down to size, so that no row of pixels comes out thicker than the next.
const ZOOMS = [1, 1.15, 1.3, 1.5], ZOOM_NAMES = ['Normal', 'Wide', 'Wider', 'Widest'];
const big = $('c2'), bctx = big.getContext('2d');
const mostZoom = () => (matchMedia('(pointer: coarse)').matches ? 2 : 3); // (on a phone the words would get too small)
function resize() {
  const dpr = window.devicePixelRatio || 1, whole = Math.max(1, Math.round((innerHeight * dpr) / 300)), z = ZOOMS[Math.min(mostZoom(), settings.zoom || 0)], want = whole / z, near = Math.round(want);
  const dev = z === 1 ? whole : near >= 1 && near < whole && Math.abs(near - want) / want < 0.07 ? near : want, k = dev % 1 && dpr < 2.5 ? Math.ceil(dev) : 0;
  const css = dev / dpr;
  VW = Math.ceil(innerWidth / css); VH = Math.ceil(innerHeight / css);
  canvas.width = VW; canvas.height = VH;
  canvas.style.width = VW * css + 'px';
  canvas.style.height = VH * css + 'px';
  light.width = VW; light.height = VH;
  ctx.imageSmoothingEnabled = false;
  big.hidden = !k; canvas.style.opacity = k ? 0 : 1;
  if (k) { big.width = VW * k; big.height = VH * k; big.style.width = canvas.style.width; big.style.height = canvas.style.height; bctx.imageSmoothingEnabled = false; }
  document.documentElement.style.setProperty('--gp', css + 'px');
  // keep the health bar and the keys clear of a phone's notch and rounded corners
  const q = getComputedStyle(safeProbe);
  safe.l = Math.ceil((parseFloat(q.paddingLeft) || 0) / css); safe.r = Math.ceil((parseFloat(q.paddingRight) || 0) / css);
}
const present = () => { if (!big.hidden) bctx.drawImage(canvas, 0, 0, big.width, big.height); };
addEventListener('resize', resize);
resize();
// one step wider or closer, keeping the hero where they are on the screen
function setZoom(z, tell = true) {
  z = clamp(z, 0, mostZoom()); if (z === Math.min(mostZoom(), settings.zoom)) return; const mx = game.cam.x + VW / 2, my = game.cam.y + VH / 2;
  settings.zoom = z; settings.save(); resize(); game.cam.x = mx - VW / 2; game.cam.y = my - VH / 2; showZoom(); if (tell) ui.banner(`View: ${ZOOM_NAMES[z]}`);
}
function showZoom() { const z = Math.min(mostZoom(), settings.zoom); $('zoomName').textContent = ZOOM_NAMES[z]; $('zoomInBtn').disabled = z <= 0; $('zoomOutBtn').disabled = z >= mostZoom(); $('zoomKeys').textContent = input.touchMode || input.padOn ? '' : `(${shortKey('zoomOut')} and ${shortKey('zoomIn')}, or the mouse wheel)`; }
$('zoomInBtn').addEventListener('click', () => setZoom(settings.zoom - 1, false)); $('zoomOutBtn').addEventListener('click', () => setZoom(settings.zoom + 1, false));
let wheelAt = 0, wheelSum = 0;
canvas.addEventListener('wheel', (e) => { // (a trackpad sends a great many small steps: they are added up)
  e.preventDefault(); if (game.state !== 'play' || e.ctrlKey) return; const now = performance.now(); if (now - wheelAt > 400) wheelSum = 0; wheelAt = now; wheelSum += e.deltaY * (e.deltaMode ? 33 : 1); if (Math.abs(wheelSum) >= 90) { setZoom(settings.zoom + Math.sign(wheelSum)); wheelSum = 0; }
}, { passive: false });

const input = new Input();
// browsers only allow sound after the player interacts with the page
const unlockAudio = () => { initAudio(); setVolumes(settings.music ?? 0.5, settings.sfx ?? 0.7); };
addEventListener('pointerdown', unlockAudio);
addEventListener('keydown', unlockAudio);
addEventListener('pointerup', unlockAudio);
document.body.classList.toggle('touch', input.touchMode);

let art, world, player, combat, mapView, mp = null, p2 = null;
let wilds = null, overworld = null, cave = null, doorSpot = null; // the forest, the ice cave, and the spot outside the cave door
const game = {
  state: 'loading', t: 0, cam: { x: 0, y: 0 }, view: { x: 0, y: 0 }, zone: null, keys: 0,
  flags: {}, checkpoint: null, deadT: 0, paused: false,
  // multiplayer groundwork: party size drives difficulty; menus don't pause the world in multiplayer
  multiplayer: false, partySize: 1,
  place: '', // where the story is: '' the forest, 'cave', 'hall' (the workshop), 'valley', 'deep' (the cave under the tree), 'room', 'den' (part2.js)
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
  for (const c of document.querySelectorAll('.gift-ico')) c.getContext('2d').drawImage(art.gift, 0, 0);
  $('walletIco').getContext('2d').drawImage(art.cookie, 0, 0);
  world = overworld = buildWorld(); art.land = overworld.art;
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
    enterCaveRemote: () => enterCaveRemote(), goRemote: (w) => goRemote(w), tradeMsg: (from, m, name, desk) => trade.recv(from, m, name, desk), tradeLeft: (id) => trade?.left(id), tookItem: (u, mine) => tookItem(u, mine), droppedHere: (k) => combat.pickups.push(k), goPlace: (w) => goPlace(w), keysFromFlags: () => Object.keys(game.flags.beat || {}).filter((k) => game.flags.beat[k]).length,
  });
  combat.bagFull = () => bagFull(); combat.askItem = (k) => !!(mp && mp.net.active) && mp.takeItem(k.u);
  trade = createTrade({ mp: () => mp, player: () => player, bagMax, icon: (id) => gearIcon(id), describe: (id) => describeGear(GEAR[id], 'bag'), changed: () => { if (overlays.shop && shopTab === 'trade') renderShop(); }, save: () => save(), say: (t) => { chat.add(t, 'sys'); if (!(overlays.shop && shopTab === 'trade')) ui.banner(t.length > 60 ? t.split('. ')[0] + '.' : t); }, open: () => overlays.shop && shopTab === 'trade' });
  p2 = createPart2({
    game, combat, ui, dialog, player: () => player, art: () => art, play: playCine, save: () => save(), mp: () => mp, move: moveTo, text: heroText, touch: () => input.touchMode, key: shortKey, doorSpot: () => doorSpot,
    drawPresent, rematch: () => rematch(), leaveCave: () => leaveCave(), confirm: (text, yes) => confirmBox(text, yes), gather: () => gather(), end: (kind) => setScene(kind),
  });
  game.cam.x = world.hub.x - VW / 2; game.cam.y = world.hub.y - VH / 2;
  window.__game = { get p2() { return p2; }, moveTo, goPlace, get map() { return { view: mapView, screen: mapScreen }; }, get mp() { return mp; }, game, player, get world() { return world; }, get intro() { return intro; }, get weather() { return weather; }, step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) { update(dt); } render(); input.endFrame(); }, art, combat, dialog, refreshSkillUi: () => refreshSkillUi(), onDoor: (it) => onDoor(it), enterCave: () => enterCave(), get cine() { return cine; }, stepCine: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n && cine; i++) stepCine(dt); input.endFrame(); }, startGame: (c, h) => startGame(c, h), get pvp() { return game.pvp; }, input };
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
    worldVer: WORLD_VER, checkpoint: p2.here() ? game.homeCp || { ...doorSpot } : game.checkpoint, keys: game.keys, flags: game.flags, explored: mapView.serialize(),
    place: p2.here() ? game.place : '', cp2: game.place === 'valley' ? game.checkpoint : game.cp2 || null, seen2: p2.seen('valley') || null, cp3: game.place === 'deep' ? game.checkpoint : game.cp3 || null, seen3: p2.seen('deep') || null, valleyVer: VALLEY_VER,
    p: { char: player.char || 'santa', shop: player.shop || null, rewarded: player.rewarded || {}, path: player.path, level: player.level, xp: player.xp, maxHp: player._b.maxHp, power: player._b.power, armor: player._b.armor, gear: player.gear, bag: player.bag, cookies: player.cookies || 0, packs: player.packs || 0, points: player.points + combat.pickups.filter((k) => k.kind === 'star').length, flakes: player.flakes, slots: player.slots,
      inv: { ...player.inv, potion: (player.inv.potion || 0) + combat.pickups.filter((k) => k.kind === 'potion').length }, gotGifts: player.gotGifts || undefined },
  };
  const out = mp ? mp.saveFor(s) : s;
  roster.write(out);
}
// the hero of a saved game: stats, abilities, gear and bag. True if their points were handed back (a save from before the snowflakes)
function dressHero(pl, s) {
  let refunded = false;
  // own stats first (gear is put on afterwards, on top of them)
  pl.gear = { weapon: null, hat: null, robe: null, boots: null };
  pl.slots = [null, null, null, null, null, null]; pl.flakes = {};
  const sp = { ...(s.p || {}) };
  if (!sp.flakes) { // from before the snowflakes: every point comes back, at the new rate
    const had = (sp.points || 0) + Object.values(sp.ranks || {}).reduce((n, r) => n + r, 0), lv = sp.level || 1;
    sp.points = POINTS_PER_LEVEL * (lv - 1) + Math.max(0, had - 2 * (lv - 1)); sp.flakes = {}; sp.slots = [null, null, null, null, null, null];
    refunded = lv > 1;
  }
  delete sp.ranks; const { flakes, slots, ...rest } = sp;
  Object.assign(pl, { ...rest, gear: undefined });
  pl.flakes = Object.fromEntries(Object.entries(flakes).filter(([id]) => AB[id])); pl.slots = [0, 1, 2, 3, 4, 5].map((i) => (slots && AB[slots[i]] ? slots[i] : null)); pl.uses = {}; pl.touchKit();
  pl.gear = { weapon: null, hat: null, robe: null, boots: null, ...((s.p && s.p.gear) || {}) };
  if (!Array.isArray(pl.bag)) pl.bag = [];
  pl._b.speed = (HEROES[pl.char] || HEROES.santa).stats.speed; // (not in the save: every hero has a pace of their own)
  return refunded;
}
function applySave(s) {
  game.keys = s.keys || 0; game.flags = s.flags || {}; game.checkpoint = s.checkpoint || { ...world.start }; { const now = s.valleyVer === VALLEY_VER; game.cp2 = (now && s.cp2) || null; game.seen2 = (now && s.seen2) || null; game.cp3 = s.cp3 || null; game.seen3 = s.seen3 || null; }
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
  if (game.flags.won && Math.hypot(player.x - doorSpot.x, player.y - doorSpot.y) < 40) offerRecall(); // (straight after the ending)
  for (const enc of world.encounters) if (enc.first && game.flags.firstDone) enc.dead = enc.members.map(() => true);
  // a guardian beaten before the key was picked up leaves its key waiting in the arena
  for (const id in game.flags.defeated || {}) if (!game.flags.beat?.[id] && BOSS_IDS.includes(id)) { const z = world.zone(id); if (z) dropKey(id, z.x, z.y); }
  // saves from before rewards existed get theirs now
  for (const id in game.flags.beat || {}) grantReward(id);
  if (s.place && game.flags.won) p2.enter(s.place);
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
  if (p2.here()) return p2.objective();
  if (game.inCave) return game.flags.won ? (game.bossFight ? 'Face the shadow' : 'Step into a light') : game.bossFight ? 'Stop Krampus' : 'Find the creature';
  if (game.flags.won) return 'Peter is still out there. Go back into the ice cave';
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
  // a line may start something happening ({on})
  enter() {
    const l = this.lines[this.i];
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
  player: () => (subject ? subject.pl : player), touch: () => input.touchMode, pad: () => (input.padOn ? padName('Pad0') : ''), sfx, keyName: (i) => (input.touchMode ? `button ${i + 1}` : shortKey(slotAct(i))),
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
  for (const k of ['attack', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'dash', 'roll', 'potion', 'gift', 'gear']) { const el = document.querySelector(`[data-slot="${k}"] .key`); if (el) { el.textContent = shortKey(k, true); el.classList.toggle('arrow', /[\u2190-\u2193]/.test(el.textContent)); } }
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
      : input.padOn ? `Controls: left stick to move, right stick to aim. ${padsFor('attack').map((c) => padName(c)).join(' or ')} attacks, ${shortKey('roll')} rolls (or talks and picks up, beside something), ${shortKey('dash')} dashes. ${shortKey('menu')} opens your abilities. The two small buttons: ${shortKey('map')}, on the left, is the map, and ${shortKey('pause')}, on the right, the menu. Every button is listed there, under Options.`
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
// (once the story has been finished the boy has a new glove. He is still only ever the Lost Boy, and nothing explains it.)
const heroLabel = (id) => (HEROES[id] || HEROES.santa).name;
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
    closeMenus: () => { if (menu.open) menu.close(); for (const k of ['inv', 'pause', 'confirm', 'options', 'map']) if (overlays[k]) showOverlay(k, false); if (dialog.open) { dialog.open = false; dialog.done = null; $('dialog').classList.remove('on'); } },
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
  if (name === 'shop' && !on && overlays.shop && shopTab === 'trade') trade.off(); // (gone from the counter)
  overlays[name] = on;
  $(overlayEl[name]).classList.toggle('on', on);
  syncPause();
}
function saveHere() {
  if (game.pvp) { save(); return; }
  if (game.inCave) game.checkpoint = { ...doorSpot };
  else if (indoors()) { /* (the workshop is always entered by its door) */ }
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
  $('volMusic').value = settings.music; $('volSfx').value = settings.sfx; showZoom();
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
  const list = $('bindList'), top = list.closest('.panel').scrollTop;
  list.innerHTML = '';
  const row = (label) => { const l = document.createElement('div'); l.textContent = label; list.appendChild(l); };
  // one box for a key or a button: click it, then press the new one
  const cell = (code, set, pad) => {
    const b = document.createElement('button');
    b.className = 'bind-key';
    b.textContent = keyName(code);
    b.addEventListener('click', () => {
      if (list.querySelector('.wait')) renderBinds.wait?.();
      b.classList.add('wait'); b.textContent = pad ? 'Press a button' : 'Press a key'; renderBinds.wait = () => { b.classList.remove('wait'); b.textContent = keyName(code); };
      input.capture = (c) => {
        const isPad = c.startsWith('Pad') || c.startsWith('Hold');
        if (c === 'Backspace' || c === 'Delete') set(null); else if (isPad === !!pad && c !== 'Pad9') set(c);
        renderBinds();
      };
    });
    list.appendChild(b);
  };
  const keys = () => { for (const [a, label] of ACTIONS) { row(label); for (const slot of [0, 1]) cell(settings.binds[a][slot], (c) => { if (c === 'Escape' && a !== 'pause') return; if (c) settings.bind(a, slot, c); else { settings.binds[a][slot] = null; settings.save(); } }); } };
  const head = (t) => { const h = document.createElement('div'); h.className = 'bind-head'; h.textContent = t; list.appendChild(h); };
  if (!input.padOn) { keys(); list.closest('.panel').scrollTop = top; return; }
  head(`Controller: the left stick moves, the right stick aims, and ${padName('Pad9')} (the small button on the right) opens the menu.`);
  row('Names of the buttons'); { const b = document.createElement('button'); b.className = 'bind-key wide'; b.textContent = [0, 1, 2, 3].map((n) => padName('Pad' + n)).join(' '); b.addEventListener('click', () => { settings.padNames = (settings.padNames || settings.padKind) === 'ps' ? 'abc' : 'ps'; settings.save(); renderBinds(); input.onMode(); }); list.appendChild(b); }
  for (const [a, label] of ACTIONS) if (settings.pads[a]) { row(PAD_LABELS[a] || label); for (const slot of [0, 1]) cell(settings.pads[a][slot], (c) => settings.bindPad(a, slot, c), true); }
  list.closest('.panel').scrollTop = top;
}
const PAD_LABELS = { attack: 'Attack', act: 'Interact / talk (beside something)' };
$('bindReset').addEventListener('click', () => { settings.reset(); renderBinds(); if (player) refreshSkillUi(); });
$('optClose').addEventListener('click', () => closeOptions());

function openMap() {
  if (game.state !== 'play' && game.state !== 'dead') return;
  if (game.inCave) { ui.banner("The map can't see inside the cave"); return; }
  if (indoors()) { ui.banner(game.place === 'hall' ? 'You know your way around in here' : 'There is no map of this room'); return; }
  if (game.pvp && !lobbyMap()) return;
  $('mapName').textContent = game.pvp ? world.name : 'Map';
  $('mapHint').textContent = input.touchMode ? 'Pinch to zoom, drag to move' : input.padOn ? `${padName('Pad6')} and ${padName('Pad7')} zoom, ${padName('Pad3')} finds you, ${padName('Pad5')} next page, ${padName('Pad1')} closes` : `Scroll to zoom, drag to move. ${shortKey('map')} closes`;
  $('mapNote').textContent = game.pvp ? 'Stand on a sigil to play.' : 'Only places you have explored are shown.';
  closeHeld = false; showOverlay('map', true);
  mapScreen.open(game.pvp ? lobbyMap() : storyMap(), player); drawMap();
}
// (Close lies where the map button was: the tap that opened the map must not shut it again as the finger lifts)
let closeHeld = false;
$('mapClose').addEventListener('pointerdown', () => { closeHeld = true; });
$('mapClose').addEventListener('click', (e) => { if (closeHeld || !e.detail) showOverlay('map', false); });
// a single room: no map, no weather, nothing to discover
const indoors = () => game.place === 'hall' || game.place === 'room' || game.place === 'den';
const storyMap = () => (game.place === 'valley' || game.place === 'deep' ? p2.map : mapView);
const mapScreen = new MapScreen($('mapc'));
$('mapIn').addEventListener('click', () => mapScreen.zoomBy(1.6)); $('mapOut').addEventListener('click', () => mapScreen.zoomBy(1 / 1.6)); $('mapMe').addEventListener('click', () => { mapScreen.zoom = Math.max(mapScreen.zoom, Math.min(mapScreen.most, 4)); mapScreen.find(player); });
addEventListener('keydown', (e) => { if (!overlays.map) return; const f = { Equal: 1.35, NumpadAdd: 1.35, Minus: 1 / 1.35, NumpadSubtract: 1 / 1.35 }[e.code]; if (f && !e.ctrlKey && !e.metaKey) { e.preventDefault(); mapScreen.zoomBy(f); } });
// the lobby has a map of its own, with nothing hidden. There is none in a match or a mini game
const lobbyMaps = new WeakMap();
function lobbyMap() {
  if (!game.pvp || game.pvp.where !== 'lobby' || !world.mapAt) return null;
  if (!lobbyMaps.has(world)) lobbyMaps.set(world, new MapView(world, true));
  return lobbyMaps.get(world);
}
const MARK = { hub: '#ff9a3c', camp: '#ff9a3c', tree: '#b48cff', workshop: '#d8433b', cave: '#7fd0ff' };
function drawMap() {
  const inPvp = !!game.pvp, list = inPvp ? [...game.pvp.remotes.values()] : mp ? [...mp.remotes.values()].filter((r) => (r.place || '') === game.place) : [];
  const marks = inPvp ? world.sigils.map((s) => { const z = world.zoneAt(s.x, s.y), m = MODES[s.mode]; return { x: s.x, y: s.y, c: MODE_COLOR[s.mode], name: m.name, sub: z ? z.name.split('  -  ')[0] : '', note: s.n ? `${s.n} waiting` : '', big: 1 }; }).concat({ x: world.cx, y: world.cy, c: '#ff9a3c', name: world.name })
    : world.zones.map((z) => ({ x: z.x, y: z.y, c: MARK[z.id] || (z.secret ? '#b48cff' : z.boss ? '#ff5a5a' : '#f0c94e'), name: z.name, big: MARK[z.id] || z.boss ? 1 : 0 }));
  // (when the game is paused, the keys that walk move the map instead)
  if (game.paused) { const k = input.move(); if (k.x || k.y) mapScreen.pan(k.x * 9, k.y * 9); }
  mapScreen.draw({ me: player, marks, people: list.filter((r) => r.pl && !r.away).map((r) => ({ x: r.pl.x, y: r.pl.y, name: r.name, c: '#7dff9a' })) }, performance.now() / 1000);
  $('mapIn').disabled = mapScreen.zoom >= mapScreen.most - 1e-6; $('mapOut').disabled = mapScreen.zoom <= 1;
}

/* ---------------------------------------------------------------- Inventory (B) */
let invSel = 'potion';
function openInventory() {
  if (game.state !== 'play') return;
  if (game.pvp?.locked('gear')) { ui.banner(game.pvp.play ? 'Not in the middle of this' : 'Gear is set until the match is over'); return; }
  $('invHint').textContent = input.touchMode ? '' : input.padOn ? `${padName('Pad4')} and ${padName('Pad5')}: other pages. ${padName('Pad1')} closes` : `Press ${shortKey('inv')} to close`;
  renderInventory();
  showOverlay('inv', true);
}
// The inventory: four things worn (weapon, hat, robe, boots), the bag (gear, plus potions first),
// and a panel describing whatever is picked, with the totals the hero would have with it on.
function gearIcon(id, cls = 'gear-ico') { const c = document.createElement('canvas'); c.width = 16; c.height = 16; c.className = cls; c.getContext('2d').drawImage(art.gear[id], 0, 0); return c; }
function describeGear(g, worn) {
  const lines = [];
  const kind = g.slot === 'weapon' ? (g.kind === 'sword' ? 'Sword' : 'Wand') : SLOT_NAMES[g.slot];
  lines.push(`<h3 style="color:${RARITY[g.tier].color}">${g.name}</h3><p>${RARITY[g.tier].name} ${kind.toLowerCase()}</p>`);
  for (const t of statLines(g)) lines.push(`<div class="stat">${t}</div>`);
  if (g.special) lines.push(`<div class="spec">${SPECIALS[g.special]}</div>`);
  if (g.active) lines.push(`<div class="act">Ability (${input.touchMode ? 'the star button' : shortKey('gear')}): ${ACTIVES[g.active].name}. ${ACTIVES[g.active].desc}</div>`);
  // the hero's true totals with it on (abilities, sets and all), and how far each is from now
  const on = player.gear[g.slot] === g.id && worn !== 'bag';
  if (fits(g, player.path)) { const rows = on ? gearRows(player, g.slot, null, true) : gearRows(player, g.slot, g.id); lines.push(`<div class="gtot"><b>${on ? 'Your totals, and what this gives' : 'New Totals if equipped:'}</b>${rowsHtml(rows) || 'Nothing would change.'}</div>`); }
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
// the backpack: 24 things, and 8 more for every bigger one bought from Tinsel
const BAG_SIZE = 24, PACK_STEP = 8, PACK_PRICES = [120, 260, 480, 800, 1250];
const bagMax = () => BAG_SIZE + PACK_STEP * (player.packs || 0), bagFull = () => player.bag.length >= bagMax();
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
  for (let k = 0; k < Math.max(bagMax() + 1, cells.length); k++) { // (a prize from a mini game always finds room)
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
  $('invWallet').innerHTML = ''; { const cv = document.createElement('canvas'); cv.width = 11; cv.height = 11; cv.getContext('2d').drawImage(art.cookie, 0, 0); $('invWallet').append(cv, `${player.cookies || 0} cookies  ·  backpack ${player.bag.length}/${bagMax()}`); }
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
  const g = GEAR[invPick.id];
  info.innerHTML = describeGear(g, invPick.from);
  const row = document.createElement('div'); row.className = 'btnrow';
  const btn = (txt, fn, ghost) => { const b = document.createElement('button'); b.className = 'pbtn' + (ghost ? ' ghost' : ''); b.textContent = txt; b.addEventListener('click', fn); row.appendChild(b); };
  if (invPick.from === 'bag') {
    if (fits(g, player.path)) btn('Wear', () => { player.equip(g.id); invPick = { from: 'worn', id: g.id, slot: g.slot }; sfx('pickup'); refreshSkillUi(); renderInventory(); save(); });
    if (!game.pvp) btn('Drop', () => { dropFromBag(invPick.i); invPick = null; renderInventory(); }, true);
  } else {
    btn('Take off', () => { if (bagFull()) { info.querySelector('p').textContent = 'Your backpack is full.'; return; } player.unequip(g.slot); invPick = null; refreshSkillUi(); renderInventory(); save(); }, true);
  }
  // (up beside the name, so it never slides out of sight under a long description)
  row.classList.add('top'); info.querySelector('p').after(row);
}
// laid on the snow. It is not picked up again until the hero has stepped away from it. In co-op, whoever wants it can have it
function dropFromBag(i) {
  const id = player.bag[i]; if (!id) return;
  player.bag.splice(i, 1);
  const k = { kind: 'item', id, x: player.x + (Math.random() - 0.5) * 16, y: player.y + 6, z: 14, vz: 60, t: 0, hold: true };
  if (mp && mp.net.active) { k.u = Math.random().toString(36).slice(2, 11); mp.dropped(k); }
  combat.pickups.push(k); sfx('land', 0.5); ui.banner(`Dropped: ${GEAR[id].name}`); save();
}
// something a friend dropped has been given to somebody: to us, or not
function tookItem(u, mine) {
  const k = combat.pickups.find((q) => q.u === u); combat.pickups = combat.pickups.filter((q) => q !== k);
  if (mine && k) { player.bag.push(k.id); sfx('pickup'); ui.banner(`Found: ${GEAR[k.id].name} (${RARITY[GEAR[k.id].tier].name})`); save(); }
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
let shopTab = 'buy', shopPick = null, shopSel = new Set(); // shopSel: places in the backpack ticked for selling
let trade = null;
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
  shopPick = null; shopSel.clear(); if (shopTab === 'trade') { if (mp?.net.active) trade.on(); else shopTab = 'buy'; }
  $('shopGreet').textContent = 'Tinsel looks up from the counter. ' + SHOP_GREETS[Math.floor(Math.random() * SHOP_GREETS.length)];
  renderShop();
  showOverlay('shop', true);
}
function renderShop() {
  for (const b of document.querySelectorAll('[data-shop]')) b.classList.toggle('on', b.dataset.shop === shopTab);
  $('shopWallet').textContent = `${player.cookies || 0} cookies`;
  const list = $('shopList'), info = $('shopInfo');
  const top = list.scrollTop; list.innerHTML = ''; info.innerHTML = ''; list.classList.toggle('wide', shopTab === 'trade');
  document.querySelector('[data-shop="trade"]').hidden = !mp?.net.active; if (shopTab === 'trade' && !mp?.net.active) shopTab = 'buy';
  if (shopTab === 'trade') { trade.draw(list, info); list.scrollTop = top; return; }
  const row = (iconCv, name, color, price, pick, sel, tick) => {
    const r = document.createElement('div'); r.className = 'shop-row' + (sel ? ' sel' : '') + (tick === undefined ? '' : tick ? ' tick on' : ' tick');
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = name; if (color) nm.style.color = color;
    const pr = document.createElement('span'); pr.className = 'pr'; pr.textContent = price;
    r.append(iconCv, nm, pr); r.addEventListener('click', () => { shopPick = pick; if (pick.sell) { if (shopSel.has(pick.i)) shopSel.delete(pick.i); else shopSel.add(pick.i); } renderShop(); });
    list.appendChild(r);
  };
  const potionIco = () => { const c = document.createElement('canvas'); c.width = 12; c.height = 16; c.getContext('2d').drawImage(ITEMS.potion.art, 0, 0); return c; };
  if (shopTab === 'buy') {
    row(potionIco(), 'Healing Potion', null, `${POTION_PRICE} cookies`, { potion: true }, shopPick && shopPick.potion);
    { const n = player.packs || 0; if (n < PACK_PRICES.length) row(packIcon(), `Bigger Backpack (${bagMax() + PACK_STEP} slots)`, '#ffd36b', `${PACK_PRICES[n]} cookies`, { pack: true }, shopPick && shopPick.pack); }
    player.shop.items.forEach((id, i) => { const g = GEAR[id]; row(gearIcon(id, ''), g.name, RARITY[g.tier].color, `${priceOf(g)} cookies`, { id, i }, shopPick && shopPick.i === i && !shopPick.sell); });
    if (!player.shop.items.length) list.insertAdjacentHTML('beforeend', '<p class="sub2">Sold out! Tinsel restocks whenever you rest at a fire.</p>');
  } else {
    player.bag.forEach((id, i) => { const g = GEAR[id]; row(gearIcon(id, ''), g.name, RARITY[g.tier].color, `+${sellPrice(g)}`, { id, i, sell: true }, shopPick && shopPick.sell && shopPick.i === i, shopSel.has(i)); });
    if (!player.bag.length) list.insertAdjacentHTML('beforeend', '<p class="sub2">Nothing in the backpack to sell. (Worn gear has to be taken off first.)</p>');
  }
  list.scrollTop = top;
  const btn = (txt, fn, ok = true) => { const b = document.createElement('button'); b.className = 'pbtn'; b.textContent = txt; b.disabled = !ok; b.addEventListener('click', fn); (btn.to || info).appendChild(b); };
  if (shopTab === 'sell' && player.bag.length) { // tick as many as you like, and sell them together
    const all = [...shopSel].filter((i) => player.bag[i]), sum = all.reduce((n, i) => n + sellPrice(GEAR[player.bag[i]]), 0), bar = document.createElement('div'); bar.className = 'btnrow sellbar'; info.appendChild(bar); btn.to = bar;
    btn(all.length ? `Sell ${all.length} for ${sum}` : 'Sell', () => { const gone = new Set(all); player.bag = player.bag.filter((_, i) => !gone.has(i)); player.cookies += sum; shopSel.clear(); shopPick = null; sfx('coin'); save(); renderShop(); }, all.length > 0);
    btn('Select all', () => { shopSel = new Set(player.bag.map((_, i) => i)); renderShop(); }, all.length < player.bag.length); btn('Clear', () => { shopSel.clear(); renderShop(); }, all.length > 0); btn.to = null;
  }
  if (!shopPick) { info.insertAdjacentHTML('beforeend', `<p class="sub2">${shopTab === 'sell' ? 'Tick everything you want to sell.' : 'Pick something to see more.'}</p>`); return; }
  const note = (t) => { const p = document.createElement('p'); p.className = 'sub2'; p.textContent = t; info.appendChild(p); };
  if (shopPick.potion) {
    info.innerHTML = `<h3>Healing Potion</h3><p>${ITEMS.potion.desc}</p><p>You have ${player.inv.potion || 0}.</p>`;
    btn(`Buy for ${POTION_PRICE}`, () => { if (player.cookies < POTION_PRICE) return; player.cookies -= POTION_PRICE; player.inv.potion = (player.inv.potion || 0) + 1; sfx('coin'); save(); renderShop(); }, player.cookies >= POTION_PRICE);
    return;
  }
  if (shopPick.pack) {
    const n = player.packs || 0, price = PACK_PRICES[n]; info.innerHTML = `<h3>Bigger Backpack</h3><p>Room for ${PACK_STEP} more things: ${bagMax()} now, ${bagMax() + PACK_STEP} with this one. It is yours for good.</p>`;
    btn(`Buy for ${price}`, () => { if (player.cookies < price) return; player.cookies -= price; player.packs = n + 1; sfx('coin'); sfx('level', 0.7); shopPick = null; save(); renderShop(); ui.banner(`Your backpack holds ${bagMax()} now`); }, player.cookies >= price);
    if (player.cookies < price) note(`You need ${price - player.cookies} more cookies.`); return;
  }
  const g = GEAR[shopPick.id];
  { const d = document.createElement('div'); d.innerHTML = describeGear(g, 'bag'); info.appendChild(d); }
  if (shopPick.sell) { /* (the buttons are at the top) */
  } else {
    const price = priceOf(g), full = bagFull();
    btn(`Buy for ${price}`, () => {
      if (player.cookies < price || bagFull()) return;
      player.cookies -= price; player.bag.push(g.id); player.shop.items.splice(shopPick.i, 1);
      sfx('coin'); sfx('pickup'); shopPick = null; save(); renderShop();
      ui.banner(`Bought: ${g.name}. Wear it from the inventory (${input.touchMode ? 'the bag button' : shortKey('inv')}).`);
    }, player.cookies >= price && !full);
    if (player.cookies < price) note(`You need ${price - player.cookies} more cookies.`);
    if (full) note('Your backpack is full.');
  }
}
for (const b of document.querySelectorAll('[data-shop]')) b.addEventListener('click', () => { if (shopTab === 'trade' && b.dataset.shop !== 'trade') trade.off(); const was = shopTab; shopTab = b.dataset.shop; shopPick = null; shopSel.clear(); if (shopTab === 'trade' && was !== 'trade') trade.on(); renderShop(); });
$('shopClose').addEventListener('click', () => showOverlay('shop', false));
function packIcon() { const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'), r = (x, y, w, h, q) => { g.fillStyle = q; g.fillRect(x, y, w, h); }; r(3, 3, 10, 12, '#1a1218'); r(5, 1, 6, 3, '#1a1218'); r(6, 2, 4, 1, '#8a6a44'); r(4, 4, 8, 10, '#8a5a34'); r(4, 4, 8, 4, '#a8744a'); r(5, 9, 6, 4, '#6a4226'); r(7, 7, 2, 3, '#f0c94e'); r(1, 6, 2, 6, '#1a1218'); r(13, 6, 2, 6, '#1a1218'); return c; }

let confirmCb = null;
function confirmBox(text, yes) { $('confirmText').textContent = text; confirmCb = yes; showOverlay('confirm', true); $('confirmNo').focus(); }
$('confirmYes').addEventListener('click', () => { showOverlay('confirm', false); const f = confirmCb; confirmCb = null; f && f(); });
$('confirmNo').addEventListener('click', () => { showOverlay('confirm', false); confirmCb = null; });

/* ---------------------------------------------------------------- Chat */
// A speech bubble over the hero's head (other players see it in multiplayer).
const chat = new Chat({
  onSay: (text) => { player.bubble = { text, t: 6 }; if (game.pvp) { chat.add(text, 'say', game.pvp.name); game.pvp.say(text); return; } chat.add(text, 'say', mp && mp.net.active ? mp.name : 'Santa'); if (mp) mp.say(text); },
});
// on phones the keyboard only opens if focus happens inside the tap itself
$('chatBtn').addEventListener('click', () => { if (game.state !== 'play') return; chat.show(); chat.input.focus(); });
const BOSS_IDS = ['phone', 'mirror', 'laptop', 'sportscar', 'chocolate', 'money'];
const SECRET_IDS = ['yeti', 'snowman'];

// Esc / M / I, in priority order: the top-most screen handles the key
function handleMenuKeys() {
  if (input.capture) return;
  if (chat.open) return;
  if (game.state === 'play' && !dialog.open && !overlays.pause && !overlays.options && !overlays.map && !overlays.inv && !menu.open && input.pressed('chat')) {
    chat.show();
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
  if (game.state === 'play' && !dialog.open && !Object.values(overlays).some(Boolean) && !menu.open) { if (input.pressed('zoomOut')) setZoom(settings.zoom + 1); if (input.pressed('zoomIn')) setZoom(settings.zoom - 1); }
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
  const xp = first ? Math.max(e.T.xp, player.xpNeeded() - player.xp) : Math.max(1, Math.round((e.xpValue ?? e.T.xp) * (e.xpMul || 1) * XP_RATE * (e.enc ? world.xpMul || 1 : 1) * (player.has('starlight') ? 1.1 : 1)));
  player.addXp(xp, (lvl) => {
    ui.banner(slotsAt(lvl) > slotsAt(lvl - 1) ? `Level ${lvl}!  A new ability slot opens` : `Level ${lvl}!  +${POINTS_PER_LEVEL} ability points`);
    sfx('level');
    combat.ring(player.x, player.y - 10, 40, '#ffe066', '#ffffff');
    refreshSkillUi();
  });
  killPerks(e);
  if (e.boss) { onBossDefeated(e); return; }
  if ((game.place === 'valley' || game.place === 'deep' || game.place === 'den') && !e.minion && Math.random() < (e.T.big ? 0.28 : 0.06)) combat.pickups.push({ kind: 'gift', x: e.x, y: e.y + 4, z: 14, vz: 90, t: 0 });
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
    if (mp && mp.isGuest()) dialog.show(['The great door stands open, and two lights burn a long way in. They wait for the host of this world.']);
    else { if (mp) mp.caveOpened(); enterCave(); }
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
// from one place of the story to another. Every way in and out comes through here
function moveTo(place, at, dir = 'down') {
  combat.clearAll(); combat.pickups = []; liveCaches.clear();
  for (const w of [overworld, world]) { for (const enc of w.encounters) enc.spawned = false; w.setArena(null); }
  if (game.place === 'valley') game.cp2 = game.checkpoint; if (game.place === 'deep') game.cp3 = game.checkpoint;
  if (!game.place) game.homeCp = game.checkpoint;
  if (place === 'cave' && !cave) cave = buildCave();
  world = combat.world = place === 'cave' ? cave : place === 'hall' ? p2.hall() : place === 'valley' ? p2.valley() : place === 'deep' ? p2.deep() : place === 'room' ? p2.room() : place === 'den' ? p2.den() : overworld;
  game.place = place; game.inCave = place === 'cave';
  game.krampus = null; game.finale = null; game.bossFight = null; game.zone = null; game.look = game.far = null; game.haven = null; game.justFought = null; game.recall = false; $('bossbar').classList.remove('on');
  player.x = at.x; player.y = at.y; player.vx = player.vy = 0; player.dir = dir; player.invuln = Math.max(player.invuln > 1e6 ? 0 : player.invuln, 1.5);
  for (const f of combat.sentries) { f.x = player.x + 20; f.y = player.y + 6; }
  if (place === 'valley' || place === 'deep' || place === 'den') game.checkpoint = { x: Math.round(at.x), y: Math.round(at.y) }; else if (place !== 'hall' && place !== 'room') game.checkpoint = place === 'cave' ? { ...doorSpot } : { x: Math.round(at.x), y: Math.round(at.y) };
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2 - (place === 'cave' ? 60 : 0); game.fadeA = 1;
}
// the party is somewhere else already: go and stand with them
function goPlace(place) {
  if (place === game.place) return;
  if (cine) endCine();
  if (game.scene) afterEnd();
  if (place === 'cave') enterCave(); else if (place) p2.enter(place); else moveTo('', doorSpot);
}
function goRemote(what) {
  if (cine) endCine(); // (whatever the scene led to still happens: a slow reader loses nothing)
  if (game.scene) afterEnd();
  dialog.open = false; $('dialog').classList.remove('on');
  p2.go(what);
}
function enterCave() {
  if (!cave) cave = buildCave();
  moveTo('cave', cave.start, 'up');
  cave.door.state = 'open'; cave.door.grow = 0;
  cave.choice = !!game.flags.won; // (once the story here is over he is not simply waiting: whoever comes in chooses)
  if (game.flags.won) return;
  spawnKrampus();
  game.finale = { stage: 'approach', again: false };
}
// the red light in the floor: what the ice remembers of him stands up again
function rematch() {
  if (!game.inCave) enterCave();
  cave.choice = false; player.invuln = 2.5; spawnKrampus();
  game.finale = { stage: 'approach2', again: true };
}
function spawnKrampus() {
  const { c: cor, party: p0 } = foeScale();
  const party = { ...p0, bossHp: p0.bossHp * cor.catchUp.hp, bossDmg: p0.bossDmg * cor.catchUp.dmg };
  const rage = bossRage(6, true);
  const k = new Krampus({
    id: 'krampus', x: cave.pile.x + 4, y: cave.pile.y + 30, hp: Math.round(17000 * rage.hp * party.bossHp), dmg: Math.round(66 * rage.dmg * party.bossDmg), xp: 0, rage, party,
    art: art.boss, world: cave, arena: { x: cave.CX, y: cave.CY, r: 330 }, color3: '210,40,60',
  });
  k.holdingLetter = !game.flags.won; k.dir = 'left'; // (after the ending there is no letter left to hold: only the shadow)
  combat.enemies.push(k);
  game.krampus = k;
}
function krampusIntro() {
  const again = game.finale.stage === 'approach2';
  game.finale.stage = 'intro';
  if (game.finale.again) { sfx('roar', 1.4); combat.shake(10); ui.banner('The shadow stands up'); startKrampusFight(); return; }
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
// Krampus is never killed: when his strength runs out, Santa binds him. Once the story is over, what is fought here is
// only the shadow the ice remembers, and it goes out like a lamp.
function krampusDown() {
  const k = game.krampus, again = !!game.finale?.again;
  if (mp) mp.krampusBound();
  if (player.dead) { player.dead = false; player.hp = player.maxHp; game.state = 'play'; $('death').classList.remove('on'); } // (a friend finished the fight: nobody misses the end)
  game.bossFight = null;
  $('bossbar').classList.remove('on');
  combat.proj = []; combat.groundFx = []; combat.timers = []; k.waves = [];
  combat.enemies = combat.enemies.filter((e) => e === k && !again);
  player.invuln = 1e9;
  player.vx = player.vy = 0;
  k.ribbon = 0; k.flash = 0; k.lift = 0; k.lift3 = 0;
  sfx('boom', 1.5); sfx('freeze', 1.5); combat.shake(10); combat.flash(0.6, '255,230,150');
  if (again) combat.burst(k.x, k.y - 34, ['#1d1820', '#2a2040', '#ff5a3c', '#ffd98a'], 90, 170, -20, 1.6); else document.body.classList.add('cine');
  krampusHoard(k, again);
  game.finale = { stage: 'end', t: 0, started: false, again };
}
// what he leaves behind: always one of the pieces only he has, something else fine, cookies, potions and two ability points
function krampusHoard(k, again) {
  const mine = [...player.bag, ...Object.values(player.gear).filter(Boolean)], y = k.y + 14;
  combat.dropItem(k.x - 26, y, rollItem(7, 7, Math.random, null, { krampus: true, not: mine }));
  combat.dropItem(k.x + 26, y, rollItem(again ? 6 : 5, again ? 7 : 6, Math.random, null, { not: mine }));
  for (let i = 0; i < 3; i++) combat.pickups.push({ kind: 'potion', x: k.x - 20 + i * 20, y: y + 10, z: 20, vz: 110 + i * 20, t: 0 });
  for (let i = 0; i < 50; i++) { const a = (i / 50) * Math.PI * 2; combat.pickups.push({ x: k.x + Math.cos(a) * 58, y: k.y + 12 + Math.sin(a) * 26, z: 14, vz: 70 + (i % 5) * 25, t: 0 }); }
  bossPoints('Krampus is beaten!');
}
// every boss that falls is worth two ability points, whoever landed the blow
const BOSS_POINTS = 2;
function bossPoints(what) { player.points += BOSS_POINTS; refreshSkillUi(); ui.banner(`${what}  +${BOSS_POINTS} ability points`); sfx('level', 0.8); }
// everything lying about comes to the hero (before a scene, or before going home). Prizes always find room in the bag
function gather() {
  for (const q of combat.pickups) {
    if (q.taken || q.kind === 'key') continue;
    q.taken = true;
    if (q.kind === 'item') { player.bag.push(q.id); chat.add(`Found ${GEAR[q.id].name}.`, 'sys'); }
    else if (q.kind === 'potion') player.inv.potion = (player.inv.potion || 0) + 1;
    else if (q.kind === 'star') player.points++;
    else if (q.kind === 'gift') player.inv.gift = Math.min(GIFT_MOST, (player.inv.gift || 0) + 1);
    else player.cookies = (player.cookies || 0) + 1;
  }
  combat.pickups = combat.pickups.filter((q) => !q.taken);
}
function finishGame() {
  game.flags.won = true;
  game.flags.felled = { ...(game.flags.felled || {}), krampus: Date.now() };
  profile.krampus = true; saveProfile();
  game.checkpoint = { ...doorSpot };
  save();
  game.finale.stage = 'credits';
  setScene('end');
}
// after the end card: still in the cave, with the way on (and the way back) lit in the floor
function afterEnd() {
  setScene(null); game.finale = null; game.krampus = null; game.fadeA = 1; player.invuln = 2; player.hp = player.maxHp; combat.enemies = [];
  document.body.classList.remove('cine'); cave.door.state = 'open'; cave.door.grow = 0; cave.choice = true;
  player.x = cave.CX; player.y = cave.CY + 150; player.dir = 'up'; player.vx = player.vy = 0; game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2;
}
// back out into the snow
function leaveCave() {
  gather(); moveTo('', doorSpot); player.invuln = 3; offerRecall(); save();
}
// the shadow has gone out again: the lights come back
function shadowDown() {
  gather(); game.flags.felled = { ...(game.flags.felled || {}), krampus: Date.now() };
  combat.enemies = []; game.krampus = null; game.finale = null; player.invuln = 2; cave.door.state = 'open'; cave.door.grow = 0; cave.choice = true; save();
}
function updateFinale(dt) {
  const f = game.finale, k = game.krampus;
  if (!f || !k) return;
  if ((f.stage === 'approach' || f.stage === 'approach2') && !dialog.open && Math.hypot(player.x - k.x, player.y - k.y) < 190) krampusIntro();
  if (cave.door.state === 'closed') cave.door.grow = Math.min(1, cave.door.grow + dt * 1.5);
  if (f.stage !== 'end' && f.stage !== 'credits') return;
  f.t += dt;
  k.ribbon = Math.min(1, (k.ribbon || 0) + dt / 1.8);
  if (f.stage === 'end' && !f.started) {
    if (!f.again && Math.random() < dt * 10) combat.parts.push({ x: k.x + (Math.random() - 0.5) * 50, y: k.y - Math.random() * 40, vx: 0, vy: -20, life: 0.8, max: 0.8, c: '#f0c94e', size: 1, grav: -10 });
    // his hoard slides over the ice to the hero
    if (f.t > 1) for (const q of combat.pickups) { const d = Math.hypot(q.x - player.x, q.y - player.y); if (d > 4) { const v = Math.min(d, 260 * dt); q.x += ((player.x - q.x) / d) * v; q.y += ((player.y - q.y) / d) * v; } }
    if (f.t > 4) { f.started = true; if (f.again) { shadowDown(); return; } gather(); playCine(new EndingScene(art), finishGame); }
  }
  if (f.stage === 'credits' && game.scene && game.scene.t > 5.5 && (input.pressed('start') || input.pressed('attack') || input.anyTap)) afterEnd();
}

// with foes on your heels there is no time to sit down, but the fire is still yours to come back to
function claimFire() {
  game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  save(); sfx('coin'); ui.banner('Respawn set at this fire');
}
function rest(it) {
  player.hp = player.maxHp;
  restockShop(); // Tinsel has new things in
  const sack = p2.rested();
  game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  if (!combat.enemies.some(isFighting)) resetEncounters(); // (a friend may be fighting somewhere else)
  save();
  dialog.show(it.text.slice(0, 1).concat([`${HeroName()} rests by the fire. Health restored. Progress saved.${sack ? ' The sack is full again.' : ''}`]));
}

// Clears the elves currently on screen (they reappear, at home, the next time Santa comes near).
// Defeated elves stay defeated: only the 2-minute timer brings them back.
function resetEncounters() {
  combat.clearAll();
  for (const enc of world.encounters) enc.spawned = false;
}

const isFighting = (e) => !e.dead && !e.object && e.state !== 'idle' && e.state !== 'return';
const RESPAWN_SECONDS = 120;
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
    const quiet = roadQuiet(bossOfRoad(enc)); if (quiet) { if (enc.spawned) sweepGroup(enc); enc.hush = true; continue; }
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
    // the road is theirs again: all of them are back, but nobody appears in front of anyone's nose
    if (enc.hush) { if ((guest ? d : dAll) < Math.max(560, VW / 2 + 150)) continue; enc.hush = false; if (!guest) { enc.dead = []; enc.deadAt = []; } }
    const allDead = enc.dead && enc.dead.length && enc.members.every((_, i) => enc.dead[i]);
    // the host keeps foes awake near any player, so it always knows about the fights its friends are in
    const dNear = guest ? d : dAll;
    if (!enc.spawned && dNear < Math.max(520, VW / 2 + 110) && !allDead && !game.bossFight) combat.spawnEncounter(enc, scale, party);
    else if (enc.spawned && dNear > Math.max(900, VW / 2 + 480) && !combat.enemies.some((e) => e.enc === enc && e.state !== 'idle')) combat.despawn(enc);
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
// A boss that has fallen comes back after a while (by the clock, so also while nobody plays). It is as strong as the
// world is by then; its key stays with whoever has it, and it carries finer things than the first time.
const BACK = 5 * 60000;
const bossBack = (id) => Date.now() - (game.flags.felled?.[id] || 0) > BACK;
// beaten before: not until its key has been taken, and not until its time has passed
const stillDown = (id) => !!game.flags.defeated?.[id] && ((BOSS_IDS.includes(id) && !game.flags.beat?.[id]) || !bossBack(id));
/* A boss's road is empty while somebody is fighting it, for a while after a fight that was lost (so that the way back is
   clear), and from the moment it falls until it is ready to come back. enc.road says which road a group lives on;
   in Part Two the loop that leads back from a brother counts as his too. */
const ROAD_OF = { farm: 'clod', rim: 'gawk', soot: 'meathook', a: 'sniffer', a2: 'sniffer', b: 'slammer', b2: 'slammer', c: 'candle', c2: 'candle', d: 'gryla' };
const bossOfRoad = (enc) => ROAD_OF[enc.road] || enc.road;
const TRY_AGAIN = 5 * 60000, ALL_BOSSES = new Set([...BOSS_IDS, ...SECRET_IDS, ...P2_BOSSES]);
function roadQuiet(id) {
  if (!id || !ALL_BOSSES.has(id)) return false;
  if (game.bossFight?.zone.id === id || stillDown(id)) return true;
  const t = game.flags.fought?.[id] || 0; return Date.now() - t < TRY_AGAIN;
}
const noteFight = (id) => { if (ALL_BOSSES.has(id)) game.flags.fought = { ...(game.flags.fought || {}), [id]: Date.now() }; };
// whoever is still about on that road goes up in a puff of snow (no reward: nobody fought them)
function sweepGroup(enc) {
  for (const e of combat.enemies) if (e.enc === enc && !e.dead && Math.abs(e.x - player.x) < VW / 2 + 40 && Math.abs(e.y - player.y) < VH / 2 + 60) combat.burst(e.x, e.y - 10, ['#ffffff', '#cfe6f6', '#9ab4d8'], 14, 60);
  combat.despawn(enc);
}
const sweepRoad = (id) => { for (const enc of world.encounters) if (enc.spawned && bossOfRoad(enc) === id) sweepGroup(enc); };
const waiting = new Set(); // beaten bosses who haven't come back yet, to say so when they do
let tBack = 0;
function tellBack() {
  for (const id of p2.here() ? P2_BOSSES : [...BOSS_IDS, ...SECRET_IDS]) {
    if (!game.flags.defeated?.[id]) continue;
    if (!bossBack(id)) waiting.add(id); else if (waiting.delete(id)) chat.add(`${BOSS_INFO[id].name} has come back.`, 'sys');
  }
}
function manageBoss() {
  // a friend's fight is already on: walking into the arena seals Santa in with them
  const bf = game.bossFight;
  if (bf && !bf.here && !game.inCave && bf.zone.r && Math.hypot(player.x - bf.zone.x, (player.y - bf.zone.y) * 1.25) < bf.zone.r * 0.55) {
    bf.here = true; world.setArena({ x: bf.zone.x, y: bf.zone.y, r: bf.zone.r * 0.9 }); sfx('roar');
  }
  if (!game.flags.sawDoor || game.state !== 'play' || game.bossFight) return;
  for (const z of [...world.dests, ...world.secrets]) {
    if (!z.boss) continue;
    const d = Math.hypot(player.x - z.x, (player.y - z.y) * 1.25);
    if (game.justFought === z.id && d > z.r * 1.1) game.justFought = null; // (it never comes back on top of whoever beat it: they must leave first)
    if (d > z.r * 0.55 || game.justFought === z.id) continue;
    if (stillDown(z.id)) continue;
    startBoss(z); return;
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
  const again = !!game.flags.defeated?.[z.id]; game.recall = false;
  game.bossFight = { zone: z, boss, here, again }; noteFight(z.id); sweepRoad(z.id);
  $('bossName').textContent = BOSS_INFO[z.id].name;
  $('bossbar').classList.add('on');
  if (here && again) { ui.banner(`${BOSS_INFO[z.id].name} has come back`); sfx('roar'); }
  else if (here) { dialog.show([BOSS_INFO[z.id].intro]); sfx('roar'); }
  else ui.banner(`${BOSS_INFO[z.id].name} has awoken!`);
  if (!remote && mp) mp.bossStarted(z.id);
}
function endBossFight() {
  if (game.bossFight && !game.bossFight.boss.dead) noteFight(game.bossFight.zone.id);
  world.setArena(null);
  game.bossFight = null;
  $('bossbar').classList.remove('on');
}
function onBossDefeated(boss) {
  const z = game.bossFight?.zone, again = !!game.bossFight?.again;
  const id = z ? z.id : boss.id;
  endBossFight();
  game.flags.defeated = { ...(game.flags.defeated || {}), [id]: true };
  game.flags.felled = { ...(game.flags.felled || {}), [id]: Date.now() };
  game.justFought = id; offerRecall(); sweepRoad(id); if (game.flags.fought) delete game.flags.fought[id];
  save();
  if (p2.isBoss(id)) {
    combat.dropItem(boss.x + 30, boss.y + 10, rollItem(5, 7, Math.random, null, { not: [...player.bag, ...Object.values(player.gear).filter(Boolean)] })); if (!again) combat.dropItem(boss.x - 30, boss.y + 10, rollItem(5, 6));
    bossPoints(`${boss.T.name} is defeated!`); game.victoryT = 4.5; p2.fell(id, boss, again); save(); return;
  }
  if (SECRET_IDS.includes(id)) { onSecretDefeated(id, boss, again); return; }
  // (a friend helping in somebody else's world may still be owed this one's reward)
  if (!again || !player.rewarded?.[id]) dropKey(id, boss.x, boss.y + 6);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i - 1) * 0.9;
    combat.pickups.push({ kind: 'potion', x: boss.x + Math.cos(a + Math.PI) * -34, y: boss.y + 14 + Math.sin(a) * -10, z: 20, vz: 110 + i * 20, t: 0 });
  }
  // a guardian's hoard: a fine piece of gear and a heap of cookies
  combat.dropItem(boss.x + 30, boss.y + 10, again ? rollItem(5, game.flags.won ? 7 : 6) : rollItem(game.keys >= 2 ? 4 : 3, 5));
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; combat.pickups.push({ x: boss.x + Math.cos(a) * 40, y: boss.y + 12 + Math.sin(a) * 18, z: 14, vz: 70 + (i % 4) * 25, t: 0 }); }
  bossPoints(`${boss.T.name} is defeated!`);
  game.victoryT = 4.5;
  save();
  combat.enemies = combat.enemies.filter((e) => e.boss || !e.enc || (e.enc.spawned = false));
  if (again) return;
  // the world grows more corrupted: every foe is re-tuned for the next chapter
  const t = guardiansBeaten();
  if (t < 6) setTimeout(() => ui.banner(`The corruption spreads... (${t} of 6) Foes grow stronger${t >= 1 ? ', and some are corrupted elites' : ''}.`), 4200);
  // Santa's parting words to the guardian
  if (BOSS_INFO[id]?.outro) setTimeout(() => { if (!dialog.open) dialog.show([{ who: 'Santa', text: BOSS_INFO[id].outro }]); }, 900);
}
// the secret bosses: no key (they are not Krampus' doing), but a one-of-a-kind treasure, and a new hero
const SECRET_LOOT = { yeti: 'yetimantle', snowman: 'coaltophat' };
function onSecretDefeated(id, boss, again) {
  player.rewarded = player.rewarded || {};
  if (!player.rewarded[id]) { player.rewarded[id] = true; combat.dropItem(boss.x, boss.y + 16, SECRET_LOOT[id]); }
  else combat.dropItem(boss.x, boss.y + 16, rollItem(5, game.flags.won ? 7 : 6));
  for (let i = 0; i < 3; i++) combat.pickups.push({ kind: 'potion', x: boss.x - 30 + i * 30, y: boss.y + 30, z: 20, vz: 110 + i * 20, t: 0 });
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; combat.pickups.push({ x: boss.x + Math.cos(a) * 46, y: boss.y + 12 + Math.sin(a) * 20, z: 14, vz: 70 + (i % 4) * 25, t: 0 }); }
  const fresh = !profile[id];
  profile[id] = true; saveProfile();
  bossPoints(`${boss.T.name} is defeated!`);
  game.victoryT = 4.5;
  save();
  if (again) return;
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

// After a boss, one step back to the clearing. Whatever still lies on the snow comes along.
// (it is an offer for just afterwards: it fades once the hero has walked away from the place, or after a minute)
const offerRecall = () => { game.recall = { x: player.x, y: player.y, t: 0 }; };
const canRecall = () => !!game.recall && !indoors() && game.state === 'play' && !game.bossFight && !game.inCave && !game.pvp && !game.scene && !dialog.open && !player.dead && !combat.pickups.some((k) => k.kind === 'key');
function recall() {
  if (!canRecall()) return;
  gather(); game.recall = false; game.justFought = null;
  const h = world.hub;
  player.x = h.x + 46; player.y = h.y + 70; player.vx = player.vy = 0; player.dir = 'down';
  for (const f of combat.sentries) { f.x = player.x + 20; f.y = player.y + 6; }
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2; game.fadeA = 1;
  storyMap().reveal(player.x, player.y, 320); sfx('magic', 1); combat.fx.blast(player.x, player.y, 36, { c: '#bfe0ee', hi: '#ffffff', deep: '#12365a', x: ['#ffffff', '#bfe0ee', '#ffd36b'] }, 0.6, 1);
  save();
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
  if (game.inCave || indoors()) { player.dead = false; player.hp = player.maxHp; if (!game.checkpoint) game.checkpoint = { ...doorSpot }; save(); return; }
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
  if (game.inCave && !cave.choice) return;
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
  const own = p2.song(); if (own) return own;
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

// a look at something far away: the picture goes dark, opens there, goes dark again, and comes back. { t, T, x, y, done }
function updateView(dt) {
  const v = game.far; if (!v) return;
  if (v.t === 0 && (dialog.open || cine || game.scene)) return;
  if (v.t === 0) $('banner').classList.remove('on');
  v.t += dt; player.invuln = Math.max(player.invuln, 0.6); player.vx = player.vy = 0;
  if (v.t < 0.45) for (let i = 0; i < 3; i++) world.prefetch(v.x - VW / 2, v.y - VH / 2, VW, VH);
  if (v.t >= v.T) { game.far = null; const p = player; game.cam.x = p.x - VW / 2; game.cam.y = p.y - VH / 2; if (v.done) v.done(); }
}
const viewing = () => !!game.far && game.far.t > 0.45 && game.far.t < game.far.T - 0.45;
const viewDark = () => { const v = game.far; if (!v || !v.t) return 0; const e = Math.min(Math.abs(v.t - 0.45), Math.abs(v.t - (v.T - 0.45))); return Math.max(0, 1 - e / 0.4); };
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
  if (overlays.map) { if (game.pvp && !lobbyMap()) showOverlay('map', false); else drawMap(); }
  if (game.paused) { updateHudDom(); return; }
  game.playT = (game.playT || 0) + dt;
  if (!game.inCave && !game.pvp && !indoors() && Math.floor(game.t * 5) !== Math.floor((game.t - dt) * 5)) storyMap().reveal(player.x, player.y, 320);

  // the mouse aims attacks at the cursor while clicking or holding
  const m = input.click || (input.mouseDown && !input.touchMode ? input.mouse : null);
  input.aimAt = m ? { x: game.view.x + (m.x / innerWidth) * VW, y: game.view.y + (m.y / innerHeight) * VH } : null;

  if (combat.stopT > 0) { combat.stopT -= dt; dt *= 0.12; } // a heavy blow lands
  if (menu.open && game.multiplayer && player.hp < menu.hp0 - 1) menu.close(); // hurt while choosing: back to the fight
  // a controller aims with its right stick: how far it is pushed is how far away
  if (input.padOn && !input.padMenu && input.pad.R.m > 0.15 && !m) { const R = input.pad.R, a = Math.atan2(R.y, R.x), d = 40 + R.m * 130; input.aimAt = { x: player.x + Math.cos(a) * d, y: player.y - 14 + Math.sin(a) * d }; }
  updateView(dt); turnTorch(dt);
  const busy = dialog.open || !!(game.far && game.far.t) || game.finale?.stage === 'credits' || !!game.scene;
  const talking = dialog.open; // the press that closes a message must not open it again
  if (dialog.open) dialog.update(dt);
  const pvp = game.pvp; if (pvp) pvp.before(dt);
  LOOT.path = game.multiplayer && !pvp ? null : player.path; // alone, everything found or sold is something this hero can use
  if (!pvp && !game.place) wilds.update(dt, player.x, player.y, [player, ...(mp ? [...mp.remotes.values()].map((r) => r.pl) : []), ...combat.enemies.filter((e) => !e.object && isFighting(e))]);
  player.update(dt, input, world, busy || !!pvp?.frozen(), combat);
  if (player.itemMsg) { ui.banner(player.itemMsg); player.itemMsg = null; }
  if (player.lastBlocked) {
    player.lastBlocked = null;
    const how = input.touchMode ? 'tap i' : 'press ' + shortKey('menu');
    ui.banner(player.level < 2 ? 'Reach level 2 to unlock abilities' : !player.path ? `Choose an ability path (${how})` : `Nothing is in that slot yet (${how})`);
  }
  if (!busy || pvp || game.far) {
    if (!game.inCave && game.place !== 'hall' && game.place !== 'room' && !pvp) { manageEncounters(); manageBoss(); manageCaches(); }
    combat.update(dt, player);
    for (const ev of combat.events) {
      if (ev.type === 'kill') { if (pvp) { killPerks(ev.e); pvp.onKill(ev.e); } else onKill(ev.e); }
      else if (ev.type === 'key') onKey(ev.id);
      else if (ev.type === 'krampusDown') { if (pvp) pvp.krampusDown(); else krampusDown(); }
      else if (ev.type === 'cache') { game.flags.broken = game.flags.broken || {}; game.flags.broken[ev.id] = true; ui.banner('The cache breaks open!'); save(); }
      else if (ev.type === 'full') { ui.banner('Your backpack is full!'); chat.add(`Your backpack is full: ${GEAR[ev.id].name} stays on the ground. Sell, wear or drop something first.`, 'sys'); sfx('beep', 0.6); }
      else if (ev.type === 'gear') {
        const g = GEAR[ev.id];
        { player.bag.push(ev.id); sfx('pickup'); ui.banner(`Found: ${g.name} (${RARITY[g.tier].name})`); chat.add(`Found ${g.name}.`, 'sys'); save(); }
      }
      else if (ev.type === 'point') { player.points++; refreshSkillUi(); ui.banner(`+1 ability point  (${player.points} to spend)`); save(); }
      else if (ev.type === 'item') { player.inv[ev.id] = Math.min(ev.id === 'gift' ? GIFT_MOST : 1e6, (player.inv[ev.id] || 0) + 1); ui.banner(`+1 ${ITEMS[ev.id].name}  (${player.inv[ev.id]})`); save(); }

    }
    combat.events.length = 0;
  }
  if (pvp) pvp.after(dt);
  if (game.inCave) updateFinale(dt);
  if (!pvp) p2.update(dt);
  if (cave?.choice) for (const q of cave.sigils) q.hot = Math.hypot(player.x - q.x, player.y - q.y) < 44;
  if (game.scene) game.scene.t += dt;
  if (game.scene?.kind === 'end2' && game.scene.t > 5.5 && (input.pressed('start') || input.pressed('attack') || input.anyTap)) { setScene(null); p2.afterEnd(); return; }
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
        if (game.flags.won) { game.krampus = null; game.finale = null; combat.enemies = []; cave.choice = true; } // (back to the two lights)
        else { spawnKrampus(); game.finale = { stage: 'approach2', again: false }; }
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
  if (viewing()) { game.cam.x = game.far.x - VW / 2; game.cam.y = game.far.y - VH / 2; fx = game.far.x; fy = game.far.y; }
  else if (game.look) { fx = game.look.x; fy = game.look.y; if ((game.look.t -= dt) <= 0 && !dialog.open) game.look = null; }
  if (world.still && !viewing()) { fx += (world.still[0] - fx) * 0.86; fy += (world.still[1] - fy) * 0.8; } // (a small room is looked at whole)
  if (focus && !focus.dead) {
    fx += clamp((focus.x - player.x) * 0.4, -VW * 0.3, VW * 0.3);
    fy += focus.tall ? clamp((focus.y - focus.tall - player.y) * 0.56, -VH * 0.36, VH * 0.3) : clamp((focus.y - 30 - player.y) * 0.4, -VH * 0.28, VH * 0.28);
  }
  const k2 = game.far && game.far.t > 0.45 ? 1 : game.look || game.lookT > 0 ? Math.min(1, dt * 1.6) : k; game.lookT = game.look ? 1.4 : Math.max(0, (game.lookT || 0) - dt); // (a slow look at something far off, and back)
  game.cam.x += (fx - VW / 2 - game.cam.x) * k2;
  game.cam.y += (fy - VH / 2 - game.cam.y) * k2;
  // music follows the action
  game.victoryT = Math.max(0, (game.victoryT || 0) - dt);
  const sk = game.scene?.kind;
  if (sk) music(sk === 'end2' ? 'home' : 'peter', 1);
  else if (bf && bf.krampus) music(bf.phase >= 4 && !(bf.phase === 5 && bf.pending3) ? 'krampus3' : bf.phase >= 2 ? 'krampus2' : 'krampus');
  else if (game.inCave) music('lair', 1.5);
  else if (bf && !bf.dead) { const l = bf.songs || ['boss', 'boss2', 'boss3']; music(l[Math.min(l.length, bf.phase) - 1 - (bf.pending3 ? 1 : 0)]); }
  else if (pvp) music(...pvp.song());
  else if (game.victoryT > 0) music('victory');
  else music(regionSong(dt), 1.5);

  const z = world.zoneAt(player.x, player.y);
  if (z && z !== game.zone) ui.banner(z.name);
  if (z) game.zone = z;
  if (ui.bannerT > 0 && (ui.bannerT -= dt) <= 0) $('banner').classList.remove('on');

  let near = null;
  if (!dialog.open && !player.dead && !pvp?.inMatch()) for (const it of world.interact) if (Math.hypot(it.x - player.x, it.y - player.y) < it.r && !(it.present && game.flags.presents?.[it.present]) && !it.gone?.()) { near = it; break; }
  const fighting = combat.enemies.some((e) => isFighting(e) && Math.hypot(e.x - player.x, e.y - player.y) < 260);
  ui.prompt(near ? (fighting && near.rest ? (input.touchMode ? 'Tap \u270B to set your respawn here' : `[${shortKey('act')}] Set respawn here`) : input.touchMode ? `Tap \u270B to ${near.label[0].toLowerCase() + near.label.slice(1)}` : `[${shortKey('act')}] ${near.label}`) : '');
  input.actBusy = !!near && !fighting;
  if (near && !dialog.open && !talking && !cine && input.pressed('act')) {
    if (pvp && pvp.act(near)) { /* a sigil, or somebody to talk to */ }
    else if (!pvp && p2.act(near)) { /* a light in the floor, a present to pack, the sleigh */ }
    else if (near.rest) { if (fighting) claimFire(); else rest(near); }
    else if (near.door) onDoor(near);
    else if (near.present) openPresent(near.present);
    else if (near.shop) openShop();
    else if (near.secret) onSecretSpot(near);
    else dialog.show(near.text);
  }
  if ((tBack -= dt) <= 0) { tBack = 1; if (!pvp) tellBack(); }
  if (input.pressed('recall')) recall();
  if (game.recall && !game.bossFight && !game.far && !dialog.open && ((canRecall() && (game.recall.t += dt) > 60) || Math.hypot(player.x - game.recall.x, player.y - game.recall.y) > 420)) game.recall = false;
  if (game.recall && world.hub && !game.inCave && Math.hypot(player.x - world.hub.x, player.y - world.hub.y) < world.hub.r) game.recall = false; // (home already)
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
  ctx.globalAlpha = 1; echo.on = !!(world.torch || world.marks); echo.list.length = 0;
  world.drawGround(ctx, cx, cy, VW, VH);
  if (game.state !== 'title') { if (!game.inCave && !world.torch && !indoors()) player.drawPrints(ctx, cx, cy); combat.drawGround(ctx, cx, cy, game.t); }
  world.prefetch(cx, cy, VW, VH);
  updateSmoke(1 / 60, cx, cy);

  const playing = game.state !== 'title';
  const list = world.visibleProps(cx, cy, VW, VH).map((p) => ({ y: p.flat ? -1e9 + p.y : p.y, p }));
  if (!game.place && !game.pvp) for (const d of wilds.drawables(cx, cy, VW, VH)) list.push(d);
  if (playing) {
    if (!game.pvp?.hidden()) list.push({ y: player.y, who: player });
    if (game.pvp) for (const d of game.pvp.drawables(cx, cy, VW, VH)) list.push(d);
    if (mp) for (const d of mp.drawables()) list.push(d);
    for (const d of combat.drawables()) list.push(d);
    if (p2.here()) for (const d of p2.drawables()) list.push(d);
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
  const outside = !game.inCave && !indoors() && !world.torch;
  if (outside && weather) {
    const wdt = Math.min(0.05, Math.max(0, game.t - lastWeatherT)); lastWeatherT = game.t;
    weather.update(wdt, cx, cy, VW, VH);
  }

  drawLighting(cx, cy);
  if ((world.torch || world.marks) && playing) combat.drawDark(ctx, cx, cy);
  if (outside && weather) weather.draw(ctx, cx, cy, VW, VH, lastLights.map((v) => ({ x: v.x, y: v.y, r: v.r, cold: v.L.cold })), playing ? { x: player.x - cx, y: player.y - 18 - cy, r: 105 } : null);
  // while the night hushes around a spell, whoever cast it stays lit
  if (playing && combat.fx.hushA > 0.12 && !game.scene && !player.dead && !game.pvp?.hidden()) player.draw(ctx, cx, cy, game.t);
  if (playing) combat.drawOver(ctx, cx, cy, game.t);
  if (playing && !game.scene) p2.drawOver(ctx, cx, cy, cave);
  if (game.pvp) { game.pvp.drawStorm(ctx, cx, cy, game.t); game.pvp.drawOver(ctx, cx, cy, game.t); }
  else if (playing && mp && !game.scene) mp.drawOver(ctx, cx, cy);
  if (playing && player.bubble && !game.scene) drawBubble(ctx, player.x - cx, player.y - cy - 40, player.bubble.text, Math.min(1, player.bubble.t * 2));
  if (playing && combat.flashA > 0) { ctx.fillStyle = `rgba(${combat.flashRGB},${combat.flashA})`; ctx.fillRect(0, 0, VW, VH); }
  if (!game.bossFight) drawForeground(cx, cy, playing);
  if (outside && weather) weather.drawNear(ctx, VW, VH);
  if (playing && !game.scene && game.finale?.stage !== 'end') { combat.drawNumbers(ctx, cx, cy); if (game.pvp) game.pvp.drawHud(ctx); else drawHud(); }
  if (game.scene) drawScene();
  { const d = viewDark(); if (d > 0) { ctx.fillStyle = `rgba(4,4,12,${d})`; ctx.fillRect(0, 0, VW, VH); } }
  if (game.fadeA > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, game.fadeA * 1.4)})`; ctx.fillRect(0, 0, VW, VH); }
}

/* ---------------------------------------------------------------- The end card */
function sceneText(text, y, size, color, alpha) {
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `${size}px "Press Start 2P", monospace`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#000000'; ctx.fillText(text, Math.round(VW / 2) + 1, Math.round(y) + 1);
  ctx.fillStyle = color; ctx.fillText(text, Math.round(VW / 2), Math.round(y));
  ctx.globalAlpha = 1;
}
// the end card, after the last scene (cine.js)
function drawScene() {
  const s = game.scene, t = s.t;
  if (s.kind === 'end2') { // and this time it is
    ctx.fillStyle = `rgba(4,6,16,${Math.min(1, t / 2)})`; ctx.fillRect(0, 0, VW, VH); drawSnow(); sceneText('Christmas Lost', VH * 0.3, 16, '#f0c94e', t - 1.5); sceneText('Merry Christmas', VH * 0.45, 8, '#ffffff', t - 3.5); sceneText('The End', VH * 0.58, 8, '#bcd0ec', t - 4.6); sceneText(input.touchMode ? 'Tap to go on' : input.padOn ? `Press ${padName('Pad0')} to go on` : 'Press Enter to go on', VH * 0.82, 8, '#7f8fa8', t > 5.5 ? 0.5 + 0.5 * Math.sin(t * 3) : 0); return;
  }
  if (s.kind === 'end') {
    ctx.fillStyle = `rgba(4,6,16,${Math.min(1, t / 2)})`; ctx.fillRect(0, 0, VW, VH);
    drawSnow();
    sceneText('Christmas Lost', VH * 0.3, 16, '#f0c94e', t - 1.5);
    sceneText('Merry Christmas', VH * 0.45, 8, '#ffffff', t - 3.5);
    sceneText('But the night is not over.', VH * 0.58, 8, '#bcd0ec', t - 4.6);
    sceneText(input.touchMode ? 'Tap to go on' : 'Press Enter to go on', VH * 0.82, 8, '#7f8fa8', t > 5.5 ? 0.5 + 0.5 * Math.sin(t * 3) : 0);
    return;
  }
}

// The light Santa carries under the tree. Where it points, everything can be seen as it is; it stops a little way into the rock.
// a: where it points now (it swings round, it does not jump)
const torch = { a: -Math.PI / 2, on: 1, mx: 0, my: 0, idle: 99 };
const FACE = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const TORCH = { len: 330, half: 0.44 };
function turnTorch(dt) {
  if (!world.torch) return;
  // (it follows the mouse for as long as the mouse is being used, and otherwise the way the hero is going)
  const m = input.touchMode ? null : input.mouse; torch.idle += dt; if (m && (Math.hypot(m.x - torch.mx, m.y - torch.my) > 3 || input.mouseDown)) { torch.mx = m.x; torch.my = m.y; torch.idle = 0; }
  const at = input.aimAt || (m && torch.idle < 7 ? { x: game.view.x + (m.x / innerWidth) * VW, y: game.view.y + (m.y / innerHeight) * VH } : null);
  const mv = Math.hypot(player.vx, player.vy) > 30 && !player.rollT, want = at ? Math.atan2(at.y - (player.y - 14), at.x - player.x) : mv ? Math.atan2(player.vy, player.vx) : FACE[player.dir] ?? torch.a;
  const d = Math.atan2(Math.sin(want - torch.a), Math.cos(want - torch.a)); if (!mv && !at && Math.abs(d) < 0.8) { /* (standing still, it stays where it was) */ } else torch.a += d * Math.min(1, dt * 11);
  const taken = !!game.bossFight?.boss?.beam; torch.on = clamp(torch.on + (taken ? -dt * 4 : dt * 2), 0, 1);
}
// one beam of light, cut out of the dark: a soft edge, a clear middle, and rock that stops it
function castBeam(g, x, y, a, cx, cy, { len, half }, k = 1) {
  const N = 30, W = half * 1.3, reach = [], shut = (world.gates || []).filter((q) => !q.open); for (let i = 0; i <= N; i++) { const q = a - W + (i / N) * W * 2, c = Math.cos(q), s = Math.sin(q); let d = 24; while (d < len && world.isOpen(x + c * d, y + 12 + s * d) && !shut.some((q) => Math.abs(q.x - x - c * d) < 64 && Math.abs(q.y - 8 - y - 12 - s * d) < 12)) d += 15; reach.push(Math.min(len, d + (s < -0.2 ? 58 : 26))); }
  for (const [w, al] of [[1.3, 0.12], [1.24, 0.16], [1.18, 0.2], [1.11, 0.26], [1.04, 0.34], [0.97, 0.5], [0.9, 1]]) {
    const gr = g.createRadialGradient(x - cx, y - cy, 0, x - cx, y - cy, len); gr.addColorStop(0, `rgba(0,0,0,${al * k})`); gr.addColorStop(0.72, `rgba(0,0,0,${al * k})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - cx - Math.cos(a) * 4, y - cy - Math.sin(a) * 4);
    for (let i = 0; i <= N; i++) { const q = a - W + (i / N) * W * 2; if (Math.abs(q - a) > half * w + 0.02) continue; g.lineTo(x - cx + Math.cos(q) * reach[i], y - cy + Math.sin(q) * reach[i]); } g.closePath(); g.fill();
  }
}
const handAt = (x, y, a) => [x + Math.cos(a) * 9, y - 13 + Math.sin(a) * 5];
function drawTorches(g, cx, cy) {
  if (!world.torch) return; if (torch.on > 0.02 && !player.dead) castBeam(g, ...handAt(player.x, player.y, torch.a), torch.a, cx, cy, TORCH, torch.on);
  const b = game.bossFight?.boss?.beam; if (!b && mp) for (const q of mp.torches()) castBeam(g, ...handAt(q.x, q.y, q.a), q.a, cx, cy, TORCH);
  if (b && !b.off) for (const o of b.twin ? [0, Math.PI] : [0]) castBeam(g, b.x, b.y, b.a + o, cx, cy, b);
}
function drawLighting(cx, cy) {
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VW, VH);
  const kp = game.inCave && game.bossFight ? game.bossFight.boss.phase : 0;
  // the night slowly turns a sickly red as the corruption spreads
  const ct = game.place || game.pvp ? 0 : guardiansBeaten();
  lctx.fillStyle = game.inCave ? `rgba(4,6,20,${kp >= 5 ? 0.86 : kp >= 4 ? 0.8 : kp >= 2 ? 0.7 : 0.62})` : game.pvp || world.dark !== undefined ? `rgba(${world.tint || '8,11,36'},${world.dark})` : `rgba(${8 + ct * 6},11,${36 - ct * 3},0.6)`;
  lctx.fillRect(0, 0, VW, VH);
  const vg = lctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
  vg.addColorStop(0, 'rgba(4,6,20,0)');
  vg.addColorStop(1, `rgba(${4 + ct * 9},6,${20 - ct * 2},${world.torch ? 0.2 : 0.45 + ct * 0.02})`);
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
    hole(x, y, r * 1.15, L.c && !L.full ? 0.45 : 1);
    vis.push({ L, x, y, r });
  }
  if (game.state !== 'title' && !game.pvp?.hidden()) hole(player.x - cx, player.y - 18 - cy, world.torch ? 84 : 105, world.torch ? 0.55 : 0.72);
  drawTorches(lctx, cx, cy);
  if (game.pvp) for (const q of game.pvp.lights(cx, cy)) hole(q.x, q.y, 95, 0.66);
  if (mp && game.state !== 'title') for (const q of mp.lightSpots(cx, cy)) hole(q.x, q.y, world.torch ? 74 : 95, world.torch ? 0.5 : 0.66);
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
  document.body.classList.toggle('nomap', !!game.pvp && game.pvp.where !== 'lobby');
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
  const rb = $('recallBtn'), show = canRecall() && !game.far; if (rb.classList.contains('on') !== show) { rb.classList.toggle('on', show); if (show) rb.textContent = `Recall to ${game.place === 'valley' ? 'the Landing' : game.place === 'deep' ? 'the Coat Room' : 'the Clearing'}${input.touchMode ? '' : ` [${shortKey('recall')}]`}`; }
  document.body.classList.toggle('has-gifts', player.inv?.gift !== undefined && (game.place === 'valley' || game.place === 'deep' || game.place === 'den') && !game.pvp);
  const gc = String(player.inv?.gift || 0); for (const el of document.querySelectorAll('.gift-slot')) { const c = el.querySelector('.count'); if (c.textContent !== gc) { c.textContent = gc; el.classList.toggle('empty', gc === '0'); } }
  const wn = String(player.cookies || 0);
  if ($('walletN').textContent !== wn) $('walletN').textContent = wn;
  document.body.classList.toggle('has-active', !!player.gs().active);
  const map = { attack: 'basic', a1: 'Q', a2: 'R', a3: 'T', a4: 'F', a5: 'Z', a6: 'X', dash: 'dash', roll: 'roll', potion: 'potion', gift: 'gift', gear: 'gear' };
  for (const k in map) {
    if ((k === 'a5' && player.level < 20) || (k === 'a6' && player.level < 50)) continue;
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
  try { padFrame(dt); runFrame(dt); } catch (e) { reportOnce(e); }
  present();
  input.endFrame();
  requestAnimationFrame(frame);
}
// A controller: in a menu it moves the golden frame, everywhere else its buttons are the hero's
const under = () => { // the screen on top, or null in the middle of the game
  if ($('fshelp').classList.contains('on')) return $('fshelp');
  if (game.state === 'intro' || cine || game.scene || chat.open) return null;
  for (const k of ['confirm', 'options', 'diff']) if (overlays[k]) return $(overlayEl[k]);
  if (sky.on) return $('tree');
  if (menu.open) return $('choice');
  for (const k of ['roster', 'charsel', 'pvp', 'mp', 'shop', 'map', 'inv', 'pause']) if (overlays[k]) return $(overlayEl[k]);
  return game.state === 'title' ? $('menu') : null;
};
// the shoulder buttons turn the page: shop shelves, or map, inventory and abilities
function padPage(d) {
  if (overlays.shop) { const t = [...document.querySelectorAll('[data-shop]')].filter((b) => !b.hidden); t[(t.findIndex((b) => b.dataset.shop === shopTab) + d + t.length) % t.length].click(); return; }
  if (sky.on && subject) { sky.tabTo(1 - sky.tab); return; }
  if (!sky.on && !overlays.map && !overlays.inv) return; if (sky.on && sky.view !== 'all') return;
  const pages = [['map', () => { openMap(); return overlays.map; }, () => showOverlay('map', false)], ['inv', () => { openInventory(); return overlays.inv; }, () => showOverlay('inv', false)], ['sky0', () => { if (player.level < 2 || !player.path) return false; if (!menu.open) menu.show(); if (sky.on) sky.tabTo(0); return sky.on; }, () => menu.close()], ['sky1', () => { if (player.level < 2 || !player.path) return false; if (!menu.open) menu.show(); if (sky.on) sky.tabTo(1); return sky.on; }, () => menu.close()]];
  const at = overlays.map ? 0 : overlays.inv ? 1 : 2 + sky.tab; if (at > 1 && at + d > 1 && at + d < 4) { sky.tabTo(at - 2 + d); return; }
  pages[at][2](); for (let k = 1; k <= 4; k++) if (pages[(at + d * k + 8) % 4][1]()) return;
}
const padMenu = createPadMenu(input, {
  layer: under, page: padPage, view: (r) => (r === $('tree') ? `${sky.view}${sky.tab}${sky.pick ? 'p' : ''}` : r === $('shopov') ? shopTab : ''), spots: (r) => (r === $('tree') ? sky.spots() : []),
  back: () => { if ($('fshelp').classList.contains('on')) $('fsClose').click(); else input.taps.add('back'); },
  map(r, dt, pad, hit) {
    if (r !== $('mapov')) return false; const D = pad.down, dx = (D.has('Pad15') ? 1 : 0) - (D.has('Pad14') ? 1 : 0), dy = (D.has('Pad13') ? 1 : 0) - (D.has('Pad12') ? 1 : 0), x = pad.L.x + pad.R.x + dx, y = pad.L.y + pad.R.y + dy;
    if (x || y) mapScreen.pan(x * 540 * dt, y * 540 * dt); if (D.has('Pad7')) mapScreen.zoomBy(1 + 1.8 * dt); if (D.has('Pad6')) mapScreen.zoomBy(1 / (1 + 1.8 * dt)); if (hit(3)) $('mapMe').click(); if (hit(8)) showOverlay('map', false);
    return true;
  },
});
let wasPad = '';
function padFrame(dt) {
  const catching = !!input.capture, just = input.poll(); if (!input.padOn) { if (wasPad) { padMenu.hide(); wasPad = ''; } input.padMenu = false; return; }
  // (the press that wakes the controller only shows where the frame is)
  const woke = !wasPad; wasPad = 'on'; if (just.length) unlockAudio(); input.padMenu = catching || padMenu.update(dt, woke ? [] : just, input.pad, woke);
  $('padnote').classList.toggle('on', audioWaits());
}
input.pad.holds = (c) => c === 'Pad8' && !input.capture && canRecall() && !game.far && !under();
// the names of the buttons are all over the screen: when the player picks up or puts down a controller, they change
input.onMode = () => {
  hudCache = ''; $('recallBtn').classList.remove('on'); $('padnote').classList.remove('on'); $('skipIntro').textContent = input.padOn ? `${padName('Pad9')}: Skip >>` : 'Skip >>'; $('nextIntro').textContent = input.padOn ? `${padName('Pad0')}: Next >` : 'Next >';
  if (player) refreshSkillUi(); showZoom(); if (sky.on) sky.refresh(); if (overlays.options) renderBinds();
};
// pulled out in the middle of things: wait for the player
input.onLost = () => { if (game.state === 'play' && !cine && !dialog.open && !under() && !game.multiplayer && !game.pvp && !player.dead) pauseMenu.open(); };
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
  const want = !!(game.pvp || (mp && mp.net.active) || (input.padOn && game.state !== 'title')) && !document.hidden; // (nobody touches the screen with a controller in hand)
  if (want && !awake && navigator.wakeLock) { try { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } catch { /* not allowed: fine */ } }
  else if (!want && awake) { awake.release().catch(() => {}); awake = null; }
}, 4000);
