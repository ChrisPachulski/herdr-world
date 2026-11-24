// Duck Dodgers' ship's console ring (stock.js, rooms): the long blue console that runs round the
// bridge's front arc under the wraparound window, its teal desk crowded with the series' props, and
// the two wings in the arched window bays at either end of it (14 to 19, 21 to 23, 25, 27 to 32,
// 41 to 44). The bridge's floor, window, chair and stands are cockpit.js's.
//
// Along the desk, from the middle outward, as the frames show them: under the viewscreen the round
// dial with its needle and bar meter between the two orange domes with a cross (25); the two
// T-handled levers either side of them (23, 32); the green ribbed glass domes on their dark bases,
// each with a ring of red or orange lights (23, 28, 32, 44); on the port side the red button, the
// strip screen and three pink lights before the big green grid screen with its two black joysticks
// (29), the radar dome lit by its yellow starburst (30) and the radar screen with its sweep and
// magenta triangle (31); on the starboard side the rectangular red lamps and the two small T-handle
// posts (44), the round green crosshair screens (21, 27) and the rows of lights and tabs (27).
// The front face carries a row of magenta round buttons (42). Each wing is a shelf on a pedestal
// with a green dome, a red-orange round button and small lights (17, 18, 19, 41).
//
// The take-off lever is the owner's lever: pulling it spins every dial and needle on the console


// Lights blink and the radar sweeps by the time alone.
import { THREE, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { BRIDGE, CONTROL } from './plan.js';
import { PAL, HAND, TAU, cel, lit, mats, smooth, clamp, hash, polar, consoleAt } from './kit.js';

export const AREAS = [];
export const DOORWAYS = [];

///////////////
// Measurements
///////////////

const { r0: R0, r1: R1, arc: ARC, top: TOP } = BRIDGE.console;
const DEEP = R1 - R0;                     // the desk from its front edge to the window
const FACE = 0.46;                        // where the front face gives way to the kick
const KICK = R0 + 0.15;                   // the dark kick's face, set back under the desk
const REST = -0.32;                       // a T-lever's lean away from the room at rest
const PULL = 0.95;                        // how far a pull brings it toward the room
const TURNS = 3;                          // the turns every dial makes on a take-off pull
// The wings in the window bays: the bearing of each bay's middle, the shelf's front edge from the
// room's middle, its width and its depth (17, 18, 41).
const WING = { at: (BRIDGE.bays.from + BRIDGE.bays.to) / 2, r: R0 + 0.12, wide: 1.25, deep: 0.72 };

///////////////
// Placing
///////////////

const I = new THREE.Matrix4();
// The frame of a place on the console at a bearing: its origin on the front edge at the desk's
// height (consoleAt), or at another radius and height, +z toward the room's middle, +x to the
// right as seen from there, +y up.
function frame(bearing, r = R0, y = TOP) {
  const [x, , z] = r === R0 ? consoleAt(bearing, y) : polar(bearing, r, y);
  return new THREE.Matrix4().makeRotationY(bearing + Math.PI).setPosition(x, y, z);
}
// A frame moved along another by x, y, z and turned by rx, ry, rz.
function at(base, x, y, z, rx = 0, ry = 0, rz = 0) {
  const local = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
  return base.clone().multiply(local);
}
// A group set at a frame, for a thing that moves or is pointed at; `inner` is the group inside it
// that moves, so the frame's own turn is kept.
function holder(parent, matrix, name = '') {
  const group = new THREE.Group();
  matrix.decompose(group.position, group.quaternion, group.scale);
  group.name = name;
  parent.add(group);
  const inner = new THREE.Group();
  group.add(inner);
  group.userData.inner = inner;
  return group;
}
// An undrawn box round a thing pointed at, so a click near it counts.
function target(group, w, h, d, y = h / 2) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats().hidden);
  mesh.position.y = y;
  group.add(mesh);
}

// Every still piece of one material drawn as one mesh: pieces are added with the frame they stand
// in, and put together once the console is built.
function batch() {
  const lists = new Map();
  return {
    add(geometry, material, matrix = I) {
      const piece = geometry.index ? geometry.toNonIndexed() : geometry;
      if (piece !== geometry) geometry.dispose();
      piece.deleteAttribute('uv');
      piece.applyMatrix4(matrix);
      if (!lists.has(material)) lists.set(material, []);
      lists.get(material).push(piece);
    },
    into(parent, name) {
      for (const [material, pieces] of lists) {
        let count = 0;
        for (const piece of pieces) count += piece.attributes.position.count;
        const position = new Float32Array(count * 3);
        const normal = new Float32Array(count * 3);
        let from = 0;
        for (const piece of pieces) {
          position.set(piece.attributes.position.array, from * 3);
          normal.set(piece.attributes.normal.array, from * 3);
          from += piece.attributes.position.count;
          piece.dispose();
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        parent.add(mesh);
      }
      lists.clear();
    },
  };
}

///////////////
// Shapes
///////////////

// A bevelled block `w` wide, `h` high and `d` deep standing on y = 0, its sides sloping in to
// `top` of its foot, as the series draws the raised plates on the desk.
function slab(w, h, d, top = 0.86) {
  return new THREE.CylinderGeometry(Math.SQRT1_2 * top, Math.SQRT1_2, h, 4, 1).rotateY(Math.PI / 4).scale(w, 1, d).translate(0, h / 2, 0);
}
// A dome of radius r on y = 0, squashed to `flat` of its radius high.
const hemi = (r, flat, around = 20, rows = 6) => new THREE.SphereGeometry(r, around, rows, 0, TAU, 0, Math.PI / 2).scale(1, flat, 1);
// A small round lamp facing +z.
const lampShape = (r) => hemi(r, 0.6, 8, 2).rotateX(Math.PI / 2);
// A small round lamp facing up.
const knob = (r) => hemi(r, 0.6, 8, 2);
// A flat picture `w` by `h` facing +z.
const plane = (w, h) => new THREE.PlaneGeometry(w, h);

///////////////
// Pictures on the screens
///////////////

// The round dial with its bar meter (25): a pale face ringed in ink with its ticks and a pink trace,
// and the meter's frame beside it. The needle and the meter's lit bar are drawn over it.
function drawDial(pen, w, h) {
  pen.fillStyle = PAL.screenFrame;
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w * 0.36, h * 0.5, h * 0.42];
  pen.fillStyle = PAL.limeLit;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = PAL.ink;
  pen.lineWidth = Math.max(2, h * 0.025);
  pen.stroke();
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * r * 0.8, cy - Math.cos(a) * r * 0.8);
    pen.lineTo(cx + Math.sin(a) * r * 0.94, cy - Math.cos(a) * r * 0.94);
    pen.stroke();
  }
  pen.strokeStyle = PAL.magenta;
  pen.lineWidth = Math.max(1.5, h * 0.015);
  pen.beginPath();
  for (let i = 0; i <= 24; i += 1) {
    const a = (i / 24) * TAU;
    const rr = r * (0.45 + 0.18 * hash((i % 24) + 3));
    if (i === 0) pen.moveTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr);
    else pen.lineTo(cx + Math.sin(a) * rr, cy - Math.cos(a) * rr);
  }
  pen.stroke();
  pen.strokeStyle = PAL.screenGreen;
  pen.lineWidth = Math.max(2, h * 0.02);
  pen.strokeRect(w * 0.78, h * 0.1, w * 0.14, h * 0.8);
  pen.fillStyle = PAL.screenGreen;
  for (let i = 0; i < 6; i += 1) pen.fillRect(w * 0.8, h * (0.14 + i * 0.12), w * 0.04 + w * 0.06 * hash(i + 9), h * 0.05);
}

