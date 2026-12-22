import { Input } from './input.js';
import { buildSanta, buildElf, buildHudArt, buildCombatArt, whiteOf } from './chars.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { TREES, SLOTS, TIER_NEED, branchPoints, blockReason, activeForSlot, canRefund } from './skills.js';
import { makeSnowman } from './props.js';
import { Combat, TYPES } from './combat.js';
import { clamp } from './util.js';
import { settings, ACTIONS, keyName, shortKey } from './settings.js';
import { MapView } from './mapview.js';
import { partyScale, MODE, corruption, lootBand, TIER_LEVEL } from './difficulty.js';
import { buildBossArt } from './bossart.js';
import { createBoss, BOSS_INFO } from './bosses.js';
import { initAudio, sfx, music, setVolumes } from './audio.js';
import { ITEMS, buildItemArt, START_INVENTORY } from './items.js';
import { buildCave, Krampus, drawKrampus, drawFlashback, PETER_LETTER } from './finale.js';
import { Chat, drawBubble } from './chat.js';
import { Intro } from './intro.js';
import { Weather, WEATHERS } from './weather.js';
import { buildMobArt } from './mobs.js';
import { buildCacheArt, Cache } from './caches.js';
import { createMultiplayer } from './mp.js';
import { HEROES, HERO_ORDER, buildHeroArt, makeToySoldier } from './heroes.js';
import { GEAR, RARITY, SLOT_NAMES, SPECIALS, ACTIVES, buildGearArt, rollItem, statLines, fits, priceOf, sellPrice, gearStats } from './gear.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const ctx = canvas.getContext('2d');
const light = document.createElement('canvas');
const lctx = light.getContext('2d');
let VW = 480, VH = 300;
let ghostCv = null;
let weather = null, lastLights = [], lastWeatherT = 0;
const FG_PARALLAX = 1.3;
const SAVE_KEY = 'christmas-lost-save-v2';
const WORLD_VER = 2; // 2: the guardian roads were tripled in length (2026-12-21)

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
let overworld = null, cave = null, doorSpot = null; // the forest, the ice cave, and the spot outside the cave door
const game = {
  state: 'loading', t: 0, cam: { x: 0, y: 0 }, view: { x: 0, y: 0 }, zone: null, keys: 0,
  flags: {}, checkpoint: null, deadT: 0, paused: false,
  // multiplayer groundwork: party size drives difficulty; menus don't pause the world in multiplayer
  multiplayer: false, partySize: 1,
};

function init() {
  const santa = buildSanta();
  const santaFlash = {};
  for (const d in santa) santaFlash[d] = santa[d].map(whiteOf);
  art = { santa, santaFlash, heroes: buildHeroArt(), soldier: makeToySoldier(), elf: buildElf(), mobs: buildMobArt(), caches: buildCacheArt(), gear: buildGearArt(), ...buildCombatArt(), ...buildHudArt(), snowman: makeSnowman().img };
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
  combat = new Combat(world, art);
  mapView = new MapView(world);
  weather = new Weather(1225, input.touchMode);
  player = new Player(world.start.x, world.start.y, art);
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
  window.__game = { get mp() { return mp; }, game, player, get world() { return world; }, get intro() { return intro; }, get weather() { return weather; }, step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) { update(dt); } render(); input.endFrame(); }, art, combat, dialog, refreshSkillUi: () => refreshSkillUi(), onDoor: (it) => onDoor(it), enterCave: () => enterCave(), startGame: (c, h) => startGame(c, h) };
  game.state = 'title';
  $('loading').remove();
  try { localStorage.removeItem('christmas-lost-save-v1'); } catch { /* ignore */ }
  setupTitle();
  requestAnimationFrame(frame);
}
setTimeout(init, 30);

/* ---------------------------------------------------------------- Saving */
function loadSave() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch { return null; }
}
function save() {
  const s = {
    worldVer: WORLD_VER, checkpoint: game.checkpoint, keys: game.keys, flags: game.flags, explored: mapView.serialize(),
    p: { char: player.char || 'santa', shop: player.shop || null, rewarded: player.rewarded || {}, path: player.path, level: player.level, xp: player.xp, maxHp: player._b.maxHp, power: player._b.power, armor: player._b.armor, gear: player.gear, bag: player.bag, cookies: player.cookies || 0, points: player.points + combat.pickups.filter((k) => k.kind === 'star').length, ranks: player.ranks,
      inv: { ...player.inv, potion: (player.inv.potion || 0) + combat.pickups.filter((k) => k.kind === 'potion').length } },
  };
  const out = mp ? mp.saveFor(s) : s;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(out)); } catch { /* private mode: no saving */ }
}
function applySave(s) {
  game.keys = s.keys || 0; game.flags = s.flags || {}; game.checkpoint = s.checkpoint || { ...world.start };
  // a save from the smaller, older world: everything carries over except where Santa stood and the map
  const oldWorld = s.worldVer !== WORLD_VER;
  if (oldWorld) { game.checkpoint = { ...world.start }; s.explored = null; }
  // own stats first (gear is put on afterwards, on top of them)
  player.gear = { weapon: null, hat: null, robe: null, boots: null };
  Object.assign(player, { ...(s.p || {}), gear: undefined });
  player.gear = { weapon: null, hat: null, robe: null, boots: null, ...((s.p && s.p.gear) || {}) };
  if (!Array.isArray(player.bag)) player.bag = [];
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
const HERO_NAMES = { santa: 'Santa', elf: 'the Elf', reindeer: 'the Reindeer', krampus: 'Krampus', yeti: 'the Yeti', snowman: 'the Evil Snowman' };
const heroName = () => HERO_NAMES[player.char] || 'Santa';
const HeroName = () => { const n = heroName(); return n[0].toUpperCase() + n.slice(1); };
const heroHis = () => (!player.char || player.char === 'santa' || player.char === 'krampus' ? 'his' : 'their');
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
    if (player.level < 2) {
      dialog.show(['You must level up to level 2 before you can select your ability path.']);
      return;
    }
    this.open = true; syncPause();
    this.snap = { ranks: { ...player.ranks }, points: player.points };
    if (!player.path) $('choice').classList.add('on');
    else { renderTree(); $('tree').classList.add('on'); }
  },
  close() {
    this.open = false; syncPause();
    $('choice').classList.remove('on'); $('tree').classList.remove('on');
    refreshSkillUi(); save();
  },
};
for (const b of document.querySelectorAll('[data-path]')) {
  b.addEventListener('click', () => {
    if (player.path) return;
    player.path = b.dataset.path;
    menu.snap = { ranks: { ...player.ranks }, points: player.points };
    $('choice').classList.remove('on');
    renderTree();
    $('tree').classList.add('on');
    refreshSkillUi(); save();
  });
}
$('treeClose').addEventListener('click', () => menu.close());
// undo everything bought since the menu was opened
$('treeUndo').addEventListener('click', () => {
  if (!menu.snap) return;
  player.ranks = { ...menu.snap.ranks }; player.points = menu.snap.points;
  renderTree(); refreshSkillUi();
});

