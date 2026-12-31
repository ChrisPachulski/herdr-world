// Matched shots of the Planet Express ship as it is: for each frame of the reference board
// (refs/planetexpress/board.md), the camera put where it best matches that frame's view of our ship,
// and a pair made of the frame (left) and our shot (right), the same height.
//
// Outside, docked: the camera orbits the berthed hull at the frame's angle, in the hull's own
// coordinates (+z the nose, +x port, the deck y = 0, the hull's axis at y 6). A frame taken in the
// open (space, sky, sea) draws only the hull, against the frame's sky colour; a frame taken in a
// hangar keeps ours and hides only the other ships and what of the hangar stands in the line of
// sight. Frames of the ship in flight are taken again in orbit, from outside (V), so the gear is up
// and the engine burns; the docked shot stands when the outside view cannot be had. Inside: the
// owner boards and stands in the area the frame was taken in, and the camera is held
// where the frame's own camera stood, as each room's model was fitted to it. The burn through the window is taken from the captain's chair.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-planetexpress.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only. The berth is this page's own (w-planetexpress.mjs).
// Pairs go to PAIRS (default ../pairs beside this rig), the frames are read from REFS (default
// ../../refs/planetexpress).
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, board } from './common.mjs';
import { SHIP, docked, reacher, closePanel } from './w-planetexpress.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const partsPath = path.join(process.env.LANE, 'world', 'ships', SHIP);
const { HELM, inRoom } = await import(path.join(partsPath, 'plan.js'));
const { controls } = await import(path.join(partsPath, 'bridge.js'));
const { SECONDS, STAGE } = await import(path.join(partsPath, 'darkmatter.js'));
const SPACE = '#020306';                                            // the sky of a frame taken in space
const TALL = Number(process.env.TALL ?? 600);                       // every shot's height
// The frames' shapes: seasons 1 to 4 are 4:3 inside a 16:9 frame, season 7 is 16:9.
const WIDE = new Set(['09', '16', '17', '30', '31', '33', '36', '38', '40', '49', '51', '52', '53', '54', '55']);

