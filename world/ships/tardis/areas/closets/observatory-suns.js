// The observatory's collection of suns, each small enough to stand on a shelf under a bell of glass, and each
// going about its business: a yellow one, a red giant breathing, two that feed on one another, a pulsar, a
// hole with its bright ring, a cloud where they are made and an ember where one was. Also under glass, up on
// the gallery, the orrery: a sun and six worlds on brass arms; and the case of the great telescope's clock.
import { THREE, reflects, showcase, withinMaterial, turned, eased, ball, block, moulded, plateOn, ticketOn, stuff, LOW, TAU } from './showcase.js';

const SUN = `
float grain( vec3 q, float s ) { return mist( q * s + time * 0.12 ) * 0.55 + mist( q * s * 2.3 - time * 0.2 ) * 0.3 + mist( q * s * 5.0 + time * 0.3 ) * 0.15; }
vec4 scene( vec3 from, vec3 way ) {
  float k = vWhat.x, R = vWhat.z;
  vec3 p = ( from - vec3( 0.0, vWhat.w * 0.5, 0.0 ) ) / R;
  float b = dot( p, way ); vec3 near = p - way * b; float d = length( near );
  vec3 side = normalize( cross( vec3( 0.0, 1.0, 0.0 ), way ) ), over = cross( way, side );
  float a = atan( dot( near, over ), dot( near, side ) );
  vec3 got = vec3( 0.0 ); float hide = 0.0;
  if ( k < 4.0 || k == 9.0 ) {
    float r = k == 0.0 ? 0.52 : k == 1.0 ? 0.74 + 0.014 * sin( time * 0.7 ) : k == 2.0 ? 0.36 : k == 9.0 ? 0.5 : 0.13;
    float torn = mist( vec3( cos( a ) * 2.6, sin( a ) * 2.6, time * 0.16 + vWhat.y * 9.0 ) ) * 0.6 + mist( vec3( cos( a ) * 7.0, sin( a ) * 7.0, time * 0.24 ) ) * 0.4;
    float out_ = max( d - r, 0.0 );
    if ( k != 9.0 ) got += mix( vTint, vOther, 0.35 ) * ( 0.75 * exp( - out_ * 5.5 ) + 0.55 * exp( - out_ * ( 26.0 - 20.0 * torn ) ) ) * smoothstep( 1.0, 0.72, d );
    if ( k == 0.0 || k == 1.0 ) got += vOther * smoothstep( 0.045, 0.0, abs( out_ - 0.05 - 0.15 * ( torn - 0.42 ) * smoothstep( 0.5, 0.62, torn ) ) ) * smoothstep( 0.5, 0.6, torn ) * 1.6;
    if ( k == 2.0 ) got += vTint * ( pow( abs( cos( a ) ), 90.0 ) + pow( abs( sin( a ) ), 90.0 ) + 0.6 * pow( abs( cos( a + 0.785 ) ), 160.0 ) + 0.6 * pow( abs( sin( a + 0.785 ) ), 160.0 ) ) * exp( - d * 2.6 ) * 1.5 * smoothstep( 1.0, 0.7, d );
    if ( k == 3.0 ) got += vTint * ( 0.09 / ( 0.03 + d * d * 6.0 ) * smoothstep( 1.0, 0.4, d ) + 0.3 * smoothstep( 0.014, 0.0, abs( d - 0.42 ) ) + 0.18 * smoothstep( 0.01, 0.0, abs( d - 0.62 ) ) );
    if ( d < r ) {
      vec3 n = ( p + way * ( - b - sqrt( r * r - d * d ) ) ) / r; float w = time * 0.06; n.xz = mat2( cos( w ), sin( w ), - sin( w ), cos( w ) ) * n.xz;
      float limb = sqrt( 1.0 - d * d / ( r * r ) ), g = grain( n, k == 1.0 ? 3.0 : k == 2.0 ? 6.0 : 8.0 );
      vec3 face = mix( vOther, vTint, smoothstep( 0.32, 0.66, g ) ) * ( 0.45 + 1.0 * limb ) * ( 0.65 + 0.9 * g );
      if ( k == 0.0 ) { float spot = smoothstep( 0.66, 0.74, mist( n * 3.4 + 2.0 ) ); face *= 1.0 - 0.75 * spot; }
      if ( k == 2.0 || k == 3.0 ) face += vec3( 0.8, 0.9, 1.0 ) * limb;
      if ( k == 9.0 ) { float c = mist( n * 3.6 ) * 0.62 + mist( n * 8.4 ) * 0.38; float crack = smoothstep( 0.06, 0.0, abs( c - 0.5 ) ); vec3 lamp = normalize( vec3( -0.5, 0.7, 0.5 ) ); face = vec3( 0.06, 0.035, 0.035 ) * ( 0.3 + max( dot( n, lamp ), 0.0 ) ) * ( 0.6 + c ) + vec3( 1.0, 0.24, 0.03 ) * crack * ( 0.5 + 0.7 * mist( n * 2.0 + time * 0.25 ) ) * 2.0 * ( 0.4 + 0.6 * limb ); }
      got = mix( got, face, smoothstep( r, r - 0.018, d ) ); hide = smoothstep( r, r - 0.018, d );
    }
  } else if ( k == 4.0 ) {                              // two, the small one drawing the great one out
    float w = time * 0.35; vec3 c1 = vec3( cos( w ) * 0.3, 0.02, sin( w ) * 0.3 ), c2 = - c1 * 1.75; float first = dot( c1 - p, way ) < dot( c2 - p, way ) ? 1.0 : 0.0;
    for ( int i = 0; i < 9; i ++ ) { float f = float( i ) / 8.0; float bend = 0.22 * sin( f * 3.1416 ); vec3 c = mix( c1, c2, f ) + vec3( - sin( w ), 0.05, cos( w ) ) * bend; float q = length( cross( c - p, way ) ); got += mix( vOther, vTint, f ) * exp( - q * q / ( 0.0035 + 0.012 * ( 1.0 - f ) ) ) * 0.36; }
    vec3 m = normalize( vec3( 0.25, 1.0, 0.1 ) ); float t0 = dot( c2 - p, m ) / dot( way, m ); vec3 q = p + way * t0 - c2; float rr = length( q ); got += vTint * smoothstep( 0.27, 0.12, rr ) * smoothstep( 0.05, 0.09, rr ) * ( 0.6 + 0.8 * mist( vec3( rr * 40.0, atan( q.x, q.z ) * 2.0 + time * 3.0, 0.0 ) ) );
    for ( int i = 0; i < 2; i ++ ) { bool great = ( i == 0 ) == ( first < 0.5 ); vec3 c = great ? c1 : c2; float r = great ? 0.3 : 0.065; vec3 o = p - c; float bb = dot( o, way ), dd = length( o - way * bb ); vec3 ink = great ? vOther : vTint; got += ink * exp( - max( dd - r, 0.0 ) * ( great ? 11.0 : 9.0 ) ) * 0.6; if ( dd < r ) { vec3 n = ( o + way * ( - bb - sqrt( r * r - dd * dd ) ) ) / r; float e = smoothstep( r, r - 0.015, dd ); got = mix( got, ( great ? mix( vOther * 0.55, vec3( 1.0, 0.7, 0.35 ), grain( n, 4.0 ) ) : vec3( 0.85, 0.94, 1.0 ) * 1.5 ) * ( 0.5 + 0.8 * dot( n, - way ) ), e ); hide = max( hide, e ); } }
  } else if ( k == 5.0 ) {                              // a pulsar: two beams, and the lines it holds round it
    float w = time * 2.2; vec3 ax = normalize( vec3( sin( 0.62 ) * cos( w ), cos( 0.62 ), sin( 0.62 ) * sin( w ) ) ), c = cross( way, ax ); float cc = max( dot( c, c ), 1e-4 ), l = abs( dot( p, c ) ) / sqrt( cc ), s = dot( cross( p, way ), c ) / cc;
    got += vTint * exp( - l / ( 0.012 + 0.13 * abs( s ) ) ) * exp( - abs( s ) * 1.4 ) * 1.7 * smoothstep( 1.0, 0.8, abs( s ) );
    float far = 2.0 * sqrt( max( 0.95 - d * d, 0.0 ) ), ds = far / 26.0; vec3 q0 = near - way * far * 0.5; vec3 axis = normalize( vec3( 0.2, 1.0, 0.05 ) );
    for ( int i = 0; i < 26; i ++ ) { vec3 q = q0 + way * ds * ( float( i ) + 0.5 ); float r = length( q ), cs = dot( q, axis ) / max( r, 1e-3 ), sn = 1.0 - cs * cs; vec3 e = normalize( q - axis * dot( q, axis ) ); float az = atan( e.z, e.x ) + time * 0.4; float fine = smoothstep( 0.86, 1.0, cos( az * 9.0 ) ); for ( int j = 0; j < 3; j ++ ) { float L = 0.42 + 0.26 * float( j ); got += vOther * smoothstep( 0.05, 0.0, abs( r - L * sn ) ) * ( 0.18 + 1.2 * fine ) * ds * 2.2; } }
    got += vec3( 0.9, 0.95, 1.0 ) * ( smoothstep( 0.075, 0.06, d ) * 1.6 + 0.02 / ( 0.012 + d * d * 4.0 ) * 0.5 * smoothstep( 0.8, 0.1, d ) );
  } else if ( k == 6.0 ) {                              // a hole, what circles it, and that light bent up over the top
    vec3 m = normalize( vec3( 0.12, 1.0, 0.0 ) ); float shadow = smoothstep( 0.265, 0.25, d );
    float t0 = - dot( p, m ) / dot( way, m ); vec3 q = p + way * t0; float rr = length( q ), az = atan( q.x, q.z ); bool ahead = t0 < - b;
    float disc = smoothstep( 0.33, 0.37, rr ) * smoothstep( 0.96, 0.7, rr ) * ( 0.35 + 1.1 * mist( vec3( rr * 24.0, ( az + time * ( 1.2 - rr ) ) * 1.6, 3.0 ) ) );
    float toward = 0.55 + 0.75 * smoothstep( -0.9, 0.9, - dot( normalize( cross( m, q ) + 1e-4 ), way ) );
    vec3 hot = mix( vOther, vTint, smoothstep( 0.85, 0.36, rr ) );
    vec3 lit = hot * disc * toward * 1.7;
    got += lit * ( ahead ? 1.0 : 1.0 - shadow );
    float arc = smoothstep( 0.06, 0.0, abs( d - 0.335 ) ) * ( 0.35 + 0.65 * smoothstep( -0.05, 0.25, dot( near, over ) ) );
    float ring_ = smoothstep( 0.016, 0.0, abs( d - 0.278 ) );
    got += ( vTint * arc * ( 0.7 + 0.5 * mist( vec3( a * 5.0 + time, d * 30.0, 1.0 ) ) ) + vec3( 1.0, 0.92, 0.75 ) * ring_ * 1.3 );
    hide = max( shadow, disc * 0.6 );
    got += vOther * 0.12 * exp( - d * 2.4 );
  } else if ( k == 7.0 ) {
    float far = 2.0 * sqrt( max( 0.97 - d * d, 0.0 ) ), ds = far / 24.0, left = 1.0; vec3 q0 = near - way * far * 0.5; float w = time * 0.05; mat2 m = mat2( cos( w ), sin( w ), - sin( w ), cos( w ) );
    for ( int i = 0; i < 24; i ++ ) { vec3 q = q0 + way * ds * ( float( i ) + 0.5 ); q.xz = m * q.xz; float r = length( q ); float f = mist( q * 2.3 + 1.7 + 0.9 * mist( q * 3.1 + time * 0.05 ) ) * 0.6 + mist( q * 6.5 ) * 0.28 + mist( q * 15.0 ) * 0.12; float t = smoothstep( 0.46, 0.7, f ) * smoothstep( 0.98, 0.5, r ); vec3 ink = mix( vTint, vOther, smoothstep( -0.4, 0.6, q.y + ( f - 0.5 ) * 2.0 ) ); got += left * ink * t * ds * 3.6; left *= exp( - t * ds * 2.2 );
      for ( int j = 0; j < 4; j ++ ) { float g = float( j ); vec3 c = 0.36 * vec3( sin( g * 2.3 + 1.0 ), sin( g * 3.7 ) * 0.8, cos( g * 2.9 ) ); float e = dot( q - c, q - c ); got += left * vec3( 1.0, 0.85, 0.7 ) * ds * 0.012 / ( 0.004 + e * 2.5 ); } }
    hide = ( 1.0 - left ) * 0.7;
  } else {                                              // what one leaves when it goes: a ring, and a cinder in it
    for ( int i = 0; i < 3; i ++ ) { float r = 0.56 + 0.15 * float( i ) + 0.04 * mist( near * 5.0 + float( i ) ), in_ = r - 0.1; float path = sqrt( max( r * r - d * d, 0.0 ) ) - sqrt( max( in_ * in_ - d * d, 0.0 ) ); float fil = 0.45 + 0.95 * mist( vec3( cos( a ) * 6.0, sin( a ) * 6.0, d * 9.0 + time * 0.05 ) ); got += ( i == 0 ? vTint : i == 1 ? mix( vTint, vOther, 0.55 ) : vOther ) * path * fil * ( 1.7 - 0.45 * float( i ) ); }
    got += vec3( 0.9, 0.95, 1.0 ) * ( smoothstep( 0.05, 0.035, d ) * 1.5 + 0.01 / ( 0.01 + d * d * 5.0 ) * 0.4 );
  }
  got *= smoothstep( 1.0, 0.9, d );
  return vec4( got, clamp( hide, 0.0, 1.0 ) );
}`;

