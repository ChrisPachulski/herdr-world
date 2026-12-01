// The Heron's engine end and what it throws, and the ground equipment that stays on its berth
// (design.md, "Engine end and ground equipment").
//
// Under the base plate: the plate in gold foil and soot inside a short dark lip where the thrust
// section's faces end (09, 13, 41); the feed lines and the manifold round the throat; the main bell on
// its gimbal ring with its two actuators, an open bell with an inside, copper at the throat going to
// heat-tinted metal with stiffener bands and a bare lip, the injector face up in it (09, 41); and the
// three vernier nozzles between the fins.
//
// What it throws, all of it from plan.js flightState and the time: white vapour pouring from the fin
// roots, the base and the umbilical's plug before ignition and rolling over the deck (43); at ignition
// the exhaust striking the blast plate and rolling up round the thrust section as a ball of fire and
// smoke (04); sparks and grit thrown out as it lifts (40); a plume as long as the vehicle at full
// thrust, white at the bell and orange further out with shock diamonds, cut where it meets the deck
// and spread across it in a fan of fire (34, 35); dust rolling out along the deck under it, lit orange
// near the plume (35, 39); the bell dull red after the cut on landing (42); in vacuum next to nothing
// past the white-hot throat (41); puffs at the thruster quads and the fin roots; and the burn's light
// on the deck, the base and the fins' undersides.
//
// On the berth round it: the blast plate under the bell, a chock at each pad, the fuel umbilical mast
// whose arm swings clear as the engine lights (04), a ground power cart (43), and a hazard-striped
// keep-out ring painted on the deck. All of it is this ship's own.
//
// What this file gives, as every hull part does (body.js puts them together):
//   build(g, m, view)        builds into the hull group and returns what burn moves
//   burn(own, state, t)      every frame aboard: the engine's look for plan.js flightState
//   shown(own)               what of the burn is on show now (none of it when cold)
//
// Cold, `state.main` 0 with no vapour, wash or thruster firing (docked), nothing burns and nothing
// shows. The ground equipment and what the burn throws on the deck are in groups made with ground()
// (userData.ground), so they stay on the berth when the ship leaves and body.flying() leaves them out.
// Everything the burn shows is shrunk to nothing while it is off, so the hull's measure is the hull.
import { THREE, std, canvasTex, fitFont, text } from '../../../storyboard/rig.js';
import { ground } from '../stock.js';
import { ENGINE, RCS, FINS, PROFILE, CHAMFER, octagon, reachAt } from './plan.js';
import { hash, hullMaterials, FACE, bin, block, rod, pipe, plate, mesh, quad } from './kit.js';

const PI = Math.PI;
const TAU = PI * 2;
const clamp = (v, low = 0, high = 1) => Math.min(high, Math.max(low, v));
const smooth = (p) => p * p * (3 - 2 * p);
const ease = (a, b, x) => smooth(clamp((x - a) / (b - a)));
const frac = (v) => ((v % 1) + 1) % 1;
const mix = (a, b, k) => a + (b - a) * k;
const at = (r, a, y) => [r * Math.sin(a), y, r * Math.cos(a)];      // a point at radius r on bearing a (atan2(x, z))
const V2 = (points) => points.map(([r, y]) => new THREE.Vector2(r, y));

///////////////
// Measures
///////////////

const BELL = ENGINE.bell;
const DROP = BELL.throat - BELL.exit;                                // the bell's length, throat to exit
const BASE = ENGINE.base - 0.01;                                     // the base plate's face, a centimetre under the hull's own
const VERN = ENGINE.verniers;
const PAD = FINS.pad;
const SKIRT = { deep: 0.14, inset: 0.05, proud: 0.004 };             // the lip round the base: how far it hangs, how thick, how far out of the faces

// The bell's inner wall at s, 0 at the throat to 1 at the exit: a quick flare off the throat that
// straightens toward the exit, between a cone and a parabola.
const bellR = (s) => BELL.r[0] + (BELL.r[1] - BELL.r[0]) * (0.55 * s + 0.45 * (1 - (1 - s) ** 2.5));
const WALL = 0.025;                                                   // the bell's wall
const LIP = BELL.r[1] + 0.035;                                        // the stiffened lip round its exit
const ROWS = [0, 0.12, 0.28, 0.48, 0.72, 1];                          // the stations down the bell

// The plume: [radius in metres, along in lengths of itself] down each shell from the bell's exit,
// the shock diamonds' places and sizes, and its length. In air it runs from about the ship's height
// over the deck at idle to the length of the ship at full thrust (34); in vacuum it is short, wide
// and faint (41).
const SHELLS = {
  core: [[0.56, 0], [0.5, -0.06], [0.36, -0.15], [0.16, -0.26], [0.02, -0.34]],
  mid: [[0.7, 0], [0.8, -0.08], [0.82, -0.26], [0.6, -0.5], [0.24, -0.7], [0.03, -0.8]],
  outer: [[0.76, 0], [0.98, -0.1], [1.2, -0.36], [1.16, -0.66], [0.7, -0.9], [0.05, -1.0]],
};
const DIAMONDS = [[-0.05, 0.24], [-0.11, 0.2], [-0.17, 0.15]];        // [along, radius]
const REACH = { air: [5, 17], vacuum: 4.5 };                          // the plume's length at idle and at full thrust in air; in vacuum
const POOL = 0.018;                                                   // the height of the light pool and the fan of fire over the deck

// The exhaust turned out along the deck where the plume strikes it, [r, y] in metres at full spread.
const SKIRL = [[0.85, 1.5], [1.5, 0.7], [2.9, 0.2], [4.4, 0.02]];

// The ground equipment, in hull metres: the umbilical mast between the +60 and 180 degree fins, its
// arm reaching to the thrust section and swinging `swing` clear; the power cart parked on the +x side
// outside the keep-out ring, clear of the blast; the keep-out ring.
const MAST = { a: (2 * PI) / 3, r: 3.55, side: 0.34, high: 3.6, arm: 3.05, plug: 2.27, swing: 1.25 };
const CART = { at: [6.85, 0, -0.6], long: 1.5, wide: 0.8, high: 0.7, wheel: 0.17 };
const RING = { r: [5.65, 5.88], y: 0.012 };
const CHOCK = { wide: 0.5, high: 0.15, deep: 0.24 };

// Where vapour vents before ignition: the fill and drain valves at each fin's root, round the bell
// under the base, and the umbilical's plug. `out` is the bearing it pours away on (none: all round).
const VENTS = [
  ...FINS.bearings.map((a) => ({ at: at(FINS.root.r + 0.3, a, 1.3), out: a })),
  { at: [0, 1.3, 0], out: null },
  { at: at(MAST.plug, MAST.a, MAST.arm), out: MAST.a },
];

// How many of each kind of particle: the billows of vapour, smoke and dust, big and small; the blobs
// of the ball of fire; the sparks, each with its trail; the blobs in one thruster's puff.
const BILLOWS = [64, 56];
const FIRE = 56;
const SPARKS = 48;
const TRAIL = 3;
const JET = 5;

///////////////
// Textures, drawn once
///////////////

// A vertical ramp of colours for a lathe's canvas, its bottom at the lathe's first point.
function ramp(stops) {
  return (pen, w, h) => {
    const g = pen.createLinearGradient(0, h, 0, 0);
    for (const [k, colour] of stops) g.addColorStop(k, colour);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  };
}

// A soft round spot, white at the heart: `stops` are [k, alpha] out from the middle.
function spot(stops) {
  return (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [k, alpha] of stops) g.addColorStop(k, `rgba(255,255,255,${alpha})`);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  };
}

