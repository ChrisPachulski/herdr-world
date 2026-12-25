// What the gallery keeps under glass. In the first bay a jeweller's case on turned legs, to be walked
// round: eight enamelled eggs on midnight velvet, four to a side, each engraved under its enamel so that it
// shimmers as one moves, each with something in it. And on the two plinths by the first arch a soldier's
// head and a maker's model, each under its own bell with its own light.
import { THREE, reflects, showcase, withinMaterial, turned, eased, ball, hoop, block, rod, swept, moulded, plateOn, ticketOn, chance, stuff, LOW, TAU } from './showcase.js';

const SHAPE = (t) => 0.365 * Math.sqrt(Math.max(0, 1 - ((t - 0.43) / (t < 0.43 ? 0.43 : 0.57)) ** 2));   // an egg one high
const shell = (t0, t1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (t1 - t0) * (i / n); return [SHAPE(t), t]; });

// Enamel over engraved gold. What is cut in the gold turns the light, and the colour deepens where the enamel
// lies thick. The kinds: 0 a sunburst, 1 watered silk, 2 scales, 3 a net of gold with stones, 4 a barley twist,
// 5 a night sky, 6 black over embers, 7 frost. "vWhat.y" is 1 where it is pierced with windows.
const ENAMEL = `
vec4 scene( vec3 from, vec3 way ) {
  float k = vWhat.x, h = from.y / vWhat.w, a = atan( from.x, from.z );
  vec3 n = normalize( vFace );
  bool within = dot( n, way ) > 0.0;
  float ringed = 0.0;
  if ( vWhat.y > 0.5 ) {
    vec2 w = vec2( ( fract( a / TAU * 6.0 ) - 0.5 ) * 1.05, ( h - 0.5 ) * 2.55 );
    if ( w.y > 0.0 ) w.y *= 0.82;
    float r = length( w );
    if ( r < 0.36 ) discard;
    ringed = smoothstep( 0.44, 0.42, r );
  }
  vec3 across = normalize( vec3( n.z, 0.0, - n.x ) + 1e-5 ), up = cross( n, across );
  vec2 cut = vec2( 0.0 );
  float gold = 0.0, stone = 0.0, glow = 0.0, deep = 1.0;
  vec3 ink = vTint;
  if ( k == 0.0 ) { float p = a * 36.0; cut = vec2( cos( p ), 0.35 * cos( h * 120.0 + 2.0 * sin( a * 12.0 ) ) ) * 0.55; }
  else if ( k == 1.0 ) { float p = h * 105.0 + 5.0 * sin( a * 5.0 + h * 9.0 ) + 2.0 * sin( a * 13.0 ); cut = vec2( 0.25 * cos( a * 5.0 ), 1.0 ) * cos( p ) * 0.6; }
  else if ( k == 2.0 ) {
    float row = floor( h * 13.0 ), many = 14.0; vec2 c = vec2( fract( a / TAU * many + 0.5 * mod( row, 2.0 ) ) - 0.5, fract( h * 13.0 ) );
    vec2 c2 = c - vec2( 0.0, 1.0 ); float r = length( c2 * vec2( 1.75, 1.0 ) );
    if ( r > 1.0 ) { c = vec2( fract( a / TAU * many + 0.5 * mod( row + 1.0, 2.0 ) ) - 0.5, c.y ); c2 = c - vec2( 0.0, 0.0 ); r = length( c2 * vec2( 1.75, 1.0 ) ); }
    cut = vec2( c2.x * 1.5, 0.9 * ( r - 0.45 ) ); gold = smoothstep( 0.86, 0.94, r ) * smoothstep( 1.06, 0.99, r ); deep = 0.55 + 0.8 * r; ink = mix( vTint, vOther, smoothstep( 0.5, 1.0, r ) * 0.6 );
  } else if ( k == 3.0 ) {
    vec2 c = vec2( a / TAU * 8.0, h * 6.0 ); c = vec2( c.x + c.y * 0.5, c.x - c.y * 0.5 ) ; vec2 f = abs( fract( c ) - 0.5 ); float e = 0.5 - max( f.x, f.y );
    gold = smoothstep( 0.075, 0.045, e ); float s = length( vec2( 0.5 ) - f ); stone = smoothstep( 0.2, 0.17, s );
    cut = vec2( cos( a * 60.0 ), cos( h * 90.0 ) ) * 0.35;
  } else if ( k == 4.0 ) {
    float p = fract( a / TAU * 7.0 + h * 2.6 ); gold = smoothstep( 0.05, 0.03, min( abs( p - 0.02 ), abs( p - 0.52 ) ) ); ink = p < 0.52 ? vTint : vOther; float q = ( p < 0.52 ? p : p - 0.5 ) * 2.0 - 0.5; cut = vec2( - q * 1.2, 0.35 * cos( h * 130.0 - a * 7.0 ) );
  } else if ( k == 5.0 ) {
    vec2 g = vec2( a / TAU * 20.0, h * 15.0 ), c = floor( g ), o = fract( g ) - 0.5 - 0.3 * ( vec2( dots( c ), dots( c + 9.0 ) ) - 0.5 ); float r = length( o ), t = atan( o.y, o.x ), many = 0.1 + 0.16 * dots( c + 4.0 );
    gold = step( 0.45, dots( c + 21.0 ) ) * smoothstep( many, many * 0.8, r * ( 0.72 + 0.42 * abs( sin( t * 2.5 ) ) ) * 1.35 );
    vec2 l = vec2( a / TAU * 3.0, h * 2.4 + 0.3 ), m = floor( l ), d = ( fract( l ) - 0.5 ) * vec2( 1.0, 0.95 ); float q = length( d ); gold = max( gold, smoothstep( 0.012, 0.005, abs( q - 0.33 ) ) + smoothstep( 0.012, 0.005, abs( length( d - vec2( 0.13, 0.05 ) ) - 0.15 ) ) );
    cut = vec2( cos( a * 24.0 + h * 40.0 ), cos( h * 60.0 - a * 9.0 ) ) * 0.3; ink = mix( vTint, vOther, smoothstep( 0.2, 0.9, h ) );
  } else if ( k == 6.0 ) {
    float c = mist( vec3( from * 3.4 ) ) * 0.65 + mist( from * 8.0 ) * 0.35; float crack = smoothstep( 0.055, 0.0, abs( c - 0.5 ) );
    glow = crack * ( 0.7 + 0.5 * sin( time * 0.9 + from.y * 3.0 ) ); cut = vec2( mist( from * 9.0 ) - 0.5, mist( from * 9.0 + 5.0 ) - 0.5 ) * 0.9; deep = 0.6;
  } else {
    float p = abs( fract( a / TAU * 9.0 ) - 0.5 ) * 2.0; float leaf = 0.0; for ( int i = 0; i < 4; i ++ ) { float f = float( i ); leaf = max( leaf, smoothstep( 0.1, 0.0, abs( p * ( 0.7 + 0.2 * f ) - fract( h * ( 3.0 + f ) + f * 0.3 ) ) ) ); }
    cut = vec2( leaf - 0.4, 0.5 * leaf ) * 0.7; ink = mix( vTint, vOther, leaf * 0.7 ); gold = smoothstep( 0.035, 0.01, p ) * 0.8;
  }
  // Bands of gold at its foot, its waist and its crown, a row of pearls along the waist.
  float band = max( smoothstep( 0.013, 0.009, abs( h - 0.085 ) ), smoothstep( 0.013, 0.009, abs( h - 0.93 ) ) );
  float pearl = 0.0; vec3 pn = n;
  if ( vWhat.y < 0.5 ) {
    band = max( band, smoothstep( 0.034, 0.03, abs( h - 0.5 ) ) );
    vec2 b = vec2( fract( a / TAU * 34.0 ) - 0.5, ( h - 0.5 ) * 21.0 ); float r = length( b );
    if ( r < 0.44 ) { pearl = 1.0; vec2 q = b / 0.44; pn = normalize( across * q.x + up * q.y + n * sqrt( max( 0.0, 1.0 - dot( q, q ) ) ) ); }
  } else { band = max( band, max( smoothstep( 0.012, 0.008, abs( h - 0.235 ) ), smoothstep( 0.012, 0.008, abs( h - 0.79 ) ) ) ); }
  gold = clamp( max( gold, max( band, ringed ) ), 0.0, 1.0 );
  vec3 lampA = normalize( vec3( -0.45, 0.75, 0.55 ) ), lampB = normalize( vec3( 0.7, 0.25, 0.6 ) );
  if ( from.z * way.z > 0.0 && ! within ) { lampA.z = - lampA.z; lampB.z = - lampB.z; }
  if ( way.z > 0.0 ) { lampA.z = - abs( lampA.z ); lampB.z = - abs( lampB.z ); }
  if ( within ) {                                     // gilt inside, dished
    n = - n; float d = max( dot( n, lampA ), 0.0 ); vec3 r = reflect( way, n );
    return vec4( vec3( 1.0, 0.68, 0.28 ) * ( 0.1 + 0.5 * d + 0.9 * pow( max( dot( r, lampA ), 0.0 ), 12.0 ) ) * ( 0.7 + 0.5 * cloud( vec2( a * 9.0, h * 40.0 ) ) ), 1.0 );
  }
  vec3 worked = normalize( n + across * cut.x * 0.55 + up * cut.y * 0.55 );
  float facing = max( dot( n, - way ), 0.0 );
  float back = pow( max( dot( reflect( way, worked ), lampA ), 0.0 ), 9.0 ) * 1.5 + pow( max( dot( reflect( way, worked ), lampB ), 0.0 ), 14.0 ) * 0.9;
  float lay = max( dot( worked, lampA ), 0.0 ) * 0.55 + max( dot( worked, lampB ), 0.0 ) * 0.3;
  vec3 got = ink * deep * ( 0.10 + lay ) + ink * ( 0.35 + ink ) * back * deep;
  got = mix( got, got * ink, 0.35 * ( 1.0 - facing ) );
  got += vec3( 1.0, 0.36, 0.06 ) * glow * 1.5;
  vec3 gn = normalize( n + up * 0.25 * sin( h * 700.0 ) + across * 0.12 * sin( a * 240.0 ) );
  vec3 gr = reflect( way, gn );
  vec3 gilt = vec3( 1.0, 0.66, 0.24 ) * ( 0.12 + 0.5 * max( dot( gn, lampA ), 0.0 ) + 1.3 * pow( max( dot( gr, lampA ), 0.0 ), 12.0 ) + 0.6 * pow( max( dot( gr, lampB ), 0.0 ), 10.0 ) );
  got = mix( got, gilt, gold );
  if ( stone > 0.0 ) got = mix( got, vOther * ( 0.35 + 1.5 * pow( max( dot( reflect( way, worked ), lampA ), 0.0 ), 5.0 ) ) + 0.15, stone );
  if ( pearl > 0.5 ) { float d = max( dot( pn, lampA ), 0.0 ); got = mix( vec3( 0.62, 0.5, 0.5 ), vec3( 1.0, 0.95, 0.88 ), d ) * ( 0.25 + 0.75 * d ) + pow( max( dot( reflect( way, pn ), lampA ), 0.0 ), 40.0 ); }
  // The clear coat over all of it: a window's long light, and the edge.
  vec3 r = reflect( way, n );
  float pane = smoothstep( 0.93, 0.965, dot( r, lampA ) ) * 0.55 + smoothstep( 0.965, 0.985, dot( r, lampB ) ) * 0.35;
  got += vec3( 1.0, 0.93, 0.82 ) * pane * ( 1.0 - 0.6 * pearl ) + mix( ink, vec3( 1.0, 0.9, 0.76 ), 0.5 ) * pow( 1.0 - facing, 4.0 ) * 0.5;
  return vec4( got, 1.0 );
}`.replace(/TAU/g, '6.2831853');

