// The Kelvin transporter chamber and the glazed 3110 operator booth on Deck 6.
// boarding.js supplies the independently addressed beam columns and the transfer.
import { THREE, std, basic, box, place, sign, glow, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { hash, LIGHTS } from './hull.js';
import { KELVIN, TRANSPORTER } from './plan.js';
import { circuitBeams, roomBeams } from './boarding.js';
import { fill, occlude, palette, reflect, surroundings, wear } from '../../../storyboard/shipkit.js';
import { join, made, markOf } from '../fixed.js';
import { STATE, WORD, FACE, EMPTY, ranked, sessionKey, alarm, alertPanel, flash, found, findable, hitBox, mirrorRoom, roundedBox, smoothed } from './kit.js';

const { X, Y, Z, HX, RISE, HIGH, NOOK_HIGH, DISC, HUB, BAY, BOOTH, boothWall, DESK, DOOR, POCKET, CHAIR, LOCKER, ARMED, CIRCUITS, CASES, SIX, CORRIDOR, z1 } = TRANSPORTER;
export const DOORWAY = TRANSPORTER.DOORWAY;
export const { AREAS, DOORWAYS } = TRANSPORTER;

const smooth = (p) => p * p * (3 - 2 * p);
const clamp = (v) => Math.min(1, Math.max(0, v));
const bump = (p) => Math.sin(Math.PI * clamp(p));

///////////////
// Building
///////////////

// A box with its edges eased to `r`, so they catch the light. Slivers, glass and lamps keep plain
// edges: nothing would show on them.
function eased(material, w, h, d, r = 0.012, steps = 1) {
  const thin = Math.min(w, h, d);
  if (thin < 0.018 || !material.isMeshStandardMaterial) return new THREE.BoxGeometry(w, h, d);
  return roundedBox(w, h, d, Math.min(r, thin * 0.4), steps);
}
const block = (parent, w, h, d, material, x, y, z, r, steps) =>
  place(parent, new THREE.Mesh(eased(material, w, h, d, r, steps), material), x, y, z, false);

// Static parts that share a material are gathered and drawn as one mesh, so the room costs a few
// draw calls, not hundreds. add() takes a geometry and where it goes in the zone, and how turned.
function heap() {
  const lots = new Map();
  const at = new THREE.Matrix4();
  const turn = new THREE.Euler();
  const placed = ({ geometry: given, to: [x, y, z, rx, ry, rz] }) => {
    const geometry = made(given);
    at.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(turn.set(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    return (geometry.index ? geometry.toNonIndexed() : geometry).applyMatrix4(at);
  };
  const joined = (pieces) => {
    const parts = pieces.map(placed);
    const total = parts.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const merged = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const size = name === 'uv' ? 2 : 3;
      const data = new Float32Array(total * size);
      let offset = 0;
      for (const g of parts) {
        if (g.attributes[name]) data.set(g.attributes[name].array, offset);   // an eased box has no uv: only a plain face carries a picture
        offset += g.attributes.position.count * size;
      }
      merged.setAttribute(name, new THREE.BufferAttribute(data, size));
    }
    return merged;
  };
  return {
    add(material, geometry, x, y, z, rx = 0, ry = 0, rz = 0) {
      if (!lots.has(material)) lots.set(material, []);
      lots.get(material).push({ geometry, to: [x, y, z, rx, ry, rz] });
    },
    box(material, w, h, d, x, y, z, rx, ry, rz, r, steps) {
      this.add(material, () => eased(material, w, h, d, r, steps), x, y, z, rx, ry, rz);
    },
    // A plain slab, for what meets its neighbours edge to edge: walls, floors, ceilings.
    slab(material, w, h, d, x, y, z, rx, ry, rz) {
      this.add(material, () => new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz);
    },
    into(zone) {
      const lists = [...lots.values()];
      const pieces = lists.flat();
      const geometries = join({ finishes: lots.size, pieces: pieces.length, mark: pieces.reduce((sum, { to }) => markOf(to, sum), 0) }, () => lists.map(joined));
      [...lots.keys()].forEach((material, i) => {
        geometries[i].computeBoundingSphere();
        const mesh = new THREE.Mesh(geometries[i], material);
        mesh.matrixAutoUpdate = false;
        zone.add(mesh);
      });
    },
  };
}

const TAU = Math.PI * 2;
const DAIS = KELVIN.transporter.dais.radius;
const point = (a, r, y) => [X + r * Math.sin(a), Y + y, HUB + r * Math.cos(a)];
const lathe = (profile, sides = 40) => smoothed(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides), 0.6);

// An ordinary finish: lit by the room's lamps and its fill (worn), never from within.
function satin(color, rough = 0.44, metal = 0.08) {
  return std(color, { rough, metal, flat: false });
}

// A wall's face: panels with eased edges and a fine joint between them, standing in the plane the
// plain wall had. `along` is the axis it runs on from a to b, `face` where it stands on the other
// and `into` the way behind it.
function panelled(pile, material, along, face, into, a, b, low = 0, high = HIGH) {
  const count = Math.max(1, Math.round((b - a) / 1.2));
  const wide = (b - a) / count;
  const rows = low < 0.94 ? [[low, 0.94], [0.94, high]] : [[low, high]];
  const deep = face + into * 0.02;
  for (let i = 0; i < count; i += 1) {
    const mid = a + (i + 0.5) * wide;
    for (const [y0, y1] of rows) {
      const y = Y + (y0 + y1) / 2;
      if (along === 'x') pile.box(material, wide - 0.004, y1 - y0 - 0.004, 0.04, mid, y, deep, 0, 0, 0, 0.012);
      else pile.box(material, 0.04, y1 - y0 - 0.004, wide - 0.004, deep, y, mid, 0, 0, 0, 0.012);
    }
  }
}

function frostFace(pen, w, h) {
  const cross = pen.createLinearGradient(0, 0, w, 0);
  cross.addColorStop(0, '#B9D7D8');
  cross.addColorStop(0.09, '#86AAAD');
  cross.addColorStop(0.57, '#466067');
  cross.addColorStop(0.86, '#263D44');
  cross.addColorStop(1, '#A8CACF');
  pen.fillStyle = cross;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < w; i += 3) {
    pen.fillStyle = i % 9 ? 'rgba(216,247,246,0.13)' : 'rgba(20,46,52,0.4)';
    pen.fillRect(i, 0, 1, h);
  }
  const height = pen.createLinearGradient(0, 0, 0, h);
  height.addColorStop(0, 'rgba(234,250,251,0.43)');
  height.addColorStop(0.58, 'rgba(57,107,119,0.06)');
  height.addColorStop(1, 'rgba(89,64,102,0.35)');
  pen.fillStyle = height;
  pen.fillRect(0, 0, w, h);
  for (let y = 2; y < h; y += 4) {
    pen.fillStyle = y % 8 === 2 ? 'rgba(181,219,222,0.16)' : 'rgba(22,43,57,0.13)';
    pen.fillRect(0, y, w, 1);
  }
}

