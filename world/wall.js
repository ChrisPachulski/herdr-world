// The fleet board: a ring hung high over the ship podium, the same board on each of its three
// faces so a whole one faces the owner from anywhere in the hall: a diagram of the machines on
// the left and the most urgent agents on the right. One canvas, redrawn when the fleet changes,
// laid three times round the ring. It grows with the owner's distance from the podium, so it
// reads about as large from the far terrace as from the plaza, its foot held where it hangs.
import { THREE, std, basic, box, cyl, text, fitFont } from '../storyboard/rig.js';
import { glyphRow } from '../storyboard/looks/kit.js';
import { T, FACE, HIGH } from './deck.js';

const TAU = Math.PI * 2;
import { STATE_LABEL, known, nameOf, sinceShort, clock, roster } from './words.js';

const ROWS = 8;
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
    const size = Math.round(R * (hub ? 0.2 : 0.17));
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
  const main = `700 ${Math.round(rowH * 0.5)}px ${FACE}`;
  const small = `500 ${Math.round(rowH * 0.34)}px ${FACE}`;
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
    g.arc(x + 9, base - rowH * 0.2, rowH * 0.16, 0, 7);
    g.fill();
    const name = nameOf(row.agent);
    text(g, name, x + 30, base, { font: fitFont(g, name, w * 0.33, Math.round(rowH * 0.5), FACE, 700), color: ink });
    const place = `${row.machine.short} / ${row.workspace.label}`.toUpperCase();
    text(g, place, x + w * 0.38, base - 2, { font: fitFont(g, place, w * 0.3, Math.round(rowH * 0.34), FACE, 500, 2), color: quiet ? ink : T.wallSub, track: '2px' });
    text(g, STATE_LABEL[row.status], x + w * 0.86, base - 2, { font: `700 ${Math.round(rowH * 0.36)}px ${FACE}`, color: row.status === 'blocked' ? T.alert : ink, align: 'right', track: '2px' });
    text(g, sinceShort(row.agent, now), x + w, base - 2, { font: small, color: ink, align: 'right', track: '1px' });
    i += 1;
  }
  if (shown.length < all.length) {
    const rest = all.slice(shown.length);
    const count = (status) => rest.filter((row) => row.status === status).length;
    const parts = [['blocked', 'NEED YOU'], ['done', 'FINISHED'], ['unknown', 'UNSURE'], ['working', 'WORKING'], ['idle', 'STANDING BY']].filter(([status]) => count(status)).map(([status, label]) => `${count(status)} ${label}`);
    text(g, `+ ${rest.length} MORE  ·  ${parts.join('  ·  ')}`, x + 30, y + i * rowH, { font: small, color: T.wallSub, track: '2px' });
    i += 1;
  }
  for (const machine of dark) {
    const base = y + i * rowH;
    g.fillStyle = T.lineDim;
    g.beginPath();
    g.arc(x + 9, base - rowH * 0.2, rowH * 0.16, 0, 7);
    g.fill();
    text(g, machine.name, x + 30, base, { font: main, color: T.lineDim });
    const said = machine.source === 'none' ? 'NOT SET UP' : machine.lastSeen ? `NO SIGNAL  ·  LAST SEEN ${clock(machine.lastSeen)}` : 'NO SIGNAL';
    text(g, said, x + w, base - 2, { font: `700 ${Math.round(rowH * 0.36)}px ${FACE}`, color: T.lineDim, align: 'right', track: '2px' });
    i += 1;
  }
  if (!all.length && !dark.length) text(g, 'NO AGENTS ARE RUNNING', x + 30, y, { font: main, color: T.wallSub, track: '3px' });
}

