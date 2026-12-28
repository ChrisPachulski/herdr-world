// Hall banners: the one way the hall shows a machine's, a space's, or a crew bay's name. Each
// hangs level (horizontal, wider than tall), drawn as the fleet board over the podium is drawn
// (wall.js): the same lettering on the same dark ground, a lit rim along its top and foot, and its
// state or machine stripe down the left edge. A space's banner hangs over the middle of its ship,
// a machine's banner hangs high behind its wedge over its ships and their banners, and a crew
// bay's banner hangs level over its door and on its back wall. In the open hall it turns about its
// upright to face the eye wherever the eye is, grows with the eye's distance as the fleet board
// does (held at its foot), and is drawn solid and depth-tested in its own overlay pass
// (renderBanners) so hulls, ramps and mullions never occlude it while banners still depth-sort
// cleanly against each other and behind the fleet board ring without flickering. It is drawn
// in that overlay in the main view. The gallery glass reflects it at its place in the hall.
import { THREE, text, fitFont, std, cyl, place } from '../storyboard/rig.js';
import { roundedBox } from '../storyboard/wear/round.js';
import { CZ, RISE, NEAR, STREET } from './bowl.js';
import { T, FACE } from './deck.js';
import { displayTexture, LABELS } from './displays.js';

export { LABELS };
const UP = new THREE.Vector3(0, 1, 0);
const live = new Set();                             // every banner that turns to the eye: its mesh and how it grows
const eye = new THREE.Vector3();
const at = new THREE.Vector3();
const turn = new THREE.Quaternion();
const held = new THREE.Quaternion();

// A banner's face, drawn on a canvas w by h pixels (h the longer). The name runs up it, read
// with the head turned to the left as on a book's spine: `name` large, `under` small in the
// `accent` under it, a lamp for each of `lamps` (state colours) at its far end, a `stripe` of
// colour (the accent, unless given) down the side the letters' tops face, and round it all a red
// line when someone there is waiting on the owner (`alert`). A `dark` one (a machine that is not
// answering) is greyed.
export function paintBanner(g, w, h, face) {
  if (w >= h) return paintLevel(g, w, h, face);
  paintStanding(g, w, h, face);
}

// A level banner (w the longer): the name across it, large, `under` small in the accent below it,
// the lamps at its right end, the stripe of colour down its left end, the lit rims along its top
// and foot, and the red line round it when someone there is waiting on the owner.
function paintLevel(g, w, h, { name, under = '', accent = T.line, stripe = accent, lamps = [], alert = false, dark = false }) {
  g.fillStyle = T.wallBg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = T.wallScan;
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
  const rim = Math.max(4, Math.round(h * 0.05));
  g.fillStyle = dark ? T.lineDim : T.trim;
  g.fillRect(0, 0, w, rim);
  g.fillRect(0, h - rim, w, rim);
  const band = Math.max(4, Math.round(h * 0.06));
  g.fillStyle = dark ? T.lineDim : stripe;
  g.fillRect(rim, rim, band, h - rim * 2);
  const pad = rim + band + h * 0.14;
  const lampR = h * 0.07;
  const lampGap = h * 0.2;
  const shown = lamps.slice(0, Math.max(0, Math.floor((w * 0.3) / lampGap)));
  const lampRoom = shown.length ? shown.length * lampGap + h * 0.08 : 0;
  shown.forEach((colour, i) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(w - pad - lampR - i * lampGap, h / 2, lampR, 0, Math.PI * 2);
    g.fill();
  });
  const room = w - pad * 2 - lampRoom;
  text(g, name, pad, under ? h * 0.52 : h * 0.64, { font: fitFont(g, name, room, Math.round(h * (under ? 0.42 : 0.5)), FACE, 700, 4), color: dark ? '#6A7280' : T.wallInk, track: '4px' });
  if (under) text(g, under, pad, h * 0.82, { font: fitFont(g, under, room, Math.round(h * 0.18), FACE, 700, 3), color: dark ? '#8A93A0' : accent, track: '3px' });
  if (alert) {
    g.strokeStyle = T.alert;
    g.lineWidth = Math.max(4, h * 0.05);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
  }
}