// The small worlds in them: 0 a blue one turning under its cloud, 1 a lamp of a sun, 2 a cloud where stars are
// made, 3 a city under a dome on red grass.
const WORLD = `
vec4 scene( vec3 from, vec3 way ) {
  float k = vWhat.x, R = vWhat.z;
  vec3 o = vec3( 0.0, vWhat.w * 0.5, 0.0 ), p = from - o;
  vec3 n = normalize( p );
  float facing = max( dot( n, - way ), 0.0 );
  vec3 lamp = normalize( vec3( -0.6, 0.5, way.z > 0.0 ? -0.6 : 0.6 ) );
  float t = time * 0.13; mat3 turn = mat3( cos( t ), 0.0, - sin( t ), 0.0, 1.0, 0.0, sin( t ), 0.0, cos( t ) );
  if ( k == 0.0 ) {
    vec3 q = turn * n; float land = mist( q * 2.2 + 3.0 ) * 0.6 + mist( q * 5.1 ) * 0.28 + mist( q * 12.0 ) * 0.12;
    vec3 ink = mix( vec3( 0.02, 0.14, 0.42 ), vec3( 0.05, 0.45, 0.6 ), smoothstep( 0.4, 0.52, land ) ); ink = mix( ink, mix( vec3( 0.16, 0.42, 0.12 ), vec3( 0.7, 0.55, 0.3 ), smoothstep( 0.55, 0.68, land ) ), smoothstep( 0.52, 0.535, land ) );
    float over = smoothstep( 0.52, 0.72, mist( q * 3.4 + vec3( time * 0.03, 0.0, 9.0 ) ) * 0.6 + mist( q * 8.0 + vec3( 0.0, time * 0.05, 0.0 ) ) * 0.4 ); ink = mix( ink, vec3( 0.95 ), over * 0.9 );
    float day = smoothstep( -0.25, 0.6, dot( n, lamp ) );
    return vec4( ink * ( 0.1 + 1.15 * day ) + vec3( 0.3, 0.65, 1.0 ) * pow( 1.0 - facing, 2.6 ) * ( 0.25 + 0.9 * day ), 1.0 );
  }
  if ( k == 1.0 ) { vec3 q = turn * n; float g = mist( q * 7.0 + time * 0.2 ) * 0.6 + mist( q * 17.0 - time * 0.3 ) * 0.4; return vec4( mix( vTint, vec3( 1.0, 0.95, 0.75 ), g ) * ( 0.5 + 1.3 * g ) * ( 0.55 + 0.75 * facing ), 1.0 ); }
  float b = dot( p, way ), c = dot( p, p ) - R * R, far = 2.0 * abs( b ), run = 0.0;
  if ( k == 2.0 ) {
    vec3 got = vec3( 0.0 ); float left = 1.0, ds = far / 16.0;
    for ( int i = 0; i < 16; i ++ ) { vec3 q = turn * ( p + way * ( ds * ( float( i ) + 0.5 ) ) ) / R; float r = length( q ); float m = mist( q * 2.6 + 4.0 + 0.7 * mist( q * 4.0 + time * 0.07 ) ) * 0.65 + mist( q * 7.0 ) * 0.35; float d = smoothstep( 0.42, 0.72, m ) * smoothstep( 1.0, 0.55, r ); vec3 ink = mix( vTint, vOther, smoothstep( 0.2, 0.8, m + 0.35 * q.y ) ); got += left * ( ink * d * 2.6 + vec3( 1.0, 0.8, 0.6 ) * 0.12 / ( 0.04 + r * r * 3.0 ) * 0.3 ) * ds / R; left *= exp( - d * ds / R * 1.6 ); vec3 g = q * 9.0; got += left * step( 0.985, hash3( floor( g ) ) ) * smoothstep( 0.35, 0.0, length( fract( g ) - 0.5 ) ) * 1.4; }
    return vec4( got + mix( vTint, vOther, 0.5 ) * pow( 1.0 - facing, 3.0 ) * 0.5, 1.0 );
  }
  vec3 got = mix( vec3( 1.0, 0.42, 0.1 ), vec3( 0.45, 0.08, 0.05 ), clamp( ( p + way * far ).y / R * 0.7 + 0.35, 0.0, 1.0 ) );
  vec2 s2 = ( p + way * far ).xy / R - vec2( -0.35, 0.3 ); got += vec3( 1.0, 0.8, 0.45 ) * smoothstep( 0.16, 0.14, length( s2 ) );
  for ( int i = 0; i < 34; i ++ ) {
    vec3 q = ( p + way * run ) / R; float ground = q.y + 0.42 - 0.05 * mist( q * 5.0 ), d = ground; vec3 ink = vec3( 0.75, 0.07, 0.04 ) * ( 0.6 + 0.8 * dots( floor( q.xz * 40.0 ) ) );
    for ( int j = 0; j < 7; j ++ ) { float f = float( j ), w = f * 0.9 + 0.3, u = j == 0 ? 0.0 : 0.13 + 0.05 * mod( f, 3.0 ), tall = j == 0 ? 0.75 : 0.32 + 0.16 * mod( f * 1.7, 2.0 ); vec3 e = q - vec3( cos( w ) * u, -0.42, sin( w ) * u ); float cone = max( ( length( e.xz ) - 0.062 * max( 0.0, 1.0 - e.y / tall ) ) * 0.95, e.y - tall ); if ( cone < d ) { d = cone; ink = mix( vec3( 0.85, 0.5, 0.25 ), vec3( 1.0, 0.85, 0.55 ), step( 0.72, dots( floor( vec2( atan( e.x, e.z ) * 5.0, e.y * 38.0 ) ) ) ) ) * ( 0.35 + 0.65 * e.y / tall + 0.3 ); } }
    if ( d < 0.006 ) { got = ink; break; }
    run += max( d * 0.8, 0.01 ) * R; if ( run > far ) break;
  }
  { vec3 q = p / R - vec3( 0.0, -0.42, 0.0 ); float bb = dot( q, way ), cc = dot( q, q ) - 0.24, dd = bb * bb - cc; if ( dd > 0.0 ) { vec3 m = normalize( q + way * ( - bb - sqrt( dd ) ) ); if ( m.y > 0.0 ) got += vec3( 1.0, 0.75, 0.45 ) * ( 0.05 + 0.6 * pow( 1.0 - abs( dot( m, way ) ), 3.0 ) + 0.6 * smoothstep( 0.96, 0.99, dot( reflect( way, m ), lamp ) ) ); } }
  return vec4( got + vec3( 1.0, 0.7, 0.4 ) * ( pow( 1.0 - facing, 3.0 ) * 0.5 + smoothstep( 0.95, 0.98, dot( reflect( way, n ), lamp ) ) * 0.6 ), 1.0 );
}`;

