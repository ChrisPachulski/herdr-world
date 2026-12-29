// What the round wall under the console is made of, bay by bay between its ribs: cast plates standing
// proud of it on their rivets, no two bays cut alike, and on them what a ship keeps where nobody is meant
// to look: roundels burnt out and lit, louvres, gauges on their pipes, knife switches, a hatch dogged
// shut, a box left open with its wires out, a hose coiled on its hook. Under them the pipes' own
// flanges, taps and lagging; and in the floor the great dial the rotor stands in the middle of.
import { THREE, canvasTex, std, basic, fitFont, text } from '../../../../storyboard/rig.js';
import { TAU, FACE, gallifreyan, disc, ring, roundel } from '../kit.js';
import { STAIR, UNDER } from '../plan.js';

const { sin, cos, PI, round, max, min, abs } = Math;

// Every label down here on one sheet: [x, y, w, h] of each in 512ths, from the top.
const LABELS = { maker: [0, 0, 512, 176], live: [0, 176, 256, 64], flow: [256, 176, 256, 64], north: [0, 240, 256, 64], twice: [256, 240, 256, 64], dial0: [0, 304, 128, 128], dial1: [128, 304, 128, 128], dial2: [256, 304, 128, 128], dial3: [384, 304, 128, 128], tag: [0, 432, 256, 80], tide: [256, 432, 256, 80] };
function drawLabels(pen, w) {
  const s = w / 512;
  pen.save();
  pen.scale(s, s);
  const plate = ([x, y, ww, hh], face, line) => {
    pen.fillStyle = face; pen.fillRect(x, y, ww, hh);
    for (let k = 0; k < 90; k += 1) { pen.fillStyle = k % 2 ? 'rgba(255,240,200,0.07)' : 'rgba(30,16,4,0.09)'; pen.fillRect(x + ((k * 97) % ww), y + ((k * 53) % hh), 8 + ((k * 31) % 60), 1); }
    pen.strokeStyle = line; pen.lineWidth = 2; pen.strokeRect(x + 6, y + 6, ww - 12, hh - 12);
    pen.fillStyle = line; for (const [a, b] of [[13, 13], [ww - 13, 13], [13, hh - 13], [ww - 13, hh - 13]]) disc(pen, x + a, y + b, 3);
  };
  const say = (words, x, y, wide, size, color, weight = 700) => text(pen, words, x, y, { font: fitFont(pen, words, wide, size, FACE, weight), color, align: 'center', base: 'middle' });
  { const [x, y] = LABELS.maker; plate(LABELS.maker, '#A8803E', '#3A220A');
    gallifreyan(pen, x + 82, y + 88, 54, '#3A220A', 5);
    say('TYPE 40  TT CAPSULE', x + 322, y + 40, 340, 30, '#2E1A08'); say('MARK III    BLACKHOLE SHIPYARD', x + 322, y + 74, 340, 20, '#2E1A08');
    say('GROWN, NOT BUILT', x + 322, y + 104, 340, 20, '#2E1A08'); say('SERVICE DUE EVERY 100 YEARS   (OVERDUE)', x + 322, y + 138, 340, 16, '#4A2A10'); }
  for (const [id, words, small, face, ink] of [['live', 'LIVE', 'SO IS SHE', '#7A2A1C', '#F0DCB0'], ['flow', 'TO SWIMMING POOL', 'WHEN FOUND', '#A8803E', '#2E1A08'], ['north', 'HOLD FOR TEN SECONDS', 'THEN RUN', '#A8803E', '#2E1A08'], ['twice', 'TURN TWICE', 'NEVER THREE TIMES', '#B8AC8C', '#2A1E14']]) {
    const [x, y, ww, hh] = LABELS[id]; plate(LABELS[id], face, ink); say(words, x + ww / 2, y + 25, ww - 36, 25, ink); say(small, x + ww / 2, y + 46, ww - 60, 14, ink); }
  for (let d = 0; d < 4; d += 1) {
    const [x, y] = LABELS['dial' + d], cx = x + 64, cy = y + 64;
    pen.fillStyle = '#14100C'; pen.fillRect(x, y, 128, 128); pen.fillStyle = ['#E8DCBC', '#DCCFA8', '#E4DCC8', '#1C2420'][d]; disc(pen, cx, cy, 60);
    const inkd = d === 3 ? '#9CE8C8' : '#241810';
    pen.strokeStyle = inkd;
    for (let k = 0; k <= 30; k += 1) { const a = -2.3 + (k / 30) * 4.6, l = k % 5 ? 5 : 11; pen.lineWidth = k % 5 ? 1.2 : 2.4; pen.beginPath(); pen.moveTo(cx + sin(a) * 52, cy - cos(a) * 52); pen.lineTo(cx + sin(a) * (52 - l), cy - cos(a) * (52 - l)); pen.stroke(); }
    pen.strokeStyle = '#B03020'; pen.lineWidth = 4; pen.beginPath(); pen.arc(cx, cy, 55, -PI / 2 + 1.5, -PI / 2 + 2.3); pen.stroke();
    say(['STEAM', 'ARTRON', 'HUON', 'WHEN'][d], cx, cy + 27, 60, 13, inkd); say(['LB', 'AU', 'PPM', 'ISH'][d], cx, cy + 41, 40, 10, inkd);
  }
  { const [x, y, ww, hh] = LABELS.tag; plate(LABELS.tag, '#D8CCA8', '#5A3A1E'); say('mended 1138. mended 1963.', x + ww / 2, y + 28, ww - 40, 18, '#2A2A5A', 400); say('mended with a bootlace, today', x + ww / 2, y + 52, ww - 40, 18, '#2A2A5A', 400); }
  { const [x, y, ww, hh] = LABELS.tide; plate(LABELS.tide, '#4A5E52', '#E0D8B8'); say('FAULT LOCATOR', x + ww / 2, y + 28, ww - 40, 24, '#E0D8B8'); say('(ALSO AT FAULT)', x + ww / 2, y + 54, ww - 60, 15, '#E0D8B8'); }
  pen.restore();
}

