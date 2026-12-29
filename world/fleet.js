// The live part of the deck: the docked ships, each on its own berth round the plaza (bowl.js
// lays them out), and each machine's wedge of the ring. A ship stands for the space berthed with
// it: its name stands upright beside the nose (upright.js) with a lamp for each of its
// sessions, and a session that is waiting on the owner raises a projection over the nose.
// Only the ships that hold a space are out; the rest of the fleet waits in the stores behind the
// plaza. Once the page has seen the fleet, a ship that comes out is brought from the stores by
// droids (tow.js) and its name goes up when it has docked, and a ship whose space has closed is
// taken back in. The fleet is laid out afresh when the ships docked change: one change at a
// time, ships taken in first, then the ships that stay glide to their new berths, then the new
// ones are brought out. sorties.js flies the ships.
import { THREE, std, basic, box, place, cyl, ball, sign, glow, text, fitFont, wrap, canvasTex } from '../storyboard/rig.js';
import { SHIPS, buildShip } from './ships/index.js';
import { T, FACE } from './deck.js';
import { HIGH, RISE, HOLO, BANNER, MAST, CZ, ORDER, planBowl, foreOf, bannerOf, mastOf, holoOf, visitOf, frontOf, lookout, walkPlan, towWay, rectOf, at, carryOf, topsOf } from './bowl.js';
import { RANK, STALE, LONG, known, nameOf, topicLine, waitedLine, clock, darkLine } from './words.js';
import { createBanner, bannerRod } from './upright.js';
import { wear } from '../storyboard/wear/wear.js';
import { smoothed } from '../storyboard/wear/round.js';

const SLIDE = 2.4;                                  // seconds the ships take to glide to new berths
const SHIFT = 3.6;                                  // seconds, for one that changes tier and is lifted over the rest
// A projection's ground, dark enough to read against the lights.
const FILL = 'rgba(9,30,54,0.9)';
const DIM = '#4A4F5A';                              // a dark machine's stripe and lights

// A lamp put out: a copy of a material that gives light (drawn at full light, or glowing) at a
// tenth of it, or the material itself when it gives none.
function unlit(material) {
  if (material.isMeshBasicMaterial || material.isLineBasicMaterial) {
    const out = material.clone();
    out.color.multiplyScalar(0.1);
    if (material.blending === THREE.AdditiveBlending) out.opacity *= 0.1;
    return out;
  }
  if (material.emissive && material.emissiveIntensity > 0 && (material.emissiveMap || material.emissive.getHex() !== 0)) {
    const out = material.clone();
    out.emissiveIntensity = 0;
    return out;
  }
  return material;
}

// Put a ship's lights out, or on again: a ship whose machine is not answering stands dark on its
// berth. Each material that gives light is swapped for an unlit copy, glows and lights are put
// out, and on again puts back what was there.
export function darken(craft, dark) {
  if (!craft || !!craft.userData.dark === dark) return;
  craft.userData.dark = dark;
  craft.traverse((child) => {
    if (child.isSprite || child.isLight) {
      if (dark) {
        child.userData.lit = child.isSprite ? child.visible : child.intensity;
        if (child.isSprite) child.visible = false;
        else child.intensity = 0;
      } else if ('lit' in child.userData) {
        if (child.isSprite) child.visible = child.userData.lit;
        else child.intensity = child.userData.lit;
        delete child.userData.lit;
      }
      return;
    }
    if (!child.isMesh && !child.isLineSegments && !child.isLine) return;
    if (dark) {
      const was = [].concat(child.material);
      const now = was.map(unlit);
      if (now.every((material, i) => material === was[i])) return;
      child.userData.litMaterial = child.material;
      child.material = Array.isArray(child.material) ? now : now[0];
    } else if (child.userData.litMaterial) {
      const was = [].concat(child.userData.litMaterial);
      for (const material of [].concat(child.material)) if (!was.includes(material)) material.dispose();
      child.material = child.userData.litMaterial;
      delete child.userData.litMaterial;
    }
  });
}

function release(group) {
  group.traverse((child) => {
    if (child.isSprite) {
      child.material.dispose();
    } else if (child.isMesh || child.isLineSegments) {
      child.geometry.dispose();
      for (const material of [].concat(child.material)) {
        if (material.userData.keep) continue;
        material.map?.dispose();
        material.dispose();
      }
    }
  });
  group.removeFromParent();
}

