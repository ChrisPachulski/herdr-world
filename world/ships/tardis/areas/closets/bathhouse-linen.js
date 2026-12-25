// The bathhouse's linen cupboard. Things turn up in it. On five of its shelves, among the towels, is one
// thing that ought to be somewhere else; the sixth has no back to it, and goes on.
import { THREE, showcase, block, moulded, turned, ball, rod, hoop, swept, withinMaterial, gallifreyan, chance, NOISE, LOW, TAU } from './showcase.js';

const [HALF, DEEP] = [0.74, 0.36];
const FLOORS = [0.638, 1.118, 1.598];                 // the tops of the three shelves
const HEADS = [1.082, 1.562, 2.15];                   // and the undersides over them
const [CREAM, RUST, RED, TEAL, MOSS] = [['#E9DCC4', '#1E6A70'], ['#B8661E', '#F0D8A8'], ['#8E1E1A', '#E8C48A'], ['#14525A', '#D8A850'], ['#3E5A2E', '#E4CE92']];

///////////////
// Towels
///////////////

const LIGHTS = `
uniform vec4 litAt[ LIT ]; uniform vec3 litTint[ LIT ]; uniform vec3 sky; uniform vec3 bounce; uniform vec3 keyAt; uniform vec3 keyTint; uniform vec3 low; uniform vec3 high;
vec3 lit( vec3 at, vec3 n, vec3 eye, vec3 base, float rough, float soft, float shade ) {
  float deep = smoothstep( high.z + 0.01, low.z, at.z );
  vec3 got = mix( bounce, sky, 0.5 + 0.5 * n.y ) * mix( 1.0, 0.25, deep ) * base * shade;
  float sharp = 1.0 - rough, power = exp2( 2.0 + 7.5 * sharp );
  vec3 way = normalize( keyAt - at );
  got += keyTint * mix( 1.0, 0.25, deep ) * shade * ( base * max( dot( n, way ), 0.0 ) + 0.05 * sharp * pow( max( dot( n, normalize( way + eye ) ), 0.0 ), power ) * 8.0 );
  for ( int i = 0; i < LIT; i ++ ) {
    float reach = litAt[ i ].w;
    if ( reach <= 0.0 ) continue;
    vec3 to = litAt[ i ].xyz - at;
    float far = length( to ); to /= max( far, 1e-3 );
    float fall = 1.0 / ( 1.0 + 9.0 * far * far / ( reach * reach ) ) * smoothstep( reach * 1.7, reach * 0.5, far );
    if ( fall < 0.003 ) continue;
    got += litTint[ i ] * fall * ( base * clamp( ( dot( n, to ) + soft ) / ( 1.0 + soft ), 0.0, 1.0 ) * mix( shade, 1.0, 0.2 ) + 0.05 * sharp * pow( max( dot( n, normalize( to + eye ) ), 0.0 ), power ) * 8.0 );
  }
  return got;
}`;
const VARIES = 'varying vec3 vAt; varying vec3 vFace; varying vec3 vEye; varying vec3 vTint; varying vec3 vOther; varying vec4 vSpot; varying vec4 vWhat; varying vec2 vOn;';
const HEAD = 'uniform float time; attribute vec3 tint; attribute vec3 other; attribute vec4 spot; attribute vec4 what;\n' + VARIES;
const END = '  vEye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz; vTint = tint; vOther = other; vSpot = spot; vWhat = what; vOn = uv; vAt = p; vFace = n; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }';
const DONE = '\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}';

