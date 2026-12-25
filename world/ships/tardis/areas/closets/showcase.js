// What every showcase in the ship is made with: a case of polished wood and brass, dark within, that is
// lit by what it holds. Each thing in it is a small lamp whose colour falls on the shelf under it, the
// wood behind it and the brass beside it, worked out at every point; the glass is clear where it is
// looked straight through and bright where it turns away; a plate names the case and tickets its things.
// A showcase brings all its own light, so it stands as well in one room as in another and costs no lamp.
// Its own measures: x to the right as it is faced, y up, z out toward whoever looks.
import { THREE, canvasTex } from '../../../../../storyboard/rig.js';
import { gallifreyan, FACE, TAU } from '../../kit.js';
import { LOW } from '../glowing.js';
import { glimpse, GLIMPSE } from '../../self.js';

export { THREE, canvasTex, gallifreyan, TAU, LOW };
const STOOD = LOW ? 1 : 28;                           // the most things that leave a shadow at their feet
const BOARDS = 6;
export const chance = (n) => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

///////////////
// Shapes
///////////////

// Points [[r, y], ...] from the foot up, turned; or the other way up, to be seen from within.
export const turned = (points, sides = 20) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), LOW ? Math.max(6, Math.round(sides * 0.6)) : sides);
// A turned outline with its corners eased, all but the sharp ones: what is blown has none.
export const eased = (points) => points.flatMap((p, i) => {
  const [a, b] = [points[i - 1], points[i + 1]];
  if (!a || !b) return [p];
  const [u, v] = [[p[0] - a[0], p[1] - a[1]], [b[0] - p[0], b[1] - p[1]]], [l, m] = [Math.hypot(...u), Math.hypot(...v)];
  if (l < 0.012 || m < 0.012 || (u[0] * v[0] + u[1] * v[1]) / (l * m) < 0.35) return [p];
  return [[p[0] - u[0] * 0.25, p[1] - u[1] * 0.25], [p[0] + v[0] * 0.25, p[1] + v[1] * 0.25]];
});
export const ball = (r, sides = 16) => new THREE.SphereGeometry(r, sides, Math.max(5, Math.round(sides * 0.6)));
export const hoop = (r, thick, sides = 24, around = 6, arc = TAU) => new THREE.TorusGeometry(r, thick, around, sides, arc);
export const rod = (r, h, sides = 8) => new THREE.CylinderGeometry(r, r, h, sides, 1);
export const swept = (points, r, segs = 16, sides = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, r, sides, false);
// A block w by h by d about its middle, its edges eased by b so that they catch the light.
export function block(w, h, d, b = 0.006) {
  const e = Math.min(b, w * 0.3, h * 0.3, d * 0.3);
  const half = [w / 2, h / 2, d / 2];
  const position = [], normal = [], uv = [], index = [], at = {};
  const corner = (axis, s) => {
    const key = axis + ':' + s.join();
    if (key in at) return at[key];
    const n = [0, 0, 0];
    n[axis] = s[axis];
    position.push(...s.map((v, i) => v * (i === axis ? half[i] : half[i] - e)));
    normal.push(...n);
    uv.push(s[axis ? 0 : 2] > 0 ? 1 : 0, s[axis === 1 ? 2 : 1] > 0 ? 1 : 0);
    at[key] = position.length / 3 - 1;
    return at[key];
  };
  const [pa, pb, pc, mid] = [0, 1, 2, 3].map(() => new THREE.Vector3());
  const face = (...list) => {                         // turned outward whichever way it was given
    for (let k = 2; k < list.length; k += 1) {
      const [a, c, d3] = [list[0], list[k - 1], list[k]];
      pa.fromArray(position, a * 3); pb.fromArray(position, c * 3); pc.fromArray(position, d3 * 3);
      mid.copy(pa).add(pb).add(pc);
      if (pb.sub(pa).cross(pc.sub(pa)).dot(mid) > 0) index.push(a, c, d3); else index.push(a, d3, c);
    }
  };
  for (let axis = 0; axis < 3; axis += 1) for (const s of [-1, 1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    face(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => { const q = [0, 0, 0]; q[axis] = s; q[u] = a; q[v] = c; return corner(axis, q); }));
  }
  for (let axis = 0; axis < 3; axis += 1) for (const a of [-1, 1]) for (const c of [-1, 1]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const q = (end) => { const s = [0, 0, 0]; s[axis] = end; s[u] = a; s[v] = c; return s; };
    face(corner(u, q(-1)), corner(u, q(1)), corner(v, q(1)), corner(v, q(-1)));
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) face(corner(0, [x, y, z]), corner(1, [x, y, z]), corner(2, [x, y, z]));
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  made.userData.long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
  return made;
}
// A moulding "long" metres along x: points [out, up] from its foot to its head.
export function moulded(points, long) {
  const position = [], normal = [], index = [], uv = [];
  points.slice(1).forEach(([z1, y1], i) => {
    const [z0, y0] = points[i];
    const size = Math.hypot(z1 - z0, y1 - y0) || 1;
    const n = [0, -(z1 - z0) / size, (y1 - y0) / size];
    const k = position.length / 3;
    for (const x of [-long / 2, long / 2]) { position.push(x, y0, z0, x, y1, z1); normal.push(...n, ...n); uv.push(0, 0, 0, 1); }
    index.push(k, k + 2, k + 3, k, k + 3, k + 1);
  });
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  made.userData.long = 0;
  return made;
}

