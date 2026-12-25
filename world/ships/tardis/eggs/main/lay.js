// Lays the finds made on the bench (craft.js) into the ship: each is a file that says how it is built,
// what a click does and what it does by itself; places.js says where it lies and how it is held, the
// drawings how the journal shows it. Here they become finds as finds.js runs them, and are told what they
// ask of the ship: who looks at them, what sonic is in the hand, what the others have said, what is still to be found.
import { THREE, shared, keep, sounds } from '../craft.js';
import { AREAS, CLOSETS } from '../../plan.js';
import { PLACES } from './places.js';
import { DRAWN1 } from './drawn1.js';
import { DRAWN2 } from './drawn2.js';
import { DRAWN3 } from './drawn3.js';
import { DRAWN4 } from './drawn4.js';
import { DRAWN5 } from './drawn5.js';

const DRAWN = { ...DRAWN1, ...DRAWN2, ...DRAWN3, ...DRAWN4, ...DRAWN5 };
const STILL = 6;                                    // seconds everything stands still when the key to time is turned

///////////////
// Held up to the eye
///////////////

// In the hand a thing is drawn before whatever stands nearer than the hand (kit.js does the same).
const FRONT = '\ngl_Position.z = mix(gl_Position.z, -gl_Position.w + (gl_Position.z + gl_Position.w) * 0.04, uFront);\n';
function press(m, uFront) {
  if (m.userData.pressed) return;
  m.userData.pressed = true;
  if (m.isShaderMaterial) {
    m.uniforms.uFront = uFront;
    const end = m.vertexShader.lastIndexOf('}');
    m.vertexShader = 'uniform float uFront;\n' + m.vertexShader.slice(0, end) + FRONT + m.vertexShader.slice(end);
  } else {
    const was = m.onBeforeCompile;
    const key = m.customProgramCacheKey();
    m.onBeforeCompile = (shader, renderer) => {
      was.call(m, shader, renderer);
      shader.uniforms.uFront = uFront;
      shader.vertexShader = 'uniform float uFront;\n' + shader.vertexShader.replace('#include <logdepthbuf_vertex>', '#include <logdepthbuf_vertex>' + FRONT);
    };
    m.customProgramCacheKey = () => 'find-front ' + key;
  }
  m.needsUpdate = true;
}
// Everything drawn of a find, made ready to be held; again for what it has made since. A material other
// finds share is this one's own from here on, for one is held while the rest lie where they are.
function ready(f, own, first) {
  own.group.traverse((child) => {
    if (child.userData.risen || !child.material) return;
    child.userData.risen = true;
    // What is deaf to pointing (light on the floor, rings, a glow) says nothing of how large the find is, nor does
    // a shape a metre across that is made small copy by copy.
    if (first && Object.hasOwn(child, 'raycast')) child.userData.unpointed = true;
    if (child.isInstancedMesh) { child.geometry.computeBoundingSphere(); if (child.geometry.boundingSphere.radius >= 0.45) child.userData.unpointed = true; }
    const mine = (m) => {
      if (!shared(m)) return m;
      if (!own.copies.has(m)) {
        const copy = m.clone();
        copy.onBeforeCompile = m.onBeforeCompile;
        copy.customProgramCacheKey = m.customProgramCacheKey;
        own.copies.set(m, copy);
      }
      return own.copies.get(m);
    };
    child.material = Array.isArray(child.material) ? child.material.map(mine) : mine(child.material);
    for (const m of [child.material].flat()) press(m, f.look.uFront);
    if (!first || child.isSprite) child.renderOrder += 1000;   // finds.js lifts the meshes that are there at first
    if (!first) child.raycast = () => {};
  });
}

///////////////
// What they are told
///////////////

const said = new Map();                             // the words passed between them
const clock = { still: -Infinity, lost: 0 };
// The ship's seconds as the finds count them: while the key holds time still, none go by.
function ticking(t) {
  if (t < clock.still) { clock.still = -Infinity; return t - clock.lost; }
  if (t < clock.still + STILL) return clock.still - clock.lost;
  if (clock.still > -Infinity) { clock.lost += STILL; clock.still = -Infinity; }
  return t - clock.lost;
}

