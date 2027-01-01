# Christmas Lost — notes for Claude

A pixel-art browser game, made as a Christmas gift for the owner's family (mainly their brothers, in their
20s). It must work on computers and phones, in single player and multiplayer. It is live at
https://tsark.github.io/christmas-lost/ (GitHub Pages, repository Tsark/christmas-lost, branch `main`).
Christmas Eve 2026 is the deadline for the family to play it.

## Running and publishing
- No build step: plain ES modules, HTML5 canvas, all art drawn in code.
- Run locally: `python tools/serve.py 8766`, then open http://localhost:8766. (It turns caching off so
  every reload picks up changes.) For the desktop app's preview, put this in `.claude/launch.json`
  (that folder is git-ignored):
  `{ "version": "0.0.1", "configurations": [{ "name": "christmas-lost", "runtimeExecutable": "python", "runtimeArgs": ["tools/serve.py", "8766"], "port": 8766 }] }`
- Publish: commit to `main` and push. GitHub Pages rebuilds in a minute or two; browsers can keep old
  files for up to 10 minutes (`max-age=600`).
- Commits use the owner's private GitHub address. On a new clone, set it for this repository only:
  `git config user.name "Tsark"` and `git config user.email "Tsark@users.noreply.github.com"`.
  The repository is public: never commit personal details or secrets.
- Before saying a change works, load it in the browser and check the console. Back up and restore the
  owner's saves (localStorage) around any test that starts a game.

## Testing hooks
- `window.__game` exposes `{ mp, game, player, world, intro, cine, weather, step(dt, n), stepCine(dt, n), art,
  combat, dialog, refreshSkillUi, onDoor, enterCave, startGame(cont, hero) }`. `step` runs `n` updates and one render, which
  is the reliable way to test when the preview pane is hidden (it gets throttled).
- localStorage keys: `christmas-lost-characters-v1` (who there is, and who is being played), `christmas-lost-save-v2:<id>`
  (each character's saved game), `christmas-lost-settings-v1` (keys, volume, name), `christmas-lost-profile-v1` (unlocked
  heroes). A plain `christmas-lost-save-v2` is the single save from before 2026-12-23: it was copied into the first
  character and is left alone as a spare.
- There are no admin commands: the owner had them taken out on 2026-12-25. The chat box only talks. To set something up while
  testing, use `window.__game` in the console, or `setupSim()` below (`__sim.makeSanta(path, level, gearTier, guardiansBeaten)`).
- `tools/balance-sim.js`: a bot that plays any hero (path) against roadside groups at every stage and reports time
  and health lost. `LOADOUT` in it holds each path's build. Load it in the console with `import('/tools/balance-sim.js')`, then `setupSim()`.
  Long runs get cut off: run one stage per call.
- `tools/boss-sim.js`: a bot that fights the real guardians, secret bosses and Krampus, and reports how long it took
  and how many health bars it cost. In the console: `S = await (await import('/tools/boss-sim.js')).setupBossSim()`,
  then `S.run('mirror', { tier: 1, path: 'crunch' })`. Reload between bosses, and always before `'krampus'`.
- `tools/walk-roads.js`: a bot that walks every road (both ways, on and off the middle) with the real movement
  code and lists where it gets stuck. In the console: `(await import('/tools/walk-roads.js')).walkRoads()`.
- The script PDF (every line of text in the game, numbered, for the owner to edit):
  `python tools/extract_text.py . text.json`, then `python tools/build_script.py text.json script.html`,
  then print `script.html` to PDF (headless Edge: `msedge --headless=new --print-to-pdf=...`). PDFs are
  git-ignored. When new text is added, add its section to both tools.

- Visits are counted by Cloudflare Web Analytics (the script at the end of `index.html`; its token is public by design).
- PvP on this computer: `npx wrangler dev --port 8787` beside the game's own server (the game looks for the lobby on port
  8787 when it runs on localhost). `__game.pvp` is the live session (`.debug`), `__game.input` the controls.