// Each: what it is, its near colour and its far, the light it throws, its bell (round or tall), how wide, and its ticket.
const SUNS = [
  [[7, '#3A7CFF', '#FF6AA0', '#8A7CFF', 'tall', 0.105, 'Nursery'], [0, '#FFE07A', '#FF7A14', '#FFB040', 'round', 0.09, 'Yours'], [5, '#9AD8FF', '#4A6CFF', '#6CA8FF', 'tall', 0.088, 'Do not set|clocks by it'], [9, '#FF5A14', '#FF2A00', '#FF4A14', 'round', 0.08, 'Late']],
  [[2, '#BFE0FF', '#3C7CFF', '#5C9CFF', 'round', 0.088, 'Young.|Showing off'], [6, '#FFD08A', '#FF5A1C', '#FF8A34', 'round', 0.128, 'Keep hands|outside'], [8, '#30E8C8', '#FF4A5C', '#5CE0C0', 'tall', 0.1, 'A good|innings']],
  [[4, '#C8E4FF', '#FF6420', '#FFA060', 'round', 0.112, 'Two. They|do not agree'], [3, '#E8F0FF', '#8AB4FF', '#C8DCFF', 'tall', 0.078, 'Heavy. Lift|with knees'], [1, '#FF8A3C', '#C41A0C', '#FF4420', 'round', 0.118, 'Giant'], [0, '#FFB45C', '#E8300C', '#FF6A24', 'tall', 0.084, 'Home']],
];

