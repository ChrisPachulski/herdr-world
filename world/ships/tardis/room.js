// The console room's shell, as the tenth Doctor's series shows it (frames 14 to 25, 30, 33, 34,
// 39 to 43): the round wall of crusted bronze-gold panels between broad raised bronze ribs, each
// panel carrying two columns of finned black hexagonal roundels round round lit lenses;
// the wall upright to the eave and then leaning in, the panels, ribs and roundels carrying on up the
// lean to the small cream canopy and the mint-green collar round the rotor's housing; the bay over
// the stair and the gallery, its roof leaning in as the dome does to the canopy's rim; the flat
// wall round the doors; the dark band round the wall with its pairs of three-bulb bars; the plain
// mouth of the corridor; the slack cables hung over the dome; and the room's light, dark and amber
// at home and a saturated hazy teal in flight. The floors are deck.js's, the struts coral.js's.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { TAU, heap, cable, roundel, crustSkin, merge, disc } from './kit.js';
import { PIT, LANDING, WALL, EAVE, CROWN, CANOPY, BACK, BAY, BULKHEAD as FLAT, PERCH, LADDER, THRESHOLD, LEAN, MOUTH, LATCH, mouthOver, mouthUnder, mouthStop, domeAt, domeY } from './plan.js';
import * as coralPart from './coral.js';
import { metal, plain } from './worn.js';

// The wall: 24 panels round, a broad rib between each two. Panel k lies between ribs k and k + 1
// and is centred on bearing (k + 1) x 15 degrees, so a panel stands square across from the doors.
const PANELS = 24;
const RIBS = Array.from({ length: PANELS }, (_, k) => ((k + 0.5) / PANELS) * TAU);
const HALF = TAU / PANELS / 2;                                    // half a panel's angle
const RIB = { half: 0.15, deep: 0.12 };                           // half a rib's width and how far it stands out: broad raised bands (17, 20)
// The roundels (33, 40, 41, 43): two columns to a panel, a finned frame about 0.45 across round a
// lens about 0.25. On the upright wall the two columns sit side by side in level rows, ROW apart
// from ROW0 (33, 40, 41); up the dome's lean they go staggered by half a row (44). Rows that would
// cross the band of lamps are left out.
const LENS = 0.22;                                                // roundel(d)'s d
const FRAME = 1.07;                                               // the frame drawn this much over roundel(d): 0.45 across
const ROW = 0.58;                                                 // from one row of a column to the next
const ROW0 = -0.68;                                               // column A's first row
const COLS = [{ u: -0.33, phase: 0, rise: 0 }, { u: 0.33, phase: 0.5, rise: 0 }];   // across the panel from its middle, and the column's offset in rows up the lean and on the upright wall
const FLATS = 0.21;                                               // half a roundel's height
const OVER = 0.2;                                                 // how far a frame may stand over the eave, where the wall is still near upright
const SPAN = ROW;                                                  // the rows up the lean, along the dome in metres
const REACH = 1.5;                                                // the lean's rows stop this far (from the middle) short of the canopy
// The way into the corridors (plan.js MOUTH): a round-headed arch cut through the wall at BACK,
// across the back panel and into the two either side of it, and closed by a leaf that is the wall
// itself there: the same panels in the same plane, the ribs' feet, the dark band and the roundels,
// built with the rest of the wall and only kept apart so that it can move. Shut, nothing in the
// room tells it from the wall (43, 21, 26, 16). It gives to feet pressed against it: it sinks
// back into the wall's depth and slides up out of sight, and a dark reveal runs back from the
// wall to where the corridor starts. It is drawn from the room's side only.
const MOUTH_AXIS = PIT + MOUTH.axis;                              // the middle of the arch's round
// The arch at `x` across from its middle: its top, and under it the floor or its round's lower
// side; null where it does not reach.
const mouthTop = (x) => (mouthOver(x) === null ? null : PIT + mouthOver(x));
const mouthFoot = (x) => (Math.abs(x) <= MOUTH.half ? PIT - 0.05 : PIT + mouthUnder(x));
// How far across from the mouth's middle a point [x, y, z] stands, and the point `x` across and
// `s` out from the middle along BACK.
const acrossOf = (p) => p[0] * Math.cos(BACK) - p[2] * Math.sin(BACK);
const mouthAt = (x, y, s) => [Math.sin(BACK) * s + Math.cos(BACK) * x, y, Math.cos(BACK) * s - Math.sin(BACK) * x];
// The wall round the doors, which box.js builds a bulkhead for: its face, half its width, how far
// from the middle the panels keep clear of the doors' frame, and the doors' top.
const BULKHEAD = { face: FLAT.face, half: FLAT.half, clear: 0.8, over: THRESHOLD.room[1] + THRESHOLD.high * THRESHOLD.scale + 0.05, side: 1.185 };
// The dark band round the wall at the console's height, and the pairs of bars of three bulbs on it.
const BAND = { y: 1.35, tall: 0.16, deep: 0.12 };
const BARS = { panels: [1, 4, 7, 9, 14, 17, 20], bulbs: 3, across: 0.17, r: 0.075, gap: 0.2 };
// The bay over the stair and the gallery: the dome's lean stops at its sides, closed by cheeks
// from the dome up to the bay's roof. The roof leans in from the wall's top at BAY.top to the
// canopy's rim at BAY.crown, LINTEL out from the middle, ribbed and set with roundels, so seen
// from the walkway it reads as more of the dome, never a flat slab (44), and the eye of one on the
// gallery, under it everywhere, looks out level across the whole room.
const LINTEL = CANOPY.r + 0.05;
const COLLAR = Math.min(1.34, CANOPY.r);           // the collar's flare out to the disc, from the housing's r 0.94 at CROWN
// The bay's roof: its height at `r` from the middle, and its way into the room as [out, up].
const roofY = (r) => BAY.top + ((BAY.crown - BAY.top) * (WALL - r)) / (WALL - LINTEL);
const ROOF_N = (() => {
  const [dr, dy] = [WALL - LINTEL, BAY.crown - BAY.top];
  const n = Math.hypot(dr, dy);
  return [-dy / n, -dr / n];
})();
const AMBER = '#FFB868';
const FLIGHT = '#20D8B0';                           // the green-teal the room floods with in flight (25)
const REST = '#2A1C0A';                             // the warm the roundels throw on the struts at home

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const bandOf = (y) => Math.min(3, Math.max(0, Math.floor((y + 0.9) / 0.85)));
// Whether a bearing is over the stair and the gallery, where the wall stands open as a bay (plan.js BAY).
const inBay = (a) => wrap(a) >= BAY.a0 && wrap(a) <= BAY.a1;

///////////////
// Drawing
///////////////

