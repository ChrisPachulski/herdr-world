// What stands lit on the shelves of spares under the console: great valves with their heaters in, crystals for
// the rotor still bright, fluid links full of quicksilver, a roundel left on test, and three globes in which a
// little of what drives the ship goes looking for a way out. Also the small glade under glass by the bed (zero.js).
import { THREE, showcase, withinMaterial, turned, ball, hoop, block, rod, swept, plateOn, ticketOn, LOW, TAU } from './closets/showcase.js';

const glow = (color, g = 0.5, rough = 0.25) => ({ color, glow: g, rough });

// 0 the haze in a valve about its heater, 1 a charge in a globe, feeling for the glass.
const CHARGE = `
vec4 scene( vec3 from, vec3 way ) {
  float R = vWhat.z, H = vWhat.w; vec3 got = vec3( 0.0 );
  if ( vWhat.x == 0.0 ) {
    float a = max( dot( way.xz, way.xz ), 1e-4 ), t = - dot( from.xz, way.xz ) / a; vec3 q = from + way * t; float d = length( q.xz ) / R, y = q.y / H; float beat = 0.9 + 0.1 * sin( time * 3.0 + vWhat.y * 20.0 ) * sin( time * 1.7 );
    float tall = smoothstep( 0.1, 0.2, y ) * smoothstep( 0.86, 0.74, y );
    got += vOther * ( 0.55 * exp( - abs( d - 0.62 ) * 5.0 ) + 0.25 * exp( - d * 1.6 ) ) * tall * ( 0.6 + 0.7 * mist( vec3( q.xz * 3.0, q.y * 2.2 - time * 0.7 ) ) ) * beat * 1.3;
    got += vTint * ( exp( - d * 26.0 ) * 2.2 + exp( - d * 6.0 ) * 0.5 ) * tall * beat;
    return vec4( got, 0.0 );
  }
  vec3 p = ( from - vec3( 0.0, H * 0.5, 0.0 ) ) / R; float b = dot( p, way ), c = dot( p, p ) - 0.98, far = max( - b + sqrt( max( b * b - c, 0.0 ) ), 0.0 ), ds = far / 34.0;
  for ( int i = 0; i < 34; i ++ ) { vec3 q = p + way * ds * ( float( i ) + 0.5 ); float r = length( q ); vec3 e = q / max( r, 1e-3 );
    for ( int j = 0; j < 7; j ++ ) { float f = float( j ), w = time * ( 0.21 + 0.05 * f ) + f * 2.4 + vWhat.y * 9.0; vec3 to = normalize( vec3( sin( w + sin( time * 0.6 + f ) ), 0.95 * sin( f * 1.7 + time * 0.23 ), cos( w * 1.1 + f ) ) ); vec3 way2 = to + 0.34 * r * ( vec3( mist( vec3( r * 5.0 + f * 3.0, time * 1.7, 1.0 ) ), mist( vec3( r * 5.0, time * 1.5 + f * 5.0, 2.0 ) ), mist( vec3( r * 5.0 - f, time * 1.9, 3.0 ) ) ) - 0.5 ) * smoothstep( 0.0, 0.3, r );
      float off = length( e - normalize( way2 ) ) * r; got += mix( vec3( 1.0, 0.95, 1.0 ), mix( vTint, vOther, r ), smoothstep( 0.0, 0.05, off ) ) * ( exp( - off * 42.0 ) * 1.5 + exp( - off * 11.0 ) * 0.13 ) * ds * 6.0; }
    got += mix( vTint, vOther, 0.5 ) * 0.05 * ds; }
  float d = length( p - way * b ); got += vec3( 1.0, 0.9, 0.95 ) * smoothstep( 0.16, 0.13, d ) * 0.9 + vTint * exp( - d * 6.0 ) * 0.8;
  return vec4( got, smoothstep( 0.16, 0.13, d ) );
}`;

