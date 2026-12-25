// A travelling chess board on a lacquered box, in the middle of a game against somebody who is not there.
// The position is a real one, an old coffee-house trap. The owner has the bone men and moves for the
// first three clicks; the red men answer by themselves, scraping, with a cold light under the piece.
//   1  bone knight takes the king's pawn; the red queen comes out
//   2  bone knight takes again; the red queen takes in the corner
//   3  bone rook steps across; the red queen takes and gives check
//   4  two pawns meet, turn, and cross the board side by side; the rest go after them, the kings are
//      left with nobody and the cold light goes out with a sigh
//   5  the kings bow to each other and all the men walk home, bowing
// Then it goes round: the next click plays the opening again at speed, and the first exchange.
import { THREE, canvasTex, clamp, mix, ease, bump, out, hash, TAU, mat, metals, stuffs, sounds, clockwork, spring, put, group, shade, halo, join, crew, block, LOW, cut, shape, lathe, roundRect, cloud } from './craft.js';

const S = 0.0285;                                  // a square
const BOX = 0.066;                                 // how high the lacquered box stands
const TOP = BOX + 0.0142;                          // where the men stand
const place = (sq) => [(sq.charCodeAt(0) - 97 - 3.5) * S, (3.5 - (+sq[1] - 1)) * S];

///////////////
// The men
///////////////