// The wall's glow, in grey: the wall's own emissive colour is multiplied by it, so amber at home
// and teal in flight. One tile is a whole panel wide and a row tall: aged plate, patched darker and
// lighter, a little warmer where the lenses sit (their light on the plate is halo()'s), grime
// gathered toward the ribs, and along the row's foot the seam where one hammered plate meets the
// next, grimed over, with its line of rivets (40, 41, 33).
const GLOW = { w: 256, h: 96 };
// Where the two columns' lenses fall on the tile, as shares of it: across from the panel's middle,
// and up from the row (ROW0 and the column's rise), canvas rows running down.
const LENS_AT = (wide) => {
  const up = (phase) => 1 - ((((ROW0 / ROW + phase) % 1) + 1) % 1);
  return COLS.map(({ u, rise }) => [0.5 - u / wide, up(rise)]);
};
function drawGlow(pen, w, h, wide) {
  pen.fillStyle = '#343434';
  pen.fillRect(0, 0, w, h);
  // Pixels to the metre across and up: the tile is a panel wide and a row tall, so a round pool
  // is drawn squeezed across to stay round on the wall.
  const sx = w / wide;
  const sy = h / ROW;
  const round = (x, y, r, stops) => {
    for (const [dx, dy] of [[0, 0], [0, h], [0, -h], [w, 0], [-w, 0]]) {
      pen.save();
      pen.translate(x * w + dx, y * h + dy);
      pen.scale(sx / sy, 1);
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, r * sy);
      for (const [at, ink] of stops) g.addColorStop(at, ink);
      pen.fillStyle = g;
      pen.fillRect(-r * sy, -r * sy, 2 * r * sy, 2 * r * sy);
      pen.restore();
    }
  };
  // The aged plate: broad soft patches of darker and lighter bronze, so no two stretches glow alike.
  for (let k = 0; k < 40; k += 1) {
    const x = hash(k * 3.3 + 2);
    const y = hash(k * 5.1 + 4);
    const r = 0.06 + 0.16 * hash(k * 7.9 + 6);
    round(x, y, r, hash(k * 2.7) > 0.45 ? [[0, `rgba(8,8,8,${plain ? 0.45 : 0.28})`], [1, 'rgba(8,8,8,0)']] : [[0, 'rgba(70,70,70,0.35)'], [1, 'rgba(70,70,70,0)']]);   // the darker patches fainter, so the plates glow evenly (the target)
  }
  // A faint warmth where each upright row's lenses sit; the light they throw on the plate is each
  // roundel's own halo (halo()), which follows the roundels up the lean and round the bay as well.
  // At the lowest graphics level there are no halos: the lit pools are drawn here instead, as before.
  const pool = plain ? [[0, '#FFFFFF'], [0.3, '#C8C8C8'], [0.6, '#5A5A5A'], [1, 'rgba(38,38,38,0)']] : [[0, 'rgba(110,110,110,0.5)'], [1, 'rgba(110,110,110,0)']];
  for (const [x, y] of LENS_AT(wide)) round(x, y, plain ? 0.4 : 0.42, pool);
  for (let k = 0; k < 900; k += 1) {
    pen.fillStyle = hash(k * 2.3) > 0.5 ? 'rgba(255,255,255,0.1)' : 'rgba(10,10,10,0.25)';
    pen.fillRect(hash(k * 1.7) * w, hash(k * 3.1) * h, 1 + 3 * hash(k * 4.3), 1 + 2 * hash(k * 5.9));
  }
  // Stained dark toward the ribs either side, where grime gathers on the plate's edges (33, 41).
  const stain = pen.createLinearGradient(0, 0, w, 0);
  stain.addColorStop(0, 'rgba(8,6,4,0.8)');
  stain.addColorStop(0.14, 'rgba(8,6,4,0)');
  stain.addColorStop(0.86, 'rgba(8,6,4,0)');
  stain.addColorStop(1, 'rgba(8,6,4,0.8)');
  pen.fillStyle = stain;
  pen.fillRect(0, 0, w, h);
  // The seam between one plate and the next, under each row: grime gathered over it, a dark cut, a
  // pale lip below it and a line of rivet heads along it.
  const seam = pen.createLinearGradient(0, h * 0.8, 0, h);
  seam.addColorStop(0, 'rgba(8,6,4,0)');
  seam.addColorStop(1, 'rgba(8,6,4,0.6)');
  pen.fillStyle = seam;
  pen.fillRect(0, h * 0.8, w, h * 0.2);
  pen.fillStyle = 'rgba(4,3,2,0.95)';
  pen.fillRect(0, h - 3, w, 3);
  pen.fillStyle = 'rgba(150,150,150,0.5)';
  pen.fillRect(0, 0, w, 1);
  for (let k = 0; k < 14; k += 1) {
    const x = ((k + 0.5) / 14) * w;
    pen.fillStyle = 'rgba(0,0,0,0.6)';
    disc(pen, x + 1, h - 6, 2.2);
    pen.fillStyle = 'rgba(200,200,200,0.55)';
    disc(pen, x, h - 7, 1.6);
  }
}
// The glow map laid on the wall's uv in metres: a tile a panel wide and a row tall.
function glowMap(wide) {
  const texture = canvasTex(GLOW.w, GLOW.h, (pen, w, h) => drawGlow(pen, w, h, wide));
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / wide, 1 / ROW);
  return texture;
}
// The light a roundel's lens throws on the plate round its frame: a quad lying on the plate under
// the frame, drawn over the plate by multiplying what is there, so it lights the crust and the
// grime as they are and takes on the wall's colour, amber at home and teal in flight. Full under the
// frame and at its rim, dying a hand's breadth out (33, 40, 41).
const HALO = 1.08;                                                 // the quad's side, in metres: the halo reaches about a roundel's width out round its frame
function halo() {
  const texture = canvasTex(128, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.34, '#FFFFFF');
    g.addColorStop(0.5, '#A8A8A8');
    g.addColorStop(0.72, '#383838');
    g.addColorStop(1, '#000000');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  texture.colorSpace = THREE.NoColorSpace;
  const material = basic('#FFFFFF', { opacity: 1, depthWrite: false, fog: false });
  material.map = texture;
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.DstColorFactor;                         // the plate's colour times the halo, added to it
  material.blendDst = THREE.OneFactor;
  material.polygonOffset = true;
  material.polygonOffsetFactor = -1;
  material.polygonOffsetUnits = -4;
  return material;
}
const HALO_LIGHT = new THREE.Color(plain ? '#ECE2D2' : '#FFDCA8').multiplyScalar(plain ? 1.22 : 2.2);  // how much it adds at its full: amber, twice the plate again, so each roundel pools light on the rust (the target)

// A ribbed hose's skin: dark grey rings along it.
function drawHose(pen, w, h) {
  pen.fillStyle = '#34322F';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 2; i += 1) {
    pen.fillStyle = '#0E0D0C';
    pen.fillRect((i / 2) * w, 0, w / 3, h);
  }
}

///////////////
// Shapes
///////////////

// Flat triangles gathered one at a time, each corner with a texture coordinate; made into one
// mesh at the end.
function sheet() {
  const position = [];
  const uv = [];
  return {
    tri(a, b, d, ta = [0, 0], tb = [0, 0], td = [0, 0]) {
      position.push(...a, ...b, ...d);
      uv.push(...ta, ...tb, ...td);
    },
    // A triangle turned to face `toward`, whichever way its corners run.
    toward(n, a, b, d, ta, tb, td) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
      const dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
      if (dot >= 0) this.tri(a, b, d, ta, tb, td);
      else this.tri(a, d, b, ta, td, tb);
    },
    face(n, a, b, c, d, ta, tb, tc, td) {
      this.toward(n, a, b, c, ta, tb, tc);
      this.toward(n, a, c, d, ta, tc, td);
    },
    mesh(parent, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

// A flat panel of the wall between two ribs: `at(u, y, d)` gives its point u across from its
// middle, y up and d out from its face into the room. `wide` is its width.
function facet(a0, a1) {
  const [ax, , az] = polar(a0, WALL, 0);
  const [bx, , bz] = polar(a1, WALL, 0);
  const wide = Math.hypot(bx - ax, bz - az);
  const across = [(bx - ax) / wide, (bz - az) / wide];
  const mid = (a0 + a1) / 2;
  const inward = [-Math.sin(mid), -Math.cos(mid)];
  const cx = (ax + bx) / 2;
  const cz = (az + bz) / 2;
  return { wide, mid, inward: [inward[0], 0, inward[1]], at: (u, y, d = 0) => [cx + across[0] * u + inward[0] * d, y, cz + across[1] * u + inward[1] * d] };
}

// The dome's line from the eave (s = 0) to the canopy's rim (s = 1), from plan.js: its distance
// from the middle, its height, and which way is into the room there (in and down).
function arc(s) {
  const { r, y } = domeAt(s);
  const [p, q] = [domeAt(Math.max(0, s - 1e-3)), domeAt(Math.min(1, s + 1e-3))];
  const dr = q.r - p.r;
  const dy = q.y - p.y;
  const n = Math.hypot(dr, dy);
  return { r, y, n: [-dy / n, dr / n] };
}
const DOME = 14;                                    // rings up the dome
const PALE = 0.9;                                   // where the plain pale ring at the dome's top starts, along it: a narrow ring, the roundels run high (20, 44)
// Where the lintel stands, as a point along the dome: the ring at LINTEL.
const SB = Math.acos(((LINTEL - CANOPY.r) / (WALL - CANOPY.r)) ** (LEAN / 2)) / (Math.PI / 2);
const SS = [...Array.from({ length: DOME + 1 }, (_, j) => j / DOME), SB].sort((a, b) => a - b);
const RINGS = SS.map((s) => ({ s, ...arc(s) }));
const AT_SB = SS.indexOf(SB);
// How far along the dome each ring is, in metres from the eave.
const CUM = RINGS.map((ring, j) => RINGS.slice(1, j + 1).reduce((sum, q, i) => sum + Math.hypot(q.r - RINGS[i].r, q.y - RINGS[i].y), 0));
const LONG = CUM[CUM.length - 1];
// The wall's glow: its emissive colour and level; the dome carries the same, so the two never
// part at the eave.
// The wall leaning in over the eave and the dome face down toward the room's lamps and catch
// more of them than the upright plates do; the target's wall is one even gold. Faces turned down
// give back a share less, so the upper rows sit at the plates' level. Not at the lowest level.
function evenLean(material) {
  if (plain) return;
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.call(material) ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    was?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= 1.0 - 0.45 * smoothstep(0.05, 0.6, -(vec4(normal, 0.0) * viewMatrix).y);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => key + '-lean';
}
const WALL_GLOW = plain ? { color: '#BC7E3C', level: 1.5 } : { color: '#A68452', level: 1.9 };  // plates of rusted bronze, darker between the roundels and lit amber round each (the target); the lowest graphics level has the same bronze, with its own pools in the glow map (17, 33, 40)
const CLAMP = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// A rib along a line of points on the wall and dome, each with its way into the room, its
// tangent across and a scale (the rib tapers as the dome narrows): the face standing out and its
// two sides, `half` either side of the line. The crust is laid on in metres, across the rib and
// along it.
function rib(target, line, half = RIB.half, deep = RIB.deep) {
  let run = 0;
  for (let i = 0; i < line.length - 1; i += 1) {
    const [p, n, t, k = 1] = line[i];
    const [q, m, s, l = 1] = line[i + 1];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    if (long < 1e-4) continue;
    const put = (o, nn, tt, side, d, scale) => [o[0] + tt[0] * side * half * scale + nn[0] * d * scale, o[1] + tt[1] * side * half * scale + nn[1] * d * scale, o[2] + tt[2] * side * half * scale + nn[2] * d * scale];
    const pl = put(p, n, t, -1, 0, k);
    const pr = put(p, n, t, 1, 0, k);
    const pfl = put(p, n, t, -1, deep, k);
    const pfr = put(p, n, t, 1, deep, k);
    const ql = put(q, m, s, -1, 0, l);
    const qr = put(q, m, s, 1, 0, l);
    const qfl = put(q, m, s, -1, deep, l);
    const qfr = put(q, m, s, 1, deep, l);
    const w = half * 2;
    target.face(n, pfl, pfr, qfr, qfl, [0, run], [w, run], [w, run + long], [0, run + long]);
    target.face(t.map((x) => -x), pl, pfl, qfl, ql, [0, run], [deep, run], [deep, run + long], [0, run + long]);
    target.face(t, pfr, pr, qr, qfr, [0, run], [deep, run], [deep, run + long], [0, run + long]);
    run += long;
  }
}

///////////////
// The wall and the dome
///////////////

// The row heights of a column of roundels from `lo` to `hi`, clear of the band of lamps.
const rowsOf = (phase, lo, hi) => {
  const rows = [];
  for (let k = -2; k < 40; k += 1) {
    const y = ROW0 + (k + phase) * ROW;
    if (y < lo - 1e-6 || y > hi + 1e-6) continue;
    if (Math.abs(y - BAND.y) < FLATS + BAND.tall / 2 + 0.05 && y < EAVE) continue;
    rows.push(y);
  }
  return rows;
};
// The turn that lays a frame on a surface facing the middle with its normal `n` (in the vertical
// plane, as [out, up]) at bearing `a`, spun as the wall's hexagons are.
const turnOf = (a, n, spin = Math.PI / 6) => {
  const tilt = Math.atan2(-n[1], -n[0]);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a + Math.PI)
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), spin));
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [e.x, e.y, e.z];
};

