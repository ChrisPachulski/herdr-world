// The Doctor's bedroom, which is also the zero room: a round room of pale roundels, softly lit,
// under a low dome, lit from a slowly turning oculus of Gallifreyan script. It is dressed: a carved
// four-poster hung with embroidered drapes over an embroidered quilt and heaped cushions, a trunk at
// its foot, layered rugs, a velvet wingback with a side table and its lamp by a full bookcase, a
// writing desk under the brass-framed round window on a nebula, and framed pictures between the
// roundels. In the middle is the zero field, a ring of light in the floor where a few small things
// float and turn and never land. The doors slide apart as the owner comes to them. Its surfaces are
// worn and shaded with the ship kit's wear (storyboard/shipkit.js).
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { wear, cheaperLamps, occlude, palette } from '../../../../storyboard/shipkit.js';
import { pools, LOW } from './glowing.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, ZERO, AREAS, BEDROOM, tollAt, ARCH } from '../plan.js';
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
const SHIP = 'tardis-zero';                         // the wear's own fill and programs for this room (storyboard/wear)
const BOOKCASE = [1.95, 2.75];                      // the bookcase's reach round the wall, as angles

///////////////
// Surfaces
///////////////

// Pale wall with roundels in a honeycomb, one metre to the tile: the colour, and the soft light
// in the roundels' hollows.
function roundels() {
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#000000' : '#A88E78';
    pen.fillRect(0, 0, w, h);
    // Aged plaster: a mottle of warmer and darker patches.
    if (!lit) {
      for (let k = 0; k < 220; k += 1) {
        pen.fillStyle = `rgba(${k % 2 ? '70,44,30' : '190,150,110'},${0.05 + 0.05 * hash(k)})`;
        pen.beginPath();
        pen.arc(hash(k * 3.1) * w, hash(k * 5.7) * h, 6 + 18 * hash(k * 7.3), 0, TAU);
        pen.fill();
      }
    }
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
        // The roundel's own glow: a small warm core in its dish, and only a soft fall-off on the
        // plaster just past its dark rim, so the wall between them reads as plaster.
        const halo = pen.createRadialGradient(x, y, s * 0.4, x, y, s * 0.62);
        halo.addColorStop(0, 'rgba(255,190,130,0.2)');
        halo.addColorStop(1, 'rgba(255,190,130,0)');
        pen.fillStyle = halo;
        disc(s * 0.62);
        pen.fillStyle = '#000000';
        disc(s * 0.4);
        const glow = pen.createRadialGradient(x, y - s * 0.02, 0, x, y, s * 0.3);
        glow.addColorStop(0, '#FFF2DC');
        glow.addColorStop(0.35, '#FFD08A');
        glow.addColorStop(0.75, '#C07434');
        glow.addColorStop(1, '#3A1A08');
        pen.fillStyle = glow;
        disc(s * 0.3);
        continue;
      }
      // Grime gathered under each rim.
      pen.fillStyle = 'rgba(50,30,18,0.4)';
      disc(s * 0.47, s * 0.05);
      // The dark bronze ring the roundel is sunk in, lit along its upper edge, shadowed below.
      pen.fillStyle = '#3A2414';
      disc(s * 0.42);
      pen.strokeStyle = '#9A7444';
      pen.lineWidth = s * 0.025;
      pen.beginPath();
      pen.arc(x, y, s * 0.4, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
      pen.strokeStyle = '#1E120A';
      pen.beginPath();
      pen.arc(x, y, s * 0.4, Math.PI * 0.1, Math.PI * 0.9);
      pen.stroke();
      pen.strokeStyle = '#6A4C2C';
      pen.lineWidth = s * 0.015;
      pen.beginPath();
      pen.arc(x, y, s * 0.33, 0, TAU);
      pen.stroke();
      // The dish inside it.
      const dish = pen.createRadialGradient(x, y + s * 0.02, 0, x, y + s * 0.04, s * 0.3);
      dish.addColorStop(0, '#F0E4D0');
      dish.addColorStop(0.7, '#C8A884');
      dish.addColorStop(1, '#6A4A30');
      pen.fillStyle = dish;
      disc(s * 0.3);
    }
  };
  const map = canvasTex(256, 256, draw(false));
  const glow = canvasTex(256, 256, draw(true));
  for (const texture of [map, glow]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  const wall = std('#FFF4EC', { rough: 0.8, flat: false, emissive: '#FFE0C4', ei: 1.5 });
  wall.map = map;
  wall.emissiveMap = glow;
  return wall;
}

