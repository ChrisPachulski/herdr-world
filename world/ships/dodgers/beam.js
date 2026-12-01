// The way aboard Duck Dodgers' ship: the transporter. The series shows the transporter room (36)
// but no beam in progress and no way in from outside, so everything here but the room is
// invention, kept plain: a low round pad on the hangar deck beside the ship's starboard bow, and
// a beam of pale lime light, the transporter room's own green, that rises round the owner on the
// pad they stand on, washes the view at the moment they are carried across, and thins away round
// them on the other pad (contract.md, "Beaming in").
//
// This file owns the pad on the deck (built with the hull by dodgers.js, as ground equipment that
// stays on the berth), the column of light that stands on it while the owner boards (cockpit),
// and the beam's look (beam). The transporter room itself, its bell, its pad and its lever, is
// chambers.js's: the beam hands it `beam` on the room's parts every frame, { energy, leaving,
// arrived, done }, and the room lowers its bell and lights its pad and columns by it.
import { THREE, cyl } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { DECK_PAD, PADS } from './plan.js';
import { PAL, TAU, cel, lit, ramp } from './kit.js';

export const SECONDS = 3.6;
const CUT = 0.5;                                    // the moment the owner crosses between pads
const TINT = PAL.transporterBeam;
const RINGS = 5;                                    // the light's rings rising up the column
const TALL = 2.6;                                   // the column's height over the pad

///////////////
// The pad on the deck
///////////////

// The pad, in the hull's coordinates: a low teal disc with a lit lime ring set in its top, and the
// column of light standing on it, out until a beam. `model` is the pad as Blender models it (the
// hull's node pad, already in its ground group); with none the disc is drawn here. Returns the
// parts the beam moves.
export function pad(g, m, model = null) {
  const base = model ?? new THREE.Group();
  base.name = 'dodgers-deck-pad';
  if (!model) {
    base.position.set(DECK_PAD.at[0], 0, DECK_PAD.at[2]);
    ground(g).add(base);
    cyl(base, DECK_PAD.r, DECK_PAD.r + 0.04, DECK_PAD.top, cel(PAL.tealDeep), 0, DECK_PAD.top / 2, 0, 40, false);
    const face = cyl(base, DECK_PAD.r - 0.14, DECK_PAD.r - 0.14, 0.004, cel(PAL.floor), 0, DECK_PAD.top + 0.002, 0, 40, false);
    face.name = 'dodgers-deck-pad-face';
  }
  const halo = new THREE.Mesh(new THREE.RingGeometry(DECK_PAD.r - 0.14, DECK_PAD.r - 0.05, 40).rotateX(-Math.PI / 2), lit(PAL.lime, { opacity: 0.55 }));
  halo.position.y = DECK_PAD.top + 0.006;
  base.add(halo);
  const column = light(DECK_PAD.r - 0.2);
  column.position.y = DECK_PAD.top;
  base.add(column);
  return { deckPad: base, deckHalo: halo, deckColumn: column };
}

// A column of light: a tall open cylinder, brighter at its foot, with rings that climb it.
function light(r) {
  const group = new THREE.Group();
  group.name = 'dodgers-beam';
  const geometry = new THREE.CylinderGeometry(r, r, TALL, 28, 3, true);
  const points = geometry.getAttribute('position');
  const rgba = new Float32Array(points.count * 4);
  for (let i = 0; i < points.count; i += 1) {
    const height = points.getY(i) / TALL + 0.5;
    rgba.set([1, 1, 1, (1 - height) ** 2], i * 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
  const material = lit(PAL.limeLit, { additive: true, opacity: 0, side: THREE.DoubleSide });
  material.vertexColors = true;
  const sheath = new THREE.Mesh(geometry, material);
  sheath.position.y = TALL / 2;
  group.add(sheath);
  const rings = [];
  for (let i = 0; i < RINGS; i += 1) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.025, 4, 26).rotateX(Math.PI / 2), lit(TINT, { additive: true, opacity: 0 }));
    group.add(band);
    rings.push(band);
  }
  group.userData = { sheath, rings };
  group.visible = false;
  return group;
}

// The column at strength `energy`, its rings climbing with time `t` in seconds.
function shine(column, energy, t) {
  if (!column) return;
  column.visible = energy > 0.01;
  if (!column.visible) return;
  const { sheath, rings } = column.userData;
  sheath.material.opacity = 0.32 * energy;
  rings.forEach((band, i) => {
    const k = (t * 0.55 + i / RINGS) % 1;
    band.position.y = 0.05 + k * TALL;
    band.material.opacity = 0.8 * energy * Math.sin(Math.PI * k);
  });
}

///////////////
// What is built round the hull while boarding
///////////////

// A ring of light on the deck pad's face where the owner is to stand, shown while they are on the
// porch; the column itself stands on the pad among the hull's own parts.
export function cockpit(g, m, parts) {
  if (!parts?.deckPad) return {};
  const mark = new THREE.Mesh(new THREE.RingGeometry(PADS.hangar.r - 0.06, PADS.hangar.r, 40, 1, 0, TAU).rotateX(-Math.PI / 2), lit(PAL.limeLit, { opacity: 0.7 }));
  mark.position.set(DECK_PAD.at[0], DECK_PAD.top + 0.01, DECK_PAD.at[2]);
  g.add(mark);
  return { mark };
}

///////////////
// The beam
///////////////

// Before the cut the light rises round the owner on the pad they stand on; at the cut the view is
// washed pale lime and they are carried across; after it the light stands round them on the other
// pad and thins away. The room's part is handed the beam's strength to light its own pad by.
export const beam = {
  seconds: SECONDS,
  cut: CUT,
  frame(p, { leaving, arrived, parts, room, done }) {
    const t = p * SECONDS;
    const energy = done ? 0 : ramp(p, 0, 0.2) * (1 - ramp(p, 0.78, 1));
    // The column outside stands where the owner is: before the cut going up, after it coming down.
    const atDeck = leaving ? arrived : !arrived;
    const outside = atDeck ? energy : 0;
    shine(parts?.deckColumn, outside, t);
    if (parts?.deckHalo) parts.deckHalo.material.opacity = 0.55 + 0.45 * outside;
    const own = room?.chambers;
    if (own) own.beam = { energy, leaving: !!leaving, arrived: !!arrived, done: !!done };
    const fade = done ? 0 : ramp(p, 0.38, 0.49) * (1 - ramp(p, 0.51, 0.64));
    return { fade, tint: TINT };
  },
};
