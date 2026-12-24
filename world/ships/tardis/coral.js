// The six coral struts of the console room (frames 15, 16, 18, 19, 39, 44): fat, twisting,
// crusted tan-brown trunks rising from the pit just outside the platform's edge, at STRUTS in
// plan.js, flaring at the foot, splitting about two metres up into two limbs that lean toward
// the trunk's neighbours, cross theirs in a thick X at eye height to three metres, make diamonds
// above and end round the canopy's rim just under the dome. The two either side of the walkway
// arch over it. One has a dark hollow in its foot (16). In flight the coral washes teal.
import { THREE, basic } from '../../../storyboard/rig.js';
import { PIT, STRUTS, WALL, CANOPY, BAY, domeY } from './plan.js';
import { plain, bone } from './worn.js';

const TAU = Math.PI * 2;
const SPLIT = 0.62;                                 // where a limb starts, inside its trunk
const HELD = 0.85;                                  // up to this height every vertex of a trunk stays within its strut's girth of the middle
const HOLLOW = 3;                                   // the strut whose foot has the dark hollow
const WELL_AT = 4.2;                                // the bearing the hollow looks toward: the stairs' mouth, where the owner comes up

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
// Each limb's line as [r, y, sway] where sway is how far toward the neighbour, 1 being half way
// to it: steep and twisting all the way up, leaning in only a little, parting from its pair, and
// where it meets the dome running on up under it toward the canopy, half sunk in it, so it grows
// into the ceiling rather than stopping short of it (19, 20, 44). FROM marks where it meets it.
const LIMB = [
  [4.05, SPLIT, 0], [4.04, 1.3, 0.1], [4.0, 2.0, 0.2], [3.95, 2.6, 0.3], [3.88, 3.1, 0.39],
  [3.8, 3.5, 0.47], [3.71, 3.85, 0.54], [3.6, 4.25, 0.6], [3.2, 4.7, 0.66], [2.75, 5.0, 0.7],
];
const FROM = 7;
// The two limbs over the walkway, strut 0's toward strut 5 and 5's toward 0, lean on past half
// way and cross in a big X over it, above head height, then run on into the dome (44, 19). They
// rise steeply at first, so they lean out over the walkway only above the eye of one walking it
// at its edge (plan.js WIDE).
const CROSS = [0, 0.1, 0.28, 0.6, 0.96, 1.2, 1.34, 1.42, 1.48, 1.52];
const crossing = (i, side) => (i === 0 && side < 0) || (i === STRUTS.length - 1 && side > 0);
// The ceiling over a point: the dome's, or over the stair the bay's roof, which leans in from the
// wall's top to the canopy's rim (room.js), so a limb in the bay runs on into the roof too.
const LINTEL = CANOPY.r + 0.05;
const inBay = (a) => {
  const w = Math.atan2(Math.sin(a), Math.cos(a));
  return w >= BAY.a0 && w <= BAY.a1;
};
const ceiling = (a, r) => (inBay(a) ? BAY.top + ((BAY.crown - BAY.top) * (WALL - r)) / (WALL - LINTEL) : domeY(r));
const TRUNK = [[4.05, PIT - 0.08, 0], [4.04, -0.55, 0.012], [4.06, 0.1, -0.012], [4.05, 0.9, 0.006]];

// The gap round to the next strut and the one before, in radians.
const gaps = (i) => {
  const n = STRUTS.length;
  const next = (((STRUTS[(i + 1) % n].a - STRUTS[i].a) % TAU) + TAU) % TAU;
  const prev = (((STRUTS[i].a - STRUTS[(i + n - 1) % n].a) % TAU) + TAU) % TAU;
  return [prev, next];
};

// The six struts' lines, [x, y, z] points: the trunk, and limbs[0] toward the strut before and
// limbs[1] toward the next. Limbs end under the dome (domeY less 0.2, less their own thickness)
// and each is a little different from the others. room.js hangs its drapes from these.
export function strutPaths() {
  return STRUTS.map(({ a, r }, i) => {
    const [prev, next] = gaps(i);
    const limb = (side) => {
      const half = (side < 0 ? prev : next) / 2;
      return LIMB.map(([lr, ly, ls], j, all) => {
        const inner = j > 0 && j < all.length - 1;
        const wob = (n) => hash(i * 7.1 + side * 3.3 + j * n) - 0.5;
        const s = (crossing(i, side) ? CROSS[j] : ls) * (1 + (inner ? 0.14 * wob(1.7) : 0));
        const rr = lr * (r / 4.05) + (inner ? 0.14 * wob(2.9) : 0);
        const thick = 0.26 - (0.14 * j) / (all.length - 1);
        const b = a + side * s * half;
        const last = j === all.length - 1;
        const top = ceiling(b, rr);
        const cap = last ? top + 0.06 : j >= FROM ? top - 0.03 : top - thick - 0.06;  // under the ceiling, then half sunk in it, the end into it
        const y = Math.min(ly + (inner ? 0.12 * wob(4.3) : 0), cap);
        return polar(b, rr, y);
      });
    };
    return {
      a,
      trunk: TRUNK.map(([tr, ty, ts]) => polar(a + ts * (i % 2 ? 1 : -1), tr * (r / 4.05), ty)),
      limbs: [limb(-1), limb(1)],
      spur: null,
    };
  });
}

