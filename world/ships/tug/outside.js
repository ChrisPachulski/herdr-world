// The Tug from outside, put together: the hull (hull.js), its engines (engines.js), its work gear
// (grapple.js) and its way aboard (boarding.js), each built onto the same group in the hull's
// coordinates. tug.js builds the berthed ship from here and flight.js the one seen in flight.
import * as hull from './hull.js';
import * as engines from './engines.js';
import * as grapple from './grapple.js';
import * as boarding from './boarding.js';

// The whole ship onto g; returns each file's parts under its own name.
export function build(g, m) {
  return {
    hull: hull.build(g, m) ?? {},
    engines: engines.outside(g, m) ?? {},
    grapple: grapple.outside(g, m) ?? {},
    boarding: boarding.outside(g, m) ?? {},
  };
}

// Every frame: the engines with what the ship is doing, the arm toward what the cab's lever asks
// for, and the hull's own lamps.
export function motion(t, parts, inner, drive = {}) {
  if (!parts) return;
  engines.burn(parts.engines, drive, t);
  grapple.pose(parts.grapple, inner?.cab?.arm, t);
  hull.idle(t, parts.hull, drive);
}

// The way in as the doors open or shut.
export function doors(ajar, parts) {
  boarding.doors(ajar, parts?.boarding);
}
