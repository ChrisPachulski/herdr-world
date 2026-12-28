// The Station Deck: a round hall (layout F of the storyboard, bowl.js has its numbers) with the
// ship podium in the middle of a polished plaza, the doors to the ship stores in the wall behind
// the plaza, and the hangar mouth in the far wall. The fleet stands round the plaza nose in, on
// the floor and on a terrace 7 m up; the terrace, its ramps and the markings that follow the
// machines' wedges move with the fleet, so they are built by dress() whenever fleet.js lays the
// fleet out again. Nothing in this file depends on live data. fleet.js stands the ships;
// wall.js draws the fleet wall; tow.js opens the doors and brings ships out through them.
import { THREE, std, basic, box, sign, glow, sun, text, fitFont, canvasTex } from '../storyboard/rig.js';
import { mirrored } from './droids/model.js';
import { mirrored as hullsMirrored } from './ships/hullglb.js';
import { piece, paint, finish, lamp } from './blender/models.js';
import { streakSet } from '../storyboard/looks/kit.js';
import { buildSpace } from './space.js';
import { buildStation } from './station.js';
import { buildChart } from './chart.js';
import { NEAR, HALL, CZ, HIGH, EYE, DOOR, DAIS, MOUTH, STREET, PLAZA, RISE, HALO, BAY, at, paintedOf } from './bowl.js';
import { buildBays, tintBays, GLASS_TOP } from './bays.js';
import { hallPaints } from './blender/hall/paints.js';
import { wear, palette } from '../storyboard/wear/wear.js';
import { roundedBox, smoothed } from '../storyboard/wear/round.js';

const GLASS = { dome: 0.12, eye: 15, bay: 6.5, ribs: 20 };   // the dome's rise as a share of its span, its open eye's radius, metres between the stores bridge's posts, ribs over the dome

export { NEAR, HALL, CZ, HIGH, EYE, DOOR, DAIS, MOUTH };
export const FACE = "'DIN Condensed', 'Avenir Next Condensed', 'Arial Narrow', sans-serif";
export const T = {
  family: FACE,
  droid: 'utility',
  hull: '#C9CFD8',
  trim: '#7CCBFF',
  dark: '#2A2E35',
  signBg: '#0B0D10',
  holo: '#7CCBFF',
  holoFill: 'rgba(20,70,120,0.5)',
  holoScan: 'rgba(124,203,255,0.13)',
  alert: '#FF5A36',
  alertInk: '#140905',
  alertWash: 'rgba(255,90,54,0.24)',
  amber: '#FFB627',
  visor: { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#5A6472' },
  wallBg: '#070A0F',
  wallScan: 'rgba(124,203,255,0.03)',
  wallInk: '#DCEBFF',
  wallSub: '#8FA6C0',
  line: '#7CCBFF',
  lineDim: '#4A5A70',
};
export const EMIT = 1.95;                           // the top of the podium's emitter column
// The fleet wall hangs over the stores door, facing the plaza: its middle, width and height.
export const WALL = { y: DOOR.h + 9.5, z: NEAR - 2, w: 34, h: 12 };  // its face's middle: the hall's wall curves away behind its ends
// The fleet board's ring over the podium (wall.js): the band's middle, its height and its lean.
export const SUN = new THREE.Vector3(-0.86, 0.35, -0.2).normalize();   // the far sun's direction: it lights the giant outside and the hangar within
export { BOARD } from './bowl.js';

const TAU = Math.PI * 2;
const HAZARD = '#E0B22A';

// The hall's own light to reflect: a dark room with the dome's hoops, its bright eye and the glow
// along the foot of the glass, prefiltered so a rough floor blurs it and a polished one shows it.
// Only the hall's surfaces take it; the ships keep the light they were judged under.
let SHINE = null;
function makeShine(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color('#04060B');
  const lit = (color, strength) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), side: THREE.BackSide });
  const hoop = (r, y, tube, color, strength) => {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, 64), lit(color, strength));
    mesh.rotation.x = Math.PI / 2;
    mesh.position.y = y;
    mesh.material.side = THREE.DoubleSide;
    room.add(mesh);
  };
  hoop(3, 9, 0.5, '#CFE6FF', 6);                    // the eye
  hoop(6, 8, 0.12, '#7CCBFF', 3);
  hoop(9, 6.5, 0.1, '#7CCBFF', 2.2);
  hoop(9.6, 0.6, 0.18, '#9FD8FF', 2.6);             // the glow along the foot of the glass
  hoop(9.6, 2.4, 0.05, '#5A6E88', 1.2);
  for (let i = 0; i < 16; i += 1) {                 // the dome's lamps between its ribs
    const a = (i / 16) * TAU;
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 1.6), lit('#FFF1DC', 5));
    lamp.position.set(Math.sin(a) * 7.5, 7.4, Math.cos(a) * 7.5);
    lamp.rotation.y = a;
    lamp.material.side = THREE.DoubleSide;
    room.add(lamp);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  room.traverse((child) => child.isMesh && (child.geometry.dispose(), child.material.dispose()));
  return target.texture;
}

// A seeded generator, so the plating's wear is the same on every machine and every load.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The hangar plating: 4 m tiles of four 2 m plates, each a slightly different steel, bevelled,
// bolted at the corners and scuffed along the way ships are towed; with a matching roughness
// map, so polish shows on the plates and the seams and scuffs stay dull. Returns the colour map;
// its roughness is map.userData.rough.
function plating() {
  const S = 512;
  const P = S / 2;
  const tones = ['#1A2029', '#1C232C', '#181E26', '#1D242E'];
  const draw = (g, rough) => {
    const rand = seeded(7);
    g.fillStyle = rough ? '#5A5A5A' : '#0C0F14';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i += 1) {
      const x = (i % 2) * P;
      const y = Math.floor(i / 2) * P;
      g.fillStyle = rough ? ['#4C4C4C', '#545454', '#484848', '#505050'][i] : tones[i];
      g.fillRect(x + 5, y + 5, P - 10, P - 10);
      if (!rough) {
        g.fillStyle = 'rgba(160,190,230,0.06)';   // the bevel's lit edge
        g.fillRect(x + 5, y + 5, P - 10, 3);
        g.fillRect(x + 5, y + 5, 3, P - 10);
        g.fillStyle = 'rgba(0,0,0,0.35)';         // and its shaded edge
        g.fillRect(x + 5, y + P - 8, P - 10, 3);
        g.fillRect(x + P - 8, y + 5, 3, P - 10);
      }
      for (const [bx, by] of [[16, 16], [P - 16, 16], [16, P - 16], [P - 16, P - 16]]) {
        g.fillStyle = rough ? '#8A8A8A' : '#0E1116';
        g.beginPath();
        g.arc(x + bx, y + by, 5, 0, TAU);
        g.fill();
        if (!rough) {
          g.fillStyle = 'rgba(170,200,235,0.12)';
          g.beginPath();
          g.arc(x + bx - 1, y + by - 1, 2.5, 0, TAU);
          g.fill();
        }
      }
      // An access hatch in one plate of each tile.
      if (i === 3) {
        g.strokeStyle = rough ? '#7A7A7A' : '#10141A';
        g.lineWidth = 3;
        g.strokeRect(x + P * 0.3, y + P * 0.3, P * 0.4, P * 0.4);
        g.fillStyle = rough ? '#7A7A7A' : 'rgba(124,203,255,0.10)';
        g.fillRect(x + P * 0.3 + 10, y + P * 0.5 - 2, P * 0.4 - 20, 4);
      }
    }
    // Scuffs: faint long streaks, rougher than the polish round them.
    for (let i = 0; i < 26; i += 1) {
      const x = rand() * S;
      const y = rand() * S;
      const long = 30 + rand() * 120;
      g.strokeStyle = rough ? `rgba(150,150,150,${0.25 + rand() * 0.3})` : `rgba(120,130,145,${0.025 + rand() * 0.04})`;
      g.lineWidth = 1 + rand() * 3;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (rand() - 0.5) * 18, y + long);
      g.stroke();
    }
  };
  const map = canvasTex(S, S, (g) => draw(g, false));
  const rough = canvasTex(S, S, (g) => draw(g, true));
  rough.colorSpace = THREE.NoColorSpace;
  for (const m of [map, rough]) {
    m.wrapS = THREE.RepeatWrapping;
    m.wrapT = THREE.RepeatWrapping;
  }
  map.userData.rough = rough;
  return map;
}

