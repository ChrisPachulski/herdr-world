// The curved glass's reflection drawn whole each frame, for the eye where it is: the hall drawn once
// more with every point moved to where the glass shows it. A point's image lies where the path
// from the eye to the glass and on to the point is shortest or longest (the glass is upright, so
// that is found in plan, along the glass's line), at the distance of that whole path along the
// eye's line of sight to that spot of the glass. Drawn from the eye itself, every pixel of the
// glass then holds what a true mirror shows there, as one picture: no seams, nothing taken from
// another place or an earlier moment. Shading is the point's own, lit where it stands, seen from
// the eye's mirror image across the glass there.
//
// Every material in the hall is made able to draw this way: three's shader chunks are given the
// move (off but for this pass), and the hall's own shaders have it put in where they place a
// vertex (hookMaterial). Mirroring turns a surface over, so the pass draws each face from its
// other side.
import { THREE } from '../storyboard/rig.js';

export const WARP = {
  texel: 0.05,                                      // metres along the glass between the samples of its line in the texture
  width: 4096,                                      // texels across that texture
  scan: 48,                                         // samples along the glass in view where each point's spot is looked for, then
  refine: 14,                                       // halvings of the stretch it was found in
  margin: 8,                                        // metres of glass past what is in view that points may still land on
  map: [512, 256],                                  // texels of the map round the eye (bearing by distance) of where each point lands on the glass
  near: 0.05,                                       // metres: the map's nearest and
  far: 9000,                                        // farthest reach from the eye
  samples: 4,                                       // the picture's multisampling
};

// Shared by every hooked material: one switch and one set of values for the whole pass.
export const warpUniforms = {
  uMirrorOn: { value: 0 },
  uMirrorMap: { value: null },
  uMirrorLine: { value: null },
  uMirrorWin: { value: new THREE.Vector4() },        // first and last texel of the glass in view, texels in all
};