// Outside, docked, in the hull's coordinates: each still's own camera as the hull's model was fitted to it:
// the eye, the way it looks, its up, its focal length in pixels of a 1600 x 900 picture, and where its
// lens's axis meets that picture. `sky` draws only the hull against that colour; `fly` takes it again in
// orbit from outside; `note` and `missing` go on our half's label.
const filmed = (n, eye, ahead, up, f, c, more) => ({ n, eye, look: eye.map((v, k) => v + 10 * ahead[k]), up, fov: (360 / Math.PI) * Math.atan(450 / f), lens: [(800 - c[0]) / 800, (c[1] - 450) / 450], wide: true, ...more });
const OUTSIDE = [
  filmed('01', [-16.694, 1.795, -2.278], [0.9639, -0.26522, -0.02364], [0.2656, 0.964, 0.0152], 957.5, [773.3, 751.9], { sky: SPACE, fly: true }),
  filmed('02', [-114.61, -12.4, -4.571], [0.9832, 0.18251, 0.00224], [-0.1823, 0.9816, 0.0566], 4809.1, [795.3, 452.9], { sky: SPACE, fly: true, note: 'the asteroids not ours' }),
  filmed('03', [-20.64, -6.956, 16.941], [0.7202, 0.38661, -0.57606], [-0.3371, 0.9207, 0.1965], 1361.6, [710.4, 442.5], { sky: '#3FDCC8', fly: true }),
  filmed('04', [-27.226, -6.356, -0.917], [0.95941, 0.28063, 0.02796], [-0.2603, 0.843, 0.4708], 1501, [774.7, 452.3], { sky: '#3A9AD0', fly: true }),
  filmed('05', [-34.311, 9.263, 1.146], [0.98973, -0.14217, -0.01474], [0.1412, 0.9885, -0.0532], 1286.6, [768.1, 430.5], { note: 'on its berth; the pad and the dome not ours' }),
  filmed('06', [13.815, 0.625, -17.359], [-0.67515, 0.15475, 0.72126], [0.1386, 0.9869, -0.082], 1611.6, [823.4, 465.9], { note: 'on its berth in our hangar' }),
  filmed('07', [-6.631, 11.569, -33.894], [0.18921, -0.35209, 0.91664], [-0.0534, 0.9284, 0.3676], 1818.6, [794.9, 454], { sky: '#3F6F78', fly: true }),
  filmed('08', [-9.522, 7.054, 27.173], [0.35209, -0.12553, -0.92751], [0.0993, 0.9904, -0.0963], 1574.5, [805.7, 442.3], { sky: SPACE, fly: true }),
  filmed('09', [-4.96, 10.22, -6.35], [0.51943, -0.47545, 0.71003], [0.4681, 0.8535, 0.2291], 2560.8, [640, 572], { sky: SPACE, note: 'the spine: vent, finned panel, red band, top hatch' }),
  filmed('10', [-2.945, 9.213, 10.598], [0.31147, -0.29103, -0.90459], [0.0949, 0.9567, -0.2751], 6239.9, [799, 279], { sky: '#7FC8E8', note: 'the open bubble hatch' }),
  filmed('11', [-18.809, 0.759, -2.535], [0.9454, 0.1483, 0.29021], [-0.1628, 0.9863, 0.0264], 2456.2, [815, 456], { sky: '#173A4A', fly: true }),
  filmed('12', [-42.928, -6.165, -2.667], [0.98778, 0.13977, -0.06901], [-0.1328, 0.9864, 0.0971], 4472.2, [800, 459], { sky: '#57D0C0', note: 'the underside; the still\'s eye is below our deck' }),
  filmed('13', [-30.389, 2.923, 15.055], [0.9795, 0.03807, -0.1978], [-0.0397, 0.9992, -0.0043], 10273.6, [1063.4, 435.4], { sky: '#4FD6C8', note: 'the window strip on the nose' }),
  filmed('15', [6.398, 2.376, 15.772], [-0.67094, 0.05138, -0.73973], [-0.0666, 0.9894, 0.1292], 1415.8, [809.8, 500.7], { note: 'nose, boarding slot and stair' }),
  filmed('46', [-18.144, 7.018, 29.848], [0.50595, -0.09127, -0.85772], [-0.2017, 0.9543, -0.2205], 1682.4, [808.6, 452.5], { note: 'on its berth; the pad not ours' }),
  filmed('47', [29.875, -6.177, -29.965], [-0.6287, 0.1952, 0.75275], [0.0767, 0.9788, -0.1898], 2028.4, [808.2, 458], { sky: SPACE, note: 'from low behind; the still\'s eye is below our deck' }),
  filmed('48', [-14.407, 2.516, -0.266], [0.98697, 0.14538, -0.06901], [-0.133, 0.9783, 0.1589], 4716.6, [843, 535], { note: 'the side door' }),
  filmed('49', [3.169, 8.811, -17.623], [-0.29451, -0.38078, 0.87651], [-0.3213, 0.9033, 0.2844], 5651.8, [603.3, 552.3], { sky: SPACE, note: 'the cold engine face and pilot bore' }),
  filmed('50', [-5.632, 3.427, 17.732], [0.54513, -0.02512, -0.83797], [-0.2015, 0.9663, -0.1601], 2251.4, [794.2, 415.7], { sky: '#7FD0E0', note: 'the windshield and full nose lip' }),
  filmed('41', [20.274, 22.842, 16.978], [-0.58335, -0.51851, -0.62518], [-0.3607, 0.855, -0.3726], 1435.8, [818, 428], { note: 'our hangar: the shared bay, not the Planet Express shed' }),
  filmed('51', [-9.22, 6.19, 47.501], [0.18682, -0.04803, -0.98122], [0.0453, 0.9982, -0.0402], 1667.1, [801, 449.1], { sky: SPACE, fly: true }),
  { n: '44', eye: [-6.3, 4.55, -11.1], look: [0, 4.2, -7.7], fov: 48, sky: SPACE, fly: true },
];
// Look inboard nearly square to the hull, so the cradle's toothed arc stands clear before the near fin as
// in the still, with the deflector's floor below and height enough above for the release.
const LAUNCH = { n: '42', eye: [30, 3, -5.5], look: [0, 8.9, -4], fov: 46 };

