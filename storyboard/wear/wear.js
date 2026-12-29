// Wear on the cockpit's painted metal: grime, chipped paint and scratches, the relief they leave,
// and the dim light that fills the room between its lamps. Each material handed to wear() is drawn
// through three's own standard shader with a few lines added: two maps of one metre of worn
// paint (maps/wear.py makes them) are laid on each face from the side it most nearly faces, at a
// scale and strength the material gives, so no part needs uvs of its own and the wear runs on
// across every part at one size. The fill is light from no lamp: a cool sky above, a dark floor
// below and the glass ahead, dimmed in the grime, so what the lamps do not reach is dark but not
// black. The Falcon's rooms wore it first; any ship's rooms may (through storyboard/shipkit.js).
// A ship names itself (`ship`) to keep a fill of its own (palette, fill) and programs of its own;
// unnamed, a material is the Falcon's, as it always was.
//
// A material may also take a photographed set (`set`, SETS below): the colour, relief and roughness
// of real leather, brushed metal and the like, laid on by the same projection at a size of its own.
//
// Where there is no page to load maps in (Node, for the tests and the checks, even with a stand-in
// window or document), wear() leaves the material as it is; at the lowest graphics level
// (graphics.js) it leaves the wear off, keeps the fill and works the lamps out the cheaper way (cheaperLamps),
// which every standard material of the rooms takes as well.
import { THREE } from '../rig.js';

// The page's graphics level, read as graphics.js reads it (a ship may not import that file): the
// query's, else the one the bridge wrote into the page's meta tag. Only 'low' matters here.
export const LEVEL = (() => {
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('graphics');
  const levels = ['low', 'medium', 'high', 'ultra'];
  if (levels.includes(asked)) return asked;
  return globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content ?? 'medium';
})();

// wear.webp's alpha holds only the top of the wear, 0.85 to 1, as 0 to 1 (maps/wear.py).
const MAPS = { wear: 'wear.webp', relief: 'wear-normal.webp' };

// The photographed sets (sets/, listed with their sources in sets/SOURCES.md), each with the mean of
// its colour, in linear light, and of its roughness: a set is laid on as how far it strays from its
// mean, so the paint a material was given holds and the set adds only its grain.
const SETS = {
  leather: { mean: [0.125, 0.0399, 0.0217], rough: 0.397 },
  plastic: { mean: [0.8543, 0.8206, 0.813], rough: 0.401 },
  metal: { mean: [0.2888, 0.2995, 0.3154], rough: 0.47 },
  veneer: { mean: [0.7705, 0.6602, 0.4809], rough: 0.768 },
  carpet: { mean: [0.0455, 0.0552, 0.0778], rough: 0.88 },
  plate: { mean: [0.1483, 0.1533, 0.1659], rough: 0.469 },
  suede: { mean: [0.0063, 0.1151, 0.1495], rough: 0.715 },
  rubber: { mean: [0.014, 0.0155, 0.0188], rough: 0.75 },
  painted: { mean: [0.056, 0.1599, 0.0899], rough: 0.451 },
  rust: { mean: [0.2417, 0.0698, 0.02], rough: 0.803 },
  steel: { mean: [0.1161, 0.1219, 0.1204], rough: 0.366 },
  panels: { mean: [0.106, 0.0902, 0.0849], rough: 0.565 },
  ribbed: { mean: [0.322, 0.3312, 0.3421], rough: 0.407 },
  canvas: { mean: [0.1118, 0.1116, 0.1118], rough: 0.729 },
  planks: { mean: [0.1369, 0.0648, 0.0198], rough: 0.284 },
  concrete: { mean: [0.4824, 0.4824, 0.4824], rough: 0.516 },
  tile: { mean: [0.9483, 0.9452, 0.9446], rough: 0.053 },
  marble: { mean: [0.4203, 0.4269, 0.4736], rough: 0.066 },
  foil: { mean: [0.855, 0.6927, 0.3006], rough: 0.05 },
  walkway: { mean: [0.2216, 0.1046, 0.0569], rough: 0.551 },
  grit: { mean: [0.1954, 0.1954, 0.1954], rough: 0.525 },
};
const SET_FILES = { wearSetColor: 'color.webp', wearSetNormal: 'normal.webp', wearSetRough: 'rough.webp' };

