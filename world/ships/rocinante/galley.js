// The galley, as the show has it (frames 35 to 37 of the reference board): modelled in Blender
// (blender/galley.py, galley.glb) and put into the room here. The lit table laid for six across the
// mess, the kitchen's bay past it with its round and oval plant windows, the crew passage down one
// side, and the communications display over its bed of plants on the wall.
//
// What this file adds to the model is what moves, lights up or changes: the lamps that light the
// room, the feed on the display, a cup under the coffee machine, the dark of the ladder's well over
// and under the landing before the entry, the lamps mirrored in the table's glass, and the lift's
// door and the cargo door, which slide.
//
// What this file gives, as every part of the inside does (stock.js, rooms):
//   AREAS and DOORWAYS       from plan.js
//   build({ zones, parts })  fills the galley's zone and returns what idle moves
//   controls                 the coffee machine, the display, a seat at the table, the cargo access
//   idle(t, own, drive)      the display's feed, and the lamps in battle
import { THREE, basic, canvasTex, fitFont, std, text } from '../../../storyboard/rig.js';
import { AREAS as ALL, DOORWAYS as WAYS, GALLEY, inGalley } from './plan.js';
import { bin, hitBox, hash, mesh, quad, screenFrame, FACE, SCREEN as INK, LAMPS } from './kit.js';
import { read, deckModel, roomLamps, glassOf, livePane, shaft } from './model.js';
import { redraw } from './faces.js';
import { glowing, castOf, lit } from './cast.js';

export const AREAS = ALL.galley;
export const DOORWAYS = WAYS.galley;

const BYTES = await read(new URL('./galley.glb', import.meta.url));

const PI = Math.PI;
const CUP = 0.1;                                    // a cup's height
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const bump = (a, peak, b, x) => (x < peak ? ease(a, peak, x) : 1 - ease(peak, b, x));

// The lamps that light the room, at the model's own fittings: the strips in the mess's ceiling and
// the passage's either side of its arch, the table's glass, the two plant windows, the kitchen's
// shelves, the white strip at the arch, and the strip over the landing.
const ROOM_LAMPS = [
  { at: [-0.8, 1.9, 2.4], color: '#BFD6EA', power: 3.6, reach: 6 },
  { at: [0.0, 1.45, 4.7], color: '#DCEBEC', power: 2.6, reach: 4.5 },
  { at: [2.35, 1.9, 2.8], color: '#BFD6EA', power: 4.0, reach: 6 },
  { at: [2.3, 1.75, 6.5], color: '#BFD6EA', power: 3.8, reach: 4.6 },
  { at: [-1.15, 1.54, 8.4], color: '#E6F6FA', power: 1.8, reach: 4 },
  { at: [-2.5, 1.54, 6.8], color: '#E6F6FA', power: 1.6, reach: 3.5 },
  { at: [-1.1, 1.9, 7.0], color: '#C3DAEC', power: 1.8, reach: 4.5 },
  { at: [1.0, 1.2, 5.6], color: '#E4ECF6', power: 1.4, reach: 2.6 },
  { at: [0.2, 2.1, -0.5], color: '#8FD8F2', power: 4.0, reach: 3.5 },
  { at: [-3.2, 1.0, 3.9], color: '#A8DDF0', power: 0.95, reach: 2.6 },
];
const PLANTS = [4, 5];                              // the plant windows' own light, which stays white at battle stations
const BATTLE = /^lamp(Strip|Ice|Shelf|Dot|White|Belt)/;

///////////////
// The table's glass
///////////////

// The lamps mirrored in the table: each a flat face in the model, its middle, half of it across and
// half of it up, the material whose colour it has, and whether it is round.
const MIRRORED = [
  { at: [-0.952, 2.334, 1.76], across: [0.769, 0, 0], up: [0, 0, 0.0585], lamp: 'lampStrip' },      // the ceiling's strips
  { at: [-0.718, 2.275, 2.766], across: [0.552, 0, 0], up: [0, 0, 0.08], lamp: 'lampStrip' },
  { at: [0.017, 2.27, 4.734], across: [0.401, 0, 0], up: [0, 0, 0.0475], lamp: 'lampStrip' },
  { at: [2.57, 2.268, 4.423], across: [0, 0, 0.408], up: [0.0415, 0, 0], lamp: 'lampStrip' },       // the passage's
  { at: [1.242, 1.05, 6.015], across: [0.0165, 0, 0], up: [0, 0.8265, 0], lamp: 'lampWhite' },   // the strip at the kitchen's arch
  { at: [-1.15, 1.566, 9.138], across: [0.45, 0, 0], up: [0, 0.44, 0], lamp: 'lampGarden', disc: true },   // the round plant window
  { at: [-0.216, 1.54, 9.137], across: [0.299, 0, 0], up: [0, 0.28, 0], lamp: 'lampNiche' },          // the taps' recess
];

