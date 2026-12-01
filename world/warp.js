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
//
// The hollow glass can show a point more than once: seen along it at a slant, the path turns at a
// spot near the eye, at one near the point, and at one between them where the picture is turned
// round. Where the eye's line along the wall meets a hollow arc (splitSpots) the glass is parted:
// the stretch about the eye, and the stretch past it. One drawing of the hall places each point at
// its turning spot in the stretch about the eye; where the stretch past is in view a second places
// it at its spot there, and a third at the spot left over, the turned one. Each drawing ends where
// its turning spot closes up with the next (both end on the same line), and at the stretches'
// meeting the two leave off against each other.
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
  overlap: 8,                                       // metres past its own stretch of glass that a drawing still finds a point's spot, to end against the next drawing there
  ghost: 1.0,                                       // how far from turning (the turn's own measure) a point with no spot is still placed, where its spot closed up
  seam: 0.02,                                       // the cut's measure for each texel a spot lies inside its drawing's stretch
  jump: 0.05,                                       // the most the turn may be either side of a turning spot once closed in on: more is a jump of sign, where the point stands at the glass itself
  close: 0.05,                                      // the turn within which, at a sample of the search, two turning spots between samples are looked for (and one just closed up is taken for the picture's end)
  hair: 0.02,                                       // metres in front of the glass's line (and behind it) that a face cut along it ends; a point within half of it of its own spot stands at the glass itself
};

// One drawing of the pass: the stretch about the eye's ends (texels along the glass's line), and
// which spot it places each point at: 0 the one in that stretch, 1 the one past its far end, 2 the
// one before its near end, 3 the one left over. With no parting, the whole glass is one stretch.
export const PICK_NONE = [-1e9, 1e9, 0];

// A 1x1 dummy texture so uMirrorMap and uMirrorLine always bind valid 2D samplers before the first
// warp pass (leaving them null or absent from ShaderLib leaves WebGL2 sampler units at 0, colliding
// with directionalShadowMap[0] and triggering GL_INVALID_OPERATION on unhooked draws).
const dummyTex = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType);
dummyTex.minFilter = THREE.NearestFilter;
dummyTex.magFilter = THREE.NearestFilter;
dummyTex.generateMipmaps = false;
dummyTex.needsUpdate = true;

// Shared by every hooked material: one switch and one set of values for the whole pass.
export const warpUniforms = {
  uMirrorOn: { value: 0 },
  uMirrorMap: { value: dummyTex },
  uMirrorLine: { value: dummyTex },
  uMirrorWin: { value: new THREE.Vector4() },                                   // first and last texel of the glass in view, texels in all
  uMirrorPick: { value: new THREE.Vector4(PICK_NONE[0], PICK_NONE[1], 0, 0) },  // the stretch about the eye, which spot this drawing places a point at, and whether a point with none is placed where its spot closed up
};

