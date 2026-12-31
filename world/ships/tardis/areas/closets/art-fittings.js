// The art gallery's joinery and brass, over what art.js lays out: what is carved on the panelling, the
// shell lamps low in its corners, the lights over the pictures and the plates under them, the rope's posts,
// the bench's legs; and what the corners keep: a stand of prints, the attendant's chair, a jardinière, a crate.
import { THREE, std, canvasTex } from './kit.js';

const { PI, sin, cos, abs, max, min, hypot, floor } = Math, TAU = PI * 2;
const mix = (a, b, t) => a + (b - a) * t, V = (p) => new THREE.Vector3(...p);
const hash = (n) => { const s = sin(n * 12.9898 + 4.1) * 43758.5453; return s - floor(s); };
const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n);
const tube = (points, r, segs = 12, sides = 7, shut = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(V), shut), segs, r, sides, shut);
const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", sans-serif', SERIF = 'Didot, "Bodoni 72", "Times New Roman", serif';

///////////////
// The panelling
///////////////

// Low lamps in the corners, as [wall point x, d], the way the wall faces [x, d]: a brass shell with its light
// under it, thrown down the panelling and out over the floor.
export const SHELLS = [[-4.5, 5.78, 1, 0], [7.5, 5.78, -1, 0], [7.5, 1.5, -1, 0], [-4.5, 7.05, 1, 0], [-4.5, 10.85, 1, 0], [7.5, 7.05, -1, 0], [7.5, 10.85, -1, 0], [-4.5, 12.95, 1, 0], [7.5, 12.95, -1, 0], [-4.5, 17.55, 1, 0], [5.2, 18, 0, -1]];
const SHELL_Y = 1.47;
export const shellPools = (spot) => SHELLS.map(([x, d, ox, od]) => spot([x + ox * 0.17, SHELL_Y - 0.03, -(d + od * 0.17)], [x + ox * 0.42, 0, -(d + od * 0.42)], 1.5, 1.1, 3.6));

