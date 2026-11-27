// The Walker's port boarding stand and the Great Fox service bay (frames 08, 18, 21–22).
// The scissor chassis supports the cantilever from outboard. Only the portal shroud
// and the padded sill shoe hang from its inner end. All of it stays on the deck.
import { THREE, std, place, glow, sign, canvasTex, text, fitFont } from '../../../storyboard/rig.js';
import { ground, hinge } from '../stock.js';
import { FACE, PAL, batch, hash, lit } from './kit.js';
import { DECK, STAND, STAIR, LIFT, DRESS, SKIN, THRESHOLD, WALKER_FEET, WALKER_RISE } from './plan.js';

const materials = () => ({
  green: std(PAL.liftGreen, { rough: 0.7 }),
  arm: std('#254E2D', { rough: 0.68 }),
  silver: std('#B3BEC9', { rough: 0.61, metal: 0.14 }),
  wall: std('#A3B5C5', { rough: 0.74 }),
  grey: std('#667584', { rough: 0.78 }),
  dark: std('#303B49', { rough: 0.85 }),
  rubber: std('#20262F', { rough: 0.94 }),
  warn: std('#E9C433', { rough: 0.7 }),
  ivory: std('#D5DEE4', { rough: 0.55, metal: 0.1, flat: false }),
  gold: std('#BE9645', { rough: 0.55, metal: 0.17 }),
  bronze: std('#8C754C', { rough: 0.68 }),
  lens: lit('#D6F1FF'),
});

const box = (kit, material, w, h, d, x, y, z, yaw = 0, pitch = 0) =>
  kit.add(new THREE.BoxGeometry(w, h, d), material, x, y, z, yaw, pitch);
const wheel = (kit, mat, x, y, z, r, deep, yaw = 0) =>
  kit.add(new THREE.CylinderGeometry(r, r, deep, 5), mat, x, y, z, yaw, 0, Math.PI / 2);
const mid = (a, b) => (a + b) / 2;

export function podY(x, z) {
  const end = SKIN.length - 1;
  const atZ = Math.min(SKIN[end][0], Math.max(SKIN[0][0], z));
  const i = Math.max(1, SKIN.findIndex((row) => row[0] >= atZ));
  const [a, b] = [SKIN[i - 1], SKIN[i]];
  const k = (atZ - a[0]) / (b[0] - a[0]);
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  const [sx, sy, tx, ty] = [at(5), at(6), at(7), at(8)];
  return WALKER_RISE + (x <= tx ? ty : ty + ((x - tx) * (sy - ty)) / (sx - tx));
}

function cartPoint({ at, turn }, [x, y, z]) {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + x * c + z * s, y, at[1] - x * s + z * c];
}
export const onCart = (at) => cartPoint(DRESS.cart, at);
export const PORT = { from: [0.55, 0.30, -0.24], to: [0.66, 0.30, -0.24] };

// Paired scissor arms, cross pins, saddle and hydraulic ram. The same chassis carries
// the two low work stands, with their saddles parked at different heights.
function scissors(kit, m, { x0, x1, z0, z1, chassis, under, stages }, casters) {
  const [cx, cz] = [mid(x0, x1), mid(z0, z1)];
  const [width, depth] = [x1 - x0, z1 - z0];
  box(kit, m.dark, width, chassis - 0.10, depth, cx, mid(chassis, 0.10), cz);
  box(kit, m.green, width + 0.06, 0.065, depth + 0.06, cx, chassis, cz);
  const [xa, xb] = [x0 + 0.11, x1 - 0.11];
  if (casters) {
    for (const x of [xa, xb]) for (const z of [z0 + 0.09, z1 - 0.09]) wheel(kit, m.rubber, x, 0.073, z, 0.073, 0.065);
  }
  const low = chassis + 0.045;
  const step = (under - low) / stages;
  const pin = (x, y) => kit.add(new THREE.CylinderGeometry(0.043, 0.043, depth + 0.025, 5, 1, true), m.silver, x, y, cz, 0, Math.PI / 2);
  for (let i = 0; i < stages; i += 1) {
    const [ya, yb] = [low + i * step, low + (i + 1) * step];
    for (const z of [z0 + 0.035, z1 - 0.035]) {
      kit.bar([xa, ya, z - 0.015], [xb, yb, z - 0.015], 0.065, 0.086, m.green, 0.065);
      kit.bar([xb, ya, z + 0.015], [xa, yb, z + 0.015], 0.055, 0.081, m.arm, 0.06);
    }
    pin(cx, mid(ya, yb));
  }
  if (casters) {
    pin(xa, low);
    pin(xb, under);
    const piston = [mid(xa, cx), low + step * 0.34, cz];
    kit.bar([xa, low, cz], piston, 0.11, 0.09, m.grey);
    kit.bar(piston, [cx, low + step * 0.51, cz], 0.042, 0.048, m.silver, 0.03);
  }
}