// Pale stone floor, inlaid with rings of brass round the zero field.
function stone() {
  const texture = canvasTex(1024, 1024, (pen, w) => {
    pen.fillStyle = '#5A3A28';
    pen.fillRect(0, 0, w, w);
    // Flags 62 cm square, each its own shade of the stone, clouded, with dark joints and a worn
    // pale arris along each edge.
    const flag = w / 16;
    for (let i = 0; i < 16; i += 1) {
      for (let j = 0; j < 16; j += 1) {
        const k = i * 16 + j;
        const [x, y] = [i * flag, j * flag + (i % 2) * flag * 0.5];
        const tone = 0.86 + 0.28 * hash(k * 1.9);
        pen.fillStyle = `rgb(${Math.round(96 * tone)},${Math.round(62 * tone)},${Math.round(42 * tone)})`;
        pen.fillRect(x, y, flag, flag);
        if (y + flag > w) pen.fillRect(x, y - w, flag, flag);
        for (let m = 0; m < 5; m += 1) {
          pen.fillStyle = `rgba(${m % 2 ? '40,24,16' : '170,130,96'},0.12)`;
          pen.beginPath();
          pen.arc(x + hash(k * 3 + m) * flag, y + hash(k * 5 + m) * flag, flag * (0.1 + 0.25 * hash(k * 7 + m)), 0, TAU);
          pen.fill();
        }
        pen.strokeStyle = 'rgba(36,20,12,0.35)';
        pen.lineWidth = 1.5;
        pen.strokeRect(x, y, flag, flag);
        pen.strokeStyle = 'rgba(200,160,120,0.1)';
        pen.lineWidth = 1;
        pen.beginPath();
        pen.moveTo(x + 2, y + flag - 2);
        pen.lineTo(x + 2, y + 2);
        pen.lineTo(x + flag - 2, y + 2);
        pen.stroke();
      }
    }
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
  const floor = std('#B09080', { rough: 0.3, flat: false });
  floor.map = texture;
  return floor;
}

// The night outside the round window: stars, and a nebula across them.
function night() {
  return canvasTex(512, 512, (pen, w) => {
    pen.fillStyle = '#04040C';
    pen.fillRect(0, 0, w, w);
    for (const [x, y, r, color] of [[0.62, 0.4, 0.42, 'rgba(140, 60, 190, 0.6)'], [0.35, 0.62, 0.32, 'rgba(40, 100, 210, 0.55)'], [0.7, 0.55, 0.16, 'rgba(255, 150, 190, 0.45)'], [0.45, 0.45, 0.2, 'rgba(120, 160, 255, 0.35)'], [0.3, 0.3, 0.14, 'rgba(200, 90, 200, 0.35)']]) {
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
  const plaster = std('#FFFFFF', { rough: 0.9, flat: false, side: THREE.BackSide, emissive: '#3A2420', ei: 0.4 });
  plaster.map = canvasTex(LOW ? 16 : 512, LOW ? 128 : 256, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, '#40322E');
    fall.addColorStop(0.6, '#806660');
    fall.addColorStop(1, '#B89480');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
    // Mottled plaster: clouds of warmer and darker wash, and the lamps' warmth low on it.
    for (let k = 0; k < (LOW ? 0 : 420); k += 1) {
      pen.fillStyle = `rgba(${k % 3 ? '60,40,32' : '200,160,130'},${0.05 + 0.07 * hash(k * 1.7)})`;
      pen.beginPath();
      pen.ellipse(hash(k * 2.3) * w, hash(k * 4.1) * h, 6 + 22 * hash(k * 5.9), 4 + 12 * hash(k * 3.3), hash(k) * 3, 0, TAU);
      pen.fill();
    }
    const warm = pen.createLinearGradient(0, h * 0.55, 0, h);
    warm.addColorStop(0, 'rgba(255,170,100,0)');
    warm.addColorStop(1, 'rgba(255,170,100,0.25)');
    pen.fillStyle = warm;
    pen.fillRect(0, h * 0.55, w, h * 0.45);
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(DOME, 48, 7, 0, TAU, EYE, RIM - EYE), plaster);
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

// Damask: a deep wine ground with a gold repeat of lilies in lozenges, for the drapes and the
// canopy's valance.
function drawDamask(pen, w, h) {
  // Heavy claret damask woven with gold scrolls: S-curves and curls, close all over.
  pen.fillStyle = '#4E141A';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = x % 6 ? 'rgba(0,0,0,0.14)' : 'rgba(255,200,150,0.04)';
    pen.fillRect(x, 0, 1.5, h);
  }
  pen.lineCap = 'round';
  const step = w / 4;
  for (let i = 0; i < 5; i += 1) {
    for (let j = 0; j < Math.ceil(h / step) + 1; j += 1) {
      const x = i * step + (j % 2) * step * 0.5;
      const y = j * step;
      pen.strokeStyle = 'rgba(196,150,80,0.75)';
      pen.lineWidth = w * 0.012;
      pen.beginPath();
      pen.moveTo(x - step * 0.3, y + step * 0.2);
      pen.bezierCurveTo(x - step * 0.1, y - step * 0.35, x + step * 0.1, y + step * 0.35, x + step * 0.3, y - step * 0.2);
      pen.stroke();
      for (const s of [-1, 1]) {
        pen.beginPath();
        pen.arc(x + s * step * 0.3, y + s * -0.12 * step, step * 0.08, 0, TAU * 0.8);
        pen.stroke();
      }
      pen.fillStyle = 'rgba(206,160,90,0.7)';
      pen.beginPath();
      pen.ellipse(x, y, step * 0.06, step * 0.1, 0.6, 0, TAU);
      pen.fill();
    }
  }
}

// The canopy's carved frieze: dark wood cut in a running scroll between beads.
function drawFrieze(pen, w, h) {
  pen.fillStyle = '#3A1C0E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5A3218';
  pen.fillRect(0, h * 0.08, w, h * 0.06);
  pen.fillRect(0, h * 0.86, w, h * 0.06);
  pen.strokeStyle = '#7A4A26';
  pen.lineWidth = h * 0.06;
  for (let x = 0; x < w; x += h) {
    pen.beginPath();
    pen.arc(x + h * 0.5, h * 0.5, h * 0.22, Math.PI * 0.2, Math.PI * 1.7);
    pen.stroke();
    pen.fillStyle = '#1E0E06';
    pen.beginPath();
    pen.arc(x + h * 0.5, h * 0.5, h * 0.08, 0, TAU);
    pen.fill();
    pen.fillStyle = '#6A3E20';
    pen.beginPath();
    pen.ellipse(x + h * 0.95, h * 0.5, h * 0.1, h * 0.18, 0, 0, TAU);
    pen.fill();
  }
}

// A trunk's tan leather, scuffed, stitched round.
function drawTan(pen, w, h) {
  pen.fillStyle = '#8A5A30';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(40,20,8,0.16)' : 'rgba(220,170,110,0.12)';
    pen.beginPath();
    pen.arc(hash(k * 1.9) * w, hash(k * 3.3) * h, 1 + 7 * hash(k * 5.1), 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(60,30,10,0.6)';
  pen.setLineDash([3, 3]);
  pen.strokeRect(6, 6, w - 12, h - 12);
  pen.setLineDash([]);
}

// The quilt: slate-blue silk quilted in a diamond, worked all over in gold scrolls.
function drawQuilt(pen, w, h) {
  pen.fillStyle = '#3E4C66';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  const step = w / 5;
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 6; j += 1) {
      const x = i * step + (j % 2) * step * 0.5;
      const y = j * step;
      pen.strokeStyle = 'rgba(200,160,90,0.7)';
      pen.lineWidth = w * 0.008;
      pen.beginPath();
      pen.arc(x, y, step * 0.25, Math.PI * 0.1, Math.PI * 1.4);
      pen.stroke();
      pen.beginPath();
      pen.arc(x + step * 0.18, y + step * 0.18, step * 0.12, Math.PI * 1.1, Math.PI * 2.6);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(x - step * 0.25, y);
      pen.quadraticCurveTo(x - step * 0.4, y + step * 0.3, x - step * 0.1, y + step * 0.35);
      pen.stroke();
    }
  }
  // The quilting: a stitched diamond, each pillow of it lit a little on top.
  pen.strokeStyle = 'rgba(16,22,36,0.5)';
  pen.lineWidth = 1.5;
  for (let k = -h; k < w; k += step / 2) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
}

// The throw over the foot: claret silk quilted in a diamond, a gold band near its ends.
function drawThrow(pen, w, h) {
  pen.fillStyle = '#6A1C22';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30,6,8,0.55)';
  pen.lineWidth = 1.5;
  for (let k = -h; k < w; k += 12) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(190,140,70,0.6)';
  pen.fillRect(0, h * 0.06, w, h * 0.04);
  pen.fillRect(0, h * 0.9, w, h * 0.04);
}

// A cushion's cover: brocade, a gold paisley on rust and claret, piped round.
function drawCushion(pen, w, h) {
  pen.fillStyle = '#6A2A20';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let k = 0; k < 9; k += 1) {
    const [x, y] = [((k % 3) + 0.5) * (w / 3), (Math.floor(k / 3) + 0.5) * (h / 3)];
    pen.fillStyle = k % 2 ? 'rgba(200,150,80,0.55)' : 'rgba(150,60,50,0.8)';
    pen.beginPath();
    pen.ellipse(x, y + h * 0.03, w * 0.09, h * 0.12, 0.5, 0, TAU);
    pen.fill();
    pen.strokeStyle = 'rgba(210,170,100,0.7)';
    pen.lineWidth = w * 0.015;
    pen.beginPath();
    pen.arc(x + w * 0.06, y - h * 0.09, w * 0.05, Math.PI * 0.5, Math.PI * 1.9);
    pen.stroke();
  }
  pen.strokeStyle = '#B08A48';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
}

// A lampshade's silk: cream, pleated, banded with a printed border of leaves top and bottom and
// a fringe at its foot.
function drawShade(pen, w, h) {
  pen.fillStyle = '#F2DEC0';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) {
    pen.fillStyle = 'rgba(120,70,30,0.14)';
    pen.fillRect(x, 0, 3, h);
  }
  for (const y of [h * 0.12, h * 0.8]) {
    pen.fillStyle = '#8A3A2A';
    pen.fillRect(0, y - h * 0.05, w, h * 0.1);
    pen.fillStyle = '#D8A858';
    for (let x = 6; x < w; x += 16) {
      pen.beginPath();
      pen.ellipse(x, y, 5, 3, 0.6, 0, TAU);
      pen.fill();
    }
  }
  pen.fillStyle = '#B07838';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, h * 0.92, 2, h * 0.08);
}

// A round rug: rings of rust, gold and blue round a floral field.
function drawRoundRug(pen, w, h) {
  const c = w / 2;
  for (const [r, color] of [[1, '#2A1C24'], [0.95, '#7A5A3A'], [0.92, '#5A1E20'], [0.8, '#7A5A3A'], [0.78, '#3A1A22'], [0.3, '#6A4A30'], [0.27, '#2A2232']]) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(c, c, c * r, 0, TAU);
    pen.fill();
  }
  for (let rr = 0.34; rr < 0.76; rr += 0.06) {
    const n = Math.round(rr * 60);
    for (let k = 0; k < n; k += 1) {
      const t = (k / n) * TAU + rr * 5;
      pen.fillStyle = ['#7A5A3A', '#6A2424', '#4A4460', '#8A7458'][k % 4];
      pen.beginPath();
      pen.ellipse(c + Math.cos(t) * c * rr, c + Math.sin(t) * c * rr, c * 0.018, c * 0.01, t, 0, TAU);
      pen.fill();
    }
  }
  for (let k = 0; k < 48; k += 1) {
    const t = (k / 48) * TAU;
    pen.fillStyle = '#D8B870';
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * c * 0.86, c + Math.sin(t) * c * 0.86, c * 0.03, c * 0.012, t, 0, TAU);
    pen.fill();
  }
}

