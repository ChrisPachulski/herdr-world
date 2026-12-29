// Spindle's hull, in the hull's coordinates (plan.js HULL; design.md section 1): the round fore spine
// with its ring bands, seams, ports and name, the drooping nose cone with its black cap and the
// bronze-tipped probe, the canopy blister with its black-framed panes; the five platters I to V on
// their hub collars, turning on the translucent core with its cage and read-arms; the foil-quilted
// aft spine and the flat tail face with the three ribbed bells, the two small nozzles and their
// thruster ports; the two skids on their curved cross tubes and the two splayed fore legs on dish
// footpads; the belly's lift opening with its lit shaft, three reels, placards and floodlamps, and
// the pad stowed in it with its three threads; the four lift thrusters, the antennas, the nav lamps,
// the strobe and the beacon.
//
// What it gives the rest of the ship:
//   build(g, m)            the hull; returns the parts below
//   hang(parts, drop)      the pad `drop` metres below its stowed place, its threads run to the reels
//   look(parts, levels)    the platters' turn, the core's glow, the engines' and lift thrusters'
//                          burn: levels as flight.js `levels` gives them
//   inColumn(eye)          whether an eye in the hull stands in the lift's column
//   PAINT, ACCENT          what spindle.js exports as the ship's paint and accent
//
// Parts: lift (the pad's group, its origin at the pad's top), threads, flood (the floodlamps' glows)
// and lenses, platters (a group each, turned about z), core ({ bright, mid, outer, glows, wash }),
// engines ({ throats, inner, plumes }), lifters (plumes), view (the eye of the picture being drawn,
// for watched()).
//
// Static pieces are joined into one mesh for each material (as hailmary/hull.js `join`), so the hull
// is drawn in a few dozen calls by every camera that sees it: the hangar's, the canopy's and the
// lift's window planes. Paint, seams, tiles, ports, lettering, numerals and scorch are drawn on a
// few canvases, not modelled.
import { THREE, std, basic, glow, canvasTex, text } from '../../../storyboard/rig.js';
import { read, hull, legs } from '../hullglb.js';
import { HULL, DROP } from './plan.js';
import { CORE, ACCENT as TRIM, FACE, hash } from './kit.js';

// The hull as Blender models it (blender/ beside this file writes hull.glb), read once as the
// module loads.
const BYTES = await read(new URL('./hull.glb', import.meta.url));

export const PAINT = { hull: '#E6E7E3', plate: '#B8BDC0', dark: '#2A2F36', rough: 0.55, metal: 0.05 };
export const ACCENT = TRIM;

const PI = Math.PI;
const TAU = PI * 2;
const H = HULL;
const Y = H.axis;
const UP = new THREE.Vector3(0, 1, 0);

// The light the core throws on the platters' faces and hubs: its own blue-violet.
const SPILL = '#8F80FF';
// The archive's pressure hull inside the sheath, its radius.
const DRUM = 0.92;
const COLOURS = {
  platter: '#3B4452',    // the platters' faces (02)
  band: '#F2F2EE',       // the white rim band and leading arc (02)
  belly: '#2A2F36',      // the tiled belly (09)
  cap: '#17191C',        // the nose cap and window frames (05)
  ink: '#20252C',        // lettering
  foil: '#C3C8CD',       // the aft spine's foil (11)
  tape: '#9C7C4A',       // the foil's seams
  bell: '#CDD1D4',       // the bells' frosted skin (44)
  strap: '#2A2D31',      // the bells' hoop bands
  bronze: '#B07A3A',     // the probe's tip (14)
  violet: '#8A63FF',     // the core between white and deep blue (13)
  deep: '#2B23B8',       // the core's edges
};

///////////////
// Seen from inside
///////////////

const EYE_AT = new THREE.Vector3();
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);

// Where the camera of the picture being drawn stands in the hull: worked out once a picture and
// camera.
function eyeOf(view, renderer, camera) {
  const frame = renderer.info.render.frame;
  if (view.frame === frame && view.camera === camera.id) return view.eye;
  view.frame = frame;
  view.camera = camera.id;
  view.root.updateWorldMatrix(true, false);
  EYE_AT.setFromMatrixPosition(camera.matrixWorld);
  view.root.worldToLocal(EYE_AT);
  view.eye = EYE_AT.toArray();
  return view.eye;
}

// Everything under `group` is drawn as it is, except in a picture taken from where `unseen` says:
// there it is put nowhere for that picture.
function watched(group, view, unseen) {
  group.traverse((made) => {
    if (!made.isMesh && !made.isSprite) return;
    const kept = new THREE.Matrix4();
    let moved = false;
    made.onBeforeRender = (renderer, scene, camera) => {
      if (moved || !unseen(eyeOf(view, renderer, camera))) return;
      kept.copy(made.matrixWorld);
      made.matrixWorld.copy(NOWHERE);
      moved = true;
    };
    made.onAfterRender = () => {
      if (!moved) return;
      made.matrixWorld.copy(kept);
      moved = false;
    };
  });
}

// Whether a point of the hull is in the lift's column, from the deck up through the shaft: the
// room's own pad, threads and shaft are drawn there, so the hull's are left out of pictures taken
// from it.
export const inColumn = ([x, y, z]) => Math.hypot(x, z - H.pad.z) < 1.0 && y > -0.1 && y < H.floor + 0.2;

///////////////
// Shapes
///////////////

