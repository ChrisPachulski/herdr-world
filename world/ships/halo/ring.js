// The Halo's ring: the ring wing of airfoil section round the spine, its four spokes and their
// fairings, the hub collar on the spine, the control vanes at its exit, the four thruster pods on
// its outside with their lift nozzles, the nav lamps on the side pods, and the two splayed ring
// legs with their skid shoes.
//
// The ring is one airfoil section swept round the spine's axis (as the X-22A's duct, frame 13,
// and the Coleoptere's annular wing, frame 09): a rounded polished lip forward, its thickest a
// third back, a sharp trailing edge; the outer skin bare brushed alloy with panel seams, rivet
// rows, four access panels and the Halo's blue painted round it as a band, the inner skin a shade
// darker. Four faired spokes hold it, each flaring into a root fairing at the hub collar and at
// the ring's inner skin. Behind each spoke, on a post across the exit, a control vane with a red
// tip (frame 12) that trims slowly in flight. The pods stand off the outer skin on faired pylons:
// a polished nose fairing, panel lines, a dark steel tail, and under the port, bottom and
// starboard pods a pair of downward lift nozzles that engines.js lights. A red lamp on the port
// pod's tip, a green one on the starboard pod's. The ring legs are raked struts with chromed
// oleos down to scuffed steel skid shoes (frame 02, the X-15's skids), braced to the ring beside
// the bottom spoke; they fold up into their roots on the ring's lower arc.
//
// What this file gives (halo.js puts the hull together from it and the other outside parts):
//   outside(g, m, parts)            builds into g; returns what it adds to the hull's parts
//   motion(t, parts, drive)         every frame the ship is boarded: the vanes trim in flight
import { THREE, glow, canvasTex, fitFont } from '../../../storyboard/rig.js';
import { leg } from '../stock.js';
import { PAL, STENCIL, surfaces, lit, rod, bar, loft, hash, clamp } from './kit.js';
import { AXIS, RING, SPOKES, VANES, PODS, NAV, GEAR, section, round } from './plan.js';

const TAU = Math.PI * 2;
const CHORD = RING.lead - RING.trail;               // 2.60
const LIP = 0.20;                                   // the lip's radius, and where it meets the skins
const PEAK = 0.86;                                  // the thickest station, a third back
const HALF = RING.thick / 2;                        // 0.22

///////////////
// The section
///////////////

// The ring's half thickness x metres aft of its leading edge: a round lip, a slow swell to the
// thickest at PEAK, then a convex run down to the sharp trailing edge.
function halfThick(x) {
  if (x <= LIP) return Math.sqrt(Math.max(0, LIP * LIP - (LIP - x) ** 2));
  if (x <= PEAK) {
    const k = (x - LIP) / (PEAK - LIP);
    return LIP + (HALF - LIP) * k * k * (3 - 2 * k);
  }
  const s = clamp((x - PEAK) / (CHORD - PEAK));
  return HALF * Math.cos((s * Math.PI) / 2) ** 1.2;
}
// The skins as [x aft of the lead, radius], the outer fuller, the inner flatter, and the lip
// round between them.
const OUTER = [LIP, PEAK, 1.73, CHORD].map((x) => [x, RING.r + halfThick(x)]);
const INNER = [LIP, PEAK, CHORD].map((x) => [x, RING.r - halfThick(x)]);
const TURN = [0.25, 0.5, 0.75].map((k) => [LIP - LIP * Math.sin(k * Math.PI), RING.r - LIP * Math.cos(k * Math.PI)]);
// The profile swept round the axis: from the trailing edge forward along the inner skin, round the
// lip and aft along the outer skin, so its faces point outward (as kit.js revolve has it). BANDS
// says what each stretch between two points is finished in.
const PROFILE = [...INNER.slice().reverse(), ...TURN, ...OUTER];
const BANDS = [0, 0, 1, 1, 1, 1, 2, 2, 2];          // 0 the inner skin, 1 the lip, 2 the outer skin

// A skin's radius at station z, as the mesh is built (straight between its points).
function along(points, z) {
  const x = clamp(RING.lead - z, LIP, CHORD);
  let i = 0;
  while (i < points.length - 2 && points[i + 1][0] < x) i += 1;
  const [[x0, r0], [x1, r1]] = [points[i], points[i + 1]];
  return r0 + ((r1 - r0) * (x - x0)) / (x1 - x0);
}
export const outerSkin = (z) => along(OUTER, z);
export const innerSkin = (z) => along(INNER, z);

