// The island as plain data: heights, roads, sites, obstacles and a 40x40 walk grid.
// World units are tiles; (0, 0) is the middle of the island, +z points south.
import { Rng, hashSeed } from './rng.js';

export const SIZE = 40,
  HALF = SIZE / 2;
export const SITES = {
  plaza: { name: '느티나무 광장', x: 0, z: 1, r: 3.4, door: [0.6, 4.2] },
  lighthouse: { name: '네빛 등대', x: 11.2, z: -11.4, r: 3, door: [9, -9.7], face: 2.6 },
  library: { name: '솔미 책방', x: -6.8, z: -3.8, r: 2.6, door: [-5.4, -1.4], face: 0.35 },
  dojo: { name: '가람 도장', x: -11, z: 3.2, r: 2.8, door: [-8.2, 3.4], face: 1.5 },
  workshop: { name: '두레 공방', x: 6.2, z: -4.6, r: 2.6, door: [5, -2.1], face: -0.35 },
  garden: { name: '바람개비 언덕', x: 11.8, z: -0.4, r: 2.6, door: [10, 0.8] },
  bakery: { name: '보리 빵집', x: -6, z: 6.4, r: 2.5, door: [-3.6, 6.4], face: 1.35 },
  shop: { name: '차돌 가게', x: 6.4, z: 5.4, r: 2.4, door: [4.1, 5], face: -1.35 },
  farm: { name: '달래 밭', x: -10.2, z: 11, r: 2.8, door: [-7.6, 9.9] },
  pier: { name: '여울 부두', x: 1.4, z: 17.4, r: 2, door: [1.4, 15.4] },
  cave: { name: '메아리 굴', x: -10.2, z: -10.2, r: 3, door: [-7.9, -7.9] },
  arena: { name: '겨루기 마당', x: 10.4, z: 10.4, r: 2.9, door: [7.9, 8.6] },
};
const HILLS = [
  { x: 11.4, z: -11.6, rx: 5, rz: 4.4, h: 2.1 },
  { x: -11.6, z: -12.4, rx: 5.2, rz: 4.6, h: 2.7 },
  { x: 12.4, z: -0.6, rx: 4, rz: 3.4, h: 0.95 },
];
const RAMPS = [
  { a: [5.2, -8.2, 0.6], b: [8.7, -9.7, 2.7], w: 1.15 },
  { a: [7.4, 1.5, 0.6], b: [9.9, 0.5, 1.55], w: 1.15 },
];
const NOTCH = [-9.1, -9.1, 1.75]; // flat floor in front of the cave mouth
const ROADS = [
  [
    [0, 4.4],
    [-0.6, 7.4],
    [1.2, 11],
    [1.4, 15.8],
  ],
  [
    [-2.8, 0.2],
    [-4.6, -0.6],
    [-5.4, -1.8],
  ],
  [
    [-3, 1.8],
    [-5.6, 2.8],
    [-8.6, 3.3],
  ],
  [
    [2.6, -0.6],
    [4.4, -1.2],
    [5.1, -2.6],
  ],
  [
    [3.2, 1.4],
    [5.2, 2],
    [7.4, 1.5],
    [9.9, 0.5],
  ],
  [
    [-1.6, 4],
    [-2.6, 5.8],
    [-3.9, 6.4],
  ],
  [
    [2, 3.8],
    [3.2, 4.8],
    [4.4, 5],
  ],
  [
    [-2.8, 5.9],
    [-4.4, 9],
    [-7.6, 9.9],
  ],
  [
    [0, -2],
    [1.4, -5.4],
    [3.4, -7.6],
    [5.2, -8.2],
    [8.7, -9.7],
  ],
  [
    [1, -4.6],
    [-3, -7],
    [-7.6, -7.6],
    [-8.6, -8.4],
  ],
  [
    [3, 4.8],
    [5, 8],
    [7.9, 8.6],
    [9, 9.4],
  ],
];
export const PIER = { x0: 0.5, x1: 2.5, z0: 15, z1: 20, y: 0.42 };

const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const smooth = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Smooth value noise, about 0..1. */
export function noise2(x, y) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    u = smooth(0, 1, x - xi),
    v = smooth(0, 1, y - yi);
  const h = (i, j) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}