// Declared once in a shader, whichever part of it comes first.
const findGlsl = /* glsl */ `
uniform sampler2D uMirrorLine;
uniform vec4 uMirrorWin;
uniform vec4 uMirrorPick;
#define MIRROR_MAP_W ${WARP.map[0]}
#define MIRROR_MAP_H ${WARP.map[1]}
#define MIRROR_NEAR ${WARP.near.toFixed(4)}
#define MIRROR_FAR ${WARP.far.toFixed(1)}
#define MIRROR_SCAN ${WARP.scan}
#define MIRROR_REFINE ${WARP.refine}
#define MIRROR_WIDTH ${WARP.width}
#define MIRROR_OVER ${(WARP.overlap / WARP.texel).toFixed(1)}
#define MIRROR_GHOST ${WARP.ghost.toFixed(4)}
#define MIRROR_SEAM ${WARP.seam.toFixed(4)}
#define MIRROR_JUMP ${WARP.jump.toFixed(4)}
#define MIRROR_CLOSE ${WARP.close.toFixed(4)}
#define MIRROR_HAIR ${(WARP.hair / 2).toFixed(4)}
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
float mirrorTurnAt( float f, vec2 e, vec2 p ) {
  return mirrorTurn( mirrorAt( f ), e, p );
}
// The glass this drawing searches (x to y), and the stretch of it that is its own (z to w): a spot
// up to MIRROR_OVER past its own stretch is still found, and cut there against the next drawing.
vec4 mirrorReach() {
  vec2 own = vec2( - 1e9, 1e9 );
  if ( uMirrorPick.z < 0.5 ) own = uMirrorPick.xy;
  else if ( uMirrorPick.z < 1.5 ) own.x = uMirrorPick.y;
  else if ( uMirrorPick.z < 2.5 ) own.y = uMirrorPick.x;
  return vec4( max( uMirrorWin.x, own.x - MIRROR_OVER ), min( uMirrorWin.y, own.y + MIRROR_OVER ), own );
}
// A golden-section search reuses one turn sample at each step.
float mirrorPeak( float a, float b, float way, vec2 e, vec2 p ) {
  const float ratio = 0.618033989;
  float left = mix( b, a, ratio );
  float right = mix( a, b, ratio );
  float leftTurn = way * mirrorTurnAt( left, e, p );
  float rightTurn = way * mirrorTurnAt( right, e, p );
  for ( int k = 0; k < 10; k ++ ) {
    if ( leftTurn < rightTurn ) {
      a = left; left = right; leftTurn = rightTurn;
      right = mix( a, b, ratio ); rightTurn = way * mirrorTurnAt( right, e, p );
    } else {
      b = right; right = left; rightTurn = leftTurn;
      left = mix( b, a, ratio ); leftTurn = way * mirrorTurnAt( left, e, p );
    }
  }
  return 0.5 * ( a + b );
}
float mirrorMost( float a, float b, float way, vec2 e, vec2 p ) {
  return way * mirrorTurnAt( mirrorPeak( a, b, way, e, p ), e, p );
}
// The full search, along the glass this drawing searches: the spots where the path turns as a
// mirror turns it, and of them the one this drawing places the point at. In its own stretch that
// is the shortest way (with uMirrorPick.w set, a spot where the path is shortest before any where
// it is longest); failing one there, the nearest just past its end. The drawing of the spot left
// over takes a spot where the path is longest that its stretch's own drawing does not take.
// Gives the spot (texels along the line), how far it is from closing up with the turning spot next
// along either way (the most the turn reaches between them: the drawing's cut where the picture
// ends), and its kind: 1 where the path is shortest, -1 where it is longest. A point with no such
// spot is given, with uMirrorPick.w set, the spot where the path comes nearest to turning (where
// its spot closed up, or the search's end), less than nothing for its cut by how far from turning
// it is there, and kind 0; else -1. A point behind the glass gets the spot where the straight way
// to it crosses the glass (the image there is the point itself), so a face across the glass moves
// as one piece and is cut where it crosses.
vec3 mirrorFind( vec2 e, vec2 p ) {
  vec4 reach = mirrorReach();
  float lo = reach.x;
  float hi = reach.y;
  vec3 none = vec3( - 1.0, - 1e3, 0.0 );
  if ( hi - lo < 1.0 ) return none;
  float stride = ( hi - lo ) / float( MIRROR_SCAN - 1 );
  float xs[ MIRROR_SCAN ];
  float g[ MIRROR_SCAN ];
  float face[ MIRROR_SCAN ];
  for ( int i = 0; i < MIRROR_SCAN; i ++ ) {
    xs[ i ] = lo + stride * float( i );
    vec4 c = mirrorAt( xs[ i ] );
    g[ i ] = mirrorTurn( c, e, p );
    face[ i ] = dot( c.zw, e - c.xy ) > 0.0 ? 1.0 : 0.0;
  }
  // Two turning spots closer together than the samples show no change of sign between them, only
  // the turn coming near nothing at a sample and going back: the sample is moved to where the
  // turn goes furthest that way, and if it passes through nothing there, the two are found each
  // side of it. (Where two pictures of the hall close up they lie so, along a whole edge of each.)
  // Looked for at one sample only, the one where the turn comes nearest: a search at every sample
  // made the map seven times the work.
  int pairAt = - 1;
  float pairTurn = MIRROR_CLOSE;
  for ( int i = 1; i < MIRROR_SCAN - 1; i ++ ) {
    if ( face[ i - 1 ] * face[ i ] * face[ i + 1 ] < 0.5 || abs( g[ i ] ) >= pairTurn ) continue;
    if ( ( g[ i ] < 0.0 ) != ( g[ i - 1 ] < 0.0 ) || ( g[ i ] < 0.0 ) != ( g[ i + 1 ] < 0.0 ) ) continue;
    if ( abs( g[ i ] ) > abs( g[ i - 1 ] ) || abs( g[ i ] ) > abs( g[ i + 1 ] ) ) continue;
    pairAt = i;
    pairTurn = abs( g[ i ] );
  }
  if ( pairAt > 0 ) {
    float way = g[ pairAt ] < 0.0 ? 1.0 : - 1.0;
    float m = mirrorPeak( xs[ pairAt - 1 ], xs[ pairAt + 1 ], way, e, p );
    float gm = mirrorTurnAt( m, e, p );
    if ( way * gm > 0.0 ) { xs[ pairAt ] = m; g[ pairAt ] = gm; }
  }
  int sel = - 1;
  if ( uMirrorPick.z > 2.5 ) {
    // Each stretch's own drawing takes a spot where the path is shortest if it has one, else the
    // shortest of those where it is longest: what is left is every other spot where it is longest.
    vec3 best = vec3( 1e20 );
    ivec3 first = ivec3( - 1 );
    vec3 has = vec3( 0.0 );
    for ( int i = 1; i < MIRROR_SCAN; i ++ ) {
      if ( face[ i ] * face[ i - 1 ] < 0.5 || ( g[ i ] < 0.0 ) == ( g[ i - 1 ] < 0.0 ) ) continue;
      float f = xs[ i ] - ( xs[ i ] - xs[ i - 1 ] ) * g[ i ] / ( g[ i ] - g[ i - 1 ] );
      int k = f < uMirrorPick.x ? 2 : ( f > uMirrorPick.y ? 1 : 0 );
      if ( g[ i ] > 0.0 ) { has[ k ] = 1.0; continue; }
      vec4 c = mirrorAt( xs[ i ] );
      float way = length( e - c.xy ) + length( p - c.xy );
      if ( way < best[ k ] ) { best[ k ] = way; first[ k ] = i; }
    }
    float least = 1e20;
    for ( int i = 1; i < MIRROR_SCAN; i ++ ) {
      if ( face[ i ] * face[ i - 1 ] < 0.5 || g[ i ] >= 0.0 || g[ i - 1 ] < 0.0 ) continue;
      float f = xs[ i ] - ( xs[ i ] - xs[ i - 1 ] ) * g[ i ] / ( g[ i ] - g[ i - 1 ] );
      int k = f < uMirrorPick.x ? 2 : ( f > uMirrorPick.y ? 1 : 0 );
      if ( has[ k ] < 0.5 && first[ k ] == i ) continue;
      vec4 c = mirrorAt( xs[ i ] );
      float way = length( e - c.xy ) + length( p - c.xy );
      if ( way < least ) { least = way; sel = i; }
    }
  } else {
    float best = 1e20;
    float bestKind = 0.0;
    int near = - 1;
    float by = 1e20;
    for ( int i = 1; i < MIRROR_SCAN; i ++ ) {
      if ( face[ i ] * face[ i - 1 ] < 0.5 || ( g[ i ] < 0.0 ) == ( g[ i - 1 ] < 0.0 ) ) continue;
      float f = xs[ i ] - ( xs[ i ] - xs[ i - 1 ] ) * g[ i ] / ( g[ i ] - g[ i - 1 ] );
      float past = max( max( reach.z - f, f - reach.w ), 0.0 );
      if ( past > 0.0 ) { if ( past < by ) { by = past; near = i; } continue; }
      vec4 c = mirrorAt( xs[ i ] );
      float way = length( e - c.xy ) + length( p - c.xy );
      float kind = g[ i ] > 0.0 ? 1.0 : - 1.0;
      // Where the glass is parted, a spot where the path is shortest before one where it is
      // longest: of two closing up, their ways are too near alike to tell by length.
      bool better = uMirrorPick.w > 0.5 && kind != bestKind ? kind > bestKind : way < best;
      if ( sel < 0 || better ) { best = way; bestKind = kind; sel = i; }
    }
    if ( sel < 0 && near >= 0 ) {
      // None in its own stretch: the one just past its end, unless a turning spot closed up inside
      // the stretch and the point is nearer to turning there than its spot is to the stretch (by
      // the cut each gives it). The picture then ends where the spot closed up: placed past the
      // stretch's end instead, a face across that edge was drawn out to the other picture's place.
      float shut = 1e20;
      for ( int i = 1; i < MIRROR_SCAN - 1; i ++ ) {
        float f = xs[ i ];
        if ( face[ i ] * face[ i - 1 ] * face[ i + 1 ] < 0.5 || f < reach.z || f > reach.w || abs( g[ i ] ) >= shut ) continue;
        if ( ( g[ i ] < 0.0 && g[ i ] > g[ i - 1 ] && g[ i ] >= g[ i + 1 ] ) || ( g[ i ] > 0.0 && g[ i ] < g[ i - 1 ] && g[ i ] <= g[ i + 1 ] ) ) shut = abs( g[ i ] );
      }
      if ( shut > by * MIRROR_SEAM ) sel = near;
    }
  }
  if ( sel >= 0 ) {
    float a0 = xs[ sel - 1 ];
    float b0 = xs[ sel ];
    float ga = g[ sel - 1 ];
    float gb = g[ sel ];
    for ( int j = 0; j < MIRROR_REFINE; j ++ ) {
      float m = 0.5 * ( a0 + b0 );
      float gm = mirrorTurnAt( m, e, p );
      if ( ( gm < 0.0 ) == ( ga < 0.0 ) ) { a0 = m; ga = gm; } else { b0 = m; gb = gm; }
    }
    float f = 0.5 * ( a0 + b0 );
    // A jump of sign where the point stands at the glass itself is no turning spot: there the turn
    // stays large one side however closely it is closed in on, or the point lies at the spot. (A
    // point a hair in front of the glass turns steeply but through nothing, and is one.)
    if ( max( abs( ga ), abs( gb ) ) < MIRROR_JUMP && length( p - mirrorAt( f ).xy ) > MIRROR_HAIR ) {
      float kind = g[ sel ] > 0.0 ? 1.0 : - 1.0;
      int up = sel;
      for ( int j = sel; j < MIRROR_SCAN; j ++ ) {
        if ( face[ j ] < 0.5 || kind * g[ j ] <= 0.0 ) break;
        if ( kind * g[ j ] > kind * g[ up ] ) up = j;
      }
      int down = sel - 1;
      for ( int j = sel - 1; j >= 0; j -- ) {
        if ( face[ j ] < 0.5 || kind * g[ j ] >= 0.0 ) break;
        if ( kind * g[ j ] < kind * g[ down ] ) down = j;
      }
      float above = mirrorMost( max( f, xs[ max( up - 1, 0 ) ] ), xs[ min( up + 1, MIRROR_SCAN - 1 ) ], kind, e, p );
      float below = mirrorMost( xs[ max( down - 1, 0 ) ], min( f, xs[ min( down + 1, MIRROR_SCAN - 1 ) ] ), - kind, e, p );
      return vec3( f, min( above, below ), kind );
    }
  }
  if ( uMirrorPick.w < 0.5 ) return none;
  int ghost = - 1;
  float least = 1e20;
  for ( int i = 0; i < MIRROR_SCAN; i ++ ) {
    if ( face[ i ] < 0.5 || abs( g[ i ] ) >= least ) continue;
    bool end = i == 0 || i == MIRROR_SCAN - 1;
    bool bump = false;
    if ( ! end && face[ i - 1 ] * face[ i + 1 ] > 0.5 ) bump = ( g[ i ] < 0.0 && g[ i ] > g[ i - 1 ] && g[ i ] >= g[ i + 1 ] ) || ( g[ i ] > 0.0 && g[ i ] < g[ i - 1 ] && g[ i ] <= g[ i + 1 ] );
    if ( end || bump ) { least = abs( g[ i ] ); ghost = i; }
  }
  if ( ghost < 0 ) return none;
  float fg = xs[ ghost ];
  float far = - mirrorMost( xs[ max( ghost - 1, 0 ) ], xs[ min( ghost + 1, MIRROR_SCAN - 1 ) ], g[ ghost ] < 0.0 ? 1.0 : - 1.0, e, p );
  if ( far > MIRROR_GHOST ) return none;
  return vec3( fg, - max( far, 0.0 ), 0.0 );
}
`;
const vertexDecl = /* glsl */ `
#ifndef MIRROR_DECL
#define MIRROR_DECL
uniform float uMirrorOn;
uniform sampler2D uMirrorMap;
varying vec2 vMirrorOk;
varying vec3 vMirrorEye;
varying vec3 vMirrorSeer;
${findGlsl}// The map's texel for a point at p in plan, seen from e: bearing across, distance (log) down.
vec2 mirrorCell( vec2 e, vec2 p ) {
  vec2 d = p - e;
  float u = ( atan( d.y, d.x ) + 3.14159265 ) / ( 2.0 * 3.14159265 );
  float v = log( max( length( d ), MIRROR_NEAR ) / MIRROR_NEAR ) / log( MIRROR_FAR / MIRROR_NEAR );
  return vec2( u * float( MIRROR_MAP_W ) - 0.5, clamp( v, 0.0, 1.0 ) * float( MIRROR_MAP_H ) - 0.5 );
}
// Where this drawing places p on the glass, seen from e, as mirrorFind gives it (spot, cut, kind):
// from the map, the spot then made exact by a few secant steps; the full search where the map's
// corners disagree.
vec3 mirrorSpot( vec2 e, vec2 p ) {
  if ( uMirrorWin.w > 0.5 ) return mirrorFind( e, p );
  vec2 cell = mirrorCell( e, p );
  vec2 c0 = floor( cell );
  vec2 w = cell - c0;
  vec4 s[ 4 ];
  float lo = 1e9;
  float hi = - 1e9;
  bool alike = true;
  for ( int k = 0; k < 4; k ++ ) {
    ivec2 at = ivec2( c0 ) + ivec2( k & 1, k >> 1 );
    at.x = ( at.x + MIRROR_MAP_W ) % MIRROR_MAP_W;
    at.y = clamp( at.y, 0, MIRROR_MAP_H - 1 );
    s[ k ] = texelFetch( uMirrorMap, at, 0 );
    lo = min( lo, s[ k ].r );
    hi = max( hi, s[ k ].r );
    if ( s[ k ].b != s[ 0 ].b ) alike = false;
  }
  // No spot at any corner: none here either (the stretch searched reaches well past what is seen).
  if ( hi < 0.0 ) return vec3( - 1.0, - 1e3, 0.0 );
  if ( ! alike || lo < 0.0 || hi - lo > 40.0 ) return mirrorFind( e, p );
  vec4 m = mix( mix( s[ 0 ], s[ 1 ], w.x ), mix( s[ 2 ], s[ 3 ], w.x ), w.y );
  // No turning spot at any corner: placed where its spot closed up, as the corners are.
  if ( s[ 0 ].b == 0.0 ) return vec3( m.r, m.g, 0.0 );
  vec4 reach = mirrorReach();
  float f = m.r;
  float f1 = f + 0.5;
  float g0 = mirrorTurnAt( f, e, p );
  float g1 = mirrorTurnAt( f1, e, p );
  for ( int j = 0; j < 4; j ++ ) {
    if ( abs( g1 - g0 ) < 1e-9 ) break;
    float f2 = f1 - g1 * ( f1 - f ) / ( g1 - g0 );
    f = f1; g0 = g1;
    f1 = clamp( f2, reach.x, reach.y );
    g1 = mirrorTurnAt( f1, e, p );
  }
  vec4 c = mirrorAt( f1 );
  if ( abs( g1 ) > 1e-3 || dot( c.zw, e - c.xy ) <= 0.0 || length( p - c.xy ) <= MIRROR_HAIR ) return mirrorFind( e, p );
  // The steps may have run on to the turning spot next along (they lie close where the picture
  // ends): told by which way the turn crosses there.
  if ( ( mirrorTurnAt( f1 + 0.5, e, p ) > mirrorTurnAt( f1 - 0.5, e, p ) ) != ( s[ 0 ].b > 0.0 ) ) return mirrorFind( e, p );
  return vec3( f1, m.g, s[ 0 ].b );
}
// A point in view space moved to its image in the glass, in view space; "path" the length of the
// whole way to it. vMirrorOk is the pass's cut, both below 0 where nothing is drawn: how far in
// front of the glass the point stands (metres; behind it below 0), and how far its turning spot is
// from where this drawing's picture ends (from closing up with the next, and from the end of the
// drawing's own stretch of glass). Both far below for a point with no spot on the glass in view.
vec4 mirrorWarp( vec4 mv, out float path ) {
  path = - mv.z;
  vMirrorOk = vec2( 1.0 );
  vMirrorEye = - mv.xyz;
  vMirrorSeer = cameraPosition;
  if ( uMirrorOn < 0.5 ) return mv;
  mat3 turn = mat3( viewMatrix );
  vec3 P = transpose( turn ) * ( mv.xyz / mv.w - viewMatrix[ 3 ].xyz );
  vec3 E = cameraPosition;
  vec2 e = E.xz;
  vec2 p = P.xz;
  vec3 found = mirrorSpot( e, p );
  float at = found.x;
  if ( at < 0.0 || found.y < - MIRROR_GHOST ) { vMirrorOk = vec2( - 1e3 ); return mv; }
  // Where the spot passes out of this drawing's own stretch of glass, the next drawing takes it up.
  float cut = found.y;
  if ( uMirrorPick.z < 0.5 ) cut = min( cut, min( at - uMirrorPick.x, uMirrorPick.y - at ) * MIRROR_SEAM );
  else if ( uMirrorPick.z < 1.5 ) cut = min( cut, ( at - uMirrorPick.y ) * MIRROR_SEAM );
  else if ( uMirrorPick.z < 2.5 ) cut = min( cut, ( uMirrorPick.x - at ) * MIRROR_SEAM );
  vec4 c = mirrorAt( at );
  // How far in front of the glass the point stands (behind: below 0), for the cut along it.
  vMirrorOk = vec2( dot( c.zw, p - c.xy ), cut );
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
varying vec2 vMirrorOk;
varying vec3 vMirrorEye;
varying vec3 vMirrorSeer;
#endif
`;
// Two drawings that leave off against each other both keep the line itself (a hair's overlap, no gap).
const discardLine = 'if ( uMirrorOn > 0.5 && uMirrorOn < 1.5 && ( vMirrorOk.x < 0.0 || vMirrorOk.y < - 2e-4 ) ) discard;';