// Declared once in a shader, whichever part of it comes first.
const findGlsl = /* glsl */ `
uniform sampler2D uMirrorLine;
uniform vec4 uMirrorWin;
#define MIRROR_MAP_W ${WARP.map[0]}
#define MIRROR_MAP_H ${WARP.map[1]}
#define MIRROR_NEAR ${WARP.near.toFixed(4)}
#define MIRROR_FAR ${WARP.far.toFixed(1)}
#define MIRROR_SCAN ${WARP.scan}
#define MIRROR_REFINE ${WARP.refine}
#define MIRROR_WIDTH ${WARP.width}
// The glass's line at f texels along it: x, z and the normal toward the hall.
vec4 mirrorAt( float f ) {
  float i = clamp( floor( f ), 0.0, uMirrorWin.z - 2.0 );
  int k = int( i );
  vec4 a = texelFetch( uMirrorLine, ivec2( k % MIRROR_WIDTH, k / MIRROR_WIDTH ), 0 );
  vec4 b = texelFetch( uMirrorLine, ivec2( ( k + 1 ) % MIRROR_WIDTH, ( k + 1 ) / MIRROR_WIDTH ), 0 );
  vec4 m = mix( a, b, clamp( f - i, 0.0, 1.0 ) );
  m.zw = normalize( m.zw );
  return m;
}
// Zero where the path eye, glass, point turns there as a mirror turns it.
float mirrorTurn( vec4 c, vec2 e, vec2 p ) {
  return dot( vec2( c.w, - c.z ), normalize( e - c.xy ) + normalize( p - c.xy ) );
}
// The full search: along the glass in view, the spots where the path turns as a mirror turns it,
// the shortest way of them kept, then halved down onto. -1 if there is none. A point behind the
// glass gets the spot where the straight way to it crosses the glass (the image there is the point
// itself), so a face across the glass moves as one piece and is cut where it crosses.
float mirrorFind( vec2 e, vec2 p ) {
  float lo = uMirrorWin.x;
  float stride = ( uMirrorWin.y - lo ) / float( MIRROR_SCAN - 1 );
  float best = 1e20;
  float a0 = - 1.0;
  float b0 = - 1.0;
  vec4 c = mirrorAt( lo );
  float g0 = mirrorTurn( c, e, p );
  bool ok0 = dot( c.zw, e - c.xy ) > 0.0;
  for ( int i = 1; i < MIRROR_SCAN; i ++ ) {
    float f = lo + stride * float( i );
    c = mirrorAt( f );
    float g = mirrorTurn( c, e, p );
    bool ok = dot( c.zw, e - c.xy ) > 0.0;
    if ( ok && ok0 && ( g < 0.0 ) != ( g0 < 0.0 ) ) {
      float way = length( e - c.xy ) + length( p - c.xy );
      if ( way < best ) { best = way; a0 = f - stride; b0 = f; }
    }
    g0 = g;
    ok0 = ok;
  }
  if ( a0 < 0.0 ) return - 1.0;
  float ga = mirrorTurn( mirrorAt( a0 ), e, p );
  for ( int j = 0; j < MIRROR_REFINE; j ++ ) {
    float m = 0.5 * ( a0 + b0 );
    float gm = mirrorTurn( mirrorAt( m ), e, p );
    if ( ( gm < 0.0 ) == ( ga < 0.0 ) ) { a0 = m; ga = gm; } else { b0 = m; }
  }
  float f = 0.5 * ( a0 + b0 );
  // A jump of sign where the point stands at the glass itself is no turning spot.
  return abs( mirrorTurn( mirrorAt( f ), e, p ) ) < 1e-3 ? f : - 1.0;
}
`;
const vertexDecl = /* glsl */ `
#ifndef MIRROR_DECL
#define MIRROR_DECL
uniform float uMirrorOn;
uniform sampler2D uMirrorMap;
varying float vMirrorOk;
varying vec3 vMirrorEye;
varying vec3 vMirrorSeer;
${findGlsl}// The map's texel for a point at p in plan, seen from e: bearing across, distance (log) down.
vec2 mirrorCell( vec2 e, vec2 p ) {
  vec2 d = p - e;
  float u = ( atan( d.y, d.x ) + 3.14159265 ) / ( 2.0 * 3.14159265 );
  float v = log( max( length( d ), MIRROR_NEAR ) / MIRROR_NEAR ) / log( MIRROR_FAR / MIRROR_NEAR );
  return vec2( u * float( MIRROR_MAP_W ) - 0.5, clamp( v, 0.0, 1.0 ) * float( MIRROR_MAP_H ) - 0.5 );
}
// Where p lands on the glass, seen from e (texels along its line), or -1: from the map, then made
// exact by a few secant steps; the full search where the map's corners disagree.
float mirrorSpot( vec2 e, vec2 p ) {
  if ( uMirrorWin.w > 0.5 ) return mirrorFind( e, p );
  vec2 cell = mirrorCell( e, p );
  vec2 c0 = floor( cell );
  vec2 w = cell - c0;
  float s[ 4 ];
  float lo = 1e9;
  float hi = - 1e9;
  for ( int k = 0; k < 4; k ++ ) {
    ivec2 at = ivec2( c0 ) + ivec2( k & 1, k >> 1 );
    at.x = ( at.x + MIRROR_MAP_W ) % MIRROR_MAP_W;
    at.y = clamp( at.y, 0, MIRROR_MAP_H - 1 );
    s[ k ] = texelFetch( uMirrorMap, at, 0 ).r;
    lo = min( lo, s[ k ] );
    hi = max( hi, s[ k ] );
  }
  // No spot at any corner: none here either (the stretch searched reaches well past what is seen).
  if ( hi < 0.0 ) return - 1.0;
  if ( lo < 0.0 || hi - lo > 40.0 ) return mirrorFind( e, p );
  float f = mix( mix( s[ 0 ], s[ 1 ], w.x ), mix( s[ 2 ], s[ 3 ], w.x ), w.y );
  float f1 = f + 0.5;
  float g0 = mirrorTurn( mirrorAt( f ), e, p );
  float g1 = mirrorTurn( mirrorAt( f1 ), e, p );
  for ( int j = 0; j < 4; j ++ ) {
    if ( abs( g1 - g0 ) < 1e-9 ) break;
    float f2 = f1 - g1 * ( f1 - f ) / ( g1 - g0 );
    f = f1; g0 = g1;
    f1 = clamp( f2, uMirrorWin.x, uMirrorWin.y );
    g1 = mirrorTurn( mirrorAt( f1 ), e, p );
  }
  vec4 c = mirrorAt( f1 );
  if ( abs( g1 ) > 1e-3 || dot( c.zw, e - c.xy ) <= 0.0 ) return mirrorFind( e, p );
  return f1;
}
// A point in view space moved to its image in the glass, in view space; "path" the length of the
// whole way to it. vMirrorOk is how far in front of the glass the point stands (metres; below 0
// behind it, and far below for a point with no spot on the glass in view): the pass's cut.
vec4 mirrorWarp( vec4 mv, out float path ) {
  path = - mv.z;
  vMirrorOk = 1.0;
  vMirrorEye = - mv.xyz;
  vMirrorSeer = cameraPosition;
  if ( uMirrorOn < 0.5 ) return mv;
  mat3 turn = mat3( viewMatrix );
  vec3 P = transpose( turn ) * ( mv.xyz / mv.w - viewMatrix[ 3 ].xyz );
  vec3 E = cameraPosition;
  vec2 e = E.xz;
  vec2 p = P.xz;
  float at = mirrorSpot( e, p );
  if ( at < 0.0 ) { vMirrorOk = - 1e3; return mv; }
  vec4 c = mirrorAt( at );
  // How far in front of the glass the point stands (behind: below 0), for the cut along it.
  vMirrorOk = dot( c.zw, p - c.xy );
  float a = length( e - c.xy );
  float b = length( p - c.xy );
  float rise = P.y - E.y;
  vec3 G = vec3( c.x, E.y + rise * a / ( a + b ), c.y );
  float L = sqrt( ( a + b ) * ( a + b ) + rise * rise );
  vec3 Q = E + normalize( G - E ) * L;
  vec3 n = vec3( c.z, 0.0, c.w );
  vec3 seer = E - 2.0 * dot( E - G, n ) * n;
  vMirrorEye = turn * ( seer - P );
  vMirrorSeer = seer;
  path = L;
  return vec4( ( viewMatrix * vec4( Q, 1.0 ) ).xyz, 1.0 );
}
#endif
`;
const fragmentDecl = /* glsl */ `
#ifndef MIRROR_DECL
#define MIRROR_DECL
uniform float uMirrorOn;
varying float vMirrorOk;
varying vec3 vMirrorEye;
varying vec3 vMirrorSeer;
#endif
`;
const discardLine = 'if ( uMirrorOn > 0.5 && uMirrorOn < 1.5 && vMirrorOk < 0.0 ) discard;';