// A plated floor material, polished and taking the hall's light. Its geometry's uvs count the 4 m
// tiles (tiles); the drawn plating is one pair of maps, shared by every floor laid with it.
let PLATING = null;
function platedFloor(polish = 1) {
  PLATING ??= plating();
  return new THREE.MeshStandardMaterial({ map: PLATING, roughnessMap: PLATING.userData.rough, roughness: 0.62 / polish, metalness: 0.55, color: '#D4DCE8', envMap: SHINE, envMapIntensity: 0.9 });
}

// A flat geometry's uvs made to count 4 m tiles, where one of its own uvs' units is `w` x `h` metres.
function tiles(geometry, w = 1, h = 1) {
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (uv.getX(i) * w) / 4, (uv.getY(i) * h) / 4);
  return geometry;
}

// The plates the hangar's steel is made up of: 3 m long, a third of the terrace's height tall, each
// a slightly different steel, with a dark joint between them, a lit edge under it and a row of
// countersunk bolts along it. One tile is two plates by two.
const PLATE = { w: 3, h: RISE / 3 };
function plateJoints() {
  const S = 1024;
  const P = S / 2;
  const map = canvasTex(S, S, (g) => {
    ['#DDE1E6', '#D3D7DD', '#D7DBE1', '#E2E5EA'].forEach((tone, i) => {
      const x = (i % 2) * P;
      const y = Math.floor(i / 2) * P;
      g.fillStyle = tone;
      g.fillRect(x, y, P, P);
      g.fillStyle = '#FFFFFF';
      g.fillRect(x, y + 3, P, 2);
      g.fillRect(x + 3, y, 2, P);
      g.fillStyle = '#4A5058';
      g.fillRect(x, y, P, 3);
      g.fillRect(x, y + P - 3, P, 3);
      g.fillRect(x, y, 3, P);
      g.fillRect(x + P - 3, y, 3, P);
      g.fillStyle = '#8A9199';
      for (let k = 0; k < 6; k += 1) {
        for (const [bx, by] of [[(k + 0.5) * (P / 6), 18], [(k + 0.5) * (P / 6), P - 18]]) {
          g.beginPath();
          g.arc(x + bx, y + by, 4, 0, TAU);
          g.fill();
        }
      }
    });
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

// Uvs that count those tiles over a geometry of loose triangles, each face laid from the side it
// most nearly faces: in its own metres, so the joints run on across parts that share an origin.
function jointed(geometry) {
  const at = geometry.attributes.position;
  const uv = new Float32Array(at.count * 2);
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < at.count; i += 3) {
    a.fromBufferAttribute(at, i);
    b.fromBufferAttribute(at, i + 1).sub(a);
    c.fromBufferAttribute(at, i + 2).sub(a);
    b.cross(c);
    const [x, y, z] = [Math.abs(b.x), Math.abs(b.y), Math.abs(b.z)];
    for (let k = i; k < i + 3; k += 1) {
      const u = x > y && x > z ? at.getZ(k) : at.getX(k);
      const v = y >= x && y >= z ? at.getZ(k) : at.getY(k);
      uv[k * 2] = u / (PLATE.w * 2);
      uv[k * 2 + 1] = v / (PLATE.h * 2);
    }
  }
  return geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

// The same loose triangles seen from behind.
function turned(geometry) {
  const back = geometry.clone();
  for (const { array, itemSize: n } of Object.values(back.attributes)) {
    for (let i = 0; i < array.length; i += n * 3) for (let k = 0; k < n; k += 1) [array[i + n + k], array[i + n * 2 + k]] = [array[i + n * 2 + k], array[i + n + k]];
  }
  const normal = back.attributes.normal.array;
  for (let i = 0; i < normal.length; i += 1) normal[i] = -normal[i];
  return back;
}

// A box with its edges rounded to `r`, standing with its middle at x, y, z.
const slab = (w, h, d, x, y, z, r = 0.05, steps = 1) => roundedBox(w, h, d, r, steps).translate(x, y, z);

// The hangar's metal, worn (storyboard/wear/wear.js) under the hangar's own name: the bodies of the
// ramps, the terrace and the stores in scuffed steel plates, the floors in tread plate over the
// hall's plating, the kick strips, posts and framing brushed. Made once and kept however often the
// hall is laid out again, so no layout compiles them anew.
palette('hangar', {
  sky: new THREE.Color('#9DB6D8').multiplyScalar(0.12),
  ground: new THREE.Color('#5A6472').multiplyScalar(0.05),
  ahead: new THREE.Color('#000000'),
});
const HANGAR_WEAR = { ship: 'hangar', ahead: 0, chips: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C' };
const BRUSHED = { ...HANGAR_WEAR, scale: 1, grime: 0.4, relief: 0.15, spread: 0.2, set: 'metal', setScale: 0.6, setStrength: [1, 0.8, 1] };
// The wide floors take the tread plate lightly, so the drawn plates and the hall's reflection stay
// what is seen first; the ramps, walked up, take it in full.
const TREAD = { ...HANGAR_WEAR, scale: 0.5, grime: 0.45, relief: 0.1, spread: 0.3, set: 'plate', setScale: 1.6, setStrength: [1.3, 1.2, 1] };
const FLOOR = { ...TREAD, grime: 0.35, spread: 0.2, setStrength: [0.55, 0.22, 0.5] };
let METAL = null;
function metals() {
  if (METAL) return METAL;
  const brushed = (color, rough, metal, mirror, fill = 1) => wear(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap: SHINE, envMapIntensity: mirror }), { ...BRUSHED, fill });
  const crate = (color) => wear(std(color, { rough: 0.8, flat: false }), { ...HANGAR_WEAR, scale: 0.8, grime: 0.5, relief: 0.2, spread: 0.2, set: 'steel', setScale: 1.6, setStrength: [1.2, 0.8, 1] });
  const joints = plateJoints();
  const plates = (color, fill) => wear(new THREE.MeshStandardMaterial({ map: joints, color, roughness: 0.6, metalness: 0.45, envMap: SHINE, envMapIntensity: 0.6 }), { ...HANGAR_WEAR, scale: 0.5, grime: 0.35, relief: 0.2, spread: 0.3, fill, low: 0.45, under: 0.9, set: 'steel', setScale: 2.4, setStrength: [1.45, 1.4, 1.4] });
  METAL = {
    body: plates('#505C6C', 2),
    stores: plates('#2E3641', 1),                    // the stores' own walls: a dimmer room
    kick: brushed('#4C5866', 0.5, 0.45, 0.8, 2.5),
    post: brushed('#59616C', 0.5, 0.4, 0.6),
    frame: brushed('#333C48', 0.42, 0.7, 1.2),
    floor: wear(platedFloor(), FLOOR),
    terrace: wear(platedFloor(0.85), FLOOR),
    ramp: wear(platedFloor(0.9), TREAD),
    walk: wear(platedFloor(1.3), FLOOR),
    plaza: wear(new THREE.MeshStandardMaterial({ map: joints, color: '#222A35', roughness: 0.5, metalness: 0.6, envMap: SHINE, envMapIntensity: 1 }), { ...BRUSHED, scale: 0.5, grime: 0.25, setScale: 1.2, setStrength: [0.8, 0.5, 0.8] }),
    crates: ['#5A6270', '#4A515C'].map(crate),
    line: new THREE.MeshStandardMaterial({ color: '#2E4458', emissive: '#5E8FB8', emissiveIntensity: 1.25, roughness: 0.6, metalness: 0.4 }),   // the lit line low along the lane's sides
  };
  for (const material of Object.values(METAL).flat()) material.userData.keep = true;
  return METAL;
}

// A ramp's body: a solid wedge `run` long and `wide` either side of its middle, its long edges
// and its foot's corners rounded to `r`. It goes on a little under the floor and into the terrace,
// so it meets both on a flat face and not on a rounded one.
function rampBody(run, wide, r = 0.1) {
  const under = r + 0.02;
  const profile = new THREE.Shape();
  profile.moveTo((-under * run) / RISE, -under);
  profile.lineTo(run + under, -under);
  profile.lineTo(run + under, RISE - 0.01);
  profile.lineTo(run, RISE);
  profile.closePath();
  const solid = new THREE.ExtrudeGeometry(profile, { depth: (wide - r) * 2, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: -r, bevelSegments: 3 });
  solid.translate(0, 0, r - wide);
  return jointed(smoothed(solid));
}

// A shaft of light down through the dome's open eye onto the podium: the haze it lights, brightest
// high up and in its middle, fading out at its sides and before it reaches the floor.
function shaft(parent, rTop, rBottom, top, bottom, color) {
  const h = top - bottom;
  const geometry = new THREE.CylinderGeometry(rTop, rBottom, h, 64, 1, true);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: 0.11 } },
    vertexShader: `varying float vUp; varying vec3 vNormal; varying vec3 vView;
      void main() {
        vUp = uv.y;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vView = normalize(cameraPosition - world.xyz);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `uniform vec3 uColor; uniform float uStrength; varying float vUp; varying vec3 vNormal; varying vec3 vView;
      void main() {
        float face = abs(dot(normalize(vNormal), normalize(vView)));
        float body = pow(face, 1.6);
        float fall = smoothstep(0.0, 0.55, vUp) * (0.55 + 0.45 * vUp);
        gl_FragColor = vec4(uColor * uStrength * body * fall, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = bottom + h / 2;
  mesh.renderOrder = 3;
  parent.add(mesh);
  return mesh;
}

function stripes(repeat) {
  const map = canvasTex(256, 64, (g) => {
    g.fillStyle = '#C9A21B';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#15181D';
    for (let x = -64; x < 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 64);
      g.lineTo(x + 32, 64);
      g.lineTo(x + 96, 0);
      g.lineTo(x + 64, 0);
      g.closePath();
      g.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(repeat, 1);
  return map;
}

// Many of one mesh, drawn at once: `places` are [x, y, z, turn about y, scale x, y, z].
function many(parent, geometry, material, places, shadow = false) {
  const mesh = new THREE.InstancedMesh(geometry, material, places.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  places.forEach(([x, y, z, turn = 0, sx = 1, sy = 1, sz = 1], i) => {
    m.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new THREE.Vector3(sx, sy, sz));
    mesh.setMatrixAt(i, m);
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// A ring of light lying in the floor (or at height y), drawn as a thin torus.
function ring(parent, r, y, color, tube = 0.06, opacity = 1, from = 0, span = TAU) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, Math.max(24, Math.round(160 * span / TAU)), span), basic(color, { opacity: opacity < 1 ? opacity : undefined, fog: false }));
  mesh.rotation.set(-Math.PI / 2, 0, from - Math.PI / 2);
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

// A band of the floor between two radii and two bearings, tinted.
function band(parent, r0, r1, a0, a1, color, opacity, y = 0.03) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(r0, r1, Math.max(8, Math.round(96 * (a1 - a0) / TAU)), 1, a0 - Math.PI / 2, a1 - a0), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false, toneMapped: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  parent.add(mesh);
  return mesh;
}

// Lettering lying on the floor, read from the side `turn` faces.
function floorWords(parent, words, w, h, color, x, y, z, turn) {
  const mesh = sign(parent, w, h, (g, cw, ch) => {
    text(g, words, cw / 2, ch * 0.7, { font: fitFont(g, words, cw * 0.94, Math.round(ch * 0.62), FACE, 700, 6), color, align: 'center', track: '6px' });
  }, { x, y, z, ppm: 48, transparent: true, fog: false });
  mesh.rotation.set(-Math.PI / 2, 0, turn);
  mesh.material.depthWrite = false;
  return mesh;
}

export function buildDeck(scene, renderer = null) {
  if (renderer && !SHINE) SHINE = makeShine(renderer);
  mirrored(SHINE);                                  // the crew's droids show the hangar in their metal too
  hullsMirrored(SHINE);                             // and so do the hulls modelled in Blender
  scene.fog = new THREE.FogExp2('#0C1018', 0.0019);
  scene.add(new THREE.HemisphereLight('#C4D0E6', '#2A2F38', 1.45));
  const key = sun(scene, '#BFD6FF', 1.5, [SUN.x * 447, SUN.y * 447, CZ + SUN.z * 447], [0, 0, CZ], HALL + 6);   // from the sun seen outside
  key.shadow.camera.far = 800;
  // The hall's own light, high overhead and without shadows: it comes up while the sun is
  // down behind the hangar's floor or hidden by the giant, so the hall is never dark.
  const hall = new THREE.DirectionalLight('#C8D6EE', 0);
  hall.position.set(0, 400, CZ + 60);
  hall.target.position.set(0, 0, CZ);
  scene.add(hall, hall.target);
  const mouthZ = CZ - HALL;
  // Space beyond the glass (space.js): the galaxy, the stars, the sun and the ringed giant the
  // hangar goes round. The giant rises, crosses the glass ahead of the podium and sets, about
  // fourteen minutes from one rising to the next; `planetAt` is where it stands at its highest.
  // The key light is the sun's: space.js keeps it on the sun as the hangar turns.
  const sky = buildSpace(scene, renderer, { sun: SUN, planetAt: new THREE.Vector3(780, 520, CZ - 1520), from: new THREE.Vector3(0, 0, CZ), light: key, hall });
  // The station the hangar is part of (station.js), out behind the stores and off both flanks,
  // and the system chart over the stores' doorway (chart.js), both kept moving with the sky.
  const station = buildStation(scene);
  const chart = buildChart(scene, { x: 0, y: WALL.y + 1.5, z: NEAR - 0.5, sunAt: sky.sunAt, year: sky.year });
  const space = {
    chart: chart.object,
    tick(seconds, pixelRatio) {
      const clock = Date.now() / 1000;
      station.tick(clock);
      chart.tick(clock);
      return sky.tick(seconds, pixelRatio);
    },
  };
  const streaks = streakSet(scene);
  const shell = new THREE.Group();
  scene.add(shell);

  // Light over the whole room, and a lamp over each machine's wedge (moved by dress()).
  const fill = new THREE.PointLight('#CFE3FF', 2.4, HALL * 2.2, 0.55);
  fill.position.set(0, 30, CZ);
  scene.add(fill);
  const lamps = Array.from({ length: 5 }, () => {
    const lamp = new THREE.PointLight('#FFF1DC', 0, 95, 0);
    lamp.position.set(0, 30, CZ);
    scene.add(lamp);
    return lamp;
  });

  const stores = buildDoor(scene);
  const podium = buildPodium(scene);
  buildLane(scene, streaks);
  buildStoresBlock(shell);

  // What moves with the fleet: the terrace, its ramps, the wedges' tints, the tow paths.
  let dressed = null;
  let dressedFor = null;                            // the plan the terrace stands for
  let skin = null;
  let skinAt = null;
  function light(wedges) {
    wedges.forEach((wedge, i) => {
      if (lamps[i]) lamps[i].intensity = wedge.lit ? 1.5 : 0.2;
    });
    for (let i = wedges.length; i < lamps.length; i += 1) lamps[i].intensity = 0;
  }
  function dress(plan, wedges) {
    // The glass hall is built again only when the fleet needs it wider or lets it come in.
    if (skinAt === null || Math.abs(plan.wall - skinAt) > 0.01) {
      if (skin) {
        skin.traverse((child) => {
          if (!child.isMesh) return;
          child.geometry.dispose();
          for (const material of [].concat(child.material)) if (!material.userData.keep) material.dispose();
        });
        skin.removeFromParent();
      }
      skin = buildSkin(plan.wall);
      skinAt = plan.wall;
      scene.add(skin);
    }
    if (dressed) {
      dressed.traverse((child) => {
        if (child.isMesh) {
          child.geometry.dispose();
          for (const material of [].concat(child.material)) {
            if (material.userData.keep) continue;
            material.map?.dispose();
            material.roughnessMap?.dispose();
            material.dispose();
          }
        }
      });
      dressed.removeFromParent();
    }
    dressed = buildTerrace(plan, wedges);
    dressedFor = plan;
    scene.add(dressed);
    wedges.forEach((wedge, i) => {
      const lamp = lamps[i];
      if (!lamp) return;
      const [x, z] = at((wedge.arc[0] + wedge.arc[1]) / 2, (plan.r0 + plan.terrace.r0) / 2 + 6);
      lamp.position.set(x, 30, z);
    });
    light(wedges);
  }

  // The same layout with the machines' colours, names or states changed (a machine stops or starts
  // answering, a session starts or stops asking): only what shows a changed machine's state is
  // touched, each colour set on the material that stands, and only what has the state drawn into
  // it built again. What stands is then what dress(plan, wedges) would have built. Wedges not
  // matching the terrace's machine for machine, in its order, are dressed in full.
  function tint(wedges) {
    if (!dressed) return;
    const looks = dressed.userData.looks;
    const machines = [...looks.keys()];
    if (wedges.length !== machines.length || wedges.some((wedge, i) => wedge.machine !== machines[i])) {
      dress(dressedFor, wedges);
      return;
    }
    let changed = false;
    for (const wedge of wedges) if (retint(looks.get(wedge.machine), wedge)) changed = true;
    if (!changed) return;
    tintBays(dressed.userData.bays, wedges);
    light(wedges);
  }

  return { streaks, door: stores, podium, dress, tint, lamps, key, space };
}

// The hall's skin for a fleet that reaches to `wall`: the floor; a skirt under the terrace's
// outer edge; the glass wall from the terrace to the dome, open where the stores bridge meets it
// and where ships fly out (the mouth, round bearing pi); and the glass dome with ribs and an
// open eye over the podium. Space is seen through all of it. The ribs throw the key light's
// shadows across the floor.
function buildSkin(wall) {
  const g = new THREE.Group();
  const metal = metals();
  const floor = new THREE.Mesh(tiles(new THREE.CircleGeometry(wall + 0.5, 160), wall * 2, wall * 2), metal.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, CZ);
  floor.receiveShadow = true;
  g.add(floor);
  const framing = [];                               // the rails and the bridge's framing, joined into one mesh below
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(wall + 0.5, wall - 2, 9, 160, 1, true), std('#151A21', { rough: 0.7, metal: 0.4, side: THREE.DoubleSide }));
  skirt.position.set(0, -4.5, CZ);
  g.add(skirt);

  // The wall: glass from the terrace to the dome in wide bays, one slim post under each of the
  // dome's ribs and nothing across the glass, so space reads as all but open. A dark rail at
  // the glass's foot and head, a thin lit line round its top, and a strip of light up every
  // other post.
  const lane = Math.asin((STREET + 1.6) / wall);
  const mouth = Math.asin(Math.min(0.95, (MOUTH.half + 1) / wall));
  const runs = [[lane, Math.PI - mouth], [Math.PI + mouth, TAU - lane]];
  const glass = new THREE.MeshStandardMaterial({ color: '#8FB4E0', roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide, envMap: SHINE, envMapIntensity: 0.5 });
  const tall = HIGH - RISE;
  for (const [a0, a1] of runs) {
    const pane = new THREE.Mesh(new THREE.CylinderGeometry(wall, wall, tall, Math.max(8, Math.round(200 * (a1 - a0) / TAU)), 1, true, a0, a1 - a0), glass);
    pane.position.set(0, RISE + tall / 2, CZ);
    pane.renderOrder = 2;
    g.add(pane);
    for (const y of [RISE + 0.1, HIGH - 0.2]) {
      const rail = new THREE.TorusGeometry(wall, 0.12, 8, Math.max(24, Math.round((160 * (a1 - a0)) / TAU)), a1 - a0);
      framing.push(rail.rotateZ(a0 - Math.PI / 2).rotateX(-Math.PI / 2).translate(0, y, CZ));
    }
    ring(g, wall - 0.25, HIGH - 0.9, '#BFE0FF', 0.05, 1, a0, a1 - a0).position.z = CZ;
  }
  const inRuns = (a) => runs.some(([lo, hi]) => a > lo + 0.01 && a < hi - 0.01);
  const posts = [];
  const strips = [];
  for (let i = 0; i < GLASS.ribs; i += 1) {
    const a = ((i + 0.5) / GLASS.ribs) * TAU;
    if (!inRuns(a)) continue;
    const [x, z] = at(a, wall - 0.12);
    posts.push([x, RISE + tall / 2, z, a]);
    if (i % 2) continue;
    const [sx, sz] = at(a, wall - 0.3);
    strips.push([sx, RISE + tall / 2, sz, a]);
  }
  many(g, roundedBox(0.22, tall, 0.34, 0.04, 2), metal.frame, posts, true);
  many(g, new THREE.BoxGeometry(0.05, tall - 4, 0.04), basic('#9FD8FF', { opacity: 0.85, fog: false }), strips);

  // The openings' frames: lit edges up both sides of the mouth and of the bridge.
  for (const a of [Math.PI - mouth, Math.PI + mouth]) {
    const [x, z] = at(a, wall - 0.3);
    box(g, 0.5, tall, 0.5, basic('#9FD8FF', { fog: false }), x, RISE + tall / 2, z, false);
  }

  // The dome: a shallow cap of glass on ribs, open in the middle over the podium.
  const rise = wall * GLASS.dome;
  const sphere = (wall * wall + rise * rise) / (2 * rise);
  const base = HIGH + rise - sphere;
  const top = Math.asin(GLASS.eye / sphere);
  const edge = Math.asin(wall / sphere);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(sphere, 96, 24, 0, TAU, top, edge - top), glass);
  cap.position.set(0, base, CZ);
  cap.renderOrder = 2;
  g.add(cap);
  const curve = (a) => {
    const points = [];
    for (let i = 0; i <= 20; i += 1) {
      const th = top + ((edge - top) * i) / 20;
      const [x, z] = at(a, sphere * Math.sin(th));
      points.push(new THREE.Vector3(x, base + sphere * Math.cos(th), z));
    }
    return new THREE.CatmullRomCurve3(points);
  };
  // Slim ribs, all alike and nothing hung from them: the dome reads as one sheet of glass. The
  // lit rim round the open eye is the only line across it; the lit line at the glass's head
  // (above) is where the wall meets the dome.
  const ribs = new THREE.Mesh(joined(Array.from({ length: GLASS.ribs }, (_, i) => new THREE.TubeGeometry(curve(((i + 0.5) / GLASS.ribs) * TAU), 24, 0.2, 8))), metal.frame);
  ribs.castShadow = true;
  g.add(ribs);
  const rim = ring(g, sphere * Math.sin(top), base + sphere * Math.cos(top), '#BFE0FF', 0.3);
  rim.position.z = CZ;

  // The bridge to the stores: from the gap in the glass out to the doors, glazed both sides.
  const from = CZ + Math.sqrt(wall * wall - (STREET + 1.6) ** 2) - 1;
  const run = NEAR - from;
  if (run > 0.5) {
    const mid = from + run / 2;
    const walk = new THREE.Mesh(tiles(new THREE.PlaneGeometry(STREET * 2 + 3.2, run + 1), STREET * 2 + 3, run), metal.walk);
    walk.rotation.x = -Math.PI / 2;
    walk.position.set(0, 0, mid);
    walk.receiveShadow = true;
    g.add(walk);
    const high = DOOR.h + 1.2;
    for (const side of [-1, 1]) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(run, high), glass);
      pane.rotation.y = Math.PI / 2;
      pane.position.set(side * (STREET + 1.6), high / 2, mid);
      pane.renderOrder = 2;
      g.add(pane);
      for (let z = from; z <= NEAR + 0.01; z += Math.max(1, run / Math.max(1, Math.round(run / GLASS.bay)))) framing.push(slab(0.3, high, 0.45, side * (STREET + 1.6), high / 2, z, 0.04));
      framing.push(slab(0.5, 0.5, run, side * (STREET + 1.6), high, mid));
    }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(STREET * 2 + 3.2, run), glass);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, DOOR.h + 1.2, mid);
    g.add(roof);
    framing.push(slab(STREET * 2 + 3.6, 1.2, 0.8, 0, DOOR.h + 1.6, from, 0.08));
  }
  g.add(new THREE.Mesh(joined(framing), metal.frame));
  return g;
}

