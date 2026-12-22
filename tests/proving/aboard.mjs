// The walk no script had to be written for: the owner led through every room of a ship by its floor
// plan, on the page's own keys. It runs in the page (tour.mjs sends it there as text), with the
// clock held, so it uses nothing from outside itself but the page's own modules.
//
// It finds its way as the contract check does, over the plan's floors and the lifts and ladders
// that join them (Dijkstra on a grid, keeping off the edges), and then walks it: the head turned at
// a point a little ahead on the way, W held, the page's own walking, doors, sills and stairs doing
// the rest. Nothing is placed unless a leg has already failed.
//
// Every stride is looked at: what is drawn under the feet against the plan's floor, and what the
// eye and the chest pass through on the way.
export function aboard({ ship, eyes = true }) {
  const { voyage } = window.herdrWorld;
  const clock = window.__steady;
  const canvas = document.getElementById('view');
  const SOLE = 0.5;                                 // metres over the plan's floor that the look down begins, and as far below that it ends
  const AHEAD = 0.55;                               // metres along the way that the head is turned at
  const STRIDE = 0.1;                               // metres a frame's walk goes, at most
  const report = () => voyage.report().cabin;
  const drive = voyage.drive();
  const { feet } = drive;
  const round = (v, n = 2) => +(+v).toFixed(n);
  const here = () => [round(feet.x), round(feet.y), round(feet.z)];
  let plan;
  let spec;
  let kit;                                          // floorplan.js
  let THREE;
  let links = [];
  let relink = () => {};                            // the lifts and ladders where they are now: some move (a giant's hand)
  let step = 0.1;                                   // metres between the places a way is looked for over; wider in a ship of great rooms
  const strides = { walked: 0, frames: 0, looked: 0, off: [], through: new Map(), below: null };

  // ---- the page, a frame at a time ----
  const key = (type, code) => canvas.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'KeyW' ? 'w' : code === 'KeyF' ? 'f' : code, bubbles: true }));
  const press = async (code) => { key('keydown', code); await clock.frame(false); key('keyup', code); };
  // Frames drawn until test() is true, for at most `seconds` of the page's time.
  async function until(test, seconds) {
    for (let n = Math.ceil(seconds * 60); n >= 0; n -= 1) {
      if (test()) return true;
      await clock.frame(false);
    }
    return false;
  }
  const rest = (seconds) => until(() => false, seconds);

  // ---- what is drawn round the feet ----
  const seen = (object) => { for (let at = object; at; at = at.parent) if (!at.visible) return false; return true; };
  const faint = (object) => [object.material].flat().every((m) => m.visible === false || m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.35) || m.colorWrite === false);
  let solid = { at: -1, list: [] };
  // The meshes of the room on show, gathered again every half second as doors move and zones come and go.
  function meshes() {
    if (solid.at >= 0 && clock.frames() - solid.at < 30 && solid.zone === report().zone) return solid.list;
    const list = [];
    const walk = (object) => {
      if (!object.visible) return;
      if (object.isMesh && !object.isSkinnedMesh && !object.userData.outside && !faint(object)) list.push(object);
      for (const child of object.children) walk(child);
    };
    if (voyage.scene()) walk(voyage.scene());
    solid = { at: clock.frames(), zone: report().zone, list };
    return list;
  }
  const nameOf = (object) => { for (let at = object; at; at = at.parent) if (at.name) return at.name; return 'unnamed'; };
  let ray = null;
  function strike(from, to) {
    const way = new THREE.Vector3().subVectors(to, from);
    const far = way.length();
    if (far < 1e-6) return null;
    ray.set(from, way.divideScalar(far));
    ray.far = far;
    return ray.intersectObjects(meshes(), false)[0] ?? null;
  }
  // The hull as it stands in the hangar, seen from the room through the open doorway: its own floors
  // (a sill, a ramp) are the ones underfoot there.
  let craft = null;
  const hullAt = ([x, y, z]) => {
    if (!craft) window.herdrWorld.scene.traverse((object) => { if (!craft && object.userData.spec?.id === ship && object.userData.hull) craft = object; });
    return craft ? craft.localToWorld(new THREE.Vector3(...kit.hullMap(plan).toShip([x, y, z]))) : null;
  };
  // The drawn floor under the feet: how far it is over (or under) the plan's, null where none is drawn.
  function floorUnder() {
    let best = null;
    const near = (hit, y) => { if (hit && (best === null || Math.abs(y) < Math.abs(best))) best = round(y, 3); };
    ray.set(new THREE.Vector3(feet.x, feet.y + SOLE, feet.z), new THREE.Vector3(0, -1, 0));
    ray.far = 2 * SOLE;
    for (const hit of ray.intersectObjects(meshes(), false)) near(hit, hit.point.y - feet.y);
    if ((best === null || Math.abs(best) > 0.05) && (plan.threshold || plan.hull)) {
      const from = hullAt([feet.x, feet.y + SOLE, feet.z]);
      const to = hullAt([feet.x, feet.y - SOLE, feet.z]);
      if (from) {
        const far = from.distanceTo(to);
        ray.set(from, to.clone().sub(from).normalize());
        ray.far = far;
        const list = [];
        craft.userData.hull.traverse((object) => { if (object.isMesh && !faint(object)) list.push(object); });
        for (const hit of ray.intersectObjects(list, false)) near(hit, SOLE - (hit.distance / far) * 2 * SOLE);
      }
    }
    return best;
  }
  // As floor.mjs allows: the end of a tread, with the floor in its place a hand's breadth off, and a
  // stair the plan walks as a slope, off by up to a riser.
  function allowed(off) {
    const { x, y, z } = feet;
    const beside = [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].map(([dx, dz]) => kit.standAt(plan, x + dx, z + dz, y, open()));
    if (off !== null && Math.abs(off) <= 0.18 && beside.some((at) => at && Math.abs(at.y - y) > 0.025)) return true;
    try {
      return [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]].some(([dx, dz]) => {
        Object.assign(feet, { x: x + dx, z: z + dz });
        const near = floorUnder();
        return near !== null && Math.abs(near) <= 0.05;
      });
    } finally {
      Object.assign(feet, { x, z });
    }
  }
  let last = null;
  let walked = null;                                // where the eye and the chest were last looked along from, 20 cm back at most
  let trail = [];                                   // and every stride since
  let since = 0;
  function look() {
    strides.frames += 1;
    if (!eyes) return;
    if (report().where !== 'room') { last = null; walked = null; return; }
    if (!last) walked = null;
    // The eye where the camera has it: by the doorway of a room grown from its hull it stands lower or higher.
    const now = { x: feet.x, y: feet.y, z: feet.z, eye: window.herdrWorld.camera.position.y };
    if (last) {
      const moved = Math.hypot(now.x - last.x, now.z - last.z);
      if (moved > 1e-4 && moved < 0.5) {
        strides.walked += moved;
        if (!walked) { walked = last; trail = [last]; }
        trail.push(now);
        const reached = Math.hypot(now.x - walked.x, now.z - walked.z) >= 0.2;
        for (const part of reached ? ['eye', 'chest'] : []) {
          // Looked along in one go, and stride by stride where that meets something: a corner turned
          // or a stair's edge come over is not cut across.
          const high = (at) => new THREE.Vector3(at.x, part === 'eye' ? at.eye : at.y + 1.15, at.z);
          let hit = strike(high(walked), high(now));
          for (let n = 1; hit; n += 1) {
            if (n === trail.length) { hit = null; break; }
            const met = strike(high(trail[n - 1]), high(trail[n]));
            if (met) { hit = met; break; }
          }
          if (!hit) continue;
          const id = `${part} ${nameOf(hit.object)}`;
          if (!strides.through.has(id)) strides.through.set(id, here());
        }
        if (reached) { walked = now; trail = [now]; }
        since += moved;
        if (since >= 0.25) {
          since = 0;
          strides.looked += 1;
          const off = floorUnder();
          if ((off === null || Math.abs(off) > 0.05) && !allowed(off)) strides.off.push([...here(), off]);
        }
      }
    }
    last = now;
  }

  // ---- the way ----
  const open = () => (plan.sideEntry ? (door) => (door === 'side' ? false : drive.ajar > 0.6) : drive.ajar > 0.6);
  const inDoorway = (x, z, y) => plan.doorways.find((d) => Math.abs(y - d.at[1]) < 1 && Math.hypot(x - d.at[0], z - d.at[2]) <= Math.max(0.7, d.span[0] / 2 + 0.3));
  // Past the ship's own doorway: a stride there is a step outside.
  const abroad = (x, z, y) => {
    const { threshold } = plan;
    if (!threshold) return false;
    const { out, across } = kit.doorwayOf(threshold.room, (threshold.out ?? 0) + (threshold.turn ?? 0), x, z);
    return out > 0 && out < 1.5 && Math.abs(across) < kit.walkedHalf(threshold) * (threshold.scale ?? 1) + 0.05 && Math.abs(y - threshold.room[1]) < 1;
  };
  // Where the feet would stand at a place, a shut leaf left out: many doors come open only for
  // whoever walks up to them, and a way over the plan goes through them all. A leaf is a block the
  // ship shuts and opens by its `low`, from minus infinity to infinity.
  function passable(x, z, y, doors) {
    if (abroad(x, z, y)) return null;
    const at = kit.standAt(plan, x, z, y, doors);
    if (at) return at;
    const near = kit.floorsAt(plan, x, z, doors).filter((floor) => Math.abs(floor.y - y) <= plan.climb + 1e-6).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0];
    if (!near) return null;
    const stops = (near.area.blocks ?? []).filter((block) => near.y >= (block.low ?? -Infinity) && near.y <= (block.high ?? Infinity) && kit.within(block, x, z));
    return stops.length && stops.every((block) => block.low === -Infinity) ? { y: near.y, leaf: stops[0].at } : null;
  }
  // The way from the feet to the first of `goals` ([{ id, at }]) that can be got to, by floors walked
  // and links taken: { goal, legs: [{ points } | { link }] }, or null.
  function route(goals, grid) {
    relink();
    const doors = open();
    // Off the round numbers, which plans end their floors on: two floors that meet at 0.8 would
    // else look apart there.
    const X = (i) => i * grid + 0.0137;
    const Z = (j) => j * grid + 0.0113;
    const landed = new Map();
    const land = (i, j, y) => {
      const k = `${i},${j},${y}`;
      if (!landed.has(k)) landed.set(k, passable(X(i), Z(j), y, doors));
      return landed.get(k);
    };
    const thin = plan.areas.flatMap((area) => area.blocks ?? []).flatMap((block) => {
      if (block.points) {
        const [xs, zs] = [0, 1].map((n) => block.points.map((p) => p[n]));
        const [w, d] = [Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)];
        return [{ at: [Math.min(...xs) + w / 2, Math.min(...zs) + d / 2], r: Math.hypot(w, d) / 2 }];
      }
      if (block.half) return Math.min(...block.half) < grid ? [{ at: block.at, r: Math.hypot(...block.half) }] : [];
      return (block.r ?? block.r1) < grid || block.r1 ? [{ at: block.at, r: block.r ?? block.r1 }] : [];
    });
    const nodes = new Map();
    const heap = [];
    const push = (node) => {
      heap.push(node);
      for (let i = heap.length - 1; i > 0;) {
        const up = (i - 1) >> 1;
        if (heap[up].cost <= heap[i].cost) break;
        [heap[up], heap[i]] = [heap[i], heap[up]];
        i = up;
      }
    };
    const pop = () => {
      const top = heap[0];
      const end = heap.pop();
      if (heap.length) {
        heap[0] = end;
        for (let i = 0; ;) {
          let least = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c].cost < heap[least].cost) least = c;
          if (least === i) break;
          [heap[least], heap[i]] = [heap[i], heap[least]];
          i = least;
        }
      }
      return top;
    };
    const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    const add = (i, j, y, cost, from, link = null) => {
      const k = `${i},${j},${Math.round(y * 4)}`;
      const kept = nodes.get(k);
      if (kept && kept.cost <= cost) return;
      const node = { i, j, y, cost, from, link, k };
      nodes.set(k, node);
      push(node);
    };
    // Set down at a point that is not on the grid: the nearest grid places its feet can step to.
    const enter = (x, y, z, cost, from, link) => {
      const [ci, cj] = [Math.round(x / grid), Math.round(z / grid)];
      for (let r = 0; r <= 2; r += 1) {
        let found = false;
        for (let i = ci - r; i <= ci + r; i += 1) for (let j = cj - r; j <= cj + r; j += 1) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
          const at = land(i, j, y);
          if (!at) continue;
          found = true;
          add(i, j, at.y, cost + Math.hypot(X(i) - x, Z(j) - z), from, link);
        }
        if (found) return;
      }
    };
    enter(feet.x, feet.y, feet.z, 0, null, null);
    let got = null;
    const linkFrom = new Map(links.map((link) => [link, null]));
    for (let looks = 0; heap.length && looks < 400000; looks += 1) {
      const node = pop();
      if (nodes.get(node.k) !== node) continue;
      const [x, z] = [X(node.i), Z(node.j)];
      const goal = goals.find(({ at }) => Math.abs(at[1] - node.y) <= plan.climb + 0.01 && Math.hypot(at[0] - x, at[2] - z) <= grid * 0.75);
      if (goal) { got = { goal, node }; break; }
      let free = 0;
      const next = [];
      for (const [di, dj] of AROUND) {
        const at = land(node.i + di, node.j + dj, node.y);
        if (!at) continue;
        free += 1;
        // Half way between the two, and every 3 cm of it by a post or a leaf too thin for the grid to meet.
        const [hx, hz] = [x + (di * grid) / 2, z + (dj * grid) / 2];
        const parts = thin.some((b) => Math.hypot(b.at[0] - hx, b.at[1] - hz) < b.r + grid) ? Math.ceil((Math.hypot(di, dj) * grid) / 0.034) : 2;
        let firm = true;
        for (let n = 1; n < parts && firm; n += 1) firm = !!passable(x + (di * grid * n) / parts, z + (dj * grid * n) / parts, node.y, doors);
        if (!firm) continue;
        next.push([di, dj, at.y, at.leaf ? 1 + 6 * Math.hypot(X(node.i + di) - at.leaf[0], Z(node.j + dj) - at.leaf[1]) : 1]);   // through a shut leaf by its middle: it opens for whoever faces it
      }
      const edge = free < 8 ? 2.5 : 1;              // a place at an edge is walked only where there is no other
      for (const [di, dj, y, leaf] of next) add(node.i + di, node.j + dj, y, node.cost + Math.hypot(di, dj) * grid * edge * leaf, node);
      for (const link of links) {
        const far = Math.hypot(link.at[0] - x, link.at[2] - z);
        if (far > link.reach || node.y > link.at[1] + 0.5 || node.y < link.at[1] - 2.6) continue;
        // Nearer is better: what is worked from two metres off may be hidden from three.
        const cost = node.cost + 4 + far + (Math.hypot(far, link.at[1] - node.y - (plan.eye ?? 1.7)) > 3 ? 6 : 0);
        if (linkFrom.get(link) !== null && linkFrom.get(link) <= cost) continue;
        linkFrom.set(link, cost);
        enter(link.to[0], link.to[1], link.to[2], cost, node, link);
      }
    }
    if (!got) return null;
    const legs = [];
    let points = [];
    for (let node = got.node; node; node = node.from) {
      points.unshift([X(node.i), node.y, Z(node.j)]);
      if (node.link) {
        legs.unshift({ link: node.link }, { points });
        points = [];
      }
    }
    legs.unshift({ points });
    for (const leg of legs) if (leg.points) leg.points = leg.points.map(centred);
    return { goal: got.goal, legs };
  }

  // Doorways of the plan are come up to and waited at, for whatever swings or slides in them.
  const waited = new Map();
  const doorwayNear = () => plan.doorways.find((d) => Math.hypot(d.at[0] - feet.x, d.at[2] - feet.z) < 1.3 && Math.abs(d.at[1] - feet.y) < 1.5 && !(strides.frames - (waited.get(d.id) ?? -1e9) < 600));
  // A place of the way moved to the middle of a strip too narrow to be walked at its edge.
  function centred([x, y, z]) {
    const doors = open();
    const free = (dx, dz) => {
      let far = 0;
      while (far < 0.15 && kit.standAt(plan, x + dx * (far + 0.01), z + dz * (far + 0.01), y, doors)) far += 0.01;
      return far;
    };
    if (!kit.standAt(plan, x, z, y, doors)) return [x, y, z];
    const at = [x + (free(1, 0) - free(-1, 0)) / 2, y, z + (free(0, 1) - free(0, -1)) / 2];
    return abroad(at[0], at[2], y) || !kit.standAt(plan, at[0], at[2], y, doors) ? [x, y, z] : at;
  }
  // Whether the straight line from the feet to a point is floor all the way.
  function clear(to, beside = 0) {
    const doors = open();
    const far = Math.hypot(to[0] - feet.x, to[2] - feet.z);
    let y = feet.y;
    const inside = report().where === 'room' && !abroad(feet.x, feet.z, y);
    if (inside && abroad(to[0], to[2], to[1])) return false;
    for (let s = 0.05; s < far; s += 0.05) {
      const at = kit.standAt(plan, feet.x + ((to[0] - feet.x) * s) / far, feet.z + ((to[2] - feet.z) * s) / far, y, doors);
      if (!at || (inside && abroad(feet.x + ((to[0] - feet.x) * s) / far, feet.z + ((to[2] - feet.z) * s) / far, y))) return false;
      y = at.y;
      // With a hand's breadth on either side, a corner is gone round and not aimed through.
      const [across, along] = [((to[2] - feet.z) * beside) / far, ((to[0] - feet.x) * beside) / far];
      if (beside && [1, -1].some((side) => !kit.standAt(plan, feet.x + along * (s / beside) + side * across, feet.z + across * (s / beside) - side * along, y, doors))) return false;
    }
    return true;
  }
  // A way off a spot the feet cannot leave by the straight line (a corner, a strip narrower than a
  // stride): of the headings with floor for a hand's breadth, the one that brings them nearest.
  function aside(to, turn) {
    const ways = [];
    for (let n = 0; n < 24; n += 1) {
      const a = (n / 24) * Math.PI * 2;
      const at = [feet.x + 0.16 * Math.sin(a), feet.y, feet.z + 0.16 * Math.cos(a)];
      if (clear(at)) ways.push([Math.hypot(to[0] - at[0], to[2] - at[2]), at]);
    }
    ways.sort((a, b) => a[0] - b[0]);
    return ways[Math.min(turn, ways.length - 1)]?.[1] ?? null;
  }
  // The control that opens a doorway worked by hand: the nearest that does nothing but move.
  const handled = new Set();
  const unpointed = new Set();
  function handleOf(doorway) {
    let best = null;
    for (const control of spec.interior.controls) {
      if (control.act && control.act !== 'doors') continue;
      const part = voyage.scene().getObjectByName(control.part);
      if (!part) continue;
      const at = part.getWorldPosition(new THREE.Vector3());
      const far = Math.hypot(at.x - doorway.at[0], at.z - doorway.at[2]);
      if (far < 1.8 && Math.abs(at.y - doorway.at[1] - 1) < 1.6 && !(best?.far < far)) best = { id: control.id, far };
    }
    return best?.id ?? null;
  }
  // Walk the points with W held. True when the last is reached.
  async function follow(points, tol = 0.16) {
    let k = 0;
    let idle = 0;                                   // frames since the feet last got further along
    let turn = 0;                                   // how often the feet have stuck on this way
    let off = null;                                 // { at, left }: a step aside under way
    let down = false;
    const end = points[points.length - 1];
    const hold = (on) => { if (on !== down) { key(on ? 'keydown' : 'keyup', 'KeyW'); down = on; } };
    const far = (at) => Math.hypot(at[0] - feet.x, at[2] - feet.z);
    try {
      for (let n = 0; n < 1800 + 12 * points.length; n += 1) {
        if (far(end) < tol && Math.abs(end[1] - feet.y) < 0.6) return true;
        const door = doorwayNear();
        if (door) {
          waited.set(door.id, strides.frames);
          hold(false);
          for (let w = 0; w < 75; w += 1) { await clock.frame(false); look(); }
        }
        // The nearest of the next few points is where the feet are on the way; the head is turned at
        // the furthest one ahead that floor runs straight to.
        const from = k;
        for (let i = k, best = far(points[k]); i < Math.min(points.length, k + 14); i += 1) if (Math.abs(points[i][1] - feet.y) < 0.8 && far(points[i]) < best) { best = far(points[i]); k = i; }
        let to = null;
        if (off) {
          to = off.at;
          off.left -= 1;
          if (off.left <= 0 || far(to) < STRIDE / 2) off = null;
        } else {
          for (let i = Math.min(points.length - 1, k + 14); i > k && !to; i -= 1) if ((far(points[i]) < AHEAD || i === k + 1) && (far(points[i]) > STRIDE || i === points.length - 1) && clear(points[i], 0.03)) to = points[i];
          to ??= points[Math.min(points.length - 1, far(points[k]) < STRIDE ? k + 1 : k)];
        }
        feet.yaw = Math.atan2(-(to[0] - feet.x), -(to[2] - feet.z));
        feet.pitch = 0;
        hold(true);
        await clock.frame(false);
        look();
        idle = k > from ? 0 : idle + 1;
        // A leaf that comes open for nobody has a handle: the control beside it is worked, once.
        if (idle === 90) {
          const shut = inDoorway(points[Math.min(points.length - 1, k + 3)][0], points[Math.min(points.length - 1, k + 3)][2], feet.y) ?? inDoorway(feet.x, feet.z, feet.y);
          if (shut && !handled.has(shut.id)) {
            handled.add(shut.id);
            const handle = handleOf(shut);
            if (handle) {
              hold(false);
              if (!await work(handle)) unpointed.add(handle);
              await rest(1.5);
            }
          }
        }
        // Held up: by an airlock between its doors or a leaf still coming open, which is waited
        // on, or by a corner, which is stepped round. Given up on after ten seconds of neither.
        if (idle && idle % 20 === 0 && (idle > 240 || !inDoorway(...(to ? [to[0], to[2]] : [feet.x, feet.z]), feet.y))) {
          if (idle > 600) return false;
          const at = aside(points[Math.min(points.length - 1, k + 2)], turn % 6);
          turn += 1;
          if (at) off = { at, left: 3 };
        }
      }
      return false;
    } finally {
      hold(false);
      await clock.frame(false);
    }
  }

  // Work a control as the owner does: the head turned at it until the room says it is under the
  // cursor, which rests in the middle of the view, and F. From where the feet are, and if it cannot
  // be pointed at from there, from up to six places a step or two away. False when it had to be
  // worked by its name instead.
  const LOOK = 0.92;                                // how far up or down the head is turned, in radians
  const HAND = 3.3;                                 // metres a control is worked from
  function marks(part) {
    const box = new THREE.Box3().setFromObject(part);
    const at = [box.getCenter(new THREE.Vector3())];
    part.traverse((object) => {
      const position = object.isMesh && object.geometry.attributes.position;
      if (!position) return;
      const { index } = object.geometry;
      const faces = Math.floor((index?.count ?? position.count) / 3);
      for (let n = 0; n < Math.min(faces, 12); n += 1) {
        const face = Math.floor((n * faces) / Math.min(faces, 12)) * 3;
        const middle = new THREE.Vector3();
        for (let k = 0; k < 3; k += 1) middle.add(new THREE.Vector3().fromBufferAttribute(position, index ? index.getX(face + k) : face + k));
        at.push(middle.divideScalar(3).applyMatrix4(object.matrixWorld));
      }
    });
    return at.slice(0, 40);
  }
  function cursor(u, v) {
    const box = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: box.left + ((u + 1) / 2) * box.width, clientY: box.top + ((1 - v) / 2) * box.height, bubbles: true }));
  }
  let met = null;                                   // the control found in the way of the last one pointed at
  async function pointAt(id, part) {
    met = null;
    for (const at of marks(part)) {
      const { position: eye } = window.herdrWorld.camera;
      feet.yaw = Math.atan2(-(at.x - feet.x), -(at.z - feet.z));
      feet.pitch = Math.max(-LOOK, Math.min(LOOK, Math.atan2(at.y - eye.y, Math.hypot(at.x - feet.x, at.z - feet.z))));
      cursor(0, 0);
      await clock.frame(false);
      await clock.frame(false);
      if (report().pointing === id) return true;
      met ??= report().pointing;
      // Too far up or down for the head alone: the cursor is moved onto it, where it is in view.
      const spot = at.clone().project(window.herdrWorld.camera);
      if (spot.z > 1 || Math.abs(spot.x) > 0.8 || Math.abs(spot.y) > 0.8) continue;
      cursor(spot.x, spot.y);
      await clock.frame(false);
      if (report().pointing === id) return true;
    }
    cursor(0, 0);
    return false;
  }
  async function work(id) {
    const control = spec.interior.controls.find((entry) => entry.id === id);
    const part = eyes ? voyage.scene().getObjectByName(control.part) : null;
    let pointed = part ? await pointAt(id, part) : false;
    // A lid over it (a hatch over a ladder) is opened first.
    const lid = met && spec.interior.controls.find((entry) => entry.id === met && !entry.act);
    if (part && !pointed && lid && await pointAt(lid.id, voyage.scene().getObjectByName(lid.part))) {
      await press('KeyF');
      await rest((lid.seconds ?? 0.9) + 0.5);
      pointed = await pointAt(id, part);
    }
    if (part && !pointed) {
      const at = new THREE.Box3().setFromObject(part).getCenter(new THREE.Vector3());
      const high = window.herdrWorld.camera.position.y - feet.y;
      const spots = [];
      for (const r of [0.3, 0.6, 0.9, 1.3, 1.8]) {
        for (let n = 0; n < 12; n += 1) {
          const spot = [feet.x + r * Math.sin((n / 6) * Math.PI), feet.y, feet.z + r * Math.cos((n / 6) * Math.PI)];
          const flat = Math.hypot(at.x - spot[0], at.z - spot[2]);
          const tilt = Math.abs(Math.atan2(at.y - feet.y - high, flat));
          if (tilt < LOOK + 0.3 && Math.hypot(flat, at.y - feet.y - high) < HAND && clear(spot)) spots.push([tilt + r / 4, spot]);
        }
      }
      spots.sort((a, b) => a[0] - b[0]);
      for (let n = 0; n < 6 && n * Math.ceil(spots.length / 6) < spots.length && !pointed; n += 1) {
        const spot = spots[n * Math.ceil(spots.length / 6)][1];
        if (!clear(spot)) continue;
        await follow([[feet.x, feet.y, feet.z], spot]);
        pointed = await pointAt(id, part);
      }
    }
    if (pointed) await press('KeyF');
    else voyage.press(id);
    if (eyes) cursor(0, 0);
    return pointed;
  }

  // ---- what the tour is asked, one step at a time ----
  const area = (id) => plan.areas.find((entry) => entry.id === id);
  const inArea = (id) => area(id).shapes.some((shape) => {
    const y = shape.floor ? shape.floor(feet.x, feet.z) : shape.y ?? 0;
    return Number.isFinite(y) && Math.abs(y - feet.y) < 0.3 && kit.within(shape, feet.x, feet.z);
  });

  const load = window.__load ?? ((file) => import(file));   // dry.mjs has its own, for node
  return Promise.all([load('/world/floorplan.js'), load(`/world/ships/${ship}.js`), load('/storyboard/rig.js')]).then(([floorplan, file, rig]) => {
    kit = floorplan;
    spec = file.default;
    THREE = rig.THREE;
    ray = new THREE.Raycaster();
    const within = voyage.scene();
    plan = within.userData.floorplan ?? spec.interior.plan;
    const linked = () => [
      ...(plan.links ?? []).map((link) => ({ id: 'link', at: link.at, reach: link.reach ?? 1, to: link.to })),
      ...spec.interior.controls.filter((control) => control.act === 'go' && control.to?.at).map((control) => {
        const part = voyage.scene().getObjectByName(control.part);
        return { id: control.id, control: true, at: part ? part.getWorldPosition(new THREE.Vector3()).toArray() : control.to.at, reach: 3.4, to: control.to.at };
      }),
    ];
    relink = () => { links = linked(); };
    relink();
    const wide = plan.areas.flatMap((entry) => entry.shapes).reduce((sum, shape) => {
      const r = shape.r ?? shape.r1;
      if (r) return sum + Math.PI * r * r;
      if (shape.points) return sum + (Math.max(...shape.points.map((p) => p[0])) - Math.min(...shape.points.map((p) => p[0]))) * (Math.max(...shape.points.map((p) => p[1])) - Math.min(...shape.points.map((p) => p[1])));
      return sum + 4 * shape.half[0] * shape.half[1];
    }, 0);
    if (wide > 500) step = 0.2;
    window.__tour = {
      // Up from the seat a small ship is boarded into.
      async rise() {
        const busy = () => report().going || report().beaming;
        for (let k = 0; k < 4; k += 1) {
          if (!await until(() => report().sitting || busy(), 2)) break;   // nothing more to come
          await until(() => !busy(), 15);
          await rest(0.2);
          if (report().sitting && !busy()) await press('Escape');
        }
        await rest(0.3);
        return { sitting: report().sitting, at: here(), where: report().where };
      },
      // A ship beamed into: to the pad, the beam worked, out onto the porch, and back.
      async beam() {
        const out = { pad: false, out: false, in: false };
        let way = null;
        for (let n = 0; n < 4 && !way; n += 1) {
          way = route([{ id: 'pad', at: plan.pads.room.at }], 0.1);
          if (!way) await rest(2.5);
        }
        if (way) out.pad = await go(way) === null;
        const control = spec.interior.controls.find((entry) => entry.act === 'beam');
        await work(control.id);
        out.out = await until(() => report().where === 'porch' && !report().beaming, 30);
        if (!out.out) { out.why = JSON.stringify(report()); return out; }
        await rest(1);
        out.started = voyage.click?.() ?? null;
        if (!report().beaming) { feet.yaw += 0; await press('KeyF'); }
        out.in = await until(() => report().where === 'room' && !report().beaming, 30);
        await rest(0.3);
        last = null;
        await this.rise();                          // some pads carry the owner straight on to a seat
        out.back = here();
        return out;
      },
      areas: plan.areas.map((entry) => entry.id),
      strides: () => ({ metres: round(strides.walked, 1), frames: strides.frames, looked: strides.looked, off: strides.off, through: [...strides.through] }),
      unpointed,
      here: () => ({ at: here(), where: report().where, zone: report().zone, ajar: round(drive.ajar), drawn: report().drawn }),
      // The doors from inside: come up to them facing out, wait for them, walk through; then back in.
      // F is pressed only where walking up has not set them going.
      async doors() {
        const out = {};
        const { threshold } = plan;
        const map = kit.hullMap(plan);
        const bearing = (threshold.out ?? 0) + map.turn;
        const back = (d) => [threshold.room[0] - d * Math.sin(bearing), threshold.room[1], threshold.room[2] - d * Math.cos(bearing)];
        out.shut = round(drive.ajar);
        const near = [1.4, 1.0, 0.7, 0.45, 0.3, 0.2, 0.1].map(back).filter(([x, y, z]) => kit.placeAt(plan, x, z, y, false) && Math.abs(kit.placeAt(plan, x, z, y, false).y - y) < 1);
        for (const at of near) {
          const y = kit.placeAt(plan, at[0], at[2], at[1], false).y;
          const way = route([{ id: 'doors', at: [at[0], y, at[2]] }], 0.1);
          if (way && await go(way) === null) { out.from = here(); break; }
        }
        feet.yaw = bearing + Math.PI;
        feet.pitch = 0;
        if (!await until(() => drive.ajar > 0.02, 2)) await press('KeyF');
        out.opened = await until(() => drive.ajar >= 0.99, 25);
        out.ajar = round(drive.ajar);
        if (!out.opened) return out;
        // A doorway with no floor before it till it opens (a ladder's foot, a lift's plate) is come up to now.
        for (const at of out.from ? [] : [0.5, 0.3, 0.2, 0.1].map(back)) {
          const on = kit.placeAt(plan, at[0], at[2], at[1], true);
          const way = on && Math.abs(on.y - at[1]) < 1 ? route([{ id: 'doors', at: [at[0], on.y, at[2]] }], 0.1) : null;
          if (way && await go(way) === null) { out.from = here(); break; }
        }
        // Out: at the doorway's middle and on past it.
        const past = back(-0.6);
        const walkAt = async (at, test, seconds) => {
          key('keydown', 'KeyW');
          const got = await until(() => {
            if (test()) return true;
            const [x, , z] = at();
            feet.yaw = Math.atan2(-(x - feet.x), -(z - feet.z));
            look();
            return false;
          }, seconds);
          key('keyup', 'KeyW');
          await clock.frame(false);
          return got;
        };
        out.out = await walkAt(() => past, () => report().where === 'porch', 6);
        out.porch = here();
        if (!out.out) return out;
        // In: the point just inside, in the hull's coordinates, as the porch has them.
        const inside = map.toShip(back(0.8));
        out.in = await walkAt(() => inside, () => report().where === 'room', 6);
        out.back = here();
        return out;
      },
      // To the nearest room still to be walked to: { id, ok, why, at, links }.
      async next(wanted) {
        const goals = wanted.map((id) => ({ id, at: area(id).spawn.at }));
        let way = route(goals, step);
        if (!way && step > 0.1) way = route(goals, 0.1);
        for (let n = 0; n < 4 && !way; n += 1) {      // a way that is being brought (a hand, a lift) is waited for
          await rest(2.5);
          way = route(goals, 0.1);
        }
        if (!way) return { id: null, why: `no way on from ${here().join(', ')} in ${report().zone}` };
        const id = way.goal.id;
        const why = await go(way);
        return { id, ok: why === null, why, at: here(), links: way.legs.filter((leg) => leg.link).map((leg) => leg.link.id), ...(why === null ? this.stood(id) : {}) };
      },
      // The room as the feet stand in it.
      stood(id) {
        const drawn = report().drawn;
        const zone = area(id).zone ?? id;
        return { inside: inArea(id), floor: eyes ? floorUnder() : null, shown: !drawn || drawn.includes(zone) };
      },
      place: async (id) => { voyage.goTo(id); await rest(0.2); return here(); },
    };
    // A leaf still shut in front of feet that have stood there ten seconds is a door that does not open.
    function heldBy() {
      const leaf = plan.areas.flatMap((entry) => entry.blocks ?? []).find((block) => block.low === -Infinity && block.at && Math.hypot(block.at[0] - feet.x, block.at[1] - feet.z) < 1.2);
      return leaf ? `the door at ${leaf.at.map((v) => round(v)).join(', ')} does not open for feet at ${here().join(', ')}` : null;
    }
    async function go(way) {
      for (const leg of way.legs) {
        if (leg.points) {
          if (leg.points.length && !await follow(leg.points)) return heldBy() ?? `stopped at ${here().join(', ')} on the way`;
          continue;
        }
        const { link } = leg;
        if (!link.control) {
          // A link of the plan's own is a way the engine opens by itself; it is walked at.
          if (!await follow([[feet.x, feet.y, feet.z], link.to], 0.6)) return `stopped at ${here().join(', ')} at a way of the plan's own`;
          continue;
        }
        await rest(0.1);
        const pointed = await work(link.id);
        if (!await until(() => report().going, 1.5)) return `${link.id} was worked and carried nobody`;
        await until(() => !report().going, 30);
        if (report().sitting) { await press('Escape'); await rest(1); }
        if (Math.hypot(feet.x - link.to[0], feet.z - link.to[2]) > 1.5 || Math.abs(feet.y - link.to[1]) > 1) return `${link.id} set the feet down at ${here().join(', ')}`;
        if (!pointed) unpointed.add(link.id);
        await rest(0.3);
        last = null;
      }
      return null;
    }
    return window.__tour.areas;
  });
}