const smooth = (k) => k * k * (3 - 2 * k);
const spin = (from, to) => {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

// The gear on the floor at a berth, worn as the ramps are (deck.js) under the hangar's own name:
// a waiting berth's emitter and beacon post in scuffed steel, a dark wedge's hazard strip in paint
// that feet and wheels have dulled. Made once and kept however often the berths are drawn again
// (release), so no session that starts to wait compiles them anew.
const BERTH_WEAR = { ship: 'hangar', ahead: 0, chips: 0, mirror: 0, dirt: '#15181D', bare: '#22272F' };
const kept = {};
function keep(name, make, how) {
  if (kept[name]) return kept[name];
  const material = wear(make(), { ...BERTH_WEAR, ...how });
  material.name = `berth-${name}`;
  material.userData.keep = true;
  kept[name] = material;
  return material;
}
const gearSteel = () => keep('gear', () => std('#465160', { rough: 0.5, metal: 0.4, flat: false }),
  { scale: 0.8, grime: 0.35, relief: 0.1, spread: 0.3, fill: 1.6, set: 'metal', setScale: 0.5, setStrength: [1.1, 1, 1.2] });

// A part turned about an upright axis at (x, z), its outline [radius, height] from the floor up.
const turned = (outline, sides, x, z) => smoothed(new THREE.LatheGeometry(outline.map(([r, y]) => new THREE.Vector2(r, y)), sides)).translate(x, 0, z);

// Parts of loose triangles as one geometry, so that one draw shows them all.
function joined(parts) {
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const arrays = parts.map((part) => part.attributes[name].array);
    const all = new Float32Array(arrays.reduce((sum, array) => sum + array.length, 0));
    let k = 0;
    for (const array of arrays) { all.set(array, k); k += array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  for (const part of parts) part.dispose();
  return out;
}

const hazardPaint = () => keep('hazard', () => {
  const map = canvasTex(256, 64, (g) => {
    g.fillStyle = '#C9A21B';
    g.fillRect(0, 0, 256, 64);
    g.fillStyle = '#15181D';
    for (let x0 = -64; x0 < 256; x0 += 64) {
      g.beginPath();
      g.moveTo(x0, 64);
      g.lineTo(x0 + 32, 64);
      g.lineTo(x0 + 96, 0);
      g.lineTo(x0 + 64, 0);
      g.closePath();
      g.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.7, color: '#8A8A8A' });
}, { scale: 0.5, grime: 0.55, chips: 0.012, relief: 0.1, spread: 0.3, set: 'grit', setScale: 1.2, setStrength: [0.6, 1, 0.8] });

function hazardStrip(parent, width, x, y, z, turn) {
  const plane = new THREE.PlaneGeometry(width, 1.6);
  const uv = plane.attributes.uv;                   // a pattern every 4 m or so, a whole number of them
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * Math.max(1, Math.round(width / 4)));
  const strip = new THREE.Mesh(plane, hazardPaint());
  strip.rotation.set(-Math.PI / 2, 0, turn);
  strip.position.set(x, y + 0.03, z);
  parent.add(strip);
}

// A machine's name, upright on a banner hung from the roof behind its wedge over its tallest ship
// (bowl.js mastOf): its name, how many sessions it has or that it is not answering, and a red line
// round it while one of them waits on the owner. It turns to the eye and grows with its distance,
// as the fleet board does, so it reads from anywhere in the hall.
function machineBanner(parent, machine, count, waiting, place) {
  const lit = machine.online;
  const status = lit ? `${count} SESSION${count === 1 ? '' : 'S'}` : darkLine(machine);
  const holder = createBanner(parent, {
    x: place.x, y: place.foot, z: place.z, w: MAST.w, h: MAST.h, ppm: 100,
    grow: { seen: 40, least: 1, most: MAST.most },
    face: { name: machine.name.toUpperCase(), under: status, accent: lit ? machine.accent : DIM, alert: lit && waiting, dark: !lit },
  });
  bannerRod(holder, MAST.h, HIGH - place.foot);
}

// What a waiting agent is asking, drawn as a projection.
function questionPanel(info) {
  return (g, w) => {
    const k = w / 640;
    const tall = Math.round((640 * HOLO.h) / HOLO.w);
    g.scale(k, k);
    g.fillStyle = FILL;
    g.fillRect(0, 0, 640, tall);
    g.fillStyle = T.holoScan;
    for (let y = 0; y < tall; y += 6) g.fillRect(0, y, 640, 2);
    g.strokeStyle = info.stale ? T.alert : T.holo;
    g.lineWidth = 5;
    g.strokeRect(5, 5, 630, tall - 10);
    g.fillStyle = T.alert;
    g.fillRect(18, 18, 604, 62);
    const flag = info.stale ? 'WAITING TOO LONG' : 'NEEDS YOU';
    text(g, flag, 34, 64, { font: fitFont(g, flag, 296, 40, FACE, 700, 6), color: T.alertInk, track: '6px' });
    text(g, info.waited, 606, 62, { font: fitFont(g, info.waited, 250, 28, FACE, 700, 3), color: T.alertInk, align: 'right', track: '3px' });
    text(g, info.name, 30, 132, { font: fitFont(g, info.name, 350, 46, FACE, 700), color: '#FFFFFF' });
    text(g, info.place, 610, 128, { font: fitFont(g, info.place, 230, 20, FACE, 500, 3), color: T.holo, align: 'right', track: '3px' });
    let top = 150;
    if (info.about) {
      // What the session is on now, in one line: its name only says how it began.
      g.font = `500 21px ${FACE}`;
      let about = info.about;
      while (about.length > 20 && g.measureText(`${about}…`).width > 580) about = about.slice(0, -1);
      text(g, about === info.about ? about : `${about.trimEnd()}…`, 30, top + 12, { font: `500 21px ${FACE}`, color: T.holo });
      top += 26;
    }
    g.fillStyle = T.holo;
    g.fillRect(30, top + 4, 580, 2);
    g.font = `500 32px ${FACE}`;
    const asked = wrap(g, info.question, 580).slice(0, 2);
    asked.forEach((line, i) => text(g, line, 30, top + 46 + i * 36, { font: `500 32px ${FACE}`, color: '#FFFFFF' }));
    const below = top + 46 + (asked.length - 1) * 36;
    // The answers are listed, not offered: nothing up here can be pressed, so nothing is
    // drawn as a key. The line under them says how to answer.
    const labels = info.options.map((option) => (option.label.length > 26 ? `${option.label.slice(0, 25)}…` : option.label));
    let shown = labels.length;
    const listed = () => `${labels.slice(0, shown).join('   /   ')}${shown < labels.length ? `   +${labels.length - shown} more` : ''}`;
    g.font = `500 24px ${FACE}`;
    while (shown > 1 && g.measureText(listed()).width > 580) shown -= 1;
    if (labels.length) text(g, listed(), 30, below + 36, { font: fitFont(g, listed(), 580, 24, FACE, 500), color: T.holo });
    const how = 'LOOK HERE, PRESS N TO ANSWER';
    g.fillStyle = T.holo;
    g.fillRect(30, tall - 52, 366, 36);
    text(g, how, 42, tall - 26, { font: fitFont(g, how, 342, 22, FACE, 700, 2), color: '#04121C', track: '2px' });
    if (info.more) {
      const more = `+${info.more} MORE WAITING HERE`;
      text(g, more, 610, tall - 26, { font: fitFont(g, more, 200, 20, FACE, 700, 2), color: T.alert, align: 'right', track: '2px' });
    }
  };
}

// The projection over a berth, in the berth's own coordinates (its +z toward the plaza): the
// panel at (x, y, z), its emitter on the floor at `foot`, two fine lines from the emitter to the
// panel's lower corners, and a beacon on a post at `beacon` whose beam reaches the roof.
// The light of it, which writes no depth (the panel, its glows and lines, the beacon's beam), is
// in two groups of its own, given back for the gallery's glass to draw into its probes.
function hologram(parent, info, x, y, z, foot, beacon, roof, pulses) {
  const light = new THREE.Group();
  const beam = new THREE.Group();
  parent.add(light, beam);
  sign(light, HOLO.w, HOLO.h, questionPanel(info), { x, y, z, ppm: 130, transparent: true, fog: false, double: true });
  glow(light, T.holo, 12, x, y, z - 0.4, 0.25);
  const [bx, bz] = beacon;
  place(parent, new THREE.Mesh(joined([
    turned([[0.55, 0], [0.464, 0.189], [0.455, 0.208], [0.436, 0.22], [0.28, 0.22]], 40, ...foot),
    turned([[0.1, 0], [0.08, 4.2]], 16, bx, bz),
  ]), gearSteel()));
  cyl(parent, 0.3, 0.3, 0.06, basic(T.holo, { fog: false }), foot[0], 0.25, foot[1], 40, false);
  glow(light, T.holo, 2.2, foot[0], 0.4, foot[1], 0.9);
  const from = new THREE.Vector3(foot[0], 0.3, foot[1]);
  const low = y - HOLO.h / 2;
  light.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([from, new THREE.Vector3(x - HOLO.w / 2, low, z), from, new THREE.Vector3(x + HOLO.w / 2, low, z)]),
    new THREE.LineBasicMaterial({ color: T.holo, transparent: true, opacity: 0.4, fog: false }),
  ));
  ball(parent, 0.28, basic(T.alert, { fog: false }), bx, 4.4, bz, 12, 8, false);
  cyl(beam, 0.1, 0.1, roof - 4.6, basic(T.alert, { additive: true, opacity: 0.3, fog: false }), bx, 4.6 + (roof - 4.6) / 2, bz, 8, false);
  cyl(beam, 0.5, 0.5, roof - 4.6, basic(T.alert, { additive: true, opacity: 0.06, fog: false }), bx, 4.6 + (roof - 4.6) / 2, bz, 8, false);
  pulses.push({ sprite: glow(beam, T.alert, 9, bx, 4.4, bz + 0.2, 1), size: 9, rate: info.stale ? 7 : 3 });
  return [{ root: light, solid: true }, { root: beam }];
}

