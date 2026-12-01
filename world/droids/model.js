// The crew's two droids as Blender builds them: astromech.py and protocol.py beside this file
// write astromech.glb and protocol.glb (their parts are in astromech_parts/ and protocol_parts/,
// to the measures there). Each model is a tree of named nodes on the pivots they turn about; this
// file reads the two once, hands out a copy for each of the crew that shares their geometry, and
// paints every material by its name: the shell and the panels in the droid's own two colours,
// the bare metal, the glass and the lamps the same on all of them. The shapes are smooth and
// bevelled, so they are lit as real surfaces are, with the hangar mirrored in the metal (the
// deck's own reflection map), a grain of scuffs and grime over the paint, and the shade a droid
// casts on itself, which Blender bakes onto every vertex (kit.py shade_in).
import { THREE } from '../../storyboard/rig.js';
import { parse } from '../ships/glb.js';

export const LEAN = (18 * Math.PI) / 180;           // how far an astromech's body leans back when it rolls on three legs
const TUCK = 0.2;                                   // how far its centre leg is drawn up into the skirt when it stands on two
const LAMP = '#EAF4FF';                             // every lamp and lit eye: plain white, never a state colour
const TILE = 0.7;                                   // metres of surface to one tile of the wear
let HALL = null;                                    // the hangar as polished metal mirrors it, once the deck has made it

// The deck hands over its reflection map (deck.js buildDeck), and every droid made after that
// shows the hangar in its metal.
export function mirrored(texture) {
  HALL = texture;
}

// A model's bytes, read once as this module loads: fetched from the bridge in the browser, read
// from disk under node.
async function read(name) {
  const url = new URL('./' + name + '.glb', import.meta.url);
  return url.protocol === 'file:'
    ? new Uint8Array((await import('node:fs')).readFileSync(url))
    : new Uint8Array(await (await fetch(url)).arrayBuffer());
}

const BYTES = { astromech: await read('astromech'), protocol: await read('protocol') };
const MODELS = {};

// The model as parsed, kept to copy from. Its meshes carry only their material's name until a
// copy is painted.
function model(kind) {
  if (!MODELS[kind]) {
    const root = new THREE.Group();
    for (const node of parse(BYTES[kind], (m) => ({ name: m.name ?? '' }))) root.add(node);
    // Every surface is multiplied by its baked shade; a mesh that came without one is left as it is.
    root.traverse((child) => {
      if (!child.isMesh || child.geometry.attributes.color) return;
      const count = child.geometry.attributes.position.count;
      child.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3));
    });
    MODELS[kind] = root;
  }
  return MODELS[kind];
}

// A seeded generator, so the wear is the same on every machine and every load.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// The wear every surface carries, as two tiling pictures: grime and chips that darken the colour,
// and smudges and scratches that dull or polish the shine. Null where there is no canvas to draw
// on (under node's tests).
let WEAR;
function wear() {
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

// A lit surface: its colour, how rough and how much a metal it is, how brightly the hangar shows
// in it, and a little of its own colour given off (the middle of the deck is dim, and a droid that
// crosses it should not sink into the floor). plain leaves the wear off it.
function finish(color, shine, { rough = 0.5, metal = 0, mirror = 1, glow = 0, plain = false } = {}) {
  const worn = plain ? null : wear();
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

function lamp() {
  return new THREE.MeshBasicMaterial({ color: LAMP, fog: false, toneMapped: false });
}

// What every droid of a kind shares, made once for each reflection map.
const COMMON = new Map();
function common(shine) {
  if (!COMMON.has(shine)) {
    COMMON.set(shine, {
      metal: finish('#AEB3BA', shine, { rough: 0.4, metal: 1, mirror: 1.2 }),
      dark: finish('#0C0D10', shine, { rough: 0.78, plain: true }),
      lens: finish('#040506', shine, { rough: 0.05, mirror: 1.6, plain: true }),
      lamp: lamp(),
      hose: finish('#B8792A', shine, { rough: 0.66, glow: 0.05 }),
      joint: finish('#2C2E33', shine, { rough: 0.48, metal: 0.85, mirror: 1.1 }),
      wire_a: finish('#8E2A22', shine, { rough: 0.6, glow: 0.08, plain: true }),
      wire_b: finish('#D8D2C4', shine, { rough: 0.6, glow: 0.05, plain: true }),
    });
  }
  return COMMON.get(shine);
}

// A copy of a model with every mesh painted: by its material's name, or as the shell.
function dressed(kind, paints, shell) {
  const frame = model(kind).clone(true);
  frame.traverse((child) => {
    if (child.isMesh) child.material = paints[child.material.name] ?? shell;
  });
  frame.updateMatrixWorld(true);
  return frame;
}

function named(frame, kind, name) {
  const found = frame.getObjectByName(name);
  if (!found) throw new Error('the ' + kind + ' model has no ' + name);
  return found;
}

function blend(a, b, share) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), share).getHexString();
}

