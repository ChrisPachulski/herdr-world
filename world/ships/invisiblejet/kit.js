// The Invisible Jet's own materials and fittings, shared by every file in this folder: the
// palette read from Wonder Woman 1984's frames, the polished grey metal of the hull, the vanish
// (the hull breaking up into glinting mottled patches, and the rippling, rainbow-fringed edges
// that are all that is left of it once it is invisible), and the fittings both the hull and the
// cockpit build: the grey ejection seats with their red two-lobed headrests, the centre column
// standing between them with its stack of lit panels and its two pipes, and the two angular hoods
// over the panel that meet in a zig-zag. The hull builds them plainly, to be seen through the
// canopy and through the invisible hull; the cockpit builds them in full.
import { THREE, std, basic, box, cyl, sign, text, fitFont } from '../../../storyboard/rig.js';
import { between } from '../stock.js';
import { SILL, SEAT_PAN, SEATS, COLUMN, HOODS, CANOPY, VANISH } from './plan.js';

// The colours, as the film's night and hangar light show them.
export const PAL = {
  hull: '#50575C',                                  // the fuselage and wings: dark-to-medium grey, glossy
  belly: '#646B70',                                 // the polished belly that catches the hangar light
  radome: '#2C3034',                                // the nose radome, darker than the fuselage
  fin: '#8C9296',                                   // the fin, pale grey with darker patches
  patch: '#5E6569',
  frame: '#1E2226',                                 // the canopy's bows and rails: dark metal
  glass: '#AFC4CC',                                 // the canopy's panes, from outside
  gear: '#3C4144',                                  // the gear legs and doors, dark and dim
  tyre: '#141516',
  serial: '#C0221E',                                // the red stencil 0889
  tag: '#D3261F',                                   // the red tags on the stores
  chock: '#E2B21A',                                 // the yellow chocks in the hangar
  tub: '#474C4A',                                   // the cockpit's worn grey metal, a little green
  wall: '#525755',
  panel: '#262C2A',                                 // the instrument panel, black-grey
  hood: '#272B2A',                                  // the glareshield hoods, dark grey
  seat: '#6E7477',                                  // the ejection-seat frames, grey
  headrest: '#A0201F',                              // the red headrest pads
  cushion: '#2E3330',
  webbing: '#5C5E57',                               // the harness straps, grey webbing
  pipe: '#8A9093',                                  // the column's pipes to the headrests
  chrome: '#C9CED4',                                // the throttles and the bat-handle toggles
  collar: '#C49A3A',                                // the throttles' gold collars
  stripe: '#E8C21E',                                // the yellow of the yellow-and-black placard
  knob: '#16181A',
  lamp: '#F4F6EC',                                  // the round white lamp buttons, lit
  phosphor: '#5CFF9A',                              // the green CRT scopes
  crt: '#04140A',
  legend: '#E9ECE4',                                // engraved white legends
  burn: '#FF9A3C',                                  // the afterburners: orange-white
  core: '#FFE4B0',
  green: '#3DFF6A',                                 // the port lamp
  red: '#FF2A26',                                   // the starboard and belly lamps
  white: '#F6F8FF',                                 // the landing light
  glint: '#E8F0FF',                                 // the edge glints of the vanish
  violet: '#7466FF',                                // the blue-violet of the invisible hull's edges
  instruments: '#B4C3BC',                           // the cockpit's light: grey with a faint teal grade
};
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const STENCIL = '"DIN Condensed", "Arial Narrow", sans-serif';

// ---- the metal ----

// The hull's polished metal: glossy enough to throw back the hangar's floodlights, smooth-shaded.
// With no environment map in the hangar, a high metalness would read black, so it stays moderate.
export const metal = (color, rough = 0.32) => std(color, { rough, metal: 0.45, flat: false });
// The cockpit's worn painted metal, flat-shaded for its panels and brackets.
export const paint = (color, rough = 0.7) => std(color, { rough, metal: 0.15 });
// A lamp that glows in its own colour, unlit. Each call makes its own, so that one can fade alone.
export const lit = (color, opacity) => basic(color, opacity === undefined ? { fog: false } : { fog: false, opacity });

