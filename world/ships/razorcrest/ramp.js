// The way in, as The Mandalorian shows it (frames 14 to 18, 37): the stern's lower face swings out
// and down about the doorway's sill, its upright flap coming level as a platform at the doorway's
// foot and its raked tread running down from the platform to rest its lip on the deck, two thick
// hydraulic rams lowering it from under the overhang, lamps along its kerbs, steam venting either
// side as it moves, the engines idling down as it opens; the owner walks up its barred tread and
// through the wide doorway into the hold.
//
// This file builds both sides of that doorway. Inside, in the room: the hold's aft bulkhead round
// the opening, a heavy frame round it, the sill with its lamp strips, the white strip lamps over
// the doorway just inside, the opening's cheeks and head out to the shut ramp, the shut ramp's
// inner face as the hold sees it, and the ramp control on the port jamb, which raises and lowers
// the ramp, its lamp amber while the ramp moves, green once it is down and red in orbit, where it
// cannot be used. Outside, on the hull (outside, called from razorcrest.js's build): the ramp on its
// hinge, the rams, the vents and their steam; and it lowers and raises them (doors).
//
// In the room everything is in the room's coordinates (plan.js): the hold's deck at y = 0. Outside
// everything is in the hull's.
import { THREE, basic, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { DECK, STERN, RAMP, RAMS, HOLD, FIT, rampTurn, rampY } from './plan.js';
import { LAMPS, bin, block, cube, mesh, quad, surfaces } from './kit.js';

const AFT = STERN.z;                                // the doorway's plane, and the hold's aft bulkhead
const JAMB = STERN.half;                            // the opening, either side of the middle
const LINTEL = STERN.lintel - DECK;                 // the top of the opening in its plane, in the room
const HEAD = RAMP.top[0] - DECK;                    // the shut tread's top, in the room
const WIDE = 1.18;                                  // half the ramp plate's width, kerbs and all
const KERB = 1.13;                                  // the kerbs' middles
const IDLE = 0.15;                                  // the engines' glow, idling, with the ramp down
const BULK = [[-HOLD.panel, 0], [HOLD.panel, 0], [HOLD.panel, 1.9], [1.05, HOLD.roof], [-1.05, HOLD.roof], [-HOLD.panel, 1.9]];  // the aft bulkhead's outline

const X = [1, 0, 0];
const UP = [0, Math.cos(RAMP.tilt), -Math.sin(RAMP.tilt)];       // the tread's top face, lowered
const DOWN = [0, -Math.sin(RAMP.tilt), -Math.cos(RAMP.tilt)];    // and the way down it
const CRANK = [0, 0, -RAMP.flap];
const along = (d, lift = 0, x = 0) => [x + UP[0] * lift, CRANK[1] + DOWN[1] * d + UP[1] * lift, CRANK[2] + DOWN[2] * d + UP[2] * lift];

///////////////
// The plan
///////////////

export const AREAS = [
  {
    id: 'ramp',
    name: 'The ramp',
    zone: 'hold',
    budget: 4000,
    lights: 0,
    spawn: { at: [0, 0, AFT + 0.3], facing: Math.PI },
    shapes: [
      // The sill, across the doorway on the hold's deck, and past it the ramp's platform, walked
      // only while the ramp is down.
      { kind: 'rect', at: [0, AFT + 0.2], half: [JAMB - 0.3, 0.2], y: 0 },
      { kind: 'rect', at: [0, AFT - 0.225], half: [JAMB - 0.3, 0.225], floor: (x, z) => rampY(z) - DECK, door: true },
    ],
    anchors: {
      door: { at: FIT.door, facing: Math.PI },
    },
  },
];
export const DOORWAYS = [];

///////////////
// The ramp itself, lowered, about its hinge
///////////////

// The ramp as it lies once down, in the hinge's own coordinates (the sill at the origin, aft
// toward -z): the platform's plate and the tread's, barred full width, a kerb down each side with
// its lamps, and the lugs the rams take hold of. Turned up a quarter it is shut.
function rampPieces(into) {
  block(into.plate, [0, -RAMP.thick / 2, -RAMP.flap / 2], [X, [0, 1, 0], [0, 0, 1]], [WIDE, RAMP.thick / 2, RAMP.flap / 2]);
  block(into.plate, along(RAMP.tread / 2, -RAMP.thick / 2), [X, UP, DOWN], [WIDE, RAMP.thick / 2, RAMP.tread / 2]);
  for (const d of [0.2, 0.5]) cube(into.bars, 2 * (KERB - 0.1), 0.035, 0.05, 0, 0.0175, -d, ['-v']);
  for (let i = 0; i < 8; i += 1) block(into.bars, along(0.16 + i * 0.28, 0.0175), [X, UP, DOWN], [KERB - 0.1, 0.0175, 0.025], ['-v']);
  for (const side of [-1, 1]) {
    cube(into.kerb, 0.1, 0.12, RAMP.flap, side * KERB, 0.06, -RAMP.flap / 2, ['-v']);
    block(into.kerb, along(RAMP.tread / 2, 0.06, side * KERB), [X, UP, DOWN], [0.05, 0.06, RAMP.tread / 2], ['-v']);
    for (const d of [0.25, 0.7]) cube(into.lamp, 0.04, 0.02, 0.14, side * KERB, 0.125, -d);
    for (let k = 0; k < 5; k += 1) block(into.lamp, along(0.2 + k * 0.46, 0.125, side * KERB), [X, UP, DOWN], [0.02, 0.01, 0.07]);
    block(into.kerb, along(RAMS.up, -RAMP.thick - 0.07, side * RAMS.across), [X, UP, DOWN], [0.06, 0.07, 0.08]);
  }
}

///////////////
// Inside
///////////////

// The aft bulkhead round the doorway, facing forward into the hold: either side of the opening,
// the band over its lintel, and the bulkhead's chamfered corners under the roof.
function bulkhead(into) {
  const face = AFT + 0.005;
  const at = (x, y) => [x, y, face];
  const half = (y) => (y <= 1.9 ? HOLD.panel : HOLD.panel - (HOLD.panel - 1.05) * (y - 1.9) / (HOLD.roof - 1.9));
  for (const side of [-1, 1]) {
    quad(into.olive, [at(side * JAMB, 0), at(side * HOLD.panel, 0), at(side * HOLD.panel, 1.9), at(side * JAMB, 1.9)], [0, 0, 1]);
    quad(into.olive, [at(side * JAMB, 1.9), at(side * HOLD.panel, 1.9), at(side * half(LINTEL), LINTEL), at(side * JAMB, LINTEL)], [0, 0, 1]);
  }
  quad(into.olive, [at(-half(LINTEL), LINTEL), at(half(LINTEL), LINTEL), at(1.05, HOLD.roof), at(-1.05, HOLD.roof)], [0, 0, 1]);
  // A heavy frame round the opening, standing into the hold, and the bulkhead's own frame along
  // its edge against the hold's walls and roof.
  const opening = [[-JAMB, 0], [JAMB, 0], [JAMB, LINTEL], [-JAMB, LINTEL]];
  const band = (outline, thick, depth, z) => {
    const n = outline.length;
    for (let i = 0; i < n; i += 1) {
      const [a, b] = [outline[i], outline[(i + 1) % n]];
      if (a[1] <= 0 && b[1] <= 0) continue;
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long, 0];
      const out = [u[1], -u[0], 0];
      block(into.frame, [(a[0] + b[0]) / 2 + out[0] * thick / 2, (a[1] + b[1]) / 2 + out[1] * thick / 2, z], [u, out, [0, 0, 1]], [long / 2 + thick * 0.45, thick / 2, depth / 2], ['-w']);
    }
  };
  band(opening, 0.14, 0.2, AFT + 0.1);
  band(BULK.map(([x, y]) => [x * 0.94, y * 0.97]), -0.1, 0.12, AFT + 0.06);
  // Ribs up the bulkhead either side, and a plate between them.
  for (const side of [-1, 1]) {
    cube(into.frame, 0.07, 1.8, 0.06, side * 1.42, 0.9, AFT + 0.035, ['-w']);
    cube(into.louvre, 0.16, 1.1, 0.012, side * 1.29, 0.75, AFT + 0.012, ['-w']);
  }
  // The opening's cheeks, its thickness through the bulkhead.
  for (const side of [-1, 1]) quad(into.olive, [[side * JAMB, 0, AFT], [side * JAMB, 0, AFT + 0.2], [side * JAMB, LINTEL, AFT + 0.2], [side * JAMB, LINTEL, AFT]], [-side, 0, 0]);
  quad(into.olive, [[-JAMB, LINTEL, AFT], [JAMB, LINTEL, AFT], [JAMB, LINTEL, AFT + 0.2], [-JAMB, LINTEL, AFT + 0.2]], [0, -1, 0]);
}