// The round crosshair screen (21, 27): lime glass with a darker cross and ring.
function drawCross(pen, w, h) {
  pen.fillStyle = PAL.screenGreen;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.coreColumn;
  pen.lineWidth = w * 0.035;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.06);
  pen.lineTo(w * 0.5, h * 0.94);
  pen.moveTo(w * 0.06, h * 0.5);
  pen.lineTo(w * 0.94, h * 0.5);
  pen.stroke();
  pen.lineWidth = w * 0.02;
  pen.beginPath();
  pen.arc(w * 0.5, h * 0.5, w * 0.27, 0, TAU);
  pen.stroke();
  pen.fillStyle = PAL.limeLit;
  pen.beginPath();
  pen.arc(w * 0.66, h * 0.32, w * 0.05, 0, TAU);
  pen.fill();
}

// A green strip screen (25, 29, 33, 44): lime bars of a level meter on darker green.
function drawStrip(pen, w, h) {
  pen.fillStyle = PAL.coreColumn;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = PAL.screenGreen;
  const rows = 3;
  for (let j = 0; j < rows; j += 1) {
    const y = h * (0.12 + (j * 0.78) / rows);
    const cells = 4 + Math.floor(hash(j + 21) * 5);
    for (let i = 0; i < cells; i += 1) pen.fillRect(w * (0.05 + i * 0.1), y, w * 0.08, (h * 0.6) / rows);
  }
}

// The big grid screen (29): lime glass divided by thin yellow lines, a dark edge round it.
function drawGrid(pen, w, h) {
  pen.fillStyle = PAL.lime;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = PAL.yellow;
  pen.lineWidth = Math.max(2, h * 0.018);
  for (let i = 1; i < 4; i += 1) {
    pen.beginPath();
    pen.moveTo((w * i) / 4, 0);
    pen.lineTo((w * i) / 4, h);
    pen.stroke();
  }
  for (let j = 1; j < 3; j += 1) {
    pen.beginPath();
    pen.moveTo(0, (h * j) / 3);
    pen.lineTo(w, (h * j) / 3);
    pen.stroke();
  }
  pen.strokeStyle = PAL.coreColumn;
  pen.lineWidth = h * 0.06;
  pen.strokeRect(0, 0, w, h);
}

// The radar screen (31): glowing green, the target rings and spokes in yellow, circuit lines out to
// cyan pads, a broad lime band through it either side. The sweep turns over it.
function drawRadar(pen, w, h) {
  pen.fillStyle = PAL.screenGreen;
  pen.fillRect(0, 0, w, h);
  const [cx, cy, r] = [w * 0.5, h * 0.52, h * 0.4];
  pen.fillStyle = PAL.limeLit;
  pen.fillRect(0, cy - h * 0.035, w, h * 0.07);
  pen.fillStyle = PAL.screenGreen;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, TAU);
  pen.fill();
  pen.strokeStyle = PAL.yellow;
  pen.lineWidth = Math.max(1.5, h * 0.012);
  for (const k of [1, 0.82, 0.68, 0.54]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU + 0.2;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    pen.stroke();
  }
  pen.fillStyle = PAL.beam;
  for (const [x, y, s] of [[0.14, 0.2, 0.05], [0.86, 0.26, 0.05], [0.18, 0.84, 0.03], [0.8, 0.86, 0.03]]) {
    pen.beginPath();
    pen.moveTo(x < 0.5 ? cx - r * 0.7 : cx + r * 0.7, y < 0.5 ? cy - r * 0.7 : cy + r * 0.7);
    pen.lineTo(w * x, h * y);
    pen.stroke();
    pen.beginPath();
    pen.arc(w * x, h * y, h * s, 0, TAU);
    pen.fill();
    pen.stroke();
  }
}

// A screen's material: the picture drawn once on a canvas, giving its own light.
function picture(draw, w, h, { ppm = 600, side = THREE.FrontSide } = {}) {
  const map = canvasTex(Math.max(8, Math.round(w * ppm)), Math.max(8, Math.round(h * ppm)), draw);
  return new THREE.MeshBasicMaterial({ map, side, fog: false, toneMapped: false });
}

///////////////
// The materials
///////////////

