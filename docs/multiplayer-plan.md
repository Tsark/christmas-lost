# Christmas Lost: multiplayer, accounts and new characters (plan)

This plan covers what comes after the single-player story is finished. Nothing here is built yet,
except the difficulty scaler (`js/difficulty.js`) and the `game.multiplayer` / `game.partySize` flags
in `js/main.js`, which the code already uses.

## 1. The big constraint: GitHub Pages can't run a server

GitHub Pages only hosts files. It's fine for single player, but multiplayer, accounts and cloud saves
all need something running on the internet 24/7. Recommended split:

| Need | Recommended service | Why | Cost to start |
|---|---|---|---|
| The game files | GitHub Pages (as now) | Simple, free | Free |
| Accounts (sign in) | Supabase Auth | Email or Google sign-in, no passwords stored by us | Free tier |
| Saves and progress | Supabase Postgres database | One row per player per character | Free tier |
| Real-time multiplayer | A small Node.js game server on Fly.io or Render (WebSockets) | Keeps everyone's world in sync | ~$0–5/month |

Alternative: Firebase (Auth + Firestore + Realtime Database) can do all three in one place, but
fast-moving action combat is a better fit for a small dedicated game server.

## 2. How multiplayer would work

- **Co-op rooms of up to 4 players.** One person creates a room and shares a short code (like `SNOW-42`).
- **The server owns the enemies.** It runs elf and boss AI and decides hits on enemies; each player's
  game sends its own movement and attacks, and draws the others. This stops desyncs and cheating.
- **The world is the same for everyone** (it's already generated from a fixed seed), so only moving
  things are sent over the network: players, enemies, projectiles, about 15 times a second.
- **Difficulty scales with party size** (already coded in `js/difficulty.js`). For each extra player:
  +1 elf per group, +50% elf health, +25% elf damage, +75% boss health, +30% boss damage.
- **Pausing:** Esc never pauses the world in multiplayer (`game.multiplayer` already handles this).
- **Story moments** (cutscenes, the Krampus ending) play for everyone when the host triggers them.
- **Keys:** collected keys are shared by the party.

## 3. Accounts and saving

- Sign in with Google or an email link; play as a guest with browser-only saves if you'd rather not sign in.
- Database tables (first draft):
  - `profiles` (id, display name, created)
  - `characters` (id, profile id, character type, level, xp, points, skill ranks, path)
  - `progress` (character id, keys, story flags, explored map, checkpoint, new-game-plus level)
- The current save format (`localStorage` key `christmas-lost-save-v2`) already holds exactly these
  fields, so moving to the database is mostly "send the same JSON to the server instead".

## 4. New characters

Each character would have its own sprite set, basic attack and two skill trees (like Santa's Crunch / Magic).
The skill-tree code (`js/skills.js`) is already data-driven, so a new character is mostly new data and art.

| Character | Playstyle idea | Unlock |
|---|---|---|
| Ninja Elf | Fast, dodges, throwing stars, shadow steps | Available from the start |
| Yeti | Huge, slow, grabs and throws enemies | Available from the start |
| Snowman | Builds snow turrets and walls, heals allies | Available from the start |
| Ice Queen | Long-range ice magic, crowd control | Available from the start |
| Gingerbread | Candy traps, sugar-rush speed bursts | Available from the start |
| Krampus | Chains, fear, life steal | Finish the game, then on New Game+ (harder mode) |

## 5. Suggested order (after Christmas)

1. Finish and ship the single-player story (bosses, keys, Krampus, ending).
2. Add New Game+ (harder mode) and the Krampus unlock.
3. Add one new character (Ninja Elf) to prove the character system.
4. Accounts + cloud saves (Supabase).
5. The multiplayer server, starting with 2-player co-op, then up to 4.
6. Remaining characters.
