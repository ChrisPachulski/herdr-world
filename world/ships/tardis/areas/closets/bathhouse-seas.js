// The bath house's shelves: seas, kept. Somebody has gone about with a bottle, and brought back a storm
// with a ship in it, a berg, two suns going down on low water, a lighthouse, a whirlpool, the deep with
// its lanterns; each still going on in its glass. What is seen in one is worked out along the look going
// in (scene): its water, its sky and its weather, so it has depth, and shifts as one walks by.
import { THREE, showcase, withinMaterial, turned, eased, hoop, block, moulded, plateOn, ticketOn, chance, rod } from './showcase.js';

// What a sea is: 0 storm and a ship, 1 a reef and an island, 2 ice, 3 two suns, 4 a whirlpool, 5 night and
// its lights, 6 the deep, 7 a lighthouse, 8 fire, 9 a wet afternoon.
const SEAS = `
float level() { return vWhat.w * ( vWhat.x == 6.0 ? 0.86 : vWhat.x == 9.0 ? 0.16 : vWhat.x == 1.0 ? 0.56 : 0.44 ); }
float sea( vec2 p ) {
  float k = vWhat.x, s = vWhat.y * 17.0;
  if ( k == 4.0 ) { float r = length( p ); return level() + 0.16 - 0.95 * exp( - r * r * 7.0 ) + 0.045 * sin( atan( p.y, p.x ) * 3.0 + r * 15.0 - time * 4.0 ) * smoothstep( 0.05, 0.4, r ); }
  float a = k == 0.0 ? 0.1 : k == 7.0 ? 0.075 : k == 2.0 || k == 9.0 ? 0.018 : k == 8.0 ? 0.05 : 0.035;
  float w = sin( p.x * 4.4 + p.y * 2.1 - time * 1.5 + s ) + 0.6 * sin( p.y * 7.3 - p.x * 3.1 + time * 1.9 + s * 2.0 );
  float c = sin( p.x * 13.0 + p.y * 9.0 - time * 3.1 + s );
  return level() + a * ( w * 0.62 + 0.3 * c * c );
}
vec3 upOf( vec2 p ) { float e = 0.02; return normalize( vec3( sea( p - vec2( e, 0.0 ) ) - sea( p + vec2( e, 0.0 ) ), 2.0 * e, sea( p - vec2( 0.0, e ) ) - sea( p + vec2( 0.0, e ) ) ) ); }
float flash() { float beat = floor( time * 2.6 + vWhat.y * 9.0 ); return step( 0.86, dots( vec2( beat, 3.7 ) ) ) * ( 0.4 + 0.6 * step( 0.4, fract( time * 13.0 ) ) ); }
// The sky, or the far water, as it stands on the glass across at q.
vec3 skyAt( vec3 q ) {
  float k = vWhat.x, up = clamp( ( q.y - level() ) / max( vWhat.w - level(), 0.1 ), 0.0, 1.0 );
  float round_ = atan( q.x, - q.z );
  vec3 c = mix( vOther, vOther * vec3( 0.1, 0.13, 0.24 ), pow( up, 0.7 ) );
  if ( k == 0.0 ) {
    float m = mist( vec3( q.x * 2.6 + time * 0.12, q.y * 3.4, q.z * 2.6 ) ) * 0.65 + mist( q * 7.0 - time * 0.2 ) * 0.35;
    c = mix( vOther * 0.18, vOther * 0.9, m * m ) + vec3( 0.6, 0.72, 1.0 ) * flash() * m * 1.3;
    float bolt = abs( q.x - 0.25 * sin( floor( time * 2.6 ) * 2.3 ) - 0.16 * ( mist( vec3( q.y * 6.0, floor( time * 2.6 ), 1.0 ) ) - 0.5 ) - 0.05 * mist( vec3( q.y * 23.0, 1.0, 2.0 ) ) );
    c += vec3( 0.9, 0.95, 1.0 ) * flash() * smoothstep( 0.035, 0.0, bolt ) * 2.0;
  } else if ( k == 3.0 ) {
    c = mix( vOther * 1.35, vec3( 0.35, 0.07, 0.24 ), pow( up, 0.6 ) );
    float bars = smoothstep( 0.5, 0.75, cloud( vec2( round_ * 2.0, q.y * 11.0 ) ) );
    c = mix( c, vec3( 0.5, 0.1, 0.2 ), bars * 0.5 );
    float d1 = length( vec2( round_ * 0.55 + 0.12, q.y - level() - 0.24 ) ), d2 = length( vec2( round_ * 0.55 - 0.3, q.y - level() - 0.52 ) );
    c += vec3( 1.0, 0.72, 0.3 ) * ( smoothstep( 0.17, 0.155, d1 ) * 1.3 + 0.35 * exp( - d1 * 4.0 ) ) + vec3( 1.0, 0.9, 0.8 ) * ( smoothstep( 0.075, 0.065, d2 ) + 0.18 * exp( - d2 * 8.0 ) );
  } else if ( k == 5.0 ) {
    c = vec3( 0.012, 0.02, 0.05 );
    float hang = 0.0;
    for ( int i = 0; i < 3; i ++ ) { float f = float( i ); float line = level() + 0.3 + 0.24 * f + 0.13 * sin( round_ * ( 2.0 + f ) + time * ( 0.3 + 0.1 * f ) + f * 2.0 ) ; float h = q.y - line; hang += smoothstep( -0.02, 0.05, h ) * exp( - h * 3.4 ) * ( 0.45 + 0.55 * cloud( vec2( round_ * 13.0 + time * 0.5 + f * 9.0, f ) ) ); }
    c += mix( vOther, vec3( 0.6, 0.12, 0.85 ), smoothstep( 0.3, 1.0, up ) ) * min( hang, 1.3 ) * 0.6;
    vec2 g = vec2( round_ * 13.0, q.y * 17.0 ); c += vec3( 0.9 ) * step( 0.93, dots( floor( g ) + 3.0 ) ) * smoothstep( 0.3, 0.05, length( fract( g ) - 0.5 ) );
  } else if ( k == 8.0 ) c = mix( vec3( 0.7, 0.13, 0.02 ), vec3( 0.03, 0.01, 0.015 ), pow( up, 0.5 ) ) * ( 0.6 + 0.7 * mist( vec3( q.x * 3.0, q.y * 3.0 - time * 0.4, q.z * 3.0 ) ) );
  else if ( k == 9.0 ) c = mix( vec3( 0.32, 0.38, 0.42 ), vec3( 0.13, 0.16, 0.2 ), up );
  else if ( k == 7.0 || k == 4.0 ) { vec2 g = vec2( round_ * 11.0, q.y * 15.0 ); c += vec3( 0.7 ) * step( 0.95, dots( floor( g ) + 7.0 ) ) * smoothstep( 0.3, 0.05, length( fract( g ) - 0.5 ) ) * up; }
  else if ( k == 1.0 ) c = mix( vOther, vec3( 0.16, 0.42, 0.75 ), up ) * ( 0.85 + 0.55 * smoothstep( 0.5, 0.8, mist( vec3( q.x * 2.4 + time * 0.05, q.y * 5.0, q.z * 2.4 ) ) ) );
  return c;
}
// What stands in it: how far it is from q, and its colour.
float solidAt( vec3 q, out vec3 ink ) {
  float k = vWhat.x; ink = vec3( 0.0 );
  if ( k == 0.0 ) {                                     // a ship, small and well heeled over
    float y = level() + 0.09 * sin( time * 1.5 + vWhat.y * 17.0 ) + 0.02;
    vec3 p = q - vec3( 0.0, y, 0.0 );
    float a = 0.42 * sin( time * 1.5 + 0.9 ), b = 0.24 * sin( time * 1.1 ); p.xy = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * p.xy; p.yz = mat2( cos( b ), sin( b ), - sin( b ), cos( b ) ) * p.yz;
    float hull = max( length( p * vec3( 0.42, 1.0, 1.15 ) - vec3( 0.0, 0.03, 0.0 ) ) - 0.095, p.y - 0.035 - 0.25 * p.x * p.x );
    float sails = 9.0;
    for ( int i = 0; i < 3; i ++ ) { float x = -0.13 + 0.13 * float( i ), h = 0.17 + ( i == 1 ? 0.05 : 0.0 ); vec3 s = p - vec3( x, h, 0.0 ); s.x -= 0.03 * ( 1.0 - s.z * s.z * 60.0 ); sails = min( sails, max( max( abs( s.x ) - 0.008, abs( s.y ) - h * 0.62 ), abs( s.z ) - 0.085 + 0.12 * s.y ) ); sails = min( sails, max( length( ( p - vec3( x, 0.2, 0.0 ) ).xz ) - 0.008, abs( p.y - 0.19 ) - 0.2 ) ); }
    ink = sails < hull ? vec3( 0.95, 0.86, 0.66 ) : vec3( 0.36, 0.16, 0.07 );
    return min( hull, sails );
  }
  if ( k == 1.0 ) {
    vec3 p = q - vec3( 0.06, level() - 0.2, -0.05 );
    float bank = length( p * vec3( 0.55, 1.0, 0.6 ) ) - 0.27 + 0.03 * mist( q * 9.0 );
    vec3 t = p - vec3( 0.02 + 0.35 * ( p.y - 0.25 ) * ( p.y - 0.25 ), 0.45, 0.0 );
    float trunk = max( length( t.xz ) - 0.014, abs( t.y ) - 0.22 );
    vec3 l = p - vec3( 0.05, 0.68, 0.0 ); float a = atan( l.z, l.x ), r = length( l.xz );
    float palm = max( abs( l.y + r * r * 2.4 ) - 0.014, r - 0.24 * ( 0.55 + 0.45 * abs( cos( a * 3.5 ) ) ) );
    float reef = length( ( q - vec3( -0.42, 0.3, 0.2 ) ) * vec3( 1.0, 0.8, 1.0 ) ) - 0.2 + 0.11 * mist( q * 14.0 );
    reef = min( reef, length( ( q - vec3( 0.45, 0.26, 0.25 ) ) * vec3( 1.0, 1.2, 1.0 ) ) - 0.2 + 0.12 * mist( q * 17.0 + 3.0 ) );
    float d = min( min( bank, reef ), min( trunk, palm ) );
    ink = d == palm ? vec3( 0.2, 0.62, 0.16 ) : d == trunk ? vec3( 0.42, 0.26, 0.12 ) : d == reef ? mix( vec3( 1.0, 0.25, 0.32 ), vec3( 1.0, 0.65, 0.2 ), mist( q * 6.0 ) ) : vec3( 0.95, 0.82, 0.56 );
    return d;
  }
  if ( k == 2.0 ) {
    vec3 p = q - vec3( 0.03, level() - 0.1, 0.0 ); float a = 0.6 + 0.05 * sin( time * 0.3 ); p.xz = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * p.xz; p.x += 0.2 * p.y;
    float d = max( dot( abs( p ), vec3( 0.95, 0.52, 0.85 ) ) - 0.43, dot( p, normalize( vec3( 0.7, 0.8, 0.3 ) ) ) - 0.34 );
    vec3 s = p - vec3( -0.3, 0.1, 0.2 ); d = min( d, dot( abs( s ), vec3( 0.9, 0.7, 1.0 ) ) - 0.2 );
    ink = mix( vec3( 0.5, 0.86, 1.0 ), vec3( 1.0 ), smoothstep( -0.05, 0.35, p.y ) );
    return d * 0.8;
  }
  if ( k == 7.0 ) {
    vec3 p = q - vec3( 0.05, level(), 0.0 );
    float rock = length( ( p + vec3( 0.0, 0.16, 0.0 ) ) * vec3( 0.7, 1.0, 0.8 ) ) - 0.25 + 0.13 * mist( q * 8.0 );
    float tower = max( length( p.xz ) - 0.085 + 0.05 * p.y, abs( p.y - 0.36 ) - 0.32 );
    float head = max( length( p.xz ) - 0.055, abs( p.y - 0.75 ) - 0.06 );
    float cap = max( length( p.xz ) - 0.08 + ( p.y - 0.8 ) * 0.9, abs( p.y - 0.85 ) - 0.045 );
    float gallery = max( length( p.xz ) - 0.1, abs( p.y - 0.68 ) - 0.012 );
    float d = min( min( rock, tower ), min( head, min( cap, gallery ) ) );
    ink = d == rock ? vec3( 0.16, 0.14, 0.15 ) : d == tower ? mix( vec3( 0.95, 0.9, 0.82 ), vec3( 0.8, 0.09, 0.07 ), step( 0.5, fract( p.y * 4.4 ) ) ) : d == head ? vec3( 6.0, 4.6, 2.4 ) : vec3( 0.2, 0.05, 0.05 );
    return d;
  }
  return 9.0;
}
vec4 scene( vec3 from, vec3 way ) {
  float k = vWhat.x, R = vWhat.z, H = vWhat.w;
  float a = max( dot( way.xz, way.xz ), 1e-4 ), b = dot( from.xz, way.xz ), c = dot( from.xz, from.xz ) - R * R;
  float far = ( - b + sqrt( max( b * b - a * c, 0.0 ) ) ) / a;
  if ( way.y > 0.0 ) far = min( far, ( H - from.y ) / way.y ); else far = min( far, - from.y / min( way.y, -1e-4 ) );
  far = clamp( far, 0.02, R * 2.5 );
  float stride = far / float( STEPS ), run = 0.0, left = 1.0;
  bool under = from.y < sea( from.xz );
  bool hit = false;
  vec3 got = vec3( 0.0 ), ink;
  float turnAt = time * 0.9;
  for ( int i = 0; i < STEPS; i ++ ) {
    vec3 q = from + way * run;
    float top = sea( q.xz );
    float near = solidAt( q, ink );
    if ( near < 0.008 ) {                               // lit from over it, and by the water under
      vec2 e = vec2( 0.012, 0.0 ); vec3 no;
      float nx = solidAt( q + e.xyy, no ) - near, ny = solidAt( q + e.yxy, no ) - near, nz = solidAt( q + e.yyx, no ) - near;
      vec3 n = normalize( vec3( nx, ny, nz ) + 1e-5 );
      float lamp = clamp( dot( n, normalize( vec3( -0.5, 0.75, 0.45 ) ) ), 0.0, 1.0 );
      vec3 shown = ink * ( 0.2 + 0.95 * lamp ) * ( k == 0.0 ? 0.55 + flash() : 1.0 ) + ink * vTint * 0.35 * max( - n.y + 0.4, 0.0 );
      if ( q.y < top ) shown = mix( shown * ( vTint + 0.25 ), vTint * 0.35, clamp( ( top - q.y ) * 1.3, 0.0, 0.75 ) ) * ( 0.75 + 0.6 * pow( abs( sin( q.x * 19.0 + time ) * sin( q.z * 17.0 - time * 0.8 ) ), 3.0 ) );
      got += left * shown; left = 0.0; hit = true;
      break;
    }
    if ( q.y < top ) {
      if ( ! under ) {                                  // struck from over it: the sky in it, foam on its crests, its own colour through them
        float a0 = max( run - stride, 0.0 ), a1 = run;
        for ( int j = 0; j < 4; j ++ ) { float m = 0.5 * ( a0 + a1 ); vec3 h = from + way * m; if ( h.y < sea( h.xz ) ) a1 = m; else a0 = m; }
        q = from + way * a1;
        vec3 n = upOf( q.xz );
        float face = max( dot( n, - way ), 0.0 );
        vec3 back = reflect( way, n );
        float crest = smoothstep( 0.35, 1.0, ( q.y - level() ) / ( k == 0.0 ? 0.1 : 0.06 ) );
        vec3 water = vTint * ( 0.24 + 0.55 * crest + 0.25 * ( 1.0 - n.y ) * 4.0 );
        water = mix( water, skyAt( vec3( q.x + back.x * R, level() + abs( back.y ) * H * 0.4, q.z + back.z * R ) ), 0.1 + 0.75 * pow( 1.0 - face, 3.0 ) );
        float froth = crest * smoothstep( 0.42, 0.72, cloud( q.xz * 15.0 + vec2( time * 0.4, 0.0 ) ) );
        if ( k == 0.0 || k == 7.0 || k == 1.0 ) water = mix( water, vec3( 0.86, 0.93, 0.95 ) * ( k == 0.0 ? 0.65 + flash() : 0.85 ), froth );
        if ( k == 4.0 ) water += vec3( 0.7, 0.95, 0.95 ) * smoothstep( 0.55, 0.95, sin( atan( q.z, q.x ) * 3.0 + length( q.xz ) * 15.0 - time * 4.0 ) ) * 0.35;
        if ( k == 3.0 ) water += vec3( 1.0, 0.62, 0.22 ) * pow( max( dot( n, normalize( vec3( 0.0, 0.9, 0.5 ) ) ), 0.0 ), 90.0 ) * 1.2 + vec3( 1.0, 0.5, 0.15 ) * smoothstep( 0.2, 0.0, abs( q.x + 0.1 ) ) * step( 0.5, dots( floor( q.xz * vec2( 9.0, 26.0 ) + floor( time * 3.0 ) ) ) ) * 0.7;
        if ( k == 5.0 ) water += vOther * step( 0.8, dots( floor( q.xz * 24.0 ) ) ) * ( 0.5 + 0.5 * sin( time * 2.0 + q.x * 30.0 ) ) * 0.9;
        if ( k == 8.0 ) { float crust = smoothstep( 0.38, 0.56, cloud( q.xz * 7.0 + time * 0.12 ) * 0.7 + 0.3 * cloud( q.xz * 21.0 ) ); water = mix( vec3( 2.6, 1.0, 0.16 ), vec3( 0.07, 0.02, 0.02 ), crust ); }
        got += left * water; left = 0.0; hit = true;
        break;
      }
      float depth = top - q.y;
      vec3 body = vTint * ( 0.12 + 1.15 * exp( - depth * ( k == 6.0 ? 0.75 : 1.5 ) ) );
      float shaft = pow( 0.5 + 0.5 * sin( q.x * 8.0 + q.y * 2.2 + 2.0 * sin( q.z * 5.0 + time * 0.5 ) + time * 0.4 ), 5.0 );
      body += vTint * shaft * 0.7 * exp( - depth * 1.1 );
      if ( k == 8.0 ) body = vec3( 1.0, 0.22, 0.03 ) * ( 0.7 + 0.8 * mist( q * 6.0 - vec3( 0.0, time * 0.4, 0.0 ) ) );
      if ( k == 6.0 ) for ( int j = 0; j < 4; j ++ ) {  // its lanterns: bells that open and shut, and what trails from them
        float f = float( j ), beat = sin( time * 1.6 + f * 1.9 );
        vec3 o = q - vec3( 0.34 * R * sin( f * 2.4 + time * 0.11 ), H * ( 0.18 + 0.19 * f ) + 0.07 * sin( time * 0.5 + f * 2.0 ), 0.34 * R * cos( f * 2.4 + time * 0.13 ) );
        float wide = 0.15 + 0.03 * beat, r = length( o * vec3( 1.0, 1.25, 1.0 ) );
        body += vOther * ( exp( - abs( r - wide ) * 38.0 ) * step( -0.03, o.y ) * 3.4 + exp( - r * 12.0 ) * 0.9 );
        float hang = length( o.xz + 0.03 * vec2( sin( o.y * 16.0 + time * 2.0 + f ), cos( o.y * 14.0 + time * 1.7 ) ) );
        body += vOther * exp( - abs( hang - 0.06 ) * 60.0 ) * step( o.y, 0.0 ) * smoothstep( -0.5, 0.0, o.y ) * 1.6;
      }
      if ( k == 1.0 ) for ( int j = 0; j < 5; j ++ ) {  // fish, going round
        float f = float( j ), w = time * ( 0.35 + 0.07 * f ) + f * 1.3;
        vec3 o = q - vec3( cos( w ) * R * 0.68, level() * ( 0.34 + 0.12 * f ), sin( w ) * R * 0.68 ); vec2 ahead = vec2( - sin( w ), cos( w ) );
        float l = dot( o.xz, ahead ), s = dot( o.xz, vec2( ahead.y, - ahead.x ) ) + 0.015 * sin( time * 9.0 + l * 30.0 );
        float d = length( vec3( l * 0.55, o.y, s * 1.8 ) ); d = min( d, length( vec3( ( l + 0.085 ) * 1.3, o.y * 0.75, s * 2.4 ) ) + 0.008 );
        body += mix( vec3( 1.0, 0.45, 0.05 ), vec3( 1.0, 0.9, 0.3 ), fract( f * 0.4 ) ) * smoothstep( 0.05, 0.03, d ) * 14.0;
      }
      if ( k == 5.0 ) { vec3 g = q * 11.0; g.y -= time * 0.3; body += vOther * step( 0.96, hash3( floor( g ) ) ) * smoothstep( 0.5, 0.0, length( fract( g ) - 0.5 ) ) * 9.0; }
      float thick = stride * ( k == 6.0 || k == 1.0 ? 1.0 : 1.7 );
      got += left * body * thick;
      left *= exp( - thick * 0.95 );
    } else {
      if ( under ) { got += left * vTint * 0.45; left *= 0.4; under = false; }
      float air = 0.0;
      if ( k == 0.0 || k == 9.0 ) { vec3 g = vec3( q.x * 17.0 + q.y * ( k == 0.0 ? 5.0 : 0.6 ), q.y * 3.2 + time * 8.0, q.z * 17.0 ); air = step( 0.86, hash3( floor( g ) ) ) * smoothstep( 0.3, 0.05, length( fract( g.xz ) - 0.5 ) ) * ( q.y < H * 0.62 || k == 0.0 ? 3.2 : 0.0 ); got += left * stride * air * vec3( 0.6, 0.75, 0.9 ); }
      if ( k == 9.0 ) {                                 // one cloud, and what is coming down out of it
        vec3 o = ( q - vec3( 0.0, H * 0.72, 0.0 ) ) * vec3( 0.85, 1.7, 0.95 );
        float m = smoothstep( 0.0, 0.3, 0.52 * R - length( o ) + 0.5 * ( mist( q * 4.5 + vec3( time * 0.14, 0.0, 0.0 ) ) - 0.45 ) + 0.2 * mist( q * 11.0 ) );
        float d = m * stride * 11.0; got += left * d * mix( vec3( 0.2, 0.24, 0.3 ), vec3( 0.95, 0.94, 0.98 ), smoothstep( H * 0.6, H * 0.86, q.y ) ); left *= exp( - d );
      }
      if ( k == 2.0 ) { vec3 g = q * 13.0 + vec3( 0.8 * sin( time * 0.5 + q.y * 4.0 ), time * 1.1, 0.0 ); got += left * step( 0.93, hash3( floor( g ) ) ) * smoothstep( 0.4, 0.1, length( fract( g ) - 0.5 ) ) * 0.5; }
      if ( k == 7.0 ) {
        vec3 o = q - vec3( 0.05, level() + 0.75, 0.0 ); vec2 beam = vec2( cos( turnAt ), sin( turnAt ) ); float l = dot( o.xz, beam ), s = length( vec2( dot( o.xz, vec2( - beam.y, beam.x ) ), o.y ) );
        got += left * stride * vec3( 1.0, 0.85, 0.5 ) * ( smoothstep( 0.05 + 0.17 * abs( l ), 0.0, s ) * 2.0 + 0.5 * exp( - length( o ) * 7.0 ) );
      }
      if ( k == 8.0 ) { vec3 g = q * 9.0 - vec3( 0.6 * sin( q.y * 5.0 + time ), time * 1.6, 0.0 ); got += left * step( 0.95, hash3( floor( g ) ) ) * smoothstep( 0.3, 0.0, length( fract( g ) - 0.5 ) ) * vec3( 1.6, 0.6, 0.1 ); }
    }
    if ( left < 0.03 ) break;
    run += near < stride ? max( near * 0.75, 0.01 ) : stride;
    if ( run > far ) break;
  }
  if ( ! hit ) got += left * ( under ? vTint * 0.12 : skyAt( from + way * far ) );
  float facing = clamp( dot( normalize( vFace ), - way ), 0.0, 1.0 );
  got *= 0.3 + 0.8 * smoothstep( 0.0, 0.55, facing );
  return vec4( got * 1.12, 1.0 );
}`;