function slattedLamp(pen, w, h) {
  pen.fillStyle = '#8297A2';
  pen.fillRect(0, 0, w, h);
  for (let y = 2; y < h; y += 6) {
    pen.fillStyle = y < h * 0.75 ? '#D5EAF5' : '#BCD3DF';
    pen.fillRect(0, y, w, 2);
    pen.fillStyle = '#F7FFFF';
    for (let x = (y % 4) * 2; x < w; x += 14) pen.fillRect(x, y, 10, 2);
  }
}

// The lit cover of a bay's lamp: brightest down its middle, fading toward its edges and ends.
function tubeFace(pen, w, h) {
  pen.fillStyle = '#E9F3F0';
  pen.fillRect(0, 0, w, h);
  for (const [x, y] of [[w, 0], [0, h]]) {
    const edge = pen.createLinearGradient(0, 0, x, y);
    const near = x ? 0.3 : 0.05;
    edge.addColorStop(0, 'rgba(112,156,166,0.62)');
    edge.addColorStop(near, 'rgba(112,156,166,0)');
    edge.addColorStop(1 - near, 'rgba(112,156,166,0)');
    edge.addColorStop(1, 'rgba(112,156,166,0.62)');
    pen.fillStyle = edge;
    pen.fillRect(0, 0, w, h);
  }
}

function padSurface(pen, w, h) {
  for (let x = 0; x < w; x += 4) {
    pen.fillStyle = x % 16 === 0 ? '#9BBECC' : '#C6DEE6';
    pen.fillRect(x, 0, 4, h);
    pen.fillStyle = '#F1FAFD';
    pen.fillRect(x + 1, 0, 1, h);
  }
}

function crownFace(pen, w, h) {
  pen.fillStyle = '#343D43';
  pen.fillRect(0, 0, w, h);
  const width = w / 12;
  for (let i = 0; i < 12; i += 1) {
    const x = i * width;
    pen.fillStyle = '#71807F';
    pen.fillRect(x, 0, width * 0.13, h);
    for (let y = 2; y < h; y += 7) {
      pen.fillStyle = '#5B6767';
      pen.fillRect(x + width * 0.23, y, width * 0.66, 2);
      pen.fillStyle = '#20292C';
      pen.fillRect(x + width * 0.20, y + 2, width * 0.70, 3);
    }
  }
}