// One face of the board, drawn into `g` at the canvas's size.
function drawBoard(g, cw, ch, state, now, live) {
  g.fillStyle = T.wallBg;
  g.fillRect(0, 0, cw, ch);
  g.fillStyle = T.wallScan;
  for (let sy = 0; sy < ch; sy += 5) g.fillRect(0, sy, cw, 2);
  const waiting = roster(state).filter((row) => row.status === 'blocked').length;
  const title = waiting ? 'WHO NEEDS YOU' : 'ALL CAUGHT UP';
  text(g, title, 44, 66, { font: `700 50px ${FACE}`, color: waiting ? T.alert : T.wallInk, track: '6px' });
  g.font = `700 50px ${FACE}`;
  g.letterSpacing = '6px';
  const tw = g.measureText(title).width;
  g.letterSpacing = '0px';
  if (waiting) {
    g.fillStyle = T.alert;
    g.fillRect(44 + tw + 16, 22, waiting > 9 ? 80 : 58, 58);
    text(g, String(waiting), 44 + tw + 16 + (waiting > 9 ? 40 : 29), 68, { font: `700 48px ${FACE}`, color: T.alertInk, align: 'center' });
  }
  const stamp = live ? `LIVE  \u00b7  ${clock(now)}` : `BRIDGE LOST  \u00b7  LAST HEARD ${clock(now)}`;
  text(g, stamp, cw - 44, 64, { font: `700 32px ${FACE}`, color: live ? T.wallSub : T.alert, align: 'right', track: '4px' });
  glyphRow(g, cw - 640, 36, 12, 13, T.lineDim, 11);
  g.fillStyle = T.lineDim;
  g.fillRect(44, 96, cw - 88, 2);
  const R = Math.min((ch - 110) * 0.37, cw * 0.15);
  drawSystem(g, state, 44 + R * 1.3, 104 + (ch - 104) * 0.47, R);
  const lx = 44 + R * 2.85;
  drawList(g, state, now, lx, 158, cw - lx - 50, (ch - 140) / ROWS);
}

// The ring, centred at (x, y, z): `faces` faces round a band `h` metres high, each face as wide
// round as the canvas is to its height, so the board is never stretched. The band leans out at
// the top by `lean` radians, its faces turned a little down to the floor; a dark lining inside,
// a lit rim round the top and the foot, a rib at each seam, and three rods to the roof.
export function createRing(scene, x, y, z, { faces = 3, h = 7.2, lean = 0.24, width = 2304, height = 720, least = 0.6, most = 1.8, seen = 42 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.wrapS = THREE.RepeatWrapping;
  const r = (faces * h * (width / height)) / TAU;   // the band's radius at its middle
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = -Math.PI / faces;            // a whole face, not a seam, toward the plaza's way in (+z)
  scene.add(holder);
  const ring = new THREE.Group();                  // the band, hoops and ribs, scaled from the band's foot
  holder.add(ring);
  const steps = faces * 48;
  const band = (inset) => {
    const rTop = r + Math.sin(lean) * h / 2 - inset;
    const rFoot = r - Math.sin(lean) * h / 2 - inset;
    const tall = Math.cos(lean) * h;
    const geometry = new THREE.CylinderGeometry(rTop, rFoot, tall, steps, 1, true);
    // A cylinder's u grows with the bearing (sin a, cos a), so an eye outside reads it left to
    // right; the board repeated once a face.
    const uv = geometry.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * faces);
    return { geometry, rTop, rFoot, tall };
  };
  const outer = band(0);
  const face = new THREE.Mesh(outer.geometry, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false, side: THREE.FrontSide }));
  ring.add(face);
  const lining = new THREE.Mesh(band(0.08).geometry, basic('#06080C', { fog: false }));  // the screen's back, near black so it recedes
  lining.material.side = THREE.BackSide;
  ring.add(lining);
  const rim = basic(T.trim, { fog: false });
  for (const [radius, at] of [[outer.rTop, outer.tall / 2], [outer.rFoot, -outer.tall / 2]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.02, 0.07, 6, steps), rim);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = at;
    ring.add(hoop);
  }
  const frame = std(T.dark, { rough: 0.5, metal: 0.4 });
  const rods = [];
  for (let k = 0; k < faces; k += 1) {
    const a = (k / faces) * TAU;
    const rib = new THREE.Group();
    rib.rotation.y = a;
    ring.add(rib);
    const bar = box(rib, 0.34, outer.tall + 0.3, 0.3, frame, 0, 0, r + 0.12);
    bar.rotation.x = -lean;
    const rodAt = a + Math.PI / faces;
    rods.push({ rod: cyl(holder, 0.06, 0.06, 1, frame, 0, 0, 0, 6, false), sin: Math.sin(rodAt), cos: Math.cos(rodAt) });
  }
  ring.traverse((part) => { part.castShadow = false; });   // it changes size, so it keeps out of the baked shadows

  const foot = -outer.tall / 2;
  let size = 0;
  let fitted = false;                              // sized for an eye yet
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
    // Ease the ring toward the size `eye` wants, `dt` seconds after the last frame; at once when first called.
    fit(eye, dt) {
      const want = wanted(eye);
      const next = fitted ? size + (want - size) * (1 - Math.exp(-dt * 3)) : want;
      fitted = true;
      if (Math.abs(next - size) > 1e-4) grow(next);
    },
    draw(state, now, live) {
      drawBoard(g, canvas.width, canvas.height, state, now, live);
      texture.needsUpdate = true;
    },
  };
}