// A surface swept round a line along z through a run of rings. Each ring is { z, r } (or rx and ry
// for an ellipse) round the centre [cx, cy] (default the spine's axis); its points stand at
// [cx + rx sin a, cy + ry cos a, z], a measured from the top toward port (+x). The sweep starts at
// `from` (the belly, so a texture's seam falls there) and runs `sweep`. The run goes from the back of
// a part round its outside to its front, so its faces look outward. `hard` keeps each step its own
// (a crisp edge between a disc's face and its rim); `skip(j, i)` leaves a cell out (the lift's
// opening); `uv({ f, s, a, x, y, z })` maps a point: f round the sweep, s along the run.
function revolve(parent, rings, material, o = {}) {
  const sides = o.sides ?? 24;
  const from = o.from ?? PI;
  const sweep = o.sweep ?? TAU;
  const full = Math.abs(sweep - TAU) < 1e-6;
  const run = [];
  rings.forEach((ring, i) => {
    run.push(ring);
    if (o.hard && i > 0 && i < rings.length - 1) run.push({ ...ring, gap: true });
  });
  const lengths = [0];
  for (let i = 1; i < run.length; i += 1) {
    const [a, b] = [run[i - 1], run[i]];
    lengths.push(lengths[i - 1] + Math.hypot((b.rx ?? b.r) - (a.rx ?? a.r), b.z - a.z, (b.cy ?? Y) - (a.cy ?? Y)));
  }
  const total = lengths[lengths.length - 1] || 1;
  const position = [];
  const uv = [];
  const index = [];
  run.forEach((ring, i) => {
    const rx = ring.rx ?? ring.r;
    const ry = ring.ry ?? ring.r;
    const cx = ring.cx ?? 0;
    const cy = ring.cy ?? Y;
    for (let j = 0; j <= sides; j += 1) {
      const f = j / sides;
      const a = from + sweep * f;
      const x = cx + rx * Math.sin(a);
      const y = cy + ry * Math.cos(a);
      position.push(x, y, ring.z);
      uv.push(...(o.uv ? o.uv({ f, s: lengths[i] / total, a, x, y, z: ring.z }) : [f, lengths[i] / total]));
    }
  });
  for (let i = 0; i < run.length - 1; i += 1) {
    if (run[i + 1].gap) continue;
    for (let j = 0; j < sides; j += 1) {
      if (o.skip?.(j, i)) continue;
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  if (full) {
    const normal = geometry.attributes.normal;
    for (let i = 0; i < run.length; i += 1) {
      const [p, q] = [i * (sides + 1), i * (sides + 1) + sides];
      const n = new THREE.Vector3().fromBufferAttribute(normal, p).add(new THREE.Vector3().fromBufferAttribute(normal, q)).normalize();
      normal.setXYZ(p, n.x, n.y, n.z);
      normal.setXYZ(q, n.x, n.y, n.z);
    }
  }
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = o.shadow ?? true;
  made.receiveShadow = o.shadow ?? true;
  parent.add(made);
  return made;
}

// The burning engines and lift thrusters, every cone of them in one additive mesh. Each bell gets
// three nested cones (a white core, a violet sheath, a faint blue outer), each lift thruster one;
// every cone is a teardrop that opens from its mouth and fades to nothing at its tip. The mesh is
// laid out at its longest; the vertex shader sets each kind's length, width and brightness from the
// uniforms (look()), so the cones stretch with the burn from their own mouths.
const FLAME = [
  { len: 1.6, r: 0.22, hot: '#FFFFFF', cool: '#E4DCFF', gain: 1.6 },     // the bells' white core
  { len: 3.8, r: 0.42, hot: '#E6DEFF', cool: '#8C74FF', gain: 0.7 },    // the violet-white sheath
  { len: 6.0, r: 0.56, hot: '#A496FF', cool: '#3A3FC0', gain: 0.3 },    // the faint violet outer
  { len: 1.6, r: 0.13, hot: '#CFC4FF', cool: '#6A52F0', gain: 0.9 },     // a lift thruster's
];
const STEPS = 30;                                   // soft sprites down each cone, close enough to merge
const DIAMONDS = 3;                                 // the shock diamonds down the white core and the sheath
// Drawn as soft round sprites (one point each) strung down each cone's axis, overlapping so they
// merge into one smooth body: white-hot at the throat, grading out through violet-white to a
// fading tail, with no shells or facets to show from behind. The vertex shader places each along
// its cone by the kind's length and sizes it by its width and the distance from the eye.
function flames(parent, cones) {
  const colour = [];
  const mouth = [];
  const axis = [];
  const spec = [];
  for (const cone of cones) {
    const F = FLAME[cone.kind];
    const a = new THREE.Vector3(...cone.axis).normalize();
    const [hot, cool] = [new THREE.Color(F.hot), new THREE.Color(F.cool)];
    for (let i = 0; i < STEPS; i += 1) {
      const t = i / (STEPS - 1);
      // A rounded throat swelling a little and drawing out to a fine tip.
      const r = F.r * (cone.r / 0.62 || 1) * (0.82 + 0.6 * t) * Math.pow(1 - t, 0.62) + 0.01;
      const shock = cone.kind < 2 && t < 0.8 ? 0.7 + 0.6 * Math.pow(0.5 + 0.5 * Math.cos(t * TAU * DIAMONDS), 2) : 1;
      const c = hot.clone().lerp(cool, Math.min(1, t * 1.4)).multiplyScalar(0.22 * F.gain * shock * Math.pow(1 - t, 1.5));
      colour.push(c.r, c.g, c.b);
      mouth.push(...cone.mouth);
      axis.push(a.x, a.y, a.z);
      spec.push(t, cone.kind, r);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(mouth, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  geometry.setAttribute('mouth', new THREE.Float32BufferAttribute(mouth, 3));
  geometry.setAttribute('axis', new THREE.Float32BufferAttribute(axis, 3));
  geometry.setAttribute('spec', new THREE.Float32BufferAttribute(spec, 3));
  const uniforms = {
    lens: { value: FLAME.map((f) => f.len) },
    wide: { value: FLAME.map(() => 1) },
    level: { value: FLAME.map(() => 0) },
    height: { value: 800 },
  };
  const made = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `uniform float lens[4];
uniform float wide[4];
uniform float level[4];
uniform float height;
attribute vec3 mouth;
attribute vec3 axis;
attribute vec3 spec;
varying vec3 vColour;
void main() {
  int k = int(spec.y + 0.5);
  vec3 here = mouth + axis * (spec.x * lens[k]);
  vec4 seen = modelViewMatrix * vec4(here, 1.0);
  vColour = color * level[k];
  gl_PointSize = 2.0 * spec.z * wide[k] * projectionMatrix[1][1] * 0.5 * height / max(0.1, -seen.z);
  gl_Position = projectionMatrix * seen;
}`,
    fragmentShader: `varying vec3 vColour;
void main() {
  float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
  float a = 1.0 - smoothstep(0.0, 1.0, d);
  gl_FragColor = vec4(vColour * a * a, 1.0);
  #include <colorspace_fragment>
}`,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  }));
  made.onBeforeRender = (renderer) => {
    uniforms.height.value = renderer.domElement.height;
  };
  made.frustumCulled = false;
  made.visible = false;
  made.renderOrder = 4;
  parent.add(made);
  return { made, uniforms };
}

// The wash the lift thrusters blow across the deck at take-off (42): a flat ring of pale vapour
// on the deck under the platters, clear in the middle where the jets strike, thick a little out,
// thinning to nothing at its edge in ragged lobes. Hidden at rest; look() sets it by the lifters.
function washFace(pen, w, h) {
  const c = w / 2;
  for (let n = 0; n < 90; n += 1) {
    const a = n * 2.39996;
    const d = c * (0.3 + 0.55 * ((Math.sin(n * 12.9898) * 43758.5453) % 1 + 1) % 1);
    const r = c * (0.12 + 0.1 * ((Math.sin(n * 78.233) * 12345.678) % 1 + 1) % 1);
    const x = c + Math.cos(a) * d;
    const y = c + Math.sin(a) * d;
    const puff = pen.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, 'rgba(226,222,236,0.32)');
    puff.addColorStop(1, 'rgba(226,222,236,0)');
    pen.fillStyle = puff;
    pen.fillRect(0, 0, w, h);
  }
  const fade = pen.createRadialGradient(c, c, 0, c, c, c);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.18, 'rgba(0,0,0,0.6)');
  fade.addColorStop(0.35, 'rgba(0,0,0,0)');
  fade.addColorStop(0.85, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = fade;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}
function deckWash(g) {
  const made = new THREE.Mesh(new THREE.CircleGeometry(9, 40), new THREE.MeshBasicMaterial({ map: canvasTex(512, 512, washFace), transparent: true, opacity: 0, depthWrite: false, fog: false }));
  made.rotation.x = -PI / 2;
  made.position.set(0, 0.05, -1.1);
  made.renderOrder = 5;
  made.visible = false;
  made.scale.setScalar(0.001);
  g.add(made);
  return made;
}

///////////////
// Paint
///////////////

// The fore spine and the nose cone share one canvas: across it the hull from the probe's root
// (z 12.5, x = 0) aft to platter I's collar (z 3.05, the right edge); down it the way round, from
// the belly (top edge) by starboard, the top (middle) and port back to the belly.
const SKIN = { w: 1536, h: 1024, z0: H.fore.z0, z1: H.nose.z1 };
const skinX = (z) => ((SKIN.z1 - z) / (SKIN.z1 - SKIN.z0)) * SKIN.w;
const PER_M = SKIN.w / (SKIN.z1 - SKIN.z0);                   // pixels a metre along the hull
const ROUND_M = SKIN.h / (TAU * H.r);                         // pixels a metre round it
const roundY = (a) => ((((a + PI) % TAU) + TAU) % TAU) / TAU;  // a bearing from the top, as a share of the way round from the belly
const BELLY_A = Math.acos((4.1 - Y) / H.r);                   // the bearing below which the belly is tiled (y 4.1)
const PORT_A = Math.acos((5.4 - Y) / H.r);                    // the bearing of the row of ports (y 5.4)
const PORTS = [5.75, 6.2, 6.65, 7.1];                         // the ports' middles along z

// Lettering laid along the hull on a canvas whose x runs aft and whose y runs round from the belly:
// on the port side it reads aft, the way the eye reads it from the port flank; on the starboard side
// it is turned over to read forward; `ratio` keeps letters their shape where the canvas is drawn at
// more pixels a metre along than round.
function along(pen, words, side, x0, x1, yc, size, ratio, o = {}) {
  const font = `${o.weight ?? 700} ${Math.round(size)}px ${FACE}`;
  const track = o.track ?? `${Math.round(size * 0.12)}px`;
  pen.save();
  pen.font = font;
  pen.letterSpacing = track;
  const fit = Math.min(1, (x1 - x0) / Math.max(1, pen.measureText(words).width * ratio));  // never past its plate
  pen.letterSpacing = '0px';
  if (side > 0) pen.setTransform(ratio * fit, 0, 0, fit, x0, yc);
  else pen.setTransform(-ratio * fit, 0, 0, -fit, x1, yc);
  text(pen, words, 0, 0, { font, color: o.color ?? COLOURS.ink, base: 'middle', track });
  pen.restore();
}

// One fastener dot, and a row of them.
function dot(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}
function dots(pen, x0, y0, x1, y1, step, r, colour) {
  const n = Math.max(1, Math.floor(Math.hypot(x1 - x0, y1 - y0) / step));
  for (let k = 0; k <= n; k += 1) dot(pen, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, r, colour);
}

// The fore spine and the nose: pale panels with seams, plate-grey doublers along the cheeks, the
// tiled dark belly with stencilled numbers and lighter patches, the black nose cap with its two
// seams, the four ports a side, the name and the registry a side, the service hatches, the
// umbilical port, a few streaks.
function skinFace(pen, w, h) {
  pen.fillStyle = PAINT.hull;
  pen.fillRect(0, 0, w, h);
  // Panels, each a shade off its neighbours, and the seams between them.
  const rows = 12;
  for (let z = SKIN.z0, k = 0; z < SKIN.z1; z += 0.8, k += 1) {
    for (let r = 0; r < rows; r += 1) {
      const v = hash(k * 31 + r * 7);
      pen.fillStyle = v > 0.5 ? `rgba(255,255,255,${(v - 0.5) * 0.25})` : `rgba(70,76,84,${(0.5 - v) * 0.16})`;
      pen.fillRect(skinX(z + 0.8), (r / rows) * h, 0.8 * PER_M, h / rows);
    }
    pen.fillStyle = 'rgba(92,98,104,0.32)';
    pen.fillRect(skinX(z) - 0.5, 0, 1, h);
  }
  for (let r = 0; r < rows; r += 1) pen.fillRect(0, (r / rows) * h, w, 1);
  // Plate-grey doublers along the cheeks, under the ports, with their fastener rows.
  for (const side of [-1, 1]) {
    const yc = roundY(side * 1.42) * h;
    pen.fillStyle = PAINT.plate;
    pen.fillRect(skinX(9.3), yc - 10, (9.3 - 3.4) * PER_M, 20);
    dots(pen, skinX(9.3) + 4, yc - 7, skinX(3.4) - 4, yc - 7, 14, 1.4, 'rgba(60,66,72,0.8)');
    dots(pen, skinX(9.3) + 4, yc + 7, skinX(3.4) - 4, yc + 7, 14, 1.4, 'rgba(60,66,72,0.8)');
  }
  // The tiled belly below y 4.1: a grid of dark tiles, each a little off, a few lighter patches, and
  // a stencilled number on many (09).
  const edges = [roundY(-BELLY_A) * h, roundY(BELLY_A) * h];
  const tileX = 0.15 * PER_M;
  const tileY = 0.15 * ROUND_M;
  for (const [y0, y1] of [[0, edges[0]], [edges[1], h]]) {
    pen.fillStyle = COLOURS.belly;
    pen.fillRect(0, y0, w, y1 - y0);
    let n = 0;
    for (let y = y0; y < y1; y += tileY) {
      for (let x = (Math.round(y / tileY) % 2) * tileX * 0.5; x < w; x += tileX) {
        n += 1;
        const v = hash(n * 3.1 + y0);
        pen.fillStyle = v > 0.93 ? '#5B6168' : v > 0.6 ? '#30353C' : '#262A30';
        pen.fillRect(x + 1, y + 1, tileX - 2, tileY - 2);
        if (v > 0.965) text(pen, `${Math.floor(hash(n) * 90 + 10)}`, x + tileX / 2, y + tileY / 2, { font: `700 ${Math.round(tileY * 0.55)}px ${FACE}`, color: 'rgba(224,224,214,0.7)', align: 'center', base: 'middle' });
        if (v > 0.45 && v < 0.8) {
          pen.fillStyle = 'rgba(214,214,206,0.55)';
          pen.fillRect(x + 4, y + tileY * 0.55, tileX * 0.55, 1.4);
          pen.fillRect(x + 4, y + tileY * 0.3, tileX * 0.3, 1.2);
        }
      }
    }
  }
  // The belly's edge, crisp, as the shuttle's black chine (07).
  pen.fillStyle = '#1C2024';
  for (const y of edges) pen.fillRect(0, y - 1.5, w, 3);
  // The nose cap from z 11.4: black, two ring seams, a ring of fasteners at its root (05, 14).
  pen.fillStyle = COLOURS.cap;
  pen.fillRect(0, 0, skinX(H.nose.cap), h);
  pen.fillStyle = '#2A2E33';
  for (const z of [11.8, 12.2]) pen.fillRect(skinX(z) - 0.5, 0, 1, h);
  for (let r = 0; r < 24; r += 1) dot(pen, skinX(H.nose.cap) - 5, (r / 24) * h + 3, 1.6, '#8A9097');
  // The four ports a side at y 5.4, z 5.6 to 7.2: square with round corners in black surrounds,
  // dark glass with a lit sky in its top corner (04).
  const [pw, ph] = [0.24 * PER_M, 0.24 * ROUND_M];
  for (const side of [-1, 1]) {
    const yc = roundY(side * PORT_A) * h;
    for (const z of PORTS) {
      const x = skinX(z);
      pen.fillStyle = '#111316';
      pen.beginPath();
      pen.roundRect(x - pw / 2 - 5, yc - ph / 2 - 5, pw + 10, ph + 10, 8);
      pen.fill();
      pen.fillStyle = '#26394A';
      pen.beginPath();
      pen.roundRect(x - pw / 2, yc - ph / 2, pw, ph, 6);
      pen.fill();
      pen.fillStyle = 'rgba(190,220,240,0.35)';
      pen.fillRect(x - pw / 2 + 4, yc + side * (ph / 2 - 8) - 2, pw * 0.35, 4);
    }
  }
  // SPINDLE a side between the bands at 6.4 and 8.0, below the ports (07); the registry SP-09 ahead
  // of it, between 8.0 and 9.6.
  const nameA = Math.acos((4.78 - Y) / H.r);
  const ratio = PER_M / ROUND_M;
  for (const side of [-1, 1]) {
    const yc = roundY(side * nameA) * h;
    along(pen, 'SPINDLE', side, skinX(7.88), skinX(6.52), yc, 0.4 * ROUND_M, ratio, { track: '6px' });
    along(pen, 'SP-09', side, skinX(8.85), skinX(8.15), yc, 0.2 * ROUND_M, ratio, { track: '2px' });
  }
  // Service hatches: outlined, a latch dot at each corner; the umbilical port low on the port side.
  const hatch = (z0, z1, a0, a1) => {
    const [x0, x1] = [skinX(z1), skinX(z0)];
    const [y0, y1] = [roundY(a0) * h, roundY(a1) * h].sort((p, q) => p - q);
    pen.strokeStyle = 'rgba(70,76,84,0.9)';
    pen.lineWidth = 2;
    pen.strokeRect(x0, y0, x1 - x0, y1 - y0);
    for (const [x, y] of [[x0 + 5, y0 + 5], [x1 - 5, y0 + 5], [x0 + 5, y1 - 5], [x1 - 5, y1 - 5]]) dot(pen, x, y, 2, '#5E656C');
  };
  hatch(3.5, 4.3, 1.75, 2.05);
  hatch(3.5, 4.3, -1.75, -2.05);
  hatch(8.75, 9.4, 0.95, 1.2);
  hatch(8.75, 9.4, -0.95, -1.2);
  hatch(5.4, 6.0, -0.55, -0.85);
  const um = roundY(1.95) * h;
  pen.fillStyle = PAINT.plate;
  pen.fillRect(skinX(5.75), um - 22, 0.35 * PER_M, 44);
  for (const k of [0, 1, 2]) dot(pen, skinX(5.75) + 12 + k * 16, um, 5, '#2A2F36');
  // A few streaks running aft.
  pen.fillStyle = 'rgba(60,64,70,0.10)';
  for (let k = 0; k < 14; k += 1) pen.fillRect(skinX(4 + hash(k) * 5), (0.18 + 0.64 * hash(k + 40)) * h, (0.6 + hash(k + 9)) * PER_M, 2 + hash(k + 3) * 3);
}

// What glows of the skin: the ports, lit from the vestibule inside.
function skinGlow(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#C9B48A';
  for (const side of [-1, 1]) {
    const yc = roundY(side * PORT_A) * h;
    for (const z of PORTS) pen.fillRect(skinX(z) - 0.1 * PER_M, yc - 0.09 * ROUND_M, 0.2 * PER_M, 0.18 * ROUND_M);
  }
}

// The aft spine's foil, crinkled over grey panels with gold-tape seams (11), and SP-09 on white
// placards a side and on top (07). Across it the hull from z -5.2 (left) aft to -9.4; down it the
// way round from the belly, as the skin.
const FOIL = { w: 512, h: 1024, long: H.aft.z1 - H.aft.z0 };
function foilFace(pen, w, h) {
  pen.fillStyle = COLOURS.foil;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 1400; k += 1) {
    const [x, y] = [hash(k * 1.7) * w, hash(k * 2.3 + 5) * h];
    const s = 14 + hash(k * 3.9) * 30;
    const v = hash(k * 5.3);
    pen.fillStyle = v > 0.6 ? `rgba(250,252,255,${0.06 + 0.12 * (v - 0.6)})` : `rgba(84,90,98,${0.03 + 0.07 * v})`;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + s * (hash(k + 1) - 0.3), y + s * hash(k + 2));
    pen.lineTo(x - s * hash(k + 3), y + s * (hash(k + 4) - 0.2));
    pen.fill();
  }
  const perM = w / FOIL.long;
  pen.fillStyle = COLOURS.tape;
  for (let r = 0; r < 8; r += 1) pen.fillRect(0, (r / 8) * h - 2, w, 4);
  for (let z = 0.7; z < FOIL.long; z += 1.05) pen.fillRect(z * perM - 2, 0, 4, h);
  const round = h / (TAU * H.r);
  const ratio = perM / round;
  const placard = (x0, x1, y0, y1) => {
    pen.fillStyle = '#EEEEEA';
    pen.fillRect(x0, y0, x1 - x0, y1 - y0);
    pen.strokeStyle = '#7B8187';
    pen.lineWidth = 2;
    pen.strokeRect(x0 + 3, y0 + 3, x1 - x0 - 6, y1 - y0 - 6);
  };
  // The placards sit between the ring bands at -5.9 and -7.5 (0.7 and 2.3 along), clear of both.
  for (const side of [-1, 1]) {
    const yc = roundY(side * (PI / 2)) * h;
    const [x0, x1] = [0.86 * perM, 2.14 * perM];
    placard(x0, x1, yc - 0.34 * round, yc + 0.34 * round);
    along(pen, 'SP-09', side, x0 + 14, x1 - 14, yc, 0.46 * round, ratio, { track: '5px' });
  }
  // On top, across the spine, reading toward starboard with the nose up (08).
  const top = roundY(0) * h;
  const x = 1.5 * perM;
  placard(x - 0.36 * perM, x + 0.36 * perM, top - 0.8 * round, top + 0.8 * round);
  pen.save();
  pen.setTransform(0, -1, ratio, 0, x, top + 0.62 * round);
  text(pen, 'SP-09', 0, 0, { font: `700 ${Math.round(0.42 * round)}px ${FACE}`, color: COLOURS.ink, base: 'middle', track: '4px' });
  pen.restore();
}

