// The walkable island with its people and the follow camera.
import * as THREE from 'three';
import { IslandStage } from './island.js';
import { Person } from './people.js';
import { Fx } from './fx.js';
import { U } from './materials.js';
import { Walker, Villager } from '../rules/walker.js';
import { SITES, BOXES, LAMPS, walkHeight, toCell } from '../rules/world.js';
import { canWalk } from '../rules/path.js';

const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class WorldView {
  constructor(world, content, opts = {}) {
    this.world = world;
    this.stage = new IslandStage(world, opts);
    this.scene = this.stage.scene;
    this.fx = new Fx(this.scene, 160);
    const [x, z] = SITES.pier.door;
    this.hero = new Walker(world, x, z);
    this.hero.heading = Math.PI;
    this.heroDoll = new Person('naru');
    this.scene.add(this.heroDoll.mesh);
    this.folk = Object.entries(content.people)
      .filter(([, p]) => p.home)
      .map(([id, p], i) => {
        const v = new Villager(world, id, p, i);
        v.doll = new Person(id);
        this.scene.add(v.doll.mesh);
        return v;
      });
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.5, 420);
    this.yaw = 0;
    this.pitch = 0.74;
    this.dist = 15.5;
    this.focus = new THREE.Vector3(x, 1, z);
    this.talk = null;
    this.guest = null;
    this.step_ = 0;
    this.look = {};
  }
  /** A rival waits at the arena; null sends the guest away. */
  setGuest(id) {
    if ((this.guest && this.guest.id) === (id || undefined) || (!id && !this.guest)) return;
    if (this.guest) this.scene.remove(this.guest.doll.mesh);
    this.guest = null;
    if (id) {
      const [x, z] = [SITES.arena.x - 0.4, SITES.arena.z - 0.3];
      this.guest = { id, x, z, heading: -2.4, doll: new Person(id) };
      this.scene.add(this.guest.doll.mesh);
    }
  }
  near(r = 1.7) {
    let best = null,
      bd = r;
    for (const v of [...this.folk, ...(this.guest ? [this.guest] : [])]) {
      const d = Math.hypot(v.x - this.hero.x, v.z - this.hero.z);
      if (d < bd) {
        bd = d;
        best = v;
      }
    }
    return best;
  }
  siteNear(r = 1.35) {
    for (const [id, s] of Object.entries(SITES))
      if (id !== 'plaza' && Math.hypot(s.door[0] - this.hero.x, s.door[1] - this.hero.z) < r) return id;
    return null;
  }
  startTalk(v) {
    this.talk = v;
    this.talkYaw = null;
    v.talking = true;
    const h = this.hero;
    h.stop();
    v.heading = Math.atan2(h.x - v.x, h.z - v.z);
    h.face(v.x, v.z);
  }
  /** Brings a villager over for a story scene, to the most open spot beside the hero. */
  summon(v) {
    const h = this.hero;
    let best = Infinity,
      at = null;
    h.stop();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        x = h.x + Math.sin(a) * 1.35,
        z = h.z + Math.cos(a) * 1.35;
      if (!canWalk(this.world.grid, ...toCell(x, z))) continue;
      const f = { x: (x + h.x) / 2, y: h.y + 0.8, z: (z + h.z) / 2 },
        n = Math.min(this.blocked(f, a + 1.9, 0.27, 6.6), this.blocked(f, a - 1.9, 0.27, 6.6));
      if (n < best) {
        best = n;
        at = [x, z];
      }
    }
    if (at) {
      [v.x, v.z] = at;
      v.y = walkHeight(...at);
      v.path = [];
      v.stop_ = -1;
    }
  }
  /** How much stands between a camera spot and the focus: trees, houses, hills. */
  blocked(f, yaw, pitch, dist) {
    let n = 0;
    const dx = Math.sin(yaw) * Math.cos(pitch),
      dy = Math.sin(pitch),
      dz = Math.cos(yaw) * Math.cos(pitch);
    for (let t = 0.9; t < dist; t += 0.25) {
      const x = f.x + dx * t,
        y = f.y + dy * t,
        z = f.z + dz * t,
        g = walkHeight(x, z),
        near = 1 + (dist - t) * 0.12;
      if (y < g + 0.15) n += 6;
      for (const k of this.world.trees) if (y < g + 2.5 * k.s && Math.hypot(k.x - x, k.z - z) < 0.85 * k.s) n += near;
      for (const k of this.world.bushes) if (y < g + 0.6 && Math.hypot(k.x - x, k.z - z) < 0.5) n += near * 0.6;
      for (const l of LAMPS) if (y < g + 1.7 && Math.hypot(l[0] - x, l[1] - z) < 0.45) n += near * 0.8;
      for (const b of BOXES) if (y < g + 3.3 && Math.hypot(b[0] - x, b[1] - z) < 2.1) n += near * 2;
      const p = Math.hypot(x - SITES.plaza.x, z - SITES.plaza.z);
      if (p < 0.6 || (p < 2 && y > 2.6 && y < 5.4)) n += near;
      for (const v of this.folk) if (v !== this.talk && y < v.y + 1.4 && Math.hypot(v.x - x, v.z - z) < 0.45) n += near;
    }
    return n;
  }
  endTalk() {
    if (this.talk) this.talk.talking = false;
    this.talk = null;
  }
  update(dt, hour, mx = 0, mz = 0, speaking = null) {
    const h = this.hero;
    this.fx.begin();
    if (!this.talk) h.update(dt, mx, mz);
    else h.moving = false;
    this.heroDoll.update(dt, {
      x: h.x,
      y: h.y,
      z: h.z,
      heading: h.heading,
      moving: h.moving,
      dist: h.dist,
      air: h.air,
      talk: speaking === 'naru',
    });
    if (h.moving && !h.air && Math.floor(h.dist / 0.55) !== this.step_) {
      this.step_ = Math.floor(h.dist / 0.55);
      this.fx.dust(h.x, h.y, h.z, 2);
      this.stepped = true;
    }
    for (const v of this.folk) {
      v.live(dt, hour);
      const d = Math.hypot(v.x - h.x, v.z - h.z),
        look =
          !v.moving && d < 3.2 ? Math.max(-0.9, Math.min(0.9, angle(Math.atan2(h.x - v.x, h.z - v.z) - v.heading))) : 0;
      v.look = (v.look || 0) + (look - (v.look || 0)) * Math.min(1, dt * 6);
      v.doll.update(dt, {
        x: v.x,
        y: v.y,
        z: v.z,
        heading: v.heading,
        moving: v.moving,
        dist: v.dist,
        look: v.look,
        talk: speaking === v.id,
      });
    }
    const g = this.guest;
    if (g) {
      if (g.talking) g.heading = Math.atan2(h.x - g.x, h.z - g.z);
      g.doll.update(dt, { x: g.x, y: walkHeight(g.x, g.z), z: g.z, heading: g.heading, talk: speaking === g.id });
    }
    this.fx.end(dt);
    this.stage.hour = hour;
    this.look = this.stage.update(dt, this.focus);
    return this.look;
  }
  /** Follow camera; frames both people while they talk. Returns the focus distance. */
  aim(dt, w, h, snap = false) {
    const c = this.camera,
      me = this.hero,
      asp = w / h,
      tall = asp < 1,
      k = snap ? 1 : 1 - Math.exp(-dt * (this.talk ? 3.2 : 6));
    let yaw = this.yaw,
      pitch = this.pitch,
      dist = this.dist * (tall ? 1.12 : 1),
      tx = me.x,
      ty = me.y + 0.85,
      tz = me.z,
      fov = tall ? 34 : 30;
    if (this.talk) {
      const v = this.talk;
      tx = (me.x + v.x) / 2;
      tz = (me.z + v.z) / 2;
      ty = walkHeight(tx, tz) + (tall ? 0.42 : 0.6);
      pitch = 0.27;
      dist = tall ? 6.6 : 6.4;
      if (this.talkYaw === null) {
        const side = Math.atan2(v.x - me.x, v.z - me.z);
        let best = Infinity;
        for (const s of [-1, 1])
          for (const o of [0.35, 0.6, 0.1, -0.15, 0.85]) {
            const y = side + s * (Math.PI / 2 - 0) + s * o,
              cost =
                this.blocked({ x: tx, y: ty + 0.3, z: tz }, y, pitch, dist) +
                Math.abs(angle(y - this.yaw)) * 0.5 +
                Math.abs(o - 0.6);
            if (cost < best) {
              best = cost;
              this.talkYaw = y;
            }
          }
      }
      yaw = this.talkYaw;
    }
    if (snap || !this.cam) this.cam = { yaw, pitch, dist, fov };
    const q = this.cam;
    q.yaw += angle(yaw - q.yaw) * k;
    q.pitch += (pitch - q.pitch) * k;
    q.dist += (dist - q.dist) * k;
    q.fov += (fov - q.fov) * k;
    this.focus.x += (tx - this.focus.x) * k;
    this.focus.y += (ty - this.focus.y) * k;
    this.focus.z += (tz - this.focus.z) * k;
    const f = this.focus;
    c.position.set(
      f.x + Math.sin(q.yaw) * Math.cos(q.pitch) * q.dist,
      Math.max(
        f.y + Math.sin(q.pitch) * q.dist,
        walkHeight(
          f.x + Math.sin(q.yaw) * Math.cos(q.pitch) * q.dist,
          f.z + Math.cos(q.yaw) * Math.cos(q.pitch) * q.dist,
        ) + 0.5,
      ),
      f.z + Math.cos(q.yaw) * Math.cos(q.pitch) * q.dist,
    );
    c.lookAt(f);
    this.lens(w, h, q.fov);
    this.hole(w, h);
    const far = c.position.distanceTo(f);
    for (const v of this.folk)
      v.doll.mesh.visible = !(
        this.talk &&
        v !== this.talk &&
        Math.hypot(v.x - f.x, v.z - f.z) < 6 &&
        c.position.distanceTo(v.doll.mesh.position) < far + 0.3
      ); // nobody walks into a close-up
    return far;
  }
  lens(w, h, fov) {
    const c = this.camera;
    if (c.aspect !== w / h || c.fov !== fov) {
      c.aspect = w / h;
      c.fov = fov;
      c.updateProjectionMatrix();
    }
  }
  hole(w, h, on = 1) {
    const c = this.camera,
      m = this.hero;
    c.updateMatrixWorld();
    const v = new THREE.Vector3(m.x, m.y + 0.6, m.z).applyMatrix4(c.matrixWorldInverse),
      d = -v.z;
    v.applyMatrix4(c.projectionMatrix);
    U.uHole.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, d + (this.talk ? 0.55 : 0), on);
    U.uRes.value.set(w, h);
    U.uHoleR.value = this.talk ? 0.8 : 0.17;
  }
  /** Ground point under a screen position (-1..1), by walking along the ray. */
  pick(nx, ny) {
    const c = this.camera;
    c.updateMatrixWorld();
    const o = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld),
      d = new THREE.Vector3(nx, ny, 0.5).unproject(c).sub(o).normalize();
    if (d.y > -0.02) return null;
    let t = 0;
    for (let i = 0; i < 400; i++) {
      const x = o.x + d.x * t,
        y = o.y + d.y * t,
        z = o.z + d.z * t,
        g = Math.max(0, walkHeight(x, z));
      if (y <= g + 0.02) return [x, z];
      t += Math.max(0.04, (y - g) * 0.45);
    }
    return null;
  }
}