// A plaid for the throw: red and green crossed with gold.
function drawPlaid(pen, w, h) {
  pen.fillStyle = '#6A1E1E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 6; k += 1) {
    pen.fillStyle = 'rgba(30,60,40,0.55)';
    pen.fillRect((k * w) / 6, 0, w / 14, h);
    pen.fillRect(0, (k * h) / 6, w, h / 14);
    pen.fillStyle = 'rgba(220,180,90,0.6)';
    pen.fillRect((k * w) / 6 + w / 20, 0, 2, h);
    pen.fillRect(0, (k * h) / 6 + h / 20, w, 2);
  }
}

// The four-poster, its foot toward local -z: a carved dark frame with turned posts and a gilt-
// banded canopy, white linen under an embroidered quilt and a red throw, cushions heaped at its
// head, embroidered drapes gathered at the posts with gold tasselled cords, and a round rug under
// it on a larger one.
// A pillow `w` wide, `h` tall and `d` thick at its middle, thinning to its seams.
function pillow(w, h, d) {
  const shape = new THREE.BoxGeometry(w, h, d, 8, 6, 1);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [u, v] = [(2 * p.getX(i)) / w, (2 * p.getY(i)) / h];
    const puff = Math.max(0.12, Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v * v)));
    p.setXYZ(i, p.getX(i) * (1 - 0.06 * v * v), p.getY(i) * (1 - 0.06 * u * u), p.getZ(i) * puff);
  }
  shape.computeVertexNormals();
  return shape;
}

function bed(room, mats) {
  const { at: where, facing } = anchors.bed;
  const group = stand(room, where, facing);
  const pile = heap(group);
  const wood = mats.bedWood;
  const linen = mats.linen;
  const [w, l] = [1.5, 2.1];
  pile.put(wood, new THREE.BoxGeometry(w + 0.1, 0.24, l + 0.1), [0, 0.32, 0]);
  pile.put(mats.gilt, new THREE.BoxGeometry(w + 0.12, 0.03, l + 0.12), [0, 0.42, 0]);
  pile.put(linen, new THREE.BoxGeometry(w, 0.22, l), [0, 0.55, 0]);
  const quilt = mats.quilt;
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.06, l * 0.76, 1, 1, 1), [0, 0.67, -l * 0.12]);
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.42, 0.05), [0, 0.47, -l / 2 - 0.02]);
  for (const k of [-1, 1]) pile.put(quilt, new THREE.BoxGeometry(0.05, 0.38, l * 0.76), [k * (w / 2 + 0.03), 0.5, -l * 0.12]);
  // Gold piping along its edges.
  for (const k of [-1, 1]) pile.put(mats.gold, new THREE.BoxGeometry(0.018, 0.018, l * 0.76), [k * (w / 2 + 0.045), 0.7, -l * 0.12]);
  pile.put(mats.gold, new THREE.BoxGeometry(w + 0.1, 0.018, 0.018), [0, 0.7, -l / 2 - 0.045]);
  pile.put(mats.gold, new THREE.BoxGeometry(w + 0.08, 0.018, 0.02), [0, 0.705, l * 0.26]);
  // The red throw folded across the foot, falling over the sides.
  pile.put(mats.throw, new THREE.BoxGeometry(w + 0.14, 0.05, 0.55), [0, 0.715, -l / 2 + 0.3]);
  for (const k of [-1, 1]) {
    pile.put(mats.throw, new THREE.BoxGeometry(0.04, 0.42, 0.55), [k * (w / 2 + 0.07), 0.5, -l / 2 + 0.3]);
    // Its fringe.
    for (let f = 0; f < 11; f += 1) pile.put(mats.gold, new THREE.BoxGeometry(0.012, 0.08, 0.02), [k * (w / 2 + 0.072), 0.25, -l / 2 + 0.05 + f * 0.05]);
  }
  // The white sheet folded back over the quilt's head.
  pile.put(linen, new THREE.BoxGeometry(w + 0.1, 0.035, 0.3), [0, 0.715, l * 0.26 - 0.12]);
  pile.put(linen, new THREE.BoxGeometry(w + 0.1, 0.05, 0.035), [0, 0.7, l * 0.26 - 0.27]);
  // The pillows, layered against the headboard: damask shams at the back, linen pillows, two
  // embroidered cushions and a small oblong one in front, each plump in the middle and thin at
  // its seams, leaning back.
  // Soft and rounded: two white linen pillows against the headboard, three brocade cushions before
  // them, and a round one buttoned in the middle.
  for (const [x, y, z, tilt, turn, size, material] of [
    [-0.36, 0.92, l / 2 - 0.16, 0.3, 0.03, [0.66, 0.5, 0.22], linen], [0.36, 0.92, l / 2 - 0.16, 0.3, -0.03, [0.66, 0.5, 0.22], linen],
    [-0.38, 0.86, l / 2 - 0.36, 0.45, 0.2, [0.44, 0.44, 0.16], mats.brocade], [0.0, 0.87, l / 2 - 0.34, 0.4, 0, [0.44, 0.44, 0.16], mats.cushion], [0.38, 0.86, l / 2 - 0.36, 0.45, -0.2, [0.44, 0.44, 0.16], mats.brocade],
  ]) pile.put(material, pillow(...size), [x, y, z], [tilt, turn, 0]);
  const round = new THREE.CylinderGeometry(0.15, 0.15, 0.11, 18).rotateX(Math.PI / 2);
  const rp = round.attributes.position;
  for (let i = 0; i < rp.count; i += 1) {
    const rr = Math.hypot(rp.getX(i), rp.getY(i)) / 0.15;
    rp.setZ(i, rp.getZ(i) * (1 - 0.6 * rr * rr));
  }
  round.computeVertexNormals();
  pile.put(mats.cushion, round, [0.02, 0.82, l / 2 - 0.55], [0.45, 0, 0]);
  pile.put(mats.gold, new THREE.SphereGeometry(0.02, 6, 4), [0.02, 0.83, l / 2 - 0.61]);
  const board = new THREE.Shape();
  board.moveTo(-w / 2 - 0.05, 0);
  board.lineTo(w / 2 + 0.05, 0);
  board.lineTo(w / 2 + 0.05, 1.05);
  board.absarc(0, 1.05, w / 2 + 0.05, 0, Math.PI, false);
  board.lineTo(-w / 2 - 0.05, 0);
  board.holes.push(new THREE.Path().absarc(0, 1.08, 0.38, 0, TAU, true));
  pile.put(wood, new THREE.ExtrudeGeometry(board, { depth: 0.06, bevelEnabled: false, curveSegments: 12 }), [0, 0.2, l / 2 + 0.02]);
  pile.put(mats.gilt, new THREE.TorusGeometry(w / 2 + 0.05, 0.02, 3, 24, Math.PI), [0, 1.25, l / 2 + 0.01]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.4, 0.025, 4, 28), [0, 1.28, l / 2 + 0.05]);
  pile.put(std('#C8C0E0', { rough: 0.6, emissive: '#A8A0D0', ei: 0.35 }), new THREE.CircleGeometry(0.38, 28).rotateY(Math.PI), [0, 1.28, l / 2 + 0.05]);
  // Turned posts: a square foot, a swelling vase, rings, a long shaft and a finial.
  const turned = new THREE.LatheGeometry([[0.001, 0], [0.075, 0], [0.075, 0.42], [0.055, 0.46], [0.095, 0.62], [0.105, 0.78], [0.065, 0.92], [0.08, 0.97], [0.05, 1.02], [0.06, 1.1], [0.045, 1.18], [0.05, 1.5], [0.06, 1.56], [0.045, 1.62], [0.05, 2.1], [0.065, 2.16], [0.05, 2.2], [0.001, 2.22]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [i * (w / 2 + 0.06), j * (l / 2 + 0.06)]);
  for (const [x, z] of posts) {
    pile.put(wood, turned, [x, 0.08, z]);
    pile.put(mats.gilt, new THREE.TorusGeometry(0.08, 0.012, 3, 10).rotateX(Math.PI / 2), [x, 0.97, z]);
    // A turned neck and a ball finial in the wood.
    pile.put(wood, new THREE.CylinderGeometry(0.03, 0.045, 0.08, 10), [x, 2.36, z]);
    pile.put(wood, new THREE.SphereGeometry(0.075, 12, 8), [x, 2.46, z]);
  }
  // The canopy: a carved frieze all round with a gilt band, and a valance of the damask under it.
  for (const k of [-1, 1]) {
    pile.put(mats.frieze, new THREE.BoxGeometry(0.07, 0.22, l + 0.16), [k * (w / 2 + 0.06), 2.21, 0]);
    pile.put(mats.frieze, new THREE.BoxGeometry(w + 0.16, 0.22, 0.07), [0, 2.21, k * (l / 2 + 0.06)]);
    pile.put(mats.gilt, new THREE.BoxGeometry(0.075, 0.03, l + 0.17), [k * (w / 2 + 0.06), 2.27, 0]);
    pile.put(mats.gilt, new THREE.BoxGeometry(w + 0.17, 0.03, 0.075), [0, 2.27, k * (l / 2 + 0.06)]);
    pile.put(wood, new THREE.BoxGeometry(0.09, 0.04, l + 0.2), [k * (w / 2 + 0.06), 2.09, 0]);
    pile.put(wood, new THREE.BoxGeometry(w + 0.2, 0.04, 0.09), [0, 2.09, k * (l / 2 + 0.06)]);
  }
  pile.put(mats.drape, new THREE.PlaneGeometry(w + 0.12, l + 0.12).rotateX(Math.PI / 2), [0, 2.2, 0]);
  // The drapes gathered at each post, tied back with a gold cord and tassel.
  // Each falls in deep folds, gathered in at the tie and spreading to the floor and the canopy.
  const gather = new THREE.LatheGeometry([[0.001, 0], [0.24, 0.02], [0.23, 0.3], [0.17, 0.62], [0.08, 0.95], [0.09, 1.05], [0.17, 1.4], [0.24, 1.92], [0.001, 1.96]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const folds = gather.attributes.position;
  for (let i = 0; i < folds.count; i += 1) {
    const [fx, fy, fz] = [folds.getX(i), folds.getY(i), folds.getZ(i)];
    const k = 1 - 0.34 * (0.5 + 0.5 * Math.sin(Math.atan2(fx, fz) * 9 + fy * 1.5));
    folds.setXYZ(i, fx * k, fy, fz * k);
  }
  gather.computeVertexNormals();
  // And a curtain from the canopy down each long side from every post, drawn back to the post at
  // the tie, falling full above and below it.
  const curtain = (() => {
    const shape = new THREE.PlaneGeometry(1, 1, 14, 10);
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const u = p.getX(i) + 0.5;
      const y = (p.getY(i) + 0.5) * 2.08 + 0.02;
      const reach = 0.14 + 0.34 * Math.min(1, Math.abs(y - 1.0) / 1.0);
      p.setXYZ(i, 0.04 * Math.sin(u * 13) * (0.4 + 0.6 * Math.min(1, Math.abs(y - 1.0))), y, u * reach);
    }
    shape.computeVertexNormals();
    return shape;
  })();
  for (const [x, z] of posts) {
    pile.put(mats.drape, curtain, [x * 1.02, 0, z * 1.02], [0, z > 0 ? Math.PI : 0, 0]);
    pile.put(mats.drape, gather, [x * 1.02, 0.02, z * 1.02], [0, 0, 0], [1, 1, 0.6]);
    // A rope tie twice round, and a large tassel on it.
    for (const dy of [0.97, 1.03]) pile.put(mats.gold, new THREE.TorusGeometry(0.088, 0.024, 5, 14).rotateX(Math.PI / 2), [x * 1.02, dy, z * 1.02]);
    const tassel = [x * 1.02 + Math.sign(x) * 0.07, 0.74, z * 1.02];
    pile.put(mats.gold, new THREE.SphereGeometry(0.045, 8, 6), [tassel[0], tassel[1] + 0.2, tassel[2]]);
    pile.put(mats.gold, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), [tassel[0], tassel[1] + 0.15, tassel[2]]);
    pile.put(mats.gold, new THREE.ConeGeometry(0.075, 0.3, 10, 1, true), tassel);
  }
  pile.done();
  const under = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(1.75, 1, 2.1), mats.rugUnder);
  under.position.set(0, 0.005, -0.25);
  group.add(under);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(1.35, 1, 1.6), mats.rug);
  rug.position.set(0, 0.009, -0.6);
  group.add(rug);
}

