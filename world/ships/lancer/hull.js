// The Lancer's hull, outside: the model Blender writes (hull.glb, read once by lancer.js through
// hullglb.js) carries the skin, the radome, the burnt tail, the spine, the intakes, the wings, the
// fin, the canards, the cannon, the stores, the seams and the lamps' housings. This file lays the
// livery on it (the stencils, the hazard bands, the badge, the soot), lights the lamps in their
// housings and turns the moving surfaces, each a node of the model on its hinge line.
//
// Coordinates are the hull's: +z the nose, +x port.
//
// What this file gives:
//   outside(g, m, made)             lays the livery and the lamps and returns what idle moves
//   idle(t, own, drive)             every frame aboard: the canards, elevons and rudder, the beacon and the strobe
import { THREE, ball, glow, text, fitFont } from '../../../storyboard/rig.js';
import { TAIL, INTAKE, CANARD, WING, FIN, NOZZLE, LAMPS, halfAt, wingY } from './plan.js';
import { PAL, STENCIL, CODE, mats, lit, hash, smooth, stencil, lettering, hazard, badge } from './kit.js';

const lerp = (a, b, k) => a + (b - a) * k;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const V = (a) => new THREE.Vector3(...a);

///////////////
// Where the livery lies: the same surfaces the model is built to (measures.py follows plan.js)
///////////////

// The normal of a surface given as a function of two parameters, at (a, b), turned toward `hint`.
function normalOf(surface, a, b, hint, e = 1e-3) {
  const da = V(surface(a + e, b)).sub(V(surface(a - e, b)));
  const db = V(surface(a, b + e)).sub(V(surface(a, b - e)));
  const n = new THREE.Vector3().crossVectors(da, db).normalize();
  return (n.dot(V(hint)) < 0 ? n.negate() : n).toArray();
}

// The mouth: a D whose flat side is the splitter plate standing off the body, its curve outboard.
const DEE = { cx: INTAKE.x0, cy: (INTAKE.y0 + INTAKE.y1) / 2, rx: INTAKE.x1 - INTAKE.x0, ry: (INTAKE.y1 - INTAKE.y0) / 2, n: 2.6 };
const COWL = 0.06;                                 // the cowl's wall at the lip
const ARCS = 12;                                   // segments round the D
// A point of the D at phi, from -PI / 2 (its foot, on the splitter) through 0 (outboard) to PI / 2
// (its head), grown by `out`.
function dee(phi, out = 0) {
  const [s, c] = [Math.sin(phi), Math.cos(phi)];
  return [DEE.cx + (DEE.rx + out) * Math.abs(c) ** (2 / DEE.n), DEE.cy + (DEE.ry + out) * Math.sign(s) * Math.abs(s) ** (2 / DEE.n)];
}
// How far the cowl has faired into the body at z (0 full, at the lip; 1 merged), and how far its
// edges over and under the diverter have closed onto the body.
const pull = (z) => smooth((INTAKE.lip - 0.6 - z) / (INTAKE.lip - 0.6 - INTAKE.merge));
// A point of the cowl's outer skin at z and phi (port side).
function cowlAt(z, phi) {
  const [x, y] = dee(phi, COWL);
  return [x + (halfAt(z, y) - 0.02 - x) * pull(z), y, z];
}
// The aerofoil's half-thickness at chord share v, for a thickness of 1: NACA's four-digit section
// with a closed trailing edge (its greatest, at 0.3, is 0.5).
const naca = (v) => 5 * (0.2969 * Math.sqrt(v) - 0.126 * v - 0.3516 * v ** 2 + 0.2843 * v ** 3 - 0.1036 * v ** 4);
// A point of a surface's upper (s 1) or lower (s -1) skin at span share u and chord share v.
function foil(f, u, v, s) {
  const p = f.at(u, v);
  const h = s * f.thick(u) * naca(clamp(v));
  return [p[0] + f.up[0] * h, p[1] + f.up[1] * h, p[2] + f.up[2] * h];
}
const zero = () => 0;
const one = () => 1;

