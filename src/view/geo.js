// Procedural toy-block geometry. Many coloured parts are merged into one mesh,
// so a whole village or a whole character is a single draw call.
import * as THREE from 'three';

export const M = Math;
export const col = (c) => (c instanceof THREE.Color ? c : new THREE.Color(c));

/** Box with rounded edges; k = rounding steps. */
export function rbox(w, h, d, r = 0.08, k = 2) {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const n = 2 * k + 1,
    g = new THREE.BoxGeometry(1, 1, 1, n, n, n),
    p = g.attributes.position,
    nm = g.attributes.normal,
    half = [w / 2, h / 2, d / 2];
  const at = (u, s) => {
    const i = Math.round((u + 0.5) * n);
    return i <= k
      ? -s + r * (1 - Math.cos(((i / k) * Math.PI) / 2)) * 0.999
      : s - r * (1 - Math.cos((((n - i) / k) * Math.PI) / 2)) * 0.999;
  };
  for (let i = 0; i < p.count; i++) {
    const q = [at(p.getX(i), half[0]), at(p.getY(i), half[1]), at(p.getZ(i), half[2])];
    const c = q.map((v, a) => Math.max(-half[a] + r, Math.min(half[a] - r, v))),
      e = q.map((v, a) => v - c[a]),
      l = Math.hypot(...e) || 1;
    p.setXYZ(i, c[0] + (e[0] / l) * r, c[1] + (e[1] / l) * r, c[2] + (e[2] / l) * r);
    nm.setXYZ(i, e[0] / l, e[1] / l, e[2] / l);
  }
  return g;
}
export const ball = (r = 0.5, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h);
export const cyl = (a, b, h, s = 14) => new THREE.CylinderGeometry(a, b, h, s);
export const cone = (r, h, s = 14) => new THREE.ConeGeometry(r, h, s);
export const ring = (r, t, a = 8, b = 24, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, a, b, arc);
export const pill = (r, l, s = 10) => new THREE.CapsuleGeometry(r, l, 5, s);
/** Turned shape from [radius, height] points, smoothed like clay on a wheel. */
export function turn(points, s = 20, smoothSteps = 4) {
  const c = new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const pts = smoothSteps ? c.getPoints(points.length * smoothSteps) : points.map(([x, y]) => new THREE.Vector2(x, y));
  pts.forEach((p) => {
    p.x = Math.max(0.0001, p.x);
  });
  return new THREE.LatheGeometry(pts, s);
}
/** Flat outline pushed into a thick rounded piece. */
export function slab(points, depth = 0.1, bevel = 0.03) {
  const sh = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(sh, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: 10,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}
/** Ball with lumps, for foliage, clouds and rocks. flat: 0..1 squash of the bottom. */
export function lump(r, amp = 0.12, freq = 2.2, seed = 1, detail = 3, flat = 0) {
  const g = new THREE.IcosahedronGeometry(r, detail),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).divideScalar(r);
    const k =
      1 +
      amp *
        (Math.sin(v.x * freq * 2 + seed) * Math.sin(v.y * freq * 1.7 + seed * 1.3) +
          Math.sin(v.z * freq * 2.3 + seed * 2.1) * 0.8);
    v.multiplyScalar(r * k);
    if (v.y < 0) v.y *= 1 - flat;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smoothNormals(g);
}
/** Averages normals of vertices that share a position. */
export function smoothNormals(g) {
  g.computeVertexNormals();
  const p = g.attributes.position,
    n = g.attributes.normal,
    map = new Map(),
    key = (i) => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i),
      a = map.get(k) || [0, 0, 0];
    a[0] += n.getX(i);
    a[1] += n.getY(i);
    a[2] += n.getZ(i);
    map.set(k, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = map.get(key(i)),
      l = Math.hypot(...a) || 1;
    n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  return g;
}

const _m = new THREE.Matrix4(),
  _n = new THREE.Matrix3(),
  _v = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler();
export const mat = (pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2], 'YXZ')),
    typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : new THREE.Vector3(...scale),
  );

/** Collects coloured parts and bakes them into one BufferGeometry. */
export class Clay {
  constructor() {
    this.parts = [];
    this.stack = [new THREE.Matrix4()];
  }
  push(pos, rot, scale) {
    this.stack.push(this.stack[this.stack.length - 1].clone().multiply(mat(pos, rot, scale)));
    return this;
  }
  pop() {
    this.stack.pop();
    return this;
  }
  /** o: color, color2 (top colour), pos, rot, scale, glow, bone, sway */
  add(g, o = {}) {
    const m = this.stack[this.stack.length - 1].clone().multiply(mat(o.pos, o.rot, o.scale));
    this.parts.push({ g, m, o });
    return this;
  }
  build({ skinned = false, ao = 0, aoTop = 0.6 } = {}) {
    let nv = 0,
      ni = 0;
    for (const { g } of this.parts) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3),
      nor = new Float32Array(nv * 3),
      color = new Float32Array(nv * 3),
      glow = new Float32Array(nv),
      sway = new Float32Array(nv),
      idx = new Uint32Array(ni);
    const si = skinned ? new Uint8Array(nv * 4) : null,
      sw = skinned ? new Float32Array(nv * 4) : null;
    let v0 = 0,
      i0 = 0;
    const c = new THREE.Color();
    for (const { g, m, o } of this.parts) {
      const p = g.attributes.position,
        n = g.attributes.normal,
        flip = m.determinant() < 0;
      _n.getNormalMatrix(m);
      const a = col(o.color || '#ffffff'),
        b = o.color2 ? col(o.color2) : null;
      g.computeBoundingBox();
      const y0 = g.boundingBox.min.y,
        y1 = g.boundingBox.max.y;
      for (let i = 0; i < p.count; i++) {
        const k = v0 + i;
        if (b) c.copy(a).lerp(b, Math.pow((p.getY(i) - y0) / (y1 - y0 || 1), o.mix || 1));
        else c.copy(a);
        _v.fromBufferAttribute(p, i).applyMatrix4(m);
        pos.set([_v.x, _v.y, _v.z], k * 3);
        const shade = ao && !o.glow ? 1 - ao * Math.pow(1 - Math.min(1, Math.max(0, _v.y / aoTop)), 2) : 1;
        _v.fromBufferAttribute(n, i).applyMatrix3(_n).normalize();
        nor.set([_v.x, _v.y, _v.z], k * 3);
        const under = 1 - 0.18 * Math.max(0, -_v.y); // soft shade under overhangs
        color.set([c.r * shade * under, c.g * shade * under, c.b * shade * under], k * 3);
        glow[k] = o.glow || 0;
        sway[k] = o.sway || 0;
        if (skinned) {
          si[k * 4] = o.bone || 0;
          sw[k * 4] = 1;
        }
      }
      const cnt = g.index ? g.index.count : p.count;
      for (let i = 0; i < cnt; i += 3)
        for (let j = 0; j < 3; j++) {
          const s = flip ? 2 - j : j;
          idx[i0 + i + j] = v0 + (g.index ? g.index.getX(i + s) : i + s);
        }
      v0 += p.count;
      i0 += cnt;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('color', new THREE.BufferAttribute(color, 3));
    out.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1));
    out.setAttribute('aSway', new THREE.BufferAttribute(sway, 1));
    if (skinned) {
      out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
      out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    }
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    this.parts = [];
    return out;
  }
}
export { _q, _e, _m };