// The console's materials, made once a build, and the lamps by colour and phase: phase 0 burns
// steady, 1 and 2 blink out of step.
function paints() {
  const dim = new THREE.Color(PAL.consoleDark);
  const lamps = new Map();
  const M = {
    face: cel(PAL.console, { side: THREE.BackSide }),        // the front face, seen from the room
    body: cel(PAL.console),                                  // the ends, the wings' shelves
    bevel: cel(PAL.frameLit),                                // the raised plates' sloping sides
    plate: cel(PAL.console),                                 // their tops
    desk: cel(PAL.consoleTop),                               // the teal desk
    rim: cel(PAL.frameLit, { side: THREE.BackSide }),        // the lit edge along the desk's front
    kickIn: cel(PAL.consoleDark, { side: THREE.BackSide }),  // the kick, seen from the room
    kick: cel(PAL.consoleDark),
    leg: cel(PAL.wallDeep),                                  // the legs standing in the kick (29)
    dark: cel(PAL.screenFrame),                              // the domes' bases, bezels and blocks
    line: lit(PAL.ink),                                      // seams and slots
    dome: cel(PAL.lime, { emissive: PAL.coreColumn }),       // the green ribbed glass domes
    rib: cel(PAL.cone),                                      // their ribs
    // The radar dome's clear glass.
    glass: cel(PAL.lime, { emissive: PAL.coreColumn, opacity: 0.5 }),
    orange: cel(PAL.orange, { emissive: PAL.amberDeep }),    // the cross domes and the wings' round buttons
    red: cel(PAL.red, { emissive: PAL.amberDeep }),          // the red button's cap  
    teal: cel(PAL.teal),                                     // the grille box (30), the domes' collars
    metal: cel(PAL.tube),                                    // lever shafts and rods             
    black: cel(PAL.ink),                                     // joysticks, knobs, T-handles
    cylinder: cel(PAL.cone),                                 // the bank of cylinders (21, 22)
    burst: lit(PAL.yellow),                                  // the radar's starburst
    sweep: lit(PAL.limeLit, { side: THREE.DoubleSide }),     // the radar's sweep
    bar: lit(PAL.screenGreen),                               // the dial's meter bar
    square: lit(PAL.portbayLight),                           // the blue square on the radar dome's base (30)
    lamp(color, phase = 0) {
      const key = `${color}|${phase}`;
      if (!lamps.has(key)) {
        const material = lit(color);
        lamps.set(key, { material, on: new THREE.Color(color), off: new THREE.Color(color).lerp(dim, 0.72), phase, seed: hash(lamps.size + 1) });
      }
      return lamps.get(key).material;
    },
  };
  return { M, lamps };
}

///////////////
// The props
///////////////

// A raised plate on the desk at a bearing (the series' bevelled panels): `w` wide, `d` deep, `h`
// high, its front edge `front` behind the desk's. Returns the frame on its top, at its middle.
function plate(k, bearing, w, d, { h = 0.045, front = 0.05 } = {}) {
  const base = at(frame(bearing), 0, 0, -front - d / 2);
  k.B.add(slab(w, h, d), k.M.bevel, base);
  k.B.add(new THREE.BoxGeometry(w * 0.86 - 0.012, 0.004, d * 0.86 - 0.012).translate(0, h + 0.002, 0), k.M.plate, base);
  return at(base, 0, h + 0.004, 0);
}

// A row of n lamps across a frame from x0 to x1 at y and z, facing +z, or facing up with `up`.
// `phase` 'each' gives them phases 1 to `steps` in turn.
function lamps(k, base, n, x0, x1, y, z, color, { r = 0.016, up = false, phase = 0, steps = 1 } = {}) {
  for (let i = 0; i < n; i += 1) {
    const x = n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1);
    k.B.add(up ? knob(r) : lampShape(r), k.M.lamp(color, phase === 'each' ? (i % steps) + 1 : phase), at(base, x, y, z));
  }
}

// A dark strip along a plate's front edge, for a row of lamps to sit in (23).
function strip(k, base, w, z) {
  k.B.add(new THREE.BoxGeometry(w, 0.035, 0.012).translate(0, -0.02, 0), k.M.dark, at(base, 0, 0, z));
}

// A green ribbed glass dome on its dark round base with a ring of lamps on the base's front (23,
// 28, 32, 44); a marker at its middle says where it is and whether it stands on a wing.
function greenDome(k, base, r, n, color, wing = false) {
  const { B, M } = k;
  B.add(new THREE.CylinderGeometry(r * 1.2, r * 1.36, 0.07, 22, 1).translate(0, 0.035, 0), M.dark, base);
  B.add(new THREE.CylinderGeometry(r * 1.03, r * 1.1, 0.022, 22, 1, true).translate(0, 0.081, 0), M.teal, base);
  B.add(hemi(r, 0.55), M.dome, at(base, 0, 0.07, 0));
  for (const x of [-0.45, 0, 0.45]) {
    const rr = r * Math.sqrt(1 - x * x) * 1.01;
    B.add(new THREE.TorusGeometry(rr, r * 0.05, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 0.55, 1), M.rib, at(base, x * r, 0.07, 0));
  }
  for (let i = 0; i < n; i += 1) {
    const a = n === 1 ? 0 : -1.05 + (2.1 * i) / (n - 1);
    B.add(lampShape(Math.max(0.014, r * 0.08)), M.lamp(color, (i % 2) + 1), at(base, r * 1.29 * Math.sin(a), 0.036, r * 1.29 * Math.cos(a), 0, a));
  }
  const mark = new THREE.Object3D();
  mark.name = 'dodgers-dome';
  mark.userData.wing = wing;
  at(base, 0, 0.07, 0).decompose(mark.position, mark.quaternion, mark.scale);
  k.zone.add(mark);
}

// An orange round dome with a cross over it, on a dark base, leaning toward the room (25).
function crossDome(k, base, r) {
  const { B, M } = k;
  const lean = at(base, 0, 0, 0, 0.32);
  B.add(new THREE.CylinderGeometry(r * 1.12, r * 1.24, 0.05, 20, 1).translate(0, 0.025, 0), M.dark, lean);
  B.add(hemi(r, 0.62), M.orange, at(lean, 0, 0.05, 0));
  for (const a of [Math.PI / 4, -Math.PI / 4]) B.add(new THREE.TorusGeometry(r * 1.01, r * 0.05, 3, 14, Math.PI).scale(1, 0.62, 1).rotateY(a), M.line, at(lean, 0, 0.05, 0));
}

