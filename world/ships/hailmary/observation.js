// The bottom deck: a toothed threshold framing the eight panes and the loose ladder (18), and
// a red-ringed service hatch under the numbered tally (44). The two cameras hold their pictures
// between frames. OCTAGON looks outside. CAM. 1 looks down into this room from its ceiling.
import { THREE, std, basic, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { relief, roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { surfaces, bin, mesh, meshes, quad, block, cube, rod, pipe, plate, wall, room, annulus, hatchTube, ladder, floorRing, hitBox, lamp, circle, twinScreen, holdScreen, overlay, hash, tiled, LAMPS, MONO } from './kit.js';
import { AREAS as PLAN_AREAS, DOORWAYS as PLAN_DOORWAYS, LAYOUT, DECKS, CEILING, BOXES, HATCH, LADDER, REFERENCE_OPENINGS } from './plan.js';

export const DOORWAYS = PLAN_DOORWAYS.observation;

const PI = Math.PI;
const TAU = PI * 2;
const Y = DECKS.observation;
const TOP = CEILING.observation;
const B = BOXES.observation;
const RATE = 8;
const HAND = '"Marker Felt", "Chalkboard SE", "Comic Sans MS", cursive';
const APPROACH = { c: [-0.1, Y + 1.0], z: 0.105, r: REFERENCE_OPENINGS.observationApproach.reach + 0.035 };
const CAMERA_SIZE = [384, 240];
export const OBSERVATION_CAMERA = {
  eye: [1.23, TOP - 0.14, -0.29],
  look: [-0.46, Y + 0.78, -0.98],
  up: [0.73, 0.61, -0.19],
  fov: 84,
};

// The jambs reach either side of the broad, level sill. The feet clear the rim at eye height.
const jambs = [[B.x[0], -0.68], [0.48, B.x[1]]].map(([x0, x1]) => ({
  kind: 'rect', at: [(x0 + x1) / 2, APPROACH.z], half: [(x1 - x0) / 2, 0.255],
}));
export const AREAS = PLAN_AREAS.observation.map((area) => ({ ...area, blocks: [...area.blocks, ...jambs] }));

///////////////
// The window's measures (18)
///////////////

const [OX, OY, OZ] = LAYOUT.octagon.at;
const R = LAYOUT.octagon.r + 0.075;
const PANE = OZ + 0.13;
const HUB = [0.275, 0.325];
const MULLION = { half: 0.032, front: OZ + 0.025 };
const POSTS = [OX - 1.08, OX + 1.06];
const FITTINGS = [[OX - 0.74, TOP - 0.16], [OX - 0.55, TOP - 0.16]];

// The turn from a to c round b, in `steps` lengths.
const bend = (a, b, c, steps) => Array.from({ length: steps + 1 }, (_, i) => {
  const t = i / steps;
  return a.map((v, d) => v * (1 - t) * (1 - t) + b[d] * 2 * t * (1 - t) + c[d] * t * t);
});

// The octagon's corner i, `r` from its middle at depth z: a flat side at its top and at its foot.
const corner = (i, r, z = OZ) => {
  const a = ((i + 0.5) / 8) * TAU;
  return [OX + r * Math.cos(a), OY + r * Math.sin(a), z];
};
// The same octagon with its corners turned round, as a pressed frame has them: its points in order.
const octagon = (r, z = OZ) => Array.from({ length: 8 }, (_, i) => {
  const [a, b, c] = [corner(i + 7, r, z), corner(i, r, z), corner(i + 1, r, z)];
  const side = Math.hypot(a[0] - b[0], a[1] - b[1]);
  const near = (p) => b.map((v, d) => v + ((p[d] - v) * 0.055) / side);
  return bend(near(a), b, near(c), 4);
}).flat();

///////////////
// The panels' pictures, all on one canvas (44)
///////////////

// Where each picture lies on the canvas, in pixels: [x, y, w, h].
const ATLAS = 1024;
const AT = {
  tally: [0, 0, 720, 520],
  grid: [728, 0, 296, 148],
  stickers: [728, 156, 296, 170],
  fan: [728, 334, 190, 190],
  rack: [0, 528, 400, 496],
  locker: [408, 528, 214, 200],
  extinguisher: [630, 536, 348, 132],
};

// A line in a marker's hand: through the points, each nudged a little, the same every time.
function scrawl(pen, points, seed, wobble = 1.6) {
  pen.beginPath();
  points.forEach(([x, y], i) => {
    const [dx, dy] = [(hash(seed + i * 3) - 0.5) * wobble, (hash(seed + i * 3 + 1) - 0.5) * wobble];
    if (i === 0) pen.moveTo(x + dx, y + dy);
    else pen.lineTo(x + dx, y + dy);
  });
  pen.stroke();
}

// The wall tally (44): a whiteboard of two panels in a grey frame, each with four rows of boxes in
// black marker, the days numbered back and forth from 1 at the top right to 57, an arrow round each
// row's end to the next, 28 boxed in red, and "Holiday" in red under it.
function tally(pen, [x0, y0, w, h], blank = false) {
  pen.fillStyle = '#8B9096';
  pen.fillRect(x0, y0, w, h);
  const panels = [[y0 + 12, y0 + h / 2 - 5], [y0 + h / 2 + 5, y0 + h - 12]];
  for (const [p0, p1] of panels) {
    pen.fillStyle = '#F2F2EC';
    pen.fillRect(x0 + 12, p0, w - 24, p1 - p0);
    for (let k = 0; k < 6; k += 1) {
      pen.fillStyle = 'rgba(120,124,130,0.07)';
      pen.fillRect(x0 + 30 + hash(k + 40) * (w - 160), p0 + hash(k + 50) * (p1 - p0 - 40), 60 + hash(k + 60) * 120, 14 + hash(k + 70) * 20);
    }
  }
  if (blank) return;
  const rows = [];
  let n = 1;
  for (let r = 0; r < 8; r += 1) {
    const count = r === 0 ? 8 : 7;
    const days = Array.from({ length: count }, (_, i) => n + i);
    n += count;
    rows.push(r % 2 === 0 ? days.reverse() : days);
  }
  const [bx0, bx1] = [x0 + 52, x0 + w - 34];
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  rows.forEach((days, r) => {
    const [p0, p1] = panels[r < 4 ? 0 : 1];
    const rh = (p1 - p0 - 14) / 4;
    const top = p0 + 8 + (r % 4) * rh + rh * 0.12;
    const bottom = top + rh * 0.7;
    const cw = (bx1 - bx0) / days.length;
    pen.strokeStyle = '#1C1D21';
    pen.lineWidth = 3;
    scrawl(pen, [[bx0, top], [bx1, top + 2], [bx1, bottom], [bx0 + 2, bottom - 1], [bx0, top]], r * 17);
    days.forEach((day, i) => {
      const cx = bx0 + (i + 0.5) * cw;
      if (i > 0) scrawl(pen, [[bx0 + i * cw + 7, top + 3], [bx0 + i * cw - 7, bottom - 3]], r * 31 + i);
      pen.save();
      pen.translate(cx + (hash(day + 6) - 0.5) * 11, (top + bottom) / 2 + 1);
      pen.rotate((hash(day + 90) - 0.5) * 0.34);
      text(pen, String(day), 0, 0, { font: `${Math.round(rh * 0.48)}px ${HAND}`, color: '#272D29', align: 'center', base: 'middle' });
      pen.restore();
      if (day === 28) {
        pen.strokeStyle = '#C42F27';
        pen.lineWidth = 3;
        scrawl(pen, [[cx - cw * 0.42, top - 4], [cx + cw * 0.42, top - 3], [cx + cw * 0.42, bottom + 4], [cx - cw * 0.4, bottom + 3], [cx - cw * 0.42, top - 4]], 99);
        pen.strokeStyle = '#1C1D21';
      }
    });
    // The arrow from this row's last day round to the next row's first.
    if (r % 4 !== 3) {
      const left = r % 2 === 0;
      const x = left ? bx0 - 6 : bx1 + 6;
      const out = left ? -26 : 22;
      pen.lineWidth = 2.5;
      pen.beginPath();
      pen.moveTo(x, (top + bottom) / 2);
      pen.quadraticCurveTo(x + out, bottom + rh * 0.25, x, (top + bottom) / 2 + rh);
      pen.stroke();
      const ty = (top + bottom) / 2 + rh;
      scrawl(pen, [[x - out * 0.3, ty - 8], [x, ty], [x - out * 0.35, ty + 6]], r * 7);
    }
  });
  text(pen, 'Holiday', bx0 + 5.5 * ((bx1 - bx0) / 7), panels[1][0] + 12, { font: `600 17px ${HAND}`, color: '#C42F27', align: 'center', base: 'middle' });
}

// White grid cabinet doors (44): a pale face ruled in a fine square grid, a seam round it.
function grid(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#E6E7E2';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#C3C6C1';
  pen.lineWidth = 2;
  const step = h / 9;
  for (let x = x0 + step; x < x0 + w - 2; x += step) {
    pen.beginPath();
    pen.moveTo(x, y0 + 6);
    pen.lineTo(x, y0 + h - 6);
    pen.stroke();
  }
  for (let y = y0 + step; y < y0 + h - 2; y += step) {
    pen.beginPath();
    pen.moveTo(x0 + 6, y);
    pen.lineTo(x0 + w - 6, y);
    pen.stroke();
  }
  pen.strokeStyle = '#8E928F';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  pen.beginPath();
  pen.moveTo(x0 + w / 2, y0 + 3);
  pen.lineTo(x0 + w / 2, y0 + h - 3);
  pen.stroke();
}

// The teal panel of pictures stuck on a cabinet (44): bright cards of simple drawings, a sun, a
// house, a rainbow, a clover, a night sky, a flower, a ringed planet, waves.
function stickers(pen, [x0, y0, w, h], blank = false) {
  pen.fillStyle = '#3B7C84';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#2A5A60';
  pen.lineWidth = 4;
  pen.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4);
  const cards = ['#FFF3B0', '#CDEBFF', '#FFD6E0', '#D8F5C8', '#FFFFFF', '#FFE2B8', '#E6DAFF', '#C9F1EE'];
  const [cols, rows] = [4, 2];
  const [cw, ch] = [(w - 20) / cols, (h - 16) / rows];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      const k = j * cols + i;
      const tilt = (hash(k + 5) - 0.5) * 0.3;
      const [cx, cy] = [x0 + 10 + (i + 0.5) * cw, y0 + 8 + (j + 0.5) * ch];
      const [pw, ph] = [cw * (0.54 + hash(k + 14) * 0.36), ch * (0.51 + hash(k + 21) * 0.37)];
      pen.save();
      pen.translate(cx, cy);
      pen.rotate(tilt);
      pen.fillStyle = cards[k];
      pen.fillRect(-pw / 2, -ph / 2, pw, ph);
      pen.lineWidth = 3;
      if (!blank) drawing(pen, k, pw, ph);
      pen.restore();
    }
  }
}

