// A ship's hull as Blender models it: world/ships/<id>/hull.glb, written by a Blender script in
// the ship's folder (world/ships/blender/README.md says how), read here into the ship's group.
// The model is a tree of named nodes, each on the pivot it turns about, and every mesh carries
// only its material's name; the ship says how each name is painted. The paints are those of every
// Blender model in the page (world/blender/models.js): surfaces lit as real ones are, the hangar
// mirrored in the metal, and the shade the hull casts on itself, baked by Blender onto every
// vertex. Over them goes a wear at a ship's scale: an even paint with faint tone shifts and fine
// specks, seen from metres away, not the droids' grime seen at arm's length. Works the same in the
// browser and under node.
//
//   const BYTES = await read(new URL('./<id>/hull.glb', import.meta.url));   // once, as the ship's module loads
//   const made = hull(g, BYTES, { hull: m.hull, steel: { color: '#8A9099', kind: 'metal' } });
//   legs(made, { gear_nose: [0, 1.1, 4.2], gear_left: null });            // landing legs that fold
//   grounded(made, ['chocks']);                                            // what stays on the berth
//   return { ramp: made.nodes.ramp, canopy: made.nodes.canopy };
import { THREE } from '../../storyboard/rig.js';
import { bytesOf, modelOf, finish, seeded } from '../blender/materials.js';
import { leg, ground } from './stock.js';

let HALL = null;                                    // the hangar as polished metal mirrors it, once the deck has made it
const SHINING = new Set();                          // every lit paint made here, to be handed the hangar when it comes
const MODELS = new WeakMap();                       // each model's bytes, parsed once and copied from
const MADE = new WeakMap();                         // each short description's material, made once
const WARNED = new Set();                           // material names already reported as having no paint
const PLAIN = { color: '#9AA0A8', kind: 'paint' };  // what a material name with no paint is drawn as

// The deck hands over its reflection map (deck.js buildDeck, as it does for the droids), and
// every hull read here shows the hangar in its metal from then on, made before or after.
export function mirrored(texture) {
  HALL = texture;
  for (const material of SHINING) {
    material.envMap = texture;
    material.needsUpdate = true;
  }
}

// A model's bytes, read once as the ship's module loads: fetched from the bridge in the browser,
// read from disk under node, and kept as they came (compressed: glb.js parse() decodes them).
// `url` is a URL, made from the ship file's own import.meta.url.
export async function read(url) {
  return bytesOf(url instanceof URL ? url : new URL(url));
}

// What each kind of short description is drawn as: [rough, metal, mirror, glow, plain].
const KINDS = {
  paint: [0.55, 0, 0.5, 0.03, false],               // painted plating, evenly worn
  metal: [0.55, 1, 0.55, 0.04, false],              // bare metal, satin: the hangar soft in it, never a mirror band
  dark: [0.78, 0, 0.4, 0, true],                    // vents, gaps, rubber, black wells
  glass: [0.2, 0, 0.45, 0, true],                   // ports and canopies, dark: a soft sheen, not a lens
};
const LAMP = 0.75;                                  // a lamp's strength: its colour times this, toned as the rest of the scene is
const GRAIN = 1;                                    // metres of hull to one tile of the ship-scale wear

