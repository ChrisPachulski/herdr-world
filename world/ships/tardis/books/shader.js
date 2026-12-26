// How a book is drawn from its numbers (press.js): PAINT lays its back, boards and leaves at a point of
// them, letters, tools, bands, wear and all; SHELF looks into the opening of a shelf along the eye's
// line and finds which book stands there, how far in, and which of its faces is met.
import { CELL, SET, SHEET, TOOLS_AT, TEXELS, LINES } from './press.js';
import { LETTERS, EM } from './look.js';

const f = (v) => { const s = String(v); return /[.e]/.test(s) ? s : s + '.0'; };
export const CASE_CELLS = 32;                         // an opening's own table: which books stand over each of its cells

export const PAINT = `
precision highp sampler2D;
uniform sampler2D bkAbout;
uniform sampler2D bkLines;
uniform sampler2D bkCells;
uniform sampler2D bkSorts;
uniform sampler2D bkGrain;
const vec2 BK_SHEET = vec2( ${f(SHEET[0])}, ${f(SHEET[1])} );
struct BkSkin { vec3 color; float gilt; float rough; vec2 slope; };
vec4 bkRow( int id, int k ) { return texelFetch( bkAbout, ivec2( ( id & 255 ) * ${TEXELS} + k, id >> 8 ), 0 ); }
vec3 bkDye( float p ) { vec3 c = vec3( floor( p / 65536.0 ), mod( floor( p / 256.0 ), 256.0 ), mod( p, 256.0 ) ) / 255.0; return c * c * ( c * 0.305 + 0.695 ); }
float bkChance( float a, float b ) { return fract( sin( a * 91.7 + b * 47.3 ) * 4375.85 ); }
// A band of half-width w about d = 0, soft over a pixel.
float bkBar( float d, float w, float px ) { return clamp( ( w - abs( d ) ) / px + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * w / px ); }

// The lettering at p: how much of it is ink, and which ink.
float bkWords( int id, vec2 p, vec2 gx, vec2 gy, float px, out float ink ) {
  float got = 0.0;
  ink = 0.0;
  for ( int i = 0; i < ${LINES}; i ++ ) {
    vec4 l = texelFetch( bkLines, ivec2( ( id & 255 ) * ${LINES} + i, id >> 8 ), 0 );
    if ( l.w < 0.5 ) break;
    float v = l.w;
    float size = mod( v, 256.0 ) * 0.000125; v = floor( v / 256.0 );
    float count = mod( v, 256.0 ); v = floor( v / 256.0 );
    float turn = mod( v, 4.0 ); v = floor( v / 4.0 );
    float dye = mod( v, 4.0 );
    float face = floor( v / 4.0 );
    vec2 q = p - l.xy, qx = gx, qy = gy;
    if ( turn > 1.5 ) { q = vec2( q.y, - q.x ); qx = vec2( qx.y, - qx.x ); qy = vec2( qy.y, - qy.x ); }
    else if ( turn > 0.5 ) { q = vec2( - q.y, q.x ); qx = vec2( - qx.y, qx.x ); qy = vec2( - qy.y, qy.x ); }
    q /= size;
    float wide = count * ${f(EM / 2)};
    if ( abs( q.x ) >= wide || q.y < -0.62 || q.y > 0.64 ) continue;
    float at = ( q.x + wide ) / ${f(EM)};
    int cell = int( l.z ) + int( at );
    vec4 c = floor( texelFetch( bkCells, ivec2( cell & 4095, cell >> 12 ), 0 ) * 255.0 + 0.5 );
    float over = fract( at ) * ${f(EM)};
    float seen = 0.0;
    qx *= ${f(SET.em)} / size; qy *= ${f(SET.em)} / size;
    vec2 hx = vec2( qx.x, - qx.y ) / BK_SHEET, hy = vec2( qy.x, - qy.y ) / BK_SHEET;
    for ( int k = 0; k < 2; k ++ ) {
      vec2 g = k == 0 ? c.xy : c.zw;
      if ( g.x < 0.5 ) continue;
      vec2 spot = vec2( ${f(SET.x)} + ( over + g.y / 150.0 - 0.35 ) * ${f(SET.em)}, ${f(SET.y)} - ( q.y + 0.34 ) * ${f(SET.em)} );
      if ( spot.x < 1.0 || spot.x > ${f(CELL - 1)} || spot.y < 1.0 || spot.y > ${f(CELL - 1)} ) continue;
      float n = face * ${f(LETTERS.length)} + g.x - 1.0;
      vec2 cellAt = vec2( mod( n, ${f(SET.across)} ), floor( n / ${f(SET.across)} ) ) * ${f(CELL)};
      seen = max( seen, textureGrad( bkSorts, ( cellAt + spot ) / BK_SHEET, hx, hy ).r );
    }
    // Too small to read, a line of letters is a paler bar.
    seen = mix( seen, 0.36 * step( abs( q.y ), 0.4 ), smoothstep( 0.16, 0.34, px / size ) );
    if ( seen > got ) { got = seen; ink = dye; }
  }
  return got;
}
// One of the binder's tools at q, -0.5 to 0.5 across it.
float bkTool( float k, vec2 q, vec2 gx, vec2 gy ) {
  if ( max( abs( q.x ), abs( q.y ) ) > 0.48 ) return 0.0;
  vec2 at = vec2( mod( k, 16.0 ) + 0.5, floor( k / 16.0 ) + 0.5 ) * ${f(SET.tools)} + vec2( q.x, - q.y ) * ${f(SET.tools - 6)} + vec2( 0.0, ${f(TOOLS_AT)} );
  vec2 by = ${f(SET.tools)} / BK_SHEET;
  return textureGrad( bkSorts, at / BK_SHEET, gx * by, gy * by ).r;
}
// Paper combed through floating colours: the marbled sides of a book half in leather.
vec3 bkMarble( vec2 p, float seed, vec3 a, vec3 b ) {
  vec2 q = p * 70.0 + seed * 40.0;
  q += 0.55 * sin( q.yx * 1.7 + seed * 9.0 ) + 0.3 * sin( q.yx * 4.1 );
  float v = sin( q.x * 2.2 + 1.6 * sin( q.y * 0.9 ) ), u = sin( q.y * 3.1 + 2.0 * sin( q.x ) );
  vec3 c = mix( a, b, smoothstep( -0.2, 0.3, v ) );
  c = mix( c, vec3( 0.34, 0.25, 0.14 ), smoothstep( 0.6, 0.9, u ) * 0.6 );
  c = mix( c, c * 0.3, smoothstep( 0.1, 0.0, abs( v * u ) ) * 0.55 );
  return mix( c, vec3( dot( c, vec3( 0.33 ) ) ) * vec3( 1.2, 1.0, 0.75 ), 0.35 );
}
// How far the bands stand out of a back at y; 'beside' how far off the nearest is, 'panel' the panel y is in, from the foot.
float bkBands( float y, float h, float n, out float beside, out float panel ) {
  float pitch = h * 0.91 / ( n + 1.0 );
  float at = ( y - h * 0.045 ) / pitch;
  panel = floor( at );
  float k = floor( at + 0.5 );
  beside = k < 0.5 || k > n + 0.5 || n < 0.5 ? 1.0 : ( at - k ) * pitch;
  return 0.0021 * ( 1.0 - smoothstep( 0.0007, 0.0029, abs( beside ) ) );
}

// A book's back at p, metres from its foot's left corner; gx and gy how p goes from one pixel to the next.
BkSkin bkBack( int id, vec2 p, vec2 gx, vec2 gy ) {
  vec4 a = bkRow( id, 0 ), b = bkRow( id, 1 ), c = bkRow( id, 2 ), d = bkRow( id, 3 );
  float px = max( max( length( gx ), length( gy ) ), 1e-6 );
  float w = a.x, h = a.y, seed = b.w, faded = c.z, old = 1.0 - c.x;
  float how = c.y;
  float kind = mod( how, 16.0 ); how = floor( how / 16.0 );
  float rule = mod( how, 8.0 ); how = floor( how / 8.0 );
  float tool = mod( how, 128.0 );
  float metal = floor( how / 128.0 );
  float bands = floor( floor( a.w ) / 8.0 );
  vec3 base = bkDye( b.x ), other = bkDye( b.y ), foil = bkDye( b.z );
  float s = p.x / w * 2.0 - 1.0;
  vec2 shift = vec2( seed * 7.13, fract( seed * 91.7 ) );
  vec4 near = textureGrad( bkGrain, p * 15.6 + shift, gx * 15.6, gy * 15.6 );
  vec4 far = textureGrad( bkGrain, p.yx * vec2( 2.7, 3.4 ) + shift.yx * 3.0, gx.yx * 3.0, gy.yx * 3.0 );
  far.g = clamp( ( far.g - 0.5 ) * 1.75 + 0.5, 0.0, 1.0 );
  float edge = min( p.y, h - p.y );
  float ends = smoothstep( 0.013, 0.001, edge );
  float joint = smoothstep( 0.72, 1.0, abs( s ) );
  float beside, panel;
  float band = bkBands( p.y, h, bands, beside, panel );
  // Not lettered yet: a band where its title will be, and two dim lines on it.
  bool waits = texelFetch( bkLines, ivec2( ( id & 255 ) * ${LINES}, id >> 8 ), 0 ).w < 0.5;
  if ( waits ) {
    float n = kind < 2.5 ? ( bands > 0.5 ? bands : 5.0 ) : 0.0, pitch = h * 0.91 / ( n + 1.0 );
    d = n > 0.5 ? vec4( h * 0.045 + ( n - 1.0 ) * pitch + 0.0052, h * 0.045 + n * pitch - 0.0052, 1.0, 1.0 ) : vec4( h * 0.66, h * 0.86, 1.0, 1.0 );
  }
  BkSkin o;
  o.slope = vec2( 0.0 );
  o.gilt = 0.0;
  // Where it has been rubbed: its ends, its joints, the tops of its bands, and here and there.
  float rub = ends * 0.55 + joint * 0.3 + band * 190.0 + far.g * 0.95 + near.a * 0.22 + ( near.r - 0.5 ) * 0.4 - 1.42 + old * 0.72;
  rub = smoothstep( 0.0, 0.34, rub );
  float gold = 0.0;
  if ( kind < 2.5 || kind == 5.0 || kind == 9.0 ) {
    // Leather, or vellum: mottled, its pores catching the light.
    float pale = kind > 2.5 ? 1.0 : 0.0;
    vec3 raw = pale > 0.5 ? vec3( 0.36, 0.24, 0.11 ) : mix( base * 1.5 + 0.035, vec3( 0.36, 0.2, 0.1 ), 0.5 );
    o.color = base * mix( 0.52 + 0.9 * far.g, 0.78 + 0.4 * far.g, pale ) * ( 0.8 + 0.4 * near.r );
    o.color = mix( o.color, mix( base, vec3( 0.3, 0.19, 0.1 ), 0.55 ), faded * 0.62 * ( 0.45 + 0.55 * ( 1.0 - abs( s ) ) ) );
    o.color *= 0.72 + 0.56 * near.g;
    o.color = mix( o.color, raw * ( 0.7 + 0.5 * near.r ), rub * ( pale > 0.5 ? 0.35 : 0.78 ) );
    // Dry leather crazes along the back; what was dragged over it left pale scuffs.
    float craze = near.a * ( 0.35 + 0.9 * old );
    o.color *= 1.0 - 0.6 * craze;
    o.slope.y += craze * 0.35;
    o.color = mix( o.color, raw, far.a * smoothstep( 0.4, 0.75, near.g + old * 0.3 ) * 0.5 );
    o.rough = mix( 0.4, 0.62, rub );
    o.slope += ( near.rg - 0.5 ) * vec2( 0.3, 0.22 );
    if ( bands > 0.5 ) {
      float off = abs( beside );
      o.slope.y -= sign( beside ) * 1.35 * smoothstep( 0.0005, 0.0016, off ) * ( 1.0 - smoothstep( 0.002, 0.0032, off ) );
      o.color *= 1.0 - 0.42 * bkBar( off - 0.0032, 0.0008, max( px, 0.0006 ) );
      if ( pale < 0.5 ) {
        gold = max( gold, bkBar( off - 0.0048, 0.00022 + 0.0001 * mod( rule, 3.0 ), px ) );
        if ( mod( rule, 2.0 ) > 0.5 ) gold = max( gold, bkBar( off - 0.0060, 0.00014, px ) );
        if ( rule > 4.5 ) gold = max( gold, bkBar( beside, 0.0004, px ) * step( 0.5, fract( p.x * 420.0 ) ) );
      }
    } else if ( kind == 1.0 ) {
      // A smooth back, tooled across in rolls and rules where its bands would be.
      float pitch = h * 0.91 / 6.0, at = ( p.y - h * 0.045 ) / pitch, k = floor( at + 0.5 ), off = ( at - k ) * pitch;
      if ( k > 0.5 && k < 5.5 ) {
        gold = max( gold, bkBar( abs( off ) - 0.0026, 0.0003, px ) );
        float wave = rule < 2.5 ? step( 0.5, fract( p.x * 260.0 + off * 90.0 ) ) : rule < 5.5 ? 0.5 + 0.5 * sin( p.x * 1500.0 ) * cos( off * 1500.0 ) : step( abs( off - 0.0014 * sin( p.x * 900.0 ) ), 0.0004 );
        gold = max( gold, wave * bkBar( off, 0.0018, px ) );
      }
      panel = floor( at );
    }
    if ( pale < 0.5 ) {
      // Rules and a roll at the head and the tail, and a tool in every panel that carries no words.
      gold = max( gold, bkBar( edge - 0.0052, 0.0003, px ) );
      gold = max( gold, bkBar( edge - 0.0032, 0.0011, px ) * step( 0.45, fract( p.x * ( 240.0 + 60.0 * mod( rule, 4.0 ) ) + edge * 160.0 * mod( rule, 3.0 ) ) ) );
      float many = bands > 0.5 ? bands : 5.0, pitch = h * 0.91 / ( many + 1.0 );
      float mid = h * 0.045 + ( panel + 0.5 ) * pitch;
      float wide = min( pitch * 0.58, w * 0.56 );
      // None where there are words, with a label under them or without.
      vec4 l = abs( d );
      bool taken = ( mid > l.x && mid < l.y ) || ( mid > l.z && mid < l.w );
      if ( panel < 0.5 ) { mid += 0.0035; wide *= 0.8; }
      if ( ! taken && panel > -0.5 && panel < many + 0.5 && rule != 3.0 && rule != 0.0 ) {
        vec2 q = vec2( p.x - w * 0.5, p.y - mid );
        float which = rule > 5.5 && mod( panel, 2.0 ) > 0.5 ? mod( tool + 13.0, 34.0 ) : tool;
        float struck = bkTool( which, q / wide, gx / wide, gy / wide );
        // Struck into the leather: its upper edge in shadow, its lower catching the light.
        if ( px < 0.0009 ) {
          float over = bkTool( which, ( q + vec2( 0.0, 0.00045 ) ) / wide, gx / wide, gy / wide );
          o.color *= 1.0 - 0.6 * max( struck - over, 0.0 );
          o.color *= 1.0 + 0.9 * max( over - struck, 0.0 );
          o.slope.y += ( over - struck ) * 0.5;
        }
        gold = max( gold, struck * 0.86 );
        if ( rule == 1.0 || rule == 4.0 || rule == 6.0 ) {
          vec2 e = vec2( w * 0.5 - 0.0034, pitch * 0.5 - 0.0075 ) - abs( q );
          float frame = min( e.x, e.y );
          gold = max( gold, bkBar( frame, 0.00022, px ) );
          if ( rule == 6.0 ) gold = max( gold, clamp( ( 0.0011 - length( e - 0.002 ) ) / px + 0.5, 0.0, 1.0 ) );
        }
      }
      // The labels: thin skivers of another leather, their corners chipped.
      for ( int i = 0; i < 2; i ++ ) {
        vec2 l = i == 0 ? d.xy : d.zw;
        if ( l.y < 0.001 ) continue;
        vec2 e = vec2( w * 0.5 - 0.0012 - abs( p.x - w * 0.5 ), min( p.y - l.x, l.y - p.y ) );
        float chip = min( e.x, e.y ) - 0.0016 * smoothstep( 0.62, 0.8, far.g + near.r * 0.2 + old * 0.2 );
        float on = clamp( chip / px + 0.5, 0.0, 1.0 );
        vec3 skin = ( i == 0 ? other : mix( other.brg, other, 0.35 ) ) * ( 0.75 + 0.5 * far.g ) * ( 0.85 + 0.3 * near.r );
        gold *= 1.0 - on;
        o.color = mix( o.color, mix( skin, skin * 1.8 + 0.03, rub * 0.5 ), on );
        o.color *= 1.0 - 0.35 * clamp( 1.0 - abs( chip + 0.0003 ) / max( px, 0.0004 ), 0.0, 1.0 );
        gold = max( gold, max( bkBar( e.y - 0.0013, 0.00022, px ), bkBar( e.y - 0.0022, 0.00012, px ) ) * on );
      }
    } else if ( kind == 9.0 ) {
      // Limp, its sewing showing over three cords.
      float thread = step( 0.5, fract( p.x * 330.0 + beside * 300.0 ) );
      o.color = mix( o.color, vec3( 0.42, 0.32, 0.18 ) * ( 0.6 + 0.6 * thread ), 1.0 - smoothstep( 0.0014, 0.0026, abs( beside ) ) );
    }
  } else if ( kind == 3.0 ) {
    // Publisher's cloth, blocked.
    float weave = near.b;
    o.color = base * ( 0.66 + 0.46 * weave ) * ( 0.82 + 0.36 * far.g );
    o.color = mix( o.color, mix( base, vec3( dot( base, vec3( 0.33 ) ) ) * vec3( 1.25, 1.05, 0.8 ), 0.6 ) * ( 0.8 + 0.4 * weave ), faded * 0.75 * ( 0.4 + 0.6 * ( 1.0 - s * s ) ) );
    o.color = mix( o.color, base * 1.5 + 0.06, rub * 0.5 * weave );
    o.rough = 0.78;
    o.slope = vec2( weave - 0.5, near.r - 0.5 ) * 0.16;
    if ( d.y > 0.001 ) {
      float on = clamp( min( p.y - d.x, d.y - p.y ) / px + 0.5, 0.0, 1.0 );
      if ( rule > 3.5 ) o.color = mix( o.color, other * ( 0.62 + 0.4 * weave ) * ( 0.8 + 0.4 * far.g ), on );
      gold = max( gold, bkBar( min( abs( p.y - d.x ), abs( p.y - d.y ) ), 0.0004, px ) );
      if ( mod( rule, 2.0 ) > 0.5 ) gold = max( gold, bkBar( min( abs( p.y - d.x + 0.0016 ), abs( p.y - d.y - 0.0016 ) ), 0.0002, px ) );
    }
    gold = max( gold, bkBar( edge - 0.0045, 0.0003 + 0.0002 * mod( rule, 3.0 ), px ) );
    if ( rule > 1.5 ) gold = max( gold, bkBar( edge - 0.0062, 0.00018, px ) );
    if ( rule == 5.0 || rule == 2.0 ) gold = max( gold, bkBar( edge - 0.0086, 0.0015, px ) * step( 0.5, fract( p.x * 210.0 + edge * 105.0 ) ) );
    // A device low on the back; on some, sprays all the way up it.
    if ( w > 0.03 && d.z < 0.5 ) {
      float wide = min( w * 0.66, 0.026 ), low = h * 0.2;
      gold = max( gold, bkTool( tool, vec2( p.x - w * 0.5, p.y - low ) / wide, gx / wide, gy / wide ) );
      if ( rule > 5.5 ) {
        float at = ( p.y - low ) / ( wide * 1.12 ), k = floor( at + 0.5 );
        if ( k > 0.5 && k < 3.5 && low + ( k + 0.5 ) * wide * 1.12 < h * 0.52 ) gold = max( gold, bkTool( mod( tool + 26.0 * k, 34.0 ), vec2( p.x - w * 0.5, ( at - k ) * wide * 1.12 ) / wide, gx / wide, gy / wide ) * 0.8 );
      }
    }
  } else if ( kind == 4.0 || kind == 6.0 ) {
    // Paper: a paperback's creased back, or a jacket torn at its head over the cloth beneath.
    vec3 second = other * ( 0.9 + 0.14 * far.g );
    o.color = base * ( 0.9 + 0.14 * far.g );
    if ( d.y > 0.001 ) o.color = mix( o.color, second, clamp( min( p.y - d.x, d.y - p.y ) / px + 0.5, 0.0, 1.0 ) );
    else if ( rule < 1.5 ) o.color = mix( o.color, second, clamp( ( h * ( 0.12 + 0.05 * rule ) - p.y ) / px + 0.5, 0.0, 1.0 ) );
    else if ( rule > 5.5 ) o.color = mix( o.color, second, bkBar( abs( p.y - h * 0.5 ) - h * 0.47, 0.0016, px ) );
    o.color = mix( o.color, o.color * vec3( 0.86, 0.74, 0.52 ) + vec3( 0.03, 0.02, 0.0 ), 0.35 + 0.5 * faded );
    if ( kind == 4.0 ) {
      float bent = abs( fract( s * 1.6 + 0.12 * far.g + seed ) - 0.5 );
      float crease = smoothstep( 0.03, 0.0, bent - 0.01 ) * step( 0.35, old ) * smoothstep( 0.35, 0.6, far.r + old * 0.4 );
      o.color = mix( o.color, vec3( 0.62, 0.56, 0.44 ), crease * 0.7 );
      o.slope.x += crease * 0.5;
      o.color = mix( o.color, vec3( 0.6, 0.53, 0.4 ), max( joint * 0.5, ends * 0.6 ) * smoothstep( 0.4, 0.75, near.r + old * 0.45 ) );
    } else {
      float tear = p.y - h + 0.016 * old * smoothstep( 0.3, 0.8, far.g * 0.8 + near.r * 0.35 + 0.25 * abs( s ) );
      float gone = clamp( tear / px + 0.5, 0.0, 1.0 ) * step( 0.3, old );
      o.color = mix( o.color, mix( vec3( 0.62, 0.55, 0.42 ), foil.brg * 0.4 + 0.04, smoothstep( 0.0005, 0.0014, tear ) ), gone );
      o.color = mix( o.color, vec3( 0.6, 0.54, 0.42 ), joint * 0.4 * smoothstep( 0.45, 0.7, near.r + old * 0.3 ) );
    }
    o.rough = kind == 4.0 ? 0.55 : 0.34;
  } else if ( kind == 7.0 ) {
    // A file: board, a card in its frame, a ring to pull it by.
    o.color = base * ( 0.75 + 0.35 * far.g ) * ( 0.88 + 0.24 * near.r );
    o.color = mix( o.color, o.color * 1.7 + 0.03, rub * 0.6 );
    o.rough = 0.6;
    float in_ = min( w * 0.5 - 0.0045 - abs( p.x - w * 0.5 ), min( p.y - d.x, d.y - p.y ) );
    if ( d.y > 0.001 ) o.color = mix( o.color, other * ( 0.82 + 0.2 * far.g ), clamp( in_ / px + 0.5, 0.0, 1.0 ) );
    float frame = d.y > 0.001 ? bkBar( in_ + 0.0009, 0.0009, px ) : 0.0;
    o.color = mix( o.color, vec3( 0.42, 0.33, 0.18 ), frame );
    float r = length( p - vec2( w * 0.5, 0.05 ) );
    float ring = bkBar( r - 0.0095, 0.0016, px );
    o.color = mix( o.color, vec3( 0.012 ), clamp( ( 0.0085 - r ) / px + 0.5, 0.0, 1.0 ) );
    o.color = mix( o.color, vec3( 0.42, 0.36, 0.26 ), ring );
    o.gilt = max( frame * 0.8, ring );
    if ( rule > 3.5 ) o.color = mix( o.color, foil.brg * 0.7 + 0.1, bkBar( p.y - 0.014 - 0.004 * mod( rule, 4.0 ), 0.0022, px ) );
  } else {
    // Bound on some other world: lacquer over metal, ribbed, its maker's rings let into it.
    float ribs = s * 3.14159 * ( 3.0 + rule );
    o.color = base * ( 0.55 + 0.6 * far.g );
    if ( rule > 3.5 ) { o.slope.x = - sin( ribs ) * 0.45; o.color *= 0.97 + 0.17 * cos( ribs ); }
    o.rough = 0.22;
    float wide = w * 0.84;
    for ( int i = 0; i < 3; i ++ ) {
      float y = i == 0 ? h - wide * 0.62 - 0.006 : i == 1 ? wide * 0.62 + 0.006 : wide * 1.62 + 0.01;
      if ( i == 2 && ( rule < 3.5 || y > h * 0.24 ) ) break;
      gold = max( gold, bkTool( 14.0 + mod( tool + float( i ) * 5.0, 12.0 ), vec2( p.x - w * 0.5, p.y - y ) / wide, gx / wide, gy / wide ) );
    }
    gold = max( gold, bkBar( ( abs( s ) - 1.0 ) * w * 0.5 + 0.0016, 0.0003, px ) );
    gold = max( gold, bkBar( edge - 0.003, 0.0011, px ) );
    rub *= 0.35;
  }
  float ink;
  float words = 0.0;
  if ( waits ) { ink = 0.0; float high = d.y - d.x, up = p.y - d.x; words = 0.3 * ( step( abs( s ), 0.62 ) * bkBar( up - high * 0.62, high * 0.09, px ) + step( abs( s ), 0.4 ) * bkBar( up - high * 0.36, high * 0.07, px ) ); }
  else words = bkWords( id, p, gx, gy, px, ink );
  if ( ink > 0.5 ) {
    vec3 dye = ink < 1.5 ? vec3( 0.03, 0.02, 0.016 ) : vec3( 0.6, 0.53, 0.4 );
    o.color = mix( o.color, dye, words * ( 0.75 + 0.25 * near.r ) );
  } else gold = max( gold, words );
  // Gilt goes where fingers go.
  gold *= 1.0 - ( metal > 0.5 ? 0.85 : 0.5 ) * smoothstep( 0.35, 0.95, rub * 0.8 + ( near.r - 0.5 ) * 0.7 + old * 0.35 );
  // Leaf laid by hand: brighter and thinner by turns, flaked where the skin has moved, duller toward the joints.
  if ( metal > 0.5 ) gold *= 1.0 - 0.7 * smoothstep( 0.5, 0.72, near.r * 0.55 + near.a * 0.3 + old * 0.34 );
  o.color = mix( o.color, foil * ( metal > 0.5 ? ( 0.5 + 0.72 * near.g + 0.2 * near.r ) * ( 1.0 - 0.3 * s * s ) : 1.0 ), gold );
  if ( metal > 0.5 ) o.gilt = max( o.gilt, gold );
  // Dust at its foot, and on a few the mark of a flood.
  o.color *= 1.0 - 0.34 * smoothstep( 0.02, 0.0, p.y );
  if ( fract( seed * 17.3 ) > 0.93 ) o.color *= 1.0 - 0.3 * smoothstep( 0.012, 0.0, abs( p.y - h * ( 0.16 + 0.02 * sin( p.x * 120.0 + seed * 9.0 ) ) ) );
  o.rough = mix( o.rough, metal > 0.5 ? 0.3 : 0.55, gold );
  return o;
}

// The leaves of a book seen on edge, u across their thickness; within 'back' of the spine the headband.
vec3 bkLeaves( int id, float u, float v, float back, float px ) {
  vec3 top = bkDye( bkRow( id, 5 ).x );
  float seed = bkRow( id, 1 ).w;
  float thin = smoothstep( 0.0011, 0.0004, px );
  vec3 c = top * ( 0.8 + 0.2 * sin( u * 5200.0 + 3.0 * sin( u * 900.0 + seed * 9.0 ) ) * thin - 0.16 * bkChance( floor( u * 1700.0 ), seed ) * thin );
  c *= 0.86 + 0.14 * sin( v * 60.0 + seed * 20.0 );
  if ( back < 0.0035 ) c = mix( bkDye( bkRow( id, 1 ).y ) + 0.03, vec3( 0.55, 0.42, 0.24 ), step( 0.5, fract( u * 420.0 ) ) );
  return c;
}

// A book's board at p: x from the back outward, y from its foot. Cloth, or leather, or marbled paper between leather corners.
BkSkin bkBoard( int id, vec2 p, vec2 gx, vec2 gy, float deep ) {
  vec4 a = bkRow( id, 0 ), b = bkRow( id, 1 ), c = bkRow( id, 2 );
  float px = max( max( length( gx ), length( gy ) ), 1e-6 );
  float h = a.y, seed = b.w, old = 1.0 - c.x;
  float how = c.y;
  float kind = mod( how, 16.0 ); how = floor( how / 16.0 );
  float rule = mod( how, 8.0 ); how = floor( how / 8.0 );
  float tool = mod( how, 128.0 );
  float metal = floor( how / 128.0 );
  vec3 base = bkDye( b.x ), other = bkDye( b.y ), foil = bkDye( b.z );
  vec4 near = textureGrad( bkGrain, p * 15.6 + seed * 5.0, gx * 15.6, gy * 15.6 );
  vec4 far = textureGrad( bkGrain, p * 2.6 + seed * 9.0, gx * 2.6, gy * 2.6 );
  BkSkin o;
  o.gilt = 0.0;
  o.rough = kind == 3.0 ? 0.78 : kind == 6.0 || kind == 8.0 ? 0.3 : 0.5;
  o.slope = ( kind == 3.0 ? vec2( near.b, near.r ) - 0.5 : near.rg - 0.5 ) * 0.14;
  float edge = min( min( p.x + 0.004, deep - p.x ), min( p.y, h - p.y ) );
  o.color = base * ( kind == 3.0 ? 0.66 + 0.46 * near.b : 0.8 + 0.4 * near.r ) * ( 0.68 + 0.6 * far.g );
  float corner = ( deep - p.x ) + min( p.y, h - p.y );
  if ( kind == 2.0 && p.x > deep * 0.2 && corner > deep * 0.32 ) { o.color = bkMarble( p, seed, base * 1.1 + 0.02, other * 1.6 + 0.02 ) * ( 0.75 + 0.4 * far.g ); o.rough = 0.45; }
  float gold = 0.0;
  if ( kind != 2.0 ) {
    if ( ( kind == 4.0 || kind == 6.0 ) && abs( p.y - h * 0.72 ) < h * 0.13 ) o.color = other * ( 0.85 + 0.2 * far.g );
    vec2 mid = vec2( deep * 0.5, h * ( rule > 3.5 ? 0.62 : 0.5 ) );
    float wide = deep * ( 0.34 + 0.05 * mod( rule, 4.0 ) );
    gold = bkTool( tool, ( p - mid ) / wide, gx / wide, gy / wide );
    gold = max( gold, bkBar( edge - 0.009, 0.0005, px ) );
    if ( mod( rule, 2.0 ) > 0.5 ) gold = max( gold, bkBar( edge - 0.0115, 0.00025, px ) );
    if ( rule > 4.5 ) { vec2 q = vec2( min( p.x, deep - p.x ), min( p.y, h - p.y ) ) - 0.022; gold = max( gold, bkTool( mod( tool + 7.0, 34.0 ), q / 0.02, gx / 0.02, gy / 0.02 ) ); }
  } else gold = bkBar( min( abs( p.x - deep * 0.2 ), abs( corner - deep * 0.32 ) * 0.7 ), 0.0004, px ) * step( 0.004, edge );
  float rub = smoothstep( 0.0, 0.3, smoothstep( 0.012, 0.0, edge ) * 0.6 + smoothstep( 0.03, 0.0, corner ) * 0.5 + far.g * 0.8 + near.a * 0.2 + near.r * 0.2 - 1.2 + old * 0.55 );
  o.color = mix( o.color, mix( base * 1.5, vec3( 0.36, 0.24, 0.13 ), 0.6 ), rub * 0.7 );
  gold *= 1.0 - rub * 0.8;
  o.color = mix( o.color, foil, gold );
  o.gilt = metal > 0.5 ? gold : 0.0;
  o.color *= 1.0 - 0.3 * smoothstep( 0.006, 0.0, p.x );
  o.rough = mix( o.rough, 0.3, o.gilt );
  return o;
}
`;

