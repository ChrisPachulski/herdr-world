// 3D glasses, cardboard, one eye red and one eye cyan, left on the jump seat. Unfolded and put on,
// they show the Void stuff: specks in red and blue clinging to whatever has crossed the Void, which on
// this ship is a good deal, and thickest to the small things nobody has found yet.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { BENCH } from '../plan.js';
import { MM, clamp, hash, join, paper } from './kit.js';

const TOUCHED = [[0, 1.2, 0, 1.25], [0, 1.7, 0, 1.9], [0, 0.95, 6.2, 0.9]];  // the console and the doors: they have been through it more than once
const MOST = 10;                                    // things it shows at once
const EACH = 170;                                   // specks to a thing

// The card's outline: a brow, two square eyes with round corners, a nose cut out under.
function frame() {
  const s = new THREE.Shape();
  s.moveTo(-71, 20).lineTo(71, 20).quadraticCurveTo(75, 20, 75, 16).lineTo(75, -14).quadraticCurveTo(75, -21, 68, -21).lineTo(19, -21).quadraticCurveTo(12, -21, 10, -13).quadraticCurveTo(6, -2, 0, -2).quadraticCurveTo(-6, -2, -10, -13).quadraticCurveTo(-12, -21, -19, -21).lineTo(-68, -21).quadraticCurveTo(-75, -21, -75, -14).lineTo(-75, 16).quadraticCurveTo(-75, 20, -71, 20);
  for (const x of [-40, 40]) {
    const eye = new THREE.Path();
    eye.moveTo(x - 24, 13).lineTo(x + 24, 13).quadraticCurveTo(x + 27, 13, x + 27, 10).lineTo(x + 27, -11).quadraticCurveTo(x + 27, -15, x + 23, -15).lineTo(x - 23, -15).quadraticCurveTo(x - 27, -15, x - 27, -11).lineTo(x - 27, 10).quadraticCurveTo(x - 27, 13, x - 24, 13);
    s.holes.push(eye);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 1, curveSegments: 6 }).scale(MM, MM, MM);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i += 1) g.attributes.uv.setXY(i, at.getX(i) / (152 * MM) + 0.5, at.getY(i) / (44 * MM) + 0.5);
  return g;
}
function arm() {
  const s = new THREE.Shape();
  s.moveTo(0, 6).lineTo(88, 5).quadraticCurveTo(112, 4, 122, -14).quadraticCurveTo(124, -19, 118, -20).quadraticCurveTo(106, -10, 88, -6).lineTo(0, -8).closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 1, curveSegments: 6 }).scale(MM, MM, MM).rotateY(Math.PI / 2);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i += 1) g.attributes.uv.setXY(i, 0.1 + at.getZ(i) * -6, at.getY(i) * 20 + 0.5);
  return g;
}