// The ship-scale wear, as two tiling pictures a metre across (two millimetres a pixel): faint tone
// shifts and fine specks that darken the colour by a few hundredths at most, and a faint grain of
// smudges and hairline scratches in the shine. Grime is left to the baked shade. Null where there
// is no page to draw in (under node).
let SKIN;
function skin() {
  if (SKIN !== undefined) return SKIN;
  SKIN = null;
  if (typeof window === 'undefined' || typeof document === 'undefined') return SKIN;
  const SIZE = 512;
  const draw = (paint) => {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const g = canvas.getContext('2d');
    // Drawn nine times, a tile apart, so what crosses an edge comes back in on the other side.
    const tiled = (x, y, mark) => {
      for (const dx of [-SIZE, 0, SIZE]) for (const dy of [-SIZE, 0, SIZE]) mark(x + dx, y + dy);
    };
    paint(g, tiled);
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    return texture;
  };
  const blot = (g, x, y, r, ink, a) => {
    const fade = g.createRadialGradient(x, y, 0, x, y, r);
    fade.addColorStop(0, 'rgba(' + ink + ',' + a.toFixed(3) + ')');
    fade.addColorStop(1, 'rgba(' + ink + ',0)');
    g.fillStyle = fade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const tint = draw((g, tiled) => {
    const chance = seeded(91733);
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 22; i += 1) {                // tone shifts across the plating, barely there
      const [x, y, r, a] = [chance() * SIZE, chance() * SIZE, 60 + chance() * 120, 0.012 + chance() * 0.016];
      tiled(x, y, (px, py) => blot(g, px, py, r, '86,90,96', a));
    }
    for (let i = 0; i < 160; i += 1) {               // small soft marks, a centimetre or two
      const [x, y, r, a] = [chance() * SIZE, chance() * SIZE, 3 + chance() * 7, 0.015 + chance() * 0.03];
      tiled(x, y, (px, py) => blot(g, px, py, r, '70,73,78', a));
    }
    for (let i = 0; i < 360; i += 1) {               // specks
      const [x, y, r, a] = [chance() * SIZE, chance() * SIZE, 0.6 + chance() * 1.2, 0.04 + chance() * 0.07];
      g.fillStyle = 'rgba(60,62,66,' + a.toFixed(3) + ')';
      tiled(x, y, (px, py) => g.fillRect(px, py, r, r));
    }
  });
  tint.colorSpace = THREE.SRGBColorSpace;
  const rough = draw((g, tiled) => {
    const chance = seeded(40211);
    g.fillStyle = 'rgb(235,235,235)';
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 70; i += 1) {                // smudges, some dulled, some rubbed smooth
      const [x, y, r, dull, a] = [chance() * SIZE, chance() * SIZE, 6 + chance() * 24, chance() < 0.5, 0.03 + chance() * 0.05];
      tiled(x, y, (px, py) => blot(g, px, py, r, dull ? '255,255,255' : '150,150,150', a));
    }
    g.lineWidth = 0.6;
    for (let i = 0; i < 140; i += 1) {               // hairline scratches
      const [x, y, turn, far, a] = [chance() * SIZE, chance() * SIZE, chance() * Math.PI, 4 + chance() * 30, 0.08 + chance() * 0.12];
      g.strokeStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      tiled(x, y, (px, py) => {
        g.beginPath();
        g.moveTo(px, py);
        g.lineTo(px + Math.cos(turn) * far, py + Math.sin(turn) * far);
        g.stroke();
      });
    }
  });
  SKIN = { tint, rough, grains: new Map() };
  return SKIN;
}

// The ship-scale wear at `tile` metres to a tile, each grain's pictures made once.
function skinAt(tile) {
  const worn = skin();
  if (!worn) return null;
  if (!worn.grains.has(tile)) {
    const at = (texture) => {
      const copy = texture.clone();
      copy.repeat.set(1 / tile, 1 / tile);
      copy.needsUpdate = true;
      return copy;
    };
    worn.grains.set(tile, { tint: at(worn.tint), rough: at(worn.rough) });
  }
  return worn.grains.get(tile);
}

// The three material for one entry of `paints`: a material the ship already has, or a short
// description { color, rough, metal, kind, mirror, glow, tile, wear }, kind one of paint, metal,
// glass, lamp and dark (paint if it is left out). wear is 'clean' (the ship-scale wear, the
// default), 'worn' (the droids' heavier grime and chips, at `tile` metres) or 'none'. Glass may
// be see-through: { kind: 'glass', clear: true, color, opacity } (a tint, 0.15 opaque unless
// given). A lamp is { kind: 'lamp', color, bright } (bright 0.75 unless given: lower dims it). A
// lit, solid, unpictured material of the ship's (m.hull, m.plate, m.accent) is drawn in its
// colour, roughness and metal as the short descriptions are; any other (a lamp, see-through
// glass, a drawn livery) is drawn as it is.
function materialOf(paint, tile, wear) {
  if (MADE.has(paint)) return MADE.get(paint);
  if (paint?.isMaterial) {
    if (!paint.isMeshStandardMaterial || paint.transparent || paint.map) return paint;
    const metal = paint.metalness >= 0.5;
    return MADE.set(paint, materialOf({ color: '#' + paint.color.getHexString(), rough: paint.roughness, metal: paint.metalness, kind: metal ? 'metal' : 'paint' }, tile, wear)).get(paint);
  }
  const kind = paint.kind ?? 'paint';
  let material = null;
  if (kind === 'lamp') {
    material = new THREE.MeshBasicMaterial({ color: new THREE.Color(paint.color ?? '#EAF4FF').multiplyScalar(paint.bright ?? LAMP), fog: false });
  } else if (kind === 'glass' && paint.clear) {
    material = new THREE.MeshStandardMaterial({ color: paint.color ?? '#A8C4D6', roughness: paint.rough ?? 0.08, metalness: 0, envMap: HALL, envMapIntensity: paint.mirror ?? 0.35, transparent: true, opacity: paint.opacity ?? 0.15, depthWrite: false, side: THREE.DoubleSide });
    SHINING.add(material);
  } else {
    const [rough, metal, mirror, glow, plain] = KINDS[kind] ?? KINDS.paint;
    const how = paint.wear ?? wear ?? 'clean';
    const options = { rough: paint.rough ?? rough, metal: paint.metal ?? metal, mirror: paint.mirror ?? mirror, glow: paint.glow ?? glow };
    if (plain || how !== 'worn') {
      material = finish(paint.color ?? '#9AA0A8', HALL, { ...options, plain: true });
      const worn = !plain && how === 'clean' ? skinAt(paint.tile ?? tile ?? GRAIN) : null;
      if (worn) {
        material.map = worn.tint;
        material.roughnessMap = worn.rough;
        material.roughness = Math.min(1, options.rough / 0.92);  // the shine's grain averages 0.92
        material.userData.worn = true;
      }
    } else {
      material = finish(paint.color ?? '#9AA0A8', HALL, { ...options, tile: paint.tile ?? tile });
    }
    SHINING.add(material);
  }
  material.name = kind;
  material.userData.kind = kind;
  MADE.set(paint, material);
  return material;
}

