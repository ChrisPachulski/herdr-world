// Small finds about the inside, the Doctors' sonics (sonics.js), and the cloister bell. Each find lies at an anchor of the plan,
// small and as the series showed it; pointing at one shows its own line, and a click works it.
// Some finds can be picked up and carried, and put back with a click where they lay. The psychic paper shows who is waiting on the owner. The Journal of Impossible Things
// keeps a pencil sketch of every find the owner has made. The cloister bell is red light tolling
// through the console room while a session of the ship's space is waiting on the owner.
import { THREE, std, basic, glow, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { TAU, FACE, gallifreyan, ring, disc, heap, tube, said } from './kit.js';
import { AREAS, BENCH, HALLS, FINDS, PLAN, toll } from './plan.js';
import { pocketed, sonicControls, carried } from './sonics.js';

// The console's measurements, as console.js builds it: the psychic paper lies on one of its panels.
const RIM = 1.08;                                   // its six corners, from its middle
const HUB = 0.4;                                    // the corners of the ring round the rotor
const LOW = 0.98;                                   // the height of its edge
const HIGH = 1.18;                                  // where its panels meet the rotor housing
const SLOPE = Math.atan2(HIGH - LOW, (RIM - HUB) * Math.cos(Math.PI / 6));
const PAPER_ON = [0.25, -0.16, 0.3];                // where the psychic paper lies on its panel: across, down the slope, turned
const DRIFT = 48;                                   // seconds the duck takes to drift once round the pool
const AJAR = 0.32;                                  // how far the psychic paper's wallet lies open, a corner of its card showing
const RED = new THREE.Color('#FF2414');

// Each find: its id, the area and anchor it lies at, and the line it shows when pointed at. The
// list is the plan's.
export const EGGS = FINDS;
const SECONDS = { glasses: 2.6, fobwatch: 1.4, postcard: 1.1, scarf: 2.4, hat: 1.8, fez: 0.9, cricket: 1.8, journal: 1.3, banana: 1.2, duck: 2.2, writing: 2.0, psychic: 1.0, diary: 1.2 };
const LIFT = 0.35;                                  // how far the psychic paper rises toward the eye while open
const KEEP = 'herdr-world:tardis:found';            // where the finds made are remembered, in this browser

///////////////
// Where
///////////////

const areaOf = (id) => AREAS.find((entry) => entry.id === id);
const spot = (area, name) => areaOf(area).anchors[name].at;
const ease = (p) => p * p * (3 - 2 * p);
const bump = (p) => Math.sin(Math.min(1, Math.max(0, p)) * Math.PI);
// Up over the first `rise` of p, held, and back down over the last.
const hold = (p, rise) => (p < rise ? ease(p / rise) : p > 1 - rise ? ease((1 - p) / rise) : 1);

// The panel of the console a point lies over, as a matrix from the panel's own coordinates
// (origin in its middle, +y out of it, +z down its slope) to the room's.
function panelAt(at) {
  const k = ((Math.round(Math.atan2(at[0], at[2]) / (Math.PI / 3)) % 6) + 6) % 6;
  const arm = new THREE.Matrix4().makeRotationY((k * Math.PI) / 3);
  const deck = new THREE.Matrix4().makeTranslation(0, (LOW + HIGH) / 2, ((RIM + HUB) / 2) * Math.cos(Math.PI / 6));
  return arm.multiply(deck).multiply(new THREE.Matrix4().makeRotationX(SLOPE));
}

// A find's group, named for picking, with a box no one sees round it that makes a small thing
// easier to point at.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const unseen = basic('#000000');
function find(parent, id, at, turn = 0, reach = [0.16, 0.1, 0.16]) {
  const group = new THREE.Group();
  group.name = `find:${id}`;
  group.position.set(...at);
  group.rotation.y = turn;
  parent.add(group);
  const proxy = new THREE.Mesh(REACH, unseen);
  proxy.scale.set(...reach);
  proxy.position.y = reach[1] / 2;
  proxy.visible = false;
  group.add(proxy);
  return group;
}

function lathe(profile, segs = 12) {
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segs);
}

function solid(parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...turn);
  parent.add(mesh);
  return mesh;
}

///////////////
// Drawing
///////////////

// Pencil on cream: a page of the journal, or the back of the postcard.
function paper(pen, w, h, color = '#EFE6CF') {
  pen.fillStyle = color;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(120,96,60,0.08)';
  for (let i = 0; i < 40; i += 1) pen.fillRect((i * 37) % w, (i * 53) % h, 2 + (i % 4), 1 + (i % 3));
}

// A line of handwriting that cannot be read: loops along a baseline.
function scrawl(pen, x, y, width, size, seed) {
  pen.beginPath();
  pen.moveTo(x, y);
  for (let u = 0; u < width; u += size * 0.18) {
    const k = seed + u * 0.37;
    pen.lineTo(x + u, y - Math.abs(Math.sin(k)) * size * (0.4 + 0.6 * ((Math.round(k) % 3) === 0)));
    if (Math.sin(k * 0.21) > 0.93) pen.moveTo(x + u + size * 0.4, y);
  }
  pen.stroke();
}

// The police box in pencil, as the journal's first page draws it.
function sketchBox(pen, x, y, s) {
  pen.strokeStyle = 'rgba(52,44,36,0.85)';
  pen.lineWidth = Math.max(1, s * 0.012);
  pen.strokeRect(x - s * 0.3, y - s, s * 0.6, s);
  pen.strokeRect(x - s * 0.34, y - s * 1.06, s * 0.68, s * 0.08);
  pen.strokeRect(x - s * 0.26, y - s * 1.14, s * 0.52, s * 0.08);
  pen.strokeRect(x - s * 0.04, y - s * 1.24, s * 0.08, s * 0.1);
  pen.beginPath();
  pen.moveTo(x, y - s * 0.94);
  pen.lineTo(x, y);
  pen.stroke();
  for (const side of [-1, 1]) {
    for (let row = 0; row < 4; row += 1) pen.strokeRect(x + side * s * 0.15 - s * 0.1, y - s * 0.9 + row * s * 0.21, s * 0.2, s * 0.17);
  }
  pen.fillStyle = 'rgba(52,44,36,0.25)';
  pen.fillRect(x - s * 0.33, y - s * 1.05, s * 0.66, s * 0.06);
  // Hatching down one side, for its shadow.
  pen.lineWidth = Math.max(1, s * 0.006);
  for (let k = 0; k < 14; k += 1) {
    pen.beginPath();
    pen.moveTo(x + s * 0.32, y - s * 0.98 + k * s * 0.07);
    pen.lineTo(x + s * 0.4, y - s * 0.92 + k * s * 0.07);
    pen.stroke();
  }
}

///////////////
// The finds
///////////////

// The psychic paper: a black leather wallet, shut, that opens on a card of blank paper that
// fills with whatever the reader needs it to say: who is waiting on them, or that all is quiet.
function write(pen, w, h, [big, small]) {
  pen.clearRect(0, 0, w, h);
  pen.fillStyle = 'rgba(40,40,70,0.92)';
  pen.textAlign = 'center';
  pen.font = fitFont(pen, big, w * 0.88, 52, FACE, 600);
  pen.font = `italic ${pen.font}`;
  pen.fillText(big, w / 2, h * 0.45);
  pen.font = `italic 500 34px ${FACE}`;
  pen.fillText(small, w / 2, h * 0.74);
}
function psychic(group) {
  const leather = std('#2A2220', { rough: 0.5, metal: 0.1 });
  solid(group, new THREE.BoxGeometry(0.095, 0.003, 0.068), leather, [0, 0.0015, 0]);
  const card = canvasTex(176, 124, (pen, w, h) => paper(pen, w, h, '#F4F1E8'));
  solid(group, new THREE.PlaneGeometry(0.086, 0.06).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: card, toneMapped: false }), [0, 0.0032, 0]);
  const words = canvasTex(352, 248, (pen, w, h) => write(pen, w, h, ['All access.', 'The owner.']));
  const ink = new THREE.MeshBasicMaterial({ map: words, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
  solid(group, new THREE.PlaneGeometry(0.086, 0.06).rotateX(-Math.PI / 2), ink, [0, 0.0034, 0]);
  const hinge = new THREE.Group();
  hinge.position.set(-0.0475, 0.0045, 0);
  group.add(hinge);
  solid(hinge, new THREE.BoxGeometry(0.095, 0.003, 0.068), leather, [0.0475, 0, 0]);
  hinge.rotation.z = AJAR;
  return { hinge, ink, words, open: 0, says: 'All access.' };
}

// Red-and-cyan cardboard 3D glasses, folded, lying on the jump seat.
function glasses(group) {
  const card = std('#ECE4D2', { rough: 0.9 });
  const specs = new THREE.Group();
  specs.rotation.order = 'YXZ';
  group.add(specs);
  const pile = heap(specs);
  for (const y of [0.021, -0.021]) pile.put(card, new THREE.BoxGeometry(0.15, 0.008, 0.003), [0, y, 0]);
  for (const x of [-0.074, -0.004, 0.004, 0.074]) pile.put(card, new THREE.BoxGeometry(0.006, 0.05, 0.003), [x, 0, 0]);
  pile.done();
  solid(specs, new THREE.PlaneGeometry(0.066, 0.036), std('#D8202A', { rough: 0.3, opacity: 0.8, side: THREE.DoubleSide }), [-0.039, 0, 0]);
  solid(specs, new THREE.PlaneGeometry(0.066, 0.036), std('#20B4D8', { rough: 0.3, opacity: 0.8, side: THREE.DoubleSide }), [0.039, 0, 0]);
  const arms = [-1, 1].map((side) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.075, 0.008, -0.004 - (side + 1) * 0.003);
    specs.add(arm);
    solid(arm, new THREE.BoxGeometry(0.004, 0.008, 0.13), card, [0, 0, -0.065]);
    return arm;
  });
  return { specs, arms };
}

