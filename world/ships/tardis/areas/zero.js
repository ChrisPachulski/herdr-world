// The Doctor's bedroom, which is also the zero room: a round room of pale roundels under a low
// dome, lit soft and cool from a slowly turning oculus of Gallifreyan script. A four-poster bed,
// a wingback chair by a shelf of books, a round window on the stars, and in the middle the zero
// field, a ring of light in the floor where a few small things float and turn and never land.
// The doors slide apart as the owner comes to them.
import { THREE, std, basic, canvasTex } from '../../../../storyboard/rig.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, ZERO, AREAS, tollAt, ARCH } from '../plan.js';
import { outline, standing } from './corridors.js';
import { hash, bundle } from './wardrobe.js';

const [CX, CZ] = ZERO.at;
const R = ZERO.r;
const WALL = 4.0;                                   // the wall's height, where the dome starts
const DOME = 6.5;                                   // the radius of the dome's sphere
const BASE = LEVEL + WALL - Math.sqrt(DOME * DOME - R * R);
const RIM = Math.asin(R / DOME);                    // the dome's foot, as an angle from its top
const EYE = 0.2;                                    // the oculus, as an angle from the dome's top
const PLATE = 1.6;                                  // half the flat wall the doors are framed in, out to where the round wall meets it
const GAP = Math.asin(PLATE / R);                   // half the opening in the round wall the flat wall fills
// How high the opening in the wall goes: over the crown of the round-headed doorway it frames.
const LINTEL = ARCH.tall + 0.2;
const FIELD = 1.25;                                 // the zero field's radius
const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];
const anchors = AREAS.find((entry) => entry.id === 'zero').anchors;

///////////////
// Surfaces
///////////////

// Pale wall with roundels in a honeycomb, one metre to the tile: the colour, and the soft light
// in the roundels' hollows.
function roundels() {
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#000000' : '#D8D0C0';
    pen.fillRect(0, 0, w, h);
    const s = w / 2;
    // Each roundel is a dish let into the wall: a hard rim, and a crescent of shadow under its
    // upper lip.
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
      const disc = (r, dy = 0) => {
        pen.beginPath();
        pen.arc(x, y + dy, r, 0, TAU);
        pen.fill();
      };
      if (lit) {
        const glow = pen.createRadialGradient(x, y, 0, x, y, s * 0.36);
        glow.addColorStop(0, '#D8D4E8');
        glow.addColorStop(0.72, '#9088A8');
        glow.addColorStop(0.86, '#201C28');
        glow.addColorStop(1, '#000000');
        pen.fillStyle = glow;
        disc(s * 0.36);
        continue;
      }
      pen.fillStyle = '#8E8678';
      disc(s * 0.4);
      pen.fillStyle = '#A49C8C';
      disc(s * 0.36);
      pen.save();
      pen.beginPath();
      pen.arc(x, y, s * 0.36, 0, TAU);
      pen.clip();
      const dish = pen.createRadialGradient(x, y + s * 0.02, 0, x, y + s * 0.06, s * 0.36);
      dish.addColorStop(0, '#F0ECE4');
      dish.addColorStop(0.8, '#DAD4C8');
      dish.addColorStop(1, '#C8C0B2');
      pen.fillStyle = dish;
      disc(s * 0.36, s * 0.07);
      pen.restore();
      pen.strokeStyle = '#F6F2EA';
      pen.lineWidth = s * 0.03;
      pen.beginPath();
      pen.arc(x, y, s * 0.42, 0, TAU);
      pen.stroke();
    }
  };
  const map = canvasTex(256, 256, draw(false));
  const glow = canvasTex(256, 256, draw(true));
  for (const texture of [map, glow]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  const wall = std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#C8C0E0', ei: 0.3 });
  wall.map = map;
  wall.emissiveMap = glow;
  return wall;
}