// "frame" the rack's place, its feet in the middle; its shelves at 0.15, 0.7, 1.25 and 1.8, 1.8 across.
export function liveSpares(parent, frame, time) {
  const at = new THREE.Vector3().setFromMatrixPosition(frame), e = frame.elements;
  const s = showcase(parent, { name: 'tardis-under-spares', at: at.toArray(), turn: Math.atan2(e[8], e[10]), low: [-0.89, 0.16, -0.2], high: [0.89, 2.28, 0.21], boards: [0.69, 1.24, 1.79, 2.27], sky: '#4A3A28', bounce: '#2C1A0E', power: 0.7, key: [0.5, 2.6, 2.0], fill: 0.9, lamps: 22, time });
  s.stuffOf('charge', withinMaterial(time, CHARGE, { clear: true }), 2);
  s.sheet(1024, 384, (pen) => { plateOn(pen, 0, 0, 1024, 130, 'TYPE 40 SPARES', 'FITS NOTHING ELSE'); ['Rotor.|Keep upright', 'Warm. Leave|them on', 'Fluid links.|Check twice', 'It went|that way', 'On test', 'Do not|feed'].forEach((words, k) => ticketOn(pen, k * 170, 140, 166, 110, k, words)); });
  const cell = (k) => [k * 170 / 1024, 140 / 384, (k * 170 + 166) / 1024, 250 / 384];
  // A back to the rack: sheet iron, dark, a row of holes let through it.
  s.put({ color: '#1A1412', rough: 0.42, metal: 0.7, kind: 2 }, new THREE.PlaneGeometry(1.79, 2.1), [0, 1.22, -0.203]);
  for (const x of [-0.6, 0, 0.6]) for (const y of [0.42, 0.98, 1.52, 2.05]) for (const e2 of [-1, 1]) s.put('brass', ball(0.008, 7), [x + e2 * 0.27, y + 0.18, -0.2], [0, 0, 0], [1, 1, 0.5]);
  // At the eye's height, from the left: the rotor's crystals standing in their block.
  const y1 = 1.262;
  s.put('walnut', block(0.5, 0.05, 0.2, 0.008), [-0.6, y1 + 0.025, 0.0]); s.put('brass', block(0.51, 0.006, 0.21, 0.002), [-0.6, y1 + 0.03, 0.0]);
  for (let k = 0; k < 8; k += 1) {
    const x = -0.6 + (k % 4 - 1.5) * 0.118 + (k > 3 ? 0.03 : 0), z = k > 3 ? -0.05 : 0.05, h = [0.27, 0.34, 0.24, 0.3, 0.38, 0.4, 0.36, 0.33][k], r = 0.029 + 0.004 * (k % 3);
    const shard = turned([[r * 0.9, 0], [r, h * 0.8], [r * 0.42, h * 0.96], [0, h]], 6).toNonIndexed(); shard.computeVertexNormals();
    s.put(glow(k % 3 ? '#0A8C78' : '#12A896', 0.34, 0.05), shard, [x, y1 + 0.05, z], [0.02 * (k % 3 - 1), k * 0.4, 0], 0.93); s.glass(shard, [x, y1 + 0.05, z], [0.02 * (k % 3 - 1), k * 0.4, 0], 1, '#A8FFF0');
    s.put(glow('#C8FFF2', 1.5), rod(0.0032, h * 0.72, 5), [x, y1 + 0.05 + h * 0.42, z]);
    s.put('brass', turned([[r * 1.3, 0], [r * 1.3, 0.008], [r * 1.02, 0.016]], 14), [x, y1 + 0.049, z]);
    if (k % 2) s.lamp([x, y1 + 0.24, z + 0.03], '#28F0CC', 1.5, 0.42);
  }
  s.print(cell(0), new THREE.PlaneGeometry(0.1, 0.066), [-0.6, y1 + 0.02, 0.135], [-0.3, 0, 0.03]);
  // Then the valves, five of them, no two of a make.
  [[-0.2, 0.052, 0.27, '#FF9A3C', '#5C6CFF'], [-0.055, 0.062, 0.33, '#FFB45C', '#8A5CFF'], [0.095, 0.05, 0.24, '#FF8A2C', '#3C8CFF'], [0.225, 0.056, 0.3, '#FFA048', '#A85CFF']].forEach(([x, r, h, tint, other], k) => {
    const z = k % 2 ? -0.03 : 0.035, b = y1 + 0.052;
    s.put({ color: '#2C120A', rough: 0.2 }, turned([[r * 0.86, 0], [r * 0.9, 0.006], [r * 0.84, 0.04], [r * 0.72, 0.046]], 26), [x, y1, z]); s.put('brass', turned([[r * 0.78, 0.04], [r * 0.82, 0.045], [r * 0.82, 0.056], [r * 0.72, 0.062]], 26), [x, y1, z]);
    const form = k % 3 === 0 ? [[r * 0.7, 0], [r * 0.8, h * 0.12], [r, h * 0.36], [r, h * 0.62], [r * 0.86, h * 0.82], [r * 0.45, h * 0.95], [0.006, h * 0.985], [0, h]] : k % 3 === 1 ? [[r * 0.7, 0], [r * 0.72, h * 0.2], [r * 1.0, h * 0.42], [r * 1.04, h * 0.6], [r * 0.8, h * 0.76], [r * 0.52, h * 0.82], [r * 0.52, h * 0.93], [r * 0.3, h * 0.99], [0, h]] : [[r * 0.8, 0], [r * 0.94, h * 0.08], [r * 0.94, h * 0.8], [r * 0.7, h * 0.93], [0.007, h * 0.97], [0, h]];
    s.glass(turned(form, 38), [x, b, z], [0, 0, 0], 1, other);
    s.within('charge', turned(form.map(([q, u]) => [q * 0.94, u * 0.98]), 26), [x, b, z], [0, 0, 0], 1, { tint, other, what: [0, k * 0.27, r * 10, h * 10], unit: 10 });
    // Its works: a mica at head and foot, plates bowed round the heater, the grid's fine turns.
    for (const u of [0.16, 0.74]) s.put({ color: '#C8B89A', rough: 0.3 }, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.002, 20), [x, b + h * u, z]);
    for (const e2 of [0, 1]) s.put({ color: '#3C3A3E', rough: 0.35, metal: 0.8, kind: 2 }, new THREE.CylinderGeometry(r * 0.46, r * 0.46, h * 0.46, 12, 1, true, 0.5, 2.1), [x, b + h * 0.45, z], [0, e2 * Math.PI + 0.3 + k * 0.5, 0]);
    if (!LOW) for (let g = 0; g < 9; g += 1) s.put('copper', hoop(r * 0.24, 0.0012, 14, 3).rotateX(Math.PI / 2), [x, b + h * (0.24 + g * 0.053), z]);
    s.put(glow(tint, 3.0), rod(0.0024, h * 0.5, 6), [x, b + h * 0.45, z]);
    for (const e2 of [-1, 1]) s.put('silver', rod(0.0014, h * 0.72, 5), [x + e2 * r * 0.4, b + h * 0.4, z]);
    s.lamp([x, b + h * 0.45, z + 0.04], tint, 3.2, 0.36); s.lamp([x, b + h * 0.6, z - 0.05], other, 1.5, 0.3);
    s.foot(x, y1, z, r);
  });
  s.print(cell(1), new THREE.PlaneGeometry(0.1, 0.066), [0.02, y1 + 0.026, 0.16], [-0.35, 0, -0.03]);
  // And fluid links in their stand, quicksilver at every height.
  s.put('walnut', block(0.44, 0.02, 0.13, 0.005), [0.59, y1 + 0.01, 0.02]); for (const u of [0.1, 0.225]) s.put('walnut', block(0.44, 0.012, 0.075, 0.004), [0.59, y1 + u, 0.02]); for (const x of [-1, 1]) s.put('walnut', block(0.014, 0.25, 0.11, 0.004), [0.59 + x * 0.216, y1 + 0.125, 0.02]);
  for (let k = 0; k < 7; k += 1) {
    const x = 0.59 + (k - 3) * 0.057, fill = [0.1, 0.17, 0.06, 0.2, 0.13, 0.04, 0.16][k], z = 0.024;
    s.put('brass', turned([[0.0195, 0], [0.0205, 0.004], [0.019, 0.022], [0.016, 0.026]], 18), [x, y1 + 0.02, z]);
    s.put({ color: '#E8ECF4', rough: 0.05, metal: 1 }, turned([[0.0145, 0], [0.0145, fill], [0.0105, fill + 0.005], [0, fill + 0.0065]], 20), [x, y1 + 0.044, z]);
    s.glass(turned([[0.0168, 0], [0.0168, 0.225], [0.012, 0.236]], 24), [x, y1 + 0.044, z], [0, 0, 0], 1, '#C8DCFF');
    s.put('brass', turned([[0.0185, 0], [0.0195, 0.004], [0.0185, 0.022], [0.009, 0.028], [0.0045, 0.04], [0, 0.042]], 18), [x, y1 + 0.262, z]);
    if (k % 3 === 1) s.lamp([x, y1 + 0.2, 0.12], '#9CC4FF', 1.5, 0.3);
  }
  s.print(cell(2), new THREE.PlaneGeometry(0.1, 0.066), [0.62, y1 + 0.03, 0.115], [-0.3, 0, 0.04]);
  s.rail(-0.88, 0.88, y1, 0.202, 0.176, 0.03);
  // Over them the globes.
  const y2 = 1.812;
  [[-0.5, 0.15, '#FFC84C', '#FF7A1C'], [0.02, 0.17, '#FFE08A', '#FF9A2C'], [0.52, 0.14, '#FFB83C', '#FF5A2C']].forEach(([x, r, tint, other], k) => {
    s.put('ebony', turned([[r * 0.62, 0], [r * 0.66, 0.008], [r * 0.6, 0.02], [r * 0.34, 0.032], [r * 0.3, 0.05], [r * 0.46, 0.066]], 30), [x, y2, 0]); s.put('brass', turned([[r * 0.46, 0.06], [r * 0.52, 0.066], [r * 0.52, 0.076], [r * 0.45, 0.08]], 30), [x, y2, 0]);
    const mid = y2 + 0.07 + r * 0.9;
    s.within('charge', ball(r * 0.96, 20), [x, mid, 0], [0, 0, 0], 1, { tint, other, what: [1, k * 0.31, r * 9.6, r * 19.2], unit: 10, foot: [x, mid - r * 0.96, 0] });
    s.glass(ball(r, 40), [x, mid, 0], [0, 0, 0], 1, tint, 0.3); s.put('copper', rod(0.006, r * 0.8, 8), [x, mid - r * 0.5, 0]);
    s.lamp([x, mid, 0.03], tint, 3.6, 0.55); s.foot(x, y2, 0, r * 0.7);
  });
  s.print(cell(3), new THREE.PlaneGeometry(0.1, 0.066), [0.02, y2 + 0.034, 0.16], [0.1, 0, 0]); s.print(cell(5), new THREE.PlaneGeometry(0.1, 0.066), [0.52, y2 + 0.034, 0.15], [0.1, 0, 0.05]);
  // The roundel on test, wired to a bell-push, among its fellows on the shelf below.
  const y0 = 0.712;
  for (let k = 0; k < 4; k += 1) {
    const lean = -0.14 - k * 0.045, x = -0.1 + k * 0.2, z = -0.13 + k * 0.045, on = k === 3;
    s.in([x, y0 + 0.176, z], [lean, 0.1, 0], () => { s.put('brass', turned([[0.135, -0.012], [0.172, -0.012], [0.176, 0], [0.164, 0.016], [0.146, 0.012], [0.137, -0.004]], 44).rotateX(Math.PI / 2)); for (let b = 0; b < 12; b += 1) { const a = (b / 12) * TAU; s.put('gold', ball(0.0045, 6), [Math.cos(a) * 0.162, Math.sin(a) * 0.162, 0.014]); }
      s.put(on ? glow('#FFD08A', 1.0, 0.2) : { color: '#C8B898', rough: 0.12, glow: 0.05 }, turned([[0.139, -0.006], [0.12, 0.012], [0.08, 0.026], [0.04, 0.033], [0, 0.035]], 40).rotateX(Math.PI / 2)); if (on) s.put(glow('#FFF4D8', 1.4), new THREE.CircleGeometry(0.045, 26), [0, 0, 0.0345]); });
    if (on) { s.lamp([x, y0 + 0.2, z + 0.12], '#FFB860', 3.6, 0.55); s.put({ color: '#A81820', rough: 0.4 }, swept([[x + 0.15, y0 + 0.08, z], [x + 0.21, y0 + 0.02, 0.08], [x + 0.26, y0 + 0.008, 0.13], [x + 0.3, y0 + 0.02, 0.12]], 0.004, 18, 6)); s.put('walnut', turned([[0.03, 0], [0.031, 0.01], [0.024, 0.016]], 20), [x + 0.31, y0, 0.12]); s.put('brass', turned([[0.014, 0.015], [0.012, 0.022], [0, 0.024]], 16), [x + 0.31, y0, 0.12]); }
  }
  s.print(cell(4), new THREE.PlaneGeometry(0.1, 0.066), [0.66, y0 + 0.036, 0.17], [-0.3, 0, -0.04]);
  s.print([0, 0, 1, 130 / 384], new THREE.PlaneGeometry(0.46, 0.058), [0, 1.243, 0.219], [0, 0, 0], 1, { rough: 0.3, metal: 0.4 });
  s.done();
  return s;
}

