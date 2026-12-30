// By default the gallery reflects the hall by warping its geometry (warp.js). A new camera pose
// gets a complete, multisampled reflection in the same frame. The optional probe renderer below
// reconstructs reflected rays from views of the hall and their depths.
//
// The crew gallery's one-way glass, as the plaza sees it: a dark mirror that reflects the hall
// where a true mirror would put it. The glass is one smooth curved sheet (bays.js glassLine), so
// every point of it is a mirror of its own: what it shows the eye is the hall seen from the eye's
// mirror image across the glass's tangent plane at that point, and that image moves along the
// glass as the point does. The reflection is taken here as a few probes along the glass the owner
// can see: each a picture of the hall with its depth, from the eye's mirror image across the
// glass at the probe's middle, through the stretch of glass it serves. Each pixel of the glass
// works out its own mirror image of the eye, reads the probe whose picture was taken nearest to
// it, and walks its own reflected ray through that probe's depth to what it meets. Where its ray
// passes behind something that probe could not see past, it walks the next nearest probe too,
// taken from the other side. So every point shows what a true mirror there shows for the eye where
// it is now: the walk puts each thing where it stands as the eye moves, and only what no probe
// saw is guessed.
//
// The probes are planned from the eye and the view: along the glass seen (and a margin round the
// view, so a small turn needs nothing new), as many as keep each pixel within MIRROR.spread
// metres of its probe's point, each as many pixels as it covers on the screen. They are taken
// again when the owner has moved MIRROR.move metres, when the view turns to glass no probe covers,
// and while something in the hall moves (a ship towed, sliding to a new berth, taking off), never
// on a timer: a few probes a frame into a second texture, which takes over once all are in.
//
// The gallery and its glass are in the probes (the far glass shows its own reflection, as a
// true mirror's would); the inner sheet, which faces the gallery, is not. The holograms (the
// projections over the berths, the podium's ship on show and its beams) are drawn into the
// probes with their depth, so the walk finds each where it stands and every point of the glass
// shows it where a true mirror does. From inside the gallery the glass is all but clear.
import { THREE } from '../storyboard/rig.js';
import { patchChunks, hookMaterial, ownShader, warpUniforms, lineTexture, warpTarget, finer, drawMap, splitSpots, lineDepth, hollow, WARP } from './warp.js';
import { createGather, GATHER } from './gather.js';
import { LEAN } from './lean.js';
import { LABELS } from './displays.js';
import { GRAPHICS } from './graphics.js';

const reflectionLayers = 1 | (1 << LABELS);

// three's shared chunks carry the glass's pass only when the level draws the mirror: patched, every
// program the page compiles carries its code and costs several times as long to compile.
if (GRAPHICS.mirror) patchChunks();

export const MIRROR = {
  on: GRAPHICS.mirror,                              // whether the glass reflects the hall at all (the level's mirror); checks may set it
  atlas: 2048,                                      // pixels across the texture the probes are kept in
  pad: 4,                                           // pixels of margin round each probe in it
  most: 1024,                                       // pixels, at most, across one probe
  warp: true,                                       // the glass drawn from one picture of the hall moved into it (warp.js), taken
  warpEvery: 2,                                     // every this many frames while the hall moves under a stationary eye, and
  warpIdle: 4,                                      // every this many while it is still (for what moves in the hall)
  warpLeast: 2,                                     // pixels: a thing drawn by itself that would show smaller than this in the glass is left out
  warpCull: true,                                   // checks: false draws all of the hall in the pass,
  warpFull: false,                                  // true finds every point's spot by the full search (no map),
  warpLoose: false,                                 // true keeps what has no spot on the glass (shows what the pass cuts)
  warpClear: LEAN,                                  // a hull of glass (three's transmission) is drawn clear in the pass, with its shine: no second drawing of the hall for it
  second: true,                                     // what the hollow glass shows more than once is drawn each time it shows (warp.js); false draws each point once, at its shortest way, as before
  secondOnly: null,                                 // checks: 0, 1, 2 or 3 draws that one of the pass's drawings alone (warp.js PICK_NONE)
  secondSpread: true,                               // spread stationary refreshes over several frames once the current view is on the glass
  secondTimed: false,                               // true waits for each drawing to be done and times it (warpStats.second.each)
  probes: 24,                                       // probes, at most, at once
  spread: 3.0,                                      // metres, at most, across one probe's points' mirror images of the eye
  close: 0.3,                                       // and at most this share of the eye's distance from the glass there (near glass, near
                                                    // things in it: a step aside shows more)
  column: 0.5,                                      // metres along the glass between the points the probes are planned on
  widen: 1.3,                                       // how far past the view's edges the probes reach, as a share of its half-width
  quality: 1.0,                                     // probe pixels for each screen pixel of the glass
  budget: 600000,                                   // probe pixels drawn in one frame, at most (always at least one probe), and
  each: 1,                                          // probes drawn in one frame, at most
  near: 0.05,                                       // metres: the nearest a probe's near plane comes
  far: 4000,
  move: 0.4,                                        // metres the eye moves before the probes are taken again
  drift: 0.04,                                      // and, farther out, this share of the eye's distance from the glass (a probe's depth
                                                    // keeps its picture true for a step aside; the farther the hall, the longer the step)
  steps: 20,                                        // samples along a reflected ray, then
  refine: 6,                                        // secant steps where it meets the hall
  f0: 0.32,                                         // the glass's reflectance face-on, and
  f90: 0.94,                                        // at grazing (Schlick's Fresnel between them)
  tint: [0.86, 0.93, 1.0],                          // the coating's cool cast on what it reflects
  base: [0.0035, 0.005, 0.0075],                    // the dark room behind the glass, faintly through it
};

const vec = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));

// A frame for the glass's normal n (out of the glass toward the hall): right and up across it, up
// as near the world's up as it can be.
export function frameOf(n) {
  const N = vec(n).normalize();
  const worldUp = Math.abs(N.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const right = new THREE.Vector3().crossVectors(worldUp, N).normalize();
  const up = new THREE.Vector3().crossVectors(N, right).normalize();
  return { right, up, n: N };
}

// The point p mirrored across the plane through "on" with normal n.
export function mirrorPoint(p, on, n) {
  const N = vec(n).normalize();
  const P = vec(p);
  const d = P.clone().sub(vec(on)).dot(N);
  return P.sub(N.multiplyScalar(2 * d));
}

// A probe's camera: at "from", looking level along n (out through the glass into the hall), its field
// [left, right, bottom, top] in tangents, and near and far. The same matrix draws the probe and
// looks it up, so the two always agree.
export function probeCamera(from, n, span, near, far = MIRROR.far) {
  const { up } = frameOf(n);
  const look = vec(n).normalize();
  const right = new THREE.Vector3().crossVectors(look, up).normalize();
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, look.clone().negate()));
  const [l, r, b, t] = span;
  const projection = new THREE.Matrix4().makePerspective(l * near, r * near, t * near, b * near, near, far);
  const inverse = new THREE.Matrix4().compose(vec(from), turn, new THREE.Vector3(1, 1, 1)).invert();
  return { turn, right, up, look, projection, viewProjection: projection.clone().multiply(inverse) };
}

// Where the world point p falls in a probe: the texture's uv (clamped to the probe's place, "rect"
// [x, y, w, h] in uv), whether it is inside the probe's field and no deeper than its reach, and its
// depth along the probe's line of sight. The shader does the same.
export function lookUp(p, probe) {
  const P = vec(p);
  const c = new THREE.Vector4(P.x, P.y, P.z, 1).applyMatrix4(probe.viewProjection);
  const w = Math.max(c.w, 1e-4);
  const inside = c.w > 0 && c.w <= (probe.reach ?? Infinity) && Math.abs(c.x / w) <= 1 && Math.abs(c.y / w) <= 1;
  const ndc = [c.x, c.y].map((v) => Math.min(1, Math.max(-1, v / w)));
  const [x, y, rw, rh] = probe.rect;
  return { uv: [x + (ndc[0] * 0.5 + 0.5) * rw, y + (ndc[1] * 0.5 + 0.5) * rh], depth: c.w, inside };
}

// The k-th sample's distance along a reflected ray: from 6 cm to 900 m, closer together near.
export const stepAt = (k, steps = MIRROR.steps) => 0.06 * Math.pow(15000, k / (steps - 1));

// How far behind a surface a ray may be found and still be on it, at distance t along the ray.
export const thickness = (t) => 0.12 + 0.05 * t;

// The gap the walk carries on by: the depth held less the ray's own, except that a ray further
// behind what the probe shows than that thing's thickness has gone past it (behind a post, a
// rail, a sign), and counts as clear. Going behind at all from clear is still a crossing to look
// at; this only says whether the ray was clear before the next one.
export const seenGap = (real, t) => (real < -thickness(t) ? 2 * thickness(t) : real);

// What a reflected ray from s along r meets, found as the shader finds it in one probe: samples
// further and further along it until it passes behind the depth the probe holds there
// (depthAt(uv)), then secant steps onto that surface (Illinois's: an end kept twice has its gap
// halved). A probe holds only the front of each thing, so a ray that only passes behind something
// thin (a post, a rail) is told by the gap that is left after the steps: onto a real surface it
// closes, behind an edge it stays wide, and the walk goes on. A ray that ends the walk behind
// something is taken to meet the first thing it went behind. What shows nearer than the ray where
// it leaves the glass stands beside it, not on it: nothing counts until the ray is first clear of
// it. Gives the distance along the ray, the uv to read, and whether the ray went behind something
// the probe could not see past before it met what it met ("hidden": another probe may see it).
export function march(s, r, depthAt, probe, steps = MIRROR.steps, refine = MIRROR.refine) {
  const S = vec(s);
  const R = vec(r).normalize();
  const gap = (t) => {
    const hit = lookUp(S.clone().addScaledVector(R, t), probe);
    const real = depthAt(hit.uv) - hit.depth;
    return { real, gap: seenGap(real, t), uv: hit.uv };
  };
  let t0 = 0;
  let g0 = gap(0);
  let first = null;
  let hidden = false;
  let clear = g0.gap >= 0;
  for (let k = 0; k < steps; k += 1) {
    const t = stepAt(k, steps);
    const g = gap(t);
    if (!clear) {
      clear = g.gap >= 0;
    } else if (g.real < 0 && g0.gap >= 0) {
      let [a, fa, b, fb, uv] = [t0, g0.gap, t, g.real, g.uv];
      let [ra, rb, side] = [fa, fb, 0];
      for (let j = 0; j < refine; j += 1) {
        const m = a + ((b - a) * fa) / (fa - fb);
        const gm = gap(m);
        uv = gm.uv;
        if (gm.real > 0) {
          [a, fa, ra] = [m, gm.real, gm.real];
          if (side > 0) fb /= 2;
          side = 1;
        } else {
          [b, fb, rb] = [m, gm.real, gm.real];
          if (side < 0) fa /= 2;
          side = -1;
        }
      }
      const at = a + ((b - a) * fa) / (fa - fb);
      if (Math.min(ra, -rb) < thickness(at)) return { t: at, uv, hit: true, hidden };
      first ??= { t: at, uv, hit: true, hidden: true };
      hidden = true;
    } else if (g.gap < 0) {
      return { t, uv: g.uv, hit: true, hidden };
    } else if (g.real < -thickness(t)) {
      hidden = true;
    }
    t0 = t;
    g0 = g;
  }
  if (g0.real < 0 && first) return first;
  return { t: Infinity, uv: g0.uv, hit: false, hidden };
}

