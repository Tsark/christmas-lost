// Wild things: hares, foxes, deer, birds and an owl or two. createWilds keeps them all over the big forest (only the
// ones near the hero exist), createLife fills the lobby, together with the people of Merrymeet out for a walk.
// Each player's game has its own; they are scenery, and nothing here can be hurt.
import { PixBuf, col, rng, hash2 } from './util.js';
import { mirror } from './chars.js';
const { hypot, cos, sin, round, floor, abs, min, max, PI } = Math, R = Math.random, K = (h) => col(h), INK = K('#1f1a1c');

/* ---- drawing them, once ---- */
const pix = (w, h, fn) => { const pb = new PixBuf(w, h); fn(pb); pb.outline(INK); const r = pb.toCanvas(); return { right: r, left: mirror(r) }; };
// (outline() paints the outermost pixels, so each shape is drawn one pixel fat)
const hare = (hop) => pix(18, 16, (p) => {
  const w = K('#f4f7fb'), s = K('#cfd8e6'), y = hop ? -1 : 0;
  p.ellipse(7, 10 + y, 5.2, 3.8, w); p.ellipse(12.5, 7.5 + y, 3.2, 3, w); p.rect(10, 0 + y + 1, 3, 6, w); p.rect(13, 1 + y + 1, 2, 5, s); p.circle(2.5, 10 + y, 1.8, w);
  if (hop) { p.rect(1, 12, 5, 2, w); p.rect(11, 12, 4, 2, s); } else { p.rect(4, 12, 6, 3, s); p.rect(10, 12, 3, 3, w); }
  p.set(13, 7 + y, INK); p.set(15, 9 + y, K('#e8a0a8'));
});
const fox = (f, sit) => pix(28, 20, (p) => {
  const o = K('#e8843a'), d = K('#b85f24'), w = K('#f5f1ea'), leg = K('#3a2a26');
  if (sit) { p.ellipse(13, 13, 5, 5.5, o); p.ellipse(15, 14, 2.6, 4, w); p.thick(9, 17, 3, 16, 4, o); p.circle(3, 15, 2, w); p.rect(14, 16, 3, 3, leg); p.ellipse(17, 6.5, 4.4, 3.4, o); p.poly([[14, 4], [15, 0], [18, 4]], d); p.rect(20, 7, 4, 2, w); p.set(18, 6, INK); p.set(23, 7, INK); return; }
  p.ellipse(13, 9.5, 7, 3.6, o); p.ellipse(13, 11.5, 5, 1.6, w); p.thick(7, 9, 2, 6 + (f % 2), 4, o); p.circle(2, 5 + (f % 2), 2, w);
  const a = [[9, 17], [8, 18], [9, 17], [11, 16]][f], b = [[17, 9], [18, 8], [17, 9], [16, 11]][f]; for (const x of [a[0], a[1] - 1, b[0], b[1]]) p.rect(x, 12, 2, 6, leg);
  p.ellipse(20.5, 6.5, 4, 3.2, o); p.poly([[18, 5], [19, 0], [22, 5]], d); p.rect(23, 7, 4, 2, w); p.set(21, 6, INK); p.set(26, 7, INK);
});
const deer = (f, eat) => pix(38, 40, (p) => {
  const b = K('#a9764c'), d = K('#7f5636'), l = K('#e9d8bf'), h = K('#d8c5a0');
  p.ellipse(15, 21, 9.5, 5.6, b); p.ellipse(15, 24, 7, 2.2, l); p.circle(5.5, 18.5, 2, l); for (const [x, y] of [[11, 18], [15, 17], [19, 19], [13, 21]]) p.set(x, y, l);
  const st = [[8, 11, 20, 23], [7, 12, 19, 24], [8, 11, 20, 23], [9, 10, 21, 22]][f]; for (const x of st) { p.rect(x, 24, 2, 12, d); p.rect(x, 36, 2, 2, INK); }
  if (eat) { p.thick(23, 20, 28, 28, 5, b); p.ellipse(30, 31, 4.6, 2.8, b); p.rect(33, 31, 3, 2, d); p.set(30, 30, INK); p.thick(27, 28, 22, 24, 1.6, h); p.thick(26, 27, 25, 22, 1.6, h); return; }
  p.thick(22, 19, 27, 10, 5.4, b); p.ellipse(29.5, 9, 4.6, 3, b); p.rect(33, 9, 3, 2, d); p.set(30, 8, INK); p.poly([[25, 8], [22, 5], [27, 6]], b);
  p.thick(27, 6, 25, 1, 1.6, h); p.thick(25, 3, 22, 1, 1.6, h); p.thick(29, 6, 31, 1, 1.6, h); p.thick(30, 3, 34, 1, 1.6, h);
});
const bird = (f, c = '#d8433b', q = '#a52f2a') => pix(13, 12, (p) => { const a = K(c), d = K(q); p.ellipse(6, 7, 3.6, 2.8, a); p.circle(9, 4.6, 2.2, a); p.poly([[7, 3], [8, 0], [10, 3]], a); p.rect(1, 6, 3, 2, d); p.set(11, 5, K('#f0c94e')); p.set(9, 4, INK); if (f === 1) p.poly([[3, 6], [5, 0], [8, 6]], d); else if (f === 2) p.poly([[3, 6], [5, 11], [8, 7]], d); else p.rect(4, 6, 4, 2, d); });
const owl = (shut) => pix(16, 19, (p) => { const w = K('#f4f7fb'), s = K('#c9d3e2'), y = K('#f0c94e'); p.ellipse(8, 11, 5, 6.4, w); p.ellipse(8, 5.5, 4.8, 4, w); for (const [a, b] of [[5, 11], [8, 12], [11, 11], [6, 14], [10, 14], [4, 9], [12, 9]]) p.set(a, b, s); if (shut) { p.rect(5, 6, 2, 1, s); p.rect(9, 6, 2, 1, s); } else { p.rect(5, 5, 2, 2, y); p.rect(9, 5, 2, 2, y); p.set(6, 6, INK); p.set(9, 6, INK); } p.rect(7, 7, 2, 2, K('#8a6448')); p.rect(6, 17, 1, 1, y); p.rect(9, 17, 1, 1, y); });
// the villagers wear the Elf's cut in colours of their own
const COATS = [['#3f6fb0', '#26477a', '#6fa0dc'], ['#b8443c', '#7a2a26', '#dc7a6a'], ['#7a5aa8', '#4e3874', '#a888d4'], ['#c98a34', '#8a5a1c', '#ecb866'], ['#3f8f8a', '#24605c', '#6fc4bc']];
function recolor(set, [a, b, c]) {
  const from = { '#3f9a4a': a, '#24602c': b, '#6dc070': c }, map = new Map(Object.entries(from).map(([k, v]) => [K(k), K(v)])), out = {};
  for (const d in set) out[d] = set[d].map((im) => { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); const id = g.getImageData(0, 0, cv.width, cv.height), px = new Uint32Array(id.data.buffer); for (let i = 0; i < px.length; i++) if (map.has(px[i])) px[i] = map.get(px[i]); g.putImageData(id, 0, 0); return cv; });
  return out;
}
let ART = null;
function sprites(art) {
  if (ART) return ART;
  return (ART = { hare: [hare(false), hare(true)], fox: [0, 1, 2, 3].map((f) => fox(f)), foxSit: fox(0, true), deer: [0, 1, 2, 3].map((f) => deer(f)), deerEat: deer(0, true), red: [0, 1, 2].map((f) => bird(f)), blue: [0, 1, 2].map((f) => bird(f, '#5f8fd8', '#3a5f9a')), owl: [owl(false), owl(true)], folk: COATS.map((c) => recolor(art.heroes.elf.set, c)) });
}
export const critterArt = sprites;

