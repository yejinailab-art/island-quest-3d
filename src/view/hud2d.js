// Flat overlay on top of the 3D picture: dialogue box, bars, element wheel, numbers.
// Works on any 2D canvas context, in the browser and off-screen.
import { ELEM, ELEM_DARK } from './palette.js';

const INK = '#3a2a33',
  PAPER = '#fff6e4',
  PAPER2 = '#ffe9c4',
  SOFT = '#8b6f62';
export const FONT = 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
const TAU = Math.PI * 2;

export class Hud {
  constructor(ctx, w, h) {
    this.c = ctx;
    this.resize(w, h);
  }
  resize(w, h) {
    this.w = w;
    this.h = h;
    this.u = Math.min(w, h * 0.8) / 1080;
    if (w > h) this.u = h / 1300;
    this.pad = 46 * this.u;
  }
  clear() {
    this.c.clearRect(0, 0, this.w, this.h);
  }
  font(px, weight = 700) {
    this.c.font = `${weight} ${Math.round(px * this.u)}px ${FONT}`;
  }
  round(x, y, w, h, r) {
    const c = this.c;
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  panel(x, y, w, h, r, fill = PAPER, lift = 10) {
    const c = this.c,
      u = this.u;
    c.save();
    c.shadowColor = 'rgba(40,20,30,.32)';
    c.shadowBlur = lift * 3 * u;
    c.shadowOffsetY = lift * u;
    this.round(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    c.restore();
  }
  text(
    t,
    x,
    y,
    { size = 40, weight = 700, color = INK, align = 'left', base = 'alphabetic', stroke = null, sw = 8 } = {},
  ) {
    const c = this.c;
    this.font(size, weight);
    c.textAlign = align;
    c.textBaseline = base;
    if (stroke) {
      c.lineJoin = 'round';
      c.lineWidth = sw * this.u;
      c.strokeStyle = stroke;
      c.strokeText(t, x, y);
    }
    c.fillStyle = color;
    c.fillText(t, x, y);
  }
  bar(x, y, w, h, v, color, back = 'rgba(58,42,51,.28)', ghost = 0) {
    const c = this.c;
    this.round(x, y, w, h, h / 2);
    c.fillStyle = back;
    c.fill();
    for (const [k, col] of [
      [ghost, '#ffc46b'],
      [v, color],
    ])
      if (k > 0.001) {
        c.save();
        this.round(x, y, w, h, h / 2);
        c.clip();
        this.round(x, y, Math.max(h, w * k), h, h / 2);
        c.fillStyle = col;
        c.fill();
        if (col === color) {
          c.globalAlpha = 0.35;
          this.round(x + h * 0.35, y + h * 0.18, Math.max(0, w * k - h * 0.7), h * 0.26, h * 0.13);
          c.fillStyle = '#fff';
          c.fill();
        }
        c.restore();
      }
  }
  /** Element mark, centred at x, y with radius r. */
  icon(e, x, y, r, color = '#fff') {
    const c = this.c;
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    c.fillStyle = c.strokeStyle = color;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    if (e === 'ember') {
      c.moveTo(0.05, -0.95);
      c.bezierCurveTo(0.2, -0.45, 0.72, -0.2, 0.66, 0.32);
      c.bezierCurveTo(0.62, 0.72, 0.3, 0.9, 0, 0.9);
      c.bezierCurveTo(-0.4, 0.9, -0.68, 0.62, -0.66, 0.26);
      c.bezierCurveTo(-0.64, -0.02, -0.45, -0.15, -0.38, -0.42);
      c.bezierCurveTo(-0.2, -0.32, -0.14, -0.18, -0.12, -0.02);
      c.bezierCurveTo(0.08, -0.25, 0.12, -0.6, 0.05, -0.95);
      c.fill();
    } else if (e === 'wave') {
      c.moveTo(0, -0.92);
      c.bezierCurveTo(0.24, -0.42, 0.66, -0.06, 0.66, 0.34);
      c.bezierCurveTo(0.66, 0.7, 0.36, 0.92, 0, 0.92);
      c.bezierCurveTo(-0.36, 0.92, -0.66, 0.7, -0.66, 0.34);
      c.bezierCurveTo(-0.66, -0.06, -0.24, -0.42, 0, -0.92);
      c.fill();
      c.globalAlpha *= 0.45;
      c.strokeStyle = ELEM_DARK.wave;
      c.lineWidth = 0.14;
      c.beginPath();
      c.arc(0, 0.3, 0.36, 0.5, 1.9);
      c.stroke();
    } else if (e === 'sprout') {
      c.moveTo(0, 0.1);
      c.bezierCurveTo(-0.1, -0.5, -0.55, -0.72, -0.95, -0.62);
      c.bezierCurveTo(-0.92, -0.12, -0.5, 0.2, 0, 0.1);
      c.moveTo(0, -0.02);
      c.bezierCurveTo(0.05, -0.62, 0.5, -0.92, 0.95, -0.82);
      c.bezierCurveTo(0.95, -0.25, 0.55, 0.1, 0, -0.02);
      c.fill();
      c.lineWidth = 0.2;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(-0.02, 0.5, 0.06, 0.86);
      c.stroke();
    } else {
      c.lineWidth = 0.21;
      c.moveTo(-0.85, -0.18);
      c.lineTo(0.3, -0.18);
      c.arc(0.3, -0.5, 0.32, Math.PI / 2, -Math.PI * 0.95, true);
      c.moveTo(-0.6, 0.2);
      c.lineTo(0.52, 0.2);
      c.arc(0.52, 0.52, 0.32, -Math.PI / 2, Math.PI * 0.85);
      c.moveTo(-0.85, 0.58);
      c.lineTo(-0.02, 0.58);
      c.stroke();
    }
    c.restore();
  }
  badge(e, x, y, r, { ring = 1, dim = 0, glow = 0 } = {}) {
    const c = this.c;
    if (glow) {
      c.save();
      c.globalAlpha = glow;
      const g = c.createRadialGradient(x, y, r * 0.8, x, y, r * 1.75);
      g.addColorStop(0, '#fff3b0');
      g.addColorStop(1, 'rgba(255,220,120,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r * 1.75, 0, TAU);
      c.fill();
      c.restore();
    }
    c.save();
    c.shadowColor = 'rgba(30,15,30,.4)';
    c.shadowBlur = r * 0.35;
    c.shadowOffsetY = r * 0.1;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fillStyle = PAPER;
    c.fill();
    c.restore();
    const g = c.createLinearGradient(x, y - r, x, y + r);
    g.addColorStop(0, ELEM[e]);
    g.addColorStop(1, ELEM_DARK[e]);
    c.beginPath();
    c.arc(x, y, r * 0.86, 0, TAU);
    c.fillStyle = g;
    c.fill();
    this.icon(e, x, y, r * 0.5);
    if (dim > 0) {
      c.beginPath();
      c.moveTo(x, y);
      c.arc(x, y, r * 0.86, -Math.PI / 2, -Math.PI / 2 + TAU * dim);
      c.closePath();
      c.fillStyle = 'rgba(40,25,45,.58)';
      c.fill();
    }
    void ring;
  }
  wrap(t, max) {
    const words = t.split(' '),
      out = [];
    let l = '';
    for (const w of words) {
      const n = l ? `${l} ${w}` : w;
      if (l && this.c.measureText(n).width > max) {
        out.push(l);
        l = w;
      } else l = n;
    }
    if (l) out.push(l);
    return out;
  }

  /** Dialogue box. run: DialogueRun. Returns the box so that taps can be tested. */
  dialogue(run, people, t, { open = 1, color = '#d9694a', choice = -1 } = {}) {
    const c = this.c,
      u = this.u,
      W = Math.min(this.w - this.pad * 2, 1240 * u),
      H = 292 * u,
      x = (this.w - W) / 2,
      e = 1 - (1 - Math.min(1, open)) ** 3,
      y = this.h - H - 62 * u + (1 - e) * 120 * u,
      who = people[run.node.who];
    c.save();
    c.globalAlpha = Math.min(1, open * 1.6);
    this.panel(x, y, W, H, 46 * u);
    c.save();
    this.round(x + 12 * u, y + 12 * u, W - 24 * u, H - 24 * u, 36 * u);
    c.lineWidth = 4 * u;
    c.strokeStyle = PAPER2;
    c.stroke();
    c.restore();
    this.font(42, 800);
    const nw = c.measureText(who.name).width;
    this.font(30, 600);
    const rw = c.measureText(who.role).width,
      tagW = nw + rw + 92 * u;
    this.panel(x + 40 * u, y - 40 * u, tagW, 80 * u, 40 * u, color, 5);
    this.text(who.name, x + 74 * u, y + 2 * u, { size: 42, weight: 800, color: '#fff', base: 'middle' });
    this.text(who.role, x + 74 * u + nw + 18 * u, y + 4 * u, {
      size: 30,
      weight: 600,
      color: 'rgba(255,255,255,.85)',
      base: 'middle',
    });
    this.font(48, 700);
    const lines = this.wrap(run.node.text, W - 124 * u);
    let left = Math.floor(run.shown);
    const y0 = y + (lines.length > 1 ? 122 : 156) * u;
    lines.slice(0, 3).forEach((l, i) => {
      const n = [...l].length;
      this.text([...l].slice(0, Math.max(0, left)).join(''), x + 62 * u, y0 + i * 68 * u, { size: 48, weight: 700 });
      left -= n + 1;
    });
    if (!run.typing && !run.node.choices) {
      const k = Math.sin(t * 6) * 5 * u;
      c.fillStyle = '#d9694a';
      c.beginPath();
      c.moveTo(x + W - 84 * u, y + H - 66 * u + k);
      c.lineTo(x + W - 48 * u, y + H - 66 * u + k);
      c.lineTo(x + W - 66 * u, y + H - 42 * u + k);
      c.closePath();
      c.fill();
    }
    if (!run.typing && run.node.choices)
      run.node.choices.forEach((o, i) => {
        this.font(38, 700);
        const w = c.measureText(o.text).width + 84 * u,
          h = 82 * u,
          bx = x + W - w - 26 * u,
          by = y - (run.node.choices.length - i) * 98 * u - 50 * u;
        this.panel(bx, by, w, h, 41 * u, i === choice ? '#ffd27a' : PAPER, 7);
        this.text(o.text, bx + 42 * u, by + h / 2 + 2 * u, { size: 38, base: 'middle' });
      });
    c.restore();
    return { x, y, w: W, h: H };
  }
  /** Day, hour, energy and coins. */
  status(s, hour, { season = 0, next = null } = {}) {
    const u = this.u,
      p = this.pad,
      c = this.c,
      night = hour < 6 || hour > 19;
    this.panel(p, p, 330 * u, 96 * u, 48 * u);
    c.beginPath();
    c.arc(p + 50 * u, p + 48 * u, 29 * u, 0, TAU);
    c.fillStyle = night ? '#5a63b8' : '#ffb93c';
    c.fill();
    if (night) {
      c.beginPath();
      c.arc(p + 61 * u, p + 40 * u, 24 * u, 0, TAU);
      c.fillStyle = PAPER;
      c.fill();
    }
    this.text(`${s.day}일째`, p + 96 * u, p + 50 * u, { size: 42, weight: 800, base: 'middle' });
    this.text(`${String(Math.floor(hour)).padStart(2, '0')}시`, p + 304 * u, p + 51 * u, {
      size: 34,
      weight: 600,
      color: SOFT,
      align: 'right',
      base: 'middle',
    });
    const x = this.w - p - 330 * u;
    this.panel(x, p, 330 * u, 96 * u, 48 * u);
    c.fillStyle = '#7cb83f';
    c.beginPath();
    c.moveTo(x + 52 * u, p + 20 * u);
    c.lineTo(x + 30 * u, p + 54 * u);
    c.lineTo(x + 47 * u, p + 54 * u);
    c.lineTo(x + 42 * u, p + 77 * u);
    c.lineTo(x + 68 * u, p + 42 * u);
    c.lineTo(x + 50 * u, p + 42 * u);
    c.closePath();
    c.fill();
    this.bar(x + 82 * u, p + 36 * u, 96 * u, 25 * u, s.energy / 100, s.energy < 30 ? '#e2572f' : '#8fc24a');
    c.beginPath();
    c.arc(x + 214 * u, p + 48 * u, 21 * u, 0, TAU);
    c.fillStyle = '#f4b041';
    c.fill();
    c.beginPath();
    c.arc(x + 214 * u, p + 48 * u, 13 * u, 0, TAU);
    c.strokeStyle = '#c97f1c';
    c.lineWidth = 4 * u;
    c.stroke();
    this.text(String(s.coins), x + 246 * u, p + 50 * u, { size: 40, weight: 800, base: 'middle' });
    void season;
    if (next) this.pill(next, this.w / 2, p + 150 * u, { size: 34 });
  }
  pill(t, x, y, { size = 36, fill = 'rgba(58,42,51,.78)', color = '#fff6e4', alpha = 1 } = {}) {
    const c = this.c,
      u = this.u;
    c.save();
    c.globalAlpha = alpha;
    this.font(size, 700);
    const w = c.measureText(t).width + size * 1.5 * u,
      h = size * 1.75 * u;
    this.round(x - w / 2, y - h / 2, w, h, h / 2);
    c.fillStyle = fill;
    c.fill();
    this.text(t, x, y + size * 0.05 * u, { size, color, align: 'center', base: 'middle' });
    c.restore();
  }
  /** Battle overlay. b: battle state, rules: elements.json */
  battle(b, rules, { title = '', ghosts = {}, wheel = true } = {}) {
    const u = this.u,
      p = this.pad,
      c = this.c,
      me = b.player;
    // Foes: names and bars.
    const foes = b.foes.slice(0, 3),
      bw = Math.min(this.w - p * 2, 700 * u),
      one = foes.length === 1;
    foes.forEach((f, i) => {
      const w = one ? bw : (bw - (foes.length - 1) * 16 * u) / foes.length,
        x = (this.w - bw) / 2 + i * (w + 16 * u),
        y = p,
        h = one ? 112 * u : 96 * u;
      this.panel(x, y, w, h, 34 * u);
      this.badge(f.element, x + 54 * u, y + h / 2, (one ? 40 : 32) * u);
      this.text(f.name, x + 108 * u, y + (one ? 50 : 42) * u, { size: one ? 42 : 34, weight: 800 });
      const g = (ghosts[f.id] = Math.max(f.hp / f.maxHp, (ghosts[f.id] ?? f.hp / f.maxHp) - 0.012));
      this.bar(
        x + 106 * u,
        y + (one ? 68 : 58) * u,
        w - 134 * u,
        (one ? 26 : 20) * u,
        Math.max(0, f.hp / f.maxHp),
        ELEM[f.element],
        'rgba(58,42,51,.25)',
        g,
      );
    });
    if (title) this.pill(title, this.w / 2, p + 156 * u, { size: 34 });
    // Me.
    const w = 430 * u,
      y = this.h - p - 124 * u,
      g = (ghosts.me = Math.max(me.hp / me.maxHp, (ghosts.me ?? me.hp / me.maxHp) - 0.01));
    this.panel(p, y, w, 124 * u, 38 * u);
    this.text('나루', p + 34 * u, y + 50 * u, { size: 38, weight: 800 });
    this.text(`${Math.ceil(me.hp)}`, p + w - 32 * u, y + 50 * u, {
      size: 38,
      weight: 800,
      align: 'right',
      color: me.hp < me.maxHp * 0.3 ? '#d2452c' : INK,
    });
    this.bar(p + 32 * u, y + 64 * u, w - 64 * u, 24 * u, me.hp / me.maxHp, '#ff6b5e', undefined, g);
    this.bar(p + 32 * u, y + 95 * u, w - 64 * u, 13 * u, me.mana / 100, '#5aa9f0');
    if (wheel) this.wheel(b, rules);
  }
  wheelSpots(small = false) {
    const u = this.u,
      r = 62 * u,
      d = 92 * u,
      x = this.w - this.pad - r - d,
      y = this.h - this.pad - r - d + (small ? 0 : 0);
    return { r, x, y, at: { wave: [x, y - d], ember: [x + d, y], sprout: [x, y + d], gale: [x - d, y] } };
  }
  /** The wheel is laid out so that each mark beats the next one clockwise. */
  wheel(b, rules) {
    const c = this.c,
      u = this.u,
      s = this.wheelSpots(),
      me = b.player;
    let foe = null,
      bd = 1e9;
    for (const f of b.foes) {
      const d = (f.x - me.x) ** 2 + (f.z - me.z) ** 2;
      if (d < bd) {
        bd = d;
        foe = f;
      }
    }
    c.save();
    c.beginPath();
    c.arc(s.x, s.y, 92 * u, 0, TAU);
    c.lineWidth = 12 * u;
    c.strokeStyle = 'rgba(255,246,228,.5)';
    c.stroke();
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 4 + (i * Math.PI) / 2;
      c.save();
      c.translate(s.x + Math.cos(a) * 92 * u, s.y + Math.sin(a) * 92 * u);
      c.rotate(a + Math.PI / 2);
      c.beginPath();
      c.moveTo(-11 * u, -15 * u);
      c.lineTo(15 * u, 0);
      c.lineTo(-11 * u, 15 * u);
      c.closePath();
      c.fillStyle = PAPER;
      c.fill();
      c.restore();
    }
    c.restore();
    {
      const k = me.rollCd / 32;
      c.save();
      c.beginPath();
      c.arc(s.x, s.y, 38 * u, 0, TAU);
      c.fillStyle = 'rgba(58,42,51,.62)';
      c.fill();
      c.lineWidth = 6 * u;
      c.strokeStyle = PAPER;
      c.beginPath();
      c.arc(s.x, s.y, 20 * u, -Math.PI * 0.9, -Math.PI * 0.9 + TAU * 0.78 * (1 - k));
      c.stroke();
      c.restore();
    }
    for (const [e, [x, y]] of Object.entries(s.at)) {
      const best = foe && rules.beats[e] === foe.element,
        spell = rules.spells[e],
        cool = me.cd[e] / spell.cooldown,
        cast = me.castT > 0 && me.stance === e;
      this.badge(e, x, y, s.r * (cast ? 1.16 : 1), {
        dim: cool,
        glow: best ? 0.75 + 0.25 * Math.sin(b.tick * 0.3) : 0,
      });
    }
  }
  /** Floating numbers. project: (x, y, z) -> [sx, sy] in pixels. */
  pops(list, project) {
    for (const q of list) {
      const [x, y] = project(q.x, q.y + q.t * 0.9, q.z),
        k = q.t < 0.12 ? q.t / 0.12 : 1,
        over = q.t < 0.2 ? 1 + 0.45 * Math.sin((q.t / 0.2) * Math.PI) : 1,
        size = (q.small ? 40 : q.big ? 92 : 60) * k * over;
      if (size < 2) continue;
      this.c.save();
      this.c.globalAlpha = Math.min(1, (0.95 - q.t) * 4);
      this.text(q.text, x, y, {
        size,
        weight: 900,
        color: q.big ? '#fff3a8' : '#fff',
        align: 'center',
        stroke: q.big ? '#8a2f1c' : INK,
        sw: q.big ? 16 : 11,
      });
      if (q.tag)
        this.text(q.tag, x, y + 52 * this.u * k, {
          size: q.big ? 44 : 34,
          weight: 800,
          color: q.big ? '#ffd35c' : '#d8d0e0',
          align: 'center',
          stroke: q.big ? '#8a2f1c' : INK,
          sw: 10,
        });
      this.c.restore();
    }
  }
  plate(name, x, y, alpha = 1) {
    this.pill(name, x, y, { size: 34, fill: 'rgba(255,246,228,.92)', color: INK, alpha });
  }
  /** Big centred title, e.g. a new day or the ending. k: 0..1 opacity */
  title(big, small, k, y = 0.4) {
    const c = this.c,
      u = this.u;
    if (k <= 0) return;
    c.save();
    c.globalAlpha = Math.min(1, k);
    this.text(big, this.w / 2, this.h * y, {
      size: 104,
      weight: 900,
      color: '#fff6e4',
      align: 'center',
      stroke: 'rgba(58,32,48,.8)',
      sw: 18,
    });
    if (small)
      this.text(small, this.w / 2, this.h * y + 78 * u, {
        size: 46,
        weight: 700,
        color: '#ffe3a6',
        align: 'center',
        stroke: 'rgba(58,32,48,.8)',
        sw: 12,
      });
    c.restore();
  }
  /** Marker over the place to go to. */
  marker(x, y, t) {
    const c = this.c,
      u = this.u,
      k = Math.sin(t * 5) * 8 * u;
    c.save();
    c.shadowColor = 'rgba(40,20,30,.4)';
    c.shadowBlur = 14 * u;
    c.fillStyle = '#ffd24a';
    c.beginPath();
    c.moveTo(x - 26 * u, y - 44 * u + k);
    c.quadraticCurveTo(x, y - 60 * u + k, x + 26 * u, y - 44 * u + k);
    c.lineTo(x, y + k);
    c.closePath();
    c.fill();
    c.restore();
  }
}
export function projector(camera, w, h, V) {
  const v = new V();
  return (x, y, z) => {
    v.set(x, y, z).project(camera);
    return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h, v.z];
  };
}
