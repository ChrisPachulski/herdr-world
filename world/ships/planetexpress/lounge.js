// The blue room (38, 40, 54), the ship's lounge: modelled in Blender over its stills
// (blender/blueroom.py, blueroom.glb) and put into the ship here. The panelled blue walls, the game
// table between its two benches, the monitor on its console at the far end.
//
// What this file adds to the model: the board game, which can be dealt, played to its last lap and
// packed away, its board alight on the table and on the monitor and the model's own pieces hopping
// round it; the bench to sit on; and the doors from the hall.
//
// What this file gives, as every part of the inside does (stock.js, rooms): AREAS and DOORWAYS (plan.js
// OWN), build, the two controls, and idle.
import { THREE, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { roomModel, read, hitBox, turnAbout } from './model.js';
import { door, slide } from './doors.js';
import { hash } from './kit.js';
import { OWN, PLACES, COUCH } from './plan.js';

export const { areas: AREAS, doorways: DOORWAYS } = OWN.lounge;

const BYTES = await read(new URL('./blueroom.glb', import.meta.url));
const REDRAW = 0.1;                                 // seconds between two pictures of the board in play
const CHANNELS = ['off', 'THE RACE IS ON', 'THE LAST LAP'];
const BOARD = { at: [0.067, 0.7705, 4.575], wide: 1.058, deep: 2.71 };   // the board on the table, in the model
const LIFT = 0.0135;                                // the lit board over the model's own, and what stands on it with it
const SCREEN = { at: [0.076, 2.33, 8.722], wide: 1.42, high: 1.15 };  // the monitor's glass
// The model's pieces: the box each lies in and its paint there, the middle of its foot, and the square
// it is set out on.
const PIECES = {
  piece_blue: { box: [[-0.18, -0.06], [0.75, 0.91], [5.39, 5.51]], of: ['pieceBlue'], foot: [-0.119, 0.756, 5.45], home: 4 },
  piece_red: { box: [[0.105, 0.225], [0.75, 0.92], [3.465, 3.585]], of: ['pieceRed'], foot: [0.164, 0.756, 3.524], home: 37 },
  piece_orange: { box: [[-0.455, -0.285], [0.75, 0.845], [5.435, 5.6]], of: ['pieceOrange'], foot: [-0.37, 0.755, 5.524], home: 0 },
};
// The string of beads by the board, which jumps and spins as a turn is taken.
const BEADS = { box: [[0.435, 0.565], [0.77, 0.795], [5.175, 5.33]], of: ['pieceRed', 'white'], at: [0.499, 0.777, 5.253] };

const smooth = (p) => p * p * (3 - 2 * p);

// The board's path, the model's own: squares snaking from the star at one corner to the last at the
// other, in board units (0 to 1 across, 0 to 1 deep).
const STEPS = 40;
const TRACK = new THREE.CatmullRomCurve3([
  [0.224, 0.796], [0.276, 0.689], [0.376, 0.688], [0.44, 0.793], [0.499, 0.859], [0.568, 0.89], [0.637, 0.895], [0.708, 0.875], [0.775, 0.809], [0.81, 0.74],
  [0.794, 0.66], [0.733, 0.63], [0.658, 0.608], [0.593, 0.608], [0.541, 0.6], [0.537, 0.545], [0.585, 0.485], [0.669, 0.458], [0.762, 0.482], [0.826, 0.507],
  [0.849, 0.455], [0.816, 0.374], [0.705, 0.347], [0.59, 0.377], [0.491, 0.425], [0.409, 0.479], [0.343, 0.514], [0.251, 0.532], [0.191, 0.465], [0.168, 0.384],
  [0.184, 0.257], [0.237, 0.184], [0.356, 0.15], [0.478, 0.18], [0.567, 0.22], [0.655, 0.229], [0.716, 0.208], [0.752, 0.143], [0.779, 0.07], [0.682, 0.06],
].map(([u, v]) => new THREE.Vector3(u, 0, v)));
const PATH = TRACK.getSpacedPoints(STEPS - 1).map(({ x, z }) => [x, z]);
const HUES = ['#E8443A', '#F2A03A', '#F2E04A', '#4AC46A', '#3A8EE8', '#9A5AD8'];

// The board at t: green, framed, the rainbow path of squares with a star at the start and a
// chequered finish. In play a light runs along the path; on the last lap it flashes gold.
function boardFace(pen, w, h, t, mode) {
  pen.fillStyle = '#2C6A2A';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = mode ? '#7AE04A' : '#5FCB3A';
  pen.fillRect(w * 0.03, h * 0.04, w * 0.94, h * 0.92);
  const run = (t * 9) % STEPS;
  const flash = mode === 2 ? 0.5 + 0.5 * Math.sin(t * 9) : 0;
  PATH.forEach(([u, v], k) => {
    const near = mode === 1 ? Math.max(0, 1 - Math.abs(k - run) / 3) : 0;
    const [ax, az] = PATH[Math.max(0, k - 1)];
    const [bx, bz] = PATH[Math.min(STEPS - 1, k + 1)];
    const angle = Math.atan2((bz - az) * h, (bx - ax) * w);
    const along = Math.hypot((bx - ax) * w, (bz - az) * h) * (k > 0 && k < STEPS - 1 ? 0.46 : 0.92);   // from one to the next
    const across = w * 0.104;
    pen.save();
    pen.translate(u * w, v * h);
    pen.rotate(angle);
    pen.fillStyle = mode === 2 && flash > 0.5 ? '#FFD84A' : HUES[k % HUES.length];
    pen.fillRect(-along / 2, -across / 2, along, across);
    pen.strokeStyle = '#1E3A1C';
    pen.lineWidth = 1.8;
    pen.strokeRect(-along / 2, -across / 2, along, across);
    if (near > 0) {
      pen.fillStyle = `rgba(255, 255, 240, ${0.85 * near})`;
      pen.fillRect(-along / 2, -across / 2, along, across);
    }
    pen.restore();
  });
  // the start's star
  const [su, sv] = PATH[0];
  pen.fillStyle = '#FFF2A0';
  pen.beginPath();
  for (let k = 0; k < 10; k += 1) {
    const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
    const r = (k % 2 ? 0.018 : 0.042) * w;
    pen.lineTo(w * su + Math.cos(a) * r, h * (sv - 0.13) + Math.sin(a) * r);
  }
  pen.fill();
  // the finish's chequers
  const [fu, fv] = PATH[STEPS - 1];
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3; j += 1) {
    pen.fillStyle = (i + j) % 2 ? '#111111' : '#F4F4F4';
    pen.fillRect(w * (fu - 0.05) + i * w * 0.025, h * (fv + 0.08) + j * w * 0.025, w * 0.025, w * 0.025);
  }
}

