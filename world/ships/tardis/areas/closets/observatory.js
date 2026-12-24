// The observatory, behind its sonic door (kit.js has the room's coordinates): a round drum of walnut
// under a painted dome, open through a round window and the dome's slit on a deep sky (starry.js),
// with a brass refractor on its equatorial mount slowly following a star.
import { THREE, std, basic, canvasTex, lighting, shadows, FLOOR_UP, FRONT } from './kit.js';
import { TAU, hash, turned, slab, board, swept, bar, bent, hoop, dial, gear, stack, finishes, greenGlass, bankers, backs, shelve, rolled, roll, engrave, star, around, hemispheres, SERIF, heavenly, mirrored } from './starry.js';

const RAD = Math.PI / 180;
const R = 2.52;                                       // the drum's wall
const SPRING = 2.6;                                   // where the dome springs from it
const PANE = { y: 1.27, r: 0.94 };                     // the round window at the back
const SLIT = 0.56;                                    // half the dome's slit
const PILASTERS = [31, 62, 97, 132];

export function build(ctx) {
  const { room, deep, tall, plain } = ctx;
  const cz = -(FRONT + deep) / 2;
  const now = { value: 0 };
  const light = lighting(ctx, {
    lamps: [
      { at: [-2.02, 1.12, -3.0], color: '#FFB868', power: 4.2, reach: 1.3 },         // the desk's lamp
      { at: [0, 1.75, cz - R + 0.35], color: '#6E86F0', power: 3.4, reach: 1.7 },     // the sky in the window
      { at: [0.2, 2.35, cz + 0.7], color: '#FFA850', power: 3.0, reach: 1.9 },        // the roundels under the cornice
      { at: [1.95, 1.75, -2.1], color: '#FFC27A', power: 3.2, reach: 1.1 },           // the lit plates by the chair
    ],
    sky: '#6E6884', bounce: '#46382E',
  });
  const f = finishes(light, { lampLine: '#FFB060', window: '#6A84F0', to: [0, -0.02, -1] });
  const pile = stack(room);
  const wall = pile.round(cz, R);
  const dome = { r: (R * R + (tall - SPRING) ** 2) / (2 * (tall - SPRING)) };
  dome.y = tall - dome.r;
  dome.edge = Math.asin(R / dome.r);
  const soft = shadows(room);

  // Finishes of this room's own.
  const lens = basic('#FFFFFF');
  lens.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#FFE9BC'); g.addColorStop(0.42, '#FFBE66'); g.addColorStop(0.72, '#C06C22'); g.addColorStop(0.79, '#4A220A'); g.addColorStop(0.8, '#3A1C08'); g.addColorStop(0.83, '#C08A44'); g.addColorStop(0.88, '#F0C880'); g.addColorStop(0.95, '#8A5A28'); g.addColorStop(1, '#2A1608');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  const spines = light(std('#FFFFFF', { rough: 0.48, flat: false, emissive: '#0A0503' }));
  spines.map = backs();
  spines.vertexColors = true;
  const glass = light(greenGlass());
  const bulb = basic('#FFF0CC');
  const hide = light(std('#FFFFFF', { rough: 0.42, flat: false, emissive: '#0A0504' }));
  hide.vertexColors = true;
  const paper = light(std('#E8D8B4', { rough: 0.85, flat: false, emissive: '#1A140A' }));
  paper.vertexColors = true;

  shellOf(ctx, { pile, wall, f, light, now, cz, dome, lens, plain, room });
  desk({ pile, wall, f, light, soft, spines, glass, bulb, hide, paper, cz, room });
  cases({ wall, f, light, spines, paper, plain });
  const moving = instruments({ wall, f, light, lens, room, cz });
  const scope = telescope({ room, f, light, cz, soft, plain, pile });
  chair({ pile, f, hide, soft });
  // The eye keeps within the drum, or looks in from the corridor.
  const eyes = [1.4, 1.95].flatMap((y) => [[-0.6, y, 2.4], [0.6, y, 2.4], ...Array.from({ length: 14 }, (_, k) => [Math.sin((k / 14) * TAU) * 2.2, y, cz + Math.cos((k / 14) * TAU) * 2.2])]);
  pile.done(eyes);
  soft.done();

  return {
    idle(t) {
      now.value = t;
      scope.move(t);
      moving(t);
    },
  };
}

///////////////
// The drum, the floor and the dome
///////////////

