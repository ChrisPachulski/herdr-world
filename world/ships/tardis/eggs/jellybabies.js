// A white paper bag of jelly babies, crushed in a pocket. Rustled, one climbs out, looks up and takes a
// bow; the next stands on the edge, twirls, turns giddy and goes in backwards; the third time they all
// peep over in a row, look both ways and duck, and the one left outside wakes too late for it. When the
// bell tolls or somebody waits they are hiding already.
import { THREE, mat, carry, put, group, shade, clockwork, spring, sounds, canvasTex, reliefOf, sheet, hash, mix, ease, bump, clamp, back, TAU, crew } from './craft.js';
import { hide } from './segments.js';


// How far a point is outside the sweet they are all cast as, in millimetres: head, belly, folded arms
// and stub feet run together as jelly runs, flat behind where the mould was open.
const soft = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return mix(b, a, h) - k * h * (1 - h); };
const ball = (x, y, z, cx, cy, cz, rx, ry, rz) => { const k = Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz); return (k - 1) * Math.min(rx, ry, rz); };
const limb = (x, y, z, a, b, r) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2));
  return Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - r;
};
function sweet(x, y, z) {
  const s = Math.abs(x);
  let d = ball(x, y, z, 0, 28.2, 0.6, 7.6, 7.5, 6.6);
  d = soft(d, ball(s, y, z, 7.1, 28.4, 0, 1.9, 2.1, 1.8), 1.2);
  d = soft(d, ball(x, y, z, 0, 14.6, 0.4, 7.6, 9.2, 6.2), 1.6);
  d = soft(d, limb(s, y, z, [3.6, 9, 0.4], [4.5, 3.4, 1], 3.4), 1.6);
  d = soft(d, ball(s, y, z, 4.7, 2.9, 3, 3, 2.9, 3.6), 1.2);
  d = soft(d, Math.min(limb(s, y, z, [6.9, 19.6, 0.6], [9, 14.8, 2.2], 2.3), limb(s, y, z, [9, 14.8, 2.2], [4.6, 13.4, 6.2], 2.2)), 0.9);
  return -soft(-d, z + 4.6, 1.4);
}
const cast = new Map();
function baby(SIDES = 22, ROWS = 26) {
  if (cast.has(SIDES)) return cast.get(SIDES);
  const at = (u, v) => {
    const a = u * TAU;
    const [lo, hi] = [0.3, 0.7];
    const y = v < lo ? 7 : v > hi ? 28 : mix(7, 28, (v - lo) / (hi - lo));
    const tip = v < lo ? -(1 - v / lo) * Math.PI / 2 : v > hi ? ((v - hi) / (1 - hi)) * Math.PI / 2 : 0;
    const way = [Math.sin(a) * Math.cos(tip), Math.sin(tip), Math.cos(a) * Math.cos(tip)];
    let r = 0;
    for (let k = 0; k < 15; k += 1) r -= sweet(way[0] * r, y + way[1] * r, 0.5 + way[2] * r);
    return [way[0] * r, y + way[1] * r, 0.5 + way[2] * r];
  };
  const g = sheet(SIDES, ROWS, at);
  const [p, n, uv] = [g.attributes.position, g.attributes.normal, g.attributes.uv];
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const e = 0.05;
    const v = [sweet(x + e, y, z) - sweet(x - e, y, z), sweet(x, y + e, z) - sweet(x, y - e, z), sweet(x, y, z + e) - sweet(x, y, z - e)];
    const l = Math.hypot(...v) || 1;
    n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l);
    uv.setXY(i, v[2] / l > -0.1 ? clamp((x + 11) / 22, 0.01, 0.99) : 0.01, clamp(y / 36));
  }
  g.scale(0.001, 0.001, 0.001);
  cast.set(SIDES, g);
  return g;
}
// What the mould pressed into them: a face, three buttons, fingers, toes. Never painted.
const press = (pen, w, h) => {
  pen.fillStyle = 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  const at = (x, y) => [((x + 11) / 22) * w, (1 - y / 36) * h];
  const mm = w / 22;
  const dab = (x, y, r, k) => { const [a, b] = at(x, y); const g = pen.createRadialGradient(a, b, 0, a, b, r * mm); const c = k > 0 ? '255,255,255' : '0,0,0'; g.addColorStop(0, 'rgba(' + c + ',' + Math.abs(k) + ')'); g.addColorStop(0.55, 'rgba(' + c + ',' + Math.abs(k) * 0.7 + ')'); g.addColorStop(1, 'rgba(' + c + ',0)'); pen.fillStyle = g; pen.fillRect(a - r * mm, b - r * mm, r * 2 * mm, r * 2 * mm); };
  for (const s of [-1, 1]) { dab(s * 2.6, 29.4, 1.35, -1); dab(s * 4.3, 26.4, 2.2, 0.55); for (let k = 0; k < 3; k += 1) dab(s * (2.9 + k * 0.5), 12.2 + k * 1.1, 0.6, -0.8); for (let k = 0; k < 3; k += 1) dab(s * (3.3 + k * 1.3), 1.6, 0.5, -0.8); }
  dab(0, 27.4, 1.2, 0.9);
  pen.lineCap = 'round';
  for (const [wide, a] of [[1.3, 0.3], [0.8, 0.5], [0.4, 0.7]]) { pen.strokeStyle = 'rgba(0,0,0,' + a + ')'; pen.lineWidth = wide * mm; pen.beginPath(); pen.arc(...at(0, 27.2), 3.5 * mm, Math.PI * 0.2, Math.PI * 0.8); pen.stroke(); }
  for (const y of [19, 16.4]) dab(0, y, 1, 0.9);
};
// Jelly under starch: light goes through its thin places, and its own bloom of sugar lies on it. It
// bends at the waist and swings its feet, for which each has a pose of its own: bow, step, twist.
function jelly(color, relief) {
  const m = mat(color, { rough: 0.36, relief, deep: 1.3, shine: 0.62 });
  const pose = { value: new THREE.Vector3() };
  m.userData.pose = pose.value;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPose = pose;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      uniform vec3 uPose; varying vec3 vSweet;
      vec3 swung( vec3 p, float a ) { float c = cos( a ); float s = sin( a ); return vec3( p.x, c * p.y - s * p.z, s * p.y + c * p.z ); }
      vec3 turnedBy( vec3 p, float a ) { float c = cos( a ); float s = sin( a ); return vec3( c * p.x + s * p.z, p.y, c * p.z - s * p.x ); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      float bow = uPose.x * smoothstep( 0.009, 0.021, position.y );
      float legs = uPose.y * clamp( position.x * 400.0, -1.0, 1.0 ) * ( 1.0 - smoothstep( 0.003, 0.011, position.y ) );
      float wring = uPose.z * smoothstep( 0.004, 0.03, position.y );
      objectNormal = turnedBy( swung( objectNormal, bow + legs ), wring );`)
      .replace('#include <begin_vertex>', `vec3 transformed = position; vSweet = position;
      transformed = vec3( 0.0, 0.012, 0.0 ) + swung( transformed - vec3( 0.0, 0.012, 0.0 ), bow + legs );
      transformed = turnedBy( transformed, wring );`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSweet;
      float speck( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      float grain = speck( floor( vSweet * 3400.0 ) ) * ( 1.0 - smoothstep( 0.0002, 0.0007, length( fwidth( vSweet ) ) ) );
      float bloom = 0.05 + smoothstep( 0.8, 1.0, grain ) * 0.5;
      vec3 through = diffuseColor.rgb;
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.96, 0.93, 0.9 ), bloom );`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float thin = 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
      totalEmissiveRadiance += through * ( 0.05 + 0.4 * thin * thin );`);
  };
  m.customProgramCacheKey = () => 'find-jelly';
  return m;
}

// A single thickness of paper. Each half of the perimeter runs from the
// middle of a broad face, through the folded gusset, to the other face.
const tri = (x) => Math.abs(((x % 1) + 1) % 1 - 0.5) * 4 - 1;
const COLS = 96;
const ROWS = 30;
function paperAt(u, v) {
  const t = (u % 1) * 6;
  const sign = t < 3 ? -1 : 1;
  const side = t % 3;
  const x = sign * Math.min(1, side, 3 - side);
  const z = sign * clamp(3 - 2 * side, -1, 1);
  const gusset = 1 - Math.abs(z);
  const tooth = Math.round(u * COLS) % 2;
  const a = u * TAU;
  const rim = 0.137 - x * 0.006 - z * 0.004 + 0.003 * Math.sin(3 * a + 1)
    + 0.002 * tri(8 * u);
  const cut = tooth * 0.0018 + 0.003 * hash(Math.round(u * COLS) % COLS);
  const y = mix(0.0006, rim, v) - cut * v ** 24;
  const crumple = 0.0021 * tri(7 * u + 1.8 * v) + 0.0018 * tri(11 * u - 3.3 * v)
    + 0.001 * tri(15 * u + 4.1 * v + 0.6) + 0.0009 * tri(5 * u - 6.2 * v + Math.sin(a * 2));
  const fold = crumple * (0.35 + v) + 0.0008 * v * Math.sin(19 * a + 8 * v);
  const width = 0.041 + 0.002 * Math.sin(5 * v) - gusset * 0.005;
  const depth = 0.019 + 0.003 * Math.sin(Math.PI * v) - 0.002 * v ** 3;
  return [x * (width + fold * (1 - 0.85 * gusset)) + 0.012 * v ** 2, y, z * (depth + fold)];
}
function bagShape() {
  return sheet(COLS, ROWS, paperAt, undefined, true);
}

// Short, crossing ridges with a sharp spine and a longer crushed flank.
// The ink and the normal map follow the same folds.
function creased(pen, w, h, relief) {
  pen.fillStyle = relief ? '#808080' : '#EFEFF3';
  pen.fillRect(0, 0, w, h);
  for (let k = 1; k <= 245; k += 1) {
    const x = hash(k * 1.7) * w;
    const y = hash(k * 3.9) * h;
    const long = k % 9 === 0;
    const l = w * ((long ? 0.080 : 0.022) + 0.072 * hash(k * 7.1) ** 2);
    const t = 7 + 22 * hash(k * 5.8);
    const depth = 0.2 + 0.55 * hash(k * 9.7);
    const dark = relief ? '0,0,0' : '95,88,100';
    for (const dx of [x, x < w / 2 ? x + w : x - w]) {
      if (dx < -l - t || dx > w + l + t) continue;
      pen.save();
      pen.translate(dx, y);
      pen.rotate(long ? Math.PI / 2 + hash(k) - 0.5 : hash(k * 5.3) * TAU);
      const g = pen.createLinearGradient(0, -t, 0, t);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.38, 'rgba(255,255,255,' + depth + ')');
      g.addColorStop(0.62, 'rgba(' + dark + ',' + depth * (relief ? 0.74 : 0.54) + ')');
      g.addColorStop(1, 'rgba(' + dark + ',0)');
      pen.fillStyle = g;
      pen.beginPath();
      pen.moveTo(-l, 0);
      pen.lineTo(-0.26 * l, -t);
      pen.lineTo(l, 0);
      pen.lineTo(0.2 * l, t);
      pen.fill();
      pen.restore();
    }
  }
}
function printed(pen, w, h) {
  creased(pen, w, h, false);
  // The shop's rubber stamp, a little crooked, the ink run dry on one side.
  pen.save();
  pen.translate(w * 0.505, h * 0.7);
  pen.rotate(-0.09);
  pen.scale(0.7, 0.7);
  pen.strokeStyle = pen.fillStyle = 'rgba(48,66,128,0.72)';
  pen.lineWidth = 3;
  pen.beginPath();
  pen.ellipse(0, 0, 92, 50, 0, 0.5, TAU + 0.1);
  pen.stroke();
  pen.lineWidth = 1.2;
  pen.beginPath();
  pen.ellipse(0, 0, 84, 43, 0, 0.2, TAU);
  pen.stroke();
  pen.textAlign = 'center';
  pen.font = 'italic 700 31px Georgia, serif';
  pen.fillText('a quarter', 0, -4, 140);
  pen.font = '600 15px Georgia, serif';
  pen.fillText('OF THE USUAL', 0, 19, 120);
  pen.restore();
}

export default {
  id: 'jellybabies',
  line: 'Jelly babies. Do have one',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const bag = group(g, [0, 0, -0.012]);
    shade(g, 0.058, 0.04, 0.8, [0, -0.012]);
    const relief = reliefOf(768, 512, (pen, w, h) => creased(pen, w, h, true), 2.5);
    const paper = mat('#E4EDFF', { rough: 0.94, map: canvasTex(768, 512, printed), relief, deep: 0.94, side: THREE.DoubleSide, shine: 0.4 });
    put(bag, bagShape(), paper);
    // The bottom, sunk in shadow under the sweets.
    const under = mat('#3E342B', { rough: 0.95, shine: 0.3 });
    put(bag, sheet(COLS, 1, (u, v) => {
      const [x, y, z] = paperAt(u, 0);
      return [x * (1 - v), y, z * (1 - v)];
    }), under);
    // The loose sweet and its sugar sit clear of the paper, even as it sits up.
    const loose = [0.065, 0.0046, 0.022];
    const lie = [-Math.PI / 2, -0.64, 0];
    const spillAt = [loose[0] - 0.017 * Math.sin(lie[1]), loose[2] - 0.017 * Math.cos(lie[1])];
    const spill = canvasTex(256, 256, (pen, w, h) => { for (let k = 0; k < 620; k += 1) { const [a, r] = [hash(k * 1.7) * TAU, hash(k * 3.1) ** 1.4 * 0.49 * w]; pen.fillStyle = 'rgba(255,250,240,' + (0.25 + 0.65 * hash(k * 5.9)) * (1 - r / (w * 0.5)) + ')'; pen.beginPath(); pen.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r, 0.5 + 1.1 * hash(k * 7.7), 0, TAU); pen.fill(); } });
    const dust = put(g, new THREE.PlaneGeometry(0.105, 0.085).rotateX(-Math.PI / 2), carry(new THREE.MeshStandardMaterial({ map: spill, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 1.2), [spillAt[0], 0.0016, spillAt[1]]);
    dust.raycast = () => {};

    const pressed = reliefOf(256, 420, press, 3);
    const body = baby();
    // [colour, where it lies, how it is turned (yaw, pitch, roll), its place in the row]
    const lying = [
      ['#D8172B', [-0.021, 0.077, 0.006], [0.12, -0.25, -0.04], -2],
      ['#F2B705', [0.004, 0.079, 0.005], [-0.18, -0.24, -0.1], 0],
      ['#3E9B2F', [0.025, 0.076, 0.004], [-0.17, -0.22, 0.08], 2],
      ['#F0690F', [-0.012, 0.064, -0.009], [0.3, 0.1, 0.07], -1],
      ['#6C2A86', [0.015, 0.066, -0.009], [-0.24, 0.09, -0.05], 1],
    ];
    // More of them below, mostly out of sight.
    const few = crew(bag);
    const deep = [
      ['#B81224', [-0.021, 0.023, -0.007], [0.3, 0.2, 0.15]],
      ['#C98F00', [-0.01, 0.021, 0.009], [-0.14, -0.28, -0.1]],
      ['#2F7F24', [0.011, 0.022, -0.009], [0.45, 0.25, 0.04]],
      ['#C8500A', [0.021, 0.021, 0.009], [-0.1, -0.25, -0.12]],
    ];
    const buried = mat('#FFFFFF', { rough: 0.45, shine: 0.45, tinted: true });
    for (const [color, at, [yaw, pitch, roll]] of deep) few.put(buried, baby(12, 16), at, [pitch, yaw, roll, 'YXZ'], [1, 1, 1], new THREE.Color(color));
    few.done();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    // Land on the actual edge, including its uneven cut and the bag's lean.
    const lip = (column) => new THREE.Vector3(...paperAt(0.5 + column / COLS, 1));
    const babies = lying.map(([color, at, [yaw, pitch, roll], slot]) => {
      const b = group(bag);
      const material = jelly(color, pressed);
      put(b, body, material);
      const home = { p: new THREE.Vector3(...at), q: new THREE.Quaternion().setFromEuler(e.set(pitch, yaw, roll)) };
      const edge = lip(slot * 5);
      const row = { p: new THREE.Vector3(0.010 + slot * 0.0115, edge.y - 0.037, 0), q: new THREE.Quaternion().setFromEuler(e.set(0, slot * 0.12, 0)) };
      return { b, home, row, pose: material.userData.pose ?? new THREE.Vector3(), up: spring(0, 15, 0.62), lift: spring(0, 14, 0.5), look: spring(0, 13, 0.6), slot, acting: false };
    });
    // The odd one out, asleep on the floor beside the bag.
    const odd = group(g, loose);
    const oddSkin = jelly('#E8558C', pressed);
    put(odd, body, oddSkin);
    const oddPose = oddSkin.userData.pose ?? new THREE.Vector3();
    shade(odd, 0.0001, 0.0001, 0).visible = false;
    const oddShade = shade(g, 0.014, 0.018, 0.6, spillAt);
    oddShade.rotation.y = lie[1];
    odd.rotation.order = 'YXZ';
    const oddUp = spring(0, 13, 0.5);

    // The shade of whoever is out of the bag.
    const out = shade(g, 0.011, 0.009, 0);
    const hidden = hide(0, g, [0.012, lip(0).y, -0.012]);
    const squash = spring(0, 24, 0.22);
    const sway = spring(0, 17, 0.2);
    const state = { count: 0, fear: 0, was: false, oddLook: 0 };
    const rustle = (n = 6, at = 0, level = 0.05) => { for (let k = 0; k < n; k += 1) sounds.air(2600 + 4200 * hash(k * 3.3 + state.count), { at: at + k * 0.055 + 0.03 * hash(k), len: 0.03 + 0.05 * hash(k * 7), level: level * (0.5 + 0.7 * hash(k * 5)), q: 0.9 }); };
    const plip = (at = 0, f = 420, level = 0.05) => { sounds.tone(f, { at, to: f * 1.7, len: 0.07, level }); sounds.air(900, { at, len: 0.03, level: level * 0.4, kind: 'lowpass' }); };

    // A baby jumped from one place to another: over an arc, stretched in the air, squashed on landing.
    const [from, to] = [new THREE.Vector3(), new THREE.Vector3()];
    const fat = (b, k) => b.scale.set(1 + 0.45 * k, 1 - 0.6 * k, 1 + 0.45 * k);
    const hop = (act, a, z, high, p) => { from.copy(a); to.copy(z); act.b.position.lerpVectors(from, to, p); act.b.position.y += high * 4 * p * (1 - p); };
    const stand = (act, yaw, pitch = 0, roll = 0) => act.b.quaternion.setFromEuler(e.set(pitch, yaw, roll));
    const climb = (act, inside, rim, k) => {
      hop(act, inside, rim, 0.017, k);
      act.b.position.z = rim.z * k * k;
      stand(act, 0, -0.08 * bump(k));
    };
    const bearing = (act, ctx) => Math.atan2(ctx.eye.x - act.b.position.x, ctx.eye.z + 0.012 - act.b.position.z);

    // A head-first dive needs room for the head to pass over the far
    // edge. Tuck the feet in last, then roll upright across the wide face.
    const dive = (act, rim, p, backwards) => {
      const angle = Math.PI * p;
      const tuck = ease(clamp((p - 0.7) / 0.3));
      const y = mix(rim.y, backwards ? rim.y - 0.001 : rim.y + 0.018, tuck);
      act.b.position.set(rim.x, y + 0.026 * Math.sin(angle), rim.z * (1 - tuck));
      stand(act, backwards ? 0 : Math.PI, backwards ? -angle : angle);
    };
    const settle = (act, rim, y, p, backwards) => {
      const k = ease(p);
      const roll = ease(clamp(p * 1.6));
      const home = ease(clamp((p - 0.625) / 0.375));
      stand(act, backwards ? Math.PI : 0, 0, Math.PI * (1 - roll));
      act.b.quaternion.slerp(act.home.q, home);
      from.set(rim.x, y - 0.018, 0);
      to.set(0, 0.018, 0).applyQuaternion(act.home.q).add(act.home.p);
      act.b.position.lerpVectors(from, to, k);
      act.b.position.x -= (act.home.p.x - 0.006) * bump(k) * 0.5;
      act.b.position.sub(from.set(0, 0.018, 0).applyQuaternion(act.b.quaternion));
      act.pose.set(0, 0, 0);
      fat(act.b, 0);
      if (p === 1) act.acting = false;
    };

    const bowOut = (act, ctx) => {
      act.acting = true;
      const rim = lip(act.slot * 2);
      const down = new THREE.Vector3(act.home.p.x * 0.35 - 0.012, 0.0006, 0.062);
      const inside = new THREE.Vector3(rim.x, rim.y - 0.025, 0);
      const start = act.home.p.clone();
      let yaw = 0;
      // Up it sits, and works its way up on to the edge.
      play.go(0.5, (p) => { const k = back(p); act.b.position.lerpVectors(start, inside, k); stand(act, 0); q.copy(act.b.quaternion); act.b.quaternion.copy(act.home.q).slerp(q, ease(p)); act.pose.x = -0.32 * bump(p); fat(act.b, 0); }, 0.35);
      play.go(0.42, (p) => { climb(act, inside, rim, ease(p)); act.pose.y = Math.sin(p * Math.PI * 4) * 0.9 * (1 - p); if (p === 1) squash.push(-1.6); }, 0.95);
      play.go(0.55, (p) => { stand(act, 0, 0.16 * Math.sin(p * 14) * (1 - p), 0.12 * Math.sin(p * 11) * (1 - p)); act.pose.x = 0.55 * bump(p); }, 1.4);
      play.go(0.36, (p) => { hop(act, rim, down, 0.039, p); stand(act, 0); fat(act.b, -0.22 * bump(p)); act.pose.y = 0.7 * bump(p); }, 1.98);
      play.at(2.34, () => { plip(0, 300, 0.07); });
      play.go(0.3, (p) => { fat(act.b, 0.5 * Math.sin(p * Math.PI * 2) * (1 - p)); act.pose.y = 0; }, 2.34);
      // It looks up at whoever that is, then bows.
      play.go(0.4, (p) => { yaw = bearing(act, ctx) * back(p); stand(act, yaw); act.pose.x = -0.42 * ease(p); act.pose.y = 0.35 * Math.sin(p * Math.PI * 3); }, 2.68);
      play.go(1.15, (p) => { const k = ease(clamp(p / 0.3)) * (1 - ease(clamp((p - 0.66) / 0.34))); act.pose.x = mix(-0.42, 1.12, k); act.pose.y = -0.25 * k; stand(act, yaw); }, 3.45);
      sounds.tune([0, 4, 7], 0.11, 1175, { at: 3.5, level: 0.035 });
      sounds.tune([12], 0.1, 1175, { at: 4.25, level: 0.03 });
      // Home by way of the edge, head first, its feet the last to go.
      play.go(0.3, (p) => { stand(act, yaw + (Math.PI + 0.001 - yaw) * ease(p)); act.pose.x = -0.42 * (1 - p); fat(act.b, 0.4 * bump(p)); }, 4.7);
      play.go(0.4, (p) => { hop(act, down, rim, 0.045, p); stand(act, Math.PI); fat(act.b, -0.25 * bump(p)); act.pose.y = 0.8 * bump(p); if (p === 1) { squash.push(-1.4); plip(0, 380, 0.05); } }, 5.02);
      play.go(0.85, (p) => {
        const k = ease(clamp(p / 0.4));
        dive(act, rim, k, false);
        act.pose.y = Math.sin(p * 32) * 0.95 * k * (1 - p * 0.6);
      }, 5.46);
      play.go(0.42, (p) => { settle(act, rim, rim.y + 0.018, p, false); if (p === 1) { squash.push(1.4); rustle(3); } }, 6.31);
    };

    const twirl = (act) => {
      act.acting = true;
      const start = act.home.p.clone();
      const rim = lip(act.slot * 2);
      const inside = new THREE.Vector3(rim.x, rim.y - 0.025, 0);
      play.go(0.5, (p) => { act.b.position.lerpVectors(start, inside, back(p)); stand(act, 0); q.copy(act.b.quaternion); act.b.quaternion.copy(act.home.q).slerp(q, ease(p)); }, 0.3);
      play.go(0.4, (p) => { climb(act, inside, rim, p); fat(act.b, -0.2 * bump(p)); act.pose.y = 0.8 * bump(p); if (p === 1) { squash.push(-1.5); plip(0, 400, 0.05); } }, 0.86);
      play.go(0.3, (p) => { fat(act.b, 0.38 * bump(p)); act.pose.z = -0.7 * ease(p); }, 1.3);
      // Three times round, drawn up tall, one foot out.
      play.go(1.5, (p) => { const k = ease(p); stand(act, k * TAU * 3); fat(act.b, -0.16 * bump(p)); act.pose.z = mix(-0.7, 0, clamp(p * 4)) + 0.4 * bump(p); act.pose.y = 0.5 * bump(p); act.b.position.y = rim.y + 0.0035 * bump(p); }, 1.6);
      for (let k = 0; k < 3; k += 1) sounds.air(500 + k * 140, { at: 1.75 + k * 0.42, to: 1500, len: 0.3, level: 0.022, q: 2 });
      sounds.tune([0, 4, 7, 12, 16, 12, 7, 12], 0.17, 988, { at: 1.6, level: 0.03 });
      // Giddy: round and round it leans, and over it goes.
      play.go(1.1, (p) => { const k = 0.1 + 0.3 * p; stand(act, 0, Math.sin(p * 13) * k - 0.1 * p, Math.cos(p * 13) * k); fat(act.b, 0); act.pose.y = 0; }, 3.12);
      sounds.tone(660, { at: 3.2, to: 330, len: 1, level: 0.03, vib: [6, 40] });
      play.go(0.46, (p) => { dive(act, rim, p * p, true); act.pose.y = 0.7 * p; }, 4.24);
      play.at(4.7, () => { squash.push(2.4); sway.push(1.6); rustle(5); sounds.thud(0, 0.05, 160); });
      play.go(1.05, (p) => { act.pose.y = Math.sin(p * 30) * 0.95 * (p < 0.55 ? 1 : 0.25); act.b.position.y = rim.y - 0.001 - 0.004 * p; }, 4.72);
      play.go(0.45, (p) => { settle(act, rim, rim.y - 0.005, p, true); if (p === 1) plip(0, 220, 0.05); }, 5.8);
    };

    const peep = () => {
      babies.forEach((act, k) => {
        const late = Math.abs(act.slot) * 0.06 + hash(k) * 0.05;
        play.at(0.35 + late, () => { act.up.to = 1; act.lift.to = 1; plip(0, 420 + 60 * act.slot, 0.035); });
        play.at(1.15 + (act.slot + 2) * 0.03, () => { act.look.to = -1; });
        play.at(1.95 + (act.slot + 2) * 0.03, () => { act.look.to = 1; });
        play.at(2.75, () => { act.look.to = 0; });
        play.at(3.2, () => { act.lift.to = -0.5; });
        play.at(3.35, () => { act.up.to = 0; act.lift.to = 0; });
      });
      sounds.tone(520, { at: 1.15, to: 640, len: 0.16, level: 0.025 });
      sounds.tone(640, { at: 1.95, to: 520, len: 0.16, level: 0.025 });
      rustle(5, 3.2);
      // The one outside has missed it.
      play.at(3.75, () => { oddUp.to = 1; });
      play.at(4.35, () => { state.oddLook = 1; });
      play.at(4.95, () => { state.oddLook = -1; });
      sounds.tone(440, { at: 4.35, to: 587, len: 0.22, level: 0.03 });
      play.at(5.7, () => { state.oddLook = 0; oddUp.to = 0; });
      play.at(6.02, () => { plip(0, 260, 0.05); });
      play.go(0.9, () => {}, 5.7);
    };

    let near = 0;
    return {
      group: g,
      line: (ctx) => (ctx.cloister ? 'They heard the bell too' : ctx.waiting ? 'They are hiding. ' + ctx.waiting + ' is waiting' : ['Jelly babies. Do have one', 'Another would like a turn', 'It has gone very quiet in there'][state.count % 3]),
      click(part, ctx) {
        if (hidden.click(ctx)) return;
        if (play.busy) return;
        squash.push(1.8);
        sway.push(state.count % 2 ? -1.4 : 1.4);
        rustle(8);
        if (state.fear > 0.5) {
          // Frightened already: down, and up again one after another.
          babies.forEach((act, k) => { play.at(0.02, () => { act.lift.to = -0.75; }); play.at(0.9 + k * 0.17, () => { act.lift.to = 0; plip(0, 500 + k * 50, 0.025); }); });
          play.go(0.6, () => {}, 1.6);
          return;
        }
        const n = state.count % 3;
        const round = Math.floor(state.count / 3);
        state.count += 1;
        if (n === 0) bowOut(babies[[1, 0, 2, 3][round % 4]], ctx);
        if (n === 1) twirl(babies[[0, 2, 1, 4][round % 4]]);
        if (n === 2) peep();
      },
      frame(t, dt, ctx) {
        play.tick(t);
        hidden.frame(t, dt, ctx);
        const afraid = !!(ctx.cloister || ctx.waiting);
        if (afraid !== state.was && !play.busy) { state.was = afraid; babies.forEach((act) => { act.up.to = afraid ? 1 : 0; act.lift.to = 0; }); }
        state.fear += ((state.was ? 1 : 0) - state.fear) * (1 - Math.exp(-dt * 6));
        near += (((ctx.eye.length() < 1.6) ? 1 : 0) - near) * (1 - Math.exp(-dt * 3));
        const s = squash.tick(dt) * 0.055;
        bag.scale.set(1 + s * 0.6, 1 - s, 1 + s * 0.6);
        bag.rotation.z = sway.tick(dt) * 0.035;
        const shiver = state.was ? (ctx.cloister ? 1 : 0.35) : 0;
        const yaw = Math.atan2(ctx.eye.x, ctx.eye.z);
        babies.forEach((act, k) => {
          const [up, lift, look] = [act.up.tick(dt), act.lift.tick(dt), act.look.tick(dt)];
          if (act.acting) return;
          act.b.position.lerpVectors(act.home.p, act.row.p, up);
          act.b.position.y += up * (lift * 0.0125 + 0.0092 + 0.0012 * Math.sin(t * 1.1 + k * 1.7)) + 0.008 * bump(up) * (up < 1 ? 1 : 0);
          act.b.position.x += shiver * up * 0.00028 * Math.sin(t * 47 + k * 2);
          act.b.quaternion.copy(act.home.q).slerp(act.row.q, clamp(up));
          e.set(0, up * (look * 0.95 + state.fear * clamp(yaw, -0.9, 0.9) * 0.8), up * look * -0.12);
          act.b.quaternion.multiply(q.setFromEuler(e));
          act.pose.set(up * 0.12, 0, 0);
          fat(act.b, clamp(-act.lift.value * 0.05, -0.1, 0.3) * up);
          // Squeeze shoulder to shoulder in the narrow mouth.
          act.b.scale.x *= 1 - 0.32 * clamp(up);
          act.b.scale.z *= 1 - 0.24 * clamp(up);
        });
        const abroad = babies.find((act) => act.acting && act.b.position.z > 0.04);
        out.material.opacity = abroad ? 0.75 * clamp(1 - abroad.b.position.y / 0.05) : 0;
        if (abroad) out.position.set(abroad.b.position.x, 0.0014, abroad.b.position.z - 0.011);
        // The odd one sits up from lying, and looks for the others.
        const o = oddUp.tick(dt);
        const turned = (oddPose.z += (state.oddLook * 0.9 - oddPose.z) * (1 - Math.exp(-dt * 9)));
        odd.rotation.set(mix(lie[0], -0.08, o), mix(lie[1], 0.1, clamp(o)) + turned * 0.4, 0);
        odd.position.y = mix(loose[1], 0.0002, clamp(o));
        oddShade.position.x = mix(spillAt[0], loose[0], clamp(o));
        oddShade.position.z = mix(spillAt[1], loose[2], clamp(o));
        oddPose.x = 0.55 * bump(clamp(o)) + shiver * 0.05 * Math.sin(t * 40);
      },
    };
  },
};
