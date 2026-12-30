// All buildings and props, baked into one mesh.
import * as THREE from 'three';
import { SITES, PIER, groundHeight, shore } from '../rules/world.js';
import { Rng } from '../rules/rng.js';
import { Clay, rbox, ball, cyl, cone, ring, pill, turn, slab, lump } from './geo.js';
import { clay } from './materials.js';
import { P } from './palette.js';

const rng = new Rng(31),
  H = Math.PI / 2;
const vary = (hex, k = 0.06) => {
  const c = new THREE.Color(hex),
    h = {};
  c.getHSL(h);
  return c.setHSL(h.h + rng.range(-0.012, 0.012), h.s, Math.max(0, Math.min(1, h.l + rng.range(-k, k))));
};
const arch = (w, h) => {
  const p = [
    [-w / 2, 0],
    [w / 2, 0],
    [w / 2, h - w / 2],
  ];
  for (let i = 1; i < 12; i++) {
    const a = (i / 12) * Math.PI;
    p.push([(Math.cos(a) * w) / 2, h - w / 2 + (Math.sin(a) * w) / 2]);
  }
  p.push([-w / 2, h - w / 2]);
  return p;
};

export function door(c, x, z, { w = 0.66, h = 1.1, color = P.teal, y = 0.12 } = {}) {
  c.push([x, y, z]);
  c.add(slab(arch(w + 0.2, h + 0.1), 0.1, 0.03), { color: P.woodDark });
  c.add(slab(arch(w, h), 0.12, 0.02), { pos: [0, 0, 0.04], color, color2: vary(color, 0.03) });
  for (const k of [-0.16, 0, 0.16])
    c.add(rbox(0.02, h * 0.8, 0.02, 0.008, 1), { pos: [k, h * 0.42, 0.125], color: P.tealDark });
  c.add(ball(0.045, 10, 8), { pos: [w * 0.3, h * 0.42, 0.15], color: P.honey });
  c.add(rbox(w + 0.42, 0.12, 0.42, 0.05), { pos: [0, -0.02, 0.2], color: P.stoneWarm });
  c.pop();
}
export function windowBox(c, x, y, z, { ry = 0, w = 0.5, h = 0.52, flowers = true, round = false } = {}) {
  c.push([x, y, z], [0, ry, 0]);
  if (round) {
    c.add(cyl(w * 0.6, w * 0.6, 0.1, 20), { rot: [H, 0, 0], color: P.wood });
    c.add(cyl(w * 0.46, w * 0.46, 0.12, 20), { rot: [H, 0, 0], color: P.window, glow: 1.7 });
    c.add(rbox(0.05, w, 0.14, 0.015, 1), { color: P.wood });
    c.add(rbox(w, 0.05, 0.14, 0.015, 1), { color: P.wood });
  } else {
    c.add(rbox(w + 0.14, h + 0.14, 0.1, 0.04), { color: P.cream });
    c.add(rbox(w, h, 0.11, 0.03), { pos: [0, 0, 0.008], color: P.window, glow: 1.7 });
    c.add(rbox(0.05, h, 0.14, 0.015, 1), { color: P.cream });
    c.add(rbox(w, 0.05, 0.14, 0.015, 1), { pos: [0, 0.04, 0], color: P.cream });
    for (const s of [-1, 1])
      c.add(rbox(0.16, h + 0.08, 0.06, 0.03), {
        pos: [s * (w / 2 + 0.17), 0, 0.02],
        rot: [0, -s * 0.25, 0],
        color: P.teal,
      });
    if (flowers) {
      c.add(rbox(w + 0.12, 0.13, 0.17, 0.04), { pos: [0, -h / 2 - 0.12, 0.1], color: P.clay });
      for (let i = 0; i < 6; i++)
        c.add(ball(0.065, 8, 6), {
          pos: [-w / 2 + (i * w) / 5, -h / 2 - 0.03 + (i % 2) * 0.025, 0.12 + (i % 3) * 0.02],
          color: i % 2 ? P.leaf : [P.rose, P.honey, P.white][i % 3],
        });
    }
  }
  c.pop();
}
/** Gable roof from rows of thick rounded shingles with a sagging ridge and flared eaves. */
export function shingleRoof(c, w, d, y, { color = P.clay, rise = 1.25, over = 0.42, rows = 5, thick = 0.1 } = {}) {
  const half = d / 2 + over,
    pts = [];
  for (let i = 0; i <= rows; i++) {
    const t = i / rows;
    pts.push([half * (1 - t), rise * Math.pow(t, 1.28)]);
  }
  const n = Math.round((w + over * 1.6) / 0.42),
    L = w + over * 1.6,
    sag = (x) => -0.12 * (1 - Math.pow(Math.abs(x) / (L / 2), 2));
  for (const s of [-1, 1])
    for (let i = 0; i < rows; i++) {
      const [z0, y0] = pts[i],
        [z1, y1] = pts[i + 1],
        len = Math.hypot(z0 - z1, y1 - y0) + 0.17,
        ang = Math.atan2(y1 - y0, z0 - z1);
      c.add(rbox(L - 0.12, 0.05, len, 0.02, 1), {
        pos: [0, y + (y0 + y1) / 2 - 0.03 - 0.06 * (i / rows), s * ((z0 + z1) / 2 + 0.02)],
        rot: [s * ang, 0, 0],
        color: new THREE.Color(color).multiplyScalar(0.45),
      }); // dark layer below the gaps
      for (let k = 0; k < n + (i % 2); k++) {
        const x = (k - (n + (i % 2) - 1) / 2) * (L / n),
          ww = L / n - 0.012;
        if (Math.abs(x) > L / 2 + 0.05) continue;
        c.add(rbox(i % 2 && (k === 0 || k === n) ? ww * 0.55 : ww, thick, len, 0.045, 1), {
          pos: [
            i % 2 && (k === 0 || k === n) ? x * 0.955 : x,
            y + (y0 + y1) / 2 + 0.05 + sag(x) * (i / rows),
            s * ((z0 + z1) / 2 + 0.03),
          ],
          rot: [s * ang, 0, rng.range(-0.02, 0.02)],
          color: vary(color, 0.045),
        });
      }
    }
  for (let k = 0; k < 7; k++) {
    const x = ((k - 3) * L) / 7;
    c.add(pill(0.1, (L / 7) * 0.72, 8), {
      pos: [x, y + rise + 0.09 + sag(x), 0],
      rot: [0, 0, H],
      color: vary(color, 0.03),
    });
  }
}
export function house(
  c,
  {
    w = 3,
    d = 2.5,
    h = 1.65,
    wall = P.plaster,
    wall2 = P.cream,
    roof = P.clay,
    rise = 1.25,
    doorColor = P.teal,
    doorX = 0,
    chimney = [0.9, -0.3],
    front = [],
    side = true,
    gableWin = true,
  } = {},
) {
  c.add(rbox(w + 0.18, 0.34, d + 0.18, 0.1), { pos: [0, 0.12, 0], color: P.stone });
  for (let i = 0; i < 9; i++)
    c.add(rbox(0.36, 0.17, 0.1, 0.05, 1), {
      pos: [((i - 4) * w) / 8.6, 0.16 + (i % 2) * 0.05, d / 2 + 0.08],
      color: vary(P.stoneWarm),
    });
  c.add(rbox(w, h, d, 0.12), { pos: [0, h / 2 + 0.2, 0], color: wall, color2: wall2 });
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      c.add(rbox(0.17, h + 0.05, 0.17, 0.05), {
        pos: [sx * (w / 2 - 0.05), h / 2 + 0.2, sz * (d / 2 - 0.05)],
        color: P.wood,
      });
  for (const sz of [-1, 1]) c.add(rbox(w + 0.1, 0.15, 0.13, 0.05), { pos: [0, h + 0.14, (sz * d) / 2], color: P.wood });
  for (const sx of [-1, 1]) {
    // gable walls
    c.add(
      slab(
        [
          [-d / 2, 0],
          [d / 2, 0],
          [0.1, rise * 0.84],
          [-0.1, rise * 0.84],
        ],
        0.12,
        0.02,
      ),
      { pos: [sx * (w / 2 - 0.1), h + 0.16, 0], rot: [0, H, 0], color: wall2 },
    );
    c.add(rbox(0.13, 0.13, d + 0.05, 0.05), { pos: [(sx * w) / 2, h + 0.16, 0], color: P.wood });
    if (gableWin) windowBox(c, sx * (w / 2), h + 0.55, 0, { ry: sx * H, w: 0.36, round: true });
    if (side) windowBox(c, sx * (w / 2 + 0.02), 1.08, 0.1, { ry: sx * H, w: 0.46 });
  }
  shingleRoof(c, w, d, h + 0.12, { color: roof, rise });
  door(c, doorX, d / 2 + 0.02, { color: doorColor });
  for (const x of front) windowBox(c, x, 1.08, d / 2 + 0.02);
  if (chimney) {
    const [x, z] = chimney,
      y = h + rise * 0.8;
    c.add(rbox(0.42, 1.15, 0.42, 0.06), { pos: [x, y, z], color: P.brick, color2: '#d98264' });
    c.add(rbox(0.54, 0.14, 0.54, 0.05), { pos: [x, y + 0.6, z], color: P.stoneWarm });
    c.add(cyl(0.11, 0.13, 0.2, 10), { pos: [x, y + 0.74, z], color: P.clay });
  }
}
const crate = (c, x, y, z, s = 0.42, ry = 0) => {
  c.push([x, y, z], [0, ry, 0]);
  c.add(rbox(s, s * 0.8, s, 0.04), { pos: [0, s * 0.4, 0], color: P.woodLight });
  for (const k of [0.16, 0.64])
    c.add(rbox(s + 0.05, s * 0.16, s + 0.05, 0.02, 1), { pos: [0, s * k, 0], color: P.wood });
  c.pop();
};
const barrel = (c, x, y, z, s = 1) => {
  c.push([x, y, z], [0, 0, 0], s);
  c.add(
    turn(
      [
        [0.2, 0],
        [0.26, 0.24],
        [0.2, 0.5],
      ],
      14,
      4,
    ),
    { color: P.wood, color2: P.woodLight },
  );
  c.add(cyl(0.18, 0.18, 0.03, 14), { pos: [0, 0.5, 0], color: P.woodDark });
  for (const k of [0.1, 0.4]) c.add(ring(0.236, 0.018, 6, 18), { pos: [0, k, 0], rot: [H, 0, 0], color: P.stoneDark });
  c.pop();
};
const post = (c, x, z, text) => {
  c.push([x, 0, z]);
  c.add(cyl(0.05, 0.06, 0.9, 8), { pos: [0, 0.45, 0], color: P.woodDark });
  c.add(rbox(0.62, 0.36, 0.08, 0.05), { pos: [0, 0.85, 0.04], color: P.woodLight });
  if (text) text();
  c.pop();
};
const paperLamp = (c, x, y, z, color, s = 1) => {
  c.add(ball(0.15 * s, 12, 9), { pos: [x, y, z], scale: [1, 1.15, 1], color, glow: 2.6 });
  for (const k of [-1, 1])
    c.add(cyl(0.07 * s, 0.07 * s, 0.04 * s, 10), { pos: [x, y + k * 0.17 * s, z], color: P.woodDark });
};
/** String of bunting or lamps that hangs between two points. */
function string(c, a, b, n, drop, item) {
  let last = null;
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    if (last) {
      const d = [p[0] - last[0], p[1] - last[1], p[2] - last[2]],
        l = Math.hypot(...d),
        g = cyl(0.012, 0.012, l, 5),
        q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize());
      g.applyQuaternion(q);
      c.add(g, { pos: [(p[0] + last[0]) / 2, (p[1] + last[1]) / 2, (p[2] + last[2]) / 2], color: P.woodDark });
    }
    if (i > 0 && i < n) item(p, i);
    last = p;
  }
}