// A Time Lord's fob watch, as in Human Nature: a silver hunter case, its lid engraved in circular
// Gallifreyan; open, the writing inside burns gold and the light of what it holds rises.
function fobWatch(group, zone, at) {
  const R = 0.028;
  const silver = std('#D4D6D8', { rough: 0.3, metal: 0.35, flat: false });
  solid(group, lathe([[0, 0], [R * 0.9, 0], [R, 0.003], [R, 0.009], [R * 0.96, 0.011]], 28), silver);
  const dial = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w) => {
    pen.fillStyle = '#2A1A08';
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.42, '#FFC44A', 3);
  }), toneMapped: false });
  dial.color.setScalar(0.35);
  solid(group, new THREE.CircleGeometry(R * 0.93, 28).rotateX(-Math.PI / 2), dial, [0, 0.0095, 0]);
  solid(group, new THREE.CylinderGeometry(0.0035, 0.0035, 0.007, 8).rotateX(Math.PI / 2), silver, [0, 0.0055, R + 0.003]);
  solid(group, new THREE.TorusGeometry(0.0075, 0.0016, 5, 16).rotateX(Math.PI / 2), silver, [0, 0.0055, R + 0.013]);
  tube(group, [[0, 0.002, R + 0.02], [0.03, 0.0018, R + 0.05], [0.07, 0.0018, R + 0.045], [0.09, 0.0018, R + 0.08], [0.075, 0.0018, R + 0.11]], 0.0013, std('#C9A040', { rough: 0.35, metal: 0.6 }), 24, 4);
  const hinge = new THREE.Group();
  hinge.position.set(-R, 0.011, 0);
  group.add(hinge);
  solid(hinge, lathe([[0, 0.0038], [R * 0.94, 0.0034], [R, 0.0012], [R, 0]], 28), silver, [R, 0, 0]);
  const engraved = canvasTex(128, 128, (pen, w) => {
    pen.fillStyle = '#B8BBBE';
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.44, '#4A4C50', 3);
  });
  solid(hinge, new THREE.CircleGeometry(R * 0.86, 28).rotateX(-Math.PI / 2), std('#FFFFFF', { rough: 0.3, metal: 0.6, flat: false }), [R, 0.0039, 0]).material.map = engraved;
  const inside = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w) => {
    pen.fillStyle = '#3A2408';
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.4, '#FFD27A', 5);
  }), toneMapped: false });
  solid(hinge, new THREE.CircleGeometry(R * 0.9, 28).rotateX(Math.PI / 2), inside, [R, -0.0002, 0]);
  const dialAt = [at[0], at[1] + 0.012, at[2]];
  const halo = glow(zone, '#FFB838', 0.2, ...dialAt, 0);
  const wisps = [0, 1, 2, 3, 4].map(() => glow(zone, '#FFD27A', 0.08, ...dialAt, 0));
  return { hinge, dial, halo, wisps, dialAt, open: 0 };
}

// A postcard from Barcelona, the planet: two suns over a purple sea on the front, a few lines and
// a blue-box stamp on the back.
function postcard(group) {
  const card = new THREE.Group();
  card.position.y = 0.0012;
  group.add(card);
  const front = canvasTex(296, 210, (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2B6E8C');
    sky.addColorStop(0.55, '#F2B880');
    sky.addColorStop(0.62, '#7A3E78');
    sky.addColorStop(1, '#3A1E4A');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFF2C8';
    disc(pen, w * 0.68, h * 0.4, h * 0.11);
    pen.fillStyle = '#FFC890';
    disc(pen, w * 0.82, h * 0.48, h * 0.06);
    pen.fillStyle = '#E8C890';
    pen.fillRect(0, h * 0.84, w, h * 0.16);
    pen.strokeStyle = '#F4EAD0';
    pen.lineWidth = 6;
    pen.strokeRect(5, 5, w - 10, h - 10);
    pen.fillStyle = '#FFFFFF';
    pen.font = `700 40px ${FACE}`;
    pen.textAlign = 'left';
    pen.fillText('BARCELONA', 18, 56);
    pen.font = `italic 500 18px ${FACE}`;
    pen.fillText('the planet', 20, 82);
  });
  const back = canvasTex(296, 210, (pen, w, h) => {
    paper(pen, w, h, '#F1EAD8');
    pen.strokeStyle = 'rgba(90,70,50,0.6)';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.moveTo(w * 0.55, h * 0.12);
    pen.lineTo(w * 0.55, h * 0.9);
    pen.stroke();
    for (let i = 0; i < 3; i += 1) {
      pen.beginPath();
      pen.moveTo(w * 0.6, h * (0.55 + i * 0.12));
      pen.lineTo(w * 0.94, h * (0.55 + i * 0.12));
      pen.stroke();
    }
    pen.fillStyle = '#1F4E8C';
    pen.fillRect(w * 0.8, h * 0.08, w * 0.13, h * 0.24);
    pen.fillStyle = '#F4F0E0';
    pen.fillRect(w * 0.845, h * 0.13, w * 0.04, h * 0.15);
    pen.strokeStyle = 'rgba(30,40,90,0.85)';
    pen.lineWidth = 1.6;
    for (let i = 0; i < 5; i += 1) scrawl(pen, w * 0.06, h * (0.28 + i * 0.12), w * 0.44, 12, i * 3.1);
  });
  solid(card, new THREE.PlaneGeometry(0.148, 0.105).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: front, toneMapped: false }), [0, 0.0004, 0]);
  solid(card, new THREE.PlaneGeometry(0.148, 0.105).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: back, toneMapped: false }), [0, -0.0004, 0]);
  return { card };
}

// The fourth Doctor's scarf in its stripes, hung over a peg of a bentwood stand with his hat on
// top, the rest of it heaped on the floor. In the stand's coordinates: +x is the peg it hangs from.
const STRIPES = [['#5A2A40', 5], ['#C4943A', 3], ['#9C4A2A', 4], ['#6A7034', 2], ['#8E6070', 5], ['#A89470', 2], ['#5A2A40', 3], ['#D0A848', 4], ['#4E5A30', 3], ['#9C4A2A', 2], ['#8E6070', 3], ['#B8A07A', 4]];
function ribbon(points, ups, width, thick, material) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const length = curve.getLength();
  const segs = Math.round(length / 0.05);
  const sides = 5;
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  const along = new THREE.Vector3();
  const up = new THREE.Vector3();
  const wide = new THREE.Vector3();
  const face = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPoint(u, c);
    curve.getTangent(u, along);
    const k = u * (ups.length - 1);
    const a = ups[Math.floor(k)];
    const b = ups[Math.min(ups.length - 1, Math.floor(k) + 1)];
    up.set(...a).lerp(new THREE.Vector3(...b), k - Math.floor(k)).normalize();
    wide.crossVectors(along, up).normalize();
    face.crossVectors(wide, along).normalize();
    for (let j = 0; j <= sides; j += 1) {
      const t = (j / sides) * TAU;
      const p = c.clone().addScaledVector(wide, Math.cos(t) * width * 0.5).addScaledVector(face, Math.sin(t) * thick * 0.5);
      position.push(p.x, p.y, p.z);
      uv.push(j / sides, (u * length) / 1.5);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return { mesh: new THREE.Mesh(geometry, material), curve };
}