let drawn = null;
function textures() {
  if (drawn) return drawn;
  const tiled = (w, h, draw) => {
    const map = canvasTex(w, h, draw);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    return map;
  };
  drawn = {
    // The base plate: gold foil blankets taped in panels, copper at the edges, silver tape over the
    // seams, sooted black round the throat and streaked out toward the corners (09, 13).
    base: canvasTex(512, 512, (pen, w, h) => {
      pen.fillStyle = '#B48A34';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i += 1) {
        const x = hash(i * 3 + 1) * w;
        const y = hash(i * 3 + 2) * h;
        const k = hash(i * 3 + 3);
        pen.fillStyle = k > 0.66 ? '#E6C46A' : k > 0.33 ? '#9C7426' : '#C99A3C';
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + 6 + 14 * hash(i + 4000), y + 4 * hash(i + 5000) - 2);
        pen.lineTo(x + 8 * hash(i + 6000), y + 8 + 10 * hash(i + 7000));
        pen.fill();
      }
      pen.strokeStyle = '#7E5A1C';
      pen.lineWidth = 3;
      for (let k = 1; k < 4; k += 1) {
        pen.beginPath();
        pen.moveTo((k * w) / 4, 0);
        pen.lineTo((k * w) / 4, h);
        pen.moveTo(0, (k * h) / 4);
        pen.lineTo(w, (k * h) / 4);
        pen.stroke();
      }
      pen.fillStyle = '#B9BDC0';
      for (const k of [0.25, 0.75]) {
        pen.fillRect(k * w - 5, 0, 10, h);
        pen.fillRect(0, k * h - 5, w, 10);
      }
      pen.strokeStyle = '#A8552E';
      pen.lineWidth = w * 0.05;
      pen.strokeRect(0, 0, w, h);
      const soot = pen.createRadialGradient(w / 2, h / 2, w * 0.04, w / 2, h / 2, w * 0.3);
      soot.addColorStop(0, 'rgba(18,16,14,0.95)');
      soot.addColorStop(0.5, 'rgba(26,22,18,0.6)');
      soot.addColorStop(1, 'rgba(26,22,18,0)');
      pen.fillStyle = soot;
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = 'rgba(22,19,16,0.45)';
      for (let i = 0; i < 90; i += 1) {
        const a = hash(i + 900) * TAU;
        const r0 = w * (0.14 + 0.08 * hash(i + 950));
        const r1 = r0 + w * (0.05 + 0.14 * hash(i + 990));
        pen.lineWidth = 2 + 6 * hash(i + 1030);
        pen.beginPath();
        pen.moveTo(w / 2 + r0 * Math.cos(a), h / 2 + r0 * Math.sin(a));
        pen.lineTo(w / 2 + r1 * Math.cos(a), h / 2 + r1 * Math.sin(a));
        pen.stroke();
      }
    }),
    // The bell outside, the canvas's top at the throat: copper over a dark collar at the throat, a
    // weld line, heat-tinted metal going straw, violet and blue down the skirt with two stiffener
    // bands, darker toward the exit, and a bare bright lip.
    bellOut: canvasTex(64, 256, (pen, w, h) => {
      const g = pen.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#B8643A');
      g.addColorStop(0.12, '#8E4426');
      g.addColorStop(0.16, '#26221F');
      g.addColorStop(0.2, '#7A6A4E');
      g.addColorStop(0.34, '#5E5268');
      g.addColorStop(0.55, '#4A5064');
      g.addColorStop(0.86, '#3A3D46');
      g.addColorStop(0.9, '#24252A');
      g.addColorStop(0.92, '#B4B8BC');
      g.addColorStop(1, '#8E9298');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
      for (const y of [0.42, 0.66]) {
        pen.fillStyle = 'rgba(14,14,18,0.7)';
        pen.fillRect(0, h * y, w, 5);
        pen.fillStyle = 'rgba(210,215,225,0.45)';
        pen.fillRect(0, h * y + 5, w, 2);
      }
      for (let i = 0; i < 40; i += 1) {
        pen.fillStyle = `rgba(${hash(i + 70) > 0.5 ? '90,70,110' : '24,22,26'},${0.15 + 0.25 * hash(i + 80)})`;
        pen.fillRect(hash(i + 90) * w, h * (0.2 + 0.6 * hash(i + 100)), 1 + 2 * hash(i + 110), h * (0.05 + 0.2 * hash(i + 120)));
      }
    }),
    // The bell inside: copper and heat colours at the throat going to soot at the exit.
    bellIn: canvasTex(64, 256, (pen, w, h) => {
      const g = pen.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#D08048');
      g.addColorStop(0.18, '#7A4A30');
      g.addColorStop(0.5, '#3A302A');
      g.addColorStop(0.9, '#1C1A18');
      g.addColorStop(1, '#6E7076');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i += 1) {
        pen.fillStyle = `rgba(12,10,9,${0.2 + 0.3 * hash(i + 300)})`;
        pen.fillRect(hash(i + 310) * w, h * (0.3 + 0.55 * hash(i + 320)), 1 + 2 * hash(i + 330), h * (0.1 + 0.3 * hash(i + 340)));
      }
    }),
    // How the inside glows while it burns: hottest at the throat.
    bellGlow: canvasTex(8, 128, (pen, w, h) => {
      const g = pen.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(0.35, '#B0B0B0');
      g.addColorStop(0.9, '#2A2A2A');
      g.addColorStop(1, '#000000');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    }),
    // The injector face up in the throat: rings of injector holes in a dark plate.
    injector: canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = '#2E2A28';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#6A5E54';
      for (const [r, n] of [[0.12, 6], [0.24, 12], [0.36, 18], [0.46, 24]]) {
        for (let k = 0; k < n; k += 1) {
          pen.beginPath();
          pen.arc(w / 2 + r * w * Math.cos((k / n) * TAU), h / 2 + r * h * Math.sin((k / n) * TAU), w * 0.012, 0, TAU);
          pen.fill();
        }
      }
      pen.fillStyle = '#8A7A68';
      pen.beginPath();
      pen.arc(w / 2, h / 2, w * 0.04, 0, TAU);
      pen.fill();
    }),
    // The plume's shells, the canvas's bottom at the bell. In air: white at the bell going pale
    // yellow, peach and orange further out (04, 34, 35). In vacuum: white-blue, gone within a few
    // metres (41).
    core: canvasTex(4, 256, ramp([[0, '#F4F8FF'], [0.3, '#FFF8E8'], [0.6, '#FFE6B0'], [0.85, '#FFB060'], [1, '#000000']])),
    mid: canvasTex(4, 256, ramp([[0, '#FFF4E0'], [0.25, '#FFD290'], [0.55, '#FF9C4C'], [0.8, '#C85A24'], [1, '#000000']])),
    outer: canvasTex(4, 256, ramp([[0, '#FFC890'], [0.3, '#FF9050'], [0.65, '#B04A20'], [1, '#000000']])),
    vacuum: canvasTex(4, 256, ramp([[0, '#FFFFFF'], [0.15, '#DCE6FF'], [0.45, '#6474C0'], [1, '#000000']])),
    diamond: canvasTex(4, 64, ramp([[0, '#FFF6E0'], [0.5, '#FFFFFF'], [1, '#FFF6E0']])),
    // Streaks through the plume, run down it as it burns.
    streaks: tiled(64, 128, (pen, w, h) => {
      pen.fillStyle = '#9A9A9A';
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i += 1) {
        const k = Math.round(150 + 105 * hash(i + 1200));
        pen.fillStyle = `rgb(${k},${k},${k})`;
        const x = hash(i + 1300) * w;
        const y = hash(i + 1400) * h;
        const long = h * (0.15 + 0.5 * hash(i + 1500));
        for (const dy of [-h, 0, h]) pen.fillRect(x, y + dy, 1 + 3 * hash(i + 1600), long);
      }
    }),
    // A haze lying on the deck: soft billows, wrapped round so the seam does not show.
    cloud: tiled(256, 128, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      for (let i = 0; i < 70; i += 1) {
        const x = hash(i * 2 + 2000) * w;
        const y = h * (0.12 + 0.76 * hash(i * 2 + 2001));
        const r = h * (0.1 + 0.2 * hash(i + 2300));
        const k = Math.round(200 + 55 * hash(i + 2500));
        for (const dx of [-w, 0, w]) {
          const blob = pen.createRadialGradient(x + dx, y, 0, x + dx, y, r);
          blob.addColorStop(0, `rgba(${k},${k},${k},${0.3 + 0.35 * hash(i + 2400)})`);
          blob.addColorStop(0.6, `rgba(${k},${k},${k},${0.12 + 0.12 * hash(i + 2450)})`);
          blob.addColorStop(1, `rgba(${k},${k},${k},0)`);
          pen.fillStyle = blob;
          pen.fillRect(x + dx - r, y - r, r * 2, r * 2);
        }
      }
    }),
    // One billow of vapour, smoke or dust, or one blob of fire: a soft round blob of smaller blobs,
    // faded right out well inside its square so neighbours run together into one cloud.
    blob: canvasTex(64, 64, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      for (let i = 0; i < 9; i += 1) {
        const a = hash(i + 4100) * TAU;
        const d = i ? w * 0.13 * hash(i + 4200) : 0;
        const r = w * (i ? 0.16 + 0.08 * hash(i + 4300) : 0.42);
        const [x, y] = [w / 2 + d * Math.cos(a), h / 2 + d * Math.sin(a)];
        const g = pen.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,255,255,${i ? 0.3 : 0.5})`);
        g.addColorStop(0.5, `rgba(255,255,255,${i ? 0.14 : 0.24})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        pen.fillStyle = g;
        pen.fillRect(0, 0, w, h);
      }
    }),
    // One thruster's puff: condensing propellant, white at the heart going cool grey at the rim, so
    // it reads against the white hull as well as against the dark hangar.
    puff: canvasTex(64, 64, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      for (let i = 0; i < 6; i += 1) {
        const a = hash(i + 4500) * TAU;
        const d = i ? w * 0.14 * hash(i + 4600) : 0;
        const r = w * (i ? 0.2 + 0.1 * hash(i + 4700) : 0.3);
        const [x, y] = [w / 2 + d * Math.cos(a), h / 2 + d * Math.sin(a)];
        const g = pen.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(250,252,255,${i ? 0.6 : 0.95})`);
        g.addColorStop(0.55, `rgba(176,186,202,${i ? 0.45 : 0.65})`);
        g.addColorStop(1, 'rgba(120,130,148,0)');
        pen.fillStyle = g;
        pen.fillRect(0, 0, w, h);
      }
    }),
    // A spark: a hot point with a little halo. The flare at the bell's exit: a wide soft glow.
    spark: canvasTex(32, 32, spot([[0, 1], [0.25, 0.9], [0.5, 0.25], [1, 0]])),
    flare: canvasTex(128, 128, spot([[0, 1], [0.12, 0.7], [0.35, 0.18], [0.7, 0.04], [1, 0]])),
    // Streaks of fire and grit thrown out across the deck, the canvas's x round the ship and y outward.
    rays: tiled(256, 64, (pen, w, h) => {
      pen.clearRect(0, 0, w, h);
      for (let i = 0; i < 120; i += 1) {
        const x = hash(i + 2600) * w;
        const y = hash(i + 2700) * h;
        const g = pen.createLinearGradient(0, y, 0, y + h * 0.5);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, `rgba(255,255,255,${0.25 + 0.5 * hash(i + 2800)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        pen.fillStyle = g;
        for (const dy of [-h, 0]) pen.fillRect(x, y + dy, 1 + 4 * hash(i + 2900), h * 0.5);
      }
    }),
    // The heat on the blast plate under the bell, and the injector's glow.
    hot: canvasTex(64, 64, (pen, w, h) => {
      const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, 'rgba(255,240,210,1)');
      g.addColorStop(0.3, 'rgba(255,150,60,0.8)');
      g.addColorStop(1, 'rgba(120,30,0,0)');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h);
    }),
    // The burn's light lying on the deck round where the plume meets it.
    pool: canvasTex(128, 128, spot([[0, 0.95], [0.2, 0.6], [0.5, 0.2], [0.8, 0.05], [1, 0]])),
    // The blast plate, laid round it: the canvas's x round the plate, its lower half the rim and its
    // upper half the top from the rim (middle) in to the centre (top). Steel in eight segments with
    // a bolt circle near the rim, a scorched middle going out through dull, greyed heat tint to
    // weathered steel: dark enough that it never reads as a glow under a cold bell.
    blast: canvasTex(512, 128, (pen, w, h) => {
      const r = (k) => (h / 2) * k;                                  // the canvas's y for k of the plate's radius
      pen.fillStyle = '#5E6268';
      pen.fillRect(0, 0, w, h);
      const g = pen.createLinearGradient(0, 0, 0, h / 2);
      g.addColorStop(0, '#121110');
      g.addColorStop(0.22, '#221F1C');
      g.addColorStop(0.38, '#38363E');
      g.addColorStop(0.5, '#4A453E');
      g.addColorStop(0.62, '#5C5E62');
      g.addColorStop(1, '#6E7278');
      pen.fillStyle = g;
      pen.fillRect(0, 0, w, h / 2);
      pen.strokeStyle = '#3E4248';
      pen.lineWidth = 2;
      for (let k = 0; k < 8; k += 1) {
        pen.beginPath();
        pen.moveTo((k * w) / 8, r(0.18));
        pen.lineTo((k * w) / 8, h / 2);
        pen.stroke();
      }
      pen.fillStyle = '#2E3238';
      for (let k = 0; k < 48; k += 1) {
        pen.beginPath();
        pen.arc(((k + 0.5) * w) / 48, r(0.93), 2.2, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = 'rgba(16,14,12,0.4)';
      for (let i = 0; i < 80; i += 1) pen.fillRect(hash(i + 3100) * w, r(0.1 + 0.5 * hash(i + 3200)), 2 + 3 * hash(i + 3300), r(0.1 + 0.25 * hash(i + 3400)));
    }),
    // Hazard stripes, yellow and black, for the keep-out ring and the chocks.
    hazard: tiled(64, 32, (pen, w, h) => {
      pen.fillStyle = '#E2B21E';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#1E1E1E';
      for (let k = -1; k < 3; k += 1) {
        pen.beginPath();
        pen.moveTo(k * (w / 2), h);
        pen.lineTo(k * (w / 2) + w / 4, h);
        pen.lineTo(k * (w / 2) + w / 4 + h, 0);
        pen.lineTo(k * (w / 2) + h, 0);
        pen.fill();
      }
    }),
    // The power cart's yellow paint: a panel line round each face, louvres in a band, wear at the edges.
    cart: canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = '#D9A21B';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#8C6A14';
      pen.lineWidth = 3;
      pen.strokeRect(5, 5, w - 10, h - 10);
      pen.fillStyle = '#5A4610';
      for (let k = 0; k < 7; k += 1) pen.fillRect(w * 0.18, h * (0.3 + k * 0.06), w * 0.64, 3);
      pen.fillStyle = 'rgba(70,60,40,0.35)';
      for (let i = 0; i < 40; i += 1) pen.fillRect(hash(i + 3600) < 0.5 ? hash(i + 3700) * 8 : w - hash(i + 3700) * 8, hash(i + 3800) * h, 3, 2 + 6 * hash(i + 3900));
    }),
  };
  return drawn;
}

