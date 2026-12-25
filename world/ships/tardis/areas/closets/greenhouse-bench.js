// The greenhouse's potting bench: a dresser of dark boards down the hall's right side, and on it, under
// glass, whatever somebody could not leave where it grew. Each thing under a cloche is alive and at
// something: a pod tries the glass, eyes come round to whoever is looking, a small cloud rains on its own
// bells. Each is a lamp too (showcase.js): its colour falls on the shelf, the boards and the brass.
import { THREE, NOISE, showcase, turned, ball, hoop, rod, swept, block, moulded, plateOn, ticketOn, chance, stuff, LOW, TAU } from './showcase.js';

const line = (n, of) => Array.from({ length: n }, (_, i) => of(n < 2 ? 0 : i / (n - 1), i));
// Turned, but only as much of the way round as can be seen from before the bench.
const fronted = (points, sides) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), Math.round((LOW ? 0.5 : 0.72) * sides), -0.72 * Math.PI, 1.44 * Math.PI);
const fewer = (n) => (LOW ? Math.max(1, Math.round(n * 0.5)) : n);

///////////////
// What is alive
///////////////

// How a part moves, about its foot: "what" is [which way, a number of its own, how much, how much it glows].
const [STILL, SWAY, BREATHE, DRIFT, LOOK, LID, WING, JAW, ORBIT, RISE, REACH, PUFF, GLOWER, FACING] = line(14, (_, i) => i);
// What its skin is like.
const [PLAIN, LEAF, SPOTS, EYE, PATTERNED, CRYSTAL, FIRE, MOSS, BARK, SILVER, STORM] = line(11, (_, i) => i);

const ALIVE_VERTEX = `
uniform float time;
attribute vec3 tint; attribute vec3 other; attribute vec4 spot; attribute vec4 what;
varying vec3 vTint; varying vec3 vOther; varying vec4 vWhat; varying float vSkin;
varying vec3 vAt; varying vec3 vFace; varying vec3 vOwn; varying vec3 vFrom; varying vec3 vEye; varying vec2 vOn;
float snap( float s ) { float w = sin( time * 0.55 + s * 6.283 ); return smoothstep( 0.80, 0.97, w ) * ( 0.75 + 0.25 * sin( time * 21.0 ) * smoothstep( 0.93, 1.0, w ) ); }
vec2 spun( vec2 v, float a ) { float c = cos( a ), s = sin( a ); return vec2( c * v.x - s * v.y, s * v.x + c * v.y ); }
void main() {
  vTint = tint; vOther = other; vWhat = what; vSkin = spot.w; vOn = uv; vOwn = normal;
  vec3 eye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
  vec3 o = position - spot.xyz, n = normal, move = vec3( 0.0 );
  int way = int( what.x + 0.5 );
  float s = what.y * 6.283, much = what.z;
  vFrom = o;
  if ( way == ${SWAY} ) { float h = max( o.y, 0.0 ); move.xz = much * h * h * vec2( sin( time * 1.1 + s + h * 5.0 ), cos( time * 0.83 + s * 1.7 + h * 4.0 ) ); }
  else if ( way == ${BREATHE} ) o *= 1.0 + much * sin( time * 1.5 + s );
  else if ( way == ${DRIFT} ) {                       // a bell that shuts and glides, and what trails after it
    float beat = sin( time * 1.8 + s + o.y * 34.0 );
    o.xz *= 1.0 - 0.17 * beat; o.xz += 0.09 * min( o.y, 0.0 ) * vec2( sin( time * 1.2 + s + o.y * 30.0 ), cos( time * 0.9 + s + o.y * 26.0 ) );
    move = much * vec3( sin( time * 0.31 + s ), 1.5 * sin( time * 0.47 + s * 2.0 ) - 0.12 * cos( time * 1.8 + s ), cos( time * 0.27 + s ) );
  }
  else if ( way == ${LOOK} || way == ${LID} ) {
    if ( way == ${LID} ) { float shut = pow( max( 0.0, sin( time * 0.62 + s * 3.0 ) ), 70.0 ); float a = - much * ( 1.0 - shut ); o.yz = spun( o.yz, a ); n.yz = spun( n.yz, a ); }
    vec3 d = normalize( eye - spot.xyz );
    float dart = step( 0.93, sin( time * 0.37 + s * 5.0 ) );
    float yaw = clamp( atan( d.x, d.z ), -1.15, 1.15 ) * ( 1.0 - dart ) + dart * sin( s * 9.0 ), pitch = clamp( asin( d.y ), -0.8, 0.8 );
    o.yz = spun( o.yz, - pitch ); n.yz = spun( n.yz, - pitch );
    o.xz = spun( o.xz, - yaw ); n.xz = spun( n.xz, - yaw );
  }
  else if ( way == ${WING} ) {
    float up = smoothstep( -0.15, 0.45, sin( time * 0.21 + s ) );
    float t = time * 0.55 + s, f = ( 0.5 + 0.75 * sin( time * mix( 1.6, 15.0, up ) + s * 7.0 ) ) * sign( o.x ) * step( 0.0008, abs( o.x ) );
    o.xy = spun( o.xy, f ); n.xy = spun( n.xy, f );
    float head = mix( s, t + 1.6, up ); o.xz = spun( o.xz, head ); n.xz = spun( n.xz, head );
    move = up * much * ( vec3( sin( t ), 0.5 + 0.6 * sin( t * 1.7 + s ), cos( t ) ) - vec3( spot.x, 0.0, 0.0 ) * 0.0 );
  }
  else if ( way == ${JAW} ) { float a = much * snap( what.y ); o.yz = spun( o.yz, a ); n.yz = spun( n.yz, a ); }
  else if ( way == ${ORBIT} ) { o.xz = spun( o.xz, time * much + s ); n.xz = spun( n.xz, time * much + s ); }
  else if ( way == ${RISE} ) { float f = fract( time * abs( much ) + what.y * 7.31 ); o *= sin( 3.1416 * f ); move = vec3( 0.006 * sin( f * 9.0 + s ), sign( much ) * f * 0.11, 0.006 * cos( f * 7.0 + s ) ); if ( much < 0.0 ) { o.y *= 3.0; move.xz *= 0.0; } }
  else if ( way == ${REACH} ) { float u = uv.x; move = much * u * u * vec3( sin( time * 0.7 + s + u * 3.0 ), 0.7 * sin( time * 0.9 + s * 2.0 + u * 2.0 ), cos( time * 0.6 + s + u * 2.5 ) ); }
  else if ( way == ${PUFF} ) { float k = snap( what.y ); o *= vec3( k, k, k * ( 1.0 + 0.3 * sin( time * 33.0 ) ) ); }
  else if ( way == ${FACING} ) { vec3 d = normalize( eye - spot.xyz ), r = normalize( vec3( d.z, 0.0, - d.x ) ); o = r * o.x + cross( d, r ) * o.y; n = d; }
  vAt = spot.xyz + o + move; vFace = n; vEye = eye;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( vAt, 1.0 );
}`;
const ALIVE_FRAGMENT = (noise) => `
uniform float time; uniform vec3 sky; uniform vec3 keyAt; uniform vec3 keyTint;
varying vec3 vTint; varying vec3 vOther; varying vec4 vWhat; varying float vSkin;
varying vec3 vAt; varying vec3 vFace; varying vec3 vOwn; varying vec3 vFrom; varying vec3 vEye; varying vec2 vOn;
${noise}
void main() {
  int skin = int( vSkin + 0.5 ), way = int( vWhat.x + 0.5 );
  vec3 eye = normalize( vEye - vAt ), n = normalize( vFace );
  if ( skin == ${CRYSTAL} ) n = normalize( cross( dFdx( vAt ), dFdy( vAt ) ) );
  if ( dot( n, eye ) < 0.0 ) n = - n;
  if ( way == ${FACING} ) { vec2 q = vOn * 2.0 - 1.0; vec3 r = normalize( vec3( eye.z, 0.0, - eye.x ) ); n = normalize( q.x * r + q.y * cross( eye, r ) + sqrt( max( 0.04, 1.0 - dot( q, q ) ) ) * eye ); }
  float face = max( dot( n, eye ), 0.0 ), rim = pow( 1.0 - face, 2.4 ), own = vWhat.w, gloss = 0.35, through = 0.35;
  vec3 ink = vTint;
  if ( skin == ${LEAF} || skin == ${SILVER} ) {
    float off = abs( vOn.x - 0.5 ) * 2.0, rib = smoothstep( 0.10, 0.02, off ), side = smoothstep( 0.30, 0.05, abs( fract( vOn.y * 6.0 - off * 1.4 ) - 0.5 ) ) * ( 1.0 - off );
    ink = mix( ink * ( 0.72 + 0.45 * cloud( vOn * vec2( 9.0, 17.0 ) + vWhat.y * 40.0 ) ), vOther, 0.55 * rib + 0.28 * side ); through = 0.8;
    if ( skin == ${SILVER} ) { gloss = 2.2; through = 0.25; }
  } else if ( skin == ${SPOTS} ) {
    float a = atan( vFrom.x, vFrom.z ) * 3.2, h = vOn.y * 4.5; vec2 g = vec2( a, h ) + 0.4 * vWhat.y; vec2 c = fract( g ) - 0.5;
    float r = 0.18 + 0.2 * dots( floor( g ) + 3.0 ); ink = mix( ink, vOther, smoothstep( r, r - 0.07, length( c + 0.25 * ( dots( floor( g ) ) - 0.5 ) ) ) ); gloss = 1.0;
  } else if ( skin == ${EYE} ) {
    vec3 o = normalize( vOwn ); float a = acos( clamp( o.z, -1.0, 1.0 ) ), t = atan( o.y, o.x );
    float pupil = 0.13 + 0.035 * sin( time * 0.5 + vWhat.y * 20.0 );
    float slit = length( vec2( o.x * 2.1, o.y * 0.72 ) );
    vec3 iris = mix( vOther * 1.5, vTint * 0.7, smoothstep( 0.2, 0.66, a ) ) * ( 0.65 + 0.6 * cloud( vec2( t * 7.0, a * 5.0 ) ) );
    ink = mix( vec3( 0.78, 0.70, 0.52 ) - 0.25 * smoothstep( 0.75, 1.5, a ) , iris, smoothstep( 0.70, 0.64, a ) );
    ink = mix( ink, vec3( 0.03, 0.02, 0.01 ), max( smoothstep( pupil * 1.35, pupil, slit ), 0.8 * smoothstep( 0.06, 0.0, abs( a - 0.68 ) ) ) );
    gloss = 4.0; through = 0.0;
  } else if ( skin == ${PATTERNED} ) {
    float r = length( vOn - vec2( 0.5, 0.0 ) ); float bands = sin( r * 17.0 );
    ink = mix( vTint, vOther, smoothstep( 0.55, 0.95, bands ) ) * smoothstep( 1.02, 0.86, r + 0.35 * abs( vOn.x - 0.5 ) ); ink += vOther * smoothstep( 0.09, 0.05, abs( r - 0.66 ) ) * 0.25; through = 0.9;
  } else if ( skin == ${CRYSTAL} ) { ink = mix( vTint * 0.5, vOther, smoothstep( 0.2, 0.9, 0.5 + 0.5 * sin( vAt.y * 90.0 + dot( n, vec3( 9.0, 4.0, 7.0 ) ) ) ) * 0.5 ); gloss = 3.4; through = 0.9; }
  else if ( skin == ${MOSS} ) { float a = mist( vAt * 90.0 ), b = mist( vAt * 330.0 ); ink = mix( vTint * 0.35, vOther, a * a * 1.1 ) * ( 0.45 + 1.0 * b ); gloss = 0.05; through = 0.2; n = normalize( n + 0.9 * ( vec3( mist( vAt * 260.0 ), 0.5, mist( vAt * 260.0 + 9.0 ) ) - 0.5 ) ); }
  else if ( skin == ${BARK} ) { float a = cloud( vec2( vOn.x * 40.0, vOn.y * 9.0 ) ); ink = mix( vTint * 0.4, vOther, a * a ); gloss = 0.15; }
  float power = skin == ${MOSS} ? 8.0 : 46.0;
  vec3 key = normalize( keyAt - vAt );
  vec3 got = ink * ( sky * ( 0.55 + 0.45 * n.y ) + keyTint * 0.5 * max( dot( n, key ), 0.0 ) );
  // Lit from the foot, by its own light: through what is thin, and round the edge of what is thick.
  float under = clamp( 0.62 - 0.55 * n.y, 0.0, 1.0 );
  got += ink * mix( vec3( 1.0 ), vOther, 0.35 ) * ( under + through ) * 0.40 + mix( vTint, vOther, 0.6 ) * rim * 0.24 * step( float( skin ), 11.0 );
  got += keyTint * gloss * 0.35 * pow( max( dot( n, normalize( key + eye ) ), 0.0 ), power );
  if ( skin == ${EYE} ) got += vec3( 1.0 ) * smoothstep( 0.955, 0.975, dot( n, normalize( vec3( -0.42, 0.62, 0.7 ) ) ) );
  if ( skin == ${FIRE} ) { float f = mist( vFrom * 120.0 + vec3( 0.0, - time * 1.3, time * 0.4 ) ); got = mix( vTint, vOther, smoothstep( 0.3, 0.72, f ) ) * ( 0.5 + 0.55 * face ); }
  if ( skin == ${STORM} ) { float beat = floor( time * 3.0 ), on = step( 0.9, dots( vec2( beat, 2.7 ) ) ); got = mix( vTint, vOther, 0.35 + 0.5 * n.y ) * ( 0.5 + 0.5 * mist( vAt * 80.0 + time * 0.2 ) ) + vec3( 0.8, 0.85, 1.0 ) * on * ( 0.3 + face ) * 0.8; }
  got += ink * own;
  if ( way == ${GLOWER} || way == ${FACING} ) got *= 0.75 + 0.35 * sin( time * 1.3 + vWhat.y * 40.0 );
  gl_FragColor = vec4( got, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
// The air in a cloche: its light hanging low, and the breath of what lives there standing in beads on the glass.
const AIR_FRAGMENT = (noise) => `
uniform float time;
varying vec3 vTint; varying vec3 vOther; varying vec4 vWhat; varying float vSkin;
varying vec3 vAt; varying vec3 vFace; varying vec3 vOwn; varying vec3 vFrom; varying vec3 vEye; varying vec2 vOn;
${noise}
void main() {
  float face = max( dot( normalize( vFace ), normalize( vEye - vAt ) ), 0.0 ), up = vFrom.y / vWhat.w;
  float hang = exp( - up * 3.2 ) * pow( face, 1.6 ) * ( 0.75 + 0.5 * cloud( vec2( vFrom.x * 30.0 + time * 0.12, up * 5.0 - time * 0.07 ) ) );
  vec2 g = vec2( atan( vFrom.x, vFrom.z ) * vWhat.z, vFrom.y ) * 210.0; g.y += 0.6 * dots( vec2( floor( g.x ), 1.0 ) );
  vec2 c = fract( g ) - 0.5; float pick = dots( floor( g ) + vWhat.y * 31.0 );
  float r = 0.38 * pick * pick, wet = smoothstep( 0.35, 0.8, cloud( vec2( g.x * 0.045 + vWhat.y * 20.0, up * 3.0 ) ) ) * smoothstep( 0.08, 0.5, up );
  float bead = smoothstep( r, r * 0.55, length( c ) ) * step( 0.55, pick ) * wet * ( 0.35 + 0.9 * smoothstep( 0.12, -0.05, length( c - vec2( -0.08, 0.1 ) ) ) );
  gl_FragColor = vec4( vTint * hang * 0.24 + mix( vTint, vec3( 1.0 ), 0.6 ) * ( bead * 0.30 + wet * 0.018 ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// A leaf "long" up from its foot and "wide" across, folded on its rib, bent forward (toward z) as it goes.
function blade(long, wide, bend = 0.6, fold = 0.25, rows = 3, shape = 0.8) {
  const [position, uv, index] = [[], [], []];
  let [y, z] = [0, 0];
  for (let j = 0; j <= rows; j += 1) {
    const v = j / rows, a = bend * v, half = (wide / 2) * (j === rows ? 0 : rows === 1 ? 1 : Math.sin(Math.PI * Math.min(1, 0.06 + 0.94 * v ** shape)) ** 0.8);
    if (j) { y += (long / rows) * Math.cos(a); z += (long / rows) * Math.sin(a); }
    for (const s of [-1, 0, 1]) { position.push(s * half, y - Math.abs(s) * half * fold * Math.sin(a), z + Math.abs(s) * half * fold); uv.push(0.5 + s * 0.5, v); }
    if (j) for (const s of [0, 1]) { const k = (j - 1) * 3 + s; index.push(k, k + 1, k + 4); if (j < rows || s === 0) index.push(k, k + 4, k + 3); else index.push(k, k + 4, k + 3); }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  made.computeVertexNormals();
  return made;
}
// A stalk that thins to its end.
function stalk(points, thick, thin = thick * 0.45, segs = 7, sides = 4) {
  const made = swept(points, 1, segs, sides), p = made.attributes.position, uv = made.attributes.uv, curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q))), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) { const u = uv.getX(i), r = thick + (thin - thick) * u; curve.getPointAt(Math.min(1, u), c); p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r); }
  return made;
}
const lump = (r) => new THREE.OctahedronGeometry(r, 0);
// A bead: a disc that always faces whoever looks, and is shaded as a ball.
const bead = (r, sides = 6) => new THREE.CircleGeometry(r, sides);
// An eyeball's front, looking out along z.
const eyeball = (r, sides = 12) => new THREE.SphereGeometry(r, sides, 4, 0, TAU, 0, Math.PI * 0.6).rotateX(Math.PI / 2);
const smooth = (geometry) => { const { position, normal } = geometry.attributes; const v = new THREE.Vector3(); for (let i = 0; i < position.count; i += 1) { v.fromBufferAttribute(position, i).normalize(); normal.setXYZ(i, v.x, v.y, v.z); } return geometry; };
const drop = (r) => smooth(new THREE.OctahedronGeometry(r, 0));

