// A blue and white china cup, broken in five, lying in its saucer with the cold stain of its last tea.
// First click: motes of gold wake in the stain, lift the pieces, turn them about, build it wrong with its
// handle inside, think, and build it right, gold in every crack. Second: they draw a teapot in the air
// and pour. Third: they look the owner over, find nothing to mend (or tidy whoever is kept waiting), go
// down into the cup and drink it, and then break it again on purpose, so as to have something to do.
import { THREE, mat, metals, lathe, put, group, shade, halo, motes, clockwork, sounds, canvasTex, tiled, hash, mix, ease, bump, back, out, clamp, join, TAU } from './craft.js';

const T = 0.0021;                                   // the thickness of the china
const LIFT = 0.0052;                                // the cup's foot over the floor, in the saucer's well
const N = 130;                                      // the motes
const EDGES = [-1.35, 0.95, 3.05, TAU - 1.35];      // where the wall is cracked from rim to foot

// The wall, outside and in, h from 0 at the foot to 1 at the rim.
const outer = (h) => [0.0185 + 0.0205 * (1 - (1 - h) ** 2.3) + 0.0032 * h ** 5, 0.0035 + 0.0535 * h];
const inner = (h) => { const [r] = outer(h); return [r - T, mix(0.0066, 0.057, h)]; };
const slope = (f, h, way) => { const [a, b] = [f(Math.max(0, h - 0.02)), f(Math.min(1, h + 0.02))]; const [dr, dy] = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(dr, dy); return [way * dy / l, -way * dr / l]; };
// The ragged line the foot broke off along, and those between the pieces of the wall.
const torn = (a) => 0.36 + 0.075 * Math.sin(3 * a + 1) + 0.04 * Math.sin(7 * a + 2) + 0.016 * Math.sin(17 * a);
const split = (k, v) => EDGES[k] + 0.17 * Math.sin(v * 4.6 + (k % 3) * 2.1) + 0.05 * Math.sin(v * 15 + (k % 3) * 1.3);