// A T-handled lever on its slotted block (23, 32), named for the control that works it. Its handle
// leans away at rest and comes toward the room when pulled.
function tLever(k, base, name, size = 1) {
  const { B, M } = k;
  B.add(slab(0.15, 0.05, 0.26, 0.8), M.dark, base);
  B.add(new THREE.BoxGeometry(0.026, 0.004, 0.19), M.line, at(base, 0, 0.051, 0));
  const lever = holder(k.zone, at(base, 0, 0.05, 0), `dodgers-lever-${name}`);
  const S = batch();
  const long = 0.3 * size;
  const bar = 0.22 * size;
  S.add(new THREE.CylinderGeometry(0.013, 0.018, long, 8, 1, true).translate(0, long / 2, 0), M.metal);
  S.add(new THREE.CylinderGeometry(0.03, 0.034, 0.03, 10).translate(0, 0.015, 0), M.black);
  S.add(new THREE.CylinderGeometry(0.02, 0.02, bar, 10).rotateZ(Math.PI / 2).translate(0, long, 0), M.black);
  for (const s of [-1, 1]) S.add(new THREE.SphereGeometry(0.026, 10, 6), M.black, at(I, (s * bar) / 2, long, 0));
  S.into(lever.userData.inner, `dodgers-lever-${name}-handle`);
  lever.userData.inner.rotation.x = REST;
  target(lever, bar + 0.1, long + 0.12, 0.22);
  return lever;
}

// The round dial with its needle and bar meter, on a raised box leaning back under the viewscreen
// (25). Its needle goes on the list of dials, its bar on the meters.
function centreDial(k, base) {
  const { B, M } = k;
  const box = at(base, 0, 0.14, -0.16, -0.38);
  B.add(new THREE.BoxGeometry(0.4, 0.26, 0.16), M.bevel, box);
  B.add(new THREE.BoxGeometry(0.42, 0.03, 0.18).translate(0, 0.14, 0), M.dark, box);
  const [fw, fh] = [0.34, 0.2];
  const face = at(box, 0, 0, 0.081);
  const sheet = new THREE.Mesh(plane(fw, fh), picture(drawDial, fw, fh));
  face.decompose(sheet.position, sheet.quaternion, sheet.scale);
  sheet.name = 'dodgers-dial-face';
  k.zone.add(sheet);
  // The needle, about the dial's middle.
  const hub = holder(k.zone, at(face, -fw / 2 + fw * 0.36, 0, 0.004), 'dodgers-dial-needle');
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.007, fh * 0.36, 0.003).translate(0, fh * 0.18, 0), M.line);
  hub.userData.inner.add(needle, new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), M.line));
  hub.userData.inner.userData = { rest: (t) => 0.6 + 0.35 * Math.sin(t * 0.7), way: 1 };
  k.parts.dials.push(hub.userData.inner);
  // The bar of the meter, which rises and falls.
  const meter = holder(k.zone, at(face, fw * 0.35, -fh * 0.38, 0.003));
  meter.userData.inner.add(new THREE.Mesh(plane(0.03, fh * 0.76).translate(0, fh * 0.38, 0), M.bar));
  meter.userData.inner.userData.at = 0;
  k.parts.meters.push(meter.userData.inner);
}

// A green strip screen lying on the desk, or on a raised box leaning toward the room with `box`.
function stripScreen(k, base, w, h, { box = false } = {}) {
  const { B, M } = k;
  let face = at(base, 0, 0.006, 0, -Math.PI / 2 + 0.25);
  if (box) {
    B.add(slab(w + 0.08, 0.14, h + 0.12, 0.9), M.dark, base);
    B.add(new THREE.BoxGeometry(w + 0.1, 0.03, 0.05).translate(0, 0.155, -(h + 0.12) / 2 + 0.03), M.bevel, base);
    face = at(base, 0, 0.142, 0, -Math.PI / 2 + 0.45);
  } else B.add(new THREE.BoxGeometry(w + 0.04, 0.012, h + 0.04).translate(0, 0.006, 0), M.dark, base);
  const sheet = new THREE.Mesh(plane(w, h), k.screens.strip);
  face.decompose(sheet.position, sheet.quaternion, sheet.scale);
  k.zone.add(sheet);
}

// A round green crosshair screen in its dark ring, sloping toward the room (21, 27). It turns with
// the dials when the take-off lever is pulled.
function crossScreen(k, base, r) {
  const face = at(base, 0, 0.03, 0, -Math.PI / 2 + 0.55);
  k.B.add(new THREE.CylinderGeometry(r * 1.25, r * 1.32, 0.04, 22).rotateX(Math.PI / 2).translate(0, 0, -0.021), k.M.dark, face);
  const disc = holder(k.zone, at(face, 0, 0, 0.001), 'dodgers-crosshair');
  disc.userData.inner.add(new THREE.Mesh(new THREE.CircleGeometry(r, 24), k.screens.cross));
  disc.userData.inner.userData = { rest: () => 0, way: -1 };
  k.parts.dials.push(disc.userData.inner);
}

// The big green grid screen in its bezel with the two black joysticks on a block behind it (29).
function gridScreen(k, base) {
  const { B, M } = k;
  const [w, h] = [0.56, 0.3];
  const face = at(base, 0, 0.03, 0.06, -Math.PI / 2 + 0.38);
  B.add(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.05).translate(0, 0, -0.026), M.dark, face);
  const sheet = new THREE.Mesh(plane(w, h), k.screens.grid);
  face.decompose(sheet.position, sheet.quaternion, sheet.scale);
  k.zone.add(sheet);
  const block = at(base, 0.04, 0, -0.24);
  B.add(slab(0.36, 0.13, 0.2, 0.82), M.bevel, block);
  for (const x of [-0.08, 0.08]) {
    const foot = at(block, x, 0.13, 0);
    B.add(new THREE.CylinderGeometry(0.038, 0.045, 0.022, 12).translate(0, 0.011, 0), M.dark, foot);
    const stick = at(foot, 0, 0.02, 0, -0.32);
    B.add(new THREE.CylinderGeometry(0.012, 0.02, 0.19, 8, 1, true).translate(0, 0.095, 0), M.black, stick);
    B.add(new THREE.SphereGeometry(0.026, 10, 6).scale(1, 1.3, 1), M.black, at(stick, 0, 0.2, 0));
    B.add(new THREE.SphereGeometry(0.008, 6, 4), M.lamp(PAL.pinkLight), at(stick, 0.012, 0.225, 0.016));
  }
}