function shellOf(ctx, { pile, wall, f, light, now, cz, dome, lens, plain, room }) {
  // The floor: boards laid as rays about a brass star, round them twelve figures in gold on lapis.
  const floor = std('#FFFFFF', { rough: 1, metal: 1, flat: false, emissive: '#050303' });
  floor.map = canvasTex(1280, 1280, (pen, w) => inlaid(pen, w, false));
  const sheen = canvasTex(640, 640, (pen, w) => inlaid(pen, w, true));
  sheen.colorSpace = THREE.NoColorSpace;
  floor.roughnessMap = floor.metalnessMap = sheen;
  light(mirrored(floor, now, { ...PANE, x: 0, z: cz - R }, 2.6));
  const disc = new THREE.CircleGeometry(R + 0.04, 56).rotateX(-Math.PI / 2);
  pile.put(floor, disc, [0, FLOOR_UP, cz]);
  const w = ctx.c.w;
  pile.put(f.dark, slab(w + 0.4, 0.72, 0.001, 0.0005, 1, true).rotateX(-Math.PI / 2), [0, FLOOR_UP - 0.003, -0.36]);
  // The throat: walnut leaves and a head.
  for (const s of [-1, 1]) {
    pile.put(f.dark, slab(FRONT + 0.02, ctx.c.t, 0.01), [s * (w / 2 + 0.01), ctx.c.t / 2, -FRONT / 2], [0, (-s * Math.PI) / 2, 0]);
    pile.put(f.walnut, slab(0.16, ctx.c.t + 0.1, 0.05, 0.015), [s * (w / 2 + 0.09), (ctx.c.t + 0.1) / 2, -FRONT - 0.19], [0, Math.PI, 0]);
    pile.put(f.dark, slab(0.22, ctx.c.t + 0.1, 0.01, 0.002), [s * (w / 2 + 0.012), (ctx.c.t + 0.1) / 2, -FRONT - 0.09], [0, (-s * Math.PI) / 2, 0]);
  }
  pile.put(f.dark, slab(w, 0.74, 0.01, 0.002, 1, true).rotateX(Math.PI / 2), [0, ctx.c.t + 0.01, -0.35]);
  pile.put(f.walnut, slab(w + 0.44, 0.17, 0.07, 0.02, 1, true), [0, ctx.c.t + 0.08, -FRONT - 0.17], [0, Math.PI, 0]);
  pile.put(f.brass, slab(0.5, 0.075, 0.01, 0.003), [0, ctx.c.t + 0.08, -FRONT - 0.24], [0, Math.PI, 0]);

  // The drum's own wall, open at the window and the door.
  const inward = (from, to, y0, y1, segs) => pile.put(f.dark, turned([[R, y1], [R, y0]], segs, Math.PI - to * RAD, (to - from) * RAD), [0, 0, cz], [0, 0, 0], 1, '#C8B8B0');
  inward(31, 166, 0, SPRING, 24);
  inward(-166, -31, 0, SPRING, 24);
  inward(166, 194, ctx.c.t, SPRING, 6);
  wall.put(f.dark, pierced(31 * RAD * R, 0, SPRING, PANE.y, PANE.r + 0.04, 40), [0, 0, 0]);
  // Its panels between pilasters, a skirting and a rail, and the frieze of roundels.
  const edges = [...PILASTERS, 165];
  for (const s of [-1, 1]) {
    for (const p of PILASTERS) {
      const x = s * p * RAD * R;
      wall.put(f.walnut, slab(0.13, 2.36, 0.055, 0.014), [x, 1.26, 0]);
      wall.put(f.dark, slab(0.17, 0.2, 0.075, 0.014), [x, 0.1, 0]);
      wall.put(f.brass, slab(0.155, 0.03, 0.068, 0.012), [x, 2.02, 0]);
      wall.put(f.brass, slab(0.155, 0.02, 0.066, 0.006), [x, 0.94, 0]);
      for (const y of [1.98, 0.99]) wall.put(f.brass, turned([[0.016, 0], [0, 0.011]], 6), [x, y, 0.055], [Math.PI / 2, 0, 0]);
    }
    for (let k = 0; k + 1 < edges.length; k += 1) {
      const a = edges[k] * RAD * R + 0.075, b = edges[k + 1] * RAD * R - 0.075, x = (s * (a + b)) / 2, wide = b - a;
      const cased = s > 0 && k < 2;
      if (!cased) {
        wall.put(f.dark, slab(wide, 0.14, 0.04, 0.012, 3, true), [x, 0.07, 0]);
        wall.put(f.walnut, slab(wide, 0.05, 0.045, 0.045, 3, true), [x, 0.93, 0]);
        wall.put(f.walnut, slab(wide, 0.04, 0.03, 0.03, 3, true), [x, 2.09, 0]);
        for (const q of [-1, 1]) {
          wall.put(f.walnut, slab(wide / 2 - 0.07, 0.66, 0.024, 0.024, 2), [x + (q * wide) / 4, 0.53, 0], [0, 0, 0], 1, q > 0 ? '#E8DAD0' : '#D8C6BA');
        }
        wall.put(f.walnut, slab(wide - 0.1, 1.02, 0.022, 0.022, 3), [x, 1.52, 0], [0, 0, 0], 1, k % 2 ? '#CDBBB0' : '#E0D0C4');
      }
      for (let j = 0; j < 3; j += 1) {
        const at = [x + (j - 1) * (wide / 3.1), 2.27, 0];
        const lit = (k * 3 + j + (s > 0 ? 2 : 0)) % 7 !== 4;
        wall.put(f.bronze, turned([[0.13, 0], [0.116, 0.034], [0.09, 0.016]], 6), at, [Math.PI / 2, 0, 0]);
        if (lit) wall.put(lens, new THREE.CircleGeometry(0.095, 13), [at[0], at[1], 0.014]);
        else wall.put(f.iron, new THREE.CircleGeometry(0.095, 12), [at[0], at[1], 0.014]);
      }
    }
  }
  // The cornice: a brass rail for the dome's rollers, and the rack that turns it.
  pile.put(f.walnut, turned([[R - 0.05, 2.46], [R - 0.055, 2.42], [R + 0.05, 2.41]], 42), [0, 0, cz]);
  pile.put(f.brass, turned([[R + 0.04, 2.66], [R - 0.1, 2.655], [R - 0.115, 2.63], [R - 0.09, 2.6], [R - 0.055, 2.59], [R - 0.055, 2.5], [R - 0.05, 2.45]], 42), [0, 0, cz]);
  const rack = std('#FFFFFF', { rough: 0.3, metal: 0.7, flat: false, emissive: '#140C04' });
  rack.map = canvasTex(64, 64, (pen, w1, h) => {
    pen.fillStyle = '#B88E4C'; pen.fillRect(0, 0, w1, h);
    pen.fillStyle = '#F0D090'; pen.fillRect(6, 8, 52, 50);
    pen.fillStyle = '#140A04'; pen.fillRect(10, 12, 46, 42);
    pen.fillStyle = '#6A4620'; pen.fillRect(14, 40, 42, 14);
    pen.fillStyle = '#9A6E34'; pen.fillRect(48, 12, 8, 42);
  });
  rack.map.wrapS = THREE.RepeatWrapping;
  rack.map.wrapT = THREE.RepeatWrapping;
  rack.map.repeat.set(1 / 0.15, 1 / 0.08);
  rack.map.offset.set(0, 0.5);
  wall.put(light(rack), slab(TAU * R, 0.08, 0.001, 0.001, 42), [0, 2.547, 0.058]);

  // The window's great ring: a lining, two rolls of brass and between them a graduated face.
  const ring = std('#FFFFFF', { rough: 0.3, metal: 0.6, flat: false, emissive: '#0C0704' });
  ring.map = canvasTex(1536, 64, (pen, w1, h) => {
    pen.fillStyle = '#15121A';
    pen.fillRect(0, 0, w1, h);
    pen.fillStyle = pen.strokeStyle = '#E8B860';
    for (let k = 0; k < 360; k += 1) { const long = k % 30 === 0 ? 30 : k % 10 === 0 ? 20 : k % 5 === 0 ? 14 : 8; pen.fillRect((k / 360) * w1, 2, k % 10 ? 1 : 2, long); }
    pen.font = '600 24px ' + SERIF;
    pen.textAlign = 'center';
    for (let k = 0; k < 12; k += 1) pen.fillText(['O', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'][k], ((k + 0.5) / 12) * w1, 50);
    pen.fillRect(0, h - 5, w1, 2);
  });
  light(ring);
  const seg = plain ? 32 : 50;
  wall.put(f.brass, hoop(PANE.r + 0.15, 0.042, seg, 4), [0, PANE.y, 0.03]);
  wall.put(ring, dial(PANE.r, PANE.r + 0.125, seg), [0, PANE.y, 0.045]);
  wall.put(f.brass, hoop(PANE.r + 0.01, 0.024, seg, 3), [0, PANE.y, 0.05]);
  wall.put(f.bronze, turned([[PANE.r + 0.012, 0.045], [PANE.r + 0.012, -0.08]], seg).rotateX(Math.PI / 2), [0, PANE.y, 0]);
  for (let k = 0; k < 12; k += 1) {
    const a = ((k + 0.5) / 12) * TAU, big = k % 3 === 1;
    wall.put(f.brass, turned(big ? [[0.062, 0], [0.062, 0.05], [0.048, 0.07], [0.03, 0.094], [0, 0.104]] : [[0.026, 0.03], [0.02, 0.06], [0, 0.068]], big ? 12 : 7), [Math.sin(a) * (PANE.r + 0.15), PANE.y + Math.cos(a) * (PANE.r + 0.15), 0], [Math.PI / 2, 0, 0]);
  }
  const sky = heavenly(ctx, now, plain ? 1 : 2);
  wall.put(sky, dial(0, PANE.r + 0.05, 30, 2), [0, PANE.y, -0.07]);

  // The dome: painted as the night, its gold stars and figures over deep blue.
  const paint = std('#FFFFFF', { rough: 0.5, metal: 0.15, flat: false, emissive: '#FFFFFF', ei: 0.1 });
  paint.map = paint.emissiveMap = canvasTex(1280, 1280, (pen, w1) => painted(pen, w1));
  paint.bumpMap = paint.map;
  paint.bumpScale = 0.6;
  paint.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (abs(vInRoom.x) < ' + SLIT.toFixed(3) + ' && vInRoom.z < ' + (cz + 0.36).toFixed(3) + ') discard;');
  };
  paint.customProgramCacheKey = () => 'observatory-dome';
  light(paint);
  pile.put(paint, domed(cz, dome, 6, 40));
  // Its ribs, the slit's two rails and the rings that tie them.
  const on = (az, psi) => ({
    at: [dome.r * Math.sin(psi) * Math.sin(az), dome.y + dome.r * Math.cos(psi), cz - dome.r * Math.sin(psi) * Math.cos(az)],
    side: [Math.cos(az), 0, Math.sin(az)],
    out: [-Math.sin(psi) * Math.sin(az), -Math.cos(psi), Math.sin(psi) * Math.cos(az)],
  });
  const open = ({ at }) => Math.abs(at[0]) < SLIT + 0.02 && at[2] < cz + 0.38;
  const rib = [[-0.045, 0], [-0.045, 0.02], [-0.022, 0.026], [-0.018, 0.065], [0.018, 0.065], [0.022, 0.026], [0.045, 0.02], [0.045, 0]].reverse();
  const stud = turned([[0.011, 0], [0, 0.009]], 5);
  const studded = (st, off) => {
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...st.out));
    const e = new THREE.Euler().setFromQuaternion(q);
    pile.put(f.brass, stud, st.at.map((x, k) => x + st.side[k] * off + st.out[k] * 0.02), [e.x, e.y, e.z]);
  };
  for (const s of [-1, 1]) for (const p of [...PILASTERS, 164]) {
    const stations = [];
    for (let k = 0; k <= 60; k += 1) {
      const st = on(s * p * RAD, dome.edge * (1 - k / 60));
      if (open(st)) break;
      if (k % 15 === 0 || (stations.length && open(on(s * p * RAD, dome.edge * (1 - (k + 1) / 60))))) stations.push(st);
    }
    if (stations.length > 1) pile.put(f.brass, swept(stations, rib, false));
  }
  const r2 = Math.sqrt(dome.r ** 2 - SLIT ** 2);
  const base = Math.acos((SPRING - dome.y) / r2), over = Math.asin(0.36 / r2);
  const rail = [[-0.05, -0.12], [-0.05, 0.075], [-0.035, 0.09], [0.02, 0.09], [0.035, 0.075], [0.035, 0.03], [0.07, 0.02], [0.07, 0]];
  for (const s of [-1, 1]) {
    const stations = [];
    for (let k = 0; k <= 11; k += 1) {
      const a = base - ((base + over) * k) / 11;
      const st = { at: [s * SLIT, dome.y + r2 * Math.cos(a), cz - r2 * Math.sin(a)], side: [s, 0, 0], out: [0, -Math.cos(a), Math.sin(a)] };
      stations.push(st);
      if (!plain && k) for (const q of [0.5]) { const b = a + (q * (base + over)) / 11; studded({ at: [s * (SLIT + 0.053), dome.y + r2 * Math.cos(b), cz - r2 * Math.sin(b)], side: [s, 0, 0], out: [0, -Math.cos(b), Math.sin(b)] }, 0); }
    }
    pile.put(f.brass, swept(stations, [...rail].reverse(), false));
  }
  const cross = [];
  for (let k = 0; k <= 4; k += 1) { const x = -SLIT + (k / 4) * 2 * SLIT; cross.push({ at: [x, dome.y + Math.sqrt(dome.r ** 2 - x * x - 0.36 ** 2), cz + 0.36], side: [0, 0, 1], out: [0, -1, 0] }); }
  pile.put(f.brass, swept(cross, [...rail].reverse(), false));
  const thin = [[0.018, 0], [0.014, 0.028], [-0.014, 0.028], [-0.018, 0]];
  for (const [psi, n] of [[0.68, 22], [0.37, 16]]) {
    const run = [], from = Math.asin((SLIT + 0.03) / (dome.r * Math.sin(dome.edge * psi)));       // from one of the slit's rails right round to the other
    for (let k = 0; k <= n; k += 1) {
      const az = from + (k / n) * (TAU - 2 * from), st = on(az, dome.edge * psi);
      run.push({ at: st.at, side: [-Math.cos(psi) * Math.sin(az), 0.6, Math.cos(psi) * Math.cos(az)], out: st.out });
    }
    pile.put(f.bronze, swept(run, thin, false));
  }
  // The sky over the slit.
  const p = [], ix = [];
  for (let k = 0; k <= 14; k += 1) for (const x of [-0.7, 0.7]) { const a = base + 0.03 - ((base + over + 0.08) * k) / 14; p.push(x, dome.y + (r2 + 0.11) * Math.cos(a), cz - (r2 + 0.11) * Math.sin(a)); if (k && x > 0) { const i = p.length / 3 - 1; ix.push(i - 3, i - 2, i, i - 3, i, i - 1); } }
  const lid = new THREE.BufferGeometry();
  lid.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  lid.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
  lid.setIndex(ix);
  lid.computeVertexNormals();
  pile.put(sky, lid);
}

