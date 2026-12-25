// What the sick bay is made with: its light by night, worked out in each material as it is drawn (lamps
// that pool and throw the beds' shadows, the moonlight through the great window, the window and the
// lit shelves mirrored in every glaze), its tiles' relief, and shapes round enough to stand beside.
import { THREE, std, canvasTex } from './kit.js';
import { LOW, PAGE, TAU } from './glazed.js';
import { hash, sheet, turned } from '../../props/bedroom-kit.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => t * t * (3 - 2 * t);

const chain = (material, name, change) => {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (shader, renderer) => { was?.call(material, shader, renderer); change(shader); };
  material.customProgramCacheKey = () => name + ' ' + key;
  return material;
};

// A copy of one of the ship's own materials without what is kept beside it: pictures in there would each be written out as text.
export const copied = (material) => {
  const kept = material.userData;
  material.userData = {};
  const copy = material.clone();
  material.userData = kept;
  return copy;
};

///////////////
// Light
///////////////

const LAMPS = 8;
const BOXES = 5;
const HEAD = `uniform mat4 toRoom;
uniform vec3 roomLow;
uniform vec3 roomHigh;
uniform vec3 lampAt[${LAMPS}];
uniform vec3 lampRun[${LAMPS}];
uniform vec3 lampTint[${LAMPS}];
uniform vec4 lampAim[${LAMPS}];
uniform vec3 lampHow[${LAMPS}];
uniform vec3 boxLow[${BOXES}];
uniform vec3 boxHigh[${BOXES}];
uniform sampler2D moonMap;
uniform vec4 moonRect;
uniform vec3 moonWay;
uniform vec3 moonTint;
uniform sampler2D paneMap;
uniform sampler2D shelfMap;
uniform vec4 shelfRect;
uniform vec3 shine;
uniform vec3 sky;
uniform vec3 bounce;
uniform float worn;
varying vec3 vInRoom;
float nightHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nightNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(nightHash(i), nightHash(i + vec3(1, 0, 0)), f.x), mix(nightHash(i + vec3(0, 1, 0)), nightHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(nightHash(i + vec3(0, 0, 1)), nightHash(i + vec3(1, 0, 1)), f.x), mix(nightHash(i + vec3(0, 1, 1)), nightHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float nightClear(vec3 at, vec3 way, float soft) {
  float open = 1.0;
  for (int i = 0; i < ${BOXES}; i++) {
    vec3 a = (boxLow[i] - at) / way;
    vec3 b = (boxHigh[i] - at) / way;
    vec3 near = min(a, b);
    vec3 far = max(a, b);
    float from = max(max(near.x, near.y), near.z);
    float to = min(min(min(far.x, far.y), far.z), 1.0);
    open *= 1.0 - smoothstep(0.0, soft, to - max(from, 0.0)) * smoothstep(0.0, 0.03, from);
  }
  return open;
}
`;
const BODY = `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
  float seen = max(dot(n, eye), 0.02);
  float rough = clamp(roughnessFactor, 0.06, 1.0);
  #ifdef NIGHT_FULL
  // Relief too fine for the eye from here dulls the gloss rather than sparkling in it.
  vec3 turnX = dFdx(n), turnY = dFdy(n);
  rough = sqrt(sqrt(clamp(rough * rough * rough * rough + min(0.6 * (dot(turnX, turnX) + dot(turnY, turnY)), 0.12), 0.0, 1.0)));
  #endif
  vec3 paint = diffuseColor.rgb;
  vec3 low = vInRoom - roomLow;
  vec3 high = roomHigh - vInRoom;
  #ifdef NIGHT_FULL
  // Years of use: stains that dull the glaze, and grime that gathers toward the floor.
  float stain = smoothstep(0.42, 0.85, 0.6 * nightNoise(vInRoom * 1.9) + 0.4 * nightNoise(vInRoom * 7.3));
  float foot = exp(-max(low.y, 0.0) / 0.16) * (1.0 - abs(n.y));
  paint *= 1.0 - worn * (0.38 * stain + 0.5 * foot * (0.5 + 0.5 * nightNoise(vInRoom * 11.0)));
  rough = clamp(rough + worn * (0.2 * stain + 0.25 * foot), 0.06, 1.0);
  #endif
  vec3 body = paint * (1.0 - 0.85 * metalnessFactor);
  vec3 f0 = mix(vec3(0.045), paint, metalnessFactor);
  vec3 side = 1.0 - abs(n);
  vec3 shut = 1.0 - 0.3 * (exp(-max(low, 0.0) / 0.12) + exp(-max(high, 0.0) / 0.12)) * side - 0.3 * (exp(-max(low, 0.0) / 0.7) + exp(-max(high, 0.0) / 0.7)) * side;
  float shade = shut.x * shut.y * shut.z;
  vec3 got = mix(bounce, sky, 0.5 + 0.5 * n.y) * shade * (body + 0.5 * f0 * metalnessFactor);
  vec3 back = reflect(-eye, n);
  float a0 = rough * rough;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 spot = lampAt[i];
    float run = dot(lampRun[i], lampRun[i]);
    if (run > 0.0) spot += lampRun[i] * clamp(dot(vInRoom - spot, lampRun[i]) / run, 0.0, 1.0);
    vec3 way = spot - vInRoom;
    float d = max(length(way), 1e-3);
    way /= d;
    float far = d / lampHow[i].x;
    if (far >= 1.0) continue;
    float fall = (1.0 - far * far * far * far); fall *= fall / (1.0 + 2.2 * d * d);
    if (lampAim[i].w > -1.5) fall *= mix(0.05, 1.0, smoothstep(lampAim[i].w, lampHow[i].z, dot(-way, lampAim[i].xyz)));
    float on = max(dot(n, way), 0.0);
    float soft = max((dot(n, way) + 0.25) / 1.25, 0.0);
    #ifdef NIGHT_FULL
    if (i == 0) fall *= mix(0.06, 1.0, nightClear(vInRoom, spot - vInRoom, 0.07));
    #endif
    float big = lampHow[i].y / d;
    float a = clamp(a0 + big * 0.35, 0.004, 1.0);
    vec3 mid = normalize(way + eye);
    float nh = max(dot(n, mid), 0.0);
    float q = nh * nh * (a * a - 1.0) + 1.0;
    float lobe = min(a0 * a0 / (q * q), 160.0);
    vec3 fresnel = f0 + (1.0 - f0) * pow(1.0 - max(dot(eye, mid), 0.0), 5.0);
    got += lampTint[i] * fall * (body * mix(soft, on, 0.75) * shade + fresnel * lobe * 0.25 * smoothstep(0.0, 0.08, on));
  }
  // What metal mirrors of the dim room: pale tiles over green ones, the floor's cream and black, the dark vault.
  if (metalnessFactor > 0.2) {
    vec3 ray = back + vec3(1e-4);
    vec3 to = (mix(roomLow, roomHigh, step(0.0, ray)) - vInRoom) / ray;
    float k = min(to.x, min(to.y, to.z));
    float up = low.y + ray.y * k;
    float blur = 0.05 + 0.9 * rough;
    vec3 room = mix(vec3(0.02, 0.055, 0.04), vec3(0.42, 0.31, 0.19), smoothstep(1.0 - blur, 1.0 + blur, up));
    room = mix(room, vec3(0.05, 0.045, 0.05), smoothstep(3.4, 5.2, up));
    vec2 slab = (vInRoom + ray * k).xz * 4.443;
    float fine = fwidth(slab.x) + fwidth(slab.y);
    float pale = mix(smoothstep(-blur - fine, blur + fine, sin(slab.x + slab.y) * sin(slab.x - slab.y)), 0.5, smoothstep(0.4, 1.6, fine));
    room = mix(mix(vec3(0.02, 0.03, 0.025), vec3(0.3, 0.23, 0.15), pale), room, smoothstep(0.0, 0.02 + 0.3 * blur, up));
    got += f0 * metalnessFactor * room * (1.0 - 0.5 * rough) * shade;
  }
  #ifdef NIGHT_FULL
  // The moonlight, through the window's own shape, stopped by what stands in it.
  float back0 = moonRect.x;
  if (moonWay.z < -0.02 && vInRoom.z > back0 + 0.02) {
    float k = (back0 - vInRoom.z) / moonWay.z;
    vec2 uv = (vInRoom.xy + moonWay.xy * k - vec2(moonRect.y, moonRect.z)) / vec2(moonRect.w, moonRect.w * shine.z);
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) {
      vec3 beam = textureLod(moonMap, uv, clamp(0.3 + k * 0.42, 0.0, 5.0)).rgb * nightClear(vInRoom, moonWay * k, 0.05);
      vec3 mid = normalize(moonWay + eye);
      float power = 2.0 / max(a0 * a0, 0.002);
      got += moonTint * beam * (body * max(dot(n, moonWay), 0.0) + f0 * pow(max(dot(n, mid), 0.0), power) * min(power * 0.05, 5.0));
    }
  }
  // What a glaze or a polish mirrors: the window, and the lit shelves at the far end, from where they stand.
  float polish = clamp(1.0 - rough * 1.7, 0.0, 1.0);
  if (polish > 0.0) {
    vec3 mirror = (f0 + (1.0 - f0) * pow(1.0 - seen, 5.0)) * polish;
    if (back.z < -0.02 && vInRoom.z > back0 + 0.1) {
      float k = (back0 - vInRoom.z) / back.z;
      vec2 uv = (vInRoom.xy + back.xy * k - vec2(moonRect.y, moonRect.z)) / vec2(moonRect.w, moonRect.w * shine.z);
      if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) got += mirror * textureLod(paneMap, uv, clamp(1.0 + rough * k * 2.4, 0.0, 6.0)).rgb * shine.x;
    }
    if (back.x < -0.02 && vInRoom.x > shelfRect.x + 0.1) {
      float k = (shelfRect.x - vInRoom.x) / back.x;
      vec3 hit = vInRoom + back * k;
      vec2 uv = vec2((-hit.z - shelfRect.y) / shelfRect.z, hit.y / shelfRect.w);
      if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) got += mirror * textureLod(shelfMap, uv, clamp(0.6 + rough * k * 2.0, 0.0, 6.0)).rgb * shine.y;
    }
  }
  #endif
  outgoingLight += got;
}
#include <opaque_fragment>`;

// The room's light. Each lamp: { at, run (a line of light from there), color, power, range (nothing past
// it), size (how broad it shines in a gloss), aim and cone [outer, inner] in degrees for a spot }. The
// first throws the shadows of "boxes" [[low], [high]], as the moon does. "window" { at: [x, y] its lower
// left, wide, high, z, way, map, pane, tint, shine }; "shelves" { x, d, long, high, map, shine }.
// Returns light(material, wear): wear from 0, clean, to 1.
export function night(ctx, { lamps, boxes = [], window: pane, shelves, sky, bounce, low, high }) {
  const all = (n, make) => Array.from({ length: n }, (_, k) => make(lamps[k], k));
  const vec = (v) => new THREE.Vector3(...v);
  const cos = (deg) => Math.cos((deg * Math.PI) / 180);
  const shared = {
    toRoom: { value: ctx.toRoom }, roomLow: { value: vec(low) }, roomHigh: { value: vec(high) },
    lampAt: { value: all(LAMPS, (l) => vec(l?.at ?? [0, -99, 0])) },
    lampRun: { value: all(LAMPS, (l) => vec(l?.run ?? [0, 0, 0])) },
    lampTint: { value: all(LAMPS, (l) => new THREE.Color(l?.color ?? '#000000').multiplyScalar(l?.power ?? 0)) },
    lampAim: { value: all(LAMPS, (l) => { const d = l?.aim ? vec(l.aim).normalize() : vec([0, -1, 0]); return new THREE.Vector4(d.x, d.y, d.z, l?.cone ? cos(l.cone[0]) : -2); }) },
    lampHow: { value: all(LAMPS, (l) => new THREE.Vector3(l?.range ?? 0.01, l?.size ?? 0.05, l?.cone ? cos(l.cone[1]) : 1)) },
    boxLow: { value: Array.from({ length: BOXES }, (_, k) => vec(boxes[k]?.[0] ?? [0, -90, 0])) },
    boxHigh: { value: Array.from({ length: BOXES }, (_, k) => vec(boxes[k]?.[1] ?? [0.01, -89.9, 0.01])) },
    moonMap: { value: pane.map }, moonRect: { value: new THREE.Vector4(pane.z, pane.at[0], pane.at[1], pane.wide) }, moonWay: { value: vec(pane.way).normalize() }, moonTint: { value: new THREE.Color(pane.tint).multiplyScalar(pane.power) },
    paneMap: { value: pane.pane }, shelfMap: { value: shelves.map }, shelfRect: { value: new THREE.Vector4(shelves.x, shelves.d, shelves.long, shelves.high) },
    shine: { value: new THREE.Vector3(pane.shine, shelves.shine, pane.high / pane.wide) },
    sky: { value: new THREE.Color(sky) }, bounce: { value: new THREE.Color(bounce) },
  };
  const light = (material, wear = 0.3) => {
    const own = { value: wear };
    return chain(material, 'tardis-ward-night', (shader) => {
      Object.assign(shader.uniforms, shared, { worn: own });
      shader.vertexShader = 'uniform mat4 toRoom;\nvarying vec3 vInRoom;\n' + shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 spot = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vInRoom = (toRoom * modelMatrix * spot).xyz;
}`);
      shader.fragmentShader = (LOW ? '' : '#define NIGHT_FULL\n') + HEAD + shader.fragmentShader
        // None of the ship's own lamps: those of the corridor outside reach through the wall.
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0);')
        .replace('#include <opaque_fragment>', BODY);
    });
  };
  light.lamps = shared.lampTint.value;
  light.at = shared.lampAt.value;
  return light;
}

// Liquid with a lamp behind its glass: brightest through its middle, dark where it thins at the edge.
export const juice = (material, k = 1) => chain(material, 'tardis-juice' + k, (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float through = abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (0.02 + ${k.toFixed(2)} * through * through * through); diffuseColor.rgb *= 0.35; }`);
});

///////////////
// Tiles
///////////////

