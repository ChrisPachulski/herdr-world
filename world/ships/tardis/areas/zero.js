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
import { pools } from './glowing.js';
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
    pen.fillStyle = lit ? '#000000' : '#A08068';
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
        // The roundel's own glow, and the soft light it throws on the wall round it.
        const halo = pen.createRadialGradient(x, y, s * 0.36, x, y, s * 0.86);
        halo.addColorStop(0, 'rgba(255,205,160,0.68)');
        halo.addColorStop(0.5, 'rgba(255,205,160,0.22)');
        halo.addColorStop(1, 'rgba(255,205,160,0)');
        pen.fillStyle = halo;
        disc(s * 0.86);
        const glow = pen.createRadialGradient(x, y, 0, x, y, s * 0.36);
        glow.addColorStop(0, '#FFF0D8');
        glow.addColorStop(0.6, '#FFC878');
        glow.addColorStop(0.9, '#C07838');
        glow.addColorStop(1, '#402010');
        pen.fillStyle = glow;
        disc(s * 0.36);
        continue;
      }
      // Grime gathered under each rim.
      pen.fillStyle = 'rgba(60,36,24,0.35)';
      disc(s * 0.46, s * 0.05);
      pen.fillStyle = '#7A6250';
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
      pen.strokeStyle = '#C8A47E';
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
  const wall = std('#FFF4EC', { rough: 0.8, flat: false, emissive: '#FFE0C4', ei: 1.1 });
  wall.map = map;
  wall.emissiveMap = glow;
  return wall;
}

// Pale stone floor, inlaid with rings of brass round the zero field.
function stone() {
  const texture = canvasTex(1024, 1024, (pen, w) => {
    pen.fillStyle = '#6E4C38';
    pen.fillRect(0, 0, w, w);
    for (let k = 0; k < 300; k += 1) {
      pen.fillStyle = `rgba(${k % 2 ? '40,24,16' : '150,110,80'},0.08)`;
      pen.beginPath();
      pen.arc(hash(k * 2.3) * w, hash(k * 4.9) * w, 10 + 40 * hash(k * 6.1), 0, TAU);
      pen.fill();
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
  const floor = std('#FFFFFF', { rough: 0.55, flat: false });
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
  plaster.map = canvasTex(16, 128, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, '#40322E');
    fall.addColorStop(0.6, '#806660');
    fall.addColorStop(1, '#A88E84');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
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
  const pale = roundels();
  pale.emissiveIntensity = 0.18;
  pale.map.repeat.set(1.25, 1.25);
  const light = basic('#E8E4FF');
  const seal = new THREE.TorusGeometry(0.24, 0.025, 4, 28, Math.PI);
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
      const rim = new THREE.Mesh(seal, mats.brass);
      rim.position.set(0, 1.35, side * 0.03);
      rim.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2;
      leaf.add(rim);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.5, 0.05), mats.brass);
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
  pen.fillStyle = '#5A1420';
  pen.fillRect(0, 0, w, h);
  // A large woven repeat: gold lozenges, each holding a lily, on a ground striped with its weave.
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = x % 6 ? 'rgba(0,0,0,0.18)' : 'rgba(255,200,150,0.06)';
    pen.fillRect(x, 0, 1.5, h);
  }
  for (let row = 0; row <= 2; row += 1) {
    for (let col = 0; col <= 1; col += 1) {
      const cx = (col + (row % 2) * 0.5) * w;
      const cy = (row * h) / 2;
      pen.strokeStyle = 'rgba(224,180,96,0.95)';
      pen.lineWidth = 4;
      pen.beginPath();
      pen.moveTo(cx, cy - h * 0.22);
      pen.quadraticCurveTo(cx + w * 0.42, cy, cx, cy + h * 0.22);
      pen.quadraticCurveTo(cx - w * 0.42, cy, cx, cy - h * 0.22);
      pen.stroke();
      pen.fillStyle = 'rgba(214,166,84,0.85)';
      for (const [dx, dy, rx, ry, turn] of [[0, -0.06, 0.05, 0.1, 0], [-0.08, 0.02, 0.04, 0.08, -0.7], [0.08, 0.02, 0.04, 0.08, 0.7], [0, 0.08, 0.03, 0.05, 0]]) {
        pen.beginPath();
        pen.ellipse(cx + dx * w, cy + dy * h, rx * w, ry * h, turn, 0, TAU);
        pen.fill();
      }
    }
  }
}

