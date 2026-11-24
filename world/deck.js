// The Station Deck: a round hall (layout F of the storyboard, bowl.js has its numbers) with the
// ship podium in the middle of a polished plaza, the doors to the ship stores in the wall behind
// the plaza, and the hangar mouth in the far wall. The fleet stands round the plaza nose in, on
// the floor and on a terrace 7 m up; the terrace, its ramps and the markings that follow the
// machines' wedges move with the fleet, so they are built by dress() whenever fleet.js lays the
// fleet out again. Nothing in this file depends on live data. fleet.js stands the ships;
// wall.js draws the fleet wall; tow.js opens the doors and brings ships out through them.
import { THREE, std, basic, box, cyl, sign, glow, sun, text, fitFont, canvasTex } from '../storyboard/rig.js';
import { stars, streakSet } from '../storyboard/looks/kit.js';
import { NEAR, HALL, CZ, HIGH, EYE, DOOR, DAIS, MOUTH, STREET, PLAZA, RISE, HALO, at } from './bowl.js';

const GLASS = { dome: 0.2, eye: 15, bay: 6.5, ribs: 40 };  // the dome's rise as a share of its span, its open eye's radius, metres between mullions, ribs over the dome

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

// A plated floor material over `w` x `h` metres of 4 m tiles, polished and taking the hall's light.
function platedFloor(w, h, polish = 1) {
  const map = plating();
  map.repeat.set(w / 4, h / 4);
  map.userData.rough.repeat.copy(map.repeat);
  return new THREE.MeshStandardMaterial({ map, roughnessMap: map.userData.rough, roughness: 0.62 / polish, metalness: 0.55, color: '#D4DCE8', envMap: SHINE, envMapIntensity: 0.9 });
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

function planetTexture(g, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const r = w * 0.47;
  g.save();
  g.beginPath();
  g.arc(cx, cy, r, 0, 7);
  g.clip();
  g.fillStyle = '#2C5C9A';
  g.fillRect(0, 0, w, h);
  const bands = ['#3F78B8', '#DCE8F4', '#2A5590', '#8FB4DA', '#1F4478', '#C9DAEC', '#35669F', '#17365F'];
  bands.forEach((color, i) => {
    g.fillStyle = color;
    g.globalAlpha = 0.75;
    g.beginPath();
    g.ellipse(cx + ((i * 97) % 200) - 100, cy - r + (i + 0.5) * ((2 * r) / bands.length), r * 1.2, r * 0.07 + (i % 3) * 6, -0.12, 0, 7);
    g.fill();
  });
  g.globalAlpha = 1;
  const shade = g.createLinearGradient(cx - r * 0.7, cy - r * 0.7, cx + r, cy + r);
  shade.addColorStop(0.2, 'rgba(2,4,10,0)');
  shade.addColorStop(0.85, 'rgba(2,4,10,0.95)');
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  g.restore();
  g.strokeStyle = 'rgba(150,205,255,0.55)';
  g.lineWidth = w * 0.008;
  g.beginPath();
  g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 1.85);
  g.stroke();
}