// A glade: grass, two ferns, and what lights itself in it.
const GLADE = `
float blade( vec3 q, float f, out float up ) { float a = f * 2.399, r = 0.62 * sqrt( fract( f * 0.618 ) ), tall = vWhat.w * ( 0.34 + 0.36 * fract( f * 0.37 ) ); up = clamp( q.y / tall, 0.0, 1.0 ); vec2 foot = vec2( cos( a ), sin( a ) ) * r * vWhat.z; vec2 lean = vec2( cos( a * 1.7 ), sin( a * 1.7 ) ) * ( 0.28 + 0.06 * sin( time * 0.8 + f ) ); vec2 c = foot + lean * up * up; return max( length( q.xz - c ) - 0.026 * ( 1.0 - up * 0.85 ), q.y - tall ); }
vec4 scene( vec3 from, vec3 way ) {
  float R = vWhat.z, H = vWhat.w; float a = max( dot( way.xz, way.xz ), 1e-4 ), b = dot( from.xz, way.xz ), c = dot( from.xz, from.xz ) - R * R; float far = ( - b + sqrt( max( b * b - a * c, 0.0 ) ) ) / a; far = way.y > 0.0 ? min( far, ( H - from.y ) / way.y ) : min( far, - from.y / min( way.y, -1e-4 ) );
  vec3 got = vec3( 0.0 ); float hide = 0.0, run = 0.0, end = far;
  for ( int i = 0; i < STEPS; i ++ ) { vec3 q = from + way * run; float d = ( q.y - 0.12 - 0.14 * mist( q * 3.0 ) - 0.05 * mist( q * 13.0 ) ) * 0.7; vec3 ink = mix( vec3( 0.03, 0.16, 0.05 ), vec3( 0.2, 0.42, 0.08 ), mist( q * 11.0 ) ); for ( int j = 0; j < 12; j ++ ) { float up; float e = blade( q, float( j ) + 1.0, up ); if ( e < d ) { d = e; ink = mix( vec3( 0.02, 0.2, 0.08 ), vec3( 0.3, 0.8, 0.25 ), up ); } }
    if ( d < 0.006 ) { float lit = 0.12; for ( int j = 0; j < 9; j ++ ) { float f = float( j ), t = time * 0.23 + f * 1.9; vec3 m = vec3( 0.66 * R * sin( t + f ), H * ( 0.42 + 0.3 * sin( t * 0.7 + f * 2.0 ) ), 0.66 * R * cos( t * 0.8 + f * 1.3 ) ); float on = pow( 0.5 + 0.5 * sin( time * 1.3 + f * 2.1 ), 2.0 ); vec3 l = m - q; lit += on * 0.055 / ( 0.03 + dot( l, l ) ); } got = ink * lit * vec3( 1.0, 0.95, 0.6 ); hide = 1.0; end = run; break; }
    run += max( d * 0.8, 0.012 ); if ( run > far ) break; }
  for ( int j = 0; j < 9; j ++ ) { float f = float( j ), t = time * 0.23 + f * 1.9; vec3 m = vec3( 0.66 * R * sin( t + f ), H * ( 0.42 + 0.3 * sin( t * 0.7 + f * 2.0 ) ), 0.66 * R * cos( t * 0.8 + f * 1.3 ) ); float on = pow( 0.5 + 0.5 * sin( time * 1.3 + f * 2.1 ), 2.0 ); vec3 l = m - from; float s = dot( l, way ); if ( s > end + 0.03 ) continue; float d = length( l - way * s ); got += mix( vTint, vOther, fract( f * 0.4 ) ) * on * ( 0.0045 / ( 0.0012 + d * d ) * 0.28 + 0.12 * exp( - d * 5.0 ) ); }
  return vec4( got, hide );
}`;
// "at" the table's top.
export function glade(parent, at, time) {
  const [r, tall] = [0.088, 0.25];
  const s = showcase(parent, { name: 'zero-glade', at, power: 0.9, sky: '#5A4838', bounce: '#3A2418', time });
  s.stuffOf('glade', withinMaterial(time, GLADE, { clear: true, defines: { STEPS: LOW ? 18 : 46 } }), 2);
  s.sheet(256, 128, (pen) => ticketOn(pen, 0, 0, 256, 128, 1, 'Let out|at dawn'));
  s.put('walnut', turned([[r + 0.012, 0], [r + 0.016, 0.006], [r + 0.01, 0.014], [r + 0.012, 0.022], [r + 0.002, 0.03], [0, 0.03]], 44)); s.put('brass', turned([[r + 0.002, 0.028], [r + 0.006, 0.031], [r + 0.005, 0.038], [r - 0.001, 0.04]], 44));
  const bell = [[r, 0], [r, tall * 0.6], [r * 0.94, tall * 0.76], [r * 0.75, tall * 0.89], [r * 0.42, tall * 0.975], [0, tall]];
  s.within('glade', turned(bell.map(([q, y]) => [q * 0.97, y * 0.985]), 34), [0, 0.032, 0], [0, 0, 0], 1, { tint: '#D8FF6A', other: '#FFD04C', what: [0, 0, r * 9.7, tall * 9.85], unit: 10 });
  s.glass(turned(bell, 46), [0, 0.032, 0], [0, 0, 0], 1, '#E8F0C8', 0.35); s.put('brass', turned([[0.006, 0], [0.012, 0.005], [0.006, 0.012], [0.009, 0.022], [0, 0.03]], 16), [0, 0.032 + tall - 0.001, 0]);
  for (const a of [0.4, 2.5, 4.6]) s.lamp([Math.sin(a) * 0.05, 0.13, Math.cos(a) * 0.05], '#D8E85A', 1.3, 0.34);
  s.print([0, 0, 1, 1], new THREE.PlaneGeometry(0.05, 0.025), [0.02, 0.018, r + 0.03], [-1.2, 0.2, 0.1]);
  s.done();
  return s;
}
