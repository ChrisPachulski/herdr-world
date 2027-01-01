// Voyage: board a docked ship, and ride out from its seat to its space's own solar system.
//
//   base      walking the deck
//   aboard    the ship's boarding scene, then its seat: cabin.js runs both, and from the
//             seat the owner sees the space berthed with the ship and can take off
//   launch    the short scene: the ship winds up, lifts and flies out of the mouth
//   warp      the lightspeed screen; half way through, the view changes to the system
//   arrive    the ship drops out of lightspeed into its path round the planet
//   orbit     circling: the planet is the space's first session and each moon another;
//             the ship goes round whichever one the owner is with
//   hop       lightspeed from one system to another picked on the galaxy map (galaxy.js)
//   back      lightspeed home; the ship is seen flying in and settling on its berth
//
// A ship that is flown from inside its room (the TARDIS) never leaves it: the owner stays on
// foot in the room as it takes off (lift), the view goes out to watch the box fade from where
// it stands (vanishing), then to the time vortex for the flight (vortex, from vortex.js), then
// to watch it fade in where it arrives (appearing), and comes back to the room as it settles
// (land), now in orbit, the system seen through its doors. Each cut on the way is made through
// the white-gold light the vortex opens and closes in. V or its scanner shows today's view from
// outside and back. Going home is the same the other way round, and ends with the owner in the
// room on its berth.
//
// A ship flown from inside whose flight is seen through its windows (interior.flight.view
// 'windows': the Falcon, the Enterprise) keeps the owner in the room, free to walk or sit, and
// cuts away to watch the ship from outside where it is worth seeing. Going out, the owner is
// taken out onto the plaza to watch it wind up, lift, fly out through the mouth and jump (lift);
// back in the room, its own flight effect is what lies outside the windows (jump); and still in
// the room as it steadies on its path round the planet, the system coming up out of black beyond
// the windows (drop), into orbit: no shot from outside there (owner, 2026-11-28). Home is watched
// from outside: out to watch it pull away from the planet, in for the jump, out to watch it come
// in through the mouth and settle on its berth (drop, land), and in once it is down. Each cut
// comes up out of black. In orbit its way in (a ramp, a pad) cannot be used.
//
// A ship flies to the system of the space berthed with it, or to a world picked on the galaxy map,
// its space's sessions going along as the bodies there. systems.js
// works that system out from the space's seed and cosmos.js draws it.
import { THREE } from '../storyboard/rig.js';
import { SHIPS, buildShip, setGear, hideGround } from './ships/index.js';
import { createCabin, helmKey, helmCall, listKept, departCall, CLOSING } from './cabin.js';
import { systemOf, seedOf, skyOf, paintWorld, clock } from './systems.js';
import { worlds } from './galaxy.js';
import { createCosmos, DEPTH, ARRIVES } from './cosmos.js';
import { warmTraffic } from './traffic.js';
import { warmLiving } from './living.js';
import { STATE_LABEL, known, nameOf, tabOf, ctxOf, sinceShort, strand, darkLine } from './words.js';
import { banked, homeward, orbitStep, smooth, HOME } from './turns.js';
import { CZ, HALL, NEAR, HIGH, MOUTH } from './bowl.js';
import { buildStation } from './station.js';
import { createEdgeLook } from './edgelook.js';
import { createHangarEye } from './hangareye.js';
import { createVortex, tumble, beacon } from './vortex.js';
import { byEngine, infoOf } from './launchers.js';
import { GRAPHICS } from './graphics.js';

// The world's own things a ship's flight effect may draw with (contract.md, "Flying from inside"):
// the station round the hangar, the hall and its mouth in the station's metres, how a system's world
// is painted, and how a hull is dressed as a flown one (gear up, nothing of the berth).
const HOME_KIT = {
  buildStation,
  hall: { mouth: { half: MOUTH.half, low: MOUTH.low, high: MOUTH.high }, z: CZ - HALL, near: NEAR, half: HALL, high: HIGH },
  paintWorld,
  fly(craft) {
    setGear(craft, 1);
    hideGround(craft);
  },
};

const WARP = 2.6;                                   // seconds of lightspeed on the way out
const COURSE = 40;                                  // seconds a course set on the map waits for its ship to be got off
const SWITCH = 0.7;                                 // how far through it the view changes
const ARRIVE = 6.5;                                 // seconds to drop out into the path round the planet, the ship running in from far behind
const BACK = 2.4;                                   // seconds of lightspeed on the way home
const LIFT = 2.0;                                   // seconds the room heaves before the view goes out to watch the box go
const LAND = 1.6;                                   // seconds it takes to settle once the view is back in the room
const LATE = 0.15;                                  // seconds the view is out before the box starts to fade in
const BLOOM = { into: 0.4, out: 0.45 };             // seconds the view takes to go white-gold before a cut, and to come out of it after one
const DROP = 11;                                    // seconds a ship with no room is watched from outside coming out of its jump into its path round the planet, and going round
const SETTLE = 1.5;                                 // seconds a ship seen through its windows takes to steady on that path after its jump, the owner in the room
const SWING = 2.2;                                  // radians the camera swings round a ship arriving in orbit, from ahead of it to behind
const CUT = 0.45;                                   // seconds a cut between the room and outside takes to come up out of black
const GOLD = '255,242,214';                         // the light the vortex opens and closes in (vortex.js's veil)
const UP = new THREE.Vector3(0, 1, 0);
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const out = (p) => 1 - (1 - p) ** 3;

const typing = (target) => target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement;