// The panels, ribs and roundels round the wall and on the flat wall round the doors, the dark band
// with its lamp bars, the dome over them up to the canopy, the bay, and the corridor's mouth.
// Returns the lenses' materials by band and the dome's, which idle lights; and the collar's.
function walls(room, mats) {
  const crust = crustSkin();
  const wide0 = facet(RIBS[0], RIBS[1]).wide;
  const glowSkin = glowMap(wide0);
  for (const material of [mats.panel, mats.rib]) {
    material.map = crust;
    material.bumpMap = crust;
    material.bumpScale = 2.2;
    material.color.set(material === mats.panel ? (plain ? '#DDB684' : '#D2AC78') : plain ? '#8A7C62' : '#8E6E46');  // rusted bronze, the ribs darker than the panels (17, 41; the target)
    material.needsUpdate = true;
  }
  mats.rib.emissive.set(plain ? '#2A2418' : '#2C2418');  // dim bronze-brown
  if (!plain) mats.rib.emissiveMap = crust;               // the ribs' own light shows their crust, never a flat tan
  mats.rib.emissiveIntensity = plain ? 0.15 : 19;  // darker than the lit plates, but lit bronze, not black (17, 41; the target)
  mats.panel.emissive.set(WALL_GLOW.color);
  mats.panel.emissiveMap = glowSkin;
  mats.panel.emissiveIntensity = WALL_GLOW.level;
  // Worn lightly, so the room's shade takes them: the crust is their own.
  metal(mats.panel, { grime: 0.25, chips: 0, relief: 0 });
  evenLean(mats.panel);
  metal(mats.rib, { grime: 0.4, chips: 0.02, relief: 0 });
  const lenses = [mats.lens, mats.lens.clone(), mats.lens.clone(), mats.lens.clone()];
  const bayLens = mats.lens.clone();
  bayLens.color.multiplyScalar(0.75);
  const sheets = { panel: sheet(), rib: sheet(), band: sheet(), reveal: sheet() };
  // The leaf over the way into the corridors: its own panels, ribs, band and roundels, in a group that moves.
  const leafGroup = new THREE.Group();
  leafGroup.name = 'tardis-mouth-leaf';
  room.add(leafGroup);
  const leaf = { panel: sheet(), rib: sheet(), band: sheet(), marks: heap(leafGroup) };
  const marks = heap(room);
  const bars = heap(room);
  const frame = roundel(LENS);
  // The room's own roundel frames, so the room's shade (worn.js shadeRoom) is theirs alone: the
  // corridors' roundels are drawn in mats.fins and lie outside it.
  const fins = metal(mats.fins.clone(), { grime: 0.3, chips: 0, relief: 0 });
  const glowOn = halo();
  glowOn.color.copy(HALO_LIGHT);
  const haloQuad = new THREE.PlaneGeometry(HALO, HALO).translate(0, 0, 0.004);
  // The frame drawn broad and deep, its fins standing out (40, 41); the lens a square cut round by
  // its picture's alpha, so it is truly round, lying just over the frame's twelve-sided hole.
  frame.frame.scale(FRAME, FRAME, 1.6);
  frame.lens = new THREE.PlaneGeometry(LENS * 1.2, LENS * 1.2).translate(0, 0, 0.044);
  // The source's lenses are not all at one level: some burn low (17, 21, 33).
  const film = new THREE.CircleGeometry(LENS * 0.62, 16).translate(0, 0, 0.047);
  const dimmer = basic('#000000', { opacity: 0.16, depthWrite: false });
  const dimmest = basic('#000000', { opacity: 0.34, depthWrite: false });
  const ladder = facetOf(LADDER.a);
  const doorEdge = Math.atan2(BULKHEAD.half, BULKHEAD.face);
  // A bulb: the front half of a smooth sphere, facing +z.
  const bulb = new THREE.SphereGeometry(BARS.r, 16, 6, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  const housing = new THREE.BoxGeometry(BARS.across * BARS.bulbs + 0.05, BARS.r * 2 + 0.04, 0.05);
  // One roundel at `at`, turned as `turn` and `lensTurn`, its lens in `lens`; `g` its size.
  const put = (at, turn, lensTurn, y, lens = lenses[bandOf(y)], g = 1, into = marks) => {
    const size = [g, g, g];
    into.put(fins, frame.frame, at, turn, size);
    if (!plain) into.put(glowOn, haloQuad, at, lensTurn, size);
    into.put(lens, frame.lens, at, lensTurn, size);
    const n = hash(at[0] * 3.1 + at[1] * 7.7 + at[2] * 1.3);
    if (n < 0.34 && g > 0.6) into.put(n < 0.12 ? dimmest : dimmer, film, at, lensTurn, size);
  };
  const flatPut = (at, yaw, y, lens, g = 1, into = marks) => put(at, [0, yaw, Math.PI / 6], [0, yaw, 0], y, lens, g, into);
  // Round the wall, every panel clear of the bulkhead.
  RIBS.forEach((a0, k) => {
    const a1 = RIBS[(k + 1) % PANELS] + (k === PANELS - 1 ? TAU : 0);
    const middle = wrap((a0 + a1) / 2);
    if (Math.abs(middle) < doorEdge) return;
    const { wide, at, inward, mid } = facet(a0, a1);
    const bottom = PIT - 0.05;
    const back = Math.abs(wrap(middle - BACK)) < 5 * HALF;             // the back panel and the two either side of it, which the way into the corridors cuts
    const uv = (u, y) => [u + wide / 2, y];
    if (back) mouth(sheets, leaf, wide, at, inward, bottom, uv);
    else sheets.panel.face(inward, at(-wide / 2, bottom), at(wide / 2, bottom), at(wide / 2, EAVE), at(-wide / 2, EAVE), uv(-wide / 2, bottom), uv(wide / 2, bottom), uv(wide / 2, EAVE), uv(-wide / 2, EAVE));
    COLS.forEach(({ u, rise }, c) => {
      rowsOf(rise, ROW0, EAVE + OVER - FLATS).forEach((y, row) => {
        const onLeaf = back && nearMouth(at(u, y), y);                 // a roundel on the leaf, or over its edge, goes with it
        if (k === ladder && Math.abs(u - uOn(LADDER.a, a0, a1)) < 0.55 && y < PERCH.y + 1.3) return;
        if (Math.abs(wrap(mid + (u / wide) * (a1 - a0))) < doorEdge + 0.06) return;  // behind the flat wall's end: never half a roundel at the join (13, 14)
        flatPut(at(u, y, 0.002 + 0.003 * ((row + c) % 2)), mid + Math.PI, y, undefined, 1, onLeaf ? leaf.marks : marks);
      });
    });
    // The dark band round the wall, and on it a pair of bars of bulbs at some bearings. Across the
    // leaf the band is the leaf's.
    const span = bandSpan(at, wide, back);
    const y0 = BAND.y - BAND.tall / 2;
    const y1 = BAND.y + BAND.tall / 2;
    const banded = (target, [w0, w]) => {
      target.face(inward, at(w0, y0, BAND.deep), at(w, y0, BAND.deep), at(w, y1, BAND.deep), at(w0, y1, BAND.deep));
      target.face([0, 1, 0], at(w0, y1, 0), at(w, y1, 0), at(w, y1, BAND.deep), at(w0, y1, BAND.deep));
      target.face([0, -1, 0], at(w0, y0, 0), at(w, y0, 0), at(w, y0, BAND.deep), at(w0, y0, BAND.deep));
    };
    if (back) {
      const whole = wide / 2 - RIB.half;
      const rest = !span ? [[-whole, whole]] : span[0] > -whole + 1e-6 ? [[-whole, span[0]]] : span[1] < whole - 1e-6 ? [[span[1], whole]] : [];
      for (const piece of rest) banded(leaf.band, piece);
    }
    if (span) {
      banded(sheets.band, span);
      if (BARS.panels.includes(k)) {
        for (const side of [-1, 1]) {
          const centre = side * (BARS.gap / 2 + (BARS.across * BARS.bulbs) / 2);
          bars.put(mats.band, housing, at(centre, BAND.y, BAND.deep + 0.015), [0, mid + Math.PI, 0]);
          for (let b = 0; b < BARS.bulbs; b += 1) bars.put(mats.bulb, bulb, at(centre + (b - (BARS.bulbs - 1) / 2) * BARS.across, BAND.y, BAND.deep + 0.04), [0, mid + Math.PI, 0]);
          const [gx, , gz] = at(centre, BAND.y, BAND.deep + 0.32);  // clear of the bulbs, so its quad never cuts the middle one in half (40)
          glow(room, '#FFD8A0', 0.8, gx, BAND.y, gz, 0.5);
        }
      }
    }
    // Over the stair and the gallery the wall stands upright to the bay's roof, dark.
    if (inBay(middle)) bayRoundels(mid, flatPut, put);
    // The lean: frames laid on the dome's facets in two staggered columns, shrinking with the panel.
    COLS.forEach(({ u, phase, rise }) => {
      for (let L = SPAN * (0.55 - 0.6 * phase); L < LONG; ) {
        const here = along(L);
        if (here.r < CANOPY.r + REACH) break;
        L += SPAN * CLAMP(here.r / WALL, 0.7, 1);
        if (here.y - Math.max(...rowsOf(rise, ROW0, EAVE + OVER - FLATS)) < 2 * FLATS + 0.06) continue;  // never touching the upright column's top roundel at the eave (43)
        const b = mid + (u / wide) * (a1 - a0);
        if (inBay(b) && here.r > LINTEL - 0.3) continue;
        if (inBay(b - 0.04) !== inBay(b + 0.04)) continue;
        if (Math.abs(wrap(b)) < doorEdge + 0.05) continue;
        const g = CLAMP((here.r / WALL) * 1.1, 0.3, 1);
        const chord = (here.r * Math.cos(HALF)) / Math.cos(b - mid);
        const [x, y, z] = polar(b, chord, here.y);
        const out = [here.n[0] * Math.sin(b) * 0.004, here.n[1] * 0.004, here.n[0] * Math.cos(b) * 0.004];
        put([x + out[0], y + out[1], z + out[2]], turnOf(mid, here.n), turnOf(mid, here.n, 0), here.y, lenses[3], g);
      }
    });
  });
  // The ribs up the wall either side of every panel, and on over the dome to the canopy.
  RIBS.forEach((a) => {
    const t = [Math.cos(a), 0, -Math.sin(a)];
    const wallFoot = Math.abs(wrap(a)) < doorEdge - 0.03 ? null : PIT - 0.05;
    const down = [-Math.sin(a), 0, -Math.cos(a)];
    const line = [];
    if (wallFoot !== null) {
      // A rib over the way into the corridors stands on its arch, as high as the arch is under the
      // rib's nearer edge, and its foot below that is the leaf's.
      const off = Math.abs(wrap(a - BACK)) < Math.PI / 2 ? Math.max(0, WALL * Math.abs(Math.sin(wrap(a - BACK))) - RIB.half) : Infinity;
      const ground = mouthTop(off) ?? wallFoot;
      if (ground > wallFoot) rib(leaf.rib, [[polar(a, WALL, wallFoot), down, t], [polar(a, WALL, ground), down, t]]);
      line.push([polar(a, WALL, Math.max(wallFoot, ground)), down, t]);
    }
    if (inBay(a)) {
      // Up the bay's back wall to its roof, and on across the lintel.
      line.push([polar(a, WALL, BAY.top), down, t]);
      line.push([polar(a, LINTEL, BAY.crown), [ROOF_N[0] * Math.sin(a), ROOF_N[1], ROOF_N[0] * Math.cos(a)], t, CLAMP(LINTEL / WALL, 0.35, 1)]);
      rib(sheets.rib, line);
      rib(sheets.rib, RINGS.slice(AT_SB).map((ring) => [polar(a, ring.r, ring.y), [ring.n[0] * Math.sin(a), ring.n[1], ring.n[0] * Math.cos(a)], t, CLAMP(ring.r / WALL, 0.35, 1)]));
      return;
    }
    for (const ring of RINGS) line.push([polar(a, ring.r, ring.y), [ring.n[0] * Math.sin(a), ring.n[1], ring.n[0] * Math.cos(a)], t, CLAMP(ring.r / WALL, 0.35, 1)]);
    rib(sheets.rib, line);
  });
  // The flat wall round the doors: the same panels laid on its face either side of the doors'
  // frame and over it, up to where the dome meets it; a rib up each side of the recess, and the
  // roundels. No rib crosses over the doors: it would stand at head height.
  const flat = (x, y, d = 0) => [x, y, BULKHEAD.face - 0.004 - d];
  const top = (x) => domeY(Math.hypot(x, BULKHEAD.face)) - 0.03;
  const back = [0, 0, -1];
  // Each strip's glow is laid so the pools of its tile fall on its roundels: the right one on
  // column A's, the left on column B's, the one over the doors as the panels'.
  const poolA = (0.5 + COLS[0].u / wide0) * wide0;
  const poolB = (0.5 + COLS[1].u / wide0) * wide0;
  const strips = [[BULKHEAD.clear, BULKHEAD.half, PIT, poolA - BULKHEAD.side - wide0 / 2], [-BULKHEAD.half, -BULKHEAD.clear, PIT, poolB + BULKHEAD.side - wide0 / 2], [-BULKHEAD.clear, BULKHEAD.clear, BULKHEAD.over, 0]];
  for (const [x0, x1, y0, shift] of strips) {
    const steps = Math.max(1, Math.round((x1 - x0) / 0.2));
    for (let i = 0; i < steps; i += 1) {
      const xa = x0 + ((x1 - x0) * i) / steps;
      const xb = x0 + ((x1 - x0) * (i + 1)) / steps;
      const ya = Math.max(y0, Math.min(top(xa), top(xb)));
      const uv = (x, y) => [x + wide0 / 2 + shift, y];
      sheets.panel.face(back, flat(xa, y0), flat(xb, y0), flat(xb, ya), flat(xa, ya), uv(xa, y0), uv(xb, y0), uv(xb, ya), uv(xa, ya));
    }
  }
  for (const sx of [-1, 1]) rib(sheets.rib, [[flat(sx * BULKHEAD.clear, PIT), back, [1, 0, 0]], [flat(sx * BULKHEAD.clear, top(BULKHEAD.clear)), back, [1, 0, 0]]]);
  // The roundels: one column each side of the doors, one pair over them.
  const sideAt = [{ x: BULKHEAD.side, phase: COLS[0].rise }, { x: -BULKHEAD.side, phase: COLS[1].rise }];
  for (const { x, phase } of sideAt) {
    rowsOf(phase, ROW0, 4).forEach((y, row) => {
      if (y - FLATS < LANDING + 0.1) return;
      if (y + FLATS > top(x)) return;
      flatPut(flat(x, y, 0.002 + 0.003 * (row % 2)), Math.PI, y, lenses[bandOf(y)]);
    });
  }
  COLS.forEach(({ u }, c) => {
    const y = BULKHEAD.over + 0.27 + 0.0 * c;
    if (y + FLATS < top(u)) flatPut(flat(u, y, 0.002), Math.PI, y, lenses[3]);
  });
  bay(sheets.panel);
  cheekRoundels(flatPut);
  marks.done();
  bars.done();
  sheets.panel.mesh(room, mats.panel);
  sheets.rib.mesh(room, mats.rib);
  sheets.band.mesh(room, mats.band);
  sheets.reveal.mesh(room, basic('#050302', { side: THREE.DoubleSide }));
  leaf.marks.done();
  leaf.panel.mesh(leafGroup, mats.panel);
  leaf.rib.mesh(leafGroup, mats.rib);
  leaf.band.mesh(leafGroup, mats.band);
  const dome = vault(room, mats);
  // The roundels' light multiplies what is drawn behind it, so it goes down before the rotor's glass:
  // after it, it burnt the glass white wherever a roundel stood behind.
  room.traverse((o) => { if (o.material === glowOn) o.renderOrder = -1; });
  return { lenses: [...lenses, bayLens].map((material) => ({ material, base: material.color.clone() })), dome, leaf: leafGroup, halo: glowOn };
}

// A point `L` metres up the dome from the eave: its distance from the middle, height, and the
// facet's way into the room as [out, up].
function along(L) {
  let j = 0;
  while (j < CUM.length - 2 && CUM[j + 1] < L) j += 1;
  const f = CLAMP((L - CUM[j]) / (CUM[j + 1] - CUM[j]), 0, 1);
  const [p, q] = [RINGS[j], RINGS[j + 1]];
  const dr = q.r - p.r;
  const dy = q.y - p.y;
  const n = Math.hypot(dr, dy);
  return { r: p.r + dr * f, y: p.y + dy * f, n: [-dy / n, dr / n] };
}

// Which panel a bearing falls on, and how far across it from its middle.
function facetOf(a) {
  return RIBS.findIndex((a0, k) => {
    const a1 = RIBS[(k + 1) % PANELS] + (k === PANELS - 1 ? TAU : 0);
    const d = ((a - a0) % TAU + TAU) % TAU;
    return d < a1 - a0;
  });
}
function uOn(a, a0, a1) {
  const mid = (a0 + a1) / 2;
  return WALL * Math.sin(wrap(a - mid));
}

// The roundels on the bay's back wall above the eave and on up its leaning roof: the panels' two
// columns carried on up the upright wall, on the wall's arc, and over the roof as the
// dome's lean carries them, each clear of the bay's sides (44).
function bayRoundels(mid, flatPut, put) {
  const [dr, dy] = [WALL - LINTEL, BAY.crown - BAY.top];
  const slant = Math.hypot(dr, dy);
  COLS.forEach(({ u, phase, rise }) => {
    const b = wrap(mid + (u / (WALL * Math.sin(HALF))) * HALF);
    if (b < BAY.a0 + 0.07 || b > BAY.a1 - 0.07) return;
    for (const y of rowsOf(rise, EAVE + FLATS, BAY.top - FLATS - 0.05)) flatPut(polar(b, WALL - 0.002, y), b + Math.PI, y);
    const n = [ROOF_N[0] * Math.sin(b), ROOF_N[1], ROOF_N[0] * Math.cos(b)];
    for (let L = SPAN * (1 + 2 * phase); L < slant - FLATS; L += SPAN * 2) {
      const r = WALL - (dr * L) / slant;
      if (r < CANOPY.r + REACH) break;              // where the dome's own rows stop short of the canopy
      const [x, y, z] = polar(b, r, BAY.top + (dy * L) / slant);
      put([x + n[0] * 0.004, y + n[1] * 0.004, z + n[2] * 0.004], turnOf(b, ROOF_N), turnOf(b, ROOF_N, 0), 3.5, undefined, CLAMP(r / WALL, 0.7, 1));
    }
  });
}

// The bay over the stair and the gallery: the wall's back, upright from the eave to the roof, the
// roof leaning in from it to the canopy's rim as the dome does, and the cheeks where the dome's
// lean stops, all in the wall's own lit crusted bronze (`sheetOf`), never a blank dark slab (15, 44).
function bay(sheetOf) {
  const [b0, b1] = [BAY.a0, BAY.a1];
  const slices = 20;
  const turn = (i) => b0 + ((b1 - b0) * i) / slices;
  const roofN = (b) => [ROOF_N[0] * Math.sin(b), ROOF_N[1], ROOF_N[0] * Math.cos(b)];
  const slant = Math.hypot(WALL - LINTEL, BAY.crown - BAY.top);
  for (let i = 0; i < slices; i += 1) {
    const [p, q] = [turn(i), turn(i + 1)];
    const uv = (b, y) => [b * WALL, y];
    // The back wall, from the eave to the roof, facing the middle.
    sheetOf.face([-Math.sin(p), 0, -Math.cos(p)], polar(p, WALL, EAVE), polar(q, WALL, EAVE), polar(q, WALL, BAY.top), polar(p, WALL, BAY.top), uv(p, EAVE), uv(q, EAVE), uv(q, BAY.top), uv(p, BAY.top));
    // The roof, leaning in and up to the lintel, facing down into the room.
    sheetOf.face(roofN((p + q) / 2), polar(p, WALL, BAY.top), polar(q, WALL, BAY.top), polar(q, LINTEL, BAY.crown), polar(p, LINTEL, BAY.crown), [p * WALL, BAY.top], [q * WALL, BAY.top], [q * WALL, BAY.top + slant], [p * WALL, BAY.top + slant]);
  }
  // The sides, on the rings the dome stops at, from the dome up to the roof.
  for (const [b, into] of [[b0, 1], [b1, -1]]) {
    const n = [into * Math.cos(b), 0, -into * Math.sin(b)];
    for (let j = 0; j < AT_SB; j += 1) {
      const [p, q] = [RINGS[j], RINGS[j + 1]];
      sheetOf.face(n, polar(b, p.r, p.y), polar(b, q.r, q.y), polar(b, q.r, roofY(q.r)), polar(b, p.r, roofY(p.r)), [p.r, p.y], [q.r, q.y], [q.r, roofY(q.r)], [p.r, roofY(p.r)]);
    }
  }
}

// The roundels on the bay's two cheeks, facing into the bay: a column up each where the cheek
// is tall enough to hold one, so one on the gallery never stands beside a blank wall.
function cheekRoundels(flatPut) {
  for (const [b, into] of [[BAY.a0, 1], [BAY.a1, -1]]) {
    const n = [into * Math.cos(b), 0, -into * Math.sin(b)];
    for (let r = WALL - 0.45, k = 0; r > 4.2; r -= ROW * 1.2, k += 1) {
      const [low, high] = [domeY(r) + FLATS + 0.08, roofY(r) - FLATS - 0.08];
      for (let y = low + (k % 2) * ROW * 0.5, m = 0; y <= high && m < 2; y += ROW, m += 1) {
        const [x, , z] = polar(b, r, y);
        flatPut([x + n[0] * 0.004, y, z + n[2] * 0.004], b + into * (Math.PI / 2), y);
      }
    }
  }
}

// Whether a roundel at [x, y, z] (y its middle) would touch the way into the corridors, or stand
// within a hand of its edge.
function nearMouth(p, y) {
  const top = mouthTop(Math.max(0, Math.abs(acrossOf(p)) - FLATS - 0.12));
  return top !== null && y - FLATS - 0.12 < top;
}

// The stretch of the dark band across a panel, as [from, to] across it, or null: on a panel the
// mouth cuts, only the part clear of the mouth's round at the band's foot.
function bandSpan(at, wide, cut) {
  const w = wide / 2 - RIB.half;
  if (!cut) return [-w, w];
  const y0 = BAND.y - BAND.tall / 2;
  const clear = Math.sqrt(Math.max(0, MOUTH.r ** 2 - Math.max(0, y0 - MOUTH_AXIS) ** 2)) + 0.05;
  const [xa, xb] = [acrossOf(at(-w, y0)), acrossOf(at(w, y0))];
  const out = [Math.abs(xa) >= clear, Math.abs(xb) >= clear];
  if (out[0] && out[1] && Math.sign(xa) === Math.sign(xb)) return [-w, w];
  if (!out[0] && !out[1]) return null;
  const end = out[0] ? xa : xb;
  const cross = -w + ((Math.sign(end) * clear - xa) / (xb - xa)) * 2 * w;
  return out[0] ? [-w, cross] : [cross, w];
}

// A panel the way into the corridors cuts through: the panel round the arch, laid as upright
// strips over it and under its round's lower sides, and plain strips clear of it; this panel's
// part of the dark reveal, from the panel back to where the corridor starts, and of the floor
// under it; and its part of the leaf, the same strips in the same plane where the arch is.
function mouth(sheets, leaf, wide, at, inward, bottom, uvOf) {
  const x0 = acrossOf(at(0, 0));
  const k = acrossOf(at(1, 0)) - x0;
  const uOf = (x) => (x - x0) / k;
  const us = new Set();
  for (let i = 0; i <= 24; i += 1) us.add(-wide / 2 + (wide * i) / 24);
  for (const x of [-MOUTH.r, -MOUTH.half, MOUTH.half, MOUTH.r]) {
    const u = uOf(x);
    if (u > -wide / 2 && u < wide / 2) us.add(u);
  }
  const cuts = [...us].sort((p, q) => p - q);
  const back = (x, y) => mouthAt(x, y, WALL + MOUTH.deep);
  const quad = (target, n, ua, ub, ya0, ya1, yb0, yb1, d = 0) => target.face(n, at(ua, ya0, d), at(ub, yb0, d), at(ub, yb1, d), at(ua, ya1, d), uvOf(ua, ya0), uvOf(ub, yb0), uvOf(ub, yb1), uvOf(ua, ya1));
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const [ua, ub] = [cuts[i], cuts[i + 1]];
    const [xa, xb] = [x0 + k * ua, x0 + k * ub];
    const mid = (xa + xb) / 2;
    if (mouthTop(mid) === null) {
      quad(sheets.panel, inward, ua, ub, bottom, EAVE, bottom, EAVE);
      continue;
    }
    // Over the arch, under its round's lower side, and the leaf between.
    const [ta, tb] = [mouthTop(xa) ?? mouthFoot(xa), mouthTop(xb) ?? mouthFoot(xb)];
    const [fa, fb] = [mouthFoot(xa), mouthFoot(xb)];
    quad(sheets.panel, inward, ua, ub, ta, EAVE, tb, EAVE);
    if (Math.abs(mid) > MOUTH.half) quad(sheets.panel, inward, ua, ub, bottom, fa, bottom, fb);
    quad(leaf.panel, inward, ua, ub, fa, ta, fb, tb);
    // The reveal along the arch and under its lower sides, and the floor across its foot.
    const edge = (ya, yb) => sheets.reveal.face(inward, at(ua, ya, 0.002), at(ub, yb, 0.002), back(xb, yb), back(xa, ya));
    edge(ta, tb);
    if (Math.abs(mid) > MOUTH.half) edge(fa, fb);
    else sheets.reveal.face([0, 1, 0], at(ua, PIT + 0.003, 0.002), at(ub, PIT + 0.003, 0.002), back(xb, PIT + 0.003), back(xa, PIT + 0.003));
  }
}

