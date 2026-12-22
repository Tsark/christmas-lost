// The chat box. Plain text becomes a speech bubble over the speaker's head (in multiplayer, every
// player sees it); a line starting with "/" is an admin command, handled by main.js.
const $ = (id) => document.getElementById(id);
const LOG_MAX = 40, LOG_SHOW = 10; // seconds a line stays readable once the box is closed

export class Chat {
  constructor({ onSay, onCommand, onOpen, onClose }) {
    this.onSay = onSay; this.onCommand = onCommand; this.onOpen = onOpen; this.onClose = onClose;
    this.open = false; this.lines = []; this.history = []; this.hi = -1;
    this.box = $('chat'); this.log = $('chatlog'); this.input = $('chatin');
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); this.submit(); }
      else if (e.key === 'Escape') { e.preventDefault(); this.close(); }
      else if (e.key === 'ArrowUp' && this.history.length) { e.preventDefault(); this.hi = Math.min(this.history.length - 1, this.hi + 1); this.input.value = this.history[this.history.length - 1 - this.hi]; }
      else if (e.key === 'ArrowDown') { e.preventDefault(); this.hi = Math.max(-1, this.hi - 1); this.input.value = this.hi < 0 ? '' : this.history[this.history.length - 1 - this.hi]; }
    });
    this.input.addEventListener('keyup', (e) => e.stopPropagation());
    this.input.addEventListener('blur', () => { if (this.open && !this.keepFocus) setTimeout(() => this.open && document.activeElement !== this.input && this.close(), 0); });
  }
  show(prefill = '') {
    if (this.open) return;
    this.open = true; this.hi = -1;
    this.box.classList.add('on', 'typing');
    this.input.value = prefill;
    this.onOpen && this.onOpen();
    this.input.focus();
    setTimeout(() => { this.input.focus(); this.input.setSelectionRange(prefill.length, prefill.length); }, 0);
    this.render();
  }
  close() {
    if (!this.open) return;
    this.open = false;
    this.box.classList.remove('typing');
    this.input.blur();
    this.onClose && this.onClose();
    this.render();
  }
  submit() {
    const text = this.input.value.trim();
    this.input.value = '';
    if (text) {
      this.history.push(text); if (this.history.length > 30) this.history.shift();
      if (text.startsWith('/')) {
        this.add(text, 'cmd');
        let out;
        try { out = this.onCommand(text.slice(1)); } catch (err) { out = `That command failed: ${err.message}`; }
        for (const l of [].concat(out || [])) this.add(l, 'sys');
      } else this.onSay(text.slice(0, 120));
    }
    this.close();
  }
  // a line in the log: kind is 'say' (with a name), 'sys' or 'cmd'
  add(text, kind = 'sys', who = '') {
    this.lines.push({ text, kind, who, t: performance.now() });
    if (this.lines.length > LOG_MAX) this.lines.shift();
    this.render();
  }
  clear() { this.lines = []; this.render(); }
  render() {
    const now = performance.now();
    const show = this.open ? this.lines.slice(-12) : this.lines.filter((l) => now - l.t < LOG_SHOW * 1000).slice(-6);
    this.box.classList.toggle('on', this.open || show.length > 0);
    this.log.innerHTML = '';
    for (const l of show) {
      const d = document.createElement('div');
      d.className = 'cl ' + l.kind;
      if (l.who) { const b = document.createElement('b'); b.textContent = l.who + ': '; d.appendChild(b); }
      d.appendChild(document.createTextNode(l.text));
      this.log.appendChild(d);
    }
  }
  // fade old lines while the box is closed
  tick() { if (!this.open && this.lines.length && Math.floor(performance.now() / 500) !== this.lastTick) { this.lastTick = Math.floor(performance.now() / 500); this.render(); } }
}

// A speech bubble over someone's head, drawn on the game canvas.
export function drawBubble(ctx, x, y, text, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const maxW = 132, words = text.split(/\s+/), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
    if (lines.length === 4) break;
  }
  if (cur && lines.length < 4) lines.push(cur);
  if (lines.length === 4 && words.join(' ').length > lines.join(' ').length) lines[3] = lines[3].replace(/.{0,2}$/, '..');
  const w = Math.ceil(Math.min(maxW, Math.max(...lines.map((l) => ctx.measureText(l).width)))) + 8, h = lines.length * 10 + 6;
  const bx = Math.round(x - w / 2), by = Math.round(y - h - 6);
  ctx.fillStyle = '#120c14'; ctx.fillRect(bx - 1, by, w + 2, h); ctx.fillRect(bx, by - 1, w, h + 2);
  ctx.fillStyle = '#f5f1ea'; ctx.fillRect(bx, by, w, h);
  ctx.fillStyle = '#120c14'; ctx.fillRect(Math.round(x) - 2, by + h, 5, 1); ctx.fillRect(Math.round(x) - 1, by + h + 1, 3, 1); ctx.fillRect(Math.round(x), by + h + 2, 1, 2);
  ctx.fillStyle = '#f5f1ea'; ctx.fillRect(Math.round(x) - 1, by + h - 1, 3, 1); ctx.fillRect(Math.round(x), by + h, 1, 2);
  ctx.fillStyle = '#2b1d1d';
  lines.forEach((l, i) => ctx.fillText(l, bx + 4, by + 4 + i * 10));
  ctx.restore();
}