// The fill's three lights, in linear colour and strength, and what idle sets them to: the Falcon's,
// and any other ship's as it gives them (palette).
export const FILL = {
  sky: new THREE.Color('#2E3A4C').multiplyScalar(0.55),
  ground: new THREE.Color('#2A221A').multiplyScalar(0.4),
  ahead: new THREE.Color('#9DB4D6').multiplyScalar(0.55),
};
const FILLS = { falcon: FILL };

// A ship's own fill: `sky`, `ground` and `ahead` as linear colours with their strength in them.
// Given before its rooms are worn; a ship that gives none takes the Falcon's.
export function palette(ship, { sky = FILL.sky, ground = FILL.ground, ahead = FILL.ahead } = {}) {
  FILLS[ship] = { sky: sky.clone(), ground: ground.clone(), ahead: ahead.clone() };
  const set = ships[ship];
  if (set) {
    set.fillSky.value.copy(FILLS[ship].sky);
    set.fillGround.value.copy(FILLS[ship].ground);
    set.fillAhead.value.copy(FILLS[ship].ahead);
  }
  return FILLS[ship];
}

// The maps, loaded once for every ship, and each ship's fill.
let shared = null;
const ships = {};
function uniforms(ship = 'falcon') {
  if (ships[ship]) return ships[ship];
  const own = FILLS[ship] ?? FILL;
  ships[ship] = {
    ...(LEVEL === 'low' ? {} : maps()),
    fillSky: { value: own.sky.clone() },
    fillGround: { value: own.ground.clone() },
    fillAhead: { value: own.ahead.clone() },
  };
  return ships[ship];
}
function maps() {
  if (shared) return shared;
  const on = { value: 0 };
  const loader = new THREE.TextureLoader();
  let left = Object.keys(MAPS).length;
  const map = (file) => {
    const texture = loader.load(new URL(`./maps/${file}`, import.meta.url).href, () => {
      left -= 1;
      if (!left) on.value = 1;
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = THREE.NoColorSpace;
    texture.anisotropy = 8;
    return { value: texture };
  };
  shared = {
    wearOn: on,
    wearMap: map(MAPS.wear),
    wearNormalMap: map(MAPS.relief),
  };
  return shared;
}

// A set's maps, loaded once however many materials take it, and only when one does.
const laid = {};
function setMaps(name) {
  if (laid[name]) return laid[name];
  if (!SETS[name]) throw new Error(`wear: no set called ${name}`);
  const { mean, rough } = SETS[name];
  const set = { wearSetOn: { value: 0 }, wearSetMean: { value: new THREE.Vector4(...mean, rough) } };
  const loader = new THREE.TextureLoader();
  let left = Object.keys(SET_FILES).length;
  for (const [uniform, file] of Object.entries(SET_FILES)) {
    const texture = loader.load(new URL(`./sets/${name}/${file}`, import.meta.url).href, () => {
      left -= 1;
      if (!left) set.wearSetOn.value = 1;
    });
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.colorSpace = uniform === 'wearSetColor' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    texture.anisotropy = 8;
    set[uniform] = { value: texture };
  }
  laid[name] = set;
  return set;
}

// The fill as it is now: `power` 0 to 1 (a thump puts it out), `sky` the jump's light and
// `amount` how much of it comes in; `ship` whose fill.
export function fill(power, sky = null, amount = 0, ship = 'falcon') {
  const set = ships[ship];
  if (!set) return;
  const own = FILLS[ship] ?? FILL;
  set.fillSky.value.copy(own.sky).multiplyScalar(power);
  set.fillGround.value.copy(own.ground).multiplyScalar(power);
  set.fillAhead.value.copy(own.ahead);
  if (sky && amount > 0) set.fillAhead.value.lerp(sky, amount).multiplyScalar(1 + 2 * amount);
}

const VERTEX_PARS = `
varying vec3 vWearAt;
varying vec3 vWearN;
#ifdef WEAR_AO
uniform mat4 wearAoFrame;
uniform vec4 wearAoBox;
uniform vec3 wearAoExtent;
varying vec3 vWearAoAt;
varying vec3 vWearAoN;
varying float vWearAoSide;
#endif
#ifdef WEAR_PROBE
uniform mat4 wearProbeFrame;
varying vec3 vWearProbeAt;
#endif`;

const VERTEX = `
vWearAt = transformed;
vWearN = objectNormal;
#ifdef WEAR_AO
// Where the point lies in the room's shade (shade.js), and the way off its surface, both as the
// shade's texture is laid out.
vec4 wearAoW = vec4( transformed, 1.0 );
vec3 wearAoWN = objectNormal;
#ifdef USE_INSTANCING
wearAoW = instanceMatrix * wearAoW;
wearAoWN = mat3( instanceMatrix ) * wearAoWN;
#endif
wearAoW = modelMatrix * wearAoW;
wearAoWN = mat3( modelMatrix ) * wearAoWN;
// Which side of the face the eye is on: a face is flat, so this runs true across it, and the shade
// is read on the side that is seen whichever way the face's normal was laid.
vWearAoSide = dot( wearAoWN, cameraPosition - wearAoW.xyz );
vWearAoAt = ( ( wearAoFrame * wearAoW ).xyz - wearAoBox.xyz ) / wearAoExtent;
vWearAoN = normalize( mat3( wearAoFrame ) * wearAoWN ) / wearAoExtent;
#endif
#ifdef WEAR_PROBE
// Where the point lies in the room's probe box (probe.js), in the zone's metres.
vec4 wearProbeW = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
wearProbeW = instanceMatrix * wearProbeW;
#endif
vWearProbeAt = ( wearProbeFrame * modelMatrix * wearProbeW ).xyz;
#endif`;

const FRAGMENT_PARS = `
uniform sampler2D wearMap;
uniform sampler2D wearNormalMap;
uniform float wearOn;
uniform vec4 wearTune;
uniform vec4 wearFinish;
uniform vec3 wearBare;
uniform vec3 wearDirt;
uniform float wearDirtPower;
uniform vec4 wearFillTint;
uniform vec2 wearLow;
uniform vec3 fillSky;
uniform vec3 fillGround;
uniform vec3 fillAhead;
uniform mat3 normalMatrix;
varying vec3 vWearAt;
varying vec3 vWearN;
#ifdef WEAR_AO
uniform highp sampler3D wearAoMap;
uniform vec4 wearAoBox;
uniform vec2 wearAoReach;
uniform vec4 wearAoTune;
varying vec3 vWearAoAt;
varying vec3 vWearAoN;
varying float vWearAoSide;
#endif
// The object's own axes as the eye sees them, worked out here rather than passed from each vertex.
#define vWearX normalize( normalMatrix[ 0 ] )
#define vWearY normalize( normalMatrix[ 1 ] )
#define vWearZ normalize( normalMatrix[ 2 ] )`;

// wearTune: tiles a metre, grime, the share of the paint worn through, relief.
// wearFinish: how far the grime moves the roughness, the bare metal's roughness and metalness, fill.
const COLOUR = `
vec3 wearN = normalize( vWearN );
vec3 wearA = abs( wearN );
vec2 wearUv = vWearAt.xy;
vec3 wearU = vWearX;
vec3 wearV = vWearY;
if ( wearA.y > wearA.x && wearA.y > wearA.z ) {
  wearUv = vWearAt.xz;
  wearV = vWearZ;
} else if ( wearA.x > wearA.z ) {
  wearUv = vWearAt.zy;
  wearU = vWearZ;
}
wearUv *= wearTune.x;
// Red the grime, green the roughness, the alpha how worn the paint is; the grime read again at a
// quarter of the scale deepens it in broad stains.
vec4 wearT = texture2D( wearMap, wearUv );
float wearWide = texture2D( wearMap, wearUv * 0.23 + 0.37 ).r;
float wearClean = pow( wearT.r * mix( 1.0, wearWide, 0.5 ), wearDirtPower );
float wearGrime = mix( 1.0, wearClean, wearTune.y * wearOn );
diffuseColor.rgb *= mix( vec3( 1.0 ), mix( wearDirt, vec3( 1.0 ), wearClean ), wearTune.y * wearOn );
#ifdef WEAR_CHIPS
float wearBareK = wearOn * smoothstep( 1.0 - wearTune.z, 1.0 - wearTune.z + 0.008, 0.85 + 0.15 * wearT.a );
diffuseColor.rgb = mix( diffuseColor.rgb, wearBare, wearBareK );
#endif
#ifdef WEAR_LOW
diffuseColor.rgb *= 1.0 - wearLow.x * wearOn * ( 1.0 - smoothstep( 0.0, wearLow.y, vWearAt.y ) ) * mix( 0.6, 1.0, 1.0 - wearClean );
#endif`;

const ROUGH = `
roughnessFactor = clamp( roughnessFactor + ( wearT.g - 0.5 ) * wearFinish.x * wearOn, 0.08, 1.0 );
#ifdef WEAR_CHIPS
roughnessFactor = mix( roughnessFactor, wearFinish.y, wearBareK );
#endif`;

const METAL = `
#ifdef WEAR_CHIPS
metalnessFactor = mix( metalnessFactor, wearFinish.z, wearBareK );
#endif`;

const RELIEF = `
#ifdef WEAR_RELIEF
vec3 wearD = texture2D( wearNormalMap, wearUv ).xyz * 2.0 - 1.0;
normal = normalize( normal + ( wearU * wearD.x + wearV * wearD.y ) * wearTune.w * wearOn );
#endif`;

// What a material with a set adds to the lines above, and no other material's shader holds.
// wearSetTune: what takes the wear's own tiling to the set's, and the strength of its colour, relief
// and roughness. Its colour goes on under the chips, its roughness under the grime's.
const SET_PARS = `
uniform sampler2D wearSetColor;
uniform sampler2D wearSetNormal;
uniform sampler2D wearSetRough;
uniform vec4 wearSetMean;
uniform vec4 wearSetTune;
uniform float wearSetOn;`;

const SET_COLOUR = `
vec2 wearSetUv = wearUv * wearSetTune.x;
diffuseColor.rgb *= mix( vec3( 1.0 ), pow( texture2D( wearSetColor, wearSetUv ).rgb / wearSetMean.rgb, vec3( wearSetTune.y ) ), wearSetOn );`;

const SET_ROUGH = `
roughnessFactor *= mix( 1.0, pow( texture2D( wearSetRough, wearSetUv ).g / wearSetMean.a, wearSetTune.w ), wearSetOn );`;

const SET_RELIEF = `
vec3 wearSetD = texture2D( wearSetNormal, wearSetUv ).xyz * 2.0 - 1.0;
normal = normalize( normal + ( wearU * wearSetD.x + wearV * wearSetD.y ) * wearSetTune.z * wearSetOn );`;

const FILL_LIGHT = `
vec3 wearUp = viewMatrix[ 1 ].xyz;
vec3 wearAhead = viewMatrix[ 2 ].xyz;
vec3 wearCavity = mix( 1.0, wearGrime, 0.7 ) * wearFinish.w * wearFillTint.rgb;
irradiance += ( mix( fillGround, fillSky, 0.5 + 0.5 * dot( normal, wearUp ) ) + fillAhead * wearFillTint.w * max( 0.0, dot( normal, wearAhead ) ) ) * wearCavity;
vec3 wearR = reflect( - geometryViewDir, normal );
float wearGlint = max( 0.0, dot( wearR, wearAhead ) );
radiance += ( fillAhead * wearFillTint.w * wearGlint * wearGlint * wearGlint * 1.6 + fillSky * 0.6 ) * wearCavity;`;

// The room's shade (shade.js): how near the nearest surface is at two points off the face, near
// and wide, against how far off the face they are (1 where nothing is nearer than the face
// itself). Nearer darkens the fill and reflections fully and the lamps' light by wearAoTune.w; the
// wide reading counts as its square, so that a corner darkens and a pipe standing off a wall
// barely does.
// WEAR_AO_SHOW draws the shade alone, as grey, for a look at it.
const SHADE = `
#ifdef WEAR_AO
vec3 wearAoOut = vWearAoN * ( vWearAoSide < 0.0 ? - 1.0 : 1.0 );
float wearAoWide = texture( wearAoMap, vWearAoAt + wearAoOut * wearAoReach.y ).r * wearAoBox.w / wearAoReach.y;
float wearAo = 1.0;
// Nothing within the wide reading's reach means nothing within the near one's either (its reach
// lies inside the wide one's), so open faces, most of a room, take one read and not two.
if ( wearAoWide < 1.0 ) {
  float wearAoNear = texture( wearAoMap, vWearAoAt + wearAoOut * wearAoReach.x ).r * wearAoBox.w / wearAoReach.x;
  wearAoWide = 1.0 - wearAoWide;
  wearAo = clamp( 1.0 - wearAoTune.x * ( 1.0 - min( wearAoNear, 1.0 ) ) - wearAoTune.y * wearAoWide * wearAoWide, wearAoTune.z, 1.0 );
}
reflectedLight.indirectDiffuse *= wearAo;
reflectedLight.indirectSpecular *= wearAo;
float wearAoLamps = mix( 1.0, wearAo, wearAoTune.w );
reflectedLight.directDiffuse *= wearAoLamps;
reflectedLight.directSpecular *= wearAoLamps;
#endif`;

// A room's own reflections (probe.js), where it has taken them: the way a point reflects is followed
// out to the room's box, in the zone's metres, and the probe's cube read toward where it meets the
// box from the probe's point, so what is mirrored lands where it stands in the room. Three's own
// chunk otherwise, untouched.
const PROBE_LOOKUP = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\tvec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec, roughnessToMip( roughness ) );';
const PROBE = `#ifdef WEAR_PROBE
uniform mat4 wearProbeFrame;
uniform vec3 wearProbeAt;
uniform vec3 wearProbeMin;
uniform vec3 wearProbeMax;
uniform mat3 wearProbeBack;
uniform vec4 wearProbeLook;
varying vec3 vWearProbeAt;
vec3 wearProbeDir( const in vec3 way ) {
  vec3 d = normalize( mat3( wearProbeFrame ) * way );
  d = mix( d, vec3( 1e-5 ), vec3( lessThan( abs( d ), vec3( 1e-5 ) ) ) );
  vec3 wall = mix( wearProbeMin, wearProbeMax, step( 0.0, d ) );
  vec3 t = ( wall - vWearProbeAt ) / d;
  float k = max( min( min( t.x, t.y ), t.z ), 0.0 );
  return wearProbeBack * ( vWearProbeAt + d * k - wearProbeAt );
}
// The probe read for a reflected way (in the world): sharper than the surface's own roughness by
// wearProbeLook.x, drawn out along the way the eye looks over the surface by wearProbeLook.y
// radians (a wet deck's lamps run down it in streaks), and its darks pressed down by the power
// wearProbeLook.z about wearProbeLook.w, so the lamps stand out of the room they hang in.
vec4 wearProbeRead( const in vec3 viewDir, const in vec3 normal, const in vec3 way, const in float roughness ) {
  float mip = roughnessToMip( roughness * wearProbeLook.x );
  vec3 axis = cross( viewDir, normal );
  float across = length( axis );
  axis = across > 1e-4 ? transformDirectionByInverseViewMatrix( axis / across, viewMatrix ) : vec3( 0.0 );
  vec3 sum = vec3( 0.0 );
  float weights = 0.0;
  for ( int i = -3; i <= 3; i ++ ) {
    float a = float( i ) / 3.0 * wearProbeLook.y;
    float w = exp( - 2.0 * float( i * i ) / 9.0 );
    vec3 r = way * cos( a ) + cross( axis, way ) * sin( a ) + axis * dot( axis, way ) * ( 1.0 - cos( a ) );
    sum += w * textureLod( envMap, envMapRotation * wearProbeDir( r ), mip ).rgb;
    weights += w;
  }
  vec3 c = sum / weights;
  c = wearProbeLook.w * pow( c / wearProbeLook.w, vec3( wearProbeLook.z ) );
  return vec4( c, 1.0 );
}
${(() => {
  const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
  if (!chunk.includes(PROBE_LOOKUP)) return '#include <envmap_physical_pars_fragment>';
  return chunk.replace(PROBE_LOOKUP, 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );\n\t\t\tvec4 envMapColor = wearProbeRead( viewDir, normal, reflectVec, roughness );');
})()}
#else
#include <envmap_physical_pars_fragment>
#endif`;

const SHADE_SHOW = `
#if defined( WEAR_AO ) && defined( WEAR_AO_SHOW )
gl_FragColor = vec4( vec3( wearAo ), 1.0 );
#endif`;

// three's lights as its own chunk draws them, the same light to the last bit, but cheaper: the
// lamps of the cabin's pool past the first four are drawn in two groups, each passed over whole
// when every lamp in it is out (a colour of nought, as the pool's spare lamps are), and a lamp is
// worked out on a point only where it reaches it (its light there not nought). The pool always
// holds ten lamps, most rooms light fewer, and most points lie past the reach of most lamps, yet
// three works out every lamp on every point. A test for each lamp being out cost more than it
// saved where all ten are lit; two do not. Three's own chunk where its lamps cast shadows, or
// where the chunk is no longer as written for.
const POINT_LIGHTS = /#if \( NUM_POINT_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\n#endif\n/;
function lightsBegin(count, shadows) {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  if (shadows > 0 || count === 0 || chunk.match(new RegExp(POINT_LIGHTS, 'g'))?.length !== 1) return null;
  const lamp = (i) => `\tpointLight = pointLights[ ${i} ];\n\tgetPointLightInfo( pointLight, geometryPosition, directLight );\n\tif ( directLight.visible ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n`;
  const groups = [[0, 4], [4, 7], [7, count]].map(([a, b]) => [a, Math.min(b, count)]).filter(([a, b]) => b > a);
  const drawn = groups.map(([a, b], g) => {
    const lamps = Array.from({ length: b - a }, (_, k) => lamp(a + k)).join('');
    if (g === 0) return lamps;
    const lit = Array.from({ length: b - a }, (_, k) => `pointLights[ ${a + k} ].color`).join(' + ');
    return `if ( dot( ${lit}, vec3( 1.0 ) ) > 0.0 ) {\n${lamps}}\n`;
  }).join('');
  return chunk.replace(POINT_LIGHTS, `#if defined( RE_Direct )\nPointLight pointLight;\n${drawn}#endif\n`);
}

// Three's standard shader with its lamps worked out as wear's are (lightsBegin), the same light
// to the last bit, for each standard material in `roots` (a material, or a group whose meshes'
// materials are taken) that is neither worn nor patched already. Returns its first argument.
export function cheaperLamps(...roots) {
  if (typeof globalThis.document?.createElementNS !== 'function') return roots[0];
  const patch = (m) => {
    if (!m?.isMeshStandardMaterial || m.userData.wear || m.userData.lamps) return;
    if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return;
    m.userData.lamps = true;
    m.onBeforeCompile = (shader) => {
      const lights = lightsBegin(shader.numPointLights, shader.numPointLightShadows);
      if (lights) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lights);
    };
    m.customProgramCacheKey = () => 'falcon-lamps';
  };
  for (const root of roots) {
    if (root?.isMaterial) patch(root);
    else root?.traverse?.((o) => [].concat(o.material ?? []).forEach(patch));
  }
  return roots[0];
}