// A standing banner (h the longer), the name running up it as on a book's spine.
function paintStanding(g, w, h, { name, under = '', accent = T.line, stripe = accent, lamps = [], alert = false, dark = false }) {
  g.fillStyle = T.wallBg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = T.wallScan;
  for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 2);
  const rim = Math.max(4, Math.round(w * 0.05));
  g.fillStyle = dark ? T.lineDim : T.trim;          // the lit rims at its top and foot, as the board's hoops
  g.fillRect(0, 0, w, rim);
  g.fillRect(0, h - rim, w, rim);
  g.fillStyle = dark ? T.lineDim : stripe;          // its colour down the side the letters' tops face
  g.fillRect(0, rim, Math.max(3, Math.round(w * 0.045)), h - rim * 2);
  // Turned a quarter, so the name is laid along the banner from its foot (x) across its width (y).
  g.save();
  g.translate(0, h);
  g.rotate(-Math.PI / 2);
  const L = h;
  const S = w;
  const pad = rim + S * 0.16;
  const lampR = S * 0.065;
  const lampGap = S * 0.2;
  let lampRoom = 0;
  if (under) {
    const font = fitFont(g, under, L - pad * 2, Math.round(S * 0.2), FACE, 700, 3);
    g.font = font;
    g.letterSpacing = '3px';
    const used = g.measureText(under).width;
    g.letterSpacing = '0px';
    lampRoom = L - pad * 2 - used - lampGap;
    text(g, under, pad, S * 0.86, { font, color: dark ? '#8A93A0' : accent, track: '3px' });
  } else {
    lampRoom = L - pad * 2;
  }
  const shown = lamps.slice(0, Math.max(0, Math.floor(lampRoom / lampGap)));
  shown.forEach((colour, i) => {
    g.fillStyle = colour;
    g.beginPath();
    g.arc(L - pad - lampR - i * lampGap, S * 0.8, lampR, 0, Math.PI * 2);
    g.fill();
  });
  text(g, name, pad, S * 0.58, { font: fitFont(g, name, L - pad * 2, Math.round(S * 0.5), FACE, 700, 4), color: dark ? '#6A7280' : T.wallInk, track: '4px' });
  g.restore();
  if (alert) {
    g.strokeStyle = T.alert;
    g.lineWidth = Math.max(4, w * 0.05);
    g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
  }
}

// A banner's face as a material: `size` [w, h] metres at `ppm` pixels a metre. `onTop`: drawn
// over what stands before it in the open hall (see seeBanners).
// Every banner is solid and depth-tested as anything else is unless `onTop`: one drawn see-through
// over the rest was sorted against the others each frame and flickered as the eye moved.
export function bannerMaterial(size, ppm, face, { onTop = false, side = THREE.DoubleSide } = {}) {
  const map = displayTexture(Math.round(size[0] * ppm), Math.round(size[1] * ppm), (g, w, h) => paintBanner(g, w, h, face));
  const material = new THREE.MeshBasicMaterial({ map, transparent: onTop, depthWrite: !onTop, depthTest: !onTop, toneMapped: false, fog: false, side });
  material.userData.onTop = onTop;
  return material;
}

// A banner standing at its foot: a group at (x, y, z) of `parent` whose mesh, w by h metres, rises
// from it, turning to face the eye. `grow`: { seen, least, most }, its size in step with the eye's
// distance (metres to the size it is built at), held between `least` and `most` of it; or none.
// Gives back the group (`.userData.banner` the mesh).
export function createBanner(parent, { x = 0, y = 0, z = 0, w, h, ppm = 200, face, grow = null, onTop = false }) {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.userData.keep = true;                      // never merged into a bay's still geometry (baykit.js merge)
  parent.add(holder);
  const geometry = new THREE.PlaneGeometry(w, h);
  geometry.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geometry, bannerMaterial([w, h], ppm, face, { onTop }));
  mesh.layers.set(LABELS);
  mesh.renderOrder = -1;                            // before every other see-through thing: a waiting question is drawn over it
  mesh.frustumCulled = false;                       // it turns and grows as it is drawn, so its last bounds may be stale
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  holder.add(mesh);
  holder.userData.banner = mesh;
  live.add({ mesh, holder, h, grow });
  return holder;
}

// Turn a banner to face the camera about its own upright, and size it for the camera's distance.
// Set once from the owner so the mirror and the main view see the same physical sign.
function faceEye(unit) {
  const { mesh, holder, h, grow } = unit;
  holder.getWorldPosition(at);
  const yaw = Math.atan2(eye.x - at.x, eye.z - at.z);
  holder.getWorldQuaternion(held).invert();
  mesh.quaternion.copy(held.multiply(turn.setFromAxisAngle(UP, yaw)));
  if (grow) {
    at.y += h / 2;
    mesh.scale.setScalar(Math.min(grow.most, Math.max(grow.least, eye.distanceTo(at) / grow.seen)));
  }
  mesh.updateMatrix();
  mesh.matrixWorld.multiplyMatrices(holder.matrixWorld, mesh.matrix);
}