// One child's drawing on a card pw by ph about its middle.
function drawing(pen, k, pw, ph) {
  const s = Math.min(pw, ph);
  const disc = (x, y, r, fill) => {
    pen.fillStyle = fill;
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  };
  if (k === 0) {
    disc(0, 0, s * 0.2, '#F4B400');
    pen.strokeStyle = '#F08A00';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU;
      pen.beginPath();
      pen.moveTo(Math.cos(a) * s * 0.26, Math.sin(a) * s * 0.26);
      pen.lineTo(Math.cos(a) * s * 0.38, Math.sin(a) * s * 0.38);
      pen.stroke();
    }
  } else if (k === 1) {
    pen.fillStyle = '#D9483B';
    pen.beginPath();
    pen.moveTo(-s * 0.3, -s * 0.02);
    pen.lineTo(0, -s * 0.32);
    pen.lineTo(s * 0.3, -s * 0.02);
    pen.fill();
    pen.fillStyle = '#F2C14E';
    pen.fillRect(-s * 0.24, -s * 0.02, s * 0.48, s * 0.32);
    pen.fillStyle = '#5B3A22';
    pen.fillRect(-s * 0.05, s * 0.1, s * 0.1, s * 0.2);
  } else if (k === 2) {
    ['#E53935', '#FB8C00', '#FDD835', '#43A047', '#1E88E5'].forEach((c, i) => {
      pen.strokeStyle = c;
      pen.lineWidth = s * 0.05;
      pen.beginPath();
      pen.arc(0, s * 0.22, s * (0.38 - i * 0.06), PI, TAU);
      pen.stroke();
    });
  } else if (k === 3) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) disc(dx * s * 0.12, dy * s * 0.12 - s * 0.04, s * 0.13, '#2E8B3A');
    pen.strokeStyle = '#2E6B2A';
    pen.beginPath();
    pen.moveTo(0, s * 0.05);
    pen.quadraticCurveTo(s * 0.05, s * 0.25, s * 0.15, s * 0.36);
    pen.stroke();
  } else if (k === 4) {
    pen.fillStyle = '#1D2B6B';
    pen.fillRect(-pw * 0.46, -ph * 0.46, pw * 0.92, ph * 0.92);
    for (let i = 0; i < 7; i += 1) disc((hash(i + 80) - 0.5) * pw * 0.8, (hash(i + 90) - 0.5) * ph * 0.8, 2.5 + hash(i) * 3, '#FFF6C0');
    disc(s * 0.12, -s * 0.05, s * 0.14, '#E8E8E8');
  } else if (k === 5) {
    pen.strokeStyle = '#3C8D2F';
    pen.beginPath();
    pen.moveTo(0, s * 0.38);
    pen.lineTo(0, -s * 0.02);
    pen.stroke();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU;
      disc(Math.cos(a) * s * 0.13, -s * 0.12 + Math.sin(a) * s * 0.13, s * 0.09, '#E05297');
    }
    disc(0, -s * 0.12, s * 0.08, '#F7C531');
  } else if (k === 6) {
    disc(0, 0, s * 0.18, '#7E57C2');
    pen.strokeStyle = '#F2A03D';
    pen.lineWidth = s * 0.04;
    pen.beginPath();
    pen.ellipse(0, 0, s * 0.36, s * 0.1, -0.35, 0, TAU);
    pen.stroke();
  } else {
    pen.strokeStyle = '#1E88E5';
    pen.lineWidth = s * 0.05;
    for (let row = 0; row < 3; row += 1) {
      pen.beginPath();
      for (let i = 0; i <= 12; i += 1) pen.lineTo(-pw * 0.4 + (i / 12) * pw * 0.8, -s * 0.18 + row * s * 0.18 + Math.sin(i * 1.3) * s * 0.05);
      pen.stroke();
    }
  }
}

// The round white fan high on the rack wall (44): a white rim, its grille in rings, a dark hub.
function fan(pen, [x0, y0, w, h]) {
  const [cx, cy, r] = [x0 + w / 2, y0 + h / 2, w / 2];
  pen.fillStyle = '#DADAD4';
  pen.fillRect(x0, y0, w, h);
  pen.fillStyle = '#F2F1EC';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.98, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#9EA19F';
  pen.lineWidth = 3;
  for (const k of [0.82, 0.66, 0.5, 0.34]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + PI / 4;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.2, cy + Math.sin(a) * r * 0.2);
    pen.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82);
    pen.stroke();
  }
  pen.fillStyle = '#3A3E42';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.18, 0, TAU);
  pen.fill();
}