// The sill across the doorway: dark plate just proud of the deck, a lamp strip along each edge
// running aft out of the hold as the source shows them at night (frame 37), and the white strip
// lamps on the ceiling just inside, angled in a row (frame 16).
function sill(into) {
  cube(into.frame, 2 * JAMB, 0.016, 0.3, 0, 0.008, AFT + 0.15, ['-v']);
  for (const side of [-1, 1]) cube(into.strip, 0.035, 0.012, 0.3, side * (JAMB - 0.16), 0.022, AFT + 0.15, ['-v']);
  cube(into.strip, 2 * JAMB - 0.4, 0.012, 0.03, 0, 0.022, AFT + 0.29, ['-v']);
  for (const x of [-0.62, 0, 0.62]) {
    block(into.frame, [x, HOLD.roof - 0.03, AFT + 0.48], [X, [0, 1, 0], [0, 0, 1]], [0.24, 0.03, 0.07], ['+v']);
    block(into.strip, [x, HOLD.roof - 0.062, AFT + 0.48], [X, [0, 1, 0], [0, 0, 1]], [0.2, 0.004, 0.04], ['+v']);
  }
}

// Past the sill, between the doorway's plane and the shut ramp: the opening's cheeks and its head,
// seen from the hold while the ramp is up and as it opens.
function cheeks(into) {
  const tz = RAMP.top[1];
  for (const side of [-1, 1]) {
    const x = side * JAMB;
    quad(into.olive, [[x, RAMP.flap, AFT], [x, HEAD, tz], [x, LINTEL, AFT], [x, LINTEL, AFT]], [-side, 0, 0]);
    quad(into.olive, [[x, 0, AFT], [x, 0, AFT - 0.02], [x, RAMP.flap, AFT - 0.02], [x, RAMP.flap, AFT]], [-side, 0, 0]);
  }
  quad(into.olive, [[-JAMB, LINTEL, AFT], [JAMB, LINTEL, AFT], [JAMB, HEAD, tz], [-JAMB, HEAD, tz]], [0, -1, 0]);
}