///////////////
// Stuffs
///////////////

// What a solid part is made of: its colour, how rough, how much metal, what light of its own, and its
// kind (0 plain, 1 wood, 2 metal that hands have worn, 3 velvet, 4 veined stone).
export const STUFF = {
  mahogany: { color: '#6E2A14', rough: 0.3, kind: 1 },
  walnut: { color: '#5E3A20', rough: 0.34, kind: 1 },
  ebony: { color: '#1C100A', rough: 0.3, kind: 1 },
  brass: { color: '#D89A44', rough: 0.24, metal: 1, kind: 2 },
  gold: { color: '#FFC04E', rough: 0.16, metal: 1, kind: 2 },
  copper: { color: '#D2703E', rough: 0.26, metal: 1, kind: 2 },
  silver: { color: '#C8CCD4', rough: 0.18, metal: 1, kind: 2 },
  steel: { color: '#8A8E96', rough: 0.32, metal: 1, kind: 2 },
  iron: { color: '#2C2A2C', rough: 0.5, metal: 0.6, kind: 2 },
  velvet: { color: '#2A0A1E', rough: 0.95, kind: 3 },
  marble: { color: '#D8D2C8', rough: 0.2, kind: 4 },
  green: { color: '#1C4A38', rough: 0.14, kind: 4 },
  cork: { color: '#9A6236', rough: 0.9 },
  paper: { color: '#D8C598', rough: 0.9 },
  wax: { color: '#8E1420', rough: 0.4 },
};
export const stuff = (from, more) => ({ ...(typeof from === 'string' && from[0] !== '#' ? STUFF[from] : { color: from }), ...more });