// ---- the vanish ----
//
// One `veil` per jet holds what every vanishing material of that jet reads: how far gone the hull
// is (0 solid, 1 invisible), the time for the ripple, and the matrix that takes a point of the
// world into the hull's own coordinates, so the patches stay put on the jet as it flies.

export function veil() {
  return { uGone: { value: 0 }, uTime: { value: 0 }, uHull: { value: new THREE.Matrix4() } };
}

// The mottle the patches are cut by, and how much sooner a point goes: the fin's upper half and
// the outer wings break up first, as on the take-off roll.
const MOTTLE = `
varying vec3 vHull;
float ijHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float ijNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(ijHash(i), ijHash(i + vec3(1, 0, 0)), f.x), mix(ijHash(i + vec3(0, 1, 0)), ijHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(ijHash(i + vec3(0, 0, 1)), ijHash(i + vec3(1, 0, 1)), f.x), mix(ijHash(i + vec3(0, 1, 1)), ijHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float ijMottle(vec3 p) {
  float n = 0.65 * ijNoise(p * 1.7) + 0.35 * ijNoise(p * 4.3 + 7.1);
  float first = 0.3 * clamp((p.y - 3.3) / 2.6, 0.0, 1.0) + 0.3 * clamp((abs(p.x) - 1.2) / 5.7, 0.0, 1.0);
  return n - first;
}`;

// Patch a lit material of the hull so that, as the veil's uGone runs from 0 to 1, it breaks up
// into mottled patches that go one by one, each hole's edge glinting white as it opens. At 0 it
// draws as it always did. The material is changed in place and returned.
export function dissolve(material, v) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGone: v.uGone, uHull: v.uHull });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uHull;\nvarying vec3 vHull;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHull = (uHull * modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uGone;\n${MOTTLE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float ijN = ijMottle(vHull);
  float ijK = -0.4 + 1.45 * uGone;
  if (ijN < ijK) discard;
  float ijEdge = (uGone > 0.001 && uGone < 0.999) ? 1.0 - smoothstep(0.0, 0.07, ijN - ijK) : 0.0;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += ijEdge * vec3(1.7, 1.8, 2.0);');
  };
  material.customProgramCacheKey = () => 'ij-dissolve';
  return material;
}

// What is left of the hull once it is invisible: a rippling glassy edge, nothing face-on and
// strongest where the surface turns away from the eye, blue-violet with iridescent rainbow
// fringes, and thin bright glints along the sharpest edges. It adds light and hides nothing. Draw
// it on the same shapes as the solid skin; its strength is uShow, 0 to 1, its own per material.
// Within 4 m of the eye it fades out, so that from the cockpit the hull is not there at all;
// uNear, 0 to 1, brings it in to half a metre, for the owner climbing aboard.
const GHOST_VERTEX = `
uniform mat4 uHull;
varying vec3 vHull;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vView = cameraPosition - world.xyz;
  vHull = (uHull * world).xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;
const GHOST_FRAGMENT = `
uniform float uShow;
uniform float uNear;
uniform float uTime;
varying vec3 vHull;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float turn = 1.0 - facing;
  float rim = pow(turn, 3.0);
  float ripple = 0.5 + 0.5 * sin(vHull.z * 3.1 + vHull.y * 2.3 + uTime * 1.7 + sin(vHull.x * 2.0 + uTime * 0.9));
  float hue = fract(turn * 1.6 + ripple * 0.35 + vHull.z * 0.05);
  vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (hue + vec3(0.0, 0.33, 0.67)));
  vec3 edge = mix(vec3(0.42, 0.38, 1.0), rainbow, 0.55) * rim * (0.55 + 0.45 * ripple);
  float glint = pow(turn, 14.0) * 1.4;
  float far = smoothstep(mix(4.0, 0.4, uNear), mix(12.0, 2.0, uNear), length(vView));  // close by, from the cockpit, the hull is not there at all; boarding, it is
  gl_FragColor = vec4((edge * 0.5 + vec3(glint) * 0.7) * uShow * far, 1.0);
}`;
export function ghost(v) {
  return new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 }, uNear: { value: 0 }, uTime: v.uTime, uHull: v.uHull },
    vertexShader: GHOST_VERTEX,
    fragmentShader: GHOST_FRAGMENT,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    toneMapped: false,
  });
}

// The invisible hull's glass: the same shapes as the shell, clear, bending what lies behind them
// (the renderer's transmission pass of what is drawn solid), rippling as the jet is carried along,
// with a thin rainbow film on it (15, 16, 17). Its strength is its opacity, 0 to 1, set with the
// shell's: at 0 it is not drawn.
export function refract(v) {
  const material = new THREE.MeshPhysicalMaterial({
    color: '#E6ECFF',
    metalness: 0,
    roughness: 0.05,
    transmission: 1,
    thickness: 1.1,
    ior: 1.33,
    iridescence: 1,
    iridescenceIOR: 1.7,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: v.uTime, uHull: v.uHull });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uHull;\nvarying vec3 vHull;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvHull = (uHull * modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vHull;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 ijWave = vec3(sin(vHull.z * 4.1 + uTime * 2.3 + sin(vHull.y * 3.0)), sin(vHull.y * 5.3 - uTime * 1.9 + vHull.x * 2.0), 0.0);
  normal = normalize(normal + 0.24 * ijWave);`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.a *= smoothstep(4.0, 12.0, length(vViewPosition));');
  };
  material.customProgramCacheKey = () => 'ij-refract';
  return material;
}