// `panels` as art.js laid them: { x, d the middle, y, w, h, turn }, facing the room. `leaf` the walnut the
// carving is of. What is carved goes round by a rule nobody has noticed: a seal, a grille, a swag, plain.
// A leaf cut in the round: eight faces, shaded as one.
const petal = () => { const g = new THREE.OctahedronGeometry(1, 0), { position, normal } = g.attributes; for (let i = 0; i < position.count; i += 1) normal.setXYZ(i, position.getX(i) * 0.7, position.getY(i) * 0.7, position.getZ(i) * 0.7 + 0.3); return g; };
export function carve({ pile, panels, leaf, parcel, brass, glowing, plain }) {
  panels.forEach(({ x, d, y, w, h, turn }, k) => {
    const m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, -d);
    const put = (material, g, at = [0, 0, 0], roll = 0) => pile.put(material, g.rotateZ(roll).translate(...at).applyMatrix4(m), [0, 0, 0]);
    const kind = [0, 2, 3, 1, 0, 3, 2, 3, 0, 1, 2][k % 11], tall = h / 2 - 0.155, wide = w / 2 - 0.155;
    // A bead of gilt round the field.
    for (const s of [-1, 1]) { put(brass, new THREE.CylinderGeometry(0.0038, 0.0038, 2 * wide, 5, 1, true).rotateZ(PI / 2), [0, s * tall, 0.043]); put(brass, new THREE.CylinderGeometry(0.0038, 0.0038, 2 * tall, 5, 1, true), [s * wide, 0, 0.043]); }
    if (plain) return;
    // Reeds up the stile between this one and the next, tied at their middle, a boss over and under.
    const edge = w / 2 + 0.075;
    for (const u of [-0.024, 0, 0.024]) put(leaf, new THREE.CylinderGeometry(0.0125, 0.0125, h - 0.16, 6, 1, true, -PI / 2, PI), [edge + u, 0, 0.028]);
    for (const s of [-1, 1]) put(leaf, new THREE.SphereGeometry(0.036, 9, 2, 0, TAU, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.6), [edge, s * (h / 2 - 0.035), 0.028]);
    put(leaf, new THREE.CylinderGeometry(0.017, 0.017, 0.088, 6, 1, true, 0, PI).rotateZ(PI / 2).rotateY(0), [edge, 0, 0.03]);
    // Leaves turned into each corner of the field.
    if (kind !== 1) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const [a, l] of [[0.78, 0.075], [0.25, 0.055], [1.31, 0.055]]) put(parcel, petal().scale(l / 2, 0.0135, 0.011).translate(-l / 2 - 0.006, 0, 0), [sx * (wide - 0.012), sy * (tall - 0.012), 0.044], Math.atan2(sy * sin(a), sx * cos(a)));
    if (kind === 0) { // a word in the round writing, each its own
      const r = min(wide, tall) * 0.74;
      const hoop = (cx, cy, q, t) => put(parcel, new THREE.TorusGeometry(q, t, 3, q > 0.06 ? 26 : 12), [cx, cy, 0.043]);
      hoop(0, 0, r, 0.0085); hoop(0, 0, r * 0.86, 0.005);
      for (let i = 0; i < 3 + (k % 3); i += 1) { const a = k * 1.7 + i * (TAU / (3 + (k % 3))), q = r * (0.17 + 0.13 * hash(k * 5 + i)), o = r * 0.86 - q * (i % 2 ? 1 : 0.35); hoop(cos(a) * o, sin(a) * o, q, 0.0058); if (i % 2) put(parcel, petal().scale(q * 0.3, q * 0.3, q * 0.2), [cos(a) * o, sin(a) * o, 0.044]); }
      hoop(0.1 * r, -0.08 * r, r * 0.26, 0.006); put(brass, new THREE.SphereGeometry(0.011, 10, 5), [0.1 * r, -0.08 * r, 0.047]);
    }
    if (kind === 1) { // warm air: a brass grille of rings over a glow
      put(glowing, new THREE.PlaneGeometry(2 * wide - 0.05, 2 * tall - 0.05), [0, 0, 0.0412]);
      const [nx, ny] = [max(2, Math.round((2 * wide) / 0.15)), max(2, Math.round((2 * tall) / 0.15))], [sx, sy] = [(2 * wide - 0.03) / nx, (2 * tall - 0.03) / ny];
      for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) { const at = [(i - (nx - 1) / 2) * sx, (j - (ny - 1) / 2) * sy, 0.047]; put(brass, new THREE.TorusGeometry(min(sx, sy) * 0.48, 0.0056, 3, 11).scale(sx / min(sx, sy), sy / min(sx, sy), 1), at); put(brass, new THREE.PlaneGeometry(sx * 0.9, 0.0055), at, PI / 4); put(brass, new THREE.PlaneGeometry(sx * 0.9, 0.0055), at, -PI / 4); }
      for (const s of [-1, 1]) { put(brass, new THREE.BoxGeometry(2 * wide + 0.02, 0.022, 0.014), [0, s * tall, 0.047]); put(brass, new THREE.BoxGeometry(0.022, 2 * tall + 0.02, 0.014), [s * wide, 0, 0.047]); }
    }
    if (kind === 2) { // a swag of fruit and leaves let down from two rings, no two hung alike
      const sag = tall * (0.62 + 0.3 * hash(k)), n = 9;
      for (let i = 0; i <= n; i += 1) { const t = (i / n) * 2 - 1, cx = t * wide * 0.72, cy = tall * 0.52 - sag * (1 - t * t), r = 0.012 + 0.016 * (1 - t * t) * (0.7 + 0.6 * hash(i * 3 + k)), tilt = Math.atan(2 * sag * t / (wide * 0.72)); put(parcel, new THREE.SphereGeometry(r, 6, 3).scale(1, 1, 0.7), [cx, cy + 0.006 * sin(i * 5), 0.046]); for (const s of [-1, 1]) put(parcel, petal().scale(0.028, 0.01, 0.008), [cx + 0.008 * s, cy + s * (r + 0.007), 0.043], tilt + s * 0.7 + 0.3 * sin(i * 3)); }
      for (const s of [-1, 1]) { put(brass, new THREE.TorusGeometry(0.02, 0.0045, 4, 10), [s * wide * 0.74, tall * 0.55, 0.05]); for (let q = 0; q < 4; q += 1) put(parcel, petal().scale(0.0095, 0.03, 0.008), [s * wide * 0.74 + 0.012 * sin(q * 2.4), tall * 0.42 - q * 0.042, 0.043], 0.35 * (q % 2 ? 1 : -1)); }
    }
  });
}
export function shells({ pile, brass, glowing }) {
  for (const [x, d, ox, od] of SHELLS) {
    const turn = Math.atan2(ox, -od), at = (g) => g.applyMatrix4(new THREE.Matrix4().makeRotationY(turn).setPosition(x, SHELL_Y, -d)), put = (m, g) => pile.put(m, at(g), [0, 0, 0]);
    put(brass, lathe([[0, 0.012], [0.03, 0.012], [0.036, 0.006], [0.046, 0.004], [0.05, 0]].reverse(), 14).rotateX(PI / 2).translate(0, 0.02, 0.002));
    put(brass, tube([[0, 0.02, 0.01], [0, 0.03, 0.05], [0, 0.055, 0.08]], 0.007, 5, 6));
    // The shell: nine ribs fanned over the light.
    const fan = new THREE.SphereGeometry(0.105, 30, 4, 0, PI, 0, PI / 2), p = fan.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.055 * cos(a * 15) * hypot(p.getX(i), p.getZ(i)) / 0.105; p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.72, p.getZ(i) * k * 1.28); }
    fan.computeVertexNormals(); put(brass, fan.translate(0, 0, 0.008));
    put(glowing, new THREE.SphereGeometry(0.03, 10, 6).scale(1.3, 0.8, 1).translate(0, 0.012, 0.062));
  }
}

///////////////
// The pictures' lights, and their plates
///////////////

