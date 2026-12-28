// Co-op multiplayer on top of net.js.
//
// How the world is shared:
//  - every player runs their own Santa and their own fight (so dodging always feels instant);
//  - the host owns the world: enemy and boss health, deaths, keys, caches, presents, story flags;
//  - a guest's hits are sent to the host; the host sends back everyone's health ten times a second;
//  - a guest keeps their own character: XP, level, skills, items and rewards save to their own game,
//    while the world they visited (keys, beaten guardians, opened presents) stays the host's;
//  - a guest sends nothing about the world until the host's welcome has arrived (M.ready). Before that,
//    the story flags in memory are still the guest's own and must never reach the host's world;
//  - a dropped connection is not a goodbye: the guest reconnects by itself and carries on where it was.
import { Net, prettyCode } from './net.js';
import { drawBubble } from './chat.js';
import { drawFriend, LOOKS, SHOTS } from './friends.js';
import { GEAR } from './gear.js';

const STATE_HZ = 15, WORLD_HZ = 10, FLAGS_EVERY = 1.5, ENCS_EVERY = 1;
export const STATE_KEYS = ['char', 'x', 'y', 'vx', 'vy', 'dir', 'anim', 'moving', 'path', 'flash', 'attackT', 'attackAng', 'combo', 'rollT', 'rollMax', 'rollAng', 'dashT', 'z', 'hp', 'maxHp', 'level', 'dead', 'castT', 'beamT', 'beamAng', 'twirlT', 'shield', 'sqx', 'sqy', 'charging', 'pose', 'unseen', 'graceT'];
export const round = (v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);

// a deep "true wins" merge for the world flags (beaten, broken, opened...)
function union(into, from) {
  let changed = false;
  for (const k in from) {
    const v = from[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (!into[k] || typeof into[k] !== 'object') { into[k] = {}; changed = true; } if (union(into[k], v)) changed = true; }
    else if (v && !into[k]) { into[k] = v; changed = true; }
  }
  return changed;
}
// the flags in `now` that are true but not in `base`
function additions(now, base) {
  const out = {}; let any = false;
  for (const k in now) {
    const v = now[k], b = base ? base[k] : undefined;
    if (v && typeof v === 'object' && !Array.isArray(v)) { const sub = additions(v, b && typeof b === 'object' ? b : {}); if (sub) { out[k] = sub; any = true; } }
    else if (v && !b) { out[k] = v; any = true; }
  }
  return any ? out : null;
}
export function netId(e) {
  if (e.netId !== undefined) return e.netId;
  e.netId = e.enc ? `${e.enc.id}:${e.idx}` : e.boss ? `B:${e.id || 'krampus'}` : e.object ? e.id : null;
  return e.netId;
}