// The ramp's inner face while it is up, as the hold sees it past the sill. As soon as it opens, the
// doorway shows the hull's own ramp (interior.hullInView) and this is hidden.
function shutRamp(zone, shared) {
  const hinged = new THREE.Group();
  hinged.position.set(0, 0, AFT);
  hinged.rotation.x = RAMP.shut;
  zone.add(hinged);
  const into = { plate: bin(), bars: bin(), kerb: bin(), lamp: bin() };
  rampPieces(into);
  const looks = { plate: shared.deck, bars: shared.frame, kerb: shared.rib, lamp: shared.whiteStrip };
  for (const [name, heap] of Object.entries(into)) mesh(hinged, heap, looks[name], `razorcrest-ramp-shut-${name}`);
  return hinged;
}

export function build({ zones }) {
  const zone = zones.hold;
  const shared = surfaces();
  const looks = { olive: shared.olive, frame: shared.frame, louvre: shared.louvre, strip: shared.whiteStrip };
  const bins = Object.fromEntries(Object.keys(looks).map((name) => [name, bin()]));
  bulkhead(bins);
  sill(bins);
  cheeks(bins);
  for (const [name, into] of Object.entries(bins)) mesh(zone, into, looks[name], `razorcrest-stern-${name}`);

  // The ramp control: a box on the bulkhead to port of the doorway, with a lit button.
  const control = new THREE.Group();
  control.name = 'razorcrest-ramp-control';
  const [cx, cy, cz] = FIT.rampControl;
  control.position.set(cx, cy, cz);
  zone.add(control);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.1), shared.slabBox);
  control.add(body);
  const lamp = new THREE.MeshBasicMaterial({ color: '#FFB23A', toneMapped: false });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.02), lamp);
  pad.position.set(0, 0.07, 0.055);
  control.add(pad);
  for (const y of [-0.06, -0.12]) {
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.012), shared.whiteStrip);
    key.position.set(0, y, 0.052);
    control.add(key);
  }
  const shut = shutRamp(zone, shared);
  return { pad, lamp, shut };
}