// The wall round the window: from the round opening out to the square of its bay, in fine enough
// pieces to bend with the drum.
function pierced(half, y0, y1, cy, r, segs) {
  const position = [], normal = [], uv = [], index = [];
  const rows = 2;
  for (let k = 0; k <= segs; k += 1) {
    const a = (k / segs) * TAU, dx = Math.sin(a), dy = Math.cos(a);
    const far = Math.min(dx ? half / Math.abs(dx) : Infinity, dy > 0 ? (y1 - cy) / dy : dy < 0 ? (y0 - cy) / dy : Infinity);
    for (let i = 0; i <= rows; i += 1) {
      const q = r + ((Math.max(far, r) - r) * i) / rows;
      position.push(dx * q, cy + dy * q, 0);
      normal.push(0, 0, 1);
      uv.push(dx * q, cy + dy * q);
      if (k && i) { const b = k * (rows + 1) + i, c = b - rows - 1; index.push(c - 1, b, c, c - 1, b - 1, b); }
    }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}

// The dome's inside: its picture laid out from its crown, evenly down to its edge.
function domed(cz, dome, rows, segs) {
  const position = [], normal = [], uv = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let k = 0; k <= segs; k += 1) {
    const psi = (dome.edge + 0.02) * (i / rows), a = (k / segs) * TAU, s = Math.sin(psi);
    position.push(dome.r * s * Math.sin(a), dome.y + dome.r * Math.cos(psi), cz - dome.r * s * Math.cos(a));
    normal.push(-s * Math.sin(a), -Math.cos(psi), s * Math.cos(a));
    uv.push(0.5 + 0.495 * (i / rows) * Math.sin(a), 0.5 + 0.495 * (i / rows) * Math.cos(a));
    if (i && k) { const b = i * (segs + 1) + k, c = b - segs - 1; index.push(c - 1, b - 1, b, c - 1, b, c); }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}

// The dome's painting: ultramarine deepening to its crown, gilt rings and hours, figures, stars.
function painted(pen, w) {
  const c = w / 2, r = w * 0.495;
  const g = pen.createRadialGradient(c, c, 0, c, c, r);
  g.addColorStop(0, '#0A1030'); g.addColorStop(0.5, '#12205A'); g.addColorStop(0.85, '#1C357E'); g.addColorStop(1, '#234490');
  pen.fillStyle = g;
  pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 260; k += 1) {
    const x = hash(k * 3.7) * w, y = hash(k * 5.1) * w, q = 20 + hash(k * 7.3) * 90;
    const b = pen.createRadialGradient(x, y, 0, x, y, q);
    b.addColorStop(0, k % 2 ? 'rgba(4,8,30,0.2)' : 'rgba(60,100,190,0.13)');
    b.addColorStop(1, 'rgba(4,8,30,0)');
    pen.fillStyle = b;
    pen.fillRect(x - q, y - q, 2 * q, 2 * q);
  }
  const gold = '#E8B860';
  pen.strokeStyle = 'rgba(232,184,96,0.5)';
  pen.lineWidth = 1.2;
  for (const q of [0.3, 0.56, 0.93, 0.95]) { pen.beginPath(); pen.arc(c, c, r * q, 0, TAU); pen.stroke(); }
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(c + Math.sin(a) * r * 0.12, c - Math.cos(a) * r * 0.12); pen.lineTo(c + Math.sin(a) * r * 0.93, c - Math.cos(a) * r * 0.93); pen.globalAlpha = 0.4; pen.stroke(); pen.globalAlpha = 1; }
  pen.beginPath();
  pen.arc(c + r * 0.12, c - r * 0.06, r * 0.66, 0, TAU);
  pen.stroke();
  pen.fillStyle = gold;
  for (let k = 0; k < 240; k += 1) { const a = (k / 240) * TAU; pen.fillRect(c + Math.sin(a) * r * 0.94 - 1, c - Math.cos(a) * r * 0.94 - 1, k % 10 ? 1.5 : 4, k % 10 ? 1.5 : 4); }
  for (let k = 0; k < 620; k += 1) {
    const a = hash(k * 1.9) * TAU, q = Math.sqrt(hash(k * 4.3)) * r * 0.92, s = 1.4 + 4.2 * hash(k * 8.7) ** 5;
    star(pen, c + Math.sin(a) * q, c - Math.cos(a) * q, s * 1.5, s > 3 ? 8 : 4, a);
  }
  const names = ['swan', 'lion', 'ship', 'whale', 'eagle', 'bull', 'scorpion', 'hare', 'bear', 'fish', 'lyre', 'serpent'];
  names.forEach((name, k) => { const a = ((k + 0.5) / 12) * TAU; engrave(pen, name, c + Math.sin(a) * r * 0.75, c - Math.cos(a) * r * 0.75, r * 0.155, { turn: a + Math.PI, ink: '#E0B058', gold: '#FFE2A0', wash: 'rgba(120,160,235,0.14)', hatch: 0.35, join: true, fine: 1.15 }); });
  ['box', 'crown', 'goblet', 'crab'].forEach((name, k) => { const a = (k / 4) * TAU + 2.4; engrave(pen, name, c + Math.sin(a) * r * 0.42, c - Math.cos(a) * r * 0.42, r * 0.105, { turn: a + Math.PI, ink: '#E0B058', gold: '#FFE2A0', wash: 'rgba(120,160,235,0.14)', hatch: 0.35, join: true, fine: 1.15 }); });
}