// Each platter's face, front and back alike (the back's mapping is turned over so it reads from
// behind): dark grey-blue with concentric tracks, radial seams, the white rim band and leading arc,
// the numeral three times round, bolts round the hub. One cell a platter. `glowing` draws what of it
// is lit: the numerals and the core's cyan wash round the hub.
const CELL = 600;
function platterFace(glowing) {
  return (pen, w, h) => {
    pen.fillStyle = glowing ? '#000000' : COLOURS.band;
    pen.fillRect(0, 0, w, h);
    H.platters.forEach((p, i) => {
      const [cx, cy] = [CELL * i + CELL / 2, CELL / 2];
      const k = CELL / (2 * p.r);                     // pixels a metre
      const ring = (r, colour, width) => {
        pen.strokeStyle = colour;
        pen.lineWidth = width;
        pen.beginPath();
        pen.arc(cx, cy, r * k, 0, TAU);
        pen.stroke();
      };
      const disc = (r, colour, dy = 0) => {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.arc(cx, cy + dy * k, r * k, 0, TAU);
        pen.fill();
      };
      if (glowing) {
        disc(p.r, '#000000');
        const wash = pen.createRadialGradient(cx, cy, H.hub.r * k, cx, cy, (H.hub.r + 0.9) * k);
        wash.addColorStop(0, 'rgba(143,233,255,0.85)');
        wash.addColorStop(1, 'rgba(143,233,255,0)');
        pen.fillStyle = wash;
        pen.beginPath();
        pen.arc(cx, cy, (H.hub.r + 0.9) * k, 0, TAU);
        pen.fill();
      } else {
        // The face, the leading arc (a crescent, widest at the top) and the rim band.
        pen.save();
        pen.beginPath();
        pen.arc(cx, cy, p.r * k, 0, TAU);
        pen.clip();
        disc(p.r, COLOURS.band);
        disc(p.r, COLOURS.platter, 0.42);
        pen.restore();
        ring(p.r - 0.08, COLOURS.band, 0.16 * k);
        // Tracks: fine rings, and here and there a written run a shade lighter.
        for (let r = H.hub.r + 0.12, n = 0; r < p.r - 0.62; r += 0.055, n += 1) ring(r, n % 2 ? '#6B7A92' : '#232932', 0.026 * k);
        for (let n = 0; n < 9; n += 1) {
          const r = H.hub.r + 0.2 + hash(i * 17 + n) * (p.r - H.hub.r - 0.9);
          const a0 = hash(i * 29 + n * 3) * TAU;
          pen.strokeStyle = '#8392AC';
          pen.lineWidth = 0.05 * k;
          pen.beginPath();
          pen.arc(cx, cy, r * k, a0, a0 + 0.4 + hash(n + i) * 1.4);
          pen.stroke();
        }
        // Radial seams every sixteenth of the way round.
        pen.strokeStyle = '#272D36';
        pen.lineWidth = 2;
        for (let n = 0; n < 16; n += 1) {
          const a = (n / 16) * TAU;
          pen.beginPath();
          pen.moveTo(cx + Math.sin(a) * H.hub.r * k, cy - Math.cos(a) * H.hub.r * k);
          pen.lineTo(cx + Math.sin(a) * (p.r - 0.62) * k, cy - Math.cos(a) * (p.r - 0.62) * k);
          pen.stroke();
        }
        // The hub's ring of bolts.
        ring(H.hub.r + 0.06, '#252A31', 0.06 * k);
        for (let n = 0; n < 24; n += 1) {
          const a = (n / 24) * TAU;
          dot(pen, cx + Math.sin(a) * (H.hub.r + 0.06) * k, cy - Math.cos(a) * (H.hub.r + 0.06) * k, 0.018 * k, '#9AA3AD');
        }
      }
      // The numeral, three times round, upright facing out: white on the face, lit in the glow.
      for (const a of [PI / 2, PI, PI * 1.5]) {
        const rho = p.r - 0.42;
        pen.save();
        pen.translate(cx + Math.sin(a) * rho * k, cy - Math.cos(a) * rho * k);
        pen.rotate(a);
        text(pen, p.n, 0, 0, { font: `700 ${Math.round(0.5 * k)}px ${FACE}`, color: glowing ? '#8FE9FF' : COLOURS.band, align: 'center', base: 'middle', track: `${Math.round(0.06 * k)}px` });
        pen.restore();
      }
    });
  };
}

