// The console and the time rotor, as the tenth Doctor's console room shows them (frames 16 to 32):
// a fat round console on a mesh-clad pedestal under a dark bowl, its cream ribbed collar slotted
// all round and its paint cracked; six round coral legs lying on it from the floor up outside the
// collar and over the top to the rotor's foot; between them six panels glowing green under dark
// glass and heaped with salvage, the helm's engraved block among them; a cream bolster along the
// rim by the seat; the monitor on its jointed arm; and the rotor, a fat glass column of five tubes
// whose pistons rise and fall, standing on two cracked discs and reaching up into the ringed
// housing in the ceiling, black cables hung round it. Every lever, wheel, switch, button, knob
// and dial can be worked and has a name; a dozen of them do something to the room. The monitor
// rests on blue Gallifreyan and lists the space's sessions once it is worked or the owner is at
// the console, each row a thing to touch; in flight it shows the vortex. The rotor answers
// whatever is touched, and take-off shakes the whole console and throws sparks from its seams.
import { THREE, std as rigStd, basic, box, cyl, ball, glow, sign, text, fitFont, wrap, canvasTex } from '../../../storyboard/rig.js';
import { TAU, FACE, disc, gallifreyan, merge, rod, tube, coil, cable, heap } from './kit.js';
import { CROWN } from './plan.js';
import { bone, metal, leather } from './worn.js';

// The console's materials are shaded smooth unless one asks for facets: cast and turned metal, not toy blocks (28, 29).
const std = (color, o = {}) => rigStd(color, { flat: false, ...o });

const FIT = 0.8;                                    // the drawing's width to the set's: 1.25 drawn to the collar is 1.0 m
const RIM = 1.25;                                   // the collar's outside, from the console's middle
const EDGE = 1.2;                                   // how far out the panels reach, in under the collar's lip
const FOOT = 0.56;                                  // the drum round the rotor's foot, where the panels meet it
// The panels' plane, where the six-sided console laid it: eggs.js lays small things on it, so it
// stays where they lie. Its middle line climbs from the lip to the drum.
const CENTRE = 0.925 * Math.cos(Math.PI / 6);       // a panel's middle, out from the console's middle
const LEVEL = 1.08;                                 // the plane's height there
const SLOPE = Math.atan2(0.2, 0.85 * Math.cos(Math.PI / 6));
const BASE = 1.46;                                  // the rotor's glass stands on the upper plate (31)
const GLASS_R = 0.33;                               // the glass's radius at its waist: the plates are 1.6 and 2 times its width
const HOUSING = CROWN - 0.75;                       // the glass's head and the foot of the short flared collar into the ceiling (about 2.8 m of glass)
const TRACK = 1.21;                                 // the groove round the drum the monitor's arm rides in
const PARK = -0.78;                                 // where the monitor rests, round the console from the helm
const FACING = 0.5;                                 // how far it is turned toward the helm while it rests
// The monitor's glass in metres, and where its rows of sessions lie on it, as shares of its height:
// below the header, as many rows as there are sessions to list, up to five, none taller than `most`.
const SCREEN = { wide: 0.32, tall: 0.24, top: 0.145, room: 0.76, most: 0.38, rows: 5 };
const slotOf = (n) => Math.min(SCREEN.most, SCREEN.room / Math.max(n, 2));
const AWAKE = 45;                                   // seconds the monitor lists the sessions after it is worked
const NEAR = 2.6;                                   // and while the owner stands this close to the console's middle
const LIGHTS = [1, 0.35, 1.7];                      // the room's light at each click of the lights knob
const PACE = [1, 0.4, 2.3];                         // the rotor's resting pace at each setting of the regulator
const GLASS = [1, 0.62, 1.4];                       // the monitor's brightness at each place of its slider
const REACH_REST = 6.2;                             // how far the rotor's green reaches docked: over the console to the inner faces of the struts, dying into the amber (16, 23, 19)
const REACH_FLIGHT = 16;                            // and in flight, when the whole room goes green (25)
// The collar's profile from its foot up over its rounded lip, [r, y]: the slots run round its
// middle (frames 19, 29, 30).
const COLLAR = [
  [1.12, 0.66], [1.2, 0.675], [1.26, 0.7], [1.305, 0.735], [1.33, 0.775], [1.34, 0.815], [1.335, 0.855],
  [1.315, 0.89], [1.285, 0.915], [1.262, 0.94], [1.262, 0.965], [1.245, 0.99], [1.21, 1.003], [1.18, 0.993], [1.16, 0.975],
];
// A leg's line, [r, y] round its bearing: a narrow rib on the panels' edge from the drum, over the
// lip, down the bulging collar's face, then lying on the bowl as it turns in under it, to a foot
// on the floor close by the pedestal, at about half the rim's radius, so the console tapers to its
// base (17, 18, 19, 21, 39). Its girth at each point, as a radius: bony and slim at the knee, as
// the struts' limbs are (19, 26, 39), a hand-span rib on top and a broader foot.
const LEG = [
  [0.62, 1.245], [0.8, 1.2], [1.0, 1.135], [1.17, 1.075], [1.31, 1.0], [1.4, 0.91], [1.44, 0.82],
  [1.42, 0.73], [1.33, 0.635], [1.15, 0.55], [0.99, 0.46], [0.84, 0.36], [0.74, 0.22], [0.72, 0.09], [0.8, 0.02],
];
const GIRTH = [0.05, 0.055, 0.062, 0.068, 0.072, 0.074, 0.075, 0.075, 0.074, 0.072, 0.072, 0.074, 0.08, 0.086, 0.09];
const SINK = 0.55;                                  // the leg's line drawn in by this share of its girth, so the flat band lies on the console
const BRASS_BELL = '#A89058';                      // the bells under the rotor's lower plate (45)
const SLOTS = [0.745, 0.855];                       // the slots' foot and head on the collar
const SLOTS_ROUND = 108;                            // how many slots go round: 0.037 m wide with a gap as wide, 0.11 tall (29, 30)

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// A point on a panel's plane `r` out from the console's middle and `w` round from the panel's
// middle, in the panel's own coordinates: [x across it, z down its slope toward the rim].
const onPanel = (r, w) => [r * Math.sin(w), (r * Math.cos(w) - CENTRE) / Math.cos(SLOPE)];
// The old six-sided panel's coordinates, which the fittings were laid out in, on the round one.
const fitted = (x, z) => [x * 0.72, z * 0.62];

///////////////
// Drawing
///////////////

// Cracks in old paint: short dark branching runs, each with a pale edge where the paint lifts.
function cracks(pen, w, h, count, seed, dark, pale, fine = 1) {
  for (let i = 0; i < count; i += 1) {
    let x = hash(seed + i * 3.1) * w;
    let y = hash(seed * 2 + i * 7.7) * h;
    let a = hash(seed * 5 + i) * TAU;
    const steps = 4 + Math.floor(hash(seed + i * 1.9) * 7);
    const line = [[x, y]];
    for (let k = 0; k < steps; k += 1) {
      a += (hash(seed + i * 13 + k) - 0.5) * 1.6;
      const step = 4 + hash(seed * 3 + i * 5 + k) * 10;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      line.push([x, y]);
    }
    for (const wrap of [-w, 0, w]) {                // drawn again a tile to each side, so a tiled texture has no seam
      for (const [color, dx, width] of [[pale, 1, 1.4 * fine], [dark, 0, 1.1 * fine]]) {
        pen.strokeStyle = color;
        pen.lineWidth = width;
        pen.beginPath();
        line.forEach(([px, py], k) => (k ? pen.lineTo(px + dx + wrap, py + dx) : pen.moveTo(px + dx + wrap, py + dx)));
        pen.stroke();
      }
    }
  }
}

// Grime in soft blotches.
function grime(pen, w, h, count, seed, color) {
  for (let i = 0; i < count; i += 1) {
    const x = hash(seed + i * 4.3) * w;
    const y = hash(seed * 3 + i * 2.9) * h;
    const r = (0.04 + 0.12 * hash(seed + i * 8.1)) * Math.min(w, h * 4);
    for (const wrap of [-w, 0, w]) {
      const blot = pen.createRadialGradient(x + wrap, y, 0, x + wrap, y, r);
      blot.addColorStop(0, color);
      blot.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = blot;
      pen.fillRect(x + wrap - r, y - r, 2 * r, 2 * r);
    }
  }
}

// The collar's face, one sixth of the way round: cream paint cracked all over and dirtied toward
// its foot, the grooves that rib it, and its row of oval slots, dark inside, lit on their lower
// lips. The rows of the canvas follow the collar's profile, foot at the bottom.
function drawCollar(pen, w, h) {
  const rowAt = (y) => {
    for (let j = 0; j < COLLAR.length - 1; j += 1) {
      const [, y0] = COLLAR[j];
      const [, y1] = COLLAR[j + 1];
      if (y >= y0 && y <= y1) return h * (1 - (j + (y - y0) / (y1 - y0)) / (COLLAR.length - 1));
    }
    return y < COLLAR[0][1] ? h : 0;
  };
  pen.fillStyle = '#D9CBA6';
  pen.fillRect(0, 0, w, h);
  const shade = pen.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(70,52,30,0.35)');
  shade.addColorStop(0.18, 'rgba(255,250,230,0.12)');
  shade.addColorStop(0.45, 'rgba(0,0,0,0)');
  shade.addColorStop(0.8, 'rgba(70,52,30,0.18)');
  shade.addColorStop(1, 'rgba(50,36,20,0.55)');
  pen.fillStyle = shade;
  pen.fillRect(0, 0, w, h);
  grime(pen, w, h, 26, 11, 'rgba(96,72,40,0.22)');
  // The grooves round it.
  for (const [y, dark] of [[0.765, 0.45], [0.875, 0.4], [0.94, 0.5]]) {
    const at = rowAt(y);
    pen.fillStyle = `rgba(60,44,26,${dark})`;
    pen.fillRect(0, at - 2, w, 3);
    pen.fillStyle = 'rgba(255,248,226,0.4)';
    pen.fillRect(0, at + 1, w, 1.5);
  }
  // The slots: tall, narrow, packed like a comb with a gap about one slot wide (29, 30).
  const across = SLOTS_ROUND / 6;
  const top = rowAt(SLOTS[1]);
  const foot = rowAt(SLOTS[0]);
  const wide = (w / across) * 0.5;
  const pill = (x, y0, y1, half) => {
    pen.beginPath();
    pen.moveTo(x - half, y0 + half);
    pen.arc(x, y0 + half, half, Math.PI, 0);
    pen.lineTo(x + half, y1 - half);
    pen.arc(x, y1 - half, half, 0, Math.PI);
    pen.closePath();
  };
  for (let i = 0; i < across; i += 1) {
    const x = (i + 0.5) * (w / across);
    pen.fillStyle = 'rgba(255,246,222,0.6)';
    pill(x + 1, top + 2.5, foot + 3, wide / 2 + 1.5);
    pen.fill();
    const hole = pen.createLinearGradient(0, top, 0, foot);
    hole.addColorStop(0, '#0C0906');
    hole.addColorStop(0.7, '#1E1710');
    hole.addColorStop(1, '#4A3A28');
    pen.fillStyle = hole;
    pill(x, top, foot, wide / 2);
    pen.fill();
  }
  cracks(pen, w, h, 150, 5, 'rgba(58,42,24,0.8)', 'rgba(255,250,236,0.5)');
}

// The glass insets let into a panel's crust, as shares of its picture [x, y, wide, tall]: a few
// rounded windows of green light, the only green on the console's top (29, 30, 43). `seed`
// makes each panel its own.
function insetsOf(seed) {
  return Array.from({ length: 7 }, (_, i) => [
    0.16 + 0.68 * hash(seed * 11 + i * 3.7),
    0.22 + 0.5 * hash(seed * 7 + i * 5.3),
    0.06 + 0.07 * hash(seed + i * 2.1),
    0.07 + 0.09 * hash(seed * 3 + i * 4.9),
  ]);
}
function roundRect(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}

// Verdigris worn off a panel: ragged patches gone to brown bronze, pale bloom at their edges and a
// scatter of pits, thickest round the rim. Drawn alike on the bed and on its light, so they agree.
function wornAway(pen, w, h, seed, strength) {
  pen.save();
  pen.globalAlpha = strength;
  for (let i = 0; i < 46; i += 1) {
    const rim = i % 2 === 0;
    const x = hash(seed * 11 + i * 2.7) * w;
    const y = rim ? (hash(seed + i * 6.1) > 0.5 ? h * (0.02 + 0.12 * hash(i * 3.7)) : h * (0.86 + 0.12 * hash(i * 3.7))) : hash(seed * 13 + i * 4.9) * h;
    for (let k = 0; k < 9; k += 1) {
      const a = hash(seed + i * 5.3 + k * 1.7) * TAU;
      const d = w * 0.03 * hash(i * 2.9 + k * 3.1);
      const r = w * (0.004 + 0.014 * hash(i * 7.3 + k * 2.3));
      pen.fillStyle = k < 2 ? 'rgba(134,176,146,0.5)' : hash(i + k * 4.4) > 0.5 ? '#4A3018' : '#2A2418';
      pen.beginPath();
      pen.ellipse(x + d * Math.cos(a), y + d * Math.sin(a), r * 1.5, r, a, 0, TAU);
      pen.fill();
    }
  }
  for (let i = 0; i < 260; i += 1) {
    pen.fillStyle = hash(i * 3.3 + seed) > 0.3 ? 'rgba(20,16,10,0.8)' : 'rgba(150,190,160,0.6)';
    pen.fillRect(hash(seed * 17 + i * 1.3) * w, hash(seed * 19 + i * 2.9) * h, 1 + 2 * hash(i * 5.9), 1 + 2 * hash(i * 8.3));
  }
  pen.restore();
}

// The green light under a panel: lit glass over nearly all of it, brightest in the insets, a dark
// crust only in a thin rim round the edge and in a few soot patches; the top glows cyan-green
// (23, 24, 27, 29, 30).
function drawPanelGlow(seed) {
  return (pen, w, h) => {
    const wash = pen.createLinearGradient(0, 0, 0, h);
    wash.addColorStop(0, 'rgba(58,104,86,1)');
    wash.addColorStop(1, 'rgba(24,50,42,1)');   // a grey-green under the crust, not a candy teal (29, 43)
    pen.fillStyle = wash;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 44; i += 1) {
      const x = hash(seed * 5 + i * 3.1) * w;
      const y = hash(seed * 9 + i * 1.9) * h;
      const r = (0.04 + 0.08 * hash(seed + i * 4.3)) * w;
      const patch = pen.createRadialGradient(x, y, 0, x, y, r);
      patch.addColorStop(0, hash(i * 7.7 + seed) > 0.35 ? 'rgba(0,0,0,0.4)' : 'rgba(150,225,195,0.25)');  // crust over the light in patches, the light breaking through between (29, 43)
      patch.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = patch;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    wornAway(pen, w, h, seed, 0.6);
    for (const [fx, fy, fw, fh] of insetsOf(seed)) {
      pen.fillStyle = 'rgba(96,190,156,1)';
      roundRect(pen, fx * w, fy * h, fw * w, fh * h, Math.min(fw * w, fh * h) * 0.3);
      pen.fill();
    }
    pen.strokeStyle = '#000000';
    pen.lineWidth = w * 0.05;
    pen.strokeRect(0, 0, w, h);
  };
}

// The bed under the glass: a dark sea-green, mottled with olive-brown crust and paler green, the
// insets in brass frames and a dark crust round the rim (29, 43).
function drawPanelBed(seed) {
  return (pen, w, h) => {
    pen.fillStyle = '#5C8A76';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 360; i += 1) {
      const x = hash(seed * 7 + i * 2.1) * w;
      const y = hash(seed * 3 + i * 5.3) * h;
      const r = (0.012 + 0.05 * hash(seed + i * 1.7)) * w;
      const blot = pen.createRadialGradient(x, y, 0, x, y, r);
      const pick = hash(i * 9.1 + seed);
      blot.addColorStop(0, pick < 0.4 ? 'rgba(30,84,68,0.45)' : pick < 0.72 ? 'rgba(134,196,168,0.4)' : 'rgba(92,60,28,0.5)');
      blot.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = blot;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    wornAway(pen, w, h, seed, 0.75);
    for (const [fx, fy, fw, fh] of insetsOf(seed)) {
      const x = fx * w;
      const y = fy * h;
      const bw = fw * w;
      const bh = fh * h;
      pen.fillStyle = '#7A6636';
      roundRect(pen, x - 4, y - 4, bw + 8, bh + 8, Math.min(bw, bh) * 0.34);
      pen.fill();
      pen.fillStyle = '#4FA888';
      roundRect(pen, x, y, bw, bh, Math.min(bw, bh) * 0.3);
      pen.fill();
    }
    pen.strokeStyle = '#2B221A';
    pen.lineWidth = w * 0.05;
    pen.strokeRect(0, 0, w, h);
    grime(pen, w, h, 8, seed + 40, 'rgba(10,8,6,0.35)');
  };
}

// The lumps of that crust, as a bump map: soft pale heaps on grey.
function drawCrustBump(pen, w, h) {
  pen.fillStyle = '#707070';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i += 1) {
    const x = hash(i * 3.3) * w;
    const y = hash(i * 7.1) * h;
    const r = (0.015 + 0.05 * hash(i * 1.9)) * w;
    const heap = pen.createRadialGradient(x, y, 0, x, y, r);
    heap.addColorStop(0, hash(i * 2.2) > 0.3 ? 'rgba(255,255,255,0.9)' : 'rgba(0,0,0,0.8)');
    heap.addColorStop(1, 'rgba(128,128,128,0)');
    pen.fillStyle = heap;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
}

// The cracked pale green-grey paint of the discs at the rotor's foot and its ceiling housing (31).
function drawDiscs(pen, w, h, base = '#DCCFAE') {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  grime(pen, w, h, 30, 3, 'rgba(96,72,40,0.28)');
  grime(pen, w, h, 14, 9, 'rgba(230,245,236,0.25)');
  // Hairline crackle, not veins (31, 43).
  cracks(pen, w, h, 110, 17, 'rgba(70,54,34,0.55)', 'rgba(255,250,236,0.35)', 0.45);
}

// The helm block's cast grey metal, scratched and engraved with circular Gallifreyan (28).
function drawEngraved(pen, w, h) {
  const metal = pen.createLinearGradient(0, 0, 0, h);
  metal.addColorStop(0, '#A9AFA6');
  metal.addColorStop(0.5, '#8C928A');
  metal.addColorStop(1, '#6E746C');
  pen.fillStyle = metal;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(255,255,250,0.12)';
  pen.lineWidth = 1;
  for (let i = 0; i < 60; i += 1) {
    const x = hash(i * 3.7) * w;
    const y = hash(i * 9.1) * h;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + 8 + 30 * hash(i), y + (hash(i * 2) - 0.5) * 6);
    pen.stroke();
  }
  gallifreyan(pen, w * 0.2, h * 0.5, h * 0.36, 'rgba(28,30,26,0.85)', 4);
  gallifreyan(pen, w * 0.52, h * 0.44, h * 0.26, 'rgba(28,30,26,0.85)', 9);
  gallifreyan(pen, w * 0.8, h * 0.58, h * 0.3, 'rgba(28,30,26,0.85)', 15);
  pen.strokeStyle = 'rgba(28,30,26,0.8)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w * 0.3, h * 0.2);
  pen.lineTo(w * 0.66, h * 0.8);
  pen.moveTo(w * 0.38, h * 0.7);
  pen.lineTo(w * 0.7, h * 0.3);
  pen.stroke();
  grime(pen, w, h, 10, 21, 'rgba(40,60,50,0.3)');
}