/** Distance from the shore; positive on land. */
export function shore(x, z) {
  const a = Math.atan2(z, x),
    cape = (at, size) => {
      const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)) / 0.4;
      return size * Math.exp(-d * d);
    };
  return (
    17.3 +
    cape(-0.8, 2.6) +
    cape(-2.33, 1.9) +
    0.75 * Math.sin(3 * a + 1.1) +
    0.5 * Math.sin(5 * a + 2.4) +
    0.25 * Math.sin(11 * a) -
    Math.sqrt(x * x + z * z)
  );
}
function segment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax,
    vz = bz - az,
    t = clamp01(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)),
    dx = px - ax - vx * t,
    dz = pz - az - vz * t;
  return [Math.sqrt(dx * dx + dz * dz), t];
}
/** Ground height without the pier. Hills are chunky terraces with a short steep edge. */
export function groundHeight(x, z) {
  const d = shore(x, z);
  let h = d < 0 ? -1.5 * smooth(0, 4, -d) : 0.3 * smooth(0, 1.7, d);
  h += 0.3 * smooth(1.8, 2.25, d);
  for (const k of HILLS) {
    const nx = (x - k.x) / k.rx,
      nz = (z - k.z) / k.rz,
      a = Math.atan2(nz, nx);
    const e = 1 + 0.05 * Math.sin(4 * a + k.x) + 0.035 * Math.sin(7 * a) - Math.sqrt(nx * nx + nz * nz);
    const lower = smooth(-0.02, 0.11, e),
      upper = smooth(0.2, 0.33, e);
    h += k.h * (k.h > 1.5 ? lower * 0.55 + upper * 0.45 : smooth(-0.04, 0.16, e)) * smooth(0.6, 1.8, d);
  }
  for (const r of RAMPS) {
    const [dist, t] = segment(x, z, r.a[0], r.a[1], r.b[0], r.b[1]);
    const w = 1 - smooth(r.w * 0.75, r.w * 1.35, dist);
    if (w > 0) h = lerp(h, lerp(r.a[2], r.b[2], t), w);
  }
  const nd = Math.sqrt((x - NOTCH[0]) ** 2 + (z - NOTCH[1]) ** 2);
  if (nd < NOTCH[2] * 1.3) h = lerp(h, 0.6, 1 - smooth(NOTCH[2] * 0.92, NOTCH[2] * 1.28, nd));
  return h;
}
const onRamp = (x, z) => RAMPS.some((r) => segment(x, z, r.a[0], r.a[1], r.b[0], r.b[1])[0] < 0.75);
export const onPier = (x, z) => x > PIER.x0 && x < PIER.x1 && z > PIER.z0 && z < PIER.z1;
export const walkHeight = (x, z) => (onPier(x, z) ? Math.max(PIER.y, groundHeight(x, z)) : groundHeight(x, z));