// The rack (44): grey switch units in a frame, the slots of its toggles and the wells of its round
// sockets (rackWall stands the toggles and collars in them), white labels, a few lit lamps, the
// rails down its sides. UNITS is each unit's share of its height, from the top.
const UNITS = [0.16, 0.22, 0.12, 0.2, 0.18];
function rack(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#3F4449';
  pen.fillRect(x0, y0, w, h);
  pen.fillStyle = '#9AA0A5';
  pen.fillRect(x0, y0, w * 0.05, h);
  pen.fillRect(x0 + w * 0.95, y0, w * 0.05, h);
  const legends = ['VIDEO SELECT', 'CAMERA INPUT', 'ENCODER STATUS', 'MONITOR ROUTING', 'SERVICE INPUT'];
  let y = y0 + h * 0.03;
  UNITS.forEach((part, u) => {
    const uh = h * part - 6;
    pen.fillStyle = u % 2 ? '#6B7176' : '#757B80';
    pen.fillRect(x0 + w * 0.07, y, w * 0.86, uh);
    pen.fillStyle = '#D4D7CE';
    pen.fillRect(x0 + w * 0.1, y + uh * 0.08, w * 0.31, Math.max(8, uh * 0.14));
    text(pen, legends[u], x0 + w * 0.112, y + uh * 0.16, {
      font: fitFont(pen, legends[u], w * 0.28, Math.max(7, Math.round(uh * 0.1)), MONO, 600),
      color: '#333A37', base: 'middle',
    });
    const kind = u % 3;
    for (let i = 0; i < 8; i += 1) {
      const sx = x0 + w * (0.12 + i * 0.1);
      if (kind === 0) {
        pen.fillStyle = '#1F2226';
        pen.fillRect(sx, y + uh * 0.4, w * 0.035, uh * 0.35);
      } else if (kind === 1) {
        pen.fillStyle = '#25282C';
        pen.beginPath();
        pen.ellipse(sx + w * 0.02, y + uh * 0.55, w * 0.024, h * 0.015, 0, 0, TAU);
        pen.fill();
        pen.fillStyle = '#B7BBBE';
        pen.beginPath();
        pen.ellipse(sx + w * 0.02, y + uh * 0.55, w * 0.009, h * 0.0056, 0, 0, TAU);
        pen.fill();
      } else {
        pen.fillStyle = hash(u * 13 + i) > 0.5 ? '#7FE08A' : '#F2B33D';
        pen.fillRect(sx, y + uh * 0.5, w * 0.03, uh * 0.14);
      }
    }
    y += h * part;
  });
}

// A white locker door (44): a seam, a recessed dark handle, a small label.
function locker(pen, [x0, y0, w, h]) {
  pen.fillStyle = '#E4E4DE';
  pen.fillRect(x0, y0, w, h);
  pen.strokeStyle = '#A9ACA8';
  pen.lineWidth = 5;
  pen.strokeRect(x0 + 3, y0 + 3, w - 6, h - 6);
  pen.fillStyle = '#2C3034';
  pen.fillRect(x0 + w * 0.38, y0 + h * 0.14, w * 0.24, h * 0.07);
  pen.fillStyle = '#F7F7F2';
  pen.fillRect(x0 + w * 0.3, y0 + h * 0.3, w * 0.4, h * 0.1);
  pen.fillStyle = '#5C6064';
  pen.fillRect(x0 + w * 0.34, y0 + h * 0.34, w * 0.32, h * 0.02);
}

function extinguisherLabel(pen, [x, y, w, h]) {
  pen.fillStyle = '#E1DFCF';
  pen.fillRect(x, y, w, h);
  text(pen, 'FIRE EXTINGUISHER', x + w / 2, y + h * 0.28, { font: fitFont(pen, 'FIRE EXTINGUISHER', w * 0.9, 24, MONO, 700), color: '#822F26', align: 'center', base: 'middle' });
  pen.fillStyle = '#4E514C';
  for (let i = 0; i < 4; i += 1) pen.fillRect(x + 22, y + h * (0.46 + i * 0.1), w * (0.56 + 0.31 * hash(i + 3)), 2);
}

function cameraLegend(pen, w, h) {
  overlay('OBSERVATION ROOM', '1')(pen, w, h);
  const color = 'rgba(240,244,246,0.86)';
  pen.clearRect(w * 0.043, h * 0.93, w * 0.56, h * 0.07);
  text(pen, 'ENTRY.  HM - D.0062', w * 0.06, h * 0.98, { font: `600 ${Math.round(h * 0.033)}px ${MONO}`, color, base: 'bottom' });
  pen.strokeStyle = color;
  pen.lineWidth = h * 0.002;
  for (const [label, cy] of [['R', 0.27], ['B', 0.315]]) {
    pen.beginPath();
    pen.arc(w * 0.927, h * cy, h * 0.015, 0, TAU);
    pen.stroke();
    text(pen, label, w * 0.927, h * cy, { font: `600 ${Math.round(h * 0.018)}px ${MONO}`, color, align: 'center', base: 'middle' });
  }
}

// CAM. 1 draws the same geometry the owner walks through. Only the monitor schedules a capture.
// The recording legend is a separate plane, so it can never appear inside its own picture.
function surveillance(scene, zone, x, y, z, w, h) {
  const camera = new THREE.PerspectiveCamera(OBSERVATION_CAMERA.fov, CAMERA_SIZE[0] / CAMERA_SIZE[1], 0.025, 8);
  camera.position.set(...OBSERVATION_CAMERA.eye);
  camera.up.set(...OBSERVATION_CAMERA.up);
  camera.lookAt(...OBSERVATION_CAMERA.look);
  const target = new THREE.WebGLRenderTarget(...CAMERA_SIZE, { type: THREE.HalfFloatType });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
    map: target.texture, color: '#D7E1D8', fog: false,
  }));
  screen.position.set(x, y, z);
  screen.rotation.y = -PI / 2;
  screen.name = 'hm-observation-monitor';
  screen.material.addEventListener('dispose', () => target.dispose());
  zone.add(screen);
  const words = sign(zone, w, h, cameraLegend, { x: x - 0.001, y, z, ry: -PI / 2, ppm: 900, fog: false, transparent: true });
  words.name = 'hm-observation-camera-legend';
  const feed = { tick: 0, drawn: -1 };

  const previous = scene.onBeforeRender;
  const frustum = new THREE.Frustum();
  const viewProjection = new THREE.Matrix4();
  const bounds = new THREE.Sphere(screen.position.clone(), Math.hypot(w, h) / 2);
  scene.onBeforeRender = function (renderer, root, view, currentTarget) {
    if (view === camera) return;
    previous.call(this, renderer, root, view, currentTarget);
    if (!zone.visible || !screen.visible || feed.drawn === feed.tick || view.matrixWorld.elements[12] >= x) return;
    viewProjection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    bounds.center.setFromMatrixPosition(screen.matrixWorld);
    if (!frustum.intersectsSphere(bounds)) return;
    const face = renderer.getActiveCubeFace();
    const level = renderer.getActiveMipmapLevel();
    const xr = renderer.xr.enabled;
    const shadows = renderer.shadowMap.autoUpdate;
    const reset = renderer.info.autoReset;
    const showWords = words.visible;
    const hidden = scene.children.filter((child) => child !== zone && child.userData.zone && child.visible);
    screen.visible = false;
    words.visible = false;
    for (const child of hidden) child.visible = false;
    try {
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.info.autoReset = false;
      renderer.setRenderTarget(target);
      if (!renderer.autoClear) renderer.clear();
      renderer.render(scene, camera);
      feed.drawn = feed.tick;
    } finally {
      renderer.setRenderTarget(currentTarget, face, level);
      renderer.xr.enabled = xr;
      renderer.shadowMap.autoUpdate = shadows;
      renderer.info.autoReset = reset;
      if (view.viewport !== undefined) renderer.state.viewport(view.viewport);
      for (const child of hidden) child.visible = true;
      screen.visible = true;
      words.visible = showWords;
    }
  };
  return feed;
}

///////////////
// Building
///////////////

// A picture of the canvas laid on a flat piece: its middle c, `right` the way the eye sees to its
// right, `w` by `h`, facing `n`, showing the canvas's region `at`.
function decal(into, c, right, n, w, h, at) {
  const [px, py, pw, ph] = at;
  const [u0, u1, v0, v1] = [(px + 2) / ATLAS, (px + pw - 2) / ATLAS, 1 - (py + ph - 2) / ATLAS, 1 - (py + 2) / ATLAS];
  const p = (s, t) => [0, 1, 2].map((d) => c[d] + right[d] * s * (w / 2) + (d === 1 ? t * (h / 2) : 0));
  quad(into, [p(-1, -1), p(1, -1), p(1, 1), p(-1, 1)], n, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

// A round picture of the canvas: a disc of radius r about c, facing n, `right` as above, showing
// the circle drawn in region `at`.
function roundDecal(into, c, right, n, r, at, sides = 20) {
  const [px, py, pw, ph] = at;
  const [mu, mv, ru, rv] = [(px + pw / 2) / ATLAS, 1 - (py + ph / 2) / ATLAS, pw / 2 / ATLAS, ph / 2 / ATLAS];
  const p = (a) => [0, 1, 2].map((d) => c[d] + right[d] * Math.cos(a) * r + (d === 1 ? Math.sin(a) * r : 0));
  for (let i = 0; i < sides; i += 1) {
    const [a, b] = [(i / sides) * TAU, ((i + 1) / sides) * TAU];
    const corners = [c, p(a), p(b)];
    const uvs = [[mu, mv], [mu + Math.cos(a) * ru, mv + Math.sin(a) * rv], [mu + Math.cos(b) * ru, mv + Math.sin(b) * rv]];
    const face = [0, 1, 2].map((d) => (corners[1][(d + 1) % 3] - c[(d + 1) % 3]) * (corners[2][(d + 2) % 3] - c[(d + 2) % 3]) - (corners[1][(d + 2) % 3] - c[(d + 2) % 3]) * (corners[2][(d + 1) % 3] - c[(d + 1) % 3]));
    const order = face[0] * n[0] + face[1] * n[1] + face[2] * n[2] >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...corners[k]);
      into.normal.push(...n);
      into.uv.push(...uvs[k]);
    }
  }
}