// How far gone the hull is at t, 0 solid to 1 invisible: breaking up over VANISH.out from `at`
// (null: never made to vanish), and coming back over VANISH.back from `back` (null: not coming
// back). Coming back from partway gone starts from there.
export function gone(t, at = null, back = null) {
  const out = at === null || at === undefined ? 0 : between(t, at, at + VANISH.out);
  if (back === null || back === undefined) return out;
  const was = at === null || at === undefined ? 0 : between(back, at, at + VANISH.out);
  return Math.min(out, was * (1 - between(t, back, back + VANISH.back)));
}
// How hard the edge glints flare at t, 0 to 1: up quickly as the hull starts to go or to come
// back, held, and down to nothing by the time it is done; nothing at rest either way.
export function sparkle(t, at = null, back = null) {
  const bump = (u, span) => (u <= 0 || u >= span ? 0 : Math.min(1, u / 0.25) * Math.min(1, (span - u) / (0.4 * span)));
  const a = at === null || at === undefined ? 0 : bump(t - at, VANISH.out);
  const b = back === null || back === undefined ? 0 : bump(t - back, VANISH.back);
  return Math.max(a, b);
}

// Whether the owner is aboard: seated, or on their feet in the cockpit under the canopy.
// drive.zone keeps the last zone stood in after they climb out, so the feet are what tell.
export function aboard(drive = {}) {
  const f = drive.feet;
  return !!drive.seated || (!!f && f.y > SILL - 0.6 && Math.abs(f.x) < 1.0 && f.z > CANOPY.rear && f.z < CANOPY.front);
}

// ---- the seats ----

// The seats' materials, fresh for each jet.
export function seatMats() {
  return {
    frame: paint(PAL.seat, 0.55),
    pad: std(PAL.headrest, { rough: 0.55, flat: false }),
    cushion: paint(PAL.cushion, 0.85),
    webbing: paint(PAL.webbing, 0.9),
    dark: paint('#2A2E30', 0.6),
    pipe: paint(PAL.pipe, 0.45),
  };
}