// A length of coral along a smooth curve through `points`: a bony, flattened section `w0` by
// `h0` thinning to `w1` by `h1`, fluted, knotted and uneven in girth, twisting `twist` turns
// along its length, flared where it grows from the floor by `flare`. Its uv run round it a whole
// number of tiles and along it a unit every quarter metre, as kit.js coral() lays them, for the
// coral materials' drawn skin. `hold` pulls every vertex below HELD back inside `hold.r` of the
// point `hold.at`: a trunk never reaches past its strut's girth where the owner walks.
function growth(points, [w0, h0], [w1, h1], segs, sides, seed, twist, flare, rough = 1, hold = null) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  const round = Math.max(1, Math.round((Math.PI * (w0 + h0 + w1 + h1)) / 2 / 0.25));
  const length = curve.getLength() / 0.25;
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, c);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const swell = (1 + flare * (1 - u) ** 6) * (1 + rough * (0.12 * Math.sin(u * 13 + seed) + 0.07 * Math.sin(u * 31 + seed * 2) + 0.05 * Math.sin(u * 57 + seed * 3)));
    const w = (w0 + (w1 - w0) * u) * swell;
    const h = (h0 + (h1 - h0) * u) * swell;
    const turn = seed + twist * TAU * u;
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const k = 1 + rough * (0.12 * Math.sin(a * 3 + u * 7 + seed) + 0.06 * Math.sin(a * 5 - u * 13 + seed * 2) + 0.1 * Math.exp(-((((u * 9 + seed) % 1) - 0.5) ** 2) / 0.01) * Math.max(0, Math.sin(a + seed)));
      const x = Math.cos(a) * w * k;
      const y = Math.sin(a) * h * k;
      const ca = Math.cos(turn);
      const sa = Math.sin(turn);
      const rx = x * ca - y * sa;
      const ry = x * sa + y * ca;
      let px = c.x + rx * n.x + ry * b.x;
      const py = c.y + rx * n.y + ry * b.y;
      let pz = c.z + rx * n.z + ry * b.z;
      if (hold && py < HELD) {
        const dx = px - hold.at[0];
        const dz = pz - hold.at[1];
        const d = Math.hypot(dx, dz);
        if (d > hold.r) {
          px = hold.at[0] + (dx * hold.r) / d;
          pz = hold.at[1] + (dz * hold.r) / d;
        }
      }
      position.push(px, py, pz);
      uv.push((j / sides) * round, u * length + seed);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

// Pieces joined into one geometry with their indices kept, so each ring's corners share one
// normal and the struts shade round, not as folded facets.
function joined(pieces) {
  let count = 0;
  for (const piece of pieces) count += piece.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['uv', 2]]) {
    const array = new Float32Array(count * size);
    let at = 0;
    for (const piece of pieces) {
      array.set(piece.attributes[name].array, at);
      at += piece.attributes[name].array.length;
    }
    merged.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  const index = [];
  let base = 0;
  for (const piece of pieces) {
    for (const v of piece.index.array) index.push(v + base);
    base += piece.attributes.position.count;
  }
  merged.setIndex(index);
  merged.computeVertexNormals();
  return merged;
}

// The struts' modelling, baked into vertex colours: a warm key from the lit platform's edge and the
// floor's glow on the flank facing the room, a gold rim off the wall's lamps on the flank toward
// the wall, so a strut seen from the doors is lit at its edges and dark down its middle, the
// undersides of the limbs in shade, and large brown stains over the crust that the bump's cracks
// break up (12, 16, 20, 44).
function modelled(geometry) {
  const p = geometry.attributes.position;
  const n = geometry.attributes.normal;
  const color = new Float32Array(p.count * 3);
  const mottle = (x, y, z) => 0.5 + 0.25 * Math.sin(x * 2.3 + y * 1.1) * Math.sin(z * 2.9 - y * 0.7) + 0.25 * Math.sin(x * 5.1 - z * 4.3 + y * 3.7);
  for (let i = 0; i < p.count; i += 1) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const [nx, ny, nz] = [n.getX(i), n.getY(i), n.getZ(i)];
    const out = Math.hypot(x, z) || 1;
    const toward = -(nx * x + nz * z) / out;                    // facing the room's middle
    const lit = Math.max(0, (toward - 0.55 * ny) / Math.hypot(1, 0.55));
    const back = Math.max(0, -toward * 0.8 + 0.3 * ny);         // facing the wall's lamps
    const side = 1 - Math.abs(toward);                          // the edge where the flank turns away
    const stain = Math.max(0, mottle(x, y, z) - 0.45) * 0.9;    // the brown patches
    const k = 0.42 + 0.62 * lit + 0.42 * back * back + 0.3 * side ** 3 - 0.16 * Math.max(0, -ny) - 0.2 * stain;
    const low = y < 0 ? 0.8 : 1;                                // below the platform the pit's dark takes them
    const v = Math.max(0.16, k) * low;
    color.set([v * 0.9, v * (0.9 - 0.06 * stain), v * (0.84 - 0.1 * stain)], i * 3);  // pale bone, a little browner in the stains (44, 19)
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  return geometry;
}