const after = (text, chunk, add) => {
  const line = `#include <${chunk}>`;
  if (!text.includes(line)) throw new Error(`wear: no ${chunk} in the shader`);
  return text.replace(line, `${line}\n${add}`);
};
const before = (text, chunk, add) => {
  const line = `#include <${chunk}>`;
  if (!text.includes(line)) throw new Error(`wear: no ${chunk} in the shader`);
  return text.replace(line, `${add}\n${line}`);
};

// What the cockpit's metal mirrors: its own surroundings, not the hall's. A dark warm room, the
// canopy's cool glow ahead and above with the hangar's bright floor in it, the side windows, and
// the warm working lamps low at either side. Room coordinates: the nose toward +z, up +y.
const around = {};

// What a ship's metal mirrors in its rooms, under a name of its own for wear's `room`: an
// equirectangular texture, or a function that makes one when it is first asked for.
export function surroundings(name, texture) {
  around[name] = texture;
}

function surround(room = 'cockpit') {
  if (typeof around[room] === 'function') around[room] = around[room]();
  if (around[room]) return around[room];
  if (room === 'room') return (around.room = roomLight());
  const [w, h] = [256, 128];
  const data = new Uint16Array(w * h * 4);
  const spot = (d, x, y, z, width) => Math.exp(-((d[0] - x) ** 2 + (d[1] - y) ** 2 + (d[2] - z) ** 2) / width);
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
      const d = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
      const glass = Math.max(0, Math.min(1, (d[2] + 0.15) / 0.5)) * Math.max(0, Math.min(1, (d[1] + 0.05) / 0.25));
      const side = Math.max(0, Math.abs(d[0]) - 0.55) * Math.max(0, d[1] - 0.2) * 1.6;
      const floor = glass * Math.exp(-(((d[1] - 0.02) / 0.06) ** 2));
      const warm = spot(d, 0.75, -0.25, 0.6, 0.03) + spot(d, -0.75, -0.25, 0.6, 0.03) + 0.5 * spot(d, 0, 1, -0.3, 0.08);
      const rgb = [0.025 + 0.28 * glass + 0.12 * side + 0.9 * floor + 2.2 * warm * 1.0,
        0.022 + 0.34 * glass + 0.14 * side + 0.95 * floor + 2.2 * warm * 0.72,
        0.02 + 0.45 * glass + 0.18 * side + 1.0 * floor + 2.2 * warm * 0.45];
      rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat(v); });
      data[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  around.cockpit = environment(data, w, h);
  return around.cockpit;
}

