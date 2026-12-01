// The Iron Giant's head and neck, built to plan.js SKULL and NECK_RINGS in the head joint's frame
// (the jaw's hinge at the ear plates): one unbroken bullet dome from the crown down to the jaw's
// top, the raised crest hooked into a fin at the top, two round eyes in dark sockets with shutters
// top and bottom, a deep smooth jaw, a small ear plate each side with one bolt and one rod, four
// slots across the back of the head, and three stacked neck rings (design.md 4.1; frames 03, 07,
// 10, 13, 26, 31, 33, 37, 40, 42).
import { THREE, glow } from '../../../storyboard/rig.js';
import { SKULL, NECK_RINGS, NECK_CORE, HEAD, SIZE } from './plan.js';
import { PAL, domes, clamp, ease, mix, strip } from './kit.js';
import { steel } from './skeleton.js';

const RX = SKULL.wide / 2;                          // the dome's half width
const RZ = SKULL.deep / 2;                          // its half depth
const LOW = SKULL.jaw.top;                          // the dome's foot, the jaw's top: -0.13
const HIGH = SKULL.crown;                           // its top: 1.06
const FLAT = 0.6;                                   // how far up the dome (0 to 1 of its height) it runs straight before it rounds over: a straight-sided bullet, as blender/head.py models it
const ROUND = LOW + FLAT * (HIGH - LOW);            // the height where it starts to round over

// The dome's half widths across and front to back at height y: a bullet, straight below and
// rounding over above.
export function bullet(y) {
  const t = clamp((y - LOW) / (HIGH - LOW));
  const k = t <= FLAT ? 1 : Math.sqrt(Math.max(0, 1 - ((t - FLAT) / (1 - FLAT)) ** 2));
  return [RX * k, RZ * k];
}

// The dent in the left of his dome (+x), high up and round toward the back, so it cannot be seen
// from straight in front: the one lasting mark on him in the film, from his fall. A shallow dish
// 0.38 m across and 7.5 cm deep. `at` is its middle on the dome, in the head's frame.
const DENT_AROUND = 2.3;                            // radians round from straight ahead toward +x
const DENT_HIGH = 0.58 * SIZE;
const [DENT_RX, DENT_RZ] = bullet(DENT_HIGH);
export const DENT = {
  at: new THREE.Vector3(DENT_RX * Math.sin(DENT_AROUND), DENT_HIGH, DENT_RZ * Math.cos(DENT_AROUND)),
  wide: 0.19,                                       // its radius, in metres
  deep: 0.075,                                      // how far in its floor goes, in metres
};

// How far in, in metres, the dent pushes the dome at the point `p` of its surface.
export function dentAt(p) {
  const off = p.distanceTo(DENT.at) / DENT.wide;
  if (off >= 1) return 0;
  return DENT.deep * (1 - off * off) ** 2;
}

// `count` values of 0 to 1 round a circle, cut finer within `near` of `centre`.
function spaced(count, centre, near, fine) {
  const steps = Array.from({ length: count }, (_, i) => (Math.abs((i + 0.5) / count - centre) < near ? fine : 1));
  const total = steps.reduce((sum, v) => sum + v, 0);
  let at = 0;
  return steps.map((v) => {
    const here = at / total;
    at += v;
    return here;
  });
}

// The dome: a lathe of its bullet profile, 36 columns round and 14 rows up, the columns and rows at
// the dent cut finer so the dish is in the steel. One closed shell, smooth shaded, no band, no seam.
function dome() {
  const columns = spaced(36, DENT_AROUND / (Math.PI * 2), 0.12, 0.45);
  const rows = [0, 0.17, 0.35].map((t) => LOW + t * (HIGH - LOW));
  for (const beta of [0.12, 0.21, 0.3, 0.38, 0.46, 0.62, 0.8, 1.0, 1.2, 1.4]) rows.push(ROUND + Math.sin(beta) * (HIGH - ROUND));
  const wide = columns.length;
  const last = rows.length - 1;
  const positions = [];
  const p = new THREE.Vector3();
  for (let j = 0; j < last; j += 1) {
    const [rx, rz] = bullet(rows[j]);
    for (const s of columns) {
      const a = s * Math.PI * 2;
      p.set(rx * Math.sin(a), rows[j], rz * Math.cos(a));
      const depth = dentAt(p);
      if (depth > 0) {
        const out = Math.hypot(p.x, p.z);
        p.x *= (out - depth) / out;
        p.z *= (out - depth) / out;
      }
      positions.push(p.x, p.y, p.z);
    }
  }
  positions.push(0, HIGH, 0);                       // the pole
  const index = [];
  for (let j = 0; j < last - 1; j += 1) {
    for (let i = 0; i < wide; i += 1) {
      const a = j * wide + i;
      const b = j * wide + ((i + 1) % wide);
      const c = (j + 1) * wide + i;
      const d = (j + 1) * wide + ((i + 1) % wide);
      index.push(a, b, d, a, d, c);                 // wound to face out, round from +z toward +x and up
    }
  }
  for (let i = 0; i < wide; i += 1) index.push((last - 1) * wide + i, (last - 1) * wide + ((i + 1) % wide), last * wide);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  shape.userData.foot = positions.slice(0, wide * 3);   // its lowest ring, the outline its floor takes
  return shape;
}

