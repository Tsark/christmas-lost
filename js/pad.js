// Game controllers (a Backbone on a phone, or any other pad the browser knows). input.js asks this file what is pressed;
// in play the buttons do what settings.pads says, and in a menu they move a golden frame from button to button.
import { settings } from './settings.js';

const DEAD = 0.22, FULL = 0.92, HOLD = 420;
// a stick at rest is never quite at rest, and never quite reaches its edge
function stick(x = 0, y = 0) {
  const m = Math.hypot(x, y); if (m < DEAD) return { x: 0, y: 0, m: 0 };
  const k = Math.min(1, (m - DEAD) / (FULL - DEAD)); return { x: (x / m) * k, y: (y / m) * k, m: k };
}

export class Pad {
  constructor() { this.id = null; this.down = new Set(); this.L = stick(); this.R = stick(); this.since = {}; this.holds = () => false; }
  // what is down now, and what has just gone down (codes: Pad0 to Pad15; Hold8 is button 8 held for a moment)
  poll(now = performance.now()) {
    let list = []; try { list = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected && p.buttons.length >= 8); } catch { /* not allowed on this page */ }
    const on = (b) => !!b && (b.pressed || b.value > 0.35), busy = (p) => p.buttons.slice(0, 16).some(on) || p.axes.slice(0, 4).some((v) => Math.abs(v) > 0.5);
    let p = list.find((q) => q.index === this.id); const other = list.find((q) => q !== p && busy(q)); if (other && (!p || !busy(p))) p = other; // (whichever one somebody is holding)
    const just = [], down = new Set();
    if (!p) { const lost = this.id !== null; this.id = null; this.down = down; this.L = this.R = stick(); this.since = {}; return { just, used: false, lost }; }
    this.id = p.index; settings.padKind = /dualsense|dualshock|playstation|054c/i.test(p.id) ? 'ps' : 'abc';
    p.buttons.slice(0, 16).forEach((b, i) => { if (on(b)) down.add('Pad' + i); });
    for (const c of down) if (!this.down.has(c)) { if (this.holds(c)) this.since[c] = now; else just.push(c); }
    // a button that also does something when held: a short press only counts once it is let go
    for (const c in this.since) { if (!down.has(c)) { just.push(c); delete this.since[c]; } else if (now - this.since[c] > HOLD) { just.push(c.replace('Pad', 'Hold')); delete this.since[c]; } }
    this.down = down; this.L = stick(p.axes[0], p.axes[1]); this.R = stick(p.axes[2], p.axes[3]);
    return { just, used: just.length > 0 || down.size > 0 || this.L.m > 0.4 || this.R.m > 0.4, lost: false };
  }
}

/* ---- menus ---- */
const CAN = 'button, input, .shop-row, .char-card';
const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && getComputedStyle(e).visibility !== 'hidden'; };
const box = (o) => { if (o.el) { const r = o.el.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; } return { l: o.x - o.r, t: o.y - o.r, r: o.x + o.r, b: o.y + o.r }; };
const mid = (b) => [(b.l + b.r) / 2, (b.t + b.b) / 2];

