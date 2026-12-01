// Models made in Blender, as the page reads them. build.py beside this file writes one .glb for
// each set of things (bay.glb: what stands in a crew bay; hall.glb: the podium and the stores'
// face; station.glb: the station outside the glass; craft.glb: its shuttle and the rocks of a
// belt), each a tree of named nodes whose meshes carry only their material's name. This file
// reads them once as it loads, hands out copies that share their geometry, and holds what every
// such model is painted with: surfaces lit as real ones are, with the hangar mirrored in the
// metal, a grain of scuffs and grime over the paint, and the shade a thing casts on itself, which
// Blender bakes onto every vertex (world/droids/kit.py shade_in). The droids' own two models are
// read by world/droids/model.js, with the paints from here.
import { THREE } from '../../storyboard/rig.js';
import { parse } from '../ships/glb.js';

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

// A lit surface: its colour, how rough and how much a metal it is, how brightly the hangar
// (`shine`, the deck's reflection map) shows in it, and a little of its own colour given off (the
// middle of the deck is dim, and what crosses it should not sink into the floor). plain leaves
// the wear off it; tile is the wear's grain in metres.
export function finish(color, shine, { rough = 0.5, metal = 0, mirror = 1, glow = 0, plain = false, tile = TILE } = {}) {
  const worn = plain ? null : grain(tile);
  const material = new THREE.MeshStandardMaterial({ color, roughness: worn ? Math.min(1, rough / 0.77) : rough, metalness: metal, envMap: shine, envMapIntensity: mirror, vertexColors: true });
  if (glow) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity = glow;
  }
  if (worn) {
    material.map = worn.tint;
    material.roughnessMap = worn.rough;
  }
  return material;
}

// Something lit: its own colour whatever the light.
export function lamp(color) {
  return new THREE.MeshBasicMaterial({ color, fog: false, toneMapped: false });
}

// The sets, read as this module loads. One that is not there yet reads as null, and asking for
// a piece of it says so.
const SETS = {};
for (const name of ['bay', 'hall', 'station', 'craft']) {
  SETS[name] = await bytesOf(new URL('./' + name + '.glb', import.meta.url)).then(modelOf, () => null);
}

export const has = (set) => !!SETS[set];

function setOf(set) {
  if (!SETS[set]) throw new Error('no ' + set + '.glb beside world/blender/models.js: build it with build.py');
  return SETS[set];
}

// A copy of a whole set, every node where Blender left it, sharing the set's geometry.
export function whole(set) {
  return setOf(set).clone(true);
}

// A copy of one named thing of a set, standing on its own origin.
export function piece(set, name) {
  const found = setOf(set).getObjectByName(name);
  if (!found) throw new Error(set + '.glb has no ' + name);
  const copy = found.clone(true);
  copy.position.set(0, 0, 0);
  return copy;
}

// Paints every mesh under root by its material's name; `other` paints a name that is not in paints.
export function paint(root, paints, other = null) {
  root.traverse((child) => {
    if (!child.isMesh) return;
    const name = child.material.name;
    const material = paints[name] ?? other;
    if (!material) throw new Error('no paint for ' + name);
    child.material = material;
  });
  return root;
}