// The pedestal's cladding: dark perforated sheet between upright bars (19).
function drawCladding(pen, w, h) {
  pen.fillStyle = '#4A4844';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#0E0C0A';
  for (let y = 4; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 8; x < w; x += 8) disc(pen, x, y, 2.4);
  for (let x = 0; x < w; x += w / 4) {
    pen.fillStyle = '#6A6660';
    pen.fillRect(x, 0, 6, h);
    pen.fillStyle = '#26231F';
    pen.fillRect(x + 6, 0, 2, h);
  }
  grime(pen, w, h, 10, 33, 'rgba(60,40,20,0.35)');
}

// The bowl under the collar, foot (bottom of the picture) to rim: near-black bronze below, and
// over its upper half stacked louvre slats, each a lit top edge over a dark gap (19, 21).
function drawBowl(pen, w, h) {
  pen.fillStyle = '#16110C';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 8; k += 1) {
    const y = h * 0.06 + k * h * 0.062;
    pen.fillStyle = '#060504';
    pen.fillRect(0, y, w, h * 0.026);
    pen.fillStyle = '#4E3A24';
    pen.fillRect(0, y + h * 0.026, w, h * 0.022);
    pen.fillStyle = '#8A6A40';
    pen.fillRect(0, y + h * 0.026, w, h * 0.006);
  }
  grime(pen, w, h, 6, 21, 'rgba(10,8,6,0.4)');
}

// The light behind the pedestal's cladding: every hole lit amber, hottest at the middle of the
// drum's height, the plate and its posts dark (19, 21).
function drawCladdingGlow(pen, w, h) {
  pen.fillStyle = '#000000';
  pen.fillRect(0, 0, w, h);
  for (let y = 4; y < h; y += 8) {
    const hot = Math.round(255 * (0.45 + 0.55 * Math.sin((Math.PI * y) / h)));
    pen.fillStyle = `rgb(${hot},${Math.round(hot * 0.62)},${Math.round(hot * 0.3)})`;
    for (let x = (y / 8) % 2 ? 4 : 8; x < w; x += 8) if ((x % (w / 4)) > 9) disc(pen, x, y, 2.2);
  }
}

// The Trimphone's dial: a ring of finger holes over a pale number plate, its rim faintly luminous.
function drawPhoneDial(pen, w, h) {
  pen.fillStyle = '#CFEFD8';
  disc(pen, w / 2, h / 2, w * 0.48);
  pen.fillStyle = '#E8E4DA';
  disc(pen, w / 2, h / 2, w * 0.42);
  pen.fillStyle = '#3A3C40';
  for (let k = 0; k < 10; k += 1) {
    const a = Math.PI * (0.6 + (k / 10) * 1.55);
    disc(pen, w / 2 + Math.cos(a) * w * 0.31, h / 2 + Math.sin(a) * h * 0.31, w * 0.065);
  }
  pen.fillStyle = '#9EA2A6';
  disc(pen, w / 2, h / 2, w * 0.15);
}

// The face of a gauge: cream, with its scale and a red band at the top of its range.
function drawGauge(pen, w, h) {
  pen.fillStyle = '#E8DFC4';
  disc(pen, w / 2, h / 2, w * 0.5);
  pen.strokeStyle = '#B0281C';
  pen.lineWidth = w * 0.06;
  pen.beginPath();
  pen.arc(w / 2, h / 2, w * 0.36, Math.PI * 1.85, Math.PI * 2.25);
  pen.stroke();
  pen.strokeStyle = '#1A1A1A';
  for (let k = 0; k <= 12; k += 1) {
    const a = Math.PI * (0.75 + (k / 12) * 1.5);
    pen.lineWidth = k % 3 ? w * 0.012 : w * 0.025;
    pen.beginPath();
    pen.moveTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * h * 0.3);
    pen.lineTo(w / 2 + Math.cos(a) * w * 0.42, h / 2 + Math.sin(a) * h * 0.42);
    pen.stroke();
  }
  pen.fillStyle = '#1A1A1A';
  disc(pen, w / 2, h / 2, w * 0.05);
}

// A note stuck to the monitor's casing: a few pencilled lines on paper, tinted by the instance.
function drawNote(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(0,0,0,0.08)';
  pen.fillRect(0, 0, w, h * 0.14);
  gallifreyan(pen, w * 0.5, h * 0.62, h * 0.26, 'rgba(40,40,60,0.8)', 6);
  pen.strokeStyle = 'rgba(40,40,60,0.7)';
  pen.lineWidth = 2;
  for (let i = 0; i < 2; i += 1) {
    const y = h * (0.32 + i * 0.16);
    pen.beginPath();
    pen.moveTo(w * 0.12, y);
    for (let x = 0.12; x < 0.86 - 0.18 * (i % 2); x += 0.06) pen.lineTo(w * x, y + Math.sin(x * 40 + i) * 2.5);
    pen.stroke();
  }
}

// A spark: a white-hot core in an orange fringe.
function drawSpark(pen, w, h) {
  const heat = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  heat.addColorStop(0, 'rgba(255,255,255,1)');
  heat.addColorStop(0.22, 'rgba(255,244,200,1)');
  heat.addColorStop(0.45, 'rgba(255,170,60,0.55)');
  heat.addColorStop(1, 'rgba(255,90,0,0)');
  pen.fillStyle = heat;
  pen.fillRect(0, 0, w, h);
}

// What the monitor shows, in the page's own words for a session's state.
const SAID = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
const HUE = { blocked: '#FF5A36', done: '#6DFFA8', unknown: '#FFB627', working: '#7CCBFF', idle: '#A8B4BE' };
const NOTE = { blocked: '#FF9A86', done: '#BDF5A4', unknown: '#FFE47A', working: '#A6D8FF', idle: '#FFF08A' };
const PHASE = { docked: 'DOCKED', lift: 'DEMATERIALISING', vortex: 'IN THE VORTEX', land: 'MATERIALISING', orbit: 'IN ORBIT' };
const AMBER = '#FFB547';