/* ---- how they live ---- */
const TALK = [
  ['"Left foot first onto the sigil. It isn\'t a rule. It\'s just what everybody does."'],
  ['"I\'ve seen a boy with a paper bird beat a thing twice the size of my house."', '"He said sorry afterwards. Twice."'],
  ['"The straw men don\'t mind. We asked."'],
  ['"My grandmother was a Captain. She got it all from throwing snowballs."'],
  ['"If you hear bells and there aren\'t any bells, somebody has just gone up a title."'],
  ['"When the storm closes in, go toward the middle. That\'s true of most storms, I find."'],
];
const NAMES = ['Oskar', 'Tilde', 'Bram', 'Signe', 'Mattis'];

// how any of them move, flee and are drawn. all: the list they live in; wildAt(c): somewhere for a bird to come down
function living(world, A, all, wildAt) {
  function step(c, dt, sp, tx, ty) {
    const dx = tx - c.x, dy = ty - c.y, L = hypot(dx, dy); if (L < 3) return true;
    const vx = (dx / L) * sp * dt, vy = (dy / L) * sp * dt; let hit = 0;
    if (c.bird && c.z > 4) { c.x += vx; c.y += vy; } else { if (!world.hitBox(c.x + vx, c.y, 4, 3, c.x, c.y)) c.x += vx; else hit++; if (!world.hitBox(c.x, c.y + vy, 4, 3, c.x, c.y)) c.y += vy; else hit++; }
    if (abs(dx) > 2) c.left = dx < 0; if (c.kind === 'folk') c.dir = abs(dx) > abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
    return hit === 2;
  }
  return {
    all,
    update(dt, people) {
      for (const c of all) {
        c.t -= dt; if (c.still) { continue; }
        // whoever comes too close, too fast
        let near = null, nd = c.shy || 0; if (nd) for (const p of people) { const d = hypot(p.x - c.x, p.y - c.y); if (d < nd) { nd = d; near = p; } }
        if (c.up > 0) { c.up -= dt; c.z = min(150, c.z + dt * 95); c.x += c.fx * dt; c.y += c.fy * dt; c.anim += dt * 18; c.moving = true; if (c.up <= 0) { const [x, y] = wildAt(c); c.x = c.tx = c.hx = x; c.y = c.ty = c.hy = y; c.z = 150; c.land = 1; } continue; }
        if (c.land) { c.z = max(0, c.z - dt * 80); c.anim += dt * 18; c.moving = true; if (!c.z) c.land = 0; continue; }
        if (near && !(c.flee > 0)) {
          const a = Math.atan2(c.y - near.y, c.x - near.x) + (R() - 0.5) * 0.7;
          if (c.bird) { c.up = 2.4; c.fx = cos(a) * 95; c.fy = sin(a) * 50 - 20; c.left = c.fx < 0; continue; }
          c.flee = 1.1 + R() * 0.6; c.tx = c.x + cos(a) * 170; c.ty = c.y + sin(a) * 130;
        }
        const run = c.flee > 0; if (run) c.flee -= dt;
        if (c.t <= 0 && !run) { c.t = 2 + R() * (c.kind === 'folk' ? 5 : 4); c.sit = R() < 0.45; if (!c.sit) { const r = c.kind === 'folk' ? 130 : c.bird ? 26 : 80; for (let k = 0; k < 8; k++) { const x = c.hx + (R() - 0.5) * r * 2, y = c.hy + (R() - 0.5) * r * 1.5; if (!world.blocked(x, y)) { c.tx = x; c.ty = y; break; } } } }
        const chat = c.kind === 'folk' && people[0] && hypot(people[0].x - c.x, people[0].y - c.y) < 30, still = chat || (hypot(c.tx - c.x, c.ty - c.y) < 4);
        if (chat) { c.dir = abs(people[0].x - c.x) > abs(people[0].y - c.y) ? (people[0].x < c.x ? 'left' : 'right') : people[0].y < c.y ? 'up' : 'down'; c.tx = c.x; c.ty = c.y; }
        c.moving = !still; if (!still) { if (step(c, dt, c.sp * (run ? (c.kind === 'deer' ? 3.4 : 1.9) : 1), c.tx, c.ty)) { c.tx = c.x; c.ty = c.y; } c.anim += dt * (run ? 14 : 7); }
        if (run && !c.moving) { c.hx = c.x; c.hy = c.y; }
        if (c.it) { c.it.x = c.x; c.it.y = c.y + 2; }
      }
    },
    drawables: (cx, cy, w, h) => all.filter((c) => c.x > cx - 40 && c.x < cx + w + 40 && c.y > cy - 20 && c.y < cy + h + 180).map((c) => ({ y: c.y, draw: (ctx, ox, oy, t) => {
      const x = round(c.x - ox), y = round(c.y - oy), side = c.left ? 'left' : 'right'; let im, dy = 0;
      if (c.kind === 'folk') im = A.folk[c.k][c.dir][c.moving ? floor(c.anim) % 4 : 1];
      else if (c.kind === 'hare') { im = A.hare[c.moving ? floor(c.anim * 0.7) % 2 : 0][side]; dy = c.moving ? round(abs(sin(c.anim * 0.7 * PI)) * 5) : 0; }
      else if (c.kind === 'fox') im = (c.moving ? A.fox[floor(c.anim) % 4] : c.sit ? A.foxSit : A.fox[0])[side];
      else if (c.kind === 'deer') im = (c.moving ? A.deer[floor(c.anim) % 4] : c.sit ? A.deerEat : A.deer[0])[side];
      else if (c.kind === 'owl') { im = A.owl[sin(t * 0.7 + c.x) > 0.985 || sin(t * 0.21 + c.x) > 0.6 ? 1 : 0][side]; }
      else im = A[c.kind][c.z > 0 ? 1 + (floor(c.anim) % 2) : 0][side];
      if (c.z < 40) { ctx.fillStyle = 'rgba(20,30,60,0.22)'; const s = c.kind === 'deer' ? 11 : c.kind === 'folk' ? 7 : c.bird ? 3 : 6; if (!c.still) ctx.fillRect(x - s, y - 1, s * 2, 3); }
      const peck = c.bird && !c.moving && sin(t * 5 + c.hx) > 0.7 ? 1 : 0; ctx.drawImage(im, x - (im.width >> 1), y - im.height + 2 - dy - round(c.z) + peck);
    } })),
  };
}

