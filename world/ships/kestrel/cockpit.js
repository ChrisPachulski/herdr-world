// The Kestrel's cockpit, inside (design.md section 5; frames 26 to 35). A light courier's flight
// deck sunk into the body: a tub of grey riveted structure between the rails with a padded coaming
// along them, two seats side by side (the pilot on the left, +x) with headboxes, survival-kit pans,
// worn khaki and green cushions, blue-grey harness straps and a striped firing handle between the
// knees; the panel under its glare shield, a primary flight display before each seat and the route
// map between them (the Mustang's PFD-MFD-PFD, frames 30 to 32), two standby dials over the map,
// rows of guarded switches over the screens, the caption strip and the keypad under them; a yoke
// before each seat below the screens; the pedestal between the seats with the throttle quadrant,
// the flap and gear levers, the trim wheel, the park brake, the radio, the nav switch and the
// scanner's round scope; rudder pedals in the footwells; side consoles along both walls (the
// oxygen regulator, the canopy lever and the ladder switch on the pilot's side, circuit breakers and
// a map pocket on the other); the windscreen arch's inner face with the overhead panel and the
// whisky compass; the latch hooks on the +x rail. A warm key light over the knees and a cool fill
// low; the screens light themselves.
//
// What this file gives, as every part of the inside does:
//   AREAS and DOORWAYS     the cockpit: the strip in front of the seat backs and the aisle to the hatch
//   build({ zones })       builds into zones.cockpit and returns what idle moves
//   controls               both seats, the throttles, the map display, the nav switch, the radio,
//                          the scanner, the canopy lever and the ladder switch
//   idle(t, own, drive)    the yokes with the flight, the throttles with the phase, the gear lever,
//                          the sweeps on the map and the scope, the data-link caption blinking, and
//                          the CANOPY and LADDER captions (and the caution lamps) with `motion`
//
// The view outside is a window all round the seat (userData.outside): the hangar, the Kestrel's own
// hull with its canopy and wings (interior.hullInView), and in flight its burn (burn.js). The canopy
// itself and the windscreen's glass and outer frame are the hull's; the climb handles boarding.js's;
// the bulkhead behind the headboxes hold.js's.
import { THREE, std, basic, sign, canvasTex, text } from '../../../storyboard/rig.js';
import { roundedBox, smoothed, wear, relief } from '../../../storyboard/shipkit.js';
import { PAL, FACE, surfaces, motion, barMatrix, hash, opened, ladderOut } from './kit.js';
import { COCKPIT_AREA, COCKPIT, SEATS, HELM, CREW, LANDING, RAIL, PAD, BULKHEAD, BUBBLE, WINDSCREEN } from './plan.js';

export const AREAS = [COCKPIT_AREA];
export const DOORWAYS = [];

///////////////
// Measurements
///////////////

// Local measurements, all read off plan.js's: the panel's own frame, the shield's outline, where
// each thing stands on the panel, the pedestal and the consoles.
const SHELL = { r: 9, detail: 1 };
const P = COCKPIT.panel;
const RISE = P.lean;
const MID = (P.low + P.high) / 2;                   // the panel's middle, y: 2.83
const TALL = P.high - P.low;                        // 0.42
const THROTTLE = { rest: -0.35, full: 0.45 };
const LEVER = { shut: 0.55, open: -0.65 };          // the canopy lever: forward and locked, back and open
const GEAR = { down: -0.55, up: 0.45 };             // the gear lever
const FLYING = ['lift', 'jump', 'vortex', 'drop', 'land'];

// The panel's own frame: u across it toward -x (so a picture on it reads from the seats), v up its
// face, w out of it toward the seats. Its top edge falls away toward the sides under the windscreen.
const DASH = new THREE.Matrix4().compose(new THREE.Vector3(0, MID, P.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(RISE, Math.PI, 0)), new THREE.Vector3(1, 1, 1));
const onDash = (u, v, w = 0) => new THREE.Vector3(u, v, w).applyMatrix4(DASH);
const topOf = (u) => TALL / 2 - 0.15 * (Math.abs(u) / P.half) ** 3;

// The glare shield: its top a set height over the panel's top edge (COCKPIT.shield.y over the
// middle), dropping with it toward the sides; its lip as far aft of the panel's top edge as plan.js
// puts it over the middle; its front edge on the windscreen's foot, curving back at the sides.
const SHIELD = { half: 0.79, thick: 0.025, rise: COCKPIT.shield.y - onDash(0, topOf(0)).y, over: onDash(0, topOf(0)).z - COCKPIT.shield.z[0] };
const shieldY = (x) => onDash(x, topOf(x)).y + SHIELD.rise;
const shieldAft = (x) => onDash(x, topOf(x)).z - SHIELD.over;
const shieldFore = (x) => COCKPIT.shield.z[1] - 0.6 * (x / SHIELD.half) ** 2;

// On the panel (u, v): a PFD before each seat (u -+0.42) and the map between; each picture's bezel
// widths (side, top, foot). The captions in a row under the screens, the pilot's end first.
const PFD = { w: 0.33, h: 0.23, u: 0.42, v: -0.005, rim: [0.03, 0.014, 0.026] };
const MFD = { w: 0.35, h: 0.23, u: 0, v: -0.005, rim: [0.025, 0.014, 0.026] };
const CAPTIONS = ['GEN', 'FUEL', 'HYD', 'CANOPY', 'LADDER', 'HOLD', 'LINK', 'ENG'];
const CAPTION = { w: 0.118, h: 0.026, gap: 0.012, v: -0.145 };
const capU = (i) => (i - (CAPTIONS.length - 1) / 2) * (CAPTION.w + CAPTION.gap);
const ROWS = {
  over: { v: 0.128, u: [0.285, 0.555], words: [['BATT', 'GEN 1', 'GEN 2', 'AVION', 'BOOST', 'IGN'], ['PITOT', 'DEICE', 'WSHLD', 'BLEED', 'PRESS', 'EMER']] },
  lights: { v: -0.188, u: [-0.55, -0.31], words: ['LAND', 'TAXI', 'NAV', 'BCN', 'STRB'] },
};
// The i-th guarded switch on a side (-1 the pilot's), read from the left on both.
const switchU = (side, i) => (side < 0 ? -ROWS.over.u[1] : ROWS.over.u[0]) + (i * (ROWS.over.u[1] - ROWS.over.u[0])) / (ROWS.over.words[0].length - 1);
const DIALS = { v: 0.166, u: 0.05, r: 0.032 };      // the two standby dials over the map
const KEYPAD = { u: 0.42, v: -0.186, w: 0.30, d: 0.075, tilt: 0.7 };

// The pedestal between the seats (x, top of its profile as [z, y]) and what stands on it.
const PEDESTAL = { half: 0.13, top: [[2.55, 2.57], [2.88, 2.645], [3.44, 2.645]] };
const RADIO = { z: [2.565, 2.865] };
const QUADRANT = { z: 3.06, long: 0.30, half: 0.075, high: 0.05 };
const SCOPE = { x: -0.045, y: 2.705, z: 3.33, r: 0.058, tilt: 0.52 };
// The side consoles along each wall, beside and ahead of the seats.
const CONSOLE = { in: COCKPIT.wall - 0.15, z: [1.95, 3.42], top: 2.68 };

///////////////
// Pictures
///////////////

// The largest font up to `size` px that keeps `words` inside `wide` px.
function fit(pen, words, wide, size, weight = 700) {
  let px = size;
  for (; px > 4; px -= 1) {
    pen.font = `${weight} ${px}px ${FACE}`;
    if (pen.measureText(words).width <= wide) break;
  }
  return `${weight} ${px}px ${FACE}`;
}
// Words fitted inside `wide` px, at x, y.
function say(pen, words, x, y, wide, size, color, align = 'center') {
  text(pen, words, x, y, { font: fit(pen, words, wide, size), color, align, base: 'middle' });
}
function rounded(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}
function line(pen, x0, y0, x1, y1, color, width) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.beginPath();
  pen.moveTo(x0, y0);
  pen.lineTo(x1, y1);
  pen.stroke();
}
function screw(pen, x, y, r) {
  pen.fillStyle = '#4A5056';
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
  line(pen, x - r * 0.7, y, x + r * 0.7, y, '#1C1F22', Math.max(1, r * 0.4));
}

// The riveted grey structure of the tub's walls (frame 33): a tile of 0.5 m, panels with seams and
// rows of domed rivets, each with the grime that gathers round it. The paint's own grain is the
// wear's (materials).
function rivets(pen, w, h) {
  const k = w / 256;
  pen.fillStyle = '#7E858C';
  pen.fillRect(0, 0, w, h);
  for (const at of [0, 0.5]) {
    for (const [wide, color] of [[5, 'rgba(24,27,31,0.16)'], [2, 'rgba(24,27,31,0.7)']]) {
      line(pen, at * w + k, 0, at * w + k, h, color, wide * k);
      line(pen, 0, at * h + k, w, at * h + k, color, wide * k);
    }
    for (let s = 8 * k; s < h; s += 16 * k) {
      for (const [x, y] of [[at * w + 7 * k, s], [s, at * h + 7 * k]]) {
        const dome = pen.createRadialGradient(x, y, 0, x, y, 3.2 * k);
        dome.addColorStop(0, '#A4ABB1');
        dome.addColorStop(0.5, '#868D94');
        dome.addColorStop(0.64, 'rgba(48,52,57,0.45)');
        dome.addColorStop(1, 'rgba(48,52,57,0)');
        pen.fillStyle = dome;
        pen.fillRect(x - 4 * k, y - 4 * k, 8 * k, 8 * k);
      }
    }
  }
}

// A worn seat cushion in its colour: stitched channels, each swelling between its seams.
function quilt(color) {
  return (pen, w, h) => {
    pen.fillStyle = color;
    pen.fillRect(0, 0, w, h);
    const wide = w / 4;
    for (let x = 0; x < w; x += wide) {
      const swell = pen.createLinearGradient(x, 0, x + wide, 0);
      for (const [at, dark] of [[0, 0.62], [0.07, 0.34], [0.22, 0.1], [0.5, 0], [0.78, 0.1], [0.93, 0.34], [1, 0.62]]) swell.addColorStop(at, `rgba(24,21,14,${dark})`);
      pen.fillStyle = swell;
      pen.fillRect(x, 0, wide, h);
      for (let y = 0; y < h; y += h / 16) line(pen, x + wide * 0.09, y + h / 64, x + wide * 0.09, y + h / 25, 'rgba(240,232,200,0.4)', w / 128);
    }
  };
}

// Yellow and black stripes for the firing handles.
function stripes(pen, w, h) {
  pen.fillStyle = '#F2C230';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#16171A';
  for (let x = 0; x < w; x += 16) pen.fillRect(x, 0, 8, h);
}

// The bezel round a display: dark grey, bevelled, knobs down its sides and soft keys along its
// foot. Returns the screen's rectangle in px.
function bezel(pen, w, h, k, [side, top, foot], name) {
  pen.fillStyle = '#2C3136';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#555D65';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  const s = { x: side * k, y: top * k, w: w - 2 * side * k, h: h - (top + foot) * k };
  pen.fillStyle = '#0D1013';
  pen.fillRect(s.x - 3, s.y - 3, s.w + 6, s.h + 6);
  const keys = 8;
  for (let i = 0; i < keys; i += 1) {
    const kx = s.x + ((i + 0.5) * s.w) / keys - 0.008 * k;
    rounded(pen, kx, h - foot * k * 0.62, 0.016 * k, 0.007 * k, 2);
    pen.fillStyle = '#4B535B';
    pen.fill();
  }
  for (const x of [side * k * 0.5, w - side * k * 0.5]) {
    for (let i = 0; i < 5; i += 1) {
      rounded(pen, x - 0.006 * k, s.y + (i + 0.6) * s.h * 0.16, 0.012 * k, 0.008 * k, 2);
      pen.fillStyle = '#4B535B';
      pen.fill();
    }
  }
  say(pen, name, w / 2, top * k * 0.5, w * 0.3, top * k * 0.6, '#8C959E');
  return s;
}