// Pale stone floor, inlaid with rings of brass round the zero field.
function stone() {
  const texture = canvasTex(1024, 1024, (pen, w) => {
    pen.fillStyle = '#B0ACA6';
    pen.fillRect(0, 0, w, w);
    const c = w / 2;
    for (let i = 0; i < 18; i += 1) {
      const a0 = (i / 18) * TAU;
      pen.strokeStyle = 'rgba(60, 50, 40, 0.35)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(c + Math.cos(a0) * c * 0.3, c + Math.sin(a0) * c * 0.3);
      pen.lineTo(c + Math.cos(a0) * c, c + Math.sin(a0) * c);
      pen.stroke();
    }
    for (const [r, width, color] of [[0.3, 6, '#9A7A44'], [0.33, 2, '#9A7A44'], [0.62, 3, 'rgba(60, 50, 40, 0.35)'], [0.9, 8, '#8A6A3A']]) {
      pen.strokeStyle = color;
      pen.lineWidth = width;
      pen.beginPath();
      pen.arc(c, c, c * r, 0, TAU);
      pen.stroke();
    }
    gallifreyan(pen, c, c, c * 0.27, 'rgba(120, 96, 60, 0.6)', 11);
  });
  const floor = std('#FFFFFF', { rough: 0.55, flat: false });
  floor.map = texture;
  return floor;
}

// The night outside the round window: stars, and a nebula across them.
function night() {
  return canvasTex(512, 512, (pen, w) => {
    pen.fillStyle = '#04040C';
    pen.fillRect(0, 0, w, w);
    for (const [x, y, r, color] of [[0.62, 0.4, 0.42, 'rgba(120, 60, 160, 0.45)'], [0.35, 0.62, 0.3, 'rgba(40, 90, 170, 0.4)'], [0.7, 0.55, 0.16, 'rgba(230, 140, 160, 0.3)']]) {
      const cloud = pen.createRadialGradient(x * w, y * w, 0, x * w, y * w, r * w);
      cloud.addColorStop(0, color);
      cloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pen.fillStyle = cloud;
      pen.fillRect(0, 0, w, w);
    }
    for (let i = 0; i < 420; i += 1) {
      const big = hash(i * 3.3) > 0.94;
      pen.fillStyle = `rgba(255, ${230 + Math.floor(hash(i) * 25)}, ${210 + Math.floor(hash(i * 2) * 45)}, ${0.35 + 0.65 * hash(i * 5.1)})`;
      pen.beginPath();
      pen.arc(hash(i * 7.7) * w, hash(i * 9.1) * w, big ? 2.2 : 0.5 + hash(i * 4.4), 0, TAU);
      pen.fill();
    }
  });
}

///////////////
// Shell
///////////////

// The round wall, facing in, in rows at `heights` above the floor, with uv in metres, leaving out
// the door's opening below LINTEL.
function drum(parent, material, heights) {
  const around = 64;
  const tiles = 25;
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  for (const h of heights) {
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * TAU;
      position.push(...at(a, R, LEVEL + h));
      normal.push(-Math.sin(a), 0, -Math.cos(a));
      uv.push((k / around) * tiles, h / 1.25);
    }
  }
  for (let i = 0; i < heights.length - 1; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = ((k + 0.5) / around) * TAU;
      if (heights[i] < LINTEL && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GAP) continue;
      const p = i * (around + 1) + k;
      const q = p + around + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  parent.add(new THREE.Mesh(geometry, material));
}

// The dome, its ribs, and the oculus at its top, which turns.
function dome(room, pile, mats) {
  const shell = new THREE.Mesh(new THREE.SphereGeometry(DOME, 48, 7, 0, TAU, EYE, RIM - EYE), std('#E4DED2', { rough: 0.9, flat: false, side: THREE.BackSide, emissive: '#B8B0D0', ei: 0.12 }));
  shell.position.set(CX, BASE, CZ);
  room.add(shell);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const rib = new THREE.TorusGeometry(DOME - 0.04, 0.05, 3, 10, RIM - EYE).rotateZ(Math.PI / 2 - RIM).rotateY(a - Math.PI / 2);
    pile.put(mats.brass, rib, [CX, BASE, CZ]);
  }
  const cornice = new THREE.TorusGeometry(R - 0.05, 0.09, 4, 64).rotateX(Math.PI / 2);
  pile.put(mats.brass, cornice, [CX, LEVEL + WALL, CZ]);
  const rail = new THREE.TorusGeometry(R - 0.02, 0.03, 3, 60, TAU - 2 * GAP).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - GAP);
  pile.put(mats.brass, rail, [CX, LEVEL + 0.95, CZ]);
  const ring = DOME * Math.sin(EYE);
  const top = BASE + DOME * Math.cos(EYE);
  pile.put(mats.brass, new THREE.TorusGeometry(ring, 0.1, 4, 32).rotateX(Math.PI / 2), [CX, top, CZ]);
  const script = canvasTex(512, 512, (pen, w) => {
    const glow = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    glow.addColorStop(0, '#F4F0FF');
    glow.addColorStop(1, '#B8B0E0');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.44, 'rgba(110, 96, 170, 0.75)', 5);
    for (const [x, y, r, seed] of [[0.27, 0.3, 0.11, 2], [0.74, 0.32, 0.09, 8], [0.7, 0.74, 0.1, 13]]) gallifreyan(pen, x * w, y * w, r * w, 'rgba(110, 96, 170, 0.6)', seed);
  });
  const eye = new THREE.Mesh(new THREE.CircleGeometry(ring, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: script, toneMapped: false }));
  eye.position.set(CX, top + 0.05, CZ);
  room.add(eye);
  return eye;
}