///////////////
// Who lives there
///////////////

// Each stands on the soil about y = 0 and is drawn with a(geometry, place, turn, size, how): how is
// { way, seed, much, glow, skin, tint, other, foot }.
const KRYNOID = (a) => {
  for (const [q, [x, z, t]] of [[-0.036, 0.02, 0.35], [0.05, -0.03, -0.3]].entries()) {
    const at = [x, 0.052, z], how = { way: BREATHE, seed: 0.13 + q * 0.4, much: 0.035, foot: at };
    a(ball(0.047, 11), at, [0.15, t, t * 0.6], [1, 1.28, 0.95], { ...how, skin: BARK, tint: '#4E6A1E', other: '#A8C04A' });
    // The split down it, and what is awake inside.
    a(ball(0.036, 8), [at[0] + Math.sin(t * -1) * 0.004, at[1], at[2] + 0.0135], [0.15, t * 0.6, 0.12], [0.3, 1.25, 1], { ...how, skin: FIRE, tint: '#FF2408', other: '#FFC21C' });
    for (let k = 0; k < fewer(28); k += 1) {
      const y = 1 - (2 * (k + 0.5)) / 28, g = k * 2.4, w = Math.sqrt(1 - y * y), d = [Math.cos(g) * w, y, Math.sin(g) * w];
      if (d[2] > 0.72) continue;
      a(new THREE.ConeGeometry(0.0058, 0.025, 3, 1, true).translate(0, 0.0105, 0), [at[0] + d[0] * 0.046, at[1] + d[1] * 0.06, at[2] + d[2] * 0.044], [Math.atan2(d[2], Math.max(0.05, d[1])) * (d[1] < 0 ? 1.6 : 1), 0, -Math.atan2(d[0], Math.max(0.05, d[1])) * (d[1] < 0 ? 1.6 : 1)], 1, { ...how, tint: '#6E7A24', other: '#E8D27A' });
    }
  }
  for (const [k, p] of [[[-0.02, 0.09, 0.03], [-0.06, 0.17, 0.06], [-0.015, 0.23, 0.095], [0.035, 0.255, 0.09]], [[0.055, 0.09, -0.02], [0.1, 0.16, 0.0], [0.075, 0.245, 0.03], [0.02, 0.29, 0.0], [-0.03, 0.27, 0.01]], [[0.02, 0.02, 0.05], [0.055, 0.012, 0.09], [0.088, 0.03, 0.055], [0.092, 0.08, 0.025]]].entries()) a(stalk(p, 0.0085, 0.0014, 11, 4), [0, 0, 0], [0, 0, 0], 1, { way: REACH, seed: k * 0.31, much: 0.016, skin: SPOTS, tint: '#4A6E18', other: '#E0502A', foot: [0, 0, 0], glow: 0.15 });
};
const SILVER_TREE = (a) => {
  const how = { skin: BARK, tint: '#5A4A44', other: '#C8B8AC', way: SWAY, much: 0.03, foot: [0, 0, 0] };
  const trunk = [[0.02, -0.005, 0], [0.012, 0.05, 0.008], [-0.022, 0.1, 0], [-0.008, 0.16, -0.006], [0.02, 0.21, 0]];
  a(stalk(trunk, 0.0135, 0.004, 9, 6), [0, 0, 0], [0, 0, 0], 1, how);
  for (const t of [0.4, 2.2, 4.4]) a(stalk([[0.02, 0.012, 0], [0.02 + Math.cos(t) * 0.022, 0.006, Math.sin(t) * 0.022], [0.02 + Math.cos(t) * 0.05, -0.006, Math.sin(t) * 0.05]], 0.008, 0.002, 4, 4), [0, 0, 0], [0, 0, 0], 1, how);
  const boughs = [[0.075, 0.09, 0.05, 0.3], [0.1, -0.075, 0.03, 0.5], [0.13, -0.09, -0.04, 0.2], [0.15, 0.085, -0.03, 0.4], [0.17, -0.05, 0.05, 0.6], [0.2, 0.075, 0.03, 0.4], [0.21, 0.02, -0.05, 0.6], [0.21, 0.0, 0.02, 1.4]];
  const curve = new THREE.CatmullRomCurve3(trunk.map((q) => new THREE.Vector3(...q)));
  for (const [k, [y, x, z, lift]] of boughs.entries()) {
    const from = curve.getPoint(Math.min(1, y / 0.21)), end = [from.x + x * 0.74, y + 0.035 * (0.6 + lift), from.z + z * 0.8];
    a(stalk([[from.x, y, from.z], [from.x + x * 0.5, y + 0.03 * lift + 0.012, from.z + z * 0.55], end], 0.0045, 0.0014, 4, 3), [0, 0, 0], [0, 0, 0], 1, how);
    for (let q = 0; q < fewer(13); q += 1) {
      const u = 0.35 + 0.65 * chance(k * 17 + q), w = 0.026;
      a(blade(0.025 + 0.009 * chance(q + k * 3), 0.0135, 0.7, 0.35, 2), [from.x + x * 0.88 * u + (chance(q * 3 + k) - 0.5) * w * 1.6, y + (end[1] - y) * u + (chance(q * 5 + k) - 0.35) * w, from.z + z * 0.88 * u + (chance(q * 7 + k) - 0.5) * w * 1.6], [chance(q + k * 9) * 2.2 - 0.6, q * 2.4, (chance(q * 11) - 0.5) * 1.6], 1, { ...how, skin: SILVER, tint: '#8C98A6', other: '#FFB86A', seed: 0 });
    }
  }
  // Red grass, and what the tree has let fall on it.
  for (let q = 0; q < fewer(48); q += 1) { const [t, r] = [q * 2.4, 0.106 * Math.sqrt((q + 0.5) / 48)]; a(blade(0.024 + 0.016 * chance(q), 0.0052, 0.8, 0.1, 1), [Math.cos(t) * r, -0.004 - r * r * 0.9, Math.sin(t) * r], [0, chance(q * 3) * TAU, 0], 1, { way: SWAY, much: 1.6, seed: chance(q * 9), skin: PLAIN, tint: q % 3 ? '#B01A10' : '#7A0C12', other: '#FF7A3C', glow: 0.12 }); }
};
const DRIFTERS = (a) => {
  for (const [k, [x, z, h, t]] of [[0, 0, 0.09, 0.05], [0.028, 0.012, 0.06, 0.4], [-0.026, 0.01, 0.07, -0.42], [0.01, -0.03, 0.075, -0.1], [0.05, 0.03, 0.036, 0.75], [-0.05, 0.034, 0.04, -0.8], [-0.012, 0.042, 0.045, 0.1]].entries()) a(turned([[0, -0.01], [0.0125, 0], [0.0135, h * 0.72], [0, h]], 6), [x, 0, z], [t * 0.5, k, -t], 1, { skin: CRYSTAL, tint: '#0A34E0', other: '#8CE0FF', glow: 0.35, way: GLOWER, seed: k * 0.17 });
  for (const [k, [x, y, z, r]] of [[-0.03, 0.225, 0.015, 0.042], [0.052, 0.165, 0.03, 0.03], [0.035, 0.285, -0.02, 0.026]].entries()) {
    const at = [x, y, z], how = { way: DRIFT, seed: k * 0.37 + 0.1, much: 0.013, foot: at, glow: 0.12 };
    a(turned([[r * 0.5, r * 0.02], [r * 0.93, -r * 0.1], [r, r * 0.12], [r * 0.9, r * 0.46], [r * 0.6, r * 0.76], [0, r * 0.9]], 14), at, [0, 0, 0], 1, { ...how, skin: SPOTS, tint: '#1C54E0', other: '#C8ECFF' });
    a(ball(r * 0.34, 6), [x, y + r * 0.4, z], [0, 0, 0], 1, { ...how, skin: FIRE, tint: '#8CC8FF', other: '#FFFFFF' });
    for (let q = 0; q < fewer(6); q += 1) { const t = (q / 6) * TAU, l = r * (1.9 + 1.5 * chance(q + k)); a(stalk([[Math.cos(t) * r * 0.85, 0, Math.sin(t) * r * 0.85], [Math.cos(t) * r * 0.7, -l * 0.35, Math.sin(t) * r * 0.7], [Math.cos(t + 0.4) * r * 0.8, -l * 0.7, Math.sin(t + 0.4) * r * 0.8], [Math.cos(t + 0.9) * r * 0.5, -l, Math.sin(t + 0.9) * r * 0.5]], 0.0021, 0.0007, 5, 3), at, [0, 0, 0], 1, { ...how, skin: PLAIN, tint: '#2C74E8', other: '#C8F0FF', glow: 0.35 }); }
  }
};
const WATCHER = (a) => {
  for (let q = 0; q < fewer(22); q += 1) { const t = q * 2.4, low = q < 12; a(blade(low ? 0.1 : 0.078, low ? 0.056 : 0.04, low ? 1.1 : 0.9, 0.3, 3), [Math.cos(t) * 0.012, 0.0, Math.sin(t) * 0.012], [low ? 0.62 : 0.22, t, 0, 'YXZ'], 1, { way: SWAY, much: 0.8, seed: q * 0.13, skin: LEAF, tint: q % 4 ? '#4A248C' : '#7A2490', other: '#F07AE0', foot: [0, 0, 0] }); }
  for (const [k, [x, y, z, r]] of [[0.0, 0.215, 0.02, 0.0245], [-0.062, 0.165, 0.035, 0.019], [0.066, 0.15, 0.03, 0.0205], [-0.034, 0.265, -0.012, 0.0145], [0.05, 0.235, -0.005, 0.016], [-0.078, 0.1, 0.052, 0.0135], [0.02, 0.105, 0.078, 0.0145]].entries()) {
    const at = [x, y, z], seed = 0.09 + k * 0.137;
    a(stalk([[x * 0.1, 0, z * 0.1], [x * 0.35 - 0.012, y * 0.45, z * 0.2], [x * 1.12, y * 0.82, z * 0.7 - 0.012], [x, y - r * 0.6, z - r * 0.7]], 0.0055, 0.0034, 7, 3), [0, 0, 0], [0, 0, 0], 1, { skin: PLAIN, tint: '#5A2478', other: '#E07AD0' });
    a(eyeball(r), at, [0, 0, 0], 1, { way: LOOK, seed, skin: EYE, tint: ['#D88A0A', '#1CA858', '#C8381C', '#2C8CE8'][k % 4], other: ['#FFE24A', '#C8FF5A', '#FFB02C', '#A8F4FF'][k % 4], glow: 0.05 });
    a(new THREE.SphereGeometry(r * 1.09, 9, 3, 0, TAU, 0, Math.PI * 0.5), at, [0, 0, 0], 1, { way: LID, seed, much: 0.72 - 0.25 * chance(k), skin: SPOTS, tint: '#5A1C8C', other: '#C85AE0' });
  }
};
const SNAPDRAGON = (a) => {
  for (const [k, [x, y, z, yaw, r]] of [[-0.004, 0.175, 0.012, 0.15, 0.027], [-0.036, 0.115, 0.022, -0.5, 0.021], [0.036, 0.125, 0.018, 0.55, 0.0225]].entries()) {
    const seed = 0.1 + k * 0.31;
    a(stalk([[x * 0.1, 0, 0], [x * 0.6 + 0.008, y * 0.5, -0.012], [x - Math.sin(yaw) * r, y, z - Math.cos(yaw) * r]], 0.0036, 0.0024, 7, 4), [0, 0, 0], [0, 0, 0], 1, { skin: PLAIN, tint: '#3C7A1C', other: '#C8E84A' });
    a.in([x, y, z], [0, yaw, 0], () => {
      const jaw = (up) => { const g = new THREE.SphereGeometry(r, 10, 3, 0, TAU, 0, Math.PI / 2).scale(0.72, up > 0 ? 0.72 : 0.5, 1.25).translate(0, 0, r * 0.7); return up > 0 ? g : g.rotateZ(Math.PI); };
      for (const up of [1, -1]) {
        const how = { way: JAW, seed, much: -up * 0.55, foot: [0, 0, -r * 0.4] };
        a(jaw(up), [0, up * 0.0006, 0], [0, 0, 0], 1, { ...how, skin: SPOTS, tint: up > 0 ? '#D0200E' : '#E0700E', other: up > 0 ? '#FFB02C' : '#FFE07A' });
        for (let q = 0; q < 7; q += 1) { const t = (q / 6 - 0.5) * 2.3; a(new THREE.ConeGeometry(0.0017, 0.0062, 3, 1, true), [Math.sin(t) * r * 0.66, -up * 0.0022, r * 0.7 + Math.cos(t) * r * 1.13], [up > 0 ? Math.PI : 0, 0, 0], 1, { ...how, tint: '#FFF4DC', other: '#FFFFFF', glow: 0.4 }); }
        if (up > 0) for (const e of [-1, 1]) { a(drop(r * 0.22), [e * r * 0.44, r * 0.55, r * 0.95], [0, 0, 0], 1, { ...how, tint: '#FFE07A', other: '#FFE04A', glow: 0.7 }); a(drop(r * 0.11), [e * r * 0.5, r * 0.6, r * 1.1], [0, 0, 0], 1, { ...how, tint: '#1A0A04', other: '#1A0A04' }); }
      }
      for (let q = 0; q < 8; q += 1) a(blade(r * 1.35, r * 0.85, -0.9, 0.2, 2), [0, 0, -r * 0.3], [0.45, 0, (q / 8) * TAU, 'ZXY'], 1, { skin: LEAF, tint: q % 2 ? '#B8240E' : '#E0560E', other: '#FFD03C', way: STILL });
      a(turned([[0, 0], [r * 0.34, r * 0.6], [r * 0.42, r * 1.1], [r * 0.2, r * 1.9], [0, r * 2.5]], 8).rotateX(Math.PI / 2), [0, 0, r * 1.2], [0, 0, 0], 1, { way: PUFF, seed, foot: [0, 0, r * 1.2], skin: FIRE, tint: '#FF5A0A', other: '#FFF0A0' });
    });
  }
  for (let q = 0; q < fewer(9); q += 1) a(blade(0.085, 0.021, 0.9, 0.35, 3), [0, 0, 0], [0.25 + 0.25 * (q % 3), q * 2.4, 0, 'YXZ'], 1, { way: SWAY, much: 0.7, seed: q * 0.2, skin: LEAF, tint: '#2C6A1C', other: '#B8E04A' });
};
const LODGINGS = (a) => {
  for (const [k, [x, z, h, r, lean]] of [[-0.012, -0.012, 0.135, 0.046, 0.06], [0.038, 0.022, 0.075, 0.03, -0.14], [-0.046, 0.03, 0.055, 0.0255, 0.15], [0.008, 0.052, 0.034, 0.018, 0.0], [0.046, -0.03, 0.105, 0.026, -0.1]].entries()) a.in([x, -0.003, z], [0, k * 0.2 - 0.2, lean], () => {
    const w = r * 0.42;
    a(turned([[w * 1.3, 0], [w * 0.86, h * 0.5], [w * 0.95, h * 0.9]], 9), [0, 0, 0], [0, 0, 0], 1, { skin: PLAIN, tint: '#A88C5C', other: '#FFC87A' });
    a(turned([[w * 0.9, h * 0.86], [r * 0.95, h * 0.87], [r, h * 0.9], [r * 0.86, h * 0.9 + r * 0.42], [r * 0.5, h * 0.9 + r * 0.72], [0, h * 0.9 + r * 0.82]], 13), [0, 0, 0], [0, 0, 0], 1, { skin: SPOTS, tint: ['#B8160E', '#0E7468', '#C06C0E', '#8C1C6E', '#2440B0'][k], other: '#E8D8B0', seed: chance(k) });
    // Its door, its windows with somebody at home, a pipe that smokes.
    a(new THREE.CircleGeometry(w * 0.42, 8).scale(1, 1.5, 1), [0, w * 0.6, w * 1.16], [-0.14, 0, 0], 1, { tint: '#5A2C10', other: '#C87A2C' });
    a(drop(w * 0.08), [w * 0.2, w * 0.6, w * 1.2], [0, 0, 0], 1, { tint: '#FFC84A', other: '#FFF0B0', glow: 0.6 });
    for (const [t, up] of [[0.75, 0.46], [-0.7, 0.56], [0.1, 0.72], [-0.35, 0.3]].slice(0, h > 0.07 ? 4 : 1)) a(new THREE.CircleGeometry(w * 0.26, 6), [Math.sin(t) * w * 0.98, h * up, Math.cos(t) * w * 0.98], [0, t, 0], 1, { way: GLOWER, seed: chance(k * 3 + t), tint: '#FFB82C', other: '#FFE07A', glow: 1.2 });
    if (k < 3) { a(rod(w * 0.15, r * 0.7, 6), [r * 0.5, h * 0.9 + r * 0.8, -r * 0.1], [0, 0, -0.1], 1, { tint: '#6A3A22', other: '#A86A3C' }); for (let q = 0; q < 3; q += 1) a(drop(0.0052), [r * 0.52, h * 0.9 + r * 1.2, -r * 0.1], [0, 0, 0], 1, { way: RISE, seed: q * 0.0457 + k * 0.1, much: 0.13, tint: '#6A5A4C', other: '#B0A494' }); }
  });
  for (let q = 0; q < fewer(26); q += 1) { const t = q * 2.4, r = 0.07 * Math.sqrt((q + 0.5) / 26); a(blade(0.018 + 0.01 * chance(q), 0.0055, 0.9, 0.1, 1), [Math.cos(t) * r, -0.004, Math.sin(t) * r], [0, chance(q * 3) * TAU, 0], 1, { tint: '#3C7014', other: '#B8D84A' }); }
};
const FLUTTERWORT = (a) => {
  a(stalk([[0, 0, 0], [0.012, 0.06, 0.004], [-0.006, 0.12, 0], [0.006, 0.19, 0]], 0.004, 0.002, 9, 5), [0, 0, 0], [0, 0, 0], 1, { tint: '#3C7A3C', other: '#A8F0A0', way: SWAY, much: 0.4 });
  for (let q = 0; q < 10; q += 1) a(blade(0.056 - q * 0.002, 0.024, 0.9, 0.3, 3), [0, 0.006 + q * 0.011, 0], [0.5, q * 2.4, 0, 'YXZ'], 1, { way: SWAY, much: 0.6, foot: [0, 0, 0], seed: 0, skin: LEAF, tint: '#1C6A44', other: '#8CE0A8' });
  for (let k = 0; k < 9; k += 1) {
    const t = k * 2.4, y = 0.075 + k * 0.0145, x = Math.cos(t) * 0.027, z = Math.sin(t) * 0.027, [ink, edge] = [['#FF4A8C', '#FFE0A0'], ['#FF9A1C', '#FFF4C0'], ['#B85AFF', '#FFC8F4'], ['#1CC8E8', '#E0FFF4']][k % 4], how = { way: WING, seed: 0.05 + k * 0.111, much: 0.032, foot: [x, y, z], glow: 0.15 };
    a(stalk([[0, y - 0.016, 0], [x * 0.6, y - 0.006, z * 0.6], [x, y - 0.002, z]], 0.0013, 0.0008, 3, 3), [0, 0, 0], [0, 0, 0], 1, { tint: '#3C7A3C', other: '#A8F0A0' });
    a(drop(0.0026), [x, y, z], [0, 0, 0], [0.8, 0.8, 3.4], { ...how, tint: '#2A1420', other: '#8C5A6A', glow: 0 });
    for (const s of [-1, 1]) { a(blade(0.0215, 0.02, 0, 0, 3, 1.3), [x, y, z + 0.001], [Math.PI / 2, 0, -s * 1.05], 1, { ...how, skin: PATTERNED, tint: ink, other: edge }); a(blade(0.0155, 0.0165, 0, 0, 3, 1.2), [x, y, z - 0.001], [Math.PI / 2, 0, -s * 2.1], 1, { ...how, skin: PATTERNED, tint: ink, other: edge }); }
  }
};
const ARGUER = (a) => {
  const ribbed = (r, h, sides = 24, rows = 9) => { const g = new THREE.SphereGeometry(1, sides, rows), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const t = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.13 * Math.cos(t * 8); p.setXYZ(i, p.getX(i) * r * k, p.getY(i) * h, p.getZ(i) * r * k); } g.computeVertexNormals(); return g; };
  const spines = (at, r, h, n, how) => { for (let q = 0; q < n; q += 1) { const t = ((q % 8) / 8) * TAU, v = -0.55 + 1.5 * ((Math.floor(q / 8) + 0.5) / (n / 8)), w = Math.sqrt(Math.max(0.05, 1 - v * v)); for (const e of [-0.5, 0.5]) a(new THREE.ConeGeometry(0.0009, 0.013, 3, 1, true).translate(0, 0.0055, 0), [at[0] + Math.cos(t) * r * 1.1 * w, at[1] + v * h, at[2] + Math.sin(t) * r * 1.1 * w], [0, -t + e, -Math.PI / 2 + v * 0.7, 'YXZ'], 1, { ...how, tint: '#FFE8B0', other: '#FFFFFF', glow: 0.35 }); } };
  const body = { way: BREATHE, seed: 0.3, much: 0.012, foot: [0, 0.06, 0] };
  a(ribbed(0.041, 0.068, 32, 7), [0, 0.062, 0], [0, 0, 0], 1, { ...body, tint: '#1C5A3C', other: '#8CC870' });
  spines([0, 0.062, 0], 0.041, 0.068, fewer(32), body);
  for (const [s, y, up] of [[-1, 0.066, 0.062], [1, 0.045, 0.05]]) {
    const how = { way: BREATHE, seed: 0.6 + s * 0.2, much: 0.05, foot: [s * 0.04, y, 0] }, at = [s * 0.066, y + up * 0.62, 0.004];
    a(stalk([[s * 0.03, y, 0], [s * 0.057, y - 0.002, 0.003], [s * 0.067, y + 0.018, 0.004]], 0.0105, 0.0105, 6, 8), [0, 0, 0], [0, 0, 0], 1, { ...how, tint: '#1C5A3C', other: '#8CC870' });
    a(ribbed(0.0145, up * 0.55, 16, 5), at, [0, 0, 0], 1, { ...how, tint: '#1E6040', other: '#8CC870' });
    spines(at, 0.0145, up * 0.55, fewer(8), how);
  }
  // Its flower, worn like a hat, and two dark looks from between its ribs.
  for (let q = 0; q < 15; q += 1) a(blade(0.032, 0.011, q < 8 ? 1.1 : 0.4, 0.2, 3), [0, 0.128, 0], [q < 8 ? 0.75 : 0.35, q * 0.785 + (q < 8 ? 0 : 0.4), 0, 'YXZ'], 1, { ...body, skin: LEAF, tint: '#E82C84', other: '#FFD860' });
  a(ball(0.0065, 8), [0, 0.136, 0], [0, 0, 0], 1, { tint: '#FFD23C', other: '#FFF4B0', glow: 0.9 });
  for (const e of [-1, 1]) { a(eyeball(0.0062, 9), [e * 0.0145, 0.083, 0.0395], [0, 0, 0], 1, { way: LOOK, seed: 0.42, skin: EYE, tint: '#E8B01C', other: '#FFF08A', glow: 0.15 }); a(new THREE.SphereGeometry(0.0069, 8, 3, 0, TAU, 0, Math.PI * 0.5), [e * 0.0145, 0.083, 0.0395], [0, 0, 0], 1, { way: LID, seed: 0.42, much: 0.05, tint: '#184A30', other: '#5A9A5A' }); }
};
const DEWLIGHT = (a) => {
  for (let k = 0; k < fewer(9); k += 1) {
    const t = k * 2.4, l = 0.062 + 0.02 * chance(k), up = 0.25 + 0.125 * k, how = { way: REACH, seed: k * 0.11, much: 0.006, foot: [0, 0, 0] };
    const points = line(7, (u) => { const c = 1.9 * u * u; return [Math.cos(t) * (0.006 + l * u * Math.cos(up) * (1 - 0.32 * c * u)), 0.004 + l * 1.55 * u * Math.sin(up) + 0.012 * u - 0.016 * c * u * (k % 2 ? 1 : -0.3), Math.sin(t) * (0.006 + l * u * Math.cos(up) * (1 - 0.32 * c * u))]; });
    a(stalk(points, 0.0038, 0.002, 7, 3), [0, 0, 0], [0, 0, 0], 1, { ...how, tint: '#A0142E', other: '#FF7A4A' });
    const curve = new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)));
    for (let q = 0; q < fewer(7); q += 1) {
      const p = curve.getPointAt(0.42 + 0.58 * (q / 6)), g = q * 2.4 + k, d = [Math.cos(g) * 0.0085, 0.0045 + 0.004 * chance(q), Math.sin(g) * 0.0085];
      a(blade(Math.hypot(...d), 0.0013, 0, 0, 1), [p.x, p.y, p.z], [Math.acos(d[1] / Math.hypot(...d)), g > 0 ? Math.PI / 2 - g : 0, 0, 'YXZ'], 1, { tint: '#D83C4A', other: '#FFA07A', glow: 0.2 });
      a(bead(0.0036), [p.x + d[0], p.y + d[1], p.z + d[2]], [0, 0, 0], 1, { way: FACING, seed: chance(q + k * 9), skin: PLAIN, tint: '#2CF0B0', other: '#D8FFF0', glow: 0.75 });
    }
  }
};
const FIRST_STAR = (a) => {
  const top = [0.004, 0.158, 0];
  a(stalk([[0, 0, 0], [-0.012, 0.045, 0.003], [0.01, 0.1, 0], [0.004, 0.14, 0]], 0.0042, 0.0024, 9, 5), [0, 0, 0], [0, 0, 0], 1, { tint: '#2C7A5A', other: '#C8FFD8' });
  for (let q = 0; q < 8; q += 1) a(blade(0.058, 0.024, 0.9, 0.3, 3), [q < 5 ? 0 : -0.002, q < 5 ? 0.004 : 0.055, 0], [q < 5 ? 0.55 : 0.4, q * 2.4, 0, 'YXZ'], 1, { way: SWAY, much: 0.8, seed: q * 0.2, foot: [0, 0, 0], skin: LEAF, tint: '#1C7A5A', other: '#FFE08A' });
  for (let q = 0; q < 7; q += 1) a(blade(0.026, 0.01, -0.5, 0.2, 3), [0.004, 0.138, 0], [0.85, (q / 7) * TAU, 0, 'YXZ'], 1, { skin: LEAF, tint: '#C8501C', other: '#FFE8B0' });
  a(ball(0.0155, 12), top, [0, 0, 0], 1, { way: BREATHE, seed: 0.2, much: 0.05, skin: FIRE, tint: '#FFA01C', other: '#FFFBE0', glow: 0 });
  for (let q = 0; q < 14; q += 1) { const y = 1 - (2 * (q + 0.5)) / 14, t = q * 2.4, w = Math.sqrt(1 - y * y), d = [Math.cos(t) * w, y, Math.sin(t) * w]; a(new THREE.ConeGeometry(0.0028, 0.011, 3, 1, true), [top[0] + d[0] * 0.018, top[1] + d[1] * 0.018, top[2] + d[2] * 0.018], [0, -Math.atan2(d[2], d[0]), -Math.PI / 2 + Math.asin(y), 'YXZ'], 1, { way: BREATHE, seed: chance(q), much: 0.22, foot: top, skin: FIRE, tint: '#FFB02C', other: '#FFF4B0' }); }
  // Its planets, no bigger than seeds.
  for (const [k, [r, size, much, ink, light]] of [[0.029, 0.0032, 1.5, '#C85A2C', '#FFB07A'], [0.041, 0.0050, 0.9, '#2C8CD8', '#C8F4FF'], [0.056, 0.0072, 0.5, '#D8A05A', '#FFE8C0']].entries()) {
    const how = { way: ORBIT, seed: 0.2 + k * 0.29, much, foot: top }, y = top[1] + 0.004 * (k - 1);
    a(ball(size, 8), [top[0] + r, y, top[2]], [0, 0, 0], 1, { ...how, skin: PLAIN, tint: ink, other: light, glow: 0.3 });
    if (k === 2) a(new THREE.RingGeometry(size * 1.35, size * 2.1, 18, 1), [top[0] + r, y, top[2]], [1.25, 0.2, 0], 1, { ...how, tint: '#E8C88A', other: '#FFF4D8', glow: 0.5 });
    if (!LOW) a(new THREE.RingGeometry(r - 0.0003, r + 0.0003, 36, 1).rotateX(Math.PI / 2), [top[0], y, top[2]], [0, 0, 0], 1, { tint: '#8C6A2C', other: '#FFE0A0', glow: 0.2 });
  }
};
const RAIN_BELLS = (a) => {
  for (const [k, [x, z, h]] of [[-0.034, 0.018, 0.085], [0.034, 0.022, 0.075], [0.0, -0.022, 0.105], [-0.012, 0.045, 0.055], [0.045, -0.016, 0.092], [-0.046, -0.014, 0.068]].entries()) {
    const at = [x * 1.25, h - 0.012, z * 1.25], r = 0.0125 + 0.002 * (k % 3);
    a(stalk([[x * 0.2, 0, z * 0.2], [x * 0.55, h * 0.75, z * 0.5], [x, h + 0.006, z], [at[0], h, at[2]]], 0.0022, 0.0011, 7, 3), [0, 0, 0], [0, 0, 0], 1, { tint: '#3C6A7A', other: '#A8F0F0' });
    a(turned([[r * 1.35, -r * 1.5], [r * 1.05, -r * 1.25], [r * 0.8, -r * 0.6], [r * 0.62, 0], [0, r * 0.35]], 9), at, [Math.sin(k) * 0.25, 0, x * 5], 1, { way: BREATHE, seed: chance(k), much: 0.05, skin: LEAF, tint: '#3458D8', other: '#C8D8FF', glow: 0.15 });
    a(bead(r * 0.33), [at[0], at[1] - r * 1.35, at[2]], [0, 0, 0], 1, { way: FACING, seed: chance(k + 5), tint: '#FFF0A0', other: '#FFFFFF', glow: 1.1 });
  }
  for (let q = 0; q < 9; q += 1) a(blade(0.07, 0.0105, 1.0, 0.3, 3), [0, 0, 0], [0.15 + 0.2 * (q % 3), q * 2.4, 0, 'YXZ'], 1, { way: SWAY, much: 0.9, seed: q * 0.2, foot: [0, 0, 0], skin: LEAF, tint: '#1A5A5E', other: '#7AD8C8' });
  for (const [x, y, z, r] of [[0, 0.196, 0, 0.027], [-0.029, 0.189, 0.006, 0.02], [0.03, 0.19, 0.004, 0.0215], [0.012, 0.205, 0.016, 0.02], [-0.014, 0.206, -0.012, 0.021], [0.006, 0.188, 0.024, 0.017]]) a(ball(r, 8), [x, y, z], [0, 0, 0], [1, 0.72, 1], { way: BREATHE, seed: chance(x * 90), much: 0.05, skin: STORM, tint: '#343C58', other: '#A8B4D0' });
  for (let q = 0; q < fewer(22); q += 1) { const t = q * 2.4, r = 0.05 * Math.sqrt((q + 0.5) / 22); a(drop(0.0013), [Math.cos(t) * r, 0.168, Math.sin(t) * r], [0, 0, 0], 1, { way: RISE, seed: chance(q * 3), much: -1.15, tint: '#A8D8FF', other: '#FFFFFF', glow: 0.7 }); }
};