// A primary flight display as it reads on the berth: level, stopped, heading north, at the field.
function drawPFD(name) {
  return (pen, w, h) => {
    const k = w / PFD.w;
    const s = bezel(pen, w, h, k, PFD.rim, name);
    pen.save();
    pen.beginPath();
    pen.rect(s.x, s.y, s.w, s.h);
    pen.clip();
    const cx = s.x + s.w / 2;
    const hy = s.y + s.h * 0.5;
    let fill = pen.createLinearGradient(0, s.y, 0, hy);
    fill.addColorStop(0, '#1B55B0');
    fill.addColorStop(1, '#6AA4E6');
    pen.fillStyle = fill;
    pen.fillRect(s.x, s.y, s.w, hy - s.y);
    fill = pen.createLinearGradient(0, hy, 0, s.y + s.h);
    fill.addColorStop(0, '#8A5A2B');
    fill.addColorStop(1, '#4A3017');
    pen.fillStyle = fill;
    pen.fillRect(s.x, hy, s.w, s.y + s.h - hy);
    line(pen, s.x, hy, s.x + s.w, hy, '#FFFFFF', 2);
    // The pitch ladder, every 2.5 degrees, numbered at the tens.
    const deg = s.h / 42;
    for (let d = -15; d <= 15; d += 2.5) {
      if (!d) continue;
      const half = d % 10 === 0 ? s.w * 0.11 : d % 5 === 0 ? s.w * 0.06 : s.w * 0.03;
      line(pen, cx - half, hy - d * deg, cx + half, hy - d * deg, '#F4F6F8', 1.5);
      if (d % 10 === 0) for (const side of [-1, 1]) say(pen, String(Math.abs(d)), cx + side * (half + 9), hy - d * deg, 18, 10, '#F4F6F8');
    }
    // The roll arc and its pointer.
    const r = s.h * 0.4;
    pen.strokeStyle = '#F4F6F8';
    pen.lineWidth = 1.5;
    pen.beginPath();
    pen.arc(cx, hy, r, -Math.PI / 2 - 1.05, -Math.PI / 2 + 1.05);
    pen.stroke();
    for (const a of [-60, -45, -30, -20, -10, 10, 20, 30, 45, 60]) {
      const b = ((a - 90) * Math.PI) / 180;
      const long = Math.abs(a) % 30 === 0 ? 7 : 4;
      line(pen, cx + r * Math.cos(b), hy + r * Math.sin(b), cx + (r + long) * Math.cos(b), hy + (r + long) * Math.sin(b), '#F4F6F8', 1.5);
    }
    pen.fillStyle = '#F4F6F8';
    pen.beginPath();
    pen.moveTo(cx, hy - r);
    pen.lineTo(cx - 5, hy - r - 8);
    pen.lineTo(cx + 5, hy - r - 8);
    pen.fill();
    pen.fillStyle = '#FFD23A';
    pen.beginPath();
    pen.moveTo(cx, hy - r + 1);
    pen.lineTo(cx - 5, hy - r + 9);
    pen.lineTo(cx + 5, hy - r + 9);
    pen.fill();
    // The aircraft symbol.
    pen.fillStyle = '#FFD23A';
    pen.strokeStyle = '#101010';
    pen.lineWidth = 1.5;
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(cx, hy);
      pen.lineTo(cx + side * s.w * 0.16, hy + s.h * 0.09);
      pen.lineTo(cx + side * s.w * 0.12, hy + s.h * 0.09);
      pen.closePath();
      pen.fill();
      pen.stroke();
      pen.fillRect(cx + side * s.w * 0.24 - (side > 0 ? 0 : s.w * 0.07), hy - 2, s.w * 0.07, 4);
    }
    // The speed tape on the left and the altitude tape on the right, with their readouts.
    const tape = (x, wide, values, readout, unit) => {
      pen.fillStyle = 'rgba(16,20,26,0.55)';
      pen.fillRect(x, s.y + s.h * 0.14, wide, s.h * 0.64);
      values.forEach((value, i) => {
        const y = hy + (i - 2) * s.h * 0.13;
        line(pen, x, y, x + 6, y, '#F4F6F8', 1.5);
        say(pen, value, x + wide / 2 + 3, y, wide - 10, 10, '#F4F6F8');
      });
      pen.fillStyle = '#05070A';
      pen.fillRect(x - 2, hy - 9, wide + 4, 18);
      pen.strokeStyle = '#F4F6F8';
      pen.lineWidth = 1;
      pen.strokeRect(x - 2, hy - 9, wide + 4, 18);
      say(pen, readout, x + wide / 2, hy, wide, 14, '#F4F6F8');
      say(pen, unit, x + wide / 2, s.y + s.h * 0.1, wide, 9, '#7CE3FF');
    };
    tape(s.x + 5, s.w * 0.15, ['40', '20', '0', '', ''], '0', 'KT');
    tape(s.x + s.w * 0.81, s.w * 0.17, ['1400', '1300', '1200', '1100', '1000'], '1220', 'FT');
    // The heading arc at the foot.
    const hr = s.h * 0.34;
    const hc = s.y + s.h * 1.06;
    pen.fillStyle = 'rgba(8,10,14,0.72)';
    pen.beginPath();
    pen.arc(cx, hc, hr, Math.PI, 0);
    pen.fill();
    for (let a = -60; a <= 60; a += 10) {
      const b = ((a - 90) * Math.PI) / 180;
      line(pen, cx + hr * Math.cos(b), hc + hr * Math.sin(b), cx + (hr - (a % 30 ? 4 : 8)) * Math.cos(b), hc + (hr - (a % 30 ? 4 : 8)) * Math.sin(b), '#F4F6F8', 1.2);
      if (a % 30 === 0) {
        const word = { '-60': '30', '-30': '33', 0: 'N', 30: '3', 60: '6' }[a];
        say(pen, word, cx + (hr - 16) * Math.cos(b), hc + (hr - 16) * Math.sin(b), 20, 10, '#F4F6F8');
      }
    }
    pen.fillStyle = '#05070A';
    pen.fillRect(cx - 16, hc - hr - 18, 32, 14);
    say(pen, '360', cx, hc - hr - 11, 30, 11, '#F4F6F8');
    // The strip along the top: the radios set.
    pen.fillStyle = 'rgba(6,8,10,0.85)';
    pen.fillRect(s.x, s.y, s.w, s.h * 0.08);
    say(pen, 'NAV1 110.50', s.x + s.w * 0.2, s.y + s.h * 0.04, s.w * 0.36, 10, '#6DFFA8');
    say(pen, 'COM1 118.300', s.x + s.w * 0.78, s.y + s.h * 0.04, s.w * 0.4, 10, '#7CE3FF');
    pen.restore();
  };
}

// The route map, the shared display between the PFDs: the engine strip down its left side, the
// coast below the field, KS-07's route out to orbit with its waypoints in plain capitals, a range
// ring round the ship. The ship's mark sits at `OWN` (shares of the map from its lower left).
const ROUTE = [['HANGAR', 0.45, 0.28], ['VESPER', 0.62, 0.46], ['KILN', 0.58, 0.64], ['HIGHGATE', 0.78, 0.8], ['ORBIT', 0.9, 0.95]];
const STRIP = 0.065;                                // the engine strip's width, m
function drawMFD(pen, w, h) {
  const k = w / MFD.w;
  const s = bezel(pen, w, h, k, MFD.rim, 'MFD');
  pen.save();
  pen.beginPath();
  pen.rect(s.x, s.y, s.w, s.h);
  pen.clip();
  const m = { x: s.x + STRIP * k, y: s.y + s.h * 0.08, w: s.w - STRIP * k, h: s.h * 0.84 };
  const at = (fx, fy) => [m.x + fx * m.w, m.y + m.h * (1 - fy)];
  // Sea, and the land with its coast and ridges.
  pen.fillStyle = '#0B2B52';
  pen.fillRect(m.x, m.y, m.w, m.h);
  pen.beginPath();
  pen.moveTo(...at(0, 1));
  for (let i = 0; i <= 16; i += 1) {
    const fy = 1 - i / 16;
    pen.lineTo(...at(0.62 + 0.18 * Math.sin(i * 0.9) + 0.06 * hash(i + 60) - 0.1 * (1 - fy), fy));
  }
  pen.lineTo(...at(0, 0));
  pen.closePath();
  const land = pen.createLinearGradient(m.x, 0, m.x + m.w, 0);
  land.addColorStop(0, '#5C7A34');
  land.addColorStop(0.5, '#3F6A2C');
  land.addColorStop(1, '#2E5A26');
  pen.fillStyle = land;
  pen.fill();
  for (let i = 0; i < 18; i += 1) {
    pen.fillStyle = `rgba(${hash(i + 80) > 0.5 ? '150,120,60' : '30,60,24'},0.35)`;
    pen.beginPath();
    const [x, y] = at(0.05 + 0.5 * hash(i + 81), 0.05 + 0.9 * hash(i + 82));
    pen.ellipse(x, y, 6 + 18 * hash(i + 83), 3 + 8 * hash(i + 84), hash(i + 85) * 3, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = '#0B2B52';
  pen.beginPath();
  pen.ellipse(...at(0.2, 0.55), 10, 5, 0.6, 0, Math.PI * 2);
  pen.fill();
  // The range ring round the ship.
  const own = at(ROUTE[0][1], ROUTE[0][2]);
  pen.setLineDash([4, 4]);
  pen.lineWidth = 1;
  pen.strokeStyle = 'rgba(255,255,255,0.7)';
  pen.beginPath();
  pen.arc(own[0], own[1], m.h * 0.3, 0, Math.PI * 2);
  pen.stroke();
  pen.setLineDash([]);
  say(pen, '10', own[0] + m.h * 0.3 * 0.72, own[1] - m.h * 0.3 * 0.72, 20, 10, '#FFFFFF');
  // The route and its waypoints.
  pen.strokeStyle = '#E43ED0';
  pen.lineWidth = 3;
  pen.beginPath();
  ROUTE.forEach(([, fx, fy], i) => (i ? pen.lineTo(...at(fx, fy)) : pen.moveTo(...at(fx, fy))));
  pen.stroke();
  for (const [word, fx, fy] of ROUTE.slice(1)) {
    const [x, y] = at(fx, fy);
    pen.fillStyle = '#FFFFFF';
    pen.beginPath();
    pen.moveTo(x, y - 4);
    pen.lineTo(x + 4, y);
    pen.lineTo(x, y + 4);
    pen.lineTo(x - 4, y);
    pen.fill();
    pen.fillStyle = 'rgba(0,0,0,0.55)';
    pen.fillRect(x + 6, y - 7, word.length * 7 + 4, 13);
    say(pen, word, x + 8, y, word.length * 7 + 2, 11, '#FFFFFF', 'left');
  }
  // The ship's mark at the field.
  pen.fillStyle = '#FFFFFF';
  pen.beginPath();
  pen.moveTo(own[0], own[1] - 8);
  pen.lineTo(own[0] + 6, own[1] + 6);
  pen.lineTo(own[0], own[1] + 3);
  pen.lineTo(own[0] - 6, own[1] + 6);
  pen.closePath();
  pen.fill();
  say(pen, 'HANGAR', own[0] - 10, own[1] + 14, 60, 11, '#FFFFFF', 'right');
  // The engine strip: N1 bars, turbine temperature, fuel.
  pen.fillStyle = '#05070A';
  pen.fillRect(s.x, s.y, STRIP * k, s.h);
  const sw = STRIP * k;
  say(pen, 'N1 %', s.x + sw / 2, s.y + s.h * 0.08, sw, 10, '#F4F6F8');
  for (const [i, x] of [[0, 0.3], [1, 0.7]]) {
    pen.strokeStyle = '#9AA3AC';
    pen.lineWidth = 1;
    pen.strokeRect(s.x + sw * x - 5, s.y + s.h * 0.14, 10, s.h * 0.34);
    pen.fillStyle = '#6DFFA8';
    pen.fillRect(s.x + sw * x - 4, s.y + s.h * 0.48 - s.h * 0.02 * (i + 1), 8, s.h * 0.02 * (i + 1));
    say(pen, '0.0', s.x + sw * x, s.y + s.h * 0.53, sw * 0.4, 9, '#6DFFA8');
  }
  say(pen, 'ITT', s.x + sw / 2, s.y + s.h * 0.62, sw, 10, '#F4F6F8');
  say(pen, '18   18', s.x + sw / 2, s.y + s.h * 0.69, sw, 10, '#6DFFA8');
  say(pen, 'FUEL LB', s.x + sw / 2, s.y + s.h * 0.8, sw, 10, '#F4F6F8');
  say(pen, '1460  1460', s.x + sw / 2, s.y + s.h * 0.87, sw - 4, 10, '#6DFFA8');
  // The title bar and the soft-key names.
  pen.fillStyle = 'rgba(6,8,10,0.9)';
  pen.fillRect(m.x, s.y, m.w, s.h * 0.08);
  say(pen, 'MAP - ROUTE KS-07', m.x + 6, s.y + s.h * 0.04, m.w * 0.6, 11, '#7CE3FF', 'left');
  say(pen, 'NORTH UP', m.x + m.w - 6, s.y + s.h * 0.04, m.w * 0.3, 10, '#F4F6F8', 'right');
  pen.fillStyle = 'rgba(6,8,10,0.9)';
  pen.fillRect(m.x, s.y + s.h * 0.92, m.w, s.h * 0.08);
  ['MAP', 'DCLTR', 'TRAFFIC', 'WX', 'TERR'].forEach((word, i) => say(pen, word, m.x + ((i + 0.5) * m.w) / 5, s.y + s.h * 0.96, m.w / 5 - 6, 10, '#F4F6F8'));
  pen.restore();
}
// Where the ship's mark is on the MFD picture, in metres from the picture's middle (u, v).
function ownOnMap() {
  const [side, top, foot] = MFD.rim;
  const sw = MFD.w - 2 * side;
  const sh = MFD.h - top - foot;
  const mx = -MFD.w / 2 + side + STRIP;
  const mw = sw - STRIP;
  const my = MFD.h / 2 - top - sh * 0.08;               // the map's top, v
  const mh = sh * 0.84;
  return [mx + ROUTE[0][1] * mw, my - mh * (1 - ROUTE[0][2])];
}

// The panel's face: three moulded plates, the labels of the switch rows, the two standby dials over
// the map, the master warning lamps (dark), the caption strip, the lights row and the registration
// plate. Read from the seats: the pilot's side (u < 0) on the left.
function drawDash(pen, w, h) {
  const k = w / (2 * P.half);
  const X = (u) => (u + P.half) * k;
  const Y = (v) => (TALL / 2 - v) * k;
  const fill = pen.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, '#2C3136');
  fill.addColorStop(1, '#1E2226');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  for (const [u0, u1] of [[-P.half, -0.24], [-0.24, 0.24], [0.24, P.half]]) {
    line(pen, X(u0) + 1, 0, X(u0) + 1, h, '#121518', 2);
    for (const [u, v] of [[u0 + 0.012, -TALL / 2 + 0.012], [u1 - 0.012, -TALL / 2 + 0.012]]) screw(pen, X(u), Y(v), 3);
  }
  pen.strokeStyle = '#3E454C';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 40; i += 1) {
    const u = -P.half + (i / 40) * 2 * P.half;
    if (i) pen.lineTo(X(u), Y(topOf(u)) + 2);
    else pen.moveTo(X(u), Y(topOf(u)) + 2);
  }
  pen.stroke();
  // Over the screens: the guarded switch rows' names, the standby dials, the master lamps.
  const { over, lights } = ROWS;
  for (const side of [-1, 1]) {
    over.words[side < 0 ? 0 : 1].forEach((word, i) => {
      const u = switchU(side, i);
      say(pen, word, X(u), Y(over.v + 0.018), 0.05 * k, 9, '#D9DEE3');
    });
    const u = side * 0.215;
    rounded(pen, X(u) - 0.017 * k, Y(0.183), 0.034 * k, 0.02 * k, 3);
    pen.fillStyle = '#3A0E0C';
    pen.fill();
    say(pen, 'WARN', X(u), Y(0.173), 0.03 * k, 10, '#7A2A24');
  }
  for (const [side, kind] of [[-1, 'speed'], [1, 'attitude']]) {
    const cx = X(side * DIALS.u);
    const cy = Y(DIALS.v);
    const r = DIALS.r * k;
    pen.fillStyle = '#0B0C0E';
    pen.beginPath();
    pen.arc(cx, cy, r, 0, Math.PI * 2);
    pen.fill();
    if (kind === 'attitude') {
      pen.save();
      pen.beginPath();
      pen.arc(cx, cy, r * 0.86, 0, Math.PI * 2);
      pen.clip();
      pen.fillStyle = '#2F78C8';
      pen.fillRect(cx - r, cy - r, 2 * r, r);
      pen.fillStyle = '#6A4520';
      pen.fillRect(cx - r, cy, 2 * r, r);
      line(pen, cx - r, cy, cx + r, cy, '#FFFFFF', 2);
      for (const d of [-1, 1]) line(pen, cx - r * 0.2, cy + d * r * 0.3, cx + r * 0.2, cy + d * r * 0.3, '#FFFFFF', 1.5);
      pen.restore();
      line(pen, cx - r * 0.5, cy + 1, cx - r * 0.15, cy + 1, '#FFB627', 3);
      line(pen, cx + r * 0.15, cy + 1, cx + r * 0.5, cy + 1, '#FFB627', 3);
    } else {
      for (let i = 0; i < 24; i += 1) {
        const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
        const long = i % 3 === 0 ? 0.25 : 0.12;
        line(pen, cx + r * 0.88 * Math.cos(a), cy + r * 0.88 * Math.sin(a), cx + r * (0.88 - long) * Math.cos(a), cy + r * (0.88 - long) * Math.sin(a), '#E8ECEF', 1.5);
      }
      for (const [i, word] of [[3, '60'], [9, '120'], [15, '180'], [21, '240']]) {
        const a = (i / 24) * Math.PI * 2 - Math.PI / 2;
        say(pen, word, cx + r * 0.5 * Math.cos(a), cy + r * 0.5 * Math.sin(a), r * 0.5, 10, '#E8ECEF');
      }
      say(pen, 'KT', cx, cy + r * 0.3, r * 0.4, 9, '#9AA3AC');
      line(pen, cx, cy, cx, cy - r * 0.75, '#FFFFFF', 2.5);
    }
  }
  drawCaptions(pen, w);
  // The exterior lights row under the pilot's PFD, the registration plate in the middle.
  say(pen, 'EXT LIGHTS', X((lights.u[0] + lights.u[1]) / 2), Y(lights.v + 0.019), 0.2 * k, 9, '#D9DEE3');
  lights.words.forEach((word, i) => {
    const u = lights.u[0] + (i * (lights.u[1] - lights.u[0])) / (lights.words.length - 1);
    say(pen, word, X(u), Y(lights.v - 0.016), 0.05 * k, 9, '#D9DEE3');
  });
  rounded(pen, X(-0.12), Y(-0.175), 0.1 * k, 0.026 * k, 4);
  pen.fillStyle = '#E6E3DA';
  pen.fill();
  say(pen, 'KS-07', X(-0.07), Y(-0.188), 0.09 * k, 0.02 * k, '#16181B');
  say(pen, 'START', X(0.07), Y(-0.169), 0.1 * k, 9, '#D9DEE3');
  for (const [u, word] of [[0.045, 'L'], [0.095, 'R']]) say(pen, word, X(u), Y(-0.206), 0.02 * k, 9, '#D9DEE3');
  // A limits placard between the pilot's PFD and the map.
  const lines = ['LIMITS', 'VMO 260 KT', 'GEAR 180 KT', 'FLAPS 15 160', 'FLAPS LAND 140', 'SUIT ABOVE 41000'];
  lines.forEach((word, i) => say(pen, word, X(-0.215), Y(0.07 - i * 0.022), 0.07 * k, 8, i ? '#B8C0C8' : '#E8ECEF'));
}