const TITLES = { gallifrey: ['GALLIFREY FALLS NO MORE', 'oil, and time, on canvas'], gold: ['THE TREE OF ALL ROADS', 'gold leaf. G. K., Vienna'], sunflowers: ['SUNFLOWERS', 'for Amy'], still: ['POCKETS, AFTER SUPPER', 'Dutch school, unsigned'], winter: ['DEEP WINTER', 'everybody in it fell over'], sunset: ['THE LAST OF THE TALL SHIPS', 'towed home, 1838'], walker: ['WALKER ABOVE THE FOG', 'he has dropped his hat'], lilies: ['POND, WITH SOMETHING BLUE', 'C. M., Giverny'], portrait: ['A GENTLEMAN, CROSS', 'sat for eleven minutes'], stars: ['A NIGHT OF STARS', 'Vincent, Saint-Rémy'], storm: ['A SHIP IN A STORM', 'she came through it'], burst: ['THE PANDORICA OPENS', 'Vincent, Arles'], dots: ['A RIVER AT DAWN', 'stand further back'], profile: ['A LORD, IN PROFILE', 'egg and gold on panel'], circles: ['SEVERAL CIRCLES', 'do not read aloud'], late: ['THE CORNER, LATE', 'one lamp lit'], wave: ['THE GREAT WAVE', 'look twice'], itself: ['THE GALLERY, JUST NOW', 'count the visitors'] };
const IDS = Object.keys(TITLES);
export const drawTitles = (pen, w, h) => {
  IDS.forEach((id, k) => {
    const [cw, ch] = [w / 2, h / 9], [x, y] = [(k % 2) * cw, floor(k / 2) * ch];
    pen.save(); pen.beginPath(); pen.rect(x, y, cw, ch); pen.clip();
    const g = pen.createLinearGradient(x, y, x + cw, y + ch); g.addColorStop(0, '#C99A4A'); g.addColorStop(0.5, '#E0B868'); g.addColorStop(1, '#B07E34'); pen.fillStyle = g; pen.fillRect(x, y, cw, ch);
    for (let q = 0; q < 140; q += 1) { pen.fillStyle = q % 2 ? 'rgba(255,244,214,0.10)' : 'rgba(70,40,10,0.10)'; pen.fillRect(x + hash(q * 3 + k) * cw, y + hash(q * 7 + k) * ch, 30 + 90 * hash(q), 1); }
    pen.strokeStyle = '#5A3A10'; pen.lineWidth = 2.5; pen.strokeRect(x + 9, y + 9, cw - 18, ch - 18);
    pen.fillStyle = '#4A2E0C'; for (const [a, b] of [[20, 20], [cw - 20, 20], [20, ch - 20], [cw - 20, ch - 20]]) { pen.beginPath(); pen.arc(x + a, y + b, 4, 0, TAU); pen.fill(); }
    pen.fillStyle = '#2C1804'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
    pen.font = '700 38px ' + SERIF; pen.fillText(TITLES[id][0], x + cw / 2, y + ch * 0.42, cw - 66);
    pen.font = 'italic 400 27px ' + SERIF; pen.fillText(TITLES[id][1], x + cw / 2, y + ch * 0.71, cw - 90);
    pen.restore();
  });
};
export function hangLight({ pile, brass, glowing, titles, plain }, { p, arm }, swell) {
  const y = p.y + p.h / 2 + p.edge, l = min(2.4, p.w * 0.66), r = l > 1.4 ? 0.050 : 0.038;
  const frame = new THREE.Matrix4().makeRotationY(p.turn).setPosition(p.at[0], 0, p.at[2]), put = (m, g) => pile.put(m, g.applyMatrix4(frame), [0, 0, 0]);
  const out = arm - 0.10, up = y + 0.105, long = new THREE.Matrix4().makeRotationZ(PI / 2);
  // Its trough, the lips turned back on themselves; a stepped cap and a button at each end; the lit tube in it.
  const section = [], a0 = -0.42 * PI, a1 = 0.9 * PI;
  for (let i = 0; i <= 16; i += 1) { const a = mix(a0, a1, i / 16); section.push([r * sin(a), r * cos(a)]); }
  const shell = new THREE.CylinderGeometry(r, r, l, plain ? 10 : 22, 1, true, a0, a1 - a0).applyMatrix4(long);
  put(brass, shell.translate(0, up, out));
  for (const a of [a0, a1]) put(brass, new THREE.CylinderGeometry(0.0055, 0.0055, l, 7, 1, true).rotateZ(PI / 2).translate(0, up + r * sin(a), out + r * cos(a)));
  for (const s of [-1, 1]) put(brass, lathe([[0, 0.03], [0.01, 0.022], [r * 0.55, 0.014], [r * 0.62, 0.006], [r * 1.03, 0.004], [r * 1.05, -0.012]].reverse(), plain ? 8 : 11).rotateZ(-s * PI / 2).translate(s * l / 2, up, out));
  put(glowing, new THREE.CylinderGeometry(r * 0.36, r * 0.36, l * 0.95, 9, 1, true).rotateZ(PI / 2).translate(0, up - 0.013, out - 0.008));
  if (!plain) for (let k = 0, n = Math.round(l / 0.16); k < n; k += 1) put(brass, new THREE.CylinderGeometry(r * 1.02, r * 1.02, 0.008, 8, 1, true, 0.05 * PI, 0.62 * PI).rotateZ(PI / 2).translate(-l / 2 + ((k + 0.5) * l) / n, up, out));
  // Swan necks from a rose on the frame, a knuckle where each takes hold.
  for (const s of l > 0.9 ? [-0.30, 0.30] : [0]) {
    put(brass, tube([[s * l, y - 0.02, 0.03], [s * l, y + 0.10, 0.07], [s * l, y + 0.205, arm * 0.45], [s * l, y + 0.185, arm * 0.7], [s * l, up + r * 0.9, out]], 0.0085, plain ? 6 : 10, plain ? 4 : 6));
    put(brass, lathe([[0.034, 0], [0.032, 0.007], [0.018, 0.012], [0.0, 0.024]], 12).rotateX(PI / 2).translate(s * l, y - 0.015, 0.02));
    put(brass, new THREE.SphereGeometry(0.0165, 8, 5).translate(s * l, up + r * 0.9, out));
    put(brass, new THREE.CylinderGeometry(0.003, 0.003, 0.055, 6).rotateZ(PI / 2).translate(s * l + 0.02, up + r * 0.9, out));
  }
  // The plate, screwed to the silk under it.
  const k = IDS.indexOf(p.id);
  if (k < 0 || p.id === 'canal') return;
  const wide = p.w > 2 ? 0.34 : 0.27, high = wide * 0.29, g = new THREE.PlaneGeometry(wide, high), uv = g.attributes.uv, py = p.y - p.h / 2 - p.edge - 0.105 - (swell ? 0.07 : 0);
  for (let i = 0; i < 4; i += 1) uv.setXY(i, ((k % 2) + uv.getX(i)) / 2, 1 - (floor(k / 2) + 1 - uv.getY(i)) / 9);
  put(titles, g.translate(0, py, 0.0125));
  put(brass, new THREE.BoxGeometry(wide + 0.014, high + 0.014, 0.008).translate(0, py, 0.007));
}

///////////////
// Rope, bench and corners
///////////////