// A berth's name: the space berthed with the ship, the ship's name under it, and a lamp for each
// of the space's sessions in the colour of its state, upright beside the nose on a short stand
// (bowl.js bannerOf), at (x, z) in the berth's own coordinates. It turns to the eye and grows a
// little with its distance. Gives back its holder, whose place gives the space its box (hud.js).
function spaceBanner(parent, machine, berth, x, z, y) {
  // A machine that is not answering: its name is dimmed, says so and when it was last seen, and
  // lights no lamps, since what its sessions are doing is not known.
  const dark = !machine.online;
  const sessions = dark ? [] : berth.workspaces.flatMap((workspace) => workspace.agents);
  const states = sessions.map((agent) => known(agent.status)).sort((a, b) => RANK[a] - RANK[b]);
  const worst = states[0] ?? 'idle';
  const title = berth.workspaces.map((workspace) => workspace.label).join('  +  ').toUpperCase();
  const under = dark ? `${berth.spec.name.toUpperCase()}  ·  ${darkLine(machine)}` : berth.spec.name.toUpperCase();
  const holder = createBanner(parent, {
    x, y, z, w: BANNER.w, h: BANNER.h, ppm: 240,
    grow: { seen: 22, least: 1, most: BANNER.most },
    face: { name: title, under, accent: dark ? DIM : machine.accent, stripe: dark ? DIM : T.visor[worst], lamps: states.map((status) => T.visor[status]), alert: worst === 'blocked', dark },
  });
  return holder;
}

// The ships a machine's spaces hold, in berth order: ship id -> berth. A machine that is not
// answering is sent with the spaces it held when last seen, and its ships stay on their berths.
export function wanted(machine) {
  const out = new Map();
  for (const workspace of machine.workspaces) {
    if (!workspace.ship || out.has(workspace.ship) || !SHIPS.some((ship) => ship.id === workspace.ship && ship.build)) continue;
    out.set(workspace.ship, Number.isInteger(workspace.slot) ? workspace.slot : out.size);
  }
  return out;
}