// The radar dome (30): clear green glass over a yellow starburst on a dark stem, its dark base
// marked with two magenta triangle lamps and a blue square.
function radarDome(k, base) {
  const { B, M } = k;
  const r = 0.24;
  B.add(slab(0.56, 0.08, 0.4, 0.84), M.dark, base);
  B.add(new THREE.CylinderGeometry(r * 1.06, r * 1.14, 0.03, 22).translate(0, 0.095, 0), M.teal, base);
  // The front of the base: the two triangle lamps and the square between them.
  for (const s of [-1, 1]) {
    const tri = new THREE.CircleGeometry(0.03, 3).rotateZ(s > 0 ? Math.PI : 0);
    B.add(tri, M.lamp(PAL.magenta, 2), at(base, s * 0.12, 0.04, 0.19, -0.6));
  }
  B.add(plane(0.05, 0.03), M.square, at(base, 0, 0.04, 0.19, -0.6));
  B.add(new THREE.CylinderGeometry(0.035, 0.05, 0.08, 10).translate(0, 0.15, 0), M.dark, base);
  B.add(hemi(r, 0.82, 24, 7), M.glass, at(base, 0, 0.11, 0));
  const burst = holder(k.zone, at(base, 0, 0.2, 0));
  const S = batch();
  S.add(new THREE.SphereGeometry(0.036, 12, 8), M.burst);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.3;
    const tip = [Math.cos(a) * 0.12, Math.sin(a) * 0.075, 0.02 * Math.sin(a * 2)];
    const spoke = new THREE.Vector3(...tip);
    const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), spoke.clone().normalize()));
    S.add(new THREE.CylinderGeometry(0.005, 0.005, spoke.length(), 5, 1, true).applyMatrix4(turn).translate(tip[0] / 2, tip[1] / 2, tip[2] / 2), M.burst);
    S.add(new THREE.SphereGeometry(0.017, 8, 5), M.burst, at(I, ...tip));
  }
  S.into(burst.userData.inner, 'dodgers-starburst');
  k.parts.burst = burst.userData.inner;
  // Pointed at as the radar.
  const radar = new THREE.Group();
  radar.name = 'dodgers-radar';
  base.decompose(radar.position, radar.quaternion, radar.scale);
  target(radar, 0.6, 0.42, 0.44);
  k.zone.add(radar);
}

// The radar screen with its sweep (31): set in the desk, a hood behind it with a magenta triangle
// lamp, and a rounded bezel either side carrying a row of pink lights.
function radarScreen(k, base) {
  const { B, M } = k;
  const [w, h] = [0.46, 0.32];
  const face = at(base, 0, 0.02, 0.02, -Math.PI / 2 + 0.3);
  B.add(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.04).translate(0, 0, -0.021), M.dark, face);
  const sheet = new THREE.Mesh(plane(w, h), k.screens.radar);
  face.decompose(sheet.position, sheet.quaternion, sheet.scale);
  k.zone.add(sheet);
  const sweep = holder(k.zone, at(face, 0, -h * 0.02, 0.003), 'dodgers-radar-sweep');
  sweep.userData.inner.add(new THREE.Mesh(new THREE.CircleGeometry(h * 0.4, 10, 0, 0.42), M.sweep));
  sweep.userData.inner.userData = { rest: (t) => -t * 1.8, way: 1 };
  k.parts.dials.push(sweep.userData.inner);
  // The hood behind it and its triangle lamp.
  const hood = at(base, 0, 0, -h * 0.5 - 0.06);
  B.add(slab(0.24, 0.12, 0.14, 0.75), M.bevel, hood);
  B.add(new THREE.CircleGeometry(0.035, 3).rotateZ(Math.PI / 2 + Math.PI / 6), M.lamp(PAL.magenta, 1), at(hood, 0, 0.06, 0.062, -0.25));
  // The rounded bezels.
  for (const s of [-1, 1]) {
    const side = at(base, s * (w / 2 + 0.07), 0, 0.02);
    B.add(new THREE.CylinderGeometry(0.03, 0.03, h, 10, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), M.bevel, side);
    for (let i = 0; i < 5; i += 1) B.add(knob(0.011), M.lamp(PAL.pinkLight, (i % 2) + 1), at(side, 0, 0.026, -h / 2 + 0.04 + i * 0.06));
  }
}

// The teal box with its grille and red strip (30).
function grilleBox(k, base) {
  const { B, M } = k;
  B.add(slab(0.3, 0.14, 0.24, 0.9), M.teal, base);
  for (let i = 0; i < 4; i += 1) B.add(new THREE.BoxGeometry(0.16, 0.008, 0.004), M.line, at(base, -0.04, 0.03 + i * 0.022, 0.116, -0.1));
  B.add(new THREE.BoxGeometry(0.2, 0.012, 0.04), M.lamp(PAL.red, 1), at(base, 0, 0.142, 0.05));
}

// A red domed light on a small dark collar (25, 30).
function redDome(k, base, r = 0.04) {
  k.B.add(new THREE.CylinderGeometry(r * 1.3, r * 1.4, 0.02, 12).translate(0, 0.01, 0), k.M.dark, base);
  k.B.add(hemi(r, 0.9, 12, 4), k.M.lamp(PAL.red, 2), at(base, 0, 0.02, 0));
}

// Two small T-handle posts (44).
function tPosts(k, base) {
  for (const x of [-0.07, 0.07]) {
    const foot = at(base, x, 0, 0);
    k.B.add(new THREE.BoxGeometry(0.02, 0.12, 0.02).translate(0, 0.06, 0), k.M.metal, foot);
    k.B.add(new THREE.BoxGeometry(0.1, 0.034, 0.026).translate(0, 0.135, 0), k.M.black, foot);
    k.B.add(new THREE.BoxGeometry(0.07, 0.012, 0.004), k.M.lamp(PAL.red, 1), at(foot, 0, 0.135, 0.014));
  }
}

// The bank of small cylinders (21, 22): a green cylinder lying along the desk, black knobs on
// short stems along its top.
function cylinderBank(k, base) {
  const { B, M } = k;
  B.add(new THREE.CylinderGeometry(0.075, 0.075, 0.44, 14, 1).rotateZ(Math.PI / 2).translate(0, 0.075, 0), M.cylinder, base);
  for (const x of [-0.17, 0.17]) B.add(new THREE.TorusGeometry(0.077, 0.008, 4, 16).rotateY(Math.PI / 2), M.dark, at(base, x, 0.075, 0));
  for (const x of [-0.1, 0, 0.1]) {
    B.add(new THREE.CylinderGeometry(0.006, 0.006, 0.07, 5, 1, true).translate(0, 0.17, 0), M.metal, at(base, x, 0, 0));
    B.add(new THREE.SphereGeometry(0.02, 8, 5), M.black, at(base, x, 0.21, 0));
  }
}