const NOISE = `
  float dots( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float cloud( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( dots( i ), dots( i + vec2( 1.0, 0.0 ) ), f.x ), mix( dots( i + vec2( 0.0, 1.0 ) ), dots( i + 1.0 ), f.x ), f.y ); }
  float hash3( vec3 c ) { return fract( sin( dot( c, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
  float mist( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( hash3( i ), hash3( i + vec3( 1, 0, 0 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 0 ) ), hash3( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
      mix( mix( hash3( i + vec3( 0, 0, 1 ) ), hash3( i + vec3( 1, 0, 1 ) ), f.x ), mix( hash3( i + vec3( 0, 1, 1 ) ), hash3( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }
`;
export { NOISE };
const OUT = `
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
`;
const SOLID_VERTEX = `
attribute vec3 tint;
attribute vec4 make;
attribute float grain;
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vEye;
varying vec3 vTint;
varying vec4 vMake;
varying vec3 vRun;
varying vec2 vPrint;
void main() {
  vAt = position;
  vFace = normal;
  vTint = tint;
  vMake = make;
  vPrint = uv;
  vRun = grain < 0.5 ? position.yzx : grain < 1.5 ? position.xzy : position.xyz;
  vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
const SOLID_FRAGMENT = `
uniform vec4 litAt[ LIT ];
uniform vec3 litTint[ LIT ];
uniform vec4 stood[ STOOD ];
uniform float boards[ ${BOARDS} ];
uniform vec3 low;
uniform vec3 high;
uniform vec3 sky;
uniform vec3 bounce;
uniform vec3 keyAt;
uniform vec3 keyTint;
uniform float fill;
uniform float both;
#ifdef PRINTED
uniform sampler2D prints;
#endif
varying vec3 vAt;
varying vec3 vFace;
varying vec3 vEye;
varying vec3 vTint;
varying vec4 vMake;
varying vec3 vRun;
varying vec2 vPrint;
${NOISE}
void main() {
  vec3 n = normalize( vFace );
  vec3 eye = normalize( vEye - vAt );
  if ( dot( n, eye ) < 0.0 ) n = - n;
  float rough = vMake.x, metal = vMake.y;
  int kind = int( vMake.w + 0.5 );
  vec3 base = vTint;
  #ifdef PRINTED
  base *= texture2D( prints, vPrint ).rgb;
  #endif
  if ( kind == 1 ) {                                  // wood: long figure, fine pores, a dark line here and there
    vec2 g = vec2( vRun.x + 0.77 * vRun.y, vRun.z );
    float bend = cloud( g * vec2( 7.0, 1.6 ) + 3.0 ) * 0.5;
    float figure = cloud( vec2( g.x * 46.0 + bend * 9.0, g.y * 1.7 ) );
    float pore = cloud( vec2( g.x * 420.0, g.y * 9.0 ) );
    float line = smoothstep( 0.72, 0.9, cloud( vec2( g.x * 90.0 + bend * 14.0, g.y * 2.3 + 9.0 ) ) );
    base *= ( 0.42 + 0.95 * figure ) * ( 0.8 + 0.35 * pore ) * ( 1.0 - 0.5 * line );
    base = mix( base, base.rrr * vec3( 1.0, 0.44, 0.2 ), 0.25 * figure );
    rough += 0.18 * ( pore - 0.5 );
  } else if ( kind == 2 ) {                           // metal: dulled in clouds, scratched fine
    float dull = cloud( vAt.xy * 31.0 + vAt.z * 23.0 ) * 0.6 + cloud( vAt.xy * 140.0 - vAt.z * 90.0 ) * 0.4;
    base *= 0.66 + 0.5 * dull;
    rough = clamp( rough + 0.32 * ( 0.55 - dull ), 0.08, 0.9 );
  } else if ( kind == 4 ) {
    float vein = abs( cloud( vAt.xy * 19.0 + vAt.zx * 13.0 ) + 0.5 * cloud( vAt.xy * 53.0 + vAt.zy * 31.0 ) - 0.75 );
    base *= 0.75 + 0.35 * cloud( vAt.xy * 9.0 + vAt.zz * 7.0 );
    base = mix( base * ( base.g > 0.5 ? 0.5 : 2.6 ), base, smoothstep( 0.0, 0.07, vein ) );
  }
  float sharp = 1.0 - rough;
  float power = exp2( 2.0 + 7.5 * sharp );
  vec3 body = base * ( 1.0 - 0.86 * metal );
  vec3 gloss = mix( vec3( 0.045 ), base, metal );
  float facing = max( dot( n, eye ), 0.0 );
  // How shut in it is: deeper is darker, and darkest in the corners and close under a shelf.
  vec3 spot = both > 0.5 ? vec3( vAt.xy, abs( vAt.z ) ) : vAt;
  vec3 in0 = max( spot - low, 0.0 ), in1 = max( high - spot, 0.0 );
  float within = step( low.x - 0.004, vAt.x ) * step( vAt.x, high.x + 0.004 ) * step( low.y - 0.004, vAt.y ) * step( vAt.y, high.y + 0.004 );
  float deep = within * smoothstep( high.z + 0.01, low.z, spot.z );
  float shade = 1.0 - within * 0.5 * ( exp( - min( in0.x, in1.x ) / 0.05 ) * ( 1.0 - abs( n.x ) ) + exp( - in0.z / 0.045 ) * ( 1.0 - abs( n.z ) ) );
  for ( int i = 0; i < ${BOARDS}; i ++ ) {
    float under = boards[ i ] - vAt.y;
    if ( under > 0.0 ) shade *= 1.0 - 0.62 * deep * exp( - under / 0.05 );
  }
  float foot = 1.0;
  if ( n.y > 0.7 ) for ( int i = 0; i < STOOD; i ++ ) {
    vec3 off = vAt - stood[ i ].xyz;
    if ( stood[ i ].w <= 0.0 || abs( off.y ) > 0.02 ) continue;
    foot *= 1.0 - 0.72 * exp( - dot( off.xz, off.xz ) / ( stood[ i ].w * stood[ i ].w ) );
  }
  shade *= foot;
  float open = mix( 1.0, 0.16, deep );
  vec3 got = mix( bounce, sky, 0.5 + 0.5 * n.y ) * shade * open * body;
  // The room's lamp, from before the case and over it.
  {
    vec3 way = normalize( keyAt - vAt );
    float on = max( dot( n, way ), 0.0 );
    got += keyTint * mix( 1.0, 0.2, deep ) * shade * ( body * on + gloss * pow( max( dot( n, normalize( way + eye ) ), 0.0 ), power ) * ( 0.1 + 2.4 * sharp * sharp ) * step( 0.001, on ) );
  }
  // What the things in it throw.
  for ( int i = 0; i < LIT; i ++ ) {
    float reach = litAt[ i ].w;
    if ( reach <= 0.0 ) continue;
    vec3 way = litAt[ i ].xyz - vAt;
    float far = length( way );
    way /= max( far, 1e-3 );
    float fall = 1.0 / ( 1.0 + 9.0 * far * far / ( reach * reach ) ) * smoothstep( reach * 1.7, reach * 0.5, far );
    if ( fall < 0.003 ) continue;
    float on = clamp( ( dot( n, way ) + 0.25 ) / 1.25, 0.0, 1.0 );
    float glint = pow( max( dot( n, normalize( way + eye ) ), 0.0 ), power ) * ( 0.1 + 1.9 * sharp * sharp );
    got += litTint[ i ] * fall * ( body * on * mix( shade, 1.0, 0.35 ) + gloss * glint + ( base * 1.4 + 0.028 ) * fill * fall );
  }
  // Polish gives back the room: dark below, the lamps' warm band, a pale line where it turns away.
  vec3 back = reflect( - eye, n );
  float edge = pow( 1.0 - facing, 5.0 );
  vec3 seen = mix( bounce * 0.6, sky * 1.5, smoothstep( -0.3, 0.8, back.y ) ) + keyTint * ( 0.5 * smoothstep( 0.55, 0.98, dot( back, normalize( vec3( -0.35, 0.55, 0.76 ) ) ) ) + 0.22 * smoothstep( 0.16, 0.0, abs( back.y - 0.18 ) ) );
  got += seen * ( gloss + ( max( vec3( sharp ), gloss ) - gloss ) * edge * 0.5 ) * sharp * ( 0.35 + 0.65 * metal ) * shade * mix( 1.0, 0.45, deep );
  if ( kind == 3 ) got = got * 0.6 + base * ( sky + keyTint * 0.35 ) * pow( 1.0 - facing, 2.0 ) * 1.6 * shade;
  got += base * vMake.z;
  gl_FragColor = vec4( got, 1.0 );
  ${OUT}
}`;

// The glass: clear where it is looked straight through, thick and bright at its edges, the room's lamps
// in it as two long lights down one side and a short one down the other.
const BLOWN_VERTEX = `
attribute vec3 tint;
attribute float shine;
varying vec3 vTint;
varying vec3 vFace;
varying vec3 vSee;
varying float vUp;
varying float vShine;
void main() {
  vTint = tint;
  vShine = shine;
  vFace = normalMatrix * normal;
  vUp = normal.y;
  vec4 seen = modelViewMatrix * vec4( position, 1.0 );
  vSee = - seen.xyz;
  gl_Position = projectionMatrix * seen;
}`;
const BLOWN_FRAGMENT = `
varying vec3 vTint;
varying vec3 vFace;
varying vec3 vSee;
varying float vUp;
varying float vShine;
void main() {
  vec3 n = normalize( vFace );
  vec3 v = normalize( vSee );
  float w = mix( 0.4, 1.0, vShine );                 // a great bell's lights are narrow on it, a small flask's wide
  float facing = abs( dot( n, v ) );
  vec3 side = normalize( cross( vec3( 0.0, 1.0, 0.0 ), v ) );
  float across = dot( n, side ), rise = vUp;
  float lamp = smoothstep( 0.085 * w, 0.03 * w, abs( across + 0.56 ) ) * smoothstep( -0.75, -0.2, rise ) * smoothstep( 0.95, 0.5, rise );
  lamp += 0.45 * smoothstep( 0.035 * w, 0.012 * w, abs( across + 0.36 ) ) * smoothstep( -0.5, 0.0, rise ) * smoothstep( 0.8, 0.4, rise );
  lamp += 0.4 * smoothstep( 0.06 * w, 0.02 * w, abs( across - 0.7 ) ) * smoothstep( -0.7, -0.1, rise ) * smoothstep( 0.9, 0.5, rise );
  lamp += 0.6 * smoothstep( 0.55, 0.9, rise ) * smoothstep( 0.2, 0.7, facing );
  float rim = pow( 1.0 - facing, mix( 4.2, 2.6, vShine ) );
  float wall = smoothstep( 0.2, 0.34, facing ) * smoothstep( 0.5, 0.34, facing );      // the inside of its thickness
  lamp *= 0.62 * mix( 0.45, 1.0, vShine );
  vec3 light = vec3( 1.0, 0.88, 0.68 ) * lamp * 0.85 + mix( vTint, vec3( 1.0, 0.9, 0.74 ), 0.45 ) * ( rim * 0.6 + wall * 0.07 );
  gl_FragColor = vec4( light, 0.03 + rim * 0.4 + lamp * 0.35 );
  ${OUT}
}`;
export const CLEAR_BLEND = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
// A flat pane: nothing but the lamps' long streaks, which slide over it as one walks, and a pale edge.
// Flat glass as it gives back whoever stands before it, and nothing else: laid just before a pane. "geometry" lies in its
// own z = 0 and faces +z; strong is how much is seen looked at squarely, edge at a slant; reach how near one must be.
export function reflects(parent, geometry, place, turnTo = [0, 0, 0], { strong = 0.2, edge = 0.5, reach = 3.5 } = {}) {
  const mesh = new THREE.Mesh(geometry);
  const own = glimpse(mesh, { reach, px: 256, every: LOW ? 3 : 2 });
  mesh.material = new THREE.ShaderMaterial({
    uniforms: { ...own.uniforms, weigh: { value: new THREE.Vector2(strong, edge) } }, ...CLEAR_BLEND,
    vertexShader: 'varying vec3 vShip; void main() { vShip = ( modelMatrix * vec4( position, 1.0 ) ).xyz; gl_Position = projectionMatrix * viewMatrix * vec4( vShip, 1.0 ); }',
    fragmentShader: 'varying vec3 vShip; uniform vec2 weigh;\n' + GLIMPSE + `void main() {
  vec4 me = glimpsed( vShip, vec2( 0.0 ), 0.0 );
  if ( me.a < 0.004 ) discard;
  float k = me.a * mix( weigh.x, weigh.y, pow( 1.0 - abs( dot( selfPlane.xyz, normalize( cameraPosition - vShip ) ) ), 3.0 ) );
  gl_FragColor = vec4( me.rgb / me.a, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor *= k;
}`,
  });
  mesh.name = 'showcase-reflects';
  mesh.position.set(...place); mesh.rotation.set(...turnTo); mesh.renderOrder = 6;
  parent.add(mesh);
  return mesh;
}

const PANE_VERTEX = 'varying vec2 vOn; varying vec3 vAt; varying vec3 vEye; varying vec3 vFace; void main() { vOn = uv; vAt = position; vFace = normal; vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const PANE_FRAGMENT = `
uniform vec3 keyTint;
varying vec2 vOn; varying vec3 vAt; varying vec3 vEye; varying vec3 vFace;
void main() {
  vec3 eye = normalize( vEye - vAt );
  vec3 n = normalize( vFace );
  if ( dot( n, eye ) < 0.0 ) n = - n;
  vec3 back = reflect( - eye, n );
  float s = back.x + 0.42 * back.y;
  float streak = 0.10 * smoothstep( 0.12, 0.0, abs( s - 0.1 ) ) + 0.13 * smoothstep( 0.035, 0.0, abs( s - 0.3 ) ) + 0.05 * smoothstep( 0.2, 0.0, abs( s + 0.42 ) );
  float edge = 1.0 - smoothstep( 0.0, 0.012, min( min( vOn.x, 1.0 - vOn.x ), min( vOn.y, 1.0 - vOn.y ) ) );
  float rim = pow( 1.0 - max( dot( n, eye ), 0.0 ), 4.0 );
  gl_FragColor = vec4( keyTint * ( streak * 0.8 + rim * 0.25 + edge * 0.10 ), 0.015 + rim * 0.12 );
  ${OUT}
}`;

// What fills a vessel. Each is drawn on the vessel's own inner face, and what is seen through that face
// is worked out along the look going on in: scene(from, way, long) in units of the vessel's own, x and z
// from its middle and y from its foot, a tenth of a metre each ("unit" to change that).
const WITHIN_VERTEX = `
attribute vec3 tint; attribute vec3 other; attribute vec4 spot; attribute vec4 what;
varying vec3 vTint; varying vec3 vOther; varying vec4 vWhat; varying vec3 vFrom; varying vec3 vWay; varying vec3 vFace; varying vec3 vEye;
void main() {
  vTint = tint; vOther = other; vWhat = what;
  vec3 eye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
  vFrom = ( position - spot.xyz ) * spot.w;
  vWay = position - eye;
  vEye = ( eye - spot.xyz ) * spot.w;
  vFace = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;
export const withinMaterial = (time, body, how = {}) => new THREE.ShaderMaterial({
  uniforms: { time, ...(how.uniforms ?? {}) }, defines: { STEPS: LOW ? 16 : 44, ...(LOW ? { PLAIN: 1 } : {}), ...(how.defines ?? {}) }, vertexShader: WITHIN_VERTEX, side: how.side ?? THREE.FrontSide, ...(how.clear ? CLEAR_BLEND : {}),
  fragmentShader: 'uniform float time;\n' + (how.head ?? '') + '\nvarying vec3 vTint; varying vec3 vOther; varying vec4 vWhat; varying vec3 vFrom; varying vec3 vWay; varying vec3 vFace; varying vec3 vEye;\n' + NOISE + body + '\nvoid main() { vec4 got = scene( vFrom, normalize( vWay ) ); gl_FragColor = got;' + OUT + '}',
});

///////////////
// Lettering
///////////////

// A brass plate with its words cut in it and filled black, at (x, y) on a drawing.
export function plateOn(pen, x, y, w, h, words, small = null) {
  pen.save();
  pen.translate(x, y);
  pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  const g = pen.createLinearGradient(0, 0, w * 0.5, h);
  for (const [at, ink] of [[0, '#A88444'], [0.3, '#D8B66C'], [0.55, '#B8924E'], [1, '#8A6630']]) g.addColorStop(at, ink);
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,36,10,0.06)' : 'rgba(255,240,200,0.07)'; pen.fillRect(chance(k * 3.1) * w, chance(k * 5.7) * h, 20 + chance(k) * w * 0.3, 1); }
  pen.strokeStyle = '#3A2410';
  pen.lineWidth = Math.max(2, h * 0.03);
  pen.strokeRect(h * 0.09, h * 0.09, w - h * 0.18, h * 0.82);
  pen.lineWidth = Math.max(1, h * 0.012);
  pen.strokeRect(h * 0.15, h * 0.15, w - h * 0.3, h * 0.7);
  pen.fillStyle = '#23150A';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const fit = (text, size, weight) => { let s = size; do { pen.font = weight + ' ' + Math.round(s) + 'px ' + FACE; s *= 0.96; } while ((pen.measureText?.(text)?.width ?? 0) > w - h * 0.7 && s > 6); };
  try { pen.letterSpacing = (h * 0.03).toFixed(1) + 'px'; } catch { /* an older canvas: set close */ }
  fit(words, h * (small ? 0.36 : 0.46), '600');
  pen.fillText(words, w / 2, h * (small ? 0.42 : 0.52));
  if (small) { fit(small, h * 0.17, '500'); pen.fillText(small, w / 2, h * 0.7); }
  pen.restore();
}
// A foxed ticket: words of a line or two, or a round of the old high tongue over a numeral.
export function ticketOn(pen, x, y, w, h, k, words = null) {
  pen.save();
  pen.translate(x, y);
  pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = ['#DCCBA0', '#D2BC8C', '#E2D4B0', '#CDB482'][k % 4];
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) { pen.fillStyle = 'rgba(120,70,24,' + (chance(i + k * 7) * 0.14).toFixed(3) + ')'; pen.beginPath(); pen.arc(chance(i * 3 + k) * w, chance(i * 5 + k) * h, chance(i * 7) * w * 0.09, 0, TAU); pen.fill(); }
  pen.strokeStyle = '#5A2A14';
  pen.lineWidth = Math.max(1, h * 0.025);
  pen.strokeRect(h * 0.07, h * 0.07, w - h * 0.14, h * 0.86);
  pen.fillStyle = '#3E1C0E';
  if (words) {
    const lines = words.split('|');
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    let s = h * (lines.length > 1 ? 0.32 : 0.42);
    do { pen.font = 'italic 600 ' + Math.round(s) + 'px Georgia, serif'; s *= 0.95; } while (Math.max(...lines.map((l) => pen.measureText?.(l)?.width ?? 0)) > w - h * 0.34 && s > 5);
    lines.forEach((l, i) => pen.fillText(l, w / 2, h * (0.52 + (i - (lines.length - 1) / 2) * 0.36)));
  } else gallifreyan(pen, w / 2, h / 2, Math.min(w, h) * 0.34, '#3A1A0C', k + 2);
  pen.restore();
}