// The door's two leaves are one sheet of warm copper (the target's: a new penny in lamplight),
// pressed with dishes in the wall's honeycomb, each shaded as a bowl lit from above, a dark
// crescent under its upper rim and a lit lip along its lower; faint lilac lights lie between
// them. Its centre lens is glass pressed in rings, in a copper ring; the bar where the leaves
// meet stands proud. Drawn here for the door alone.
function copperDoor() {
  const s = 256;
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#3E2E18' : '#C89A62';
    pen.fillRect(0, 0, w, h);
    if (!lit) {
      for (let k = 0; k < 240; k += 1) {
        pen.fillStyle = k % 2 ? 'rgba(255,222,176,0.05)' : 'rgba(90,40,12,0.06)';
        pen.fillRect(0, hash(k * 4.3) * h, w, 1 + 2 * hash(k * 7.1));
      }
    }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
      const r = s * 0.36;
      if (lit) continue;
      pen.save();
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.clip();
      pen.fillStyle = '#C0905A';
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      const shade = pen.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 1.45);
      shade.addColorStop(0, 'rgba(255,214,160,0.18)');
      shade.addColorStop(0.4, 'rgba(0,0,0,0)');
      shade.addColorStop(0.68, 'rgba(60,24,6,0.42)');
      shade.addColorStop(1, 'rgba(40,14,2,0.72)');
      pen.fillStyle = shade;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      pen.restore();
      pen.lineWidth = r * 0.08;
      pen.strokeStyle = 'rgba(255,232,190,0.85)';
      pen.beginPath();
      pen.arc(x, y, r * 0.97, Math.PI * 0.12, Math.PI * 0.88);
      pen.stroke();
      pen.lineWidth = r * 0.04;
      pen.strokeStyle = 'rgba(50,20,4,0.55)';
      pen.beginPath();
      pen.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
    }
    if (lit) {
      // The lilac lights between the dishes, soft.
      for (const [x, y] of [[w / 2, 0], [0, h / 2], [w, h / 2], [w / 2, h]]) {
        const g = pen.createRadialGradient(x, y, 0, x, y, s * 0.4);
        g.addColorStop(0, 'rgba(210,170,250,0.22)');
        g.addColorStop(1, 'rgba(226,196,255,0)');
        pen.fillStyle = g;
        pen.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
      }
    }
  };
  const sheet = std('#FFFFFF', { rough: 0.38, metal: 0.15, flat: false });
  sheet.map = canvasTex(512, 512, draw(false));
  sheet.emissiveMap = canvasTex(512, 512, draw(true));
  for (const map of [sheet.map, sheet.emissiveMap]) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.25, 1.25);
  }
  sheet.emissive = new THREE.Color('#FFFFFF');
  sheet.emissiveIntensity = 1;
  const lens = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.5, '#E6DEFF');
    g.addColorStop(1, '#A898D8');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 1; k < 9; k += 1) {
      pen.strokeStyle = k % 2 ? 'rgba(120,100,170,0.35)' : 'rgba(255,255,255,0.4)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w / 2, h / 2, k * 7, 0, TAU);
      pen.stroke();
    }
  }), toneMapped: false });
  const copper = std('#D49C5C', { rough: 0.3, metal: 0.35, flat: false, emissive: '#5A3C1C', ei: 1 });
  return { sheet, lens, copper };
}

