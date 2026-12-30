// Peg-doll people and squishy cave creatures. Each one is a single skinned mesh.
import * as THREE from 'three';
import { Clay, rbox, ball, cyl, cone, ring, pill, turn, slab, lump } from './geo.js';
import { clay } from './materials.js';
import { P, ELEM, ELEM_DARK } from './palette.js';

const H = Math.PI / 2;
export const BONE = { root: 0, body: 1, head: 2, armL: 3, armR: 4, legL: 5, legR: 6, eyes: 7, extra: 8 };
const REST = [
  [0, 0, 0],
  [0, 0.24, 0],
  [0, 0.66, 0],
  [-0.2, 0.6, 0],
  [0.2, 0.6, 0],
  [-0.095, 0.27, 0],
  [0.095, 0.27, 0],
  [0, 0.93, 0.24],
  [0, 0.56, -0.2],
];
const PARENT = [-1, 0, 1, 1, 1, 0, 0, 2, 1];

function rig(geo, mat, rest = REST) {
  const bones = rest.map(() => new THREE.Bone());
  rest.forEach((p, i) => {
    const q = PARENT[i] < 0 ? [0, 0, 0] : rest[PARENT[i]];
    bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    bones[i].userData.p = bones[i].position.clone();
    if (PARENT[i] >= 0) bones[PARENT[i]].add(bones[i]);
  });
  const m = new THREE.SkinnedMesh(geo, mat);
  m.add(bones[0]);
  m.updateMatrixWorld(true);
  m.bind(new THREE.Skeleton(bones));
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.userData.bones = bones;
  return m;
}

/* ---- people ---- */
const LOOKS = {
  naru: {
    skin: P.skin,
    hair: '#5b3426',
    style: 'tuft',
    top: '#fff0cf',
    top2: P.honey,
    pants: '#4a5f8a',
    boots: P.brick,
    cape: P.teal,
    scarf: P.clay,
    bag: true,
    s: 0.94,
  },
  moram: {
    skin: P.skin4,
    hair: '#f1ece6',
    style: 'bun',
    top: '#8a5f9c',
    top2: '#c79ad0',
    skirt: true,
    shawl: P.honey,
    glasses: true,
    boots: P.woodDark,
    s: 0.96,
    cane: true,
  },
  garam: {
    skin: P.skin2,
    hair: '#3a2b2a',
    style: 'topknot',
    top: '#fff4dd',
    top2: '#e9d5ae',
    pants: P.navy,
    belt: P.clay,
    beard: '#3a2b2a',
    band: P.clay,
    boots: P.woodDark,
    s: 1.14,
    broad: 1.18,
  },
  solmi: {
    skin: P.skin4,
    hair: '#2f3c5c',
    style: 'bob',
    top: P.plum,
    top2: '#a870a0',
    skirt: true,
    collar: P.white,
    glasses: true,
    boots: '#4b3246',
    s: 1,
    book: true,
  },
  dure: {
    skin: P.skin3,
    hair: '#241c22',
    style: 'curly',
    top: P.mustard,
    top2: P.honey,
    pants: P.tealDark,
    apron: P.woodLight,
    goggles: true,
    boots: P.woodDark,
    s: 1.04,
    hammer: true,
  },
  hanui: {
    skin: P.skin,
    hair: '#e8a0a8',
    style: 'long',
    top: '#cfe9ea',
    top2: '#8fd0cc',
    skirt: true,
    flower: P.honey,
    boots: P.rose,
    s: 1.02,
  },
  bori: {
    skin: P.skin2,
    hair: '#8a4b2a',
    style: 'braids',
    top: '#f7f0e2',
    top2: P.rose,
    skirt: true,
    apron: P.white,
    chef: true,
    boots: P.brick,
    s: 1.05,
    broad: 1.12,
  },
  dallae: {
    skin: P.skin3,
    hair: '#3b2620',
    style: 'pigtail',
    top: '#9fc45a',
    top2: '#cbe08a',
    pants: '#8a6244',
    straw: true,
    boots: P.mustard,
    s: 0.88,
  },
  yeoul: {
    skin: P.skin2,
    hair: '#cfd6d8',
    style: 'short',
    top: P.white,
    top2: P.sky,
    stripes: P.navy,
    pants: P.navy,
    captain: true,
    beard: '#dfe4e4',
    boots: P.ink,
    s: 1.1,
    broad: 1.1,
  },
  chadol: {
    skin: P.skin,
    hair: '#4c3a2a',
    style: 'bald',
    top: P.clay,
    top2: '#ef9a6a',
    pants: '#5a4a44',
    apron: P.teal,
    mustache: '#4c3a2a',
    boots: P.woodDark,
    s: 1,
    broad: 1.32,
  },
  ipsae: {
    skin: P.skin,
    hair: '#8fc24a',
    style: 'leafy',
    top: '#4f8f41',
    top2: '#b9db77',
    pants: '#6b4a2f',
    cape: '#3c7a3a',
    boots: P.woodDark,
    s: 0.98,
  },
  sosori: {
    skin: P.skin4,
    hair: '#cbb7f5',
    style: 'swept',
    top: '#f4eeff',
    top2: '#a98be6',
    pants: '#6a55a0',
    cape: '#8f74d6',
    scarf: '#fff',
    boots: '#5b4a86',
    s: 1.04,
  },
  bulti: {
    skin: P.skin2,
    hair: '#ff7a2e',
    style: 'flame',
    top: '#7a2b22',
    top2: '#e2572f',
    pants: '#3a2420',
    cape: '#b5341f',
    band: P.honey,
    boots: P.ink,
    s: 1.08,
    broad: 1.1,
  },
  neoul: {
    skin: P.skin3,
    hair: '#2f7fc0',
    style: 'waves',
    top: '#e9f6fb',
    top2: '#3f9fd8',
    skirt: true,
    cape: '#1f5fa0',
    collar: P.honey,
    boots: P.navy,
    s: 1.14,
  },
};
export const PEOPLE = Object.keys(LOOKS);