function buildChamber(zone, pile, m) {
  const { black, deck, floor, roof, steel, trim } = m;
  const floorBand = basic('#FFFFFF');
  floorBand.map = canvasTex(1024, 32, slattedLamp);
  floorBand.map.wrapS = THREE.RepeatWrapping;
  floorBand.map.repeat.x = 2;
  const frost = basic('#FFFFFF');
  frost.map = canvasTex(96, 256, frostFace);
  const cup = satin('#D5DDD9');
  const lensTex = canvasTex(192, 48, padSurface);
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#B7DDE0', roughness: 0.14, metalness: 0.07, clearcoat: 0.85, clearcoatRoughness: 0.09,
    emissive: '#74A3AB', emissiveIntensity: 0.24, transparent: true, opacity: 0.49, depthWrite: false,
  });
  const reflector = std('#6D929B', { rough: 0.23, metal: 0.45, flat: false });
  const diffuser = basic('#FFFFFF');
  diffuser.map = canvasTex(64, 512, tubeFace);
  const daisShape = lathe([[0, 0], [DAIS - 0.06, 0], [DAIS, 0.035], [DAIS, RISE - 0.035], [DAIS - 0.025, RISE], [0, RISE]], 112);
  pile.add(deck, daisShape, X, Y, HUB);
  pile.add(black, () => lathe([[DAIS - 0.02, 0.017], [DAIS + 0.045, 0.026], [DAIS + 0.072, 0.009]], 112), X, Y, HUB);
  pile.add(floorBand, () => new THREE.CylinderGeometry(DAIS + 0.003, DAIS + 0.003, 0.104, 112, 1, true), X, Y + 0.084, HUB);
  pile.add(steel, () => lathe([[DAIS, RISE - 0.034], [DAIS, RISE - 0.023], [DAIS - 0.025, RISE - 0.012]], 112), X, Y, HUB);
  pile.add(floor, () => new THREE.CylinderGeometry(BAY.r + 0.01, BAY.r + 0.01, 0.04, 64), X, Y - 0.021, HUB);
  pile.add(roof, () => new THREE.CylinderGeometry(BAY.r, BAY.r, 0.14, 64), X, Y + HIGH - 0.035, HUB);

  const bays = 13;
  const arc = TAU - 2 * BAY.opening;
  const pitch = arc / bays;
  for (let i = 0; i < bays; i += 1) {
    const a = BAY.opening + (i + 0.5) * pitch;
    const width = 2 * BAY.r * Math.sin(pitch / 2);
    const chord = BAY.r * Math.cos(pitch / 2);
    const face = (mat, w, h, depth, across, y, r, edge, steps) => {
      const [x, vy, z] = point(a, r, y);
      pile.box(mat, w, h, depth, x + across * Math.cos(a), vy, z - across * Math.sin(a), 0, a, 0, edge, steps);
    };
    const [backX, backY, backZ] = point(a, chord + 0.055, 1.48);
    pile.slab(black, width + 0.005, 2.96, 0.14, backX, backY, backZ, 0, a);
    face(trim, width + 0.015, 0.18, 0.31, 0, 2.63, chord - 0.09, 0.026, 2);
    face(black, width + 0.012, 0.27, 0.22, 0, 0.15, chord - 0.035);
    face(steel, 0.035, 2.12, 0.075, width * 0.47, 1.36, chord - 0.07);
    face(steel, width * 0.78, 0.031, 0.13, -width * 0.03, 0.302, chord - 0.073);
    const [px, py, pz] = point(a, chord - 0.019, 1.38);
    const panelAcross = -width * 0.02;
    pile.add(frost, () => new THREE.PlaneGeometry(width * 0.73, 2.13), px + panelAcross * Math.cos(a), py, pz - panelAcross * Math.sin(a), 0, a + Math.PI);
    face(diffuser, width * 0.32, 1.95, 0.016, -width * 0.26, 1.38, chord - 0.032);
    face(trim, 0.032, 0.16, 0.37, width * 0.35, 2.53, chord - 0.13);
    face(m.blue, 0.034, 0.133, 0.012, width * 0.33, 0.15, chord - 0.149);
  }

  // The ring of cooling louvres sits between two raised shoulders of the canopy.
  pile.add(steel, () => lathe([[2.48, 2.76], [2.45, 2.72], [2.3, 2.72], [2.22, 2.78], [2.16, 2.92]], 96), X, Y, HUB);
  const louvres = std('#C6CCCA', { rough: 0.7, side: THREE.DoubleSide, flat: false });
  louvres.map = canvasTex(768, 96, crownFace);
  louvres.map.wrapS = THREE.RepeatWrapping;
  louvres.map.repeat.x = 4;
  pile.add(louvres, () => lathe([[1.82, 2.91], [1.87, 2.78], [2.09, 2.78], [2.17, 2.91]], 96), X, Y, HUB);
  for (let i = 0; i < 48; i += 1) {
    const a = i * TAU / 48;
    pile.box(steel, 0.032, 0.024, 0.27, ...point(a, 1.995, 2.777), 0, a);
  }
  pile.add(roof, () => lathe([[1.88, 2.93], [1.71, 2.855], [0.46, 2.855], [0.42, 2.97]], 72), X, Y, HUB);
  pile.add(black, () => new THREE.CylinderGeometry(0.51, 0.47, 0.07, 48), X, Y + 2.85, HUB);
  pile.add(steel, () => lathe([[0.51, 2.83], [0.45, 2.79], [0.39, 2.81]], 56), X, Y, HUB);
  const dome = lathe([[0.423, 0], [0.398, 0.078], [0.329, 0.15], [0.231, 0.201], [0.119, 0.227], [0, 0.235]], 48);
  pile.add(reflector, () => new THREE.RingGeometry(0.23, 0.397, 48), X, Y + RISE + 0.008, HUB, -Math.PI / 2);
  pile.add(m.blue, () => lathe([[0.225, 0], [0.192, 0.042], [0.105, 0.064], [0, 0.068]], 20), X, Y + RISE + 0.009, HUB);
  pile.add(steel, () => new THREE.RingGeometry(0.21, 0.235, 24), X, Y + 2.813, HUB, Math.PI / 2);
  pile.add(m.blue, () => lathe([[0, 0], [0.11, 0.014], [0.18, 0.038], [0.205, 0.075]], 20), X, Y + 2.74, HUB);
  pile.add(glass, dome, X, Y + RISE + 0.015, HUB);
  pile.add(steel, () => lathe([[0.5, 0.002], [0.49, 0.024], [0.44, 0.029], [0.423, 0.012]], 56), X, Y + RISE, HUB);
  pile.add(glass, () => lathe([[0, 0], [0.119, 0.011], [0.231, 0.037], [0.329, 0.086], [0.398, 0.158], [0.423, 0.236]], 48), X, Y + 2.592, HUB);

  const mounts = [[DISC + 0.057, 0], [DISC + 0.057, 0.011], [DISC + 0.029, 0.023], [DISC, 0.014]];
  const cover = [[DISC, 0.010], [DISC * 0.93, 0.019], [DISC * 0.66, 0.030], [DISC * 0.33, 0.036], [0, 0.039]];
  const cups = [];
  const pads = SIX.map(([x, z]) => {
    pile.add(black, () => new THREE.RingGeometry(DISC + 0.036, DISC + 0.080, 40), x, Y + RISE + 0.004, z, -Math.PI / 2);
    pile.add(steel, () => lathe(mounts, 44), x, Y + RISE, z);
    const material = std('#D8ECEE', { metal: 0.1, rough: 0.28, flat: false, emissive: '#BBDDEB', ei: 0.29 });
    material.map = lensTex;
    const pad = new THREE.Mesh(lathe(cover, 40), material);
    pad.position.set(x, Y + RISE, z);
    zone.add(pad);
    pile.add(steel, () => new THREE.CylinderGeometry(0.32, 0.29, 0.13, 40), x, Y + 2.825, z);
    pile.add(cup, () => lathe([[0.21, 2.65], [0.263, 2.666], [0.293, 2.72], [0.29, 2.765]], 40), x, Y, z);
    const lit = basic('#CFE1E3');
    cups.push(lit);
    pile.add(lit, () => new THREE.CircleGeometry(0.194, 40), x, Y + 2.65, z, Math.PI / 2);
    for (let k = 0; k < 3; k += 1) {
      const a = TAU * k / 3;
      pile.box(cup, 0.093, 0.074, 0.056, x + 0.277 * Math.sin(a), Y + 2.676, z + 0.277 * Math.cos(a), 0, a);
    }
    return pad;
  });
  const effects = SIX.map(([x, z]) => ({
    at: [x, Y + RISE + 0.046, z],
    height: NOOK_HIGH - RISE - 0.055,
    radius: DISC + 0.06,
  }));
  const show = roomBeams(zone, effects);
  const cores = effects.map(({ at: [x, y, z], height }) => {
    const core = glow(zone, '#FDFEFF', 1, x, y + height / 2, z, 0);
    core.scale.set(1.39, height * 1.13, 1);
    core.visible = false;
    return core;
  });
  const spill = effects.map(({ at: [x, y, z], height }) => [y, y + height].map((end) => {
    const light = glow(zone, '#D8EDFA', 0.95, x, end, z, 0);
    light.visible = false;
    return light;
  }));
  const idleColor = new THREE.Color('#E2F4FF');
  const beamColor = new THREE.Color('#F14937');
  return {
    pads, cups, finishes: { cup, louvres, reflector },
    setBeam(levels, time) {
      show(levels, time);
      const peak = Math.max(0, ...levels);
      floorBand.color.copy(idleColor).lerp(beamColor, Math.min(1, peak * 2.5));
      cores.forEach((core, i) => {
        const energy = Math.max(0, (levels[i] ?? 0) - 0.54);
        core.visible = energy > 0.004;
        core.material.opacity = energy * 0.32;
        for (const light of spill[i]) {
          light.visible = energy > 0.004;
          light.material.opacity = energy * 0.80;
        }
      });
    },
  };
}

