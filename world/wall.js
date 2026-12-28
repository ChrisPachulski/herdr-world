// The fleet board: a ring hung high over the ship podium, the same board on each of its four
// faces so a whole one faces the owner from anywhere in the hall: a diagram of the machines on
// the left and the most urgent agents on the right. One canvas, redrawn when the fleet changes,
// laid three times round the ring. It grows with the owner's distance from the podium, so it
// reads about as large from the far terrace as from the plaza, its foot held where it hangs.
import { THREE, std, basic, cyl, text, fitFont } from '../storyboard/rig.js';
import { displayTexture } from './displays.js';
import { T, FACE, HIGH } from './deck.js';
import { wear } from '../storyboard/wear/wear.js';
import { roundedBox } from '../storyboard/wear/round.js';

const TAU = Math.PI * 2;
import { STATE_LABEL, known, nameOf, sinceShort, clock, roster, darkLine, dayParts } from './words.js';

const ROWS = 6;                                    // few enough that each reads from the floor below
const SPOTS = { hub: [0, 0], 'near-left': [-0.82, 0.34], 'near-right': [0.82, 0.34], 'far-left': [-0.62, -0.6], 'far-right': [0.62, -0.6] };

function drawSystem(g, state, cx, cy, R) {
  g.save();
  g.lineWidth = 2;
  g.strokeStyle = T.lineDim;
  for (const k of [0.5, 1]) {
    g.beginPath();
    g.arc(cx, cy, R * k, 0, 7);
    g.stroke();
  }
  for (const machine of state.machines) {
    const spot = SPOTS[machine.slot];
    if (!spot) continue;
    const hub = machine.slot === 'hub';
    const x = cx + spot[0] * R;
    const y = cy + spot[1] * R;
    const agents = machine.workspaces.flatMap((workspace) => workspace.agents);
    const waiting = agents.some((agent) => agent.status === 'blocked');
    const r = hub ? R * 0.17 : R * 0.12;
    if (!hub) {
      g.setLineDash([6, 6]);
      g.strokeStyle = T.lineDim;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(x, y);
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = T.wallBg;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = !machine.online ? T.lineDim : waiting ? T.alert : T.line;
    if (!machine.online) g.setLineDash([5, 5]);
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.stroke();
    g.setLineDash([]);
    if (waiting) {
      g.beginPath();
      g.arc(x, y, r + 9, 0, 7);
      g.stroke();
    }
    const shown = agents.slice(0, 14);
    shown.forEach((agent, i) => {
      const a = -Math.PI / 2 + (i - (shown.length - 1) / 2) * Math.min(0.5, 5.6 / shown.length);
      g.fillStyle = T.visor[known(agent.status)];
      g.beginPath();
      g.arc(x + Math.cos(a) * (r + 20), y + Math.sin(a) * (r + 20), 5.5, 0, 7);
      g.fill();
    });
    // Its name, large on a dark plate under its circle, so it reads from across the hall.
    const size = Math.round(R * (hub ? 0.24 : 0.2));
    const label = machine.short;
    g.font = `700 ${size}px ${FACE}`;
    g.letterSpacing = '3px';
    const lw = g.measureText(label).width;
    g.letterSpacing = '0px';
    const ly = y + r + (shown.length > 7 ? 30 : 14) + size * 0.5;
    g.fillStyle = 'rgba(7,10,15,0.92)';
    g.fillRect(x - lw / 2 - 10, ly - size * 0.62, lw + 20, size * 1.18);
    if (machine.online) {
      g.fillStyle = waiting ? T.alert : T.line;
      g.fillRect(x - lw / 2 - 10, ly + size * 0.56, lw + 20, 3);
    }
    text(g, label, x, ly + size * 0.36, { font: `700 ${size}px ${FACE}`, color: machine.online ? '#F2F8FF' : T.lineDim, align: 'center', track: '3px' });
  }
  g.restore();
}

function drawList(g, state, now, x, y, w, rowH) {
  const all = roster(state);
  const dark = state.machines.filter((machine) => !machine.online);
  const room = ROWS - dark.length;
  const shown = all.length > room ? all.slice(0, room - 1) : all;
  const main = `700 ${Math.round(rowH * 0.56)}px ${FACE}`;
  const small = `600 ${Math.round(rowH * 0.36)}px ${FACE}`;
  const doing = `700 ${Math.round(rowH * 0.4)}px ${FACE}`;
  let i = 0;
  for (const row of shown) {
    const base = y + i * rowH;
    const quiet = row.status === 'idle';
    if (row.status === 'blocked') {
      g.fillStyle = T.alertWash;
      g.fillRect(x - 10, base - rowH * 0.72, w + 20, rowH * 0.94);
    }
    const ink = quiet ? T.lineDim : T.wallInk;
    g.fillStyle = T.visor[row.status];
    g.beginPath();
    g.arc(x + rowH * 0.16, base - rowH * 0.2, rowH * 0.13, 0, 7);
    g.fill();
    // The session's name, large, and on the right what it is doing and for how long; where it
    // runs is on the diagram beside the list.
    const name = nameOf(row.agent);
    text(g, name, x + rowH * 0.5, base, { font: fitFont(g, name, w * 0.6, Math.round(rowH * 0.56), FACE, 700), color: ink });
    const since = sinceShort(row.agent, now);
    g.font = small;
    g.letterSpacing = '1px';
    const sw = g.measureText(since).width;
    g.letterSpacing = '0px';
    text(g, since, x + w, base - 2, { font: small, color: quiet ? ink : T.wallSub, align: 'right', track: '1px' });
    text(g, STATE_LABEL[row.status], x + w - sw - rowH * 0.35, base - 2, { font: doing, color: row.status === 'blocked' ? T.alert : ink, align: 'right', track: '2px' });
    i += 1;
  }
  if (shown.length < all.length) {
    const rest = all.slice(shown.length);
    const count = (status) => rest.filter((row) => row.status === status).length;
    const parts = [['blocked', 'NEED YOU'], ['done', 'FINISHED'], ['unknown', 'UNSURE'], ['working', 'WORKING'], ['idle', 'STANDING BY']].filter(([status]) => count(status)).map(([status, label]) => `${count(status)} ${label}`);
    text(g, `+ ${rest.length} MORE  ·  ${parts.join('  ·  ')}`, x + rowH * 0.5, y + i * rowH, { font: small, color: T.wallSub, track: '2px' });
    i += 1;
  }
  for (const machine of dark) {
    const base = y + i * rowH;
    g.fillStyle = T.lineDim;
    g.beginPath();
    g.arc(x + rowH * 0.16, base - rowH * 0.2, rowH * 0.13, 0, 7);
    g.fill();
    text(g, machine.name, x + rowH * 0.5, base, { font: main, color: T.lineDim });
    const said = darkLine(machine);
    text(g, said, x + w, base - 2, { font: doing, color: T.lineDim, align: 'right', track: '2px' });
    i += 1;
  }
  if (!all.length && !dark.length) text(g, 'NO AGENTS ARE RUNNING', x + rowH * 0.5, y, { font: main, color: T.wallSub, track: '3px' });
}

// One face of the board, drawn into `g` at the canvas's size.
function drawBoard(g, cw, ch, state, now, live) {
  g.fillStyle = T.wallBg;
  g.fillRect(0, 0, cw, ch);
  g.fillStyle = T.wallScan;
  for (let sy = 0; sy < ch; sy += 5) g.fillRect(0, sy, cw, 2);
  const waiting = roster(state).filter((row) => row.status === 'blocked').length;
  const title = waiting ? 'WHO NEEDS YOU' : 'ALL CAUGHT UP';
  text(g, title, 44, 76, { font: `700 64px ${FACE}`, color: waiting ? T.alert : T.wallInk, track: '6px' });
  g.font = `700 64px ${FACE}`;
  g.letterSpacing = '6px';
  const tw = g.measureText(title).width;
  g.letterSpacing = '0px';
  if (waiting) {
    g.fillStyle = T.alert;
    g.fillRect(44 + tw + 18, 22, waiting > 9 ? 100 : 72, 70);
    text(g, String(waiting), 44 + tw + 18 + (waiting > 9 ? 50 : 36), 76, { font: `700 60px ${FACE}`, color: T.alertInk, align: 'center' });
  }
  const stamp = live ? `LIVE  \u00b7  ${clock(now)}` : `BRIDGE LOST  \u00b7  LAST HEARD ${clock(now)}`;
  text(g, stamp, cw - 44, 74, { font: `700 40px ${FACE}`, color: live ? T.wallSub : T.alert, align: 'right', track: '4px' });
  // Between the title and the clock: today's waits in figures, as small as the room asks.
  const today = dayParts(state.day);
  if (today.length) {
    g.font = `700 40px ${FACE}`;
    g.letterSpacing = '4px';
    const right = cw - 44 - g.measureText(stamp).width - 48;
    g.letterSpacing = '0px';
    const left = 44 + tw + (waiting ? 18 + (waiting > 9 ? 100 : 72) : 0) + 48;
    const said = `TODAY  ${today.join('  \u00b7  ')}`;
    text(g, said, right, 74, { font: fitFont(g, said, right - left, 40, FACE, 700), color: T.wallInk, align: 'right' });
  }
  g.fillStyle = T.lineDim;
  g.fillRect(44, 108, cw - 88, 2);
  const R = Math.min((ch - 110) * 0.37, cw * 0.15);
  drawSystem(g, state, 44 + R * 1.3, 116 + (ch - 116) * 0.47, R);
  const lx = 44 + R * 2.85;
  const rowH = (ch - 150) / ROWS;
  drawList(g, state, now, lx, 128 + rowH * 0.8, cw - lx - 50, rowH);
}

// The steel the hall's hung boards are framed in, worn (storyboard/wear/wear.js) under the hangar's
// own name as its ramps are (deck.js): one material, made once, for the fleet board and the system
// chart (chart.js), each part's shade carried by its corners.
let steel = null;
function boardSteel() {
  steel ??= wear(new THREE.MeshStandardMaterial({ color: '#56616F', vertexColors: true, roughness: 0.55, metalness: 0.35, fog: false }), {
    ship: 'hangar', ahead: 0, chips: 0, mirror: 0, dirt: '#15181D', bare: '#8A929C',
    scale: 0.5, grime: 0.35, relief: 0.15, spread: 0.3, fill: 2, set: 'steel', setScale: 2.4, setStrength: [1.2, 1.1, 1.3],
  });
  return steel;
}

// Parts of a board's steelwork laid into one mesh, so a whole frame is one draw: each part is
// { geometry (loose triangles with their normals), matrix (where it stands, if not where it was
// made), shade (how light its steel is, one number or one a corner) }.
export function steelwork(parts) {
  const laid = { position: [], normal: [], color: [] };
  for (const { geometry, matrix, shade = 1 } of parts) {
    if (matrix) geometry.applyMatrix4(matrix);
    const { position, normal } = geometry.attributes;
    for (const value of position.array) laid.position.push(value);
    for (const value of normal.array) laid.normal.push(value);
    for (let i = 0; i < position.count; i += 1) {
      const light = shade[i] ?? shade;
      laid.color.push(light, light, light);
    }
  }
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(laid)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  return new THREE.Mesh(geometry, boardSteel());
}

// The board's back, seen from inside the ring: plates in two rows round the band, dark joints
// `seam` metres wide between them, facing in.
function backing({ rTop, rFoot, tall }, { plates = 16, seam = 0.05, steps = 12 } = {}) {
  const shade = [];
  const position = [];
  const normal = [];
  const gap = seam / rTop;
  const each = TAU / plates;
  const round = [];                                 // [from, to, whether a joint], the bearings round the band
  for (let k = 0; k < plates; k += 1) {
    round.push([k * each, k * each + gap, true]);
    for (let i = 0; i < steps; i += 1) round.push([0, 1].map((e) => k * each + gap + ((each - gap) * (i + e)) / steps));
  }
  const up = [[-tall / 2, -seam / 2], [-seam / 2, seam / 2, true], [seam / 2, tall / 2]];
  const slope = (rTop - rFoot) / tall;
  const long = Math.hypot(1, slope);
  round.forEach(([a, b, jointed]) => {
    for (const [low, high, across] of up) {
      for (const [bearing, y] of [[a, low], [b, high], [b, low], [a, low], [a, high], [b, high]]) {
        const r = rFoot + (rTop - rFoot) * (y / tall + 0.5);
        position.push(Math.sin(bearing) * r, y, Math.cos(bearing) * r);
        normal.push(-Math.sin(bearing) / long, slope / long, -Math.cos(bearing) / long);
        shade.push(jointed || across ? 0.08 : 0.34);
      }
    }
  });
  const geometry = new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return { geometry, shade };
}

// The ring, centred at (x, y, z): `faces` faces round a band `h` metres high, each face as wide
// round as the canvas is to its height, so the board is never stretched. The band leans out at
// the top by `lean` radians, its faces turned a little down to the floor; dark steel plates inside,
// a lit rim round the top and the foot, a rounded steel rib lying along each seam, and a rod to
// the roof between each two.
export function createRing(scene, x, y, z, { faces = 3, h = 7.2, lean = 0.24, width = 2304, height = 720, least = 0.75, most = 1.8, seen = 40 } = {}) {
  const texture = displayTexture(width, height);
  const g = texture.image.getContext('2d');
  texture.wrapS = THREE.RepeatWrapping;
  const r = (faces * h * (width / height)) / TAU;   // the band's radius at its middle
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = -Math.PI / faces;            // a whole face, not a seam, toward the plaza's way in (+z)
  scene.add(holder);
  const ring = new THREE.Group();                  // the band, hoops and ribs, scaled from the band's foot
  holder.add(ring);
  const steps = faces * 48;
  const outer = { rTop: r + Math.sin(lean) * h / 2, rFoot: r - Math.sin(lean) * h / 2, tall: Math.cos(lean) * h };
  const screen = new THREE.CylinderGeometry(outer.rTop, outer.rFoot, outer.tall, steps, 1, true);
  // A cylinder's u grows with the bearing (sin a, cos a), so an eye outside reads it left to
  // right; the board repeated once a face.
  const uv = screen.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * faces);
  const face = new THREE.Mesh(screen, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false, side: THREE.FrontSide }));
  ring.add(face);
  const frame = [backing({ rTop: outer.rTop - 0.08, rFoot: outer.rFoot - 0.08, tall: outer.tall })];
  const rim = basic(T.trim, { fog: false });
  for (const [radius, at] of [[outer.rTop, outer.tall / 2], [outer.rFoot, -outer.tall / 2]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.02, 0.07, 6, steps), rim);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = at;
    ring.add(hoop);
  }
  const rodSteel = std('#3A424D', { rough: 0.45, metal: 0.4, flat: false });
  const rods = [];
  for (let k = 0; k < faces; k += 1) {
    const a = (k / faces) * TAU;
    const rib = new THREE.Matrix4().makeRotationY(a)
      .multiply(new THREE.Matrix4().makeTranslation(0, 0, r + 0.12))
      .multiply(new THREE.Matrix4().makeRotationX(lean));
    frame.push({ geometry: roundedBox(0.34, outer.tall + 0.3, 0.3, 0.06, 2), matrix: rib });
    const rodAt = a + Math.PI / faces;
    rods.push({ rod: cyl(holder, 0.06, 0.06, 1, rodSteel, 0, 0, 0, 10, false), sin: Math.sin(rodAt), cos: Math.cos(rodAt) });
  }
  ring.add(steelwork(frame));
  ring.traverse((part) => { part.castShadow = false; });   // it changes size, so it keeps out of the baked shadows

  const foot = -outer.tall / 2;
  let size = 0;
  // Set the ring to `scale` of its built size, its foot where it was built, the rods meeting its top.
  function grow(scale) {
    size = scale;
    ring.scale.setScalar(scale);
    ring.position.y = foot - foot * scale;
    const top = foot + outer.tall * scale;
    for (const { rod, sin, cos } of rods) {
      rod.scale.y = Math.max(0.01, HIGH - y - top);
      rod.position.set(sin * outer.rTop * 0.92 * scale, (HIGH - y + top) / 2, cos * outer.rTop * 0.92 * scale);
    }
  }
  const centre = new THREE.Vector3(x, y, z);
  // The size the eye at `eye` wants: in step with its distance from the ring's middle, so the
  // board keeps one size to the eye, held between `least` and `most` of its built size.
  const wanted = (eye) => Math.min(most, Math.max(least, eye.distanceTo(centre) / seen));
  grow(1);

  return {
    radius: r,
    // The ring's group in the scene: the names upright over the hall are drawn behind it (upright.js).
    object: holder,
    // Fit the ring to the same camera position used by both views this frame.
    fit(eye) {
      const next = wanted(eye);
      if (next !== size) grow(next);
    },
    draw(state, now, live) {
      drawBoard(g, width, height, state, now, live);
      texture.needsUpdate = true;
    },
  };
}