function renderTree() {
  const T = TREES[player.path];
  $('treeTitle').textContent = T.name;
  $('treePts').textContent = `Points to spend: ${player.points}    (Level ${player.level})`;
  const changed = menu.snap && menu.snap.points !== player.points;
  $('treeUndo').disabled = !changed;
  const cols = $('treeCols');
  cols.innerHTML = '';
  for (const br of T.branches) {
    const col = document.createElement('div');
    col.className = 'tcol';
    col.innerHTML = `<h3>${br.name} <span class="rk">(${branchPoints(player.ranks, br)} pts)</span></h3><div class="blurb">${br.blurb}</div>`;
    let lastTier = -1;
    for (const n of [...br.nodes].sort((x, y) => x.tier - y.tier)) {
      if (n.tier !== lastTier) {
        lastTier = n.tier;
        const t = document.createElement('div');
        t.className = 'tier';
        t.textContent = n.tier ? `Needs ${TIER_NEED[n.tier]} points in the skills above` : 'Available now';
        col.appendChild(t);
      }
      const r = player.ranks[n.id] || 0;
      const why = blockReason(player.path, player.ranks, player.points, n.id);
      const fresh = r - ((menu.snap && menu.snap.ranks[n.id]) || 0); // ranks bought this visit (can be undone)
      const b = document.createElement('div');
      b.className = 'node ' + (r >= n.max ? 'maxed' : !why ? 'can' : why === 'No points left' ? '' : 'locked');
      b.innerHTML = `<span class="nm"><span>${n.icon} ${n.name}${n.slot ? `<span class="slotk">${n.slot}</span>` : ''}</span><span class="rk">${r}/${n.max}</span></span>` +
        `<span>${n.desc(Math.max(1, r))}</span>` +
        (r && r < n.max ? `<br><span style="color:#9fb0c8">Next rank: ${n.desc(r + 1)}</span>` : '') +
        (why && r < n.max ? `<br><span class="why">${why}</span>` : '');
      b.addEventListener('click', () => {
        if (blockReason(player.path, player.ranks, player.points, n.id)) return;
        player.ranks[n.id] = r + 1;
        player.points--;
        renderTree(); refreshSkillUi();
      });
      if (fresh > 0) {
        const u = document.createElement('button');
        u.className = 'undo';
        const ok = canRefund(player.path, player.ranks, n.id);
        u.textContent = ok ? 'Undo' : 'Undo (remove skills below first)';
        u.disabled = !ok;
        u.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (!canRefund(player.path, player.ranks, n.id)) return;
          player.ranks[n.id] = r - 1;
          if (!player.ranks[n.id]) delete player.ranks[n.id];
          player.points++;
          renderTree(); refreshSkillUi();
        });
        b.appendChild(u);
      }
      col.appendChild(b);
    }
    cols.appendChild(col);
  }
}

function refreshSkillUi() {
  const set = (act, icon, locked, name) => {
    for (const el of document.querySelectorAll(`[data-act="${act}"], [data-slot="${act}"]`)) {
      const ico = el.querySelector('.ico') || el;
      ico.textContent = icon;
      el.classList.toggle('locked', locked);
      el.title = name;
    }
  };
  set('attack', player.char === 'elf' ? '\u27B6' : player.char === 'reindeer' ? '\u{1F98C}' : player.char === 'krampus' ? '\u26D3' : player.char === 'yeti' ? '\u{1F43E}' : player.char === 'snowman' ? '\u2B24' : player.path === 'magic' ? '\u2726' : '\u2694', false, player.path ? TREES[player.path].basic : 'Candy Cane');
  SLOTS.forEach((s, i) => {
    const a = activeForSlot(player.path, player.ranks, s);
    set('a' + (i + 1), a ? a.node.icon : '\u{1F512}', !(a && a.rank), a ? a.node.name : 'Locked');
  });
  const keyOf = { attack: 'attack', a1: 'a1', a2: 'a2', a3: 'a3', a4: 'a4', dash: 'dash', roll: 'roll', potion: 'potion', gear: 'gear' };
  const act = player.gs().active;
  for (const el of document.querySelectorAll('[data-slot="gear"], [data-act="gear"]')) el.title = act ? ACTIVES[act].name : 'Weapon ability';
  for (const k in keyOf) { const el = document.querySelector(`[data-slot="${k}"] .key`); if (el) el.textContent = shortKey(keyOf[k]); }
  $('menuBtn').classList.toggle('glow', player.level >= 2 && (player.points > 0 || !player.path));
}