// The relief and the gloss of a wall of glazed tiles, reckoned point by point: each tile pillowed at
// its edges, set a hair out of true so that each catches a light at its own moment, its glaze
// uneven. Returns { normal, gloss } textures, or nulls without a page.
const settle = (texture, per, aniso = 8) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(1 / per[0], 1 / per[1]); texture.anisotropy = aniso; return texture; };
export function relief({ size, cols, rows, shift = 0, gap = 0.035, edge = 0.14, tilt = 0.05, wave = 0.05, steep = 0.75, rough = 0.12, per }) {
  if (!PAGE) return { normal: null, gloss: null };
  const [w, h] = size;
  const [normal, gloss] = [new Uint8Array(w * h * 4), new Uint8Array(w * h * 4)];
  const [tw, th] = [w / cols, h / rows];
  const least = Math.min(tw, th);
  const [joint, soft] = [least * gap, least * edge];
  const one = Array.from({ length: cols * rows }, (_, k) => [(hash(k * 3.7) - 0.5) * 2 * tilt, (hash(k * 5.9) - 0.5) * 2 * tilt, hash(k * 7.1) * TAU, rough + 0.07 * hash(k * 9.7) ** 3]);
  const slope = (d) => { const q = (d - joint) / soft; return q < 1 ? steep * (1 - q) * (1 - q) : 0; };
  let [row, ripple] = [-1, null];
  for (let y = 0, at = 0; y < h; y += 1) {
    const j = Math.floor(y / th);
    const fy = y - j * th;
    if (j !== row) { row = j; ripple = Array.from({ length: cols }, (_, i) => { const p = one[j * cols + i][2]; const line = (n, f) => Float32Array.from({ length: Math.ceil(n) + 1 }, (_, q) => f(q)); return [line(tw, (q) => Math.sin(q * 0.09 + p)), line(tw, (q) => Math.cos(q * 0.08 + p * 3)), line(th, (q) => Math.cos(q * 0.11 + p * 2)), line(th, (q) => Math.sin(q * 0.12 + p))]; }); }
    for (let x = 0; x < w; x += 1, at += 4) {
      const xs = (x + (j % 2 ? shift * tw : 0)) % w;
      const i = Math.floor(xs / tw);
      const fx = xs - i * tw;
      const t = one[j * cols + i];
      const [l, r, b, u] = [fx, tw - fx, fy, th - fy];
      const near = Math.min(l, r, b, u);
      let [nx, ny, g] = [0, 0, 0.92];
      if (near > joint) {
        nx = t[0] + slope(r) - slope(l) + wave * ripple[i][0][fx | 0] * ripple[i][2][fy | 0];
        ny = t[1] + slope(u) - slope(b) + wave * ripple[i][1][fx | 0] * ripple[i][3][fy | 0];
        g = t[3];
      } else { const q = near / joint; nx = (l === near ? -1 : r === near ? 1 : 0) * -0.35 * q; ny = (b === near ? -1 : u === near ? 1 : 0) * -0.35 * q; }
      const k = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      normal[at] = 127.5 + 127.5 * nx * k; normal[at + 1] = 127.5 + 127.5 * ny * k; normal[at + 2] = 127.5 + 127.5 * k; normal[at + 3] = 255;
      gloss[at + 1] = g * 255; gloss[at + 3] = 255;
    }
  }
  const made = [normal, gloss].map((data) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return settle(t, per); });
  return { normal: made[0], gloss: made[1] };
}

// The colour of the same wall: ink(k, i, j) gives each tile's [hue, saturation, lightness]; the glaze
// pools dark toward its middle, thins over the edges, and is crazed; a few tiles are cracked or were
// replaced. Row 0 is the foot, as in relief().
export function glaze({ size, cols, rows, shift = 0, gap = 0.035, grout, ink, per, craze = 3, pool = 0.22 }) {
  const k0 = LOW ? 0.5 : 1;
  return settle(canvasTex(size[0] * k0, size[1] * k0, (pen, w, h) => {
    const [tw, th] = [w / cols, h / rows];
    const least = Math.min(tw, th);
    pen.fillStyle = grout;
    pen.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j += 1) for (let i = -1; i < cols; i += 1) {
      const c = (i + cols) % cols;
      const k = j * cols + c;
      const x = (i + (j % 2 ? 1 - shift : 0) + (j % 2 && !shift ? -1 : 0)) * tw + least * gap;
      const y = h - (j + 1) * th + least * gap;
      const [a, b] = [tw - 2 * least * gap, th - 2 * least * gap];
      if (x > w || x + a < 0) continue;
      const [hue, sat, l] = ink(k, c, j);
      const tone = (v, al = 1) => `hsla(${hue},${sat}%,${clamp(v, 0, 100)}%,${al})`;
      pen.fillStyle = tone(l * 1.05);
      pen.fillRect(x, y, a, b);
      const g = pen.createRadialGradient(x + a * (0.35 + 0.3 * hash(k * 7.7)), y + b * (0.4 + 0.3 * hash(k * 9.1)), 0, x + a / 2, y + b / 2, a * 0.58);
      g.addColorStop(0, tone(l * (1 - pool), 0.9));
      g.addColorStop(1, tone(l, 0));
      pen.fillStyle = g;
      pen.fillRect(x, y, a, b);
      pen.lineWidth = Math.max(0.6, w / 1500);
      const crack = hash(k * 15.1) > 0.94;
      pen.strokeStyle = crack ? tone(l * 0.25, 0.7) : tone(l * 0.45, 0.13);
      for (let q = 0; q < (crack ? 1 : craze); q += 1) {
        let [p, s] = [x + a * hash(k * 11 + q * 3.1), crack ? y : y + b * hash(k * 13 + q * 5.7)];
        pen.beginPath();
        pen.moveTo(p, s);
        for (let e = 0; e < 4; e += 1) { p = clamp(p + (hash(k + q * 7 + e * 1.9) - 0.5) * a * 0.4, x, x + a); s = crack ? y + (b * (e + 1)) / 4 : clamp(s + (hash(k * 2 + q * 3 + e * 2.7) - 0.5) * b * 0.7, y, y + b); pen.lineTo(p, s); }
        pen.stroke();
      }
    }
  }), per);
}

///////////////
// Shapes
///////////////

const [few, most] = [LOW ? 0.46 : 0.62, (n, k) => (n < 7 ? n : Math.max(6, Math.round(n * k)))];
// Faces with no width, where a shape closes to a point, are left out.
const pruned = (g) => {
  const [p, all, kept] = [g.attributes.position, g.index.array, []];
  const same = (a, b) => Math.abs(p.getX(a) - p.getX(b)) + Math.abs(p.getY(a) - p.getY(b)) + Math.abs(p.getZ(a) - p.getZ(b)) < 1e-7;
  for (let k = 0; k < all.length; k += 3) if (!same(all[k], all[k + 1]) && !same(all[k + 1], all[k + 2]) && !same(all[k], all[k + 2])) kept.push(all[k], all[k + 1], all[k + 2]);
  g.setIndex(kept);
  return g;
};
// An outline without the points that move it by less than "slack".
const spare = (list, slack) => {
  if (list.length < 3) return list;
  const [a, b] = [list[0], list.at(-1)];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dx, dy);
  let [far, at] = [0, 0];
  for (let i = 1; i < list.length - 1; i += 1) { const p = list[i]; const d = l < 1e-9 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l; if (d > far) [far, at] = [d, i]; }
  return far <= slack ? [a, b] : [...spare(list.slice(0, at + 1), slack), ...spare(list.slice(at), slack).slice(1)];
};
// Turned on a lathe, with as many sides as its size shows unless told.
export const lathe = (profile, sides = 0, slack = 0.0055) => { const r = Math.max(...profile.map(([v]) => v)); return pruned(turned(spare(profile, Math.min(slack, r * 0.15)), most(sides || (r < 0.012 ? 5 : r < 0.022 ? 7 : r < 0.04 ? 10 : r < 0.08 ? 14 : r < 0.16 ? 20 : 34), few))); };
// A round bar through points, a ring of it wherever it has turned by some 20 degrees and no more.
export function rod(points, r, segs = 1, sides = 0, turn = 0) {
  const thick = typeof r === 'function' ? r : () => r;
  const t = Math.max(thick(0), thick(0.5));
  const n = most(sides || (t < 0.006 ? 3 : t < 0.0125 ? 4 : t < 0.021 ? 6 : 8), few);
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const m = segs === 1 && points.length === 2 ? 1 : Math.max(segs * 2, points.length * 4);
  const frames = curve.computeFrenetFrames(m, false);
  const kept = [0];
  const bend = Math.cos(LOW ? 0.55 : turn || (t < 0.013 ? 0.44 : 0.31));
  for (let i = 1; i < m; i += 1) { const last = kept.at(-1); const swell = Math.abs(thick(i / m) - thick(last / m)) > t * 0.16; if (swell || frames.tangents[last].dot(frames.tangents[i]) < bend) kept.push(i); }
  kept.push(m);
  const long = curve.getLength();
  return sheet(n, kept.length - 1, (u, v) => {
    const i = kept[Math.round(v * (kept.length - 1))];
    const c = curve.getPointAt(i / m);
    const [p, q, k] = [frames.normals[i], frames.binormals[i], thick(i / m)];
    const [x, y] = [Math.cos(u * TAU) * k, Math.sin(u * TAU) * k];
    return [c.x + p.x * x + q.x * y, c.y + p.y * x + q.y * y, c.z + p.z * x + q.z * y];
  }, (u, v) => [u * 0.1, (kept[Math.round(v * (kept.length - 1))] / m) * long], true);
}
export const knob = (r) => new THREE.SphereGeometry(r, ...(r < 0.012 ? [5, 3] : r < 0.022 ? [7, 4] : r < 0.05 ? [10, 6] : [16, 10]));
export const loop = (r, thick, sides = 0) => new THREE.TorusGeometry(r, thick, thick < 0.0085 ? 3 : thick < 0.015 ? 4 : 6, most(sides || (r < 0.025 ? 9 : r < 0.06 ? 14 : r < 0.2 ? 24 : 40), few));

// A vessel of rounded oblongs one over another: rings [half across, half deep, height, how square (2 an
// ellipse, 9 nearly a box)], from its foot up its outside and, if it is open, down its inside. All its
// sides go into its corners, where they show.
export function vessel(rings, sides = 24) {
  const n = Math.max(2, Math.round((sides * (LOW ? 0.3 : 0.45)) / 4));
  const around = [];
  for (let c = 0; c < 4; c += 1) for (let i = 0; i <= n; i += 1) around.push([c, ((c + i / n) * Math.PI) / 2]);
  around.push([4, TAU]);
  return pruned(sheet(around.length - 1, rings.length - 1, (u, v) => {
    const [a, b, y, p] = rings[Math.round(v * (rings.length - 1))];
    const [, t] = around[Math.round(u * (around.length - 1))];
    const f = Math.min(1, 2 / p);
    const c = Math.floor(Math.min(3.999, around[Math.round(u * (around.length - 1))][0]));
    const [sx, sz] = [[1, -1], [-1, -1], [-1, 1], [1, 1]][c];
    const [q, s] = [Math.cos(t), -Math.sin(t)];
    return u === 1 ? [a, y, -b * (1 - f)] : [sx * a * (1 - f) + q * a * f, y, sz * b * (1 - f) + s * b * f];
  }, (u, v) => [u * 2, v], true));
}

// Cloth or leather laid by at(u, v), darkened by shade(u, v) from 0 to 1 where it folds away.
export function draped(cols, rows, at, uv, shade) {
  const [c, r] = [most(cols, few), most(rows, few)];
  const g = sheet(c, r, at, uv);
  const tone = new Float32Array((c + 1) * (r + 1) * 3);
  for (let j = 0, k = 0; j <= r; j += 1) for (let i = 0; i <= c; i += 1, k += 3) tone.fill(clamp(shade(i / c, j / r), 0.08, 1.1), k, k + 3);
  g.setAttribute('color', new THREE.BufferAttribute(tone, 3));
  return g;
}

// The creases of slept-in linen at (a, b) metres: sharp ridges that run together, 0 to about 1.
export const creased = (a, b, seed) => {
  let sum = 0;
  for (let k = 0; k < 5; k += 1) {
    const t = hash(k * 3.3 + seed) * Math.PI;
    const f = 5 + 6 * hash(k * 5.1 + seed);
    const s = Math.sin((a * Math.cos(t) + b * Math.sin(t)) * f + 1.3 * Math.sin(a * 4.1 + k + seed) + 1.1 * Math.sin(b * 3.7 - k * 2 + seed));
    sum += (1 - Math.abs(s)) ** 2.5 * 0.34;
  }
  return sum;
};

// Coral as the ship grows it, up a wall and out over a vault: a bony limb along points, "wide" and "deep"
// thick at the foot and thinning to "end" of that, flared at its root, knotted, pitted and never round.
export function growth(points, wide, deep, end, segs, sides, seed, flare = 0.7) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const [n, m] = [most(segs, few), most(sides, few)];
  const long = curve.getLength();
  const tone = [];
  const frames = curve.computeFrenetFrames(n, false);
  const g = sheet(m, n, (u, v) => {
    const i = Math.round(v * n);
    const [c, p, q] = [curve.getPointAt(v), frames.normals[i], frames.binormals[i]];
    const a = u * TAU;
    const s = v * long;
    const fat = (v > 0.999 ? 0.05 : v > 0.94 ? 0.75 : 1) * mix(1, end, v ** 0.8) * (1 + flare * (1 - v) ** 5) * (1 + 0.13 * Math.sin(s * 5.3 + seed) + 0.08 * Math.sin(s * 11.7 + seed * 2));
    const lump = 1 + 0.15 * Math.sin(a * 3 + s * 2.1 + seed) + 0.1 * Math.sin(a * 2 - s * 4.3 + seed * 3) + 0.07 * Math.sin(a * 5 + s * 9 + seed);
    const pit = Math.max(0, Math.sin(a * 4 + s * 13 + seed) * Math.sin(a * 3 - s * 17 + seed * 2) - 0.55) * 0.5;
    const k = fat * (lump - pit);
    tone.push(clamp(0.45 + 0.75 * (lump - 0.72) * 1.4 - 1.6 * pit, 0.2, 1.05));
    const [x, y] = [Math.cos(a) * wide * k, Math.sin(a) * deep * k];
    return [c.x + p.x * x + q.x * y, c.y + p.y * x + q.y * y, c.z + p.z * x + q.z * y];
  }, (u, v) => [u * Math.max(1, Math.round((wide + deep) * Math.PI * 2.2)), v * long * 2.6 + seed], true);
  const color = new Float32Array(tone.length * 3);
  tone.forEach((t, i) => color.set([t, t * 0.985, t * 0.95], i * 3));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return g;
}