function keyOf(machine, now) {
  return JSON.stringify([
    machine.online,
    machine.source,
    machine.name,
    machine.accent,
    machine.online ? 0 : machine.lastSeen && clock(machine.lastSeen),
    machine.workspaces.map((workspace) => [
      workspace.label,
      workspace.ship,
      workspace.agents.map((agent) => [
        agent.key,
        agent.status,
        agent.status === 'blocked' ? [nameOf(agent), waitedLine(agent, now), now - agent.since > STALE, agent.dialog ? [agent.dialog.question, agent.dialog.options, agent.dialog.choices, agent.dialog.topic?.text] : 0] : 0,
        agent.status === 'working' && now - agent.since > LONG,
      ]),
    ]),
  ]);
}

export function createFleet(deck, onChange, { tow, scene } = {}) {
  const root = new THREE.Group();                   // every berth hangs here
  (scene ?? deck.podium.group.parent).add(root);
  const ships = new Map();                          // `${machine}:${id}` -> ship
  const feet = new Map();                           // ship id -> its footprint at rest
  const spares = new Map();                         // ship id -> hulls built ahead of their ship (prepare), in no scene
  let latest = null;
  let plan = planBowl([], () => null);
  let walk = walkPlan(plan);
  let seen = false;                                 // whether the page has laid the fleet out once
  let phase = 'idle';                               // 'idle', 'towing' or 'sliding'
  let slide = null;
  let holds = () => false;                          // a ship out flying or with the owner aboard is not taken in yet
  let pins = () => false;                           // a ship moving under its own power, or boarded, is not moved
  let dirty = true;                                 // the signs and boards are to be drawn again
  let looked = 0;
  let clockNow = 0;
  let entries = [];
  let spaces = [];
  let pulses = [];
  let holograms = [];                               // the light of each projection over a berth, for the gallery's glass (mirror.js)
  let wedgeLive = null;                             // the machines' boards and strips
  const aside = new Set();                          // ships whose berth's question stands aside while they rise off it or settle on it
  let liveKey = '';
  let dressKey = '';                                // the layout the deck is dressed for: what places its parts
  let tintKey = '';                                 // and each machine's colour, name and state it shows

  // Dress the deck for a layout (the terrace, ramps and wedges), when anything it shows has changed:
  // built again when anything it places by has moved, only tinted when just the machines' colours,
  // names or states have (a machine stops or starts answering, a session starts or stops asking).
  function redress(at, force = false) {
    const wedges = wedgesOf(at);
    const shape = JSON.stringify([at.r0, at.terrace, at.ramps, at.wedges, at.berths]);
    const state = JSON.stringify(wedges.map((wedge) => [wedge.machine, wedge.accent, wedge.name, wedge.lit, wedge.hot]));
    if (force || shape !== dressKey) {
      dressKey = shape;
      tintKey = state;
      deck.dress(at, wedges);
    } else if (state !== tintKey) {
      tintKey = state;
      deck.tint(wedges);
    }
  }

  // A ship's footprint at rest, nose toward +z, measured once from a hull built for it.
  function footOf(id, craft) {
    if (!feet.has(id)) {
      const hull = craft ?? buildShip(id);
      const keep = [hull.position.clone(), hull.quaternion.clone(), hull.parent];
      hull.removeFromParent();
      hull.position.set(0, 0, 0);
      hull.quaternion.identity();
      hull.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(hull);
      hull.position.copy(keep[0]);
      hull.quaternion.copy(keep[1]);
      keep[2]?.add(hull);
      // `tail`: how far aft it reaches as it flies through the hangar (its flight's hangarBounds).
      const flying = SHIPS.find((spec) => spec.id === id)?.interior?.flight?.hangarBounds;
      feet.set(id, { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, top: b.max.y, below: Math.max(0, -b.min.y), tail: Math.max(-b.min.z, flying?.aft ?? 0) });
      if (!craft) release(hull);
    }
    return feet.get(id);
  }
  const sizeOf = (id) => {
    const f = footOf(id);
    return { fore: Math.max(1, f.maxZ), aft: Math.max(1, -f.minZ), half: Math.max(1, -f.minX, f.maxX), tall: Math.max(1, f.top), below: f.below, off: (f.minX + f.maxX) / 2 };
  };

  // The machines as the layout sees them: every machine with a slot, its ships those that stand
  // in the hall now (docked, or waiting to be taken in) and `more`.
  function machinesFor(more = []) {
    if (!latest) return [];
    return latest.machines.filter((machine) => ORDER.includes(machine.slot)).map((machine) => ({
      id: machine.id,
      slot: machine.slot,
      ships: [...[...ships.values()].filter((ship) => ship.machine === machine.id && ship.state !== 'gone' && ship.state !== 'queued'), ...more.filter((ship) => ship.machine === machine.id)].map((ship) => ship.id),
    }));
  }

  // The wedges as the deck dresses them: with each machine's colour, name and state.
  function wedgesOf(at) {
    return at.wedges.map((wedge) => {
      const machine = latest?.machines.find((entry) => entry.id === wedge.machine);
      const agents = machine ? machine.workspaces.flatMap((workspace) => workspace.agents) : [];
      return { ...wedge, accent: machine?.accent ?? T.holo, name: machine?.name ?? wedge.machine, lit: !!machine?.online, hot: agents.some((agent) => agent.status === 'blocked') };
    });
  }

  function berthOf(ship) {
    return plan.berths.find((berth) => berth.machine === ship.machine && berth.id === ship.id) ?? null;
  }

  // Stand a ship's anchor on a berth: the anchor is the berth, the ship its child at the origin.
  function stand(anchor, berth) {
    anchor.position.set(berth.x, berth.y, berth.z);
    anchor.rotation.set(0, berth.yaw, 0);
    anchor.updateMatrixWorld(true);
  }

  // How many hulls of a ship the state still wants built: its ships the state wants that do not
  // stand in the hall yet, the hulls built ahead of them counted or not.
  function owed(id, state) {
    let count = 0;
    for (const machine of state?.machines ?? []) {
      if (ORDER.includes(machine.slot) && wanted(machine).has(id) && !ships.has(`${machine.id}:${id}`)) count += 1;
    }
    return count;
  }

  function newShip(machine, id) {
    const anchor = new THREE.Group();
    root.add(anchor);
    const craft = spares.get(id)?.shift() ?? buildShip(id);   // a hull built ahead for it, if there is one
    anchor.add(craft);
    footOf(id, craft);
    // One for a machine not answering is dark from the start, before a tow puts its lifters on
    // it: they work for a dark ship too, and their own lights stay on.
    darken(craft, !latest.machines.find((entry) => entry.id === machine)?.online);
    return { key: `${machine}:${id}`, machine, id, anchor, craft, state: 'queued', live: null };
  }

  function forget(ship) {
    if (tow?.holds(ship.craft)) tow.drop(ship.craft);
    if (ship.live) release(ship.live);
    release(ship.anchor);
    ships.delete(ship.key);
    dirty = true;
  }

  // Lay the fleet out for the ships that stand in the hall now, and glide the ships to it, or
  // put them there at once. Gives whether anything is to move.
  function relayout(instant, more = []) {
    const next = planBowl(machinesFor(more), footOf);
    const from = new Map();
    let moves = false;
    let lift = false;
    for (const ship of ships.values()) {
      if (ship.state === 'queued' || ship.state === 'gone') continue;
      const berth = next.berths.find((item) => item.machine === ship.machine && item.id === ship.id);
      if (!berth) continue;
      const a = ship.anchor.position;
      const turn = spin(ship.anchor.rotation.y, berth.yaw);
      if (Math.hypot(a.x - berth.x, a.y - berth.y, a.z - berth.z) > 0.02 || Math.abs(turn) > 0.001) {
        moves = true;
        if (Math.abs(a.y - berth.y) > 0.5) lift = true;
        from.set(ship, { x: a.x, y: a.y, z: a.z, yaw: ship.anchor.rotation.y, to: berth });
      }
    }
    const before = plan;
    plan = next;
    walk = walkPlan(plan);
    dirty = true;
    if (instant || !moves) {
      for (const [ship, move] of from) stand(ship.anchor, move.to);
      redress(plan);
      return false;
    }
    // The ships glide to their new berths, a ship changing tier lifted over the rest.
    slide = { from, t: 0, seconds: lift ? SHIFT : SLIDE, before, high: Math.max(...topsOf(before), ...topsOf(next)) + 2 };
    phase = 'sliding';
    for (const ship of from.keys()) if (ship.live) ship.live.visible = false;
    return true;
  }

  function stepSlide(dt) {
    slide.t += dt;
    const k = Math.min(1, slide.t / slide.seconds);
    for (const [ship, move] of slide.from) {
      const to = move.to;
      const shift = Math.abs(move.y - to.y) > 0.5;
      // Along: the share of the way across. A ship changing tier rises first and comes down last.
      const along = shift ? smooth(Math.min(1, Math.max(0, (k - 0.3) / 0.4))) : smooth(k);
      const up = shift ? (k < 0.3 ? smooth(k / 0.3) : k > 0.7 ? 1 - smooth((k - 0.7) / 0.3) : 1) : 0;
      const y = move.y + (to.y - move.y) * along;
      ship.anchor.position.set(move.x + (to.x - move.x) * along, y + up * Math.max(0, slide.high - y), move.z + (to.z - move.z) * along);
      ship.anchor.rotation.y = move.yaw + spin(move.yaw, to.yaw) * along;
    }
    // The terrace and the wedges move with them, drawn again a few times a second.
    slide.dressed = (slide.dressed ?? 0) + dt;
    if (k === 1 || slide.dressed > 0.12) {
      slide.dressed = 0;
      redress(blend(slide.before, plan, smooth(k)));
    }
    if (k === 1) {
      for (const [ship, move] of slide.from) stand(ship.anchor, move.to);
      slide = null;
      phase = 'idle';
      dirty = true;
    }
  }

  // Between two layouts: the terrace's edge, the ramps and the wedges, `k` of the way.
  function blend(a, b, k) {
    const mix = (p, q) => p + (q - p) * k;
    if (a.wedges.length !== b.wedges.length || a.ramps.length !== b.ramps.length) return b;
    return {
      ...b,
      r0: mix(a.r0, b.r0),
      wall: k < 1 ? Math.max(a.wall, b.wall) : b.wall,  // the glass keeps clear of ships still sliding out
      terrace: { ...b.terrace, r0: mix(a.terrace.r0, b.terrace.r0) },
      ramps: b.ramps.map((ramp, i) => ({ ...ramp, phi: mix(a.ramps[i].phi, ramp.phi), from: mix(a.ramps[i].from, ramp.from), to: mix(a.ramps[i].to, ramp.to) })),
      wedges: b.wedges.map((wedge, i) => ({ ...wedge, arc: [mix(a.wedges[i].arc[0], wedge.arc[0]), mix(a.wedges[i].arc[1], wedge.arc[1])] })),
    };
  }

  // What the bridge wants against what stands in the hall, settled one change at a time.
  function settle() {
    if (!latest) return false;
    let changed = false;
    const want = new Map();
    for (const machine of latest.machines) {
      if (!ORDER.includes(machine.slot)) continue;
      for (const id of wanted(machine).keys()) want.set(`${machine.id}:${id}`, { machine: machine.id, id });
    }
    // A machine gone from the fleet, or from the deck, takes its ships with it at once. One that
    // is not answering keeps them, dark (draw).
    for (const ship of [...ships.values()]) {
      const machine = latest.machines.find((entry) => entry.id === ship.machine);
      if (!machine || !ORDER.includes(machine.slot)) {
        forget(ship);
        changed = true;
      }
    }
    if (!seen) {
      // The first time: every ship simply stands where it belongs.
      for (const [key, { machine, id }] of want) if (!ships.has(key)) ships.set(key, newShip(machine, id));
      for (const ship of ships.values()) ship.state = 'docked';
      relayout(true);
      for (const ship of ships.values()) {
        const berth = berthOf(ship);
        if (berth) stand(ship.anchor, berth);
      }
      seen = true;
      return true;
    }
    if (phase !== 'idle') return changed;
    if (!tow) {
      for (const ship of [...ships.values()]) if (!want.has(ship.key)) forget(ship);
      for (const [key, { machine, id }] of want) {
        if (ships.has(key)) continue;
        const ship = newShip(machine, id);
        ship.state = 'docked';
        ships.set(key, ship);
      }
      relayout(true);
      for (const ship of ships.values()) stand(ship.anchor, berthOf(ship));
      return true;
    }
    // Nothing moves a ship that is flying or boarded: the change waits for it.
    const pinned = [...ships.values()].some((ship) => pins(ship.key));
    // Ships whose spaces have closed are taken in first.
    const leaving = [...ships.values()].filter((ship) => ship.state === 'docked' && !want.has(ship.key) && !holds(ship.key));
    if (leaving.length) {
      phase = 'towing';
      for (const ship of leaving) {
        ship.state = 'leaving';
        if (ship.live) {
          release(ship.live);
          ship.live = null;
        }
        const berth = berthOf(ship);
        tow.take(ship.craft, ship.anchor, { way: towWay(plan, berth, sizeOf(ship.id)), done: () => {
          ship.state = 'gone';
          forget(ship);
          if (![...ships.values()].some((other) => other.state === 'leaving')) phase = 'idle';
        } });
      }
      return true;
    }
    if (pinned) return changed;
    // A layout that no longer matches the ships that stand (some taken in, a machine gone dark)
    // is laid out again: the ships that stay close up.
    const standing = [...ships.values()].filter((ship) => ship.state === 'docked');
    if (standing.length !== plan.berths.length || standing.some((ship) => !berthOf(ship))) {
      relayout(false);
      return true;
    }
    // Then the ships that are new come out of the stores, once the rest have made room.
    const coming = [...want].filter(([key]) => !ships.has(key)).map(([, item]) => item);
    if (coming.length) {
      const fresh = coming.map(({ machine, id }) => newShip(machine, id));
      for (const ship of fresh) {
        ship.anchor.visible = false;
        ships.set(ship.key, ship);
      }
      relayout(false, fresh);
      for (const ship of fresh) ship.state = 'arriving';
      phase = phase === 'sliding' ? 'sliding' : 'towing';
      const bring = () => {
        phase = 'towing';
        for (const ship of fresh) {
          const berth = berthOf(ship);
          stand(ship.anchor, berth);
          ship.anchor.visible = true;
          tow.bring(ship.craft, ship.anchor, { way: towWay(plan, berth, sizeOf(ship.id)), done: () => {
            ship.state = 'docked';
            dirty = true;
            if (![...ships.values()].some((other) => other.state === 'arriving')) phase = 'idle';
          } });
        }
      };
      if (phase === 'sliding') slide.then = bring;
      else bring();
      return true;
    }
    return changed;
  }

  // Each berth's name and projection, and each machine's name.
  function draw(now) {
    const out = { entries: [], spaces: [], pulses: [], holograms: [] };
    for (const ship of ships.values()) {
      if (ship.live) {
        release(ship.live);
        ship.live = null;
      }
      darken(ship.craft, !latest.machines.find((entry) => entry.id === ship.machine)?.online);
      if (ship.state !== 'docked') continue;
      const berth = berthOf(ship);
      const machine = latest.machines.find((entry) => entry.id === ship.machine);
      if (!berth || !machine) continue;
      const workspaces = machine.workspaces.filter((workspace) => workspace.ship === ship.id);
      // A berth with no space has no name: its ship can still be boarded by facing its hull.
      if (!workspaces.length) continue;
      const live = new THREE.Group();
      ship.anchor.add(live);
      ship.live = live;
      const f = berth.foot;
      const mid = (f.minX + f.maxX) / 2;
      const s = foreOf(berth);
      const nose = f.maxZ + (berth.nose - s.r);     // the floor before the nose, along the berth, from its origin
      const named = bannerOf(berth);
      const banner = spaceBanner(live, machine, { spec: SHIPS.find((spec) => spec.id === ship.id), workspaces }, ...named.local, named.lift);
      ship.anchor.updateMatrixWorld(true);
      const base = banner.getWorldPosition(new THREE.Vector3());
      const box = new THREE.Box3(new THREE.Vector3(base.x - BANNER.w / 2, base.y, base.z - BANNER.w / 2), new THREE.Vector3(base.x + BANNER.w / 2, base.y + BANNER.h, base.z + BANNER.w / 2)).expandByScalar(0.3);
      const space = { machine, berth: ship.key, ship: SHIPS.find((spec) => spec.id === ship.id), workspaces, entries: [], box, tier: berth.tier };
      out.spaces.push(space);
      const waiting = [];
      const h = holoOf(berth);
      const holoZ = f.maxZ + (berth.nose - h.r);
      const toWorld = (x, y, z) => ship.anchor.localToWorld(new THREE.Vector3(x, y, z));
      for (const workspace of workspaces) {
        for (const agent of workspace.agents) {
          const status = known(agent.status);
          const asking = status === 'blocked';
          const at = visitOf(plan, berth, asking);
          const entry = {
            key: agent.key, agent, machine, workspace, space, status,
            at: toWorld(mid, 0, nose),
            stand: new THREE.Vector3(at.x, 0, at.z),
            aim: toWorld(mid, Math.min(6, f.top * 0.5), (f.minZ + f.maxZ) / 2),
          };
          space.entries.push(entry);
          out.entries.push(entry);
          if (asking) waiting.push(entry);
        }
      }
      if (!waiting.length) continue;
      waiting.sort((a, b) => a.agent.since - b.agent.since);
      const first = waiting[0];
      const dialog = first.agent.dialog;
      // A terrace berth's emitter and beacon stand on the terrace's edge, between the nose and the drop.
      const lip = f.maxZ + 0.75;
      const foot = berth.tier ? [mid + s.w / 2 + 0.9, lip] : [mid, nose + 1.7];
      const beacon = berth.tier ? [mid - s.w / 2 - 0.9, lip] : [mid + HOLO.w / 2 + 0.9, nose + 1.1];
      const holo = new THREE.Group();
      holo.visible = !aside.has(ship.key);
      live.add(holo);
      ship.holo = holo;
      out.holograms.push(...hologram(holo, {
        stale: now - first.agent.since > STALE,
        waited: waitedLine(first.agent, now),
        name: nameOf(first.agent),
        about: topicLine(dialog?.topic),
        place: `${space.ship.name} / ${first.workspace.label}`.toUpperCase(),
        question: dialog ? dialog.question || 'Open it to read its screen.' : 'Reading its screen…',
        options: dialog ? (dialog.options.length ? dialog.options : (dialog.choices ?? []).map((choice) => ({ key: choice.on ? '›' : '', label: choice.label }))) : [],
        more: waiting.length - 1,
      }, mid, HOLO.y, holoZ, foot, beacon, HIGH - berth.y, out.pulses));
      ship.anchor.updateMatrixWorld(true);
      first.holo = true;
      first.sign = {
        at: toWorld(mid, HOLO.y, holoZ),
        right: new THREE.Vector3(1, 0, 0).transformDirection(ship.anchor.matrixWorld),
        face: new THREE.Vector3(0, 0, 1).transformDirection(ship.anchor.matrixWorld),
        w: HOLO.w,
        h: HOLO.h,
      };
    }
    // Each machine's banner, hung behind its wedge over its tallest ship, and a dark wedge's
    // hazard strip.
    if (wedgeLive) release(wedgeLive);
    wedgeLive = new THREE.Group();
    root.add(wedgeLive);
    for (const wedge of plan.wedges) {
      const machine = latest.machines.find((entry) => entry.id === wedge.machine);
      if (!machine) continue;
      const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
      const agents = machine.workspaces.flatMap((workspace) => workspace.agents);
      machineBanner(wedgeLive, machine, agents.length, agents.some((agent) => agent.status === 'blocked'), mastOf(plan, wedge));
      if (!machine.online) {
        const [hx, hz] = at(mid, plan.r0 - 2);
        hazardStrip(wedgeLive, Math.max(6, (wedge.arc[1] - wedge.arc[0]) * plan.r0 - 2), hx, 0, hz, mid);
      }
      if (agents.some((agent) => agent.status === 'blocked')) {
        for (let a = wedge.arc[0] + 0.03; a < wedge.arc[1]; a += 0.12) {
          const [gx, gz] = at(a, plan.r0 - 0.95);
          out.pulses.push({ sprite: glow(wedgeLive, T.alert, 4, gx, 0.3, gz, 0.6), size: 4, rate: 3 });
        }
      }
    }
    entries = out.entries;
    spaces = out.spaces;
    pulses = out.pulses;
    holograms = out.holograms;
  }

  function refresh(now) {
    if (!latest) return;
    const changed = settle();
    const key = JSON.stringify([latest.machines.map((machine) => keyOf(machine, now)), [...ships.values()].map((ship) => [ship.key, ship.state])]);
    if (!changed && !dirty && key === liveKey) return;
    if (phase === 'sliding') return;
    liveKey = key;
    dirty = false;
    redress(plan);
    draw(now);
    onChange();
  }

  return {
    update(state) {
      latest = state;
      refresh(Date.now());
      // Hulls built ahead for ships this state no longer wants go, as a ship taken in does.
      for (const [id, kept] of spares) {
        for (const craft of kept.splice(owed(id, state))) release(craft);
        if (!kept.length) spares.delete(id);
      }
    },
    // Build one hull of a ship ahead of its standing in the hall, while nothing else is being done,
    // if it has loaded and `state` wants one more of it than stand or are built already. The ship
    // takes it when it stands; its foot is measured now. Gives the hull, or null when none was built.
    prepare(id, state) {
      if (!SHIPS.find((spec) => spec.id === id)?.build) return null;
      const kept = spares.get(id) ?? [];
      if (owed(id, state) <= kept.length) return null;
      const craft = buildShip(id);
      footOf(id, craft);
      kept.push(craft);
      spares.set(id, kept);
      return craft;
    },
    // Time labels change without the state changing, so look again now and then.
    recheck() {
      refresh(Date.now());
    },
    // `test(key)` says whether a ship is out flying or has the owner aboard, so is not to be taken in yet.
    holdWith(test) {
      holds = test;
    },
    // `test(key)` says whether a ship must not be moved to another berth now: it is flying
    // under its own power, or the owner is aboard.
    pinWith(test) {
      pins = test;
    },
    // Ships on their way in or out of the stores, by id: not to be offered for a new space yet.
    moving() {
      return new Set([...ships.values()].filter((ship) => ship.state !== 'docked').map((ship) => ship.id));
    },
    // Whether the hangar is moving ships: towing them in or out of the stores, or gliding them to
    // new berths. The owner can skip it (voyage.js, the Skip button; hud.js, Space on the deck).
    towing() {
      return phase !== 'idle' || !!tow?.busy();
    },
    // Skip the hangar's moves to their end: a glide lands every ship on its new berth, the tows
    // run out, and what that sets going next (the new ships after the old have gone) runs out too.
    rush() {
      for (let round = 0; round < 6 && (phase !== 'idle' || tow?.busy()); round += 1) {
        if (phase === 'sliding' && slide) {
          const then = slide.then;
          stepSlide(slide.seconds);
          onChange();
          if (then) then();
        }
        tow?.rush();
        refresh(Date.now());
      }
      onChange();
    },
    tick(seconds) {
      const dt = Math.min(0.1, Math.max(0, seconds - clockNow));
      clockNow = seconds;
      if (phase === 'sliding' && slide) {
        const then = slide.then;
        stepSlide(dt);
        if (!slide) {
          onChange();
          if (then) then();
          else refresh(Date.now());
        }
      }
      if (dirty || seconds - looked > 1) {
        looked = seconds;
        refresh(Date.now());
      }
      for (const pulse of pulses) pulse.sprite.scale.setScalar(pulse.size * (1 + 0.22 * Math.sin(seconds * pulse.rate)));
    },
    // The projections' light over the berths, as groups that write no depth: the gallery's glass
    // draws them into its probes, their solid parts with depth (mirror.js mirrorHolograms).
    // Only those standing: a berth's projection steps aside (hidden) while its ship rises off it or
    // settles on it, and the glass must not reflect what is not there.
    holograms() {
      return holograms.filter((unit) => { for (let at = unit.root; at; at = at.parent) if (!at.visible) return false; return true; });
    },
    entries() {
      return entries;
    },
    // Every berth with a space: the spaces and sessions berthed there, and its name as a box in the world.
    spaces() {
      return spaces;
    },
    // The layout now (bowl.js), and the floor the owner walks with it.
    plan() {
      return plan;
    },
    walk() {
      return walk;
    },
    // Floor that is taken on the floor tier, for crew.js: each floor-tier hull and its name's
    // stand, as rectangles turned as they stand (floorplan.js rects); `ship` marks a hull.
    blocks() {
      const low = plan.berths.filter((berth) => berth.tier === 0);
      return [
        ...low.map((berth) => ({ ...rectOf(berth), ship: true })),
      ];
    },
    // Places worth stopping at on the floor tier, for crew.js: before each floor-tier nose.
    haunts() {
      return plan.berths.filter((berth) => berth.tier === 0).map((berth) => {
        const front = frontOf(berth, 5);
        const [x, z] = [front.x + Math.cos(berth.phi) * 4, front.z - Math.sin(berth.phi) * 4];
        return { at: new THREE.Vector3(x, 0, z), look: new THREE.Vector3(berth.x, 0, berth.z) };
      });
    },
    // Every docked ship, its berth and the machine it belongs to, for sorties.js. A ship being
    // towed or gliding to another berth is not one.
    // While a ship rises off its berth or settles onto it (`on`), the question over the berth
    // and its beacon stand aside, so nothing stands before the ship as it is watched.
    aside(key, on) {
      if (on) aside.add(key);
      else aside.delete(key);
      const ship = ships.get(key);
      if (ship?.holo) ship.holo.visible = !on;
    },
    berths() {
      return [...ships.values()].filter((ship) => ship.state === 'docked').map((ship) => ({ machine: ship.machine, id: ship.id, craft: ship.craft, anchor: ship.anchor, berth: berthOf(ship), still: phase !== 'sliding' || !slide?.from.has(ship) }));
    },
    // Where to stand to look over a machine's wedge, and what to look at.
    spot(slotName) {
      const wedge = plan.wedges.find((item) => item.slot === slotName);
      if (!wedge) return null;
      const aspect = (globalThis.innerWidth || 16) / (globalThis.innerHeight || 10);
      const view = lookout(plan, wedge, Math.tan((31 * Math.PI) / 180) * aspect);  // the camera's 62 degrees, across
      return { stand: new THREE.Vector3(view.stand[0], 0, view.stand[1]), look: new THREE.Vector3(...view.look), lift: view.lift };
    },
    // Where a towed ship is carried over the floor tier, for checking.
    carry: () => carryOf(plan),
    peek: () => ({ phase, ships: [...ships.values()].map((ship) => ({ key: ship.key, state: ship.state, at: ship.anchor.position.toArray().map((v) => +v.toFixed(2)) })) }),
  };
}