// Each egg: its enamel, its two colours, how it opens ('windows', 'open', or shut), what is in it, its stand, and its ticket. Four to a side.
const EGGS = [
  [{ k: 1, tint: '#0E2FB8', other: '#6FA0FF', how: 'windows', holds: 'planet', stand: 'claws', words: 'One world,|well wound' }, { k: 0, tint: '#C80E2C', other: '#FFB060', how: 'open', holds: 'tree', stand: 'urn', words: 'Flowers|on the hour' }, { k: 2, tint: '#0A9A56', other: '#D8FF70', how: 'shut', holds: null, stand: 'coil', words: 'Do not sit|on this one' }, { k: 7, tint: '#8FC8E8', other: '#FFFFFF', how: 'open', holds: 'cloud', stand: 'claws', words: 'Winter, with|a nursery' }],
  [{ k: 5, tint: '#0C1050', other: '#5A1A8C', how: 'windows', holds: 'sun', stand: 'urn', words: 'Night. Lamp|included' }, { k: 4, tint: '#E8A21C', other: '#F6E8CC', how: 'open', holds: 'city', stand: 'claws', words: 'Somebody|was homesick' }, { k: 6, tint: '#160C0C', other: '#FF6A1C', how: 'shut', holds: 'ember', stand: 'coil', words: 'Hatching' }, { k: 3, tint: '#8A1C7C', other: '#58F0E0', how: 'open', holds: 'bird', stand: 'urn', words: 'It sings|if you do' }],
];