// The hub collars, round from the belly by along their run: plate grey, seams, bolt rows round both
// faces, a darker band round the rim, soot under the lift thrusters.
function collarFace(pen, w, h) {
  pen.fillStyle = PAINT.plate;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(60,66,72,0.6)';
  for (let k = 0; k < 16; k += 1) pen.fillRect((k / 16) * w, 0, 1, h);
  for (const v of [0.12, 0.88]) dots(pen, 0, v * h, w, v * h, 8, 1.4, '#4E555C');
  pen.fillStyle = '#7E868D';
  pen.fillRect(0, h * 0.42, w, h * 0.16);
  for (const f of [roundY(PI - 0.72), roundY(PI + 0.72)]) {
    const soot = pen.createRadialGradient(f * w, h / 2, 0, f * w, h / 2, w * 0.08);
    soot.addColorStop(0, 'rgba(24,22,22,0.85)');
    soot.addColorStop(1, 'rgba(24,22,22,0)');
    pen.fillStyle = soot;
    pen.fillRect(0, 0, w, h);
  }
}

// The bells' skin, round by along from the mouth (top) to the throat: frosted metal with its
// cooling tubes, six dark hoop bands and two straps (44), scorched at the mouth.
function bellFace(pen, w, h) {
  pen.fillStyle = COLOURS.bell;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120,126,134,0.55)';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, 0, 1, h);
  pen.fillStyle = COLOURS.strap;
  for (const v of [0.1, 0.25, 0.4, 0.55, 0.7, 0.84]) pen.fillRect(0, v * h, w, 5);
  for (const f of [0.25, 0.75]) pen.fillRect(f * w - 3, 0, 6, h);
  const scorch = pen.createLinearGradient(0, 0, 0, h * 0.12);
  scorch.addColorStop(0, 'rgba(48,40,36,0.9)');
  scorch.addColorStop(1, 'rgba(48,40,36,0)');
  pen.fillStyle = scorch;
  pen.fillRect(0, 0, w, h * 0.12);
  const root = pen.createLinearGradient(0, h * 0.86, 0, h);
  root.addColorStop(0, 'rgba(40,42,46,0)');
  root.addColorStop(1, 'rgba(40,42,46,0.9)');
  pen.fillStyle = root;
  pen.fillRect(0, h * 0.86, w, h * 0.14);
}