// The bentwood stand: a turned pole on three curved feet, four pegs near the top, a knob on each.
function stand(group, mats) {
  const wood = std('#5A3820', { rough: 0.5, metal: 0.05, flat: false });
  solid(group, new THREE.CylinderGeometry(0.019, 0.024, 1.78, 10), wood, [0, 0.89, 0]);
  solid(group, new THREE.SphereGeometry(0.03, 10, 8), wood, [0, 1.79, 0]);
  for (let i = 0; i < 3; i += 1) {
    const a = (i * TAU) / 3 + Math.PI / 6;
    const out = (r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
    tube(group, [out(0.01, 0.34), out(0.08, 0.16), out(0.2, 0.04), out(0.3, 0.012)], 0.014, wood, 10, 6);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i * TAU) / 4;
    const out = (r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
    tube(group, [out(0.015, 1.52), out(0.08, 1.56), out(0.125, 1.62), out(0.115, 1.665)], 0.008, wood, 8, 5);
    solid(group, new THREE.SphereGeometry(0.012, 6, 5), mats.brass, out(0.112, 1.672));
  }
}

function scarf(group) {
  const stripes = canvasTex(8, 256, (pen, w, h) => {
    const total = STRIPES.reduce((sum, [, n]) => sum + n, 0);
    let y = 0;
    for (const [color, n] of STRIPES) {
      pen.fillStyle = color;
      pen.fillRect(0, y, w, (n / total) * h + 1);
      y += (n / total) * h;
    }
    pen.fillStyle = 'rgba(0,0,0,0.12)';
    for (let k = 0; k < h; k += 3) pen.fillRect(0, k, w, 1);
  });
  stripes.wrapT = THREE.RepeatWrapping;
  const wool = std('#FFFFFF', { rough: 0.98, flat: false, side: THREE.DoubleSide });
  wool.map = stripes;
  const Z = [0, 0, 1];
  const B = [0, 0, -1];
  const U = [0, 1, 0];
  // Down the front from its end to the peg, over it, down the back to the floor, and folded back
  // and forth there between two of the stand's feet.
  const points = [
    [0.15, 0.6, 0.05], [0.14, 1.0, 0.045], [0.135, 1.42, 0.035], [0.128, 1.62, 0.02], [0.12, 1.665, 0], [0.128, 1.62, -0.022],
    [0.135, 1.2, -0.04], [0.15, 0.6, -0.06], [0.16, 0.16, -0.1], [0.17, 0.03, -0.27], [0.05, 0.035, -0.46], [0.1, 0.06, -0.6],
    [0.32, 0.07, -0.5], [0.36, 0.085, -0.34], [0.18, 0.09, -0.38], [0.02, 0.07, -0.54], [-0.1, 0.035, -0.7], [-0.06, 0.02, -0.86],
  ];
  const T = [0.35, 1, 0.1];
  const ups = [Z, Z, Z, Z, U, B, B, B, B, U, U, T, U, T, U, U, U, U];
  const { mesh, curve } = ribbon(points, ups, 0.2, 0.024, wool);
  group.add(mesh);
  // A fringe of loose wool at each end.
  const pile = heap(group);
  const strand = new THREE.BoxGeometry(0.008, 0.004, 0.07);
  for (const [u, sign] of [[0, -1], [1, 1]]) {
    const at = curve.getPoint(u);
    const along = curve.getTangent(u).multiplyScalar(sign);
    const wide = new THREE.Vector3().crossVectors(along, new THREE.Vector3(...(u ? U : Z))).normalize();
    for (let k = 0; k < 9; k += 1) {
      const p = at.clone().addScaledVector(wide, (k / 8 - 0.5) * 0.18).addScaledVector(along, 0.035);
      const turn = new THREE.Object3D();
      turn.lookAt(along);
      pile.put(wool, strand, p.toArray(), [turn.rotation.x, turn.rotation.y, turn.rotation.z]);
    }
  }
  pile.done();
  return { mesh };
}

// The hat: brown felt, a deep crown and a wide brim. Not a fez.
function hat(group) {
  const felt = std('#634330', { rough: 0.95, flat: false, side: THREE.DoubleSide });
  const brim = lathe([[0, 0.14], [0.035, 0.135], [0.055, 0.118], [0.08, 0.13], [0.1, 0.118], [0.108, 0.07], [0.112, 0.02], [0.115, 0], [0.165, -0.006], [0.2, 0], [0.212, 0.016]], 18);
  solid(group, brim, felt);
  solid(group, lathe([[0.1135, 0], [0.1125, 0.032]], 18), std('#2A1A10', { rough: 0.8, flat: false, side: THREE.DoubleSide }));
}

// The fez: red felt, a blunt cone a little longer than it is wide, its top edge rubbed round and its foot turned in
// over a leather band; from the stalk in the middle of its top a black silk cord runs over the edge to a tassel,
// which hangs from there by itself. Gives back the tassel, to swing.
function fez(group) {
  const felt = std('#FFFFFF', { rough: 0.97, flat: false });
  felt.map = canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#96101A';
    pen.fillRect(0, 0, w, h);
    // Its nap, brushed downward, and the pressing of the block in it.
    const chance = (k) => { const x = Math.sin(k * 127.1 + 31.7) * 43758.5453; return x - Math.floor(x); };
    for (let k = 0; k < 9000; k += 1) {
      pen.fillStyle = k % 3 ? 'rgba(60,0,6,0.13)' : 'rgba(255,96,84,0.1)';
      pen.fillRect(chance(k) * w, chance(k + 0.5) * h, 1, 2 + (k % 5));
    }
    for (let k = 0; k < 26; k += 1) {
      const [x, y, r] = [(k * 197) % w, (k * 83) % h, 26 + ((k * 31) % 44)];
      const soft = pen.createRadialGradient(x, y, 0, x, y, r);
      soft.addColorStop(0, k % 2 ? 'rgba(70,0,8,0.16)' : 'rgba(255,90,80,0.09)');
      soft.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = soft;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    // (v runs from its foot, at the picture's bottom, over the edge to the middle of its top.)
    const foot = pen.createLinearGradient(0, h, 0, h * 0.9);
    foot.addColorStop(0, 'rgba(40,0,4,0.6)');
    foot.addColorStop(1, 'rgba(40,0,4,0)');
    pen.fillStyle = foot;
    pen.fillRect(0, h * 0.9, w, h * 0.1);
  });
  felt.map.wrapS = THREE.RepeatWrapping;
  felt.bumpMap = felt.map;
  felt.bumpScale = 0.6;
  felt.emissive = new THREE.Color('#FFFFFF');
  felt.emissiveMap = felt.map;
  felt.emissiveIntensity = 0.1;
  const silk = std('#17131A', { rough: 0.36, flat: false, emissive: '#0A070B' });
  const body = new THREE.Group();
  body.scale.set(0.95, 1, 1.05);
  group.add(body);
  solid(body, lathe([[0.084, 0.003], [0.0868, 0], [0.0876, 0.0025], [0.087, 0.008], [0.0795, 0.05], [0.0715, 0.092], [0.069, 0.1065], [0.0672, 0.1115], [0.0635, 0.1142], [0.056, 0.115], [0.03, 0.1138], [0.0001, 0.1134]], 48), felt);
  solid(body, lathe([[0.066, 0.1], [0.0815, 0.03], [0.084, 0.003]], 32), std('#3A2014', { rough: 0.6, flat: false }));
  const pile = heap(group);
  const [way, edge] = [-0.42, 0.0695];
  const out = (r, y) => [Math.sin(way) * r * 0.95, y, Math.cos(way) * r * 1.05];
  const cord = (points, segs) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, 0.0017, 5);
  pile.put(silk, new THREE.CylinderGeometry(0.0022, 0.0034, 0.009, 8), [0, 0.1175, 0]);
  pile.put(silk, new THREE.SphereGeometry(0.0034, 8, 6), [0, 0.122, 0]);
  pile.put(silk, cord([[0, 0.119, 0], out(0.008, 0.1162), out(0.034, 0.1158), out(0.06, 0.1168), out(edge + 0.0005, 0.1125)], 16), [0, 0, 0]);
  pile.done();
  // The tassel, about the point on the edge it hangs from: cord, knot, a bound neck and its loose threads.
  const tassel = new THREE.Group();
  tassel.position.set(...out(edge + 0.0005, 0.1125));
  tassel.rotation.y = way;
  group.add(tassel);
  const threads = heap(tassel);
  // (Lying down the felt, which leans out from under it.)
  const down = (y, more = 0) => 0.0025 + -y * 0.176 + more;
  threads.put(silk, cord([[0, 0, 0], [0, -0.008, down(-0.008, 0.001)], [0.0008, -0.026, down(-0.026, 0.001)], [0, -0.044, down(-0.044, 0.002)]], 8), [0, 0, 0]);
  const hang = down(-0.05, 0.0045);
  threads.put(silk, new THREE.SphereGeometry(0.0052, 10, 8), [0, -0.047, hang]);
  threads.put(silk, lathe([[0.003, -0.05], [0.0062, -0.0535], [0.0066, -0.058], [0.0048, -0.0612], [0.0048, -0.0635], [0.0064, -0.068], [0.0076, -0.09], [0.0078, -0.103], [0.001, -0.106]].reverse(), 10), [0, 0, hang]);
  for (let k = 0; k < 26; k += 1) {
    const a = (k * TAU) / 26;
    const spread = 0.0088 + 0.0016 * Math.sin(k * 5.1);
    const long = 0.112 + 0.004 * Math.sin(k * 3.7);
    const at = (r, y) => new THREE.Vector3(Math.sin(a) * r, -y, hang + Math.max(Math.cos(a) * r, -0.0045) + (y - 0.06) * 0.1);
    threads.put(silk, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([at(0.0052, 0.0625), at(0.0078, 0.074), at(spread, 0.092), at(spread * 1.04 + 0.0006 * Math.sin(k * 9), long)]), 3, 0.00115, 3), [0, 0, 0]);
  }
  threads.done();
  return { tassel };
}

