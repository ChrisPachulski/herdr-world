// The ship's trunk, as a modelled deck opens onto it where its own model has no ladder: a recess
// behind the deck's entry with the ladder on its back wall, through a hatch in its floor and one in
// its ceiling, lit from its corners; and the lift's two leaves, which slide shut across its mouth.
// The same recess without a ladder is what lies behind a door that is looked through and not walked
// through.
import { THREE, basic, canvasTex, fitFont, sign, std } from '../../../storyboard/rig.js';
import { bin, cube, mesh, pipe, quad, rod, hitBox, FACE, LAMPS } from './kit.js';

let made = null;
const paints = () => (made ??= {
  wall: std('#27313A', { rough: 0.72, metal: 0.05 }),
  frame: std('#4A5865', { rough: 0.55, metal: 0.2 }),
  dark: std('#0A0E12', { rough: 0.8 }),
  steel: std('#93A4AC', { rough: 0.38, metal: 0.55 }),
  strip: basic('#CDEBFA', { fog: false }),
  red: std('#5E1A22', { rough: 0.5, metal: 0.1 }),
});

// Everything in `bins` as meshes in `parent`, each in its paint.
function paintIn(parent, bins, name) {
  for (const [key, into] of Object.entries(bins)) if (into.position.length) mesh(parent, into, paints()[key], name && `${name}-${key}`);
}

// The recess's walls, deck and ceiling into `bins`: `side` either side, `high`, back to `back`.
function recess(bins, side, high, back) {
  const deep = -back;
  quad(bins.wall, [[-side, 0, back], [side, 0, back], [side, high, back], [-side, high, back]], [0, 0, 1]);
  for (const s of [-1, 1]) {
    quad(bins.wall, [[s * side, 0, back], [s * side, 0, 0], [s * side, high, 0], [s * side, high, back]], [-s, 0, 0]);
    // A raised panel on the wall in its red line, and a lit strip up the corner.
    cube(bins.red, 0.012, high * 0.62, deep * 0.62, s * (side - 0.006), high * 0.5, back * 0.48);
    cube(bins.frame, 0.026, high * 0.6, deep * 0.58, s * (side - 0.013), high * 0.5, back * 0.48);
    cube(bins.strip, 0.03, high * 0.72, 0.03, s * (side - 0.05), high * 0.5, back + 0.05);
    cube(bins.frame, 0.07, high, 0.07, s * (side - 0.035), high / 2, back + 0.02);
  }
  quad(bins.dark, [[-side, 0, 0], [side, 0, 0], [side, 0, back], [-side, 0, back]], [0, 1, 0]);
  quad(bins.dark, [[-side, high, 0], [side, high, 0], [side, high, back], [-side, high, back]], [0, -1, 0]);
}

// Two raised panels in their red lines, one over the other, `w` wide on a face at `z` about `x`.
function panels(plates, x, w, high, z) {
  for (const [y, tall] of [[high * 0.29, high * 0.42], [high * 0.74, high * 0.36]]) {
    cube(plates.red, w * 0.76, tall, 0.012, x, y, z + 0.004);
    cube(plates.wall, w * 0.72, tall - 0.03, 0.02, x, y, z + 0.006);
  }
}

function stood(parent, at, turn) {
  const root = new THREE.Group();
  root.position.set(...at);
  root.rotation.y = turn;
  parent.add(root);
  return root;
}
const heaps = () => Object.fromEntries(Object.keys(paints()).map((name) => [name, bin()]));

// What is seen through a door the feet do not go through: the recess alone, a panelled wall at its back.
export function alcove(parent, { at, turn = 0, half, high, deep = 0.9 }) {
  const bins = heaps();
  recess(bins, half + 0.04, high, -deep);
  panels(bins, 0, half * 1.7, high, -deep + 0.004);
  paintIn(stood(parent, at, turn), bins);
}