function environment(data, w, h) {
  const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// What the metal of the rooms behind the cockpit mirrors: a dark brown room, its low ceiling
// dotted with small warm lamps and one cool strip, the floor darkest. It has no way it faces, so
// it serves every room whichever way the ship lies.
function roomLight() {
  const [w, h] = [256, 128];
  const data = new Uint16Array(w * h * 4);
  const lamps = Array.from({ length: 9 }, (_, i) => {
    const lon = (i / 9) * 2 * Math.PI + 0.4 * Math.sin(i * 2.7);
    const lat = 0.55 + 0.35 * ((i * 0.618) % 1);
    return { d: [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)], cool: i === 4 };
  });
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
      const d = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
      const up = Math.max(0, d[1]);
      // The lit walls round the horizon, which a polished deck mirrors at a low angle.
      const walls = Math.exp(-(((d[1] - 0.16) / 0.2) ** 2)) * (0.04 + 2.4 * Math.max(0, Math.sin(lon * 7)) ** 10);
      const rgb = [0.03 + 0.05 * up + 0.3 * walls, 0.026 + 0.042 * up + 0.29 * walls, 0.022 + 0.034 * up + 0.27 * walls];
      for (const { d: l, cool } of lamps) {
        const k = Math.exp(-((d[0] - l[0]) ** 2 + (d[1] - l[1]) ** 2 + (d[2] - l[2]) ** 2) / (cool ? 0.02 : 0.008));
        const ink = cool ? [2.2, 2.4, 2.6] : [2.6, 1.8, 1.0];
        ink.forEach((v, c) => { rgb[c] += v * k; });
      }
      rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat(v); });
      data[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  return environment(data, w, h);
}