// The leaf's rule (plan.js MOUTH), a frame at a time: `feet` is where the owner stands on foot,
// or null. From the console room it gives only to feet held against it: within MOUTH.press of
// where the wall stops them, across its stretch, and all but still, for MOUTH.hold. Walking by
// along the wall is too quick to count, and nothing opens it from further off. Once open it
// stays so while the owner stands by it, and shuts when they walk on into the room. One coming
// back down the corridor finds it opening ahead of them, as any door does. Sets LATCH.mouth, which
// the plan's floor through the wall and the sight of the corridor go by.
export function mouthStep(mouth, feet, dt) {
  const was = mouth.was;
  mouth.was = feet ? [feet.x, feet.z] : null;
  if (!feet) {
    mouth.held = 0;
    mouth.want = false;
  } else {
    const r = Math.hypot(feet.x, feet.z);
    const level = Math.abs(feet.y - PIT) < 0.6;
    const across = Math.abs(acrossOf([feet.x, 0, feet.z]));
    const toward = feet.x * Math.sin(BACK) + feet.z * Math.cos(BACK);     // how far from the room's middle toward the leaf
    if (level && ((across <= MOUTH.walk + 0.05 && toward > 0 && r > mouthStop(across) + 0.03) || r > WALL + 0.05)) {
      // Past where the wall stops the feet: in the way through, or in the corridors beyond.
      mouth.held = 0;
      mouth.want = Math.hypot(across, toward - WALL) < MOUTH.near;
    } else {
      const before = level && toward > 0 && across <= MOUTH.walk + 0.05;
      const speed = was && dt > 0 ? Math.hypot(feet.x - was[0], feet.z - was[1]) / dt : Infinity;
      const pressing = before && r >= mouthStop(across) - MOUTH.press && speed <= MOUTH.slow;
      mouth.held = pressing ? mouth.held + dt : 0;
      if (mouth.held >= MOUTH.hold) mouth.want = true;
      if (!(level && toward > 0 && across <= MOUTH.walk + 0.4 && r >= mouthStop(across) - MOUTH.linger)) mouth.want = false;
    }
  }
  mouth.open = Math.min(1, Math.max(0, mouth.open + ((mouth.want ? 1 : -1) * dt) / MOUTH.seconds));
  LATCH.mouth = mouth.open;
  // Back into the wall's depth over the first quarter, then up out of sight.
  const ease = (p) => p * p * (3 - 2 * p);
  const sunk = ease(Math.min(1, mouth.open / 0.25));
  const risen = ease(Math.max(0, (mouth.open - 0.25) / 0.75));
  mouth.leaf.position.set(Math.sin(BACK) * MOUTH.recede * sunk, (MOUTH.crown + 0.15) * risen, Math.cos(BACK) * MOUTH.recede * sunk);
  mouth.leaf.visible = mouth.open < 1;
  return mouth;
}

