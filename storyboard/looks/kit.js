// Shared pieces for the Outpost family of looks: sky, ground, droids, holograms,
// the fleet wall. Every design here is original; none copies a film's craft or characters.
import { THREE, FLEET, STATE_LABEL, rows, std, basic, box, cyl, ball, sign, glow, text, fitFont, canvasTex, place } from '../rig.js';

export function stars(scene, count, radius, color = '#E6EEFF', size = 2.4, opacity = 0.9) {
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const e = 0.03 + Math.random() * 1.5;
    points.push(Math.cos(a) * Math.cos(e) * radius, Math.sin(e) * radius, Math.sin(a) * Math.cos(e) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color, size, sizeAttenuation: false, fog: false, transparent: true, opacity, toneMapped: false })));
}

// Gradient sky dome. Stops run from 0 at the zenith to 0.5 at the horizon.
export function sky(scene, stops, radius = 2600) {
  const map = canvasTex(8, 1024, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of stops) grad.addColorStop(at, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, w, h);
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 24), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, toneMapped: false, map })));
}

// A wide plain with faint plates and cracks so it does not read as flat colour.
export function plain(scene, base, light, dark, crack = 'rgba(70,96,140,0.28)') {
  const plates = canvasTex(512, 512, (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i += 1) {
      const x = (i * 197) % 512;
      const y = (i * 331) % 512;
      g.fillStyle = i % 2 ? light : dark;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + 90 + ((i * 13) % 80), y + 20 - ((i * 7) % 50));
      g.lineTo(x + 70 + ((i * 17) % 60), y + 90 + ((i * 11) % 50));
      g.lineTo(x - 20, y + 60 + ((i * 5) % 40));
      g.closePath();
      g.fill();
    }
    g.strokeStyle = crack;
    g.lineWidth = 2;
    for (let i = 0; i < 9; i += 1) {
      g.beginPath();
      g.moveTo((i * 113) % 512, (i * 71) % 512);
      g.lineTo((i * 113 + 140) % 512, (i * 71 + 60 + i * 9) % 512);
      g.stroke();
    }
  });
  plates.wrapS = THREE.RepeatWrapping;
  plates.wrapT = THREE.RepeatWrapping;
  plates.repeat.set(110, 110);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: plates, roughness: 0.82 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

export function peaks(scene, color, count, near, spread, low, high) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const d = near + ((i * 53) % spread);
    const h = low + ((i * 37) % high);
    const peak = cyl(scene, 0, 60 + ((i * 29) % 70), h, std(color, { rough: 0.95 }), Math.cos(a) * d, h / 2, Math.sin(a) * d, 5, false);
    peak.rotation.y = i;
  }
}

// A made-up angular script used as decoration beside real labels.
export function glyphRow(g, x, y, count, size, color, seed = 7) {
  g.save();
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = Math.max(1.5, size * 0.15);
  g.lineCap = 'square';
  let k = seed;
  const rnd = () => {
    k = (k * 1103515245 + 12345) % 2147483647;
    return k / 2147483647;
  };
  for (let i = 0; i < count; i += 1) {
    const ox = x + i * size * 1.3;
    const strokes = 2 + Math.floor(rnd() * 2);
    for (let j = 0; j < strokes; j += 1) {
      const across = rnd() > 0.5;
      const at = Math.floor(rnd() * 3) / 2;
      const from = rnd() > 0.5 ? 0 : 0.5;
      g.beginPath();
      if (across) {
        g.moveTo(ox + from * size, y + at * size);
        g.lineTo(ox + (from + 0.5) * size, y + at * size);
      } else {
        g.moveTo(ox + at * size, y + from * size);
        g.lineTo(ox + at * size, y + (from + 0.5) * size);
      }
      g.stroke();
    }
    if (rnd() > 0.6) g.fillRect(ox + size * 0.38, y + size * 0.38, size * 0.24, size * 0.24);
  }
  g.restore();
}

