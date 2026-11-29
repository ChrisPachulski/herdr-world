// The live part of the deck: the docked ships, each on its own berth round the plaza (bowl.js
// lays them out), and each machine's wedge of the ring. A ship stands for the space berthed with
// it: a sign on legs before its nose names the space and carries a lamp for each of its
// sessions, and a session that is waiting on the owner raises a projection over the sign.
// Only the ships that hold a space are out; the rest of the fleet waits in the stores behind the
// plaza. Once the page has seen the fleet, a ship that comes out is brought from the stores by
// droids (tow.js) and its sign goes up when it has docked, and a ship whose space has closed is
// taken back in. The fleet is laid out afresh when the ships docked change: one change at a
// time, ships taken in first, then the ships that stay glide to their new berths, then the new
// ones are brought out. sorties.js flies the ships.
import { THREE, std, basic, box, cyl, ball, sign, glow, text, fitFont, wrap, canvasTex } from '../storyboard/rig.js';
import { glyphRow } from '../storyboard/looks/kit.js';
import { SHIPS, buildShip } from './ships/index.js';
import { T, FACE } from './deck.js';
import { HIGH, RISE, HOLO, SIGN_H, SIGN_FOOT, CZ, ORDER, planBowl, signOf, holoOf, visitOf, frontOf, lookout, walkPlan, towWay, rectOf, at, carryOf, topsOf } from './bowl.js';
import { RANK, STALE, LONG, known, nameOf, topicLine, waitedLine, clock, darkLine } from './words.js';
import { boardOf, NAME_BOARD } from './clutter.js';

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

function hazardStrip(parent, width, x, y, z, turn) {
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
  map.repeat.set(Math.max(1, Math.round(width / 4)), 1);
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(width, 1.6), new THREE.MeshStandardMaterial({ map, roughness: 0.7, color: '#8A8A8A' }));
  strip.rotation.set(-Math.PI / 2, 0, turn);
  strip.position.set(x, y + 0.03, z);
  parent.add(strip);
}

// A machine's name board, hung from the roof behind its wedge, over its tallest ship.
function nameBoard(parent, machine, count, w, h, x, y, z, turn) {
  const lit = machine.online;
  const status = lit ? `${count} SESSION${count === 1 ? '' : 'S'}` : darkLine(machine);
  const board = new THREE.Group();
  board.position.set(x, y, z);
  board.rotation.y = turn;
  parent.add(board);
  sign(board, w, h, (g, cw, ch) => {
    g.fillStyle = T.signBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = lit ? machine.accent : '#4A4F5A';
    g.fillRect(0, 0, cw * 0.025, ch);
    g.fillRect(0, ch - ch * 0.05, cw, ch * 0.05);
    text(g, machine.name, cw * 0.05, ch * 0.62, { font: fitFont(g, machine.name, cw * 0.55, Math.round(ch * 0.6), FACE, 700, 5), color: lit ? '#FFFFFF' : '#6A7280', track: '5px' });
    text(g, status, cw * 0.975, ch * 0.6, { font: fitFont(g, status, cw * 0.36, Math.round(ch * 0.3), FACE, 700, 3), color: lit ? machine.accent : '#8A93A0', align: 'right', track: '3px' });
    glyphRow(g, cw * 0.05, ch * 0.78, 26, 8, lit ? '#8FA6C0' : '#4A4F5A', machine.name.length);
  }, { z: 0.16, ppm: 46, fog: false });
  box(board, w + 0.4, h + 0.4, 0.2, std(T.dark), 0, 0, 0);
  for (const side of [-0.4, 0.4]) cyl(board, 0.05, 0.05, HIGH - y - h / 2, std(T.dark), side * w, (HIGH - y) / 2 + h / 4, 0, 6, false);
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
  cyl(parent, 0.45, 0.55, 0.22, std(T.dark), foot[0], 0.11, foot[1], 12);
  cyl(parent, 0.3, 0.3, 0.06, basic(T.holo, { fog: false }), foot[0], 0.25, foot[1], 12, false);
  glow(light, T.holo, 2.2, foot[0], 0.4, foot[1], 0.9);
  const from = new THREE.Vector3(foot[0], 0.3, foot[1]);
  const low = y - HOLO.h / 2;
  light.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([from, new THREE.Vector3(x - HOLO.w / 2, low, z), from, new THREE.Vector3(x + HOLO.w / 2, low, z)]),
    new THREE.LineBasicMaterial({ color: T.holo, transparent: true, opacity: 0.4, fog: false }),
  ));
  const [bx, bz] = beacon;
  cyl(parent, 0.08, 0.1, 4.2, std(T.dark), bx, 2.1, bz, 8);
  ball(parent, 0.28, basic(T.alert, { fog: false }), bx, 4.4, bz, 12, 8, false);
  cyl(beam, 0.1, 0.1, roof - 4.6, basic(T.alert, { additive: true, opacity: 0.3, fog: false }), bx, 4.6 + (roof - 4.6) / 2, bz, 8, false);
  cyl(beam, 0.5, 0.5, roof - 4.6, basic(T.alert, { additive: true, opacity: 0.06, fog: false }), bx, 4.6 + (roof - 4.6) / 2, bz, 8, false);
  pulses.push({ sprite: glow(beam, T.alert, 9, bx, 4.4, bz + 0.2, 1), size: 9, rate: info.stale ? 7 : 3 });
  return [{ root: light, solid: true }, { root: beam }];
}