// Darkened in its hollows and lighter on its shoulders, as handled wood goes.
function aged(g, tone = null) {
  const at = g.attributes.position;
  const c = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k += 1) {
    const r = Math.hypot(at.getX(k), at.getZ(k));
    const v = tone ?? 0.4 + 0.6 * clamp((r - 0.0015) / 0.0045) - 0.2 * clamp(1 - at.getY(k) / 0.0012);
    c.set([v, v, v], k * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function whole(list) {
  const g = join(list.map(([piece]) => piece));
  const c = new Float32Array(list.flatMap(([piece, tone]) => [...aged(piece, tone).attributes.color.array]));
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const spun = (rows, sides) => new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000)), sides);
const foot = (r) => [[r - 0.3, 0], [r, 0.8], [r - 0.2, 2.6], [r - 1.6, 3.7], [r - 1.4, 4.9], [r - 3.1, 7]];
// One smooth skin where faces meet gently, a crisp edge where they do not.
function softened(g) {
  const [at, normal] = [g.attributes.position, g.attributes.normal];
  const met = new Map();
  const key = (k) => [at.getX(k), at.getY(k), at.getZ(k)].map((v) => Math.round(v * 2e5)).join();
  for (let k = 0; k < at.count; k += 1) { const id = key(k); if (!met.has(id)) met.set(id, []); met.get(id).push(new THREE.Vector3().fromBufferAttribute(normal, k)); }
  for (let k = 0; k < at.count; k += 1) {
    const own = new THREE.Vector3().fromBufferAttribute(normal, k);
    const sum = new THREE.Vector3();
    for (const n of met.get(key(k))) if (n.dot(own) > 0.35) sum.add(n);
    sum.normalize();
    normal.setXYZ(k, sum.x, sum.y, sum.z);
  }
  return g;
}
function men() {
  const pawn = whole([[spun([[7.6, 0], [7.8, 1.6], [6, 4], [3.7, 8], [2.6, 14.6], [4.9, 16.1], [2.7, 17.4], [4.5, 20.8], [3.4, 24.6], [0, 26]], 14)]]);
  const merlon = (a) => { const s = new THREE.Shape(); s.absarc(0, 0, 0.0063, a, a + 0.86, false); s.absarc(0, 0, 0.0041, a + 0.86, a, true); return cut(s, 0.0031, 0, 2).rotateX(-Math.PI / 2).translate(0, 0.0268, 0); };
  const rook = whole([
    [spun([...foot(9), [4.7, 12], [4.5, 20.6], [6.3, 22.6], [6.3, 27.2], [4.1, 27.2], [0, 25.2]], 20)],
    ...[0, 1, 2, 3, 4].map((k) => [merlon((k / 5) * TAU), 0.98]),
  ]);
  const bishop = whole([
    [spun([...foot(8.8), [3.7, 13], [2.8, 22], [5.4, 23.4], [2.9, 24.8], [4.9, 29], [4.6, 32.4], [2.6, 36], [1.1, 37.4], [1.9, 39], [0, 40.7]], 15)],
    [new THREE.CylinderGeometry(0.00468, 0.00468, 0.0008, 8, 1, false, -1.1, 2.2).rotateX(0.75).translate(0, 0.0318, 0.0006), 0.08],
  ]);
  // The knight: a neck and head cut from the side, thick at the chest and fine at the muzzle.
  const line = [[5.2, 6], [6.6, 10], [5.8, 14.5], [3.3, 18.6], [4.6, 20.4], [7.4, 19], [9.4, 18], [11.2, 18.8], [11.7, 21.4], [9.8, 24.6], [7.4, 28], [5.6, 31], [5.2, 34.8], [3.2, 32.8], [0.2, 32.4], [-3.4, 30.2], [-6, 26], [-7.2, 20], [-6.9, 13], [-5.8, 6]];
  const curve = new THREE.CatmullRomCurve3(line.map(([x, y]) => new THREE.Vector3(x / 1000, y / 1000, 0)), true, 'centripetal');
  const head = cut(shape(curve.getPoints(29).slice(0, -1).map((p) => [p.x, p.y])), 0.0088, 0.0021, 1).translate(0, 0, -0.0044);
  const at = head.attributes.position;
  for (let k = 0; k < at.count; k += 1) {
    const [x, y] = [at.getX(k) * 1000, at.getY(k) * 1000];
    const slim = mix(1, 0.52, ease(clamp((x - 3) / 8))) * mix(1.08, 0.74, ease(clamp((y - 12) / 20)));
    at.setZ(k, at.getZ(k) * slim * (1 + 0.16 * Math.exp(-(((x - 4) ** 2 + (y - 23) ** 2) / 9))));
  }
  head.computeVertexNormals();
  softened(head);
  const knight = whole([
    [spun([...foot(9), [0, 7.4]], 15)], [head, 0.94],
    ...[-1, 1].flatMap((s) => [[new THREE.SphereGeometry(0.00085, 6, 3).translate(0.0062, 0.0262, s * 0.0029), 0.08], [new THREE.SphereGeometry(0.0044, 8, 4).scale(1, 1.05, 0.24).translate(0.0024, 0.0232, s * 0.0032), 0.92]]),
  ]).rotateY(-Math.PI / 2);
  const queen = whole([
    [spun([...foot(9.8), [4.4, 13], [3, 27], [6, 28.8], [3.4, 30.4], [3.7, 34], [6, 40.4], [3.8, 40.2], [2.2, 42.8], [0, 43]], 17)],
    ...Array.from({ length: 9 }, (_, k) => [new THREE.SphereGeometry(0.00115, 5, 3).translate(Math.sin((k / 9) * TAU) * 0.0056, 0.0409, Math.cos((k / 9) * TAU) * 0.0056), 1]),
    [new THREE.SphereGeometry(0.0017, 8, 5).translate(0, 0.0439, 0), 1],
  ]);
  const cross = shape([[-0.6, 0], [0.6, 0], [0.55, 2.6], [2.6, 2.2], [2.6, 4.4], [0.55, 4], [1.2, 6.4], [-1.2, 6.4], [-0.55, 4], [-2.6, 4.4], [-2.6, 2.2], [-0.55, 2.6]].map(([x, y]) => [x / 1000, y / 1000]));
  const king = whole([
    [spun([...foot(10.2), [4.8, 13], [3.4, 29], [6.4, 31], [3.8, 32.8], [4.2, 36.6], [6, 43.2], [5.2, 44.8], [2, 46.6], [0, 47.4]], 17)],
    [cut(cross, 0.0019, 0.0003, 1).translate(0, 0.0464, -0.00095), 1],
  ]);
  return { p: pawn, r: rook, b: bishop, n: knight, q: queen, k: king };
}

///////////////
// The board
///////////////