const from = new THREE.Vector3();
const to = new THREE.Vector3();
const ROOMS = { console: 'console room', under: 'space under the console', hall: 'first corridor', west: 'west corridor', east: 'east corridor', loopWest: 'west loop', loopEast: 'east loop', south: 'south corridor', zero: 'bedroom', pool: 'pool' };
const nameOf = (id) => ROOMS[id] ?? (AREAS.find((area) => area.id === id)?.name ?? CLOSETS[id]?.name ?? id).toLowerCase();
const wordsOf = (f) => f.spec.words ?? 'somewhere in the ' + nameOf(f.spec.room);
const unfound = (f) => [...f.all.by.values()].filter((other) => other !== f && !other.broken && !f.all.known.has(other.id));
// The nearest thing no one has found yet, as the detector asks.
function nearest(f) {
  f.root.getWorldPosition(from);
  let best = null;
  for (const other of unfound(f)) {
    const far = other.root.getWorldPosition(to).distanceTo(from);
    if (!best || far < best.far) best = { far, other };
  }
  if (!best) return null;
  best.other.root.getWorldPosition(to);
  const dir = f.body.worldToLocal(to.clone()).sub(f.body.worldToLocal(from.clone())).normalize();
  return { dir, far: best.far, room: 'the ' + nameOf(best.other.spec.room), words: wordsOf(best.other) };
}

// One that moves about the ship goes on to the next of its places. It lies in another room from then on,
// and is set down there as if it always had.
function flit(f, own, step) {
  const { stations } = PLACES[f.id];
  if (!stations) return;
  own.station = (own.station + step + stations.length) % stations.length;
  keep('at:' + f.id, own.station);
  if (f.held) f.drop();
  own.moving = true;
  own.group.visible = false;                        // gone from here, until it is there
}
function arrive(f, own) {
  const next = PLACES[f.id].stations[own.station];
  const there = [...f.all.by.values()].find((other) => other !== f && other.spec.room === next.room)?.room;
  own.moving = false;
  own.group.visible = true;
  if (!there) return;
  f.spec.place = next.place;
  f.spec.room = next.room;
  f.spec.words = next.words;
  f.room = there;
  f.stop('moving');
  there.group.add(f.root);
  f.root.position.copy(there.point(next.place.at));
  f.root.updateMatrixWorld(true);
  f.settledReady = null;                            // set down again on what is drawn there
}

function told(f, own) {
  const { ctx } = own;
  const { drive } = f;
  ctx.t = own.free ? f.t : ticking(f.t);
  ctx.dt = f.dt;
  ctx.eye.copy(f.eye).divideScalar(own.grow);
  ctx.phase = drive.phase ?? 'docked';
  ctx.orbit = drive.phase === 'orbit' || drive.outside === 'orbit';
  ctx.sessions = drive.sessions ?? [];
  ctx.waiting = f.waiting;
  ctx.cloister = !!drive.cloister;
  ctx.sonic = f.sonic?.id ?? null;
  ctx.hour = f.hour;
  ctx.month = drive.month ?? null;                  // 1 to 12, and the day of it, where the cabin says (world/cabin.js, by the hour)
  ctx.day = drive.day ?? null;
  ctx.k = f.k;
  if (drive.view) {
    drive.view.getWorldDirection(ctx.facing);
    ctx.facing.applyQuaternion(f.body.getWorldQuaternion(own.turn).invert());
  }
  return ctx;
}

// One that lies on a room's water goes up and down with it, and its rings are the water's own
// (drive.water, world/ships/contract.md): ctx.ring(x, z, size, how strong), in the thing's own coordinates.
function float(f, own) {
  const { water } = f.drive;
  own.level ??= f.root.position.y;
  const { x, z } = f.root.position;
  f.root.position.y = own.level + (water?.lap?.(x, z) ?? 0);
  own.ctx.ring = water?.dropped ? (u, v, size, k) => {
    own.group.localToWorld(to.set(u, 0, v));
    water.dropped(to.x, to.z, { r: size * own.grow * 0.5, h: -0.05 * k, spray: 0 });
  } : null;
}

///////////////
// As finds.js takes them
///////////////