// A cabinet on the wall, "at" the foot of its middle, 1.5 across.
export function suns(parent, at, turn, time) {
  const [wide, foot, head, deep] = [1.36, 0.06, 1.3, 0.27];
  const boards = [foot, 0.485, 0.9];
  const s = showcase(parent, { name: 'observatory-suns', at, turn, low: [-wide / 2, foot, 0.012], high: [wide / 2, head, deep], boards: boards.slice(1).map((y) => y - 0.026).concat(head), sky: '#3E3A34', bounce: '#2A1A10', power: 0.8, fill: 0.95, time });
  s.stuffOf('suns', withinMaterial(time, SUN, { clear: true }), 2);
  s.sheet(1024, 640, (pen) => { plateOn(pen, 0, 0, 1024, 150, 'SUNS', 'LOOK, BUT NOT FOR LONG'); SUNS.flat().forEach((e, k) => ticketOn(pen, (k % 4) * 256, 156 + Math.floor(k / 4) * 120, 252, 116, k, e[6])); });
  const cell = (k) => { const [x, y] = [(k % 4) * 256, 156 + Math.floor(k / 4) * 120]; return [x / 1024, y / 640, (x + 252) / 1024, (y + 116) / 640]; };
  // The case: sides with half-round pilasters, a moulded foot on two brackets, a cornice and a gilt star over it.
  const wood = 'mahogany';
  s.put({ color: '#2A140A', rough: 0.45, kind: 1 }, new THREE.PlaneGeometry(wide, head - foot), [0, (foot + head) / 2, 0.012]);
  for (let k = -5; k <= 5; k += 1) s.put({ color: '#120804', rough: 0.6 }, new THREE.PlaneGeometry(0.004, head - foot), [k * 0.1236, (foot + head) / 2, 0.0135]);
  for (const x of [-1, 1]) {
    s.put(wood, block(0.07, head - foot + 0.1, deep + 0.05, 0.008), [x * (wide / 2 + 0.035), (foot + head) / 2, (deep - 0.05) / 2]);
    s.put(wood, turned([[0.03, 0], [0.03, 0.05], [0.02, 0.066], [0.024, 0.1], [0.021, 1.1], [0.032, 1.14], [0.032, 1.19]], 18), [x * (wide / 2 + 0.035), foot + 0.02, deep - 0.002]);
    for (const y of [0.115, 1.12]) s.put('brass', turned([[0.021, -0.008], [0.027, 0], [0.021, 0.008]], 18), [x * (wide / 2 + 0.035), foot + y - 0.02, deep - 0.002]);
    s.put(wood, block(0.055, 0.17, 0.2, 0.02), [x * 0.52, foot - 0.16, 0.08]);
    s.put('brass', turned([[0.018, 0], [0.024, 0.008], [0.012, 0.022], [0.006, 0.03], [0, 0.032]], 14).rotateX(Math.PI), [x * 0.52, foot - 0.24, 0.12]);
  }
  s.put(wood, block(wide + 0.17, 0.07, deep + 0.07, 0.01), [0, foot - 0.036, (deep - 0.02) / 2]);
  s.put(wood, moulded([[0, 0], [0.02, 0.004], [0.028, 0.02], [0.012, 0.034], [0.02, 0.046], [0, 0.05]], wide + 0.17), [0, foot - 0.062, deep + 0.014]);
  s.put(wood, block(wide + 0.17, 0.1, deep + 0.06, 0.01), [0, head + 0.05, (deep - 0.02) / 2]);
  s.put(wood, moulded([[0, 0], [0.016, 0.006], [0.02, 0.026], [0.05, 0.05], [0.062, 0.07], [0.062, 0.082], [0, 0.084]], wide + 0.26), [0, head + 0.03, deep + 0.012]);
  s.put('gold', block(wide + 0.17, 0.009, 0.008, 0.003), [0, head + 0.024, deep + 0.014]);
  for (const x of [-1, 1]) s.put(wood, block(0.05, 0.084, deep + 0.08, 0.008), [x * (wide / 2 + 0.1), head + 0.072, (deep + 0.02) / 2]);
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU, l = k % 2 ? 0.05 : 0.085; s.put('gold', new THREE.ConeGeometry(0.008, l, 4).translate(0, l / 2 + 0.022, 0), [0, head + 0.118, deep + 0.05], [0.12, 0, a]); }
  s.put('gold', ball(0.032, 18), [0, head + 0.118, deep + 0.05], [0, 0, 0], [1, 1, 0.55]);
  s.print([0, 0, 1, 150 / 640], new THREE.PlaneGeometry(0.5, 0.073), [0, foot - 0.105, deep + 0.022], [-0.06, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.put('brass', block(0.51, 0.082, 0.008, 0.002), [0, foot - 0.105, deep + 0.016], [-0.06, 0, 0]);
  s.put(wood, block(0.56, 0.1, 0.02, 0.006), [0, foot - 0.105, deep + 0.0]);
  let count = 0;
  SUNS.forEach((row, r) => {
    const y = boards[r];
    if (r) { s.put(wood, block(wide, 0.024, deep - 0.03, 0.005), [0, y - 0.0125, (deep - 0.02) / 2]); s.put('brass', block(wide, 0.006, 0.006, 0.002), [0, y - 0.012, deep - 0.015]); }
    s.rail(-wide / 2 + 0.008, wide / 2 - 0.008, y, deep - 0.032, 0.17, 0.028);
    const room = row.reduce((sum, e) => sum + e[5] * 2, 0), gap = (wide - 0.06 - room) / row.length;
    let x = -wide / 2 + 0.03 + gap / 2;
    row.forEach(([k, tint, other, throws, bell, q, words], j) => {
      const cx = row.length === 3 ? [-0.5, -0.215, 0.34][j] : x + q, z = 0.122, base = 0.052;   // three stand clear of where the doors meet
      x += q * 2 + gap;
      // Its stand: a turned foot, no two alike, bound in brass; and its bell.
      const stand = [
        [[q * 0.98, 0], [q * 1.02, 0.006], [q * 0.96, 0.014], [q * 0.7, 0.02], [q * 0.62, 0.03], [q * 0.92, 0.04], [q * 1.0, 0.046], [q * 0.98, base], [0, base]],
        [[q * 1.02, 0], [q * 1.04, 0.01], [q * 0.98, 0.02], [q * 1.0, 0.034], [q * 0.94, 0.044], [q * 0.98, base], [0, base]],
        [[q * 0.6, 0], [q * 0.64, 0.008], [q * 0.3, 0.018], [q * 0.26, 0.026], [q * 0.8, 0.04], [q * 1.0, 0.045], [q * 0.98, base], [0, base]],
      ][(j + r) % 3];
      s.put((j + r) % 2 ? 'ebony' : 'walnut', turned(stand, 26), [cx, y, z]);
      s.put('brass', turned([[q * 0.98, base - 0.002], [q * 1.02, base + 0.001], [q * 1.02, base + 0.008], [q * 0.97, base + 0.01]], 28), [cx, y, z]);
      s.put(stuff('velvet', { color: '#0C0A18' }), new THREE.CircleGeometry(q * 0.97, 28).rotateX(-Math.PI / 2), [cx, y + base + 0.002, z]);
      s.foot(cx, y, z, q * 1.05);
      const tall = Math.min(bell === 'tall' ? 0.29 : 2 * q + 0.035, 0.33);
      const line = bell === 'tall' ? [[q * 0.95, 0], [q * 0.95, tall - q * 0.95], [q * 0.9, tall - q * 0.6], [q * 0.72, tall - q * 0.28], [q * 0.4, tall - q * 0.06], [0, tall]]
        : [[q * 0.62, 0], [q * 0.86, tall * 0.13], [q * 0.98, tall * 0.33], [q, tall * 0.48], [q * 0.96, tall * 0.66], [q * 0.8, tall * 0.84], [q * 0.45, tall * 0.965], [0, tall]];
      s.glass(turned(eased(line), 38), [cx, y + base + 0.004, z], [0, 0, 0], 1, throws, 0.5);
      s.glass(turned([[0.004, 0], [0.009, 0.008], [0.012, 0.018], [0.008, 0.028], [0, 0.032]], 12), [cx, y + base + tall, z], [0, 0, 0], 1, throws);
      // The sun hangs in it on nothing.
      const mid = y + base + 0.004 + tall * (bell === 'tall' ? 0.53 : 0.5), wide2 = q * 0.93;
      s.within('suns', ball(wide2, 18), [cx, mid, z], [0, 0, 0], 1, { tint, other, what: [k, j + r * 4, wide2 * 10, wide2 * 20], unit: 10, foot: [cx, mid - wide2, z] });
      s.lamp([cx, mid, z + 0.01], throws, k === 9 ? 1.8 : k === 6 || k === 7 ? 3.2 : 4.2, 0.42);
      s.print(cell(count), new THREE.PlaneGeometry(0.074, 0.034), [cx + (j % 2 ? 0.01 : -0.01), y + 0.0205, z + Math.min(q * 1.04, 0.104) + 0.006], [-0.2, 0, 0]);
      count += 1;
    });
  });
  // Two glazed doors, framed, with a lock between.
  for (const [x, w] of [[0, 0.044], [-wide / 2 + 0.011, 0.022], [wide / 2 - 0.011, 0.022]]) s.put(wood, block(w, head - foot, 0.022, 0.005), [x, (foot + head) / 2, deep - 0.004]);
  for (const x of [-wide / 2 + 0.025, -0.025, 0.025, wide / 2 - 0.025]) s.put('brass', block(0.005, head - foot - 0.01, 0.009, 0.002), [x, (foot + head) / 2, deep + 0.003]);
  for (const y of [foot + 0.01, head - 0.01]) s.put(wood, block(wide, 0.026, 0.022, 0.005), [0, y, deep - 0.004]);
  s.put('brass', turned([[0.011, 0], [0.011, 0.034], [0, 0.036]], 12).rotateX(Math.PI / 2).scale(1, 1.7, 0.15), [0, 0.62, deep + 0.007]);
  s.put('brass', turned([[0.004, 0], [0.004, 0.01], [0.01, 0.017], [0.006, 0.024], [0, 0.026]], 12), [0, 0.68, deep + 0.006], [Math.PI / 2, 0, 0]);
  if (!LOW) for (const x of [-1, 1]) s.pane(wide / 2 - 0.05, head - foot - 0.04, [x * wide / 4, (foot + head) / 2, deep - 0.002]);
  reflects(s.group, new THREE.PlaneGeometry(wide - 0.06, head - foot - 0.04), [0, (foot + head) / 2, deep + 0.002]);
  s.done();
  return s;
}

// The orrery's works, seen through its dome: a sun on a post, six worlds on bent arms of brass, each lit by it.
const WORKS = `
float rodAt( vec3 p, vec3 way, vec3 a, vec3 b, float r, out vec3 n ) {
  vec3 u = b - a, w = p - a; float uu = dot( u, u ), ud = dot( u, way ), wu = dot( w, u ), wd = dot( w, way ); float den = uu - ud * ud;
  float s = clamp( ( wu - wd * ud ) / max( den, 1e-6 ), 0.0, 1.0 ), t = s * ud - wd; vec3 c = p + way * t - ( a + u * s ); float d = length( c ); n = vec3( 0.0 );
  if ( d > r ) return 1e5; n = normalize( c / r - way * sqrt( max( 0.0, 1.0 - d * d / ( r * r ) ) ) ); return t - sqrt( r * r - d * d );
}
vec4 scene( vec3 from, vec3 way ) {
  vec3 o = vec3( 0.0, 1.62, 0.0 ), got = vec3( 0.0 ); float hide = 0.0, first = 1e4; vec3 n, lamp = normalize( vec3( -0.5, 0.75, 0.45 ) ); vec3 brass = vec3( 1.0, 0.68, 0.28 );
  vec3 s = from - o; float b = dot( s, way ), d = length( s - way * b );
  float r0 = 0.34;
  if ( d < r0 ) { float t = - b - sqrt( r0 * r0 - d * d ); vec3 m = ( s + way * t ) / r0; float g = mist( m * 6.0 + time * 0.2 ) * 0.6 + mist( m * 15.0 - time * 0.3 ) * 0.4; first = t; g = smoothstep( 0.3, 0.72, g ); got = mix( vec3( 0.85, 0.24, 0.03 ), vec3( 1.0, 0.72, 0.26 ), g ) * ( 0.62 + 0.6 * g ) * ( 0.72 + 0.4 * dot( m, - way ) ); hide = 1.0; }
  for ( int i = 0; i < 6; i ++ ) {
    float f = float( i ), long_ = 0.68 + 0.36 * f, w = time * ( 0.62 / ( 1.0 + f * 0.75 ) ) + f * 2.4, size = i == 0 ? 0.115 : i == 1 ? 0.16 : i == 2 ? 0.18 : i == 3 ? 0.155 : i == 4 ? 0.27 : 0.21;
    float low_ = 0.42 + 0.1 * f; vec3 way2 = vec3( cos( w ), 0.0, sin( w ) ); vec3 a = vec3( 0.0, low_, 0.0 ), e = way2 * long_ + vec3( 0.0, low_, 0.0 ), c = way2 * long_ + vec3( 0.0, i == 4 ? 1.42 : i == 5 ? 1.92 : 1.62 + 0.12 * sin( f * 2.0 ), 0.0 );
    for ( int j = 0; j < 2; j ++ ) { float t = j == 0 ? rodAt( from, way, a, e, 0.026, n ) : rodAt( from, way, e, c, 0.018, n ); if ( t < first && t > 0.0 ) { first = t; hide = 1.0; vec3 at = from + way * t; vec3 l = normalize( o - at ); vec3 h = reflect( way, n ); got = brass * ( 0.1 + 0.55 * max( dot( n, l ), 0.0 ) + 0.3 * max( dot( n, lamp ), 0.0 ) + 1.4 * pow( max( dot( h, l ), 0.0 ), 14.0 ) + 0.9 * pow( max( dot( h, lamp ), 0.0 ), 20.0 ) ); } }
    vec3 q = from - c; float bb = dot( q, way ), dd = length( q - way * bb );
    if ( dd < size ) { float t = - bb - sqrt( size * size - dd * dd ); if ( t < first && t > 0.0 ) { first = t; hide = 1.0; vec3 m = ( q + way * t ) / size; vec3 l = normalize( o - c ); float day = smoothstep( -0.12, 0.5, dot( m, l ) );
      vec3 k = m; float tt = time * 0.5 + f; k.xz = mat2( cos( tt ), sin( tt ), - sin( tt ), cos( tt ) ) * k.xz; float g = mist( k * 3.0 + f * 7.0 ) * 0.6 + mist( k * 8.0 ) * 0.4;
      vec3 ink = i == 0 ? mix( vec3( 0.3, 0.25, 0.22 ), vec3( 0.7, 0.62, 0.5 ), g ) : i == 1 ? mix( vec3( 0.9, 0.62, 0.25 ), vec3( 1.0, 0.9, 0.6 ), g ) : i == 2 ? mix( vec3( 0.8, 0.22, 0.05 ), vec3( 1.0, 0.62, 0.3 ), smoothstep( 0.42, 0.6, g ) ) : i == 3 ? mix( vec3( 0.05, 0.3, 0.6 ), vec3( 0.9 ), smoothstep( 0.5, 0.65, g ) ) : i == 4 ? mix( vec3( 0.65, 0.36, 0.2 ), vec3( 0.95, 0.82, 0.62 ), 0.5 + 0.5 * sin( k.y * 17.0 + 2.0 * g ) ) : mix( vec3( 0.12, 0.5, 0.52 ), vec3( 0.5, 0.95, 0.85 ), 0.5 + 0.5 * sin( k.y * 9.0 + g ) );
      got = ink * ink * ( 0.05 + 0.95 * day ) + vec3( 1.0, 0.9, 0.7 ) * pow( max( dot( reflect( way, m ), lamp ), 0.0 ), 60.0 ) * 0.7 + ink * pow( 1.0 - max( dot( m, - way ), 0.0 ), 3.0 ) * ( 0.15 + day * 0.6 ); } }
    if ( i == 5 ) { vec3 m = normalize( vec3( 0.35, 1.0, 0.2 ) ); float t = - dot( q, m ) / dot( way, m ); vec3 z = q + way * t; float rr = length( z ) / size; if ( t < first && t > 0.0 && rr > 1.35 && rr < 2.3 ) { float band = ( 0.5 + 0.5 * sin( rr * 34.0 ) ) * 0.6 + 0.4; got = mix( got, vec3( 1.0, 0.84, 0.6 ) * band * 0.9, 0.85 * smoothstep( 1.35, 1.45, rr ) * smoothstep( 2.3, 2.15, rr ) ); hide = max( hide, 0.8 ); } }
  }
  float t = rodAt( from, way, vec3( 0.0, 0.05, 0.0 ), vec3( 0.0, 1.3, 0.0 ), 0.05, n ); if ( t < first && t > 0.0 ) { first = t; hide = 1.0; got = brass * ( 0.15 + 0.6 * max( n.y + 0.3, 0.0 ) + 0.8 * pow( max( dot( reflect( way, n ), lamp ), 0.0 ), 12.0 ) + 0.3 * max( dot( n, lamp ), 0.0 ) ); }
  got += vec3( 1.0, 0.66, 0.26 ) * ( 0.05 / ( 0.05 + max( d * d - 0.1, 0.0 ) * 1.8 ) ) * 0.34 * smoothstep( 1.8, 0.4, d ) * step( r0, d );
  return vec4( got, hide );
}`;
export function orrery(parent, at, turn, time) {
  const [r, top, tall] = [0.3, 0.8, 0.44];
  const s = showcase(parent, { name: 'observatory-orrery', at, turn, sky: '#3C4650', bounce: '#2A1C12', power: 0.8, fill: 0.5, time });
  s.stuffOf('works', withinMaterial(time, WORKS, { clear: true }), 2);
  s.sheet(1024, 1152, (pen) => {                       // the table's top: a night of blue enamel, its rounds and hours let in in gold; and the plate
    const g = pen.createRadialGradient(512, 512, 40, 512, 512, 512);
    for (const [t, ink] of [[0, '#2C4CA0'], [0.5, '#14225E'], [1, '#080C2A']]) g.addColorStop(t, ink);
    pen.fillStyle = g; pen.beginPath(); pen.arc(512, 512, 512, 0, TAU); pen.fill();
    for (let k = 0; k < 420; k += 1) { const a = k * 2.399, q = Math.sqrt(k / 420) * 440; pen.fillStyle = k % 5 ? 'rgba(220,230,255,0.55)' : 'rgba(255,220,150,0.9)'; pen.beginPath(); pen.arc(512 + Math.cos(a) * q + 9 * Math.sin(k * 7), 512 + Math.sin(a) * q + 9 * Math.cos(k * 5), k % 5 ? 1.2 : 2.4, 0, TAU); pen.fill(); }
    pen.strokeStyle = '#E8B860';
    for (let k = 0; k < 6; k += 1) { pen.lineWidth = 2.4; pen.beginPath(); pen.arc(512, 512, (0.68 + 0.36 * k) * 168, 0, TAU); pen.stroke(); }
    pen.lineWidth = 5; for (const q of [456, 500]) { pen.beginPath(); pen.arc(512, 512, q, 0, TAU); pen.stroke(); }
    pen.lineWidth = 2; for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU, q = k % 10 ? 484 : 462; pen.beginPath(); pen.moveTo(512 + Math.cos(a) * q, 512 + Math.sin(a) * q); pen.lineTo(512 + Math.cos(a) * 500, 512 + Math.sin(a) * 500); pen.stroke(); }
    plateOn(pen, 0, 1026, 1024, 126, 'THE NEIGHBOURS');
  });
  s.put('walnut', turned([[0.2, 0], [0.21, 0.012], [0.2, 0.03], [0.12, 0.05], [0.07, 0.09], [0.05, 0.13], [0.07, 0.2], [0.095, 0.28], [0.09, 0.36], [0.05, 0.46], [0.04, 0.54], [0.06, 0.6], [0.12, 0.65], [0.24, 0.7]], 36));
  for (const [q, y] of [[0.054, 0.13], [0.052, 0.46], [0.062, 0.6]]) s.put('brass', turned([[q - 0.006, -0.01], [q + 0.004, 0], [q - 0.006, 0.01]], 26), [0, y, 0]);
  s.put('walnut', turned([[0.24, 0.7], [r + 0.02, 0.715], [r + 0.03, 0.74], [r + 0.022, 0.775], [r + 0.03, 0.785], [r + 0.03, top - 0.004], [r + 0.01, top], [0, top]], 52));
  s.put('brass', turned([[r + 0.006, top - 0.002], [r + 0.012, top + 0.002], [r + 0.012, top + 0.014], [r + 0.002, top + 0.018]], 52));
  s.print([0, 0, 1, 1024 / 1152], new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), [0, top + 0.003, 0], [0, 0, 0], 1, { rough: 0.16, glow: 0.12 });
  s.print([0, 1026 / 1152, 1, 1], new THREE.CylinderGeometry(r + 0.0315, r + 0.0315, 0.034, 12, 1, true, -0.42, 0.84), [0, 0.757, 0], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.lamp([0, top + 0.162, 0], '#FFC064', 5.0, 0.5);
  s.lamp([0, top + 0.1, 0.36], '#FFB050', 0.7, 0.4);
  const bell = [[r, 0], [r, 0.2], [r * 0.985, 0.25], [r * 0.93, 0.31], [r * 0.8, 0.37], [r * 0.6, 0.41], [r * 0.32, 0.434], [0, tall]];
  s.within('works', turned(bell.map(([q, y]) => [q * 0.985, y * 0.985]), 48), [0, top + 0.006, 0], [0, 0, 0], 1, { what: [0, 0, r * 10, tall * 10], unit: 10 });
  s.glass(turned(eased(bell), 56), [0, top + 0.006, 0], [0, 0, 0], 1, '#C8DCFF', 0.2);
  s.put('brass', turned([[0.01, 0], [0.018, 0.006], [0.008, 0.014], [0.014, 0.03], [0.006, 0.044], [0, 0.046]], 16), [0, top + tall + 0.003, 0]);
  s.done();
  return s;
}