// H: { layer() -> the screen on top (an element) or null, view(root) -> what it is showing just now, spots(root) -> places drawn on a canvas [{ k, x, y, r, on(), go() }], back(), page(d), map(dt, pad) -> true if the map is open }
export function createPadMenu(input, H) {
  const ring = document.createElement('div'); ring.id = 'padring'; document.body.appendChild(ring);
  let view = '', stack = [], cur = null, last = null, dir = '', wait = 0, spotOn = '', home = null; // home: the thing picked, while the frame is at what can be done with it
  const root = () => stack[stack.length - 1]?.root || null;
  function all(r) {
    const els = [...r.querySelectorAll(CAN)].filter((e) => !e.disabled && !e.matches('.locked, .inv-cell.empty') && seen(e)).map((el) => ({ el }));
    return [...els, ...(H.spots(r) || [])];
  }
  const same = (a, b) => !!a && !!b && (a.el ? a.el === b.el : a.k === b.k);
  function set(o) {
    cur = o; if (!o) return; if (o.el) o.el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); last = box(o); stack[stack.length - 1].cur = o;
    if ((o.k || '') !== spotOn) { spotOn = o.k || ''; if (o.on) o.on(); }
  }
  // the menu was drawn again and the button is gone: whatever stands in its place now
  function again(list) {
    const now = cur && list.find((o) => same(o, cur)); if (now) { if (home && now.el && !now.el.matches('.inv-info .pbtn, .shop-info .pbtn')) home = null; cur = now; last = box(now); return; }
    if (!last || !list.length) { set(first(list)); return; }
    const [x, y] = mid(home || last); home = null; set(list.map((o) => [o, Math.hypot(mid(box(o))[0] - x, mid(box(o))[1] - y)]).sort((a, b) => a[1] - b[1])[0][0]);
  }
  const first = (list) => list.find((o) => o.first) || list.find((o) => o.el && o.el === document.activeElement) || list.find((o) => o.el?.matches('.inv-cell, .shop-row, #volMusic, [data-diff].on')) || list.find((o) => o.el?.matches('.pbtn:not(.ghost), .card')) || list[0] || null;
  function step(list, d) {
    const a = last, [ax, ay] = mid(a), side = d === 'left' || d === 'right', far = d === 'right' || d === 'down' ? 1 : -1; let best = null, bs = 1e9;
    for (const o of list) {
      if (same(o, cur)) continue; const b = box(o), [bx, by] = mid(b), along = (side ? bx - ax : by - ay) * far; if (along < 3) continue;
      const gap = Math.max(0, side ? (far > 0 ? b.l - a.r : a.l - b.r) : far > 0 ? b.t - a.b : a.t - b.b), over = side ? Math.max(0, Math.max(a.t, b.t) - Math.min(a.b, b.b)) : Math.max(0, Math.max(a.l, b.l) - Math.min(a.r, b.r));
      const s = gap + along * 0.1 + (over ? 140 + over * 2.5 : 0) + (side ? Math.abs(by - ay) : Math.abs(bx - ax)) * 0.3; if (s < bs) { bs = s; best = o; }
    }
    if (best) set(best);
    // nothing further that way: show the rest of the page, if there is any
    else if (!side && cur?.el) { const p = scroller(cur.el); if (p) p.scrollTop += far * 60; }
  }
  const scrolls = (e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY);
  const scroller = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) if (scrolls(p)) return p; return null; };
  function press() {
    if (!cur) return; if (!cur.el) { cur.go(); spotOn = ''; return; }
    const e = cur.el; if (e.tagName === 'INPUT') { if (e.type !== 'range') { e.focus(); e.select?.(); } return; }
    // picking a thing goes on to what can be done with it (wear, buy); B comes back
    const pick = e.matches('#invov .inv-cell, #shopList:not(.wide) .shop-row:not(.tick)'), at = box(cur); e.click();
    if (pick) { const b = [...root().querySelectorAll('.inv-info .pbtn, .shop-info .pbtn')].find((q) => !q.disabled && seen(q)); if (b) { home = at; set({ el: b }); } }
  }
  return {
    get cur() { return cur; },
    // true while a menu is open: the buttons then belong to it, and not to the hero
    update(dt, just, pad, woke) {
      const r = H.layer(); document.body.classList.toggle('padmenu', !!r);
      if (r !== root()) {
        const at = stack.findIndex((s) => s.root === r); cur = last = home = null; spotOn = '';
        if (!r) stack = []; else if (at >= 0) stack.length = at + 1; else stack.push({ root: r, cur: null });
        if (r) { const list = all(r), was = stack[stack.length - 1].cur; set(list.find((o) => same(o, was)) || first(list)); } dir = ''; view = r ? H.view(r) : '';
      } else if (r && H.view(r) !== view) { view = H.view(r); spotOn = ''; set(first(all(r))); }
      if (!r) { ring.className = ''; return false; }
      const hit = (n) => just.includes('Pad' + n);
      if (hit(1)) { if (home) { last = home; cur = null; again(all(r).filter((o) => !o.el?.matches('.pbtn'))); } else H.back(); return true; }
      if (H.map(r, dt, pad, hit)) { ring.className = ''; if (hit(4)) H.page(-1); if (hit(5)) H.page(1); return true; }
      if (hit(4)) { H.page(-1); return true; } if (hit(5)) { H.page(1); return true; }
      const list = all(r); again(list); if (hit(0) && cur) { press(); return true; }
      const L = pad.L, D = pad.down, go = D.has('Pad12') ? 'up' : D.has('Pad13') ? 'down' : D.has('Pad14') ? 'left' : D.has('Pad15') ? 'right' : L.m > 0.45 ? (Math.abs(L.x) > Math.abs(L.y) ? (L.x > 0 ? 'right' : 'left') : L.y > 0 ? 'down' : 'up') : '';
      if (woke) { dir = go; wait = 0.6; } else if (go !== dir) { dir = go; wait = go ? 0 : 1; } else wait -= dt;
      if (go && wait <= 0) {
        wait = wait === 0 ? 0.38 : 0.11; const e = cur?.el;
        if (e && e.type === 'range' && (go === 'left' || go === 'right')) { if (go === 'left') e.stepDown(); else e.stepUp(); e.dispatchEvent(new Event('input', { bubbles: true })); } else if (last) step(list, go);
      }
      if (pad.R.m > 0.2) { const s = [...r.querySelectorAll('.inv-info, .shop-info')].find((q) => seen(q) && scrolls(q)) || (cur?.el && scroller(cur.el)) || [...r.querySelectorAll('*')].find((q) => scrolls(q)); if (s) s.scrollTop += pad.R.y * 520 * dt; }
      if (cur) { const b = box(cur); last = b; ring.className = 'on' + (cur.el ? '' : ' round'); ring.style.transform = `translate(${Math.round(b.l) - 5}px, ${Math.round(b.t) - 5}px)`; ring.style.width = Math.round(b.r - b.l) + 10 + 'px'; ring.style.height = Math.round(b.b - b.t) + 10 + 'px'; } else ring.className = '';
      return true;
    },
    hide() { ring.className = ''; stack = []; cur = last = null; spotOn = ''; document.body.classList.remove('padmenu'); },
  };
}