// Terry: its loops, the shade between them, the bare woven band with a row of rings in it. "what": how
// thick it is folded, how long, what it is (0 folded, 1 rolled, 2 a single cloth) and a number of its own;
// from ten up, something under it breathes. spot.w is 1, or 2 for the loops that stand out past its edge.
const terry = (s) => new THREE.ShaderMaterial({
  uniforms: s.uniforms2, defines: { LIT: s.many }, side: THREE.DoubleSide,
  vertexShader: HEAD + '\nvoid main() { vec3 p = position, n = normal; p += n * 0.0022 * ( spot.w - 1.0 ); p.y += step( 9.5, what.w ) * 0.003 * sin( time * 1.25 );\n' + END,
  fragmentShader: VARIES + NOISE + LIGHTS + `
float pile( vec2 q ) { return cloud( q * 300.0 ) * 0.5 + cloud( q * 120.0 + 7.0 ) * 0.3 + cloud( q * 46.0 + 3.0 ) * 0.2; }
void main() {
  vec3 n = normalize( vFace ), eye = normalize( vEye - vAt );
  if ( dot( n, eye ) < 0.0 ) n = - n;
  vec3 off = vAt - vSpot.xyz;
  vec2 q = vOn + vWhat.w * 3.7;
  int kind = int( vWhat.z + 0.5 );
  float up = clamp( off.y / vWhat.x, 0.0, 1.0 ), shade = 1.0, bare = 0.0;
  vec3 base = vTint;
  if ( kind == 3 ) {                                  // wicker: withies over and under their stakes
    vec2 g = vec2( vOn.x / 0.028, vOn.y / 0.0085 );
    float row = floor( g.y ), over = cos( 3.14159 * ( g.x + mod( row, 2.0 ) ) );
    float lie = fract( g.y ) - 0.5, tall = sqrt( max( 0.0, 1.0 - lie * lie * 3.6 ) );
    float fade = smoothstep( 0.9, 0.3, max( fwidth( g.x ), fwidth( g.y ) ) );
    float h1 = mix( 0.7, tall * ( 0.62 + 0.38 * over ), fade );
    base = mix( vTint, vOther, 0.55 * cloud( vec2( g.x * 1.3, row * 3.7 ) ) ) * ( 0.8 + 0.4 * dots( vec2( row, floor( g.x * 0.5 ) ) ) );
    vec3 m = normalize( n + vec3( 0.0, - lie * 1.3, 0.0 ) * fade - cross( vec3( 0.0, 1.0, 0.0 ), n ) * sin( 3.14159 * ( g.x + mod( row, 2.0 ) ) ) * 0.45 * fade );
    float hem = smoothstep( 1.0, 0.86, up );
    gl_FragColor = vec4( lit( vAt, m, eye, base * mix( 0.12, 1.0, h1 ), 0.5, 0.35, mix( 0.5, 1.0, hem ) ), 1.0 );
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }
  bool cut = kind == 0 ? abs( n.x ) > 0.8 : kind == 1 && n.z > 0.8;
  if ( cut && kind == 0 ) {                           // its side: four thicknesses, shut at the fold and open at the back
    float t = up * 4.0, near = smoothstep( vWhat.y * 0.5 - 0.004, vWhat.y * 0.5 - 0.016, off.z );
    float seam = min( abs( t - 2.0 ), mix( 1.0, min( abs( t - 1.0 ), abs( t - 3.0 ) ), near ) );
    shade = mix( 0.2, 1.0, smoothstep( 0.02, 0.3, seam ) ) * mix( 0.5, 1.0, smoothstep( 0.0, 0.1, up ) * smoothstep( 1.0, 0.9, up ) );
    q = off.zy;
  } else if ( cut ) {                                 // the end of a roll: once round and round again
    float r = length( off.xy - vec2( 0.0, vWhat.x * 0.5 ) ), a = atan( off.y - vWhat.x * 0.5, off.x ) / 6.28318;
    float turn = fract( r / 0.0125 - a );
    shade = mix( 0.22, 1.0, smoothstep( 0.0, 0.3, turn ) * smoothstep( 1.0, 0.72, turn ) ) * smoothstep( 0.0, 0.008, r + 0.003 );
    q = off.xy;
  } else {
    float s = kind == 1 ? abs( off.z - vWhat.y * 0.5 + 0.05 ) : vOn.y;
    s = kind == 1 ? s : abs( s );
    bare = smoothstep( 0.0128, 0.0116, s );
    float along = kind == 1 ? atan( off.y - vWhat.x * 0.5, off.x ) * vWhat.x * 0.5 : vOn.x;
    float ring = abs( length( vec2( fract( along / 0.021 ) * 0.021 - 0.0105, s ) ) - 0.0052 );
    float own = fract( floor( vWhat.w * 100.0 + 0.5 ) * 0.137 );      // rings, a running wave, or plain lines
    float wave = abs( s - 0.0042 * abs( fract( along / 0.012 ) * 2.0 - 1.0 ) - 0.0022 );
    float drawn = own < 0.42 ? ring : own < 0.72 ? wave : min( abs( s - 0.0015 ), abs( s - 0.0056 ) );
    float mark = max( smoothstep( 0.0014, 0.0006, drawn ), smoothstep( 0.0014, 0.0008, abs( s - 0.0099 ) ) );
    base = mix( base, mix( vTint * 0.86, vOther, mark ), bare );
    base = mix( base, vOther, smoothstep( 0.0013, 0.0007, abs( s - 0.0165 ) ) );
    if ( kind == 0 && abs( n.y ) < 0.9 ) shade = mix( 0.3, 1.0, smoothstep( 0.0, 0.16, up ) * mix( 1.0, smoothstep( 1.02, 0.86, up ), step( n.y, 0.75 ) ) ) * mix( 0.42, 1.0, smoothstep( 0.0, 0.09, abs( up - 0.5 ) ) );
  }
  float size = max( length( dFdx( q ) ), length( dFdy( q ) ) );
  float clear = smoothstep( 0.0042, 0.0012, size );
  float h = pile( q );
  if ( vSpot.w > 1.5 && ( bare > 0.4 || h < 0.56 ) ) discard;
  vec2 tip = vec2( pile( q + vec2( 0.0011, 0.0 ) ) - h, pile( q + vec2( 0.0, 0.0011 ) ) - h ) * 2.1 * clear * ( 1.0 - bare );
  vec3 side = normalize( cross( abs( n.x ) > 0.8 ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 ), n ) );
  n = normalize( n - side * tip.y - cross( side, n ) * tip.x );
  shade *= mix( 1.0, 0.55 + 0.75 * h, max( clear, 0.4 ) * ( 1.0 - bare ) );
  base *= 0.93 + 0.14 * cloud( q * 21.0 );
  if ( bare > 0.5 ) base *= 1.0 - 0.16 * clear * step( 0.5, fract( ( q.x + q.y ) * 460.0 ) );
  vec3 got = lit( vAt, n, eye, base, 0.96, 0.4, shade );
  // The light caught in the loops where the cloth turns away.
  float turnOff = pow( 1.0 - max( dot( normalize( vFace ) * sign( dot( vFace, eye ) ), eye ), 0.0 ), 2.2 );
  got += lit( vAt, normalize( n + eye * 0.4 ), eye, base * 0.6 + 0.05, 1.0, 0.9, shade ) * turnOff * 0.55 * ( 1.0 - bare );
  gl_FragColor = vec4( got, 1.0 );` + DONE,
});