export function buildDeck(scene, renderer = null) {
  if (renderer && !SHINE) SHINE = makeShine(renderer);
  scene.background = new THREE.Color('#02040A');
  scene.fog = new THREE.FogExp2('#0C1018', 0.0019);
  scene.add(new THREE.HemisphereLight('#C4D0E6', '#2A2F38', 1.45));
  const key = sun(scene, '#BFD6FF', 1.5, [60, 140, CZ - 420], [0, 0, CZ], HALL + 6);
  key.shadow.camera.far = 800;
  stars(scene, 1500, 2500);
  const mouthZ = CZ - HALL;
  // The planet beyond, off to one side of the mouth, so the podium's projection stands against dark space.
  sign(scene, 520, 520, planetTexture, { x: 420, y: 190, z: mouthZ - 1250, ppm: 1.4, transparent: true, fog: false });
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
  let skin = null;
  let skinAt = null;
  function dress(plan, wedges) {
    // The glass hall is built again only when the fleet needs it wider or lets it come in.
    if (skinAt === null || Math.abs(plan.wall - skinAt) > 0.01) {
      if (skin) {
        skin.traverse((child) => {
          if (!child.isMesh) return;
          child.geometry.dispose();
          for (const material of [].concat(child.material)) material.dispose();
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
    scene.add(dressed);
    wedges.forEach((wedge, i) => {
      const lamp = lamps[i];
      if (!lamp) return;
      const [x, z] = at((wedge.arc[0] + wedge.arc[1]) / 2, (plan.r0 + plan.terrace.r0) / 2 + 6);
      lamp.position.set(x, 30, z);
      lamp.intensity = wedge.lit ? 1.5 : 0.2;
    });
    for (let i = wedges.length; i < lamps.length; i += 1) lamps[i].intensity = 0;
  }

  return { streaks, door: stores, podium, dress, lamps, key };
}

// The hall's skin for a fleet that reaches to `wall`: the floor; a skirt under the terrace's
// outer edge; the glass wall from the terrace to the dome, open where the stores bridge meets it
// and where ships fly out (the mouth, round bearing pi); and the glass dome with ribs and an
// open eye over the podium. Space is seen through all of it. The ribs throw the key light's
// shadows across the floor.
function buildSkin(wall) {
  const g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.CircleGeometry(wall + 0.5, 160), platedFloor(wall * 2, wall * 2));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, CZ);
  floor.receiveShadow = true;
  g.add(floor);
  const steel = std('#2A323D', { rough: 0.42, metal: 0.7 });
  steel.envMap = SHINE;
  steel.envMapIntensity = 1.2;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(wall + 0.5, wall - 2, 9, 160, 1, true), std('#151A21', { rough: 0.7, metal: 0.4, side: THREE.DoubleSide }));
  skirt.position.set(0, -4.5, CZ);
  g.add(skirt);

  // The wall: glass from the terrace to the dome, in bays between mullions.
  const lane = Math.asin((STREET + 1.6) / wall);
  const mouth = Math.asin(Math.min(0.95, (MOUTH.half + 1) / wall));
  const runs = [[lane, Math.PI - mouth], [Math.PI + mouth, TAU - lane]];
  const glass = new THREE.MeshStandardMaterial({ color: '#8FB4E0', roughness: 0.08, metalness: 0.9, transparent: true, opacity: 0.075, depthWrite: false, side: THREE.DoubleSide, envMap: SHINE, envMapIntensity: 0.6 });
  const tall = HIGH - RISE;
  for (const [a0, a1] of runs) {
    const pane = new THREE.Mesh(new THREE.CylinderGeometry(wall, wall, tall, Math.max(8, Math.round(200 * (a1 - a0) / TAU)), 1, true, a0, a1 - a0), glass);
    pane.position.set(0, RISE + tall / 2, CZ);
    pane.renderOrder = 2;
    g.add(pane);
    for (const y of [RISE + 0.15, RISE + 1.1, RISE + tall * 0.55, HIGH - 0.2]) ring(g, wall, y, '#3A4553', y === RISE + 1.1 ? 0.05 : 0.16, 1, a0, a1 - a0).position.z = CZ;
    ring(g, wall - 0.35, HIGH - 1.2, '#BFE0FF', 0.09, 1, a0, a1 - a0).position.z = CZ;
  }
  const mullions = [];
  for (const [a0, a1] of runs) {
    const n = Math.max(1, Math.round(((a1 - a0) * wall) / GLASS.bay));
    for (let i = 0; i <= n; i += 1) {
      const a = a0 + ((a1 - a0) * i) / n;
      const [x, z] = at(a, wall);
      mullions.push([x, RISE + tall / 2, z, a]);
    }
  }
  many(g, new THREE.BoxGeometry(0.32, tall, 0.55), steel, mullions, true);
  // Every third mullion carries a strip of light up its inner face: columns of light round the hall.
  const strips = mullions.filter((_, i) => i % 3 === 0).map(([, , , a]) => {
    const [x, z] = at(a, wall - 0.3);
    return [x, RISE + tall / 2, z, a];
  });
  many(g, new THREE.BoxGeometry(0.07, tall - 3, 0.05), basic('#9FD8FF', { fog: false }), strips);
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
  // The heavy ribs carry lamps along their undersides, the hall's working light from above.
  const lampAt = [];
  const along = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < GLASS.ribs; i += 1) {
    const path = curve(((i + 0.5) / GLASS.ribs) * TAU);
    const rib = new THREE.Mesh(new THREE.TubeGeometry(path, 24, i % 2 ? 0.22 : 0.42, 6), steel);
    rib.castShadow = true;
    g.add(rib);
    if (i % 2) continue;
    for (const k of [0.3, 0.5, 0.7, 0.88]) {
      const at3 = path.getPointAt(k);
      const lamp = new THREE.Object3D();
      lamp.position.copy(at3).add(new THREE.Vector3(0, -0.46, 0));
      lamp.quaternion.setFromUnitVectors(along, path.getTangentAt(k));
      lampAt.push(lamp);
    }
  }
  const lamps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.08, 1.8), basic('#E8F4FF', { fog: false }), lampAt.length);
  lampAt.forEach((lamp, i) => {
    lamp.updateMatrix();
    lamps.setMatrixAt(i, lamp.matrix);
  });
  g.add(lamps);
  for (const k of [0, 0.35, 0.7]) {
    const th = top + (edge - top) * k;
    const hoop = ring(g, sphere * Math.sin(th), base + sphere * Math.cos(th), k ? '#3A4553' : '#BFE0FF', k ? 0.18 : 0.3);
    hoop.position.z = CZ;
    hoop.castShadow = !!k;
  }

  // The bridge to the stores: from the gap in the glass out to the doors, glazed both sides.
  const from = CZ + Math.sqrt(wall * wall - (STREET + 1.6) ** 2) - 1;
  const run = NEAR - from;
  if (run > 0.5) {
    const mid = from + run / 2;
    const walk = new THREE.Mesh(new THREE.PlaneGeometry(STREET * 2 + 3.2, run + 1), platedFloor(STREET * 2 + 3, run, 1.3));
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
      for (let z = from; z <= NEAR + 0.01; z += Math.max(1, run / Math.max(1, Math.round(run / GLASS.bay)))) box(g, 0.3, high, 0.45, steel, side * (STREET + 1.6), high / 2, z, false);
      box(g, 0.5, 0.5, run, steel, side * (STREET + 1.6), high, mid, false);
    }
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(STREET * 2 + 3.2, run), glass);
    roof.rotation.x = Math.PI / 2;
    roof.position.set(0, DOOR.h + 1.2, mid);
    g.add(roof);
    box(g, STREET * 2 + 3.6, 1.2, 0.8, steel, 0, DOOR.h + 1.6, from, false);
  }
  return g;
}

