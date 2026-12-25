// A traveller's wrist strap, dropped on the corridor floor: thick brown leather, a buckle, and under its
// flap a small brass and black control face. Cheap and nasty time travel.
// Click 1: the flap lifts, the dish stands up, the figures count and the keys light one by one.
// Click 2: a sizzle, a flash and a ring, and it is gone; a second later it drops out of the air a pace
// away, on its back and smoking. Click 3: it arrives home before it has left. The two of it look each
// other over, the later one nods, the earlier one goes, and only its scorch is left to fade.
import { THREE, TAU, LOW, canvasTex, clamp, mix, ease, bump, out, back, bounce, hash, mat, metals, stuffs, lit, lathe, cut, roundRect, circle, shape, put, group, shade, halo, motes, block, crew, disc, clockwork, spring, sounds } from './craft.js';

// The loop of the strap, in the plane across the wrist: half its depth, half its height.
const [A, B, THICK] = [0.034, 0.0275, 0.0036];
const TILT = 0.36;
const DEG = Math.PI / 180;
const AWAY = [0.33, 0.1, -0.75];

// Round the loop: a = 0 on top, a quarter turn at the front. Gives [y, z].
const loop = (off = 0) => (a) => {
  const n = Math.hypot(Math.cos(a) / B, Math.sin(a) / A);
  return [Math.cos(a) * B + (Math.cos(a) / B / n) * off, Math.sin(a) * A + (Math.sin(a) / A / n) * off];
};
// Where a thing sits on the loop, and how it is turned to have its face outward.
const seat = (a, off) => { const [y, z] = loop(off)(a); const n = [Math.cos(a) / B, Math.sin(a) / A]; return { at: [0, y, z], turn: Math.atan2(-n[0], n[1]) }; };

