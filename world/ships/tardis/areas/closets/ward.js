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

// A bottle and what it holds, one skin: lit liquid of the piece's own colour up to its level (an
// attribute, a share of its height), clear glass with a bright edge over that.
export const filled = (material) => chain(Object.assign(material, { transparent: true }), 'tardis-filled', (shader) => {
  shader.vertexShader = 'attribute float level;\nvarying vec2 vLevel;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLevel = vec2(position.y, level);');
  shader.fragmentShader = 'varying vec2 vLevel;\n' + shader.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
  float wet = 1.0 - smoothstep(vLevel.y - 0.006, vLevel.y + 0.006, vLevel.x);
  float brim = exp(-abs(vLevel.x - vLevel.y) * 90.0);
  vec3 dye = diffuseColor.rgb;
  diffuseColor.rgb = mix(vec3(0.5, 0.66, 0.62), dye * 0.3, wet);`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float through = abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += dye * (wet * (0.03 + 1.15 * through * through * through) + brim * 0.5); }`)
    .replace('#include <opaque_fragment>', `{
  float rim = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.2);
  float shines = dot(max(outgoingLight, 0.0), vec3(0.3));
  diffuseColor.a = mix(clamp(0.07 + 0.6 * rim + shines * shines * 0.8, 0.0, 1.0), 1.0, wet);
}
#include <opaque_fragment>`);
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

// A plain lit colour for a lamp's own glass.
export const lit = (color, power = 1) => Object.assign(new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power) }), { toneMapped: true });
export { std };