// A point with no place in this drawing is put past the far end of the view, so a face with none
// at any corner is thrown out before it is filled in: left where it stood, every such face was
// filled in across the glass and each of its pixels dropped, and a drawing of the few things one
// stretch of glass shows cost as much as a drawing of the whole hall.
const outLine = 'if ( uMirrorOn > 0.5 && uMirrorOn < 1.5 && vMirrorOk.y < - 5e2 ) gl_Position.z = 2.0 * abs( gl_Position.w ) + 1.0;';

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
  C.project_vertex = C.project_vertex.replace(place, '#ifdef MIRROR_DECL\nfloat mirrorPath;\ngl_Position = projectionMatrix * mirrorWarp( mvPosition, mirrorPath );\n' + outLine + '\n#define MIRROR_PATH\n#else\n' + place + '\n#endif');
  C.fog_vertex = '#ifdef USE_FOG\n#ifdef MIRROR_PATH\nvFogDepth = uMirrorOn > 0.5 ? mirrorPath : - mvPosition.z;\n#else\nvFogDepth = - mvPosition.z;\n#endif\n#endif';
  const view = 'vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );';
  if (!C.lights_fragment_begin.includes(view)) throw new Error('warp: three lights_fragment_begin changed');
  C.lights_fragment_begin = C.lights_fragment_begin.replace(view, 'vec3 geometryViewDir = uMirrorOn > 0.5 ? normalize( vMirrorEye ) : ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );');
  const sprite = THREE.ShaderLib.sprite;
  // A sprite's middle is moved, and its corners laid out round it there, facing the eye as ever.
  const middle = 'vec4 mvPosition = modelViewMatrix[ 3 ];';
  if (!sprite.vertexShader.includes(middle)) throw new Error('warp: three sprite changed');
  sprite.vertexShader = sprite.vertexShader.replace(middle, middle + '\nfloat mirrorPath;\nmvPosition = mirrorWarp( mvPosition, mirrorPath );\n#define MIRROR_PATH');
  // Every built-in shader that receives the warp declarations also gets its own default uniforms
  // holding the plain dummy DataTexture (never the live warpUniforms object, whose uMirrorMap
  // becomes a render-target texture that UniformsUtils.clone warns on), so materials drawn before
  // hookMaterial (startup, cabins) bind valid 2D textures instead of unit 0.
  const defaults = {
    uMirrorOn: { value: 0 },
    uMirrorMap: { value: dummyTex },
    uMirrorLine: { value: dummyTex },
    uMirrorWin: { value: new THREE.Vector4() },
    uMirrorPick: { value: new THREE.Vector4(PICK_NONE[0], PICK_NONE[1], 0, 0) },
  };
  for (const lib of Object.values(THREE.ShaderLib)) {
    if (lib.vertexShader?.includes('clipping_planes_pars_vertex') && lib.uniforms) {
      Object.assign(lib.uniforms, defaults);
    }
  }
}

