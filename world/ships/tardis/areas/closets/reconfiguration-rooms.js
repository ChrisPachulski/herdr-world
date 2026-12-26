// Rooms not yet grown. In the pods on the tree, and in a rack over the bench, whole rooms are coming on, each
// a few inches across and lit from within: a library, a pool, a cloister, a stair, somewhere to sit. One sees
// in through whichever side is nearest, so each has its true depth from every way round; where a wall is not
// laid yet it is a net of light, and that edge climbs and falls back as the room is thought better of.
import { THREE, showcase, withinMaterial, turned, eased, ball, block, rod, swept, moulded, plateOn, ticketOn, TAU } from './showcase.js';
import { tints } from '../../books.js';

export const ROOM = { library: 0, pool: 1, console: 2, bedroom: 3, cloister: 4, stair: 5, garden: 6, hearth: 7, seed: 8 };

// Everything here is in lengths of the egg's own half width, from the middle of the room.
const [ACROSS, SHELVES] = [48, 9];                    // the books on one shelf of a library's wall, and its shelves
const GROWING = `
uniform sampler2D tomes;
const vec3 H = vec3( 0.7, 0.64, 0.7 );
mat2 spin( float a ) { return mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ); }
float slab( vec3 p, vec3 b ) { vec3 q = abs( p ) - b; return length( max( q, 0.0 ) ) + min( max( q.x, max( q.y, q.z ) ), 0.0 ); }
float post( vec3 p, float r, float h ) { return max( length( p.xz ) - r, abs( p.y ) - h ); }
void nearer( inout float d, inout vec4 ink, float e, vec4 c ) { if ( e < d ) { d = e; ink = c; } }
// What stands in the room: how far off, its colour, and in the fourth what light of its own it has. The floor is at y = -0.6.
float stands( vec3 p, float k, out vec4 ink ) {
  float d = 9.0; ink = vec4( 0.0 ); float y = p.y + H.y;
  if ( k == 0.0 ) {
    nearer( d, ink, slab( p - vec3( 0.0, -0.36, 0.05 ), vec3( 0.26, 0.018, 0.15 ) ), vec4( 0.45, 0.2, 0.08, 0.0 ) );
    vec3 q = vec3( abs( p.x ) - 0.21, p.y + 0.49, abs( p.z - 0.05 ) - 0.11 ); nearer( d, ink, post( q, 0.018, 0.12 ), vec4( 0.35, 0.14, 0.05, 0.0 ) );
    nearer( d, ink, post( p - vec3( 0.1, -0.27, 0.05 ), 0.01, 0.08 ), vec4( 0.9, 0.6, 0.2, 0.1 ) );
    vec3 s = p - vec3( 0.1, -0.19, 0.05 ); nearer( d, ink, max( length( s * vec3( 1.0, 1.4, 1.0 ) ) - 0.075, - s.y - 0.01 ), vec4( 0.1, 0.95, 0.4, 1.3 ) );
    nearer( d, ink, slab( p - vec3( -0.09, -0.325, 0.06 ), vec3( 0.06, 0.015, 0.045 ) ), vec4( 1.0, 0.9, 0.7, 0.3 ) );
    nearer( d, ink, slab( p - vec3( -0.42, 0.0, -0.1 ), vec3( 0.06, 0.6, 0.012 ) ), vec4( 0.4, 0.17, 0.06, 0.0 ) );
  } else if ( k == 1.0 ) {
    vec3 q = vec3( abs( p.x ) - 0.52, p.y, abs( abs( p.z ) - 0.27 ) - 0.27 ); nearer( d, ink, length( q.xz ) - 0.05 - 0.03 * smoothstep( 0.45, 0.6, p.y ), vec4( 0.9, 0.88, 0.8, 0.1 ) );
    nearer( d, ink, max( slab( p - vec3( 0.0, -0.56, 0.0 ), vec3( 0.7, 0.04, 0.7 ) ), - slab( p - vec3( 0.0, -0.5, 0.0 ), vec3( 0.4, 0.2, 0.5 ) ) ), vec4( 0.85, 0.8, 0.7, 0.05 ) );
    vec3 b = p - vec3( 0.12, -0.545, 0.2 + 0.05 * sin( time * 0.5 ) ); nearer( d, ink, length( vec2( length( b.xz ) - 0.06, b.y ) ) - 0.022, vec4( 1.0, 0.25, 0.1, 0.25 ) );
  } else if ( k == 2.0 ) {
    float a = atan( p.x, p.z ), r = length( p.xz ); float hex = r * cos( mod( a + 0.5236, 1.0472 ) - 0.5236 );
    nearer( d, ink, max( hex - 0.24 + 0.7 * max( p.y + 0.28, 0.0 ), abs( p.y + 0.26 ) - 0.06 ) * 0.8, vec4( mix( vec3( 0.2, 0.5, 0.42 ), vec3( 1.0, 0.7, 0.2 ), step( 0.72, dots( floor( vec2( a * 9.0, r * 40.0 ) ) ) ) ), step( 0.72, dots( floor( vec2( a * 9.0, r * 40.0 ) ) ) ) ) );
    nearer( d, ink, max( r - 0.08, abs( p.y + 0.45 ) - 0.15 ), vec4( 0.55, 0.4, 0.2, 0.0 ) );
    nearer( d, ink, max( r - 0.055, abs( p.y - 0.12 ) - 0.4 ), vec4( 0.15, 1.0, 0.72, 1.4 + 0.5 * sin( p.y * 22.0 - time * 3.0 ) ) );
    vec3 q = p; q.xz = spin( floor( a / 1.0472 + 0.5 ) * 1.0472 ) * q.xz; q.z = abs( q.z ); float bend = 0.5 - 0.42 * smoothstep( 0.0, 0.62, q.y ); nearer( d, ink, length( vec2( q.x, q.z - bend ) ) * 0.7 - 0.034, vec4( 0.75, 0.5, 0.25, 0.05 ) );
  } else if ( k == 3.0 ) {
    vec3 q = p - vec3( -0.2, -0.42, 0.0 ); nearer( d, ink, slab( q, vec3( 0.26, 0.09, 0.4 ) ) - 0.03, vec4( mix( vec3( 0.7, 0.08, 0.1 ), vec3( 0.1, 0.2, 0.5 ), step( 0.5, fract( q.z * 7.0 ) ) * step( q.z, 0.2 ) ), 0.05 ) );
    nearer( d, ink, slab( q - vec3( 0.0, 0.11, -0.3 ), vec3( 0.17, 0.025, 0.06 ) ) - 0.03, vec4( 1.0, 0.92, 0.8, 0.12 ) );
    nearer( d, ink, slab( q - vec3( 0.0, 0.18, -0.46 ), vec3( 0.29, 0.28, 0.02 ) ), vec4( 0.35, 0.15, 0.06, 0.0 ) );
    nearer( d, ink, post( p - vec3( 0.3, -0.48, -0.35 ), 0.09, 0.12 ), vec4( 0.4, 0.18, 0.07, 0.0 ) ); nearer( d, ink, post( p - vec3( 0.3, -0.3, -0.35 ), 0.012, 0.08 ), vec4( 0.9, 0.6, 0.2, 0.0 ) );
    vec3 s = p - vec3( 0.3, -0.18, -0.35 ); nearer( d, ink, max( length( s.xz ) - 0.09 + 0.5 * s.y, abs( s.y ) - 0.06 ), vec4( 1.0, 0.72, 0.36, 1.9 ) );
  } else if ( k == 4.0 ) {
    vec3 q = vec3( abs( p.x ), p.y, abs( abs( p.z ) - 0.32 ) ); float arch = max( abs( q.x - 0.36 ) - 0.05, - max( length( vec2( q.z, max( p.y - 0.0, 0.0 ) ) ) - 0.25, p.y - 0.3 ) ); nearer( d, ink, max( arch, abs( p.y ) - 0.6 ), vec4( mix( vec3( 0.55, 0.55, 0.5 ), vec3( 0.08, 0.42, 0.12 ), smoothstep( 0.45, 0.6, mist( p * 9.0 ) ) ), 0.0 ) );
    nearer( d, ink, length( ( p - vec3( 0.0, -0.5, 0.0 ) ) * vec3( 1.0, 2.0, 1.0 ) ) - 0.14, vec4( 0.5, 0.5, 0.48, 0.0 ) ); nearer( d, ink, length( p - vec3( 0.0, -0.3, 0.0 ) ) - 0.045, vec4( 0.6, 0.85, 1.0, 1.6 ) );
  } else if ( k == 5.0 ) {
    float r = length( p.xz ), a = atan( p.x, p.z ); nearer( d, ink, r - 0.045, vec4( 0.9, 0.62, 0.25, 0.1 ) );
    float each = 0.3927, n = floor( a / each ), turn_ = ( n + 0.5 ) * each / TAU * 0.86; float h = p.y - turn_; h -= 0.86 * floor( h / 0.86 + 0.5 ); nearer( d, ink, max( max( abs( h ) - 0.014, r - 0.42 ), 0.0 ) * 0.6 + 0.001, vec4( 0.62, 0.3, 0.12, 0.05 ) );
    float g = a / TAU * 0.86, u = p.y - g - 0.2; u -= 0.86 * floor( u / 0.86 + 0.5 ); nearer( d, ink, length( vec2( r - 0.42, u ) ) * 0.7 - 0.012, vec4( 1.0, 0.72, 0.3, 0.35 ) );
  } else if ( k == 6.0 ) {
    vec3 q = p + vec3( 0.06 * sin( p.y * 5.0 ), 0.0, 0.0 ); nearer( d, ink, max( length( q.xz ) - 0.05 + 0.03 * y, p.y - 0.12 ), vec4( 0.32, 0.18, 0.09, 0.0 ) );
    vec3 c = p - vec3( 0.0, 0.2, 0.0 ); float leaf = length( c * vec3( 0.95, 1.15, 0.95 ) ) - 0.36 + 0.2 * mist( p * 7.0 ) + 0.07 * mist( p * 19.0 ); nearer( d, ink, leaf * 0.6, vec4( mix( vec3( 0.75, 0.86, 0.95 ), vec3( 1.0, 0.55, 0.75 ), mist( p * 11.0 ) ), 0.1 ) );
    nearer( d, ink, ( p.y + 0.55 - 0.06 * mist( p * 6.0 ) - 0.03 * dots( floor( p.xz * 60.0 ) ) ) * 0.7, vec4( mix( vec3( 0.65, 0.06, 0.04 ), vec3( 0.95, 0.3, 0.1 ), dots( floor( p.xz * 60.0 ) ) ), 0.05 ) );
  } else if ( k == 7.0 ) {
    vec3 q = p - vec3( 0.0, -0.2, -0.6 ); nearer( d, ink, max( slab( q, vec3( 0.34, 0.4, 0.09 ) ), - slab( q - vec3( 0.0, -0.16, 0.05 ), vec3( 0.19, 0.2, 0.12 ) ) ), vec4( 0.6, 0.55, 0.5, 0.0 ) ); nearer( d, ink, slab( q - vec3( 0.0, 0.22, 0.05 ), vec3( 0.4, 0.02, 0.1 ) ), vec4( 0.4, 0.18, 0.07, 0.0 ) );
    vec3 f = q - vec3( 0.0, -0.3, 0.03 ); nearer( d, ink, ( length( f * vec3( 1.0, 0.5, 1.4 ) ) - 0.1 + 0.07 * mist( vec3( f.x * 13.0, f.y * 9.0 - time * 2.6, f.z * 13.0 ) ) ) * 0.5, vec4( mix( vec3( 1.0, 0.75, 0.25 ), vec3( 1.0, 0.22, 0.03 ), clamp( f.y * 3.4 + 0.4, 0.0, 1.0 ) ), 2.6 ) );
    vec3 c = p - vec3( 0.26, -0.42, 0.08 ); c.xz = spin( 0.7 ) * c.xz; nearer( d, ink, min( slab( c, vec3( 0.13, 0.08, 0.12 ) ), min( slab( c - vec3( 0.0, 0.14, 0.13 ), vec3( 0.13, 0.22, 0.03 ) ), slab( vec3( abs( c.x ) - 0.14, c.y - 0.07, c.z ), vec3( 0.025, 0.09, 0.12 ) ) ) ) - 0.022, vec4( 0.55, 0.06, 0.05, 0.03 ) );
  } else {
    vec3 q = p; for ( int i = 0; i < 3; i ++ ) { q = abs( q ) - 0.13; q.xz = spin( time * 0.13 + 0.6 ) * q.xz; q.xy = spin( 0.5 ) * q.xy; } nearer( d, ink, slab( q, vec3( 0.05, 0.012, 0.05 ) ) * 0.8, vec4( vTint, 0.9 ) );
  }
  return d;
}
// The walls, floor and ceiling seen from inside: at p on the face that faces n.
vec4 walls( vec3 p, vec3 n, float k ) {
  vec2 u = abs( n.x ) > 0.5 ? p.zy : abs( n.y ) > 0.5 ? p.xz : p.xy; bool down = n.y > 0.5, up = n.y < -0.5; vec3 c; float glow = 0.0;
  float round_ = length( vec2( fract( u.x / 0.3 + 0.5 * mod( floor( u.y / 0.26 ), 2.0 ) ) - 0.5, fract( u.y / 0.26 ) - 0.5 ) );
  if ( k == 0.0 ) {
    if ( down ) c = mix( vec3( 0.5, 0.05, 0.05 ), vec3( 0.8, 0.5, 0.2 ), step( 0.42, max( abs( u.x ), abs( u.y ) ) ) * step( max( abs( u.x ), abs( u.y ) ), 0.47 ) ); else if ( up ) c = vec3( 0.25, 0.12, 0.05 );
    else {                                               // the ship's own books, each its own leather, height, label and bands: four walls of nine shelves, 'what' the last telling which library
      float row = floor( ( u.y + H.y ) / 0.15 ), v = fract( ( u.y + H.y ) / 0.15 ), s = clamp( ( u.x + H.x ) / ( 2.0 * H.x ), 0.0, 0.9999 ) * ${ACROSS}.0, wall = n.x > 0.5 ? 0.0 : n.x < -0.5 ? 1.0 : n.z > 0.5 ? 2.0 : 3.0;
      ivec2 which = ivec2( int( s ) * 3, int( ( vWhat.w * 4.0 + wall ) * ${SHELVES}.0 + row ) ); vec4 a = texelFetch( tomes, which, 0 ), b = texelFetch( tomes, which + ivec2( 1, 0 ), 0 ), e = texelFetch( tomes, which + ivec2( 2, 0 ), 0 );
      float high = 0.58 + 0.36 * a.a, up = ( v - 0.1 ) / ( high - 0.1 ), wide = 0.41 + 0.08 * b.a, off = abs( fract( s ) - 0.5 ), bands = floor( e.a * 255.0 / 16.0 );
      vec3 hide = pow( a.rgb, vec3( 1.35 ) ) * 1.7 + 0.015, foil = e.rgb * e.rgb * 1.1;
      if ( v < 0.1 ) c = vec3( 0.42, 0.2, 0.08 ); else if ( v < high && off < wide ) { c = up > 0.62 && up < 0.8 ? mix( pow( b.rgb, vec3( 1.5 ) ) * 1.2, foil, step( abs( up - 0.71 ), 0.035 ) ) : hide; if ( bands > 0.5 && up < 0.62 && abs( fract( up * ( bands + 1.0 ) ) - 0.5 ) > 0.4 ) c = mix( c, foil, 0.55 ); c *= 0.5 + 0.65 * cos( off / wide * 1.3 ); } else c = vec3( 0.09, 0.035, 0.015 ); }
  } else if ( k == 1.0 ) { if ( down ) { float w = pow( 0.5 + 0.5 * sin( u.x * 26.0 + 3.0 * sin( u.y * 13.0 + time ) + time * 1.3 ) * sin( u.y * 23.0 - 3.0 * sin( u.x * 11.0 - time * 0.8 ) ), 3.0 ); c = mix( vec3( 0.0, 0.32, 0.55 ), vec3( 0.55, 1.0, 1.0 ), w ); glow = 0.8; } else { vec2 t = fract( u * 15.0 ); c = mix( vec3( 0.05, 0.36, 0.42 ), vec3( 0.12, 0.62, 0.6 ), dots( floor( u * 15.0 ) ) ) * ( 0.6 + 0.4 * step( 0.08, min( t.x, t.y ) ) ); if ( abs( u.y - 0.1 ) < 0.03 ) c = vec3( 1.0, 0.75, 0.3 ); } }
  else if ( k == 2.0 || k == 3.0 || k == 8.0 ) { c = down ? vec3( 0.3, 0.2, 0.11 ) * ( 0.6 + 0.5 * step( 0.2, fract( u.x * 12.0 ) ) ) : vec3( 0.55, 0.32, 0.14 ); if ( ! down ) { float lit = smoothstep( 0.33, 0.29, round_ ); c = mix( c * ( 1.0 - 0.5 * smoothstep( 0.44, 0.34, round_ ) ), vec3( 1.0, 0.78, 0.42 ), lit ); glow = lit * ( k == 3.0 ? 0.5 : 0.95 ); } if ( k == 3.0 && down ) c = mix( vec3( 0.4, 0.08, 0.07 ), c, step( 0.45, length( u ) ) ); }
  else if ( k == 4.0 ) { c = vec3( 0.42, 0.43, 0.42 ) * ( 0.6 + 0.5 * dots( floor( u * vec2( 8.0, 15.0 ) + vec2( 0.5 * mod( floor( u.y * 15.0 ), 2.0 ), 0.0 ) ) ) ); c = mix( c, vec3( 0.05, 0.3, 0.09 ), smoothstep( 0.5, 0.62, mist( vec3( u * 7.0, 1.0 ) ) ) ); if ( up ) { c = vec3( 0.05, 0.1, 0.3 ) + step( 0.96, dots( floor( u * 40.0 ) ) ); glow = 1.0; } }
  else if ( k == 5.0 ) { c = vec3( 0.42, 0.24, 0.12 ) * ( 0.7 + 0.5 * mist( vec3( u * 6.0, 2.0 ) ) ); if ( ! down && ! up ) { float s = length( vec2( mod( u.x + 0.165, 0.33 ) - 0.165, mod( u.y, 0.4 ) - 0.2 ) ); float lit = smoothstep( 0.075, 0.06, s ); c = mix( c, vec3( 1.0, 0.65, 0.25 ), lit ); glow = lit * 1.2; } }
  else if ( k == 6.0 ) { float h = p.y + 0.6; c = mix( vec3( 1.0, 0.62, 0.3 ), vec3( 0.35, 0.18, 0.5 ), clamp( h * 0.9, 0.0, 1.0 ) ); c = mix( c, vec3( 1.0, 0.85, 0.7 ), 0.5 * smoothstep( 0.5, 0.75, mist( vec3( p.x * 3.0 + time * 0.04, p.y * 8.0, p.z * 3.0 ) ) ) ); glow = 0.75; if ( ! down && ! up ) { float hill = 0.2 + 0.1 * sin( u.x * 7.0 ) + 0.06 * sin( u.x * 17.0 ); if ( h < hill ) c = vec3( 0.3, 0.1, 0.16 ); } }
  else { c = down ? vec3( 0.36, 0.17, 0.07 ) * ( 0.7 + 0.5 * step( 0.12, fract( u.x * 11.0 ) ) ) : vec3( 0.1, 0.24, 0.2 ) * ( 0.8 + 0.4 * step( 0.5, fract( u.x * 9.0 ) ) ); if ( down && length( u - vec2( 0.05, -0.1 ) ) < 0.36 ) c = vec3( 0.55, 0.1, 0.07 ) * ( 0.7 + 0.5 * step( 0.5, fract( length( u - vec2( 0.05, -0.1 ) ) * 14.0 ) ) ); if ( ! down && ! up && p.y < -0.25 ) c = vec3( 0.32, 0.15, 0.06 ); }
  return vec4( c, glow );
}
vec4 scene( vec3 from, vec3 way ) {
  float k = vWhat.x, R = vWhat.z; vec3 o = from / R; float turn_ = vWhat.y * 6.28 + time * 0.09 * ( fract( vWhat.y * 7.0 ) > 0.5 ? 1.0 : -1.0 ); o.xz = spin( turn_ ) * o.xz; vec3 w = way; w.xz = spin( turn_ ) * w.xz;
  float facing = max( dot( normalize( vFace ), - way ), 0.0 );
  // The water it hangs in: threads of light, and what rises.
  float b = dot( o, w ); vec3 near = o - w * b; float a = sin( near.x * 6.0 + 1.7 * sin( near.y * 5.0 - time * 0.5 ) + time * 0.2 ), c = sin( near.z * 7.0 - 1.5 * sin( near.x * 5.0 + time * 0.3 ) + near.y * 5.0 ); float thread = pow( 1.0 - abs( a * 0.6 + c * 0.4 ), 9.0 );
  vec3 g = near * 9.0; g.y -= time * 0.5; float mote = step( 0.93, hash3( floor( g ) ) ) * smoothstep( 0.4, 0.0, length( fract( g ) - 0.5 ) );
  vec3 pale = mix( vTint, vec3( 1.0, 0.95, 0.8 ), 0.4 );
  vec3 got = vTint * ( 0.05 + 0.16 * pow( 1.0 - facing, 2.0 ) ) + pale * ( thread * 0.16 + mote * 0.9 ) * ( 0.3 + 0.7 * facing ); float hide = 0.12 + 0.25 * pow( 1.0 - facing, 2.0 );
  vec3 iw = 1.0 / ( w + sign( w ) * 1e-4 ), t0 = ( - H - o ) * iw, t1 = ( H - o ) * iw, tn = min( t0, t1 ), tf = max( t0, t1 ); float in_ = max( max( tn.x, tn.y ), max( tn.z, 0.0 ) ), out_ = min( tf.x, min( tf.y, tf.z ) );
  if ( out_ > in_ ) {
    float laid = k == 8.0 ? -0.5 : 0.5 + 0.26 * sin( time * 0.12 + vWhat.y * 20.0 );      // how high it is built
    vec3 p = o + w * out_; vec3 n = out_ == tf.x ? vec3( - sign( w.x ), 0.0, 0.0 ) : out_ == tf.y ? vec3( 0.0, - sign( w.y ), 0.0 ) : vec3( 0.0, 0.0, - sign( w.z ) );
    vec3 lampAt = k == 0.0 ? vec3( 0.1, -0.1, 0.05 ) : k == 1.0 ? vec3( 0.0, -0.45, 0.0 ) : k == 2.0 ? vec3( 0.0, 0.1, 0.0 ) : k == 3.0 ? vec3( 0.3, -0.12, -0.3 ) : k == 4.0 ? vec3( 0.0, -0.2, 0.0 ) : k == 7.0 ? vec3( 0.0, -0.35, -0.4 ) : vec3( 0.2, 0.4, 0.3 );
    vec3 lampInk = k == 1.0 ? vec3( 0.4, 1.0, 1.1 ) : k == 2.0 ? vec3( 0.6, 1.1, 0.8 ) : k == 4.0 ? vec3( 0.7, 0.9, 1.2 ) : k == 7.0 ? vec3( 1.5, 0.7, 0.25 ) : vec3( 1.3, 0.9, 0.5 );
    float run = in_; bool struck = false; vec4 ink;
    for ( int i = 0; i < STEPS; i ++ ) { vec3 q = o + w * run; float d = stands( q, k, ink ); if ( d < 0.006 ) { struck = q.y < laid + 0.35; if ( struck ) break; d = 0.05; } run += max( d * 0.85, 0.008 ); if ( run > out_ ) break; }
    vec3 shown; float there = 1.0; vec3 at = p;
    if ( struck ) { at = o + w * run; vec2 e = vec2( 0.01, 0.0 ); vec4 no; float m = stands( at, k, no ); n = normalize( vec3( stands( at + e.xyy, k, no ) - m, stands( at + e.yxy, k, no ) - m, stands( at + e.yyx, k, no ) - m ) + 1e-5 ); }
    else { ink = walls( p, n, k ); }
    vec3 l = lampAt - at; float far = length( l ); l /= max( far, 1e-3 );
    shown = ink.rgb * 1.35 * ( 0.16 + ( 0.25 + 0.75 * max( dot( n, l ), 0.0 ) ) * lampInk / ( 0.5 + far * far * 2.6 ) * 0.95 + ink.a );
    shown += lampInk * pow( max( dot( reflect( w, n ), l ), 0.0 ), 24.0 ) * 0.22;
    vec3 edge3 = H - abs( at ); float corner = struck ? 1.0 : smoothstep( 0.0, 0.16, min( max( edge3.x, edge3.y ), min( max( edge3.y, edge3.z ), max( edge3.x, edge3.z ) ) ) ); shown *= 0.45 + 0.55 * corner;
    // Over the line it is built to: a net of light; on it, white heat.
    float up = at.y - laid - 0.07 * ( mist( at * 9.0 + time * 0.2 ) - 0.5 );
    if ( up > 0.0 ) { vec2 u = abs( n.x ) > 0.5 ? at.zy : abs( n.y ) > 0.5 ? at.xz : at.xy; vec2 f = abs( fract( u * 7.5 ) - 0.5 ); float net = smoothstep( 0.44, 0.49, max( f.x, f.y ) ); shown = pale * net * exp( - up * 1.6 ) * 0.9; there = net * 0.5 * exp( - up * 1.6 ); }
    shown += mix( vTint, vec3( 1.0 ), 0.5 ) * smoothstep( 0.035, 0.0, abs( up ) ) * 1.8;
    // The near edges of the room, drawn in light.
    vec3 q0 = H - abs( o + w * in_ ); float rim = min( max( q0.x, q0.y ), min( max( q0.y, q0.z ), max( q0.x, q0.z ) ) ); shown = mix( shown, pale * 1.1, smoothstep( 0.022, 0.006, rim ) * ( ( o + w * in_ ).y < laid ? 0.9 : 0.35 ) );
    float haze = 0.05 + 0.22 * pow( 1.0 - facing, 2.0 );
    got = mix( got, mix( shown, got + vTint * 0.12, haze ), max( there, 0.0 ) ) + ( 1.0 - there ) * shown; hide = max( hide, there );
    got += pale * mote * 0.5;
  }
  return vec4( got, clamp( hide, 0.0, 1.0 ) );
}`.replace(/TAU/g, '6.2831853');