// The door's frame, the corridor's own round, and two leaves that slide apart into the wall.
function doors(room, mats) {
  const look = [0, -1];
  const z = CZ + R - 0.27;
  const hole = outline('door', ZERO.door, ARCH.tall);
  const frame = new THREE.Shape([[PLATE, 0], [PLATE, LINTEL], [-PLATE, LINTEL], [-PLATE, 0], ...hole].map(([p, q]) => new THREE.Vector2(p, q)));
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(frame, 1), std('#D8D0C0', { rough: 0.85, flat: false }));
  plate.matrixAutoUpdate = false;
  plate.matrix.copy(standing([CX, LEVEL, z], look));
  room.add(plate);
  const trim = new THREE.Shape(hole.map(([p, q]) => new THREE.Vector2(p * 1.08, q * 1.03)));
  trim.holes.push(new THREE.Path(hole.map(([p, q]) => new THREE.Vector2(p, q))));
  const band = new THREE.Mesh(new THREE.ShapeGeometry(trim, 1).translate(0, 0, 0.01), mats.brass);
  band.matrixAutoUpdate = false;
  band.matrix.copy(plate.matrix);
  room.add(band);
  const { sheet: pale, lens: light, copper } = copperDoor();
  const seal = new THREE.TorusGeometry(0.24, 0.035, 6, 28, Math.PI);
  const leaves = [];
  for (const k of [-1, 1]) {
    const half = hole.filter(([p]) => p * k >= -0.001);
    if (k < 0) half.push([0, 0]);
    else half.unshift([0, 0]);
    const leaf = new THREE.Group();
    leaf.matrixAutoUpdate = false;
    leaf.userData.base = standing([CX, LEVEL, z + 0.1], look);
    leaf.userData.k = k;
    leaf.add(new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(half.map(([p, q]) => new THREE.Vector2(p, q))), { depth: 0.04, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.02), pale));
    for (const side of [1, -1]) {
      // Each half of the seal on its own leaf, front and back: the back's is turned to face the
      // corridor, so it is drawn from the other side of its middle.
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20, (k < 0) === (side > 0) ? Math.PI / 2 : -Math.PI / 2, Math.PI), light);
      disc.position.set(0, 1.35, side * 0.025);
      if (side < 0) disc.rotation.y = Math.PI;
      leaf.add(disc);
      const rim = new THREE.Mesh(seal, copper);
      rim.position.set(0, 1.35, side * 0.03);
      rim.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2;
      leaf.add(rim);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.5, 0.08), copper);   // the bar, standing proud
      edge.position.set(k * 0.015, 1.25, 0);
      leaf.add(edge);
    }
    room.add(leaf);
    leaves.push(leaf);
  }
  return leaves;
}

function slide(leaves, open) {
  const ease = open * open * (3 - 2 * open);
  for (const leaf of leaves) {
    leaf.matrix.copy(leaf.userData.base).multiply(new THREE.Matrix4().makeTranslation(leaf.userData.k * ease * (ZERO.door / 2 + 0.02), 0, 0));
    leaf.matrixWorldNeedsUpdate = true;
  }
}

///////////////
// Furniture
///////////////

// A group standing at `where` on the floor, looking along `facing` (0 toward -z).
function stand(room, where, facing) {
  const group = new THREE.Group();
  group.position.set(where[0], LEVEL, where[2]);
  group.rotation.y = facing;
  room.add(group);
  return group;
}