function consoleTop(pen, w, h) {
  const tone = pen.createLinearGradient(0, 0, w, h);
  tone.addColorStop(0, '#21434A');
  tone.addColorStop(0.55, '#0E232C');
  tone.addColorStop(1, '#1D3840');
  pen.fillStyle = tone;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#41606A';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += 13) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (const side of [0.18, 0.82]) {
    for (const [i, pos] of [0.22, 0.47, 0.72].entries()) {
      const x = w * (side + (i === 1 ? 0.05 : 0));
      const y = h * pos;
      pen.fillStyle = '#20343B';
      pen.strokeStyle = '#D7BE83';
      pen.lineWidth = h * 0.024;
      pen.beginPath();
      pen.arc(x, y, h * 0.092, 0, TAU);
      pen.fill();
      pen.stroke();
      pen.lineWidth = 1;
      pen.beginPath();
      pen.moveTo(x - h * 0.052, y);
      pen.lineTo(x + h * 0.052, y);
      pen.moveTo(x, y - h * 0.052);
      pen.lineTo(x, y + h * 0.052);
      pen.stroke();
      text(pen, String(i + (side < 0.5 ? 1 : 4)).padStart(2, '0'), x, y + h * 0.132,
        { font: `600 ${Math.round(h * 0.048)}px ${FACE}`, color: '#E9DFBC', align: 'center' });
    }
  }
  for (const [i, cx] of [0.411, 0.5, 0.589].entries()) {
    pen.fillStyle = '#07151B';
    pen.fillRect(w * cx - w * 0.014, h * 0.14, w * 0.028, h * 0.73);
    pen.strokeStyle = '#8397A0';
    pen.strokeRect(w * cx - w * 0.014, h * 0.14, w * 0.028, h * 0.73);
    for (let tick = 0; tick < 8; tick += 1) pen.fillRect(w * cx + w * 0.022, h * (0.17 + tick * 0.092), w * 0.02, 2);
    text(pen, ['LOCK', 'PATTERN', 'ENERGISE'][i], w * cx, h * 0.095,
      { font: fitFont(pen, ['LOCK', 'PATTERN', 'ENERGISE'][i], w * 0.081, Math.round(h * 0.038), FACE, 700), color: '#BFD0CE', align: 'center' });
  }
  pen.fillStyle = '#63959D';
  pen.fillRect(w * 0.065, h * 0.91, w * 0.87, 2);
}

function boothBacking(pen, w, h) {
  pen.fillStyle = '#273A40';
  pen.fillRect(0, 0, w, h);
  for (let y = 5; y < h; y += 14) {
    for (let x = 5 + (y % 2) * 5; x < w; x += 12) {
      pen.fillStyle = '#131F26';
      pen.fillRect(x, y, 6, 10);
      pen.fillStyle = '#487077';
      pen.fillRect(x + 1, y + 1, 1, 8);
    }
  }
}

function warning(pen, w, h) {
  pen.strokeStyle = '#C5E6E2';
  pen.lineWidth = w * 0.018;
  pen.beginPath();
  pen.moveTo(w * 0.5, h * 0.11);
  pen.lineTo(w * 0.37, h * 0.57);
  pen.lineTo(w * 0.63, h * 0.57);
  pen.closePath();
  pen.stroke();
  text(pen, '!', w / 2, h * 0.52, { font: `700 ${Math.round(h * 0.28)}px ${FACE}`, color: '#E0F2E8', align: 'center' });
  text(pen, 'WARNING', w / 2, h * 0.84, { font: fitFont(pen, 'WARNING', w * 0.72, Math.round(h * 0.22), FACE, 700, 1), color: '#C5E6E2', align: 'center', track: '1px' });
}

function numberPlate(pen, w, h) {
  pen.strokeStyle = '#DBE7E5';
  pen.lineWidth = Math.max(1, w * 0.025);
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `500 ${Math.round(w * 0.79)}px ${FACE}`;
  [...'3110'].forEach((digit, i) => pen.strokeText(digit, w / 2, h * (0.13 + i * 0.19)));
  pen.strokeRect(w * 0.34, h * 0.86, w * 0.32, h * 0.08);
}

function booth(zone, pile, m) {
  const { black, lamp, roof, steel, trim } = m;
  const [bx, bz] = BOOTH.at;
  const [hw, hd] = BOOTH.half;
  const [width, height] = BOOTH.window;
  const front = bz - hd;
  const side = bx - hw;
  const sill = 0.94;
  const paneZ = bz + 0.34;
  const back = bz + hd;
  const sideZ = (back + boothWall) / 2;

  pile.slab(black, hw * 2, 2.46, 0.08, bx, Y + 1.23, back);
  pile.slab(black, 0.08, 2.46, back - boothWall, bx + hw, Y + 1.23, sideZ);
  pile.box(roof, hw * 2, 0.09, hd * 2, bx, Y + 2.46, bz, 0, 0, 0, 0.03);
  // Leave the top half of the operator's side open for the pane.
  const glassStart = paneZ - width / 2;
  const glassEnd = paneZ + width / 2;
  const frameStart = front + (BOOTH.entry - 0.22) / 2;
  for (const [a, b] of [[frameStart, glassStart], [glassEnd, bz + hd]]) {
    if (b > a) pile.box(trim, 0.10, 2.42, b - a, side - 0.081, Y + 1.21, (a + b) / 2);
  }
  pile.box(steel, 0.17, sill, width, side - 0.09, Y + sill / 2, paneZ);
  pile.box(trim, 0.17, 2.46 - sill - height, width, side - 0.09, Y + (2.46 + sill + height) / 2, paneZ);
  for (const dy of [sill, sill + height]) pile.box(steel, 0.17, 0.043, width + 0.02, side - 0.094, Y + dy, paneZ);
  for (let i = 0; i < 9; i += 1) pile.box(i % 3 === 0 ? trim : black, 0.017, 0.023, width - 0.035, side - 0.181, Y + 0.16 + i * 0.077, paneZ);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), basic('#8DC5C9', { opacity: 0.20, side: THREE.DoubleSide, depthWrite: false }));
  pane.position.set(side - 0.176, Y + sill + height / 2, paneZ);
  pane.rotation.y = -Math.PI / 2;
  zone.add(pane);
  sign(zone, 0.40, 0.23, warning, { x: side - 0.183, y: Y + sill + 0.22, z: paneZ + 0.23, ry: -Math.PI / 2, ppm: 620, transparent: true, double: true });
  sign(zone, width, height, (pen, w, h) => {
    pen.fillStyle = 'rgba(191,231,235,0.28)';
    pen.fillRect(w * 0.04, h * 0.097, w * 0.92, 1);
    pen.fillRect(w * 0.04, h * 0.87, w * 0.92, 1);
    pen.beginPath();
    pen.moveTo(w * 0.84, 0);
    pen.lineTo(w * 0.92, 0);
    pen.lineTo(w * 0.44, h);
    pen.lineTo(w * 0.39, h);
    pen.fill();
  }, { x: side - 0.18, y: Y + sill + height / 2, z: paneZ, ry: -Math.PI / 2, ppm: 210, transparent: true });

  // The front is open to the passage. The glass looks diagonally across it into the chamber.
  pile.box(trim, 0.15, 2.46, 0.18, side - 0.08, Y + 1.23, frameStart);
  pile.box(lamp, 0.03, 1.83, 0.035, side - 0.164, Y + 1.3, frameStart);
  pile.box(black, 0.096, 2.43, 0.24, side - 0.13, Y + 1.215, glassEnd + 0.119);
  sign(zone, 0.18, 1.20, numberPlate, { x: side - 0.181, y: Y + 1.38, z: glassEnd + 0.119, ry: -Math.PI / 2, ppm: 650, transparent: true });
  // The perforated lining is a surface like any other: the booth's lamp lights it.
  return [[1.95, bx, back - 0.043, Math.PI], [back - boothWall - 0.08, bx + hw - 0.043, sideZ, -Math.PI / 2]].map(([wide, x, z, turn]) => {
    const lining = satin('#FFFFFF', 0.6);
    lining.map = canvasTex(Math.round(wide * 220), 484, boothBacking);
    const sheet = place(zone, new THREE.Mesh(new THREE.PlaneGeometry(wide, 2.2), lining), x, Y + 1.18, z, false);
    sheet.rotation.y = turn;
    return lining;
  });
}