// Lamps and glass neither cast nor take shadows; everything else does both.
function shadowed(material) {
  const kind = material.userData.kind;
  if (kind === 'lamp' || kind === 'glass') return false;
  return !(material.isMeshBasicMaterial || material.transparent);
}

// Fills the ship's group `g` with the hull in `bytes` (from read()). `paints` maps each
// material name in the model to how it is drawn (see materialOf); a name it does not hold is
// drawn with `paints.other` if there is one, else as plain grey paint, and is reported once in
// the browser. options: scale (the model's size, 1 for metres as Blender wrote them), wear (every
// paint's wear unless it says its own: 'clean', the default, 'worn' or 'none'), tile (metres of
// surface to one tile of the wear: 1 for clean, 0.7 for worn, unless given). Gives back { root, nodes }: the model's
// own group inside g, and every named node of it by its name, on its pivot, to be turned and
// moved as a code-built part is.
export function hull(g, bytes, paints, { scale = 1, tile, wear = 'clean' } = {}) {
  if (!MODELS.has(bytes)) MODELS.set(bytes, modelOf(bytes));
  const root = MODELS.get(bytes).clone(true);
  root.name = 'hull.glb';
  root.scale.setScalar(scale);
  g.add(root);
  const other = paints.other ?? PLAIN;
  const nodes = {};
  root.traverse((child) => {
    if (child !== root && child.name && !(child.name in nodes)) nodes[child.name] = child;
    if (!child.isMesh) return;
    const name = child.material.name;
    child.userData.surface = { node: child.name, paint: name, geometry: child.geometry };   // which of the model's surfaces it is, for its far version (far.js)
    let paint = paints[name];
    if (!paint) {
      paint = other;
      if (typeof window !== 'undefined' && !WARNED.has(name)) {
        WARNED.add(name);
        console.warn('hull.glb: no paint for material ' + JSON.stringify(name) + ', drawn as paints.other');
      }
    }
    child.material = materialOf(paint, tile, wear);
    child.castShadow = shadowed(child.material);
    child.receiveShadow = child.castShadow;
  });
  return { root, nodes };
}

function named(made, name) {
  const node = made.nodes[name];
  if (!node) throw new Error('hull.glb has no node ' + name);
  return node;
}

// The landing legs, by their nodes' names, each put in a group made by stock.js leg() so it folds
// up into the hull as the ship lifts (contract.md, "What it stands on"). `which` is a list of
// names, or { name: into } where into is the point [x, y, z] in the ship's coordinates the leg
// folds into (null: the middle of its own top). Gives back the legs' groups, by name.
export function legs(made, which) {
  const list = Array.isArray(which) ? which.map((name) => [name, null]) : Object.entries(which);
  const groups = {};
  for (const [name, into] of list) {
    const node = named(made, name);
    const group = leg(node.parent, into ?? undefined);
    group.name = 'leg:' + name;
    group.add(node);                                // the group sits on the node's parent unmoved, so the node stays where it was
    groups[name] = group;
  }
  return groups;
}

// What stays on the berth when the ship leaves (a cradle, chocks, a ladder), by its nodes' names,
// each put in a group made by stock.js ground(). Gives back the groups, by name.
export function grounded(made, names) {
  const groups = {};
  for (const name of names) {
    const node = named(made, name);
    const group = ground(node.parent);
    group.name = 'ground:' + name;
    group.add(node);
    groups[name] = group;
  }
  return groups;
}
