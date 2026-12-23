// The corridors' surfaces as Blender bakes them (hall.py beside this file), and the light that finds
// their relief. The corridors are lit mostly by their own glow (corridors.js), which no normal map
// can shade; so here the glow is worked out as light: from the lamp that hangs nearest, whose way
// each vertex carries (`lamp`), and from the room round it, over the baked slopes and hollows. The
// board and the copper sheet are followed into as well: the eye's ray down to where it meets the
// baked height, so a dish shows its near lip and its far side as it is walked past, and the lamp's
// ray back out of it, so its shadow falls on the side the lamp stands. None of it at the lowest
// graphics level, nor under node, where there is nothing to load a map with.
import { THREE } from '../../../../../storyboard/rig.js';
import { cheaperLamps } from '../../../../../storyboard/shipkit.js';
import { plain } from '../../worn.js';

export const bare = plain || new URL(import.meta.url).protocol === 'file:';

// How many steps the eye's ray takes into the relief, and the lamp's out of it, by graphics level.
const STEPS = (() => {
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('graphics');
  const level = asked ?? globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content;
  return { high: [14, 6], ultra: [22, 8] }[level] ?? [9, 4];
})();

// Each surface: its metres from the relief's lowest to its highest (0: only its slopes), how strongly
// its slopes show, and its light: what comes from all round, what comes from the lamp, how much it
// shines, and how strongly the glow lights it. `panels` gives each board its own tone; `falls` lays the
// hanging lamps' pools of light on the floor, as strong as corridors.js sets hallPool.
const SKINS = {
  board: { deep: 0.117, bump: 1, light: [0.42, 1.25, 0.07, 0.36], panels: true },
  frame: { deep: 0, bump: 1, light: [0.5, 1.0, 0.08, 0.36] },
  bone: { deep: 0, bump: 1, light: [0.3, 1.25, 0.08, 0.36] },
  floor: { deep: 0, bump: 1, falls: true, light: [0.8, 0.35, 0.02, 0.22] },
  door: { deep: 0, bump: 1, light: [0.6, 1.2, 0.14, 0.34] },
  copper: { deep: 0.046, bump: 1, light: [0.5, 1.0, 0.25, 0.3] },
};

const loaded = {};
function map(name, srgb = false) {
  if (loaded[name]) return loaded[name];
  const tex = new THREE.TextureLoader().load(new URL(`./${name}.jpg`, import.meta.url).href);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  loaded[name] = tex;
  return tex;
}

const PARS = `
uniform sampler2D hallNormal;
uniform sampler2D hallShade;
uniform vec4 hallLight;
uniform vec3 hallTone;
varying vec3 vLamp;
vec2 hallAt;
vec2 hallDx;
vec2 hallDy;
vec3 hallGu;
vec3 hallGv;
vec3 hallInk;
float hallOpen;
float hallDim;
float hallDown = 0.0;
#ifdef HALL_DEEP
uniform sampler2D hallHeight;
float hallUnder(vec2 at) { return (1.0 - textureGrad(hallHeight, at, hallDx, hallDy).r) * HALL_DEEP; }
#endif
#ifdef HALL_FALLS
uniform vec4 hallPool;                              // its colour, and whether a crossing's own lamp throws one
#endif
#ifdef HALL_PANELS
float hallHash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
#endif`;

// Where on the surface the eye's ray lands, and its colour there. hallGu and hallGv are how the
// texture's u and v run over the face, per metre, as the eye sees it.
const COLOUR = `
hallAt = vMapUv;
hallDx = dFdx(vMapUv);
hallDy = dFdy(vMapUv);
vec3 hallQ0 = dFdx(-vViewPosition);
vec3 hallQ1 = dFdy(-vViewPosition);
vec3 hallFace = cross(hallQ0, hallQ1);
hallFace /= max(length(hallFace), 1e-12);
vec3 hallP1 = cross(hallQ1, hallFace);
vec3 hallP0 = cross(hallFace, hallQ0);
float hallDet = max(dot(hallQ0, hallP1), 1e-12);
hallGu = (hallP1 * hallDx.x + hallP0 * hallDy.x) / hallDet;
hallGv = (hallP1 * hallDx.y + hallP0 * hallDy.y) / hallDet;
#ifdef HALL_DEEP
{
  vec3 v = normalize(vViewPosition);
  vec2 run = -vec2(dot(v, hallGu), dot(v, hallGv)) / max(dot(v, hallFace), 0.14) * smoothstep(18.0, 11.0, length(vViewPosition));
  float over = 0.0;
  float down = HALL_DEEP;
  for (int i = 1; i <= HALL_STEPS; i++) {
    float t = float(i) / float(HALL_STEPS);
    float d = HALL_DEEP * t * sqrt(t) * mix(1.0, sqrt(t), 0.6);
    if (hallUnder(vMapUv + run * d) <= d) { down = d; break; }
    over = d;
  }
  for (int i = 0; i < 5; i++) {
    float d = 0.5 * (over + down);
    if (hallUnder(vMapUv + run * d) <= d) down = d; else over = d;
  }
  hallDown = down;
  hallAt = vMapUv + run * down;
}
#endif
hallInk = textureGrad(map, hallAt, hallDx, hallDy).rgb;
#ifdef HALL_PANELS
hallInk *= 0.9 + 0.2 * hallHash(floor(vec2(hallAt.x * 2.0, hallAt.y)));
#endif
hallInk *= hallTone;
diffuseColor.rgb *= hallInk;`;

