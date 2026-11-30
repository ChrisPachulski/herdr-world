// Invisible Jet: Wonder Woman's invisible jet as Wonder Woman 1984 (2020) shows it. Modelled on
// the invisible jet of Wonder Woman 1984. The contract every ship module keeps is written out in
// contract.md beside this file.
//
// The joke is the point: the jet is invisible. On its berth there is nothing to see but a faint
// shimmer of its outline, a rippling, rainbow-fringed edge and a few glints where a swing-wing
// strike jet stands with its wings spread, yellow chocks under wheels that are not there and the
// museum's placard by its nose. Walking up to it, the outline flickers into view, the hull's
// patches flashing back for an instant: the polished dark grey, the dark radome and probe, the
// long low canopy over two seats side by side, the red serial 0889. The canopy swings up on its
// rear hinge and the boarding ladder folds out of the port flank, a step appearing; the owner
// climbs onto the rail, steps down onto the cushions and sits in the right seat, the pilot's, with
// the stick; the left is Diana's. F, a click or B on it from the deck is a short dip to dark and
// the owner sits in the pilot's seat with the canopy shut over them (interior.boardingArea):
// standing on the rail, just inside the doorway, would put the head through the shut canopy.
// Seated, the outline fades again and the owner sits in mid-air, the two seats, the column between
// them, the panel and its hoods plainly there and nothing round them, the hangar floor straight
// through the floor. The switch on the centre console, INVISIBLE ON as it stands, makes the whole
// jet appear, coming back solid out of glinting mottled patches; thrown again, it breaks up and is
// gone. Taking off, a jet made solid vanishes anyway on the roll, as Diana's does, and comes back
// solid only as it settles on its berth. It is flown from inside: the take-off roll, the city and
// the fireworks, the climb through the cloud and the stars above it are seen through the canopy
// (interior.flight).
//
// This file puts together the hull and the cockpit from the files in invisiblejet/ beside it;
// plan.js there is the floor plan every part is placed by, in the hull's own coordinates.
import { build as hull, doors, outline, engines, LONG_AGO } from './invisiblejet/hull.js';
import { rooms } from './stock.js';
import { THRESHOLD, PORCH, HELM, BUDGET, STATUS, VANISH, OUTLINE, SILL } from './invisiblejet/plan.js';
import { PAL, gone, aboard } from './invisiblejet/kit.js';
import * as cockpit from './invisiblejet/cockpit.js';
import * as panel from './invisiblejet/panel.js';
import { create as flight } from './invisiblejet/flight.js';

// Every part of the inside, built in this order.
const PIECES = [
  ['cockpit', cockpit],
  ['panel', panel],
];
const inside = rooms(PIECES, { climb: 0.45, eye: 1.7, threshold: THRESHOLD, porch: PORCH, budget: BUDGET });

// Every hull of this jet that has been built, held weakly: the one on the berth that the cabin
// hands to idle, and any other the world builds of it, such as the one shown in orbit, which the
// cabin never hands over. idle drives each one outside the berth's scene from the same vanish.
const HULLS = new Set();
function build(g, m) {
  const parts = hull(g, m);
  parts.root = g;
  HULLS.add(new WeakRef(parts));
  return parts;
}
const sceneOf = (object) => {
  let o = object;
  while (o?.parent) o = o.parent;
  return o;
};

// Whether each jet is invisible, kept with its hull: since when it has been going (`at`), since
// when it has been coming back (`back`), which way its last lift flew, and when its outline came
// into view for boarding (`boardAt`) or began to fade from it (`leftAt`, from `left`).
const SEEN = new WeakMap();
const smooth = (k) => k * k * (3 - 2 * k);
const clamp = (v) => Math.min(1, Math.max(0, v));

// Whether the jet should be invisible now. It is, unless the switch has made it solid. A solid jet
// taking off from the berth goes on the roll, VANISH.lift into the lift, as the film's jet goes
// before it leaves the runway; it stays gone in flight and in orbit, and comes back solid as it
// settles on its berth.
function wanted(state, solid, drive) {
  const phase = drive.phase ?? 'docked';
  if (phase !== state.phase) {
    if (phase === 'lift') state.outbound = state.phase === 'docked' || state.phase === null;
    state.phase = phase;
  }
  if (!solid) return true;
  if (phase === 'docked') return false;
  if (phase === 'lift' && state.outbound) return (drive.flight ?? 0) >= VANISH.lift;
  if (phase === 'land') return (drive.flight ?? 0) > 0.35;
  return true;
}