// In the order they stand: four great ones on the bench, seven on the shelf over it. What it is, what
// its card says, its light, and the ground it stands in.
const GREAT = [
  [KRYNOID, 'Krynoid pods.|Never lift the glass', '#FF5A1C', ['#2A1E10', '#6A7A2C'], 'strapped'],
  [SILVER_TREE, 'Silver leaf,|from home', '#FF9A3C', ['#4A0E0A', '#B02A14']],
  [DRIFTERS, 'Metebelis drifters.|Feed: moonlight', '#3C8CFF', ['#0A1A3C', '#2C5AA8']],
  [WATCHER, 'It was here|when I got here', '#D85AFF', ['#1E0E2A', '#5A2C7A']],
];
const SMALL = [
  [SNAPDRAGON, 'Snapdragon.|It does', '#FF7A1C', ['#241A0C', '#5A7A1C']],
  [LODGINGS, 'Rooms to let.|No bats', '#FFC04A', ['#1E2A0C', '#6A9A2C']],
  [RAIN_BELLS, 'Makes its|own weather', '#6AA8FF', ['#0C2028', '#2C7A6A']],
  [FIRST_STAR, 'A star,|first year', '#FFB83C', ['#10142A', '#3C4A8C']],
  [FLUTTERWORT, 'Flutterwort.|Count them: nine', '#FF6AB0', ['#14240E', '#4A8A3C']],
  [ARGUER, 'Zolfa-Thura.|Do not answer', '#8CE84A', ['#4A3014', '#C89A4A']],
  [DEWLIGHT, 'That is|not dew', '#3CFFC0', ['#1E100E', '#7A2C2C']],
];