// The floor's inlay, drawn twice: once in its colours, once as its finish (green how rough, blue how
// much metal).
function inlaid(pen, w, finish) {
  const c = w / 2, u = w / (2 * (R + 0.04));
  const ink = finish
    ? { brass: 'rgb(0,58,235)', lapis: 'rgb(0,66,0)', dark: 'rgb(0,84,0)', pale: 'rgb(0,92,0)', wood: (k) => 'rgb(0,' + Math.round(84 + hash(k) * 40) + ',0)' }
    : { brass: '#D8A050', lapis: '#0E1B4A', dark: '#1E100A', pale: '#A87848', wood: (k) => ['#664028', '#74492D', '#573521', '#80522F', '#624028'][Math.floor(hash(k) * 5)] };
  pen.fillStyle = ink.dark;
  pen.fillRect(0, 0, w, w);
  const sector = (r0, r1, a0, a1, color) => { pen.fillStyle = color; pen.beginPath(); pen.arc(c, c, r1 * u, a0, a1); pen.arc(c, c, r0 * u, a1, a0, true); pen.closePath(); pen.fill(); };
  const ringed = (r, wide, color) => { pen.strokeStyle = color; pen.lineWidth = wide * u; pen.beginPath(); pen.arc(c, c, r * u, 0, TAU); pen.stroke(); };
  const boards = (r0, r1, n, seed, skew = 0) => {
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * TAU, gap = 0.0016 / r1;
      sector(r0, r1, a + gap, a + TAU / n - gap, ink.wood(k * 7.7 + seed));
      if (finish) continue;
      pen.save();
      pen.beginPath(); pen.arc(c, c, r1 * u, a, a + TAU / n); pen.arc(c, c, r0 * u, a + TAU / n, a, true); pen.closePath(); pen.clip();
      for (let j = 0; j < 9; j += 1) {
        const b = a + ((j + hash(k * 13 + j)) / 9) * (TAU / n);
        pen.strokeStyle = j % 3 ? 'rgba(28,12,4,0.17)' : 'rgba(230,170,110,0.08)';
        pen.lineWidth = 0.8 + hash(k + j * 3.1) * 1.6;
        pen.beginPath();
        pen.moveTo(c + Math.cos(b) * r0 * u, c + Math.sin(b) * r0 * u);
        const m = b + (hash(k * 3 + j) - 0.5) * 0.02 + skew;
        pen.quadraticCurveTo(c + Math.cos(m) * ((r0 + r1) / 2) * u, c + Math.sin(m) * ((r0 + r1) / 2) * u, c + Math.cos(b) * r1 * u, c + Math.sin(b) * r1 * u);
        pen.stroke();
      }
      pen.restore();
    }
  };
  boards(2.02, R + 0.04, 72, 3);
  boards(0.86, 1.4, 40, 17);
  // The lapis band and its twelve figures.
  sector(1.44, 1.98, 0, TAU, ink.lapis);
  if (!finish) for (let k = 0; k < 500; k += 1) { const a = hash(k * 2.1) * TAU, q = 1.45 + hash(k * 3.9) * 0.52; pen.fillStyle = k % 3 ? 'rgba(70,110,200,0.25)' : 'rgba(2,4,20,0.4)'; pen.beginPath(); pen.arc(c + Math.cos(a) * q * u, c + Math.sin(a) * q * u, 1 + hash(k) * 7, 0, TAU); pen.fill(); }
  for (const [r, wide] of [[1.42, 0.03], [2.0, 0.03], [1.94, 0.006], [1.48, 0.006], [0.84, 0.026], [2.4, 0.012]]) ringed(r, wide, ink.brass);
  pen.fillStyle = ink.brass;
  for (let k = 0; k < 360; k += 1) { const a = (k / 360) * TAU; pen.save(); pen.translate(c, c); pen.rotate(a); pen.fillRect(1.945 * u, -0.6, (k % 5 ? 0.014 : 0.03) * u, 1.3); pen.restore(); }
  const names = ['fish', 'bull', 'crab', 'lion', 'serpent', 'lyre', 'scorpion', 'eagle', 'whale', 'hare', 'swan', 'ship'];
  names.forEach((name, k) => {
    const a = (k / 12) * TAU;
    engrave(pen, name, c + Math.sin(a) * 1.71 * u, c - Math.cos(a) * 1.71 * u, 0.19 * u, { turn: a, ink: ink.brass, gold: finish ? ink.brass : '#FFE0A0', hatch: 0.6, fine: 1.5, wash: finish ? null : 'rgba(216,160,80,0.2)' });
    const b = a + TAU / 24;
    star(pen, c + Math.sin(b) * 1.71 * u, c - Math.cos(b) * 1.71 * u, 0.035 * u, 8, b);
  });
  // The star in the middle.
  sector(0, 0.825, 0, TAU, ink.dark);
  const point = (a, long, wide, left, right) => {
    for (const [s, color] of [[-1, left], [1, right]]) { pen.fillStyle = color; pen.beginPath(); pen.moveTo(c, c); pen.lineTo(c + Math.sin(a) * long * u, c - Math.cos(a) * long * u); pen.lineTo(c + Math.sin(a + s * 0.4) * wide * u, c - Math.cos(a + s * 0.4) * wide * u); pen.closePath(); pen.fill(); }
  };
  ringed(0.62, 0.008, ink.brass);
  for (let k = 0; k < 16; k += 1) point((k + 0.5) * (TAU / 16), 0.6, 0.12, ink.pale, ink.wood(k + 40));
  for (let k = 0; k < 8; k += 1) point((k + 0.5) * (TAU / 8), 0.72, 0.18, ink.lapis, ink.pale);
  for (let k = 0; k < 8; k += 1) point(k * (TAU / 8), k % 2 ? 0.7 : 0.8, 0.2, ink.brass, ink.dark);
  pen.fillStyle = ink.brass; pen.beginPath(); pen.arc(c, c, 0.05 * u, 0, TAU); pen.fill();
}

///////////////
// The telescope
///////////////