function deskInstruments(desk, top, body, black) {
  // Gooseneck lamps at each corner mark the operator's workspace through the glazing.
  for (const side of [-1, 1]) {
    const x = side * 0.59;
    const neck = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0.07, -0.27),
      new THREE.Vector3(x, 0.31, -0.29),
      new THREE.Vector3(x - side * 0.036, 0.40, -0.19),
      new THREE.Vector3(x - side * 0.093, 0.34, -0.073),
    ]);
    top.add(new THREE.Mesh(new THREE.TubeGeometry(neck, 16, 0.013, 10, false), black));
    block(top, 0.08, 0.028, 0.046, body, x - side * 0.098, 0.335, -0.066, false).rotation.x = -0.4;
    box(top, 0.063, 0.008, 0.031, basic('#E8F9EA'), x - side * 0.098, 0.318, -0.063, false).rotation.x = -0.4;
  }
  block(desk, 0.73, 0.45, 0.10, body, 0, 1.32, -0.375, 0.022, 2);
  const screen = sign(desk, 0.65, 0.37, (pen, w, h) => {
    pen.fillStyle = '#163641';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#405E65';
    for (let i = 0; i < 6; i += 1) {
      pen.fillRect(w * 0.08, h * (0.30 + 0.09 * i), w * (0.21 + 0.035 * (i % 3)), 2);
      pen.fillRect(w * 0.65, h * (0.29 + 0.09 * i), w * 0.26, 1);
    }
    pen.strokeStyle = '#80AAB3';
    for (const r of [0.095, 0.153, 0.23]) {
      pen.beginPath();
      pen.arc(w * 0.49, h * 0.59, h * r, 0, TAU);
      pen.stroke();
    }
    text(pen, 'TRANSPORTER 3110', w * 0.08, h * 0.17, { font: fitFont(pen, 'TRANSPORTER 3110', w * 0.84, Math.round(h * 0.1), FACE, 700, 1), color: '#D6EEEA', track: '1px' });
  }, { z: -0.323, y: 1.32, ppm: 550, double: true });
  screen.name = 'enterprise-transporter-pattern';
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