// An astromech in its two colours: the painted shell and the panels on it. Its dome is bare
// metal, darker on a dark droid. Front is +z; it stands 1.09 before scaling. Gives back the
// nodes the crew poses: the body that leans about the shoulders, the dome that turns on it (as
// head), the outer legs and their feet (its right first), and the centre leg that comes out of
// the skirt; and, as own, the paints that are this droid's alone.
export function astromech(hull, accent, shine = HALL) {
  const dark = new THREE.Color(hull).getHSL({}).l < 0.4;
  const shell = finish(hull, shine, { rough: 0.55, mirror: 0.7, glow: 0.035 });
  const paints = {
    ...common(shine),
    hull: shell,
    accent: finish(accent, shine, { rough: 0.36, metal: 0.4, mirror: 1, glow: 0.05 }),
    dome: finish(dark ? blend('#C6CACF', hull, 0.6) : '#C6CACF', shine, { rough: 0.34, metal: 1, mirror: 1.35 }),
  };
  const frame = dressed('astromech', paints, shell);
  const root = new THREE.Group();
  root.add(frame);
  const part = (name) => named(frame, 'astromech', name);
  const legs = ['right', 'left'].map((side) => ({ leg: part('leg_' + side), foot: part('foot_' + side) }));
  const centre = { leg: part('leg_centre'), foot: part('foot_centre') };
  const shoulder = legs[0].leg.position.y;
  centre.rest = centre.leg.position.y;
  centre.ankle = new THREE.Vector3().addVectors(centre.leg.position, centre.foot.position);  // from the shoulders, in the body's own frame
  centre.sole = shoulder + centre.ankle.y - new THREE.Box3().setFromObject(centre.foot).min.y;  // the sole under its ankle
  return { root, frame, head: part('dome'), body: part('body'), legs, centre, shoulder, reach: -legs[0].foot.position.y, own: [shell, paints.accent, paints.dome] };
}

// Stands an astromech between upright on two legs (lean 0) and rolling on three (lean 1): the
// body goes back about the shoulders, the outer legs trail and their feet stay flat, the whole
// droid comes down as the legs slope, and the centre leg comes out of the skirt until its foot
// is flat on the floor ahead. Gives back how far the droid has come down.
export function stance(droid, lean) {
  const { centre, shoulder, reach } = droid;
  const turn = LEAN * lean;
  const drop = reach * (1 - Math.cos(turn));
  droid.body.rotation.x = -turn;
  for (const { leg, foot } of droid.legs) {
    leg.rotation.x = turn;
    foot.rotation.x = -turn;
  }
  // How far out along the body's axis the centre ankle must be for its sole to meet the floor.
  const out = centre.ankle.y - (centre.sole - (shoulder - drop) - centre.ankle.z * Math.sin(turn)) / Math.cos(turn);
  centre.leg.position.y = centre.rest - out * lean + TUCK * (1 - lean);
  centre.leg.visible = lean > 0.02;
  centre.foot.rotation.x = turn;
  return drop;
}

// A protocol droid in its two colours: its plating, and the odd shin. painted makes the plating
// paint, not polished metal. Front is +z; it stands 1.75 before scaling. Gives back the nodes
// the crew poses: the torso that bows about the hips, the head, each leg's hip and knee and each
// arm's shoulder and elbow (its right first), where its hands hang under the elbows, and, as own,
// the paints that are this droid's alone.
export function protocol(plate, accent, painted = false, shine = HALL) {
  const shell = painted
    ? finish(plate, shine, { rough: 0.45, mirror: 0.8, glow: 0.035 })
    : finish(plate, shine, { rough: 0.26, metal: 1, mirror: 1.45, glow: 0.05 });
  const paints = { ...common(shine), plate: shell, accent: finish(accent, shine, { rough: 0.3, metal: 1, mirror: 1.35, glow: 0.04 }) };
  const frame = dressed('protocol', paints, shell);
  const root = new THREE.Group();
  root.add(frame);
  const part = (name) => named(frame, 'protocol', name);
  const legs = ['right', 'left'].map((side) => ({ hip: part('leg_' + side), knee: part('shin_' + side) }));
  const arms = ['right', 'left'].map((side) => ({ shoulder: part('arm_' + side), elbow: part('forearm_' + side) }));
  const elbow = arms[1].elbow;
  const hand = new THREE.Box3().setFromObject(elbow).min.y - elbow.getWorldPosition(new THREE.Vector3()).y;
  return { root, frame, head: part('head'), torso: part('torso'), legs, arms, hand, hip: legs[0].hip.position.y, own: [shell, paints.accent] };
}
