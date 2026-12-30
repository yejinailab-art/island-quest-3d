// Trees, bushes, grass, flowers, rocks and lantern posts: one instanced mesh per kind.
import * as THREE from 'three';
import { Rng } from '../rules/rng.js';
import { groundHeight, shore, roadDistance, noise2, SITES, BOXES, CIRCLES, LAMPS } from '../rules/world.js';
import { Clay, lump, cyl, cone, ball, turn, rbox, ring } from './geo.js';
import { clay, swayDepth } from './materials.js';
import { P } from './palette.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _y = new THREE.Vector3(0, 1, 0),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();
export function instances(geo, mat, list, { shadow = true, name = '', depth = null } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
  mesh.count = list.length;
  mesh.name = name;
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  const c = new THREE.Color();
  list.forEach((o, i) => {
    _q.setFromAxisAngle(_y, o.a || 0);
    _m.compose(
      _p.set(o.x, o.y ?? groundHeight(o.x, o.z), o.z),
      _q,
      typeof o.s === 'number' ? _s.setScalar(o.s) : _s.set(...o.s),
    );
    mesh.setMatrixAt(i, _m);
    if (o.c) mesh.setColorAt(i, c.set(o.c));
  });
  if (depth) mesh.customDepthMaterial = depth;
  mesh.computeBoundingSphere();
  return mesh;
}

