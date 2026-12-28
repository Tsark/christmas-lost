// Trading at Tinsel's counter, between two players of the same party. Each lays things on the counter; when both have agreed
// to exactly what is lying there, it changes hands. The host's game is the judge (the "desk"), so nothing is ever
// swapped twice or half swapped: an offer that has been agreed to is locked until the desk swaps it or gives it back.
import { GEAR } from './gear.js';
import { sfx } from './audio.js';
export const COUNTER = 6; // things one player can lay down at a time

export function createTrade(H) {
  // H: { mp(), player(), bagMax(), icon(id), describe(id), changed(), save(), say(text), open(): is the Trade page in front of us }
  const here = new Map(); // who else has the Trade page open: id -> name
  const T = { who: null, name: '', state: 'idle', mine: [], theirs: [], locked: null, theyOk: false, pick: null, note: '', from: null };
  const desk = new Map(); // (the host's) who has agreed to what
  const me = () => H.mp().net.myId, send = (to, m) => H.mp().trade(to, m), same = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();
  const clear = (note = '') => { const w = T.who; T.who = null; T.name = ''; T.state = 'idle'; T.mine = []; T.theirs = []; T.theyOk = false; T.pick = null; T.note = note; if (T.locked) { send('desk', { k: 'unok', with: w }); } T.locked = null; };
  // the desk: two agreements that fit each other, and it is done
  function atDesk(from, m) {
    if (m.k === 'unok') { desk.delete(from); if (desk.get(m.with)?.with === from) desk.delete(m.with); for (const id of [from, m.with]) if (id) send(id, { k: 'freed' }); return; }
    if (m.k !== 'ok') return;
    desk.set(from, m); const o = desk.get(m.with);
    if (!o || o.with !== from || !same(o.give, m.get) || !same(o.get, m.give)) return;
    desk.delete(from); desk.delete(m.with); send(from, { k: 'swap', give: m.give, get: m.get }); send(m.with, { k: 'swap', give: o.give, get: o.get });
  }
  const A = {
    T, here,
    on() { if (H.mp().net.active) send('all', { k: 'here', on: true }); }, off() { if (H.mp().net.active) { send('all', { k: 'here', on: false }); if (T.who) send(T.who, { k: 'bye' }); } clear(); },
    left(id) { here.delete(id); desk.delete(id); if (T.who === id || T.from === id) { T.from = null; T.locked = null; clear('They have gone.'); H.changed(); } },
    ask(id) { T.who = id; T.name = here.get(id) || ''; T.state = 'asked'; T.note = ''; send(id, { k: 'ask' }); H.changed(); },
    answer(yes) { const id = T.from; T.from = null; if (!id) return; send(id, { k: yes ? 'yes' : 'no' }); if (yes) { T.who = id; T.name = here.get(id) || T.name; T.state = 'open'; T.mine = []; T.theirs = []; T.note = ''; } H.changed(); },
    // lay something down, or take it back up (i: its place in the backpack)
    put(i) { if (T.state !== 'open' || T.locked) return; const at = T.mine.indexOf(i); if (at >= 0) T.mine.splice(at, 1); else if (T.mine.length < COUNTER) T.mine.push(i); else T.note = `The counter only holds ${COUNTER}.`; T.theyOk = false; send(T.who, { k: 'offer', items: A.ids() }); H.changed(); },
    ids: () => T.mine.map((i) => H.player().bag[i]).filter(Boolean),
    agree() {
      if (T.state !== 'open' || T.locked || (!T.mine.length && !T.theirs.length)) return; const give = A.ids(), get = [...T.theirs], p = H.player();
      if (p.bag.length - give.length + get.length > H.bagMax()) { T.note = 'Your backpack is too full for that.'; H.changed(); return; }
      T.locked = { give, get }; T.note = ''; send(T.who, { k: 'agreed' }); send('desk', { k: 'ok', with: T.who, give, get }); H.changed();
    },
    change() { if (T.locked) { T.note = 'Taking it back...'; send('desk', { k: 'unok', with: T.who }); H.changed(); } },
    stop() { if (T.who) send(T.who, { k: 'bye' }); clear(); H.changed(); },
    // from: who sent it. (Only the host is sent things for the desk)
    recv(from, m, name, forDesk) {
      if (forDesk) { atDesk(from, m); return; }
      const p = H.player();
      if (m.k === 'here') { if (m.on) { const fresh = !here.has(from); here.set(from, name); if (fresh && H.open()) send(from, { k: 'here', on: true }); if (!H.open()) H.say(`${name} is at Tinsel's counter, looking to trade.`); } else { here.delete(from); if (T.who === from || T.from === from) { T.from = null; T.locked = null; clear(`${name} has stepped away from the counter.`); } } }
      else if (m.k === 'ask') { if (T.who === from) { T.state = 'open'; send(from, { k: 'yes' }); } else if (T.who) send(from, { k: 'no' }); else { T.from = from; T.name = name; sfx('bell', 0.6); if (!H.open()) H.say(`${name} would like to trade with you. Open Tinsel's shop, and choose Trade.`); } }
      else if (m.k === 'yes' && T.who === from) { T.state = 'open'; T.mine = []; T.theirs = []; sfx('bell', 0.6); }
      else if (m.k === 'no' && T.who === from) clear(`${name} is busy just now.`);
      else if (m.k === 'bye' && T.who === from) { T.locked = null; clear(`${name} has left the trade.`); }
      else if (m.k === 'offer' && T.who === from) { T.theirs = (Array.isArray(m.items) ? m.items : []).filter((id) => GEAR[id]).slice(0, COUNTER); T.theyOk = false; if (T.locked) A.change(); }
      else if (m.k === 'agreed' && T.who === from) T.theyOk = true;
      else if (m.k === 'freed') { T.locked = null; T.theyOk = false; T.note = ''; }
      else if (m.k === 'swap') { // (what was agreed is in the message, whatever has happened here since)
        for (const id of m.give) { const i = p.bag.indexOf(id); if (i >= 0) p.bag.splice(i, 1); } for (const id of m.get) if (GEAR[id]) p.bag.push(id);
        T.locked = null; T.mine = []; T.theirs = []; T.theyOk = false; T.pick = null; T.note = 'Done! Shake on it.'; sfx('coin'); sfx('level', 0.6); H.save(); H.say(`Traded ${m.give.map((id) => GEAR[id]?.name).join(', ') || 'nothing'} for ${m.get.map((id) => GEAR[id]?.name).join(', ') || 'nothing'}.`);
      }
      H.changed();
    },
    /* the page itself */
    draw(list, info) {
      const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, btn = (text, fn, ok = true, ghost) => { const b = el('button', 'pbtn' + (ghost ? ' ghost' : ''), text); b.disabled = !ok; b.addEventListener('click', fn); return b; };
      const cell = (id, fn, cls = '') => { const b = el('button', 'inv-cell r' + GEAR[id].tier + cls); b.title = GEAR[id].name; b.appendChild(H.icon(id)); b.addEventListener('click', fn); return b; };
      if (T.from) { list.append(el('p', '', `${T.name} would like to trade.`)); const r = el('div', 'btnrow'); r.append(btn('Trade', () => A.answer(true)), btn('Not now', () => A.answer(false), true, true)); list.append(r); }
      else if (T.state === 'idle') {
        list.append(el('p', 'sub2', here.size ? 'At the counter with you:' : 'Nobody else is at the counter. A friend has to open the shop and choose Trade too.'));
        for (const [id, name] of here) { const r = el('div', 'shop-row'); r.append(el('span', 'nm', name), el('span', 'pr', 'Trade')); r.addEventListener('click', () => A.ask(id)); list.append(r); }
      } else if (T.state === 'asked') { list.append(el('p', '', `Waiting for ${T.name}...`), btn('Never mind', () => A.stop(), true, true)); }
      else {
        const side = (title, ids, ok, fn) => { const s = el('div', 'tr-side' + (ok ? ' ok' : '')); s.append(el('p', 'inv-label', title + (ok ? '  (agreed)' : ''))); const g = el('div', 'tr-grid'); for (let k = 0; k < COUNTER; k++) { const id = ids[k]; g.append(id ? cell(id, () => fn(k, id)) : el('div', 'inv-cell empty')); } s.append(g); return s; };
        list.append(side('You give', A.ids(), !!T.locked, (k, id) => { T.pick = id; A.put(T.mine[k]); }), side(`${T.name} gives`, T.theirs, T.theyOk, (k, id) => { T.pick = id; H.changed(); }));
        list.append(el('p', 'inv-label', 'Your backpack (tap to lay something down)')); const g = el('div', 'inv-grid'); H.player().bag.forEach((id, i) => { g.append(cell(id, () => { T.pick = id; if (T.locked) H.changed(); else A.put(i); }, T.mine.includes(i) ? ' laid' : '')); }); if (!H.player().bag.length) list.append(el('p', 'sub2', 'Nothing in the backpack to trade.')); list.append(g);
      }
      const r = el('div', 'btnrow'); if (T.state === 'open') r.append(T.locked ? btn('Change my offer', () => A.change(), true, true) : btn('Agree to this swap', () => A.agree(), T.mine.length + T.theirs.length > 0), btn('Stop trading', () => A.stop(), true, true));
      if (T.note) info.append(el('p', 'tr-note', T.note)); if (T.state === 'open' && T.locked) info.append(el('p', 'sub2', `Waiting for ${T.name} to agree.`)); info.append(r); if (T.pick) { const d = el('div'); d.innerHTML = H.describe(T.pick); info.append(d); } else if (T.state === 'open') info.append(el('p', 'sub2', 'Pick anything on the counter to see what it does.'));
    },
  };
  return A;
}
