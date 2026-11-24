// The transporter room, and the beam that carries the owner between the pad on the hangar deck
// and the pad here. The room is the one the series shows (Star Trek, 1966-69): a platform two steps
// up in a faceted bay at the aft end, its back and two canted flanks the warm, backlit panels
// behind the landing party, six lit pads in a ring on it under a lit ceiling grid of six
// emitters; the console stands before the platform, its operator facing it, with three sliding
// levers that go up as the beam is energised and come back down after; grilles in the walls
// either side of the bay, which are washed in pools of coloured light; and a pair of red doors in
// the inboard wall that slide apart onto the deck 6 corridor, a red alert lamp over them. Across
// the room from the platform: the status board, one lit row for each session of the space; the
// operator's red chair before a viewer of the sessions; and an equipment locker by the doors, a
// phaser and a tricorder in it. A communicator lies on the console. The owner arrives on the
// front pad of the ring, facing the console. The ship is flown from the bridge (bridge.js).
//
// The console works as the series' did: each of its three sliders is pushed up by hand, and the
// third energises. With nobody on the pad it holds the beam ready for a few seconds, the pads and
// emitters lit, for the owner to step onto the pad.
//
// The beam (interior.beam, contract.md "Beaming in"): frame(p, state) is called every frame of a
// beam, p from 0 to 1. Before p = cut the owner stands on the pad they are leaving; at cut they are
// moved to the other. As the series shows it, a column of fine golden sparkle in the shape of the
// person comes up over them, streaming slowly upward with a band of brightness climbing through it,
// while the pads and the ceiling grid brighten and the levers go up; the view dissolves into the
// gold for a moment; on the other pad the sparkle stands in their shape, the place forms round
// them through it, and the sparkle thins away. It returns { fade, tint }: how far the view is
// washed out toward `tint`, a CSS colour, 0 to 1.
import { THREE, std, basic, box, sign, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { shimmer, hash, LIGHTS } from './hull.js';
import { LAYOUT, PADS } from './plan.js';
import { STATE, WORD, FACE, EMPTY, ranked, sessionKey, alarm, alertPanel, flash, found, findable, hitBox } from './kit.js';

const T = LAYOUT.transporter;
const [X, Y, Z] = T.at;
const [HX, HZ] = T.half;
const PAD = PADS.room;
const RISE = PAD.at[1] - Y;                                           // the platform's top above the floor
const STEP = RISE / 2;                                                // the tread halfway up to it
const HIGH = 3.0;                                                     // the room's ceiling above the floor
const NOOK = 2.1;                                                     // half the bay's width at its mouth
const NOOK_HIGH = 2.75;                                               // the bay's ceiling, lower than the room's
const FRONT = PAD.at[2] + 0.75;                                       // z of the platform's front edge, the bay's mouth
const DISC = 0.42;                                                    // a pad's radius
const RING = 0.98;                                                    // from the middle of the ring of pads to each pad's
const HUB = PAD.at[2] - RING;                                         // z of the middle of the ring: the front pad is the room's pad
const BACK = HUB - RING - DISC - 0.35;                                // z of the bay's back facet
const SIDES = FRONT - 0.9;                                            // where the bay's flanks start to cant in
const BACKW = 1.15;                                                   // half the back facet's width
const DESK = [X, Z + 0.75];                                           // the console's middle, within reach from the pad
const DOOR = { z: T.door, wide: 1.5, high: 2.3 };                     // the doors in the inboard wall (+x), and their opening
const POCKET = 0.45;                                                  // the wall's thickness round the doors, which they slide into: out to the corridor's wall
const EYE = 1.7;                                                      // the owner's eye above the floor
const GOLD = '#FFD98A';                                               // the sparkle's colour
const CHAIR = [X - 2.3, Z + 3.3];                                     // the operator's red chair, facing its viewer on the forward wall
const LOCKER = { x: X + HX - 0.62, w: 0.84, deep: 0.42, tall: 2.0 };  // the equipment locker in the corner by the doors
const ARMED = 8;                                                      // seconds the console holds the beam ready for someone to step on
const CIRCUITS = Z + 0.5;                                             // z of the pad circuits panel on the outboard wall, between its grilles
const CASES = [X - HX + 0.42, Z + HZ - 0.4];                          // the landing party's cases, stacked in the corner behind the chair

// The six pads, a ring round the platform's middle: the first is the front one, the room's pad.
const SIX = [0, 1, 2, 3, 4, 5].map((k) => [X + RING * Math.sin((k * Math.PI) / 3), HUB + RING * Math.cos((k * Math.PI) / 3)]);

// The corridor's area on deck 6 (turbolift.js): naming it here opens the doors onto it and joins
// the room to it. While it is null the doors stay shut and lead nowhere.
const CORRIDOR = 'deck6';

const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v) => Math.min(1, Math.max(0, v));
const ramp = (p, a, b) => smooth(clamp((p - a) / (b - a)));
const bump = (p) => Math.sin(Math.PI * clamp(p));

// The doors, as a doorway of the plan: the middle of their sill, how wide and tall, and the way
// from the corridor into the room.
export const DOORWAY = { at: [X + HX, Y, DOOR.z], span: [DOOR.wide, DOOR.high], facing: -Math.PI / 2 };

const z1 = Z + HZ;                                  // the forward wall

export const AREAS = [
  {
    id: 'transporter',
    name: 'Transporter room',
    zone: 'transporter',
    origin: T.at,
    budget: 15000,
    lights: 3,
    spawn: { at: [PAD.at[0], PAD.at[1], PAD.at[2]], facing: PAD.facing },
    shapes: [
      // The floor of the room, clear of the walls, from the tread at the foot of the platform.
      { kind: 'rect', at: [X, (FRONT + z1) / 2], half: [HX - 0.35, (z1 - FRONT) / 2 - 0.3], y: Y },
      // The tread, one step up, across the mouth of the bay.
      { kind: 'rect', at: [X, FRONT + 0.15], half: [NOOK - 0.3, 0.15], y: Y + STEP },
      // The platform, a second step up, back to the bay's facets.
      { kind: 'poly', points: [[X - NOOK + 0.3, FRONT], [X + NOOK - 0.3, FRONT], [X + NOOK - 0.3, SIDES], [X + BACKW - 0.2, BACK + 0.3], [X - BACKW + 0.2, BACK + 0.3], [X - NOOK + 0.3, SIDES]], y: Y + RISE },
      // Through the doors, onto the corridor's floor, once there is one.
      ...(CORRIDOR ? [{ kind: 'rect', at: [X + HX, DOOR.z], half: [0.7, DOOR.wide / 2 - 0.25], y: Y }] : []),
    ],
    blocks: [
      { at: DESK, half: [0.85, 0.5] },                                                               // the console
      { at: [CHAIR[0], CHAIR[1] - 0.26], half: [0.32, 0.08] },                                       // the operator's chair's back
      { at: [LOCKER.x, z1 - LOCKER.deep / 2], half: [LOCKER.w / 2 + 0.1, LOCKER.deep / 2 + 0.15] },  // the locker
      { at: CASES, half: [0.42, 0.4] },                                                              // the cases
    ],
    anchors: {
      pad: { at: PAD.at, facing: PAD.facing },
      console: { at: [DESK[0], Y, DESK[1] + 0.8], facing: 0 },
      doors: { at: [X + HX - 0.8, Y, DOOR.z], facing: -Math.PI / 2 },
      chair: { at: [CHAIR[0] + 0.7, Y, CHAIR[1]], facing: Math.PI },
    },
  },
];
export const DOORWAYS = CORRIDOR ? [{ id: 'transporter-doors', between: [CORRIDOR, 'transporter'], ...DOORWAY }] : [];

///////////////
// Building
///////////////