// The dark hollow in one strut's foot: a black cave in the crust, its lip a ring of the stained
// coral, on the side that looks toward the stairs' mouth.
function hollow(room, mats, strut) {
  const at = [strut.r * Math.sin(strut.a), strut.r * Math.cos(strut.a)];
  const mouth = [4.7 * Math.sin(WELL_AT) - at[0], 4.7 * Math.cos(WELL_AT) - at[1]];
  const face = Math.atan2(mouth[0], mouth[1]);
  const reach = 0.31;
  const y = PIT + 0.55;
  const cave = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), basic('#030100'));
  cave.position.set(at[0] + reach * Math.sin(face), y, at[1] + reach * Math.cos(face));
  cave.scale.set(0.2, 0.42, 0.12);
  cave.rotation.y = face;
  room.add(cave);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(1, 0.2, 6, 16), mats.coralDark);
  lip.position.set(at[0] + (reach + 0.07) * Math.sin(face), y, at[1] + (reach + 0.07) * Math.cos(face));
  lip.scale.set(0.23, 0.47, 0.1);
  lip.rotation.y = face;
  room.add(lip);
}

// Build into the console room's zone. Returns what idle moves: the coral's materials.
export function build({ zones, mats }) {
  const room = zones.console;
  const made = { sand: [], coral: [], dark: [] };
  strutPaths().forEach(({ trunk, limbs }, i) => {
    const strut = STRUTS[i];
    const hold = { at: [strut.r * Math.sin(strut.a), strut.r * Math.cos(strut.a)], r: strut.girth - 0.01 };
    made.coral.push(growth(trunk, [0.4, 0.34], [0.3, 0.27], 22, 14, i * 1.7, 0.5, 0.22, 0.7, hold));
    made.dark.push(growth(trunk.slice(0, 2), [0.41, 0.36], [0.4, 0.35], 8, 14, i * 1.3 + 0.4, -0.2, 0.1, 0.8, hold));
    limbs.forEach((limb, k) => {
      // Thick all the way up (18, 19, 21, 30), turning as it climbs (16, 19); its foot no fatter
      // than before, by the walk round the pit.
      const thick = 0.27 + 0.04 * hash(i + k * 3);
      made[(i + k) % 2 ? 'coral' : 'sand'].push(growth(limb, [0.3 + 0.03 * hash(i + k * 5), thick], [0.16, 0.12], 30, 10, i * 2.3 + k * 0.9, k ? 0.6 : -0.6, 0, 1));
    });
  });
  hollow(room, mats, STRUTS[HOLLOW]);
  const skins = [['sand', mats.sand], ['coral', mats.coral], ['dark', mats.coralDark]].map(([name, material]) => {
    const copy = material.clone();
    copy.vertexColors = true;
    if (!plain) copy.color.lerp(SANDY, name === 'dark' ? 0.25 : 0.6);  // pale sand, never brown (the target)
    copy.bumpScale = plain ? 1.8 : 3.4;                                   // the cracks and the stipple read in shade too
    if (!plain) copy.emissiveMap = copy.map;                // its own light shows its pits and stains, never a flat tan over them
    bone(copy, { relief: plain ? 1.2 : 2.4, grime: name === 'dark' ? 1 : 0.75 });        // bone: pitted and ridged, darker in its hollows (worn.js)
    room.add(new THREE.Mesh(modelled(joined(made[name])), copy));
    return { material: copy, base: copy.color.clone() };
  });
  return { skins };
}

const TEAL = new THREE.Color('#0C8466');
const SHADE = new THREE.Color('#0C5644');
const SANDY = new THREE.Color('#F6E8D2');
const BONE = new THREE.Color('#2A1C0A').lerp(new THREE.Color(plain ? '#F0D0A0' : '#F0DCC0'), 0.2);  // the coral's own light under the amber: warm bone to tan, catching the wall's gold (the target)

// The coral takes the flight's wash as the rest of the room does, and the room's level and lamps.
export function idle(t, parts, drive = {}, all = {}) {
  if (!parts?.skins) return;
  const shell = all?.room ?? {};
  const wash = shell.wash ?? 0;
  const shine = shell.shine ?? 1;
  const amber = (1 - 0.2 * (shell.away ?? 0)) * (drive.cloister ? 0.7 : 1);
  for (const skin of parts.skins) {
    skin.material.emissive.copy(BONE).multiplyScalar((plain ? 0.5 : 1.2) * Math.min(1.3, shine) * amber).lerp(TEAL, 0.8 * wash).multiplyScalar(1 - 0.88 * wash);
    skin.material.color.copy(skin.base).lerp(SHADE, 0.92 * wash);
  }
}