export function questionPanel(row, t) {
  return (g, w) => {
    const k = w / 640;
    g.scale(k, k);
    g.fillStyle = t.holoFill;
    g.fillRect(0, 0, 640, 330);
    g.fillStyle = t.holoScan;
    for (let y = 0; y < 330; y += 6) g.fillRect(0, y, 640, 2);
    g.strokeStyle = t.holo;
    g.lineWidth = 5;
    g.strokeRect(5, 5, 630, 320);
    g.fillStyle = t.alert;
    g.fillRect(18, 18, 604, 62);
    text(g, 'NEEDS YOU', 34, 64, { font: `700 40px ${t.family}`, color: t.alertInk, track: '6px' });
    text(g, `WAITED ${row.agent.since.toUpperCase()}`, 606, 62, { font: `700 28px ${t.family}`, color: t.alertInk, align: 'right', track: '3px' });
    text(g, row.agent.name, 30, 134, { font: `700 46px ${t.family}`, color: '#FFFFFF' });
    text(g, `${row.machine.name} / ${row.workspace.name}`.toUpperCase(), 610, 130, { font: `500 20px ${t.family}`, color: t.holo, align: 'right', track: '3px' });
    g.fillStyle = t.holo;
    g.fillRect(30, 152, 580, 2);
    text(g, row.agent.question, 30, 204, { font: `500 36px ${t.family}`, color: '#FFFFFF' });
    let x = 30;
    row.agent.options.forEach((option, i) => {
      g.strokeStyle = t.holo;
      g.lineWidth = 3;
      g.strokeRect(x, 232, 44, 52);
      text(g, String(i + 1), x + 22, 273, { font: `700 36px ${t.family}`, color: t.holo, align: 'center' });
      g.font = `500 24px ${t.family}`;
      text(g, option, x + 56, 268, { font: `500 24px ${t.family}`, color: '#FFFFFF' });
      x += 56 + g.measureText(option).width + 30;
    });
    glyphRow(g, 30, 300, 22, 10, t.holo, 3);
  };
}

// A flickering projection above a waiting droid: panel, emitter puck, light cone, beacon.
export function hologram(scene, row, x, z, t, o = {}) {
  const y = o.y ?? 5.5;
  const w = 6.4;
  const h = 3.3;
  const px = x - 0.4;
  sign(scene, w, h, questionPanel(row, t), { x: px, y, z: z + 0.2, ppm: 130, transparent: true, fog: false, double: true });
  glow(scene, t.holo, 12, px, y, z - 0.2, 0.25);
  cyl(scene, 0.45, 0.55, 0.22, std(t.dark), px, 0.11, z + 1.5, 12);
  cyl(scene, 0.3, 0.3, 0.06, basic(t.holo, { fog: false }), px, 0.25, z + 1.5, 12, false);
  glow(scene, t.holo, 2.2, px, 0.4, z + 1.5, 0.9);
  const rise = y - h / 2 - 0.3;
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.46, 0.2, rise, 24, 1, true), basic(t.holo, { additive: true, opacity: 0.085, side: THREE.DoubleSide, fog: false }));
  cone.position.set(px, 0.3 + rise / 2, z + 0.85);
  scene.add(cone);
  if (o.beam !== false) {
    cyl(scene, 0.35, 0.35, 260, basic(t.beam ?? t.holo, { additive: true, opacity: 0.2, fog: false }), x, 133, z, 12, false);
    cyl(scene, 1.3, 1.3, 260, basic(t.beam ?? t.holo, { additive: true, opacity: 0.05, fog: false }), x, 133, z, 12, false);
  }
}