// Inside, each still's own camera as the room's model was fitted to it (blender/<room>.py), in that
// room's model: `eye`; `look`, or `turn` [yaw, pitch] with yaw 0 toward -z; `roll`; `f`, the focal
// length in pixels of a 1600 x 900 picture; `c`, where the lens's axis meets that picture, off its
// middle where a still was cropped or panned; `squeeze`, its focal length up over that across, for a
// still drawn narrower than it stands; `near`, to look through the wall behind the camera; `cut`
// [[point, into], ...], planes that take away all that lies behind them, where one distance from the
// lens cannot part what is in the way from what is in the still, all but the lowest `floor` metres of
// the room; `without`, two corners of a box whose contents are left out; `bars`, the black at either side of a 4:3 still, in pixels of the 1600.
// `stand` is where the feet are put, in the same model, so the room the frame was taken in is drawn.
// `by` moves a room's own coordinates.
const solved = (n, room, stand, eye, aim, f, more = {}) => ({ n, room, stand, eye, ...(aim.length === 3 ? { look: aim } : { turn: aim }), f, ...more });
const PORT_CORNER = [[[0, 0, 0.42], [0, 0, 1]], [[-3.24, 0, 0], [1, 0, 0]]];   // the engine room without its door's wall, that wall's pipes and its starboard wall
const RACK = [[-4.3, -0.1, 1.86], [4.3, 4.6, 2.34]];   // and the pipes that stand across it, which 55 looks through and 34 has none of
const VIEWS = [
  solved('16', 'hall', [-0.6, 5], [2.50904, 1.57929, 8.93818], [-0.79774, -0.07549], 1491.5, { c: [764.34, 333.25], roll: 0.027, squeeze: 0.999036, near: 3.405, note: 'the hall, toward its after door' }),
  solved('30', 'hall', [-0.6, 5], [-1.87554, 1.68639, 9.88589], [0.37006, 0.1433], 1087.1, { c: [754.46, 254.07], roll: -0.02791, squeeze: 1.111231, note: 'the hall looking aft' }),
  solved('17', 'hatch', [0, 2.4], [0.88, 1.256, 0.29], [-3.4857, 1.256, 2.7274], 1642, { c: [830, 344], roll: 0.003, near: 0.82, note: 'the airlock door in the hatch room' }),
  solved('18', 'hatch', [0, 1.3], [-5.754, 3.958, 6.128], [-2.2404, 3.673, 2.5821], 2371.66, { c: [800, -314.52], roll: 0.0232, near: 6.35, cut: [[[0, 2.5, 0], [0, -1, 0]]], note: 'the hatch room, its door and its well' }),
  solved('18', 'hatch', [0, 1.3], [0, 1.65, 2.2], [0, 1.4, -5], 700, { as: '18door', note: 'through the open door into the hall' }),
  solved('53', 'hatch', [0, 2.4], [0.04, 2.2825, -2.69], [0.04, 2.2825, 2.31], 1776, { c: [810, 190], roll: -0.001, near: 3.12, note: 'the hatch room\'s service wall' }),
  solved('19', 'passage', [0, 1.5], [0, 1.22, 0.85], [0, 1.22, 9], 908, { c: [800, 555], note: 'the lit passage' }),
  solved('31', 'passage', [-7.2, 11.6], [-8.8, 1.076, 10.4], [0, 1.076, 10.4], 1070, { c: [-379, 493], note: 'the cross passage, its door and consoles' }),
  solved('52', 'passage', [-7.2, 11.6], [-8.8, 1.076, 10.4], [0, 1.076, 10.4], 1070, { c: [425, 493], note: 'the cross passage' }),
  solved('36', 'hold', [0, 5], [1.605, 1.245, 5.178], [2.04338, 1.46434, 4.30638], 2700, { roll: 0.00475, note: 'hold ribs, dome lamp and crate' }),
  solved('37', 'hold', [0, 5], [-0.3533, 0.88439, 7.10271], [0.61548, 0.69171, 6.94668], 3259.84, { roll: -0.0022, note: 'the litter tray' }),
  solved('55', 'engine', [0, 1.6], [0, 2.495, -15.9], [0, 2.495, -14.9], 4684.9, { c: [774, 230], near: 16.6, note: 'the two furnaces' }),
  solved('34', 'engine', [0, 1.6], [-4.56113, 1.582245, -6.244056], [-3.90306, 1.48067, -5.49798], 2297.9, { c: [605.95, 796.89], roll: 0.03035, near: 5.2, cut: PORT_CORNER, without: RACK, bars: 184, note: 'the engine room and its two furnaces' }),
  solved('32', 'quarters', [0.2, 1.7], [3.1, 1.04, 1.812], [-0.9, 1.04, 1.812], 1000, { note: 'the hammocks and the desk' }),
  solved('33', 'closet', [6, 0.7], [6, 1.4, -1.625], [6, 1.4, 1.91], 1480, { c: [742, 540], near: 1.7, note: 'the supply closet' }),
  solved('39', 'galley', [-1.7, 1], [0, 0.99153846, 1.08], [0, 0.99153846, 6.6], 2700, { c: [800, 493.27], note: 'the galley table and window' }),
  solved('40', 'blueroom', [0, 2.62], [0.0031, 1.2387, 15.237], [0.0091, 1.1735, 10.2374], 3362.94, { c: [812.06, 451.41], roll: -0.0006, near: 8.22, note: 'the blue room and the hall through its doorway' }),
  solved('40', 'blueroom', [0, 2.62], [0, 1.7, 2.62], [0, 1.45, -3], 700, { as: '40door', note: 'through the open door, from the owner\'s eye' }),
  solved('38', 'blueroom', [0, 7.12], [2.8376, 1.5208, 16.7022], [0.2744, 1.5051, 12.4093], 3156.21, { c: [-91.27, 317.45], roll: 0.00619, cut: [[[0, 0, 7.6], [0, 0, -1]]], floor: 0.003, note: 'the game table' }),
  solved('54', 'blueroom', [0, 7.12], [3.3768, 1.64456, 0.05018], [4.204778, -0.003642], 2057.74, { c: [2334.6, 503.4], roll: 0.023466, near: 5.745, note: 'the monitor and its console' }),
  ...[
    ['20', [-0.16, 1.93, -0.152], [-0.136, 1.865, 0.846], 57.81, 0, 0.46, ''],
    ['21', [-0.574, 1.519, 6.273], [-0.065, 1.356, 5.429], 44.371, 0.107, 0.18, ''],
    ['22', [-0.6, 1.94, 2.32], [-0.346, 1.843, 3.282], 50.368, 1.146, 1.51, 'the captain\'s chair and the window'],
    ['23', [-1.105, 0.816, -0.147], [-0.932, 0.878, 0.836], 43.708, 0, 0.817, ''],
    ['24', [0.449, 1.65, 3.93], [0.367, 1.591, 2.935], 36.794, 0.516, 3.135, 'the arched door'],
    ['25', [-0.317, 1.266, 6.71], [0.123, 1.205, 5.814], 38.461, -0.401, 1.04, 'the crew\'s seats'],
    ['27', [0.224, 1.36, 1.28], [0.142, 1.291, 2.274], 33.867, -3.438, 2.19, 'the yoke'],
    ['29', [-1.941, 1.34, 4.011], [-2.264, 0.666, 4.675], 25.621, 16.501, 0.48, 'the throttle'],
  ].map(([n, eye, look, fov, lean, near, note]) => solved(n, 'bridge', [-1.9, 2.6], eye, look, 450 / Math.tan((fov * Math.PI) / 360), { roll: (lean * Math.PI) / 180, near, note })),
];
// That camera in the ship: the eye, what it looks at, its up, and its lens as the pin takes them.
function inShip({ room, eye, look, turn = null, roll = 0, f, c = [800, 450], squeeze = 1, near = null, cut = [], floor = null, without = null, stand, ...view }) {
  const at = (point) => inRoom(room, point);
  const [yaw, pitch] = turn ?? [Math.atan2(look[0] - eye[0], eye[2] - look[2]), Math.atan2(look[1] - eye[1], Math.hypot(look[0] - eye[0], look[2] - eye[2]))];
  const ahead = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const right = [Math.cos(yaw), 0, Math.sin(yaw)];
  const top = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
  const up = top.map((v, k) => v * Math.cos(roll) - right[k] * Math.sin(roll));
  const plus = (point, by) => point.map((v, k) => v + by[k]);
  const from = at(eye);
  return {
    ...view, stand: at([stand[0], 0, stand[1]]), eye: from, look: at(plus(eye, ahead)), up: at(plus(eye, up)).map((v, k) => v - from[k]),
    fov: (360 / Math.PI) * Math.atan(450 / f), lens: [(800 - c[0]) / 800, (c[1] - 450) / 450], squeeze, near, wide: true,
    cut: cut.map(([point, into]) => [at(point), at(plus(point, into)).map((v, k) => v - at(point)[k])]),
    floor: floor === null ? null : at([0, floor, 0])[1],
    without: without && [0, 1, 2].map((k) => without.map((corner) => at(corner)[k]).sort((a, b) => a - b)),
  };
}
const INSIDE = VIEWS.map(inShip);
// The closet's still is taken with its door open.
Object.assign(INSIDE.find((view) => view.n === '33'), { press: 'closet-door' });

