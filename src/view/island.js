// The island scene: ground, sea, village, plants, light and lamps.
import * as THREE from 'three';
import { buildTerrain, buildWater, buildSky, buildClouds } from './terrain.js';
import { buildVillage, LighthouseLight, Pinwheels, buildBoat } from './village.js';
import { buildFoliage } from './foliage.js';
import { Daylight } from './daylight.js';
import { U } from './materials.js';
import { LAMPS, groundHeight } from '../rules/world.js';

export class IslandStage {
  constructor(world, { shadow = 2048, tex = 1024, lamps = 5, span = 13, lush = 1 } = {}) {
    this.scene = new THREE.Scene();
    this.world = world;
    this.hour = 10;
    const s = this.scene;
    this.water = buildWater();
    this.sky = buildSky();
    this.clouds = buildClouds();
    this.light = new LighthouseLight();
    this.pins = new Pinwheels();
    this.boat = buildBoat();
    this.boat.position.set(3.7, 0.12, 18.3);
    this.boat.rotation.y = 0.25;
    s.add(
      buildTerrain(world, { tex }),
      this.water,
      this.sky,
      this.clouds,
      buildVillage(),
      ...buildFoliage(world),
      this.light.group,
      this.pins.group,
      this.boat,
    );
    for (const m of s.children) if (m.name === 'grass' || m.name === 'flowers') m.count = Math.floor(m.count * lush);
    this.day = new Daylight(s, { shadow, span });
    // The lamps closest to the camera target get a real light; the rest only glow.
    this.spots = [
      ...LAMPS.map(([x, z]) => [x, groundHeight(x, z) + 1.2, z, '#ffb45c', 1]),
      [0.2, 3.3, 2.3, '#ffb860', 1.25],
      [-9, 2, -9, '#ffab5a', 1],
      [-12.2, 2.4, 3.2, '#ffb45c', 1.1],
      [9.3, 4.3, -9.7, '#ffb45c', 1.2],
    ];
    this.lamps = Array.from({ length: lamps }, () => {
      const l = new THREE.PointLight('#ffb45c', 0, 7.5, 1.6);
      s.add(l);
      return l;
    });
    this.focus = new THREE.Vector3();
  }
  update(dt, focus) {
    U.uTime.value += dt;
    if (focus) this.focus.copy(focus);
    this.look = this.day.apply(this.hour, this.focus, { scene: this.scene, water: this.water, sky: this.sky });
    const night = U.uNight.value,
      f = this.focus,
      near = this.spots.map((p) => [Math.hypot(p[0] - f.x, p[2] - f.z), p]).sort((a, b) => a[0] - b[0]);
    const last = near[this.lamps.length] ? near[this.lamps.length][0] : 99;
    this.lamps.forEach((l, i) => {
      const [d, p] = near[i];
      l.position.set(p[0], p[1], p[2]);
      l.intensity = night * 9 * p[4] * Math.min(1, Math.max(0, (last - d) * 0.8));
    });
    this.light.night = 0.25 + night * 0.75;
    this.light.update(dt);
    this.pins.update(U.uTime.value);
    this.clouds.userData.place(U.uTime.value);
    const t = U.uTime.value;
    this.boat.position.y = 0.14 + Math.sin(t * 1.1) * 0.05;
    this.boat.rotation.z = Math.sin(t * 0.9) * 0.04;
    this.boat.rotation.x = Math.sin(t * 0.7 + 1) * 0.025;
    return this.look;
  }
}