// A box `w` by `h` by `d` about [x, y, z] with its edges rolled to `r`, the light turning round them;
// `axes` its own three directions, when it does not stand square to the room; `bare` the side against a
// wall, left open ('+y' for the ceiling's).
function eased(into, w, h, d, x, y, z, { r = 0.012, steps = 1, axes = null, bare = null } = {}) {
  const shape = roundedBox(w, h, d, r, steps);
  const turn = (p, k) => (axes ? [0, 1, 2].map((e) => p[k] * axes[0][e] + p[k + 1] * axes[1][e] + p[k + 2] * axes[2][e]) : [p[k], p[k + 1], p[k + 2]]);
  const [at, normal] = [shape.attributes.position.array, shape.attributes.normal.array];
  const side = at.length / 6;  // each of its six sides lies in turn: -x, +x, -y, +y, -z, +z
  const open = bare === null ? -1 : 'xyz'.indexOf(bare[1]) * 2 + (bare[0] === '+' ? 1 : 0);
  for (let k = 0; k < at.length; k += 3) {
    if (Math.floor(k / side) === open) continue;
    const p = turn(at, k);
    into.position.push(p[0] + x, p[1] + y, p[2] + z);
    into.normal.push(...turn(normal, k));
    into.uv.push(0, 0);
  }
  shape.dispose();
}

// A moulding: `profile`, a run of [r, h, heap] (the heap that takes the length after it), carried
// along `ring(r, h)`, the points of its path. Each bend of the profile is eased by `ease` in
// `turns` lengths and the light rolls over the whole. Its first half faces `facing`.
function moulding(profile, ring, facing, { ease = 0.006, turns = 1 } = {}) {
  const run = [];
  profile.forEach(([r, h, heap], k) => {
    const [before, after] = [profile[k - 1], profile[k + 1]];
    if (!before || !after) {
      run.push([r, h, heap]);
      return;
    }
    const near = ([a, b]) => {
      const d = Math.min(ease / Math.hypot(a - r, b - h), 0.45);
      return [r + (a - r) * d, h + (b - h) * d];
    };
    bend(near(before), [r, h], near(after), turns).forEach((p, i) => run.push([...p, i === turns || (turns > 1 && i >= turns / 2) ? heap : before[2]]));
  });
  // How far along its own heap's stretch of the profile each length starts and ends, 0 to 1.
  const spans = run.slice(1).map(([r, h], k) => Math.hypot(r - run[k][0], h - run[k][1]));
  const share = [];
  for (let k = 0; k < spans.length;) {
    let end = k;
    while (end < spans.length && run[end][2] === run[k][2]) end += 1;
    const whole = spans.slice(k, end).reduce((sum, v) => sum + v, 0) || 1;
    for (let along = 0; k < end; k += 1) {
      share.push([along / whole, (along + spans[k]) / whole]);
      along += spans[k];
    }
  }
  const rings = run.map(([r, h]) => ring(r, h));
  const [corners, uvs, heaps] = [[], [], []];
  const sum = [0, 0, 0];
  for (let k = 0; k < spans.length; k += 1) {
    const [near, far] = [rings[k], rings[k + 1]];
    for (let i = 0; i < near.length - 1; i += 1) {
      const face = [near[i], near[i + 1], far[i + 1], far[i]];
      const [u0, u1] = [i / (near.length - 1), (i + 1) / (near.length - 1)];
      corners.push(face);
      uvs.push([[u0, share[k][0]], [u1, share[k][0]], [u1, share[k][1]], [u0, share[k][1]]]);
      heaps.push(run[k][2]);
      if (k >= spans.length / 2) continue;
      const [p, q] = [[0, 2], [1, 3]].map(([a, b]) => face[b].map((v, d) => v - face[a][d]));  // its diagonals
      for (let d = 0; d < 3; d += 1) sum[d] += p[(d + 1) % 3] * q[(d + 2) % 3] - p[(d + 2) % 3] * q[(d + 1) % 3];
    }
  }
  const order = sum[0] * facing[0] + sum[1] * facing[1] + sum[2] * facing[2] >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  const loose = new THREE.BufferGeometry();
  loose.setAttribute('position', new THREE.Float32BufferAttribute(corners.flatMap((face) => order.flatMap((k) => face[k])), 3));
  const normal = smoothed(loose, 1).attributes.normal.array;
  heaps.forEach((into, f) => order.forEach((k, i) => {
    into.position.push(...corners[f][k]);
    into.normal.push(...normal.subarray((f * 6 + i) * 3, (f * 6 + i) * 3 + 3));
    into.uv.push(...uvs[f][k]);
  }));
  loose.dispose();
}

// The paths a moulding is carried along: a circle round the way x, y or z through a middle.
const round = (axis, [cx, cy, cz], sides) => (r, h) => Array.from({ length: sides + 1 }, (_, i) => {
  const a = ((i % sides) / sides) * TAU;
  const [s, c] = [r * Math.sin(a), r * Math.cos(a)];
  if (axis === 'x') return [cx + h, cy + s, cz + c];
  if (axis === 'y') return [cx + s, cy + h, cz + c];
  return [cx + c, cy + s, cz + h];
});

// A slack run through the points, as a cable hangs.
const slack = (points, lengths = 18) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal').getPoints(lengths).map((p) => p.toArray());

// A convex outline [x, y] pulled in by d along every side (its corners going round
// counterclockwise).
function inset(points, d) {
  const n = points.length;
  const lines = points.map((a, i) => {
    const b = points[(i + 1) % n];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dy);
    return { a: [a[0] - (dy / l) * d, a[1] + (dx / l) * d], dir: [dx / l, dy / l] };
  });
  return lines.map((l1, i) => {
    const l0 = lines[(i + n - 1) % n];
    const den = l0.dir[0] * l1.dir[1] - l0.dir[1] * l1.dir[0];
    const t = ((l1.a[0] - l0.a[0]) * l1.dir[1] - (l1.a[1] - l0.a[1]) * l1.dir[0]) / den;
    return [l0.a[0] + l0.dir[0] * t, l0.a[1] + l0.dir[1] * t];
  });
}