// The glow inside a bell: brightest at the throat (bottom), gone by the mouth.
function throatGlow(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#000000');
  g.addColorStop(0.35, '#0C0703');
  g.addColorStop(0.75, '#5A3812');
  g.addColorStop(0.93, '#D8A050');
  g.addColorStop(1, '#FFFFFF');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
}

// A bell's liner, round by along: dark heat-blued steel with its cooling channels and a soot that
// thins toward the mouth (top); the glow is laid over it by throatGlow.
function linerFace(pen, w, h) {
  pen.fillStyle = '#2A2C30';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(70,58,74,0.35)';
  pen.fillRect(0, h * 0.55, w, h * 0.45);
  pen.fillStyle = 'rgba(14,14,16,0.7)';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, 0, 1, h);
  const soot = pen.createLinearGradient(0, 0, 0, h);
  soot.addColorStop(0, 'rgba(8,8,10,0.85)');
  soot.addColorStop(1, 'rgba(8,8,10,0)');
  pen.fillStyle = soot;
  pen.fillRect(0, 0, w, h);
}

// A platter's rim tyre, round by across: worked off-white segments, each a shade off its
// neighbours, hairline joints a little darker than the paint, a few faint streaks.
function bandFace(pen, w, h) {
  pen.fillStyle = '#E4E2DA';
  pen.fillRect(0, 0, w, h);
  const n = 36;
  for (let k = 0; k < n; k += 1) {
    const v = hash(k * 11 + 3);
    pen.fillStyle = v > 0.5 ? `rgba(255,255,250,${(v - 0.5) * 0.3})` : `rgba(96,100,104,${(0.5 - v) * 0.22})`;
    pen.fillRect((k / n) * w, 0, w / n, h);
    pen.fillStyle = 'rgba(88,92,96,0.45)';
    pen.fillRect((k / n) * w, 0, 1, h);
    for (const y of [0.2, 0.8]) dot(pen, (k / n) * w + 4, y * h, 1, 'rgba(90,94,98,0.7)');
  }
  pen.fillStyle = 'rgba(110,112,114,0.25)';
  pen.fillRect(0, 0, w, 2);
  pen.fillRect(0, h - 2, w, 2);
  pen.fillStyle = 'rgba(70,72,76,0.08)';
  for (let k = 0; k < 20; k += 1) pen.fillRect(hash(k + 70) * w, hash(k + 90) * h, 10 + hash(k + 50) * 40, 1.5);
}

// The tail face from behind: dark thrust structure, plates and bolts, soot round the bells, the
// backing plates of the thruster ports.
function tailFace(pen, w, h) {
  pen.fillStyle = '#7A838C';
  pen.fillRect(0, 0, w, h);
  const c = w / 2;
  const k = w / (2 * H.tail.r);
  pen.strokeStyle = '#6A727B';
  pen.lineWidth = 3;
  for (let n = 0; n < 12; n += 1) {
    const a = (n / 12) * TAU;
    pen.beginPath();
    pen.moveTo(c, c);
    pen.lineTo(c + Math.sin(a) * c, c - Math.cos(a) * c);
    pen.stroke();
  }
  pen.strokeStyle = '#8B939C';
  pen.lineWidth = 4;
  for (const r of [0.9, 1.35]) {
    pen.beginPath();
    pen.arc(c, c, r * k, 0, TAU);
    pen.stroke();
  }
  for (let n = 0; n < 32; n += 1) dot(pen, c + Math.sin((n / 32) * TAU) * 1.43 * k, c - Math.cos((n / 32) * TAU) * 1.43 * k, 2.5, '#C4CAD0');
  for (const e of H.engines) {
    const soot = pen.createRadialGradient(c - e.x * k, c - (e.y - Y) * k, 0, c - e.x * k, c - (e.y - Y) * k, 0.8 * k);
    soot.addColorStop(0, 'rgba(10,10,12,0.9)');
    soot.addColorStop(1, 'rgba(10,10,12,0)');
    pen.fillStyle = soot;
    pen.fillRect(0, 0, w, h);
  }
  pen.fillStyle = '#D2D8DD';
  for (const s of [-1, 1]) pen.fillRect(c - s * 1.22 * k - 0.17 * k, c - 0.25 * k - 0.12 * k, 0.34 * k, 0.24 * k);
}

// The lift's surround on the belly, seen from below with the nose up: dark tiles, a yellow-and-black
// chevron ring round the opening, red KEEP CLEAR placards fore and aft, LIFT and the registry to the
// sides, arrows (19, 20).
const PLATE = { half: 0.78, deep: 0.3 };
function plateFace(pen, w, h) {
  const k = w / (2 * PLATE.half);
  const c = w / 2;
  pen.fillStyle = '#23272D';
  pen.fillRect(0, 0, w, h);
  for (let x = 0, n = 0; x < w; x += 0.15 * k) {
    for (let y = 0; y < h; y += 0.15 * k, n += 1) {
      const v = hash(n * 1.3 + 7);
      pen.fillStyle = v > 0.9 ? '#4D535A' : v > 0.5 ? '#2D3238' : '#272B31';
      pen.fillRect(x + 1, y + 1, 0.15 * k - 2, 0.15 * k - 2);
    }
  }
  // The chevron ring.
  const [r0, r1] = [H.opening.r * k, (H.opening.r + 0.11) * k];
  for (let n = 0; n < 36; n += 1) {
    const [a0, a1] = [(n / 36) * TAU, ((n + 1) / 36) * TAU];
    pen.fillStyle = n % 2 ? '#15171A' : '#E7B416';
    pen.beginPath();
    pen.arc(c, c, r1, a0, a1);
    pen.arc(c, c, r0, a1 + 0.08, a0 + 0.08, true);
    pen.fill();
  }
  // The placards.
  const placard = (x, y, words, ground, ink, wide) => {
    pen.fillStyle = ground;
    pen.fillRect(x - wide / 2, y - 0.045 * k, wide, 0.09 * k);
    text(pen, words, x, y + 1, { font: `700 ${Math.round(0.052 * k)}px ${FACE}`, color: ink, align: 'center', base: 'middle', track: '2px' });
  };
  placard(c, c - 0.71 * k, 'LIFT - KEEP CLEAR', '#B3261E', '#FFFFFF', 0.66 * k);
  placard(c, c + 0.71 * k, 'KEEP CLEAR WHILE LOWERED', '#B3261E', '#FFFFFF', 0.86 * k);
  for (const s of [-1, 1]) {
    pen.save();
    pen.translate(c + s * 0.71 * k, c);
    pen.rotate((s * PI) / 2);
    placard(0, 0, 'LIFT  SP-09', '#E7E5DC', COLOURS.ink, 0.52 * k);
    pen.restore();
  }
  pen.strokeStyle = '#E7E5DC';
  pen.lineWidth = 0.012 * k;
  for (const s of [-1, 1]) {
    pen.beginPath();
    pen.moveTo(c - 0.06 * k, c + s * 0.6 * k);
    pen.lineTo(c, c + s * 0.52 * k);
    pen.lineTo(c + 0.06 * k, c + s * 0.6 * k);
    pen.stroke();
  }
}

// The pad's top: grey tread plate with a yellow-and-black chevron rim and two foot marks (20).
function padFace(pen, w, h) {
  const c = w / 2;
  pen.fillStyle = '#7E858C';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(60,66,72,0.6)';
  pen.lineWidth = 2;
  for (let x = -w; x < w * 2; x += 14) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x + h, h);
    pen.stroke();
  }
  for (let n = 0; n < 24; n += 1) {
    const [a0, a1] = [(n / 24) * TAU, ((n + 1) / 24) * TAU];
    pen.fillStyle = n % 2 ? '#15171A' : '#E7B416';
    pen.beginPath();
    pen.arc(c, c, c, a0, a1);
    pen.arc(c, c, c * 0.84, a1 + 0.1, a0 + 0.1, true);
    pen.fill();
  }
  pen.fillStyle = '#E7B416';
  for (const s of [-1, 1]) {
    pen.beginPath();
    pen.ellipse(c + s * 0.18 * w, c + 0.04 * w, 0.06 * w, 0.13 * w, 0, 0, TAU);
    pen.fill();
  }
}

