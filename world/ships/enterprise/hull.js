// The USS Enterprise's hull: Constitution-class heavy cruiser, modelled on the USS Enterprise
// NCC-1701 (Star Trek, 1966-69). Nose toward +z.
//
// The hull is drawn in the real ship's metres and shrunk to fit the berth: 289 m long, it is 26 m
// long here. It cannot land, so it rests on a cradle under its engineering hull. Nobody walks
// aboard: the owner is beamed in from the transporter pad on the deck beside it, to the ship's
// rooms, which are built at true size (plan.js says how the two line up). Its measurements and
// the transporter's beam are exported for the files that build the inside.
import { THREE, std, basic, box, cyl, ball, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { strut } from '../../../storyboard/shipkit.js';
import { ground } from '../stock.js';

export const SCALE = 0.09;                          // model metres to one real metre
export const BOW = 13.65;                           // z of the saucer's leading edge
export const LEVEL = 7.8;                           // y of the saucer's middle
export const PAD = [8.2, 0, 11.4];                  // the transporter pad on the deck
export const STAND = [10.1, 0, 12.4];               // the pad's control stand
export const FLOOR = 8.4;                           // y of the bridge's floor, on top of the saucer
export const CORE = BOW - 63.5 * SCALE;             // z of the saucer's centre, under the bridge
export const RISE = 2.45;                           // the eye on the pad: standing height and the pad's top

export const LETTER = '"Futura", "Century Gothic", "Avenir Next", sans-serif';
export const INK = '#24272C';
export const LIGHTS = ['#E2412F', '#F2A03A', '#F5D85A', '#57C46E', '#3F8FE0', '#EDEBE2'];

// A fixed scatter: the same number every time for the same i.
export const hash = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

///////////////
// Shapes
///////////////

// Turns every face of a closed shape outward, since a face is drawn only from its front.
function outward(geometry) {
  const p = geometry.attributes.position;
  const index = geometry.index;
  const count = index ? index.count : p.count;
  const at = (i) => new THREE.Vector3().fromBufferAttribute(p, index ? index.getX(i) : i);
  let volume = 0;
  for (let i = 0; i < count; i += 3) volume += at(i).dot(at(i + 1).cross(at(i + 2)));
  if (volume < 0) {
    if (index) {
      for (let i = 0; i < count; i += 3) {
        const b = index.getX(i + 1);
        index.setX(i + 1, index.getX(i + 2));
        index.setX(i + 2, b);
      }
      index.needsUpdate = true;
    } else {
      for (let i = 0; i < count; i += 3) {
        const b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)];
        p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
        p.setXYZ(i + 2, ...b);
      }
      p.needsUpdate = true;
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

function solid(parent, geometry, material, shadow = true) {
  const mesh = new THREE.Mesh(outward(geometry), material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

// A shape turned about its own y axis from a profile of [radius, height] points.
const turned = (profile, segments) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);

// A skin stretched through rings of [x, y, z] points, each ring the same length, ends capped.
function loft(rings) {
  const out = [];
  const tri = (a, b, c) => out.push(...a, ...b, ...c);
  const n = rings[0].length;
  for (let i = 0; i + 1 < rings.length; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const k = (j + 1) % n;
      tri(rings[i][j], rings[i][k], rings[i + 1][k]);
      tri(rings[i][j], rings[i + 1][k], rings[i + 1][j]);
    }
  }
  const middle = (ring) => [0, 1, 2].map((axis) => ring.reduce((sum, point) => sum + point[axis], 0) / n);
  const [first, last] = [rings[0], rings[rings.length - 1]];
  const [a, b] = [middle(first), middle(last)];
  for (let j = 0; j < n; j += 1) {
    const k = (j + 1) % n;
    tri(a, first[k], first[j]);
    tri(b, last[j], last[k]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return geometry;
}

// A rounded section: n = 2 is an ellipse, larger n squares it off.
const bend = (v, n) => Math.sign(v) * Math.abs(v) ** (2 / n);
function oval(count, across, up, n) {
  return Array.from({ length: count }, (_, k) => {
    const turn = (k / count) * Math.PI * 2;
    return [across * bend(Math.cos(turn), n), up * bend(Math.sin(turn), n)];
  });
}

///////////////
// The hull, in the real ship's metres: x across (port is +x), y up from the saucer's
// middle, z forward from the saucer's leading edge (so everything aft is negative).
///////////////

// The saucer's profile as [radius, height], from the lower sensor dome round the rim to the
// top of the bridge: a shallow cone either side, the raised B and C decks, the bridge.
const SAUCER = [
  [0, -14.2], [3.5, -14.0], [8, -12.6], [13, -10.8], [17, -9.4], [20, -8.4], [30, -7.2], [45, -5.0], [58, -2.9], [62.6, -2.0],
  [63.5, -1.3], [63.5, 1.3], [62.6, 2.0], [56, 3.4], [42, 5.8], [30, 7.6], [26.2, 8.3], [25, 9.6], [22.5, 10.4], [17, 11.0],
  [11.5, 11.4], [10.2, 11.6], [9.6, 13.4], [8.8, 14.0], [6.5, 15.0], [3.6, 15.9], [1.6, 16.3], [1.4, 16.8], [0, 16.9],
];

// The engineering hull's sections, front to back, round its axis 40 m below the saucer:
// [metres aft of the bow, half beam, height above the axis, depth below it, squareness above,
// below]. A long cylinder that keeps its flat back along the top while the belly sweeps up
// to the shuttle bay doors at the stern.
const KEEL = [
  [96.6, 12.9, 12.9, 12.9, 2, 2],
  [100, 13.2, 13.2, 13.2, 2, 2],
  [125, 13.25, 13.25, 13.25, 2, 2],
  [150, 13.0, 13.0, 12.9, 2.1, 2],
  [170, 12.3, 13.0, 12.0, 2.5, 2],
  [190, 10.8, 13.0, 10.0, 3.2, 2.1],
  [206, 9.2, 12.9, 7.8, 4.2, 2.3],
  [217, 8.0, 12.7, 6.3, 5.0, 2.5],
  [222, 7.4, 12.2, 5.6, 5.0, 2.5],
];
const AXIS = -40;

// A warp nacelle's profile as [radius, z], from the end cap forward to the collar that holds
// the bussard collector.
const NACELLE = [
  [0, -289], [2.6, -288.7], [4.6, -287.8], [6.1, -286.2], [6.9, -284], [7.2, -281], [7.2, -150],
  [7.65, -149.4], [7.65, -141.2], [7.1, -140.6], [0, -140.6],
];
const OUT = 33;                                     // each nacelle's axis, out from the middle
const HIGH = 6.5;                                   // and up from the saucer's middle

// Hull lettering: dark capitals on a clear sheet.
function lettering(words, track = 0.08) {
  return (pen, w, h) => {
    const space = Math.round(h * track);
    const font = fitFont(pen, words, w * 0.96, Math.round(h * 0.84), LETTER, 600, space);
    text(pen, words, w / 2, h * 0.54, { font, color: INK, align: 'center', base: 'middle', track: `${space}px` });
  };
}

// A row of lit ports, some dark.
function ports(count, seed, rows = 1) {
  return (pen, w, h) => {
    pen.fillStyle = '#FFE6A8';
    for (let r = 0; r < rows; r += 1) {
      for (let i = 0; i < count; i += 1) {
        if (hash(seed + i * 3 + r * 101) < 0.28) continue;
        const x = ((i + 0.5) * w) / count;
        pen.fillRect(x - Math.max(1, w / count / 5), (h * (r + 0.28)) / rows, Math.max(2, (w / count) * 0.4), (h * 0.44) / rows);
      }
    }
  };
}

// A column of gold sparkle, drawn on both its faces, standing on y = 0.
export function sparkle(radius, seed) {
  const map = canvasTex(64, 256, (pen, w, h) => {
    for (let i = 0; i < 260; i += 1) {
      const x = hash(seed + i * 2.1) * w;
      const y = hash(seed + i * 5.3 + 7) * h;
      const r = 0.5 + hash(seed + i * 9.7) * 1.2;
      pen.fillStyle = `rgba(255, ${226 + Math.round(hash(i) * 29)}, ${150 + Math.round(hash(i * 3) * 90)}, ${0.45 + hash(i * 4) * 0.55})`;
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(Math.round(radius * 20), 3);
  const material = new THREE.MeshBasicMaterial({
    map, color: '#FFE7A8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
  });
  const column = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 2.5, 24, 1, true), material);
  column.position.y = 1.25;
  return column;
}

// The transporter's beam round one person: two columns of sparkle running opposite ways
// and a gold wash round the head, all clear until `shimmer` brings them up. `eye` is the
// eye's height above the floor the beam stands on.
export function transporter(eye) {
  const beam = new THREE.Group();
  beam.add(sparkle(0.5, 0), sparkle(0.42, 17));
  const wash = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10), basic('#FFD27A', { opacity: 0, additive: true, side: THREE.BackSide, fog: false }));
  wash.position.y = eye;
  beam.add(wash);
  beam.visible = false;
  return beam;
}

export function shimmer(beam, amount, t) {
  if (!beam) return;
  const [outer, inner, wash] = beam.children;
  beam.visible = amount > 0.001;
  outer.material.opacity = amount;
  outer.material.map.offset.y = -t * 0.45;
  inner.material.opacity = 0.8 * amount;
  inner.material.map.offset.y = t * 0.7;
  wash.material.opacity = 0.6 * amount * amount;
}

export function build(g, m) {
  const ship = new THREE.Group();
  ship.position.set(0, LEVEL, BOW);
  ship.scale.setScalar(SCALE);
  g.add(ship);
  const gold = std('#C99C46', { rough: 0.35, metal: 0.35, emissive: '#4A320C', ei: 0.6, side: THREE.DoubleSide });
  const bussard = std('#FF5E30', { rough: 0.3, emissive: '#E0401A', ei: 0.9 });
  // The primary hull: the saucer, its row of ports round the rim, the glow in the lower dome.
  // The underside carries a faint light of its own so it reads grey, not black, from the deck.
  const belly = m.hull.clone();
  belly.emissive = new THREE.Color('#CDD1CC');
  belly.emissiveIntensity = 0.2;
  solid(ship, turned(SAUCER.slice(0, 11), 56), belly).position.z = -63.5;
  solid(ship, turned(SAUCER.slice(10), 56), m.hull).position.z = -63.5;
  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(63.75, 63.75, 1.2, 56, 1, true),
    new THREE.MeshBasicMaterial({ map: canvasTex(1024, 24, ports(120, 1)), transparent: true, depthWrite: false, toneMapped: false }),
  );
  rim.position.set(0, 0.1, -63.5);
  ship.add(rim);
  ball(ship, 2.4, std('#FFE7BE', { emissive: '#F2C67A', ei: 0.8 }), 0, -14.0, -63.5, 14, 8, false);
  glow(ship, '#FFD9A0', 14, 0, -16, -63.5, 0.45);

  // The impulse deck on the saucer's aft rim, on the centreline, its two exhausts facing aft.
  box(ship, 18, 5, 11, m.plate, 0, 3.4, -121.8);
  for (const x of [-4.3, 4.3]) {
    box(ship, 6.4, 2.2, 0.4, basic('#FF5530'), x, 3.6, -127.5, false);
    glow(ship, '#FF6A3A', 9, x, 3.6, -128.4, 0.5);
  }

  // Registry and name, top and bottom, reading from ahead.
  sign(ship, 40, 11, lettering('NCC-1701'), { y: 5.46, z: -17.5, rx: -Math.PI / 2 + 0.17, transparent: true, ppm: 10 });
  sign(ship, 26, 3.6, lettering('U.S.S. ENTERPRISE', 0.12), { y: 7.38, z: -30, rx: -Math.PI / 2 + 0.15, transparent: true, ppm: 16 });
  sign(ship, 40, 11, lettering('NCC-1701'), { y: -6.08, z: -23.5, rx: Math.PI / 2 - 0.146, transparent: true, ppm: 10 });

  // The dorsal neck: a thin blade leaning forward from the engineering hull to the saucer.
  const neck = [-30, -27, -18, -9, -2.5].map((y) => {
    const back = 129 - (y + 27) * 1.125;
    const half = 20 - (y + 27) * 0.146;
    const wide = 4.8 - (y + 27) * 0.025;
    return oval(24, wide, half, 2.8).map(([x, z]) => [x, y, -back + z]);
  });
  solid(ship, loft(neck), m.hull);
  for (const side of [-1, 1]) {
    sign(ship, 16, 2.2, ports(8, 40 + side), { x: side * 4.65, y: -16, z: -116.6, ry: side * (Math.PI / 2), transparent: true, ppm: 8 });
  }

  // The engineering hull, with its ports, and the shuttle bay doors across the stern.
  solid(ship, loft(KEEL.map(([d, a, top, bottom, nTop, nBottom]) => oval(28, 1, 1, 2).map(([c, s]) => {
    const n = s >= 0 ? nTop : nBottom;
    const turn = Math.atan2(s, c);
    return [a * bend(Math.cos(turn), n), AXIS + (s >= 0 ? top : bottom) * bend(Math.sin(turn), n), -d];
  }))), m.hull);
  for (const side of [-1, 1]) {
    sign(ship, 52, 5, ports(26, 60 + side, 2), { x: side * 13.45, y: AXIS + 1.2, z: -126, ry: side * (Math.PI / 2), transparent: true, ppm: 8 });
  }

  // The red pennant down each flank, a yellow arrowhead at its forward end. The forward end is
  // the sheet's left edge to port and its right edge to starboard.
  for (const side of [-1, 1]) {
    sign(ship, 56, 2.4, (pen, w, h) => {
      if (side < 0) {
        pen.translate(w, 0);
        pen.scale(-1, 1);
      }
      const head = w * (7 / 56);
      pen.fillStyle = '#B5272D';
      pen.fillRect(0, h * 0.275, w, h * 0.45);
      pen.fillStyle = '#E8C23A';
      pen.beginPath();
      pen.moveTo(0, h / 2);
      pen.lineTo(head, 0);
      pen.lineTo(head * 0.8, h / 2);
      pen.lineTo(head, h);
      pen.closePath();
      pen.fill();
    }, { x: side * 13.3, y: AXIS - 3.4, z: -128, ry: side * (Math.PI / 2), transparent: true, ppm: 10 });
  }
  sign(ship, 10.5, 9.5, (pen, w, h) => {
    pen.fillStyle = '#8F948F';
    pen.beginPath();
    pen.moveTo(w * 0.04, 0);
    pen.lineTo(w * 0.96, 0);
    pen.lineTo(w * 0.9, h * 0.8);
    pen.quadraticCurveTo(w * 0.5, h * 1.05, w * 0.1, h * 0.8);
    pen.closePath();
    pen.fill();
    pen.fillStyle = '#5C615E';
    for (let i = 1; i < 7; i += 1) pen.fillRect(w * 0.08, (h * i) / 7.6, w * 0.84, Math.max(1, h * 0.02));
    pen.fillRect(w * 0.49, 0, Math.max(1, w * 0.02), h * 0.86);
  }, { y: AXIS + 6.6, z: -222.15, ry: Math.PI, transparent: true, ppm: 24 });

  // The navigational deflector: a gold dish standing out on a stepped housing, its antenna
  // reaching forward.
  cyl(ship, 10.2, 12.6, 3.0, m.plate, 0, AXIS, -95.1, 28).rotation.x = Math.PI / 2;
  cyl(ship, 7.0, 8.6, 2.2, m.plate, 0, AXIS, -92.5, 28).rotation.x = Math.PI / 2;
  const dish = new THREE.Mesh(turned([[0.01, -91.2], [2, -90.9], [4, -90.2], [6, -89.1], [7.4, -88.1], [8, -87.6]], 28), gold);
  dish.rotation.x = Math.PI / 2;
  dish.position.y = AXIS;
  ship.add(dish);
  cyl(ship, 2.2, 2.6, 1.4, gold, 0, AXIS, -90.6, 14, false).rotation.x = Math.PI / 2;
  cyl(ship, 0.35, 1.3, 8, gold, 0, AXIS, -86.4, 10, false).rotation.x = Math.PI / 2;
  ball(ship, 0.8, gold, 0, AXIS, -82.2, 10, 6, false);

  // The warp nacelles on their swept pylons. Running lights: red to port, green to starboard.
  for (const side of [-1, 1]) {
    const root = [side * 6.5, -31, -187];
    const tip = [side * 32.2, 1.5, -206];
    const span = new THREE.Vector2(tip[0] - root[0], tip[1] - root[1]).normalize();
    const blade = ([x, y, z], chord, thick) => oval(16, thick, chord, 2).map(([c, s]) => [x - span.y * c, y + span.x * c, z + s]);
    solid(ship, loft([blade(root, 14, 1.8), blade(tip, 11.5, 1.3)]), m.hull);

    const pod = solid(ship, turned(NACELLE, 24), m.hull);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * OUT, HIGH, 0);
    cyl(ship, 7.32, 7.32, 5, m.dark, side * OUT, HIGH, -278.5, 24, false).rotation.x = Math.PI / 2;
    ball(ship, 6.9, bussard, side * OUT, HIGH, -141, 20, 12, false);
    glow(ship, '#FF6A3A', 26, side * OUT, HIGH, -137, 0.5);
    for (const face of [-1, 1]) {
      sign(ship, 30, 5.4, lettering('NCC-1701'), {
        x: side * OUT + face * 7.3, y: HIGH, z: -186, ry: face * (Math.PI / 2), transparent: true, ppm: 9,
      });
    }
    const lamp = side > 0 ? '#FF4B3E' : '#52FF8A';
    ball(ship, 0.9, basic(lamp), side * 63.9, 0, -63.5, 8, 6, false);
    glow(ship, lamp, 11, side * 64.6, 0, -63.5, 0.9);
  }

  // The cradle the ship rests on: a footing, two columns, and a saddle under the hull at each.
  // It stays on the berth when the ship leaves.
  const rest = ground(g);
  box(rest, 3.4, 0.2, 8.6, m.dark, 0, 0.1, -0.3);
  box(rest, 3.5, 0.05, 0.22, m.accent, 0, 0.215, 3.5, false);
  box(rest, 3.5, 0.05, 0.22, m.accent, 0, 0.215, -4.1, false);
  const axis = LEVEL + AXIS * SCALE;
  for (const [z, r] of [[1.95, 1.26], [-2.55, 1.07]]) {
    const saddle = new THREE.TorusGeometry(r, 0.11, 6, 16, 1.9);
    saddle.rotateZ(-Math.PI / 2 - 0.95);
    const cradle = new THREE.Mesh(saddle, m.plate);
    cradle.position.set(0, axis, z);
    cradle.castShadow = true;
    rest.add(cradle);
    box(rest, 1.3, 0.22, 0.75, m.plate, 0, axis - r - 0.1, z);
    box(rest, 0.55, axis - r - 0.4, 0.7, m.plate, 0, (axis - r) / 2, z);
    for (const side of [-1, 1]) strut(rest, [side * 1.4, 0.2, z], [side * r * 0.8, axis - r * 0.6, z], 0.14, m.dark);
  }
  for (const [x, z] of [[-1.6, 3.9], [1.6, 3.9], [-1.6, -4.5], [1.6, -4.5]]) box(rest, 0.14, 0.06, 0.14, basic('#FFB54A'), x, 0.23, z, false);

  // The transporter pad: a lit disc set in a ring, and the beam that rises from it.
  const pad = new THREE.Group();
  pad.position.set(...PAD);
  ground(g).add(pad);
  cyl(pad, 0.78, 0.84, 0.12, m.dark, 0, 0.06, 0, 32);
  cyl(pad, 0.7, 0.7, 0.03, m.plate, 0, 0.135, 0, 32, false);
  sign(pad, 1.4, 1.4, (pen, w, h) => {
    const c = w / 2;
    pen.fillStyle = '#2A2D33';
    pen.beginPath();
    pen.arc(c, c, w * 0.48, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = '#C9B27A';
    pen.lineWidth = w * 0.012;
    for (const r of [0.46, 0.34, 0.22]) {
      pen.beginPath();
      pen.arc(c, c, w * r, 0, Math.PI * 2);
      pen.stroke();
    }
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      pen.beginPath();
      pen.moveTo(c + Math.cos(a) * w * 0.22, c + Math.sin(a) * w * 0.22);
      pen.lineTo(c + Math.cos(a) * w * 0.46, c + Math.sin(a) * w * 0.46);
      pen.stroke();
    }
  }, { y: 0.152, rx: -Math.PI / 2, transparent: true, ppm: 200 });
  const beam = basic('#FFE2A0', { opacity: 0.15, additive: true });
  cyl(pad, 0.2, 0.2, 0.01, beam, 0, 0.16, 0, 24, false);
  const halo = glow(pad, '#FFD98A', 2.4, 0, 0.45, 0, 0);
  // Six lamps round the rim that light one after another as the pad energises; out at rest.
  const lamps = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const lamp = box(pad, 0.16, 0.03, 0.06, basic('#FFD98A'), Math.sin(a) * 0.74, 0.135, Math.cos(a) * 0.74, false);
    lamp.rotation.y = a;
    lamp.visible = false;
    return lamp;
  });
  const column = transporter(RISE - 0.15);
  column.position.y = 0.15;
  pad.add(column);

  // Its control stand: three sliders that go up to energise.
  const stand = new THREE.Group();
  stand.position.set(...STAND);
  stand.rotation.y = Math.atan2(PAD[0] - STAND[0], PAD[2] - STAND[2]);
  ground(g).add(stand);
  box(stand, 0.5, 0.06, 0.4, m.dark, 0, 0.03, 0);
  box(stand, 0.22, 0.95, 0.22, m.dark, 0, 0.5, 0);
  const top = new THREE.Group();
  top.position.y = 1.0;
  top.rotation.x = -0.35;
  stand.add(top);
  box(top, 0.72, 0.07, 0.42, m.plate, 0, 0, 0, false);
  sign(top, 0.66, 0.36, (pen, w, h) => {
    pen.fillStyle = '#1D1F23';
    pen.fillRect(0, 0, w, h);
    for (const cx of [0.28, 0.5, 0.72]) {
      pen.fillStyle = '#090A0C';
      pen.fillRect(w * cx - w * 0.015, h * 0.12, w * 0.03, h * 0.76);
      pen.fillStyle = '#6F757D';
      for (let i = 0; i < 7; i += 1) pen.fillRect(w * cx + w * 0.03, h * (0.15 + i * 0.11), w * 0.03, h * 0.012);
    }
    for (let i = 0; i < 5; i += 1) {
      pen.fillStyle = LIGHTS[i];
      pen.fillRect(w * (0.06 + (i % 2) * 0.06), h * (0.15 + i * 0.15), w * 0.04, h * 0.07);
    }
  }, { y: 0.037, rx: -Math.PI / 2, ppm: 300 });
  const sliders = [-0.11, 0, 0.11].map((x) => box(top, 0.05, 0.04, 0.06, basic('#FFC861'), x, 0.06, -0.12, false));

  return { pad, beam, halo, lamps, column, sliders };
}
