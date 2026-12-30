// Colour of the hour: sun, sky, fog, water and picture settings for any time of day.
import * as THREE from 'three';
import { U } from './materials.js';

// hour, sun colour, sun power, sky fill, ground fill, fill power, sky top, sky low, exposure, night, tint
const KEYS = [
  [0, '#7f9dff', 1.25, '#4a62b8', '#2c2a55', 1.15, '#101b46', '#27386f', 1.12, 1, '#dfe6ff'],
  [5, '#8ea2ff', 1.2, '#5a6cb8', '#3a2f58', 1.15, '#1a2656', '#4b4f86', 1.12, 0.95, '#e6e6ff'],
  [6.6, '#ffb27a', 2.3, '#d8a8b8', '#a8705c', 1.1, '#6f8fc8', '#ffc9a0', 1.04, 0.35, '#fff0e6'],
  [9, '#ffe2b0', 3.5, '#b9def0', '#c79a68', 1.15, '#5fb4e0', '#d8f0ee', 1.0, 0, '#fffaf0'],
  [13, '#fff0cf', 3.9, '#bfe4f5', '#cfa574', 1.15, '#4fabe0', '#d3eff2', 0.98, 0, '#fffcf4'],
  [16.5, '#ffd596', 3.7, '#c4d6e6', '#cd9462', 1.1, '#5fa6d8', '#ffe4bd', 1.0, 0, '#fff6e6'],
  [18.4, '#ff9a58', 3.1, '#d0a2b8', '#a4644f', 1.05, '#6b78be', '#ffb27d', 1.04, 0.35, '#ffeedd'],
  [19.6, '#c77f9a', 1.6, '#8d7fc4', '#5a4068', 1.15, '#35407f', '#c07f94', 1.1, 0.85, '#f6e4f4'],
  [21, '#8398ff', 1.3, '#5267bd', '#33305f', 1.2, '#16224f', '#34467f', 1.14, 1, '#e4e8ff'],
  [24, '#7f9dff', 1.25, '#4a62b8', '#2c2a55', 1.15, '#101b46', '#27386f', 1.12, 1, '#dfe6ff'],
];
const C = (h) => new THREE.Color(h),
  keys = KEYS.map((k) => ({
    h: k[0],
    sun: C(k[1]),
    sp: k[2],
    sky: C(k[3]),
    gr: C(k[4]),
    fp: k[5],
    top: C(k[6]),
    low: C(k[7]),
    ex: k[8],
    night: k[9],
    tint: C(k[10]),
  }));

export function lookAt(hour) {
  hour = ((hour % 24) + 24) % 24;
  let i = 0;
  while (keys[i + 1].h < hour) i++;
  const a = keys[i],
    b = keys[i + 1],
    t = (hour - a.h) / (b.h - a.h),
    s = t * t * (3 - 2 * t),
    o = {};
  for (const k in a) o[k] = a[k].isColor ? a[k].clone().lerp(b[k], s) : a[k] + (b[k] - a[k]) * s;
  // Sun from east to west in the day, moon the same way at night; the light never gets too flat.
  const day = hour > 5.8 && hour < 19.3,
    u = day ? (hour - 5.8) / 13.5 : ((hour < 12 ? hour + 24 : hour) - 19.3) / 10.5,
    az = Math.PI * (0.12 + 0.76 * u),
    el = 0.38 + 0.62 * Math.sin(Math.PI * u);
  o.dir = new THREE.Vector3(Math.cos(az) * 1.05, el * 1.15, 0.62 + 0.25 * Math.sin(az)).normalize();
  o.sp *= day ? Math.min(1, u * 9 + 0.12, (1 - u) * 9 + 0.12) : Math.min(1, u * 7 + 0.1, (1 - u) * 7 + 0.1);
  return o;
}

export class Daylight {
  constructor(scene, { shadow = 2048, span = 13 } = {}) {
    this.sun = new THREE.DirectionalLight('#fff', 3);
    this.sun.castShadow = shadow > 0;
    this.hemi = new THREE.HemisphereLight('#fff', '#888', 1);
    this.span = span;
    if (shadow) {
      const s = this.sun.shadow;
      s.mapSize.set(shadow, shadow);
      s.camera.left = s.camera.bottom = -span;
      s.camera.right = s.camera.top = span;
      s.camera.near = 1;
      s.camera.far = 60;
      s.bias = -0.0006;
      s.normalBias = 0.05;
      s.radius = 1.7;
    }
    scene.add(this.sun, this.sun.target, this.hemi);
    this.texel = (2 * span) / (shadow || 1024);
  }
  apply(hour, center, { scene, water, sky } = {}) {
    const k = lookAt(hour);
    this.k = k;
    this.sun.color.copy(k.sun);
    this.sun.intensity = k.sp;
    this.hemi.color.copy(k.sky);
    this.hemi.groundColor.copy(k.gr);
    this.hemi.intensity = k.fp * 1.25;
    // Snap the shadow box to its own texels so that edges do not crawl.
    const f = k.dir,
      right = new THREE.Vector3(0, 1, 0).cross(f).normalize(),
      up = f.clone().cross(right),
      t = this.texel,
      a = Math.round(center.dot(right) / t) * t,
      b = Math.round(center.dot(up) / t) * t,
      c = center.dot(f);
    const p = right.multiplyScalar(a).add(up.multiplyScalar(b)).addScaledVector(f, c);
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(f, 30);
    U.uNight.value = k.night;
    U.uRim.value.copy(k.sun).lerp(k.sky, 0.35);
    U.uRimK.value = 0.35 + k.night * 0.25;
    if (scene) {
      if (!scene.fog) scene.fog = new THREE.Fog('#fff', 62, 210);
      scene.fog.color.copy(k.low);
    }
    if (water) {
      const u = water.userData.u;
      u.light.value
        .copy(k.sun)
        .multiplyScalar(k.sp * 0.23)
        .add(k.sky.clone().multiplyScalar(0.42));
      u.fogC.value.copy(k.low);
      u.sunDir.value.copy(k.dir);
      u.sunC.value.copy(k.sun).multiplyScalar(k.sp * 0.5);
    }
    if (sky) {
      const u = sky.userData.u;
      u.top.value.copy(k.top);
      u.low.value.copy(k.low);
      u.sunDir.value.copy(k.dir);
      u.sunC.value.copy(k.sun).multiplyScalar(k.sp * 0.4);
    }
    return { exposure: k.ex, tint: k.tint };
  }
}