// Two droid builds: a tracked utility droid and a tall two-legged sentinel.
export function droid(scene, x, z, agent, t, y = 0) {
  const hull = std(t.hull, { rough: 0.6 });
  const dark = std(t.dark, { rough: 0.7 });
  const trim = std(t.trim, { rough: 0.6 });
  const eye = t.visor[agent.state];
  const lit = agent.state !== 'idle';
  if (t.droid === 'sentinel') {
    for (const side of [-0.26, 0.26]) box(scene, 0.24, 1.15, 0.3, dark, x + side, y + 0.58, z);
    box(scene, 0.86, 1.25, 0.52, hull, x, y + 1.78, z);
    box(scene, 0.9, 0.16, 0.56, trim, x, y + 1.3, z);
    for (const side of [-0.6, 0.6]) {
      box(scene, 0.34, 0.3, 0.6, dark, x + side, y + 2.28, z);
      box(scene, 0.16, 1.0, 0.2, hull, x + side, y + 1.62, z + (agent.state === 'working' ? 0.22 : 0));
    }
    box(scene, 0.62, 0.42, 0.62, hull, x, y + 2.72, z);
    box(scene, 0.5, 0.1, 0.08, basic(eye, { fog: false }), x, y + 2.74, z + 0.32, false);
    if (lit) glow(scene, eye, agent.state === 'blocked' ? 3.2 : 1.5, x, y + 2.74, z + 0.5, 0.9);
    return;
  }
  for (const side of [-0.52, 0.52]) box(scene, 0.34, 0.42, 1.5, dark, x + side, y + 0.21, z);
  cyl(scene, 0.62, 0.7, 1.15, hull, x, y + 1.0, z, 8);
  cyl(scene, 0.66, 0.66, 0.14, trim, x, y + 0.62, z, 8);
  box(scene, 0.42, 0.34, 0.06, trim, x, y + 1.15, z + 0.64, false);
  cyl(scene, 0.5, 0.56, 0.3, hull, x, y + 1.74, z, 8);
  cyl(scene, 0.06, 0.06, 0.62, dark, x + 0.18, y + 2.18, z, 6);
  box(scene, 0.36, 0.26, 0.34, dark, x + 0.18, y + 2.56, z + 0.04);
  box(scene, 0.24, 0.14, 0.06, basic(eye, { fog: false }), x + 0.18, y + 2.56, z + 0.23, false);
  if (lit) glow(scene, eye, agent.state === 'blocked' ? 3.2 : 1.5, x + 0.18, y + 2.56, z + 0.4, 0.9);
  box(scene, 0.14, 0.14, 0.7, dark, x - 0.74, y + 1.1, z + (agent.state === 'working' ? 0.45 : 0.1));
  if (agent.state === 'working') glow(scene, '#FFB060', 1.2, x - 0.74, y + 1.05, z + 0.95, 0.9);
  if (agent.state === 'done') glow(scene, t.visor.done, 1.1, x + 0.18, y + 3.0, z, 1);
}

export function nameMast(scene, x, z, label, lit, t, height = 17) {
  cyl(scene, 0.16, 0.24, height, std(t.dark, { rough: 0.6 }), x, height / 2, z, 8);
  if (lit) {
    ball(scene, 0.3, basic(t.mastLamp, { fog: false }), x, height + 0.2, z, 10, 8, false);
    glow(scene, t.mastLamp, 6, x, height + 0.2, z, 1);
  }
  const w = label.length * 0.95 + 1.8;
  box(scene, w + 0.3, 2.5, 0.2, std(t.dark, { rough: 0.6 }), x, height - 3.8, z + 0.36);
  sign(scene, w, 2.2, (g, cw, ch) => {
    g.fillStyle = t.signBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = lit ? t.trim : '#4A4F5A';
    g.fillRect(0, 0, cw, ch * 0.1);
    text(g, label, cw / 2, ch * 0.66, { font: fitFont(g, label, cw * 0.9, Math.round(ch * 0.5), t.family, 700, 5), color: lit ? '#FFFFFF' : '#5A6272', align: 'center', track: '5px' });
    glyphRow(g, cw * 0.08, ch * 0.78, Math.floor(cw / 16), 8, lit ? t.trim : '#4A4F5A', label.length);
  }, { x, y: height - 3.8, z: z + 0.48, ppm: 46, fog: false });
}