/* ---------------------------------------------------------------- Title */
function startGame(cont, hero = 'santa') {
  if (game.state !== 'title') return;
  document.activeElement?.blur?.();
  const s = cont ? loadSave() : null;
  if (!cont) {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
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
    document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
    screen.orientation?.lock?.('landscape').catch(() => {});
  }
  if (s) applySave(s);
  // Krampus is the harder replay: his world is a Hard Winter
  else game.flags = { ...(game.flags || {}), hard: player.char === 'krampus' };
  MODE.hard = !!game.flags.hard;
  refreshSkillUi();
  game.cam.x = player.x - VW / 2; game.cam.y = player.y - VH / 2;
  if (!s) startIntro();
  else ui.banner(`Welcome back, ${heroName()}`);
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
$('skipIntro').addEventListener('click', (e) => { e.stopPropagation(); if (intro) intro.skip(); });
$('nextIntro').addEventListener('click', (e) => { e.stopPropagation(); if (intro) intro.next(); });
// a tap anywhere on the scene also continues (phones have no mouse click)
$('c').addEventListener('pointerdown', (e) => { if (intro && e.pointerType !== 'mouse') input.anyTapIntro = true; });
function setupTitle() {
  const has = !!loadSave();
  $('btnLoad').disabled = !has;
  (has ? $('btnLoad') : $('btnStart')).focus();
}
$('btnStart').addEventListener('click', () => {
  if (loadSave()) confirmBox('Start a new game? Your saved game will be replaced.', () => openCharSelect());
  else openCharSelect();
});

/* ---------------------------------------------------------------- Character select */
// unlocks live outside any one save (winning unlocks Krampus for every new game in this browser)
const PROFILE_KEY = 'christmas-lost-profile-v1';
const profile = (() => { try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}'); } catch { return {}; } })();
const saveProfile = () => { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* ignore */ } };
let charPick = 'santa';
function portrait(id) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 48;
  const g = c.getContext('2d');
  const set = id === 'santa' ? art.santa : art.heroes[id]?.set;
  if (set) { const f = set.down[1]; g.drawImage(f, 16 - (f.width >> 1), 48 - f.height - 4); }
  else { g.fillStyle = '#ffffff'; g.font = '24px "Press Start 2P", monospace'; g.textAlign = 'center'; g.fillText('?', 16, 36); }
  return c;
}
function openCharSelect() {
  const grid = $('charGrid'); grid.innerHTML = '';
  for (const id of HERO_ORDER) {
    const h = HEROES[id], b = document.createElement('div');
    const locked = !!h.locked && !profile[h.locked];
    b.className = 'char-card' + (locked ? ' locked' : '') + (id === charPick ? ' sel' : '');
    b.appendChild(portrait(id));
    const n = document.createElement('div'); n.textContent = h.name; b.appendChild(n);
    if (locked) { const l = document.createElement('div'); l.className = 'lock'; l.textContent = h.lock; b.appendChild(l); }
    else if (h.locked) { const l = document.createElement('div'); l.className = 'lock new'; l.textContent = id === 'krampus' ? 'Unlocked: Hard Winter' : 'Unlocked!'; b.appendChild(l); }
    else b.addEventListener('click', () => { charPick = id; openCharSelect(); });
    grid.appendChild(b);
  }
  $('charInfo').textContent = HEROES[charPick].blurb;
  showOverlay('charsel', true);
  $('charGo').focus();
}
$('charGo').addEventListener('click', () => { showOverlay('charsel', false); startGame(false, charPick); });
$('charBack').addEventListener('click', () => showOverlay('charsel', false));
$('btnLoad').addEventListener('click', () => startGame(true));
$('btnOptions').addEventListener('click', () => openOptions());

/* ---------------------------------------------------------------- Pause, options, map */
const overlays = { pause: false, options: false, map: false, confirm: false, inv: false, mp: false, shop: false, charsel: false };
const overlayEl = { pause: 'pause', options: 'options', map: 'mapov', confirm: 'confirm', inv: 'invov', mp: 'mpov', shop: 'shopov', charsel: 'charsel' };
function syncPause() {
  game.paused = !game.multiplayer && (menu.open || overlays.pause || overlays.options || overlays.map || overlays.confirm || overlays.inv);
}
function showOverlay(name, on) {
  overlays[name] = on;
  $(overlayEl[name]).classList.toggle('on', on);
  syncPause();
}
function saveHere() {
  if (game.inCave) game.checkpoint = { ...doorSpot };
  else if (game.state === 'play' && !player.dead) game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  save();
}
const pauseMenu = {
  open() {
    $('pauseNote').textContent = game.multiplayer ? 'The world keeps moving in multiplayer!' : 'The game is paused.';
    $('mpStatus').textContent = mp ? mp.status() : '';
    $('pauseTitle').textContent = game.multiplayer ? 'Menu' : 'Paused';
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
    else if (a === 'quit') { saveHere(); if (mp && mp.net.active) mp.leave(); setTimeout(() => location.reload(), 150); }
    else if (a === 'mphost') openMp('host');
    else if (a === 'mpjoin') openMp('join');
    else if (a === 'mpshow') openMp('show');
    else if (a === 'mpleave') confirmBox(mp.isGuest() ? 'Leave this world? Your Santa keeps everything earned here and goes back to your own game.' : 'Stop hosting? Everyone in your world will be sent back to their own games.', () => { mp.leave(); pauseMenu.close(); ui.banner('Left multiplayer'); });
  });
}

/* ---------------------------------------------------------------- Multiplayer window */
let mpMode = null;
function openMp(mode) {
  mpMode = mode;
  const hosting = mp.isHost(), code = mp.net.code ? 'XMAS-' + mp.net.code : '';
  $('mpName').value = settings.name || 'Santa';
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
  $('mapHint').textContent = input.touchMode ? '' : `Press ${shortKey('map')} to close`;
  showOverlay('map', true);
  mapView.render($('mapc'), player, world.zones, game.t);
}
$('mapClose').addEventListener('click', () => showOverlay('map', false));

