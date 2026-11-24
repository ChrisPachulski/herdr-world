// The jump point, as seen through the Milano's canopy: what lies outside the ship from the moment
// it jumps until it comes out at the other end (interior.flight, contract.md, "Flying from inside").
// A Marvel jump point is not Star Wars hyperspace, so the Milano does not borrow the Falcon's. The
// gate is drawn hexagonal, as the judges of this ship asked; that the films' jump points are
// hexagonal is not verified here (no reference for it could be checked), so this remains this
// file's reading of them.
//
// Ahead, a point brightens and opens into a hexagonal gate that grows to fill most of the view, its
// rim a thin turning band of pale gold, cream and pale blue with sparks running round it, its face a
// honeycomb lattice of pale light over the stars beyond, twisted as through a lens. The Milano dives
// in: the gate swells past the canopy frame in a brief gold-white flash. Inside, the fold is a
// six-sided tunnel, its walls a honeycomb lattice with hexagonal bands of pale gold and blue light
// rushing past, rippling; midway it squeezes and stretches along its length once. The far gate
// rushes up, a second, shorter flash, and the stars are still again. Going home the same plays with
// its hues the other way round, blue first. The hues are toned to the films' gold light (frame 17,
// a crash and not a jump, is the nearest the reference board has); a real jump-point frame from
// gotg2 has not been checked against it.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: the stars are
// placed by a hash of their number, and each picture only sets a few numbers the shaders read.
import { THREE } from '../../../storyboard/rig.js';

export const SECONDS = 6;
const STARS = 1200;                                 // the still stars round the view
const SKY = 600;                                    // and how far off they are
const RIM = 60;                                     // the ring's radius
const FAR = 2000;                                   // how far off the ring is when it first shows, a point
const NEAR = RIM / 0.36;                            // how far off it is once open, filling most of the view
const TUBE = 30;                                    // the fold's radius
const LONG = 1200;                                  // and its length
const BANDS = 90;                                   // rings of light down its length

// A fixed scatter: the same number every time for the same i.
const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// Where the jump is at p (0 to 1): how open the near ring is and how far it has come at the ship,
// the far ring's approach, how much of the fold shows, how hard it squeezes, how far the bands have
// run, and how white the two flashes wash the view.
export function stage(p) {
  const q = clamp(p);
  const open = ease(0.02, 0.2, q);
  const dive = ease(0.2, 0.32, q);
  const tunnel = ease(0.27, 0.36, q) * (1 - ease(0.82, 0.9, q));
  const squeeze = bump(0.5, 0.58, 0.68, q);
  const far = ease(0.78, 0.9, q);
  const flash = 0.65 * bump(0.255, 0.275, 0.3, q) + 0.4 * bump(0.875, 0.888, 0.905, q);
  // The bands come at a steady run through the fold, gathering pace in and easing out.
  const travel = 60 * (q - 0.27) * ease(0.27, 0.4, q) + 20 * ease(0.7, 0.92, q);
  return { open, dive, tunnel, squeeze, far, flash, travel };
}

// The three hues of the rim and the fold, outbound and home.
const HUES = {
  out: ['#E6C27E', '#F4E6C6', '#8FB6DA'],
  home: ['#8FB6DA', '#F4E6C6', '#E6C27E'],
};

// How the jump lights a room that looks out on it: how bright, and in what colour.
export function shine(p, outbound = true) {
  const { open, dive, tunnel, flash } = stage(p);
  const hues = (outbound ? HUES.out : HUES.home).map((c) => new THREE.Color(c));
  const k = (clamp(p) * 3) % 1;
  const i = Math.floor(clamp(p) * 3) % 3;
  const colour = hues[i].clone().lerp(hues[(i + 1) % 3], k);
  colour.lerp(new THREE.Color('#FFD8F2'), clamp(flash * 1.4));
  const amount = Math.min(1, 0.2 * open * (1 - dive) + 0.55 * tunnel + flash);
  return { amount, color: `#${colour.getHexString()}` };
}