// The four-poster, its foot toward local -z: a dark frame, white linen, a deep blue quilt, and
// sheer curtains tied back at the posts.
function bed(room, mats) {
  const { at: where, facing } = anchors.bed;
  const group = stand(room, where, facing);
  const pile = heap(group);
  const wood = std('#5A3420', { rough: 0.5, flat: false });
  const linen = std('#EEEAE2', { rough: 0.95, flat: false });
  const quilt = std('#34508E', { rough: 0.9, flat: false });
  const [w, l] = [1.5, 2.1];
  pile.put(wood, new THREE.BoxGeometry(w + 0.1, 0.24, l + 0.1), [0, 0.32, 0]);
  pile.put(linen, new THREE.BoxGeometry(w, 0.22, l), [0, 0.55, 0]);
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.06, l * 0.66), [0, 0.67, -l * 0.17]);
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.36, 0.05), [0, 0.5, -l / 2 - 0.02]);
  for (const k of [-1, 1]) pile.put(quilt, new THREE.BoxGeometry(0.05, 0.3, l * 0.66), [k * (w / 2 + 0.03), 0.53, -l * 0.17]);
  pile.put(linen, new THREE.BoxGeometry(w - 0.06, 0.05, 0.35), [0, 0.68, 0.14], [-0.35, 0, 0]);
  for (const k of [-1, 1]) pile.put(linen, new THREE.CapsuleGeometry(0.11, 0.45, 2, 8).rotateZ(Math.PI / 2), [k * 0.36, 0.76, l / 2 - 0.3], [0.2, 0, 0], [1, 0.8, 1.4]);
  const board = new THREE.Shape();
  board.moveTo(-w / 2 - 0.05, 0);
  board.lineTo(w / 2 + 0.05, 0);
  board.lineTo(w / 2 + 0.05, 1.05);
  board.absarc(0, 1.05, w / 2 + 0.05, 0, Math.PI, false);
  board.lineTo(-w / 2 - 0.05, 0);
  board.holes.push(new THREE.Path().absarc(0, 1.08, 0.38, 0, TAU, true));
  pile.put(wood, new THREE.ExtrudeGeometry(board, { depth: 0.06, bevelEnabled: false, curveSegments: 12 }), [0, 0.2, l / 2 + 0.02]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.4, 0.025, 4, 28), [0, 1.28, l / 2 + 0.05]);
  pile.put(std('#C8C0E0', { rough: 0.6, emissive: '#A8A0D0', ei: 0.35 }), new THREE.CircleGeometry(0.38, 28).rotateY(Math.PI), [0, 1.28, l / 2 + 0.05]);
  const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [i * (w / 2 + 0.06), j * (l / 2 + 0.06)]);
  for (const [x, z] of posts) {
    pile.put(wood, new THREE.CylinderGeometry(0.04, 0.05, 2.3, 8), [x, 1.15, z]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.06, 8, 5), [x, 2.34, z]);
  }
  for (const k of [-1, 1]) {
    pile.put(wood, new THREE.BoxGeometry(0.06, 0.08, l + 0.12), [k * (w / 2 + 0.06), 2.26, 0]);
    pile.put(wood, new THREE.BoxGeometry(w + 0.12, 0.08, 0.06), [0, 2.26, k * (l / 2 + 0.06)]);
  }
  const sheer = std('#F0ECF4', { rough: 1, flat: false, side: THREE.DoubleSide, opacity: 0.55 });
  sheer.depthWrite = false;
  pile.put(sheer, new THREE.PlaneGeometry(w + 0.12, l + 0.12).rotateX(-Math.PI / 2), [0, 2.22, 0]);
  for (const [x, z] of posts) {
    const fold = [];
    for (let i = 0; i <= 8; i += 1) {
      const y = 2.22 - (i / 8) * 1.9;
      const pinch = Math.exp(-(((y - 1.1) / 0.18) ** 2));
      fold.push([x * (1 - 0.12 * (1 - pinch)), y, z * (1 - 0.1 * (1 - pinch))]);
    }
    const gather = new THREE.LatheGeometry([[0.001, 0], [0.16, 0.05], [0.12, 0.6], [0.04, 1.1], [0.12, 1.5], [0.2, 1.95], [0.001, 2.0]].map(([r, y]) => new THREE.Vector2(r, y)), 7);
    pile.put(sheer, gather, [x * 0.97, 0.22, z * 0.97]);
    pile.put(mats.brass, new THREE.TorusGeometry(0.05, 0.012, 3, 8).rotateX(Math.PI / 2), [x * 0.97, 1.32, z * 0.97]);
  }
  pile.done();
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2).scale(1.3, 1, 1.75), std('#5A4A7A', { rough: 1, flat: false }));
  rug.position.set(0, 0.006, -0.2);
  group.add(rug);
  const border = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.94, 40).rotateX(-Math.PI / 2).scale(1.3, 1, 1.75), std('#B89A5A', { rough: 1 }));
  border.position.set(0, 0.008, -0.2);
  group.add(border);
}