## Code map (js/)
- PvP: `pvp.js` (lobby, sigils, matches, stand-in foes, HUD), `pvpnet.js` (the line to the server; `LOBBY` is its address),
  `ranks.js` (titles, points, kinds of match; shared with the server), `land.js` (the lobby island and four arenas),
  `critters.js` (wildlife and villagers), `emblems.js` (a symbol per title). `server/lobby.js` is the server.
- Mini games: `games.js` (what they share, Endless Waves, the Boss Challenge, the Lamplighters; the numbers to turn are in
  `PLAY`), `sled.js` (the Sled Race; numbers in `HILL`), `grounds.js` (the hill and the hamlet), `ranks.js` (`MODES`,
  `BOSS_TURN`).
- `main.js`: game loop, menus, dialogs, cutscene scenes (vision, finale, epilogue), bosses' start/end,
  encounters, saves, shop, inventory, chat, bosses coming back, Recall, lighting.
- `mapview.js`: the map (M). `MapView` is what a map knows (its ground, what is explored); `MapScreen` is the full-screen window
  with zoom, drag and pinch. The lobby has its own, with nothing hidden, from `mapAt` in land.js; matches and mini games have none.
- `world.js`: the world (procedural from fixed seeds). Places, roads, rivers, bridges, forest, lore
  tables, caches/presents, secret places, Peter's house. Anything new must use its own random stream
  (`rng(seed)`) and be placed late, so the rest of the world doesn't move (saves depend on it). If the layout
  does change, raise `WORLD_VER` in main.js: older saves are then moved to the nearest free spot. Order of
  building: roads, crossings, rivers through the crossings, bridges, wider stairs. `F.road` marks each road's
  shoulder: nothing that blocks the way may stand on it.
