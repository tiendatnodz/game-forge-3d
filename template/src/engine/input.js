// INPUT. Keyboard (by physical key), mouse, touch stick and buttons, gamepad. Game code only sees actions.
const PAD = { attack: 2, dash: 0, skill1: 3, skill2: 1, interact: 4, pause: 9 };
export class Input {
  constructor(stage, keys, { stickZone, buttons = {}, mouse = {} } = {}) {
    this.stage = stage; this.held = new Set(); this.queue = new Map(); this.dir = { x: 0, y: 0 }; this.stick = null; this.pad = {};
    const ring = stickZone?.querySelector('.ring');
    this.keys = {}; this.mouseLook = null; this.locked = false; this.device = stage.touch ? 'touch' : 'keyboard';
    for (const [a, list] of Object.entries(keys)) for (const k of list) this.keys[k] = a;
    addEventListener('keydown', (e) => {
      const a = this.keys[e.code];
      if (!a || e.ctrlKey || e.metaKey) return;
      e.preventDefault(); this.device = 'keyboard';
      if (!e.repeat) this.press(a);
      this.held.add(a);
    });
    addEventListener('keyup', (e) => this.held.delete(this.keys[e.code]));
    addEventListener('blur', () => { this.reset(); this.held.clear(); this.stick = null; ring?.classList.remove('on'); }); // otherwise keys stay stuck after alt-tab
    stage.canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && mouse[e.button]) { this.press(mouse[e.button]); this.held.add(mouse[e.button]); } });
    addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse' && mouse[e.button]) this.held.delete(mouse[e.button]); });
    stage.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (document.pointerLockElement === stage.canvas) this.mouseLook?.(e.movementX, e.movementY); });
    if (stickZone) this.#touch(stickZone);
    for (const [a, el] of Object.entries(buttons)) {
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.press(a); this.held.add(a); });
      for (const v of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(v, () => this.held.delete(a));
    }
  }
  #touch(zone) {
    const knob = zone.querySelector('.knob'), ring = zone.querySelector('.ring');
    zone.addEventListener('pointerdown', (e) => {
      if (this.stick) return;
      const [x, y] = this.stage.point(e);
      this.device = 'touch'; this.stick = { id: e.pointerId, ox: x, oy: y, x: 0, y: 0 };
      zone.setPointerCapture?.(e.pointerId);
      ring.style.transform = `translate(${x}px,${y}px)`; ring.classList.add('on'); knob.style.transform = '';
    });
    zone.addEventListener('pointermove', (e) => {
      const s = this.stick;
      if (!s || s.id !== e.pointerId) return;
      const [x, y] = this.stage.point(e), dx = x - s.ox, dy = y - s.oy, l = Math.hypot(dx, dy), k = Math.min(1, l / 46) / (l || 1);
      s.x = dx * k; s.y = dy * k; knob.style.transform = `translate(${s.x * 46}px,${s.y * 46}px)`;
    });
    const end = (e) => { if (this.stick?.id === e.pointerId) { this.stick = null; ring.classList.remove('on'); } };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  }
  press(a) { this.queue.set(a, 0.18); this.onpress?.(a); }
  /** True once per press, and up to 0.18 s after it (input buffer). */
  take(a) { return this.queue.delete(a); }
  /** Forget buffered presses when a menu opens. Keys still physically down stay held, so walking resumes afterwards. */
  reset() { this.queue.clear(); }
  step(dt) {
    for (const [a, t] of this.queue) t - dt <= 0 ? this.queue.delete(a) : this.queue.set(a, t - dt);
    const h = this.held;
    let x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), y = (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0);
    if (this.stick) { x = this.stick.x; y = this.stick.y; }
    const pad = navigator.getGamepads?.().find?.((p) => p?.connected);
    if (pad) {
      const [ax, ay, bx, by] = pad.axes;
      if (Math.hypot(ax, ay) > 0.2) { x = ax; y = ay; this.device = 'gamepad'; }
      if (Math.hypot(bx, by) > 0.2) this.mouseLook?.(bx * 14, by * 9);
      for (const [a, i] of Object.entries(PAD)) {
        const on = !!pad.buttons[i]?.pressed;
        if (on && !this.pad[a]) { this.press(a); h.add(a); } else if (!on && this.pad[a]) h.delete(a);
        this.pad[a] = on;
      }
    }
    const l = Math.hypot(x, y);
    this.dir.x = l > 1 ? x / l : x; this.dir.y = l > 1 ? y / l : y;
  }
}