// The trunk at the bed's foot, banded in brass, a book or two and a folded shawl on its lid.
function trunk(pile, mats) {
  const { at: [x, z], half: [hx, hz] } = BEDROOM.trunk;
  pile.put(mats.trunk, new THREE.BoxGeometry(hx * 2, 0.42, hz * 2), [x, LEVEL + 0.21, z]);
  pile.put(mats.trunk, new THREE.CylinderGeometry(hx, hx, hz * 2, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), [x, LEVEL + 0.42, z], [0, 0, 0], [1, 0.35, 1]);
  // Brass at every corner, two latches, two dark straps over the lid, a handle at each end.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.03, 0.4]) pile.put(mats.brass, new THREE.BoxGeometry(0.06, 0.06, 0.06), [x + sx * (hx - 0.02), LEVEL + y, z + sz * (hz - 0.02)]);
  for (const dz of [-hz + 0.1, hz - 0.1]) pile.put(mats.strap, new THREE.BoxGeometry(hx * 2 + 0.006, 0.43, 0.045), [x, LEVEL + 0.215, z + dz]);
  for (const dz of [-0.12, 0.12]) pile.put(mats.brass, new THREE.BoxGeometry(0.012, 0.07, 0.05), [x + hx + 0.002, LEVEL + 0.37, z + dz]);
  for (const s of [-1, 1]) pile.put(mats.brass, new THREE.TorusGeometry(0.04, 0.008, 3, 8, Math.PI).rotateY(Math.PI / 2), [x, LEVEL + 0.28, z + s * (hz + 0.01)]);
  // A few books on the lid, and the shawl.
  for (const [dx, dz, th, tw, tl, turn, book] of [[0, 0.1, 0.05, 0.2, 0.28, 0.3, mats.redBook], [0.01, 0.08, 0.04, 0.18, 0.25, 0.1, mats.blueBook], [-0.01, 0.1, 0.045, 0.17, 0.24, -0.2, mats.redBook]]) {
    pile.put(book, new THREE.BoxGeometry(tw, th, tl), [x + dx, LEVEL + 0.49 + th / 2 + (book === mats.blueBook ? 0.05 : book === mats.redBook && turn < 0 ? 0.09 : 0), z + dz], [0, turn, 0]);
  }
  pile.put(mats.throw, new THREE.BoxGeometry(hx * 2, 0.03, 0.3), [x, LEVEL + 0.5, z - 0.2]);
  pile.put(mats.throw, new THREE.BoxGeometry(0.02, 0.3, 0.3), [x - hx - 0.012, LEVEL + 0.36, z - 0.2]);
}