// The power cart's control face: two meters, three lamps, two switches and its legend.
function cartFace(pen, w, h) {
  pen.fillStyle = '#2A2E33';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#6A7078';
  pen.lineWidth = 3;
  pen.strokeRect(3, 3, w - 6, h - 6);
  for (const [x, label, k] of [[0.22, 'V', 0.62], [0.5, 'A', 0.35]]) {
    const cx = w * x;
    const cy = h * 0.42;
    const r = h * 0.24;
    pen.fillStyle = '#E8E6DE';
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#1A1C20';
    pen.lineWidth = 2;
    for (let i = 0; i <= 8; i += 1) {
      const a = PI * (1.15 + 0.7 * (i / 8));
      pen.beginPath();
      pen.moveTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
      pen.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9);
      pen.stroke();
    }
    const a = PI * (1.15 + 0.7 * k);
    pen.strokeStyle = '#C0301E';
    pen.lineWidth = 3;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85);
    pen.stroke();
    text(pen, label, cx, cy + r * 0.55, { font: `700 ${Math.round(r * 0.45)}px ${FACE}`, color: '#1A1C20', align: 'center', base: 'middle' });
  }
  for (const [y, colour] of [[0.24, '#5CFF8A'], [0.42, '#FFB627'], [0.6, '#5A2018']]) {
    pen.fillStyle = colour;
    pen.beginPath();
    pen.arc(w * 0.74, h * y, h * 0.055, 0, TAU);
    pen.fill();
  }
  pen.fillStyle = '#C9CDD1';
  for (const x of [0.86, 0.93]) pen.fillRect(w * x - 3, h * 0.3, 6, h * 0.22);
  const legend = 'GROUND POWER 28 V DC';
  const font = fitFont(pen, legend, w * 0.86, Math.round(h * 0.12), FACE, 700);
  text(pen, legend, w / 2, h * 0.84, { font, color: '#E8E6DE', align: 'center', base: 'middle' });
}

// A deck stencil: KEEP OUT over ENGINE HAZARD, sized to its plate.
function stencil(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  const big = fitFont(pen, 'KEEP OUT', w * 0.88, Math.round(h * 0.5), FACE, 700);
  text(pen, 'KEEP OUT', w / 2, h * 0.36, { font: big, color: '#E2B21E', align: 'center', base: 'middle' });
  const small = fitFont(pen, 'ENGINE HAZARD', w * 0.76, Math.round(h * 0.24), FACE, 700);
  text(pen, 'ENGINE HAZARD', w / 2, h * 0.8, { font: small, color: '#E2B21E', align: 'center', base: 'middle' });
}

///////////////
// Materials
///////////////

// What never changes, made once for the paint the stable's kit made (`m`).
let kept = null;
function statics(m) {
  if (kept?.m === m) return kept.made;
  const tex = textures();
  const h = hullMaterials(m);
  const stripes = tex.hazard.clone();
  stripes.repeat.set(44, 1);
  stripes.needsUpdate = true;
  const made = {
    bellOut: Object.assign(std('#FFFFFF', { rough: 0.5, metal: 0.35, flat: false }), { map: tex.bellOut }),
    injector: Object.assign(std('#FFFFFF', { rough: 0.8, metal: 0.3 }), { map: tex.injector }),
    nozzle: std('#3A3C42', { rough: 0.5, metal: 0.6, flat: false, side: THREE.DoubleSide }),
    skirt: h.skirt,
    soot: h.soot,
    copper: h.copper,
    foil: h.foil,
    dark: h.dark,
    metal: h.metal,
    steel: std('#C4C8CC', { rough: 0.45, metal: 0.55 }),
    head: std('#D9A21B', { rough: 0.6, metal: 0.1 }),
    hose: std('#1E2124', { rough: 0.85 }),
    plinth: std('#8A8780', { rough: 0.95 }),
    tyre: std('#1A1A1C', { rough: 0.9 }),
    blast: Object.assign(std('#FFFFFF', { rough: 0.6, metal: 0.45, flat: false }), { map: tex.blast }),
    hazard: Object.assign(std('#FFFFFF', { rough: 0.7 }), { map: tex.hazard }),
    cart: Object.assign(std('#FFFFFF', { rough: 0.6, metal: 0.1 }), { map: tex.cart }),
    ring: Object.assign(std('#FFFFFF', { rough: 0.9 }), { map: stripes, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  kept = { m, made };
  return made;
}

// A glowing, see-through material whose strength burn sets, one for each piece it changes.
function glowing(map, colour = '#FFFFFF', o = {}) {
  return new THREE.MeshBasicMaterial({
    color: colour,
    map,
    alphaMap: o.alphaMap ?? null,
    vertexColors: !!o.vertexColors,
    transparent: true,
    opacity: 0,
    blending: o.normal ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: !!o.fog,
    toneMapped: false,
    polygonOffset: !!o.offset,
    polygonOffsetFactor: o.offset ? -2 : 0,
    polygonOffsetUnits: o.offset ? -2 : 0,
  });
}

///////////////
// Building
///////////////

// A surface turned by `matrix`, added to a heap of kit.js.
function heap(into, geometry, matrix = null) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  if (matrix) flat.applyMatrix4(matrix);
  for (const [name, list] of [['position', into.position], ['normal', into.normal], ['uv', into.uv]]) {
    const array = flat.attributes[name].array;
    for (let i = 0; i < array.length; i += 1) list.push(array[i]);
  }
  geometry.dispose();
  if (flat !== geometry) flat.dispose();
}
const lathe = (points, segments) => new THREE.LatheGeometry(V2(points), segments);
const moved = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);

// A flat piece through three or four corners into a heap, facing `facing`, its corners' uvs the
// unit square's.
function facet(into, corners, facing) {
  const sub = (u, v) => [u[0] - v[0], u[1] - v[1], u[2] - v[2]];
  const [a, b, c, d] = corners;
  const u = sub(b, a);
  const v = sub(c, a);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const out = n[0] * facing[0] + n[1] * facing[1] + n[2] * facing[2] >= 0;
  const l = Math.hypot(...n) || 1;
  const normal = n.map((k) => (out ? k : -k) / l);
  const uvs = [[0, 0], [1, 0], [1, 1], [0, 1]];
  const tris = d ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 2]];
  for (const tri of tris) {
    for (const k of out ? tri : [tri[0], tri[2], tri[1]]) {
      into.position.push(...corners[k]);
      into.normal.push(...normal);
      into.uv.push(...uvs[k]);
    }
  }
}