///////////////
// The parts of the hull
///////////////

// A translucent shell round the core, graded by how squarely the eye meets it: `centre` where it
// faces the eye, `edge` where it turns away, and an alpha that is thin facing and thick at the edge,
// so the white rod shows through the middle and the sides fall to deep blue (13). `rim` > 0 draws it
// as an additive halo that grows toward the edge instead. look() sets `level` and `opacity`.
function sheathMaterial(centre, edge, o = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      centre: { value: new THREE.Color(centre) },
      edge: { value: new THREE.Color(edge) },
      alphaC: { value: o.alphaC ?? 0.25 },
      alphaE: { value: o.alphaE ?? 0.75 },
      rim: { value: o.rim ?? 0 },
      soft: { value: o.soft ?? 0 },
      solid: { value: o.solid ? 1 : 0 },
      level: { value: 0.3 },
    },
    vertexShader: `varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 seen = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-seen.xyz);
  gl_Position = projectionMatrix * seen;
}`,
    fragmentShader: `uniform vec3 centre;
uniform vec3 edge;
uniform float alphaC;
uniform float alphaE;
uniform float rim;
uniform float soft;
uniform float solid;
uniform float level;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  vec3 colour = mix(edge, centre, smoothstep(0.1, 0.9, facing));
  float alpha = mix(alphaE, alphaC, smoothstep(0.0, 0.8, facing));
  if (solid > 0.0) {
    gl_FragColor = vec4((mix(edge * 0.2, centre * 0.75, pow(facing, 2.2)) + vec3(0.25, 0.22, 0.35) * pow(facing, 12.0)) * (0.45 + 0.7 * level), 1.0);
  } else if (soft > 0.0) {
    gl_FragColor = vec4(mix(edge, centre, pow(facing, 3.0)) * pow(facing, 2.2) * soft * (0.5 + 0.8 * level), 1.0);
  } else if (rim > 0.0) {
    gl_FragColor = vec4(colour * pow(1.0 - facing, 1.6) * rim * (0.4 + 0.9 * level), 1.0);
  } else {
    gl_FragColor = vec4(colour * (0.55 + 0.6 * level), alpha);
  }
  #include <colorspace_fragment>
}`,
    blending: o.solid ? THREE.NoBlending : o.rim || o.soft ? THREE.AdditiveBlending : THREE.NormalBlending,
    transparent: !o.solid,
    depthWrite: !!o.solid,
    fog: false,
    side: THREE.FrontSide,
  });
}

// The core between the platters (13): a thin white-hot rod on the axis in a blue-violet sheath whose
// edges fall to deep blue, an additive halo round that, and a few thin dark-steel cage ribs (one
// every 0.45 m, eight longerons). A glow in every gap. The keel under it ties the collars together.
function core(g, mats) {
  const C = H.core;
  const zs = [{ z: C.z0 }, { z: C.z1 }];
  const bright = basic('#F4F6FF', { fog: false });
  // The pressure hull of the archive inside it, an opaque drum the core's light falls on, and the
  // white-hot rod along its crown, over the trough the archive's aisle sees in its ceiling.
  const drum = sheathMaterial(COLOURS.violet, COLOURS.deep, { solid: true });
  revolve(g, zs.map((p) => ({ ...p, r: DRUM })), drum, { sides: 16, shadow: false });
  const rodAt = { cx: 0, cy: Y + DRUM + 0.1 };
  revolve(g, zs.map((p) => ({ ...p, ...rodAt, r: 0.07 })), bright, { sides: 8, shadow: false });
  const soft = sheathMaterial('#FFFFFF', COLOURS.violet, { soft: 1 });
  revolve(g, zs.map((p) => ({ ...p, ...rodAt, r: 0.24 })), soft, { sides: 8, shadow: false }).renderOrder = 3;
  const outer = sheathMaterial(COLOURS.violet, COLOURS.deep, { alphaC: 0.2, alphaE: 0.8 });
  revolve(g, zs.map((p) => ({ ...p, r: C.r - 0.1 })), outer, { sides: 20, shadow: false }).renderOrder = 2;
  const halo = sheathMaterial('#6C7CFF', '#2B3CC8', { rim: 1.1 });
  revolve(g, zs.map((p) => ({ ...p, r: C.r + 0.14 })), halo, { sides: 20, shadow: false }).renderOrder = 3;
  const glows = [];
  for (let i = 0; i < 4; i += 1) {
    const [z1, z0] = [H.platters[i].z - H.hub.thick / 2, H.platters[i + 1].z + H.hub.thick / 2];
    glows.push(glow(g, SPILL, 3.4, 0, Y + 0.6, (z0 + z1) / 2, 0.35));
  }
  return { bright, outer, halo, glows, drum, soft };
}

// The reels the threads run up to, round the opening.
const REEL = { r: H.reels.r - 0.03, y: H.opening.y + 0.22 };

///////////////
// Building it
///////////////