// The driving clock's case: a brass frame glazed on every side and over the top, night-blue enamel with gilt stars
// behind its train, lit from below. "at" is its middle.
export function clockCase(parent, at, time) {
  const [w, d, low, high] = [0.5, 0.36, -0.33, 0.37];
  const s = showcase(parent, { name: 'observatory-clock', at, low: [-w / 2, low, -d / 2 + 0.03], high: [w / 2, high, d / 2], sky: '#5A544A', bounce: '#33241A', power: 0.9, key: [-0.5, 2.0, 1.6], fill: 0.7, time });
  s.sheet(1024, 1024, (pen) => {
    const g = pen.createLinearGradient(0, 0, 0, 860); g.addColorStop(0, '#0A1038'); g.addColorStop(1, '#22449C'); pen.fillStyle = g; pen.fillRect(0, 0, 1024, 860);
    for (let k = 0; k < 150; k += 1) { const x = (k * 379) % 1024, y = (k * 613) % 860, q = 2 + (k % 7); pen.fillStyle = k % 3 ? '#E8C070' : '#F6E8C0'; pen.beginPath(); for (let j = 0; j < 8; j += 1) { const a = (j / 8) * TAU, l = j % 2 ? q * 0.35 : q; pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } pen.fill(); }
    pen.strokeStyle = '#D8A850'; pen.lineWidth = 6; pen.strokeRect(26, 26, 972, 808); pen.lineWidth = 2; pen.strokeRect(40, 40, 944, 780);
    plateOn(pen, 0, 872, 1024, 150, 'KEEPS THE TIME OF STARS', 'NOT YOURS');
  });
  s.print([0, 0, 1, 860 / 1024], new THREE.PlaneGeometry(w - 0.04, high - low - 0.03), [0, (low + high) / 2, -d / 2 + 0.03], [0, 0, 0], 1, { rough: 0.2, glow: 0.05 });
  s.put('mahogany', block(w + 0.06, 0.05, d + 0.06, 0.012), [0, low - 0.03, 0]); s.put('brass', block(w + 0.066, 0.008, d + 0.066, 0.003), [0, low - 0.018, 0]);
  s.put('mahogany', block(w - 0.02, 0.012, d - 0.02, 0.003), [0, low, 0]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    s.put('brass', turned([[0.017, 0], [0.018, 0.01], [0.011, 0.022], [0.014, 0.034], [0.0095, 0.05], [0.0095, high - low - 0.05], [0.014, high - low - 0.034], [0.011, high - low - 0.022], [0.018, high - low - 0.01], [0.017, high - low]], 18), [x * (w / 2 - 0.02), low, z * (d / 2 - 0.02)]);
    s.put('brass', turned([[0.014, 0], [0.018, 0.006], [0.008, 0.014], [0.016, 0.03], [0.012, 0.044], [0.004, 0.056], [0, 0.066]], 18), [x * (w / 2 - 0.02), high + 0.018, z * (d / 2 - 0.02)]);
  }
  for (const y of [low + 0.012, high]) { for (const z of [-1, 1]) s.put('brass', block(w + 0.01, 0.026, 0.02, 0.006), [0, y, z * (d / 2 - 0.006)]); for (const x of [-1, 1]) s.put('brass', block(0.02, 0.026, d + 0.01, 0.006), [x * (w / 2 - 0.006), y, 0]); }
  for (const x of [-1, 1]) s.pane(d - 0.05, high - low - 0.04, [x * (w / 2 - 0.004), (low + high) / 2, 0], [0, Math.PI / 2, 0]);
  s.pane(w - 0.05, high - low - 0.04, [0, (low + high) / 2, d / 2 - 0.004]);
  reflects(s.group, new THREE.PlaneGeometry(w - 0.05, high - low - 0.04), [0, (low + high) / 2, d / 2 - 0.002]);
  s.pane(w - 0.02, d - 0.02, [0, high + 0.012, 0], [-Math.PI / 2, 0, 0]);
  s.print([0, 872 / 1024, 1, 1022 / 1024], new THREE.PlaneGeometry(0.34, 0.046), [0, low - 0.03, d / 2 + 0.031], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  for (const x of [-0.17, 0.17]) { s.put({ color: '#FFD890', glow: 1.6 }, turned([[0, 0], [0.01, 0.006], [0.011, 0.02], [0.005, 0.034], [0, 0.036]], 14), [x, low + 0.02, 0.11]); s.put('brass', turned([[0.016, 0], [0.013, 0.012], [0.01, 0.016]], 14), [x, low + 0.006, 0.11]); s.lamp([x, low + 0.05, 0.1], '#FFB85C', 2.6, 0.5); }
  s.lamp([0, 0.2, -0.02], '#4C7CFF', 1.4, 0.45);
  s.done();
  return s;
}