// The stores' own block out beyond the glass: its face (hall.glb's 'stores', world/blender/hall/
// stores.py: the portal round the doorway with its hazard bands, lamps and beacons, the
// buttresses at its corners and the field the system chart hangs on), as wide as the doorway and
// its jambs and as high as the fleet wall once stood over it; the block's sides and roof round
// the stores room; and a pocket beside each side for a leaf to slide into.
function buildStoresBlock(parent) {
  const face = WALL.y + WALL.h / 2 + 5;
  const wide = DOOR.w + 16;
  const back = DOOR.deep + 3;
  const shell = [];                                 // the block's plated sides, roof and pockets, joined into one mesh below
  const front = paint(piece('hall', 'stores'), hallPaints(SHINE, 9));
  front.position.set(0, 0, NEAR);
  front.traverse((child) => {
    child.receiveShadow = child.isMesh;
  });
  parent.add(front);
  const pocket = DOOR.w / 2 + 0.4 + DOOR.w / 2 + 0.6 - wide / 2;   // how far an open leaf reaches past the block's side
  for (const side of [-1, 1]) {
    shell.push(slab(pocket, DOOR.h + 1.6, 2.2, side * (wide / 2 + pocket / 2), (DOOR.h + 1.6) / 2, NEAR + 0.45, 0.08));
    shell.push(slab(1.2, face, back, side * (wide / 2 - 0.6), face / 2, NEAR + back / 2, 0.08));
    for (let y = 6; y < face - 2; y += 6) box(parent, 0.18, 0.18, back - 2, basic('#7FA6CF', { fog: false }), side * (wide / 2 + 0.05), y, NEAR + back / 2, false);
  }
  shell.push(slab(wide, 1.2, back, 0, face, NEAR + back / 2, 0.08));
  shell.push(slab(wide, face, 1.2, 0, face / 2, NEAR + back, 0.08));
  parent.add(new THREE.Mesh(jointed(joined(shell)), metals().body));
}