export function eggs(parent, at, turn, time) {
  const [long, deep, foot, head] = [1.52, 0.62, 0.86, 1.42];
  const s = showcase(parent, { name: 'art-eggs', at, turn, both: true, low: [-long / 2, foot, 0], high: [long / 2, head, deep / 2], sky: '#3C3A48', bounce: '#33221A', power: 0.85, key: [-0.7, 3.4, 1.6], fill: 0.7, time });
  s.stuffOf('enamel', withinMaterial(time, ENAMEL, { side: THREE.DoubleSide }), 0);
  s.stuffOf('world', withinMaterial(time, WORLD), 0);
  s.sheet(1024, 512, (pen) => {
    plateOn(pen, 0, 0, 1024, 148, 'EIGHT EGGS', 'SEVEN ARE BY A JEWELLER');
    EGGS.flat().forEach((e, k) => ticketOn(pen, (k % 4) * 256, 156 + Math.floor(k / 4) * 124, 252, 120, k, e.words));
  });
  const cell = (k) => { const [x, y] = [(k % 4) * 256, 156 + Math.floor(k / 4) * 124]; return [x / 1024, y / 512, (x + 252) / 1024, (y + 120) / 512]; };
  // The stand: ebony on six turned legs, gilt at every turning, a stretcher low between them.
  s.put('ebony', block(long + 0.1, 0.045, deep + 0.1, 0.012), [0, foot - 0.028, 0]);
  s.put('ebony', block(long - 0.02, 0.1, deep - 0.02, 0.006), [0, foot - 0.1, 0]);
  for (const z of [-1, 1]) { s.put('gold', moulded([[0, 0], [0.01, 0.003], [0.004, 0.01], [0.012, 0.018], [0, 0.022]], long + 0.02), [0, foot - 0.153, z * (deep / 2 - 0.012)], [0, z > 0 ? 0 : Math.PI, 0]); s.put('gold', block(long + 0.104, 0.008, 0.006, 0.002), [0, foot - 0.028, z * (deep / 2 + 0.049)]); }
  for (const x of [-1, 1]) s.put('gold', block(0.006, 0.008, deep + 0.104, 0.002), [x * (long / 2 + 0.049), foot - 0.028, 0]);
  const leg = [[0.012, 0], [0.026, 0.012], [0.03, 0.034], [0.018, 0.056], [0.022, 0.09], [0.034, 0.2], [0.036, 0.26], [0.022, 0.36], [0.026, 0.372], [0.018, 0.39], [0.02, 0.6], [0.03, 0.63], [0.032, 0.7]];
  for (const x of [-long / 2 + 0.06, 0, long / 2 - 0.06]) for (const z of [-1, 1]) {
    s.put('ebony', turned(leg, 12), [x, 0.01, z * (deep / 2 - 0.06)]);
    for (const [r, y] of [[0.027, 0.066], [0.031, 0.375], [0.026, 0.61]]) s.put('gold', turned([[r - 0.006, -0.008], [r, 0], [r - 0.006, 0.008]], 12), [x, y, z * (deep / 2 - 0.06)]);
    s.foot(x, 0, z * (deep / 2 - 0.06), 0.05);
  }
  for (const z of [-1, 1]) s.put('ebony', rod(0.011, long - 0.12, 8), [0, 0.14, z * (deep / 2 - 0.06)], [0, 0, Math.PI / 2]);
  for (const x of [-long / 2 + 0.06, 0, long / 2 - 0.06]) s.put('ebony', rod(0.011, deep - 0.12, 8), [x, 0.14, 0], [Math.PI / 2, 0, 0]);
  // Inside: velvet on two steps either side of a spine, a gilt sun stitched on it.
  const cloth = stuff('velvet', { color: '#1B0F3E' });
  s.put(cloth, block(long, 0.012, deep, 0.002), [0, foot, 0]);
  s.put(cloth, block(long - 0.02, 0.03, 0.2, 0.008), [0, foot + 0.015, 0]);
  s.put(stuff('velvet', { color: '#120A2C' }), block(long - 0.03, 0.42, 0.02, 0.008), [0, foot + 0.27, 0]);
  s.put('gold', block(long - 0.02, 0.012, 0.03, 0.003), [0, foot + 0.485, 0]);
  if (!LOW) for (const side of [-1, 1]) for (let k = 0; k < 40; k += 1) {
    const a = 0.1 + (k / 39) * (Math.PI - 0.2), r0 = 0.09, r1 = k % 2 ? 0.2 : 0.3 + 0.32 * Math.abs(Math.cos(a));
    const clip = Math.min(r1, 0.38 / Math.max(0.05, Math.sin(a)));
    s.put({ color: '#B8843A', rough: 0.5, metal: 0.8, kind: 2 }, new THREE.PlaneGeometry(0.0022, clip - r0), [Math.cos(a) * (r0 + clip) / 2, foot + 0.075 + Math.sin(a) * (r0 + clip) / 2, side * 0.0112], [0, side > 0 ? 0 : Math.PI, side * (a - Math.PI / 2)]);
  }
  // The glass and its frame.
  for (const x of [-1, 1]) for (const z of [-1, 1]) { s.put('brass', block(0.014, head - foot, 0.014, 0.004), [x * (long / 2), (foot + head) / 2, z * (deep / 2)]); s.put('gold', turned([[0.013, 0], [0.013, 0.006], [0.005, 0.012], [0.011, 0.024], [0.007, 0.036], [0, 0.04]], 12), [x * long / 2, head + 0.004, z * deep / 2]); }
  for (const y of [foot + 0.008, head]) { for (const z of [-1, 1]) s.put('brass', block(long, 0.014, 0.012, 0.004), [0, y, z * deep / 2]); for (const x of [-1, 1]) s.put('brass', block(0.012, 0.014, deep, 0.004), [x * long / 2, y, 0]); }
  for (const z of [-1, 1]) { s.pane(long, head - foot, [0, (foot + head) / 2, z * deep / 2]); reflects(s.group, new THREE.PlaneGeometry(long - 0.02, head - foot - 0.02), [0, (foot + head) / 2, z * (deep / 2 + 0.002)], [0, z > 0 ? 0 : Math.PI, 0]); }
  for (const x of [-1, 1]) s.pane(deep, head - foot, [x * long / 2, (foot + head) / 2, 0], [0, Math.PI / 2, 0]);
  s.pane(long, deep, [0, head + 0.004, 0], [-Math.PI / 2, 0, 0]);
  for (const z of [-1, 1]) s.print([0, 0, 1, 148 / 512], new THREE.PlaneGeometry(0.46, 0.066), [0, foot - 0.1, z * (deep / 2 - 0.007)], [0, z > 0 ? 0 : Math.PI, 0], 1, { rough: 0.3, metal: 0.4 });

  // An egg on its stand at (x, y, z), high tall, in the frame of the side it is on.
  const egg = (e, x, y, z, tall, k) => {
    const lift = e.stand === 'urn' ? 0.066 : e.stand === 'claws' ? 0.05 : 0.026;
    const base = y + lift - 0.012;
    const how = (extra) => ({ tint: e.tint, other: e.other, what: [e.k, e.how === 'windows' ? 1 : 0, 3.65, 10], unit: 10, foot: [x, base, z], ...extra });
    const spin = [0, k * 0.7, 0];
    if (e.how === 'open') {
      s.within('enamel', turned([[0, 0], ...shell(0.004, 0.53, 8)], 32), [x, base, z], spin, tall, how());
      s.put('gold', hoop(SHAPE(0.53), 0.016, 32, 5).rotateX(Math.PI / 2), [x, base + 0.53 * tall, z], [0, 0, 0], tall);
      // Its crown on a hinge behind, laid back; what it was drawn on stays the whole egg's, so its cutting runs on.
      const hinge = [x, base + 0.545 * tall, z - SHAPE(0.53) * tall];
      const lid = turned([...shell(0.54, 0.996, 7), [0, 1]], 32).translate(0, -0.545, SHAPE(0.53));
      s.within('enamel', lid, hinge, [-1.08, 0, 0], tall, how({ foot: [x, base, z] }));
      s.put('gold', hoop(SHAPE(0.54), 0.013, 32, 4).rotateX(Math.PI / 2).translate(0, 0, SHAPE(0.53)), hinge, [-1.08, 0, 0], tall);
      s.put('gold', rod(0.02, 0.12, 8), hinge, [0, 0, Math.PI / 2], tall);
    } else s.within('enamel', turned([[0, 0], ...shell(0.004, 0.996, 12), [0, 1]], 34), [x, base, z], spin, tall, how());
    // The stand.
    if (e.stand === 'urn') { s.put('gold', turned([[0.034, 0], [0.036, 0.005], [0.028, 0.012], [0.01, 0.02], [0.014, 0.028], [0.008, 0.036], [0.012, 0.046], [0.024, 0.056], [0.028, 0.062]], 16), [x, y, z]); }
    else if (e.stand === 'claws') {
      s.put('gold', turned([[0.036, 0], [0.038, 0.004], [0.03, 0.009], [0, 0.01]], 22), [x, y, z]);
      for (let c = 0; c < 4; c += 1) { const a = (c / 4) * TAU + 0.4; const q = (r, h) => [x + Math.sin(a) * r, y + h, z + Math.cos(a) * r]; s.put('gold', swept([q(0.026, 0.006), q(0.04, 0.02), q(0.03, 0.038), q(0.036, 0.056), q(0.047, 0.07)], 0.0034, 7, 4)); s.put('gold', ball(0.0055, 6), q(0.05, 0.073)); }
    } else {                                          // a serpent of gold, twice round it and its head on top
      const run = Array.from({ length: 30 }, (_, i) => { const t = i / 29, a = t * TAU * 2.35, h = t < 0.3 ? 0.05 : 0.05 + (t - 0.3) * 0.72; const r = t < 0.3 ? 0.33 + 0.1 * (0.3 - t) : SHAPE(h) + 0.03; return [x + Math.sin(a) * r * tall, base + (t < 0.3 ? 0.0 : h) * tall + (t < 0.3 ? -0.002 : 0), z + Math.cos(a) * r * tall]; });
      s.put('gold', swept(run, 0.0056, 54, 4));
      s.put('gold', new THREE.ConeGeometry(0.0085, 0.028, 8), run.at(-1), [0, 0, 1.4]);
    }
    s.foot(x, y, z, 0.05);
    // What it holds.
    const mid = [x, base + 0.5 * tall, z];
    const world = (kind, r, up, tint, other) => { s.put('gold', rod(0.0016, up * tall, 5), [x, base + up * tall / 2, z]); s.within('world', ball(r, 16), [x, base + up * tall, z], [0, 0, 0], 1, { tint, other, what: [kind, 0, r * 10, r * 20], unit: 10, foot: [x, base + up * tall - r, z] }); };
    if (e.holds === 'planet') { world(0, 0.052, 0.5, '#FFFFFF', '#FFFFFF'); s.lamp(mid, '#4C9CFF', 2.2, 0.34); }
    else if (e.holds === 'sun') { world(1, 0.034, 0.5, '#FF8A1C', '#FFFFFF'); s.lamp(mid, '#FF9A34', 3.0, 0.36); for (const [r, a] of [[0.045, 0.4], [0.053, -0.7]]) s.put('gold', hoop(r, 0.0013, 30, 4), mid, [Math.PI / 2 + a, a, 0]); }
    else if (e.holds === 'cloud') { world(2, 0.052, 0.62, '#2C6AFF', '#FF5AB4'); s.lamp([x, base + 0.7 * tall, z + 0.03], '#9A8CFF', 2.4, 0.34); }
    else if (e.holds === 'city') { world(3, 0.055, 0.62, '#FFFFFF', '#FFFFFF'); s.lamp([x, base + 0.7 * tall, z + 0.03], '#FF7A2C', 2.6, 0.36); }
    else if (e.holds === 'ember') s.lamp([x, base + 0.3 * tall, z + 0.09], '#FF4A14', 2.0, 0.32);
    else if (e.holds === 'tree') {
      const up = base + 0.42 * tall;
      s.put({ color: '#1E6A2A', rough: 0.6 }, turned([[SHAPE(0.48) * tall, 0], [0.03, 0.01], [0, 0.014]], 20), [x, up, z]);
      s.put('gold', swept([[x, up, z], [x + 0.004, up + 0.03, z], [x - 0.003, up + 0.06, z], [x, up + 0.09, z]], 0.0034, 8, 6));
      for (let b = 0; b < 9; b += 1) {
        const a = b * 2.4, h = 0.04 + b * 0.0065, r = 0.052 - Math.abs(b - 3.5) * 0.004, tip = [x + Math.sin(a) * r, up + h + 0.028, z + Math.cos(a) * r];
        s.put('gold', swept([[x, up + h, z], [x + Math.sin(a) * r * 0.5, up + h + 0.008, z + Math.cos(a) * r * 0.5], tip], 0.0014, 5, 4));
        for (let l = 0; l < (LOW ? 2 : 5); l += 1) { const q = [tip[0] + (chance(b * 7 + l) - 0.5) * 0.028, tip[1] + (chance(b * 3 + l * 5) - 0.4) * 0.024, tip[2] + (chance(b + l * 11) - 0.5) * 0.028]; s.put(l % 3 ? { color: '#FF7AA8', rough: 0.3, glow: 0.45 } : { color: '#FFF0E4', rough: 0.15, glow: 0.35 }, new THREE.OctahedronGeometry(0.0052 + 0.003 * chance(b + l), 0), q, [l, b, 0]); }
      }
      s.lamp([x, up + 0.08, z + 0.04], '#FF8AA0', 2.0, 0.32);
    } else if (e.holds === 'bird') {
      const up = base + 0.5 * tall;
      s.put('gold', turned([[SHAPE(0.5) * tall * 0.96, -0.004], [0.02, 0.004], [0.004, 0.01], [0.003, 0.036]], 20), [x, up, z]);
      const blue = { color: '#1E9CFF', rough: 0.22, metal: 0.4, glow: 0.12 }, teal = { color: '#10D8B0', rough: 0.22, metal: 0.4, glow: 0.15 };
      s.in([x, up + 0.052, z + 0.004], [0, -0.7, 0], () => {
        s.put(blue, ball(0.017, 16), [0, 0, 0], [0.5, 0, 0], [0.9, 1, 1.45]); s.put(teal, ball(0.0115, 14), [0, 0.021, 0.016]);
        s.put('gold', new THREE.ConeGeometry(0.0036, 0.014, 6), [0, 0.021, 0.032], [Math.PI / 2, 0, 0]);
        for (const e2 of [-1, 1]) { s.put({ color: '#FFFFFF', glow: 1, rough: 0.1 }, ball(0.002, 6), [e2 * 0.0085, 0.024, 0.0225]); for (let f = 0; f < 4; f += 1) s.put(f % 2 ? teal : blue, block(0.004, 0.0035, 0.046 - f * 0.006, 0.0015), [e2 * (0.018 + f * 0.0045), 0.012 + f * 0.007, -0.012 - f * 0.003], [0.75 - f * 0.1, e2 * (0.45 + f * 0.12), 0]); }
        for (let f = -2; f <= 2; f += 1) { s.put(f % 2 ? blue : teal, block(0.0055, 0.002, 0.056, 0.001), [f * 0.0055, -0.013, -0.046], [-0.3, -f * 0.16, 0]); s.put('gold', ball(0.0026, 6), [f * 0.0128, -0.021, -0.074]); }
      });
      s.lamp([x, up + 0.07, z + 0.05], '#3CE0D8', 2.0, 0.32);
    } else s.lamp([x, base + 0.5 * tall, z + 0.1], e.tint, 1.4, 0.3);
  };
  EGGS.forEach((side, f) => s.in([0, 0, 0], [0, f ? Math.PI : 0, 0], () => side.forEach((e, j) => {
    const x = -0.555 + j * 0.37, back = j % 2 === 1;
    // The open ones stand on rounds of their own, clear of the spine their crowns are laid back toward.
    const [y, z] = back ? [foot + 0.066, 0.186] : [foot + 0.006, 0.192];
    if (back) { s.put(stuff('velvet', { color: '#2A1658' }), turned([[0.088, 0], [0.09, 0.004], [0.086, 0.054], [0.08, 0.06], [0, 0.06]], 24), [x, foot + 0.006, z]); s.put('gold', hoop(0.0885, 0.0022, 28, 4).rotateX(Math.PI / 2), [x, foot + 0.011, z]); }
    egg(e, x, y, z, back ? 0.262 : 0.285, j + f * 4);
    s.print(cell(j + f * 4), new THREE.PlaneGeometry(0.1, 0.047), [x + (back ? 0 : 0.1), foot + 0.024, 0.281], [-0.45, 0, 0]);
  })));
  s.done();
  return s;
}