function platform(kit, m) {
  const { lip, inner, gate, outer, z0, z1, rail } = STAND;
  const [z, depth] = [mid(z0, z1), z1 - z0];
  const tray = LIFT.x0 - 0.10;
  const top = DECK - 0.078;
  scissors(kit, m, LIFT, true);
  box(kit, m.arm, outer - tray, top - LIFT.under, depth, mid(tray, outer), mid(top, LIFT.under), z);
  box(kit, m.green, outer - inner, 0.078, depth, mid(inner, outer), DECK - 0.039, z);
  box(kit, m.grey, outer - inner - 0.14, 0.006, depth - 0.12, mid(inner, outer), DECK + 0.003, z);
  box(kit, m.silver, 0.028, 0.008, depth - 0.04, tray, DECK + 0.004, z);

  // A plated top chord and two tapered truss webs carry the extension back to the lift tray.
  for (const edge of [z0 + 0.026, z1 - 0.026]) {
    const heel = [tray + 0.025, LIFT.under + 0.065, edge];
    const toe = [gate + 0.14, top - 0.105, edge];
    kit.bar([inner, top - 0.045, edge], [tray + 0.02, top - 0.045, edge], 0.065, 0.09, m.green);
    kit.bar(toe, heel, 0.062, 0.07, m.arm);
    for (const k of [0, 1, 2]) {
      const span = heel[0] - toe[0];
      const [a, b] = [toe[0] + span * k / 3, toe[0] + span * (k + 1) / 3];
      const y = toe[1] + (heel[1] - toe[1]) * k / 3;
      kit.bar([a, y, edge], [b, top - 0.045, edge], 0.047, 0.054, m.silver);
    }
    for (const x of [gate, tray, outer - 0.045]) box(kit, m.green, 0.055, rail, 0.055, x, DECK + rail / 2, edge);
    box(kit, m.warn, 0.068, 0.045, 0.068, gate, DECK + rail, edge);
    for (const h of [0.48, rail - 0.045]) kit.bar([gate, DECK + h, edge], [outer - 0.025, DECK + h, edge], 0.045, 0.045, m.green);
    box(kit, m.green, outer - gate, 0.10, 0.025, mid(gate, outer), DECK + 0.045, edge);
  }

  box(kit, m.rubber, inner - lip, 0.09, depth - 0.065, mid(inner, lip), DECK - 0.045, z);
  const foot = (z) => Math.min(DECK - 0.11, Math.max(DECK - 0.64, (STAND.contact ?? podY)(lip + 0.03, z) + 0.005));
  const [za, zb] = [z0 + 0.04, z1 - 0.04];
  const pad = new THREE.Shape([[za, top], [za, foot(za)], [zb, foot(zb)], [zb, top]].map(([z, y]) => new THREE.Vector2(z, y)));
  kit.add(new THREE.ExtrudeGeometry(pad, { depth: 0.055, bevelEnabled: false }), m.dark, lip + 0.057, 0, 0, -Math.PI / 2);
  box(kit, m.warn, 0.035, 0.008, depth - 0.08, lip + 0.066, DECK + 0.004, z);

  const lampAt = [outer - 0.045, DECK + rail + 0.055, z0 + 0.055];
  box(kit, m.dark, 0.16, 0.12, 0.14, ...lampAt);
  box(kit, m.lens, 0.12, 0.07, 0.012, lampAt[0], lampAt[1], lampAt[2] + 0.074);
  return lampAt;
}