// three's own shaders, once, before anything is drawn.
let patched = false;
export function patchChunks() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk;
  C.clipping_planes_pars_vertex = vertexDecl + C.clipping_planes_pars_vertex;
  C.clipping_planes_pars_fragment = fragmentDecl + C.clipping_planes_pars_fragment;
  C.clipping_planes_fragment = discardLine + '\n' + C.clipping_planes_fragment;
  const place = 'gl_Position = projectionMatrix * mvPosition;';
  if (!C.project_vertex.includes(place)) throw new Error('warp: three project_vertex changed');
  // Only where the pass's declarations came in with the clipping planes' (MIRROR_DECL): three's sky
  // box and its shadow catcher place their points here and declare none, and would not compile.
  C.project_vertex = C.project_vertex.replace(place, '#ifdef MIRROR_DECL\nfloat mirrorPath;\ngl_Position = projectionMatrix * mirrorWarp( mvPosition, mirrorPath );\n#define MIRROR_PATH\n#else\n' + place + '\n#endif');
  C.fog_vertex = '#ifdef USE_FOG\n#ifdef MIRROR_PATH\nvFogDepth = uMirrorOn > 0.5 ? mirrorPath : - mvPosition.z;\n#else\nvFogDepth = - mvPosition.z;\n#endif\n#endif';
  const view = 'vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );';
  if (!C.lights_fragment_begin.includes(view)) throw new Error('warp: three lights_fragment_begin changed');
  C.lights_fragment_begin = C.lights_fragment_begin.replace(view, 'vec3 geometryViewDir = uMirrorOn > 0.5 ? normalize( vMirrorEye ) : ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );');
  const sprite = THREE.ShaderLib.sprite;
  // A sprite's middle is moved, and its corners laid out round it there, facing the eye as ever.
  const middle = 'vec4 mvPosition = modelViewMatrix[ 3 ];';
  if (!sprite.vertexShader.includes(middle)) throw new Error('warp: three sprite changed');
  sprite.vertexShader = sprite.vertexShader.replace(middle, middle + '\nfloat mirrorPath;\nmvPosition = mirrorWarp( mvPosition, mirrorPath );\n#define MIRROR_PATH');
}