// What lives in a case, its skins and its air among that case's stuffs.
function living(s, time) {
  const own = { time, sky: s.uniforms.sky, keyAt: s.uniforms.keyAt, keyTint: s.uniforms.keyTint };
  s.stuffOf('alive', new THREE.ShaderMaterial({ uniforms: own, vertexShader: ALIVE_VERTEX, fragmentShader: ALIVE_FRAGMENT(NOISE), side: THREE.DoubleSide }));
  s.stuffOf('air', new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: ALIVE_VERTEX, fragmentShader: AIR_FRAGMENT(NOISE), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 3);
  const a = (geometry, place, turnTo, size, { way = STILL, seed = 0, much = 0, glow = 0, skin = PLAIN, tint = '#FFFFFF', other = '#FFFFFF', foot = null } = {}) => { s.within('alive', geometry, place, turnTo, size, { tint, other, what: [way, seed, much, glow], unit: skin * (typeof size === 'number' ? size : size[0]), foot }); };
  a.in = s.in;
  return a;
}

export function pottingBench(parent, at, turn, time) {
  const wide = 2.36, deep = 0.32, up = 0.6, crown = 1.05;
  const s = showcase(parent, { name: 'greenhouse-bench', at, turn, low: [-wide / 2 + 0.04, 0, 0.02], high: [wide / 2 - 0.04, crown, deep], boards: [up - 0.024, crown], sky: '#6E7250', bounce: '#3A2E1A', keyTint: '#FFD08C', power: 0.95, fill: 0.75, lamps: LOW ? 11 : 16, key: [-1.3, 2.3, 1.9], time });
  const a = living(s, time);
  const cards = [...GREAT, ...SMALL].map(([, words]) => words);
  const more = ['String too short|to use', 'Seeds. Some|of them hatch'];
  s.sheet(1024, 1024, (pen) => { plateOn(pen, 0, 0, 1024, 150, 'CUTTINGS', 'TAKEN WITH PERMISSION, MOSTLY'); clayOn(pen, 0, 844, 500, 176); twineOn(pen, 512, 844, 250, 176); hessianOn(pen, 774, 844, 250, 176); [...cards, ...more].forEach((words, k) => ticketOn(pen, (k % 4) * 256, 160 + Math.floor(k / 4) * 170, 250, 164, k, words)); });
  const cell = (k) => { const [x, y] = [(k % 4) * 256, 160 + Math.floor(k / 4) * 170]; return [x / 1024, y / 1024, (x + 250) / 1024, (y + 164) / 1024]; };

  // The dresser: a worn top of four boards on turned legs, two drawers, a back of dark boards, a shelf, a head.
  const [oak, dark] = [stuff('walnut', { color: '#7A4E2A', rough: 0.42 }), stuff('mahogany', { color: '#4A2210' })];
  for (let k = 0; k < 4; k += 1) s.put(oak, block(wide, 0.045, 0.152, 0.007), [0, -0.0225, 0.078 + k * 0.156]);
  s.put(dark, block(wide - 0.12, 0.13, 0.024, 0.004), [0, -0.11, 0.585]);
  for (const x of [-0.62, 0.62]) {
    s.put(oak, block(0.46, 0.096, 0.02, 0.006), [x, -0.108, 0.6]);
    s.put('brass', turned([[0, 0.02], [0.012, 0.019], [0.016, 0.013], [0.007, 0.006], [0.011, 0]], 12).rotateX(Math.PI / 2), [x + 0.15, -0.108, 0.609]);
    s.print(cell(x < 0 ? 11 : 12), new THREE.PlaneGeometry(0.092, 0.05), [x - 0.05, -0.108, 0.6118]);
    s.put('brass', block(0.104, 0.062, 0.002, 0.0008), [x - 0.05, -0.108, 0.6102]);
  }
  for (const x of [-1, 1]) for (const z of [0.07, 0.56]) s.put(dark, turned([[0.036, 0], [0.04, 0.14], [0.026, 0.18], [0.045, 0.5], [0.026, 0.62], [0.044, 0.66], [0.044, 0.855]], 7), [x * (wide / 2 - 0.1), -0.9, z]);
  for (let k = 0; k < 3; k += 1) s.put(oak, block(wide - 0.16, 0.03, 0.17, 0.005), [0, -0.66, 0.14 + k * 0.18]);
  s.put({ color: '#120804', rough: 0.8 }, new THREE.PlaneGeometry(wide - 0.05, crown), [0, crown / 2, 0.004]);
  for (let k = 0; k < 13; k += 1) s.put(dark, new THREE.PlaneGeometry((wide - 0.05) / 13 - 0.004, crown), [-(wide - 0.05) / 2 + ((k + 0.5) * (wide - 0.05)) / 13, crown / 2, 0.018]);
  for (const x of [-1, 1]) { s.put(dark, block(0.036, crown, deep, 0.007), [x * (wide / 2 - 0.018), crown / 2, deep / 2]); s.put('brass', block(0.005, crown - 0.02, 0.004, 0.0015), [x * (wide / 2 - 0.018), crown / 2, deep + 0.0015]); }
  s.put(dark, block(wide - 0.07, 0.024, deep - 0.02, 0.005), [0, up - 0.012, deep / 2 + 0.004]);
  s.put('brass', block(wide - 0.074, 0.005, 0.004, 0.0015), [0, up - 0.012, deep - 0.004]);
  s.rail(-wide / 2 + 0.04, wide / 2 - 0.04, up, deep - 0.018, 0.21, 0.034);
  s.put(dark, block(wide + 0.02, 0.03, deep + 0.03, 0.007), [0, crown + 0.015, deep / 2 + 0.005]);
  s.put(dark, moulded([[0, 0], [0.014, 0.004], [0.02, 0.022], [0.04, 0.042], [0.05, 0.05], [0.05, 0.06], [0, 0.062]], wide + 0.06), [0, crown + 0.028, deep + 0.01]);
  s.put(dark, block(wide + 0.06, 0.03, deep + 0.04, 0.007), [0, crown + 0.075, deep / 2 + 0.01]);
  s.put(dark, block(0.66, 0.108, 0.02, 0.006), [0, crown + 0.062, deep + 0.058]);
  s.print([0, 0, 1, 150 / 1024], new THREE.PlaneGeometry(0.62, 0.091), [0, crown + 0.062, deep + 0.0695], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });

  // A cloche: a turned foot with a ring of light let into it, a brass band, the ground, the glass, the card.
  const cloche = ([draw, , light, [soil, moss], strapped], k, x, y, z, R, H, size) => {
    const r = R + 0.014, foot = 0.026 * size + 0.006, seat = foot + 0.012;
    s.put(k % 2 ? 'mahogany' : 'walnut', fronted([[r * 1.045, 0], [r * 1.03, foot * 0.6], [r * 0.975, foot * 0.82], [R, foot]], size > 1.2 ? 25 : 19), [x, y, z]);
    s.put('brass', fronted([[R + 0.008, foot], [R + 0.002, foot + 0.009]], size > 1.2 ? 25 : 19), [x, y, z]);
    s.put({ color: light, glow: 1.0, rough: 0.4 }, new THREE.RingGeometry(R * 0.93, R * 0.97, size > 1.2 ? 25 : 19, 1).rotateX(-Math.PI / 2), [x, y + foot + 0.003, z]);
    a(turned([[R * 0.9, 0], [R * 0.86, 0.007], [R * 0.6, 0.014], [0, 0.0165]], 12), [x, y + foot, z], [0, k, 0], 1, { skin: MOSS, tint: soil, other: moss, glow: 0.05 });
    for (let q = 0; q < fewer(3); q += 1) { const t = q * 2.4 + k, d = R * (0.45 + 0.35 * chance(q + k * 3)); a(drop(0.006 + 0.008 * chance(q * 3 + k)), [x + Math.cos(t) * d, y + foot + 0.008, z + Math.sin(t) * d], [q, k, 0], [1, 0.6, 1], { skin: MOSS, tint: soil, other: q % 2 ? moss : '#9A9088' }); }
    s.in([x, y + seat, z], [0, 0, 0], () => draw(a), size);
    const shape = [[R, 0], [R, H * 0.55], [R * 0.975, H * 0.68], [R * 0.9, H * 0.8], [R * 0.77, H * 0.89], [R * 0.58, H * 0.955], [R * 0.33, H * 0.992], [0, H]];
    s.within('air', fronted([0, 1, 3, 5, 7].map((q) => [shape[q][0] * 0.975, shape[q][1] * 0.985]), 18), [x, y + foot + 0.003, z], [0, 0, 0], 1, { tint: light, what: [0, chance(k * 7), R, H], unit: 1 });
    s.glass(fronted(shape, size > 1.2 ? 25 : 19), [x, y + foot + 0.003, z], [0, 0, 0], 1, light, 0.8);
    s.glass(turned([[0.009, 0], [0.0065, 0.009], [0.016, 0.02], [0.0145, 0.034], [0, 0.041]], 9), [x, y + foot + 0.003 + H * 0.996, z], [0, 0, 0], 1, light, 0.9);
    s.lamp([x, y + H * 0.4, z + 0.02], light, size > 1.2 ? 3.6 : 3.1, size > 1.2 ? 0.5 : 0.36);
    s.foot(x, y, z, R * 1.2);
    if (strapped) {                                    // this one is kept down
      for (const t of [0.5, 0.5 + Math.PI / 2]) s.put('brass', new THREE.TorusGeometry(1, 0.012, 3, 26, Math.PI).scale(R + 0.004, H + 0.004, R + 0.004), [x, y + foot, z], [0, t, 0]);
      s.put('steel', block(0.034, 0.03, 0.013, 0.004), [x + Math.cos(-0.5 - Math.PI / 2 + Math.PI) * (R + 0.012), y + foot + 0.045, z + (R + 0.012) * 0.88], [0, 0.5, 0]);
      s.put('steel', hoop(0.0105, 0.0028, 12, 5, Math.PI), [x + Math.cos(-0.5 - Math.PI / 2 + Math.PI) * (R + 0.012), y + foot + 0.06, z + (R + 0.012) * 0.88], [0, 0.5, 0]);
    }
    // Its card in a brass clip, leaning before it.
    const [w, h] = [0.098, 0.064].map((v) => v * (size > 1.2 ? 1.25 : 1)), [cx, cz] = [x - (size > 1.2 ? R * (k ? 0.35 : -0.3) : 0), z + r + (size > 1.2 ? 0.03 : 0.012)];
    if (size > 1.2) { s.print(cell(k), new THREE.PlaneGeometry(w, h), [cx, y + h * 0.5 + 0.003, cz], [-0.3, (chance(k) - 0.5) * 0.2, (chance(k + 4) - 0.5) * 0.05], 1, { glow: 0.06 }); s.put('brass', block(0.03, 0.012, 0.012, 0.003), [cx, y + 0.006, cz + 0.007]); }
    // On the shelf it hangs from the rail by a loop of wire.
    else { s.print(cell(k), new THREE.PlaneGeometry(w, h), [x, y - 0.004, deep + 0.003], [-0.12, 0, (chance(k + 4) - 0.5) * 0.07], 1, { glow: 0.06 }); for (const e of [-1, 1]) s.put('brass', new THREE.PlaneGeometry(0.0026, 0.024), [x + e * w * 0.36, y + 0.032, deep - 0.009], [-0.75, 0, 0]); }
  };
  GREAT.forEach((one, k) => cloche(one, k, [-0.86, -0.33, 0.2, 0.78][k], 0, [0.205, 0.225, 0.2, 0.215][k], 0.142, [0.37, 0.355, 0.39, 0.36][k], 1.24));
  SMALL.forEach((one, k) => cloche(one, k + 4, -0.978 + k * 0.326, up, 0.148 + 0.006 * (k % 2), 0.092, [0.262, 0.255, 0.268, 0.25, 0.272, 0.25, 0.258][k], 1.0));
  tools(s, a);
  return Object.assign(s, { meshes: s.done() });
}