// The stores' own block out beyond the glass: the door's face, as wide as the doorway and its
// jambs and as high as the fleet wall over it (wall.js draws on the frame there), and the
// block's sides and roof round the stores room.
function buildStoresBlock(parent) {
  const face = WALL.y + WALL.h / 2 + 5;
  const wide = DOOR.w + 16;
  const back = DOOR.deep + 3;
  const shell = std('#1E242D', { rough: 0.65, metal: 0.45 });
  box(parent, wide, face - DOOR.h - 1.2, 1.6, shell, 0, (face + DOOR.h + 1.2) / 2, NEAR + 0.4, false);
  for (const side of [-1, 1]) {
    box(parent, (wide - DOOR.w) / 2 - 2.5, face, 1.6, shell, side * (DOOR.w / 2 + 2.5 + ((wide - DOOR.w) / 2 - 2.5) / 2), face / 2, NEAR + 0.4, false);
    box(parent, 1.2, face, back, shell, side * (wide / 2 - 0.6), face / 2, NEAR + back / 2, false);
    for (let y = 6; y < face - 2; y += 6) box(parent, 0.18, 0.18, back - 2, basic('#7FA6CF', { fog: false }), side * (wide / 2 + 0.05), y, NEAR + back / 2, false);
  }
  box(parent, wide, 1.2, back, shell, 0, face, NEAR + back / 2, false);
  box(parent, wide, face, 1.2, shell, 0, face / 2, NEAR + back, false);
  box(parent, wide + 0.4, 0.3, 0.3, basic('#BFE0FF', { fog: false }), 0, face + 0.75, NEAR - 0.45, false);
  box(parent, WALL.w + 1.4, WALL.h + 1.4, 0.4, std(T.dark, { rough: 0.5 }), 0, WALL.y, WALL.z + 0.5, false);
}