function hairOf(c, k, h) {
  // sculpted hair chunks around a head ball at y .94
  const b = BONE.head,
    a = { bone: b, color: h, color2: new THREE.Color(h).lerp(new THREE.Color('#fff2d8'), 0.22) };
  const cap = (r = 0.315, y = 0.985, z = -0.035, s = [1.03, 0.94, 1]) => {
    const g = new THREE.SphereGeometry(r, 22, 12, 0, Math.PI * 2, 0, H * 1.12);
    c.add(g, { ...a, pos: [0, y, z], rot: [-0.34, 0, 0], scale: s });
  };
  const lock = (x, y, z, r, sc, rot) => c.add(lump(r, 0.05, 1.6, x * 9, 2), { ...a, pos: [x, y, z], scale: sc, rot });
  if (k !== 'bald') cap();
  const bangs = (n = 5, y = 1.115, z = 0.2, r = 0.092) => {
    n = Math.max(3, n - 1);
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5,
        k = 1.32 - 0.16 * ((i + 1) % 2);
      lock(
        t * 0.4 + 0.012,
        y + 0.008 - Math.abs(t) * 0.09,
        z - t * t * 0.34,
        r * k,
        [1.12, 1.02 + 0.2 * (i % 2), 0.55],
        [0.42, t * 1.1, -t * 0.9 + 0.32],
      );
    }
  };
  switch (k) {
    case 'tuft':
      bangs(5);
      for (const [x, y, z, s, rz] of [
        [0.02, 1.33, -0.02, 1, 0.45],
        [-0.09, 1.3, -0.08, 0.8, 0.95],
        [0.12, 1.29, -0.1, 0.75, -0.5],
      ])
        c.add(cone(0.075 * s, 0.24 * s, 9), { ...a, pos: [x, y, z], rot: [-0.25, 0, rz] });
      for (const s of [-1, 1]) lock(s * 0.29, 0.94, -0.04, 0.1, [0.6, 1.2, 1]);
      lock(0, 0.86, -0.25, 0.2, [1.15, 0.9, 0.6]);
      break;
    case 'bun':
      bangs(4, 1.13, 0.2, 0.09);
      c.add(ball(0.15, 14, 10), { ...a, pos: [0, 1.32, -0.1] });
      c.add(ring(0.1, 0.025, 6, 14), { bone: b, pos: [0, 1.24, -0.08], rot: [H, 0, 0], color: P.clay });
      lock(0, 0.87, -0.25, 0.18, [1.15, 0.9, 0.6]);
      break;
    case 'topknot':
      bangs(3, 1.17, 0.16, 0.09);
      c.add(ball(0.095, 12, 9), { ...a, pos: [0, 1.35, -0.08] });
      c.add(cyl(0.05, 0.06, 0.06, 10), { bone: b, pos: [0, 1.28, -0.07], color: P.clay });
      lock(0, 0.87, -0.25, 0.18, [1.15, 0.9, 0.6]);
      break;
    case 'bob':
      bangs(6, 1.1, 0.22, 0.09);
      for (const s of [-1, 1]) lock(s * 0.275, 0.85, 0.0, 0.16, [0.62, 1.25, 1.1]);
      lock(0, 0.85, -0.2, 0.25, [1.15, 0.95, 0.62]);
      break;
    case 'curly':
      for (let i = 0; i < 15; i++) {
        const t = i * 2.4,
          y = 0.98 + (i / 15) * 0.32,
          r = Math.sqrt(Math.max(0.01, 0.1 - (y - 1) ** 2)) * 0.95;
        c.add(ball(0.105, 9, 7), { ...a, pos: [Math.cos(t) * r, y, Math.sin(t) * r - 0.06] });
      }
      break;
    case 'long':
      bangs(5);
      for (const s of [-1, 1]) lock(s * 0.265, 0.78, 0.03, 0.14, [0.6, 1.9, 0.85]);
      lock(0, 0.72, -0.21, 0.25, [1.1, 1.55, 0.55]);
      break;
    case 'braids':
      bangs(5);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          c.add(ball(0.078 - i * 0.008, 9, 7), { ...a, pos: [s * (0.29 + i * 0.008), 0.86 - i * 0.105, 0.05] });
      lock(0, 0.88, -0.24, 0.2, [1.15, 0.9, 0.6]);
      break;
    case 'pigtail':
      bangs(5);
      for (const s of [-1, 1]) {
        c.add(ball(0.05, 8, 6), { bone: b, pos: [s * 0.3, 1.06, -0.06], color: P.clay });
        lock(s * 0.4, 0.98, -0.07, 0.115, [0.9, 1.35, 0.9], [0, 0, s * 0.5]);
      }
      break;
    case 'short':
      bangs(3, 1.16, 0.18, 0.08);
      lock(0, 0.88, -0.25, 0.18, [1.15, 0.9, 0.6]);
      break;
    case 'leafy':
      bangs(5);
      for (let i = 0; i < 9; i++) {
        const t = (i / 9) * 6.283;
        c.add(ball(0.1, 8, 6), {
          ...a,
          pos: [Math.cos(t) * 0.23, 1.17 + (i % 2) * 0.05, Math.sin(t) * 0.21 - 0.06],
          scale: [1.3, 0.35, 0.75],
          rot: [0, -t, 0.65],
        });
      }
      c.add(cyl(0.012, 0.016, 0.16, 6), { bone: b, pos: [0, 1.36, -0.04], color: '#5f8f36' });
      for (const s of [-1, 1])
        c.add(ball(0.09, 8, 6), {
          bone: b,
          pos: [s * 0.08, 1.45, -0.04],
          scale: [1.2, 0.3, 0.7],
          rot: [0, 0, s * 0.5],
          color: '#b9db77',
        });
      break;
    case 'swept':
      bangs(5);
      for (let i = 0; i < 5; i++)
        c.add(cone(0.1 - i * 0.008, 0.36, 9), {
          ...a,
          pos: [0.22 + i * 0.03, 1.2 - i * 0.085, -0.12],
          rot: [0, -0.3, -1.05 - i * 0.16],
        });
      lock(0, 0.86, -0.24, 0.2, [1.15, 0.9, 0.6]);
      break;
    case 'flame':
      bangs(4, 1.14);
      for (const [x, z, h2, rx, rz] of [
        [0, 0, 0.42, -0.15, 0],
        [0.13, -0.05, 0.34, -0.2, -0.4],
        [-0.13, -0.05, 0.34, -0.2, 0.4],
        [0.02, -0.16, 0.36, -0.6, 0.1],
        [0.23, -0.08, 0.25, -0.2, -0.85],
        [-0.23, -0.08, 0.25, -0.2, 0.85],
      ])
        c.add(cone(0.1, h2, 9), {
          bone: b,
          pos: [x, 1.24 + h2 * 0.3, z - 0.03],
          rot: [rx, 0, rz],
          color: h,
          color2: '#ffd35c',
          mix: 1.4,
          glow: 0.25,
        });
      lock(0, 0.86, -0.24, 0.2, [1.15, 0.9, 0.6]);
      break;
    case 'waves':
      bangs(5);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) lock(s * (0.28 + (i % 2) * 0.05), 0.86 - i * 0.16, 0.0, 0.12, [0.8, 1, 0.9]);
      for (let i = 0; i < 4; i++)
        lock(((i % 2) - 0.5) * 0.08, 0.92 - i * 0.16, -0.24 - (i % 2) * 0.03, 0.2 - i * 0.01, [1.2, 0.72, 0.5]);
      break;
  }
}
export function personGeometry(L) {
  const c = new Clay(),
    B = BONE,
    w = L.broad || 1;
  // Boots and legs.
  for (const [s, b] of [
    [-1, B.legL],
    [1, B.legR],
  ]) {
    c.add(pill(0.062, 0.1, 9), { bone: b, pos: [s * 0.095, 0.2, 0], color: L.pants || L.skin });
    c.add(rbox(0.145, 0.12, 0.215, 0.055), { bone: b, pos: [s * 0.095, 0.062, 0.025], color: L.boots });
    c.add(cyl(0.075, 0.078, 0.07, 12), { bone: b, pos: [s * 0.095, 0.125, 0], color: L.boots });
  }
  // Bell-shaped body.
  const R = L.skirt
    ? [
        [0.265, 0],
        [0.25, 0.05],
        [0.2, 0.2],
        [0.165, 0.34],
        [0.1, 0.44],
        [0, 0.46],
      ]
    : [
        [0.17, 0],
        [0.205, 0.05],
        [0.2, 0.16],
        [0.17, 0.32],
        [0.1, 0.44],
        [0, 0.46],
      ];
  c.add(turn(R, 22, 4), {
    bone: B.body,
    pos: [0, 0.23, 0],
    scale: [w, 1, 0.86 * (1 + (w - 1) * 0.8)],
    color: L.top2,
    color2: L.top,
    mix: 0.7,
  });
  if (L.belt || !L.skirt)
    c.add(ring(0.196, 0.024, 7, 24), {
      bone: B.body,
      pos: [0, 0.345, 0],
      rot: [H, 0, 0],
      scale: [w, 0.87 * w, 1.1],
      color: L.belt || P.woodDark,
    });
  if (L.stripes)
    for (const y of [0.43, 0.5, 0.57])
      c.add(ring(0.19 - (y - 0.43) * 0.24, 0.014, 6, 22), {
        bone: B.body,
        pos: [0, y, 0],
        rot: [H, 0, 0],
        scale: [w, 0.87 * w, 1],
        color: L.stripes,
      });
  if (L.apron) {
    // a curved panel that follows the body, plus a pocket
    const g = new THREE.LatheGeometry(
      (L.skirt
        ? [
            [0.262, 0.03],
            [0.225, 0.13],
            [0.2, 0.2],
            [0.168, 0.34],
            [0.15, 0.37],
          ]
        : [
            [0.21, 0.02],
            [0.212, 0.1],
            [0.206, 0.16],
            [0.176, 0.32],
            [0.158, 0.36],
          ]
      ).map(([x, y]) => new THREE.Vector2(x + 0.012, y)),
      12,
      -0.72,
      1.44,
    );
    g.computeVertexNormals();
    const sc = [w, 1, 0.86 * (1 + (w - 1) * 0.8)];
    c.add(g, { bone: B.body, pos: [0, 0.23, 0], scale: sc, color: L.apron });
    c.add(
      new THREE.LatheGeometry(
        [
          [0.238, 0.13],
          [0.222, 0.19],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        8,
        -0.3,
        0.6,
      ),
      { bone: B.body, pos: [0, 0.23, 0], scale: sc, color: new THREE.Color(L.apron).multiplyScalar(0.8) },
    );
  }
  if (L.shawl) {
    c.add(
      turn(
        [
          [0.25, 0],
          [0.22, 0.08],
          [0.12, 0.19],
        ],
        20,
        3,
      ),
      { bone: B.body, pos: [0, 0.5, 0], scale: [1, 1, 0.92], color: L.shawl, color2: '#ffd98a' },
    );
    c.add(ball(0.03, 8, 6), { bone: B.body, pos: [0, 0.565, 0.205], color: P.clay });
  }
  if (L.collar)
    c.add(
      turn(
        [
          [0.17, 0],
          [0.14, 0.05],
          [0.09, 0.08],
        ],
        18,
        3,
      ),
      { bone: B.body, pos: [0, 0.6, 0], color: L.collar },
    );
  if (L.scarf) {
    c.add(ring(0.125, 0.05, 9, 22), {
      bone: B.body,
      pos: [0, 0.665, 0.005],
      rot: [H, 0, 0],
      scale: [1.1, 1.05, 1.1],
      color: L.scarf,
    });
    c.add(rbox(0.1, 0.24, 0.045, 0.02), {
      bone: B.extra,
      pos: [0.09, 0.56, -0.17],
      rot: [0.5, 0, 0.35],
      color: L.scarf,
    });
  }
  if (L.cape) {
    const g = new THREE.CylinderGeometry(0.13, 0.33, 0.43, 22, 5, true, H + 0.35, Math.PI - 0.7),
      g2 = g.clone();
    g2.scale(0.93, 1, 0.93);
    g2.index.array.reverse();
    const n = g2.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    c.add(g, {
      bone: B.extra,
      pos: [0, 0.44, -0.0],
      color: L.cape,
      color2: new THREE.Color(L.cape).lerp(new THREE.Color('#fff'), 0.16),
    });
    c.add(g2, { bone: B.extra, pos: [0, 0.44, 0], color: P.cream });
  }
  if (L.bag) {
    c.add(rbox(0.2, 0.2, 0.12, 0.05), { bone: B.extra, pos: [0, 0.5, -0.265], color: P.wood, color2: P.woodLight });
    c.add(cyl(0.05, 0.05, 0.25, 10), { bone: B.extra, pos: [0, 0.64, -0.26], rot: [0, 0, H], color: P.honey });
    c.add(ball(0.048, 10, 8), { bone: B.extra, pos: [0.15, 0.42, -0.27], color: '#ffc163', glow: 2.6 });
    c.add(cyl(0.024, 0.024, 0.018, 8), { bone: B.extra, pos: [0.15, 0.475, -0.27], color: P.woodDark });
  }
  // Arms with mittens.
  for (const [s, b] of [
    [-1, B.armL],
    [1, B.armR],
  ]) {
    const x = s * (0.185 * w + 0.03);
    c.add(pill(0.052, 0.15, 9), {
      bone: b,
      pos: [x + s * 0.03, 0.5, 0],
      rot: [0, 0, s * 0.3],
      color: L.top2,
      color2: L.top,
    });
    c.add(ball(0.058, 11, 8), { bone: b, pos: [x + s * 0.067, 0.375, 0.01], color: L.skin });
    c.add(ball(0.027, 8, 6), { bone: b, pos: [x + s * 0.03, 0.39, 0.045], color: L.skin });
  }
  if (L.cane) {
    c.add(cyl(0.017, 0.02, 0.5, 7), { bone: B.armR, pos: [0.31, 0.25, 0.08], color: P.wood });
    c.add(ring(0.05, 0.016, 6, 12, Math.PI), { bone: B.armR, pos: [0.31, 0.5, 0.13], rot: [0, H, 0], color: P.wood });
  }
  if (L.book) {
    c.add(rbox(0.2, 0.25, 0.06, 0.02), { bone: B.armL, pos: [-0.23, 0.42, 0.1], rot: [0, 0.3, 0.1], color: P.honey });
  }
  if (L.hammer) {
    c.add(cyl(0.016, 0.018, 0.27, 7), { bone: B.armR, pos: [0.29, 0.38, 0.12], rot: [H, 0, 0], color: P.woodLight });
    c.add(rbox(0.13, 0.08, 0.08, 0.02), { bone: B.armR, pos: [0.29, 0.39, 0.26], color: P.stoneDark });
  }
  // Head.
  c.add(ball(0.292, 26, 18), { bone: B.head, pos: [0, 0.94, 0], scale: [1.04, 0.95, 0.98], color: L.skin });
  for (const s of [-1, 1])
    c.add(ball(0.062, 10, 8), { bone: B.head, pos: [s * 0.3, 0.91, -0.01], scale: [0.6, 1, 0.8], color: L.skin });
  c.add(ball(0.028, 9, 7), {
    bone: B.head,
    pos: [0, 0.895, 0.29],
    color: new THREE.Color(L.skin).lerp(new THREE.Color(P.blush), 0.35),
  });
  for (const s of [-1, 1]) {
    c.add(ball(0.048, 12, 10), { bone: B.eyes, pos: [s * 0.108, 0.93, 0.252], scale: [0.86, 1.28, 0.5], color: P.ink });
    c.add(ball(0.0155, 8, 6), { bone: B.eyes, pos: [s * 0.108 + 0.013, 0.953, 0.272], color: '#ffffff', glow: 0.4 });
    c.add(ball(0.046, 10, 7), {
      bone: B.head,
      pos: [s * 0.172, 0.857, 0.219],
      rot: [0, s * 0.6, 0],
      scale: [1.1, 0.62, 0.3],
      color: P.blush,
    });
    c.add(pill(0.0115, 0.045, 6), {
      bone: B.head,
      pos: [s * 0.112, 1.022, 0.262],
      rot: [-0.3, s * 0.35, H + s * (L.style === 'flame' ? 0.35 : -0.16)],
      color: new THREE.Color(L.hair).multiplyScalar(0.72),
    });
  }
  if (!L.beard && !L.mustache)
    c.add(ring(0.032, 0.0085, 6, 12, Math.PI), {
      bone: B.head,
      pos: [0, 0.846, 0.268],
      rot: [0.12, 0, Math.PI],
      color: '#8a3f38',
    });
  hairOf(c, L.style, L.hair);
  if (L.glasses)
    for (const s of [-1, 1])
      c.add(ring(0.07, 0.0115, 6, 20), { bone: B.head, pos: [s * 0.108, 0.93, 0.292], color: P.honey });
  if (L.glasses)
    c.add(cyl(0.009, 0.009, 0.08, 5), { bone: B.head, pos: [0, 0.935, 0.297], rot: [0, 0, H], color: P.honey });
  if (L.beard) {
    c.add(lump(0.17, 0.08, 2.2, 3, 2), {
      bone: B.head,
      pos: [0, 0.79, 0.165],
      scale: [1.1, 0.72, 0.72],
      color: L.beard,
    });
    for (const s of [-1, 1])
      c.add(ball(0.055, 9, 7), {
        bone: B.head,
        pos: [s * 0.05, 0.862, 0.272],
        scale: [1.2, 0.55, 0.6],
        rot: [0, 0, s * -0.3],
        color: L.beard,
      });
  }
  if (L.mustache)
    for (const s of [-1, 1]) {
      c.add(ball(0.058, 10, 7), {
        bone: B.head,
        pos: [s * 0.058, 0.857, 0.272],
        scale: [1.35, 0.6, 0.6],
        rot: [0, 0, s * 0.3],
        color: L.mustache,
      });
      c.add(ball(0.07, 9, 7), { bone: B.head, pos: [s * 0.28, 0.97, -0.05], scale: [0.6, 1, 1.2], color: L.hair });
    }
  if (L.band) {
    c.add(ring(0.298, 0.028, 7, 28), {
      bone: B.head,
      pos: [0, 1.06, -0.02],
      rot: [H - 0.2, 0, 0],
      scale: [1.02, 0.98, 1.3],
      color: L.band,
    });
    for (const s of [-1, 1])
      c.add(rbox(0.05, 0.2, 0.025, 0.012, 1), {
        bone: B.extra,
        pos: [s * 0.04, 0.9, -0.33],
        rot: [0.25, 0, s * 0.25],
        color: L.band,
      });
  }
  if (L.goggles) {
    c.add(ring(0.3, 0.02, 6, 26), { bone: B.head, pos: [0, 1.1, -0.02], rot: [H - 0.25, 0, 0], color: P.woodDark });
    for (const s of [-1, 1]) {
      c.add(cyl(0.07, 0.07, 0.05, 14), {
        bone: B.head,
        pos: [s * 0.08, 1.15, 0.24],
        rot: [H - 0.5, 0, 0],
        color: P.mustard,
      });
      c.add(cyl(0.052, 0.052, 0.06, 14), {
        bone: B.head,
        pos: [s * 0.08, 1.153, 0.246],
        rot: [H - 0.5, 0, 0],
        color: P.sky,
      });
    }
  }
  if (L.chef) {
    c.add(cyl(0.21, 0.2, 0.13, 20), { bone: B.head, pos: [0, 1.25, -0.04], rot: [-0.12, 0, 0], color: P.white });
    for (let i = 0; i < 7; i++) {
      const t = (i / 7) * 6.283;
      c.add(ball(0.12, 10, 8), {
        bone: B.head,
        pos: [Math.cos(t) * 0.13, 1.38, Math.sin(t) * 0.13 - 0.055],
        color: P.white,
      });
    }
    c.add(ball(0.15, 10, 8), { bone: B.head, pos: [0, 1.42, -0.055], color: P.white });
  }
  if (L.straw || L.captain) {
    const k = L.straw ? P.honey : P.white;
    if (L.straw) {
      c.add(
        turn(
          [
            [0.5, 0],
            [0.48, 0.02],
            [0.27, 0.045],
            [0.25, 0.17],
            [0.17, 0.24],
            [0, 0.26],
          ],
          26,
          3,
        ),
        { bone: B.head, pos: [0, 1.1, -0.04], rot: [-0.12, 0, 0], color: k, color2: '#ffdf9a' },
      );
      c.add(ring(0.262, 0.024, 6, 24), { bone: B.head, pos: [0, 1.165, -0.045], rot: [H - 0.12, 0, 0], color: P.clay });
    } else {
      c.add(
        turn(
          [
            [0.24, 0],
            [0.25, 0.08],
            [0.32, 0.14],
            [0.3, 0.2],
            [0, 0.24],
          ],
          24,
          3,
        ),
        { bone: B.head, pos: [0, 1.12, -0.03], rot: [-0.1, 0, 0], color: P.navy, color2: k, mix: 0.4 },
      );
      c.add(ball(0.24, 16, 8), {
        bone: B.head,
        pos: [0, 1.13, 0.13],
        scale: [0.95, 0.14, 0.8],
        rot: [0.22, 0, 0],
        color: P.ink,
      });
      c.add(ball(0.04, 9, 7), { bone: B.head, pos: [0, 1.2, 0.23], color: P.honey });
    }
  }
  if (L.flower) {
    for (let i = 0; i < 5; i++) {
      const t = i * 1.2566;
      c.add(ball(0.04, 8, 6), {
        bone: B.head,
        pos: [0.24 + Math.cos(t) * 0.045, 1.13 + Math.sin(t) * 0.045, 0.13],
        scale: [1, 1, 0.5],
        color: P.white,
      });
    }
    c.add(ball(0.028, 8, 6), { bone: B.head, pos: [0.245, 1.13, 0.155], color: L.flower });
  }
  return c.build({ skinned: true, ao: 0.25, aoTop: 0.4 });
}

let bodyMat = null;
const skin = () => (bodyMat ||= clay({ bump: 0.007, rough: 0.62, rim: 1.35 }));
export class Person {
  constructor(id) {
    this.id = id;
    const L = LOOKS[id];
    this.scale = L.s;
    this.mesh = rig(personGeometry(L), skin());
    this.mesh.name = id;
    this.mesh.scale.setScalar(L.s);
    this.b = this.mesh.userData.bones;
    this.phase = id.length * 1.3 + id.charCodeAt(0);
    this.walk = 0;
    this.act = null;
    this.t = 0;
  }
  play(name, dur) {
    this.act = { name, t: 0, dur };
  }
  /** moving 0..1, dist = walked distance, look = extra head turn */
  update(dt, { x, y, z, heading, moving = 0, dist = 0, air = false, look = 0, talk = false, hurt = 0, lean = 0 }) {
    this.t += dt;
    const b = this.b,
      t = this.t + this.phase,
      m = this.mesh;
    m.position.set(x, y, z);
    m.rotation.y = heading;
    this.walk += ((moving ? 1 : 0) - this.walk) * Math.min(1, dt * 12);
    const w = this.walk,
      p = (dist * 6.4) / this.scale,
      br = Math.sin(t * 2.1);
    const set = (i, rx = 0, ry = 0, rz = 0) => b[i].rotation.set(rx, ry, rz);
    for (const i of [1, 2, 3, 4, 5, 6, 7, 8]) b[i].position.copy(b[i].userData.p);
    set(5, Math.sin(p) * 0.85 * w);
    set(6, -Math.sin(p) * 0.85 * w);
    b[0].position.set(0, Math.abs(Math.cos(p)) * 0.055 * w, 0);
    b[0].rotation.set(lean + 0.09 * w, 0, Math.sin(p) * 0.045 * w);
    b[0].scale.set(1, 1, 1);
    set(1, 0.02 * br, Math.sin(p) * 0.12 * w, 0);
    b[1].scale.set(1 - br * 0.008, 1 + br * 0.012, 1 - br * 0.008);
    set(
      2,
      0.03 * Math.sin(t * 1.3) + (talk ? Math.sin(t * 9) * 0.045 : 0),
      look + 0.12 * Math.sin(t * 0.6) * (1 - w),
      (talk ? 0.05 : 0.03) * Math.sin(t * (talk ? 3.1 : 0.9)),
    );
    set(3, -Math.sin(p) * 0.8 * w, 0, -0.1 - 0.03 * br);
    set(4, Math.sin(p) * 0.8 * w, 0, 0.1 + 0.03 * br);
    if (talk) set(4, -0.75 - 0.3 * Math.sin(t * 4.2), 0, 0.35 + 0.15 * Math.sin(t * 3.3));
    set(8, 0.1 + 0.35 * w + 0.05 * Math.sin(t * 5) * (0.4 + w), 0, 0.04 * Math.sin(t * 3.1));
    const blink = (t * 0.31) % 1 < 0.035 ? 0.1 : 1;
    b[7].scale.set(1, blink, 1);
    if (air) {
      set(3, 0, 0, -1.5);
      set(4, 0, 0, 1.5);
      set(5, 0.5);
      set(6, -0.4);
    }
    const a = this.act;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur),
        s = Math.sin(k * Math.PI);
      if (a.name === 'cast') {
        set(4, -1.7 * s, 0, 0.25);
        set(3, -1.2 * s, 0, -0.2);
        b[0].rotation.x += 0.16 * s;
      } else if (a.name === 'roll') {
        const r = k * 6.283;
        b[0].rotation.x = r;
        b[0].position.y = 0.55 - 0.13 * s - 0.55 * Math.cos(r);
        b[0].position.z = -0.55 * Math.sin(r);
      } else if (a.name === 'wind') {
        set(3, 0.5, 0, -1.1 * s);
        set(4, 0.5, 0, 1.1 * s);
        b[1].scale.multiplyScalar(1 + 0.08 * s);
      } else if (a.name === 'cheer') {
        set(3, 0, 0, -2.5 * Math.min(1, s * 3));
        set(4, 0, 0, 2.5 * Math.min(1, s * 3));
        b[0].position.y += Math.abs(Math.sin(a.t * 7)) * 0.16 * Math.min(1, s * 3);
      } else if (a.name === 'nod') b[2].rotation.x += Math.sin(k * 12.5) * 0.18;
      else if (a.name === 'fall') {
        b[0].rotation.x = -H * Math.min(1, k * 1.6);
        b[0].position.y = 0.1 * k;
        b[7].scale.y = 0.1;
      }
      if (k >= 1 && a.name !== 'fall') this.act = null;
    }
    if (hurt) {
      b[0].rotation.x -= 0.25 * hurt;
      b[7].scale.y = 0.25;
    }
  }
}