// The stores lane: from the plaza's rim to the doorway, edged in hazard stripes, its name on the
// floor, and a row of floor lights down its middle.
function buildLane(scene, streaks) {
  const from = CZ + PLAZA - 3;
  const to = NEAR - 2.3;                            // the doorway's steel threshold (stores.py) starts 2.2 m out
  const length = to - from;
  const map = stripes(Math.round(length / 2.4));
  const edge = new THREE.MeshStandardMaterial({ map, roughness: 0.7, color: '#9A9A9A' });
  for (const side of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(length, 0.7), edge);
    strip.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    strip.position.set(side * (STREET - 0.6), 0.025, (from + to) / 2);
    strip.receiveShadow = true;
    scene.add(strip);
  }
  const dots = [];
  for (let z = from + 8; z < to - 2; z += 7) dots.push([0, 0.03, z]);
  many(scene, new THREE.BoxGeometry(0.35, 0.03, 2.2), basic('#FFD27A', { fog: false }), dots);
  for (let z = from + 20; z < to - 10; z += 28) streaks.add(0, z, '#FFD27A', 16, 0.12, 2);
  floorWords(scene, 'SHIP STORES   ↓   PODIUM', 14, 1.6, HAZARD, 0, 0.04, CZ + PLAZA + 3, 0);
}