// A mesh of its own, for a piece burn changes, hidden until it does.
function piece(parent, geometry, material, name, x = 0, y = 0, z = 0) {
  const made = new THREE.Mesh(geometry, material);
  made.name = `hn-engine-${name}`;
  made.position.set(x, y, z);
  made.visible = false;
  made.frustumCulled = false;
  parent.add(made);
  return made;
}

// Every heap made into its mesh of the same name's material, in `parent`.
function heaps(parent, bins, mats, cast = false) {
  const made = {};
  for (const [name, into] of Object.entries(bins)) {
    made[name] = mesh(parent, into, mats[name], `hn-engine-${name}`);
    if (made[name]) made[name].castShadow = cast;
  }
  return made;
}

// The skirt's lip round the base: the thrust section's faces carried down past the base plate, its
// inside and its edge, so the base reads as a recessed heat shield and not a cut-off end (41).
function skirtLip(bins) {
  const half = PROFILE[0][1];
  const ring = (grow) => octagon(half + grow, CHAMFER * (half + grow));
  const [outer, inner] = [ring(SKIRT.proud), ring(-SKIRT.inset)];
  const [top, low] = [ENGINE.base, ENGINE.base - SKIRT.deep];
  for (let i = 0; i < 8; i += 1) {
    const j = (i + 1) % 8;
    const out = [(outer[i][0] + outer[j][0]) / 2, 0, (outer[i][1] + outer[j][1]) / 2];
    const p = (c, y) => [c[0], y, c[1]];
    quad(bins.skirt, [p(outer[i], low), p(outer[j], low), p(outer[j], top), p(outer[i], top)], out);
    quad(bins.soot, [p(inner[i], low), p(inner[i], top), p(inner[j], top), p(inner[j], low)], out.map((v) => -v));
    quad(bins.metal, [p(outer[i], low), p(inner[i], low), p(inner[j], low), p(outer[j], low)], [0, -1, 0]);
  }
}

// The base plate, the skirt's lip, the feed lines and the manifold, the verniers; the gimbal and the
// bell on it. The base plate has a material of its own, for the burn's light thrown up on it.
function engineEnd(g, mats) {
  const tex = textures();
  const baseMap = tex.base.clone();
  baseMap.repeat.set(1 / 4.1, 1 / 4.1);
  baseMap.offset.set(0.5, 0.5);
  baseMap.needsUpdate = true;
  const under = bin();
  const half = PROFILE[0][1] - 0.02;
  plate(under, octagon(half, CHAMFER * half), BASE, -1);
  const base = mesh(g, under, new THREE.MeshStandardMaterial({
    map: baseMap, roughness: 0.45, metalness: 0.55, emissive: '#FF8A3C', emissiveMap: baseMap, emissiveIntensity: 0,
  }), 'hn-engine-base');

  const bins = { skirt: bin(), soot: bin(), copper: bin(), foil: bin(), dark: bin(), metal: bin(), nozzle: bin() };
  skirtLip(bins);

  // The ring manifold round the throat, and the feed lines from it out under the plate.
  heap(bins.copper, lathe([[0.5, BASE - 0.09], [0.56, BASE - 0.05], [0.5, BASE - 0.01]], 14));
  for (const a of FINS.bearings) pipe(bins.metal, [at(1.45, a, BASE - 0.06), at(0.9, a, BASE - 0.12), at(0.54, a, BASE - 0.07)], 0.045, 6);

  // The verniers between the fins: a mount, a feed line in from the manifold, and the nozzle.
  for (const a of VERN.bearings) {
    const [x, , z] = at(VERN.r, a, 0);
    block(bins.dark, [x, BASE - 0.06, z], [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0], [Math.sin(a), 0, Math.cos(a)]], [0.12, 0.06, 0.12], ['+v']);
    pipe(bins.foil, [at(0.55, a + 0.25, BASE - 0.05), at(VERN.r - 0.12, a, BASE - 0.08)], 0.025, 5);
    const r = VERN.size / 2;
    heap(bins.nozzle, lathe([[r * 0.45, BASE - 0.12], [r * 0.55, BASE - 0.18], [r * 0.85, VERN.exit + 0.08], [r, VERN.exit]], 8), moved(x, 0, z));
  }
  heaps(g, bins, mats, false);

  // The gimbal: its ring at the throat, the two trunnion blocks, the two actuators up to the plate.
  const gimbal = new THREE.Group();
  gimbal.name = 'hn-engine-gimbal';
  gimbal.position.set(0, BELL.throat, 0);
  g.add(gimbal);
  const own = { dark: bin(), steel: bin(), bellOut: bin(), injector: bin() };
  heap(own.dark, lathe([[0.36, -0.05], [0.4, 0], [0.36, 0.05]], 16));
  for (const s of [-1, 1]) block(own.dark, [s * 0.42, 0, 0], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [0.05, 0.06, 0.07]);
  for (const a of [PI / 4, -PI / 4]) {
    const top = at(1.0, a, BASE - BELL.throat - 0.02);
    const foot = at(0.55, a, -0.32);
    const mid = top.map((v, i) => v + (foot[i] - v) * 0.55);
    rod(own.dark, top, mid, 0.05, 6);
    rod(own.steel, mid, foot, 0.028, 6);
  }
  // The bell's outside, from the lip at its exit up to the collar over its throat, and the injector
  // face up in its throat.
  const outside = ROWS.slice(0, -1).reverse().map((s) => [bellR(s) + WALL, -DROP * s]);
  heap(own.bellOut, lathe([[LIP, -DROP], [LIP, -DROP + 0.05], ...outside, [BELL.r[0] + 0.07, 0.05]], 16));
  const face = new THREE.CircleGeometry(BELL.r[0] + 0.01, 14);
  face.rotateX(PI / 2);
  heap(own.injector, face, moved(0, 0.03, 0));
  heaps(gimbal, own, mats, true);

  // The bell's inside, down from the throat and out under the lip, which glows as it burns.
  const inside = new THREE.Mesh(lathe([...ROWS.map((s) => [bellR(s), -DROP * s]), [LIP, -DROP]], 16), new THREE.MeshStandardMaterial({
    map: tex.bellIn, emissive: '#FF9A50', emissiveMap: tex.bellGlow, emissiveIntensity: 0, roughness: 0.7, metalness: 0.3,
  }));
  inside.name = 'hn-engine-bell-inside';
  gimbal.add(inside);
  return { gimbal, inside, base };
}