// The spine's radius at angle a round it at station z, along the line out from the axis.
function spineAt(a, z) {
  const [, w, , up, down, n] = section(z);
  const s = Math.abs(Math.sin(a));
  const c = Math.abs(Math.cos(a));
  const h = Math.cos(a) >= 0 ? up : down;
  return 1 / ((s / w) ** n + (c / h) ** n) ** (1 / n);
}
// How far the hub collar stands proud of the spine at angle a: most at the flanks, where it
// closes over the chines.
const proud = (a) => 0.08 + 0.12 * Math.sin(a) ** 2;

///////////////
// The drawn skins
///////////////

let drawn = null;
// Every drawing the ring is finished in, made once: the outer skin, the inner skin, the lip, the
// pods and the skid shoes, each on a clone of its kit.js surface with the colour drawn in.
function finishes() {
  if (drawn) return drawn;
  const mats = surfaces();
  const on = (base, texture, metal = base.metalness) => {
    const material = base.clone();
    material.color.set('#FFFFFF');
    material.map = texture;
    material.metalness = metal;
    return material;
  };
  const lip = lipDrawing();
  lip.repeat.set(1, CHORD / LIP);
  lip.offset.set(0, 1 - CHORD / LIP);
  drawn = {
    // The skins a little less metal than the kit's alloy, so the shaded side still holds its
    // seams and band against a dark hangar instead of going black.
    inner: on(mats.alloy, innerDrawing(), 0.5),
    lip: on(mats.lip, lip),
    outer: on(mats.alloy, outerDrawing(), 0.45),
    strut: on(mats.alloy, strutDrawing(), 0.45),
    pod: on(mats.hull, podDrawing()),
    shoe: on(mats.steel, shoeDrawing()),
  };
  return drawn;
}

// The canvas row of a chord station: the ring's skins are drawn with the lip at the top.
const rowAt = (x, h) => (x / CHORD) * h;
// Brushed metal: faint streaks round the ring.
function brush(pen, w, h, seed, count) {
  for (let i = 0; i < count; i += 1) {
    const y = hash(seed + i) * h;
    pen.fillStyle = hash(seed + i * 7) > 0.5 ? `rgba(255, 255, 255, ${0.04 + hash(seed + i * 3) * 0.05})` : `rgba(30, 36, 44, ${0.03 + hash(seed + i * 5) * 0.05})`;
    pen.fillRect(0, y, w, 1 + Math.floor(hash(seed + i * 11) * 2));
  }
}
// A seam from (x0, y0) to (x1, y1) with a rivet row beside it.
function seam(pen, x0, y0, x1, y1, alpha = 0.55, pitch = 7) {
  pen.strokeStyle = `rgba(34, 40, 48, ${alpha})`;
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
  const run = Math.hypot(x1 - x0, y1 - y0);
  const [dx, dy] = [(x1 - x0) / run, (y1 - y0) / run];
  for (let s = 3; s < run; s += pitch) {
    const [px, py] = [x0 + dx * s - dy * 5, y0 + dy * s + dx * 5];
    pen.fillStyle = `rgba(34, 40, 48, ${alpha * 0.75})`;
    pen.fillRect(px, py, 2, 2);
    pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
    pen.fillRect(px, py, 1, 1);
  }
}
// Stencil lettering centred at (x, y), turned by `turn`, fitted to `room` pixels.
function label(pen, words, x, y, size, room, turn, color = PAL.black) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  pen.font = fitFont(pen, words, room, size, STENCIL, 700, 1);
  pen.letterSpacing = '1px';
  pen.fillStyle = color;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(words, 0, 0);
  pen.letterSpacing = '0px';
  pen.restore();
}