// The caption strip on the panel's face: five drawn here, softly lit; CANOPY, LADDER and LINK are
// lamps of their own.
function drawCaptions(pen, w) {
  const k = w / (2 * P.half);
  CAPTIONS.forEach((word, i) => {
    const x = (capU(i) + P.half - CAPTION.w / 2) * k;
    const y = (TALL / 2 - CAPTION.v - CAPTION.h / 2) * k;
    pen.fillStyle = '#0B0E11';
    pen.fillRect(x - 2, y - 2, CAPTION.w * k + 4, CAPTION.h * k + 4);
    if (!['CANOPY', 'LADDER', 'LINK'].includes(word)) say(pen, word, x + (CAPTION.w * k) / 2, y + (CAPTION.h * k) / 2, CAPTION.w * k * 0.8, CAPTION.h * k * 0.62, '#7FE0AE');
  });
}
// What of the panel's face shines by itself: the captions, and nothing round them.
function drawGlow(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  drawCaptions(pen, w);
}

// A caption lamp: its word dark on a dim window, or lit.
function drawLamp(word, color, on) {
  return (pen, w, h) => {
    pen.fillStyle = on ? color : '#0B0E11';
    pen.fillRect(0, 0, w, h);
    if (on) {
      const glow = pen.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      glow.addColorStop(0, 'rgba(255,255,255,0.35)');
      glow.addColorStop(1, 'rgba(255,255,255,0)');
      pen.fillStyle = glow;
      pen.fillRect(0, 0, w, h);
    }
    say(pen, word, w / 2, h / 2, w * 0.82, h * 0.62, on ? '#15120A' : '#3C4A44');
  };
}
function drawLink(on) {
  return (pen, w, h) => {
    pen.fillStyle = '#0B0E11';
    pen.fillRect(0, 0, w, h);
    say(pen, 'LINK', w / 2, h / 2, w * 0.8, h * 0.62, on ? '#8DFFC0' : '#2C3A33');
  };
}

// The keypad under the right PFD (frame 32): letter keys, a number block, the function keys.
function drawKeypad(pen, w, h) {
  pen.fillStyle = '#16191C';
  pen.fillRect(0, 0, w, h);
  const key = (x, y, kw, kh, word) => {
    rounded(pen, x, y, kw, kh, 2);
    pen.fillStyle = '#3A4148';
    pen.fill();
    say(pen, word, x + kw / 2, y + kh / 2 + 0.5, kw - 2, kh * 0.7, '#E8ECEF');
  };
  const rows = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const kw = w * 0.058;
  const kh = h * 0.2;
  ['FPL', 'PROC', 'DIRECT', 'MENU', 'CLR', 'ENT'].forEach((word, i) => key(w * 0.03 + i * w * 0.105, h * 0.06, w * 0.095, kh, word));
  rows.forEach((row, j) => [...row].forEach((c, i) => key(w * 0.03 + (i + j * 0.5) * (kw + 2), h * 0.32 + j * (kh + 3), kw, kh, c)));
  for (let j = 0; j < 4; j += 1) for (let i = 0; i < 3; i += 1) key(w * 0.72 + i * (kw + 3), h * 0.06 + j * (kh + 3), kw, kh, '123456789.0-'[j * 3 + i]);
}

// The radio on the pedestal: COM and NAV with their standby frequencies, the transponder.
function drawRadio(pen, w, h) {
  pen.fillStyle = '#1A1D21';
  pen.fillRect(0, 0, w, h);
  const head = (y, name, active, standby, color) => {
    rounded(pen, w * 0.04, y, w * 0.92, h * 0.27, 4);
    pen.fillStyle = '#0B0D10';
    pen.fill();
    say(pen, name, w * 0.12, y + h * 0.06, w * 0.18, 11, '#9AA3AC');
    say(pen, active, w * 0.36, y + h * 0.16, w * 0.4, 20, color);
    say(pen, standby, w * 0.72, y + h * 0.16, w * 0.3, 15, '#E8ECEF');
  };
  head(h * 0.04, 'COM 1', '118.300', '121.500', '#6DFFA8');
  head(h * 0.36, 'NAV 1', '110.50', '113.90', '#6DFFA8');
  rounded(pen, w * 0.04, h * 0.68, w * 0.62, h * 0.26, 4);
  pen.fillStyle = '#0B0D10';
  pen.fill();
  say(pen, 'XPDR', w * 0.14, h * 0.74, w * 0.18, 11, '#9AA3AC');
  say(pen, '7000  ALT', w * 0.37, h * 0.84, w * 0.5, 18, '#FFB627');
  say(pen, 'VOL', w * 0.78, h * 0.9, w * 0.14, 10, '#9AA3AC');
}

// The nav strip ahead of the radio: the guarded switch that sets course home.
function drawNav(pen, w, h) {
  pen.fillStyle = '#1A1D21';
  pen.fillRect(0, 0, w, h);
  say(pen, 'NAV', w * 0.16, h * 0.5, w * 0.22, h * 0.42, '#D9DEE3');
  say(pen, 'COURSE HOME', w * 0.72, h * 0.5, w * 0.4, h * 0.32, '#D9DEE3');
  pen.strokeStyle = '#F2C230';
  pen.lineWidth = 2;
  pen.strokeRect(w * 0.33, h * 0.12, w * 0.18, h * 0.76);
}

// The throttle quadrant's top plate: the two slots and their stops, fore (top) to aft.
function drawQuadrant(pen, w, h) {
  pen.fillStyle = '#202428';
  pen.fillRect(0, 0, w, h);
  for (const x of [0.29, 0.71]) {
    pen.fillStyle = '#060708';
    pen.fillRect(w * x - 4, h * 0.06, 8, h * 0.88);
  }
  [['TO', 0.1], ['CLB', 0.3], ['CRZ', 0.48], ['IDLE', 0.78], ['CUT', 0.92]].forEach(([word, y]) => {
    line(pen, w * 0.12, h * y, w * 0.88, h * y, '#9AA3AC', 1);
    say(pen, word, w * 0.5, h * y - 6, w * 0.3, 10, '#E8ECEF');
  });
}
function drawFlaps(pen, w, h) {
  pen.fillStyle = '#202428';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#060708';
  pen.fillRect(w * 0.5 - 3, h * 0.08, 6, h * 0.84);
  [['UP', 0.82], ['15', 0.5], ['LAND', 0.16]].forEach(([word, y]) => say(pen, word, w * 0.5, h * y, w * 0.9, 9, '#E8ECEF'));
}
function drawGear(pen, w, h) {
  pen.fillStyle = '#202428';
  pen.fillRect(0, 0, w, h);
  say(pen, 'GEAR', w * 0.5, h * 0.1, w * 0.8, 11, '#E8ECEF');
  say(pen, 'UP', w * 0.28, h * 0.32, w * 0.4, 10, '#E8ECEF');
  say(pen, 'DN', w * 0.28, h * 0.86, w * 0.4, 10, '#E8ECEF');
  pen.fillStyle = '#060708';
  pen.fillRect(w * 0.48, h * 0.24, 6, h * 0.68);
}

// The scope's face: phosphor rings and bearings, a few returns.
function drawScope(pen, w, h) {
  pen.fillStyle = '#04120B';
  pen.fillRect(0, 0, w, h);
  const c = w / 2;
  pen.strokeStyle = 'rgba(109,255,168,0.55)';
  pen.lineWidth = 2;
  for (const r of [0.25, 0.5, 0.75]) {
    pen.beginPath();
    pen.arc(c, c, c * r, 0, Math.PI * 2);
    pen.stroke();
  }
  line(pen, c, c * 0.08, c, w - c * 0.08, 'rgba(109,255,168,0.35)', 1.5);
  line(pen, c * 0.08, c, w - c * 0.08, c, 'rgba(109,255,168,0.35)', 1.5);
  for (let i = 0; i < 7; i += 1) {
    pen.fillStyle = '#8DFFC0';
    pen.beginPath();
    pen.arc(c + c * 0.8 * (hash(i + 120) - 0.5) * 1.4, c + c * 0.8 * (hash(i + 121) - 0.5) * 1.4, 3, 0, Math.PI * 2);
    pen.fill();
  }
  say(pen, 'N', c, c * 0.16, 30, 16, '#8DFFC0');
}

// A console's top, from its aft end (the canvas's foot) to its fore end, `zones` as
// [z0, z1, draw(pen, x, y, w, h)] in the hull's z.
function drawConsole(zones) {
  return (pen, w, h) => {
    const k = h / (CONSOLE.z[1] - CONSOLE.z[0]);
    pen.fillStyle = '#62696F';
    pen.fillRect(0, 0, w, h);
    for (const [z0, z1, draw] of zones) {
      const y = (CONSOLE.z[1] - z1) * k;
      const ph = (z1 - z0) * k;
      pen.fillStyle = '#1C1F23';
      pen.fillRect(4, y + 2, w - 8, ph - 4);
      for (const [x, yy] of [[9, y + 7], [w - 9, y + 7], [9, y + ph - 7], [w - 9, y + ph - 7]]) screw(pen, x, yy, 2.5);
      draw(pen, 4, y + 2, w - 8, ph - 4);
    }
  };
}
const panelWords = (words) => (pen, x, y, w, h) => words.forEach(([word, fy, size, color]) => say(pen, word, x + w / 2, y + h * fy, w * 0.86, size, color ?? '#D9DEE3'));
const PILOT_CONSOLE = [
  [1.98, 2.32, panelWords([['OXYGEN', 0.12, 12], ['REGULATOR', 0.24, 10], ['FLOW', 0.88, 10, '#6DFFA8']])],
  [2.34, 2.66, panelWords([['AUDIO', 0.1, 12], ['COM1  COM2', 0.35, 10], ['NAV   MKR', 0.6, 10], ['INTERCOM', 0.86, 10]])],
  [2.70, 3.06, (pen, x, y, w, h) => {
    pen.fillStyle = '#F2C230';
    pen.fillRect(x + 4, y + 4, w - 8, h * 0.2);
    say(pen, 'CANOPY', x + w / 2, y + 4 + h * 0.1, w * 0.8, 13, '#16181B');
    say(pen, 'LOCK', x + w / 2, y + h * 0.36, w * 0.6, 11, '#E8ECEF');
    say(pen, 'OPEN', x + w / 2, y + h * 0.9, w * 0.6, 11, '#E8ECEF');
    pen.fillStyle = '#060708';
    pen.fillRect(x + w / 2 - 4, y + h * 0.42, 8, h * 0.4);
  }],
  [3.09, 3.40, (pen, x, y, w, h) => {
    for (let i = -h; i < w; i += 12) {
      pen.fillStyle = '#F2C230';
      pen.beginPath();
      pen.moveTo(x + i, y + h);
      pen.lineTo(x + i + 6, y + h);
      pen.lineTo(x + i + 6 + h, y);
      pen.lineTo(x + i + h, y);
      pen.fill();
    }
    pen.fillStyle = '#1C1F23';
    pen.fillRect(x + 6, y + 6, w - 12, h - 12);
    say(pen, 'LADDER', x + w / 2, y + h * 0.18, w * 0.8, 13, '#F2C230');
    say(pen, 'STOW', x + w / 2, y + h * 0.36, w * 0.6, 10, '#E8ECEF');
    say(pen, 'DOWN', x + w / 2, y + h * 0.84, w * 0.6, 10, '#E8ECEF');
  }],
];
const CREW_CONSOLE = [
  [1.98, 2.48, panelWords([['CIRCUIT', 0.06, 11], ['BREAKERS', 0.13, 11]])],
  [2.52, 2.86, panelWords([['CABIN', 0.1, 12], ['PRESS', 0.2, 12], ['ALT', 0.5, 10], ['RATE', 0.8, 10]])],
  [2.90, 3.15, panelWords([['LIGHTS', 0.14, 12], ['PANEL', 0.45, 10], ['FLOOD', 0.78, 10]])],
  [3.18, 3.40, panelWords([['HOLD', 0.2, 12], ['TEMP', 0.4, 12], ['HEAT  VENT', 0.78, 10]])],
];