// Geometries joined into one: loose triangles of positions and normals, and uvs where all have them.
function joined(parts) {
  const names = ['position', 'normal', 'uv'].filter((name) => parts.every((part) => part.attributes[name]));
  const loose = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = loose[0].attributes[name].itemSize;
    const all = new Float32Array(loose.reduce((sum, part) => sum + part.attributes[name].array.length, 0));
    let next = 0;
    for (const part of loose) {
      all.set(part.attributes[name].array, next);
      next += part.attributes[name].array.length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(all, size));
  }
  for (const part of parts) part.dispose();
  return out;
}

// The ship podium: a polished plaza with rings of light and a dial round its rim, a three-step
// dais lit along its treads and risers, the emitter column with its lens where hologram.js
// projects the ship, its projector heads and their beams, its sign, and a spotlight and a faint
// shaft down onto the dais from the dome's eye.
// The dais and its column as Blender models them (hall.glb 'podium'), painted to stand in the
// plaza: polished plating and bright steel that mirror the hangar (the deck's SHINE), the lit
// paints in the hall's own blue.
function podiumModel() {
  const worn = (material, setStrength) => wear(material, { ...BRUSHED, grime: 0.3, setScale: 0.8, setStrength });
  const metal = (color, rough, metalness, mirror) => worn(finish(color, SHINE, { rough, metal: metalness, mirror }), [1, 0.6, 0.8]);
  const model = paint(piece('hall', 'podium'), {
    plate: metal('#29323F', 0.3, 0.6, 1.2),         // the risers' panels: dark and polished, as the plaza floor
    plate_light: worn(finish('#3A4350', SHINE, { rough: 0.35, metal: 0.55, mirror: 1.2, plain: true }), [1, 0.5, 0.8]),   // the treads: brushed and polished, as the plaza floor
    frame: metal('#2A313C', 0.45, 0.7, 1),          // the column's ribs and fins, the heads' barrels and yokes
    steel: metal('#AEB3BA', 0.25, 1, 1.3),          // the nosings, bezels, collar and latches
    dark: finish('#07090C', SHINE, { rough: 0.8, plain: true }),
    glass: finish('#03050A', SHINE, { rough: 0.05, mirror: 1.6, plain: true }),
    lamp: lamp(T.line),                             // the risers' step lights and the column's windows
    trim: lamp(T.holo),                             // the lines in the treads' channels and the collar's ring
  });
  model.traverse((child) => {
    if (child.isMesh) child.receiveShadow = true;
  });
  return model;
}

function buildPodium(scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, CZ);
  scene.add(g);
  // Laid in rings of plates 3.5 m deep, 24 to the round, their joints under the lit rings and rays.
  const round = new THREE.RingGeometry(0.01, PLAZA - 3, 144, 2);
  const uv = round.attributes.uv;
  const from = round.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ((i % 145) / 144) * 12, (PLAZA - 3 - Math.hypot(from.getX(i), from.getY(i))) / 7);
  const polish = new THREE.Mesh(round, metals().plaza);
  polish.rotation.x = -Math.PI / 2;
  polish.position.y = 0.02;
  polish.receiveShadow = true;
  g.add(polish);
  ring(g, PLAZA - 3, 0.04, T.holo, 0.09, 0.85);
  ring(g, 15.5, 0.04, T.holo, 0.04, 0.4);
  band(g, 13.2, 14.6, 0, TAU, '#8FB8E0', 0.07, 0.035);
  const ticks = [[], []];
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * TAU;
    const long = i % 6 === 0;
    const r = PLAZA - 3.9 - (long ? 0.45 : 0);
    ticks[long ? 0 : 1].push([Math.sin(a) * r, 0.045, Math.cos(a) * r, a]);
  }
  many(g, new THREE.BoxGeometry(0.12, 0.01, 1.6), basic(T.holo, { opacity: 0.8, fog: false }), ticks[0]);
  many(g, new THREE.BoxGeometry(0.12, 0.01, 0.7), basic(T.holo, { opacity: 0.4, fog: false }), ticks[1]);

  // The dais and its emitter column, modelled in Blender (world/blender/hall/podium.py): three
  // tiers of polished plating with steel nosings, lit trim set in their channels and lit step
  // lights in their risers, the column with its collar and lens well, and the projector heads on
  // the top tier. It shows the hangar in its metal as the plaza floor round it does.
  g.add(podiumModel());
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.05, 64), basic(T.holo, { opacity: 0.95, fog: false }));
  lens.position.y = EMIT + 0.02;                    // inside the collar's steel rim, over the well
  g.add(lens);
  for (const r of [1.4, 0.7]) ring(g, r, EMIT + 0.06, '#E8F6FF', 0.035, 0.9);
  const pool = new THREE.PointLight(T.holo, 30, 22, 1.6);
  pool.position.set(0, EMIT + 3, 0);
  g.add(pool);
  // Rays across the plaza from the dais to the dial.
  const rays = [];
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * TAU;
    rays.push([Math.sin(a) * 16.6, 0.03, Math.cos(a) * 16.6, a]);
  }
  many(g, new THREE.BoxGeometry(0.035, 0.005, 9), basic('#5C7EA6', { opacity: 0.45, fog: false }), rays);
  ring(g, 11.4, 0.04, T.holo, 0.035, 0.7);

  // The projector: the model's eight heads stand on a dark glass race let into the top step, each
  // throwing a beam from its lit lens up to the ship's underside, so the projection rises out of
  // light. The race glows from within, a glass band either side of it glows with it, and a low
  // light from it washes the dais's steps.
  const EMITTER_R = 4.5;                            // the race's radius, on the top step (podium.py EMITTER_R)
  const glass = new THREE.Mesh(new THREE.RingGeometry(EMITTER_R - 0.85, EMITTER_R + 0.85, 128), new THREE.MeshBasicMaterial({ color: T.holo, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  glass.rotation.x = -Math.PI / 2;
  glass.position.y = 0.912;
  g.add(glass);
  const core = new THREE.Mesh(new THREE.TorusGeometry(EMITTER_R, 0.06, 8, 160), basic('#DDF4FF', { fog: false }));
  core.rotation.x = Math.PI / 2;
  core.position.y = 0.9;                            // lying in the race's glass, under the heads' pedestals
  g.add(core);
  for (const [r, opacity] of [[EMITTER_R - 0.55, 0.75], [EMITTER_R + 0.55, 0.75]]) ring(g, r, 0.92, T.holo, 0.03, opacity);
  const beamMat = new THREE.MeshBasicMaterial({ color: T.holo, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  // Each head's barrel turns about a pivot over the race, tipped toward the middle as podium.py
  // tips it; its lens face is LENS along that axis.
  const PIVOT = 0.93;                               // the barrel's pivot height (podium.py cy)
  const LENS = 0.195;                               // from the pivot to just over the lens's steel bezel
  const tilt = Math.atan2(EMITTER_R - 1.4, EMIT + 2.6 - 0.95);
  const shafts = [];
  const faces = [];
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    const out = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const axis = new THREE.Vector3(0, Math.cos(tilt), 0).addScaledVector(out, -Math.sin(tilt));
    const head = out.clone().multiplyScalar(EMITTER_R).setY(PIVOT).addScaledVector(axis, LENS);
    const aim = new THREE.Vector3(Math.sin(a) * 1.4, EMIT + 2.6, Math.cos(a) * 1.4);
    const face = new THREE.CircleGeometry(0.2, 16);
    face.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis));
    face.translate(...head.toArray());
    faces.push(face);
    const length = head.distanceTo(aim);
    const shaft = new THREE.CylinderGeometry(0.55, 0.22, length, 16, 1, true);
    shaft.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.clone().sub(head).normalize()));
    shaft.translate(...head.clone().lerp(aim, 0.5).toArray());
    shafts.push(shaft);
  }
  g.add(new THREE.Mesh(joined(faces), basic('#F4FCFF', { fog: false })));   // the eight lit lenses, in one draw
  // The eight beams as one mesh: light that writes no depth, which the gallery's glass draws into
  // its reflection itself (mirror.js mirrorHolograms), in one draw.
  const beams = new THREE.Mesh(joined(shafts), beamMat);
  beams.renderOrder = 3;
  g.add(beams);
  const wash = new THREE.PointLight(T.holo, 14, 12, 1.8);
  wash.position.set(0, 1.5, 0);
  g.add(wash);
  // Its name lit into the plaza floor at the dais's foot, toward the stores door and the
  // arrival point, where nothing stands between the eye and the projection.
  floorWords(g, 'SHIP PODIUM  ·  NEW SPACE', 9, 0.9, T.holo, 0, 0.05, 12.9, 0);

  // Overhead, under the dome's open eye: a spotlight and a faint shaft down onto the dais.
  const spot = new THREE.SpotLight('#E8F2FF', 300, 60, 0.26, 0.9, 1.4);
  spot.position.set(0, HALO.y - 1, 0);
  spot.target.position.set(0, 0, 0);
  g.add(spot, spot.target);
  shaft(g, 12.5, 10.2, HALO.y - 1, 0.2, '#9CC8F0');
  return { group: g, lens, pool, spot, beams };
}

