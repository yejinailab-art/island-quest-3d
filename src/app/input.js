// Keyboard, mouse and touch, reduced to one small state object.
export class Input {
  constructor(win, area) {
    this.keys = new Set();
    this.pressed = new Set();
    this.stick = null;
    this.drag = null;
    this.taps = [];
    this.touch = false;
    this.orbit = 0;
    this.tilt = 0;
    this.zoom = 0;
    this.area = area;
    win.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      const k = e.code;
      if (e.target && e.target.tagName === 'BUTTON' && ['Space', 'Enter', 'NumpadEnter'].includes(k)) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    win.addEventListener('keyup', (e) => this.keys.delete(e.code));
    win.addEventListener('blur', () => {
      this.keys.clear();
      this.stick = null;
    });
    area.addEventListener('pointerdown', (e) => this.down(e));
    win.addEventListener('pointermove', (e) => this.move(e));
    win.addEventListener('pointerup', (e) => this.up(e));
    win.addEventListener('pointercancel', (e) => this.up(e));
    area.addEventListener('contextmenu', (e) => e.preventDefault());
    area.addEventListener(
      'wheel',
      (e) => {
        this.zoom += Math.sign(e.deltaY);
      },
      { passive: true },
    );
  }
  at(e) {
    const r = this.area.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }
  down(e) {
    const [x, y] = this.at(e),
      r = this.area.getBoundingClientRect();
    if (e.pointerType === 'touch') this.touch = true;
    if (this.claim && this.claim(x, y)) return; // on-screen buttons first
    if (e.pointerType === 'touch' && !this.stick && x < r.width * 0.45 && y > r.height * 0.45)
      this.stick = { id: e.pointerId, x0: x, y0: y, x, y, t: Date.now() };
    else this.drag = { id: e.pointerId, x0: x, y0: y, x, y, far: false, button: e.button || 0 };
  }
  move(e) {
    const [x, y] = this.at(e);
    if (this.stick && e.pointerId === this.stick.id) Object.assign(this.stick, { x, y });
    const d = this.drag;
    if (d && e.pointerId === d.id) {
      if (Math.hypot(x - d.x0, y - d.y0) > 9) d.far = true;
      if (d.far) {
        this.orbit -= (x - d.x) * 0.006;
        this.tilt += (y - d.y) * 0.004;
      }
      d.x = x;
      d.y = y;
    }
  }
  up(e) {
    const s = this.stick,
      d = this.drag;
    if (s && e.pointerId === s.id) {
      if (Math.hypot(s.x - s.x0, s.y - s.y0) < 9) this.taps.push([s.x0, s.y0]);
      this.stick = null;
    }
    if (d && e.pointerId === d.id) {
      if (!d.far && d.button !== 2) this.taps.push([d.x0, d.y0]);
      this.drag = null;
    }
  }
  hit(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }
  /** Movement vector on the screen: x right, y down. */
  axis() {
    const k = (...c) => (c.some((q) => this.keys.has(q)) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    if (this.stick) {
      x = (this.stick.x - this.stick.x0) / 52;
      y = (this.stick.y - this.stick.y0) / 52;
      if (Math.hypot(x, y) < 0.18) x = y = 0;
    }
    const l = Math.hypot(x, y);
    return l > 1 ? [x / l, y / l] : [x, y];
  }
  endFrame() {
    this.pressed.clear();
    this.taps.length = 0;
    this.orbit = this.tilt = this.zoom = 0;
  }
}
