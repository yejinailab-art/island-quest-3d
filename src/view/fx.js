// Chunky toy particles and spell shapes. Every shape is one instanced mesh, so effects stay cheap.
import * as THREE from 'three';
import { Clay, ball, ring, slab, lump, cone } from './geo.js';
import { ELEM } from './palette.js';

const HOT = { ember: '#ffe08a', wave: '#d8f7ff', sprout: '#f1ffb0', gale: '#ffffff' };
const plain = (g) => {
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
};
function shapes() {
  const leaf = new Clay()
    .add(
      slab(
        [
          [0, -0.5],
          [0.24, -0.15],
          [0.2, 0.2],
          [0, 0.5],
          [-0.2, 0.2],
          [-0.24, -0.15],
        ],
        0.06,
        0.03,
      ),
      { color: '#ffffff' },
    )
    .build();
  const crest = new Clay();
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.26,
      s = 1 - Math.abs(i - 4) * 0.17;
    crest.add(ball(0.3 * s, 12, 9), {
      pos: [Math.sin(a) * 0.95, 0.12 * s, Math.cos(a) * 0.95 - 0.95],
      scale: [1.15, 1.25, 0.8],
      color: '#ffffff',
    });
    crest.add(ball(0.15 * s, 9, 7), {
      pos: [Math.sin(a) * 0.98, 0.42 * s, Math.cos(a) * 1.05 - 0.98],
      color: '#ffffff',
    });
  }
  const flame = new Clay()
    .add(
      new THREE.LatheGeometry(
        [
          [0, -0.5],
          [0.34, -0.3],
          [0.42, -0.02],
          [0.24, 0.38],
          [0.0001, 0.85],
        ].map((p) => new THREE.Vector2(...p)),
        10,
      ),
      { color: '#ffffff' },
    )
    .build();
  return {
    ball: ball(0.5, 10, 8),
    leaf,
    ring: ring(0.5, 0.022, 6, 44).rotateX(Math.PI / 2),
    hoop: ring(0.5, 0.09, 7, 22),
    crest: crest.build(),
    flame,
    rock: lump(0.5, 0.2, 2, 3, 1),
    spark: new THREE.OctahedronGeometry(0.5, 0).scale(0.35, 1, 0.35),
    disc: new THREE.RingGeometry(0.9, 1, 44).rotateX(-Math.PI / 2),
    pie: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  };
}
const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _c = new THREE.Color();