// A shader of the hall's own: the move put in where it places a vertex (in view space), and the
// pass's discard first in its fragment shader. Null when it places its vertices some other way.
export function warpShader(vertex, fragment) {
  const place = /gl_Position\s*=\s*projectionMatrix\s*\*\s*([^;]+);/;
  if (!place.test(vertex)) return null;
  const v = vertexDecl + vertex.replace(place, (all, at) => 'float mirrorPath;\n  gl_Position = projectionMatrix * mirrorWarp( ' + at + ', mirrorPath );\n  ' + outLine);
  const main = /void\s+main\s*\(\s*(void)?\s*\)\s*\{/;
  if (!main.test(fragment)) return null;
  // Its own view of the eye (rims, glints) taken from the eye's mirror image there during the pass.
  const f = fragmentDecl + '#define cameraPosition ( uMirrorOn > 0.5 ? vMirrorSeer : cameraPosition )\n' + fragment.replace(main, (all) => all + '\n  ' + discardLine);
  return { vertex: v, fragment: f };
}

// Each material once: the shared values given to it, and a shader of its own made able to move.
// When `renderer` is given and three already compiled the material before it was hooked (so
// three's program cache early-out skips onBeforeCompile), rebind the live warpUniforms onto its
// cached properties and clear uniformsList. Gives whether it can draw in the pass.
const hooked = new WeakMap();
const owned = new WeakSet();
export function hookMaterial(material, renderer = null) {
  let able = hooked.get(material);
  if (able === undefined) {
    able = true;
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
      material.onBeforeCompile = function (shader, activeRenderer) {
        before.call(this, shader, activeRenderer);
        Object.assign(shader.uniforms, warpUniforms);
      };
      material.customProgramCacheKey = () => key;
      material.needsUpdate = true;
    }
    hooked.set(material, able);
  }
  if (able && renderer?.properties && !material.isShaderMaterial) {
    const props = renderer.properties.get(material);
    if (props?.uniforms && props.uniforms.uMirrorOn !== warpUniforms.uMirrorOn) {
      Object.assign(props.uniforms, warpUniforms);
      props.uniformsList = null;
    }
  }
  return able;
}