let kept = null;                                      // the libraries' books, their colours on one small picture
const books = () => { if (!kept) { const many = 4 * 4 * SHELVES * ACROSS, { map, numbers } = tints('reconfiguration', many, ACROSS); kept = { map, of: (k) => numbers.slice((k * many) / 4, ((k + 1) * many) / 4) }; } return kept; };
const growing = (time) => withinMaterial(time, GROWING, { clear: true, uniforms: { tomes: { value: books().map } } });
// Which library this is, of the four; the ship's list of books is told of what stands in it.
const shelved = (parent, k) => { const those = new THREE.Object3D(); those.name = 'tardis-books-reconfiguration'; those.userData.books = books().of(k); parent.add(those); return k; };

// The rooms in the tree's own pods: pods a list of { at, high, own, room, color, up }, line the egg's outline one metre tall about its middle, full its half width.
export function podRooms(parent, time, pods, line, full, widest) {
  const s = showcase(parent, { name: 'reconfiguration-grown', time });
  s.stuffOf('grown', growing(time), 2);
  let library = 0;
  for (const { at, high, own, room, color, up = 1 } of pods) s.within('grown', turned(line.map(([r, y]) => [r * 0.94, y * 0.95]), 20), at, [up < 0 ? Math.PI : 0, 0, 0], high, { tint: color, what: [room, (own * 0.37) % 1, 1, room === ROOM.library ? shelved(parent, library++) : 1], unit: 1 / full, foot: [at[0], at[1] + widest * high * up, at[2]] });
  s.done();
}