// The hull's own materials: the canvases are drawn here, once a hull.
function materials(m) {
  const wrapped = (w, h, draw) => {
    const t = canvasTex(w, h, draw);
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
  const skin = std('#FFFFFF', { rough: PAINT.rough, metal: PAINT.metal, flat: false });
  skin.map = wrapped(SKIN.w, SKIN.h, skinFace);
  skin.emissive.set('#FFFFFF');
  skin.emissiveMap = canvasTex(SKIN.w, SKIN.h, skinGlow);
  skin.emissiveIntensity = 0.55;
  const foil = std('#FFFFFF', { rough: 0.38, metal: 0.25, flat: false });
  foil.map = wrapped(FOIL.w, FOIL.h, foilFace);
  const platter = std('#FFFFFF', { rough: 0.5, metal: 0.12, flat: false });
  platter.map = canvasTex(CELL * 5, CELL, platterFace(false));
  platter.emissive.set('#FFFFFF');
  platter.emissiveMap = canvasTex(CELL * 5, CELL, platterFace(true));
  const collar = std('#FFFFFF', { rough: 0.55, metal: 0.15, flat: false });
  collar.map = wrapped(256, 128, collarFace);
  const bell = std('#FFFFFF', { rough: 0.45, metal: 0.2, flat: false });
  bell.map = wrapped(256, 256, bellFace);
  const inside = std('#FFFFFF', { rough: 0.8, flat: false });
  inside.map = wrapped(64, 128, linerFace);
  inside.emissive.set(EMBER);
  inside.emissiveMap = canvasTex(16, 128, throatGlow);
  const tail = std('#FFFFFF', { rough: 0.7, flat: false });
  tail.map = canvasTex(256, 256, tailFace);
  tail.emissive.set('#5A6068');
  tail.emissiveMap = tail.map;
  tail.emissiveIntensity = 0.7;
  const tray = std('#FFFFFF', { rough: 0.75, flat: false });
  tray.map = canvasTex(512, 512, plateFace);
  tray.map.repeat.set(1 / (2 * PLATE.half), 1 / (2 * PLATE.half));
  tray.map.offset.set(0.5, 0.5);
  const pad = std('#FFFFFF', { rough: 0.7 });
  pad.map = canvasTex(256, 256, padFace);
  const band = std('#FFFFFF', { rough: 0.45, metal: 0.08, flat: false });
  band.map = wrapped(1024, 32, bandFace);
  const cap = skin.clone();                          // the skin's canvas, the cap's part of it black, with a sheen
  cap.roughness = 0.3;
  cap.metalness = 0.3;
  const glass = std('#1B3A55', { rough: 0.04, metal: 0.75, opacity: 0.5, flat: false });
  glass.userData.glass = true;
  glass.depthWrite = false;
  for (const [material, kind] of [[skin, 'skin'], [foil, 'foil'], [platter, 'platter'], [collar, 'collar'], [bell, 'bell'], [inside, 'inside'], [band, 'band'], [tail, 'tail'], [tray, 'tray'], [pad, 'pad']]) material.userData.canvas = kind;
  return {
    skin,
    foil,
    platter,
    collar,
    bell,
    inside,
    band,
    cap,
    tail,
    tray,
    pad,
    backing: std('#D5DADF', { rough: 0.6, flat: false, emissive: '#4A5057' }),
    tan: std('#B8946A', { rough: 0.85, flat: false }),
    hull: std(PAINT.hull, { rough: PAINT.rough, metal: PAINT.metal, flat: false }),
    plate: std(PAINT.plate, { rough: 0.5, metal: 0.15, flat: false }),
    dark: std(PAINT.dark, { rough: 0.6, flat: false }),
    frame: std(COLOURS.cap, { rough: 0.5, flat: false }),
    glass,
    steel: std('#59616B', { rough: 0.45, metal: 0.5, flat: false }),
    metal: std('#8E969E', { rough: 0.4, metal: 0.35, flat: false }),
    gear: std('#9AA1A8', { rough: 0.45, metal: 0.3, flat: false }),
    gold: std('#B8923F', { rough: 0.35, metal: 0.35, flat: false }),
    shaft: std('#C9CDD0', { rough: 0.6, flat: false }),
    roof: std('#30353C', { rough: 0.6 }),
    lit: basic(CORE, { fog: false, side: THREE.DoubleSide }),
    throat: basic('#C8852E', { fog: false }),
    red: basic('#FF3B30', { fog: false }),
    green: basic('#3BFF6A', { fog: false }),
    white: basic('#FFFFFF', { fog: false }),
    accent: m.accent,
  };
}

// The model's uv is flat metres; each mesh drawn with one of the hull's pictured materials gets the
// uv that picture is drawn for, worked out from its points in the ship's coordinates (and, for the
// platters and the pad, in their own node's). Faces are kept apart so a face across the belly's
// seam never smears the picture all the way round.
const SHARE = (x, y) => ((((Math.atan2(x, y) + PI) % TAU) + TAU) % TAU) / TAU;     // a bearing as a share of the way round from the belly
const CANVAS = {
  skin: (p) => {
    const t = Math.max(0, (p.z - 9.7) / 2.8);
    const cy = p.z > 9.7 ? Y - 0.27 * Math.pow(Math.min(1, t), 1.25) : Y;
    return [(12.5 - p.z) / 9.45, 1 - SHARE(p.x, p.y - cy), true];
  },
  foil: (p) => [(-5.2 - p.z) / 4.2, 1 - SHARE(p.x, p.y - Y), true],
  collar: (p) => {
    const at = H.platters.reduce((best, q) => (Math.abs(q.z - p.z) < Math.abs(best.z - p.z) ? q : best));
    return [SHARE(p.x, p.y - Y), (p.z - at.z) / H.hub.thick + 0.5, false];
  },
  bell: (p) => {
    const e = H.engines.reduce((best, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? q : best));
    return [SHARE(p.x - e.x, p.y - e.y), 1 - (p.z - H.bell.z1) / (H.bell.z0 - H.bell.z1), false];
  },
  inside: (p) => {
    const e = H.engines.reduce((best, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(best.x - p.x, best.y - p.y) ? q : best));
    return [SHARE(p.x - e.x, p.y - e.y), (H.bell.z0 - p.z) / (H.bell.z0 - H.bell.z1), false];
  },
  tail: (p) => [0.5 - p.x / 3, 0.5 + (p.y - Y) / 3, false],
  tray: (p) => [p.x, p.z - H.pad.z, false],
};
function painted(made) {
  const mats = new Map();
  made.root.updateMatrixWorld(true);
  const back = new THREE.Matrix4().copy(made.root.matrixWorld).invert();
  const toShip = new THREE.Matrix4();
  const toNode = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  made.root.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const material = mesh.material;
    const kind = material.userData.canvas;
    if (!kind) return;
    toShip.multiplyMatrices(back, mesh.matrixWorld);
    let node = mesh;
    while (node.parent && node.parent !== made.root && !/^platter_|^pad$/.test(node.name)) node = node.parent;
    toNode.copy(node.matrixWorld).invert().multiply(mesh.matrixWorld);
    const geometry = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone());
    const at = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const uv = new Float32Array(at.count * 2);
    const platter = /^platter_(\d)$/.exec(node.name);
    for (let i = 0; i < at.count; i += 1) {
      p.fromBufferAttribute(at, i).applyMatrix4(toShip);
      q.fromBufferAttribute(at, i).applyMatrix4(toNode);
      let u = 0;
      let v = 0;
      if (kind === 'platter' && platter) {
        const k = Number(platter[1]) - 1;
        const r = H.platters[k].r;
        n.fromBufferAttribute(normal, i).transformDirection(toNode);
        const cell = (x, y) => [(CELL * k + CELL * (0.5 + x / (2 * r))) / (CELL * 5), 0.5 + y / (2 * r)];
        [u, v] = n.z > 0.5 ? cell(q.x, q.y) : n.z < -0.5 ? cell(-q.x, q.y) : [(CELL * k + 4) / (CELL * 5), 0.99];
      } else if (kind === 'band') {
        [u, v] = [SHARE(q.x, q.y), 0.5 + q.z / 0.3];
      } else if (kind === 'pad') {
        [u, v] = [0.5 + q.x / (2 * H.pad.r), 0.5 - q.z / (2 * H.pad.r)];
      } else if (CANVAS[kind]) {
        [u, v] = CANVAS[kind](p);
      }
      uv[i * 2] = u;
      uv[i * 2 + 1] = v;
    }
    // A face whose corners fall either side of the belly's seam takes the near side's share.
    if (kind === 'skin' || kind === 'foil') {
      for (let i = 0; i < at.count; i += 3) {
        const vs = [uv[i * 2 + 1], uv[i * 2 + 3], uv[i * 2 + 5]];
        if (Math.max(...vs) - Math.min(...vs) < 0.5) continue;
        const high = vs.filter((w) => w > 0.5).length >= 2;
        for (let k = 0; k < 3; k += 1) {
          const w = uv[(i + k) * 2 + 1];
          if (high && w < 0.5) uv[(i + k) * 2 + 1] = w + 1;
          if (!high && w > 0.5) uv[(i + k) * 2 + 1] = w - 1;
        }
      }
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    mesh.geometry = geometry;
    mats.set(material, true);
  });
  // The glass over the seat drawn after the hull behind it.
  made.root.traverse((mesh) => {
    if (mesh.isMesh && mesh.material.userData.glass) mesh.renderOrder = 3;
  });
}

// The large skins plated (hullglb.js, "Plating"), each under its own drawing: enamelled sheets round
// the fore spine and the collars, bare metal foil with no sheets in it round the aft spine, and the
// platters' faces enamelled whole, since each is one disc. The tiled belly, the nose cap, the bells
// and the fittings stay as they are.
const about = [[0, Y, H.r]];
const PLATED = {
  skin: { finish: 'painted', rough: 0.42, metal: 0.28, mirror: 0.95, bumps: 1.5, sheet: 0.8, from: 'round', about },
  collar: { finish: 'painted', rough: 0.46, metal: 0.3, sheet: 0.7, from: 'round', about },
  foil: { finish: 'polished', rough: 0.36, metal: 0.75, mirror: 1.1, tint: 1, layout: false },
  platter: { finish: 'painted', rough: 0.4, metal: 0.3, mirror: 0.8, layout: false },
  hull: { finish: 'painted', sheet: 0.6 },
  plate: { finish: 'painted', metal: 0.25, sheet: 0.6 },
};
const plated = (name, plain) => ({ plain, plated: plain.map ? { map: plain.map, ...PLATED[name] } : PLATED[name] });
// What a plated paint keeps of its plain one: which drawing it wears, and what of it is a lamp (the
// lit ports, the platters' numerals and the core's light on them). Gives back the paints as drawn.
function lampsKept(made, mats) {
  const drawn = { ...mats };
  made.root.traverse((mesh) => {
    const { paint } = mesh.userData.surface ?? {};
    if (!mesh.isMesh || !mesh.material.userData.plated || drawn[paint] !== mats[paint]) return;
    const [now, plain] = [mesh.material, mats[paint]];
    now.userData.canvas = plain.userData.canvas;
    if (plain.emissiveMap) Object.assign(now, { emissive: plain.emissive, emissiveMap: plain.emissiveMap, emissiveIntensity: plain.emissiveIntensity });
    drawn[paint] = now;
  });
  return drawn;
}