// Black knobs in a row (32).
function blackKnobs(k, base, n, x0, x1) {
  for (let i = 0; i < n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
    k.B.add(new THREE.CylinderGeometry(0.026, 0.03, 0.05, 10).translate(0, 0.025, 0), k.M.black, at(base, x, 0, 0));
    k.B.add(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 10), k.M.metal, at(base, x, 0.052, 0));
  }
}

// Small lit tabs, flat on a plate (27).
function tabs(k, base, colors, x0, step, z) {
  colors.forEach((color, i) => k.B.add(new THREE.BoxGeometry(0.05, 0.014, 0.032), k.M.lamp(color, i % 3), at(base, x0 + i * step, 0.007, z)));
}

// Rectangular red lamps, each with a darker inset bar (44).
function redLamps(k, base, n, x0, step) {
  for (let i = 0; i < n; i += 1) {
    const x = x0 + i * step;
    k.B.add(new THREE.BoxGeometry(0.1, 0.016, 0.06), k.M.lamp(PAL.red, (i % 2) + 1), at(base, x, 0.008, 0));
    k.B.add(new THREE.BoxGeometry(0.07, 0.004, 0.012), k.M.line, at(base, x, 0.017, 0));
  }
}

// The owner's red button on the desk (21, 23, 29): a plain red round button on its dark collar,
// which goes down when pressed and does nothing else the series shows.
function redButton(k, base) {
  const { B, M } = k;
  B.add(new THREE.CylinderGeometry(0.06, 0.068, 0.022, 16).translate(0, 0.011, 0), M.dark, base);
  const button = holder(k.zone, at(base, 0, 0.022, 0), 'dodgers-red-button');
  const S = batch();
  S.add(new THREE.CylinderGeometry(0.046, 0.05, 0.022, 16).translate(0, 0.011, 0), M.red);
  S.add(hemi(0.046, 0.35, 16, 3), M.red, at(I, 0, 0.022, 0));
  S.into(button.userData.inner, 'dodgers-red-button-cap');
  target(button, 0.16, 0.12, 0.16);
  k.parts.button = button.userData.inner;
}

///////////////
// The ring and the wings
///////////////

// The console ring itself: the blue front face, the teal desk, the lit edge along its front, the
// dark kick under it with its legs, the seams between its panels and its two ends.
function ring(k) {
  const { B, M } = k;
  const seg = 64;
  B.add(new THREE.CylinderGeometry(R0, R0, TOP - FACE, seg, 1, true, -ARC, 2 * ARC).translate(0, (TOP + FACE) / 2, 0), M.face);
  B.add(new THREE.CylinderGeometry(R0 - 0.008, R0 - 0.008, 0.035, seg, 1, true, -ARC, 2 * ARC).translate(0, TOP - 0.0175, 0), M.rim);
  B.add(new THREE.RingGeometry(R0, R1, seg, 1, -ARC - Math.PI / 2, 2 * ARC).rotateX(-Math.PI / 2).translate(0, TOP, 0), M.desk);
  B.add(new THREE.CylinderGeometry(KICK, KICK, FACE, seg, 1, true, -ARC, 2 * ARC).translate(0, FACE / 2, 0), M.kickIn);
  B.add(new THREE.RingGeometry(R0, KICK, seg, 1, Math.PI / 2 - ARC, 2 * ARC).rotateX(Math.PI / 2).translate(0, FACE, 0), M.kick);
  B.add(new THREE.RingGeometry(R0 - 0.02, R1, seg, 1, -ARC - Math.PI / 2, 2 * ARC).rotateX(-Math.PI / 2).translate(0, 0.004, 0), M.kick);
  for (const s of [-1, 1]) {
    const b = s * ARC;
    const mid = (R0 + R1) / 2;
    B.add(new THREE.BoxGeometry(0.04, TOP, DEEP), M.body, new THREE.Matrix4().makeRotationY(b).setPosition(mid * Math.sin(b), TOP / 2, mid * Math.cos(b)));
  }
  // The legs in the kick (29), and the seams between the front face's panels.
  for (let i = 0; i <= 10; i += 1) B.add(new THREE.BoxGeometry(0.16, FACE, 0.05).translate(0, FACE / 2, 0), M.leg, frame(-1.75 + i * 0.35, KICK - 0.026, 0));
  for (const b of [-1.38, -1.12, -0.72, -0.24, 0.24, 0.72, 1.12, 1.38]) B.add(new THREE.BoxGeometry(0.012, TOP - FACE - 0.04, 0.01), M.line, frame(b, R0 - 0.006, (TOP + FACE) / 2 - 0.02));
}

// A wing in a window bay: a shelf on a dark pedestal under the bay's glass, with a green dome, a
// red-orange round button and a row of small lights (17, 18, 19, 41). `side` is +1 port, -1
// starboard; the lights are pink to port and green and red to starboard, as 18 and 41 show them.
function wing(k, side) {
  const { B, M } = k;
  const base = frame(side * WING.at, WING.r, TOP);
  const mid = -WING.deep / 2;
  B.add(new THREE.BoxGeometry(WING.wide, 0.1, WING.deep).translate(0, -0.05, mid), M.body, base);
  B.add(new THREE.BoxGeometry(WING.wide - 0.05, 0.005, WING.deep - 0.05).translate(0, 0.0025, mid), M.desk, base);
  B.add(new THREE.BoxGeometry(WING.wide + 0.02, 0.03, 0.03).translate(0, -0.012, 0), M.bevel, base);
  B.add(new THREE.CylinderGeometry(0.08, 0.13, TOP - 0.1, 10, 1, true).translate(0, (TOP - 0.1) / 2, 0), M.kick, at(base, 0, -TOP, mid - 0.05));
  B.add(new THREE.CylinderGeometry(0.2, 0.24, 0.035, 14).translate(0, 0.0175, 0), M.kick, at(base, 0, -TOP, mid - 0.05));
  greenDome(k, at(base, side * 0.32, 0, mid - 0.04), 0.13, 4, side > 0 ? PAL.pinkLight : PAL.red, true);
  const button = at(base, -side * 0.3, 0, mid);
  B.add(new THREE.CylinderGeometry(0.1, 0.12, 0.04, 16).translate(0, 0.02, 0), M.dark, button);
  B.add(hemi(0.09, 0.6, 16, 4), M.orange, at(button, 0, 0.04, 0));
  const front = at(base, 0, 0, -0.07);
  strip(k, front, WING.wide - 0.2, 0.065);
  if (side > 0) lamps(k, front, 3, -0.15, 0.15, -0.02, 0.072, PAL.pinkLight, { r: 0.017, phase: 'each', steps: 2 });
  else {
    lamps(k, front, 2, -0.32, -0.2, -0.02, 0.072, PAL.green, { r: 0.017, phase: 1 });
    tabs(k, at(base, 0, 0, -0.1), [PAL.red, PAL.orange], 0.0, 0.08, 0);
  }
}