export function createLife(world, art) {
  const A = sprites(art), all = [], ok = (x, y) => !world.blocked(x, y) && world.free(x, y, 6);
  const place = (x, y, r) => { for (let k = 0; k < 60; k++) { const a = R() * 6.28, d = R() * r, q = [x + cos(a) * d, y + sin(a) * d * 0.8]; if (ok(...q)) return q; } return [x, y]; };
  const wildAt = () => { for (let k = 0; k < 200; k++) { const a = R() * 6.28, d = 0.42 + R() * 0.5, x = world.cx + cos(a) * world.rx * d, y = world.cy + sin(a) * world.ry * d; if (ok(x, y)) return [x, y]; } return [world.cx, world.cy - 200]; };
  const add = (o) => { all.push(Object.assign({ t: R() * 3, anim: R() * 4, left: R() < 0.5, tx: o.x, ty: o.y, hx: o.x, hy: o.y, z: 0 }, o)); return o; };
  for (let k = 0; k < 9; k++) { const [x, y] = wildAt(); add({ kind: 'hare', x, y, sp: 74, shy: 78 }); }
  for (let k = 0; k < 4; k++) { const [x, y] = wildAt(); add({ kind: 'fox', x, y, sp: 52, shy: 60 }); }
  world.rests.forEach((q, i) => { for (let k = 0; k < (i ? 2 : 3); k++) { const [x, y] = place(q.x, q.y, 70); add({ kind: 'deer', x, y, sp: 34, shy: 70 }); } });
  for (let k = 0; k < 6; k++) { const [x, y] = k < 3 ? place(world.cx + (k - 1) * 150, world.cy + 130, 90) : wildAt(), kind = k % 2 ? 'blue' : 'red'; for (let j = 0; j < 3; j++) { const [bx, by] = place(x, y, 26); add({ kind, x: bx, y: by, sp: 100, shy: 66, bird: true }); } }
  for (const o of world.outer) for (let k = 0; k < 2; k++) { const [x, y] = place(o.x + (k ? 170 : -170), o.y + 60, 90); add({ kind: 'hare', x, y, sp: 74, shy: 78 }); }
  for (const s of world.sigils.slice(0, 3)) add({ kind: 'owl', x: s.deck.x - 54, y: s.deck.y + 6.2, z: 44, sp: 0, still: true });
  for (let k = 0; k < 5; k++) { const h = world.homes[k], [x, y] = place(h.x, h.y + 40, 40); const p = add({ kind: 'folk', x, y, sp: 38, k, name: NAMES[k], dir: 'down' }); all[all.length - 1].it = world.interact[world.interact.push({ x, y, r: 22, label: 'Talk', who: NAMES[k], say: TALK, n: k, text: ['...'] }) - 1]; void p; }

  return {
    ...living(world, A, all, wildAt),
    // the next thing a villager has to say
    talk(it) { const l = it.say[it.n % it.say.length]; it.n += 1; return l.map((text) => ({ who: it.who, text: text.replace(/^"|"$/g, '') })); },
  };
}

