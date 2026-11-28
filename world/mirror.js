// The crew gallery's one-way glass, as the plaza sees it: a dark mirror that reflects the hall
// where a real mirror would put it. Every pane is flat, so what it shows the eye is the hall seen
// from the eye's mirror image across the pane's plane. That picture is taken here, with its
// depth, from the mirror image of the eye across the pane the owner faces, and each pane's
// glass finds what it reflects in it by walking its reflected ray through that depth. For the
// faced pane the answer is exact (its reflected rays all start at the capture's point); for its
// neighbours the depth puts each thing where it stands, so nothing swims as the owner walks;
// only what the capture's point could not see is guessed.
//
// The capture is five views from that point, kept in one colour and depth texture: one straight
// through the pane, and the hall-side halves of the four round it (behind the pane is never
// reflected). It is taken again only when the owner has moved or turned to another pane (a ship
// towed past while the owner stands still is not followed: a capture costs a whole hall drawn),
// one view a frame into a second texture, which takes over once all five are in. Each view is
// drawn with 4x multisampling into a scratch the size of one view, then copied into place, so
// only that one scratch carries the samples. The gallery itself (bays.js) is left out of the
// capture: the glass reflects the plaza's side, and the frames proud of it, seen edge-on from
// the capture's point, would cut thin false walls into every ray that passes behind them. From
// inside the gallery the glass is all but clear.
import { THREE } from '../storyboard/rig.js';

export const MIRROR = {
  face: 1024,                                       // pixels across a capture view, edge to edge
  pad: 8,                                           // pixels of margin round each view, so filtering never reads past its edge
  near: 0.1,                                        // metres: the capture's near and far planes
  far: 1500,
  move: 0.4,                                        // metres the mirror image of the eye moves before the capture is taken again
  cone: 1.05,                                       // radians off the view's middle within which a pane counts as faced
  steps: 26,                                        // samples along a reflected ray, then
  refine: 8,                                        // secant steps where it meets the hall
  f0: 0.32,                                         // the glass's reflectance face-on, and
  f90: 0.94,                                        // at grazing (Schlick's Fresnel between them)
  tint: [0.86, 0.93, 1.0],                          // the coating's cool cast on what it reflects
  base: [0.0035, 0.005, 0.0075],                    // the dark room behind the glass, faintly through it
};

// The five views of a capture in a pane's own frame (right, up, n: n out of the pane toward the
// hall): which way each looks, which way is up in it, and the share of its field it covers, as
// [left, right, bottom, top] tangents. The four round the middle keep only the half toward n.
const VIEWS = [
  { look: 'n', up: 'up', span: [-1, 1, -1, 1] },
  { look: 'right', up: 'up', span: [0, 1, -1, 1] },
  { look: '-right', up: 'up', span: [-1, 0, -1, 1] },
  { look: 'up', up: 'n', span: [-1, 1, 0, 1] },
  { look: '-up', up: 'n', span: [-1, 1, 0, 1] },
];

// Where each view lies in the capture texture, in pixels [x, y, w, h], and the texture's size,
// for views "size" pixels across with "pad" pixels of margin, all at the same pixels per tangent.
export function atlasOf(size = MIRROR.face, pad = MIRROR.pad) {
  const half = size / 2 + pad;
  const rects = [
    [0, 0, size, size],
    [size, 0, half, size],
    [size + half, 0, half, size],
    [size + 2 * half, 0, size, half],
    [size + 2 * half, half, size, half],
  ];
  return { rects, w: 2 * size + 2 * half, h: size + 2 * pad, size, pad };
}

const vec = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(a[0], a[1], a[2]));
const pick = (frame, name) => (name[0] === '-' ? frame[name.slice(1)].clone().negate() : frame[name].clone());

// A pane's frame from its normal n (out toward the hall): right and up in its plane, up as near
// the world's up as it can be.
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

// Which of a capture's views holds the direction d from its point, in the frame's terms.
export function viewOf(d, frame) {
  const D = vec(d);
  const a = D.dot(frame.right);
  const b = D.dot(frame.up);
  const c = D.dot(frame.n);
  if (c >= Math.abs(a) && c >= Math.abs(b)) return 0;
  if (Math.abs(a) >= Math.abs(b)) return a > 0 ? 1 : 2;
  return b > 0 ? 3 : 4;
}

