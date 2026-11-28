// A ship in the hangar, watched from outside (voyage.js). Leaving, in four shots with a cut
// between each: from the plaza before its berth as it winds up and lifts; from beside its way
// out, turning to follow it as it comes past; close behind it out through the mouth; and from out
// in space ahead of it, looking back at it and the station as it steadies and jumps. Coming home:
// from just inside the mouth as it drops out of its jump, then from just ahead of it, between it
// and its berth, so it flies at the eye and settles in front of it.
//
// Each shot keeps a clear sight of the ship: nothing of the hangar (a sign, a board, its cables,
// the glass, a post, another ship) stands between the camera and the ship and the room round it
// in the frame. When the place a shot would stand in has no such sight, the shot stands in the
// nearest place round the ship that has, and the view cuts there.
import { THREE } from '../storyboard/rig.js';
import { CZ, HALL, HIGH, MOUTH } from './bowl.js';
import { clutterOf, solidOf, boundsOf } from './clutter.js';

const UP = new THREE.Vector3(0, 1, 0);
const ROOM = 0.2;                                   // share of the ship's size kept clear round it in the frame
const BACK = 0.5;                                   // the camera stands at least this share of the ship's size (and 3 m) from it
const NEAR = 1.2;                                   // metres the camera keeps off anything
// Places round the ship tried, nearest the shot's own first: turned about it (radians), drawn
// in toward it (share of the way), raised (metres).
const SWINGS = [0, 0.2, -0.2, 0.4, -0.4, 0.65, -0.65, 0.9, -0.9, 1.25, -1.25, 1.6, -1.6, 1.8, -1.8, 2, -2, 2.2, -2.2, 2.4, -2.4];
const PULLS = [1, 0.8, 0.62, 0.48, 0.38, 0.3, 0.22];
const RISES = [0, 3, 6, 10, 14, 18, 24];
const TRIES = [];
for (const rise of RISES) for (const pull of PULLS) for (const swing of SWINGS) TRIES.push({ swing, pull, rise, cost: Math.abs(swing) * 3 + (1 - pull) * 2 + rise * 0.08 });
TRIES.sort((a, b) => a.cost - b.cost);
const AHEAD = [0.1, 0.2, 0.35, 0.5, 0.7, 0.9, 1.2, 1.5, 1.9, 2.4];                 // seconds ahead a new place is to keep its sight, the ship going on as it goes

// What can stand in the way of a sight in the hangar of `plan`: all of its things but the ship
// watched (`own`, its berth), the emitters' two hairlines up to their projections, and the
// terrace rail's posts and bar above the terrace's lip (deck.js), all seen through; `aside`, nor
// its berth's question and beacon (fleet.js aside).
const RAIL_OPEN = 1.1;                              // metres of the terrace rail above its lip that are posts and a bar
export function sightField(plan, own, { aside = false } = {}) {
  const away = aside ? new Set([`projection ${own.id}`, `beacon ${own.id}`]) : new Set();
  return clutterOf(plan, { own }).filter((item) => !item.name.startsWith('emitter ') && !away.has(item.name)).map((item) => {
    if (item.name === 'terrace rail') item = { ...item, at: [item.at[0], item.at[1] - RAIL_OPEN / 2, item.at[2]], half: [item.half[0], item.half[1] - RAIL_OPEN / 2, item.half[2]] };
    const solid = solidOf(item);
    const bounds = boundsOf(solid);
    return { solid, bounds, corners: cornersOf(solid) };
  });
}
function cornersOf({ c, u, e }) {
  const out = [];
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) {
    out.push([0, 1, 2].map((k) => c[k] + a * e[0] * u[0][k] + b * e[1] * u[1][k] + d * e[2] * u[2][k]));
  }
  return out;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// The sight from `eye` of a ship (`at` its foot, `size` its box, its length along `dir`, `tipped`