// A cricket ball: red leather and its seam.
function cricketBall(group) {
  const R = 0.036;
  solid(group, new THREE.SphereGeometry(R, 14, 10), std('#8E1C16', { rough: 0.55, metal: 0.05, flat: false }), [0, R, 0]);
  solid(group, new THREE.TorusGeometry(R * 1.01, 0.0024, 4, 28).rotateY(Math.PI / 2), std('#E2D2B0', { rough: 0.8 }), [0, R, 0]);
}

// Pencil sketches of the finds, for the journal, each drawn in a box `s` wide about (x, y).
const pencil = (pen, width = 1.6) => {
  pen.strokeStyle = 'rgba(52,44,36,0.85)';
  pen.fillStyle = 'rgba(52,44,36,0.85)';
  pen.lineWidth = width;
};
const SKETCH = {
  tool(pen, x, y, s) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(-0.6);
    pen.strokeRect(-s * 0.36, -s * 0.05, s * 0.6, s * 0.1);
    for (let k = 0; k < 6; k += 1) pen.strokeRect(-s * 0.28 + k * s * 0.05, -s * 0.06, s * 0.025, s * 0.12);
    pen.beginPath();
    pen.moveTo(s * 0.24, -s * 0.07);
    pen.lineTo(s * 0.36, -s * 0.03);
    pen.moveTo(s * 0.24, s * 0.07);
    pen.lineTo(s * 0.36, s * 0.03);
    pen.stroke();
    ring(pen, s * 0.37, 0, s * 0.03);
    pen.restore();
  },
  psychic(pen, x, y, s) {
    pen.strokeRect(x - s * 0.38, y - s * 0.16, s * 0.36, s * 0.3);
    pen.strokeRect(x + s * 0.02, y - s * 0.16, s * 0.36, s * 0.3);
    pen.strokeRect(x + s * 0.06, y - s * 0.12, s * 0.28, s * 0.22);
    scrawl(pen, x + s * 0.09, y, s * 0.22, s * 0.06, 2);
  },
  glasses(pen, x, y, s) {
    for (const k of [-1, 1]) pen.strokeRect(x + k * s * 0.2 - s * 0.15, y - s * 0.09, s * 0.3, s * 0.18);
    pen.beginPath();
    pen.moveTo(x - s * 0.05, y - s * 0.04);
    pen.lineTo(x + s * 0.05, y - s * 0.04);
    pen.moveTo(x - s * 0.35, y - s * 0.06);
    pen.lineTo(x - s * 0.45, y + s * 0.02);
    pen.moveTo(x + s * 0.35, y - s * 0.06);
    pen.lineTo(x + s * 0.45, y + s * 0.02);
    pen.stroke();
  },
  fobwatch(pen, x, y, s) {
    ring(pen, x, y + s * 0.04, s * 0.26);
    gallifreyan(pen, x, y + s * 0.04, s * 0.2, 'rgba(52,44,36,0.7)', 3);
    pencil(pen);
    pen.strokeRect(x - s * 0.03, y - s * 0.28, s * 0.06, s * 0.06);
    ring(pen, x, y - s * 0.33, s * 0.04);
  },
  postcard(pen, x, y, s) {
    pen.strokeRect(x - s * 0.38, y - s * 0.24, s * 0.76, s * 0.48);
    ring(pen, x + s * 0.12, y - s * 0.06, s * 0.07);
    ring(pen, x + s * 0.26, y - s * 0.01, s * 0.04);
    pen.beginPath();
    pen.moveTo(x - s * 0.38, y + s * 0.1);
    pen.lineTo(x + s * 0.38, y + s * 0.1);
    pen.stroke();
  },
  scarf(pen, x, y, s) {
    pen.beginPath();
    pen.moveTo(x - s * 0.1, y - s * 0.38);
    pen.bezierCurveTo(x + s * 0.4, y - s * 0.2, x - s * 0.45, y + s * 0.1, x + s * 0.2, y + s * 0.38);
    pen.lineWidth = s * 0.1;
    pen.stroke();
    pencil(pen);
    for (let k = 0; k < 7; k += 1) {
      const u = k / 7;
      pen.beginPath();
      pen.moveTo(x - s * 0.15 + u * s * 0.3, y - s * 0.3 + u * s * 0.6);
      pen.lineTo(x - s * 0.05 + u * s * 0.3, y - s * 0.26 + u * s * 0.6);
      pen.stroke();
    }
  },
  hat(pen, x, y, s) {
    pen.beginPath();
    pen.ellipse(x, y + s * 0.1, s * 0.4, s * 0.08, 0, 0, TAU);
    pen.moveTo(x - s * 0.22, y + s * 0.06);
    pen.quadraticCurveTo(x - s * 0.22, y - s * 0.26, x, y - s * 0.22);
    pen.quadraticCurveTo(x + s * 0.22, y - s * 0.26, x + s * 0.22, y + s * 0.06);
    pen.stroke();
  },
  fez(pen, x, y, s) {
    pen.beginPath();
    pen.moveTo(x - s * 0.26, y + s * 0.2);
    pen.lineTo(x - s * 0.19, y - s * 0.2);
    pen.quadraticCurveTo(x, y - s * 0.26, x + s * 0.19, y - s * 0.2);
    pen.lineTo(x + s * 0.26, y + s * 0.2);
    pen.quadraticCurveTo(x, y + s * 0.28, x - s * 0.26, y + s * 0.2);
    pen.moveTo(x, y - s * 0.24);
    pen.quadraticCurveTo(x + s * 0.2, y - s * 0.3, x + s * 0.25, y - s * 0.12);
    pen.lineTo(x + s * 0.27, y + s * 0.02);
    for (const k of [-1, 0, 1]) { pen.moveTo(x + s * 0.27, y + s * 0.02); pen.lineTo(x + s * (0.28 + k * 0.03), y + s * 0.16); }
    pen.stroke();
  },
  cricket(pen, x, y, s) {
    ring(pen, x, y, s * 0.24);
    pen.beginPath();
    pen.ellipse(x, y, s * 0.08, s * 0.24, 0, 0, TAU);
    pen.stroke();
  },
  journal(pen, x, y, s) {
    pen.strokeRect(x - s * 0.24, y - s * 0.32, s * 0.48, s * 0.64);
    pen.strokeRect(x - s * 0.18, y - s * 0.26, s * 0.36, s * 0.52);
    scrawl(pen, x - s * 0.14, y - s * 0.06, s * 0.28, s * 0.06, 5);
    scrawl(pen, x - s * 0.14, y + s * 0.06, s * 0.28, s * 0.06, 8);
  },
  banana(pen, x, y, s) {
    pen.beginPath();
    pen.arc(x, y - s * 0.3, s * 0.5, 0.55, Math.PI - 0.55);
    pen.arc(x, y - s * 0.45, s * 0.52, Math.PI - 0.65, 0.65, true);
    pen.closePath();
    pen.stroke();
  },
  duck(pen, x, y, s) {
    pen.beginPath();
    pen.ellipse(x, y + s * 0.08, s * 0.3, s * 0.15, 0, 0, TAU);
    pen.stroke();
    ring(pen, x + s * 0.18, y - s * 0.14, s * 0.11);
    pen.beginPath();
    pen.moveTo(x + s * 0.28, y - s * 0.14);
    pen.lineTo(x + s * 0.4, y - s * 0.11);
    pen.lineTo(x + s * 0.28, y - s * 0.09);
    pen.stroke();
    disc(pen, x + s * 0.2, y - s * 0.17, s * 0.015);
  },
  writing(pen, x, y, s) {
    gallifreyan(pen, x, y, s * 0.32, 'rgba(52,44,36,0.8)', 6);
  },
  diary(pen, x, y, s) {
    pen.strokeRect(x - s * 0.22, y - s * 0.32, s * 0.44, s * 0.64);
    for (let row = 0; row < 3; row += 1) for (const k of [-1, 1]) pen.strokeRect(x + k * s * 0.09 - s * 0.06, y - s * 0.24 + row * s * 0.17, s * 0.12, s * 0.12);
  },
};