// Each view's camera for a capture at "from" in "frame": its turn (a quaternion), its projection
// (margins included) and its place in the texture. The same matrices draw the views and look
// them up, so the two always agree.
export function viewsOf(from, frame, atlas = atlasOf(), near = MIRROR.near, far = MIRROR.far) {
  const F = vec(from);
  const unit = (atlas.size - 2 * atlas.pad) / 2;    // pixels per unit of tangent
  const m = atlas.pad / unit;                       // the margin, in tangents
  return VIEWS.map((view, i) => {
    const look = pick(frame, view.look);
    const up = pick(frame, view.up);
    const right = new THREE.Vector3().crossVectors(look, up).normalize();
    const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, look.clone().negate()));
    const [l, r, b, t] = view.span;
    const projection = new THREE.Matrix4().makePerspective((l - m) * near, (r + m) * near, (t + m) * near, (b - m) * near, near, far);
    const inverse = new THREE.Matrix4().compose(F, turn, new THREE.Vector3(1, 1, 1)).invert();
    return { turn, projection, viewProjection: projection.clone().multiply(inverse), rect: atlas.rects[i] };
  });
}

// Where the world point p falls in a capture: the texture's uv and the point's depth along that
// view's line of sight. The shader does the same.
export function lookUp(p, from, frame, views, atlas = atlasOf()) {
  const P = vec(p);
  const i = viewOf(P.clone().sub(vec(from)), frame);
  const c = new THREE.Vector4(P.x, P.y, P.z, 1).applyMatrix4(views[i].viewProjection);
  const [x, y, w, h] = views[i].rect;
  const ndc = [c.x, c.y].map((v) => Math.min(1, Math.max(-1, v / Math.max(c.w, 1e-4))));
  return { view: i, uv: [(x + (ndc[0] * 0.5 + 0.5) * w) / atlas.w, (y + (ndc[1] * 0.5 + 0.5) * h) / atlas.h], depth: c.w };
}

// The k-th sample's distance along a reflected ray: from 6 cm to 900 m, closer together near.
export const stepAt = (k, steps = MIRROR.steps) => 0.06 * Math.pow(15000, k / (steps - 1));

// How far behind a surface a ray may be found and still be on it, at distance t along the ray.
export const thickness = (t) => 0.12 + 0.05 * t;

// The gap the walk carries on by: the depth held less the ray's own, except that a ray further
// behind what the capture shows than that thing's thickness has gone past it (behind a post, a
// rail, a sign), and counts as clear. Going behind at all from clear is still a crossing to look
// at; this only says whether the ray was clear before the next one.
export const seenGap = (real, t) => (real < -thickness(t) ? 2 * thickness(t) : real);

// What a reflected ray from s along r meets, found as the shader finds it: samples further and
// further along it until it passes behind the depth the capture holds there (depthAt(uv, view)),
// then secant steps onto that surface (Illinois's: an end kept twice has its gap halved, so the
// steps close in even across the seam between two views, where the gap jumps). A capture holds only the front of each thing, so a ray
// that only passes behind something thin (a post, a rail) is told by the gap that is left after
// the steps: onto a real surface it closes, behind an edge it stays wide, and the walk goes on.
// A ray that ends the walk behind something (under the floor, past a grazed edge) is taken to
// meet the first thing it went behind. What shows nearer than the ray where it leaves the glass
// stands beside it, not on it: nothing counts until the ray is first clear of it. Gives the distance along the ray and the uv to read.
export function march(s, r, depthAt, from, frame, views, atlas = atlasOf(), steps = MIRROR.steps, refine = MIRROR.refine) {
  const S = vec(s);
  const R = vec(r).normalize();
  const gap = (t) => {
    const hit = lookUp(S.clone().addScaledVector(R, t), from, frame, views, atlas);
    const real = depthAt(hit.uv, hit.view) - hit.depth;
    return { real, gap: seenGap(real, t), uv: hit.uv };
  };
  let t0 = 0;
  let g0 = gap(0);
  let first = null;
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
      if (Math.min(ra, -rb) < thickness(at)) return { t: at, uv, hit: true };
      first ??= { t: at, uv, hit: true };
    } else if (g.gap < 0) {
      return { t, uv: g.uv, hit: true };
    }
    t0 = t;
    g0 = g;
  }
  if (g0.real < 0 && first) return first;
  return { t: Infinity, uv: g0.uv, hit: false };
}