function make(f) {
  const o = f.own;
  const print = canvasTex(1024, 296, (pen, w, h) => {
    paper(pen, w, h, { ink: '#F2ECDD', age: 0.7, seed: 9 });
    // Fairground lettering along the brow, printed twice, a little apart, as it should be.
    pen.textAlign = 'center';
    pen.font = '800 34px "Futura", "Avenir Next Condensed", "Arial Narrow", sans-serif';
    for (const [ink, dx] of [['rgba(214,40,40,0.8)', -3], ['rgba(20,150,190,0.8)', 3]]) {
      pen.fillStyle = ink;
      pen.fillText('SEE  IT  COMING', w / 2 + dx, 50);
      for (const x of [w * 0.035, w * 0.965]) for (let k = 0; k < 6; k += 1) { pen.beginPath(); pen.arc(x + dx, 60 + k * 38, 6 - k * 0.6, 0, 7); pen.fill(); }
    }
    pen.strokeStyle = 'rgba(90,70,50,0.35)';
    pen.lineWidth = 2;
    pen.beginPath();
    pen.moveTo(w * 0.72, 0);
    pen.quadraticCurveTo(w * 0.7, h * 0.4, w * 0.76, h);
    pen.stroke();
  });
  const card = f.finish({ map: print, rough: 0.8, worn: 0.5, dirt: '#8A6A48', soft: 0.4 });
  o.specs = new THREE.Group();
  o.specs.rotation.order = 'YXZ';
  f.body.add(o.specs);
  f.put(frame(), card, [0, 0, 0], [0, 0, 0], o.specs);
  const film = (ink) => f.finish({ glass: true, ink, alpha: 0.72, rough: 0.24, worn: 0.3, side: THREE.DoubleSide });
  // The film is not flat: it cockles, and catches the light.
  const cockled = () => {
    const g = new THREE.PlaneGeometry(56 * MM, 30 * MM, 14, 8);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i += 1) at.setZ(i, 0.2 * MM * Math.sin(at.getX(i) * 260 + at.getY(i) * 140) + 0.12 * MM * Math.sin(at.getY(i) * 420));
    g.computeVertexNormals();
    return g;
  };
  f.put(cockled(), film('#FF2A2E'), [-40 * MM, -1 * MM, 0.35 * MM], [0, 0, 0], o.specs);
  f.put(cockled(), film('#18C8F0'), [40 * MM, -1 * MM, 0.35 * MM], [0, 0, 0.02], o.specs);
  o.arms = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * 75 * MM, 7 * MM, -0.9 * MM);   // the arms fold behind the film, clear of it
    o.specs.add(hinge);
    f.put(arm(), card, [0, 0, 0], [0, 0, 0], hinge);
    return hinge;
  });
  o.lens = f.warm(lenses());
  o.cloud = f.warm(specks());
  o.wide = 0;
  o.on = 0;
  spread(f, 0);
}
// Folded and on their back on the cushion (0), or open (1).
function spread(f, k) {
  const o = f.own;
  o.wide = k;
  o.specs.position.set(0, (4 + 18 * k * (f.held || f.k > 0 ? 1 : 0)) * MM, 0);
  o.specs.rotation.set(-Math.PI / 2, 0, 0);
  o.arms[0].rotation.y = -(1 - k) * (Math.PI / 2 - 0.03);
  o.arms[1].rotation.y = (1 - k) * (Math.PI / 2 - 0.09);
}

///////////////
// On
///////////////