/* ---------------------------------------------------------------- Inventory (B) */
let invSel = 'potion';
function openInventory() {
  if (game.state !== 'play') return;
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
  if (!fits(g, player.path)) lines.push(`<div class="worse">${{ crunch: 'Christmas Crunch Santa fights with swords.', magic: 'Arctic Magic Santa casts with wands.', elf: 'The Elf works with wands.', reindeer: 'The Reindeer fights with swords.' }[player.path]}</div>`);
  return lines.join('');
}
let invPick = null; // { from: 'bag'|'worn'|'potion', id, slot }
function renderInventory() {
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
  for (let k = 0; k < BAG_SIZE + 1; k++) {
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
  if (!player.shop || (game.playT || 0) - player.shop.at > 480) restockShop();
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
    player.shop.items.forEach((id, i) => { const g = GEAR[id]; row(gearIcon(id, ''), g.name, RARITY[g.tier].color, `${priceOf(g)} cookies`, { id, i }, shopPick && shopPick.i === i && !shopPick.potion); });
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
  onSay: (text) => { player.bubble = { text, t: 6 }; chat.add(text, 'say', mp && mp.net.active ? mp.name : 'Santa'); if (mp) mp.say(text); },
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
  points: ['/points <n>', 'gain skill points'],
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
      return `${player.points} skill points to spend.`;
    }
    case 'path': {
      if (!['crunch', 'magic', 'reset', 'none'].includes(a0)) return 'Usage: /path <crunch|magic|reset>';
      const spent = Object.values(player.ranks || {}).reduce((n, r) => n + r, 0);
      player.points += spent; player.ranks = {};
      player.path = a0 === 'reset' || a0 === 'none' ? null : a0;
      refreshSkillUi(); save();
      return player.path ? `Path set to ${TREES[player.path].name}. ${player.points} points to spend.` : `Path cleared. ${player.points} points to spend.`;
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
    if (overlays.confirm) showOverlay('confirm', false);
    else if (overlays.mp) showOverlay('mp', false);
    else if (overlays.shop) showOverlay('shop', false);
    else if (overlays.options) closeOptions();
    else if (overlays.map) showOverlay('map', false);
    else if (overlays.inv) showOverlay('inv', false);
    else if (menu.open) menu.close();
    else if (overlays.pause) pauseMenu.close();
    else if (game.state === 'play' && !dialog.open) pauseMenu.open();
    return;
  }
  if (game.state === 'title' || overlays.options || overlays.pause || overlays.confirm) return;
  if (input.pressed('inv')) { if (overlays.inv) showOverlay('inv', false); else if (!menu.open && !overlays.map) openInventory(); return; }
  if (overlays.inv) return;
  if (input.pressed('map')) { if (overlays.map) showOverlay('map', false); else if (!menu.open) openMap(); }
  else if (input.pressed('menu') && !overlays.map) menu.toggle();
}

/* ---------------------------------------------------------------- Story beats */
// Santa levels up slowly: only a quarter of the experience he used to get
const XP_RATE = 0.25;
function onKill(e) {
  if (e.object) return; // a broken cache: its loot is already on the snow
  const enc = e.enc;
  const first = !!(enc && enc.first && !game.flags.firstDone);
  // the very first foe always lifts Santa to level 2, so the ability menu opens up right away
  const xp = first ? Math.max(e.T.xp, player.xpNeeded() - player.xp) : Math.max(1, Math.round((e.xpValue ?? e.T.xp) * (e.xpMul || 1) * XP_RATE * (player.has('starlight') ? 1.1 : 1)));
  player.addXp(xp, (lvl) => {
    ui.banner(`Level ${lvl}!  +2 ability points`);
    sfx('level');
    combat.ring(player.x, player.y - 10, 40, '#ffe066', '#ffffff');
    refreshSkillUi();
  });
  if (player.rank('wind')) player.hp = Math.min(player.maxHp, player.hp + player.maxHp * 0.03 * player.rank('wind'));
  if (e.boss) { onBossDefeated(e); return; }
  if (first) {
    game.flags.firstDone = true;
    save();
    const how = input.touchMode ? 'Tap the glowing i button' : `Press ${shortKey('menu')}`;
    setTimeout(() => dialog.show([
      'The creature crumbles into a pile of smoking coal.',
      { who: 'Santa', text: 'An elf... made of coal? Something out here is turning Christmas wishes rotten.' },
      `${HeroName()} feels a surge of Christmas spirit: level 2, and 2 ability points!`,
      player.char === 'santa' || !player.char ? `${how} to open the ability menu, choose Santa's path and spend his points. Then follow the claw tracks to the ice cave.` : `${how} to open the ability menu and spend the points. Then follow the claw tracks to the ice cave.`,
    ]), 600);
  }
}