function telescope({ room, f, light, cz, soft, plain, pile }) {
  const at = [0.98, 1.92, -3.35];
  const tilt = -40 * RAD;                             // the polar axis leans back to the pole over the window
  const aim = new THREE.Vector3(-0.45, 0.74, -0.5).normalize();
  const own = aim.clone().applyEuler(new THREE.Euler(-tilt, 0, 0));
  const dec = Math.acos(own.y), hour = Math.atan2(own.x, own.z);

  // The pier: cast iron, waisted, on a bolted foot with brass rolls.
  const pier = pile.on([at[0], 0, at[2]]);
  pier.put(f.enamel, turned([[0.31, 0], [0.31, 0.035], [0.29, 0.05], [0.2, 0.075], [0.165, 0.12], [0.15, 0.2], [0.125, 0.5], [0.108, 0.95], [0.104, 1.3], [0.112, 1.48], [0.14, 1.56], [0.14, 1.6], [0, 1.6]], 18));
  for (const [r, y] of [[0.178, 0.105], [0.136, 0.4], [0.118, 0.8], [0.12, 1.47], [0.146, 1.58]]) pier.put(f.brass, turned([[r - 0.02, y - 0.02], [r + 0.008, y - 0.009], [r + 0.008, y + 0.009], [r - 0.02, y + 0.02]], 18));
  for (let k = 0; k < 6; k += 1) { const a = ((k + 0.5) / 6) * TAU; pier.put(f.brass, turned([[0.018, 0], [0.018, 0.02], [0, 0.026]], 6), [Math.sin(a) * 0.255, 0.05, Math.cos(a) * 0.255]); }
  soft.put(at[0], at[2], 1.1, 1.1);
  // The fork that carries the polar axis.
  const head = pile.on(at, [tilt, 0, 0]);
  head.put(f.enamel, turned([[0, -0.3], [0.055, -0.3], [0.085, -0.29], [0.09, -0.25], [0.078, -0.23], [0.078, 0.06], [0.092, 0.08], [0.092, 0.13], [0.06, 0.14]], 16));
  pier.put(f.enamel, turned([[0.1, 1.6], [0.07, 1.66], [0.062, 1.74], [0.085, 1.86]], 14));
  for (const y of [-0.24, 0.1]) head.put(f.brass, turned([[0.076, y - 0.02], [0.097, y - 0.009], [0.097, y + 0.009], [0.076, y + 0.02]], 14));
  // The driving clock in its glazed brass cage on the pier's face: a train of wheels and a governor.
  const clock = pile.on([at[0] - 0.02, 1.17, at[2] + 0.13]);
  clock.put(f.walnut, slab(0.26, 0.4, 0.02, 0.006), [0, 0, -0.012]);
  for (const x of [-0.12, 0.12]) for (const z of [0.02, 0.12]) clock.put(f.brass, turned([[0.008, -0.2], [0.008, 0.2]], 6), [x, 0, z]);
  for (const y of [-0.2, 0.2]) clock.put(f.brass, board(0.28, 0.15, 0.018, 0.006), [0, y + 0.009, 0.07]);
  const wheels = [];
  const wheel = (r, teeth, spot, speed, material = f.brass) => {
    const group = new THREE.Group();
    group.position.set(...spot);
    room.add(group);
    const parts = stack(group);
    parts.put(material, gear(r, teeth, r * 0.12, 0.012, r * 0.2));
    const spokes = r > 0.06 ? 5 : 4;
    for (let k = 0; k < spokes; k += 1) { const a = (k / spokes) * TAU; parts.put(material, slab(r * 0.13, r * 0.68, 0.009, 0.009), [-Math.sin(a) * r * 0.36, Math.cos(a) * r * 0.36, 0], [0, 0, a]); }
    parts.put(f.bronze, turned([[r * 0.2, 0], [r * 0.2, 0.016], [0, 0.03]], 8), [0, 0, 0], [Math.PI / 2, 0, 0]);
    parts.done();
    wheels.push([group, speed]);
  };
  const c0 = [at[0] - 0.02, 1.17, at[2] + 0.13];
  wheel(0.085, 18, [c0[0] - 0.025, c0[1] - 0.09, c0[2] + 0.05], 0.12);
  wheel(0.05, 11, [c0[0] + 0.055, c0[1] + 0.012, c0[2] + 0.056], -0.2, f.bronze);
  wheel(0.036, 8, [c0[0] - 0.02, c0[1] + 0.052, c0[2] + 0.062], 0.42);
  const spin = new THREE.Group();
  spin.position.set(c0[0] - 0.02, c0[1] + 0.1, c0[2] + 0.07);
  room.add(spin);
  const governor = stack(spin);
  governor.put(f.brass, turned([[0.004, 0], [0.004, 0.09], [0.009, 0.092], [0, 0.1]], 6));
  for (const s of [-1, 1]) { governor.put(f.brass, bar([0, 0.085, 0], [s * 0.05, 0.045, 0], 0.003, 5)); governor.put(f.brass, turned([[0, -0.013], [0.009, -0.009], [0.013, 0], [0.009, 0.009], [0, 0.013]], 8), [s * 0.052, 0.042, 0]); }
  governor.done();
  // The weight that drives it, on its cord down the pier.
  pile.put(f.brass, bar([at[0] - 0.1, 0.62, at[2] + 0.2], [at[0] - 0.1, 0.97, at[2] + 0.2], 0.003, 4));
  pile.put(f.bronze, turned([[0, 0.42], [0.04, 0.43], [0.04, 0.58], [0.008, 0.61], [0.006, 0.63]], 14), [at[0] - 0.1, 0, at[2] + 0.2]);

  // What turns about the polar axis: the hour wheel and its circle, the declination axis, the tube.
  const polar = new THREE.Group();
  polar.position.set(...at);
  polar.rotation.set(tilt, 0, 0);
  room.add(polar);
  const turnable = new THREE.Group();
  polar.add(turnable);
  const p = stack(turnable);
  const circle = (n, words) => { const m = std('#FFFFFF', { rough: 0.3, metal: 0.5, flat: false, emissive: '#0E0C08' }); m.map = canvasTex(1024, 48, (pen, w, h) => { pen.fillStyle = '#D8D2C0'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#1A1410'; for (let k = 0; k < n * 12; k += 1) pen.fillRect((k / (n * 12)) * w, h - (k % 12 ? (k % 6 ? 12 : 18) : 26), 1.5, 30); pen.font = '600 19px ' + SERIF; pen.textAlign = 'center'; for (let k = 0; k < n; k += 1) pen.fillText(words(k), ((k + 0.5) / n) * w, 19); }); return light(m); };
  const hours = circle(24, (k) => String(k)), degrees = circle(18, (k) => String(k * 20));
  p.put(f.brass, gear(0.215, 34, 0.013, 0.024, 0.03), [0, -0.33, 0], [Math.PI / 2, 0, 0]);
  p.put(f.bronze, dial(0.155, 0.205, 30), [0, -0.329, 0], [-Math.PI / 2, 0, 0]);
  p.put(hours, dial(0.125, 0.172, 40), [0, -0.358, 0], [Math.PI / 2, 0, 0]);
  p.put(f.brass, turned([[0.172, 0], [0.176, 0.006], [0.18, -0.012]].reverse(), 32), [0, -0.352, 0], [Math.PI, 0, 0]);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; p.put(f.brass, slab(0.024, 0.11, 0.014, 0.005), [Math.sin(a) * 0.075, -0.335, Math.cos(a) * 0.075], [Math.PI / 2, 0, -a]); }
  p.put(f.brass, turned([[0.03, -0.42], [0.036, -0.4], [0.05, -0.39], [0.05, -0.3]], 16));
  p.put(f.brass, turned([[0, -0.44], [0.022, -0.435], [0.03, -0.42]], 12));
  p.put(f.brass, turned([[0.07, 0.13], [0.1, 0.15], [0.1, 0.2], [0.06, 0.22]], 18));
  // Everything on the declination axis, along x: the tube at one end, the weights at the other.
  const housing = p.on([0, 0.27, 0], [0, 0, Math.PI / 2]);
  housing.put(f.enamel, turned([[0, -0.2], [0.05, -0.2], [0.072, -0.19], [0.06, 0], [0.072, 0.17], [0.05, 0.18], [0, 0.182]], 16));
  housing.put(f.brass, turned([[0.018, 0.18], [0.018, 0.78], [0.026, 0.785], [0.026, 0.81], [0.012, 0.825], [0, 0.83]], 12));
  for (const [y, r, h] of [[0.42, 0.095, 0.085], [0.53, 0.1, 0.1], [0.65, 0.075, 0.06]]) housing.put(f.bronze, turned([[0.02, y - h / 2 - 0.004], [r - 0.012, y - h / 2], [r, y - h / 2 + 0.012], [r, y + h / 2 - 0.012], [r - 0.012, y + h / 2], [0.02, y + h / 2 + 0.006]], 16));
  housing.put(degrees, dial(0.095, 0.14, 36), [0, -0.206, 0], [Math.PI / 2, 0, 0]);
  housing.put(f.brass, turned([[0.02, -0.2], [0.143, -0.203], [0.146, -0.196], [0.143, -0.19], [0.02, -0.186]], 32));
  housing.put(f.brass, turned([[0.03, -0.27], [0.034, -0.21]], 12));
  // The tube, along y from the eye to the lens.
  const tube = p.on([0.375, 0.27, 0], [dec, 0, 0]);
  tube.put(f.iron, turned([[0.012, -1.17], [0.036, -1.175], [0.04, -1.165], [0.034, -1.145], [0.026, -1.13], [0.026, -1.09]], 16));
  tube.put(f.brass, turned([[0.03, -1.1], [0.03, -1.04], [0.038, -1.03], [0.03, -0.995], [0.03, -0.9], [0.055, -0.885], [0.055, -0.865], [0.046, -0.855], [0.046, -0.7], [0.066, -0.685], [0.066, -0.59], [0.106, -0.48]], 18));
  tube.put(f.brass, turned([[0.1, -0.48], [0.1, -0.16]], 20));
  tube.put(f.brass, turned([[0.1, 0.16], [0.106, 0.94], [0.112, 0.96]], 20));
  tube.put(f.bronze, turned([[0.1, -0.16], [0.1, 0.16]], 20));
  tube.put(f.brass, turned([[0.106, 0.93], [0.136, 0.965], [0.136, 1.02], [0.126, 1.04], [0.126, 1.3], [0.14, 1.315], [0.138, 1.335], [0.12, 1.33], [0.118, 1.06]], 22));
  for (const y of [-0.47, -0.17, 0.17, 0.55]) tube.put(f.brass, turned([[0.1, y - 0.026], [0.118, y - 0.012], [0.118, y + 0.012], [0.1, y + 0.026]], 16));
  if (!plain) for (const y of [-0.47, 0.17, 0.55]) for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU, r = y > 0.9 ? 0.136 : 0.117; tube.put(f.bronze, turned([[0.007, 0], [0, 0.006]], 5), [Math.sin(a) * r, y, Math.cos(a) * r], [Math.PI / 2, 0, -a]); }
  const objective = light(std('#1A2A58', { rough: 0.05, flat: false, emissive: '#1C2E7A', ei: 0.8 }));
  tube.put(objective, turned([[0.118, 1.09], [0.06, 1.118], [0, 1.125]], 18));
  // The cradle, the finder over the tube, the focusing heads and the slow-motion rods.
  for (const y of [-0.1, 0.1]) tube.put(f.bronze, slab(0.07, 0.05, 0.05, 0.012), [-0.1, y, 0], [0, -Math.PI / 2, 0]);
  const finder = tube.on([0.02, -0.52, 0.17]);
  finder.put(f.brass, turned([[0, -0.2], [0.018, -0.195], [0.014, -0.17], [0.014, -0.08], [0.024, -0.07], [0.024, 0.28], [0.032, 0.3], [0.032, 0.36], [0.026, 0.34]], 11));
  for (const y of [0.0, 0.2]) { finder.put(f.bronze, turned([[0.024, y - 0.01], [0.034, y], [0.024, y + 0.01]], 12)); finder.put(f.bronze, bar([0, y, -0.03], [0, y, -0.1], 0.007, 6)); }
  for (const s of [-1, 1]) { tube.put(f.brass, turned([[0.008, 0.05], [0.008, 0.1], [0.029, 0.102], [0.029, 0.12], [0, 0.124]], 11), [0, -0.65, 0], [0, 0, (-s * Math.PI) / 2]); }
  for (const [x, z] of [[0.09, 0.1]]) { tube.put(f.brass, bar([x * 0.9, -0.95, z * 0.9], [x, -0.14, z], 0.005, 5)); tube.put(f.iron, turned([[0.004, -0.04], [0.013, -0.035], [0.015, 0], [0.012, 0.035], [0.004, 0.04]], 8), [x * 0.9, -0.97, z * 0.9]); }
  p.done();
  turnable.rotation.y = hour;
  return {
    move(t) {
      turnable.rotation.y = hour + 0.055 * Math.sin(t * 0.06);
      for (const [group, speed] of wheels) group.rotation.z = t * speed * 2.2;
      spin.rotation.y = t * 5.2;
    },
  };
}

///////////////
// The furniture
///////////////

// The observer's chair: a leather seat that climbs a sloping ladder of a frame, on brass castors.
function chair({ pile, f, hide, soft }) {
  const at = pile.on([1.62, 0, -2.12], [0, 0.35, 0]);
  soft.put(1.62, -2.12, 0.9, 1.0);
  for (const s of [-1, 1]) {
    at.put(f.walnut, slab(0.045, 1.24, 0.04, 0.01), [s * 0.21, 0.63, 0.16], [0.28, 0, 0]);
    at.put(f.walnut, slab(0.045, 1.24, 0.001, 0.0004), [s * 0.21, 0.63, 0.16], [0.28 + Math.PI, 0, Math.PI]);
    at.put(f.walnut, bar([s * 0.21, 0.05, -0.28], [s * 0.21, 0.98, 0.24], 0.018, 8));
    at.put(f.walnut, bar([s * 0.21, 0.09, -0.27], [s * 0.21, 0.09, 0.04], 0.014, 6));
    for (const z of [-0.29, 0.0]) at.put(f.brass, turned([[0.012, 0], [0.02, 0.02], [0.008, 0.05]], 8), [s * 0.21, 0, z]);
  }
  for (let k = 0; k < 7; k += 1) { const y = 0.2 + k * 0.145; at.put(f.brass, bar([-0.21, y, 0.05 + (y - 0.05) * 0.28], [0.21, y, 0.05 + (y - 0.05) * 0.28], 0.009, 6)); }
  // The seat, buttoned, and its rest.
  const pad = (w, d, h) => { const m = slab(w, d, h, 0.03, 1); return m; };
  at.put(f.walnut, board(0.44, 0.36, 0.03, 0.01), [0, 0.57, -0.04]);
  at.put(hide, pad(0.42, 0.34, 0.06).rotateX(-Math.PI / 2), [0, 0.57, -0.04], [0, 0, 0], 1, '#5E2C1C');
  at.put(hide, pad(0.4, 0.26, 0.055), [0, 0.98, 0.265], [-0.18, Math.PI, 0], 1, '#5E2C1C');
  at.put(hide, pad(0.4, 0.26, 0.03), [0, 0.98, 0.26], [0.18, 0, 0], 1, '#482014');
  for (const x of [-0.12, 0, 0.12]) for (const z of [-0.12, 0.03]) at.put(f.brass, turned([[0.009, 0], [0, 0.005]], 6), [x, 0.631, z]);
}

// The desk that follows the wall, and what a night's watching leaves on it.
function desk({ pile, wall, f, light, soft, spines, glass, bulb, hide, paper, cz, room }) {
  const mid = -97 * RAD * R;
  const top = 0.77;
  const d = wall.on([mid, 0, 0]);
  d.put(f.walnut, board(2.56, 0.6, 0.036, 0.012, 8), [0, top, 0.3]);
  d.put(f.dark, slab(2.4, 0.07, 0.5, 0.008, 8, true), [0, top - 0.075, 0.02]);
  d.put(hide, board(1.0, 0.42, 0.004, 0.003, 5), [0, top + 0.004, 0.33], [0, 0, 0], 1, '#2C5C46');
  d.put(f.brass, slab(2.5, 0.05, 0.012, 0.012, 8, true), [0, top + 0.028, 0.03]);
  for (const s of [-1, 1]) {
    d.put(f.dark, slab(0.62, 0.7, 0.5, 0.01, 3), [s * 0.88, 0.36, 0]);
    d.put(f.dark, slab(0.66, 0.08, 0.53, 0.012, 3, true), [s * 0.88, 0.04, 0]);
    for (let k = 0; k < 4; k += 1) {
      const y = 0.16 + k * 0.148;
      d.put(f.walnut, slab(0.56, 0.13, 0.018, 0.018, 2, true), [s * 0.88, y, 0.5], [0, 0, 0], 1, ['#E8D8CC', '#CDBAAE', '#F4E6DA', '#D8C8BC'][(k + (s > 0 ? 2 : 0)) % 4]);
      for (const q of [0]) { d.put(f.brass, bent([[q - 0.03, y + 0.008, 0.518], [q - 0.022, y - 0.016, 0.535], [q + 0.022, y - 0.016, 0.535], [q + 0.03, y + 0.008, 0.518]], 0.0036, 5, 3), [s * 0.88, 0, 0]); }
    }
    const a = -97 * RAD + (s * 0.88) / R;
    soft.put(Math.sin(a) * (R - 0.3), cz - Math.cos(a) * (R - 0.3), 1.0, 1.0);
  }
  // The shelf over it, on brackets, with atlases and a few good things.
  d.put(f.walnut, board(2.3, 0.26, 0.028, 0.008, 8), [0, 1.5, 0.13]);
  d.put(f.brass, slab(2.26, 0.012, 0.008, 0.008, 8, true), [0, 1.487, 0.258]);
  for (const x of [-0.95, 0, 0.95]) d.put(f.brass, bent([[0, -0.24, 0.03], [0, -0.2, 0.06], [0, -0.09, 0.1], [0, -0.035, 0.22]], 0.009, 5, 4), [x, 1.5, 0]);
  shelve(d, spines, [-1.1, -0.42], 1.5, 0.23, 0.3, 5, 1);
  shelve(d, spines, [0.36, 0.86], 1.5, 0.23, 0.27, 9, 1);
  // The atlas lying open under the lamp.
  const page = light(std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#1C160C' }));
  page.map = canvasTex(768, 512, (pen, w, h) => spread(pen, w, h));
  const atlas = d.on([0.02, top + 0.012, 0.34], [-Math.PI / 2 + 0.16, 0, 0.04]);
  for (const s of [-1, 1]) {
    const leaf = new THREE.PlaneGeometry(0.29, 0.38, 8, 1);
    const pos = leaf.attributes.position, uv = leaf.attributes.uv;
    for (let i = 0; i < pos.count; i += 1) { const q = pos.getX(i) / 0.29 + 0.5, e = s > 0 ? q : 1 - q; pos.setZ(i, 0.012 + 0.03 * Math.sin(Math.min(1, e * 3) * Math.PI * 0.5) * (1 - e * 0.55)); uv.setX(i, (q + (s > 0 ? 1 : 0)) / 2); }
    leaf.computeVertexNormals();
    atlas.put(page, leaf, [s * 0.145, 0, 0]);
  }
  atlas.put(hide, slab(0.62, 0.41, 0.012, 0.005, 2), [0, 0, -0.004], [0, 0, 0], 1, '#2E4478');
  bankers(d.on([-0.52, top, 0.24], [0, 0.35, 0]), f.brass, glass, bulb);
  // Loose sheets, dividers, a paper bag of sweets, and spectacles of card with one red eye and one blue.
  for (let k = 0; k < 5; k += 1) d.put(paper, slab(0.15, 0.21, 0.0015 + k * 0.001, 0.0005).rotateX(-Math.PI / 2), [0.48 + hash(k) * 0.16, top, 0.3 + hash(k * 3) * 0.12], [0, hash(k * 7) * 2.2, 0], 1, ['#FFFFFF', '#E8D8B8', '#CFE0E8', '#F4E6CC', '#E0CBA0'][k]);
  d.put(f.brass, bar([0.42, top + 0.006, 0.42], [0.5, top + 0.012, 0.3], 0.003, 4, 0.001).toNonIndexed(), [0, 0, 0]);
  d.put(f.brass, bar([0.42, top + 0.006, 0.42], [0.37, top + 0.012, 0.29], 0.003, 4, 0.001).toNonIndexed(), [0, 0, 0]);
  d.put(paper, turned([[0, 0], [0.032, 0.001], [0.036, 0.03], [0.03, 0.07], [0.037, 0.1], [0.031, 0.096], [0.024, 0.06]], 9), [-0.2, top, 0.18], [0.05, 0.4, 0.04], [1.15, 1, 0.8], '#FFFFFF');
  const sweet = light(std('#FFFFFF', { rough: 0.35, flat: false }));
  sweet.vertexColors = true;
  ['#E83A2A', '#F0B020', '#4AA040', '#E870A0', '#E87020'].forEach((tone, k) => d.put(sweet, turned([[0, 0], [0.008, 0.007], [0, 0.022]], 5), [-0.21 + (k < 3 ? (k - 1) * 0.02 : 0.06 + k * 0.012), top + (k < 3 ? 0.078 : 0.006), k < 3 ? 0.18 : 0.2 + k * 0.014], [k < 3 ? 0.4 : 1.4, k, 0], 1, tone));
  const specs = d.on([-0.82, top + 0.003, 0.42], [-Math.PI / 2, 0, 0.5]);
  specs.put(paper, slab(0.15, 0.045, 0.002, 0.001));
  specs.put(sweet, slab(0.052, 0.03, 0.003, 0.001), [-0.036, 0, 0], [0, 0, 0], 1, '#D02018');
  specs.put(sweet, slab(0.052, 0.03, 0.003, 0.001), [0.036, 0, 0], [0, 0, 0], 1, '#1838C8');
  // The celestial globe in its brass meridian.
  const orb = light(std('#FFFFFF', { rough: 0.3, flat: false, emissive: '#080C1C' }));
  orb.map = canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#16306E';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = 'rgba(232,190,110,0.5)';
    for (let k = 0; k < 12; k += 1) { pen.beginPath(); pen.moveTo((k / 12) * w, 0); pen.lineTo((k / 12) * w, h); pen.stroke(); }
    for (let k = 1; k < 6; k += 1) { pen.beginPath(); pen.moveTo(0, (k / 6) * h); pen.lineTo(w, (k / 6) * h); pen.stroke(); }
    ['lion', 'whale', 'swan', 'bull', 'ship', 'bear'].forEach((name, k) => engrave(pen, name, ((k + 0.5) / 6) * w, h * (k % 2 ? 0.36 : 0.62), 40, { ink: '#E8BE6E', gold: '#FFF0C0', wash: 'rgba(130,170,240,0.25)', hatch: 0, fine: 1.4 }));
  });
  const globe = d.on([0.98, top, 0.3]);
  globe.put(f.walnut, turned([[0.1, 0], [0.1, 0.014], [0.03, 0.034], [0.018, 0.06], [0.026, 0.078], [0.014, 0.12]], 16));
  globe.put(f.brass, hoop(0.158, 0.006, 20, 3), [0, 0.28, 0], [0, 0.5, 0]);
  globe.put(f.brass, turned([[0.148, -0.004], [0.176, -0.004], [0.176, 0.004], [0.148, 0.004]], 30), [0, 0.28, 0]);
  const turning = new THREE.Mesh(new THREE.SphereGeometry(0.142, 18, 10), orb);
  const a = -97 * RAD + 0.98 / R;
  turning.position.set(Math.sin(a) * (R - 0.3), top + 0.28, cz - Math.cos(a) * (R - 0.3));
  turning.rotation.set(0.2, 1, 0.36);
  room.add(turning);
}