// What is in the rack: the room, the light it grows in, and its ticket. Two rows of five.
const KEPT = [
  [['library', '#FFA84C', 'Library.|The good one'], ['pool', '#4CE8D8', 'Pool,|for library'], ['cloister', '#8CB8FF', 'Somewhere|to walk'], ['hearth', '#FF8A4C', 'Somewhere|to sit'], ['seed', '#D08CFF', 'Has not said']],
  [['garden', '#FF7A5C', 'Like home'], ['stair', '#FFC04C', 'Up. Or|down'], ['console', '#5CF0B0', 'Spare. Do|not tell her'], ['bedroom', '#FF9A7C', 'Guest'], ['library', '#9CD86C', 'Library.|Overspill']],
];
// The rack over the bench, "at" the wall at the foot of its middle.
export function nursery(parent, at, turn, time) {
  const [wide, low, head, deep] = [1.96, 0.05, 1.03, 0.25], floors = [0.05, 0.54], R = 0.116, tall = R / 0.327;
  const s = showcase(parent, { name: 'reconfiguration-nursery', at, turn, low: [-wide / 2, low, 0.012], high: [wide / 2, head, deep], boards: [floors[1] - 0.026, head], sky: '#3C3A32', bounce: '#2C1C10', power: 0.75, fill: 1.0, key: [0.4, 2.2, 1.8], time });
  s.stuffOf('grown', growing(time), 2);
  s.sheet(1024, 512, (pen) => { plateOn(pen, 0, 0, 1024, 140, 'ROOMS, NOT YET GROWN', 'WATER TWICE A CENTURY'); KEPT.flat().forEach((e, k) => ticketOn(pen, (k % 5) * 204, 150 + Math.floor(k / 5) * 104, 200, 100, k, e[2])); });
  const cell = (k) => { const [x, y] = [(k % 5) * 204, 150 + Math.floor(k / 5) * 104]; return [x / 1024, y / 512, (x + 200) / 1024, (y + 100) / 512]; };
  const bronze = { color: '#6E4626', rough: 0.36, metal: 0.85, kind: 2 };
  s.put({ color: '#20140C', rough: 0.5, kind: 1 }, new THREE.PlaneGeometry(wide, head - low), [0, (low + head) / 2, 0.012]);
  for (const x of [-1, 1]) { s.put('walnut', block(0.06, head - low + 0.1, deep + 0.02, 0.01), [x * (wide / 2 + 0.03), (low + head) / 2, deep / 2]); s.put(bronze, block(0.068, 0.05, deep + 0.03, 0.008), [x * (wide / 2 + 0.03), head - 0.02, deep / 2]); s.put(bronze, block(0.068, 0.05, deep + 0.03, 0.008), [x * (wide / 2 + 0.03), low + 0.01, deep / 2]); for (const y of [head - 0.02, low + 0.01]) s.put('brass', ball(0.009, 8), [x * (wide / 2 + 0.03), y, deep + 0.015]); }
  s.put('walnut', block(wide + 0.16, 0.05, deep + 0.05, 0.012), [0, head + 0.02, deep / 2 + 0.005]);
  s.put('brass', moulded([[0, 0], [0.012, 0.004], [0.004, 0.014], [0.014, 0.024], [0, 0.028]], wide + 0.16), [0, head - 0.034, deep + 0.012]);
  s.put('walnut', block(wide + 0.12, 0.12, deep + 0.02, 0.01), [0, low - 0.062, deep / 2]);
  s.print([0, 0, 1, 140 / 512], new THREE.PlaneGeometry(0.62, 0.085), [0, low - 0.062, deep + 0.0125], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  let library = 2;
  // The line that feeds them, along the back at the head of each row, a drip to each.
  KEPT.forEach((row, r) => {
    const y = floors[r], line = y + 0.462;
    if (r) { s.put('walnut', block(wide, 0.024, deep - 0.01, 0.005), [0, y - 0.0125, deep / 2]); s.put('brass', block(wide, 0.007, 0.007, 0.002), [0, y - 0.012, deep - 0.002]); }
    s.rail(-wide / 2 + 0.01, wide / 2 - 0.01, y, deep - 0.012, 0.196, 0.026);
    s.put('copper', rod(0.011, wide, 12), [0, line, 0.045], [0, 0, Math.PI / 2]);
    row.forEach(([room, color, words], j) => {
      const x = (j - 2) * 0.388, z = 0.128, mid = y + 0.056 + 0.5 * tall, own = 0.13 + ((j * 0.23 + r * 0.41) % 0.8), k = r * 5 + j;
      const outline = Array.from({ length: 14 }, (_, i) => { const t = 0.5 - 0.5 * Math.cos((i / 13) * Math.PI), h = -0.5 + 0.97 * t, up = h + 0.09; return [0.327 * Math.sqrt(Math.max(0, 1 - (up / (up < 0 ? 0.41 : 0.56)) ** 2)), h]; });
      s.within('grown', turned(outline.filter((_, i) => i % 2 === 0 || i === 13).map(([q, h]) => [q * 0.955, h * 0.965]), 22), [x, mid, z], [0, 0, 0], tall, { tint: color, what: [ROOM[room], own, 1, room === 'library' ? shelved(parent, library++) : 1], unit: 1 / 0.327, foot: [x, mid - 0.09 * tall, z] });
      s.glass(turned(outline, 36), [x, mid, z], [0, 0, 0], tall, color, 0.25);
      s.lamp([x, mid - 0.02, z + 0.01], color, 3.6, 0.42);
      s.foot(x, y, z, 0.06);
      // Its nest: a brass cup of three claws on a turned foot; its cap, and the pipe that comes to it.
      s.put('brass', turned([[0.05, 0], [0.053, 0.006], [0.034, 0.013], [0.012, 0.022], [0.016, 0.034], [0.03, 0.045], [0.043, 0.058]], 24), [x, y, z]);
      for (let c = 0; c < 4; c += 1) { const a = (c / 4) * TAU + 0.78, q = (rr, h) => [x + Math.sin(a) * rr, y + h, z + Math.cos(a) * rr]; s.put('brass', swept([q(0.03, 0.04), q(0.078, 0.066), q(0.108, 0.112), q(0.119, 0.15)], 0.0042, 6, 4)); s.put('brass', ball(0.007, 5), q(0.12, 0.154)); }
      s.put('brass', turned([[0.047, 0], [0.049, 0.006], [0.036, 0.02], [0.016, 0.03], [0.01, 0.046]], 22), [x, mid + 0.4 * tall, z]);
      s.put('copper', swept([[x, mid + 0.4 * tall + 0.04, z], [x, line - 0.02, z], [x, line + 0.004, z - 0.03], [x, line, 0.05]], 0.0055, 12, 6));
      s.put('brass', turned([[0.017, -0.012], [0.019, 0], [0.017, 0.012]], 12), [x, line, 0.045], [0, 0, Math.PI / 2]);
      s.put({ color, glow: 1.6 }, ball(0.007, 8), [x + 0.05, line, 0.058]);
      s.print(cell(k), new THREE.PlaneGeometry(0.084, 0.042), [x + 0.004, y + 0.024, deep + 0.001], [-0.2, 0, (j % 3 - 1) * 0.04]);   // hung on the rail
    });
  });
  s.done();
  return s;
}

// The ship's plan under its own bell, on the table at (x, z): the table's top at y, r across; and the plate on the seedlings' bed.
export function plated(parent, time, [x, y, z], r, bed) {
  const s = showcase(parent, { name: 'reconfiguration-bell', at: [x, y, z], turn: 0.75, power: 0.9, time });
  s.sheet(1024, 280, (pen) => { plateOn(pen, 0, 0, 1024, 136, 'THE SHIP, AT PRESENT'); plateOn(pen, 0, 142, 1024, 136, 'SEEDLINGS', 'DO NOT TAP THE GLASS'); });
  s.glass(turned(eased([[r, 0], [r, 0.2], [r * 0.97, 0.27], [r * 0.87, 0.35], [r * 0.68, 0.41], [r * 0.4, 0.45], [r * 0.14, 0.465], [0, 0.467]]), 64), [0, 0, 0], [0, 0, 0], 1, '#C8E0F0', 0);
  s.put('brass', turned([[r - 0.004, -0.004], [r + 0.012, 0], [r + 0.014, 0.012], [r + 0.004, 0.018]], 60));
  s.put('brass', turned([[0.012, 0], [0.022, 0.008], [0.01, 0.018], [0.018, 0.04], [0.007, 0.06], [0, 0.063]], 18), [0, 0.465, 0]);
  s.print([0, 0, 1, 136 / 280], new THREE.CylinderGeometry(r + 0.0325, r + 0.0325, 0.04, 14, 1, true, -0.34, 0.68), [0, -0.025, 0], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.done();
  const b = showcase(parent, { name: 'reconfiguration-seedlings', at: bed, turn: Math.PI, power: 0.7, time });
  b.sheet(1024, 280, (pen) => plateOn(pen, 0, 142, 1024, 136, 'SEEDLINGS', 'DO NOT TAP THE GLASS'));
  b.put('brass', block(0.52, 0.076, 0.008, 0.002), [0, 0, 0.004]);
  b.print([0, 142 / 280, 1, 278 / 280], new THREE.PlaneGeometry(0.5, 0.0665), [0, 0, 0.0095], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  b.rail(-1.18, 1.18, 0.214, -0.02, 0.236, 0.066);
  b.done();
}