// The stores lane: from the plaza's rim to the doorway, edged in hazard stripes, its name on the
// floor, and a row of floor lights down its middle.
function buildLane(scene, streaks) {
  const from = CZ + PLAZA - 3;
  const to = NEAR - 1;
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

// The ship podium: a polished plaza with rings of light and a dial round its rim, a three-step
// dais lipped with light, the emitter column with its lens where hologram.js projects the ship,
// light pucks round the dais's foot, its sign, and a halo hung overhead on cables, lit
// underneath, with a spotlight and a faint shaft down onto the dais.
// A step's face round the dais: dark steel panels between ribs, each with a lit slot, so the
// tiers read as built things in the hall's light rather than flat discs. `n` panels round it.
function riser(r, h, n = Math.round(r * 5)) {
  const W = 256;
  const H = 64;
  const draw = (g, lit) => {
    g.fillStyle = lit ? '#000000' : '#1A1F26';
    g.fillRect(0, 0, W, H);
    if (!lit) {
      g.fillStyle = '#20262F';
      g.fillRect(6, 6, W - 12, H - 12);
      g.fillStyle = '#0D1015';                     // the ribs between panels
      g.fillRect(0, 0, 6, H);
      g.fillRect(W - 6, 0, 6, H);
      g.fillStyle = 'rgba(170,200,235,0.10)';
      g.fillRect(6, 6, W - 12, 2);
    }
    g.fillStyle = lit ? '#7CCBFF' : '#3A6E96';     // the lit slot
    g.fillRect(W * 0.18, H * 0.44, W * 0.64, H * 0.12);
  };
  const map = canvasTex(W, H, (g) => draw(g, false));
  const glowMap = canvasTex(W, H, (g) => draw(g, true));
  for (const m of [map, glowMap]) {
    m.wrapS = THREE.RepeatWrapping;
    m.repeat.set(n, 1);
  }
  return new THREE.MeshStandardMaterial({ map, emissiveMap: glowMap, emissive: '#FFFFFF', emissiveIntensity: 1.4, roughness: 0.5, metalness: 0.55, envMap: SHINE, envMapIntensity: 0.8 });
}

function buildPodium(scene) {
  const g = new THREE.Group();
  g.position.set(0, 0, CZ);
  scene.add(g);
  const polish = new THREE.Mesh(new THREE.CircleGeometry(PLAZA - 3, 160), new THREE.MeshStandardMaterial({ color: '#141A22', roughness: 0.5, metalness: 0.6, envMap: SHINE, envMapIntensity: 1 }));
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

  // The dais: three steps, each lipped with light, the emitter column on the top one.
  const step = new THREE.MeshStandardMaterial({ color: '#2A3039', roughness: 0.4, metalness: 0.6, envMap: SHINE, envMapIntensity: 1 });
  for (const [r, top] of [[DAIS, 0.3], [8.2, 0.6], [5.6, 0.9]]) {
    const tier = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.15, top, 128), [riser(r, top), step, step]);
    tier.position.y = top / 2;
    tier.receiveShadow = true;
    g.add(tier);
    ring(g, r - 0.12, top + 0.01, T.holo, 0.05, 0.9);
  }
  const column = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.6, EMIT - 0.9, 64), riser(2.4, EMIT - 0.9, 24));
  column.position.y = 0.9 + (EMIT - 0.9) / 2;
  g.add(column);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.05, 64), basic(T.holo, { opacity: 0.95, fog: false }));
  lens.position.y = EMIT + 0.02;
  g.add(lens);
  for (const r of [1.4, 0.7]) ring(g, r, EMIT + 0.06, '#E8F6FF', 0.035, 0.9);
  const pool = new THREE.PointLight(T.holo, 30, 22, 1.6);
  pool.position.set(0, EMIT + 3, 0);
  g.add(pool);
  // Seams across each step's top, lit faintly, and across the plaza from the dais to the dial.
  const seams = [];
  for (const [r0, r1, top, n] of [[8.35, DAIS - 0.25, 0.305, 32], [5.75, 8.05, 0.605, 24], [2.75, 5.45, 0.905, 16]]) {
    for (let i = 0; i < n; i += 1) {
      const a = ((i + 0.5) / n) * TAU;
      const r = (r0 + r1) / 2;
      seams.push([Math.sin(a) * r, top, Math.cos(a) * r, a, r1 - r0]);
    }
  }
  const seam = basic(T.holo, { opacity: 0.32, fog: false });
  for (const [x, y, z, a, length] of seams) {
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.01, length), seam);
    line.position.set(x, y, z);
    line.rotation.y = a;
    g.add(line);
  }
  const rays = [];
  for (let i = 0; i < 48; i += 1) {
    const a = (i / 48) * TAU;
    rays.push([Math.sin(a) * 16.6, 0.03, Math.cos(a) * 16.6, a]);
  }
  many(g, new THREE.BoxGeometry(0.035, 0.005, 9), basic('#5C7EA6', { opacity: 0.45, fog: false }), rays);
  ring(g, 11.4, 0.04, T.holo, 0.035, 0.7);

  // The projector: eight emitter heads round the top step, each aimed up at where the ship
  // floats, with a faint beam from its lens to the ship's underside.
  const housing = std('#20262E', { rough: 0.35, metal: 0.7 });
  const lensLit = basic('#CFEFFF', { fog: false });
  const beamMat = new THREE.MeshBasicMaterial({ color: T.holo, transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    const base = new THREE.Vector3(Math.sin(a) * 4.5, 0.9, Math.cos(a) * 4.5);
    const head = base.clone().setY(1.55);
    const aim = new THREE.Vector3(Math.sin(a) * 1.4, EMIT + 2.6, Math.cos(a) * 1.4);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.6, 10), housing);
    post.position.copy(base).setY(1.2);
    g.add(post);
    const pod = new THREE.Group();
    pod.position.copy(head);
    g.add(pod);
    pod.lookAt(aim.clone().add(g.position));      // in the world: the group stands at the hall's middle
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.7, 12), housing);
    shell.rotation.x = Math.PI / 2;
    pod.add(shell);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), lensLit);
    lens.position.z = 0.36;
    pod.add(lens);
    const length = head.distanceTo(aim);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.18, length, 12, 1, true), beamMat);
    beam.position.copy(head).lerp(aim, 0.5);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.clone().sub(head).normalize());
    beam.renderOrder = 3;
    g.add(beam);
  }
  // Its name lit into the plaza floor at the dais's foot, toward the stores door and the
  // arrival point, where nothing stands between the eye and the projection.
  floorWords(g, 'SHIP PODIUM  ·  NEW SPACE', 9, 0.9, T.holo, 0, 0.05, 12.9, 0);

  // Overhead, under the dome's open eye: a spotlight and a faint shaft down onto the dais.
  const spot = new THREE.SpotLight('#E8F2FF', 300, 60, 0.26, 0.9, 1.4);
  spot.position.set(0, HALO.y - 1, 0);
  spot.target.position.set(0, 0, 0);
  g.add(spot, spot.target);
  shaft(g, 12.5, 10.2, HALO.y - 1, 0.2, '#9CC8F0');
  return { group: g, lens, pool, spot };
}