///////////////
// The far seat
///////////////

// Two gardens kept in glass houses of their own, either side of the seat at the hall's end. "w" and "d"
// are half the ground they have.
const NIGHT_GARDEN = (a, w, d) => {
  for (let q = 0; q < fewer(56); q += 1) { const [x, z] = [(chance(q * 3) * 2 - 1) * w, (chance(q * 7) * 2 - 1) * d]; a(blade(0.03 + 0.035 * chance(q), 0.0062, 0.7, 0.1, 1), [x, 0.012, z], [0, chance(q * 5) * TAU, 0], 1, { way: SWAY, much: 2.2, seed: x * 1.4, tint: q % 3 ? '#0E4A5A' : '#143A7A', other: '#7AF0FF', glow: 0.1 }); }
  // White trees, bent the way the wind is there.
  for (const [k, [x, z, h]] of [[-0.13, -0.03, 0.2], [0.04, -0.06, 0.25], [0.15, 0.02, 0.15], [-0.04, 0.04, 0.12]].entries()) {
    const how = { way: SWAY, much: 0.35, seed: 0.2, foot: [x, 0, z] };
    a(stalk([[x, 0.005, z], [x + h * 0.06, h * 0.4, z], [x + h * 0.02, h * 0.72, z + 0.004], [x + h * 0.14, h, z]], 0.0062, 0.002, 6, 4), [0, 0, 0], [0, 0, 0], 1, { ...how, skin: BARK, tint: '#A8B4C8', other: '#F0F8FF' });
    for (let q = 0; q < fewer(20); q += 1) { const t = q * 2.4, y = chance(q + k * 7), r = h * 0.27 * Math.sqrt(chance(q * 3 + k)) * (1.15 - 0.6 * y); a(blade(0.031, 0.02, 0.9, 0.3, 2), [x + h * 0.08 + Math.cos(t) * r, h * (0.62 + 0.46 * y), z + Math.sin(t) * r], [chance(q * 9) * 2 - 0.2, t, 0, 'YXZ'], 1, { ...how, skin: LEAF, tint: ['#3C54C8', '#5A3CC0', '#2C7AC8'][q % 3], other: '#C8E0FF', glow: 0.08 }); }
  }
  // Its moon, and what flies by it.
  a(ball(0.024, 12), [-0.1, 0.3, -0.05], [0, 0, 0], 1, { way: DRIFT, much: 0.004, seed: 0.3, skin: SPOTS, tint: '#A8B0B8', other: '#6A7690', glow: 0.35 });
  for (let k = 0; k < fewer(16); k += 1) { const at = [(chance(k * 3) - 0.5) * w * 1.3, 0.04 + 0.16 * chance(k * 5), (chance(k * 7) - 0.5) * d]; a(bead(0.0032, 6), at, [0, 0, 0], 1, { way: FACING, seed: chance(k * 11), tint: '#FFF08A', other: '#FFFFD8', glow: 1.6 }); }
};
const SINGING_REEDS = (a, w, d) => {
  for (let q = 0; q < fewer(15); q += 1) {
    const x = ((q + 0.5) / 15 * 2 - 1) * w * 0.86, z = (chance(q * 7) * 2 - 1) * d * 0.62, h = 0.13 + 0.15 * chance(q * 3) * (1.2 - Math.abs(x / w) * 0.6), r = 0.0068 + 0.004 * chance(q * 5), how = { way: SWAY, much: 0.75, seed: 0.1 + x, foot: [x, 0, z] };
    a(turned([[r * 0.7, 0], [r * 0.6, h * 0.55], [r * 1.0, h * 0.88], [r * 1.9, h]], 7), [x, 0.004, z], [0, q, 0], 1, { ...how, skin: PLAIN, tint: ['#C8401C', '#E07A1C', '#A82848'][q % 3], other: '#FFD87A' });
    a(new THREE.CircleGeometry(r * 1.45, 7).rotateX(-Math.PI / 2), [x, h * 0.985, z], [0, 0, 0], 1, { ...how, skin: PLAIN, tint: '#FFC83C', other: '#FFF4B0', glow: 1.1 });
    for (const t of [q, q + 2.6]) a(blade(h * 0.6, 0.011, 1.0, 0.25, 3), [x, 0.004, z], [0.22, t, 0, 'YXZ'], 1, { ...how, skin: LEAF, tint: '#7A5A14', other: '#F0D85A' });
    // What it sings, going up.
    if (q % 2) a(hoop(r * 1.7, 0.0008, 10, 3).rotateX(Math.PI / 2), [x, h + 0.008, z], [0, 0, 0], 1, { way: RISE, much: 0.21, seed: chance(q * 9), tint: '#FFD23C', other: '#FFFFD8', glow: 0.8 });
  }
  for (let q = 0; q < fewer(9); q += 1) a(ball(0.014 + 0.016 * chance(q), 7), [(chance(q * 3) * 2 - 1) * w * 0.85, 0.006, (chance(q * 5) * 2 - 1) * d * 0.8], [q, q, 0], [1.2, 0.7, 1], { skin: BARK, tint: '#7A2C14', other: '#D8783C' });
};

