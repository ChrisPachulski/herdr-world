// The Heron's hull put together from its three hull parts: the body (hull.js), the engine end and
// the ground equipment (engine.js), and the outside of the way aboard (lift.js: the booms, the falls,
// the cage, the crew hatch and its gangway, the rungs). heron.js builds the hull with it, and the
// flight effect (burn.js) builds the hull it shows flying with it, the ground equipment left out.
//
// Each part builds into the same group in hull metres and returns its own parts, kept apart by name
// so no two files share anything but plan.js and kit.js. `view` is what every part hands kit.js
// watched() to leave a piece out of pictures taken from inside the rooms (plan.js inCrew, inColumn).
import { THREE } from '../../../storyboard/rig.js';
import { viewOf, watched } from './kit.js';
import { STATE, inCrew } from './plan.js';
import * as hull from './hull.js';
import * as engine from './engine.js';
import * as lift from './lift.js';

// The hull, its engine and the outside of its lift, into `g`.
// From the decks on the berth the windows show only the nose, the quads, the fins and the booms: the
// engine end and its ground equipment, the skins under the crew section, the legs and the radiators
// are out of every window's sight and out of the panel screen's narrow picture of the lift, and are
// not drawn at all while the owner is on a deck (look, `decks`); the cage, its falls, the gangway
// and its stays, which the screen shows, are left out of the windows' pictures only.
const fromDecks = (eye) => inCrew(eye) && (STATE.now?.phase ?? 'docked') === 'docked';
const DECK_ZONES = new Set(['flight', 'mid', 'bay']);

// The hull, its engine and the outside of its lift, into `g`.
export function build(g, m) {
  const view = viewOf(g);
  const made = hull.build(g, m, view, engine.paints(m)) ?? {};
  const before = g.children.length;
  const end = engine.build(g, m, view) ?? {};
  const unseen = g.children.slice(before);
  const way = lift.outside(g, m, view) ?? {};
  const nodes = made.nodes ?? {};
  unseen.push(nodes.lower, nodes.engine, end.ground, made.legs, ...(made.radiators ?? []).map((r) => r.pivot));
  const decks = { parts: unseen.filter(Boolean), kept: null };
  const windowsOnly = [way.cage?.carrier, way.door?.hinge, ...(way.falls ?? []).map((fall) => fall.made), ...(way.gangStays ?? [])];
  for (const part of windowsOnly) if (part) watched(part, view, fromDecks);
  return { hull: made, engine: end, lift: way, view, decks };
}

// The hull's look for what the ship is doing (plan.js flightState), every frame aboard.
export function look(parts, state, t, zone = null) {
  if (!parts) return;
  // Off the decks or off the berth, what was put away is put back as it stood.
  const away = parts.decks && (state?.phase ?? 'docked') === 'docked' && DECK_ZONES.has(zone);
  if (away && !parts.decks.kept) {
    parts.decks.kept = parts.decks.parts.map((part) => part.visible);
    for (const part of parts.decks.parts) part.visible = false;
  } else if (!away && parts.decks?.kept) {
    parts.decks.parts.forEach((part, i) => { part.visible = parts.decks.kept[i]; });
    parts.decks.kept = null;
  }
  hull.idle?.(t, parts.hull, state);
  engine.burn?.(parts.engine, state, t);
}

// The hull as it flies, for the flight effect: built once and kept, the ground equipment taken off.
// Turned half round about y, so its canopy looks toward the effect's -z as the world places it.
let flown = null;
export function flying(kit) {
  if (flown) return flown;
  const group = new THREE.Group();
  const parts = build(group, kit);
  for (const child of [...group.children]) if (child.userData.ground) child.removeFromParent();
  lift.stow?.(0, parts.lift, { phase: 'jump' }, true);
  group.rotation.y = Math.PI;
  flown = { group, parts };
  return flown;
}