// The finds made, remembered in this browser where it can. A browser that keeps nothing still
// keeps them until the page is left.
function remembered() {
  try {
    const kept = JSON.parse(globalThis.window?.localStorage?.getItem(KEEP) ?? '[]');
    return new Set(Array.isArray(kept) ? kept.filter((id) => EGGS.some(([find]) => find === id)) : []);
  } catch {
    return new Set();
  }
}
function remember(found) {
  try {
    globalThis.window?.localStorage?.setItem(KEEP, JSON.stringify([...found]));
  } catch {
    // Kept for this visit only.
  }
}

// The journal's two open pages: the blue box and the finds, a sketch in each box for a find made
// and an empty box for one still to find. When every one is in, the lamp on the blue box is lit.
const PAGE = [512, 692];
function drawLeft(pen, w, h, found) {
  paper(pen, w, h);
  const all = found.size === EGGS.length;
  if (all) {
    const lamp = pen.createRadialGradient(w * 0.5, h * 0.06, 0, w * 0.5, h * 0.06, w * 0.16);
    lamp.addColorStop(0, 'rgba(255,214,90,0.95)');
    lamp.addColorStop(0.4, 'rgba(255,200,80,0.4)');
    lamp.addColorStop(1, 'rgba(255,200,80,0)');
    pen.fillStyle = lamp;
    pen.fillRect(0, 0, w, h * 0.2);
  }
  sketchBox(pen, w * 0.5, h * 0.36, h * 0.27);
  pen.fillStyle = 'rgba(52,44,36,0.8)';
  pen.font = 'italic 500 30px Georgia, serif';
  pen.textAlign = 'center';
  pen.fillText('the blue box', w / 2, h * 0.42);
  slots(pen, w, h, found, EGGS.slice(0, 6), h * 0.47);
}
function drawRight(pen, w, h, found) {
  paper(pen, w, h);
  slots(pen, w, h, found, EGGS.slice(6), h * 0.05);
  pen.fillStyle = 'rgba(52,44,36,0.85)';
  pen.font = 'italic 500 30px Georgia, serif';
  pen.textAlign = 'center';
  const all = found.size === EGGS.length;
  pen.fillText(all ? 'Every impossible thing.' : `${found.size} of ${EGGS.length} impossible things`, w / 2, h * 0.94);
}
// Six to a page, two across and three down, from `top`.
function slots(pen, w, h, found, finds, top) {
  const cell = [w * 0.42, h * 0.142];
  finds.forEach(([id, , , label], k) => {
    const x = w * (0.29 + (k % 2) * 0.42);
    const y = top + cell[1] * (Math.floor(k / 2) + 0.5);
    pencil(pen, 1.4);
    if (!found.has(id)) {
      pen.setLineDash([6, 6]);
      pen.strokeRect(x - cell[0] * 0.42, y - cell[1] * 0.42, cell[0] * 0.84, cell[1] * 0.84);
      pen.setLineDash([]);
      return;
    }
    pencil(pen, 2.2);
    SKETCH[id]?.(pen, x, y - cell[1] * 0.1, cell[1] * 0.95);
    pen.fillStyle = 'rgba(40,36,60,0.85)';
    pen.font = 'italic 500 17px Georgia, serif';
    pen.textAlign = 'center';
    pen.fillText(label.split('.')[0], x, y + cell[1] * 0.42);
  });
}

// The Journal of Impossible Things: a brown book of John Smith's dreams, its title on the cover;
// open, the blue box on the left page and the finds on both.
function journal(group, found) {
  const W = 0.17;
  const D = 0.23;
  const leather = std('#5A3A22', { rough: 0.8 });
  solid(group, new THREE.BoxGeometry(W, 0.004, D), leather, [0, 0.002, 0]);
  solid(group, new THREE.BoxGeometry(W - 0.008, 0.028, D - 0.008), std('#E6DCC2', { rough: 0.95 }), [0.002, 0.018, 0]);
  solid(group, new THREE.BoxGeometry(0.006, 0.036, D), leather, [-W / 2, 0.018, 0]);
  const right = canvasTex(PAGE[0], PAGE[1], (pen, w, h) => drawRight(pen, w, h, found));
  solid(group, new THREE.PlaneGeometry(W - 0.012, D - 0.012).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: right, toneMapped: false }), [0.002, 0.0325, 0]);
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, 0.018, 0);
  group.add(hinge);
  solid(hinge, new THREE.BoxGeometry(W, 0.004, D), leather, [W / 2, 0.016, 0]);
  const cover = canvasTex(256, 346, (pen, w, h) => {
    pen.fillStyle = '#5A3A22';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 60; i += 1) pen.fillRect((i * 41) % w, (i * 67) % h, 6, 3);
    pen.strokeStyle = '#C8A050';
    pen.lineWidth = 3;
    pen.strokeRect(14, 14, w - 28, h - 28);
    pen.fillStyle = '#E8CC88';
    pen.textAlign = 'center';
    pen.font = `italic 600 30px Georgia, "Times New Roman", serif`;
    pen.fillText('A Journal of', w / 2, h * 0.36);
    pen.font = `italic 700 34px Georgia, "Times New Roman", serif`;
    pen.fillText('Impossible', w / 2, h * 0.48);
    pen.fillText('Things', w / 2, h * 0.59);
  });
  solid(hinge, new THREE.PlaneGeometry(W - 0.004, D - 0.004).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cover, toneMapped: false }), [W / 2, 0.0182, 0]);
  const left = canvasTex(PAGE[0], PAGE[1], (pen, w, h) => drawLeft(pen, w, h, found));
  solid(hinge, new THREE.PlaneGeometry(W - 0.012, D - 0.012).rotateX(Math.PI / 2).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: left, toneMapped: false }), [W / 2, 0.0138, 0]);
  return { hinge, open: 0, pages: [left, right], drawn: -1 };
}

// Draw the journal's pages again with the finds made so far.
function turnPages(f, found) {
  if (f.drawn === found.size) return;
  f.drawn = found.size;
  const [left, right] = f.pages;
  const redraw = (texture, draw) => {
    const pen = texture.image?.getContext?.('2d');
    if (!pen) return;
    draw(pen, texture.image.width, texture.image.height, found);
    texture.needsUpdate = true;
  };
  redraw(left, drawLeft);
  redraw(right, drawRight);
}