// A workspace dome with a labelled doorway.
export function pod(scene, x, z, r, workspace, lit, t) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), std(lit ? t.hull : '#7F8DA6', { rough: 0.65 }));
  place(scene, dome, x, 0.9, z);
  cyl(scene, r + 0.25, r + 0.45, 0.9, std(t.dark, { rough: 0.7 }), x, 0.45, z, 12);
  cyl(scene, r + 0.3, r + 0.3, 0.26, std(lit ? t.trim : '#6A6F7A', { rough: 0.6 }), x, 1.02, z, 12);
  box(scene, 2.3, 2.7, 0.8, std(t.dark, { rough: 0.6 }), x, 1.35, z + r - 0.1);
  if (!lit || !workspace) return;
  box(scene, 1.5, 2.0, 0.1, basic(t.door, { fog: false }), x, 1.1, z + r + 0.32, false);
  glow(scene, t.door, 5, x, 1.4, z + r + 0.8, 0.4);
  sign(scene, 4.6, 0.8, (g, w, h) => {
    g.fillStyle = t.signBg;
    g.fillRect(0, 0, w, h);
    const label = workspace.name.toUpperCase();
    text(g, label, w / 2, h * 0.72, { font: fitFont(g, label, w * 0.9, Math.round(h * 0.62), t.family, 700, 3), color: '#FFFFFF', align: 'center', track: '3px' });
  }, { x, y: 3.25, z: z + r + 0.36, ppm: 60, fog: false });
}

// Fleet diagram in line art: the hub in the middle, the other machines round it.
export function drawSystem(g, cx, cy, R, t) {
  const spots = { tower: [0, 0], studio: [-0.82, 0.3], laptop: [0.82, 0.3], homelab: [-0.6, -0.62], buildbox: [0.6, -0.62] };
  g.save();
  g.lineWidth = 2;
  g.strokeStyle = t.lineDim;
  for (const k of [0.5, 1]) {
    g.beginPath();
    g.arc(cx, cy, R * k, 0, 7);
    g.stroke();
  }
  for (const machine of FLEET) {
    const [sx, sy] = spots[machine.id];
    const x = cx + sx * R;
    const y = cy + sy * R;
    const agents = machine.workspaces.flatMap((workspace) => workspace.agents);
    const waiting = agents.some((agent) => agent.state === 'blocked');
    const r = machine.hub ? R * 0.17 : R * 0.12;
    if (!machine.hub) {
      g.setLineDash([6, 6]);
      g.strokeStyle = t.lineDim;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(x, y);
      g.stroke();
      g.setLineDash([]);
    }
    g.fillStyle = t.wallBg;
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = machine.offline ? t.lineDim : waiting ? t.alert : t.line;
    if (machine.offline) g.setLineDash([5, 5]);
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.stroke();
    g.setLineDash([]);
    if (waiting) {
      g.beginPath();
      g.arc(x, y, r + 9, 0, 7);
      g.stroke();
    }
    agents.forEach((agent, i) => {
      const a = -Math.PI / 2 + (i - (agents.length - 1) / 2) * 0.62;
      g.fillStyle = t.visor[agent.state];
      g.beginPath();
      g.arc(x + Math.cos(a) * (r + 20), y + Math.sin(a) * (r + 20), 6.5, 0, 7);
      g.fill();
    });
    text(g, machine.short, x, y + r + 24, { font: `700 ${Math.round(R * 0.085)}px ${t.family}`, color: machine.offline ? t.lineDim : t.wallInk, align: 'center', track: '2px' });
  }
  g.restore();
}