// Static parts that share a material are gathered and drawn as one mesh, so the room costs a few
// draw calls, not hundreds. add() takes a geometry and where it goes in the zone, and how turned.
function heap() {
  const lots = new Map();
  const at = new THREE.Matrix4();
  const turn = new THREE.Euler();
  return {
    add(material, geometry, x, y, z, rx = 0, ry = 0, rz = 0) {
      at.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(turn.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
      const flat = geometry.index ? geometry.toNonIndexed() : geometry;
      flat.applyMatrix4(at);
      if (!lots.has(material)) lots.set(material, []);
      lots.get(material).push(flat);
    },
    box(material, w, h, d, x, y, z, rx, ry, rz) {
      this.add(material, new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    },
    into(zone) {
      for (const [material, parts] of lots) {
        const total = parts.reduce((sum, g) => sum + g.attributes.position.count, 0);
        const merged = new THREE.BufferGeometry();
        for (const name of ['position', 'normal', 'uv']) {
          const size = name === 'uv' ? 2 : 3;
          const data = new Float32Array(total * size);
          let offset = 0;
          for (const g of parts) {
            data.set(g.attributes[name].array, offset);
            offset += g.attributes[name].count * size;
          }
          merged.setAttribute(name, new THREE.BufferAttribute(data, size));
        }
        merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, material);
        mesh.matrixAutoUpdate = false;
        zone.add(mesh);
      }
    },
  };
}

// A pad's face, and the ceiling emitter over it: a lit disc of facets round a bright middle, as
// the series' pads are, lit from under the glass.
function padFace(pen, w, h) {
  const c = w / 2;
  const glowing = pen.createRadialGradient(c, c, 0, c, c, c);
  glowing.addColorStop(0, '#FFFFFF');
  glowing.addColorStop(0.35, '#FFF4D8');
  glowing.addColorStop(0.8, '#E9D9B0');
  glowing.addColorStop(1, '#B9A57A');
  pen.fillStyle = glowing;
  pen.beginPath();
  pen.arc(c, c, c - 1, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = 'rgba(120, 100, 70, 0.55)';
  pen.lineWidth = w * 0.012;
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    pen.beginPath();
    pen.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22);
    pen.lineTo(c + Math.cos(a) * c * 0.96, c + Math.sin(a) * c * 0.96);
    pen.stroke();
  }
  for (const r of [0.22, 0.6]) {
    pen.beginPath();
    pen.arc(c, c, c * r, 0, Math.PI * 2);
    pen.stroke();
  }
}

// The bay's backlit wall: tall narrow panels of rippled glass lit from behind in golds and
// rose, a thin bronze seam between each, a bright line down each where the light catches it, and
// a scatter of glints in the glass.
function alcoveWall(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#3A2614';
    pen.fillRect(0, 0, w, h);
    const ribs = Math.round(w / 16);
    const rib = w / ribs;
    for (let i = 0; i < ribs; i += 1) {
      const x = i * rib;
      // Each panel a shade of its own between gold and rose, brightest at the middle of its height.
      const hue = hash(seed + i * 2.7);
      const tone = hue < 0.6 ? [236, 178, 92] : hue < 0.85 ? [226, 150, 104] : [214, 124, 118];
      const lit = pen.createLinearGradient(0, 0, 0, h);
      lit.addColorStop(0, `rgb(${tone.map((c) => Math.round(c * 0.55)).join(', ')})`);
      lit.addColorStop(0.5, `rgb(${tone.join(', ')})`);
      lit.addColorStop(1, `rgb(${tone.map((c) => Math.round(c * 0.5)).join(', ')})`);
      pen.fillStyle = lit;
      pen.fillRect(x + 1, 0, rib - 2, h);
      pen.fillStyle = 'rgba(255, 226, 160, 0.45)';
      pen.fillRect(x + rib * 0.32, 0, 2, h);
      for (let j = 0; j < 16; j += 1) {
        const gx = x + 3 + hash(seed + j * 3 + i * 5) * (rib - 6);
        const gy = hash(seed + i * 31 + j * 7) * h;
        const r = 1 + hash(seed + i * 17 + j) * 1.6;
        pen.fillStyle = hash(seed + i + j * 13) < 0.2 ? 'rgba(255, 140, 90, 0.5)' : 'rgba(255, 238, 190, 0.55)';
        pen.beginPath();
        pen.moveTo(gx, gy - r * 2);
        pen.lineTo(gx + r, gy);
        pen.lineTo(gx, gy + r * 2);
        pen.lineTo(gx - r, gy);
        pen.fill();
      }
    }
  };
}

// The bay's ceiling, seen from below: a grid of square cells with the six emitters lit in it,
// one over each pad. `w` across x, `h` along z, the bay's mouth at the top of the canvas.
function ceilingGrid(pen, w, h) {
  pen.fillStyle = '#2C2E33';
  pen.fillRect(0, 0, w, h);
  const ppm = w / (NOOK * 2);
  const cell = 0.3 * ppm;
  pen.strokeStyle = '#6F7682';
  pen.lineWidth = 2;
  for (let x = cell / 2; x < w; x += cell) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = cell / 2; y < h; y += cell) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  for (const [px, pz] of SIX) {
    const cx = (px - X + NOOK) * ppm;
    const cy = (FRONT - pz) * ppm;
    const r = DISC * ppm;
    pen.fillStyle = '#16171A';
    pen.beginPath();
    pen.arc(cx, cy, r * 1.08, 0, Math.PI * 2);
    pen.fill();
    pen.save();
    pen.translate(cx - r, cy - r);
    padFace(pen, r * 2, r * 2);
    pen.restore();
  }
}

// A wall grille: a dark recess of close horizontal slats in a pale frame.
function grille(pen, w, h) {
  pen.fillStyle = '#8D95A0';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#1E2126';
  pen.fillRect(w * 0.08, h * 0.04, w * 0.84, h * 0.92);
  for (let y = h * 0.06; y < h * 0.95; y += h * 0.035) {
    pen.fillStyle = '#4C525B';
    pen.fillRect(w * 0.08, y, w * 0.84, h * 0.012);
  }
}

// The room's walls: the set's pale grey bulkheads, a little darker toward the floor.
function bulkhead(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, '#B1B5BB');
  fall.addColorStop(1, '#989DA5');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
}

// The walls either side of the bay and round the doors, where the set was lit with gels: the same
// grey with one soft pool of coloured light on it, low and faint. `tint` is the pool's colour.
function wash(tint) {
  return (pen, w, h) => {
    bulkhead(pen, w, h);
    const glowing = pen.createRadialGradient(w * 0.5, h * 0.2, 0, w * 0.5, h * 0.2, h * 0.95);
    glowing.addColorStop(0, tint);
    glowing.addColorStop(1, 'rgba(0, 0, 0, 0)');
    pen.fillStyle = glowing;
    pen.fillRect(0, 0, w, h);
  };
}

// The console's top, seen from above with the operator at the bottom: rows of square lit keys
// either side, the three slots for the sliders in the middle, and a strip of readouts.
function consoleTop(pen, w, h) {
  pen.fillStyle = '#17181B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2B2E33';
  pen.fillRect(w * 0.03, h * 0.06, w * 0.94, h * 0.88);
  for (const side of [0, 1]) {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 4; col += 1) {
        const i = side * 12 + row * 4 + col;
        pen.fillStyle = LIGHTS[Math.floor(hash(i + 3) * 5)];
        const x = w * (side ? 0.66 : 0.07) + col * w * 0.068;
        pen.fillRect(x, h * (0.22 + row * 0.2), w * 0.05, h * 0.12);
      }
    }
  }
  for (const cx of [0.42, 0.5, 0.58]) {
    pen.fillStyle = '#050506';
    pen.fillRect(w * cx - w * 0.008, h * 0.14, w * 0.016, h * 0.72);
    pen.fillStyle = '#7B828C';
    for (let i = 0; i < 8; i += 1) pen.fillRect(w * cx + w * 0.014, h * (0.16 + i * 0.09), w * 0.014, h * 0.012);
  }
}