// The round table by the bed, where the fob watch is left, and the standing lamp at the bed's
// head, which is one of the room's two lights.
function bedside(room, pile, mats) {
  const watch = anchors.fobwatch.at;
  const wood = std('#3A2216', { rough: 0.5, flat: false });
  pile.put(wood, new THREE.CylinderGeometry(0.3, 0.3, 0.035, 20), [watch[0], watch[1] - 0.035, watch[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8), [watch[0], LEVEL + 0.29, watch[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.2, 0.22, 0.04, 14), [watch[0], LEVEL + 0.02, watch[2]]);
  const head = anchors.bed.at;
  const spot = [head[0] - 1.25, head[2] - 1.25];
  pile.put(mats.brass, new THREE.CylinderGeometry(0.018, 0.018, 1.5, 6), [spot[0], LEVEL + 0.75, spot[1]]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14), [spot[0], LEVEL + 0.015, spot[1]]);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 16, 1, true), std('#F0D8B0', { rough: 1, flat: false, side: THREE.DoubleSide, emissive: '#FFC880', ei: 0.8 }));
  shade.position.set(spot[0], LEVEL + 1.55, spot[1]);
  room.add(shade);
  return [spot[0], LEVEL + 1.5, spot[1]];
}

// The wingback chair, a little table with a book and a cup, and the shelf of books round the
// wall behind them.
function reading(room, pile, mats) {
  const books = bundle();
  const [a0, a1] = [1.95, 2.75];
  const wood = std('#3A2216', { rough: 0.55, flat: false });
  const segs = Math.round((a1 - a0) * 14);
  for (let i = 0; i < 6; i += 1) {
    const y = LEVEL + 0.08 + i * 0.4;
    pile.put(wood, new THREE.RingGeometry(4.62, R, segs, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), [CX, y, CZ]);
    if (i === 5) break;
    let n = 0;
    for (let a = a0 + 0.02; a < a1 - 0.02; n += 1) {
      const k = i * 100 + n;
      const thick = 0.035 + 0.04 * hash(k * 1.7);
      const tall = 0.24 + 0.1 * hash(k * 2.3);
      const lean = hash(k * 5.9) > 0.92 ? 0.25 : 0;
      const tone = ['#5A1E1E', '#1E3A2A', '#2A2A4A', '#6A4A2A', '#8A6A3A', '#3A2A1E', '#7A2A3A', '#C8B890'][Math.floor(hash(k * 3.1) * 8)];
      const m = new THREE.Matrix4().makeRotationY(a + Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(lean));
      m.setPosition(...at(a, 4.84, y + 0.02 + tall / 2));
      books.add(new THREE.BoxGeometry(thick, tall, 0.22), m, tone);
      a += (thick + 0.004 + (hash(k * 7.3) > 0.9 ? 0.08 : 0)) / 4.84;
    }
  }
  for (const a of [a0, a1]) pile.put(wood, new THREE.BoxGeometry(0.04, 2.1, 0.4), at(a, 4.82, LEVEL + 1.05), [0, a, 0]);
  books.done(room, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }));

  const spot = at((a0 + a1) / 2, 3.3, LEVEL);
  const chair = stand(room, spot, Math.atan2(spot[0] - CX, spot[2] - CZ));
  const seat = heap(chair);
  const velvet = std('#2A4A3A', { rough: 0.95, flat: false });
  seat.put(velvet, new THREE.BoxGeometry(0.72, 0.16, 0.66), [0, 0.42, 0]);
  seat.put(velvet, new THREE.BoxGeometry(0.72, 0.85, 0.14), [0, 0.85, 0.3], [-0.12, 0, 0]);
  for (const k of [-1, 1]) {
    seat.put(velvet, new THREE.BoxGeometry(0.12, 0.24, 0.62), [k * 0.38, 0.6, 0.02]);
    seat.put(velvet, new THREE.BoxGeometry(0.1, 0.5, 0.3), [k * 0.38, 1.0, 0.18], [0, k * 0.35, 0]);
    for (const j of [-1, 1]) seat.put(wood, new THREE.CylinderGeometry(0.025, 0.02, 0.34, 6), [k * 0.32, 0.17, j * 0.28]);
  }
  seat.done();
  const table = at((a0 + a1) / 2 - 0.42, 3.4, LEVEL);
  pile.put(wood, new THREE.CylinderGeometry(0.24, 0.24, 0.03, 16), [table[0], LEVEL + 0.6, table[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.03, 0.04, 0.58, 6), [table[0], LEVEL + 0.3, table[2]]);
  pile.put(std('#7A2A2A', { rough: 0.8 }), new THREE.BoxGeometry(0.16, 0.04, 0.22), [table[0] - 0.05, LEVEL + 0.635, table[2]], [0, 0.4, 0]);
  pile.put(std('#F0ECE4', { rough: 0.4 }), new THREE.CylinderGeometry(0.04, 0.03, 0.07, 10), [table[0] + 0.1, LEVEL + 0.65, table[2] + 0.05]);
}