// The dome: the panels carrying on up from the eave between the ribs, bronze-gold in the same
// crust as the wall, to the canopy; over the bay only the lintel. Then the small cream canopy and
// the short flared mint-green ringed collar under it, meeting the rotor's housing at CROWN (17,
// 20, 21, 32). Returns the dome's material and the collar's, which idle lights.
function vault(room, mats) {
  const material = mats.panel.clone();
  material.emissiveMap = mats.panel.emissiveMap;
  material.vertexColors = true;
  // The tone shades the dome's glow as well as its colour, a little darker toward the canopy,
  // but lit like the wall all the way up (17, 20).
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  material.customProgramCacheKey = () => 'tardis-dome';
  evenLean(material);
  const position = [];
  const uv = [];
  const color = [];
  const tone = (j) => {
    const k = 0.8 - 0.1 * RINGS[j].s;               // the dome's rows no brighter than the plates under the eave (the target)
    return [k, k, k];
  };
  const wide0 = facet(RIBS[0], RIBS[1]).wide;
  const B = [BAY.a0, BAY.a1];
  RIBS.forEach((r0, k) => {
    const lo = wrap(r0);
    const hi = lo + (RIBS[(k + 1) % PANELS] + (k === PANELS - 1 ? TAU : 0) - r0);
    const cuts = [lo, ...B.filter((b) => b > lo + 1e-6 && b < hi - 1e-6), hi].sort((a, b) => a - b);
    for (let c = 0; c < cuts.length - 1; c += 1) {
      const [x0, x1] = [cuts[c], cuts[c + 1]];
      const over = x0 + (x1 - x0) / 2 >= B[0] && x0 + (x1 - x0) / 2 <= B[1];
      const mid = (x0 + x1) / 2;
      for (let j = over ? AT_SB : 0; j < RINGS.length - 1; j += 1) {
        if (RINGS[j].s >= PALE) break;              // the pale ring covers the rest
        const p = RINGS[j];
        const q = RINGS[j + 1];
        const n = [p.n[0] * Math.sin(mid), p.n[1], p.n[0] * Math.cos(mid)];
        const mapAt = (ring, a) => [((a - lo) / (hi - lo) - 0.5) * 2 * ring.r * Math.sin(HALF) + wide0 / 2, EAVE + CUM[RINGS.indexOf(ring)]];
        const corners = [[polar(x0, p.r, p.y), mapAt(p, x0), tone(j)], [polar(x1, p.r, p.y), mapAt(p, x1), tone(j)], [polar(x1, q.r, q.y), mapAt(q, x1), tone(j + 1)], [polar(x0, q.r, q.y), mapAt(q, x0), tone(j + 1)]];
        for (const order of [[0, 1, 2], [0, 2, 3]]) {
          const [a, b, d] = order.map((i) => corners[i]);
          const u = [b[0][0] - a[0][0], b[0][1] - a[0][1], b[0][2] - a[0][2]];
          const v = [d[0][0] - a[0][0], d[0][1] - a[0][1], d[0][2] - a[0][2]];
          const dot = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
          for (const e of dot >= 0 ? [a, b, d] : [a, d, b]) {
            position.push(...e[0]);
            uv.push(...e[1]);
            color.push(...e[2]);
          }
        }
      }
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.computeVertexNormals();
  room.add(new THREE.Mesh(geometry, material));
  // The canopy: a small cream disc round the rotor's top, closing the dome on its rim.
  // A step down from the kit's cream, so it never outshines the rotor under it (17, 20, 44).
  mats.canopy = mats.ceiling.clone();
  mats.canopy.color.multiplyScalar(0.36);           // a dull cream in the dome's shade, below the rotor's glow (20, 17)
  mats.canopy.color.lerp(new THREE.Color('#4A6A58'), 0.18);  // a little of the rotor's green-cyan under it (20, 44)
  const canopy = new THREE.Mesh(new THREE.RingGeometry(COLLAR - 0.04, CANOPY.r + 0.05, 48, 1).rotateX(Math.PI / 2), mats.canopy);
  canopy.position.y = CANOPY.y;
  room.add(canopy);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(COLLAR, 32).rotateX(Math.PI / 2), mats.canopy);
  cap.position.y = CANOPY.y + 0.01;
  room.add(cap);
  // The dome's highest ring is plain pale cream like the canopy, no roundels and no broad ribs,
  // laid just under the dome from where its lean flattens in to the canopy's rim (20, 44).
  const crown = [];
  for (let k = 0; k <= 3; k += 1) {
    const { r, y } = domeAt(PALE + ((1 - PALE) * k) / 3);
    crown.push(new THREE.Vector2(r - 0.01, y - 0.06));
  }
  // Its own cream, a step down from the canopy's, so the top of the room reads pale but does not glare.
  mats.crown = std('#7A6E58', { rough: 0.85, side: THREE.DoubleSide });
  room.add(new THREE.Mesh(new THREE.LatheGeometry(crown, 32), mats.crown));
  // Thin dark ribs out across the pale ceiling like an umbrella's, one on every panel's rib, from
  // the collar over the canopy and down the pale ring to where the roundels start (20, 44).
  const ink = std('#2A2016', { rough: 0.7, metal: 0.2 });
  const spokes = RIBS.map((a) => new THREE.PlaneGeometry(0.03, CANOPY.r + 0.05 - 0.95).rotateX(Math.PI / 2).translate(0, CANOPY.y - 0.02, (CANOPY.r + 0.05 + 0.95) / 2).rotateY(a));
  const [p, q] = [crown[0], crown[crown.length - 1]];
  for (const a of RIBS) {
    const strip = new THREE.BufferGeometry();
    const at = (r, y, d) => polar(a + d / r, r, y - 0.012);
    strip.setAttribute('position', new THREE.Float32BufferAttribute([...at(p.x, p.y, -0.015), ...at(p.x, p.y, 0.015), ...at(q.x, q.y, 0.015), ...at(p.x, p.y, -0.015), ...at(q.x, q.y, 0.015), ...at(q.x, q.y, -0.015)], 3));
    strip.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2));
    strip.computeVertexNormals();
    spokes.push(strip);
  }
  ink.side = THREE.DoubleSide;
  merge(room, spokes, ink);
  // The collar: a short flare in three ringed steps from the housing's top (r 0.94 at CROWN) out
  // to the disc, mint green and a little lit, a dark lip on each ring.
  const mint = std('#9C9078', { rough: 0.7, metal: 0.05 });             // the stepped collar is a dull cream like the ceiling, not teal or white (20, 44)
  mint.emissive.set('#36463E');                     // and catches the rotor's green-cyan, never outshining it (44, 17)
  mint.emissiveIntensity = 0.2;
  const profile = [[0.94, 0], [1.0, 0.05], [1.03, 0.05], [1.05, 0.09], [1.1, 0.09], [1.13, 0.14], [1.2, 0.14], [1.26, 0.19], [1.34, 0.2]].map(([r, y]) => [0.94 + ((r - 0.94) * (COLLAR - 0.94)) / 0.4, y]);
  const flare = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, CROWN + y)), 24), mint);
  flare.material.side = THREE.DoubleSide;
  room.add(flare);
  const lip = std('#4A4030', { rough: 0.6, metal: 0.3 });
  for (const [r, y] of [[1.04, 0.05], [1.12, 0.09], [1.22, 0.14]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.94 + ((r - 0.94) * (COLLAR - 0.94)) / 0.4, 0.016, 4, 24).rotateX(Math.PI / 2), lip);
    ring.position.y = CROWN + y;
    room.add(ring);
  }
  return { dome: { material, base: material.emissive.clone() }, collar: { material: mint, base: mint.emissive.clone(), paint: mint.color.clone(), level: mint.emissiveIntensity } };
}

