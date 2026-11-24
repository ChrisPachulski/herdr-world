// The Ebon Hawk's boarding ramp, the way aboard: a short plain plate hinged along its upper (aft)
// edge in the floor of the ramp passage, its long edges striped yellow and black as the deck plan
// draws them (17), lying level under the starboard tube housing when shut. doors() swings it down
// forward until its foot rests on the deck, lights the slot behind it and idles the engines down;
// the owner walks up it heading aft, through the doorway across the slot, into the ramp passage. Its
// lines are plan.js's (HINGE, RAMP_LONG, RAMP_HALF, PLATE, DOWN); the hull calls ramp() from build.
import { std, basic, box, glow, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { HINGE, RAMP_LONG, RAMP_HALF, PLATE, DOWN, FORM } from './plan.js';
import { HULL, LAMPS } from './kit.js';
import { burn, idling } from './flight.js';

const HAZARD = 0.16;                                // the striped edges' width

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

// The ramp on its hinge: the plate, a plainer tread down its middle with a few cross ribs for the
// feet, the striped edges; and the light at the slot's head, shown while the ramp is down.
export function ramp(g, m) {
  const plate = std(HULL.plate, { rough: 0.6, metal: 0.35 });
  const tread = std('#6E706C', { rough: 0.7, metal: 0.3 });
  const map = canvasTex(32, 512, stripes);
  const hazard = std('#FFFFFF', { rough: 0.7, metal: 0.1 });
  hazard.map = map;
  const swing = hinge(g, ...HINGE);
  box(swing, 2 * RAMP_HALF, 2 * PLATE, RAMP_LONG, plate, 0, 0, RAMP_LONG / 2);
  box(swing, 2 * RAMP_HALF - 2 * HAZARD, 0.004, RAMP_LONG - 0.1, tread, 0, PLATE + 0.002, RAMP_LONG / 2, false);
  for (let i = 0; i < 6; i += 1) box(swing, 2 * RAMP_HALF - 2 * HAZARD - 0.1, 0.02, 0.06, m.dark, 0, PLATE + 0.01, 0.35 + i * 0.52, false);
  for (const side of [-1, 1]) box(swing, HAZARD, 0.006, RAMP_LONG - 0.02, hazard, side * (RAMP_HALF - HAZARD / 2), PLATE + 0.003, RAMP_LONG / 2, false);
  const spill = glow(g, LAMPS.white, 2.4, FORM.slot.x, HINGE[1] + 0.6, HINGE[2] + 0.5, 0.5);
  spill.visible = false;
  const lit = basic(LAMPS.white, { fog: false });
  // The slot's two strip lamps, either side of its roof, lit with the ramp down.
  const strips = [-1, 1].map((side) => {
    const strip = box(g, 0.05, 0.03, FORM.slot.z[1] - FORM.slot.z[0] - 0.3, lit, FORM.slot.x + side * (FORM.slot.half - 0.12), FORM.slot.roof - 0.03, (FORM.slot.z[0] + FORM.slot.z[1]) / 2, false);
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