function joins(kit, m, base) {
  const { foot, head, z0, z1, risers, tread, rise } = STAIR;
  const edge = mid(z0, z1);
  for (let i = 1; i < risers; i += 1) {
    const x = foot - i * tread;
    const y = i * rise;
    const nosing = z1 - z0 - 0.016;
    box(kit, m.grey, tread, 0.045, z1 - z0, x - tread / 2, y - 0.0225, edge);
    kit.add(new THREE.PlaneGeometry(0.04, nosing), m.warn, x - 0.02, y + 0.002, edge, 0, -Math.PI / 2);
    kit.add(new THREE.PlaneGeometry(nosing, 0.038), m.warn, x + 0.002, y - 0.018, edge, Math.PI / 2);
  }
  for (const z of [z0 - 0.035, z1 + 0.035]) {
    kit.bar([foot - 0.06, 0.09, z], [head, DECK - 0.10, z], 0.075, 0.15, m.arm, 0.06);
    kit.bar([foot, 0.92, z], [head, DECK + STAND.rail - 0.045, z], 0.047, 0.047, m.green, 0.09);
    for (const k of [0, 0.36, 0.72]) {
      const x = foot - (foot - head) * k;
      box(kit, m.green, 0.048, 0.94, 0.048, x, DECK * k + 0.47, z);
    }
  }

  // A thin enclosed shroud follows the portal volume, independent of the support.
  const { ship: [gx, bottom, gz], half, high, hollow } = THRESHOLD;
  const deep = Math.max(0.5, hollow?.deep ?? 0);
  const tall = Math.max(high, hollow?.high ?? 0);
  const wide = Math.max(2 * half, hollow?.wide ?? 0);
  const [mx, my] = [gx - deep / 2, bottom + tall / 2];
  box(kit, m.grey, deep + 0.022, tall + 0.018, wide + 0.014, mx, my, gz);
  const coverX = gx + 0.012;
  const coverW = wide - 0.12;
  box(kit, m.dark, 0.012, tall * 0.66, coverW, coverX, my, gz);
  box(kit, m.silver, 0.012, tall * 0.66 - 0.038, coverW - 0.045, coverX + 0.008, my, gz);
  for (const k of [-0.16, 0, 0.16]) box(kit, m.grey, 0.01, 0.025, coverW * 0.6, coverX + 0.016, my + tall * k, gz);
  box(kit, m.warn, 0.05, 0.008, STAND.z1 - STAND.z0 - 0.13, gx, DECK + 0.005, gz);

  const leaf = hinge(base, gx, DECK, STAND.z1 - 0.026);
  leaf.name = 'arwing-boarding-gate';
  const gate = batch();
  const span = STAND.z1 - STAND.z0 - 0.052;
  for (const y of [0.48, STAND.rail - 0.045]) gate.bar([0, y, -0.015], [0, y, -span], 0.043, 0.044, m.green);
  box(gate, m.green, 0.055, STAND.rail - 0.12, 0.053, 0, STAND.rail / 2, -span);
  box(gate, m.warn, 0.075, 0.095, 0.063, 0, STAND.rail - 0.045, -span);
  gate.done(leaf, false);
  return leaf;
}

