// Shared model reader and surface finishes. The podium worker uses these
// without loading the hall, station, shuttles or gallery.
import { THREE } from '../../storyboard/rig.js';
import { parse } from '../ships/glb.js';
import { wear as lay, LEVEL } from '../../storyboard/wear/wear.js';

const TILE = 0.7;                                   // metres of surface to one tile of the wear

// A seeded generator, so the wear is the same on every machine and every load.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// A file's bytes: fetched from the bridge in the browser, read from disk under node.
export async function bytesOf(url) {
  if (url.protocol === 'file:') return new Uint8Array((await import('node:fs')).readFileSync(url));
  const got = await fetch(url);
  if (!got.ok) throw new Error(url.pathname + ': ' + got.status);
  return new Uint8Array(await got.arrayBuffer());
}

// A model as parsed, kept to copy from. Its meshes carry only their material's name until a copy
// is painted. Every surface is multiplied by its baked shade; a mesh that came without one is
// left as it is.
export function modelOf(bytes) {
  const root = new THREE.Group();
  for (const node of parse(bytes, (m) => ({ name: m.name ?? '' }))) root.add(node);
  root.traverse((child) => {
    if (!child.isMesh || child.geometry.attributes.color) return;
    const count = child.geometry.attributes.position.count;
    child.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
  });
  return root;
}

// The wear every surface carries, as two tiling pictures: grime and chips that darken the colour,
// and smudges and scratches that dull or polish the shine. Null where there is no canvas to draw
// on (under node's tests).
let WEAR;
export function wear() {
  if (WEAR !== undefined) return WEAR;
  WEAR = null;
  if (typeof document === 'undefined') return WEAR;
  const SIZE = 512;
  const draw = (paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const g = canvas.getContext('2d');
    // Everything is drawn nine times, a tile apart, so what crosses an edge comes back in on the other side.
    const tiled = (x, y, mark) => {
      for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) mark(x + dx, y + dy);
    };
    paint(g, tiled);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1 / TILE, 1 / TILE);
    texture.anisotropy = 4;
    return texture;
  };
  const blot = (g, x, y, r, ink) => {
    const fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, ink);
    fade.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)'));
    g.fillStyle = fade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const tint = draw((g, tiled) => {
    const chance = seeded(770116);
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 46; i += 1) {                // dust and grime, in soft patches
      const [x, y, r, a] = [chance() * SIZE, chance() * SIZE, 30 + chance() * 90, 0.08 + chance() * 0.16];
      tiled(x, y, (px, py) => blot(g, px, py, r, 'rgba(58,50,42,' + a.toFixed(3) + ')'));
    }
    for (let i = 0; i < 26; i += 1) {                // runs of dirt, downward
      const [x, y, w, h, a] = [chance() * SIZE, chance() * SIZE, 1 + chance() * 3, 20 + chance() * 70, 0.08 + chance() * 0.14];
      g.fillStyle = 'rgba(40,34,30,' + a.toFixed(3) + ')';
      tiled(x, y, (px, py) => g.fillRect(px, py, w, h));
    }
    for (let i = 0; i < 420; i += 1) {               // chips and specks
      const [x, y, r, a] = [chance() * SIZE, chance() * SIZE, 0.4 + chance() * 1.3, 0.12 + chance() * 0.3];
      g.fillStyle = 'rgba(30,28,26,' + a.toFixed(3) + ')';
      tiled(x, y, (px, py) => g.fillRect(px, py, r, r));
    }
  });
  tint.colorSpace = THREE.SRGBColorSpace;
  const rough = draw((g, tiled) => {
    const chance = seeded(250577);
    g.fillStyle = 'rgb(196,196,196)';
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 60; i += 1) {                // smudges: some dulled, some rubbed to a polish
      const [x, y, r, dull, a] = [chance() * SIZE, chance() * SIZE, 20 + chance() * 80, chance() < 0.55, 0.1 + chance() * 0.22];
      tiled(x, y, (px, py) => blot(g, px, py, r, (dull ? 'rgba(255,255,255,' : 'rgba(96,96,96,') + a.toFixed(3) + ')'));
    }
    g.lineWidth = 0.7;
    for (let i = 0; i < 260; i += 1) {               // scratches
      const [x, y, turn, far, a] = [chance() * SIZE, chance() * SIZE, chance() * Math.PI, 6 + chance() * 60, 0.25 + chance() * 0.5];
      g.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      tiled(x, y, (px, py) => {
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(turn) * far, py + Math.sin(turn) * far);
        g.stroke();
      });
    }
  });
  WEAR = { tint, rough };
  return WEAR;
}