// A flat floor of the outline `ring` (x, y, z triples, round in order), as a fan from its middle,
// facing up or down: it meets its wall all the way round, so no light shows past its edge.
function cap(ring, up) {
  const count = ring.length / 3;
  const middle = [0, 0, 0];
  for (let i = 0; i < ring.length; i += 1) middle[i % 3] += ring[i] / count;
  const positions = [...ring, ...middle];
  const index = [];
  for (let i = 0; i < count; i += 1) {
    const [p, q] = [i, (i + 1) % count];
    index.push(...(up ? [count, p, q] : [count, q, p]));
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// The jaw's outline at `a` radians round from straight ahead, a squared round: [x, z] in the jaw's
// frame, at its widest.
const JAW_Z = SKULL.deep / 2 + SKULL.jaw.jut - SKULL.jaw.deep / 2;   // its middle's z
export function JAW_EDGE(a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const k = (Math.abs(s) ** 5 + Math.abs(c) ** 5) ** (-1 / 5);   // square cornered: a bucket, not a ring
  return [(SKULL.jaw.wide / 2) * k * s, JAW_Z + (SKULL.jaw.deep / 2) * k * c];
}

// The jaw: a deep smooth shell from its top at -0.11 to a flat lower edge at -0.48, fullest just
// under the top lip and drawn in a little at the foot.
const JAW_RINGS = [[SKULL.jaw.top, 0.96], [SKULL.jaw.top - 0.05 * SIZE, 1.0], [SKULL.jaw.bottom + 0.08 * SIZE, 0.985], [SKULL.jaw.bottom, 0.93]];
function jaw(columns = 28) {
  const positions = [];
  for (const [y, k] of JAW_RINGS) {
    for (let i = 0; i < columns; i += 1) {
      const [x, z] = JAW_EDGE((i / columns) * Math.PI * 2);
      positions.push(x * k, y, JAW_Z + (z - JAW_Z) * k);
    }
  }
  const index = [];
  for (let j = 0; j < JAW_RINGS.length - 1; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const a = j * columns + i;
      const b = j * columns + ((i + 1) % columns);
      const c = (j + 1) * columns + i;
      const d = (j + 1) * columns + ((i + 1) % columns);
      index.push(a, d, b, a, c, d);
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// The jaw's outline at height `y` and scale `k`, as the ring its wall is lofted from.
function jawRing(y, k, columns = 28) {
  const ring = [];
  for (let i = 0; i < columns; i += 1) {
    const [x, z] = JAW_EDGE((i / columns) * Math.PI * 2);
    ring.push(x * k, y, JAW_Z + (z - JAW_Z) * k);
  }
  return ring;
}

// The mouth band: the front half of the dome's foot ring (x, y, z triples), pushed out 12 mm, from
// its foot up `high`, wound to face out.
function mouthBand(foot, high) {
  const front = [];
  for (let i = 0; i < foot.length; i += 3) if (foot[i + 2] > -0.05) front.push([Math.atan2(foot[i], foot[i + 2]), foot[i], foot[i + 2]]);
  front.sort((p, q) => p[0] - q[0]);
  const positions = [];
  const index = [];
  front.forEach(([, x, z], k) => {
    const out = 1 + 0.012 / Math.hypot(x, z);
    positions.push(x * out, LOW + 0.005, z * out, x * out, LOW + 0.005 + high, z * out);
    if (k > 0) index.push(2 * k - 2, 2 * k, 2 * k + 1, 2 * k - 2, 2 * k + 1, 2 * k - 1);
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

// An eye's lamp: a disc 18 sides round, white hot at its core and falling off to lavender at its
// rim, in vertex colours the lamp's material multiplies.
const RIM = new THREE.Color('#C9B8E8');
function lampShape(r) {
  const shape = new THREE.CircleGeometry(r, 18);
  const at = shape.attributes.position;
  const colour = [];
  const c = new THREE.Color();
  for (let i = 0; i < at.count; i += 1) {
    const k = Math.hypot(at.getX(i), at.getY(i)) / r;
    c.setRGB(1, 1, 1).lerp(RIM, k * k);
    colour.push(c.r, c.g, c.b);
  }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return shape;
}

// Where an eye's glow faces away from the camera, it fades: seen from behind the line of his eyes
// it would sit on the side of his head.
const SEEN = { at: new THREE.Vector3(), ahead: new THREE.Vector3(), eye: new THREE.Vector3() };
export function facingGlow(sprite) {
  sprite.userData.lit = sprite.material.opacity;
  sprite.onBeforeRender = (renderer, scene, camera) => {
    SEEN.at.setFromMatrixPosition(sprite.matrixWorld);
    SEEN.ahead.set(0, 0, 1).transformDirection(sprite.parent.matrixWorld);
    SEEN.eye.setFromMatrixPosition(camera.matrixWorld).sub(SEEN.at).normalize();
    sprite.material.opacity = 0.75 * sprite.userData.lit * ease(SEEN.eye.dot(SEEN.ahead), 0.1, 0.55);
  };
}

const SHUT = 1.45;                                  // how far a shutter swings back into its socket when open, in radians

// The crest's path over the dome's middle: from between the eyes up over the crown and down the
// back, as points [0, y, z] on the dome's rounded part.
function crestPath() {
  const cap = HIGH - ROUND;
  const at = (beta, side) => new THREE.Vector3(0, ROUND + cap * Math.sin(beta), side * RZ * Math.cos(beta));
  const front = [0.02, 0.25, 0.5, 0.75, 1.0, 1.25, 1.45, Math.PI / 2];
  const back = [1.45, 1.25, 1.0, 0.75, 0.5, 0.25, 0.08];
  return [...front.map((a) => at(a, 1)), ...back.map((a) => at(a, -1))];
}

// The head and neck, on b.neck, b.head and b.jaw. `mats` holds the paint (hull, plate, dark: flat
// plates, inked) and kit.js materials() (round, roundPlate, roundDark for the round shapes, rivet,
// eye, lid and the rest).
export function build(b, mats) {
  const own = mats;
  const head = steel(b.head);
  const neck = steel(b.neck);
  const lower = steel(b.jaw);
  b.eyes.push(own.eye);
  own.eye.vertexColors = true;

  // The neck: three stacked rings from the collar well's floor up into the jaw, the middle one dark,
  // and a dark core over them up past the jaw's hinge.
  NECK_RINGS.forEach(([r, foot, high], i) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.97, r, high, 18, 1, true), i === 1 ? own.roundDark : own.roundPlate);
    ring.position.set(0, foot + high / 2, HEAD[1] / 2);
    ring.castShadow = true;
    neck.add(ring);
  });
  const [coreR, coreFoot, coreHigh] = NECK_CORE;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(coreR, coreR, coreHigh, 14, 1, false), own.roundDark);
  core.position.set(0, coreFoot + coreHigh / 2, HEAD[1]);
  neck.add(core);

  // The dome, closed underneath where the jaw can open from it.
  const shell = dome();
  const skull = new THREE.Mesh(shell, own.round);
  skull.name = 'ig-crown';
  skull.castShadow = true;
  head.add(skull);
  head.add(new THREE.Mesh(cap(shell.userData.foot, false), own.roundDark));
  // The mouth's dark line across the front, between the dome and the jaw: the dome's own foot ring
  // pushed out a centimetre, so no facet of the dome breaks the line.
  head.add(new THREE.Mesh(mouthBand(shell.userData.foot, 0.06), own.roundDark));

  // The crest: a raised strip from between the eyes over the crown and down the back, and at the
  // top a hooked fin whose tip is the top of him.
  const ridge = new THREE.Mesh(strip(crestPath(), (p) => new THREE.Vector3(0, p.y - 0.3, p.z), SKULL.crest.wide, SKULL.crest.proud, 2), own.round);
  head.add(ridge);
  const fin = new THREE.Shape();
  const tip = HIGH + SKULL.crest.fin;
  fin.moveTo(0.13 * SIZE, HIGH - 0.03);
  fin.quadraticCurveTo(0.05 * SIZE, tip - 0.1 * SIZE, -0.05 * SIZE, tip);
  fin.quadraticCurveTo(-0.12 * SIZE, tip - 0.05 * SIZE, -0.15 * SIZE, HIGH - 0.06);
  fin.lineTo(0.13 * SIZE, HIGH - 0.03);
  const blade = new THREE.ExtrudeGeometry(fin, { depth: SKULL.crest.proud, bevelEnabled: false, curveSegments: 3 });
  blade.rotateY(-Math.PI / 2).translate(SKULL.crest.proud / 2, 0, 0);
  head.add(new THREE.Mesh(blade, own.round));

  // Four slots across the back, each a thin dark band of the dome's own curve, top to foot.
  for (let i = 0; i < SKULL.slots.count; i += 1) {
    const y = mix(SKULL.slots.low, SKULL.slots.high, i / (SKULL.slots.count - 1));
    const [rx, rz] = bullet(y);
    const [over] = bullet(y + SKULL.slots.tall / 2);   // the dome's half width at the slot's top edge and its foot, so the band
    const [under] = bullet(y - SKULL.slots.tall / 2);  // leans in with the dome's curve and lies in it, not standing proud
    const half = Math.asin(clamp(SKULL.slots.wide / 2 / rx));
    const slot = new THREE.Mesh(new THREE.CylinderGeometry(over / rx, under / rx, SKULL.slots.tall, 12, 1, true, Math.PI - half, half * 2), own.roundDark);
    slot.scale.set(rx + 0.004, 1, rz + 0.004);
    slot.position.y = y;
    head.add(slot);
  }

  // The eyes: round lamps in dark sockets on the dome's face, looking out along its surface, each
  // with a shutter in two shells that swing back into the dome, top and bottom.
  const lookOut = 0.51;
  const [eyeRx, eyeRz] = bullet(SKULL.eyes.y);
  for (const side of [-1, 1]) {
    const x = side * SKULL.eyes.x;
    const out = new THREE.Vector3(Math.sin(lookOut) * side, 0, Math.cos(lookOut));
    const face = new THREE.Group();
    face.position.set(x, SKULL.eyes.y, eyeRz * Math.sqrt(1 - (x / eyeRx) ** 2)).addScaledVector(out, -0.12 * SIZE);
    face.rotation.y = side * lookOut;
    head.add(face);
    const depth = 0.135 * SIZE;
    face.add(new THREE.Mesh(new THREE.CylinderGeometry(SKULL.eyes.socket, SKULL.eyes.socket, depth, 16).rotateX(Math.PI / 2).translate(0, 0, depth / 2), own.roundDark));
    const lamp = new THREE.Mesh(lampShape(SKULL.eyes.r), own.eye);
    lamp.position.z = depth + 0.003;
    face.add(lamp);
    const halo = glow(face, PAL.halo, 0.5, 0, 0, depth + 0.04, 0.75);
    facingGlow(halo);
    b.lamps.push(halo);
    const lids = new THREE.Group();
    const shell = (phi, y) => {
      const half = new THREE.Mesh(new THREE.SphereGeometry(SKULL.eyes.socket * 0.95, 8, 3, phi, Math.PI, 0, Math.PI / 2).rotateX(Math.PI / 2), own.lid);
      half.position.y = y;
      lids.add(half);
      return half;
    };
    const top = shell(Math.PI, 0.014 * SIZE);
    const bottom = shell(0, -0.014 * SIZE);
    lids.userData.close = (k) => {
      top.rotation.x = -(1 - k) * SHUT;
      bottom.rotation.x = (1 - k) * SHUT;
    };
    face.add(lids);
    b.lids.push(lids);
    lids.userData.close(0);

    // The ear plate the jaw hangs on: a small block with one round bolt and one thin rod standing
    // up and back from it.
    const [wide, tall] = SKULL.ears.plate;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(...SKULL.ears.plate), own.plate);
    plate.position.set(side * SKULL.ears.x, SKULL.ears.y, -0.05);
    plate.castShadow = true;
    head.add(plate);
    domes(head, own.rivet, [[side * (SKULL.ears.x + wide / 2), SKULL.ears.y, -0.05]], SKULL.ears.bolt, () => new THREE.Vector3(side, 0, 0), 2, 0.01);
    const { long, r, up } = SKULL.ears.rod;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(r, r, long, 6), own.dark);
    rod.rotation.x = -up;
    rod.position.set(side * SKULL.ears.x, SKULL.ears.y + tall / 2 + (long / 2) * Math.cos(up) - 0.02, -0.05 - (long / 2) * Math.sin(up));
    head.add(rod);
  }

  // The jaw: one deep smooth shell, closed underneath by its flat lower edge and on top by a dark
  // floor the dome shows against when it opens.
  const scoop = new THREE.Mesh(jaw(), own.round);
  scoop.castShadow = true;
  lower.add(scoop);
  // Both floors take the wall's own outline at their height, so no corner of the jaw lets light by.
  const [lip, foot] = [JAW_RINGS[0], JAW_RINGS[JAW_RINGS.length - 1]];
  const lipK = lip[1] + (JAW_RINGS[1][1] - lip[1]) * (0.01 / (lip[0] - JAW_RINGS[1][0]));
  lower.add(new THREE.Mesh(cap(jawRing(foot[0], foot[1]), false), own.roundPlate));
  lower.add(new THREE.Mesh(cap(jawRing(lip[0] - 0.01, lipK), true), own.roundDark));
}