export function drawList(g, x, y, w, rowH, t, max = 9) {
  const list = rows();
  const shown = [...list.filter((r) => r.agent.state !== 'offline').slice(0, max - 1), ...list.filter((r) => r.agent.state === 'offline')];
  shown.forEach((row, i) => {
    const base = y + i * rowH;
    const state = row.agent.state;
    if (state === 'blocked') {
      g.fillStyle = t.alertWash;
      g.fillRect(x - 10, base - rowH * 0.72, w + 20, rowH * 0.94);
    }
    const ink = state === 'idle' || state === 'offline' ? t.lineDim : t.wallInk;
    g.fillStyle = state === 'offline' ? t.lineDim : t.visor[state];
    g.beginPath();
    g.arc(x + 9, base - rowH * 0.2, rowH * 0.16, 0, 7);
    g.fill();
    const main = `700 ${Math.round(rowH * 0.5)}px ${t.family}`;
    const small = `500 ${Math.round(rowH * 0.34)}px ${t.family}`;
    text(g, state === 'offline' ? row.machine.name : row.agent.name, x + 30, base, { font: main, color: ink });
    text(g, state === 'offline' ? '' : `${row.machine.short} / ${row.workspace.name}`.toUpperCase(), x + w * 0.36, base - 2, { font: small, color: t.lineDim === ink ? ink : t.wallSub, track: '2px' });
    text(g, state === 'offline' ? 'NO SIGNAL' : STATE_LABEL[state], x + w * 0.86, base - 2, { font: `700 ${Math.round(rowH * 0.36)}px ${t.family}`, color: state === 'blocked' ? t.alert : ink, align: 'right', track: '2px' });
    text(g, row.agent.since.toUpperCase(), x + w, base - 2, { font: small, color: ink, align: 'right', track: '1px' });
  });
}

// The fleet wall: a slab with the diagram on the left and the list on the right.
export function wall(scene, x, y, z, w, h, t, o = {}) {
  box(scene, w + 0.5, h + 0.5, 0.3, std(t.dark, { rough: 0.5 }), x, y, z - 0.2);
  sign(scene, w, h, (g, cw, ch) => {
    g.fillStyle = t.wallBg;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = t.wallScan;
    for (let sy = 0; sy < ch; sy += 5) g.fillRect(0, sy, cw, 2);
    const title = o.title ?? 'WHO NEEDS YOU';
    text(g, title, 34, 62, { font: `700 46px ${t.family}`, color: t.wallInk, track: '6px' });
    g.font = `700 46px ${t.family}`;
    g.letterSpacing = '6px';
    const tw = g.measureText(title).width;
    g.letterSpacing = '0px';
    g.fillStyle = t.alert;
    g.fillRect(34 + tw + 16, 20, 54, 54);
    text(g, '1', 34 + tw + 43, 63, { font: `700 44px ${t.family}`, color: t.alertInk, align: 'center' });
    glyphRow(g, cw - 330, 34, 20, 13, t.lineDim, 11);
    g.fillStyle = t.lineDim;
    g.fillRect(34, 90, cw - 68, 2);
    const R = Math.min(ch * 0.33, cw * 0.15);
    drawSystem(g, 34 + R * 1.25, 100 + (ch - 100) * 0.52, R, t);
    const lx = 34 + R * 2.75;
    drawList(g, lx, 148, cw - lx - 40, (ch - 130) / 9, t, 9);
  }, { x, y, z, ppm: o.ppm ?? 76, fog: false, ry: o.ry ?? 0 });
  for (const side of [-0.42, 0.42]) cyl(scene, 0.12, 0.12, y - h / 2, std(t.dark), x + side * w, (y - h / 2) / 2, z - 0.2, 6);
}

