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
};
