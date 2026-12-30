// The Rocinante's still cameras: the one each deck was modelled through in Blender, still by still,
// turned into the game's. The numbers are read from the deck's own script (world/ships/rocinante/
// blender/<deck>.py) each time, so a camera solved again there is the one the next picture is taken
// from; the cockpit's and ops' scripts hold none, and theirs are kept here as their preview scripts
// have them.
//
//   const still = stillCameras();
//   still('39')   // { at, look, up, fov, near } in the room, for a picture of the still's own shape
import path from 'node:path';
import { readFileSync } from 'node:fs';

const lane = process.env.LANE || path.resolve(import.meta.dirname, '../..');
const SCRIPTS = path.join(lane, 'world/ships/rocinante/blender');
const plan = await import(path.join(lane, 'world/ships/rocinante/plan.js'));

const { sin, cos, atan, PI } = Math;
const rad = (degrees) => (degrees * PI) / 180;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mix = (a, j, b, k) => a.map((v, i) => v * j + b[i] * k);

// The one way from Blender's camera to the game's. `eye` is in the deck model's metres (the .glb's
// axes: y up, z down the room), `yaw` is from +z toward +x and `pitch` up, both in radians; `roll` turns
// the picture's right hand toward its top. `focal` is in pixels of the still, whose height is `high`:
// Blender fits some lenses across and some up, but in pixels they are one number, and the game's field
// of view is the angle that covers the height. None of the lenses is shifted.
export function gameCamera({ eye, yaw, pitch, roll, focal, high, near }, into) {
  const forward = [sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)];
  const level = [-cos(yaw), 0, sin(yaw)];
  const up = mix(cross(level, forward), cos(roll), level, -sin(roll));
  // Taken a kilometre out, as the plan rounds a place to the millimetre.
  const zero = into([0, 0, 0]);
  const turned = (v) => into(v.map((x) => x * 1000)).map((x, i) => (x - zero[i]) / 1000);
  const at = eye.map((x, i) => turned(eye)[i] + zero[i]);
  return { at, look: turned(forward).map((x, i) => x + at[i]), up: turned(up), fov: (2 * atan(high / 2 / focal) * 180) / PI, near };
}