// A gallery's floor: boards laid along it, each its own piece of wood, nailed, trodden pale down the middle.
export const planked = (material, mid) => chain(material, 'tardis-planked', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float tread;
  {
    float k = (vInRoom.x + 9.0) / 0.128; float board = floor(k); float u = fract(k);
    float butt = vInRoom.z / 1.9 + nightHash(vec3(board, 3.0, 1.0)); float piece = floor(butt); float v = fract(butt);
    float own = nightHash(vec3(board, piece, 7.0));
    float bend = vInRoom.x + 0.014 * nightNoise(vec3(vInRoom.z * 2.2, own * 40.0, 1.0));
    float rings = nightNoise(vec3(bend * 80.0, vInRoom.z * 0.9, own * 50.0)), hair = nightNoise(vec3(bend * 520.0, vInRoom.z * 8.0, own * 9.0));
    tread = exp(-pow((vInRoom.x - ${f3(mid)}) / 0.3, 2.0)) * (0.6 + 0.6 * nightNoise(vec3(vInRoom.xz * 2.7, 2.0)));
    vec3 wood = mix(vec3(0.15, 0.072, 0.034), vec3(0.28, 0.165, 0.09), 0.7 * tread) * (0.7 + 0.6 * own) * (0.55 + 0.7 * rings + 0.25 * hair);
    wood *= mix(0.12, 1.0, smoothstep(0.0, 0.028, min(u, 1.0 - u))) * mix(0.2, 1.0, smoothstep(0.0, 0.002, min(v, 1.0 - v)));
    vec2 nail = vec2(abs(u - 0.5) * 0.128 - 0.042, min(v, 1.0 - v) * 1.9 - 0.03);
    wood = mix(wood, vec3(0.05, 0.045, 0.04), smoothstep(0.0042, 0.003, length(nail)));
    diffuseColor.rgb = wood;
  }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = 0.34 + 0.2 * tread + 0.12 * nightNoise(vInRoom * 9.0);');
});
// Old white marble: grey veins that wander and fork, tea-brown in its pores.
export const veined = (material) => chain(material, 'tardis-veined', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 w = vInRoom * 1.6 + 0.6 * vec3(nightNoise(vInRoom * 2.3), nightNoise(vInRoom * 2.3 + 9.0), nightNoise(vInRoom * 2.3 + 17.0));
    float a = abs(nightNoise(w * 1.7) - 0.5), b = abs(nightNoise(w * 4.3 + 5.0) - 0.5), c = abs(nightNoise(w * 11.0 + 2.0) - 0.5);
    float vein = 0.55 * exp(-a * 26.0) + 0.3 * exp(-b * 34.0) + 0.14 * exp(-c * 30.0);
    diffuseColor.rgb *= 0.86 + 0.24 * nightNoise(w * 3.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.135, 0.14), clamp(vein * (0.35 + nightNoise(w * 1.1 + 3.0)) * 1.6, 0.0, 0.85));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.17, 0.07), 0.1 * smoothstep(0.6, 0.9, nightNoise(vInRoom * 34.0 + 31.0)));
  }`);
});

// Painted drawers "wide" by "high" about (x: the first one's near side, y: the lowest one's middle): the
// paint rubbed to bare wood along their edges and round their handles, and run with old wax.
export const drawered = (material, [near, y0], [wide, high]) => chain(material, 'tardis-drawered', (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float bare;
  {
    vec2 at = vec2((${f3(near)} - vInRoom.z) / ${f3(wide)}, (vInRoom.y - ${f3(y0)}) / ${f3(high)} + 0.5);
    vec2 one = floor(at); vec2 e = (0.5 - abs(fract(at) - 0.5)) * vec2(${f3(wide)}, ${f3(high)}) - 0.011;
    float rough0 = 0.6 * nightNoise(vInRoom * vec3(30.0, 60.0, 30.0)) + 0.4 * nightNoise(vInRoom * vec3(90.0, 190.0, 90.0));
    float used = nightHash(vec3(one, 3.0));
    bare = smoothstep(0.006 + 0.008 * used, 0.0, min(e.x, e.y)) * smoothstep(0.46, 0.62, rough0 + 0.12 * used);
    vec2 hand = (fract(at) - vec2(0.5, 0.33)) * vec2(${f3(wide)}, ${f3(high)});
    bare = max(bare, 0.8 * smoothstep(0.055, 0.02, length(hand * vec2(0.75, 1.3))) * smoothstep(0.42, 0.62, rough0 + 0.14 * used));
    diffuseColor.rgb *= 0.75 + 0.5 * used + 0.25 * nightNoise(vInRoom * 6.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.105, 0.06, 0.033) * (0.5 + 0.8 * nightNoise(vInRoom * vec3(20.0, 200.0, 8.0))), bare);
  }`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor + 0.12 * nightNoise(vInRoom * 14.0), 0.6, bare);');
});

///////////////
// Glass
///////////////

// The dispensary's shelves: two cases against the wall x = left, each [the z it begins at, how long,
// its foot, its head, bays, tiers], "front" deep; a warm tube hangs at the back of every shelf under
// the board over it, and a brass picture lamp reaches out over each bay to light the labels.
export const SHELVES = { left: -8, right: 2, front: 0.3, low: [-2, 5.2, 0.95, 2.36, 5, 3], high: [-1.3, 5.3, 2.67, 4.72, 5, 5], tube: { out: 0.042, down: 0.034, half: 0.17 }, lamp: { low: [0.5, 2.27], high: [0.52, 4.78] } };
const f3 = (v) => { const s = String(+v.toFixed(5)); return /[.e]/.test(s) ? s : s + '.0'; };
const v4 = (list) => 'vec4(' + list.map(f3).join(', ') + ')';
const { low: LO, high: HI, tube: TU, lamp: LA } = SHELVES;
// In the shelves' own measure: x out from the wall, y and z the room's. A cell is [foot, head, far z, near z].
const SHELF = `const vec4 CASE_LO = ${v4(LO.slice(0, 4))};
const vec4 CASE_HI = ${v4(HI.slice(0, 4))};
const float SHELF_FRONT = ${f3(SHELVES.front)};
const vec3 TUBE_TINT = vec3(1.0, 0.69, 0.38);
const vec3 LAMP_TINT = vec3(1.0, 0.77, 0.5);
const vec3 WOOD_BACK = vec3(0.05, 0.024, 0.013);
const vec3 WOOD = vec3(0.09, 0.034, 0.017);
vec4 shelfCell(vec3 p, out vec3 where) {
  bool up = p.y > 2.55;
  vec4 c = up ? CASE_HI : CASE_LO;
  vec2 many = up ? vec2(${f3(HI[4])}, ${f3(HI[5])}) : vec2(${f3(LO[4])}, ${f3(LO[5])});
  vec2 size = vec2(c.y / many.x, (c.w - c.z) / many.y);
  vec2 k = clamp(floor(vec2(c.x - p.z, p.y - c.z) / size), vec2(0.0), many - 1.0);
  float foot = c.z + k.y * size.y;
  float near = c.x - k.x * size.x;
  where = vec3((c.x - p.z) / c.y, k.y + (up ? ${f3(LO[5])} : 0.0), (p.y - foot) / size.y);
  return vec4(foot, foot + size.y, near - size.x, near);
}
// How much of the tube's light reaches a face at p looking along n.
float tubeOn(vec3 p, vec3 n, vec4 cell) {
  float mid = 0.5 * (cell.z + cell.w);
  vec3 way = vec3(${f3(TU.out)}, cell.y - ${f3(TU.down)}, clamp(p.z, mid - ${f3(TU.half)}, mid + ${f3(TU.half)})) - p;
  float d2 = dot(way, way) + 1e-5;
  way *= inversesqrt(d2);
  float age = 0.74 + 0.36 * fract(sin(dot(cell.xw, vec2(12.99, 78.23))) * 437.5);      // no two of them as bright
  return (0.24 + 0.76 * max(dot(n, way), 0.0)) * (1.7 / (1.0 + d2 * 150.0) + 0.03) * age;
}
// And of the picture lamps over them.
float lampsOn(vec3 p, vec3 n) {
  bool up = p.y > 2.55;
  vec4 c = up ? CASE_HI : CASE_LO;
  vec2 at = up ? vec2(${f3(LA.high[0])}, ${f3(LA.high[1])}) : vec2(${f3(LA.low[0])}, ${f3(LA.low[1])});
  float wide = c.y / 5.0;
  float near = c.x - (floor(clamp((c.x - p.z) / wide, 0.0, 4.99)) + 0.5) * wide;
  vec3 way = vec3(at, near) - p;
  float d2 = dot(way, way) + 1e-4;
  way *= inversesqrt(d2);
  return (0.25 + 0.75 * max(dot(n, way), 0.0)) * 0.95 / (1.0 + d2 * 1.5);
}
`;

// The case's own wood and brass: worn pale along its lips, boarded at its back, lit by each shelf's
// tube, and stained by what stands on it ("stains", a row to each shelf).
export const cased = (material, { stains, halo }, { boards = false, thing = false } = {}) => chain(material, 'tardis-cased' + boards + thing, (shader) => {
  Object.assign(shader.uniforms, { stains: { value: stains }, halo: { value: halo } });
  shader.fragmentShader = shader.fragmentShader
    .replace('float nightHash(vec3 p)', SHELF + 'uniform sampler2D stains;\nuniform sampler2D halo;\nfloat nightHash(vec3 p)')
    .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec3 p = vec3(vInRoom.x - ${f3(SHELVES.left)}, vInRoom.yz);
    vec3 at; vec4 cell = shelfCell(p, at);
    // Hands have rubbed the lips and corners down to pale wood; what they never reach is dark with wax.
    float rub = ${thing ? '0.0' : '1.0'} * smoothstep(SHELF_FRONT - 0.012, SHELF_FRONT + 0.004, p.x) * smoothstep(0.03, 0.004, min(abs(p.y - cell.x), abs(cell.y - p.y)));
    rub *= 0.3 + 0.7 * smoothstep(0.3, 0.6, 0.6 * nightNoise(vec3(p.z * 5.0, p.y * 9.0, 2.0)) + 0.4 * nightNoise(vec3(p.z * 31.0, p.y * 60.0, 5.0)));
    ${thing ? '' : `diffuseColor.rgb = mix(${boards ? 'WOOD_BACK' : 'WOOD'}, diffuseColor.rgb, 0.22);
    // The grain runs the length of each board, fine and close, darker where the rings crowd.
    vec3 face0 = abs(cross(dFdx(vInRoom), dFdy(vInRoom))); bool stood = face0.z > face0.y || (face0.x > face0.y && (${boards} || (abs(fract((CASE_LO.x - p.z + (p.y > 2.55 ? CASE_HI.x - CASE_LO.x : 0.0)) * 5.0 / (p.y > 2.55 ? CASE_HI.y : CASE_LO.y) + 0.5) - 0.5) < 0.036 && p.y < (p.y > 2.55 ? CASE_HI.w : CASE_LO.w))));
    vec2 fibre = stood ? vec2((face0.z > face0.x ? p.x : p.z), p.y) : vec2(p.x + p.y, p.z); float plank = floor((CASE_LO.x - p.z) / 0.0742 + 0.5) * ${boards ? '1.0' : '0.0'};
    float bend = fibre.x + 0.012 * nightNoise(vec3(fibre.y * 2.6, plank * 3.7, 1.0)) + 0.004 * nightNoise(vec3(fibre.y * 9.0, plank, 4.0));
    float rings = nightNoise(vec3(bend * 95.0, fibre.y * 0.8, plank * 5.0)), hair = nightNoise(vec3(bend * 640.0, fibre.y * 9.0, plank));
    diffuseColor.rgb *= 0.62 + 0.6 * rings + 0.22 * (hair - 0.5);`}
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.42, 0.27) * (0.8 + 0.4 * nightNoise(vec3(p.z * 14.0, p.y * 260.0, p.x * 260.0))), 0.8 * rub);
    ${boards ? 'float seam = abs(fract((CASE_LO.x - p.z) / 0.0742) - 0.5) * 0.0742; diffuseColor.rgb *= 0.86 + 0.3 * nightHash(vec3(floor((CASE_LO.x - p.z) / 0.0742 + 0.5), 1.0, floor(p.y))); diffuseColor.rgb *= mix(0.16, 1.0, smoothstep(0.0004, 0.003, abs(seam - 0.0025))) * mix(0.75, 1.0, smoothstep(0.0, 0.012, seam));' : ''}
  }`)
    .replace('#include <opaque_fragment>', `{
    vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
    vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
    vec3 p = vec3(vInRoom.x - ${f3(SHELVES.left)}, vInRoom.yz);
    vec3 at; vec4 cell = shelfCell(p + n * 0.004, at);
    float within = smoothstep(SHELF_FRONT + 0.012, SHELF_FRONT - 0.02, p.x);
    vec3 tint = vec3(1.0);
    if (${thing ? 'false' : 'true'} && n.y > 0.8 && p.x < SHELF_FRONT + 0.02) {
      tint = 4.5 * texture2D(stains, vec2(at.x, (at.y + clamp(p.x / SHELF_FRONT, 0.02, 0.98)) / 8.0)).rgb;
      outgoingLight += max(tint - 1.0, 0.0) * (0.022 + diffuseColor.rgb * 1.1);
      tint = min(tint, 1.0);
    }
    else if (${thing ? 'false' : 'true'} && abs(n.y) < 0.3) tint *= 1.0 - 0.6 * exp(-(p.y - cell.x) / 0.03) * within;
    // The colours the bottles throw on what stands round them.
    if (${thing ? 'false' : 'true'} && within > 0.0 && n.y < 0.8) outgoingLight += within * texture2D(halo, vec2(at.x, (at.y + clamp(at.z, 0.01, 0.99)) / 8.0)).rgb * (0.4 + 5.0 * diffuseColor.r) * (abs(n.z) > 0.7 ? 1.0 - 0.75 * p.x / SHELF_FRONT : n.y < -0.7 ? 0.5 : 1.0);
    float edge = min(p.z - cell.z, cell.w - p.z);
    if (${thing ? 'false' : 'true'} && n.x > 0.9) tint *= 1.0 - 0.7 * exp(-max(edge - 0.02, 0.0) / 0.055) * within;
    float rough0 = clamp(roughnessFactor, 0.1, 1.0);
    vec3 body = diffuseColor.rgb * (1.0 - 0.7 * metalnessFactor);
    vec3 f0 = mix(vec3(0.045), diffuseColor.rgb, metalnessFactor);
    vec3 back = reflect(-eye, n);
    float mid = 0.5 * (cell.z + cell.w);
    vec3 way = normalize(vec3(${f3(TU.out)}, cell.y - ${f3(TU.down)}, clamp(p.z + back.z * 0.2, mid - ${f3(TU.half)}, mid + ${f3(TU.half)})) - p);
    float shines = pow(max(dot(back, way), 0.0), 2.0 / (rough0 * rough0 * rough0)) * (0.3 + 0.5 / rough0);
    outgoingLight += within * tint * TUBE_TINT * (body * tubeOn(p, n, cell) * 2.3 + (f0 + 0.3 * pow(1.0 - max(dot(eye, n), 0.0), 5.0)) * shines);
    outgoingLight += mix(vec3(1.0), tint, 0.6) * LAMP_TINT * body * lampsOn(p, n) * 0.5;
  }
