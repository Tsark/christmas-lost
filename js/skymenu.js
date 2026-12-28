// The ability menu: a winter night, with a snowflake for every ability. Choose one and it fills the sky;
// learn it with one tap on its center, then double-tap its branches and their forks to buy them (or tap once and
// confirm). Undo takes purchases back, newest first. Drag flakes into the bar at the bottom to use them.
import { AB, poolOf, POOL_NAMES, PERKS, SLOT_KEYS, SLOT_LEVELS, slotsAt, branch, blockWhy } from './abilities.js';
import { drawFlake, nodes, partBit, has, disc, poly, hexPts, stroke, FULL, countBits, rgba, iconArt } from './flake.js';
import { statsHtml, abilityRows, rowsHtml } from './stats.js';
import { rng, hexRgb } from './util.js';

const $ = (id) => document.getElementById(id), R = Math.random, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mixc = (a, b, t) => { const p = hexRgb(a), q = hexRgb(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * t)).join(',')})`; };
const JIT = [[0, 3], [2, -5], [-2, 5], [2, -4], [5, 2], [-5, 5], [4, -2], [-4, 4], [-2, 1], [4, 4], [-4, -2], [2, 3]];

export function createSkyMenu(H) {
  // H: { player(), touch(), swapWhy(), changed(), sfx(name, v), keyName(i), heroSprite(), confirm(text, yes), title() }
  const box = $('tree'), cv = $('skyc'), g = cv.getContext('2d'), ui = $('skyui');
  const M = { on: false, view: 'all', tab: 0, cur: null, sel: null, hover: null, drag: null, pick: null, msg: '', msgT: 0, stats: false };
  let W = 0, HH = 0, K = 2, LW = 0, LH = 0, compact = false, bought = [], openT = 0, tapT = 0, tapS = '', bg = null, raf = 0, last = 0, t = 0, zoom = 1, parts = [], flash = null, cache = new Map(), hits = [], L = {};
  const P = () => H.player(), mask = (id) => P().flakes[id] || 0;

  function layout() {
    W = box.clientWidth || innerWidth; HH = box.clientHeight || innerHeight; compact = HH < 560 || W < 900;
    K = compact ? 1 : Math.max(1, Math.floor(Math.min(W / 600, HH / 330))); LW = Math.ceil(W / K); LH = Math.ceil(HH / K);
    cv.width = LW; cv.height = LH; g.imageSmoothingEnabled = false;
    const pw = compact ? 0 : 312, reg = (W - pw) / K, top = (compact ? 44 : 64) / K, bar = (compact ? 74 : 124) / K;
    L = { pw, reg, top, bar, cw: reg / 4, ch: (LH - top - bar) / 3 };
    L.r = Math.min(L.cw * 0.26, L.ch * 0.36); L.slot = compact ? 24 : 24; L.slotY = LH - (compact ? 34 : 62 / K); L.gap = compact ? Math.min(62, reg / 6.1) : 50;
    L.slotX = (i) => reg / 2 + (compact ? 0 : 11) + (i - (SLOT_KEYS.length - 1) / 2) * L.gap;
    const y0 = (compact ? 60 : 132) / K; L.bx = reg / 2; L.br = Math.min(reg * 0.3, (LH - y0 - (compact ? 12 : 26) / K) * 0.485); L.by = y0 + L.br * 1.02;
    box.classList.toggle('compact', compact); paintSky(); cache.clear();
  }
  function paintSky() {
    const c = document.createElement('canvas'); c.width = LW; c.height = LH; const q = c.getContext('2d'), rr = rng(41), stops = ['#070b1f', '#0d1738', '#17305e', '#2c5482'];
    for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x += 2) { const v = (y / LH) * 3, i = Math.min(2, Math.floor(v)), d = ((x / 2 + y) % 2) * 0.12 + ((x / 2) % 2) * 0.06; q.fillStyle = mixc(stops[i], stops[i + 1], Math.max(0, Math.min(1, Math.round((v - i + d) * 7) / 7))); q.fillRect(x, y, 2, 1); }
    for (let i = 0; i < (LW * LH) / 1000; i++) { const b = rr(); q.fillStyle = b > 0.8 ? '#ffffff' : '#8fb0dd'; q.fillRect(Math.floor(rr() * LW), Math.floor(rr() * LH * 0.8), b > 0.93 ? 2 : 1, b > 0.93 ? 2 : 1); }
    const pine = (x, y, h) => { for (let k = 0; k < 4; k++) { const w = h * (0.16 + k * 0.09), yy = y - h + (k * h) / 4.6; poly(q, [[x, yy], [x + w, yy + h * 0.36], [x - w, yy + h * 0.36]], k % 2 ? '#0c1830' : '#0f1f3c'); } };
    for (let x = -10; x < LW + 20; x += 21) pine(x + rr() * 10, LH - 6 + rr() * 6, 26 + rr() * 30);
    for (let x = 0; x < LW; x++) { const y = LH - 13 + Math.sin(x / 50) * 3 + Math.sin(x / 19) * 2; q.fillStyle = '#c9d9ee'; q.fillRect(x, Math.round(y), 1, 40); q.fillStyle = '#f5f9ff'; q.fillRect(x, Math.round(y), 1, 2); }
    bg = c;
  }
  const list = () => (M.tab ? poolOf('all') : poolOf(P().path));
  const place = (i) => [L.cw * (i % 4 + 0.5) + (compact ? 0 : JIT[i][0]), L.top + L.ch * (Math.floor(i / 4) + 0.43) + (compact ? 0 : JIT[i][1])];
  // small flakes are drawn once and kept
  function art(ab, m, r) {
    const k = ab.id + m + ':' + Math.round(r);
    if (!cache.has(k)) { const s = Math.ceil(r * 2.5 + 8), c = document.createElement('canvas'); c.width = c.height = s; drawFlake(c.getContext('2d'), s / 2, s / 2, r, ab, { mask: m }, ab.pal, false); if (cache.size > 90) cache.clear(); cache.set(k, c); }
    return cache.get(k);
  }
  const put = (ab, x, y, r, a = 1) => { const c = art(ab, mask(ab.id), r); g.globalAlpha = a; g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - c.height / 2)); g.globalAlpha = 1; };
  const say = (s) => { M.msg = s; M.msgT = 3; text(); };

  /* ---- drawing ---- */
  function draw(now) {
    raf = requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000 || 0); if (now - last < 24) return; last = now; t += dt;
    if (box.clientWidth !== W || box.clientHeight !== HH) { layout(); text(); }
    if (M.msgT > 0 && (M.msgT -= dt) <= 0) { M.msg = ''; text(); }
    zoom += (1 - zoom) * Math.min(1, dt * 9);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(bg, 0, 0);
    // the northern lights, slowly
    g.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 2; b++) { g.fillStyle = b ? 'rgba(120,90,220,0.07)' : 'rgba(70,230,190,0.08)'; for (let x = 0; x < LW; x += 3) g.fillRect(x, Math.round(LH * (0.1 + b * 0.17) + Math.sin(x / 46 + b * 2 + t * 0.3) * 16), 3, 44 + Math.round(Math.sin(x / 17 + t * 0.7) * 10)); }
    g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 40; i++) { const x = (i * 97.3 + Math.sin(t * 0.5 + i) * 14 + t * 5) % LW, y = (i * 53.7 + t * (9 + (i % 5) * 4)) % LH; g.fillStyle = `rgba(230,240,255,${0.25 + (i % 4) * 0.12})`; g.fillRect(Math.round(x), Math.round(y), i % 6 ? 1 : 2, i % 6 ? 1 : 2); }
    if (M.view === 'all') overview(); else opened();
    for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.vx *= 0.97; g.globalAlpha = Math.max(0, Math.min(1, p.life * 2)); g.fillStyle = p.c; g.fillRect(Math.round(p.x), Math.round(p.y), 2, 2); if (p.f) { g.fillRect(Math.round(p.x) - 2, Math.round(p.y), 6, 1); g.fillRect(Math.round(p.x), Math.round(p.y) - 2, 1, 6); } }
    parts = parts.filter((p) => p.life > 0); g.globalAlpha = 1;
    if (M.drag && M.drag.on) { const ab = AB[M.drag.id]; put(ab, M.drag.x, M.drag.y, Math.min(24, L.r)); }
  }
  function overview() {
    list().forEach((id, i) => {
      const ab = AB[id], [x, y0] = place(i), y = y0 + Math.sin(t * 1.3 + i * 1.7) * 1.6, own = mask(id) & 1, hov = M.hover === id;
      if (own) { g.globalCompositeOperation = 'lighter'; for (let k = 4; k; k--) disc(g, x, y, (L.r * 1.25 * k) / 4, rgba(ab.pal.c, 0.045 + 0.02 * Math.sin(t * 2 + i))); g.globalCompositeOperation = 'source-over'; }
      put(ab, x, y, L.r * (hov ? 1.09 : 1), M.drag && M.drag.on && M.drag.id === id && !M.drag.from ? 0.35 : 1);
      if (mask(id) === FULL) for (let k = 0; k < 8; k++) { const a = t * 0.8 + (k / 8) * 6.28; g.fillStyle = k % 2 ? '#ffffff' : ab.pal.c; g.fillRect(Math.round(x + Math.cos(a) * L.r * 1.17), Math.round(y + Math.sin(a) * L.r * 1.17), 2, 2); }
    });
    const n = slotsAt(P().level), why = H.swapWhy(), want = M.pick || (M.drag && M.drag.on);
    for (let i = 0; i < SLOT_KEYS.length; i++) {
      const x = L.slotX(i), y = L.slotY, id = P().slots[i], lock = i >= n, near = M.drag && M.drag.on && !lock && Math.hypot(M.drag.x - x, M.drag.y - y) < 32, r = L.slot;
      poly(g, hexPts(x, y, r, Math.PI / 6), '#0a1026'); poly(g, hexPts(x, y, r - 2, Math.PI / 6), lock ? '#3a466a' : near || (want && !why && Math.sin(t * 6) > 0) ? '#ffd36b' : id ? AB[id].pal.c : '#56658a'); poly(g, hexPts(x, y, r - 4, Math.PI / 6), lock ? '#161f3c' : '#13224a');
      if (lock) { g.fillStyle = '#7f8fb5'; g.fillRect(x - 6, y - 2, 12, 9); g.fillRect(x - 4, y - 8, 8, 2); g.fillRect(x - 5, y - 7, 2, 5); g.fillRect(x + 3, y - 7, 2, 5); g.fillStyle = '#0c1430'; g.fillRect(x - 1, y + 1, 2, 3); } else if (id) put(AB[id], x, y, r - 7, M.drag && M.drag.on && M.drag.from === i + 1 ? 0.3 : 1);
      if (M.pick && M.pick.slot === i + 1) for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.28 + t * 2; g.fillStyle = '#ffd36b'; g.fillRect(Math.round(x + Math.cos(a) * (r + 3)), Math.round(y + Math.sin(a) * (r + 3)), 2, 2); }
    }
  }
  function opened() {
    const ab = AB[M.cur], m = mask(ab.id), r = L.br * (0.35 + 0.65 * zoom);
    g.globalCompositeOperation = 'lighter'; for (let k = 5; k; k--) disc(g, L.bx, L.by, (r * 1.2 * k) / 5, rgba(ab.pal.c, m & 1 ? 0.03 : 0.012)); g.globalCompositeOperation = 'source-over';
    drawFlake(g, L.bx, L.by, r, ab, { mask: m, sel: M.sel || M.hover }, ab.pal, true);
    const s = M.sel || M.hover;
    if (s) { const [x, y] = spot(s); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28 + t * 2, q = (s[0] < 0 ? L.br / 4.2 : 12) + Math.sin(t * 6) * 1.5; g.fillStyle = i % 2 ? '#ffd36b' : '#ffffff'; g.fillRect(Math.round(x + Math.cos(a) * q) - 1, Math.round(y + Math.sin(a) * q) - 1, 2, 2); } }
    if (flash && (flash.t += 0.03) < 1) { g.globalCompositeOperation = 'lighter'; const [x, y] = spot(flash.s), q = L.br * (0.2 + flash.t * 0.9); g.fillStyle = rgba(ab.pal.c, 0.9 * (1 - flash.t)); for (let i = 0; i < 90; i++) { const a = (i / 90) * 6.28; g.fillRect(Math.round(x + Math.cos(a) * q), Math.round(y + Math.sin(a) * q), 3, 3); } disc(g, x, y, 26 * (1 - flash.t), rgba(ab.pal.hi, 0.6 * (1 - flash.t))); g.globalCompositeOperation = 'source-over'; }
    if (m === FULL && R() < 0.3) spray(L.bx + (R() - 0.5) * L.br * 2, L.by + (R() - 0.5) * L.br * 2, 1, ab.pal.x, 12);
  }
  const spot = (s) => { if (s[0] < 0) return [L.bx, L.by]; const n = nodes(AB[M.cur].type).find((q) => q.arm === s[0] && q.fork === s[1]); return [L.bx + n.x * L.br, L.by + n.y * L.br]; };
  const spray = (x, y, n, cols, sp) => { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (0.3 + R()); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 0.6 + R() * 0.9, c: cols[i % cols.length], f: R() < 0.35 }); } };

  /* ---- words and buttons ---- */
  const at = (x, y, w, html, cls = '', al = 'center') => `<div class="sk ${cls}" style="left:${Math.round(x)}px;top:${Math.round(y)}px;width:${w}px;text-align:${al}">${html}</div>`;
  function text() {
    if (!M.on) return;
    const p = P(), pts = p.points, o = [];
    if (M.view === 'all') {
      o.push(`<div class="sk-head"><h2>Abilities</h2><div class="sk-tabs"><button class="sk-tab ${M.tab ? '' : 'on'}" data-tab="0">${esc(POOL_NAMES[p.path])}</button><button class="sk-tab ${M.tab ? 'on' : ''}" data-tab="1">For Everyone</button></div><span class="sk-pts">${pts} point${pts === 1 ? '' : 's'}</span>${undoable() ? '<button class="pbtn ghost undo" data-do="undo">Undo</button>' : ''}</div>`);
      list().forEach((id, i) => { const [x, y] = place(i), m = mask(id); o.push(at(x * K - 90, (y + L.r * 1.12) * K + 3, 180, `${esc(AB[id].name)}${m & 1 ? '' : AB[id].type === 'p' ? '<br><i>passive</i>' : ''}`, m & 1 ? 'nm own' : 'nm')); });
      const n = slotsAt(p.level);
      for (let i = 0; i < SLOT_KEYS.length; i++) { const id = p.slots[i], lab = i >= n ? `level ${SLOT_LEVELS[i]}` : id && AB[id].type === 'p' ? 'passive' : H.touch() ? i + 1 : H.keyName(i); o.push(at(L.slotX(i) * K - 45, (L.slotY + L.slot) * K - 3, 90, `<b>${lab}</b>`, 'key')); }
      const why = H.swapWhy(), hint = M.msg || (why ? why : M.pick ? (M.pick.slot ? `${AB[M.pick.id].name}: choose another slot, or take it out.` : `Choose a slot for ${AB[M.pick.id].name}.`) : H.pad() ? `${H.pad()} opens a snowflake.` : compact ? 'Tap a snowflake to open it.' : 'Drag snowflakes into the slots to use them. Only selected abilities count.');
      o.push(`<div class="sk-hint">${esc(hint)}</div>`);
      if (M.hover && !compact && !M.drag) o.push(card(M.hover, list().indexOf(M.hover)));
      o.push(`<div class="sk-foot">${M.pick ? (M.pick.slot ? '<button class="pbtn" data-do="off">Take out</button>' : '') + '<button class="pbtn ghost" data-do="nopick">Cancel</button>' : ''}${compact && M.pick ? '' : compact ? '<button class="pbtn ghost" data-do="stats">Stats</button>' : '<button class="pbtn ghost" data-do="reset">Start over</button>'}<button class="pbtn ghost" data-do="close">Close</button></div>`);
    } else {
      const ab = AB[M.cur], m = mask(ab.id), si = p.slots.indexOf(ab.id), cast = ab.type === 'p' ? (si >= 0 ? 'Passive, selected' : 'Passive') : si >= 0 ? `Cast with: ${H.keyName(si)}` : m & 1 ? 'Not in a slot yet' : 'Not learned yet';
      o.push(`<div class="sk-head big"><button class="pbtn ghost" data-do="back">Back</button><div><h2>${esc(ab.name)}</h2><em>${esc(cast)}</em></div><span class="sk-pts">${pts} point${pts === 1 ? '' : 's'}</span>${undoable() ? '<button class="pbtn ghost undo" data-do="undo">Undo</button>' : ''}</div>`);
      if (!compact) o.push(`<p class="sk-desc">${esc(ab.desc)} Upgrades: ${ab.br.map((_, i) => branch(ab, i).name).join(', ')}.</p>`);
      for (let a = 0; a < 6; a++) { const [x, y] = [L.bx + Math.cos(-Math.PI / 2 + (a * Math.PI) / 3) * L.br * 1.13, L.by + Math.sin(-Math.PI / 2 + (a * Math.PI) / 3) * L.br * 1.13], n = has(m, a, -1) ? 1 + [0, 1, 2].filter((f) => has(m, a, f)).length : 0, side = a === 0 || a === 3 ? 0 : a < 3 ? 1 : -1, w = 150; o.push(at(side > 0 ? x * K : side < 0 ? x * K - w : x * K + 16, y * K - (a === 0 ? -14 : a === 3 ? 58 : 12), w, `${esc(branch(ab, a).name)}<br><b>${n} of 4</b>`, 'arm' + (n ? ' own' : ''), side < 0 ? 'right' : 'left')); }
      const s = M.sel || M.hover || [-1, -1]; o.push(tip(ab, m, s, pts, !M.sel && !M.hover));
      const free = M.sel && !blockWhy(m, s[0], s[1], pts);
      o.push(`<div class="sk-buy">${M.msg ? `<span class="sk-say">${esc(M.msg)}</span>` : ''}${free ? '<button class="pbtn gold" data-do="buy">Confirm purchase</button><button class="pbtn ghost" data-do="cancel">Cancel</button>' : m & 1 && !M.sel ? `<button class="pbtn ${si >= 0 ? 'ghost' : 'gold'}" data-do="${si >= 0 ? 'unequip' : 'equip'}">${si >= 0 ? 'Take out of its slot' : 'Select this ability'}</button>` : M.sel ? '<button class="pbtn ghost" data-do="cancel">Cancel</button>' : ''}</div>`);
    }
    if (!compact || M.stats) o.push(`<aside class="sk-stats ${compact ? 'over' : ''} ${M.view === 'all' ? '' : 'short'}"><div class="who"><canvas id="skyHero" width="24" height="36"></canvas><div><b>${esc(H.title())}</b><em>Level ${p.level}</em><small>${esc(POOL_NAMES[p.path])}</small></div></div>${statsHtml(p)}<p class="perk">${esc((PERKS[p.path] || [])[1] || '')}</p>${compact ? '<button class="pbtn ghost" data-do="stats">Close</button>' : ''}</aside>`);
    ui.innerHTML = o.join('');
    const hc = $('skyHero'); if (hc) { const im = H.heroSprite(); if (im) { hc.width = im.width; hc.height = im.height; hc.getContext('2d').drawImage(im, 0, 0); } }
  }
  // what a part does, and what it changes
  function tip(ab, m, s, pts, idle) {
    const [a, f] = s, B = a < 0 ? null : branch(ab, a), name = a < 0 ? ab.name : f < 0 ? B.name : B.forks[f][0], body = a < 0 ? (compact ? ab.desc : 'The heart of the ability.') : f < 0 ? B.stem : B.forks[f][1], why = blockWhy(m, a, f, pts), own = why === 'Yours';
    // the true totals, everything counted: what it would come to, and by how much that differs from now
    const need = m | 1 | (f >= 0 ? partBit(a, -1) : 0), rows = a < 0 ? abilityRows(P(), ab, own ? null : 0, m | 1, true) : own ? abilityRows(P(), ab, m & ~partBit(a, f), m) : abilityRows(P(), ab, need, need | partBit(a, f)), ch = rowsHtml(rows);
    const [x, y] = spot(s), w = compact ? (idle && own ? 178 : 210) : 250, right = x * K < (W - L.pw) * 0.5, rx = W - L.pw - w - 14;
    let px = compact ? (right ? rx : 14) : x * K + 26 > rx ? x * K - w - 30 : x * K + 26, py = compact ? 58 : Math.min(y * K + 14, HH - 170 - rows.length * 22); if (!compact && a < 0) { px = 20; py = 136; }
    return `<div class="sk-tip${idle ? ' idle' : ''}" style="left:${Math.round(px)}px;top:${Math.round(py)}px;width:${w}px"><b>${esc(name)}</b>${idle && own && compact ? '' : `<p>${esc(body)}</p>`}${ch}<em>${own ? (a < 0 ? 'Your totals now' : 'Yours: this is what it adds') : why ? esc(why) : `Costs 1 point. ${H.pad() ? `Press ${H.pad()} twice to ${a < 0 ? 'learn' : 'buy'} it.` : H.touch() ? (a < 0 ? 'Tap the center to learn it.' : 'Double-tap to buy.') : a < 0 ? 'Click to learn it.' : 'Double-click to buy.'}`}</em></div>`;
  }

  // the sky, with the pointer resting on a snowflake: what it does now (or would, once learned)
  function card(id, i) {
    const ab = AB[id], m = mask(id), own = m & 1, rows = abilityRows(P(), ab, own ? null : 0, m | 1, true), [x, y] = place(i), w = 270, h = 130 + rows.length * 22;
    const px = x * K + L.r * K + 12 + w > W - L.pw ? x * K - L.r * K - 12 - w : x * K + L.r * K + 12;
    return `<div class="sk-tip" style="left:${Math.round(Math.max(8, px))}px;top:${Math.round(Math.max(8, Math.min(y * K - 60, HH - h)))}px;width:${w}px"><b>${esc(ab.name)}</b><p>${esc(ab.desc)}</p>${rowsHtml(rows)}<em>${own ? 'Your totals now.' : 'Once learned.'} ${H.pad() ? H.pad() + ' opens it.' : 'Click to open.'}</em></div>`;
  }

  /* ---- doing things ---- */
  function equip(id, i) {
    const p = P(), why = H.swapWhy(); if (why) return say(why);
    if (!(mask(id) & 1)) return say('Learn it first: open the snowflake and buy its center.');
    if (i >= slotsAt(p.level)) return say(`That slot opens at level ${SLOT_LEVELS[i]}.`);
    const s = p.slots.slice(), was = s.indexOf(id); if (was >= 0) s[was] = s[i]; s[i] = id; setSlots(s, was < 0 ? [i] : [i, was]);
    spray(L.slotX(i), L.slotY, 26, AB[id].pal.x, 90); H.sfx('coin');
  }
  function setSlots(s, touched) { const p = P(), f = p.hp / p.maxHp; p.slots = s; for (const i of touched) { const id = s[i]; p.uses[SLOT_KEYS[i]] = id && AB[id].type === 'a' ? { n: 0, t: 2 } : undefined; if (id && AB[id].type === 'a') { p.cdMax[SLOT_KEYS[i]] = 2; p.cd[SLOT_KEYS[i]] = 2; } } p.touchKit(); p.hp = Math.max(1, Math.min(p.maxHp, Math.round(f * p.maxHp))); M.pick = null; H.changed(); text(); }
  function off(id) { const why = H.swapWhy(); if (why) return say(why); const i = P().slots.indexOf(id); if (i < 0) return; const s = P().slots.slice(); s[i] = null; setSlots(s, [i]); H.sfx('click'); }
  function buy() {
    const p = P(), ab = AB[M.cur], s = M.sel; if (!s) return; const m = mask(ab.id), why = blockWhy(m, s[0], s[1], p.points); if (why) return say(why);
    const f = p.hp / p.maxHp; p.learn(ab.id, s[0], s[1], partBit(s[0], s[1])); bought.push({ id: ab.id, arm: s[0], fork: s[1], mid: !!H.swapWhy() }); p.touchKit(); p.hp = Math.max(1, Math.min(p.maxHp, Math.round(f * p.maxHp)));
    const [x, y] = spot(s), full = mask(ab.id) === FULL; flash = { s, t: 0 }; spray(x, y, full ? 220 : 60, ab.pal.x, full ? 260 : 150); H.sfx(full ? 'finale' : 'spell', 1); if (s[0] < 0) H.sfx('level', 0.6);
    M.sel = null; M.hover = null; M.msg = '';
    if (s[0] < 0 && !H.swapWhy()) { const i = p.slots.findIndex((v, k) => !v && k < slotsAt(p.level)); if (i >= 0) { const q = p.slots.slice(); q[i] = ab.id; setSlots(q, [i]); say(ab.type === 'a' ? `Learned, and ready on ${H.keyName(i)}.` : 'Learned, and selected.'); } }
    if (full) say(`${ab.name} is complete.`);
    H.changed(); text();
  }
  // the newest purchase that can still be taken back (starting over or changing path makes older ones meaningless)
  function undoable() {
    for (; bought.length; bought.pop()) {
      const b = bought[bought.length - 1], m = mask(b.id), forks = b.arm < 0 ? 0 : 7 << (7 + b.arm * 3);
      if (has(m, b.arm, b.fork) && !(b.arm < 0 ? m !== 1 : b.fork < 0 && m & forks)) return b;
    }
    return null;
  }
  function undo() {
    const b = undoable(), p = P(), why = H.swapWhy(); if (!b) return; if (why && !b.mid) return say(why); // (in a guardian fight, only what was bought in it)
    const ab = AB[b.id], f = p.hp / p.maxHp, left = mask(b.id) & ~partBit(b.arm, b.fork), B = b.arm < 0 ? null : branch(ab, b.arm);
    bought.pop(); p.flakes = { ...p.flakes, [b.id]: left }; if (!left) delete p.flakes[b.id]; p.points++;
    const i = p.slots.indexOf(b.id); if (!left && i >= 0) { p.slots = p.slots.slice(); p.slots[i] = null; p.uses[SLOT_KEYS[i]] = undefined; }
    p.touchKit(); p.hp = Math.max(1, Math.min(p.maxHp, Math.round(f * p.maxHp)));
    M.sel = M.hover = M.pick = null; H.sfx('click'); H.changed(); say(`Taken back: ${ab.name}${B ? ', ' + (b.fork < 0 ? B.name : B.forks[b.fork][0]) : ''}.`);
  }
  addEventListener('keydown', (e) => { if (M.on && (e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) undo(); } }, true);
  const open = (id) => { openT = performance.now(); M.view = 'one'; M.cur = M.was = id; M.sel = M.hover = M.pick = null; M.msg = ''; zoom = 0; flash = null; H.sfx('magic', 0.6); text(); };
  const back = () => { M.view = 'all'; M.cur = M.sel = M.hover = null; M.msg = ''; text(); };
  ui.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); H.sfx('click', 0.5);
    if (b.dataset.tab) { M.tab = +b.dataset.tab; M.hover = null; return text(); }
    const d = b.dataset.do;
    if (d === 'close') H.close(); else if (d === 'back') back(); else if (d === 'buy') buy(); else if (d === 'undo') undo(); else if (d === 'cancel') { M.sel = null; text(); } else if (d === 'nopick') { M.pick = null; text(); } else if (d === 'stats') { M.stats = !M.stats; text(); }
    else if (d === 'off') off(M.pick.id); else if (d === 'unequip') off(M.cur); else if (d === 'equip') { const id = M.cur, why = H.swapWhy(); if (why) return say(why); back(); M.pick = { id }; text(); }
    else if (d === 'reset') { const why = H.swapWhy(); if (why) return say(why); H.confirm('Take every point back and start your snowflakes over?', () => { const p = P(); p.points += p.spent(); p.flakes = {}; bought = []; setSlots([null, null, null, null, null], [0, 1, 2, 3, 4]); }); }
  });
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / K, (e.clientY - r.top) / K]; };
  const flakeAt = (x, y) => { const l = list(); for (let i = 0; i < l.length; i++) { const [px, py] = place(i); if (Math.hypot(x - px, y - py) < L.r * 1.15) return l[i]; } return null; };
  const slotAt = (x, y) => { for (let i = 0; i < SLOT_KEYS.length; i++) if (Math.hypot(x - L.slotX(i), y - L.slotY) < L.slot + 6) return i; return -1; };
  const partAt = (x, y) => { if (Math.hypot(x - L.bx, y - L.by) < L.br / 4) return [-1, -1]; let best = null, bd = compact ? 30 : Math.max(12, 26 / K); for (const n of nodes(AB[M.cur].type)) { const d = Math.hypot(x - L.bx - n.x * L.br, y - L.by - n.y * L.br); if (d < bd) { bd = d; best = [n.arm, n.fork]; } } if (best) return best; for (const n of nodes(AB[M.cur].type)) if (n.fork < 0) { const a = Math.max(0, Math.min(1, ((x - L.bx) * n.x + (y - L.by) * n.y) / (L.br * (n.x * n.x + n.y * n.y)))); if (a > 0.3 && Math.hypot(x - L.bx - n.x * L.br * a, y - L.by - n.y * L.br * a) < 8) return [n.arm, -1]; } return null; };
  cv.addEventListener('pointerdown', (e) => {
    const [x, y] = pos(e); if (M.stats && compact) { M.stats = false; return text(); }
    if (M.view === 'all') { const s = slotAt(x, y), id = s >= 0 ? P().slots[s] : flakeAt(x, y); M.drag = { id, x, y, x0: x, y0: y, on: false, from: s >= 0 && id ? s + 1 : 0, slot: s }; cv.setPointerCapture?.(e.pointerId); }
    else {
      const now = performance.now(); if (now - openT < 400) return; // the second half of a double click that opened this flake
      const s = partAt(x, y), k = String(s), twice = s && k === tapS && now - tapT < 450; tapS = twice ? '' : k; tapT = now;
      M.sel = s; M.hover = null; M.msg = ''; if (s && !twice) H.sfx('click', 0.5);
      if (s && (twice || (s[0] < 0 && !(mask(M.cur) & 1)))) { buy(); if (s[0] < 0) tapS = ''; }
      text();
    }
  });
  cv.addEventListener('pointermove', (e) => {
    const [x, y] = pos(e), d = M.drag;
    if (d) { d.x = x; d.y = y; if (!d.on && d.id && Math.hypot(x - d.x0, y - d.y0) > 7) { d.on = true; M.pick = null; if (!(mask(d.id) & 1)) { M.drag = null; say('Learn it first: open the snowflake and buy its center.'); } } return; }
    if (e.pointerType === 'touch') return;
    const h = M.view === 'all' ? flakeAt(x, y) : M.sel ? M.hover : partAt(x, y);
    if (String(h) !== String(M.hover)) { M.hover = h; cv.style.cursor = h ? 'pointer' : ''; text(); }
  });
  function tapSlot(i) {
    const id = P().slots[i];
    if (M.pick) return M.pick.slot === i + 1 ? ((M.pick = null), text()) : equip(M.pick.id, i);
    if (id) M.pick = { id, slot: i + 1 }; else return say(i >= slotsAt(P().level) ? `This slot opens at level ${SLOT_LEVELS[i]}.` : H.pad() ? 'Open a snowflake and choose Select.' : 'Drag a snowflake here, or open one and choose Select.');
    return text();
  }
  // the places a controller can go to in the picture itself (see pad.js), in the page's own measure
  function spots() {
    if (!M.on || (M.stats && compact)) return []; const q = cv.getBoundingClientRect(), S = (k, x, y, r, on, go, more) => ({ k, x: q.left + x * K, y: q.top + y * K, r: r * K, on, go, ...more });
    if (M.view === 'all') {
      const slots = P().slots.slice(0, slotsAt(P().level)).map((_, i) => S('s' + i, L.slotX(i), L.slotY, L.slot, () => { if (M.hover) { M.hover = null; text(); } }, () => tapSlot(i), { first: M.pick && !M.pick.slot && i === 0 }));
      return M.pick ? slots : [...list().map((id, i) => { const [x, y] = place(i); return S('f' + id, x, y, L.r, () => { M.hover = id; text(); }, () => open(id), { first: list().includes(M.was) ? id === M.was : i === 0 }); }), ...slots];
    }
    const part = (a, f, r) => { const [x, y] = spot([a, f]); return S(`n${a},${f}`, x, y, r, () => { M.sel = null; M.hover = [a, f]; M.msg = ''; text(); }, () => { if (M.sel && String(M.sel) === String([a, f])) return buy(); const why = blockWhy(mask(M.cur), a, f, P().points); if (why) return say(why); M.sel = [a, f]; H.sfx('click', 0.5); text(); }, { first: a < 0 }); };
    return [part(-1, -1, L.br / 4.6), ...nodes(AB[M.cur].type).map((n) => part(n.arm, n.fork, 9))];
  }
  const up = (e) => {
    const d = M.drag; M.drag = null; if (!d) return; const [x, y] = pos(e), s = slotAt(x, y);
    if (d.on) { if (s >= 0) equip(d.id, s); else if (d.from) off(d.id); text(); return; }
    if (d.slot >= 0) return tapSlot(d.slot);
    if (d.id) open(d.id); else if (M.pick) { M.pick = null; text(); }
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { M.drag = null; });

  return Object.assign(M, {
    show() { M.on = true; M.view = 'all'; M.pick = M.sel = M.hover = M.drag = null; M.msg = ''; M.stats = false; box.classList.add('on'); layout(); text(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); },
    hide() { M.on = false; box.classList.remove('on'); cancelAnimationFrame(raf); ui.innerHTML = ''; },
    // Esc: one step back. true if there was a step to take
    stepBack() { if (M.stats && compact) { M.stats = false; text(); return true; } if (M.sel) { M.sel = null; text(); return true; } if (M.view !== 'all') { back(); return true; } if (M.pick) { M.pick = null; text(); return true; } return false; },
    enter() { if (M.sel) buy(); }, spots, tabTo(i) { M.tab = i; M.hover = null; text(); }, open, refresh: text, drawOnce: () => { cancelAnimationFrame(raf); draw((last += 30) + 30); }, buy, equip,
  });
}
