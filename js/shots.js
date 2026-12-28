// How bullets look: shared by the guardians and the creatures on their roads.
/* ------------------------------------------------------------------ bullet looks
   Each is drawn centred on (x, y). The damaging core is smaller than the drawing. */
export const LOOK = {
  ping: (ctx, x, y) => { ctx.fillStyle = '#1d3f8a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#7fe9ff'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 2, 2); },
  alert: (ctx, x, y) => { ctx.fillStyle = '#7a1010'; ctx.fillRect(x - 4, y - 4, 8, 8); ctx.fillStyle = '#ff3a3a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 2, 2, 3); ctx.fillRect(x - 1, y + 2, 2, 1); },
  glass: (ctx, x, y) => { ctx.fillStyle = '#2a4a7a'; ctx.fillRect(x - 2, y - 3, 5, 6); ctx.fillStyle = '#d8eeff'; ctx.fillRect(x - 1, y - 2, 3, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 2, 1, 2); },
  light: (ctx, x, y) => { ctx.fillStyle = 'rgba(191,233,255,0.6)'; ctx.fillRect(x - 4, y - 1, 8, 2); ctx.fillRect(x - 1, y - 4, 2, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 2, 4, 4); },
  packet: (ctx, x, y, p) => {
    ctx.fillStyle = '#0a2a12'; ctx.fillRect(x - 3, y - 4, 7, 9);
    ctx.fillStyle = (p && p.red) ? '#ff5a5a' : '#6dff8a';
    if ((p && p.bit) ?? ((x + y) & 1)) { ctx.fillRect(x, y - 3, 1, 7); ctx.fillRect(x - 1, y - 2, 1, 1); }
    else { ctx.fillRect(x - 1, y - 3, 3, 1); ctx.fillRect(x - 1, y + 3, 3, 1); ctx.fillRect(x - 2, y - 2, 1, 5); ctx.fillRect(x + 2, y - 2, 1, 5); }
  },
  mail: (ctx, x, y) => { ctx.fillStyle = '#3a3a46'; ctx.fillRect(x - 5, y - 4, 10, 8); ctx.fillStyle = '#f1f5fa'; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillStyle = '#d8433b'; ctx.fillRect(x - 3, y - 2, 1, 1); ctx.fillRect(x + 2, y - 2, 1, 1); ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 1, y - 1, 1, 1); ctx.fillRect(x - 1, y, 2, 1); },
  nut: (ctx, x, y) => { ctx.fillStyle = '#262a31'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#a8adb8'; ctx.fillRect(x - 2, y - 3, 4, 6); ctx.fillRect(x - 3, y - 2, 6, 4); ctx.fillStyle = '#262a31'; ctx.fillRect(x - 1, y - 1, 2, 2); },
  fire: (ctx, x, y) => { ctx.fillStyle = '#d8432b'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x - 2, y - 3, 4, 5); ctx.fillStyle = '#ffd36b'; ctx.fillRect(x - 1, y - 1, 2, 2); },
  blob: (ctx, x, y) => { ctx.fillStyle = '#2e170a'; ctx.fillRect(x - 3, y - 3, 7, 7); ctx.fillStyle = '#6b3a1f'; ctx.fillRect(x - 2, y - 3, 5, 6); ctx.fillRect(x - 3, y - 2, 7, 4); ctx.fillStyle = '#c9a54a'; ctx.fillRect(x - 1, y - 2, 2, 1); },
  bill: (ctx, x, y) => { ctx.fillStyle = '#1f4a26'; ctx.fillRect(x - 5, y - 3, 10, 6); ctx.fillStyle = '#7fbf6a'; ctx.fillRect(x - 4, y - 2, 8, 4); ctx.fillStyle = '#1f4a26'; ctx.fillRect(x - 1, y - 1, 2, 2); },
  snowball: (ctx, x, y) => { ctx.fillStyle = '#5b7aa8'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9); ctx.fillStyle = '#f5f8fc'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#c9d6e6'; ctx.fillRect(x, y, 2, 2); },
  boulder: (ctx, x, y) => {
    // a giant rolling snowball (its core still only hits within its hitbox)
    for (let k = -12; k <= 12; k++) { const w = Math.round(Math.sqrt(144 - k * k)); ctx.fillStyle = '#5b7aa8'; ctx.fillRect(x - w - 1, y + k, w * 2 + 2, 1); ctx.fillStyle = k > 4 ? '#c9d6e6' : '#f5f8fc'; ctx.fillRect(x - w, y + k, w * 2, 1); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 6, y - 7, 4, 3);
  },
  icicle: (ctx, x, y) => { ctx.fillStyle = '#2a4a7a'; ctx.fillRect(x - 2, y - 4, 4, 8); ctx.fillStyle = '#bfe9ff'; ctx.fillRect(x - 1, y - 4, 2, 7); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 3, 1, 3); },
  carrot: (ctx, x, y) => { ctx.fillStyle = '#7a3a10'; ctx.fillRect(x - 4, y - 2, 8, 4); ctx.fillStyle = '#e8862a'; ctx.fillRect(x - 3, y - 1, 7, 2); ctx.fillStyle = '#3f7a4a'; ctx.fillRect(x - 5, y - 2, 2, 1); ctx.fillRect(x - 5, y + 1, 2, 1); },
  coal: (ctx, x, y) => { ctx.fillStyle = '#ff3a2a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#2a2a30'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.fillStyle = '#ff8a2a'; ctx.fillRect(x - 1, y - 1, 1, 1); },
  // the valley (Part Two)
  wool: (ctx, x, y) => { ctx.fillStyle = '#5b6f90'; ctx.fillRect(x - 4, y - 3, 8, 6); ctx.fillRect(x - 3, y - 4, 6, 8); ctx.fillStyle = '#e3eaf4'; ctx.fillRect(x - 3, y - 3, 3, 3); ctx.fillRect(x, y - 2, 3, 3); ctx.fillRect(x - 2, y, 4, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 2, y - 3, 1, 1); },
  froth: (ctx, x, y) => { ctx.fillStyle = '#6a7488'; ctx.fillRect(x - 3, y - 3, 7, 7); ctx.fillStyle = '#f4f2e8'; ctx.fillRect(x - 2, y - 3, 5, 6); ctx.fillRect(x - 3, y - 2, 7, 4); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 2, 2, 1); },
  spit: (ctx, x, y, p) => { const a = p && p.vx !== undefined ? Math.atan2(p.vy, p.vx) : 0, c = Math.cos(a), s = Math.sin(a); for (let i = -7; i <= 7; i++) { ctx.fillStyle = '#3a2a2a'; ctx.fillRect(Math.round(x + c * i) - 1, Math.round(y + s * i) - 1, 3, 3); } for (let i = -7; i <= 7; i++) { ctx.fillStyle = i > 4 ? '#ffffff' : i < -4 ? '#c4524a' : '#c9d2de'; ctx.fillRect(Math.round(x + c * i), Math.round(y + s * i), 1, 1); } },
  rock: (ctx, x, y) => { ctx.fillStyle = '#2a2e3a'; ctx.fillRect(x - 6, y - 5, 12, 11); ctx.fillRect(x - 5, y - 6, 9, 13); ctx.fillStyle = '#6d7688'; ctx.fillRect(x - 5, y - 5, 10, 9); ctx.fillStyle = '#98a3b6'; ctx.fillRect(x - 4, y - 5, 5, 4); ctx.fillStyle = '#e6eef8'; ctx.fillRect(x - 4, y - 6, 6, 1); },
  ham: (ctx, x, y) => { ctx.fillStyle = '#3a1a16'; ctx.fillRect(x - 5, y - 6, 10, 12); ctx.fillStyle = '#a84a3a'; ctx.fillRect(x - 4, y - 5, 8, 9); ctx.fillStyle = '#e0b090'; ctx.fillRect(x - 3, y - 4, 3, 4); ctx.fillStyle = '#efe6d2'; ctx.fillRect(x - 1, y + 5, 3, 4); },
  // the cave under it
  dust: (ctx, x, y) => { ctx.fillStyle = '#4a3a56'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9); ctx.fillStyle = '#b89ac8'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#ecd8f4'; ctx.fillRect(x - 2, y - 2, 3, 2); },
  key: (ctx, x, y, p) => { const a = p && p.vx !== undefined ? Math.atan2(p.vy, p.vx) : 0, c = Math.cos(a), s = Math.sin(a); for (const [w, q, m] of [[4, '#2a1e10', 1], [2, '#e6c46e', 0]]) { ctx.fillStyle = q; for (let i = -5; i <= 6; i++) ctx.fillRect(Math.round(x + c * i - w / 2), Math.round(y + s * i - w / 2), w, w); ctx.fillRect(Math.round(x - c * 6) - 3 - m, Math.round(y - s * 6) - 3 - m, 6 + m * 2, 6 + m * 2); } ctx.fillStyle = '#2a1e10'; ctx.fillRect(Math.round(x - c * 6) - 1, Math.round(y - s * 6) - 1, 2, 2); },
  wax: (ctx, x, y) => { ctx.fillStyle = '#6a5428'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9); ctx.fillStyle = '#ead9a4'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#fffbe6'; ctx.fillRect(x - 2, y - 2, 2, 2); },
  flame: (ctx, x, y) => { ctx.fillStyle = '#8a2a14'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillStyle = '#ff7a2a'; ctx.fillRect(x - 3, y - 4, 6, 8); ctx.fillStyle = '#ffd36b'; ctx.fillRect(x - 2, y - 2, 4, 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, 2, 2); },
  blue: (ctx, x, y) => { ctx.fillStyle = '#142a6a'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillStyle = '#4a8aff'; ctx.fillRect(x - 3, y - 4, 6, 8); ctx.fillStyle = '#b8e0ff'; ctx.fillRect(x - 2, y - 2, 4, 5); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y, 2, 2); },
  plank: (ctx, x, y, p) => { const a = (p ? p.age || 0 : 0) * 9, c = Math.cos(a), s = Math.sin(a); for (const [w, q] of [[6, '#1f140e'], [4, '#8c6546']]) { ctx.fillStyle = q; for (let i = -8; i <= 8; i += 2) ctx.fillRect(Math.round(x + c * i - w / 2), Math.round(y + s * i - w / 2), w, w); } },
  // the ogress's kitchen
  bone: (ctx, x, y, p) => { const a = (p ? p.age || 0 : 0) * 11 + (p ? p.vx || 0 : 0), c = Math.cos(a), s = Math.sin(a); for (const [m, q] of [[1, '#2a2018'], [0, '#efe2c0']]) { ctx.fillStyle = q; for (let i = -5; i <= 5; i++) ctx.fillRect(Math.round(x + c * i) - 1 - m, Math.round(y + s * i) - 1 - m, 2 + m * 2, 2 + m * 2); for (const e of [-6, 6]) for (const o of [-2, 2]) ctx.fillRect(Math.round(x + c * e - s * o) - 1 - m, Math.round(y + s * e + c * o) - 1 - m, 3 + m * 2, 3 + m * 2); } },
  soup: (ctx, x, y) => { ctx.fillStyle = '#4a2410'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9); ctx.fillStyle = '#d8783a'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#ffd08a'; ctx.fillRect(x - 2, y - 2, 2, 2); },
  hex: (ctx, x, y) => { ctx.fillStyle = '#2c1450'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillRect(x - 3, y - 4, 6, 9); ctx.fillStyle = '#b06aff'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#f2e3ff'; ctx.fillRect(x - 1, y - 2, 2, 4); ctx.fillRect(x - 2, y - 1, 4, 2); },
  wisp: (ctx, x, y) => { ctx.fillStyle = '#5a1a3a'; ctx.fillRect(x - 6, y - 5, 12, 10); ctx.fillRect(x - 5, y - 6, 10, 12); ctx.fillStyle = '#ff5a8a'; ctx.fillRect(x - 5, y - 4, 10, 8); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 3, y - 2, 2, 3); ctx.fillRect(x + 1, y - 2, 2, 3); },
  tater: (ctx, x, y) => { ctx.fillStyle = '#17110f'; ctx.fillRect(x - 6, y - 5, 12, 10); ctx.fillRect(x - 5, y - 6, 10, 12); ctx.fillStyle = '#3b2f25'; ctx.fillRect(x - 5, y - 4, 10, 8); ctx.fillStyle = '#52402e'; ctx.fillRect(x - 4, y - 4, 4, 3); ctx.fillStyle = '#8a9a5a'; ctx.fillRect(x + 2, y - 7, 2, 3); },
  sprout: (ctx, x, y) => { ctx.fillStyle = '#2a3418'; ctx.fillRect(x - 4, y - 3, 8, 7); ctx.fillStyle = '#8fae4e'; ctx.fillRect(x - 3, y - 3, 6, 6); ctx.fillStyle = '#dcecA0'; ctx.fillRect(x - 2, y - 2, 2, 3); },
};

// warnings waiting to be drawn again above the dark (bosses.js puts them here, combat.js draws them)
export const echo = { on: false, list: [] };