///////////////
// A case
///////////////

const fourth = (list, n, of) => Array.from({ length: n }, (_, k) => of(list[k]));
// "low" and "high" the corners of the dark inside, "boards" the undersides of its shelves, "sky" and
// "bounce" what little light the room lays on it, "key" the lamp before it. "fill" lets the colours soak
// into what is round them.
export function showcase(parent, { name, at = [0, 0, 0], turn = 0, low = [0, 0, 0], high = [0, 0, 0], boards = [], sky = '#4A4238', bounce = '#2A1E16', key = [-0.6, 2.4, 2.0], keyTint = '#FFD29A', power = 0.9, fill = 0.35, both = false, lamps: most = 18, time = { value: 0 } } = {}) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  group.rotation.y = turn;
  parent.add(group);
  const uniforms = {
    litAt: { value: fourth([], most, () => new THREE.Vector4(0, 0, 0, 0)) }, litTint: { value: fourth([], most, () => new THREE.Color('#000000')) },
    stood: { value: fourth([], STOOD, () => new THREE.Vector4(0, 0, 0, 0)) }, boards: { value: fourth(boards, BOARDS, (y) => y ?? -99) },
    low: { value: new THREE.Vector3(...low) }, high: { value: new THREE.Vector3(...high) },
    sky: { value: new THREE.Color(sky) }, bounce: { value: new THREE.Color(bounce) }, keyAt: { value: new THREE.Vector3(...key) },
    keyTint: { value: new THREE.Color(keyTint).multiplyScalar(power) }, fill: { value: fill }, both: { value: both ? 1 : 0 },
  };
  let [lamps, feet] = [0, 0];
  const heaps = new Map();
  const holder = new THREE.Object3D();
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const turnBy = new THREE.Matrix3();
  const frames = [];
  const collect = (key, geometry, place, turnTo, size, extra) => {
    holder.position.set(...place);
    holder.rotation.set(turnTo[0], turnTo[1], turnTo[2], turnTo[3] ?? 'XYZ');
    holder.scale.set(...(typeof size === 'number' ? [size, size, size] : size));
    holder.updateMatrix();
    const matrix = holder.matrix.clone();
    for (let k = frames.length - 1; k >= 0; k -= 1) matrix.premultiply(frames[k]);
    turnBy.getNormalMatrix(matrix);
    if (!heaps.has(key)) heaps.set(key, { position: [], normal: [], uv: [], index: [], more: {} });
    const heap = heaps.get(key);
    const { position, normal, uv, color } = geometry.attributes;
    const from = heap.position.length / 3;
    for (let i = 0; i < position.count; i += 1) {
      p.fromBufferAttribute(position, i).applyMatrix4(matrix);
      n.fromBufferAttribute(normal, i).applyMatrix3(turnBy).normalize();
      heap.position.push(p.x, p.y, p.z);
      heap.normal.push(n.x, n.y, n.z);
      heap.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
      for (const [name1, values] of Object.entries(extra)) (heap.more[name1] ??= { size: values.length, list: [] }).list.push(...(color && name1 === 'tint' ? [values[0] * color.getX(i), values[1] * color.getY(i), values[2] * color.getZ(i)] : values));
    }
    const count = geometry.index ? geometry.index.count : position.count;
    const flip = matrix.determinant() < 0;
    const q = heap.position;
    const same = (a, b) => Math.abs(q[a * 3] - q[b * 3]) + Math.abs(q[a * 3 + 1] - q[b * 3 + 1]) + Math.abs(q[a * 3 + 2] - q[b * 3 + 2]) < 1e-7;
    for (let i = 0; i < count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => from + (geometry.index ? geometry.index.getX(i + k) : i + k));
      if (same(a, b) || same(b, c) || same(a, c)) continue;     // a lathe's empty corners at its axis
      if (flip) heap.index.push(a, c, b); else heap.index.push(a, b, c);
    }
    return matrix;
  };
  const meshOf = (heap, material) => {
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(heap.position, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(heap.normal, 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(heap.uv, 2));
    for (const [name1, { size, list }] of Object.entries(heap.more)) made.setAttribute(name1, new THREE.Float32BufferAttribute(list, size));
    made.setIndex(heap.index);
    const mesh = new THREE.Mesh(made, material);
    group.add(mesh);
    return mesh;
  };
  const solid = (sheet) => new THREE.ShaderMaterial({ uniforms: sheet ? { ...uniforms, prints: { value: sheet } } : uniforms, defines: { LIT: most, STOOD, ...(sheet ? { PRINTED: 1 } : {}) }, vertexShader: SOLID_VERTEX, fragmentShader: SOLID_FRAGMENT, side: THREE.DoubleSide });
  const materials = new Map();
  const inks = new Map();
  const inkOf = (c) => { if (Array.isArray(c)) return c; if (!inks.has(c)) { const k = new THREE.Color(c); inks.set(c, [k.r, k.g, k.b]); } return inks.get(c); };
  let sheet = null;
  const made = {
    group, time, uniforms,
    // Whatever is put while a frame is held stands in that frame's own measures.
    in(place, turnTo, draw, size = 1) {
      holder.position.set(...place);
      holder.rotation.set(...turnTo);
      holder.scale.setScalar(size);
      holder.updateMatrix();
      frames.push(holder.matrix.clone());
      draw();
      frames.pop();
    },
    // A solid part of a stuff (STUFF's name, or { color, rough, metal, glow, kind }).
    put(of, geometry, place = [0, 0, 0], turnTo = [0, 0, 0], size = [1, 1, 1]) {
      const s = typeof of === 'string' ? STUFF[of] : of;
      collect('solid', geometry, place, turnTo, size, { tint: inkOf(s.color), make: [s.rough ?? 0.5, s.metal ?? 0, s.glow ?? 0, s.kind ?? 0], grain: [geometry.userData.long ?? 1] });
    },
    // The case's one sheet of lettering: draw(pen, w, h); then flat or bent parts with a piece of it on them, [x0, y0, x1, y1] from its top left, 0 to 1.
    sheet(w, h, draw) { sheet = canvasTex(LOW ? w / 2 : w, LOW ? h / 2 : h, (pen, a, b) => { pen.save(); pen.scale(a / w, b / h); draw(pen, w, h); pen.restore(); }); sheet.anisotropy = 8; },
    print([x0, y0, x1, y1], geometry, place, turnTo = [0, 0, 0], size = 1, how = {}) {
      const own = geometry.clone();
      const uv = own.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, x0 + (x1 - x0) * uv.getX(i), 1 - (y1 + (y0 - y1) * uv.getY(i)));
      collect('printed', own, place, turnTo, size, { tint: [1, 1, 1], make: [how.rough ?? 0.7, how.metal ?? 0, how.glow ?? 0, 0], grain: [1] });
    },
    // Blown glass of a colour.
    glass(geometry, place = [0, 0, 0], turnTo = [0, 0, 0], size = 1, tint = '#D8E4F0', shine = 1) { collect('glass', geometry, place, turnTo, size, { tint: inkOf(tint), shine: [shine] }); },
    pane(w, h, place, turnTo = [0, 0, 0]) { collect('pane', new THREE.PlaneGeometry(w, h), place, turnTo, 1, {}); },
    // What is in a vessel: its shape as "geometry", drawn with the material kept under "key"; what: [kind, a number of its own, half its width, its height].
    within(key, geometry, place, turnTo, size, { tint = '#FFFFFF', other = '#000000', what = [0, 0, 1, 1], unit = 10, foot = null } = {}) {
      const s = typeof size === 'number' ? size : size[0];
      const middle = foot ?? place;
      const real = p.set(...middle);
      for (let k = frames.length - 1; k >= 0; k -= 1) real.applyMatrix4(frames[k]);
      const spot = [real.x, real.y, real.z, unit / s];
      collect(key, geometry, place, turnTo, size, { tint: inkOf(tint), other: inkOf(other), spot, what });
    },
    stuffOf(key, material, order = 0) { materials.set(key, [material, order]); return material; },
    // A lamp of a thing: where, its colour, how strong, how far it reaches. Returns its place in the list, for light() to change.
    lamp(place, color, strength = 1, reach = 0.4) {
      if (lamps >= most) return -1;
      const real = new THREE.Vector3(...place);
      for (let k = frames.length - 1; k >= 0; k -= 1) real.applyMatrix4(frames[k]);
      uniforms.litAt.value[lamps].set(real.x, real.y, real.z, reach);
      uniforms.litTint.value[lamps].set(color).multiplyScalar(strength);
      lamps += 1;
      return lamps - 1;
    },
    foot(x, y, z, r) { if (feet < STOOD) { uniforms.stood.value[feet].set(x, y, z, r); feet += 1; } },
    // A brass rail along the front of a shelf on turned posts.
    rail(x0, x1, y, z, gap = 0.125, high1 = 0.034) {
      made.put('brass', block(x1 - x0, 0.007, 0.007, 0.0025), [(x0 + x1) / 2, y + high1, z]);
      const many = Math.max(1, Math.round((x1 - x0) / gap));
      for (let k = 0; k <= many; k += 1) made.put('brass', turned([[0.0045, 0], [0.003, high1 * 0.35], [0.005, high1 * 0.6], [0.003, high1]], 6), [x0 + 0.006 + ((x1 - x0 - 0.012) * k) / many, y, z]);
    },
    // A ticket on a thread, leaning at a thing's neck.
    ticket(cell, x, y, z, w = 0.036, h = 0.03, tip = -0.5, lean = 0) { made.print(cell, new THREE.PlaneGeometry(w, h), [x, y, z], [tip, 0, lean]); },
    done() {
      const meshes = {};
      for (const [key, heap] of heaps) {
        if (key === 'solid' || key === 'printed') meshes[key] = meshOf(heap, solid(key === 'printed' ? sheet : null));
        else if (key === 'glass') { meshes.glass = meshOf(heap, new THREE.ShaderMaterial({ vertexShader: BLOWN_VERTEX, fragmentShader: BLOWN_FRAGMENT, ...CLEAR_BLEND })); meshes.glass.renderOrder = 4; }
        else if (key === 'pane') { meshes.pane = meshOf(heap, new THREE.ShaderMaterial({ uniforms: { keyTint: uniforms.keyTint }, vertexShader: PANE_VERTEX, fragmentShader: PANE_FRAGMENT, side: THREE.DoubleSide, ...CLEAR_BLEND })); meshes.pane.renderOrder = 6; }
        else { const [material, order] = materials.get(key); meshes[key] = meshOf(heap, material); meshes[key].renderOrder = order; }
        meshes[key].name = (name ?? 'showcase') + '-' + key;
      }
      return meshes;
    },
  };
  return made;
}