// The pad circuits panel: its name, a row of lit keys under it, and six dark sockets in a ring,
// one for each pad, where its lamp sits; a scale either side.
function circuitsFace(pen, w, h) {
  pen.fillStyle = '#16171A';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#5A606A';
  pen.lineWidth = 4;
  pen.strokeRect(6, 6, w - 12, h - 12);
  text(pen, 'PAD CIRCUITS', w / 2, h * 0.14, { font: `700 ${Math.round(h * 0.075)}px ${FACE}`, color: '#E9E4D4', align: 'center', track: '3px' });
  for (let i = 0; i < 6; i += 1) {
    const a = (i * Math.PI) / 3;
    pen.fillStyle = '#050506';
    pen.beginPath();
    pen.arc(w / 2 - Math.sin(a) * w * 0.17, h * 0.47 - Math.cos(a) * h * 0.2, h * 0.07, 0, Math.PI * 2);
    pen.fill();
  }
  for (let i = 0; i < 10; i += 1) {
    pen.fillStyle = LIGHTS[Math.floor(hash(i + 41) * 5)];
    pen.globalAlpha = hash(i + 57) < 0.35 ? 0.35 : 1;
    pen.fillRect(w * (0.08 + i * 0.087), h * 0.8, w * 0.06, h * 0.08);
  }
  pen.globalAlpha = 1;
  for (const side of [0.09, 0.85]) {
    pen.fillStyle = '#0B0C0E';
    pen.fillRect(w * side, h * 0.26, w * 0.06, h * 0.44);
    for (let k = 0; k <= 8; k += 1) {
      pen.fillStyle = k >= 7 ? '#C8352B' : '#7B828C';
      pen.fillRect(w * (side + 0.065), h * (0.7 - k * 0.055) - 1, w * (k % 4 ? 0.015 : 0.03), 2);
    }
  }
}

// The status board on the forward wall: a lit row for each session of the space, its squares in
// the colour of its state and its name beside them; how to start a space when there is none.
function drawBoard(pen, w, h, drive) {
  pen.fillStyle = '#121316';
  pen.fillRect(0, 0, w, h);
  if (drive.empty) {
    const font = fitFont(pen, EMPTY[0], w * 0.86, Math.round(h * 0.2), FACE, 700);
    text(pen, EMPTY[0], w * 0.07, h * 0.42, { font, color: '#FFD45A' });
    text(pen, EMPTY[1], w * 0.07, h * 0.72, { font, color: '#FFD45A' });
    return;
  }
  const list = ranked(drive.sessions);
  const rows = 6;
  const slot = (h * 0.9) / rows;
  for (let row = 0; row < rows; row += 1) {
    const entry = list[row];
    const y = h * 0.05 + slot * row;
    for (let col = 0; col < 5; col += 1) {
      pen.fillStyle = entry ? STATE[entry.status] ?? STATE.unknown : '#24262B';
      if (entry?.status === 'blocked' && col % 2) pen.fillStyle = '#FF2A1E';
      pen.fillRect(w * (0.04 + col * 0.075), y + slot * 0.18, w * 0.055, slot * 0.64);
    }
    if (entry) text(pen, entry.name, w * 0.43, y + slot * 0.72, { font: fitFont(pen, entry.name, w * 0.54, Math.round(slot * 0.62), FACE, 700), color: '#E9E4D4' });
  }
}

// The viewer before the operator's chair: the sessions by name and state, whoever needs the owner
// first.
function drawViewer(pen, w, h, drive) {
  pen.fillStyle = '#04101E';
  pen.fillRect(0, 0, w, h);
  const red = !!drive.cloister;
  pen.fillStyle = red ? '#C8261C' : '#2A6FB0';
  pen.fillRect(0, 0, w, h * 0.15);
  text(pen, red ? 'RED ALERT' : 'TRANSPORTER ROOM', w * 0.05, h * 0.11, { font: `700 ${Math.round(h * 0.09)}px ${FACE}`, color: '#F4F1E6', track: '2px' });
  if (drive.empty) {
    const font = fitFont(pen, EMPTY[0], w * 0.86, Math.round(h * 0.14), FACE, 700);
    text(pen, EMPTY[0], w * 0.05, h * 0.42, { font, color: '#FFD45A' });
    text(pen, EMPTY[1], w * 0.05, h * 0.62, { font, color: '#FFD45A' });
    return;
  }
  const list = ranked(drive.sessions);
  if (!list.length) return text(pen, 'No sessions in this space', w * 0.05, h * 0.35, { font: `600 ${Math.round(h * 0.08)}px ${FACE}`, color: '#B8C6D6' });
  const slot = (h * 0.8) / 4;
  list.slice(0, 4).forEach((entry, i) => {
    const y = h * 0.18 + slot * i;
    const color = STATE[entry.status] ?? STATE.unknown;
    pen.fillStyle = color;
    pen.fillRect(w * 0.05, y + slot * 0.15, w * 0.02, slot * 0.7);
    text(pen, entry.name, w * 0.1, y + slot * 0.48, { font: fitFont(pen, entry.name, w * 0.86, Math.round(slot * 0.36), FACE, 700), color: '#F2EEE2' });
    text(pen, WORD[entry.status] ?? WORD.unknown, w * 0.1, y + slot * 0.86, { font: `600 ${Math.round(slot * 0.26)}px ${FACE}`, color, track: '1px' });
  });
}

// The communicator's little screen, inside its lid: who is waiting on the owner.
function drawCommunicator(pen, w, h, words) {
  pen.fillStyle = '#0A1A10';
  pen.fillRect(0, 0, w, h);
  // A few words to a line, each line as large as fits.
  const lines = [];
  for (const word of words.split(' ')) {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last] + ' ' + word).length <= 9) lines[last] += ' ' + word;
    else lines.push(word);
  }
  const slot = (h * 0.84) / Math.max(1, lines.length);
  lines.forEach((line, i) => text(pen, line, w / 2, h * 0.08 + slot * (i + 0.75), { font: fitFont(pen, line, w * 0.9, Math.round(slot * 0.8), FACE, 700), color: '#7CFFA8', align: 'center' }));
}

// Who the communicator says is waiting.
function waiting(drive) {
  if (drive?.empty) return EMPTY.join(' ');
  const blocked = ranked(drive?.sessions).filter((entry) => entry.status === 'blocked');
  if (!blocked.length) return 'No one is waiting on you';
  return blocked.length === 1 ? `${blocked[0].name} is waiting on you` : `${blocked[0].name} and ${blocked.length - 1} more are waiting on you`;
}