// A diary in TARDIS blue, its cover panelled like the box's doors. Open, its first page says only
// one thing.
function diary(group) {
  const W = 0.12;
  const D = 0.17;
  const blue = std('#1B3A6B', { rough: 0.6 });
  solid(group, new THREE.BoxGeometry(W, 0.004, D), blue, [0, 0.002, 0]);
  solid(group, new THREE.BoxGeometry(W - 0.006, 0.02, D - 0.006), std('#EDE4CC', { rough: 0.95 }), [0.002, 0.014, 0]);
  solid(group, new THREE.BoxGeometry(0.005, 0.026, D), blue, [-W / 2, 0.013, 0]);
  const page = canvasTex(192, 272, (pen, w, h) => {
    paper(pen, w, h, '#F2EBD8');
    pen.fillStyle = 'rgba(30,40,90,0.9)';
    pen.font = 'italic 600 40px Georgia, serif';
    pen.textAlign = 'center';
    pen.fillText('Spoilers.', w / 2, h * 0.48);
    pen.strokeStyle = 'rgba(30,40,90,0.5)';
    pen.lineWidth = 1.2;
    for (let i = 0; i < 4; i += 1) scrawl(pen, w * 0.14, h * (0.66 + i * 0.07), w * 0.72, 9, i * 4.1);
  });
  solid(group, new THREE.PlaneGeometry(W - 0.01, D - 0.01).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: page, toneMapped: false }), [0.002, 0.0245, 0]);
  const hinge = new THREE.Group();
  hinge.position.set(-W / 2, 0.013, 0);
  group.add(hinge);
  solid(hinge, new THREE.BoxGeometry(W, 0.004, D), blue, [W / 2, 0.0135, 0]);
  const cover = canvasTex(192, 272, (pen, w, h) => {
    pen.fillStyle = '#1B3A6B';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#2E5A9A';
    pen.lineWidth = 5;
    for (let row = 0; row < 4; row += 1) for (const k of [0, 1]) pen.strokeRect(w * (0.14 + k * 0.38), h * (0.12 + row * 0.2), w * 0.34, h * 0.16);
    pen.fillStyle = '#DCE8F4';
    for (const k of [0, 1]) for (let c = 0; c < 2; c += 1) for (let r = 0; r < 2; r += 1) pen.fillRect(w * (0.17 + k * 0.38 + c * 0.15), h * (0.14 + r * 0.065), w * 0.12, h * 0.05);
  });
  solid(hinge, new THREE.PlaneGeometry(W - 0.004, D - 0.004).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cover, toneMapped: false }), [W / 2, 0.0157, 0]);
  return { hinge, open: 0 };
}

// A banana, ripe, its five faces showing: a curve thick in the middle, a stalk and a dark tip.
function banana(group) {
  const segs = 16;
  const sides = 5;
  const position = [];
  const index = [];
  for (let i = 0; i <= segs; i += 1) {
    const s = i / segs;
    const a = (s - 0.5) * 1.5;
    const c = [0.13 * Math.sin(a), 0.02 + 0.016 * (2 * s - 1) ** 2, 0.13 * (1 - Math.cos(a))];
    const r = 0.019 * Math.sin(Math.PI * (0.06 + s * 0.88)) ** 0.6;
    const out = [Math.sin(a), 0, -Math.cos(a)];
    for (let j = 0; j <= sides; j += 1) {
      const t = (j / sides) * TAU;
      position.push(c[0] + out[0] * Math.cos(t) * r, c[1] + Math.sin(t) * r, c[2] + out[2] * Math.cos(t) * r);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  solid(group, geometry, std('#F0CC38', { rough: 0.6 }));
  const end = 0.75;
  solid(group, new THREE.CylinderGeometry(0.004, 0.006, 0.03, 6).rotateZ(-Math.PI / 2).rotateY(-end), std('#5A6A2A', { rough: 0.8 }), [0.13 * Math.sin(end) + 0.014 * Math.cos(end), 0.036, 0.13 * (1 - Math.cos(end)) + 0.014 * Math.sin(end)]);
  solid(group, new THREE.SphereGeometry(0.005, 6, 4), std('#2A1E12', { rough: 0.8 }), [-0.13 * Math.sin(end) - 0.002, 0.036, 0.13 * (1 - Math.cos(end))]);
}

// A yellow rubber duck, afloat.
function duck(group) {
  const yellow = std('#F4C418', { rough: 0.45, flat: false });
  const orange = std('#F07A14', { rough: 0.5, flat: false });
  const black = std('#141414', { rough: 0.3, flat: false });
  const pile = heap(group);
  const round = new THREE.SphereGeometry(1, 12, 8);
  const small = new THREE.SphereGeometry(1, 8, 6);
  pile.put(yellow, round, [0, 0.022, -0.005], [0, 0, 0], [0.052, 0.04, 0.068]);
  pile.put(yellow, small, [0, 0.04, -0.056], [-0.7, 0, 0], [0.026, 0.018, 0.03]);
  pile.put(yellow, round, [0, 0.078, 0.036], [0, 0, 0], [0.034, 0.033, 0.033]);
  pile.put(orange, small, [0, 0.07, 0.07], [0.1, 0, 0], [0.02, 0.008, 0.022]);
  for (const side of [-1, 1]) {
    pile.put(black, small, [side * 0.018, 0.088, 0.058], [0, 0, 0], [0.0055, 0.0065, 0.0055]);
    pile.put(yellow, small, [side * 0.042, 0.035, -0.012], [0, side * 0.2, 0], [0.012, 0.022, 0.04]);
  }
  pile.done();
}

// Circular Gallifreyan in brass at the dead end of a corridor: a ring of words round a sentence,
// lit from within; a click turns the rings as the sentence reads itself again.
function writing(group, mats) {
  solid(group, new THREE.CircleGeometry(0.42, 36), std('#2E2016', { rough: 0.7, metal: 0.2 }), [0, 0, 0]);
  solid(group, new THREE.TorusGeometry(0.43, 0.022, 5, 32), mats.brass, [0, 0, 0.004]);
  const layer = (draw, at) => {
    const map = canvasTex(256, 256, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      draw(pen, w);
    });
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    return solid(group, new THREE.PlaneGeometry(0.8, 0.8), material, [0, 0, at]);
  };
  const outer = layer((pen, w) => {
    pen.strokeStyle = '#FFB848';
    pen.fillStyle = '#FFB848';
    pen.lineWidth = 3;
    ring(pen, w / 2, w / 2, w * 0.47);
    pen.lineWidth = 1.5;
    ring(pen, w / 2, w / 2, w * 0.43);
    for (let i = 0; i < 18; i += 1) {
      const a = (i * TAU) / 18;
      disc(pen, w / 2 + Math.cos(a) * w * 0.45, w / 2 + Math.sin(a) * w * 0.45, i % 3 ? 2 : 4);
    }
  }, 0.006);
  const words = layer((pen, w) => {
    for (let i = 0; i < 6; i += 1) {
      const a = (i * TAU) / 6;
      gallifreyan(pen, w / 2 + Math.cos(a) * w * 0.3, w / 2 + Math.sin(a) * w * 0.3, w * 0.1, '#FFC860', i + 2);
    }
  }, 0.008);
  const heart = layer((pen, w) => gallifreyan(pen, w / 2, w / 2, w * 0.17, '#FFD890', 7), 0.01);
  return { layers: [outer, words, heart] };
}

///////////////
// Building
///////////////

export function build({ scene, zones, mats, parts }) {
  const finds = {};
  const found = remembered();
  const where = Object.fromEntries(EGGS.map(([id, area, name]) => [id, { at: spot(area, name), zone: zones[areaOf(area).zone] }]));

  // The psychic paper lies on the clear plates of the console's panel its anchor is over, clear of
  // its dial, sliders and lamps.
  const panel = panelAt(where.psychic.at);
  const onPanel = ([x, z, turn], lift) => panel.clone()
    .multiply(new THREE.Matrix4().makeTranslation(x, lift, z))
    .multiply(new THREE.Matrix4().makeRotationY(turn));
  // The Doctors' sonic screwdrivers, each in the pocket of its own outfit in the wardrobe.
  finds.tool = pocketed({ scene, zones, home: where.tool.zone, parts });
  {
    const group = find(where.psychic.zone, 'psychic', [0, 0, 0], 0, [0.11, 0.03, 0.08]);
    onPanel(PAPER_ON, 0.003).decompose(group.position, group.quaternion, group.scale);
    finds.psychic = { ...psychic(group), group, rest: { p: group.position.clone(), q: group.quaternion.clone() } };
  }

  // The 3D glasses on the jump seat's right-hand cushion, as it faces the console.
  {
    const seat = new THREE.Matrix4().makeRotationY(Math.atan2(-BENCH[0], -BENCH[1])).setPosition(BENCH[0], 0, BENCH[1]);
    const at = new THREE.Vector3(0.42, 0.565, 0.06).applyMatrix4(seat);
    const turn = Math.atan2(-BENCH[0], -BENCH[1]) + 0.35;
    const group = find(where.glasses.zone, 'glasses', at.toArray(), turn, [0.17, 0.05, 0.1]);
    const made = glasses(group);
    finds.glasses = { group, ...made, turn };
    restGlasses(finds.glasses);
  }

  // The fob watch and the postcard on the bedside table.
  {
    const { at, zone } = where.fobwatch;
    finds.fobwatch = fobWatch(find(zone, 'fobwatch', at, 0.5, [0.09, 0.03, 0.09]), zone, at);
    finds.postcard = postcard(find(zone, 'postcard', [at[0] + 0.15, at[1], at[2] + 0.04], -0.25, [0.16, 0.03, 0.12]));
  }

  // The scarf and the hat on their stand, on the wardrobe's gallery, turned so the long end of
  // the scarf hangs flat toward the room's middle and the rest is heaped on the gallery floor.
  {
    const { at, zone } = where.scarf;
    const floor = areaOf('wardrobe').anchors.gallery.at[1];
    const centre = areaOf('wardrobe').origin;
    const turn = Math.atan2(at[0] - centre[0], at[2] - centre[2]);
    const base = new THREE.Group();
    base.position.set(at[0], floor, at[2]);
    base.rotation.y = turn;
    zone.add(base);
    stand(base, mats);
    const scarfGroup = find(base, 'scarf', [0, 0, 0], 0, [0.3, 1.6, 0.25]);
    scarfGroup.children[0].position.set(0.15, 0.8, -0.02);
    const pivot = new THREE.Group();
    pivot.position.set(0.12, 1.66, 0);
    scarfGroup.add(pivot);
    const hung = new THREE.Group();
    hung.position.set(-0.12, -1.66, 0);
    pivot.add(hung);
    scarf(hung);
    finds.scarf = { pivot };
    const hatGroup = find(base, 'hat', [0, 1.775, 0], 0.4, [0.4, 0.16, 0.4]);
    hatGroup.rotation.z = 0.12;
    hat(hatGroup);
    finds.hat = { group: hatGroup, y: 1.775, turn: 0.4 };
  }

  // The fez on its block beside the eleventh Doctor's clothes, on the wardrobe's ground floor; and the same on the
  // head of the figure in the wardrobe's mirror, while it is worn.
  {
    const { at, zone } = where.fez;
    const group = find(zone, 'fez', at, areaOf('wardrobe').anchors.fez.facing, [0.22, 0.17, 0.22]);
    const own = new THREE.Group();
    group.add(own);
    finds.fez = { group, own, tassels: [fez(own).tassel], from: new THREE.Vector3(), on: 0 };
    const figure = parts?.wardrobe?.figure;
    if (figure) {
      const worn = own.clone();
      worn.position.set(0, PLAN.eye + 0.036, 0.012);
      worn.scale.setScalar(1.14);                      // over the figure's hair
      worn.rotation.set(0.1, Math.PI, 0.07);
      worn.visible = false;
      worn.traverse((each) => each.layers.set(1));     // the layer only that mirror draws (areas/wardrobe.js SEEN)
      figure.body.add(worn);
      figure.fez = finds.fez.worn = worn;
      finds.fez.tassels.push(worn.children.find((each) => each.isGroup && each.position.y > 0.1));
      finds.fez.figure = figure;
    }
  }

  // The cricket ball against the foot of the west corridor's wall.
  {
    const { at, zone } = where.cricket;
    const group = find(zone, 'cricket', at, 0, [0.1, 0.08, 0.1]);
    cricketBall(group);
    const [a, b] = [HALLS.west[1], HALLS.west[2]];
    const run = Math.hypot(b[0] - a[0], b[1] - a[1]);
    finds.cricket = { group, ball: group.children[1], seam: group.children[2], at, run: [(b[0] - a[0]) / run, (b[1] - a[1]) / run] };
  }

  // The journal and a banana on the library's reading table.
  {
    const { at, zone } = where.journal;
    finds.journal = journal(find(zone, 'journal', at, 0.12, [0.2, 0.05, 0.25]), found);
    const group = find(zone, 'banana', [at[0] + 0.3, at[1], at[2] + 0.12], -0.6, [0.28, 0.06, 0.12]);
    banana(group);
    finds.banana = { group, y: at[1], turn: -0.6 };
  }

  // The diary on its reading stand in the far corner of the library's gallery.
  {
    const { at, zone } = where.diary;
    finds.diary = diary(find(zone, 'diary', at, areaOf('library').anchors.diary.facing + Math.PI, [0.14, 0.04, 0.19]));
  }

  // The duck on the pool.
  {
    const { at, zone } = where.duck;
    const group = find(zone, 'duck', at, 0.8, [0.14, 0.12, 0.16]);
    duck(group);
    finds.duck = { group, at, spin: 0, hop: 0 };
  }

  // The writing on the blind end wall at the top of the stair, under its cold blue lamp, facing
  // back along the landing.
  {
    const { at, zone } = where.writing;
    const facing = areaOf('loopWest').anchors.stairTop.facing;
    const d = [-Math.sin(facing), -Math.cos(facing)];
    const group = find(zone, 'writing', [at[0] + d[0] * 0.66, at[1] + 1.55, at[2] + d[1] * 0.66], facing, [0.9, 0.9, 0.1]);
    group.children[0].position.y = 0;
    const halo = glow(zone, '#FFA030', 1.5, group.position.x - d[0] * 0.05, group.position.y, group.position.z - d[1] * 0.05, 0.3);
    finds.writing = { ...writing(group, mats), halo, glow: 0 };
  }

  // The cloister bell, and a carried find's light: one lamp, as the console room has no other
  // to spare. The bell comes first.
  const lamp = new THREE.PointLight('#FF2414', 0, 24, 1);
  const cloister = spot('console', 'cloister');
  lamp.position.set(...cloister);
  zones.console.add(lamp);
  // The walls and the dome go red with each stroke: a shell just inside them that darkens all
  // but the red of whatever lies beyond it, the floor of the room and the console within it.
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16), new THREE.MeshBasicMaterial({
    color: '#FF5040', side: THREE.BackSide, transparent: true, opacity: 0, premultipliedAlpha: true,
    blending: THREE.MultiplyBlending, depthWrite: false, fog: false, toneMapped: false,
  }));
  haze.position.set(0, 0.5, 0);
  haze.scale.set(10.2, 9.5, 10.2);
  haze.visible = false;
  zones.console.add(haze);
  return { finds, lamp, haze, cloister, found };
}