export function createMultiplayer(H) {
  // H: { game, get player, get world, combat, art, chat, ui, Player, save, loadSave, startBoss(z, remote), onKeyRemote(id), enterCaveRemote(), keysFromFlags(), weather }
  const net = new Net();
  const remotes = new Map(); // id -> { pl, name, tx, ty, bubble, seen }
  const M = { net, remotes, name: 'Santa', hostFlags: null, ownSave: null, ready: false, joined: false, trouble: false };
  const pid = Math.random().toString(36).slice(2, 12); // this player, whichever connection they come in on
  let tHello = 0;
  let tState = 0, tWorld = 0, tFlags = 0, tEncs = 0, lastFlagsJson = '', lastEncsJson = '', applying = false;

  const P = () => H.player, G = H.game, C = H.combat;
  // only the Santas in the same place as us (the forest, the ice cave, the workshop or the valley: game.place)
  const here = (r) => (r.place || '') === (G.place || '');
  const others = () => [...remotes.values()].filter((r) => r.pl && here(r));
  const setParty = () => { G.partySize = 1 + remotes.size; G.multiplayer = net.active; };

  /* ------------------------------------------------ remote Santas */
  function remoteFor(id, name, silent) {
    let r = remotes.get(id);
    if (!r) {
      const pl = new H.Player(P().x, P().y, H.art);
      pl.remote = true; pl.hurt = () => false; // their own game decides when they're hurt
      r = { pl, name: name || 'Santa', tx: pl.x, ty: pl.y, bubble: null };
      remotes.set(id, r); setParty();
      if (!silent) { H.ui.banner(`${r.name} joined the game!`); H.chat.add(`${r.name} joined.`, 'sys'); }
    }
    if (name) r.name = name;
    return r;
  }
  function dropRemote(id) {
    const r = remotes.get(id);
    if (!r) return;
    remotes.delete(id); setParty(); H.tradeLeft(id);
    H.ui.banner(`${r.name} left the game.`); H.chat.add(`${r.name} left.`, 'sys');
  }
  function applyState(r, s) {
    if (!Number.isFinite(s.x) || !Number.isFinite(s.y)) return;
    for (const k of STATE_KEYS) if (k in s && k !== 'x' && k !== 'y') r.pl[k] = s[k];
    r.tx = s.x; r.ty = s.y; r.place = typeof s.at === 'string' ? s.at : '';
    // their helpers and companions, so you see the whole party: [look, x, y, left, moving, size, sitting]
    const old = r.crew || [];
    r.crew = (Array.isArray(s.crew) ? s.crew : []).slice(0, 9).filter((q) => LOOKS[q[0]] && Number.isFinite(q[1]) && Number.isFinite(q[2])).map((q, i) => { const o = old[i] && old[i].look === LOOKS[q[0]] && Math.hypot(old[i].x - q[1], old[i].y - q[2]) < 120 ? old[i] : { x: q[1], y: q[2], anim: i }; return Object.assign(o, { look: LOOKS[q[0]], tx: q[1], ty: q[2], left: !!q[3], moving: !!q[4], big: Math.min(2, Math.max(0.5, (q[5] || 10) / 10)), sit: !!q[6] }); });
    if (Math.hypot(r.pl.x - s.x, r.pl.y - s.y) > 300) { r.pl.x = s.x; r.pl.y = s.y; }
  }
  function myState() { const p = P(), o = { t: 'st' }; for (const k of STATE_KEYS) o[k] = round(p[k]); o.name = M.name; if (G.place) o.at = G.place; const crew = C.sentries.filter((s) => !(s.born > 0)).slice(0, 9); if (crew.length) o.crew = crew.map((s) => [Math.max(0, LOOKS.indexOf(s.look)), Math.round(s.x), Math.round(s.y - (s.z || 0) * 0.5), s.left ? 1 : 0, s.moving ? 1 : 0, Math.round((s.big || 1) * 10), s.sit ? 1 : 0]); return o; }

  /* ------------------------------------------------ enemies: hits, kills, health */
  const byId = () => { const m = new Map(); for (const e of C.enemies) { const id = netId(e); if (id && !e.dead) m.set(id, e); } return m; };
  // apply a hit someone else landed
  function applyHit(e, d, m) {
    if (!e || e.dead || e.bound || !(d > 0)) return;
    applying = true;
    e.hp -= d; e.flash = 0.1;
    if (m.stun) e.stunT = Math.max(e.stunT || 0, m.stun * (e.boss ? 0.25 : e.T?.big ? 0.7 : 1));
    if (m.slow) e.slowT = Math.max(e.slowT || 0, m.slow);
    C.number(e.x, e.hitRect ? e.y - e.hitRect.h - (e.hitRect.lift || 0) : e.y - (e.T?.big ? 40 : 30), Math.round(d), '#e8d8ff');
    if (e.enc && (e.state === 'idle' || e.state === 'return')) C.aggro(e.enc);
    if (e.hp <= 0) { if (e.krampus) { e.hp = 1; e.downed = true; } else C.kill(e); } // (Krampus is never killed, only bound)
    applying = false;
  }
  function killById(id) {
    const e = byId().get(id);
    if (e) { applying = true; e.hp = 0; C.kill(e); applying = false; return; }
    // not spawned here: make sure it stays dead in this world
    const [encId, idx] = id.split(':');
    const enc = H.world.encounters.find((q) => q.id === encId);
    if (enc && idx !== undefined) { enc.dead = enc.dead || []; enc.deadAt = enc.deadAt || []; enc.dead[+idx] = true; enc.deadAt[+idx] = G.playT || 0; }
  }
  // wrap the combat calls so local actions are shared
  const origDamage = C.damage.bind(C), origKill = C.kill.bind(C), origShoot = C.shoot.bind(C);
  const talking = () => net.active && (net.role === 'host' || M.ready);
  C.damage = (e, dmg, ang, kb, opts = {}) => {
    const hp0 = e.hp;
    origDamage(e, dmg, ang, kb, opts);
    if (!talking() || applying) return;
    const id = netId(e), dealt = hp0 - Math.max(0, e.hp);
    if (!id || !(dealt > 0)) return;
    e.netHitT = performance.now();
    if (net.role === 'guest') net.send({ t: 'hit', id, d: Math.round(dealt * 10) / 10, stun: opts.stun, slow: opts.slow });
  };
  C.kill = (e) => {
    const wasDead = e.dead;
    origKill(e);
    if (!talking() || wasDead) return;
    const id = netId(e);
    if (!id) return;
    if (net.role === 'host') net.send({ t: 'kill', id });
    else if (!applying && e.enc) net.send({ t: 'kill', id });
  };
  C.shoot = (q) => {
    origShoot(q);
    if (talking() && q.team === 'player' && !applying && !q.noNet) net.send({ t: 'fx', x: round(q.x), y: round(q.y), ang: round(q.ang), speed: q.speed, kind: q.kind, size: q.size, life: q.life });
  };
  // a spell: friends see it in full (their own game casts it as a ghost, all light and no harm)
  C.onCast = (X) => { if (talking()) net.send({ t: 'cast', id: X.ab.id, m: X.mask, x: round(X.x), y: round(X.y), a: round(X.ang), tx: round(X.tx), ty: round(X.ty), mv: round(X.moveAng) }); };
  // warmth and songs reach friends standing close
  C.aid = (o) => { if (talking()) net.send({ t: 'aid', ...o }); };
  C.friendsNear = (me) => others().filter((r) => !r.pl.dead && Math.hypot(r.pl.x - me.x, r.pl.y - me.y) < 200).length;
  // the nearest living Santa is every foe's target
  C.pickTarget = (e, me) => {
    if (!remotes.size) return me;
    let best = me.dead ? null : me, bd = best ? Math.hypot(me.x - e.x, me.y - e.y) : 1e9;
    for (const r of remotes.values()) { if (r.pl.dead || r.away || !here(r)) continue; const d = Math.hypot(r.pl.x - e.x, r.pl.y - e.y); if (d < bd) { bd = d; best = r.pl; } }
    return best || me;
  };

  // which roadside foes are down, as the host sees it: { encounterId: [member indexes] }
  function encDead() {
    const o = {};
    for (const enc of H.world.encounters) {
      if (!enc.dead) continue;
      const l = []; enc.dead.forEach((d, i) => { if (d) l.push(i); });
      if (l.length) o[enc.id] = l;
    }
    return o;
  }
  // a guest's world follows the host's: foes the host has down are gone here too, and foes the
  // host has brought back (its two-minute respawn) come back here as well
  function applyEncDead(o) {
    M.hostEncs = o;
    const now = G.playT || 0;
    for (const enc of H.world.encounters) {
      const want = new Set(o[enc.id] || []);
      enc.dead = enc.dead || []; enc.deadAt = enc.deadAt || [];
      const n = Math.max(enc.dead.length, enc.members.length + (G.partySize - 1), ...want, 0);
      for (let i = 0; i < n; i++) {
        const was = !!enc.dead[i], down = want.has(i);
        if (down && !was) {
          enc.dead[i] = true; enc.deadAt[i] = now;
          C.enemies = C.enemies.filter((e) => { const gone = e.enc === enc && e.idx === i; if (gone && e.onRemove) e.onRemove(C); return !gone; });
        } else if (!down && was && now - (enc.deadAt[i] ?? 0) > 4) {
          // (a foe we only just beat here may not have reached the host yet: leave it down)
          enc.dead[i] = false;
          if (enc.spawned) H.respawnMember(enc, i);
        }
      }
    }
  }
  M.nearestPlayer = (x, y) => { let d = Math.hypot(P().x - x, P().y - y); for (const r of remotes.values()) if (here(r) && !r.away) d = Math.min(d, Math.hypot(r.pl.x - x, r.pl.y - y)); return d; };

  function worldSnapshot() {
    const list = [];
    for (const e of C.enemies) { const id = netId(e); if (id && !e.dead) list.push([id, Math.round(e.x), Math.round(e.y), Math.round(e.hp), Math.round(e.maxHp)]); }
    return { t: 'en', list, w: [H.weather.seed, round(H.weather.clock)] };
  }
  function applySnapshot(m) {
    const map = byId(), now = performance.now();
    for (const [id, x, y, hp, maxHp] of m.list) {
      const e = map.get(id);
      if (!e) continue;
      if (!e.object) {
        const dx = x - e.x, dy = y - e.y, far = Math.hypot(dx, dy) > (e.boss ? 120 : 70);
        if (far) { e.x = x; e.y = y; } else { e.x += dx * (e.boss ? 0.15 : 0.3); e.y += dy * (e.boss ? 0.15 : 0.3); }
      }
      if (maxHp && Math.abs(maxHp - e.maxHp) > 1) { e.hp = (e.hp / e.maxHp) * maxHp; e.maxHp = maxHp; }
      e.hp = now - (e.netHitT || 0) < 450 ? Math.min(e.hp, hp) : hp;
    }
    if (m.w && Math.abs(H.weather.clock - m.w[1]) > 3) H.weather.sync(m.w[0], m.w[1]);
  }

  /* ------------------------------------------------ messages */
  net.on('join', () => { /* waits for its hello */ });
  net.on('leave', (id) => { dropRemote(id); if (net.role === 'host') { net.send({ t: 'bye', id }); net.send({ t: 'party', n: G.partySize }); } });
  // a friend's connection dropped or came back: keep their place, but leave them out of the fight meanwhile
  const setAway = (id, away) => {
    const r = remotes.get(id);
    if (!r || !!r.away === away) return;
    r.away = away; r.pl.moving = false;
    H.chat.add(away ? `${r.name}'s connection dropped. Waiting for them to come back...` : `${r.name} is back.`, 'sys');
    if (net.role === 'host') net.send({ t: 'away', id, away, except: id });
  };
  net.on('quiet', (id) => setAway(id, true));
  net.on('back', (id) => setAway(id, false));
  net.on('trouble', () => { M.trouble = true; M.ready = false; H.ui.banner('Connection lost. Reconnecting...'); H.chat.add('Connection to the host lost. Reconnecting...', 'sys'); });
  net.on('rejoined', () => { M.trouble = false; M.ready = false; tHello = 0; });
  net.on('lost', (why) => {
    M.trouble = false;
    H.ui.banner(why === 'left' ? 'The host has left. Returning to your own world...' : 'Could not reach the host. Returning to your own world...');
    H.chat.add('Disconnected from the host.', 'sys');
    leave(true, true);
  });
  net.on('msg', (m, from) => {
    if (!m || !m.t) return;
    const host = net.role === 'host';
    if (host && m.t !== 'hello' && !remotes.has(from)) return; // not introduced yet
    if (!host && !M.ready && m.t !== 'welcome') return;        // not let in yet
    switch (m.t) {
      // guest -> host
      case 'hello': {
        if (!host) return;
        // the same player on a new connection (they reloaded their line, not their game): the old place is theirs
        for (const [id, r] of [...remotes]) if (id !== from && m.pid && r.pid === m.pid) { remotes.delete(id); net.forget(id); net.send({ t: 'bye', id, quietly: true }); }
        const back = remotes.has(from) || m.again; remoteFor(from, m.name, m.again).pid = m.pid; setAway(from, false); setParty();
        net.send({ t: 'welcome', again: !!m.again, cave: !!G.inCave && !!G.bossFight, place: G.place || '', you: from, dead: encDead(), flags: G.flags, keys: G.keys, at: { x: Math.round(P().x), y: Math.round(P().y) }, checkpoint: G.checkpoint, w: [H.weather.seed, H.weather.clock], players: [['host', M.name], ...[...remotes].filter(([id]) => id !== from).map(([id, r]) => [id, r.name])], party: G.partySize, boss: G.bossFight && !G.inCave ? G.bossFight.zone.id : null }, from);
        net.send({ t: 'hi', id: from, name: m.name, again: !!back, except: from });
        net.send({ t: 'party', n: G.partySize });
        return;
      }
      case 'st': {
        const id = host ? from : (m.id || 'host');
        if (id === net.myId) return;
        { const r = remoteFor(id, m.name); if (r.away) setAway(id, false); applyState(r, m); }
        if (host) net.send({ ...m, id: from, except: from });
        return;
      }
      case 'hit': {
        if (!host) return;
        applyHit(byId().get(m.id), m.d, m);
        return;
      }
      case 'kill': {
        if (host) { killById(m.id); net.send({ t: 'kill', id: m.id, except: from }); }
        else killById(m.id);
        return;
      }
      case 'fx': {
        if (host) net.send({ ...m, except: from });
        applying = true;
        origShoot({ x: m.x, y: m.y, ang: m.ang, speed: m.speed, kind: m.kind, size: m.size, life: m.life, team: 'fx', dmg: 0, draw: SHOTS[m.kind] });
        applying = false;
        return;
      }
      case 'cast': {
        const id = host ? from : (m.who || 'host'), r = id === net.myId ? null : remotes.get(id);
        if (host) net.send({ ...m, who: from, except: from });
        if (r && here(r) && Number.isFinite(m.x) && Number.isFinite(m.y) && Math.hypot(m.x - P().x, m.y - P().y) < 700) r.pl.spell(String(m.id), m.m | 0, C, H.world, null, null, { ang: +m.a || 0, tx: +m.tx || m.x, ty: +m.ty || m.y, mv: +m.mv || 0 });
        return;
      }
      case 'aid': {
        if (host) net.send({ ...m, except: from });
        const me = P(); if (me.dead || Math.hypot(me.x - m.x, me.y - m.y) > (m.r || 100)) return;
        if (m.heal > 0) { me.hp = Math.min(me.maxHp, me.hp + me.maxHp * Math.min(0.3, m.heal)); C.fx.motes(me.x, me.y - 6, 8, 14, ['#7dff9a', '#ffffff'], { flake: 0 }); }
        if (m.sh > 0) { me.shield = Math.min(me.maxHp * 0.3, Math.max(me.shield || 0, 0) + me.maxHp * Math.min(0.12, m.sh)); me.shieldT = Math.max(me.shieldT, 2.5); }
        if (m.song > 0) me.songT = Math.max(me.songT || 0, Math.min(20, m.song));
        return;
      }
      case 'say': {
        const id = host ? from : (m.id || 'host');
        const r = id === net.myId ? null : remotes.get(id);
        if (r) { r.bubble = { text: m.text, t: 6 }; H.chat.add(m.text, 'say', r.name); }
        if (host) net.send({ t: 'say', id: from, text: m.text, except: from });
        return;
      }
      case 'flags': {
        if (host) {
          // a guest found something (a cache, a present, a key...): it becomes part of the host's world
          if (union(G.flags, m.add || {})) { G.keys = H.keysFromFlags(); H.save(); }
        } else {
          // (anything found here since the last word from the host must not be lost to this one)
          const mine = additions(G.flags, M.hostFlags); if (mine) net.send({ t: 'flags', add: mine });
          M.hostFlags = JSON.parse(JSON.stringify(m.flags));
          G.flags = m.flags; G.keys = m.keys; if (mine) { union(G.flags, mine); union(M.hostFlags, mine); }
          lastFlagsJson = JSON.stringify(G.flags);
        }
        return;
      }
      case 'key': { if (host) H.onKeyRemote(m.id); return; }
      case 'boss': {
        // someone stepped into a guardian's arena: everyone fights the same guardian
        const z = H.world.bossZone(m.id);
        if (z && !G.bossFight && !G.inCave) H.startBoss(z, true);
        if (host) net.send({ t: 'boss', id: m.id, except: from });
        return;
      }
      case 'cave': { if (!host) { if (m.won) G.flags.won = true; H.enterCaveRemote(); } return; }
      // Part Two: the host has decided what the party does next (part2.js)
      // something laid on the ground for whoever wants it; the host says who got there first
      case 'drop': { if (host) net.send({ ...m, except: from }); if ((m.p || '') === (G.place || '') && Number.isFinite(m.x) && Number.isFinite(m.y) && GEAR[m.id]) H.droppedHere({ kind: 'item', id: m.id, u: String(m.u), x: m.x, y: m.y, z: 14, vz: 60, t: 0 }); return; }
      case 'take': { if (host) give(String(m.u), from); return; }
      case 'took': { if (!host) H.tookItem(m.u, m.who === net.myId); return; }
      // trading at Tinsel's counter (trade.js): the host passes it on, and keeps the desk
      case 'tr': {
        const who = host ? from : (m.from || 'host'), name = who === 'host' ? (host ? M.name : remotes.get('host')?.name) || 'Santa' : remotes.get(who)?.name || 'Santa';
        if (host) { if (m.to === 'desk') { H.tradeMsg(from, m.m, name, true); return; } if (m.to === 'all') net.send({ t: 'tr', from, m: m.m, except: from }); else if (m.to !== 'host') { net.send({ t: 'tr', from, m: m.m }, m.to); return; } }
        H.tradeMsg(who, m.m, name, false); return;
      }
      case 'go': { if (!host) H.goRemote(String(m.w)); return; }
      // Krampus is down in somebody's game: so he is in everybody's, and everyone sees the end of it
      case 'bound': { const k = G.inCave && G.krampus; if (k && !k.bound) { k.downed = true; if (k.state === 'read') k.state = 'move'; } if (host) net.send({ t: 'bound', except: from }); return; }
      // host -> guests
      case 'welcome': {
        // anything found while the line was down (or just as it died) still counts
        const found = m.again && M.joined ? additions(G.flags, m.flags) : null;
        M.hostFlags = JSON.parse(JSON.stringify(m.flags));
        G.flags = m.flags; G.keys = m.keys; lastFlagsJson = JSON.stringify(G.flags);
        M.ready = true; M.trouble = false;
        if (m.again && M.joined) {
          // back after a dropped connection: carry on from here, just catch up with the host
          applyEncDead(m.dead || {}); H.weather.sync(m.w[0], m.w[1]);
          const here = new Set(m.players.map(([id]) => id));
          for (const id of [...remotes.keys()]) if (!here.has(id)) remotes.delete(id);
          for (const [id, name] of m.players) { remoteFor(id, name, true).away = false; }
          G.partySize = m.party; G.multiplayer = true;
          if (found) { net.send({ t: 'flags', add: found }); union(G.flags, found); union(M.hostFlags, found); lastFlagsJson = JSON.stringify(G.flags); }
          // whatever began in the meantime
          if ((m.place || '') !== (G.place || '')) H.goPlace(m.place || '');
          if (m.cave && !G.inCave) H.enterCaveRemote();
          else if (m.boss) { const z = H.world.bossZone(m.boss); if (z && !G.bossFight) H.startBoss(z, true); }
          H.ui.banner('Reconnected!'); H.chat.add('Reconnected.', 'sys');
          return;
        }
        M.joined = true;
        H.goPlace(m.place || ''); // (wherever the party is)
        // the roadside foes are the host's: drop whatever this game had spawned, then follow the host
        C.enemies = C.enemies.filter((e) => { if (e.enc) { if (e.onRemove) e.onRemove(C); e.enc.spawned = false; return false; } return true; });
        for (const enc of H.world.encounters) { enc.dead = []; enc.deadAt = []; enc.spawned = false; }
        applyEncDead(m.dead || {});
        H.onJoined();
        H.weather.sync(m.w[0], m.w[1]);
        remoteFor('host', m.players[0][1]);
        for (const [id, name] of m.players.slice(1)) remoteFor(id, name);
        G.partySize = m.party; G.multiplayer = true;
        if (m.boss) { const z = H.world.bossZone(m.boss); if (z && !G.bossFight) H.startBoss(z, true); }
        H.ui.banner('Joined! Merry Christmas!');
        return;
      }
      case 'hi': { remoteFor(m.id, m.name, m.again); return; }
      case 'bye': { if (m.quietly) { remotes.delete(m.id); setParty(); } else dropRemote(m.id); return; }
      case 'away': { setAway(m.id, m.away); return; }
      case 'party': { G.partySize = m.n; return; }
      case 'en': { if (!host) applySnapshot(m); return; }
      case 'encs': { if (!host) applyEncDead(m.d); return; }
      default:
    }
  });

  /* ------------------------------------------------ per frame */
  M.update = (dt) => {
    for (const r of remotes.values()) {
      const pl = r.pl;
      pl.x += (r.tx - pl.x) * Math.min(1, dt * 12); pl.y += (r.ty - pl.y) * Math.min(1, dt * 12);
      if (pl.moving) pl.anim += dt * 8;
      for (const q of r.crew || []) { q.x += (q.tx - q.x) * Math.min(1, dt * 12); q.y += (q.ty - q.y) * Math.min(1, dt * 12); if (q.moving) q.anim += dt * 12; else if (!q.look.startsWith('wolf')) q.anim += dt * 2; }
      if (r.bubble && (r.bubble.t -= dt) <= 0) r.bubble = null;
    }
    if (!net.active) return;
    if (net.role === 'guest' && !M.ready) {
      // say hello until the host answers; nothing else goes out before that
      if ((tHello -= dt) <= 0 && !M.trouble) { tHello = 2; net.send({ t: 'hello', name: M.name, pid, again: M.joined }); }
      return;
    }
    tState -= dt; tWorld -= dt; tFlags -= dt;
    if (tState <= 0) { tState = 1 / STATE_HZ; net.send(myState()); }
    if (net.role === 'host' && tWorld <= 0 && remotes.size) { tWorld = 1 / WORLD_HZ; net.send(worldSnapshot()); }
    // a guest re-checks the host's list now and then (a respawn held back for a moment gets its turn)
    if (net.role === 'guest' && (tEncs -= dt) <= 0 && M.hostEncs) { tEncs = ENCS_EVERY; applyEncDead(M.hostEncs); }
    if (net.role === 'host' && (tEncs -= dt) <= 0 && remotes.size) {
      tEncs = ENCS_EVERY;
      const d = encDead(), j = JSON.stringify(d);
      if (j !== lastEncsJson) { lastEncsJson = j; net.send({ t: 'encs', d }); }
    }
    if (tFlags <= 0) {
      tFlags = FLAGS_EVERY;
      const j = JSON.stringify(G.flags);
      if (j !== lastFlagsJson) {
        if (net.role === 'host') { lastFlagsJson = j; net.send({ t: 'flags', flags: G.flags, keys: G.keys }); }
        else { const add = additions(G.flags, M.hostFlags); lastFlagsJson = j; if (add) { net.send({ t: 'flags', add }); M.hostFlags = M.hostFlags || {}; union(M.hostFlags, add); } }
      }
    }
  };
  // y-sorted drawables for the other Santas
  M.drawables = () => others().flatMap((r) => (r.away ? [] : r.crew || []).map((q) => ({ y: q.y, draw: (ctx, cx, cy) => drawFriend(ctx, H.art, q, cx, cy) }))).concat(others().map((r) => ({ y: r.pl.y, draw: (ctx, cx, cy, t) => { ctx.save(); if (r.away) ctx.filter = 'grayscale(1) opacity(0.5)'; r.pl.draw(ctx, cx, cy, t); ctx.restore(); } })));
  // names and speech bubbles over the other Santas (after the night lighting, so they're readable)
  M.drawOver = (ctx, cx, cy) => {
    ctx.save();
    ctx.font = '8px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    for (const r of others()) {
      const x = Math.round(r.pl.x - cx), y = Math.round(r.pl.y - cy - 40);
      ctx.fillStyle = '#000000'; ctx.fillText(r.name, x + 1, y + 1);
      ctx.fillStyle = r.pl.dead || r.away ? '#8a8a96' : '#ffd36b'; ctx.fillText(r.name, x, y);
      if (r.away) { ctx.fillStyle = '#ff8a7a'; ctx.fillText('connection lost', x, y - 10); }
      const w = 22, f = Math.max(0, r.pl.hp / (r.pl.maxHp || 1));
      ctx.fillStyle = '#120c14'; ctx.fillRect(x - w / 2 - 1, y + 1, w + 2, 4);
      ctx.fillStyle = '#7dff9a'; ctx.fillRect(x - w / 2, y + 2, Math.max(1, Math.round(w * f)), 2);
      if (r.bubble) drawBubble(ctx, x, y - 10, r.bubble.text, Math.min(1, r.bubble.t * 2));
    }
    ctx.restore();
  };
  // (which way each friend's light points: it follows them round as ours does)
  M.torches = () => others().filter((r) => !r.pl.dead).map((r) => { const p = r.pl, dx = r.tx - p.x, dy = r.ty - p.y, want = Math.hypot(dx, dy) > 3 ? Math.atan2(dy, dx) : { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[p.dir] ?? 0; r.torchA = r.torchA ?? want; r.torchA += Math.atan2(Math.sin(want - r.torchA), Math.cos(want - r.torchA)) * 0.14; return { x: p.x, y: p.y, a: r.torchA }; });
  M.lightSpots = (cx, cy) => others().map((r) => ({ x: r.pl.x - cx, y: r.pl.y - 18 - cy }));

  /* ------------------------------------------------ actions from the game */
  M.say = (text) => { if (talking()) net.send({ t: 'say', text }); };
  M.bossStarted = (id) => { if (talking()) net.send({ t: 'boss', id }); };
  M.keyTaken = (id) => { if (net.role === 'guest') net.send({ t: 'key', id }); };
  M.caveOpened = () => { if (net.role === 'host') net.send({ t: 'cave', won: !!G.flags.won }); };
  const gone = new Set(), give = (u, who) => { if (gone.has(u)) return; gone.add(u); net.send({ t: 'took', u, who }); H.tookItem(u, who === 'host'); };
  M.dropped = (k) => { if (talking()) net.send({ t: 'drop', u: k.u, id: k.id, x: Math.round(k.x), y: Math.round(k.y), p: G.place || '' }); };
  M.takeItem = (u) => { if (!talking()) return false; if (net.role === 'host') give(u, 'host'); else net.send({ t: 'take', u }); return true; };
  // to: a player, 'all', or 'desk' (the judge of a trade, which is the host's game)
  M.trade = (to, m) => {
    if (!talking()) return;
    if (net.role === 'guest') { net.send({ t: 'tr', to, m }); return; }
    if (to === 'desk') H.tradeMsg('host', m, M.name, true); else if (to === 'host') H.tradeMsg('host', m, M.name, false); else if (to === 'all') net.send({ t: 'tr', from: 'host', m }); else net.send({ t: 'tr', from: 'host', m }, to);
  };
  M.go = (w) => { if (net.role === 'host') net.send({ t: 'go', w }); };
  M.krampusBound = () => { if (talking()) net.send({ t: 'bound' }); };
  M.isGuest = () => net.role === 'guest';
  M.isHost = () => net.role === 'host';
  // a guest saves only their own character into their own game
  M.saveFor = (s) => {
    if (net.role !== 'guest' && !M.visiting) return s;
    const own = M.ownSave || {};
    return { ...own, p: s.p, worldVer: own.worldVer ?? s.worldVer };
  };

  M.host = async (name) => {
    M.name = name || 'Santa';
    const code = await net.host();
    setParty();
    H.chat.add(`Hosting! Share this code: ${code}`, 'sys');
    return code;
  };
  M.join = async (code, name) => {
    M.name = name || 'Santa';
    M.ownSave = H.loadSave();
    // the guest's own save is put away before entering someone else's world
    if (!M.ownSave) { H.save(); M.ownSave = H.loadSave(); }
    M.ready = M.joined = M.trouble = false; tHello = 0; lastFlagsJson = ''; M.hostFlags = null; M.hostEncs = null;
    await net.join(code); // (M.update says hello as soon as the line is open)
    G.multiplayer = true;
    M.visiting = true; // until the page reloads into their own world, only the character may be saved
    return prettyCode(net.code);
  };
  function leave(reload, guest) {
    const wasGuest = guest || net.role === 'guest';
    if (wasGuest && net.role === 'guest') H.save(); // character only (saveFor)
    if (net.active) net.leave();
    for (const id of [...remotes.keys()]) remotes.delete(id);
    setParty();
    if (wasGuest || reload) setTimeout(() => location.reload(), reload ? 2500 : 200); // back to your own world
  }
  M.leave = () => leave(false);
  M.status = () => (!net.active ? '' : M.trouble ? 'Connection lost. Reconnecting...' : net.role === 'host' ? `Hosting: ${prettyCode(net.code)}  ·  ${1 + remotes.size} player${remotes.size ? 's' : ''}` : `In ${remotes.get('host')?.name || 'the host'}'s world  ·  ${1 + remotes.size} players`);
  return M;
}
