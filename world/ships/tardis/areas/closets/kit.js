// What the rooms behind the sonic doors share. Each room is built in its door's own coordinates:
// +z back toward the corridor, the leaf's hinge line at z = 0, the throat from there to z = -FRONT,
// and the room running off along -z to z = -deep, x from -half to half, the floor at y = 0. A room
// may begin further in than the throat's end (ctx.front, a passage LOBBY either side of its middle
// leading there from it) and stand to one side of its door (ctx.shift: x from shift - half to shift + half).
// Nothing outside lights them, so each brings its own light: light() works out up to six lamps on
// a material as it is drawn, with the shade that gathers in the room's corners, and costs no lamp.
import { THREE, std, basic, canvasTex } from '../../../../../storyboard/rig.js';
import { heap, hash } from '../../kit.js';
import { LOBBY } from '../../plan.js';

export const FRONT = 0.5;                             // where the throat ends and the room begins
export const FLOOR_UP = 0.004;                        // the floor stands just clear of the corridor's, which runs under the throat
export const scatter = hash;

const LAMPS = 6;
const VERTEX = `#include <project_vertex>
{
  vec4 spot = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    spot = instanceMatrix * spot;
  #endif
  vInRoom = (toRoom * modelMatrix * spot).xyz;
}`;
const FRAGMENT = `{
  vec3 n = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));
  vec3 eye = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);
  float sharp = clamp(1.0 - roughnessFactor, 0.0, 1.0);
  float power = exp2(2.0 + 8.0 * sharp);
  vec3 body = diffuseColor.rgb * (1.0 - 0.75 * metalnessFactor);
  vec3 gloss = mix(vec3(0.05), diffuseColor.rgb, metalnessFactor);
  // Shade in the corners: near each wall, the floor and the ceiling, where the face does not lie in it.
  vec3 low = vInRoom - roomLow;
  vec3 high = roomHigh - vInRoom;
  vec3 shut = 1.0 - 0.42 * (exp(-max(low, 0.0) / 0.22) * (1.0 - abs(n)) + exp(-max(high, 0.0) / 0.22) * (1.0 - abs(n)));
  float shade = shut.x * shut.y * shut.z;
  vec3 got = mix(bounce, sky, 0.5 + 0.5 * n.y) * shade * body;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 way = lampAt[i] - vInRoom;
    float d = length(way);
    way /= max(d, 1e-3);
    float fall = 1.0 / (1.0 + pow(d / max(lampReach[i], 1e-3), 2.0) * 3.0);
    float on = max(dot(n, way), 0.0);
    float wrap = max((dot(n, way) + 0.35) / 1.35, 0.0);
    vec3 mid = normalize(way + eye);
    float glint = pow(max(dot(n, mid), 0.0), power) * (0.1 + 1.6 * sharp * sharp) * step(0.001, on);
    got += lampTint[i] * fall * shade * (body * mix(wrap, on, 0.6) + gloss * glint);
  }
  // Polished things catch the room itself: brighter above, the lamps' own colour, more at a grazing look.
  vec3 back = reflect(-eye, n);
  float edge = pow(1.0 - max(dot(n, eye), 0.0), 4.0);
  got += mix(bounce, sky * 1.4 + lampTint[0] * 0.25, smoothstep(-0.4, 0.9, back.y)) * gloss * (sharp * sharp) * (0.35 + 0.9 * edge) * mix(1.0, 2.2, metalnessFactor);
  outgoingLight += got;
}
#include <opaque_fragment>`;

