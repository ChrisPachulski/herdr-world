// What the rooms of the Enterprise share: the colours and words of a session's state as the rest
// of the world shows them, the ship's lettering, the finds the owner has made aboard (remembered
// in this browser where it can), and red alert as the rooms below the bridge show it: alert
// panels that flash and the room's lamps turned toward red while a session of the space is waiting
// on the owner (drive.cloister).
import { THREE, basic, box, std } from '../../../storyboard/rig.js';

export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const FACE = '"Eurostile", "Microgramma", "Futura", "Avenir Next Condensed", "Arial Narrow", sans-serif';
export const EMPTY = ['No space yet:', 'press Shift N'];

// The sessions, whoever needs the owner first.
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));

// A key string for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

///////////////
// Finds
///////////////

// The finds made aboard, by id, kept in this browser where it can keep anything. A browser that
// keeps nothing still counts them for as long as the page is open.
const KEEP = 'herdr-world:enterprise:found';
let made = null;

export function finds() {
  if (made) return made;
  made = new Set();
  try {
    const kept = JSON.parse(globalThis.window?.localStorage?.getItem(KEEP) ?? '[]');
    if (Array.isArray(kept)) for (const id of kept) made.add(id);
  } catch {
    // nothing kept, or nothing can be
  }
  return made;
}

// Mark a find made; true the first time.
export function found(id) {
  const all = finds();
  if (all.has(id)) return false;
  all.add(id);
  try {
    globalThis.window?.localStorage?.setItem(KEEP, JSON.stringify([...all]));
  } catch {
    // kept for this visit only
  }
  return true;
}

// A number kept in this browser by name (where a find has got to), or `fallback`.
export function recall(name, fallback = 0) {
  try {
    const v = Number(globalThis.window?.localStorage?.getItem(`herdr-world:enterprise:${name}`));
    return Number.isFinite(v) && globalThis.window?.localStorage?.getItem(`herdr-world:enterprise:${name}`) !== null ? v : fallback;
  } catch {
    return fallback;
  }
}

export function keep(name, value) {
  try {
    globalThis.window?.localStorage?.setItem(`herdr-world:enterprise:${name}`, String(value));
  } catch {
    // kept for this visit only
  }
}

// A small thing to find: a group named for picking, with a box no one sees round it that makes
// it easier to point at.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const unseen = new THREE.MeshBasicMaterial({ visible: false });
export function findable(parent, name, at, reach = [0.2, 0.12, 0.2], turn = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(...at);
  group.rotation.y = turn;
  parent.add(group);
  const proxy = new THREE.Mesh(REACH, unseen);
  proxy.scale.set(...reach);
  proxy.position.y = reach[1] / 2;
  group.add(proxy);
  return group;
}

// An unseen box round a small control, so it is easier to point at.
export function hitBox(parent, name, w, h, d, x, y, z, turn = 0) {
  const mesh = new THREE.Mesh(REACH, unseen);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

///////////////
// Soft edges
///////////////

// Kept under the kit's name for the rooms that took them from here; they are every ship's now.
export { smoothed, roundedBox } from '../../../storyboard/wear/round.js';

///////////////
// Red alert
///////////////

const ALERT = new THREE.Color('#FF2A1E');
const DIM = new THREE.Color('#7A1A12');
const LIT = new THREE.Color('#FF3A24');
const REST = '#3A0D0A';

// A room's red alert: the lamps it turns toward red, and one material for its alert panels.
export function alarm(lamps) {
  return {
    lamps: lamps.map((light) => ({ light, white: light.color.clone(), power: light.intensity })),
    material: basic(REST),
    level: -1,
  };
}

// An alert panel: a dark red lamp box, lit while the alert is on.
export function alertPanel(parent, alert, w, h, x, y, z, turn = 0) {
  const panel = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), alert.material);
  panel.position.set(x, y, z);
  panel.rotation.y = turn;
  parent.add(panel);
  return panel;
}

// Every frame: the panels flash and the lamps pulse red while `on`, and are put back when it is not.
// Only a change of level touches the lamps.
const mixed = new THREE.Color();
export function flash(alert, t, on) {
  if (!alert) return;
  const pulse = on ? 0.5 + 0.5 * Math.max(0, Math.sin(t * Math.PI * 1.6)) : 0;
  const level = on ? Math.round(pulse * 16) : -1;
  if (level === alert.level) return;
  alert.level = level;
  for (const { light, white, power } of alert.lamps) {
    light.color.copy(on ? mixed.copy(white).lerp(ALERT, 0.75) : white);
    light.intensity = power * (on ? 0.3 + 0.45 * pulse : 1);
  }
  alert.material.color.copy(on ? mixed.copy(DIM).lerp(LIT, pulse) : mixed.set(REST));
}