export function build(g, m) {
  const mats = materials(m);
  // The hull as Blender models it, each of its materials painted by name (hull.glb's PAINTS).
  const lensGlass = basic('#5C5A52', { fog: false });
  const made = hull(g, BYTES, {
    skin: plated('skin', mats.skin),
    belly: mats.skin,
    cap: mats.cap,
    foil: plated('foil', mats.foil),
    placard: mats.foil,
    platter: plated('platter', mats.platter),
    band: mats.band,
    collar: plated('collar', mats.collar),
    bell: mats.bell,
    bell_inside: mats.inside,
    lit_throat: mats.throat,
    tail: mats.tail,
    tray: mats.tray,
    padtop: mats.pad,
    glass: mats.glass,
    lit_port: { kind: 'lamp', color: '#C9B48A', bright: 0.55 },
    lit_core: mats.lit,
    lit_flood: lensGlass,
    lamp_red: mats.red,
    lamp_green: mats.green,
    lamp_white: mats.white,
    hull: plated('hull', mats.hull),
    plate: plated('plate', mats.plate),
    dark: mats.dark,
    frame: mats.frame,
    seam: { color: '#8A8B88', kind: 'paint' },
    steel: mats.steel,
    metal: mats.metal,
    bright: { color: '#C9CED3', kind: 'metal', rough: 0.3 },
    gear: mats.gear,
    gold: mats.gold,
    tan: mats.tan,
    tape: { color: COLOURS.tape, kind: 'paint' },
    backing: mats.backing,
    strap: { color: COLOURS.strap, kind: 'paint' },
    shaft: mats.shaft,
    roof: mats.roof,
  });
  const drawn = lampsKept(made, mats);
  painted(made);
  const N = made.nodes;
  legs(made, { skid_l: [0.4, 3.6, -1.125], skid_r: [-0.4, 3.6, -1.125], leg_l: [0.7, 4.0, 8.0], leg_r: [-0.7, 4.0, 8.0] });
  // What the model does not hold: the core's light, the flames, the deck's wash, the threads and
  // every lamp's halo.
  const body = new THREE.Group();
  g.add(body);
  const glowing = core(body, mats);
  const cones = [];
  for (const e of H.engines) {
    glow(body, '#FFC46A', 0.75, e.x, e.y, H.bell.z0 - 0.3, 0.6);                       // the throat's glow, falling off up the bell
    for (const kind of [0, 1, 2]) cones.push({ kind, mouth: [e.x, e.y, H.bell.z1 + 0.05], axis: [0, 0, -1], r: e.r });
  }
  for (const [x, y, z] of H.lifters) {
    const off = (z > -1 ? 1 : -1) * (H.hub.thick / 2 + 0.13);
    const turn = Math.sign(x) * (20 * PI) / 180;
    cones.push({ kind: 3, mouth: [x + 0.27 * Math.sin(turn), y + 0.02 - 0.27 * Math.cos(turn), z + off], axis: [Math.sin(turn), -Math.cos(turn), 0], r: 0.62 });
  }
  const fire = flames(body, cones);
  const wash = deckWash(g);
  // The nav lamps on platter III's rim, red at port (+x), green at starboard; the white strobe on
  // the aft spine's top; the red beacon under the keel: their halos over the model's bulbs.
  for (const [s, colour] of [[1, '#FF3B30'], [-1, '#3BFF6A']]) glow(body, colour, 1.2, s * 4.02, Y, H.platters[2].z, 0.9);
  glow(body, '#FFFFFF', 1.0, 0, 6.42, -8.4, 0.9);
  glow(body, '#FF2A20', 1.0, 0, 3.5, -2.1, 0.9);
  // The pad's three threads, and the floodlamps' glows beside the opening (hang() raises them).
  const thread = basic('#C8F6FF', { fog: false });
  const threads = H.reels.bearings.map((a) => {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 5, 1, true), thread);
    line.userData.bearing = a;
    line.visible = false;
    body.add(line);
    return line;
  });
  const flood = [-1, 1].map((s) => glow(body, '#FFF2D8', 2.2, s * 0.98, Y - Math.sqrt(H.r * H.r - 0.98 * 0.98) - 0.18, H.pad.z + 0.1, 0));
  const view = { root: g, frame: -1, camera: -1, eye: [0, 0, 0] };
  for (const part of [N.pad, N.shaft, ...threads]) watched(part, view, inColumn);
  const parts = {
    lift: N.pad,
    threads,
    flood,
    lenses: [lensGlass],
    platters: [1, 2, 3, 4, 5].map((i) => N['platter_' + i]),
    core: { ...glowing, wash: drawn.platter },
    engines: { throats: [mats.throat], inner: mats.inside },
    flame: fire,
    wash,
    view,
  };
  hang(parts, 0);
  look(parts, { spin: [0, 0, 0, 0, 0], core: 0.3, engines: 0.05, lifters: 0 });
  return parts;
}

///////////////
// What moves
///////////////

// The pad `drop` metres below its stowed place (0 stowed, DROP resting on the deck), its threads
// run from its rim up to the reels round the opening; the floodlamps come up as it lowers.
const DIM = new THREE.Color('#5C5A52');
const LAMP = new THREE.Color('#FFF6E2');
export function hang(parts, drop) {
  if (!parts?.lift) return;
  const d = Math.min(DROP, Math.max(0, drop));
  parts.lift.position.y = H.pad.stow - d;
  const top = REEL.y - 0.05;
  for (const line of parts.threads ?? []) {
    const a = line.userData.bearing;
    const from = new THREE.Vector3(Math.sin(a) * (H.pad.r - 0.04), H.pad.stow - d, H.pad.z + Math.cos(a) * (H.pad.r - 0.04));
    const to = new THREE.Vector3(Math.sin(a) * REEL.r, top, H.pad.z + Math.cos(a) * REEL.r);
    line.visible = d > 0.02;
    line.scale.set(1, Math.max(0.001, from.distanceTo(to)), 1);
    line.position.copy(from).lerp(to, 0.5);
    line.quaternion.setFromUnitVectors(UP, to.clone().sub(from).normalize());
  }
  const on = d / DROP;
  for (const halo of parts.flood ?? []) halo.material.opacity = 0.85 * on;
  for (const lens of parts.lenses ?? []) lens.color.copy(DIM).lerp(LAMP, on);
}

// The hull's look for the levels flight.js works out: each platter turned, the core from its idle
// glow (0.3) to white (1) and the cyan wash it throws on the platters' hubs, each engine's throat,
// the glow inside its bell and its plume, each lift thruster's plume.
const EMBER = new THREE.Color('#C8852E');
const HOT = new THREE.Color('#E9E2FF');
const CYAN = new THREE.Color(SPILL);
const WHITE = new THREE.Color('#FFFFFF');
const VIOLET = new THREE.Color(COLOURS.violet);
const BURNING = new THREE.Color();
export function look(parts, levels) {
  if (!parts?.platters) return;
  parts.platters.forEach((turn, i) => {
    turn.rotation.z = levels.spin?.[i] ?? 0;
  });
  const c = Math.min(1, Math.max(0, levels.core ?? 0.3));
  const C = parts.core;
  C.bright.color.copy(CYAN).lerp(WHITE, 0.75 + 0.25 * c);
  C.outer.uniforms.level.value = c;
  C.halo.uniforms.level.value = c;
  C.drum.uniforms.level.value = c;
  C.soft.uniforms.level.value = c;
  for (const sprite of C.glows) sprite.material.opacity = 0.15 + 0.6 * c;
  C.wash.emissiveIntensity = 0.15 + 0.85 * c;
  const e = Math.min(1, Math.max(0, levels.engines ?? 0));
  BURNING.copy(EMBER).lerp(HOT, Math.max(0.05, Math.pow(e, 0.8)));
  for (const throat of parts.engines.throats) throat.color.copy(BURNING);
  parts.engines.inner.emissive.copy(BURNING).multiplyScalar(e > 0.02 ? 0.5 + e : 0.6);
  // The flames: each kind its own length (set from its mouth), width and brightness.
  const l = Math.min(1, Math.max(0, levels.lifters ?? 0));
  const { made, uniforms } = parts.flame;
  made.visible = e > 0.08 || l > 0.02;                // at rest (0.05) the bells hold only their ember
  for (let k = 0; k < 3; k += 1) {
    uniforms.lens.value[k] = FLAME[k].len * (e > 0.02 ? 0.3 + 0.7 * e : 0.001);
    uniforms.wide.value[k] = 0.7 + 0.3 * e;
    uniforms.level.value[k] = e > 0.02 ? e : 0;
  }
  uniforms.lens.value[3] = FLAME[3].len * (0.3 + 0.7 * l);
  uniforms.wide.value[3] = 0.8 + 0.2 * l;
  uniforms.level.value[3] = l > 0.02 ? l : 0;
  // The wash across the deck, blown out from under the lift thrusters, turning slowly.
  if (parts.wash) {
    parts.wash.visible = l > 0.02;
    parts.wash.material.opacity = 0.75 * l;
    parts.wash.scale.setScalar(l > 0.02 ? 0.6 + 0.4 * l : 0.001);   // folded to nothing at rest, so it never sets the berth's size
  }
}