// The light of one room: `lamps` up to six of { at: [x, y, z] in the room, color, power, reach in
// metres }, `sky` and `bounce` the soft light from above and off the floor. Returns light(material),
// which lays it on a MeshStandardMaterial and hands the material back. `lamps` on it are the lamps'
// own colours ([k].copy(...) to change one as the room moves), so a lamp can flicker or turn on.
// `low` and `high` are the corners of the space whose corners the shade gathers in, the room's own unless given (a hall below its door).
export function lighting(ctx, { lamps = [], sky = '#6A6258', bounce = '#2A2420', low = [ctx.shift - ctx.half, 0, -ctx.deep], high = [ctx.shift + ctx.half, ctx.tall, -FRONT] } = {}) {
  const at = Array.from({ length: LAMPS }, (_, k) => new THREE.Vector3(...(lamps[k]?.at ?? [0, -99, 0])));
  const tints = Array.from({ length: LAMPS }, (_, k) => new THREE.Color(lamps[k]?.color ?? '#000000').multiplyScalar(lamps[k]?.power ?? (lamps[k] ? 1 : 0)));
  const shared = {
    toRoom: { value: ctx.toRoom },
    roomLow: { value: new THREE.Vector3(...low) },
    roomHigh: { value: new THREE.Vector3(...high) },
    lampAt: { value: at },
    lampTint: { value: tints },
    lampReach: { value: Array.from({ length: LAMPS }, (_, k) => lamps[k]?.reach ?? 1) },
    sky: { value: new THREE.Color(sky) },
    bounce: { value: new THREE.Color(bounce) },
  };
  const light = (material) => {
    const was = material.onBeforeCompile;
    const key = material.customProgramCacheKey?.() ?? '';
    material.onBeforeCompile = (shader, renderer) => {
      was?.call(material, shader, renderer);
      Object.assign(shader.uniforms, shared);
      shader.vertexShader = 'uniform mat4 toRoom;\nvarying vec3 vInRoom;\n' + shader.vertexShader.replace('#include <project_vertex>', VERTEX);
      shader.fragmentShader = `uniform mat4 toRoom;\nuniform vec3 roomLow;\nuniform vec3 roomHigh;\nuniform vec3 lampAt[${LAMPS}];\nuniform vec3 lampTint[${LAMPS}];\nuniform float lampReach[${LAMPS}];\nuniform vec3 sky;\nuniform vec3 bounce;\nvarying vec3 vInRoom;\n` + shader.fragmentShader
        // None of the ship's own lamps: those of the corridor outside reach through the wall of a large room.
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0);')
        .replace('#include <opaque_fragment>', FRAGMENT);
    };
    material.customProgramCacheKey = () => 'tardis-closet-lit ' + key;
    return material;
  };
  light.lamps = tints;
  light.sky = shared.sky.value;
  return light;
}

// A picture tiled every `per` metres on geometry whose uv runs in metres (panel, slab below).
export function tiling(texture, per = 1, up = per) {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / per, 1 / up);
  return texture;
}

// A flat face w by h, its uv in metres from its lower left corner.
export function panel(w, h) {
  const face = new THREE.PlaneGeometry(w, h);
  const uv = face.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * w, uv.getY(i) * h);
  return face;
}

// The room's shell: the throat, floor, ceiling, side walls, back wall and the wall the door is in,
// each in its own material (uv in metres), any of them left out where given null. The throat takes
// the front wall's material, or `throat`.
export function shell(ctx, { floor, ceiling, sides, back = sides, front = sides, throat = front, lobby = front }) {
  const { room, c, half, deep, tall, front: from, shift } = ctx;
  const long = deep - from;
  const mid = -(from + deep) / 2;
  const w = c.w;
  const t = c.t;
  const pile = heap(room);
  // The floor, walls and head of a way in, w wide, from z0 to z1.
  const passage = (material, wide, high, z0, z1) => {
    const run = z0 - z1, z = (z0 + z1) / 2;
    if (material) {
      pile.put(material, panel(run, high).rotateY(Math.PI / 2), [-wide / 2, high / 2, z]);
      pile.put(material, panel(run, high).rotateY(-Math.PI / 2), [wide / 2, high / 2, z]);
      pile.put(material, panel(wide, run).rotateX(Math.PI / 2), [0, high, z]);
    }
    if (floor) pile.put(floor, panel(wide, run).rotateX(-Math.PI / 2), [0, FLOOR_UP, z]);
  };
  // The face at z, looking in, from x0 to x1 and `high`, with a way w by h through it at x = 0.
  const pierced = (material, x0, x1, high, wide, h, z) => {
    if (-wide / 2 - x0 > 1e-3) pile.put(material, panel(-wide / 2 - x0, high).rotateY(Math.PI), [(x0 - wide / 2) / 2, high / 2, z]);
    if (x1 - wide / 2 > 1e-3) pile.put(material, panel(x1 - wide / 2, high).rotateY(Math.PI), [(x1 + wide / 2) / 2, high / 2, z]);
    if (high - h > 1e-3) pile.put(material, panel(wide, high - h).rotateY(Math.PI), [0, (high + h) / 2, z]);
  };
  passage(throat, w, t, 0, -FRONT);
  const way = from > FRONT ? [2 * LOBBY, Math.min(tall, c.lobby ?? 2.7)] : [w, t];
  if (from > FRONT) {
    passage(lobby, way[0], way[1], -FRONT, -from);
    if (lobby) pierced(lobby, -LOBBY, LOBBY, way[1], w, t, -FRONT);
  }
  if (floor) pile.put(floor, panel(half * 2, long).rotateX(-Math.PI / 2), [shift, FLOOR_UP, mid]);
  if (ceiling) pile.put(ceiling, panel(half * 2, long).rotateX(Math.PI / 2), [shift, tall, mid]);
  if (sides) for (const s of [-1, 1]) pile.put(sides, panel(long, tall).rotateY((-s * Math.PI) / 2), [shift + s * half, tall / 2, mid]);
  if (back) pile.put(back, panel(half * 2, tall), [shift, tall / 2, -deep]);
  if (front) pierced(front, shift - half, shift + half, tall, way[0], way[1], -from);
  pile.done();
}