export class Fx {
  constructor(scene, max = 260) {
    this.max = max;
    this.sets = {};
    this.live = [];
    this.t = 0;
    this.shake = 0;
    this.seed = 1;
    for (const [k, g] of Object.entries(shapes())) {
      const soft = k === 'disc' || k === 'pie' || k === 'ring',
        mat = soft
          ? new THREE.MeshBasicMaterial({
              transparent: true,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
              side: THREE.DoubleSide,
              fog: false,
            })
          : new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0 });
      if (!soft)
        mat.onBeforeCompile = (s) => {
          s.fragmentShader = s.fragmentShader.replace(
            '#include <opaque_fragment>',
            'outgoingLight = mix(outgoingLight, diffuseColor.rgb, .62);\n#include <opaque_fragment>',
          );
        };
      const m = new THREE.InstancedMesh(plain(g), mat, max);
      m.count = 0;
      m.visible = false;
      m.frustumCulled = false;
      m.name = `fx-${k}`;
      m.renderOrder = soft ? 3 : 2;
      m.setColorAt(0, _c.set('#fff'));
      this.sets[k] = m;
      scene.add(m);
    }
    this.flash = new THREE.PointLight('#ffffff', 0, 9, 1.4);
    this.flash2 = new THREE.PointLight('#ffffff', 0, 8, 1.5);
    scene.add(this.flash, this.flash2);
  }
  rnd() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }
  add(o) {
    if (this.live.length < 900)
      this.live.push({
        t: 0,
        life: 0.5,
        vx: 0,
        vy: 0,
        vz: 0,
        g: 0,
        drag: 0,
        s0: 0.2,
        s1: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        spin: 0,
        k: 1.5,
        shape: 'ball',
        color: '#fff',
        ...o,
      });
  }
  light(x, y, z, color, power) {
    const l = this.flash.intensity < this.flash2.intensity ? this.flash : this.flash2;
    l.position.set(x, y, z);
    l.color.set(color);
    l.intensity = power;
  }
  /** Draws one shape for this frame only. */
  put(shape, x, y, z, sx, sy, sz, color, k = 1, rx = 0, ry = 0, rz = 0) {
    const m = this.sets[shape];
    if (m.count >= this.max) return;
    _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ'));
    _m.compose(_p.set(x, y, z), _q, _s.set(sx, sy, sz));
    m.setMatrixAt(m.count, _m);
    m.setColorAt(m.count, _c.set(color).multiplyScalar(k));
    m.count++;
  }
  begin() {
    for (const m of Object.values(this.sets)) m.count = 0;
  }
  end(dt) {
    this.t += dt;
    this.shake *= Math.exp(-dt * 7);
    const decay = Math.exp(-dt * 9);
    this.flash.intensity *= decay;
    this.flash2.intensity *= decay;
    this.live = this.live.filter((p) => {
      p.t += dt;
      if (p.t >= p.life) return false;
      if (p.t < 0) return true;
      const d = Math.exp(-p.drag * dt);
      p.vx *= d;
      p.vz *= d;
      p.vy = p.vy * d - p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.floor !== undefined && p.y < p.floor) {
        p.y = p.floor;
        p.vy *= -0.35;
      }
      const u = p.t / p.life,
        soft = p.shape === 'ring' || p.shape === 'disc' || p.shape === 'pie',
        s = p.s0 + (p.s1 - p.s0) * (p.ease ? 1 - (1 - u) ** 3 : u),
        sy = p.sy ? s * p.sy : s;
      this.put(
        p.shape,
        p.x,
        p.y,
        p.z,
        s,
        sy,
        s,
        p.color2 ? _mixc(p.color, p.color2, u) : p.color,
        soft ? p.k * (1 - u) : p.k,
        p.rx + p.spin * p.t,
        p.ry + p.spin * 0.7 * p.t,
        p.rz,
      );
      return true;
    });
    for (const m of Object.values(this.sets)) {
      m.visible = m.count > 0;
      if (m.count) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    }
  }
  /* ---- spells ---- */
  shot(s, y, dt) {
    const e = s.elem,
      a = Math.atan2(s.vx, s.vz),
      t = this.t,
      big = s.own === 'player' ? 1 : 0.85,
      r = this.rnd.bind(this),
      grow = Math.min(1, s.age / 4);
    if (e === 'ember') {
      const k = (0.5 + 0.06 * Math.sin(t * 40)) * big * grow;
      this.put('flame', s.x, y, s.z, k, k * 1.35, k, ELEM.ember, 2.4, -Math.PI / 2, a, 0);
      this.put('ball', s.x, y, s.z, k * 0.62, k * 0.62, k * 0.62, HOT.ember, 3.2);
      for (let i = 0; i < 2; i++)
        this.add({
          x: s.x + (r() - 0.5) * 0.25,
          y: y + (r() - 0.5) * 0.25,
          z: s.z + (r() - 0.5) * 0.25,
          vx: s.vx * 0.12,
          vz: s.vz * 0.12,
          vy: 0.8 + r(),
          life: 0.32 + r() * 0.25,
          s0: 0.26 * big,
          s1: 0.02,
          color: '#ffc04a',
          color2: '#d8321a',
          k: 2.2,
        });
    } else if (e === 'wave') {
      const k = (1.0 + 0.05 * Math.sin(t * 20)) * big * grow;
      this.put('crest', s.x, y - 0.3, s.z, k, k * (0.95 + 0.12 * Math.sin(t * 18)), k, ELEM.wave, 1.35, 0, a, 0);
      this.put(
        'crest',
        s.x + Math.sin(a) * 0.12,
        y - 0.18,
        s.z + Math.cos(a) * 0.12,
        k * 0.7,
        k * 0.62,
        k * 0.6,
        HOT.wave,
        1.5,
        0,
        a,
        0,
      );
      if (s.age % 2 === 0)
        this.add({
          x: s.x + (r() - 0.5) * 0.9,
          y: y - 0.2,
          z: s.z + (r() - 0.5) * 0.9,
          vy: 1.4 + r() * 1.6,
          g: 8,
          life: 0.45,
          s0: 0.16,
          s1: 0.05,
          color: HOT.wave,
          color2: ELEM.wave,
          k: 1.5,
        });
    } else if (e === 'sprout') {
      const k = 0.34 * big * grow;
      this.put('ball', s.x, y, s.z, k, k, k, '#c6f56a', 2.2);
      for (let i = 0; i < 3; i++) {
        const b = t * 13 + i * 2.094;
        this.put(
          'leaf',
          s.x + Math.cos(b) * 0.3,
          y + Math.sin(b) * 0.3,
          s.z,
          0.4 * big,
          0.4 * big,
          0.4 * big,
          ELEM.sprout,
          1.3,
          b,
          a,
          b,
        );
      }
      if (s.age % 3 === 0)
        this.add({
          shape: 'leaf',
          x: s.x,
          y,
          z: s.z,
          vx: (r() - 0.5) * 1.4,
          vy: 0.6,
          vz: (r() - 0.5) * 1.4,
          g: 2,
          life: 0.6,
          s0: 0.26,
          s1: 0.05,
          spin: 7,
          color: ELEM.sprout,
          k: 1.2,
        });
    } else {
      for (let i = 0; i < 3; i++) {
        const k = (0.95 - i * 0.2) * big * grow,
          o = i * 0.24;
        this.put(
          'hoop',
          s.x - Math.sin(a) * o,
          y,
          s.z - Math.cos(a) * o,
          k,
          k,
          k,
          i ? ELEM.gale : '#ffffff',
          1.7,
          0,
          a,
          t * 16 + i,
        );
      }
      if (s.age % 2 === 0)
        this.add({
          shape: 'hoop',
          x: s.x,
          y,
          z: s.z,
          life: 0.35,
          s0: 0.5 * big,
          s1: 1.05 * big,
          ry: a,
          color: ELEM.gale,
          k: 1.1,
          rz: r() * 6,
        });
    }
  }
  cast(elem, x, y, z) {
    this.light(x, y + 0.6, z, ELEM[elem], 16);
    this.add({
      shape: 'ring',
      x,
      y: 0.06 + y - 0.55,
      z,
      life: 0.35,
      s0: 0.4,
      s1: 2.1,
      ease: true,
      color: ELEM[elem],
      k: 1.6,
    });
    for (let i = 0; i < 6; i++) {
      const a = this.rnd() * 6.28;
      this.add({
        x,
        y,
        z,
        vx: Math.cos(a) * 1.8,
        vz: Math.sin(a) * 1.8,
        vy: 1.4,
        life: 0.35,
        s0: 0.14,
        s1: 0.02,
        color: HOT[elem],
        color2: ELEM[elem],
        k: 2,
      });
    }
  }
  hit(elem, x, y, z, strong) {
    const n = strong ? 24 : 11,
      r = this.rnd.bind(this),
      p = strong ? 1.35 : 0.85;
    this.light(x, y + 0.8, z, ELEM[elem], strong ? 36 : 20);
    this.shake = Math.max(this.shake, strong ? 0.17 : 0.06);
    this.add({ shape: 'ball', x, y, z, life: 0.13, s0: 0.5 * p, s1: 1.5 * p, color: HOT[elem], k: 2.6 });
    this.add({ shape: 'ring', x, y: 0.1, z, life: 0.5, s0: 0.6, s1: 4.2 * p, ease: true, color: ELEM[elem], k: 2.2 });
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + r() * 0.5,
        v = (2.6 + r() * 3.4) * p,
        up = 1.5 + r() * 3.5;
      this.add({
        shape: elem === 'sprout' ? 'leaf' : elem === 'gale' ? 'spark' : elem === 'ember' && i % 2 ? 'flame' : 'ball',
        x,
        y,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: up,
        g: elem === 'ember' ? 2 : 9,
        drag: 1.8,
        floor: 0.06,
        life: 0.45 + r() * 0.45,
        s0: (elem === 'sprout' ? 0.42 : 0.3) * p,
        s1: 0.03,
        spin: elem === 'sprout' || elem === 'gale' ? 9 : 0,
        rx: r() * 6,
        ry: r() * 6,
        color: i % 3 ? ELEM[elem] : HOT[elem],
        k: elem === 'ember' ? 2.4 : 1.7,
      });
    }
    if (strong)
      for (let i = 0; i < 3; i++)
        this.add({
          shape: elem === 'gale' ? 'hoop' : 'ring',
          x,
          y: y + i * 0.3 - 0.2,
          z,
          t: -i * 0.05,
          life: 0.42,
          s0: 0.5,
          s1: 2.6 - i * 0.4,
          ease: true,
          color: i ? ELEM[elem] : HOT[elem],
          k: 1.8,
          rx: elem === 'gale' ? Math.PI / 2 : 0,
        });
  }
  down(elem, x, y, z, big = 1) {
    this.hit(elem, x, y, z, true);
    this.shake = 0.22 * big;
    for (let i = 0; i < 16 * big; i++) {
      const a = this.rnd() * 6.28,
        v = 1 + this.rnd() * 3;
      this.add({
        shape: 'ball',
        x,
        y: y * this.rnd() * 1.6,
        z,
        vx: Math.cos(a) * v,
        vz: Math.sin(a) * v,
        vy: 1 + this.rnd() * 2,
        drag: 3,
        life: 0.6 + this.rnd() * 0.5,
        s0: 0.5 * big,
        s1: 0.02,
        color: '#fff3dc',
        k: 1.1,
      });
    }
    for (let i = 0; i < 6 * big; i++) {
      const a = this.rnd() * 6.28;
      this.add({
        shape: 'spark',
        x,
        y,
        z,
        vx: Math.cos(a) * 1.6,
        vz: Math.sin(a) * 1.6,
        vy: 4 + this.rnd() * 2,
        g: 9,
        floor: 0.2,
        life: 1.3,
        s0: 0.34,
        s1: 0.1,
        spin: 5,
        color: '#ffe9a0',
        k: 2.4,
      });
    }
  }
  dust(x, y, z, n = 3) {
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28;
      this.add({
        x: x + Math.cos(a) * 0.12,
        y: y + 0.06,
        z: z + Math.sin(a) * 0.12,
        vx: Math.cos(a) * 0.6,
        vz: Math.sin(a) * 0.6,
        vy: 0.5,
        drag: 2,
        life: 0.45,
        s0: 0.11,
        s1: 0.02,
        color: '#f3dfb8',
        k: 0.8,
      });
    }
  }
  heal(x, y, z) {
    for (let i = 0; i < 5; i++)
      this.add({
        shape: 'spark',
        x: x + (this.rnd() - 0.5) * 0.7,
        y: y + this.rnd() * 0.6,
        z: z + (this.rnd() - 0.5) * 0.7,
        vy: 1.4,
        life: 0.6,
        s0: 0.2,
        s1: 0.03,
        color: '#d8ff9a',
        k: 2,
      });
  }
}
const _a = new THREE.Color(),
  _b = new THREE.Color();
const _mixc = (a, b, t) => _a.set(a).lerp(_b.set(b), t).clone();