// Which probe a point s of the glass with normal n reads, for the eye at "eye", as the shader
// picks it: of the probes whose field holds s within their reach, the one whose point is nearest
// s's own mirror image of the eye, and the next nearest (null if none).
export function pickProbe(s, n, eye, probes) {
  const own = mirrorPoint(eye, s, n);
  const ranked = probes.map((probe, i) => ({ i, d: probe.from.distanceTo(own), inside: lookUp(s, probe).inside })).filter((p) => p.inside).sort((a, b) => a.d - b.d);
  return [ranked[0]?.i ?? null, ranked[1]?.i ?? null];
}

// The probes for the eye at "eye" seeing through "view" (its projection times its inverse world
// matrix) a picture "pixels" wide: along the glass's line (bays.js glassLine), every
// MIRROR.column metres, the stretches of glass that face the eye and lie in the view widened by
// MIRROR.widen, cut into runs over which a point's mirror image of the eye moves at most "spread"
// metres, and at most MIRROR.close of the eye's distance from that glass (and that cover at most
// MIRROR.most pixels across). Each probe is taken from the eye's
// mirror image across the glass at its run's middle, through the run, with a margin for the rays
// of the run's other points, which leave from mirror images up to "spread" away. Gives each
// probe's point, normal, field (tangents), near plane and size in pixels, and its run [s0, s1].
export function planProbes(eye, view, line, top, pixels, spread = MIRROR.spread) {
  const E = vec(eye);
  const rows = [0, 0.25, 0.5, 0.75, 1].map((k) => k * top);
  const cols = [];
  const n = Math.max(2, Math.ceil(line.length / MIRROR.column));
  const clip = new THREE.Vector4();
  for (let i = 0; i <= n; i += 1) {
    const s = (line.length * i) / n;
    const [x, z, nx, nz] = line.at(s);
    const normal = new THREE.Vector3(nx, 0, nz);
    const P = new THREE.Vector3(x, 0, z);
    const facing = (E.x - x) * nx + (E.z - z) * nz;
    let seen = false;
    let lo = Infinity;
    let hi = -Infinity;
    if (facing > 0.02) {
      const ndc = rows.map((y) => {
        clip.set(x, y, z, 1).applyMatrix4(view);
        return clip.w > 0.01 ? [clip.x / clip.w, clip.y / clip.w] : null;
      });
      // Seen if a point of the column is in the widened view, or the column crosses it top to
      // bottom (the eye close to the glass).
      const w = MIRROR.widen;
      for (const p of ndc) {
        if (!p) continue;
        if (Math.abs(p[0]) <= w && Math.abs(p[1]) <= w) seen = true;
        lo = Math.min(lo, p[0]);
        hi = Math.max(hi, p[0]);
      }
      const ys = ndc.filter(Boolean).map((p) => p[1]);
      if (!seen && ndc.every(Boolean) && Math.abs(ndc[2][0]) <= w && Math.min(...ys) < -w && Math.max(...ys) > w) seen = true;
    }
    cols.push({ s, P, normal, seen, lo, hi, image: seen ? mirrorPoint(E, P, normal) : null, away: Math.hypot(E.x - x, E.z - z) });
  }
  const plan = (reach) => {
    const runs = [];
    let run = null;
    for (const col of cols) {
      if (!col.seen) {
        run = null;
        continue;
      }
      const wide = run ? (Math.max(run.hi, col.hi) - Math.min(run.lo, col.lo)) * 0.5 * pixels * MIRROR.quality : 0;
      const limit = Math.min(reach, (reach / spread) * MIRROR.close * Math.min(col.away, run ? run.cols[0].away : Infinity));
      if (!run || col.image.distanceTo(run.cols[0].image) > limit || wide > MIRROR.most * 0.8) {
        run = { cols: [], lo: Infinity, hi: -Infinity };
        runs.push(run);
      }
      run.cols.push(col);
      run.lo = Math.min(run.lo, col.lo);
      run.hi = Math.max(run.hi, col.hi);
    }
    return runs;
  };
  let reach = spread;
  let runs = plan(reach);
  while (runs.length > MIRROR.probes) {
    reach *= 1.3;
    runs = plan(reach);
  }
  // A run whose glass the probe's point would see wider than its field can hold (the eye close to
  // the glass) is cut in two, and again, so no glass is left out of every field.
  const make = (cols) => {
    const run = { cols, lo: Math.min(...cols.map((col) => col.lo)), hi: Math.max(...cols.map((col) => col.hi)) };
    const mid = run.cols[Math.floor((run.cols.length - 1) / 2)];
    const from = mirrorPoint(E, mid.P, mid.normal);
    // It looks level at its run's middle: straight through the glass where the eye faces it, and
    // turned along it where the eye sees it at a slant, so its field holds glass seen at a slant.
    const axis = new THREE.Vector3(mid.P.x - from.x, 0, mid.P.z - from.z).normalize();
    const cam = probeCamera(from, axis, [-1, 1, -1, 1], 1);
    // The run's glass, and half a column past each end, seen from the probe's point.
    const s0 = Math.max(0, run.cols[0].s - MIRROR.column / 2);
    const s1 = Math.min(line.length, run.cols[run.cols.length - 1].s + MIRROR.column / 2);
    let [l, r, b, t] = [Infinity, -Infinity, Infinity, -Infinity];
    let nearest = Infinity;
    let farthest = 0;
    let close = Infinity;
    let off = 0;
    const k = 8;
    for (let i = 0; i <= k; i += 1) {
      const [x, z, nx, nz] = line.at(s0 + ((s1 - s0) * i) / k);
      off = Math.max(off, mirrorPoint(E, new THREE.Vector3(x, 0, z), new THREE.Vector3(nx, 0, nz)).distanceTo(from));
      for (const y of rows) {
        const q = new THREE.Vector3(x, y, z).sub(from);
        const depth = q.dot(cam.look);
        if (depth < 0.01) continue;
        const u = q.dot(cam.right) / depth;
        const v = q.dot(cam.up) / depth;
        [l, r, b, t] = [Math.min(l, u), Math.max(r, u), Math.min(b, v), Math.max(t, v)];
        nearest = Math.min(nearest, depth);
        farthest = Math.max(farthest, depth);
        close = Math.min(close, Math.hypot(E.x - x, E.y - y, E.z - z));
      }
    }
    // The margin: a ray from a point whose mirror image is "off" from the probe's point turns
    // off/close away from the probe's line through that point, at most.
    const drift = off / Math.max(close, 0.5) + 0.03;
    const across = Math.max(Math.abs(l), Math.abs(r));
    const tall = Math.max(Math.abs(b), Math.abs(t));
    const mx = drift * (1 + across * across);
    const my = (0.35 * drift + 0.02) * (1 + tall * tall);
    const cap = (v) => Math.max(-2.5, Math.min(2.5, v));
    const span = [cap(l - mx), cap(r + mx), cap(b - my), cap(t + my)];
    // As many pixels to a tangent as the screen gives the run (the eye sees the run as wide as
    // the probe's point does), at MIRROR.quality, within MIRROR.most; a run off the screen's edge
    // (there for a turn) as much as its part on the screen.
    const shown = Math.max(0.03, Math.min(run.hi, 1) - Math.max(run.lo, -1));
    const perTangent = (shown * 0.5 * pixels * MIRROR.quality) / Math.max(r - l, 1e-3);
    let w = (span[1] - span[0]) * perTangent;
    let h = (span[3] - span[2]) * perTangent;
    const shrink = Math.min(1, MIRROR.most / Math.max(w, h));
    w = Math.max(16, Math.round(w * shrink));
    h = Math.max(16, Math.round(h * shrink));
    // Its reach: the glass it serves lies no deeper than this in it; glass deeper in its field (the
    // far side of the hall) is not its to serve.
    const reach = farthest * 1.15 + 0.5;
    const over = l - mx < -2.5 || r + mx > 2.5;   // wider across than the field's cap holds
    return { from, c: mid.P.clone(), n: mid.normal.clone(), axis, span, near: Math.max(MIRROR.near, nearest * 0.5), reach, size: [w, h], run: [s0, s1], off, over };
  };
  const probes = [];
  const queue = runs.map((run) => run.cols);
  while (queue.length) {
    const cols = queue.shift();
    const probe = make(cols);
    if (probe.over && cols.length > 1 && probes.length + queue.length + 2 <= MIRROR.probes) {
      const half = Math.ceil(cols.length / 2);
      queue.unshift(cols.slice(0, half), cols.slice(half));
      continue;
    }
    delete probe.over;
    probes.push(probe);
  }
  return probes;
}

// Places in a square texture "size" pixels across for probes of the sizes given, in rows, with
// "pad" pixels round each: [x, y] for each, or null if they do not fit.
export function packProbes(sizes, size = MIRROR.atlas, pad = MIRROR.pad) {
  const order = sizes.map((s, i) => i).sort((a, b) => sizes[b][1] - sizes[a][1]);
  const at = [];
  let x = 0;
  let y = 0;
  let row = 0;
  for (const i of order) {
    const [w, h] = sizes[i];
    if (x + w + 2 * pad > size) {
      x = 0;
      y += row;
      row = 0;
    }
    if (w + 2 * pad > size || y + h + 2 * pad > size) return null;
    at[i] = [x + pad, y + pad];
    x += w + 2 * pad;
    row = Math.max(row, h + 2 * pad);
  }
  return at;
}

// Probes planned and placed: sizes shrunk until they all fit in the texture, and each given its
// camera and its place in it (in pixels, and in uv as "rect").
export function layProbes(planned, size = MIRROR.atlas) {
  let scale = 1;
  let places = null;
  let sizes = planned.map((p) => p.size);
  for (let k = 0; k < 20; k += 1) {
    sizes = planned.map((p) => p.size.map((v) => Math.max(16, Math.floor(v * scale))));
    places = packProbes(sizes, size);
    if (places) break;
    scale *= 0.85;
  }
  if (!places) return [];
  return planned.map((p, i) => {
    const cam = probeCamera(p.from, p.axis ?? p.n, p.span, p.near);
    const [w, h] = sizes[i];
    const [x, y] = places[i];
    return { ...p, ...cam, size: [w, h], pixel: [x, y, w, h], rect: [x / size, y / size, w / size, h / size] };
  });
}