// A bell of glass on a plinth's top, a velvet round in it, a brass collar with lamps let into it and a plate;
// "stands" puts what it holds. r and tall are the bell's, y the plinth's top.
export function belled(parent, at, turn, time, { name, words, small, r = 0.17, tall = 0.5, light, cloth, throws = 1.6 }, stands) {
  const s = showcase(parent, { name, at, turn, sky: '#3A3C4C', bounce: '#2A1C14', power: 0.95, key: [-0.9, 2.6, 1.6], fill: 0.4, time });
  s.sheet(512, 128, (pen) => plateOn(pen, 0, 0, 512, 128, words, small));
  s.put('ebony', turned([[r * 0.7, 0], [r + 0.03, 0], [r + 0.034, 0.008], [r + 0.028, 0.02], [r + 0.03, 0.03], [r + 0.02, 0.044], [r + 0.012, 0.05]], 38));
  s.put('gold', turned([[r + 0.012, 0.046], [r + 0.016, 0.05], [r + 0.012, 0.062], [r + 0.004, 0.064]], 38));
  s.put(stuff('velvet', { color: cloth }), turned([[r, 0.05], [r - 0.004, 0.06], [r * 0.7, 0.066], [0, 0.066]], 36));
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU; s.put({ color: light, glow: 1.5, rough: 0.3 }, ball(0.0055, 7), [Math.sin(a) * (r - 0.012), 0.064, Math.cos(a) * (r - 0.012)]); }
  for (const a of [-0.6, 0.6, Math.PI]) s.lamp([Math.sin(a) * (r - 0.015), 0.09, Math.cos(a) * (r - 0.015)], light, throws, 0.42);
  s.lamp([0, tall * 0.95, -r * 0.8], light, throws * 0.9, 0.5);
  s.glass(turned(eased(eased([[r, 0.056], [r, tall * 0.62], [r * 0.95, tall * 0.76], [r * 0.79, tall * 0.88], [r * 0.52, tall * 0.965], [r * 0.2, tall * 0.996], [0, tall]])), 38), [0, 0, 0], [0, 0, 0], 1, light, 0.1);
  s.glass(turned([[0.004, 0], [0.012, 0.012], [0.017, 0.026], [0.012, 0.04], [0, 0.046]], 16), [0, tall - 0.004, 0], [0, 0, 0], 1, light);
  s.print([0, 0, 1, 1], new THREE.CylinderGeometry(r + 0.0355, r + 0.0355, 0.05, 14, 1, true, -0.55, 1.1), [0, -0.036, 0], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.put('brass', turned([[r + 0.034, -0.064], [r + 0.0345, -0.06], [r + 0.0345, -0.012], [r + 0.034, -0.008]], 40));
  stands(s);
  s.done();
  return s;
}