// A tube through `sections`, each { z, half, high } across and up from its floor's middle, clad between
// a rib at each and lit along both sides; its floor runs from `floor[0]` to `floor[1]`, `tread` either side.
export function tunnel(parent, sections, { floor, tread }) {
  const bins = heaps();
  const CUT = 0.32;                                 // how far its upper corners are cut off
  const outline = ({ z, half, high }) => [[-half, 0, z], [-half, high - CUT, z], [-half + CUT, high, z], [half - CUT, high, z], [half, high - CUT, z], [half, 0, z]];
  const inward = [[1, 0, 0], [0.7, -0.7, 0], [0, -1, 0], [-0.7, -0.7, 0], [-1, 0, 0]];
  sections.forEach((section, i) => {
    const near = outline(section);
    pipe(bins.frame, near, 0.055, 8);
    if (!i) return;
    const far = outline(sections[i - 1]);
    inward.forEach((way, k) => quad(bins.wall, [near[k], near[k + 1], far[k + 1], far[k]], way));
    for (const k of [0, 5]) {
      const lift = ([x, , z], from) => [x * 0.97, 0.12, z + (from - z) * 0.14];
      rod(bins.strip, lift(near[k], far[k][2]), lift(far[k], near[k][2]), 0.018, 6);
      const rail = ([x, , z]) => [x * 0.95, 1.05, z];
      rod(bins.red, rail(near[k]), rail(far[k]), 0.022, 8);
    }
  });
  quad(bins.dark, [[-tread, -0.004, floor[0]], [tread, -0.004, floor[0]], [tread, -0.004, floor[1]], [-tread, -0.004, floor[1]]], [0, 1, 0]);
  paintIn(parent, bins, 'roci-tunnel');
}