// The overhead panel on the windscreen arch.
function drawOverhead(pen, w, h) {
  pen.fillStyle = '#23272B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#3E454C';
  pen.lineWidth = 2;
  pen.strokeRect(1, 1, w - 2, h - 2);
  ['DOME', 'MAP', 'STORM', 'FLOOD'].forEach((word, i) => say(pen, word, w * (0.14 + i * 0.16), h * 0.22, w * 0.14, 10, '#D9DEE3'));
  say(pen, 'PANEL', w * 0.84, h * 0.22, w * 0.2, 10, '#D9DEE3');
  pen.strokeStyle = '#8C959E';
  pen.beginPath();
  pen.arc(w * 0.84, h * 0.62, h * 0.2, 0, Math.PI * 2);
  pen.stroke();
}
function drawCompass(pen, w, h) {
  pen.fillStyle = '#08090A';
  pen.fillRect(0, 0, w, h);
  ['30', '33', 'N', '3', '6'].forEach((word, i) => say(pen, word, w * (0.1 + i * 0.2), h * 0.55, w * 0.18, h * 0.6, '#F4F1E8'));
  line(pen, w / 2, 0, w / 2, h, '#FF4B3E', 2);
}
function drawDanger(pen, w, h) {
  pen.fillStyle = '#B0261E';
  pen.fillRect(0, 0, w, h);
  say(pen, 'DANGER', w / 2, h * 0.3, w * 0.9, h * 0.38, '#FFFFFF');
  say(pen, 'DO NOT PULL HANDLE', w / 2, h * 0.72, w * 0.9, h * 0.22, '#FFFFFF');
}
function drawPlacard(words) {
  return (pen, w, h) => {
    pen.fillStyle = '#16181B';
    pen.fillRect(0, 0, w, h);
    say(pen, words, w / 2, h / 2, w * 0.9, h * 0.7, '#E8ECEF');
  };
}
function drawChart(pen, w, h) {
  pen.fillStyle = '#DAD3BC';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 6; i += 1) line(pen, 0, h * hash(i + 140), w, h * hash(i + 141), 'rgba(60,90,150,0.6)', 1);
  for (let i = 0; i < 4; i += 1) line(pen, w * hash(i + 150), 0, w * hash(i + 151), h, 'rgba(150,90,50,0.6)', 1);
  say(pen, 'ROUTE KS-07', w * 0.3, h * 0.2, w * 0.5, 10, '#2A2A2A');
}

///////////////
// Materials
///////////////

// The photographed grain each finish wears over its own colours, as the kit's surfaces do; `fill` is
// how much of the room's soft light it takes where no lamp reaches.
const WORN = { ship: 'kestrel', chips: 0, relief: 0.15, spread: 0.1, grime: 0.3 };
const ENAMEL = { ...WORN, set: 'plastic', setScale: 0.5, setStrength: [1.5, 3, 2], fill: 1.3 };
const BRUSHED = { ...WORN, set: 'metal', setScale: 0.3, setStrength: [1.4, 1.6, 1.4], fill: 0.7 };
const HIDE = { ...WORN, set: 'leather', setScale: 0.35, setStrength: [0.3, 1.4, 0.9], fill: 0.9 };
const CLOTH = { ...WORN, set: 'canvas', setScale: 0.22, setStrength: [0.7, 1.3, 0.8], fill: 1.3 };
const TREAD = { ...WORN, set: 'plate', setScale: 0.45, setStrength: [0.5, 1.4, 0.7], grime: 0.55, fill: 1.5 };

let made = null;
// The cockpit's own surfaces, made once: textured structure, floor, cushions and handles, and the
// plain ones the parts are built of.
function materials() {
  if (made) return made;
  const tiled = (w, h, draw) => {
    const texture = canvasTex(w, h, draw);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  };
  // A textured surface; `raised` stands its picture off the face by its own light and dark.
  const skin = (map, o = {}) => {
    const material = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0.1 });
    const bumps = o.raised ? relief(map.image, { strength: o.raised, wrap: true }) : null;
    if (bumps) {
      bumps.wrapS = THREE.RepeatWrapping;
      bumps.wrapT = THREE.RepeatWrapping;
      material.normalMap = bumps;
    }
    return material;
  };
  const s = surfaces();
  // The plain colours go into the vertices, so every part of one finish merges into one mesh: a
  // tag is a colour and the finish it joins (see pack).
  const plain = (rough, metal, how) => wear(new THREE.MeshStandardMaterial({ color: '#FFFFFF', vertexColors: true, roughness: rough, metalness: metal }), how);
  const enamel = plain(0.62, 0.12, ENAMEL);
  const hide = plain(0.6, 0, HIDE);
  const cloth = plain(0.92, 0, CLOTH);
  const shiny = plain(0.36, 0.7, BRUSHED);
  const glowing = new THREE.MeshBasicMaterial({ color: '#FFFFFF', vertexColors: true, toneMapped: false, fog: false });
  const quilted = skin(tiled(256, 256, quilt('#EDEBE4')), { rough: 0.95, metal: 0, raised: 3 });
  quilted.vertexColors = true;
  wear(quilted, CLOTH);
  const tag = (color, into = enamel) => ({ color: new THREE.Color(color), into });
  made = {
    structure: wear(skin(tiled(512, 512, rivets), { rough: 0.66, metal: 0.2, raised: 1.6 }), { ...ENAMEL, setScale: 0.8, grime: 0.45, fill: 4.6, tint: '#FFECD6' }),
    floor: wear(new THREE.MeshStandardMaterial({ color: '#3A3F45', roughness: 0.8, metalness: 0.25 }), TREAD),
    stripes: wear(skin(tiled(64, 16, stripes), { rough: 0.6 }), ENAMEL),
    khaki: tag(PAL.cushion, quilted),
    green: tag(PAL.cushion2, quilted),
    seat: tag('#454B51'),
    kit: tag('#4E5B40', cloth),
    black: tag('#17191C'),
    grip: tag('#2A2E33', hide),
    rubber: tag('#1A1C1E', hide),
    glare: tag(PAL.glare, hide),
    pad: tag('#101214', hide),
    bezel: tag('#2A2E33'),
    knob: tag('#0E0F11'),
    white: tag('#E4E2DA'),
    red: tag('#B8281F'),
    yellow: tag(PAL.ladder),
    fabric: tag('#3C4236', cloth),
    strap: tag('#5A6B80', cloth),
    lining: tag(s.lining.color),
    panel: tag(s.panel.color),
    dark: tag(s.dark.color),
    frame: tag(s.frame.color),
    chrome: tag('#BCC2C8', shiny),
    metal: tag(s.metal.color, shiny),
    flood: tag('#FFE9C8', glowing),
    amber: tag(PAL.amber, glowing),
    lampGreen: tag(PAL.green, glowing),
    panelSide: s.panel,
  };
  return made;
}

///////////////
// Shapes
///////////////

// A part finished by the shape that made it: pack() leaves its normals as they are.
const finished = (geometry) => {
  geometry.type = 'Finished';
  return geometry;
};

// A cushion w by h, d deep, its face toward +z, centred: its corners turned at radius r, its edge
// rolled over by `soft` and its face swelling to the middle. Its back, against what it lies on, is
// left open.
function pad(w, h, d, r = 0.02, soft = 0.012) {
  const swell = Math.min(0.012, d * 0.2);
  const edge = d / 2 - swell - soft;
  const TURN = 9;
  // Round the outline, anticlockwise from the +x side's foot: a corner's middle and the way out of it.
  const round = [];
  for (const [i, [sx, sy]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
    for (let j = 0; j <= TURN; j += 1) {
      const a = ((i + j / TURN) * Math.PI) / 2;
      round.push([sx * (w / 2 - r), sy * (h / 2 - r), Math.cos(a), Math.sin(a)]);
    }
  }
  // Rings from the back up over the edge, then in to the middle.
  const rings = [[r, -d / 2, 1]];
  for (let i = 0; i <= 4; i += 1) {
    const a = (i / 4) * (Math.PI / 2);
    rings.push([r - soft * (1 - Math.cos(a)), edge + soft * Math.sin(a), 1]);
  }
  for (const share of [0.85, 0.6, 0.3]) rings.push([r - soft, edge + soft + swell * (1 - share ** 2), share]);
  const at = ([out, z, share], [cx, cy, dx, dy]) => [(cx + dx * out) * share, (cy + dy * out) * share, z];
  const points = [];
  for (let i = 0; i < rings.length; i += 1) {
    for (let j = 0; j < round.length; j += 1) {
      const next = round[(j + 1) % round.length];
      const [a, b] = [at(rings[i], round[j]), at(rings[i], next)];
      if (i + 1 === rings.length) points.push(...a, ...b, 0, 0, d / 2);
      else {
        const [c, e] = [at(rings[i + 1], next), at(rings[i + 1], round[j])];
        points.push(...a, ...b, ...c, ...a, ...c, ...e);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  // Texture coordinates in metres, a tile every 0.16 m, a seam's channel centred on the middle.
  const uv = new Float32Array((points.length / 3) * 2);
  for (let i = 0; i < points.length / 3; i += 1) uv.set([points[3 * i] / 0.16 + 0.125, points[3 * i + 1] / 0.16], 2 * i);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return finished(smoothed(g, 1.2));
}

// A round part, as a CylinderGeometry with both ends closed: enough sides to read as round, and its
// rims eased, so a knob or a rod's end catches the light.
function cyl(top, foot, h, n) {
  const r = Math.max(top, foot);
  const sides = r < 0.006 ? n : Math.max(n, r < 0.02 ? 12 : r < 0.05 ? 18 : 32);
  if (r < 0.007) return new THREE.CylinderGeometry(top, foot, h, sides);
  const cut = Math.min(0.0025, h * 0.25, r * 0.25);
  const line = [[0, -h / 2], [foot - cut, -h / 2], [foot, -h / 2 + cut], [top, h / 2 - cut], [top - cut, h / 2], [0, h / 2]];
  return finished(smoothed(new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), sides), 0.9));
}

// A box whose edges are rolled over by `r` in `steps`, for the parts the eye meets closest.
const soft = (w, h, d, r, steps = 2) => finished(roundedBox(w, h, d, r, steps));

// A plate `thick` across x, its outline in y and z turned at radius `r` and its rims eased.
function sidePlate(thick, h, d, r) {
  const [y, z] = [h / 2, d / 2];
  const shape = new THREE.Shape();
  shape.moveTo(-z + r, -y);
  shape.absarc(z - r, -y + r, r, -Math.PI / 2, 0);
  shape.absarc(z - r, y - r, r, 0, Math.PI / 2);
  shape.absarc(-z + r, y - r, r, Math.PI / 2, Math.PI);
  shape.absarc(-z + r, -y + r, r, Math.PI, Math.PI * 1.5);
  const g = extruded(shape, thick, thick * 0.3, 6);
  g.translate(0, 0, -thick / 2);
  return finished(smoothed(g.rotateY(Math.PI / 2), 0.9));
}

// An outline drawn out `deep` along z from 0, its rims cut back by `cut` inside its own size.
const extruded = (shape, deep, cut, curveSegments = 6) => new THREE.ExtrudeGeometry(shape, { depth: deep - 2 * cut, bevelEnabled: true, bevelThickness: cut, bevelSize: cut, bevelOffset: -cut, bevelSegments: 2, curveSegments }).translate(0, 0, cut);

// A box with its edges cut back by r, each cut one face whose light runs from one side's to the
// next, so it reads as rolled over: 44 triangles, for the small parts there are hundreds of. Its
// texture coordinates are metres over each face from its corner, a tile every `tile`.
function easedBox(w, h, d, r, tile = 0.5) {
  const half = [w / 2, h / 2, d / 2];
  const position = [];
  const normal = [];
  const uv = [];
  const corner = (axis, signs) => ({ p: signs.map((s, i) => s * (half[i] - (i === axis ? 0 : r))), n: signs.map((s, i) => (i === axis ? s : 0)) });
  const face = (axis, ...ends) => {
    const [a, b, c] = ends.map(({ p }) => new THREE.Vector3(...p));
    const out = b.sub(a).cross(c.sub(a)).dot(a) > 0;
    const [u, v] = [[2, 1], [0, 2], [0, 1]][axis];
    for (const { p, n } of out ? ends : ends.reverse()) {
      position.push(...p);
      normal.push(...n);
      uv.push((p[u] + half[u]) / tile, (p[v] + half[v]) / tile);
    }
  };
  const quad = (axis, a, b, c, e) => {
    face(axis, a, b, c);
    face(axis, a, c, e);
  };
  const both = [-1, 1];
  for (let axis = 0; axis < 3; axis += 1) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const signs = (a, b, c) => {
      const s = [0, 0, 0];
      [s[axis], s[u], s[v]] = [a, b, c];
      return s;
    };
    for (const s of both) {
      quad(axis, ...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([b, c]) => corner(axis, signs(s, b, c))));
      for (const t of both) quad(axis, corner(axis, signs(s, t, -1)), corner(u, signs(s, t, -1)), corner(u, signs(s, t, 1)), corner(axis, signs(s, t, 1)));
    }
  }
  for (const x of both) for (const y of both) for (const z of both) face(0, ...[0, 1, 2].map((axis) => corner(axis, [x, y, z])));
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
    .setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
}

// How far a box's edges roll over: a third of its thinnest side, 12 mm at most.
const easing = (w, h, d) => Math.min(Math.min(w, h, d) * 0.3, 0.012);
// A box with its edges eased and its faces textured a tile every `tile` metres.
const tiledBox = (w, h, d, tile) => finished(easedBox(w, h, d, easing(w, h, d), tile));