// The writing desk under the round window: a carved top on turned legs with a drawer each side, a
// lamp, an open book, an inkwell and a small brass globe on it, and its chair pulled out.
function desk(room, pile, mats) {
  const { at: [x, z], half: [hx, hz] } = BEDROOM.desk;
  const top = LEVEL + 0.76;
  pile.put(mats.bedWood, new THREE.BoxGeometry(hx * 2, 0.05, hz * 2), [x, top - 0.025, z]);
  pile.put(mats.gilt, new THREE.BoxGeometry(hx * 2 + 0.01, 0.012, hz * 2 + 0.01), [x, top - 0.05, z]);
  for (const side of [-1, 1]) {
    pile.put(mats.bedWood, new THREE.BoxGeometry(0.42, 0.16, hz * 2 - 0.06), [x + side * (hx - 0.24), top - 0.13, z]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.015, 6, 4), [x + side * (hx - 0.24), top - 0.13, z + hz - 0.02]);
    for (const dz of [-1, 1]) pile.put(mats.bedWood, new THREE.CylinderGeometry(0.025, 0.035, 0.6, 8), [x + side * (hx - 0.06), LEVEL + 0.3, z + dz * (hz - 0.06)]);
  }
  pile.put(mats.pages, new THREE.BoxGeometry(0.42, 0.02, 0.28), [x - 0.05, top + 0.01, z + 0.05], [0, 0.1, 0]);
  pile.put(mats.redBook, new THREE.BoxGeometry(0.44, 0.012, 0.3), [x - 0.05, top + 0.002, z + 0.05], [0, 0.1, 0]);
  pile.put(mats.glass, new THREE.CylinderGeometry(0.03, 0.035, 0.06, 8), [x + 0.32, top + 0.03, z + 0.08]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10), [x + 0.5, top + 0.01, z - 0.12]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), [x + 0.5, top + 0.09, z - 0.12]);
  pile.put(mats.brass, new THREE.SphereGeometry(0.075, 12, 8), [x + 0.5, top + 0.24, z - 0.12]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.09, 0.005, 3, 18), [x + 0.5, top + 0.24, z - 0.12], [0.4, 0.2, 0]);
  // The desk lamp: a brass stem and a glowing shade.
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10), [x - 0.52, top + 0.01, z - 0.12]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.01, 0.01, 0.32, 5), [x - 0.52, top + 0.17, z - 0.12]);
  pile.put(mats.shade, new THREE.CylinderGeometry(0.07, 0.12, 0.13, 12, 1, true), [x - 0.52, top + 0.36, z - 0.12]);
  glow(room, '#FFC880', 0.9, x - 0.52, top + 0.32, z - 0.1, 0.55);
  // The chair, turned a little from the desk.
  const { at: [cx, cz] } = BEDROOM.seat;
  const turn = 0.25;
  const p = (u, y, v) => [cx + u * Math.cos(turn) + v * Math.sin(turn), LEVEL + y, cz - u * Math.sin(turn) + v * Math.cos(turn)];
  for (const u of [-0.19, 0.19]) for (const v of [-0.18, 0.18]) pile.put(mats.bedWood, new THREE.CylinderGeometry(0.02, 0.016, 0.45, 6), p(u, 0.225, v));
  pile.put(mats.velvetRed, new THREE.BoxGeometry(0.44, 0.07, 0.42), p(0, 0.48, 0), [0, turn, 0]);
  for (const u of [-0.19, 0.19]) pile.put(mats.bedWood, new THREE.BoxGeometry(0.03, 0.5, 0.03), p(u, 0.75, -0.2), [0, turn, 0]);
  pile.put(mats.bedWood, new THREE.TorusGeometry(0.2, 0.025, 4, 14, Math.PI), p(0, 0.98, -0.2), [0, turn, 0]);
  pile.put(mats.bedWood, new THREE.BoxGeometry(0.03, 0.4, 0.02), p(0, 0.75, -0.2), [0, turn, 0]);
}

// Pictures in gilt frames hung between the roundels: little landscapes and a star chart.
function drawPicture(seed) {
  return (pen, w, h) => {
    const kind = seed % 5;
    if (kind === 1) {
      // A portrait: a dark ground, a sitter in black with a pale face and collar, an oval spandrel.
      pen.fillStyle = '#2A1E16';
      pen.fillRect(0, 0, w, h);
      const lit = pen.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.4, w * 0.6);
      lit.addColorStop(0, '#6A5038');
      lit.addColorStop(1, '#2A1E16');
      pen.fillStyle = lit;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#141010';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.95, w * 0.36, h * 0.4, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#E0D0B8';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.62, w * 0.12, h * 0.05, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#D0A880';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.4, w * 0.12, h * 0.15, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#3A2418';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.3, w * 0.14, h * 0.09, 0, Math.PI, TAU);
      pen.fill();
      return;
    }
    if (kind === 3) {
      // A still life: a dark ground, a pot of flowers on a ledge.
      pen.fillStyle = '#1E1A14';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#4A3A28';
      pen.fillRect(0, h * 0.78, w, h * 0.22);
      pen.fillStyle = '#8A6A40';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.68, w * 0.13, h * 0.13, 0, 0, TAU);
      pen.fill();
      for (let k = 0; k < 9; k += 1) {
        pen.fillStyle = ['#C83A2A', '#E8D8B0', '#D8A040', '#A04A6A', '#E8E0D0'][k % 5];
        pen.beginPath();
        pen.arc(w * (0.32 + 0.36 * hash(seed * 7 + k)), h * (0.22 + 0.3 * hash(seed * 3 + k)), w * 0.06, 0, TAU);
        pen.fill();
      }
      return;
    }
    if (kind === 4) {
      // A chart of the stars: parchment, rings and constellations.
      pen.fillStyle = '#7A6440';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#2A1A0A';
      pen.lineWidth = 1;
      for (const r of [0.18, 0.3, 0.42]) {
        pen.beginPath();
        pen.arc(w / 2, h / 2, Math.min(w, h) * r, 0, TAU);
        pen.stroke();
      }
      pen.fillStyle = '#3A2A1A';
      for (let k = 0; k < 24; k += 1) pen.fillRect(w * hash(seed + k * 1.3), h * hash(seed + k * 2.9), 2, 2);
      return;
    }
    // A landscape or a sea at dusk, under a low sun, with a ship's sails on the sea.
    const sky = pen.createLinearGradient(0, 0, 0, h);
    const tones = [['#3A5A8A', '#D8A870'], ['#2A2A4A', '#8A6A8A'], ['#5A7A6A', '#E0C890']][kind === 2 ? 1 : (seed >> 1) % 3];
    sky.addColorStop(0, tones[0]);
    sky.addColorStop(1, tones[1]);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255,240,200,0.9)';
    pen.beginPath();
    pen.arc(w * (0.2 + 0.6 * hash(seed)), h * 0.3, h * 0.07, 0, TAU);
    pen.fill();
    if (kind === 2) {
      pen.fillStyle = '#1E2A3A';
      pen.fillRect(0, h * 0.64, w, h * 0.36);
      pen.fillStyle = '#E8DCC0';
      for (const [px, ph] of [[0.42, 0.3], [0.52, 0.36], [0.6, 0.24]]) {
        pen.beginPath();
        pen.moveTo(w * px, h * 0.64);
        pen.lineTo(w * px, h * (0.64 - ph));
        pen.lineTo(w * (px + 0.07), h * 0.62);
        pen.fill();
      }
      pen.fillStyle = '#3A2414';
      pen.fillRect(w * 0.38, h * 0.63, w * 0.3, h * 0.04);
      return;
    }
    pen.fillStyle = 'rgba(40,40,30,0.85)';
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 8) pen.lineTo(x, h * (0.6 + 0.15 * hash(seed * 11 + x)));
    pen.lineTo(w, h);
    pen.fill();
    pen.fillStyle = '#1E2416';
    for (let k = 0; k < 5; k += 1) {
      pen.beginPath();
      pen.arc(w * hash(seed * 5 + k), h * 0.66, w * 0.06, 0, TAU);
      pen.fill();
    }
  };
}

// The pictures hang between the roundels: the wall's roundels sit at every whole tile (25 round,
// 1.25 m high) and the middle of each, so a picture's place is where one of those patterns has a
// gap: on the whole tiles at 1.875 m and 3.125 m up, and halfway between them at 2.5 m.
const TILE = TAU / 25;

// Geometries joined into one, by position, normal and uv.
function sew(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    out.setAttribute(name, new THREE.Float32BufferAttribute(flat.flatMap((g) => Array.from(g.attributes[name].array)), size));
  }
  return out;
}
const PICTURES = [
  [-11.5, 2.5, 0.36, 0.44], [-11, 3.125, 0.44, 0.34], [-10, 1.875, 0.42, 0.34], [-9.5, 2.5, 0.32, 0.4], [-9, 3.125, 0.4, 0.3],
  [-8.5, 2.5, 0.34, 0.28], [11.5, 2.5, 0.34, 0.42], [11, 3.125, 0.44, 0.34], [7, 3.125, 0.4, 0.32], [7.5, 2.5, 0.32, 0.4],
  [7, 1.875, 0.42, 0.34], [5, 1.875, 0.44, 0.34], [3.5, 2.5, 0.34, 0.42], [-3.5, 2.5, 0.36, 0.3], [-5, 1.875, 0.44, 0.34], [-6, 3.125, 0.34, 0.42],
].map(([u, y, w, h]) => [u * TILE, y, w, h]);