export function lay(spec) {
  const at = PLACES[spec.id];
  if (!at) throw new Error('find ' + spec.id + ': no place for it (places.js)');
  const start = at.stations ? at.stations[Math.min(at.stations.length - 1, Math.max(0, keep('at:' + spec.id) ?? 0))] : at;
  const own = (f) => f.own.lay;
  const find = {
    id: spec.id,
    name: at.name,
    room: start.room,
    place: start.place,
    words: start.words ?? at.words,
    hold: at.hold ?? false,
    reach: at.reach,
    far: at.far,
    settles: at.settles ?? 16,
    shadow: false,                                  // each has its own
    light: {},
    line: (f) => {
      const o = own(f);
      if (o?.said && f.t < o.until) return o.said;
      const line = o?.made.line ?? spec.line;
      return (typeof line === 'function' ? line(o.ctx) : line) ?? spec.line;
    },
    make(f) {
      const made = spec.build();
      made.group.scale.setScalar(at.grow ?? 1);
      const o = { made, group: made.group, copies: new Map(), turn: new THREE.Quaternion(), free: spec.id === 'keytotime', station: at.stations ? Math.max(0, at.stations.indexOf(start)) : 0, said: null, until: 0, grow: at.grow ?? 1 };
      o.ctx = {
        near: true, buzz: 0, eye: new THREE.Vector3(), found: f.all.known, facing: new THREE.Vector3(0, 0, -1), others: {},
        say(words, seconds = 6) { o.said = words; o.until = f.t + seconds; },
        tell(name, value) {
          if (name === 'still') { ticking(f.t); clock.still = f.t; }
          said.set(name, value);
        },
        heard: (name) => said.get(name),
        nearest: () => nearest(f),
        hint() {
          const list = unfound(f);
          if (!list.length) return undefined;
          o.hints = (o.hints ?? Math.floor(f.t * 7)) + 1;
          const other = list[(o.hints * 7) % list.length];
          return 'The ' + nameOf(other.spec.room) + '. ' + wordsOf(other).replace(/^./, (c) => c.toUpperCase());
        },
        flit: at.stations ? (step = 1) => flit(f, o, step) : undefined,
        station: at.stations ? () => o.station : undefined,
      };
      f.own.lay = o;
      // The nearest place to (x, z), in the thing's own coordinates, within the water it may swim about in.
      const { keep: water } = at.place ?? {};
      if (water) o.ctx.keep = (x, z) => {
        o.group.localToWorld(to.set(x, 0, z));
        to.x = Math.min(water[1][0], Math.max(water[0][0], to.x));
        to.z = Math.min(water[1][1], Math.max(water[0][1], to.z));
        o.group.worldToLocal(to);
        return [to.x, to.z];
      };
      f.body.add(made.group);
      // What it throws up and leaves on the water is drawn over the water, which is itself drawn late.
      if (at.place?.afloat) made.group.traverse((child) => { if (child.material?.transparent) child.renderOrder = 3; });
      for (const [name, object] of Object.entries(made.parts ?? {})) f.part(name, object);
      ready(f, o, true);
      // Its shade stays where it lies when it is taken up.
      o.shades = made.group.children.filter((child) => child.userData.shade);
      for (const shade of o.shades) f.root.add(shade);
      told(f, o);
      made.frame?.(o.ctx.t, 0, o.ctx);
    },
    work(f, part) {
      const o = own(f);
      f.say('touch');
      if (o.moving) return;
      told(f, o);
      o.made.click(part ?? undefined, o.ctx);
      ready(f, o, false);
    },
    taken: (f) => (own(f).moving ? f.drop() : f.say('up')),   // one just leaving is not to be caught
    left: (f) => f.say('down'),
    every(f, dt) {
      const o = own(f);
      told(f, o);
      if (at.place?.afloat) float(f, o);
      if (o.moving && f.k <= 0) { arrive(f, o); return; }
      if (o.free || f.t >= clock.still + STILL || f.t < clock.still) o.made.frame?.(o.ctx.t, dt, o.ctx);
      if (f.k > 0) ready(f, o, false);
      // finds.js hides and shows a find's dark with the find itself.
      f.dark ??= { material: { opacity: 1 }, get visible() { return o.lies; }, set visible(lies) { const now = lies && f.k < 0.4; if (now === o.lies) return; o.lies = now; for (const shade of o.shades) shade.visible = now; } };
    },
    sound: {
      touch: (s) => s.tick({ loud: 0.1, pitch: 2100 }),
      up: (s) => s.tick({ loud: 0.14, pitch: 1500 }).tick({ at: 0.05, loud: 0.08, pitch: 2300 }),
      down: (s) => s.thud({ loud: 0.12, pitch: 190 }),
    },
    sketch: DRAWN[spec.id],
  };
  if (at.parts) find.parts = at.parts;
  return find;
}
