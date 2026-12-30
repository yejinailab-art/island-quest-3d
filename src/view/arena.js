// The two fighting stages: the echo cave and the lantern ring on the sandbar.
import * as THREE from 'three';
import { Clay, lump, ball, cyl, cone, rbox, turn, ring } from './geo.js';
import { clay, U } from './materials.js';
import { P } from './palette.js';
import { Rng } from '../rules/rng.js';
import { buildWater, buildSky } from './terrain.js';
import { Daylight } from './daylight.js';

const RAD = 8.1;
function floorMesh(kind) {
  const n = 768,
    d = new Uint8Array(n * n * 4),
    S = 26,
    rng = new Rng(5),
    c = new THREE.Color(),
    pal =
      kind === 'cave'
        ? ['#57598f', '#484a80', '#696aa3', '#2c2c58', '#a79fd0']
        : ['#f0d9a6', '#e6c98f', '#f8e6bd', '#c9a56c', '#fff1d0'],
    cols = pal.map((h) => {
      const k = new THREE.Color(h);
      return [k.r, k.g, k.b];
    });
  const cells = [];
  for (let r = 0; r < 9; r++) {
    const m = Math.max(1, Math.round(r * 6.2));
    for (let i = 0; i < m; i++) {
      const a = ((i + rng.range(-0.18, 0.18) + (r % 2) * 0.5) / m) * 6.283,
        q = r * 1.02 + rng.range(-0.12, 0.12);
      cells.push([Math.cos(a) * q, Math.sin(a) * q, rng.next()]);
    }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = (i / n - 0.5) * S,
        z = (j / n - 0.5) * S,
        r = Math.hypot(x, z);
      let a = 99,
        b = 99,
        id = 0;
      if (r < 10)
        for (let k = 0; k < cells.length; k++) {
          const q = (cells[k][0] - x) ** 2 + (cells[k][1] - z) ** 2;
          if (q < a) {
            b = a;
            a = q;
            id = k;
          } else if (q < b) b = q;
        }
      const e = Math.sqrt(b) - Math.sqrt(a),
        t = cells[id][2],
        w = Math.max(0, Math.min(1, (e - 0.05) / 0.09)),
        k = t < 0.4 ? cols[0] : t < 0.75 ? cols[1] : cols[2],
        out = Math.max(0, Math.min(1, (r - 7.6) / 1)),
        gr = Math.sin(x * 31 + z * 17) * Math.sin(x * 23 - z * 29) * 0.04;
      for (let q = 0; q < 3; q++) {
        let v = cols[3][q] + (k[q] - cols[3][q]) * w;
        v = v + (cols[4][q] - v) * (Math.abs(r - 7.35) < 0.09 ? 0.7 : 0);
        v = v * (1 + gr) * (1 - out * 0.35);
        d[(j * n + i) * 4 + q] = Math.min(255, 255 * Math.pow(Math.max(0, v), 1 / 2.2));
      }
      d[(j * n + i) * 4 + 3] = 255;
    }
  const t = new THREE.DataTexture(d, n, n);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  void c;
  const g = kind === 'cave' ? new THREE.CircleGeometry(S / 2, 48) : new THREE.CircleGeometry(RAD + 0.9, 64);
  if (kind !== 'cave') {
    const p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / S + 0.5, p.getY(i) / S + 0.5);
  }
  g.rotateX(-Math.PI / 2);
  if (kind === 'cave') {
    const p = g.attributes.position,
      uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / S + 0.5, p.getZ(i) / S + 0.5);
  }
  const m = new THREE.Mesh(g, clay({ map: t, bump: 0.05, rough: 0.8, rim: 0.2 }));
  m.receiveShadow = true;
  m.name = 'floor';
  return m;
}
function caveProps() {
  const c = new Clay(),
    rng = new Rng(12);
  // Back and side walls in three rows; the side facing the camera stays low.
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * 6.283 + row * 0.1,
        front = Math.sin(a),
        r = 9.3 + row * 1.5 + rng.range(-0.3, 0.3),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r;
      if (front > 0.2) {
        if (row) continue;
        c.add(lump(rng.range(0.35, 0.6), 0.14, 2, i, 2, 0.4), {
          pos: [x * 0.95, 0.1, z * 0.95],
          color: '#3d3358',
          color2: '#7f70a0',
        });
        continue;
      }
      const s = rng.range(1.15, 1.6) * (1 + row * 0.25),
        y = row * 1.7 + rng.range(-0.1, 0.3);
      c.add(lump(s, 0.15, 1.8, i + row * 40, 3), {
        pos: [x, y, z],
        scale: [1, 1.15, 0.9],
        rot: [0, a, 0],
        color: '#352c50',
        color2: row === 2 ? '#5d5080' : '#7d6d9c',
      });
    }
  for (let i = 0; i < 15; i++) {
    const a = Math.PI * (1.02 + (i / 15) * 0.96),
      r = rng.range(8.3, 9.1),
      h = rng.range(0.7, 2.1);
    c.add(
      turn(
        [
          [0.34 * (0.6 + h * 0.3), 0],
          [0.2, h * 0.35],
          [0.09, h * 0.8],
          [0, h],
        ],
        10,
        3,
      ),
      { pos: [Math.cos(a) * r, 0, Math.sin(a) * r], color: '#4d4270', color2: '#a292c0' },
    );
  }
  const crystals = [
    [-6.6, -5.2, '#6fd8ff', 1.5],
    [6.9, -4.6, '#c08cff', 1.6],
    [-8.2, -0.7, '#ff9ad0', 1.05],
    [8.3, 0.4, '#6fd8ff', 1.1],
    [1.6, -8.4, '#7cf0c0', 1.3],
    [-2.9, -8.1, '#c08cff', 0.9],
  ];
  for (const [x, z, k, s] of crystals)
    for (const [dx, dz, h, rz, rx] of [
      [0, 0, 1.15, 0, 0],
      [0.34, 0.1, 0.72, -0.4, 0.1],
      [-0.32, 0.12, 0.8, 0.42, 0.1],
      [0.06, 0.32, 0.55, 0, 0.5],
    ])
      (c.add(new THREE.CylinderGeometry(0.0, 0.2, h * 1.1, 6).translate(0, h * 0.55 + h * 0.25, 0), {
        pos: [x + dx * s, 0, z + dz * s],
        rot: [rx, 0.4, rz],
        scale: s,
        color: k,
        color2: new THREE.Color(k).lerp(new THREE.Color('#ffffff'), 0.35),
        mix: 2.2,
        glow: 0.8,
      }),
        c.add(new THREE.CylinderGeometry(0.2, 0.15, h * 0.3, 6).translate(0, h * 0.13, 0), {
          pos: [x + dx * s, 0, z + dz * s],
          rot: [rx, 0.4, rz],
          scale: s,
          color: k,
          glow: 0.55,
        }));
  for (let i = 0; i < 17; i++) {
    const a = rng.range(0, 6.283),
      r = rng.range(8, 8.8),
      h = rng.range(0.22, 0.5),
      k = rng.pick(['#7cf0c0', '#ffb45c', '#8fd8ff']),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    c.add(cyl(0.05, 0.07, h, 8), { pos: [x, h / 2, z], color: '#e6dcf0' });
    c.add(
      turn(
        [
          [0.24, 0],
          [0.21, 0.1],
          [0.1, 0.19],
          [0, 0.21],
        ],
        14,
        3,
      ),
      { pos: [x, h - 0.04, z], color: k, color2: '#fff6e0', mix: 2, glow: 0.75 },
    );
  }
  for (const [x, z] of [
    [-3.9, -7.6],
    [4.1, -7.5],
  ]) {
    c.add(cyl(0.06, 0.08, 1.5, 8), { pos: [x, 0.75, z], color: P.woodDark });
    c.add(
      turn(
        [
          [0.1, 0],
          [0.24, 0.16],
          [0.26, 0.22],
        ],
        12,
        3,
      ),
      { pos: [x, 1.42, z], color: P.stoneDark },
    );
    c.add(
      turn(
        [
          [0.16, 0],
          [0.2, 0.12],
          [0.1, 0.42],
          [0, 0.62],
        ],
        12,
        3,
      ),
      { pos: [x, 1.6, z], color: '#ff7a2e', color2: '#ffe28a', glow: 2.6 },
    );
  }
  return c.build({ ao: 0.35, aoTop: 0.7 });
}
function ringProps() {
  const c = new Clay();
  c.add(
    turn(
      [
        [RAD + 0.95, -1.4],
        [RAD + 0.95, -0.06],
        [RAD + 0.8, 0.0],
        [RAD + 0.55, -0.02],
      ],
      56,
      1,
    ),
    { color: P.stoneDark, color2: P.stoneWarm },
  );
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * 6.283;
    c.add(rbox(1.18, 0.34, 0.5, 0.1), {
      pos: [Math.cos(a) * (RAD + 0.42), 0.08, Math.sin(a) * (RAD + 0.42)],
      rot: [0, -a + Math.PI / 2, 0],
      color: i % 2 ? P.stoneWarm : P.stone,
      color2: P.cream,
    });
  }
  ['#79d044', '#c9b0ff', '#ff8a3c', '#4fc0f0'].forEach((k, i) => {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      x = Math.cos(a) * (RAD + 0.3),
      z = Math.sin(a) * (RAD + 0.3);
    c.push([x, 0, z]);
    c.add(rbox(0.9, 0.4, 0.9, 0.12), { pos: [0, 0.2, 0], color: P.stoneDark });
    c.add(cyl(0.2, 0.28, 1.5, 12), { pos: [0, 1.1, 0], color: P.stoneWarm });
    c.add(rbox(0.8, 0.14, 0.8, 0.06), { pos: [0, 1.9, 0], color: P.stoneDark });
    c.add(ball(0.32, 16, 12), { pos: [0, 2.24, 0], color: k, glow: 2.8 });
    c.add(cone(0.62, 0.42, 4), { pos: [0, 2.78, 0], rot: [0, Math.PI / 4, 0], color: P.tealDark });
    for (const [u, v] of [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ])
      c.add(cyl(0.035, 0.035, 0.62, 6), { pos: [u * 0.3, 2.26, v * 0.3], color: P.woodDark });
    c.pop();
  });
  const g = new Clay();
  void g;
  for (const [x, z, s] of [
    [-13, -9, 1.6],
    [12.5, -11, 2],
    [15, -2, 1.1],
    [-16, 1, 1.2],
  ]) {
    c.add(lump(s, 0.15, 1.8, x, 3, 0.5), { pos: [x, -0.2, z], color: P.stoneDark, color2: P.stoneWarm });
    c.add(lump(s * 0.6, 0.12, 2, z, 2, 0.6), { pos: [x, s * 0.75, z], color: P.leafDark, color2: P.leaf });
  }
  return c.build();
}