// A cushion with rounded edges: a rounded rectangle w by h, d deep, its face toward +z, centred.
function rounded(w, h, d, r) {
  const shape = new THREE.Shape();
  const [x, y] = [w / 2 - r, h / 2 - r];
  shape.moveTo(-x, -h / 2);
  shape.lineTo(x, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -y);
  shape.lineTo(w / 2, y);
  shape.quadraticCurveTo(w / 2, h / 2, x, h / 2);
  shape.lineTo(-x, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, y);
  shape.lineTo(-w / 2, -y);
  shape.quadraticCurveTo(-w / 2, -h / 2, -x, -h / 2);
  const bevel = Math.min(r, d / 2) * 0.8;
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.002, d - 2 * bevel), curveSegments: 3, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.9, bevelSegments: 2 });
  geometry.translate(0, 0, -(d - 2 * bevel) / 2);
  geometry.computeVertexNormals();
  return geometry;
}
export function pad(parent, w, h, d, material, x, y, z, rx = 0, r = 0.03) {
  const mesh = new THREE.Mesh(rounded(w, h, d, r), material);
  mesh.position.set(x, y, z);
  mesh.rotation.x = rx;
  parent.add(mesh);
  return mesh;
}

// One grey ejection seat, as the film's (20, 27): a bucket with a dark cushion, a back raked by
// SEATS.rake, two tall channel rails behind it carrying the headbox, the red headrest of two
// upright lobes on its face, and, in full, the linkages and handles on the headbox's sides, the
// harness of grey webbing, and the seat's firing handle on the front of the bucket. Built round
// `x`, its cushion's top at SEAT_PAN over SEATS.z. `full` false is the plain seat the hull shows
// through its canopy. Returns the group.
export function seat(parent, x, mats, full = true) {
  const g = new THREE.Group();
  g.position.set(x, SEAT_PAN, SEATS.z);
  parent.add(g);
  const [wide, deep] = SEATS.pan;
  const back = SEATS.back - SEATS.z;                // where the back meets the pan, from the cushion's middle
  const lean = Math.tan(SEATS.rake);
  const tall = SEATS.top - SEAT_PAN;
  const up = (h) => back - h * lean;                // the back's face at height h over the cushion
  // The bucket and the cushion.
  box(g, wide + 0.06, 0.3, deep, mats.frame, 0, -0.2, 0, false);
  if (full) pad(g, wide - 0.04, deep - 0.06, 0.08, mats.cushion, 0, -0.03, 0.01, -Math.PI / 2, 0.035);
  else box(g, wide - 0.04, 0.07, deep - 0.06, mats.cushion, 0, -0.035, 0.01, false);
  // The back, raked, and its cushion.
  const rest = box(g, wide, tall - 0.24, 0.08, mats.frame, 0, (tall - 0.24) / 2, up((tall - 0.24) / 2) - 0.06, false);
  rest.rotation.x = SEATS.rake;
  if (full) pad(g, wide - 0.08, 0.58, 0.07, mats.cushion, 0, 0.36, up(0.36) + 0.015, SEATS.rake, 0.03);
  // The channel rails either side, from under the bucket to the top of the headbox.
  for (const side of [-1, 1]) {
    const rail = box(g, 0.045, tall + 0.36, 0.07, mats.frame, side * (wide / 2 + 0.02), (tall - 0.36) / 2, up((tall - 0.36) / 2) - 0.08, false);
    rail.rotation.x = SEATS.rake;
  }
  // The headbox between the rails' tops, and the red pad of two upright lobes on its face.
  const head = SEATS.head;
  const hy = head.y - SEAT_PAN;
  const face = head.z - SEATS.z;                    // the pads' front, from the cushion's middle
  box(g, wide - 0.02, head.h + 0.12, 0.16, mats.frame, 0, hy + 0.03, face - head.d - 0.08, false);
  for (const side of [-1, 1]) pad(g, head.w / 2 - 0.006, head.h, head.d, mats.pad, side * head.w / 4, hy, face - head.d / 2, 0, full ? 0.035 : 0.02);
  if (!full) return g;
  // The linkages and handles on the headbox's sides (27): a bracket, a lever with a ball end,
  // and a cylinder across.
  for (const side of [-1, 1]) {
    const sx = side * (wide / 2 + 0.06);
    box(g, 0.03, 0.2, 0.12, mats.frame, sx, hy - 0.02, face - 0.2, false);
    const lever = box(g, 0.022, 0.2, 0.022, mats.frame, sx + side * 0.02, hy - 0.16, face - 0.16, false);
    lever.rotation.x = 0.6;
    const end = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), mats.frame);
    end.position.set(sx + side * 0.02, hy - 0.25, face - 0.1);
    g.add(end);
    cyl(g, 0.03, 0.03, 0.05, mats.frame, sx, hy + 0.06, face - 0.2, 10, false).rotation.z = Math.PI / 2;
  }
  // The harness: shoulder straps down the back cushion, lap straps across the cushion, and the
  // box where they meet.
  for (const side of [-1, 1]) {
    box(g, 0.05, 0.62, 0.012, mats.webbing, side * 0.1, 0.38, up(0.38) + 0.06, false).rotation.x = SEATS.rake;
    box(g, 0.05, 0.012, 0.34, mats.webbing, side * 0.15, 0.015, 0.02, false).rotation.y = side * 0.35;
  }
  box(g, 0.08, 0.06, 0.03, mats.dark, 0, 0.06, 0.2, false);
  // The firing handle on the front of the bucket, yellow and black.
  box(g, 0.1, 0.03, 0.03, std(PAL.stripe, { rough: 0.5 }), 0, -0.08, deep / 2 + 0.03, false);
  return g;
}