const place = {
  // each site builder draws around its own centre
  library(c) {
    house(c, {
      w: 3,
      d: 2.5,
      h: 1.8,
      wall: '#e9d3e6',
      wall2: '#fdf0ea',
      roof: P.plum,
      doorColor: P.honey,
      doorX: -0.55,
      front: [0.65],
      chimney: null,
    });
    c.push([1.5, 0, 0.5]);
    c.add(cyl(0.72, 0.8, 2.9, 20), { pos: [0, 1.45, 0], color: '#f3dcea', color2: P.cream });
    c.add(
      turn(
        [
          [1.12, 0],
          [0.98, 0.1],
          [0.55, 0.7],
          [0.2, 1.35],
          [0, 1.75],
        ],
        20,
        4,
      ),
      { pos: [0, 2.85, 0], color: P.plum, color2: '#a56ea0' },
    );
    c.add(ball(0.09, 10, 8), { pos: [0, 4.65, 0], color: P.honey });
    windowBox(c, 0.0, 1.95, 0.72, { w: 0.42, round: true });
    windowBox(c, 0.7, 1.2, 0.12, { ry: 1.4, w: 0.38, round: true });
    c.pop();
    c.push([-0.55, 1.72, 1.42], [-0.12, 0, 0]);
    for (const s of [-1, 1]) {
      c.add(rbox(0.44, 0.07, 0.56, 0.03), { pos: [s * 0.21, 0.02, 0], rot: [0.9, 0, s * 0.22], color: P.teal });
      c.add(rbox(0.38, 0.08, 0.48, 0.03), { pos: [s * 0.19, 0.07, 0.03], rot: [0.9, 0, s * 0.22], color: P.white });
    }
    c.pop();
    for (const [x, y, z, r, k] of [
      [-1.75, 0.05, 1.2, 0.3, P.clay],
      [-1.72, 0.18, 1.2, -0.2, P.teal],
      [-1.76, 0.31, 1.22, 0.5, P.honey],
    ])
      c.add(rbox(0.46, 0.13, 0.34, 0.03), { pos: [x, y + 0.03, z], rot: [0, r, 0], color: k });
  },
  workshop(c) {
    house(c, {
      w: 3.1,
      d: 2.5,
      h: 1.6,
      wall: '#cfe0c4',
      wall2: '#f2f0d8',
      roof: P.teal,
      doorColor: P.clay,
      doorX: 0.5,
      front: [-0.75],
      chimney: [-0.95, -0.4],
    });
    c.push([0.5, 1.98, 1.46], [H, 0, 0]);
    c.add(cyl(0.3, 0.3, 0.1, 20), { color: P.honey });
    for (let i = 0; i < 8; i++)
      c.add(rbox(0.13, 0.1, 0.14, 0.03, 1), {
        pos: [Math.cos(i * 0.785) * 0.34, 0, Math.sin(i * 0.785) * 0.34],
        rot: [0, -i * 0.785, 0],
        color: P.honey,
      });
    c.add(cyl(0.11, 0.11, 0.13, 14), { color: P.woodDark });
    c.pop();
    c.push([-2.05, 0, 0.7]);
    for (const [x, y] of [
      [-0.2, 0.14],
      [0.1, 0.14],
      [0.4, 0.14],
      [-0.05, 0.38],
      [0.25, 0.38],
      [0.1, 0.61],
    ]) {
      c.add(cyl(0.135, 0.135, 1, 12), { pos: [x, y, 0], rot: [H, 0, 0], color: P.wood });
      c.add(cyl(0.1, 0.1, 1.02, 12), { pos: [x, y, 0], rot: [H, 0, 0], color: P.woodLight });
    }
    c.pop();
    c.push([1.85, 0, 1.35], [0, -0.4, 0]);
    c.add(rbox(0.9, 0.09, 0.42, 0.03), { pos: [0, 0.5, 0], color: P.woodLight });
    for (const x of [-0.36, 0.36])
      for (const z of [-0.14, 0.14]) c.add(cyl(0.035, 0.045, 0.48, 7), { pos: [x, 0.24, z], color: P.wood });
    c.add(rbox(0.3, 0.1, 0.12, 0.03), { pos: [0.1, 0.6, 0], color: P.clay });
    c.pop();
  },
  bakery(c) {
    house(c, {
      w: 2.9,
      d: 2.5,
      h: 1.6,
      wall: '#ffd9a8',
      wall2: '#fff0d2',
      roof: P.clay,
      doorColor: P.tealDark,
      doorX: -0.6,
      front: [0.6],
      chimney: [0.85, -0.35],
    });
    c.push([-0.1, 3.05, 0.35], [0, 0.35, 0.08]);
    c.add(ball(0.5, 20, 14), { scale: [1.7, 0.8, 0.78], color: '#a85a22', color2: '#eaa04a' });
    for (const x of [-0.45, -0.15, 0.15, 0.45])
      c.add(pill(0.05, 0.34, 8), {
        pos: [x, 0.375 - Math.abs(x) * Math.abs(x) * 0.3, 0.02],
        rot: [H, 0, 0.45],
        color: '#ffe0a0',
      });
    c.pop();
    c.push([2.05, 0, 0.85], [0, -0.2, 0]);
    c.add(
      turn(
        [
          [0.62, 0],
          [0.62, 0.3],
          [0.52, 0.66],
          [0.2, 0.92],
          [0, 0.95],
        ],
        18,
        4,
      ),
      { color: '#d8b08c', color2: P.cream },
    );
    c.add(slab(arch(0.42, 0.36), 0.12, 0.03), { pos: [0, 0.14, 0.52], color: P.brick });
    c.add(slab(arch(0.28, 0.27), 0.1, 0.01), { pos: [0, 0.16, 0.56], color: '#ff9a3c', glow: 2.4 });
    c.add(cyl(0.1, 0.12, 0.4, 10), { pos: [0, 1.05, -0.15], color: P.brick });
    c.pop();
    crate(c, -1.7, 0, 1.45, 0.42, 0.3);
    for (const [x, z] of [
      [-1.78, 1.4],
      [-1.62, 1.5],
      [-1.66, 1.36],
    ])
      c.add(ball(0.12, 10, 8), { pos: [x, 0.4, z], scale: [1.2, 0.8, 0.9], color: '#d98e42', color2: '#f7c878' });
  },
  shop(c) {
    house(c, {
      w: 2.7,
      d: 2.1,
      h: 1.6,
      wall: '#bfe0dd',
      wall2: '#f4f3e2',
      roof: P.mustard,
      doorColor: P.plum,
      doorX: 0.72,
      front: [],
      chimney: null,
    });
    windowBox(c, -0.4, 1.02, 1.07, { w: 0.95, h: 0.6, flowers: false });
    for (let i = 0; i < 7; i++) {
      const x = -1.05 + i * 0.35;
      c.add(rbox(0.345, 0.07, 0.85, 0.03, 1), {
        pos: [x, 1.6, 1.45],
        rot: [0.42, 0, 0],
        color: i % 2 ? P.white : P.clay,
      });
      c.add(ball(0.172, 10, 6), { pos: [x, 1.425, 1.83], scale: [1, 0.62, 0.25], color: i % 2 ? P.white : P.clay });
    }
    for (const x of [-1.18, 1.18]) c.add(cyl(0.035, 0.045, 1.4, 8), { pos: [x, 0.7, 1.78], color: P.woodDark });
    crate(c, -0.95, 0, 1.62, 0.46);
    crate(c, -0.38, 0, 1.68, 0.46, 0.15);
    for (let i = 0; i < 9; i++)
      c.add(ball(0.085, 9, 7), {
        pos: [-1.08 + (i % 3) * 0.13, 0.42 + (i > 5 ? 0.09 : 0), 1.5 + (Math.floor(i / 3) % 3) * 0.12],
        color: P.clay,
      });
    for (let i = 0; i < 6; i++)
      c.add(ball(0.095, 9, 7), { pos: [-0.5 + (i % 3) * 0.14, 0.42, 1.6 + Math.floor(i / 3) * 0.14], color: P.honey });
    barrel(c, 1.62, 0, 0.75);
    barrel(c, 1.7, 0, 0.25, 0.85);
    c.push([0.3, 2.35, 1.15]);
    c.add(rbox(0.7, 0.42, 0.09, 0.1), { color: P.woodLight });
    c.add(ball(0.12, 12, 8), { pos: [0, -0.03, 0.05], scale: [1.1, 1, 0.5], color: P.mustard });
    c.add(cone(0.07, 0.1, 8), { pos: [0, 0.11, 0.05], rot: [Math.PI, 0, 0], color: P.mustard });
    c.pop();
  },
  dojo(c) {
    // open pavilion with upturned eaves
    c.push([-1.2, 0, -0.2]);
    c.add(rbox(3.1, 0.3, 3.1, 0.08), { pos: [0, 0.16, 0], color: P.stone });
    for (let i = 0; i < 8; i++)
      c.add(rbox(0.355, 0.12, 2.9, 0.03, 1), { pos: [(i - 3.5) * 0.365, 0.36, 0], color: vary(P.woodLight, 0.035) });
    for (const x of [-1.25, 1.25])
      for (const z of [-1.25, 1.25]) {
        c.add(cyl(0.1, 0.12, 1.75, 12), { pos: [x, 1.25, z], color: P.clay });
        c.add(cyl(0.16, 0.19, 0.14, 12), { pos: [x, 0.46, z], color: P.stoneWarm });
        c.add(rbox(0.36, 0.12, 0.36, 0.04), { pos: [x, 2.1, z], color: P.tealDark });
      }
    for (const s of [-1, 1]) {
      c.add(rbox(2.75, 0.16, 0.14, 0.04), { pos: [0, 2.0, s * 1.25], color: P.teal });
      c.add(rbox(0.14, 0.16, 2.75, 0.04), { pos: [s * 1.25, 2.0, 0], color: P.teal });
    }
    const n = 28,
      rr = [
        [2.18, 0.02],
        [1.78, 0.16],
        [1.22, 0.52],
        [0.62, 0.98],
        [0.12, 1.36],
      ],
      roofG = new THREE.BufferGeometry(),
      pos = [],
      idx = [];
    const pt = (a, i, dy = 0) => {
      const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))),
        corner = Math.pow((sq - 1) / 0.4142, 2),
        k = i / 4;
      return [
        Math.cos(a) * rr[i][0] * (1 + (sq - 1) * 0.94),
        rr[i][1] + corner * 0.42 * Math.pow(1 - k, 2) + dy,
        Math.sin(a) * rr[i][0] * (1 + (sq - 1) * 0.94),
      ];
    };
    const N = n * 4;
    for (let i = 0; i < 5; i++) for (let k = 0; k <= N; k++) pos.push(...pt((k / N) * Math.PI * 2, i));
    for (let k = 0; k <= N; k++) pos.push(...pt((k / N) * Math.PI * 2, 0, -0.14));
    for (let k = 0; k <= N; k++) {
      const p = pt((k / N) * Math.PI * 2, 2, -0.14);
      pos.push(...p);
    }
    const q = (r0, r1, k) => {
      const a = r0 * (N + 1) + k,
        b = r1 * (N + 1) + k;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    };
    for (let k = 0; k < N; k++) {
      for (let i = 0; i < 4; i++) q(i, i + 1, k);
      q(5, 0, k);
      q(6, 5, k);
    }
    roofG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roofG.setIndex(idx);
    roofG.computeVertexNormals();
    c.add(roofG, { pos: [0, 2.1, 0], color: '#39504f', color2: '#5f8583' });
    for (let s = 0; s < 4; s++)
      for (let k = -4; k <= 4; k++)
        for (let i = 0; i < 3; i++) {
          const u = k / 4.6,
            a0 = s * H + Math.atan(u),
            p0 = pt(a0, i),
            ta = Math.atan((k * 0.42) / (rr[i + 1][0] || 1));
          if (Math.abs(k * 0.42) > rr[i + 1][0]) continue;
          const p1 = pt(s * H + ta, i + 1),
            pz = pt(s * H + Math.atan((k * 0.42) / rr[i][0]), i),
            d = [p1[0] - pz[0], p1[1] - pz[1], p1[2] - pz[2]],
            l = Math.hypot(...d),
            g = pill(0.055, l, 6);
          g.applyQuaternion(
            new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d).normalize()),
          );
          c.add(g, { pos: [(pz[0] + p1[0]) / 2, 2.13 + (pz[1] + p1[1]) / 2, (pz[2] + p1[2]) / 2], color: '#4d6f6d' });
        }
    c.add(ball(0.2, 14, 10), { pos: [0, 3.6, 0], color: P.honey });
    c.add(ball(0.11, 10, 8), { pos: [0, 3.84, 0], color: P.honey });
    paperLamp(c, 1.25, 1.62, 1.42, '#ffb155');
    paperLamp(c, -1.25, 1.62, 1.42, '#ffb155');
    c.pop();
    for (const z of [-1.1, 1.4]) {
      c.push([0.6, 0, z]);
      c.add(cyl(0.13, 0.15, 1.15, 12), { pos: [0, 0.57, 0], color: P.woodLight });
      c.add(cyl(0.16, 0.16, 0.3, 12), { pos: [0, 0.8, 0], color: P.clay });
      c.add(ball(0.17, 12, 9), { pos: [0, 1.2, 0], color: P.woodLight });
      for (const s of [-1, 1])
        c.add(pill(0.05, 0.42, 7), { pos: [s * 0.22, 0.75 + s * 0.08, 0.08], rot: [0.3, 0, s * 1.35], color: P.wood });
      c.pop();
    }
  },
  garden(c) {
    // singing hill with a small round stage
    c.push([0.6, 0, -0.6]);
    c.add(cyl(1.05, 1.15, 0.22, 26), { pos: [0, 0.1, 0], color: P.stoneWarm });
    c.add(cyl(0.95, 0.95, 0.06, 26), { pos: [0, 0.23, 0], color: P.woodLight });
    c.add(ring(0.98, 0.07, 8, 26, Math.PI), { pos: [0, 0.55, -0.3], scale: [1, 1.5, 1], color: P.cream });
    for (const s of [-1, 1]) c.add(cyl(0.07, 0.09, 0.6, 8), { pos: [s * 0.98, 0.3, -0.3], color: P.cream });
    for (let i = 0; i < 9; i++) {
      const a = 0.35 + i * 0.305,
        x = Math.cos(a) * 0.98,
        y = 0.55 + Math.sin(a) * 1.47;
      c.add(lump(0.17 + (i % 3) * 0.03, 0.12, 2, i, 2), { pos: [x, y, -0.3], color: P.leafDark, color2: P.leaf });
      c.add(ball(0.07, 8, 6), { pos: [x * 1.02, y + 0.03, -0.14], color: [P.rose, P.white, P.lilac][i % 3] });
    }
    for (let i = 0; i < 5; i++) {
      const l = 0.22 + i * 0.05;
      c.add(cyl(0.03, 0.03, l, 8), { pos: [(i - 2) * 0.13, 1.72 - l / 2, -0.3], color: P.honey });
    }
    c.pop();
  },
  farm(c) {
    for (let r = 0; r < 5; r++)
      for (let i = 0; i < 8; i++) {
        const x = -1.85 + i * 0.53,
          z = -1.42 + r * 0.72;
        if (r % 2) {
          c.add(lump(0.17, 0.16, 2.6, i + r, 2, 0.3), { pos: [x, 0.13, z], color: '#5b9a4a', color2: '#b9db77' });
        } else {
          c.add(cone(0.075, 0.16, 8), { pos: [x, 0.06, z], rot: [Math.PI, 0, 0], color: '#f08a35' });
          for (const k of [-1, 0, 1])
            c.add(cone(0.035, 0.24, 5), { pos: [x + k * 0.045, 0.23, z], rot: [0, 0, -k * 0.4], color: '#6fae45' });
        }
      }
    c.push([0.9, 0, -2.2]);
    c.add(cyl(0.05, 0.05, 1.3, 7), { pos: [0, 0.65, 0], color: P.wood });
    c.add(cyl(0.045, 0.045, 1.05, 7), { pos: [0, 0.92, 0], rot: [0, 0, H], color: P.wood });
    c.add(
      turn(
        [
          [0.27, 0],
          [0.2, 0.35],
          [0.1, 0.52],
        ],
        12,
        3,
      ),
      { pos: [0, 0.5, 0], color: P.clay },
    );
    c.add(ball(0.2, 14, 10), { pos: [0, 1.2, 0], color: '#f0d191' });
    c.add(cyl(0.36, 0.38, 0.04, 16), { pos: [0, 1.33, 0], rot: [0.1, 0, 0.08], color: P.mustard });
    c.add(cone(0.2, 0.28, 14), { pos: [0.02, 1.46, 0], rot: [0.1, 0, 0.08], color: P.mustard });
    for (const s of [-1, 1]) c.add(ball(0.03, 8, 6), { pos: [s * 0.075, 1.21, 0.18], color: P.ink });
    c.pop();
    for (const [x0, z0, x1, z1] of [
      [-2.5, -1.95, -2.5, 1.95],
      [-2.5, 1.95, 1.3, 1.95],
    ]) {
      const l = Math.hypot(x1 - x0, z1 - z0),
        n = Math.round(l / 0.62),
        a = Math.atan2(x1 - x0, z1 - z0);
      for (let i = 0; i <= n; i++)
        c.add(rbox(0.1, 0.52, 0.1, 0.035, 1), {
          pos: [x0 + ((x1 - x0) * i) / n, 0.24, z0 + ((z1 - z0) * i) / n],
          color: vary(P.cream, 0.03),
        });
      for (const y of [0.2, 0.38])
        c.add(rbox(0.05, 0.07, l, 0.02, 1), { pos: [(x0 + x1) / 2, y, (z0 + z1) / 2], rot: [0, a, 0], color: P.cream });
    }
  },
  cave(c) {
    // rocky mouth at the foot of the hill, facing the village
    c.push([0.2, 0.58 - groundHeight(SITES.cave.x, SITES.cave.z), 0.2], [0, 0.785, 0]);
    for (const [x, y, z, r, s] of [
      [-1.3, 0.3, 0, 0.85, 1],
      [1.35, 0.3, 0.05, 0.9, 2],
      [-1.12, 1.3, -0.25, 0.75, 3],
      [1.15, 1.35, -0.25, 0.8, 4],
      [-0.5, 2.05, -0.3, 0.78, 5],
      [0.55, 2.1, -0.3, 0.82, 6],
      [-1.9, 0.15, 0.5, 0.5, 7],
      [2, 0.1, 0.55, 0.45, 8],
    ])
      c.add(lump(r, 0.14, 1.9, s, 3), { pos: [x, y, z], color: P.stoneDark, color2: '#cdbda6' });
    c.add(slab(arch(1.7, 1.95), 0.3, 0.05), { pos: [0, 0, -0.25], color: '#2a2036' });
    c.add(slab(arch(1.2, 1.4), 0.06, 0.02), { pos: [0, 0, -0.04], color: '#3c2d57', glow: 0.8 });
    for (const [x, y, z, h, k] of [
      [-1.05, 0.5, 0.75, 0.75, '#7ce0ff'],
      [-0.86, 0.4, 0.85, 0.45, '#b69cff'],
      [1.08, 0.5, 0.8, 0.62, '#b69cff'],
      [1.3, 0.42, 0.85, 0.42, '#7ce0ff'],
    ])
      c.add(new THREE.OctahedronGeometry(0.17, 0), {
        pos: [x, y - 0.15, z],
        scale: [0.75, h * 3, 0.75],
        rot: [0.12, x, x * 0.2],
        color: k,
        glow: 1.6,
      });
    for (const x of [-0.95, 0.95]) paperLamp(c, x * 0.98, 1.62, 0.55, '#ffb155');
    for (const [x, z] of [
      [-0.4, 2.45],
      [0.55, 2.3],
    ])
      c.add(lump(0.2, 0.1, 2, x, 2, 0.5), { pos: [x * 0.8, 2.75, -0.2], color: P.leafDark, color2: P.leaf });
    c.pop();
  },
  arena(c) {
    const k = ['#79d044', '#c9b0ff', '#ff8a3c', '#4fc0f0'];
    for (let i = 0; i < 4; i++) {
      const a = i * H + 0.785,
        x = Math.cos(a) * 2.55,
        z = Math.sin(a) * 2.55;
      c.push([x, 0, z]);
      c.add(rbox(0.46, 0.2, 0.46, 0.06), { pos: [0, 0.08, 0], color: P.stoneDark });
      c.add(rbox(0.28, 0.75, 0.28, 0.06), { pos: [0, 0.5, 0], color: P.stoneWarm });
      c.add(rbox(0.56, 0.12, 0.56, 0.05), { pos: [0, 1.28, 0], color: P.stoneDark });
      c.add(ball(0.19, 14, 10), { pos: [0, 1.04, 0], color: k[i], glow: 2.6 });
      c.add(cone(0.3, 0.24, 4), { pos: [0, 1.44, 0], rot: [0, 0.785, 0], color: P.stone });
      c.pop();
    }
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      if (
        Math.abs(((a + 0.785) % 1.571) - 0) < 0.14 ||
        Math.abs(((a + 0.785) % 1.571) - 1.571) < 0.14 ||
        (a > 3.5 && a < 4)
      )
        continue;
      c.add(lump(0.2, 0.12, 2, i, 1, 0.4), {
        pos: [Math.cos(a) * 2.75, 0.06, Math.sin(a) * 2.75],
        rot: [0, i, 0],
        color: P.stone,
        color2: P.cream,
      });
    }
  },
  plaza(c) {
    // the old zelkova with a bench ring and hanging lanterns
    c.add(
      turn(
        [
          [1.02, 0],
          [1, 0.3],
          [0.86, 0.36],
          [0.86, 0.24],
          [0.7, 0.24],
        ],
        28,
        1,
      ),
      { color: P.stoneWarm, color2: P.cream },
    );
    c.add(cyl(0.86, 0.86, 0.1, 24), { pos: [0, 0.2, 0], color: '#6b8f3f' });
    c.add(
      turn(
        [
          [0.62, 0],
          [0.42, 0.3],
          [0.3, 0.9],
          [0.27, 1.5],
          [0.36, 2.1],
        ],
        14,
        4,
      ),
      { pos: [0, 0.18, 0], color: P.woodDark, color2: P.wood },
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      c.add(pill(0.1, 0.42, 7), {
        pos: [Math.cos(a) * 0.45, 0.3, Math.sin(a) * 0.45],
        rot: [0, -a, 1.15],
        color: P.woodDark,
      });
    }
    for (const [a, t, l] of [
      [0.4, 0.75, 1.3],
      [2.1, 0.8, 1.25],
      [3.6, 0.7, 1.35],
      [5.2, 0.85, 1.2],
    ])
      c.add(cyl(0.07, 0.15, l, 9), {
        pos: [Math.cos(a) * 0.5, 2.45, Math.sin(a) * 0.5],
        rot: [Math.sin(a) * t, 0, -Math.cos(a) * t],
        color: P.wood,
      });
    const L = [
      [0, 3.95, 0, 1.25],
      [1.15, 3.2, 0.35, 0.9],
      [-1.1, 3.25, 0.45, 0.95],
      [0.25, 3.05, 1.15, 0.85],
      [-0.3, 3.2, -1.15, 0.9],
      [0.95, 3.55, -0.75, 0.8],
      [-0.9, 3.75, -0.5, 0.8],
      [0.6, 4.15, 0.6, 0.75],
      [-0.55, 4.05, 0.7, 0.75],
    ];
    L.forEach(([x, y, z, r], i) =>
      c.add(lump(r, 0.1, 3, i + 1, 4, 0.3), { pos: [x, y, z], color: '#4a8a3f', color2: '#b4d65f', mix: 0.9, sway: 1 }),
    );
    for (const [x, y, z, k] of [
      [1.5, 2.15, 0.75, '#ffc163'],
      [-1.35, 2.2, 0.95, '#ff9d6b'],
      [0.3, 2.0, 1.7, '#ffd98a'],
      [-0.6, 2.2, -1.5, '#ffc163'],
      [1.3, 2.4, -0.9, '#ff9d6b'],
    ]) {
      c.add(cyl(0.01, 0.01, 0.55, 5), { pos: [x, y + 0.42, z], color: P.woodDark });
      paperLamp(c, x, y, z, k, 1.05);
    }
  },
};