// A slab over a grid of [x, y, z] points (rows across x, each from aft to fore), `thick` deep
// below it, closed round its edges.
function slab(grid, thick) {
  const points = [];
  const tri = (a, b, c) => points.push(...a, ...b, ...c);
  const low = (p) => [p[0], p[1] - thick, p[2]];
  const n = grid.length;
  const m = grid[0].length;
  for (let i = 0; i + 1 < n; i += 1) {
    for (let j = 0; j + 1 < m; j += 1) {
      const [a, b, c, d] = [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]];
      tri(a, c, b);
      tri(a, d, c);
      tri(low(a), low(b), low(c));
      tri(low(a), low(c), low(d));
    }
    const [a, b] = [grid[i][0], grid[i + 1][0]];
    tri(a, b, low(b));
    tri(a, low(b), low(a));
    const [c, d] = [grid[i + 1][m - 1], grid[i][m - 1]];
    tri(c, d, low(d));
    tri(c, low(d), low(c));
  }
  for (let j = 0; j + 1 < m; j += 1) {
    for (const [i, out] of [[0, -1], [n - 1, 1]]) {
      const [p, q] = [grid[i][j], grid[i][j + 1]];
      if (out < 0) {
        tri(p, low(q), q);
        tri(p, low(p), low(q));
      } else {
        tri(p, q, low(q));
        tri(p, low(q), low(p));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.computeVertexNormals();
  return g;
}

// A band following the windscreen arch, `deep` along z, from its outer edge (half-width `hw` at
// the rail, `crown` at the top) `inset` inward, its four edges rolled over.
function archBand(hw, crown, inset, deep) {
  const n = 40;
  const cut = 0.012;
  // Round the band's section: how far in from the outer edge, and how far along z.
  const section = [];
  for (const [i, [a, z]] of [[inset - cut, cut], [inset - cut, deep - cut], [cut, deep - cut], [cut, cut]].entries()) {
    for (let j = 0; j <= 2; j += 1) {
      const turn = ((i - 1 + j / 2) * Math.PI) / 2;
      section.push([a + cut * Math.cos(turn), z + cut * Math.sin(turn)]);
    }
  }
  const at = (k, [grow, z]) => [(hw - grow) * Math.cos((k * Math.PI) / n), RAIL + (crown - grow - RAIL) * Math.sin((k * Math.PI) / n), z];
  const points = [];
  for (let k = 0; k < n; k += 1) {
    section.forEach((p, j) => {
      const q = section[(j + 1) % section.length];
      const [a, b, c, e] = [at(k, p), at(k, q), at(k + 1, q), at(k + 1, p)];
      points.push(...a, ...b, ...c, ...a, ...c, ...e);
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return finished(smoothed(g, 1));
}

// A tube along points, as a flexible hose or a yoke's horns.
const tube = (points, r, steps = 24, sides = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides, false);

// The matrix of a thing at x, y, z turned by rx, ry, rz (as a mesh's rotation is).
const ONE = new THREE.Vector3(1, 1, 1);
function at(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), ONE);
}

// Geometry gathered to be merged, its edges eased on the way in: one mesh for each finish. A material that is a tag (a colour and
// the finish `into`) is merged into that finish with the colour in its vertices. `to(matrix)` puts
// what is added next into a frame (the panel's), `to(null)` back into the room.
function pack() {
  const lots = new Map();
  const turn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const spot = new THREE.Vector3();
  let base = null;
  const keep = (g, material) => {
    if (base) g.applyMatrix4(base);
    if (!g.attributes.normal) g.computeVertexNormals();
    const n = g.attributes.position.count;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    let target = material;
    if (material.into) {
      target = material.into;
      const color = new Float32Array(n * 3);
      for (let i = 0; i < n; i += 1) color.set([material.color.r, material.color.g, material.color.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(color, 3));
    }
    if (!lots.has(target)) lots.set(target, []);
    lots.get(target).push(g);
    return g;
  };
  // A part ready to merge: loose triangles, a box with its edges eased, and what was cut from an
  // outline or drawn point by point smooth across its shallow turns. A sheet under 4 mm keeps its
  // cut edge, and so does what glows by itself, which no lamp lights.
  const prep = (geometry, material) => {
    const { type, parameters } = geometry;
    if (type !== 'Finished' && !(material.into ?? material).isMeshBasicMaterial) {
      if (type === 'BoxGeometry') {
        const { width, height, depth } = parameters;
        if (Math.min(width, height, depth) >= 0.004) return easedBox(width, height, depth, easing(width, height, depth));
      } else if (type === 'ExtrudeGeometry' || type === 'BufferGeometry') return smoothed(geometry, 0.6);
    }
    return geometry.index ? geometry.toNonIndexed() : geometry;
  };
  function add(geometry, material, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    const g = prep(geometry, material);
    euler.set(rx, ry, rz, 'YXZ');
    g.applyMatrix4(new THREE.Matrix4().compose(spot.set(x, y, z), turn.setFromEuler(euler), ONE));
    return keep(g, material);
  }
  function put(geometry, material, placed) {
    const g = prep(geometry, material);
    g.applyMatrix4(placed);
    return keep(g, material);
  }
  function bar(a, b, w, h, material, grow = 0) {
    const placed = barMatrix(a, b, grow);
    const long = new THREE.Vector3().setFromMatrixColumn(placed, 2).length();
    // Built at its own length, so that its ends roll over as its sides do.
    put(new THREE.BoxGeometry(w, h, long), material, placed.scale(new THREE.Vector3(1, 1, 1 / long)));
  }
  function done(parent) {
    const made = [];
    for (const [material, list] of lots) {
      const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
      const merged = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ...(material.vertexColors ? [['color', 3]] : [])]) {
        const array = new Float32Array(count * size);
        let k = 0;
        for (const g of list) {
          array.set(g.attributes[name].array, k * size);
          k += g.attributes.position.count;
        }
        merged.setAttribute(name, new THREE.BufferAttribute(array, size));
      }
      list.forEach((g) => g.dispose());
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, material);
      parent.add(mesh);
      made.push(mesh);
    }
    lots.clear();
    return made;
  }
  return { add, put, bar, done, to: (matrix) => { base = matrix; } };
}

// Pictures gathered into one sheet and one mesh: each is { w, h } metres drawn at `ppm` pixels to
// the metre and laid by a matrix (facing +z before it). `unlit` pictures glow as screens do; the
// rest are lit by the room and take more of its soft light than what is round them, to be read.
function atlas(unlit) {
  const items = [];
  const GAP = 4;
  const WIDE = 2048;
  function add(w, h, draw, ppm, matrix) {
    items.push({ w, h, draw, matrix, pw: Math.round(w * ppm), ph: Math.round(h * ppm) });
  }
  function done(parent) {
    if (!items.length) return null;
    const sorted = [...items].sort((a, b) => b.ph - a.ph);
    let x = GAP;
    let y = GAP;
    let row = 0;
    for (const item of sorted) {
      if (x + item.pw + GAP > WIDE) {
        x = GAP;
        y += row + GAP;
        row = 0;
      }
      item.x = x;
      item.y = y;
      x += item.pw + GAP;
      row = Math.max(row, item.ph);
    }
    const high = y + row + GAP;
    const texture = canvasTex(WIDE, high, (pen) => {
      for (const item of sorted) {
        pen.save();
        pen.translate(item.x, item.y);
        pen.beginPath();
        pen.rect(0, 0, item.pw, item.ph);
        pen.clip();
        item.draw(pen, item.pw, item.ph);
        pen.restore();
      }
    });
    const position = [];
    const uv = [];
    const index = [];
    const normal = [];
    items.forEach((item, k) => {
      const quad = new THREE.PlaneGeometry(item.w, item.h);
      quad.applyMatrix4(item.matrix);
      position.push(...quad.attributes.position.array);
      normal.push(...quad.attributes.normal.array);
      const [u0, u1, v0, v1] = [item.x / WIDE, (item.x + item.pw) / WIDE, 1 - (item.y + item.ph) / high, 1 - item.y / high];
      const q = quad.attributes.uv.array;
      for (let i = 0; i < 4; i += 1) uv.push(u0 + q[i * 2] * (u1 - u0), v0 + q[i * 2 + 1] * (v1 - v0));
      index.push(...quad.index.array.map((i) => i + 4 * k));
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const material = unlit
      ? new THREE.MeshBasicMaterial({ map: texture, toneMapped: false, fog: false })
      : wear(new THREE.MeshStandardMaterial({ map: texture, roughness: 0.6, metalness: 0.05 }), { ...ENAMEL, fill: 3.4 });
    const mesh = new THREE.Mesh(g, material);
    parent.add(mesh);
    return mesh;
  }
  return { add, done };
}

// A group named `name` at x, y, z, its frame facing aft and tilted up by `tilt` (as plate's).
function mount(parent, name, x, y, z, tilt = 0) {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  g.rotation.set(tilt, Math.PI, 0);
  parent.add(g);
  return g;
}

// A toggle switch on a face: its nut and its bat, flicked up or down.
function toggle(kit, m, u, v, up = true) {
  kit.add(cyl(0.0055, 0.0055, 0.004, 6), m.chrome, u, v, 0.002, 0, Math.PI / 2);
  const lean = up ? 0.35 : -0.35;
  kit.add(cyl(0.0022, 0.0032, 0.017, 6), m.chrome, u, v + 0.0085 * Math.sin(lean), 0.004 + 0.0085 * Math.cos(lean), 0, Math.PI / 2 - lean);
}
// A switch under a red guard, the guard shut over it or flipped up.
function guarded(kit, m, u, v, shut) {
  toggle(kit, m, u, v, !shut);
  if (shut) kit.add(new THREE.BoxGeometry(0.015, 0.016, 0.024), m.red, u, v, 0.012);
  else kit.add(new THREE.BoxGeometry(0.015, 0.024, 0.004), m.red, u, v + 0.012, 0.014, 0, 1.2);
}
// A round knob standing out of a face that is `base` out from the panel.
function knob(kit, m, u, v, r, base = 0, deep = 0.012) {
  kit.add(cyl(r, r * 1.08, deep, 10), m.knob, u, v, base + deep / 2, 0, Math.PI / 2);
  kit.add(new THREE.BoxGeometry(0.0018, r * 0.9, 0.002), m.white, u, v + r * 0.45, base + deep + 0.001);
}
// A picture drawn once, as an unlit material.
function picture(w, h, draw, ppm) {
  return new THREE.MeshBasicMaterial({ map: canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw), toneMapped: false, fog: false });
}

///////////////
// The parts
///////////////

// The tub: the floor, the riveted walls with their frames and longerons up to the rail, the
// footwell's front, the padded coaming along both rails, the seal channels and the two latch hooks
// on the +x rail. All of it goes into the cockpit's one static batch.
function tub(S, m) {
  const za = BULKHEAD.z;
  const zf = COCKPIT.fore;
  const long = zf - za;
  const zm = (za + zf) / 2;
  const w = COCKPIT.wall;
  // The floor, with the walkway sunk into it: the aisle between the seats, and the strip across
  // under both cushions, a step (COCKPIT.floor - PAD) down from the tub's floor, so the owner's
  // feet are on drawn floor at the height the plan walks them. Its walls are structure.
  const TRENCH = [[za, 1.80, 0.30], [1.80, 2.15, 0.20], [2.15, 2.36, 0.53]];
  for (const [a, b, half] of TRENCH) {
    S.add(tiledBox(w - half, 0.03, b - a, 0.4), m.floor, (w + half) / 2, COCKPIT.floor - 0.015, (a + b) / 2);
    S.add(tiledBox(w - half, 0.03, b - a, 0.4), m.floor, -(w + half) / 2, COCKPIT.floor - 0.015, (a + b) / 2);
    S.add(tiledBox(2 * half, 0.03, b - a, 0.4), m.floor, 0, PAD - 0.015, (a + b) / 2);
    for (const side of [-1, 1]) S.add(tiledBox(0.02, COCKPIT.floor - PAD, b - a, 0.5), m.structure, side * (half + 0.01), (COCKPIT.floor + PAD) / 2, (a + b) / 2);
  }
  S.add(tiledBox(2 * w, 0.03, zf - 2.36, 0.4), m.floor, 0, COCKPIT.floor - 0.015, (2.36 + zf) / 2);
  for (const [z, half, wide] of [[1.80, 0.30, 0.20], [2.15, 0.20, 0.53]]) {
    for (const side of [-1, 1]) S.add(tiledBox(Math.abs(wide - half), COCKPIT.floor - PAD, 0.02, 0.5), m.structure, side * (half + wide) / 2, (COCKPIT.floor + PAD) / 2, z);
  }
  S.add(tiledBox(2 * 0.53, COCKPIT.floor - PAD, 0.02, 0.5), m.structure, 0, (COCKPIT.floor + PAD) / 2, 2.36);
  // The sill plate: the non-slip step over the side console where the owner steps in off the
  // wing, level with the rail (the plan's sill), on a skirt down to the console, open on the seat side.
  S.add(new THREE.BoxGeometry(0.32, 0.03, 0.30), m.floor, 0.72, RAIL - 0.015, 2.20);
  S.add(new THREE.BoxGeometry(0.02, 0.03, 0.30), m.yellow, 0.575, RAIL - 0.001, 2.20);
  S.add(new THREE.BoxGeometry(0.03, RAIL - 0.03 - CONSOLE.top, 0.30), m.structure, 0.865, (RAIL - 0.03 + CONSOLE.top) / 2, 2.20);
  const high = RAIL - 0.03 - COCKPIT.floor;
  for (const side of [-1, 1]) {
    S.add(tiledBox(0.03, high, long, 0.5), m.structure, side * (w + 0.015), COCKPIT.floor + high / 2, zm);
    for (let z = za + 0.18; z < zf - 0.05; z += 0.36) S.add(new THREE.BoxGeometry(0.03, high, 0.028), m.structure, side * (w - 0.015), COCKPIT.floor + high / 2, z);
    for (const y of [CONSOLE.top + 0.07, COCKPIT.floor + 0.14]) S.add(new THREE.BoxGeometry(0.026, 0.034, long), m.frame, side * (w - 0.017), y, zm);
    // The coaming: a padded black edge along the rail and the seal channel the canopy shuts on.
    const z0 = BUBBLE[0][0];
    const z1 = WINDSCREEN.arch[0];
    S.add(cyl(0.03, 0.03, z1 - z0, 10).rotateX(Math.PI / 2), m.pad, side * (w - 0.01), RAIL - 0.018, (z0 + z1) / 2);
    S.add(new THREE.BoxGeometry(0.026, 0.012, z1 - z0), m.rubber, side * (w + 0.024), RAIL + 0.003, (z0 + z1) / 2);
    // The grab handle along the coaming's inner edge (frame 33): a bar on two stand-offs.
    for (const z of [z0 + 0.12, z1 - 0.12]) S.add(new THREE.BoxGeometry(0.03, 0.03, 0.02), m.metal, side * (w - 0.03), RAIL - 0.09, z);
    S.add(cyl(0.011, 0.011, z1 - z0 - 0.24, 8).rotateX(Math.PI / 2), m.grip, side * (w - 0.045), RAIL - 0.09, (z0 + z1) / 2);
  }
  // The footwell's front and the floor's frames across.
  S.add(tiledBox(2 * w, P.low - COCKPIT.floor, 0.03, 0.5), m.structure, 0, (P.low + COCKPIT.floor) / 2, zf + 0.015);
  for (const z of [1.6, 2.6, 3.4]) S.add(new THREE.BoxGeometry(2 * w, 0.012, 0.04), m.frame, 0, COCKPIT.floor + 0.006, z);
  // The latch hooks on the +x rail, fore and aft of the doorway, that the canopy's latches catch.
  for (const z of [1.52, 3.32]) {
    S.add(new THREE.BoxGeometry(0.04, 0.02, 0.06), m.metal, w + 0.01, RAIL + 0.01, z);
    S.add(new THREE.BoxGeometry(0.012, 0.05, 0.014), m.chrome, w + 0.022, RAIL + 0.045, z);
    S.add(new THREE.BoxGeometry(0.012, 0.012, 0.034), m.chrome, w + 0.022, RAIL + 0.064, z - 0.012);
  }
}

// The panel under its glare shield: the moulded face with its picture, the three displays on their
// bezels, the standby dials' rims, the guarded switch rows, the captions, the lights row and its
// switches, the start buttons, the keypad; the shield and its padded lip; the two yokes below the
// screens on their columns. The static parts go into S and the atlases; the face, the map, the
// lamps that change and the weather fan are meshes of their own.
function panel(zone, m, c) {
  const { S, glass } = c;
  const dash = new THREE.Group();
  dash.name = 'kestrel-panel';
  new THREE.Matrix4().copy(DASH).decompose(dash.position, dash.quaternion, dash.scale);
  zone.add(dash);

  // The face: the panel's outline (its top falling away to the sides), 0.12 deep, its picture on
  // the front.
  const outline = new THREE.Shape();
  outline.moveTo(-P.half, -TALL / 2);
  outline.lineTo(P.half, -TALL / 2);
  for (let i = 0; i <= 24; i += 1) {
    const u = P.half - (i / 24) * 2 * P.half;
    outline.lineTo(u, topOf(u));
  }
  outline.closePath();
  const body = extruded(outline, 0.12, 0.004);
  body.translate(0, 0, -0.12);
  const uv = body.attributes.uv;
  const pos = body.attributes.position;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, (pos.getX(i) + P.half) / (2 * P.half), (pos.getY(i) + TALL / 2) / TALL);
  const face = canvasTex(Math.round(2 * P.half * 800), Math.round(TALL * 800), drawDash);
  const shining = canvasTex(Math.round(2 * P.half * 800), Math.round(TALL * 800), drawGlow);
  const faceMat = wear(new THREE.MeshStandardMaterial({ map: face, emissiveMap: shining, emissive: '#FFFFFF', emissiveIntensity: 0.32, roughness: 0.62, metalness: 0.1 }), { ...ENAMEL, fill: 2.4 });
  dash.add(new THREE.Mesh(smoothed(body, 0.6), [faceMat, c.panelSide]));

  // The displays: a bezel box each, the picture on its front. The map is the control; the two
  // flight displays are pictures in the glass atlas.
  S.to(DASH);
  for (const [name, spec, u, draw] of [['pfd-left', PFD, -PFD.u, drawPFD('PFD 1')], ['map', MFD, 0, drawMFD], ['pfd-right', PFD, PFD.u, drawPFD('PFD 2')]]) {
    S.add(new THREE.BoxGeometry(spec.w + 0.006, spec.h + 0.006, 0.014), m.bezel, u, spec.v, 0.007);
    if (name === 'map') {
      const screen = sign(dash, spec.w, spec.h, draw, { x: u, y: spec.v, z: 0.0145, ppm: 1100, fog: false });
      screen.name = 'kestrel-map';
    } else {
      glass.add(spec.w, spec.h, draw, 1100, DASH.clone().multiply(at(u, spec.v, 0.0145)));
    }
    for (const side of [-1, 1]) knob(S, m, u + side * (spec.w / 2 - spec.rim[0] / 2), spec.v - spec.h / 2 + 0.014, 0.009, 0.0145);
  }
  // The weather sweep over the map: a thin fan swinging to and fro ahead of the ship's mark.
  const [ou, ov] = ownOnMap();
  const wx = new THREE.Group();
  wx.position.set(ou, MFD.v + ov, 0.0152);
  dash.add(wx);
  wx.add(new THREE.Mesh(new THREE.CircleGeometry(0.07, 6, Math.PI / 2 - 0.035, 0.07), basic('#7CCBFF', { opacity: 0.4, additive: true, fog: false })));

  // Over the screens: the standby dials' rims, the guarded switch rows, the caution lamps.
  for (const side of [-1, 1]) S.add(new THREE.CylinderGeometry(DIALS.r + 0.004, DIALS.r + 0.004, 0.012, 32, 1, true), m.bezel, side * DIALS.u, DIALS.v, 0.006, 0, Math.PI / 2);
  const { over, lights } = ROWS;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i += 1) guarded(S, m, switchU(side, i), over.v, i % 3 !== 1);
  }
  const lamps = [];
  const lamp = (w, h, us, v, on, off, when) => {
    const dim = picture(w, h, off, 1400);
    const g = new THREE.BufferGeometry();
    const corners = [];
    const index = [];
    us.forEach((u, k) => {
      corners.push(u - w / 2, v - h / 2, 0.0025, u + w / 2, v - h / 2, 0.0025, u + w / 2, v + h / 2, 0.0025, u - w / 2, v + h / 2, 0.0025);
      index.push(4 * k, 4 * k + 1, 4 * k + 2, 4 * k, 4 * k + 2, 4 * k + 3);
    });
    g.setAttribute('position', new THREE.Float32BufferAttribute(corners, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(us.flatMap(() => [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(us.flatMap(() => [0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex(index);
    const mesh = new THREE.Mesh(g, dim);
    dash.add(mesh);
    lamps.push({ mesh, on: picture(w, h, on, 1400), off: dim, when });
  };
  const open = () => opened() > 0.01;
  const down = () => ladderOut() > 0.01;
  const caution = () => open() || down();
  lamp(0.034, 0.018, [-0.215, 0.215], 0.148, drawLamp('CAUTION', '#FFB627', true), drawLamp('CAUTION', '#FFB627', false), caution);
  // The captions that change: CANOPY and LADDER amber while open or down, LINK blinking.
  const capAt = (word) => capU(CAPTIONS.indexOf(word));
  lamp(CAPTION.w, CAPTION.h, [capAt('CANOPY')], CAPTION.v, drawLamp('CANOPY', '#FFB627', true), drawLamp('CANOPY', '#FFB627', false), open);
  lamp(CAPTION.w, CAPTION.h, [capAt('LADDER')], CAPTION.v, drawLamp('LADDER', '#FFB627', true), drawLamp('LADDER', '#FFB627', false), down);
  lamp(CAPTION.w, CAPTION.h, [capAt('LINK')], CAPTION.v, drawLink(true), drawLink(false), (t) => t % 1.8 < 0.9);

  // Under the captions: the lights row, the start buttons, the keypad on its shelf.
  lights.words.forEach((word, i) => toggle(S, m, lights.u[0] + (i * (lights.u[1] - lights.u[0])) / (lights.words.length - 1), lights.v, i % 2 === 0));
  for (const u of [0.045, 0.095]) {
    S.add(cyl(0.011, 0.011, 0.006, 10), m.bezel, u, -0.188, 0.003, 0, Math.PI / 2);
    S.add(cyl(0.008, 0.008, 0.01, 10), m.white, u, -0.188, 0.008, 0, Math.PI / 2);
  }
  const shelf = DASH.clone().multiply(at(KEYPAD.u, KEYPAD.v, 0, KEYPAD.tilt));
  S.to(null);
  S.put(new THREE.BoxGeometry(KEYPAD.w + 0.012, 0.012, KEYPAD.d), m.bezel, shelf.clone().multiply(at(0, -0.006, KEYPAD.d / 2)));
  glass.add(KEYPAD.w, KEYPAD.d - 0.008, drawKeypad, 1100, shelf.clone().multiply(at(0, 0.0005, KEYPAD.d / 2, -Math.PI / 2)));

  // The glare shield: its top over the panel, black, its lip padded, and the flood strip under the
  // lip that lights the panel.
  const steps = 32;
  const grid = [];
  for (let i = 0; i <= steps; i += 1) {
    const x = -SHIELD.half + (i / steps) * 2 * SHIELD.half;
    const row = [];
    for (let j = 0; j <= 3; j += 1) {
      const z = shieldAft(x) + ((shieldFore(x) - shieldAft(x)) * j) / 3;
      row.push([x, shieldY(x), z]);
    }
    grid.push(row);
  }
  S.add(slab(grid, SHIELD.thick), m.glare);
  const lip = [];
  const flood = [];
  for (let i = 0; i <= 12; i += 1) {
    const x = -SHIELD.half + (i / 12) * 2 * SHIELD.half;
    lip.push([x, shieldY(x) - 0.016, shieldAft(x) + 0.006]);
    if (Math.abs(x) < SHIELD.half - 0.05) flood.push([x, shieldY(x) - 0.04, shieldAft(x) + 0.012]);
  }
  S.add(tube(lip, 0.019, 48, 12), m.pad);
  S.add(tube(flood, 0.004, 30, 4), m.flood);
  // The panel's sides closed up to the shield.
  const corner = onDash(P.half, topOf(P.half));
  for (const side of [-1, 1]) S.add(new THREE.BoxGeometry(0.012, shieldY(P.half) - corner.y + 0.1, 0.16), m.panel, side * (P.half + 0.005), (corner.y - 0.1 + shieldY(P.half)) / 2, corner.z + 0.03);

  // The yokes: a column out from under the panel before each seat, the horns on it, tops below
  // the screens.
  const yokes = [];
  for (const x of [SEATS.x, -SEATS.x]) {
    const hub = [x, 2.655, 3.19];
    S.add(cyl(0.017, 0.017, 0.33, 10).rotateX(Math.PI / 2 + 0.17), m.metal, x, 2.63, 3.35);
    S.add(cyl(0.02, 0.03, 0.07, 10).rotateX(Math.PI / 2 + 0.17), m.rubber, x, 2.605, 3.48);
    const yoke = new THREE.Group();
    yoke.name = x > 0 ? 'kestrel-yoke-left' : 'kestrel-yoke-right';
    yoke.position.set(...hub);
    yoke.userData.z = hub[2];
    zone.add(yoke);
    const y = pack();
    y.add(tube([[-0.15, 0.1, 0.012], [-0.145, 0.035, 0], [-0.11, -0.004, 0], [0, -0.012, 0], [0.11, -0.004, 0], [0.145, 0.035, 0], [0.15, 0.1, 0.012]], 0.015, 40, 12), m.grip);
    for (const side of [-1, 1]) y.add(new THREE.SphereGeometry(0.015, 12, 8), m.grip, side * 0.15, 0.1, 0.012);
    y.add(soft(0.13, 0.06, 0.05, 0.014), m.bezel, 0, 0.005, 0.012);
    y.add(new THREE.BoxGeometry(0.08, 0.034, 0.004), m.metal, 0, 0.008, -0.0145);
    y.add(new THREE.BoxGeometry(0.03, 0.008, 0.002), m.white, 0, 0.008, -0.0168);
    y.add(cyl(0.006, 0.006, 0.01, 8), m.red, 0.15, 0.118, 0.012);
    y.add(new THREE.BoxGeometry(0.012, 0.01, 0.012), m.white, -0.15, 0.116, 0.012);
    y.done(yoke);
    yokes.push(yoke);
  }
  return { dash, wx, lamps, yokes };
}

// A seat (frames 26, 29): the bucket's side plates and back rails, the green survival-kit box under
// the khaki cushion with its side bolsters and front roll, the parachute pack and the back pad with
// its bolsters, the black headbox with its head pad, wings and DANGER placard, the striped firing
// handles (between the knees, and over the headbox), the harness over it with its buckle, the floor
// rails and an oxygen hose to the console. Its whole is the group `name`, standing at the back
// pad's middle.
function seat(zone, m, S, x0, name) {
  const o = [x0, 2.98, 1.97];
  const g = new THREE.Group();
  g.name = name;
  g.position.set(...o);
  zone.add(g);
  const kit = pack();
  const add = (geometry, material, x, y, z, ry = 0, rx = 0, rz = 0) => kit.add(geometry, material, x - o[0], y - o[1], z - o[2], ry, rx, rz);
  const bar = (a, b, w, h, material) => kit.bar([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]], w, h, material);
  const out = Math.sign(x0);
  const front = SEATS.z[1];
  const mid = (SEATS.z[0] + SEATS.z[1]) / 2;
  const pan = SEATS.pan;
  const depth = front - SEATS.z[0];
  // A rolled bolster: a capsule of radius r along an axis, the quilting running round it.
  const roll = (material, r, length, x, y, z, axis) => {
    const body = new THREE.CylinderGeometry(r, r, length, 20, 1, true);
    const uv = body.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, (uv.getY(i) * length) / 0.16);
    const cap = new THREE.SphereGeometry(r, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const turn = (g) => (axis === 'z' ? g.rotateX(Math.PI / 2) : axis === 'x' ? g.rotateZ(Math.PI / 2) : g);
    add(turn(body), material, x, y, z);
    add(turn(cap.clone().translate(0, length / 2, 0)), material, x, y, z);
    add(turn(cap.clone().rotateX(Math.PI).translate(0, -length / 2, 0)), material, x, y, z);
  };

  // The bucket and the back rails.
  for (const side of [-1, 1]) {
    add(sidePlate(0.02, 0.4, front - SEATS.back + 0.06, 0.05), m.seat, x0 + side * 0.235, 2.47, (front + SEATS.back) / 2);
    add(new THREE.BoxGeometry(0.035, SEATS.head - 2.5, 0.06), m.seat, x0 + side * 0.215, (SEATS.head + 2.5) / 2 - 0.02, SEATS.back - 0.03);
    add(new THREE.BoxGeometry(0.03, 0.03, 0.03), m.chrome, x0 + side * 0.215, 3.2, SEATS.back + 0.005);
  }
  for (const y of [2.62, 3.3]) add(new THREE.BoxGeometry(0.43, 0.03, 0.03), m.seat, x0, y, SEATS.back - 0.05);
  add(new THREE.BoxGeometry(0.46, 0.04, 0.02), m.seat, x0, 2.43, front + 0.01);
  // The survival kit, the cushion on it with a bolster down each side and a roll across its front,
  // the kit's release handle.
  add(soft(0.44, 0.13, depth, 0.02), m.kit, x0, pan - 0.105, mid);
  add(pad(0.36, depth - 0.02, 0.07, 0.05, 0.03), m.khaki, x0, pan + 0.012, mid, 0, -Math.PI / 2);
  for (const side of [-1, 1]) roll(m.khaki, 0.034, depth - 0.05, x0 + side * 0.195, pan + 0.04, mid, 'z');
  roll(m.khaki, 0.03, 0.36, x0, pan + 0.03, front - 0.03, 'x');
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(0.006, 0.01, depth - 0.08), m.green, x0 + side * 0.166, pan + 0.07, mid);   // the piping
  add(new THREE.BoxGeometry(0.012, 0.03, 0.07), m.chrome, x0 - out * 0.226, pan - 0.1, mid + 0.08);
  // The parachute pack and the back pad with a bolster up each side; the headbox, its pad, wings
  // and the green pad on it.
  add(soft(0.4, 0.6, 0.07, 0.022), m.kit, x0, 2.98, SEATS.back + 0.005);
  add(pad(0.32, 0.54, 0.07, 0.05, 0.03), m.khaki, x0, 2.99, SEATS.back + 0.075);
  for (const side of [-1, 1]) roll(m.khaki, 0.03, 0.5, x0 + side * 0.17, 2.99, SEATS.back + 0.085, 'y');
  add(soft(0.34, SEATS.head - 3.3, 0.2, 0.024), m.seat, x0, (SEATS.head + 3.3) / 2, SEATS.back);
  S.add(tiledBox(0.42, SEATS.head - 2.5, 0.012, 0.5), m.structure, x0, (SEATS.head + 2.5) / 2, SEATS.back - 0.106);
  for (const y of [2.75, 3.05, 3.45]) add(new THREE.BoxGeometry(0.44, 0.022, 0.014), m.metal, x0, y, SEATS.back - 0.115);
  add(soft(0.3, 0.02, 0.17, 0.008), m.seat, x0, SEATS.head + 0.01, SEATS.back - 0.01);
  add(pad(0.22, 0.13, 0.05, 0.045, 0.024), m.green, x0, 3.4, SEATS.back + 0.12);
  for (const side of [-1, 1]) add(soft(0.03, 0.2, 0.12, 0.0135), m.pad, x0 + side * 0.17, 3.42, SEATS.back + 0.07);
  // The firing handles: a striped loop between the knees, another over the headbox.
  add(new THREE.TorusGeometry(0.05, 0.009, 10, 28, Math.PI), m.stripes, x0, 2.53, front + 0.025, 0, 0.9);
  add(new THREE.BoxGeometry(0.11, 0.02, 0.03), m.seat, x0, 2.525, front + 0.02);
  add(new THREE.TorusGeometry(0.055, 0.009, 10, 28, Math.PI), m.stripes, x0, SEATS.head + 0.02, SEATS.back + 0.06, 0, 0.5);
  // The harness: shoulder straps down the back pad and over the cushion to the buckle, the lap
  // belts and the crotch strap to it, the loose ends hanging over the sides.
  const bz = mid - 0.02;
  for (const side of [-1, 1]) {
    bar([x0 + side * 0.09, SEATS.head - 0.28, SEATS.back + 0.115], [x0 + side * 0.11, pan + 0.13, SEATS.back + 0.115], 0.05, 0.006, m.strap);
    bar([x0 + side * 0.11, pan + 0.13, SEATS.back + 0.115], [x0 + side * 0.05, pan + 0.1, bz - 0.02], 0.05, 0.006, m.strap);
    bar([x0 + side * 0.2, pan + 0.1, mid - 0.04], [x0 + side * 0.04, pan + 0.1, bz], 0.05, 0.006, m.strap);
    bar([x0 + side * 0.2, pan + 0.1, mid - 0.04], [x0 + side * 0.255, pan + 0.075, mid], 0.05, 0.006, m.strap);
    bar([x0 + side * 0.255, pan + 0.075, mid], [x0 + side * 0.262, pan - 0.22, mid + 0.03], 0.05, 0.006, m.strap);
    bar([x0 + side * 0.24, pan + 0.075, mid - 0.13], [x0 + side * 0.26, pan - 0.2, mid - 0.1], 0.055, 0.006, m.strap);
    add(new THREE.BoxGeometry(0.05, 0.03, 0.012), m.chrome, x0 + side * 0.1, 3.05, SEATS.back + 0.122);
    add(new THREE.BoxGeometry(0.016, 0.06, 0.04), m.chrome, x0 + side * 0.268, pan - 0.1, mid + 0.02);
  }
  // The quick-release buckle where the straps meet: a round box with its cover and turn knob.
  add(cyl(0.035, 0.035, 0.014, 16), m.chrome, x0, pan + 0.108, bz);
  add(cyl(0.022, 0.022, 0.008, 12), m.red, x0, pan + 0.118, bz);
  add(new THREE.BoxGeometry(0.008, 0.01, 0.05), m.black, x0, pan + 0.124, bz);
  // The floor rails, and an oxygen hose from the seat to the console on its side.
  for (const side of [-1, 1]) add(new THREE.BoxGeometry(0.03, 0.02, 0.8), m.metal, x0 + side * 0.14, COCKPIT.floor + 0.01, 2.15);
  kit.add(tube([[out * 0.24, -0.5, 0.42], [out * 0.255, -0.6, 0.48], [out * 0.265, -0.45, 0.4], [out * 0.275, -0.29, 0.21]], 0.011, 28, 10), m.rubber);
  kit.done(g);
  // The DANGER placard on the headbox's front, facing forward.
  const danger = sign(g, 0.09, 0.045, drawDanger, { x: out * 0.085, y: SEATS.head - 0.06 - o[1], z: SEATS.back + 0.101 - o[2], ppm: 1200 });
  danger.material = wear(new THREE.MeshStandardMaterial({ map: danger.material.map, roughness: 0.6 }), ENAMEL);
  return g;
}

// The pedestal between the seats: its body, the radio (aft), the nav strip, the throttle quadrant
// with its two levers, the flap lever beside them, the trim wheel and the park brake on its +x side,
// the gear lever and the scanner's scope (fore).
function pedestal(zone, m, c) {
  const { S, ink, glass } = c;
  const shape = new THREE.Shape();
  const [[z0, y0], [z1, y1], [z2, y2]] = PEDESTAL.top;
  shape.moveTo(z0, COCKPIT.floor);
  shape.lineTo(z0, y0);
  shape.lineTo(z1, y1);
  shape.lineTo(z2, y2);
  shape.lineTo(z2, COCKPIT.floor);
  shape.closePath();
  const body = extruded(shape, 2 * PEDESTAL.half, 0.008);
  body.rotateY(-Math.PI / 2);
  body.translate(PEDESTAL.half, 0, 0);
  S.add(body, m.panel);
  S.add(new THREE.BoxGeometry(2 * PEDESTAL.half + 0.01, 0.03, z2 - z0), m.frame, 0, COCKPIT.floor + 0.015, (z0 + z2) / 2);
  const slope = Math.atan2(y1 - y0, z1 - z0);
  const onSlope = (z) => y0 + (z - z0) * Math.tan(slope);

  // The radio and the nav strip on the slope, read from the seats.
  const rz = (RADIO.z[0] + RADIO.z[1]) / 2;
  const rlong = (RADIO.z[1] - RADIO.z[0]) / Math.cos(slope);
  const radio = mount(zone, 'kestrel-radio', 0, onSlope(rz - 0.035) + 0.004, rz - 0.035, Math.PI / 2 - slope);
  const radioFace = sign(radio, 0.22, rlong * 0.72, drawRadio, { ppm: 1000, fog: false });
  radioFace.position.z = 0.002;
  const rk = pack();
  for (const [u, v] of [[0.095, 0.07], [0.095, -0.005], [0.095, -0.075]]) {
    rk.add(cyl(0.011, 0.012, 0.014, 10), m.knob, u, v, 0.009, 0, Math.PI / 2);
    rk.add(cyl(0.007, 0.007, 0.01, 8), m.knob, u, v, 0.019, 0, Math.PI / 2);
  }
  rk.add(new THREE.BoxGeometry(0.236, rlong * 0.72 + 0.012, 0.008), m.bezel, 0, 0, -0.003);
  rk.done(radio);
  const nz = RADIO.z[1] - 0.03;
  const nav = mount(zone, 'kestrel-home', 0, onSlope(nz) + 0.004, nz, Math.PI / 2 - slope);
  sign(nav, 0.22, 0.05, drawNav, { z: 0.002, ppm: 1000, fog: false });
  const nk = pack();
  nk.add(new THREE.BoxGeometry(0.236, 0.058, 0.008), m.bezel, 0, 0, -0.003);
  nk.add(new THREE.BoxGeometry(0.034, 0.03, 0.012), m.amber, -0.016, 0, 0.008);
  nk.add(new THREE.BoxGeometry(0.04, 0.008, 0.026), m.red, -0.016, 0.019, 0.016, 0, 0.5);
  nk.done(nav);

  // The throttle quadrant: its housing and top plate, the two levers on their pivot.
  const q = QUADRANT;
  S.add(new THREE.BoxGeometry(2 * q.half, q.high, q.long), m.bezel, 0, y1 + q.high / 2, q.z);
  ink.add(2 * q.half - 0.01, q.long - 0.01, drawQuadrant, 800, at(0, y1 + q.high + 0.001, q.z, Math.PI / 2, Math.PI));
  const lever = new THREE.Group();
  lever.name = 'kestrel-throttle';
  lever.position.set(0, y1 + q.high - 0.07, q.z);
  lever.rotation.x = THROTTLE.rest;
  zone.add(lever);
  const lk = pack();
  for (const x of [-0.032, 0.032]) {
    lk.add(new THREE.BoxGeometry(0.012, 0.17, 0.02), m.metal, x, 0.085, 0);
    lk.add(cyl(0.021, 0.021, 0.05, 12).rotateZ(Math.PI / 2), m.grip, x, 0.175, 0);
    lk.add(new THREE.BoxGeometry(0.014, 0.008, 0.012), m.white, x + (x > 0 ? 0.026 : -0.026), 0.178, 0);
  }
  lk.done(lever);
  // The flap lever with its flap-shaped knob, on the -x side of the quadrant.
  ink.add(0.04, 0.22, drawFlaps, 900, at(-(q.half + 0.025), y1 + 0.002, q.z, Math.PI / 2, Math.PI));
  S.add(new THREE.BoxGeometry(0.008, 0.1, 0.01), m.metal, -(q.half + 0.025), y1 + 0.05, q.z - 0.06, 0, -0.2);
  S.add(new THREE.BoxGeometry(0.036, 0.012, 0.03), m.white, -(q.half + 0.025), y1 + 0.098, q.z - 0.08);
  // The pitch trim wheel in the +x side, its scale beside it; the park brake handle ahead of it.
  const side = PEDESTAL.half;
  S.add(cyl(0.065, 0.065, 0.022, 24).rotateZ(Math.PI / 2), m.black, side + 0.006, 2.52, 3.0);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    S.add(new THREE.BoxGeometry(0.024, 0.006, 0.01), m.grip, side + 0.006, 2.52 + 0.066 * Math.sin(a), 3.0 + 0.066 * Math.cos(a), 0, Math.PI / 2 - a);
  }
  S.add(new THREE.BoxGeometry(0.006, 0.012, 0.02), m.white, side + 0.018, 2.585, 3.0);
  ink.add(0.07, 0.024, drawPlacard('TRIM  NOSE DN'), 1000, at(side + 0.001, 2.617, 3.0, 0, Math.PI / 2));
  S.add(cyl(0.006, 0.006, 0.05, 8).rotateZ(Math.PI / 2), m.chrome, side + 0.025, 2.44, 3.3);
  S.add(cyl(0.011, 0.011, 0.075, 10).rotateX(Math.PI / 2), m.red, side + 0.05, 2.44, 3.3);
  ink.add(0.09, 0.022, drawPlacard('PARK BRAKE'), 1000, at(side + 0.001, 2.475, 3.3, 0, Math.PI / 2));

  // The gear lever with its wheel knob and its three lamps, ahead of the quadrant on the +x side.
  const gz = 3.32;
  ink.add(0.07, 0.12, drawGear, 900, at(0.085, y2 + 0.002, gz, Math.PI / 2, Math.PI));
  const bulbs = pack();
  for (const [x, dz] of [[0.064, 0.035], [0.057, 0.02], [0.071, 0.02]]) bulbs.add(new THREE.BoxGeometry(0.01, 0.006, 0.01), m.lampGreen, x, y2 + 0.005, gz + dz);
  const gearLamps = bulbs.done(zone);
  const gear = new THREE.Group();
  gear.name = 'kestrel-gear-lever';
  gear.position.set(0.085, y2, gz);
  gear.rotation.x = GEAR.down;
  zone.add(gear);
  const gk = pack();
  gk.add(new THREE.BoxGeometry(0.008, 0.12, 0.008), m.chrome, 0, 0.06, 0);
  gk.add(cyl(0.022, 0.022, 0.014, 20).rotateZ(Math.PI / 2), m.white, 0, 0.12, 0);
  gk.done(gear);

  // The scanner's scope: a round screen in its housing and hood, the sweep turning on it.
  const s = SCOPE;
  const scope = mount(zone, 'kestrel-scanner', s.x, s.y, s.z, s.tilt);
  const sk = pack();
  sk.add(cyl(s.r + 0.008, s.r + 0.01, 0.07, 20), m.bezel, 0, 0, -0.035, 0, Math.PI / 2);
  sk.add(new THREE.CylinderGeometry(s.r + 0.012, s.r + 0.012, 0.02, 40, 1, true), m.black, 0, 0, 0.008, 0, Math.PI / 2);
  sk.add(new THREE.BoxGeometry(0.05, 0.12, 0.05), m.panel, 0, -0.05, -0.06);
  sk.done(scope);
  const screen = new THREE.Mesh(new THREE.CircleGeometry(s.r, 40), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, drawScope), toneMapped: false, fog: false }));
  screen.position.z = 0.001;
  scope.add(screen);
  const sweep = new THREE.Mesh(new THREE.CircleGeometry(s.r * 0.97, 8, 0, 0.7), basic(PAL.green, { opacity: 0.38, additive: true, fog: false }));
  sweep.position.z = 0.002;
  scope.add(sweep);

  // The pedals' tube and rubber mats are the footwell's, below.
  return { lever, gear, gearLamps, sweep };
}

// The rudder pedals in each footwell, on their arms from the torque tube across the footwell, with
// a heel plate under each pair.
function pedals(S, m) {
  S.add(cyl(0.02, 0.02, 2 * COCKPIT.wall - 0.02, 8).rotateZ(Math.PI / 2), m.metal, 0, 2.58, COCKPIT.fore - 0.06);
  for (const x0 of [SEATS.x, -SEATS.x]) {
    S.add(new THREE.BoxGeometry(0.3, 0.008, 0.14), m.rubber, x0, COCKPIT.floor + 0.004, 3.5);
    S.add(new THREE.BoxGeometry(0.26, 0.004, 0.1), m.metal, x0, COCKPIT.floor + 0.01, 3.5);
    for (const side of [-1, 1]) {
      const x = x0 + side * 0.1;
      S.add(new THREE.BoxGeometry(0.075, 0.19, 0.016), m.metal, x, 2.43, 3.7, 0, 0.45);
      S.add(new THREE.BoxGeometry(0.062, 0.16, 0.006), m.rubber, x, 2.435, 3.69, 0, 0.45);
      S.bar([x, 2.5, 3.73], [x, 2.58, COCKPIT.fore - 0.06], 0.02, 0.02, m.metal);
    }
  }
}

// The side consoles along both walls: their bodies and tops; on the pilot's side (+x) the oxygen
// regulator with its flow lever, the canopy lever and the ladder switch; on the other, the circuit
// breakers, the dimmer knobs and the map pocket.
function consoles(zone, m, c) {
  const { S, ink, glass } = c;
  const [z0, z1] = CONSOLE.z;
  const deep = COCKPIT.wall - CONSOLE.in;
  for (const out of [1, -1]) {
    const x = out * (CONSOLE.in + deep / 2);
    S.add(tiledBox(deep, CONSOLE.top - COCKPIT.floor, z1 - z0, 0.5), m.structure, x, (CONSOLE.top + COCKPIT.floor) / 2, (z0 + z1) / 2);
    S.add(new THREE.BoxGeometry(0.012, 0.02, z1 - z0), m.frame, out * (CONSOLE.in - 0.004), CONSOLE.top - 0.01, (z0 + z1) / 2);
    ink.add(deep - 0.008, z1 - z0 - 0.01, drawConsole(out > 0 ? PILOT_CONSOLE : CREW_CONSOLE), 700, at(x, CONSOLE.top + 0.001, (z0 + z1) / 2, Math.PI / 2, Math.PI));
  }
  // The oxygen regulator, raised off the pilot's console, and its flow lever.
  const ox = CONSOLE.in + deep / 2;
  S.add(new THREE.BoxGeometry(deep - 0.03, 0.045, 0.16), m.black, ox, CONSOLE.top + 0.0225, 2.14);
  ink.add(deep - 0.04, 0.12, drawPlacard('O2  FLOW'), 1000, at(ox, CONSOLE.top + 0.0455, 2.15, -Math.PI / 2, 0, Math.PI));
  S.add(new THREE.BoxGeometry(0.012, 0.03, 0.04), m.yellow, ox - 0.03, CONSOLE.top + 0.06, 2.08);
  S.add(cyl(0.012, 0.012, 0.02, 10), m.chrome, ox + 0.03, CONSOLE.top + 0.055, 2.08);

  // The canopy lever: forward and locked with the canopy down, back as it opens.
  const canopy = new THREE.Group();
  canopy.name = 'kestrel-canopy-lever';
  canopy.position.set(ox, CONSOLE.top + 0.005, 2.88);
  canopy.rotation.x = LEVER.shut;
  zone.add(canopy);
  const ck = pack();
  ck.add(new THREE.BoxGeometry(0.06, 0.02, 0.05), m.bezel, 0, 0, 0);
  ck.add(new THREE.BoxGeometry(0.016, 0.15, 0.022), m.red, 0, 0.075, 0);
  ck.add(soft(0.07, 0.026, 0.03, 0.009), m.yellow, 0, 0.155, 0);
  ck.add(new THREE.BoxGeometry(0.02, 0.028, 0.032), m.black, 0, 0.155, 0);
  ck.done(canopy);

  // The ladder switch under its guard: the bat flicks up to stow the ladder, down to lower it.
  const ladder = new THREE.Group();
  ladder.name = 'kestrel-ladder-switch';
  ladder.position.set(ox, CONSOLE.top + 0.002, 3.22);
  zone.add(ladder);
  const lk = pack();
  lk.add(new THREE.BoxGeometry(0.09, 0.012, 0.08), m.yellow, 0, 0.004, 0);
  lk.add(new THREE.BoxGeometry(0.07, 0.014, 0.06), m.black, 0, 0.006, 0);
  lk.add(cyl(0.012, 0.012, 0.01, 8), m.chrome, 0, 0.016, 0);
  lk.add(new THREE.BoxGeometry(0.04, 0.004, 0.05), m.red, 0, 0.05, -0.03, 0, 0.9);
  lk.done(ladder);
  const bat = new THREE.Group();
  bat.position.set(0, 0.018, 0);
  ladder.add(bat);
  const bk = pack();
  bk.add(cyl(0.004, 0.0055, 0.045, 8), m.chrome, 0, 0.0225, 0);
  bk.add(new THREE.SphereGeometry(0.008, 8, 6), m.chrome, 0, 0.047, 0);
  bk.done(bat);
  bat.rotation.x = -0.5;

  // The circuit breakers and the dimmer knobs on the other console; the map pocket on its side.
  const cx = -(CONSOLE.in + deep / 2);
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 6; j += 1) {
      S.add(cyl(0.0055, 0.0065, 0.014, 6), m.knob, cx - 0.045 + i * 0.03, CONSOLE.top + 0.007, 2.02 + j * 0.065);
    }
  }
  for (const [z, r] of [[2.62, 0.016], [2.74, 0.012], [2.98, 0.012], [3.08, 0.012], [3.27, 0.014]]) S.add(cyl(r, r * 1.08, 0.016, 10), m.knob, cx, CONSOLE.top + 0.008, z);
  S.add(new THREE.BoxGeometry(0.03, 0.17, 0.32), m.fabric, -(CONSOLE.in - 0.015), 2.49, 2.76);
  S.add(new THREE.BoxGeometry(0.034, 0.03, 0.33), m.black, -(CONSOLE.in - 0.017), 2.575, 2.76);
  ink.add(0.22, 0.07, drawChart, 800, at(-(CONSOLE.in - 0.012), 2.61, 2.76, 0, Math.PI / 2, 0.06));
  return { canopy, bat };
}