// ---- the centre column ----

// Rows and columns of black knobs, each with its white pointer, over a w by h canvas.
function knobs(pen, w, h, rows, cols) {
  const r = Math.min(w / cols, h / rows) * 0.26;
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      const x = (w * (j + 0.5)) / cols;
      const y = (h * (i + 0.55)) / rows;
      pen.fillStyle = '#0D0F10';
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#9AA2A0';
      pen.fillRect(x - 1, y - r * 0.92, 2, r * 0.7);
    }
  }
}

// The column's four panels, top down (24, 21, 23): knobs and small dials; a small panel of two
// knobs; the block of round white lamp buttons with their legends; and the switch panel at the
// foot. Each is drawn on its own face.
export function columnFace(kind) {
  return (pen, w, h) => {
    pen.fillStyle = '#1E2422';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#59625E';
    pen.lineWidth = Math.max(2, w * 0.02);
    pen.strokeRect(1, 1, w - 2, h - 2);
    const small = `600 ${Math.round(w * 0.075)}px ${FACE}`;
    if (kind === 'dials') {
      for (const [x, y] of [[0.3, 0.3], [0.7, 0.3]]) {
        pen.fillStyle = '#060808';
        pen.beginPath();
        pen.arc(w * x, h * y, w * 0.15, 0, Math.PI * 2);
        pen.fill();
        pen.strokeStyle = PAL.legend;
        pen.lineWidth = 2;
        pen.beginPath();
        pen.arc(w * x, h * y, w * 0.12, Math.PI * 0.8, Math.PI * 2.2);
        pen.stroke();
      }
      pen.save();
      pen.translate(0, h * 0.5);
      knobs(pen, w, h * 0.45, 2, 3);
      pen.restore();
      text(pen, 'NAV', w * 0.3, h * 0.08, { font: small, color: PAL.legend, align: 'center', base: 'middle' });
      text(pen, 'TACAN', w * 0.7, h * 0.08, { font: small, color: PAL.legend, align: 'center', base: 'middle' });
    } else if (kind === 'small') {
      knobs(pen, w, h, 1, 2);
    } else if (kind === 'lamps') {
      ['MASTER', 'FUEL', 'HYD', 'GEN', 'OXY', 'CANOPY', 'SPIN', 'FIRE'].forEach((word, i) => {
        const x = w * (i % 2 ? 0.56 : 0.08);
        const y = (h * (Math.floor(i / 2) + 0.5)) / 4;
        pen.fillStyle = PAL.lamp;
        pen.beginPath();
        pen.arc(x + w * 0.07, y, w * 0.06, 0, Math.PI * 2);
        pen.fill();
        text(pen, word, x + w * 0.16, y, { font: fitFont(pen, word, w * 0.26, Math.round(w * 0.07), FACE, 600, 0), color: PAL.legend, base: 'middle' });
      });
    } else {
      for (let i = 0; i < 4; i += 1) {
        const x = (w * (i + 0.5)) / 4;
        pen.fillStyle = '#B9BFC2';
        pen.fillRect(x - w * 0.02, h * 0.3, w * 0.04, h * 0.3);
        pen.fillStyle = '#0C0E0F';
        pen.beginPath();
        pen.arc(x, h * 0.72, w * 0.05, 0, Math.PI * 2);
        pen.fill();
      }
    }
  };
}