#include <opaque_fragment>`);
});

// Every bottle is solved in the glass itself: a box is drawn round it, and in each point of that the
// ray from the eye is followed to the bottle's true surface, through the thickness of its wall, into
// what it holds, out at the back and on to the lit shelf behind. So it is round from any distance,
// thick at its foot, and turns what is behind it upside down as a full bottle does. FORMS are the
// outlines, each turned about its axis, one tall: "p" from the foot to the lip, rounded by "cut";
// "wall" how thick the glass, "base" how thick its foot; "ribs" [how many, how deep, twist]; "square"
// in section; "at" the middle of its label, half its height, half its angle; "full" how high it is filled.
export const FORMS = [
  { p: [[0, 0], [0.25, 0], [0.292, 0.012], [0.3, 0.04], [0.3, 0.74], [0.285, 0.8], [0.225, 0.86], [0.215, 0.9], [0.215, 0.945], [0.25, 0.955], [0.255, 0.985], [0.24, 1]], wall: 0.02, base: 0.045, at: [0.4, 0.17, 1.0], full: 0.76 },            // an apothecary's jar
  { p: [[0, 0], [0.17, 0], [0.19, 0.015], [0.19, 0.6], [0.17, 0.68], [0.085, 0.75], [0.075, 0.8], [0.075, 0.9], [0.105, 0.915], [0.11, 0.975], [0.1, 1]], wall: 0.022, base: 0.05, ribs: [20, 0.017, 0], at: [0.34, 0.11, 0.8], full: 0.66 },   // a ribbed poison
  { p: [[0, 0], [0.34, 0], [0.39, 0.02], [0.41, 0.08], [0.41, 0.45], [0.38, 0.6], [0.26, 0.72], [0.12, 0.8], [0.1, 0.86], [0.1, 0.93], [0.13, 0.945], [0.135, 0.985], [0.12, 1]], wall: 0.018, base: 0.04, at: [0.32, 0.16, 0.7], full: 0.64 },    // a carboy
  { p: [[0, 0], [0.3, 0], [0.34, 0.015], [0.335, 0.05], [0.12, 0.6], [0.095, 0.68], [0.09, 0.93], [0.12, 0.96], [0.125, 0.985], [0.11, 1]], wall: 0.016, base: 0.024, at: [0.25, 0.09, 0.75], full: 0.45 },                                      // a cone
  { p: [[0, 0], [0.1, 0], [0.22, 0.05], [0.32, 0.17], [0.34, 0.3], [0.3, 0.44], [0.2, 0.55], [0.1, 0.61], [0.08, 0.68], [0.078, 0.93], [0.105, 0.955], [0.11, 0.985], [0.1, 1]], wall: 0.016, base: 0.03, at: [0.29, 0.1, 0.62], full: 0.42 },     // a round flask
  { p: [[0, 0], [0.15, 0], [0.168, 0.012], [0.17, 0.04], [0.17, 0.8], [0.16, 0.85], [0.12, 0.89], [0.115, 0.94], [0.14, 0.95], [0.145, 0.985], [0.135, 1]], wall: 0.014, base: 0.04, at: [0.45, 0.095, 1.0], full: 0.78 },                      // a tall jar
  { p: [[0, 0], [0.21, 0], [0.235, 0.015], [0.24, 0.05], [0.24, 0.6], [0.225, 0.68], [0.16, 0.75], [0.09, 0.79], [0.08, 0.84], [0.08, 0.92], [0.115, 0.935], [0.12, 0.98], [0.11, 1]], wall: 0.018, base: 0.045, at: [0.34, 0.135, 0.98], full: 0.66 },   // a medicine bottle
  { p: [[0, 0], [0.18, 0], [0.198, 0.015], [0.2, 0.05], [0.2, 0.62], [0.185, 0.7], [0.11, 0.75], [0.085, 0.79], [0.08, 0.84], [0.08, 0.92], [0.115, 0.935], [0.12, 0.98], [0.11, 1]], wall: 0.02, base: 0.05, square: 1, at: [0.35, 0.095, 0.17], full: 0.68 },   // a square one
  { p: [[0, 0], [0.42, 0], [0.48, 0.03], [0.5, 0.1], [0.5, 0.62], [0.47, 0.72], [0.38, 0.78], [0.36, 0.84], [0.36, 0.9], [0.41, 0.92], [0.42, 0.97], [0.4, 1]], wall: 0.035, base: 0.07, at: [0.36, 0.22, 0.82], full: 0.7 },                     // a squat pot
  { p: [[0, 0], [0.1, 0], [0.125, 0.02], [0.125, 0.55], [0.1, 0.62], [0.05, 0.66], [0.045, 0.7], [0.07, 0.76], [0.06, 0.86], [0.02, 0.97], [0, 1]], wall: 0.014, base: 0.02, at: [0.3, 0.06, 0.9], full: 0.5, closed: 1 },                       // an ampoule
  { p: [[0, 0], [0.04, 0.004], [0.075, 0.03], [0.09, 0.08], [0.09, 0.95], [0.11, 0.965], [0.112, 0.985], [0.1, 1]], wall: 0.012, base: 0.02, at: [0.6, 0.05, 1.0], full: 0.6 },                                                                     // a test tube
  { p: [[0, 0], [0.26, 0], [0.33, 0.03], [0.36, 0.1], [0.34, 0.22], [0.22, 0.42], [0.12, 0.58], [0.075, 0.7], [0.07, 0.9], [0.1, 0.93], [0.14, 0.985], [0.12, 1]], wall: 0.022, base: 0.05, at: [0.2, 0.08, 0.6], full: 0.4 },                         // a decanter
  { p: [[0, 0], [0.16, 0], [0.28, 0.05], [0.33, 0.17], [0.28, 0.31], [0.15, 0.41], [0.12, 0.46], [0.17, 0.54], [0.2, 0.62], [0.16, 0.72], [0.08, 0.8], [0.065, 0.87], [0.065, 0.94], [0.1, 0.955], [0.1, 1]], wall: 0.018, base: 0.04, at: [0.17, 0.08, 0.62], full: 0.64 },   // a gourd
  { p: [[0, 0], [0.2, 0], [0.3, 0.06], [0.3, 0.16], [0.17, 0.25], [0.17, 0.28], [0.25, 0.35], [0.24, 0.44], [0.13, 0.51], [0.13, 0.54], [0.18, 0.6], [0.17, 0.67], [0.08, 0.74], [0.065, 0.8], [0.065, 0.93], [0.1, 0.95], [0.09, 1]], wall: 0.02, base: 0.04, at: [0.12, 0.06, 0.7], full: 0.62 },   // three lobes, from nowhere near here
  { p: [[0, 0], [0.2, 0], [0.21, 0.015], [0.1, 0.05], [0.045, 0.09], [0.045, 0.16], [0.1, 0.2], [0.26, 0.28], [0.34, 0.42], [0.34, 0.56], [0.25, 0.7], [0.11, 0.77], [0.09, 0.82], [0.09, 0.92], [0.125, 0.94], [0.125, 0.985], [0.11, 1]], wall: 0.018, base: 0.2, at: [0.47, 0.085, 0.6], full: 0.62 },   // a show globe on its foot
  { p: [[0, 0], [0.13, 0], [0.145, 0.012], [0.15, 0.04], [0.15, 0.56], [0.13, 0.66], [0.07, 0.76], [0.052, 0.82], [0.05, 0.93], [0.07, 0.935], [0.072, 0.965], [0.058, 0.97], [0.055, 1]], wall: 0.014, base: 0.05, at: [0.32, 0.085, 1.0], full: 0.66 },   // a slim one
  { p: [[0, 0], [0.23, 0], [0.24, 0.03], [0.21, 0.07], [0.23, 0.12], [0.26, 0.2], [0.225, 0.45], [0.225, 0.55], [0.26, 0.78], [0.24, 0.84], [0.19, 0.87], [0.19, 0.92], [0.23, 0.94], [0.235, 0.985], [0.22, 1]], wall: 0.03, base: 0.05, at: [0.5, 0.13, 1.0], full: 0.7 },   // a drug jar in white china
  { p: [[0, 0], [0.15, 0], [0.2, 0.03], [0.27, 0.15], [0.29, 0.32], [0.24, 0.5], [0.14, 0.64], [0.08, 0.74], [0.07, 0.82], [0.1, 0.9], [0.16, 0.97], [0.15, 1]], wall: 0.038, base: 0.05, ribs: [7, 0.028, 7], at: [0.3, 0.08, 0.6], full: 0.56 },   // one blown with a twist
  { p: [[0, 0], [0.3, 0], [0.3, 0.05], [0.13, 0.1], [0.1, 0.18], [0.2, 0.3], [0.24, 0.4], [0.2, 0.5], [0.1, 0.62], [0.15, 0.68], [0.15, 0.72], [0.1, 0.78], [0.25, 0.86], [0.25, 0.96], [0.1, 1]], wall: 0, base: 0, at: [0, 0, 0], full: 0 },                                   // the rail's turned post
];
const MOUTHS = FORMS.map(({ p }) => Math.max(...p.slice(-4).map(([r]) => r)));
// What shuts them, in shares of the mouth's radius and up from the lip: cork, ball, lozenge, lid, wax, cloth, dropper, brass cap, spire.
export const STOPS = [
  [[0, -0.35], [0.66, -0.35], [0.76, 0], [0.88, 0.55], [0.82, 0.64], [0, 0.66]],
  [[0, -0.4], [0.62, -0.4], [0.7, 0], [0.5, 0.12], [0.45, 0.25], [0.8, 0.45], [1.0, 0.85], [0.85, 1.3], [0.4, 1.58], [0, 1.62]],
  [[0, -0.4], [0.62, -0.4], [0.7, 0], [0.42, 0.12], [0.42, 0.3], [1.15, 0.45], [1.25, 0.6], [1.15, 0.75], [0, 0.85]],
  [[0, -0.1], [0.8, -0.1], [0.8, 0], [1.05, 0], [1.08, 0.1], [1.0, 0.18], [0.6, 0.32], [0.2, 0.4], [0.1, 0.46], [0.2, 0.6], [0.16, 0.72], [0, 0.78]],
  [[0, -1.22], [0.8, -1.22], [0.79, -1.0], [1.07, -0.8], [1.1, -0.12], [1.02, 0.03], [0.96, 0.24], [0.82, 0.36], [0, 0.4]],
  [[0, -0.15], [1.05, -0.7], [1.6, -1.35], [1.66, -1.25], [1.2, -0.52], [1.06, -0.4], [1.12, -0.2], [1.1, 0.1], [0.9, 0.22], [0, 0.3]],
  [[0, -0.5], [0.5, -0.5], [0.5, 0], [1.1, 0], [1.12, 0.4], [0.6, 0.5], [0.5, 0.7], [0.62, 1.2], [0.62, 1.9], [0.45, 2.3], [0, 2.45]],
  [[0, -0.55], [1.1, -0.55], [1.13, -0.5], [1.13, 0.12], [1.05, 0.22], [0, 0.26]],
  [[0, -0.4], [0.62, -0.4], [0.7, 0], [0.4, 0.1], [0.7, 0.35], [0.7, 0.55], [0.35, 0.8], [0.5, 1.1], [0.3, 1.5], [0.12, 2.6], [0, 2.9]],
];
const [SIDE, RISE, REACH, UNDER, OVER] = [40, 104, 0.64, -0.06, 1.06];
const cut = (list, times = 2) => { let p = list; for (let k = 0; k < times; k += 1) p = p.flatMap((a, i) => (i ? [[mix(p[i - 1][0], a[0], 0.22), mix(p[i - 1][1], a[1], 0.22)], [mix(p[i - 1][0], a[0], 0.78), mix(p[i - 1][1], a[1], 0.78)]] : [])); return [list[0], ...p, list.at(-1)]; };
// How far each point of a page (out from the axis, up) is from an outline, less than nothing inside
// it: red with its mouth shut, green with the mouth left open upward, for the hollow.
function outlines() {
  const all = [...FORMS.map(({ p }) => p), ...STOPS.map((p) => p.map(([r, y]) => [r * 0.2, y * 0.2 + 0.36]))];
  const data = new Uint16Array(SIDE * RISE * all.length * 4);
  let n = 0;
  for (const outline of all) {
    const q = spare(cut(outline), 0.0012);
    const [r1, y1] = q.at(-1);
    const m = q.length - 1;
    const seg = new Float64Array(m * 7);
    for (let k = 0; k < m; k += 1) { const [a, b] = [q[k], q[k + 1]]; const [dx, dy] = [b[0] - a[0], b[1] - a[1]]; seg.set([a[0], a[1], dx, dy, 1 / Math.max(1e-12, dx * dx + dy * dy), Math.min(a[1], b[1]), Math.max(a[1], b[1])], k * 7); }
    for (let j = 0; j < RISE; j += 1) {
      const y = mix(UNDER, OVER, j / (RISE - 1));
      // How wide the outline is at this height, for telling inside from out: its crossings.
      const cross = [];
      for (let k = 0; k < m; k += 1) { const [a, b] = [q[k], q[k + 1]]; if ((a[1] > y) !== (b[1] > y)) cross.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
      let last = 9;
      for (let i = 0; i < SIDE; i += 1, n += 4) {
        const x = (i / (SIDE - 1)) * REACH;
        let d2 = (last + REACH / (SIDE - 1) + 1e-6) ** 2;       // no farther than its neighbour's distance and the step between them
        for (let k = 0; k < m * 7; k += 7) {
          const off = y < seg[k + 5] ? seg[k + 5] - y : y > seg[k + 6] ? y - seg[k + 6] : 0;
          if (off * off >= d2) continue;
          const px = x - seg[k];
          const py = y - seg[k + 1];
          let t = (px * seg[k + 2] + py * seg[k + 3]) * seg[k + 4];
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = px - seg[k + 2] * t;
          const ey = py - seg[k + 3] * t;
          const d = ex * ex + ey * ey;
          if (d < d2) d2 = d;
        }
        let beyond = 0;
        for (let k = 0; k < cross.length; k += 1) if (cross[k] > x) beyond += 1;
        const cap = Math.hypot(Math.max(0, x - r1), y - y1);
        const mouth = Math.hypot(x - r1, Math.min(0, y - y1));
        const d = Math.sqrt(d2);
        last = d;
        // An outline that starts on the axis at its foot and is open at its top is crossed once from within.
        const within = beyond % 2 === 1;
        data[n] = THREE.DataUtils.toHalfFloat((within ? -1 : 1) * Math.min(d, cap));
        data[n + 1] = THREE.DataUtils.toHalfFloat((within || (y > y1 && x < r1) ? -1 : 1) * Math.min(d, mouth));
      }
    }
  }
  const texture = new THREE.DataArrayTexture(data, SIDE, RISE, all.length);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.HalfFloatType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const LAST = FORMS.length - 1;                      // the brass post
const VIAL_VERTEX = `attribute vec4 aKind; attribute vec4 aSize; attribute vec4 aDye; attribute vec4 aGlass; attribute vec4 aMark; attribute vec4 aCell; attribute vec4 aTop; attribute vec4 aHull;
uniform mat4 toRoom;
flat varying vec4 vKind; flat varying vec4 vSize; flat varying vec4 vDye; flat varying vec4 vGlass; flat varying vec4 vMark; flat varying vec4 vCell; flat varying vec4 vTop;
flat varying vec4 vFoot; flat varying vec4 vEye; flat varying vec3 vX; flat varying vec3 vY; flat varying vec4 vHull;
varying vec3 vAt;
void main() {
  vHull = aHull;
  vKind = aKind; vSize = aSize; vDye = aDye; vGlass = aGlass; vMark = aMark; vCell = aCell; vTop = aTop;
  mat4 m = toRoom * modelMatrix * instanceMatrix;
  float wide = length(m[0].xyz);
  float high = length(m[1].xyz);
  vX = m[0].xyz / wide;
  vY = m[1].xyz / high;
  vFoot = vec4(m[3].xyz, high / aSize.x);
  vEye = vec4((toRoom * vec4(cameraPosition, 1.0)).xyz, 0.5 * wide / aSize.x);
  vAt = (m * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const VIAL_FRAGMENT = (LOW ? '' : '#define FULL\n') + `precision highp float;
uniform sampler2DArray forms;
uniform sampler2D words;
uniform sampler2D crowd;
uniform sampler2D halo;
uniform sampler2D paneMap;
uniform vec4 moonRect;
uniform vec2 paneHow;
uniform float time;
uniform vec4 formA[${FORMS.length}];
uniform vec4 formB[${FORMS.length}];
flat varying vec4 vKind; flat varying vec4 vSize; flat varying vec4 vDye; flat varying vec4 vGlass; flat varying vec4 vMark; flat varying vec4 vCell; flat varying vec4 vTop;
flat varying vec4 vFoot; flat varying vec4 vEye; flat varying vec3 vX; flat varying vec3 vY; flat varying vec4 vHull;
varying vec3 vAt;
${SHELF}
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

vec3 h33(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(vec3(p.x * p.y, p.y * p.z, p.z * p.x) * (p.x + p.y + p.z) * vec3(1.0, 1.37, 1.71)); }
vec3 n33(vec3 x) {                                  // three of them at once
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h33(i), h33(i + vec3(1, 0, 0)), f.x), mix(h33(i + vec3(0, 1, 0)), h33(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h33(i + vec3(0, 0, 1)), h33(i + vec3(1, 0, 1)), f.x), mix(h33(i + vec3(0, 1, 1)), h33(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

///// The room as the glass sees it
float rimmed = 1.0;                                 // darker beside a label's edge
float side;                                         // 1 on the dispensary's wall, -1 on the one across from it
vec3 ward(vec3 p, vec3 d) {
  vec3 P = vec3(side > 0.0 ? ${f3(SHELVES.left)} + p.x : ${f3(SHELVES.right)} - p.x, p.yz);
  vec3 D = vec3(d.x * side, d.yz);
  vec3 c = mix(vec3(0.012, 0.018, 0.015), vec3(0.12, 0.09, 0.062), smoothstep(-0.45, 0.1, D.y));
  c = mix(c, vec3(0.022, 0.024, 0.034), smoothstep(0.3, 0.75, D.y));
  if (D.z < -0.02 && P.z > moonRect.x) {
    float k = (moonRect.x - P.z) / D.z;
    vec2 uv = (P.xy + D.xy * k - moonRect.yz) / vec2(moonRect.w, moonRect.w * paneHow.x);
    if (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) c += textureLod(paneMap, uv, 1.5).rgb * paneHow.y * 2.4;
  }
  c += vec3(18.0, 13.0, 8.0) * smoothstep(0.9955, 0.9985, dot(normalize(vec3(-2.35, 2.45, -4.5) - P), D));
  if (side > 0.0 && d.x > 0.02) {
    bool up = p.y > 2.55;
    vec4 row = up ? CASE_HI : CASE_LO;
    vec2 at = up ? vec2(${f3(LA.high[0])}, ${f3(LA.high[1])}) : vec2(${f3(LA.low[0])}, ${f3(LA.low[1])});
    vec3 q = p + d * ((at.x - p.x) / d.x);
    float wide = row.y / 5.0;
    float near = row.x - (floor(clamp((row.x - q.z) / wide, 0.0, 4.99)) + 0.5) * wide;
    vec2 e = vec2(q.y - at.y, (q.z - near) * 0.6);
    c += LAMP_TINT * 24.0 * exp(-dot(e, e) / 0.0011);
    // The gallery's brass rail and the dark of its floor cross it.
    c *= 1.0 - 0.5 * smoothstep(0.03, 0.0, abs(D.y + 0.28));
  }
  return c;
}
vec3 look(vec3 p, vec3 d, float soft) {             // the shelf round it: boards, sides, lit back, and what stands behind
  p.x = min(p.x, SHELF_FRONT);
  if (d.x > 0.0 && p.x > SHELF_FRONT - 0.001) return ward(p, d);
  vec3 k = (vec3(d.x < 0.0 ? 0.0 : SHELF_FRONT, d.y < 0.0 ? vCell.x : vCell.y, d.z < 0.0 ? vCell.z : vCell.w) - p) / (d + vec3(1e-5));
  float t = max(min(k.x, min(k.y, k.z)), 0.0);
  if (t == k.x && d.x > 0.0) return ward(p + d * t, d);
  vec3 q = p + d * t;
  vec3 n = t == k.x ? vec3(1.0, 0.0, 0.0) : t == k.y ? vec3(0.0, -sign(d.y), 0.0) : vec3(0.0, 0.0, -sign(d.z));
  vec3 wood = t == k.x ? WOOD_BACK : WOOD;
  float on = tubeOn(q, n, vCell);
  vec3 c = wood * TUBE_TINT * on * 2.3;
  if (side > 0.0) { vec3 at; shelfCell(q + n * 0.004, at); c += textureLod(halo, vec2(at.x, (at.y + clamp(at.z, 0.02, 0.98)) / 8.0), soft).rgb * 0.7; }
  #ifdef FULL
  if (side > 0.0 && d.x < 0.0 && p.x > 0.09) {
    float s = (0.07 - p.x) / d.x;
    if (s < t) {
      vec3 at; vec3 r = p + d * s; shelfCell(r, at);
      vec4 them = textureLod(crowd, vec2(at.x, (at.y + clamp(at.z, 0.01, 0.99)) / 8.0), soft);
      c = mix(c, them.rgb * 0.5, them.a * 0.8);
    }
  }
  #endif
  // The tube itself.
  if (d.x < 0.0) {
    float s = (${f3(TU.out)} - p.x) / d.x;
    vec3 r = p + d * s;
    float mid = 0.5 * (vCell.z + vCell.w);
    vec2 e = vec2(r.y - vCell.y + ${f3(TU.down)}, max(abs(r.z - mid) - ${f3(TU.half)}, 0.0));
    c += vec3(5.0, 3.0, 1.3) * exp(-dot(e, e) / 0.00012);
  }
  return c;
}
vec3 lit(vec3 p, vec3 n) {
  return TUBE_TINT * tubeOn(p, n, vCell) * smoothstep(SHELF_FRONT + 0.03, SHELF_FRONT - 0.02, p.x) * 1.15 + LAMP_TINT * lampsOn(p, n) * 1.25 + vec3(0.02, 0.019, 0.02);
}

///// The bottle, one tall, its axis up y, its label toward x
int form;
vec4 A;                                             // wall, foot, square, mouth
vec4 B;                                             // ribs, their depth, twist, widest
float stopper;
bool rail;
vec2 page(float k, float r, float y) { return textureLod(forms, vec3((clamp(r / ${f3(REACH)}, 0.0, 1.0) * ${f3(SIDE - 1)} + 0.5) / ${f3(SIDE)}, (clamp((y - ${f3(UNDER)}) / ${f3(OVER - UNDER)}, 0.0, 1.0) * ${f3(RISE - 1)} + 0.5) / ${f3(RISE)}, k), 0.0).rg; }
float plainly(vec3 p) {
  float r = length(p.xz);
  if (A.z > 0.5 && p.y < 0.78) r = mix(pow(pow(abs(p.x), 7.0) + pow(abs(p.z), 7.0), 1.0 / 7.0), r, smoothstep(0.64, 0.76, p.y));
  return r;
}
float around(vec3 p) {                              // with its ribs, which are on its outside alone
  float r = plainly(p);
  if (B.x > 0.5) {
    float a = atan(p.z, p.x);
    float band = smoothstep(0.03, 0.08, p.y) * smoothstep(0.66, 0.58, p.y);
    if (B.z < 0.5) band *= smoothstep(0.82, 0.95, abs(a));
    r += B.y * band * (0.5 - 0.5 * cos(B.x * a + B.z * p.y));
  }
  return r;
}
float hollow(vec3 p) { float r = plainly(p); return max(page(vKind.x, r, p.y).g + A.x, A.y * (1.25 - 0.5 * r / B.w) - p.y); }
float bodyAt(vec3 p) {
  if (rail) return max(length(p.xz) - vSize.y, abs(p.y - 0.5) - 0.5);
  float r = around(p);
  vec2 g = page(vKind.x, r, p.y);
  return stopper < 0.0 && form != 9 && form != ${LAST} ? max(g.r, -max(g.g + A.x, A.y - p.y)) : g.r;
}
float capAt(vec3 p) {
  if (stopper < 0.0) return 9.0;
  float below = 1.0 - 2.7 * A.w;
  if (p.y < below) return below - p.y + 0.01;
  float k = 0.2 / A.w;
  float y = (p.y - 1.0) / A.w;
  if (stopper > 3.5 && stopper < 4.5 && y < -0.9) { float a = atan(p.z, p.x); y = -0.9 + (y + 0.9) / (1.0 + 1.7 * pow(0.5 + 0.5 * sin(a * 3.0 + vKind.w * 40.0 + sin(a * 2.0 + vKind.w * 9.0)), 3.0)); }
  float r = length(p.xz);
  if (stopper > 4.5 && stopper < 5.5 && y < -0.3) r += A.w * 0.07 * sin(atan(p.z, p.x) * 13.0 + vKind.w * 7.0) * smoothstep(-0.4, -1.0, y);
  return page(${f3(FORMS.length)} + stopper, r * k, y * 0.2 + 0.36).r / k;
}
vec3 slope(vec3 p, int what) {
  float e = rail ? 0.0008 : 0.0075;
  vec3 n = vec3(0.0);
  if (!rail && what != 1 && A.z < 0.5 && (what == 2 || (B.x < 0.5 && (stopper >= 0.0 || form == ${LAST})))) {
    // Turned on a wheel: its slope is that of its outline.
    float r = length(p.xz);
    vec2 a = page(vKind.x, abs(r + e), p.y), b = page(vKind.x, abs(r - 0.5 * e), p.y + 0.866 * e), c = page(vKind.x, abs(r - 0.5 * e), p.y - 0.866 * e);
    vec3 g = what == 0 ? vec3(a.r, b.r, c.r) : vec3(a.g, b.g, c.g);
    vec2 s = vec2(g.x - 0.5 * (g.y + g.z), 0.866 * (g.y - g.z));
    return normalize(vec3(p.xz / max(r, 1e-4) * s.x, s.y).xzy + vec3(1e-6));
  }
  for (int i = 0; i < 4; i++) {
    vec3 w = i == 0 ? vec3(1, -1, -1) : i == 1 ? vec3(-1, -1, 1) : i == 2 ? vec3(-1, 1, -1) : vec3(1, 1, 1);
    vec3 q = p + w * e;
    n += w * (what == 0 ? bodyAt(q) : what == 1 ? capAt(q) : page(vKind.x, plainly(q), q.y).g);
  }
  return normalize(n + vec3(1e-6));
}

// What a liquid gives of itself: lit from within, deep at its edges, slow bright threads turning in it, motes rising.
vec3 alive(vec3 dye, vec3 at, float facing) {
  vec3 q = at * 46.0 + vKind.w * 90.0;
  q.x += 1.3 * sin(q.y * 0.7 - time * 0.45);
  q.z += 1.3 * cos(q.y * 0.6 + time * 0.38);
  float a = sin(q.x + 1.7 * sin(q.y * 0.9 - time * 0.6) + 1.2 * sin(q.z * 1.3));
  float b = sin(q.z * 1.2 - 1.5 * sin(q.x * 0.8 + time * 0.33) + q.y * 0.8);
  float thread = pow(1.0 - abs(a * 0.6 + b * 0.4), 11.0);
  float depth = pow(facing, 1.5);
  dye = pow(dye, vec3(1.25));
  vec3 body = (dye * (0.08 + 0.7 * depth) + dye * dye * 0.25 * depth) * (0.72 + 0.4 * smoothstep(-0.5, 0.9, a * 0.5 + b * 0.5));
  vec3 pale = mix(dye, vec3(1.0, 0.92, 0.72) * dot(dye, vec3(0.5)), 0.42);
  body += pale * thread * (0.2 + 0.8 * facing) * 0.5;
  vec3 g = at * 120.0; g.y -= time * 0.9;
  body += pale * step(0.955, h3(floor(g) + 0.5)) * smoothstep(0.42, 0.0, length(fract(g) - 0.5)) * facing * 1.3;
  return body;
}

// Where a ray is within a drum of radius R from y0 to y1: in at x, out at y, and out before in if it never is.
vec2 drum(vec3 o, vec3 d, float R, float y0, float y1) {
  float a = dot(d.xz, d.xz) + 1e-8, b = dot(o.xz, d.xz), h = b * b - a * (dot(o.xz, o.xz) - R * R);
  if (h < 0.0) return vec2(1e4, -1e4);
  h = sqrt(h);
  vec2 k = (vec2(y0, y1) - o.y) / (abs(d.y) < 1e-5 ? 1e-5 : d.y);
  return vec2(max((-b - h) / a, min(k.x, k.y)), min((h - b) / a, max(k.x, k.y)));
}

void main() {
  form = int(vKind.x + 0.5);
  rail = vKind.x > 98.0;
  if (!rail) { A = formA[form]; B = formB[form]; }
  stopper = vKind.y;
  side = vSize.w;
  float H = vSize.x;
  vec3 dir = normalize(vAt - vEye.xyz);
  float fine = 0.7 * max(length(dFdx(dir)), length(dFdy(dir)));
  mat3 M = mat3(vX, vY, cross(vX, vY));
  vec3 d = dir * M;
  vec3 o = ((vAt - vFoot.xyz) * M) / H;
  float away = length(vAt - vEye.xyz) / H;
  float slack = B.x > 0.5 || A.z > 0.5 || stopper > 3.5 ? 0.78 : 0.97;
  float t = 0.0, least = 1e4, best = 0.0, was = 0.0, gap = 0.0;
  // From where it comes within the round of its body or of its neck, to where it leaves them.
  float room0 = fine * away * 1.5;
  vec2 low = drum(o, d, vHull.x + room0, -room0, vHull.y + room0);
  vec2 high = drum(o, d, vHull.z + room0, vHull.y, vFoot.w + room0);
  if (low.x > low.y) low = high;
  if (high.x > high.y) high = low;
  float leave = max(low.y, high.y);
  t = max(min(low.x, high.x), 0.0);
  if (low.x > low.y || leave < 0.0) discard;
  bool cap = false, hit = false;
  for (int i = 0; i < ${LOW ? 10 : 11}; i++) {
    vec3 p = o + d * t;
    if (t > leave) break;
    float b = bodyAt(p), c = capAt(p), s = min(b, c), one = fine * (away + t);
    if (s >= 0.0 && s < least * one) { least = s / one; best = t; cap = c < b; }
    if (s < one * 0.25 && (s > -one || was <= s)) { hit = true; best = t; cap = c < b; break; }
    // As far as the last two distances say it is, which past anything round is never too far.
    float go = max(s, one * 0.25) * slack;
    if (s < 0.0) go = max(s * gap / (was - s), -0.9 * gap);      // too far after all: back to where it went in
    else if (i > 0 && was > s) go = clamp(0.98 * s * gap / (was - s), go, go * (slack > 0.9 ? 3.0 : 2.0));
    was = s; gap = go;
    t += go;
  }
  if (!hit && least > 1.0) discard;
  float cover = hit ? 1.0 : clamp(1.0 - least, 0.0, 1.0);
  float one = fine * (away + best);                 // how much of the bottle a point of the picture covers
  vec3 p = o + d * best;
  vec3 S0 = vFoot.xyz; S0.x = side > 0.0 ? S0.x - ${f3(SHELVES.left)} : ${f3(SHELVES.right)} - S0.x;
  mat3 N = M; N[0].x *= side; N[1].x *= side; N[2].x *= side;    // to the shelf's own measure
  vec3 S = S0 + N * p * H;
  B.y *= smoothstep(0.0065, 0.0028, one);             // ribs too fine to be seen from here would only sparkle
  vec3 n = slope(p, cap ? 1 : 0);
  if (dot(n, d) > -0.02) n = normalize(n - d * (dot(n, d) + 0.03));
  vec3 ns = N * n;
  float seen = max(-dot(n, d), 0.0);
  float seed = vKind.w;
  vec3 c = vec3(0.0);
  float a = 1.0;
  float ang = atan(p.z, p.x);
  float r = length(p.xz);
  float sheen = 0.04 + 0.96 * pow(1.0 - seen, 5.0);
  bool done = false;

  if (rail || form == ${LAST}) {
    // Brass: bright where hands and cloths reach it, brown in its hollows.
    vec3 f = mix(vec3(0.2, 0.085, 0.022), vec3(0.9, 0.56, 0.19), rail ? 0.75 + 0.25 * n3(S * vec3(90.0, 90.0, 12.0)) : smoothstep(0.1, 0.23, r));
    c = f * (look(S, N * reflect(d, n), 3.0) * 1.1 + 0.32 * lit(S, ns));
    done = true;
  } else if (cap && abs(vTop.a - 1.0) > 0.5) {
    float y = (p.y - 1.0) / A.w;
    vec3 e = lit(S, ns);
    vec3 paint = vTop.rgb;
    float gloss = 0.1;
    if (vTop.a < 0.5) { float g = n3(p * 90.0 / A.w * 0.1 + seed * 9.0); paint *= 0.72 + 0.5 * g; paint *= 1.0 - 0.75 * smoothstep(0.7, 0.8, n3(p * vec3(30.0, 60.0, 30.0) / A.w * 0.12 + seed * 5.0)); gloss = 0.0; }
    else if (vTop.a < 2.5) { paint *= 0.8 + 0.4 * n3(p * 14.0 / A.w * 0.12 + seed); gloss = 1.0; float seal = r / A.w; if (y > 0.4 && n.y > 0.6) paint *= 0.75 + 0.5 * smoothstep(0.02, 0.08, abs(fract(seal * 2.5 + 0.25 * sin(ang * 5.0)) - 0.5)); }
    else if (vTop.a < 3.5) { gloss = 0.0; c = paint * look(S, N * reflect(d, n), 3.0); paint *= 0.4 * (1.0 - 0.5 * smoothstep(0.5, 0.8, n3(p * 60.0 + seed))); if (abs(y + 0.2) < 0.32) paint *= 0.7 + 0.3 * sin(ang * 46.0); }
    else if (vTop.a < 4.5) {
      paint *= 0.75 + 0.25 * n3(vec3(ang * 20.0, y * 24.0, seed)) + 0.12 * sin(ang * 13.0 + seed * 7.0) * smoothstep(-0.3, -0.8, y);
      float check = step(0.5, fract(ang * 3.5)) + step(0.5, fract((y + r / A.w) * 2.2));
      if (seed > 0.5) paint *= 0.55 + 0.3 * check;
      if (abs(y + 0.44) < 0.13) paint = vec3(0.5, 0.36, 0.19) * (0.5 + 0.5 * abs(sin(ang * 16.0 + y * 26.0)));     // its twine
      gloss = 0.0;
    }
    else if (vTop.a < 5.5) gloss = 0.35;
    else gloss = 1.0;
    c += paint * e;
    if (gloss > 0.0) c += look(S, N * reflect(d, n), 3.0) * sheen * gloss;
    done = true;
  }

  // Its label: paper round the glass, yellowed, foxed, stained, its edges lifting.
  if (!done && !cap && vSize.z > -0.5) {
    float u = (A.z > 0.5 ? p.z : ang) / vMark.z;
    float v = (p.y - vMark.x) / vMark.y;
    if (A.z > 0.5 && p.x < 0.0) u = 9.0;
    vec2 e = 1.0 - abs(vec2(u, v));
    float torn = 0.035 * n3(vec3(u * 7.0, v * 7.0, seed * 31.0)) + 0.02 * n3(vec3(u * 26.0, v * 26.0, seed * 17.0));
    float bite = smoothstep(0.62, 0.7, n3(vec3(sign(u) * 3.0 + seed * 50.0, sign(v) * 5.0, 1.0)));
    float edge = min(min(e.x * 1.6, e.y), mix(9.0, (e.x * 1.6 + e.y) - 0.3 - 0.2 * n3(vec3(u * 9.0, v * 9.0, seed)), bite)) - torn;
    if (edge > 0.0) {
      vec2 uv = vec2(-u, v) * 0.5 + 0.5;
      float slot = mod(vSize.z, 48.0);
      float page0 = floor(vSize.z / 48.0 + 0.001);
      float size = 2.0 * vMark.z * (A.z > 0.5 ? 1.0 : r);
      float lod = log2(max(one * 256.0 / size / max(seen, 0.35), 1e-3)) - 0.35;
      vec3 got = textureLod(words, vec2((mod(slot, 8.0) + clamp(uv.x, 0.01, 0.99)) / 8.0, 1.0 - (floor(slot / 8.0) + 1.0 - clamp(uv.y, 0.02, 0.98)) / 6.0), max(lod, 0.0)).rgb;
      float ink = page0 < 0.5 ? got.r : page0 < 1.5 ? got.g : got.b;
      int s = int(vMark.w + 0.5);
      vec3 paper = s == 0 ? vec3(0.8, 0.68, 0.45) : s == 1 ? vec3(0.76, 0.62, 0.38) : s == 2 ? vec3(0.03, 0.1, 0.06) : s == 3 ? vec3(0.42, 0.03, 0.02) : s == 4 ? vec3(0.03, 0.06, 0.2) : s == 5 ? vec3(0.02, 0.017, 0.015) : s == 6 ? vec3(0.82, 0.78, 0.66) : vec3(0.44, 0.28, 0.14);
      vec3 pen = s == 0 ? vec3(0.03, 0.02, 0.015) : s == 1 ? vec3(0.34, 0.02, 0.01) : s == 2 ? vec3(0.8, 0.58, 0.24) : s == 3 ? vec3(0.85, 0.74, 0.5) : s == 4 ? vec3(0.8, 0.76, 0.62) : s == 5 ? vec3(0.82, 0.56, 0.2) : s == 6 ? vec3(0.02, 0.05, 0.22) : vec3(0.03, 0.015, 0.01);
      vec3 q = vec3(u * 2.0, v, seed * 60.0);
      float cloud = n3(q * 1.7);
      float fox = smoothstep(0.7, 0.82, n3(q * 6.0)) + 0.7 * smoothstep(0.74, 0.84, n3(q * 15.0 + 4.0));
      float worn = smoothstep(0.66, 0.8, n3(q * 9.0 + 9.0)) * 0.5 * smoothstep(0.3, 0.0, edge);
      bool dark = s == 2 || s == 3 || s == 4 || s == 5;
      paper *= 0.78 + 0.36 * cloud;
      paper = mix(paper, dark ? paper * 2.2 + 0.06 : vec3(0.3, 0.14, 0.045), clamp(fox * (dark ? 0.2 : 0.55), 0.0, 1.0));
      paper = mix(paper, dark ? paper * 2.0 + 0.08 : vec3(0.34, 0.18, 0.07), 0.75 * exp(-edge / 0.05));
      float run = smoothstep(0.62, 0.72, n3(vec3(u * 3.0 + seed * 20.0, seed * 7.0, 3.0))) * smoothstep(-1.0, 0.9, v);
      if (!dark) paper = mix(paper, vDye.rgb * 0.35 + vec3(0.12, 0.07, 0.03), 0.4 * run);
      paper = mix(paper, pen, ink * (0.93 - worn));
      vec3 e2 = lit(S, ns) * 1.2;
      e2 *= mix(0.62, 1.0, smoothstep(0.0, 0.06, edge));
      c = paper * e2 + look(S, N * reflect(d, n), 4.0) * sheen * 0.25;
      done = true;
    } else if (edge > -0.05 && form != 16) rimmed = 1.0 - 0.5 * smoothstep(-0.05, 0.0, edge);
  }

  if (!done && form == 16) {                        // white china, blue bands, crazed
    vec3 paint = mix(vec3(0.72, 0.68, 0.58), vec3(0.035, 0.075, 0.27), smoothstep(0.004, 0.0, min(abs(p.y - 0.31), min(abs(p.y - 0.69), abs(p.y - 0.1))) - 0.008));
    float stem = p.y - 0.205 - 0.03 * sin(ang * 6.0); float turn = fract(ang * 6.0 / 3.14159) - 0.5; vec2 bud = vec2(turn * 0.13, p.y - 0.205 + 0.026 * sign(sin(ang * 6.0)));
    float leaf = max(smoothstep(0.007, 0.003, abs(stem)), max(smoothstep(0.021, 0.017, length(bud)) * smoothstep(0.007, 0.011, length(bud)), smoothstep(0.02, 0.014, length(bud * vec2(1.0, 2.2) - vec2(0.045 * sign(turn), 0.05))))) * step(0.13, p.y) * step(p.y, 0.285);
    paint = mix(paint, vec3(0.05, 0.1, 0.32), 0.7 * leaf);
    paint *= 0.8 + 0.25 * n3(p * 9.0 + seed) - 0.3 * smoothstep(0.03, 0.0, abs(n3(p * 26.0 + seed) - 0.5)) * 0.3;
    c = paint * lit(S, ns) + look(S, N * reflect(d, n), 2.0) * sheen;
    done = true;
  }

  if (!done) {
    vec3 tint = cap ? mix(vGlass.rgb, vec3(0.86, 0.95, 0.92), 0.5) : vGlass.rgb;
    #ifdef FULL
    // Old glass is never flat: its face wanders, and seeds of air hang in it.
    vec3 wave = n33(p * 11.0 + seed * 30.0) - 0.5;
    n = normalize(n + wave * 0.07);
    #endif
    vec3 back = look(S, N * reflect(d, n), 2.0);
    vec3 g = refract(d, n, 0.66);
    vec3 q = p;
    float t1 = 0.0;
    bool inside = false;
    if (!cap) for (int i = 0; i < ${LOW ? 5 : 6}; i++) {
      q = p + g * t1;
      float s = hollow(q);
      if (s < 0.0015) { inside = true; break; }
      t1 += max(s, 0.003);
      if (i > 2 && bodyAt(q) > 0.004) break;
    }
    vec3 up = vec3(vX.y, vY.y, cross(vX, vY).y);
    float level = vSize.y;
    float stuff = vKind.z;
    vec3 dye = vDye.rgb;
    float power = fract(vDye.a) / 0.9;
    if (!inside) {
      // Nothing but glass this way: the thick foot, the rim, the stopper.
      if (cap) { t1 = 1.4 * A.w * seen + 0.02; q = p + g * t1; }
      vec3 m = -slope(q, cap ? 1 : 0);
      vec3 go = refract(g, m, 1.5);
      if (dot(go, go) < 0.01) go = reflect(g, m);
      vec3 T = pow(tint, vec3(clamp(t1 * H / 0.012, 0.4, 5.0)));
      vec3 behind = look(S0 + N * q * H, N * go, 2.0);
      if (!cap && level > A.y && q.y < level) behind = mix(behind, behind * dye * 1.6, 0.65);
      c = behind * T * (cap ? 1.25 : 1.0) + back * sheen * (cap ? 2.0 : 1.3) + T * lit(S, ns) * (cap ? 0.09 : 0.05);
      if (!cap && level > A.y && q.y < level) c += dye * power * 0.45;                  // the thick foot gathers its light
      a = cap ? (stopper > 2.5 && stopper < 3.5 ? 0.5 : 0.82) : clamp(0.55 + t1 * 14.0, 0.6, 1.0);
    } else {
      float h = dot(q, up);
      float film = level + 0.011;                   // where it climbs the glass
      if (stuff > 3.5 && stuff < 4.5) film = level + 0.05 * (n3(vec3(ang * 1.5, seed * 9.0, 2.0)) - 0.5) + 0.02 * q.x;
      if (stuff > 5.5 && stuff < 6.5) film = level + 0.05 * (n3(q * 16.0 + seed * 9.0) - 0.4);
      bool wet = h < film && stuff != 5.0;
      vec3 way = wet ? normalize(refract(d, n, 0.78)) : d;
      vec3 T = pow(tint, vec3(clamp(t1 * H / 0.012, 0.3, 4.0)));
      vec3 Q = S0 + N * q * H;
      if (wet && (stuff == 4.0 || stuff == 6.0)) {
        // Powder, salts, leaves, seeds: heaped against the glass.
        float grit;
        if (stuff == 4.0) grit = 0.62 + 0.3 * n3(q * 150.0 + seed) + 0.3 * n3(q * 34.0) + 0.16 * sin(h * 60.0 + 5.0 * n3(q * 9.0));
        else {
          vec2 k = vec2(ang * B.w, q.y) * mix(16.0, 46.0, fract(seed * 17.0)) + seed * 13.0; vec2 cell = floor(k); float near = 9.0, next = 9.0, who = 0.0;
          for (int j = 0; j < 9; j++) { vec2 b = cell + vec2(float(j % 3) - 1.0, float(j / 3) - 1.0); vec2 w = k - b - 0.15 - 0.7 * vec2(h3(vec3(b, 1.0)), h3(vec3(b, 2.0))); w = mat2(1.0, 0.5, -0.5, 1.0) * w; w.x *= 1.0 + 0.9 * h3(vec3(b, 3.0)); float l = length(w); if (l < near) { next = near; near = l; who = h3(vec3(b, 4.0)); } else next = min(next, l); }
          grit = smoothstep(0.0, 0.3, next - near) * (0.5 + 0.8 * who) * (1.15 - near) + 0.2;
        }
        c = dye * grit * (lit(Q, ns) * 1.25 + TUBE_TINT * 0.12) * mix(vec3(1.0), T, 0.7) + back * sheen;
        a = 1.0;
      } else {
        // On through what it holds, or the air over it, to the far side.
        float t2 = 0.01;
        // Straight across, if its wall there is as far from the axis as here; else step by step.
        float t0 = -2.0 * dot(q.xz, way.xz) / (dot(way.xz, way.xz) + 1e-6);
        float s0 = A.z > 0.5 ? 1.0 : -hollow(q + way * t0);
        if (t0 > 0.02 && abs(s0) < 0.0025) t2 = t0 + s0;
        else for (int i = 0; i < ${LOW ? 7 : 11}; i++) { float s = -hollow(q + way * t2); if (s < 0.0015) { t2 += min(s, 0.0) * 1.2; break; } t2 += max(s * 1.3, 0.005); }
        float rise = dot(way, up);
        float tp = rise == 0.0 ? 9.0 : (level - h) / rise;
        if (wet) {
          bool under = rise > 0.0 && tp > 0.0 && tp < t2;
          if (under) t2 = tp;
          vec3 x = q + way * t2;
          vec3 m = -slope(x, 2);
          vec3 go = refract(way, m, 1.34);
          if (dot(go, go) < 0.01) go = reflect(way, m);
          if (under) go = reflect(way, -up);
          float through = t2 * H;
          float thick = stuff == 1.0 ? 1.0 : stuff == 3.0 ? 0.55 : stuff == 2.0 ? 0.45 : 0.0;
          vec3 mixed = dye;
          #ifdef FULL
          if (stuff == 3.0) {                       // it stirs by itself
            vec3 w = q + way * t2 * 0.4; float turn = time * 0.25 + w.y * 7.0; w.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * w.xz;
            vec3 w2 = w + 0.09 * vec3(n3(w * 8.0 + time * 0.07), n3(w * 8.0 + 5.0), n3(w * 8.0 - time * 0.05)); float f = n3(w2 * vec3(11.0, 20.0, 11.0) + vec3(0.0, -time * 0.12, seed * 9.0)) * 0.55 + n3(w2 * vec3(26.0, 48.0, 26.0) + vec3(0.0, time * 0.1, 3.0)) * 0.3 + 0.1;
            mixed = mix(dye, mix(dye.brg, dye, 0.35) * 1.1 + 0.05, smoothstep(0.3, 0.75, f)); thick = 0.3 + 0.35 * smoothstep(0.3, 0.75, f);
          }
          #endif
          vec3 F = pow(max(mixed, vec3(0.004)), vec3(through / 0.05));
          vec3 behind = look(S0 + N * x * H, N * go, 3.0);
          vec3 glow = mixed * lit(S0 + N * (q + way * t2 * 0.5) * H, ns * 0.4);
          c = behind * F * (1.0 - 0.75 * thick) * 0.7 + glow * (0.1 + 0.5 * thick) + alive(mixed, (q + way * t2 * 0.3) * H, seen) * power * (stuff == 1.0 ? 0.8 : 1.15);
          #ifdef FULL
          // What has settled, what has grown, what has not: sediment, specks, bubbles on the glass.
          float bed = A.y * 1.1 + 0.045 * fract(seed * 7.0) * (0.6 + 0.8 * n3(vec3(q.xz * 9.0, seed)));
          if (stuff < 1.5) { float mud = smoothstep(bed + 0.012, bed - 0.006, x.y) * step(0.35, fract(seed * 5.0)); c = mix(c, (dye * 0.3 + 0.08) * lit(Q, ns) * (0.6 + 0.8 * n3(q * 90.0)), 0.85 * mud); }
          vec2 k = vec2(ang * r / 0.036, q.y / 0.036) + seed * 21.0; vec2 cell = floor(k); float who = h3(vec3(cell, seed));
          vec2 off = fract(k) - 0.3 - 0.4 * vec2(h3(vec3(cell, 5.0)), h3(vec3(cell, 6.0)));
          float big = 0.035 + 0.12 * pow(h3(vec3(cell, 7.0)), 2.0);
          float round0 = length(off) / big;
          float many = fract(seed * 3.0) > 0.72 ? 0.72 : 0.955; many = mix(many, 0.4, smoothstep(0.03, 0.0, abs(level - q.y)) * step(0.5, fract(seed * 13.0)));
          if (who > many && one < 0.012) c += (smoothstep(1.0, 0.85, round0) * smoothstep(0.55, 0.9, round0) * 0.5 + smoothstep(0.35, 0.1, length(off / big - vec2(-0.3, 0.35)))) * (mixed + 0.25) * (lit(Q, ns) * 0.6 + power * 0.5);
          if (who < 0.07) c *= 1.0 - 0.6 * smoothstep(0.5, 0.3, round0 * 0.8);
          #endif
          if (stuff == 2.0) { float beat = 0.8 + 0.2 * sin(time * (0.7 + seed) + seed * 40.0); float deep = smoothstep(0.0, 0.075, through) * seen; vec3 w = q + way * t2 * 0.45; float wisp = n3(w * vec3(13.0, 7.0, 13.0) + vec3(0.0, -time * 0.25, seed * 5.0)); wisp = 0.35 + 1.1 * wisp * n3(w * 27.0 + vec3(3.0, -time * 0.4, 0.0)) * 1.6; c = c * 0.7 + 0.6 * (dye * (0.1 + 1.1 * deep * wisp) + vec3(1.0, 0.95, 0.85) * dye * 1.5 * deep * deep * wisp * wisp) * beat * (1.25 - 0.75 * dot(dye, vec3(0.333))); float mote = h3(floor(vec3(ang * 14.0, q.y * 40.0 - time * 0.8, seed * 90.0))); vec2 spot = fract(vec2(ang * 14.0, q.y * 40.0 - time * 0.8)) - 0.5; c += (dye + 0.3) * 1.6 * step(0.93, mote) * smoothstep(0.22, 0.05, length(spot)); }
          // The bright line where it climbs the glass.
          c = mix(c, (mixed * 1.3 + 0.22) * (0.25 + 0.75 * power + 0.3 * lit(Q, ns)) + behind * 0.3, 0.75 * smoothstep(max(0.008, one * 1.5), 0.0, abs(h - level - 0.004)));
          c = c * mix(vec3(1.0), T, 0.8) + back * sheen;
          a = 1.0;
        } else {
          vec3 x = q + d * t2;
          vec3 m = normalize(slope(x, 2));
          float far = max(dot(m, d), 0.0);
          float glint = 0.05 + 0.7 * pow(1.0 - far, 4.0);
          vec3 add = back * sheen + look(S0 + N * x * H, N * reflect(d, -m), 2.0) * glint;
          vec3 F = T * pow(tint, vec3(0.6));
          float dim = dot(F, vec3(0.333));
          a = 1.0 - (1.0 - sheen) * dim * (1.0 - glint);
          c = (add + (1.0 - dim) * F * look(S, N * d, 2.0) * 1.2) / max(a, 0.02);
          if (stuff != 5.0 && rise < 0.0 && tp > 0.0 && tp < t2) {      // its surface, from over it
            vec3 w = q + d * tp;
            vec3 W = S0 + N * w * H;
            vec3 skin0 = dye * (lit(W, vec3(0.0, 1.0, 0.0)) * 0.4 + power * (0.55 + 0.45 * n3(w * 9.0 + vec3(0.0, time * 0.1, seed * 9.0)))) + 0.1 * power + look(W, N * reflect(d, up), 2.0) * (0.04 + 0.96 * pow(1.0 + rise, 5.0));
            c = skin0 * T + add; a = 0.96;
          }
          if (stuff == 7.0) { float f = n3(q * 6.0 + vec3(time * 0.1, -time * 0.22, seed * 9.0)) * n3(x * 9.0 - vec3(0.0, time * 0.15, 0.0)); c = mix(c, dye * (0.6 + 2.2 * f), 0.75); a = max(a, 0.35 + 0.6 * f); }
          // A tide mark, and old drips dried on.
          float tide = stuff < 4.0 ? smoothstep(0.02, 0.0, abs(h - level - 0.03 - 0.05 * fract(seed * 11.0))) * 0.35 : 0.0;
          c = mix(c, dye * lit(Q, ns) * 0.6, tide); a = max(a, tide);
          float hot = dot(c * a, vec3(0.333));
          a = clamp(max(a, hot), 0.0, 1.0);
        }
      }
    }
    {
      // The ward's lamps in the glass: two long lights down one side of it, a short one down the other, and its edges bright.
      vec3 wn = M * n;
      vec3 v = -dir;
      vec3 beside = normalize(cross(vec3(0.0, 1.0, 0.0), v) + vec3(1e-5));
      float to = dot(wn, beside), lift = wn.y;
      float lamp = smoothstep(0.085, 0.03, abs(to + 0.56)) * smoothstep(-0.75, -0.2, lift) * smoothstep(0.95, 0.5, lift);
      lamp += 0.45 * smoothstep(0.035, 0.012, abs(to + 0.36)) * smoothstep(-0.5, 0.0, lift) * smoothstep(0.8, 0.4, lift);
      lamp += 0.4 * smoothstep(0.06, 0.02, abs(to - 0.7)) * smoothstep(-0.7, -0.1, lift) * smoothstep(0.9, 0.5, lift);
      lamp += 0.22 * smoothstep(0.55, 0.9, lift) * smoothstep(0.2, 0.7, seen);
      if (A.z > 0.5 && !cap) lamp *= 0.45;
      if (lamp > 0.0) lamp *= 0.75 + 0.5 * n3(p * vec3(9.0, 3.0, 9.0) + seed * 7.0);
      float brim = pow(1.0 - seen, 2.6);
      vec3 shone = vec3(1.0, 0.88, 0.68) * lamp * 0.8 + mix(dye * power * 1.4, vec3(1.0, 0.9, 0.74) * mix(vec3(1.0), tint, 0.6), 0.45) * brim * 0.6;
      float over = clamp(0.04 + brim * 0.4 + lamp * 0.35, 0.0, 0.9);
      float whole = 1.0 - (1.0 - a) * (1.0 - over);
      c = (c * a * (1.0 - over) + shone) / max(whole, 0.02);
      a = whole;
    }
    // Dust on its shoulders, a film with thumbs in it.
    float lies = smoothstep(0.35, 0.95, dot(n, up));
    if (lies > 0.0) lies *= 0.16 + 0.3 * n3(p * 16.0 + seed * 3.0) + 0.4 * n3(p * 70.0);
    float film = 0.022 * smoothstep(0.35, 0.75, n3(p * vec3(7.0, 5.0, 7.0) + seed * 8.0));
    float dust = clamp((lies * 0.3 + film) * vGlass.a * (cap ? 0.2 : 1.0), 0.0, 0.5);
    vec3 grey = vec3(0.44, 0.36, 0.27) * lit(S, ns);
    if (a < 0.999) { float b = a + dust * (1.0 - a); c = (c * a * (1.0 - dust) + grey * dust) / max(b, 0.02); a = b; } else c = mix(c, grey, dust);
    if (vDye.a >= 1.0 && !cap) {                     // the cracked one
      vec2 k = vec2(ang, p.y * 2.4) - vec2(0.35, 0.95); float z = 9.0;
      for (int j = 0; j < 7; j++) { float b = float(j) * 0.9 + 0.3; float l = length(k); vec2 w = vec2(cos(b), sin(b)); float o1 = abs(k.x * w.y - k.y * w.x + 0.05 * sin(l * 17.0 + b * 5.0)); if (dot(k, w) > 0.0 && l < 0.5 + 0.4 * sin(b * 9.0)) z = min(z, o1); }
      float line = smoothstep(0.016, 0.004, z); c = mix(c, vec3(1.0, 0.86, 0.62) * (0.35 + 0.8 * lit(S, ns)), line * 0.8); a = max(a, line * 0.85);
    }
    c *= rimmed;
  }
  gl_FragColor = vec4(c, a * cover);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

// The whole store, one drawing: put({ at, form, stop, high, ... }) stands a bottle; done() draws them,
// the farthest first, set in order again whenever the eye has moved. "cell" is the shelf round it.
export function cellar(room, { toRoom, words, crowd, halo, pane }) {
  const all = [];
  let pages = null;
  const uniforms = {
    toRoom: { value: toRoom }, forms: { value: null }, words: { value: words }, crowd: { value: crowd }, halo: { value: halo }, time: { value: 0 },
    paneMap: { value: pane.pane }, moonRect: { value: new THREE.Vector4(pane.z, pane.at[0], pane.at[1], pane.wide) }, paneHow: { value: new THREE.Vector2(pane.high / pane.wide, pane.shine) },
    formA: { value: FORMS.map(({ wall, base, square = 0 }, k) => new THREE.Vector4(wall, base, square, MOUTHS[k])) },
    formB: { value: FORMS.map(({ ribs = [0, 0, 0], p }) => new THREE.Vector4(...ribs, Math.max(...p.map(([r]) => r)))) },
  };
  // The rounds a bottle stands in: how far out its body comes, up to where its neck begins, and how far that.
  const hulls = new Map();
  const hull = (form, stop) => {
    const key = form * 100 + stop;
    if (hulls.has(key)) return hulls.get(key);
    const { p, square = 0 } = FORMS[form];
    const m = MOUTHS[form];
    const points = [];
    p.forEach(([r, y], i) => { const [r0, y0] = p[Math.max(0, i - 1)]; for (let q = 0; q <= 8; q += 1) points.push([mix(r0, r, q / 8) * (square && y0 < 0.76 ? 1.29 : 1), mix(y0, y, q / 8)]); });
    if (stop >= 0) for (const [r, y] of STOPS[stop]) points.push([r * m * (stop === 5 ? 1.1 : 1.04), 1 + y * m]);
    if (stop === 4) points.push([m * 1.12, 1 - m * 2]);
    const high = Math.max(...points.map(([, y]) => y));
    let best = [9, Math.max(...points.map(([r]) => r)), high, 0.001];
    for (let y = 0.1; y < 1; y += 0.02) {
      const [a, b] = [Math.max(...points.filter((q) => q[1] <= y + 0.02).map(([r]) => r)), Math.max(...points.filter((q) => q[1] >= y - 0.02).map(([r]) => r))];
      const all0 = a * y + b * (high - y);
      if (all0 < best[0]) best = [all0, a, y, b];
    }
    const got = [best[1] + 0.003, best[2], best[3] + 0.003, 0];
    hulls.set(key, got);
    return got;
  };
  const reach = (form, stop) => { const top = stop < 0 ? [0, 0] : [Math.max(...STOPS[stop].map(([r]) => r)), STOPS[stop].at(-1)[1]]; return [Math.max(...FORMS[form].p.map(([r]) => r), top[0] * MOUTHS[form] * 1.05) + 0.004, 1 + top[1] * MOUTHS[form] + 0.004]; };
  return {
    uniforms,
    put(b) { all.push(b); return b; },
    done() {
      pages ??= outlines();
      uniforms.forms.value = pages;
      const n = all.length;
      const names = ['aKind', 'aSize', 'aDye', 'aGlass', 'aMark', 'aCell', 'aTop', 'aHull'];
      const STRIDE = names.length * 4;
      const rows = new Float32Array(n * STRIDE);
      const mats = new Float32Array(n * 16);
      const spin = new THREE.Object3D();
      const color = new THREE.Color();
      const rgb = (c) => { color.set(c); return [color.r, color.g, color.b]; };
      const ends = all.map((b, k) => {
        const { at, high, form, stop = -1, stuff = 0, seed = hash(k * 1.37 + 0.5), dye = '#E8F0E4', glass = '#CFE6DC', dust = 1, label = -1, style = 0, level = 0.5, light = 0.5, turn = [0, 0, 0], cell, side = 1, cracked = 0, top = '#8A5E34', finish = 0, thick = 0 } = b;
        const bar = form === 99;
        const [w, h] = bar ? [thick / high + 0.0005, 1] : reach(form, stop);
        const f = bar ? null : FORMS[form];
        spin.position.set(...at);
        spin.rotation.set(...turn, 'YXZ');
        spin.scale.set(2 * w * high, h * high, 2 * w * high);
        spin.updateMatrix();
        mats.set(spin.matrix.elements, k * 16);
        rows.set([form, stop, stuff, seed, high, bar ? thick / high : level, label, side, ...rgb(dye), cracked + light * 0.9, ...rgb(glass), dust, ...(f ? f.at : [0, 0, 0]), style, ...cell, ...rgb(top), finish, ...(bar ? [thick / high + 0.0004, 1, 0.0001, 0] : hull(form, stop))], k * STRIDE);
        const foot = new THREE.Vector3(...at);
        return [foot, foot.clone().add(new THREE.Vector3(0, high, 0).applyEuler(spin.rotation)), bar];
      });
      const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      const material = new THREE.ShaderMaterial({ uniforms, vertexShader: VIAL_VERTEX, fragmentShader: VIAL_FRAGMENT, transparent: true, depthWrite: false });
      const mesh = new THREE.InstancedMesh(box, material, n);
      const laid = names.map((name) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); box.setAttribute(name, a); return a; });
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      const eye = new THREE.Vector3(0, 1.7, -3);
      const was = new THREE.Vector3(9e9, 0, 0);
      const spot = new THREE.Vector3();
      const order = new Uint16Array(n).map((_, k) => k);
      const far = new Float32Array(n);
      const sort = () => {
        ends.forEach(([a, b, bar], k) => {
          if (bar) { spot.subVectors(b, a); const t = clamp((eye.x - a.x) * spot.x + (eye.y - a.y) * spot.y + (eye.z - a.z) * spot.z, 0, spot.lengthSq()) / spot.lengthSq(); spot.multiplyScalar(t).add(a); far[k] = Math.hypot(spot.x - eye.x, spot.z - eye.z); }
          else far[k] = Math.hypot((a.x + b.x) / 2 - eye.x, (a.z + b.z) / 2 - eye.z);
        });
        order.sort((a, b) => far[b] - far[a]);
        order.forEach((k, i) => {
          for (let q = 0; q < 16; q += 1) mesh.instanceMatrix.array[i * 16 + q] = mats[k * 16 + q];
          for (let j = 0; j < names.length; j += 1) for (let q = 0; q < 4; q += 1) laid[j].array[i * 4 + q] = rows[k * STRIDE + j * 4 + q];
        });
        mesh.instanceMatrix.needsUpdate = true;
        for (const a of laid) a.needsUpdate = true;
        was.copy(eye);
      };
      sort();
      // Nothing shows through a full bottle: a card stands in the middle of each, turned to the eye and drawn
      // in depth alone, so that whatever is behind it is never worked out.
      const full = all.filter((b) => b.form !== 99 && b.form < FORMS.length - 1 && !(b.turn?.[0] || b.turn?.[2]) && !b.cracked && (b.form === 16 || ((b.level ?? 0.5) > FORMS[b.form].base * 2.5 && b.stuff !== 5 && b.stuff !== 7)));
      const card = new THREE.BufferGeometry();
      card.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2].flatMap((j) => [-1, j, 0, 1, j, 0]), 3));
      card.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]);
      const heights = new THREE.InstancedBufferAttribute(new Float32Array(full.length * 3), 3);
      const widths = new THREE.InstancedBufferAttribute(new Float32Array(full.length * 3), 3);
      card.setAttribute('aRise', heights);
      card.setAttribute('aWide', widths);
      const blind = new THREE.InstancedMesh(card, new THREE.ShaderMaterial({
        vertexShader: 'attribute vec3 aRise; attribute vec3 aWide; void main() { mat4 m = modelMatrix * instanceMatrix; vec3 foot = m[3].xyz; float high = length(m[1].xyz); int j = int(position.y + 0.5); vec3 way = cameraPosition - foot; vec3 across = normalize(vec3(way.z, 0.0, -way.x)); gl_Position = projectionMatrix * viewMatrix * vec4(foot + high * (vec3(0.0, aRise[j], 0.0) + across * position.x * aWide[j]), 1.0); }',
        fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }', colorWrite: false, side: THREE.DoubleSide,
      }), full.length);
      full.forEach((b, k) => {
        const f = FORMS[b.form];
        const wide = (y) => { let i = 1; while (i < f.p.length - 1 && f.p[i][1] < y) i += 1; const [[r0, y0], [r1, y1]] = [f.p[i - 1], f.p[i]]; return Math.max(0, mix(r0, r1, clamp((y - y0) / Math.max(1e-5, y1 - y0))) - f.wall * 0.5); };
        const [y0, y1] = [f.base * 1.6 + 0.02, b.form === 16 ? 0.84 : (b.level ?? 0.5) - (b.stuff === 4 || b.stuff === 6 ? 0.06 : 0.02)];
        const ys = [y0, (y0 + y1) / 2, y1];
        const rs = ys.map(wide);
        // As wide as the bottle lets it be at every height.
        let fits = 0.94;
        for (let q = 0; q <= 24; q += 1) { const y = mix(y0, y1, q / 24); const j = q <= 12 ? 0 : 1; const r = mix(rs[j], rs[j + 1], (q / 24 - j / 2) * 2); if (r > 1e-5) fits = Math.min(fits, (0.94 * wide(y)) / r); }
        heights.setXYZ(k, ...ys);
        widths.setXYZ(k, ...rs.map((r) => (y1 > y0 ? r * fits : 0)));
        spin.position.set(...b.at); spin.rotation.set(0, 0, 0); spin.scale.setScalar(b.high); spin.updateMatrix();
        blind.setMatrixAt(k, spin.matrix);
      });
      blind.frustumCulled = false;
      blind.renderOrder = 1;                          // after all that is solid, before all that is clear
      room.add(blind);
      mesh.onBeforeRender = (renderer, scene, camera) => { eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(uniforms.toRoom.value); if (eye.distanceToSquared(was) > 0.012) sort(); };
      room.add(mesh);
      return mesh;
    },
  };
}

