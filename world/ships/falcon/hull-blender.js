// NOT LOADED. This is the Falcon's hull as its Blender model draws it, kept beside the coded hull
// (hull.js) to work on later. The owner looked at both on 2026-12-01 and kept the coded hull. To
// see this one: in ../falcon.js import build from './falcon/hull-blender.js' in place of
// './falcon/hull.js' and take out the line `ramp.buildBoardSides(parts.ramp, m);`. blender/README.md
// says what a judge found wrong with it. The ship check allows a modelled hull its 45000 triangles
// only when hull.glb stands in the ship's own folder, so move the model there (and the address
// below) on the day it becomes the hull.
//
// The Millennium Falcon's hull: YT-1300 light freighter, modelled on the Millennium Falcon (Star
// Wars). Nose toward +z, landing gear on y = 0. The real ship is about 34.8 m from the back of its
// saucer to the tips of its mandibles and 25.6 m across the saucer; it is built here at three
// quarters of that, so the saucer is 19.2 m across and the whole ship 26 m long. Its rooms are
// built at true size in the ship's room (plan.js says how the two line up).
// Facing the nose, the ship's right hand (starboard) is -x: the cockpit pod, its tube and the
// boarding ramp are all on that side, so the cockpit shows on the left of the picture when the
// ship is seen from the front, as it does on screen.
//
// The hull is modelled in Blender: the scripts in blender/ beside this file (measures.py, then
// saucer, rim, mandibles, cockpit and fittings) write blender/hull.glb, read here through ../hullglb.js.
// Its nodes are the fixed hull, the five landing legs, each on the point it folds into, and the
// boarding ramp on its hinge, built shut. What is drawn here is what the model has no stand-in
// for: the worn tread on the ramp and the lit way in over it while the ramp is shut. ramp.js
// beside this file lowers the ramp as the owner walks up to it. The measurements are exported for
// the files that build the inside to the same lines.
import { THREE, sign, basic, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { read, hull, legs } from '../hullglb.js';
import { hash, bin, quad, block, mesh, weathering } from './kit.js';
import { RAMP_LONG, RAMP_HEADING, STOW, HINGE, AX, AY, CONE, TIP } from './plan.js';

// The hull's measurements are plan.js's; they are given here as well for the files that read
// them from the hull.
export {
  MID, ZC, RIM, SECTION, NOTCH, AX, AY, POD_R, POD_BACK, CONE, TIP, NOSE, YAW, DIR, ACROSS, TUBE, DISH, DRIVE, LEGS, SIDEWALL,
  RING_IN, RING_OUT, RING_MID, FLOOR, ROOF, DECK, ARC, RAMP_AT, RAMP_R, RAMP_LONG, RAMP_HEADING, STOW, DOWN, LIFT, OUT, SIDE, HALF,
  SEAT, HINGE, HOLE, halfAt, pol, along, rampPoint, overRamp, rampCross, bellyAt, inHole,
} from './plan.js';

const BYTES = await read(new URL('./blender/hull.glb', import.meta.url));
const GEAR = ['gear_port_fore', 'gear_star_fore', 'gear_port_aft', 'gear_star_aft', 'gear_stern'];

const TAU = Math.PI * 2;

// A soft dark ring of scorch about (x, y), rx by ry pixels.
function scorch(pen, x, y, rx, ry, strength) {
  pen.save();
  pen.translate(x, y);
  pen.scale(rx, ry);
  const burn = pen.createRadialGradient(0, 0, 0.3, 0, 0, 1);
  burn.addColorStop(0, `rgba(24,22,20,${strength})`);
  burn.addColorStop(1, 'rgba(24,22,20,0)');
  pen.fillStyle = burn;
  pen.beginPath();
  pen.arc(0, 0, 1, 0, TAU);
  pen.fill();
  pen.restore();
}

// Today's drawn plating, as the code-built hull wore it on its deck, belly, mandibles and fairings:
// panels in a staggered grid, each a shade lighter or darker, streaked and scorched here and there.
function paintPlates(pen, w, h) {
  pen.fillStyle = '#DCDFE0';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 5, rows: 7, seed: 17 });
  pen.fillStyle = 'rgba(46,44,40,0.55)';
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  for (let i = 0; i < 12; i += 1) {
    pen.fillStyle = hash(i * 2.2) < 0.5 ? 'rgba(57,72,90,0.26)' : 'rgba(247,246,240,0.18)';
    pen.fillRect(hash(i * 3.3) * w, hash(i * 4.4) * h, 20 + hash(i * 5.5) * 60, 14 + hash(i * 6.6) * 50);
  }
  for (const [x, y, rx, ry] of [[0.22, 0.47, 0.12, 0.08], [0.71, 0.18, 0.09, 0.11], [0.83, 0.76, 0.14, 0.07]]) {
    scorch(pen, w * x, h * y, w * rx, h * ry, 0.22);
  }
}