// What is seen through them: the card's dark edge out of focus all round, one side red, the other cyan.
function lenses() {
  const material = new THREE.ShaderMaterial({
    name: 'tardis-find-lenses',
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, -0.999, 1.0); }',
    fragmentShader: 'uniform float uOn; varying vec2 vAt; void main() { vec2 p = vAt; float s = smoothstep(-0.35, 0.35, p.x); vec3 film = mix(vec3(1.0, 0.56, 0.52), vec3(0.5, 0.9, 1.0), s); vec2 q = vec2(abs(p.x) - 0.5, p.y); float eye = length(max(abs(q) - vec2(0.42, 0.62), 0.0)); float nose = smoothstep(0.1, 0.0, abs(p.x)) * smoothstep(-0.1, -0.9, p.y); float card = clamp(smoothstep(0.02, 0.34, eye) + nose * 0.7, 0.0, 1.0); gl_FragColor = vec4(mix(vec3(1.0), film * (1.0 - 0.93 * card), uOn), 1.0); }',
    uniforms: { uOn: { value: 0 } },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.MultiplyBlending, premultipliedAlpha: true,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2000;
  mesh.raycast = () => {};
  return mesh;
}
// The specks: a cloud about each thing in uAt ([x, y, z, how wide]), each speck a red one and a
// cyan one a little apart, which is what makes them stand out from the room.
function specks() {
  const count = MOST * EACH;
  const seed = new Float32Array(count * 4);
  const which = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    for (let k = 0; k < 4; k += 1) seed[i * 4 + k] = hash(i * 3.7 + k * 11.3);
    which[i] = i % MOST;
  }
  const group = new THREE.Group();
  for (const [ink, shift] of [['#FF2A30', -1], ['#22D8FF', 1]]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('which', new THREE.BufferAttribute(which, 1));
    const m = new THREE.ShaderMaterial({
      name: 'tardis-find-void',
      vertexShader: `uniform vec4 uAt[${MOST}]; uniform float uTime, uShift, uHigh; attribute vec4 seed; attribute float which; varying float vLit;
// The same dark card the lenses draw, for the specks are drawn over the films, in their own two colours.
float card(vec2 p) { vec2 q = vec2(abs(p.x) - 0.5, p.y); float eye = length(max(abs(q) - vec2(0.42, 0.62), 0.0)); return clamp(smoothstep(0.02, 0.34, eye) + smoothstep(0.1, 0.0, abs(p.x)) * smoothstep(-0.1, -0.9, p.y) * 0.7, 0.0, 1.0); }
void main() {
  vec4 at = uAt[int(which + 0.5)];
  float t = uTime * (0.1 + 0.25 * seed.w) + seed.x * 40.0;
  vec3 d = vec3(sin(t * 1.3 + seed.y * 6.3), sin(t * 0.9 + seed.z * 6.3), cos(t * 1.1 + seed.x * 6.3)) * (0.35 + 0.65 * seed.y);
  vec4 p = viewMatrix * vec4(at.xyz + d * at.w, 1.0);
  p.x += uShift * (0.004 + 0.0045 * max(0.3, -p.z));
  gl_Position = projectionMatrix * p;
  vLit = at.w > 0.0 ? (0.6 + 0.4 * sin(t * 7.0)) * (1.0 - card(gl_Position.xy / max(gl_Position.w, 0.001))) : 0.0;
  gl_PointSize = clamp((0.009 + 0.024 * seed.z * seed.z) * uHigh * projectionMatrix[1][1] / max(0.1, -p.z) * 0.5, 3.0, 44.0);
}`,
      fragmentShader: `uniform vec3 uInk; uniform float uOn; varying float vLit;
void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float g = exp(-r * r * 3.0) * smoothstep(1.0, 0.75, r); gl_FragColor = vec4(uInk * g * vLit * uOn * 2.4, 0.0); }`,
      uniforms: { uAt: { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, -99, 0, 0)) }, uTime: { value: 0 }, uShift: { value: shift }, uHigh: { value: 900 }, uInk: { value: new THREE.Color(ink) }, uOn: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    });
    const points = new THREE.Points(g, m);
    points.frustumCulled = false;
    points.renderOrder = 2010;
    points.raycast = () => {};
    points.onBeforeRender = (renderer) => { m.uniforms.uHigh.value = renderer.domElement?.height ?? 900; };
    group.add(points);
  }
  return group;
}

function putOn(f) {
  const o = f.own;
  f.scene.add(o.lens, o.cloud);
  f.say('on');
  o.specs.visible = false;
  f.run('on', 0.45, (p) => { o.on = p; });
  f.wear({ back: () => takeOff(f) });
}
function takeOff(f) {
  const o = f.own;
  f.unwear();
  f.say('off');
  const from = o.on;
  spread(f, 0);
  o.specs.visible = true;
  f.run('on', 0.3, (p) => { o.on = from * (1 - p); }, { then: () => { o.lens?.removeFromParent(); o.cloud?.removeFromParent(); } });
}