///////////////////
// Cables and hoses
///////////////////

// The cables and hoses across the dome, as [from, to, sag, radius, hose], hung in slack bundles of
// two or three strands side by side: from round the collar out to the dome, across the room from
// one side of the dome to the other, and draped from limb to limb across the struts once coral.js
// gives their lines. Each hangs between the struts and well over every head.
const onDome = (a, s, inset = 0.12) => {
  const { r, y } = domeAt(s);
  return polar(a, r - inset, y);
};
function drapes() {
  const hung = [];
  const paths = coralPart.strutPaths?.() ?? [];
  // A bundle: `count` strands from `from` to `to`, each a little to one side and lower than the one before.
  const bundle = (from, to, sag, r, count, seed, ribbed) => {
    const along2 = [to[0] - from[0], to[2] - from[2]];
    const long = Math.hypot(...along2) || 1;
    const side = [-along2[1] / long, along2[0] / long];
    for (let s = 0; s < count; s += 1) {
      const off = (s - (count - 1) / 2) * (r * 2.2);
      const drop = 0.04 * s;
      const move = (p) => [p[0] + side[0] * off, p[1] - drop, p[2] + side[1] * off];
      hung.push([move(from), move(to), sag * (1 + 0.1 * (s - 1)), r * (1 - 0.12 * hash(seed + s)), ribbed || (s === count - 1 && count > 2)]);
    }
  };
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.25 * hash(i * 3.7) + 0.2;
    bundle(polar(a, COLLAR - 0.04 - 0.08 * hash(i * 6.3), CANOPY.y - 0.05), onDome(a + 0.25 * (hash(i * 1.3) - 0.5), 0.3 + 0.2 * hash(i * 5.1)), 1.2 + 1.2 * hash(i * 2.9), 0.06, 3, i * 3, i % 3 !== 1);
  }
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.5;
    bundle(onDome(a, 0.5 + 0.1 * hash(i * 6.1)), onDome(a + 1.1 + 0.5 * hash(i * 7.3), 0.55), 1.4 + 0.8 * hash(i * 8.7), 0.075, 2, i * 5 + 40, true);
  }
  // Across the struts: from a point on one strut's limb to a point on the next one's.
  if (paths.length > 1) {
    paths.forEach((path, i) => {
      const here = path.limbs?.[1];
      const next = paths[(i + 1) % paths.length].limbs?.[0];
      if (!here || !next) return;
      const [mine, yours] = [here, next].map((points) => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))));
      bundle(mine.getPointAt(0.3 + 0.1 * hash(i * 4.1)).toArray(), yours.getPointAt(0.3 + 0.1 * hash(i * 9.7)).toArray(), 0.5 + 0.4 * hash(i * 1.9), 0.045, 2, i * 7 + 90, i % 2 === 0);
    });
  }
  // None hangs lower than 2.4 m over the platform, and none crosses the bay. One that would hang
  // as a straight rod is left out: a cable with no slack is no cable.
  return hung.flatMap(([from, to, sag, r, hose]) => {
    const spot = (u) => [from[0] + (to[0] - from[0]) * u, from[2] + (to[2] - from[2]) * u];
    const crossing = [0, 0.25, 0.5, 0.75, 1].some((u) => {
      const [x, z] = spot(u);
      return inBay(Math.atan2(x, z)) && Math.hypot(x, z) > LINTEL - 0.4;
    });
    if (crossing) return [];
    const clear = Math.min(sag, (from[1] + to[1]) / 2 - 2.4, Math.min(from[1], to[1]) - 2.4);
    return clear < 0.3 ? [] : [[from, to, clear, r, hose]];
  });
}

