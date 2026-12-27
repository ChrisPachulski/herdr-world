// A small creature of pure fat, white and smooth, that has got into the wardrobe and is pleased to be
// there. It breathes, blinks and turns to whoever looks. First click: it squeaks and waves. Second: it
// wobbles, strains and, plop, there are two, both surprised. Third: a third; they march round in a ring
// saluting, then the small ones hop back into the first, which gulps.
import { THREE, mat, lathe, sheet, put, group, shade, clockwork, spring, sounds, clamp, mix, ease, bump, out, TAU } from './craft.js';

// Round the corners of a squat, almost square trunk. The front of the same
// cross-section carries the smile and eyes, even where it curves into the brow.
const PROFILE = [[0, 0.028], [0.027, 0.028], [0.038, 0.030], [0.043, 0.037], [0.044, 0.050], [0.042, 0.074], [0.040, 0.092], [0.036, 0.102], [0.028, 0.109], [0.015, 0.112], [0, 0.113]];
const DEEP = 0.73;
const POWER = 3.25;
const curve = new THREE.SplineCurve(PROFILE.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(30);
function front(x, y) {
  const i = curve.findIndex((p) => p.y >= y);
  const [a, b] = [curve[i - 1], curve[i]];
  const r = mix(a.x, b.x, (y - a.y) / (b.y - a.y));
  return DEEP * (r ** POWER - Math.abs(x) ** POWER) ** (1 / POWER);
}
function trunk() {
  return sheet(40, curve.length - 1, (u, v) => {
    const p = curve[Math.round(v * (curve.length - 1))];
    const [x, z] = [Math.sin(u * TAU), Math.cos(u * TAU)];
    const r = p.x / (Math.abs(x) ** POWER + Math.abs(z) ** POWER) ** (1 / POWER);
    return [r * x, p.y, DEEP * r * z];
  }, undefined, true);
}
// Fat with a lamp behind it: warm where the skin turns away from the eye.
function lard() {
  const m = mat('#CFD2DE', { rough: 0.45, shine: 0.31 });
  // Blushing cheeks, a crease under the chins and a navel, all soft, so they are in the skin and not on it.
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying vec3 vFat;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFat = position;');
    shader.fragmentShader = `varying vec3 vFat;\n${shader.fragmentShader}`.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float ahead = smoothstep( 0.012, 0.022, vFat.z );
      float cheek = exp( - dot( vec2( abs( vFat.x ) - 0.0185, vFat.y - 0.0755 ), vec2( abs( vFat.x ) - 0.0185, vFat.y - 0.0755 ) ) / 0.000022 );
      float fold = ( vFat.y - 0.0555 - 9.0 * vFat.x * vFat.x ) / 0.0011;
      float crease = exp( - fold * fold ) * ( 1.0 - smoothstep( 0.012, 0.024, abs( vFat.x ) ) );
      float navel = exp( - dot( vFat.xy - vec2( 0.0, 0.045 ), vFat.xy - vec2( 0.0, 0.045 ) ) / 0.0000035 );
      diffuseColor.rgb *= 1.0 - ahead * ( cheek * vec3( 0.0, 0.42, 0.4 ) + crease * vec3( 0.12, 0.34, 0.4 ) + navel * vec3( 0.3, 0.6, 0.65 ) );
      // Contact shade where each leg disappears into the belly.
      float joint = smoothstep( 0.002, 0.021, vFat.y ) * ( 1.0 - smoothstep( 0.021, 0.038, vFat.y ) );
      diffuseColor.rgb *= 1.0 - 0.46 * joint;
      float thin = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
      totalEmissiveRadiance += vec3( 0.04, 0.025, 0.02 ) + vec3( 0.19, 0.12, 0.10 ) * pow( thin, 1.8 );`);
  };
  m.customProgramCacheKey = () => 'find-lard';
  return m;
}
const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export default {
  id: 'fatling',
  line: 'A little fat, and very pleased about it',
  build() {
    const all = new THREE.Group();
    const play = clockwork();
    const [skin, dark, ivory, pink] = [lard(), mat('#17100E', { rough: 0.12, shine: 1.6 }), mat('#FFFDF4', { rough: 0.2 }), mat('#5A1F22', { rough: 0.35 })];
    const body = trunk();
    const arm = lathe([[0, -0.036], [0.004, -0.033], [0.009, -0.024], [0.012, -0.011], [0.011, 0], [0.007, 0.006], [0, 0.008]], 16, 3);
    const foot = lathe([[0, -0.009], [0.008, -0.009], [0.0127, -0.005], [0.012, 0.006], [0.0138, 0.022], [0.010, 0.028], [0, 0.03]], 20, 2).scale(1, 1, 1.18);
    const dot = new THREE.SphereGeometry(0.0032, 14, 10).scale(1, 1.2, 0.55);
    const glint = new THREE.SphereGeometry(0.0008, 8, 6);
    const smile = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 11 }, (_, k) => {
      const x = mix(-0.0095, 0.0095, k / 10);
      const y = 0.0705 + 42 * x * x;
      return new THREE.Vector3(x, y, front(x, y));
    })), 18, 0.0012, 6);
    const tooth = new THREE.CapsuleGeometry(0.0016, 0.0016, 4, 10).scale(1, 1, 0.7);
    const oh = new THREE.SphereGeometry(0.0036, 14, 10).scale(1, 1.25, 0.4);

    const one = (size, x) => {
      const root = group(all, [x, 0, 0]);
      const under = shade(root, 0.034, 0.03, 0.55);
      const soft = group(root);
      put(soft, body, skin);
      const feet = [-1, 1].map((s) => put(soft, foot, skin, [s * 0.019, 0.009, 0.011], [0, s * 0.25, 0]));
      const arms = [-1, 1].map((s) => { const g = group(soft, [s * 0.039, 0.077, 0.005]); put(g, arm, skin); return g; });
      const eyes = [-1, 1].map((s) => {
        const g = group(soft, [s * 0.0092, 0.0855, front(0.0092, 0.0855)], [-0.08, s * 0.06, 0]);
        put(g, dot, dark);
        put(g, glint, ivory, [-0.0009, 0.0014, 0.0015]);
        return g;
      });
      const grin = group(soft);
      put(grin, smile, pink);
      put(grin, tooth, ivory, [0.0032, 0.0694, front(0.0032, 0.0694) + 0.0003]);
      const gasp = put(soft, oh, pink, [0, 0.071, front(0, 0.071)], [-0.15, 0, 0]);
      return { root, soft, feet, arms, eyes, grin, gasp, under, size, x, z: 0, tx: x, tz: 0, yaw: 0, face: null, hop: 0, grown: 0, up: [0, 0], wave: 0, salute: 0, shock: 0, step: 0, squash: spring(0, 17, 0.2), seed: size * 9 };
    };
    const crowd = [one(1, 0), one(0.72, 0), one(0.56, 0)];
    crowd[0].grown = 1;
    let count = 1;
    let rounds = 0;

    const squeak = (f, at = 0, level = 0.05) => {
      sounds.tone(f, { at, to: f * 1.6, len: 0.13, level, vib: [26, f * 0.03] });
      sounds.tone(f * 1.5, { at: at + 0.12, to: f * 1.1, len: 0.12, level: level * 0.7 });
    };
    const greet = (f, both, wait = 0) => play.go(1.7, (p) => { f.wave = clamp(p * 7) * clamp((1 - p) * 5); f.both = both; f.hop = 0.012 * bump(clamp(p * 4)) + 0.007 * bump(clamp(p * 4 - 1.2)); }, wait);
    // The first strains and another comes out of its side, to stand at x, z.
    const plop = (baby, x, z, shift) => {
      const first = crowd[0];
      play.go(1.1, (p) => { first.strain = p < 1 ? ease(p) : 0; });
      sounds.tone(210, { to: 520, len: 1.05, level: 0.035, wave: 'triangle', vib: [15, 22], attack: 0.3 });
      play.at(1.1, () => {
        first.squash.push(-5);
        first.tx = shift;
        baby.x = first.x; baby.z = 0; baby.tx = x; baby.tz = z;
        baby.squash.push(6);
        sounds.tone(720, { to: 150, len: 0.12, level: 0.12 });
        sounds.air(700, { to: 240, len: 0.1, level: 0.05 });
        squeak(1500 / baby.size ** 0.5, 0.3);
        squeak(980, 0.5);
      });
      play.go(0.5, (p) => { baby.grown = out(p); baby.hop = 0.035 * bump(p); }, 1.1);
      for (const f of [first, baby]) play.go(1.1, (p) => { f.shock = p < 0.8 ? 1 : 0; }, 1.2);
    };
    const parade = (wait) => {
      const [R, laps, long] = [0.062, 1.5, 5.4];
      play.go(long, (p) => {
        crowd.forEach((f, k) => {
          const a = -Math.PI / 2 + k * (TAU / 3) + ease(p) * laps * TAU;
          f.tx = p < 1 ? Math.sin(a) * R : f.x;
          f.tz = p < 1 ? Math.cos(a) * R : f.z;
          f.face = p < 1 ? Math.atan2(Math.cos(a), -Math.sin(a)) : null;
          f.salute = clamp(p * 8) * clamp((1 - p) * 8);
          f.step = p < 1 ? p * long * 7 + k * 0.4 : 0;
        });
      }, wait);
      for (let k = 0; k < 18; k += 1) sounds.tone([880, 880, 1175, 988][k % 4], { at: wait + 0.2 + k * 0.28, to: [980, 940, 1320, 900][k % 4], len: 0.09, level: 0.03 });
      play.at(wait + long, () => { crowd[0].tx = 0; crowd[0].tz = 0; });
      [2, 1].forEach((k, n) => {
        const baby = crowd[k];
        const at = wait + long + 0.6 + n * 0.95;
        // Up over the head first, then down into the crown.
        play.at(at, () => squeak(1700 - n * 300));
        play.at(at + 0.16, () => { baby.tx = 0; baby.tz = 0; });
        play.go(0.8, (p) => { baby.hop = 0.125 * out(clamp(p * 2.2)); baby.grown = 1 - ease(clamp(p * 2.2 - 1.2)); }, at);
        play.at(at + 0.66, () => { crowd[0].squash.push(-6); sounds.tone(300, { to: 120, len: 0.16, level: 0.1 }); sounds.tone(180, { at: 0.13, to: 330, len: 0.09, level: 0.06 }); });
        play.go(0.5, (p) => { crowd[0].shock = p < 0.7 ? 1 : 0; }, at + 0.45);
      });
      greet(crowd[0], true, wait + long + 2.7);
      play.at(wait + long + 2.8, () => squeak(900));
    };

    return {
      group: all,
      line: () => ['A little fat, and very pleased about it', 'It is waving. Do be careful with seconds', 'Two of them. It says you started it'][count === 1 ? Math.min(1, rounds) : 2],
      click() {
        if (play.busy) return;
        rounds += 1;
        const step = (rounds - 1) % 3;
        if (step === 0) {
          crowd[0].squash.push(-3.5);
          greet(crowd[0], rounds > 3);
          squeak(1050);
          squeak(1250, 0.42);
        } else if (step === 1) {
          count = 2;
          plop(crowd[1], 0.052, 0.014, -0.044);
          greet(crowd[0], false, 2.35);
          greet(crowd[1], true, 2.5);
        } else {
          plop(crowd[2], 0.004, 0.064, -0.044);
          parade(2.5);
          play.at(10.6, () => { count = 1; });
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const d = Math.min(dt, 0.1);
        const eye = ctx?.eye;
        crowd.forEach((f, k) => {
          f.root.visible = f.grown > 0.01;
          if (!f.root.visible) return;
          const follow = 1 - Math.exp(-d * 9);
          f.x += (f.tx - f.x) * follow;
          f.z += (f.tz - f.z) * follow;
          const wish = f.face ?? (eye ? clamp(Math.atan2(eye.x - f.x, eye.z - f.z), -1.3, 1.3) : 0);
          f.yaw += turnTo(f.yaw, wish) * (1 - Math.exp(-d * 7));
          const strain = f.strain ?? 0;
          const march = f.step ? Math.abs(Math.sin(f.step)) : 0;
          f.root.position.set(f.x, 0, f.z);
          f.root.rotation.y = f.yaw;
          f.root.scale.setScalar(Math.max(0.01, f.size * f.grown));
          const s = clamp(f.squash.tick(d) + 0.016 * Math.sin(t * 2.3 + f.seed) - strain * 0.2 + strain * 0.05 * Math.sin(t * 47), -0.35, 0.35);
          f.soft.scale.set(1 - s * 0.55 + strain * 0.06, 1 + s, 1 - s * 0.55);
          f.soft.position.y = f.hop / f.size + march * 0.006;
          f.soft.rotation.z = strain * 0.1 * Math.sin(t * 31) + (f.step ? 0.1 * Math.sin(f.step) : 0.02 * Math.sin(t * 1.1 + f.seed)) + f.wave * 0.07 * Math.sin(t * 9);
          f.soft.rotation.x = eye && !f.step ? -0.1 * clamp((eye.y - 0.1) * 2) : 0;
          f.under.material.opacity = 0.55 * clamp(1 - f.hop * 14);
          f.feet.forEach((g, n) => { g.position.y = 0.009 + (f.step ? 0.007 * Math.max(0, Math.sin(f.step) * (n ? 1 : -1)) : 0); });
          f.arms.forEach((g, n) => {
            const side = n ? 1 : -1;
            const waving = n || f.both ? f.wave : 0;
            let a = 0.86 + 0.05 * Math.sin(t * 2.3 + f.seed) + strain * 0.5;
            a = mix(a, 2.3 + 0.42 * Math.sin(t * 15 + n), waving);
            a = mix(a, 1.75, f.shock);
            a = mix(a, n ? 2.75 : 0.6 + 0.3 * Math.sin(f.step), f.salute);
            f.up[n] += (a - f.up[n]) * (1 - Math.exp(-d * 22));
            g.rotation.z = side * f.up[n];
          });
          // A blink every few seconds, each in its own time; tight shut when it strains.
          const beat = (t * 0.29 + f.seed * 0.37) % 1;
          const lid = Math.max(beat > 0.955 ? bump((beat - 0.955) / 0.045) : 0, clamp(strain * 3));
          for (const g of f.eyes) g.scale.set(1 + f.shock * 0.3 + lid * 0.25, (1 + f.shock * 0.3) * (1 - 0.78 * lid), 1);
          f.gasp.visible = f.shock > 0.5;
          f.grin.visible = !f.gasp.visible;
          // The smile is pressed flat while it strains.
          f.grin.scale.set(1 + 0.12 * strain, 1 - 0.75 * strain, 1);
          f.grin.position.y = 0.0715 * 0.75 * strain;
        });
      },
    };
  },
};