const at = new THREE.Vector3();
function every(f) {
  const o = f.own;
  if (!o.lens?.parent) return;
  o.lens.material.uniforms.uOn.value = o.on;
  // The console and the doors when they are in sight, and the nearest finds in sight, those still to be found first.
  const list = [];
  if (f.room.group.visible) for (const [x, y, z, r] of TOUCHED) list.push([x, y, z, r, 1.5]);
  const { feet } = f.drive;
  for (const other of f.all.by.values()) {
    if (other === f || !other.room.group.visible || !other.placed) continue;
    other.root.getWorldPosition(at);
    const far = feet ? Math.hypot(at.x - feet.x, at.y - feet.y, at.z - feet.z) : 0;
    if (far < 14) list.push([at.x, at.y + 0.05, at.z, f.has(other.id) ? 0.09 : 0.2, (f.has(other.id) ? 10 : 0) + far * 0.1]);
  }
  list.sort((p, q) => p[4] - q[4]);
  for (const points of o.cloud.children) {
    const u = points.material.uniforms;
    u.uTime.value = f.t % 1000;
    u.uOn.value = o.on;
    u.uAt.value.forEach((v, i) => (list[i] ? v.set(...list[i].slice(0, 4)) : v.set(0, -99, 0, 0)));
  }
}

const seat = Math.atan2(-BENCH[0], -BENCH[1]);
const across = 0.42, out = 0.06;
export default {
  id: 'glasses',
  name: '3D glasses',
  room: 'console',
  place: { at: [BENCH[0] + Math.cos(seat) * across + Math.sin(seat) * out, 0.95, BENCH[1] - Math.sin(seat) * across + Math.cos(seat) * out], turn: seat + 0.35 },
  line: (f) => (f.worn ? 'Take them off' : !f.held ? '3D glasses. For seeing the Void stuff' : f.own.wide > 0.5 ? 'Put them on. Esc takes them off' : 'Cardboard, one eye each colour'),
  reach: [0.17, 0.05, 0.08],
  hold: { at: [0, 0.01, 0], size: 0.17, face: [Math.PI / 2 - 0.12, 0, 0] },
  make,
  work(f) {
    const o = f.own;
    if (o.wide < 0.5) {
      f.say('unfold');
      f.spring('wide', 1, (v) => spread(f, clamp(v, 0, 1.06)), { stiff: 150, damp: 12, from: 0 });
      return;
    }
    putOn(f);
  },
  left(f) {
    const from = f.own.wide;
    f.forget('wide');
    f.springs.delete('wide');
    f.run('wide', 0.4, (p) => spread(f, from * (1 - p)));
  },
  every,
  sound: {
    unfold: (s) => s.noise({ band: 1900, to: 3000, q: 1.2, for: 0.1, loud: 0.4 }).noise({ at: 0.16, band: 1700, to: 2800, q: 1.2, for: 0.1, loud: 0.35 }),
    on: (s) => { s.noise({ band: 1500, q: 1, for: 0.12, loud: 0.3 }); s.tone({ pitch: 196, to: 392, for: 1.6, loud: 0.16, rise: 0.4, warble: [7, 6], pan: -0.7 }).tone({ pitch: 207, to: 415, for: 1.6, loud: 0.16, rise: 0.4, warble: [6, 6], pan: 0.7 }); },
    off: (s) => s.noise({ band: 2400, to: 1200, q: 1, for: 0.14, loud: 0.3 }).tone({ pitch: 392, to: 180, for: 0.5, loud: 0.12 }),
  },
  sketch(pen, x, y, s, h) {
    for (const k of [-1, 1]) {
      h.box(x + k * s * 0.21 - s * 0.16, y - s * 0.1, s * 0.32, s * 0.2);
      h.line([x + k * s * 0.37, y - s * 0.08], [x + k * s * 0.46, y + s * 0.06]);
    }
    h.shade(x - s * 0.37, y - s * 0.1, s * 0.32, s * 0.2, 4);
    h.curve([[x - s * 0.05, y + s * 0.02], [x, y - s * 0.04], [x + s * 0.05, y + s * 0.02]]);
    for (let k = 0; k < 14; k += 1) h.dot(x + (hash(k * 3) - 0.5) * s, y - s * 0.16 - hash(k * 5) * s * 0.18, s * 0.007);
  },
};