// The grime of the trench, the wells and the machinery: small panels, streaks, no lines of plating.
function paintGrime(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  weathering(pen, w, h, { cols: 3, rows: 2, seed: 41 });
  for (const [x, y] of [[0.3, 0.6], [0.75, 0.25]]) scorch(pen, w * x, h * y, w * 0.18, h * 0.22, 0.18);
}

// Each picture made once, tiling over the model's uv (in metres): `metres` of hull to the canvas.
const PICTURES = {};
function picture(key, size, draw, metres) {
  if (!PICTURES[key]) {
    const map = canvasTex(size, size, draw);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1 / metres, 1 / metres);
    PICTURES[key] = map;
  }
  return PICTURES[key];
}

// A worked paint: the ship's colour over a drawn picture, the shade Blender baked onto every
// vertex kept, and a dim glow through the same picture so that faces turned from the lamps (the
// belly, the trench) keep their tone and plating as today's hull did, rather than going black.
// hullglb.js draws a material with a picture as it is.
function worked(color, rough, metal, map, glow) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map, emissive: glow, emissiveMap: map, vertexColors: true });
}

// How each of the model's materials is drawn (blender/measures.py PAINTS gives what each is), in
// today's colours: the skin and the plates in the ship's own paint (m.hull, m.plate) with today's
// drawn plating, the trench and its machinery in today's warm mid grey.
function paints(m) {
  const plates = picture('plates', 512, paintPlates, 4);
  const grime = picture('grime', 256, paintGrime, 2.5);
  const lit = (color) => new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });
  return {
    hull: worked(m.hull.color, m.hull.roughness, 0.12, plates, '#4F4D48'),              // the pale warm-grey skin, plated and grimed
    plate: worked(m.plate.color, m.plate.roughness, 0.1, plates, '#5A5853'), // the darker plates laid over it
    seam: worked('#8A877F', 0.8, 0.1, grime, '#34322E'),                                // the hull under the plates, in the seams and trenches
    accent: worked('#8A6660', 0.66, 0, grime, '#3A2D2A'),                               // the faded rust-red panels, as today's hull paints them
    machine: worked('#888479', 0.75, 0.14, grime, '#2D2B26'),                           // the trench's boxes, ribs and manifolds
    metal: { color: '#BFC0C2', kind: 'metal', rough: 0.38 },                            // bare steel: pipes, struts, frames, the yoke
    bright: { color: '#EEEFF0', kind: 'metal', rough: 0.12 },                           // polished ram pistons
    brass: { color: '#DDBF7B', kind: 'metal', rough: 0.34 },                            // the joints and glands of the rams
    heat: { color: '#59524F', kind: 'metal', rough: 0.5, metal: 0.7 },                  // scorched vanes and louvres
    hose: { color: '#2C2C2E', kind: 'dark', rough: 0.55 },                              // rubber: hoses, looms, pad soles
    dark: worked('#3C3A36', 0.85, 0, grime, '#1C1B19'),                                 // the wells and gaps, warm and deep, not blue-black
    glass: { color: '#283C49', kind: 'glass', clear: true, opacity: 0.42, mirror: 1 },  // the panes, with the hangar's glint
    lamp: lit('#FFF5E3'),                                                               // the warm floodlamps, at full, untouched by the tone curve
    lamp_red: lit('#FF3A2E'),                                                           // the red markers and the ramp's lamp boxes
  };
}

// The ramp's tread, as the owner walks up it: worn deck plate between the rails, lit by its
// own paint so that it looks the same from outside and from within once the hull is hidden.
function tread(pen, w, h) {
  pen.fillStyle = '#5E5B55';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    pen.fillStyle = hash(i * 3.7) < 0.5 ? '#57544E' : '#66625B';
    pen.fillRect(w * hash(i * 1.3), h * hash(i * 2.9), w * (0.04 + hash(i * 5.1) * 0.1), h * (0.1 + hash(i * 6.7) * 0.3));
  }
  pen.fillStyle = '#96815A';
  for (const y of [h * 0.015, h * 0.95]) {
    for (const x of [0.12, 0.72]) pen.fillRect(x * w, y, w * 0.16, h * 0.035);
  }
  pen.fillStyle = '#3A3834';
  pen.fillRect(0, h * 0.05, w, h * 0.03);
  pen.fillRect(0, h * 0.92, w, h * 0.03);
}

// The boarding ramp, under the starboard side aft of the cockpit tube. Its hinge is at its
// top end; shut, it lies flush with the belly over the way in, and a lit panel closes the
// way in above it. That panel is put away while the ramp is open. The board is the model's
// ramp node, hung in the board group so that it sits where Blender put it while the group is
// at STOW; the tread is drawn on its top, 1 cm over the model's.
function ramp(g, node) {
  const yaw = hinge(g, ...HINGE);
  yaw.rotation.y = Math.atan2(-Math.cos(RAMP_HEADING), Math.sin(RAMP_HEADING));
  const well = hinge(yaw, 0, 0, 0);
  well.rotation.z = STOW;
  sign(well, RAMP_LONG, 1.3, (pen, w, h) => {
    const light = pen.createLinearGradient(0, 0, w, 0);
    light.addColorStop(0, '#FFF0D2');
    light.addColorStop(0.55, '#B8A47E');
    light.addColorStop(1, '#3C362C');
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1C1A17';
    pen.fillRect(0, 0, w, h * 0.08);
    pen.fillRect(0, h * 0.92, w, h * 0.08);
  }, { x: RAMP_LONG / 2, y: -0.045, z: 0, rx: Math.PI / 2, ppm: 48 });
  const board = hinge(yaw, 0, 0, 0);
  board.rotation.z = STOW;
  board.add(node);
  node.position.set(0, 0, 0);
  const rest = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw.rotation.y, STOW, 'YXZ'));
  node.quaternion.copy(rest.invert());
  sign(board, RAMP_LONG, 1.26, tread, { x: RAMP_LONG / 2, y: -0.088, z: 0, rx: -Math.PI / 2, ppm: 64 });
  return { ramp: board, well };
}

