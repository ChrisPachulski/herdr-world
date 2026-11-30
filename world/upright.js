// Upright names: the one way the hall shows a machine's or a space's name. Each stands on its
// end as a tall, narrow banner, the name running up it, drawn as the fleet board over the podium
// is drawn (wall.js): the same lettering on the same dark ground, a lit rim at its top and its
// foot. It stands beside a ship's nose, hangs high behind a machine's wedge or over a bay's door,
// so it takes no floor that is walked and no width across the view of a ship. In the open hall it
// turns about its upright to face the eye wherever the eye is, grows with the eye's distance as the
// fleet board does (held at its foot), and is drawn over the hulls, droids and props, so nothing
// stands between it and the eye. Under the terrace (in the crew gallery) and in the stores it is
// drawn as anything else is, so it is not seen through their walls. It is drawn only in the main
// view (the LABELS layer), not into the gallery glass's reflections, and it stands aside, with
// its stand or rod, while any ship is flying, so it is never in a flight's way or between a
// camera and the ship it follows (clutter.js leaves it out).
import { THREE, canvasTex, text, fitFont, std, box, cyl } from '../storyboard/rig.js';
import { CZ, RISE, NEAR, STREET } from './bowl.js';
import { T, FACE } from './deck.js';

export const LABELS = 2;                            // the camera layer the banners are drawn on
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
  const map = canvasTex(Math.round(size[0] * ppm), Math.round(size[1] * ppm), (g, w, h) => paintBanner(g, w, h, face));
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
  const unit = { mesh, holder, h, grow };
  mesh.onBeforeRender = (renderer, scene, camera) => faceEye(unit, camera);
  live.add(unit);
  return holder;
}

// Turn a banner to face the camera about its own upright, and size it for the camera's distance.
// Runs as it is drawn, after the world's matrices are set and before its own is used.
function faceEye(unit, camera) {
  const { mesh, holder, h, grow } = unit;
  eye.setFromMatrixPosition(camera.matrixWorld);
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

// A short dark stand under a banner standing on a floor, `foot` metres high.
export function bannerStand(holder, foot) {
  box(holder, 0.5, foot, 0.5, std(T.dark, { rough: 0.5, metal: 0.4 }), 0, -foot / 2, 0, false);
}

// A rod a hung banner hangs by, from `from` to `to` metres over its foot: from its top to the roof.
export function bannerRod(holder, from, to) {
  if (to > from) cyl(holder, 0.05, 0.05, to - from, std(T.dark, { rough: 0.5, metal: 0.4 }), 0, (from + to) / 2, 0, 6, false);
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

// Each frame, before the world is drawn: show the banners or stand them aside (`shown`), and draw
// them over what stands before them while the eye is in the open hall, as anything else otherwise.
// One farther from the eye than the fleet board's ring (`ring`, its group) and seen where the ring
// is, is drawn behind the ring as anything else is, so no name ever covers the board.
export function seeBanners(camera, plan, shown = true, ring = null) {
  eye.setFromMatrixPosition(camera.matrixWorld);
  const open = !!plan && inOpenHall(eye, plan);
  const board = open && ring ? screenRect(corners(spread.setFromObject(ring)), camera) : null;
  const boardAt = board ? spread.getCenter(mid).distanceTo(eye) : 0;
  for (const unit of live) {
    let root = unit.holder;
    while (root.parent) root = root.parent;
    if (!root.isScene) {
      live.delete(unit);
      continue;
    }
    unit.holder.visible = shown;
    const material = unit.mesh.material;
    let test = !(material.userData.onTop && open);
    if (!test && board) {
      const geometry = unit.mesh.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const box = spread.copy(geometry.boundingBox).applyMatrix4(unit.mesh.matrixWorld);
      const own = screenRect(corners(box), camera);
      const behind = box.getCenter(mid).distanceTo(eye) > boardAt;
      test = behind && !!own && own[0] < board[2] && own[2] > board[0] && own[1] < board[3] && own[3] > board[1];
    }
    if (material.depthTest !== test) material.depthTest = test;
  }
}

const spread = new THREE.Box3();
const mid = new THREE.Vector3();
const points = Array.from({ length: 8 }, () => new THREE.Vector3());
const seen = new THREE.Vector3();
function corners(box) {
  for (let i = 0; i < 8; i += 1) points[i].set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z);
  return points;
}

// The rectangle a set of points covers on the screen, [x0, y0, x1, y1] from -1 to 1; null when
// any of them is behind the eye.
function screenRect(list, camera) {
  const rect = [Infinity, Infinity, -Infinity, -Infinity];
  for (const point of list) {
    const p = seen.copy(point).applyMatrix4(camera.matrixWorldInverse);
    if (p.z > -camera.near) return null;
    p.applyMatrix4(camera.projectionMatrix);
    rect[0] = Math.min(rect[0], p.x);
    rect[1] = Math.min(rect[1], p.y);
    rect[2] = Math.max(rect[2], p.x);
    rect[3] = Math.max(rect[3], p.y);
  }
  return rect;
}
