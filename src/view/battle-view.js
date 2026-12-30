// Draws a running battle: actors, shots, warnings and effects. It never changes the rules.
import * as THREE from 'three';
import { ArenaStage } from './arena.js';
import { Person, Creature, PEOPLE } from './people.js';
import { Fx } from './fx.js';
import { ELEM } from './palette.js';

export class BattleView {
  constructor(kind, battle, opts = {}) {
    this.stage = opts.stage || new ArenaStage(kind, opts);
    this.b = battle;
    this.hero = new Person('naru');
    this.stage.scene.add(this.hero.mesh);
    this.fx = new Fx(this.stage.scene);
    this.foes = new Map();
    this.pops = [];
    this.t = 0;
    this.camera = new THREE.PerspectiveCamera(36, opts.aspect || 1, 0.5, 200);
    this.dist = 0;
    this.last = { x: battle.player.x, z: battle.player.z };
    this.focus = new THREE.Vector3(0, 0.8, 0);
    this.heading = Math.PI;
    this.tilt = 0.72;
    this.near = 1;
    this.swing = 0;
  }
  /** Call once per rules tick, right after stepBattle. */
  tick() {
    const b = this.b,
      fx = this.fx,
      p = b.player;
    for (const e of b.events) {
      if (e.k === 'cast') {
        if (e.who === 'player') {
          this.hero.play('cast', 0.34);
          fx.cast(e.elem, e.x, 0.6, e.z);
        } else {
          const f = this.foes.get(e.who);
          if (f && f.play) f.play('cast', 0.3);
          fx.light(e.x, 1, e.z, ELEM[e.elem], 14);
        }
      } else if (e.k === 'hit') {
        const o = this.foes.get(e.id),
          h = o && o.kind === 'mearibawi' ? 1.1 : 0.6;
        fx.hit(e.elem, e.x, h, e.z, e.mult > 1);
        const busy = this.pops.filter((q) => q.t < 0.8 && !q.small && Math.hypot(q.x - e.x, q.z - e.z) < 1.6).length;
        this.pops.push({
          t: 0,
          x: e.x + [0, 1.15, -1.15, 0][busy % 4],
          y: h + 0.9 + (busy ? 0.45 : 0),
          z: e.z,
          text: String(e.dmg),
          tag: e.mult > 1 ? '효과 굉장!' : e.mult < 0.7 ? '버텼다' : '',
          big: e.mult > 1,
          crit: e.crit,
          color: ELEM[e.elem],
        });
      } else if (e.k === 'burn')
        this.pops.push({ t: 0, x: e.x + 0.3, y: 1.1, z: e.z, text: String(e.dmg), small: true, color: ELEM.ember });
      else if (e.k === 'ouch') {
        this.hero.hurt = 1;
        fx.shake = 0.14;
        fx.light(e.x, 1, e.z, '#ff5a4a', 20);
        this.pops.push({ t: 0, x: e.x, y: 1.5, z: e.z, text: `-${e.dmg}`, color: '#ff6b5e' });
      } else if (e.k === 'heal') {
        if (e.n > 3)
          this.pops.push({ t: 0, x: e.x - 0.3, y: 1.4, z: e.z, text: `+${e.n}`, small: true, color: '#b7f07a' });
        fx.heal(e.x, 0.3, e.z);
      } else if (e.k === 'down') {
        const o = this.foes.get(e.id);
        fx.down(e.elem, e.x, 0.6, e.z, e.kind === 'mearibawi' ? 2 : 1);
        if (o) {
          if (o.play) {
            o.play('fall', 0.7);
            o.fallen = true;
          } else {
            this.stage.scene.remove(o.mesh);
            this.foes.delete(e.id);
          }
        }
      } else if (e.k === 'slam') {
        fx.shake = 0.26;
        for (let i = 0; i < 3; i++)
          fx.add({
            shape: 'ring',
            x: e.x,
            y: 0.1 + i * 0.06,
            z: e.z,
            t: -i * 0.06,
            life: 0.5,
            s0: 1,
            s1: e.r * 2.1,
            ease: true,
            color: ELEM[e.elem],
            k: 2,
          });
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * 6.283;
          fx.add({
            shape: 'rock',
            x: e.x + Math.cos(a) * 1.4,
            y: 0.1,
            z: e.z + Math.sin(a) * 1.4,
            vx: Math.cos(a) * 2.6,
            vz: Math.sin(a) * 2.6,
            vy: 3,
            g: 10,
            floor: 0.05,
            life: 0.7,
            s0: 0.3,
            s1: 0.04,
            spin: 5,
            color: '#a898c4',
            k: 0.9,
          });
        }
      } else if (e.k === 'roll') {
        this.hero.play('roll', 0.36);
        fx.dust(e.x, 0, e.z, 7);
      } else if (e.k === 'hop') fx.dust(e.x, 0, e.z, 5);
      else if (e.k === 'shift') {
        fx.hit(e.elem, e.x, 1, e.z, true);
      } else if (e.k === 'pop')
        fx.add({ shape: 'ball', x: e.x, y: 0.6, z: e.z, life: 0.16, s0: 0.3, s1: 0.7, color: ELEM[e.elem], k: 1.6 });
      else if (e.k === 'over') this.hero.play(e.result === 'win' ? 'cheer' : 'fall', e.result === 'win' ? 3 : 0.8);
    }
    for (const s of b.shots) s.py = 0.62;
    this.dist += Math.hypot(p.x - this.last.x, p.z - this.last.z);
    this.last = { x: p.x, z: p.z };
  }
  frame(dt) {
    const b = this.b,
      p = b.player,
      fx = this.fx;
    this.t += dt;
    fx.begin();
    const want = Math.atan2(p.fx, p.fz);
    let d = want - this.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.heading += d * Math.min(1, dt * 16);
    this.hero.hurt = Math.max(0, (this.hero.hurt || 0) - dt * 4);
    this.hero.update(dt, {
      x: p.x,
      y: 0,
      z: p.z,
      heading: this.heading,
      moving: p.moving && !b.over,
      dist: this.dist,
      hurt: this.hero.hurt,
    });
    this.hero.mesh.visible = !(p.hurt > 0 && p.hurt % 6 < 2 && !b.over);
    if (p.stance) fx.put('disc', p.x, 0.05, p.z, 0.62, 1, 0.62, ELEM[p.stance], 0.9 + 0.2 * Math.sin(this.t * 6));
    for (const f of b.foes) {
      let o = this.foes.get(f.id);
      if (!o) {
        o = PEOPLE.includes(f.kind) ? new Person(f.kind) : new Creature(f.kind);
        this.foes.set(f.id, o);
        this.stage.scene.add(o.mesh);
        o.dist = 0;
        o.lx = f.x;
        o.lz = f.z;
        for (let i = 0; i < 12; i++) fx.dust(f.x, 0.1, f.z, 1);
      }
      const mv = Math.hypot(f.x - o.lx, f.z - o.lz);
      o.dist += mv;
      o.lx = f.x;
      o.lz = f.z;
      const moving = mv > 0.004;
      if (o instanceof Creature) o.update(dt, f, { moving });
      else {
        if (f.state === 'wind' && !o.act) o.play('wind', f.t / 30);
        o.update(dt, { x: f.x, y: 0, z: f.z, heading: Math.atan2(f.fx, f.fz), moving, dist: o.dist, hurt: f.hurt / 6 });
      }
      fx.put('disc', f.x, 0.045, f.z, f.r * 1.75, 1, f.r * 1.75, ELEM[f.element], 0.8);
      if (f.state === 'wind') {
        const slam = f.move === 'slam',
          r = slam ? 3 : f.r * 2.4;
        fx.put('disc', f.x, 0.06, f.z, r, 1, r, '#ff6a4a', 1.5);
        fx.put(
          'pie',
          f.x,
          0.055,
          f.z,
          r * Math.max(0.05, 1 - f.t / 24),
          1,
          r * Math.max(0.05, 1 - f.t / 24),
          '#ff6a4a',
          0.35,
        );
      }
    }
    for (const [id, o] of this.foes) if (o.fallen) o.update(dt, { x: o.lx, y: 0, z: o.lz, heading: o.mesh.rotation.y });
    for (const s of b.shots) fx.shot(s, 0.62, dt);
    fx.end(dt);
    for (const q of this.pops) q.t += dt;
    this.pops = this.pops.filter((q) => q.t < 0.95);
    return this.stage.update(dt, p.x, p.z);
  }
  /** Default battle camera: frames the hero and the closest foes, with a light shake. */
  aim(dt, aspect, snap = false) {
    const p = this.b.player,
      f = this.b.foes,
      all = [p, ...f],
      k = snap ? 1 : Math.min(1, dt * 5),
      portrait = aspect < 1,
      x0 = Math.min(...all.map((o) => o.x)),
      x1 = Math.max(...all.map((o) => o.x)),
      z = all.reduce((a, o) => a + o.z, 0) / all.length;
    this.focus.x += (((x0 + x1) / 2) * 0.92 - this.focus.x) * k;
    this.focus.z += (z * 0.6 - this.focus.z) * k;
    const c = this.camera;
    c.aspect = aspect;
    c.fov = portrait ? 40 : 32;
    c.updateProjectionMatrix();
    const s = this.fx.shake,
      t = this.t * 60;
    let span = Math.abs(p.x - this.focus.x);
    for (const o of f) span = Math.max(span, Math.abs(o.x - this.focus.x));
    const base = portrait ? 14.8 : 15,
      need = (span + 1.45) / (Math.tan((c.fov * Math.PI) / 360) * aspect) + 0.5;
    this.zoom = (this.zoom || base) + (Math.max(base * this.near, Math.min(27, need)) - (this.zoom || base)) * k;
    const dist = this.zoom,
      flat = Math.sqrt(1 - this.tilt * this.tilt) * dist;
    c.position.set(
      this.focus.x * 0.9 + Math.sin(this.swing) * flat + Math.sin(t * 1.7) * s,
      dist * this.tilt + Math.sin(t * 2.3) * s,
      this.focus.z + Math.cos(this.swing) * flat,
    );
    c.lookAt(this.focus.x, 0.6, this.focus.z + (portrait ? 0.7 : 0));
    return c.position.distanceTo(this.focus);
  }
}