function deck(base) {
  const { patch, mark, stripe } = DRESS;
  const [x, z] = patch.at;
  const w = patch.half[0] * 2;
  const z0 = z - patch.half[1];
  const d = stripe.z + stripe.wide / 2 + 0.17 - z0;
  const wide = stripe.half * 2;
  const map = canvasTex(1536, Math.round(1536 * d / wide), (pen, pw, ph) => {
    const ppm = pw / wide;
    const u = (x) => (x + wide / 2) * ppm;
    const v = (z) => (z - z0) * ppm;
    const panelW = w * ppm / 4;
    const panelH = patch.half[1] * ppm / 3;
    const left = u(x - w / 2);
    pen.clearRect(0, 0, pw, ph);
    for (let row = 0; row < 6; row += 1) for (let col = 0; col < 4; col += 1) {
      const i = row * 4 + col;
      const [px, py] = [left + col * panelW, row * panelH];
      pen.fillStyle = '#193751';
      pen.fillRect(px, py, panelW, panelH);
      pen.fillStyle = ['#365D89', '#345881', '#3A6392', '#315478'][i % 4];
      pen.fillRect(px + 1.5, py + 1.5, panelW - 3, panelH - 3);
      pen.fillStyle = 'rgba(173,206,222,0.30)';
      pen.fillRect(px + 3, py + 3, panelW - 6, 1.5);
    }
    for (let i = 0; i < 3200; i += 1) {
      pen.fillStyle = i % 3 ? 'rgba(217,234,245,0.12)' : 'rgba(7,26,40,0.25)';
      pen.fillRect(left + w * ppm * hash(i * 3), patch.half[1] * 2 * ppm * hash(i * 3 + 1), 1 + 3 * hash(i * 3 + 2), 1.5);
    }

    // Original maintenance chevrons and green stencilled bay lettering.
    pen.save();
    pen.translate(u(mark.at[0]), v(mark.at[1]));
    pen.scale(mark.r * ppm, mark.r * ppm);
    pen.fillStyle = '#A42F3A';
    for (const y of [-0.40, 0.27]) {
      pen.beginPath();
      for (const [x, z] of [[-0.91, 0.23], [0, -0.25], [0.91, 0.23], [0.50, 0.23], [0, -0.03], [-0.50, 0.23]]) pen.lineTo(x, z + y);
      pen.closePath();
      pen.fill();
    }
    pen.restore();
    for (const [x, z] of WALKER_FEET) {
      pen.save();
      pen.translate(u(x), v(z + 0.13));
      pen.scale(0.53, 1);
      const shadow = pen.createRadialGradient(0, 0, 0, 0, 0, 0.87 * ppm);
      shadow.addColorStop(0, 'rgba(4,13,26,0.56)');
      shadow.addColorStop(1, 'rgba(4,13,26,0)');
      pen.fillStyle = shadow;
      pen.fillRect(-ppm, -ppm, ppm * 2, ppm * 2);
      pen.restore();
    }
    const label = 'WALKER SERVICE';
    const font = fitFont(pen, label, w * ppm * 0.63, Math.round(ppm * 0.54), FACE, 800, 2);
    text(pen, label, u(x - 0.38), v(5.2), { font, color: '#9AC77E', align: 'center', track: '2px' });

    const py = v(stripe.z - stripe.wide / 2);
    const height = stripe.wide * ppm;
    pen.fillStyle = '#1B222B';
    pen.fillRect(0, py, pw, height);
    pen.save();
    pen.beginPath();
    pen.rect(0, py, pw, height);
    pen.clip();
    pen.fillStyle = '#E2BA35';
    for (let px = -ppm; px < pw; px += ppm * 0.56) {
      pen.beginPath();
      pen.moveTo(px + height * 0.61, py);
      pen.lineTo(px + height * 0.61 + ppm * 0.28, py);
      pen.lineTo(px + ppm * 0.28, py + height);
      pen.lineTo(px, py + height);
      pen.closePath();
      pen.fill();
    }
    pen.restore();
    pen.fillStyle = '#CAD7DC';
    pen.fillRect(0, py + height + ppm * 0.06, pw, ppm * 0.045);
  });
  const mat = std('#FFFFFF', { rough: 0.93 });
  mat.map = map;
  mat.alphaTest = 0.35;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  const surface = place(base, new THREE.Mesh(new THREE.PlaneGeometry(wide, d), mat), 0, 0.012, z0 + d / 2, false);
  surface.name = 'arwing-service-deck';
  surface.receiveShadow = true;
  surface.rotation.x = -Math.PI / 2;
}

function tanks(kit, m) {
  const { at: [x, z], r, long } = DRESS.tanks;
  const apothem = r * Math.cos(Math.PI / 6);
  for (const row of [0, 1]) for (const col of [-1, 1]) {
    const zz = z + col * (r + 0.045);
    const y = (2 * row + 1) * apothem + 0.055;
    const cyl = (r0, r1, depth, segments, mat, dx, open = false) =>
      kit.add(new THREE.CylinderGeometry(r0, r1, depth, segments, 1, open), mat, x + dx, y, zz, 0, 0, Math.PI / 2);
    cyl(r * 0.82, r * 0.82, long - 0.15, 10, m.ivory, 0, true);
    for (const side of [-1, 1]) {
      const far = side * (long / 2 - 0.055);
      const yaw = side * Math.PI / 2;
      kit.add(new THREE.CircleGeometry(r * 0.822, 10), m.bronze, x + far, y, zz, yaw);
      kit.add(new THREE.CircleGeometry(r * 0.44, 8), m.dark, x + far + side * 0.023, y, zz, yaw);
      if (side > 0) kit.add(new THREE.RingGeometry(r * 0.30, r * 0.39, 8), m.silver, x + far + 0.033, y, zz, yaw);
      const ring = new THREE.RingGeometry(r * 0.88, r, 6);
      kit.add(ring, m.gold, x + far + side * 0.063, y, zz, side * Math.PI / 2);
    }
    for (let k = 0; k < 6; k += 1) {
      const a = k * Math.PI / 3;
      const [yy, zzz] = [y + r * Math.sin(a) * 0.965, zz + r * Math.cos(a) * 0.965];
      kit.bar([x - long / 2, yy, zzz], [x + long / 2, yy, zzz], 0.076, 0.076, m.gold);
    }
  }
  box(kit, m.arm, 0.13, 0.06, 3.8 * r, x, 4 * apothem + 0.05, z);
  for (const offset of [-0.68, 0.68]) box(kit, m.dark, 0.18, 0.07, 3.6 * r, x + offset, 0.035, z);
}