const SHEEN = '0.6';                                // how strongly the table mirrors them

// What the table's glass mirrors, laid over its own light: along the way each point of the top sends
// the eye's line, each lamp's face it meets, softer at its edges the further off the lamp stands.
function mirrorGlass(materials) {
  const vectors = (key) => ({ value: MIRRORED.map((lamp) => new THREE.Vector3(...lamp[key])) });
  return new THREE.ShaderMaterial({
    uniforms: {
      at: vectors('at'), across: vectors('across'), up: vectors('up'),
      disc: { value: MIRRORED.map(({ disc = false }) => disc) },
      light: { value: MIRRORED.map(({ lamp }) => materials[lamp].color) },   // the lamps' own colours, so battle stations shows in it
    },
    vertexShader: `
      varying vec3 place;
      varying vec3 eye;
      varying float level;
      void main() {
        place = position;
        eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;
        level = normal.y;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      #define LAMPS ${MIRRORED.length}
      varying vec3 place;
      varying vec3 eye;
      varying float level;
      uniform vec3 at[LAMPS];
      uniform vec3 across[LAMPS];
      uniform vec3 up[LAMPS];
      uniform vec3 light[LAMPS];
      uniform bool disc[LAMPS];
      float within(float k, float soft) {
        return smoothstep(-1. - soft, -1. + soft, k) * (1. - smoothstep(1. - soft, 1. + soft, k));
      }
      void main() {
        if (level < 0.9) discard;
        vec3 way = normalize(place - eye);
        way.y = abs(way.y);
        vec3 seen = vec3(0.);
        for (int i = 0; i < LAMPS; i += 1) {
          vec3 face = normalize(cross(across[i], up[i]));
          float toward = dot(way, face);
          if (abs(toward) < 1e-4) continue;
          float far = dot(at[i] - place, face) / toward;
          if (far <= 0.) continue;
          vec3 off = place + way * far - at[i];
          float wide = dot(across[i], across[i]);
          float high = dot(up[i], up[i]);
          float haze = 0.015 + 0.04 * far;
          vec2 soft = haze / sqrt(vec2(wide, high));
          // A lamp thinner than the haze is spread over it, and is that much dimmer.
          vec2 thin = min(vec2(1.), 1. / soft);
          vec2 part = vec2(dot(off, across[i]) / wide, dot(off, up[i]) / high);
          float met = disc[i] ? within(length(part), max(soft.x, soft.y)) : within(part.x, soft.x) * within(part.y, soft.y);
          seen += light[i] * met * thin.x * thin.y;
        }
        float sheen = 0.05 + 0.95 * pow(1. - way.y, 5.);
        gl_FragColor = vec4(seen * sheen * ${SHEEN}, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  });
}

///////////////
// The display's feed
///////////////

const px = (size, weight = 600) => `${weight} ${Math.round(size)}px ${FACE}`;

// An incoming relay with no picture: the dim field, its static and its scan lines, all drawn here.
function incomingRelay(pen, left, top, width, tall, time) {
  pen.save();
  pen.translate(left, top);
  pen.scale(width, tall);
  pen.beginPath();
  pen.rect(0, 0, 1, 1);
  pen.clip();
  const fade = pen.createLinearGradient(0, 0, 0.9, 1);
  fade.addColorStop(0, '#291F1F');
  fade.addColorStop(0.49, '#413432');
  fade.addColorStop(1, '#0E2630');
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 1, 1);
  for (let i = 0; i < 115; i += 1) {
    pen.fillStyle = i % 3 ? 'rgba(12,19,24,0.22)' : 'rgba(179,176,153,0.16)';
    pen.fillRect(hash(3801 + i), hash(5601 + i), 0.005 + 0.016 * hash(4201 + i), 0.006);
  }
  pen.fillStyle = 'rgba(2,11,19,0.24)';
  for (let i = 2; i < 48; i += 2) pen.fillRect(0, (i + time * 2 % 2) / 48, 1, 0.005);
  pen.restore();
}

// The ship's news, in the relay's place.
function newsFace(pen, w, h) {
  screenFrame(pen, w, h, 'SHIPNET  ·  NEWS');
  pen.fillStyle = INK.amber;
  pen.fillRect(w * 0.82, h * 0.1, w * 0.12, h * 0.1);
  text(pen, 'LIVE', w * 0.88, h * 0.155, { font: px(h * 0.07, 700), color: INK.glass, align: 'center', base: 'middle' });
  // A picture of Jupiter beside the headlines.
  const [cx, cy, r] = [w * 0.2, h * 0.55, h * 0.26];
  pen.save();
  pen.beginPath();
  pen.arc(cx, cy, r, 0, PI * 2);
  pen.clip();
  ['#C9A27A', '#E6D2B2', '#A8774F', '#E1C9A2', '#B98A5E', '#EAD8BC', '#9C6C47'].forEach((band, i) => {
    pen.fillStyle = band;
    pen.fillRect(cx - r, cy - r + (i * 2 * r) / 7, 2 * r, (2 * r) / 7 + 1);
  });
  pen.fillStyle = '#B5523A';
  pen.beginPath();
  pen.ellipse(cx + r * 0.3, cy + r * 0.25, r * 0.2, r * 0.11, 0, 0, PI * 2);
  pen.fill();
  pen.restore();
  const lines = [
    ['0412', 'ICE HAULER CANTERBURY LOST'],
    ['0398', 'MCRN FLEET HOLDS AT JUPITER'],
    ['0371', 'CERES RAISES WATER RATION'],
    ['0355', 'TYCHO: NAUVOO ON SCHEDULE'],
    ['0340', 'PIRACY WARNING FOR THE BELT'],
  ];
  lines.forEach(([stamp, words], i) => {
    const y = h * (0.34 + i * 0.12);
    text(pen, stamp, w * 0.42, y, { font: px(h * 0.055, 600), color: INK.dim, base: 'middle', track: '1px' });
    text(pen, words, w * 0.5, y, { font: fitFont(pen, words, w * 0.45, Math.round(h * 0.06), FACE, 600, 1), color: i === 0 ? INK.caption : '#9FB8C0', base: 'middle', track: '1px' });
  });
}

const relay = (time) => (pen, w, h) => incomingRelay(pen, 0, 0, w, h, time);

///////////////
// Building
///////////////

// A cup under the nearer coffee machine's spout, the stream of coffee into it, the coffee rising in
// it and the steam off it; none of them there until one is poured. Places in the model.
const SPOUT = [-1.813, 1.13, 8.538];
const TRAY = 0.992;
function buildCup(root) {
  const enamel = std('#D9DEE0', { rough: 0.45, side: THREE.DoubleSide, flat: false });
  const brown = std('#3B2416', { rough: 0.3 });
  const [x, y, z] = SPOUT;
  const cup = new THREE.Group();
  cup.position.set(x, TRAY, z);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.03, CUP, 28, 1, true), enamel);
  body.position.y = CUP / 2;
  const base = new THREE.Mesh(new THREE.CircleGeometry(0.03, 28), enamel);
  base.rotation.x = -PI / 2;
  base.position.y = 0.004;
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.033, 28), brown);
  surface.rotation.x = -PI / 2;
  cup.add(body, base, surface);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 10, 1, true), brown);
  stream.position.set(x, y, z);
  const wisp = canvasTex(32, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const steamMat = basic('#C9D3DA', { opacity: 0, additive: true, side: THREE.DoubleSide, fog: false });
  steamMat.map = wisp;
  const steam = new THREE.Group();
  for (const turn of [0, PI / 2]) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.16), steamMat);
    plane.rotation.y = turn;
    plane.position.y = 0.08;
    steam.add(plane);
  }
  steam.position.set(x, TRAY + CUP, z);
  for (const part of [cup, surface, stream, steam]) part.visible = false;
  root.add(cup, stream, steam);
  return { cup, surface, stream, steam, steamMat };
}

// The thickness of the wall at the cargo door, from the galley's side of it to the cargo access's frame.
function sill(root) {
  const { at: [, z], half } = GALLEY.cargoDoor;
  const [x0, x1, x2, high] = [3.5, 3.77, 3.9, 2.2];    // from inside the shut leaf; the walls and head end at the frame, the floor at the plate past it
  const [a, b] = [z - half + 0.012, z + half - 0.012]; // over the model's own jamb, two of whose faces lie in one plane
  const lining = bin();
  quad(lining, [[x0, 0, a], [x2, 0, a], [x2, 0, b], [x0, 0, b]], [0, 1, 0]);
  quad(lining, [[x0, high, a], [x1, high, a], [x1, high, b], [x0, high, b]], [0, -1, 0]);
  for (const [side, way] of [[a, 1], [b, -1]]) quad(lining, [[x0, 0, side], [x1, 0, side], [x1, high, side], [x0, high, side]], [0, 0, way]);
  mesh(root, lining, std('#27313A', { rough: 0.72, metal: 0.05 }), 'roci-cargo-sill');
}

export function build({ zones, parts }) {
  const zone = zones.galley;
  const model = deckModel(zone, BYTES, { at: GALLEY.at, mirror: 1.8, gain: { lampStrip: 1.25, lampTable: 0.8, lampApron: 1.25, lampBelt: 1.3, lampRack: 0.45, lampNiche: 0.8, lampShelf: 0.85, lampHerb: 0.78, lampWash: 0.9 }, falloff: /^lamp(Table|Wash|Apron)$/, emits: /^lamp(Table|Rim|Apron|Frost)$/ });
  const { root, nodes, materials } = model;
  materials.lampTable.color.multiply(new THREE.Color().setRGB(0.85, 1, 1.1));   // the table's light is cold in the stills
  const own = {
    model, now: 0, burnAt: null, relayAt: 0, news: false,
    lights: roomLamps(zone, GALLEY.at, ROOM_LAMPS),
    glows: glowing(materials, BATTLE),
    coffee: { ...buildCup(root), glass: materials.screenCoffee1, rest: materials.screenCoffee1.color.clone() },
  };
  parts.spine.lights.galley = own.lights;           // spine.js's idle gives them the ship's cast with every other deck's
  hitBox(zone, 'roci-coffee', 0.5, 0.42, 0.5, ...inGalley([-1.8, 1.13, 8.48]));

  const feed = glassOf(nodes.screen_wall, 'screenFeed');
  own.feed = livePane(root, feed, relay(0), { off: 0.002, ppm: 560 });
  hitBox(zone, 'roci-galley-comms', 0.12, 0.62, 1.36, ...inGalley([-3.46, 1.753, 3.9]));

  const [x, , z] = GALLEY.seat.eye;
  own.seat = hitBox(zone, 'roci-table', 0.5, 0.9, 0.6, x, inGalley([0, 0.5, 0])[1], z);

  const top = nodes.galley.children.find(({ material }) => material === materials.lampTable);
  const mirror = new THREE.Mesh(top.geometry, mirrorGlass(materials));
  mirror.name = 'roci-table-mirror';
  root.add(mirror);

  // The landing's ladder in its well, up and down, and its lift; and the door to the dorsal cargo access.
  const { well, liftDoor, cargoDoor } = GALLEY;
  shaft(root, well, -0.28, -1.3);
  shaft(root, well, 2.83, 3.3);
  hitBox(root, 'roci-ladder-up-galley', 0.66, 1.1, 0.16, well.at[0], 1.85, -2.34);
  hitBox(root, 'roci-ladder-down-galley', 0.66, 1.1, 0.16, well.at[0], 0.7, -2.34);
  hitBox(root, 'roci-lift-galley', liftDoor.half * 2, 2.1, 0.16, liftDoor.at[0], 1.08, liftDoor.at[1]);
  parts.spine.lifts.galley = [Object.assign(nodes.lift_door, { userData: { rest: 0, side: 1, travel: liftDoor.half * 2 } })];
  hitBox(root, 'roci-galley-cargo', 0.16, 2.1, cargoDoor.half * 2, cargoDoor.at[0], 1.08, cargoDoor.at[1]);
  own.cargo = nodes.cargo_door;
  sill(root);
  slideCargo(own, 0);
  return own;
}

///////////////
// Controls and every frame
///////////////

// The coffee machine pouring a cup, at p of the pour: the cup drops onto the tray, the stream runs
// and the cup fills, and the steam rises off it and fades. That machine's display is amber while
// it brews and green for a while when it is done; the other's stays as it is.
function pour(p, own) {
  const c = own?.coffee;
  if (!c) return;
  const [x, spout, z] = SPOUT;
  const fill = ease(0.22, 0.75, p);
  c.cup.visible = true;
  c.cup.position.y = TRAY + 0.1 * (1 - ease(0, 0.12, p));
  const level = 0.012 + fill * (CUP - 0.025);
  c.surface.visible = fill > 0.01;
  c.surface.position.y = level;
  const surfaceY = TRAY + level;
  const bottom = p < 0.26 ? spout - (spout - surfaceY) * ease(0.2, 0.26, p) : surfaceY;
  const top = p < 0.72 ? spout : spout - (spout - surfaceY) * ease(0.72, 0.77, p);
  const long = top - bottom;
  c.stream.visible = p > 0.2 && long > 0.003;
  c.stream.scale.y = Math.max(long, 0.001);
  c.stream.position.set(x, (top + bottom) / 2, z);
  const rise = ease(0.6, 1, p);
  c.steam.visible = p > 0.6 && p < 1;
  c.steam.position.y = TRAY + CUP + 0.02 + rise * 0.12;
  c.steam.scale.setScalar(0.7 + rise * 0.6);
  c.steamMat.opacity = 0.45 * bump(0.6, 0.72, 1, p);
  c.glass.color.set(p < 0.78 ? LAMPS.amber : LAMPS.green);
  c.doneAt = p >= 1 ? own.now : null;
}

// The cargo door at `open` of its way: back out of its frame, then along behind the wall's panels, and
// with it the face it has in the cargo access (`cargoBack`, service.js), drawn into that room's wall.
function slideCargo({ cargo, cargoBack }, open) {
  const { cargoDoor } = GALLEY;
  const [back, along] = [ease(0, 0.2, open), cargoDoor.half * 2 * open];
  cargo.position.set(0.06 * back, 0, along);
  cargoBack?.position.set(-along, 0, -0.07 * back);
  cargoDoor.ajar = open;
}
// The way through it, at p, from either room: open before the owner comes to it, and shut behind them.
export const throughCargo = (p, own) => own?.cargo && slideCargo(own, Math.min(1, p / 0.3, (1 - p) / 0.15));

// The engine lights a room from ten lamps, the owner's zone's own first, which are all the galley's until
// they are through the door: so on the way in the two furthest from it stand in for the cargo access's
// (`cargoLamps`, service.js), `k` of their power, and are the galley's again once that room has its own.
const LENT = [8, 9];
function lend(own, k) {
  own.lent ??= LENT.map((i) => {
    const light = own.lights[i];
    return { light, at: light.position.clone(), distance: light.distance, decay: light.decay, userData: light.userData };
  });
  own.lent.forEach(({ light, at, distance, decay, userData }, i) => {
    const lamp = own.cargoLamps[i];
    if (k > 0) lamp.getWorldPosition(light.position);
    else light.position.copy(at);
    Object.assign(light, k > 0 ? { distance: lamp.distance, decay: lamp.decay, userData: { rest: lamp.color, power: lamp.intensity * k } } : { distance, decay, userData });
  });
}

export const controls = [
  {
    id: 'galley-coffee',
    part: 'roci-coffee',
    kind: 'button',
    label: 'Coffee machine: pour a cup',
    seconds: 3.5,
    move: pour,
  },
  {
    id: 'galley-comms',
    part: 'roci-galley-comms',
    kind: 'screen',
    label: 'Communications: switch between live feed and ShipNet',
    move: (p, own, state) => {
      if (p < 1 || !own?.feed) return;
      own.news = !!state.on;
      redraw(own.feed, own.news ? newsFace : relay(own.now));
    },
  },
  {
    id: 'galley-table',
    part: 'roci-table',
    kind: 'seat',
    act: 'sit',
    label: 'Galley table: sit down',
    seat: { eye: GALLEY.seat.eye, look: GALLEY.seat.look, stand: GALLEY.seat.stand },
  },
  {
    id: 'galley-cargo',
    part: 'roci-galley-cargo',
    kind: 'door',
    act: 'go',
    label: 'Dorsal cargo access: go through',
    seconds: GALLEY.toCargo.seconds,
    to: GALLEY.toCargo,
    move: (p, own) => {
      if (!own?.cargo) return;
      throughCargo(p, own);
      lend(own, p < 1 ? Math.min(1, p / 0.3) : 0);
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.feed) return;
  own.now = t;
  if (drive.zone === 'galley' && !own.news && t >= own.relayAt) {
    redraw(own.feed, relay(t));
    own.relayAt = t + 0.28;
  }
  const c = own.coffee;
  if (c.doneAt != null && t - c.doneAt > 20) {
    c.doneAt = null;
    c.glass.color.copy(c.rest);
  }
  own.seat.visible = !(drive.seated && drive.zone === 'galley');
  lit(own, castOf(t, own, drive), (i) => PLANTS.includes(i));
}