- `player.js` (heroes' moves and abilities), `abilities.js` (all 132 abilities as data: names, words, numbers,
  branches; `txt` renames a branch whose usual words don't fit), `flake.js` (snowflake shapes and icons), `skymenu.js` (the night-sky ability menu), `stats.js` (the stats
  panel, shared by the menu and the inventory, and the true totals shown for every upgrade and item), `casts.js` + `casts2.js` + `casts3.js` (what each spell does; the third is the Dire Wolf, the Lost Boy and the Huntsman),
  `traits.js` (what those three heroes' passives do from moment to moment), `friends.js` (the wolf pack and the lost toys: how they
  think, and how any companion is drawn), `roster.js` (saved characters), `fx.js` (the light:
  runes, blasts, pillars, auroras), `heroes.js`
  (hero stats and sprites; `heroes3.js` draws the three newest and their companions), `combat.js` (foes, elites, projectiles, damage), `bosses.js` + `bossart.js`
  (six guardians and two secret bosses), `finale.js` (Krampus, his drawing, Peter's father, flashbacks),
  `intro.js` (opening cutscene and the epilogue), `cine.js` (the animated scenes at the cave: the vision in the
  ice, meeting Krampus, the three summer memories, and the ending after his fight: `EndingScene`, its words in `ENDING_LINES`), `fullscreen.js` (full screen; iPhones need the Home
  Screen icon, see `manifest.webmanifest` and `icons/`), `difficulty.js` (corruption and party scaling),
  `gear.js` (138 items, 16 sets, 7 rarities), `mobs.js` (road creatures), `caches.js`, `weather.js`,
  `mp.js` + `net.js` (multiplayer over PeerJS; the host's world is authoritative), `props.js` (scenery
  sprites), `audio.js` (all music and sound, synthesised).

- Part Two (branch `part-2`; not on `main` until the owner has played and approved each stage): `part2.js` (the choice in the cave,
  the workshop, the valley's story: `createPart2`), `valley.js` (`buildHall`, `buildValley`, both made with `land()`), `valleyart.js`,
  `yule.js` + `yuleart.js` (the three valley bosses, enlisted into bosses.js with `enlist`), `mobs2.js` (nine creatures), `gifts.js`
  (wrapped weapons to throw), `cine2.js` (`FatherScene`, `SleighScene`). The cave under the tree: `deep.js` (`buildDeep`), `deepart.js`,
  `deepboss.js` + `deepbossart.js` (its three bosses), `mobs3.js`. The end: `room.js` (`buildRoom`, `buildDen`), `gryla.js` + `grylaart.js`,
  `cine3.js` (`DecoyScene`, `RescueScene`, `HomeScene`). `trade.js`: swapping things with a friend at Tinsel's counter.

## The story (the owner's own; keep to it)
- Santa dozes instead of reading the last letters ("I'll get to them tomorrow"). At midnight on Christmas
  Eve a shadow creature steals them and leaps from the fifth-story window; Santa follows.
- The creature is a grieving father whose son, Peter, died days ago. He tore through the letters looking
  for Peter's, without reading the others. Each thing he screamed his son must have wanted (a phone, a
  mirror, a laptop, a sportscar, chocolate, money: what adults think children want) became one of the six
  guardians, and a wall of ice sealed the cave. Each guardian holds a key; six keys open the cave.
- The first half misleads on purpose. In the vision, the creature seems to be sneering at what children ask
  for; the ice also shows a boy on a bike, with a bow and playing catch, but of his father only a shadow. Santa
  misreads it all: "The legend of old... that pernicious Krampus, sent to disrupt the joy of Christmas gifts."
  He thinks of letters as lists of presents, and his replies to the torn scraps miss the point. No sign,
  noticeboard or door may give away the father, the son or the grief before the ending.
- Santa binds Krampus, reads Peter's letter aloud (the same three summers, now with the father in them), the creature becomes a man again, and Santa gives him
  the pedals, glove and arrows. Part One ends there, with the snow falling. (The epilogue at Santa's desk, "Not tomorrow.
  Tonight.", was taken out for now at the owner's wish: `STUDY_LINES` in cine.js.)
- Peter's letter is the owner's exact wording and must never change:
  "Dear Santa, for Christmas, I would like new pedals for my bike, a new baseball glove, and three new
  arrows for my bow. - sincerely, Peter"
- Part Two (planned with the owner, 2026-12-27). Peter did not die: he was taken, and he is alive. In the cave the father tells
  Santa (the lighter version: a wrecked room, an open window, hoofprints, a rotten potato in a shoe; never blood). Santa packs
  weapons instead of gifts, flies north by the snow globe, and lands between the two highest peaks. Six of Grýla's sons are in the
  way: Sheep-Cote Clod, Gully Gawk and Meat-Hook in the valley (any order; each lets go of one root across the cave mouth),
  Doorway-Sniffer, Door-Slammer and Candle-Stealer in the cave (in order). Then a child's bedroom, a boy of ice as the bait, and
  Grýla: three heads, Peter in her sack. Santa flies him home to his father in time for Christmas Eve dinner, and gets ready to
  fly out. The other seven sons are hinted at three times (thirteen coat hooks; a line of hers; footprints in the globe).
  All three stages are built (to the cave mouth; the cave; the bedroom, Grýla and the way home). The evening sun turns her to stone in
  the middle of an argument; Peter still has his little sister and his mother, who only ever appear at the table. The cave is always
  visible but dark, fully lit only by the flashlight. It must feel like Part One: fight along roads to bosses, then a main boss.
  Folklore is free to use, but nothing may be taken from the 1932 Icelandic poem.
- Theme: children don't ask for more things, they ask for more of us; adults mistake love for gifts, and
  the father learns that what he already gave his son was enough.
- Point of view is restricted to Santa. No narration of Krampus's thoughts: show them through what he
  says and does. The narration calls him "the creature" until Santa names him "Krampus" after the vision
  (the map says "The Ice Cave"). The older legend only shows in glimpses in the lore: a horned shape kneeling
  beside a man, soup left out, a lamp in the window.
- Nobody states the theme, Santa and the father included; objects and small actions carry it.
- Tone: subtle and mystical, never preachy. Lore hints at a living culture; it never explains history.
- Cutscenes are Santa's story whoever you play; gameplay text uses the hero's name (`heroName()`).

## Design decisions
- Krampus looks like the shadow in the opening everywhere (`drawKrampus` in finale.js, with a `scale`
  option; the playable Krampus uses it small). His fight has five phases (80/60/40/20% health, with
  transformations at 3 and 5).
- Bosses: every attack is telegraphed, heavy attacks leave openings, hitboxes match the art, no hint text,
  no bullet sponges. Each guardian has three phases and its own phase-3 transformation.
- Boss strength follows corruption (`bossRage` in difficulty.js; Krampus has his own numbers there): damage, health,
  pace, bullet speed, and calls for help. `Boss.frame` runs a boss on a quicker clock; its warnings (`TELLS`) only
  quicken by `TELL_PACE`, and openings last as long as before. `Boss.rally` calls creatures from the boss's own road
  (marks glow on the ground first, capped); Krampus draws on all six roads, the secret bosses on coal elves and
  snowlings. No single hit should kill a hero at full health, so boss damage only rises 10% per extra player.
- Abilities: each path has 12 (6 cast, 6 passive) and 12 more are shared. Each is a snowflake of 25 parts (center, 6
  stems, 3 forks on each), one point a part, 3 points a level, saved as one bitmask per ability (`player.flakes`).
  Only what sits in `player.slots` counts, passives included. Slots: 3, a 4th at level 10, a 5th at level 20 (the owner
  wants the 5th to stay hard to reach), a 6th at level 50. Swapping is free except during a boss fight. In the
  menu one tap on the center learns an ability, a double tap buys an upgrade (or one tap, then Confirm), and Undo
  (Ctrl/Cmd+Z) takes purchases back, newest first, until the page is reloaded. Saves from before this
  (`ranks`) get every point back at the new rate.
- Spells must look mighty: the night hushes around a cast (`fx.hush`) so its color can glow, the hero's own
  snowflake burns on the ground, and effects grow with how much of the flake is lit (`X.tier` 0-4, `X.p` 0-1). A
  finished flake also hangs in the sky. Halos use `pure()` colors and 'screen' blending: plain additive white washes
  out over snow. Sparks thin out by themselves on slow devices (`fx.quality`).
- The owner found the first version too busy with several players, so: `SIZE` in fx.js halves the show (blasts, columns,
  figures, sparks) but never the rings and fields that show how far a spell truly reaches, and a friend's spell goes
  through `fx.quiet()`: faint (`SOFT`), few sparks, no darkened night, nothing in the sky, no shake, flash or hit-stop.
- A finished ability does about 2-3x the hero's power a second to one foe and 10-16x to a crowd of five. `SK` in
  abilities.js scales each one's special branch to keep it so; measure before changing numbers.
- No single blow takes more than 85% of a hero's health (`hurt` in player.js).
- In multiplayer a spell is sent as `cast` and played on friends' screens as a ghost: all of the light, no damage.
  `aid` carries healing and songs to friends close by.
- Difficulty levels (`LEVELS` in difficulty.js): Easy, Medium (the tuned game; every bot measurement is at Medium), Hard, Insane,
  Impossible, and Custom with six sliders (`DIALS`). Picked on the new character screen or under Esc > Difficulty, any time.
  Saved as `flags.diff`, so in multiplayer the host's counts for everyone. `syncDifficulty` in main.js re-scales foes already
  out there; a guardian keeps its numbers until the next try. Hard Winter multiplies on top.
- Ability points are only earned: levels, presents, and two for every story boss beaten, each time (`BOSS_POINTS` in main.js; not in the mini games). Tinsel sold them for a day; the owner took that out on
  2026-12-24.
- Playing alone, drops and Tinsel's stock are only things the hero can use (`LOOT.path` in gear.js, kept by `update` in
  main.js); with friends anything can turn up.
- Rarities go Common to Legendary (5), then Resplendent (6) and Ultra (7). Those two come from bosses fought again, Krampus and the
  Boss Challenge, never from the roads or the shop. Items marked `krampus: true` come only from Krampus, one every time he falls.
- Gear sets (`SETS` in gear.js): 16 sets, most of a sword, a wand, a hat, a robe and boots. Two and three pieces add stats, four
  give a special (`setMight`, `setCast`, `setKill` and the `has(...)` checks in player.js). The Champion's set
  (`games: true`) comes only from the mini games.
- Wild animals (`createWilds` in critters.js) are the same in each patch of forest every time; made out of sight, scenery only.
- Difficulty ("corruption"): each guardian beaten re-tunes every foe for the next chapter; within a
  chapter foes stay fixed so the player feels each level-up. A player more than two levels past what
  the chapter expects pulls foes up by a share of their own growth (the level's `follow`, 0.8 at Medium), so a level-up always leaves the player
  stronger. Each extra player adds 40% foe health, 18% foe damage and one foe per group. The owner played three versions of
  this on 2026-12-23: full catch-up with +50%/+25% was too hard, `follow` 0.5 with +30%/+10% too easy; this is the middle. Elites (shielded, swift, splitting, burning), armor reduces a share of damage,
  stun fatigue, capped life-steal, loot rarity follows corruption, level-up = +3 damage, +15 health.
  Tuned with the balance bot: chapter starts cost about 30–55% health per group, ends about 15–20%.
- Currency is cookies (they also heal). Heroes: Santa (two paths, chosen at level 2), the Elf and the
  Reindeer (one path each), Krampus (unlocked by winning; his games are a "Hard Winter"), the Yeti and the
  Evil Snowman (unlocked by beating them in their secret lairs).
- Three more heroes, built on 2026-12-23 so the family could test them: the Dire Wolf (the owner's favorite; melee, up to three wolf
  companions that foes turn on), the Lost Boy (magic) and the Huntsman (knife within reach, bow beyond it, by himself). Free
  and unlocked for everyone for now. In the Steam version (November 2027) they are meant to be a paid pack: don't add payment
  until the owner asks.
- The Lost Boy is the part of Peter that goes wandering while he is held (since Part Two; he used to be his ghost). Players are never told: he is only ever "the Lost Boy", his magic is sweet and tender (never
  necromancy), he leaves no footprints, and Catch, Downhill and Wishing Stars quietly echo the glove, the bike and the arrows.
  Once the story has been finished (`profile.krampus`), the hero menu shows him with the new glove. His name there
  stays "The Lost Boy", never Peter (the owner's wish, 2026-12-27). Nothing explains the glove, and no text may.
- Saved characters: any number, each with a name, a hero and a whole game of their own. Switching (title screen, or Esc > Switch
  Character) saves and reloads the page, so nothing of one game can leak into another. Unlocks and settings are shared.
- Multiplayer: join codes from the Esc menu. A guest keeps their own character, XP and items; the world
  (keys, bosses, enemies) is the host's. Joiners arrive at the central clearing, at level 2 at least.
- Roads run smooth and direct; bridges cross rivers squarely, at the angle of the road. Hills can be walked up
  from behind and the sides; only the rock face you can see blocks. Beside a road, a blocked hero is eased back
  toward it (`tryMove` in player.js).
- Multiplayer connections (`net.js`): both ends ping and listen; five seconds of silence means trouble. The guest
  reconnects by itself and keeps its place; the host shows it greyed out and holds the place for 90 seconds. A
  guest sends nothing until the host's welcome arrives (`M.ready`), or its own story flags would leak into the
  host's world. If a change makes old and new versions unable to play together (a new world layout, new
  messages), raise the number in `PREFIX`. The game loop never stops on an error (it is logged), and runs on in
  a hidden tab while friends are connected.
- Every boss has a last fire a few steps before its ring (`LAST_FIRES` in world.js, `lastFire` in valley.js and deep.js), besides the older one
  farther back. Krampus and Gryla need none: a fall there starts again inside. Each group has `enc.road`; `roadQuiet(boss)` in main.js empties
  that road while the boss is being fought, for five minutes after a lost fight (`flags.fought`), and from its defeat until it can come back.
  Then everyone on it is back at once, but only once the players are out of sight.
- Nothing among the abilities gives extra experience (it was too strong, and stacked). Don't bring it back. Four hats still give 10%.
- Fires are safe: no group lives within 330 px of one (`FIRE_SAFE` in world.js). With foes close by, the fire still sets the
  respawn point (no healing); healing needs a quiet moment. After a fall: 3 s untouchable, 4 s unnoticed, and alone, groups
  beside the respawn point stay away until the player has left it (`game.haven`).
- Bosses come back (2026-12-25): five minutes after they fall (`BACK` in main.js, times in `flags.felled`), once the hero has left the
  arena and the key has been taken. A rematch has no key, no words and no new corruption, but finer gear. Krampus can be faced
  again at the cave once the story is won: only the shadow the ice remembers, never the father, and no ending again.
- Recall (`recall` in main.js, key H, a button on the screen) goes back to the clearing after a boss; what still lies about comes along.
- Upgrades and items show the new total and the difference (`abilityRows`, `gearRows` in stats.js): green for better, red for worse.
  So a shorter recharge is green although its number has a minus (`LESS` lists the numbers where less is better).
- When Krampus goes down in one player's game he goes down in every friend's (`bound` in mp.js), so nobody misses the ending.
- Movement must stay fluid (quick turns, buffered inputs, roll and dash chaining). The big "floating"
  foreground trees were removed on purpose; don't bring them back.

- PvP (built 2026-12-24; "PvP and Mini Games" in the main menu): pick a character, see stats, gear and abilities, join the lobby
  (Merrymeet, an island ringed by a river). Sigils: north Duel (levels evened), east Open Duel (real levels), west Teams (2v2),
  south Free-for-all (3-6). Platforms beside them are for onlookers, who are carried along unseen. Each road goes on past its sigil, over a bridge, to a mini game (2026-12-24): north
  the Boss Challenge, east the Sled Race, south Endless Waves, west the Lamplighters.
  - "Evened" means the base health and damage of level 20; abilities, slots and gear are always the player's own (the owner's
    rule: that is what playing the campaign is for). No potions. A blizzard closes in after three minutes. Leaving is a loss.
  - The server (Cloudflare Worker + two Durable Objects, free plan) relays messages, runs queues and results and stores points; it
    never simulates a fight. Pushing to `main` publishes it (Cloudflare is connected to the repository) and briefly drops
    everyone, who reconnect. If old and new games can't play together, raise `PVP_VERSION` in ranks.js. A browser that still holds
    old files then fetches them all afresh by itself (`renew` in main.js).
  - Each opponent is a `Rival` in `combat.enemies`; what hits it is sent to them, and their game applies it. `TUNE` in pvp.js
    holds the balance. `ease` keeps finished snowflakes from ending a fight at once. Aim: equal heroes fight for 30-70 s.
  - Points are only ever gained. Captain ranks below Commander. Each character has its own PvP level, known to the server by a
    secret kept in localStorage `christmas-lost-pvp-v1`; never show or send it to other players.
  - Story saves: from the lobby only abilities, slots, gear, bag and cookies are written (`saveFor` in pvp.js).
- Mini games (built 2026-12-24): one to four players, no experience and no PvP points; cookies and gear are kept.
  - One player's game is the host (the server names it, and names another if it goes). It owns the foes and the clock and sends
    a snapshot nine times a second (`k: 'en'`); guests send their blows back. The server only relays (`g`) and ends the game
    (`done` -> `fin`). Playing alone, a game goes on even if the server is gone (`P.orphan`).
  - Endless Waves: a boss every fifth wave, a gift to choose after each (`BLESSINGS`, kept in `player.bless` until the run is
    over), fallen friends can be helped up by standing close, and rise with the next wave.
  - Boss Challenge: `bossAt` picks one of nine by the hour, the same for everybody. Its health follows how much the party can
    do (`strength`), its blows the party's health, so it is as hard at level 10 as at 40. The owner wants it EXTREMELY hard.
    A win always gives a legendary (or, now and then, a Resplendent) the hero can use, not owned already if possible, sometimes from the Champion's set.
  - Sled Race: each player's game runs its own sled (`Ride`), the host's runs the villagers in the empty places. Abilities never
    hurt a racer, they slow, spin and shove. Whoever is behind gets a little help (`band`).
  - Lamplighters (Claude's own idea, as the owner asked for one): keep seven lamps lit until dawn. Nobody says what the shades are.
  - Tuned with bots only: a finished level 20 hero alone holds about 20 waves, a level 12 one about 9.

## Not done yet / known gaps
- The mini games have only been played by bots, and with at most two players at once.
- PvP was tuned with bots on one computer; heroes have not been balanced against each other by people.
- The owner reviews the script PDF and sends edits by line number or by quoting the text.
- Nothing has been play-tested by hand end to end; fights were tested by simulation. Multiplayer was tested with
  four browsers on one computer, not across real networks.
- The bots use one fixed build per path; other builds haven't been measured. Friends see each other's helpers and companions
  (`crew` in mp.js), but only their owner's game decides what they hit. The three newest heroes were tuned with practice
  dummies and the bots, not by people.

## Part Two: how it hangs together
- `game.place` says where the story is: '' the forest, 'cave', 'hall', 'valley', 'deep' (the cave under the tree), 'room' (the child's room), 'den' (Grýla's kitchen). `moveTo` in main.js is the only way between them. A party
  is always in one place: the host chooses, `mp.go(what)` tells the rest, `p2.go(what)` does it. `net.js` PREFIX went to v8 for this.
- Once Krampus has been beaten, entering the cave starts nothing: `cave.choice` lights two sigils (continue, or fight him again).
- `game.flags.p2` holds the progress ({ father, pack, flown, saw, mouth, under, decoy, home }) and is only ever added to, so co-op can merge it. Saves also
  carry `place`, `cp2` (the last spot in the valley), `seen2` (its map), and `cp3`, `seen3` for the cave. `VALLEY_VER`: raise it when the valley's roads
  move, and old saves start again at the Landing with a clean map. Valley bosses use `flags.defeated` like all the others.
- The valley is laid out like the forest: the Landing in the middle, three loops that leave it and come back, and one road north to the tree.
- After each boss of Part Two the camera goes to look at what gave way (`game.far`: a root, or a door in the cave). `game.view` is something
  else: where the camera is. The Recall button is an offer (`game.recall = { x, y, t }`): it fades 420 px from the boss, or after a minute.
- The cave (`world.torch`) is dark (0.78): `castBeam` in main.js cuts the hero's light out of it, and friends' lights, and stops them at rock.
  Warnings and enemy shots are drawn a second time above the dark (`echo` in shots.js, `combat.drawDark`): anything drawn with `ringDots`,
  `dashLine` or `mark` gets this by itself, so draw warnings with those. A boss with a `beam` has taken the hero's light for himself.
- The three cave bosses come in order; each minds a door (`world.setGate`). Bosses of Part Two bring their own clock (`rage`) and `songs`.
- Experience to the next level is `xpNeeded()` in player.js: it always grows, and faster from level 14 on. Stronger places pay more
  (`xpMul`: valley 1.5, cave 2), so it takes a few more fights each level, never fewer.
- The backpack holds 24, and up to five expansions of 8. A full backpack leaves things on the ground (`combat.bagFull`). In a party a dropped
  thing is one thing: the host says who gets it (`M.takeItem`), as it does for trades (the "desk" in trade.js).
- Grýla has four phases (`cuts` in Boss: the health at which each one after the first begins). Her heads take turns (`lead`), and their
  bickering is only ever bickering: nothing they say may give away how to fight her. `defeated.gryla` without `p2.home` means somebody left in
  the middle of the ending: it plays again when they come back to the den. Afterwards the tree is a stump, and she stands in the den in stone.
- Part Two's bosses are `steady`: once a stun wears off they cannot be stunned again for five seconds (ice heroes used to hold them still).
- Controllers (a Backbone on a phone, or any standard pad): `pad.js`. `Pad` reads the Gamepad API once a frame (`input.poll`), `settings.pads` says which
  button does what (codes Pad0 to Pad15, Hold8 for a held one), and `createPadMenu` moves a golden frame through whatever screen `under()` in
  main.js says is on top. A new screen has to be added to `under()`, and anything clickable in it must be a button, an input, `.shop-row` or
  `.char-card`; things drawn on a canvas need `spots()` as in skymenu.js. Text that names a key goes through `shortKey`, which gives the
  button's name when a controller is in use; test `input.touchMode` first, then `input.padOn`. `body.pad` is set while one is in use.
- The view can be zoomed out a little (`ZOOMS` in main.js; - and =, the mouse wheel, or Options). VW and VH change with it, so never assume them.
- Bosses marked `flat` in `enlist` have their final numbers written down as they are.