// The walk through one probe, in GLSL, as march() above does it.
const walkGlsl = /* glsl */ `#define STEPS ${MIRROR.steps}
  #define REFINE ${MIRROR.refine}
  #define PROBES ${MIRROR.probes}
  uniform sampler2D uColor;
  uniform sampler2D uDepth;
  uniform mat4 uView[PROBES];
  uniform vec4 uRect[PROBES];
  uniform vec4 uFrom[PROBES];
  uniform vec2 uClip[PROBES];
  uniform int uCount;
  uniform vec2 uSize;
  uniform float uReady;
  varying vec3 vWorld;
  varying vec3 vNormal;
  #include <common>

  // Probe k's uv for a world point, and the point's depth along that probe's line of sight.
  vec3 lookUp(int k, vec3 p) {
    vec4 c = uView[k] * vec4(p, 1.0);
    vec2 ndc = clamp(c.xy / max(c.w, 1e-4), -1.0, 1.0);
    vec4 rect = uRect[k];
    return vec3(rect.xy + (ndc * 0.5 + 0.5) * rect.zw, c.w);
  }
  float depthAt(int k, vec2 uv) {
    float z = texture2D(uDepth, uv).x * 2.0 - 1.0;
    float n = uClip[k].x;
    float f = uClip[k].y;
    return 2.0 * n * f / (f + n - z * (f - n));
  }
  float stepAt(int i) {
    return 0.06 * pow(15000.0, float(i) / float(STEPS - 1));
  }
  float thickness(float t) {
    return 0.12 + 0.05 * t;
  }
  float seenGap(float real, float t) {
    return real < -thickness(t) ? 2.0 * thickness(t) : real;
  }
  // From s on the glass along the reflected ray r, in probe k: the uv to read, whether the ray
  // went behind something the probe could not see past first, and the distance along the ray to
  // what it meets, or -1 if it meets nothing.
  float walk(int k, vec3 s, vec3 r, out vec2 uv, out float hidden) {
    float t0 = 0.0;
    vec3 l0 = lookUp(k, s);
    float real = depthAt(k, l0.xy) - l0.z;
    float g0 = seenGap(real, 0.0);
    uv = l0.xy;
    hidden = 0.0;
    vec2 first = vec2(-1.0);
    float firstAt = -1.0;
    bool clear = g0 >= 0.0;
    for (int i = 0; i < STEPS; i++) {
      float t = stepAt(i);
      vec3 l = lookUp(k, s + r * t);
      real = depthAt(k, l.xy) - l.z;
      float g = seenGap(real, t);
      uv = l.xy;
      if (!clear) {
        clear = g >= 0.0;
      } else if (real < 0.0 && g0 >= 0.0) {
        float a = t0;
        float fa = g0;
        float b = t;
        float fb = real;
        vec2 found = uv;
        float ra = fa;
        float rb = fb;
        float side = 0.0;
        for (int j = 0; j < REFINE; j++) {
          float m = a + (b - a) * fa / (fa - fb);
          vec3 lm = lookUp(k, s + r * m);
          float gm = depthAt(k, lm.xy) - lm.z;
          found = lm.xy;
          if (gm > 0.0) { a = m; fa = gm; ra = gm; if (side > 0.0) fb *= 0.5; side = 1.0; }
          else { b = m; fb = gm; rb = gm; if (side < 0.0) fa *= 0.5; side = -1.0; }
        }
        float at = a + (b - a) * fa / (fa - fb);
        if (min(ra, -rb) < thickness(at)) { uv = found; return at; }
        if (first.x < 0.0) { first = found; firstAt = at; }
        hidden = 1.0;
      } else if (g < 0.0) {
        return t;
      } else if (real < -thickness(t)) {
        hidden = 1.0;
      }
      t0 = t;
      g0 = g;
    }
    if (real < 0.0 && first.x >= 0.0) { uv = first; hidden = 1.0; return firstAt; }
    return -1.0;
  }
  // The probe a point s of the glass reads, for its own mirror image of the eye "own": of those
  // whose field holds s within its reach (uFrom's w), the one taken nearest that image (-1 if none
  // does), and the next nearest in "next" (-1 if none).
  int pick(vec3 s, vec3 own, out int next) {
    float best = 1e9;
    float second = 1e9;
    int found = -1;
    next = -1;
    for (int k = 0; k < PROBES; k++) {
      if (k >= uCount) break;
      vec4 c = uView[k] * vec4(s, 1.0);
      vec2 ndc = c.xy / max(c.w, 1e-4);
      if (c.w <= 0.0 || c.w > uFrom[k].w || max(abs(ndc.x), abs(ndc.y)) > 1.0) continue;
      float d = distance(uFrom[k].xyz, own);
      if (d < best) { second = best; next = found; best = d; found = k; }
      else if (d < second) { second = d; next = k; }
    }
    return found;
  }
`;