// What Santa sees when he lays a hand on the door: the night in the cave, and the creature's memories.
function visionLines() {
  // Santa only sees and hears: the ice shows him the cave, and what the creature screams
  const born = (i) => () => { const s = game.scene; if (s) s.born = [...(s.born || []), { i, t0: s.t }]; sfx('roar', 0.6 + i * 0.1); combat.shake(4); };
  const C = 'The creature';
  return [
    { text: 'Santa presses a gloved hand to the frost... and the ice shows him the cave beyond.', scene: 'tear' },
    'The creature crouches over a heap of letters, ripping them open one after another. It barely glances at each before flinging it away.',
    { who: C, text: 'Not this one... not this one... NOT THIS ONE!', scene: 'shout' },
    { who: C, text: 'A PHONE! That\'s what he wanted, isn\'t it? They all have one! He wanted a PHONE!', on: born(0) },
    { who: C, text: 'Clothes! New clothes, and a MIRROR to stand in front of!', on: born(1) },
    { who: C, text: 'A computer, like the other boys had! A LAPTOP!', on: born(2) },
    { who: C, text: 'A car! A fast, shining car, the kind I could never afford!', on: born(3) },
    { who: C, text: 'Sweets! Chocolate! MOUNTAINS of it!', on: born(4) },
    { who: C, text: 'MONEY! He wanted money, and I never had enough of it! I never gave him ANYTHING!', on: born(5) },
    'One by one, the things it screams climb up out of the torn paper and lumber out into the night. Behind the last of them, a wall of ice grinds shut.',
    { text: 'Then the creature goes still, and the ice shows Santa something else... a boy on a bicycle, racing down a long hill, and a father running after him, laughing.', scene: 'bike' },
    { text: 'A straw target in the back yard. A small bow, drawn back with both arms shaking, and a father\'s hand steadying the arrow.', scene: 'bow' },
    { text: 'Long summer evenings. A ball arcing back and forth between them until it was too dark to see it.', scene: 'catch' },
    { text: 'The creature throws back its head and howls with rage and sorrow, until the whole mountain trembles.', scene: 'howl', on: () => { sfx('roar', 1.4); combat.shake(10); } },
    { text: 'The vision fades. Santa stands alone before the door.', scene: null },
  ];
}
function onDoor(it) {
  const vision = game.flags.sawVision ? [] : visionLines();
  const seen = () => { game.flags.sawVision = true; save(); };
  if (game.flags.won) {
    dialog.show(['The great door stands open. Inside, there is only torn paper and a quiet that feels almost like peace.']);
  } else if (!game.flags.sawDoor) {
    dialog.show([
      'A colossal door of ice seals the cave. The claw tracks end here.',
      ...vision,
      'Six empty keyholes glitter in the frost.',
      { who: 'Santa', text: "Horns, and claws, and a grief with nowhere left to go... I've heard this tale before. It comes back every few lifetimes, always on the longest nights." },
      { who: 'Santa', text: 'The old folk of the North call it Krampus.' },
      { who: 'Santa', text: "Six keys, then. Whatever that poor creature has lost... I don't think it was ever letters." },
      'Six terrible things now roam the forest, and each one guards a key. Coal elves prowl the trails.',
    ], () => {
      game.flags.sawDoor = true;
      seen();
    });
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
    dialog.show([...vision, ...open], () => {
      seen();
      game.flags.doorOpen = true;
      save();
      if (mp) mp.caveOpened();
      enterCave();
    });
  } else {
    dialog.show([...vision, `The door will not budge. ${game.keys} of 6 keyholes are filled. Each guardian in the forest holds a key.`], () => { if (vision.length) seen(); });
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
  const k = new Krampus({
    id: 'krampus', x: cave.pile.x + 4, y: cave.pile.y + 30, hp: Math.round(17000 * party.bossHp), dmg: Math.round(66 * party.bossDmg), xp: 0,
    art: art.boss, world: cave, arena: { x: cave.CX, y: cave.CY, r: 330 }, color3: '210,40,60',
  });
  k.holdingLetter = true; k.dir = 'left';
  combat.enemies.push(k);
  game.krampus = k;
}
function krampusIntro() {
  const again = game.finale.stage === 'approach2';
  game.finale.stage = 'intro';
  const lines = again ? [
    'The creature is waiting, crouched in the paper, the letter clutched to its chest.',
    { who: 'Krampus', text: 'YOU WILL NOT TAKE HIM FROM ME!', on: () => { sfx('roar', 1.4); combat.shake(10); } },
  ] : [
    'The cave floor is a sea of torn paper: hundreds of Christmas letters, ripped open and thrown aside.',
    'In the middle of it all, the creature crouches over one last letter. Its claws are shaking.',
    'Slowly, carefully, it begins to unfold it...',
    { who: 'Santa', text: 'Put it down.' },
    { text: 'The creature whips around, horns scraping the ice. Its eyes blaze red, and it shrieks so loudly that icicles rain from the ceiling.', on: () => { sfx('roar', 1.6); combat.shake(12); } },
    { who: 'Krampus', text: 'MINE! THIS ONE IS MINE!' },
  ];
  dialog.show(lines, startKrampusFight);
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
  combat.proj = []; combat.groundFx = []; combat.timers = []; combat.hails = []; k.waves = [];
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
    { who: 'Santa', text: 'This letter was written to me, by a child. Why would you tear the whole of Christmas apart for it?' },
    { who: 'Krampus', text: '...Because he was my son.' },
    { who: 'Krampus', text: 'His name was Peter. A few days ago, he... he was taken from me. Just like that. The house is so quiet now.' },
    { who: 'Krampus', text: 'That letter is the last thing he ever made. He never told me what he wanted for Christmas. He said it was a secret, between him and you.' },
    { who: 'Krampus', text: 'So I came for it. I ripped open every letter on your desk looking for his. And every time, I pictured what a child must want... something shiny. Something expensive. Something I could never have given him.' },
    { who: 'Santa', text: 'And those things walked out into the snow.' },
    { who: 'Krampus', text: 'I thought... I thought I had never given him enough.' },
    { who: 'Krampus', text: "And now I can't even read it. I've tried. My eyes won't hold still on the page. Please... read it to me. Let me hear what he wanted, one more time." },
    { text: 'Santa unfolds the letter, and reads it aloud.', on: () => { f.peter = true; } },
    { who: "Peter's letter", text: `"${PETER_LETTER}"`, scene: 'letter' },
    { text: 'For a long moment, the cave is silent.', scene: null },
    { text: 'Then the creature falls to its knees. The black fur crumbles away like ash, the claws soften into hands...', on: () => { f.man = true; sfx('magic', 1.4); sfx('freeze', 1.2); } },
    'Kneeling on the ice is only a man. A father.',
    { who: "Peter's father", text: 'Pedals. A glove. Arrows... That\'s all he wanted? Those are the things we already did. Every weekend. Together.' },
    { who: "Peter's father", text: "He didn't want anything new. He just wanted... more of what we had." },
    { who: 'Santa', text: 'Children rarely ask for the moon, my friend. Only for one more evening beneath it.' },
    { who: 'Santa', text: 'He did not write to me because something was missing. He wrote because he was happy, and he wanted it to go on.' },
    { text: 'Santa reaches into his sack, and draws out a set of bicycle pedals, a brand-new baseball glove, and three arrows fletched in red and green.', on: () => { k.giftsGiven = true; sfx('key'); combat.burst(k.x, k.y - 10, ['#f0c94e', '#ffffff', '#d8433b'], 40, 90, 40, 1.2); } },
    { who: 'Santa', text: 'These were always meant for your house. Ride his hill. Throw a ball into the long summer evening. Loose an arrow at the sky. You will find him in every one.' },
    { who: "Peter's father", text: '...Thank you, Santa.' },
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

function rest(it) {
  player.hp = player.maxHp;
  restockShop(); // Tinsel has new things in
  game.checkpoint = { x: Math.round(player.x), y: Math.round(player.y) };
  resetEncounters();
  save();
  dialog.show(it.text.slice(0, 1).concat([`${HeroName()} rests by the fire. Health restored. Progress saved.`]));
}

// Clears the elves currently on screen (they reappear, at home, the next time Santa comes near).
// Defeated elves stay defeated: only the 2-minute timer brings them back.
function resetEncounters() {
  combat.clearAll();
  for (const enc of world.encounters) enc.spawned = false;
}

const RESPAWN_SECONDS = 120;
const BAG_SIZE = 24;
// how corrupted the world is: one step for each guardian beaten (see difficulty.js)
function guardiansBeaten() { return BOSS_IDS.filter((id) => game.flags.defeated?.[id]).length; }
function foeScale() {
  const c = corruption(guardiansBeaten(), player.level), p = partyScale(game.partySize);
  return { c, scale: { hp: c.hp, dmg: c.dmg, xp: c.xp, tier: c.tier, elite: c.elite }, party: { ...p, extraPerGroup: p.extraPerGroup + c.extra } };
}
function manageEncounters() {
  const { scale, party, c: cor } = foeScale();
  combat.ctier = cor.tier;
  combat.now = game.playT;
  for (const enc of world.encounters) {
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
  if (Math.random() < 0.2) { loot.push('star'); got.push('a skill point'); }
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
      const id = ['crunch', 'reindeer', 'krampus', 'yeti'].includes(player.path) ? 'wishblade' : 'wishwand';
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
    'A torn scrap of paper flutters out of the wreckage: part of a letter that Krampus tore apart without ever reading it.',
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
    setTimeout(() => ui.banner(`Level 2! Press ${input.touchMode ? 'the i button' : shortKey('menu')} to choose an ability path.`), 1800);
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
    handleMenuKeys();
    music('overworld');
    return;
  }
  handleMenuKeys();
  if (mp) mp.update(dt);
  if (overlays.map && Math.floor(game.t * 4) !== Math.floor((game.t - dt) * 4)) mapView.render($('mapc'), player, world.zones, game.t);
  if (game.paused) { updateHudDom(); return; }
  game.playT = (game.playT || 0) + dt;
  if (!game.inCave && Math.floor(game.t * 5) !== Math.floor((game.t - dt) * 5)) mapView.reveal(player.x, player.y, 320);

  // the mouse aims attacks at the cursor while clicking or holding
  const m = input.click || (input.mouseDown && !input.touchMode ? input.mouse : null);
  input.aimAt = m ? { x: game.view.x + (m.x / innerWidth) * VW, y: game.view.y + (m.y / innerHeight) * VH } : null;

  const busy = dialog.open || game.finale?.stage === 'credits';
  if (dialog.open) dialog.update(dt);
  player.update(dt, input, world, busy, combat);
  if (player.itemMsg) { ui.banner(player.itemMsg); player.itemMsg = null; }
  if (player.lastBlocked) {
    player.lastBlocked = null;
    const how = input.touchMode ? 'tap i' : 'press ' + shortKey('menu');
    ui.banner(player.level < 2 ? 'Reach level 2 to unlock abilities' : !player.path ? `Choose an ability path (${how})` : `Learn that skill first (${how})`);
  }
  if (game.inCave && (game.finale?.stage === 'end' || game.finale?.stage === 'credits')) combat.update(dt, player);
  else if (!busy) {
    if (!game.inCave) { manageEncounters(); manageBoss(); manageCaches(); }
    combat.update(dt, player);
    for (const ev of combat.events) {
      if (ev.type === 'kill') onKill(ev.e);
      else if (ev.type === 'key') onKey(ev.id);
      else if (ev.type === 'krampusDown') krampusDown();
      else if (ev.type === 'cache') { game.flags.broken = game.flags.broken || {}; game.flags.broken[ev.id] = true; ui.banner('The cache breaks open!'); save(); }
      else if (ev.type === 'gear') {
        const g = GEAR[ev.id];
        if (player.bag.length >= BAG_SIZE) { ev.k.taken = false; ev.k.t = -1.5; ui.banner('Your bag is full! Sell or wear something first.'); }
        else { player.bag.push(ev.id); sfx('pickup'); ui.banner(`Found: ${g.name} (${RARITY[g.tier].name})`); chat.add(`Found ${g.name}.`, 'sys'); save(); }
      }
      else if (ev.type === 'point') { player.points++; refreshSkillUi(); ui.banner(`+1 skill point  (${player.points} to spend)`); save(); }
      else if (ev.type === 'item') { player.inv[ev.id] = (player.inv[ev.id] || 0) + 1; ui.banner(`+1 ${ITEMS[ev.id].name}  (${player.inv[ev.id]})`); save(); }

    }
    combat.events.length = 0;
  }
  if (game.inCave) updateFinale(dt);
  if (game.scene) game.scene.t += dt;
  game.fadeA = Math.max(0, (game.fadeA || 0) - dt * 0.8);

  if (player.dead && game.state === 'play') {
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
      player.dead = false; player.hp = player.maxHp; player.invuln = 2;
      player.vx = player.vy = 0;
      resetEncounters();
      endBossFight();
      if (game.inCave) {
        player.x = cave.start.x; player.y = cave.start.y; player.dir = 'up';
        cave.door.state = 'open'; cave.door.grow = 0;
        spawnKrampus();
        game.finale = { stage: 'approach2' };
      } else { player.x = game.checkpoint.x; player.y = game.checkpoint.y; }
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
  if (sk) music(['bike', 'bow', 'catch', 'letter', 'end'].includes(sk) ? 'peter' : 'lair', 1);
  else if (bf && bf.krampus) music(bf.phase >= 4 && !(bf.phase === 5 && bf.pending3) ? 'krampus3' : bf.phase >= 2 ? 'krampus2' : 'krampus');
  else if (game.inCave) music(game.finale?.peter ? 'peter' : 'lair', 1.5);
  else if (bf && !bf.dead) music(bf.phase === 3 && !bf.pending3 ? 'boss3' : bf.phase >= 2 ? 'boss2' : 'boss');
  else if (game.victoryT > 0) music('victory');
  else music(regionSong(dt), 1.5);

  const z = world.zoneAt(player.x, player.y);
  if (z && z !== game.zone) ui.banner(z.name);
  if (z) game.zone = z;
  if (ui.bannerT > 0 && (ui.bannerT -= dt) <= 0) $('banner').classList.remove('on');

  let near = null;
  if (!dialog.open && !player.dead) for (const it of world.interact) if (Math.hypot(it.x - player.x, it.y - player.y) < it.r && !(it.present && game.flags.presents?.[it.present])) { near = it; break; }
  const fighting = combat.enemies.some((e) => e.state !== 'idle' && e.state !== 'return');
  ui.prompt(near ? (fighting && near.rest ? "Can't rest with enemies nearby" : input.touchMode ? `Tap \u270B to ${near.label}` : `[${shortKey('act')}] ${near.label}`) : '');
  if (near && !dialog.open && input.pressed('act')) {
    if (near.rest) { if (!fighting) rest(near); }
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
  let cx = Math.round(clamp(game.cam.x, 0, world.W - VW));
  let cy = Math.round(clamp(game.cam.y, 0, world.H - VH));
  game.view.x = cx; game.view.y = cy;
  if (combat.shakeA > 0) { cx += Math.round((Math.random() - 0.5) * combat.shakeA * 2); cy += Math.round((Math.random() - 0.5) * combat.shakeA * 2); }
  ctx.globalAlpha = 1;
  world.drawGround(ctx, cx, cy, VW, VH);
  if (game.state !== 'title') { if (!game.inCave) player.drawPrints(ctx, cx, cy); combat.drawGround(ctx, cx, cy, game.t); }
  world.prefetch(cx, cy, VW, VH);
  updateSmoke(1 / 60, cx, cy);

  const playing = game.state !== 'title';
  const list = world.visibleProps(cx, cy, VW, VH).map((p) => ({ y: p.flat ? -1e9 + p.y : p.y, p }));
  if (playing) {
    list.push({ y: player.y, who: player });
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
  if (playing && coverCount >= 2 && !player.dead) {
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
  if (playing) combat.drawHail(ctx, cx, cy);
  if (playing) combat.drawOver(ctx, cx, cy, game.t);
  if (playing && mp && !game.scene) mp.drawOver(ctx, cx, cy);
  if (playing && player.bubble && !game.scene) drawBubble(ctx, player.x - cx, player.y - cy - 40, player.bubble.text, Math.min(1, player.bubble.t * 2));
  if (playing && game.inCave) drawFinaleOver(cx, cy);
  if (playing && combat.flashA > 0) { ctx.fillStyle = `rgba(${combat.flashRGB},${combat.flashA})`; ctx.fillRect(0, 0, VW, VH); }
  if (!game.bossFight) drawForeground(cx, cy, playing);
  if (outside && weather) weather.drawNear(ctx, VW, VH);
  if (playing && !game.scene && game.finale?.stage !== 'end') { combat.drawNumbers(ctx, cx, cy); drawHud(); }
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
  if (['bike', 'bow', 'catch'].includes(s.kind)) { drawFlashback(ctx, VW, VH, s.kind, t, a); return; }
  if (s.kind === 'letter') {
    // the three memories drift past while the letter is read
    const kinds = ['bike', 'catch', 'bow'], P = 3.6, i = Math.floor(t / P) % 3, f = t % P;
    drawFlashback(ctx, VW, VH, kinds[i], t, a);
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
  // visions seen through the ice: cold, blurred at the edges, as if through frosted glass
  ctx.globalAlpha = a;
  ctx.fillStyle = '#0a1224'; ctx.fillRect(0, 0, VW, VH);
  const gy = VH * 0.62;
  ctx.fillStyle = '#16233c'; ctx.fillRect(0, Math.round(gy), VW, VH - gy);
  for (let k = 0; k < 120; k++) {
    const h1 = (Math.sin(k * 12.9898) * 43758.5453) % 1, h2 = (Math.sin(k * 78.233) * 12345.678) % 1;
    ctx.fillStyle = k % 2 ? '#d8cdb4' : '#efe6d2';
    ctx.fillRect(Math.round(Math.abs(h1) * VW), Math.round(gy + Math.abs(h2) * (VH - gy)), 4, 2);
  }
  const cxp = VW / 2, cyp = VH * 0.8, shake = s.kind === 'howl' ? Math.sin(t * 60) * 2 : 0;
  if (s.kind === 'born') {
    const set = [art.boss.phone, art.boss.mirror, art.boss.laptop, art.boss.car, art.boss.choco, art.boss.money];
    const cols = ['127,233,255', '255,255,255', '255,90,90', '255,138,42', '201,122,58', '240,201,78'];
    set.forEach((b, i) => {
      const img = b.right[0], u = Math.min(1, Math.max(0, t * 0.6 - i * 0.15));
      const x = VW * (0.14 + i * 0.144), y = gy + 34 - u * 22;
      const g = ctx.createRadialGradient(x, y - img.height / 2, 0, x, y - img.height / 2, 50);
      g.addColorStop(0, `rgba(${cols[i]},${0.35 * u})`); g.addColorStop(1, `rgba(${cols[i]},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - 50, y - img.height / 2 - 50, 100, 100);
      const sc = Math.min(1, 70 / img.height);
      ctx.globalAlpha = a * u;
      ctx.drawImage(img, Math.round(x - (img.width * sc) / 2), Math.round(y - img.height * sc), Math.round(img.width * sc), Math.round(img.height * sc));
      ctx.globalAlpha = a;
    });
  } else if (s.kind === 'shout') {
    // the creature screams what it thinks he wanted, and each thing climbs out of the paper and walks away into the dark
    const kx = VW * 0.28, ky = gy + 30, rage = (s.born || []).some((b) => t - b.t0 < 0.8);
    drawKrampus(ctx, kx + (rage ? Math.sin(t * 50) * 2 : 0), ky, { dir: 1, t, pose: rage ? 'howl' : Math.floor(t * 1.5) % 2 ? 'raise' : 'read', anim: 0, letter: !rage, eyes: true, scale: 1.25 });
    const set = [art.boss.phone, art.boss.mirror, art.boss.laptop, art.boss.car, art.boss.choco, art.boss.money];
    const cols = ['127,233,255', '255,255,255', '255,90,90', '255,138,42', '201,122,58', '240,201,78'];
    for (const b of s.born || []) {
      const img = (set[b.i].right || set[b.i].left)[Math.floor(t * 3) % 2] || set[b.i].right[0], dt = t - b.t0;
      const rise = Math.min(1, dt / 1.1), walk = Math.max(0, dt - 1.1);
      const x = kx + 70 + walk * 55, y = ky + 6; // climbs up out of the paper, then walks off
      if (x > VW + 80) continue;
      const sc = Math.min(1, 66 / img.height), w = Math.round(img.width * sc), h = Math.round(img.height * sc * rise);
      const g = ctx.createRadialGradient(x, y - h / 2, 0, x, y - h / 2, 46);
      g.addColorStop(0, `rgba(${cols[b.i]},${0.32 * rise})`); g.addColorStop(1, `rgba(${cols[b.i]},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - 46, y - h / 2 - 46, 92, 92);
      if (h > 0) ctx.drawImage(img, 0, 0, img.width, Math.max(1, Math.round(img.height * rise)), Math.round(x - w / 2), Math.round(y - h), w, h);
    }
  } else {
    drawKrampus(ctx, cxp + shake, cyp, { dir: 1, t, pose: s.kind === 'howl' ? 'howl' : 'read', anim: 0, letter: s.kind === 'tear', eyes: true });
  }
  // torn paper flying
  for (let k = 0; k < 26; k++) {
    const ph = (t * 0.7 + k / 26) % 1, ang = -0.6 - (k % 7) * 0.35;
    const x = cxp + 20 + Math.cos(ang) * ph * 190 * (k % 2 ? 1 : -1), y = cyp - 50 - Math.sin(-ang) * ph * 60 + ph * ph * 90;
    ctx.fillStyle = k % 3 ? '#efe6d2' : '#cfc3a8';
    ctx.fillRect(Math.round(x), Math.round(y), 3 + (k % 3), 2);
  }
  if (s.kind === 'howl') { ctx.fillStyle = `rgba(200,30,40,${0.15 + 0.1 * Math.sin(t * 8)})`; ctx.fillRect(0, 0, VW, VH); }
  // the frosted edge of the ice
  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.62);
  vg.addColorStop(0, 'rgba(180,220,255,0)'); vg.addColorStop(1, 'rgba(180,220,255,0.75)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  ctx.globalAlpha = 1;
}

function drawLighting(cx, cy) {
  lctx.globalCompositeOperation = 'source-over';
  lctx.clearRect(0, 0, VW, VH);
  const kp = game.inCave && game.bossFight ? game.bossFight.boss.phase : 0;
  // the night slowly turns a sickly red as the corruption spreads
  const ct = game.inCave ? 0 : guardiansBeaten();
  lctx.fillStyle = game.inCave ? `rgba(4,6,20,${kp >= 5 ? 0.86 : kp >= 4 ? 0.8 : kp >= 2 ? 0.7 : 0.62})` : `rgba(${8 + ct * 6},11,${36 - ct * 3},0.6)`;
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
    hole(x, y, r * 1.15, 1);
    vis.push({ L, x, y, r });
  }
  if (game.state !== 'title') hole(player.x - cx, player.y - 18 - cy, 105, 0.72);
  if (mp && game.state !== 'title') for (const q of mp.lightSpots(cx, cy)) hole(q.x, q.y, 95, 0.66);
  lastLights = vis;
  ctx.drawImage(light, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  for (const { L, x, y, r } of vis) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 0.8);
    g.addColorStop(0, L.cold ? 'rgba(110,190,255,0.3)' : 'rgba(255,140,50,0.3)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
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
  ctx.fillStyle = '#1a1220'; ctx.fillRect(6, 6, 84, 13);
  ctx.fillStyle = '#5a1e22'; ctx.fillRect(7, 7, 82, 7);
  const w = Math.round((82 * player.hp) / player.maxHp);
  ctx.fillStyle = '#d8433b'; ctx.fillRect(7, 7, w, 7);
  ctx.fillStyle = '#ff8a7a'; ctx.fillRect(7, 7, w, 1);
  ctx.fillStyle = '#3a3018'; ctx.fillRect(7, 15, 82, 3);
  ctx.fillStyle = '#f0c94e'; ctx.fillRect(7, 15, Math.round((82 * player.xp) / player.xpNeeded()), 3);
  for (let i = 0; i < 6; i++) ctx.drawImage(i < game.keys ? art.key : art.keyEmpty, VW - 10 - (6 - i) * 10, 5);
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
  const map = { attack: 'basic', a1: 'Q', a2: 'R', a3: 'T', a4: 'F', dash: 'dash', roll: 'roll', potion: 'potion', gear: 'gear' };
  for (const k in map) {
    const f = Math.min(1, player.cd[map[k]] / (player.cdMax[map[k]] || 1));
    for (const el of document.querySelectorAll(`[data-act="${k}"], [data-slot="${k}"]`)) el.style.setProperty('--cd', f.toFixed(3));
  }
}

/* ---------------------------------------------------------------- Loop */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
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
    input.endFrame();
    requestAnimationFrame(frame);
    return;
  }
  update(dt);
  render();
  input.endFrame();
  requestAnimationFrame(frame);
}