// The windscreen arch's inner face, the overhead panel under its crown and the whisky compass on
// the centre post's head.
function arch(S, m, c) {
  const [az, ahw, ay] = WINDSCREEN.arch;
  S.add(archBand(ahw, ay, 0.04, 0.05), m.lining, 0, 0, az - 0.08);
  const top = ay - 0.04;
  S.add(new THREE.BoxGeometry(0.3, 0.06, 0.1), m.panel, 0, top - 0.03, az - 0.11);
  for (let i = 0; i < 4; i += 1) {
    const x = -0.105 + i * 0.048;
    S.add(cyl(0.0022, 0.0032, 0.016, 6), m.chrome, -x, top - 0.045, az - 0.168, 0, -Math.PI / 2 - 0.3);
  }
  S.add(cyl(0.012, 0.012, 0.012, 10), m.knob, -0.1, top - 0.042, az - 0.166, 0, Math.PI / 2);
  S.add(new THREE.BoxGeometry(0.012, 0.03, 0.03), m.frame, 0, top - 0.012, az - 0.02);
  S.add(new THREE.BoxGeometry(0.07, 0.05, 0.06), m.black, 0, top - 0.05, az - 0.02);
  c.ink.add(0.29, 0.055, drawOverhead, 1000, at(0, top - 0.032, az - 0.161, 0, Math.PI));
  c.glass.add(0.05, 0.022, drawCompass, 1800, at(0, top - 0.05, az - 0.051, 0, Math.PI));
}