const NORMAL = `
vec3 hallN = textureGrad(hallNormal, hallAt, hallDx, hallDy).xyz * 2.0 - 1.0;
hallN.xy *= HALL_BUMP;
vec3 hallT = hallGu - normal * dot(normal, hallGu);
vec3 hallB = hallGv - normal * dot(normal, hallGv);
vec3 hallBent = hallT * (hallN.x / max(length(hallT), 1e-6)) + hallB * (hallN.y / max(length(hallB), 1e-6)) + normal * hallN.z;
if (dot(hallBent, hallBent) > 1e-4 && dot(hallBent, hallBent) < 10.0) normal = normalize(hallBent);`;

// The glow as light. hallDim is the relief's own shade, hallOpen how much of the lamp a point sees.
const LIGHT = `
hallDim = textureGrad(hallShade, hallAt, hallDx, hallDy).r;
hallDim *= hallDim;
#ifdef HALL_DEEP
hallDim *= mix(1.0, 0.42, smoothstep(0.2, 0.9, hallDown / HALL_DEEP));
#endif
vec3 hallL = normalize(vLamp);
float hallFar = length(vLamp);
hallOpen = 1.0;
#ifdef HALL_DEEP
{
  vec2 run = vec2(dot(hallL, hallGu), dot(hallL, hallGv)) / max(dot(hallL, hallFace), 0.22);
  for (int i = 1; i <= HALL_RISE; i++) {
    float f = (float(i) - 0.5) / float(HALL_RISE);
    float gap = hallDown * (1.0 - f) - hallUnder(hallAt + run * hallDown * f);
    hallOpen = min(hallOpen, 1.0 - clamp(gap / (0.004 + 0.03 * f), 0.0, 1.0));
  }
}
#endif
vec3 hallUp = viewMatrix[1].xyz;
float hallKey = max(dot(normal, hallL), 0.0) * hallOpen / (1.0 + 0.035 * hallFar * hallFar);
float hallGlint = pow(max(dot(normal, normalize(hallL + normalize(vViewPosition))), 0.0), 28.0) * hallOpen / (1.0 + 0.035 * hallFar * hallFar);
vec3 hallLit = hallInk * (hallLight.x * (0.9 - 0.24 * dot(normal, hallUp)) * hallDim + hallLight.y * hallKey * mix(0.72, 1.0, hallDim)) + hallLight.z * hallGlint * hallDim;
totalEmissiveRadiance *= hallLit * hallLight.w;
#ifdef HALL_FALLS
vec3 hallOff = vLamp - hallUp * dot(vLamp, hallUp);
float hallWide = vSeam.z > 50.0 ? 1.5 : 0.62;
totalEmissiveRadiance += hallInk * hallPool.rgb * exp(-dot(hallOff, hallOff) / (hallWide * hallWide)) * (vSeam.z > 150.0 ? 0.0 : vSeam.z > 50.0 ? hallPool.w : smoothstep(10.0, 11.3, vSeam.z));
#endif
if (!(dot(totalEmissiveRadiance, vec3(1.0)) < 1e4)) totalEmissiveRadiance = vec3(0.0);`;

// The rooms' real lamps, kept out of the same hollows.
const LAMPS = `
#include <aomap_fragment>
reflectedLight.directDiffuse *= hallDim * mix(0.45, 1.0, hallOpen);
reflectedLight.directSpecular *= hallDim * mix(0.3, 1.0, hallOpen);
reflectedLight.indirectDiffuse *= hallDim;`;

// The floor's own maps, for the sheen corridors.js lays over it.
export const floorMaps = () => (bare ? null : { color: map('floor-color', true), normal: map('floor-normal') });

// A standard material given one of the surfaces: its maps, and the shader's lines, to be compiled by
// corridors.js glowing() along with the glow. `light` in place of the surface's own;
// `userData.skin.hallTone` is what its colour is multiplied by, each corridor's its own.
export function skinned(material, name, light = null) {
  if (bare) return material;
  const skin = SKINS[name];
  material.map = map(`${name}-color`, true);
  material.flatShading = false;
  material.emissive.set('#FFFFFF');
  material.emissiveIntensity = 1;
  material.defines = { ...material.defines, HALL_BUMP: skin.bump.toFixed(2) };
  const uniforms = { hallNormal: { value: map(`${name}-normal`) }, hallShade: { value: map(`${name}-shade`) }, hallLight: { value: new THREE.Vector4(...(light ?? skin.light)) }, hallTone: { value: new THREE.Vector3(1, 1, 1) } };
  if (skin.deep) {
    material.defines.HALL_DEEP = skin.deep.toFixed(4);
    material.defines.HALL_STEPS = STEPS[0];
    material.defines.HALL_RISE = STEPS[1];
    uniforms.hallHeight = { value: map(`${name}-height`) };
  }
  if (skin.panels) material.defines.HALL_PANELS = '';
  if (skin.falls) {
    material.defines.HALL_FALLS = '';
    uniforms.hallPool = { value: new THREE.Vector4() };
  }
  cheaperLamps(material);
  material.userData.skin = uniforms;
  return material;
}

// The surface's lines, put into three's standard shader.
export function laySkin(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 lamp;\nvarying vec3 vLamp;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvLamp = mat3(viewMatrix) * mat3(modelMatrix) * lamp;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>${PARS}`)
    .replace('#include <map_fragment>', COLOUR)
    .replace('#include <normal_fragment_maps>', NORMAL)
    .replace('#include <aomap_fragment>', LAMPS)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${LIGHT}`);
}