// A table of numbers out of a Python script: what follows `name =` up to its closing bracket.
function table(source, name, names = {}) {
  const from = source.search(new RegExp(`^\\s*${name}\\s*=\\s*[\\[{(]`, 'm'));
  if (from < 0) throw new Error(`no table ${name} in the script`);
  const text = source.slice(source.indexOf('=', from) + 1).replace(/#.*$/gm, '');
  let depth = 0;
  const end = [...text].findIndex((c) => {
    if ('([{'.includes(c)) depth += 1;
    if (')]}'.includes(c)) depth -= 1;
    return depth === 0 && ')]}'.includes(c);
  });
  const listed = text.slice(0, end + 1).replace(/\(/g, '[').replace(/\)/g, ']');
  return new Function(...Object.keys(names), `return ${listed}`)(...Object.values(names));
}
const number = (source, name, names = {}) => table(source.replace(new RegExp(`^(${name}) = (.*)$`, 'm'), '$1 = [$2]'), name, names)[0];

// Each script has its own axes and signs for the same camera: here each is read into the ones above.
const READ = {
  galley(source) {
    const [X, L] = ['X', 'L'].map((name) => number(source, name));
    return Object.entries(table(source, 'CAM')).map(([nn, [x, y, z, yaw, pitch, roll, focal]]) =>
      [nn, { eye: [X - x, y, L - z], yaw: -rad(yaw), pitch: rad(pitch), roll: rad(roll), focal, high: 900, near: 0.035 }]);
  },
  cabins(source) {
    const D = number(source, 'D');
    const names = { CX: number(source, 'CX', { D }), CZ: number(source, 'CZ') };
    const near = { 42: 0.045, 40: 1.13, 41: 1.69 };
    return Object.entries(table(source, 'CAM', names)).map(([nn, [x, y, z, yaw, pitch, roll, focal]]) =>
      [nn, { eye: [-x, y, z], yaw: -yaw, pitch, roll: -roll, focal, high: 900, near: near[nn] }]);
  },
  medbay: (source) => Object.entries(table(source, 'CAMERAS')).map(([nn, [x, y, z, yaw, pitch, roll, focal, near]]) =>
    [nn, { eye: [x, y, z], yaw: PI - yaw, pitch, roll, focal, high: 900, near }]),
  lockers: (source) => Object.entries(table(source, 'cameras', { pi: PI })).map(([nn, [eye, yaw, pitch, roll, focal]]) =>
    [nn, { eye, yaw: PI - yaw, pitch, roll, focal, high: nn === '20' ? 800 : 900, near: nn === '22' ? 0.09 : 0.023 }]),
  shop: (source) => table(source, 'cameras').map(([label, high, [x, y, z], yaw, pitch, roll, focal]) => {
    const bay = high === 800;                              // the bench's bay has axes of its own, a quarter turn from the room's
    return [label.slice(0, 2), { eye: bay ? [-z, y, 2.55 - x] : [-x, y, z], yaw: -rad(yaw) - (bay ? PI / 2 : 0), pitch: rad(pitch), roll: rad(roll), focal, high, near: 0.024 }];
  }),
  engineering(source) {
    const [eye, right, up, forward] = ['eye', 'right', 'up', 'forward'].map((name) => table(source, name));
    const focal = Number(source.match(/cam\.data\.lens=([\d.]+)\*36\/1600/)[1]);
    const near = Number(source.match(/cam\.data\.clip_start=([\d.]+)/)[1]);
    return [['21', { eye, yaw: Math.atan2(forward[0], forward[2]), pitch: Math.asin(forward[1]), roll: Math.atan2(right[1], up[1]), focal, high: 800, near }]];
  },
};

const COCKPIT = {                                          // eye, yaw and pitch and roll in degrees, focal, height, near
  31: [[0, 1.49, 4.7], 180, -3.56, 0, 2304, 900, 0.59],
  32: [[1.118, 1.421, 4.43], 163.36, -0.74, 5.3, 2405, 800, 0.85],
  33: [[0.646, 1.288, 1.33], -12.65, 1.09, 0.17, 2670, 900, 0.05],
  34: [[1.21, 1.28, 2.15], -58.3, -1.67, 2.33, 1800, 800, 0.63],
};
const OPS = {                                              // x, y, z, yaw, pitch, roll in radians, focal, and the length the room was turned about
  23: [-0.762, 1.411, 4.264, -0.167, -0.041, 0.0639455, 1328.9974, 0],
  24: [-0.578, 1.832, 4.1258843, -0.517, -0.199, -0.0196682, 929.712, 0],
  25: [0.028, 1.58, -0.005, -0.013, -0.031, 0.0109401, 1016, 0],
  27: [1.29, 1.4495597, 6.752, -0.819, -0.029, 0.0140506, 1146.1139, 0],
  28: [0.7, 1.235, 5.671323, -0.281, -0.185, -0.026, 1220.3146, 11.24],
  29: [0.372, 0.8860933, 3.82066, -0.0064254, 0.099, 0.1221099, 1419.4808, 0],
  30: [-1.942, 1.233, 6.144, 0.852, -0.019, -0.014, 1430, 0],
};
const KEPT = {
  cockpit: Object.entries(COCKPIT).map(([nn, [eye, yaw, pitch, roll, focal, high, near]]) => [nn, { eye, yaw: rad(yaw), pitch: rad(pitch), roll: rad(roll), focal, high, near }]),
  ops: Object.entries(OPS).map(([nn, [x, y, z, yaw, pitch, roll, focal, turned]]) => [nn, {
    eye: turned ? [-x, y, turned - z] : [x, y, z + 0.1],   // the model's origin is 0.1 m before the solve's
    yaw: turned ? yaw + PI : yaw, pitch, roll, focal, high: ['24', '25', '27'].includes(nn) ? 900 : 800, near: 0.05,
  }]),
};
const INTO = { galley: plan.inGalley, cabins: plan.inCabins, medbay: plan.inMedbay, lockers: plan.inLockers, shop: plan.inShop, engineering: plan.inEngineering, cockpit: plan.inCockpit, ops: plan.inOps };

export function stillCameras() {
  const found = new Map(Object.entries(INTO).flatMap(([deck, into]) => {
    const list = KEPT[deck] ?? READ[deck](readFileSync(path.join(SCRIPTS, `${deck}.py`), 'utf8'));
    return list.map(([nn, camera]) => [nn, gameCamera(camera, into)]);
  }));
  return (nn) => {
    if (!found.has(nn)) throw new Error(`no Blender camera for still ${nn}`);
    return found.get(nn);
  };
}