///////////////
// Building
///////////////

export function build({ zones }) {
  const zone = zones.cockpit;
  const m = materials();
  const S = pack();
  const c = { S, glass: atlas(true), ink: atlas(false), panelSide: m.panelSide };

  // The window all round the seat.
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(SHELL.r, SHELL.detail), std('#0B1118', { side: THREE.BackSide }));
  shell.name = 'kestrel-shell';
  shell.userData.outside = 'window';
  shell.position.set(...HELM.eye);
  zone.add(shell);

  tub(S, m);
  const dash = panel(zone, m, c);
  seat(zone, m, S, SEATS.x, 'kestrel-seat-left');
  seat(zone, m, S, -SEATS.x, 'kestrel-seat-right');
  const ped = pedestal(zone, m, c);
  pedals(S, m);
  const side = consoles(zone, m, c);
  arch(S, m, c);
  const fixed = new THREE.Group();
  fixed.name = 'kestrel-cockpit';
  zone.add(fixed);
  S.done(fixed);
  c.glass.done(fixed);
  c.ink.done(fixed);

  // Light: a warm key over the knees and a cool fill low between the seats.
  const key = new THREE.PointLight('#FFE2C0', 2.2, 3.0, 1.3);
  key.position.set(0, 3.28, 2.8);
  zone.add(key);
  const fill = new THREE.PointLight('#A9C4E6', 0.9, 2.2, 1.5);
  fill.position.set(0, 2.5, 2.45);
  zone.add(fill);
  return {
    shell,
    yokes: dash.yokes,
    lamps: dash.lamps,
    wx: dash.wx,
    lever: ped.lever,
    gear: ped.gear,
    gearLamps: ped.gearLamps,
    sweep: ped.sweep,
    canopy: side.canopy,
    toggle: side.bat,
    pushedAt: -Infinity,
    angle: THROTTLE.rest,
  };
}