// The outer skin, 4096 round by 512 along the chord (u runs round from the top toward
// starboard, so the drawing reads the right way round from outside): bare brushed alloy, panel
// seams every 15 degrees and along the spar lines, rivet rows, the blue band forward of the
// thickest with a dark pinstripe each side, four access panels, NO STEP over the top, and grime
// toward the trailing edge and under the bottom.
function outerDrawing() {
  return canvasTex(4096, 512, (pen, w, h) => {
    pen.fillStyle = PAL.alloy;
    pen.fillRect(0, 0, w, h);
    brush(pen, w, h, 11, 220);
    const grime = pen.createLinearGradient(0, rowAt(1.4, h), 0, h);
    grime.addColorStop(0, 'rgba(70, 62, 52, 0)');
    grime.addColorStop(1, 'rgba(70, 62, 52, 0.22)');
    pen.fillStyle = grime;
    pen.fillRect(0, 0, w, h);
    // Under the bottom: streaks run aft from the lift jets' wash.
    for (let i = 0; i < 26; i += 1) {
      const x = w * (0.44 + hash(400 + i) * 0.12);
      const y0 = rowAt(0.9 + hash(410 + i) * 0.8, h);
      pen.fillStyle = `rgba(60, 54, 46, ${0.05 + hash(420 + i) * 0.08})`;
      pen.fillRect(x, y0, 2 + hash(430 + i) * 5, h - y0);
    }
    // The band.
    const [b0, b1] = [rowAt(0.42, h), rowAt(0.78, h)];
    pen.fillStyle = PAL.accent;
    pen.fillRect(0, b0, w, b1 - b0);
    pen.fillStyle = 'rgba(255, 255, 255, 0.10)';
    pen.fillRect(0, b0 + 4, w, 3);
    pen.fillStyle = PAL.dark;
    pen.fillRect(0, b0 - 9, w, 3);
    pen.fillRect(0, b1 + 6, w, 3);
    // Seams round the ring and along it, and the rivet rows beside them.
    for (let i = 0; i < 24; i += 1) seam(pen, (i / 24) * w, 0, (i / 24) * w, h, 0.5);
    for (const x of [PEAK, 1.9]) seam(pen, 0, rowAt(x, h), w, rowAt(x, h), 0.5, 8);
    // Four access panels, either side of each side pod, with their quarter-turn fasteners; the
    // lettering runs along the chord so it reads level from beside the ship.
    [55, 125, 235, 305].forEach((a, n) => {
      const cx = (1 - a / 360) * w;
      const [y0, y1] = [rowAt(1.0, h), rowAt(1.5, h)];
      const half = 46;
      pen.fillStyle = 'rgba(214, 220, 226, 0.6)';
      pen.fillRect(cx - half, y0, half * 2, y1 - y0);
      pen.strokeStyle = 'rgba(30, 36, 44, 0.85)';
      pen.lineWidth = 2;
      pen.strokeRect(cx - half, y0, half * 2, y1 - y0);
      pen.fillStyle = 'rgba(30, 36, 44, 0.7)';
      for (let s = 6; s < half * 2 - 4; s += 9) {
        pen.fillRect(cx - half + s, y0 + 4, 2, 2);
        pen.fillRect(cx - half + s, y1 - 6, 2, 2);
      }
      for (let s = 6; s < y1 - y0 - 4; s += 9) {
        pen.fillRect(cx - half + 4, y0 + s, 2, 2);
        pen.fillRect(cx + half - 6, y0 + s, 2, 2);
      }
      for (const fy of [y0 + 13, y1 - 13]) {
        pen.beginPath();
        pen.arc(cx - half + 16, fy, 5, 0, TAU);
        pen.arc(cx + half - 16, fy, 5, 0, TAU);
        pen.fill();
      }
      label(pen, `ACCESS ${n + 1}`, cx, (y0 + y1) / 2, 20, y1 - y0 - 38, a < 180 ? Math.PI / 2 : -Math.PI / 2);
    });
    // NO STEP either side of the top, in a thin box, reading from above with the nose ahead.
    for (const a of [14, 346]) {
      const cx = (1 - a / 360) * w;
      const cy = rowAt(1.25, h);
      pen.strokeStyle = PAL.black;
      pen.lineWidth = 2;
      pen.strokeRect(cx - 54, cy - 16, 108, 32);
      label(pen, 'NO STEP', cx, cy, 22, 96, 0);
    }
    // Heat tint along the trailing edge.
    const edge = pen.createLinearGradient(0, rowAt(2.35, h), 0, h);
    edge.addColorStop(0, 'rgba(60, 50, 40, 0)');
    edge.addColorStop(1, 'rgba(60, 50, 40, 0.35)');
    pen.fillStyle = edge;
    pen.fillRect(0, rowAt(2.35, h), w, h);
  });
}

