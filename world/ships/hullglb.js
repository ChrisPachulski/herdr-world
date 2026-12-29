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
//
// A paint may be plated: drawn as sheets of real metal, each with a shine of its own, joints cut
// between them ("Plating", below). It is asked for paint by paint:
//
//   hull: { plain: m.hull, plated: { finish: 'painted', sheet: 0.6 } },
import { THREE, canvasTex } from '../../storyboard/rig.js';
import { wear as lay, relief } from '../../storyboard/shipkit.js';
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

// A plated paint without its plating.
const UNPLATED = new WeakMap();                     // a paint whose plain one is a function -> what it made
function plainOf(paint) {
  if (typeof paint.plain !== 'function') return paint.plain ?? paint;
  if (!UNPLATED.has(paint)) UNPLATED.set(paint, paint.plain());
  return UNPLATED.get(paint);
}

// Lamps and glass neither cast nor take shadows; everything else does both.
function shadowed(material) {
  const kind = material.userData.kind;
  if (kind === 'lamp' || kind === 'glass') return false;
  return !(material.isMeshBasicMaterial || material.transparent);
}

///////////////
// Plating
///////////////

// A plated paint is laid in sheets: a photographed metal over the ship's own drawn skin or its flat
// colour, a shine and a slight lean of each sheet's own, dark joints cut between them with their
// rivets, the hangar mirrored in it, and no glow. In a ship's paints it is
//
//   name: { plain, plated: { ... } }
//
// plain is the paint as it is without plating (a material, a short description, or a function that
// makes one, called only when it is wanted): it is what the lowest graphics level and node draw,
// and any node left out of `nodes`. plated takes, all of them optional:
//
//   finish   'weathered' (worn plate under dull paint, the default), 'painted' (clean enamel) or
//            'polished' (bare bright metal); any of a finish's own numbers (FINISHES) may be given
//            beside it, and `photo` for wear's
//   color    the flat colour, where it is not plain's
//   nodes    the model's nodes it is laid on (all that have the paint)
//   sheet    metres of a usual sheet of the default layout (a twelfth of the hull's length)
//   from     how the layout is laid on the hull: 'faces' (each face from the side it looks to),
//            'above', 'side', or 'round' a body along z
//   about    [[x, y, r], ...], the middles and radii of the bodies it goes round
//   layout   the ship's own sheets and lines in place of the default ones ("A layout is", below);
//            false for none: the photograph and the hangar's mirror alone
//   picture  { size: [w, h], draw(pen, w, h, laid), flip, sharp }: a drawn skin over the whole layout, or
//            over the model's own uv where there is no layout. draw may call laid.sheets() and
//            laid.joints() where they belong among its own strokes; else they are laid over it all.
//            flip: drawn with the layout's first measure running right to left; sharp: pixels held to
//            one of the pen's (1)
//   map      a picture ready made, on the model's own uv; false for a paint the ship lays its own on
//   shade    whether the shade baked on the model darkens it (not under a drawn picture)
//
// A ship's own pictures are held to `plating: { budget }` of hull()'s options, 20 MB together unless
// the ship says otherwise and why: past it every one is drawn smaller by the same share. The
// default layout's maps are one set for every ship and are not counted against any (7 MB, and 6
// for each finish in use).
const FINISHES = {
  weathered: { rough: 0.58, metal: 0.36, mirror: 0.8, tint: 0.85, tones: 0.3, bumps: 1.1, lean: 3, below: 0.95, lift: 8, photo: { set: 'panels', setScale: 3.2, setStrength: [0.2, 0, 0.2], grime: 0.25, spread: 0.08, relief: 0.15 } },
  painted: { rough: 0.5, metal: 0.1, mirror: 0.6, tint: 0.95, tones: 0.14, bumps: 0.8, lean: 2, below: 0.95, lift: 5, photo: { set: 'panels', setScale: 2.4, setStrength: [0.08, 0, 0.2], grime: 0.15, spread: 0.06, relief: 0.08 } },
  polished: { rough: 0.42, metal: 0.95, mirror: 1.2, tint: 1.15, tones: 0.2, bumps: 0.9, lean: 4, below: 0.95, lift: 3, photo: { set: 'metal', setScale: 1.4, setStrength: [0.45, 0.25, 0.7], grime: 0.1, spread: 0.05, relief: 0.05 } },
};
const LAID = { ship: 'hangar', ahead: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C', scale: 0.5, chips: 0, fill: 0.6 };
const BUDGET = 20;                                  // megabytes a ship's own plating may hold, its smaller copies counted
const RELIEF = 0.75;                                // the relief's pixels to one of the picture's, along a side
const SHINE = 0.5;                                  // and the shine's
const DENSE = 80;                                   // pixels a metre of a layout with no picture
const INK = { edge: '#8E9AA2', rub: 0.3, core: 0.82 };  // a joint in a drawn picture: its rubbed edges and its dark middle
const share = (k) => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
const weight = (w, h) => (w * h * 4 * 4) / 3 / 1e6; // megabytes of a picture and its smaller copies
let ABLE;                                           // whether photographs are laid here at all: not at the lowest graphics level, nor under node
const able = () => (ABLE ??= !!lay(new THREE.MeshStandardMaterial(), { ...LAID, ...FINISHES.weathered.photo }).userData.wear);

// The default layout, SPAN sheets square and repeating: rows of sheets of differing lengths, their
// ends staggered, a row of rivets either side of every joint.
const SPAN = 6;
function sheetsAnywhere() {
  const [sheets, lines, rivets] = [[], [], []];
  const rows = [1.1, 0.9, 1.25, 0.8, 1.05, 0.9];
  let b = 0;
  rows.forEach((tall, r) => {
    const cuts = [share(r * 5 + 1) * 1.6];
    while (cuts.at(-1) < cuts[0] + SPAN - 2.2) cuts.push(cuts.at(-1) + 1.1 + share(r * 13 + cuts.length * 7) * 1.1);
    cuts.push(cuts[0] + SPAN);
    for (let i = 0; i < cuts.length - 1; i += 1) {
      const [a0, a1] = [cuts[i], cuts[i + 1]];
      sheets.push({ points: [[a0, b], [a1, b], [a1, b + tall], [a0, b + tall]], k: r * 31 + i * 7 + 3 });
      lines.push([[a0, b], [a0, b + tall]]);
      for (let v = b + 0.1; v < b + tall - 0.05; v += 0.1) rivets.push([a0 - 0.05, v], [a0 + 0.05, v]);
    }
    lines.push([[0, b], [SPAN, b]]);
    for (let u = 0.05; u < SPAN; u += 0.1) rivets.push([u, b + 0.05], [u, b + tall - 0.05]);
    b += tall;
  });
  return { a: [0, SPAN], b: [0, SPAN], sheets, lines, rivets, wraps: true };
}

// A layout is { a: [a0, a1], b: [b0, b1], sheets, lines, joints, raised, rivets, dull, mirrored },
// in metres: across and along the hull from above ([x, z]), along and up it from the side ([z, y]).
// sheets: [{ points, k }], each a closed outline and a number of its own; lines and joints: rows of
// points, the main seams and the fainter ones; raised: outlines of plates standing proud; rivets:
// points; dull: [a, b, r], where soot takes the shine off. mirrored: the two halves across `a` are
// alike, so half is drawn and held. gathered() makes
// such rows of a ship's own drawing functions, which hand each line to `line`.
export function gathered(...drawings) {
  const lines = [];
  for (const drawing of drawings) drawing((points, close = false) => lines.push(close ? [...points, points[0]] : points));
  return lines;
}

// Where a layout's points fall on a canvas: `half` for a map of one half of a mirrored one.
function sheetChart(layout, w, { half = false, flip = false } = {}) {
  const [a0, a1] = layout.a;
  const middle = (a0 + a1) / 2;
  const m = w / (half ? (a1 - a0) / 2 : a1 - a0);
  const across = half ? (a) => Math.abs(a - middle) * m : flip ? (a) => (a1 - a) * m : (a) => (a - a0) * m;
  const shifts = layout.wraps ? [-w, 0, w] : [0];
  return { m, at: ([a, b]) => [across(a), (layout.b[1] - b) * m], shifts };
}
function traced(pen, chart, points, close, ink) {
  const path = points.map(chart.at);
  for (const shift of chart.shifts) {
    pen.beginPath();
    path.forEach(([x, y], i) => (i ? pen.lineTo(x + shift, y) : pen.moveTo(x + shift, y)));
    if (close) pen.closePath();
    ink();
  }
}
const filled = (pen, chart, points) => traced(pen, chart, points, true, () => pen.fill());
const stroked = (pen, chart, points) => traced(pen, chart, points, false, () => pen.stroke());
const GAUGE = 0.023;                                // metres across a joint

// What `laid` draws in a picture: each sheet a shade lighter or darker than the next, and the joints.
function laidOn(pen, chart, layout, tones, ink) {
  const done = { sheets: false, joints: false };
  return {
    done,
    sheets() {
      done.sheets = true;
      pen.save();
      for (const { points, k } of layout.sheets ?? []) {
        const tone = share(k * 3 + 5) - 0.5;
        pen.globalAlpha = Math.abs(tone) * tones;
        pen.fillStyle = tone < 0 ? '#0B0F13' : '#AAB8C2';
        filled(pen, chart, points);
      }
      pen.restore();
    },
    joints() {
      done.joints = true;
      pen.save();
      for (const [list, k] of [[layout.joints ?? [], 0.7], [layout.lines ?? [], 1]]) {
        for (const points of list) {
          for (const [wide, alpha, color] of [[1.4, ink.rub, ink.edge], [0.55, ink.core, '#10151A']]) {
            pen.globalAlpha = Math.min(1, alpha * k);
            pen.lineWidth = Math.max(0.8, wide * GAUGE * chart.m);
            pen.strokeStyle = color;
            stroked(pen, chart, points);
          }
        }
      }
      pen.restore();
    },
  };
}
// The flat colour's own picture over the default layout: white, to be multiplied by the colour.
function drawTones(pen, w, h, layout, tones) {
  const chart = sheetChart(layout, w);
  pen.fillStyle = '#F4F4F4';
  pen.fillRect(0, 0, w, h);
  const laid = laidOn(pen, chart, layout, tones * 1.6, { edge: '#FFFFFF', rub: 0.35, core: 0.6 });
  laid.sheets();
  laid.joints();
  pen.fillStyle = 'rgba(20, 22, 26, 0.38)';
  for (const point of layout.rivets ?? []) dot(pen, chart, point, 0.011);
}
function dot(pen, chart, point, r) {
  const [x, y] = chart.at(point);
  for (const shift of chart.shifts) {
    pen.beginPath();
    pen.arc(x + shift, y, Math.max(0.8, r * chart.m), 0, Math.PI * 2);
    pen.fill();
  }
}
// How each sheet shines, as shares of the finish's roughness (green) and metal (blue): three's
// roughnessMap and metalnessMap in one, the joints dull with dirt.
function drawShine(pen, w, h, layout, half) {
  const chart = sheetChart(layout, w, { half });
  pen.fillStyle = 'rgb(255, 200, 190)';
  pen.fillRect(0, 0, w, h);
  for (const { points, k } of layout.sheets ?? []) {
    pen.fillStyle = `rgb(255, ${Math.round(128 + share(k * 7 + 1) * 118)}, ${Math.round(110 + share(k * 5 + 2) * 145)})`;
    filled(pen, chart, points);
  }
  pen.fillStyle = 'rgb(255, 235, 190)';
  for (const points of layout.raised ?? []) filled(pen, chart, points);
  pen.strokeStyle = 'rgb(255, 255, 80)';
  pen.lineWidth = Math.max(1, 1.3 * GAUGE * chart.m);
  for (const points of [...(layout.lines ?? []), ...(layout.joints ?? [])]) stroked(pen, chart, points);
  for (const [a, b, r] of layout.dull ?? []) {
    const [x, y] = chart.at([a, b]);
    const soot = pen.createRadialGradient(x, y, 0, x, y, r * chart.m);
    soot.addColorStop(0, 'rgba(255, 255, 50, 0.9)');
    soot.addColorStop(1, 'rgba(255, 255, 50, 0)');
    pen.fillStyle = soot;
    pen.fillRect(x - r * chart.m, y - r * chart.m, 2 * r * chart.m, 2 * r * chart.m);
  }
}
// The height, light raised and dark sunk: plates standing proud, joints cut, rivets' heads.
function drawHeight(pen, w, h, layout, half) {
  const chart = sheetChart(layout, w, { half });
  pen.fillStyle = '#808080';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#9A9A9A';
  for (const points of layout.raised ?? []) filled(pen, chart, points);
  for (const points of [...(layout.lines ?? []), ...(layout.joints ?? []), ...(layout.raised ?? []).map((outline) => [...outline, outline[0]])]) {
    for (const [wide, ink] of [[2, '#6E6E6E'], [1, '#404040']]) {
      pen.lineWidth = Math.max(1, wide * GAUGE * chart.m);
      pen.strokeStyle = ink;
      stroked(pen, chart, points);
    }
  }
  pen.fillStyle = '#B4B4B4';
  for (const point of layout.rivets ?? []) dot(pen, chart, point, 0.01);
}
// The relief as a normal map, every sheet set a degree or so off true, so that a light sliding over
// the hull breaks from one sheet to the next.
function reliefOf([w, h], layout, half, { bumps, lean }) {
  const texture = relief(canvasTex(w, h, (pen) => drawHeight(pen, w, h, layout, half)).image, { strength: bumps, wrap: !!layout.wraps });
  if (!texture) return null;
  const pen = texture.image.getContext('2d');
  const chart = sheetChart(layout, w, { half });
  for (const [way, by] of [[1, 'lighter'], [-1, 'difference']]) {         // added where it leans one way, taken off where the other
    pen.globalCompositeOperation = by;
    for (const { points, k } of layout.sheets ?? []) {
      pen.fillStyle = `rgb(${[3, 4].map((n) => Math.max(0, Math.round((share(k * n + n) - 0.5) * 2 * lean) * way)).join()}, 0)`;
      filled(pen, chart, points);
    }
  }
  return texture;
}
// A map read by the layout's own chart (uv1), not the model's uv.
function onSheets(texture, half, wraps, color = false) {
  texture.channel = 1;
  texture.wrapS = half ? THREE.MirroredRepeatWrapping : wraps ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  texture.wrapT = wraps ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (!color) texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

// The default layout's maps, one set for every ship: the relief and the shine, and the tones of each finish.
const ANYWHERE = { layout: null, relief: null, shine: null, tones: new Map() };
function anywhere(finish, look, toned) {
  const layout = (ANYWHERE.layout ??= sheetsAnywhere());
  ANYWHERE.relief ??= onSheets(reliefOf([1024, 1024], layout, false, { bumps: 1, lean: 3 }), false, true);
  ANYWHERE.shine ??= onSheets(canvasTex(512, 512, (pen, w, h) => drawShine(pen, w, h, layout, false)), false, true);
  if (toned && !ANYWHERE.tones.has(finish)) ANYWHERE.tones.set(finish, onSheets(canvasTex(1024, 1024, (pen, w, h) => drawTones(pen, w, h, layout, look.tones)), false, true, true));
  return { relief: ANYWHERE.relief, shine: ANYWHERE.shine, tones: ANYWHERE.tones.get(finish) };
}

// A ship's own maps, drawn once for every copy of it: { name: { map, relief, shine } }, and what
// all its plating holds.
const HELD = new WeakMap();                         // a model's bytes -> its plating's maps
const total = (list) => list.reduce((mb, [w, h]) => mb + weight(w, h), 0);
// The share of its side each picture of `wanted` sizes is drawn at, so that all of them and what is
// `held` already come to no more than `budget` megabytes.
export function shareOf(wanted, held, budget) {
  const room = Math.max(2, budget - total(held));   // a ship that spends it all on ready pictures still gets a little
  return Math.min(1, Math.sqrt(room / total(wanted)) * 0.995);
}
function mapsOf(bytes, asked, budget) {
  if (HELD.has(bytes)) return HELD.get(bytes);
  const jobs = [];                                  // what is drawn at a size of the ship's own
  const made = {};
  const fixed = new Set();                          // what has the size it has
  const common = new Set();                         // and what every ship has the use of
  for (const [name, { plated, look }] of asked) {
    const { layout, picture, map } = plated;
    const maps = (made[name] = {});
    if (picture) {
      jobs.push({ size: picture.size.map((v) => v * (picture.sharp ?? 1)), draw: ([w, h]) => {
        maps.map = canvasTex(w, h, (pen) => {
          const [w0, h0] = picture.size;            // the ship draws at the size it asked for, whatever it is held at
          pen.scale(w / w0, h / h0);
          const laid = layout ? laidOn(pen, sheetChart(layout, w0, picture), layout, look.tones, { ...INK, ...plated.ink }) : null;
          picture.draw(pen, w0, h0, laid);
          for (const part of ['sheets', 'joints']) if (laid && !laid.done[part]) laid[part]();
        });
      } });
    } else if (map) fixed.add((maps.map = map));
    if (layout === false) continue;
    if (!layout) {
      const toned = !picture && map === undefined;
      const { tones, ...rest } = anywhere(plated.finish ?? 'weathered', look, toned);
      Object.assign(maps, rest);
      if (toned) maps.map = tones;
      for (const texture of [rest.relief, rest.shine, toned && tones]) if (texture) common.add(texture);
      continue;
    }
    const half = !!layout.mirrored;
    const [wide, tall] = [(layout.a[1] - layout.a[0]) / (half ? 2 : 1), layout.b[1] - layout.b[0]];
    const dense = plated.dense ?? (picture ? (picture.size[0] * (picture.sharp ?? 1)) / (layout.a[1] - layout.a[0]) : DENSE);
    const at = (k) => [wide * dense * k, tall * dense * k];
    jobs.push({ size: at(RELIEF), draw: (size) => { maps.relief = onSheets(reliefOf(size, layout, half, look), half, false); } });
    jobs.push({ size: at(SHINE), draw: ([w, h]) => { maps.shine = onSheets(canvasTex(w, h, (pen) => drawShine(pen, w, h, layout, half)), half, false); } });
  }
  const sizes = (set) => [...set].map(({ image }) => [image.width, image.height]);
  const held = sizes(fixed);
  const k = jobs.length ? shareOf(jobs.map(({ size }) => size), held, budget) : 1;
  for (const job of jobs) {
    const size = job.size.map((v) => Math.max(16, Math.round(v * k)));
    job.draw(size);
    held.push(size);
  }
  const plating = { made, mb: +total(held).toFixed(1), common: +total(sizes(common)).toFixed(1), sizes: held.map((size) => size.join(' x ')), scale: +k.toFixed(3) };
  HELD.set(bytes, plating);
  return plating;
}

// A surface with the layout's chart on it as uv1. A corner shared by two faces that are charted
// differently (a turn of the hull, the back of a round body) is made two; no triangle is added.
const CHARTED = new WeakMap();                      // a surface of a model -> the same one charted
export function charted(geometry, matrix, { layout, from = layout ? 'above' : 'faces', about }, sheet) {
  if (CHARTED.has(geometry)) return CHARTED.get(geometry);
  const position = geometry.attributes.position;
  const count = geometry.index ? geometry.index.count : position.count;
  const points = Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(matrix));
  const [n, e] = [new THREE.Vector3(), new THREE.Vector3()];
  const per = 1 / (sheet * SPAN);
  const seen = from === 'above' ? (p) => [p.x, p.z] : (p) => [p.z, p.y];
  const flat = (p) => {
    const [a, b] = seen(p);
    if (!layout) return from === 'above' ? [b * per, a * per] : [a * per, b * per];
    const [[a0, a1], [b0, b1]] = [layout.a, layout.b];
    return [layout.mirrored ? (a - (a0 + a1) / 2) / ((a1 - a0) / 2) : (a - a0) / (a1 - a0), (b - b0) / (b1 - b0)];
  };
  const facing = (p) => {
    const [x, y, z] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    if (y >= x && y >= z) return [p.z * per, p.x * per];
    return x >= z ? [p.z * per, p.y * per] : [p.x * per, p.y * per];
  };
  let body = null;
  const round = (p) => {
    const turn = Math.atan2(p.y - body[1], p.x - body[0]) / (Math.PI * 2);
    return [p.z * per, turn * Math.max(1, Math.round(Math.PI * 2 * body[2] * per))];
  };
  const [corners, uv, index] = [[], [], []];
  const known = new Map();
  for (let i = 0; i < count; i += 3) {
    const ids = [0, 1, 2].map((k) => (geometry.index ? geometry.index.getX(i + k) : i + k));
    const [p, q, r] = ids.map((id) => points[id]);
    n.subVectors(q, p).cross(e.subVectors(r, p)).normalize();
    let at;
    if (from === 'round' && Math.abs(n.z) < 0.8) {
      body = about.reduce((best, one) => (Math.hypot(one[0] - p.x, one[1] - p.y) < Math.hypot(best[0] - p.x, best[1] - p.y) ? one : best));
      at = [p, q, r].map(round);
      const whole = Math.max(1, Math.round(Math.PI * 2 * body[2] * per));
      for (const one of at) one[1] += Math.round((at[0][1] - one[1]) / whole) * whole;   // a face across the turn's end goes on past it
    } else at = [p, q, r].map(from === 'above' || from === 'side' ? flat : facing);
    ids.forEach((id, k) => {
      const key = id + '|' + at[k][0].toFixed(3) + '|' + at[k][1].toFixed(3);
      if (!known.has(key)) {
        known.set(key, corners.length);
        corners.push(id);
        uv.push(...at[k]);
      }
      index.push(known.get(key));
    });
  }
  const made = new THREE.BufferGeometry();
  made.name = geometry.name;
  for (const [name, { array, itemSize, normalized }] of Object.entries(geometry.attributes)) {
    const copy = new array.constructor(corners.length * itemSize);
    corners.forEach((id, i) => { for (let k = 0; k < itemSize; k += 1) copy[i * itemSize + k] = array[id * itemSize + k]; });
    made.setAttribute(name, new THREE.BufferAttribute(copy, itemSize, normalized));
  }
  made.setAttribute('uv1', new THREE.BufferAttribute(new Float32Array(uv), 2));
  made.setIndex(new THREE.BufferAttribute(new (corners.length > 65535 ? Uint32Array : Uint16Array)(index), 1));
  CHARTED.set(geometry, made);
  return made;
}

// What looks down mirrors the hangar as the rest of the hull does (`below`, a share), but with most
// of its colour drained, since all it has to mirror is a blue deck; and it takes the hall's fill of
// light over again as many times as `lift` says, drained too, in its sheen as well as its colour. So
// an underside is the same metal as the back in a shade of its own paint. Added to wear's shader,
// after it, and reads its fill.
const UNDER = `
float platedUp = dot( normal, viewMatrix[ 1 ].xyz );
float platedDown = 1.0 - smoothstep( - 0.45, 0.1, platedUp );
const vec3 platedGrey = vec3( 0.2126, 0.7152, 0.0722 );
const float platedDrain = 0.65;
radiance = mix( radiance, mix( radiance, vec3( dot( radiance, platedGrey ) ), platedDrain ) * platedUnder.x, platedDown );
iblIrradiance = mix( iblIrradiance, vec3( dot( iblIrradiance, platedGrey ) ), platedDown * platedDrain );
vec3 platedSky = mix( fillSky, vec3( dot( fillSky, platedGrey ) ), platedDrain );
vec3 platedDeck = mix( fillGround, vec3( dot( fillGround, platedGrey ) ), platedDrain );
irradiance += mix( platedDeck, platedSky, 0.5 + 0.5 * platedUp ) * platedUnder.y * platedDown;
radiance += platedSky * 0.6 * platedUnder.y * platedDown;`;
function sheeted(material, look) {
  lay(material, { ...LAID, ...look.photo });
  const worn = material.onBeforeCompile;
  const key = material.customProgramCacheKey;
  const under = { value: new THREE.Vector2(look.below, look.lift) };
  material.userData.plated = { look, under };
  material.onBeforeCompile = (shader, renderer) => {
    worn(shader, renderer);
    shader.uniforms.platedUnder = under;
    const line = '#include <lights_fragment_maps>';
    if (!shader.fragmentShader.includes(line)) throw new Error('plating: no lights_fragment_maps in the shader');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 platedUnder;').replace(line, line + UNDER);
  };
  material.customProgramCacheKey = () => key() + '-plated';
  return material;
}

// A copy of a hull's paint, plated as it is: three's own clone() leaves the plating off.
export function copied(material) {
  const { userData } = material;
  material.userData = {};                           // clone() writes it out as text, pictures and all
  const copy = material.clone();
  material.userData = userData;
  copy.userData = { kind: userData.kind, worn: userData.worn };
  if (userData.plated) sheeted(copy, userData.plated.look);
  if (SHINING.has(material)) SHINING.add(copy);
  return copy;
}

// Plates the surfaces of a hull that ask for it: [{ child, name, paint }].
function plate(g, bytes, root, list, tile, wear, { budget = BUDGET } = {}) {
  const asked = new Map();
  for (const { name, paint } of list) {
    if (asked.has(name)) continue;
    const { finish = 'weathered', photo, ...own } = paint.plated;
    const base = FINISHES[finish];
    if (!base) throw new Error('plating: no finish called ' + finish);
    const look = { ...base, photo: { ...base.photo, ...photo } };
    for (const key of Object.keys(base)) if (key !== 'photo' && own[key] !== undefined) look[key] = own[key];
    asked.set(name, { plated: paint.plated, look });
  }
  const plating = mapsOf(bytes, asked, budget);
  g.updateWorldMatrix(true, true);
  const into = g.matrixWorld.clone().invert();
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  const materials = new Map();
  for (const { child, name, paint } of list) {
    const { plated, look } = asked.get(name);
    if (!materials.has(name)) {
      const plain = typeof paint.plain === 'function' ? {} : paint.plain ?? paint;
      const flat = plated.picture || plated.map ? '#FFFFFF' : plated.color ?? (plain.isMaterial ? '#' + plain.color.getHexString() : plain.color) ?? PLAIN.color;
      const material = materialOf({ color: flat, rough: look.rough, metal: look.metal, mirror: look.mirror, glow: 0, wear: 'none' }, tile, wear);
      const maps = plating.made[name];
      material.color.multiplyScalar(look.tint);
      material.vertexColors = plated.shade ?? !plated.picture;
      Object.assign(material, { map: maps.map ?? null, normalMap: maps.relief ?? null, roughnessMap: maps.shine ?? null, metalnessMap: maps.shine ?? null });
      if (!plated.layout && maps.relief) material.normalScale.setScalar(look.bumps);
      materials.set(name, sheeted(material, look));
    }
    const sheet = plated.sheet ?? Math.min(1.4, Math.max(0.4, Math.max(size.x, size.y, size.z) / 12));
    if (plated.layout !== false) child.geometry = charted(child.geometry, into.clone().multiply(child.matrixWorld), plated, sheet);
    child.userData.surface.geometry = child.geometry;                     // the far version is laid from this one
    child.material = materials.get(name);
    child.castShadow = true;
    child.receiveShadow = true;
  }
  const { mb, common, sizes, scale } = plating;
  return { mb, common, sizes, scale };
}

// Fills the ship's group `g` with the hull in `bytes` (from read()). `paints` maps each
// material name in the model to how it is drawn (see materialOf); a name it does not hold is
// drawn with `paints.other` if there is one, else as plain grey paint, and is reported once in
// the browser. options: scale (the model's size, 1 for metres as Blender wrote them), wear (every
// paint's wear unless it says its own: 'clean', the default, 'worn' or 'none'), tile (metres of
// surface to one tile of the wear: 1 for clean, 0.7 for worn, unless given). Gives back { root, nodes }: the model's
// own group inside g, and every named node of it by its name, on its pivot, to be turned and
// moved as a code-built part is; and `plated`, what the plated paints hold ({ mb, common, sizes, scale }),
// null where none is laid. plating: { budget } is for those ("Plating", above).
export function hull(g, bytes, paints, { scale = 1, tile, wear = 'clean', plating } = {}) {
  if (!MODELS.has(bytes)) MODELS.set(bytes, modelOf(bytes));
  const root = MODELS.get(bytes).clone(true);
  root.name = 'hull.glb';
  root.scale.setScalar(scale);
  g.add(root);
  const other = paints.other ?? PLAIN;
  const nodes = {};
  const sheets = [];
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
    if (paint.plated) {
      if ((paint.plated.nodes?.includes(child.name) ?? true) && able()) {
        sheets.push({ child, name, paint });
        return;
      }
      paint = plainOf(paint);
    }
    child.material = materialOf(paint, tile, wear);
    child.castShadow = shadowed(child.material);
    child.receiveShadow = child.castShadow;
  });
  return { root, nodes, plated: sheets.length ? plate(g, bytes, root, sheets, tile, wear, plating) : null };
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