// Draw the board as the game stands at t, on the table and on the monitor.
function tune(game, t) {
  boardFace(game.pen, game.w, game.h, t, game.channel);
  game.texture.needsUpdate = true;
  game.board.visible = game.channel > 0;
  game.monitor.material = game.channel ? game.material : game.standby;
  game.monitor.visible = game.channel > 0;          // else the model's own blue glass shows
  game.drawn = t;
  game.draws += 1;
}

// Where on the board a square is, in the model.
const square = (k) => {
  const [u, v] = PATH[((k % STEPS) + STEPS) % STEPS];
  return [BOARD.at[0] + (u - 0.5) * BOARD.wide, BOARD.at[2] + (v - 0.5) * BOARD.deep];
};

///////////////
// Building
///////////////

function boardGame({ root, nodes, lamps }) {
  const [w, h] = [400, 1024];                       // the board's own shape
  const texture = canvasTex(w, h, (pen, cw, ch) => boardFace(pen, cw, ch, 0, 0));
  const material = basic('#FFFFFF', { fog: false });
  material.map = texture;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(BOARD.wide, BOARD.deep).rotateX(-Math.PI / 2), material);
  board.name = 'lounge-game-board';
  board.position.set(...BOARD.at);
  board.visible = false;
  root.add(board);
  const standby = basic('#FFFFFF', { fog: false });
  standby.color.copy(lamps.screenMonitor.color);
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.wide, SCREEN.high).rotateY(Math.PI), standby);
  monitor.name = 'pe-game-monitor';
  monitor.position.set(...SCREEN.at);
  root.add(monitor);
  hitBox(root, 'lounge-game', [BOARD.wide, 0.24, BOARD.deep], [BOARD.at[0], 0.83, BOARD.at[2]]);
  const game = {
    board, monitor, standby, material, texture, pen: texture.image.getContext('2d'), w, h,
    halo: glow(root, '#C8F8A0', 1.9, BOARD.at[0], 0.95, BOARD.at[2], 0),
    pieces: Object.entries(PIECES).map(([name, piece]) => ({ ...piece, node: nodes[name] })),
    beads: nodes.beads, channel: 0, drawn: -1, draws: 0, shown: false,
  };
  for (const face of [board, monitor]) face.onBeforeRender = () => { game.shown = true; };
  return game;
}