/* ---------------------------------------------------------------- the big forest */
// Every patch of forest has the same animals each time you come by. They are made as the hero comes near (always out of
// sight) and forgotten once he is far away.
const PATCH = 430, NEAR = 700, FAR = 980;
export function createWilds(world, art) {
  const A = sprites(art), all = [], live = new Map(), lamps = world.props.filter((p) => p.kind === 'lamp' && hash2(p.x, p.y) < 0.3);
  const ok = (x, y) => x > 200 && y > 200 && x < world.W - 200 && y < world.H - 200 && !world.hitBox(x, y, 8, 5) && !world.zoneAt(x, y)?.boss;
  const land = (c) => { for (let k = 0; k < 40; k++) { const a = R() * 6.28, d = 60 + R() * 260, x = c.x + cos(a) * d, y = c.y + sin(a) * d; if (ok(x, y)) return [x, y]; } return [c.hx, c.hy]; };
  const L = living(world, A, all, land);
  function fill(i, j) {
    const r = rng(((i * 7349) ^ (j * 9151)) + 77), mine = [], at = (x, y, w) => { for (let k = 0; k < 26; k++) { const qx = x + (r() - 0.5) * w, qy = y + (r() - 0.5) * w; if (ok(qx, qy)) return [qx, qy]; } return null; };
    const put = (kind, n, sp, shy, more) => { const c = at((i + 0.5) * PATCH, (j + 0.5) * PATCH, PATCH * 0.9); if (!c) return; for (let k = 0; k < n; k++) { const q = at(c[0], c[1], n > 1 ? 90 : 20); if (!q) continue; const o = { kind, x: q[0], y: q[1], tx: q[0], ty: q[1], hx: q[0], hy: q[1], z: 0, t: R() * 3, anim: R() * 4, left: R() < 0.5, sp, shy, ...more }; all.push(o); mine.push(o); } };
    const q = r();
    if (q < 0.3) put('hare', 1 + floor(r() * 2), 74, 84); else if (q < 0.42) put('fox', 1, 52, 74); else if (q < 0.62) put('deer', 2 + floor(r() * 2), 34, 92);
    if (r() < 0.42) put(r() < 0.5 ? 'red' : 'blue', 2 + floor(r() * 3), 100, 66, { bird: true });
    for (const p of lamps) if (floor(p.x / PATCH) === i && floor(p.y / PATCH) === j) { const o = { kind: 'owl', x: p.x, y: p.y + 0.2, z: 44, still: true, t: 0, anim: 0 }; all.push(o); mine.push(o); }
    return mine;
  }
  return {
    all, drawables: L.drawables,
    // (x, y): what the screen is centred on; people: whoever they might run from
    update(dt, x, y, people) {
      const i0 = floor((x - NEAR) / PATCH), i1 = floor((x + NEAR) / PATCH), j0 = floor((y - NEAR) / PATCH), j1 = floor((y + NEAR) / PATCH);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = i + ',' + j; if (live.has(k) || hypot((i + 0.5) * PATCH - x, (j + 0.5) * PATCH - y) > NEAR) continue; live.set(k, { i, j, mine: fill(i, j) }); }
      for (const [k, q] of live) if (hypot((q.i + 0.5) * PATCH - x, (q.j + 0.5) * PATCH - y) > FAR) { live.delete(k); for (const c of q.mine) { const n = all.indexOf(c); if (n >= 0) all.splice(n, 1); } }
      L.update(dt, people);
    },
  };
}