///////////////
// Controls, and every frame aboard
///////////////

export const controls = [
  {
    id: 'ramp-control',
    part: 'razorcrest-ramp-control',
    kind: 'button',
    act: 'doors',
    label: 'Ramp control: raise or lower the ramp',
    seconds: 0.5,
    move: (p, own) => {
      if (own?.pad) own.pad.position.z = 0.055 - 0.012 * Math.sin(Math.PI * p);
    },
  },
];

const AMBER = new THREE.Color('#FFB23A');
const GREEN = new THREE.Color('#5BFF8E');
const RED = new THREE.Color('#FF3A24');
const DARK = new THREE.Color('#3A2A10');

// The control's lamp: amber, blinking, while the ramp moves; green once it is down; amber and
// steady while it is up; red in orbit, where the ramp cannot be used.
export function idle(t, own, drive = {}) {
  if (!own?.lamp) return;
  const ajar = drive.ajar ?? 0;
  own.shut.visible = ajar < 0.02;
  let colour = AMBER;
  if (drive.outside === 'orbit') colour = RED;
  else if (ajar >= 0.99) colour = GREEN;
  else if (ajar > 0.01) colour = Math.floor(t * 4) % 2 ? AMBER : DARK;
  own.lamp.color.copy(colour);
}

///////////////
// Outside: the ramp on the hull, its rams and its vents
///////////////

// How bright the engines idle with the ramp `ajar` open: full while it is up, down to IDLE once it
// is down.
export const idling = (ajar) => 1 - (1 - IDLE) * Math.min(1, Math.max(0, ajar));

// A puff of steam: soft white, see-through, fading to nothing at its edge.
let puff = null;
function steamTexture() {
  puff ??= canvasTex(64, 64, (pen, w, h) => {
    const cloud = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    cloud.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    cloud.addColorStop(0.5, 'rgba(255, 255, 255, 0.35)');
    cloud.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = cloud;
    pen.fillRect(0, 0, w, h);
  });
  return puff;
}