// Whether the outline is lit at u seconds into its flicker: in short bursts, few at first and
// more and more until it holds.
function flicker(u) {
  if (u >= OUTLINE.flicker) return 1;
  const k = u / OUTLINE.flicker;
  const n = Math.floor(u * 15);
  const noise = (Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1;
  return Math.abs(noise) < 0.25 + 0.75 * k ? 1 : 0;
}

// How far the outline is in view for boarding, 0 to 1, from when it came or began to fade.
function boardLevel(state, t) {
  if (state.boardAt !== null) return flicker(t - state.boardAt);
  if (state.leftAt === null) return 0;
  return state.left * (1 - smooth(clamp((t - state.leftAt) / OUTLINE.fade)));
}

// Follow the jet's visibility at t and say how it is seen: `hidden`, whether it is invisible or
// going; `gone`, how far gone the hull is, 0 to 1; the times the vanish runs from (`at`, since
// long ago for a jet invisible from the first frame, and `back`); and what hull.js's outline()
// takes besides: `show`, how strong its outline is; `near`, how close to the eye the outline
// shows; `flare`, how far the glints flare for boarding; `crew`, whether the cockpit and the
// lamps show; `dip`, how much of the vanish is left at this flicker. Boarding is the doors open
// on the berth with the owner not in a seat: the outline flickers into view, holds, and fades
// once they sit or the doors shut.
export function visibility(parts, solid, drive = {}, t = drive.t ?? 0) {
  let state = SEEN.get(parts);
  if (!state) {
    state = { at: LONG_AGO, back: null, hidden: true, phase: null, outbound: true, boardAt: null, leftAt: null, left: 0 };
    SEEN.set(parts, state);
  }
  const want = wanted(state, solid, drive);
  if (want && !state.hidden) {
    // Going again from partway back: start the break-up from as far gone as it still is.
    const now = gone(t, state.at, state.back);
    let k = now;
    for (let i = 0; i < 6 && now > 0 && now < 1; i += 1) k -= (smooth(k) - now) / (6 * k * (1 - k) + 1e-6);
    state.at = t - Math.min(1, Math.max(0, k)) * VANISH.out;
    state.back = null;
  } else if (!want && state.hidden) state.back = t;
  state.hidden = want;
  if (!want && state.back !== null && t > state.back + VANISH.back) {
    state.at = null;
    state.back = null;
  }

  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const boarding = phase === 'docked' && !drive.seated && (drive.ajar ?? 0) > 0;
  if (boarding && state.boardAt === null) {
    state.boardAt = t;
    state.leftAt = null;
  } else if (!boarding && state.boardAt !== null) {
    state.left = boardLevel(state, t);
    state.leftAt = t;
    state.boardAt = null;
  }
  const board = boardLevel(state, t);
  const flickering = state.boardAt !== null && t - state.boardAt < OUTLINE.flicker;
  const aloft = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? clamp(flight / 0.3) : 1;
  const dip = flickering && board ? 1 - OUTLINE.dip : 1;
  return {
    hidden: want,
    gone: gone(t, state.at, state.back) * dip,
    show: OUTLINE.rest + (1 - OUTLINE.rest) * Math.max(board, aloft),
    near: board,
    flare: board,
    crew: aboard(drive) || board > 0.5 || phase !== 'docked',
    dip,
    at: state.at,
    back: state.back,
  };
}

export default {
  id: 'invisiblejet',
  name: 'Invisible Jet',
  role: 'Invisible swing-wing jet',
  after: 'the invisible jet of Wonder Woman 1984',
  accent: '#C0221E',
  paint: { hull: PAL.hull, plate: PAL.belly, dark: PAL.frame, rough: 0.32, metal: 0.45 },
  build,
  seat: { eye: HELM.eye, look: HELM.look, keepHull: true, light: { color: PAL.instruments, intensity: 0.55 } },
  cockpit: inside.cockpit,
  interior: {
    build: inside.inside,
    entry: 'walk',
    plan: inside.plan,
    controls: inside.controls,
    // The canopy and the ladder on the hull, and each part of the room that moves with them.
    doors: (ajar, parts, room) => {
      doors(ajar, parts);
      for (const [name, piece] of PIECES) piece.doors?.(ajar, room?.[name], parts);
    },
    // Boarded straight into the pilot's seat, the canopy shut: standing on the rail would put the head through it.
    boardingArea: () => 'helm',
    helm: { at: HELM.eye },
    door: { at: [THRESHOLD.room[0], SILL, THRESHOLD.room[2]] },
    keepHull: true,
    hullInView: true,
    // The cockpit is open to the sky: seen from the porch through its open side, the hangar round
    // it is drawn live, as for a hull of glass, so the doorway's hollow shows no black box.
    glass: true,
    reveal: false,
    flight: { view: 'windows', create: flight, hull: true },
    monitor: { at: STATUS, reach: 3 },
  },
  // The afterburners glow with what the jet is doing; the hull is invisible, coming back, solid
  // or breaking up, from the switch on the centre console (the panel's `invisible`, on until it
  // is thrown) and the flight, and its outline comes into view for boarding; then each part of
  // the inside moves, told how the jet stands (room.jet).
  idle(t, parts, fittings, inner, drive = {}) {
    const jet = visibility(parts, inner?.panel?.invisible === false, drive, t);
    engines(parts, drive);
    outline(parts, drive, jet.at, t, jet.back, jet);
    // The same jet built elsewhere (in orbit) goes and comes back with it.
    const home = sceneOf(parts?.root);
    for (const ref of HULLS) {
      const other = ref.deref();
      if (!other) HULLS.delete(ref);
      else if (other !== parts && other.root?.parent && sceneOf(other.root) !== home) {
        engines(other, drive);
        outline(other, drive, jet.at, t, jet.back, jet);
      }
    }
    if (inner) inner.jet = jet;
    inside.idle(t, inner, drive);
  },
};