export class ArenaStage {
  constructor(kind = 'cave', { shadow = 2048 } = {}) {
    this.kind = kind;
    this.scene = new THREE.Scene();
    const s = this.scene;
    s.add(floorMesh(kind));
    this.day = new Daylight(s, { shadow, span: 11 });
    const props = new THREE.Mesh(kind === 'cave' ? caveProps() : ringProps(), clay({ bump: 0.034, glowAlways: true }));
    props.castShadow = props.receiveShadow = true;
    props.name = 'props';
    s.add(props);
    if (kind === 'cave') {
      s.background = new THREE.Color('#1a1430');
      s.fog = new THREE.Fog('#241b45', 17, 38);
      this.points = [
        ['#ff9a4a', -3.9, 2.3, -7, 27, 10],
        ['#ff9a4a', 4.1, 2.3, -6.9, 27, 10],
        ['#5fc8ff', -6.6, 1.6, -4.4, 16, 8],
        ['#b780ff', 6.9, 1.6, -3.9, 16, 8],
      ];
    } else {
      this.water = buildWater();
      this.water.userData.u.shoreT.value = ringShore();
      this.water.position.y = -0.7;
      this.sky = buildSky();
      s.add(this.water, this.sky);
      this.points = ['#79d044', '#c9b0ff', '#ff8a3c', '#4fc0f0'].map((k, i) => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        return [k, Math.cos(a) * 7.6, 2.2, Math.sin(a) * 7.6, 12, 9];
      });
    }
    this.lights = this.points.map(([k, x, y, z, p, d]) => {
      const l = new THREE.PointLight(k, p, d, 1.5);
      l.position.set(x, y, z);
      s.add(l);
      return l;
    });
    this.lantern = new THREE.PointLight('#ffc880', 6, 7, 1.4);
    s.add(this.lantern);
  }
  update(dt, x, z) {
    U.uTime.value += dt;
    const t = U.uTime.value,
      c = new THREE.Vector3(0, 0, 0);
    this.lantern.position.set(x, 1.7, z + 0.5);
    const look = this.day.apply(this.kind === 'cave' ? 21 : 19.0, c, {
      water: this.water,
      sky: this.sky,
      scene: this.kind === 'cave' ? null : this.scene,
    });
    if (this.kind === 'cave') {
      this.day.sun.color.set('#ffd9b0');
      this.day.sun.intensity = 3.1;
      const d = new THREE.Vector3(-0.5, 0.8, 0.3).normalize();
      this.day.sun.position.copy(d).multiplyScalar(30);
      this.day.sun.target.position.set(0, 0, 0);
      this.day.hemi.color.set('#6d7ee6');
      this.day.hemi.groundColor.set('#43325f');
      this.day.hemi.intensity = 0.95;
      U.uRim.value.set('#a9b8ff');
      U.uRimK.value = 0.75;
      U.uNight.value = 1;
      this.lights.forEach((l, i) => {
        if (i < 2) l.intensity = this.points[i][4] * (0.88 + 0.12 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3));
      });
      return { exposure: 1.0, tint: '#fff8f2' };
    }
    return look;
  }
}
function ringShore() {
  const n = 256,
    S = 60,
    f = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      f[(j * n + i) * 4] = RAD + 1.05 - Math.hypot(((i + 0.5) / n) * S - S / 2, ((j + 0.5) / n) * S - S / 2);
  const t = new THREE.DataTexture(f, n, n, THREE.RGBAFormat, THREE.FloatType);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