// The atlas's open pages: a figure on its grid of hours, and a table facing it.
function spread(pen, w, h) {
  pen.fillStyle = '#EAD9B2';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 70; k += 1) { const x = hash(k * 3) * w, y = hash(k * 5) * h, r = 10 + hash(k * 7) * 50; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(150,100,40,0.13)'); g.addColorStop(1, 'rgba(150,100,40,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  const ink = '#3A2210';
  pen.strokeStyle = pen.fillStyle = ink;
  pen.lineWidth = 2;
  pen.strokeRect(24, 24, w / 2 - 56, h - 48);
  pen.lineWidth = 0.8;
  pen.strokeRect(31, 31, w / 2 - 70, h - 62);
  pen.save();
  pen.beginPath(); pen.rect(31, 31, w / 2 - 70, h - 62); pen.clip();
  pen.globalAlpha = 0.45;
  for (let k = 0; k < 9; k += 1) { pen.beginPath(); pen.arc(w * 0.23, -220, 270 + k * 62, 0, TAU); pen.stroke(); pen.beginPath(); pen.moveTo(w * 0.23, -220); pen.lineTo(w * 0.23 + (k - 4) * 130, h + 80); pen.stroke(); }
  pen.globalAlpha = 1;
  engrave(pen, 'box', w * 0.23, h * 0.5, 150, { ink, gold: '#8A2A18', wash: 'rgba(70,110,160,0.28)', hatch: 0.5, join: true });
  for (let k = 0; k < 70; k += 1) star(pen, 40 + hash(k * 9) * (w / 2 - 90), 40 + hash(k * 11) * (h - 80), 1.6 + 4 * hash(k * 2) ** 4, 6);
  pen.restore();
  pen.textAlign = 'center';
  pen.font = 'italic 600 25px ' + SERIF;
  pen.fillText('Kasterborous', w * 0.755, 62);
  pen.font = '15px ' + SERIF;
  pen.fillText('10 · 0 · 11 · 00 : 02', w * 0.755, 88);
  pen.textAlign = 'left';
  for (let k = 0; k < 24; k += 1) {
    pen.globalAlpha = 0.75;
    let x = w / 2 + 50;
    while (x < w - 50) { const long = 6 + hash(k * 17 + x) * 26; pen.fillRect(x, 112 + k * 15, Math.min(long, w - 48 - x), 1.8); x += long + 6; }
  }
  pen.globalAlpha = 1;
  const g = pen.createLinearGradient(w / 2 - 40, 0, w / 2 + 40, 0);
  g.addColorStop(0, 'rgba(60,34,10,0)'); g.addColorStop(0.5, 'rgba(60,34,10,0.55)'); g.addColorStop(1, 'rgba(60,34,10,0)');
  pen.fillStyle = g;
  pen.fillRect(w / 2 - 40, 0, 80, h);
}

// The curved bookcases behind the telescope.
function cases({ wall, f, spines, paper, light }) {
  const rolls = light(std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#0E0A06' }));
  rolls.map = rolled();
  rolls.vertexColors = true;
  for (const [from, to, seed] of [[31, 62, 2], [62, 97, 7]]) {
    const a = from * RAD * R + 0.075, b = to * RAD * R - 0.075, x = (a + b) / 2, w = b - a;
    const c = wall.on([x, 0, 0]);
    c.put(f.dark, slab(w, 0.78, 0.33, 0.01, 4), [0, 0.39, 0]);
    for (const q of [-1, 1]) {
      c.put(f.walnut, slab(w / 2 - 0.05, 0.6, 0.02, 0.012, 2), [(q * w) / 4, 0.44, 0.33], [0, 0, 0], 1, q > 0 ? '#E6D6CA' : '#D2C0B4');
      c.put(f.walnut, slab(w / 2 - 0.19, 0.44, 0.014, 0.014, 2), [(q * w) / 4, 0.44, 0.35]);
      c.put(f.brass, turned([[0.007, 0], [0.014, 0.022], [0, 0.036]], 7), [q * 0.05, 0.47, 0.35], [Math.PI / 2, 0, 0]);
    }
    c.put(f.walnut, board(w + 0.02, 0.38, 0.032, 0.01, 3), [0, 0.81, 0.19]);
    for (const q of [-1, 1]) c.put(f.walnut, slab(1.3, 0.25, 0.03, 0.006).rotateZ(Math.PI / 2), [(q * w) / 2, 1.46, 0.13], [0, (-q * Math.PI) / 2, 0], 1, '#A8988E');
    for (const q of [-1, 1]) c.put(f.walnut, slab(1.3, 0.25, 0.002, 0.001).rotateZ(Math.PI / 2), [(q * w) / 2, 1.46, 0.13], [0, (q * Math.PI) / 2, 0], 1, '#C8B8AE');
    for (const y of [1.14, 1.47, 1.8]) c.put(f.walnut, board(w, 0.25, 0.022, 0.007, 3), [0, y, 0.13]);
    c.put(f.walnut, slab(w + 0.04, 0.09, 0.3, 0.03, 3, true), [0, 2.09, 0]);
    c.put(f.brass, slab(w, 0.012, 0.012, 0.012, 3, true), [0, 2.03, 0.27]);
    const h = w / 2 - 0.05;
    shelve(c, spines, [-h, seed === 2 ? h : h * 0.3], 0.81, 0.24, 0.3, seed, 0.94);
    shelve(c, spines, [seed === 2 ? -h * 0.2 : -h, h], 1.14, 0.24, 0.29, seed + 1, 1);
    shelve(c, spines, [-h, seed === 2 ? h * 0.35 : h], 1.47, 0.24, 0.29, seed + 2, 0.96);
    // The top shelf holds rolled charts, one stack and another.
    for (let k = 0; k < 8; k += 1) { const row = k < 5 ? 0 : 1, r = 0.026 + hash(k * 3 + seed) * 0.012; c.put(rolls, roll(r, 0.2, Math.floor(hash(k * 5 + seed) * 8), 6), [-h * 0.8 + (k - row * 4.6) * 0.082 + (seed === 2 ? 0 : 0.36), 1.83 + row * 0.062, 0.21 + hash(k) * 0.03], [0, (hash(k * 9) - 0.5) * 0.12, 0]); }
  }
  // Things among the books: a brass armillary, an orrery's spare moons, a skull of no beast on record.
  const y = 0.81, thing = wall.on([79.5 * RAD * R + 0.42, y, 0.17]);
  thing.put(f.brass, turned([[0.05, 0], [0.05, 0.01], [0.02, 0.02], [0.009, 0.05], [0.009, 0.09]], 12));
  for (const [rx, ry] of [[0.3, 0.3], [Math.PI / 2 - 0.4, 0]]) thing.put(f.brass, hoop(0.085 - rx * 0.004, 0.0035, 16, 3), [0, 0.175, 0], [rx, ry, 0]);
  thing.put(f.bronze, turned([[0, -0.024], [0.017, -0.017], [0.024, 0], [0.017, 0.017], [0, 0.024]], 10), [0, 0.175, 0]);
}

///////////////
// The instruments round the walls
///////////////

function instruments({ wall, f, light, lens, room, cz }) {
  // The regulator by the door: a tall glazed case, a silvered dial and a pendulum of brass and quicksilver.
  const x = 148.5 * RAD * R, c = wall.on([x, 0, 0]);
  c.put(f.dark, slab(0.5, 0.5, 0.26, 0.015), [0, 0.25, 0]);
  c.put(f.walnut, slab(0.38, 0.34, 0.015, 0.012), [0, 0.27, 0.26]);
  c.put(f.walnut, slab(0.44, 1.3, 0.05, 0.01), [0, 1.14, 0], [0, 0, 0], 1, '#6A5A52');
  for (const s of [-1, 1]) {
    c.put(f.walnut, slab(0.05, 1.32, 0.22, 0.012), [s * 0.2, 1.15, 0]);
    c.put(f.brass, turned([[0.02, 0], [0.013, 0.035], [0.013, 1.18], [0.02, 1.22]], 10), [s * 0.2, 0.53, 0.235]);
  }
  c.put(f.walnut, slab(0.54, 0.06, 0.29, 0.02, 1, true), [0, 1.82, 0]);
  c.put(f.dark, slab(0.46, 0.16, 0.24, 0.03, 1, true), [0, 1.92, 0]);
  c.put(f.brass, turned([[0.02, 0], [0.026, 0.02], [0.012, 0.035], [0, 0.07]], 10), [0, 2.0, 0.13]);
  const face = light(std('#FFFFFF', { rough: 0.35, metal: 0.2, flat: false, emissive: '#1A1712' }));
  face.map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#E4DEC8'; pen.fillRect(0, 0, w, h);
    pen.strokeStyle = pen.fillStyle = '#1A1410';
    for (const r of [122, 104, 34]) { pen.lineWidth = 1.6; pen.beginPath(); pen.arc(w / 2, h / 2, r, 0, TAU); pen.stroke(); }
    for (let k = 0; k < 120; k += 1) { const a = (k / 120) * TAU, q = k % 5 ? 114 : 106; pen.beginPath(); pen.moveTo(w / 2 + Math.sin(a) * q, h / 2 - Math.cos(a) * q); pen.lineTo(w / 2 + Math.sin(a) * 122, h / 2 - Math.cos(a) * 122); pen.stroke(); }
    ['XXIV', 'II', 'IV', 'VI', 'VIII', 'X', 'XII', 'XIV', 'XVI', 'XVIII', 'XX', 'XXII'].forEach((word, k) => around(pen, word, w / 2, h / 2, 86, (k / 12) * TAU, '700 24px ' + SERIF, '#1A1410'));
    engrave(pen, 'eagle', w / 2, h * 0.68, 20, { ink: '#5A4020' });
  });
  c.put(face, new THREE.CircleGeometry(0.142, 32), [0, 1.6, 0.195]);
  c.put(f.brass, turned([[0.164, 0.18], [0.158, 0.214], [0.142, 0.195]], 24), [0, 1.6, 0], [Math.PI / 2, 0, 0]);
  const upon = (y, z) => { const a = x / R, r = R - z, g = new THREE.Group(); g.position.set(Math.sin(a) * r, y, cz - Math.cos(a) * r); g.rotation.y = -a; room.add(g); return g; };
  const hand = (long, wide, z) => { const g = upon(1.6, z), h = stack(g); h.put(f.iron, slab(wide, long, 0.003, 0.001), [0, long / 2 - 0.02, 0]); h.put(f.brass, turned([[0.009, 0], [0.006, 0.006], [0, 0.007]], 8), [0, 0, 0], [Math.PI / 2, 0, 0]); h.done(); return g; };
  const short = hand(0.085, 0.009, 0.2), long = hand(0.13, 0.006, 0.204);
  const swing = upon(1.36, 0.13), q = stack(swing);
  q.put(f.brass, bar([0, 0, 0], [0, -0.5, 0], 0.004, 6));
  q.put(f.brass, turned([[0, -0.02], [0.05, -0.016], [0.075, 0], [0.05, 0.016], [0, 0.02]], 22), [0, -0.54, 0], [Math.PI / 2, 0, 0]);
  q.done();

  // Photographic plates on a lit pane by the chair.
  const plates = basic('#FFFFFF');
  plates.map = canvasTex(768, 512, (pen, w, h) => exposed(pen, w, h));
  const b = wall.on([114.5 * RAD * R, 1.5, 0]);
  b.put(f.dark, slab(1.0, 0.7, 0.06, 0.015, 4), [0, 0, 0.02]);
  b.put(plates, new THREE.PlaneGeometry(0.9, 0.6, 5, 1), [0, 0, 0.083]);
  for (const y of [-0.31, 0.31]) b.put(f.brass, slab(0.96, 0.022, 0.022, 0.006, 4, true), [0, y, 0.075]);
  for (const k of [0, 1, 2, 3]) b.put(f.brass, slab(0.014, 0.62, 0.018, 0.005), [-0.46 + (k * 0.92) / 3, 0, 0.076]);
  b.put(f.brass, slab(0.92, 0.01, 0.014, 0.004, 4, true), [0, 0, 0.078]);

  // By the door on the other side: the wheel that turns the dome, its rope, and a barometer.
  const h = wall.on([-148.5 * RAD * R, 0, 0]);
  h.put(f.iron, slab(0.16, 0.34, 0.04, 0.015), [0.12, 1.22, 0.02]);
  h.put(f.brass, turned([[0.05, 0.05], [0.026, 0.075], [0.026, 0.15], [0.034, 0.18], [0, 0.2]], 14), [0.12, 1.25, 0], [Math.PI / 2, 0, 0]);
  h.put(f.brass, hoop(0.19, 0.013, 24, 3), [0.12, 1.25, 0.17]);
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU + 0.2; h.put(f.brass, turned([[0.01, 0.02], [0.006, 0.1], [0.01, 0.185]], 5), [0.12, 1.25, 0.17], [0, 0, a]); }
  h.put(f.walnut, turned([[0.008, 0], [0.014, 0.02], [0.016, 0.05], [0.011, 0.08], [0, 0.085]], 10), [0.12 + Math.sin(0.7) * 0.19, 1.25 + Math.cos(0.7) * 0.19, 0.17], [Math.PI / 2, 0, 0]);
  h.put(f.walnut, bar([0.0, 1.25, 0.09], [0.0, 2.46, 0.09], 0.009, 6), [0, 0, 0], [0, 0, 0], 1, '#FFE8C0');
  h.put(f.walnut, bar([0.24, 1.25, 0.09], [0.24, 2.46, 0.09], 0.009, 6), [0, 0, 0], [0, 0, 0], 1, '#FFE8C0');
  h.put(f.walnut, bent([[0, 1.25, 0.09], [0.035, 1.14, 0.09], [0.12, 1.1, 0.09], [0.205, 1.14, 0.09], [0.24, 1.25, 0.09]], 0.009, 10, 6), [0, 0, 0], [0, 0, 0], 1, '#FFE8C0');
  h.put(f.walnut, slab(0.13, 0.86, 0.03, 0.02), [-0.32, 1.5, 0.02]);
  h.put(f.brass, turned([[0.085, 0], [0.09, 0.03], [0.08, 0.045], [0.07, 0.04]], 24), [-0.32, 1.24, 0.03], [Math.PI / 2, 0, 0]);
  h.put(face, new THREE.CircleGeometry(0.072, 22), [-0.32, 1.24, 0.066]);
  h.put(f.brass, slab(0.05, 0.4, 0.012, 0.005), [-0.32, 1.64, 0.05]);

  // A planisphere framed over a stand of rolled charts, left of the window.
  const m = wall.on([-46.5 * RAD * R, 1.5, 0]);
  const chart = light(std('#FFFFFF', { rough: 0.5, flat: false, emissive: '#120E08' }));
  chart.map = canvasTex(640, 512, (pen, w, h1) => hemispheres(pen, w, h1));
  m.put(chart, new THREE.PlaneGeometry(0.92, 0.736, 5, 1), [0, 0, 0.045]);
  for (const s of [-1, 1]) {
    m.put(f.brass, slab(1.02, 0.055, 0.055, 0.02, 4, true), [0, s * 0.39, 0.02]);
    m.put(f.brass, slab(0.055, 0.83, 0.055, 0.02), [s * 0.485, 0, 0.02]);
  }
  return (t) => {
    swing.rotation.z = 0.085 * Math.sin(t * Math.PI);
    short.rotation.z = -t * 0.0006 - 1.2;
    long.rotation.z = -Math.floor(t) * (TAU / 60);
  };
}