// The terrace round the hall, 7 m up, from just in front of the terrace tier to the wall: its
// top, its face toward the plaza lit along its lip in each machine's colour, a rail along the lip,
// the lane cut through it to the stores door with its sides, a ramp up in each gap between
// machines, a tint in each machine's colour on the floor of its wedge, and a tow path from the
// podium's ring out to each wedge with the machine's name. `wedges` are the plan's wedges with
// each machine's `accent`, `name` and whether it is `lit`.
function buildTerrace(plan, wedges) {
  const g = new THREE.Group();
  const r0 = plan.terrace.r0;
  const r1 = plan.terrace.r1 + 0.5;                 // to the foot of the glass
  const a0 = Math.asin(STREET / r0);
  const top = platedFloor(1, 1, 0.85);                // shape UVs are metres: one tile each 4 m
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
  const deck = new THREE.Mesh(new THREE.ShapeGeometry(shape), top);
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(0, RISE, CZ);
  deck.receiveShadow = true;
  g.add(deck);
  const faceMat = new THREE.MeshStandardMaterial({ color: '#1E242D', roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide });
  const face = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0, RISE, 160, 1, true, a0, TAU - 2 * a0), faceMat);
  face.position.set(0, RISE / 2, CZ);
  face.receiveShadow = true;
  g.add(face);
  // Panel seams down the face, a darker skirt at its foot and a light line along it.
  const seams = [];
  for (let a = a0 + 0.06; a < TAU - a0; a += 0.12) {
    const [x, z] = at(a, r0 - 0.06);
    seams.push([x, RISE / 2, z, a]);
  }
  many(g, new THREE.BoxGeometry(0.12, RISE, 0.1), std('#151A21'), seams);
  ring(g, r0 - 0.05, 0.25, '#4A5A70', 0.08, 1, a0, TAU - 2 * a0).position.z = CZ;
  // The lane's sides, where the terrace is cut through.
  const lengthOut = Math.sqrt(r1 * r1 - STREET * STREET) - Math.sqrt(r0 * r0 - STREET * STREET);
  for (const side of [-1, 1]) {
    const mid = CZ + (Math.sqrt(r0 * r0 - STREET * STREET) + Math.sqrt(r1 * r1 - STREET * STREET)) / 2;
    box(g, 0.6, RISE, lengthOut, faceMat, side * (STREET + 0.3), RISE / 2, mid, false).receiveShadow = true;
    box(g, 0.14, 0.14, lengthOut, basic(HAZARD, { fog: false }), side * (STREET + 0.1), RISE + 0.07, mid, false);
  }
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
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: pool, color: wedge?.lit ? wedge.accent : '#8FA6C0', transparent: true, opacity: wedge?.lit ? 0.22 : 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(px, berth.y + 0.045, pz);
    disc.renderOrder = 1;
    g.add(disc);
  }
  // The lip: lit in each machine's colour along its wedge, neutral between, and a rail behind it.
  ring(g, r0 + 0.08, RISE + 0.06, '#5C6C80', 0.09, 1, a0, TAU - 2 * a0).position.z = CZ;
  for (const wedge of wedges) ring(g, r0 + 0.08, RISE + 0.07, wedge.lit ? wedge.accent : '#4A4F5A', 0.12, 1, wedge.arc[0], wedge.arc[1] - wedge.arc[0]).position.z = CZ;
  const posts = [];
  const gaps = plan.ramps.map((ramp) => [ramp.phi - (ramp.half + 0.6) / r0, ramp.phi + (ramp.half + 0.6) / r0]);
  for (let a = a0 + 0.02; a < TAU - a0; a += 2.2 / r0) {
    if (gaps.some(([lo, hi]) => a > lo && a < hi)) continue;
    const [x, z] = at(a, r0 + 0.35);
    posts.push([x, RISE + 0.55, z]);
  }
  many(g, new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), std('#59616C', { rough: 0.5, metal: 0.4 }), posts);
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
  // The ramps: a solid wedge up each, plated, with a rail and a lit edge either side.
  const rampMat = new THREE.MeshStandardMaterial({ color: '#2A313B', roughness: 0.65, metalness: 0.35 });
  for (const ramp of plan.ramps) {
    const run = ramp.to - ramp.from;
    const profile = new THREE.Shape();
    profile.moveTo(0, 0);
    profile.lineTo(run, 0);
    profile.lineTo(run, RISE);
    profile.closePath();
    const solid = new THREE.Mesh(new THREE.ExtrudeGeometry(profile, { depth: ramp.half * 2, bevelEnabled: false }), rampMat);
    // The profile runs along x from the ramp's foot; turn it so x points out along the bearing.
    const holder = new THREE.Group();
    const [fx, fz] = at(ramp.phi, ramp.from);
    holder.position.set(fx, 0, fz);
    holder.rotation.y = ramp.phi - Math.PI / 2;
    solid.position.z = -ramp.half;
    solid.castShadow = true;
    solid.receiveShadow = true;
    holder.add(solid);
    const slope = Math.atan2(RISE, run);
    const long = Math.hypot(run, RISE);
    for (const side of [-1, 1]) {
      const edge = box(holder, long, 0.08, 0.1, basic(T.holo, { opacity: 0.8, fog: false }), run / 2, RISE / 2 + 0.05, side * (ramp.half - 0.05), false);
      edge.rotation.z = slope;
      const bar = box(holder, long, 0.06, 0.06, std('#59616C', { rough: 0.5, metal: 0.4 }), run / 2, RISE / 2 + 1.1, side * (ramp.half + 0.05), false);
      bar.rotation.z = slope;
    }
    for (let k = 1; k < 8; k += 1) box(holder, 0.25, 0.03, ramp.half * 2 - 0.4, basic('#3A4656', { fog: false }), (run * k) / 8, (RISE * k) / 8 + 0.02, 0, false).rotation.z = slope;
    g.add(holder);
    // The floor in front of its foot, marked.
    const [mx, mz] = at(ramp.phi, ramp.from - 1.6);
    const mark = floorWords(g, '↑  TERRACE', 4.4, 0.9, '#8FB8E0', mx, 0.04, mz, ramp.phi + Math.PI);
    mark.material.opacity = 0.85;
  }
  // Each machine's wedge: a tint on the floor, and a tow path from the podium's ring to it.
  for (const wedge of wedges) {
    const tint = wedge.lit ? wedge.accent : '#6A6230';
    band(g, plan.r0 - 2, r0 - 0.2, wedge.arc[0], wedge.arc[1], tint, 0.06).position.z = CZ;
    band(g, plan.r0 - 1.2, plan.r0 - 0.7, wedge.arc[0], wedge.arc[1], wedge.hot ? T.alert : tint, wedge.lit ? 0.75 : 0.4, 0.035).position.z = CZ;
    const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
    const dashes = [];
    for (const off of [-1.4, 1.4]) {
      for (let r = 15; r < PLAZA - 3.4; r += 1.4) {
        const [x, z] = at(mid, r);
        dashes.push([x + Math.cos(mid) * off, 0.04, z - Math.sin(mid) * off, mid]);
      }
    }
    const dash = many(g, new THREE.BoxGeometry(0.16, 0.01, 0.7), basic(tint, { opacity: 0.8, fog: false }), dashes);
    dash.renderOrder = 1;
    const name = `›  ${wedge.name.toUpperCase()}  ›`;
    const [cx, cz] = at(mid, (15 + PLAZA - 3) / 2);
    floorWords(g, name, 7.2, 1.0, tint, cx, 0.05, cz, mid + Math.PI / 2 + (Math.cos(mid) > 0 ? Math.PI : 0));
  }
  return g;
}

