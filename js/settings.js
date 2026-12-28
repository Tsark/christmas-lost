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

const clone = (b) => JSON.parse(JSON.stringify(b));

export const settings = {
  binds: clone(DEFAULT_BINDS),
  music: 0.5,
  sfx: 0.7,
  zoom: 0, // how much more of the world is on screen (a place in ZOOMS, main.js)
  name: '',
  load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s && s.binds) for (const a in DEFAULT_BINDS) if (Array.isArray(s.binds[a])) this.binds[a] = s.binds[a]; else this.binds[a] = this.binds[a].map((c) => (c && Object.values(s.binds).flat().includes(c) ? null : c)); // (an action newer than these settings: never take a key already in use)
      if (s && typeof s.music === 'number') this.music = s.music;
      if (s && typeof s.sfx === 'number') this.sfx = s.sfx;
      if (s && typeof s.name === 'string') this.name = s.name;
      if (s && Number.isInteger(s.zoom)) this.zoom = Math.max(0, Math.min(3, s.zoom));
    } catch { /* ignore */ }
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify({ binds: this.binds, music: this.music, sfx: this.sfx, name: this.name, zoom: this.zoom })); } catch { /* ignore */ } },
  reset() { this.binds = clone(DEFAULT_BINDS); this.save(); },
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
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num' + code.slice(6);
  return code;
}
// short label for the HUD: the first bound key
export function shortKey(action) {
  const c = settings.binds[action]?.find(Boolean);
  return keyName(c);
}