// Both cart faces have their own heading, instrument plot and physical controls.
function cartFace(pen, w, h, diagnostic) {
  pen.fillStyle = '#333F4B';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#95A4AD';
  pen.fillRect(w * 0.027, h * 0.038, w * 0.946, h * 0.924);
  pen.fillStyle = '#202B32';
  pen.fillRect(w * 0.065, h * 0.09, w * 0.87, h * 0.82);
  const title = diagnostic ? 'FLIGHT CHECK' : 'GROUND POWER';
  const font = fitFont(pen, title, w * 0.82, Math.round(h * 0.13), FACE, 800, 1);
  text(pen, title, w * 0.10, h * 0.24, { font, color: '#D8EAE4', track: '1px' });
  const screen = pen.createLinearGradient(0, h * 0.31, 0, h * 0.68);
  screen.addColorStop(0, '#245C39');
  screen.addColorStop(1, '#123A28');
  pen.fillStyle = screen;
  pen.fillRect(w * 0.102, h * 0.30, w * 0.796, h * 0.39);
  pen.fillStyle = '#387658';
  for (let i = 1; i < 8; i += 1) pen.fillRect(w * (0.10 + i * 0.1), h * 0.31, 1, h * 0.365);
  for (let i = 1; i < 4; i += 1) pen.fillRect(w * 0.105, h * (0.30 + i * 0.097), w * 0.79, 1);
  pen.strokeStyle = '#88F49C';
  pen.lineWidth = h * 0.022;
  pen.beginPath();
  const values = diagnostic ? [0.66, 0.59, 0.22, 0.46, 0.31, 0.62, 0.39, 0.48] : [0.61, 0.61, 0.38, 0.38, 0.32, 0.32, 0.41, 0.41];
  values.forEach((v, i) => pen.lineTo(w * (0.115 + i * 0.11), h * (0.31 + v * 0.37)));
  pen.stroke();
  for (let i = 0; i < 7; i += 1) {
    pen.fillStyle = ['#7EC587', '#C2CCD0', '#C2CCD0', '#C2CCD0', '#C2CCD0', '#E9B64F', '#64B5CD'][i];
    pen.fillRect(w * (0.112 + i * 0.111), h * 0.76, w * 0.077, h * 0.075);
  }
}

function cart(base, kit, m, layout, diagnostic) {
  const { half: [hw, hd], high, turn } = layout;
  const on = (p) => cartPoint(layout, p);
  const block = (material, w, h, d, at, pitch = 0) => box(kit, material, w, h, d, ...on(at), turn, pitch);
  block(m.grey, hw * 2, high - 0.33, hd * 2, [0, (high + 0.015) / 2, 0]);
  block(m.dark, hw * 2 + 0.04, 0.07, hd * 2 + 0.035, [0, 0.165, 0]);
  block(m.silver, hw * 2 + 0.04, 0.09, hd * 2 + 0.03, [0, high - 0.15, 0]);
  const pitch = diagnostic ? -0.52 : -0.19;
  const shoulder = [0, high - 0.26, hd + (diagnostic ? 0.080 : 0.025)];
  block(m.dark, hw * 1.83, 0.53, 0.10, shoulder, pitch);
  const offset = 0.052;
  const onFace = [0, shoulder[1] - Math.sin(pitch) * offset, shoulder[2] + Math.cos(pitch) * offset];
  const face = sign(base, hw * 1.71, 0.49, (pen, w, h) => cartFace(pen, w, h, diagnostic), { ppm: 310 });
  face.name = diagnostic ? 'arwing-diagnostics' : 'arwing-power';
  face.position.set(...on(onFace));
  face.rotation.set(pitch, turn, 0, 'YXZ');

  for (const side of [-1, 1]) {
    block(m.warn, 0.012, 0.09, hd * 1.32, [side * (hw + 0.006), high * 0.59, 0]);
    block(m.dark, 0.012, 0.13, hd * 1.38, [side * (hw + 0.006), high * 0.38, 0]);
    for (const end of [-1, 1]) wheel(kit, m.rubber, ...on([side * (hw - 0.075), 0.077, end * (hd - 0.065)]), 0.077, 0.06, turn);
    kit.bar(on([side * hw * 0.81, high - 0.29, -hd]), on([side * hw * 0.81, high + 0.04, -hd - 0.09]), 0.035, 0.035, m.dark);
  }
  kit.bar(on([-hw * 0.81, high + 0.04, -hd - 0.09]), on([hw * 0.81, high + 0.04, -hd - 0.09]), 0.037, 0.037, m.silver, 0.03);
}