// The two faces of the approach frame share a short toothed sleeve. The floor continues through it.
function circularThreshold(into) {
  const { c, z, r } = APPROACH;
  const [x, y] = c;
  const front = z - 0.105;
  const back = z + 0.095;
  const outer = r + 0.09;
  const toe = Y - 0.09;
  const sides = 60;
  const sweep = Array.from({ length: sides + 1 }, (_, i) => (1.75 + (1.5 * i) / sides) * PI);
  const path = (radius, at) => {
    const arc = sweep.map((a) => [x + radius * Math.cos(a), y + radius * Math.sin(a), at]);
    return [[arc[0][0], toe, at], ...arc, [arc.at(-1)[0], toe, at]];
  };
  const hole = path(outer, front).map(([px, py]) => [px - B.x[0], py]);
  for (const [at, toward] of [[front, -1], [back, 1]]) wall(into.bulkhead, [B.x[0], at], [B.x[1], at], Y - 0.1, TOP, [x, at + toward], [hole], 3);
  // Its section: flush with the wall, a groove run round it, through the sleeve and back out.
  const face = (at, toward) => [
    [outer, at, into.edge], [r + 0.069, at, into.edge], [r + 0.065, at - toward * 0.01, into.bulkhead],
    [r + 0.018, at - toward * 0.01, into.edge], [r + 0.014, at, into.edge],
  ];
  const far = face(back, 1).reverse().map(([radius, at], i) => [radius, at, i === 1 ? into.bulkhead : into.edge]);
  moulding([...face(front, -1), [r, front, into.gasket], [r, back, into.edge], ...far], path, [0, 0, -1], { ease: 0.009 });
  for (let i = 0; i < 84; i += 1) {
    const a = (1.75 + (1.5 * (i + 0.5)) / 84) * PI;
    const radial = [Math.cos(a), Math.sin(a), 0];
    const along = [-radial[1], radial[0], 0];
    block(into.teeth, [x + radial[0] * (r + 0.001), y + radial[1] * (r + 0.001), front + 0.045], [radial, along, [0, 0, 1]], [0.011, 0.009, 0.025], ['+u']);
  }
  // A shallow perforated panel over the right-hand cheek, with raised fastenings at its corners.
  const [gx, gy] = [-1.33, Y + 0.83];
  eased(into.edge, 0.44, 0.95, 0.045, gx, gy, front - 0.022, { r: 0.016, steps: 2, bare: '+z' });
  eased(into.gasket, 0.4, 0.87, 0.013, gx, gy, front - 0.048, { r: 0.005, bare: '+z' });
  for (let i = 0; i < 25; i += 1) cube(into.teeth, 0.388, 0.009, 0.012, gx, gy + (i - 12) * 0.033, front - 0.055, ['+w']);
}

// Pale machined flanges, rolled seals, and eight independently trimmed faces around the round hub.
function octagonWindow(zone, into) {
  const profile = [
    [1.105, OZ, into.warmMetal],
    [1.06, OZ - 0.044, into.edge],
    [1.027, OZ - 0.047, into.silver],
    [0.942, OZ - 0.1, into.warmMetal],
    [0.93, OZ - 0.055, into.gasket],
    [0.914, OZ - 0.052, into.silver],
    [R, PANE, null],
  ];
  moulding(profile, (r, z) => {
    const points = octagon(r, z);
    return [...points, points[0]];
  }, [0, 0, -1], { ease: 0.013, turns: 2 });
  for (const x of POSTS) {
    eased(into.warmMetal, 0.082, 2.03, 0.061, x, Y + 1.19, OZ - 0.042, { r: 0.022, steps: 2, bare: '+z' });
    rod(into.windowLight, [x, Y + 0.33, OZ - 0.0705], [x, Y + 2.11, OZ - 0.0705], 0.0115, 12);
  }
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * TAU;
    const [u, v] = [[Math.cos(a), Math.sin(a), 0], [-Math.sin(a), Math.cos(a), 0]];
    const mid = (HUB[1] + R) / 2 - 0.01;
    const length = (R - HUB[1]) / 2 + 0.02;
    eased(into.silver, 2 * length, 2 * MULLION.half, PANE - MULLION.front, OX + u[0] * mid, OY + u[1] * mid, (MULLION.front + PANE) / 2, { r: 0.02, steps: 2, axes: [u, v, [0, 0, 1]], bare: '+z' });
    for (const r of [0.42, 0.74, 0.81]) {
      const [x, y] = corner(i, r);
      annulus(into.teeth, [x, y], 0.003, 0.011, MULLION.front - 0.001, -1, 10);
    }
  }
  moulding([[HUB[1], PANE, into.warmMetal], [HUB[1], MULLION.front, into.silver], [HUB[0], MULLION.front, into.gasket], [HUB[0], PANE, into.gasket]],
    round('z', [OX, OY, 0], 64), [0, 0, -1], { ease: 0.016, turns: 4 });
  annulus(into.windowLight, [OX, OY], HUB[0] - 0.01, HUB[0], PANE - 0.015, -1, 64);
  for (let i = 0; i < 8; i += 1) {
    const pane = [corner(i, HUB[1]), corner(i, R), corner(i + 1, R), corner(i + 1, HUB[1])];
    for (const [heap, d0, d1, z] of [
      [into.silver, 0.019, 0.039, PANE - 0.024],
      [into.windowLight, 0.039, 0.047, PANE - 0.026],
      [into.blue, 0.047, 0.054, PANE - 0.019],
    ]) {
      const [outer, inner] = [inset(pane, d0), inset(pane, d1)];
      for (let k = 0; k < 4; k += 1) quad(heap, [outer[k], outer[(k + 1) % 4], inner[(k + 1) % 4], inner[k]].map(([x, y]) => [x, y, z]), [0, 0, -1]);
    }
  }
  for (const [x, y] of FITTINGS) {
    eased(into.edge, 0.129, 0.119, 0.05, x, y, OZ - 0.025, { r: 0.017, steps: 2, bare: '+z' });
    eased(into.warmMetal, 0.088, 0.08, 0.014, x, y, OZ - 0.052, { r: 0.006, bare: '+z' });
    cube(into.silver, 0.05, 0.008, 0.002, x, y + 0.02, OZ - 0.06, ['+w']);
  }
  const shape = new THREE.CircleGeometry(R, 8, PI / 8);
  const reflection = new THREE.Mesh(shape.clone(), new THREE.MeshBasicMaterial({
    map: canvasTex(128, 128, (pen, w, h) => {
      const sheen = pen.createLinearGradient(0, h, w * 0.55, 0);
      sheen.addColorStop(0, 'rgba(186,169,139,0.28)');
      sheen.addColorStop(0.36, 'rgba(166,164,151,0.24)');
      sheen.addColorStop(0.63, 'rgba(222,210,180,0.48)');
      sheen.addColorStop(1, 'rgba(165,178,170,0.32)');
      pen.fillStyle = sheen;
      pen.fillRect(0, 0, w, h);
    }),
    transparent: true,
    depthWrite: false,
    fog: false,
  }));
  const pane = new THREE.Mesh(shape, basic('#272A28', { fog: false }));
  pane.position.set(OX, OY, PANE);
  pane.rotation.y = PI;
  pane.userData.outside = 'screen';
  pane.userData.view = 'octagon';
  pane.name = 'hm-octagon';
  zone.add(pane);
  reflection.position.copy(pane.position);
  reflection.position.z -= 0.008;
  reflection.rotation.y = PI;
  reflection.name = 'hm-octagon-coating';
  zone.add(reflection);
  return { pane, held: twinScreen(pane) };
}

// The detached ladder rests on its side, with rubber feet, welded rungs and a stowage clasp.
function lyingLadder(into) {
  const [x0, x1] = [-0.88, 1.43];
  const [low, high] = [Y + 0.055, Y + 0.345];
  const [z0, z1] = [OZ - 0.145, OZ - 0.08];
  for (const [y, z] of [[low, z0], [high, z1]]) {
    eased(into.silver, x1 - x0, 0.045, 0.053, (x0 + x1) / 2, y, z, { r: 0.016, steps: 2 });
    cube(into.warmMetal, x1 - x0 - 0.04, 0.008, 0.008, (x0 + x1) / 2, y + 0.015, z - 0.028, ['+w']);
    for (const x of [x0, x1]) eased(into.edge, 0.065, 0.054, 0.064, x, y, z, { r: 0.018 });
  }
  for (let i = 0; i < 8; i += 1) {
    const x = x0 + 0.13 + i * 0.29;
    rod(into.silver, [x, low, z0], [x, high, z1], 0.015, 8);
    rod(into.warmMetal, [x, low, z0], [x, low + 0.035, z0 + 0.009], 0.022, 8);
  }
  for (const x of [x0 + 0.21, x1 - 0.23]) {
    eased(into.edge, 0.08, 0.041, 0.16, x, Y + 0.023, z0 + 0.016, { r: 0.016 });
    cube(into.warmMetal, 0.036, 0.101, 0.052, x, Y + 0.078, z0 - 0.028);
  }
  eased(into.red, 0.08, 0.084, 0.023, x1 - 0.46, Y + 0.11, z0 + 0.04);
}

