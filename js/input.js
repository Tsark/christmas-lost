// Keyboard + mouse + touch input. Keyboard bindings come from settings (rebindable in Options).
import { settings } from './settings.js';
const FIXED = { start: ['Enter', 'Space'], back: ['Escape'] };
const codesFor = (action) => FIXED[action] || (settings.binds[action] || []).filter(Boolean);

export class Input {
  constructor() {
    this.keys = new Set();
    this.just = new Set();
    this.taps = new Set();
    this.heldBtns = new Set();
    this.stick = { x: 0, y: 0, id: null, bx: 0, by: 0 };
    this.anyTap = false;
    this.mouseDown = false;
    this.touchMode = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;

    addEventListener('keydown', (e) => {
      // typing in the chat box (or any text field) never moves Santa
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (this.capture) { e.preventDefault(); const cb = this.capture; this.capture = null; cb(e.code); return; }
      if (!this.keys.has(e.code)) this.just.add(e.code);
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code) && !(e.target && e.target.tagName === 'BUTTON' && e.code === 'Space')) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; this.heldBtns.clear(); });

    const zone = document.getElementById('stickzone');
    const base = document.getElementById('stick');
    const knob = document.getElementById('knob');
    const RAD = 46;
    zone.addEventListener('pointerdown', (e) => {
      this.anyTap = true;
      if (this.stick.id !== null) return;
      this.stick.id = e.pointerId;
      this.stick.bx = e.clientX; this.stick.by = e.clientY;
      zone.setPointerCapture(e.pointerId);
      base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px';
      knob.style.transform = 'translate(-50%,-50%)';
      base.classList.add('on');
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - this.stick.bx, dy = e.clientY - this.stick.by;
      const L = Math.hypot(dx, dy);
      if (L > RAD) { dx = (dx / L) * RAD; dy = (dy / L) * RAD; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      const m = Math.hypot(dx, dy) / RAD;
      this.stick.x = m > 0.18 ? dx / RAD : 0;
      this.stick.y = m > 0.18 ? dy / RAD : 0;
    });
    const end = (e) => {
      if (e.pointerId !== this.stick.id) return;
      this.stick.id = null; this.stick.x = 0; this.stick.y = 0;
      base.classList.remove('on');
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);

    for (const b of document.querySelectorAll('[data-act]')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.anyTap = true;
        this.taps.add(b.dataset.act);
        this.heldBtns.add(b.dataset.act);
        b.classList.add('down');
      });
      const up = () => { b.classList.remove('down'); this.heldBtns.delete(b.dataset.act); };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('pointerleave', up);
    }
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') this.setTouch(true);
      this.anyTap = true;
    });
    // desktop: left-click attacks toward the cursor (hold to keep swinging)
    const cv = document.getElementById('c');
    cv.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      this.click = { x: e.clientX, y: e.clientY };
      this.mouse = { x: e.clientX, y: e.clientY };
      this.mouseDown = true;
      this.taps.add('attack');
    });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.mouse = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') this.mouseDown = false; });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  setTouch(on) {
    if (this.touchMode === on) return;
    this.touchMode = on;
    document.body.classList.toggle('touch', on);
  }

  pressed(action) {
    if (this.taps.has(action)) return true;
    return codesFor(action).some((k) => this.just.has(k));
  }

  held(action) {
    if (this.heldBtns.has(action)) return true;
    if (action === 'attack' && this.mouseDown) return true;
    return codesFor(action).some((k) => this.keys.has(k));
  }

  move() {
    let x = 0, y = 0;
    if (this.held('left')) x -= 1;
    if (this.held('right')) x += 1;
    if (this.held('up')) y -= 1;
    if (this.held('down')) y += 1;
    if (x || y) {
      const L = Math.hypot(x, y);
      return { x: x / L, y: y / L };
    }
    return { x: this.stick.x, y: this.stick.y };
  }

  endFrame() {
    this.just.clear();
    this.taps.clear();
    this.anyTap = false;
    this.click = null;
  }
}
