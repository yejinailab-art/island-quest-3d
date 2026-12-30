import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath, smoothPath, clearLine, canWalk, nearestWalkable } from '../src/rules/path.js';
import { buildWorld, SITES, toCell, walkHeight } from '../src/rules/world.js';
import { Walker } from '../src/rules/walker.js';

const map = (rows) => ({ size: rows.length, walk: Uint8Array.from(rows.join(''), (c) => (c === '#' ? 0 : 1)) });
const world = buildWorld();

test('A* goes around a wall and takes the shortest way', () => {
  const g = map(['.....', '.###.', '.....', '.....', '.....']),
    p = findPath(g, 2, 0, 2, 2);
  assert.deepEqual(p[0], [2, 0]);
  assert.deepEqual(p.at(-1), [2, 2]);
  assert.equal(p.length, 7);
});
test('A* never cuts a corner and reports closed rooms', () => {
  const g = map(['.#...', '#....', '.....', '.....', '.....']);
  assert.equal(findPath(g, 0, 0, 4, 4), null);
  const h = map(['.#.', '...', '...']),
    p = findPath(h, 0, 0, 2, 0);
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0],
      dy = p[i][1] - p[i - 1][1];
    if (dx && dy) assert.ok(canWalk(h, p[i][0], p[i - 1][1]) && canWalk(h, p[i - 1][0], p[i][1]));
  }
});
test('A* matches a plain Dijkstra search on the island', () => {
  const g = world.grid,
    n = g.size,
    [sx, sy] = toCell(...SITES.plaza.door),
    dist = new Float64Array(n * n).fill(Infinity),
    done = new Uint8Array(n * n);
  dist[sy * n + sx] = 0;
  for (;;) {
    let k = -1;
    for (let i = 0; i < n * n; i++) if (!done[i] && dist[i] < Infinity && (k < 0 || dist[i] < dist[k])) k = i;
    if (k < 0) break;
    done[k] = 1;
    const x = k % n,
      y = (k / n) | 0;
    for (let dy = -1; dy < 2; dy++)
      for (let dx = -1; dx < 2; dx++) {
        if (
          (!dx && !dy) ||
          !canWalk(g, x + dx, y + dy) ||
          (dx && dy && !(canWalk(g, x + dx, y) && canWalk(g, x, y + dy)))
        )
          continue;
        const m = (y + dy) * n + x + dx;
        dist[m] = Math.min(dist[m], dist[k] + Math.hypot(dx, dy) * g.cost[m]);
      }
  }
  for (const s of Object.values(SITES)) {
    const [tx, ty] = toCell(...s.door),
      p = findPath(g, sx, sy, tx, ty);
    let c = 0;
    for (let i = 1; i < p.length; i++)
      c += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]) * g.cost[p[i][1] * n + p[i][0]];
    assert.ok(Math.abs(c - dist[ty * n + tx]) < 1e-6, s.name);
  }
});
test('every place can be reached from every other place', () => {
  const doors = Object.entries(SITES).map(([id, s]) => [id, toCell(...s.door)]);
  for (const [a, p] of doors) {
    assert.ok(canWalk(world.grid, ...p), `${a} door is blocked`);
    for (const [b, q] of doors) assert.ok(findPath(world.grid, ...p, ...q), `${a} -> ${b}`);
  }
});
test('smoothed paths stay on walkable cells', () => {
  const p = findPath(world.grid, ...toCell(...SITES.pier.door), ...toCell(...SITES.cave.door)),
    s = smoothPath(world.grid, p);
  assert.ok(s.length < p.length);
  assert.deepEqual(s.at(-1), p.at(-1));
  for (let i = 1; i < s.length; i++)
    if (Math.max(Math.abs(s[i][0] - s[i - 1][0]), Math.abs(s[i][1] - s[i - 1][1])) > 1)
      assert.ok(clearLine(world.grid, ...s[i - 1], ...s[i]));
});
test('a walker arrives, keeps to the ground and lands after a jump', () => {
  const w = new Walker(world, ...SITES.pier.door);
  assert.ok(w.goTo(...SITES.lighthouse.door));
  for (let i = 0; i < 3000 && w.path.length; i++) {
    w.update(1 / 30);
    assert.ok(canWalk(world.grid, ...toCell(w.x, w.z)), `left the path at ${w.x}, ${w.z}`);
  }
  assert.ok(Math.hypot(w.x - SITES.lighthouse.door[0], w.z - SITES.lighthouse.door[1]) < 0.2);
  w.jump();
  let top = 0;
  for (let i = 0; i < 40; i++) {
    w.update(1 / 30);
    top = Math.max(top, w.y - walkHeight(w.x, w.z));
  }
  assert.ok(top > 0.5);
  assert.ok(!w.air);
});
test('free walking cannot enter water or houses', () => {
  const w = new Walker(world, ...SITES.plaza.door);
  for (const [x, z] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [0.7, 0.7],
    [-0.7, 0.7],
  ])
    for (let i = 0; i < 600; i++) {
      w.update(1 / 30, x, z);
      assert.ok(canWalk(world.grid, ...toCell(w.x, w.z)));
    }
  assert.deepEqual(nearestWalkable(world.grid, 0, 0, 3), null);
});