// The pane the eye faces: of those whose mirror side is toward it and whose middle is within
// MIRROR.cone of where it looks, the nearest the middle of the view (a little for nearness too);
// null if none is. "panes" are { c, n }; "look" is a unit vector.
export function facedPane(eye, look, panes) {
  let best = null;
  let bestScore = Infinity;
  panes.forEach((pane, i) => {
    const to = new THREE.Vector3().subVectors(vec(pane.c), vec(eye));
    const far = to.length();
    if (far < 1e-3 || vec(pane.n).dot(to) > -0.05) return;
    const off = Math.acos(Math.min(1, Math.max(-1, to.dot(vec(look)) / far)));
    if (off > MIRROR.cone) return;
    const score = off + far * 0.002;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
}

// The glass's outer face: reads the capture as above, then lays it on the dark glass with the
// coating's tint and Fresnel. For checks, uRaw 1 shows the reflection alone and 2 a flat marker
// colour, to tell which pixels are glass.
function outerMaterial() {
  const atlas = atlasOf();
  return new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uColor: { value: null },
        uDepth: { value: null },
        uView: { value: Array.from({ length: 5 }, () => new THREE.Matrix4()) },
        uRect: { value: atlas.rects.map(([x, y, w, h]) => new THREE.Vector4(x / atlas.w, y / atlas.h, w / atlas.w, h / atlas.h)) },
        uFrom: { value: new THREE.Vector3() },
        uRight: { value: new THREE.Vector3(1, 0, 0) },
        uUp: { value: new THREE.Vector3(0, 1, 0) },
        uN: { value: new THREE.Vector3(0, 0, 1) },
        uSize: { value: new THREE.Vector2(atlas.w, atlas.h) },
        uReady: { value: 0 },
        uRaw: { value: 0 },
        uF0: { value: MIRROR.f0 },
        uF90: { value: MIRROR.f90 },
        uTint: { value: new THREE.Color(...MIRROR.tint) },
        uBase: { value: new THREE.Color(...MIRROR.base) },
      },
    ]),
    vertexShader: `varying vec3 vWorld;
      varying vec3 vNormal;
      #include <fog_pars_vertex>
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPosition = viewMatrix * world;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#define STEPS ${MIRROR.steps}
      #define REFINE ${MIRROR.refine}
      uniform sampler2D uColor;
      uniform sampler2D uDepth;
      uniform mat4 uView[5];
      uniform vec4 uRect[5];
      uniform vec3 uFrom;
      uniform vec3 uRight;
      uniform vec3 uUp;
      uniform vec3 uN;
      uniform vec2 uSize;
      uniform float uReady;
      uniform float uRaw;
      uniform float uF0;
      uniform float uF90;
      uniform vec3 uTint;
      uniform vec3 uBase;
      varying vec3 vWorld;
      varying vec3 vNormal;
      #include <common>
      #include <fog_pars_fragment>
      const float NEAR = ${MIRROR.near.toFixed(3)};
      const float FAR = ${MIRROR.far.toFixed(1)};

      int viewOf(vec3 d) {
        float a = dot(d, uRight);
        float b = dot(d, uUp);
        float c = dot(d, uN);
        if (c >= abs(a) && c >= abs(b)) return 0;
        if (abs(a) >= abs(b)) return a > 0.0 ? 1 : 2;
        return b > 0.0 ? 3 : 4;
      }
      // The capture's uv for a world point, and the point's depth along that view.
      vec3 lookUp(vec3 p) {
        int i = viewOf(p - uFrom);
        vec4 c = uView[i] * vec4(p, 1.0);
        vec2 ndc = clamp(c.xy / max(c.w, 1e-4), -1.0, 1.0);
        vec4 rect = uRect[i];
        return vec3(rect.xy + (ndc * 0.5 + 0.5) * rect.zw, c.w);
      }
      float depthAt(vec2 uv) {
        float z = texture2D(uDepth, uv).x * 2.0 - 1.0;
        return 2.0 * NEAR * FAR / (FAR + NEAR - z * (FAR - NEAR));
      }
      float stepAt(int k) {
        return 0.06 * pow(15000.0, float(k) / float(STEPS - 1));
      }
      float thickness(float t) {
        return 0.12 + 0.05 * t;
      }
      float seenGap(float real, float t) {
        return real < -thickness(t) ? 2.0 * thickness(t) : real;
      }

      void main() {
        vec3 V = normalize(vWorld - cameraPosition);
        vec3 N = normalize(vNormal);
        if (dot(N, V) > 0.0) N = -N;
        vec3 R = reflect(V, N);
        vec2 uv = vec2(0.0);
        if (uReady > 0.5) {
          float t0 = 0.0;
          vec3 l0 = lookUp(vWorld);
          float real = depthAt(l0.xy) - l0.z;
          float g0 = seenGap(real, 0.0);
          uv = l0.xy;
          vec2 first = vec2(-1.0);
          // The ray starts on glass the owner sees, so nothing is truly in front of it there: what
          // the capture shows nearer at its first steps stands beside it (a sill, a post), not on
          // it. Nothing counts until the ray is first seen clear of it.
          bool clear = g0 >= 0.0;
          bool met = false;
          for (int k = 0; k < STEPS; k++) {
            float t = stepAt(k);
            vec3 l = lookUp(vWorld + R * t);
            real = depthAt(l.xy) - l.z;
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
                vec3 lm = lookUp(vWorld + R * m);
                float gm = depthAt(lm.xy) - lm.z;
                found = lm.xy;
                if (gm > 0.0) { a = m; fa = gm; ra = gm; if (side > 0.0) fb *= 0.5; side = 1.0; }
                else { b = m; fb = gm; rb = gm; if (side < 0.0) fa *= 0.5; side = -1.0; }
              }
              float at = a + (b - a) * fa / (fa - fb);
              if (min(ra, -rb) < thickness(at)) { uv = found; met = true; break; }
              if (first.x < 0.0) first = found;
            } else if (g < 0.0) {
              met = true;
              break;
            }
            t0 = t;
            g0 = g;
          }
          if (!met && real < 0.0 && first.x >= 0.0) uv = first;
        }
        // Read once, outside the walk, at the detail the uv's own spread on the screen asks for.
        vec2 dx = dFdx(uv) * uSize;
        vec2 dy = dFdy(uv) * uSize;
        float spread = max(dot(dx, dx), dot(dy, dy));
        // A jump of more than 16 texels to the next pixel is a seam between views or an edge
        // met, not a far-off surface: read there at full detail rather than blur across it.
        float lod = spread > 256.0 ? 0.0 : clamp(0.5 * log2(max(spread, 1.0)), 0.0, 3.0);
        vec3 seen = textureLod(uColor, uv, lod).rgb * uReady;
        float cosine = clamp(dot(-V, N), 0.0, 1.0);
        float fresnel = uF0 + (uF90 - uF0) * pow(1.0 - cosine, 5.0);
        vec3 colour = mix(uBase + seen * uTint * fresnel, seen, uRaw);
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
        if (uRaw > 1.5) gl_FragColor = vec4(1.0, 0.0, 1.0, 1.0);
      }`,
    fog: true,
  });
}