function leads(kit, m, second) {
  const [ex, ez] = DRESS.hose.at(-1);
  const [px, , pz] = onCart(PORT.to);
  // The pale line stays on the outboard apron, curving around the fighter's nose and
  // the front of the stair. The diagnostic lead loops back on the carts' side.
  const tube = (points, radius, segments, mat) => {
    const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const hose = new THREE.TubeGeometry(path, segments, radius, 4);
    const p = hose.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, Math.max(p.getY(i), 0.014));
    kit.add(hose, mat);
  };
  kit.bar(onCart(PORT.from), onCart(PORT.to), 0.071, 0.072, m.silver);
  tube([onCart(PORT.to), [px + 0.14, 0.085, pz - 0.21], [-3.0, 0.058, 8.1], [-0.65, 0.056, 8.64],
    [2.25, 0.058, 7.78], [2.82, 0.056, 5.1], [ex - 0.20, 0.057, ez + 0.46], [ex, 0.25, ez]], 0.040, 18, m.ivory);
  box(kit, m.silver, 0.11, 0.10, 0.10, ex, 0.25, ez - 0.022);
  const [x, z] = second.at;
  tube([[x - 0.03, 0.24, z + 0.40], [x + 0.18, 0.047, z + 0.67], [x + 0.20, 0.043, z + 1.06],
    [x - 0.23, 0.042, z + 1.32], [px - 0.22, 0.044, pz + 0.8], [px - 0.07, 0.17, pz + 0.32]], 0.025, 10, m.dark);
}

function workStands(kit, m) {
  for (const [x, z, top] of [[-3.65, -2.85, 0.58], [3.88, 1.46, 1.25]]) {
    const lift = { x0: x - 0.53, x1: x + 0.53, z0: z - 0.36, z1: z + 0.36, chassis: 0.16, under: top - 0.08, stages: 1 };
    scissors(kit, m, lift, false);
    box(kit, m.green, 1.14, 0.10, 0.80, x, top - 0.05, z);
    box(kit, m.grey, 0.94, 0.013, 0.58, x, top + 0.006, z);
    for (const sx of [-1, 1]) box(kit, m.green, 0.044, 0.28, 0.043, x + sx * 0.48, top + 0.14, z - 0.33);
    kit.bar([x - 0.49, top + 0.27, z - 0.33], [x + 0.49, top + 0.27, z - 0.33], 0.043, 0.043, m.green);
  }
  for (const [x, z, turn] of [[-3.5, 3.8, -0.4], [1.76, -3.65, 0.3], [4.1, -0.85, -0.4]]) {
    box(kit, m.dark, 0.45, 0.06, 0.30, x, 0.04, z, turn);
    box(kit, m.grey, 0.31, 0.19, 0.17, x, 0.17, z, turn, -0.45);
    kit.add(new THREE.PlaneGeometry(0.26, 0.09), m.lens, x + Math.sin(turn) * 0.079, 0.208, z + Math.cos(turn) * 0.079, turn, -0.45);
  }
  // Portable hose reel with a pale end plate and a darker recessed hub.
  const [x, y, z] = [-4.08, 0.225, 8.29];
  box(kit, m.grey, 0.42, 0.045, 0.34, x, 0.025, z);
  kit.add(new THREE.CylinderGeometry(0.20, 0.20, 0.24, 8), m.silver, x, y, z, 0, 0, Math.PI / 2);
  kit.add(new THREE.CircleGeometry(0.123, 8), m.dark, x + 0.122, y, z, Math.PI / 2);
  kit.add(new THREE.CircleGeometry(0.073, 6), m.bronze, x + 0.124, y, z, Math.PI / 2);
}