// A column of golden sparkle in the shape of a person standing on y = 0, `tall` from the soles to
// the eye: the fine twinkling grain the series laid over a figure as it dissolved or formed, a
// looser haze round it, and a veil of it from the floor to over the head, which is what the one
// beamed sees of it. The grain of the figure shivers in place; the veil streams steadily upward
// past the eye, most of it in front, and a band of brightness climbs through it all. The column's
// front is -z: it is turned to face the way the owner looks. Drawn by its own small shader, so
// thousands of points twinkle at the cost of one draw; `sparkle(column, amount, t, gather)`
// brings it up.
const BODY = 2300;                                  // points in the figure
const HAZE = 150;                                   // round it
const VEIL = 7200;                                  // round the one beamed, from the floor up
const AHEAD = 0.65;                                 // the share of the veil in front of the eye
const VEIL_TALL = 2.3;                              // how high the veil streams, over a 1.7 m eye
function figure(tall, seed) {
  const COUNT = BODY + HAZE + VEIL;
  const at = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT);
  const rises = new Float32Array(COUNT);
  const k = tall / EYE;
  for (let i = 0; i < COUNT; i += 1) {
    const a = hash(seed + i * 1.7) * Math.PI * 2;
    const u = hash(seed + i * 3.1 + 5);
    const pick = i < BODY ? hash(seed + i * 5.3 + 11) * 0.86 : i < BODY + HAZE ? 0.87 : 0.9;   // the figure, the haze, the veil
    const skin = 0.75 + 0.25 * hash(seed + i * 7.9 + 2);
    let x;
    let y;
    let z;
    if (pick < 0.3) {                                // the legs
      y = u * 0.86;
      const side = hash(seed + i * 2.3) < 0.5 ? -1 : 1;
      x = side * 0.1 + Math.sin(a) * 0.085 * skin;
      z = Math.cos(a) * 0.085 * skin;
    } else if (pick < 0.62) {                        // the body, broadest at the shoulders
      y = 0.86 + u * 0.62;
      const wide = 0.17 + 0.09 * smooth(u);
      x = Math.sin(a) * wide * skin;
      z = Math.cos(a) * 0.13 * skin;
    } else if (pick < 0.76) {                        // the arms, down the sides
      y = 0.8 + u * 0.66;
      const side = hash(seed + i * 4.1) < 0.5 ? -1 : 1;
      x = side * (0.27 + 0.02 * u) + Math.sin(a) * 0.05 * skin;
      z = Math.cos(a) * 0.05 * skin;
    } else if (pick < 0.86) {                        // the head and neck
      y = 1.5 + u * 0.36;
      const r = y < 1.58 ? 0.06 : 0.11 * Math.sqrt(Math.max(0, 1 - ((y - 1.7) / 0.17) ** 2));
      x = Math.sin(a) * r * skin;
      z = Math.cos(a) * r * skin;
    } else if (pick < 0.88) {                        // the haze round the whole figure
      y = u * 2.0;
      const r = 0.24 + 0.16 * hash(seed + i * 6.7);
      x = Math.sin(a) * r;
      z = Math.cos(a) * r;
    } else {                                         // the veil, a column from the floor to over the head, at arm's length
      y = u * VEIL_TALL;
      const front = hash(seed + i * 8.3 + 4) < AHEAD;
      const turn = front ? Math.PI + (hash(seed + i * 2.9 + 6) - 0.5) * 2.2 : a;
      const r = (front ? 0.3 : 0.34) + (front ? 0.55 : 0.4) * hash(seed + i * 6.7);
      x = Math.sin(turn) * r;
      z = Math.cos(turn) * r;
      rises[i] = 1;
    }
    at.set([x * k, y * k, z * k], i * 3);
    seeds[i] = hash(seed + i * 9.1 + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
  geometry.setAttribute('rise', new THREE.BufferAttribute(rises, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, amount: { value: 0 }, gather: { value: 1 }, colour: { value: new THREE.Color(GOLD) }, size: { value: 9 * k }, tall: { value: 2.0 * k }, veil: { value: VEIL_TALL * k } },
    vertexShader: `
      attribute float seed;
      attribute float rise;
      uniform float veil;
      uniform float time;
      uniform float amount;
      uniform float gather;
      uniform float size;
      uniform float tall;
      varying float bright;
      void main() {
        vec3 p = position;
        float drift = fract(seed * 7.13 + time * (0.05 + 0.08 * fract(seed * 3.7)));
        p.y += (drift - 0.5) * 0.08;
        p.y += fract(seed * 2.31 + time * 0.12) * 0.12 - 0.06;
        // The veil streams upward, each grain at its own pace, and wraps from the top to the floor;
        // it thins out at its foot and its head so the wrap is not seen.
        float ends = 1.0;
        if (rise > 0.5) {
          p.y = mod(position.y + time * (0.3 + 0.5 * fract(seed * 4.3)), veil);
          ends = smoothstep(0.0, 0.25 * veil, p.y) * (1.0 - smoothstep(0.75 * veil, veil, p.y));
        }
        p.xz *= 1.0 + (1.0 - gather) * (0.6 + 1.2 * fract(seed * 5.9));
        float twinkle = pow(0.5 + 0.5 * sin(time * (5.0 + 11.0 * fract(seed * 13.1)) + seed * 40.0), 3.0);
        float band = exp(-pow((p.y - mod(time * 0.9, tall * 1.4) + tall * 0.2) / (0.12 * tall), 2.0));
        bright = amount * ends * (0.3 + 1.2 * twinkle + 1.6 * band);
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(size * (0.5 + 0.7 * twinkle) / max(0.2, -view.z), 1.2, 10.0);
        gl_Position = projectionMatrix * view;
      }
    `,
    fragmentShader: `
      uniform vec3 colour;
      varying float bright;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float core = pow(max(0.0, 1.0 - d * 2.0), 1.6);
        float a = core * bright;
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(colour, vec3(1.0), core * core * 0.5) * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const column = new THREE.Points(geometry, material);
  column.frustumCulled = false;
  column.visible = false;
  column.renderOrder = 5;
  return column;
}

function sparkle(column, amount, t, gather = 1) {
  if (!column) return;
  column.visible = amount > 0.002;
  column.material.uniforms.amount.value = amount;
  column.material.uniforms.time.value = t;
  column.material.uniforms.gather.value = gather;
}

export function build({ zones }) {
  const zone = zones.transporter;
  const pile = heap();
  const wall = std('#FFFFFF', { rough: 0.85 });
  wall.map = canvasTex(64, 128, bulkhead);
  const violet = std('#FFFFFF', { rough: 0.85 });
  violet.map = canvasTex(128, 256, wash('rgba(170, 80, 190, 0.26)'));
  const teal = std('#FFFFFF', { rough: 0.85 });
  teal.map = canvasTex(128, 256, wash('rgba(70, 150, 170, 0.25)'));
  const trim = std('#7D8590', { rough: 0.6 });
  const floor = std('#3A404B', { rough: 0.95 });
  const deck = std('#5B606A', { rough: 0.5, metal: 0.3 });
  const rim = std('#2A2D33', { rough: 0.4, metal: 0.5 });
  const red = std('#A8322B', { rough: 0.55 });
  const roof = std('#AEB4BE', { rough: 0.9 });
  const black = std('#1B1C20', { rough: 0.5 });
  const steel = std('#8E96A2', { rough: 0.45, metal: 0.4 });
  const lamp = basic('#F4F1E6');
  const x0 = X - HX;
  const x1 = X + HX;
  const T2 = 0.1;

  // The floor, the ceiling, and the walls round the room in front of the platform.
  pile.box(floor, HX * 2, 0.1, z1 - FRONT, X, Y - 0.05, (FRONT + z1) / 2);
  pile.box(roof, HX * 2, 0.1, z1 - FRONT, X, Y + HIGH + 0.05, (FRONT + z1) / 2);
  pile.box(wall, T2, HIGH, z1 - FRONT, x0 - T2 / 2, Y + HIGH / 2, (FRONT + z1) / 2);
  pile.box(wall, HX * 2, HIGH, T2, X, Y + HIGH / 2, z1 + T2 / 2);
  // The inboard wall, thick round the doors so that they slide into it.
  const d0 = DOOR.z - DOOR.wide / 2;
  const d1 = DOOR.z + DOOR.wide / 2;
  pile.box(teal, POCKET, HIGH, d0 - FRONT, x1 + POCKET / 2, Y + HIGH / 2, (FRONT + d0) / 2);
  pile.box(teal, POCKET, HIGH, z1 - d1, x1 + POCKET / 2, Y + HIGH / 2, (d1 + z1) / 2);
  pile.box(wall, POCKET, HIGH - DOOR.high, DOOR.wide, x1 + POCKET / 2, Y + DOOR.high + (HIGH - DOOR.high) / 2, DOOR.z);
  // The doorway's frame: a pale jamb and head standing proud of the wall, a red lintel over them.
  for (const side of [-1, 1]) pile.box(trim, 0.12, DOOR.high + 0.12, 0.14, x1 - 0.03, Y + (DOOR.high + 0.12) / 2, DOOR.z + side * (DOOR.wide / 2 + 0.07));
  pile.box(trim, 0.12, 0.12, DOOR.wide + 0.28, x1 - 0.03, Y + DOOR.high + 0.06, DOOR.z);
  pile.box(red, 0.06, 0.22, DOOR.wide + 0.28, x1 - 0.06, Y + DOOR.high + 0.24, DOOR.z);
  if (!CORRIDOR) pile.box(black, 0.02, DOOR.high, DOOR.wide, x1 + POCKET + 0.01, Y + DOOR.high / 2, DOOR.z);

  // The aft wall either side of the bay, and the wall over its mouth.
  const side = HX - NOOK;
  for (const s of [-1, 1]) {
    pile.box(violet, side, HIGH, T2, X + s * (NOOK + side / 2), Y + HIGH / 2, FRONT - T2 / 2);
    // The posts that frame the bay's mouth.
    pile.box(trim, 0.26, HIGH, 0.22, X + s * (NOOK + 0.13), Y + HIGH / 2, FRONT + 0.05);
  }
  pile.box(wall, NOOK * 2, HIGH - NOOK_HIGH, T2, X, Y + NOOK_HIGH + (HIGH - NOOK_HIGH) / 2, FRONT - T2 / 2);
  pile.box(trim, NOOK * 2 + 0.52, 0.2, 0.24, X, Y + NOOK_HIGH + 0.1, FRONT + 0.05);
  // A dark skirting round the room, and a pale band at door height.
  pile.box(black, 0.04, 0.12, z1 - FRONT, x0 + 0.02, Y + 0.06, (FRONT + z1) / 2);
  pile.box(black, HX * 2, 0.12, 0.04, X, Y + 0.06, z1 - 0.02);
  for (const s of [-1, 1]) pile.box(black, side, 0.12, 0.04, X + s * (NOOK + side / 2), Y + 0.06, FRONT + 0.02);

  // The bay: the platform and the tread before it, its ceiling, and its three facets of backlit
  // panels, the straight sides at the mouth and the canted flanks to the back.
  pile.box(rim, NOOK * 2, RISE, FRONT - BACK, X, Y + RISE / 2, (BACK + FRONT) / 2);
  pile.box(deck, NOOK * 2 - 0.02, 0.02, FRONT - BACK - 0.02, X, Y + RISE + 0.01, (BACK + FRONT) / 2);
  pile.box(trim, NOOK * 2, 0.05, 0.08, X, Y + RISE + 0.005, FRONT - 0.04);
  pile.box(rim, NOOK * 2, STEP, 0.3, X, Y + STEP / 2, FRONT + 0.15);
  pile.box(trim, NOOK * 2, 0.05, 0.08, X, Y + STEP + 0.005, FRONT + 0.26);
  pile.box(roof, NOOK * 2, 0.1, FRONT - BACK, X, Y + NOOK_HIGH + 0.05, (BACK + FRONT) / 2);
  const panels = [];
  const tallPanel = NOOK_HIGH - RISE;
  const midPanel = Y + RISE + tallPanel / 2;
  panels.push(sign(zone, BACKW * 2, tallPanel, alcoveWall(3), { x: X, y: midPanel, z: BACK + 0.02, ppm: 90 }));
  pile.box(wall, BACKW * 2 + 0.2, HIGH, T2, X, Y + HIGH / 2, BACK - T2 / 2);
  const cant = [NOOK - BACKW, SIDES - BACK];         // how far the flank runs in, and back
  const flankLong = Math.hypot(cant[0], cant[1]);
  for (const s of [-1, 1]) {
    // The straight side at the mouth.
    panels.push(sign(zone, FRONT - SIDES, tallPanel, alcoveWall(40 + s), { x: X + s * (NOOK - 0.02), y: midPanel, z: (SIDES + FRONT) / 2, ry: -s * Math.PI / 2, ppm: 90 }));
    pile.box(wall, T2, HIGH, FRONT - SIDES, X + s * (NOOK + T2 / 2), Y + HIGH / 2, (SIDES + FRONT) / 2);
    // The canted flank, facing in toward the middle of the ring.
    const mx = X + s * (NOOK + BACKW) / 2;
    const mz = (SIDES + BACK) / 2;
    const facing = -s * Math.atan2(cant[1], cant[0]);
    const nx = Math.sin(facing);
    const nz = Math.cos(facing);
    panels.push(sign(zone, flankLong, tallPanel, alcoveWall(60 + s), { x: mx + nx * 0.02, y: midPanel, z: mz + nz * 0.02, ry: facing, ppm: 90 }));
    pile.box(wall, flankLong + 0.1, HIGH, T2, mx - nx * T2 / 2, Y + HIGH / 2, mz - nz * T2 / 2, 0, facing, 0);
  }
  for (const [px, pz] of SIX) pile.add(rim, new THREE.CylinderGeometry(DISC + 0.06, DISC + 0.08, 0.05, 28), px, Y + RISE + 0.025, pz);
  // The faces of the pads, lit from below, and the grid with its emitters overhead: one material
  // each, brightened together as the beam is energised.
  const padLit = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, padFace), toneMapped: false, transparent: true });
  const pads = SIX.map(([px, pz]) => {
    const face = new THREE.Mesh(new THREE.CircleGeometry(DISC, 28), padLit);
    face.rotation.x = -Math.PI / 2;
    face.position.set(px, Y + RISE + 0.052, pz);
    zone.add(face);
    return face;
  });
  const grid = sign(zone, NOOK * 2, FRONT - BACK, ceilingGrid, { x: X, y: Y + NOOK_HIGH - 0.005, z: (BACK + FRONT) / 2, rx: Math.PI / 2, ppm: 120 });
  // Glows under the emitters and over the pads, seen only while the beam is energised.
  const halos = [];
  for (const [px, pz] of SIX) {
    halos.push(glow(zone, '#FFE2A8', 1.1, px, Y + NOOK_HIGH - 0.12, pz, 0));
    halos.push(glow(zone, '#FFE2A8', 0.95, px, Y + RISE + 0.15, pz, 0));
  }

  // Grilles in the wall either side of the bay, and two more on each side wall.
  const vent = canvasTex(80, 200, grille);
  const grilleLook = new THREE.MeshBasicMaterial({ map: vent, color: '#C9CED6' });
  for (const s of [-1, 1]) pile.add(grilleLook, new THREE.PlaneGeometry(0.8, 2.0), X + s * (NOOK + 0.26 + side / 2 - 0.1), Y + 1.25, FRONT + 0.005);
  for (const z of [FRONT + 1.0, Z + 1.8]) pile.add(grilleLook, new THREE.PlaneGeometry(0.7, 1.6), x0 + 0.005, Y + 1.35, z, 0, Math.PI / 2, 0);
  pile.add(grilleLook, new THREE.PlaneGeometry(0.7, 1.6), x1 - 0.005, Y + 1.35, FRONT + 1.0, 0, -Math.PI / 2, 0);
  // Lamps let into the ceiling of the room, in dark frames.
  for (const dz of [0.6, 3.0]) {
    pile.box(black, 1.72, 0.02, 0.62, X, Y + HIGH - 0.01, Z + dz);
    pile.box(lamp, 1.6, 0.03, 0.5, X, Y + HIGH - 0.02, Z + dz);
  }
  // The walls are panelled: a joint every so often and a band at the height of the doors.
  const BAND = Y + DOOR.high + 0.24;
  pile.box(trim, 0.03, 0.08, z1 - FRONT, x0 + 0.015, BAND, (FRONT + z1) / 2);
  pile.box(trim, HX * 2, 0.08, 0.03, X, BAND, z1 - 0.015);
  pile.box(trim, 0.03, 0.08, d0 - FRONT - 0.2, x1 - 0.015, BAND, (FRONT + d0 - 0.2) / 2);
  pile.box(trim, 0.03, 0.08, z1 - d1 - 0.2, x1 - 0.015, BAND, (d1 + 0.2 + z1) / 2);
  for (const z of [FRONT + 2.0, Z + 1.6, Z + 4.4 - 1.4]) pile.box(trim, 0.025, HIGH, 0.05, x0 + 0.012, Y + HIGH / 2, z);
  for (const x of [X - 1.25, X + 1.25]) pile.box(trim, 0.05, HIGH, 0.025, x, Y + HIGH / 2, z1 - 0.012);
  // The intercom by the doors: a small grille, a lamp and a press switch on a pale plate.
  pile.box(trim, 0.04, 0.34, 0.24, x1 - 0.02, Y + 1.42, DOOR.z + DOOR.wide / 2 + 0.55);
  pile.add(grilleLook, new THREE.PlaneGeometry(0.16, 0.14), x1 - 0.045, Y + 1.48, DOOR.z + DOOR.wide / 2 + 0.55, 0, -Math.PI / 2, 0);
  pile.box(basic('#E2412F'), 0.03, 0.05, 0.08, x1 - 0.05, Y + 1.33, DOOR.z + DOOR.wide / 2 + 0.55);

  // The status board on the forward wall: a lit row for each session.
  pile.box(trim, 1.12, 0.72, 0.04, X + 0.15, Y + 1.62, z1 - 0.02);
  const board = sign(zone, 1.04, 0.64, (pen, w, h) => drawBoard(pen, w, h, { sessions: [], empty: false }), { x: X + 0.15, y: Y + 1.62, z: z1 - 0.045, ry: Math.PI, ppm: 300 });

  // The operator's red chair, and the viewer before it on the forward wall.
  const chair = new THREE.Group();
  chair.name = 'enterprise-transporter-chair';
  chair.position.set(CHAIR[0], Y, CHAIR[1]);
  chair.rotation.y = Math.PI;
  zone.add(chair);
  const cushion = std('#B22A26', { rough: 0.6 });
  box(chair, 0.44, 0.04, 0.44, steel, 0, 0.02, 0, false);
  box(chair, 0.07, 0.38, 0.07, steel, 0, 0.21, 0, false);
  box(chair, 0.56, 0.1, 0.5, cushion, 0, 0.45, 0, false);
  box(chair, 0.56, 0.5, 0.08, cushion, 0, 0.76, 0.24, false);
  box(chair, 0.6, 0.06, 0.06, steel, 0, 0.5, 0.26, false);
  pile.box(trim, 1.44, 0.9, 0.04, CHAIR[0], Y + 1.55, z1 - 0.02);
  const viewer = sign(zone, 1.34, 0.8, (pen, w, h) => drawViewer(pen, w, h, { sessions: [], empty: false }), { x: CHAIR[0], y: Y + 1.55, z: z1 - 0.045, ry: Math.PI, ppm: 400 });
  viewer.name = 'enterprise-transporter-viewer';

  // The equipment locker in the corner by the doors: a grey cabinet whose door swings open toward
  // the doors, on a phaser and a tricorder on their shelves.
  const lz = z1 - LOCKER.deep / 2;
  // A hollow cabinet: its back, sides, top and foot, dark inside.
  pile.box(black, LOCKER.w - 0.04, LOCKER.tall - 0.04, 0.02, LOCKER.x, Y + LOCKER.tall / 2, z1 - 0.03);
  for (const s of [-1, 1]) pile.box(steel, 0.03, LOCKER.tall, LOCKER.deep, LOCKER.x + s * (LOCKER.w / 2 - 0.015), Y + LOCKER.tall / 2, lz);
  for (const y of [0.04, LOCKER.tall - 0.02]) pile.box(steel, LOCKER.w, y < 1 ? 0.08 : 0.04, LOCKER.deep, LOCKER.x, Y + y, lz);
  for (const y of [0.95, 1.3]) pile.box(trim, LOCKER.w - 0.1, 0.02, LOCKER.deep - 0.06, LOCKER.x, Y + y, lz);
  const hinge = new THREE.Group();
  hinge.position.set(LOCKER.x + LOCKER.w / 2 - 0.02, Y + LOCKER.tall / 2, lz - LOCKER.deep / 2 - 0.012);
  zone.add(hinge);
  const lockerDoor = box(hinge, LOCKER.w - 0.04, LOCKER.tall - 0.06, 0.03, std('#6F7782', { rough: 0.5, metal: 0.3 }), -(LOCKER.w - 0.04) / 2, 0, 0, false);
  lockerDoor.name = 'enterprise-transporter-locker';
  box(lockerDoor, 0.04, 0.16, 0.03, black, -(LOCKER.w - 0.04) / 2 + 0.08, 0, -0.03, false);
  box(lockerDoor, LOCKER.w * 0.6, 0.05, 0.005, basic('#E8392E'), 0, 0.72, -0.02, false);
  // The phaser: a black grip with its small type 1 on top.
  const phaser = findable(zone, 'find:enterprise-phaser', [LOCKER.x - 0.16, Y + 0.96, lz], [0.22, 0.12, 0.2]);
  box(phaser, 0.05, 0.11, 0.04, black, 0, 0.055, 0.04, false).rotation.x = 0.3;
  box(phaser, 0.05, 0.035, 0.17, black, 0, 0.11, -0.02, false);
  box(phaser, 0.04, 0.03, 0.1, std('#B8BEC6', { rough: 0.3, metal: 0.7 }), 0, 0.14, -0.04, false);
  const muzzle = box(phaser, 0.012, 0.012, 0.012, basic('#FF8A4A'), 0, 0.11, -0.11, false);
  // The tricorder: a black box on its strap, a lit screen under its lid.
  const tricorder = findable(zone, 'find:enterprise-tricorder', [LOCKER.x + 0.16, Y + 1.31, lz], [0.22, 0.2, 0.2]);
  box(tricorder, 0.16, 0.12, 0.05, black, 0, 0.06, 0, false);
  box(tricorder, 0.16, 0.02, 0.05, std('#B8BEC6', { rough: 0.3, metal: 0.7 }), 0, 0.13, 0, false);
  const readout = box(tricorder, 0.08, 0.04, 0.005, basic('#3D8CE6'), -0.02, 0.07, -0.027, false);

  // The light: warm over the platform, cool white in the room; and the red alert lamp over the
  // doors, which turns the room's lamps red with it.
  const lights = [
    new THREE.PointLight('#FFE6C0', 9, 7, 1.4),
    new THREE.PointLight('#E2E4FF', 10, 9, 1.4),
    new THREE.PointLight('#E8E2FF', 9, 9, 1.4),
  ];
  lights[0].position.set(X, Y + NOOK_HIGH - 0.4, HUB + 0.4);
  lights[1].position.set(X + 1.2, Y + HIGH - 0.35, Z + 0.4);
  lights[2].position.set(X - 1.2, Y + HIGH - 0.35, Z + 3.2);
  for (const light of lights) zone.add(light);
  const alert = alarm(lights.slice(1));
  alertPanel(zone, alert, 0.5, 0.12, x1 - 0.03, Y + DOOR.high + 0.5, DOOR.z, Math.PI / 2);

  // The console, standing before the platform with its operator's side forward: a pale pedestal
  // flaring to a black top that slopes down toward the operator, the keys and slots set in it.
  const desk = new THREE.Group();
  desk.name = 'enterprise-transporter';
  desk.position.set(DESK[0], Y, DESK[1]);
  zone.add(desk);
  const body = std('#8E96A2', { rough: 0.6 });
  box(desk, 0.9, 0.08, 0.5, black, 0, 0.04, 0, false);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.36, 0.72, 4, 1).rotateY(Math.PI / 4), body);
  pedestal.scale.set(1.1, 1, 0.55);
  pedestal.position.y = 0.44;
  desk.add(pedestal);
  const top = new THREE.Group();
  top.position.set(0, 0.93, 0);
  top.rotation.x = 0.32;
  desk.add(top);
  box(top, 1.46, 0.08, 0.7, black, 0, 0, 0, false);
  sign(top, 1.38, 0.62, consoleTop, { y: 0.041, rx: -Math.PI / 2, ppm: 260 });
  const sliders = [-0.11, 0, 0.11].map((x, i) => {
    const knob = new THREE.Group();
    knob.position.set(x, 0.06, 0.2);
    top.add(knob);
    box(knob, 0.05, 0.03, 0.07, std('#C7CCD3', { rough: 0.3, metal: 0.6 }), 0, 0, 0, false);
    box(knob, 0.04, 0.012, 0.05, basic('#F2B640'), 0, 0.02, 0, false);
    hitBox(top, `enterprise-transporter-lever-${i + 1}`, 0.1, 0.07, 0.48, x, 0.06, 0.02);
    return knob;
  });
  // A black collar under the top, and on its side toward the platform a row of lamps that blink
  // as the console works.
  box(desk, 1.2, 0.14, 0.62, black, 0, 0.82, 0, false);
  const blinkers = LIGHTS.slice(0, 5).map((color, i) => box(desk, 0.1, 0.05, 0.02, basic(color), -0.4 + i * 0.2, 0.82, -0.315, false));
  // The communicator left on the console's corner: its gold lid flips open on a little screen.
  const communicator = findable(top, 'find:enterprise-communicator', [0.56, 0.04, 0.16], [0.14, 0.08, 0.18]);
  box(communicator, 0.065, 0.024, 0.11, black, 0, 0.012, 0, false);
  const lid = new THREE.Group();
  lid.position.set(0, 0.026, -0.055);
  communicator.add(lid);
  const gold = std('#C9A24A', { rough: 0.35, metal: 0.8 });
  box(lid, 0.066, 0.006, 0.11, gold, 0, 0, 0.055, false);
  const commScreen = sign(lid, 0.05, 0.08, (pen, w, h) => drawCommunicator(pen, w, h, ''), { y: -0.0035, z: 0.055, rx: Math.PI / 2, ppm: 1800 });

  // The doors: two red leaves that slide apart into the wall.
  const leaves = [-1, 1].map((s) => {
    const leaf = box(zone, 0.06, DOOR.high, DOOR.wide / 2, red, x1 + 0.1, Y + DOOR.high / 2, DOOR.z + s * DOOR.wide / 4, false);
    box(leaf, 0.02, DOOR.high, 0.03, black, -0.03, 0, -s * (DOOR.wide / 4 - 0.015), false);
    leaf.userData.rest = leaf.position.z;
    leaf.userData.side = s;
    return leaf;
  });

  // The pad circuits on the outboard wall: a panel on a pale backing plate, a lamp for each pad in a
  // ring as the pads lie, and the scales either side whose pointers stand at the beam's energy.
  pile.box(trim, 0.06, 0.98, 1.36, x0 + 0.03, Y + 1.5, CIRCUITS);
  pile.box(black, 0.24, 0.06, 1.3, x0 + 0.12, Y + 0.98, CIRCUITS);
  sign(zone, 1.24, 0.86, circuitsFace, { x: x0 + 0.065, y: Y + 1.5, z: CIRCUITS, ry: Math.PI / 2, ppm: 300 });
  const circuitLamps = SIX.map((_, i) => {
    const a = (i * Math.PI) / 3;
    const lit = basic('#3A2A14');
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 12), lit);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(x0 + 0.075, Y + 1.5 + 0.43 - 0.86 * 0.47 + Math.cos(a) * 0.86 * 0.2, CIRCUITS - Math.sin(a) * 1.24 * 0.17);
    zone.add(lens);
    return lit;
  });
  const needles = [-1, 1].map((s) => box(zone, 0.012, 0.012, 0.07, basic('#F2B640'), x0 + 0.075, Y + 1.5 - 0.86 * 0.2, CIRCUITS + s * 1.24 * 0.36, false));
  hitBox(zone, 'enterprise-transporter-circuits', 0.2, 0.9, 1.3, x0 + 0.12, Y + 1.5, CIRCUITS);

  // The landing party's cases, stacked in the corner: grey shells with black corners and handles.
  const shellGrey = std('#7E8690', { rough: 0.5, metal: 0.25 });
  for (const [dx, dz, w, h, d, y, turn] of [[0, 0, 0.72, 0.42, 0.56, 0, 0], [0.04, 0.02, 0.6, 0.34, 0.46, 0.42, 0.12], [0.12, -0.42, 0.5, 0.3, 0.36, 0, -0.2]]) {
    const at = [CASES[0] + dx, Y + y + h / 2, CASES[1] + dz];
    pile.box(shellGrey, w, h, d, at[0], at[1], at[2], 0, turn, 0);
    pile.box(black, w + 0.01, 0.04, d + 0.01, at[0], at[1] - h / 2 + 0.03, at[2], 0, turn, 0);
    pile.box(black, 0.18, 0.03, 0.03, at[0], at[1] + h / 2 + 0.015, at[2], 0, turn, 0);
  }

  pile.into(zone);

  // The beam that stands on the owner's pad as they arrive or leave.
  const column = figure(EYE, 7);
  column.name = 'enterprise-transporter-beam';
  column.position.set(PAD.at[0], PAD.at[1] + 0.05, PAD.at[2]);
  zone.add(column);

  return {
    column, pads, padLit, grid, halos, panels, sliders, blinkers, leaves, platform: lights[0], energy: 0, open: 0,
    walls: [wall, violet, teal], ceiling: lamp, white: lamp.color.clone(), dark: 0, shown: 1, circuitLamps, needles, test: -1,
    alert, board, viewer, hinge, lid, commScreen, muzzle, readout, raised: [0, 0, 0], levels: [0, 0, 0], armed: -1, now: 0, drawn: '', said: null,
  };
}

// The words the communicator shows, as last read, so pointing at it can say them.
let shownWaiting = 'No one is waiting on you';

export const controls = [
  // The console's three sliders, each pushed up by hand; the third energises. With nobody on the
  // pad it holds the beam ready for someone to step onto it.
  ...[0, 1].map((i) => ({
    id: `transporter-lever-${i + 1}`,
    part: `enterprise-transporter-lever-${i + 1}`,
    kind: 'lever',
    label: `Transporter console: slider ${i + 1}, up`,
    seconds: 0.5,
    move: (p, own) => {
      if (own?.raised) own.raised[i] = 1;
    },
  })),
  {
    id: 'beam',
    part: 'enterprise-transporter-lever-3',
    kind: 'lever',
    act: 'beam',
    label: 'Transporter console: energise, then step onto the pad',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.raised) return;
      own.raised = [1, 1, 1];
      own.armed = own.now + ARMED;
    },
  },
  {
    id: 'transporter-circuits',
    part: 'enterprise-transporter-circuits',
    kind: 'panel',
    label: 'Pad circuits: test each pad in turn',
    seconds: 3.6,
    move: (p, own) => {
      if (own) own.test = p < 1 ? p : -1;
    },
  },
  {
    id: 'transporter-chair',
    part: 'enterprise-transporter-chair',
    kind: 'seat',
    act: 'sit',
    label: "Operator's chair: sit before the viewer",
    seat: { eye: [CHAIR[0], Y + 1.2, CHAIR[1] + 0.05], look: [CHAIR[0], Y + 1.5, z1 + 2], stand: [CHAIR[0] + 0.7, Y, CHAIR[1]] },
  },
  {
    id: 'transporter-viewer',
    part: 'enterprise-transporter-viewer',
    kind: 'screen',
    act: 'sessions',
    label: 'Transporter room viewer: every session',
    seconds: 0.4,
  },
  {
    id: 'transporter-locker',
    part: 'enterprise-transporter-locker',
    kind: 'door',
    label: 'Equipment locker: open or shut',
    seconds: 0.9,
    move: (p, own, state) => {
      if (!own?.hinge) return;
      const open = state?.on ? smooth(p) : 1 - smooth(p);
      own.hinge.rotation.y = -1.6 * open;
    },
  },
  {
    id: 'transporter-communicator',
    part: 'find:enterprise-communicator',
    kind: 'find',
    label: 'Communicator: who is waiting',
    tip: () => `Communicator: ${shownWaiting}`,
    seconds: 2.4,
    move: (p, own) => {
      if (!own?.lid) return;
      own.lid.rotation.x = -1.9 * (p < 0.2 ? smooth(p / 0.2) : p > 0.8 ? smooth((1 - p) / 0.2) : 1);
      if (p >= 1) found('communicator');
    },
  },
  {
    id: 'transporter-phaser',
    part: 'find:enterprise-phaser',
    kind: 'find',
    label: 'Phaser, type 2. Set to stun',
    seconds: 1.0,
    move: (p, own) => {
      if (!own?.muzzle) return;
      own.muzzle.scale.setScalar(1 + 3 * bump(p));
      if (p >= 1) found('phaser');
    },
  },
  {
    id: 'transporter-tricorder',
    part: 'find:enterprise-tricorder',
    kind: 'find',
    label: 'Tricorder: scanning. Readings normal',
    seconds: 1.6,
    move: (p, own) => {
      if (!own?.readout) return;
      own.readout.material.color.set(Math.floor(p * 10) % 2 ? '#4FCB6A' : '#3D8CE6');
      if (p >= 1) found('tricorder');
    },
  },
];

// Draw again onto a sign's canvas.
function redraw(mesh, draw) {
  const texture = mesh?.material?.map;
  const page = texture?.image;
  const pen = page?.width ? page.getContext('2d') : null;
  if (!pen) return;
  draw(pen, page.width, page.height);
  texture.needsUpdate = true;
}

// Every frame aboard: the pads and the grid glow as the beam's energy says, the sliders ease to
// where they were pushed, the console's lamps blink, the doors slide apart as the owner walks up to
// them, the boards show the sessions, and the room goes to red alert while one needs the owner.
export function idle(t, own, drive = {}) {
  if (!own?.pads) return;
  own.now = t;
  const dt = Math.min(0.1, Math.max(0, t - (own.was ?? t)));
  own.was = t;
  // Held ready by the console: the levers up and the pads lit until someone steps on, or it lapses.
  const armed = own.armed > t && !own.beaming;
  if (own.armed > 0 && own.armed <= t && !own.beaming) {
    own.armed = -1;
    own.raised = [0, 0, 0];
  }
  const energy = own.beaming ? own.energy ?? 0 : Math.max(own.energy ?? 0, armed ? 0.55 + 0.1 * Math.sin(t * 6) : 0);
  const rest = 0.5 + 0.03 * Math.sin(t * 1.3);
  own.padLit.color.setScalar(rest + (1 - rest) * energy);
  own.grid.material.color.setScalar(0.45 + 0.55 * energy);
  // A test of the pad circuits lights each pad's glows and its lamp on the panel in turn round the
  // ring; the beam's energy lights them all.
  const testing = (k) => (own.test >= 0 ? bump((own.test * 7.2 - k) / 1.6) : 0);
  own.halos.forEach((halo, i) => {
    const lit = Math.max(energy, testing(Math.floor(i / 2)));
    halo.visible = lit > 0.01;
    halo.material.opacity = 0.75 * lit;
  });
  own.circuitLamps.forEach((lamp, k) => {
    const lit = Math.max(energy, testing(k));
    lamp.color.set(lit > 0.3 ? '#FFE2A8' : lit > 0.02 ? '#C98A3A' : '#3A2A14');
  });
  for (const needle of own.needles) needle.position.y = Y + 1.5 - 0.86 * 0.2 + 0.86 * 0.4 * Math.max(energy, own.test >= 0 ? 0.3 : 0);
  for (const panel of own.panels) panel.material.color.setScalar(0.45 + 0.55 * energy);
  own.platform.intensity = 9 + 14 * energy;
  own.blinkers.forEach((lamp, i) => {
    lamp.visible = energy > 0.05 ? Math.floor(t * 6 + i) % 2 === 0 : Math.floor(t * 0.7 + hash(i) * 5) % 3 !== 0;
  });
  // The sliders, by hand: they ease up to where they were pushed, and the beam takes them over.
  if (!own.beaming) {
    own.sliders.forEach((knob, i) => {
      own.levels[i] += (own.raised[i] - own.levels[i]) * Math.min(1, dt * 8);
      knob.position.z = 0.2 - 0.36 * own.levels[i];
    });
  }
  // The doors: only once there is a corridor beyond them.
  const feet = drive.feet;
  const near = CORRIDOR && feet && Math.hypot(feet.x - DOORWAY.at[0], feet.z - DOORWAY.at[2]) < 2.4 && Math.abs(feet.y - Y) < 1;
  own.open += ((near ? 1 : 0) - own.open) * Math.min(1, dt * 9);
  for (const leaf of own.leaves) leaf.position.z = leaf.userData.rest + leaf.userData.side * own.open * (DOOR.wide / 2 - 0.04);
  // While the beam holds, the room's lamps, its ceiling panels and its walls go down to a third.
  const shown = 1 - 0.67 * (own.beaming ? own.dark ?? 0 : 0);
  if (Math.abs(shown - own.shown) > 0.004) {
    own.shown = shown;
    own.ceiling.color.copy(own.white).multiplyScalar(shown);
    for (const material of own.walls) material.color.setScalar(shown);
    for (const lamp of own.alert.lamps) {
      lamp.base ??= lamp.power;
      lamp.power = lamp.base * shown;
    }
    own.alert.level = NaN;                          // so that flash() puts the lamps at their new power
  }
  // The veil of the beam stands in front of the owner whichever way they look.
  if (feet && Number.isFinite(feet.yaw)) own.column.rotation.y = feet.yaw;
  // Red alert: the lamp over the doors flashes and the room's lamps turn red.
  flash(own.alert, t, !!drive.cloister);
  // The boards and the communicator, redrawn only when the sessions change.
  const key = sessionKey(drive) + (drive.cloister ? '!' : '');
  if (key !== own.drawn) {
    own.drawn = key;
    redraw(own.board, (pen, w, h) => drawBoard(pen, w, h, drive));
    redraw(own.viewer, (pen, w, h) => drawViewer(pen, w, h, drive));
    shownWaiting = waiting(drive);
    redraw(own.commScreen, (pen, w, h) => drawCommunicator(pen, w, h, shownWaiting));
  }
}

// The hangar's own column, built round the pad on the deck when the owner boards: the same figure
// of sparkle at the owner's standing height there. It is kept by the hull's parts it was built
// beside, since the beam is handed those.
const HANGAR_EYE = 2.3;                             // the owner's eye above the deck, outside
const beside = new WeakMap();

export function cockpit(g, m, parts) {
  if (!parts?.pad) return {};
  const column = figure(HANGAR_EYE, 23);
  column.position.copy(parts.pad.position);
  column.position.y += 0.16;
  column.rotation.y = PADS.hangar.facing;           // the veil in front of the owner, who faces the ship there
  g.add(column);
  beside.set(parts, column);
  return { column };
}

// The hangar pad's stand: its three sliders go up the panel as the beam is energised, its six rim
// lamps light one after another, and the halo over the pad glows.
const SLIDE = 0.2;
function hangar(parts, energy, levers) {
  if (!parts) return;
  if (parts.halo) parts.halo.material.opacity = 0.8 * energy;
  (parts.lamps ?? []).forEach((lamp, i) => {
    lamp.visible = energy > (i + 0.5) / 6;
  });
  (parts.sliders ?? []).forEach((slider, i) => {
    if (slider.userData.rest === undefined) slider.userData.rest = slider.position.z;
    slider.position.z = slider.userData.rest + SLIDE * clamp(levers * 1.15 - i * 0.075);
  });
}

// The beam, as the series shows it. Before the cut: the levers go up and the pads come alight,
// the sparkle gathers into the shape of the owner on the pad they stand on, and the view goes to
// gold for a moment. After it: the owner stands in the sparkle on the other pad, the place forms
// through it, and it thins away; the levers come back down and the pads dim.
export const beam = {
  seconds: 4.2,
  cut: 0.5,
  frame(p, { leaving, parts, room, done }) {
    const own = room?.transporter;
    const here = beside.get(parts);
    if (parts?.column) shimmer(parts.column, 0, 0);
    const t = p * beam.seconds;
    const energy = done ? 0 : ramp(p, 0, 0.16) * (1 - ramp(p, 0.8, 1));
    const levers = done ? 0 : ramp(p, 0.02, 0.2) * (1 - ramp(p, 0.78, 0.96));
    const going = done ? 0 : ramp(p, 0.04, 0.26) * (p < 0.5 ? 1 : 0);
    const coming = done ? 0 : (p >= 0.5 ? 1 : 0) * (1 - ramp(p, 0.62, 0.94));
    const from = leaving ? own?.column : here;
    const to = leaving ? here : own?.column;
    sparkle(from, going, t, 0.4 + 0.6 * ramp(p, 0.06, 0.32));
    sparkle(to, coming, t, 1);
    if (own) {
      own.energy = energy;
      own.beaming = !done;
      // The room's own lamps go down to a third while the beam holds, so that the pads, the emitters
      // and the bay carry the light and the gold reads against the walls; they come back as the
      // place forms round the one arriving.
      own.dark = done ? 0 : ramp(p, 0.02, 0.22) * (1 - ramp(p, 0.68, 0.98));
      if (done) {
        own.armed = -1;
        own.raised = [0, 0, 0];
        own.levels = [0, 0, 0];
      }
      own.sliders?.forEach((knob, i) => {
        knob.position.z = 0.2 - 0.36 * clamp(levers * 1.15 - i * 0.075);
      });
    }
    hangar(parts, energy, levers);
    const fade = done ? 0 : ramp(p, 0.4, 0.49) * (1 - ramp(p, 0.51, 0.62));
    return { fade, tint: '#FFE7B0' };
  },
};