// Six glass plates, dark sky on pale: spirals, a cluster, a comet, a ringed world, a field, a nebula.
function exposed(pen, w, h) {
  const W = w / 3, H = h / 2;
  for (let k = 0; k < 6; k += 1) {
    const x0 = (k % 3) * W, y0 = Math.floor(k / 3) * H, x = x0 + W / 2, y = y0 + H / 2;
    const g = pen.createRadialGradient(x, y, 10, x, y, W * 0.75);
    g.addColorStop(0, ['#F6D9A4', '#D8E2E6', '#F2D6A8', '#CFDDE2', '#F4DEB2', '#E6D8C0'][k]); g.addColorStop(1, ['#B07C42', '#6E8A98', '#A8743E', '#64808E', '#B48448', '#8E7050'][k]);
    pen.save();
    pen.beginPath(); pen.rect(x0 + 3, y0 + 3, W - 6, H - 6); pen.clip();
    pen.fillStyle = g; pen.fillRect(x0, y0, W, H);
    pen.fillStyle = 'rgba(20,10,8,0.8)';
    const spot = (a, b, r) => { pen.beginPath(); pen.arc(a, b, r, 0, TAU); pen.fill(); };
    for (let j = 0; j < 110; j += 1) spot(x0 + hash(j * 3 + k * 77) * W, y0 + hash(j * 5 + k * 31) * H, 0.5 + 2.4 * hash(j * 7 + k) ** 6);
    if (k === 0 || k === 4) for (let arm = 0; arm < 2; arm += 1) for (let j = 0; j < 420; j += 1) { const u = j / 420, a = u * 7.5 + arm * Math.PI + (hash(j) - 0.5) * 0.7, r = 8 + u * 84; pen.globalAlpha = 0.5 * (1 - u) + 0.08; spot(x + Math.cos(a + k) * r, y + Math.sin(a + k) * r * (k ? 0.42 : 0.75), 3.4 * (1 - u) + 0.8); }
    if (k === 1) for (let j = 0; j < 420; j += 1) { const a = hash(j * 3.1) * TAU, r = 80 * hash(j * 1.7) ** 1.8; pen.globalAlpha = 0.75; spot(x + Math.cos(a) * r, y + Math.sin(a) * r, 0.7 + hash(j) * 1.6); }
    if (k === 2) for (let j = 0; j < 260; j += 1) { const u = hash(j * 2.3); pen.globalAlpha = 0.16 * (1 - u) + 0.02; spot(x - 60 + u * 150, y + 46 - u * 90 + (hash(j) - 0.5) * 50 * u, 6 + u * 10); }
    if (k === 3) { pen.globalAlpha = 0.85; spot(x, y, 30); pen.strokeStyle = 'rgba(20,10,8,0.7)'; for (const r of [48, 55, 66]) { pen.lineWidth = r === 55 ? 6 : 3; pen.beginPath(); pen.ellipse(x, y, r, r * 0.28, -0.35, 0, TAU); pen.stroke(); } }
    if (k === 5) for (let j = 0; j < 200; j += 1) { const a = hash(j * 3) * TAU, r = 30 + hash(j * 5) * 44; pen.globalAlpha = 0.09; spot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 5 + hash(j) * 13); }
    pen.globalAlpha = 1;
    pen.strokeStyle = '#7A1810'; pen.lineWidth = 2;
    if (k !== 1) { pen.beginPath(); pen.arc(x + 50 - k * 14, y - 38 + k * 8, 12, 0, TAU); pen.stroke(); }
    pen.fillStyle = '#7A1810'; pen.font = 'italic 17px ' + SERIF; pen.fillText(['M 31 b', 'xiii', '12. iv.', 'P. 7', 'no. 27', 'Med. C.'][k], x0 + 14, y0 + H - 14);
    pen.restore();
  }
}
