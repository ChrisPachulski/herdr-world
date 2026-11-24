// The fleet wall, high on the hall's wall over the stores door and facing the podium: a diagram
// of the machines on the left and the most urgent agents on the right. One canvas, redrawn when
// the fleet changes.
import { THREE, std, box, cyl, text, fitFont } from '../storyboard/rig.js';
import { glyphRow } from '../storyboard/looks/kit.js';
import { T, FACE, HIGH } from './deck.js';
import { STATE_LABEL, known, nameOf, sinceShort, clock, roster } from './words.js';

const PPM = 56;
const ROWS = 10;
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
    text(g, machine.short, x, y + r + (shown.length > 7 ? 46 : 26), { font: `700 ${Math.round(R * 0.085)}px ${FACE}`, color: machine.online ? T.wallInk : T.lineDim, align: 'center', track: '2px' });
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

// Hung at (x, y, z), `w` by `h` metres, its face turned `turn` about y from facing +z; rods
// carry it from the roof.
export function createWall(scene, x, y, z, w, h, turn = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = w * PPM;
  canvas.height = h * PPM;
  const g = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  holder.rotation.y = turn;
  scene.add(holder);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false }));
  holder.add(face);
  box(holder, w + 0.5, h + 0.5, 0.3, std(T.dark, { rough: 0.5 }), 0, 0, -0.2);
  for (const side of [-0.4, 0.4]) cyl(holder, 0.07, 0.07, HIGH - y - h / 2, std(T.dark), side * w, (HIGH - y + h / 2) / 2, -0.2, 6, false);

  return {
    draw(state, now, live) {
      const cw = canvas.width;
      const ch = canvas.height;
      g.fillStyle = T.wallBg;
      g.fillRect(0, 0, cw, ch);
      g.fillStyle = T.wallScan;
      for (let sy = 0; sy < ch; sy += 5) g.fillRect(0, sy, cw, 2);
      const waiting = roster(state).filter((row) => row.status === 'blocked').length;
      const title = waiting ? 'WHO NEEDS YOU' : 'ALL CAUGHT UP';
      text(g, title, 34, 62, { font: `700 46px ${FACE}`, color: T.wallInk, track: '6px' });
      g.font = `700 46px ${FACE}`;
      g.letterSpacing = '6px';
      const tw = g.measureText(title).width;
      g.letterSpacing = '0px';
      if (waiting) {
        g.fillStyle = T.alert;
        g.fillRect(34 + tw + 16, 20, waiting > 9 ? 76 : 54, 54);
        text(g, String(waiting), 34 + tw + 16 + (waiting > 9 ? 38 : 27), 63, { font: `700 44px ${FACE}`, color: T.alertInk, align: 'center' });
      }
      const stamp = live ? `LIVE  ·  ${clock(now)}` : `BRIDGE LOST  ·  LAST HEARD ${clock(now)}`;
      text(g, stamp, cw - 34, 60, { font: `700 30px ${FACE}`, color: live ? T.wallSub : T.alert, align: 'right', track: '4px' });
      glyphRow(g, cw - 600, 34, 12, 13, T.lineDim, 11);
      g.fillStyle = T.lineDim;
      g.fillRect(34, 90, cw - 68, 2);
      const R = Math.min(ch * 0.33, cw * 0.15);
      drawSystem(g, state, 34 + R * 1.25, 100 + (ch - 100) * 0.5, R);
      const lx = 34 + R * 2.75;
      drawList(g, state, now, lx, 148, cw - lx - 40, (ch - 130) / ROWS);
      texture.needsUpdate = true;
    },
  };
}