export function roped({ pile, brass, under, cord, gold }, { d, x: posts }) {
  for (const x of posts) {
    pile.put(brass, lathe([[0.158, 0], [0.162, 0.008], [0.158, 0.02], [0.14, 0.026], [0.136, 0.034], [0.09, 0.046], [0.05, 0.07], [0.036, 0.078], [0.036, 0.088], [0.026, 0.094], [0.0235, 0.11]], 26), [x, 0, -d]);
    const shaft = new THREE.CylinderGeometry(0.019, 0.0225, 0.66, 24, 1, true), p = shaft.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 - 0.09 * (0.5 + 0.5 * cos(a * 8)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    shaft.computeVertexNormals(); pile.put(brass, shaft, [x, 0.44, -d]);
    pile.put(brass, lathe([[0.024, 0.768], [0.031, 0.776], [0.024, 0.786], [0.021, 0.80], [0.034, 0.82], [0.036, 0.832], [0.021, 0.85], [0.02, 0.875], [0.031, 0.885], [0.031, 0.925], [0.02, 0.935], [0.016, 0.95], [0.03, 0.962], [0.041, 0.985], [0.043, 1.0], [0.036, 1.022], [0.016, 1.038], [0.011, 1.05], [0.0, 1.056]], 16), [x, 0, -d]);
    under.put(x, -d, 0.55, 0.55); under.put(x, -d, 0.38, 0.38);
  }
  for (let k = 0; k < posts.length - 1; k += 1) {
    const [a, b] = [posts[k] + 0.075, posts[k + 1] - 0.075], sag = 0.25 + 0.07 * hash(k * 5 + 2);
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return V([mix(a, b, t), 0.895 - sag * (Math.cosh(1) - Math.cosh(t * 2 - 1)) / (Math.cosh(1) - 1), -d + 0.012 * sin(t * 5 + k)]); }));
    // Three strands laid up together, and a gold thread in the lay.
    for (let s = 0; s < 4; s += 1) { const n = 56, points = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, q = line.getPointAt(t), w = line.getTangentAt(t), up = new THREE.Vector3(-w.y, w.x, 0), c = t * 50 + (s < 3 ? (s / 3) * TAU : 0.5), r = s < 3 ? 0.0115 : 0.0195; return q.addScaledVector(up, r * cos(c)).add(new THREE.Vector3(0, 0, r * sin(c))); }); pile.put(s < 3 ? cord : gold, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), n + 6, s < 3 ? 0.0125 : 0.0032, s < 3 ? 5 : 3), [0, 0, 0]); }
    for (const [end, s] of [[a, -1], [b, 1]]) { const q = line.getPointAt(s < 0 ? 0 : 1), w = line.getTangentAt(s < 0 ? 0.01 : 0.99).multiplyScalar(-s), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), w)); pile.put(brass, lathe([[0.029, 0], [0.032, 0.006], [0.028, 0.014], [0.03, 0.05], [0.02, 0.064], [0.009, 0.07], [0.0, 0.071]].map(([r, y]) => [r, -y]).reverse(), 18), q.toArray(), [e.x, e.y, e.z]); pile.put(brass, new THREE.TorusGeometry(0.0165, 0.0045, 7, 18), [end + s * 0.043, 0.905, -d], [0, 0, 0]); }
  }
}
// The bench under its cushion: a carved apron, eight reeded legs on brass castors, a rail between them, a cord sewn round.
export function benched({ pile, polished, brass, under, gold }, { x, d }, [hx, hz, top]) {
  const z = -d;
  pile.put(gold, tube(Array.from({ length: 40 }, (_, k) => { const a = (k / 40) * TAU, e = (v) => Math.sign(v) * abs(v) ** 0.16; return [x + e(cos(a)) * (hx + 0.002), top - 0.006, z + e(sin(a)) * (hz + 0.002)]; }), 0.0085, 90, 5, true), [0, 0, 0]);
  const board = (long, turn, at) => { const g = new THREE.Shape(); const n = Math.round(long / 0.3); g.moveTo(-long / 2, 0.045); g.lineTo(long / 2, 0.045); g.lineTo(long / 2, -0.05); for (let k = n; k > 0; k -= 1) { const [q, w] = [-long / 2 + ((k - 0.5) * long) / n, long / n]; g.quadraticCurveTo(q + w * 0.25, -0.012, q, -0.03 - 0.014 * (k % 2)); g.quadraticCurveTo(q - w * 0.25, -0.012, q - w / 2, -0.05); } g.closePath(); pile.put(polished, new THREE.ExtrudeGeometry(g, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.011), at, [0, turn, 0]); for (let k = 0; k < n; k += 1) pile.put(polished, new THREE.SphereGeometry(1, 10, 5), [at[0] + cos(turn) * (-long / 2 + ((k + 0.5) * long) / n), at[1] + 0.008, at[2] - sin(turn) * (-long / 2 + ((k + 0.5) * long) / n) + (abs(sin(turn)) < 0.5 ? Math.sign(at[2] - z) * 0.013 : 0)], [0, turn, 0], [0.045, 0.02, 0.009]); };
  for (const s of [-1, 1]) { board(hx * 2 - 0.02, 0, [x, top - 0.062, z + s * (hz - 0.004)]); board(hz * 2 - 0.05, PI / 2, [x + s * (hx - 0.004), top - 0.062, z]); }
  const leg = lathe([[0.012, 0.05], [0.02, 0.058], [0.021, 0.075], [0.014, 0.085], [0.017, 0.11], [0.026, 0.25], [0.029, 0.275], [0.018, 0.288], [0.034, 0.305], [0.036, 0.32], [0.02, 0.335], [0.031, 0.35], [0.031, 0.41]], 14);
  for (const s of [-1, 1]) for (const l of [-0.84, -0.28, 0.28, 0.84]) {
    const at = [x + l, 0, z + s * (hz - 0.05)];
    pile.put(polished, leg, at); pile.put(brass, lathe([[0.022, 0.046], [0.024, 0.052], [0.02, 0.07], [0.021, 0.074]], 16), at);
    pile.put(brass, new THREE.TorusGeometry(0.0155, 0.0095, 6, 12), [at[0] + 0.006, 0.025, at[2]], [0, 0.4 * l, 0]); pile.put(brass, new THREE.CylinderGeometry(0.004, 0.004, 0.024, 6).rotateX(PI / 2), [at[0] + 0.006, 0.025, at[2]]);
    under.put(at[0], at[2], 0.18, 0.18);
  }
  for (const l of [-0.84, 0.84]) pile.put(polished, lathe([[0.008, -0.19], [0.014, -0.15], [0.01, -0.1], [0.02, -0.02], [0.02, 0.02], [0.01, 0.1], [0.014, 0.15], [0.008, 0.19]], 14).rotateX(PI / 2), [x + l, 0.265, z]);
  pile.put(polished, lathe([[0.008, -0.84], [0.015, -0.7], [0.011, -0.3], [0.024, -0.03], [0.024, 0.03], [0.011, 0.3], [0.015, 0.7], [0.008, 0.84]], 14).rotateZ(PI / 2), [x, 0.265, z]);
  under.put(x, z, 2.4, 0.95);
}