// The sealed service throat (44), from the segmented red paint down through nested silver steps.
function sealedHatch(zone, into, mats) {
  const { at, inner, outer } = REFERENCE_OPENINGS.observationRed;
  const [hx, hz] = at;
  const collars = bin();
  const profile = [
    [outer, Y - 0.002, into.redRim],
    [outer - 0.013, Y + 0.02, into.redRim],
    [0.612, Y + 0.02, into.warmMetal],
    [0.599, Y + 0.028, collars],
    [0.574, Y + 0.026, into.gasket],
    [0.569, Y + 0.039, collars],
    [0.552, Y + 0.041, collars],
    [0.534, Y + 0.006, into.gasket],
    [0.527, Y - 0.015, collars],
    [inner, Y - 0.049, collars],
    [0.484, Y - 0.064, into.edge],
    [0.477, Y - 0.11, collars],
    [0.467, Y - 0.14, collars],
    [0.449, Y - 0.149, into.gasket],
    [0.446, Y - 0.22, into.edge],
    [0.446, Y - 0.72, null],
  ];
  moulding(profile, round('y', [hx, 0, hz], 64), [0, 1, 0], { ease: 0.005 });
  for (let i = 0; i < 18; i += 1) {
    const a = (i / 18) * TAU;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    const [rx, rz] = [hx + s * 0.552, hz + c * 0.552];
    plate(into.edge, circle(0.011, 12, [rx, rz]), Y + 0.023);
    plate(into.teeth, circle(0.005, 8, [rx, rz]), Y + 0.024);
    if (i % 3 !== 0) continue;
    block(into.edge, [hx + s * 0.577, Y + 0.03, hz + c * 0.577], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [0.038, 0.006, 0.014], ['-v']);
    block(into.silver, [hx + s * 0.56, Y + 0.035, hz + c * 0.56], [[c, 0, -s], [0, 1, 0], [s, 0, c]], [0.018, 0.009, 0.014], ['-v']);
  }
  plate(into.gasket, circle(0.446, 64, at), Y - 0.72);
  floorRing(into.edge, at, Y - 0.711, 0.38, 0.41, 1, { sides: 56 });
  for (const a of [PI / 4, -PI / 4]) {
    block(into.edge, [hx, Y - 0.7, hz], [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]], [0.35, 0.012, 0.025], ['-v']);
  }
  mesh(zone, collars, mats.silver, 'hm-observation-hatch-collars');
}

// The -z wall (44): white grid cabinets along its top, the red extinguisher on its brackets beside
// them, the teal panel of pictures and a grid panel under them, lockers along its foot.
function aftWall(into, panels) {
  const z = B.z[0];
  const n = [0, 0, 1];
  const right = [1, 0, 0];
  for (const x of [-1.03, -0.03, 1.01]) {
    eased(into.edge, 0.96, 0.49, 0.12, x, TOP - 0.29, z + 0.06, { r: 0.018, steps: 2, bare: '-z' });
    eased(into.white, 0.924, 0.46, 0.027, x, TOP - 0.29, z + 0.115, { r: 0.012, steps: 2, bare: '-z' });
    decal(panels, [x, TOP - 0.29, z + 0.13], right, n, 0.898, 0.434, AT.grid);
    for (const offset of [-0.12, 0.12]) cube(into.teeth, 0.048, 0.012, 0.026, x + offset, TOP - 0.48, z + 0.143, ['-w']);
  }
  const [ex, ey, ez] = [0.22, TOP - 0.41, z + 0.233];
  moulding([
    [0.004, -0.318, into.edge], [0.074, -0.318, into.edge], [0.084, -0.306, into.edge], [0.084, -0.28, into.red], [0.082, -0.278, into.red],
    [0.082, 0.2, into.red], [0.066, 0.24, into.silver], [0.042, 0.262, into.edge], [0.037, 0.33, into.edge], [0.004, 0.332, into.edge],
  ], round('x', [ex, ey, ez], 28), [-1, 0, 0], { ease: 0.012 });
  pipe(into.gasket, slack([[ex + 0.326, ey, ez], [ex + 0.366, ey - 0.025, ez + 0.012], [ex + 0.366, ey - 0.087, ez + 0.024], [ex + 0.313, ey - 0.125, ez + 0.023]], 10), 0.012, 8);
  for (const x of [ex - 0.21, ex + 0.13]) {
    cube(into.steel, 0.03, 0.17, 0.17, x, ey, ez - 0.1, ['-w']);
    rod(into.gasket, [x - 0.015, ey, ez], [x + 0.015, ey, ez], 0.086, 32);
  }
  // Its label, bent round the bottle.
  const [lx, ly, lw, lh] = AT.extinguisher;
  const strips = 6;
  for (let i = 0; i < strips; i += 1) {
    const [a, b] = [i, i + 1].map((k) => 0.48 - (k / strips) * 0.9);
    const p = (side, t) => [ex - 0.035 + side * 0.113, ey + 0.0832 * Math.sin(t), ez + 0.0832 * Math.cos(t)];
    const [u0, u1, v0, v1] = [(lx + 2) / ATLAS, (lx + lw - 2) / ATLAS, 1 - (ly + (lh * i) / strips) / ATLAS, 1 - (ly + (lh * (i + 1)) / strips) / ATLAS];
    const from = panels.normal.length;
    quad(panels, [p(-1, a), p(-1, b), p(1, b), p(1, a)], n, [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]);
    for (let k = from; k < panels.normal.length; k += 3) {
      const at = [panels.position[k + 1] - ey, panels.position[k + 2] - ez];
      panels.normal.splice(k, 3, 0, at[0] / 0.0832, at[1] / 0.0832);
    }
  }

  eased(into.edge, 1.8, 0.67, 0.047, 0.08, Y + 1.43, z + 0.025, { r: 0.014, steps: 2, bare: '-z' });
  decal(panels, [0.08, Y + 1.43, z + 0.05], right, n, 1.77, 0.64, AT.stickers);
  eased(into.white, 0.59, 0.68, 0.042, 1.25, Y + 1.43, z + 0.024, { r: 0.014, steps: 2, bare: '-z' });
  decal(panels, [1.25, Y + 1.43, z + 0.046], right, n, 0.56, 0.65, AT.grid);
  const [fanX, fanY] = [1.27, TOP - 0.64];
  moulding([[0.157, 0.04, into.edge], [0.157, 0.076, into.silver], [0.151, 0.098, into.silver], [0.138, 0.098, into.silver], [0.134, 0.089, into.silver], [0.1, 0.089, into.silver]],
    round('z', [fanX, fanY, z], 40), n);
  roundDecal(panels, [fanX, fanY, z + 0.091], right, n, 0.136, AT.fan, 40);
  for (let i = 0; i < 4; i += 1) {
    const x = -1.2 + i * 0.8;
    eased(into.white, 0.772, 0.67, 0.132, x, Y + 0.335, z + 0.066, { r: 0.014, steps: 2, bare: '-z' });
    decal(panels, [x, Y + 0.335, z + 0.133], right, n, 0.744, 0.64, AT.locker);
    cube(into.edge, 0.13, 0.022, 0.013, x, Y + 0.54, z + 0.138, ['-w']);
  }
}

// The -x wall (44): the tally on its board, its frame and a marker on its ledge; a grid cabinet up
// over the ladder's end.
function tallyWall(into, panels) {
  const x = B.x[0];
  const { y: [y0, y1] } = LAYOUT.tally;
  const [z0, z1] = [B.z[0] + 0.09, APPROACH.z - 0.16];
  const [cz, cy] = [(z0 + z1) / 2, (y0 + y1) / 2];
  cube(into.white, 0.02, y1 - y0, z1 - z0, x + 0.01, cy, cz);
  decal(panels, [x + 0.021, cy, cz], [0, 0, -1], [1, 0, 0], z1 - z0, y1 - y0, AT.tally);
  for (const y of [y0, y1]) eased(into.rib, 0.04, 0.035, z1 - z0 + 0.035, x + 0.02, y, cz, { r: 0.012, bare: '-x' });
  for (const z of [z0, z1]) eased(into.rib, 0.038, y1 - y0, 0.035, x + 0.02, cy, z, { r: 0.012, bare: '-x' });
  eased(into.rib, 0.05, 0.02, z1 - z0, x + 0.045, y0 - 0.02, cz, { r: 0.008 });
  rod(into.dark, [x + 0.05, y0, cz + 0.25], [x + 0.05, y0, cz + 0.38], 0.011, 6);
  eased(into.white, 0.12, 0.5, 1.2, x + 0.06, TOP - 0.3, 1.6, { r: 0.014, steps: 2, bare: '-x' });
  decal(panels, [x + 0.121, TOP - 0.3, 1.6], [0, 0, -1], [1, 0, 0], 1.172, 0.472, AT.grid);
}