export function build({ zones }) {
  const zone = zones.transporter;
  const pile = heap();
  const wall = satin('#626F73');
  const trim = satin('#9DA9AA');
  const floor = satin('#292C32', 0.3);
  const deck = satin('#594346', 0.22, 0.17);
  const roof = satin('#899293');
  const black = satin('#2A333A');
  const steel = satin('#A9B6BB', 0.34, 0.28);
  const door = satin('#9DA9AA', 0.36, 0.34);
  const lamp = basic('#EDF9F9');
  const blue = basic('#7198A9');
  const m = { black, deck, floor, lamp, roof, steel, trim, blue };
  const x0 = X - HX;
  const x1 = X + HX;
  const depth = z1 - BAY.front;
  pile.slab(floor, HX * 2, 0.08, depth, X, Y - 0.04, (BAY.front + z1) / 2);
  pile.slab(roof, HX * 2, 0.1, depth, X, Y + HIGH + 0.025, (BAY.front + z1) / 2);
  pile.slab(wall, 0.10, HIGH, depth, x0 - 0.07, Y + HIGH / 2, (BAY.front + z1) / 2);
  panelled(pile, wall, 'z', x0, -1, BAY.front, z1);
  pile.slab(wall, HX * 2, HIGH, 0.10, X, Y + HIGH / 2, z1 + 0.07);
  panelled(pile, wall, 'x', z1, 1, x0, x1);
  const d0 = DOOR.z - DOOR.wide / 2;
  const d1 = DOOR.z + DOOR.wide / 2;
  for (const [a, b] of [[BAY.front, d0], [d1, z1]]) {
    pile.slab(wall, POCKET - 0.02, HIGH, b - a, x1 + POCKET / 2 + 0.01, Y + HIGH / 2, (a + b) / 2);
    panelled(pile, wall, 'z', x1, 1, a, b);
  }
  pile.slab(wall, POCKET - 0.02, HIGH - DOOR.high, DOOR.wide, x1 + POCKET / 2 + 0.01, Y + (HIGH + DOOR.high) / 2, DOOR.z);
  panelled(pile, wall, 'z', x1, 1, d0, d1, DOOR.high);
  pile.slab(floor, POCKET, 0.06, DOOR.wide, x1 + POCKET / 2, Y - 0.03, DOOR.z);
  for (const side of [-1, 1]) {
    const z = DOOR.z + side * (DOOR.wide / 2 + 0.07);
    pile.box(black, POCKET + 0.11, DOOR.high, 0.14, x1 + POCKET / 2, Y + DOOR.high / 2, z);
    pile.box(lamp, POCKET + 0.12, 1.92, 0.026, x1 + POCKET / 2, Y + 1.17, z - side * 0.05);
  }
  pile.box(trim, POCKET + 0.11, 0.15, DOOR.wide + 0.28, x1 + POCKET / 2, Y + DOOR.high + 0.075, DOOR.z, 0, 0, 0, 0.022, 2);

  const [reach] = point(BAY.opening, BAY.r, 0);
  const halfOpening = reach - X;
  for (const side of [-1, 1]) {
    pile.slab(wall, HX - halfOpening, HIGH, 0.13, X + side * (HX + halfOpening) / 2, Y + HIGH / 2, BAY.front - 0.01);
    const [near, far] = [X + side * halfOpening, X + side * HX];
    panelled(pile, wall, 'x', BAY.front + 0.075, -1, Math.min(near, far), Math.max(near, far));
    pile.box(black, 0.18, HIGH, 0.25, X + side * (halfOpening + 0.025), Y + HIGH / 2, BAY.front + 0.055);
    pile.box(steel, 0.049, 2.36, 0.28, X + side * (halfOpening - 0.067), Y + 1.18, BAY.front + 0.055);
  }
  pile.box(trim, halfOpening * 2, 0.20, 0.28, X, Y + HIGH - 0.099, BAY.front + 0.055);
  pile.box(lamp, 0.023, 2.27, 0.017, X - halfOpening + 0.01, Y + 1.18, BAY.front + 0.194);
  sign(zone, 0.14, 1.36, numberPlate, { x: X + halfOpening + 0.028, y: Y + 1.48, z: BAY.front + 0.185, ppm: 700, transparent: true });
  for (const dx of [-1.9, 0.85]) {
    pile.box(black, 1.8, 0.034, 0.38, X + dx, Y + HIGH - 0.04, Z + 1.55);
    pile.box(lamp, 1.66, 0.015, 0.27, X + dx, Y + HIGH - 0.062, Z + 1.55);
  }
  const chamber = buildChamber(zone, pile, m);
  const boothZone = new THREE.Group();
  boothZone.name = 'enterprise-transporter-booth';
  zone.add(boothZone);
  const boothPile = heap();
  const lining = booth(boothZone, boothPile, m);
  boothPile.into(boothZone);

  // The status board on the forward wall: a lit row for each session.
  pile.box(trim, 1.12, 0.72, 0.04, X + 0.15, Y + 1.62, z1 - 0.02);
  const board = sign(zone, 1.04, 0.64, (pen, w, h) => drawBoard(pen, w, h, { sessions: [], empty: false }), { x: X + 0.15, y: Y + 1.62, z: z1 - 0.045, ry: Math.PI, ppm: 300 });

  // The operator's red chair, and the viewer before it on the forward wall.
  const chair = new THREE.Group();
  chair.name = 'enterprise-transporter-chair';
  chair.position.set(CHAIR[0], Y, CHAIR[1]);
  chair.rotation.y = Math.PI;
  zone.add(chair);
  const cushion = std('#B22A26', { rough: 0.6, flat: false });
  block(chair, 0.44, 0.04, 0.44, steel, 0, 0.02, 0, 0.014, 2);
  block(chair, 0.07, 0.38, 0.07, steel, 0, 0.21, 0, 0.026, 3);
  block(chair, 0.56, 0.1, 0.5, cushion, 0, 0.45, 0, 0.04, 4);
  block(chair, 0.56, 0.5, 0.08, cushion, 0, 0.76, 0.24, 0.032, 4);
  block(chair, 0.6, 0.06, 0.06, steel, 0, 0.5, 0.26, 0.022, 3);
  const viewerZ = BOOTH.at[1] + BOOTH.half[1] - 0.052;
  pile.box(trim, 1.30, 0.55, 0.028, BOOTH.at[0], Y + 1.95, viewerZ);
  const viewer = sign(zone, 1.23, 0.48, (pen, w, h) => drawViewer(pen, w, h, { sessions: [], empty: false }),
    { x: BOOTH.at[0], y: Y + 1.95, z: viewerZ - 0.017, ry: Math.PI, ppm: 400 });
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
  const cabinet = satin('#6F7782', 0.5, 0.3);
  const lockerDoor = block(hinge, LOCKER.w - 0.04, LOCKER.tall - 0.06, 0.03, cabinet, -(LOCKER.w - 0.04) / 2, 0, 0, 0.012, 2);
  lockerDoor.name = 'enterprise-transporter-locker';
  block(lockerDoor, 0.04, 0.16, 0.03, black, -(LOCKER.w - 0.04) / 2 + 0.08, 0, -0.03, 0.012, 2);
  box(lockerDoor, LOCKER.w * 0.6, 0.05, 0.005, basic('#E8392E'), 0, 0.72, -0.02, false);
  // The phaser: a black grip with its small type 1 on top.
  const phaser = findable(zone, 'find:enterprise-phaser', [LOCKER.x - 0.16, Y + 0.96, lz], [0.22, 0.12, 0.2]);
  box(phaser, 0.05, 0.11, 0.04, black, 0, 0.055, 0.04, false).rotation.x = 0.3;
  box(phaser, 0.05, 0.035, 0.17, trim, 0, 0.11, -0.02, false);
  box(phaser, 0.04, 0.03, 0.1, std('#B8BEC6', { rough: 0.3, metal: 0.7 }), 0, 0.14, -0.04, false);
  const muzzle = box(phaser, 0.012, 0.012, 0.012, basic('#FF8A4A'), 0, 0.11, -0.11, false);
  // The tricorder: a black box on its strap, a lit screen under its lid.
  const tricorder = findable(zone, 'find:enterprise-tricorder', [LOCKER.x + 0.16, Y + 1.31, lz], [0.22, 0.2, 0.2]);
  box(tricorder, 0.16, 0.12, 0.05, trim, 0, 0.06, 0, false);
  box(tricorder, 0.16, 0.02, 0.05, std('#B8BEC6', { rough: 0.3, metal: 0.7 }), 0, 0.13, 0, false);
  const readout = box(tricorder, 0.08, 0.04, 0.005, basic('#3D8CE6'), -0.02, 0.07, -0.027, false);

  // The light: warm over the platform, cool white in the room; and the red alert lamp over the
  // doors, which turns the room's lamps red with it.
  const lights = [
    new THREE.PointLight('#D3EBF4', 7, 7, 1.4),
    new THREE.PointLight('#D4E7E9', 6, 8, 1.4),
    new THREE.PointLight('#97DDDE', 4, 5, 1.4),
  ];
  lights[0].position.set(X, Y + NOOK_HIGH - 0.4, HUB + 0.4);
  lights[1].position.set(X + 1.2, Y + HIGH - 0.35, Z + 0.4);
  lights[2].position.set(DESK[0] - 0.45, Y + 2.18, DESK[1] - 0.6);
  zone.add(lights[0], lights[1]);
  boothZone.add(lights[2]);
  const alert = alarm(lights.slice(1));
  alertPanel(zone, alert, 0.5, 0.12, x1 - 0.03, Y + DOOR.high + 0.45, DOOR.z, -Math.PI / 2);

  // The console, standing before the platform with its operator's side forward: a pale pedestal
  // flaring to a black top that slopes down toward the operator, the keys and slots set in it.
  const desk = new THREE.Group();
  desk.name = 'enterprise-transporter';
  desk.position.set(DESK[0], Y, DESK[1]);
  desk.rotation.y = Math.PI;
  boothZone.add(desk);
  const body = satin('#BAC4C3', 0.48, 0);
  block(desk, 0.9, 0.08, 0.5, black, 0, 0.04, 0, 0.018, 2);
  // The pedestal: a rounded block drawn in toward its foot.
  const flare = roundedBox(0.964, 0.72, 0.482, 0.03, 2);
  const corners = flare.attributes.position;
  for (let i = 0; i < corners.count; i += 1) {
    const taper = 0.5806 + 0.4194 * (corners.getY(i) / 0.72 + 0.5);
    corners.setX(i, corners.getX(i) * taper);
    corners.setZ(i, corners.getZ(i) * taper);
  }
  place(desk, new THREE.Mesh(smoothed(flare), body), 0, 0.44, 0, false);
  const top = new THREE.Group();
  top.position.set(0, 0.95, 0);
  top.rotation.x = 0.32;
  desk.add(top);
  block(top, 1.35, 0.105, 0.75, body, 0, 0, 0, 0.026, 2);
  block(top, 1.29, 0.026, 0.68, black, 0, 0.05, 0, 0.008, 2);
  sign(top, 1.24, 0.63, consoleTop, { y: 0.064, rx: -Math.PI / 2, ppm: 620 });
  const bezel = new THREE.RingGeometry(0.053, 0.061, 48).rotateX(-Math.PI / 2);
  const brushedGold = std('#C3A26D', { rough: 0.32, metal: 0.49, flat: false });
  for (const side of [0.18, 0.82]) {
    for (const [i, row] of [0.22, 0.47, 0.72].entries()) {
      const rim = new THREE.Mesh(bezel, brushedGold);
      rim.position.set((side - 0.5 + (i === 1 ? 0.05 : 0)) * 1.24, 0.067, (row - 0.5) * 0.63);
      top.add(rim);
    }
  }
  deskInstruments(desk, top, body, black);
  const sliders = [-0.11, 0, 0.11].map((x, i) => {
    const knob = new THREE.Group();
    knob.position.set(x, 0.06, 0.2);
    top.add(knob);
    block(knob, 0.068, 0.032, 0.082, body, 0, 0.025, 0, 0.01, 2);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 10), std('#54C3D0', { rough: 0.17, emissive: '#549DAA', ei: 0.7, flat: false }));
    cap.scale.set(0.66, 0.38, 0.82);
    cap.position.set(0, 0.048, 0);
    knob.add(cap);
    hitBox(top, `enterprise-transporter-lever-${i + 1}`, 0.1, 0.07, 0.48, x, 0.06, 0.02);
    return knob;
  });
  // A black collar under the top, and on its side toward the platform a row of lamps that blink
  // as the console works.
  block(desk, 1.2, 0.14, 0.62, black, 0, 0.82, 0, 0.02, 2);
  const blinkers = LIGHTS.slice(0, 5).map((color, i) => box(desk, 0.1, 0.05, 0.02, basic(color), -0.4 + i * 0.2, 0.82, -0.315, false));
  // The communicator left on the console's corner: its gold lid flips open on a little screen.
  const communicator = findable(top, 'find:enterprise-communicator', [0.51, 0.066, 0.19], [0.14, 0.08, 0.18]);
  box(communicator, 0.065, 0.024, 0.11, black, 0, 0.012, 0, false);
  const lid = new THREE.Group();
  lid.position.set(0, 0.026, -0.055);
  communicator.add(lid);
  const gold = std('#C9A24A', { rough: 0.35, metal: 0.8 });
  box(lid, 0.066, 0.006, 0.11, gold, 0, 0, 0.055, false);
  const commScreen = sign(lid, 0.05, 0.08, (pen, w, h) => drawCommunicator(pen, w, h, ''), { y: -0.0035, z: 0.055, rx: Math.PI / 2, ppm: 1800 });

  // The doors slide apart into the bulkhead.
  const leaves = [-1, 1].map((s) => {
    const leaf = block(zone, 0.06, DOOR.high, DOOR.wide / 2, door, x1 + 0.1, Y + DOOR.high / 2, DOOR.z + s * DOOR.wide / 4, 0.016, 2);
    block(leaf, 0.02, DOOR.high, 0.03, black, -0.03, 0, -s * (DOOR.wide / 4 - 0.015), 0.006);
    for (const side of [-1, 1]) box(leaf, 0.009, 1.66, 0.045, lamp, side * 0.032, 0, -s * 0.22, false);
    leaf.userData.rest = leaf.position.z;
    leaf.userData.side = s;
    return leaf;
  });

  // The pad circuits on the outboard wall: a panel on a pale backing plate, a lamp for each pad in a
  // ring as the pads lie, and the scales either side whose pointers stand at the beam's energy.
  pile.box(trim, 0.06, 0.98, 1.36, x0 + 0.03, Y + 1.5, CIRCUITS, 0, 0, 0, 0.018, 2);
  pile.box(black, 0.24, 0.06, 1.3, x0 + 0.12, Y + 0.98, CIRCUITS);
  sign(zone, 1.24, 0.86, circuitsFace, { x: x0 + 0.065, y: Y + 1.5, z: CIRCUITS, ry: Math.PI / 2, ppm: 300 });
  const circuitLamps = SIX.map((_, i) => {
    const a = (i * Math.PI) / 3;
    const lit = basic('#34414A');
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.03, 28), lit);
    lens.rotation.z = Math.PI / 2;
    lens.position.set(x0 + 0.075, Y + 1.5 + 0.43 - 0.86 * 0.47 + Math.cos(a) * 0.86 * 0.2, CIRCUITS - Math.sin(a) * 1.24 * 0.17);
    zone.add(lens);
    return lit;
  });
  const needles = [-1, 1].map((s) => box(zone, 0.012, 0.012, 0.07, basic('#89D0DF'), x0 + 0.075, Y + 1.5 - 0.86 * 0.2, CIRCUITS + s * 1.24 * 0.36, false));
  hitBox(zone, 'enterprise-transporter-circuits', 0.2, 0.9, 1.3, x0 + 0.12, Y + 1.5, CIRCUITS);

  // The landing party's cases, stacked in the corner: grey shells with black corners and handles.
  const shellGrey = satin('#85959D', 0.43, 0.16);
  for (const [dx, dz, w, h, d, y, turn] of [[0, 0, 0.72, 0.42, 0.56, 0, 0], [0.04, 0.02, 0.6, 0.34, 0.46, 0.42, 0.12], [0.12, -0.42, 0.5, 0.3, 0.36, 0, -0.2]]) {
    const at = [CASES[0] + dx, Y + y + h / 2, CASES[1] + dz];
    pile.box(shellGrey, w, h, d, at[0], at[1], at[2], 0, turn, 0, 0.03, 2);
    pile.box(black, w + 0.01, 0.04, d + 0.01, at[0], at[1] - h / 2 + 0.03, at[2], 0, turn, 0, 0.015);
    pile.box(trim, w + 0.012, 0.025, d + 0.012, at[0], at[1] + h * 0.28, at[2], 0, turn, 0, 0.009);
    pile.box(black, 0.18, 0.039, 0.04, at[0], at[1] + h / 2 + 0.018, at[2], 0, turn, 0, 0.014);
    for (const side of [-1, 1]) pile.box(steel, 0.043, 0.056, 0.042, at[0] + side * 0.09, at[1] + h / 2 + 0.013, at[2], 0, turn, 0);
  }

  pile.into(zone);
  worn(zone, { ...m, ...chamber.finishes, wall, door, cushion, cabinet, body, brushedGold, shellGrey }, lining, [...leaves, hinge, ...sliders, ...blinkers, ...needles, communicator, phaser, tricorder]);

  return {
    ...chamber, sliders, blinkers, leaves, platform: lights[0], energy: 0, open: 0,
    ceiling: lamp, white: lamp.color.clone(), dark: 0, shown: 1, circuitLamps, needles, test: -1,
    alert, board, viewer, hinge, lid, commScreen, muzzle, readout, raised: [0, 0, 0], levels: [0, 0, 0], armed: -1, now: 0, drawn: '', said: null,
  };
}