// Whether a material hooked here came with a step of its own before compiling: its shader may then
// place or shade by more than three's own does.
export function ownShader(material) {
  return owned.has(material);
}

// Whether a piece of the glass's line is an arc hollow toward the hall (its middle lies on the
// hall's side of it); an arc that bulges toward the hall and a straight piece are not.
export function hollow(piece) {
  if (!piece.r) return false;
  const [x0, z0, nx, nz] = piece.at(0);
  const [xm, zm] = piece.at(piece.long / 2);
  return Math.abs(Math.hypot(xm - (x0 + piece.r * nx), zm - (z0 + piece.r * nz)) - piece.r) <= 1e-6 * piece.r;
}

// The glass parted for the eye at (x, z): [from, to] in metres along the line, the stretch about the
// eye, between the two spots where the eye's line along the wall (square to its line to the arc's
// middle) meets a hollow arc of the glass. There the three turning spots of a point seen at a
// slant run together, so each side of such a spot holds one picture of the hall and no more. An
// end is -1e9 or 1e9 where the arc ends first; both, where no arc is hollow toward the eye.
export function splitSpots(line, x, z) {
  let out = [-1e9, 1e9];
  let longest = 0;
  for (const piece of line?.pieces ?? []) {
    if (!piece.r || piece.long <= longest) continue;
    // It bulges toward the hall: nothing shows twice in it.
    if (!hollow(piece)) continue;
    const [x0, z0, nx, nz] = piece.at(0);
    const [xm, zm] = piece.at(piece.long / 2);
    const cx = x0 + piece.r * nx;
    const cz = z0 + piece.r * nz;
    const off = Math.hypot(x - cx, z - cz);
    if (off < 1e-6 || off >= piece.r) continue;
    const [x1, z1] = piece.at(Math.min(piece.long, 0.01));
    const sense = Math.sign((x0 - cx) * (z1 - cz) - (z0 - cz) * (x1 - cx));
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const foot = piece.long / 2 + sense * wrap(Math.atan2(z - cz, x - cx) - Math.atan2(zm - cz, xm - cx)) * piece.r;
    const open = Math.acos(off / piece.r) * piece.r;
    out = [foot - open >= 0 ? piece.s0 + foot - open : -1e9, foot + open <= piece.long ? piece.s0 + foot + open : 1e9];
    longest = piece.long;
  }
  return out;
}