// The doors to the ship stores, and the stores behind them: two leaves that slide apart
// into the wall, framed in hazard stripes, with lamps over them that flash while they move.
// `drive(open)` takes 0 (shut) to 1 (open). Ships no space holds wait in the stores.
function buildDoor(scene) {
  const z = NEAR + 0.5;
  const { w, h, deep } = DOOR;
  const framed = (length, upright) => {
    const map = stripes(Math.max(1, Math.round(length / 3)));
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(upright ? 0.9 : length, upright ? length : 0.9, 0.3), new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
    if (upright) mesh.material.map.rotation = Math.PI / 2;
    return mesh;
  };
  for (const sx of [-1, 1]) {
    const post = framed(h, true);
    post.position.set(sx * (w / 2 + 0.45), h / 2, z - 0.65);
    scene.add(post);
    // The wall either side of the doorway is round; a flat jamb meets it.
    box(scene, 1.8, h + 1.4, 2.2, std('#2A323D', { rough: 0.6, metal: 0.5 }), sx * (w / 2 + 1.6), (h + 1.4) / 2, z - 0.9, false);
  }
  const lintel = framed(w + 1.8, false);
  lintel.position.set(0, h + 0.45, z - 0.65);
  scene.add(lintel);
  sign(scene, 15, 2, (g, cw, ch) => {
    g.fillStyle = T.signBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = HAZARD;
    g.fillRect(0, ch - ch * 0.08, cw, ch * 0.08);
    text(g, 'SHIP STORES', cw / 2, ch * 0.72, { font: fitFont(g, 'SHIP STORES', cw * 0.86, Math.round(ch * 0.62), FACE, 700, 10), color: '#EAF2FF', align: 'center', track: '10px' });
  }, { x: 0, y: h + 2.4, z: z - 1.0, rx: 0, ry: Math.PI, ppm: 40, fog: false });

  // The leaves: plate steel with ribs, and a band of stripes along the edges that meet.
  const leaves = [-1, 1].map((sx) => {
    const leaf = new THREE.Group();
    box(leaf, w / 2 + 0.6, h, 0.7, std('#3A4049', { rough: 0.55, metal: 0.25 }), 0, h / 2, 0);
    for (let y = 2.5; y < h; y += 3.2) box(leaf, w / 2 + 0.4, 0.35, 0.9, std('#2A2F37'), 0, y, 0, false);
    const edge = framed(h, true);
    edge.position.set(-sx * (w / 4 + 0.05), h / 2, -0.45);
    leaf.add(edge);
    leaf.userData.shut = sx * (w / 4 + 0.3) - sx * 0.3;
    leaf.position.set(leaf.userData.shut, 0, z);
    scene.add(leaf);
    return { leaf, sx };
  });
  const lamps = [-1, 1].map((sx) => {
    cyl(scene, 0.35, 0.35, 0.5, std(T.dark), sx * (w / 2 + 2.2), h + 1.2, z - 0.5, 10, false);
    return glow(scene, '#FFB627', 5, sx * (w / 2 + 2.2), h + 1.2, z - 0.9, 0);
  });

  // The stores: a dim room as wide as the doorway, where the spare ships wait.
  const room = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(w + 6, deep), std('#16191E', { rough: 0.8 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.005, NEAR + 1 + deep / 2);
  room.add(floor);
  box(room, w + 6, 1, deep, std('#1B1F25'), 0, h + 1.5, NEAR + 1 + deep / 2, false);
  box(room, w + 6, h + 2, 1, std('#262A31'), 0, (h + 2) / 2, NEAR + 1.5 + deep, false);
  for (const sx of [-1, 1]) {
    box(room, 1, h + 2, deep, std('#262A31'), sx * (w / 2 + 3.5), (h + 2) / 2, NEAR + 1 + deep / 2, false);
    for (let at = NEAR + 6; at < NEAR + deep; at += 7) {
      box(room, 0.2, 0.4, 3, basic('#9FB6D0', { fog: false }), sx * (w / 2 + 2.9), h - 1, at, false);
      for (let k = 0; k < 3; k += 1) box(room, 1.6, 1.6, 1.6, std(k % 2 ? '#4A515C' : '#5A6270', { rough: 0.8 }), sx * (w / 2 + 1.6), 0.8 + k * 1.6, at + 2.4);
    }
  }
  for (let at = NEAR + 4; at < NEAR + deep; at += 4) box(room, 0.3, 0.02, 2, std('#E0B020', { rough: 0.6 }), 0, 0.012, at, false);
  const inside = new THREE.PointLight('#AFC8E8', 0.9, 60, 0);
  inside.position.set(0, h - 2, NEAR + deep / 2);
  room.add(inside);
  scene.add(room);

  let open = 0;
  return {
    get open() {
      return open;
    },
    // Moves the leaves toward `target` (0 shut, 1 open) at their own pace. `seconds` drives the lamps.
    drive(target, dt, seconds) {
      const before = open;
      open = Math.min(1, Math.max(0, open + Math.sign(target - open) * Math.min(Math.abs(target - open), dt / 2.2)));
      const k = open * open * (3 - 2 * open);
      for (const { leaf, sx } of leaves) leaf.position.x = leaf.userData.shut + sx * k * (w / 2 + 0.4);
      const moving = open !== before;
      for (const lamp of lamps) lamp.material.opacity = moving || (open > 0 && open < 1) ? 0.5 + 0.5 * Math.sin(seconds * 9) : open > 0 ? 0.25 : 0;
      return moving;
    },
  };
}