// The glass's inner face: black, so it adds nothing of its own, and drawn adding, so all it puts
// over the hangar seen through it is its own faint reflection (a dielectric's, slight face-on,
// more at a slant) and the gallery lamp's glint. No veil.
function innerMaterial(shine) {
  return new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.04, metalness: 0, envMap: shine, envMapIntensity: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}

// The one mirror of the hall, kept for the page's life: the gallery is built again whenever the
// fleet is laid out, and gives its panes and what to leave out of the capture each time.
const atlas = atlasOf();
function target() {
  return new THREE.WebGLRenderTarget(atlas.w, atlas.h, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(atlas.w, atlas.h, THREE.UnsignedIntType),
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
}
function scratch() {
  const made = new THREE.WebGLRenderTarget(atlas.size, atlas.size, {
    type: THREE.HalfFloatType,
    depthBuffer: true,
    depthTexture: new THREE.DepthTexture(atlas.size, atlas.size, THREE.UnsignedIntType),
    generateMipmaps: false,
    samples: 4,
  });
  made.scissorTest = true;
  return made;
}
const state = {
  panes: [],                                        // each outer pane's mesh: a flat plane whose +z faces the hall
  hide: [],                                         // what the capture leaves out: the gallery behind the glass
  targets: null,                                    // [shown, being taken], made on first use
  scratch: null,                                    // where each view is drawn, multisampled, before it is copied into place
  shown: null,                                      // the capture the glass reads: { from, frame, at, pane }
  taking: null,                                     // the capture being taken: { from, frame, plane, views, view, pane, at }
  materials: null,                                  // { outer, inner }
  camera: new THREE.PerspectiveCamera(90, 1, MIRROR.near, MIRROR.far),
  extra: null,                                      // (renderer, camera): what main.js draws after the world, as the podium's projection
  // The one clipping plane, always set: far below everything but while a capture is drawn.
  cut: new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6),
};