export function buildVillage() {
  const c = new Clay();
  for (const [id, s] of Object.entries(SITES))
    if (place[id]) {
      c.push(
        [s.x, groundHeight(s.x, s.z), s.z],
        [0, s.face && ['library', 'workshop', 'bakery', 'shop'].includes(id) ? s.face : 0, 0],
      );
      place[id](c);
      c.pop();
    }
  // Pier and boat.
  for (let i = 0; i < 17; i++)
    c.add(rbox(1.72, 0.1, 0.3, 0.035, 1), {
      pos: [1.5 + rng.range(-0.04, 0.04), PIER.y - 0.05, PIER.z0 + 0.15 + i * 0.335],
      rot: [0, rng.range(-0.02, 0.02), 0],
      color: vary(P.woodLight, 0.05),
    });
  for (const x of [0.66, 2.34])
    for (let i = 0; i < 5; i++) {
      c.add(cyl(0.1, 0.11, 1.5, 9), { pos: [x, -0.05, 15.3 + i * 1.25], color: P.woodDark });
      c.add(cyl(0.12, 0.12, 0.07, 9), { pos: [x, 0.72, 15.3 + i * 1.25], color: P.cream });
    }
  barrel(c, 2.1, PIER.y, 19.9, 0.9);
  crate(c, 0.95, PIER.y, 20.1, 0.42, 0.2);
  // Signs next to the plaza.
  c.push([-2.3, groundHeight(-2.3, 4.3), 4.3], [0, 0.4, 0]);
  c.add(cyl(0.055, 0.065, 1.5, 8), { pos: [0, 0.75, 0], color: P.woodDark });
  for (const [y, r, k, s] of [
    [1.3, 0.3, P.woodLight, 1],
    [1.03, -0.4, P.honey, -1],
    [0.76, 0.15, P.rose, 1],
  ])
    c.add(
      slab(
        [
          [-0.36, -0.1],
          [0.3, -0.1],
          [0.44, 0],
          [0.3, 0.1],
          [-0.36, 0.1],
        ],
        0.05,
        0.02,
      ),
      { pos: [s * 0.12, y, 0.04], rot: [0, r, 0], scale: [s, 1, 1], color: k },
    );
  c.pop();
  // Paper lamps on strings, lamp post to tree.
  const y = (x, z) => groundHeight(x, z);
  for (const [a, b] of [
    [
      [2.9, 3.3],
      [0.5, 1.6],
    ],
    [
      [-3.1, 3.1],
      [-0.5, 1.6],
    ],
    [
      [-2.9, -1.4],
      [-0.5, 0.5],
    ],
    [
      [2.9, -1.7],
      [0.5, 0.5],
    ],
  ]) {
    let i = 0;
    string(c, [a[0], y(...a) + 1.42, a[1]], [b[0], y(...b) + 2.35, b[1]], 7, 0.28, (p) => {
      const k = [P.clay, P.honey, P.teal, P.white][i++ % 4];
      c.add(
        slab(
          [
            [-0.1, 0],
            [0.1, 0],
            [0, -0.2],
          ],
          0.02,
          0.008,
        ),
        { pos: [p[0], p[1] - 0.01, p[2]], rot: [0, Math.atan2(b[0] - a[0], b[1] - a[1]) + H, 0], color: k },
      );
    });
  }
  lighthouseBody(c);
  const mesh = new THREE.Mesh(c.build({ ao: 0 }), clay({ bump: 0.035, sway: true, hole: true }));
  mesh.name = 'village';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export const LIGHT_POS = [11.4, 0, -11.8];
export const LIGHT_COLORS = ['#7be04a', '#b99bff', '#ff8a3c', '#3fb6ff'];
export const lampHeight = () => groundHeight(LIGHT_POS[0], LIGHT_POS[2]) + 6.15;
function lighthouseBody(c) {
  const [x, , z] = LIGHT_POS;
  c.push([x, groundHeight(x, z), z]);
  c.add(cyl(1.7, 1.85, 0.36, 26), { pos: [0, 0.12, 0], color: P.stone, color2: P.stoneWarm });
  const R = (y) => 1.28 - y * 0.115;
  for (let i = 0; i < 5; i++) {
    const y0 = 0.28 + i * 0.98;
    c.add(cyl(R(y0 + 0.98), R(y0), 0.985, 26), { pos: [0, y0 + 0.49, 0], color: i % 2 ? P.clay : P.cream });
  }
  c.add(cyl(1.12, 0.85, 0.22, 26), { pos: [0, 5.28, 0], color: P.stoneWarm });
  c.add(ring(1.03, 0.035, 6, 26), { pos: [0, 5.72, 0], rot: [H, 0, 0], color: P.woodDark });
  for (let i = 0; i < 12; i++)
    c.add(cyl(0.025, 0.025, 0.36, 6), {
      pos: [Math.cos(i * 0.5236) * 1.03, 5.55, Math.sin(i * 0.5236) * 1.03],
      color: P.woodDark,
    });
  for (let i = 0; i < 8; i++)
    c.add(cyl(0.035, 0.035, 1, 6), {
      pos: [Math.cos(i * 0.785 + 0.39) * 0.6, 5.9, Math.sin(i * 0.785 + 0.39) * 0.6],
      color: P.woodDark,
    });
  c.add(
    turn(
      [
        [0.86, 0],
        [0.8, 0.09],
        [0.44, 0.5],
        [0.12, 0.86],
        [0, 0.92],
      ],
      24,
      4,
    ),
    { pos: [0, 6.38, 0], color: P.teal, color2: '#58b3a8' },
  );
  c.add(ball(0.11, 12, 9), { pos: [0, 7.36, 0], color: P.honey });
  c.push([0, 0, 0], [0, -0.9, 0]);
  door(c, 0, 1.24, { y: 0.26, color: P.teal });
  for (const y of [2.3, 3.75]) windowBox(c, 0, y, R(y) + 0.0, { w: 0.4, round: true });
  c.pop();
  c.push([2.2, 0, 1.6], [0, -0.5, 0], 0.72);
  house(c, {
    w: 2.1,
    d: 1.9,
    h: 1.4,
    rise: 1,
    roof: P.clay,
    doorColor: P.honey,
    chimney: [0.55, -0.2],
    side: false,
    front: [],
  });
  c.pop();
  c.pop();
}

/** Four coloured lamps plus their beams; dark until each rival is beaten. */
export class LighthouseLight {
  constructor() {
    this.group = new THREE.Group();
    this.group.position.set(LIGHT_POS[0], lampHeight(), LIGHT_POS[2]);
    this.level = [0, 0, 0, 0];
    this.want = [0, 0, 0, 0];
    this.lamps = new THREE.InstancedMesh(ball(0.2, 14, 10), new THREE.MeshBasicMaterial(), 4);
    this.lamps.name = 'lighthouse-lamps';
    const g = new THREE.CylinderGeometry(2.6, 0.12, 30, 20, 1, true);
    g.translate(0, 15, 0);
    g.rotateX(Math.PI / 2);
    g.rotateX(0.06);
    this.beams = new THREE.InstancedMesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader:
          'varying float k; varying vec3 c, n, e; void main(){ k=uv.y; c=instanceColor; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); n=normalize(normalMatrix*mat3(instanceMatrix)*normal); e=normalize(-p.xyz); gl_Position=projectionMatrix*p; }',
        fragmentShader:
          'varying float k; varying vec3 c, n, e; void main(){ float f=pow(abs(dot(normalize(n),normalize(e))),1.6); gl_FragColor=vec4(c*f*pow(1.-k,1.7)*.95,1.); }',
      }),
      4,
    );
    this.beams.name = 'lighthouse-beams';
    this.beams.frustumCulled = false;
    this.group.add(this.lamps, this.beams);
    this.t = 0;
    this.update(0);
  }
  update(dt) {
    this.t += dt;
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      c = new THREE.Color(),
      up = new THREE.Vector3(0, 1, 0),
      one = new THREE.Vector3(1, 1, 1);
    let any = 0;
    for (let i = 0; i < 4; i++) {
      this.level[i] += (this.want[i] - this.level[i]) * Math.min(1, dt * 2.5);
      const l = this.level[i],
        a = (i * Math.PI) / 2 + this.t * 0.35;
      any = Math.max(any, l);
      m.makeTranslation(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3);
      this.lamps.setMatrixAt(i, m);
      this.lamps.setColorAt(i, c.set(LIGHT_COLORS[i]).multiplyScalar(0.12 + l * 4));
      m.compose(new THREE.Vector3(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5), q.setFromAxisAngle(up, a), one);
      this.beams.setMatrixAt(i, m);
      this.beams.setColorAt(i, c.set(LIGHT_COLORS[i]).multiplyScalar(l * (0.25 + 0.75 * (this.night ?? 1))));
    }
    for (const o of [this.lamps, this.beams]) {
      o.instanceMatrix.needsUpdate = true;
      o.instanceColor.needsUpdate = true;
    }
    this.beams.visible = any > 0.01;
  }
}
/** Pinwheels on the singing hill, one draw call, turned by the wind. */
export class Pinwheels {
  constructor() {
    const c = new Clay(),
      k = [P.clay, P.honey, P.teal, P.lilac];
    for (let i = 0; i < 4; i++) {
      c.push([0, 0, 0], [0, 0, i * H]);
      c.add(
        slab(
          [
            [0, 0],
            [0.42, 0.02],
            [0.36, 0.26],
            [0.1, 0.12],
          ],
          0.02,
          0.01,
        ),
        { rot: [0, 0.25, 0], color: k[i] },
      );
      c.pop();
    }
    c.add(ball(0.05, 8, 6), { pos: [0, 0, 0.05], color: P.cream });
    const s = new Clay();
    s.add(cyl(0.025, 0.035, 1, 7), { pos: [0, -0.5, -0.06], color: P.cream });
    const G = SITES.garden;
    this.spots = [
      [-1.5, -1.2, 1.3],
      [-0.9, 1.5, 1.05],
      [1.9, 1.1, 1.2],
      [0.6, 1.9, 0.9],
      [-1.9, 0.3, 0.95],
      [2.3, -0.4, 1.4],
      [-0.3, -2.1, 1.5],
    ]
      .map(([x, z, h]) => [G.x + x, groundHeight(G.x + x, G.z + z) + h, G.z + z, h])
      .filter(([x, , z]) => shore(x, z) > 2);
    const mt = clay({ bump: 0, side: THREE.DoubleSide });
    this.wheels = new THREE.InstancedMesh(c.build(), mt, this.spots.length);
    this.wheels.name = 'pinwheels';
    this.wheels.castShadow = true;
    this.poles = new THREE.InstancedMesh(s.build(), clay({ bump: 0 }), this.spots.length);
    this.poles.name = 'pinwheel-poles';
    this.poles.castShadow = true;
    const m = new THREE.Matrix4();
    this.spots.forEach((p, i) => {
      m.compose(new THREE.Vector3(p[0], p[1], p[2]), new THREE.Quaternion(), new THREE.Vector3(1, p[3], 1));
      this.poles.setMatrixAt(i, m);
    });
    this.group = new THREE.Group();
    this.group.add(this.wheels, this.poles);
    this.update(0);
  }
  update(t) {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      e = new THREE.Euler();
    this.spots.forEach((p, i) => {
      e.set(0, -0.3 + i * 0.12, -(t * (1.6 + (i % 3) * 0.5) + i), 'YXZ');
      m.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromEuler(e), new THREE.Vector3(1, 1, 1));
      this.wheels.setMatrixAt(i, m);
    });
    this.wheels.instanceMatrix.needsUpdate = true;
  }
}
/** A small sailing boat that bobs by the pier. */
export function buildBoat() {
  const c = new Clay();
  const hull = new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  c.add(hull, { scale: [0.62, 0.55, 1.35], color: P.tealDark, color2: P.teal });
  c.add(ring(1, 0.07, 8, 28), { rot: [H, 0, 0], scale: [0.62, 1.35, 1], color: P.cream });
  c.add(cyl(0.97, 0.97, 0.03, 24), { pos: [0, -0.1, 0], scale: [0.6, 1, 1.32], color: P.woodLight });
  c.add(cyl(0.04, 0.055, 2.5, 8), { pos: [0, 1.15, 0.15], color: P.wood });
  const s = new THREE.PlaneGeometry(1.35, 1.75, 8, 8),
    p = s.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.3 * Math.cos(p.getX(i) * 1.6) * Math.cos(p.getY(i) * 1.1));
  s.computeVertexNormals();
  c.add(s, { pos: [0, 1.4, -0.05], rot: [0, Math.PI, 0], color: P.cream, color2: P.white });
  c.add(rbox(1.5, 0.07, 0.07, 0.03, 1), { pos: [0, 2.28, 0.08], color: P.wood });
  c.add(ball(0.24, 14, 10), { pos: [0, 1.5, -0.36], scale: [1, 1, 0.12], color: P.clay });
  barrel(c, 0, -0.08, 0.75, 0.6);
  const m = new THREE.Mesh(c.build(), clay({ side: THREE.DoubleSide }));
  m.name = 'boat';
  m.castShadow = true;
  return m;
}