/* ---- cave creatures ---- */
const eyes = (c, y, z, gap, r, angry = 0) => {
  for (const s of [-1, 1]) {
    c.add(ball(r, 12, 10), { bone: 7, pos: [s * gap, y, z], scale: [0.88, 1.2, 0.5], color: P.ink });
    c.add(ball(r * 0.36, 8, 6), {
      bone: 7,
      pos: [s * gap + r * 0.28, y + r * 0.5, z + r * 0.42],
      color: '#fff',
      glow: 0.6,
    });
    if (angry)
      c.add(pill(r * 0.26, r * 1.3, 6), {
        bone: 1,
        pos: [s * gap, y + r * 1.55, z + r * 0.1],
        rot: [0, 0, H + s * 0.42],
        color: P.ink,
      });
  }
};
const CREATURES = {
  nuknuk(c) {
    c.add(
      turn(
        [
          [0.42, 0],
          [0.5, 0.08],
          [0.46, 0.3],
          [0.3, 0.52],
          [0.14, 0.66],
          [0.05, 0.8],
          [0, 0.84],
        ],
        24,
        4,
      ),
      { bone: 1, color: '#1f78b8', color2: '#8fe2f5', mix: 1.2, glow: 0.12 },
    );
    for (const [x, y, z, r] of [
      [-0.24, 0.42, 0.22, 0.05],
      [0.28, 0.3, 0.27, 0.04],
      [0.16, 0.56, 0.14, 0.035],
    ])
      c.add(ball(r, 8, 6), { bone: 1, pos: [x, y, z], color: '#eafcff', glow: 0.3 });
    eyes(c, 0.33, 0.39, 0.14, 0.062);
    c.add(ball(0.05, 9, 7), { bone: 1, pos: [0, 0.22, 0.45], scale: [1.2, 0.7, 0.4], color: '#0f3f6a' });
    for (const s of [-1, 1])
      c.add(ball(0.05, 8, 6), { bone: 1, pos: [s * 0.25, 0.24, 0.39], scale: [1.1, 0.6, 0.35], color: '#ff9fb0' });
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9;
      c.add(ball(0.13, 9, 6), {
        bone: 0,
        pos: [Math.cos(a) * 0.42, 0.04, Math.sin(a) * 0.42],
        scale: [1, 0.35, 1],
        color: '#2a8cc8',
      });
    }
  },
  geueul(c) {
    c.add(lump(0.36, 0.1, 2.6, 3, 3), { bone: 1, pos: [0, 0.38, 0], color: '#3a2430', color2: '#6b3b3a', mix: 1.4 });
    for (const [x, z, h, rx, rz] of [
      [0, 0, 0.5, 0, 0],
      [0.16, 0, 0.36, 0, -0.45],
      [-0.16, 0, 0.36, 0, 0.45],
      [0, -0.15, 0.38, -0.5, 0],
    ])
      c.add(
        turn(
          [
            [0.13, 0],
            [0.14, 0.08],
            [0.07, h * 0.6],
            [0, h],
          ],
          10,
          3,
        ),
        { bone: 8, pos: [x, 0.62, z], rot: [rx, 0, rz], color: '#ff5a1f', color2: '#ffe07a', glow: 1.5 },
      );
    eyes(c, 0.42, 0.32, 0.13, 0.06, 1);
    c.add(ring(0.07, 0.018, 6, 12, Math.PI), {
      bone: 1,
      pos: [0, 0.27, 0.345],
      rot: [0, 0, 0],
      color: '#ff9a3c',
      glow: 1.4,
    });
    for (const s of [-1, 1]) {
      c.add(ball(0.095, 10, 8), {
        bone: s < 0 ? 5 : 6,
        pos: [s * 0.15, 0.07, 0.04],
        scale: [1, 0.75, 1.25],
        color: '#2b1a24',
      });
      c.add(ball(0.08, 9, 7), { bone: 1, pos: [s * 0.37, 0.34, 0.08], color: '#4a2c30' });
    }
  },
  deong(c) {
    c.add(
      turn(
        [
          [0.2, 0],
          [0.42, 0.16],
          [0.44, 0.36],
          [0.28, 0.58],
          [0.16, 0.62],
        ],
        22,
        4,
      ),
      { bone: 1, color: '#2f6b35', color2: '#93cf57', mix: 1.1 },
    );
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047;
      c.add(ball(0.2, 10, 6), {
        bone: 8,
        pos: [Math.cos(a) * 0.24, 0.68, Math.sin(a) * 0.24],
        scale: [1.35, 0.28, 0.66],
        rot: [0, -a, 0.42],
        color: '#4d9440',
        color2: '#bfe370',
      });
    }
    c.add(ball(0.12, 12, 9), { bone: 8, pos: [0, 0.78, 0], color: '#ff8fa0', color2: '#ffd0c8' });
    eyes(c, 0.4, 0.37, 0.14, 0.058, 1);
    c.add(ball(0.045, 8, 6), { bone: 1, pos: [0, 0.28, 0.42], scale: [1.3, 0.8, 0.4], color: '#1f4424' });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++)
        c.add(ball(0.075 - i * 0.01, 8, 6), {
          bone: s < 0 ? 3 : 4,
          pos: [s * (0.42 + i * 0.09), 0.34 + Math.sin(i * 1.2) * 0.09, 0.05],
          color: '#4d9440',
        });
      c.add(ball(0.1, 9, 6), {
        bone: s < 0 ? 5 : 6,
        pos: [s * 0.2, 0.05, 0.06],
        scale: [1.2, 0.5, 1.4],
        color: '#2f6b35',
      });
    }
  },
  holssi(c) {
    c.add(ball(0.26, 20, 14), { bone: 1, pos: [0, 0.62, 0], color: '#f3ebff', color2: '#ffffff' });
    for (let i = 0; i < 46; i++) {
      const y = 1 - ((i + 0.5) / 46) * 1.75,
        r = Math.sqrt(Math.max(0, 1 - y * y)),
        a = i * 2.39996,
        d = [Math.cos(a) * r, y, Math.sin(a) * r];
      if (d[2] > 0.72 && Math.abs(d[1]) < 0.6) continue;
      const q = new THREE.Euler().setFromQuaternion(
        new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d)),
        'YXZ',
      );
      c.add(cyl(0.007, 0.011, 0.2, 4), {
        bone: 8,
        pos: [d[0] * 0.33, 0.62 + d[1] * 0.33, d[2] * 0.33],
        rot: [q.x, q.y, q.z],
        color: '#d8c8f5',
      });
      c.add(ball(0.048, 6, 5), {
        bone: 8,
        pos: [d[0] * 0.44, 0.62 + d[1] * 0.44, d[2] * 0.44],
        color: '#ffffff',
        color2: '#d9c2ff',
        glow: 0.5,
      });
    }
    eyes(c, 0.63, 0.225, 0.1, 0.05);
    c.add(ball(0.028, 8, 6), { bone: 1, pos: [0, 0.545, 0.25], color: '#7a5aa8' });
    for (const s of [-1, 1])
      c.add(ball(0.035, 8, 6), { bone: 1, pos: [s * 0.16, 0.56, 0.2], scale: [1.1, 0.6, 0.4], color: '#ffb0c8' });
    c.add(cyl(0.02, 0.03, 0.3, 7), { bone: 1, pos: [0, 0.26, 0], color: '#a6c98a' });
    c.add(ball(0.055, 8, 6), { bone: 1, pos: [0, 0.12, 0], scale: [1, 1.4, 1], color: '#8f6a48' });
  },
  mearibawi(c) {
    c.add(lump(0.86, 0.12, 1.7, 5, 4, 0.35), {
      bone: 1,
      pos: [0, 0.82, 0],
      scale: [1.1, 1, 0.95],
      color: '#544a66',
      color2: '#b7a9bd',
    });
    c.add(lump(0.42, 0.14, 1.9, 2, 3, 0.3), { bone: 1, pos: [-0.5, 1.45, -0.12], color: '#5f5573', color2: '#c2b4c4' });
    c.add(lump(0.34, 0.14, 1.9, 7, 3, 0.3), { bone: 1, pos: [0.52, 1.5, -0.15], color: '#5f5573', color2: '#c2b4c4' });
    for (const [x, y, z, h, rz] of [
      [0, 1.75, -0.1, 0.62, 0],
      [0.24, 1.66, -0.2, 0.42, -0.4],
      [-0.22, 1.68, -0.2, 0.46, 0.4],
    ])
      c.add(new THREE.OctahedronGeometry(0.17, 0), {
        bone: 8,
        pos: [x, y, z],
        scale: [0.8, h * 2.6, 0.8],
        rot: [0, 0.5, rz],
        color: '#ffffff',
        glow: 1.1,
      });
    for (const s of [-1, 1]) {
      c.add(ball(0.125, 14, 10), {
        bone: 7,
        pos: [s * 0.27, 0.92, 0.79],
        scale: [1, 0.85, 0.5],
        color: '#fff2c0',
        glow: 2.2,
      });
      c.add(ball(0.06, 10, 8), { bone: 7, pos: [s * 0.25, 0.9, 0.855], scale: [0.8, 1.1, 0.5], color: P.ink });
      c.add(rbox(0.34, 0.11, 0.18, 0.05), {
        bone: 1,
        pos: [s * 0.27, 1.07, 0.8],
        rot: [0, s * 0.2, s * 0.32],
        color: '#4a4058',
      });
      for (let i = 0; i < 3; i++)
        c.add(lump(0.27 - i * 0.015, 0.12, 2, i + s, 2), {
          bone: s < 0 ? 3 : 4,
          pos: [s * (1 + i * 0.13), 0.95 - i * 0.3, 0.16 + i * 0.1],
          color: '#544a66',
          color2: '#a99cb2',
        });
      c.add(lump(0.28, 0.1, 2, s + 4, 2, 0.4), {
        bone: s < 0 ? 5 : 6,
        pos: [s * 0.4, 0.14, 0.12],
        scale: [1, 0.8, 1.25],
        color: '#4a4058',
        color2: '#8f8299',
      });
    }
    c.add(
      slab(
        [
          [-0.24, 0],
          [0.24, 0],
          [0.18, -0.09],
          [0.1, -0.02],
          [0, -0.1],
          [-0.1, -0.02],
          [-0.18, -0.09],
        ],
        0.05,
        0.015,
      ),
      { bone: 1, pos: [0, 0.66, 0.83], color: '#2a2036' },
    );
    for (const [x, y, z] of [
      [-0.55, 1.2, 0.5],
      [0.6, 0.75, 0.55],
      [0.1, 1.55, 0.35],
    ])
      c.add(lump(0.13, 0.1, 2, x * 7, 2, 0.6), { bone: 1, pos: [x, y, z], color: '#4f8a43', color2: '#a5cc56' });
  },
};
const CREST = {
  nuknuk: [[0, 0.24, 0]],
  geueul: [[0, 0.6, 0]],
  deong: [[0, 0.62, 0]],
  holssi: [[0, 0.62, 0]],
  mearibawi: [[0, 1.6, -0.1]],
};
const HEIGHT = { nuknuk: 0.9, geueul: 1.15, deong: 0.95, holssi: 1.1, mearibawi: 2.2 };
export class Creature {
  constructor(kind) {
    const c = new Clay();
    CREATURES[kind](c);
    const rest = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0.5, 0],
      [-0.35, 0.4, 0],
      [0.35, 0.4, 0],
      [-0.18, 0.1, 0],
      [0.18, 0.1, 0],
      [0, kind === 'mearibawi' ? 0.92 : kind === 'holssi' ? 0.63 : 0.4, 0.3],
      CREST[kind][0],
    ];
    if (kind === 'mearibawi') {
      rest[3] = [-0.9, 1, 0];
      rest[4] = [0.9, 1, 0];
    }
    this.kind = kind;
    this.height = HEIGHT[kind];
    const mt = clay({ bump: 0.012, rough: kind === 'nuknuk' ? 0.25 : 0.6, rim: 1.8, glowAlways: true });
    this.mesh = rig(c.build({ skinned: true }), mt, rest);
    this.mesh.name = kind;
    this.b = this.mesh.userData.bones;
    this.t = Math.random() * 0 + kind.length;
    this.hop = 0;
    this.squash = 0;
    this.mat = mt;
    mt.emissive = new THREE.Color(0, 0, 0);
  }
  update(dt, f, { moving = false, y = 0 } = {}) {
    this.t += dt;
    const b = this.b,
      t = this.t,
      k = this.kind,
      boss = k === 'mearibawi';
    const m = this.mesh;
    m.position.set(f.x, y + (k === 'holssi' ? 0.25 + Math.sin(t * 2.4) * 0.12 : 0), f.z);
    m.rotation.y = Math.atan2(f.fx, f.fz);
    const enter = f.state === 'enter' ? Math.min(1, 1 - f.t / 18) : 1,
      e = enter < 1 ? enter * (1 + Math.sin(enter * Math.PI) * 0.35) : 1;
    m.scale.setScalar(Math.max(0.01, e) * (boss ? 1.05 : 1.12));
    this.hop += dt * (moving ? 7 : 3);
    const s = Math.sin(this.hop),
      wind = f.state === 'wind' ? 1 : 0;
    this.squash += ((wind ? 0.22 : f.state === 'dash' ? -0.25 : 0) - this.squash) * Math.min(1, dt * 14);
    const q = 1 + s * (boss ? 0.018 : 0.06) - this.squash;
    b[1].scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q));
    b[1].rotation.set(moving ? 0.1 : 0, 0, boss ? s * 0.04 : 0);
    b[8].rotation.set(Math.sin(t * 6) * 0.1, k === 'holssi' ? t * 0.7 : 0, Math.sin(t * 5) * 0.09);
    b[8].scale.setScalar(1 + Math.sin(t * 9) * 0.06 + wind * 0.25);
    if (moving && k !== 'holssi') {
      b[0].position.y = Math.max(0, s) * (boss ? 0.05 : 0.12);
      b[5].rotation.x = s * 0.5;
      b[6].rotation.x = -s * 0.5;
    } else b[0].position.y = 0;
    b[3].rotation.set(boss && wind ? -1.4 : s * 0.2, 0, boss && wind ? 0.5 : -s * 0.25);
    b[4].rotation.set(boss && wind ? -1.4 : -s * 0.2, 0, boss && wind ? -0.5 : s * 0.25);
    b[7].scale.y = (t * 0.3) % 1 < 0.04 ? 0.1 : 1;
    this.mat.emissive.set(ELEM[f.element]).multiplyScalar(wind * (0.16 + 0.14 * Math.sin(t * 30)));
    if (f.hurt > 0) this.mat.emissive.setScalar((0.75 * f.hurt) / 6);
  }
}
export { ELEM, ELEM_DARK, LOOKS };