function drawBoard(pen, w, h) {
  const m = w * (0.017 / 0.262);
  const s = (w - m * 2) / 8;
  pen.fillStyle = '#4A2614';
  pen.fillRect(0, 0, w, h);
  for (let r = 0; r < 8; r += 1) for (let f = 0; f < 8; f += 1) {
    const dark = (r + f) % 2 === 1;
    const [x, y] = [m + f * s, m + r * s];
    const v = hash(r * 9 + f);
    pen.fillStyle = dark ? 'rgb(' + (74 + v * 20) + ',' + (34 + v * 12) + ',' + (18 + v * 8) + ')' : 'rgb(' + (204 + v * 24) + ',' + (164 + v * 22) + ',' + (108 + v * 20) + ')';
    pen.fillRect(x, y, s, s);
    // Its grain, turned a little from square to square.
    pen.save();
    pen.beginPath(); pen.rect(x, y, s, s); pen.clip();
    for (let k = 0; k < 15; k += 1) {
      pen.strokeStyle = dark ? 'rgba(20,6,2,' + (0.12 + 0.3 * hash(k + v * 50)) + ')' : 'rgba(120,70,26,' + (0.08 + 0.22 * hash(k + v * 50)) + ')';
      pen.lineWidth = 0.6 + 2 * hash(k * 3 + v);
      const gy = y + hash(k * 7 + v * 90) * s;
      pen.beginPath(); pen.moveTo(x, gy); pen.bezierCurveTo(x + s * 0.3, gy + (v - 0.5) * 14, x + s * 0.7, gy - (v - 0.5) * 12, x + s, gy + (v - 0.5) * 8); pen.stroke();
    }
    pen.restore();
    pen.strokeStyle = 'rgba(24,8,2,0.55)'; pen.lineWidth = 1; pen.strokeRect(x, y, s, s);
  }
  // Stringing of pale wood and dark round the squares, and a chain of small lozenges.
  for (const [d, c, l] of [[4, '#D8B070', 3], [9, '#1C0A04', 3], [m - 10, '#D8B070', 1.6]]) { pen.strokeStyle = c; pen.lineWidth = l; pen.strokeRect(m - d, m - d, w - (m - d) * 2, h - (m - d) * 2); }
  pen.fillStyle = '#D0A05C';
  for (let k = 0; k < 40; k += 1) for (const side of [0, 1, 2, 3]) {
    pen.save(); pen.translate(w / 2, h / 2); pen.rotate((side * Math.PI) / 2);
    const x = (k - 19.5) * ((w - m) / 40);
    pen.beginPath(); pen.moveTo(x - 6, -h / 2 + m * 0.44); pen.lineTo(x, -h / 2 + m * 0.44 - 3.4); pen.lineTo(x + 6, -h / 2 + m * 0.44); pen.lineTo(x, -h / 2 + m * 0.44 + 3.4); pen.fill();
    pen.restore();
  }
  cloud(pen, w, h, 26, 'rgba(40,16,4,', 0.16, 5);
}

///////////////
// The game
///////////////

const HOME = [];
for (const [side, back1, front] of [[0, 1, 2], [1, 8, 7]]) {
  [...'rnbqkbnr'].forEach((kind, f) => HOME.push([kind, side, 'abcdefgh'[f] + back1]));
  for (const f of 'abcdefgh') HOME.push(['p', side, f + front]);
}
const OPENING = [['e2', 'e4'], ['e7', 'e5'], ['g1', 'f3'], ['b8', 'c6'], ['f1', 'c4'], ['c6', 'd4']];
const LINE = [[['f3', 'e5'], ['d8', 'g5']], [['e5', 'f7'], ['g5', 'g2']], [['h1', 'f1'], ['g2', 'e4']]];
const turnTo = (a, b, p) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * p;