// What moves: every part of it turns, blinks or nods about its own "spot". "what": how (0 stands still, 1 sways, 2 waves
// now and then, 3 blinks and looks about, 4 nods), how far, its place in the time, how quick; spot.w its roughness, "other" its own light.
const living = (s) => new THREE.ShaderMaterial({
  uniforms: s.uniforms2, defines: { LIT: s.many }, side: THREE.DoubleSide,
  vertexShader: HEAD + `
void main() {
  vec3 p = position - spot.xyz, n = normal;
  int how = int( what.x + 0.5 );
  float t = time * what.w + what.z, a = 0.0;
  if ( how == 1 ) a = what.y * ( sin( t ) + 0.35 * sin( t * 2.3 + 1.0 ) );
  if ( how == 2 ) a = what.y * sin( t ) * smoothstep( 0.35, 0.7, sin( time * 0.55 + 1.2 ) );
  if ( how == 4 ) a = what.y * smoothstep( 0.6, 1.0, sin( t ) ) * sin( time * 11.0 );
  float c = cos( a ), z = sin( a );
  if ( how == 1 || how == 2 ) { p.xy = vec2( c * p.x - z * p.y, z * p.x + c * p.y ); n.xy = vec2( c * n.x - z * n.y, z * n.x + c * n.y ); }
  if ( how == 4 ) { p.xz = vec2( c * p.x + z * p.z, c * p.z - z * p.x ); n.xz = vec2( c * n.x + z * n.z, c * n.z - z * n.x ); }
  if ( how == 3 ) { float b = fract( time * 0.21 + what.z ); p.y *= mix( 0.06, 1.0, smoothstep( 0.0, 0.016, abs( b - 0.5 ) ) * smoothstep( 0.0, 0.012, abs( b - 0.56 ) ) ); p.x += what.y * clamp( sin( time * 0.7 ) * 3.0, -1.0, 1.0 ); }
  p += spot.xyz;
` + END,
  fragmentShader: VARIES + NOISE + LIGHTS + `
void main() {
  vec3 n = normalize( vFace ), eye = normalize( vEye - vAt );
  if ( dot( n, eye ) < 0.0 ) n = - n;
  float edge = pow( 1.0 - max( dot( n, eye ), 0.0 ), 3.0 );
  bool furry = vSpot.w > 0.85;
  float hair = furry ? cloud( vec2( vAt.x * 900.0 + vAt.z * 300.0, vAt.y * 260.0 + vAt.z * 420.0 ) ) : 0.5;
  vec3 got = lit( vAt, n, eye, vTint * ( furry ? 0.35 + 1.5 * hair * hair : 1.0 ), vSpot.w, 0.35, 1.0 );
  got += ( got * 0.5 + ( furry ? 0.12 * hair : 0.02 ) * sky ) * edge + vOther;
  gl_FragColor = vec4( got, 1.0 );` + DONE,
});

const grid = (cols, rows, at, uvAt) => {
  const [position, uv, index] = [[], [], []];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) { position.push(...at(i, j)); uv.push(...(uvAt ? uvAt(i, j) : [i / cols, j / rows])); }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) { const k = j * (cols + 1) + i; index.push(k, k + 1, k + cols + 2, k, k + cols + 2, k + cols + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
};
// A towel folded in four, its two round folds to the front: its skin, its two cut sides, and the front again for the loops.
function folded(w, h, d, seed) {
  const r = h / 4, z1 = d / 2 - r, line = [[-d / 2, h * 0.5], [-d / 2, 0.004], [0, 0]];
  const arc = LOW ? 3 : 4;
  for (const k of [0, 1]) for (let i = 0; i <= arc; i += 1) { const a = -Math.PI / 2 + (i / arc) * Math.PI; line.push([z1 + Math.cos(a) * r * (k ? 0.94 : 1.05), r + k * 2 * r + Math.sin(a) * r * 0.96]); }
  line.push([0, h], [-d / 2, h - 0.004], [-d / 2, h * 0.5]);
  const run = [0];
  line.slice(1).forEach((p, i) => run.push(run[i] + Math.hypot(p[0] - line[i][0], p[1] - line[i][1])));
  const zero = (run[4 + arc + Math.floor(arc / 2)] + run[4 + arc + Math.ceil(arc / 2)]) / 2;     // the band is on the upper fold
  const across = LOW ? [-0.5, 0, 0.5] : [-0.5, -0.485, -0.2, 0.15, 0.485, 0.5];
  const at = (u, [z, y]) => {
    const end = Math.abs(u) === 0.5 ? 1 : 0;
    const sway = 0.003 * Math.sin(u * 7 + seed * 5);
    return [u * w, h / 2 + (y - h / 2) * (1 - 0.1 * end) + 0.0022 * Math.sin(u * 5 + seed * 3) * (y / h), z * (1 - 0.012 * end) + (z > 0 ? sway : 0)];
  };
  const skin = (from, to, us = across) => grid(to - from, us.length - 1, (i, j) => at(us[j], line[from + i]), (i, j) => [us[j] * w, run[from + i] - zero]);
  const sides = [-0.5, 0.5].map((u) => {
    const g = new THREE.BufferGeometry(), ring = line.slice(0, -1).map((p) => at(u, p)), n = ring.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute([u * w, h / 2, 0, ...ring.flat()], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: n + 1 }, () => [Math.sign(u), 0, 0]).flat(), 3));
    g.setIndex(ring.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % n)]));
    return g;
  });
  return { skin: skin(0, line.length - 1), sides, front: skin(3, line.length - 3, [-0.485, 0, 0.485]) };
}

///////////////
// The shelf with no back
///////////////