// The seat: slats gone silver between cast ends, a cushion, and what whoever sat here put down; and the
// two glass houses. x along it, y over the floor, z out from the wall behind.
export function farSeat(parent, at, turn, time, sides = [-1.42, 1.42]) {
  const s = showcase(parent, { name: 'greenhouse-seat', at, turn, sky: '#7A7A58', bounce: '#4A3820', keyTint: '#FFD08C', power: 0.8, fill: 0.5, lamps: 5, key: [2.2, 2.6, 1.2], time });
  const a = living(s, time);
  s.sheet(1024, 256, (pen) => { ticketOn(pen, 0, 0, 380, 200, 2, 'Night side.|Keep the lamp away'); ticketOn(pen, 400, 0, 380, 200, 5, 'Karfel reeds.|Alto at the left'); plateOn(pen, 0, 206, 420, 50, 'FOR ANYONE WAITING'); });
  const slat = stuff('walnut', { color: '#8E7450', rough: 0.6 }), iron = stuff('iron', { color: '#2E4A3A', rough: 0.42 });
  for (let k = 0; k < 5; k += 1) s.put(slat, block(1.62, 0.028, 0.07, 0.007), [0, 0.45 - 0.004 * (k - 2) ** 2, 0.41 - k * 0.083]);
  for (let k = 0; k < 3; k += 1) s.put(slat, block(1.62, 0.07, 0.024, 0.007), [0, 0.555 + k * 0.095, 0.074 - k * 0.012], [-0.14, 0, 0]);
  for (const x of [-0.8, 0.8]) {
    const bar = (points, r, n = 9) => s.put(iron, swept(points.map(([z, y]) => [x, y, z]), r, n, 6));
    bar([[0.03, 0], [0.09, 0.24], [0.075, 0.44], [0.05, 0.62], [0.03, 0.775]], 0.015);
    s.put(iron, ball(0.021, 8), [x, 0.782, 0.029]);
    bar([[0.45, 0], [0.38, 0.2], [0.41, 0.425], [0.24, 0.424], [0.07, 0.43]], 0.015);
    if (x) {
      bar([[0.41, 0.43], [0.45, 0.56], [0.4, 0.665], [0.22, 0.655], [0.05, 0.69]], 0.0165, 11);
      // The curl under the arm, and its eye.
      s.put(iron, swept(line(11, (u) => { const t = 0.6 + u * 7.4, r = 0.078 * (1 - u * 0.78); return [x, 0.545 + Math.sin(t) * r, 0.225 + Math.cos(t) * r]; }), 0.0078, 20, 4));
      s.put('brass', ball(0.0145, 8), [x, 0.545, 0.225]);
    }
  }
  s.print([0, 206 / 256, 420 / 1024, 1], new THREE.PlaneGeometry(0.23, 0.0275), [0, 0.65, 0.0775], [-0.14, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  // A cushion somebody has leaned on; a recorder; a cup of tea, not yet cold.
  const plush = new THREE.SphereGeometry(1, 14, 8), p = plush.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const v = [p.getX(i), p.getY(i), p.getZ(i)], e = (q) => Math.sign(q) * Math.abs(q) ** 0.55; p.setXYZ(i, e(v[0]) * 0.19, e(v[1]) * 0.17, v[2] * 0.062 * (1 - 0.25 * Math.exp(-((v[0] - 0.1) ** 2 + v[1] ** 2) * 9))); }
  plush.computeVertexNormals();
  s.put(stuff('velvet', { color: '#7A1430' }), plush, [-0.54, 0.615, 0.15], [-0.26, 0.12, 0.1]);
  s.in([0.24, 0.475, 0.3], [0, 0.32, 0], () => { s.put(stuff('walnut', { color: '#A8743C' }), turned([[0, -0.16], [0.007, -0.158], [0.0085, -0.13], [0.0125, -0.11], [0.0105, -0.09], [0.011, 0.07], [0.0145, 0.078], [0.012, 0.1], [0.0125, 0.15], [0.0105, 0.155]], 10).rotateZ(Math.PI / 2)); for (let k = 0; k < 7; k += 1) s.put({ color: '#120804', rough: 0.9 }, new THREE.CircleGeometry(0.0027, 7).rotateX(-Math.PI / 2), [0.07 - k * 0.022, 0.0113, 0]); s.put('paper', block(0.004, 0.009, 0.0125, 0.001), [0.118, 0.007, 0]); });
  s.in([0.56, 0.465, 0.27], [0, -0.7, 0], () => {
    const china = { color: '#D8D4C4', rough: 0.14 };
    s.put(china, turned([[0.022, 0], [0.026, 0.004], [0.062, 0.011], [0.064, 0.014], [0.03, 0.008], [0, 0.007]], 15));
    s.put(china, turned([[0.02, 0.008], [0.02, 0.013], [0.034, 0.03], [0.041, 0.058], [0.0385, 0.058], [0.032, 0.034], [0.026, 0.026]], 14)); s.put('gold', hoop(0.04, 0.0011, 22, 3).rotateX(Math.PI / 2), [0, 0.058, 0]);
    s.put(china, hoop(0.014, 0.0028, 12, 5, 4.2).rotateZ(-2.1), [0.047, 0.037, 0]); s.put({ color: '#5A2408', rough: 0.06 }, new THREE.CircleGeometry(0.0365, 16).rotateX(-Math.PI / 2), [0, 0.05, 0]);
  });
  // The glass houses: a tray of dark wood on short feet, brass bars, a pitched roof with a pineapple on it.
  const [W, D, H, G] = [0.25, 0.165, 0.3, 0.12];
  [[NIGHT_GARDEN, '#4A8CFF', ['#06142C', '#1C4A7A'], 0], [SINGING_REEDS, '#FFA03C', ['#4A1A0A', '#C8642C'], 1]].forEach(([draw, light, [soil, moss], k]) => s.in([sides[k], 0.35, 0.3], [0, k ? -0.22 : 0.22, 0], () => {
    s.put('mahogany', block(W * 2 + 0.05, 0.06, D * 2 + 0.05, 0.012), [0, 0.035, 0]); s.put('mahogany', block(W * 2 + 0.075, 0.016, D * 2 + 0.075, 0.006), [0, 0.012, 0]); s.put('brass', block(W * 2 + 0.016, 0.01, D * 2 + 0.016, 0.003), [0, 0.068, 0]);
    s.put({ color: light, glow: 0.8 }, new THREE.PlaneGeometry(W * 2 - 0.004, D * 2 - 0.004).rotateX(-Math.PI / 2), [0, 0.0735, 0]);
    const ground = new THREE.PlaneGeometry(W * 2 - 0.022, D * 2 - 0.022, 8, 5).rotateX(-Math.PI / 2), g = ground.attributes.position;
    for (let i = 0; i < g.count; i += 1) g.setY(i, 0.004 + (0.009 + 0.008 * Math.sin(g.getX(i) * 17 + k * 3) * Math.cos(g.getZ(i) * 21)) * (1 - Math.max(Math.abs(g.getX(i)) / W, Math.abs(g.getZ(i)) / D) ** 5));
    ground.computeVertexNormals();
    a(ground, [0, 0.0725, 0], [0, 0, 0], 1, { skin: MOSS, tint: soil, other: moss, glow: 0.05 });
    s.in([0, 0.078, 0], [0, 0, 0], () => draw(a, W * 0.9, D * 0.86));
    const y = 0.073, rod_ = (from, to, r = 0.0042) => s.put('brass', swept([from, to], r, 1, 3));
    for (const x of [-1, 1]) for (const z of [-1, 1]) { rod_([x * W, y, z * D], [x * W, y + H, z * D], 0.0052); rod_([x * W, y + H, z * D], [x * (W - 0.09), y + H + G, 0]); }
    for (const z of [-1, 1]) { rod_([-W, y + H, z * D], [W, y + H, z * D], 0.0052); for (const x of [-0.34, 0.34]) { rod_([x * W, y, z * D], [x * W, y + H, z * D], 0.0028); rod_([x * W, y + H, z * D], [x * (W - 0.09), y + H + G, 0], 0.0028); } }
    for (const x of [-1, 1]) { rod_([x * W, y + H, -D], [x * W, y + H, D], 0.0052); s.put('brass', turned([[0.006, 0], [0.004, 0.01], [0.0115, 0.02], [0.0105, 0.034], [0, 0.047]], 9), [x * (W - 0.09), y + H + G, 0]); }
    rod_([-(W - 0.09), y + H + G, 0], [W - 0.09, y + H + G, 0], 0.0055);
    if (!LOW) {
      for (const z of [-1, 1]) { s.pane(W * 2, H, [0, y + H / 2, z * D]); s.pane(W * 2 - 0.09, Math.hypot(G, D), [0, y + H + G / 2, (z * D) / 2], [-z * Math.atan2(D, G), 0, 0]); }
      for (const x of [-1, 1]) s.pane(D * 2, H, [x * W, y + H / 2, 0], [0, Math.PI / 2, 0]);
      s.within('air', new THREE.PlaneGeometry(W * 1.98, H), [0, y + H / 2, D * 0.97], [0, 0, 0], 1, { tint: light, what: [0, 0.3 + k * 0.4, W, H], unit: 1, foot: [0, y, 0] });
    }
    s.print(k ? [400 / 1024, 0, 780 / 1024, 200 / 256] : [0, 0, 380 / 1024, 200 / 256], new THREE.PlaneGeometry(0.115, 0.0605), [0, 0.03, D + 0.041], [-0.1, 0, 0], 1, { glow: 0.06 });
    s.lamp([-0.09, y + H * 0.45, D * 0.4], light, 3.2, 0.62); s.lamp([0.09, y + H * 0.45, D * 0.4], light, 3.2, 0.62);
  }));
  return Object.assign(s, { meshes: s.done() });
}

///////////////
// What is used
///////////////
// Painted beside the cards: clay that has stood in the wet, lime come through it in blooms and green at its foot; twine, wound; and sacking.
const [CLAY, TWINE, HESSIAN] = [[0, 844 / 1024, 500 / 1024, 1020 / 1024], [512 / 1024, 844 / 1024, 762 / 1024, 1020 / 1024], [774 / 1024, 844 / 1024, 1, 1020 / 1024]];
function clayOn(pen, x, y, w, h) {
  pen.save(); pen.translate(x, y); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = '#A4552F'; pen.fillRect(0, 0, w, h);
  const dab = (px, py, r, ink) => { for (const dx of [-w, 0, w]) { const g = pen.createRadialGradient(px + dx, py, 0, px + dx, py, r); g.addColorStop(0, ink); g.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)')); pen.fillStyle = g; pen.fillRect(px + dx - r, py - r, r * 2, r * 2); } };
  for (let k = 0; k < 90; k += 1) dab(chance(k) * w, chance(k * 3) * h, 8 + chance(k * 7) * 34, k % 3 ? 'rgba(96,40,20,0.22)' : 'rgba(204,120,76,0.22)');
  for (let k = 0; k < 46; k += 1) dab(chance(k * 5) * w, h * (0.25 + 0.6 * chance(k * 11)), 5 + chance(k * 13) * 24, 'rgba(232,218,196,0.30)');
  for (let k = 0; k < 40; k += 1) dab(chance(k * 17) * w, h * (0.86 + 0.16 * chance(k * 19)), 6 + chance(k * 23) * 16, 'rgba(66,84,34,0.42)');
  for (let k = 0; k < 26; k += 1) { pen.fillStyle = k % 2 ? 'rgba(60,24,10,0.10)' : 'rgba(255,200,160,0.08)'; pen.fillRect(0, chance(k * 29) * h, w, 1 + chance(k) * 2); }
  pen.restore();
}
function hessianOn(pen, x, y, w, h) {
  pen.save(); pen.translate(x, y); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = '#4A3A22'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k * 4 < w; k += 1) { pen.fillStyle = 'rgba(' + ['178,148,98', '156,126,80', '194,166,116'][k % 3] + ',' + (0.5 + 0.4 * chance(k)).toFixed(2) + ')'; pen.fillRect(k * 4, 0, 2.6, h); }
  for (let k = 0; k * 4 < h; k += 1) { pen.fillStyle = 'rgba(' + ['178,148,98', '150,120,76', '200,172,122'][(k * 2) % 3] + ',' + (0.4 + 0.4 * chance(k * 3)).toFixed(2) + ')'; pen.fillRect(0, k * 4, w, 2.4); }
  for (let k = 0; k < 14; k += 1) { const [px, py, q] = [chance(k * 7) * w, h * (0.5 + 0.5 * chance(k * 5)), 14 + 30 * chance(k)]; const g = pen.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, 'rgba(40,26,12,0.42)'); g.addColorStop(1, 'rgba(40,26,12,0)'); pen.fillStyle = g; pen.fillRect(px - q, py - q, q * 2, q * 2); }
  pen.restore();
}
function twineOn(pen, x, y, w, h) {
  pen.save(); pen.translate(x, y); pen.beginPath(); pen.rect(0, 0, w, h); pen.clip();
  pen.fillStyle = '#4A3214'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 150; k += 1) { const [px, py, t] = [chance(k * 3) * w, chance(k * 7) * h, [0.5, -0.35, 1.2][Math.floor(k / 14) % 3] + chance(k) * 0.2]; for (const [ink, thick] of [['rgba(40,24,8,0.8)', 7], [['#B89258', '#A47E46', '#C8A46C'][k % 3], 4.4]]) { pen.strokeStyle = ink; pen.lineWidth = thick; pen.beginPath(); pen.moveTo(px - Math.cos(t) * 90, py - Math.sin(t) * 90); pen.quadraticCurveTo(px + 8, py - 10, px + Math.cos(t) * 90, py + Math.sin(t) * 90); pen.stroke(); } }
  pen.restore();
}
const SOIL = { color: '#1E130B', rough: 1 };
function tools(s, a) {
  // Soil spilled on the boards, trodden thin at its edge, and crumbs of it.
  const spill = (x, z, w, d, k) => { const g = new THREE.CircleGeometry(1, 26, 0, TAU), p = g.attributes.position; for (let i = 1; i < p.count; i += 1) { const t = Math.atan2(p.getY(i), p.getX(i)), r = 0.8 + 0.14 * Math.sin(t * 2 + k) + 0.09 * Math.sin(t * 5 + k * 2) + 0.05 * Math.sin(t * 9); p.setXY(i, p.getX(i) * r, p.getY(i) * r); } p.setZ(0, 0.16); a(g.rotateX(-Math.PI / 2), [x, 0.0012, z], [0, k, 0], [w, 0.05, d], { skin: MOSS, tint: '#2A1A0E', other: '#7A5230' }); for (let q = 0; q < fewer(13); q += 1) { const t = q * 2.4 + k; a(lump(0.002 + 0.004 * chance(q + k)), [x + Math.cos(t) * w * (0.7 + 0.7 * chance(q * 3)), 0.003, z + Math.sin(t) * d * (0.7 + 0.6 * chance(q * 5))], [q, 0, k], 1, { skin: MOSS, tint: '#2A1A0E', other: '#7A5230' }); } };
  spill(0.45, 0.42, 0.13, 0.075, 1.3);
  spill(-0.62, 0.5, 0.07, 0.05, 4.1);
  // A trowel: steel worn bright at its edge, a grip gone dark with hands.
  const grip = (points) => turned(points, 10).rotateX(Math.PI / 2);
  s.in([0.35, 0.02, 0.425], [0.06, 1.2, 0.12], () => {
    const blade_ = new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2).scale(0.036, 0.012, 0.075).rotateX(Math.PI);
    s.put('steel', blade_, [0, 0.0, 0.075]); for (let q = 0; q < 5; q += 1) a(ball(0.012 + 0.004 * chance(q), 6), [(chance(q * 3) - 0.5) * 0.032, 0.001 + 0.004 * chance(q * 5), 0.055 + chance(q * 7) * 0.055], [q, q, 0], [1, 0.6, 1.2], { skin: MOSS, tint: '#2A1A0E', other: '#7A5230' });
    s.put('steel', swept([[0, 0.0, 0.01], [0, 0.006, -0.02], [0, 0.021, -0.036], [0, 0.021, -0.06]], 0.0045, 8, 6));
    s.put('brass', grip([[0.0105, 0], [0.0105, 0.014]]), [0, 0.021, -0.068]);
    s.put(stuff('mahogany', { color: '#7A3A18' }), grip([[0, -0.112], [0.011, -0.108], [0.0145, -0.09], [0.0115, -0.05], [0.0135, -0.02], [0.0095, 0]]), [0, 0.021, -0.066]);
  });
  // A hand fork, its tines not quite straight.
  s.in([-0.6, 0.016, 0.475], [0.05, -1.05, 0], () => {
    for (const [k, x] of [-0.018, 0, 0.0185].entries()) s.put('steel', swept([[x * 0.4, 0.004, -0.006], [x, 0.002, 0.02], [x * 1.04, -0.004, 0.06], [x * (k === 2 ? 1.25 : 1), 0.0, 0.092]], 0.0029, 8, 5));
    s.put('steel', swept([[0, 0.004, 0], [0, 0.01, -0.03], [0, 0.018, -0.05]], 0.0046, 5, 6)); s.put('brass', grip([[0.0105, 0], [0.0105, 0.014]]), [0, 0.018, -0.06]);
    s.put(stuff('walnut', { color: '#8A5A2C' }), grip([[0, -0.108], [0.011, -0.104], [0.0145, -0.085], [0.0115, -0.045], [0.0135, -0.018], [0.0095, 0]]), [0, 0.018, -0.058]);
  });
  // Secateurs, open; twine, and its loose end; a brass mister.
  s.in([0.985, 0.012, 0.5], [0, 0.5, 0], () => { for (const e of [-1, 1]) { s.put({ color: '#8A1C14', rough: 0.35 }, swept([[0, 0, 0], [e * 0.017, 0, -0.03], [e * 0.024, 0, -0.07], [e * 0.017, 0, -0.112]], 0.0062, 6, 5)); s.put('steel', new THREE.SphereGeometry(1, 7, 3).scale(0.0085, 0.0026, 0.034), [-e * 0.009, e * 0.002, 0.03], [0, -e * 0.3, 0]); } s.put('brass', rod(0.007, 0.012, 10)); });
  s.in([0.02, 0.042, 0.46], [0.3, 0.3, 0.5], () => { s.print(TWINE, ball(0.04, 14), [0, 0, 0], [0, 0, 0], 1, { rough: 1 }); for (let q = 0; q < fewer(3); q += 1) s.put(stuff('#B89258', { rough: 1 }), hoop(0.0402, 0.0016, 16, 3), [0, 0, 0], [q * 0.71, q * 1.13, 0]); });
  s.put(stuff('#B08A4E', { rough: 1 }), swept([[0.05, 0.02, 0.485], [0.09, 0.003, 0.51], [0.15, 0.003, 0.49], [0.19, 0.003, 0.53], [0.25, 0.003, 0.545], [0.28, 0.003, 0.52]], 0.0017, 18, 3));
  s.in([0.535, 0, 0.215], [0, -0.5, 0], () => { s.put('brass', turned([[0.04, 0], [0.041, 0.075], [0.034, 0.093], [0.014, 0.104], [0.012, 0.128], [0.0165, 0.131], [0.0165, 0.143], [0, 0.148]], 15)); s.put('brass', rod(0.0042, 0.05, 8).rotateX(Math.PI / 2), [0, 0.137, 0.025]); s.put('brass', turned([[0.0035, 0], [0.0085, 0.006], [0.0085, 0.011], [0, 0.012]], 10).rotateX(Math.PI / 2), [0, 0.137, 0.046]); s.put('brass', swept([[0, 0.138, 0.01], [0, 0.118, 0.036], [0, 0.092, 0.047]], 0.0028, 7, 5)); s.put('brass', turned([[0.004, 0], [0.004, 0.02], [0.0125, 0.023], [0.0125, 0.029], [0, 0.031]], 10), [0, 0.146, 0]); });
  // Pots: a stack gone white with lime, one on its side with the soil out of it, one holding labels and a dibber.
  const pot = (x, y, z, w, h, turnTo = [0, 0, 0], full = false, of = [0]) => { s.print(CLAY, turned([[w * 0.64, 0], [w * 0.88, h * 0.72], [w * 1.06, h * 0.75], [w * 1.08, h * 0.96], [w * 1.04, h], [w * 0.95, h], [w * 0.86, h * 0.8], ...(full ? [] : [[w * 0.6, h * 0.12]])].slice(...of), 11), [x, y, z], turnTo, 1, { rough: 0.95 }); if (full) a(turned([[w * 0.9, 0], [w * 0.5, 0.006], [0, 0.008]], 12), [x, y + h * 0.84, z], [0, 0, 0], 1, { skin: MOSS, tint: '#1E130B', other: '#5A4024' }); };
  for (let k = 0; k < 4; k += 1) pot(1.06 + 0.003 * k, k * 0.031, 0.2, 0.062, 0.112, [0.012 * (k % 2), k, 0.014 * k], false, [k ? 1 : 0, k === 3 ? 8 : 5]);
  pot(0.59, 0.05, 0.4, 0.05, 0.092, [1.52, 0.2, 0.9]);
  pot(-0.6, 0, 0.215, 0.052, 0.1, [0, 0, 0], true);
  for (let q = 0; q < 6; q += 1) s.put(q % 2 ? 'paper' : { color: '#C8A870', rough: 0.9 }, block(0.015, 0.105, 0.0022, 0.0006), [-0.6 + Math.sin(q * 2.4) * 0.024, 0.135, 0.215 + Math.cos(q * 2.4) * 0.022], [0.12 * Math.sin(q * 3), q * 0.9, 0.16 * Math.cos(q * 2)]);
  s.put('walnut', turned([[0, 0], [0.006, 0.02], [0.0095, 0.06], [0.0095, 0.12], [0.014, 0.135], [0.013, 0.152], [0, 0.158]], 10), [-0.585, 0.075, 0.23], [0.1, 0, -0.24]);
  // Beside the bench a sack of leaf mould, its mouth rolled down.
  const sack = turned([[0.13, 0], [0.2, 0.03], [0.225, 0.14], [0.205, 0.3], [0.17, 0.4], [0.165, 0.44], [0.195, 0.455], [0.2, 0.425], [0.178, 0.405]], 16), bag = sack.attributes.position;
  for (let i = 0; i < bag.count; i += 1) { const [x, y, z] = [bag.getX(i), bag.getY(i), bag.getZ(i)], t = Math.atan2(z, x), f = 1 + (0.05 * Math.sin(t * 3 + y * 9) + 0.035 * Math.sin(t * 7 - y * 14)) * Math.min(1, y * 6); bag.setXYZ(i, x * f + y * 0.05, y - 0.02 * Math.sin(t * 2 + 1) * (y > 0.35 ? 1 : 0), z * f * 0.86); }
  sack.computeVertexNormals();
  s.print(HESSIAN, sack, [1.42, -0.9, 0.27], [0, 0.4, 0], 1, { rough: 1 });
  a(turned([[0.18, 0], [0.13, 0.035], [0.06, 0.05], [0, 0.055]], 12), [1.442, -0.485, 0.27], [0, 0, 0], [1, 1, 0.86], { skin: MOSS, tint: '#22150A', other: '#6E4A28' });
  // On the shelf below, pots waiting.
  for (const [x, z, w, h] of [[-0.95, 0.3, 0.1, 0.18], [-0.68, 0.24, 0.07, 0.125], [0.3, 0.28, 0.095, 0.17], [0.52, 0.34, 0.06, 0.11]]) pot(x, -0.645, z, w, h);
}