// The light the burn throws on the fins' undersides: a skin over each side of each fin, a little off
// its aerofoil (plan.js FINS: thick at the root, thin at the tip, NACA-shaped along the chord, as
// hull.js lofts it), brightest at the fin's foot and fading up it. The engine's light sits on the
// ship's axis, in each fin's own plane, so it only grazes the fins; this lights them.
const CHORD = [0, 0.045, 0.1, 0.18, 0.28, 0.4, 0.53, 0.66, 0.78, 0.89, 1];
const naca = (s) => 0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s ** 2 + 0.2843 * s ** 3 - 0.1036 * s ** 4;
const NACA = Math.max(...Array.from({ length: 101 }, (_, k) => naca(k / 100)));
const OFF = 0.014;                                                    // how far the skin stands off the fin
const lightOn = (r, y) => clamp(1 - (y - 0.85) / 3.4) ** 1.6 * (0.6 + 0.4 * clamp((4.8 - r) / 2.8));
function finGlow(g) {
  const { root, tip, thick } = FINS;
  const position = [];
  const colour = [];
  for (const a of FINS.bearings) {
    const R = [Math.sin(a), 0, Math.cos(a)];
    const T = [Math.cos(a), 0, -Math.sin(a)];
    const point = (f, s, side) => {
      const r = mix(root.r, tip.r, f);
      const y = mix(mix(root.y[1], tip.y[1], f), mix(root.y[0], tip.y[0], f), s);
      const w = side * (Math.max(0.008, (mix(thick[0], thick[1], f) / 2) * (naca(s) / NACA)) + OFF);
      return { p: [R[0] * r + T[0] * w, y, R[2] * r + T[2] * w], k: lightOn(r, y) };
    };
    for (const side of [-1, 1]) {
      for (let c = 0; c < CHORD.length - 1; c += 1) {
        const q = [point(0, CHORD[c], side), point(0, CHORD[c + 1], side), point(1, CHORD[c + 1], side), point(1, CHORD[c], side)];
        if (q.every((v) => v.k < 0.01)) continue;
        for (const i of [0, 1, 2, 0, 2, 3]) {
          position.push(...q[i].p);
          colour.push(q[i].k, q[i].k, q[i].k);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  return piece(g, geometry, glowing(null, '#FF9A50', { vertexColors: true, offset: true }), 'fin-glow');
}

// The ground equipment: the blast plate, the chocks, the umbilical mast and its swinging arm, the
// power cart, the keep-out ring and its stencils.
function equipment(g, mats) {
  const kit = ground(g);
  kit.name = 'hn-engine-ground';
  const bins = { blast: bin(), hazard: bin(), steel: bin(), head: bin(), hose: bin(), metal: bin(), plinth: bin(), cart: bin(), tyre: bin(), dark: bin() };

  // The blast plate under the bell.
  const B = ENGINE.blast;
  heap(bins.blast, lathe([[B.r + 0.06, 0], [B.r, B.y * 2], [0, B.y * 2]], 24));

  // A chock outboard of each pad: a wedge in hazard stripes, its slope against the pad's rim, and
  // its tether.
  for (const a of FINS.bearings) {
    const r0 = PAD.r + PAD.size / 2 + 0.02;
    const r1 = r0 + CHOCK.deep;
    const out = [Math.sin(a), 0, Math.cos(a)];
    const across = [Math.cos(a), 0, -Math.sin(a)];
    const p = (r, y, s) => [out[0] * r + across[0] * s * (CHOCK.wide / 2), y, out[2] * r + across[2] * s * (CHOCK.wide / 2)];
    facet(bins.hazard, [p(r0, 0, -1), p(r0, 0, 1), p(r1, CHOCK.high, 1), p(r1, CHOCK.high, -1)], [-out[0], 1, -out[2]]);
    facet(bins.hazard, [p(r1, 0, -1), p(r1, CHOCK.high, -1), p(r1, CHOCK.high, 1), p(r1, 0, 1)], out);
    for (const s of [-1, 1]) facet(bins.hazard, [p(r0, 0, s), p(r1, 0, s), p(r1, CHOCK.high, s)], across.map((v) => v * s));
    rod(bins.hose, p(r1, CHOCK.high * 0.6, -0.6), p(r1 + 0.22, 0.01, 0), 0.012, 4);
  }

  // The umbilical mast: a plinth, a square lattice tower and its head.
  const M = MAST;
  const [mx, , mz] = at(M.r, M.a, 0);
  const inward = [-Math.sin(M.a), 0, -Math.cos(M.a)];
  const side = [Math.cos(M.a), 0, -Math.sin(M.a)];
  const corner = (i, y) => {
    const [u, w] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4];
    return [mx + (inward[0] * u + side[0] * w) * (M.side / 2), y, mz + (inward[2] * u + side[2] * w) * (M.side / 2)];
  };
  block(bins.plinth, [mx, 0.06, mz], [side, [0, 1, 0], inward], [0.4, 0.06, 0.4], ['-v']);
  const levels = [0.12, 1.3, 2.45, M.high];
  for (let i = 0; i < 4; i += 1) rod(bins.steel, corner(i, levels[0]), corner(i, M.high), 0.035, 4);
  for (let k = 1; k < levels.length; k += 1) {
    for (let i = 0; i < 4; i += 1) rod(bins.steel, corner(i, levels[k]), corner(i + 1, levels[k]), 0.022, 4);
    for (let i = 0; i < 4; i += 2) rod(bins.steel, corner(i, levels[k - 1]), corner(i + 1, levels[k]), 0.018, 4);
  }
  block(bins.head, [mx, M.high + 0.16, mz], [side, [0, 1, 0], inward], [0.24, 0.16, 0.24]);

  // The arm, on a pivot up the mast's middle, swung clear as the engine lights: the beam out to the
  // thrust section, its brace, the plug plate at its end, and the two lines hanging from the head to
  // the plate. Built where it stands and moved into the pivot's metres.
  const arm = new THREE.Group();
  arm.name = 'hn-engine-arm';
  arm.position.set(mx, 0, mz);
  kit.add(arm);
  const swung = { head: bin(), metal: bin(), hose: bin(), steel: bin() };
  const plug = at(M.plug + 0.05, M.a, M.arm);
  const root = at(M.r - M.side / 2, M.a, M.arm + 0.25);
  const reach = Math.hypot(plug[0] - root[0], plug[2] - root[2]);
  block(swung.head, [(plug[0] + root[0]) / 2, M.arm + 0.25, (plug[2] + root[2]) / 2], [inward, [0, 1, 0], side], [reach / 2, 0.06, 0.06]);
  rod(swung.steel, [mx, 2.45, mz], at(M.r - 0.5, M.a, M.arm + 0.19), 0.02, 4);
  block(swung.metal, [plug[0], M.arm, plug[2]], [inward, [0, 1, 0], side], [0.03, 0.2, 0.26]);
  for (const [s, into] of [[-0.12, swung.hose], [0.12, swung.metal]]) {
    const from = [mx + side[0] * s, M.high + 0.05, mz + side[2] * s];
    const to = [plug[0] - inward[0] * 0.04 + side[0] * s, M.arm - 0.05, plug[2] - inward[2] * 0.04 + side[2] * s];
    const sag = (k) => from.map((v, i) => v + (to[i] - v) * k - (i === 1 ? Math.sin(k * PI) * 0.45 : 0));
    pipe(into, [0, 0.25, 0.5, 0.75, 1].map(sag), 0.04, 5);
  }
  for (const made of Object.values(heaps(arm, swung, mats, true))) made?.position.set(-mx, 0, -mz);

  // The ground power cart: a yellow body on a chassis and four wheels, its control face toward the
  // aisle (+z), a beacon on its roof, a tow bar, and its cable along the deck to the mast's plinth.
  const C = CART;
  const [cx, , cz] = C.at;
  const square = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const top = C.wheel + 0.11 + C.high;
  block(bins.dark, [cx, C.wheel + 0.06, cz], square, [C.wide / 2 + 0.03, 0.05, C.long / 2 + 0.05], ['-v']);
  block(bins.cart, [cx, C.wheel + 0.11 + C.high / 2, cz], square, [C.wide / 2, C.high / 2, C.long / 2 - 0.1], ['-v']);
  block(bins.dark, [cx, top + 0.03, cz], square, [C.wide / 2 - 0.05, 0.03, C.long / 2 - 0.16], ['-v']);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const tyre = new THREE.CylinderGeometry(C.wheel, C.wheel, 0.1, 7);
    tyre.rotateZ(PI / 2);
    heap(bins.tyre, tyre, moved(cx + sx * (C.wide / 2 - 0.04), C.wheel, cz + sz * (C.long / 2 - 0.22)));
  }
  heap(bins.head, new THREE.CylinderGeometry(0.06, 0.07, 0.12, 6), moved(cx + 0.2, top + 0.12, cz - 0.45));
  rod(bins.dark, [cx, C.wheel + 0.06, cz + C.long / 2 + 0.05], [cx, 0.05, cz + C.long / 2 + 0.75], 0.025, 4);
  pipe(bins.hose, [[cx - C.wide / 2, 0.4, cz - 0.3], [cx - C.wide / 2 - 0.2, 0.03, cz - 0.4], [mx + 0.9, 0.03, mz + 0.5], [mx + 0.3, 0.1, mz + 0.25]], 0.03, 4);

  heaps(kit, bins, mats, true);
  for (const name of ['blast', 'hazard']) {
    const flat = kit.getObjectByName(`hn-engine-${name}`);
    if (flat) flat.castShadow = false;
  }
  markings(kit, mats);
  return { kit, arm };
}

// What is painted on the berth and the cart whichever way the equipment is built: the keep-out
// ring round the ship, the KEEP OUT stencils on the deck inside it, and the cart's control face on
// its +z end.
function markings(kit, mats) {
  const ring = bin();
  heap(ring, lathe([[RING.r[1], RING.y], [RING.r[0], RING.y]], 40));
  const made = mesh(kit, ring, mats.ring, 'hn-engine-ring');
  if (made) made.castShadow = false;
  const C = CART;
  const [cx, , cz] = C.at;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.36), new THREE.MeshStandardMaterial({ map: canvasTex(336, 216, cartFace), roughness: 0.6 }));
  face.name = 'hn-engine-cart-face';
  face.position.set(cx, C.wheel + 0.11 + C.high / 2, cz + C.long / 2 - 0.095);
  kit.add(face);
  const words = new THREE.MeshStandardMaterial({ map: canvasTex(384, 128, stencil), transparent: true, roughness: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  for (const a of [0, (2 * PI) / 3, (-2 * PI) / 3]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), words);
    sign.name = 'hn-engine-stencil';
    const [x, , z] = at(RING.r[0] - 0.4, a, 0);
    sign.position.set(x, RING.y + 0.002, z);
    sign.rotation.set(-PI / 2, 0, a);
    kit.add(sign);
  }
}

// Soft blobs, drawn as points in one call: `n` of them `size` across (about that in metres at the
// usual field of view), each with its own colour and strength, all at the group's origin until burn
// places them.
function blobs(parent, n, size, map, { additive = false, name }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  const made = new THREE.Points(geometry, new THREE.PointsMaterial({
    size, map, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive, toneMapped: false,
  }));
  made.name = `hn-engine-${name}`;
  made.visible = false;
  made.frustumCulled = false;
  parent.add(made);
  return made;
}