// The wear at another grain: `tile` metres of surface to one tile (a station's plates are not a
// droid's), each grain's pictures made once.
const GRAINS = new Map();
function grain(tile) {
  const worn = wear();
  if (!worn || tile === TILE) return worn;
  if (!GRAINS.has(tile)) {
    const at = (texture) => {
      const copy = texture.clone();
      copy.repeat.set(1 / tile, 1 / tile);
      copy.needsUpdate = true;
      return copy;
    };
    GRAINS.set(tile, { tint: at(worn.tint), rough: at(worn.rough) });
  }
  return GRAINS.get(tile);
}

// Whether a photographed surface can be laid on here: there is a page to load its pictures in, and
// the graphics level draws them. Where not, a surface keeps the scuffs drawn above.
const LAID = LEVEL !== 'low' && typeof globalThis.document?.createElementNS === 'function';

// The hangar's own wear (storyboard/wear/wear.js, not the scuffs above), in the name, the dirt and
// the bare metal the grand ramps have (deck.js, which gives the name its fill). One set of
// switches for every paint, so they all draw with one program.
const HANGAR = { ship: 'hangar', ahead: 0, chips: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C', scale: 0.5, grime: 0.4, relief: 0.12, spread: 0.2, fill: 1.5 };

// A photographed surface (`how`: wear's set, setScale, setStrength and the rest) laid on a finished
// material in place of its scuffs, once. The material itself is given back, so all it is on wears it.
export function photograph(material, how) {
  if (!LAID || material.userData.wear) return material;
  if (material.userData.scuffed !== undefined) {
    material.map = null;
    material.roughnessMap = null;
    material.roughness = material.userData.scuffed;
  }
  return lay(material, { ...HANGAR, ...how });
}

// The surface each of bay.glb's paints has: worktops and the nozzle are brushed metal, tools
// and fittings the same rubbed bright, what is sprayed is scuffed steel under its paint, the
// thruster's skin and the crates are moulded.
const sprayed = { set: 'steel', setScale: 0.9, setStrength: [0.9, 1, 0.8] };
const brushed = { set: 'metal', setScale: 0.7, setStrength: [1.1, 0.8, 1], grime: 0.3 };
const polished = { ...brushed, setStrength: [0.9, 0.25, 0.8], grime: 0.15, relief: 0.06, spread: 0.1 };
const moulded = { set: 'plastic', setScale: 0.35, setStrength: [1, 1, 1], grime: 0.45 };
export const BAY_SURFACES = {
  body: sprayed, frame: sprayed, case: sprayed, yellow: sprayed, blue: sprayed,
  top: brushed, heat: brushed, steel: polished, brass: polished,
  hull: moulded, crate_grey: moulded, crate_green: moulded, crate_tan: moulded, crate_blue: moulded,
};

// A lit surface: its colour, how rough and how much a metal it is, how brightly the hangar
// (`shine`, the deck's reflection map) shows in it, and a little of its own colour given off (the
// middle of the deck is dim, and what crosses it should not sink into the floor; nothing that
// stands in the hall for good has it). plain leaves the scuffs off it; tile is their grain in
// metres; photo a photographed surface in their place, where one can be laid (photograph).
export function finish(color, shine, { rough = 0.5, metal = 0, mirror = 1, glow = 0, plain = false, tile = TILE, photo = null } = {}) {
  const worn = plain || (photo && LAID) ? null : grain(tile);
  const material = new THREE.MeshStandardMaterial({ color, roughness: worn ? Math.min(1, rough / 0.77) : rough, metalness: metal, envMap: shine, envMapIntensity: mirror, vertexColors: true });
  if (glow) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity = glow;
  }
  if (worn) {
    material.map = worn.tint;
    material.roughnessMap = worn.rough;
    material.userData.scuffed = rough;
  }
  return photo ? photograph(material, photo) : material;
}

// Something lit: its own colour whatever the light.
export function lamp(color) {
  return new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });
}