// when it flies on its back with its height along the way): a pyramid from the eye to a square
// round the ship, square to the line of sight, as wide as the ship looks from there and ROOM more,
// its foot a little above the floor it stands on so the floor itself is not in the way.
export function sightOf(eye, at, size, dir = null, tipped = false) {
  const c = [at.x, at.y + (tipped ? 0 : size.y * 0.5), at.z];
  const look = sub(c, [eye.x, eye.y, eye.z]);
  const far = Math.hypot(...look);
  const f = look.map((x) => x / (far || 1));
  let side = cross(f, [0, 1, 0]);
  const l = Math.hypot(...side);
  side = l > 1e-6 ? side.map((x) => x / l) : [1, 0, 0];
  const up = cross(side, f);
  const length = tipped ? size.y : size.z;
  const tall = tipped ? Math.max(size.z, size.y) : size.y;
  const d = dir ? [dir.x, 0, dir.z] : [side[2], 0, -side[0]];
  const dl = Math.hypot(d[0], d[2]) || 1;
  const along = Math.abs((side[0] * d[0] + side[2] * d[2]) / dl);
  const half = 0.5 * (along * length + Math.sqrt(Math.max(0, 1 - along * along)) * size.x) * (1 + ROOM);
  const above = tall * (0.5 + ROOM);
  const below = tall * 0.5 - 0.4;
  const square = [[-half, -below], [half, -below], [half, above], [-half, above]].map(([a, b]) => [0, 1, 2].map((k) => c[k] + a * side[k] + b * up[k]));
  return { eye: [eye.x, eye.y, eye.z], square, far };
}

// Whether a pyramid (an eye and a square) and a box overlap: separating axes over the faces of
// both and the cross of their edges.
function overlaps(pyramid, entry) {
  const points = [pyramid.eye, ...pyramid.square];
  const box = entry.corners;
  const axes = [...entry.solid.u];
  const edges = pyramid.square.map((p, i) => sub(pyramid.square[(i + 1) % 4], p));
  const rays = pyramid.square.map((p) => sub(p, pyramid.eye));
  for (let i = 0; i < 4; i += 1) axes.push(cross(rays[i], rays[(i + 1) % 4]));
  axes.push(cross(edges[0], edges[1]));
  for (const d of [...edges.slice(0, 2), ...rays]) for (const u of entry.solid.u) axes.push(cross(d, u));
  for (const n of axes) {
    if (Math.abs(n[0]) + Math.abs(n[1]) + Math.abs(n[2]) < 1e-9) continue;
    let a0 = Infinity;
    let a1 = -Infinity;
    for (const p of points) { const s = dot(p, n); a0 = Math.min(a0, s); a1 = Math.max(a1, s); }
    let b0 = Infinity;
    let b1 = -Infinity;
    for (const p of box) { const s = dot(p, n); b0 = Math.min(b0, s); b1 = Math.max(b1, s); }
    if (a1 < b0 || b1 < a0) return false;
  }
  return true;
}

// The sight of a ship in the hangar as sorties.js tracks it (`at` where it is, if not there).
const tippedOf = (craft) => craft.upright && !['winding', 'lifting', 'landing', 'docked'].includes(craft.state);
export const sightOfCraft = (eye, craft, at = craft.at) => sightOf(eye, at, craft.size, craft.dir, tippedOf(craft));

// What stands in a sight (from sightOf), by name; and anything the eye itself is within NEAR of.
export function blocking(field, sight) {
  const pts = [sight.eye, ...sight.square];
  const lo = [0, 1, 2].map((k) => Math.min(...pts.map((p) => p[k])) - NEAR);
  const hi = [0, 1, 2].map((k) => Math.max(...pts.map((p) => p[k])) + NEAR);
  const found = [];
  for (const entry of field) {
    const o = entry.bounds;
    if (o.lo[0] > hi[0] || o.hi[0] < lo[0] || o.lo[1] > hi[1] || o.hi[1] < lo[1] || o.lo[2] > hi[2] || o.hi[2] < lo[2]) continue;
    const e = sight.eye;
    const near = o.lo[0] - NEAR <= e[0] && e[0] <= o.hi[0] + NEAR && o.lo[1] - NEAR <= e[1] && e[1] <= o.hi[1] + NEAR && o.lo[2] - NEAR <= e[2] && e[2] <= o.hi[2] + NEAR;
    if (near || overlaps(sight, entry)) found.push(entry.solid.item.name);
  }
  return found;
}