function restGlasses(f) {
  f.specs.position.set(0, 0.016, 0);
  f.specs.rotation.set(-Math.PI / 2 + 0.06, 0, 0);
  f.arms[0].rotation.y = -Math.PI / 2 + 0.06;
  f.arms[1].rotation.y = Math.PI / 2 - 0.06;
}

///////////////
// Working them
///////////////

// What a click does to each find, with `p` from 0 to 1. Each leaves its find at rest at p = 1.
const MOVES = {
  psychic(p, f, state) {
    f.open = state.on ? ease(p) : 1 - ease(p);
    f.hinge.rotation.z = AJAR + f.open * (Math.PI * 0.97 - AJAR);
    f.ink.opacity = Math.max(0, f.open * 2 - 1);
  },
  glasses(p, f, state, parts) {
    const a = hold(p, 0.28);
    if (a === 0) {
      restGlasses(f);
      return;
    }
    const eye = parts.finds.tool.eye;
    const world = f.group.position;
    const toward = eye.y > -50 ? Math.atan2(eye.x - world.x, eye.z - world.z) - f.turn : 0;
    f.specs.position.set(0, 0.016 + 0.32 * a, 0);
    f.specs.rotation.set((-Math.PI / 2 + 0.06) * (1 - a), toward * a, 0);
    f.arms[0].rotation.y = (-Math.PI / 2 + 0.06) * (1 - a);
    f.arms[1].rotation.y = (Math.PI / 2 - 0.06) * (1 - a);
  },
  fobwatch(p, f, state) {
    f.open = state.on ? ease(p) : 1 - ease(p);
    f.hinge.rotation.z = f.open * 1.95;
    f.dial.color.setScalar(0.35 + 0.9 * f.open);
  },
  postcard(p, f, state) {
    const k = state.on ? ease(p) : 1 - ease(p);
    f.card.rotation.x = k * Math.PI;
    f.card.position.y = 0.0012 + 0.07 * bump(p);
  },
  scarf(p, f) {
    const fade = (1 - p) ** 1.5;
    f.pivot.rotation.x = Math.sin(p * Math.PI * 5) * 0.07 * fade;
    f.pivot.rotation.z = Math.sin(p * Math.PI * 3) * 0.03 * fade;
  },
  hat(p, f) {
    const a = hold(p, 0.3);
    f.group.position.y = f.y + 0.16 * a;
    f.group.rotation.y = f.turn + ease(p) * TAU;
    f.group.rotation.z = 0.12 * (1 - a) - 0.25 * a;
  },
  // Up off its block, over the owner's eyes and onto their head, where only the mirror shows it; or back.
  fez(p, f, state, parts) {
    const k = f.on = state.on ? ease(p) : 1 - ease(p);
    const eye = parts.finds.tool.eye;
    const rest = f.group.position;
    if (eye.y > -50) f.from.set(eye.x - rest.x, eye.y + 0.34 - rest.y, eye.z - rest.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -f.group.rotation.y);
    f.own.position.copy(f.from).multiplyScalar(k);
    f.own.position.y += 0.12 * bump(k);
    f.own.rotation.y = k * Math.PI;
    f.own.visible = k < 0.97;
    if (f.worn) {
      f.worn.visible = k > 0.9;
      f.figure.hat.visible = !f.worn.visible && Boolean(f.figure.outfit?.hat);
    }
  },
  cricket(p, f) {
    const out = bump(p) * 0.6;
    f.group.position.set(f.at[0] + f.run[0] * out, f.at[1] + Math.abs(Math.sin(p * Math.PI * 3)) * 0.04 * (1 - p), f.at[2] + f.run[1] * out);
    f.ball.rotation.set(0, Math.atan2(f.run[0], f.run[1]), 0);
    f.ball.rotateX(out / 0.036);
    f.seam.rotation.copy(f.ball.rotation);
  },
  journal(p, f, state) {
    f.open = state.on ? ease(p) : 1 - ease(p);
    f.hinge.rotation.z = f.open * Math.PI;
  },
  diary(p, f, state) {
    f.open = state.on ? ease(p) : 1 - ease(p);
    f.hinge.rotation.z = f.open * Math.PI * 0.96;
  },
  banana(p, f) {
    f.group.position.y = f.y + bump(p) * 0.08;
    f.group.rotation.y = f.turn + ease(p) * TAU;
  },
  duck(p, f) {
    f.spin = ease(p) * TAU;
    f.hop = bump(p) * 0.035;
  },
  writing(p, f, state) {
    const k = state.count - 1 + ease(p);
    f.layers[1].rotation.z = (k * Math.PI) / 3;
    f.layers[2].rotation.z = (-k * Math.PI) / 6;
    f.glow = bump(p);
  },
};