// The vessels at their full size: the glass's line from its foot to its lip, where its neck begins, how it is stopped.
const VESSELS = {
  globe: { neck: 11, sides: 30, stop: 'dome', of: [[0, 0], [0.05, 0], [0.053, 0.007], [0.02, 0.018], [0.02, 0.028], [0.046, 0.038], [0.082, 0.066], [0.1, 0.108], [0.1, 0.142], [0.083, 0.182], [0.052, 0.208], [0.034, 0.218], [0.032, 0.236], [0.042, 0.242], [0.04, 0.248]], foot: 5 },
  square: { neck: 7, sides: 4, stop: 'cube', of: [[0, 0], [0.098, 0], [0.108, 0.008], [0.108, 0.02], [0.104, 0.03], [0.104, 0.19], [0.094, 0.208], [0.034, 0.226], [0.028, 0.238], [0.028, 0.27], [0.044, 0.276], [0.044, 0.286], [0.03, 0.288]], foot: 1 },
  column: { neck: 6, sides: 26, stop: 'cap', of: [[0, 0], [0.06, 0], [0.066, 0.006], [0.064, 0.02], [0.064, 0.29], [0.06, 0.306], [0.05, 0.314], [0.05, 0.33], [0.056, 0.334]], foot: 1 },
  pear: { neck: 8, sides: 28, stop: 'drop', of: [[0, 0], [0.048, 0], [0.052, 0.006], [0.078, 0.03], [0.09, 0.066], [0.084, 0.108], [0.062, 0.156], [0.036, 0.2], [0.021, 0.236], [0.017, 0.278], [0.027, 0.283], [0.025, 0.29]], foot: 1 },
  melon: { neck: 8, sides: 48, ribs: 12, stop: 'dome', of: [[0, 0], [0.052, 0], [0.056, 0.006], [0.082, 0.03], [0.1, 0.07], [0.1, 0.1], [0.08, 0.14], [0.05, 0.158], [0.036, 0.164], [0.034, 0.184], [0.046, 0.19], [0.044, 0.196]], foot: 1 },
  hexed: { neck: 6, sides: 6, stop: 'drop', of: [[0, 0], [0.056, 0], [0.064, 0.01], [0.07, 0.14], [0.064, 0.22], [0.042, 0.25], [0.022, 0.266], [0.02, 0.3], [0.032, 0.305], [0.03, 0.312]], foot: 1 },
  drop: { neck: 9, sides: 26, stop: 'cork', of: [[0, 0], [0.036, 0], [0.038, 0.005], [0.012, 0.016], [0.011, 0.03], [0.036, 0.046], [0.062, 0.084], [0.066, 0.12], [0.052, 0.166], [0.028, 0.206], [0.016, 0.226], [0.015, 0.262], [0.024, 0.266], [0.022, 0.272]], foot: 5 },
  sloop: { neck: 6, sides: 30, stop: 'cork', of: [[0, 0.004], [0.06, 0], [0.084, 0.012], [0.088, 0.03], [0.088, 0.25], [0.07, 0.296], [0.034, 0.326], [0.027, 0.34], [0.027, 0.39], [0.036, 0.394], [0.034, 0.402]], foot: 1 },
};
// What stands on each shelf from the left: its vessel, its sea, its water and its sky, where along the shelf, its size, and what its ticket says.
const KEPT = [
  [['globe', 1, '#12B8B0', '#9FD8E8', -0.53, 1.3, 'Reef,|by daylight'], ['column', 6, '#0E3FA8', '#58E0FF', -0.27, 1.12, 'Four miles|down'], ['square', 9, '#5A7C8C', '#8C9AA4', -0.02, 1.02, 'Skegness,|a Tuesday'], ['sloop', 0, '#1C6E70', '#6C86A8', 0.42, 1, 'Do not|shake']],
  [['melon', 7, '#1A4E8C', '#33457C', -0.51, 1.18, 'Left on|for someone'], ['pear', 5, '#0B2F55', '#30FF9C', -0.255, 1.12, 'Midwinter'], ['globe', 2, '#2E9CC8', '#C8E4F4', 0.02, 1.12, 'Woman Wept'], ['hexed', 3, '#8A2C3A', '#FF8A34', 0.27, 1.14, 'Both suns,|low water'], ['column', 8, '#FF4A10', '#FF6A1C', 0.51, 0.98, 'Hot']],
  [['square', 5, '#1A1458', '#FF4AB0', -0.5, 0.98, 'North,|further'], ['drop', 6, '#4A16A8', '#FFA0E8', -0.26, 1.2, 'Lanterns'], ['melon', 4, '#0E8C7C', '#2C6A74', 0.0, 1.22, 'Mind|the middle'], ['pear', 0, '#4C8A1C', '#A8C04C', 0.27, 1.1, 'Acid. No|swimming'], ['drop', 3, '#5A3AA8', '#FFB05C', 0.5, 1.12, 'Last|evening']],
  [['pear', 1, '#22C89A', '#E8E0A8', -0.27, 0.92, 'Picnic'], ['globe', 6, '#0A6A5C', '#C8FF70', 0.0, 1.1, 'Old one.|Hungry'], ['hexed', 2, '#4A78D0', '#D8D0F0', 0.27, 0.96, 'Ice age']],
];
const SHELVES = [0.966, 1.436, 1.916, 2.366];