// The cables and hoses.
function fittings(room, mats) {
  const hose = std(plain ? '#FFFFFF' : '#A8A49C', { rough: 0.45, metal: 0.1, flat: plain });         // ribbed conduit, a sheen along each rib (17, 21, 40)
  hose.map = canvasTex(32, 8, drawHose);
  hose.map.wrapS = THREE.RepeatWrapping;
  hose.map.repeat.set(70, 1);
  hose.bumpMap = hose.map;
  hose.bumpScale = 3;
  for (const [from, to, sag, r, isHose] of drapes()) cable(room, from, to, sag, r, isHose ? hose : mats.rubber, 8);
}

///////////////
// The room
///////////////

// The fill light over the whole inside. The console room is dark and lives on its lamps and its
// glow, so its fill is low; the other rooms keep the fill they were built under, and it eases from
// one to the other as the owner walks between them. In flight the console room's fill rises and
// turns teal-cyan.
const AIR = { console: 0.27, flight: 0.16, elsewhere: 1.2, ease: 2.5 };
const FOG = { rest: 0.018, flight: 0.1 };           // the haze's density at home and in flight
// The three amber pools low on the wall (bearing, height).
const POOLS = [[1.2, 0.1], [Math.PI, 0.3], [-2.0, 0.1]];

// The room's lights and air, and the shell. Returns what idle moves.
export function build({ scene, zones, mats }) {
  scene.background = new THREE.Color('#070402');
  scene.fog = new THREE.FogExp2('#140A04', FOG.rest);
  const air = new THREE.HemisphereLight('#FFB070', '#1E0E04', AIR.console);
  scene.add(air);
  const room = zones.console;
  const pools = POOLS.map(([a, y]) => {
    const light = new THREE.PointLight(AMBER, 7, 10, 1.2);
    light.position.set(...polar(a, WALL - 1.1, y));
    room.add(light);
    return { light, base: light.intensity };
  });
  // A warm up-light under the walkway at the doors' end, lighting the door-side flanks of the two
  // struts that flank it and the walkway's underside from the floor below, as the set's floor
  // lamps do (15, 20, 44). It sits under the grating, so the walkway's top takes none of it.
  const doorsEnd = new THREE.PointLight(AMBER, 6, 7.5, 1.2);
  doorsEnd.position.set(...polar(0, 4.6, -0.5));
  room.add(doorsEnd);
  pools.push({ light: doorsEnd, base: doorsEnd.intensity });
  const { lenses, dome: shell, leaf, halo: haloed } = walls(room, mats);
  const { dome, collar } = shell;
  const coral = { skins: [] };                    // the struts are coral.js's (plan.js STRUTS)
  fittings(room, mats);
  const wall = { material: mats.panel, base: mats.panel.emissive.clone(), level: mats.panel.emissiveIntensity };
  const washed = [
    { material: mats.rib, base: mats.rib.emissive.clone(), glow: true },
    ...[mats.ceiling, mats.canopy, mats.crown, mats.under, mats.foam, mats.cream, mats.panel, mats.rib, mats.frame].filter(Boolean).map((material) => ({ material, base: material.color.clone() })),
  ];
  return {
    discs: lenses, dome, collar, coral, wall, bulb: mats.bulb, pools, washed, halo: haloed,
    air: { light: air, level: AIR.console, t: null, sky: air.color.clone(), ground: air.groundColor.clone() },
    fog: scene.fog, haze: scene.fog.color.clone(),
    shine: 1, away: 0, wash: 0, last: null,
    mouth: { leaf, open: 0, held: 0, want: false, was: null },
  };
}