// A shader of the hall's own: the move put in where it places a vertex (in view space), and the
// pass's discard first in its fragment shader. Null when it places its vertices some other way.
export function warpShader(vertex, fragment) {
  const place = /gl_Position\s*=\s*projectionMatrix\s*\*\s*([^;]+);/;
  if (!place.test(vertex)) return null;
  const v = vertexDecl + vertex.replace(place, (all, at) => 'float mirrorPath;\n  gl_Position = projectionMatrix * mirrorWarp( ' + at + ', mirrorPath );');
  const main = /void\s+main\s*\(\s*(void)?\s*\)\s*\{/;
  if (!main.test(fragment)) return null;
  // Its own view of the eye (rims, glints) taken from the eye's mirror image there during the pass.
  const f = fragmentDecl + '#define cameraPosition ( uMirrorOn > 0.5 ? vMirrorSeer : cameraPosition )\n' + fragment.replace(main, (all) => all + '\n  ' + discardLine);
  return { vertex: v, fragment: f };
}

// Each material once: the shared values given to it, and a shader of its own made able to move.
// Gives whether it can draw in the pass.
const hooked = new WeakMap();
const owned = new WeakSet();
export function hookMaterial(material) {
  const known = hooked.get(material);
  if (known !== undefined) return known;
  let able = true;
  if (material.isRawShaderMaterial) able = false;
  else if (material.isShaderMaterial) {
    const made = warpShader(material.vertexShader, material.fragmentShader);
    if (!made) able = false;
    else {
      material.vertexShader = made.vertex;
      material.fragmentShader = made.fragment;
      Object.assign(material.uniforms, warpUniforms);
      material.needsUpdate = true;
    }
  } else {
    const key = material.customProgramCacheKey();
    const before = material.onBeforeCompile;
    if (before !== THREE.Material.prototype.onBeforeCompile) owned.add(material);
    material.onBeforeCompile = function (shader, renderer) {
      before.call(this, shader, renderer);
      Object.assign(shader.uniforms, warpUniforms);
    };
    material.customProgramCacheKey = () => key;
    material.needsUpdate = true;
  }
  hooked.set(material, able);
  return able;
}

// Whether a material hooked here came with a step of its own before compiling: its shader may then
// place or shade by more than three's own does.
export function ownShader(material) {
  return owned.has(material);
}

// The glass's line, sampled every WARP.texel metres: x, z and its normal toward the hall.
export function lineTexture(line) {
  const n = Math.ceil(line.length / WARP.texel) + 1;
  const rows = Math.ceil(n / WARP.width);
  const data = new Float32Array(WARP.width * rows * 4);
  for (let i = 0; i < n; i += 1) {
    const [x, z, nx, nz] = line.at(Math.min(i * WARP.texel, line.length));
    data.set([x, z, nx, nz], i * 4);
  }
  const texture = new THREE.DataTexture(data, WARP.width, rows, THREE.RGBAFormat, THREE.FloatType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return { texture, count: n };
}

export function warpTarget(w, h) {
  const made = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, samples: WARP.samples });
  // Drawn as the screen is drawn: tone mapped and encoded, as the probes were.
  made.isXRRenderTarget = true;
  made.texture.colorSpace = THREE.SRGBColorSpace;
  return made;
}