// A berth's sign: the space berthed with the ship, the ship's name, and a lamp for each of the
// space's sessions in the colour of its state. It stands on two legs before a floor-tier nose,
// or hangs on brackets from the terrace's edge before a terrace one, its lower edge at `low`. In
// the berth's own coordinates, its face toward the plaza (+z). Gives back the face, for hud.js.
function gateSign(parent, machine, berth, x, z, w, low, hung, tilt = 0) {
  // A machine that is not answering: its sign is dimmed, says so and when it was last seen,
  // and lights no lamps, since what its sessions are doing is not known.
  const dark = !machine.online;
  const sessions = dark ? [] : berth.workspaces.flatMap((workspace) => workspace.agents);
  const worst = sessions.length ? sessions.map((agent) => known(agent.status)).sort((a, b) => RANK[a] - RANK[b])[0] : 'idle';
  const title = berth.workspaces.map((workspace) => workspace.label).join('  +  ').toUpperCase();
  const under = dark ? `${berth.spec.name.toUpperCase()}  ·  ${darkLine(machine)}` : `${berth.spec.name.toUpperCase()}${berth.tier ? '  ·  TERRACE' : ''}`;
  // The face leans back about its lower edge, on a plate turned with it.
  const plate = new THREE.Group();
  plate.position.set(x, low, z);
  plate.rotation.x = -tilt;
  parent.add(plate);
  box(plate, w + 0.3, SIGN_H + 0.3, 0.16, std(T.dark), 0, SIGN_H / 2, -0.1, false);
  if (hung) {
    // Brackets over the terrace's edge, back to the floor of the terrace.
    for (const side of [-0.42, 0.42]) box(parent, 0.14, 0.14, 0.75, std(T.dark), x + side * w, low + SIGN_H + 0.2, z - 0.42, false);
  } else {
    // A low plinth under it, as deep as it leans, with a light along its front.
    const deep = SIGN_H * Math.sin(tilt);
    box(parent, w + 0.5, SIGN_FOOT + 0.05, deep + 0.35, std('#1A1F26', { rough: 0.5, metal: 0.4 }), x, (SIGN_FOOT + 0.05) / 2, z - deep / 2 - 0.05, false);
    box(parent, w + 0.5, 0.05, 0.05, basic(dark ? DIM : machine.accent, { fog: false }), x, SIGN_FOOT * 0.55, z + 0.14, false);
  }
  return sign(plate, w, SIGN_H, (g, cw, ch) => {
    g.fillStyle = T.signBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = dark ? DIM : T.visor[worst];
    g.fillRect(0, 0, cw * 0.018, ch);
    text(g, title, cw * 0.04, ch * 0.5, { font: fitFont(g, title, cw * 0.92, Math.round(ch * 0.42), FACE, 700, 4), color: dark ? '#6A7280' : '#FFFFFF', track: '4px' });
    text(g, under, cw * 0.04, ch * 0.86, { font: fitFont(g, under, dark ? cw * 0.92 : cw * 0.55, Math.round(ch * 0.24), FACE, 700, 3), color: dark ? '#8A93A0' : machine.accent, track: '3px' });
    // One lamp to a session, at the right, most pressing first.
    const lamps = sessions.map((agent) => known(agent.status)).sort((a, b) => RANK[a] - RANK[b]).slice(0, 14);
    lamps.forEach((status, i) => {
      g.fillStyle = T.visor[status];
      g.beginPath();
      g.arc(cw * 0.965 - i * ch * 0.26, ch * 0.78, ch * 0.085, 0, 7);
      g.fill();
    });
    if (worst === 'blocked') {
      g.strokeStyle = T.alert;
      g.lineWidth = ch * 0.06;
      g.strokeRect(ch * 0.03, ch * 0.03, cw - ch * 0.06, ch - ch * 0.06);
    }
  }, { x: 0, y: SIGN_H / 2, z: 0, ppm: 90, fog: false });
}