// `kit`: what under.js shapes things with (polar, jit, bevelled, turned, worked, lamplit, plain), the
// wall's distance from the middle and its height.
export function bulkhead(room, mats, pile, look, kit, shared) {
  const { jit, bevelled, turned, worked, lamplit, plain, ROOM, TALL, PANELS } = kit;
  const wallLight = look.onWall.lightMap;
  const painted = (color, rough, metal, much, how) => lamplit(worked(color, rough, metal, much, { scale: 3, grime: 0.42, chips: 0.05, relief: 0.2, ...how }), wallLight, 10);
  // The wall's own metals and enamels, each lit by the lamps over it.
  const M = {
    // The two the plates are laid in are the ship's own coral, no metal in it: paler than it looks, for the lamps' amber makes it orange.
    bronze: painted('#BA8268', 0.78, 0.02, 0.25, { bare: '#E0B8A0', chips: 0.015, dirt: '#5A3424' }), umber: painted('#9C6A54', 0.82, 0.02, 0.2, { bare: '#CC9C84', chips: 0.015, dirt: '#4A2A1C' }),
    olive: painted('#4C5642', 0.5, 0.15, 0.7, { bare: '#6A5C40', chips: 0.03 }), oxide: painted('#7A3C2A', 0.46, 0.12, 0.8, { bare: '#5A3A26', chips: 0.03 }),
    brass: painted('#B48C4C', 0.3, 0.7, 1.1, { bare: '#F0D090', chips: 0.02 }), copper: painted('#A4623C', 0.3, 0.7, 1.1, { bare: '#F0B484', chips: 0.02, dirt: '#2E4A3C' }),
    black: painted('#211C18', 0.5, 0.3, 0.8, { bare: '#7A6A54' }), steel: painted('#8C867A', 0.34, 0.7, 1, { bare: '#E0D8C8' }),
    cream: painted('#B4A684', 0.4, 0.05, 0.8, { bare: '#6A5438', chips: 0.08 }), rope: painted('#8A7448', 0.95, 0, 0.1, { chips: 0 }),
    red: painted('#8E2C20', 0.4, 0.05, 0.9, { chips: 0.02 }), blue: painted('#2E4E6E', 0.4, 0.05, 0.9, { chips: 0.02 }), green: painted('#3E6A44', 0.4, 0.05, 0.9, { chips: 0.02 }), ochre: painted('#A87C30', 0.45, 0.05, 0.9, { chips: 0.02 }),
  };
  const sheet = canvasTex(1024, 1024, drawLabels);
  const print = std('#FFFFFF', { rough: 0.45, metal: 0.1, flat: false, emissive: '#FFFFFF', ei: 0.16 });
  print.map = print.emissiveMap = sheet;
  const lens = shared.lens;
  const dead = worked('#3A3026', 0.18, 0.1, 1.6, { grime: 0.7, chips: 0 });
  const bare = basic('#FFB45C', { fog: false });

  // One bay: things are laid out flat, x across it to the right as one faces it, y up from the floor, z out
  // from the wall, and bent to the wall's round.
  const bay = (k) => {
    const a = ((k + 0.5) / PANELS) * TAU;
    const wrap = (piece, own) => {
      const { position: p, normal: n, uv } = piece.attributes;
      for (let i = 0; i < p.count; i += 1) {
        const turn = a - p.getX(i) / ROOM, r = ROOM - p.getZ(i), y = p.getY(i);
        const [s, c] = [sin(turn), cos(turn)], [nx, nz] = [n.getX(i), n.getZ(i)];
        p.setXYZ(i, s * r, UNDER + y, c * r);
        n.setXYZ(i, -c * nx - s * nz, n.getY(i), s * nx - c * nz);
        if (own) uv.setXY(i, turn / TAU, y / TALL);
      }
      return piece;
    };
    const put = (material, geometry, [x, y, z], [rx, ry, rz] = [0, 0, 0], own = true) => {
      const piece = geometry.index ? geometry.toNonIndexed() : geometry;
      piece.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
      pile.put(material, wrap(piece, own), [0, 0, 0]);
    };
    const tube = (material, points, r, segs = 14, sides = 7) => put(material, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), segs, r, sides), [0, 0, 0]);
    const knob = (material, x, y, z, r, sides = 6) => put(material, new THREE.SphereGeometry(r, sides, 2, 0, TAU, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.7), [x, y, z]);
    // A cast plate: a flat field in a raised, bevelled rim, its rivets round it.
    const plate = (x, y, w, h, material = M.bronze, { up = 0.02, rim = 0.035, rivets = 0.2 } = {}) => {
      const n = max(1, round(w / 0.3)), rows = [[0, 0], [0.007, up], [rim, up], [rim + 0.012, up * 0.45]], position = [], index = [];
      for (const [o, z] of rows) for (let side = 0; side < 4; side += 1) for (let i = 0; i < n; i += 1) { const t = (i / n) * 2 - 1, [p, q] = [w / 2 - o, h / 2 - o]; position.push(...[[t * p, -q], [p, t * q], [-t * p, q], [-p, -t * q]][side], z); }
      const m = 4 * n;
      for (let j = 0; j < rows.length - 1; j += 1) for (let i = 0; i < m; i += 1) { const [b, c] = [j * m + i, j * m + ((i + 1) % m)]; index.push(b, c, b + m, c, c + m, b + m); }
      const edge = new THREE.BufferGeometry();
      edge.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); edge.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2)); edge.setIndex(index);
      const flat = edge.toNonIndexed(); flat.computeVertexNormals();
      put(material, flat, [x, y, 0]);
      const field = rim + 0.012;
      put(material, new THREE.PlaneGeometry(w - 2 * field, h - 2 * field, n, 1), [x, y, up * 0.45]);
      if (rivets && !plain) for (const s of [-1, 1]) {
        const [across, high] = [max(1, round(w / rivets)), max(1, round(h / rivets))];
        for (let i = 0; i <= across; i += 1) knob(material, x - w / 2 + 0.02 + (i / across) * (w - 0.04), y + s * (h / 2 - 0.02), up, 0.0085);
        for (let i = 1; i < high; i += 1) knob(material, x + s * (w / 2 - 0.02), y - h / 2 + (i / high) * h, up, 0.0085);
      }
    };
    const label = (id, x, y, w, z = 0.022) => {
      const [u, v, ww, hh] = LABELS[id], g = new THREE.PlaneGeometry(w, (w * hh) / ww), uv = g.attributes.uv;
      for (let i = 0; i < 4; i += 1) uv.setXY(i, (u + uv.getX(i) * ww) / 512, 1 - (v + (1 - uv.getY(i)) * hh) / 512);
      put(M.brass, bevelled(w + 0.012, (w * hh) / ww + 0.012, 0.008, 0.002), [x, y, z - 0.005]);
      put(print, g, [x, y, z], [0, 0, 0], false);
    };
    const light = (x, y, d, on, proud = 0.05) => {
      const { frame, lens: glass } = roundel(d, proud);
      put(M.black, frame, [x, y, 0.018]);
      put(on ? lens : dead, glass, [x, y, 0.022], [0, 0, 0], false);
      put(M.brass, new THREE.TorusGeometry(d * 0.53, d * 0.045, 6, 22), [x, y, 0.018 + proud]);
    };
    const dial = (which, x, y, r, needle) => {
      put(M.brass, turned([[r * 0.7, 0], [r * 0.95, 0.03], [r * 1.12, 0.036], [r * 1.16, 0.05], [r * 1.08, 0.064], [r * 0.98, 0.066], [r * 0.95, 0.052]], 24).rotateX(PI / 2), [x, y, 0.02]);
      const [u, v] = LABELS['dial' + which], g = new THREE.CircleGeometry(r * 0.96, 24), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (u + 5 + uv.getX(i) * 118) / 512, 1 - (v + 5 + (1 - uv.getY(i)) * 118) / 512);
      put(print, g, [x, y, 0.071], [0, 0, 0], false);
      put(which === 3 ? M.cream : M.black, new THREE.PlaneGeometry(r * 0.05, r * 0.95).translate(0, r * 0.3, 0), [x, y, 0.078], [0, 0, needle]);
      put(M.brass, new THREE.SphereGeometry(r * 0.09, 8, 4), [x, y, 0.078]);
    };
    return { a, put, tube, knob, plate, label, light, dial };
  };

  // The plates every bay is laid with, cut its own way: over the pipes up to the belt, and over the belt.
  const CUTS = [[0.62, 1], [0.36, 0.7, 1], [1], [0.5, 1], [0.3, 1], [0.42, 0.78, 1]];
  const DYES = [M.bronze, M.umber, M.bronze, M.bronze, M.bronze, M.umber, M.umber];
  for (let k = 0; k < PANELS; k += 1) {
    const at = bay(k), cuts = CUTS[(k * 5 + 1) % 6], wide = 1.62;
    let from = 0;
    cuts.forEach((to, i) => {
      const w = (to - from) * wide, x = -wide / 2 + (from + (to - from) / 2) * wide, dye = DYES[floorOf(jit(k, 301 + i) * 7)];
      if (w > 0.45 && jit(k, 310 + i) > 0.62) { const h = 0.3 + 0.16 * jit(k, 320 + i); at.plate(x, 0.78 + h / 2, w - 0.014, h - 0.014, dye); at.plate(x, 0.78 + h + (0.79 - h) / 2, w - 0.014, 0.79 - h - 0.014, DYES[floorOf(jit(k, 330 + i) * 7)]); }
      else at.plate(x, 1.175, w - 0.014, 0.776, dye);
      // Stiffening beads pressed in the wider ones.
      if (w > 0.5 && !plain && jit(k, 340 + i) > 0.5) for (const y of [0.95, 1.4]) at.put(dye, new THREE.CylinderGeometry(0.011, 0.011, w - 0.2, 6, 3, true, -PI / 2, PI).rotateZ(PI / 2), [x, y, 0.008]);
      from = to;
    });
    if (k % 2) at.plate(0, 1.81, wide - 0.014, 0.22, M.umber, { rivets: 0.27 });
    else for (const s of [-1, 1]) at.plate((s * wide) / 4, 1.81, wide / 2 - 0.014, 0.22, k % 4 ? M.bronze : M.umber, { rivets: 0.27 });
  }

  // What each bay carries.
  const louvre = (at, x, y, w, h, n) => {
    at.put(M.black, new THREE.PlaneGeometry(w, h), [x, y, 0.022]);
    for (const s of [-1, 1]) { at.put(M.bronze, bevelled(0.035, h + 0.07, 0.05, 0.008), [x + (s * (w + 0.035)) / 2, y, 0.035]); at.put(M.bronze, bevelled(w + 0.07, 0.035, 0.05, 0.008), [x, y + (s * (h + 0.035)) / 2, 0.035]); }
    for (let i = 0; i < n; i += 1) at.put(i === 3 ? M.umber : M.bronze, bevelled(w, (h / n) * 1.05, 0.006, 0.002), [x, y - h / 2 + ((i + 0.5) * h) / n, 0.04], [i === 3 ? -0.35 : -0.72, 0, i === 3 ? 0.02 : 0]);
  };
  const wheel = (at, x, y, z, r, material, spokes = 5, turn = 0) => {
    at.put(material, new THREE.TorusGeometry(r, r * 0.11, 8, 28), [x, y, z]);
    for (let i = 0; i < spokes; i += 1) { const b = turn + (i / spokes) * TAU; at.put(material, new THREE.CylinderGeometry(r * 0.06, r * 0.09, r * 0.95, 7, 1, true), [x - sin(b) * r * 0.5, y + cos(b) * r * 0.5, z - r * 0.06], [0, 0, b]); }
    at.put(M.brass, new THREE.SphereGeometry(r * 0.2, 12, 7).scale(1, 1, 0.7), [x, y, z]);
    at.put(M.steel, new THREE.CylinderGeometry(r * 0.09, r * 0.12, z, 10).rotateX(PI / 2), [x, y, z / 2]);
  };
  { // A round hatch, dogged shut, warm light at its edge.
    const at = bay(0);
    at.put(bare, new THREE.RingGeometry(0.335, 0.35, 48), [0, 1.2, 0.0235], [0, 0, 0], false);
    at.put(M.umber, turned([[0.35, 0], [0.35, 0.045], [0.37, 0.06], [0.41, 0.06], [0.425, 0.04], [0.425, 0]], 48).rotateX(PI / 2), [0, 1.2, 0.012]);
    at.put(M.bronze, turned([[0.335, 0.02], [0.335, 0.06], [0.31, 0.085], [0.2, 0.1], [0.17, 0.115], [0, 0.125]], 48).rotateX(PI / 2), [0, 1.2, 0.012]);
    for (let i = 0; i < 8; i += 1) { const b = (i / 8) * TAU + 0.2; at.put(M.steel, bevelled(0.045, 0.16, 0.03, 0.007), [sin(b) * 0.345, 1.2 + cos(b) * 0.345, 0.092], [0, 0, -b]); at.knob(M.brass, sin(b) * 0.385, 1.2 + cos(b) * 0.385, 0.105, 0.017, 8); }
    wheel(at, 0, 1.2, 0.2, 0.15, M.red, 5, 0.3);
    at.label('twice', 0.59, 1.44, 0.3);
    for (const y of [1.05, 1.35]) { at.put(M.steel, bevelled(0.2, 0.05, 0.03, 0.008), [-0.46, y, 0.07]); at.put(M.steel, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 12), [-0.55, y, 0.07]); }
  }
  for (const [k, set] of [[1, [[-0.42, 1.3, 0.3, 1], [0.0, 1.05, 0.3, 0], [0.42, 1.32, 0.26, 1], [0.5, 0.97, 0.16, 0]]], [7, [[-0.3, 1.2, 0.42, 1], [0.32, 1.37, 0.2, 0], [0.32, 1.02, 0.2, 1], [0.6, 1.2, 0.16, 0]]], [23, [[-0.5, 1.02, 0.2, 0], [-0.18, 1.33, 0.26, 1], [0.24, 1.08, 0.36, 1], [0.62, 1.38, 0.18, 0]]], [15, [[0, 1.2, 0.3, 0]]], [16, [[0.1, 1.15, 0.3, 1], [-0.35, 1.35, 0.18, 0]]]]) {
    const at = bay(k);
    for (const [x, y, d, on] of set) at.light(x, y, d, on);
    // The wires from each to the next, clipped to the wall.
    for (let i = 0; i + 1 < set.length; i += 1) { const [p, q] = [set[i], set[i + 1]]; at.tube(i % 2 ? M.red : M.black, [[p[0], p[1] - p[2] * 0.7, 0.03], [p[0] + 0.03, p[1] - p[2] * 0.95, 0.05], [(p[0] + q[0]) / 2, min(p[1], q[1]) - 0.2, 0.045], [q[0] - 0.02, q[1] - q[2] * 0.9, 0.05], [q[0], q[1] - q[2] * 0.7, 0.03]], 0.011, 16, 6); }
  }
  { // Louvres, one slat hanging, and the hose beside them.
    const at = bay(3); louvre(at, -0.3, 1.2, 0.66, 0.5, 8);
    for (let i = 0; i < 6; i += 1) at.put(i === 4 ? M.oxide : M.rope, new THREE.TorusGeometry(0.17 - (i % 3) * 0.012, 0.019, 7, 30).scale(1, 1.15, 1), [0.47 + 0.008 * sin(i * 3), 1.17 - 0.012 * i, 0.045 + i * 0.022], [0.05 * sin(i * 2), 0.04 * cos(i), i]);
    at.put(M.steel, new THREE.CylinderGeometry(0.02, 0.02, 0.24, 10).rotateX(PI / 2), [0.47, 1.335, 0.12]); at.knob(M.brass, 0.47, 1.335, 0.24, 0.032, 12);
    at.tube(M.rope, [[0.62, 1.12, 0.1], [0.66, 0.95, 0.13], [0.6, 0.8, 0.2], [0.63, 0.72, 0.24]], 0.019, 12, 7); at.put(M.brass, turned([[0.02, 0], [0.026, 0.03], [0.018, 0.05], [0.014, 0.15], [0.02, 0.16]], 12), [0.635, 0.57, 0.24]);
  }
  for (const [k, dials, words] of [[4, [[0, -0.46, 1.32, 0.13, 0.9], [1, -0.08, 1.2, 0.19, -0.5], [2, 0.36, 1.33, 0.1, 1.6], [3, 0.36, 1.04, 0.1, -1.9]], 'flow'], [19, [[3, -0.3, 1.24, 0.17, 2.0], [0, 0.12, 1.36, 0.09, -0.8], [1, 0.12, 1.1, 0.09, 0.4], [2, 0.48, 1.24, 0.14, -1.4]], 'north']]) {
    const at = bay(k);
    for (const [which, x, y, r, needle] of dials) {
      at.dial(which, x, y, r, needle);
      const down = (x > 0 ? 1 : -1) * 0.03;
      at.tube(M.copper, [[x, y - r * 0.9, 0.035], [x, y - r - 0.06, 0.035], [x + down, 0.86, 0.05], [x + down, 0.72, 0.12], [x + down, 0.52, 0.16]], 0.012, 14, 7);
      for (const h of [0.84, y - r - 0.03]) at.put(M.brass, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 6), [h < 0.9 ? x + down : x, h, h < 0.9 ? 0.055 : 0.035]);
    }
    at.label(words, k === 4 ? 0.64 : -0.62, k === 4 ? 1.48 : 0.92, 0.26);
  }
  { // Knife switches on a slate, one thrown, porcelain between them.
    const at = bay(6);
    at.put(M.black, bevelled(1.1, 0.56, 0.035, 0.01), [0, 1.2, 0.03]);
    for (let i = 0; i < 6; i += 1) {
      const x = -0.42 + i * 0.168, thrown = [0, 1, 0, 0, 1, 0][i], tilt = thrown ? 1.25 : 0.1;
      for (const dx of [-0.028, 0.028]) { for (const y of [1.12, 1.3]) at.put(M.brass, bevelled(0.018, 0.045, 0.05, 0.004), [x + dx, y, 0.07]); at.put(M.copper, bevelled(0.007, 0.2, 0.026, 0.002).translate(0, 0.1, 0), [x + dx, 1.12, 0.082], [tilt, 0, 0]); }
      at.put([M.red, M.black, M.black, M.red, M.black, M.ochre][i], turned([[0.009, 0], [0.015, 0.02], [0.011, 0.05], [0.017, 0.09], [0, 0.105]], 10).translate(0, 0.2, 0), [x, 1.12, 0.082], [tilt, 0, 0]);
      at.put(M.black, bevelled(0.075, 0.016, 0.016, 0.004).translate(0, 0.2, 0), [x, 1.12, 0.082], [tilt, 0, 0]);
      at.put(M.cream, turned([[0.022, 0], [0.026, 0.014], [0.018, 0.022], [0.026, 0.03], [0.018, 0.038], [0.024, 0.046], [0, 0.056]], 12).rotateX(PI / 2), [x, 1.0, 0.045]);
      at.tube([M.red, M.black, M.ochre, M.blue, M.black, M.green][i], [[x, 1.0, 0.1], [x + 0.01, 0.95, 0.12], [x - 0.02, 0.86, 0.07], [x + 0.03 * sin(i * 2), 0.76, 0.06]], 0.008, 8, 5);
    }
    at.label('live', -0.4, 1.43, 0.2, 0.052);
    at.put(M.brass, bevelled(0.32, 0.03, 0.012, 0.003), [0.3, 1.43, 0.052]);
  }
  { // The hose locker's coil, and a storm lamp left on the same hook.
    const at = bay(14);
    for (let i = 0; i < 7; i += 1) at.put(M.oxide, new THREE.TorusGeometry(0.23 - (i % 3) * 0.02, 0.024, 7, 32), [-0.2 + 0.01 * sin(i * 2), 1.17 - 0.008 * i, 0.05 + 0.026 * i], [0.04 * cos(i), 0.05 * sin(i * 3), i * 2]);
    at.put(M.steel, bevelled(0.09, 0.05, 0.27, 0.01), [-0.2, 1.36, 0.14]); at.put(M.steel, bevelled(0.09, 0.1, 0.02, 0.006), [-0.2, 1.39, 0.27]);
    at.put(M.brass, turned([[0.026, 0], [0.036, 0.02], [0.024, 0.04], [0.016, 0.2], [0.024, 0.21], [0.024, 0.235]], 14), [0.06, 0.95, 0.2], [0.1, 0, 0.4]);
    at.label('tide', 0.45, 1.36, 0.34);
    louvre(at, 0.45, 1.05, 0.36, 0.24, 5);
  }
  for (const [k, side] of [[17, 1], [22, -1]]) { // A junction box: its door swung back to the wall, clear of who walks by, what is in it hanging out.
    const at = bay(k), x = side * 0.12, y = 1.18, [w, h, d] = [0.5, 0.56, 0.13];
    at.put(M.black, new THREE.PlaneGeometry(w, h), [x, y, 0.026]);
    for (const s of [-1, 1]) { at.put(k === 17 ? M.olive : M.oxide, bevelled(0.018, h, d, 0.004), [x + (s * w) / 2, y, d / 2 + 0.01]); at.put(k === 17 ? M.olive : M.oxide, bevelled(w, 0.018, d, 0.004), [x, y + (s * h) / 2, d / 2 + 0.01]); }
    const hinge = x - side * (w / 2), swung = 2.85;
    at.put(k === 17 ? M.olive : M.oxide, bevelled(w - 0.01, h - 0.01, 0.014, 0.004).translate((side * w) / 2, 0, 0), [hinge, y, d + 0.02], [0, -side * swung, 0]);
    for (const dy of [-0.2, 0.2]) at.put(M.steel, new THREE.CylinderGeometry(0.011, 0.011, 0.07, 8), [hinge, y + dy, d + 0.024]);
    for (let r = 0; r < 3; r += 1) { at.put(M.cream, bevelled(w - 0.1, 0.045, 0.03, 0.005), [x, y + 0.17 - r * 0.15, 0.045]); for (let i = 0; i < 8; i += 1) at.put(M.brass, new THREE.CylinderGeometry(0.009, 0.009, 0.012, 7).rotateX(PI / 2), [x - 0.17 + i * 0.049, y + 0.17 - r * 0.15, 0.064]); }
    for (let i = 0; i < 15; i += 1) {
      const [p, q] = [x - 0.17 + (i % 8) * 0.049, x - 0.17 + ((i * 5 + 3) % 8) * 0.049], r = i % 2, y0 = y + 0.17 - r * 0.15, out = 0.1 + 0.09 * jit(i, k + 400);
      at.tube([M.red, M.blue, M.ochre, M.green, M.black][i % 5], [[p, y0, 0.066], [p + 0.01, y0 - 0.02, out], [(p + q) / 2 + 0.03 * sin(i), y0 - 0.1, out + 0.03], [q, y0 - 0.13, out * 0.8], [q, y0 - 0.15, 0.066]], 0.0055, 9, 5);
    }
    for (let i = 0; i < 4; i += 1) at.tube([M.red, M.black, M.ochre, M.blue][i], [[x - 0.12 + i * 0.07, y - 0.14, 0.07], [x - 0.1 + i * 0.06, y - 0.24, 0.17 + 0.02 * i], [x - 0.08 + i * 0.05, y - 0.38, 0.2], [x - 0.02 + i * 0.03, y - 0.47 - 0.04 * (i % 2), 0.17]], 0.0075, 10, 6);
    at.put(M.rope, new THREE.TorusGeometry(0.075, 0.012, 6, 14).scale(1, 0.4, 0.7), [x + 0.0, y - 0.36, 0.2]);
    at.label('tag', x + side * 0.5, 1.4, 0.26);
    at.tube(M.black, [[x, y + h / 2, 0.06], [x, 1.62, 0.07], [x + 0.04, 1.8, 0.06], [x + 0.04, 2.1, 0.08]], 0.026, 12, 8);
  }
  { // A fan behind its guard.
    const at = bay(18);
    at.put(M.black, new THREE.CircleGeometry(0.31, 36), [0, 1.18, 0.0225]);
    for (let i = 0; i < 6; i += 1) at.put(M.brass, bevelled(0.15, 0.22, 0.008, 0.003).translate(0, 0.17, 0).rotateY(0.45), [0, 1.18, 0.055], [0, 0, (i / 6) * TAU + 0.2]);
    at.put(M.oxide, new THREE.SphereGeometry(0.055, 14, 8).scale(1, 1, 0.8), [0, 1.18, 0.07]);
    at.put(M.umber, turned([[0.31, 0], [0.31, 0.06], [0.335, 0.085], [0.37, 0.075], [0.385, 0.02], [0.385, 0]], 40).rotateX(PI / 2), [0, 1.18, 0.012]);
    for (const r of [0.08, 0.155, 0.23]) at.put(M.brass, new THREE.TorusGeometry(r, 0.0055, 5, 32), [0, 1.18, 0.125 - r * 0.1]);
    for (let i = 0; i < 8; i += 1) { const b = (i / 8) * TAU; at.tube(M.brass, [[sin(b) * 0.34, 1.18 + cos(b) * 0.34, 0.08], [sin(b) * 0.2, 1.18 + cos(b) * 0.2, 0.11], [sin(b) * 0.02, 1.18 + cos(b) * 0.02, 0.128]], 0.0065, 6, 5); }
    for (const [x, y] of [[-0.6, 0.95], [-0.6, 1.4], [0.6, 0.95], [0.6, 1.4]]) { at.put(M.steel, new THREE.CylinderGeometry(0.028, 0.028, 0.02, 6).rotateX(PI / 2), [x, y, 0.03]); }
  }
  { // Her maker's plate, polished by one thumb, and speaking tubes beside it.
    const at = bay(20);
    at.label('maker', -0.16, 1.25, 0.86, 0.034);
    at.put(M.brass, bevelled(0.92, 0.35, 0.014, 0.005), [-0.16, 1.25, 0.022]);
    for (const [i, x] of [0.52, 0.66].entries()) {
      at.tube(M.brass, [[x, 0.78, 0.05], [x, 1.1, 0.05], [x, 1.32, 0.06], [x, 1.4, 0.12]], 0.02, 14, 10);
      at.put(M.brass, turned([[0.02, 0], [0.024, 0.02], [0.034, 0.05], [0.058, 0.085], [0.062, 0.09], [0.054, 0.088], [0.02, 0.03]], 20), [x, 1.395, 0.11], [1.1, 0, 0]);
      for (const y of [0.88, 1.2]) at.put(M.black, bevelled(0.06, 0.03, 0.06, 0.005), [x, y, 0.045]);
      if (i) at.put(M.red, turned([[0.012, 0], [0.026, 0.01], [0.024, 0.04], [0, 0.05]], 12), [x, 1.435, 0.2], [1.1, 0, 0]);
    }
  }
  { // Behind the hammock and the crates, only what hangs there.
    for (const k of [2, 5]) { const at = bay(k); at.light(k === 2 ? 0.45 : -0.45, 1.32, 0.22, k === 2); at.light(k === 2 ? -0.35 : 0.3, 1.3, 0.16, false); }
  }

  ///////////////
  // The pipes
  ///////////////
  // Along the two pipes: bolted flanges, lagging bound with wire, taps, a lever, a patch, a drip pan.
  const FLOW = [[0.3, 'flange'], [0.52, 'lag'], [1.05, 'tap'], [1.3, 'flange'], [1.72, 'lever'], [2.02, 'lag'], [3.86, 'flange'], [4.72, 'patch'], [5.0, 'flange'], [5.28, 'lag'], [5.72, 'tap'], [5.95, 'flange'], [6.12, 'lever']];
  for (const [a, kind] of FLOW) {
    const at = bay(0), x0 = (at.a - a) * ROOM, y = 0.45, out = 0.16;
    if (kind === 'flange') for (const s of [-0.017, 0.017]) { at.put(M.umber, new THREE.CylinderGeometry(0.118, 0.118, 0.026, 24).rotateZ(PI / 2), [x0 + s, y, out]); for (let i = 0; i < 8; i += 1) { const b = (i / 8) * TAU; at.put(M.steel, new THREE.CylinderGeometry(0.012, 0.012, 0.024, 6).rotateZ(PI / 2), [x0 + s * 2.1, y + cos(b) * 0.098, out + sin(b) * 0.098]); } }
    if (kind === 'lag') { for (let i = 0; i < 11; i += 1) at.put(i % 4 === 2 ? M.rope : M.cream, turned([[0.082, 0], [0.094 + 0.003 * sin(i * 3), 0.012], [0.095 + 0.004 * cos(i * 5), 0.045], [0.083, 0.058]], 16).rotateZ(PI / 2), [x0 + i * 0.048, y, out], [0.4 * i, 0, 0]); for (const i of [1, 5, 9]) at.put(M.copper, new THREE.TorusGeometry(0.097, 0.004, 5, 20).rotateY(PI / 2), [x0 + i * 0.048 - 0.03, y, out]); }
    if (kind === 'tap') {
      at.put(M.brass, turned([[0.03, 0], [0.034, 0.02], [0.022, 0.03], [0.022, 0.07], [0.034, 0.08], [0.034, 0.11], [0.014, 0.12], [0.014, 0.16]], 14), [x0, y + 0.06, out]); wheelFlat(at, x0, y + 0.235, out);
      at.tube(M.brass, [[x0, y + 0.12, out], [x0, y + 0.11, out + 0.09], [x0, y + 0.03, out + 0.125], [x0, y - 0.03, out + 0.125]], 0.017, 12, 9); at.put(M.brass, new THREE.CylinderGeometry(0.023, 0.021, 0.025, 12), [x0, y - 0.04, out + 0.125]);
      at.put(M.steel, turned([[0, 0.004], [0.075, 0.004], [0.095, 0.1], [0.102, 0.104], [0.099, 0.1], [0.078, 0.008]], 24), [x0, 0, out + 0.115]);
    }
    if (kind === 'lever') { at.put(M.steel, new THREE.SphereGeometry(0.108, 18, 12).scale(1.15, 1, 1), [x0, y, out]); at.put(M.brass, new THREE.CylinderGeometry(0.026, 0.034, 0.06, 12).rotateX(PI / 2), [x0, y, out + 0.115]); at.put(M.steel, bevelled(0.03, 0.24, 0.012, 0.004).translate(0, 0.1, 0), [x0, y, out + 0.15], [0, 0, 0.7]); at.put(M.ochre, turned([[0.014, 0], [0.019, 0.02], [0.019, 0.1], [0, 0.115]], 12), [x0 - sin(0.7) * 0.16, y + cos(0.7) * 0.16, out + 0.15], [0, 0, 0.7]); }
    if (kind === 'patch') { at.put(M.copper, new THREE.CylinderGeometry(0.081, 0.081, 0.2, 22, 1, true, -0.4, 2.6).rotateZ(PI / 2), [x0, y, out]); for (const s of [-0.09, 0.09]) { at.put(M.steel, new THREE.CylinderGeometry(0.085, 0.085, 0.018, 22, 1, true).rotateZ(PI / 2), [x0 + s, y, out]); at.put(M.brass, bevelled(0.022, 0.03, 0.03, 0.004), [x0 + s, y + 0.06, out + 0.066]); } }
  }
  function wheelFlat(at, x, y, z) { at.put(M.red, new THREE.TorusGeometry(0.052, 0.009, 7, 22).rotateX(PI / 2), [x, y, z]); for (const b of [0.3, 1.35, 2.4]) at.put(M.red, bevelled(0.1, 0.007, 0.012, 0.002), [x, y, z], [0, b, 0]); at.put(M.brass, new THREE.SphereGeometry(0.016, 8, 5), [x, y + 0.004, z]); }

  ///////////////
  // The dial in the floor
  ///////////////
  // Brass let into the plates round the rotor's foot, hardly proud of them: two rings with the hours of
  // some longer day marked off between, and a word at each; and the ducts running out from it to the wall,
  // under covers on brass edges that one's boots have polished.
  const FLOOR = { brass: worked('#8E7244', 0.34, 0.75, 1, { bare: '#E8C888', grime: 0.7, chips: 0.02 }), cover: worked('#4A4338', 0.46, 0.5, 0.9, { bare: '#A8967A', grime: 0.65 }), steel: worked('#8A8272', 0.4, 0.6, 0.9, { bare: '#D8D0BC', grime: 0.6, chips: 0.02 }) };
  const flush = (material, geometry, a, r, y = 0, turn = 0) => pile.put(material, geometry, [r * sin(a), UNDER + y, r * cos(a)], [0, a + turn, 0]);
  const band = new THREE.Mesh(new THREE.RingGeometry(3.0, 3.7, 120, 1).rotateX(-PI / 2), FLOOR.cover); band.position.y = UNDER + 0.0045; room.add(band);
  const inlay = (r, wide, n = 120) => pile.put(FLOOR.brass, new THREE.RingGeometry(r - wide / 2, r + wide / 2, n, 1).rotateX(-PI / 2), [0, UNDER + 0.006, 0]);
  for (const [r, w] of [[3.01, 0.05], [3.07, 0.014], [3.63, 0.014], [3.69, 0.05]]) { inlay(r, w); }
  const off = (a) => abs(Math.atan2(sin(a - STAIR), cos(a - STAIR)));
  for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; if (off(a) > 0.2) flush(FLOOR.brass, new THREE.PlaneGeometry(k % 6 ? 0.012 : 0.03, k % 6 ? 0.07 : 0.13).rotateX(-PI / 2), a, 3.62 - (k % 6 ? 0.042 : 0.07), 0.0065); }
  for (let k = 0; k < 12; k += 1) {
    const a = ((k + 0.5) / 12) * TAU;
    if (off(a) < 0.25) continue;
    const word = (r, x, z, n = 22) => { const g = new THREE.RingGeometry(r - 0.009, r + 0.009, n, 1).rotateX(-PI / 2).translate(x, 0, z); flush(FLOOR.brass, g, a, 3.33, 0.0065); };
    word(0.19, 0, 0, 30); word(0.165, 0, 0, 30);
    for (let i = 0; i < 2 + (k % 3); i += 1) { const b = k * 1.9 + i * 2.2, d = 0.05 + 0.06 * jit(k, 420 + i), r = 0.03 + 0.045 * jit(k, 430 + i); word(r, sin(b) * d, cos(b) * d, 16); if ((k + i) % 2) flush(FLOOR.brass, new THREE.CircleGeometry(0.012, 10).rotateX(-PI / 2).translate(sin(b) * (d + r), 0, cos(b) * (d + r)), a, 3.33, 0.0065); }
  }
  for (const a of [0.0, 0.98, 2.05, 3.13, 5.0]) {
    const [r0, r1] = [3.76, 6.42], long = r1 - r0, mid = (r0 + r1) / 2, wide = 0.34;
    flush(FLOOR.cover, new THREE.PlaneGeometry(wide, long).rotateX(-PI / 2), a, mid, 0.004);
    for (const s of [-1, 1]) flush(FLOOR.brass, bevelled(0.022, 0.012, long, 0.004).translate((s * wide) / 2, 0, 0), a, mid, 0.003);
    const n = 5;
    for (let i = 0; i <= n; i += 1) flush(FLOOR.steel, bevelled(wide, 0.01, 0.014, 0.003), a, r0 + (i / n) * long, 0.003);
    if (!plain) for (let i = 0; i < n; i += 1) {
      const z = r0 + ((i + 0.5) / n) * long;
      if (i === 2) { for (let q = 0; q < 6; q += 1) flush(FLOOR.steel, bevelled(wide - 0.08, 0.012, 0.022, 0.004), a, z - 0.18 + q * 0.072, 0.004); continue; }
      for (let q = 0; q < 40; q += 1) { const [u, v] = [(q % 5) - 2, floorOf(q / 5) - 3.5]; flush(FLOOR.steel, new THREE.OctahedronGeometry(0.014, 0).scale(1.5, 0.28, 0.5).rotateY((q + floorOf(q / 5)) % 2 ? PI / 4 : -PI / 4).translate(u * 0.056, 0, v * 0.056), a, z, 0.0045); }
      for (const [x, d] of [[-0.14, -0.23], [0.14, -0.23], [-0.14, 0.23], [0.14, 0.23]]) flush(FLOOR.brass, new THREE.CylinderGeometry(0.012, 0.014, 0.008, 6).translate(x, 0, d), a, z, 0.004);
    }
  }
}
const floorOf = Math.floor;