// A mesh's triangles cut until none is longer than "limit(midpoint)" metres along any edge in the
// world, for the pass only: a moved point is exact at each corner and drawn straight between, so
// a big triangle (a floor, a wall) would bend wrong or reach past the glass and be dropped. Corners
// are shared (each edge's middle made once), every attribute carried to the new ones; groups kept.
// Null when nothing needs cutting.
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const Cv = new THREE.Vector3();
const Mid = new THREE.Vector3();
export function finer(geometry, matrixWorld, limit) {
  const position = geometry.attributes.position;
  if (!position || geometry.morphAttributes?.position?.length) return null;
  const names = Object.keys(geometry.attributes);
  const attrs = names.map((name) => geometry.attributes[name]);
  const sizes = attrs.map((a) => a.itemSize);
  const data = attrs.map((a) => { const out = []; for (let v = 0; v < a.count; v += 1) for (let c = 0; c < a.itemSize; c += 1) out.push(a.getComponent(v, c)); return out; });
  const world = [];
  for (let v = 0; v < position.count; v += 1) world.push(new THREE.Vector3().fromBufferAttribute(position, v).applyMatrix4(matrixWorld));
  const index = geometry.index;
  const count = index ? index.count : position.count;
  const corner = (i) => (index ? index.getX(i) : i);
  const middles = new Map();
  const middle = (a, b) => {
    const key = a < b ? a * 4194304 + b : b * 4194304 + a;
    let m = middles.get(key);
    if (m !== undefined) return m;
    m = world.length;
    world.push(world[a].clone().add(world[b]).multiplyScalar(0.5));
    data.forEach((d, k) => { for (let c = 0; c < sizes[k]; c += 1) d.push((d[a * sizes[k] + c] + d[b * sizes[k] + c]) / 2); });
    middles.set(key, m);
    return m;
  };
  const groups = geometry.groups.length ? geometry.groups : [{ start: 0, count, materialIndex: 0 }];
  const out = [];
  const newGroups = [];
  let cut = false;
  for (const group of groups) {
    const start = out.length;
    const end = Math.min(group.start + group.count, count);
    for (let i = group.start; i + 2 < end; i += 3) {
      const stack = [[corner(i), corner(i + 1), corner(i + 2)]];
      while (stack.length) {
        const [p, q, r] = stack.pop();
        const ab = world[p].distanceTo(world[q]);
        const bc = world[q].distanceTo(world[r]);
        const ca = world[r].distanceTo(world[p]);
        const most = Math.max(ab, bc, ca);
        Mid.copy(world[p]).add(world[q]).add(world[r]).multiplyScalar(1 / 3);
        if (most > limit(Mid) && out.length < 6e6) {
          cut = true;
          if (most === ab) { const m = middle(p, q); stack.push([p, m, r], [m, q, r]); }
          else if (most === bc) { const m = middle(q, r); stack.push([p, q, m], [p, m, r]); }
          else { const m = middle(r, p); stack.push([p, q, m], [m, q, r]); }
          continue;
        }
        out.push(p, q, r);
      }
    }
    newGroups.push({ start, count: out.length - start, materialIndex: group.materialIndex });
  }
  if (!cut) return null;
  const made = new THREE.BufferGeometry();
  names.forEach((name, k) => made.setAttribute(name, new THREE.BufferAttribute(new Float32Array(data[k]), sizes[k], attrs[k].normalized)));
  made.setIndex(world.length > 65535 ? new THREE.Uint32BufferAttribute(out, 1) : new THREE.Uint16BufferAttribute(out, 1));
  if (geometry.groups.length) for (const g of newGroups) made.addGroup(g.start, g.count, g.materialIndex);
  made.computeBoundingSphere();
  return made;
}

// The map of where each point lands on the glass, for the eye where it is: round the eye by
// bearing, out from it by distance (log), each texel the spot along the glass (texels of its
// line) for the point at its middle, or -1. Drawn each frame the pass is, before it.
const mapScene = new THREE.Scene();
const mapCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mapUniforms = { uEye: { value: new THREE.Vector2() } };
const mapMaterial = new THREE.ShaderMaterial({
  uniforms: Object.assign(mapUniforms, { uMirrorLine: warpUniforms.uMirrorLine, uMirrorWin: warpUniforms.uMirrorWin }),
  vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: findGlsl + `
    uniform vec2 uEye;
    void main() {
      float bearing = ( gl_FragCoord.x / ${WARP.map[0].toFixed(1)} ) * 6.2831853 - 3.14159265;
      float out_ = ${WARP.near.toFixed(4)} * exp( ( gl_FragCoord.y / ${WARP.map[1].toFixed(1)} ) * log( ${WARP.far.toFixed(1)} / ${WARP.near.toFixed(4)} ) );
      vec2 p = uEye + vec2( cos( bearing ), sin( bearing ) ) * out_;
      gl_FragColor = vec4( mirrorFind( uEye, p ), 0.0, 0.0, 1.0 );
    }`,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});
mapScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mapMaterial));
let mapTarget = null;
export function drawMap(renderer, eye) {
  if (!mapTarget) {
    mapTarget = new THREE.WebGLRenderTarget(WARP.map[0], WARP.map[1], { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  }
  mapUniforms.uEye.value.set(eye.x, eye.z);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(mapTarget);
  renderer.render(mapScene, mapCamera);
  renderer.setRenderTarget(before);
  warpUniforms.uMirrorMap.value = mapTarget.texture;
}

// For checks: the map as last drawn, [bearing][distance] spots.
export function mapDump(renderer) {
  if (!mapTarget) return null;
  const out = new Float32Array(WARP.map[0] * WARP.map[1] * 4);
  renderer.readRenderTargetPixels(mapTarget, 0, 0, WARP.map[0], WARP.map[1], out);
  return out;
}