// A great drum of thick glass: clear where it is looked straight through, bright at its edges, the lamps
// long in it, and shining at its foot and its lip where the light inside runs out along the wall.
export const drumGlass = (low, high) => new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 vN; varying vec3 vSee; varying float vY; void main() { vN = normalMatrix * normal; vec4 seen = modelViewMatrix * vec4(position, 1.0); vSee = -seen.xyz; vY = position.y; gl_Position = projectionMatrix * seen; }',
  fragmentShader: `varying vec3 vN; varying vec3 vSee; varying float vY;
    void main() {
      vec3 n = normalize(vN), v = normalize(vSee);
      vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
      float facing = abs(dot(n, v));
      float to = dot(n, normalize(cross(up, v)));
      float lamp = smoothstep(0.075, 0.03, abs(to + 0.58)) + 0.5 * smoothstep(0.024, 0.008, abs(to + 0.44)) + 0.4 * smoothstep(0.045, 0.015, abs(to - 0.72));
      lamp *= 0.6 + 0.4 * sin(vY * 3.1 + 0.6);
      float ends = exp(-(vY - ${f3(low)}) / 0.028) + exp(-(${f3(high)} - vY) / 0.022);
      float rim = pow(1.0 - facing, 2.2);
      float wall = smoothstep(0.93, 0.955, abs(to)) * smoothstep(1.0, 0.975, abs(to));       // the wall's own thickness, seen edge on
      vec3 c = vec3(1.0, 0.9, 0.72) * lamp * 0.2 + vec3(0.3, 0.9, 0.7) * (rim * 0.3 + ends * 0.45 + wall * 0.4);
      gl_FragColor = vec4(c, clamp(0.03 + rim * 0.25 + lamp * 0.12 + ends * 0.3, 0.0, 0.9));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

// A plain lit colour for a lamp's own glass.
export const lit = (color, power = 1) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }), { toneMapped: true });
export { std };