// The ramp on its hinge along the sill, in the hull's metal, shut; the two rams from their mounts
// under the overhang to the lugs on its kerbs; a vent low on the stern face either side of the
// doorway, with the steam it lets off while the ramp moves. `m` is the hull's materials. Returns
// what doors() moves.
export function outside(g, m) {
  const ramp = hinge(g, 0, STERN.y, STERN.z);
  ramp.name = 'razorcrest-stern-ramp';
  const into = { plate: bin(), bars: bin(), kerb: bin(), lamp: bin(), seam: bin() };
  rampPieces(into);
  // The underside, the stern's face while shut: seams across it.
  for (const d of [0.75, 1.5]) block(into.seam, along(d, -RAMP.thick - 0.006), [X, UP, DOWN], [WIDE - 0.08, 0.006, 0.02], ['+v']);
  cube(into.seam, 2 * WIDE - 0.16, 0.012, 0.04, 0, -RAMP.thick - 0.006, -0.4, ['+v']);
  const tread = new THREE.MeshStandardMaterial({ color: '#3E3F3D', roughness: 0.8, metalness: 0.45 });
  const looks = { plate: m.hull, bars: tread, kerb: m.plate, lamp: basic('#FFEBC4', { fog: false }), seam: m.dark };
  for (const [name, heap] of Object.entries(into)) {
    const made = mesh(ramp, heap, looks[name], `razorcrest-stern-ramp-${name}`);
    if (made && name === 'plate') made.castShadow = made.receiveShadow = true;
  }
  ramp.rotation.x = RAMP.shut;

  // The rams: a bracket low on each jamb, a short thick sleeve from it and a bright rod out of
  // that down to the lug.
  const steel = new THREE.MeshStandardMaterial({ color: '#B9BCBE', roughness: 0.25, metalness: 0.9 });
  const rams = [];
  for (const side of [-1, 1]) {
    const top = new THREE.Vector3(side * RAMS.across, RAMS.mount[0], RAMS.mount[1]);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.36, 0.26), m.dark);
    bracket.position.set(top.x + side * 0.05, top.y + 0.08, top.z + 0.08);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 10, 1, true), steel);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, RAMS.sleeve, 12), m.dark);
    g.add(bracket, rod, sleeve);
    rams.push({ side, top, rod, sleeve });
  }

  // The vents, and their steam.
  const steam = [];
  const cloud = steamTexture();
  for (const side of [-1, 1]) {
    const x = side * (STERN.half + 0.32);
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 0.05), m.dark);
    vent.position.set(x, 1.75, STERN.z - 0.02);
    g.add(vent);
    for (let i = 0; i < 4; i += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.025, 0.02), m.plate);
      slat.position.set(x, 1.64 + i * 0.075, STERN.z - 0.05);
      g.add(slat);
    }
    for (let k = 0; k < 3; k += 1) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloud, color: '#DADFE2', transparent: true, depthWrite: false, opacity: 0 }));
      sprite.position.set(x + side * 0.12 * k, 1.85 + 0.45 * k, STERN.z - 0.25 - 0.2 * k);
      sprite.scale.setScalar(0.6 + 0.45 * k);
      sprite.userData.rise = k;
      g.add(sprite);
      steam.push(sprite);
    }
  }
  const stern = { ramp, rams, steam };
  fit(stern, 0);
  return { stern };
}

// Where a ram takes hold of the ramp's kerb with the ramp turned `turn`, in the hull.
function lug(side, turn) {
  const [, y, z] = along(RAMS.up, -RAMP.thick - 0.07);
  const local = new THREE.Vector3(side * RAMS.across, y, z).applyAxisAngle(new THREE.Vector3(1, 0, 0), turn);
  return local.add(new THREE.Vector3(0, STERN.y, STERN.z));
}

// Set the ramp, its rams and the steam `ajar` open.
function fit(stern, ajar) {
  const turn = rampTurn(ajar);
  stern.ramp.rotation.x = turn;
  for (const ram of stern.rams) {
    const foot = lug(ram.side, turn);
    const way = foot.clone().sub(ram.top);
    const length = way.length();
    way.normalize();
    ram.rod.position.copy(ram.top).addScaledVector(way, length / 2);
    ram.rod.scale.set(1, length, 1);
    ram.rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
    ram.sleeve.position.copy(ram.top).addScaledVector(way, Math.min(RAMS.sleeve, length) / 2);
    ram.sleeve.quaternion.copy(ram.rod.quaternion);
  }
  const moving = Math.sin(Math.PI * Math.min(1, Math.max(0, ajar)));
  for (const sprite of stern.steam) sprite.material.opacity = 0.42 * moving * (1 - 0.22 * sprite.userData.rise);
}

// The ramp on the hull, lowered as the doors open: it swings out and down about the sill from the
// stern's face, the rams following it and steam venting while it moves.
export function doors(ajar, parts) {
  if (parts?.stern) fit(parts.stern, ajar);
}

// Nothing is hung round the hull while boarding: the ramp and its rams are the hull's own
// (outside), so they are seen from the hold through the doorway too.
export function cockpit() {
  return {};
}