// Shared finish for the Kelvin rooms. Keep diffuse materials varied by use and put spill at
// the fixtures that motivate it.
export const HULL_PAINT = { hull: '#BCC4C8', plate: '#9BA6AC', dark: '#303D47', rough: 0.47, metal: 0.26 };
export const KELVIN_PAINT = {
  porcelain: '#D7DDD9',
  alloy: '#A8B4BB',
  graphite: '#202B33',
  teak: '#51312F',
  deck: '#192025',
  teal: '#77DCF5',
  white: '#E5F7FF',
  amber: '#FFBA6B',
  red: '#F45235',
};

export function kelvinMaterials() {
  const p = KELVIN_PAINT;
  return {
    porcelain: std(p.porcelain, { rough: 0.3, flat: false }),
    alloy: std(p.alloy, { rough: 0.33, metal: 0.48, flat: false }),
    graphite: std(p.graphite, { rough: 0.52, metal: 0.19 }),
    deck: std(p.deck, { rough: 0.27, metal: 0.12 }),
    wood: std(p.teak, { rough: 0.36 }),
    frosting: basic('#A7D5DB', { opacity: 0.24, depthWrite: false, side: THREE.DoubleSide }),
    white: basic(p.white),
    teal: basic(p.teal),
    amber: basic(p.amber),
    red: basic(p.red),
  };
}

// A bar of light in an alloy housing, running along the local y axis.
export function lightBar(parent, mats, at, length, turn = 0) {
  const fitting = new THREE.Group();
  fitting.position.set(...at);
  fitting.rotation.z = turn;
  parent.add(fitting);
  box(fitting, 0.12, length + 0.06, 0.055, mats.alloy, 0, 0, 0, false);
  box(fitting, 0.063, length, 0.01, mats.white, 0, 0, 0.03, false);
  return fitting;
}

// What a room's polished metal mirrors (wear.js surroundings): an equirectangular picture of a
// room, a base colour falling from `ceiling` above to `floor` below, a band of lit walls round
// the horizon (`walls`, with `bays` bright panels round it), and lamps as bright spots, each
// [colour as rgb, latitude, longitude count round the room, size]. Made the first time a worn
// material asks for it, so never under Node.
const FAINT = 40;                                   // a lamp this many of its sizes off adds under a 10^16th of its light: nothing a half float can hold
export function mirrorRoom({ ceiling = [0.02, 0.02, 0.02], floor = [0.01, 0.01, 0.01], walls = [0.2, 0.2, 0.2], bays = 8, lamps = [] }) {
  return () => {
    const [w, h] = [256, 128];
    const data = new Uint16Array(w * h * 4);
    const spots = lamps.flatMap(([ink, lat, count, size]) => Array.from({ length: count }, (_, i) => {
      const lon = ((i + 0.5) / count) * 2 * Math.PI;
      return { ink, size, d: [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)] };
    }));
    for (let j = 0; j < h; j += 1) {
      const lat = ((j + 0.5) / h - 0.5) * Math.PI;
      const near = spots.filter(({ size, d: l }) => (Math.sin(lat) - l[1]) ** 2 <= size * FAINT);
      for (let i = 0; i < w; i += 1) {
        const lon = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
        const d = [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
        const k = 0.5 + 0.5 * d[1];
        const band = Math.exp(-(((d[1] - 0.12) / 0.18) ** 2)) * (0.35 + 0.65 * Math.max(0, Math.sin(lon * bays)) ** 4);
        const rgb = [0, 1, 2].map((c) => floor[c] + (ceiling[c] - floor[c]) * k + walls[c] * band);
        for (const { ink, size, d: l } of near) {
          const off = (d[0] - l[0]) ** 2 + (d[1] - l[1]) ** 2 + (d[2] - l[2]) ** 2;
          if (off > size * FAINT) continue;
          const s = Math.exp(-off / size);
          for (let c = 0; c < 3; c += 1) rgb[c] += ink[c] * s;
        }
        rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat(v); });
        data[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
      }
    }
    const texture = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
    texture.mapping = THREE.EquirectangularReflectionMapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  };
}