// What the burn shows: the plume on the gimbal, the flare at the bell's exit, the verniers' flames,
// the puffs, the engine's light and its glow on the fins; and on the deck, the light pool, the fan of
// fire and the exhaust turned out along the deck, the haze, the heat on the blast plate, the billows,
// the ball of fire and the sparks.
function throws(g, gimbal) {
  const tex = textures();
  const own = {};

  // The plume: three shells and the shock diamonds, in a group at the bell's exit, scaled by burn.
  const plume = new THREE.Group();
  plume.name = 'hn-engine-plume';
  plume.position.set(0, -DROP, 0);
  plume.scale.setScalar(1e-3);
  gimbal.add(plume);
  own.plume = plume;
  own.streaks = tex.streaks.clone();
  own.streaks.repeat.set(3, 1);
  own.streaks.needsUpdate = true;
  own.shells = Object.entries(SHELLS).map(([name, points]) => piece(plume, lathe(points, 12), glowing(tex[name], '#FFFFFF', { alphaMap: own.streaks }), `plume-${name}`));
  for (const shell of own.shells) shell.userData.map = shell.material.map;
  const diamonds = bin();
  for (const [along, r] of DIAMONDS) heap(diamonds, lathe([[0, -0.05], [r, 0], [0, 0.05]], 6), moved(0, along, 0));
  own.diamonds = mesh(plume, diamonds, glowing(tex.diamond, '#FFF2D8'), 'hn-engine-plume-diamonds');
  own.diamonds.visible = false;
  own.diamonds.frustumCulled = false;

  // The flare at the bell's exit, seen from every side: the throat's light filling the bell.
  own.flare = blobs(gimbal, 1, 3.6, tex.flare, { additive: true, name: 'flare' });
  own.flare.position.set(0, -DROP + 0.15, 0);

  // The verniers' flames, together.
  const flames = bin();
  for (const a of VERN.bearings) {
    const [x, , z] = at(VERN.r, a, 0);
    heap(flames, lathe([[VERN.size * 0.45, 0], [VERN.size * 0.55, -0.25], [0.01, -0.7]], 6), moved(x, VERN.exit, z));
  }
  own.flames = mesh(g, flames, glowing(tex.core, '#CFE4FF'), 'hn-engine-verniers-flame');
  own.flames.visible = false;
  own.flames.frustumCulled = false;

  // The thruster puffs: soft blobs blown out of the nozzle that fires, at each quad (turned each
  // frame to the one firing) and at each fin root's pair.
  const quads = RCS.quads.bearings.map((a) => ({ a, r: reachAt(RCS.quads.y, a) + 0.22, y: RCS.quads.y, quad: true }));
  const roots = FINS.bearings.map((a) => ({ a, r: FINS.root.r + 0.14, y: RCS.roots.y, quad: false }));
  own.spots = [...quads, ...roots];
  own.jets = blobs(g, own.spots.length * JET, 2.1, tex.puff, { name: 'jets' });

  // The engine's light, under the bell: dark until it burns. And its glow on the fins.
  own.light = new THREE.PointLight('#FFB677', 0, 26, 1.6);
  own.light.name = 'hn-engine-light';
  own.light.position.set(0, BELL.exit - 0.5, 0);
  g.add(own.light);
  own.warm = new THREE.Color('#FFB677');
  own.cool = new THREE.Color('#CFDCFF');
  own.fins = finGlow(g);

  // On the deck, and left on the berth with it.
  const deck = ground(g);
  deck.name = 'hn-engine-deck';
  own.deck = deck;
  const disc = (r, segments) => new THREE.CircleGeometry(r, segments).rotateX(-PI / 2);
  own.pool = piece(deck, disc(1, 24), glowing(tex.pool, '#FF9A50', { offset: true }), 'pool', 0, POOL, 0);
  own.pool.scale.setScalar(1e-3);
  own.rays = tex.rays.clone();
  own.rays.repeat.set(3, 1);
  own.rays.needsUpdate = true;
  own.splash = piece(deck, lathe([[1, 0], [0.12, 0]], 20), glowing(own.rays, '#FFD6A8', { offset: true }), 'splash', 0, POOL + 0.012, 0);
  own.splash.scale.setScalar(1e-3);
  own.skirl = piece(deck, lathe(SKIRL, 14), glowing(tex.mid, '#FFE2C0', { alphaMap: own.streaks }), 'skirl', 0, 0, 0);
  own.skirl.scale.setScalar(1e-3);
  own.haze = tex.cloud.clone();
  own.haze.repeat.set(3, 1);
  own.haze.needsUpdate = true;
  own.blanket = piece(deck, lathe([[1, 0], [0.18, 0]], 20), glowing(own.haze, '#FFFFFF', { normal: true, fog: true }), 'blanket', 0, 0.07, 0);
  own.blanket.scale.setScalar(1e-3);
  own.hot = piece(deck, disc(ENGINE.blast.r - 0.05, 16), glowing(tex.hot, '#FFB070'), 'heat', 0, ENGINE.blast.y * 2 + 0.006, 0);
  own.hot.scale.setScalar(1e-3);
  // The billows rolling out over the deck, big and small: vapour, smoke or dust. The ball of fire at
  // ignition. The sparks, each a head and its trail.
  own.billows = [blobs(deck, BILLOWS[0], 5.4, tex.blob, { name: 'billows' }), blobs(deck, BILLOWS[1], 3.2, tex.blob, { name: 'wisps' })];
  own.fire = blobs(deck, FIRE, 6.2, tex.blob, { additive: true, name: 'fire' });
  own.sparks = blobs(deck, SPARKS * TRAIL, 0.42, tex.spark, { additive: true, name: 'sparks' });
  return own;
}

// How the engine end's material names in the hull's model are painted (hull.js build takes them):
// the base plate and the bell's inside in the materials burn lights, the rest as today's.
let painted = null;
export function paints(m) {
  if (painted?.m === m) return painted.made;
  const mats = statics(m);
  const tex = textures();
  const baseMap = tex.base.clone();
  baseMap.repeat.set(1 / 4.1, 1 / 4.1);
  baseMap.offset.set(0.5, 0.5);
  baseMap.needsUpdate = true;
  const made = {
    heat: mats.bellOut, injector: mats.injector, nozzle: mats.nozzle, blast: mats.blast, hazard: mats.hazard,
    yellow: mats.cart, steel: mats.steel, hose: mats.hose, tyre: mats.tyre, plinth: mats.plinth,
    base: new THREE.MeshStandardMaterial({ map: baseMap, roughness: 0.45, metalness: 0.55, emissive: '#FF8A3C', emissiveMap: baseMap, emissiveIntensity: 0 }),
    bell_in: new THREE.MeshStandardMaterial({ map: tex.bellIn, emissive: '#FF9A50', emissiveMap: tex.bellGlow, emissiveIntensity: 0, roughness: 0.7, metalness: 0.3 }),
  };
  painted = { m, made };
  return made;
}

// The engine end's pictures laid on the model's meshes as today's lathes and facets lay them: each
// mesh drawn in `material` under the model gets the uv `place` gives each corner from its point
// and normal in the ship's metres, [u, v]; a u that goes round (u 0 to 1 by bearing) is carried on
// past 1 across the triangles that straddle the turn, and a corner on the axis takes its others'.
const ROUND = new Set();  // pictures already set to repeat round
function laid(model, material, place, round = false) {
  model.root.updateMatrixWorld(true);
  const toShip = new THREE.Matrix4();
  const turn = new THREE.Matrix3();
  const meshes = [];
  model.root.traverse((child) => { if (child.isMesh && child.material === material) meshes.push(child); });
  if (round && material.map && !ROUND.has(material.map)) {
    ROUND.add(material.map);
    material.map.wrapS = THREE.RepeatWrapping;
    material.map.needsUpdate = true;
  }
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (const child of meshes) {
    toShip.copy(model.root.matrixWorld).invert().multiply(child.matrixWorld);
    turn.getNormalMatrix(toShip);
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    const p = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const uv = new Float32Array(p.count * 2);
    const axial = new Uint8Array(p.count);
    for (let k = 0; k < p.count; k += 1) {
      v.fromBufferAttribute(p, k).applyMatrix4(toShip);
      n.set(0, 1, 0);
      if (normal) n.fromBufferAttribute(normal, k).applyMatrix3(turn).normalize();
      const [a, b] = place(v, n);
      uv[k * 2] = a;
      uv[k * 2 + 1] = b;
      axial[k] = Math.hypot(v.x, v.z) < 1e-4 ? 1 : 0;
    }
    if (round) {
      for (let t = 0; t + 2 < p.count; t += 3) {
        const ks = [t, t + 1, t + 2];
        const off = ks.filter((k) => !axial[k]);
        if (!off.length) continue;
        const lo = Math.min(...off.map((k) => uv[k * 2]));
        for (const k of off) if (uv[k * 2] - lo > 0.5) uv[k * 2] -= 1;
        const mean = off.reduce((s, k) => s + uv[k * 2], 0) / off.length;
        for (const k of ks) if (axial[k]) uv[k * 2] = mean;
      }
    }
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    child.geometry = geometry;
  }
}

