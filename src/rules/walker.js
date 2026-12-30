// Walking bodies on the grid: click-to-move paths, free movement, villager routines.
import { findPath, smoothPath, nearestWalkable, canWalk } from './path.js';
import { toCell, toWorld, walkHeight, SITES } from './world.js';

export class Walker {
  constructor(world, x, z, speed = 3.4) {
    Object.assign(this, {
      world,
      x,
      z,
      speed,
      y: walkHeight(x, z),
      vy: 0,
      air: false,
      heading: 0,
      path: [],
      moving: false,
      dist: 0,
    });
  }
  /** Plans a path; returns false when there is none. */
  goTo(x, z, exact = true) {
    const g = this.world.grid,
      a = nearestWalkable(g, ...toCell(this.x, this.z)),
      b = nearestWalkable(g, ...toCell(x, z));
    if (!a || !b) return false;
    const p = findPath(g, a[0], a[1], b[0], b[1]);
    if (!p) return false;
    this.path = smoothPath(g, p)
      .slice(1)
      .map(([i, j]) => toWorld(i, j));
    const [ci, cj] = toCell(x, z);
    if (exact && ci === b[0] && cj === b[1]) {
      if (this.path.length) this.path[this.path.length - 1] = [x, z];
      else this.path = [[x, z]];
    }
    return true;
  }
  stop() {
    this.path = [];
  }
  jump() {
    if (!this.air) {
      this.air = true;
      this.vy = 4.6;
      return true;
    }
    return false;
  }
  /** mx, mz: free movement direction (length 0..1); it cancels the planned path. */
  update(dt, mx = 0, mz = 0) {
    let vx = mx,
      vz = mz;
    const m = Math.hypot(mx, mz);
    if (m > 0.08) {
      this.path = [];
      if (m > 1) {
        vx /= m;
        vz /= m;
      }
    } else if (this.path.length) {
      const [tx, tz] = this.path[0],
        dx = tx - this.x,
        dz = tz - this.z,
        d = Math.hypot(dx, dz);
      if (d < Math.max(0.08, this.speed * dt)) {
        this.x = tx;
        this.z = tz;
        this.path.shift();
        return (this.update(0), (this.moving = this.path.length > 0), this);
      }
      vx = dx / d;
      vz = dz / d;
    } else {
      vx = 0;
      vz = 0;
    }
    this.moving = Math.hypot(vx, vz) > 0.08;
    if (this.moving) {
      const free = this.path.length > 0,
        nx = this.x + vx * this.speed * dt,
        nz = this.z + vz * this.speed * dt;
      if (free || this.open(nx, this.z)) this.x = nx;
      if (free || this.open(this.x, nz)) this.z = nz;
      const want = Math.atan2(vx, vz);
      let da = want - this.heading;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      this.heading += da * Math.min(1, dt * 11);
      this.dist += this.speed * dt * Math.min(1, Math.hypot(vx, vz));
    }
    const ground = walkHeight(this.x, this.z);
    if (this.air) {
      this.vy -= 13 * dt;
      this.y += this.vy * dt;
      if (this.y <= ground) {
        this.y = ground;
        this.air = false;
        this.vy = 0;
      }
    } else this.y += (ground - this.y) * Math.min(1, dt * 16 + (dt === 0 ? 0 : 0.05));
    return this;
  }
  open(x, z) {
    for (const [a, b] of [
      [0.2, 0],
      [-0.2, 0],
      [0, 0.2],
      [0, -0.2],
    ])
      if (!canWalk(this.world.grid, ...toCell(x + a, z + b))) return false;
    return true;
  }
  face(x, z) {
    this.heading = Math.atan2(x - this.x, z - this.z);
  }
}

/** A villager follows its route through the day: home, plaza, elsewhere, home. */
export class Villager extends Walker {
  constructor(world, id, person, index) {
    const s = SITES[person.home].door;
    super(world, s[0], s[1], 1.35 + (index % 3) * 0.12);
    Object.assign(this, { id, person, index, stop_: -1, wait: 0, talking: false });
    const g = nearestWalkable(world.grid, ...toCell(...this.spot(0)));
    [this.x, this.z] = toWorld(...g);
    this.y = walkHeight(this.x, this.z);
    this.heading = index;
  }
  spot(i) {
    // each villager stands a little apart from the others
    const r = this.person.route,
      s = SITES[r[i % r.length]],
      a = this.index * 2.4 + i,
      k = r[i % r.length] === 'plaza' ? 2.6 : 0.7;
    const c = r[i % r.length] === 'plaza' ? [s.x, s.z] : s.door;
    return [c[0] + Math.sin(a) * k, c[1] + Math.cos(a) * k];
  }
  stopFor(hour) {
    const n = this.person.route.length;
    return hour < 8 || hour >= 20 ? 0 : Math.floor((hour - 8 + this.index * 0.7) / 1.6) % n;
  }
  live(dt, hour) {
    if (this.talking) {
      this.moving = false;
      return;
    }
    const w = this.stopFor(hour);
    if (w !== this.stop_) {
      this.stop_ = w;
      this.goTo(...this.spot(w));
    }
    this.update(dt);
  }
}