// What banners stand on and hang by: one satin steel for all of them, round and smooth. It is left
// plain, not worn: a rod is a hand's width of metal seen from across the hall, too thin for a
// photographed grain to show, and plain it still draws together with the others (gather.js).
let post = null;
const postSteel = () => (post ??= std('#3A424D', { rough: 0.45, metal: 0.4, flat: false }));

// A short dark stand under a banner standing on a floor, `foot` metres high.
export function bannerStand(holder, foot) {
  place(holder, new THREE.Mesh(roundedBox(0.5, foot, 0.5, 0.05, 2), postSteel()), 0, -foot / 2, 0, false);
}

// A rod a hung banner hangs by, from `from` to `to` metres over its foot: from its top to the roof.
export function bannerRod(holder, from, to) {
  if (to > from) cyl(holder, 0.05, 0.05, to - from, postSteel(), 0, (from + to) / 2, 0, 10, false);
}

// Whether the eye is in the open hall: on the plaza, the floor tier, the ramps, the terrace or over
// them, or in the stores lane, and not under the terrace's face (the crew gallery) or past the
// stores' doors.
export function inOpenHall(position, plan) {
  if (position.z > NEAR - 0.5) return false;
  const r = Math.hypot(position.x, position.z - CZ);
  const lane = Math.abs(position.x) < STREET + 0.3 && position.z > CZ;
  return !(position.y < RISE - 0.1 && r > plan.terrace.r0 - 0.2 && !lane);
}

// Each frame, before the world is drawn: show the banners or stand them aside (`shown`), and say
// whether they should be drawn in the dedicated open-hall overlay pass (renderBanners) so hulls,
// ramps and mullions never occlude them while still depth-sorting banners cleanly against one
// another and behind the fleet board and system chart.
export function seeBanners(camera, plan, shown = true) {
  camera.getWorldPosition(eye);
  for (const unit of live) {
    let root = unit.holder;
    while (root.parent) root = root.parent;
    if (!root.isScene) {
      live.delete(unit);
      continue;
    }
    unit.holder.visible = shown;
    if (shown) faceEye(unit);
  }
  return shown && !!plan && inOpenHall(eye, plan);
}

const MASK = 3;                                     // temporary camera layer used to seed occluder depth for renderBanners
const depthMask = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, depthTest: true, side: THREE.DoubleSide, fog: false });
const masked = [];

function collectMasks(node) {
  if (!node || !node.visible) return;
  if (node.isMesh) {
    masked.push([node, node.layers.mask]);
    node.layers.enable(MASK);
  }
  const children = node.children;
  for (let i = 0, n = children.length; i < n; i += 1) collectMasks(children[i]);
}

// Draw all open-hall banners (layer LABELS) in a dedicated depth-cleared pass over the hangar so
// ships, ramps and pillars never cut across them. Any visible meshes in `occluders` (the fleet
// board ring, waiting-question panels, podium nameplate) seed the cleared depth buffer first
// depth-only, so banners behind them are clipped smoothly without binary depthTest flickering,
// and banners depth-test cleanly against each other with zero transparent-sort jitter.
export function renderBanners(renderer, scene, camera, occluders = []) {
  const autoClear = renderer.autoClear;
  const autoUpdate = scene.matrixWorldAutoUpdate;
  const background = scene.background;
  const override = scene.overrideMaterial;
  const camLayers = camera.layers.mask;
  const shadows = renderer.shadowMap;
  const shadowsDue = !!shadows?.needsUpdate;
  masked.length = 0;
  try {
    if (shadowsDue) shadows.needsUpdate = false;
    renderer.autoClear = false;
    scene.matrixWorldAutoUpdate = false;
    scene.background = null;
    renderer.clearDepth();
    for (const root of occluders) collectMasks(root);
    if (masked.length) {
      camera.layers.set(MASK);
      scene.overrideMaterial = depthMask;
      renderer.render(scene, camera);
      scene.overrideMaterial = override;
    }
    camera.layers.set(LABELS);
    renderer.render(scene, camera);
  } finally {
    for (let i = 0; i < masked.length; i += 1) masked[i][0].layers.mask = masked[i][1];
    masked.length = 0;
    scene.overrideMaterial = override;
    scene.background = background;
    scene.matrixWorldAutoUpdate = autoUpdate;
    camera.layers.mask = camLayers;
    renderer.autoClear = autoClear;
    if (shadowsDue) shadows.needsUpdate = true;
  }
}
