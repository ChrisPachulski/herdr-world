// The Ebon Hawk's boarding ramp, the way aboard: a short plain plate hinged along its upper (aft)
// edge in the floor of the ramp passage, with narrow safety marks along its long edges, lying
// level under the starboard tube housing when shut. doors() swings it down
// forward until its foot rests on the deck, lights the slot behind it and idles the engines down;
// the owner walks up it heading aft, through the doorway across the slot, into the ramp passage. Its
// lines are plan.js's (HINGE, RAMP_LONG, RAMP_HALF, PLATE, DOWN); the hull calls ramp() from build.
import { std, basic, box, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { HINGE, RAMP_LONG, RAMP_HALF, PLATE, DOWN, FORM } from './plan.js';
import { HULL, LAMPS, grating } from './kit.js';
import { burn, idling } from './flight.js';

const HAZARD = 0.055;                               // the striped edges' width

// The yellow and black stripes along the ramp's edges.
function stripes(pen, w, h) {
  pen.fillStyle = '#1C1C1A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#D9B52C';
  for (let y = -w; y < h + w; y += w * 2) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y + w);
    pen.lineTo(w, y + w * 2);
    pen.lineTo(0, y + w);
    pen.fill();
  }
}

// The plate on its hinge, with a single dark tread and recessed lighting at the ramp head.
export function ramp(g) {
  const plate = std(HULL.dark, { rough: 0.69, metal: 0.38 });
  const tread = std('#555754', { rough: 0.77, metal: 0.32 });
  tread.map = canvasTex(128, 256, grating);
  const map = canvasTex(32, 512, stripes);
  const hazard = std('#938766', { rough: 0.78, metal: 0.15 });
  hazard.map = map;
  const swing = hinge(g, ...HINGE);
  box(swing, 2 * RAMP_HALF, 2 * PLATE, RAMP_LONG, plate, 0, 0, RAMP_LONG / 2);
  box(swing, 2 * RAMP_HALF - 2 * HAZARD, 0.004, RAMP_LONG - 0.1, tread, 0, PLATE + 0.002, RAMP_LONG / 2, false);
  for (const side of [-1, 1]) box(swing, HAZARD, 0.006, RAMP_LONG - 0.02, hazard, side * (RAMP_HALF - HAZARD / 2), PLATE + 0.003, RAMP_LONG / 2, false);
  const spill = glow(g, LAMPS.pale, 0.85, FORM.slot.x, HINGE[1] + 0.54, HINGE[2] + 0.22, 0.16);
  spill.visible = false;
  const lit = basic('#829798');
  // The slot's two strip lamps, either side of its roof, lit with the ramp down.
  const strips = [-1, 1].map((side) => {
    const strip = box(g, 0.045, 0.026, 0.55, lit, FORM.slot.x + side * (FORM.slot.half - 0.12), FORM.slot.roof - 0.03, HINGE[2] + 0.52, false);
    strip.visible = false;
    return strip;
  });
  return { ramp: swing, spill, strips };
}

// The ramp, lowered as the doors open: it swings down forward on its hinge until its foot rests on
// the deck, the slot lights up behind it, and the engines idle down.
export function doors(ajar, parts) {
  if (parts?.ramp) parts.ramp.rotation.x = DOWN * ajar;
  if (parts?.spill) parts.spill.visible = ajar > 0.05;
  for (const strip of parts?.strips ?? []) strip.visible = ajar > 0.05;
  burn(parts, idling(ajar));
}