// The camera that watches a ship in the hangar. `camera` is moved and turned; `aim` is the point
// it looks at, kept between frames; `field()` gives what can stand in its way for the ship it
// watches, or null outside the hangar. frame() gives true when the view cuts to a new shot.
export function createHangarEye({ camera, aim }) {
  const wantAt = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const across = new THREE.Vector3();
  const wayOut = new THREE.Vector3();
  const sideAt = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const tried = new THREE.Vector3();
  let shot = null;
  let moved = TRIES[0];                             // where round the ship this shot stands, of TRIES
  let why = null;                                   // what the last cut was for: 'shot', 'sight' or 'lag'
  const going = new THREE.Vector3();                // how fast and which way the ship is moving
  const was = new THREE.Vector3();
  const later = new THREE.Vector3();
  const there = new THREE.Vector3();
  let seen = false;
  let share = null;                                 // how far along its way the ship is, while it flies one
  const point = new THREE.Vector3();
  const heading = new THREE.Vector3();
  let held = null;                                  // where a standing shot moved for sight stands, fixed in the hangar

  function shotOf(craft, span) {
    if (craft.state === 'winding' || craft.state === 'lifting') return 'berth';
    if (craft.state === 'charging' || craft.state === 'jumping') return craft.watchBurn === 'stern' || !craft.end || !craft.toward ? 'chase' : 'ahead';
    if (craft.state !== 'outbound') return 'home';
    if (!craft.mid || shot === 'chase') return 'chase';
    wayOut.copy(craft.end).sub(craft.home).setY(0).normalize();
    if (shot !== 'side') {
      // The side camera: beside the way out, on the hall's side of it, at about the ship's height.
      across.crossVectors(wayOut, UP).normalize();
      if (across.x * -craft.mid.x + across.z * (CZ - craft.mid.z) < 0) across.negate();
      sideAt.copy(craft.mid).setY(Math.max(1.7, craft.mid.y * 0.7 + 1.5)).addScaledVector(across, span * 1.2 + 13).addScaledVector(wayOut, -(span * 0.4 + 5));
    }
    // Past the side camera: chased the rest of the way out.
    if (lookAt.copy(craft.at).sub(sideAt).setY(0).dot(wayOut) > span * 0.6 + 5) return 'chase';
    // Watched from before its berth until it comes near the side camera, so the podium is never between.
    // Or sooner, if it comes at the plaza camera close enough to fill it.
    return shot === 'side' || craft.at.distanceTo(sideAt) < span * 1.5 + 34 || craft.at.distanceTo(camera.position) < span * 0.9 + 10 ? 'side' : 'berth';
  }

  // Where the shot stands and looks in an open hall.
  function framed(craft, span, rate) {
    across.crossVectors(craft.forward, UP).normalize();
    const stand = craft.watch ? craft.watch.clone().addScaledVector(across, 4 + span * 0.3).addScaledVector(UP, span * 0.15) : craft.home.clone().addScaledVector(craft.forward, 27 + span).addScaledVector(across, 13).addScaledVector(UP, 4);
    if (shot === 'berth') {
      wantAt.copy(stand).addScaledVector(UP, (craft.at.y - craft.home.y) * 0.6);
      lookAt.copy(craft.at).addScaledVector(UP, Math.min(6, craft.size.y * 0.45));
    } else if (shot === 'side') {
      // A camera standing on the plaza, turning to keep the ship in view as it goes by.
      wantAt.copy(sideAt);
      lookAt.copy(craft.at).addScaledVector(UP, craft.size.y * 0.2);
    } else if (shot === 'chase') {
      // Close behind and a little to one side, near enough to stay inside the hall's walls.
      rate.value = 4;
      across.crossVectors(craft.dir, UP).normalize();
      const burning = craft.watchBurn === 'stern' && (craft.state === 'charging' || craft.state === 'jumping');
      const focus = burning ? craft.end : craft.at;
      wantAt.copy(focus).addScaledVector(craft.dir, -(span * 1.1 + 11)).addScaledVector(across, span * 0.5 + 3.5).addScaledVector(UP, span * 0.2 + 3);
      lookAt.copy(focus).addScaledVector(craft.dir, burning ? 0 : span * 0.5 + 6);
      if (burning) lookAt.addScaledVector(UP, craft.size.y * 0.4);
    } else if (shot === 'ahead') {
      // Out in space ahead of it and to one side, looking back at it, the station behind; the
      // jump flashes it past.
      across.crossVectors(craft.toward, UP).normalize();
      wantAt.copy(craft.end).addScaledVector(craft.toward, span * 1.3 + 12).addScaledVector(across, span * 0.8 + 6).addScaledVector(UP, span * 0.25 + 3);
      lookAt.copy(craft.state === 'jumping' ? craft.end : craft.at);
    } else if (craft.state === 'arriving' && craft.end) {
      wantAt.copy(craft.end).addScaledVector(lookAt.copy(stand).sub(craft.end).normalize(), span * 2.5 + 25).addScaledVector(UP, span * 0.4 + 3);
      lookAt.copy(craft.at);
    } else {
      const to = lookAt.copy(stand).sub(craft.at);
      const d = to.length();
      wantAt.copy(craft.at).addScaledVector(to.divideScalar(d || 1), Math.min(d, span * 3 + 22)).addScaledVector(UP, 1.5 + span * 0.05);
      lookAt.copy(craft.at).addScaledVector(UP, Math.min(4, craft.size.y * 0.35));
    }
  }

  // The shot's place moved round the ship as `how` says.
  function placed(craft, how, out) {
    offset.copy(wantAt).sub(craft.at).applyAxisAngle(UP, how.swing).multiplyScalar(how.pull);
    return out.copy(craft.at).add(offset).addScaledVector(UP, how.rise);
  }
  // Whether a camera can stand at `p`: in the bowl under its roof, in the mouth, or out past it.
  function room(p, wall) {
    if (p.z < CZ - HALL) return true;
    if (Math.hypot(p.x, p.z - CZ) < wall - 2) return p.y > 1.2 && p.y < HIGH - 2;
    return p.z < CZ && Math.abs(p.x) < MOUTH.half - 2 && p.y > MOUTH.low + 1 && p.y < MOUTH.high - 1;
  }
  const sees = (field, p, craft, at = craft.at) => blocking(field, sightOfCraft(p, craft, at)).length === 0;
  // Whether a camera at `p` stands back from the ship (`at` where it is): never under its way, so
  // near that the hull fills the view.
  const clear = (p, craft, at = craft.at) => p.distanceTo(at) >= Math.max(craft.size.x, craft.size.y, craft.size.z) * BACK + 3;
  // How long the place `how` gives keeps its sight of the ship from here on, in steps of AHEAD
  // (-1 if it has none now): settling onto its berth or rising off it, all the way there; else
  // over the next seconds, the ship going on as it goes now. The place stands where it is
  // (`stand`), or moves with the ship as the shot frames it.
  function keeps(field, wall, craft, how, stand, roomy = true) {
    const span = Math.max(craft.size.x, craft.size.y, craft.size.z);
    const base = placed(craft, how, tried);
    if (!room(base, wall) || !sees(field, base, craft) || (roomy && !clear(base, craft))) return -1;
    const to = craft.state === 'landing' ? craft.home : craft.state === 'winding' || craft.state === 'lifting' ? craft.path?.up ?? null : null;
    let kept = 0;
    for (let k = 0; k < AHEAD.length; k += 1) {
      if (to) later.copy(craft.at).lerp(to, (k + 1) / AHEAD.length);
      else whereLater(craft, AHEAD[k], later, heading);
      let place = base;
      if (!stand) {
        const future = { ...craft, at: later, dir: to ? craft.dir : heading };
        framed(future, span, { value: 0 });
        place = placed(future, how, there);
      }
      if (!sees(field, place, craft, later) || (roomy && !clear(place, craft, later))) break;
      kept += 1;
    }
    if (!stand) framed(craft, span, { value: 0 });
    return kept;
  }
  // How far along its way the ship is (0 over its berth, 1 out in space), found near where it
  // was last; null when it is not flying its way.
  function shareOf(craft) {
    const curve = craft.path?.curve;
    if (!curve || (craft.state !== 'outbound' && craft.state !== 'inbound')) return null;
    let from = 0;
    let to = 1;
    let n = 400;
    if (share !== null) {
      from = Math.max(0, share - 0.03);
      to = Math.min(1, share + 0.03);
      n = 60;
    }
    let best = from;
    let near = Infinity;
    for (let k = 0; k <= n; k += 1) {
      const at = from + ((to - from) * k) / n;
      const d = curve.getPointAt(at, point).distanceToSquared(craft.at);
      if (d < near) {
        near = d;
        best = at;
      }
    }
    return best;
  }
  // Where the ship will be `ahead` seconds on (into `out`), and the way it will be heading (into
  // `dir`): along its way while it flies one, else going on as it goes now.
  function whereLater(craft, ahead, out, dir) {
    dir.copy(craft.dir);
    if (share === null) return out.copy(craft.at).addScaledVector(going, ahead);
    const curve = craft.path.curve;
    const length = craft.path.length ?? curve.getLength();
    const back = craft.state === 'inbound';
    const step = (going.length() * ahead) / length;
    const at = Math.min(1, Math.max(0, share + (back ? -step : step)));
    curve.getTangentAt(at, dir);
    if (back) dir.negate();
    return curve.getPointAt(at, out);
  }
  // The place round the ship that keeps its sight longest, the nearest of those first: as the
  // shot stands or moves, or for a moving shot, standing still where it is now; `roomy`, only
  // places that stand back from it all the while. Null if none has a sight of it now.
  function bestPlace(field, wall, craft, roomy) {
    const ways = standing(craft) ? [true] : [false, true];
    let best = null;
    for (const how of TRIES) {
      for (const stand of ways) {
        const kept = keeps(field, wall, craft, how, stand, roomy);
        if (kept > (best?.kept ?? -1)) best = { how, stand, kept };
        if (kept === AHEAD.length) return best;
      }
    }
    return best;
  }
  const standing = (craft) => shot === 'berth' || shot === 'side' || (shot === 'home' && (craft.state === 'arriving' || craft.state === 'landing'));

  return {
    get shot() { return shot; },
    get why() { return why; },
    reset() { shot = null; moved = TRIES[0]; held = null; seen = false; share = null; },
    // One frame of the watch. `field` is from sightField for this ship and its hangar (null
    // where nothing can be in the way), `wall` the hall's radius. Gives 'shot' when the view cuts
    // to the next shot, 'sight' when it cuts within a shot to a place with a clear sight, else null.
    frame(craft, dt, snap, field = null, wall = Infinity) {
      const span = Math.max(craft.size.x, craft.size.y, craft.size.z);
      const now = shotOf(craft, span);
      let cut = false;
      const fresh = now !== shot;
      if (fresh) {
        cut = shot !== null && !snap;
        why = 'shot';
        shot = now;
        moved = TRIES[0];
        held = null;
        snap = true;
      }
      if (seen && dt > 0) going.copy(craft.at).sub(was).divideScalar(dt);
      else going.set(0, 0, 0);
      share = shareOf(craft);
      was.copy(craft.at);
      seen = true;
      const rate = { value: 3 };
      framed(craft, span, rate);
      // In the hangar, a place inside the hall with a clear sight of the ship: the shot's own
      // while it has one, else the nearest round the ship that keeps one for the next seconds
      // (or failing that has one now), cut to; and should the camera, coming after its place,
      // lose sight on the way, a cut to the place. A place stands back from the ship where one
      // can; when the ship comes so near the shot's place that it would fill the view, a cut to
      // one that does, if there is one.
      if (field && shot !== 'ahead' && craft.at.z > CZ - HALL - 10) {
        const want = held ? tried.copy(held) : placed(craft, moved, tried);
        const sight = room(want, wall) && sees(field, want, craft);
        const close = sight && !clear(want, craft);
        if (!sight || close || (fresh && keeps(field, wall, craft, TRIES[0], standing(craft)) < AHEAD.length)) {
          const best = bestPlace(field, wall, craft, true) ?? (close ? null : bestPlace(field, wall, craft, false));
          if (best) {
            moved = best.how;
            held = best.stand && (best.how !== TRIES[0] || !standing(craft)) ? placed(craft, best.how, new THREE.Vector3()) : null;
            if (!snap) why = 'sight';
            cut ||= !snap;
            snap = true;
          }
        } else if (!snap && moved === TRIES[0] && !held && !sees(field, camera.position, craft)) {
          why = 'lag';
          cut = true;
          snap = true;
        }
        if (held) wantAt.copy(held);
        else placed(craft, moved, wantAt);
        // A place found for its sight is kept to exactly, so the camera never lags into a blocked one.
        if (moved !== TRIES[0] || held) snap = true;
      }
      camera.position.lerp(wantAt, snap ? 1 : 1 - Math.exp(-dt * rate.value));
      aim.lerp(lookAt, snap ? 1 : 1 - Math.exp(-dt * 7));
      camera.lookAt(aim);
      return cut ? (why === 'shot' ? 'shot' : 'sight') : null;
    },
  };
}