// The inner skin: the same alloy a shade darker, its seams and spar line, darker aft.
function innerDrawing() {
  return canvasTex(2048, 256, (pen, w, h) => {
    pen.fillStyle = '#A3AAB2';
    pen.fillRect(0, 0, w, h);
    brush(pen, w, h, 51, 90);
    for (let i = 0; i < 24; i += 1) seam(pen, (i / 24) * w, 0, (i / 24) * w, h, 0.45, 6);
    seam(pen, 0, rowAt(PEAK, h), w, rowAt(PEAK, h), 0.45, 6);
    const aft = pen.createLinearGradient(0, rowAt(1.2, h), 0, h);
    aft.addColorStop(0, 'rgba(40, 36, 32, 0)');
    aft.addColorStop(1, 'rgba(40, 36, 32, 0.32)');
    pen.fillStyle = aft;
    pen.fillRect(0, 0, w, h);
  });
}

// The lip: polished alloy, dulled and pitted along its very front where the air strikes it.
// Drawn front at the top; the lip's stations are the first LIP of the chord (repeat and offset).
function lipDrawing() {
  return canvasTex(1024, 64, (pen, w, h) => {
    pen.fillStyle = PAL.lip;
    pen.fillRect(0, 0, w, h);
    const dull = pen.createLinearGradient(0, 0, 0, h * 0.6);
    dull.addColorStop(0, 'rgba(120, 124, 128, 0.55)');
    dull.addColorStop(1, 'rgba(120, 124, 128, 0)');
    pen.fillStyle = dull;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i += 1) {
      pen.fillStyle = `rgba(80, 82, 86, ${0.2 + hash(700 + i) * 0.3})`;
      pen.fillRect(hash(710 + i) * w, hash(720 + i) * h * 0.4, 1 + hash(730 + i) * 2, 1);
    }
  });
}

// The spokes, the collar, the pylons and the vanes: the ring's alloy, brushed, with no seams.
function strutDrawing() {
  return canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = PAL.alloy;
    pen.fillRect(0, 0, w, h);
    brush(pen, w, h, 77, 60);
  });
}

// A pod, drawn nose at the top: the polished nose fairing and its joint, a blue ring behind it,
// the gloss white body with panel seams, rivets and a hatch, the dark steel tail with its heat tint.
function podDrawing() {
  return canvasTex(512, 256, (pen, w, h) => {
    const at = (k) => ((1 - k) / 2) * h;              // k: +1 the nose, -1 the tail
    pen.fillStyle = PAL.hull;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = PAL.lip;
    pen.fillRect(0, 0, w, at(0.45));
    pen.fillStyle = 'rgba(120, 124, 128, 0.35)';
    pen.fillRect(0, 0, w, at(0.9));
    pen.fillStyle = PAL.accent;
    pen.fillRect(0, at(0.40), w, at(0.30) - at(0.40));
    const tail = pen.createLinearGradient(0, at(-0.66), 0, h);
    tail.addColorStop(0, PAL.steel);
    tail.addColorStop(0.6, PAL.steel);
    tail.addColorStop(1, PAL.heat);
    pen.fillStyle = tail;
    pen.fillRect(0, at(-0.66), w, h - at(-0.66));
    for (const k of [0.45, -0.15, -0.66]) seam(pen, 0, at(k), w, at(k), 0.55, 6);
    for (let i = 0; i < 4; i += 1) seam(pen, ((i + 0.5) / 4) * w, at(0.45), ((i + 0.5) / 4) * w, at(-0.66), 0.4, 6);
    pen.strokeStyle = 'rgba(30, 36, 44, 0.7)';
    pen.lineWidth = 2;
    for (const x of [0.18, 0.68]) pen.strokeRect(w * x, at(0.12), w * 0.14, at(-0.08) - at(0.12));
  });
}