// The pass's search as the shader makes it (mirrorFind), for checks: where the point p ([x, z] in
// plan) turns on the glass for the eye e, in the glass "win" ([first, last] texels of its line),
// for the drawing "pick" ([the ends of the stretch about the eye in texels, which spot]). Gives
// [spot in texels or -1, cut, kind] as mirrorFind does.
export function turnSpot(line, e, p, win, pick = PICK_NONE, soft = true) {
  const [cLo, cHi, which] = pick;
  let [lo, hi] = win;
  let inLo = -1e9;
  let inHi = 1e9;
  if (which === 0) { inLo = cLo; inHi = cHi; } else if (which === 1) inLo = cHi; else if (which === 2) inHi = cLo;
  const over = WARP.overlap / WARP.texel;
  lo = Math.max(lo, inLo - over);
  hi = Math.min(hi, inHi + over);
  const none = [-1, -1e3, 0];
  if (hi - lo < 1) return none;
  const n = WARP.scan;
  const stride = (hi - lo) / (n - 1);
  const at = (f) => line.at(Math.min(Math.max(f, 0) * WARP.texel, line.length));
  const turn = (f) => {
    const [x, z, nx, nz] = at(f);
    const a = Math.hypot(e[0] - x, e[1] - z);
    const b = Math.hypot(p[0] - x, p[1] - z);
    return nz * ((e[0] - x) / a + (p[0] - x) / b) - nx * ((e[1] - z) / a + (p[1] - z) / b);
  };
  const faces = (f) => { const [x, z, nx, nz] = at(f); return nx * (e[0] - x) + nz * (e[1] - z) > 0; };
  const way = (f) => { const [x, z] = at(f); return Math.hypot(e[0] - x, e[1] - z) + Math.hypot(p[0] - x, p[1] - z); };
  const xs = [];
  const g = [];
  const ok = [];
  for (let i = 0; i < n; i += 1) { xs.push(lo + stride * i); g.push(turn(xs[i])); ok.push(faces(xs[i])); }
  // Two turning spots closer together than the samples: the sample where the turn comes near
  // nothing and goes back is moved to where it goes furthest, and if it passes through nothing
  // there, the two are found each side of it. At one sample only: where the turn comes nearest.
  let pairAt = -1;
  let pairTurn = WARP.close;
  for (let i = 1; i < n - 1; i += 1) {
    if (!ok[i - 1] || !ok[i] || !ok[i + 1] || Math.abs(g[i]) >= pairTurn) continue;
    if ((g[i] < 0) !== (g[i - 1] < 0) || (g[i] < 0) !== (g[i + 1] < 0)) continue;
    if (Math.abs(g[i]) > Math.abs(g[i - 1]) || Math.abs(g[i]) > Math.abs(g[i + 1])) continue;
    pairAt = i;
    pairTurn = Math.abs(g[i]);
  }
  const peak = (a, b, way) => {
    const ratio = (Math.sqrt(5) - 1) / 2;
    let left = b - ratio * (b - a);
    let right = a + ratio * (b - a);
    let leftTurn = way * turn(left);
    let rightTurn = way * turn(right);
    for (let k = 0; k < 10; k += 1) {
      if (leftTurn < rightTurn) {
        a = left;
        left = right;
        leftTurn = rightTurn;
        right = a + ratio * (b - a);
        rightTurn = way * turn(right);
      } else {
        b = right;
        right = left;
        rightTurn = leftTurn;
        left = b - ratio * (b - a);
        leftTurn = way * turn(left);
      }
    }
    return 0.5 * (a + b);
  };
  if (pairAt > 0) {
    const toward = g[pairAt] < 0 ? 1 : -1;
    const m = peak(xs[pairAt - 1], xs[pairAt + 1], toward);
    const gm = turn(m);
    if (toward * gm > 0) { xs[pairAt] = m; g[pairAt] = gm; }
  }
  const crosses = (i) => ok[i] && ok[i - 1] && (g[i] < 0) !== (g[i - 1] < 0);
  const where = (i) => xs[i] - ((xs[i] - xs[i - 1]) * g[i]) / (g[i] - g[i - 1]);
  const part = (f) => (f < cLo ? 2 : f > cHi ? 1 : 0);
  const bump = (i) => (g[i] < 0 && g[i] > g[i - 1] && g[i] >= g[i + 1]) || (g[i] > 0 && g[i] < g[i - 1] && g[i] <= g[i + 1]);
  let sel = -1;
  if (which === 3) {
    // The spot left over: each stretch's own drawing takes a spot where the path is shortest if it
    // has one, else the shortest of those where it is longest; this takes any other where it is longest.
    const best = [1e20, 1e20, 1e20];
    const first = [-1, -1, -1];
    const has = [false, false, false];
    for (let i = 1; i < n; i += 1) {
      if (!crosses(i)) continue;
      const k = part(where(i));
      if (g[i] > 0) { has[k] = true; continue; }
      const w = way(xs[i]);
      if (w < best[k]) { best[k] = w; first[k] = i; }
    }
    let least = 1e20;
    for (let i = 1; i < n; i += 1) {
      if (!crosses(i) || g[i] >= 0) continue;
      const k = part(where(i));
      if (!has[k] && first[k] === i) continue;
      const w = way(xs[i]);
      if (w < least) { least = w; sel = i; }
    }
  } else {
    let best = 1e20;
    let bestKind = 0;
    let near = -1;
    let by = 1e20;
    for (let i = 1; i < n; i += 1) {
      if (!crosses(i)) continue;
      const f = where(i);
      const past = Math.max(inLo - f, f - inHi, 0);
      if (past > 0) { if (past < by) { by = past; near = i; } continue; }
      const w = way(xs[i]);
      const kind = g[i] > 0 ? 1 : -1;
      // Parted, a spot where the path is shortest before one where it is longest: of two closing
      // up, their ways are too near alike to tell by length.
      const better = soft && kind !== bestKind ? kind > bestKind : w < best;
      if (sel < 0 || better) { best = w; bestKind = kind; sel = i; }
    }
    // None in its own stretch: the one just past its end, unless a turning spot closed up inside
    // the stretch and the point is nearer to turning there than its spot is to the stretch (by
    // the cut each gives it): the picture ends where the spot closed up.
    if (sel < 0 && near >= 0) {
      let shut = 1e20;
      for (let i = 1; i < n - 1; i += 1) {
        if (ok[i] && ok[i - 1] && ok[i + 1] && xs[i] >= inLo && xs[i] <= inHi && Math.abs(g[i]) < shut && bump(i)) shut = Math.abs(g[i]);
      }
      if (shut > by * WARP.seam) sel = near;
    }
  }
  const most = (way, a, b) => way * turn(peak(a, b, way));
  if (sel >= 0) {
    let a = xs[sel - 1];
    let b = xs[sel];
    let ga = g[sel - 1];
    let gb = g[sel];
    for (let j = 0; j < WARP.refine; j += 1) {
      const m = 0.5 * (a + b);
      const gm = turn(m);
      if ((gm < 0) === (ga < 0)) { a = m; ga = gm; } else { b = m; gb = gm; }
    }
    const f = 0.5 * (a + b);
    // Not a jump of sign (the point at the glass itself): the turn small both sides of it, the
    // point clear of the spot.
    const [fx, fz] = at(f);
    if (Math.max(Math.abs(ga), Math.abs(gb)) < WARP.jump && Math.hypot(p[0] - fx, p[1] - fz) > WARP.hair / 2) {
      const kind = g[sel] > 0 ? 1 : -1;
      // How far from closing up with the turning spot next along, either way: the most the turn
      // reaches between them.
      let up = sel;
      for (let j = sel; j < n && ok[j] && kind * g[j] > 0; j += 1) if (kind * g[j] > kind * g[up]) up = j;
      let down = sel - 1;
      for (let j = sel - 1; j >= 0 && ok[j] && kind * g[j] < 0; j -= 1) if (kind * g[j] < kind * g[down]) down = j;
      const above = most(kind, Math.max(f, xs[Math.max(up - 1, 0)]), xs[Math.min(up + 1, n - 1)]);
      const below = most(-kind, xs[Math.max(down - 1, 0)], Math.min(f, xs[Math.min(down + 1, n - 1)]));
      return [f, Math.min(above, below), kind];
    }
  }
  if (!soft) return none;
  // No turning spot: where the path comes nearest to turning (where one closed up, or the search's
  // end), and how far from turning it is there.
  let ghost = -1;
  let least = 1e20;
  for (let i = 0; i < n; i += 1) {
    if (!ok[i] || Math.abs(g[i]) >= least) continue;
    const end = i === 0 || i === n - 1;
    if (end || (ok[i - 1] && ok[i + 1] && bump(i))) { least = Math.abs(g[i]); ghost = i; }
  }
  if (ghost < 0) return none;
  const fg = xs[ghost];
  const sign = g[ghost] < 0 ? 1 : -1;
  const far = -most(sign, xs[Math.max(ghost - 1, 0)], xs[Math.min(ghost + 1, n - 1)]);
  if (far > WARP.ghost) return none;
  return [fg, -Math.max(far, 0), 0];
}

// How far in front of the glass's line a place in plan stands (metres; behind it below 0), as a
// function of (x, z): the line's pieces are straight or arcs (bays.js glassLine), so it is exact.
// Null for a line that gives no pieces.
export function lineDepth(line) {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const pieces = (line?.pieces ?? []).map((piece) => {
    const [x0, z0, nx0, nz0] = piece.at(0);
    const [x1, z1, nx1, nz1] = piece.at(piece.long);
    const ends = [[x0, z0, nx0, nz0], [x1, z1, nx1, nz1]];
    if (!piece.r) return { ends, long: piece.long };
    const [xm, zm] = piece.at(piece.long / 2);
    // Hollow toward the hall (its normal points to its middle) or bulging toward it.
    let hollow = 1;
    let cx = x0 + piece.r * nx0;
    let cz = z0 + piece.r * nz0;
    if (Math.abs(Math.hypot(xm - cx, zm - cz) - piece.r) > 1e-6 * piece.r) {
      hollow = -1;
      cx = x0 - piece.r * nx0;
      cz = z0 - piece.r * nz0;
    }
    return { ends, r: piece.r, cx, cz, hollow, mid: Math.atan2(zm - cz, xm - cx), half: piece.long / piece.r / 2 };
  });
  if (!pieces.length) return null;
  return (x, z) => {
    let least = Infinity;
    let out = 0;
    for (const piece of pieces) {
      let depth = null;
      if (piece.r) {
        if (Math.abs(wrap(Math.atan2(z - piece.cz, x - piece.cx) - piece.mid)) <= piece.half) depth = piece.hollow * (piece.r - Math.hypot(x - piece.cx, z - piece.cz));
      } else {
        const [[x0, z0, nx, nz], [x1, z1]] = piece.ends;
        const along = ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / (piece.long * piece.long);
        if (along >= 0 && along <= 1) depth = (x - x0) * nx + (z - z0) * nz;
      }
      // Past the piece's ends: its nearer end, the side told by the glass's facing there.
      if (depth === null) {
        for (const [ex, ez, nx, nz] of piece.ends) {
          const away = Math.hypot(x - ex, z - ez);
          if (depth === null || away < Math.abs(depth)) depth = ((x - ex) * nx + (z - ez) * nz < 0 ? -1 : 1) * away;
        }
      }
      if (Math.abs(depth) < least) { least = Math.abs(depth); out = depth; }
    }
    return out;
  };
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
  const made = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true, resolveDepthBuffer: false, samples: WARP.samples });
  // Drawn as the screen is drawn: tone mapped and encoded, as the probes were.
  made.isXRRenderTarget = true;
  made.texture.colorSpace = THREE.SRGBColorSpace;
  return made;
}

