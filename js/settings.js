// Player settings (keybinds), stored separately from the saved game.
const KEY = 'christmas-lost-settings-v1';

export const ACTIONS = [
  ['up', 'Move up'], ['down', 'Move down'], ['left', 'Move left'], ['right', 'Move right'],
  ['attack', 'Attack (left-click also works)'],
  ['a1', 'Ability 1'], ['a2', 'Ability 2'], ['a3', 'Ability 3'], ['a4', 'Ability 4'], ['a5', 'Ability 5 (level 20)'], ['a6', 'Ability 6 (level 50)'],
  ['dash', 'Dash'], ['roll', 'Roll'], ['act', 'Interact / talk'],
  ['potion', 'Drink healing potion'], ['gift', 'Throw a wrapped weapon (Part Two)'], ['gear', 'Weapon ability (legendary weapons and finer)'], ['inv', 'Inventory'],
  ['menu', 'Ability menu'], ['map', 'Map'], ['zoomOut', 'See more (zoom out)'], ['zoomIn', 'See less (zoom in)'], ['pause', 'Pause menu'], ['chat', 'Chat'], ['recall', 'Recall to the clearing (after a boss)'],
];

export const DEFAULT_BINDS = {
  up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'],
  attack: ['KeyJ', null],
  a1: ['KeyQ', null], a2: ['KeyR', null], a3: ['KeyT', null], a4: ['KeyF', null], a5: ['KeyZ', null], a6: ['Digit2', null],
  dash: ['ShiftLeft', 'KeyC'], roll: ['Space', 'KeyX'], act: ['KeyE', 'Enter'],
  potion: ['Digit1', 'KeyG'], gift: ['Digit3', null], gear: ['KeyV', null], inv: ['KeyB', null],
  menu: ['KeyI', 'Tab'], map: ['KeyM', null], pause: ['Escape', 'KeyP'], chat: ['KeyY', 'Slash'], recall: ['KeyH', null], zoomOut: ['Minus', 'NumpadSubtract'], zoomIn: ['Equal', 'NumpadAdd'],
};

// a controller's buttons (see pad.js). A is both: it uses whatever the hero stands beside, and rolls when there is nothing there
export const DEFAULT_PADS = {
  attack: ['Pad7', 'Pad2'], act: ['Pad0', null], roll: ['Pad0', null], dash: ['Pad1', null],
  a1: ['Pad3', null], a2: ['Pad5', null], a3: ['Pad4', null], a4: ['Pad6', null], a5: ['Pad11', null], a6: ['Pad10', null],
  potion: ['Pad12', null], gear: ['Pad15', null], gift: ['Pad14', null], menu: ['Pad13', null], inv: [null, null], map: ['Pad8', null], zoomOut: [null, null], zoomIn: [null, null],
};
const FIXED_PADS = { start: ['Pad0'], back: ['Pad9'], pause: ['Pad9'], recall: ['Hold8'] };
export const padsFor = (action) => FIXED_PADS[action] || (settings.pads[action] || []).filter(Boolean);

const clone = (b) => JSON.parse(JSON.stringify(b));

export const settings = {
  binds: clone(DEFAULT_BINDS),
  pads: clone(DEFAULT_PADS),
  padNames: '', // '' goes by the controller; 'abc' or 'ps'
  padKind: 'abc', padOn: false, // (which kind it is, and whether it is what the player is holding: not saved)
  music: 0.5,
  sfx: 0.7,
  zoom: 0, // how much more of the world is on screen (a place in ZOOMS, main.js)
  name: '',
  load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.binds) for (const a in DEFAULT_BINDS) if (Array.isArray(s.binds[a])) this.binds[a] = s.binds[a]; else this.binds[a] = this.binds[a].map((c) => (c && Object.values(s.binds).flat().includes(c) ? null : c)); // (an action newer than these settings: never take a key already in use)
      if (s && s.pads) for (const a in DEFAULT_PADS) if (Array.isArray(s.pads[a])) this.pads[a] = s.pads[a];
      if (s && ['abc', 'ps'].includes(s.padNames)) this.padNames = s.padNames;
      if (s && typeof s.music === 'number') this.music = s.music;
      if (s && typeof s.sfx === 'number') this.sfx = s.sfx;
      if (s && typeof s.name === 'string') this.name = s.name;
      if (s && Number.isInteger(s.zoom)) this.zoom = Math.max(0, Math.min(3, s.zoom));
    } catch { /* ignore */ }
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify({ binds: this.binds, pads: this.pads, padNames: this.padNames, music: this.music, sfx: this.sfx, name: this.name, zoom: this.zoom })); } catch { /* ignore */ } },
  reset() { this.binds = clone(DEFAULT_BINDS); this.pads = clone(DEFAULT_PADS); this.save(); },
  // the same for a controller, except that whatever had the button gets the old one. (Interact may share its button: it only answers beside something)
  bindPad(action, slot, code) {
    const old = this.pads[action][slot];
    for (const a in this.pads) if (code && a !== action && a !== 'act' && action !== 'act') this.pads[a] = this.pads[a].map((c) => (c === code ? old : c));
    this.pads[action][slot] = code; if (code && this.pads[action][1 - slot] === code) this.pads[action][1 - slot] = null;
    this.save();
  },
  // put `code` on action/slot, removing it from wherever else it was bound
  bind(action, slot, code) {
    for (const a in this.binds) this.binds[a] = this.binds[a].map((c) => (c === code ? null : c));
    this.binds[action][slot] = code;
    this.save();
  },
};
settings.load();

const NAMES = {
  Space: 'Space', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt', AltRight: 'R-Alt', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: 'Bksp', CapsLock: 'Caps',
  ArrowUp: '\u2191', ArrowDown: '\u2193', ArrowLeft: '\u2190', ArrowRight: '\u2192', Backquote: '`', Minus: '-', Equal: '=',
  BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\',
};
export function keyName(code) {
  if (!code) return '\u2014';
  if (/^(Pad|Hold)\d/.test(code)) return padName(code);
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  return code;
}
const PAD_NAMES = {
  abc: ['A', 'B', 'X', 'Y', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '\u2191', '\u2193', '\u2190', '\u2192'],
  ps: ['\u2715', '\u25CB', '\u25A1', '\u25B3', 'L1', 'R1', 'L2', 'R2', 'Select', 'Start', 'L3', 'R3', '\u2191', '\u2193', '\u2190', '\u2192'],
};
// tight: for the small boxes at the bottom of the screen, where the arrows need no explaining
export function padName(code, tight) {
  const n = +code.replace(/\D/g, ''), s = PAD_NAMES[settings.padNames || settings.padKind][n] || String(n);
  return (code.startsWith('Hold') ? 'Hold ' : '') + (n >= 12 && !tight ? 'D-pad ' + ['up', 'down', 'left', 'right'][n - 12] : s);
}
// short label for the HUD: the first bound key (or button, for somebody holding a controller)
export function shortKey(action, tight) {
  if (settings.padOn) { const p = padsFor(action)[0]; return p ? padName(p, tight) : '\u2014'; }
  const c = settings.binds[action]?.find(Boolean);
  return keyName(c);
}