function pictures(room, pile, mats) {
  // Every picture is painted into one sheet, each in its own cell, and hung as one mesh.
  const cells = 4;
  const sheet = canvasTex(512, 512, (pen, w) => {
    const c = w / cells;
    PICTURES.forEach(([, , pw, ph], k) => {
      const [x, y] = [(k % cells) * c, Math.floor(k / cells) * c];
      const [cw, ch] = pw > ph ? [c, (c * ph) / pw] : [(c * pw) / ph, c];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, cw, ch);
      pen.clip();
      drawPicture(k)(pen, cw, ch);
      // Old varnish: darker toward the edges.
      const age = pen.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.2, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
      age.addColorStop(0, 'rgba(60,40,10,0)');
      age.addColorStop(1, 'rgba(40,24,8,0.55)');
      pen.fillStyle = age;
      pen.fillRect(0, 0, cw, ch);
      pen.restore();
    });
  });
  const faces = [];
  PICTURES.forEach(([a, y, w, h], k) => {
    const plane = new THREE.PlaneGeometry(w, h);
    const [cw, ch] = w > h ? [1, h / w] : [w / h, 1];
    const [x0, y0] = [(k % cells) / cells, Math.floor(k / cells) / cells];
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, x0 + (uv.getX(i) * cw) / cells, 1 - y0 - ((1 - uv.getY(i)) * ch) / cells);
    plane.rotateY(a + Math.PI).translate(...at(a, R - 0.06, LEVEL + y));
    faces.push(plane);
    const frame = (dx, dy, fw, fh, depth = 0.035, inset = 0.05) => pile.put(mats.frame, new THREE.BoxGeometry(fw, fh, depth), at(a, R - inset, LEVEL + y + dy).map((v, i) => v + (i === 0 ? Math.cos(a) * dx : i === 2 ? -Math.sin(a) * dx : 0)), [0, a, 0]);
    frame(0, h / 2 + 0.025, w + 0.1, 0.05);
    frame(0, -h / 2 - 0.025, w + 0.1, 0.05);
    frame(w / 2 + 0.025, 0, 0.05, h);
    frame(-w / 2 - 0.025, 0, 0.05, h);
    // A brass picture light over it, and its light falling across the picture and its frame.
    pile.put(mats.brass, new THREE.CylinderGeometry(0.02, 0.02, w * 0.6, 6).rotateZ(Math.PI / 2), at(a, R - 0.15, LEVEL + y + h / 2 + 0.11), [0, a, 0]);
    pile.put(mats.brass, new THREE.BoxGeometry(0.02, 0.02, 0.1), at(a, R - 0.1, LEVEL + y + h / 2 + 0.09), [0, a, 0]);
    mats.pools.put(at(a, R - 0.08, LEVEL + y - 0.02), [-Math.sin(a), 0, -Math.cos(a)], w + 0.3, h + 0.4, 'fall', 0.12);
  });
  const painted = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.6 });
  const hung = new THREE.Mesh(sew(faces), painted);
  room.add(hung);
}

// A fern's frond: a narrow leaf pointed at its tip, 34 cm long, its leaflets cut along its edges.
const FROND = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (let k = 1; k <= 8; k += 1) shape.lineTo((k % 2 ? 0.045 : 0.025) * (1 - k / 9), (k / 8) * 0.34);
  for (let k = 8; k >= 1; k -= 1) shape.lineTo(-(k % 2 ? 0.045 : 0.025) * (1 - k / 9), (k / 8) * 0.34);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
})();

// An ivy leaf: a small heart, 7 cm across.
const IVY = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.035);
  shape.bezierCurveTo(0.05, -0.005, 0.04, 0.04, 0, 0.02);
  shape.bezierCurveTo(-0.04, 0.04, -0.05, -0.005, 0, -0.035);
  return new THREE.ShapeGeometry(shape, 3);
})();

// A potted fern, its fronds hung over the pot's rim.
function fern(pile, mats, [x, y, z], size = 1) {
  pile.put(mats.pot, new THREE.CylinderGeometry(0.11 * size, 0.08 * size, 0.18 * size, 10), [x, y + 0.09 * size, z]);
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU + hash(k) * 0.4;
    const droop = 0.5 + 0.7 * hash(k * 3.1);
    pile.put(mats.leaf, FROND, [x, y + 0.17 * size, z], [droop * Math.cos(a), a, droop * Math.sin(a)], [size, size, size]);
  }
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
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 16, 1, true), mats.lampShade);
  shade.position.set(spot[0], LEVEL + 1.55, spot[1]);
  room.add(shade);
  return [spot[0], LEVEL + 1.5, spot[1]];
}

// The bookcase round the wall, full, with a cornice and a fern and a few curios on top; the velvet
// wingback before it with a cushion and a plaid thrown over its arm; and the little table by it
// with a lamp, a teapot and a cup.
// Leather bindings: oxblood, tan, brown, bottle green, navy, black and a few faded cloths.
const SPINES = ['#5A1A14', '#6A2A1A', '#8A5A30', '#4A2E1A', '#2A3A24', '#1E2638', '#1A1410', '#7A4A24', '#3A1E18', '#9A7A4A', '#5A4A30', '#2E2A3A'];