// The three pictures the model's engine end and berth wear (aft.py says where each lies): the
// bell's outside from its exit (v 0) to the collar over the throat (v 1), round by bearing; the
// blast plate round by bearing, its bevelled rim in the lower half of the picture and its top from
// the rim to the middle in the upper; each chock's slope and back across its width and up, its
// sides along it and up.
const AROUND = (v) => Math.atan2(v.x, v.z) / TAU + 0.5;
const PLATE = { top: 1.7, rim: 1.76 };                      // the blast plate's flat top and its bevelled edge, radius
const CHOCKS = { r: [4.87, 5.11], wide: 0.5, high: 0.15 };  // a chock's slope, from aft.py
function relay(model, p) {
  const [yExit, yTop] = [BELL.exit, BELL.throat + 0.05];
  laid(model, p.heat, (v) => [AROUND(v), clamp((v.y - yExit) / (yTop - yExit))], true);
  laid(model, p.blast, (v) => {
    const r = Math.hypot(v.x, v.z);
    const k = r > PLATE.top ? 0.5 * clamp((PLATE.rim - r) / (PLATE.rim - PLATE.top)) : 0.5 + 0.5 * (1 - r / PLATE.top);
    return [AROUND(v), k];
  }, true);
  laid(model, p.hazard, (v, n) => {
    const a = FINS.bearings.reduce((best, b) => (Math.cos(Math.atan2(v.x, v.z) - b) > Math.cos(Math.atan2(v.x, v.z) - best) ? b : best));
    const out = [Math.sin(a), Math.cos(a)];
    const r = v.x * out[0] + v.z * out[1];
    const s = v.x * out[1] - v.z * out[0];
    const along = (r - CHOCKS.r[0]) / (CHOCKS.r[1] - CHOCKS.r[0]);
    const across = s / CHOCKS.wide + 0.5;
    const up = v.y / CHOCKS.high;
    if (Math.abs(n.x * out[1] - n.z * out[0]) > 0.7) return [along, up];
    if (n.y < 0.3 && n.x * out[0] + n.z * out[1] > 0.7) return [across, up];
    return [across, along];
  });
}

// The first mesh under `node` drawn in `material`.
function paintedIn(node, material) {
  let found = null;
  node.traverse((child) => { if (!found && child.isMesh && child.material === material) found = child; });
  return found;
}

export function build(g, m) {
  const model = g.userData.model;
  const own = {};
  if (model) {
    // The engine end and the ground equipment are the model's: the bell's node is the gimbal, the
    // ground node goes in a ground() group straight in g, so it stays on the berth.
    const p = paints(m);
    own.gimbal = model.nodes.bell;
    own.inside = paintedIn(model.nodes.bell, p.bell_in);
    own.base = paintedIn(model.nodes.engine, p.base);
    Object.assign(own, throws(g, own.gimbal));
    const kit = ground(g);
    kit.name = 'hn-engine-ground';
    kit.add(model.nodes.ground);
    markings(kit, statics(m));
    relay(model, p);
    own.ground = kit;
    own.arm = model.nodes.arm;
  } else {
    const mats = statics(m);
    const { gimbal, inside, base } = engineEnd(g, mats);
    Object.assign(own, throws(g, gimbal));
    own.gimbal = gimbal;
    own.inside = inside;
    own.base = base;
    const { kit, arm } = equipment(g, statics(m));
    own.ground = kit;
    own.arm = arm;
  }
  own.injector = piece(own.gimbal, new THREE.CircleGeometry(BELL.r[0], 14).rotateX(PI / 2), glowing(textures().hot, '#FFD8A0'), 'injector-glow', 0, 0.025, 0);
  own.phase = 'docked';                                              // the phase burn last saw, and when the ship was last berthed
  own.home = -Infinity;
  return own;
}

///////////////
// Burning
///////////////

// A short pulse, 0 up to 1 and back, over the first `width` of each beat, `rate` beats a second,
// shifted by k.
const pulse = (t, rate, k, width = 0.35) => {
  const p = frac(t * rate + k);
  return p < width ? Math.sin((p / width) * PI) : 0;
};

// Where the plume's axis meets the deck, in the deck's own metres: how far the bell's exit stands
// above it along the axis, and the point it reaches. Infinite, with no point, while there is no deck
// under it (the flying hull of the flight effect has none).
const ends = [new THREE.Vector3(), new THREE.Vector3()];
function below(own) {
  const { gimbal, deck } = own;
  if (!deck.parent) return { h: Infinity, hit: null };
  gimbal.updateWorldMatrix(true, false);
  deck.updateWorldMatrix(true, false);
  const e = deck.worldToLocal(gimbal.localToWorld(ends[0].set(0, -DROP, 0)));
  const d = deck.worldToLocal(gimbal.localToWorld(ends[1].set(0, -DROP - 1, 0))).sub(e).normalize();
  if (d.y > -0.25) return { h: Infinity, hit: null };
  const h = Math.max(0, e.y / -d.y);
  return { h, hit: [e.x + d.x * h, e.z + d.z * h] };
}

// Points no longer on show, gathered back to their group's origin so they leave nothing behind.
function stow(points) {
  if (!points.visible) return;
  points.visible = false;
  points.geometry.attributes.position.array.fill(0);
  points.geometry.attributes.position.needsUpdate = true;
}

// The vapour, smoke and dust: each billow sets off on its own beat. As vapour it pours from its vent
// down to the deck and rolls out along it (43); as dust it rolls out from where the plume meets the
// deck and climbs as it goes (35), and at ignition it rolls up round the thrust section, lit
// yellow and orange from inside, the body of the ball of fire (04). Lit from under while the burn is
// close (39).
function billow(cloud, c, t, { amount, dusty, fire, rise, wash, cx, cz }) {
  const { position, color } = cloud.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const seed = c * 100 + i;
    const u = frac(t * (0.09 + 0.07 * hash(seed + 5100)) + hash(seed + 5200));
    const vent = VENTS[i % VENTS.length];
    const fall = clamp(u / 0.22);
    const roll = clamp((u - 0.22) / 0.78);
    const way = vent.out === null ? hash(seed + 5300) * TAU : vent.out + (hash(seed + 5300) - 0.5) * 1.7;
    const spread = (0.25 * fall + 4.4 * roll ** 0.75 * (0.6 + 0.6 * hash(seed + 5400))) + (vent.out === null ? 0.9 : 0);
    const vy = u < 0.22 ? mix(vent.at[1], 0.3, fall ** 1.6) : 0.3 + (0.25 + 1.5 * hash(seed + 5500)) * roll ** 0.9;
    const vx = vent.at[0] + spread * Math.sin(way);
    const vz = vent.at[2] + spread * Math.cos(way);
    const a = hash(seed + 5600) * TAU + 0.5 * u;
    const r = 1.4 + (2.5 + 9 * wash) * u ** 0.7 * (0.55 + 0.45 * hash(seed + 5700));
    const dy = 0.3 + (0.2 + 1.6 * hash(seed + 5800) ** 2) * u ** 1.2 * (0.5 + 0.5 * wash) + rise * 5 * hash(seed + 5900) * u ** 0.8;
    const y = mix(vy, dy, dusty);
    position.setXYZ(i, mix(vx, cx + r * Math.sin(a), dusty), y, mix(vz, cz + r * Math.cos(a), dusty));
    const shade = 0.66 + 0.34 * Math.min(1, y / 1.6);
    const glow = fire * (1 - u) ** 1.4;
    const tint = [mix(0.93, 0.7, dusty), mix(0.95, 0.65, dusty), mix(0.97, 0.58, dusty)];
    color.setXYZW(i, Math.min(1, tint[0] * shade + glow), Math.min(1, tint[1] * shade + 0.5 * glow), Math.min(1, tint[2] * shade + 0.15 * glow), Math.sin(u * PI) ** 0.5 * amount * (c ? 0.62 + 0.3 * rise : 0.78 + 0.2 * rise));
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
}

// The ball of fire at ignition: the exhaust striking the blast plate and rolling up round the thrust
// section, white-yellow going orange and red as each blob climbs and cools (04).
function fireball(points, t, ball, cx, cz) {
  const { position, color } = points.geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const seed = 7000 + i * 7;
    const u = frac(t * (0.45 + 0.3 * hash(seed)) + hash(seed + 1));
    const a = hash(seed + 2) * TAU + 0.8 * u;
    const r = 1.6 + (1.4 + 3.6 * hash(seed + 3)) * u ** 0.55;
    position.setXYZ(i, cx + r * Math.sin(a), 0.4 + (1.2 + 6.0 * hash(seed + 4)) * u ** 1.2, cz + r * Math.cos(a));
    const k = clamp(u / 0.06) * (1 - u) ** 0.8 * ball;
    color.setXYZW(i, 2, 2 * mix(0.86, 0.36, u ** 0.7), 2 * mix(0.5, 0.08, u ** 0.5), k);
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
}

// The sparks and grit thrown out from where the plume meets the deck, each on its own arc, its head
// and two points of trail behind it (40).
function spray(points, t, sparks, cx, cz) {
  const { position, color } = points.geometry.attributes;
  for (let s = 0; s < SPARKS; s += 1) {
    const seed = 8000 + s * 9;
    const life = 0.55 + 0.6 * hash(seed + 1);
    const age = frac(t / life + hash(seed + 2)) * life;
    const speed = 5 + 10 * hash(seed + 3);
    const lift = 0.2 + 0.9 * hash(seed + 4);
    const a = hash(seed + 5) * TAU;
    for (let k = 0; k < TRAIL; k += 1) {
      const q = Math.max(0, age - k * 0.03);
      const r = 1.0 + speed * Math.cos(lift) * q;
      const y = Math.max(0.03, 0.08 + speed * Math.sin(lift) * q - 4.9 * q * q);
      position.setXYZ(s * TRAIL + k, cx + r * Math.sin(a), y, cz + r * Math.cos(a));
      color.setXYZW(s * TRAIL + k, 1, 0.84 - 0.16 * k, 0.48 - 0.15 * k, sparks * (1 - age / life) * (1 - 0.35 * k) * (age > k * 0.03 ? 1 : 0));
    }
  }
  position.needsUpdate = true;
  color.needsUpdate = true;
}