for (const side of ['port', 'stbd']) {
  const { seat } = controls.find((c) => c.id === `bridge-seat-${side}`);
  INSIDE.push({
    n: '25', as: `25${side}`, stand: seat.stand, sit: `bridge-seat-${side}`,
    eye: seat.eye, look: seat.look, fov: 74,
    note: `${side === 'port' ? 'port' : 'starboard'} station from its seat`,
  });
}

// From the captain's chair during the dark matter burn.
const BURN = { n: '28', eye: HELM.eye, look: HELM.look, fov: 62 };

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, put in place before every picture taken with it, after
// everything else in the frame has moved it. A view is { eye, look, up, fov } in the drawn scene's
// coordinates, or { craft: { eye, look, up } } in the hull's own, round the craft wherever the drawn
// scene holds it (in orbit). `sky` draws only the hull and the lights, against that colour.
const pin = (page, view) => page.evaluate(([v, id]) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const findCraft = (scene) => {
    let found = null;
    scene?.traverse((o) => { if (!found && (o === w.peCraft || o.userData?.spec?.id === id)) found = o; });
    return found;
  };
  const place = (scene) => {
    const p = w.pinned;
    if (!p) {
      if (w.camHeld) {
        w.camHeld = false;
        camera.near = w.camNear;
        camera.fov = w.camFov;
        camera.updateProjectionMatrix();
      }
      return false;
    }
    const V = camera.position.constructor;
    let eye = new V(...(p.eye ?? [0, 0, 0]));
    let look = new V(...(p.look ?? [0, 0, -1]));
    let up = new V(...(p.up ?? [0, 1, 0]));
    if (p.craft) {
      const craft = findCraft(scene);
      w.pinFound = !!craft;
      if (!craft) return false;
      craft.updateMatrixWorld(true);
      eye = craft.localToWorld(new V(...p.craft.eye));
      look = craft.localToWorld(new V(...p.craft.look));
      up = new V(...(p.craft.up ?? [0, 1, 0])).transformDirection(craft.matrixWorld);
    }
    camera.position.copy(eye);
    camera.up.copy(up).normalize();
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    // The lens: how much of the height it takes in, how near it cuts, and its axis off the middle.
    const [sx, sy] = p.lens ?? [0, 0];
    if (!w.camHeld) Object.assign(w, { camHeld: true, camNear: camera.near, camFov: camera.fov });
    camera.fov = p.fov;
    camera.near = p.near ?? w.camNear;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[0] /= p.squeeze ?? 1;
    camera.projectionMatrix.elements[8] = sx;
    camera.projectionMatrix.elements[9] = sy;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld(true);
    return true;
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place(w.scene);
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    const p = w.pinned;
    let kept = null;
    if (cam === camera && place(scene) && p?.sky) {
      // Only the hull and the lights, on a layer of their own, against the frame's sky.
      const craft = findCraft(scene);
      if (craft && !craft.userData.peSky) {
        craft.userData.peSky = true;
        craft.traverse((o) => o.layers.enable(31));
      }
      scene.traverse((o) => { if (o.isLight) o.layers.enable(31); });
      kept = { background: scene.background, fog: scene.fog };
      scene.background = w.peColor.clone().set(p.sky);
      scene.fog = null;
      camera.layers.set(31);
    }
    // A still's cuts: what lies before every plane is drawn, and so is the floor where it is kept.
    const V = camera.position.constructor;
    const plane = (point, into) => ({ normal: new V(...into), constant: -new V(...into).dot(new V(...point)) });
    const cuts = cam === camera && p?.cut?.length ? p.cut.map((c) => plane(...c)) : null;
    const paints = new Set();
    if (cuts && p.floor !== null) {
      cuts.push(plane([0, p.floor, 0], [0, -1, 0]));
      scene.traverse((o) => { for (const m of [o.material ?? []].flat()) paints.add(m); });
      for (const m of paints) Object.assign(m, { clippingPlanes: cuts, clipIntersection: true });
      renderer.localClippingEnabled = true;
    } else renderer.clippingPlanes = cuts ?? [];
    // What a still leaves out: each mesh drawn without its triangles that lie wholly in the box.
    const whole = [];
    if (cam === camera && p?.without) {
      w.thinned ??= new Map();
      scene.traverse(({ geometry, matrixWorld }) => {
        if (!geometry?.index || !geometry.attributes.position) return;
        if (!w.thinned.has(geometry)) {
          const { index, attributes: { position } } = geometry;
          const inside = Array.from({ length: position.count }, (_, i) => new V().fromBufferAttribute(position, i).applyMatrix4(matrixWorld).toArray().every((v, k) => v >= p.without[k][0] && v <= p.without[k][1]));
          const left = index.array.filter((_, i) => { const a = i - (i % 3); return ![0, 1, 2].every((j) => inside[index.array[a + j]]); });
          w.thinned.set(geometry, left.length === index.count ? null : new index.constructor(left, 1));
        }
        const thin = w.thinned.get(geometry);
        if (thin) {
          whole.push([geometry, geometry.index]);
          geometry.index = thin;
        }
      });
    }
    const done = render(scene, cam);
    for (const [geometry, index] of whole) geometry.index = index;
    renderer.clippingPlanes = [];
    renderer.localClippingEnabled = false;
    for (const m of paints) Object.assign(m, { clippingPlanes: null, clipIntersection: false });
    // The lens is handed back: the page culls the rooms behind the doors by it from the owner's own eye,
    // where a still's near plane would cut the doorway away.
    if (cam === camera && p) {
      camera.near = w.camNear;
      camera.fov = w.camFov;
      camera.updateProjectionMatrix();
    }
    if (kept) {
      scene.background = kept.background;
      scene.fog = kept.fog;
      camera.layers.mask = w.camMask;
    }
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, [view, SHIP]);

// The berthed craft, its matrix as it stood when the run began, and a colour to build skies from.
const home = (page) => page.evaluate((id) => {
  const w = window.herdrWorld;
  const s = w.sorties.list().find((entry) => entry.id === id && entry.state === 'docked');
  const craft = w.sorties.craft(s.key).craft;
  craft.updateMatrixWorld(true);
  w.peCraft = craft;
  w.peKey = s.key;
  w.peHome = craft.matrixWorld.clone();
  let color = null;
  craft.traverse((o) => { if (!color && o.material?.color) color = o.material.color; });
  w.peColor = color.clone();
  return s.key;
}, SHIP);

// A view in the hull's coordinates, in the hangar's.
const toWorld = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const V = w.camera.position.constructor;
  const at = (p) => new V(...p).applyMatrix4(w.peHome).toArray();
  const dir = (p) => new V(...p).transformDirection(w.peHome).toArray();
  return { eye: at(v.eye), look: at(v.look), up: v.up ? dir(v.up) : null, fov: v.fov, lens: v.lens, sky: v.sky ?? null };
}, view);