// The trunk behind an opening `half` either side of `at` [x, y, z] and `high` to its head, whose
// back is `deep` off, facing `turn` (0 toward +z), in `zone`, named for `deck`; its floor runs on
// `apron` out of the opening, to where the deck's own begins. Gives the lift's
// leaves, as spine.js slides them.
export function trunk(zone, deck, { at, turn = 0, half, high, deep = 1.15, apron = 0 }) {
  const root = stood(zone, at, turn);
  const bins = heaps();
  const [side, back] = [half + 0.12, -deep];
  recess(bins, side, high, back);
  quad(bins.dark, [[-side, 0, 0], [side, 0, 0], [side, 0, apron], [-side, 0, apron]], [0, 1, 0]);
  // The hatches round the ladder, and the ladder through them.
  const [w, z0, z1] = [0.36, back + 0.04, back + 0.72];
  for (const y of [0.012, high - 0.012]) {
    for (const s of [-1, 1]) cube(bins.frame, 0.05, 0.024, z1 - z0, s * w, y, (z0 + z1) / 2);
    cube(bins.frame, w * 2 + 0.05, 0.024, 0.05, 0, y, z1);
  }
  const face = back + 0.17;
  for (const s of [-1, 1]) {
    rod(bins.steel, [s * 0.24, 0, face], [s * 0.24, high, face], 0.021, 8);
    for (const y of [0.35, high - 0.35]) cube(bins.steel, 0.03, 0.03, 0.16, s * 0.24, y, back + 0.08);
  }
  for (let y = 0.24; y < high - 0.05; y += 0.27) rod(bins.steel, [-0.24, y, face], [0.24, y, face], 0.014, 6);
  paintIn(root, bins, 'roci-trunk');

  // The lift's leaves, kept either side of the mouth behind the deck's own wall.
  const leaves = [-1, 1].map((s) => {
    const leaf = new THREE.Group();
    leaf.position.set(s * (side + half / 2 + 0.02), 0, -0.03);
    const plates = { frame: bin(), wall: bin(), red: bin() };
    cube(plates.frame, half, high, 0.04, 0, high / 2, 0);
    panels(plates, 0, half, high, 0.02);
    paintIn(leaf, plates);
    Object.assign(leaf.userData, { rest: leaf.position.x, side: -s, travel: side + 0.02 });
    root.add(leaf);
    return leaf;
  });
  hitBox(root, `roci-ladder-up-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.72, face + 0.04);
  hitBox(root, `roci-ladder-down-${deck}`, 0.62, high * 0.44, 0.14, 0, high * 0.26, face + 0.04);
  return leaves;
}

///////////////
// The lift's signs
///////////////

const PLATE = { ground: '#161D23', rule: '#7A2630', ink: '#C3D2D6', dim: '#71868D', lit: LAMPS.cyan };

// Words cut as a stencil is: the letters with a hole in them bridged down the middle.
function stencil(pen, words, x, y, wide, size, color, ground, align = 'center') {
  const track = size * 0.08;
  pen.font = fitFont(pen, words, wide, size, FACE, 800, track);
  const tall = Number(/(\d+(?:\.\d+)?)px/.exec(pen.font)?.[1] ?? size);
  const widths = [...words].map((letter) => pen.measureText(letter).width + tall * 0.08);
  let at = align === 'center' ? x - widths.reduce((sum, w) => sum + w, 0) / 2 : x;
  pen.textAlign = 'left';
  pen.textBaseline = 'middle';
  [...words].forEach((letter, i) => {
    pen.fillStyle = color;
    pen.fillText(letter, at, y);
    if ('ABDGOPQR'.includes(letter)) {
      pen.fillStyle = ground;
      pen.fillRect(at + (widths[i] - tall * 0.08) * 0.5 - tall * 0.035, y - tall * 0.55, tall * 0.07, tall * 1.1);
    }
    at += widths[i];
  });
}

function mounted(zone, w, h, draw, [x, y, z], turn, ppm) {
  const made = new THREE.Group();
  made.position.set(x, y, z);
  made.rotation.y = turn;
  const tray = bin();
  cube(tray, w + 0.03, h + 0.03, 0.024, 0, 0, -0.013);
  mesh(made, tray, paints().frame);
  sign(made, w, h, draw, { ppm, fog: false });
  zone.add(made);
  return made;
}

// The plate over a lift's door: LIFT, and the deck it is on. Its middle at `at`, facing `turn` (0 toward +z).
export function liftSign(zone, name, at, turn, wide = 0.92) {
  return mounted(zone, wide, 0.17, (pen, w, h) => {
    pen.fillStyle = PLATE.ground;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = PLATE.ink;
    pen.fillRect(0, 0, w * 0.4, h);
    stencil(pen, 'LIFT', w * 0.2, h * 0.53, w * 0.34, h * 0.86, PLATE.ground, PLATE.ink);
    stencil(pen, name, w * 0.7, h * 0.53, w * 0.52, h * 0.62, PLATE.ink, PLATE.ground);
    pen.fillStyle = PLATE.rule;
    pen.fillRect(w * 0.4, h * 0.93, w * 0.6, h * 0.07);
  }, at, turn, 640);
}

// The board by a lift's door: its stops from the top down, `here` marked, each of the others a button
// named roci-lift-<deck>-<other>. `stops` is [[deck, name], ...] from the bottom.
const BOARD = { wide: 0.27, high: 0.43, head: 0.085 };
export function liftBoard(zone, deck, stops, at, turn) {
  const { wide, high, head } = BOARD;
  const row = (high - head) / stops.length;
  const list = [...stops].reverse();
  const here = list.findIndex(([id]) => id === deck);
  const made = mounted(zone, wide, high, (pen, w, h) => {
    const [top, step] = [h * (head / high), h * (row / high)];
    pen.fillStyle = PLATE.ground;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = PLATE.ink;
    pen.fillRect(0, 0, w, top);
    stencil(pen, 'LIFT', w / 2, top * 0.54, w * 0.8, top * 0.9, PLATE.ground, PLATE.ink);
    list.forEach(([, name], i) => {
      const y = top + step * i;
      if (i === here) {
        pen.fillStyle = PLATE.rule;
        pen.fillRect(0, y, w, step);
      }
      pen.fillStyle = '#2B363D';
      pen.fillRect(0, y, w, 2);
      const [cx, cy, r] = [w * 0.12, y + step / 2, step * 0.2];
      pen.fillStyle = i === here ? PLATE.ink : PLATE.lit;
      pen.beginPath();
      if (i === here) pen.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
      else {
        const way = i < here ? -1 : 1;
        pen.moveTo(cx - r, cy - way * r * 0.8);
        pen.lineTo(cx + r, cy - way * r * 0.8);
        pen.lineTo(cx, cy + way * r);
      }
      pen.fill();
      stencil(pen, name, w * 0.24, cy + step * 0.04, w * 0.7, step * 0.62, PLATE.ink, i === here ? PLATE.rule : PLATE.ground, 'left');
    });
  }, at, turn, 900);
  list.forEach(([id], i) => {
    if (i !== here) hitBox(made, `roci-lift-${deck}-${id}`, wide, row * 0.94, 0.05, 0, high / 2 - head - row * (i + 0.5), 0.02);
  });
  return made;
}

///////////////
// The lift's car
///////////////

// The car as it is seen from inside, its middle on the floor at the group's origin and its doors
// toward -z. The decks' lifts do not stand over one another, so there is one car, which goes with the owner's feet
// up and down between the stops; it is drawn over all that the trunk passes through. Gives:
//   open(k)       its two leaves, 0 shut to 1 drawn back
//   ride(y)       the trunk's ribs going by its windows, from the height of its floor
//   read(face)    what its readouts, one on each wall, say: { name, way, at, stops }
//   inside(on)    drawn over everything (the eye in it), or as anything else is (seen through a door)
//   cast(color)   the light in it
const CAR = { half: 0.62, deep: 0.64, high: 2.24, head: 1.85 };
const WHITE = new THREE.Color('#FFFFFF');
export const holds = ([x, , z]) => Math.abs(x) < CAR.half && Math.abs(z) < CAR.deep;

function wallFace(windowed) {
  return (pen, w, h) => {
    const shade = pen.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#4A5D69'], [0.25, '#34454F'], [0.75, '#202C34'], [1, '#10171C']]) shade.addColorStop(at, color);
    pen.fillStyle = shade;
    pen.fillRect(0, 0, w, h);
    const panel = (x, y, wide, tall) => {
      const cut = Math.min(wide, tall) * 0.16;
      const round = (d) => {
        pen.beginPath();
        [[x + cut, y + d], [x + wide - cut, y + d], [x + wide - d, y + cut], [x + wide - d, y + tall - cut], [x + wide - cut, y + tall - d], [x + cut, y + tall - d], [x + d, y + tall - cut], [x + d, y + cut]].forEach(([px, py], i) => (i ? pen.lineTo(px, py) : pen.moveTo(px, py)));
        pen.closePath();
      };
      round(0);
      pen.fillStyle = 'rgba(8, 14, 20, 0.55)';
      pen.fill();
      round(w * 0.018);
      pen.strokeStyle = '#7E2732';
      pen.lineWidth = w * 0.012;
      pen.stroke();
    };
    const sides = windowed ? [[0.08, 0.3], [0.62, 0.3]] : [[0.1, 0.8]];
    for (const [x, wide] of sides) {
      panel(w * x, h * 0.16, w * wide, h * 0.42);
      panel(w * x, h * 0.64, w * wide, h * 0.29);
    }
    pen.fillStyle = '#0D1318';
    pen.fillRect(0, 0, w * 0.012, h);
    pen.fillRect(w * 0.988, 0, w * 0.012, h);
    pen.fillRect(0, h * 0.965, w, h * 0.035);
  };
}

// The trunk through a window, a metre of it: a rib, its lamp, and the dark between.
function trunkFace(pen, w, h) {
  pen.fillStyle = '#05090C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C3B45';
  pen.fillRect(0, h * 0.1, w, h * 0.13);
  pen.fillStyle = '#CDEBFA';
  pen.fillRect(0, h * 0.235, w, h * 0.035);
  pen.fillStyle = '#16212A';
  pen.fillRect(0, h * 0.62, w, h * 0.05);
}

function readoutFace({ name = '', way = 0, at = 0, stops = 5 }) {
  return (pen, w, h) => {
    pen.fillStyle = '#04080C';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#1D4652';
    pen.lineWidth = h * 0.03;
    pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
    if (way) {
      const [cx, cy, r] = [w * 0.1, h * 0.5, h * 0.22];
      pen.fillStyle = LAMPS.amber;
      pen.beginPath();
      pen.moveTo(cx - r, cy + way * r * 0.8);
      pen.lineTo(cx + r, cy + way * r * 0.8);
      pen.lineTo(cx, cy - way * r);
      pen.fill();
    }
    stencil(pen, name, w * 0.5, h * 0.53, w * 0.56, h * 0.6, '#CFE9F0', '#04080C');
    for (let i = 0; i < stops; i += 1) {
      pen.fillStyle = i === at ? LAMPS.cyan : '#1D4652';
      pen.fillRect(w * 0.86, h * (0.82 - i * 0.155), w * 0.08, h * 0.09);
    }
  };
}

export function car(parent) {
  const root = new THREE.Group();
  root.name = 'roci-lift-car';
  root.visible = false;
  parent.add(root);
  const { half, deep, high, head } = CAR;
  const all = [];
  // Drawn in layers from the walls in, each over the last, as nothing in it hides behind another.
  const face = (w, h, material, [x, y, z], [rx, ry], layer) => {
    const made = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    made.position.set(x, y, z);
    made.rotation.set(rx, ry, 0);
    made.renderOrder = 900 + layer;
    made.frustumCulled = false;
    root.add(made);
    return made;
  };
  const paint = (map, tinted = true) => {
    const made = basic('#FFFFFF', { fog: false });
    made.map = map;
    made.userData.tinted = tinted;
    all.push(made);
    return made;
  };
  const flat = (color, tinted = true) => {
    const made = basic(color, { fog: false });
    made.userData = { tinted, rest: new THREE.Color(color) };
    all.push(made);
    return made;
  };
  const PI = Math.PI;
  const side = paint(canvasTex(256, 512, wallFace(false)));
  face(deep * 2, high, side, [-half, high / 2, 0], [0, PI / 2], 0);
  face(deep * 2, high, side, [half, high / 2, 0], [0, -PI / 2], 0);
  face(half * 2, high, paint(canvasTex(256, 512, wallFace(true))), [0, high / 2, deep], [0, PI], 0);
  face(half * 2, deep * 2, flat('#151C22'), [0, 0, 0], [-PI / 2, 0], 0);
  face(half * 2, deep * 2, flat('#26323A'), [0, high, 0], [PI / 2, 0], 0);
  face(half * 1.3, deep * 1.1, flat('#CDEBFA'), [0, high - 0.004, 0], [PI / 2, 0], 1);
  face(half * 2, high - head, flat('#34454F'), [0, (high + head) / 2, -deep], [0, 0], 1);

  // Its leaves: each drawn back into its side, the picture on it sliding with it.
  const leaves = [-1, 1].map((s) => {
    const map = canvasTex(256, 512, wallFace(false));
    map.wrapS = THREE.RepeatWrapping;
    return { s, map, leaf: face(half, head, paint(map), [s * half / 2, head / 2, -deep], [0, 0], 1) };
  });
  // The windows on the trunk: one in the back wall, one in each leaf, seen with the leaves shut.
  const passing = canvasTex(32, 256, trunkFace);
  passing.wrapT = THREE.RepeatWrapping;
  passing.repeat.set(1, 1.25);
  const glass = paint(passing, false);
  const shutOnly = [-1, 1].map((s) => face(0.055, 1.25, glass, [s * half / 2, 1.16, 0.006 - deep], [0, 0], 2));
  face(0.1, 1.45, glass, [0, 1.06, deep - 0.006], [0, PI], 2);
  // Grab rails down both sides.
  const rail = flat('#93A4AC');
  for (const s of [-1, 1]) face(deep * 1.7, 0.035, rail, [s * (half - 0.03), 0.98, 0], [0, -s * PI / 2], 2);

  const screen = paint(canvasTex(512, 128, readoutFace({})), false);
  for (const [x, z, turn] of [[0, 0.01 - deep, 0], [0, deep - 0.01, PI], [0.01 - half, 0, PI / 2], [half - 0.01, 0, -PI / 2]]) face(0.72, 0.18, screen, [x, head + 0.11, z], [0, turn], 3);

  let said = '';
  return {
    root,
    open(k) {
      const left = Math.max(1e-3, 1 - k);
      for (const { s, map, leaf } of leaves) {
        leaf.visible = k < 0.999;
        leaf.scale.x = left;
        leaf.position.x = s * half * (1 - left / 2);
        map.repeat.x = s * left;
        map.offset.x = s > 0 ? 0 : left;
      }
      for (const pane of shutOnly) pane.visible = k <= 0;
    },
    ride(y) {
      passing.offset.y = y % 1;
    },
    read(now) {
      const key = `${now.name} ${now.way} ${now.at}`;
      if (key === said) return;
      said = key;
      const { image } = screen.map;
      readoutFace(now)(image.getContext('2d'), image.width, image.height);
      screen.map.needsUpdate = true;
    },
    inside(on) {
      for (const material of all) material.depthFunc = on ? THREE.AlwaysDepth : THREE.LessEqualDepth;
    },
    cast(color) {
      for (const { userData: { tinted, rest }, color: shown } of all) {
        if (tinted) shown.copy(color).multiply(rest ?? WHITE);
      }
    },
  };
}