// The renderer always has exactly one clipping plane, so the capture's cut never changes how
// many it has: a change would make every material in the hall switch to another shader. Out of
// a capture the plane lies far under the floor and cuts nothing.
function cutting(renderer) {
  if (renderer.clippingPlanes.length !== 1 || renderer.clippingPlanes[0] !== state.cut) renderer.clippingPlanes = [state.cut];
}
function cutAway(plane = null) {
  if (plane) state.cut.copy(plane);
  else state.cut.set(new THREE.Vector3(0, 1, 0), 1e6);
}

export function mirrorMaterials(shine) {
  if (!state.materials) state.materials = { outer: outerMaterial(), inner: innerMaterial(shine) };
  return state.materials;
}

// The gallery gives its outer panes and the groups the capture leaves out.
export function mirrorPanes(meshes, hide = []) {
  state.panes = meshes;
  state.hide = hide;
  if (state.shown) state.shown.pane = null;
}

// What is drawn after the world into the owner's view, drawn into each capture view too.
export function mirrorExtra(draw) {
  state.extra = draw;
}

// A pane's middle, normal and size in the world now (a door's leaves slide).
function paneNow(mesh) {
  mesh.updateWorldMatrix(true, false);
  const c = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld);
  const n = new THREE.Vector3(0, 0, 1).transformDirection(mesh.matrixWorld);
  const p = mesh.geometry.parameters;
  return { c, n, w: p.width, h: p.height };
}

function swapIn() {
  const [shown, taken] = state.targets;
  state.targets = [taken, shown];
  const { from, frame, views, pane, at } = state.taking;
  state.shown = { from, frame, pane, at };
  const u = state.materials.outer.uniforms;
  u.uColor.value = taken.texture;
  u.uDepth.value = taken.depthTexture;
  views.forEach((view, i) => u.uView.value[i].copy(view.viewProjection));
  u.uFrom.value.copy(from);
  u.uRight.value.copy(frame.right);
  u.uUp.value.copy(frame.up);
  u.uN.value.copy(frame.n);
  u.uReady.value = 1;
  state.taking = null;
}

const region = new THREE.Box2();
const spot = new THREE.Vector2();
// One view of a capture into "into", the gallery hidden and all behind the pane cut away: drawn
// into the scratch, then its colour and depth copied to the view's place.
function drawView(renderer, scene, job, into) {
  const view = job.views[job.view];
  const [x, y, w, h] = view.rect;
  const cam = state.camera;
  cam.position.copy(job.from);
  cam.quaternion.copy(view.turn);
  cam.updateMatrixWorld(true);
  cam.projectionMatrix.copy(view.projection);
  cam.projectionMatrixInverse.copy(view.projection).invert();
  const hidden = state.hide.filter((group) => group.visible);
  for (const group of hidden) group.visible = false;
  const before = renderer.getRenderTarget();
  const xr = renderer.xr.enabled;
  renderer.xr.enabled = false;
  cutAway(job.plane);
  const pad = state.scratch;
  pad.viewport.set(0, 0, w, h);
  pad.scissor.set(0, 0, w, h);
  renderer.setRenderTarget(pad);
  renderer.render(scene, cam);
  if (state.extra) state.extra(renderer, cam);
  renderer.setRenderTarget(before);
  region.min.set(0, 0);
  region.max.set(w, h);
  spot.set(x, y);
  renderer.copyTextureToTexture(pad.texture, into.texture, region, spot);
  renderer.copyTextureToTexture(pad.depthTexture, into.depthTexture, region, spot);
  cutAway();
  renderer.xr.enabled = xr;
  for (const group of hidden) group.visible = true;
}