// The outline of a cut strap: round edges, a flat face with a little give in its middle.
const EDGE = [];
for (let k = 0; k <= 6; k += 1) { const q = (-90 + k * 30) * DEG; EDGE.push([1, Math.cos(q), Math.sin(q)]); }
for (const x of [0.5, 0, -0.5]) EDGE.push([x, 0, 1.08]);
for (let k = 0; k <= 6; k += 1) { const q = (90 + k * 30) * DEG; EDGE.push([-1, Math.cos(q), Math.sin(q)]); }
EDGE.push([0, 0, -1], EDGE[0]);
// Leather led along a path of [y, z], with its ends rounded over the length "ends".
function strap(path, wide, thick, rows, ends = 0) {
  const cols = EDGE.length - 1;
  const position = [];
  const uv = [];
  const index = [];
  const lines = [];
  let long = 0;
  const v = (j) => (ends ? mix(j / rows, ease(j / rows), 0.75) : j / rows);
  const total = Array.from({ length: 60 }, (_, k) => { const [p, q] = [path(k / 60), path((k + 1) / 60)]; return Math.hypot(q[0] - p[0], q[1] - p[1]); }).reduce((a, b) => a + b, 0);
  for (let j = 0; j <= rows; j += 1) {
    const s = v(j);
    const [p, a, b] = [path(s), path(s - 0.004), path(s + 0.004)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ny, nz] = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    if (j) { const o = path(v(j - 1)); long += Math.hypot(p[0] - o[0], p[1] - o[1]); }
    const near = ends ? clamp(Math.min(s, 1 - s) * total / ends) : 1;
    const taper = Math.sqrt(Math.max(0.0004, 1 - (1 - near) ** 2));
    const thin = ends ? Math.sqrt(clamp(Math.min(s, 1 - s) * total / (thick * 0.6), 0.002, 1)) : 1;
    const [w, t] = [(wide(s) / 2) * (0.35 + 0.65 * taper), (thick / 2) * thin];
    for (const [x, c, h] of EDGE) {
      position.push(x * (w - t) + c * t, p[0] + ny * h * t, p[1] + nz * h * t);
      uv.push(x * w + h * t, long);
    }
  }
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const n = j * (cols + 1) + i;
    index.push(n, n + 1, n + cols + 1, n + 1, n + cols + 2, n + cols + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // The two sides of the seam share their light.
  const n = g.attributes.normal;
  const weld = (a, b) => { const s = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, s.x, s.y, s.z); n.setXYZ(b, s.x, s.y, s.z); };
  for (let j = 0; j <= rows; j += 1) weld(j * (cols + 1), j * (cols + 1) + cols);
  if (!ends) for (let i = 0; i <= cols; i += 1) weld(i, rows * (cols + 1) + i);
  // Its two rows of stitches, laid in by the caller.
  const count = Math.floor(total / 0.0043);
  for (let k = 0; k < count; k += 1) {
    const s = (k + 0.5) / count;
    if (ends && Math.min(s, 1 - s) * total < ends * 1.25) continue;
    const [p, a, b] = [path(s), path(s - 0.004), path(s + 0.004)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ty, tz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (const side of [-1, 1]) lines.push([[side * (wide(s) / 2 - 0.0036), p[0] + tz * thick * 0.53, p[1] - ty * thick * 0.53], [Math.atan2(-ty, tz), 0, 0]]);
  }
  return { g, lines };
}

export default {
  id: 'strapjump',
  area: 'corridor',
  place: 'on the floor of the west corridor, dropped in a hurry',
  line: 'A wrist strap. It gets about',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    // The bench's own hide, its grain drawn finer and its colour a warm brown.
    const hide = stuffs.hide().clone();
    for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (hide[k]) { hide[k] = hide[k].clone(); hide[k].repeat.set(13, 13); }
    hide.color.setRGB(3.6, 2.05, 0.8);
    if (!LOW) hide.envMapIntensity = 0.75;
    const dark = hide.clone();
    dark.color.setRGB(1.7, 0.95, 0.42);
    const thread = mat('#D8B27A', { rough: 0.8 });
    const [brass, old, black] = [metals.brass(), metals.oldBrass(), mat('#17140F', { rough: 0.34, metal: 0.4, shine: 1.3 })];
    const soft = shade(g, 0.038, 0.04, 0.8);
    const twinSoft = shade(g, 0.038, 0.04, 0);

    // The strap itself: wide under the face, narrower round the back of the wrist.
    const body = group(g);
    const still = crew(body);
    const needle = new THREE.CylinderGeometry(1, 1, 1.75, 5, 1, true).rotateX(Math.PI / 2);
    const sew = (pile, lines) => { for (const [at, turn] of lines) pile.put(thread, needle, at, turn, [0.0005, 0.00042, 0.0016]); };
    const width = (a) => mix(0.04, 0.057, ease(clamp((Math.cos(a - TILT) + 0.35) / 1.1)));
    const turn = (v) => (v * 360 + 180) * DEG;
    const cuff = strap((v) => loop()(turn(v)), (v) => width(turn(v)), THICK, 60);
    still.put(hide, cuff.g);
    sew(still, cuff.lines);
    // The belt sewn round it, its hole punched end through the buckle.
    const [from, to] = [70 * DEG, 292 * DEG];
    const belt = strap((v) => loop(0.0031)(mix(from, to, v)), () => 0.021, 0.0026, 36, 0.009);
    still.put(dark, belt.g);
    sew(still, belt.lines);
    const buckle = seat(94 * DEG, 0.0046);
    const frame = roundRect(0.031, 0.024, 0.0045);
    const eye = roundRect(0.0242, 0.0172, 0.0026);
    frame.holes.push(new THREE.Path(eye.getPoints(6).reverse()));
    still.put(brass, cut(frame, 0.0026, 0.0008, 5), buckle.at, [buckle.turn, 0, 0]);
    const pin = seat(94 * DEG, 0.0066);
    still.put(old, new THREE.CapsuleGeometry(0.00095, 0.0165, 3, 8), pin.at, [pin.turn, 0, 0]);
    for (const a of [118, 130, 154]) { const h = seat(a * DEG, 0.0044); still.put(brass, new THREE.TorusGeometry(0.0013, 0.0004, 5, 12), h.at, [h.turn, 0, 0]); still.put(black, new THREE.CircleGeometry(0.0012, 14), h.at, [h.turn, 0, 0]); }
    const keeper = seat(142 * DEG, 0.0046);
    still.put(hide, block(0.0265, 0.0062, 0.0022, 0.0009), keeper.at, [keeper.turn, 0, 0]);
    for (const x of [-1, 1]) for (const a of [76, 280]) { const r = seat(a * DEG, 0.0042); still.put(brass, new THREE.SphereGeometry(0.0016, 12, 4, 0, TAU, 0, Math.PI / 2), [x * 0.0062, r.at[1], r.at[2]], [r.turn + Math.PI / 2, 0, 0], [1, 0.6, 1]); }

    // The control face: a black case with a brass rim, sunk in the leather.
    const top = seat(TILT, 0.0028);
    const lean = top.turn + Math.PI / 2;
    const face = group(body, top.at, [lean, 0, 0]);
    const fixed = crew(face);
    const flat = (w, d, r, high, bevel) => cut(roundRect(w - bevel * 2, d - bevel * 2, r), high, bevel, 6).rotateX(-Math.PI / 2);
    fixed.put(black, flat(0.049, 0.039, 0.005, 0.009, 0.0008), [0, -0.0046, 0]);
    const rim = roundRect(0.0475, 0.0375, 0.005);
    rim.holes.push(new THREE.Path(roundRect(0.0437, 0.0337, 0.0036).getPoints(4).reverse()));
    fixed.put(brass, cut(rim, 0.0018, 0.0006, 6).rotateX(-Math.PI / 2), [0, 0.0042, 0]);
    for (const x of [-1, 1]) for (const z of [-1, 1]) fixed.put(brass, new THREE.SphereGeometry(0.0011, 10, 3, 0, TAU, 0, Math.PI / 2), [x * 0.0202, 0.0045, z * 0.0152], [0, 0, 0], [1, 0.6, 1]);
    const plate = canvasTex(512, 396, (pen, w, h) => {
      pen.fillStyle = '#1B1813';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 220; k += 1) { pen.fillStyle = 'rgba(200,160,90,' + 0.07 * hash(k) + ')'; pen.fillRect(hash(k * 3) * w, hash(k * 5) * h, 26 * hash(k * 7), 1.2); }
      pen.strokeStyle = '#B98D48';
      pen.fillStyle = '#D2A860';
      pen.lineWidth = 3;
      pen.beginPath(); pen.arc(90, 104, 78, 0, TAU); pen.stroke();
      for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(90 + Math.cos(a) * 78, 104 + Math.sin(a) * 78); pen.lineTo(90 + Math.cos(a) * (k % 6 ? 70 : 62), 104 + Math.sin(a) * (k % 6 ? 70 : 62)); pen.stroke(); }
      pen.font = '600 20px Georgia, serif';
      pen.textAlign = 'center';
      ['WHERE', 'WHEN', 'WHO', 'WHY', 'OOPS'].forEach((s, k) => pen.fillText(s, 60 + k * 98, 212));
      pen.font = '600 22px Georgia, serif';
      pen.fillText('NO RETURNS', w / 2, 384);
    });
    put(face, new THREE.PlaneGeometry(0.0437, 0.0337).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: plate, rough: 0.42, metal: 0.35 }), [0, 0.0046, 0]);
    // The window its figures stand in, one for it and one for the other it.
    const screen = () => {
      let said = '';
      let pen = null;
      const map = canvasTex(256, 88, (p) => { pen = p; });
      const draw = (text) => {
        if (text === said) return;
        said = text;
        pen.fillStyle = '#120703';
        pen.fillRect(0, 0, 256, 88);
        pen.font = '700 66px Menlo, Consolas, monospace';
        pen.textAlign = 'center';
        pen.fillStyle = 'rgba(255,120,40,0.09)';
        pen.fillText('88:88', 128, 68);
        pen.fillStyle = '#FFA24A';
        pen.fillText(text, 128, 68, 240);
        map.needsUpdate = true;
      };
      draw(' ');
      return { draw, material: lit('#FFFFFF', 1.25, { map }) };
    };
    const screens = [screen(), screen()];
    const window = put(face, new THREE.PlaneGeometry(0.0246, 0.0085).rotateX(-Math.PI / 2), screens[0].material, [0.0072, 0.0052, -0.0083]);
    window.name = 'window';
    const lip = roundRect(0.027, 0.0108, 0.0016);
    lip.holes.push(new THREE.Path(roundRect(0.0246, 0.0085, 0.0008).getPoints(2).reverse()));
    fixed.put(old, cut(lip, 0.0012, 0.0004, 3).rotateX(-Math.PI / 2), [0.0072, 0.0046, -0.0083]);
    // The keys, two rows of five, each lit from under.
    const cap = block(0.0066, 0.0021, 0.0046, 0.0007).translate(0, 0.0008, 0);
    const hues = ['#FF9428', '#FF9428', '#2F9CFF', '#FF9428', '#FF3C14'];
    const keys = Array.from({ length: 10 }, (_, k) => {
      const m = mat('#4A3C2C', { rough: 0.35, metal: 0.1, glow: hues[(k + (k > 4 ? 2 : 0)) % 5], power: 0 });
      return { m, mesh: put(face, cap, m, [-0.0167 + (k % 5) * 0.00836, 0.0045, 0.0052 + Math.floor(k / 5) * 0.0062]), on: 0, want: 0 };
    });
    // The dish: folded flat under the flap, up on its stalk when it is open.
    const dish = group(face, [-0.0142, 0.0054, -0.008]);
    dish.name = 'dish';
    put(dish, lathe([[0, 0], [0.0025, 0.0002], [0.0048, 0.0012], [0.0059, 0.0025], [0.0062, 0.0027], [0.0057, 0.0027], [0.0045, 0.0016], [0.0022, 0.0007], [0, 0.0005]], 32, 1), brass);
    put(dish, lathe([[0.0004, 0], [0.0004, 0.0028, 1], [0.0009, 0.0031], [0.0006, 0.0039], [0, 0.0041]], 12, 2), metals.copper());
    fixed.done();
    still.done();

    // The flap, hinged at the back of the case, a brass badge on it and a stud at its lip.
    const flap = group(face, [0, 0.0042, -0.0212]);
    flap.name = 'flap';
    const run = new THREE.CatmullRomCurve3([[-0.0035, -0.0012], [0.0028, 0.0012], [0.0062, 0.0085], [0.0072, 0.021], [0.0062, 0.0335], [0.0022, 0.0418], [-0.0062, 0.0448], [-0.0125, 0.0452]].map(([y, z]) => new THREE.Vector3(0, y, z)));
    const over = (v) => { const p = run.getPoint(clamp(v)); const e = v < 0 ? v : v > 1 ? v - 1 : 0; const q = e ? run.getTangent(e < 0 ? 0 : 1) : null; return q ? [p.y + q.y * e * 0.06, p.z + q.z * e * 0.06] : [p.y, p.z]; };
    const lid = crew(flap);
    const cover = strap(over, () => 0.0525, 0.0028, 26, 0.0085);
    lid.put(hide, cover.g);
    sew(lid, cover.lines);
    lid.put(brass, new THREE.CylinderGeometry(0.0016, 0.0016, 0.044, 14).rotateZ(Math.PI / 2), [0, -0.0005, -0.0008]);
    let end = 0.6;
    while (end < 0.95 && over(end)[0] > -0.0035) end += 0.005;
    const [here, past] = [over(end), over(end + 0.01)];
    const slope = Math.atan2(past[0] - here[0], past[1] - here[1]);
    lid.put(brass, lathe([[0.0033, 0], [0.003, 0.0008], [0.0018, 0.0018], [0, 0.002]], 24, 3).rotateX(Math.PI / 2), [0, here[0] + Math.cos(slope) * 0.0013, here[1] - Math.sin(slope) * 0.0013], [-slope - Math.PI / 2, 0, 0], [1.1, 1.1, 1.1]);
    lid.put(brass, lathe([[0.0098, 0], [0.0099, 0.0008], [0.0092, 0.0014], [0.0084, 0.0011], [0.008, 0.0007]], 40, 2), [0, 0.0083, 0.0205], [0.02, 0, 0]);
    lid.done();
    const badge = canvasTex(256, 256, (pen, w) => {
      pen.fillStyle = '#A87A38';
      pen.fillRect(0, 0, w, w);
      pen.strokeStyle = '#3A220C';
      pen.fillStyle = '#3A220C';
      pen.lineWidth = 5;
      pen.beginPath(); pen.arc(128, 128, 108, 0, TAU); pen.stroke();
      for (let k = 0; k < 12; k += 1) disc(pen, 128 + Math.cos((k / 12) * TAU) * 92, 128 + Math.sin((k / 12) * TAU) * 92, k % 3 ? 3.5 : 7);
      pen.lineWidth = 8;
      pen.lineJoin = 'round';
      pen.beginPath(); pen.moveTo(88, 72); pen.lineTo(168, 72); pen.lineTo(92, 184); pen.lineTo(168, 184); pen.closePath(); pen.stroke();
      pen.beginPath(); pen.moveTo(128, 134); pen.lineTo(156, 178); pen.lineTo(100, 178); pen.closePath(); pen.fill();
    });
    put(flap, new THREE.CircleGeometry(0.0081, 40).rotateX(-Math.PI / 2), mat('#FFFFFF', { map: badge, rough: 0.3, metal: 0.7 }), [0, 0.0092, 0.0205], [0.02, 0, 0]);
    // The maker's label, stitched under the flap.
    const label = canvasTex(384, 224, (pen, w, h) => {
      pen.fillStyle = '#D9BE8C';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 160; k += 1) { pen.fillStyle = 'rgba(90,50,20,' + 0.12 * hash(k) + ')'; disc(pen, hash(k * 3) * w, hash(k * 5) * h, 1 + 9 * hash(k * 7)); }
      pen.strokeStyle = '#7A4A22';
      pen.lineWidth = 4;
      pen.setLineDash([14, 9]);
      pen.strokeRect(12, 12, w - 24, h - 24);
      pen.fillStyle = '#3A1C0A';
      pen.textAlign = 'center';
      pen.font = '600 36px Georgia, serif';
      pen.fillText('IF FOUND', w / 2, 74, w - 50);
      pen.fillText('please return it', w / 2, 122, w - 50);
      pen.font = 'italic 700 44px Georgia, serif';
      pen.fillText('last Tuesday', w / 2, 178, w - 50);
    });
    const slip = new THREE.PlaneGeometry(0.034, 0.0198, 1, 8).rotateX(Math.PI / 2);
    const bend = slip.attributes.position;
    for (let k = 0; k < bend.count; k += 1) bend.setY(k, 0.0052 - bend.getZ(k) ** 2 * 6.5);
    slip.computeVertexNormals();
    put(flap, slip, mat('#FFFFFF', { map: label, rough: 0.85 }), [0, 0, 0.021]);
    // A pilot light on the side of the case, never quite off.
    const pilot = lit('#FF8A3A', 1);
    put(face, new THREE.SphereGeometry(0.0011, 10, 6), pilot, [0.0246, 0.0012, 0.006]);
    const ember = halo(face, '#FF8A3A', 0.016, [0.0252, 0.0012, 0.006], 0.3);
    const glow = halo(face, '#FFB468', 0.075, [0, 0.012, 0.002], 0);

    // How high its middle stands the right way up, and on its back.
    body.updateMatrixWorld(true);
    const box = new THREE.Box3();
    body.traverse((o) => { if (o.isMesh) box.expandByObject(o, true); });
    const [up, down] = [-box.min.y, box.max.y];

    // The other it.
    const twin = body.clone(true);
    twin.traverse((o) => { if (o.name === 'window') o.material = screens[1].material; });
    twin.visible = false;
    g.add(twin);
    const actor = (root, at, mark, seen) => ({ root, flap: root.getObjectByName('flap'), dish: root.getObjectByName('dish'), lid: spring(0, 15, 0.38), up: spring(0, 13, 0.4), rock: spring(0, 15, 0.12), nod: spring(0, 14, 0.4), x: at[0], z: at[1], yaw: at[2], over: 0, lift: 0, shake: 0, scale: 1, mark, seen });
    const one = actor(body, [0, 0, 0], soft, true);
    const two = actor(twin, [0, 0, 0], twinSoft, false);

    // The scorch it leaves, at home and away.
    const soot = canvasTex(256, 256, (pen, w) => {
      const r = pen.createRadialGradient(128, 128, 0, 128, 128, 104);
      for (const [s, a] of [[0, 0.35], [0.4, 0.62], [0.62, 0.85], [0.75, 0.5], [1, 0]]) r.addColorStop(s, 'rgba(12,7,4,' + a + ')');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, w);
      pen.lineCap = 'round';
      for (let k = 0; k < 64; k += 1) { const a = hash(k) * TAU; const [i, o] = [54 + 14 * hash(k * 3), 82 + 42 * hash(k * 5) ** 2]; pen.strokeStyle = 'rgba(14,8,4,' + (0.2 + 0.4 * hash(k * 7)) + ')'; pen.lineWidth = 1 + 4 * hash(k * 9); pen.beginPath(); pen.moveTo(128 + Math.cos(a) * i, 128 + Math.sin(a) * i); pen.lineTo(128 + Math.cos(a + 0.05) * o, 128 + Math.sin(a + 0.05) * o); pen.stroke(); }
    });
    const floor = (size, map, color, additive, y) => { const m = new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); const p = put(g, new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), m, [0, y, 0]); p.raycast = () => {}; p.visible = false; return p; };
    const scorch = [floor(0.17, soot, '#FFFFFF', false, 0.0016), floor(0.17, soot, '#FFFFFF', false, 0.0016)];
    const burnt = [0, 0];
    // The flash: a ring over the floor, a ball of light, sparks.
    const wave = canvasTex(256, 256, (pen, w) => {
      const r = pen.createRadialGradient(128, 128, 0, 128, 128, 126);
      for (const [s, a] of [[0, 0.1], [0.6, 0.05], [0.82, 0.3], [0.9, 1], [0.94, 0.55], [1, 0]]) r.addColorStop(s, 'rgba(255,255,255,' + a + ')');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, w);
    });
    const hoop = floor(1, wave, '#8CCBFF', true, 0.003);
    hoop.scale.setScalar(0.06);
    const ball = halo(g, '#7FC0FF', 0.05, [0, 0.04, 0], 0);
    const core = halo(g, '#FFFFFF', 0.05, [0, 0.04, 0], 0);
    for (const h of [ball, core]) h.material.depthTest = false;   // or the floor cuts it in half
    const N = LOW ? 14 : 30;
    const sparks = motes(g, N, '#A8DCFF');
    const M = LOW ? 8 : 18;
    const smoke = motes(g, M, '#A79E96', { additive: false });
    const fx = { x: 0, z: 0, p: 1, sizzle: 0, who: one, smoke: 0, sx: 0, sz: 0, old: 9 };
    const flash = (x, z, quiet) => {
      play.go(0.75, (p) => { fx.p = p; fx.x = x; fx.z = z; });
      const l = quiet ? 0.6 : 1;
      sounds.air(5200, { to: 300, len: 0.45, level: 0.1 * l, q: 0.7 });
      sounds.tone(1500, { to: 70, len: 0.4, level: 0.07 * l, wave: 'sawtooth', band: 2400 });
      sounds.thud(0.02, 0.12 * l, 80);
      sounds.struck(1870, { at: 0.03, of: 'glass', len: 0.9, level: 0.025 * l });
    };
    const fizz = (who, seconds, wait) => {
      play.go(seconds, (p) => { fx.who = who; fx.sizzle = p < 1 ? p : 0; who.shake = p < 1 ? p : 0; }, wait);
      for (let k = 0; k < 9; k += 1) sounds.air(3600 + 2600 * hash(k * 3), { at: wait + (seconds * k) / 9, len: 0.05 + 0.05 * hash(k), level: 0.02 + 0.004 * k, q: 2 });
      sounds.tone(110, { at: wait, to: 620, len: seconds, level: 0.045, wave: 'sawtooth', band: 1500, attack: seconds * 0.6 });
    };
    const lightKeys = (n) => keys.forEach((k, i) => { k.want = i < n ? 1 : 0; });
    const open = (who, much = -2.15) => { who.lid.to = much; who.up.to = much < -1 ? 1 : 0; };
    const slap = (at = 0) => { sounds.thud(at, 0.07, 170); sounds.click(at + 0.01, 0.05, 2400); };
    const state = { step: 0, spin: 0 };

    const wake = (ctx) => {
      play.go(0.16, (p) => { one.root.scale.y = 1 - 0.05 * bump(p); });
      play.at(0.14, () => { open(one); one.nod.push(-0.9); });
      sounds.click(0.12, 0.07, 1900);
      sounds.air(700, { at: 0.16, to: 1500, len: 0.16, level: 0.035, q: 0.8 });
      sounds.ratchet(6, 0.035, { at: 0.45, level: 0.02, f: 3800 });
      const hour = ((ctx?.hour ?? 12) + 24) % 24;
      const end = String(Math.floor(hour)).padStart(2, '0') + ':' + String(Math.floor((hour % 1) * 60)).padStart(2, '0');
      play.go(1.55, (p) => {
        const n = Math.floor(9999 * hash(Math.floor(p * 26)));
        const s = String(n).padStart(4, '0');
        // One figure after another stands still.
        screens[0].draw(p === 1 ? end : [...(s.slice(0, 2) + ':' + s.slice(2))].map((c, i) => (p > 0.5 + i * 0.1 ? end[i] : c)).join(''));
      }, 0.5);
      for (let k = 0; k < 10; k += 1) { play.at(0.6 + k * 0.13, () => { keys[k].want = 1; keys[k].on = 1.9; }); sounds.tone(620 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 24][k] / 12), { at: 0.6 + k * 0.13, len: 0.09, level: 0.028, wave: 'triangle' }); }
      sounds.tone(1240, { at: 2.05, len: 0.1, level: 0.035, wave: 'square', band: 2600 });
      sounds.tone(1660, { at: 2.16, len: 0.16, level: 0.035, wave: 'square', band: 2600 });
      play.at(2.25, () => { state.step = 1; });
    };
    const jump = () => {
      fizz(one, 0.85, 0);
      play.go(0.8, (p) => { screens[0].draw(String(Math.floor(9999 * hash(Math.floor(p * 30) + 90))).padStart(4, '0').replace(/^(..)/, '$1:')); keys.forEach((k, i) => { k.on = hash(i + Math.floor(p * 22) * 11) > 0.45 ? 2.2 : 0.2; }); });
      play.at(0.85, () => { flash(0, 0); one.seen = false; burnt[0] = 1; open(one, 0); one.lid.value = 0; one.up.value = 0; lightKeys(0); });
      // An empty floor, for just too long. Then it is somewhere else, and not at its best.
      play.at(2.05, () => { flash(AWAY[0], AWAY[1], true); one.seen = true; [one.x, one.z, one.yaw] = AWAY; one.over = 1; one.lift = 0.07; });
      play.go(0.62, (p) => { one.lift = 0.07 * (1 - bounce(p)); if (p === 1) one.rock.push(1.6); }, 2.1);
      for (const [at, l] of [[0.23, 0.12], [0.45, 0.06], [0.56, 0.03]]) { sounds.thud(2.1 + at, l, 130); sounds.click(2.1 + at, l * 0.5, 2600); }
      play.at(2.35, () => { fx.smoke = 1; fx.old = 0; fx.sx = AWAY[0]; fx.sz = AWAY[1]; });
      sounds.air(5000, { at: 2.4, to: 2200, len: 1.5, level: 0.03, q: 0.6, attack: 0.2 });
      sounds.tone(420, { at: 2.95, to: 190, len: 0.5, level: 0.03, wave: 'triangle', vib: [9, 14] });
      play.at(3.6, () => { state.step = 2; });
    };
    const home = () => {
      const gaze = Math.atan2(AWAY[0], AWAY[1]);
      // It comes home before it has gone.
      play.at(0.12, () => { flash(0, 0, true); two.seen = true; two.yaw = 0; two.over = 0; two.x = 0; two.z = 0; two.lift = 0.03; two.lid.value = 0; two.lid.to = 0; two.up.value = 0; two.up.to = 0; two.rock.value = 0; screens[1].draw('-0:01'); screens[0].draw('+0:01'); });
      play.go(0.4, (p) => { two.lift = 0.03 * (1 - bounce(p)); }, 0.14);
      sounds.thud(0.3, 0.08, 150);
      // The one on its back rights itself to see who that was.
      play.go(0.55, (p) => { one.over = 1 - back(p); one.lift = 0.055 * bump(p); if (p === 1) one.rock.push(-0.9); }, 0.75);
      sounds.air(500, { at: 0.75, to: 1100, len: 0.3, level: 0.03 });
      slap(1.28);
      play.go(0.5, (p) => { one.yaw = mix(AWAY[2], gaze - Math.PI, ease(p)); }, 1.35);
      play.go(0.5, (p) => { two.yaw = (gaze) * ease(p); }, 1.1);
      sounds.air(900, { at: 1.1, to: 700, len: 0.35, level: 0.02 });
      sounds.air(900, { at: 1.4, to: 700, len: 0.35, level: 0.02 });
      // Two lids go up like eyebrows; a question, and the same question.
      play.at(1.9, () => { open(two, -1.25); lightKeys(10); });
      play.at(2.15, () => { open(one, -1.25); });
      sounds.tone(520, { at: 1.95, to: 780, len: 0.22, level: 0.04, wave: 'triangle' });
      sounds.tone(520, { at: 2.25, to: 780, len: 0.22, level: 0.04, wave: 'triangle' });
      play.at(2.75, () => { two.nod.push(9); });
      sounds.tone(700, { at: 2.75, to: 470, len: 0.18, level: 0.035, wave: 'triangle' });
      fizz(one, 0.6, 3.15);
      play.at(3.75, () => { flash(AWAY[0], AWAY[1]); one.seen = false; burnt[1] = 1; scorch[1].position.set(AWAY[0], 0.0016, AWAY[1]); });
      // What is left is it. It sits down, straightens itself and shuts its lid on the matter.
      play.go(0.7, (p) => { two.yaw = gaze * (1 - ease(p)); }, 4.45);
      play.at(5.1, () => { open(two, 0); lightKeys(0); });
      slap(5.28);
      play.at(5.95, () => {
        for (const k of ['x', 'z', 'yaw', 'over', 'lift']) one[k] = two[k];
        for (const k of ['lid', 'up', 'rock', 'nod']) { one[k].value = two[k].value; one[k].to = two[k].to; }
        one.seen = true;
        two.seen = false;
        state.step = 0;
      });
    };
    const stand = (who, t, dt) => {
      const r = who.root;
      r.visible = who.seen;
      const [lidAt, upAt, rock, nod] = [who.lid.tick(dt), who.up.tick(dt), who.rock.tick(dt), who.nod.tick(dt)];
      const j = who.shake * who.shake;
      r.position.set(who.x + 0.0016 * j * Math.sin(t * 91), mix(up, down, clamp(who.over)) + who.lift, who.z + 0.0012 * j * Math.sin(t * 77));
      r.rotation.set(nod * 0.35, who.yaw, who.over * Math.PI + rock * 0.8 + 0.05 * j * Math.sin(t * 83), 'YXZ');
      who.flap.rotation.x = Math.min(0.02, lidAt);
      who.dish.rotation.set(0.95 * upAt, state.spin, 0, 'YXZ');
      who.dish.position.y = 0.0054 + 0.0042 * clamp(upAt, 0, 1.2);
      who.mark.position.set(who.x, 0.0012, who.z);
      who.mark.rotation.y = who.yaw;
      who.mark.material.opacity = who.seen ? 0.8 * (1 - clamp(who.lift / 0.12)) : 0;
    };

    stand(one, 0, 0);
    stand(two, 0, 0);
    return {
      group: g,
      line: () => ['A wrist strap. It gets about', 'Cheap and nasty. Press on', 'It meant to do that. Bring it home?'][state.step],
      click(part, ctx) {
        if (play.busy) return;
        [wake, jump, home][state.step](ctx);
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const d = Math.min(dt, 0.1);
        state.spin += d * ((state.step === 1 ? 0.6 : 0) + 9 * (ctx?.buzz ?? 0));
        stand(one, t, d);
        stand(two, t, d);
        // Keys and figures; the pilot light quickens when somebody is waiting.
        let sum = 0;
        for (const [i, k] of keys.entries()) {
          k.on += (k.want * (0.8 + 0.2 * Math.sin(t * 1.7 + i * 2.1)) - k.on) * (1 - Math.exp(-d * 7));
          k.m.emissiveIntensity = k.on * 0.95;
          sum += k.on / 10;
        }
        glow.material.opacity = 0.16 * sum;
        const beat = Math.max(0, Math.sin(t * (ctx?.waiting ? 5 : 1.6))) ** 6;
        pilot.color.set('#FF8A3A').multiplyScalar(0.35 + 1.1 * beat);
        ember.material.opacity = 0.12 + 0.6 * beat;
        // Scorches cool from the edge in, over a dozen seconds.
        burnt.forEach((b, i) => { burnt[i] = Math.max(0, b - d / 13); scorch[i].visible = b > 0; scorch[i].material.opacity = ease(clamp(b * 1.5)) * 0.9; });
        // The flash.
        const p = fx.p;
        const bright = p < 1 ? (1 - p) ** 2 : 0;
        hoop.visible = p < 1;
        hoop.position.set(fx.x, 0.003, fx.z);
        hoop.scale.setScalar(p < 1 ? 0.06 + 0.44 * out(p) : 0.06);
        hoop.material.opacity = p < 1 ? (1 - p) ** 1.3 : 0;
        const who = fx.who;
        const sz = fx.sizzle;
        const lively = sz * (0.5 + 0.5 * hash(Math.floor(t * 40)));
        const [cx, cz] = p < 1 ? [fx.x, fx.z] : [who.x, who.z];
        ball.position.set(cx, 0.04, cz);
        core.position.set(cx, 0.04, cz);
        ball.material.opacity = clamp(bright * 1.1 + lively * 0.4);
        core.material.opacity = clamp((p < 0.45 ? 1 - p / 0.45 : 0) + lively * 0.25);
        ball.scale.setScalar(p < 1 || sz > 0 ? 0.46 : 0.05);
        core.scale.setScalar(0.1 + 0.22 * bright);
        for (let k = 0; k < N; k += 1) {
          const a = hash(k * 3.3) * TAU;
          if (p < 1) {
            const r = 0.03 + (0.07 + 0.13 * hash(k * 5.1)) * out(p);
            sparks.set(k, fx.x + Math.cos(a) * r, Math.max(0.003, 0.035 + (0.12 * hash(k * 7.7) + 0.02) * p - 0.16 * p * p), fx.z + Math.sin(a) * r, 0.007 * (1 - 0.6 * p), 1 - p);
          } else if (sz > 0) {
            const beatN = Math.floor(t * 18 + k * 0.37);
            const b = hash(beatN * 1.7 + k) * TAU;
            sparks.set(k, who.x + Math.cos(b) * 0.034, 0.008 + 0.058 * hash(beatN * 2.3 + k), who.z + Math.sin(b) * 0.041, 0.008, hash(beatN * 3.1 + k) < sz * 0.6 ? 1 : 0);
          } else sparks.set(k, 0, 0, 0, 0, 0);
        }
        sparks.done();
        // Smoke, thin and ashamed.
        fx.old += d;
        const thick = fx.old < 7 ? clamp(fx.old * 3) * (1 - ease(clamp((fx.old - 3) / 4))) : 0;
        for (let k = 0; k < M; k += 1) {
          const q = (fx.old * 0.36 + k / M) % 1;
          const sway = Math.sin(q * 6 + k * 1.3 + t * 0.8) * 0.012 * q;
          smoke.set(k, fx.sx + (hash(k) - 0.5) * 0.03 + sway, 0.055 + q * 0.17, fx.sz + (hash(k * 3) - 0.5) * 0.03 + sway * 0.6, 0.02 + 0.05 * q, thick * 0.42 * bump(q) * (fx.old * 0.36 > 1 - k / M || q < fx.old * 0.36 ? 1 : 0));
        }
        smoke.done();
      },
    };
  },
};
