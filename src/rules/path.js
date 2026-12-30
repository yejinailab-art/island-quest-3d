// A* on a walkable grid: 8 directions, no corner cutting, then string pulling.
const SQ2 = Math.SQRT2;
const DIRS = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, SQ2],
  [1, -1, SQ2],
  [-1, 1, SQ2],
  [-1, -1, SQ2],
];

class Heap {
  constructor() {
    this.id = [];
    this.key = [];
  }
  get size() {
    return this.id.length;
  }
  push(id, key) {
    let i = this.id.length;
    this.id.push(id);
    this.key.push(key);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.key[p] <= key) break;
      this.id[i] = this.id[p];
      this.key[i] = this.key[p];
      i = p;
    }
    this.id[i] = id;
    this.key[i] = key;
  }
  pop() {
    const top = this.id[0],
      id = this.id.pop(),
      key = this.key.pop(),
      n = this.id.length;
    if (n) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= n) break;
        if (c + 1 < n && this.key[c + 1] < this.key[c]) c++;
        if (this.key[c] >= key) break;
        this.id[i] = this.id[c];
        this.key[i] = this.key[c];
        i = c;
      }
      this.id[i] = id;
      this.key[i] = key;
    }
    return top;
  }
}

export function inside(grid, x, y) {
  return x >= 0 && y >= 0 && x < grid.size && y < grid.size;
}
export function canWalk(grid, x, y) {
  return inside(grid, x, y) && grid.walk[y * grid.size + x] === 1;
}

/** Closest walkable cell to (x, y), searching outwards in rings. */
export function nearestWalkable(grid, x, y, maxRing = 12) {
  x = Math.max(0, Math.min(grid.size - 1, Math.floor(x)));
  y = Math.max(0, Math.min(grid.size - 1, Math.floor(y)));
  if (canWalk(grid, x, y)) return [x, y];
  for (let r = 1; r <= maxRing; r++) {
    let best = null,
      bd = Infinity;
    for (let j = -r; j <= r; j++)
      for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || !canWalk(grid, x + i, y + j)) continue;
        const d = i * i + j * j;
        if (d < bd) {
          bd = d;
          best = [x + i, y + j];
        }
      }
    if (best) return best;
  }
  return null;
}

/** Returns a list of [x, y] cells including both ends, or null when unreachable. */
export function findPath(grid, sx, sy, tx, ty) {
  if (!canWalk(grid, sx, sy) || !canWalk(grid, tx, ty)) return null;
  const n = grid.size,
    start = sy * n + sx,
    goal = ty * n + tx;
  const g = new Float64Array(n * n).fill(Infinity),
    from = new Int32Array(n * n).fill(-1),
    done = new Uint8Array(n * n);
  const h = (x, y) => {
    const a = Math.abs(x - tx),
      b = Math.abs(y - ty);
    return Math.max(a, b) + (SQ2 - 1) * Math.min(a, b);
  };
  const open = new Heap();
  g[start] = 0;
  open.push(start, h(sx, sy));
  while (open.size) {
    const cur = open.pop();
    if (done[cur]) continue;
    if (cur === goal) break;
    done[cur] = 1;
    const x = cur % n,
      y = (cur / n) | 0;
    for (const [dx, dy, w] of DIRS) {
      if (!canWalk(grid, x + dx, y + dy)) continue;
      if (dx && dy && !(canWalk(grid, x + dx, y) && canWalk(grid, x, y + dy))) continue;
      const k = (y + dy) * n + x + dx,
        cost = g[cur] + w * (grid.cost ? grid.cost[k] : 1);
      if (cost < g[k] - 1e-9) {
        g[k] = cost;
        from[k] = cur;
        open.push(k, cost + h(x + dx, y + dy));
      }
    }
  }
  if (g[goal] === Infinity) return null;
  const out = [];
  for (let c = goal; c !== -1; c = from[c]) out.push([c % n, (c / n) | 0]);
  return out.reverse();
}

/** True when a straight line between two cells only crosses walkable cells. */
export function clearLine(grid, ax, ay, bx, by) {
  const steps = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 4);
  for (let i = 0; i <= steps; i++) {
    const t = steps ? i / steps : 0,
      x = ax + (bx - ax) * t + 0.5,
      y = ay + (by - ay) * t + 0.5;
    for (const [ox, oy] of [
      [-0.3, -0.3],
      [0.3, -0.3],
      [-0.3, 0.3],
      [0.3, 0.3],
    ]) {
      if (!canWalk(grid, Math.floor(x + ox), Math.floor(y + oy))) return false;
    }
  }
  return true;
}

/** Drops way-points that a straight walk can skip. */
export function smoothPath(grid, path) {
  if (!path || path.length < 3) return path;
  const out = [path[0]];
  let i = 0;
  while (i < path.length - 1) {
    let j = Math.min(path.length - 1, i + 14);
    while (j > i + 1 && !clearLine(grid, ...path[i], ...path[j])) j--;
    out.push(path[j]);
    i = j;
  }
  return out;
}