// An armoured moon-station of our own design: faceted hull, a docking belt of lights, a spire.
export function station(scene, x, y, z, r) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.z = 0.22;
  scene.add(group);
  const hull = new THREE.MeshStandardMaterial({ color: '#59606B', roughness: 0.95, flatShading: true, fog: false });
  group.add(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 4), hull));
  const belt = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.035, 6, 72), new THREE.MeshStandardMaterial({ color: '#3B4049', roughness: 0.9, flatShading: true, fog: false }));
  belt.rotation.x = Math.PI / 2;
  group.add(belt);
  for (let i = 0; i < 44; i += 1) {
    const a = (i / 44) * Math.PI * 2;
    glow(group, i % 4 ? '#FFE7B0' : '#FF5A4A', r * 0.075, Math.cos(a) * r * 1.09, 0, Math.sin(a) * r * 1.09, 0.95);
  }
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.012, r * 0.03, r * 0.5, 6), hull);
  spire.position.set(0, r * 1.2, 0);
  group.add(spire);
  const windows = [];
  for (let i = 0; i < 520; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const e = (Math.random() - 0.5) * Math.PI * 0.9;
    windows.push(Math.cos(a) * Math.cos(e) * r * 1.003, Math.sin(e) * r * 1.003, Math.sin(a) * Math.cos(e) * r * 1.003);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(windows, 3));
  group.add(new THREE.Points(geometry, new THREE.PointsMaterial({ color: '#FFE2A8', size: 1.7, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8, toneMapped: false })));
  return group;
}

// Reflections of lamps on a glossy floor or water, re-aimed at the camera per frame.
export function streakSet(scene) {
  const meshes = [];
  const map = canvasTex(32, 256, (g) => {
    const along = g.createLinearGradient(0, 0, 0, 256);
    along.addColorStop(0, 'rgba(255,255,255,0)');
    along.addColorStop(0.2, 'rgba(255,255,255,0.9)');
    along.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = along;
    g.fillRect(0, 0, 32, 256);
    g.globalCompositeOperation = 'destination-in';
    const across = g.createLinearGradient(0, 0, 32, 0);
    across.addColorStop(0, 'rgba(255,255,255,0)');
    across.addColorStop(0.5, 'rgba(255,255,255,1)');
    across.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = across;
    g.fillRect(0, 0, 32, 256);
  });
  return {
    add(x, z, color, length, opacity = 0.5, width = 2.4) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
      mesh.rotation.order = 'YXZ';
      mesh.rotation.x = -Math.PI / 2;
      mesh.userData = { x, z, length };
      scene.add(mesh);
      meshes.push(mesh);
    },
    aim(camera) {
      for (const mesh of meshes) {
        const { x, z, length } = mesh.userData;
        const dx = camera.position.x - x;
        const dz = camera.position.z - z;
        const d = Math.hypot(dx, dz) || 1;
        mesh.rotation.y = Math.atan2(dx / d, dz / d);
        mesh.position.set(x + (dx / d) * (length / 2 + 0.6), 0.03, z + (dz / d) * (length / 2 + 0.6));
      }
    },
  };
}

// Lay out a machine's workspaces as pods with their droids; reports where a waiting droid stands.
export function settle(scene, machine, cx, cz, r, t, o = {}) {
  const lit = !machine.offline;
  const count = Math.max(machine.workspaces.length, lit ? 1 : 2);
  const flip = cx > 0;
  let waitingAt = null;
  for (let i = 0; i < count; i += 1) {
    const workspace = machine.workspaces[i] || null;
    const gap = o.gap ?? r * 2.9;
    const inward = cx > 0 ? -1 : cx < 0 ? 1 : -1;    // first workspace sits nearest the hub
    const dx = cx + inward * ((count - 1) / 2 - i) * gap;
    const dz = cz + (o.stagger && i % 2 ? -r * 0.9 : 0);
    (o.pod ?? pod)(scene, dx, dz, r, workspace, lit, t);
    if (!lit || !workspace) continue;
    workspace.agents.forEach((agent, a) => {
      const bx = dx + (flip ? -1 : 1) * (2.6 + a * 2.5);
      const bz = dz + r + 2.6;
      droid(scene, bx, bz, agent, t);
      if (agent.state === 'blocked') waitingAt = { x: bx, z: bz };
    });
  }
  return waitingAt;
}