// One book seen from the room: its spine (toward local -z, the room), its top and its two sides,
// the tone darker down the sides so each book stands apart.
function spine(thick, tall, deep, banded) {
  const [x, y, z] = [thick / 2, tall / 2, deep / 2];
  const position = [];
  const tone = [];
  const quad = (a, b, c, d, k) => {
    for (const p of [a, c, b, a, d, c]) position.push(...p);
    for (let i = 0; i < 6; i += 1) tone.push(k);
  };
  quad([-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], 1);
  quad([-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], 0.8);
  quad([x, -y, -z], [x, -y, z], [x, y, z], [x, y, -z], 0.55);
  quad([-x, -y, z], [-x, -y, -z], [-x, y, -z], [-x, y, z], 0.55);
  // Or only its gilt bands across the spine, a hair in front of it.
  if (banded) {
    position.length = 0;
    tone.length = 0;
    for (const h of [0.8, 0.68, -0.72]) quad([-x, y * h - 0.007, -z - 0.001], [x, y * h - 0.007, -z - 0.001], [x, y * h + 0.007, -z - 0.001], [-x, y * h + 0.007, -z - 0.001], 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  return geometry;
}

function reading(room, pile, mats) {
  const books = bundle();
  const [a0, a1] = BOOKCASE;
  const wood = mats.bedWood;
  const segs = Math.round((a1 - a0) * 14);
  const shelves = 7;
  for (let i = 0; i < shelves; i += 1) {
    const y = LEVEL + 0.08 + i * 0.4;
    pile.put(wood, new THREE.RingGeometry(4.62, R, segs, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), [CX, y, CZ]);
    if (i === shelves - 1) break;
    let n = 0;
    for (let a = a0 + 0.03; a < a1 - 0.03; n += 1) {
      const k = i * 1000 + n;
      // Now and then an ornament stands among the books: a jar, a carriage clock or a small globe.
      if (hash(k * 9.1) > 0.975) {
        const spot = at(a + 0.07 / 4.84, 4.8, y + 0.02);
        const what = Math.floor(hash(k * 2.2) * 3);
        if (what === 0) pile.put(mats.china, new THREE.LatheGeometry([[0.001, 0], [0.04, 0], [0.06, 0.07], [0.045, 0.15], [0.025, 0.18], [0.03, 0.2], [0.001, 0.2]].map(([r, h]) => new THREE.Vector2(r, h)), 8), spot);
        if (what === 1) {
          pile.put(mats.brass, new THREE.BoxGeometry(0.1, 0.14, 0.07), [spot[0], spot[1] + 0.07, spot[2]], [0, a, 0]);
          pile.put(mats.pages, new THREE.CircleGeometry(0.035, 10), at(a + 0.07 / 4.84, 4.76, y + 0.11), [0, a + Math.PI, 0]);
        }
        if (what === 2) {
          pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.03, 0.06, 6), [spot[0], spot[1] + 0.03, spot[2]]);
          pile.put(mats.velvet, new THREE.SphereGeometry(0.065, 10, 7), [spot[0], spot[1] + 0.13, spot[2]]);
        }
        a += 0.15 / 4.84;
        continue;
      }
      // A run of a set: the same leather and height for a few books together.
      const set = Math.floor(n / 4 + hash(i * 7.7) * 3);
      const thick = 0.018 + 0.022 * hash(k * 1.7);
      const tall = (0.22 + 0.11 * hash(set * 2.3 + i)) * (0.94 + 0.08 * hash(k * 2.9));
      const deep = 0.17 + 0.05 * hash(set * 4.1);
      const lean = hash(k * 5.9) > 0.96 ? 0.2 : 0;
      const tone = SPINES[Math.floor(hash(set * 3.1 + i * 0.7) * SPINES.length)];
      const m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationZ(lean));
      m.setPosition(...at(a, 4.83 + 0.025 * hash(k * 6.3), y + 0.02 + tall / 2));
      books.add(spine(thick, tall, deep, false), m, tone);
      if (hash(k * 8.1) > 0.35) books.add(spine(thick, tall, deep, true), m, hash(k * 4.4) > 0.3 ? '#B08A44' : '#C8B890');
      a += (thick + 0.0015 + (hash(k * 7.3) > 0.96 ? 0.03 : 0)) / 4.84;
    }
  }
  const high = 0.08 + (shelves - 1) * 0.4;
  for (const a of [a0, a1]) pile.put(wood, new THREE.BoxGeometry(0.05, high + 0.1, 0.42), at(a, 4.81, LEVEL + (high + 0.1) / 2), [0, a, 0]);
  pile.put(wood, new THREE.CylinderGeometry(R - 0.02, R - 0.02, high, segs, 1, true, -a1, a1 - a0).scale(-1, 1, 1), [CX, LEVEL + high / 2, CZ]);
  pile.put(wood, new THREE.RingGeometry(4.56, R, segs, 1, a0 - 0.03 - Math.PI / 2, a1 - a0 + 0.06).rotateX(-Math.PI / 2), [CX, LEVEL + high + 0.08, CZ]);
  pile.put(mats.gilt, new THREE.TorusGeometry(4.57, 0.015, 3, segs, a1 - a0 + 0.06).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1 + 0.03), [CX, LEVEL + high + 0.07, CZ]);
  books.done(room, mats.books);
  // On top: a fern, a blue-and-white jar and a brass armillary sphere.
  const crown = LEVEL + high + 0.1;
  fern(pile, mats, at(a0 + 0.18, 4.8, crown), 1.2);
  // An ivy in a pot at the other end, trailing down over the shelves' face.
  pile.put(mats.pot, new THREE.CylinderGeometry(0.1, 0.08, 0.16, 10), at(a1 - 0.32, 4.8, crown + 0.08));
  for (let s = 0; s < 5; s += 1) {
    const a = a1 - 0.42 + s * 0.05;
    const long = 0.6 + 0.9 * hash(s * 3.7);
    for (let k = 0; k < 14; k += 1) {
      const d = (k / 14) * long;
      const leaf = at(a + 0.012 * Math.sin(k * 1.3 + s), 4.7 - 0.02 * Math.sin(k + s), crown + 0.1 - d);
      pile.put(mats.leaf, IVY, leaf, [0.3 * Math.sin(k * 2.1), a + Math.PI + 0.4 * Math.sin(k * 1.7 + s), 0.4 * Math.cos(k * 1.1)], [0.8, 0.8, 0.8]);
    }
  }
  pile.put(mats.china, new THREE.LatheGeometry([[0.001, 0], [0.07, 0], [0.1, 0.1], [0.08, 0.2], [0.04, 0.24], [0.05, 0.27], [0.001, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 12), at((a0 + a1) / 2, 4.8, crown));
  const arm = at(a1 - 0.15, 4.8, crown + 0.22);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 10), at(a1 - 0.15, 4.8, crown + 0.02));
  pile.put(mats.brass, new THREE.CylinderGeometry(0.01, 0.01, 0.12, 5), at(a1 - 0.15, 4.8, crown + 0.08));
  for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [0.4, 0.8]]) pile.put(mats.brass, new THREE.TorusGeometry(0.1, 0.006, 3, 20), arm, [rx, rz, 0]);

  // The wingback: deep green velvet, rolled arms, wings, a red cushion and a plaid over one arm.
  const spot = at((a0 + a1) / 2, 3.3, LEVEL);
  const chair = stand(room, spot, Math.atan2(spot[0] - CX, spot[2] - CZ));
  const seat = heap(chair);
  const velvet = mats.velvet;
  seat.put(velvet, new THREE.BoxGeometry(0.76, 0.2, 0.68), [0, 0.4, 0]);
  seat.put(velvet, new THREE.BoxGeometry(0.62, 0.1, 0.56), [0, 0.54, -0.04]);
  seat.put(velvet, new THREE.BoxGeometry(0.74, 0.92, 0.16), [0, 0.92, 0.3], [-0.12, 0, 0]);
  seat.put(velvet, new THREE.CylinderGeometry(0.08, 0.08, 0.74, 10).rotateZ(Math.PI / 2), [0, 1.38, 0.36]);
  for (const k of [-1, 1]) {
    seat.put(velvet, new THREE.BoxGeometry(0.12, 0.26, 0.64), [k * 0.38, 0.6, 0.02]);
    seat.put(velvet, new THREE.CylinderGeometry(0.075, 0.075, 0.66, 10).rotateX(Math.PI / 2), [k * 0.4, 0.74, 0.01]);
    seat.put(velvet, new THREE.BoxGeometry(0.1, 0.56, 0.32), [k * 0.38, 1.04, 0.2], [0, k * 0.35, 0]);
    for (const j of [-1, 1]) seat.put(mats.bedWood, new THREE.CylinderGeometry(0.025, 0.018, 0.3, 6), [k * 0.32, 0.15, j * 0.28]);
  }
  seat.put(mats.cushion, new THREE.SphereGeometry(1, 10, 6), [0, 0.78, 0.17], [-0.2, 0, 0], [0.22, 0.18, 0.07]);
  seat.put(mats.plaid, new THREE.BoxGeometry(0.17, 0.02, 0.44), [0.4, 0.83, -0.02]);
  seat.put(mats.plaid, new THREE.BoxGeometry(0.02, 0.5, 0.42), [0.49, 0.6, -0.02]);
  seat.done();
  // The little table: a lamp with a glowing shade, a teapot and a cup.
  const table = at((a0 + a1) / 2 - 0.42, 3.4, LEVEL);
  pile.put(wood, new THREE.CylinderGeometry(0.26, 0.26, 0.03, 16), [table[0], LEVEL + 0.62, table[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.03, 0.04, 0.6, 6), [table[0], LEVEL + 0.31, table[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.16, 0.2, 0.04, 12), [table[0], LEVEL + 0.02, table[2]]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.08, 0.03, 10), [table[0] - 0.06, LEVEL + 0.65, table[2] - 0.05]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.012, 0.012, 0.36, 6), [table[0] - 0.06, LEVEL + 0.83, table[2] - 0.05]);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.2, 14, 1, true), mats.lampShade);
  shade.position.set(table[0] - 0.06, LEVEL + 1.04, table[2] - 0.05);
  room.add(shade);
  glow(room, '#FFC880', 1.1, table[0] - 0.06, LEVEL + 0.98, table[2] - 0.05, 0.6);
  pile.put(mats.china, new THREE.LatheGeometry([[0.001, 0], [0.06, 0], [0.08, 0.05], [0.07, 0.1], [0.03, 0.13], [0.001, 0.14]].map(([r, y]) => new THREE.Vector2(r, y)), 12), [table[0] + 0.1, LEVEL + 0.635, table[2] + 0.06]);
  pile.put(mats.china, new THREE.CylinderGeometry(0.035, 0.028, 0.05, 10), [table[0] + 0.12, LEVEL + 0.66, table[2] - 0.12]);
  pile.put(mats.china, new THREE.CylinderGeometry(0.06, 0.045, 0.008, 12), [table[0] + 0.12, LEVEL + 0.638, table[2] - 0.12]);
}

// The round window on the stars, opposite the door.
function window_(room, pile, mats) {
  const where = at(Math.PI, R - 0.04, LEVEL + 1.95);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshBasicMaterial({ map: night(), toneMapped: false }));
  glass.position.set(...where);
  room.add(glass);
  pile.put(mats.brass, new THREE.TorusGeometry(0.88, 0.07, 5, 40), where);
  pile.put(mats.brass, new THREE.TorusGeometry(1.0, 0.05, 4, 40), [where[0], where[1], where[2] + 0.01]);
  pile.put(mats.gilt, new THREE.TorusGeometry(0.94, 0.012, 3, 40), [where[0], where[1], where[2] + 0.06]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.62, 0.015, 3, 32), [where[0], where[1], where[2] + 0.02]);
  for (let i = 0; i < 16; i += 1) pile.put(mats.brass, new THREE.SphereGeometry(0.03, 6, 4), [where[0] + Math.cos((i * TAU) / 16) * 0.97, where[1] + Math.sin((i * TAU) / 16) * 0.97, where[2] + 0.05]);
  for (let i = 0; i < 4; i += 1) pile.put(mats.brass, new THREE.BoxGeometry(0.03, 0.27, 0.02), [where[0] + Math.cos((i * TAU) / 4 + TAU / 8) * 0.75, where[1] + Math.sin((i * TAU) / 4 + TAU / 8) * 0.75, where[2] + 0.025], [0, 0, (i * TAU) / 4 + TAU / 8 + Math.PI / 2]);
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