// The ships a machine's spaces hold, in berth order: ship id -> berth. A machine that is not
// answering is sent with the spaces it held when last seen, and its ships stay on their berths.
export function wanted(machine) {
  const out = new Map();
  for (const workspace of machine.workspaces) {
    if (!workspace.ship || out.has(workspace.ship) || !SHIPS.some((ship) => ship.id === workspace.ship)) continue;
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
  let dressKey = '';

  // Dress the deck for a layout (the terrace, ramps and wedges), when anything it shows has changed.
  function redress(at, force = false) {
    const wedges = wedgesOf(at);
    const key = JSON.stringify([at.r0, at.terrace.r0, at.ramps.map((ramp) => [ramp.phi, ramp.from, ramp.to]), wedges.map((wedge) => [wedge.arc, wedge.accent, wedge.name, wedge.lit, wedge.hot])]);
    if (!force && key === dressKey) return;
    dressKey = key;
    deck.dress(at, wedges);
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

  function newShip(machine, id) {
    const anchor = new THREE.Group();
    root.add(anchor);
    const craft = buildShip(id);
    anchor.add(craft);
    footOf(id, craft);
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

  // Each berth's sign and projection, and each machine's board.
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
      // A berth with no space has no sign: its ship can still be boarded by facing its hull.
      if (!workspaces.length) continue;
      const live = new THREE.Group();
      ship.anchor.add(live);
      ship.live = live;
      const f = berth.foot;
      const mid = (f.minX + f.maxX) / 2;
      const s = signOf(berth);
      const nose = f.maxZ + (berth.nose - s.r);     // the sign's place along the berth, from its origin
      const face = gateSign(live, machine, { spec: SHIPS.find((spec) => spec.id === ship.id), workspaces, tier: berth.tier }, mid, nose, s.w, s.low - berth.y, s.hung, s.tilt);
      ship.anchor.updateMatrixWorld(true);
      const space = { machine, berth: ship.key, ship: SHIPS.find((spec) => spec.id === ship.id), workspaces, entries: [], box: new THREE.Box3().setFromObject(face).expandByScalar(0.3), tier: berth.tier };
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
    // Each machine's board, hung behind its wedge over its tallest ship, and a dark wedge's
    // hazard strip.
    if (wedgeLive) release(wedgeLive);
    wedgeLive = new THREE.Group();
    root.add(wedgeLive);
    for (const wedge of plan.wedges) {
      const machine = latest.machines.find((entry) => entry.id === wedge.machine);
      if (!machine) continue;
      const mid = (wedge.arc[0] + wedge.arc[1]) / 2;
      const agents = machine.workspaces.flatMap((workspace) => workspace.agents);
      const board = boardOf(plan, wedge);
      nameBoard(wedgeLive, machine, agents.length, NAME_BOARD.w, NAME_BOARD.h, board.x, board.y, board.z, board.turn);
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
    // Every berth with a space: the spaces and sessions berthed there, and its sign as a box in the world.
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
    // Floor that is taken on the floor tier, for crew.js: each floor-tier hull and its sign, as
    // rectangles turned as they stand (floorplan.js rects); `ship` marks a hull.
    blocks() {
      const low = plan.berths.filter((berth) => berth.tier === 0);
      return [
        ...low.map((berth) => ({ ...rectOf(berth), ship: true })),
        ...low.map((berth) => {
          const s = signOf(berth);
          return { kind: 'rect', at: s.foot.at, half: s.foot.half, turn: s.face, ship: false };
        }),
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