// The wing, port side: forward-swept, drooping by its anhedral, its root a little inside the body.
const WINGF = {
  at(u, v) {
    const x = WING.root + (WING.tip - WING.root) * u;
    const [le, te] = [lerp(WING.rootLE, WING.tipLE, u), lerp(WING.rootTE, WING.tipTE, u)];
    return [x, wingY(x), le + (te - le) * v];
  },
  up: [Math.sin(WING.anhedral), Math.cos(WING.anhedral), 0],
  thick: (u) => lerp(WING.thick[0], WING.thick[1], u),
};
const spanOf = (x) => (Math.abs(x) - WING.root) / (WING.tip - WING.root);
// The fin: on the spine and the tail, its root a little into them; thickness stands along x.
const FINF = {
  at(u, v) {
    const root = [lerp(FIN.rootLE[0], FIN.rootTE[0], v), lerp(FIN.rootLE[1], FIN.rootTE[1], v)];
    const tip = [lerp(FIN.tipLE[0], FIN.tipTE[0], v), lerp(FIN.tipLE[1], FIN.tipTE[1], v)];
    return [0, lerp(root[1], tip[1], u), lerp(root[0], tip[0], u)];
  },
  up: [1, 0, 0],
  thick: (u) => lerp(FIN.thick[0], FIN.thick[1], u),
};
// The canard, port side: on the cowl's top, a little dihedral, its root a little into the cowl.
const CANF = {
  at(u, v) {
    const x = CANARD.root + (CANARD.tip - CANARD.root) * u;
    const [le, te] = [lerp(CANARD.rootLE, CANARD.tipLE, u), lerp(CANARD.rootTE, CANARD.tipTE, u)];
    return [x, CANARD.y + (x - CANARD.root) * Math.tan(CANARD.dihedral), le + (te - le) * v];
  },
  up: [-Math.sin(CANARD.dihedral), Math.cos(CANARD.dihedral), 0],
  thick: (u) => lerp(CANARD.thick[0], CANARD.thick[1], u),
};
///////////////
// Markings
///////////////

// A stencil laid on the skin: its middle at `at`, facing along `normal`, its width along `along`, a
// little off the surface; lit as the skin is, so it reads as paint in shade and in light.
function lay(parent, w, h, draw, at, normal, along, lift = 0.012) {
  const mesh = stencil(parent, w, h, draw);
  const z = V(normal).normalize();
  const x = V(along).addScaledVector(z, -V(along).dot(z)).normalize();
  const y = new THREE.Vector3().crossVectors(z, x);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  mesh.position.copy(V(at)).addScaledVector(z, lift);
  const painted = new THREE.MeshStandardMaterial({ map: mesh.material.map, transparent: true, roughness: 0.6, metalness: 0.05, depthWrite: false });
  painted.polygonOffset = true;
  painted.polygonOffsetFactor = -2;
  painted.polygonOffsetUnits = -2;
  mesh.material.dispose();
  mesh.material = painted;
  return mesh;
}

// The rescue panel under the port sill: an orange arrow outline toward the canopy's release, the
// word in it, and the small print under it.
function rescue(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const m = h * 0.08;
  pen.strokeStyle = PAL.rescue;
  pen.lineWidth = h * 0.05;
  pen.beginPath();
  pen.moveTo(m, m);
  pen.lineTo(w * 0.80, m);
  pen.lineTo(w - m, h * 0.36);
  pen.lineTo(w * 0.80, h * 0.64);
  pen.lineTo(m, h * 0.64);
  pen.closePath();
  pen.stroke();
  const big = fitFont(pen, 'RESCUE', w * 0.62, Math.round(h * 0.40), STENCIL, 700, 2);
  text(pen, 'RESCUE', w * 0.42, h * 0.37, { font: big, color: PAL.rescue, align: 'center', base: 'middle', track: '2px' });
  const small = fitFont(pen, 'CANOPY JETTISON HANDLE BEHIND PANEL', w * 0.92, Math.round(h * 0.16), STENCIL, 600, 1);
  text(pen, 'CANOPY JETTISON HANDLE BEHIND PANEL', w / 2, h * 0.84, { font: small, color: PAL.rescue, align: 'center', base: 'middle', track: '1px' });
}

// The red inverted triangle that warns of the ejection seat, with its words over it.
function warning(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const words = fitFont(pen, 'EJECTION SEAT', w * 0.94, Math.round(h * 0.14), STENCIL, 700, 1);
  text(pen, 'EJECTION SEAT', w / 2, h * 0.11, { font: words, color: PAL.accent, align: 'center', base: 'middle', track: '1px' });
  const tri = (inset, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(w * 0.12 + inset, h * 0.26 + inset * 0.6);
    pen.lineTo(w * 0.88 - inset, h * 0.26 + inset * 0.6);
    pen.lineTo(w / 2, h * 0.96 - inset * 1.2);
    pen.closePath();
    pen.fill();
  };
  tri(0, PAL.accent);
  tri(w * 0.07, PAL.white);
  tri(w * 0.11, PAL.accent);
}

// The hazard band behind each intake lip, with DANGER over it.
function chevrons(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  hazard(pen, 0, h * 0.24, w, h * 0.76, 5);
  const words = fitFont(pen, 'DANGER', w * 0.94, Math.round(h * 0.16), STENCIL, 700, 1);
  text(pen, 'DANGER', w / 2, h * 0.12, { font: words, color: PAL.accent, align: 'center', base: 'middle', track: '1px' });
}