export default {
  id: 'chess',
  area: 'library',
  place: 'on the floor rug by the third armchair, on its own low box',
  line: 'Your move. Somebody is waiting',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const brass = metals.brass();
    shade(g, 0.18, 0.155, 0.8);
    // The low box: red-black lacquer worn at its edges, a lid, gold lines, brass at the corners.
    const still = crew(g);
    const lacquer = mat('#5A140B', { rough: 0.3, shine: 0.34, map: canvasTex(256, 256, (pen, w, h) => { pen.fillStyle = '#E8D8D0'; pen.fillRect(0, 0, w, h); cloud(pen, w, h, 34, 'rgba(20,0,0,', 0.4, 3); cloud(pen, w, h, 10, 'rgba(255,120,60,', 0.16, 8); }) });
    if (LOW) lacquer.emissive.set('#1E0503');
    const gilt = metals.gold();
    still.put(lacquer, block(0.352, 0.04, 0.296, 0.003), [0, 0.03, 0]);
    still.put(lacquer, block(0.36, 0.0148, 0.304, 0.004), [0, BOX - 0.0074, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      still.put(brass, lathe([[0, 0], [0.008, 0, 1], [0.0115, 0.003], [0.011, 0.007], [0.0075, 0.0105]], 16, 1), [x * 0.158, 0, z * 0.13]);
      still.put(brass, block(0.017, 0.0128, 0.0012, 0.0004), [x * 0.1725, BOX - 0.0074, z * 0.1522]);
      still.put(brass, block(0.0012, 0.0128, 0.017, 0.0004), [x * 0.1802, BOX - 0.0074, z * 0.1445]);
    }
    for (const z of [-1, 1]) for (const y of [0.0155, 0.0445]) still.put(gilt, new THREE.BoxGeometry(0.33, 0.0007, 0.0006), [0, y, z * 0.1481]);
    for (const x of [-1, 1]) for (const y of [0.0155, 0.0445]) still.put(gilt, new THREE.BoxGeometry(0.0006, 0.0007, 0.274), [x * 0.1761, y, 0]);
    still.put(brass, cut(roundRect(0.017, 0.021, 0.005), 0.0014, 0.0004, 3), [0, 0.031, 0.1478]);
    still.put(metals.iron(), cut(shape([[-0.0011, -0.006], [0.0011, -0.006], [0.0007, 0], [0.0017, 0.0015], [0, 0.0034], [-0.0017, 0.0015], [-0.0007, 0]]), 0.0004, 0, 4), [0, 0.032, 0.149]);
    // The board, in two leaves with a seam between, its hinges let into the border.
    const face = mat('#FFFFFF', { rough: 0.42, shine: 0.5, map: canvasTex(760, 760, drawBoard) });
    for (const s of [-1, 1]) {
      still.put(stuffs.walnut(), block(0.264, 0.0138, 0.1315, 0.0016), [0, BOX + 0.0069, s * 0.0661]);
      const leaf = new THREE.PlaneGeometry(0.2615, 0.1296);
      const uv = leaf.attributes.uv;
      for (let k = 0; k < uv.count; k += 1) uv.setY(k, uv.getY(k) * 0.4955 + (s < 0 ? 0.5045 : 0));
      still.put(face, leaf.rotateX(-Math.PI / 2), [0, TOP - 0.0003, s * 0.0661]);
      for (const x of [-1, 1]) {
        still.put(brass, block(0.0105, 0.0009, 0.013, 0.0003), [x * 0.1226, TOP - 0.0002, s * 0.0085]);
        for (const d of [-1, 1]) still.put(metals.oldBrass(), new THREE.SphereGeometry(0.0012, 6, 2, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1), [x * 0.1226 + d * 0.0029, TOP + 0.0002, s * 0.0108]);
      }
    }
    for (const x of [-1, 1]) for (const d of [-1, 0, 1]) still.put(brass, new THREE.CylinderGeometry(0.0013, 0.0013, 0.0033, 8).rotateZ(Math.PI / 2), [x * 0.1226 + d * 0.0035, TOP + 0.0003, 0]);
    still.done();
    // The men, one mesh to a kind, in two woods.
    const grain = canvasTex(128, 128, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); for (let k = 0; k < 46; k += 1) { pen.fillStyle = 'rgba(96,50,20,' + 0.08 * hash(k) + ')'; pen.fillRect(hash(k * 3) * w, 0, 0.6 + 2.2 * hash(k * 5), h); } });
    const wood = mat('#FFFFFF', { rough: 0.33, shine: 0.85, map: grain, tinted: true });
    if (LOW) wood.emissive.set('#000000');
    const kinds = men();
    const all = HOME.map(([kind, side, sq], k) => ({ kind, side, home: sq, sq, k, x: 0, y: 0, z: 0, h: 0, nod: 0, rock: 0 }));
    const look = (p) => (p.side ? 0 : Math.PI) + (p.kind === 'n' ? (p.home[0] === 'b' ? 0.45 : -0.45) : 0);
    const stand = (p, sq) => { p.sq = sq; [p.x, p.z] = place(sq); p.h = look(p); };
    for (const p of all) stand(p, p.home);
    const on = (sq) => all.find((p) => p.sq === sq);
    for (const [a, b] of OPENING) stand(on(a), b);
    const meshes = Object.entries(kinds).map(([kind, geometry]) => {
      const list = all.filter((p) => p.kind === kind);
      const m = new THREE.InstancedMesh(geometry, wood, list.length);
      list.forEach((p, i) => { p.i = i; p.mesh = m; m.setColorAt(i, new THREE.Color(p.side ? '#6E2716' : '#EBD5A8').offsetHSL(0, 0, (hash(p.k * 7) - 0.5) * 0.035)); });
      m.frustumCulled = false;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, TOP, 0), 0.25);
      g.add(m);
      return m;
    });
    // The shade each man stands in; it thins as he is lifted.
    const under = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.0285, 0.0285).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, map: canvasTex(64, 64, (pen, w) => { const f = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, 'rgba(14,5,1,1)'); f.addColorStop(0.5, 'rgba(14,5,1,0.8)'); f.addColorStop(0.72, 'rgba(14,5,1,0.26)'); f.addColorStop(1, 'rgba(14,5,1,0)'); pen.fillStyle = f; pen.fillRect(0, 0, w, w); }) }), all.length);
    under.frustumCulled = false;
    under.raycast = () => {};
    g.add(under);
    // The cold light: a pool on the wood and a breath of it round the piece.
    const pool = put(g, new THREE.PlaneGeometry(0.075, 0.075).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1F6FE0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, map: canvasTex(128, 128, (pen, w) => { const f = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); f.addColorStop(0, '#FFFFFF'); f.addColorStop(0.28, '#A8A8A8'); f.addColorStop(0.6, '#303030'); f.addColorStop(1, '#000000'); pen.fillStyle = f; pen.fillRect(0, 0, w, w); }) }), [0, TOP + 0.0006, 0]);
    pool.raycast = () => {};
    const breath = halo(g, '#4FA4FF', 0.07, [0, TOP + 0.01, 0], 0);
    const cold = { x: 0, z: 0, k: 0, want: 0, there: true };
    const state = { step: 0, homeward: false, idle: 0, taken: 0 };
    const jolt = spring(0, 24, 0.12);
    const king = all.find((p) => p.kind === 'k' && p.side === 0);
    const kingRed = all.find((p) => p.kind === 'k' && p.side === 1);
    // A taken pawn goes off the board to the ledge of the box, on the side of whoever took it.
    const take = (p, wait) => {
      const n = state.taken++;
      const [x, z] = [(n % 2 ? 1 : -1) * 0.1545, n < 2 ? -0.02 : 0.02];
      p.sq = null;
      let from = null;
      play.go(0.62, (q) => { from ??= [p.x, p.z]; const e = ease(q); p.x = mix(from[0], x, e); p.z = mix(from[1], z, e); p.y = 0.052 * bump(q) ** 0.8 - 0.0142 * e; p.rock = Math.sin(q * TAU) * 0.5; if (q === 1) { p.rock = 0; sounds.struck(620, { of: 'wood', level: 0.07, len: 0.8 }); } }, wait);
    };
    // The owner's hand: up, across, down with a tock.
    const hand = (a, b, wait, quick = 1) => {
      const p = on(a);
      const other = on(b);
      if (other) take(other, wait + 0.34 * quick);
      p.sq = b;
      let from = null;
      const [x, z] = place(b);
      play.go(0.85 * quick, (q) => {
        from ??= [p.x, p.z];
        const e = ease(clamp((q - 0.16) / 0.62));
        p.x = mix(from[0], x, e); p.z = mix(from[1], z, e);
        p.y = 0.036 * ease(clamp(q / 0.24)) * (1 - clamp((q - 0.74) / 0.26) ** 2);
        p.nod = 0.22 * Math.sin(e * TAU) * (1 - q);
        if (q === 1) { sounds.struck(430, { of: 'wood', level: 0.17, len: 1.3 }); sounds.thud(0, 0.06, 150); jolt.push(0.5); }
      }, wait);
      return wait + 0.85 * quick;
    };
    // The other's: never lifted, dragged in small catches over the wood, lit from below.
    const drag = (a, b, wait, len = 2.1) => {
      const p = on(a);
      const other = on(b);
      p.sq = b;
      let from = null;
      const [x, z] = place(b);
      play.at(wait, () => { cold.x = p.x; cold.z = p.z; cold.want = 1; sounds.tone(196, { len: len + 0.9, level: 0.022, attack: 0.7, vib: [3.1, 3] }); sounds.tone(294, { len: len + 0.9, level: 0.014, attack: 0.9, vib: [2.3, 3] }); });
      for (let k = 0; k < 6; k += 1) sounds.air(520 + 160 * hash(k + state.step), { at: wait + 0.5 + (k / 6) * len, to: 380, len: len / 6.4, level: 0.045, q: 2.4, attack: 0.05 });
      if (other) take(other, wait + 0.5 + len * 0.78);
      play.go(len, (q) => {
        from ??= [p.x, p.z];
        const e = clamp(ease(q) + 0.012 * Math.sin(q * 38) * bump(q));
        p.x = mix(from[0], x, e); p.z = mix(from[1], z, e);
        p.nod = -0.09 * bump(q); p.rock = 0.035 * Math.sin(q * 57) * bump(q);
        cold.x = p.x; cold.z = p.z;
        if (q === 1) { p.nod = p.rock = 0; sounds.struck(330, { of: 'wood', level: 0.12, len: 1.2 }); }
      }, wait + 0.5);
      return wait + 0.5 + len;
    };
    // On its own feet: a waddle, a hop to each step, turning first the way it goes.
    const walk = (p, x, z, len, wait, end, bow = false) => {
      let from = null;
      play.go(len, (q) => {
        from ??= { x: p.x, z: p.z, y: p.y, h: p.h, far: Math.hypot(x - p.x, z - p.z) };
        const far = from.far;
        const e = ease(q);
        const way = far > 0.004 ? Math.atan2(x - from.x, z - from.z) : end;
        const steps = Math.max(2, Math.round(far / 0.014));
        const gait = far > 0.004 ? bump(q) ** 0.4 : 0;
        p.x = mix(from.x, x, e); p.z = mix(from.z, z, e);
        p.y = from.y * (1 - ease(clamp(q * 3))) + Math.abs(Math.sin(e * steps * Math.PI)) * 0.0042 * gait;
        p.rock = Math.sin(e * steps * Math.PI) * 0.15 * gait;
        p.h = turnTo(turnTo(from.h, way, ease(clamp(q / 0.2))), end, ease(clamp((q - 0.82) / 0.18)));
        if (q === 1) { p.y = 0; p.rock = 0; sounds.struck(480 + 240 * hash(p.k), { of: 'wood', level: 0.035, len: 0.6 }); }
      }, wait);
      if (bow) nod(p, wait + len + 0.12, 0.23);
    };
    const nod = (p, wait, deep = 0.42) => play.go(0.8, (q) => { p.nod = deep * bump(q) ** 0.8; }, wait);

    const check = (wait) => {
      play.at(wait, () => { sounds.struck(392, { level: 0.05, len: 1.4 }); sounds.struck(370, { level: 0.05, len: 1.6, at: 0.16 }); });
      play.go(1.3, (q) => { king.rock = Math.sin(q * 30) * 0.2 * (1 - q) ** 1.4; king.y = 0.004 * bump(q * 2.5); if (q === 1) king.rock = king.y = 0; }, wait);
      for (const p of all) if (p.side === 0 && p !== king && p.sq) play.go(0.7, (q) => { p.rock = 0.07 * Math.sin(q * 25) * (1 - q); }, wait + 0.08 + 0.3 * hash(p.k));
    };
    const truce = () => {
      const [a, b] = [on('h2'), on('h7')];
      walk(a, ...place('h5'), 1.7, 0.2, Math.PI);
      walk(b, ...place('h6'), 1.0, 0.9, 0);
      // They look at each other; a small nod each; and they turn, and go.
      nod(a, 2.15, 0.26); nod(b, 2.5, 0.26);
      sounds.tone(523, { at: 2.2, len: 0.5, level: 0.03 }); sounds.tone(659, { at: 2.55, len: 0.6, level: 0.03 });
      walk(a, ...place('a5'), 4.4, 3.5, -Math.PI / 2);
      walk(b, ...place('a6'), 4.4, 3.5, -Math.PI / 2);
      [0, 4, 7, 4, 5, 9, 12, 9, 7, 4, 2, 0].forEach((n, k) => { sounds.struck(392 * 2 ** (n / 12), { of: 'wood', at: 3.7 + k * 0.34, level: 0.06, len: 3 }); sounds.tone(392 * 2 ** (n / 12), { at: 3.7 + k * 0.34, len: 0.5, level: 0.018, attack: 0.03 }); });
      a.sq = 'a5'; b.sq = 'a6';
      // The rest go after them, bone and red by turns, till the kings have nobody.
      const spots = [[], []];
      for (const f of 'abc') for (let r = 1; r <= 8; r += 1) if (f !== 'a' || (r !== 5 && r !== 6)) spots[(f.charCodeAt(0) + r) % 2].push(f + r);
      spots[0].push('d4'); spots[1].push('d5');
      const going = all.filter((p) => p.sq && p.kind !== 'k' && p !== a && p !== b).sort((p, q) => p.x - q.x);
      for (const p of going) {
        const list = spots[p.side];
        let best = 0;
        list.forEach((sq, k) => { const [x, z] = place(sq); const [u, v] = place(list[best]); if (Math.hypot(x - p.x, z - p.z) + (x + 0.1) * 0.8 < Math.hypot(u - p.x, v - p.z) + (u + 0.1) * 0.8) best = k; });
        const [sq] = list.splice(best, 1);
        const [x, z] = place(sq);
        walk(p, x, z, 1.5 + Math.hypot(x - p.x, z - p.z) * 9, 5.2 + (p.x + 0.1) * 7 + hash(p.k) * 0.5, -Math.PI / 2);
        p.sq = sq;
      }
      // The kings look after them, then at each other. The cold light goes out.
      for (const p of [king, kingRed]) { let from = null; play.go(0.8, (q) => { from ??= p.h; p.h = turnTo(from, -Math.PI / 2, ease(q)); }, 8.4); let then = null; play.go(0.9, (q) => { then ??= p.h; p.h = turnTo(then, p.side ? 0 : Math.PI, ease(q)); }, 9.9); }
      play.at(9.2, () => { cold.want = 1; cold.x = kingRed.x; cold.z = kingRed.z; });
      play.go(1.9, (q) => { cold.want = 1 - ease(q); cold.lift = 0.05 * out(q); if (q === 1) { cold.want = 0; cold.lift = 0; cold.there = false; } }, 10.6);
      sounds.air(900, { at: 10.6, to: 240, len: 1.9, level: 0.06, q: 0.8, attack: 0.4 });
      sounds.tone(330, { at: 10.6, to: 175, len: 1.7, level: 0.025, attack: 0.3 });
    };
    const goHome = () => {
      // First the kings, who meet in the middle and bow as they should have at the start.
      walk(king, ...place('e4'), 1.3, 0, Math.PI, true);
      walk(kingRed, ...place('e5'), 1.3, 0.1, 0, true);
      walk(king, ...place('e1'), 1.3, 2.5, Math.PI);
      walk(kingRed, ...place('e8'), 1.3, 2.6, 0);
      for (const p of all) {
        const [x, z] = place(p.home);
        const len = 1.4 + Math.hypot(x - p.x, z - p.z) * 7;
        if (p.kind !== 'k') walk(p, x, z, len, 2.4 + hash(p.k * 3) + (p.kind === 'r' ? 0.8 : 0), look(p));
        p.sq = p.home;
        nod(p, 7.2 + (p.home.charCodeAt(0) - 97) * 0.07 + p.side * 0.5);
      }
      [0, 7, 4, 12].forEach((n, k) => sounds.struck(392 * 2 ** (n / 12), { of: 'wood', at: 7.3 + k * 0.17, level: 0.08, len: 3 }));
      play.at(8.8, () => { cold.there = true; });
      state.taken = 0;
    };

    const holder = new THREE.Object3D();
    holder.rotation.order = 'YXZ';
    const lines = ['Your move. Somebody is waiting', 'You are winning. How suspicious', 'Still your move. The light is patient', 'Check. Is there another way to play?', 'Two kings, and nobody to send', 'Set up again. Somebody wants a rematch'];
    return {
      group: g,
      line: () => lines[state.homeward && state.step === 0 ? 5 : state.step],
      click() {
        if (play.busy) return;
        state.idle = 0;
        const n = state.step;
        state.step = (n + 1) % 5;
        if (n < 3) {
          let from = 0;
          if (n === 0 && state.homeward) { OPENING.forEach(([a, b], k) => hand(a, b, k * 0.42, 0.45)); from = 2.7; }
          const [mine, theirs] = LINE[n];
          const landed = hand(...mine, from);
          const done = drag(...theirs, landed + 0.75);
          play.at(done + 0.35, () => { cold.want = 0; });
          if (n === 2) check(done + 0.1);
          state.homeward = false;
        } else if (n === 3) truce();
        else { goHome(); state.homeward = true; }
      },
      frame(t, dt) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        cold.k += (cold.want - cold.k) * (1 - Math.exp(-step * 5));
        const shake = jolt.tick(step);
        // Left waiting, the red king shifts his weight, and the cold comes and goes under him.
        let idle = 0;
        if (!play.busy) {
          state.idle += step;
          if (cold.there && state.step < 4) { idle = 0.2 + 0.1 * Math.sin(t * 1.3); cold.x = kingRed.x; cold.z = kingRed.z; }
          const beat = state.idle % 11;
          const tap = beat > 9.4 && cold.there && state.step < 4;
          kingRed.rock = tap ? 0.075 * Math.sin((beat - 9.4) * 15.7) * bump((beat - 9.4) / 1.6) : 0;
        }
        const k = Math.max(cold.k, idle);
        pool.position.set(cold.x, TOP + 0.0006, cold.z);
        pool.material.opacity = 0.7 * k * (0.93 + 0.07 * Math.sin(t * 7.3));
        breath.position.set(cold.x, TOP + 0.012 + (cold.lift ?? 0), cold.z);
        breath.material.opacity = 0.34 * k;
        for (const p of all) {
          holder.position.set(p.x, TOP + p.y + Math.abs(p.rock) * 0.006 + Math.max(0, p.nod) * 0.004, p.z);
          holder.rotation.set(p.nod + shake * 0.012 * Math.sin(p.k * 3), p.h, p.rock + shake * 0.012 * Math.cos(p.k * 5));
          holder.updateMatrix();
          p.mesh.setMatrixAt(p.i, holder.matrix);
          const ledge = Math.abs(p.x) > 0.133;
          const size = (p.kind === 'p' ? 0.82 : 1) * clamp(1 - Math.max(0, p.y) * 55, 0, 1);
          holder.position.set(p.x + 0.0016, (ledge ? BOX : TOP) + 0.0004, p.z - 0.0012);
          holder.rotation.set(0, 0, 0);
          holder.scale.setScalar(Math.max(0.001, size));
          holder.updateMatrix();
          holder.scale.setScalar(1);
          under.setMatrixAt(p.k, holder.matrix);
        }
        under.instanceMatrix.needsUpdate = true;
        for (const m of meshes) m.instanceMatrix.needsUpdate = true;
      },
    };
  },
};