export const SHELF = `
uniform sampler2D bkCases;
const float BK_DEEP = 0.26;
struct BkHit { vec3 skin; vec3 face; float gilt; float rough; float shade; float deep; };
float bkFront( vec4 a, vec2 p ) {
  float s = clamp( p.x / a.x * 2.0 - 1.0, -1.0, 1.0 );
  float beside, panel;
  float n = floor( floor( a.w ) / 8.0 );
  return a.z + fract( a.w ) * ( 1.0 - sqrt( 1.0 - s * s * 0.93 ) ) - ( n > 0.5 ? bkBands( p.y, a.y, n, beside, panel ) * ( 1.0 - 0.6 * s * s ) : 0.0 );
}
// The nearest thing met so far: how deep, which book, which part of it (0 its back, 1 a board, 2 its head
// or tail, 3 a slip of paper, 4 its ribbon), where on it and which way the eye goes in its own frame.
float bkBest; int bkWho; int bkWhat; vec2 bkOn; vec2 bkWay;
void bkTry( int id, vec2 at, vec2 slide ) {
  vec4 a = bkRow( id, 0 ), e = bkRow( id, 4 );
  vec2 o = at - e.xy;
  o = vec2( o.x * e.z + o.y * e.w, o.y * e.z - o.x * e.w );
  vec2 v = vec2( slide.x * e.z + slide.y * e.w, slide.y * e.z - slide.x * e.w );
  vec2 inv = 1.0 / vec2( abs( v.x ) < 1e-5 ? 1e-5 : v.x, abs( v.y ) < 1e-5 ? 1e-5 : v.y );
  vec2 t0 = - o * inv, t1 = ( a.xy - o ) * inv;
  vec2 lo = min( t0, t1 ), hi = max( t0, t1 );
  float tin = max( max( lo.x, lo.y ), 0.0 ), tout = min( hi.x, hi.y );
  float flags = mod( floor( a.w ), 8.0 );
  if ( flags > 3.5 && v.y < 0.0 ) {
    float t = - o.y * inv.y, x = o.x + v.x * t;
    if ( t > 0.0 && t < a.z && t < bkBest && abs( x - a.x * 0.5 ) < 0.0024 ) { bkBest = t; bkWho = id; bkWhat = 4; }
  }
  if ( mod( flags, 4.0 ) > 1.5 ) {
    vec4 g = bkRow( id, 5 );
    float t = a.z + 0.03;
    vec2 p = o + v * t;
    if ( t < bkBest && abs( p.x - g.z * a.x ) < 0.0045 && p.y > a.y - 0.004 && p.y < a.y + g.w ) { bkBest = t; bkWho = id; bkWhat = 3; bkOn = p; }
  }
  if ( tout <= tin || tin >= bkBest ) return;
  vec2 p = o + v * tin;
  if ( tin > 0.0 && tin >= bkFront( a, p ) ) {
    if ( tin > a.z + 0.2 ) return;
    bkBest = tin; bkWho = id; bkWhat = lo.x > lo.y ? 1 : 2; bkOn = p; bkWay = v;
    return;
  }
  float t = max( tin, a.z );
  for ( int i = 0; i < 4; i ++ ) t = bkFront( a, o + v * t );
  if ( t < tin || t > tout + 0.0002 || t >= bkBest ) return;
  bkBest = t; bkWho = id; bkWhat = 0; bkOn = o + v * t; bkWay = v;
}
// What is seen through the opening 'row' of the table at 'at', looking 'slide' sideways for every metre in.
uniform vec3 bkWood;
BkHit bkLook( vec2 at, vec2 slide, vec2 size, int row, vec2 dx, vec2 dy, bool fine ) {
  vec2 left = vec2( slide.x > 0.0 ? size.x - at.x : at.x, slide.y > 0.0 ? size.y - at.y : at.y ) / max( abs( slide ), vec2( 1e-4 ) );
  float most = min( BK_DEEP * 0.985, min( left.x, left.y ) );
  float cell = size.x / ${f(CASE_CELLS)};
  int c = clamp( int( at.x / cell ), 0, ${CASE_CELLS - 1} );
  int go = slide.x >= 0.0 ? 1 : -1;
  bkBest = most; bkWho = -1; bkWhat = -1; bkWay = slide; bkOn = at;
  int from = 1 << 30, to = -1;
  for ( int k = 0; k < ${CASE_CELLS}; k ++ ) {
    vec4 held = texelFetch( bkCases, ivec2( ( row & 31 ) * ${CASE_CELLS} + c, row >> 5 ), 0 );
    int first = int( held.x ), last = first + int( held.y );
    for ( int id = first; id < last; id ++ ) if ( id < from || id >= to ) bkTry( id, at, slide );
    if ( last > first ) { from = min( from, first ); to = max( to, last ); }
    float leaves = ( float( go > 0 ? c + 1 : c ) * cell - at.x ) / ( abs( slide.x ) < 1e-4 ? 1e-4 * float( go ) : slide.x );
    c += go;
    if ( bkBest <= leaves || leaves >= most || c < 0 || c > ${CASE_CELLS - 1} ) break;
  }
  BkHit o;
  float t = bkBest;
  vec2 p = at + slide * t;
  o.deep = t;
  o.face = vec3( 0.0, 0.0, 1.0 );
  o.gilt = 0.0;
  o.rough = 0.7;
  float close = 1.0;
  if ( bkWho >= 0 && bkWhat < 3 ) {
    int id = bkWho;
    vec4 a = bkRow( id, 0 ), e = bkRow( id, 4 );
    mat2 back = mat2( e.z, e.w, - e.w, e.z );         // from the book's own frame to the opening's
    vec2 gx = dx * back, gy = dy * back;
    float px = max( length( gx ), length( gy ) );
    vec2 q = bkOn;
    if ( bkWhat == 0 ) {
      float s = clamp( q.x / a.x * 2.0 - 1.0, -1.0, 1.0 );
      if ( mod( floor( a.w ), 2.0 ) > 0.5 ) {
        // Turned about: its leaves, hollowed between its boards.
        float in_ = min( q.x, a.x - q.x ) - 0.0028;
        o.skin = in_ < 0.0 ? bkDye( bkRow( id, 1 ).x ) * 0.8 : bkLeaves( id, q.x, q.y, 1.0, px ) * ( 0.45 + 0.55 * smoothstep( 0.0, 0.004, in_ ) );
        if ( min( q.y, a.y - q.y ) < 0.0035 ) o.skin *= 0.35;
      } else {
        BkSkin k = bkBack( id, q, gx, gy );
        o.skin = k.color; o.gilt = k.gilt; o.rough = k.rough;
        o.face = normalize( vec3( back * ( vec2( s * ( 0.35 + 45.0 * min( fract( a.w ), 0.011 ) ), 0.0 ) + k.slope ), 1.0 ) );
        o.skin *= 1.0 - 0.62 * pow( abs( s ), 5.0 ) - 0.12 * s * s + 0.1 * ( 1.0 - smoothstep( 0.0, 0.5, abs( s + 0.22 ) ) );
      }
      close *= mix( 0.55, 1.0, smoothstep( 0.0, 0.016, p.y ) );
      if ( fine && abs( e.w ) < 0.5 ) {
        // Shut in by a neighbour that stands further out.
        vec4 l = bkRow( max( id - 1, 0 ), 0 ), r = bkRow( id + 1, 0 );
        close *= 1.0 - 0.55 * clamp( ( a.z - l.z ) / 0.03, 0.0, 1.0 ) * smoothstep( 0.024, 0.0, q.x ) * step( q.y, l.y );
        close *= 1.0 - 0.55 * clamp( ( a.z - r.z ) / 0.03, 0.0, 1.0 ) * smoothstep( 0.024, 0.0, a.x - q.x ) * step( q.y, r.y );
      }
    } else {
      float behind = t - bkFront( a, q );
      if ( bkWhat == 1 ) {
        BkSkin k = bkBoard( id, vec2( behind, q.y ), vec2( px * 0.7, 0.0 ), vec2( 0.0, px ), 0.16 );
        o.skin = k.color * 0.8; o.rough = k.rough; o.gilt = k.gilt * 0.5;
        o.face = vec3( back * vec2( - sign( bkWay.x ), 0.0 ), 0.12 );
      } else {
        // Its head: the leaves lie a little below the boards, a headband at their back.
        o.face = vec3( back * vec2( 0.0, - sign( bkWay.y ) ), 0.0 );
        vec3 hide = bkDye( bkRow( id, 1 ).x );
        const float b = 0.0026;
        o.skin = hide * 0.9;
        if ( q.x > b && q.x < a.x - b && behind > 0.003 ) {
          float dip = 0.0036 / max( abs( bkWay.y ), 0.02 );
          float x = q.x + bkWay.x * dip;
          if ( x < b || x > a.x - b ) o.skin = hide * 0.35 + 0.04;
          else o.skin = bkLeaves( id, x, behind + dip, behind + dip - 0.002, px ) * ( 0.5 + 0.5 * smoothstep( 0.0, 0.004, min( x - b, a.x - b - x ) ) );
        }
        o.rough = 0.8;
      }
    }
  } else if ( bkWhat == 3 ) {
    o.skin = bkDye( bkRow( bkWho, 5 ).y );
  } else if ( bkWhat == 4 ) {
    o.skin = bkDye( bkRow( bkWho, 5 ).y ) * ( 0.8 + 0.2 * sin( t * 3000.0 ) );
    o.face = vec3( 0.0, 1.0, 0.0 );
    o.rough = 0.4;
  } else {
    // The shelf itself: its board, the board over it, the uprights, or its back.
    float grain = 0.82 + 0.18 * sin( ( most == left.y ? t * 210.0 : p.y * 9.0 ) + sin( p.x * 13.0 ) * 2.4 );
    o.skin = bkWood * grain;
    if ( most == left.y ) {
      o.face = vec3( 0.0, - sign( slide.y ), 0.0 );
      if ( slide.y > 0.0 ) o.skin *= 0.5;
      else close = mix( 0.4, 1.0, smoothstep( 0.05, 0.0, t ) );
    } else if ( most == left.x ) o.face = vec3( - sign( slide.x ), 0.0, 0.0 );
    else o.skin *= 0.55;
  }
  float sky = clamp( ( size.y - p.y + 0.03 ) / ( t * 1.7 + 0.02 ), 0.0, 1.0 );
  o.shade = close * mix( 0.24, 1.0, sky * sky * ( 3.0 - 2.0 * sky ) ) * mix( 1.0, 0.3, smoothstep( 0.05, 0.24, t ) );
  return o;
}
`;