// Roads as densely sampled curves (Catmull-Rom).
const roadPoints = ROADS.map((p) => {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < 8; k++) {
      const t = k / 8,
        f = (m) =>
          0.5 *
          (2 * b[m] +
            (c[m] - a[m]) * t +
            (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t +
            (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p[p.length - 1]);
  return out;
});
export function roadDistance(x, z) {
  let best = Math.max(0, Math.sqrt((x - SITES.plaza.x) ** 2 + (z - SITES.plaza.z) ** 2) - 2.9);
  for (const r of roadPoints)
    for (let i = 0; i < r.length - 1; i++) {
      const [d] = segment(x, z, r[i][0], r[i][1], r[i + 1][0], r[i + 1][1]);
      if (d < best) best = d;
    }
  return best;
}

/** Fixed obstacles: rotated boxes [x, z, half width, half depth, angle] and circles [x, z, r]. */
export const BOXES = [
  ['library', 1.75, 1.5],
  ['workshop', 1.8, 1.5],
  ['bakery', 1.7, 1.5],
  ['shop', 1.55, 1.3],
].map(([id, w, d]) => [SITES[id].x, SITES[id].z, w, d, SITES[id].face]);
export const CIRCLES = [
  [0, 1, 1.05],
  [11.4, -11.8, 1.6],
  [-12.2, 3, 1.6],
  [-10.4, 2.1, 0.3],
  [-10.4, 4.6, 0.3],
  [12.4, -1, 1.1],
  [-10.1, -10.1, 1.3],
  [-10.9, -8.5, 0.8],
  [-8.5, -10.9, 0.8],
  [13.6, -10.2, 1],
  [-11.4, 8.7, 0.4],
];
/** Lantern posts around the village; they light up at night. */
export const LAMPS = [
  [2.9, 3.3],
  [-3.1, 3.1],
  [-2.9, -1.4],
  [2.9, -1.7],
  [-0.9, 9],
  [2.6, 13.9],
  [-6.9, 2],
  [4, 6.9],
  [6.4, 0.7],
  [-1.9, -6.1],
  [4.4, -7],
  [-6.4, -7],
];

export function buildWorld(seed = 7) {
  const rng = new Rng(hashSeed('island', seed));
  const n = SIZE,
    walk = new Uint8Array(n * n),
    cost = new Float32Array(n * n),
    height = new Float32Array(n * n);
  const trees = [],
    rocks = [],
    bushes = [];
  const siteFree = (x, z, pad) =>
    Object.values(SITES).every(
      (s) => Math.hypot(s.x - x, s.z - z) > s.r + pad && Math.hypot(s.door[0] - x, s.door[1] - z) > 1.3,
    );
  const slope = (x, z) =>
    Math.max(
      Math.abs(groundHeight(x + 0.4, z) - groundHeight(x - 0.4, z)),
      Math.abs(groundHeight(x, z + 0.4) - groundHeight(x, z - 0.4)),
    );
  for (let i = 0; i < 4000 && trees.length < 96; i++) {
    const x = rng.range(-17, 17),
      z = rng.range(-17, 17),
      d = shore(x, z);
    const wood = noise2(x * 0.16 + 9, z * 0.16 + 4) + smooth(11, 16, Math.hypot(x, z)) * 0.32;
    if (d < 2.7 || wood < 0.4 || roadDistance(x, z) < 1.35 || !siteFree(x, z, 0.5) || slope(x, z) > 0.25) continue;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1.15)) continue;
    const cold = z < -5 ? 0.62 : 0.2;
    trees.push({
      x,
      z,
      kind: rng.chance(cold) ? 'pine' : rng.chance(0.2) ? 'blossom' : 'round',
      s: rng.range(0.8, 1.2),
      a: rng.range(0, 6.28),
      tint: rng.next(),
    });
  }
  for (let i = 0; i < 500 && rocks.length < 34; i++) {
    const x = rng.range(-18, 18),
      z = rng.range(-18, 18),
      d = shore(x, z);
    if (
      d < 0.4 ||
      roadDistance(x, z) < 1.2 ||
      !siteFree(x, z, 0.4) ||
      trees.some((t) => Math.hypot(t.x - x, t.z - z) < 1)
    )
      continue;
    rocks.push({ x, z, s: rng.range(0.25, d < 2 ? 0.7 : 0.45), a: rng.range(0, 6.28) });
  }
  for (let i = 0; i < 900 && bushes.length < 60; i++) {
    const x = rng.range(-16, 16),
      z = rng.range(-16, 16);
    if (
      shore(x, z) < 2.6 ||
      roadDistance(x, z) < 0.95 ||
      !siteFree(x, z, -0.5) ||
      slope(x, z) > 0.25 ||
      BOXES.some((b) => inBox(b, x, z, 0.3)) ||
      CIRCLES.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + 0.3)
    )
      continue;
    if (trees.concat(bushes).some((t) => Math.hypot(t.x - x, t.z - z) < 0.85)) continue;
    bushes.push({ x, z, s: rng.range(0.6, 1), a: rng.range(0, 6.28), tint: rng.next() });
  }
  const solid = [
    ...CIRCLES,
    ...trees.map((t) => [t.x, t.z, 0.3]),
    ...rocks.filter((r) => r.s > 0.36).map((r) => [r.x, r.z, r.s]),
    ...LAMPS.map((l) => [l[0], l[1], 0.12]),
  ];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i - HALF + 0.5,
        z = j - HALF + 0.5,
        k = j * n + i,
        pier = onPier(x, z);
      height[k] = walkHeight(x, z);
      const free =
        !BOXES.some((b) => inBox(b, x, z, 0.32)) && !solid.some((c) => Math.hypot(c[0] - x, c[1] - z) < c[2] + 0.34);
      walk[k] = pier || (shore(x, z) > 0.45 && (slope(x, z) < 0.62 || onRamp(x, z)) && free) ? 1 : 0;
      cost[k] = roadDistance(x, z) < 0.9 || pier ? 1 : 1.5;
    }
  const grid = { size: n, walk, cost };
  // Keep only the part that can be reached from the plaza.
  const [sx, sy] = toCell(...SITES.plaza.door),
    seen = new Uint8Array(n * n),
    todo = [sy * n + sx];
  seen[todo[0]] = 1;
  while (todo.length) {
    const k = todo.pop(),
      x = k % n,
      y = (k / n) | 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const a = x + dx,
        b = y + dy,
        m = b * n + a;
      if (a < 0 || b < 0 || a >= n || b >= n || seen[m] || !walk[m] || Math.abs(height[m] - height[k]) > 0.75) continue;
      seen[m] = 1;
      todo.push(m);
    }
  }
  for (let k = 0; k < n * n; k++) walk[k] &= seen[k];
  return { seed, grid, height, trees, rocks, bushes };
}
function inBox([cx, cz, w, d, a], x, z, pad) {
  const c = Math.cos(a),
    s = Math.sin(a),
    dx = x - cx,
    dz = z - cz;
  return Math.abs(dx * c - dz * s) < w + pad && Math.abs(dx * s + dz * c) < d + pad;
}
export const toCell = (x, z) => [
  Math.max(0, Math.min(SIZE - 1, Math.floor(x + HALF))),
  Math.max(0, Math.min(SIZE - 1, Math.floor(z + HALF))),
];
export const toWorld = (i, j) => [i - HALF + 0.5, j - HALF + 0.5];