// Shorten a line, a letter at a time, until it fits.
function clip(pen, words, room) {
  if (pen.measureText(words).width <= room) return words;
  let cut = words;
  while (cut.length > 1 && pen.measureText(`${cut}...`).width > room) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}...`;
}

// The sessions numbered as the page's list numbers them, most urgent first.
const ranked = (sessions) => sessions.map((entry, i) => ({ ...entry, n: i + 1 })).sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2) || a.n - b.n);

// The sessions the monitor lists, in the order of its rows: while the cloister bell rings, only
// those that need the owner.
const listedOf = (view) => {
  const all = ranked(view.sessions);
  return (view.cloister ? all.filter((entry) => entry.status === 'blocked') : all).slice(0, SCREEN.rows);
};

// The monitor at rest: circles of blue Gallifreyan turning slowly on a dark blue glass (31).
function drawResting(pen, w, h, view) {
  pen.fillStyle = '#050E2C';
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w * 0.42, h * 0.5, 0, w * 0.42, h * 0.5, w * 0.6);
  bloom.addColorStop(0, 'rgba(40,90,200,0.35)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  // The star chart: a circle with a hexagonal figure in it, a six-pointed star, and its spokes (42).
  const cx = w * 0.4;
  const cy = h * 0.5;
  const R = h * 0.4;
  pen.strokeStyle = '#8CC8FF';
  pen.lineWidth = Math.max(1.5, h * 0.006);
  pen.beginPath();
  pen.arc(cx, cy, R, 0, TAU);
  pen.stroke();
  pen.beginPath();
  pen.arc(cx, cy, R * 0.86, 0, TAU);
  pen.stroke();
  for (const [r, off] of [[0.7, 0], [0.7, Math.PI / 6], [0.42, Math.PI / 6]]) {
    pen.beginPath();
    for (let k = 0; k <= 6; k += 1) {
      const a = off + (k / 6) * TAU;
      pen[k ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * R * r, cy + Math.sin(a) * R * r);
    }
    pen.stroke();
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU;
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86);
    pen.stroke();
  }
  pen.fillStyle = '#BFE3FF';
  for (let k = 0; k < 40; k += 1) {
    const a = hash(k * 3.1) * TAU;
    const d = Math.sqrt(hash(k * 7.7)) * R * 0.62;
    pen.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2);
  }
  // The gyroscope: three hoops about a hub, turning slowly, on the right.
  const gx = w * 0.82;
  const gy = h * 0.34;
  for (let k = 0; k < 3; k += 1) {
    pen.save();
    pen.translate(gx, gy);
    pen.rotate(view.spin * (0.6 + 0.3 * k) + k);
    pen.beginPath();
    pen.ellipse(0, 0, h * 0.14, h * (0.05 + 0.04 * k), 0, 0, TAU);
    pen.stroke();
    pen.restore();
  }
  pen.beginPath();
  pen.arc(gx, gy, h * 0.02, 0, TAU);
  pen.fill();
  for (const [x, y, r, seed, turn] of [[0.85, 0.74, 0.12, 13, 2.1], [0.64, 0.86, 0.08, 2, -2.6], [0.16, 0.2, 0.09, 19, 1.4]]) {
    pen.save();
    pen.translate(w * x, h * y);
    pen.rotate(view.spin * turn);
    gallifreyan(pen, 0, 0, h * r, '#7CC4FF', seed);
    pen.restore();
  }
}

// The monitor's screen: one row for each of up to five sessions of the space, most urgent first,
// each one a thing to touch; while the cloister bell rings, only those that need the owner, by
// name across the glass. In flight, the box tumbling through the vortex and how far it has got.
// Over either, the telephone's caller, the reply being typed, or the static after a knock.
// At rest, and when no one has worked it or stands at the console, blue Gallifreyan.
// `view` is { phase, screen, sessions, cloister, flight, spin, blink, flash, call, draft, noise, resting }.
function drawMonitor(pen, w, h, view) {
  const u = w / 680;
  pen.save();
  if (view.resting) {
    drawResting(pen, w, h, view);
    pen.fillStyle = 'rgba(120,200,255,0.05)';
    for (let y = 0; y < h; y += 4 * u) pen.fillRect(0, y, w, u);
    pen.restore();
    return;
  }
  pen.fillStyle = '#04121A';
  pen.fillRect(0, 0, w, h);
  const bloom = pen.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, w * 0.7);
  bloom.addColorStop(0, 'rgba(40,120,140,0.35)');
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = bloom;
  pen.fillRect(0, 0, w, h);
  const phase = view.phase in PHASE ? view.phase : 'docked';
  const flying = view.screen === 'flight' && (phase === 'lift' || phase === 'vortex' || phase === 'land');
  // The scanner's Gallifreyan, faint behind everything, turning while the ship flies.
  pen.save();
  pen.globalAlpha = flying ? 0.55 : 0.16;
  pen.translate(w * 0.8, h * 0.58);
  pen.rotate(view.spin);
  gallifreyan(pen, 0, 0, h * 0.42, AMBER, 3);
  pen.rotate(-view.spin * 2.4);
  gallifreyan(pen, 0, 0, h * 0.2, '#FFCF7A', 11);
  pen.restore();
  // The header: what the ship is doing, or the cloister bell.
  const alarm = view.cloister && !flying;
  const head = h * SCREEN.top - 6 * u;
  pen.fillStyle = alarm ? (view.blink ? '#B0281C' : '#6E160E') : 'rgba(255,181,71,0.16)';
  pen.fillRect(0, 0, w, head);
  const title = alarm ? 'CLOISTER BELL' : `TARDIS  ·  ${PHASE[phase]}`;
  text(pen, title, 22 * u, head * 0.72, { font: fitFont(pen, title, w * 0.6, Math.round(40 * u), FACE, 700, 2), color: alarm ? '#FFF0E0' : AMBER, track: `${Math.round(2 * u)}px` });
  const count = view.sessions.length;
  const blocked = view.sessions.filter((entry) => entry.status === 'blocked').length;
  const tally = alarm ? `${blocked} ${blocked === 1 ? 'NEEDS' : 'NEED'} YOU` : count ? `${count} ${count === 1 ? 'SESSION' : 'SESSIONS'}` : 'NO SESSIONS';
  text(pen, tally, w - 22 * u, head * 0.7, { font: `600 ${Math.round(26 * u)}px ${FACE}`, color: alarm ? '#FFF0E0' : '#FFCF7A', align: 'right', track: `${Math.round(u)}px` });
  if (flying) {
    // The vortex: a tunnel of rings rushing out from the middle, the box tumbling in it.
    const cx = w * 0.36;
    const cy = h * 0.55;
    for (let i = 0; i < 9; i += 1) {
      const k = (i + (view.spin * 1.6) % 1) / 9;
      pen.strokeStyle = i % 2 ? `rgba(255,140,40,${0.15 + 0.6 * k})` : `rgba(90,170,255,${0.15 + 0.6 * k})`;
      pen.lineWidth = 2 + 10 * k * u;
      pen.beginPath();
      pen.ellipse(cx, cy, 12 * u + k * k * 300 * u, 8 * u + k * k * 190 * u, view.spin * 0.6 + i, 0, TAU);
      pen.stroke();
    }
    pen.save();
    pen.translate(cx, cy);
    pen.rotate(view.spin * 3);
    pen.fillStyle = '#173A6C';
    pen.fillRect(-14 * u, -22 * u, 28 * u, 44 * u);
    pen.fillStyle = '#E8F0FF';
    pen.fillRect(-4 * u, -28 * u, 8 * u, 7 * u);
    pen.restore();
    const word = PHASE[phase];
    text(pen, word, w * 0.5, h - 70 * u, { font: fitFont(pen, word, w * 0.9, Math.round(50 * u), FACE, 700, 4), color: '#FFE2B0', align: 'center', track: `${Math.round(4 * u)}px` });
    pen.fillStyle = 'rgba(255,181,71,0.25)';
    pen.fillRect(60 * u, h - 44 * u, w - 120 * u, 14 * u);
    pen.fillStyle = AMBER;
    pen.fillRect(60 * u, h - 44 * u, (w - 120 * u) * Math.min(1, Math.max(0, phase === 'land' ? 1 - view.flight : view.flight)), 14 * u);
  } else {
    const rows = listedOf(view);
    if (!rows.length) {
      const words = phase === 'orbit' ? 'Nothing is running in this space' : 'No session in the spaces berthed here';
      text(pen, words, w / 2, h * 0.5, { font: fitFont(pen, words, w * 0.86, Math.round(38 * u), FACE, 600, 1), color: '#FFE2B0', align: 'center' });
    }
    const slot = slotOf(rows.length);
    rows.forEach((entry, i) => {
      const y = h * (SCREEN.top + i * slot);
      const tall = h * slot - 6 * u;
      const mid = y + tall / 2;
      const roomy = slot >= 0.2;
      const hue = HUE[entry.status] ?? HUE.unknown;
      pen.fillStyle = alarm ? (view.blink ? 'rgba(176,40,28,0.5)' : 'rgba(110,22,14,0.55)') : entry.status === 'blocked' ? 'rgba(255,90,54,0.22)' : 'rgba(255,255,255,0.05)';
      pen.fillRect(12 * u, y, w - 24 * u, tall);
      if (view.flash.row === i && view.flash.level > 0) {
        pen.fillStyle = `rgba(255,226,176,${0.4 * view.flash.level})`;
        pen.fillRect(12 * u, y, w - 24 * u, tall);
      }
      pen.fillStyle = hue;
      pen.fillRect(12 * u, y, 9 * u, tall);
      const name = String(entry.name ?? '');
      if (alarm) {
        // Under the bell: the name alone, as large as the row allows, right across the glass.
        const size = Math.round(Math.min(roomy ? 52 : 44, (tall / u) * (roomy ? 0.36 : 0.6)) * u);
        pen.font = `700 ${size}px ${FACE}`;
        const lines = wrap(pen, name, w - 72 * u).slice(0, roomy ? 2 : 1);
        lines.forEach((words, k) => text(pen, clip(pen, words, w - 72 * u), 36 * u, mid + size * (0.36 + k - (lines.length - 1) / 2), { font: `700 ${size}px ${FACE}`, color: '#FFF0E0' }));
        return;
      }
      const box = Math.min(46, (tall / u) * 0.5) * u;
      if (entry.n < 10) {
        pen.strokeStyle = 'rgba(255,226,176,0.7)';
        pen.lineWidth = 2 * u;
        pen.strokeRect(32 * u, mid - box / 2, box, box);
        text(pen, String(entry.n), 32 * u + box / 2, mid + box * 0.27, { font: `700 ${Math.round(box * 0.7)}px ${FACE}`, color: '#FFE2B0', align: 'center' });
      }
      const said = SAID[entry.status] ?? SAID.unknown;
      const left = 32 * u + box + 18 * u;
      if (roomy) {
        // Room enough: the name on up to two lines, its state under it.
        const size = Math.round(Math.min(40, (tall / u) * 0.27) * u);
        pen.font = `600 ${size}px ${FACE}`;
        const lines = wrap(pen, name, w - left - 24 * u);
        const kept = lines.slice(0, 2);
        if (lines.length > 2) kept[1] = clip(pen, `${kept[1]} ${lines.slice(2).join(' ')}`, w - left - 24 * u);
        const top = mid - (kept.length * size * 1.1 + 30 * u) / 2 + size * 0.85;
        kept.forEach((words, k) => text(pen, words, left, top + k * size * 1.1, { font: `600 ${size}px ${FACE}`, color: '#F4ECD8' }));
        text(pen, said, left, top + kept.length * size * 1.1 + 6 * u, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, track: `${Math.round(2 * u)}px` });
        return;
      }
      pen.font = `700 ${Math.round(24 * u)}px ${FACE}`;
      const saidWidth = pen.measureText(said).width;
      text(pen, said, w - 26 * u, mid + 9 * u, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'right' });
      // The name on one line beside its state, or on two when one would cut it and the row is tall enough.
      const room = w - 26 * u - saidWidth - 24 * u - left;
      pen.font = `600 ${Math.round(36 * u)}px ${FACE}`;
      if (pen.measureText(name).width <= room || tall / u < 70) {
        text(pen, clip(pen, name, room), left, mid + 12 * u, { font: `600 ${Math.round(36 * u)}px ${FACE}`, color: '#F4ECD8' });
        return;
      }
      // Two lines at the largest size, down to 24, that holds the whole name; a longer one is cut on its second line.
      let size = Math.round(Math.min(34, (tall / u) * 0.4) * u);
      pen.font = `600 ${size}px ${FACE}`;
      let lines = wrap(pen, name, room);
      while (lines.length > 2 && size > 24 * u) {
        size -= Math.round(2 * u);
        pen.font = `600 ${size}px ${FACE}`;
        lines = wrap(pen, name, room);
      }
      const kept = lines.length > 1 ? [lines[0], clip(pen, lines.slice(1).join(' '), room)] : lines;
      kept.forEach((words, k) => text(pen, words, left, mid + size * (0.36 + (k - (kept.length - 1) / 2) * 1.05), { font: `600 ${size}px ${FACE}`, color: '#F4ECD8' }));
    });
    const pool = alarm ? blocked : count;
    const hint = pool > rows.length ? `and ${pool - rows.length} more: touch the frame for them all` : rows.length ? 'Touch a name to open it' : '';
    if (hint) text(pen, hint, w / 2, h - 12 * u, { font: fitFont(pen, hint, w * 0.92, Math.round(24 * u), FACE, 600, 1), color: 'rgba(255,207,122,0.85)', align: 'center' });
  }
  // The telephone: whoever is most urgent, calling.
  if (view.call) {
    const hue = HUE[view.call.status] ?? HUE.unknown;
    pen.fillStyle = 'rgba(4,18,26,0.92)';
    pen.fillRect(40 * u, h * 0.3, w - 80 * u, h * 0.42);
    pen.strokeStyle = hue;
    pen.lineWidth = 4 * u;
    pen.strokeRect(40 * u, h * 0.3, w - 80 * u, h * 0.42);
    text(pen, view.blink ? 'INCOMING CALL' : 'INCOMING CALL  ·', w / 2, h * 0.41, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: '#FFCF7A', align: 'center', track: `${Math.round(3 * u)}px` });
    const name = String(view.call.name ?? '');
    text(pen, name, w / 2, h * 0.55, { font: fitFont(pen, name, w - 120 * u, Math.round(50 * u), FACE, 700, 1), color: '#FFF4E0', align: 'center' });
    text(pen, SAID[view.call.status] ?? SAID.unknown, w / 2, h * 0.66, { font: `700 ${Math.round(24 * u)}px ${FACE}`, color: hue, align: 'center' });
  }
  // The reply as it is typed, under the keys.
  if (typeof view.draft === 'string') {
    pen.fillStyle = 'rgba(2,10,14,0.94)';
    pen.fillRect(14 * u, h * 0.6, w - 28 * u, h * 0.36);
    pen.strokeStyle = AMBER;
    pen.lineWidth = 2 * u;
    pen.strokeRect(14 * u, h * 0.6, w - 28 * u, h * 0.36);
    text(pen, 'TYPING A REPLY', 30 * u, h * 0.68, { font: `700 ${Math.round(20 * u)}px ${FACE}`, color: '#FFCF7A', track: `${Math.round(2 * u)}px` });
    pen.font = `500 ${Math.round(32 * u)}px ${FACE}`;
    let tail = view.draft.replace(/\s+/g, ' ');
    while (tail.length > 1 && pen.measureText(`${tail}_`).width > w - 64 * u) tail = tail.slice(1);
    text(pen, `${tail}${view.blink ? '_' : ' '}`, 30 * u, h * 0.84, { font: `500 ${Math.round(32 * u)}px ${FACE}`, color: '#F4ECD8' });
  }
  // A knock from the mallet: a moment of static.
  if (view.noise > 0) {
    for (let i = 0; i < 900; i += 1) {
      const k = hash(i * 7.13 + view.noise * 131);
      pen.fillStyle = `rgba(${k > 0.5 ? '230,250,255' : '0,0,0'},${0.35 + 0.5 * hash(i + view.noise * 17)})`;
      pen.fillRect(hash(i * 3.7 + view.noise) * w, hash(i * 5.3 + view.noise * 3) * h, 3 + 14 * k * u, 2 * u);
    }
  }
  // Scan lines over the glass.
  pen.fillStyle = 'rgba(120,200,255,0.05)';
  for (let y = 0; y < h; y += 4 * u) pen.fillRect(0, y, w, u);
  pen.strokeStyle = '#2A4A5A';
  pen.lineWidth = 4 * u;
  pen.strokeRect(2, 2, w - 4, h - 4);
  pen.restore();
}

///////////////
// The console
///////////////

// The panels by name, k from 0 at the helm (toward the doors) round toward +x.
const DECKS = ['helm', 'pump', 'phone', 'back', 'gyro', 'keys'];

// The small fittings that can be worked one by one, panel by panel. Each is [kind, x, z, colour]
// in the old six-sided panel's coordinates (x across it, z down its slope from the rotor (-) to
// the rim (+)), which fitted() brings onto the round console's smaller panels.
const RED = '#B02A1E';
const YELLOW = '#D8A830';
const GREEN = '#3A7A3A';
const CREAM = '#E6DCC0';
const CHROME = '#C8CCD0';
const INK = '#1A1816';
const line = (kind, x0, z, count, step, colors) => Array.from({ length: count }, (_, i) => [kind, x0 + i * step, z, colors[i % colors.length]]);
const LAYOUT = [
  [
    ...line('toggle', -0.16, -0.27, 5, 0.045, [RED, CHROME, YELLOW]),
    ...line('button', 0.0, 0.31, 5, 0.055, [RED, GREEN, YELLOW, CREAM, RED]),
    ['dial', -0.42, 0.1, ''], ['dial', 0.42, 0.04, ''], ['knob', -0.38, 0.31, INK],
  ],
  [
    ...line('toggle', -0.02, -0.25, 4, 0.045, [CHROME]),
    ...line('rocker', -0.46, 0.1, 5, 0.035, [INK, RED]),
    ['knob', -0.5, 0.3, INK], ['knob', -0.4, 0.31, INK], ['knob', 0.05, 0.3, INK], ['dial', -0.24, 0.2, ''],
  ],
  [
    ...line('toggle', -0.44, 0.3, 4, 0.04, [CHROME, RED]),
    ...line('rocker', 0.08, 0.13, 4, 0.035, [RED, INK]),
    ['knob', 0.3, 0.3, INK], ['knob', 0.41, 0.31, INK], ['dial', 0.02, -0.2, ''],
  ],
  [
    ...line('toggle', 0.02, 0.06, 3, 0.04, [RED]),
    ...line('toggle', 0.18, 0.26, 4, 0.045, [CHROME, YELLOW]),
    ...line('button', -0.06, -0.3, 3, 0.04, [GREEN, CREAM, RED]),
    ...line('rocker', -0.36, -0.1, 4, 0.035, [INK, RED]),
    ['knob', 0.38, 0.05, INK], ['knob', 0.46, 0.17, INK], ['knob', -0.42, 0.28, INK],
    ['dial', -0.24, 0.1, ''], ['dial', -0.08, 0.2, ''], ['dial', 0.06, 0.24, ''],
  ],
  [
    ...line('rocker', -0.09, 0.31, 6, 0.035, [RED, INK]),
    ['knob', -0.1, 0.17, INK], ['knob', 0.0, 0.17, INK], ['knob', 0.1, 0.17, INK], ['dial', 0.33, -0.04, ''],
  ],
  [
    ...line('button', -0.46, 0.31, 4, 0.05, [RED, CREAM]),
    ['slider', -0.05, -0.21, ''], ['slider', -0.05, -0.13, ''], ['dial', 0.2, -0.25, ''],
  ],
];
// Fittings moved from where the layout puts them, to keep clear of what eggs.js lays on the panel.
const MOVED = { 'keys-dial-1': [-0.26, -0.08] };
const SMALL = LAYOUT.flatMap((items, k) => {
  const seen = {};
  return items.map(([kind, x0, z0, color], i) => {
    seen[kind] = (seen[kind] ?? 0) + 1;
    const id = `${DECKS[k]}-${kind}-${seen[kind]}`;
    const [x, z] = MOVED[id] ?? fitted(x0, z0);
    return { id, deck: k, kind, x, z, color, seed: k * 7 + i };
  });
});

// What every lever and small fitting is called. Those that do more than move and stir the rotor
// say what they do after the colon.
const NAMED = {
  'helm-lever-1': 'Door control: open or shut the doors',
  'helm-lever-2': 'Vortex loop: turns the rotor the other way',
  'right-lever-1': 'Dimensional stabiliser',
  'right-lever-2': 'Temporal grace circuit',
  'right-lever-3': 'Anti-gravity stabiliser',
  'back-lever-1': 'Fast return switch',
  'back-lever-2': 'Chameleon circuit (stuck)',
  'left-lever-1': 'Shields',
  'left-lever-2': 'Emergency power',
  'helm-toggle-1': 'Co-ordinates: galaxy',
  'helm-toggle-2': 'Co-ordinates: system',
  'helm-toggle-3': 'Co-ordinates: planet',
  'helm-toggle-4': 'Co-ordinates: continent',
  'helm-toggle-5': 'Co-ordinates: street',
  'helm-button-1': 'Date: century',
  'helm-button-2': 'Date: year',
  'helm-button-3': 'Date: day',
  'helm-button-4': 'Date: hour',
  'helm-button-5': 'Date: minute',
  'helm-dial-1': 'Altimeter',
  'helm-dial-2': 'Space-time distance',
  'helm-knob-1': 'Lights: dim, bright, or as they were',
  'pump-toggle-1': 'Atom accelerator',
  'pump-toggle-2': 'Fluid links',
  'pump-toggle-3': 'Mercury feed',
  'pump-toggle-4': 'Circuit breaker',
  'pump-rocker-1': 'Gravity well compensator',
  'pump-rocker-2': 'Hostile action displacement',
  'pump-rocker-3': 'Exterior light',
  'pump-rocker-4': 'Isomorphic lock',
  'pump-rocker-5': 'Air supply',
  'pump-knob-1': 'Vector tracker',
  'pump-knob-2': 'Zigzag plotter',
  'pump-knob-3': 'Directional unit',
  'pump-dial-1': 'Pressure: five strokes of the pump',
  'phone-toggle-1': 'Telepathic circuits',
  'phone-toggle-2': 'Space-time telegraph',
  'phone-toggle-3': 'Signal booster',
  'phone-toggle-4': 'Ringer',
  'phone-rocker-1': 'Line one',
  'phone-rocker-2': 'Line two',
  'phone-rocker-3': 'Hold',
  'phone-rocker-4': 'Do not disturb',
  'phone-knob-1': 'Tuning',
  'phone-knob-2': 'Fine tuning',
  'phone-dial-1': 'Signal strength',
  'back-toggle-1': 'Time-path indicator',
  'back-toggle-2': 'Vortex drift compensator',
  'back-toggle-3': 'Synchronic feedback circuit',
  'back-toggle-4': 'Blue stabilisers',
  'back-toggle-5': 'Atmospheric shell',
  'back-toggle-6': 'Gravity dampers',
  'back-toggle-7': 'Artron flow',
  'back-button-1': 'Space-time throttle',
  'back-button-2': 'Randomiser: every dial jumps',
  'back-button-3': 'Co-ordinate lock',
  'back-rocker-1': 'Power cell one',
  'back-rocker-2': 'Power cell two',
  'back-rocker-3': 'Power cell three',
  'back-rocker-4': 'Reserve cell',
  'back-knob-1': 'Materialisation trim',
  'back-knob-2': 'Drift',
  'back-knob-3': 'Landing angle',
  'back-dial-1': 'Artron energy',
  'back-dial-2': 'Vortex pressure',
  'back-dial-3': 'Temporal drift',
  'gyro-rocker-1': 'Inertial dampers',
  'gyro-rocker-2': 'Gyroscopic stabiliser',
  'gyro-rocker-3': 'Balance',
  'gyro-rocker-4': 'Ballast',
  'gyro-rocker-5': 'Trim',
  'gyro-rocker-6': 'Level',
  'gyro-knob-1': 'Pitch',
  'gyro-knob-2': 'Roll',
  'gyro-knob-3': 'Yaw',
  'gyro-dial-1': 'Horizon',
  'keys-button-1': 'Carriage return',
  'keys-button-2': 'Line feed',
  'keys-button-3': 'Tab stop',
  'keys-button-4': 'Margin release',
  'keys-slider-1': 'Monitor brightness',
  'keys-slider-2': 'Scanner contrast',
  'keys-dial-1': 'Words a minute',
};

// Gather a control's meshes into one group named for it, so it can be pointed at and moved.
function part(parent, name, x = 0, y = 0, z = 0) {
  const group = new THREE.Group();
  group.name = name;
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

// A lever on a pivot block: the arm is the group returned, turned about x to lean it.
function lever(deck, name, x, z, length, lean, knob, mats) {
  const control = part(deck, name, x, 0, z);
  box(control, 0.05, 0.03, 0.09, mats.iron, 0, 0.015, 0, false);
  cyl(control, 0.012, 0.012, 0.056, mats.brass, 0, 0.034, 0, 8, false).rotation.z = Math.PI / 2;
  const arm = new THREE.Group();
  arm.position.set(0, 0.034, 0);
  arm.rotation.x = lean;
  control.add(arm);
  cyl(arm, 0.007, 0.01, length, mats.steel, 0, length / 2, 0, 6, false);
  ball(arm, 0.024, mats.boss, 0, length, 0, 12, 8, false);   // every lever ends in a black ball (28, 43)
  return arm;
}

// Small fittings of one shape and material, drawn as one instanced mesh wherever on the console
// they sit. Each put() gives back the fitting, whose `at`, `turn` and `size` are set and then
// `place()`d to move it.
function rack(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const kinds = new Map();
  const local = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const turn = new THREE.Euler();
  const spin = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const size = new THREE.Vector3();
  const tint = new THREE.Color();
  function place(item) {
    local.compose(at.set(...item.at), spin.setFromEuler(turn.set(...item.turn)), size.set(...item.size));
    out.multiplyMatrices(item.base, local);
    item.kind.mesh.setMatrixAt(item.index, out);
    item.kind.mesh.instanceMatrix.needsUpdate = true;
  }
  function paint(item, color) {
    item.kind.mesh.setColorAt(item.index, tint.set(color));
    item.kind.mesh.instanceColor.needsUpdate = true;
  }
  return {
    put(geometry, material, holder, where, angle = [0, 0, 0], color = null, scale = [1, 1, 1]) {
      const key = `${geometry.uuid}:${material.uuid}`;
      if (!kinds.has(key)) kinds.set(key, { geometry, material, items: [], mesh: null });
      const kind = kinds.get(key);
      holder.updateWorldMatrix(true, false);
      const item = { kind, index: kind.items.length, base: inverse.clone().multiply(holder.matrixWorld), at: [...where], turn: [...angle], size: [...scale], color };
      item.place = () => place(item);
      item.paint = (hue) => paint(item, hue);
      kind.items.push(item);
      return item;
    },
    done() {
      for (const kind of kinds.values()) {
        const mesh = new THREE.InstancedMesh(kind.geometry, kind.material, kind.items.length);
        kind.mesh = mesh;
        for (const item of kind.items) {
          place(item);
          if (kind.items.some((each) => each.color)) mesh.setColorAt(item.index, tint.set(item.color ?? '#FFFFFF'));
        }
        mesh.computeBoundingSphere();
        root.add(mesh);
      }
    },
  };
}

// The shapes of the small fittings, made once and placed many times.
function shapes() {
  return {
    plate: new THREE.BoxGeometry(0.03, 0.008, 0.042).translate(0, 0.004, 0),
    bat: new THREE.CylinderGeometry(0.0035, 0.005, 0.042, 5).translate(0, 0.021, 0),
    tip: new THREE.SphereGeometry(0.0065, 6, 4),
    button: new THREE.CylinderGeometry(0.012, 0.013, 0.014, 10).translate(0, 0.007, 0),
    collar: new THREE.CylinderGeometry(0.018, 0.019, 0.006, 10).translate(0, 0.003, 0),
    knob: new THREE.CylinderGeometry(0.017, 0.022, 0.028, 10).translate(0, 0.014, 0),
    mark: new THREE.BoxGeometry(0.004, 0.004, 0.016).translate(0, 0.029, -0.008),
    bulb: new THREE.SphereGeometry(0.012, 8, 4, 0, TAU, 0, Math.PI / 2),
    rocker: new THREE.BoxGeometry(0.018, 0.012, 0.03).translate(0, 0.006, 0),
    socket: new THREE.BoxGeometry(0.026, 0.006, 0.04).translate(0, 0.003, 0),
    gauge: new THREE.CylinderGeometry(0.045, 0.048, 0.03, 16).translate(0, 0.015, 0),
    face: new THREE.CircleGeometry(0.039, 16).rotateX(-Math.PI / 2),
    needle: new THREE.BoxGeometry(0.003, 0.002, 0.032).translate(0, 0, -0.013),
    track: new THREE.BoxGeometry(0.3, 0.008, 0.026).translate(0, 0.004, 0),
    grip: new THREE.BoxGeometry(0.04, 0.022, 0.04).translate(0, 0.011, 0),
    stalk: new THREE.CylinderGeometry(0.003, 0.003, 0.03, 4).translate(0, 0.015, 0),
    cap: new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 8),
    rim: new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 8),
    lamp: new THREE.SphereGeometry(0.016, 8, 5),
    key: new THREE.BoxGeometry(0.018, 0.01, 0.018).translate(0, 0.005, 0),
  };
}

// Where a small fitting rests, and where it is after being worked `count` times.
const toggleLean = (fit, on) => (fit.seed % 3 === 1 ? -0.45 : 0.45) * (on ? -1 : 1);
const knobTurn = (fit, count) => fit.seed * 1.37 + count * (Math.PI / 3);
const dialRead = (fit, count) => -1.1 + 2.2 * (0.5 + 0.5 * Math.sin(fit.seed * 2.3 + count * 1.9));
const slideAt = (fit, on) => (on ? 0.1 : -0.1) * (fit.seed % 2 ? -1 : 1);

// Put a small fitting where it is after `count` workings, `on` or not, `p` of the way there from
// where it was before. Each kind moves its own way.
function setFit(fit, p, state) {
  const e = ease(p);
  const { x, z } = fit;
  const [a, b] = fit.pieces;
  if (fit.kind === 'toggle' || fit.kind === 'rocker') {
    const lean = mixed(toggleLean(fit, !state.on), toggleLean(fit, state.on), e) * (fit.kind === 'rocker' ? 0.55 : 1);
    a.turn = [lean, 0, 0];
    a.place();
    if (b) {
      b.at = [x, 0.008 + 0.042 * Math.cos(lean), z + 0.042 * Math.sin(lean)];
      b.place();
    }
  } else if (fit.kind === 'button') {
    a.at = [x, 0.003 - 0.008 * swing(p), z];
    a.place();
  } else if (fit.kind === 'knob') {
    const turn = mixed(knobTurn(fit, state.count - 1), knobTurn(fit, state.count), e);
    a.turn = [0, turn, 0];
    b.turn = [0, turn, 0];
    a.place();
    b.place();
  } else if (fit.kind === 'dial') {
    const settle = Math.sin(p * Math.PI * 3) * (1 - p) * 0.35;
    fit.reading = mixed(dialRead(fit, state.count - 1), dialRead(fit, state.count), e) + settle;
    a.turn = [0, fit.reading, 0];
    a.place();
  } else if (fit.kind === 'slider') {
    a.at = [x + mixed(slideAt(fit, !state.on), slideAt(fit, state.on), e), 0.004, z];
    a.place();
  }
}

// Join every part of the console that never moves into one mesh for each material, so the whole
// console costs few draw calls. What moves, is pointed at, or has a picture drawn on it is left
// as it is, but for the engraved plates, which all share one picture.
function settle(root, moving) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const loose = [];
  root.traverse((child) => {
    if (!child.isMesh || child.isInstancedMesh || (child.material.map && !child.material.userData.joined) || child.material.visible === false) return;
    for (let at = child.parent; at && at !== root; at = at.parent) if (moving.has(at) || at.name.startsWith('tardis-')) return;
    loose.push(child);
  });
  const piles = new Map();
  for (const mesh of loose) {
    const piece = (mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()).applyMatrix4(inverse.clone().multiply(mesh.matrixWorld));
    if (!piles.has(mesh.material)) piles.set(mesh.material, []);
    piles.get(mesh.material).push(piece);
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  for (const [material, pieces] of piles) merge(root, pieces, material);
}

// A group lying on panel k: its origin in the middle of the panel's plane, +y out of the panel,
// +z down its slope toward the rim.
function deckOf(parent, k) {
  const arm = new THREE.Group();
  arm.rotation.y = (k * Math.PI) / 3;
  parent.add(arm);
  const deck = new THREE.Group();
  deck.position.set(0, LEVEL, CENTRE);
  deck.rotation.x = SLOPE;
  arm.add(deck);
  return deck;
}

// One panel's plane between its two buttresses, from the drum out under the collar's lip, `lift`
// above the plane; its texture is laid across the panel.
function panelGeometry(lift) {
  const position = [];
  const uv = [];
  const index = [];
  const rings = 3;
  const round = 6;
  for (let i = 0; i <= rings; i += 1) {
    const r = FOOT - 0.03 + (EDGE - FOOT + 0.03) * (i / rings);
    for (let j = 0; j <= round; j += 1) {
      const [x, z] = onPanel(r, -Math.PI / 6 + (Math.PI / 3) * (j / round));
      position.push(x, lift, z);
      uv.push((x + 0.62) / 1.24, 1 - (z + 0.32) / 0.76);
    }
  }
  for (let i = 0; i < rings; i += 1) {
    for (let j = 0; j < round; j += 1) {
      const a = i * (round + 1) + j;
      const b = a + round + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A solid turned about the console's upright axis from a profile of [r, y], foot first.
function lathe(parent, profile, material, segments) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments), material);
  parent.add(mesh);
  return mesh;
}

// What else stands on each panel, as [x, z, reach] in its coordinates, so the salvage heaped
// round it keeps clear; on the near panel, where eggs.js lays its small things.
const PROPS = [
  [[-0.02, 0.02, 0.15], [-0.158, 0.105, 0.12], [0.144, -0.074, 0.05], [0.194, -0.074, 0.05], [0.324, 0.167, 0.06], [0.1, 0.0, 0.03]],
  [[-0.1, -0.012, 0.08], [0.144, -0.099, 0.09], [0.108, 0.155, 0.04], [0.18, 0.155, 0.04], [0.252, 0.155, 0.04], [0.317, 0.031, 0.07], [0.223, 0.068, 0.05]],
  [[-0.173, 0.037, 0.12], [0.216, -0.074, 0.05], [-0.086, -0.167, 0.05], [0.086, -0.167, 0.05], [-0.19, 0.11, 0.06]],
  [[0.13, -0.074, 0.09], [-0.144, 0.45, 0.06]],
  [[0.036, -0.031, 0.08], [-0.2, -0.031, 0.08], [-0.216, 0.136, 0.05], [0.216, 0.136, 0.05], [0.324, 0.105, 0.05]],
  [[-0.1, 0.02, 0.14], [0.1, 0.21, 0.13], [0.25, -0.16, 0.09], [0.04, 0.12, 0.03]],
];
const REACH = { toggle: 0.03, button: 0.025, rocker: 0.025, knob: 0.03, dial: 0.055, slider: 0.05 };

// Whether a thing `r` across at x, z on panel k is clear of the panel's edges, its buttresses and
// everything else on it.
function clearOn(k, x, z, r, taken) {
  const a = CENTRE + z * Math.cos(SLOPE);
  const out = Math.hypot(a, x);
  if (out < FOOT + 0.04 + r || out > EDGE - 0.07 - r) return false;
  if (Math.abs(x) > a * Math.tan(Math.PI / 6) - 0.065 - r) return false;
  return taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > tr + r + 0.01);
}

// A console leg along a smooth curve through `points` (in the leg's own frame: x across, z out
// from the console), round in section with the girth `girths` gives at each point, knotted a
// little, flattening into a broad foot over its last part. Its frames keep x across all the way,
// so the section never flips where the line turns from curling out to curling in.
function legGeometry(points, girths, segs, sides, seed) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const across = new THREE.Vector3(1, 0, 0);
  const c = new THREE.Vector3();
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  const position = [];
  const uv = [];
  const index = [];
  const length = curve.getLength();
  const round = Math.max(1, Math.round((TAU * 0.1) / 0.25));
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, c);
    curve.getTangentAt(u, t);
    n.crossVectors(t, across).normalize();
    const at = u * (girths.length - 1);
    const j0 = Math.min(girths.length - 2, Math.floor(at));
    const g = girths[j0] + (girths[j0 + 1] - girths[j0]) * (at - j0);
    const foot = Math.max(0, (u - 0.82) / 0.18) ** 1.5;            // how far into the foot
    const knot = 1 + 0.08 * Math.sin(u * 19 + seed) + 0.05 * Math.sin(u * 47 + seed * 2);
    const w = g * knot * (0.85 + 0.3 * foot);      // a bony limb, a little wider than deep, a small flare at the floor (19, 39)
    const h = g * knot * (0.62 - 0.12 * foot);      // and lying close on the collar
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const k = 1 + 0.07 * Math.sin(a * 3 + u * 9 + seed) + 0.04 * Math.sin(a * 5 - u * 17);
      const x = Math.cos(a) * w * k;
      const y = Math.sin(a) * h * k;
      position.push(c.x + x * across.x + y * n.x, c.y + x * across.y + y * n.y, c.z + x * across.z + y * n.z);
      uv.push((j / sides) * round, (u * length) / 0.25 + seed);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// The fat round console: the mesh-clad pedestal, the dark bowl, the cream collar with its slots and
// lip, six coral legs, the six green panels under their glass crowded with controls and
// salvage, the helm's engraved block, the bolster by the seat, the drum round the rotor's foot and
// the monitor on its jointed arm. Returns every part that moves.
function consoleUnit(root, mats) {
  const lamp = basic('#FFFFFF', { fog: false });
  const paint = std('#FFFFFF', { rough: 0.4 });
  const red = std(RED, { rough: 0.4 });
  const yellow = std(YELLOW, { rough: 0.4 });
  const cream = std(CREAM, { rough: 0.6 });
  const black = metal(std(INK, { rough: 0.4 }), { grime: 0.35, chips: 0.02, bare: '#4A3A2A', bareRough: 0.6, bareMetal: 0, relief: 0.15 });  // bakelite, rubbed
  const wood = std('#6A4426', { rough: 0.8 });
  const chrome = std(CHROME, { rough: 0.25, metal: 0.6 });
  const scale = std('#FFFFFF', { rough: 0.7, emissive: '#FFFFFF', ei: 0.3 });  // cream faces, not the amber the walls throw on them
  scale.map = canvasTex(128, 128, drawGauge);
  scale.emissiveMap = scale.map;
  const F = shapes();
  const fits = rack(root);
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const cell = new THREE.BoxGeometry(1, 1, 1);
  const twinkle = [];
  const bulb = (holder, x, y, z, color) => {
    fits.put(F.collar, mats.brass, holder, [x, y, z]);
    const item = fits.put(F.bulb, lamp, holder, [x, y + 0.005, z], [0, 0, 0], color);
    twinkle.push(item);
    return item;
  };

  // The pedestal, clad in perforated sheet, on a ring at the floor (19, 21).
  const cladding = std('#FFFFFF', { rough: 0.6, metal: 0.4 });
  cladding.map = canvasTex(256, 128, drawCladding);
  cladding.map.wrapS = THREE.RepeatWrapping;
  cladding.map.repeat.set(6, 1);
  cladding.emissive.set('#FFB070');
  cladding.emissiveIntensity = 0.9;
  cladding.emissiveMap = canvasTex(256, 128, drawCladdingGlow);
  cladding.emissiveMap.wrapS = THREE.RepeatWrapping;
  cladding.emissiveMap.repeat.set(6, 1);
  metal(cladding, { grime: 0.5, chips: 0, relief: 0 });
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.36, 36, 1, true), cladding);
  pedestal.position.y = 0.18;
  // The drum under the bowl is packed: dark ribs round the grille, small lamps, cable down to the
  // floor (19, 21).
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.06), mats.iron);
    rib.position.set(0.575 * Math.sin(a), 0.18, 0.575 * Math.cos(a));
    rib.rotation.y = a;
    root.add(rib);
    if (i % 2 === 1) {
      const glowLamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), basic(i % 2 ? '#FFD890' : '#9CFFE0', { fog: false }));
      glowLamp.position.set(0.6 * Math.sin(a + 0.26), 0.26, 0.6 * Math.cos(a + 0.26));
      root.add(glowLamp);
    }
    if (i % 2 === 0) tube(root, [[0.6, 0.34], [0.62, 0.22], [0.64, 0.09], [0.76, 0.01]].map(([r, y], j) => [r * Math.sin(a + 0.09 + 0.02 * j), y, r * Math.cos(a + 0.09 + 0.02 * j)]), 0.022, mats.rubber, 6, 4);
  }
  root.add(pedestal);
  lathe(root, [[0.68, 0], [0.68, 0.04], [0.62, 0.06], [0.58, 0.07]], mats.iron, 32);
  const bowl = std('#FFFFFF', { rough: 0.5, metal: 0.4 });             // dark bronze louvres under the collar; drawBowl gives the tone (19, 21)
  metal(bowl, { grime: 0.6, chips: 0.02, relief: 0.2 });
  bowl.map = canvasTex(64, 256, drawBowl);
  // The bowl under the collar: a deep round cap curving in from under the collar's bulge to the
  // narrow pedestal, about as deep as the collar is tall, two dark bands round it (19, 21).
  const BOWL = [[0.42, 0.34], [0.55, 0.345], [0.68, 0.37], [0.8, 0.405], [0.91, 0.45], [1.0, 0.5], [1.07, 0.56], [1.11, 0.61], [1.13, 0.665]];
  lathe(root, BOWL, bowl, 36);
  const ribs = new THREE.TorusGeometry(1, 0.014, 3, 32).rotateX(Math.PI / 2);
  for (const [r, y] of [[0.8, 0.405], [1.0, 0.5]]) {
    const band = new THREE.Mesh(ribs, mats.iron);
    band.scale.set(r, 1, r);
    band.position.y = y;
    root.add(band);
  }
  // Cables looped under the bowl and run out across the floor.
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * TAU + 0.4;
    const b = a + 0.3 + 0.1 * (i % 2);
    tube(root, [[0.85, 0.4], [0.9, 0.3], [1.05, 0.12], [1.3, 0.02], [1.75, 0.015]].map(([r, y], j) => [r * Math.sin(a + 0.04 * j), y, r * Math.cos(a + 0.04 * j)]), 0.018, i % 2 ? mats.rubber : mats.iron, 12, 5);
    tube(root, [[1.12, 0.6], [1.06, 0.5], [0.96, 0.44], [0.86, 0.4]].map(([r, y], j) => [r * Math.sin(b + 0.05 * j), y, r * Math.cos(b + 0.05 * j)]), 0.014, mats.rubber, 8, 4);
  }

  // The collar: cream, ribbed, slotted all round, its paint cracked, its rounded lip standing
  // proud of the glass (19, 29, 30).
  // The set lights it from all round, so its own paint lifts it to the pale cream the frames show
  // where the room's amber pools and the rotor's green would leave it brown.
  const collar = std('#F2B48C', { rough: 0.5, flat: false, emissive: '#E8B080', ei: 0.26 });
  metal(collar, { scale: 3, grime: 0.85, chips: 0.035, bare: '#5A4A32', bareRough: 0.8, bareMetal: 0.1, relief: 0.45, dirt: '#3A2C1A' });  // aged cream: grime in the ribs and the cracks, chips through to dark (19, 29)
  collar.map = canvasTex(1024, 256, drawCollar);
  collar.map.wrapS = THREE.RepeatWrapping;
  collar.map.repeat.set(6, 1);
  collar.emissiveMap = collar.map;
  lathe(root, COLLAR, collar, 48);

  // The six coral legs between the panels (19, 21, 26, 29, 39): round, thigh-thick tan coral
  // lying on the console, from a narrow rib on the panels' edge at the drum, over the lip, down the
  // collar's bulge and the bowl as it curves in, to a broad foot on the floor close under it. In
  // the struts' rough porous sand coral (mats.sand), lifted a little so the bowl's shade does not
  // turn it orange, but not so much its round shading goes flat.
  const limb = mats.sand.clone();
  limb.emissive.set('#6E6048');                    // the struts' pale tan, not an orange varnish or a mossy green (19, 26, 45)
  limb.emissiveIntensity = 0.16;                   // enough light of its own to stay tan by the top's glow; the flight's green still takes it (25)
  bone(limb);                                      // pitted and ridged as the struts are (worn.js)
  for (let i = 0; i < 6; i += 1) {
    const leg = new THREE.Group();
    leg.rotation.y = (i / 6) * TAU + Math.PI / 6;
    root.add(leg);
    leg.add(new THREE.Mesh(legGeometry(LEG.map(([r, y], j) => [0.015 * Math.sin(j * 1.1 + i * 2.3), y - (j < 3 ? SINK * GIRTH[j] : 0), r - (j >= 3 && j < 13 ? SINK * GIRTH[j] : 0)]), GIRTH, 22, 8, i * 2.3), limb));
  }

  // The bolster: cream padding along the collar by the seat (26).
  const padding = leather(std('#D8CBAA', { rough: 0.6, flat: false, emissive: '#D8CBAA', ei: 0.3 }));
  for (let i = 0; i < 6; i += 1) {
    const a = 1.72 + i * 0.13;
    const pillow = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), padding);
    pillow.scale.set(0.068, 0.06, 0.092);
    pillow.position.set(1.36 * Math.sin(a), 0.86, 1.36 * Math.cos(a));
    pillow.rotation.y = a + Math.PI / 2;
    root.add(pillow);
  }

  // The drum round the rotor's foot: dark metal in bands, one of them lit green (27, 29).
  lathe(root, [[0.5, 1.1], [FOOT, 1.11], [0.575, 1.16], [0.575, 1.19], [0.548, 1.2], [0.548, 1.23], [0.565, 1.235], [0.565, 1.255], [0.53, 1.275], [0.4, 1.28]], mats.steel, 48);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.578, 0.007, 4, 48).rotateX(Math.PI / 2), basic('#6CFFD0', { fog: false }));
  band.position.y = 1.175;
  root.add(band);

  // The six panels: the green bed lit from under it, and the dark glass over it (24, 29, 30).
  const decks = [];
  const faces = [];
  const crustBump = canvasTex(384, 236, drawCrustBump);
  // The clear plates over the insets and the paper's place: near clear, no green of their own.
  const glass = std('#8FB8A8', { rough: 0.3, metal: 0.1, opacity: 0.05, flat: false });
  for (let k = 0; k < 6; k += 1) {
    const deck = deckOf(root, k);
    decks.push(deck);
    const face = new THREE.MeshStandardMaterial({ roughness: 0.55, metalness: 0.2, emissive: '#FFFFFF', emissiveIntensity: 1.1 });
    face.map = canvasTex(384, 236, drawPanelBed(k + 1));
    face.emissiveMap = canvasTex(384, 236, drawPanelGlow(k + 1));
    face.bumpMap = crustBump;
    face.bumpScale = 1.3;
    deck.add(new THREE.Mesh(panelGeometry(-0.012), face));
    deck.add(new THREE.Mesh(panelGeometry(0.002), glass));
    faces.push(face);
  }

  // Every small fitting on the glass.
  const fit = {};
  const taken = decks.map((_, k) => [...PROPS[k]]);
  for (const item of SMALL) {
    const deck = decks[item.deck];
    const { x, z, kind, color } = item;
    taken[item.deck].push([x, z, REACH[kind]]);
    if (kind === 'slider') for (const dx of [-0.12, 0.12]) taken[item.deck].push([x + dx, z, 0.03]);
    let pieces = [];
    let size = [0.04, 0.05, 0.05];
    if (kind === 'toggle') {
      fits.put(F.plate, mats.iron, deck, [x, 0, z]);
      pieces = [fits.put(F.bat, chrome, deck, [x, 0.008, z]), fits.put(F.tip, paint, deck, [x, 0.05, z], [0, 0, 0], color)];
      size = [0.034, 0.06, 0.07];
    } else if (kind === 'button') {
      fits.put(F.collar, mats.iron, deck, [x, 0, z]);
      pieces = [fits.put(F.button, paint, deck, [x, 0.003, z], [0, 0, 0], color)];
      size = [0.04, 0.03, 0.04];
    } else if (kind === 'rocker') {
      fits.put(F.socket, mats.iron, deck, [x, 0, z]);
      pieces = [fits.put(F.rocker, paint, deck, [x, 0.004, z], [0, 0, 0], color)];
      size = [0.03, 0.03, 0.045];
    } else if (kind === 'knob') {
      pieces = [fits.put(F.knob, black, deck, [x, 0, z]), fits.put(F.mark, cream, deck, [x, 0, z])];
      size = [0.05, 0.04, 0.05];
    } else if (kind === 'dial') {
      fits.put(F.gauge, mats.steel, deck, [x, 0, z]);
      fits.put(F.face, scale, deck, [x, 0.031, z]);
      pieces = [fits.put(F.needle, red, deck, [x, 0.033, z])];
      size = [0.1, 0.04, 0.1];
    } else if (kind === 'slider') {
      fits.put(F.track, black, deck, [x, 0, z]);
      pieces = [fits.put(F.grip, mats.steel, deck, [x, 0.004, z])];
      size = [0.32, 0.04, 0.05];
    }
    const control = part(deck, `tardis-${item.id}`, x, 0.02, z);
    const ghost = new THREE.Mesh(cell, hidden);
    ghost.scale.set(...size);
    control.add(ghost);
    fit[item.id] = { ...item, pieces, reading: 0 };
  }
  const [helm, right, back, far, left, near] = decks;

  // The helm (28): a cast grey block engraved with circular Gallifreyan, two red lamps on its bed,
  // a round dial in a square bezel at its front, coiled wires, and on its side the lever with the
  // black ball that takes the ship off. The handbrake on its ratchet beside it, a pair of small
  // levers, a crank and lamps. A lamp by each of the two that fly the ship is green when it will.
  // Cast grey, not polished: with nothing in the room for it to mirror, a metal finish reads black.
  const engraved = std('#BEC2C4', { rough: 0.45, metal: 0.35, emissive: '#5C6064', ei: 0.4 });
  const cast = std('#8E9498', { rough: 0.45, metal: 0.4, emissive: '#30343A', ei: 0.3 });
  engraved.map = canvasTex(512, 200, drawEngraved);
  engraved.emissiveMap = engraved.map;
  const block = part(helm, 'tardis-flight', -0.02, 0, 0.02);
  box(block, 0.15, 0.02, 0.25, cast, 0, 0.01, 0, false);
  for (const sx of [-0.062, 0.062]) {
    const wall = box(block, 0.03, 0.11, 0.24, engraved, sx, 0.065, -0.005, false);
    wall.rotation.x = 0.12;
  }
  box(block, 0.12, 0.13, 0.04, engraved, 0, 0.075, -0.11, false);
  box(block, 0.1, 0.02, 0.2, cast, 0, 0.048, 0.0, false).rotation.x = -0.28;
  const bezel = new THREE.Group();
  bezel.position.set(0, 0.06, 0.125);
  bezel.rotation.x = -0.2;
  block.add(bezel);
  box(bezel, 0.056, 0.056, 0.024, mats.steel, 0, 0, 0, false);
  cyl(bezel, 0.019, 0.019, 0.006, mats.iron, 0, 0, 0.011, 16, false).rotation.x = Math.PI / 2;
  const dialFaceHelm = new THREE.Mesh(new THREE.CircleGeometry(0.015, 20), scale);
  dialFaceHelm.position.z = 0.0145;
  bezel.add(dialFaceHelm);
  cyl(bezel, 0.004, 0.004, 0.006, mats.steel, 0, 0, 0.017, 10, false).rotation.x = Math.PI / 2;
  const redLamp = basic('#FF3A22', { fog: false });
  for (const sx of [-0.026, 0.026]) {
    cyl(block, 0.011, 0.012, 0.01, cast, sx, 0.065, 0.02, 10, false);
    ball(block, 0.0075, redLamp, sx, 0.071, 0.02, 10, 6, false);
  }
  coil(block, [-0.05, 0.1, -0.12], [-0.1, 0.03, -0.2], 7, 0.012, 0.0025, mats.copper);
  coil(block, [0.04, 0.11, -0.12], [0.07, 0.02, -0.22], 6, 0.01, 0.0022, mats.steel);
  cyl(block, 0.02, 0.02, 0.03, mats.iron, 0.085, 0.07, 0.0, 10, false).rotation.z = Math.PI / 2;
  const flight = new THREE.Group();
  flight.position.set(0.1, 0.07, 0.0);
  flight.rotation.x = -0.55;
  block.add(flight);
  box(flight, 0.014, 0.2, 0.03, mats.steel, 0, 0.1, 0, false);
  ball(flight, 0.03, black, 0, 0.215, 0, 14, 10, false);
  const brake = part(helm, 'tardis-handbrake', -0.17, 0, 0.1);
  brake.rotation.y = 0.12;
  box(brake, 0.05, 0.03, 0.2, mats.iron, 0, 0.015, 0, false);
  const ratchet = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 4, 16, Math.PI * 0.55), mats.steel);
  ratchet.rotation.set(0, Math.PI / 2, Math.PI * 0.22);
  ratchet.position.set(0.02, 0.03, 0.02);
  brake.add(ratchet);
  const handle = new THREE.Group();
  handle.position.set(0, 0.03, 0.07);
  handle.rotation.x = -0.35;
  brake.add(handle);
  cyl(handle, 0.01, 0.013, 0.26, chrome, 0, 0.13, 0, 8, false);
  cyl(handle, 0.018, 0.017, 0.09, mats.rubber, 0, 0.23, 0, 10, false);
  cyl(handle, 0.008, 0.008, 0.02, red, 0, 0.285, 0, 8, false);
  const helmLevers = [lever(helm, 'tardis-helm-lever-1', 0.144, -0.074, 0.12, 0.3, yellow, mats), lever(helm, 'tardis-helm-lever-2', 0.194, -0.074, 0.12, -0.3, black, mats)];
  rod(helm, [0.324, 0, 0.167], [0.324, 0.06, 0.167], 0.008, mats.iron);
  const crank = part(helm, 'tardis-crank', 0.324, 0.06, 0.167);
  crank.add(new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 4, 16), mats.brass));
  rod(crank, [0, 0, 0], [0.042, 0.042, 0], 0.006, wood);
  ball(crank, 0.012, wood, 0.042, 0.042, 0, 6, 4, false);
  for (const [x, z, color] of [[0.21, 0.07, '#6CFFB8'], [0.245, 0.07, '#FFD25A'], [-0.302, -0.037, '#FFD25A'], [-0.266, -0.037, '#6CFFB8']]) bulb(helm, x, 0, z, color);
  const ready = {};
  const readyLamp = (holder, x, z) => {
    fits.put(F.collar, mats.brass, holder, [x, 0, z]);
    return fits.put(F.lamp, lamp, holder, [x, 0.012, z], [0, 0, 0], '#1E2A22', [0.8, 0.8, 0.8]);
  };
  ready.flight = readyLamp(helm, 0.1, 0.0);
  ready.handbrake = readyLamp(helm, -0.1, 0.21);

  // Front right: the bicycle pump standing in its clamp, its hose run to its dial; the bell on its
  // bracket; three small levers, a valve wheel lying flat, and a glass ball in a cup.
  const pump = part(right, 'tardis-pump', -0.1, 0, -0.012);
  cyl(pump, 0.026, 0.028, 0.26, std('#2C4A7A', { rough: 0.35, metal: 0.2 }), 0, 0.13, 0, 12, false);
  cyl(pump, 0.03, 0.03, 0.018, chrome, 0, 0.26, 0, 12, false);
  box(pump, 0.12, 0.01, 0.04, mats.iron, 0, 0.005, 0, false);
  const clamp = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 4, 14), mats.steel);
  clamp.rotation.x = Math.PI / 2;
  clamp.position.y = 0.1;
  pump.add(clamp);
  const plunger = new THREE.Group();
  pump.add(plunger);
  cyl(plunger, 0.006, 0.006, 0.1, chrome, 0, 0.3, 0, 6, false);
  cyl(plunger, 0.014, 0.012, 0.15, wood, 0, 0.355, 0, 8, false).rotation.z = Math.PI / 2;
  const [pdx, pdz] = fitted(-0.24, 0.2);
  tube(right, [[-0.08, 0.02, 0.0], [-0.06, 0.05, 0.06], [pdx + 0.03, 0.03, pdz - 0.02], [pdx, 0.02, pdz]], 0.008, black, 14, 5);
  for (const sx of [0.108, 0.18]) box(right, 0.01, 0.13, 0.01, mats.steel, sx, 0.065, -0.099, false);
  box(right, 0.09, 0.012, 0.012, mats.steel, 0.144, 0.13, -0.099, false);
  const bell = part(right, 'tardis-bell', 0.144, 0.125, -0.099);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.042, 0.065, 14, 1, true), std('#C89A44', { rough: 0.3, metal: 0.3, side: THREE.DoubleSide }));
  cup.position.y = -0.04;
  bell.add(cup);
  ball(bell, 0.018, mats.brass, 0, -0.007, 0, 10, 8, false);
  ball(bell, 0.01, mats.iron, 0, -0.075, 0, 8, 6, false);
  const rightLevers = [0.108, 0.18, 0.252].map((sx, i) => lever(right, `tardis-right-lever-${i + 1}`, sx, 0.155, 0.08, 0.4, [black, red, black][i], mats));
  cyl(right, 0.008, 0.008, 0.04, mats.iron, 0.317, 0.02, 0.031, 6, false);
  const valve = part(right, 'tardis-valve', 0.317, 0.04, 0.031);
  valve.add(new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.008, 6, 18), red).rotateX(Math.PI / 2));
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) box(valve, 0.1, 0.006, 0.006, mats.iron, 0, 0, 0, false).rotation.y = a;
  ball(valve, 0.012, mats.brass, 0, 0.004, 0, 8, 6, false);
  for (const [x, z, color] of [[0.058, 0.025, '#FF6A3A'], [0.094, 0.025, '#6CFFB8'], [0.216, -0.037, '#FFD25A']]) bulb(right, x, 0, z, color);
  const glassBall = std('#D8F4FF', { rough: 0.05, metal: 0.2, opacity: 0.42, flat: false });
  const orb = (deck, x, z) => {
    cyl(deck, 0.032, 0.022, 0.026, mats.steel, x, 0.013, z, 12, false);
    ball(deck, 0.036, glassBall, x, 0.058, z, 12, 8, false);
    ball(deck, 0.012, basic('#BFFFE8', { fog: false }), x, 0.05, z, 6, 4, false);
  };
  orb(right, 0.223, 0.068);

  // Back right: the Trimphone, its slim handset across its top and its dial in its sloping front,
  // its coiled cord; and the spring.
  const phone = new THREE.Group();
  phone.position.set(-0.173, 0, 0.037);
  phone.rotation.y = 0.25;
  back.add(phone);
  const grey = std('#8C9094', { rough: 0.45 });
  const ivory = std('#E8E4DA', { rough: 0.35 });
  box(phone, 0.12, 0.022, 0.19, grey, 0, 0.011, 0, false);
  const shell = box(phone, 0.105, 0.032, 0.15, ivory, 0, 0.036, -0.012, false);
  shell.rotation.x = -0.1;
  box(phone, 0.022, 0.012, 0.15, grey, 0, 0.058, -0.012, false).rotation.x = -0.1;
  const dialFace = sign(phone, 0.056, 0.056, drawPhoneDial, { y: 0.04, z: 0.08, rx: -0.72, ppm: 1400, transparent: true });
  const finger = new THREE.Mesh(new THREE.RingGeometry(0.024, 0.029, 20), chrome);
  finger.rotation.x = -0.72;
  finger.position.set(0, 0.0405, 0.0805);
  phone.add(finger);
  const handset = part(phone, 'tardis-phone', 0, 0.072, -0.012);
  handset.rotation.x = -0.1;
  box(handset, 0.03, 0.018, 0.17, ivory, 0, 0, 0, false);
  for (const sz of [-0.072, 0.072]) box(handset, 0.042, 0.026, 0.05, ivory, 0, 0.004, sz, false);
  box(handset, 0.044, 0.004, 0.044, grey, 0, 0.018, -0.072, false);
  const ghostPhone = new THREE.Mesh(cell, hidden);
  ghostPhone.scale.set(0.13, 0.1, 0.2);
  ghostPhone.position.y = -0.03;
  handset.add(ghostPhone);
  coil(back, [-0.23, 0.02, 0.07], [-0.15, 0.0, 0.17], 9, 0.009, 0.0025, grey);
  cyl(back, 0.02, 0.026, 0.02, mats.steel, 0.216, 0.01, -0.074, 10, false);
  const spring = part(back, 'tardis-spring', 0.216, 0.02, -0.074);
  coil(spring, [0, 0, 0], [0, 0.16, 0], 6, 0.016, 0.003, chrome);
  ball(spring, 0.024, red, 0, 0.18, 0, 10, 8, false);
  lever(back, 'tardis-back-lever-1', -0.086, -0.167, 0.22, 0.25, red, mats);
  lever(back, 'tardis-back-lever-2', 0.086, -0.167, 0.22, 0.1, yellow, mats);
  for (const [x, z, color] of [[0.144, 0.0, '#6CFFB8'], [0.18, 0.0, '#FF6A3A'], [0.216, 0.0, '#FFD25A']]) bulb(back, x, 0, z, color);

  // Back: the helmic regulator standing up, the mallet hanging ready on its hook over the collar.
  cyl(far, 0.012, 0.012, 0.12, mats.iron, 0.13, 0.06, -0.074, 6, false);
  const wheel = part(far, 'tardis-wheel', 0.13, 0.14, -0.074);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.01, 6, 20), red));
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) box(wheel, 0.13, 0.008, 0.008, mats.iron, 0, 0, 0, false).rotation.z = a;
  ball(wheel, 0.016, mats.brass, 0, 0, 0, 8, 6, false);
  const hook = new THREE.Group();
  hook.position.set(-0.144, 0.07, 0.55);
  hook.rotation.x = -SLOPE;
  far.add(hook);
  rod(hook, [0, -0.02, -0.14], [0, 0.02, 0], 0.008, mats.steel);
  rod(hook, [0, 0.02, 0], [0, -0.01, 0.012], 0.006, mats.steel);
  const mallet = part(hook, 'tardis-mallet', 0, -0.01, 0.012);
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 4, 10), mats.rubber);
  loop.rotation.y = Math.PI / 2;
  loop.position.y = -0.01;
  mallet.add(loop);
  cyl(mallet, 0.011, 0.013, 0.22, wood, 0, -0.13, 0, 8, false);
  const head = std('#8A5A30', { rough: 0.7 });
  cyl(mallet, 0.038, 0.038, 0.12, head, 0, -0.26, 0, 12, false).rotation.z = Math.PI / 2;
  for (const sx of [-0.054, 0.054]) cyl(mallet, 0.04, 0.04, 0.012, mats.steel, sx, -0.26, 0, 12, false).rotation.z = Math.PI / 2;
  for (const [x, z, color] of [[0.274, -0.074, '#FF6A3A'], [-0.274, -0.012, '#6CFFB8']]) bulb(far, x, 0, z, color);

  // Back left: the gyroscope in its hoops, the glass dome over its glowing works, two levers, and
  // the second glass ball.
  cyl(left, 0.008, 0.012, 0.1, mats.steel, 0.036, 0.05, -0.031, 6, false);
  cyl(left, 0.03, 0.036, 0.016, mats.iron, 0.036, 0.008, -0.031, 12, false);
  const gyro = part(left, 'tardis-gyro', 0.036, 0.17, -0.031);
  for (const [rx, ry] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.005, 4, 24), mats.brass);
    hoop.rotation.set(rx, ry, 0);
    gyro.add(hoop);
  }
  ball(gyro, 0.018, basic('#6CFFC8', { fog: false }), 0, 0, 0, 8, 6, false);
  const dome = part(left, 'tardis-dome', -0.2, 0, -0.031);
  cyl(dome, 0.064, 0.072, 0.03, mats.iron, 0, 0.015, 0, 16, false);
  const works = new THREE.Group();
  works.position.y = 0.03;
  dome.add(works);
  cyl(works, 0.004, 0.004, 0.06, mats.copper, 0, 0.03, 0, 4, false);
  const ember = basic('#FFC060', { fog: false });
  ball(works, 0.016, ember, 0, 0.065, 0, 8, 6, false);
  const lid = new THREE.Group();
  lid.position.y = 0.03;
  dome.add(lid);
  const domeGlass = basic('#BFF2FF', { opacity: 0.2, additive: true, fog: false });
  lid.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, 1.4, 1), domeGlass));
  ball(lid, 0.008, mats.steel, 0, 0.088, 0, 6, 4, false);
  const domeGlow = glow(dome, '#FFC060', 0.2, 0, 0.09, 0, 0.5);
  const leftLevers = [lever(left, 'tardis-left-lever-1', -0.216, 0.136, 0.18, -0.3, yellow, mats), lever(left, 'tardis-left-lever-2', 0.216, 0.136, 0.18, 0.2, red, mats)];
  for (const [x, z, color] of [[-0.13, 0.037, '#6CFFB8'], [-0.094, 0.037, '#FFD25A'], [0.144, 0.037, '#FF6A3A']]) bulb(left, x, 0, z, color);
  orb(left, 0.324, 0.105);

  // Front left, under the monitor: the keypad in the typewriter's place (29), a tilted pale metal
  // panel with rows of small square keys; sliders in their tracks.
  const keys = part(near, 'tardis-keyboard', -0.1, 0, 0.02);
  keys.rotation.y = 0.08;
  const keyBed = new THREE.Group();
  keyBed.position.y = 0.012;
  keyBed.rotation.x = -0.22;
  keys.add(keyBed);
  box(keys, 0.24, 0.014, 0.15, mats.iron, 0, 0.007, 0, false);
  const pale = std('#B8C4BC', { rough: 0.45, metal: 0.45 });
  box(keyBed, 0.23, 0.026, 0.14, pale, 0, 0.013, 0, false);
  box(keyBed, 0.23, 0.01, 0.03, mats.steel, 0, 0.031, -0.055, false);
  const ghostKeys = new THREE.Mesh(cell, hidden);
  ghostKeys.scale.set(0.26, 0.1, 0.17);
  ghostKeys.position.y = 0.04;
  keys.add(ghostKeys);
  const typed = [];
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const x = -0.091 + col * 0.026;
      const z = -0.028 + row * 0.027;
      typed.push({ x, y: 0.028, z, down: 0, cap: fits.put(F.key, black, keyBed, [x, 0.028, z]) });
    }
  }
  for (const [x, z] of [[-0.075, -0.055], [-0.025, -0.055], [0.025, -0.055], [0.075, -0.055]]) fits.put(F.key, cream, keyBed, [x, 0.038, z], [0, 0, 0], null, [1.6, 1, 0.8]);
  for (const [x, z, color] of [[-0.302, 0.112, '#FFD25A'], [-0.26, 0.112, '#6CFFB8']]) bulb(near, x, 0, z, color);
  ready.keyboard = readyLamp(near, 0.04, 0.12);

  // Salvage heaped over the glass between everything else, almost no glass left bare (27, 29, 30):
  // on each panel first the big pieces (a large glass dome over a green weight, a black tube
  // assembly in brass collars, a ribbed hose looped round, a keypad block), then green glass
  // paperweights, small glass domes, dark domed lids, pale coiled springs, boards and small boxes
  // packed shoulder to shoulder, and loose cable curving over the lot. Each panel's heap is merged
  // into a few meshes, one to a material.
  const board = std('#5E4A32', { rough: 0.75, metal: 0.3 });
  const weight = std('#3FCB82', { rough: 0.12, metal: 0.1, opacity: 0.85, flat: false, emissive: '#1E8A50', ei: 0.6 });
  const bauble = std('#B8FFE0', { rough: 0.05, metal: 0.1, opacity: 0.5, flat: false, emissive: '#3FCB82', ei: 0.5 });
  const spots = [];
  for (let z = -0.22; z <= 0.38; z += 0.038) for (let x = -0.52; x <= 0.52; x += 0.034) spots.push([x, z]);
  const BIG = [[0, 0.2], [-0.2, 0.06], [0.2, 0.06], [0.0, -0.06], [-0.26, 0.26], [0.26, 0.26], [-0.1, 0.3], [0.1, 0.3]];
  decks.forEach((deck, k) => {
    const pile = new THREE.Group();
    const fixed = taken[k].length;
    // Clear of the panel's edges, its buttresses and its controls; salvage may shoulder salvage.
    const free = (x, z, r) => clearOn(k, x, z, r, taken[k].slice(0, fixed)) && taken[k].slice(fixed).every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > 0.62 * (tr + r));
    let big = 0;
    BIG.forEach(([bx, bz], j) => {
      const kind = (j + k) % 4;
      const reach = [0.075, 0.11, 0.09, 0.07][kind];
      if (big >= 3 || !free(bx, bz, reach)) return;
      taken[k].push([bx, bz, reach]);
      big += 1;
      const turn = hash(k * 7 + j) * Math.PI;
      if (kind === 0) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 4, 0, TAU, 0, Math.PI / 2), bauble);
        cap.position.set(bx, 0, bz);
        pile.add(cap);
        ball(pile, 0.03, weight, bx, 0.02, bz, 8, 5, false);
        cyl(pile, 0.075, 0.075, 0.012, mats.brass, bx, 0.006, bz, 14, false);
      } else if (kind === 1) {
        // Three black tubes side by side in two brass collars, lying across the glass.
        const along = [Math.cos(turn), 0, -Math.sin(turn)];
        const side = [Math.sin(turn), 0, Math.cos(turn)];
        for (const o of [-0.026, 0, 0.026]) {
          tube(pile, [-0.1, -0.03, 0.03, 0.1].map((t, q) => [bx + along[0] * t + side[0] * o, 0.024 + 0.006 * (q % 2), bz + along[2] * t + side[2] * o]), 0.014, mats.rubber, 5, 5);
        }
        for (const t of [-0.055, 0.055]) {
          const ring = cyl(pile, 0.05, 0.05, 0.022, mats.brass, bx + along[0] * t, 0.026, bz + along[2] * t, 10, false);
          ring.rotation.set(0, turn, Math.PI / 2);
        }
      } else if (kind === 2) {
        // A ribbed hose looped round on the glass.
        const loop = Array.from({ length: 9 }, (_, q) => {
          const a = turn + (q / 8) * Math.PI * 1.6;
          return [bx + 0.065 * Math.cos(a), 0.016 + 0.01 * Math.sin(q), bz + 0.065 * Math.sin(a)];
        });
        tube(pile, loop, 0.016, mats.iron, 12, 5);
      } else {
        const block = box(pile, 0.12, 0.03, 0.085, mats.steel, bx, 0.015, bz, false);
        block.rotation.y = turn;
        for (let q = 0; q < 12; q += 1) {
          const u = ((q % 4) - 1.5) * 0.026;
          const v = (Math.floor(q / 4) - 1) * 0.024;
          const key = box(pile, 0.018, 0.01, 0.017, q % 5 ? padding : mats.rubber, bx + u * Math.cos(turn) + v * Math.sin(turn), 0.034, bz - u * Math.sin(turn) + v * Math.cos(turn), false);
          key.rotation.y = turn;
        }
      }
    });
    let n = 0;
    let springs = 0;
    spots.forEach(([sx, sz], i) => {
      const x = sx + (hash(k * 13 + i) - 0.5) * 0.016;
      const z = sz + (hash(k * 29 + i) - 0.5) * 0.016;
      const kind = (n + k + Math.floor(hash(i * 0.7 + k) * 3)) % 9;
      const r = kind === 0 || kind === 5 ? 0.024 + 0.014 * hash(i + k) : kind === 1 ? 0.03 + 0.012 * hash(i * 3 + k) : kind === 3 ? 0.04 : kind === 7 ? 0.026 + 0.012 * hash(i + k) : 0.024;
      if (!free(x, z, r)) return;
      if (kind === 2 && springs >= 1) return;
      taken[k].push([x, z, r]);
      n += 1;
      const turn = hash(i * 1.3 + k) * 3;
      if (kind === 0 || kind === 5) ball(pile, r, (k + i) % 4 === 0 ? weight : (k + i) % 2 ? mats.rust : mats.brass, x, r * 0.55, z, 6, 3, false);
      else if (kind === 7) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 2, 0, TAU, 0, Math.PI / 2), bauble);
        cap.position.set(x, 0, z);
        pile.add(cap);
      } else if (kind === 1) {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 6, 2, 0, TAU, 0, Math.PI / 2), mats.iron);
        cap.position.set(x, 0, z);
        pile.add(cap);
      } else if (kind === 2) {
        springs += 1;
        coil(pile, [x, 0, z], [x + 0.01, 0.06, z - 0.01], 4, 0.018, 0.0028, padding);
      } else if (kind === 3) {
        box(pile, 0.08, 0.006, 0.06, board, x, 0.004, z, false).rotation.y = turn;   // a circuit board
        box(pile, 0.02, 0.014, 0.016, mats.iron, x + 0.012, 0.014, z, false).rotation.y = turn;
      } else if (kind === 4) box(pile, 0.05, 0.03, 0.04, mats.steel, x, 0.015, z, false).rotation.y = turn;
      else if (kind === 8) {
        const t2 = hash(i * 2.1 + k) * Math.PI;
        tube(pile, [[x - 0.04 * Math.cos(t2), 0.014, z - 0.04 * Math.sin(t2)], [x, 0.022, z], [x + 0.04 * Math.cos(t2), 0.014, z + 0.04 * Math.sin(t2)]], 0.014, mats.rubber, 4, 4);
      } else cyl(pile, 0.016, 0.018, 0.05 + 0.03 * hash(i + k * 7), k % 2 ? mats.brass : mats.copper, x, 0.03, z, 6, false);
    });
    // Loose cable curving over the heap: long, smooth sags, not kinked lines.
    for (let c = 0; c < 2; c += 1) {
      const flip = (k + c) % 2 ? -1 : 1;
      const z0 = -0.14 + 0.13 * c + 0.02 * (k % 3);
      const loose = Array.from({ length: 7 }, (_, q) => {
        const u = q / 6;
        return [flip * (-0.36 + 0.72 * u), 0.045 + 0.02 * Math.sin(u * Math.PI * 2 + c), z0 + 0.05 * Math.sin(u * Math.PI * 1.5 + c * 1.3)];
      });
      tube(pile, loose, 0.006 + 0.003 * (c % 2), c % 2 ? mats.rubber : mats.iron, 10, 4);
    }
    // One mesh a material for the whole heap.
    const gather = heap(deck);
    pile.updateMatrixWorld(true);
    pile.traverse((mesh) => {
      if (!mesh.isMesh) return;
      gather.put(mesh.material, mesh.geometry, mesh.position.toArray(), [mesh.rotation.x, mesh.rotation.y, mesh.rotation.z], mesh.scale.toArray());
    });
    gather.done();
  });
  fits.done();
  for (const each of Object.values(fit)) setFit(each, 1, { on: false, count: 0 });
  fit['pump-dial-1'].pieces[0].turn = [0, -1.2, 0];
  fit['pump-dial-1'].pieces[0].place();
  for (const item of Object.values(ready)) item.paint('#1E2A22');

  // The monitor on its jointed arm (18, 27, 29, 31): a small screen in a chunky pale casing, its
  // arm riding a groove round the drum. It rests over the keypad, turned toward the helm, and
  // swings round to whoever touches it. Its glass is blue Gallifreyan at rest and the list of
  // sessions when worked; a row of the list is touched to open that session.
  const groove = new THREE.Mesh(new THREE.TorusGeometry(0.556, 0.012, 6, 40), mats.iron);
  groove.rotation.x = Math.PI / 2;
  groove.position.y = TRACK;
  root.add(groove);
  const swivel = new THREE.Group();
  swivel.rotation.y = PARK;
  root.add(swivel);
  const carriage = part(swivel, 'tardis-scanner', 0, TRACK, 0.6);
  box(carriage, 0.1, 0.07, 0.08, mats.steel, 0, 0, 0, false);
  cyl(carriage, 0.028, 0.028, 0.11, mats.iron, 0, 0, 0.02, 12, false).rotation.z = Math.PI / 2;
  const scannerLamp = basic('#1E2A22', { fog: false });
  ball(carriage, 0.011, scannerLamp, 0, 0.04, 0.03, 8, 5, false);
  rod(swivel, [0, TRACK + 0.02, 0.62], [0, 1.4, 0.78], 0.018, mats.iron);
  ball(swivel, 0.03, mats.steel, 0, 1.4, 0.78, 10, 8, false);
  rod(swivel, [0, 1.4, 0.78], [0, 1.45, 0.84], 0.016, mats.iron);
  ball(swivel, 0.026, mats.steel, 0, 1.45, 0.84, 10, 8, false);
  const { wide: W, tall: H } = SCREEN;
  const holder = new THREE.Group();
  holder.position.set(0, 1.46, 0.88);
  holder.rotation.set(-0.16, FACING, 0);
  swivel.add(holder);
  const screen = part(holder, 'tardis-monitor');
  const casing = metal(std('#A4ACB8', { rough: 0.34, metal: 0.55, emissive: '#5A606A', ei: 0.28 }), { grime: 0.85, chips: 0.06, bare: '#D8D4C8', dirt: '#2A2018' });  // chunky silver-grey metal (27, 29, 42), aged and grimed, in a brass rim
  const outline = new THREE.Shape();
  outline.moveTo(-(W + 0.09) / 2, -(H + 0.09) / 2);
  outline.lineTo((W + 0.09) / 2, -(H + 0.09) / 2);
  outline.lineTo((W + 0.09) / 2, (H + 0.09) / 2);
  outline.lineTo(-(W + 0.09) / 2, (H + 0.09) / 2);
  const bevelled = new THREE.Mesh(new THREE.ExtrudeGeometry(outline, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), casing);
  bevelled.position.z = -0.065;
  screen.add(bevelled);
  for (const sy of [-1, 1]) box(screen, W + 0.14, 0.014, 0.09, mats.brass, 0, sy * (H / 2 + 0.06), -0.045, false);   // the brass rim
  for (const sx of [-1, 1]) box(screen, 0.014, H + 0.12, 0.09, mats.brass, sx * (W / 2 + 0.06), 0, -0.045, false);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) box(screen, 0.05, 0.05, 0.012, mats.brass, sx * (W / 2 + 0.045), sy * (H / 2 + 0.045), -0.004, false);   // a bracket at each corner
  box(screen, W + 0.012, H + 0.012, 0.01, mats.iron, 0, 0, 0.0, false);
  box(screen, W - 0.02, H - 0.02, 0.11, casing, 0, 0.0, -0.12, false);
  box(screen, W - 0.08, H - 0.07, 0.06, mats.iron, 0, 0.0, -0.2, false);
  for (let i = 0; i < 6; i += 1) box(screen, 0.008, 0.06, 0.003, mats.iron, -0.1 + i * 0.04, 0.0, -0.177, false);
  box(screen, 0.07, 0.04, 0.05, mats.steel, 0, -0.02, -0.08, false);
  coil(screen, [W / 2 + 0.02, -0.06, -0.06], [W / 2 + 0.04, -0.2, -0.12], 7, 0.012, 0.0025, mats.rubber);
  const monitorLamp = basic('#1E2A22', { fog: false });
  ball(screen, 0.009, monitorLamp, W / 2 + 0.02, -H / 2 - 0.025, 0.002, 8, 5, false);
  const shown = { phase: 'docked', screen: 'idle', sessions: [], cloister: false, flight: 0, spin: 0, blink: true, flash: { row: -1, level: 0 }, call: null, draft: null, noise: 0, resting: true };
  const face = sign(screen, W, H, (pen, w, h) => drawMonitor(pen, w, h, shown), { z: 0.006, ppm: 2000, fog: false });
  // A row of glass for each session it can list, each a thing to touch.
  const rows = [];
  for (let i = 0; i < SCREEN.rows; i += 1) {
    const row = part(holder, `tardis-session-${i + 1}`, 0, H / 2 - H * (SCREEN.top + (i + 0.5) * slotOf(SCREEN.rows)), 0.018);
    const ghost = new THREE.Mesh(cell, hidden);
    ghost.scale.set(W - 0.02, H * slotOf(SCREEN.rows) - 0.006, 0.01);
    row.add(ghost);
    row.visible = false;
    rows.push(row);
  }
  // Yellow notes stuck round the casing (42): one always, top right, and one for each session listed, in the
  // colour of its state.
  const noteMaterial = std('#FFFFFF', { rough: 0.9, side: THREE.DoubleSide, emissive: '#FFE060', ei: 0.4 });
  noteMaterial.map = canvasTex(64, 64, drawNote);
  noteMaterial.emissiveMap = noteMaterial.map;
  const notes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.06, 0.06), noteMaterial, SCREEN.rows);
  const spot = new THREE.Object3D();
  [[W / 2 + 0.03, H / 2 + 0.03, -0.12], [-W / 2 - 0.02, H / 2 - 0.02, -0.2], [W / 2 + 0.022, -H / 2 + 0.01, 0.12], [-W / 2 - 0.024, -0.06, 0.16], [-0.1, -H / 2 - 0.028, 0.05]].forEach(([x, y, turn], i) => {
    spot.position.set(x, y, 0.001 + 0.001 * i);
    spot.rotation.set(0, 0, turn);
    spot.updateMatrix();
    notes.setMatrixAt(i, spot.matrix);
    notes.setColorAt(i, new THREE.Color(NOTE.idle));
  });
  notes.count = 1;
  holder.add(notes);

  // Heavy round black cables and ribbed hoses hung in slack loops from the housing's collars down
  // round the rotor to the plates at its foot and to the monitor's groove (17, 20, 21, 23, 31, 40);
  // each swings on the line between its two ends. Some leave the middle collar and sag to the
  // panels, bundled, with a tie where they cross.
  const ribbed = std('#2A2824', { rough: 0.42, metal: 0.1, flat: false });   // a sheen along each rib
  ribbed.map = canvasTex(8, 64, (pen, w, h) => {
    pen.fillStyle = '#8A8680';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#1A1816';
    pen.fillRect(0, h * 0.5, w, h * 0.5);
  });
  ribbed.map.wrapS = THREE.RepeatWrapping;
  ribbed.map.wrapT = THREE.RepeatWrapping;
  ribbed.map.repeat.set(1, 40);
  ribbed.bumpMap = ribbed.map;
  ribbed.bumpScale = 2;
  const slung = [];
  const hanging = new THREE.Group();
  root.add(hanging);
  const hang = (points, radius, material) => {
    const top = points[0].clone();
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => p.clone().sub(top))), 16, radius, 5, false);
    const hose = new THREE.Mesh(geometry, material);
    hose.position.copy(top);
    hanging.add(hose);
    slung.push({ cable: hose, axis: points[points.length - 1].clone().sub(top).normalize(), seed: slung.length * 1.7 });
    return hose;
  };
  const ring = (r, y, a) => new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a));
  for (let i = 0; i < 10; i += 2) {                 // five, not a cage of them (21, 30, 31)
    const a = (i / 10) * TAU + 0.2 + 0.15 * hash(i * 2.3);
    const low = i % 3 === 2 ? [0.6, TRACK - 0.01] : i % 3 ? [0.52, 1.5] : [0.7, 1.35];
    const out = 0.52 + 0.4 * hash(i * 3.1);
    const rows = [[0.55 + 0.25 * (i % 2), CROWN - 0.35], [out + 0.3, CROWN - 1.0], [out + 0.45, CROWN - 1.8], [out + 0.3, HOUSING - 0.4], [out + 0.1, 2.5], [0.7, 1.9], [low[0] + 0.12, low[1] + 0.08], low];
    hang(rows.map(([r, y], j) => ring(r, y, a + 0.05 * j)), 0.022 + 0.008 * (i % 3), i % 3 === 1 ? mats.rubber : ribbed);  // thick ribbed conduit, most of them (21, 31)
  }
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.5;
    const from = ring(0.5, HOUSING + 0.15, a);
    const to = ring(0.74, 1.3, a + 0.25);
    const mid = ring(0.95, 2.1 - 0.2 * (i % 2), a + 0.12);
    const mid2 = ring(0.85, 1.6, a + 0.18);
    hang([from, ring(0.7, HOUSING - 0.4, a + 0.03), mid, mid2, to], 0.011 + 0.004 * (i % 2), i % 2 ? ribbed : mats.rubber);
  }

  // The Doctor's hand in its bubbling jar on the floor at the console's foot, lit blue-violet (20, 21).
  const jar = part(root, 'tardis-hand-jar', 1.5 * Math.sin(-1.0), 0, 1.5 * Math.cos(-1.0));
  const violet = basic('#8F7BFF', { opacity: 0.5, additive: true, fog: false });
  cyl(jar, 0.12, 0.13, 0.04, mats.steel, 0, 0.02, 0, 16, false);
  cyl(jar, 0.092, 0.092, 0.3, std('#7A66E8', { rough: 0.05, metal: 0.1, opacity: 0.4, flat: false, emissive: '#6A54F0', ei: 0.9 }), 0, 0.19, 0, 16, false);
  cyl(jar, 0.1, 0.1, 0.03, mats.brass, 0, 0.355, 0, 16, false);
  ball(jar, 0.03, mats.brass, 0, 0.385, 0, 8, 6, false);
  const flesh = std('#E3BA9E', { rough: 0.6, emissive: '#7A66E8', ei: 0.35 });
  box(jar, 0.07, 0.03, 0.08, flesh, 0, 0.17, 0, false);
  for (const [fx, len, lean] of [[-0.03, 0.07, 0.2], [-0.012, 0.085, 0.05], [0.008, 0.09, -0.05], [0.028, 0.08, -0.15]]) {
    const finger = cyl(jar, 0.008, 0.007, len, flesh, fx, 0.19 + len / 2, 0.0, 6, false);
    finger.rotation.z = lean;
  }
  cyl(jar, 0.011, 0.01, 0.06, flesh, 0.05, 0.19, 0.0, 6, false).rotation.z = -1.0;
  box(jar, 0.05, 0.04, 0.06, flesh, 0, 0.13, 0, false);
  for (let i = 0; i < 9; i += 1) ball(jar, 0.006 + 0.004 * hash(i), violet, 0.05 * Math.sin(i * 2.4), 0.07 + 0.026 * i, 0.04 * Math.cos(i * 1.7), 6, 4, false);
  glow(jar, '#8F7BFF', 0.8, 0, 0.2, 0, 0.5);
  // Sparks for take-off and landing: glows that fly from the seams and fall, hidden until then.
  const hot = canvasTex(32, 32, drawSpark);
  const sparks = Array.from({ length: 48 }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: hot, color: '#FFFFFF', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false, toneMapped: false }));
    root.add(sprite);
    sprite.visible = false;
    return { sprite, at: new THREE.Vector3(), velocity: new THREE.Vector3(), age: 9, life: 0.4 };
  });
  const levers = {};
  for (const arm of [...helmLevers, ...rightLevers, ...leftLevers]) levers[arm.parent.name] = { arm, rest: arm.rotation.x, at: arm.rotation.x };
  root.traverse((child) => {
    if (/^tardis-back-lever-/.test(child.name)) {
      const arm = child.children.find((each) => each.isGroup);
      levers[child.name] = { arm, rest: arm.rotation.x, at: arm.rotation.x };
    }
  });
  return {
    gyro, flight, handle, crank, plunger, bell, valve, keys, wheel, mallet, handset, swivel, carriage, screen: holder, face, levers,
    fit, typed, twinkle, spring, lid, ember, domeGlow, dialFace, shown, drawn: '', faces, ready, scannerLamp, monitorLamp, rows, notes, slung, hanging, sparks,
  };
}

// The time rotor (19, 20, 21, 31, 32): two wide cracked cream plates over a dark ribbed neck, the
// clear pale-green glass flaring at its foot with six tubes and their tiers plainly inside it, the
// pistons rising and falling in them; above the glass a fat housing of stacked ribbed collars up
// to the ceiling, lit green under its lowest. At rest the glass is pale; in flight it burns cyan.
// Returns the moving parts and its green light.
function rotorColumn(root, mats) {
  const paint = std('#FFFFFF', { rough: 0.7, flat: false, emissive: '#FFFFFF', ei: 0.3 });
  paint.map = canvasTex(512, 96, drawDiscs);
  paint.map.wrapS = THREE.RepeatWrapping;
  paint.map.repeat.set(4, 1);
  paint.emissiveMap = paint.map;
  const ringed = (r, y, tube) => {
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 3, 24).rotateX(Math.PI / 2), mats.rib);
    band.position.y = y;
    root.add(band);
  };
  // The two saucers at the foot, a lens-edged plate each: the upper about 1.6 and the lower about
  // 2 times the glass's width, over a dark ribbed neck (31, 43).
  // Their cracks are laid flat across each plate, not dragged round it, and a dark gap stands
  // between the two over the neck.
  const crazed = std('#FFBE98', { rough: 0.5, flat: false, emissive: '#F0B484', ei: 0.4 });   // warm enough to stay cream under the rotor's green
  crazed.map = canvasTex(256, 256, (pen, w, h) => drawDiscs(pen, w, h, '#DACBA4'));   // the saucers cream, as the collar is: the rotor's own light greens them (31, 45, the target)
  crazed.emissiveMap = crazed.map;
  const saucer = (r, y) => {
    const mesh = lathe(root, [[0.02, y - 0.042], [r * 0.5, y - 0.044], [r * 0.75, y - 0.034], [r * 0.92, y - 0.014], [r, y - 0.002], [r * 0.96, y + 0.006], [r * 0.8, y + 0.024], [0.02, y + 0.036]], crazed, 64);   // tapering to a thin edge (45)
    const at = mesh.geometry.attributes.position;
    const uv = mesh.geometry.attributes.uv;
    for (let i = 0; i < at.count; i += 1) uv.setXY(i, 0.5 + at.getX(i) / (2.2 * r), 0.5 + at.getZ(i) / (2.2 * r));
  };
  saucer(GLASS_R * 2, 1.29);
  saucer(GLASS_R * 1.6, 1.43);
  lathe(root, [[0.24, 1.25], [0.24, 1.42]], mats.iron, 24);
  for (const y of [1.335, 1.37]) ringed(0.25, y, 0.016);
  // A ring of brass bells round the lower plate's rim (45, 31): round brass discs like small
  // cymbals, each with a boss at its middle, stood on edge with their faces turned out, in the gap
  // between the plate and the console's top as that falls away from the drum, so they show from
  // the eye's height and below (45). Laid flat before they are copied (kit.js merge).
  // A flat brass disc, a few millimetres thick, its rim a little turned, with a small nut at its middle.
  const bell = new THREE.LatheGeometry([[0.001, 0.016], [0.012, 0.016], [0.013, 0.006], [0.06, 0], [0.001, -0.003]].map(([r, y]) => new THREE.Vector2(r, y)), 14).toNonIndexed();
  bell.rotateX(Math.PI / 2);
  const bells = [];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * TAU + 0.15;
    bells.push(bell.clone().rotateY(a).translate(0.62 * Math.sin(a), 1.19, 0.62 * Math.cos(a)));
  }
  merge(root, bells, std(BRASS_BELL, { rough: 0.4, metal: 0.4, flat: true, side: THREE.DoubleSide, emissive: '#3A2C14', ei: 0.25 }));  // a warm glow of their own keeps them brass under the turquoise (45)
  // The glass: clear, pale green, its edges brighter than its face, flaring at the foot like a
  // bell. Its own material, so flight can burn it cyan; the tubes inside show plain.
  const shell = std('#8AE8D4', { rough: 0.05, metal: 0, opacity: 0.08, flat: false, emissive: '#1C8468', ei: 0.3 });  // clear green-cyan, never a pale mint sleeve (31, 12)
  shell.depthWrite = false;
  shell.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));\n  totalEmissiveRadiance *= 0.3 + 1.6 * rim * rim * rim;\n  diffuseColor.a = min(1.0, diffuseColor.a + 0.5 * rim * rim * rim);');
  };
  shell.customProgramCacheKey = () => 'tardis-rotor-glass-clear';
  const flare = [[0.375, BASE], [0.365, BASE + 0.03], [0.345, BASE + 0.08], [GLASS_R, BASE + 0.16], [GLASS_R, HOUSING + 0.02]];
  lathe(root, flare, shell, 40).renderOrder = 3;
  // The tiers: thin clear trays across the glass at three heights, edged bright (31).
  const tray = basic('#CFFFF0', { opacity: 0.12, fog: false, depthWrite: false, side: THREE.DoubleSide });  // faint, so from above they never read as pale dots in the glass (23, 24)
  for (const h of [0.42, 0.9, 1.4]) {
    const plate = new THREE.Mesh(new THREE.CircleGeometry(GLASS_R - 0.01, 32).rotateX(-Math.PI / 2), tray);
    plate.position.y = BASE + h;
    plate.renderOrder = 2;
    root.add(plate);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(GLASS_R - 0.01, 0.006, 3, 32).rotateX(Math.PI / 2), mats.glass);
    lip.position.y = BASE + h;
    root.add(lip);
  }
  // The housing: a short collar flaring up into the ceiling, one dark ribbed band between cracked
  // cream ones (17, 20, 21).
  const collars = [[0.42, 0.16, true], [0.5, 0.12, false], [0.68, 0.2, true], [0.94, 0.16, true]];
  let y = HOUSING;
  const total = collars.reduce((sum, [, tall]) => sum + tall, 0);
  const squeeze = (CROWN - HOUSING) / total;
  for (const [r, tall, cream] of collars) {
    const th = tall * squeeze;
    if (cream) {
      lathe(root, [[r - 0.06, y], [r, y + 0.025], [r, y + th - 0.025], [r - 0.06, y + th]], paint, 48);
    } else {
      lathe(root, [[r - 0.04, y], [r, y + 0.01], [r, y + th - 0.01], [r - 0.04, y + th]], mats.iron, 40);
      for (let q = 1; q < 3; q += 1) ringed(r + 0.004, y + (th * q) / 3, 0.014);
    }
    y += th;
  }
  const under = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.44, 40).rotateX(Math.PI / 2), basic('#7FFFD8', { fog: false, side: THREE.DoubleSide }));
  under.position.y = HOUSING - 0.004;
  root.add(under);
  // Inside: six glass tubes round a bright core, each with its pistons, all turning slowly; the
  // lower pistons fall as the upper ones rise.
  const crystal = basic('#43F2BE', { fog: false, opacity: 0.85, depthWrite: false });   // clear discs, the tubes showing through them (the target)
  // The tubes green-cyan glass lit from within, unlit by the room so the amber never pales them:
  // glowing face on and brighter and denser at their edges, so each of the six reads as its own
  // tube and the column still burns cyan, never one solid block (20, 31, 32).
  const tubeGlass = new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color('#25C096') } },
    vertexShader: 'varying vec3 vNormal; varying vec3 vView; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vNormal = normalMatrix * normal; vView = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; varying vec3 vNormal; varying vec3 vView; void main() { float rim = 1.0 - abs(dot(normalize(vNormal), normalize(vView))); float edge = rim * rim * rim; gl_FragColor = vec4(tint * (0.7 + 3.2 * edge), 0.24 + 0.6 * edge); }',
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const frost = basic('#4FD8B0', { opacity: 0.12, fog: false, depthWrite: false });
  const tubeEdge = basic('#E8FFF8', { opacity: 0.8, fog: false, depthWrite: false });
  const spin = new THREE.Group();
  const low = new THREE.Group();
  const high = new THREE.Group();
  root.add(spin);
  spin.add(low, high);
  const tall = HOUSING - BASE;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, tall, 8, 1, true), basic('#E8FFF8', { opacity: 0.6, fog: false, depthWrite: false }));
  core.position.y = BASE + tall / 2;
  core.renderOrder = 1;
  spin.add(core);
  // The core's bloom: a soft column of light round it, brightest through its middle and gone at its edge (the target).
  const bloom = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, tall, 10, 1, true), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vNormal; varying vec3 vView; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vNormal = normalMatrix * normal; vView = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'varying vec3 vNormal; varying vec3 vView; void main() { vec2 n = normalize(normalize(vNormal).xz); vec2 v = normalize(vView.xz); float f = max(dot(n, v), 0.0); gl_FragColor = vec4(vec3(0.25, 1.0, 0.74) * (0.24 * f * f + 0.75 * pow(f, 24.0)), 1.0); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  bloom.position.y = BASE + tall / 2;
  bloom.renderOrder = 3;
  spin.add(bloom);
  // A thin bright rod down the middle of each tube, which its discs ride on (the target).
  const rods = [];
  for (let i = 0; i < 6; i += 1) rods.push(new THREE.CylinderGeometry(0.01, 0.01, tall - 0.08, 5, 1, true).translate(0.2 * Math.sin((i / 6) * TAU), BASE + tall / 2, 0.2 * Math.cos((i / 6) * TAU)));
  merge(spin, rods, basic('#8CFFDC', { opacity: 0.9, fog: false, depthWrite: false })).renderOrder = 1;
  const piston = new THREE.CylinderGeometry(0.085, 0.085, 0.026, 16);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU;
    const [x, z] = [0.2 * Math.sin(a), 0.2 * Math.cos(a)];
    // Fat tubes packed shoulder to shoulder round the core, filling the glass (31).
    const tubeMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, tall - 0.08, 18, 1, true), tubeGlass);
    tubeMesh.renderOrder = 2;
    tubeMesh.position.set(x, BASE + tall / 2, z);
    spin.add(tubeMesh);
    // Each tube's cut ends are bright rims and its foot is frosted white, as the pack stands in the glass (31).
    for (const end of [0.04, tall - 0.04]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.005, 3, 18).rotateX(Math.PI / 2), tubeEdge);
      rim.position.set(x, BASE + end, z);
      rim.renderOrder = 2;
      spin.add(rim);
    }
    const fill = new THREE.Mesh(new THREE.CylinderGeometry(0.099, 0.099, 0.3, 16, 1, true), frost);
    fill.position.set(x, BASE + 0.19, z);
    fill.renderOrder = 2;
    spin.add(fill);
    for (const [group, h] of [[low, BASE + 0.45], [low, BASE + 0.9], [high, BASE + 1.15], [high, BASE + 1.4]]) {
      const disc = new THREE.Mesh(piston, crystal);
      disc.position.set(x, h + 0.03 * i, z);
      group.add(disc);
    }
  }
  // The halo's colour is still kept for flight; no ring of it is drawn at the glass's foot (31).
  const halo = basic('#7FFFE0', { fog: false });
  const glows = [glow(root, '#58FFD0', 1.5, 0, BASE + 0.6, 0, 0.16), glow(root, '#58FFD0', 1.3, 0, BASE + 1.3, 0, 0.12), glow(root, '#9CFFE6', 1.6, 0, HOUSING - 0.1, 0, 0.4)];
  const light = new THREE.PointLight('#86EECC', 2, REACH_REST, 1);
  light.position.set(0, 2.2, 0);
  root.add(light);
  return { low, high, spin, light, crystal, halo, shell, glows: glows.map((sprite) => ({ sprite, rest: sprite.material.opacity })) };
}

// Fill the console room's zone with the console and the rotor. Returns what idle moves, and what
// the room reads from it: the lights knob, the bell, the pump's pressure and the rotor's beat.
export function build({ zones, mats }) {
  const root = new THREE.Group();
  root.name = 'console';
  zones.console.add(root);
  // The console is about 2 m across (plan.js). Its fittings are laid out in the drawing's own
  // metres, 1.25 to the collar, and the fit brings them to the set's size across (y stays as
  // drawn: the top is 1.0 m up). Everything that never moves is baked into the root at the
  // set's size by settle(); only what moves, answers a touch or carries a texture stays in the
  // fit, whose scale lies across the console's axis and so commutes with every turn about it.
  const fit = new THREE.Group();
  fit.name = 'console-fit';
  fit.scale.set(FIT, 1, FIT);
  root.add(fit);
  const unit = consoleUnit(fit, mats);
  const rotor = rotorColumn(fit, mats);
  settle(root, new Set([rotor.spin, unit.swivel, unit.hanging]));
  return {
    ...rotor, ...unit,
    twirl: 0, nudge: 0.6, feet: null, last: null, beat: 0, now: 0, tick: null, woke: -99,
    thrown: 0, braked: 1, push: 0, pull: 0, hang: 0, ring: 0, lifted: 0, plunge: 0, whip: [0, 0], puff: false,
    level: 0, pace: 0, loop: 1, glass: 0, pressure: 0, vented: -9, rang: -9, whacked: -9, called: -9, flash: { row: -1, at: -9 },
    keyed: null, sparked: 0, spark: 0, seen: {}, listed: [],
    monitor: { at: PARK, turn: FACING, from: PARK, to: PARK, fromTurn: FACING, toTurn: FACING, count: 0 },
  };
}

///////////////
// The controls
///////////////

const swing = (p) => Math.sin(p * Math.PI);           // out and back again
const ease = (p) => p * p * (3 - 2 * p);
const mixed = (a, b, p) => a + (b - a) * p;
const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// How hard the rotor answers a control: the levers that fly the ship most, a switch least.
const answer = (parts, weight) => {
  parts.nudge = weight;
};

// Whether this working of control `id` is a new one, so what it does is done once, not every frame.
const fresh = (parts, id, state) => {
  if (parts.seen[id] === state.count) return false;
  parts.seen[id] = state.count;
  return true;
};

// A two-way lever: thrown one way on one click and back the next, staying where it is put.
const throwLever = (name, by) => (p, parts, state) => {
  const lever = parts.levers[name];
  if (!lever) return;
  const at = (on) => lever.rest + (on ? by : 0);
  lever.at = mixed(at(!state.on), at(state.on), ease(p)) + 0.08 * swing(p);
  answer(parts, 0.7);
};

// What a lever does beyond being thrown.
const LEVERS = {
  'helm-lever-1': { by: 0.6, act: 'doors' },
  'helm-lever-2': { by: 0.6, also: (parts, state) => { parts.loop = state.on ? -1 : 1; } },
  'right-lever-1': { by: -0.8 },
  'right-lever-2': { by: -0.8 },
  'right-lever-3': { by: -0.8 },
  'back-lever-1': { by: -0.55 },
  'back-lever-2': { by: -0.5 },
  'left-lever-1': { by: 0.6 },
  'left-lever-2': { by: -0.5 },
};

// What a small fitting does beyond moving, by its id: done once, as it is worked.
const FITTINGS = {
  'helm-knob-1': (parts, state) => { parts.level = state.count % LIGHTS.length; },
  'keys-slider-1': (parts, state) => { parts.glass = state.count % GLASS.length; },
  'back-button-2': (parts) => {
    // The randomiser: every dial on the console jumps to a new reading.
    parts.shuffle = (parts.shuffle ?? 0) + 1;
    for (const fit of Object.values(parts.fit)) if (fit.kind === 'dial' && fit.id !== 'pump-dial-1') fit.jump = { from: fit.reading, to: -1.1 + 2.2 * hash(fit.seed * 3.3 + parts.shuffle * 7.7), at: parts.now };
  },
};

// The session listed in row i of the monitor, as last drawn.
const sessionAt = (parts, i) => parts?.listed?.[i] ?? null;

// Every control on the console that can be worked: what it is called, what it does when it is
// (see contract.md, "Controls"), and how it moves, p from 0 to 1 over `seconds`. `parts` is
// what build() returned.
export const controls = [
  { id: 'flight', part: 'tardis-flight', kind: 'lever', act: 'depart', label: 'Dematerialisation lever: take off', seconds: 1.1, move: (p, parts) => {
    parts.push = swing(p);
    answer(parts, 1);
  } },
  { id: 'handbrake', part: 'tardis-handbrake', kind: 'lever', act: 'home', label: 'Handbrake: fly home', seconds: 1.0, move: (p, parts) => {
    parts.pull = swing(p);
    answer(parts, 1);
  } },
  { id: 'monitor', part: 'tardis-monitor', kind: 'screen', act: 'sessions', label: 'Monitor: every session', seconds: 1.0, move: (p, parts, state) => {
    // A new touch: swing round the ring to face whoever touched it, by the shorter way.
    const m = parts.monitor;
    if (m.count !== state.count) {
      m.count = state.count;
      parts.woke = parts.now;
      m.from = m.at;
      m.fromTurn = m.turn;
      const feet = parts.feet;
      const toward = feet && Math.hypot(feet.x, feet.z) > 0.5 ? Math.atan2(feet.x, feet.z) : PARK;
      m.to = m.from + wrapped(toward - m.from);
      m.toTurn = feet ? 0 : FACING;
    }
    m.at = mixed(m.from, m.to, ease(p));
    m.turn = mixed(m.fromTurn, m.toTurn, ease(p));
    parts.swivel.rotation.y = m.at;
    parts.screen.rotation.y = m.turn;
    parts.screen.rotation.x = -0.16 - 0.08 * swing(p);
    answer(parts, 0.5);
  } },
  // The rows of the monitor: each opens the window of the session drawn in it. Until the page
  // opens a row's session itself (by `session()`), a row opens the page's list, as the frame does.
  ...Array.from({ length: SCREEN.rows }, (_, i) => ({
    id: `session-${i + 1}`,
    part: `tardis-session-${i + 1}`,
    kind: 'screen',
    act: 'sessions',
    label: 'Monitor: open this session',
    seconds: 0.6,
    session: () => sessionAt(current, i),
    move: (p, parts) => {
      parts.flash = { row: i, at: parts.now };
      parts.woke = parts.now;
      answer(parts, 0.3);
    },
  })),
  { id: 'scanner', part: 'tardis-scanner', kind: 'switch', act: 'scanner', label: 'Scanner: look outside', seconds: 0.6, move: (p, parts) => {
    parts.carriage.position.y = TRACK - 0.02 * swing(p);
    answer(parts, 0.5);
  } },
  { id: 'keyboard', part: 'tardis-keyboard', kind: 'keys', act: 'reply', label: 'Keypad: write a reply', seconds: 1.2, move: (p, parts) => {
    // The keys go down one after another, as if typed.
    const count = parts.typed.length;
    parts.typed.forEach((key, i) => {
      const at = ((i * 17) % count) / count;
      key.down = Math.max(0, 1 - Math.abs(p * 1.1 - at) * 14) * (p < 1 ? 1 : 0);
    });
    parts.keyed = parts.now;
    answer(parts, 0.4);
  } },
  { id: 'pump', part: 'tardis-pump', kind: 'pump', label: 'Bicycle pump: five strokes, then it vents', seconds: 1.4, move: (p, parts, state) => {
    parts.plunge = -0.08 * swing((p * 2) % 1);
    // Its dial climbs with each stroke and the green under the console with it; the fifth stroke
    // vents it all.
    const n = state.count;
    const level = (k) => -1.2 + 0.6 * k;
    if (fresh(parts, 'pump', state)) parts.full = n % 5 === 0;
    parts.pressure = p < 1 ? ((n - 1) % 5) + ease(p) : n % 5;
    const dial = parts.fit['pump-dial-1'];
    if (dial) {
      dial.pieces[0].turn = [0, p < 1 ? level(parts.pressure) : level(n % 5), 0];
      dial.pieces[0].place();
    }
    if (p === 1 && parts.full) {
      parts.full = false;
      parts.vented = parts.now;
      parts.puff = true;
    }
    answer(parts, 0.6);
  } },
  { id: 'bell', part: 'tardis-bell', kind: 'bell', label: 'Bell: rings round the walls in light', seconds: 1.2, move: (p, parts, state) => {
    parts.ring = 0.5 * Math.sin(p * Math.PI * 4) * (1 - p);
    if (fresh(parts, 'bell', state)) parts.rang = parts.now;
    answer(parts, 0.5);
  } },
  { id: 'valve', part: 'tardis-valve', kind: 'wheel', label: 'Vortex fluid valve', seconds: 1.2, move: (p, parts, state) => {
    parts.valve.rotation.y = (state.count - 1 + ease(p)) * Math.PI;
    answer(parts, 0.6);
  } },
  { id: 'wheel', part: 'tardis-wheel', kind: 'wheel', label: 'Helmic regulator: the rotor\'s pace', seconds: 1.2, move: (p, parts, state) => {
    parts.wheel.rotation.z = (state.count - 1 + ease(p)) * Math.PI;
    parts.pace = state.count % PACE.length;
    answer(parts, 0.7);
  } },
  { id: 'crank', part: 'tardis-crank', kind: 'wheel', label: 'Crank', seconds: 1.0, move: (p, parts, state) => {
    parts.crank.rotation.z = (state.count - 1 + ease(p)) * TAU;
    answer(parts, 0.5);
  } },
  { id: 'mallet', part: 'tardis-mallet', kind: 'mallet', label: 'Mallet: give it a whack', seconds: 1.6, move: (p, parts, state) => {
    // Lifted out from the console, brought back against it with a knock, left swinging on its hook.
    // The knock puts every lamp out; they come back in a ripple, and the monitor sees static.
    const out = p < 0.35 ? -1.5 * ease(p / 0.35) : p < 0.45 ? mixed(-1.5, 0.14, ease((p - 0.35) / 0.1)) : 0.14 * Math.cos((p - 0.45) * 30) * (1 - (p - 0.45) / 0.55);
    parts.hang = out;
    if (p >= 0.45 && fresh(parts, 'mallet', state)) parts.whacked = parts.now;
    answer(parts, p > 0.4 ? 0.9 : 0.3);
  } },
  { id: 'phone', part: 'tardis-phone', kind: 'phone', label: 'Telephone: who is calling', seconds: 1.6, move: (p, parts, state) => {
    parts.lifted = swing(p);
    if (fresh(parts, 'phone', state)) parts.called = parts.now;
    answer(parts, 0.4);
  } },
  { id: 'gyro', part: 'tardis-gyro', kind: 'dial', label: 'Gyroscope', seconds: 2, move: (p, parts) => {
    parts.twirl = 6 * swing(p);
    answer(parts, 0.5);
  } },
  { id: 'dome', part: 'tardis-dome', kind: 'switch', label: 'Glass dome', seconds: 1.4, move: (p, parts) => {
    parts.lid.position.y = 0.03 + 0.05 * swing(p);
    parts.ember.color.setRGB(1, 0.75 + 0.25 * swing(p), 0.38 + 0.6 * swing(p));
    parts.domeGlow.material.opacity = 0.5 + 0.5 * swing(p);
    answer(parts, 0.6);
  } },
  { id: 'spring', part: 'tardis-spring', kind: 'switch', label: 'Spring', seconds: 1.4, move: (p, parts) => {
    parts.whip = [0.4 * Math.sin(p * Math.PI * 6) * (1 - p), 0.25 * Math.sin(p * Math.PI * 5 + 1) * (1 - p)];
    answer(parts, 0.4);
  } },
  ...Object.entries(LEVERS).map(([id, { by, act, also }]) => ({
    id,
    part: `tardis-${id}`,
    kind: 'lever',
    act,
    label: NAMED[id],
    seconds: 0.8,
    move: (p, parts, state) => {
      throwLever(`tardis-${id}`, by)(p, parts, state);
      if (also && fresh(parts, id, state)) also(parts, state);
    },
  })),
  ...SMALL.map((item) => ({
    id: item.id,
    part: `tardis-${item.id}`,
    kind: item.kind,
    label: NAMED[item.id],
    seconds: item.kind === 'dial' ? 1.2 : 0.4,
    move: (p, parts, state) => {
      const fit = parts.fit[item.id];
      if (fit) setFit(fit, p, state);
      if (FITTINGS[item.id] && fresh(parts, item.id, state)) FITTINGS[item.id](parts, state);
      answer(parts, 0.3);
    },
  })),
];

// The console's parts as last built, so a row of the monitor can say which session it holds.
let current = null;

///////////////
// Every frame
///////////////

const FLYING = new Set(['lift', 'vortex', 'land', 'orbit']);
// A point along buttress i where it lies over the top, s from the drum (0) to the collar (1).
const SEAM = (i, s) => {
  const a = (i / 6) * TAU + Math.PI / 6;
  const r = mixed(0.62, RIM, s);
  return [r * Math.sin(a), mixed(1.28, 1.08, s), r * Math.cos(a)];
};

// Throw a burst of sparks from a point on a buttress where it crosses the panels.
function burst(parts, n) {
  const [x, y, z] = SEAM(Math.floor(hash(n * 5.1) * 6), 0.2 + 0.7 * hash(n * 2.7));
  for (let k = 0; k < 8; k += 1) {
    const spark = parts.sparks[parts.spark % parts.sparks.length];
    parts.spark += 1;
    const a = hash(n * 9 + k * 3.3) * TAU;
    spark.at.set(x, y, z);
    spark.velocity.set(Math.sin(a) * 0.9 + x * 0.6, 1.1 + 1.4 * hash(n + k * 1.9), Math.cos(a) * 0.9 + z * 0.6);
    spark.age = 0;
    spark.life = 0.3 + 0.25 * hash(n * 4 + k);
    spark.sprite.material.color.set(k % 3 ? '#FFFFFF' : '#FFC070');
    spark.sprite.visible = true;
  }
}

// A puff of vented air from the pump.
function vent(parts) {
  for (let k = 0; k < 5; k += 1) {
    const spark = parts.sparks[parts.spark % parts.sparks.length];
    parts.spark += 1;
    parts.plunger.parent.getWorldPosition(spark.at);
    spark.sprite.parent.worldToLocal(spark.at);
    spark.at.y += 0.3;
    const a = k * 1.3;
    spark.velocity.set(Math.sin(a) * 0.35, 0.5 + 0.15 * k, Math.cos(a) * 0.35);
    spark.age = 0;
    spark.life = 0.9;
    spark.sprite.material.color.set('#7FBFB4');
    spark.sprite.visible = true;
  }
}

// The rotor's crystal columns rise and fall and its rings of light turn, its glow breathing with
// them: barely while docked, steadily in orbit, heaving in flight, and for a moment after any
// control is worked, as hard as that control asks; at the pace the regulator sets. The levers at
// the helm stand as the flight does; the monitor lists the sessions or shows the flight; the
// panels glow; the lamps twinkle. Take-off and landing shake every loose part and throw sparks.
export function idle(t, parts, drive = {}) {
  current = parts;
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  parts.now = t;
  parts.feet = drive.feet ?? null;
  const phase = drive.phase ?? 'docked';
  const flight = drive.flight ?? 0;
  const shake = drive.shake ?? 0;
  const touched = Math.max(0, 1 - (drive.kick ?? Infinity) / 1.6) * parts.nudge;
  const pace = PACE[parts.pace] ?? 1;
  const calm = (phase === 'orbit' ? 0.12 : 0.05) * Math.min(1.6, pace);
  const heave = calm + 0.33 * flight + 0.2 * touched;
  parts.beat += dt * (0.7 * pace + 1.6 * flight + 1.4 * touched + (phase === 'orbit' ? 0.4 : 0));
  const s = Math.sin(parts.beat);
  parts.low.position.y = 0.5 * heave * s;                 // the tubes are shorter than the heave is wide
  parts.high.position.y = -0.5 * heave * s;
  parts.spin.rotation.y += dt * (0.4 * pace + 2.2 * flight + 1.5 * touched) * parts.loop;
  parts.light.intensity = 2.7 + 0.4 * s + 3.3 * flight + 2.4 * touched;
  parts.light.distance = REACH_REST + (REACH_FLIGHT - REACH_REST) * Math.min(1, flight + touched);
  const lit = Math.min(1, flight + touched);
  parts.crystal.color.setRGB(0.5 + 0.12 * lit, 0.94 + 0.06 * lit, 0.78 + 0.08 * lit);  // pale discs that catch the light in the dark glass
  parts.shell.color.setRGB(0.75 - 0.55 * lit, 0.95, 0.88 + 0.1 * lit);              // pale green at rest, cyan in flight
  parts.shell.emissive.setRGB(0.08 + 0.02 * lit, 0.42 + 0.56 * lit, 0.32 + 0.63 * lit);
  parts.shell.emissiveIntensity = 0.3 + 0.9 * lit;
  parts.shell.opacity = 0.07 + 0.42 * lit;
  for (const { sprite, rest } of parts.glows) sprite.material.opacity = Math.min(1, rest * (0.85 + 0.15 * s + 0.8 * flight + 0.7 * touched));

  // Every loose part answers the shaking: the gyroscope tumbles, the bell and the spring swing, the
  // handset rattles in its cradle, the pump chatters, the monitor sways on its ring, levers tremble.
  parts.gyro.rotation.set(Math.sin(t * 0.5) * 0.3 + shake * 2.2 * Math.sin(t * 3.1), t * 0.9 + parts.twirl, shake * 1.8 * Math.sin(t * 2.3 + 1));
  parts.bell.rotation.z = parts.ring + shake * 0.45 * Math.sin(t * 9.7);
  parts.bell.rotation.x = shake * 0.25 * Math.sin(t * 7.1 + 2);
  parts.spring.rotation.x = parts.whip[0] + shake * 0.5 * Math.sin(t * 15.3);
  parts.spring.rotation.z = parts.whip[1] + shake * 0.35 * Math.sin(t * 12.1 + 1);
  parts.handset.position.y = 0.072 + 0.06 * parts.lifted + shake * Math.abs(Math.sin(t * 31)) * 0.012;
  parts.handset.rotation.z = 0.5 * parts.lifted + shake * 0.08 * Math.sin(t * 37);
  parts.plunger.position.y = parts.plunge - 0.04 * shake * Math.abs(Math.sin(t * 21));
  parts.swivel.rotation.y = parts.monitor.at + 0.15 * shake * Math.sin(t * 2.7);
  Object.values(parts.levers).forEach((lever, i) => {
    lever.arm.rotation.x = lever.at + shake * 0.07 * Math.sin(t * 23 + i * 1.7);
  });

  // The dematerialisation lever stays thrown while the ship is away; the handbrake stays on at home.
  const away = FLYING.has(phase);
  parts.thrown += ((away ? 1 : 0) - parts.thrown) * Math.min(1, dt * 5);
  parts.braked += ((away ? 0 : 1) - parts.braked) * Math.min(1, dt * 4);
  parts.flight.rotation.x = -0.55 + 1.5 * parts.thrown + 0.3 * parts.push + shake * 0.04 * Math.sin(t * 29);
  parts.handle.rotation.x = -1.45 + 1.1 * parts.braked + 0.3 * parts.pull + shake * 0.04 * Math.sin(t * 27);
  parts.mallet.rotation.x = parts.hang + shake * 0.25 * Math.sin(t * 7.3);
  for (const { cable, axis, seed } of parts.slung) cable.quaternion.setFromAxisAngle(axis, 0.05 * Math.sin(t * 0.6 + seed) + shake * 0.16 * Math.sin(t * 4.3 + seed));

  // Sparks from the seams, six to eight bursts through take-off and again through landing.
  if (phase === 'lift' || phase === 'land') {
    const every = phase === 'lift' ? 0.42 : 0.26;
    parts.sparked += dt;
    if (parts.sparked > every) {
      parts.sparked -= every;
      burst(parts, Math.floor(t * 10));
    }
  } else {
    parts.sparked = 0.3;
  }
  if (parts.puff) {
    parts.puff = false;
    vent(parts);
  }
  for (const spark of parts.sparks) {
    if (!spark.sprite.visible) continue;
    spark.age += dt;
    if (spark.age >= spark.life) {
      spark.sprite.visible = false;
      continue;
    }
    spark.velocity.y -= dt * (spark.life > 0.8 ? 0.3 : 6);
    spark.at.addScaledVector(spark.velocity, dt);
    spark.sprite.position.copy(spark.at);
    const fade = 1 - spark.age / spark.life;
    spark.sprite.material.opacity = fade;
    spark.sprite.scale.setScalar(spark.life > 0.8 ? 0.12 + 0.3 * (1 - fade) : 0.05 + 0.07 * fade);
  }

  // The keypad follows the owner's own typing, a key going down for each letter written.
  const written = Number.isFinite(drive.typed) ? drive.typed : null;
  if (written !== null && parts.written !== undefined && written > parts.written) {
    for (let n = parts.written; n < Math.min(written, parts.written + 4); n += 1) parts.typed[(n * 37 + 11) % parts.typed.length].down = 1;
    parts.keyed = t;
  }
  parts.written = written ?? parts.written;
  if (parts.keyed !== null) {
    let busy = false;
    for (const key of parts.typed) {
      if (t - parts.keyed > 0.05) key.down = Math.max(0, key.down - dt * 9);
      busy ||= key.down > 0;
      key.cap.at = [key.x, key.y - 0.006 * key.down, key.z];
      key.cap.place();
    }
    if (!busy && t - parts.keyed > 1.4) parts.keyed = null;
  }

  // The randomiser's dials, swinging to their new readings.
  for (const fit of Object.values(parts.fit)) {
    if (!fit.jump) continue;
    const p = Math.min(1, (t - fit.jump.at) / 1.2);
    fit.reading = mixed(fit.jump.from, fit.jump.to, ease(p)) + Math.sin(p * Math.PI * 3) * (1 - p) * 0.4;
    fit.pieces[0].turn = [0, fit.reading, 0];
    fit.pieces[0].place();
    if (p === 1) fit.jump = null;
  }

  // The panels glow from under their glass: brighter in flight and when touched, low and reddened
  // while the cloister bell rings; out at the mallet's knock and back.
  const knocked = t - parts.whacked;
  const back = knocked < 0 ? 1 : Math.min(1, Math.max(0, (knocked - 0.15) / 0.6));
  const glowing = (0.55 + 0.05 * s + 0.75 * flight + 0.5 * touched) * (drive.cloister ? 0.45 : 1) * (LIGHTS[parts.level] ?? 1) ** 0.5;
  parts.faces.forEach((face, k) => {
    const ripple = Math.min(1, Math.max(0, back * 1.6 - k * 0.12));
    face.emissiveIntensity = glowing * (knocked < 0.15 ? 0.1 : 0.1 + 0.9 * ripple);
    face.emissive.setRGB(1, drive.cloister ? 0.55 : 1, drive.cloister ? 0.5 : 1);
  });

  // The lamps on the panels: most steady, a few blinking, all of them quicker in flight. After the
  // mallet's knock they are out, and light again in a ripple round the console.
  const tick = Math.floor(t * (away ? 7 : 2.5)) + (knocked < 1.2 ? Math.floor(t * 30) * 1000 : 0);
  if (tick !== parts.tick) {
    parts.tick = tick;
    parts.twinkle.forEach((lamp, i) => {
      const out = knocked < 1.2 && i / parts.twinkle.length > (knocked - 0.2) / 0.9;
      lamp.paint(out || (i * 7 + tick) % (away ? 3 : 6) === 0 ? '#3A3020' : lamp.color);
    });
  }

  // The lamps by the controls that reach beyond the console: green when worked they will do it.
  const sessions = drive.sessions ?? [];
  const can = {
    flight: phase === 'docked' && sessions.length > 0,
    handbrake: phase === 'orbit',
    keyboard: sessions.length > 0 && !(phase === 'lift' || phase === 'vortex' || phase === 'land'),
    scanner: phase === 'orbit',
    monitor: sessions.length > 0,
  };
  const readyKey = Object.values(can).join();
  if (readyKey !== parts.readyKey) {
    parts.readyKey = readyKey;
    for (const [id, item] of Object.entries(parts.ready)) item.paint(can[id] ? '#62FF96' : '#1E2A22');
    parts.scannerLamp.color.set(can.scanner ? '#62FF96' : '#1E2A22');
    parts.monitorLamp.color.set(can.monitor ? '#62FF96' : '#1E2A22');
  }

  // The monitor: redrawn when what it shows changes, and often while the ship flies, a call
  // comes, a row is touched or static crackles.
  const shown = parts.shown;
  shown.phase = phase;
  shown.screen = drive.screen ?? 'idle';
  shown.sessions = sessions;
  shown.cloister = !!drive.cloister;
  shown.flight = flight;
  shown.spin = t * (away && phase !== 'orbit' ? 1.4 : 0.15);
  shown.blink = Math.floor(t * 2) % 2 === 0;
  const flash = Math.max(0, 1 - (t - parts.flash.at) / 0.6);
  shown.flash = { row: parts.flash.row, level: Math.round(flash * 8) / 8 };
  const calling = t - parts.called < 3 && sessions.length ? ranked(sessions)[0] : null;
  shown.call = calling ? { name: calling.name, status: calling.status } : null;
  shown.draft = typeof drive.draft === 'string' ? drive.draft : null;
  shown.noise = knocked >= 0 && knocked < 0.4 ? Math.floor(t * 30) : 0;
  const flying = shown.screen === 'flight' && (phase === 'lift' || phase === 'vortex' || phase === 'land');
  // Awake while it has been worked lately, the owner stands at the console, the bell rings, a call
  // comes or a reply is being written; at rest, blue Gallifreyan and no rows to touch.
  const feet = parts.feet;
  const near = feet ? Math.hypot(feet.x, feet.z) < NEAR : false;
  shown.resting = !(flying || near || t - parts.woke < AWAKE || shown.cloister || shown.call || shown.draft !== null || shown.noise);
  const listed = flying || shown.resting ? [] : listedOf(shown);
  parts.listed = listed.map((entry) => entry.key);
  const slot = slotOf(listed.length);
  parts.rows.forEach((row, i) => {
    row.visible = i < listed.length;
    row.position.y = SCREEN.tall / 2 - SCREEN.tall * (SCREEN.top + (i + 0.5) * slot);
    row.scale.y = slot / slotOf(SCREEN.rows);
  });
  const key = JSON.stringify([phase, shown.screen, shown.cloister, (shown.cloister || shown.call || shown.draft !== null) && shown.blink, sessions.map((entry) => [entry.key, entry.name, entry.status]), flying ? Math.floor(t * 12) : shown.resting ? Math.floor(t * 2) : Math.floor(t / 4), shown.resting, shown.flash, shown.call?.name, shown.draft, shown.noise]);
  if (key !== parts.drawn) {
    parts.drawn = key;
    const texture = parts.face.material.map;
    const canvas = texture?.image;
    const pen = canvas?.width ? canvas.getContext('2d') : null;
    if (pen) {
      drawMonitor(pen, canvas.width, canvas.height, shown);
      texture.needsUpdate = true;
    }
    // The one yellow note always on the casing, and one for each session listed, in its state's colour.
    parts.notes.count = Math.max(1, listed.length);
    for (let i = 0; i < SCREEN.rows; i += 1) parts.notes.setColorAt(i, new THREE.Color(i < listed.length ? NOTE[listed[i].status] ?? NOTE.unknown : NOTE.idle));
    if (parts.notes.instanceColor) parts.notes.instanceColor.needsUpdate = true;
  }
  parts.face.material.color.setScalar(GLASS[parts.glass] ?? 1);
}