export function build({ scene, zones }) {
  const model = roomModel(zones.lounge, BYTES, {
    place: PLACES.blueroom,
    name: 'blueroom',
    apart: ['screenMonitor'],
    shaded: ['screenMonitor'],                      // the blue glass darkens to its edges
    loose: { ...PIECES, beads: BEADS },
    without: ['passage_view'],                      // what the still shows through its doorway: the hall itself is there
  });
  const { root, nodes } = model;
  hitBox(root, 'lounge-couch', [0.52, 0.85, 2.2], [-0.963, 0.43, 4.71]);
  // The leaves stand apart from the room, to be drawn from the hall while the room behind them is not.
  const leaves = new THREE.Group();
  leaves.name = 'pe-lounge-door';
  leaves.position.copy(root.position);
  leaves.rotation.copy(root.rotation);
  leaves.add(nodes.door_left, nodes.door_right);
  scene.add(leaves);
  const tv = boardGame(model);
  tune(tv, 0);
  return { model, tv, doors: [door('lounge', [{ node: nodes.door_left, run: [-0.68, 0] }, { node: nodes.door_right, run: [0.68, 0] }])], last: null };
}

///////////////
// Controls
///////////////

export const controls = [
  {
    id: 'lounge-tv',
    part: 'lounge-game',
    kind: 'button',
    label: 'Board game: deal a game',
    tip: (own) => {
      const on = own?.tv?.channel ?? 0;
      return on === 0 ? 'Board game: deal a game' : on === 1 ? `Board game: ${CHANNELS[1].toLowerCase()}. Play the last lap` : `Board game: ${CHANNELS[2].toLowerCase()}. Pack it away`;
    },
    seconds: 0.5,
    // A click steps the game on: dealt, the last lap, packed away; the beads jump with it.
    move: (p, own, state) => {
      const game = own?.tv;
      if (!game) return;
      const channel = (state?.count ?? 0) % CHANNELS.length;
      if (channel !== game.channel) {
        game.channel = channel;
        tune(game, Math.max(0, game.drawn));
        if (!channel) for (const { node } of game.pieces) node.position.set(0, 0, 0);
      }
      turnAbout(game.beads, BEADS.at, 'y', ((state?.count ?? 0) - 1 + smooth(p)) * Math.PI);
      game.beads.position.y += 0.1 * Math.sin(Math.PI * p);
    },
  },
  { id: 'lounge-couch', part: 'lounge-couch', kind: 'seat', act: 'sit', label: 'Bench: sit at the game', seat: COUCH },
];

///////////////
// Every frame
///////////////

const GREEN = new THREE.Color('#C8F8A0');
const GOLD = new THREE.Color('#FFD84A');

// The game's glow over the table while it is on: the board's green-white, flickering with the light
// running along the path; gold, pulsing, on the last lap.
function shine({ channel, halo }, t) {
  halo.visible = channel > 0;
  if (!channel) {
    halo.material.opacity = 0;
    return;
  }
  halo.material.color.copy(channel === 1 ? GREEN : GOLD);
  halo.material.opacity = 0.22 * (channel === 1 ? 0.85 + 0.15 * hash(Math.floor(t * 9)) : 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 9)));
}

// The pieces in play: each hops a square at a time round the path at its own pace; on the last lap
// they gather at the finish and jump on the spot.
function play({ channel, pieces }, t) {
  if (!channel) return;
  pieces.forEach(({ node, foot, home }, i) => {
    if (channel === 2) {
      const [x, z] = square(STEPS - 2 + (i % 2));
      node.position.set(x + (i - 1) * 0.12 - foot[0], LIFT + 0.03 * Math.abs(Math.sin(t * 6 + i)), z - foot[2]);
      return;
    }
    const go = t * (1.1 + 0.35 * i) + i * 0.37;
    const step = Math.floor(go);
    const f = Math.min(1, (go - step) * 2.5);
    const [ax, az] = square(home + step);
    const [bx, bz] = square(home + step + 1);
    const e = smooth(f);
    node.position.set(ax + (bx - ax) * e - foot[0], LIFT + 0.05 * Math.sin(Math.PI * f), az + (bz - az) * e - foot[2]);
  });
}

export function idle(t, own, drive = {}) {
  if (!own?.tv) return;
  const dt = own.last === null ? 0 : Math.min(0.1, Math.max(0, t - own.last));
  own.last = t;
  slide(own.doors, drive.feet, dt);
  // The board is drawn only while a game is on and it was seen in the last picture, ten times a
  // second at most.
  const game = own.tv;
  if (game.channel && game.shown && t - game.drawn >= REDRAW) tune(game, t);
  game.shown = false;
  shine(game, t);
  play(game, t);
}