const glassVertex = /* glsl */ `varying vec3 vWorld;
  varying vec3 vNormal;
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

// The glass's outer face: each pixel picks its probe and walks its reflected ray through it as
// above, reads what it meets once, then lays it on the dark glass with the coating's tint and
// Fresnel. For checks, uRaw 1 shows the reflection alone and 2 a flat marker colour, to tell which
// pixels are glass.
function outerMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uColor: { value: null },
        uDepth: { value: null },
        uView: { value: Array.from({ length: MIRROR.probes }, () => new THREE.Matrix4()) },
        uRect: { value: Array.from({ length: MIRROR.probes }, () => new THREE.Vector4()) },
        uFrom: { value: Array.from({ length: MIRROR.probes }, () => new THREE.Vector4()) },
        uClip: { value: Array.from({ length: MIRROR.probes }, () => new THREE.Vector2(MIRROR.near, MIRROR.far)) },
        uCount: { value: 0 },
        uSize: { value: new THREE.Vector2(MIRROR.atlas, MIRROR.atlas) },
        uReady: { value: 0 },
        uRaw: { value: 0 },
        uWarp: { value: null },
        uWarpView: { value: new THREE.Matrix4() },
        uWarpSize: { value: new THREE.Vector2(1, 1) },
        uWarpOn: { value: 0 },
        uSelf: { value: 0 },
        uSky: { value: null },
        uSkyOn: { value: 0 },
        uSkyRotation: { value: new THREE.Matrix3() },
        uSkyIntensity: { value: 1 },
        uF0: { value: MIRROR.f0 },
        uF90: { value: MIRROR.f90 },
        uTint: { value: new THREE.Color(...MIRROR.tint) },
        uBase: { value: new THREE.Color(...MIRROR.base) },
      },
    ]),
    vertexShader: glassVertex,
    fragmentShader: `${walkGlsl}
      uniform float uRaw;
      uniform sampler2D uWarp;
      uniform mat4 uWarpView;
      uniform vec2 uWarpSize;
      uniform float uWarpOn;
      uniform float uSelf;
      uniform samplerCube uSky;
      uniform float uSkyOn;
      uniform mat3 uSkyRotation;
      uniform float uSkyIntensity;
      uniform float uF0;
      uniform float uF90;
      uniform vec3 uTint;
      uniform vec3 uBase;
      #include <fog_pars_fragment>

      void main() {
        vec3 V = normalize(vWorld - cameraPosition);
        vec3 N = normalize(vNormal);
        if (dot(N, V) > 0.0) N = -N;
        vec3 R = reflect(V, N);
        vec2 uv = vec2(0.0);
        float found = 0.0;
        vec3 warpSeen = vec3(-1.0);
        int shownK = -1;
        float shownHidden = 0.0;
        if (uWarpOn > 0.5 && uSelf < 0.5) {
          // The hall moved into the glass (warp.js): read where this point of the glass stood in the
          // picture taken for the current camera pose.
          vec4 then = uWarpView * vec4(vWorld, 1.0);
          vec2 cell = clamp((then.xy / then.w * 0.5 + 0.5) * uWarpSize, vec2(0.0), uWarpSize - 1.0);
          vec4 w = texelFetch(uWarp, ivec2(cell), 0);
          found = 1.0;
          uv = vec2(0.0);
          shownK = 0;
          // Where nothing of the hall was met, the sky in the reflected direction as three draws it
          // (edges blend the two): its cube round the eye, then tone mapped and encoded.
          if (w.a < 0.999 && uSkyOn > 0.5) {
            vec3 sky = textureCube(uSky, uSkyRotation * R).rgb * uSkyIntensity;
            #ifdef TONE_MAPPING
              sky = toneMapping(sky);
            #endif
            w.rgb += (1.0 - w.a) * sRGBTransferOETF(vec4(sky, 1.0)).rgb;
          }
          warpSeen = w.rgb;
        } else if (uReady > 0.5 && uWarpOn < 0.5) {
          // This point's own mirror image of the eye: its probe is the one taken nearest it. Glass
          // no probe holds (the far side of the hall seen in a probe) shows no reflection.
          vec3 own = cameraPosition - 2.0 * dot(cameraPosition - vWorld, N) * N;
          int next;
          int k = pick(vWorld, own, next);
          if (k >= 0) {
            found = 1.0;
            float hidden;
            walk(k, vWorld, R, uv, hidden);
            shownK = k;
            shownHidden = hidden;
            if (hidden > 0.5 && next >= 0) {
              vec2 other;
              float hiddenToo;
              walk(next, vWorld, R, other, hiddenToo);
              if (hiddenToo < 0.5) { uv = other; shownK = next; shownHidden = 0.5; }
            }
          }
        }
        // Read once, outside the walk, at the detail the uv's own spread on the screen asks for.
        vec2 dx = dFdx(uv) * uSize;
        vec2 dy = dFdy(uv) * uSize;
        float spread = max(dot(dx, dx), dot(dy, dy));
        // A jump of more than 16 texels to the next pixel is a change of probe or an edge met,
        // not a far-off surface: read there at full detail rather than blur across it.
        float lod = spread > 256.0 ? 0.0 : clamp(0.5 * log2(max(spread, 1.0)), 0.0, 2.0);
        // The probes hold the hall as the screen shows it (tone mapped and encoded), so light that
        // adds sums there as it does on the screen: taken back to linear to be dimmed and tinted.
        vec3 seen = (warpSeen.x >= 0.0 ? warpSeen : textureLod(uColor, uv, lod).rgb) * found;
        vec3 lit = sRGBTransferEOTF(vec4(seen, 1.0)).rgb;
        float cosine = clamp(dot(-V, N), 0.0, 1.0);
        float fresnel = uF0 + (uF90 - uF0) * pow(1.0 - cosine, 5.0);
        // The glass's own dark is fogged for the way from the eye to it; what it reflects already
        // carries the fog of its whole way, from the eye's mirror image.
        gl_FragColor = vec4(uBase, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
        vec3 dark = sRGBTransferEOTF(gl_FragColor).rgb;
        gl_FragColor = sRGBTransferOETF(vec4(dark + lit * uTint * fresnel, 1.0));
        if (uRaw > 0.5) gl_FragColor = vec4(seen, 1.0);
        if (uRaw > 1.5) gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);
        // For checks: 3 shows which probe each pixel read (a colour each, black for none) and how
        // it was found (bright: in its nearest probe; dim: behind something there, read in the
        // next; darker still: behind something in both).
        if (uRaw > 2.5) {
          float h = float(shownK) * 0.618034;
          vec3 hue = clamp(abs(fract(h + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
          gl_FragColor = vec4(shownK < 0 ? vec3(0.0) : hue * (1.0 - 0.6 * shownHidden), 1.0);
        }
      }`,
    fog: true,
  });
}

// The glass's outer face when the level has no mirror: the same dark glass, glossy, shining with
// the hangar's light (its environment) instead of reflecting the hall itself.
function plainMaterial(shine) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(...MIRROR.base), roughness: 0.06, metalness: 0.9, envMap: shine, envMapIntensity: 1.2 });
}

// The glass's inner face: black, so it adds nothing of its own, and drawn adding, so all it puts
// over the hangar seen through it is its own faint reflection (a dielectric's, slight face-on,
// more at a slant) and the gallery lamp's glint. No veil.
function innerMaterial(shine) {
  return new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.04, metalness: 0, envMap: shine, envMapIntensity: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

// The one mirror of the hall, kept for the page's life: the gallery is built again whenever the
// fleet is laid out, and gives its glass and what to leave out of the probes each time.
function target() {
  return new THREE.WebGLRenderTarget(MIRROR.atlas, MIRROR.atlas, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(MIRROR.atlas, MIRROR.atlas, THREE.UnsignedIntType),
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
}
function scratch() {
  const made = new THREE.WebGLRenderTarget(MIRROR.most, MIRROR.most, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(MIRROR.most, MIRROR.most, THREE.UnsignedIntType),
    generateMipmaps: false,
    samples: 4,
  });
  made.scissorTest = true;
  // Drawn as the screen is drawn: tone mapped and encoded (three.js does both for the screen and
  // for a target marked as an XR one only), so the probe holds the hall as the screen shows it.
  made.isXRRenderTarget = true;
  made.texture.colorSpace = THREE.SRGBColorSpace;
  return made;
}
const state = {
  meshes: [],                                       // the outer glass's meshes: the sheet and the doors' leaves
  line: null,                                       // the glass's line in plan (bays.js glassLine), and
  top: 0,                                           // its height
  hide: [],                                         // what the probes leave out: the inner sheet, which faces the gallery
  targets: null,                                    // [shown, being taken], made on first use
  scratch: null,                                    // where each probe is drawn, multisampled, before it is copied into place
  shown: null,                                      // the probes the glass reads: { probes, eye, at }
  taking: null,                                     // the probes being taken: { probes, next, eye, at }
  materials: null,                                  // { outer, inner }
  camera: new THREE.PerspectiveCamera(90, 1, MIRROR.near, MIRROR.far),
  holograms: () => [],                              // the holograms the glass reflects (mirrorHolograms)
  stirred: false,                                   // something in the hall moved since the probes shown (or being taken) were begun
  warp: null,                                       // { target, line, of, fresh, frames }: the picture the glass reads, its line, when due
  // The one clipping plane, always set: far below everything but while a probe is drawn.
  cut: new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6),
};

// The renderer always has exactly one clipping plane, so a probe's cut never changes how many it
// has: a change would make every material in the hall switch to another shader. Out of a probe
// the plane lies far under the floor and cuts nothing. The hangar sets it before its first picture,
// or every shader made till the glass is first drawn would be made again.
export function cutting(renderer) {
  if (renderer.clippingPlanes.length !== 1 || renderer.clippingPlanes[0] !== state.cut) renderer.clippingPlanes = [state.cut];
}
function cutAway(plane = null) {
  if (plane) state.cut.copy(plane);
  else state.cut.set(new THREE.Vector3(0, 1, 0), 1e6);
}

export function mirrorMaterials(shine) {
  if (state.materials?.on !== MIRROR.on) state.materials = { outer: MIRROR.on ? outerMaterial() : plainMaterial(shine), inner: innerMaterial(shine), on: MIRROR.on };
  return state.materials;
}

// The gallery gives its glass: the outer meshes, the line it stands on in plan and its height,
// and what the probes leave out. The probes are planned afresh for it.
export function mirrorGlass({ meshes = [], line = null, top = 0, hide = [] } = {}) {
  state.meshes = meshes;
  state.line = line;
  state.top = top;
  state.hide = hide;
  state.shown = state.shown && { ...state.shown, eye: new THREE.Vector3(1e9, 0, 0) };
  if (state.warp) state.warp.fresh = false;
}

// The holograms the glass reflects: "list()" gives each as { root, solid, draw }, "root" what it
// is drawn from, "solid" for the projections over the berths, whose panels and lines write no depth
// in the owner's view but do in a probe, so the walk finds each where it stands, and
// "draw(renderer, camera)" when it is drawn by its owner rather than as part of the hall (the
// podium's ship on show, which keeps its own depth). Beams and glows stay without depth: light
// through the air, as the hall has them.
export function mirrorHolograms(list) {
  state.holograms = list;
}

function swapIn() {
  const [shown, taken] = state.targets;
  state.targets = [taken, shown];
  const { probes, eye, at, gap } = state.taking;
  state.shown = { probes, eye, at, gap };
  const u = state.materials.outer.uniforms;
  u.uColor.value = taken.texture;
  u.uDepth.value = taken.depthTexture;
  probes.forEach((probe, k) => {
    u.uView.value[k].copy(probe.viewProjection);
    u.uRect.value[k].set(...probe.rect);
    u.uFrom.value[k].set(probe.from.x, probe.from.y, probe.from.z, probe.reach);
    u.uClip.value[k].set(probe.near, MIRROR.far);
  });
  u.uCount.value = probes.length;
  u.uReady.value = probes.length ? 1 : 0;
  state.taking = null;
}

// The materials of a hologram's flat panels and fine lines under "root", each once: what a probe
// gives depth, so the walk finds them where they stand. Its glows (sprites) are left as they are.
function solidOf(root, into) {
  root.traverse((object) => {
    if (!object.material || object.isSprite || !(object.isMesh || object.isLineSegments)) return;
    for (const material of [].concat(object.material)) into.add(material);
  });
  return into;
}

const region = new THREE.Box2();
const spot = new THREE.Vector2();
// One probe into "into": the inner sheet hidden, all behind the glass's plane at the probe's
// middle cut away, and the holograms writing their depth. Drawn into the scratch, then its colour
// and depth copied to the probe's place.
function drawProbe(renderer, scene, probe, into, job) {
  const [x, y, w, h] = probe.pixel;
  const cam = state.camera;
  cam.layers.mask = reflectionLayers;
  cam.position.copy(probe.from);
  cam.quaternion.copy(probe.turn);
  cam.updateMatrixWorld(true);
  cam.projectionMatrix.copy(probe.projection);
  cam.projectionMatrixInverse.copy(probe.projection).invert();
  const hidden = state.hide.filter((group) => group.visible);
  for (const group of hidden) group.visible = false;
  // The holograms and their solid materials are gathered once for the whole set of probes.
  if (!job.units) {
    job.units = state.holograms().filter((unit) => unit?.root);
    job.solid = [...job.units.filter((unit) => unit.solid).reduce((set, unit) => solidOf(unit.root, set), new Set())];
  }
  const units = job.units;
  const light = job.solid.map((material) => [material, material.depthWrite]);
  for (const [material] of light) material.depthWrite = true;
  const before = renderer.getRenderTarget();
  const xr = renderer.xr.enabled;
  renderer.xr.enabled = false;
  cutAway(new THREE.Plane().setFromNormalAndCoplanarPoint(probe.n, probe.c));
  const pad = state.scratch;
  pad.viewport.set(0, 0, w, h);
  pad.scissor.set(0, 0, w, h);
  renderer.setRenderTarget(pad);
  renderer.render(scene, cam);
  for (const unit of units) unit.draw?.(renderer, cam);
  renderer.setRenderTarget(before);
  region.min.set(0, 0);
  region.max.set(w, h);
  spot.set(x, y);
  renderer.copyTextureToTexture(pad.texture, into.texture, region, spot);
  renderer.copyTextureToTexture(pad.depthTexture, into.depthTexture, region, spot);
  cutAway();
  renderer.xr.enabled = xr;
  for (const [material, write] of light) material.depthWrite = write;
  for (const group of hidden) group.visible = true;
}

// Whether every point of the glass in the eye's view lies in some probe's field, sampled every
// metre and a half along the glass at three heights.
const sample = new THREE.Vector4();
function covered(probes, eye, view) {
  const line = state.line;
  const n = Math.ceil(line.length / 1.5);
  for (let i = 0; i <= n; i += 1) {
    const [x, z, nx, nz] = line.at((line.length * i) / n);
    if ((eye.x - x) * nx + (eye.z - z) * nz <= 0.02) continue;
    for (const k of [0.1, 0.5, 0.9]) {
      const y = state.top * k;
      sample.set(x, y, z, 1).applyMatrix4(view);
      if (sample.w <= 0.01 || Math.abs(sample.x / sample.w) > 1 || Math.abs(sample.y / sample.w) > 1) continue;
      const p = new THREE.Vector3(x, y, z);
      if (!probes.some((probe) => lookUp(p, probe).inside)) return false;
    }
  }
  return true;
}

// On a turn alone the probes shown stay true (the eye has not moved past its step), so a set
// taken for it keeps them, copied as they are, and draws only the probes "planned" for glass none
// of them covers (sampled along each run at three heights). Empty when nothing is new; null when
// the kept and the new together are too many or do not fit at their sizes: then a whole set is
// taken.
function extend(shown, planned, size = MIRROR.atlas) {
  const line = state.line;
  const held = (probe) => {
    for (let i = 0; i <= 6; i += 1) {
      const [x, z] = line.at(probe.run[0] + ((probe.run[1] - probe.run[0]) * i) / 6);
      for (const k of [0.1, 0.5, 0.9]) {
        const p = new THREE.Vector3(x, state.top * k, z);
        if (!shown.probes.some((old) => lookUp(p, old).inside)) return false;
      }
    }
    return true;
  };
  const same = (a, b) => Math.abs(a.run[0] - b.run[0]) < 0.05 && Math.abs(a.run[1] - b.run[1]) < 0.05 && a.from.distanceTo(b.from) < 0.05;
  const added = planned.filter((probe) => !held(probe) && !shown.probes.some((old) => same(old, probe)));
  if (!added.length) return [];
  const all = [...shown.probes, ...added];
  if (all.length > MIRROR.probes) return null;
  // The kept keep their sizes; the new are shrunk until all fit.
  let sizes = null;
  let places = null;
  for (let k = 0, scale = 1; k < 12 && !places; k += 1, scale *= 0.85) {
    sizes = all.map((probe, i) => (i < shown.probes.length ? probe.size : probe.size.map((v) => Math.max(16, Math.floor(v * scale)))));
    places = packProbes(sizes, size);
  }
  if (!places) return null;
  return all.map((probe, i) => {
    const [x, y] = places[i];
    const [w, h] = sizes[i];
    const kept = i < shown.probes.length;
    const cam = kept ? {} : probeCamera(probe.from, probe.axis ?? probe.n, probe.span, probe.near);
    return { ...probe, ...cam, size: [w, h], old: kept ? probe.pixel : null, pixel: [x, y, w, h], rect: [x / size, y / size, w / size, h / size] };
  });
}

// A kept probe copied from the set shown into its place in the set being taken.
function copyProbe(renderer, probe) {
  const [x0, y0, w, h] = probe.old;
  const [from, into] = state.targets;
  region.min.set(x0, y0);
  region.max.set(x0 + w, y0 + h);
  spot.set(probe.pixel[0], probe.pixel[1]);
  renderer.copyTextureToTexture(from.texture, into.texture, region, spot);
  renderer.copyTextureToTexture(from.depthTexture, into.depthTexture, region, spot);
}

const eye = new THREE.Vector3();
const view = new THREE.Matrix4();
const facing = new THREE.Quaternion();
const screen = new THREE.Vector2();

// The visible stretches, in metres along the glass, and their combined bounds on screen.
const corner = new THREE.Vector4();
function inView(eye, view) {
  const heights = [Math.min(Math.max(eye.y, 0), state.top), 0, state.top * 0.25, state.top * 0.5, state.top * 0.75, state.top];
  const stretches = [];
  let stretch;
  let left = 1;
  let right = -1;
  let low = 1;
  let high = -1;
  for (const [s, x, z, nx, nz] of state.warp.columns) {
    if ((eye.x - x) * nx + (eye.z - z) * nz <= 0.02) continue;
    // Up close the glass runs off the screen above and below: its height level with the eye too.
    for (const y of heights) {
      corner.set(x, y, z, 1).applyMatrix4(view);
      if (corner.w <= 0.01 || Math.abs(corner.x / corner.w) > 1.05 || Math.abs(corner.y / corner.w) > 1.05) continue;
      // Keep a gap along the glass when the two search margins do not meet.
      if (!stretch || s - stretch.hi > 2 * WARP.margin) {
        stretch = { lo: s, hi: s };
        stretches.push(stretch);
      }
      stretch.hi = s;
      for (const k2 of [0, 1]) {
        corner.set(x, state.top * k2, z, 1).applyMatrix4(view);
        if (corner.w <= 0.01) { left = -1; right = 1; low = -1; high = 1; continue; }
        left = Math.min(left, corner.x / corner.w);
        right = Math.max(right, corner.x / corner.w);
        low = Math.min(low, corner.y / corner.w);
        high = Math.max(high, corner.y / corner.w);
      }
      break;
    }
  }
  if (!stretches.length) return null;
  // The glass's place on the screen, a few pixels wide of it, for the pass to keep to.
  const px = (v, size) => Math.round(Math.min(Math.max((v * 0.5 + 0.5) * size, 0), size));
  state.glassRect = [Math.max(0, px(left, screen.x) - 8), Math.max(0, px(low, screen.y) - 8), Math.min(screen.x, px(right, screen.x) + 8), Math.min(screen.y, px(high, screen.y) + 8)];
  return stretches;
}

// The whole hall drawn into the glass's picture from the eye, each point moved to where the glass
// shows it (warp.js). The glass itself shows only its dark there, the inner sheet is left out,
// what cannot be moved is left out, and the holograms write their depth as in a probe. Mirroring
// turns faces over, so each is drawn from its other side.
const turned = [];
const unseen = [];
const swapped = [];
// Each mesh's cut geometry for the pass (finer), made once for it: false when it needs none.
const cuts = new WeakMap();
const middle = new THREE.Vector3();
const depthOf = { line: null, at: null };  // how far in front of the glass's line a place stands (warp.js lineDepth), for the line laid
// The bands a face is cut into in front of the glass (warp.js finer), metres from it: a quarter
// of a metre deep at its foot, each a quarter deeper than it is far, out to 8 m.
const BANDS = [];
for (let d = 0.25; d < 9; d += 0.25 + 0.25 * d) BANDS.push(+d.toFixed(2));
function cutOf(object) {
  // Kept per object: a geometry shared by several (one rib drawn many times) is cut for where
  // and how large each one stands.
  let kept = cuts.get(object);
  if (!kept || kept[0] !== object.geometry || kept[2] !== state.line) {
    const at = state.line ? state.line.at(state.line.length / 2) : [0, 0];
    middle.set(at[0], 0, at[1]);
    if (depthOf.line !== state.line) { depthOf.line = state.line; depthOf.at = lineDepth(state.line); }
    const depth = object.isInstancedMesh ? null : depthOf.at;
    // 2.5 m, or 4 per cent of the way from the glass's middle far off; and in front of the glass
    // in bands along it (BANDS). Copies set by instance are cut to 2.5 m and not along the
    // glass's line, as where each stands is not known here.
    const far = (p) => Math.max(2.5, 0.04 * p.distanceTo(middle));
    const limit = object.isInstancedMesh ? () => 2.5 : far;
    kept = [object.geometry, finer(object.geometry, object.matrixWorld, limit, depth, BANDS) || false, state.line];
    cuts.set(object, kept);
  }
  return kept[1];
}
// For checks: a mesh's geometry as the pass draws it (its faces cut finer and along the glass's
// line), or false when it is drawn as it is.
export const warpCut = (object) => cutOf(object);
const sky = { target: null, camera: null, room: new THREE.Scene(), key: '' };
const skyRotation = new THREE.Matrix4();
function skyOf(renderer, scene, background) {
  const outer = state.materials.outer.uniforms;
  if (background?.isCubeTexture && background.isRenderTargetTexture && !scene.backgroundBlurriness) {
    // The hangar already baked this sky into a cube. Turn the lookup as the main camera does.
    outer.uSkyRotation.value.setFromMatrix4(skyRotation.makeRotationFromEuler(scene.backgroundRotation)).transpose();
    outer.uSkyIntensity.value = scene.backgroundIntensity;
    return background;
  }
  outer.uSkyRotation.value.identity();
  outer.uSkyIntensity.value = 1;
  if (!sky.target) {
    sky.target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
    sky.camera = new THREE.CubeCamera(0.1, 10, sky.target);
  }
  const clear = renderer.getClearColor(new THREE.Color());
  const turn = scene.backgroundRotation;
  const key = [background?.isColor ? background.getHexString() : (background?.uuid ?? 'none'), background?.version, turn.x, turn.y, turn.z, scene.backgroundIntensity, scene.backgroundBlurriness, clear.getHexString(), renderer.getClearAlpha()].join(':');
  if (key !== sky.key) {
    sky.key = key;
    sky.room.background = background;
    sky.room.backgroundRotation.copy(turn);
    sky.room.backgroundIntensity = scene.backgroundIntensity;
    sky.room.backgroundBlurriness = scene.backgroundBlurriness;
    // Each face cleared first, as the screen is, whatever the owner's own clearing.
    const autoClear = renderer.autoClear;
    renderer.autoClear = true;
    sky.camera.update(renderer, sky.room);
    renderer.autoClear = autoClear;
  }
  return sky.target.texture;
}
export const warpStats = { unseen: [], cut: 0, culled: 0, drawn: 0, triangles: 0, ms: {}, gather: {}, second: { drawings: 0, drawn: 0, shown: 0, triangles: 0, cull: 0, each: [] } };
// What the glass can show this frame: the hall seen through each stretch of it in view from the
// eye's mirror image there (the probes' fields, planned but not drawn), each widened a little.
const fields = [];
const ball = new THREE.Sphere();
function seenThrough(eyeAt, viewOf, pixels) {
  fields.length = 0;
  const widen = MIRROR.widen;
  MIRROR.widen = 1.02;
  const planned = planProbes(eyeAt, viewOf, state.line, state.top, pixels);
  MIRROR.widen = widen;
  for (const probe of planned) {
    const [l, r, b, t] = probe.span;
    const grow = 0.05 * Math.max(r - l, t - b) + 0.02;
    const cam = probeCamera(probe.from, probe.axis ?? probe.n, [l - grow, r + grow, b - grow, t + grow], probe.near);
    fields.push(new THREE.Frustum().setFromProjectionMatrix(cam.viewProjection));
  }
  return fields;
}
let focal = 1000;
// A thing's bounds where it stands, into "ball": false when it has none.
function ballOf(object) {
  const geometry = object.geometry;
  if (!geometry) return false;
  // Copies set by instance are bounded all together (three keeps their sphere on the object).
  const owner = object.isInstancedMesh || object.isBatchedMesh ? object : geometry;
  if (!owner.boundingSphere) owner.computeBoundingSphere();
  if (!owner.boundingSphere) return false;
  ball.copy(owner.boundingSphere).applyMatrix4(object.matrixWorld);
  return true;
}
// What each of the pass's drawings can show, so that each draws only that. A drawing places a
// point at a turning spot in its own stretch of glass (and WARP.overlap past it), and the drawing
// of the spot left over at one where the way is longest. So a thing shows in a stretch only if
// the turn changes sign for it there, and in the left-over drawing only if the turn falls through
// nothing somewhere. Asked at spots along the glass in the window (laySeen), a thing by its bounds
// in plan, which make the turn that much less sure at each spot. The answer is a set of bits:
// 1 the stretch about the eye, 2 the stretch past it, 4 the stretch before it, 8 the spot left over.
// Three things more are known of the glass at each spot. Only an arc hollow toward the hall has
// a spot left over. An arc that bulges toward the hall (a corner of the gallery) shows the hall
// squeezed as narrow as the arc is tight: a thing that would show narrower there than
// MIRROR.warpLeast pixels is left out, as the pass leaves out what is too small to see. And the
// eye's line of sight turned at a spot of a hollow arc runs on as a chord of it, never further
// from the glass than the chord is deep ("reach"): what stands wholly further off has no turning
// spot there, however wide its bounds, and only its middle is asked.
const SEEN = 64;
const seenAt = { n: 0, s: new Float32Array(SEEN), x: new Float32Array(SEEN), z: new Float32Array(SEEN), tx: new Float32Array(SEEN), tz: new Float32Array(SEEN), own: new Float32Array(SEEN), off: new Float32Array(SEEN), bulge: new Float32Array(SEEN), reach: new Float32Array(SEEN), hollow: new Uint8Array(SEEN), lo: [0, 0, 0], hi: [0, 0, 0], asked: 15 };
const bends = new WeakMap();
function laySeen(split, from) {
  const line = state.warp.long;
  const a = from[0] * WARP.texel;
  const b = from[1] * WARP.texel;
  seenAt.lo = [split[0] - WARP.overlap, split[1] - WARP.overlap, -Infinity];
  seenAt.hi = [split[1] + WARP.overlap, Infinity, split[0] + WARP.overlap];
  seenAt.n = 0;
  if (!(b > a)) return;
  let pieces = bends.get(line);
  if (!pieces) bends.set(line, pieces = (line.pieces ?? []).map((piece) => ({ from: piece.s0, to: piece.s0 + piece.long, r: piece.r ?? 0, hollow: hollow(piece), bulge: piece.r && !hollow(piece) ? piece.r : 0 })));
  const n = Math.min(SEEN, Math.max(2, Math.ceil((b - a) / 1.5) + 1));
  for (let k = 0; k < n; k += 1) {
    const s = a + ((b - a) * k) / (n - 1);
    const [x, z, nx, nz] = line.at(s);
    if (nx * (eye.x - x) + nz * (eye.z - z) <= 0) continue;  // glass the eye is behind shows it nothing
    const i = seenAt.n;
    const away = Math.hypot(eye.x - x, eye.z - z) || 1;
    const piece = pieces.find((each) => s >= each.from && s <= each.to);
    seenAt.hollow[i] = piece?.hollow ? 1 : 0;
    seenAt.bulge[i] = piece?.bulge ?? 0;
    // The chord's depth, and a quarter more and a metre: the spots asked stand apart.
    const square = (nx * (eye.x - x) + nz * (eye.z - z)) / away;
    seenAt.reach[i] = piece?.hollow ? 1.25 * piece.r * (1 - Math.sqrt(Math.max(0, 1 - square * square))) + 1 : Infinity;
    seenAt.off[i] = away;
    seenAt.s[i] = s;
    seenAt.x[i] = x;
    seenAt.z[i] = z;
    seenAt.tx[i] = nz;
    seenAt.tz[i] = -nx;
    seenAt.own[i] = (nz * (eye.x - x) - nx * (eye.z - z)) / away;
    seenAt.n += 1;
  }
}
// Bounds in plan, asked at every "step"th spot and the last. Between two spots asked the turn
// changes sign if it is not above nothing at one and not below it at the other: the turning spot
// lies between them, in every stretch that reaches there. "size": the radius of the whole thing
// these bounds are part of, which is what must be wide enough to see in a bulging arc; "far":
// metres from the glass's line to the nearest of the bounds.
function seen(x, z, radius, step, size = radius, far = 0) {
  const q = seenAt;
  const last = q.n - 1;
  let bits = 0;
  let was = 0;
  let wasAt = 0;
  let above = false;
  for (let i = 0; i <= last; i = i < last ? Math.min(last, i + step) : i + 1) {
    const now = turnAt(i, x, z, radius, far);
    if (now === 4) return 15;
    if (!now) continue;
    const away = turnAway;
    if (((was & 1) && (now & 2)) || ((was & 2) && (now & 1))) {
      // Between spots asked far apart: closed in on, to the two spots it lies between.
      let a = wasAt;
      let b = i;
      let atA = was;
      let atB = now;
      while (b - a > 1) {
        const m = (a + b) >> 1;
        const mid = turnAt(m, x, z, radius, far);
        if (!mid || mid === 4) break;
        if (((atA & 1) && (mid & 2)) || ((atA & 2) && (mid & 1))) { b = m; atB = mid; } else if (((mid & 1) && (atB & 2)) || ((mid & 2) && (atB & 1))) { a = m; atA = mid; } else break;
      }
      const bulge = Math.max(q.bulge[a], q.bulge[b]);
      if (!bulge || (size * bulge * focal) / (q.off[i] * away) >= MIRROR.warpLeast) {
        for (let r = 0; r < 3; r += 1) if (q.s[b] >= q.lo[r] && q.s[a] <= q.hi[r]) bits |= 1 << r;
      }
    }
    if (!q.hollow[i]) above = false;
    else {
      if (above && (now & 1)) bits |= 8;
      if (now & 2) above = true;
    }
    if ((bits & q.asked) === q.asked) return bits;
    was = now;
    wasAt = i;
  }
  return bits;
}
// The turn for bounds in plan at the "i"th spot: 1 if it may be below nothing there, 2 if above,
// 3 either; 0 when all of the thing is behind the glass there, 4 when it reaches the spot itself.
let turnAway = 1;
function turnAt(i, x, z, radius, far) {
  const q = seenAt;
  const dx = x - q.x[i];
  const dz = z - q.z[i];
  const away = Math.sqrt(dx * dx + dz * dz);
  turnAway = away;
  if (away <= radius) return 4;
  if (q.tx[i] * dz - q.tz[i] * dx < -radius) return 0;
  const g = q.own[i] + (q.tx[i] * dx + q.tz[i] * dz) / away;
  const unsure = far > q.reach[i] ? 0 : radius / away + 0.03;
  return (g <= unsure ? 1 : 0) | (g >= -unsure ? 2 : 0);
}
function seenOf(object) {
  if (!ballOf(object)) return 15;
  const depth = depthOf.line === state.line ? depthOf.at : null;
  return seen(ball.center.x, ball.center.z, ball.radius, 1, ball.radius, depth ? Math.abs(depth(ball.center.x, ball.center.z)) - ball.radius : 0);
}
// The same for each mesh laid into a gathered one (gather.js lay keeps each one's stretch of it
// and its bounds), into parts.seen. One far from the glass is asked at fewer spots: the turn
// changes along the glass as slowly as the thing is far.
function seenParts(parts, size) {
  if (parts.line !== state.line) {
    const depth = depthOf.line === state.line ? depthOf.at : null;
    parts.step = new Uint8Array(parts.n);
    parts.seen = new Uint8Array(parts.n);
    parts.far = new Float32Array(parts.n);
    for (let i = 0; i < parts.n; i += 1) {
      const far = depth ? Math.abs(depth(parts.ball[i * 3], parts.ball[i * 3 + 1])) - parts.ball[i * 3 + 2] : 0;
      parts.far[i] = far;
      parts.step[i] = Math.max(1, Math.min(8, Math.floor(far / 6)));
    }
    parts.line = state.line;
  }
  for (let i = 0; i < parts.n; i += 1) parts.seen[i] = seen(parts.ball[i * 3], parts.ball[i * 3 + 1], parts.ball[i * 3 + 2], parts.step[i], size, parts.far[i]);
}
// Of a gathered mesh, the stretches a drawing ("bit") can show: null when all of it; else the
// runs to draw, as groups for three, none of them when nothing of it shows.
function runsOf(parts, bit) {
  const runs = [];
  let open = null;
  let kept = 0;
  for (let i = 0; i < parts.n; i += 1) {
    if (!(parts.seen[i] & bit)) { open = null; continue; }
    kept += 1;
    if (open && open.start + open.count === parts.start[i]) open.count += parts.count[i];
    else runs.push(open = { start: parts.start[i], count: parts.count[i], materialIndex: 0 });
  }
  return kept === parts.n ? null : runs;
}
function canShow(object) {
  if (!ballOf(object)) return true;
  // The glass shows nothing larger than half again its size seen straight (the way round is
  // never shorter than the straight one; the hollow glass enlarges at most so much near the eye).
  if (!object.isPoints && (1.5 * ball.radius * focal) / Math.max(0.1, ball.center.distanceTo(eye)) < MIRROR.warpLeast) return false;
  for (const field of fields) if (field.intersectsSphere(ball)) return true;
  return false;
}
// A hull of glass as the pass draws it. three shows such a material what lies behind it from a
// second drawing of everything solid, read where the hull stands on the screen: in this pass,
// where every point is moved, that place is not where the hull is drawn, and the second drawing
// doubled the pass. So here it is clear glass: what the picture holds behind it shows as it is,
// and the hull adds its shine (its reflections and its film) to it.
let warpRenderer = null;
const clears = new WeakMap();
function clearOf(material) {
  let twin = clears.get(material);
  if (!twin) {
    hookMaterial(material, warpRenderer);
    twin = material.clone();
    twin.transmission = 0;
    twin.color.setRGB(0, 0, 0);
    twin.blending = THREE.AdditiveBlending;
    twin.onBeforeCompile = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    twin.customProgramCacheKey = () => key;
    hookMaterial(twin, warpRenderer);
    clears.set(material, twin);
  }
  twin.opacity = material.opacity;
  twin.visible = material.visible;
  return twin;
}
// The hall's still meshes, gathered for the pass (gather.js).
export const gather = createGather({ cutOf: (object) => cutOf(object), hook: (material) => hookMaterial(material, warpRenderer), own: ownShader });
const gone = [];
const clad = [];
const drawnAlone = [];     // what the pass draws by itself, and
const drawnGathered = [];  // the gathered meshes it draws: asked again for each further drawing
const held = [];
const aloneSeen = [];      // what each of drawnAlone can show in (seen's bits)
const none = [];
const inPart = [];         // gathered meshes drawn in part in a drawing: [mesh, its material, its groups]
let culled = 0;
// A thing the pass draws by itself: left out if the glass cannot show it or it cannot be moved,
// its faces cut finer if they need it.
function loose(object) {
  const material = object.material;
  if (MIRROR.warpCull && (object.isMesh || object.isLine || object.isPoints || object.isSprite) && !object.children.length && !canShow(object)) { unseen.push(object); culled += 1; if (object.frustumCulled) turned.push(object); return; }
  if (material) {
    const left = unseen.length;
    if (Array.isArray(material)) { for (const each of material) if (!hookMaterial(each, warpRenderer)) { unseen.push(object); break; } }
    else if (!hookMaterial(material, warpRenderer)) unseen.push(object);
    else if (MIRROR.warpClear && material.transmission > 0 && object.isMesh) { clad.push([object, material]); object.material = clearOf(material); }
    if (unseen.length === left) drawnAlone.push(object);
  }
  if (object.frustumCulled) turned.push(object);
  if (object.isMesh && !object.isSkinnedMesh && !object.isBatchedMesh && object.geometry) {
    const made = cutOf(object);
    if (made) swapped.push([object, object.geometry, made]);
  }
}
// Down through all that is shown: each mesh either taken to be drawn gathered with the rest of
// its root (a ship, or the hall for all that is no ship's) or drawn by itself. "order" is the
// group order three sorts by.
function walk(object, root, order) {
  if (!object.visible) return;
  if (object.isGroup) order = object.renderOrder;
  if (root !== null && object.userData.spec) root = gather.rootOf(object);
  if (object.material || object.isMesh || object.isLine || object.isPoints || object.isSprite) {
    // Billboards turn and grow for the current view, so keep their transforms out of static batches.
    if ((object.layers.mask & reflectionLayers) && (root === null || object.layers.isEnabled(LABELS) || !gather.take(object, root, order))) loose(object);
  }
  const children = object.children;
  for (let i = 0, n = children.length; i < n; i += 1) walk(children[i], root, order);
}
const showGathered = (mesh) => {
  if (MIRROR.warpCull && !canShow(mesh)) return false;
  drawnGathered.push(mesh);
  return true;
};
// All drawings for a new view share one frame and one depth buffer. An idle refresh
// can accumulate in the multisample buffer while the glass reads its last resolved copy.
let job = null;
function drawWarp(renderer, scene, camera, stretches, refresh) {
  warpRenderer = renderer;
  const warp = state.warp;
  const u = warpUniforms;
  u.uMirrorLine.value = warp.line.texture;
  u.uMirrorWin.value.set(0, 0, warp.line.count, MIRROR.warpFull ? 1 : 0);
  turned.length = 0;
  unseen.length = 0;
  swapped.length = 0;
  const t0 = performance.now();
  renderer.getDrawingBufferSize(screen);
  focal = screen.y / (2 * Math.tan(((camera.fov ?? 60) * Math.PI) / 360));
  seenThrough(eye, view, screen.x);
  const t1 = performance.now();
  const units = state.holograms().filter((unit) => unit?.root);
  for (const unit of units) unit.root.traverse((object) => { if (object.material) for (const material of [].concat(object.material)) hookMaterial(material, renderer); });
  const solid = units.filter((unit) => unit.solid).reduce((set, unit) => solidOf(unit.root, set), new Set());
  const hidden = state.hide.filter((group) => group.visible);
  for (const group of hidden) group.visible = false;
  culled = 0;
  gone.length = 0;
  clad.length = 0;
  drawnAlone.length = 0;
  drawnGathered.length = 0;
  // Every part of the hall where it stands now, before any is cut or asked what the glass shows
  // of it: three sets each part's place only as it draws, and a part first met here in the frame
  // it was added (the hall's floor, when the fleet is laid) would be cut for the wrong place.
  const autoUpdate = scene.matrixWorldAutoUpdate;
  if (autoUpdate) scene.updateMatrixWorld();
  scene.matrixWorldAutoUpdate = false;
  gather.begin(solid);                              // the holograms' solid materials are changed one by one below: each keeps its own draw
  walk(scene, GATHER.on ? gather.rootOf(scene) : null, 0);
  gather.settle(showGathered, loose, gone);
  scene.matrixWorldAutoUpdate = autoUpdate;
  // As found, until a drawing is made (dress).
  for (const group of hidden) group.visible = true;
  for (const [object, material] of clad) object.material = material;
  warpStats.culled = culled;
  warpStats.gather = { ...gather.stats };
  warpStats.unseen = unseen.filter((object) => object.material && ![].concat(object.material).every((material) => hookMaterial(material))).map((object) => [].concat(object.material).map((material) => material.name || material.type).join('+') + ':' + (object.name || object.parent?.name || ''));
  warpStats.cut = swapped.length;
  const t2 = performance.now();
  // The drawings, all into the one picture with its one depth (each point's depth is the length
  // of its whole way, so of two things on one line of sight the nearer shows whichever drawing
  // placed it). Where a stretch of glass past the one about the eye is in view (splitSpots): the
  // turning spot left over, then the one in each such stretch, then the one in the stretch about
  // the eye, each drawn only of what it can show (laySeen). What is drawn further along a line of
  // sight is drawn first, so what is see-through lies over it. Where the path is longest the
  // picture is turned round once more: its faces are not turned over.
  // Places along the glass are metres of the line carried on past its ends (carriedOn), and the
  // glass's own ends are the ends of a stretch that is not parted: a spot past them is taken only
  // by a point with none on the glass itself.
  const split = MIRROR.second ? splitSpots(warp.long, eye.x, eye.z) : [-1e9, 1e9];
  const drawings = [];
  const own = [WARP.overlap, WARP.overlap + state.line.length];
  for (const stretch of stretches) {
    const lo = stretch.lo + own[0];
    const hi = stretch.hi + own[0];
    const from = [Math.max(0, lo - WARP.margin) / WARP.texel, Math.min(warp.long.length, hi + WARP.margin) / WARP.texel];
    const sides = [];
    if (split[1] < hi) sides.push(1);
    if (split[0] > lo) sides.push(2);
    const parted = sides.length > 0;
    const ends = parted ? split.map((s) => Math.abs(s) < 1e8 ? s / WARP.texel : s) : own.map((s) => s / WARP.texel);
    const range = { from, ends, parted, cull: parted && MIRROR.warpCull, asked: 0 };
    if (parted) {
      drawings.push({ range, pick: 3, side: sides[0], turned: false });
      range.asked |= 8;
    }
    for (const side of sides) {
      drawings.push({ range, pick: side, side, turned: true });
      range.asked |= 1 << side;
    }
    // A disconnected stretch may lie wholly beyond the primary image's search.
    // Skip its empty map and scene draw while keeping the image at that end of the glass.
    if (from[0] * WARP.texel <= split[1] + WARP.overlap && from[1] * WARP.texel >= split[0] - WARP.overlap) {
      drawings.push({ range, pick: 0, side: 0, turned: true });
      range.asked |= 1;
    }
    drawings[drawings.length - 1].lastInRange = true;
  }
  const spread = refresh && drawings.length > 1 && MIRROR.secondSpread && MIRROR.secondOnly === null
    && renderer.capabilities?.maxSamples !== 0 && !renderer.extensions?.has('WEBGL_multisampled_render_to_texture');
  let seer = camera;
  if (spread) {
    seer = camera.clone(false);
    seer.matrixAutoUpdate = false;
    seer.matrixWorldAutoUpdate = false;
  }
  job = {
    camera: seer, eye: eye.clone(), view: view.clone(), win: u.uMirrorWin.value.toArray(), rect: state.glassRect.slice(),
    units, hidden, light: [...solid].map((material) => [material, material.depthWrite]),
    split, drawings, spread, next: 0,
    ms: { plan: t1 - t0, walk: t2 - t1, setup: 0, maps: 0, render: 0, second: 0 }, drawn: 0, triangles: 0,
    second: { drawings: drawings.length - 1, drawn: 0, shown: 0, triangles: 0, cull: 0, each: [] },
  };
  stepWarp(renderer, scene);
}
function setWarpWindow(uniforms, { range, pick }) {
  uniforms.uMirrorWin.value.x = range.from[0];
  uniforms.uMirrorWin.value.y = range.from[1];
  uniforms.uMirrorPick.value.set(range.ends[0], range.ends[1], pick, range.parted ? 1 : 0);
}

// The next drawing of the pass in the making (all of them, when it is made in one frame): the hall
// dressed as the pass draws it, the drawing made, and the hall left as found.
function stepWarp(renderer, scene) {
  warpRenderer = renderer;
  const warp = state.warp;
  const u = warpUniforms;
  const outer = state.materials.outer.uniforms;
  const { camera, drawings, second } = job;
  const first = job.next === 0;
  const t2 = performance.now();
  eye.copy(job.eye);
  view.copy(job.view);
  u.uMirrorLine.value = warp.line.texture;
  u.uMirrorWin.value.fromArray(job.win);
  for (const group of job.hidden) group.visible = false;
  for (const [object, , made] of swapped) object.geometry = made;
  for (const [material] of job.light) material.depthWrite = true;
  for (const object of turned) object.frustumCulled = false;
  for (const object of unseen) object.visible = false;
  for (const object of gone) object.visible = false;
  for (const [object, material] of clad) object.material = clearOf(material);
  const autoUpdate = scene.matrixWorldAutoUpdate;
  scene.matrixWorldAutoUpdate = false;              // every part of the hall stands where the pass found it
  scene.add(gather.group);
  // The shadows wait for the owner's own view: drawn here they would be cast by what this pass shows.
  const shadows = renderer.shadowMap;
  const shadowsDue = !!shadows?.needsUpdate;
  if (shadowsDue) shadows.needsUpdate = false;
  const background = scene.background;
  scene.background = null;
  const before = renderer.getRenderTarget();
  const xr = renderer.xr.enabled;
  renderer.xr.enabled = false;
  const camLayers = camera.layers.mask;
  camera.layers.mask = reflectionLayers;
  const clear = renderer.getClearColor(new THREE.Color());
  const alpha = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  const rendererState = renderer.state;
  const setMaterial = rendererState.setMaterial;
  const turnedOver = (material, frontFaceCW) => setMaterial(material, !frontFaceCW);
  u.uMirrorOn.value = MIRROR.warpLoose ? 2 : 1;
  outer.uSelf.value = 1;
  const keep = outer.uWarp.value;
  outer.uWarp.value = null;
  const target = warp.target;
  const autoClear = renderer.autoClear;
  renderer.autoClear = false;
  const t3 = performance.now();
  let done = false;
  let failed = false;
  try {
    if (first) {
      // Each drawing's map of where a point lands, all before the picture is begun.
      drawings.forEach((drawing, slot) => {
        setWarpWindow(u, drawing);
        drawing.map = drawMap(renderer, eye, slot);
      });
      const [x0, y0, x1, y1] = job.rect;
      target.scissor.set(x0, y0, x1 - x0, y1 - y0);
      target.scissorTest = true;
      renderer.setRenderTarget(target);
      renderer.clear();
    } else renderer.setRenderTarget(target);
    const timed = MIRROR.secondTimed ? renderer.getContext?.() : null;
    if (timed) timed.finish();
    const info = renderer.info;
    const t35 = performance.now();
    if (first) job.ms.maps = t35 - t3;
    for (const until = job.spread ? job.next + 1 : drawings.length; job.next < until; job.next += 1) {
      const drawing = drawings[job.next];
      if (MIRROR.secondOnly !== null && drawing.pick !== MIRROR.secondOnly && !(MIRROR.secondOnly === 1 && drawing.pick === 2)) continue;
      const began = performance.now();
      setWarpWindow(u, drawing);
      const { range } = drawing;
      if (range.cull && job.culledRange !== range) {
        laySeen(job.split, range.from);
        seenAt.asked = range.asked;
        aloneSeen.length = 0;
        for (const object of drawnAlone) aloneSeen.push(object.visible ? seenOf(object) : 0);
        for (const mesh of drawnGathered) {
          if (!mesh.visible) continue;
          const parts = mesh.geometry.userData.parts;
          if (parts) seenParts(parts, ballOf(mesh) ? ball.radius : Infinity);
          else mesh.userData.seen = seenOf(mesh);
        }
        job.culledRange = range;
      }
      u.uMirrorMap.value = drawing.map;
      rendererState.setMaterial = drawing.turned ? turnedOver : setMaterial;
      held.length = 0;
      inPart.length = 0;
      if (range.cull) {
        // Only what this drawing can show: a thing drawn by itself whole or not at all, a gathered
        // mesh by the stretches of it that can.
        const bit = [1, 2, 4, 8][drawing.pick];
        drawnAlone.forEach((object, i) => {
          if (!object.visible) return;
          if (aloneSeen[i] & bit) { if (drawing.pick) second.shown += 1; return; }
          object.visible = false;
          held.push(object);
        });
        for (const mesh of drawnGathered) {
          if (!mesh.visible) continue;
          const parts = mesh.geometry.userData.parts;
          const runs = parts ? runsOf(parts, bit) : (mesh.userData.seen & bit) ? null : none;
          if (runs && !runs.length) { mesh.visible = false; held.push(mesh); continue; }
          if (drawing.pick) second.shown += 1;
          if (!runs) continue;
          inPart.push([mesh, mesh.material, mesh.geometry.groups]);
          if (mesh.material.transparent || mesh.material.wireframe) {
            mesh.geometry.groups = runs;
            mesh.material = [mesh.material];
          } else {
            // All these triangles share the same opaque material. Submit their original
            // index ranges together, in order, without copying the geometry or changing detail.
            mesh._multiDrawStarts ??= new Int32Array(parts.n);
            mesh._multiDrawCounts ??= new Int32Array(parts.n);
            const stride = mesh.geometry.index.array.BYTES_PER_ELEMENT;
            for (let i = 0; i < runs.length; i += 1) {
              mesh._multiDrawStarts[i] = runs[i].start * stride;
              mesh._multiDrawCounts[i] = runs[i].count;
            }
            mesh._multiDrawCount = runs.length;
          }
        }
        second.cull += performance.now() - began;
      }
      target.resolveColorBuffer = job.next === drawings.length - 1 || MIRROR.secondOnly !== null;
      // Counted for this drawing alone, whether three counts by the drawing or by the frame (main.js).
      const calls = info.autoReset ? 0 : info.render.calls;
      const faces = info.autoReset ? 0 : info.render.triangles;
      try {
        renderer.render(scene, camera);
      } finally {
        for (const object of held) object.visible = true;
        for (const [mesh, material, groups] of inPart) {
          mesh._multiDrawCount = 0;
          mesh.material = material;
          mesh.geometry.groups = groups;
        }
      }
      if (timed) timed.finish();
      const mine = { pick: drawing.pick, side: drawing.side, drawn: info.render.calls - calls, triangles: info.render.triangles - faces, ms: +(performance.now() - began).toFixed(2) };
      job.drawn += mine.drawn;
      job.triangles += mine.triangles;
      second.each.push(mine);
      if (drawing.lastInRange || MIRROR.secondOnly !== null) for (const unit of job.units) unit.draw?.(renderer, camera);
      if (drawing.side) { second.drawn += mine.drawn; second.triangles += mine.triangles; job.ms.second += performance.now() - began; }
    }
    done = job.next >= drawings.length;
    job.ms.setup += t3 - t2;
    job.ms.render += performance.now() - t3;
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    target.resolveColorBuffer = true;
    // The hall as it was found.
    scene.matrixWorldAutoUpdate = autoUpdate;
    renderer.autoClear = autoClear;
    outer.uWarp.value = keep;
    outer.uSelf.value = 0;
    u.uMirrorOn.value = 0;
    rendererState.setMaterial = setMaterial;
    renderer.setClearColor(clear, alpha);
    renderer.setRenderTarget(before);
    camera.layers.mask = camLayers;
    renderer.xr.enabled = xr;
    scene.background = background;
    if (shadowsDue) shadows.needsUpdate = true;
    scene.remove(gather.group);
    for (const [object, material] of clad) object.material = material;
    for (const object of gone) object.visible = true;
    for (const group of job.hidden) group.visible = true;
    for (const object of unseen) object.visible = true;
    for (const object of turned) object.frustumCulled = true;
    for (const [object, geometry] of swapped) object.geometry = geometry;
    for (const [material, write] of job.light) material.depthWrite = write;
    if (failed) job = null;
  }
  if (!done) return;
  // The picture is whole: the glass shows it from now on, as seen from where the pass was begun.
  second.cull = +second.cull.toFixed(2);
  warpStats.ms = Object.fromEntries(Object.entries(job.ms).map(([key, value]) => [key, +value.toFixed(2)]));
  warpStats.drawn = job.drawn;
  warpStats.triangles = job.triangles;
  warpStats.second = second;
  outer.uWarp.value = warp.target.texture ?? keep;
  outer.uWarpView.value.copy(job.view);
  outer.uWarpSize.value.set(warp.target.width, warp.target.height);
  // Where the glass shows open sky, sample the hall's background in the reflected direction.
  outer.uSky.value = skyOf(renderer, scene, background);
  outer.uSkyOn.value = 1;
  job = null;
}

// The glass's line carried straight on past both its ends, for the pass's search alone. A face
// of the hall that the end of the glass shows only part of has corners whose spots lie past it:
// with no line there they had no place, and the whole face was dropped, so the picture ended in
// a torn edge short of the glass's. Its metres run from WARP.overlap before the glass's own.
function carriedOn(line) {
  const past = WARP.overlap;
  const end = (s, inward) => {
    const [x, z, nx, nz] = line.at(s);
    const [x1, z1] = line.at(s + inward * 0.01);
    const long = Math.hypot(x - x1, z - z1) || 1;
    return (u) => [x + ((x - x1) * u) / long, z + ((z - z1) * u) / long, nx, nz];
  };
  const before = end(0, 1);
  const after = end(line.length, -1);
  return {
    length: line.length + 2 * past,
    pieces: line.pieces?.map((piece) => ({ ...piece, s0: piece.s0 + past })),
    at: (s) => (s < past ? before(past - s) : s > past + line.length ? after(s - past - line.length) : line.at(s - past)),
  };
}

// The visible glass must be complete for this view before the main scene draws. Only a
// refresh of a picture already shown from this camera can be shared across frames.
const seenView = new THREE.Matrix4();
function tickWarp(renderer, scene, camera) {
  renderer.getDrawingBufferSize(screen);
  let warp = state.warp;
  if (!warp) warp = state.warp = { target: null, line: null, of: null };
  if (!warp.target || warp.target.width !== screen.x || warp.target.height !== screen.y) {
    warp.target?.dispose();
    warp.target = warpTarget(screen.x, screen.y);
    warp.fresh = false;
    job = null;
  }
  if (warp.of !== state.line) {
    warp.line?.texture.dispose();
    warp.long = carriedOn(state.line);
    warp.line = lineTexture(warp.long);
    const n = Math.max(1, Math.ceil(state.line.length / 0.25));
    warp.columns = Array.from({ length: n + 1 }, (_, i) => {
      const s = state.line.length * i / n;
      return [s, ...state.line.at(s)];
    });
    warp.of = state.line;
    warp.fresh = false;
    job = null;
  }
  camera.updateMatrixWorld();
  camera.getWorldPosition(eye);
  view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const outer = state.materials.outer.uniforms;
  outer.uWarpOn.value = 1;
  warp.frames = (warp.frames ?? 0) + 1;
  const refresh = warp.fresh && seenView.equals(view);
  if (job && refresh) {
    stepWarp(renderer, scene);
    return true;
  }
  job = null;
  if (refresh && warp.frames < (state.stirred ? MIRROR.warpEvery : MIRROR.warpIdle)) return false;
  const stretches = inView(eye, view);
  state.stirred = false;
  warp.fresh = false;
  warp.frames = 0;
  if (stretches) drawWarp(renderer, scene, camera, stretches, refresh);
  seenView.copy(view);
  warp.fresh = true;
  return !!stretches;
}
// Each frame, before the world is drawn: plan the probes if they are due, and take the next few
// of those being taken. "camera" is the owner's eye; "moving" that something in the hall moves.
// Gives whether a probe was drawn.
export function tickMirror(renderer, scene, camera, seconds, moving = false) {
  if (moving) state.stirred = true;
  if (!MIRROR.on || !renderer || !state.line || !state.materials) return false;
  cutting(renderer);
  if (MIRROR.warp) return tickWarp(renderer, scene, camera);
  state.materials.outer.uniforms.uWarpOn.value = 0;
  if (!state.targets) {
    state.targets = [target(), target()];
    state.scratch = scratch();
    for (const made of state.targets) renderer.initRenderTarget(made);
  }
  let planned = null;
  if (!state.taking) {
    camera.updateMatrixWorld();
    camera.getWorldPosition(eye);
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const shown = state.shown;
    // Taken again when the owner has moved, when the view has turned to glass no probe covers,
    // and when something in the hall has moved since the probes shown were begun (a ship towed,
    // sliding to a new berth, taking off): one set after another while it moves, and one more
    // once it has stopped. Each probe sees the whole hall through its stretch of glass, so
    // whatever moves there is in its view. On a turn alone the probes shown are kept and only
    // those for the glass newly in view are drawn (extend).
    const step = Math.max(MIRROR.move, MIRROR.drift * (shown?.gap ?? 0));
    // Coverage is asked again only once the view has turned a degree since it was last found whole.
    camera.getWorldQuaternion(facing);
    const turned = !state.facing || state.facing.angleTo(facing) > 0.0175;
    const moved = !shown || shown.eye.distanceTo(eye) > step || state.stirred;
    const bare = !moved && turned && !covered(shown.probes, eye, view);
    if (!moved && !bare && turned) state.facing = facing.clone();
    if (!moved && !bare) return false;
    renderer.getDrawingBufferSize(screen);
    planned = planProbes(eye, view, state.line, state.top, screen.x);
    const grown = bare ? extend(shown, planned) : null;
    if (grown && !grown.length) {
      state.facing = facing.clone();
      return false;
    }
    state.stirred = false;
    state.facing = null;
    if (grown) state.taking = { probes: grown, next: 0, eye: shown.eye.clone(), at: seconds, gap: shown.gap };
  }
  if (!state.taking) {
    const probes = layProbes(planned);
    // The eye's distance from the nearest glass a probe serves (its point, the eye's mirror image
    // there, lies as far from the glass's middle point as the eye does).
    const gap = probes.reduce((least, probe) => Math.min(least, probe.from.distanceTo(probe.c)), Infinity);
    state.taking = { probes, next: 0, eye: eye.clone(), at: seconds, gap: Number.isFinite(gap) ? gap : 0 };
    if (!probes.length) {
      swapIn();
      return false;
    }
  }
  const job = state.taking;
  let drawn = 0;
  let count = 0;
  while (job.next < job.probes.length && count < MIRROR.each && (count === 0 || drawn < MIRROR.budget)) {
    const probe = job.probes[job.next];
    job.next += 1;
    if (probe.old) {
      copyProbe(renderer, probe);
      continue;
    }
    drawProbe(renderer, scene, probe, state.targets[1], job);
    drawn += probe.size[0] * probe.size[1];
    count += 1;
  }
  if (job.next === job.probes.length) swapIn();
  return true;
}

// For checks from outside: the probes shown (their points, the glass's point and normal at their
// middle, their fields and sizes, the stretch of glass each serves, and how far the farthest of
// its points' mirror images of the eye lies from its point), when and from where they were taken,
// and whether more are being taken.
export function mirrorReport() {
  const shown = state.shown;
  return {
    glass: state.meshes.length,
    length: state.line?.length ?? 0,
    shown: shown && {
      at: shown.at,
      eye: shown.eye.toArray(),
      probes: shown.probes.map((p) => ({ from: p.from.toArray(), c: p.c.toArray(), n: p.n.toArray(), span: p.span, size: p.size, run: p.run, off: p.off })),
    },
    taking: !!state.taking,
  };
}