// The same shelf again behind this one, and again behind that, its towels a little different each time, a lamp
// at every third; and a long way in, somebody going from side to side with an armful, putting them away.
const ONWARD = `
vec3 dye( float k ) { return k < 0.3 ? vec3( 0.80, 0.70, 0.54 ) : k < 0.5 ? vec3( 0.48, 0.14, 0.02 ) : k < 0.68 ? vec3( 0.01, 0.09, 0.11 ) : k < 0.84 ? vec3( 0.27, 0.015, 0.01 ) : vec3( 0.05, 0.10, 0.025 ); }
vec4 scene( vec3 o, vec3 d ) {
  const float W = 0.352, H = 0.552, L = 0.46;
  vec3 into = 1.0 / ( abs( d ) + 1e-5 ) * sign( d + 1e-9 );
  float tx = ( sign( d.x ) * W - o.x ) * into.x, ty = ( ( d.y > 0.0 ? H : 0.0 ) - o.y ) * into.y;
  float t = min( min( tx, ty ), 60.0 );
  vec3 n = tx < ty ? vec3( - sign( d.x ), 0.0, 0.0 ) : vec3( 0.0, - sign( d.y ), 0.0 );
  vec3 at = o + d * t;
  float grain = cloud( vec2( ( tx < ty ? at.y : at.x ) * 60.0, at.z * 3.0 ) );
  vec3 base = vec3( 0.115, 0.038, 0.014 ) * ( 0.5 + 0.9 * grain );
  float joint = abs( fract( at.z / L ) - 0.5 );
  base *= 0.35 + 0.65 * smoothstep( 0.495, 0.47, joint );
  for ( int k = 0; k < CELLS; k ++ ) {
    float z = - ( float( k ) + 0.5 ) * L;
    if ( ( z + 0.2 - o.z ) * into.z > t ) break;
    for ( int s = 0; s < 2; s ++ ) {
      float own = dots( vec2( float( k ) * 3.1 + 1.0, float( s ) * 7.7 + 2.0 ) );
      float tall = 0.058 * ( 2.0 + floor( own * 6.0 ) );
      vec3 half0 = vec3( 0.083, tall * 0.5, 0.145 ), c = vec3( s == 0 ? -0.258 : 0.258, tall * 0.5, z );
      vec3 a = ( c - half0 - o ) * into, b = ( c + half0 - o ) * into, near = min( a, b ), far = max( a, b );
      float t0 = max( max( near.x, near.y ), near.z ), t1 = min( min( far.x, far.y ), far.z );
      if ( t0 > 0.0 && t0 < t1 && t0 < t ) {
        t = t0; at = o + d * t;
        n = t0 == near.x ? vec3( - sign( d.x ), 0.0, 0.0 ) : t0 == near.y ? vec3( 0.0, - sign( d.y ), 0.0 ) : vec3( 0.0, 0.0, 1.0 );
        float layer = at.y / 0.058, lie = fract( layer ) - 0.5;
        base = dye( dots( vec2( floor( layer ) + own * 40.0, own * 9.0 ) ) );
        base *= 0.86 + 0.28 * cloud( at.xy * 140.0 + at.zz * 90.0 );
        if ( abs( n.y ) < 0.5 ) { base *= mix( 0.12, 1.0, smoothstep( 0.5, 0.32, abs( lie ) ) ) * mix( 0.55, 1.0, smoothstep( 0.0, 0.07, abs( lie ) ) ); n = normalize( n + vec3( 0.0, lie * 1.5, 0.0 ) ); }
      }
    }
  }
  vec3 toward = vec3( 0.0, 0.46, 0.12 ) - at;                // and what falls in on it from the shelf's own lamp
  float off0 = length( toward );
  vec3 got = vec3( 1.0, 0.68, 0.36 ) * base * max( dot( n, toward / off0 ) * 0.8 + 0.2, 0.0 ) * 0.6 / ( 0.09 + off0 * off0 * 1.5 );
  float lamp0 = 0.0;
  for ( int j = 0; j < LAMPS; j ++ ) {
    vec3 l = vec3( 0.0, 0.5, - ( float( j ) * 3.0 + 1.5 ) * L );
    vec3 to = l - at; float far = length( to );
    got += vec3( 1.0, 0.62, 0.28 ) * base * max( dot( n, to / far ) * 0.8 + 0.2, 0.0 ) * 0.62 / ( 0.05 + far * far * 1.6 );
    // The lamp itself: a small round of opal glass under the board.
    vec3 w = l - o; float along = dot( w, d ), off = length( w - d * along );
    if ( along > 0.0 && along < t ) lamp0 += smoothstep( 0.017, 0.007, off ) * 1.3 + 0.03 / ( 1.0 + off * off * 900.0 );
  }
  float far = 1.0 - exp( - t * 0.13 );
  got = mix( got, vec3( 1.0, 0.56, 0.2 ) * 0.62, far * far );
  got += vec3( 1.0, 0.74, 0.42 ) * lamp0;
  float tf = ( -4.2 - o.z ) * into.z;                         // whoever it is
  if ( tf > 0.0 && tf < t ) {
    vec3 f = o + d * tf;
    float pace = time * 0.33, x = f.x - 0.1 * sin( pace ), side = cos( pace ) > 0.0 ? 1.0 : -1.0;
    float y = f.y - 0.006 * abs( sin( time * 3.2 ) );
    float body = max( abs( x ) - mix( 0.062, 0.03, smoothstep( 0.05, 0.27, y ) ), max( y - 0.27, 0.02 - y ) );
    body = min( body, length( vec2( x, ( y - 0.315 ) * 0.86 ) ) - 0.031 );
    body = min( body, max( abs( x - side * 0.062 ) - 0.042, abs( y - 0.225 ) - 0.05 ) );
    body = min( body, max( abs( x - 0.02 * sin( time * 3.2 ) ) - 0.012, abs( y - 0.02 ) - 0.02 ) );
    got = mix( got, vec3( 0.045, 0.016, 0.008 ), smoothstep( 0.004, -0.002, body ) );
  }
  return vec4( got, 1.0 );
}`;

///////////////
// The cupboard
///////////////