///////////////
// The layout
///////////////

// Everything on the desk, by bearing from the middle (+ to port, the captain's left), as the
// frames place it.
function props(k) {
  const { M } = k;
  // Under the viewscreen (25): the dial between the two cross domes, strip screens at the front.
  centreDial(k, plate(k, 0, 0.5, 0.46));
  for (const s of [-1, 1]) {
    const pad = plate(k, s * 0.155, 0.36, 0.46);
    crossDome(k, at(pad, 0, 0, -0.04), 0.115);
    stripScreen(k, at(frame(s * 0.155), 0, 0, -0.03), 0.22, 0.045);
    redDome(k, at(pad, s * -0.13, 0, 0.15), 0.025);
  }
  // The T-levers (23, 32): take-off to port, home to starboard.
  k.parts.levers.depart = tLever(k, plate(k, 0.315, 0.3, 0.5), 'depart', 1.1);
  k.parts.levers.home = tLever(k, plate(k, -0.315, 0.3, 0.5), 'home', 1.1);
  // The owner's red button (23).
  redButton(k, at(plate(k, 0.44, 0.34, 0.5), 0.02, 0, 0.07));
  // Black knobs, purple and green lights (32).
  const knobs = plate(k, -0.445, 0.34, 0.5);
  blackKnobs(k, at(knobs, 0, 0, -0.04), 3, -0.09, 0.09);
  lamps(k, knobs, 2, -0.06, 0.06, 0, 0.14, PAL.violet, { up: true, phase: 1, r: 0.018 });
  lamps(k, knobs, 2, -0.12, 0.12, 0, 0.14, PAL.green, { up: true, phase: 2, r: 0.016 });
  // The two front domes, and the strips of green and red lights before them (23, 32).
  const port = plate(k, 0.6, 0.66, 0.66, { front: 0.03 });
  greenDome(k, at(port, 0, 0, -0.06), 0.21, 3, PAL.amber);
  strip(k, port, 0.6, 0.3);
  lamps(k, port, 6, -0.25, 0.25, -0.02, 0.307, PAL.green, { r: 0.012, phase: 'each', steps: 2 });
  lamps(k, port, 2, -0.29, 0.29, 0.0, 0.25, PAL.red, { up: true, r: 0.016, phase: 1 });
  const starboard = plate(k, -0.62, 0.66, 0.66, { front: 0.03 });
  greenDome(k, at(starboard, 0, 0, -0.06), 0.21, 3, PAL.red);
  strip(k, starboard, 0.6, 0.3);
  lamps(k, starboard, 3, 0.12, 0.26, -0.02, 0.307, PAL.green, { r: 0.012, phase: 2 });
  lamps(k, starboard, 2, -0.26, -0.18, 0.0, 0.25, PAL.magenta, { up: true, r: 0.018, phase: 1 });
  // Port: the red button, the strip screen on its box and three pink lights (29).
  const bank = plate(k, 0.81, 0.62, 0.6);
  redDome(k, at(bank, 0.2, 0, -0.1), 0.045);
  stripScreen(k, at(bank, -0.06, 0, -0.12), 0.2, 0.08, { box: true });
  lamps(k, bank, 3, -0.06, 0.06, 0, 0.16, PAL.pinkLight, { up: true, r: 0.02, phase: 'each', steps: 2 });
  // The big grid screen and its joysticks (29).
  gridScreen(k, plate(k, 1.02, 0.74, 0.7, { front: 0.03 }));
  // The radar dome lit by its starburst (30), the red domed light and the teal grille box beside it.
  const radar = plate(k, 1.25, 0.66, 0.62);
  radarDome(k, at(radar, 0.04, 0, -0.02));
  redDome(k, at(radar, -0.26, 0, 0.12), 0.04);
  grilleBox(k, plate(k, 1.43, 0.36, 0.42, { front: 0.12 }));
  // The radar screen with its sweep (31).
  radarScreen(k, plate(k, 1.66, 0.72, 0.6));
  // Starboard: rectangular red lamps, a strip screen on its box, a row of red dots (44).
  const lampBank = plate(k, -0.82, 0.6, 0.6);
  redLamps(k, at(lampBank, 0, 0, 0.14), 3, -0.17, 0.17);
  stripScreen(k, at(lampBank, 0.05, 0, -0.12), 0.22, 0.08, { box: true });
  lamps(k, lampBank, 4, -0.24, 0.24, 0, 0.24, PAL.red, { up: true, r: 0.014, phase: 'each', steps: 2 });
  // The two small T-handle posts and the bank of cylinders (44, 21, 22).
  const posts = plate(k, -1.03, 0.64, 0.6);
  tPosts(k, at(posts, 0.17, 0, -0.02));
  cylinderBank(k, at(posts, -0.08, 0, -0.08));
  lamps(k, posts, 3, -0.24, 0.04, 0, 0.22, PAL.green, { up: true, r: 0.014, phase: 'each', steps: 2 });
  // The round crosshair screens and the small green box screen (21, 27).
  const scopes = plate(k, -1.26, 0.8, 0.6);
  for (const x of [-0.22, 0.04]) crossScreen(k, at(scopes, x, 0, 0.02), 0.1);
  stripScreen(k, at(scopes, 0.27, 0, -0.08), 0.12, 0.08, { box: true });
  lamps(k, scopes, 5, -0.32, 0.12, 0, 0.24, PAL.orange, { up: true, r: 0.015, phase: 'each', steps: 2 });
  // Rows of red and orange lights, pink and red tabs (27).
  const rows = plate(k, -1.5, 0.6, 0.56);
  lamps(k, rows, 5, -0.22, 0.22, 0, 0.18, PAL.red, { up: true, r: 0.016, phase: 'each', steps: 2 });
  lamps(k, rows, 4, -0.18, 0.18, 0, 0.06, PAL.amber, { up: true, r: 0.016, phase: 1 });
  tabs(k, rows, [PAL.pinkLight, PAL.red, PAL.pinkLight, PAL.red], -0.15, 0.1, -0.08);
  // The third dome, near the starboard end, ringed in red (14, 44).
  greenDome(k, plate(k, -1.74, 0.56, 0.6), 0.17, 4, PAL.red);
  // Near the port end, a row of pink lights and orange and red tabs (14, 27).
  const end = plate(k, 1.84, 0.4, 0.5);
  lamps(k, end, 4, -0.13, 0.13, 0, 0.12, PAL.pinkLight, { up: true, r: 0.016, phase: 'each', steps: 2 });
  tabs(k, end, [PAL.orange, PAL.red, PAL.orange], -0.1, 0.1, -0.06);
  // On the front face: the row of magenta round buttons at the starboard end (42), pink at the port
  // end (14).
  for (let i = 0; i < 5; i += 1) {
    k.B.add(new THREE.CylinderGeometry(0.05, 0.056, 0.04, 14).rotateX(Math.PI / 2), M.lamp(PAL.magenta, i === 2 ? 1 : 0), frame(-1.42 - i * 0.12, R0 - 0.02, 0.8));
    k.B.add(new THREE.CylinderGeometry(0.045, 0.05, 0.036, 14).rotateX(Math.PI / 2), M.lamp(PAL.pinkLight, i === 3 ? 2 : 0), frame(1.42 + i * 0.11, R0 - 0.018, 0.8));
  }
  // A strip of red and green lights along the front face under the dial (25).
  for (let i = 0; i < 8; i += 1) k.B.add(lampShape(0.012), M.lamp(i % 2 ? PAL.red : PAL.green, i % 3), frame(-0.2 + i * 0.057, R0 - 0.004, 0.9));
}