// The room is kept, not grimy: its finishes take only a little wear (wear.js) and each a photographed
// set of what it is, laid a little larger and stronger than life so that it shows from across the
// room. What the lamps do not reach is lit by the fill (palette), which goes down with them while
// the beam holds (idle). The floor and the platform mirror the lit bays. Then the room's own shade
// (shade.js), leaving out what moves. Lamps, lenses, glass and screens are left as they are.
const SHIP = 'enterprise-transporter';
function worn(zone, m, lining, moving) {
  palette(SHIP, {
    sky: new THREE.Color('#C4D8DE').multiplyScalar(0.46),
    ground: new THREE.Color('#5E6468').multiplyScalar(0.5),
    ahead: new THREE.Color('#000000'),
  });
  // What its enamel and brushed metal mirror: the ring of tall lit bays at eye height, the ceiling
  // panels, and the dark floor.
  surroundings(SHIP, mirrorRoom({
    ceiling: [0.10, 0.12, 0.13], floor: [0.015, 0.017, 0.02], walls: [0.5, 0.62, 0.64], bays: 13,
    lamps: [[[5, 5.6, 5.8], 1.0, 5, 0.006], [[3, 3.6, 3.8], 0.1, 13, 0.003]],
  }));
  const base = { ship: SHIP, room: SHIP, ahead: 0, tint: '#F4FAFA', dirt: '#33383A', scale: 2.2, grime: 0.1, chips: 0, relief: 0.08, bare: '#D4D8DA', contrast: 1.2, spread: 0.1, mirror: 0.4, fill: 0.9 };
  const enamel = { set: 'plastic', setScale: 0.5, setStrength: [1.2, 3, 3] };
  const brushed = { set: 'metal', setScale: 0.35, setStrength: [0.8, 2, 2], mirror: 0.8 };
  const tuned = {
    wall: { ...enamel, setScale: 0.8, setStrength: [0.9, 1.8, 3], grime: 0.14, fill: 0.85 },
    roof: { ...enamel, setScale: 0.8, setStrength: [0.7, 1, 2], grime: 0.06, mirror: 0.2, fill: 0.55 },
    trim: { ...enamel, fill: 0.72 },
    cup: { ...enamel, setScale: 0.5, grime: 0.05, fill: 0.7 },
    body: { ...enamel, setScale: 0.5, fill: 1.1 },
    shellGrey: { ...enamel, setScale: 0.35, grime: 0.3, chips: 0.006 },
    cabinet: { ...brushed, setScale: 0.6 },
    black: { ...enamel, setScale: 0.4, setStrength: [1.5, 2.5, 2] },
    steel: { ...brushed, fill: 0.72 },
    door: { ...brushed, setScale: 0.6 },
    brushedGold: brushed,
    reflector: { mirror: 1 },
    louvres: { mirror: 0.2 },
    cushion: { set: 'leather', setScale: 0.5, setStrength: [1, 6, 3], mirror: 0.5, dirt: '#2A1210' },
    floor: { set: 'rubber', setScale: 1.2, setStrength: [0.8, 0.9, 0.8], grime: 0.2, mirror: 0.7, spread: 0.12, fill: 0.65 },
    deck: { set: 'plate', setScale: 0.8, setStrength: [1, 1.4, 1], grime: 0.15, mirror: 0.8, spread: 0.12, fill: 0.4 },
  };
  // At the lowest graphics level nothing is worn, so nothing takes the fill: there each finish keeps
  // a little glow of its own colour in its place.
  const finish = (material, how) => {
    wear(material, { ...base, ...how });
    if (!material.userData.wear) Object.assign(material, { emissive: material.color.clone(), emissiveMap: material.map, emissiveIntensity: 0.13 });
  };
  for (const [name, how] of Object.entries(tuned)) finish(m[name], how);
  for (const sheet of lining) finish(sheet, { ...brushed, setStrength: [0.5, 1.2, 1.5], mirror: 0.2, fill: 3 });
  occlude(zone, { skip: moving, strength: 0.7, spread: 0.55, floor: 0.25, direct: 0.6 });
  // The floor and the platform mirror the room itself (probe.js): its lamps and bays where they stand.
  reflect(zone, { only: (o) => o.material === m.floor || o.material === m.deck, mirror: 0.6, bulbs: 0.08, glow: 12, dim: 0.7, sharp: 0.8, streak: 0.08 });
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
    seconds: 4.2,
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
    seat: { eye: [CHAIR[0], Y + 1.2, CHAIR[1] + 0.25], look: [BOOTH.at[0], Y + 1.72, z1 + 2], stand: [CHAIR[0] - 0.68, Y, CHAIR[1]] },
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

// Keep the pad fittings, doors, console and session displays in step with the cabin.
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
  const testing = (k) => (own.test >= 0 ? bump((own.test * 7.2 - k) / 1.6) : 0);
  own.pads.forEach((pad, k) => {
    const lit = Math.max(own.padEnergy?.[k] ?? 0, armed ? energy : testing(k));
    pad.material.emissiveIntensity = 0.29 + 1.55 * lit;
    own.cups[k].color.setScalar(0.68 + 0.32 * lit);
  });
  own.circuitLamps.forEach((lamp, k) => {
    const lit = Math.max(own.padEnergy?.[k] ?? 0, armed ? energy : testing(k));
    lamp.color.set(lit > 0.3 ? '#DCF2FF' : lit > 0.02 ? '#557B91' : '#252F39');
  });
  for (const needle of own.needles) needle.position.y = Y + 1.5 - 0.86 * 0.2 + 0.86 * 0.4 * Math.max(energy, own.test >= 0 ? 0.3 : 0);
  own.platform.intensity = 7 + 9 * energy;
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
    fill(shown, null, 0, SHIP);
    for (const lamp of own.alert.lamps) {
      lamp.base ??= lamp.power;
      lamp.power = lamp.base * shown;
    }
    own.alert.level = NaN;                          // so that flash() puts the lamps at their new power
  }
  circuitBeams(t, own);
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