// `launch({ machine, workspace, launcher })` starts a session in a space, and
// `launch({ machine, ship, folder, launcher })` a new space with a ship; each resolves to what
// the bridge said. `panelKey()` is the session whose panel is open, or null.
export function createVoyage({ canvas, camera, scene, sorties, walker, openPanel, panelOpen, panelKey, toast, launch, reply, newSpace, keep, hangar = null }) {
  const el = (id) => document.getElementById(id);
  const warp = el('warp');
  const pen = warp.getContext('2d');
  const scatter = (n) => ((seedOf(`streak${n}`) % 100000) / 100000);
  const streaks = Array.from({ length: 300 }, (_, i) => ({ a: scatter(i) * Math.PI * 2, r: 0.03 + scatter(i + 1000) ** 0.7 * 0.97, w: 0.6 + scatter(i + 2000) * 1.6, c: i % 5 === 0 ? '#FFFFFF' : i % 2 ? '#9FD8FF' : '#CFE9FF' }));
  const held = new Set();
  const aim = new THREE.Vector3();
  const eye = createHangarEye({ camera, aim });
  const tags = el('tags');
  const skipButton = el('skip-scene');
  const veil = el('rush-veil');
  let rushing = false;                              // a skipped flight running on to its end behind the veil
  let mode = 'base';
  let t = 0;
  let state = null;
  let cosmos = null;                                // the system the ship is in, while it is out
  let shipKey = null;
  let ship = null;                                  // { key, name, id, upright, span, spins, craft }
  let dest = null;                                  // the space being visited: { machine, workspace, label, seed, custom, world, i, picked }, world and i a name and number off the galaxy map, picked if the owner chose it there for this flight
  let course = null;                                // a world picked on the map, for the next take-off: { world, by }, by the page's clock when it lapses
  let focus = 0;                                    // the body the ship goes round: 0 the planet, n the nth moon
  let shift = null;                                 // a move from one body to another, while it lasts
  let angle = 0;                                    // how far round its path the ship is
  let path = null;                                  // the plane of that path, and the last place worked out on it
  let steer = {};                                   // where the nose points and how it is turning (turns.js follow)
  let homing = null;                                // the turn round for home out of the path, while it lasts
  let depth = null;                                 // what the camera could see before it went out
  let look = { yaw: 0, pitch: 0 };
  let switched = false;
  let listed = '';
  let seatShown = '';
  let choosing = null;                              // the space a launcher is being picked for, by workspace id
  let seatNote = '';
  let pressing = false;                             // a mouse button is down
  let spent = false;                                // the click that ends this press has done its work already
  let vortex = null;                                // the time vortex, while the TARDIS is in it
  let outbound = true;                              // whether a flight from inside is leaving home or coming back
  let view = 'inside';                              // for a ship flown from inside, in orbit: 'inside' its room or 'outside', following it
  let listing = false;                              // the room's list of sessions is on show, by the monitor
  let helmBound = false;                            // boarded from the deck with H: on arrival, to work at once
  let helmAsked = null;                             // when N or H was pressed at a moment that only put the helm off, by the page's clock; null when none waits
  let closing = null;                               // a take-off asked for with the doors still open: { id, at }, the space and when, by the page's clock; null when none waits
  let lens = 62;                                    // the camera's field of view before the vortex took it
  let watch = null;                                 // where the ship is watched from outside: berth, hangar, jump or orbit
  let cutAt = -1;                                   // when the view last cut between the room and outside, by the page's clock; -1 once it is up
  let fill = null;                                  // a soft light that keeps the box's blue from going black in orbit
  let captured = false;                             // whether the mouse was captured at the last change
  let escaped = -Infinity;                          // when Esc was last pressed aboard
  let effect = null;                                // a windowed ship's own flight effect, while it is in it
  let jumped = 0;                                   // how far through that effect it is, 0 to 1
  const beyond = new THREE.Object3D();              // the effect's own place: the ship's nose toward -z
  beyond.rotation.y = Math.PI;
  beyond.updateMatrixWorld();
  const base = { near: camera.near, far: camera.far };
  const cabin = createCabin({
    canvas, camera, scene, sorties, shade: el('shade'), tip: el('control-tip'), typing, busy: panelOpen, spoken: () => SCENES.includes(mode),
    onControl: (control) => {
      // A control that names one session (a row of a ship's monitor) opens that session's window.
      const key = control.session?.() ?? null;
      if (key) openPanel(key);
      else act(control.act);
    },
    onSeated: () => {
      seatShown = '';
      // A ship walked into shows its sessions on its own monitor, when asked.
      if (inside()) {
        listing = false;
        show('');
        document.body.dataset.afoot = 'true';
        // Boarded with H: the cabin sits the owner at the helm next; a ship with none lists its
        // sessions on its monitor and opens the latest.
        if (helmBound && !helmed() && !course) atWork();
        helmBound = false;
        return;
      }
      paintCockpit();
      show('cockpit');
      // The window opens by default on the space's latest session, so there is something to read at once.
      const first = berthed().find(({ workspace }) => workspace.agents.length > 0)?.workspace;
      const latest = first ? (first.latest && first.agents.some((agent) => agent.key === first.latest) ? first.latest : first.agents[0].key) : null;
      if (latest && !panelOpen() && !course) openPanel(latest);
      seatShown = '';
      paintCockpit();
    },
    // Sitting down at the helm brings up the seat's card, as in any other ship: the spaces and
    // their sessions, Take off, New session here, or New space for a ship with none. In orbit it
    // brings up the system's list instead. Getting up puts it away.
    onSit: (seat) => {
      if (seat?.helm) {
        if (mode === 'orbit' && view === 'inside') {
          listed = '';
          paintOrbit();
          show('orbit');
          tags.hidden = true;
        } else if (mode === 'aboard') {
          seatShown = '';
          paintCockpit();
          show('cockpit');
          const first = berthed().find(({ workspace }) => workspace.agents.length > 0)?.workspace;
          const latest = first ? (first.latest && first.agents.some((agent) => agent.key === first.latest) ? first.latest : first.agents[0].key) : null;
          // A seat with `hold` leaves the view clear that many seconds first (the Giant's shoulder).
          if (latest && seat.hold && !course) setTimeout(() => cabin.sitting() === seat && !panelOpen() && openPanel(latest), seat.hold * 1000);
          else if (latest && !panelOpen() && !course) openPanel(latest);
          seatShown = '';
          paintCockpit();
        }
      } else if (!listing) {
        show('');
      }
    },
    onLeft: (how, out) => {
      mode = 'base';
      listing = false;
      delete document.body.dataset.afoot;
      show('');
      toast('');
      // Walked or stepped off the porch: carry on from there. Out of a room or a seat: stand
      // outside the doors, facing back the way they came (the walker has stood where F was
      // pressed all the while), or out from the doors when that was right here; a porch that
      // says what to face from where it sets them down (`fixed`, cabin.js exitPose) has its way.
      closing = null;
      if (how === 'walked') {
        walker.take(camera);
      } else if (out) {
        const came = walker.position.clone().setY(out.look.y);
        walker.go(out.stand, !out.fixed && Math.hypot(came.x - out.stand.x, came.z - out.stand.z) > 3 ? came : out.look, 0);
      }
      walker.update(0);                             // the deck's view from this frame, not the room's
    },
  });

  // Whether the ship boarded is walked or beamed into and flown from inside its room.
  const specOf = () => SHIPS.find((spec) => spec.id === ship?.id);
  const inside = () => ['walk', 'beam'].includes(specOf()?.interior?.entry);
  // How it flies: { view, create, screen }. A ship flown from inside that does not say is the
  // TARDIS: the view goes out of the room to the time vortex.
  const flightOf = () => specOf()?.interior?.flight ?? { view: 'outside', create: createVortex };
  const windowed = () => inside() && flightOf().view === 'windows';
  // Whether the ship fades from its berth rather than flying out (the TARDIS).
  const vanishes = () => !!specOf()?.depart;
  // Whether the ship has a helm to sit at, and so takes off with T only from there.
  const helmed = () => (specOf()?.interior?.controls ?? []).some((control) => control.act === 'sit' && control.seat?.helm);
  const drive = cabin.drive;

  // The space the ship has flown out for, as the fleet stands now; null once it is gone.
  function visited() {
    const machine = state?.machines.find((entry) => entry.id === dest?.machine);
    const workspace = machine?.online ? machine.workspaces.find((entry) => entry.id === dest.workspace) : null;
    return workspace ? { machine, workspace } : null;
  }

  function tally(agents) {
    const count = (status) => agents.filter((agent) => known(agent.status) === status).length;
    const parts = [`${agents.length} session${agents.length === 1 ? '' : 's'}`];
    for (const [status, word] of [['blocked', 'need you'], ['working', 'working'], ['done', 'finished']]) if (count(status)) parts.push(`${count(status)} ${word}`);
    return parts.join('  ·  ');
  }

  // ---- the path round a body ----

  // How far out the ship goes round body i, and how fast, in radians a second.
  function ring(i) {
    const r = cosmos.radius(i);
    if (i === 0 && cosmos.low) return { far: Math.max(r * cosmos.low.far, r * cosmos.low.clear + ship.span * 0.6), rate: cosmos.low.rate, radius: r };
    return i === 0 ? { far: Math.max(r * 1.13, r * 1.06 + ship.span), rate: 0.02, radius: r } : { far: r * 1.9 + ship.span * 1.3 + 12, rate: 0.075, radius: r };
  }

  // Go round a different body. The ship swings across from one path to the other.
  function focusOn(i) {
    if (!cosmos || i === focus || i >= cosmos.count()) return;
    const far = cosmos.at(i).distanceTo(path.centre);
    shift = { centre: path.centre.clone(), far: path.far, rate: path.rate, radius: path.radius, t: 0, seconds: Math.min(6, 2.6 + far / 1300) };
    focus = i;
    listed = '';
  }

  // Move the ship on along its path and say where it is: the body's middle, the way out
  // from it, and the way the ship is heading. Seen from above the ship goes round
  // anticlockwise, so the body is always on its left.
  const bodies = { at: (i) => cosmos.at(i), ring: (i) => ring(i) };
  function circle(dt) {
    const o = orbitStep({ path, angle, focus, shift, steer, last: steer.last }, bodies, dt);
    angle = o.angle;
    shift = o.shift;
    steer.last = o.last;
    clear(path.at, ship.span * 0.9);                // a swing from one body to another goes round, never through
  }

  // Seen from outside, the body is below: the camera's up and the ship's top are the way out from
  // it. The camera stands off the ship's quarter and above it, looking down far enough that the
  // body's edge curves across the view over the middle, the ship just under it.
  const VIEW = { round: 1.15, over: 0.1, under: -0.03, aside: 0.2 };   // radians: round from dead astern, the edge over the middle of the view, the ship under the edge; and the ship's place left of the middle, a share of how far off it is
  const level = new THREE.Vector3();
  const beside = new THREE.Vector3();
  const frame = new THREE.Matrix4();
  const lean = new THREE.Quaternion();
  const tilt = new THREE.Euler(0, 0, 0, 'YXZ');
  // A session that waits on the owner is worth more than the opening view: while the moon it stands
  // for is over the horizon, the camera comes round the ship, and up as far as keeps the ship in
  // view, until the moon stands right of the middle. Not while the owner looks about themselves.
  const heed = { turn: 0, rise: 0 };
  const toward = new THREE.Vector3();
  const waits = (i) => i > 0 && i !== focus && cosmos.status(i) === 'blocked';
  function attend(dt) {
    if (Math.abs(look.yaw) + Math.abs(look.pitch) > 0.02) return;
    const edge = -Math.acos(Math.min(1, path.radius / path.far));
    const half = (camera.fov * Math.PI) / 360;
    let turn = 0;
    let rise = 0;
    let least = Infinity;
    for (let i = 1; i < cosmos.count(); i += 1) {
      if (!waits(i) || shift) continue;
      toward.copy(cosmos.at(i)).sub(path.at).normalize();
      const up = Math.asin(Math.min(1, Math.max(-1, toward.dot(path.out))));
      if (up < edge + 0.05) continue;               // the body the ship goes round hides it
      const round = Math.atan2(-toward.dot(path.n), toward.dot(path.heading));   // to the right of the way ahead
      const swing = VIEW.round - round + 0.3;
      const least1 = Math.abs(Math.atan2(Math.sin(swing - heed.turn), Math.cos(swing - heed.turn)));
      if (least1 >= least) continue;
      least = least1;
      turn = swing;
      rise = Math.min(0.33, Math.max(0, up - (edge - VIEW.over + half * 0.55)));
    }
    const k = 1 - Math.exp(-dt * 1.1);
    heed.turn += Math.atan2(Math.sin(turn - heed.turn), Math.cos(turn - heed.turn)) * k;
    heed.rise += (rise - heed.rise) * k;
  }
  function stand(off, swing) {
    level.copy(path.heading).applyAxisAngle(path.out, swing + heed.turn - VIEW.round);
    beside.crossVectors(level, path.out);
    let down = Math.acos(Math.min(1, path.radius / path.far));
    for (let i = 0; i < 3; i += 1) down = Math.acos(Math.min(1, path.radius / (path.far + off * Math.sin(down + VIEW.under))));
    offset.copy(level).multiplyScalar(-off * Math.cos(down + VIEW.under)).addScaledVector(path.out, off * Math.sin(down + VIEW.under)).addScaledVector(beside, off * VIEW.aside);
    camera.position.copy(path.at).add(offset);
    clear(camera.position, 2);
    lean.setFromRotationMatrix(frame.makeBasis(beside, path.out, level.negate()));
    camera.quaternion.copy(lean).multiply(lean.setFromEuler(tilt.set(look.pitch + heed.rise - down - VIEW.over, look.yaw, 0)));
  }

  // Put the ship and the camera on the path. `late` is how much of the arrival is still to
  // come, from 1 to 0: the ship runs in from behind and the camera closes up.
  const offset = new THREE.Vector3();
  // A ship the owner rides in the open (interior.flight.ride) is flown level round a planet, so they sit
  // level on it; it goes over into its own flying pose itself. Any other upright hull is tipped nose first.
  const tipped = () => ship.upright && !flightOf().ride;
  function ride(seconds, late = 0, swing = 0) {
    const craft = ship.craft;
    const sublight = flightOf().hangarStyle === 'sublight';
    const run = sublight ? -ship.span * 9 : -900;
    craft.quaternion.copy(banked(path.nose, tipped(), path.roll, path.toward, path.out));
    craft.position.copy(path.at).addScaledVector(path.heading, run * late ** 2);
    if (inside() && vanishes()) {
      tumble(craft, seconds);                       // the TARDIS hangs upright and turns slowly, as it does in space
      beacon(craft.userData.parts, seconds, 0.5);   // its lamp flashing slowly
    }
    else if (ship.spins) craft.rotateY(seconds * 1.3);
    const stretch = sublight || flightOf().stretch === false ? 1 : 1 + 14 * late ** 3;
    craft.scale.set(1, ship.upright ? stretch : 1, ship.upright ? 1 : stretch);
    // `swing` turns the camera round the ship about the way out, the view turning with it.
    stand(8 + ship.span * 2.2 + 70 * late, swing);
  }

  // Push a point out of every body it has strayed into, to just above the surface plus
  // `margin`. A straight swing between two bodies can cut through either; this bends it
  // round the outside instead.
  const away = new THREE.Vector3();
  function clear(point, margin) {
    for (let i = 0; i < cosmos.count(); i += 1) {
      const keep = i === 0 && cosmos.low ? cosmos.radius(i) * cosmos.low.clear + margin * 0.6 : cosmos.radius(i) * 1.06 + margin;
      away.copy(point).sub(cosmos.at(i));
      const d = away.length();
      if (d < keep) point.copy(cosmos.at(i)).addScaledVector(d > 1e-6 ? away.divideScalar(d) : path.n, keep);
    }
  }

  function gapOf() {
    const nearest = (point) => Math.min(...Array.from({ length: cosmos.count() }, (_, i) => point.distanceTo(cosmos.at(i)) - cosmos.radius(i)));
    return { ship: Math.round(nearest(ship.craft.position)), camera: Math.round(nearest(camera.position)) };
  }

  // ---- the lists ----

  function row(cap, title, sub, status, act) {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    if (status) button.dataset.status = status;
    const key = document.createElement('kbd');
    key.textContent = cap;
    const name = document.createElement('b');
    name.textContent = title;
    const rest = document.createElement('span');
    strand(rest, sub);
    button.append(key, name, rest);
    button.addEventListener('click', act);
    item.append(button);
    return item;
  }

  // What is on screen in orbit: the space, its sessions as planet and moons, and which one
  // the ship is going round. The system keeps one body for each session.
  function paintOrbit() {
    if (!cosmos) return;
    const found = visited();
    const agents = found?.workspace.agents ?? [];
    const now = Date.now();
    cosmos.setMoons(Math.max(0, agents.length - 1));
    agents.forEach((agent, i) => cosmos.mark(i, known(agent.status)));
    if (!agents.length) cosmos.mark(0, null);
    if (focus >= Math.max(1, agents.length)) focusOn(0);
    // The space can be missing because its machine has stopped answering for now, not because it closed.
    const machine = state?.machines.find((entry) => entry.id === dest.machine);
    const away = !found && machine && !machine.online;
    const shown = JSON.stringify([dest.workspace, dest.seed, canKeep(), focus, away, found?.workspace.label, found?.workspace.latest, agents.map((agent) => [agent.key, agent.status, nameOf(agent), agent.tab?.label, ctxOf(agent), sinceShort(agent, now)])]);
    if (shown === listed) return;
    listed = shown;
    const many = agents.length > 1;
    const line = (agent, i) => [i === 0 ? 'planet' : `moon ${i}`, many ? tabOf(agent) : '', `${STATE_LABEL[known(agent.status)]} ${sinceShort(agent, now)}`, ctxOf(agent), many && found.workspace.latest === agent.key ? 'latest' : ''];
    el('orbit-space').textContent = found ? found.workspace.label : dest.label;
    el('orbit-line').textContent = found ? [dest.world, tally(agents), `aboard ${ship.name}`].filter(Boolean).join('  ·  ') : away ? `Lost touch with ${machine.name}. Waiting for it to answer.` : 'This space is gone. Head back to base.';
    el('orbit-keep').hidden = !canKeep();
    if (canKeep()) el('orbit-keep').lastChild.textContent = `Make ${dest.world} ${found.workspace.label}'s planet`;
    el('orbit-at').textContent = !agents.length ? (found ? 'No session here now. The planet waits for one.' : '') : `Going round ${focus === 0 ? 'the planet' : `moon ${focus}`}: ${nameOf(agents[Math.min(focus, agents.length - 1)])}`;
    el('orbit-agents').replaceChildren(...agents.map((agent, i) => {
      const item = row(i < 9 ? String(i + 1) : '', nameOf(agent), line(agent, i), known(agent.status), () => visit(i));
      if (i === focus) item.firstChild.setAttribute('aria-current', 'true');
      return item;
    }));
    tags.replaceChildren(...agents.map((agent, i) => {
      const tag = document.createElement('button');
      tag.type = 'button';
      tag.dataset.status = known(agent.status);
      const name = document.createElement('b');
      name.textContent = nameOf(agent);
      const rest = document.createElement('span');
      rest.textContent = `${i === 0 ? 'planet' : `moon ${i}`}  ·  ${STATE_LABEL[known(agent.status)]}`;
      tag.append(name, rest);
      tag.addEventListener('click', () => visit(i));
      return tag;
    }));
  }

  // Whether the world the ship is at can be kept as its space's own planet: one off the map that no
  // space has yet.
  const canKeep = () => mode === 'orbit' && Number.isInteger(dest?.i) && !!visited() && !(state?.machines ?? []).some((machine) => machine.workspaces.some((workspace) => workspace.home === dest.i));
  const keepHere = () => canKeep() && keep({ machine: dest.machine, workspace: dest.workspace, label: visited().workspace.label }, dest.i);
  el('orbit-keep').addEventListener('click', keepHere);

  // Fly to a session's body and open the session.
  function visit(i) {
    const agent = visited()?.workspace.agents[i];
    if (mode !== 'orbit' || !agent) return;
    focusOn(i);
    paintOrbit();
    openPanel(agent.key);
  }

  // Stand each body's name over it on screen, wherever the camera has it in view and no
  // other body stands in front of it. One whose session waits on the owner is never lost: out of
  // view or hidden, its name keeps to the side of the screen it lies on.
  const spot = new THREE.Vector3();
  const sight = new THREE.Line3();
  const nearest = new THREE.Vector3();
  function placeTags() {
    let pinned = 0;
    camera.updateMatrixWorld();
    const w = window.innerWidth;
    const h = window.innerHeight;
    [...tags.children].forEach((tag, i) => {
      if (i >= cosmos.count()) {
        tag.hidden = true;
        return;
      }
      spot.copy(cosmos.at(i)).addScaledVector(path.out, cosmos.radius(i) * 1.08);
      sight.set(camera.position, spot);
      let behind = false;
      for (let j = 0; j < cosmos.count() && !behind; j += 1) {
        if (j !== i) behind = sight.closestPointToPoint(cosmos.at(j), true, nearest).distanceTo(cosmos.at(j)) < cosmos.radius(j);
      }
      spot.applyMatrix4(camera.matrixWorldInverse);
      const back = spot.z > 0;
      const right = spot.x >= 0;
      spot.applyMatrix4(camera.projectionMatrix);
      let x = (spot.x * 0.5 + 0.5) * w;
      let y = (-spot.y * 0.5 + 0.5) * h;
      tag.hidden = behind || back || spot.z > 1 || x < 60 || x > w - 60 || y < 70 || y > h - 40;
      if (i === focus) tag.hidden = true;           // the one the ship goes round is below it, and named in the list
      const kept = tag.hidden && waits(i);
      tag.classList.toggle('pinned', kept);
      if (kept) {
        tag.hidden = false;
        x = right ? w - 130 : 130;
        y = 160 + 62 * pinned;                       // under the corner's icons and over the list of sessions
        pinned += 1;
      }
      if (!tag.hidden) tag.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 100%)`;
    });
  }

  // The spaces berthed with the ship the owner is aboard.
  function berthed() {
    const machine = state?.machines.find((entry) => entry.id === ship.machine);
    if (!machine?.online) return [];
    return machine.workspaces.filter((workspace) => workspace.ship === ship.id).map((workspace) => ({ machine, workspace }));
  }

  function words(tag, text, kind) {
    const item = document.createElement(tag);
    if (kind) item.className = kind;
    item.textContent = text;
    return item;
  }

  // Starting a session asks what to start it with: one of the owner's launchers, typed as it stands.
  function chooser(pick) {
    const box = words('div', '', 'launchers');
    box.append(words('span', 'Start it with'));
    // A group for each engine: its name, then its launchers, one that skips checks saying so.
    for (const { engine, names } of byEngine(state, state.launchers ?? [], ship.machine)) {
      const group = words('div', '', 'engine');
      group.append(words('em', engine));
      for (const name of names) {
        const info = infoOf(state, name, ship.machine);
        const button = words('button', name);
        button.type = 'button';
        button.title = [info.says, info.runs !== name ? info.runs : ''].filter(Boolean).join('\n');
        if (info.checks === 'none') {
          button.dataset.risk = 'true';
          button.append(words('small', 'skips checks'));
        }
        button.addEventListener('click', () => pick(name));
        group.append(button);
      }
      box.append(group);
    }
    const other = document.createElement('input');
    other.dataset.keep = 'alias';
    other.type = 'text';
    other.placeholder = 'another alias';
    other.maxLength = 32;
    other.autocapitalize = 'off';
    other.autocomplete = 'off';
    other.spellcheck = false;
    other.setAttribute('aria-label', 'Another alias or command to start it with');
    other.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') pick(other.value.trim());
    });
    const drop = words('button', 'Cancel');
    drop.type = 'button';
    drop.addEventListener('click', () => {
      choosing = null;
      paintCockpit();
    });
    box.append(other, drop);
    return box;
  }

  async function begin(machine, workspace, launcher) {
    choosing = null;
    seatNote = `Starting ${launcher} in ${workspace.label} on ${machine.name}. This can take half a minute.`;
    paintCockpit();
    const out = await launch({ machine: machine.id, workspace: workspace.id, launcher });
    seatNote = out.ok ? '' : out.error || 'The bridge did not answer.';
    paintCockpit();
  }

  // A ship with no space can be given one. The New space sheet asks for the folder and the
  // launcher, with this ship and its machine already chosen.
  function founder(machine) {
    const block = document.createElement('section');
    block.append(words('h3', 'No space yet'));
    block.append(words('p', `This ship is in ${machine.name}'s hangar, so a space started in it runs on ${machine.name}.`, 'where'));
    const open = words('button', 'Start a space with this ship', 'more');
    open.type = 'button';
    open.addEventListener('click', () => newSpace({ machine: machine.id, ship: ship.id }));
    block.append(open);
    return block;
  }

  // What is on screen from the seat: for each space berthed with this ship, its sessions and
  // the way out to its system. A ship with no space has nowhere to go.
  function paintCockpit() {
    if (mode !== 'aboard' || !cabin.seated()) return;
    const spaces = berthed();
    const now = Date.now();
    const shown = JSON.stringify([ship.key, choosing, seatNote, cabin.afoot(), !!cabin.sitting(), panelOpen(), state?.machines.find((entry) => entry.id === ship.machine)?.online, spaces.map(({ workspace }) => [workspace.id, workspace.label, workspace.latest, workspace.agents.map((agent) => [agent.key, agent.status, nameOf(agent), agent.tab?.label, ctxOf(agent), sinceShort(agent, now)])])]);
    if (shown === seatShown) return;
    seatShown = shown;
    el('cockpit-ship').textContent = ship.name;
    const home = state?.machines.find((entry) => entry.id === ship.machine);
    el('cockpit-role').textContent = spaces.length ? `${spaces[0].machine.name}  ·  ${spaces.length === 1 ? 'one space' : `${spaces.length} spaces`} berthed here` : home?.online ? `${home.name}  ·  no space is berthed with this ship, so it has nowhere to fly yet.` : 'Its machine is not answering, so it has nowhere to fly.';
    let cap = 0;
    const blocks = [];
    for (const { machine, workspace } of spaces) {
      const block = document.createElement('section');
      block.append(words('h3', workspace.label));
      const ready = workspace.agents.length > 0;
      const go = words('button', ready ? 'Take off' : 'Nothing to fly to yet: this space has no session', 'go');
      go.type = 'button';
      go.disabled = !ready;
      if (ready) go.addEventListener('click', () => depart(workspace.id));
      block.append(go);
      const list = document.createElement('ol');
      list.append(...workspace.agents.map((agent) => {
        cap += 1;
        return row(cap < 10 ? String(cap) : '', nameOf(agent), [workspace.agents.length > 1 ? tabOf(agent) : '', `${STATE_LABEL[known(agent.status)]} ${sinceShort(agent, now)}`, ctxOf(agent), workspace.agents.length > 1 && workspace.latest === agent.key ? 'latest' : ''], known(agent.status), () => openPanel(agent.key));
      }));
      block.append(list);
      if (choosing === workspace.id) {
        block.append(chooser((name) => begin(machine, workspace, name)));
      } else {
        const more = words('button', 'New session here', 'more');
        more.type = 'button';
        more.addEventListener('click', () => {
          choosing = workspace.id;
          seatNote = '';
          paintCockpit();
        });
        block.append(more);
      }
      blocks.push(block);
    }
    if (!spaces.length && home?.online) blocks.push(founder(home));
    // Whatever is being typed is carried over to the new list, with the keyboard still on it.
    const carry = choosing ? [...el('cockpit-spaces').querySelectorAll('input[data-keep]')].map((typed) => ({ keep: typed.dataset.keep, value: typed.value, focus: document.activeElement === typed, from: typed.selectionStart, to: typed.selectionEnd })) : [];
    el('cockpit-spaces').replaceChildren(...blocks);
    for (const was of carry) {
      const fresh = el('cockpit-spaces').querySelector(`input[data-keep="${was.keep}"]`);
      if (!fresh) continue;
      fresh.value = was.value;
      if (was.focus) {
        fresh.focus();
        fresh.setSelectionRange(was.from, was.to);
      }
    }
    el('cockpit-note').textContent = seatNote;
  }

  function show(name) {
    el('orbit').hidden = name !== 'orbit';
    tags.hidden = name !== 'orbit';
    el('cockpit').hidden = name !== 'cockpit';
    if (mode === 'base') delete document.body.dataset.away;
    else document.body.dataset.away = mode;
  }

  // ---- the trip ----

  function board(key, area = null, at = null, facing = null) {
    const found = sorties.list().find((entry) => entry.key === key);
    const where = sorties.track(key);
    if (mode !== 'base' || !found || found.state !== 'docked' || !where) return false;
    // A ship whose machine is not answering stands dark: nothing aboard it can be reached.
    const home = state?.machines.find((entry) => entry.id === found.machine);
    if (home && !home.online) {
      toast(`${found.name} is dark: ${home.name} ${darkLine(home).toLowerCase()}`);
      return false;
    }
    if (!area) {
      const craft = sorties.craft(key)?.craft;
      const boardingArea = craft?.userData.spec.interior?.boardingArea;
      if (boardingArea) {
        const { x, y, z } = walker.feet;
        area = boardingArea(craft.worldToLocal(new THREE.Vector3(x, y, z)).toArray());
      }
    }
    if (!cabin.enter(key, area, at, facing)) return false;
    shipKey = key;
    ship = { key, name: found.name, id: found.id, machine: found.machine, upright: where.upright, span: Math.max(where.size.x, where.size.y, where.size.z), spins: where.vanish, craft: null };
    mode = 'aboard';
    spent = pressing;
    choosing = null;
    seatNote = '';
    view = 'inside';
    if (inside()) walker.pause();                   // on foot aboard: the mouse goes on looking round
    else walker.release();                          // straight into a seat: the cursor is wanted for its card
    listing = false;
    vortex = null;
    watch = null;
    cutAt = -1;
    show('');
    toast('');
    feed();
    return true;
  }

  // N or H aboard: straight to the helm, wherever in the ship the owner is, and its card and the
  // latest session's window come up as they do on sitting there. A ship with no helm (the
  // TARDIS) takes them to its console and lists the sessions on its monitor. Sitting at the
  // helm already, or with a window open (where N is the next that needs the owner), it does nothing.
  // Pressed while a beam, a dip, a lift or the boarding fade is under way, it is kept and done as
  // soon as that is over (helmCall in cabin.js says which moments only put it off).
  const helmNow = (age = 0) => helmCall({
    open: (mode === 'aboard' || mode === 'orbit' || flownFromRoom()) && inside() && view === 'inside' && !panelOpen() && !cabin.leaving(),
    there: helmed() ? !!cabin.sitting()?.helm : listing,
    held: !cabin.seated() || cabin.carried() || cabin.beaming() || !!watch,
    age,
  });
  const canHelm = () => helmNow() === 'go';
  // In a flight seen through the windows the owner is free to walk or sit (contract.md), so the
  // helm is gone to then too, while the view is in the room and not out watching the ship; the
  // TARDIS's room goes out to the vortex.
  const flownFromRoom = () => windowed() && ['lift', 'jump', 'drop', 'land'].includes(mode);
  function toHelm() {
    helmAsked = null;
    const call = helmNow();
    if (call === 'go') cabin.toHelm(() => helmed() || atWork());
    else if (call === 'wait') helmAsked = performance.now();
  }
  // Each frame while a press waits: go once the moment has passed, or let it lapse.
  function settleHelm() {
    const call = helmNow((performance.now() - helmAsked) / 1000);
    if (call === 'wait') return;
    helmAsked = null;
    if (call === 'go') cabin.toHelm(() => helmed() || atWork());
  }
  // Each frame while a take-off waits on the doors: go once they are shut, and let it lapse if
  // the owner has got up from the helm or the ship is no longer on its berth to leave.
  function settleDeparture() {
    const { id, at } = closing;
    if (mode !== 'aboard' || !cabin.seated() || (helmed() && !cabin.sitting()?.helm)) {
      closing = null;
      return;
    }
    depart(id);
    if (closing && performance.now() - at > (CLOSING + 1) * 1000) closing = null;   // its space went meanwhile: nothing left to take off for
  }
  function atWork() {
    list(true);
    const key = latestKey();
    if (key && !panelOpen()) openPanel(key);
  }

  // Take off for the system of one of the spaces berthed with this ship.
  function depart(id) {
    const found = berthed().find(({ workspace }) => workspace.id === id);
    if (mode !== 'aboard' || !cabin.seated() || !found?.workspace.agents.length) return;
    if (inside()) {
      // Flown from inside: the owner stays in the room, which takes off round them. The box
      // fades from its berth once the view is out there to watch it go.
      if (cabin.where() !== 'room' || sorties.track(shipKey)?.state !== 'docked') return;
      // A ship that flies off its berth shuts what stands open first, and leaves once it is shut:
      // the canopy down and the ladder in, the ramp up (settleDeparture).
      if (windowed() && departCall({ shut: cabin.shut(), age: closing?.id === id ? (performance.now() - closing.at) / 1000 : 0 }) === 'wait') {
        if (closing?.id !== id) closing = { id, at: performance.now() };
        cabin.doors(false);
        return;
      }
      closing = null;
    } else {
      cabin.stow();
      if (!sorties.launch(shipKey, found.workspace.label)) {
        cancel();
        return;
      }
    }
    const { machine, workspace } = found;
    const kept = Number.isInteger(workspace.home) ? workspace.home : null;
    dest = { machine: machine.id, workspace: id, label: workspace.label, ...skyOf(machine.id, workspace), world: kept === null ? null : worlds()[kept].name, i: kept, picked: false };
    if (course) dest = { ...dest, ...towards(course.world) };
    course = null;
    if (inside()) {
      list(false);
      outbound = true;
      if (windowed()) takeOff();
      else lift();
      return;
    }
    mode = 'launch';
    t = 0;
    switched = false;
    eye.reset();
    aim.copy(sorties.track(shipKey).at);
    show('skip');
    toast(`${ship.name} is taking off`);
  }

  // ---- the galaxy map ----

  // Where a world picked on the map is. The planet of a space of the owner's brings that space's own
  // sessions; at any other the ship's own space goes along.
  const towards = (world) => ({
    seed: world.seed, custom: world.custom ?? null, picked: true, ...(world.home ?? {}),
    ...(Number.isInteger(world.i) ? { world: world.name, i: world.i } : { world: null, i: null }),
  });

  // Fly to a world off the map: from orbit straight there; from the ship the owner is in, or the one
  // at `key` boarded for it, as soon as they are at its helm. Says whether a ship is going.
  function flyTo(world, key = null) {
    if (mode === 'orbit') {
      hop(world);
      return true;
    }
    if (mode === 'aboard' && !berthed().some(({ workspace }) => workspace.agents.length)) {
      toast('This ship has no session to fly with');
      return false;
    }
    if (mode !== 'aboard' && !(mode === 'base' && key && board(key, 'helm'))) return false;
    course = { world, by: performance.now() + COURSE * 1000 };
    toast(`Course set for ${world.name}`);
    return true;
  }
  // Each frame while a course waits: to the helm, then away. It lapses if the ship cannot be got off.
  function settleCourse() {
    if (mode !== 'aboard' || performance.now() > course.by) {
      course = null;
      return;
    }
    if (!cabin.seated() || cabin.carried() || cabin.beaming() || panelOpen() || closing) return;
    if (inside() && helmed() && !cabin.sitting()?.helm) {
      if (helmAsked === null) toHelm();
      return;
    }
    const ready = berthed().filter(({ workspace }) => workspace.agents.length);
    const own = ready.find(({ machine, workspace }) => machine.id === course.world.home?.machine && workspace.id === course.world.home?.workspace);
    if (ready.length) depart((own ?? ready[0]).workspace.id);
  }

  // From one system to another, the ship and whoever is in it as they are: lightspeed drawn over
  // the view, and the system changed behind it.
  let hopping = null;
  let watched = false;                              // whether the hop is seen from outside at its end
  function hop(world) {
    watched = inside() && (view === 'outside' || !windowed());
    if (inside() && view === 'outside') lookOut(false);
    if (inside()) list(false);
    hopping = world;
    mode = 'hop';
    t = 0;
    switched = false;
    show('');
    toast(`Bound for ${world.name}`);
  }
  function hopFrame(dt, seconds) {
    const p = Math.min(1, t / WARP);
    if (!switched && p >= SWITCH) {
      leave();
      dest = { ...dest, ...towards(hopping) };
      hopping = null;
      cross();
      if (inside()) {
        camera.near = base.near;                    // the owner's eye is still in the room
        camera.far = base.far;
        camera.updateProjectionMatrix();
        cabin.setOutside({ scene: cosmos.scene, craft: ship.craft, step: false, depth: DEPTH, kind: 'orbit' });
      }
    }
    circle(dt);
    if (!inside()) ride(seconds, switched ? 1 : 0);
    else if (windowed()) cruise();
    else moor();
    warp.hidden = false;
    drawWarp(p < SWITCH ? p / SWITCH : 1 - (p - SWITCH) / (1 - SWITCH), p < SWITCH ? Math.max(0, (p - SWITCH + 0.2) / 0.2) : 1 - (p - SWITCH) / (1 - SWITCH));
    if (p < 1) return;
    warp.hidden = true;
    t = 0;
    listed = '';
    if (!inside()) {
      mode = 'arrive';
      return;
    }
    mode = 'orbit';
    paintOrbit();
    if (cabin.sitting()?.helm) {
      show('orbit');
      tags.hidden = true;
    }
    feed();
    if (watched) lookOut(true);
  }

  function cancel() {
    mode = 'base';
    show('');
  }

  // Change the view from the station to the space's system, with the ship still far out.
  function cross() {
    switched = true;
    const system = systemOf(dest.seed, dest.custom);
    // A ship can dress its destination and use the resulting planet in its flight idle.
    const prepare = inside() && flightOf()?.prepareSystem;
    cosmos = createCosmos(prepare ? prepare(system, dest) : system);
    if (prepare) drive.planet = cosmos.system.planet;
    depth = { near: camera.near, far: camera.far };
    camera.near = DEPTH.near;
    camera.far = DEPTH.far;
    camera.updateProjectionMatrix();
    ship.craft = buildShip(ship.id);
    setGear(ship.craft, 1);
    flightOf()?.orbitBurn?.(ship.craft.userData.parts);
    hideGround(ship.craft);
    cosmos.scene.add(ship.craft);
    if (inside() && vanishes()) {
      // In orbit the box is lit mostly from behind: a soft light carried before its doors
      // keeps it blue rather than a black shape against the planet.
      fill = new THREE.PointLight('#C9DAFF', 60, 40, 1.4);
      fill.position.set(5, 7, 11);
      ship.craft.add(fill);
    }
    if (inside()) drive.sky = cosmos.system.suns[0]?.color ?? null;
    // The plane the ship circles in: nearly level, leaning a little, as the system says.
    const { lean, turn } = cosmos.system.path;
    const n = new THREE.Vector3(Math.sin(lean) * Math.cos(turn), Math.cos(lean), Math.sin(lean) * Math.sin(turn));
    const u = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
    path = { n, u, v: new THREE.Vector3().crossVectors(n, u), at: new THREE.Vector3(), out: new THREE.Vector3(), heading: new THREE.Vector3(), centre: new THREE.Vector3(), far: 0, rate: 0, radius: 0 };
    // Arrive over the day side, about 50 degrees short of sunset and heading for it, so the first
    // view is of lit ground with the night coming over the edge ahead; a little different each system.
    const sunward = new THREE.Vector3(...cosmos.system.suns[0].dir);
    angle = Math.atan2(sunward.dot(path.v), sunward.dot(path.u)) + ARRIVES + ((seedOf(dest.seed) % 100) / 100 - 0.5) * 0.3;
    focus = 0;
    shift = null;
    steer = {};
    homing = null;
    look = { yaw: 0, pitch: 0 };
    heed.turn = 0;
    heed.rise = 0;
    listed = '';
    paintOrbit();
    circle(0);
  }

  // Leave the system behind: the view is the station's again.
  function leave() {
    fill?.dispose();
    fill = null;
    drive.sky = null;
    delete drive.planet;
    ship.craft.removeFromParent();
    ship.craft = null;
    cosmos.dispose();
    cosmos = null;
    tags.replaceChildren();
    camera.near = depth.near;
    camera.far = depth.far;
    camera.updateProjectionMatrix();
  }

  function home() {
    if (mode !== 'orbit') return;
    if (inside()) {
      if (view === 'outside') lookOut(false);
      list(false);
      outbound = false;
      if (windowed()) takeOff();
      else lift();
      return;
    }
    mode = 'back';
    t = 0;
    switched = false;
    show('');
  }

  // ---- flying from inside ----

  // What a control in the room does, by its act.
  function act(name) {
    if (!name || !ship) return;
    if (name === 'doors') {
      cabin.doors(drive.ajar < 0.5);
    } else if (name === 'sessions') {
      list(!listing);
    } else if (name === 'reply') {
      const key = panelKey() ?? latestKey();
      if (key) reply?.(key);
    } else if (name === 'depart') {
      if (mode !== 'aboard') return;
      const ready = berthed().filter(({ workspace }) => workspace.agents.length);
      if (ready.length === 1) depart(ready[0].workspace.id);
      else list(true);
    } else if (name === 'home') {
      home();
    } else if (name === 'scanner') {
      lookOut(view === 'inside');
    } else if (name === 'beam') {
      if (!cabin.beam()) toast(drive.outside === 'hangar' ? 'Stand on the pad to beam out' : 'There is nothing to beam down to out here');
    }
  }

  // The session a reply goes to when no window is open: the latest of the space visited, or
  // of the first space berthed here.
  function latestKey() {
    const spaces = dest ? [visited()].filter(Boolean) : berthed();
    const first = spaces.find(({ workspace }) => workspace.agents.length)?.workspace;
    if (!first) return null;
    return first.latest && first.agents.some((agent) => agent.key === first.latest) ? first.latest : first.agents[0].key;
  }

  // Show or hide the list of sessions by the monitor: the seat's list while berthed, the
  // system's list in orbit.
  function list(on) {
    listing = on;
    drive.screen = on ? 'sessions' : 'idle';
    if (mode === 'orbit' && view === 'inside') {
      if (on) {
        listed = '';
        paintOrbit();
      }
      show(on ? 'orbit' : '');
      tags.hidden = true;                           // the names over the bodies belong to the view from outside
    } else if (mode === 'aboard') {
      if (on) {
        seatShown = '';
        paintCockpit();
      }
      show(on ? 'cockpit' : '');
    }
  }

  // The sessions and their states, for the room's monitor and its cloister bell.
  // `empty` is true for a ship with no space berthed with it, so a display can say how to start one.
  function feed() {
    if (!ship || !inside()) return;
    const agents = dest ? visited()?.workspace.agents ?? [] : berthed().flatMap(({ workspace }) => workspace.agents);
    drive.sessions = agents.map((agent) => ({ key: agent.key, name: nameOf(agent), status: known(agent.status), ctx: agent.meter?.gauges.find((gauge) => gauge.name.toLowerCase() === 'ctx')?.pct ?? null }));
    drive.cloister = drive.sessions.some((entry) => entry.status === 'blocked');
    drive.empty = !dest && berthed().length === 0;
  }

  // ---- flying with the owner kept in the room ----

  // Leave the berth, or the path round the planet. From the berth the ship winds up and flies
  // out of the hangar as any ship does, the owner watching it through the windows; from orbit
  // it spools up where it is. Either way it then jumps.
  function takeOff() {
    mode = 'lift';
    t = 0;
    drive.phase = 'lift';
    drive.screen = 'flight';
    cabin.doors(false);
    show('');
    if (outbound) {
      if (!sorties.launch(shipKey, dest.label)) {
        mode = 'aboard';
        drive.phase = 'docked';
        drive.screen = 'idle';
        return;
      }
      toast(`${ship.name} is taking off`);
    }
    if (!outbound || !(flightOf().bridgeDeparture || flightOf().ride)) watchOut(outbound ? 'hangar' : 'orbit');
  }

  // Into the ship's own flight effect: what lies outside its windows and on its screens until it
  // comes out the other end. Going out, the system is made ready on the way; coming home, it is
  // left behind.
  function jump() {
    if (watch) watchIn();
    const credits = drive.sessions.slice(0, 3).map((entry) => entry.name);
    const title = outbound ? dest.label : state?.machines.find((entry) => entry.id === ship.machine)?.name ?? ship.name;
    const flight = flightOf();
    const options = { craft: null, credits, title, outbound, system: dest ? systemOf(dest.seed, dest.custom) : null, home: HOME_KIT };
    if (!flight.chase) effect = flight.create(options);
    jumped = 0;
    if (outbound) {
      sorties.skip(shipKey);
      cross();
      if (flight.chase) effect = flight.create({ ...options, craft: ship.craft });
      camera.near = base.near;
      camera.far = base.far;
      camera.updateProjectionMatrix();
    } else {
      if (flight.chase) effect = flight.create({ ...options, craft: ship.craft });
      leave();
    }
    cabin.setOutside({ scene: effect.scene, craft: beyond, step: false, depth: effect.depth ?? null, kind: 'flight', before: (eye) => effect?.frame(jumped, eye, outbound) });
    mode = 'jump';
    t = 0;
    drive.phase = 'jump';
    drive.jump = 0;
  }

  // Out of the effect: into the path round the planet, or into the hangar to fly in to the berth.
  function drop() {
    effect.dispose();
    effect = null;
    if (outbound) {
      cruise();
      cabin.setOutside({ scene: cosmos.scene, craft: ship.craft, step: false, depth: DEPTH, kind: 'orbit' });
    } else {
      sorties.recall(shipKey);
      cabin.setOutside(null);
    }
    mode = 'drop';
    t = 0;
    drive.phase = 'drop';
    drive.jump = null;
    // Home, it is watched from outside flying in to its berth. Out, the owner stays in the room:
    // back in it if the jump ended in a shot from outside, and either way out of black.
    // A ship the owner rides (interior.flight.ride) keeps them on it in the hall both ways.
    if (!outbound && !flightOf().ride) watchOut('hangar');
    else if (watch) watchIn();
    else cutAt = performance.now();
  }

  // A windowed ship on its path round the body it is with: its top away from the body, its nose
  // along the path and down toward the body until the body's edge stands `dip` radians over the
  // line ahead (its flight's own, or DIP), so the edge curves across its windows.
  const along = new THREE.Vector3();
  const DIP = 0.14;
  function cruise() {
    ship.craft.position.copy(path.at);
    ship.craft.scale.set(1, 1, 1);
    const down = Math.PI / 2 - Math.asin(Math.min(0.95, path.radius / path.far)) + (flightOf().dip ?? DIP);
    along.copy(path.nose).multiplyScalar(Math.cos(down)).addScaledVector(path.out, -Math.sin(down));
    ship.craft.quaternion.copy(banked(along, tipped(), path.roll, path.toward, path.out));
  }

  // Home: the ship is on its berth again, the owner still in the room.
  function homeAgain() {
    if (watch) watchIn();
    mode = 'aboard';
    drive.phase = 'docked';
    drive.flight = 0;
    drive.shake = 0;
    drive.screen = 'idle';
    dest = null;
    show(cabin.sitting()?.helm ? 'cockpit' : '');
    seatShown = '';
    paintCockpit();
    toast(`${ship.name} is home`);
    feed();
  }

  // Heading home from orbit (turns.js homeward): from where the ship is on its path, the way it
  // is going and the way it turns. The camera starts where it watches the ship in orbit,
  // rides along while the ship holds its line, slows to a stop as it turns, and turns to follow it.
  function turnHome(seconds) {
    ride(seconds);
    const inward = path.n.clone().negate();         // level with the ground below, away from the camera
    const heading = path.nose.clone();
    inward.addScaledVector(heading, -inward.dot(heading)).normalize();
    const gaze = camera.getWorldDirection(new THREE.Vector3());
    return {
      way: homeward({ at: ship.craft.position.clone(), heading, inward, speed: path.rate * path.far, span: ship.span }),
      heading,
      from: ship.craft.quaternion.clone(),
      up: path.out.clone(),
      camera: camera.position.clone(),
      look: gaze,
      aim: new THREE.Vector3(),
    };
  }
  function headHome(t) {
    const craft = ship.craft;
    const pose = homing.way.pose(t);
    craft.position.copy(pose.at);
    craft.quaternion.copy(homing.from).slerp(banked(pose.nose, ship.upright, pose.roll, pose.toward, homing.up), smooth(t / HOME.hold));
    const stretch = flightOf().hangarStyle === 'sublight' || flightOf().stretch === false ? 1 : 1 + 14 * pose.late ** 6;
    craft.scale.set(1, ship.upright ? stretch : 1, ship.upright ? 1 : stretch);
    camera.position.copy(homing.camera).addScaledVector(homing.heading, homing.way.travel(t));
    clear(camera.position, 2);
    // At first the camera looks where it looked in orbit; it turns to keep the ship in view as
    // it comes round.
    const ahead = homing.camera.distanceTo(pose.at);
    homing.aim.copy(camera.position).addScaledVector(homing.look, ahead).lerp(pose.at, smooth((t - 0.3) / 1.6));
    camera.up.copy(homing.up);
    camera.lookAt(homing.aim);
    camera.up.copy(UP);
  }

  // One moment of a windowed flight.
  function windowFlight(dt, seconds) {
    if (mode === 'lift') {
      if (outbound) {
        // Ships with a departure view keep the bridge through wind-up and initial lift.
        const craft = sorties.track(shipKey);
        drive.flight = Math.min(1, t / 5);
        drive.shake = 0.35 * (1 - Math.exp(-t * 2));
        if (!craft || craft.state === 'away' || craft.state === 'docked') jump();
        else if (watch === 'hangar') watchHangar(dt);
        else if (!flightOf().ride && craft.state !== 'winding' && craft.state !== 'lifting') watchOut('hangar');
      } else {
        // Watched from outside: it holds its path a moment, banks round toward the planet, and
        // flies back past the camera nose first the way it came in, and is gone.
        homing ??= turnHome(seconds);
        const p = Math.min(1, t / homing.way.seconds);
        drive.flight = p;
        drive.shake = 0.35 * p * p;
        circle(dt);
        headHome(Math.min(t, homing.way.seconds));
        if (p === 1) {
          ship.craft.scale.set(1, 1, 1);
          homing = null;
          jump();
        }
      }
    } else if (mode === 'jump') {
      jumped = Math.min(1, t / effect.seconds);
      drive.jump = jumped;                          // the ship's instruments keep step with what its windows show
      drive.flight = 1;
      drive.shake = 0.12;
      if (jumped === 1) {
        drop();
      } else if (!outbound && effect.observe?.(jumped, camera)) {
        if (watch !== 'approach') {
          watchOut('approach');
          camera.far = effect.depth?.far ?? base.far;
          camera.updateProjectionMatrix();
        }
      } else if (effect.exterior?.(jumped, camera)) {
        if (watch !== 'jump') {
          watchOut('jump');
          cutFrame();
        }
        effect.frame(jumped, camera, outbound);
      } else if (watch === 'jump') {
        watchIn();
        cutFrame();
      }
    } else if (mode === 'drop') {
      if (outbound) {
        // Seen from the room: out of the jump and steadying on its path round the planet.
        const p = Math.min(1, t / SETTLE);
        drive.flight = 1 - p;
        drive.shake = 0.4 * (1 - p) ** 2;
        circle(dt);
        cruise();
        flightOf().arrivalBurn?.(ship.craft.userData.parts, p);
        if (p === 1) {
          mode = 'orbit';
          drive.phase = 'orbit';
          drive.flight = 0;
          drive.shake = 0;
          drive.screen = 'idle';
          listed = '';
          paintOrbit();
          if (cabin.sitting()?.helm) {
            show('orbit');
            tags.hidden = true;
          }
          toast(`${ship.name} is in orbit. V looks outside; Home flies back`);
          feed();
        }
      } else {
        const craft = sorties.track(shipKey);
        drive.flight = 0.6;
        drive.shake = 0.15;
        if (watch === 'hangar') watchHangar(dt);
        if (!craft || craft.state === 'landing') {
          mode = 'land';
          t = 0;
          drive.phase = 'land';
        }
        if (!craft || craft.state === 'docked') homeAgain();
      }
    } else if (mode === 'land') {
      const craft = sorties.track(shipKey);
      drive.flight = Math.max(0, 0.6 - t * 0.5);
      drive.shake = 0.25 * Math.max(0, 1 - t);
      if (watch === 'hangar') watchHangar(dt);
      if (!craft || craft.state === 'docked') homeAgain();
    }
  }

  // Out of the room to watch a windowed ship from outside: in the hangar as it leaves or comes
  // home, or on its path round the planet. The room waits as it was, the owner in it.
  function watchOut(where) {
    cabin.steer(false);
    delete document.body.dataset.afoot;
    watch = where;
    look = { yaw: 0, pitch: 0 };
    camera.near = where === 'orbit' ? DEPTH.near : base.near;
    camera.far = where === 'orbit' ? DEPTH.far : base.far;
    camera.updateProjectionMatrix();
    cabin.peek(where === 'hangar');
    eye.reset();
    if (where === 'hangar') watchHangar(0, true);
    cutAt = performance.now();
  }

  // Back into the room, where the owner was.
  function watchIn() {
    watch = null;
    cabin.peek(false);
    camera.near = base.near;
    camera.far = base.far;
    camera.updateProjectionMatrix();
    cabin.steer(true);
    document.body.dataset.afoot = 'true';
    cutAt = performance.now();
  }

  // A ship in the hangar, watched from outside, in the shots hangareye.js frames with a clear
  // sight of it: a cut to the next shot comes up out of black, one within a shot is straight.
  function watchHangar(dt, snap = false) {
    const craft = sorties.track(shipKey);
    if (!craft) return;
    const sight = craft.sight();
    if (eye.frame(craft, dt, snap, sight.field, sight.wall) === 'shot') cutAt = performance.now();
  }

  // Coming up out of black after a cut, over CUT seconds.
  function cutFrame() {
    if (cutAt < 0) return;
    const k = 1 - (performance.now() - cutAt) / (CUT * 1000);
    if (k <= 0) {
      cutAt = -1;
      warp.hidden = true;
      return;
    }
    warp.hidden = false;
    pen.clearRect(0, 0, warp.width, warp.height);
    pen.fillStyle = `rgba(3,5,10,${(k * k).toFixed(3)})`;
    pen.fillRect(0, 0, warp.width, warp.height);
  }

  // The room heaves and the rotor rises and falls: the start of a flight either way.
  function lift() {
    mode = 'lift';
    t = 0;
    switched = false;
    drive.phase = 'lift';
    drive.screen = 'flight';
    cabin.doors(false);
    show('');
    if (outbound) toast(`${ship.name} is dematerialising`);
  }

  // How the box fades from where it stands, or back, and how long that takes.
  const departOf = () => SHIPS.find((spec) => spec.id === ship.id).depart;
  const fading = () => departOf().seconds;

  // The view goes out of the room to watch the box: on its berth in the hangar, or on its path
  // in orbit. The room stays as it is, and the owner in it.
  function goOut(where) {
    cabin.steer(false);
    delete document.body.dataset.afoot;
    watch = where;
    look = { yaw: 0, pitch: 0 };
    lens = camera.fov;
    camera.near = where === 'orbit' ? DEPTH.near : base.near;
    camera.far = where === 'orbit' ? DEPTH.far : base.far;
    camera.updateProjectionMatrix();
    cabin.peek(where === 'berth');
  }

  // Leaving: the box is watched fading from where it stands, its lamp flaring at each ebb.
  function vanish() {
    goOut(outbound ? 'berth' : 'orbit');
    if (outbound) sorties.launch(shipKey, dest.label);
    mode = 'vanishing';
    t = 0;
  }

  // Out to the vortex: the room is left behind on screen for the flight itself. Going out, the
  // system is made ready on the way; coming back, the ship is put back on its berth.
  function enterVortex() {
    cabin.steer(false);
    cabin.peek(false);
    bloom(0);                                       // the vortex opens in its own white
    watch = null;
    delete document.body.dataset.afoot;
    document.body.dataset.titles = 'true';
    lens = camera.fov;
    // The opening titles, cast from the owner's own sessions, and the episode named for where
    // the box is bound: the space's name going out, its machine's coming home.
    const credits = drive.sessions.slice(0, 3).map((entry) => entry.name);
    const title = outbound ? dest.label : state?.machines.find((entry) => entry.id === ship.machine)?.name ?? ship.name;
    vortex = createVortex({ craft: buildShip(ship.id), credits, title });
    if (outbound) {
      sorties.skip(shipKey);
      cross();
      camera.near = base.near;
      camera.far = base.far;
    } else {
      leave();
      cabin.setOutside(null);
    }
    camera.updateProjectionMatrix();
    mode = 'vortex';
    t = 0;
    drive.phase = 'vortex';
  }

  // Out of the flash at the end of the vortex, to watch the box fade in where it has come to:
  // over the planet, or back on its berth.
  function leaveVortex() {
    vortex.dispose();
    vortex = null;
    delete document.body.dataset.titles;
    camera.fov = lens;
    camera.updateProjectionMatrix();
    if (outbound) {
      moor();
      cabin.setOutside({ scene: cosmos.scene, craft: ship.craft, step: false, depth: DEPTH, kind: 'orbit' });
    } else {
      sorties.recall(shipKey);
    }
    goOut(outbound ? 'orbit' : 'berth');
    mode = 'appearing';
    t = 0;
    drive.phase = 'land';
  }

  // Back in the room as it settles.
  function goIn() {
    watch = null;
    cabin.peek(false);
    camera.fov = lens;
    camera.near = base.near;
    camera.far = base.far;
    camera.updateProjectionMatrix();
    if (outbound) moor();
    cabin.steer(true);
    document.body.dataset.afoot = 'true';
    mode = 'land';
    t = 0;
    drive.phase = 'land';
  }

  // The box on its berth, watched from the deck in front of it and a little to one side, from
  // a little under eye height, so it stands tall. The camera closes in a little while it is watched.
  const side = new THREE.Vector3();
  const berthAim = new THREE.Vector3();
  function atBerth(p) {
    const craft = sorties.track(shipKey);
    if (!craft) return;
    side.crossVectors(craft.forward, UP).normalize();
    const span = Math.max(craft.size.x, craft.size.y, craft.size.z);
    const near = 1.05 - 0.1 * p;
    camera.position.copy(craft.home).addScaledVector(craft.forward, (span * 1.15 + 3) * near).addScaledVector(side, (span * 0.4 + 1) * near).addScaledVector(UP, 1.5);
    camera.lookAt(berthAim.copy(craft.home).addScaledVector(UP, craft.size.y * 0.5));
  }

  // White-gold over the whole view, brightest in the middle: `amount` 0 none to 1 all.
  function bloom(amount) {
    warp.hidden = amount <= 0;
    if (warp.hidden) return;
    const w = warp.width;
    const h = warp.height;
    const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.hypot(w, h) / 2);
    light.addColorStop(0, `rgba(${GOLD},${Math.min(1, amount * 1.6)})`);
    light.addColorStop(1, `rgba(${GOLD},${amount * amount})`);
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = light;
    pen.fillRect(0, 0, w, h);
  }

  // How white the view is `t` seconds into a stretch `seconds` long that comes out of white
  // when `from` is set and goes into it when `into` is.
  const whiteness = (t, seconds, from, into) => Math.max(from ? 1 - Math.min(1, t / BLOOM.out) : 0, into ? Math.min(1, Math.max(0, (t - (seconds - BLOOM.into)) / BLOOM.into)) : 0) ** 1.5;

  // In orbit seen from inside, the box stands on its path with its back to the stars and its
  // doors looking ahead and down, so the planet's edge curves across the lower doorway and the
  // surface slides by beneath the sill.
  const ahead = new THREE.Vector3();
  const DOWN = 0.56;                                // radians the doors look down toward the planet
  function moor() {
    ship.craft.position.copy(path.at);
    ship.craft.scale.set(1, 1, 1);
    ship.craft.up.copy(path.out);
    ship.craft.lookAt(ahead.copy(path.nose).multiplyScalar(Math.cos(DOWN)).addScaledVector(path.out, -Math.sin(DOWN)).add(path.at));
  }

  // V or the scanner: watch the ship from outside, as any other ship is watched, and back.
  function lookOut(on) {
    if (mode !== 'orbit' || !inside()) return;
    view = on ? 'outside' : 'inside';
    cabin.steer(!on);
    camera.near = on ? DEPTH.near : base.near;
    camera.far = on ? DEPTH.far : base.far;
    camera.updateProjectionMatrix();
    if (on) delete document.body.dataset.afoot;
    else document.body.dataset.afoot = 'true';
    if (on) {
      look = { yaw: 0, pitch: 0 };
      listed = '';
      paintOrbit();
      show('orbit');
    } else {
      listing = false;
      show('');
    }
  }

  // Where a point in the room would be in the system, for the system's sky to sit round.
  const proxy = { position: new THREE.Vector3() };
  function eyeOutside() {
    const plan = specOf().interior.plan;
    const { ship: a, room: b, scale = 1, turn = 0 } = plan.hull ?? plan.threshold;
    if (scale === 1 && turn === 0) {
      proxy.position.set(camera.position.x - (b[0] - a[0]), camera.position.y - (b[1] - a[1]), camera.position.z - (b[2] - a[2]));
    } else {
      const dx = (camera.position.x - b[0]) / scale;
      const dz = (camera.position.z - b[2]) / scale;
      proxy.position.set(a[0] + dx * Math.cos(turn) - dz * Math.sin(turn), a[1] + (camera.position.y - b[1]) / scale, a[2] + dx * Math.sin(turn) + dz * Math.cos(turn));
    }
    ship.craft.localToWorld(proxy.position);
    return proxy;
  }

  function drawWarp(strength, flash) {
    const w = warp.width;
    const h = warp.height;
    pen.clearRect(0, 0, w, h);
    pen.fillStyle = `rgba(2,4,10,${Math.min(1, strength * 1.5)})`;
    pen.fillRect(0, 0, w, h);
    const reach = Math.hypot(w, h) / 2;
    pen.lineCap = 'round';
    for (const streak of streaks) {
      const inner = reach * streak.r * (0.25 + 0.75 * (1 - strength * 0.6));
      const outer = inner + reach * (0.01 + strength * strength * (0.25 + streak.r * 0.9));
      pen.strokeStyle = streak.c;
      pen.globalAlpha = Math.min(1, 0.25 + strength);
      pen.lineWidth = streak.w * (1 + strength * 2.2) * (w / 1440);
      pen.beginPath();
      pen.moveTo(w / 2 + Math.cos(streak.a) * inner, h / 2 + Math.sin(streak.a) * inner);
      pen.lineTo(w / 2 + Math.cos(streak.a) * outer, h / 2 + Math.sin(streak.a) * outer);
      pen.stroke();
    }
    pen.globalAlpha = 1;
    if (flash > 0) {
      pen.fillStyle = `rgba(235,246,255,${flash})`;
      pen.fillRect(0, 0, w, h);
    }
  }

  function sizeWarp() {
    const ratio = Math.min(window.devicePixelRatio || 1, GRAPHICS.pixelRatio);   // as the world canvas is sized (main.js)
    warp.width = Math.round(window.innerWidth * ratio);
    warp.height = Math.round(window.innerHeight * ratio);
  }

  window.addEventListener('resize', sizeWarp);
  sizeWarp();

  // What Space, Enter (and outside the room Esc) do during a flight: cut the scene short.
  // Every scene of a flight, from the first spool-up to settling in orbit or on the berth.
  const SCENES = ['launch', 'warp', 'arrive', 'back', 'lift', 'jump', 'drop', 'land', 'vanishing', 'vortex', 'appearing', 'hop'];
  const skippable = () => SCENES.includes(mode) && !rushing;
  // Skip to the end of the flight: in orbit going out, on the berth coming home. Behind black,
  // every stage runs out at once, a frame each, and the black lifts when it is there.
  function skipAhead() {
    if (!skippable()) return;
    rushing = true;
    skipButton.hidden = true;
    veil.style.transition = 'none';
    veil.style.opacity = '1';
    veil.hidden = false;
  }
  // On the deck the same button skips the droids' towing: ships brought out of the stores stand on
  // their berths at once, and ships taken in are gone (fleet.js rush).
  const towSkip = () => mode === 'base' && !panelOpen() && !!hangar?.busy();
  function rushed() {
    if (!rushing) {
      skipButton.hidden = !skippable() && !towSkip();
      return;
    }
    if (SCENES.includes(mode)) return;
    rushing = false;
    void veil.offsetWidth;
    veil.style.transition = '';
    veil.style.opacity = '0';
    setTimeout(() => {
      if (!rushing) veil.hidden = true;
    }, 450);
  }
  skipButton.addEventListener('click', (event) => {
    event.stopPropagation();
    if (towSkip()) hangar.rush();
    else skipAhead();
    skipButton.blur();
  });

  // Out onto the deck beside the ship, from a seat or a room alike.
  function setDown() {
    if (mode === 'aboard') cabin.leave();
  }

  // Esc in a seat: stand up where there is a room to stand in, or else get out of the ship.
  function getOut() {
    if (!cabin.rise()) cabin.leave();
  }

  // T aboard: a ship with a helm takes off from its seat; one without, from anywhere in its
  // room; one with no room, for the first space on the seat's card that has a session.
  const canTakeOff = () => (inside() ? berthed().some(({ workspace }) => workspace.agents.length > 0) : Boolean(el('cockpit-spaces').querySelector('button.go:not(:disabled)')));
  function takeOffNow() {
    if (inside()) {
      if (helmed() && !cabin.sitting()?.helm) toast('Sit at the helm to take off');
      else act('depart');
    } else {
      el('cockpit-spaces').querySelector('button.go:not(:disabled)')?.click();
    }
  }

  // What the corner (corner.js) shows for where the owner is: the seat or the room, orbit, or a
  // flight. hud.js asks for it each frame while the owner is not simply walking the deck.
  const SKIP = { id: 'skip', name: 'Skip to the end', key: 'Space', icon: 'skip', act: () => skipAhead() };
  const LOOK = ['Q E / ← →', 'Look around'];
  const SOUND = ['M', 'Ship sounds off, or back on'];   // hud.js handles it on every screen
  const MOUSE = ['Drag / Edge', 'Look around with the mouse: drag, or rest the cursor at an edge'];
  const screens = {
    porch: {
      title: 'Outside the doors',
      tools: [
        { id: 'to-helm', name: 'To the helm', key: 'N / H', icon: 'helm', act: toHelm, when: canHelm },
        { id: 'get-out', name: 'Back to the deck', key: 'Esc', icon: 'exit', act: () => cabin.leave(), power: true },
      ],
      keys: [{ title: 'Outside the doors', rows: [['W A S D', 'Walk: in through the doors, or away'], ['Space', 'Jump'], LOOK, MOUSE, ['F / Click', 'Open the doors, or beam from the pad'], SOUND, ['Esc', 'Back to the deck']] }],
    },
    seat: {
      title: 'In the seat',
      tools: [
        { id: 'take-off', name: 'Take off', key: 'T', icon: 'takeOff', act: takeOffNow, when: canTakeOff },
        { id: 'to-helm', name: 'To the helm', key: 'N / H', icon: 'helm', act: toHelm, when: canHelm },
        { id: 'new-space', name: 'New space', key: 'Shift N', icon: 'add', act: () => newSpace(), when: () => !panelOpen() },
        { id: 'get-out', name: 'Get out', key: 'Esc', icon: 'exit', act: getOut, power: true },
      ],
      keys: [{ title: 'The seat', rows: [['1 – 9', 'Open that session'], LOOK, MOUSE, SOUND, ['Esc', 'Stand up where there is a room, or else get out']] }],
    },
    room: {
      title: 'On foot aboard',
      tools: [
        { id: 'take-off', name: 'Take off', key: 'T', icon: 'takeOff', act: takeOffNow, when: canTakeOff },
        { id: 'to-helm', name: 'To the helm', key: 'N / H', icon: 'helm', act: toHelm, when: canHelm },
        { id: 'new-space', name: 'New space', key: 'Shift N', icon: 'add', act: () => newSpace(), when: () => !panelOpen() },
        { id: 'get-out', name: 'Step outside', key: 'Esc', icon: 'exit', act: () => cabin.leave(), power: true },
      ],
      keys: [{ title: 'On foot aboard', rows: [['W A S D', 'Walk'], ['Space', 'Jump'], LOOK, MOUSE, ['F / Click', 'Use the control the dot is on'], SOUND, ['Esc', 'Step outside']] }],
    },
    orbit: {
      title: 'In orbit',
      tools: [
        { id: 'to-helm', name: 'To the helm', key: 'N / H', icon: 'helm', act: toHelm, when: canHelm },
        { id: 'look-out', name: 'Look out, or back in', key: 'V', icon: 'eye', act: () => lookOut(view === 'inside'), when: inside },
        { id: 'keep-world', name: "Make this world the space's own planet", key: 'L', icon: 'keep', act: keepHere, when: canKeep },
        { id: 'home', name: 'Back to base', key: 'B', icon: 'home', act: () => home(), power: true },
      ],
      keys: [{ title: 'In orbit', rows: [['1 – 9', 'Fly to that session: the planet is the first, the moons the rest'], LOOK, MOUSE, ['Backspace / Home', 'Back to base, as B does'], SOUND, ['Esc', 'Get up from the seat, in a ship with a room']] }],
    },
    flight: { title: 'In flight', tools: [{ ...SKIP, when: skippable }, { id: 'to-helm', name: 'To the helm', key: 'N / H', icon: 'helm', act: toHelm, when: canHelm }], keys: [{ title: 'In flight', rows: [['Space / Enter', 'Skip to the end: in orbit, or home on the berth'], SOUND, ['Esc', 'Skip to the end, or get up from a seat in a ship with a room']] }] },
  };
  function screen() {
    if (mode === 'base') return null;
    if (mode === 'aboard') {
      // The same while boarding and while getting out, so the corner does not flash through another.
      if (!inside() || cabin.sitting()) return screens.seat;
      return cabin.where() === 'porch' ? screens.porch : screens.room;
    }
    if (mode === 'orbit') return screens.orbit;
    return screens.flight;
  }
  window.addEventListener('keydown', (event) => {
    if (mode === 'base' || panelOpen() || event.metaKey || event.ctrlKey || event.altKey) return;
    // Esc after N or H: the owner has changed their mind, so a press still waiting is let go.
    if (event.code === 'Escape') helmAsked = null;
    const digit = /^(?:Digit|Numpad)[1-9]$/.test(event.code) ? Number(event.code.slice(-1)) - 1 : -1;
    if (mode === 'aboard') {
      if (typing(event.target)) return;
      if (!cabin.seated()) {
        if (['Space', 'Enter', 'Escape'].includes(event.code)) cabin.skip();
        // N or H in the fade of boarding is kept for when it clears.
        else if (helmKey(event) && !event.defaultPrevented) toHelm();
        else return;
      } else if (event.code === 'Escape') {
        escaped = performance.now();
        getOut();
      } else if (event.code === 'KeyT') {
        takeOffNow();
      } else if (helmKey(event) && !event.defaultPrevented) {
        toHelm();
      } else if (digit >= 0) {
        [...el('cockpit-spaces').querySelectorAll('ol button')][digit]?.click();
      } else {
        return;
      }
    } else if (mode === 'launch' || mode === 'warp' || mode === 'arrive' || mode === 'back' || mode === 'hop') {
      if (['Space', 'Enter', 'Escape'].includes(event.code)) skipAhead();
    } else if (windowed() && ['lift', 'jump', 'drop', 'land'].includes(mode)) {
      // Flying with the owner in the room: Esc gets up from a seat; Space or Enter skips to
      // the end of the flight. They can walk about meanwhile.
      if (typing(event.target)) return;
      if (event.code === 'Escape') cabin.rise();
      else if (['Space', 'Enter'].includes(event.code) && skippable()) skipAhead();
      else if (helmKey(event) && !event.defaultPrevented) toHelm();
      else return;
    } else if (mode === 'lift' || mode === 'vanishing' || mode === 'vortex' || mode === 'appearing' || mode === 'land') {
      if (typing(event.target) || !['Space', 'Enter', 'Escape'].includes(event.code)) return;
      skipAhead();
    } else if (mode === 'orbit') {
      if (typing(event.target)) return;
      if (event.code === 'KeyB' || event.code === 'Backspace' || event.code === 'Home') home();
      else if (event.code === 'Escape' && inside() && view === 'inside' && cabin.rise()) show('');
      else if (event.code === 'KeyV' && inside()) lookOut(view === 'inside');
      else if (event.code === 'KeyL') event.repeat || keepHere();
      else if (helmKey(event) && !event.defaultPrevented) toHelm();
      else if (digit >= 0) visit(digit);
      else if (['KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight'].includes(event.code)) held.add(event.code);
      else return;
    } else {
      return;
    }
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());
  // The press that boards a ship ends in a click of its own, which must not skip the
  // boarding scene it began. A press is noted before anything else hears of it.
  window.addEventListener('mousedown', () => {
    pressing = true;
    spent = false;
  }, true);
  window.addEventListener('mouseup', () => {
    pressing = false;
  }, true);
  canvas.addEventListener('click', () => {
    if (spent) {
      spent = false;
      return;
    }
    if (mode === 'aboard' && !cabin.seated()) cabin.skip();
    else if (inside() && view === 'inside' && cabin.seated() && !panelOpen()) {
      // In a room walked into, a click works whatever is pointed at, or opens the doors. A click
      // in the room that worked nothing, or any click on the porch, takes the mouse to look round.
      const worked = cabin.click();
      const take = cabin.where() === 'porch' || (cabin.where() === 'room' && !worked);
      if (take && document.pointerLockElement !== canvas) canvas.requestPointerLock?.()?.catch?.(() => {});
    }
    else if ((mode === 'orbit' || mode === 'aboard') && !panelOpen()) canvas.requestPointerLock?.()?.catch?.(() => {});
  });
  // With the mouse captured the browser keeps Esc to itself to free it, so losing the capture
  // aboard is that press: it gets up or out, as Esc does. Not when the page let go for a sheet,
  // a window or another app, and not twice where the browser hands the key on as well.
  document.addEventListener('pointerlockchange', () => {
    const was = captured;
    captured = document.pointerLockElement === canvas;
    if (!was || captured || mode !== 'aboard') return;
    setTimeout(() => {
      if (mode !== 'aboard' || !inside() || !cabin.seated() || panelOpen() || !document.hasFocus()) return;
      if (document.body.dataset.systems || document.querySelector('dialog[open]') || performance.now() - escaped < ESC_ONCE) return;
      getOut();
    }, 80);
  });
  // Beside a planet the mouse looks around when captured, or while a button is held, and the
  // free cursor turns the view when it is held at an edge.
  const edge = createEdgeLook(canvas);
  let dragging = false;
  canvas.addEventListener('mousedown', () => {
    dragging = mode === 'orbit' && !panelOpen() && !(inside() && view === 'inside');
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  document.addEventListener('mousemove', (event) => {
    if (mode !== 'orbit' || (inside() && view === 'inside') || (document.pointerLockElement !== canvas && !dragging)) return;
    look.yaw -= event.movementX * 0.0022;
    look.pitch = Math.min(1.1, Math.max(-1.1, look.pitch - event.movementY * 0.0022));
  });

  return {
    board,
    flyTo,
    ready: (key) => cabin.ready(key),
    screen,
    // The ship the owner is in while it stands in its bay, whether it has a space yet, whether it
    // stands docked on its berth, and `leave` to set the owner down on the deck beside it as
    // getting out does (Change ship, once the bridge has moved its space to another).
    here: () => (mode === 'aboard' && ship ? { machine: ship.machine, ship: ship.id, empty: berthed().length === 0, docked: sorties.track(ship.key)?.state === 'docked', leave: setDown } : null),
    // The space the ship the owner is in flies for, { machine, workspace, label }: the one it is out
    // with, or the first berthed with it that has a session; null on the deck.
    space() {
      if (mode === 'base' || !ship) return null;
      if (mode === 'orbit') {
        const at = visited();
        return at && { machine: at.machine.id, workspace: at.workspace.id, label: at.workspace.label };
      }
      const at = berthed().find(({ workspace }) => workspace.agents.length) ?? berthed()[0];
      return at ? { machine: at.machine.id, workspace: at.workspace.id, label: at.workspace.label } : null;
    },
    // True whenever the owner is not simply walking the deck.
    busy: () => mode !== 'base',
    // What sound.js needs to know of the trip: the ship the owner is in, whether it is watched from
    // outside, whether it is out in another system, and whether it is in its jump just now.
    heard: () => (mode === 'base' || !ship ? { aboard: null, orbit: false, leaving: false } : {
      aboard: { id: ship.id, key: ship.key, outside: !!watch || !!vortex || view === 'outside' || ['launch', 'warp', 'arrive', 'back'].includes(mode) || (mode === 'orbit' && !inside()) },
      orbit: !!cosmos,
      leaving: ['jump', 'warp', 'vortex', 'hop'].includes(mode),
    }),
    // The ship the owner is in, boarding or flying, by its key; null on the deck.
    holding: () => (mode !== 'base' && ship ? ship.key : null),
    // The hull flown out in space (the system, or the jump), for the walks to read; null at the station.
    craft: () => ship?.craft ?? null,
    // True while this file, not the walker, places the camera.
    flying: () => mode !== 'base' || cabin.active(),
    travelling: () => SCENES.includes(mode),
    // A ship's room while the owner walks in it, the space's system while the view is out
    // there, and nothing while it is at the station.
    // For a ship flown from inside: the vortex in flight, and the hangar or the system while
    // the box is watched from outside, coming, going or in orbit.
    scene() {
      if (vortex) return vortex.scene;
      if (watch === 'jump') return effect.scene;
      if (watch === 'approach') return effect?.scene ?? null;
      if (watch === 'berth' || watch === 'hangar') return null;
      if ((watch === 'orbit' || view === 'outside') && cosmos) return cosmos.scene;
      return cabin.scene() ?? cosmos?.scene ?? null;
    },
    // The boarded ship's room, from the moment of boarding (cabin.roomScene), else null.
    room: () => cabin.roomScene(),
    // The crew now in that ship's rooms, by their figures' digests (cabin.aboard): none when not aboard.
    aboard: () => cabin.aboard(),
    // What that room shows of the world outside (cabin.outsideView), else null.
    outside: () => cabin.outsideView(),
    // Draw what is seen through a room's open doors. Called just before each frame is drawn.
    prerender(renderer) {
      // Built on the way, so arriving never waits for it.
      if ((!cosmos || hopping) && dest && ship && mode !== 'base') {
        const { kind } = hopping ? systemOf(hopping.seed, hopping.custom ?? null).planet : systemOf(dest.seed, dest.custom).planet;
        warmLiving(renderer, kind);
        warmTraffic();
      }
      cosmos?.prerender(renderer);                   // the system's sky, baked the first time it is drawn
      if (!vortex && !watch && view === 'inside') cabin.prerender(renderer);
    },
    update(next) {
      state = next;
      if (mode === 'aboard' && (!inside() || listing || cabin.sitting()?.helm)) paintCockpit();
      if (cosmos) paintOrbit();
      feed();
    },
    // Board a ship straight into one area of its rooms, for looking at it: the ship's key, or
    // the first ship of that kind, and the area's id.
    drop(key, area, at = null, facing = null) {
      const found = sorties.list().find((entry) => entry.key === key) ?? sorties.list().find((entry) => entry.id === key && entry.state === 'docked');
      if (!found) return false;
      return board(found.key, area ?? null, at, facing);
    },
    // Board a docked ship straight to its helm, to work at once: the deck's H.
    helm(key) {
      helmBound = board(key, 'helm');
      return helmBound;
    },
    // Work a control in the room by its id, as a click on it would.
    press: (id) => cabin.press(id),
    // What the cabin is doing, as the room's idle is handed it. For looking: a field set here
    // holds until the next word from the bridge, such as cloister = true to see the bell.
    drive: () => cabin.drive,
    // Put the owner, on foot in a ship's rooms, at an area by its id or a point [x, y, z].
    goTo: (where, facing = null) => cabin.goTo(where, facing),
    tick(dt, seconds) {
      // The reply being written in an open window, for a room that types along with the owner.
      const text = mode === 'aboard' && panelOpen() ? el('panel-text') : null;
      drive.draft = text?.value ? text.value : null;
      drive.typed = text ? text.value.length : null;
      drive.clock = clock();                          // the time the skies go by, for a ship's own windows
      cabin.tick(dt, seconds);
      if (helmAsked !== null) settleHelm();
      cutFrame();                                   // a cut's black lifts whatever the ship is doing now
      // The list shown by a room's monitor goes when the owner walks away from it.
      // And when they step out onto the porch, however near the hull's monitor that is.
      const monitor = specOf()?.interior?.monitor ?? { at: [0, 0, 0], reach: 6 };
      if (mode === 'aboard' && listing && inside() && cabin.where() && !listKept({ where: cabin.where(), feet: drive.feet, monitor })) list(false);
      if (closing) settleDeparture();
      if (course) settleCourse();
      if (mode === 'base' || mode === 'aboard') return rushed();
      if (cosmos && ship?.craft && drive.outside === 'orbit') {
        flightOf()?.orbitEffects?.(seconds, ship.craft.userData.parts, drive);
      }
      t += dt;
      if (rushing) {
        t += 1e4;
        if (mode === 'back' || (inside() && !outbound)) sorties.land(shipKey);
        else sorties.skip(shipKey);
      }
      if (windowed() && ['lift', 'jump', 'drop', 'land'].includes(mode)) {
        windowFlight(dt, seconds);
      } else if (mode === 'lift') {
        const p = Math.min(1, t / LIFT);
        drive.flight = p;
        drive.shake = p * p;
        bloom(whiteness(t, LIFT, false, true));
        if (p === 1) vanish();
      } else if (mode === 'vanishing' || mode === 'appearing') {
        // The box fades from where it stands, or into it, as its own depart shows it: out of the
        // white-gold the room went into, and into the white-gold the vortex opens in.
        const long = fading() + LATE + BLOOM.into;
        const p = Math.min(1, t / long);
        const coming = mode === 'appearing';
        bloom(whiteness(t, long, true, true));
        if (watch === 'orbit') {
          circle(dt);
          ride(seconds);
          const gone = coming ? 1 - Math.min(1, Math.max(0, (t - LATE) / fading())) : Math.min(1, t / fading());
          departOf().frame(gone, ship.craft.userData.parts);
        } else {
          atBerth(p);
        }
        if (p === 1) {
          if (watch === 'orbit') departOf().frame(0, ship.craft.userData.parts);
          if (coming) goIn();
          else enterVortex();
        }
      } else if (mode === 'vortex') {
        const p = Math.min(1, t / vortex.seconds);
        vortex.frame(p, camera, outbound);
        if (p === 1) leaveVortex();
      } else if (mode === 'land') {
        const p = Math.min(1, t / LAND);
        drive.flight = 1 - p;
        drive.shake = (1 - p) ** 2;
        bloom(whiteness(t, LAND, true, false));
        if (outbound) {
          circle(dt);
          moor();
        }
        if (p === 1) {
          bloom(0);
          drive.shake = 0;
          drive.flight = 0;
          drive.screen = 'idle';
          if (outbound) {
            mode = 'orbit';
            drive.phase = 'orbit';
            listed = '';
            paintOrbit();
            toast(`${ship.name} has landed in orbit. V looks outside; Home flies back`);
            if (dest.picked) lookOut(true);          // gone to see a world, and the room has no window on it
          } else {
            mode = 'aboard';
            drive.phase = 'docked';
            dest = null;
            show('');
            toast(`${ship.name} is home`);
          }
          feed();
        }
      }
      const craft = sorties.track(shipKey);
      if (mode === 'launch') {
        if (!craft || craft.state === 'docked') {
          mode = 'warp';
          t = WARP * (SWITCH - 0.08);
        } else {
          if (craft.vanish) {
            // A ship that fades from its berth is watched from close by, at a distance that suits its size.
            const side = new THREE.Vector3().crossVectors(craft.forward, UP).normalize();
            const span = Math.max(craft.size.x, craft.size.y, craft.size.z);
            camera.position.lerp(craft.home.clone().addScaledVector(craft.forward, span * 1.5 + 5).addScaledVector(side, span * 0.6 + 2).addScaledVector(UP, Math.max(1.9, craft.size.y * 0.55)), 1 - Math.exp(-dt * 3));
            aim.lerp(craft.at.clone().addScaledVector(UP, Math.min(6, craft.size.y * 0.45)), 1 - Math.exp(-dt * 7));
            camera.lookAt(aim);
          } else {
            watchHangar(dt);
          }
          if (craft.state === 'jumping' || craft.state === 'away') {
            mode = 'warp';
            t = 0;
          }
        }
      }
      if (mode === 'hop') {
        hopFrame(dt, seconds);
      } else if (mode === 'warp') {
        const p = Math.min(1, t / WARP);
        if (!switched && p >= SWITCH) {
          sorties.skip(shipKey);
          cross();
          ride(seconds, 1);
        }
        warp.hidden = false;
        drawWarp(p < SWITCH ? p / SWITCH : 1 - (p - SWITCH) / (1 - SWITCH), p < SWITCH ? Math.max(0, (p - SWITCH + 0.2) / 0.2) : 1 - (p - SWITCH) / (1 - SWITCH));
        if (p === 1) {
          warp.hidden = true;
          mode = 'arrive';
          t = 0;
        }
      } else if (mode === 'arrive') {
        const p = Math.min(1, t / DROP);
        circle(dt);
        ride(seconds, 1 - out(Math.min(1, t / ARRIVE)), SWING * (1 - ease(p)));
        if (p === 1) {
          mode = 'orbit';
          paintOrbit();
          show('orbit');
        }
      } else if (mode === 'orbit') {
        const watching = !inside() || view === 'outside';
        const lean = watching ? edge.turn(dt) : { yaw: 0, pitch: 0 };
        if (watching) look.yaw += lean.yaw + ((held.has('KeyQ') || held.has('ArrowLeft') ? 1 : 0) - (held.has('KeyE') || held.has('ArrowRight') ? 1 : 0)) * 1.6 * dt;
        look.pitch = Math.min(1.1, Math.max(-1.1, look.pitch + lean.pitch));
        // The ship goes round whichever session the owner has open.
        const open = panelKey();
        const at = open ? (visited()?.workspace.agents ?? []).findIndex((agent) => agent.key === open) : -1;
        if (at >= 0 && at !== focus) {
          focusOn(at);
          paintOrbit();
        }
        circle(dt);
        if (watching) {
          attend(dt);
          ride(seconds);
          placeTags();
        } else if (windowed()) {
          cruise();
        } else {
          moor();
        }
      } else if (mode === 'back') {
        const p = Math.min(1, t / BACK);
        if (!switched && p >= 0.6) {
          switched = true;
          leave();
          sorties.recall(shipKey);
        }
        if (!switched) {
          circle(dt);
          ride(seconds);
        }
        warp.hidden = false;
        drawWarp(p < 0.6 ? p / 0.6 : 1 - (p - 0.6) / 0.4, p < 0.6 ? Math.max(0, (p - 0.4) / 0.2) : 1 - (p - 0.6) / 0.4);
        if (p === 1) {
          warp.hidden = true;
          mode = 'base';
          show('');
        }
      }
      if (cosmos) cosmos.traffic(path, ship.span, !shift && mode !== 'warp', seconds);
      cosmos?.tick(dt, seconds, inside() && view === 'inside' && !watch && ship.craft ? eyeOutside() : camera);
      // Finish a skip on the arrival frame. A return ordered before the next
      // frame must never inherit the outgoing flight's skip.
      rushed();
    },
    // What the trip is doing, for checking it without watching.
    // Stand still at one moment of the boarding scene, for looking at it.
    hold: (seconds) => cabin.hold(seconds),
    report: () => ({
      mode, view, watch, cabin: cabin.report(), ship: ship?.name ?? null, space: dest?.label ?? null, world: dest?.world ?? null, focus, bodies: cosmos?.count() ?? 0,
      gap: cosmos && ship ? gapOf() : null,                         // how far the ship and the camera are above the nearest surface
      system: cosmos ? { seed: cosmos.system.seed, suns: cosmos.system.suns.map((sun) => sun.kind), planet: cosmos.system.planet.kind, ring: !!cosmos.system.planet.ring, features: cosmos.system.features.map((feature) => feature.id) } : null,
    }),
  };
}