export function linen(parent, at, turn, now) {
  const many = 10;
  const s = showcase(parent, {
    name: 'bathroom-linen', at, turn, low: [-HALF + 0.02, FLOORS[0] - 0.02, 0.02], high: [HALF - 0.02, HEADS[2], DEEP], boards: HEADS, sky: '#5A4E46', bounce: '#33241A', key: [0.9, 2.5, 2.0], keyTint: '#FFC48A', power: 0.75, fill: 0.2, lamps: many, time: now,
  });
  s.many = many;
  s.uniforms2 = { ...s.uniforms, time: now };
  s.stuffOf('terry', terry(s));
  s.stuffOf('living', living(s));
  s.stuffOf('onward', withinMaterial(now, ONWARD, { defines: { CELLS: LOW ? 9 : 22, LAMPS: LOW ? 3 : 7 } }));

  // The carcass: boards behind, three moulded stiles, a cornice.
  for (let k = 0; k < 12; k += 1) {
    const x = -HALF + 0.0617 * (2 * k + 1), top = x > 0 ? 1.58 : 2.18;                      // no boards behind the last shelf
    s.put('walnut', block(0.119, top - 0.06, 0.014, 0.004), [x, (top + 0.06) / 2, 0.012]);
  }
  for (const [x, y, h] of [[-0.37, 1.11, 2.12], [0.37, 0.82, 1.54]]) s.put('ebony', new THREE.PlaneGeometry(0.72, h), [x, y, 0.004]);
  for (const x of [-HALF, 0, HALF]) {
    s.put('walnut', block(0.032, 2.14, DEEP - 0.02, 0.004), [x, 1.11, DEEP / 2]);
    s.put('walnut', block(0.052, 2.14, 0.018, 0.006), [x, 1.11, DEEP - 0.006]);
    s.put('walnut', block(0.022, 1.98, 0.008, 0.003), [x, 1.12, DEEP + 0.005]);
    for (const y of [0.13, 2.1]) s.put('brass', turned([[0.02, 0], [0.021, 0.003], [0.013, 0.006], [0.008, 0.011], [0, 0.013]], 14), [x, y, DEEP + 0.003], [Math.PI / 2, 0, 0]);
  }
  for (const y of [0.09, ...FLOORS.map((q) => q - 0.018)]) {
    s.put('walnut', block(2 * HALF, 0.034, DEEP - 0.03, 0.004), [0, y, DEEP / 2]);
    s.put('walnut', moulded([[0, 0], [0.01, 0.004], [0.006, 0.012], [0.015, 0.02], [0.013, 0.034], [0, 0.036]], 2 * HALF - 0.05), [0, y - 0.018, DEEP - 0.012]);
  }
  s.put('walnut', block(2 * HALF + 0.1, 0.03, DEEP + 0.05, 0.006), [0, 2.17, DEEP / 2 + 0.01]);
  s.put('walnut', moulded([[0, 0], [0.012, 0.006], [0.012, 0.02], [0.03, 0.045], [0.052, 0.056], [0.056, 0.074], [0.05, 0.084], [0, 0.086]], 2 * HALF + 0.12), [0, 2.115, DEEP - 0.002]);
  s.put('brass', block(2 * HALF - 0.06, 0.005, 0.005, 0.002), [0, 2.108, DEEP + 0.004]);
  // A round of the old high tongue in enamel over the middle.
  s.sheet(256, 256, (pen, w) => { pen.fillStyle = '#0C2E36'; pen.fillRect(0, 0, w, w); gallifreyan(pen, w / 2, w / 2, w * 0.36, '#F0D49A', 4); });
  s.print([0, 0, 1, 1], new THREE.CircleGeometry(0.036, 28), [0, 2.152, DEEP + 0.071], [-0.06, 0, 0], 1, { rough: 0.15 });
  s.put('brass', turned([[0.035, 0.0], [0.036, 0.007], [0.042, 0.007], [0.044, 0], [0.044, -0.016]], 28), [0, 2.152, DEEP + 0.066], [Math.PI / 2 - 0.06, 0, 0]);
  // A lamp in a brass trough at the front of each shelf's ceiling.
  const lampIn = (x, row, strength = 3.4, tint = '#FFC27E') => {
    const y = HEADS[row];
    s.put('brass', moulded([[0, 0], [0.012, -0.012], [0.026, -0.012], [0.03, 0]].reverse(), 0.34), [x, y, DEEP - 0.068]);
    s.put({ color: '#FFE2B0', rough: 0.6, glow: 2.6 }, block(0.32, 0.004, 0.012, 0.001), [x, y - 0.013, DEEP - 0.049]);
    return s.lamp([x, y - 0.05, DEEP - 0.03], tint, strength, 0.62);
  };
  [[-0.37, 0, 3.6], [0.37, 0, 3.6], [-0.37, 1, 3.4], [0.37, 1, 2.8], [-0.37, 2, 3.4], [0.37, 2, 1.7]].forEach((l) => lampIn(...l));

  // Towels.
  let laid = 0;
  const towel = ([ground, band], x, y, { w = 0.54, h = 0.064, d = 0.29, z = 0.19, turn: a = null, tip = 0, plain = 0, breathes = 0 } = {}) => {
    laid += 1;
    const seed = laid * 0.37, { skin, sides, front } = folded(w, h, d, seed);
    const place = [x + 0.012 * (chance(laid * 7) - 0.5), y, z], turnTo = [tip, a ?? 0.045 * (chance(laid * 3) - 0.5), 0];
    const how = { tint: ground, other: plain ? ground : band, what: [h, d, 0, seed + (breathes ? 10 : 0)], unit: 1 };
    s.within('terry', skin, place, turnTo, 1, how);
    for (const side of sides) s.within('terry', side, place, turnTo, 1, how);
    if (!LOW) s.within('terry', front, place, turnTo, 1, { ...how, unit: 2 });
    return y + h * 0.975;
  };
  const stack = (dyes, x, y, how = {}) => { s.foot(x - 0.16, y, 0.2, 0.16); s.foot(x + 0.16, y, 0.2, 0.16); return dyes.reduce((top, dye) => towel(dye, x, top, how), y); };
  const roll = ([ground, band], x, y, r, long, z, a = 0) => {
    laid += 1;
    const seed = laid * 0.61, e = r * 0.16;
    const g = turned([[0, 0], [r - e, 0], [r, e], [r * 1.015, long * 0.5], [r, long - e], [r - e * 0.8, long - e * 0.2], [0, long]], 16).rotateX(Math.PI / 2).translate(0, r, -long / 2);
    s.within('terry', g, [x, y, z], [0, a, 0], 1, { tint: ground, other: band, what: [2 * r, long, 1, seed], unit: 1 });
  };
  const live = (geometry, place, turnTo, tint, { how = [0, 0, 0, 0], rough = 0.6, glow = '#000000', about = null, size = [1, 1, 1] } = {}) => s.within('living', geometry, place, turnTo, [1, size[1], size[2]], { tint, other: glow, what: how, unit: rough, foot: about ?? place });

  // The top shelf, left: something small and white that was not fat a moment ago, pleased to be seen.
  {
    const top = stack([CREAM, CREAM, TEAL], -0.37, FLOORS[2]), [x, z] = [-0.36, 0.24], skin = '#DDD0C0';
    s.in([x, top - 0.003, z], [0, 0.16, 0], () => {
      const body = ball(1, LOW ? 12 : 22), p = body.attributes.position;
      for (let i = 0; i < p.count; i += 1) { const y = p.getY(i), k = 1.05 - 0.26 * y - 0.1 * y * y; p.setXYZ(i, p.getX(i) * 0.066 * k, 0.083 + y * 0.075, p.getZ(i) * 0.052 * k); }
      body.computeVertexNormals();
      live(body, [0, 0, 0], [0, 0, 0], skin, { rough: 0.5 });
      for (const q of [-1, 1]) {
        live(ball(0.022, 10).scale(1, 0.95, 1.25), [q * 0.032, 0.019, 0.02], [0, 0, 0], skin, { rough: 0.5 });
        live(ball(0.0066, 10), [q * 0.0185, 0.121, 0.0405], [0, 0, 0], '#0A0708', { how: [3, 0, 0.1, 0], rough: 0.05 });
      }
      const arm = (q) => turned([[0, 0], [0.014, 0.002], [0.0145, 0.02], [0.0125, 0.04], [0.007, 0.05], [0, 0.0515]], 10);
      live(arm(), [-0.056, 0.088, 0.008], [0, 0, 2.2], skin, { rough: 0.5 });
      live(arm(), [0.05, 0.096, 0.008], [0, 0, -0.75], skin, { how: [2, 0.42, 0, 9], rough: 0.5 });
      live(swept([[-0.019, 0.104, 0.0485], [-0.009, 0.0975, 0.0525], [0.009, 0.0975, 0.0525], [0.019, 0.104, 0.0485]], 0.0016, 10, 5), [0, 0, 0], [0, 0, 0], '#3A1210');
      live(block(0.0055, 0.0065, 0.003, 0.001), [0.006, 0.0945, 0.0528], [0.1, 0, 0], '#FFFFFF', { rough: 0.2 });
    });
  }
  // The top shelf, right: hand towels to either side, and on between them for as far as there is.
  {
    const y = FLOORS[2];
    for (const [q, dyes] of [[-1, [RUST, CREAM, TEAL, CREAM]], [1, [RED, CREAM, RUST]]]) dyes.reduce((top, dye) => towel(dye, 0.37 + q * 0.262, top, { w: 0.166, h: 0.058, d: 0.27 }), y);
    s.within('onward', new THREE.PlaneGeometry(0.704, 0.552), [0.37, y + 0.276, 0.02], [0, 0, 0], 1, { unit: 1, foot: [0.37, y, 0.02] });
    s.lamp([0.37, y + 0.2, 0.04], '#FF9A48', 1.6, 0.4);
  }
  // The middle, left: a silver thing with too many teeth, tucked in under a flannel and fast asleep.
  let asleep = -1;
  {
    const top = stack([RUST, RED, RUST], -0.37, FLOORS[1], { h: 0.066 });
    s.in([-0.4, top, 0.215], [0, 0.95, 0], () => {
      const long = (t) => Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.86)) ** 0.55;
      const [cols, rows] = LOW ? [8, 14] : [10, 28];
      const shell = grid(cols, rows, (i, j) => { const t = j / rows, a = Math.PI * (i / cols), k = long(t) * (t > 0.1 && t < 0.72 ? 1 - 0.13 * Math.abs(Math.sin(t * 34)) ** 3 : 1); return [Math.cos(a) * 0.052 * k, 0.012 + Math.sin(a) * 0.058 * k, -0.13 + 0.26 * t]; });
      s.put({ color: '#DCE4EE', rough: 0.12, metal: 0.86, kind: 2 }, shell);
      for (const t of [0.6, 0.69, 0.785]) s.put('steel', hoop(1, 0.05, LOW ? 8 : 14, 4, Math.PI).scale(0.0535 * long(t), 0.0595 * long(t), 0.03), [0, 0.012, -0.13 + 0.26 * t]);
      s.put('iron', block(0.09, 0.014, 0.23, 0.005), [0, 0.008, 0]);
      for (const q of [-1, 1]) {
        s.put('steel', turned([[0.016, 0], [0.017, 0.006], [0.0135, 0.009]], 14), [q * 0.024, 0.047, 0.098], [Math.PI / 2 - 0.3, 0, -q * 0.35]);
        live(ball(0.0125, 12), [q * 0.0255, 0.05, 0.106], [0, 0, 0], '#2A0604', { rough: 0.05, glow: '#5A0A04' });
        live(swept([[0, 0, 0], [q * 0.012, 0.03, 0.012], [q * 0.03, 0.046, 0.034]], 0.0016, 8, 5), [q * 0.012, 0.062, 0.088], [0, 0, 0], '#C8CCD2', { how: [4, 0.16, q, 0.8], rough: 0.2 });
        for (let k = 0; k < 4; k += 1) s.put('steel', new THREE.ConeGeometry(0.0035, 0.013, 4), [q * (0.006 + k * 0.0095), 0.012, 0.126 - k * k * 0.0016], [Math.PI, 0, 0]);
      }
      asleep = s.lamp([0, 0.06, 0.15], '#FF2A14', 1.2, 0.16);
      // The flannel: over its back, down both its sides and a little out along the towel.
      const [c2, r2] = LOW ? [8, 5] : [16, 9];
      const cloth = grid(c2, r2, (i, j) => {
        const u = (i / c2 - 0.5) * 2, t = 0.06 + 0.52 * (j / r2), a = Math.PI / 2 - u * 2.1, k = long(t);
        const over = Math.abs(u) * 2.1 < Math.PI / 2, out = Math.max(0, Math.abs(u) * 2.1 - Math.PI / 2);
        const fold = 0.004 * Math.sin(j * 1.7 + u * 5);
        return [over ? Math.cos(a) * (0.058 * k + 0.003) : Math.sign(u) * (0.058 * k + 0.003 + out * 0.075), over ? 0.012 + Math.sin(a) * (0.064 * k + 0.003) : Math.max(0.0035, 0.012 - out * 0.05) + Math.max(0, fold), -0.13 + 0.26 * t + fold];
      }, (i, j) => [(i / c2) * 0.2, (j / r2) * 0.145 - 0.126]);
      s.within('terry', cloth, [0, 0, 0], [0, 0, 0], 1, { tint: CREAM[0], other: CREAM[1], what: [0.07, 0.15, 2, 1.7], unit: 1 });
    });
  }
  // The middle, right: somebody has got in between them. It breathes, and it looks out, and that is its tail.
  {
    const x = 0.37, top = stack([TEAL, CREAM], x, FLOORS[1]);
    const lid = towel(CREAM, x, top + 0.044, { tip: -0.05, breathes: 1 });
    towel(TEAL, x + 0.01, lid + 0.002, { tip: -0.05, breathes: 1 });
    const fur = '#1C1418';
    live(ball(1, LOW ? 8 : 14).scale(0.215, 0.034, 0.1), [x, top + 0.022, 0.19], [0, 0, 0], fur, { rough: 0.9 });
    live(ball(1, LOW ? 10 : 18).scale(0.056, 0.027, 0.045), [x - 0.03, top + 0.024, 0.291], [0, 0, 0], fur, { rough: 0.9 });
    live(ball(0.0045, 8).scale(1.3, 0.8, 0.7), [x - 0.03, top + 0.0135, 0.334], [0, 0, 0], '#5A2A2C', { rough: 0.3 });
    for (const q of [-0.052, 0.05]) live(ball(1, LOW ? 8 : 12).scale(0.016, 0.0105, 0.024), [x - 0.03 + q, top + 0.009, 0.329], [0.35, 0, 0], fur, { rough: 0.9 });
    for (const q of [-1, 1]) {
      const eye = [x - 0.03 + q * 0.0215, top + 0.0265, 0.3265], slit = [eye[0], eye[1], eye[2] + 0.0052];
      live(ball(0.0125, 14).scale(1, 0.86, 0.5), eye, [0, 0, 0], '#B87A10', { how: [3, 0.0004, 0.3, 0], rough: 0.06, glow: '#7A4404' });
      live(ball(0.0066, 10).scale(0.42, 1.3, 0.36), slit, [0, 0, 0], '#030202', { how: [3, 0.0034, 0.3, 0], rough: 0.04, about: slit });
    }
    s.lamp([x - 0.03, top + 0.03, 0.365], '#FFB030', 0.7, 0.13);
    const tail = [[0, 0.002, -0.05], [0, 0.004, 0], [0.004, -0.03, 0.017], [0.012, -0.075, 0.02], [0.002, -0.11, 0.022], [-0.02, -0.122, 0.024], [-0.032, -0.108, 0.024]];
    live(swept(tail, 0.0078, LOW ? 10 : 20, 6), [x + 0.15, top + 0.012, 0.336], [0, 0, 0], fur, { how: [1, 0.16, 0.6, 1.5], rough: 0.9 });
  }
  // The bottom, left: bath sheets in rolls, and somebody's plimsolls, which have done some running.
  {
    const y = FLOORS[0];
    for (const [x, up, dye, z] of [[-0.632, 0, TEAL, 0.19], [-0.518, 0, CREAM, 0.2], [-0.575, 1, CREAM, 0.185], [-0.404, 0, TEAL, 0.186], [-0.461, 1, RUST, 0.2], [-0.518, 2, TEAL, 0.192]]) roll(dye, x, y + up * 0.0975, 0.0555, 0.28, z, 0.03 * (chance(x * 90) - 0.5));
    for (const x of [-0.6, -0.5, -0.42]) s.foot(x, y, 0.2, 0.09);
    const shoe = (x, z, a, tip, q) => s.in([x, y, z], [0, a, tip], () => {
      const wide = (t) => (t < 0.12 ? 0.02 + 0.011 * Math.sqrt(t / 0.12) : t < 0.7 ? 0.031 + 0.012 * Math.sin(((t - 0.12) / 0.58) * Math.PI * 0.5) ** 2 : 0.043 * Math.sqrt(Math.max(0.02, 1 - ((t - 0.7) / 0.3) ** 2.2)));
      const high = (t) => (t < 0.3 ? 0.128 : t < 0.68 ? 0.128 - 0.073 * Math.sin(((t - 0.3) / 0.38) * Math.PI * 0.5) : 0.055 * Math.sqrt(Math.max(0.12, 1 - ((t - 0.68) / 0.34) ** 2)));
      const bend = (t) => q * 0.008 * Math.sin(t * Math.PI), zed = (t) => -0.13 + 0.26 * t;
      const [cols, rows] = LOW ? [8, 9] : [12, 18];
      const upper = (t0, t1, r0) => grid(cols, r0, (i, j) => { const t = t0 + (t1 - t0) * (j / r0), c = Math.cos(Math.PI * (i / cols)), v = Math.sin(Math.PI * (i / cols)); const lean = t < 0.3 ? 0.78 : 1; return [bend(t) + Math.sign(c) * Math.abs(c) ** (t < 0.3 ? 0.55 : 0.8) * wide(t) * 0.94 * (1 - (1 - lean) * v), 0.018 + (high(t) - 0.018) * v ** (t < 0.34 ? 0.42 : 0.7), zed(t)]; });
      s.put({ color: '#7E1418', rough: 0.88 }, upper(0.02, 0.8, rows - 5));
      s.put({ color: '#DCD2BC', rough: 0.42 }, upper(0.79, 0.985, 5));
      // The rubber round its foot, with a line in it, and its dark inside.
      const sole = (h0, h1, out) => grid(LOW ? 14 : 26, 1, (i, j) => { const u = i / (LOW ? 14 : 26), t = 0.5 - 0.5 * Math.cos(u * TAU), e = u < 0.5 ? 1 : -1; return [bend(t) + e * (wide(Math.min(0.995, t)) + out) * (t < 0.004 || t > 0.996 ? 0 : 1), j ? h1 : h0, zed(t) + (t - 0.5) * 2 * out]; });
      s.put({ color: '#D8CDB6', rough: 0.6 }, sole(0, 0.026, 0.003));
      s.put({ color: '#1E1A1C', rough: 0.6 }, sole(0.017, 0.0195, 0.0036));
      s.put({ color: '#120C0A', rough: 1 }, new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2).scale(0.0215, 1, 0.034), [0, 0.1275, -0.088]);
      s.put({ color: '#7E1418', rough: 0.88 }, hoop(1, 0.09, LOW ? 8 : 14, 3).rotateX(Math.PI / 2).scale(0.0225, 0.03, 0.035), [0, 0.1285, -0.088]);
      s.put({ color: '#C8BCA4', rough: 0.9 }, block(0.03, 0.05, 0.005, 0.002), [0, 0.124, -0.045], [-0.42, 0, 0]);
      for (let k = 0; k < 6; k += 1) { const t = 0.36 + k * 0.058, u = k % 2 ? 1 : -1; s.put({ color: '#E8E0CC', rough: 0.9 }, block(0.042 + k * 0.0022, 0.0042, 0.0065, 0.0015), [bend(t), high(t) + 0.0015, zed(t)], [0.62, 0, 0.09 * u]); }
      for (const e of [-1, 1]) s.put({ color: '#E8E0CC', rough: 0.9 }, swept([[0, 0, 0], [e * 0.022, 0.016, 0.006], [e * 0.034, 0.002, 0.016], [e * 0.012, -0.002, 0.01], [e * 0.03, -0.022, 0.03]], 0.0017, 12, 4), [bend(0.36), high(0.36) + 0.003, zed(0.36)]);
    });
    shoe(-0.262, 0.2, 0.1, 0, 1);
    shoe(-0.128, 0.19, -0.26, 0, -1);
    s.foot(-0.262, y, 0.2, 0.09); s.foot(-0.128, y, 0.19, 0.09);
  }
  // Under them two hampers, woven, with what is waiting for the wash.
  for (const [x, dye, seed] of [[-0.37, CREAM, 2.3], [0.37, RED, 5.1]]) {
    const n = LOW ? 14 : 28, y = 0.108, high = 0.36;
    const round = (a, k) => { const p = (q) => Math.sign(q) * Math.abs(q) ** 0.42; return [p(Math.cos(a)) * 0.292 * k, p(Math.sin(a)) * 0.138 * k]; };
    s.within('terry', grid(n, 3, (i, j) => { const [u, w] = round((i / n) * TAU, 0.93 + 0.07 * (j / 3)); return [u, high * (j / 3), w]; }, (i, j) => [(i / n) * 0.84, high * (j / 3)]), [x, y, 0.182], [0, 0, 0], 1, { tint: '#A87434', other: '#5A3414', what: [high, 0.28, 3, seed], unit: 1 });
    s.put({ color: '#9A6428', rough: 0.55 }, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => { const [u, w] = round((i / n) * TAU, 1.01); return new THREE.Vector3(u, 0, w); }), true), n, 0.011, 5, true), [x, y + high, 0.182]);
    // Heaped in it, and one corner over the edge.
    const [c2, r2] = LOW ? [9, 6] : [18, 11];
    s.within('terry', grid(c2, r2, (i, j) => {
      const u = (i / c2 - 0.5) * 2, v = j / r2, out = Math.max(0, v - 0.62) / 0.38, lap = 0.42 + 0.5 * Math.exp(-((u - (seed > 3 ? 0.35 : -0.3)) ** 2) / 0.09);
      const crease = 0.012 * Math.sin(u * 9 + v * 5 + seed) + 0.009 * Math.sin(u * 4 - v * 11 + seed * 2);
      return [u * 0.27 * (1 - 0.06 * out), high + 0.02 + 0.03 * Math.sin(Math.min(1, v / 0.62) * Math.PI) * (1 - u * u * 0.6) + crease * (1 - out) * Math.min(1, Math.max(0, (0.62 - v) * 5)) - out * lap * 0.17, -0.12 + Math.min(1, v / 0.62) * 0.278 + 0.01 * Math.min(1, out * 4) + out * (0.008 + Math.abs(crease))];
    }, (i, j) => [(i / c2) * 0.54, (j / r2 - 0.93) * 0.4]), [x, y, 0.182], [0, 0, 0], 1, { tint: dye[0], other: dye[1], what: [0.07, 0.3, 2, seed], unit: 1 });
  }
  // The bottom, right: the end of somebody's arm. It is not a plunger. It is not for sinks.
  {
    const x = 0.37, top = stack([MOSS, CREAM, MOSS], x, FLOORS[0]);
    s.in([x - 0.05, top + 0.066, 0.262], [Math.PI / 2 + 0.1, 0, 0.62, 'ZXY'], () => {
      s.put({ color: '#17161A', rough: 0.42 }, turned([[0.012, -0.034], [0.034, -0.026], [0.052, -0.006], [0.06, 0.02], [0.066, 0.03], [0.067, 0.034], [0.062, 0.035], [0.055, 0.022], [0.046, 0], [0.028, -0.017], [0, -0.022]], 26));
      s.put('steel', turned([[0.022, -0.046], [0.022, -0.03], [0.017, -0.024]], 18));
      for (const [r, a, b] of [[0.0165, -0.12, -0.04], [0.013, -0.19, -0.11], [0.0095, -0.25, -0.18]]) { s.put('silver', rod(r, b - a, 16), [0, (a + b) / 2, 0]); s.put('steel', turned([[r + 0.001, a], [r + 0.004, a + 0.003], [r + 0.004, a + 0.009], [r + 0.001, a + 0.012]], 16)); }
    });
    s.foot(x - 0.05, top, 0.24, 0.1);
  }
  s.done();
  const tint = asleep >= 0 ? s.uniforms.litTint.value[asleep] : null, warm = tint?.clone();
  return (t) => { if (tint) tint.copy(warm).multiplyScalar(0.55 + 0.45 * Math.sin(t * 1.1) ** 3); };
}