// "at" the foot of the wall the arch is in, "turn" the way it faces; "arch" the arch's line, "rise" how high its foot is.
export function seas(parent, at, turn, time, line, rise) {
  const [wide, front] = [1.5, 0.24];
  const s = showcase(parent, { name: 'bathroom-seas', at, turn, low: [-wide / 2, rise, 0.01], high: [wide / 2, rise + 2.05, front], boards: SHELVES.slice(1).map((y) => y - 0.028), sky: '#5A5044', bounce: '#33261C', power: 0.75, fill: 0.9, time });
  s.stuffOf('seas', withinMaterial(time, SEAS), 1);
  s.stuffOf('back', withinMaterial(time, 'vec4 scene( vec3 a, vec3 b ) { return vec4( 0.0 ); }'), 0);
  // The plate, and a ticket for each.
  s.sheet(1024, 760, (pen) => {
    plateOn(pen, 0, 0, 1024, 150, 'SEAS, VARIOUS', 'TO BE RETURNED TO THE TIDE');
    KEPT.flat().forEach(([, , , , , , words], k) => ticketOn(pen, (k % 4) * 256, 156 + Math.floor(k / 4) * 120, 252, 116, k, words));
  });
  const cell = (k) => { const [x, y] = [(k % 4) * 256, 156 + Math.floor(k / 4) * 120]; return [x / 1024, y / 760, (x + 252) / 1024, (y + 116) / 760]; };
  // The back of the arch: dark oiled boards, standing.
  const lining = new THREE.ShapeGeometry(new THREE.Shape(line.map(([x, y]) => new THREE.Vector2(x, y))), 1);
  s.put({ color: '#3A1D10', rough: 0.42, kind: 1 }, lining, [0, rise, 0.012]);
  for (let k = -5; k <= 5; k += 1) { const x = k * 0.128; const top = line.reduce((best, [lx, ly]) => (Math.abs(lx - x) < 0.09 ? Math.max(best, ly) : best), 0.6); s.put({ color: '#1A0C06', rough: 0.6 }, new THREE.PlaneGeometry(0.004, top - 0.02), [x, rise + top / 2 - 0.01, 0.0135]); }
  let count = 0;
  KEPT.forEach((row, r) => {
    const y = SHELVES[r];
    const w = r === 3 ? 0.98 : 1.44;
    if (r) {
      s.put('mahogany', block(w, 0.026, front - 0.014, 0.006), [0, y - 0.0135, front / 2 + 0.005]);
      s.put('mahogany', moulded([[0, 0], [0.012, 0.004], [0.006, 0.012], [0.016, 0.022], [0, 0.026]], w), [0, y - 0.027, front - 0.002]);
    }
    s.rail(-w / 2 + 0.03, w / 2 - 0.03, y, front - 0.004, 0.125);
    row.forEach(([name, kind, tint, other, x, size, words], j) => {
      const { of, neck, sides, stop, foot, ribs } = VESSELS[name];
      const z = 0.118 + 0.012 * Math.sin(j * 2.3 + r);
      const lying = name === 'sloop';
      // What is in it is seen through the glass's own edge, and can be turned a little coarser than the glass.
      const shapeOf = (points, round = sides) => {
        const made = turned(sides < 8 ? points : eased(points), round);
        if (sides < 8) made.rotateY(Math.PI / sides + (name === 'hexed' ? 0.2 : 0));
        if (ribs) { const p = made.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i), p.getZ(i)); const k = 1 - 0.07 * Math.abs(Math.sin((a * ribs) / 2)) ** 0.7 * Math.min(1, Math.hypot(p.getX(i), p.getZ(i)) / 0.05); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } }
        if (sides < 8) { const flat = made.toNonIndexed(); flat.computeVertexNormals(); return flat; }
        if (ribs) made.computeVertexNormals();
        return made;
      };
      const inner = of.slice(foot, neck).map(([q, h], i) => [Math.max(0, q - 0.0045), h + (i ? 0 : 0.004)]);
      const [bottom, head] = [inner[0][1], inner.at(-1)[1]];
      const belly = Math.max(...inner.map(([q]) => q));
      const own = chance(count * 3.7);
      const shape = shapeOf([[0, bottom], ...inner, [0, head]], sides < 12 ? sides : Math.round(sides * 0.72));
      const turnTo = lying ? [0, 0, -Math.PI / 2] : [0, name === 'square' ? (j % 2 ? 0.22 : -0.16) : own * 3, 0];
      const place = lying ? [x - 0.2, y + 0.024 + 0.088, z] : [x, y + 0.001, z];
      // Lying down, a vessel's sea still lies level: its measures are taken from its belly's lowest point.
      const half = lying ? 1.45 : belly * 10;
      s.within('seas', shape, place, turnTo, size, { tint, other, what: [kind, own, half, lying ? 1.67 : (head - bottom) * 10], unit: 10, foot: lying ? [x - 0.2 + (bottom + head) / 2, y + 0.024 + 0.0045, z] : [x, y + 0.001 + bottom * size, z] });
      s.glass(shapeOf(of), place, turnTo, size, other, name === 'globe' || name === 'square' ? 0.55 : 0.75);
      s.lamp([x, y + (lying ? 0.1 : (bottom + (head - bottom) * 0.42) * size), z + 0.02], '#' + new THREE.Color(tint).lerp(new THREE.Color(other), 0.42).getHexString(), kind === 8 ? 4.4 : 3.6, 0.42);
      if (!lying) s.foot(x, y, z, of[1][0] * size * 1.15);
      const [lip, tall] = of.at(-1);
      const mouth = lying ? [x - 0.2 + tall, place[1], z] : [x, y + tall * size - 0.012 * size, z];
      const cap = (stuff, points, n = 14, t = turnTo) => s.put(stuff, turned(points, n), mouth, lying ? [0, 0, -Math.PI / 2] : [0, t[1], 0], size);
      if (stop === 'cork') { cap('cork', [[lip * 0.9, -0.004], [lip * 1.1, 0.03], [lip, 0.034], [0, 0.034]], 12); cap('wax', [[lip * 1.12, 0.018], [lip * 1.2, 0.026], [lip * 1.12, 0.039], [lip * 0.4, 0.043], [0, 0.043]], 12); }
      else if (stop === 'dome') cap('brass', [[lip * 1.12, 0.004], [lip * 1.2, 0.01], [lip * 1.2, 0.02], [lip * 1.0, 0.026], [lip * 0.9, 0.04], [lip * 0.5, 0.054], [0.006, 0.06], [0.01, 0.07], [0.006, 0.08], [0, 0.082]], 18);
      else if (stop === 'cap') { cap('brass', [[lip * 1.04, -0.012], [lip * 1.1, -0.008], [lip * 1.1, 0.02], [lip * 0.95, 0.028], [0.012, 0.034], [0.008, 0.046], [0.016, 0.056], [0, 0.064]], 20); s.put('brass', turned([[0.069, 0], [0.071, 0.004], [0.069, 0.016], [0.065, 0.02]], 20), [x, y + 0.002, z], [0, 0, 0], size); }
      else if (stop === 'cube') { s.glass(block(0.05, 0.05, 0.05, 0.012).toNonIndexed(), [x, mouth[1] + 0.046 * size, z], turnTo, size, other); s.glass(turned([[0.024, 0], [0.024, 0.02]], 8), mouth, turnTo, size, other); }
      else s.glass(turned([[lip * 0.95, 0], [lip, 0.013], [0.009, 0.019], [0.018, 0.034], [0.022, 0.05], [0.015, 0.074], [0.004, 0.1], [0, 0.104]], 12), mouth, turnTo, size, other);
      // Its ticket on a thread at its neck, or on a stake before it.
      const [nq, nh] = of[neck + 1] ?? of.at(-3);
      if (lying) {
        for (const dx of [-0.13, 0.1]) { s.put('brass', hoop(0.093, 0.005, 20, 6, Math.PI * 0.86).rotateZ(Math.PI * 1.07).rotateY(Math.PI / 2), [x + dx, place[1], z]); for (const dz of [-1, 1]) s.put('brass', turned([[0.011, 0], [0.006, 0.01], [0.005, 0.03]], 8), [x + dx, y, z + dz * 0.052]); }
        s.print(cell(count), new THREE.PlaneGeometry(0.076, 0.035), [x + 0.165, y + 0.07, z + 0.055], [-0.2, 0.1, -0.12]);
      } else {
        s.put('cork', hoop(nq * size + 0.001, 0.0015, 14, 4).rotateX(Math.PI / 2), [x, y + nh * size, z]);
        const swell = Math.max(...of.filter(([, h]) => h < nh && h > nh - 0.06).map(([q]) => q)) * size;
        s.print(cell(count), new THREE.PlaneGeometry(0.076, 0.035), [x + 0.008, y + nh * size - 0.034, z + Math.max(nq * size + 0.012, swell * (name === 'column' || name === 'square' ? 1.02 : 0.86))], [name === 'column' || name === 'square' ? 0 : -0.62, 0, (j % 3 - 1) * 0.14]);
        const out = Math.max(nq * size + 0.012, swell * (name === 'column' || name === 'square' ? 1.02 : 0.86)) - nq * size;
        s.put('cork', rod(0.0009, Math.hypot(out, 0.018), 3), [x + 0.004, y + nh * size - 0.009, z + nq * size + out / 2], [-Math.atan2(out, 0.018), 0, 0]);
      }
      count += 1;
    });
  });
  // The plate on the front of the marble, under the lowest shelf.
  s.print([0, 0, 1, 150 / 760], new THREE.PlaneGeometry(0.62, 0.091), [0, 0.86, 0.268], [0, 0, 0], 1, { rough: 0.3, metal: 0.35 });
  s.put('brass', block(0.63, 0.1, 0.006, 0.002), [0, 0.86, 0.2635]);
  for (const x of [-0.3, 0.3]) s.put('brass', turned([[0.006, 0], [0.005, 0.004], [0, 0.005]], 8), [x, 0.86, 0.268], [Math.PI / 2, 0, 0]);
  s.done();
  return s;
}