// Working a find to its end is finding it: the journal gets its sketch. Any of the sonics is that find.
const made = (id) => (parts) => {
  if (!parts.found || parts.found.has(id)) return;
  parts.found.add(id);
  remember(parts.found);
};
export const controls = [...sonicControls(made('tool')), ...EGGS.filter(([id]) => id !== 'tool').map(([id, , , label]) => ({
  id: `find-${id}`,
  part: `find:${id}`,
  kind: 'find',
  label,
  seconds: SECONDS[id] ?? 1.2,
  ...(id === 'fez' ? { tip: (parts) => (parts?.finds?.fez?.on > 0.5 ? 'The fez: put it back' : label) } : {}),
  move(p, parts, state) {
    MOVES[id](p, parts.finds[id], state, parts);
    if (p >= 1) made(id)(parts);
  },
}))];

///////////////
// Every frame
///////////////

export function idle(t, parts, drive = {}, inner) {
  if (!parts?.finds) return;
  const { finds, lamp, haze, cloister } = parts;
  const ahead = carried(t, finds.tool, drive, inner);

  // The cloister bell: a stroke every 2.6 s, dying away, red through the whole room.
  if (drive.cloister) {
    const bell = toll(t);
    if (lamp.parent !== finds.tool.zones.console) finds.tool.zones.console.add(lamp);
    lamp.color.copy(RED);
    lamp.position.set(...cloister);
    lamp.distance = 26;
    lamp.intensity = 6 + 34 * bell;
    haze.visible = true;
    haze.material.opacity = 0.35 + 0.5 * bell;
  } else if (finds.tool.blend > 0.5 && drive.zone) {
    // Carried, its light goes with the owner into whatever zone they are in.
    const zone = finds.tool.zones[drive.zone] ?? finds.tool.home;
    if (lamp.parent !== zone) zone.add(lamp);
    lamp.color.copy(finds.tool.color);
    lamp.position.copy(ahead);
    lamp.distance = 5;
    lamp.intensity = 0.8 + 10 * finds.tool.buzz;
    haze.visible = false;
  } else {
    lamp.intensity = 0;
    haze.visible = false;
  }

  // The fob watch's light, rising while it is open.
  const watch = finds.fobwatch;
  watch.halo.material.opacity = watch.open * (0.7 + 0.2 * Math.sin(t * 3.1));
  watch.halo.scale.setScalar(0.1 + 0.26 * watch.open);
  watch.wisps.forEach((wisp, i) => {
    const rise = (t * 0.35 + i / watch.wisps.length) % 1;
    const a = t * 1.3 + i * 1.7 + rise * 4;
    wisp.position.set(watch.dialAt[0] + Math.cos(a) * (0.012 + rise * 0.05), watch.dialAt[1] + rise * 0.32, watch.dialAt[2] + Math.sin(a) * (0.012 + rise * 0.05));
    wisp.material.opacity = watch.open * (1 - rise) * 0.8;
  });

  // The fez's tassel stirs, and swings as whoever wears it turns.
  finds.fez.tassels.forEach((tassel, k) => { if (tassel) tassel.rotation.z = 0.03 * Math.sin(t * 1.3 + k) + (k || finds.fez.on > 0 ? 0.07 * Math.sin(t * 2.1) + finds.tool.turn * 0.5 : 0); });

  // The duck rides the ripples and drifts slowly round its anchor, once in a while coming in
  // near enough to the side by the door to be reached.
  const d = finds.duck;
  const lap = (t * TAU) / DRIFT;
  d.group.position.set(d.at[0] + Math.sin(lap) * 0.9, d.at[1] + Math.sin(t * 1.4) * 0.005 + d.hop, d.at[2] + Math.cos(lap) * 2.0);
  d.group.rotation.set(Math.sin(t * 1.1) * 0.05, Math.atan2(Math.cos(lap) * 0.9, -Math.sin(lap) * 2.0) + Math.sin(t * 0.6) * 0.25 + d.spin, Math.sin(t * 1.7) * 0.04);

  // The psychic paper says what the owner needs, and while open is held up to their eye.
  paperIdle(finds.psychic, drive, finds.tool.eye);

  // The journal keeps up with what has been found.
  turnPages(finds.journal, parts.found);

  // The writing breathes, and flares as it turns.
  const w = finds.writing;
  const shine = 0.85 + 0.1 * Math.sin(t * 0.9);
  for (const layer of w.layers) layer.material.opacity = Math.min(1, shine + w.glow);
  w.halo.material.opacity = 0.18 + 0.05 * Math.sin(t * 0.9) + 0.4 * w.glow;
}

// The psychic paper: what it says, and where it is held.
const lifted = new THREE.Vector3();
const toEye = new THREE.Vector3();
const across = new THREE.Vector3();
const upward = new THREE.Vector3();
const basis = new THREE.Matrix4();
const held = new THREE.Quaternion();
function paperIdle(f, drive, eye) {
  const sessions = drive.sessions ?? [];
  const waiting = sessions.find((entry) => entry.status === 'blocked');
  const working = sessions.filter((entry) => entry.status === 'working').length;
  const lines = waiting ? [waiting.name, 'is waiting for you'] : sessions.length ? [`${working} at work`, 'All quiet'] : ['All access.', 'The owner.'];
  const says = lines.join('|');
  if (says !== f.says) {
    f.says = says;
    const pen = f.words.image?.getContext?.('2d');
    if (pen) {
      write(pen, f.words.image.width, f.words.image.height, lines);
      f.words.needsUpdate = true;
    }
  }
  const k = ease(Math.min(1, Math.max(0, f.open)));
  if (k <= 0 || eye.y < -50) {
    f.group.position.copy(f.rest.p);
    f.group.quaternion.copy(f.rest.q);
    return;
  }
  lifted.copy(f.rest.p);
  lifted.y += LIFT * k;
  toEye.subVectors(eye, lifted).normalize();
  across.crossVectors(toEye, upward.set(0, 1, 0)).negate().normalize();
  upward.crossVectors(across, toEye);
  basis.makeBasis(across, toEye, upward);
  held.setFromRotationMatrix(basis);
  f.group.position.copy(lifted).addScaledVector(toEye, 0.12 * k);
  f.group.quaternion.copy(f.rest.q).slerp(held, k);
}