// The round window on the stars, opposite the door.
function window_(room, pile, mats) {
  const where = at(Math.PI, R - 0.04, LEVEL + 1.95);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshBasicMaterial({ map: night(), toneMapped: false }));
  glass.position.set(...where);
  room.add(glass);
  pile.put(mats.brass, new THREE.TorusGeometry(0.88, 0.07, 5, 40), where);
  pile.put(mats.brass, new THREE.TorusGeometry(0.62, 0.015, 3, 32), [where[0], where[1], where[2] + 0.02]);
  for (let i = 0; i < 8; i += 1) pile.put(mats.brass, new THREE.SphereGeometry(0.04, 6, 4), [where[0] + Math.cos((i * TAU) / 8) * 0.98, where[1] + Math.sin((i * TAU) / 8) * 0.98, where[2] + 0.03]);
}

///////////////
// The zero field
///////////////

// The ring in the floor, a faint pool of light inside it, and the things that float over it.
function field(room, mats) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(FIELD - 0.08, FIELD, 48).rotateX(-Math.PI / 2), basic('#C8C0FF', { additive: true, opacity: 0.8 }));
  ring.name = 'zero-field';
  ring.position.set(CX, LEVEL + 0.012, CZ);
  room.add(ring);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(FIELD - 0.08, 48).rotateX(-Math.PI / 2), basic('#6A60B0', { additive: true, opacity: 0.07 }));
  pool.position.set(CX, LEVEL + 0.01, CZ);
  room.add(pool);

  const things = [];
  const add = (mesh, y, spin) => {
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.userData = { y, spin, x: mesh.position.x, z: mesh.position.z };
    mesh.position.set(0, 0, 0);
    holder.position.set(CX + holder.userData.x, LEVEL + y, CZ + holder.userData.z);
    room.add(holder);
    things.push(holder);
  };
  const book = new THREE.Group();
  const cover = std('#5A1E22', { rough: 0.8 });
  const pages = std('#F0E8D4', { rough: 0.9 });
  for (const k of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.21), cover);
    side.position.set(k * 0.075 * Math.cos(0.3), k * 0.0, 0);
    side.rotation.z = -k * 0.3;
    book.add(side);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.2), pages);
    leaf.position.set(k * 0.07 * Math.cos(0.3), 0.014, 0);
    leaf.rotation.z = -k * 0.3;
    book.add(leaf);
  }
  book.position.set(-0.45, 0, 0.2);
  add(book, 1.25, 0.11);
  const cup = new THREE.Group();
  const china = std('#F4F2EE', { rough: 0.3, flat: false });
  cup.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.03, 0], [0.045, 0.02], [0.05, 0.075], [0.046, 0.075], [0.04, 0.02], [0.001, 0.012]].map(([r, y]) => new THREE.Vector2(r, y)), 14), china));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 4, 10, Math.PI), china);
  handle.position.set(0.05, 0.04, 0);
  handle.rotation.z = -Math.PI / 2;
  cup.add(handle);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.012, 16), china);
  saucer.position.y = -0.06;
  cup.add(saucer);
  cup.position.set(0.4, 0, -0.3);
  add(cup, 1.55, -0.09);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), std('#9A1A14', { rough: 0.5, flat: false }));
  ball.position.set(0.15, 0, 0.5);
  add(ball, 0.95, 0.3);
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.24, 1, 4), std('#F4F0E8', { rough: 1, side: THREE.DoubleSide, emissive: '#C8C4D0', ei: 0.5 }));
  feather.position.set(-0.1, 0, -0.55);
  add(feather, 1.85, 0.05);
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.brass);
  pocket.position.set(0, 0, 0);
  add(pocket, 2.1, 0.2);
  return { ring, pool, things };
}