// The +x wall (44): the rack of switch units with its cables, the monitor and
// the blue padded bag at its +z end.
function rackWall(scene, zone, into, panels) {
  const x = B.x[1] + 0.06;
  const [z0, z1, y0, y1] = [-1.44, -0.09, Y + 0.16, TOP - 0.12];
  const right = [0, 0, 1];
  const n = [-1, 0, 0];
  cube(into.rackFrame, 0.08, y1 - y0, z1 - z0, x - 0.04, (y0 + y1) / 2, (z0 + z1) / 2, ['+u']);
  decal(panels, [x - 0.081, (y0 + y1) / 2, (z0 + z1) / 2], right, n, z1 - z0 - 0.04, y1 - y0 - 0.04, AT.rack);
  for (const z of [z0 + 0.043, z1 - 0.043]) {
    cube(into.steel, 0.04, y1 - y0, 0.035, x - 0.09, (y0 + y1) / 2, z, ['+u']);
    for (let i = 0; i < 9; i += 1) cube(into.teeth, 0.007, 0.015, 0.012, x - 0.113, y0 + 0.15 + i * 0.22, z, ['+u']);
  }
  for (const k of [0.06, 0.245, 0.45, 0.57, 0.79]) {
    const y = y1 - (y1 - y0) * k;
    cube(into.edge, 0.035, 0.016, z1 - z0 - 0.12, x - 0.093, y, (z0 + z1) / 2, ['+u']);
  }
  // Its toggles in their slots and the collars round its sockets, where rack() draws them.
  const [ry, rz, tall, wide] = [(y0 + y1) / 2, (z0 + z1) / 2, y1 - y0 - 0.04, z1 - z0 - 0.04];
  let top = 0.03;
  UNITS.forEach((part, u) => {
    const at = (k) => ry + (0.5 - top - (part - 0.012) * k) * tall;
    for (let i = 0; i < 8; i += 1) {
      const z = rz + (0.1 * i - 0.36) * wide;
      if (u % 3 === 0) {
        rod(into.silver, [x - 0.08, at(0.58), z - 0.003], [x - 0.114, at(0.5) + 0.012, z - 0.003], 0.0085, 10);
        rod(into.teeth, [x - 0.106, at(0.5) + 0.004, z - 0.003], [x - 0.12, at(0.5) + 0.018, z - 0.003], 0.012, 12);
      } else if (u % 3 === 1) {
        moulding([[0.043, 0, into.edge], [0.04, -0.013, into.silver], [0.031, -0.013, into.gasket], [0.026, -0.001, into.gasket]], round('x', [x - 0.081, at(0.55), z], 18), n, { ease: 0.004 });
      }
    }
    top += part;
  });
  // Cables looped down its face to the floor, and one along under the ceiling.
  const cx = x - 0.139;
  pipe(into.dark, slack([[cx, y1 - 0.05, z0 + 0.2], [cx, Y + 1.4, z0 + 0.15], [cx, Y + 0.6, z0 + 0.3], [cx, Y + 0.08, z0 + 0.25]]), 0.014, 10);
  pipe(into.blue, slack([[cx, y1 - 0.05, z0 + 0.35], [cx, Y + 1.2, z0 + 0.45], [cx, Y + 0.5, z0 + 0.4], [cx, Y + 0.08, z0 + 0.5]]), 0.012, 10);
  pipe(into.red, slack([[cx, y1 - 0.05, z1 - 0.25], [cx, Y + 1.6, z1 - 0.15], [cx, Y + 0.9, z1 - 0.3]]), 0.01, 10);
  pipe(into.dark, [[cx, y1 - 0.03, z0 + 0.2], [cx, TOP - 0.06, z1 + 0.2], [cx, TOP - 0.06, 1.2]], 0.014, 5);
  // The monitor, on a short arm.
  const [mz, my, mw, mh] = [0.88, Y + 1.45, 0.61, 0.38125];
  eased(into.edge, 0.055, mh + 0.092, mw + 0.16, x - 0.103, my, mz + 0.039, { r: 0.02, steps: 2, bare: '+x' });
  cube(into.steel, 0.082, 0.11, 0.095, x - 0.041, my, mz);
  for (let i = 0; i < 5; i += 1) {
    cube(into.gasket, 0.011, 0.039, 0.058, x - 0.135, my + (i - 2) * 0.067, mz + mw / 2 + 0.065, ['+u']);
    cube(into.teeth, 0.013, 0.018, 0.042, x - 0.143, my + (i - 2) * 0.067, mz + mw / 2 + 0.065, ['+u']);
  }
  // The blue padded bag, with a raised seam, strap and clasp on its visible face.
  const [px, py, pz] = [x - 0.15, Y + 0.227, -0.545];
  eased(into.bag, 0.13, 0.38, 0.59, px, py, pz, { r: 0.055, steps: 3, bare: '+x' });
  eased(into.bag, 0.088, 0.414, 0.63, px + 0.017, py, pz, { r: 0.042, steps: 3, bare: '+x' });
  for (const z of [pz - 0.23, pz + 0.23]) rod(into.steel, [px - 0.066, py - 0.168, z], [px - 0.066, py + 0.168, z], 0.0045, 5);
  cube(into.warmMetal, 0.014, 0.39, 0.036, px - 0.065, py, pz, ['+u']);
  eased(into.edge, 0.022, 0.065, 0.068, px - 0.068, py + 0.062, pz, { r: 0.008, bare: '+x' });
  return surveillance(scene, zone, x - 0.132, my, mz, mw, mh);
}

function redPaint(pen, w, h) {
  const falloff = pen.createLinearGradient(0, 0, 0, h);
  falloff.addColorStop(0, '#803D35');
  falloff.addColorStop(0.12, '#AC5B48');
  falloff.addColorStop(0.38, '#A54637');
  falloff.addColorStop(0.87, '#913F34');
  falloff.addColorStop(1, '#612E27');
  pen.fillStyle = falloff;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i += 1) {
    const x = (i * w) / 8;
    pen.fillStyle = 'rgba(48,31,25,0.42)';
    pen.fillRect(x, 0, 2, h);
    pen.fillStyle = 'rgba(241,163,124,0.19)';
    pen.fillRect(x + 2, 0, 1, h);
  }
  for (let i = 0; i < 800; i += 1) {
    const n = i * 6;
    pen.fillStyle = i % 3 ? 'rgba(56,25,18,0.10)' : 'rgba(245,211,169,0.19)';
    pen.fillRect(hash(n) * w, hash(n + 1) * h, 1 + hash(n + 2) * 5, 1);
  }
}

function windowLining(pen, w, h) {
  pen.fillStyle = '#B4A58C';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 4; i += 1) {
    const x = (w * i) / 4;
    const fill = pen.createLinearGradient(x, 0, x + w / 4, 0);
    fill.addColorStop(0, '#8D806A');
    fill.addColorStop(0.12, '#C2B297');
    fill.addColorStop(0.72, '#BEB095');
    fill.addColorStop(1, '#A5977F');
    pen.fillStyle = fill;
    pen.fillRect(x, 0, w / 4, h);
    for (let j = 0; j < 25; j += 1) {
      pen.fillStyle = 'rgba(231,216,184,0.25)';
      pen.fillRect(x + 1, 2 + j * (h / 25), 2, h / 47);
    }
  }
  for (let i = 0; i < 520; i += 1) {
    pen.fillStyle = i % 2 ? 'rgba(93,80,59,0.08)' : 'rgba(240,228,203,0.12)';
    pen.fillRect(w * hash(i * 4), h * hash(i * 4 + 1), 1 + 3 * hash(i * 4 + 2), 1);
  }
}

// What the room's own surfaces are made of: a photographed set over the colour each has and a little
// use, lit by the lamps and the ship's fill, none of them by itself. `deep` presses the drawing on a
// material's map into it, from `drawn` when that is drawn at another size.
const USED = { ship: 'hailmary', ahead: 0, room: 'room', grime: 0.18, spread: 0.06, chips: 0, relief: 0.12, dirt: '#2C2824', fill: 1.5 };
function worn(material, how, { map = null, drawn = map?.image, deep = 0 } = {}) {
  material.flatShading = false;
  if (map) material.map = map;
  const bump = deep ? relief(drawn, { strength: deep, wrap: true }) : null;
  if (bump) {
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.repeat.copy(map.repeat);
    material.normalMap = bump;
  }
  return wear(material, { ...USED, ...how });
}