const eye = new THREE.Vector3();
const look = new THREE.Vector3();
// Each frame, before the world is drawn: find the pane faced, and take the next view of a capture
// if one is due. "camera" is the owner's eye. Gives whether a view was drawn.
export function tickMirror(renderer, scene, camera, seconds) {
  if (!renderer || !state.panes.length || !state.materials) return false;
  cutting(renderer);
  if (!state.targets) {
    state.targets = [target(), target()];
    state.scratch = scratch();
    for (const made of state.targets) renderer.initRenderTarget(made);
  }
  if (!state.taking) {
    camera.getWorldPosition(eye);
    camera.getWorldDirection(look);
    const panes = state.panes.map(paneNow);
    const i = facedPane(eye, look, panes);
    if (i === null) return false;
    const pane = panes[i];
    const from = mirrorPoint(eye, pane.c, pane.n);
    const shown = state.shown;
    const due = !shown || shown.pane !== i || shown.from.distanceTo(from) > MIRROR.move;
    if (!due) return false;
    const frame = frameOf(pane.n);
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(pane.n, pane.c);
    state.taking = { from, frame, plane, views: viewsOf(from, frame, atlas), view: 0, pane: i, at: seconds };
  }
  drawView(renderer, scene, state.taking, state.targets[1]);
  state.taking.view += 1;
  if (state.taking.view === VIEWS.length) swapIn();
  return true;
}

// For checks from outside: the outer panes now, which one the shown capture was taken for, and
// from where.
export function mirrorReport() {
  return {
    panes: state.panes.map(paneNow).map((p) => ({ c: p.c.toArray(), n: p.n.toArray(), w: p.w, h: p.h })),
    shown: state.shown && { from: state.shown.from.toArray(), pane: state.shown.pane, at: state.shown.at },
    taking: !!state.taking,
  };
}

// For checks from outside: the true mirror image in pane "index" from the eye of "camera" (the
// world drawn from the eye mirrored across the pane's plane, all behind the plane cut away; it
// comes out left for right), and this glass from the same eye, its reflection alone (uRaw) and as
// the owner sees it. Each as a PNG data URL of the canvas, with the pane's corners on the canvas.
export function mirrorTruth(renderer, scene, camera, index) {
  const pane = paneNow(state.panes[index]);
  const canvas = renderer.domElement;
  const at = camera.getWorldPosition(new THREE.Vector3());
  const ahead = camera.getWorldDirection(new THREE.Vector3());
  const up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
  const flip = (v) => v.clone().sub(pane.n.clone().multiplyScalar(2 * v.dot(pane.n)));
  const twin = camera.clone();
  twin.position.copy(mirrorPoint(at, pane.c, pane.n));
  twin.up.copy(flip(up));
  twin.lookAt(twin.position.clone().add(flip(ahead)));
  twin.updateMatrixWorld(true);
  cutting(renderer);
  const draw = (cam) => {
    renderer.render(scene, cam);
    if (state.extra) state.extra(renderer, cam);
    return canvas.toDataURL('image/png');
  };
  renderer.setRenderTarget(null);
  cutAway(new THREE.Plane().setFromNormalAndCoplanarPoint(pane.n, pane.c));
  const truth = draw(twin);
  cutAway();
  const u = state.materials.outer.uniforms;
  u.uRaw.value = 1;
  const raw = draw(camera);
  // The mask: the marker colour on this pane alone, so what is in front of it still hides it.
  u.uRaw.value = 2;
  const others = state.panes.filter((mesh) => mesh !== state.panes[index] && mesh.visible);
  others.forEach((mesh) => { mesh.visible = false; });
  const mask = draw(camera);
  others.forEach((mesh) => { mesh.visible = true; });
  u.uRaw.value = 0;
  const seen = draw(camera);
  const frame = frameOf(pane.n);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
    const p = pane.c.clone().addScaledVector(frame.right, (a * pane.w) / 2).addScaledVector(frame.up, (b * pane.h) / 2).project(camera);
    return [((p.x + 1) / 2) * canvas.width, ((1 - p.y) / 2) * canvas.height];
  });
  return { truth, raw, mask, seen, corners, from: state.shown ? state.shown.from.toArray() : null, faced: state.shown ? state.shown.pane : null };
}