export function burn(own, state = {}, t = 0) {
  if (!own?.plume) return;
  const phase = state.phase ?? 'docked';
  const main = clamp(state.main ?? 0);
  const rcs = clamp((state.rcs ?? 0) / 0.4);
  const vapour = clamp(state.vapour ?? 0);
  const wash = clamp(state.wash ?? 0);
  const stroke = clamp(state.stroke ?? 1);
  const lit = main > 0.01;
  const flicker = 0.9 + 0.06 * Math.sin(t * 61) + 0.04 * Math.sin(t * 23.7 + 1.3);

  // How high the bell's exit is over the deck and where the plume meets it; in air or in vacuum (the
  // drop is flown in the hangar coming home and in the system going out); how near the deck is.
  const { h, hit } = below(own);
  const [cx, cz] = hit ?? [0, 0];
  const air = phase === 'jump' || phase === 'orbit' ? false : phase !== 'drop' || h < 80;
  const near = clamp(1 - (h - BELL.exit) / 6);

  // The umbilical's arm swings clear as the engine lights, and back over the first seconds on the berth.
  if (phase === 'docked' && own.phase !== 'docked') own.home = t;
  own.phase = phase;
  const release = phase === 'docked' ? 1 - ease(0, 2.4, t - own.home) : phase === 'lift' ? ease(0.02, 0.3, main) : 1;
  own.arm.rotation.y = release * MAST.swing;

  // The bell swings a little on its gimbal with the sway and as it steers.
  const sway = state.sway ?? [0, 0];
  own.gimbal.rotation.x = sway[0] * 5 + main * 0.012 * Math.sin(t * 1.7);
  own.gimbal.rotation.z = -sway[1] * 5 + main * 0.01 * Math.sin(t * 1.1 + 0.6);

  // The plume: in air as long as the ship at full thrust, its tail under the deck wherever it meets
  // it (the deck hides it), white at the bell and orange out along it with shock diamonds; in vacuum
  // short, wide and faint, white-blue.
  const long = air ? REACH.air[0] + (REACH.air[1] - REACH.air[0]) * main : REACH.vacuum;
  const wide = air ? 0.9 + 0.15 * main : 1.9;
  if (lit) own.plume.scale.set(wide, long * (0.97 + 0.03 * flicker), wide);
  else own.plume.scale.setScalar(1e-3);
  own.streaks.offset.y = t * 1.7;
  const strength = air ? [1, 0.62, 0.36] : [0.3, 0.1, 0];
  own.shells.forEach((shell, i) => {
    shell.visible = lit && strength[i] > 0;
    shell.material.opacity = main * strength[i] * flicker;
    shell.material.map = air ? shell.userData.map : textures().vacuum;
  });
  own.diamonds.visible = lit && air && main > 0.3;
  own.diamonds.material.opacity = clamp((main - 0.3) / 0.5) * 0.8 * flicker;
  own.flare.visible = lit;
  own.flare.material.size = air ? 4.2 : 3.2;
  own.flare.geometry.attributes.color.setXYZW(0, 1, air ? 0.9 : 0.94, air ? 0.75 : 1, main * flicker * (air ? 0.7 : 0.95));
  own.flare.geometry.attributes.color.needsUpdate = true;
  own.flames.visible = lit;
  own.flames.material.opacity = main * 0.7 * flicker;
  own.injector.visible = lit;
  own.injector.material.opacity = main * flicker;

  // The bell's inside: white-hot at the throat while it burns; after the cut on landing, dull red.
  const cooling = phase === 'land' && !lit ? 0.7 * stroke : 0;
  own.inside.material.emissive.set(lit ? '#FF9A50' : '#B8321A');
  own.inside.material.emissiveIntensity = lit ? main * 1.8 * flicker : cooling;

  // The burn's light: on the deck, the base and the struts from under the bell, brighter for what the
  // deck throws back; on the fins' undersides and the base plate as glow; faint in vacuum.
  own.light.color.copy(air ? own.warm : own.cool);
  own.light.intensity = lit ? (air ? 44 : 10) * main * flicker * (1 + 0.8 * near) : 0;
  own.light.position.y = BELL.exit - Math.min(1.4, Math.max(0.25, h / 2));
  own.fins.visible = lit;
  own.fins.material.opacity = main * flicker * (air ? 0.5 + 0.5 * near : 0.15);
  own.base.material.emissiveIntensity = lit ? main * flicker * (air ? 0.22 + 0.6 * near : 0.08) : 0;

  // The thruster puffs: each quad fires one nozzle at a time in turn, up, down or round; each fin
  // root's pair one side or the other.
  const jets = own.jets.geometry.attributes;
  let firing = false;
  for (const [i, spot] of own.spots.entries()) {
    const [rate, k] = spot.quad ? [1.6, i * 1.3] : [1.3, i * 0.45];
    const on = rcs * pulse(t, rate, k, 0.5);
    const round = [Math.cos(spot.a), 0, -Math.sin(spot.a)];
    const which = Math.floor(t * rate + k) % (spot.quad ? 4 : 2);
    const way = spot.quad ? [[0, 1, 0], [0, -1, 0], round, round.map((v) => -v)][which] : round.map((v) => (which ? v : -v));
    const [x, y, z] = at(spot.r, spot.a, spot.y);
    firing ||= on > 0.02;
    for (let b = 0; b < JET; b += 1) {
      const out = (0.12 + 0.26 * b) * (0.6 + 0.8 * on);
      jets.position.setXYZ(i * JET + b, x + way[0] * out, y + way[1] * out, z + way[2] * out);
      jets.color.setXYZW(i * JET + b, 0.97, 0.98, 1, on * (1 - 0.55 * b / JET));
    }
  }
  if (firing) own.jets.visible = true;
  else stow(own.jets);
  jets.position.needsUpdate = true;
  jets.color.needsUpdate = true;

  // On the deck. The light pool and the fan of fire where the plume meets it, and the exhaust turned
  // out along the deck there, never higher than the bell; the heat on the blast plate; the haze, the
  // billows, the ball of fire and the sparks.
  const reach = lit && air && hit ? clamp(1 - h / 24) : 0;
  own.pool.visible = reach > 0.01;
  own.pool.position.set(cx, POOL, cz);
  own.pool.scale.setScalar(own.pool.visible ? 3 + 0.4 * h : 1e-3);
  own.pool.material.opacity = main * flicker * reach ** 1.3 * 0.85;
  const fan = reach > 0 ? main * clamp(1 - h / long) : 0;
  own.splash.visible = fan > 0.01;
  own.splash.position.set(cx, POOL + 0.012, cz);
  own.splash.scale.setScalar(own.splash.visible ? 1.6 + 5.5 * fan + 0.25 * h : 1e-3);
  own.splash.material.opacity = fan * flicker;
  own.rays.offset.y = t * 1.4;
  own.skirl.visible = own.splash.visible;
  own.skirl.position.set(cx, 0, cz);
  const flare = 0.6 + 0.8 * fan;
  if (own.skirl.visible) own.skirl.scale.set(flare, Math.min(1, h / 1.6) * (0.6 + 0.6 * fan), flare);
  else own.skirl.scale.setScalar(1e-3);
  own.skirl.material.opacity = fan * flicker * 0.9;
  own.hot.visible = lit && h < 3;
  own.hot.scale.setScalar(own.hot.visible ? 1 : 1e-3);
  own.hot.material.opacity = main * clamp(1 - (h - BELL.exit) / 2.25) * flicker;

  const amount = Math.max(vapour, wash);
  const dusty = wash / (vapour + wash + 1e-6);
  const ball = lit && air ? Math.sqrt(main) * near ** 1.5 * (phase === 'lift' ? 1 : 0.35) : 0;
  const fire = lit && air ? main * near * (phase === 'lift' ? 1.1 : 0.45) : 0;
  own.blanket.visible = amount > 0.01;
  own.blanket.position.set(cx * dusty, 0.07, cz * dusty);
  own.blanket.scale.setScalar(own.blanket.visible ? 2.5 + (4.5 + 3 * dusty) * amount : 1e-3);
  own.blanket.rotation.y = t * 0.05;
  own.blanket.material.opacity = amount * (0.42 + 0.2 * dusty);
  own.blanket.material.color.setRGB(mix(0.94, 0.7, dusty) + 0.3 * fire, mix(0.95, 0.65, dusty) + 0.12 * fire, mix(0.97, 0.58, dusty));
  own.haze.offset.y = -0.04 * t;
  own.billows.forEach((cloud, c) => {
    if (amount > 0.01) {
      cloud.visible = true;
      billow(cloud, c, t, { amount, dusty, fire, rise: ball * dusty, wash, cx, cz });
    } else stow(cloud);
  });
  if (ball > 0.01) {
    own.fire.visible = true;
    fireball(own.fire, t, ball, cx, cz);
  } else stow(own.fire);
  const sparks = lit && air && hit && (phase === 'lift' || phase === 'land') ? main * clamp(1 - (h - BELL.exit) / 7) : 0;
  if (sparks > 0.01) {
    own.sparks.visible = true;
    spray(own.sparks, t, sparks, cx, cz);
  } else stow(own.sparks);
}

// Every piece of the burn now on show, and the engine's light if it is lit.
export function shown(own) {
  const pieces = [...own.shells, own.diamonds, own.flare, own.flames, own.injector, own.fins, own.pool, own.splash, own.skirl, own.blanket, own.hot, ...own.billows, own.fire, own.sparks, own.jets];
  return [...pieces.filter((made) => made.visible), ...(own.light.intensity > 0 ? [own.light] : [])];
}