// The lit cockpit seen through the canopy from outside (39): dark consoles crowded with small red
// and white lamps and a few amber, as today's hull drew them.
function paintLit(pen, w, h) {
  pen.fillStyle = '#16191D';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 10; i += 1) {
    const x = w * i / 10 + 2;
    const y = h * (0.19 + 0.13 * hash(i + 55));
    pen.fillStyle = i % 3 ? '#2F2C2C' : '#33373B';
    pen.fillRect(x, y, w * 0.095, h * 0.55);
    pen.fillStyle = '#444247';
    pen.fillRect(x, y + 2, w * 0.095, 2);
    for (let row = 0; row < 4; row += 1) {
      for (let key = 0; key < 6; key += 1) {
        const pick = hash(i * 47 + row * 13 + key);
        pen.fillStyle = pick < 0.33 ? '#B84336' : pick < 0.46 ? '#E8DBCB' : pick < 0.52 ? '#53679D' : '#555052';
        pen.fillRect(x + 4 + key * w * 0.013, y + 12 + row * h * 0.13, 2 + 1.7 * pick, 2.4);
      }
    }
  }
}

// What the model has no stand-in for inside the pod, seen through its clear glass: the two lit
// desks under the cone, the lit consoles along the flanks and the deck. No seats: small blocks
// behind the round end pane read as floating boxes from outside. The model's drum ends in a
// bulkhead at z 7.55 (blender/cockpit.py CORE_END), so all of it stands ahead of that.
const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const BULKHEAD = 7.57;                                  // just ahead of the model's bulkhead
let LIT = null;
function cockpit(g) {
  LIT ??= Object.assign(basic('#FFFFFF', { fog: false }), { map: canvasTex(512, 256, paintLit) });
  const inner = bin();
  const solid = bin();
  for (const x of [-0.64, 0.64]) {
    const ahead = AX + x * 0.63;                                        // the desk's front edge follows the cone's taper
    quad(inner, [[ahead - 0.32, AY - 0.43, TIP - 0.28], [ahead + 0.32, AY - 0.43, TIP - 0.28],
      [AX + x + 0.38, AY - 0.15, TIP - 0.55], [AX + x - 0.38, AY - 0.15, TIP - 0.55]],
    [0, 0.72, 0.69], [[0, 0.14], [0.45, 0.14], [0.45, 0.81], [0, 0.81]]);
    block(solid, [AX + x * 0.76, AY - 0.20, CONE - 0.40], AXES, [0.235, 0.30, 0.10], ['-v']);
    const side = Math.sign(x);
    quad(inner, [[AX + side * 0.93, AY - 0.34, BULKHEAD + 0.05], [AX + side * 0.93, AY - 0.34, CONE - 0.16],
      [AX + side * 1.19, AY + 0.19, CONE - 0.26], [AX + side * 1.19, AY + 0.19, BULKHEAD + 0.05]],
    [-side, 0.49, 0]);
  }
  block(solid, [AX, AY - 0.37, CONE + 0.35], AXES, [0.16, 0.14, 0.22], ['-v', '-w']);
  const deck = AY - 0.55;
  quad(solid, [[AX - 1.17, deck, BULKHEAD], [AX - 1.17, deck, CONE + 0.11], [AX + 1.17, deck, CONE + 0.11], [AX + 1.17, deck, BULKHEAD]], [0, 1, 0]);
  quad(solid, [[AX - 1.17, deck, CONE + 0.11], [AX - 0.37, deck, TIP - 0.09], [AX + 0.37, deck, TIP - 0.09], [AX + 1.17, deck, CONE + 0.11]], [0, 1, 0]);
  return [mesh(g, inner, LIT, 'cockpit lining'), mesh(g, solid, MATS.machine, 'cockpit desks')];
}
const MATS = {
  machine: new THREE.MeshStandardMaterial({ color: '#3A3C3F', roughness: 0.7 }),  // the desks' sides and the deck, in the lining's light
};

export function build(g, m) {
  const made = hull(g, BYTES, paints(m));
  cockpit(g);
  legs(made, Object.fromEntries(GEAR.map((name) => [name, made.nodes[name].position.toArray()])));
  return ramp(g, made.nodes.ramp);
}