// A sheet of the wall: spot(i, j) gives [r, y, angle, normal out, normal up, u, v].
function skinOf(cols, rows, spot) {
  const [place, normal, uv, index] = [[], [], [], []];
  for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= cols; i += 1) {
    const [r, y, a, nr, ny, u, v] = spot(i / cols, j);
    place.push(Math.sin(a) * r, y, Math.cos(a) * r);
    normal.push(Math.sin(a) * nr, ny, Math.cos(a) * nr);
    uv.push(u, v);
    if (i < cols && j < rows) { const [p, q] = [j * (cols + 1) + i, (j + 1) * (cols + 1) + i]; index.push(p, p + 1, q, p + 1, q + 1, q); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
// The raw face of a break: from a line on the outside to its fellow on the inside, a little rough.
function breakOf(n, line) {
  const [place, uv, index] = [[], [], []];
  for (let i = 0; i <= n; i += 1) {
    const [a, h] = line(i / n);
    for (let k = 0; k < 3; k += 1) {
      const [[r0, y0], [r1, y1]] = [outer(h), inner(h)];
      const [r, y] = [mix(r0, r1, k / 2), mix(y0, y1, k / 2) + (k === 1 ? 0.0005 * (hash(i * 3.7) - 0.5) : 0)];
      place.push(Math.sin(a) * r, y, Math.cos(a) * r);
      uv.push(i / n, k / 2);
      if (i < n && k < 2) { const p = i * 3 + k; index.push(p, p + 3, p + 1, p + 1, p + 3, p + 4); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const BLUE = '#1E3F8E';
// The willow pattern, with a blue box on the bridge that no other service has.
function scene(pen, x, w, h) {
  pen.save();
  pen.translate(x, 0);
  pen.strokeStyle = pen.fillStyle = BLUE;
  pen.lineCap = 'round';
  const line = (width, points) => { pen.lineWidth = width; pen.beginPath(); points.forEach(([a, b], k) => (k ? pen.lineTo(a, b) : pen.moveTo(a, b))); pen.stroke(); };
  // The willow.
  pen.lineWidth = 7; pen.beginPath(); pen.moveTo(52, h * 0.8); pen.quadraticCurveTo(38, h * 0.55, 64, h * 0.32); pen.stroke();
  for (let k = 0; k < 15; k += 1) {
    const s = (k - 7) / 7;
    const a = 63 + s * 50;
    const from = 0.19 + 0.15 * s * s;
    const long = 0.2 + 0.24 * hash(k * 2.3 + 1);
    pen.lineWidth = 1.5; pen.beginPath(); pen.moveTo(64, h * 0.34); pen.quadraticCurveTo(63 + s * 34, h * (from - 0.04), a, h * (from + 0.05)); pen.quadraticCurveTo(a + 4 * s, h * (from + long * 0.6), a - 2 * s, h * (from + long)); pen.stroke();
    for (let j = 0; j < 9; j += 1) { const u = (j + 1) / 9; pen.beginPath(); pen.ellipse(a + 3 * s * Math.sin(u * 3) + (j % 2 ? 2.6 : -2.6), h * (from + 0.03 + (long - 0.03) * u), 1.3, 4.6, j % 2 ? -0.5 : 0.5, 0, TAU); pen.fill(); }
  }
  // The bridge and the box on it.
  pen.lineWidth = 5; pen.beginPath(); pen.moveTo(95, h * 0.8); pen.quadraticCurveTo(155, h * 0.55, 215, h * 0.8); pen.stroke();
  pen.lineWidth = 2; pen.beginPath(); pen.moveTo(95, h * 0.74); pen.quadraticCurveTo(155, h * 0.49, 215, h * 0.74); pen.stroke();
  for (let k = 0; k < 9; k += 1) { const u = (k + 0.5) / 9; const y = h * (0.8 - 0.5 * u * (1 - u)); line(2, [[95 + 120 * u, y], [95 + 120 * u, y - h * 0.06]]); }
  pen.fillRect(141, h * 0.36, 29, h * 0.3); pen.fillRect(138, h * 0.345, 35, 6); pen.fillRect(144, h * 0.315, 23, 7); pen.fillRect(153, h * 0.285, 5, 8);
  pen.fillStyle = '#E6EDF6'; for (const a of [145, 157]) for (const b of [0.4, 0.49, 0.575]) pen.fillRect(a, h * b, 9, h * 0.06);
  pen.fillStyle = BLUE;
  // The tea house: two roofs turned up at the corners.
  for (const [y, wide] of [[0.5, 40], [0.33, 28]]) { pen.beginPath(); pen.moveTo(272 - wide, h * y); pen.quadraticCurveTo(272 - wide * 0.4, h * (y - 0.02), 272, h * (y - 0.12)); pen.quadraticCurveTo(272 + wide * 0.4, h * (y - 0.02), 272 + wide, h * y); pen.quadraticCurveTo(272, h * (y + 0.05), 272 - wide, h * y); pen.fill(); for (const k of [-0.6, -0.2, 0.2, 0.6]) line(3, [[272 + k * wide, h * (y + 0.01)], [272 + k * wide, h * (y + (y > 0.4 ? 0.29 : 0.1))]]); }
  // Water, ground and the two birds.
  for (let k = 0; k < 15; k += 1) { const a = 80 + 150 * hash(k); const b = h * (0.83 + 0.07 * hash(k * 3)); line(1.5, [[a, b], [a + 14, b]]); }
  pen.beginPath(); pen.ellipse(50, h * 0.84, 46, 8, 0, 0, TAU); pen.ellipse(280, h * 0.84, 54, 8, 0, 0, TAU); pen.fill();
  for (const [a, b] of [[205, 0.24], [226, 0.3]]) { pen.lineWidth = 3; pen.beginPath(); pen.moveTo(a - 11, h * (b - 0.04)); pen.quadraticCurveTo(a - 3, h * (b - 0.04), a, h * b); pen.quadraticCurveTo(a + 4, h * (b - 0.06), a + 12, h * (b - 0.03)); pen.stroke(); }
  pen.restore();
}
function border(pen, y, w, tall, n) {
  pen.fillStyle = BLUE;
  pen.fillRect(0, y, w, tall);
  pen.strokeStyle = '#E9EFF7';
  pen.lineWidth = 2;
  for (let k = 0; k < n; k += 1) { const x = ((k + 0.5) / n) * w; pen.beginPath(); pen.moveTo(x, y + 4); pen.lineTo(x + w / n / 2, y + tall / 2); pen.lineTo(x, y + tall - 4); pen.lineTo(x - w / n / 2, y + tall / 2); pen.closePath(); pen.stroke(); pen.fillStyle = '#E9EFF7'; pen.beginPath(); pen.arc(x, y + tall / 2, tall * 0.13, 0, TAU); pen.fill(); }
}

export default {
  id: 'mendcup',
  area: 'library',
  place: 'on the floor of the hearth side, by the foot of a chair',
  line: 'A broken cup. Someone is on to it',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, 0.068, 0.068, 0.8);
    // The glaze: the upper half of the picture goes round the outside, the lower half round the inside.
    const paint = tiled(canvasTex(1024, 512, (pen, w) => {
      pen.fillStyle = '#EFF2F4';
      pen.fillRect(0, 0, w, 512);
      for (let k = 0; k < 3; k += 1) scene(pen, k * (w / 3) + 8, w / 3, 256);
      border(pen, 5, w, 28, 40);
      pen.fillStyle = BLUE; pen.fillRect(0, 38, w, 3); pen.fillRect(0, 236, w, 7);
      border(pen, 263, w, 24, 40);
      pen.fillStyle = BLUE; pen.fillRect(0, 292, w, 3);
      // The cold tea: a tide line at each hour it stood, and brown below.
      const tea = pen.createLinearGradient(0, 410, 0, 512);
      tea.addColorStop(0, 'rgba(120,66,22,0)'); tea.addColorStop(0.12, 'rgba(120,66,22,0.55)'); tea.addColorStop(0.2, 'rgba(150,92,40,0.22)'); tea.addColorStop(0.75, 'rgba(120,66,22,0.5)'); tea.addColorStop(1, 'rgba(84,42,12,0.9)');
      pen.fillStyle = tea; pen.fillRect(0, 410, w, 102);
    }));
    const glaze = mat('#D9DCE0', { map: paint, rough: 0.13, shine: 0.6 });
    const plain = mat('#CDD2D7', { rough: 0.13, shine: 0.6 });
    const raw = mat('#B39A78', { rough: 0.95, side: THREE.DoubleSide, shine: 0.6 });
    // The saucer.
    // A quarter of its border, laid round four times: a diamond band at the lip, a vine in flower within.
    const dish = tiled(canvasTex(512, 512, (pen, w) => {
      pen.fillStyle = '#EFF2F4'; pen.fillRect(0, 0, w, w);
      border(pen, 6, w, 76, 9);
      pen.fillStyle = pen.strokeStyle = BLUE;
      pen.fillRect(0, 92, w, 6); pen.fillRect(0, 384, w, 6); pen.fillRect(0, 398, w, 3);
      pen.lineWidth = 4;
      pen.beginPath();
      for (let x = 0; x <= w; x += 8) pen.lineTo(x, 235 + 44 * Math.sin((x / w) * TAU * 2));
      pen.stroke();
      for (let k = 0; k < 4; k += 1) {
        const x = (k + 0.5) * (w / 4);
        const way = k % 2 ? 1 : -1;
        for (let j = 0; j < 6; j += 1) { const a = (j / 6) * TAU; pen.beginPath(); pen.ellipse(x + Math.cos(a) * 17, 235 - way * 38 + Math.sin(a) * 27, 11, 17, a + Math.PI / 2, 0, TAU); pen.fill(); }
        pen.fillStyle = '#EFF2F4'; pen.beginPath(); pen.ellipse(x, 235 - way * 38, 7, 11, 0, 0, TAU); pen.fill(); pen.fillStyle = BLUE;
        for (const [dx, dy, turn] of [[-50, 26, 0.6], [-28, 52, 0.1], [28, 52, -0.1], [50, 26, -0.6]]) { const [px, py] = [x + dx, 235 + way * dy]; pen.save(); pen.translate(px, py); pen.rotate(turn * way); pen.beginPath(); pen.moveTo(0, -28); pen.quadraticCurveTo(13, 0, 0, 28); pen.quadraticCurveTo(-13, 0, 0, -28); pen.fill(); pen.restore(); }
      }
    }));
    const top = (r) => (r > 0.0735 ? 0 : r < 0.0235 ? 0.0052 : 0.0062 + 0.0105 * clamp((r - 0.0235) / 0.05) ** 1.25);
    const saucer = group(g);
    const rings = 8;
    const slopeUp = (r) => { const d = (top(r + 0.0005) - top(r - 0.0005)) / 0.001; const l = Math.hypot(1, d); return [-d / l, 1 / l]; };
    put(saucer, skinOf(56, rings, (u, j) => { const r = mix(0.0728, 0.0242, j / rings); const [nr, ny] = slopeUp(clamp(r, 0.025, 0.0725)); return [r, j === rings ? 0.005 : top(r), u * TAU, nr, ny, u * 4, 1 - j / rings]; }), mat('#D6D9DD', { map: dish, rough: 0.24, shine: 0.42 }));
    put(saucer, lathe([[0.0256, 0.0061], [0.0238, 0.0057], [0.0215, 0.0051], [0, 0.0051]].reverse(), 56, 2), plain).material.side = THREE.DoubleSide;
    put(saucer, lathe([[0.022, 0.003], [0.022, 0, 1], [0.0245, 0, 1], [0.0255, 0.003], [0.05, 0.0085], [0.0725, 0.0148], [0.0738, 0.0162], [0.0728, 0.0167]], 56, 2), plain);

    shade(group(g, [0, 0.0043, 0]), 0.0215, 0.0215, 0.55).renderOrder = 0;

    // The five pieces, each about its own middle, so that it turns as a thing does in the hand.
    const cup = group(g, [0, LIFT, 0]);
    const pieces = [];
    const add = (list) => {
      const box = new THREE.Box3();
      for (const [geo] of list) { geo.computeBoundingBox(); box.union(geo.boundingBox); }
      const c = box.getCenter(new THREE.Vector3());
      const node = group(cup, c.toArray());
      for (const [geo, m] of list) put(node, geo.translate(-c.x, -c.y, -c.z), m);
      pieces.push({ node, geos: list.map(([geo]) => geo), home: { p: c, q: new THREE.Quaternion() } });
    };
    // The foot, with its ring.
    add([
      [join([
        skinOf(56, 5, (u, j) => { const a = u * TAU; const h = torn(a) * (j / 5); const [r, y] = outer(h); return [r, y, a, ...slope(outer, h, 1), u, 0.5 + h * 0.5]; }),
        skinOf(56, 7, (u, j) => { const a = u * TAU; if (j > 5) return [0.0164 * (7 - j) / 2, 0.0064, a, 0, 1, u, 0.004]; const h = torn(a) * (1 - j / 5); const [r, y] = inner(h); return [r, y, a, ...slope(inner, h, -1), u, Math.max(0.006, h * 0.5)]; }),
      ]), glaze],
      [lathe([[0, 0.003], [0.0135, 0.003], [0.0145, 0.0002], [0.0155, -0.0001], [0.0168, 0.0004], [0.0176, 0.0028], [0.0186, 0.0037]], 48, 2), plain],
      [breakOf(64, (u) => [u * TAU, torn(u * TAU)]), raw],
    ]);
    // Three pieces of the wall, rounded over at the rim.
    for (let k = 0; k < 3; k += 1) {
      const cols = [18, 16, 16][k];
      const across = (u, v) => mix(split(k, v), split(k + 1, v), u);
      add([
        [skinOf(cols, 18, (u, j) => {
          if (j > 7 && j < 11) { const w = ((j - 7) / 4) * Math.PI; const [r0, y0] = outer(1); return [r0 - T / 2 + Math.cos(w) * T / 2, y0 + Math.sin(w) * T * 0.5, across(u, 1), Math.cos(w), Math.sin(w), across(u, 1) / TAU, j < 10 ? 0.996 : 0.496]; }
          const v = j <= 7 ? j / 7 : (18 - j) / 7;
          const a = across(u, v);
          const h = mix(torn(a), 1, v);
          const face = j <= 7 ? outer : inner;
          return [...face(h), a, ...slope(face, h, j <= 7 ? 1 : -1), a / TAU, (j <= 7 ? 0.5 : 0) + h * 0.496];
        }), glaze],
        [join([
          breakOf(18, (v) => { const a = split(k, v); return [a, mix(torn(a), 1, v)]; }),
          breakOf(18, (v) => { const a = split(k + 1, v); return [a, mix(torn(a), 1, v)]; }),
          breakOf(26, (u) => { const a = across(u, 0); return [a, torn(a)]; }),
        ]), raw],
      ]);
    }
    // The handle, with its thumb rest and its two broken ends.
    const bend = new THREE.CatmullRomCurve3([[0.0408, 0.0465, 0], [0.049, 0.051, 0], [0.0595, 0.0465, 0], [0.0605, 0.034, 0], [0.0475, 0.0225, 0], [0.0305, 0.0205, 0]].map((p) => new THREE.Vector3(...p)));
    const ear = new THREE.TubeGeometry(bend, 28, 0.0025, 12);
    const ends = [0, 1].map((u) => { const p = bend.getPoint(u); const way = bend.getTangent(u).multiplyScalar(u ? 1 : -1); return new THREE.SphereGeometry(0.00265, 12, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.25, 1).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way)).translate(p.x, p.y, p.z); });
    const blue = mat(BLUE, { rough: 0.2 });
    // A blue stroke of the brush down its back.
    const stroke = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, k) => { const u = 0.12 + 0.76 * (k / 12); const p = bend.getPoint(u); const w = bend.getTangent(u); return new THREE.Vector3(p.x + w.y * -0.00205, p.y + w.x * 0.00205, 0); }));
    add([[new THREE.TubeGeometry(stroke, 24, 0.0008, 6), blue], [ear.scale(1, 1, 1.35), plain], [join(ends).scale(1, 1, 1.35), raw], [new THREE.SphereGeometry(0.0024, 14, 10).scale(1.5, 0.8, 1.2).translate(0.0555, 0.0522, 0), blue]]);

    // How each lies when it is broken: turned, then let down until it touches the saucer or the floor.
    const lay = (piece, x, z, q) => {
      let y = -1;
      const v = new THREE.Vector3();
      for (const geo of piece.geos) { const at = geo.attributes.position; for (let i = 0; i < at.count; i += 2) { v.fromBufferAttribute(at, i).applyQuaternion(q); y = Math.max(y, top(Math.hypot(v.x + x, v.z + z)) + 0.0003 - v.y); } }
      piece.rest = { p: new THREE.Vector3(x, y - LIFT, z), q };
    };
    // Up is the way the piece's outside faces, away is where its rim points.
    const facing = (mid, up, away) => {
      const n = new THREE.Vector3(Math.sin(mid), 0, Math.cos(mid));
      const from = new THREE.Matrix4().makeBasis(n, new THREE.Vector3(0, 1, 0), new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)));
      const [a, b] = [up.clone().normalize(), away.clone().addScaledVector(up, -away.dot(up) / up.lengthSq()).normalize()];
      const to = new THREE.Matrix4().makeBasis(a, b, new THREE.Vector3().crossVectors(a, b));
      return new THREE.Quaternion().setFromRotationMatrix(to.multiply(from.transpose()));
    };
    pieces[0].rest = { p: pieces[0].home.p.clone(), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, 0)) };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    [[-0.95, 0.054, 1, -0.2], [0.95, 0.055, 1, 0.25], [3.3, 0.053, -1, 0.1]].forEach(([a, r, up, turn], k) => {
      const mid = (EDGES[k] + EDGES[k + 1]) / 2;
      lay(pieces[k + 1], Math.sin(a) * r, Math.cos(a) * r, facing(mid, V(Math.sin(a) * -0.18 * up, up, Math.cos(a) * -0.18 * up), V(Math.sin(a + turn), 0, Math.cos(a + turn))));
    });
    lay(pieces[4], 0.004, 0.062, new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.16, 0, 0.35)));
    // Built wrong: a wall upside down, two changed about, the handle standing inside.
    const spun = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    pieces.forEach((p, k) => {
      const h = p.home.p;
      p.wrong = [{ p: h.clone(), q: spun(0, 0, 0) }, { p: V(h.x, h.y + 0.002, h.z + 0.002), q: facing((EDGES[0] + EDGES[1]) / 2, V(Math.sin(-0.2), 0.08, Math.cos(-0.2)), V(0, -1, 0)) }, { p: V(h.x * 1.12, h.y + 0.004, h.z * 1.12), q: spun(0.1, 0.25, -0.35) }, { p: V(h.x * 1.1, h.y + 0.003, h.z * 1.1), q: spun(-0.22, -0.2, 0.12) }, { p: V(0, 0.056, 0), q: spun(0, 0.5, 1.75) }][k];
      const a = [0, -0.7, 0.9, 3.2, 1.7][k];
      p.air = { p: k ? V(Math.sin(a) * 0.062, 0.066 + 0.012 * hash(k * 3), Math.cos(a) * 0.05) : V(0, 0.022, 0), q: spun(0.5 * (hash(k) - 0.5), 0.6 * (hash(k * 5) - 0.5), 0.6 * (hash(k * 7) - 0.5)) };
    });
    const pose = (p, a, b, u, up = 0) => { p.node.position.lerpVectors(a.p, b.p, u); p.node.position.y += up * bump(u); p.node.quaternion.slerpQuaternions(a.q, b.q, clamp(u)); };
    pieces.forEach((p) => pose(p, p.rest, p.rest, 0));

    // The gold in the cracks.
    const vein = (n, line, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + (closed ? 0 : 1) }, (_, i) => { const [a, h, face] = line(i / n); const [r, y] = face(h); return V(Math.sin(a) * r, y, Math.cos(a) * r); }), closed), Math.round(n * 1.5), 0.00042, 4, closed);
    const veins = [vein(40, (u) => [u * TAU, torn(u * TAU), outer], true), vein(30, (u) => [u * TAU, torn(u * TAU), inner], true)];
    for (let k = 0; k < 3; k += 1) for (const face of [outer, inner]) veins.push(vein(12, (v) => { const a = split(k, v); return [a, mix(torn(a), 1, v), face]; }));
    const gold = mat('#F0B848', { rough: 0.2, metal: 0.9, glow: '#FFB030', power: 0, opacity: 1 });
    const seams = put(cup, join(veins), gold);
    seams.visible = false;

    // The tea, the stream it comes in, and its steam.
    const brew = canvasTex(128, 128, (pen, w) => { const c = pen.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, ink] of [[0, '#7A3008'], [0.7, '#8E3E0C'], [0.9, '#B8601C'], [0.97, '#E09A4A'], [1, '#F0C080']]) c.addColorStop(s, ink); pen.fillStyle = c; pen.fillRect(0, 0, w, w); });
    const tea = put(cup, new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: brew, rough: 0.16, shine: 0.22, glow: '#5A2204', power: 0.3 }));
    tea.scale.setScalar(0.015);
    tea.visible = false;
    const fall = new THREE.CylinderGeometry(0.0015, 0.0007, 1, 12, 14, true).translate(0, 0.5, 0);
    const drops = fall.attributes.position;
    for (let i = 0; i < drops.count; i += 1) drops.setX(i, drops.getX(i) - 0.007 * Math.sqrt(Math.max(0, 1 - drops.getY(i))));
    const stream = put(cup, fall, mat('#C06A1E', { rough: 0.08, glow: '#8A3E08', power: 0.7 }));
    stream.scale.y = 0.01;
    stream.visible = false;
    const steam = motes(cup, 16, '#C9D4DC');
    const dust = motes(cup, N, '#FFC24E');
    const warm = halo(cup, '#FFB040', 0.075, [0, 0.036, 0], 0);

    // What the motes can draw: a question, a teapot, a tick.
    const along = (curve, u) => { const p = curve.getPoint(u); return [p.x, p.y]; };
    const flat = (points) => new THREE.CatmullRomCurve3(points.map(([x, y]) => V(x, y, 0)));
    const ask = flat([[-0.011, 0.012], [-0.008, 0.021], [0.002, 0.0245], [0.011, 0.018], [0.009, 0.009], [0.001, 0.002], [0, -0.006]]);
    const drawn = {
      ask: (k) => (k % 9 === 0 ? [0.0014 * Math.cos(k), -0.0135 + 0.0014 * Math.sin(k), 0] : [...along(ask, hash(k * 1.7)), 0]),
      tick: (k) => { const u = hash(k * 1.7); return u < 0.3 ? [mix(-0.015, -0.005, u / 0.3), mix(0.004, -0.008, u / 0.3), 0] : [mix(-0.005, 0.018, (u - 0.3) / 0.7), mix(-0.008, 0.02, (u - 0.3) / 0.7), 0]; },
      eyes: (k) => { const a = hash(k * 1.7) * TAU; const s = k % 2 ? 1 : -1; return k % 5 < 2 ? [s * 0.012 + 0.002 * Math.cos(a), 0.0015 * Math.sin(a), 0.002] : [s * 0.012 + 0.0078 * Math.cos(a), 0.0088 * Math.sin(a), 0]; },
      pot: (k) => {
        const u = hash(k * 1.7);
        if (k < 74) { const y = 1 - 2 * ((k + 0.5) / 74); const a = k * 2.39996; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r * 0.022, y * 0.018, Math.sin(a) * r * 0.022]; }
        if (k < 94) return [mix(-0.019, -0.04, u), -0.006 + 0.022 * ease(u), 0.0022 * Math.cos(k * 2)];
        if (k < 114) { const a = mix(-1.25, 1.25, u); return [0.021 + 0.015 * Math.cos(a), 0.013 * Math.sin(a), 0]; }
        const a = hash(k * 3) * TAU;
        return k < 124 ? [0.009 * Math.cos(a), 0.0175, 0.009 * Math.sin(a)] : [0.0022 * Math.cos(a), 0.022 + 0.0022 * Math.sin(k), 0];
      },
    };
    const swarm = Array.from({ length: N }, (_, k) => ({ x: 0.012 * (hash(k) - 0.5), y: 0.008, z: 0.012 * (hash(k * 3) - 0.5), vx: 0, vy: 0, vz: 0, k: 0 }));
    const state = { step: 0, mode: 'sleep', since: 0, level: 0, steam: 0, seam: 0, tip: 0, tidy: false, heat: 0 };
    const mode = (name) => { state.mode = name; };
    const china = (at, f = 2100, level = 0.05) => { sounds.struck(f, { at, of: 'glass', len: 0.35, level }); sounds.click(at, level * 0.7, 3800); };
    const chime = (at, n, level = 0.02) => sounds.struck(1318 * 2 ** (n / 12), { at, of: 'comb', len: 0.7, level });

    const mend = () => {
      mode('gather');
      [0, 7, 4, 11].forEach((n, k) => chime(0.1 + k * 0.17, n));
      sounds.air(2400, { at: 0.1, to: 5200, len: 1.3, level: 0.018, attack: 0.5 });
      play.at(1.0, () => mode('work'));
      pieces.forEach((p, k) => {
        const late = 1.0 + k * 0.16;
        play.go(1.1, (u) => pose(p, p.rest, p.air, back(u)), late);
        china(late, 1700 + k * 260, 0.022);
        // Turned this way and that.
        play.go(1.9, (u) => { if (u === 0 || !k) return; p.node.quaternion.copy(p.air.q).multiply(spun(Math.sin(u * TAU) * 0.9, ease(u) * TAU * (k % 2 ? 1 : -1), 0)); p.node.position.y = p.air.p.y + 0.006 * Math.sin(u * TAU * 1.5 + k) * bump(u); }, 2.75);
        const into = 4.75 + k * 0.2;
        play.go(0.5, (u) => pose(p, p.air, p.wrong, back(u), 0.02), into);
        china(into + 0.36, 1500 + k * 170, 0.045);
        play.go(0.65, (u) => pose(p, p.wrong, p.air, out(u), 0.01), 8.05 + (4 - k) * 0.05);
        const last = 8.95 + k * 0.32;
        play.go(0.55, (u) => { pose(p, p.air, p.home, ease(u), 0.012); }, last);
        china(last + 0.5, 1760 * 2 ** ([0, 4, 7, 11, 12][k] / 12), 0.05);
      });
      // Stood back from, and thought about.
      play.at(6.2, () => mode('ask'));
      sounds.tone(520, { at: 6.45, to: 500, len: 0.22, level: 0.035, wave: 'triangle' });
      sounds.tone(560, { at: 6.75, to: 860, len: 0.34, level: 0.035, wave: 'triangle' });
      play.go(1.3, (u) => { cup.rotation.z = Math.sin(u * TAU * 2) * 0.05 * bump(u); }, 6.5);
      sounds.air(900, { at: 8.0, to: 2600, len: 0.3, level: 0.03 });
      play.at(8.0, () => mode('work'));
      play.at(10.85, () => { seams.visible = true; state.seam = 1; mode('ring'); });
      [0, 4, 7, 12, 16].forEach((n, k) => chime(10.85 + k * 0.08, n, 0.035));
      play.go(1.6, () => {}, 10.9);
      play.at(12.5, () => mode('sleep'));
    };
    const pour = () => {
      mode('pot');
      [7, 11, 14].forEach((n, k) => chime(0.1 + k * 0.2, n));
      play.go(0.8, (u) => { state.tip = 0.62 * ease(u); }, 1.5);
      play.go(2.8, (u) => {
        state.level = ease(u);
        stream.visible = u > 0 && u < 1;
      }, 2.1);
      for (let k = 0; k < 12; k += 1) sounds.tone(300 + k * 42, { at: 2.15 + k * 0.22 + 0.06 * hash(k), to: 420 + k * 60, len: 0.13, level: 0.026 });
      sounds.air(1500, { at: 2.1, to: 2600, len: 2.8, level: 0.022, attack: 0.2 });
      play.go(0.7, (u) => { state.tip = 0.62 * (1 - back(u)); }, 4.85);
      china(5.3, 2350, 0.03);
      play.at(4.4, () => { state.steam = 1; });
      play.at(6.0, () => mode('sleep'));
      play.go(0.5, () => {}, 6.0);
    };
    const inspect = (ctx) => {
      state.tidy = Boolean(ctx?.waiting);
      mode('eyes');
      [12, 7].forEach((n, k) => chime(0.1 + k * 0.25, n));
      // Up and down the owner, then a tick; or round whoever is kept waiting, to straighten the collar.
      play.at(2.3, () => mode(state.tidy ? 'tidy' : 'tick'));
      if (state.tidy) sounds.ratchet(9, 0.12, { at: 2.4, level: 0.02, f: 5200 });
      else { chime(2.4, 4, 0.04); chime(2.55, 12, 0.04); }
      play.at(4.0, () => mode('bathe'));
      // Drunk by nobody, in three goes.
      for (let k = 0; k < 3; k += 1) {
        const at = 5.0 + k * 0.85;
        play.go(0.6, (u) => { state.level = 1 - (k + ease(u)) / 3; cup.rotation.z = -0.1 * bump(u); cup.position.y = LIFT + 0.006 * bump(u); }, at);
        sounds.air(700, { at, to: 2300, len: 0.42, level: 0.035, q: 4, attack: 0.15 });
        china(at + 0.58, 2000, 0.025);
      }
      play.at(5.2, () => { state.steam = 0; });
      sounds.tone(420, { at: 7.7, to: 250, len: 0.5, level: 0.03, wave: 'triangle', attack: 0.1 });
      // A pause, a nudge, and work for the morning.
      play.at(7.9, () => mode('ring'));
      play.go(0.9, (u) => { cup.rotation.z = Math.sin(u * TAU * 2.5) * 0.09 * u; if (u === 1) { cup.rotation.z = 0; seams.visible = false; state.seam = 0; } }, 8.4);
      pieces.forEach((p, k) => play.go(0.5 + 0.06 * k, (u) => pose(p, p.home, p.rest, u < 0.75 ? (u / 0.75) ** 1.4 : 1 + 0.03 * bump((u - 0.75) * 4), 0.022), 9.3));
      for (let k = 0; k < 7; k += 1) china(9.65 + 0.075 * k + 0.05 * hash(k), 1300 + 1500 * hash(k * 3), 0.055 - k * 0.005);
      sounds.air(3200, { at: 9.66, to: 1500, len: 0.18, level: 0.05 });
      play.at(10.4, () => { mode('sleep'); chime(0.1, 12); chime(0.25, 7); });
    };

    const look = V(0, 0, 1);
    return {
      group: g,
      line: () => ['A broken cup. Someone is on to it', 'Good as new. Better, with the gold', 'Hot, and not for you. Hold still'][state.step],
      click(part, ctx) {
        if (play.busy) return;
        [mend, pour, inspect][state.step](ctx);
        state.step = (state.step + 1) % 3;
      },
      frame(t, dt, ctx) {
        const d = Math.min(dt, 0.05);
        play.tick(t);
        const soft = (rate) => 1 - Math.exp(-d * rate);
        if (ctx?.eye) look.set(ctx.eye.x, 0, ctx.eye.z).normalize();
        // Gold bright as it closes, then a hairline that breathes.
        state.heat += ((state.mode === 'ring' ? 1 : 0) - state.heat) * soft(state.mode === 'ring' ? 9 : 1.1);
        gold.emissiveIntensity = 0.12 + 0.05 * Math.sin(t * 1.3) + 2.2 * state.heat * state.seam;
        warm.material.opacity += ((state.mode === 'sleep' ? 0.05 : 0.2) + 0.3 * state.heat * state.seam - warm.material.opacity) * soft(4);
        const deep = mix(0.03, 0.84, state.level);
        const [r, y] = inner(deep);
        tea.visible = state.level > 0.004;
        tea.position.y = y;
        tea.scale.set(r * 0.998, 1, r * 0.998);
        // The motes: each on its own soft spring to its place in what they are doing.
        const awake = state.mode !== 'sleep';
        const [right, front] = [V(look.z, 0, -look.x), look];
        const tall = 0.108;
        let lip = null;
        for (let k = 0; k < N; k += 1) {
          const m = swarm[k];
          const [h1, h2, h3] = [hash(k * 1.1), hash(k * 2.3), hash(k * 4.9)];
          let [x, yy, z] = [0, 0, 0];
          let bright = 0.9;
          const turn = t * (0.8 + h1) + k;
          if (state.mode === 'sleep') { const a = h1 * TAU + t * 0.1; [x, yy, z] = [Math.sin(a) * 0.013 * h2, 0.0085 + 0.001 * h3 + (state.level > 0.01 ? y - 0.006 : 0), Math.cos(a) * 0.013 * h2]; bright = 0.95 * Math.max(0, Math.sin(t * (0.5 + h2) + k * 2.1)) ** 14; } else if (state.mode === 'gather') { [x, yy, z] = [Math.sin(turn * 2) * 0.02 * h2, 0.05 + 0.03 * h3, Math.cos(turn * 2) * 0.02 * h2]; } else if (state.mode === 'work') { const p = pieces[k % 5].node.position; [x, yy, z] = [p.x + Math.sin(turn * 2.2) * 0.02, p.y + Math.sin(turn * 1.7) * 0.014, p.z + Math.cos(turn * 2.2) * 0.02]; } else if (state.mode === 'ring') { const a = turn * 1.3; [x, yy, z] = [Math.sin(a) * 0.05, 0.008 + 0.055 * h2, Math.cos(a) * 0.05]; } else if (state.mode === 'bathe') { const a = turn * 1.2; [x, yy, z] = [Math.sin(a) * r * 0.75 * h2, y + 0.001 + 0.003 * h3, Math.cos(a) * r * 0.75 * h2]; } else if (state.mode === 'tidy' && ctx?.eye) { const a = turn * 2.4; const near = 0.72; [x, yy, z] = [ctx.eye.x * near + Math.sin(a) * 0.045, ctx.eye.y * near - 0.02 + 0.03 * (h2 - 0.5), ctx.eye.z * near + Math.cos(a) * 0.045]; } else {
            const [a, b, c] = (drawn[state.mode] ?? drawn.tick)(k);
            if (state.mode === 'pot') { const [co, si] = [Math.cos(state.tip), Math.sin(state.tip)]; const s = 0.045 + a * co - b * si; [x, yy, z] = [right.x * s + front.x * c, 0.112 + a * si + b * co, right.z * s + front.z * c]; } else { const nod = state.mode === 'eyes' ? 0.008 * Math.sin(t * 2.6) : 0; [x, yy, z] = [right.x * a + front.x * (c + 0.01), tall + b + nod, right.z * a + front.z * (c + 0.01)]; if (state.mode === 'eyes' && k % 5 < 2) yy += 0.0035 * Math.sin(t * 2.6); }
          }
          const [pull, drag] = awake ? [70, 13] : [22, 8];
          m.vx += ((x - m.x) * pull - m.vx * drag) * d; m.vy += ((yy - m.y) * pull - m.vy * drag) * d; m.vz += ((z - m.z) * pull - m.vz * drag) * d;
          m.x += m.vx * d; m.y += m.vy * d; m.z += m.vz * d;
          m.k += (bright * (awake ? 0.8 + 0.2 * Math.sin(t * 7 + k) : 1) - m.k) * soft(5);
          dust.set(k, m.x, m.y, m.z, (awake ? 0.0034 : 0.0026) * (0.7 + 0.6 * h3), m.k);
        }
        dust.done();
        // The stream, from the spout to the tea.
        if (stream.visible) { const [co, si] = [Math.cos(state.tip), Math.sin(state.tip)]; lip = [0.045 - 0.04 * co - 0.016 * si, 0.112 - 0.04 * si + 0.016 * co]; stream.position.set(right.x * lip[0], y, right.z * lip[0]); stream.rotation.y = Math.atan2(look.x, look.z); stream.scale.set(1 + 0.12 * Math.sin(t * 23), Math.max(0.001, lip[1] - y), 1); }
        for (let k = 0; k < 16; k += 1) {
          const u = (t * 0.22 + k / 16) % 1;
          steam.set(k, Math.sin(u * 5 + k + t * 0.4) * 0.011 * (0.4 + u), y + 0.004 + u * 0.075, Math.cos(u * 4 + k * 2) * 0.009, 0.018 + 0.026 * u, 0.1 * bump(u) * state.level * state.steam);
        }
        steam.done();
      },
    };
  },
};