// The relief of a drawn canvas, as a normal map: light raised, dark sunk, so keys, bolts, creases
// and line work stand off the face and the seams between panels are cut into it; `wrap` for a
// canvas that tiles. Null where the canvas cannot be read (under Node), and at the lowest graphics
// level, where the relief is left off as the wear is.
export function relief(canvas, { strength = 2.2, wrap = false } = {}) {
  if (LEVEL === 'low') return null;
  const pixels = canvas?.getContext?.('2d')?.getImageData?.(0, 0, canvas.width, canvas.height);
  if (!pixels?.data || typeof document?.createElement !== 'function') return null;
  const { width: w, height: h, data } = pixels;
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i += 1) lum[i] = (data[i * 4] * 0.3 + data[i * 4 + 1] * 0.55 + data[i * 4 + 2] * 0.15) / 255;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const pen = out.getContext('2d');
  const normals = pen.createImageData(w, h);
  const at = wrap
    ? (x, y) => lum[((y + h) % h) * w + ((x + w) % w)]
    : (x, y) => lum[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      normals.data[i] = 127.5 * (1 - dx / l);
      normals.data[i + 1] = 127.5 * (1 + dy / l);
      normals.data[i + 2] = 127.5 * (1 + 1 / l);
      normals.data[i + 3] = 255;
    }
  }
  pen.putImageData(normals, 0, 0);
  const texture = new THREE.CanvasTexture(out);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 8;
  return texture;
}