function observationSurfaces() {
  const brushed = { set: 'metal', setScale: 0.35, setStrength: [1.5, 2, 1.3], mirror: 0.6 };
  return {
    ...surfaces(),
    bulkhead: worn(std('#393A36', { rough: 0.72, metal: 0.18 }), { set: 'panels', setScale: 1.5, setStrength: [0.16, 1.1, 0.7], mirror: 0.3, fill: 2.6 }),
    gasket: worn(std('#2E3432', { rough: 0.88 }), { set: 'leather', setScale: 0.2, setStrength: [0.4, 0.8, 0.8], fill: 2 }),
    edge: worn(std('#5C6564', { rough: 0.52, metal: 0.32 }), { set: 'steel', setScale: 0.7, setStrength: [0.5, 1, 0.8], mirror: 0.4, fill: 1.8 }),
    teeth: worn(std('#9C9D8D', { rough: 0.48, metal: 0.2 }), brushed),
    silver: worn(std('#BEC1B9', { rough: 0.43, metal: 0.24 }), brushed),
    warmMetal: worn(std('#ACA08A', { rough: 0.48, metal: 0.22 }), brushed),
    bag: worn(std('#2F6FA8', { rough: 0.85 }), { set: 'canvas', setScale: 0.2, setStrength: [0.9, 2.4, 0.8] }),
    windowLight: basic('#FFECD3', { fog: false }),
    surround: worn(std('#EFDEC4', { rough: 0.95 }), { set: 'leather', setScale: 0.45, setStrength: [0.6, 3, 1.4], mirror: 0.15 }, { map: tiled(256, 256, windowLining, [0.82, 0.42]), deep: 2 }),
    redRim: worn(std('#FFFFFF', { rough: 0.6, metal: 0.04 }), { set: 'painted', setScale: 0.6, setStrength: [0.15, 0.9, 0.8], mirror: 0.2 }, { map: canvasTex(768, 128, redPaint) }),
  };
}

export function build({ scene, zones }) {
  const zone = zones.observation;
  const mats = observationSurfaces();
  const into = {
    floor: bin(), ceiling: bin(), red: bin(), dark: bin(), rib: bin(), steel: bin(), blue: bin(),
    white: bin(), bezel: bin(), rackFrame: bin(), lamp: bin(), bulkhead: bin(), gasket: bin(),
    edge: bin(), teeth: bin(), silver: bin(), warmMetal: bin(), windowLight: bin(), redRim: bin(),
    surround: bin(), bag: bin(),
  };
  const [tube, panels, lining] = [bin(), bin(), bin()];
  const box = [[B.x[0], B.z[0]], [B.x[1], B.z[0]], [B.x[1], B.z[1]], [B.x[0], B.z[1]]];
  const { at, outer } = REFERENCE_OPENINGS.observationRed;

  plate(into.floor, box, Y, 1, [circle(outer, 64, at)]);
  sealedHatch(zone, into, mats);
  plate(into.ceiling, box, TOP, -1, [circle(HATCH.r, 28, [HATCH.x, HATCH.z])]);
  floorRing(into.rib, [HATCH.x, HATCH.z], TOP - 0.004, HATCH.r, HATCH.r + 0.1, -1);
  for (const x of [-1.15, 1.15]) cube(into.steel, 0.058, 0.024, B.z[1] - B.z[0] - 0.2, x, TOP - 0.012, (B.z[0] + B.z[1]) / 2, ['+v']);
  const lights = [[0.01, -0.99, 7.2, '#E3E8DA', 3.9], [OX, OZ - 0.53, 6.2, '#FFCF91', 3.4]];
  for (const [x, z, power, colour, distance] of lights) {
    eased(into.edge, 0.27, 0.037, 0.61, x, TOP - 0.019, z, { r: 0.014, steps: 2, bare: '+y' });
    eased(into.lamp, 0.194, 0.016, 0.526, x, TOP - 0.036, z, { r: 0.007, steps: 2, bare: '+y' });
    lamp(zone, [x, TOP - 0.17, z], colour, { power, distance, decay: 1.6, lens: false });
  }
  const camera = new THREE.Vector3(...OBSERVATION_CAMERA.eye);
  const toward = new THREE.Vector3(...OBSERVATION_CAMERA.look).sub(camera).normalize();
  const [cx, , cz] = OBSERVATION_CAMERA.eye;
  eased(into.edge, 0.158, 0.07, 0.127, cx, TOP - 0.037, cz + 0.022, { r: 0.018, steps: 2, bare: '+y' });
  rod(into.gasket, camera.clone().addScaledVector(toward, -0.066).toArray(), camera.clone().addScaledVector(toward, -0.023).toArray(), 0.035, 24);

  // The room's original walls and the warmer stitched panel facing the viewing threshold.
  room(lining, B, Y, TOP, { '+z': [octagon(1.105)] });
  mesh(zone, lining, mats.quilt, 'hm-observation-lining');
  wall(into.surround, [B.x[1] - 0.018, OZ - 0.007], [OX - 1.18, OZ - 0.007], Y + 0.012, TOP - 0.05, [OX, 0], [
    octagon(1.105).map(([x, y]) => [B.x[1] - 0.018 - x, y]),
  ]);
  circularThreshold(into);
  const own = octagonWindow(zone, into);
  lyingLadder(into);
  aftWall(into, panels);
  tallyWall(into, panels);
  const feed = rackWall(scene, zone, into, panels);

  // The ladder up through the tube to the Medical Bay's floor, on the Medical Bay's blue rails,
  // its feet on the floor, stayed to the post behind it.
  ladder(into.blue, into.steel, Y, DECKS.dorm);
  const { x: lx, rungs: lz, rails: half } = LAYOUT.ladder;
  for (const dx of [-half, half]) cube(into.steel, 0.08, 0.02, 0.1, lx + dx, Y + 0.01, lz);
  for (const y of [Y + 0.8, TOP - 0.4]) cube(into.steel, 0.04, 0.04, OZ - 0.07 - lz, lx, y, (lz + OZ - 0.07) / 2);
  hatchTube(tube, into.rib, DECKS.dorm);

  meshes(zone, into, mats, 'observation');
  mesh(zone, tube, mats.ceiling, 'hm-observation-tube');
  const pictures = (pen, w, h, blank = false) => {
    pen.scale(w / ATLAS, w / ATLAS);
    pen.fillStyle = '#D8D8D2';
    pen.fillRect(0, 0, ATLAS, ATLAS);
    tally(pen, AT.tally, blank);
    grid(pen, AT.grid);
    stickers(pen, AT.stickers, blank);
    fan(pen, AT.fan);
    rack(pen, AT.rack);
    locker(pen, AT.locker);
    extinguisherLabel(pen, AT.extinguisher);
  };
  // Read for the relief alone, never drawn with: ink and crayon left off, as they lie flat on the board.
  const small = canvasTex(ATLAS, ATLAS, (pen, w, h) => pictures(pen, w, h, true));
  const board = worn(std('#FFFFFF', { rough: 0.62 }), { set: 'plastic', setScale: 0.6, setStrength: [0.7, 1.6, 1.3], mirror: 0.15, fill: 1 },
    { map: canvasTex(2 * ATLAS, 2 * ATLAS, pictures), drawn: small.image, deep: 1.4 });
  mesh(zone, panels, board, 'hm-observation-panels');
  hitBox(zone, 'hm-ladder-observation-up', 0.8, 1.2, 0.4, HATCH.x, Y + 1.4, LAYOUT.ladder.rungs);

  return { ...own, feed };
}

export const controls = [
  { id: 'ladder-up-dorm', part: 'hm-ladder-observation-up', kind: 'ladder', act: 'go', label: 'Ladder: up to the Medical Bay', to: LADDER(DECKS.observation, DECKS.dorm).up },
];

export function idle(t, own) {
  if (!own) return;
  holdScreen(own.pane, own.held, t, RATE);
  own.feed.tick = Math.floor(t * RATE);
}

export function cockpit() {
  return {};
}