// A partial bulkhead leaves the hangar opening visible off the port side. The ceiling rail
// has its own practicals and the crane hook hangs from a compact trolley on twin cables.
function bulkhead(kit, m) {
  const z = -7.45;
  box(kit, m.dark, 8.8, 7.72, 0.19, -0.3, 3.865, z);
  for (const x of [-3.2, -0.32, 2.56]) {
    box(kit, m.wall, 2.70, 7.48, 0.16, x, 3.87, z + 0.12);
    box(kit, m.silver, 1.64, 1.52, 0.066, x, 1.02, z + 0.205);
    for (const i of [0, 1, 2]) kit.add(new THREE.PlaneGeometry(0.34, 0.026), m.dark, x - 0.49, 0.48 + i * 0.074, z + 0.24);
  }
  for (const x of [-4.66, -1.80, 1.08, 3.97]) {
    const lower = [x, 1.15, z + 0.24];
    const upper = [x, 6.19, z + 0.24];
    kit.bar([x, 0.16, z + 0.68], lower, 0.26, 0.31, m.silver, 0.16);
    kit.bar(lower, upper, 0.25, 0.27, m.silver, 0.14);
    kit.bar(upper, [x, 7.72, z + 0.61], 0.26, 0.27, m.wall, 0.14);
    for (const dx of [-0.23, -0.12]) {
      kit.add(new THREE.CylinderGeometry(0.043, 0.043, 6.86, 5, 1, true), m.grey, x + dx, 3.80, z + 0.32);
    }
  }
  box(kit, m.dark, 0.18, 5.86, 2.9, 4.04, 2.93, -6.08);
  box(kit, m.wall, 0.06, 5.52, 2.72, 3.93, 2.95, -6.10);

  box(kit, m.grey, 11.45, 0.22, 0.48, -1.13, 7.66, -6.7);
  for (const x of [-5.77, -3.74, -1.71, 0.32, 2.35, 4.12]) {
    box(kit, m.dark, 1.54, 0.15, 0.33, x, 7.54, -6.65);
    kit.add(new THREE.PlaneGeometry(1.32, 0.25), m.lens, x, 7.464, -6.65, 0, Math.PI / 2);
  }
  const [x, hookZ] = [-5.74, -6.60];
  box(kit, m.gold, 0.60, 0.27, 0.40, x, 7.35, hookZ);
  for (const dx of [-0.105, 0.105]) kit.bar([x + dx, 7.26, hookZ], [x + dx, 5.16, hookZ], 0.041, 0.041, m.grey);
  box(kit, m.gold, 0.38, 0.25, 0.22, x, 5.12, hookZ);
  const hook = new THREE.Shape([[-0.11, 0.05], [0.08, 0.05], [0.10, -0.18], [0.23, -0.20], [0.32, -0.08],
    [0.38, -0.15], [0.34, -0.30], [0.23, -0.40], [0.05, -0.39], [-0.08, -0.28]].map(([x, y]) => new THREE.Vector2(x, y)));
  kit.add(new THREE.ExtrudeGeometry(hook, { depth: 0.11, bevelEnabled: false }), m.silver, x, 4.98, hookZ - 0.055);
}

export function berth(g) {
  const base = ground(g);
  const kit = batch();
  const mat = materials();
  const lamp = platform(kit, mat);
  const leaf = joins(kit, mat, base);
  deck(base);

  const dressing = new THREE.Group();
  dressing.name = 'arwing-service-dressing';
  base.add(dressing);
  const second = { at: [-3.03, 6.61], half: [0.43, 0.32], high: 0.97, turn: -0.26 };
  tanks(kit, mat);
  cart(dressing, kit, mat, DRESS.cart, false);
  cart(dressing, kit, mat, second, true);
  workStands(kit, mat);
  leads(kit, mat, second);
  bulkhead(kit, mat);
  kit.done(base);
  glow(base, '#D1EDFF', 0.44, lamp[0], lamp[1], lamp[2] + 0.08, 0.38);
  return { base, leaf };
}
