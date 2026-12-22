// Finding the way over a floor, for the proving ground's walk (walk.mjs). The walk itself is
// taken by the real cabin with W held, a frame at a time; this only says where to aim next. It
// lays a grid of 10 cm over every floor the feet can stand on, joins each point to its
// neighbours where a step between them keeps to the plan's climb, and finds the shortest way
// that keeps off the floor's edges, so a walk that stops is the ship's doing and not a corner
// cut too fine.
//
// `stand(x, z, y)` says where feet coming from a floor at height `y` would stand at (x, z):
// { y, area } or null. For a room it is standAt (world/floorplan.js) with the doors open; for a
// porch, porchAt. `links` are ways of being carried that are not walked, as world/ships/check.mjs
// has them: [{ at: [x, y, z], reach, to: [x, y, z], ... }].
export const STEP = 0.1;
const LEVEL = 20;                                   // floors at one place are told apart to 5 cm
const EDGE = [3, 1.5, 0.6, 0.2];                    // what a step costs over its length, by how many grid points off an edge it ends
const CARRY = 2;                                    // metres a carry by a lift or a ladder counts as, before how far off its control the feet are

export function chart(stand, seeds, { step = STEP, links = [], keep = () => true, shun = () => false, stride = null } = {}) {
  const nodes = [];
  const grid = new Map();
  const key = (i, j, y) => `${i},${j},${Math.round(y * LEVEL)}`;
  const queue = [];
  function gridNode(i, j, at) {
    const k = key(i, j, at.y);
    let node = grid.get(k);
    if (!node) {
      node = { id: nodes.length, i, j, x: i * step, z: j * step, y: at.y, area: at.area ?? null, next: [], clear: 0, part: -1, post: false, shun: shun(i * step, j * step, at.y) };
      nodes.push(node);
      grid.set(k, node);
      queue.push(node);
    }
    return node;
  }
  const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // How far the floor runs on from a grid point along one line, a centimetre at a time, up to 30 cm.
  const runs = (node, dx, dz) => {
    let far = 0;
    while (far < 0.3 && stand(node.x + dx * (far + 0.01), node.z + dz * (far + 0.01), node.y)) far += 0.01;
    return far;
  };
  function flood() {
    while (queue.length) {
      const node = queue.pop();
      if (node.post) continue;
      const open = new Map();
      for (const [di, dj] of STEPS) {
        const x = (node.i + di) * step;
        const z = (node.j + dj) * step;
        if (!keep(x, z)) continue;
        // A step on the slant is taken only where both steps square to it can be: no corner is cut.
        if (di && dj && !(open.get(`${di},0`) && open.get(`0,${dj}`))) continue;
        const at = stand(x, z, node.y);
        if (at) {
          open.set(`${di},${dj}`, true);
          node.next.push(gridNode(node.i + di, node.j + dj, at).id);
          continue;
        }
        // Two floors that meet along a line leave the grid point on that line with no floor under
        // it, to the last bit of a number (the Ebon Hawk's medical bay door, at x = 0.8), though a
        // stride crosses it. `stride` says whether the page's own step does: then the point past it is joined.
        const [x2, z2] = [(node.i + 2 * di) * step, (node.j + 2 * dj) * step];
        const over = stride && keep(x2, z2) && stand(x2, z2, node.y) ? stride(node, x2, z2) : null;
        if (over) node.next.push(gridNode(node.i + 2 * di, node.j + 2 * dj, over).id);
      }
      node.open = open.size;
      // On a floor one or two grid points wide the place to aim at is its middle, not the
      // grid's line, which may be its very edge (the Mule's hatch landing is 10 cm deep).
      if (node.open < 8) {
        const thin = (di, dj) => {
          const [a, b] = [open.get(`${-di},${-dj}`), open.get(`${di},${dj}`)];
          if (a && b) return false;
          if (!a && !b) return true;
          const way = a ? -2 : 2;
          return !stand(node.x + way * di * step, node.z + way * dj * step, node.y);
        };
        if (thin(1, 0)) node.ax = node.x + (runs(node, 1, 0) - runs(node, -1, 0)) / 2;
        if (thin(0, 1)) node.az = node.z + (runs(node, 0, 1) - runs(node, 0, -1)) / 2;
      }
    }
  }
  // A place to start from or go to, where it is and not where the grid is: joined both ways to
  // the grid points round it that a step reaches. Null where there is no floor under it.
  function post(point, name = null) {
    const [x, y, z] = point;
    const at = stand(x, z, y);
    if (!at) return null;
    const node = { id: nodes.length, i: null, j: null, x, z, y: at.y, area: at.area ?? null, next: [], clear: 0, part: -1, post: true, name, shun: shun(x, z, at.y) };
    nodes.push(node);
    const [i0, j0] = [Math.floor(x / step), Math.floor(z / step)];
    for (const [i, j] of [[i0, j0], [i0 + 1, j0], [i0, j0 + 1], [i0 + 1, j0 + 1]]) {
      if (!keep(i * step, j * step)) continue;
      const near = stand(i * step, j * step, at.y);
      if (!near || !line(node, { x: i * step, z: j * step, y: near.y })) continue;
      const other = gridNode(i, j, near);
      node.next.push(other.id);
      other.next.push(node.id);
    }
    flood();
    return node;
  }
  // Whether a straight walk from a to b keeps a floor under the feet all the way and ends at b's height.
  function line(a, b) {
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(far / 0.05));
    let y = a.y;
    for (let k = 1; k <= n; k += 1) {
      const at = stand(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, y);
      if (!at) return false;
      y = at.y;
    }
    return Math.abs(y - b.y) < 0.02;
  }

  const posts = seeds.map((seed) => post(seed.at, seed.name ?? null));
  const ways = links.map((link) => ({ link, to: post(link.to), from: null }));
  flood();

  // How far each grid point is from an edge of its floor, in grid points, up to 4.
  const rim = nodes.filter((node) => !node.post && node.open < 8);
  for (const node of nodes) node.clear = node.post || node.open < 8 ? 0 : -1;
  for (let ring = rim, far = 1; ring.length && far <= 4; far += 1) {
    const next = [];
    for (const node of ring) {
      for (const id of node.next) {
        const other = nodes[id];
        if (other.clear !== -1 || other.post) continue;
        other.clear = far;
        next.push(other);
      }
    }
    ring = next;
  }
  for (const node of nodes) if (node.clear === -1) node.clear = 4;
  for (const node of nodes) if (node.post) node.clear = Math.max(0, ...node.next.map((id) => nodes[id].clear));

  // The pieces of floor that are walked from one another.
  let parts = 0;
  for (const first of nodes) {
    if (first.part !== -1) continue;
    const stack = [first];
    first.part = parts;
    while (stack.length) {
      const node = stack.pop();
      for (const id of node.next) {
        if (nodes[id].part !== -1) continue;
        nodes[id].part = parts;
        stack.push(nodes[id]);
      }
    }
    parts += 1;
  }

  // Where a carry can be taken from: the floors within its reach, and not far under it.
  for (const way of ways) {
    const { at, reach = 1 } = way.link;
    way.from = new Set(nodes.filter((node) => Math.hypot(node.x - at[0], node.z - at[2]) <= reach && node.y <= at[1] + 0.5 && node.y >= at[1] - 2.6).map((node) => node.id));
  }

  function nodeAt(x, z, y, within = 2) {
    let best = null;
    const [ci, cj] = [Math.round(x / step), Math.round(z / step)];
    for (let di = -within; di <= within; di += 1) {
      for (let dj = -within; dj <= within; dj += 1) {
        for (let level = -3; level <= 3; level += 1) {
          const node = grid.get(`${ci + di},${cj + dj},${Math.round(y * LEVEL) + level}`);
          if (!node) continue;
          const far = Math.hypot(node.x - x, node.z - z) + Math.abs(node.y - y);
          if (!best || far < best.far) best = { node, far };
        }
      }
    }
    return best?.node ?? null;
  }

  // The cheapest way from `from` to the nearest of `goals` (ids), as steps [{ node, by }], `by`
  // the carry taken to get there or null for a walk. Null when none can be reached.
  function route(from, goals, { carried = true } = {}) {
    const want = new Set(goals);
    const cost = new Map([[from.id, 0]]);
    const came = new Map();
    const heap = [[0, from.id]];
    const pop = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let at = 0; ;) {
          const [l, r] = [at * 2 + 1, at * 2 + 2];
          let least = at;
          if (l < heap.length && heap[l][0] < heap[least][0]) least = l;
          if (r < heap.length && heap[r][0] < heap[least][0]) least = r;
          if (least === at) break;
          [heap[at], heap[least]] = [heap[least], heap[at]];
          at = least;
        }
      }
      return top;
    };
    const push = (entry) => {
      heap.push(entry);
      for (let at = heap.length - 1; at > 0;) {
        const up = (at - 1) >> 1;
        if (heap[up][0] <= heap[at][0]) break;
        [heap[at], heap[up]] = [heap[up], heap[at]];
        at = up;
      }
    };
    const reach = (id, total, via, by) => {
      if (total >= (cost.get(id) ?? Infinity)) return;
      cost.set(id, total);
      came.set(id, { via, by });
      push([total, id]);
    };
    while (heap.length) {
      const [spent, id] = pop();
      if (spent > (cost.get(id) ?? Infinity)) continue;
      if (want.has(id)) {
        const steps = [];
        for (let at = id; at !== from.id;) {
          const { via, by } = came.get(at);
          steps.push({ node: nodes[at], by });
          at = via;
        }
        return steps.reverse();
      }
      const node = nodes[id];
      for (const next of node.next) {
        const other = nodes[next];
        if (other.shun && !want.has(next)) continue;   // a place walks keep out of, unless it is where this one goes
        reach(next, spent + Math.hypot(other.x - node.x, other.z - node.z) * (1 + (EDGE[other.clear] ?? 0)), id, null);
      }
      if (!carried) continue;
      for (const way of ways) {
        if (!way.to || !way.from.has(id)) continue;
        reach(way.to.id, spent + CARRY + 3 * Math.hypot(node.x - way.link.at[0], node.z - way.link.at[2]), id, way.link);
      }
    }
    return null;
  }

  // A walked run of steps as the few places to aim at: each as far along a level floor as a
  // straight walk from the last keeps a charted floor under the feet, and as far off its edges
  // as the run's two ends are. Only the chart is asked, never the plan: by the time a walk is
  // taken the ship's own doors have moved, and the chart is of the plan as it was written.
  function aims(from, steps) {
    const points = [from, ...steps.map((entry) => entry.node)];
    const out = [];
    for (let at = 0; at < points.length - 1;) {
      let far = at + 1;
      let level = at + 1;
      while (level < points.length - 1 && level < at + 80 && Math.abs(points[level + 1].y - points[at].y) < 0.02 && Math.abs(points[level].y - points[at].y) < 0.02) level += 1;
      for (let next = level; next > at + 1; next -= 1) {
        const need = Math.min(2, points[at].clear, points[next].clear);
        let clear = true;
        for (let k = at + 1; k < next && clear; k += 1) clear = points[k].clear >= need;
        if (clear && off(points[at], points[next], need)) {
          far = next;
          break;
        }
      }
      out.push(points[far]);
      at = far;
    }
    return out;
  }
  // Whether a straight walk keeps a charted floor under the feet, `need` grid points off every edge.
  function off(a, b, need) {
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil((2 * far) / step));
    for (let k = 1; k < n; k += 1) {
      const near = nodeAt(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n, a.y, 0);
      if (!near || near.shun || near.clear < need || Math.abs(near.y - a.y) > 0.02) return false;
    }
    return true;
  }

  return { nodes, posts, ways, parts, nodeAt, route, aims, line, post };
}