// The lance badge on a white disc, for the red fin.
function finBadge(pen, w, h) {
  badge(pen, w, h);
  pen.globalCompositeOperation = 'destination-over';
  pen.fillStyle = PAL.white;
  pen.beginPath();
  pen.arc(w / 2, h / 2, Math.min(w, h) * 0.49, 0, Math.PI * 2);
  pen.fill();
  pen.globalCompositeOperation = 'source-over';
}

// Soot streaking forward from the nozzle along the flank: darkest at the tail (the right of the
// panel), fading forward and toward its top and bottom edges.
function soot(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const along = pen.createLinearGradient(0, 0, w, 0);
  along.addColorStop(0, 'rgba(42,39,38,0)');
  along.addColorStop(0.55, 'rgba(42,39,38,0.35)');
  along.addColorStop(1, 'rgba(42,39,38,0.75)');
  pen.fillStyle = along;
  pen.fillRect(0, h * 0.12, w, h * 0.76);
  for (let i = 0; i < 26; i += 1) {
    const y = h * (0.15 + 0.7 * hash(i + 11));
    const from = w * (0.25 + 0.5 * hash(i + 41));
    pen.fillStyle = `rgba(30,28,27,${(0.18 + 0.3 * hash(i + 71)).toFixed(2)})`;
    pen.fillRect(from, y, w - from, Math.max(1, h * 0.015 * (1 + hash(i + 97))));
  }
  const edge = pen.createLinearGradient(0, 0, 0, h);
  edge.addColorStop(0, 'rgba(0,0,0,1)');
  edge.addColorStop(0.22, 'rgba(0,0,0,0)');
  edge.addColorStop(0.78, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = edge;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

function markings(g) {
  for (const side of [-1, 1]) {
    const flank = (z, y) => [side * halfAt(z, y), y, z];
    const onFlank = (z, y) => [flank(z, y), normalOf(flank, z, y, [side, 0, 0])];
    const aft = [0, 0, -side];
    // LN-03 on the intake flank, the hazard band behind the lip.
    const cowl = (z, phi) => {
      const p = cowlAt(z, phi);
      return [side * p[0], p[1], p[2]];
    };
    const onCowl = (z) => [cowl(z, 0), normalOf(cowl, z, 0, [side, 0, 0])];
    lay(g, 0.74, 0.26, lettering([CODE]), ...onCowl(0.62), aft);
    lay(g, 0.20, 0.40, chevrons, ...onCowl(INTAKE.lip - 0.11), aft);
    // NO STEP on the wing root, readable from behind the wing.
    const u = spanOf(1.85);
    const top = (a, c) => {
      const p = foil(WINGF, a, c, 1);
      return [side * p[0], p[1], p[2]];
    };
    lay(g, 0.46, 0.11, lettering(['NO STEP']), top(u, 0.45), normalOf(top, u, 0.45, [0, 1, 0]), [-1, 0, 0], 0.008);
    // Soot streaking forward from the nozzle; it reads the same either way up, so it runs aft on both sides.
    lay(g, 1.5, 0.82, soot, ...onFlank(TAIL + 0.78, NOZZLE.y), [0, 0, -1], 0.014);
    // The badge on the fin.
    const fside = (a, c) => foil(FINF, a, c, side);
    lay(g, 0.62, 0.62, finBadge, fside(0.55, 0.42), normalOf(fside, 0.55, 0.42, [side, 0, 0]), aft, 0.006);
    if (side < 0) continue;
    // Under the port sill: the rescue panel ahead of the ladder's door, the seat warning behind it.
    lay(g, 0.80, 0.30, rescue, ...onFlank(3.30, 2.36), aft);
    lay(g, 0.26, 0.30, warning, ...onFlank(1.72, 2.46), aft);
  }
}

///////////////
// Lamps
///////////////

// The lenses of the flashing lamps, dark when off.
let lenses = null;
function lens() {
  if (!lenses) {
    lenses = {
      red: new THREE.MeshStandardMaterial({ color: '#5C1C17', roughness: 0.25, metalness: 0.1 }),
      white: new THREE.MeshStandardMaterial({ color: '#8A9096', roughness: 0.25, metalness: 0.1 }),
    };
  }
  return lenses;
}

// The glows round the nav lamps on the cannon pods (red on the port, +x) and the white tail lamp,
// whose lenses the model has; the beacon on the spine and the strobe under the belly, which flash,
// as bulbs on the model's bases. All glow; none is a light.
function lamps(g) {
  glow(g, PAL.red, 0.6, ...LAMPS.port, 0.85);
  glow(g, PAL.green, 0.6, ...LAMPS.starboard, 0.85);
  glow(g, '#FFF6E8', 0.45, ...LAMPS.tail, 0.85);
  const flasher = (at, color, off, way) => {
    const bulb = ball(g, 0.04, off, at[0], at[1] + way * 0.05, at[2], 6, 4, false);
    const halo = glow(g, color, 0.9, at[0], at[1] + way * 0.05, at[2], 0.95);
    halo.visible = false;
    return { bulb, halo, on: lit(color), off };
  };
  const beacon = flasher(LAMPS.beacon, PAL.red, lens().red, 1);
  const strobe = flasher(LAMPS.belly, '#F4F8FF', lens().white, -1);
  return { beacon, strobe };
}

///////////////
// The hull
///////////////

// How the moving surfaces stand on the berth: the canards' leading edges a little down, the
// elevons drooped, as they rest with no pressure in the hydraulics.
const PARK = { canard: -0.06, elevon: 0.05 };

// A node of the model that turns about the line from its pivot `a` to `b` (measures.py's hinge
// lines): the axis, in the node's parent's coordinates, kept on the node for idle.
function hinged(node, a, b) {
  node.userData.axis = V(b).sub(V(a)).normalize();
  return node;
}
const turn = (node, angle) => node.quaternion.setFromAxisAngle(node.userData.axis, angle);

// The hinge lines, port side (measures.py CANARD_HINGE, ELEVON_HINGES, RUDDER_HINGE).
const CANARD_HINGE = [[1.02, 2.44, 0.655], [2.90, 2.506, 0.655]];
const ELEVON_HINGES = [[[1.126, 1.807, -5.463], [3.192, 1.700, -3.048]], [[3.340, 1.692, -2.875], [5.554, 1.577, -0.288]]];
const RUDDER_HINGE = [[0.0, 3.179, -7.405], [0.0, 5.287, -8.325]];
const flip = (side) => (p) => [side * p[0], p[1], p[2]];

export function outside(g, m, made) {
  mats();
  const flash = lamps(g);
  markings(g);
  const nodes = made?.nodes ?? {};
  const canards = [];
  const elevons = [];
  for (const [side, s] of [[1, 'l'], [-1, 'r']]) {
    const f = flip(side);
    const c = nodes['canard_' + s];
    if (c) {
      hinged(c, f(CANARD_HINGE[0]), f(CANARD_HINGE[1]));
      c.userData.up = side;
      // NO STEP on the canard, readable from behind it, carried on its node.
      const top = (a, v) => f(foil(CANF, a, v, 1));
      const mark = lay(c, 0.36, 0.085, lettering(['NO STEP']), top(0.48, 0.45), normalOf(top, 0.48, 0.45, [0, 1, 0]), [-1, 0, 0], 0.006);
      mark.position.sub(c.position);
      canards.push(c);
    }
    ['in', 'out'].forEach((k, i) => {
      const e = nodes['elevon_' + s + '_' + k];
      if (!e) return;
      hinged(e, f(ELEVON_HINGES[i][0]), f(ELEVON_HINGES[i][1]));
      e.userData.down = side;
      elevons.push(e);
    });
  }
  const rudder = nodes.rudder ? hinged(nodes.rudder, ...RUDDER_HINGE) : null;
  const own = { canards, elevons, rudder, ...flash };
  idle(0, own, { phase: 'docked', t: 0 });
  return own;
}

///////////////
// Moving
///////////////

// Every frame aboard: on the berth the canards and elevons stand parked; as the Lancer lifts they
// come alive and hold a gentle trim, the rudder with them. The beacon flashes once a second and the
// strobe twice every 1.6 seconds, all the while the owner is aboard.
export function idle(t, own, drive = {}) {
  if (!own?.canards) return;
  const phase = drive.phase ?? 'docked';
  const now = drive.t ?? t;
  const live = phase === 'docked' ? 0 : phase === 'lift' || phase === 'land' ? clamp(drive.flight ?? 0) : 1;
  const trim = 0.04 * Math.sin(now * 0.9) + 0.015 * Math.sin(now * 2.3 + 1);
  for (const flap of own.canards) turn(flap, flap.userData.up * lerp(PARK.canard, 1.5 * trim, live));
  for (const flap of own.elevons) turn(flap, flap.userData.down * lerp(PARK.elevon, -trim, live));
  if (own.rudder) turn(own.rudder, live * 0.03 * Math.sin(now * 0.6));
  const beat = (period, starts, long) => {
    const k = ((now % period) + period) % period;
    return starts.some((start) => k >= start && k < start + long);
  };
  const show = (lamp, on) => {
    lamp.bulb.material = on ? lamp.on : lamp.off;
    lamp.halo.visible = on;
  };
  show(own.beacon, now > 0 && beat(1.0, [0], 0.14));
  show(own.strobe, now > 0 && beat(1.6, [0.3, 0.45], 0.05));
}