// What each of a machine's parts on the terrace shows, from its colour and state: the one place
// buildTerrace and tint read it, so a tinted terrace is the one dress would have built. A berth
// or ramp with no wedge is shown as an unlit one's.
function wedgeLook(wedge) {
  const lit = !!wedge?.lit;
  const tint = lit ? wedge.accent : '#6A6230';
  return {
    state: JSON.stringify([wedge?.accent, wedge?.name, lit, !!wedge?.hot]),
    pool: lit ? wedge.accent : '#8FA6C0',
    poolOpacity: lit ? 0.22 : 0.1,
    lip: lit ? wedge.accent : '#4A4F5A',
    ramp: lit ? wedge.accent : '#8FB8E0',
    band: wedge?.hot ? T.alert : tint,
    bandOpacity: lit ? 0.75 : 0.4,
    dash: tint,
  };
}

// The way up a ramp, lettered on the floor before its foot in the bay's colour.
function rampWords(parent, accent, x, z, turn) {
  const mark = floorWords(parent, '↑  TERRACE', 4.4, 0.85, accent, x, 0.04, z, turn);
  mark.material.opacity = 0.9;
  return mark;
}

// A machine's parts on the terrace shown for "wedge": colours and opacities set on the materials
// that stand; the lettering, whose colour is drawn into it, built again in its place, the old one
// disposed. Nothing is touched when the machine's state is what the parts already show. Gives
// whether anything was.
function retint(parts, wedge) {
  const look = wedgeLook(wedge);
  if (look.state === parts.state) return false;
  parts.state = look.state;
  // Each material set is marked changed, so what keeps copies by its version (gather.js) lays it anew.
  const set = (material, color, opacity = material.opacity) => {
    material.color.set(color);
    material.opacity = opacity;
    material.needsUpdate = true;
  };
  for (const material of parts.pools) set(material, look.pool, look.poolOpacity);
  for (const material of parts.lips) set(material, look.lip);
  for (const material of parts.bands) set(material, look.band, look.bandOpacity);
  for (const material of parts.dashes) set(material, look.dash);
  for (const ramp of parts.ramps) {
    for (const material of ramp.lit) set(material, look.ramp);
    if (ramp.accent === look.ramp) continue;
    ramp.accent = look.ramp;
    const old = ramp.words;
    const parent = old.parent;
    const next = rampWords(parent, look.ramp, ...ramp.at);
    parent.children.splice(parent.children.indexOf(next), 1);
    parent.children.splice(parent.children.indexOf(old), 1, next);   // in the old one's place in the tree
    old.parent = null;
    old.geometry.dispose();
    old.material.map?.dispose();
    old.material.dispose();
    ramp.words = next;
  }
  return true;
}