// A mesh's triangles cut until none is longer than "limit(midpoint)" metres along any edge in the
// world, for the pass only: a moved point is exact at each corner and drawn straight between, so
// a big triangle (a floor, a wall) would bend wrong or reach past the glass and be dropped. Corners
// are shared (each edge's middle made once), every attribute carried to the new ones; groups kept.
// With "depth" (lineDepth: how far in front of the glass a place stands), a face that crosses the
// glass's line is cut along it, each part ending WARP.hair short of the line on its own side: the
// part in front is moved into the glass as a whole, the part behind is cut away as a whole. (A
// face left across the line is drawn between its front corners' places in the glass and its back
// corners' own, seen through it, and the floor by the wall never reaches the glass's foot.)
// With "levels" too (metres, rising): in front of the glass a face is also cut along the lines
// that stand so far off it, into bands along the glass. Seen along the glass a step toward it
// moves a point far along it and a step along it does not, so by the glass faces must be short
// toward it only; cut short every way, the plaza's deck alone came to over a million faces.
// Null when nothing needs cutting.
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const Cv = new THREE.Vector3();
const Mid = new THREE.Vector3();
export function finer(geometry, matrixWorld, limit, depth = null, levels = null) {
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
  // A corner on the way from a to b where the glass's line is "target" metres off (in front above
  // 0): where the two corners' depths say, then set right once by the depth found there.
  const depths = [];
  const deep = (v) => (depths[v] ??= depth(world[v].x, world[v].z));
  const between = (a, b, target) => {
    const da = deep(a);
    const db = deep(b);
    // An end at the line itself: moved straight off it, as the faces beside this one move it.
    if (Math.abs(db) <= WARP.hair) return nudged(b, target);
    if (Math.abs(da) <= WARP.hair) return nudged(a, target);
    let t = Math.min(1, Math.max(0, (da - target) / (da - db)));
    Mid.copy(world[a]).lerp(world[b], t);
    const found = depth(Mid.x, Mid.z);
    const [t0, d0, t1, d1] = (found > target) === (da > target) ? [t, found, 1, db] : [0, da, t, found];
    if (Math.abs(d0 - d1) > 1e-9) t = Math.min(1, Math.max(0, t0 + ((t1 - t0) * (d0 - target)) / (d0 - d1)));
    const m = world.length;
    world.push(world[a].clone().lerp(world[b], t));
    data.forEach((d, k) => { for (let c = 0; c < sizes[k]; c += 1) d.push(d[a * sizes[k] + c] * (1 - t) + d[b * sizes[k] + c] * t); });
    depths[m] = target;
    return m;
  };
  // A corner moved straight toward or away from the glass until the line is "target" metres off,
  // for the faces on that side of it: one copy for all that share the corner, so they still meet.
  const moved = new Map();
  let inverse = null;
  const place = names.indexOf('position');
  const nudged = (v, target) => {
    const key = v * 2 + (target > 0 ? 1 : 0);
    let m = moved.get(key);
    if (m !== undefined) return m;
    const at = world[v];
    const gx = depth(at.x + 0.01, at.z) - depth(at.x - 0.01, at.z);
    const gz = depth(at.x, at.z + 0.01) - depth(at.x, at.z - 0.01);
    const steep = Math.hypot(gx, gz) || 1;
    const to = at.clone();
    to.x += (gx / steep) * (target - deep(v));
    to.z += (gz / steep) * (target - deep(v));
    m = world.length;
    world.push(to);
    data.forEach((d, k) => { for (let c = 0; c < sizes[k]; c += 1) d.push(d[v * sizes[k] + c]); });
    inverse ??= matrixWorld.clone().invert();
    Mid.copy(to).applyMatrix4(inverse);
    data[place][m * 3] = Mid.x;
    data[place][m * 3 + 1] = Mid.y;
    data[place][m * 3 + 2] = Mid.z;
    depths[m] = target;
    moved.set(key, m);
    return m;
  };
  // A corner on the way from a to b where the glass's line is "level" metres off, made once for
  // the faces both sides of that edge.
  const crossings = new Map();
  const across = (a, b, level) => {
    const key = (a < b ? a * 4194304 + b : b * 4194304 + a) + '@' + level;
    let m = crossings.get(key);
    if (m !== undefined) return m;
    const da = deep(a);
    const db = deep(b);
    let t = Math.min(1, Math.max(0, (da - level) / (da - db)));
    Mid.copy(world[a]).lerp(world[b], t);
    const found = depth(Mid.x, Mid.z);
    const [t0, d0, t1, d1] = (found > level) === (da > level) ? [t, found, 1, db] : [0, da, t, found];
    if (Math.abs(d0 - d1) > 1e-9) t = Math.min(1, Math.max(0, t0 + ((t1 - t0) * (d0 - level)) / (d0 - d1)));
    m = world.length;
    world.push(world[a].clone().lerp(world[b], t));
    data.forEach((d, k) => { for (let c = 0; c < sizes[k]; c += 1) d.push(d[a * sizes[k] + c] * (1 - t) + d[b * sizes[k] + c] * t); });
    depths[m] = level;
    crossings.set(key, m);
    return m;
  };
  // A face cut along each of the levels' lines it crosses, from the "from"th on, its parts given
  // to "done": the part nearer the glass than a line is done with, the part past it goes on to
  // the next line.
  const slice = (p, q, r, from, done) => {
    const dp = deep(p);
    const dq = deep(q);
    const dr = deep(r);
    const near = Math.min(dp, dq, dr);
    const far = Math.max(dp, dq, dr);
    for (let k = from; k < levels.length; k += 1) {
      const level = levels[k];
      if (far - level < 1e-4) break;
      if (near - level > -1e-4) continue;
      const d = [dp - level, dq - level, dr - level];
      cut = true;
      const side = d.map((v) => (v > 1e-4 ? 1 : v < -1e-4 ? -1 : 0));
      const on = side.indexOf(0);
      const parts = [];
      if (on >= 0) {
        // One corner on the line: the edge across from it is cut.
        const [z, u, v] = [[p, q, r], [q, r, p], [r, p, q]][on];
        const m = across(u, v, level);
        parts.push([side[(on + 1) % 3], z, u, m], [side[(on + 2) % 3], z, m, v]);
      } else {
        const alone = side[0] !== side[1] && side[0] !== side[2] ? 0 : side[1] !== side[0] && side[1] !== side[2] ? 1 : 2;
        const [a, b, c] = [[p, q, r], [q, r, p], [r, p, q]][alone];
        const ab = across(a, b, level);
        const ac = across(a, c, level);
        parts.push([side[alone], a, ab, ac], [-side[alone], ab, b, c], [-side[alone], ab, c, ac]);
      }
      for (const [past, a, b, c] of parts) {
        if (past > 0) slice(a, b, c, k + 1, done);
        else done(a, b, c);
      }
      return;
    }
    done(p, q, r);
  };
  // A face on one side of the line laid down, any corner of it nearer the line than a hair (or
  // just past it) moved out to a hair on the face's own side: a point at the glass itself has no
  // place in it.
  const settle = (p, q, r) => {
    const hair = WARP.hair;
    const d = [deep(p), deep(q), deep(r)];
    const side = Math.max(d[0], d[1], d[2]) > hair ? 1 : Math.min(d[0], d[1], d[2]) < -hair ? -1 : 0;
    const a = side * d[0] < hair && side ? nudged(p, side * hair) : p;
    const b = side * d[1] < hair && side ? nudged(q, side * hair) : q;
    const c = side * d[2] < hair && side ? nudged(r, side * hair) : r;
    if (a !== p || b !== q || c !== r) cut = true;
    out.push(a, b, c);
  };
  // A face laid down, cut along the glass's line where it crosses it.
  const lay = (p, q, r) => {
    if (!depth) { out.push(p, q, r); return; }
    const hair = WARP.hair;
    const d = [deep(p), deep(q), deep(r)];
    if (Math.min(d[0], d[1], d[2]) < -hair && Math.max(d[0], d[1], d[2]) > hair) {
      // The corner alone on its side first, the face's turn kept.
      const front = d.map((v) => v > 0);
      const alone = front[0] !== front[1] && front[0] !== front[2] ? 0 : front[1] !== front[0] && front[1] !== front[2] ? 1 : 2;
      const [a, b, c] = [[p, q, r], [q, r, p], [r, p, q]][alone];
      const own = front[alone] ? hair : -hair;
      const ab = between(a, b, own);
      const ac = between(a, c, own);
      const ba = between(a, b, -own);
      const ca = between(a, c, -own);
      settle(a, ab, ac);
      settle(ba, b, c);
      settle(ba, c, ca);
      cut = true;
      return;
    }
    settle(p, q, r);
  };
  // A face halved across its longest edge until none of its parts is longer than "most(middle)",
  // each part given to "done".
  const halve = (p0, q0, r0, most, done) => {
    const stack = [[p0, q0, r0]];
    while (stack.length) {
      const [p, q, r] = stack.pop();
      const ab = world[p].distanceTo(world[q]);
      const bc = world[q].distanceTo(world[r]);
      const ca = world[r].distanceTo(world[p]);
      const longest = Math.max(ab, bc, ca);
      Mid.copy(world[p]).add(world[q]).add(world[r]).multiplyScalar(1 / 3);
      if (longest > most(Mid) && out.length < 6e6) {
        cut = true;
        if (longest === ab) { const m = middle(p, q); stack.push([p, m, r], [m, q, r]); }
        else if (longest === bc) { const m = middle(q, r); stack.push([p, q, m], [p, m, r]); }
        else { const m = middle(r, p); stack.push([p, q, m], [m, q, r]); }
        continue;
      }
      done(p, q, r);
    }
  };
  const banded = depth && levels ? (p, q, r) => slice(p, q, r, 0, lay) : lay;
  for (const group of groups) {
    const start = out.length;
    const end = Math.min(group.start + group.count, count);
    for (let i = group.start; i + 2 < end; i += 3) halve(corner(i), corner(i + 1), corner(i + 2), limit, banded);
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

// The map of where each point lands on the glass, for the eye where it is and the drawing set in
// uMirrorPick: round the eye by bearing, out from it by distance (log), each texel what mirrorFind
// gives for the point at its middle (the spot along the glass in texels of its line or -1, its
// cut, its kind). Drawn before each drawing of the pass.
const mapScene = new THREE.Scene();
const mapCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const mapUniforms = { uEye: { value: new THREE.Vector2() } };
const mapMaterial = new THREE.ShaderMaterial({
  uniforms: Object.assign(mapUniforms, { uMirrorLine: warpUniforms.uMirrorLine, uMirrorWin: warpUniforms.uMirrorWin, uMirrorPick: warpUniforms.uMirrorPick }),
  vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: findGlsl + `
    uniform vec2 uEye;
    void main() {
      float bearing = ( gl_FragCoord.x / ${WARP.map[0].toFixed(1)} ) * 6.2831853 - 3.14159265;
      float out_ = ${WARP.near.toFixed(4)} * exp( ( gl_FragCoord.y / ${WARP.map[1].toFixed(1)} ) * log( ${WARP.far.toFixed(1)} / ${WARP.near.toFixed(4)} ) );
      vec2 p = uEye + vec2( cos( bearing ), sin( bearing ) ) * out_;
      gl_FragColor = vec4( mirrorFind( uEye, p ), 1.0 );
    }`,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
});
mapScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mapMaterial));
// One map for each drawing of a pass ("slot"), so all are drawn before the picture is begun: the
// picture is then drawn without leaving it between its drawings. Gives the map's texture, and
// sets it as the one the shaders read.
const mapTargets = [];
let mapTarget = null;
export function drawMap(renderer, eye, slot = 0) {
  mapTargets[slot] ??= new THREE.WebGLRenderTarget(WARP.map[0], WARP.map[1], { type: THREE.FloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  mapTarget = mapTargets[slot];
  mapUniforms.uEye.value.set(eye.x, eye.z);
  const before = renderer.getRenderTarget();
  renderer.setRenderTarget(mapTarget);
  renderer.render(mapScene, mapCamera);
  renderer.setRenderTarget(before);
  warpUniforms.uMirrorMap.value = mapTarget.texture;
  return mapTarget.texture;
}

// For checks: the map as last drawn, [bearing][distance] spot, cut, kind.
export function mapDump(renderer) {
  if (!mapTarget) return null;
  const out = new Float32Array(WARP.map[0] * WARP.map[1] * 4);
  renderer.readRenderTargetPixels(mapTarget, 0, 0, WARP.map[0], WARP.map[1], out);
  return out;
}