// Worn paint on a standard material: `scale` tiles a metre, `grime` 0 to 1, `chips` the share of
// its paint worn through to `bare` metal, `relief` the strength of the dents and scratches,
// `spread` how far the grime moves its roughness, `fill` how much of the fill it takes, `dirt`
// the colour grime takes it toward, `contrast` how hard the grime's edges are (a power on the map),
// `mirror` how strongly it reflects its surroundings, `room` which surroundings ('cockpit', or
// 'room' for the rooms behind it, or one a ship has given, surroundings), `ship` whose fill it
// takes and whose programs it is drawn with (the Falcon's when not given), `tint` the fill's colour on it and `ahead` how much of the
// canopy's glow it takes (none away from the cockpit); `low` how much darker it grimes toward the
// floor, up to `under` metres over it (in the part's own metres); `set` a photographed set (SETS) laid
// over it, `setScale` the metres one repeat of it covers and `setStrength` how strongly its colour,
// relief and roughness show, as three numbers (1 as photographed). Grime and chips are laid over the colour
// the vertices carry too, so parts merged into one mesh wear alike. Returns the material; a copy
// of it is worn the same way with wear(copy, material.userData.wearWith).
export function wear(material, how = {}) {
  const { scale = 1, grime = 0.7, chips = 0.02, relief: bumps = 0.35, bare = '#8E8F8F', spread = 0.35, bareRough = 0.32, bareMetal = 0.8, fill: share = 1, dirt = '#3A2C20', contrast = 1, mirror = 0, room = 'cockpit', tint = '#FFFFFF', ahead = 1, low = 0, under = 1.2, ship = 'falcon', set = null, setScale = 1, setStrength = [1, 1, 1] } = how;
  if (typeof globalThis.document?.createElementNS !== 'function') return material;
  // At the lowest graphics level the wear is left off: the plain colours cost far less a pixel. The
  // fill's sky and ground stay, or what no lamp reaches would be black; its lamps are cheaperLamps'.
  if (LEVEL === 'low') {
    const own = { fillSky: uniforms(ship).fillSky, fillGround: uniforms(ship).fillGround, lowFill: { value: new THREE.Color(tint).multiplyScalar(share) } };
    material.userData.wearWith = { ...how };
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      const f = before(after(shader.fragmentShader, 'common', 'uniform vec3 fillSky, fillGround, lowFill;'), 'lights_fragment_end', 'irradiance += mix( fillGround, fillSky, 0.5 + 0.5 * dot( normal, viewMatrix[ 1 ].xyz ) ) * lowFill;\nradiance += fillSky * 0.6 * lowFill;');
      shader.fragmentShader = f.replace('#include <lights_fragment_begin>', (line) => lightsBegin(shader.numPointLights, shader.numPointLightShadows) ?? line);
    };
    return Object.assign(material, { customProgramCacheKey: () => 'wear-low' });
  }
  const own = {
    wearTune: { value: new THREE.Vector4(scale, grime, chips, bumps) },
    wearFinish: { value: new THREE.Vector4(spread, bareRough, bareMetal, share) },
    wearBare: { value: new THREE.Color(bare) },
    wearDirt: { value: new THREE.Color(dirt) },
    wearDirtPower: { value: contrast },
    wearFillTint: { value: new THREE.Vector4(...new THREE.Color(tint).toArray(), ahead) },
    wearLow: { value: new THREE.Vector2(low, under) },
  };
  if (set) Object.assign(own, setMaps(set), { wearSetTune: { value: new THREE.Vector4(1 / (setScale * scale), ...setStrength) } });
  if (mirror > 0) {
    material.envMap = surround(room);
    material.envMapIntensity = mirror;
  }
  // What a material does not take is left out of its shader, not passed over in it: a part of the
  // shader that is never run still cost every pixel a few percent.
  const defines = { ...material.defines };
  for (const name of ['WEAR_CHIPS', 'WEAR_LOW', 'WEAR_RELIEF', 'WEAR_SET']) delete defines[name];
  if (chips > 0) defines.WEAR_CHIPS = '';
  if (low > 0) defines.WEAR_LOW = '';
  if (bumps > 0) defines.WEAR_RELIEF = '';
  // Named among the defines, a set gives its material a program apart from the ones without.
  if (set) defines.WEAR_SET = '';
  material.defines = defines;
  // A material worn again keeps the room's shade it was given (shade.js), as it keeps its defines.
  for (const [name, uniform] of Object.entries(material.userData.wear ?? {})) if (name.startsWith('wearAo')) own[name] = uniform;
  material.userData.wear = own;
  material.userData.wearWith = { ...how };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms(ship), own);
    let v = shader.vertexShader;
    v = after(v, 'common', VERTEX_PARS);
    v = after(v, 'project_vertex', VERTEX);
    let f = shader.fragmentShader;
    f = after(f, 'common', set ? FRAGMENT_PARS + SET_PARS : FRAGMENT_PARS);
    f = f.replace('#include <envmap_physical_pars_fragment>', PROBE);
    f = after(f, 'color_fragment', set ? COLOUR.replace('#ifdef WEAR_CHIPS', `${SET_COLOUR}\n#ifdef WEAR_CHIPS`) : COLOUR);
    f = after(f, 'roughnessmap_fragment', set ? SET_ROUGH + ROUGH : ROUGH);
    f = after(f, 'metalnessmap_fragment', METAL);
    f = after(f, 'normal_fragment_maps', set ? RELIEF + SET_RELIEF : RELIEF);
    f = before(f, 'lights_fragment_end', FILL_LIGHT);
    f = after(f, 'aomap_fragment', SHADE);
    f = after(f, 'dithering_fragment', SHADE_SHOW);
    const lights = lightsBegin(shader.numPointLights, shader.numPointLightShadows);
    if (lights) f = f.replace('#include <lights_fragment_begin>', lights);
    shader.vertexShader = v;
    shader.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `${ship}-wear`;
  uniforms(ship);
  return material;
}