// The centre column between the headrests: a narrow grey box from COLUMN.y0 to COLUMN.y1, its
// four panels on its forward face at COLUMN.panels, and the two grey pipes arching from its top
// to the top of each seat's headbox. `full` false draws the panels at a lower resolution and the
// pipes coarser, for the hull. Returns { group, lamps }: the lamp block's face, which a room may
// light or dim.
export function column(parent, mats, full = true) {
  const g = new THREE.Group();
  parent.add(g);
  const { x, z, y0, y1, w, d } = COLUMN;
  box(g, w, y1 - y0, d, mats.frame, x, (y0 + y1) / 2, z, false);
  const front = z + d / 2 + 0.003;
  const heights = [0.26, 0.12, 0.2, 0.2];
  const kinds = ['dials', 'small', 'lamps', 'switches'];
  let lamps = null;
  COLUMN.panels.forEach((y, i) => {
    const face = sign(g, w - 0.02, heights[i], columnFace(kinds[i]), { x, y, z: front, ppm: full ? 900 : 260, fog: true });
    if (kinds[i] === 'lamps') lamps = face;
  });
  for (const side of [-1, 1]) {
    const path = new THREE.CatmullRomCurve3([
      [x + side * 0.05, y1 - 0.02, z],
      [x + side * 0.16, y1 + 0.06, z + 0.02],
      [side * (SEATS.x - 0.05), SEATS.head.y + SEATS.head.h / 2 + 0.06, SEATS.head.z - SEATS.head.d - 0.06],
    ].map((p) => new THREE.Vector3(...p)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(path, full ? 12 : 5, 0.022, full ? 8 : 5, false), mats.pipe ?? mats.frame));
  }
  return { group: g, lamps };
}

// ---- the hoods ----

// The two angular glareshield hoods over the panel (21, 23, 30), one in front of each seat,
// meeting in a zig-zag: each a flat top HOODS.flat either side of its seat's x, its outer side
// coming down to the rail and its inner side down into the V between them, a lip over the panel
// and a sloping front face down to the sill. Pass a double-sided material. Returns the two meshes.
export function hoods(parent, material) {
  const made = [];
  const [lipZ, lipY] = HOODS.lip;
  const [frontZ, topY] = HOODS.front;
  const drop = topY - lipY;
  for (const side of [-1, 1]) {
    const cx = side * SEATS.x;
    // The cross-section from the outer foot to the V, at the front edge of the flat top.
    const section = [[side * (SEATS.x + 0.44), HOODS.side], [cx + side * HOODS.flat, topY], [cx - side * HOODS.flat, topY], [side * 0.004, HOODS.notch]];
    const rows = [
      section.map(([sx, sy]) => [sx, sy - drop * (sy >= topY - 1e-6 ? 1 : 0.4), lipZ]),
      section.map(([sx, sy]) => [sx, sy, frontZ]),
      section.map(([sx]) => [sx, HOODS.side, HOODS.foot]),
    ];
    const index = [];
    const n = section.length;
    for (let r = 0; r < rows.length - 1; r += 1) {
      for (let i = 0; i < n - 1; i += 1) {
        const a = r * n + i;
        index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat().flat(), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    parent.add(mesh);
    made.push(mesh);
  }
  return made;
}

// The stencil the serial and the placards are drawn in: `words` in `color`, filling the canvas.
export const stencil = (words, color) => (pen, w, h) => {
  text(pen, words, w / 2, h / 2, { font: fitFont(pen, words, w * 0.96, Math.round(h * 0.86), STENCIL, 700, 2), color, align: 'center', base: 'middle' });
};