export const controls = [
  {
    id: 'kestrel-seat-left',
    part: 'kestrel-seat-left',
    kind: 'seat',
    act: 'sit',
    label: "Pilot's seat: sit and take the yoke",
    seat: { eye: HELM.eye, look: HELM.look, helm: true, stand: LANDING.left, open: true },
  },
  {
    id: 'kestrel-seat-right',
    part: 'kestrel-seat-right',
    kind: 'seat',
    act: 'sit',
    label: 'Right seat: sit',
    seat: { eye: CREW.eye, look: CREW.look, stand: LANDING.right, open: true },
  },
  {
    id: 'kestrel-throttle',
    part: 'kestrel-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: take off',
    seconds: 0.5,
    move: (p, own) => {
      if (!own?.lever) return;
      own.angle = THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * 0.3 * p;
      own.lever.rotation.x = own.angle;
    },
  },
  { id: 'kestrel-map', part: 'kestrel-map', kind: 'screen', act: 'sessions', label: 'Map display: every session', seconds: 0.4 },
  { id: 'kestrel-home', part: 'kestrel-home', kind: 'switch', act: 'home', label: 'Nav: return to the hangar', seconds: 0.4 },
  { id: 'kestrel-radio', part: 'kestrel-radio', kind: 'switch', act: 'reply', label: 'Radio: answer the session', seconds: 0.4 },
  { id: 'kestrel-scanner', part: 'kestrel-scanner', kind: 'screen', act: 'scanner', label: 'Scanner: look outside', seconds: 0.4 },
  { id: 'kestrel-canopy-lever', part: 'kestrel-canopy-lever', kind: 'lever', act: 'doors', label: 'Canopy lever', seconds: 0.6 },
  {
    id: 'kestrel-ladder-switch',
    part: 'kestrel-ladder-switch',
    kind: 'switch',
    label: 'Ladder: up or down',
    tip: () => (motion.stow ? 'Ladder: stowed (lower it)' : 'Ladder: down (stow it)'),
    seconds: 0.3,
    move: (p, own, state) => {
      if (p < 1) return;
      motion.stow = !!state?.on;
      if (own?.toggle) own.toggle.rotation.x = motion.stow ? 0.5 : -0.5;
    },
  },
];

export function idle(t, own, drive = {}) {
  if (!own?.lever) return;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const flying = FLYING.includes(phase);
  own.yokes.forEach((yoke, i) => {
    yoke.rotation.z = Math.sin(t * 0.6 + i * 0.5) * (flying ? 0.06 : 0.015);
    yoke.position.z = yoke.userData.z + Math.sin(t * 0.37 + i) * (flying ? 0.012 : 0.002);
  });
  for (const lamp of own.lamps) lamp.mesh.material = lamp.when(t) ? lamp.on : lamp.off;
  own.wx.rotation.z = Math.sin(t * 0.9) * 0.85;
  own.sweep.rotation.z = -t * 2.4;
  own.canopy.rotation.x = LEVER.shut + (LEVER.open - LEVER.shut) * opened();
  if (own.toggle) own.toggle.rotation.x = motion.stow ? 0.5 : -0.5;
  const docked = phase === 'docked';
  own.gear.rotation.x += ((docked ? GEAR.down : GEAR.up) - own.gear.rotation.x) * 0.06;
  for (const bulb of own.gearLamps) bulb.visible = docked;
  if (t - own.pushedAt > 0.5 || phase !== 'docked') {
    let want = 0;
    if (phase === 'lift') want = 0.3 + 0.7 * flight;
    else if (phase === 'jump' || phase === 'vortex') want = 1;
    else if (phase === 'drop' || phase === 'land') want = 0.3 + 0.4 * flight;
    else if (phase === 'orbit') want = 0.4;
    own.angle += (THROTTLE.rest + (THROTTLE.full - THROTTLE.rest) * want - own.angle) * 0.08;
    own.lever.rotation.x = own.angle;
  }
}