const PALETTE_GLSL = `
uniform vec3 hueA;
uniform vec3 hueB;
uniform vec3 hueC;
vec3 hues(float x) {
  float k = fract(x) * 3.0;
  if (k < 1.0) return mix(hueA, hueB, smoothstep(0.0, 1.0, k));
  if (k < 2.0) return mix(hueB, hueC, smoothstep(1.0, 2.0, k));
  return mix(hueC, hueA, smoothstep(2.0, 3.0, k));
}`;

// The honeycomb: for a point, how far it lies inside its cell of a lattice of hexagons one unit
// across (0 on a cell's edge), and which cell it is in.
const HEX_GLSL = `
vec3 honeycomb(vec2 p) {
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(p - c.xy * s, p - (c.zw + 0.5) * s);
  vec4 pick = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5);
  vec2 q = abs(pick.xy);
  return vec3(0.5 - max(dot(q, s * 0.5), q.x), pick.zw);
}
float cell(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}`;

const plainVertex = `
varying vec2 vAt;
void main() {
  vAt = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// The ring's rim: a band of the three hues turning round it, a bright line along its middle, and
// sparks running round.
const rimFragment = `
${PALETTE_GLSL}
uniform float spin;
uniform float bright;
varying vec2 vAt;
void main() {
  float round_ = vAt.x;
  float across = abs(vAt.y - 0.5) * 2.0;
  vec3 colour = hues(round_ * 3.0 + spin);
  float core = 1.0 - smoothstep(0.0, 0.9, across);
  float spark = step(0.965, fract(round_ * 40.0 - spin * 6.0)) * (1.0 - across);
  gl_FragColor = vec4((colour * (0.5 + core) + vec3(1.0) * spark * 1.5) * bright, 1.0);
}`;

// The gate's face: a honeycomb lattice of light across the hexagon, its lines in the three hues and
// a cell here and there lit through, turning about the middle as through a lens, over the stars
// beyond and a faint violet glow; it fades toward the rim.
const lensFragment = `
${PALETTE_GLSL}
${HEX_GLSL}
uniform float twist;
uniform float bright;
varying vec2 vAt;
void main() {
  vec2 c = vAt * 2.0 - 1.0;
  float edge = max(abs(c.y), max(abs(dot(c, vec2(0.866, 0.5))), abs(dot(c, vec2(0.866, -0.5))))) / 0.866;
  float r = length(c);
  float turn = twist * (1.0 - r) * (1.0 - r) * 6.0;
  vec2 t = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * c;
  vec3 h = honeycomb(t * 7.0);
  float line = 1.0 - smoothstep(0.015, 0.05, h.x);
  float lit = step(0.9, cell(h.yz)) * 0.35;
  vec3 colour = hues(cell(h.yz) + twist * 0.1);
  float a = atan(t.y, t.x);
  vec2 g = vec2(a * 24.0, r * 30.0);
  float star = step(0.94, cell(floor(g))) * (1.0 - smoothstep(0.05, 0.22, length(fract(g) - 0.5)));
  vec3 glow = vec3(0.3, 0.24, 0.14) * (1.0 - r) * 0.5;
  vec3 face = glow + vec3(0.9, 0.92, 1.0) * star * 0.7 + colour * (line * 0.8 + lit);
  gl_FragColor = vec4(face * bright * (1.0 - smoothstep(0.82, 1.0, edge)), 1.0);
}`;

// The fold's wall, six-sided: a honeycomb lattice over it and hexagonal rings of light down its
// length rushing past, each in a hue that shifts along it and with time; the wall ripples; it
// squeezes in and the rings stretch apart once, midway.
const foldVertex = `
uniform float travel;
uniform float squeeze;
varying vec2 vAt;
void main() {
  vAt = uv;
  float along = 1.0 - uv.y;
  float round_ = uv.x * 6.28318;
  float ripple = 1.0 + 0.06 * sin(along * 40.0 - travel * 4.0 + round_ * 6.0);
  vec3 p = position;
  p.xy *= ripple * (1.0 - 0.45 * squeeze * sin(3.14159 * clamp(along * 3.0, 0.0, 1.0)));
  p.z *= 1.0 + 0.8 * squeeze;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const foldFragment = `
${PALETTE_GLSL}
${HEX_GLSL}
uniform float travel;
uniform float tunnel;
uniform float flash;
uniform float p;
uniform float squeeze;
varying vec2 vAt;
void main() {
  float along = 1.0 - vAt.y;
  float run = along * ${BANDS.toFixed(1)} / (1.0 + 0.8 * squeeze) + travel;
  float band = fract(run);
  float ring = smoothstep(0.0, 0.12, band) * (1.0 - smoothstep(0.22, 0.42, band));
  // Each ring is one hue, the three taking turns, the whole run of them turning with time.
  vec3 colour = hues((floor(run) + floor(p * 9.0)) / 3.0 + 0.001);
  vec3 deep = vec3(0.02, 0.015, 0.01);
  float far = smoothstep(0.7, 1.0, along);
  vec3 h = honeycomb(vec2(vAt.x * 18.0, run * 0.9));
  float lattice = (1.0 - smoothstep(0.02, 0.06, h.x)) * (0.35 + 0.65 * ring);
  vec3 lit = deep + colour * (ring * 0.7 + lattice * 0.55) * (0.85 - 0.5 * far);
  gl_FragColor = vec4(lit * tunnel + vec3(1.0, 0.94, 0.82) * flash, 1.0);
}`;

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#020106');
  const carried = new THREE.Group();
  scene.add(carried);
  const colours = (home) => (home ? HUES.home : HUES.out).map((c) => new THREE.Color(c));
  const huesOf = (home) => {
    const [a, b, c] = colours(home);
    return { hueA: { value: a }, hueB: { value: b }, hueC: { value: c } };
  };
  const additive = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };

  // The still stars, spread over the whole sky round the eye, a pixel or two across.
  const spread = new Float32Array(STARS * 3);
  const shades = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i += 1) {
    const y = 2 * hash(i * 3 + 11) - 1;
    const a = hash(i * 3 + 12) * Math.PI * 2;
    const o = Math.sqrt(1 - y * y);
    spread.set([o * Math.cos(a) * SKY, y * SKY, o * Math.sin(a) * SKY], i * 3);
    const k = 0.35 + 0.65 * hash(i * 3 + 13) ** 2;
    shades.set([k * 0.92, k * 0.92, k], i * 3);
  }
  const field = new THREE.BufferGeometry();
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  const still = new THREE.Points(field, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, vertexColors: true, toneMapped: false, ...additive }));
  still.frustumCulled = false;
  carried.add(still);

  // A gate: its hexagonal rim and the latticed face inside it, facing the eye along +z, a flat edge
  // at its foot. Two of them, the near gate the ship dives into and the smaller far gate it comes
  // out through.
  const ring = (scale) => {
    const group = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM * scale, RIM * scale * 0.025, 6, 6), new THREE.ShaderMaterial({
      uniforms: { spin: { value: 0 }, bright: { value: 1 }, ...huesOf(!outbound) },
      vertexShader: plainVertex,
      fragmentShader: rimFragment,
      side: THREE.DoubleSide,
      ...additive,
    }));
    const lens = new THREE.Mesh(new THREE.CircleGeometry(RIM * scale * 0.97, 6), new THREE.ShaderMaterial({
      uniforms: { twist: { value: 0 }, bright: { value: 1 }, ...huesOf(!outbound) },
      vertexShader: plainVertex,
      fragmentShader: lensFragment,
      side: THREE.DoubleSide,
      ...additive,
    }));
    rim.frustumCulled = false;
    lens.frustumCulled = false;
    group.add(lens, rim);
    group.rotation.z = Math.PI / 6;
    group.visible = false;
    carried.add(group);
    return { group, rim, lens };
  };
  const near = ring(1);
  const far = ring(0.7);

  // The fold: an open six-sided tube round the line ahead, seen from inside, from just behind the
  // eye to far ahead, turned to stand on a flat face as the gate does. Its uv runs 1 at the near end
  // to 0 at the far one.
  const wall = new THREE.CylinderGeometry(TUBE, TUBE, LONG, 6, 48, true);
  wall.rotateX(-Math.PI / 2);
  wall.rotateZ(Math.PI / 6);
  wall.translate(0, 0, -LONG / 2 + 2);
  const fold = new THREE.Mesh(wall, new THREE.ShaderMaterial({
    uniforms: { travel: { value: 0 }, tunnel: { value: 0 }, flash: { value: 0 }, p: { value: 0 }, squeeze: { value: 0 }, ...huesOf(!outbound) },
    vertexShader: foldVertex,
    fragmentShader: foldFragment,
    side: THREE.BackSide,
    ...additive,
  }));
  fold.frustumCulled = false;
  fold.visible = false;
  carried.add(fold);

  // The flash, washing the whole view: a ball round the eye.
  const wash = new THREE.Mesh(new THREE.SphereGeometry(40, 16, 8), new THREE.MeshBasicMaterial({ color: '#FFD8F2', side: THREE.BackSide, opacity: 0, toneMapped: false, ...additive }));
  wash.frustumCulled = false;
  wash.renderOrder = 3;
  carried.add(wash);

  const at = new THREE.Vector3();
  const disposables = [field, still.material, wall, fold.material, wash.geometry, wash.material, ...[near, far].flatMap(({ rim, lens }) => [rim.geometry, rim.material, lens.geometry, lens.material])];
  let home = !outbound;
  const setHues = (back) => {
    if (back === home) return;
    home = back;
    const [a, b, c] = colours(home);
    for (const material of [near.rim.material, far.rim.material, near.lens.material, far.lens.material, fold.material]) {
      material.uniforms.hueA.value.copy(a);
      material.uniforms.hueB.value.copy(b);
      material.uniforms.hueC.value.copy(c);
    }
  };
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: FAR + LONG + 200 },
    // p runs 0 to 1 through the jump. Only numbers are set here; the shaders draw the rest.
    frame(p, camera, out = outbound) {
      const q = clamp(p);
      const now = stage(q);
      setHues(out === false);
      if (camera) carried.position.copy(at.setFromMatrixPosition(camera.matrixWorld));
      // The near ring: from a point far off, opening as it comes, then rushing past the eye.
      const d = now.dive > 0 ? NEAR * (1 - now.dive) - 30 * now.dive : NEAR * (FAR / NEAR) ** (1 - now.open);
      near.group.position.z = -d;
      near.group.visible = q > 0.015 && d > -25;
      near.rim.material.uniforms.spin.value = q * 4;
      near.rim.material.uniforms.bright.value = 0.3 + 0.7 * now.open;
      near.lens.material.uniforms.twist.value = 0.4 + q * 3;
      near.lens.material.uniforms.bright.value = now.open * (1 - now.dive);
      // The far ring, rushing up at the end of the fold.
      const e = NEAR * 0.7 * (FAR / NEAR) ** (1 - now.far) * (1 - ease(0.86, 0.92, q)) - 25 * ease(0.86, 0.92, q);
      far.group.position.z = -e;
      far.group.visible = q > 0.76 && q < 0.93;
      far.rim.material.uniforms.spin.value = -q * 4;
      far.lens.material.uniforms.twist.value = -1 - q * 2;
      far.lens.material.uniforms.bright.value = now.far * 0.6;
      // The fold.
      const u = fold.material.uniforms;
      u.travel.value = now.travel;
      u.tunnel.value = now.tunnel;
      u.flash.value = now.flash * 0.3;
      u.p.value = q;
      u.squeeze.value = now.squeeze;
      fold.visible = now.tunnel > 0.001;
      // The flash, and the still stars, gone while the fold is all round.
      wash.material.opacity = Math.min(0.85, now.flash);
      wash.visible = now.flash > 0.001;
      still.material.opacity = 1 - now.tunnel;
      still.visible = still.material.opacity > 0.001;
    },
    dispose() {
      for (const item of disposables) item.dispose();
    },
  };
}