// A skid shoe's steel, scored along its length by landings, rust in the scrapes, its edges
// worn bright.
function shoeDrawing() {
  return canvasTex(256, 128, (pen, w, h) => {
    pen.fillStyle = '#5E656D';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i += 1) {
      pen.fillStyle = hash(930 + i) > 0.4 ? `rgba(210, 214, 218, ${0.25 + hash(940 + i) * 0.35})` : `rgba(20, 22, 24, ${0.3 + hash(950 + i) * 0.3})`;
      pen.fillRect(hash(910 + i) * w * 0.8, hash(900 + i) * h, 20 + hash(920 + i) * 90, 1);
    }
    for (let i = 0; i < 14; i += 1) {
      pen.fillStyle = `rgba(110, 76, 48, ${0.15 + hash(960 + i) * 0.2})`;
      pen.beginPath();
      pen.arc(hash(970 + i) * w, hash(980 + i) * h, 4 + hash(990 + i) * 10, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = 'rgba(220, 224, 228, 0.5)';
    pen.fillRect(0, 0, w, 3);
    pen.fillRect(0, h - 3, w, 3);
  });
}

///////////////
// Shapes
///////////////

// Bakes every mesh under `scratch` into one mesh a material, added to `into`, so the ring's
// static fittings cost one draw a material.
function bake(scratch, into, name, shadow = true) {
  scratch.updateMatrixWorld(true);
  const byMaterial = new Map();
  scratch.traverse((child) => {
    if (!child.isMesh) return;
    if (!byMaterial.has(child.material)) byMaterial.set(child.material, []);
    byMaterial.get(child.material).push(child);
  });
  const made = [];
  for (const [material, meshes] of byMaterial) {
    const position = [];
    const normal = [];
    const uv = [];
    const index = [];
    for (const mesh of meshes) {
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      const base = position.length / 3;
      const { position: p, normal: n, uv: t } = geometry.attributes;
      for (let i = 0; i < p.count; i += 1) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        normal.push(n.getX(i), n.getY(i), n.getZ(i));
        uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
      }
      if (geometry.index) for (const i of geometry.index.array) index.push(base + i);
      else for (let i = 0; i < p.count; i += 1) index.push(base + i);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}-${made.length}`;
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    into.add(mesh);
    made.push(mesh);
  }
  return made;
}

// A point given as [across, out along the radius, station] at angle a round the axis.
const local = (a, [x, r, z]) => [x * Math.cos(a) + r * Math.sin(a), AXIS - x * Math.sin(a) + r * Math.cos(a), z];

// A symmetric airfoil section of n points, unit thick and unit long: [across, along] from the
// leading edge (along 0) down its +x face to the trailing edge (along -1) and back up its -x face.
function foil(n) {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * TAU;
    const k = (1 - Math.cos(t)) / 2;
    return [Math.sign(Math.sin(t)) * 1.3 * Math.sqrt(k) * (1 - k) ** 1.1, -k];
  });
}

// A faired strut out along the radius at angle a, lofted through stations [r, chord scale,
// thickness scale]: its section a foil `chord` long and `thick` across, centred on station z.
function strut(parent, a, stations, chord, thick, z, material, sides = 8) {
  const shape = foil(sides);
  const rings = stations.map(([r, sc, st]) => shape.map(([x, k]) => local(a, [x * thick * st, r, z + chord * sc * (0.5 + k)])));
  const mesh = loft(rings, material);
  parent.add(mesh);
  return mesh;
}

///////////////
// The ring
///////////////

export function outside(g) {
  const mats = surfaces();
  const skin = finishes();

  // ---- the ring: one section swept round, inner skin, lip and outer skin ----
  const rings = PROFILE.map(([x, r]) => Array.from({ length: RING.segments }, (_, j) => {
    const a = (j / RING.segments) * TAU;
    return [r * Math.sin(a), AXIS + r * Math.cos(a), RING.lead - x];
  }));
  const ring = loft(rings, [skin.inner, skin.lip, skin.outer]);
  ring.name = 'halo-ring';
  const { geometry } = ring;
  const uv = geometry.attributes.uv;
  const row = RING.segments + 1;
  PROFILE.forEach(([x], i) => {
    for (let j = 0; j < row; j += 1) uv.setXY(i * row + j, 1 - j / RING.segments, 1 - x / CHORD);
  });
  uv.needsUpdate = true;
  const band = RING.segments * 6;
  geometry.clearGroups();
  BANDS.forEach((finish, i) => geometry.addGroup(i * band, band, finish));
  g.add(ring);

  // ---- what stands still: spokes, hub collar, pylons, pods, lift nozzles, vane posts, lamps ----
  const scratch = new THREE.Group();
  const fore = SPOKES.z + SPOKES.chord / 2;
  const aft = SPOKES.z - SPOKES.chord / 2;
  // Four spokes, each flaring into a root fairing at the collar and at the ring's inner skin.
  for (const a of SPOKES.angles) {
    const root = spineAt(a, SPOKES.z) + proud(a);
    strut(scratch, a, [
      [root - 0.06, 1.22, 2.1],
      [root + 0.28, 1.0, 1.0],
      [3.78, 1.0, 1.0],
      [4.06, 1.12, 1.8],
      [4.30, 1.16, 2.1],
    ], SPOKES.chord, SPOKES.thick, SPOKES.z, skin.strut);
  }
  // The hub collar: the spine's own section grown round where the spokes meet it, faired down to
  // the skin fore and aft, closing over the chines.
  const AROUND = 32;
  const collar = (z, grow) => Array.from({ length: AROUND }, (_, j) => {
    const a = (j / AROUND) * TAU;
    const r = spineAt(a, z) + grow * proud(a);
    return [r * Math.sin(a), AXIS + r * Math.cos(a), z];
  });
  scratch.add(loft([collar(fore + 0.42, 0.1), collar(fore + 0.10, 1), collar(aft - 0.10, 1), collar(aft - 0.38, 0.1)], skin.strut));

  // The pods, each lofted round its own axis ([station from -1 the tail to 1 the nose, radius]),
  // on a faired pylon off the outer skin; under the lift pods, a pair of nozzles pointing down.
  const POD = [[1.0, 0.03], [0.86, 0.19], [0.62, 0.31], [0.40, 0.34], [-0.66, 0.34], [-0.92, 0.25], [-1.0, 0.13]];
  const SIDES = 12;
  const lift = [];
  for (const a of PODS.angles) {
    const [cx, cy] = round(a, PODS.r, 0);
    const body = loft(POD.map(([k, r]) => Array.from({ length: SIDES }, (_, j) => {
      const t = (j / SIDES) * TAU;
      return [cx + r * Math.sin(t), cy + r * Math.cos(t), PODS.z + k * (PODS.long / 2)];
    })), skin.pod);
    const v = body.geometry.attributes.uv;
    POD.forEach(([k], i) => {
      for (let j = 0; j <= SIDES; j += 1) v.setY(i * (SIDES + 1) + j, (1 + k) / 2);
    });
    scratch.add(body);
    const throat = new THREE.Mesh(new THREE.CircleGeometry(0.135, 8), mats.graphite);
    throat.position.set(cx, cy, PODS.z - PODS.long / 2 + 0.01);
    throat.rotation.y = Math.PI;
    scratch.add(throat);
    strut(scratch, a, [[outerSkin(PODS.z) - 0.10, 1.0, 1.0], [PODS.r - PODS.rad + 0.06, 0.9, 0.9]], 1.30, 0.16, PODS.z + 0.10, skin.strut, 6);
    if (!PODS.lift.some((b) => Math.abs(b - a) < 1e-6)) continue;
    for (const dz of [0.40, -0.40]) {
      const top = cy - PODS.rad + 0.04;
      const exit = top - 0.16;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.10, 0.16, 10, 1, true), mats.steel);
      nozzle.position.set(cx, (top + exit) / 2, PODS.z + dz);
      scratch.add(nozzle);
      const inside = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), mats.graphite);
      inside.position.set(cx, exit + 0.05, PODS.z + dz);
      inside.rotation.x = Math.PI / 2;
      scratch.add(inside);
      lift.push([cx, exit, PODS.z + dz]);
    }
  }
  // The hinge post across the exit behind each spoke, that its vane turns on.
  for (const a of SPOKES.angles) rod(scratch, local(a, [0, spineAt(a, VANES.z) - 0.02, VANES.z]), local(a, [0, innerSkin(VANES.z) + 0.04, VANES.z]), 0.03, mats.steel, 6);
  // The nav lamps: red on the port pod's tip, green on the starboard pod's, each a lens drawn out
  // along the pod as a teardrop.
  for (const [at, color] of [[NAV.port, NAV.red], [NAV.starboard, NAV.green]]) {
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 5), lit(color));
    lens.position.set(...at);
    lens.scale.set(1, 1, 1.7);
    scratch.add(lens);
  }
  bake(scratch, g, 'halo-ring-fittings');
  const lamps = [[NAV.port, NAV.red], [NAV.starboard, NAV.green]].map(([at, color]) => glow(g, color, 0.9, at[0] + Math.sign(at[0]) * 0.05, at[1], at[2], 0.85));

  // ---- the vanes: one behind each spoke, trimming on its post ----
  const shape = foil(6);
  const vanes = SPOKES.angles.map((a) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, AXIS, VANES.z);
    pivot.rotation.z = -a;
    g.add(pivot);
    const trim = new THREE.Group();
    trim.name = 'halo-vane';
    pivot.add(trim);
    // In the pivot's frame: +y out along the radius, +x across it, z aft from the hinge.
    const r0 = spineAt(a, VANES.z) + proud(a) + 0.05;
    const r1 = innerSkin(VANES.z) - 0.07;
    const tip = r1 - 0.42;
    const blade = new THREE.Group();
    const slab = (from, to, material) => blade.add(loft([from, to].map((r) => shape.map(([x, k]) => [x * VANES.thick, r, k * VANES.chord])), material, { caps: true }));
    slab(r0, tip, skin.strut);
    slab(tip, r1, mats.red);
    bake(blade, trim, 'halo-vane', false);
    return trim;
  });

  // ---- the ring legs, each folding into its root on the ring's lower arc ----
  const shoe = GEAR.ring.shoe;
  for (const side of [-1, 1]) {
    const [rx, ry, rz] = GEAR.ring.root;
    const [fx, , fz] = GEAR.ring.foot;
    const root = [side * rx, ry, rz];
    const strutGroup = leg(g, root);
    const parts = new THREE.Group();
    const pivot = [side * fx, shoe.high + 0.08, fz];
    const down = (k) => root.map((v, i) => v + (pivot[i] - v) * k);
    // The hinge housing on the ring, the strut, its gland, the chromed oleo, the fork.
    rod(parts, [root[0], root[1], rz + 0.34], [root[0], root[1], rz - 0.34], 0.13, mats.gear, 8);
    rod(parts, root, down(0.62), 0.11, mats.gear, 8);
    rod(parts, down(0.57), down(0.66), 0.125, mats.dark, 8);
    rod(parts, down(0.55), pivot, 0.072, mats.chrome, 8);
    bar(parts, [pivot[0], pivot[1] + 0.02, fz + 0.15], [pivot[0], pivot[1] + 0.02, fz - 0.15], 0.24, 0.16, mats.steel);
    bar(parts, down(0.72).map((v, i) => (i === 2 ? v + 0.12 : v)), [pivot[0], pivot[1] + 0.06, fz + 0.13], 0.04, 0.05, mats.steel);
    // The brace up to the ring beside the bottom spoke's root, under the lower arc.
    const brace = round(Math.PI - side * 0.45, outerSkin(rz) - 0.04, rz);
    rod(parts, down(0.40), brace, 0.05, mats.gear, 8);
    bar(parts, [brace[0], brace[1], rz + 0.1], [brace[0], brace[1], rz - 0.1], 0.12, 0.10, mats.steel);
    // The skid shoe: a flat plate with its toe and heel turned up, and the pad the fork sits on.
    const plate = shoe.long - 0.44;
    const sx = side * fx;
    const mid = new THREE.Mesh(new THREE.BoxGeometry(shoe.wide, 0.10, plate), skin.shoe);
    mid.position.set(sx, 0.05, fz);
    parts.add(mid);
    for (const end of [1, -1]) {
      const toe = new THREE.Mesh(new THREE.BoxGeometry(shoe.wide, 0.08, 0.26), skin.shoe);
      toe.position.set(sx, 0.09, fz + end * (plate / 2 + 0.11));
      toe.rotation.x = -end * 0.42;
      parts.add(toe);
    }
    bar(parts, [sx, 0.10, fz + 0.36], [sx, 0.10, fz - 0.36], 0.14, 0.12, mats.steel);
    bake(parts, strutGroup, 'halo-ring-leg');
  }

  return { ring, vanes, lift, navLamps: lamps };
}

// The vanes trim slowly as the ship flies, square to the flow while it stands on its berth.
export function motion(t, parts, drive = {}) {
  const flying = drive.flight ?? 0;
  parts.vanes?.forEach((vane, i) => {
    vane.rotation.y = flying * 0.16 * Math.sin(t * 0.55 + i * 1.7);
  });
}