// A moulding run round the room's walls at height y, `high` by `proud`, broken at the doorway when it
// stands lower than the way in's head.
export function moulding(ctx, pile, material, y, high, proud) {
  const { c, half, deep, tall, front: from, shift } = ctx;
  const long = deep - from;
  const mid = -(from + deep) / 2;
  const [wide, head] = from > FRONT ? [2 * LOBBY, Math.min(tall, c.lobby ?? 2.7)] : [c.w, c.t];
  const bar = (at, size) => pile.put(material, new THREE.BoxGeometry(...size), at);
  for (const s of [-1, 1]) bar([shift + s * (half - proud / 2), y, mid], [proud, high, long]);
  bar([shift, y, -deep + proud / 2], [half * 2, high, proud]);
  if (y - high / 2 < head && tall > head) {
    for (const [x0, x1] of [[shift - half, -wide / 2], [wide / 2, shift + half]]) if (x1 - x0 > 1e-3) bar([(x0 + x1) / 2, y, -from - proud / 2], [x1 - x0, high, proud]);
  } else bar([shift, y, -from - proud / 2], [half * 2, high, proud]);
}

// The soft dark under a thing that stands on the floor, or against a wall: w by d about (x, z).
let blot = null;
export function shadows(parent) {
  blot ??= basic('#FFFFFF', { opacity: 1, depthWrite: false });
  if (!blot.map) {
    blot.map = canvasTex(64, 64, (pen, w, h) => {
      const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(6,4,2,0.78)');
      g.addColorStop(0.45, 'rgba(6,4,2,0.5)');
      g.addColorStop(1, 'rgba(6,4,2,0)');
      pen.clearRect(0, 0, w, h);
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    });
    blot.polygonOffset = true;
    blot.polygonOffsetFactor = -1;
    blot.polygonOffsetUnits = -1;
  }
  const pile = heap(parent);
  const mine = blot.clone();                           // the room's own: the laundry's steam is worked into its materials
  return {
    put: (x, z, w, d, turn = 0) => pile.put(mine, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, FLOOR_UP + 0.004, z], [0, turn, 0]),
    done: () => pile.done(),
  };
}

// A window onto somewhere far off: a flat face w by h whose picture stands `beyond` metres behind it
// and is `size` [w, h] metres across there, so it slides past the frame as one walks, as a real view
// does. `tint` can be changed as the room moves. Put it in the scene as it is, turned as a plane is.
export function vista(w, h, map, { beyond = 6, size = [w * 3, h * 3], at = [0, 0], tint = '#FFFFFF' } = {}) {
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, beyond: { value: beyond }, size: { value: new THREE.Vector2(...size) }, at: { value: new THREE.Vector2(...at) }, tint: { value: new THREE.Color(tint) } },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float beyond; uniform vec2 size; uniform vec2 at; uniform vec3 tint; varying vec3 vAt; varying vec3 vEye;
      void main() {
        vec3 way = vAt - vEye;
        vec2 hit = vAt.xy + way.xy * (beyond / max(-way.z, 1e-3));
        vec2 uv = clamp((hit - at) / size + 0.5, 0.002, 0.998);
        gl_FragColor = vec4(texture2D(map, uv).rgb * tint, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.name = 'vista';
  return mesh;
}

export { THREE, std, basic, canvasTex, heap };