// The terrace round the hall, 7 m up, from just in front of the terrace tier to the wall: its
// top, its face toward the plaza lit along its lip in each machine's colour, a rail along the lip,
// the lane cut through it to the stores door with its sides, a ramp up in each gap between
// machines, a tint in each machine's colour on the floor of its wedge, and a tow path from the
// podium's ring out to each wedge with the machine's name. `wedges` are the plan's wedges with
// each machine's `accent`, `name` and whether it is `lit`.
function buildTerrace(plan, wedges) {
  const g = new THREE.Group();
  // Each machine's parts whose look is its colour or state, for tint (retint).
  const looks = new Map(wedges.map((wedge) => [wedge.machine, { state: wedgeLook(wedge).state, pools: [], lips: [], bands: [], dashes: [], ramps: [] }]));
  g.userData.looks = looks;
  const r0 = plan.terrace.r0;
  const r1 = plan.terrace.r1 + 0.5;                 // to the foot of the glass
  const a0 = Math.asin(STREET / r0);
  const metal = metals();
  // The top, as a shape: inner arc, out along the lane's side, outer arc back, in along the other.
  const shape = new THREE.Shape();
  const pt = (x, z) => [x, -(z - CZ)];
  const steps = 160;
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((TAU - 2 * a0) * i) / steps;
    const [x, z] = at(a, r0);
    if (i === 0) shape.moveTo(...pt(x, z));
    else shape.lineTo(...pt(x, z));
  }
  const b1 = Math.asin(STREET / r1);
  for (let i = 0; i <= steps; i += 1) {
    const a = TAU - b1 - ((TAU - 2 * b1) * i) / steps;
    const [x, z] = at(a, r1);
    shape.lineTo(...pt(x, z));
  }
  shape.closePath();
  const deck = new THREE.Mesh(tiles(new THREE.ShapeGeometry(shape)), metal.terrace);   // a shape's uvs are its metres
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, RISE, CZ);
  deck.receiveShadow = true;
  g.add(deck);
  // The face over the crew gallery's glass (bays.js builds the glass, its doors and the gallery
  // behind it): a band of steel plates from the glass's head to the terrace's edge, with one lit
  // line along its foot, and its back toward the gallery.
  const over = RISE - GLASS_TOP;
  const face = new THREE.CylinderGeometry(r0, r0, over, 240, 1, true, a0, TAU - 2 * a0).toNonIndexed();
  face.translate(0, GLASS_TOP + over / 2, 0);
  const faceUv = face.attributes.uv;
  const plates = Math.round((r0 * (TAU - 2 * a0)) / PLATE.w);
  for (let i = 0; i < faceUv.count; i += 1) faceUv.setXY(i, (faceUv.getX(i) * plates) / 2, face.attributes.position.getY(i) / (PLATE.h * 2));
  face.translate(0, 0, CZ);
  const steel = [face, turned(face)];               // with the lane's sides, joined into one mesh below
  ring(g, r0 - 0.06, GLASS_TOP + 0.12, '#9FD8FF', 0.03, 0.9, a0, TAU - 2 * a0).position.z = CZ;
  g.userData.bays = buildBays(plan, wedges, { shine: SHINE });
  g.add(g.userData.bays);
  // The lane's sides, where the terrace is cut through: the same ops rooms looking onto the lane.
  const lengthOut = Math.sqrt(r1 * r1 - STREET * STREET) - Math.sqrt(r0 * r0 - STREET * STREET);
  // Beyond the crew gallery the wall is solid to the terrace; over the gallery's end door it is a
  // band over the glass (bays.js).
  const z0 = Math.sqrt(r0 * r0 - STREET * STREET);
  const zg = Math.sqrt((r0 + BAY.d) ** 2 - STREET * STREET);
  const z1 = Math.sqrt(r1 * r1 - STREET * STREET);
  for (const side of [-1, 1]) {
    // The wall goes on a little under the floor, so it meets it on a flat face and not a rounded one.
    steel.push(jointed(slab(0.6, RISE + 0.1, z1 - zg, side * (STREET + 0.3), RISE / 2 - 0.05, CZ + (zg + z1) / 2)));
    steel.push(jointed(slab(0.6, RISE - GLASS_TOP, zg - z0, side * (STREET + 0.3), (RISE + GLASS_TOP) / 2, CZ + (z0 + zg) / 2)));
    box(g, 0.01, 0.041, z1 - zg - 0.1, metal.line, side * (STREET + 0.002), 0.39, CZ + (zg + z1) / 2, false);
    box(g, 0.14, 0.14, lengthOut, basic(HAZARD, { fog: false }), side * (STREET + 0.1), RISE + 0.07, CZ + (z0 + z1) / 2, false);
  }
  const sides = new THREE.Mesh(joined(steel), metal.body);
  sides.receiveShadow = true;
  g.add(sides);
  // A pool of light on the floor under each ship, in its machine's colour: every berth reads as
  // lit, as a hangar's would under its own lamps.
  const pool = canvasTex(128, 128, (c) => {
    const fade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, 'rgba(255,255,255,1)');
    fade.addColorStop(0.55, 'rgba(255,255,255,0.45)');
    fade.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, 128, 128);
  });
  for (const berth of plan.berths ?? []) {
    const wedge = wedges.find((item) => item.machine === berth.machine);
    const f = berth.foot;
    const cx = (f.minX + f.maxX) / 2;
    const cz = (f.minZ + f.maxZ) / 2;
    const px = berth.x + cx * Math.cos(berth.yaw) + cz * Math.sin(berth.yaw);
    const pz = berth.z - cx * Math.sin(berth.yaw) + cz * Math.cos(berth.yaw);
    // On the terrace the pool stops short of its edge, so none hangs out over the drop.
    const room = berth.tier ? Math.hypot(px, pz - CZ) - r0 - 0.3 : Infinity;
    const r = Math.min(room, Math.max(f.maxX - f.minX, f.maxZ - f.minZ) * 0.62 + 1.5);
    if (r < 1) continue;
    const look = wedgeLook(wedge);
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: pool, color: look.pool, transparent: true, opacity: look.poolOpacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    looks.get(berth.machine)?.pools.push(disc.material);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(px, berth.y + 0.045, pz);
    disc.renderOrder = 1;
    g.add(disc);
  }
  // Each berth's box painted on its floor: a fine line round the hull's footprint with a margin,
  // so every ship reads as parked in its own marked bay.
  const paint = basic('#C9A227', { opacity: 0.32, fog: false });
  for (const berth of plan.berths ?? []) {
    const rect = paintedOf(berth);
    const mark = new THREE.Group();
    mark.position.set(rect.at[0], berth.y + 0.032, rect.at[1]);
    mark.rotation.y = rect.turn;
    const [hx, hz] = rect.half;
    for (const s of [-1, 1]) {
      box(mark, 0.07, 0.01, hz * 2, paint, s * hx, 0, 0, false);
      box(mark, hx * 2, 0.01, 0.07, paint, 0, 0, s * hz, false);
    }
    mark.renderOrder = 1;
    g.add(mark);
  }
  // The lip: lit in each machine's colour along its wedge, neutral between, and a rail behind it.
  ring(g, r0 + 0.08, RISE + 0.06, '#5C6C80', 0.09, 1, a0, TAU - 2 * a0).position.z = CZ;
  for (const wedge of wedges) {
    const lip = ring(g, r0 + 0.08, RISE + 0.07, wedgeLook(wedge).lip, 0.12, 1, wedge.arc[0], wedge.arc[1] - wedge.arc[0]);
    lip.position.z = CZ;
    looks.get(wedge.machine).lips.push(lip.material);
  }
  const posts = [];
  const gaps = plan.ramps.map((ramp) => [ramp.phi - (ramp.half + 0.6) / r0, ramp.phi + (ramp.half + 0.6) / r0]);
  for (let a = a0 + 0.02; a < TAU - a0; a += 2.2 / r0) {
    if (gaps.some(([lo, hi]) => a > lo && a < hi)) continue;
    const [x, z] = at(a, r0 + 0.35);
    posts.push([x, RISE + 0.55, z]);
  }
  many(g, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12), metal.post, posts);
  const rail = basic('#7CCBFF', { opacity: 0.55, fog: false });
  let start = a0 + 0.02;
  for (const [lo, hi] of [...gaps].sort((a, b) => a[0] - b[0])) {
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(r0 + 0.35, 0.04, 4, 64, lo - start), rail);
    mesh.rotation.set(-Math.PI / 2, 0, start - Math.PI / 2);
    mesh.position.set(0, RISE + 1.1, CZ);
    g.add(mesh);
    start = hi;
  }
  const last = new THREE.Mesh(new THREE.TorusGeometry(r0 + 0.35, 0.04, 4, 64, TAU - a0 - 0.02 - start), rail);
  last.rotation.set(-Math.PI / 2, 0, start - Math.PI / 2);
  last.position.set(0, RISE + 1.1, CZ);
  g.add(last);
  // The grand ramps: one up the middle of each bay, from the plaza to the terrace's edge. A
  // plated deck between two low glass rails, each capped with a line lit in the bay's colour,
  // a few lit chevrons laid flat on it pointing up, and a lit threshold where it meets the
  // terrace.
  const railGlass = new THREE.MeshStandardMaterial({ color: '#9FC4EA', roughness: 0.06, metalness: 0.8, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMap: SHINE, envMapIntensity: 0.8 });
  // A chevron lying flat, its point up the ramp (+x): one joined piece, not two bars.
  const arrow = new THREE.Shape();
  [[-0.35, -1.2], [0.45, 0], [-0.35, 1.2], [-0.7, 1.2], [0.1, 0], [-0.7, -1.2]].forEach(([x, y], i) => (i ? arrow.lineTo(x, y) : arrow.moveTo(x, y)));
  arrow.closePath();
  const arrowShape = new THREE.ShapeGeometry(arrow);
  arrowShape.rotateX(-Math.PI / 2);
  for (const ramp of plan.ramps) {
    const wedge = wedges.find((item) => item.machine === ramp.machine);
    const accent = wedgeLook(wedge).ramp;
    const parts = { lit: [], accent, words: null, at: null };
    looks.get(ramp.machine)?.ramps.push(parts);
    const run = ramp.to - ramp.from;
    const half = ramp.half;
    const slope = Math.atan2(RISE, run);
    const long = Math.hypot(run, RISE);
    const holder = new THREE.Group();
    const [fx, fz] = at(ramp.phi, ramp.from);
    holder.position.set(fx, 0, fz);
    holder.rotation.y = ramp.phi - Math.PI / 2;      // x runs out along the bearing, up the ramp
    // The body: a solid wedge as wide as the parapets' outsides.
    const solid = new THREE.Mesh(rampBody(run, half + 0.45), metal.body);
    solid.castShadow = true;
    solid.receiveShadow = true;
    holder.add(solid);
    // The deck: plated, laid along the slope just over the body.
    const deck = new THREE.Mesh(tiles(new THREE.PlaneGeometry(long, half * 2), long, half * 2), metal.ramp);
    deck.rotation.set(-Math.PI / 2, 0, 0);
    const tilt = new THREE.Group();
    tilt.position.set(run / 2, RISE / 2 + 0.015, 0);
    tilt.rotation.z = slope;
    tilt.add(deck);
    deck.receiveShadow = true;
    holder.add(tilt);
    // The rails: a low pane of glass either side along the slope, on a dark kick strip, its top
    // edge lit in the bay's colour.
    const capMat = basic(accent, { opacity: 0.95, fog: false });
    parts.lit.push(capMat);
    tilt.add(new THREE.Mesh(joined([-1, 1].map((side) => slab(long, 0.14, 0.2, 0, 0.07, side * (half + 0.2), 0.035, 2))), metal.kick));
    for (const side of [-1, 1]) {
      const pane = box(tilt, long, 0.95, 0.03, railGlass, 0, 0.62, side * (half + 0.2), false);
      pane.renderOrder = 2;
      box(tilt, long, 0.045, 0.07, capMat, 0, 1.11, side * (half + 0.2), false);
    }
    // Chevrons up the deck, pointing the way up: a few, lit, flush with it. The tilted frame's
    // origin is the deck's middle, so they are laid from its foot (-long / 2) to short of its top.
    const lit = basic(accent, { opacity: 0.75, fog: false });
    parts.lit.push(lit);
    for (let s = 3.4; s < long - 2; s += 6.4) {
      const mark = new THREE.Mesh(arrowShape, lit);
      mark.name = 'ramp-chevron';
      mark.position.set(s - long / 2, 0.02, 0);
      mark.renderOrder = 1;
      tilt.add(mark);
    }
    // The threshold at the top, lit, and the landing plate it meets.
    parts.lit.push(box(holder, 0.25, 0.03, half * 2, basic(accent, { fog: false }), run - 0.15, RISE + 0.03, 0, false).material);
    g.add(holder);
    // The floor before its foot: the way up. The bay's name stands upright over its wedge (fleet.js).
    const [mx, mz] = at(ramp.phi, ramp.from - 2);
    parts.at = [mx, mz, ramp.phi + Math.PI];
    parts.words = rampWords(g, accent, ...parts.at);
  }
  // Each machine's wedge: a lit line at the plaza's edge, and a tow path from the podium's ring to
  // it. Its name stands upright over the wedge (fleet.js), not on the floor.
  for (const wedge of wedges) {
    const look = wedgeLook(wedge);
    const parts = looks.get(wedge.machine);
    const line = band(g, plan.r0 - 1.2, plan.r0 - 0.7, wedge.arc[0], wedge.arc[1], look.band, look.bandOpacity, 0.035);
    line.position.z = CZ;
    parts.bands.push(line.material);
    const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
    const nameR = Math.max(19.6, (17.5 + plan.r0 - 2.4) / 2);   // where its tow path ends: past the ring of stores ships' names, short of the berths
    const dashes = [];
    for (const off of [-1.4, 1.4]) {
      for (let r = 15; r < nameR - 1.2; r += 1.4) {
        const [x, z] = at(mid, r);
        dashes.push([x + Math.cos(mid) * off, 0.04, z - Math.sin(mid) * off, mid]);
      }
    }
    const dash = many(g, new THREE.BoxGeometry(0.16, 0.01, 0.7), basic(look.dash, { opacity: 0.8, fog: false }), dashes);
    dash.renderOrder = 1;
    parts.dashes.push(dash.material);
  }
  return g;
}