// The room's fill, warm from its glowing roundels and the lamps, a little rosy off the pale stone,
// for the wear (storyboard/wear).
palette(SHIP, { sky: new THREE.Color('#F0D0B8').multiplyScalar(1.6), ground: new THREE.Color('#A88470').multiplyScalar(1.0), ahead: new THREE.Color('#000000') });

export function build({ zones, mats: kit }) {
  const room = zones.zero;
  // The room's own copy of the ship's brass, worn here without wearing it in other rooms.
  const tex = (draw, w, h, across = 1, down = 1) => {
    const map = canvasTex(w, h, draw);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(across, down);
    return map;
  };
  const cloth = (draw, w, h, across, down, rough = 0.9) => {
    const material = std('#FFFFFF', { rough, flat: false, side: THREE.DoubleSide });
    material.map = tex(draw, w, h, across, down);
    return material;
  };
  const mats = {
    ...kit,
    brass: kit.brass.clone(),
    gilt: std('#C8A050', { rough: 0.3, metal: 0.6, flat: false }),
    frame: std('#7A5A28', { rough: 0.45, metal: 0.6, flat: false }),               // the pictures' old gilt, darkened
    bedWood: std('#3A1C0E', { rough: 0.42, flat: false }),
    strap: std('#3A2414', { rough: 0.7, flat: false }),
    linen: std('#EEE6DA', { rough: 0.95, flat: false }),
    quilt: cloth(drawQuilt, 256, 256, 1.4, 1.4),
    drape: cloth(drawDamask, 256, 256, 3, 4, 0.8),
    frieze: LOW ? std('#3A1C0E', { rough: 0.5, flat: false }) : cloth(drawFrieze, 512, 64, 4, 1, 0.5),
    brocade: LOW ? std('#3A2A44', { rough: 0.8, flat: false }) : cloth(drawCushion, 128, 128, 1, 1, 0.8),
    // At the lowest graphics level the throw and cushions stay plain cloth, as they were.
    throw: LOW ? std('#8A1E22', { rough: 0.9, flat: false }) : cloth(drawThrow, 256, 128, 2, 1),
    cushion: LOW ? std('#8A2A2A', { rough: 0.85, flat: false }) : cloth(drawCushion, 128, 128, 1, 1, 0.8),
    gold: std('#C89A48', { rough: 0.5, metal: 0.4, flat: false }),
    velvet: std('#3A5A30', { rough: 0.85, flat: false }),
    velvetRed: std('#6A1A20', { rough: 0.85, flat: false }),
    plaid: cloth(drawPlaid, 64, 64, 2, 2),
    trunk: LOW ? std('#8A5A30', { rough: 0.55, flat: false }) : cloth(drawTan, 128, 128, 1, 1, 0.55),
    redBook: std('#6A1A14', { rough: 0.7 }),
    blueBook: std('#1A2A44', { rough: 0.7 }),
    pages: std('#EDE2C8', { rough: 0.9 }),
    glass: std('#BFE0E8', { rough: 0.1, opacity: 0.4 }),
    china: std('#E8ECF4', { rough: 0.3, flat: false }),
    pot: std('#8A4A2A', { rough: 0.8, flat: false }),
    leaf: std('#3A6A2A', { rough: 0.8, side: THREE.DoubleSide }),
    shade: std('#FFFFFF', { rough: 1, flat: false, side: THREE.DoubleSide, emissive: '#FFD8A0', ei: 0.9 }),
    lampShade: std('#FFFFFF', { rough: 1, flat: false, side: THREE.DoubleSide, emissive: '#FFD8A0', ei: 0.9 }),
    books: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
    rug: std('#FFFFFF', { rough: 1, flat: false }),
    rugUnder: std('#FFFFFF', { rough: 1, flat: false }),
  };
  mats.rug.map = canvasTex(512, 512, drawRoundRug);
  const silk = canvasTex(256, 64, drawShade);
  silk.wrapS = THREE.RepeatWrapping;
  for (const shade of [mats.shade, mats.lampShade]) {
    shade.map = silk;
    shade.emissiveMap = silk;
  }
  mats.rugUnder.map = canvasTex(512, 512, (pen, w, h) => { drawRoundRug(pen, w, h); pen.fillStyle = 'rgba(30,40,70,0.45)'; pen.fillRect(0, 0, w, h); });
  mats.pools = pools('#FFE0B8');
  const pile = heap(room);
  const wall = roundels();
  drum(room, wall, [0, 0.95, LINTEL, WALL]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), stone());
  floor.position.set(CX, LEVEL + 0.002, CZ);
  room.add(floor);
  const eye = dome(room, pile, mats);
  window_(room, pile, mats);
  const lampAt = bedside(room, pile, mats);
  reading(room, pile, mats);
  trunk(pile, mats);
  desk(room, pile, mats);
  pictures(room, pile, mats);
  fern(pile, mats, [BEDROOM.fern.at[0], LEVEL, BEDROOM.fern.at[1]], 1.2);
  // A second rug by the wingback.
  const by = at((BOOKCASE[0] + BOOKCASE[1]) / 2, 3.2, LEVEL + 0.006);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), mats.rug);
  rug.position.set(...by);
  room.add(rug);
  // Worn and filled: the wood, brass and cloth, and the pale wall and floor, at the room's own fill;
  // at the lowest graphics level none of it.
  const worn = (material, how = {}) => wear(material, { ship: SHIP, room: 'room', ahead: 0, tint: '#FFF0E8', dirt: '#3A2A24', scale: 2, grime: 0.25, chips: 0, relief: 0.2, contrast: 1.2, mirror: 0.1, low: 0, ...how });
  for (const material of [mats.bedWood, mats.trunk, mats.linen, mats.throw, mats.cushion, mats.velvet, mats.velvetRed, mats.redBook, mats.blueBook, mats.pages, mats.pot, mats.books]) worn(material);
  for (const material of [mats.quilt, mats.drape, mats.plaid, mats.rug, mats.rugUnder]) worn(material, { grime: 0.2, relief: 0.3 });
  for (const material of [mats.brass, mats.gilt, mats.gold, mats.frame]) worn(material, { grime: 0.15, mirror: 0.75, relief: 0.1 });
  worn(wall, { grime: 0.2, relief: 0.15, low: 0.3, under: 1.0 });
  worn(floor.material, { grime: 0.3, mirror: 0.7, relief: 0.15 });
  pile.done();
  bed(room, mats);
  const leaves = doors(room, mats);
  const zero = field(room, mats);

  const sky = new THREE.PointLight('#FFE8D8', SKY, 13, 1);
  sky.position.set(CX, LEVEL + 3.6, CZ);
  room.add(sky);
  const lamp = new THREE.PointLight('#FFC890', 1.6, 7, 1);
  lamp.position.set(...lampAt);
  room.add(lamp);
  // The room's shade in its creases and corners, baked from its own surfaces, but for the doors'
  // leaves, the turning oculus and what floats in the field.
  const painted = mats.pools.done(room);
  occlude(room, { skip: [...leaves, eye, ...zero.things, ...painted], cell: 0.08 });
  cheaperLamps(room);
  return { eye, leaves, open: 0, lift: 0, ...zero, sky, base: sky.color.clone() };
}

// The oculus turns, the field breathes, the things in it drift and turn, and the doors slide
// apart while the owner is near them. Walking into the field lifts the owner (the plan's floor
// rises there); the ring brightens as they rise and the things in it gather round their eyes.
// The light from the oculus goes red with each stroke of the cloister bell.
const RED = new THREE.Color('#FF2A18');
const SKY = 4.4;                                    // the oculus light's strength
export function idle(t, parts, drive = {}) {
  if (!parts?.things) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.sky.color.copy(parts.base).lerp(RED, bell);
  parts.sky.intensity = SKY * (1 + 0.8 * bell);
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