///////////////
// Building it
///////////////

export function build({ zones }) {
  const zone = zones.bridge;
  const { M, lamps: blinking } = paints();
  const screens = {
    strip: picture(drawStrip, 0.22, 0.08),
    cross: picture(drawCross, 0.2, 0.2),
    grid: picture(drawGrid, 0.56, 0.3),
    radar: picture(drawRadar, 0.46, 0.32),
  };
  const parts = { dials: [], meters: [], levers: {}, burst: null, button: null, blinking, spin: 1, flare: 0, t: 0 };
  const k = { B: batch(), M, zone, parts, screens };
  ring(k);
  props(k);
  wing(k, 1);
  wing(k, -1);
  k.B.into(zone, 'dodgers-console');
  pose(parts);
  return parts;
}

///////////////
// Moving it
///////////////

// Every dial at its resting place for the time, turned on by however far the take-off pull has
// spun it, and the meter bars rising and falling, jumping while the dials spin.
function pose(parts) {
  const whirl = TURNS * TAU * smooth(parts.spin);
  for (const dial of parts.dials) dial.rotation.z = dial.userData.rest(parts.t) + dial.userData.way * whirl;
  const kick = Math.sin(clamp(parts.spin) * Math.PI);
  for (const meter of parts.meters) meter.scale.y = clamp(0.35 + 0.3 * Math.sin(parts.t * 1.3 + meter.userData.at) + 0.6 * Math.abs(Math.sin(parts.spin * 14)) * kick, 0.05, 1);
}

// A T-lever pulled toward the room and let back, p from 0 to 1.
const pull = (lever, p) => {
  lever.userData.inner.rotation.x = REST + PULL * Math.sin(Math.PI * clamp(p));
};

export const controls = [
  {
    id: CONTROL.depart,
    part: 'dodgers-lever-depart',
    kind: 'lever',
    act: 'depart',
    label: 'Main drive lever: take off',
    seconds: 1.1,
    move: (p, parts) => {
      if (!parts?.levers) return;
      pull(parts.levers.depart, p);
      parts.spin = p;
      pose(parts);
    },
  },
  {
    id: CONTROL.home,
    part: 'dodgers-lever-home',
    kind: 'lever',
    act: 'home',
    label: 'Return lever: fly home',
    seconds: 0.9,
    move: (p, parts) => {
      if (parts?.levers) pull(parts.levers.home, p);
    },
  },
  {
    id: 'radar',
    part: 'dodgers-radar',
    kind: 'button',
    act: 'scanner',
    label: 'Radar: look outside',
    seconds: 1.2,
    move: (p, parts) => {
      if (parts) parts.flare = Math.sin(Math.PI * clamp(p));
    },
  },
  {
    id: 'button',
    part: 'dodgers-red-button',
    kind: 'button',
    label: 'Red button',
    seconds: 0.5,
    move: (p, parts) => {
      if (parts?.button) parts.button.position.y = -0.014 * Math.sin(Math.PI * clamp(p));
    },
  },
];

// The lamps blink, each colour and phase out of step with the rest; the radar sweeps and its
// starburst turns; the dials sway where they rest.
export function idle(t, parts) {
  if (!parts?.dials) return;
  parts.t = t;
  for (const lamp of parts.blinking.values()) {
    if (!lamp.phase) continue;
    const rate = lamp.phase === 1 ? 2.1 + lamp.seed : 1.3 + lamp.seed * 0.8;
    lamp.material.color.copy(Math.sin(t * rate + lamp.seed * 9) > -0.35 ? lamp.on : lamp.off);
  }
  pose(parts);
  if (parts.burst) {
    parts.burst.rotation.z = t * 0.5;
    parts.burst.scale.setScalar(1 + 0.08 * Math.sin(t * 3) + 0.5 * parts.flare);
  }
}