// The four corners' things. Each stands in its block (plan.js FURNISHED).
export function corners({ pile, light, polished, brass, velvet, under, gilt, dark }) {
  const tone = (color, o = {}) => light(std(color, { rough: 0.7, flat: false, ...o })), both = { side: THREE.DoubleSide };
  const box = (m, w, h, l, at, turn) => pile.put(m, new THREE.BoxGeometry(w, h, l), at, turn), rod = (m, a, b, r, n = 8) => pile.put(m, tube([a, [0, 1, 2].map((k) => (a[k] + b[k]) / 2), b], r, 2, n), [0, 0, 0]);
  { // A walnut stand of prints, too many in it, one pulled half out to be looked at.
    const [x, z] = [-3.75, -11.4], n = 7;
    for (const s of [-1, 1]) { for (const e of [-0.5, 0.5]) { rod(polished, [x + e, 0.02, z + s * 0.24], [x + e, 0.92, z - s * 0.13], 0.017, 10); } for (let k = 0; k < n; k += 1) { const u = -0.5 + (k + 0.5) / n; rod(polished, [x + u, 0.36, z + s * 0.10], [x + u, 0.88, z + s * 0.24], 0.0085, 6); } for (const [y, o] of [[0.36, 0.10], [0.88, 0.24]]) rod(polished, [x - 0.54, y, z + s * o], [x + 0.54, y, z + s * o], 0.0145, 10); for (const e of [-0.54, 0.54]) pile.put(brass, new THREE.SphereGeometry(0.021, 12, 8), [x + e, 0.88, z + s * 0.24]); }
    rod(polished, [x - 0.5, 0.15, z], [x + 0.5, 0.15, z], 0.013, 10);
    for (const e of [-0.5, 0.5]) pile.put(brass, new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14).rotateZ(PI / 2), [x + e * 1.04, 0.47, z + 0.055]);
    const studies = canvasTex(1024, 512, (pen, w, h) => {
      for (let k = 0; k < 2; k += 1) { const ox = k * 512; pen.fillStyle = ['#DCCBA4', '#D2C4A0'][k]; pen.fillRect(ox, 0, 512, h); for (let q = 0; q < 260; q += 1) { pen.fillStyle = q % 2 ? 'rgba(110,76,36,0.06)' : 'rgba(255,248,226,0.1)'; pen.fillRect(ox + hash(q * 3 + k) * 512, hash(q * 7) * h, 3 + 26 * hash(q), 2); } }
      const line = (color, wide, points) => { pen.strokeStyle = color; pen.lineWidth = wide; pen.beginPath(); points.forEach(([a, b], i) => (i ? pen.lineTo(a, b) : pen.moveTo(a, b))); pen.stroke(); };
      const red = (a) => 'rgba(130,50,26,' + a + ')';
      // A wing, feather by feather, drawn by somebody who did not dare look round.
      for (let f = 0; f < 26; f += 1) { const t = f / 25, bx = 110 + 220 * t, by = 170 - 80 * sin(t * PI * 0.8), l = 120 + 190 * sin(0.4 + t * 2), a = 1.95 - t * 0.95; for (let q = 0; q < 5; q += 1) line(red(0.28 + 0.3 * hash(f + q)), 1.4, [[bx + q * 2, by], [bx + cos(a) * l * 0.5 + q * 3.5 + 7, by + sin(a) * l * 0.5], [bx + cos(a + 0.12) * l, by + sin(a + 0.12) * l]]); line(red(0.7), 2.2, [[bx, by], [bx + cos(a) * l * 0.5 + 9, by + sin(a) * l * 0.5], [bx + cos(a + 0.12) * l, by + sin(a + 0.12) * l]]); }
      pen.fillStyle = red(0.85); pen.font = 'italic 400 28px ' + SERIF; pen.fillText('she had moved', 52, 474);
      // A plan of rings, measured and measured again.
      for (const [r, a] of [[180, 0.8], [168, 0.5], [120, 0.7], [64, 0.8], [22, 0.9]]) { pen.strokeStyle = 'rgba(40,44,70,' + a + ')'; pen.lineWidth = 2; pen.beginPath(); pen.arc(768, 240, r, 0, TAU); pen.stroke(); }
      for (let q = 0; q < 6; q += 1) { const a = q * 1.047 + 0.2; line('rgba(40,44,70,0.6)', 1.6, [[768 + cos(a) * 64, 240 + sin(a) * 64], [768 + cos(a) * 180, 240 + sin(a) * 180]]); pen.beginPath(); pen.arc(768 + cos(a) * 144, 240 + sin(a) * 144, 21, 0, TAU); pen.stroke(); }
      pen.fillStyle = 'rgba(40,44,70,0.85)'; pen.fillText('six pilots; one of me', 640, 474);
    });
    const paper = tone('#FFFFFF', { rough: 0.85, ...both }); paper.map = studies;
    for (let k = 0; k < 8; k += 1) { const g = new THREE.PlaneGeometry(0.66 + 0.16 * hash(k), 0.52, 6, 1), uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { uv.setX(i, ((k % 2) + uv.getX(i)) / 2); p.setZ(i, 0.014 * sin(p.getX(i) * 7 + k)); } g.computeVertexNormals(); const o = mix(0.16, -0.15, k / 7); pile.put(paper, g, [x + 0.14 * (hash(k * 5) - 0.5), 0.70 + (k === 0 ? 0.13 : 0.05 * hash(k * 3)), z + o], [-0.26 * (o / 0.16), 0.02 * sin(k * 3), 0.05 * (hash(k * 7) - 0.5)]); }
    under.put(x, z, 1.6, 0.95); under.put(x, z, 1.2, 0.62);
  }
  { // The attendant's chair, his cap on it, a note, a torch, a flask; he will be back.
    const [x, z] = [6.92, -11.36], turn = -0.32, m = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z), put = (mat, g) => pile.put(mat, g.applyMatrix4(m), [0, 0, 0]);
    const leg = lathe([[0.012, 0], [0.021, 0.02], [0.014, 0.05], [0.02, 0.2], [0.028, 0.32], [0.018, 0.34], [0.03, 0.365], [0.024, 0.44]], 16);
    for (const s of [-1, 1]) { put(polished, leg.clone().translate(s * 0.21, 0, 0.19)); put(polished, tube([[s * 0.2, 0, -0.23], [s * 0.2, 0.44, -0.19], [s * 0.2, 0.8, -0.215], [s * 0.19, 1.12, -0.27]], 0.019, 14, 9)); put(brass, new THREE.SphereGeometry(0.022, 12, 8).translate(s * 0.19, 1.135, -0.273)); put(polished, tube([[s * 0.21, 0.2, 0.19], [s * 0.2, 0.2, -0.2]], 0.011, 3, 8)); }
    put(polished, tube([[-0.21, 0.24, 0.19], [0.21, 0.24, 0.19]], 0.011, 3, 8));
    for (const [y, h, bow] of [[0.68, 0.05, 0.03], [0.86, 0.06, 0.035], [1.05, 0.1, 0.04]]) { const g = new THREE.BoxGeometry(0.37, h, 0.016, 10, 2, 1), p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const t = p.getX(i) / 0.185; p.setZ(i, p.getZ(i) - bow * (1 - t * t)); if (y > 1 && p.getY(i) > 0) p.setY(i, p.getY(i) + 0.03 * (1 - t * t)); } g.computeVertexNormals(); put(polished, g.translate(0, y, -0.2 - (y - 0.44) * 0.1)); }
    put(polished, new THREE.BoxGeometry(0.47, 0.055, 0.45).translate(0, 0.44, 0));
    const seat = new THREE.SphereGeometry(1, 28, 10, 0, TAU, 0, PI / 2), p = seat.attributes.position; for (let i = 0; i < p.count; i += 1) { const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], r = hypot(a, c) || 1, q = max(abs(a), abs(c)) / r || 1; p.setXYZ(i, (a / q) * 0.222, 0.055 * b ** 0.7, (c / q) * 0.212); } seat.computeVertexNormals(); seat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.95), 3)); const sat = tone('#6E1220', { rough: 0.9 }); put(sat, seat.translate(0, 0.468, 0.005));
    for (let k = 0; k < 26; k += 1) { const s = floor(k / 9), t = (k % 9) / 8 - 0.5; const at = s === 0 ? [t * 0.44, 0.46, 0.229] : s === 1 ? [-0.238, 0.46, t * 0.42] : [0.238, 0.46, t * 0.42]; put(brass, new THREE.SphereGeometry(0.007, 7, 4).translate(...at)); }
    const navy = tone('#141A2C', { rough: 0.85 }), shine1 = tone('#0A0A0C', { rough: 0.12, ...both });
    put(navy, lathe([[0.0, 0.10], [0.115, 0.098], [0.13, 0.085], [0.122, 0.07], [0.098, 0.05], [0.096, 0.0]].reverse(), 36).scale(1, 1, 1.12).rotateX(-0.1).translate(-0.03, 0.53, 0.0));
    put(brass, new THREE.CylinderGeometry(0.0985, 0.0985, 0.008, 36, 1, true).scale(1, 1, 1.12).rotateX(-0.1).translate(-0.03, 0.55, 0.0)); put(brass, lathe([[0.02, 0], [0.018, 0.004], [0, 0.007]], 12).rotateX(PI / 2).translate(-0.03, 0.572, 0.113));
    put(shine1, (() => { const g = new THREE.RingGeometry(0.096, 0.158, 26, 3, PI + 0.35, PI - 0.7).rotateX(-PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i += 1) { const r = hypot(q.getX(i), q.getZ(i)); q.setY(i, -0.35 * (r - 0.096)); q.setZ(i, q.getZ(i) * 1.12); } g.computeVertexNormals(); return g; })().translate(-0.03, 0.528, 0.0));
    const note = canvasTex(256, 160, (pen, w, h) => { pen.fillStyle = '#EFE6CC'; pen.fillRect(0, 0, w, h); pen.fillStyle = '#22203A'; pen.textAlign = 'center'; pen.font = '700 32px "Bradley Hand", "Segoe Script", cursive'; pen.fillText('Back in 5 mins.', w / 2, 58, w - 24); pen.font = '700 25px "Bradley Hand", "Segoe Script", cursive'; pen.fillText('(Do keep an eye on her.)', w / 2, 108, w - 24); });
    const slip = tone('#FFFFFF', { rough: 0.85, ...both }); slip.map = note; put(slip, new THREE.PlaneGeometry(0.17, 0.106).rotateX(-0.12).translate(0, 1.062, -0.232));
    put(tone('#2A5A3A', { rough: 0.3, metal: 0.3 }), lathe([[0, 0], [0.04, 0], [0.042, 0.01], [0.042, 0.19], [0.032, 0.21], [0.03, 0.215]], 24).translate(-0.38, 0, 0.1)); put(brass, lathe([[0.034, 0.21], [0.036, 0.22], [0.034, 0.27], [0, 0.275]], 24).translate(-0.38, 0, 0.1));
    put(dark, new THREE.CylinderGeometry(0.018, 0.018, 0.15, 16).rotateZ(PI / 2).translate(0.09, 0.545, 0.1)); put(brass, lathe([[0.019, 0], [0.03, 0.025], [0.032, 0.045], [0.027, 0.046], [0, 0.04]], 20).rotateZ(-PI / 2).translate(0.16, 0.545, 0.1));
    under.put(x, z, 0.95, 0.95, turn); under.put(x - 0.38, z + 0.1, 0.25, 0.25);
  }
  { // A jardinière on its stand by the way in, and an aspidistra that has outlived four empires.
    const [x, z] = [7.0, -0.98], glaze = tone('#1E5A5E', { rough: 0.1 }), soil = tone('#1A110A', { rough: 1 });
    pile.put(polished, lathe([[0, 0.40], [0.17, 0.4], [0.175, 0.39], [0.16, 0.375], [0.05, 0.36], [0.035, 0.3], [0.055, 0.22], [0.03, 0.14], [0.06, 0.08], [0.0, 0.07]].reverse(), 32), [x, 0, z]);
    for (let k = 0; k < 3; k += 1) { const a = k * 2.094 + 0.5; pile.put(polished, tube([[0, 0.12, 0], [sin(a) * 0.1, 0.1, cos(a) * 0.1], [sin(a) * 0.17, 0.02, cos(a) * 0.17], [sin(a) * 0.205, 0.018, cos(a) * 0.205]], 0.017, 12, 8), [x, 0, z]); }
    const pot = new THREE.LatheGeometry([[0.09, 0], [0.115, 0.01], [0.105, 0.03], [0.15, 0.09], [0.178, 0.16], [0.172, 0.21], [0.15, 0.24], [0.168, 0.262], [0.172, 0.275], [0.155, 0.28], [0.14, 0.25]].map(([r, y]) => new THREE.Vector2(r, y)), 42), p = pot.attributes.position; for (let i = 0; i < p.count; i += 1) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = 1 + 0.045 * abs(cos(a * 7)) * sin(PI * min(1, y / 0.23)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } pot.computeVertexNormals(); pile.put(glaze, pot, [x, 0.4, z]); pile.put(brass, new THREE.TorusGeometry(0.152, 0.005, 6, 40).rotateX(PI / 2), [x, 0.641, z]); pile.put(soil, new THREE.CircleGeometry(0.148, 24).rotateX(-PI / 2), [x, 0.655, z]);
    const blade = canvasTex(64, 256, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, w, 0); for (const [t, c] of [[0, '#4A6E34'], [0.46, '#2E5426'], [0.5, '#86A058'], [0.54, '#2E5426'], [1, '#446A30']]) g.addColorStop(t, c); pen.fillStyle = g; pen.fillRect(0, 0, w, h); for (let k = 0; k < 14; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(160,190,110,0.28)' : 'rgba(14,34,10,0.35)'; pen.lineWidth = 1.4; pen.beginPath(); pen.moveTo(w / 2 + (k - 7) * 1.2, h); pen.quadraticCurveTo(w / 2 + (k - 7) * 7, h * 0.4, w / 2 + (k - 7) * 2, 0); pen.stroke(); } });
    const leaves = tone('#FFFFFF', { rough: 0.32, ...both }); leaves.map = blade;
    for (let k = 0; k < 17; k += 1) {
      const a = k * 2.4 + 0.3, long = (0.5 + 0.22 * hash(k * 3)) * (cos(a) < -0.2 ? 0.62 : 1), lean = 0.35 + 0.75 * hash(k * 7), wide = 0.05 + 0.014 * hash(k), n = 9, position = [], uv = [], index = [], toward = [sin(a) * (x + sin(a) * 0.4 > 7.35 ? 0.35 : 1), cos(a) * (z + cos(a) * 0.4 > -0.62 ? 0.4 : 1)];
      for (let i = 0; i <= n; i += 1) { const t = i / n, out = long * (0.16 * t + lean * 0.62 * t * t * t), up = long * (t - 0.42 * lean * t ** 3), w = wide * (t < 0.3 ? 0.14 + 0.25 * (t / 0.3) ** 3 : sin(PI * min(1, (t - 0.3) / 0.7) ** 0.72) ** 0.8 + 0.1 * (1 - t)); for (const s of [-1, 0, 1]) { position.push(x + toward[0] * (0.03 + out) + s * w * cos(a), 0.65 + up - (s ? 0 : 0.012 * sin(t * PI)), z + toward[1] * (0.03 + out) - s * w * sin(a)); uv.push(0.5 + s * 0.5, t); } if (i < n) for (const s of [0, 1]) { const q = i * 3 + s; index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); pile.put(leaves, g, [0, 0, 0]);
    }
    under.put(x, z, 1.0, 1.0); under.put(x, z, 0.6, 0.6);
  }
  { // A crate just come, or about to go: its lid off, straw, the corner of something in a gold frame.
    const [x, z] = [6.86, -17.36], w = 0.84, l = 0.62, h = 0.7, turn = 0.0, deal = tone('#8A6638', { rough: 0.85 }), pale = tone('#A07A48', { rough: 0.85 }), straw = tone('#C8A24E', { rough: 0.95 }), nail = tone('#5E5E60', { rough: 0.35, metal: 0.8 });
    const at = (a, b, c) => [x + a, b, z + c];
    for (const s of [-1, 1]) { for (let k = 0; k < 4; k += 1) { const y = 0.09 + k * 0.172, m = (k + s) % 2 ? deal : pale; box(m, w, 0.155 + 0.008 * hash(k + s), 0.02, at(0, y, s * l / 2), [0, turn, 0.004 * sin(k * 3 + s)]); box(m, 0.02, 0.155, l - 0.02, at(s * (w / 2 - 0.01), y, 0)); for (const u of [-1, 1]) for (const v of [-0.04, 0.04]) pile.put(nail, new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 7).rotateX(PI / 2), at(u * (w / 2 - 0.045), y + v, s * (l / 2 + 0.034))); } for (const u of [-1, 1]) box(pale, 0.07, h + 0.02, 0.022, at(u * (w / 2 - 0.045), h / 2, s * (l / 2 + 0.02))); }
    pile.put(pale, new THREE.BoxGeometry(0.075, 0.96, 0.02), at(0, h / 2 - 0.01, l / 2 + 0.018), [0, 0, 0.86]);
    pile.put(straw, new THREE.PlaneGeometry(w - 0.04, l - 0.04).rotateX(-PI / 2), at(0, h - 0.1, 0));
    for (let k = 0; k < 110; k += 1) { const [a, b, t, q] = [hash(k * 3) - 0.5, hash(k * 5) - 0.5, hash(k * 7) * TAU, 0.05 + 0.09 * hash(k * 11)], over = k % 11 === 0, p0 = at(a * (w - 0.08), h - 0.09 + 0.05 * hash(k), b * (l - 0.08)), end = over ? at(a * 0.7, h - 0.02 - 0.16 * hash(k * 2), l / 2 + 0.04 + 0.03 * hash(k * 9)) : [p0[0] + cos(t) * q, p0[1] + 0.02 + 0.05 * hash(k * 13), p0[2] + sin(t) * q]; pile.put(straw, tube([p0, [(p0[0] + end[0]) / 2, max(p0[1], end[1]) + 0.03, (p0[2] + end[2]) / 2], end], 0.0024, 3, 3), [0, 0, 0]); }
    const slab = (g) => g.rotateY(0.08).rotateX(-0.2).rotateZ(0.09).translate(x - 0.05, h - 0.02, z - 0.06);
    pile.put(gilt, slab(new THREE.BoxGeometry(0.62, 0.075, 0.055).translate(0, 0.29, 0)), [0, 0, 0]); for (const s of [-1, 1]) pile.put(gilt, slab(new THREE.BoxGeometry(0.075, 0.6, 0.055).translate(s * 0.29, 0.02, 0)), [0, 0, 0]);
    for (let k = 0; k < 13; k += 1) pile.put(gilt, slab(new THREE.SphereGeometry(0.016, 8, 5).translate(-0.27 + k * 0.045, 0.262, 0.026)), [0, 0, 0]);
    const seen = canvasTex(256, 128, (pen, W, H) => { const g = pen.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#C8B478'); g.addColorStop(1, '#6A6A44'); pen.fillStyle = g; pen.fillRect(0, 0, W, H); for (let k = 0; k < 300; k += 1) { pen.strokeStyle = ['rgba(90,80,40,0.3)', 'rgba(230,210,150,0.3)'][k % 2]; pen.lineWidth = 3; const [a, b] = [hash(k * 3) * W, hash(k * 7) * H]; pen.beginPath(); pen.moveTo(a, b); pen.lineTo(a + 14, b + 3 * sin(k)); pen.stroke(); } pen.fillStyle = '#2E1E14'; pen.beginPath(); pen.ellipse(W * 0.5, H * 0.98, 44, 60, 0, 0, TAU); pen.fill(); pen.fillStyle = '#D8AC74'; pen.beginPath(); pen.ellipse(W * 0.5, H * 1.02, 26, 42, 0, 0, TAU); pen.fill(); pen.strokeStyle = 'rgba(40,24,12,0.4)'; pen.lineWidth = 1; for (let k = 0; k < 20; k += 1) { pen.beginPath(); pen.moveTo(hash(k) * W, 0); pen.lineTo(hash(k * 3) * W, H); pen.stroke(); } });
    const art = tone('#FFFFFF', { rough: 0.35 }); art.map = seen; pile.put(art, slab(new THREE.PlaneGeometry(0.51, 0.26).translate(0, 0.13, 0.012)), [0, 0, 0]);
    const words = canvasTex(512, 256, (pen, W, H) => { pen.clearRect(0, 0, W, H); pen.fillStyle = 'rgba(28,16,8,0.86)'; pen.textAlign = 'center'; pen.font = '700 74px Impact, "Arial Narrow", sans-serif'; pen.fillText('RETURN TO PARIS', W / 2, 96, W - 40); pen.font = '700 44px Impact, "Arial Narrow", sans-serif'; pen.fillText('ONE OF SEVEN   THIS WAY UP', W / 2, 168, W - 60); pen.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 500; k += 1) { pen.fillStyle = 'rgba(0,0,0,0.6)'; pen.fillRect(hash(k * 3) * W, hash(k * 5) * H, 1 + 4 * hash(k), 2); } });
    const ink = std('#FFFFFF', { rough: 0.9, flat: false, opacity: 1 }); ink.map = words; ink.depthWrite = false; light(ink); pile.put(ink, new THREE.PlaneGeometry(0.6, 0.3), at(0, 0.37, l / 2 + 0.0125));
    pile.put(deal, new THREE.BoxGeometry(0.8, 0.02, 0.6), at(0, 0.42, -l / 2 - 0.09 + 0.02), [1.42, 0, 0]);
    pile.put(nail, tube([[0.2, 0.0, 0.0], [0.2, 0.0, 0.02], [0.02, 0.0, 0.0], [-0.17, 0.0, 0.01], [-0.21, 0.025, 0.015]], 0.0085, 18, 7), at(0.1, 0.715, l / 2 - 0.02), [0, 0.1, 0]);
    under.put(x, z, 1.5, 1.3); under.put(x, z, 1.1, 0.9);
  }
}