// How teal the room is meant to be: lit through the take-off, the vortex and orbit, and dying
// away as it lands home (25).
function washFor(drive) {
  const phase = drive.phase ?? 'docked';
  if (phase === 'lift' || phase === 'vortex' || phase === 'orbit' || phase === 'jump' || phase === 'drop') return 1;
  if (phase === 'land') return drive.outside === 'orbit' ? 1 : (drive.flight ?? 0);
  return 0;
}

// The lenses breathe slowly, band after band up the wall. In flight they swell and flicker with
// the rotor, dim to teal, and the room floods teal-cyan: the fill, the lenses, the struts, the wall
// and the dome, eased in over a second at take-off and out as it lands, hazed by the fog's colour
// and density. In orbit the amber sinks further. While the cloister bell rings the amber sinks so
// its red is seen. The console's lights knob sets the room's level, its bell sends a ring of light
// up the walls, and its pump fills the green pool under it, which deck.js lays under the platform.
const GREEN = new THREE.Color(FLIGHT);
const TEAL = new THREE.Color('#0C8466');
const LENS_TEAL = new THREE.Color('#1E7A64');
const SHADE = new THREE.Color('#0C5644');                // what the lit-flat surfaces sink to in the flood
const WARM = new THREE.Color(REST);
const BONE = WARM.clone().lerp(new THREE.Color('#FFD8A0'), 0.1);  // the coral's own light: warm bone to tan under the amber, catching the wall's gold
const DEEP = new THREE.Color('#010604');
const HAZE = new THREE.Color('#06907A');                 // the saturated teal haze the room hangs in in flight (25)
const MINT = new THREE.Color('#1C9A78');                 // the collar's glow in flight
const HOT = new THREE.Color(2.4, 1.75, 1.0);             // the lenses burn past white at the middle and amber at the rim (the target)
const EVEN = new THREE.Color(1, 1, 1);
const heat = new THREE.Color();
const tint = new THREE.Color();
export function idle(t, parts, drive = {}, all = {}) {
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  const desk = all?.console ?? {};
  const flight = drive.flight ?? 0;
  const phase = drive.phase ?? 'docked';
  const here = !drive.zone || drive.zone === 'console';
  const lift = phase === 'lift' ? 0.86 + 0.14 * Math.round(hash(Math.floor(t * 5))) : 1;
  const land = phase === 'land' ? 1 - 0.18 * flight * Math.round(hash(Math.floor(t * 7) + 0.5)) : 1;
  const flicker = lift * land;
  const sink = drive.cloister ? 0.7 : 1;
  const surge = 1 + 0.3 * flight * (0.65 + 0.35 * Math.sin(t * 4.2));
  parts.away += ((phase === 'orbit' ? 1 : 0) - parts.away) * Math.min(1, dt * 0.8);
  parts.wash += (washFor(drive) - parts.wash) * Math.min(1, dt * 2.2);
  const away = parts.away;
  const wash = parts.wash;
  const amber = (1 - 0.2 * away) * sink;
  const want = [1, 0.35, 1.7][desk.level ?? 0] ?? 1;
  parts.shine += (want - parts.shine) * Math.min(1, dt * 3);
  const shine = parts.shine;
  // The bell's ring: a band of light climbing the wall, band after band, then the dome, once.
  const rung = t - (desk.rang ?? -9);
  const ring = (band) => (rung >= 0 && rung < 1.6 ? 0.9 * Math.exp(-(((rung * 4 - band) / 0.7) ** 2)) : 0);
  parts.discs.forEach((disc, i) => {
    const level = (0.84 + 0.16 * Math.sin(t * 0.55 - i * 0.8)) * surge * flicker * amber * Math.min(1.3, shine);
    tint.copy(disc.base).lerp(LENS_TEAL, 0.85 * wash).multiplyScalar(level * (1 - 0.55 * wash));
    if (!plain) tint.multiply(heat.copy(HOT).lerp(EVEN, wash));
    const most = plain ? 1 : 2.6;
    disc.material.color.setRGB(Math.min(most, tint.r + ring(i)), Math.min(most, tint.g + ring(i) * 0.8), Math.min(most, tint.b + ring(i) * 0.5));
  });
  const dome = parts.dome;
  const wall = parts.wall;
  wall.material.emissive.copy(wall.base).lerp(TEAL, wash);
  wall.material.emissiveIntensity = wall.level * flicker * (0.75 + 0.25 * amber) * Math.min(1.4, shine) * (1 - 0.4 * wash);
  // The roundels' light on the plate goes up and down with the wall's own (its colour is the plate's).
  parts.halo.color.copy(HALO_LIGHT).multiplyScalar(Math.min(1.2, wall.material.emissiveIntensity / wall.level));
  // The dome answers as the wall does, colour and level, so the two never part at the eave.
  dome.material.emissive.copy(dome.base).lerp(TEAL, wash);
  dome.material.emissiveIntensity = (wall.material.emissiveIntensity / wall.level) * wall.level * (1 + ring(4));
  // The collar glows mint, and teal and brighter in flight, but not the brightest thing in frame.
  const collar = parts.collar;
  collar.material.emissive.copy(collar.base).lerp(MINT, wash);
  collar.material.emissiveIntensity = collar.level * (1 - 0.15 * wash) * (0.9 + 0.1 * surge);
  collar.material.color.copy(collar.paint).lerp(SHADE, 0.55 * wash);
  // Everything else in the room takes the flood as well (25): the ceiling, ribs, collar and the
  // surfaces lit flat.
  for (const each of parts.washed) {
    if (each.glow) each.material.emissive.copy(each.base).lerp(TEAL, wash).multiplyScalar(1 - 0.55 * wash);
    else each.material.color.copy(each.base).lerp(SHADE, 0.9 * wash);
  }
  for (const skin of parts.coral.skins) {
    skin.material.emissive.copy(BONE).multiplyScalar(Math.min(1.3, shine) * amber).lerp(TEAL, 0.8 * wash).multiplyScalar(1 - 0.88 * wash);
    skin.material.color.copy(skin.base).lerp(SHADE, 0.8 * wash);
  }
  parts.pools.forEach((pool, i) => {
    pool.light.intensity = pool.base * (0.9 + 0.1 * Math.sin(t * 0.7 + i)) * surge * flicker * amber * shine * (1 - 0.97 * wash);
  });
  parts.bulb.emissive.setRGB(1 - 0.7 * wash, 0.44 + 0.48 * wash, 0.1 + 0.67 * wash).multiplyScalar(0.55 * Math.min(1, flicker * Math.min(1.2, shine)));   // warm amber at home, not white
  // The teal under the console is deck.js's: its idle alone sets it.
  // The fill, eased between the console room's and the other rooms', and teal in flight.
  const air = parts.air;
  const level = here ? AIR.console * shine + (AIR.flight - AIR.console * shine) * wash : AIR.elsewhere;
  air.level += (level - air.level) * (air.t === null ? 1 : 1 - Math.exp(-Math.max(0, t - air.t) * AIR.ease));
  air.t = t;
  air.light.intensity = air.level * flicker * (0.85 + 0.15 * sink);
  air.light.color.copy(air.sky).lerp(GREEN, wash);
  air.light.groundColor.copy(air.ground).lerp(DEEP, wash);
  // The haze: the fog's colour turns saturated teal and its density rises, eased, in the console room.
  // The hidden leaf over the way into the corridors, which gives to feet pressed against it.
  mouthStep(parts.mouth, drive.where === 'room' || drive.where === undefined ? drive.feet ?? null : null, dt);
  parts.fog.color.copy(parts.haze).lerp(HAZE, wash);
  const mist = here ? FOG.rest + (FOG.flight - FOG.rest) * wash : FOG.rest;
  parts.fog.density += (mist - parts.fog.density) * Math.min(1, dt * 2.5);
}