// The quilt: midnight blue, embroidered in gold with roundels and a border, quilted in a grid.
function drawQuilt(pen, w, h) {
  pen.fillStyle = '#22325E';
  pen.fillRect(0, 0, w, h);
  // A woven ground, a broad border of rust and gold, and a field of large gold medallions, each
  // a star in a ring, set on a lattice of gold, big enough to read across the room.
  for (let y = 0; y < h; y += 3) {
    pen.fillStyle = y % 6 ? 'rgba(0,0,0,0.16)' : 'rgba(180,200,255,0.05)';
    pen.fillRect(0, y, w, 1.5);
  }
  pen.fillStyle = '#7A2A1E';
  for (const [x, y, bw, bh] of [[0, 0, w, h * 0.1], [0, h * 0.9, w, h * 0.1], [0, 0, w * 0.1, h], [w * 0.9, 0, w * 0.1, h]]) pen.fillRect(x, y, bw, bh);
  pen.strokeStyle = 'rgba(224,180,96,0.9)';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
  pen.strokeRect(w * 0.03, h * 0.03, w * 0.94, h * 0.94);
  pen.lineWidth = 2;
  for (let k = 0; k <= 4; k += 1) {
    pen.beginPath();
    pen.moveTo(w * 0.1 + (k * w * 0.8) / 4, h * 0.1);
    pen.lineTo(w * 0.1 + (k * w * 0.8) / 4, h * 0.9);
    pen.moveTo(w * 0.1, h * 0.1 + (k * h * 0.8) / 4);
    pen.lineTo(w * 0.9, h * 0.1 + (k * h * 0.8) / 4);
    pen.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const [x, y] = [w * 0.1 + ((i + 0.5) * w * 0.8) / 4, h * 0.1 + ((j + 0.5) * h * 0.8) / 4];
      pen.strokeStyle = 'rgba(224,180,96,0.95)';
      pen.lineWidth = 3;
      pen.beginPath();
      pen.arc(x, y, w * 0.07, 0, TAU);
      pen.stroke();
      pen.fillStyle = 'rgba(214,166,84,0.9)';
      pen.beginPath();
      for (let k = 0; k < 16; k += 1) {
        const r = k % 2 ? w * 0.022 : w * 0.055;
        const t = (k / 16) * TAU;
        pen.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
      }
      pen.fill();
    }
  }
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
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.06, l * 0.7), [0, 0.67, -l * 0.15]);
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.42, 0.05), [0, 0.47, -l / 2 - 0.02]);
  for (const k of [-1, 1]) pile.put(quilt, new THREE.BoxGeometry(0.05, 0.36, l * 0.7), [k * (w / 2 + 0.03), 0.5, -l * 0.15]);
  // The red throw folded across the foot, falling over the sides.
  pile.put(mats.throw, new THREE.BoxGeometry(w + 0.14, 0.05, 0.55), [0, 0.715, -l / 2 + 0.3]);
  for (const k of [-1, 1]) pile.put(mats.throw, new THREE.BoxGeometry(0.04, 0.42, 0.55), [k * (w / 2 + 0.07), 0.5, -l / 2 + 0.3]);
  pile.put(linen, new THREE.BoxGeometry(w - 0.06, 0.05, 0.35), [0, 0.68, 0.14], [-0.35, 0, 0]);
  for (const k of [-1, 1]) pile.put(linen, new THREE.CapsuleGeometry(0.11, 0.45, 2, 8).rotateZ(Math.PI / 2), [k * 0.36, 0.76, l / 2 - 0.3], [0.2, 0, 0], [1, 0.8, 1.4]);
  for (const [x, y, z, tilt, size, material] of [[-0.42, 0.86, l / 2 - 0.42, 0.45, 0.2, mats.cushion], [0.4, 0.86, l / 2 - 0.44, 0.5, 0.2, mats.cushion], [0, 0.84, l / 2 - 0.52, 0.4, 0.17, mats.drape], [-0.15, 0.8, l / 2 - 0.66, 0.2, 0.12, mats.gold]]) {
    pile.put(material, new THREE.SphereGeometry(1, 10, 6), [x, y, z], [tilt, 0, 0], [size * 1.25, size * 0.9, size * 0.3]);
  }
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
  const turned = new THREE.LatheGeometry([[0.001, 0], [0.07, 0], [0.07, 0.42], [0.05, 0.46], [0.09, 0.62], [0.1, 0.78], [0.06, 0.92], [0.075, 0.97], [0.045, 1.02], [0.04, 2.1], [0.06, 2.16], [0.045, 2.2], [0.001, 2.22]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [i * (w / 2 + 0.06), j * (l / 2 + 0.06)]);
  for (const [x, z] of posts) {
    pile.put(wood, turned, [x, 0.08, z]);
    pile.put(mats.gilt, new THREE.TorusGeometry(0.08, 0.012, 3, 10).rotateX(Math.PI / 2), [x, 0.97, z]);
    pile.put(mats.brass, new THREE.SphereGeometry(0.06, 8, 5), [x, 2.36, z]);
    pile.put(mats.brass, new THREE.ConeGeometry(0.03, 0.12, 6), [x, 2.46, z]);
  }
  // The canopy: a carved frieze all round with a gilt band, and a valance of the damask under it.
  for (const k of [-1, 1]) {
    pile.put(wood, new THREE.BoxGeometry(0.07, 0.16, l + 0.16), [k * (w / 2 + 0.06), 2.24, 0]);
    pile.put(wood, new THREE.BoxGeometry(w + 0.16, 0.16, 0.07), [0, 2.24, k * (l / 2 + 0.06)]);
    pile.put(mats.gilt, new THREE.BoxGeometry(0.075, 0.03, l + 0.17), [k * (w / 2 + 0.06), 2.27, 0]);
    pile.put(mats.gilt, new THREE.BoxGeometry(w + 0.17, 0.03, 0.075), [0, 2.27, k * (l / 2 + 0.06)]);
    pile.put(mats.drape, new THREE.BoxGeometry(0.02, 0.26, l + 0.1), [k * (w / 2 + 0.1), 2.06, 0]);
    pile.put(mats.drape, new THREE.BoxGeometry(w + 0.1, 0.26, 0.02), [0, 2.06, k * (l / 2 + 0.1)]);
    pile.put(mats.gold, new THREE.BoxGeometry(0.025, 0.04, l + 0.1), [k * (w / 2 + 0.1), 1.92, 0]);
    pile.put(mats.gold, new THREE.BoxGeometry(w + 0.1, 0.04, 0.025), [0, 1.92, k * (l / 2 + 0.1)]);
  }
  pile.put(mats.drape, new THREE.PlaneGeometry(w + 0.12, l + 0.12).rotateX(Math.PI / 2), [0, 2.2, 0]);
  // The drapes gathered at each post, tied back with a gold cord and tassel.
  const gather = new THREE.LatheGeometry([[0.001, 0], [0.2, 0.04], [0.17, 0.5], [0.07, 0.95], [0.08, 1.05], [0.17, 1.45], [0.24, 1.92], [0.001, 1.96]].map(([r, y]) => new THREE.Vector2(r, y)), 10);
  for (const [x, z] of posts) {
    pile.put(mats.drape, gather, [x * 1.02, 0.02, z * 1.02], [0, 0, 0], [1, 1, 0.6]);
    pile.put(mats.gold, new THREE.TorusGeometry(0.085, 0.018, 4, 10).rotateX(Math.PI / 2), [x * 1.02, 1.0, z * 1.02]);
    pile.put(mats.gold, new THREE.ConeGeometry(0.035, 0.16, 6), [x * 1.02 + Math.sign(x) * 0.05, 0.86, z * 1.02]);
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
  for (const dz of [-hz + 0.08, hz - 0.08]) pile.put(mats.brass, new THREE.BoxGeometry(hx * 2 + 0.004, 0.43, 0.04), [x, LEVEL + 0.215, z + dz]);
  pile.put(mats.brass, new THREE.BoxGeometry(0.01, 0.08, 0.1), [x + hx - 0.002, LEVEL + 0.36, z]);
  pile.put(mats.redBook, new THREE.BoxGeometry(0.2, 0.05, 0.28), [x, LEVEL + 0.52, z + 0.08], [0, 0.3, 0]);
  pile.put(mats.blueBook, new THREE.BoxGeometry(0.18, 0.04, 0.25), [x + 0.01, LEVEL + 0.565, z + 0.06], [0, 0.1, 0]);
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
    const sky = pen.createLinearGradient(0, 0, 0, h);
    const tones = [['#3A5A8A', '#C8A070'], ['#2A2A4A', '#6A5A8A'], ['#5A7A6A', '#D8C8A0'], ['#7A4A3A', '#E8B878']][seed % 4];
    sky.addColorStop(0, tones[0]);
    sky.addColorStop(1, tones[1]);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(40,40,30,0.7)';
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 8) pen.lineTo(x, h * (0.62 + 0.15 * hash(seed * 11 + x)));
    pen.lineTo(w, h);
    pen.fill();
    if (seed % 3 === 0) {
      pen.fillStyle = '#E8E0C8';
      for (const [px, ph] of [[0.3, 0.25], [0.45, 0.35], [0.55, 0.2]]) pen.fillRect(w * px, h * (0.62 - ph), w * 0.06, h * ph);
    }
    pen.fillStyle = 'rgba(255,240,200,0.8)';
    pen.beginPath();
    pen.arc(w * (0.2 + 0.6 * hash(seed)), h * 0.25, h * 0.06, 0, TAU);
    pen.fill();
  };
}
function pictures(room, pile, mats) {
  const spots = [[1.25, 1.7, 0.5, 0.4], [1.6, 2.45, 0.42, 0.34], [0.85, 2.2, 0.36, 0.3], [-0.7, 2.1, 0.42, 0.34], [-1.05, 1.55, 0.5, 0.38], [-1.45, 2.45, 0.36, 0.3], [-2.4, 2.5, 0.44, 0.36], [-2.72, 1.75, 0.4, 0.32]];
  spots.forEach(([a, y, w, h], k) => {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(128, Math.round((128 * h) / w), drawPicture(k)), roughness: 0.7 }));
    face.position.set(...at(a, R - 0.06, LEVEL + y));
    face.rotation.y = a + Math.PI;
    room.add(face);
    const frame = (dx, dy, fw, fh) => pile.put(mats.gilt, new THREE.BoxGeometry(fw, fh, 0.03), at(a, R - 0.05, LEVEL + y + dy).map((v, i) => v + (i === 0 ? Math.cos(a) * dx : i === 2 ? -Math.sin(a) * dx : 0)), [0, a, 0]);
    frame(0, h / 2 + 0.03, w + 0.12, 0.06);
    frame(0, -h / 2 - 0.03, w + 0.12, 0.06);
    frame(w / 2 + 0.03, 0, 0.06, h);
    frame(-w / 2 - 0.03, 0, 0.06, h);
    // A brass picture light over it, and its light falling across the picture and its frame.
    pile.put(mats.brass, new THREE.CylinderGeometry(0.025, 0.025, w * 0.7, 8).rotateZ(Math.PI / 2), at(a, R - 0.16, LEVEL + y + h / 2 + 0.12), [0, a, 0]);
    pile.put(mats.brass, new THREE.BoxGeometry(0.02, 0.02, 0.12), at(a, R - 0.1, LEVEL + y + h / 2 + 0.1), [0, a, 0]);
    mats.pools.put(at(a, R - 0.08, LEVEL + y - 0.05), [-Math.sin(a), 0, -Math.cos(a)], w + 0.6, h + 0.75, 'fall', 0.8);
  });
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
    for (let a = a0 + 0.02; a < a1 - 0.02; n += 1) {
      const k = i * 100 + n;
      const thick = 0.035 + 0.04 * hash(k * 1.7);
      const tall = 0.24 + 0.1 * hash(k * 2.3);
      const lean = hash(k * 5.9) > 0.94 ? 0.25 : 0;
      const tone = ['#5A1E1E', '#1E3A2A', '#2A2A4A', '#6A4A2A', '#8A6A3A', '#3A2A1E', '#7A2A3A', '#C8B890'][Math.floor(hash(k * 3.1) * 8)];
      const m = new THREE.Matrix4().makeRotationY(a + Math.PI / 2).multiply(new THREE.Matrix4().makeRotationX(lean));
      m.setPosition(...at(a, 4.84, y + 0.02 + tall / 2));
      books.add(new THREE.BoxGeometry(thick, tall, 0.22), m, tone);
      if (hash(k * 1.3) > 0.97) books.add(new THREE.BoxGeometry(0.24, 0.04, 0.2), new THREE.Matrix4().makeRotationY(a + Math.PI / 2).setPosition(...at(a + 0.04, 4.8, y + 0.04)), '#C8A050');
      a += (thick + 0.002 + (hash(k * 7.3) > 0.95 ? 0.05 : 0)) / 4.84;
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
palette(SHIP, { sky: new THREE.Color('#F0D8C8').multiplyScalar(0.95), ground: new THREE.Color('#A88470').multiplyScalar(0.5), ahead: new THREE.Color('#000000') });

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
    bedWood: std('#4A2614', { rough: 0.45, flat: false }),
    linen: std('#EEE6DA', { rough: 0.95, flat: false }),
    quilt: cloth(drawQuilt, 256, 256, 1, 1),
    drape: cloth(drawDamask, 128, 256, 1.2, 1.6, 0.8),
    throw: std('#8A1E22', { rough: 0.9, flat: false }),
    cushion: std('#8A2A2A', { rough: 0.85, flat: false }),
    gold: std('#C89A48', { rough: 0.5, metal: 0.4, flat: false }),
    velvet: std('#3A5A30', { rough: 0.85, flat: false }),
    velvetRed: std('#6A1A20', { rough: 0.85, flat: false }),
    plaid: cloth(drawPlaid, 64, 64, 2, 2),
    trunk: std('#4A2A16', { rough: 0.55, flat: false }),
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
  for (const material of [mats.brass, mats.gilt, mats.gold]) worn(material, { grime: 0.15, mirror: 0.75, relief: 0.1 });
  worn(wall, { grime: 0.2, relief: 0.15, low: 0.3, under: 1.0 });
  worn(floor.material, { grime: 0.3, mirror: 0.7, relief: 0.15 });
  pile.done();
  bed(room, mats);
  const leaves = doors(room, mats);
  const zero = field(room, mats);

  const sky = new THREE.PointLight('#FFE8D8', 2.4, 13, 1);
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
export function idle(t, parts, drive = {}) {
  if (!parts?.things) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.sky.color.copy(parts.base).lerp(RED, bell);
  parts.sky.intensity = 2.4 * (1 + 0.8 * bell);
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