// Outside in the hangar: the other ships hidden, and whatever of the hangar stands between the eye
// and the hull. A frame with a sky hides nothing of the hangar here: the render draws only the hull's
// layer. Nor does one with `shipsOnly`, whose cradle is the hangar's and must stay.
const clear = (page, v) => page.evaluate((view) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.peHidden ?? []) o.visible = true;
  window.peHidden = [];
  const craft = window.herdrWorld.peCraft;
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === window.herdrWorld.peKey ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.peHidden.push(made);
    }
  }
  if (view.sky || view.shipsOnly) return window.peHidden.length;
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  // Lines of sight from the eye to points over the hull: any hangar box they cross is hidden.
  const V = craft.position.constructor;
  const eye = new V(...view.eye);
  const pts = [];
  for (let x = -4; x <= 4; x += 2) for (let z = -12; z <= 10.5; z += 2.5) for (const y of [0.5, 2.5, 5, 7.5, 10, 12.5]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const o of solid) {
    if (!o.geometry) continue;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (b.max.y <= 0.3 && view.eye[1] > 0.2) continue;
    for (const to of pts) {
      const d = to.clone().sub(eye);
      const far = d.length();
      d.normalize();
      let lo = 0;
      let hi = far - 0.5;
      let hit = true;
      for (const k of ['x', 'y', 'z']) {
        if (Math.abs(d[k]) < 1e-9) {
          if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
          continue;
        }
        let a = (b.min[k] - eye[k]) / d[k];
        let c = (b.max[k] - eye[k]) / d[k];
        if (a > c) [a, c] = [c, a];
        lo = Math.max(lo, a);
        hi = Math.min(hi, c);
        if (lo > hi) hit = false;
      }
      if (hit) {
        o.visible = false;
        window.peHidden.push(o);
        break;
      }
    }
  }
  return window.peHidden.length;
}, v);