// The doors to the ship stores, and the stores behind them: two leaves (hall.glb's 'door_left'
// and 'door_right', modelled where they stand shut) that slide apart into the pockets beside the
// stores' face, the sign on the portal's lintel, and the glows of its two amber beacons, which
// flash while the leaves move. `drive(open)` takes 0 (shut) to 1 (open). Ships no space holds
// wait in the stores. `shine` is the deck's reflection map, for the lifters (tow.js).
function buildDoor(scene) {
  const { w, h, deep } = DOOR;
  const LINTEL = NEAR - 2.25;                       // just proud of the lintel's front (stores.py)
  sign(scene, 15, 2, (g, cw, ch) => {
    g.fillStyle = T.signBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = HAZARD;
    g.fillRect(0, ch - ch * 0.08, cw, ch * 0.08);
    text(g, 'SHIP STORES', cw / 2, ch * 0.72, { font: fitFont(g, 'SHIP STORES', cw * 0.86, Math.round(ch * 0.62), FACE, 700, 10), color: '#EAF2FF', align: 'center', track: '10px' });
  }, { x: 0, y: h + 2.4, z: LINTEL, rx: 0, ry: Math.PI, ppm: 40, fog: false });

  // The leaves, each at the stores' frame; only the slide is the page's.
  const paints = hallPaints(SHINE, 9);
  const leaves = [-1, 1].map((sx) => {
    const leaf = paint(piece('hall', sx < 0 ? 'door_left' : 'door_right'), paints);
    leaf.position.set(0, 0, NEAR);
    leaf.traverse((child) => {
      child.castShadow = child.isMesh;
    });
    scene.add(leaf);
    return { leaf, sx };
  });
  const lamps = [-1, 1].map((sx) => glow(scene, '#FFB627', 5, sx * 15.2, h + 1.6, NEAR - 3.1, 0));   // in front of the beacons' lenses

  // The stores: a dim room as wide as the doorway, where the spare ships wait.
  const room = new THREE.Group();
  const metal = metals();
  const crates = [[], []];                          // the stacks' two colours, each joined into one mesh below
  const floor = new THREE.Mesh(tiles(new THREE.PlaneGeometry(w + 6, deep), w + 6, deep), metal.terrace);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.005, NEAR + 1 + deep / 2);
  room.add(floor);
  const walls = [slab(w + 6, 1, deep, 0, h + 1.5, NEAR + 1 + deep / 2), slab(w + 6, h + 2, 1, 0, (h + 2) / 2, NEAR + 1.5 + deep)];
  for (const sx of [-1, 1]) {
    walls.push(slab(1, h + 2, deep, sx * (w / 2 + 3.5), (h + 2) / 2, NEAR + 1 + deep / 2));
    for (let at = NEAR + 6; at < NEAR + deep; at += 7) {
      box(room, 0.2, 0.4, 3, basic('#9FB6D0', { fog: false }), sx * (w / 2 + 2.9), h - 1, at, false);
      for (let k = 0; k < 3; k += 1) crates[k % 2].push(slab(1.6, 1.6, 1.6, sx * (w / 2 + 1.6), 0.8 + k * 1.6, at + 2.4, 0.06));
    }
  }
  room.add(new THREE.Mesh(jointed(joined(walls)), metal.stores));
  crates.forEach((boxes, k) => {
    const stack = new THREE.Mesh(joined(boxes), metal.crates[k]);
    stack.castShadow = true;
    stack.receiveShadow = true;
    room.add(stack);
  });
  for (let at = NEAR + 4; at < NEAR + deep; at += 4) box(room, 0.3, 0.02, 2, std('#E0B020', { rough: 0.6 }), 0, 0.012, at, false);
  const inside = new THREE.PointLight('#AFC8E8', 0.9, 60, 0);
  inside.position.set(0, h - 2, NEAR + deep / 2);
  room.add(inside);
  scene.add(room);

  let open = 0;
  return {
    shine: SHINE,
    get open() {
      return open;
    },
    // Moves the leaves toward `target` (0 shut, 1 open) at their own pace. `seconds` drives the lamps.
    drive(target, dt, seconds) {
      const before = open;
      open = Math.min(1, Math.max(0, open + Math.sign(target - open) * Math.min(Math.abs(target - open), dt / 2.2)));
      const k = open * open * (3 - 2 * open);
      for (const { leaf, sx } of leaves) leaf.position.x = sx * k * (w / 2 + 0.4);
      const moving = open !== before;
      for (const lamp of lamps) lamp.material.opacity = moving || (open > 0 && open < 1) ? 0.5 + 0.5 * Math.sin(seconds * 9) : open > 0 ? 0.25 : 0;
      return moving;
    },
  };
}