export function roundTree(top = '#a9cf58', low = '#4f8f41') {
  const c = new Clay();
  c.add(
    turn(
      [
        [0.24, 0],
        [0.15, 0.18],
        [0.12, 0.7],
        [0.16, 1.1],
      ],
      10,
      3,
    ),
    { color: P.woodDark, color2: P.wood },
  );
  c.add(cyl(0.05, 0.08, 0.5, 7), { pos: [0.18, 0.85, 0.02], rot: [0, 0, -0.7], color: P.wood });
  for (const [x, y, z, r, s] of [
    [0, 1.55, 0, 0.78, 1],
    [0.48, 1.32, 0.16, 0.46, 2],
    [-0.46, 1.38, 0.12, 0.5, 3],
    [0.08, 1.3, 0.5, 0.44, 4],
    [-0.05, 1.36, -0.46, 0.46, 5],
    [0.1, 2.05, -0.04, 0.48, 6],
  ])
    c.add(lump(r, 0.1, 2.6, s, 3, 0.25), { pos: [x, y, z], color: low, color2: top, mix: 0.85, sway: 1 });
  return c.build({ ao: 0.35, aoTop: 0.5 });
}
export function pineTree() {
  const c = new Clay();
  c.add(cyl(0.1, 0.17, 0.6, 9), { pos: [0, 0.3, 0], color: P.woodDark });
  [
    [0.82, 0.85, 0.72],
    [0.66, 0.8, 1.22],
    [0.48, 0.72, 1.7],
    [0.28, 0.56, 2.14],
  ].forEach(([r, h, y], i) =>
    c.add(
      turn(
        [
          [r * 0.55, -h * 0.42],
          [r, -h * 0.5],
          [r * 0.96, -h * 0.36],
          [r * 0.52, 0.02],
          [r * 0.16, h * 0.42],
          [0, h * 0.5],
        ],
        14,
        3,
      ),
      {
        pos: [0, y, 0],
        rot: [0, i * 0.5, 0],
        color: P.pineDark,
        color2: i > 1 ? '#6fae6a' : '#569a62',
        mix: 1.3,
        sway: 0.3 + i * 0.2,
      },
    ),
  );
  return c.build({ ao: 0.35, aoTop: 0.5 });
}
export function buildFoliage(world) {
  const out = [],
    leaf = clay({ hole: true, sway: true, bump: 0.034, rough: 0.85 }),
    depth = swayDepth(),
    rng = new Rng(99);
  const by = (k) =>
    world.trees
      .filter((t) => t.kind === k)
      .map((t) => ({
        ...t,
        s: [t.s, t.s * (0.92 + t.tint * 0.24), t.s],
        c: new THREE.Color().setHSL(0.1, 0.35, 0.86 + t.tint * 0.13),
      }));
  out.push(
    instances(roundTree(), leaf, by('round'), { name: 'trees-round', depth }),
    instances(pineTree(), leaf, by('pine'), { name: 'trees-pine', depth }),
    instances(roundTree('#ffd9d3', '#ee8b96'), leaf, by('blossom'), { name: 'trees-blossom', depth }),
  );
  const b = new Clay();
  for (const [x, y, z, r, s] of [
    [0, 0.26, 0, 0.36, 1],
    [0.27, 0.18, 0.08, 0.24, 2],
    [-0.24, 0.2, 0.1, 0.25, 3],
  ])
    b.add(lump(r, 0.1, 2.4, s, 2, 0.5), { pos: [x, y, z], color: '#4d8d42', color2: '#a5cc56', sway: 0.35 });
  for (const [x, y, z] of [
    [0.1, 0.5, 0.24],
    [-0.22, 0.38, 0.27],
    [0.36, 0.34, 0.2],
  ])
    b.add(ball(0.045, 7, 5), { pos: [x, y, z], color: P.clay });
  out.push(instances(b.build({ ao: 0.4, aoTop: 0.35 }), leaf, world.bushes, { name: 'bushes', depth }));
  const r = new Clay();
  r.add(lump(1, 0.16, 1.7, 4, 2, 0.4), {
    pos: [0, 0.35, 0],
    scale: [1, 0.75, 0.9],
    color: P.stoneDark,
    color2: '#d8ccba',
  });
  r.add(lump(0.5, 0.14, 1.9, 2, 2, 0.4), { pos: [0.8, 0.14, 0.4], color: P.stoneDark, color2: '#cdbfae' });
  out.push(
    instances(r.build({ ao: 0.4, aoTop: 0.6 }), clay({ bump: 0.03, rough: 0.9 }), world.rocks, { name: 'rocks' }),
  );

  // Grass tufts and flowers, thicker in the meadows, never on roads or floors.
  const free = (x, z) =>
    shore(x, z) > 2.4 &&
    roadDistance(x, z) > 0.86 &&
    Math.hypot(x - SITES.arena.x, z - SITES.arena.z) > 2.9 &&
    !(Math.abs(x - SITES.farm.x) < 2.4 && Math.abs(z - SITES.farm.z) < 2) &&
    !BOXES.some((k) => Math.hypot(k[0] - x, k[1] - z) < 1.9) &&
    !CIRCLES.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + 0.12) &&
    Math.abs(groundHeight(x + 0.2, z) - groundHeight(x - 0.2, z)) < 0.16 &&
    Math.abs(groundHeight(x, z + 0.2) - groundHeight(x, z - 0.2)) < 0.16;
  const tufts = [],
    flowers = [];
  for (let i = 0; i < 9000 && tufts.length < 2100; i++) {
    const x = rng.range(-16, 16),
      z = rng.range(-16, 16);
    if (noise2(x * 0.7, z * 0.7 + 30) < 0.36 || !free(x, z)) continue;
    tufts.push({
      x,
      z,
      s: rng.range(0.65, 1.25),
      a: rng.range(0, 6.28),
      c: new THREE.Color().setHSL(rng.range(0.19, 0.27), 0.5, rng.range(0.42, 0.56)),
    });
  }
  const hues = ['#fffaf0', '#ffd35c', '#ff9d9d', '#c9a6f2', '#fffaf0'];
  for (let i = 0; i < 5000 && flowers.length < 360; i++) {
    const x = rng.range(-16, 16),
      z = rng.range(-16, 16),
      k = noise2(x * 0.5 + 70, z * 0.5);
    if (k < 0.6 || !free(x, z)) continue;
    flowers.push({
      x,
      z,
      s: rng.range(0.75, 1.2),
      a: rng.range(0, 6.28),
      c: hues[Math.floor(noise2(x * 0.35, z * 0.35 + 9) * 4.99)],
    });
  }
  const t = new Clay();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05,
      l = 0.16 + (i % 3) * 0.05;
    t.add(new THREE.ConeGeometry(0.026, l, 4, 1), {
      pos: [Math.cos(a) * 0.05, l / 2, Math.sin(a) * 0.05],
      rot: [Math.sin(a) * 0.32, 0, -Math.cos(a) * 0.32],
      color: '#8f9f72',
      color2: '#ffffff',
      sway: 0.9,
    });
  }
  const tg = t.build();
  {
    const n = tg.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.25, 0.95, n.getZ(i) * 0.25);
  } // light grass like the ground under it
  out.push(instances(tg, clay({ sway: true, bump: 0, rough: 1, rim: 0 }), tufts, { shadow: false, name: 'grass' }));
  const f = new Clay();
  f.add(cyl(0.01, 0.014, 0.17, 5), { pos: [0, 0.085, 0], color: '#6fa14a', sway: 0.6 });
  for (let i = 0; i < 5; i++) {
    const a = i * 1.2566;
    f.add(ball(0.036, 5, 3), {
      pos: [Math.cos(a) * 0.042, 0.18, Math.sin(a) * 0.042],
      scale: [1, 0.5, 1],
      color: '#ffffff',
      sway: 0.6,
    });
  }
  f.add(ball(0.024, 5, 3), { pos: [0, 0.195, 0], color: '#f4b041', sway: 0.6 });
  out.push(
    instances(f.build(), clay({ sway: true, bump: 0, rough: 0.9, rim: 0.4 }), flowers, {
      shadow: false,
      name: 'flowers',
    }),
  );
  out.push(
    instances(
      lampGeometry(),
      clay({ rough: 0.6, hole: true }),
      LAMPS.map(([x, z]) => ({ x, z, s: 1, a: Math.atan2(-x, -z) })),
      { name: 'lamps' },
    ),
  );
  return out;
}
export function lampGeometry() {
  const c = new Clay();
  c.add(cyl(0.13, 0.17, 0.14, 10), { pos: [0, 0.07, 0], color: P.stoneDark });
  c.add(cyl(0.045, 0.06, 1.35, 8), { pos: [0, 0.75, 0], color: P.woodDark });
  c.add(cyl(0.03, 0.03, 0.42, 6), { pos: [0, 1.38, 0.14], rot: [1.57, 0, 0], color: P.woodDark });
  c.add(ring(0.035, 0.01, 5, 10), { pos: [0, 1.33, 0.31], color: P.mustard });
  c.add(ball(0.15, 14, 10), { pos: [0, 1.15, 0.31], scale: [1, 1.1, 1], color: '#ffc163', glow: 3.4 });
  c.add(cyl(0.07, 0.1, 0.05, 10), { pos: [0, 1.31, 0.31], color: P.clay });
  c.add(cyl(0.08, 0.06, 0.04, 10), { pos: [0, 0.99, 0.31], color: P.clay });
  return c.build({ ao: 0.3, aoTop: 0.3 });
}