///////////////
// The room
///////////////

export function build({ zones, mats }) {
  const room = zones.zero;
  const pile = heap(room);
  drum(room, roundels(), [0, 0.95, LINTEL, WALL]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), stone());
  floor.position.set(CX, LEVEL + 0.002, CZ);
  room.add(floor);
  const eye = dome(room, pile, mats);
  window_(room, pile, mats);
  const lampAt = bedside(room, pile, mats);
  reading(room, pile, mats);
  pile.done();
  bed(room, mats);
  const leaves = doors(room, mats);
  const zero = field(room, mats);

  const sky = new THREE.PointLight('#E4E0FF', 1.9, 13, 1);
  sky.position.set(CX, LEVEL + 3.6, CZ);
  room.add(sky);
  const lamp = new THREE.PointLight('#FFC890', 1.4, 7, 1);
  lamp.position.set(...lampAt);
  room.add(lamp);
  return { eye, leaves, open: 0, lift: 0, ...zero, sky, base: sky.color.clone() };
}

// The oculus turns, the field breathes, the things in it drift and turn, and the doors slide
// apart while the owner is near them. Walking into the field lifts the owner (the plan's floor
// rises there); the ring brightens as they rise and the things in it gather round their eyes.
// The light from the oculus goes red with each stroke of the cloister bell.
const RED = new THREE.Color('#FF2A18');
export function idle(t, parts, drive = {}) {
  if (!parts?.things) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.sky.color.copy(parts.base).lerp(RED, bell);
  parts.sky.intensity = 1.9 * (1 + 0.8 * bell);
  parts.eye.rotation.y = t * 0.03;
  const breath = 0.5 + 0.5 * Math.sin(t * 0.7);
  const feet = drive.feet;
  const inField = feet && Math.hypot(feet.x - CX, feet.z - CZ) < FIELD;
  const rise = inField ? Math.min(1, Math.max(0, (feet.y - LEVEL) / ZERO.lift)) : 0;
  parts.ring.material.opacity = Math.min(1, 0.4 + 0.3 * breath + 0.3 * parts.lift + 0.6 * rise);
  parts.pool.material.opacity = 0.05 + 0.03 * breath + 0.12 * parts.lift + 0.2 * rise;
  parts.ring.scale.setScalar(1 + 0.04 * rise * Math.sin(t * 2.1));
  parts.things.forEach((thing, i) => {
    const { y, spin, x, z } = thing.userData;
    const swirl = t * 0.05 * (i % 2 ? 1 : -1);
    let px = CX + x * Math.cos(swirl) - z * Math.sin(swirl);
    let py = LEVEL + y + 0.07 * Math.sin(t * 0.5 + i * 1.7) + 0.5 * parts.lift;
    let pz = CZ + x * Math.sin(swirl) + z * Math.cos(swirl);
    if (rise > 0) {
      // Round the owner's head, slowly circling, each at its own height.
      const k = rise * rise * (3 - 2 * rise);
      const a = t * 0.25 + (i * TAU) / parts.things.length;
      const r = 0.55 + 0.1 * (i % 2);
      px += (feet.x + Math.sin(a) * r - px) * k;
      py += (feet.y + 1.45 + 0.25 * Math.sin(i * 2.1) + 0.04 * Math.sin(t * 0.9 + i) - py) * k;
      pz += (feet.z + Math.cos(a) * r - pz) * k;
    }
    thing.position.set(px, py, pz);
    thing.rotation.set(0.3 * Math.sin(t * 0.21 + i), t * spin * 3, 0.25 * Math.sin(t * 0.17 + i * 2));
  });
  const near = feet && Math.hypot(feet.x - CX, feet.z - (CZ + R)) < 3.0;
  const step = Math.min(0.1, Math.max(0, t - (parts.last ?? t)));
  parts.last = t;
  parts.open = near ? Math.min(1, parts.open + step * 1.6) : Math.max(0, parts.open - step);
  slide(parts.leaves, parts.open);
}

// A touch on the ring lifts everything in the field a little higher for a while.
export const controls = [{
  id: 'zero-field',
  part: 'zero-field',
  kind: 'field',
  label: 'Zero field',
  seconds: 6,
  move(p, parts) {
    if (parts) parts.lift = Math.sin(p * Math.PI);
  },
}];