const restore = (page) => page.evaluate(() => {
  for (const o of window.peHidden ?? []) o.visible = true;
  window.peHidden = [];
  window.herdrWorld.pinned = null;
});

// The viewport for frame `n`: as tall as every shot, as wide as the frame's picture.
const fit = (page, n, whole = false) => page.setViewportSize({ width: Math.round((whole || WIDE.has(n) ? 16 / 9 : 4 / 3) * TALL), height: TALL });

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled
// over its top.
function pair(n, ours, { missing = null, note = null, bars = 0 } = {}, as = n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`));
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${as}.jpg`);
  const face = font();
  // Each label's size, so it fits across its half: at most 20 pt, a bold letter about 0.6 of that.
  const wide = (file) => Math.round((TALL * Number(execFileSync('magick', ['identify', '-format', '%w', file], { encoding: 'utf8' }))) / Number(execFileSync('magick', ['identify', '-format', '%h', file], { encoding: 'utf8' })));
  const label = (text, file) => [...(face ? ['-font', face] : []), '-gravity', 'north', '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(Math.min(20, Math.floor((wide(file) - 24) / (0.6 * text.length)))), '-splice', '0x40', '-annotate', '+0+9', text];
  const name = ref.replace(/\.jpg$/, '');
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    '(', path.join(frames, ref), '-resize', 'x600', ...label(`reference ${name}`, path.join(frames, ref)), ')',
    '(', ours, '-resize', 'x600', ...(bars ? ['-fill', 'black', '-draw', `rectangle 0,0 ${Math.round(bars / 1.5)},600 rectangle ${Math.round((1600 - bars) / 1.5)},0 1067,600`] : []), ...label(ourText, ours), ')',
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// True when the picture is one flat colour: nothing of the ship was drawn.
const blank = (file) => Number(execFileSync('magick', [file, '-format', '%[fx:standard_deviation]', 'info:'], { encoding: 'utf8' })) < 0.01;

// A picture of the world as drawn, read off the canvas in the frame it is drawn, written to
// <dir>/<n>.png.
async function snap(page, dir, n) {
  const data = await page.evaluate(() => new Promise((done) => {
    window.herdrWorld.grab = done;
    setTimeout(() => done(null), 20000);
  }));
  if (!data) throw new Error(`FAILED: no frame drawn for ${n} in 20 s`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  console.log(`shot ${file}`);
  return file;
}

const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait, press, point, evalIn }) => {
  const made = new Map();
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file, extra = {}) => made.set(extra.as ?? view.n, [file, { missing: view.missing ?? null, bars: view.bars ?? 0, note: extra.note ?? view.note ?? null }]);
  const reach = reacher(page, { wait, press, point });
  // Every ship drawn in full: a docked ship far off is otherwise drawn as its far version, outside the
  // hull's own group, which the sky frames leave out and the hangar frames hide (hangar.js, ?far=0).
  await page.evaluate(() => history.replaceState(null, '', '?far=0'));
  console.log('berthed in this page', JSON.stringify(await docked(page)));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  console.log('craft', await home(page));

  // Outside, docked.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    const hidden = await clear(page, v);
    await fit(page, view.n, view.wide);
    await pin(page, v);
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden, 'camera in the hull\'s coordinates', JSON.stringify(await page.evaluate(() => { const w = window.herdrWorld; const p = w.peCraft.worldToLocal(w.camera.position.clone()); return [p.x, p.y, p.z, w.camera.fov, w.camera.aspect].map((n) => +n.toFixed(2)); })));
    let file = await snap(page, dir, view.n);
    // A frame that comes out one flat colour (the hull not yet drawn on a slow page) is taken again.
    for (let again = 0; again < 4 && blank(file); again += 1) {
      console.log(view.n, 'WARNING: blank frame, taken again');
      await wait(1500);
      await pin(page, v);
      await wait(1500);
      file = await snap(page, dir, view.n);
    }
    keep(view, file);
  }
  await restore(page);

  // Board directly for the pictures. The verification walk covers the stairs and room joins.
  const inside = wanted(INSIDE);
  const [burn] = wanted([BURN]);
  const [launch] = wanted([LAUNCH]);
  const fly = wanted(OUTSIDE.filter((view) => view.fly));
  if (inside.length || burn || launch || fly.length) {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    console.log('board', JSON.stringify(await board(page, wait, SHIP)));
    console.log('aboard', JSON.stringify(await rep(page)));
  }
  for (const view of inside) {
    await pin(page, null);
    const went = await evalIn(([at, facing]) => window.herdrWorld.voyage.goTo(at, facing), [view.stand, view.facing
      // The feet face the way the camera looks, so the doors and the rooms drawn are those the owner would have.
      ?? (view.eye && view.look ? Math.atan2(view.eye[0] - view.look[0], view.eye[2] - view.look[2]) : Math.PI)]);
    await wait(700);
    if (view.press) {
      await press(view.press);
      await wait(1200);
    }
    if (view.sit) {
      await press(view.sit);
      await until(page, (state) => state.sitting === view.sit, 5000);
      await closePanel(page);
    }
    await fit(page, view.n, view.wide);
    let { eye, look } = view;
    if (view.part) {
      look = await evalIn((n) => {
        const o = window.herdrWorld.voyage.scene().getObjectByName(n);
        o.updateWorldMatrix(true, true);
        return o.getWorldPosition(o.position.clone()).toArray();
      }, view.part);
      eye = look.map((v, i) => v + view.off[i]);
    }
    // A view from a seat is the seat's own camera, as the owner has it sitting there.
    await pin(page, view.sit ? null : { eye, look, up: view.up, fov: view.fov, lens: view.lens, squeeze: view.squeeze, near: view.near, cut: view.cut, floor: view.floor, without: view.without });
    await closePanel(page);
    await bare(page);
    await wait(1300);
    console.log(view.as ?? view.n, 'stood', went, JSON.stringify((({ zone, drawn }) => ({ zone, drawn }))(await rep(page))));
    keep(view, await snap(page, dir, view.as ?? view.n), { as: view.as });
    if (view.sit) {
      await pin(page, null);
      await key(page, 'Escape');
      await until(page, (state) => !state.sitting, 5000);
    }
  }

  // The captain's chair, the throttle, the burn, and in orbit the hull from outside.
  if (burn || launch || fly.length) {
    await pin(page, null);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await evalIn(([at]) => window.herdrWorld.voyage.goTo(at, Math.PI), [HELM.stand]);
    await wait(900);
    await press('bridge-helm');
    await wait(1800);
    await closePanel(page);
    console.log('seated', (await rep(page)).sitting);
    const pointing = await reach('bridge-throttle', 'pe-throttle', { stand: false });
    console.log('throttle', pointing);
    if (launch) {
      const view = await toWorld(page, launch);
      // A ship on the next berth stands between this camera and the cradle.
      console.log(launch.n, 'hid', await clear(page, { ...view, shipsOnly: true }), 'other ships');
      await fit(page, launch.n);
      await pin(page, view);
      await bare(page);
      for (const [as, state, time, note] of [
        ['42a', 'winding', 0.52, 'loaded on the cradle, gear stowing'],
        ['42b', 'winding', 2.26, 'gear up, shoes carrying the belly through pitch'],
        ['42', 'winding', 3.77, 'ignition on the pitched cradle'],
        ['42c', 'lifting', 0.73, 'airborne, shoes clear of the belly'],
      ]) {
        await page.waitForFunction(([phase, after]) => {
          const w = window.herdrWorld;
          const flight = w.sorties.track(w.peKey);
          return flight?.state === phase && flight.t >= after;
        }, [state, time], { timeout: 16000 });
        keep(launch, await snap(page, dir, as), { as, note });
      }
      await pin(page, null);
      await restore(page);
    }
    if (burn) {
      await fit(page, burn.n);
      await page.waitForFunction(() => window.herdrWorld.voyage.drive().phase === 'jump', null, { timeout: 120000, polling: 20 });
      const start = await page.evaluate(() => window.herdrWorld.voyage.drive().t);
      await pin(page, burn);
      await bare(page);
      for (const [as, at, note] of [
        ['28a', STAGE.flash[2] - 0.01, 'ignition from the captain’s seat'],
        ['28', 0.43, 'sustained jump from the captain’s seat'],
        ['28b', 0.94, 'late burn, approaching orbit from the captain’s seat'],
      ]) {
        await page.waitForFunction((after) => window.herdrWorld.voyage.drive().t >= after, start + at * SECONDS.out, { timeout: 12000 });
        keep(burn, await snap(page, dir, as), { as, note });
      }
    }
    await pin(page, null);
    const up = await until(page, (r) => r.phase === 'orbit', 150000);
    console.log('orbit', up.phase);
    await wait(2500);
    if (burn) {
      await pin(page, burn);
      await bare(page);
      keep(burn, await snap(page, dir, '28c'), { as: '28c', note: 'settled orbit from the captain’s seat' });
      await pin(page, null);
    }
    if (fly.length) {
      await closePanel(page);
      await key(page, 'KeyV');
      await wait(1500);
      console.log('looking out', JSON.stringify((await rep(page)).view));
      for (const view of fly) {
        await fit(page, view.n, view.wide);
        await pin(page, { craft: { eye: view.eye, look: view.look, up: view.up }, fov: view.fov, lens: view.lens, sky: view.sky });
        await bare(page);
        await wait(1400);
        const found = await page.evaluate(() => window.herdrWorld.pinFound);
        if (!found) {
          console.log(view.n, 'WARNING: no craft in the orbit view; the docked shot stands');
          continue;
        }
        const file = await snap(page, path.join(dir, 'orbit'), view.n);
        keep(view, file, { note: `in orbit, the gear up${view.note ? `; ${view.note}` : ''}` });
        // The docked shot kept beside it, for its own pair.
        made.set(`${view.n}d`, [path.join(dir, `${view.n}.png`), { missing: null, note: `docked${view.note ? `; ${view.note}` : ''}` }]);
      }
      await pin(page, null);
      await key(page, 'KeyV');
      await wait(1000);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await reach('bridge-home', 'pe-home', { stand: false });
    const back = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', back.phase);
  }

  // The pairs. A frame taken in orbit and docked gives two: <n>.jpg (orbit) and <n>d.jpg (docked).
  for (const [n, [file, label]] of [...made.entries()].sort((a, b) => a[0].localeCompare(b[0]))) console.log('pair', pair(n.slice(0, 2), file, label, n));
};
