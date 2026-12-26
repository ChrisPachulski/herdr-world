// The police box: the outside of the TARDIS, its doors from both sides, and how it fades from
// its berth. A blue police box on the proportions of the 2005 prop, stood at twice the prop's
// size so it holds its own among the ships: 5.8 m to the top of its lamp, on a plinth 3 m
// square, doors toward +z, standing on y = 0.
import { THREE, std, basic, box, cyl, ball, glow, sign, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { hinge } from '../stock.js';
import { FACE, heap } from './kit.js';
import { M, yard, facing, ball as knob, printed } from './ironwork.js';
import { SIZE, THRESHOLD, PIT, EAVE, HEAD, BULKHEAD } from './plan.js';

export const OPEN = 1.4;                            // how far each door swings in, in radians
const INNER_OPEN = 1.75;                            // the room's leaves swing further, back past square, clear of the way in
const DOOR = 0.52;                                  // from the middle of a face to the post on either side
// The rails across a leaf, foot to head, at the prop's size: three equal sunk panels under a
// portrait window 0.43 tall (frames 01, 03, 06, 10).
const RAILS = [[0.1, 0.24], [0.612, 0.672], [1.043, 1.103], [1.475, 1.535], [1.97, 2.03]];
export const PANE = [0.355, 0.43];                  // a window, across and high
export const HATCH = (RAILS[2][1] + RAILS[3][0]) / 2;      // the middle of the top panel, where the plate is
// The lamp's glass: dull while the box stands on its berth, lit white in flight and while it
// comes and goes (frames 05; 35, 37, 38). How bright the windows and the sign are, as a share of
// their drawn colour, parked and in flight.
export const LAMP = { rest: '#C8D4DC', lit: '#F4FAFF' };
const WINDOWS = [[0.9, 0.9, 0.94], [1.32, 1.2, 1.22]];   // by day a pale cool white, at night and in flight warm white-pink (06, 10, 35)
const SIGNS = [0.95, 1.2];
export const HALO = 1.6;                            // the halo's size round the lamp at rest, at the prop's size, big enough to read in orbit (37)
// The paint, as the frames show it (01, 02, 03, 04, 08, 10, 11): a deep greyed navy with a
// green-teal cast, near black in the dark, slate in daylight, never cobalt. Each colour is laid
// under the wear texture, whose plain ground is WEAR of white, so what is seen is about the
// colour times WEAR: the body about #1E3554 to #243F66 (a navy that plainly reads blue, as 01 and
// 08 do, still greyed and never cobalt), the panels a clear step darker, the mouldings a clear
// step lighter, and the roof a pale chalky blue (05), its wear calmer.
const WEAR = 163;
const PAINT = { body: '#2E3F5A', panel: '#243347', edge: '#475A78', roof: '#7E94AE', glow: '#16243A', lift: 0.14 };   // deep navy under the hangar's lamps (01, 09, 10, 11)
const SERIF = '"Times New Roman", Georgia, "Liberation Serif", serif';
// The cream the doors are painted inside (14), about #E4DED0, under a paler wear texture whose
// ground is CREAM.ground of white. Lifted by its own cream glow, so the green rotor light does
// not turn it olive.
const CREAM = { body: '#FBF9F2', panel: '#E4DECE', edge: '#FFFFFA', ground: 240, glow: '#EEF2F2', lift: 0.1 };  // the sunk panels a clear step darker, so their shadow reads on the leaf (13)

// A number from 0 to 1 that is always the same for the same `n`.
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

///////////////
// Drawing
///////////////

// Weathered paint, laid over a colour: the grain of the vertical boards, brush marks, paler
// streaks where rain has run, uneven patches, grime toward the foot and chips. `rubbed` gives
// the piece paler edges where hands and weather have worn the paint thin (posts, rails,
// mouldings); without it the edges are dark, as in the sunk panels.
function drawWear(pen, w, h, rubbed, ground = WEAR, calm = 0) {
  pen.fillStyle = `rgb(${ground},${ground},${ground})`;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 9; i += 1) {
    const x = hash(i + 2000) * w;
    const y = hash(i + 2100) * h;
    const patch = pen.createRadialGradient(x, y, 0, x, y, w * (0.3 + 0.5 * hash(i + 2200)));
    const tone = hash(i + 2300) > 0.5 ? '210,214,220' : '96,100,104';
    patch.addColorStop(0, `rgba(${tone},0.3)`);
    patch.addColorStop(1, `rgba(${tone},0)`);
    pen.fillStyle = patch;
    pen.fillRect(0, 0, w, h);
  }
  for (let i = 0; i < 80; i += 1) {
    const x = hash(i) * w;
    const light = hash(i + 300) > 0.5;
    pen.strokeStyle = light ? `rgba(236,240,246,${0.1 + 0.2 * hash(i + 600)})` : `rgba(20,22,28,${0.12 + 0.22 * hash(i + 600)})`;
    pen.lineWidth = 0.6 + hash(i + 900) * 1.6;
    pen.beginPath();
    pen.moveTo(x, 0);
    for (let k = 1; k <= 8; k += 1) pen.lineTo(x + Math.sin(k * 1.7 + i) * 1.2, (h * k) / 8);
    pen.stroke();
  }
  for (let i = 0; i < 70; i += 1) {
    const light = hash(i + 3000) > 0.45;
    pen.fillStyle = light ? `rgba(226,232,240,${0.14 + 0.18 * hash(i + 3100)})` : `rgba(16,18,24,${0.14 + 0.18 * hash(i + 3100)})`;
    pen.fillRect(hash(i + 3200) * w, hash(i + 3300) * h, 1 + hash(i + 3400) * 3, h * (0.03 + 0.15 * hash(i + 3500)));
  }
  for (let i = 0; i < 14; i += 1) {
    const x = hash(i + 1200) * w;
    const run = pen.createLinearGradient(0, 0, 0, h * (0.3 + 0.6 * hash(i + 1300)));
    run.addColorStop(0, 'rgba(214,224,236,0.32)');
    run.addColorStop(1, 'rgba(214,224,236,0)');
    pen.fillStyle = run;
    pen.fillRect(x, 0, 2 + hash(i + 1400) * 5, h);
  }
  const foot = pen.createLinearGradient(0, h * 0.62, 0, h);
  foot.addColorStop(0, 'rgba(26,20,14,0)');
  foot.addColorStop(1, 'rgba(26,20,14,0.38)');
  pen.fillStyle = foot;
  pen.fillRect(0, h * 0.62, w, h * 0.38);
  for (let i = 0; i < 50; i += 1) {
    pen.fillStyle = hash(i + 1700) > 0.5 ? 'rgba(232,236,244,0.5)' : 'rgba(8,10,16,0.4)';
    const r = 0.6 + hash(i + 1800) * 2.2;
    pen.beginPath();
    pen.ellipse(hash(i + 1500) * w, hash(i + 1600) * h, r * (1 + hash(i + 1900) * 2), r, 0, 0, Math.PI * 2);
    pen.fill();
  }
  pen.fillStyle = `rgba(${ground},${ground},${ground},${calm})`;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = rubbed ? 'rgba(236,240,248,0.55)' : 'rgba(8,10,16,0.4)';
  pen.lineWidth = Math.max(2, w * 0.035);
  pen.strokeRect(0, 0, w, h);
}

// A door window: six panes, three across and two high, each taller than wide, of pebbled
// frosted glass a little uneven from pane to pane, in dark frames. Outside the glass is pale
// lavender-grey (01, 06, 10); seen from inside, the panes blaze white and the bars are cream (13).
const FROSTED = { top: [226, 214, 240], foot: [204, 196, 232], frame: '#121A28' };
const WHITE = { top: [255, 255, 255], foot: [236, 238, 242], frame: '#CEC7B6' };
export function drawWindow(pen, w, h, glass = FROSTED) {
  pen.fillStyle = glass.frame;
  pen.fillRect(0, 0, w, h);
  const bar = Math.max(2, Math.round(w * 0.026));
  const inset = Math.round(w * 0.05);
  const cw = (w - inset * 2 - bar * 2) / 3;
  const ch = (h - inset * 2 - bar) / 2;
  const tone = (rgb, k) => `rgb(${rgb.map((c) => Math.min(255, Math.round(c * k))).join(',')})`;
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 3; c += 1) {
      const x = inset + c * (cw + bar);
      const y = inset + r * (ch + bar);
      const k = 0.96 + 0.08 * hash(r * 3 + c + 40);
      const shade = pen.createLinearGradient(x, y, x + cw * 0.3, y + ch);
      shade.addColorStop(0, tone(glass.top, k));
      shade.addColorStop(1, tone(glass.foot, k));
      pen.fillStyle = shade;
      pen.fillRect(x, y, cw, ch);
      for (let i = 0; i < 90; i += 1) {
        const n = (r * 3 + c) * 100 + i;
        pen.fillStyle = hash(n + 7000) > 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(120,118,150,0.09)';
        pen.beginPath();
        pen.ellipse(x + hash(n + 7100) * cw, y + hash(n + 7200) * ch, 0.5 + hash(n + 7300) * 1.1, 0.5 + hash(n + 7400) * 1.0, 0, 0, Math.PI * 2);
        pen.fill();
      }
      pen.fillStyle = 'rgba(90,92,110,0.3)';
      pen.fillRect(x, y + ch - 2, cw, 2);
    }
  }
}

const drawPanes = (pen, w, h) => drawWindow(pen, w, h, WHITE);

// The lamp's glass, ribbed: lighter and darker flutes all round (05).
export function drawRibs(pen, w, h) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  const flutes = 24;
  for (let i = 0; i < flutes; i += 1) {
    const shade = pen.createLinearGradient((i * w) / flutes, 0, ((i + 1) * w) / flutes, 0);
    shade.addColorStop(0, 'rgba(176,190,202,0.5)');
    shade.addColorStop(0.5, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(176,190,202,0.5)');
    pen.fillStyle = shade;
    pen.fillRect((i * w) / flutes, 0, w / flutes, h);
  }
}

// The hangar's light let in across the landing: brightest at the sill, gone a few metres in.
function drawDaylight(pen, w, h) {
  const fall = pen.createLinearGradient(0, h, 0, 0);
  fall.addColorStop(0, 'rgba(206,226,255,0.75)');
  fall.addColorStop(0.35, 'rgba(184,208,255,0.3)');
  fall.addColorStop(1, 'rgba(170,200,255,0)');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'destination-in';
  const side = pen.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,0)');
  side.addColorStop(0.15, 'rgba(0,0,0,1)');
  side.addColorStop(0.85, 'rgba(0,0,0,1)');
  side.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = side;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

// The sign's words as frame 06 lays them out on its black strip: POLICE and BOX large, PUBLIC
// over CALL small and stacked tight between them, in warm white-gold.
// The letters are drawn TALL times their font's height, standing on the strip's base line, so
// they come out narrow and tall as the sign's are.
function signWords(pen, w, h, ink) {
  const TALL = 1.3;
  const big = fitFont(pen, 'POLICE', w * 0.27, Math.round(h * 0.6), FACE, 400, 4);
  const small = fitFont(pen, 'PUBLIC', w * 0.165, Math.round(h * 0.28), FACE, 500, 2);
  pen.save();
  pen.translate(0, h * 0.8);
  pen.scale(1, TALL);
  text(pen, 'POLICE', w * 0.27, 0, { font: big, color: ink, align: 'center', track: '4px' });
  text(pen, 'BOX', w * 0.775, 0, { font: big, color: ink, align: 'center', track: '4px' });
  text(pen, 'PUBLIC', w * 0.545, (-h * 0.29) / TALL, { font: small, color: ink, align: 'center', track: '2px' });
  text(pen, 'CALL', w * 0.545, 0, { font: small, color: ink, align: 'center', track: '2px' });
  pen.restore();
}

// The sign on every face: the black strip, a fine pale line round its edge.
export function drawSign(pen, w, h) {
  pen.fillStyle = '#06080B';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(200,204,214,0.3)';
  pen.lineWidth = Math.max(1, h * 0.025);
  pen.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  signWords(pen, w, h, '#F6E8B8');
}

// The band over the doors inside: the back of the sign, its words lit through and reversed,
// and the small bare bulbs that light it (14).
function drawBand(pen, w, h) {
  pen.fillStyle = '#040506';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w, 0);
  pen.scale(-1, 1);
  signWords(pen, w, h, '#F8F4E8');
  pen.restore();
  // The small bare bulbs, crisp dots at the strip's two ends, clear of the lettering.
  for (const x of [0.03, 0.97]) {
    pen.fillStyle = '#FFF6E0';
    pen.beginPath();
    pen.arc(w * x, h * 0.5, h * 0.05, 0, Math.PI * 2);
    pen.fill();
  }
}

// Words narrowed to tall, thin capitals and spaced wide, as the plate's are, centred on x, y.
function narrow(pen, words, x, y, width, size, weight, face = FACE) {
  const squeeze = 0.72;
  const track = Math.max(1, Math.round(size * 0.12));
  const font = fitFont(pen, words, width / squeeze, size, face, weight, track);
  pen.save();
  pen.translate(x, y);
  pen.scale(squeeze, 1);
  text(pen, words, 0, 0, { font, color: '#16171A', align: 'center', base: 'middle', track: `${track}px` });
  pen.restore();
}

// The plate on the left door: aged silver-white metal, tarnished at its edges, black lettering
// (07, 08, 12).
export function drawPlate(pen, w, h) {
  const ground = pen.createLinearGradient(0, 0, w, h);
  ground.addColorStop(0, '#DCDDD6');
  ground.addColorStop(0.55, '#CBCCC4');
  ground.addColorStop(1, '#B9B9AF');
  pen.fillStyle = ground;
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i += 1) {
    const x = hash(i + 5000) * w;
    const y = hash(i + 5100) * h;
    const stain = pen.createRadialGradient(x, y, 0, x, y, w * (0.08 + 0.2 * hash(i + 5200)));
    stain.addColorStop(0, 'rgba(128,122,100,0.16)');
    stain.addColorStop(1, 'rgba(128,122,100,0)');
    pen.fillStyle = stain;
    pen.fillRect(0, 0, w, h);
  }
  for (const [x, y] of [[0.05, 0.035], [0.95, 0.035], [0.05, 0.965], [0.95, 0.965]]) {
    pen.fillStyle = '#6E6E66';
    pen.beginPath();
    pen.ellipse(w * x, h * y, w * 0.016, w * 0.016, 0, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = 'rgba(40,40,36,0.8)';
    pen.lineWidth = Math.max(1, w * 0.004);
    pen.beginPath();
    pen.moveTo(w * (x - 0.01), h * y - w * 0.006);
    pen.lineTo(w * (x + 0.01), h * y + w * 0.006);
    pen.stroke();
  }
  const lines = [
    ['POLICE TELEPHONE', 0.1, 400, 0.075, SERIF],
    ['FREE', 0.205, 400, 0.1, SERIF],
    ['FOR USE OF', 0.3, 400, 0.064, SERIF],
    ['PUBLIC', 0.395, 400, 0.1, SERIF],
    ['ADVICE & ASSISTANCE', 0.505, 500, 0.058],
    ['OBTAINABLE IMMEDIATELY', 0.575, 500, 0.058],
    ['OFFICER & CARS', 0.67, 500, 0.058],
    ['RESPOND TO ALL CALLS', 0.74, 500, 0.058],
    ['PULL TO OPEN', 0.87, 600, 0.11],
  ];
  for (const [words, y, weight, size, face] of lines) narrow(pen, words, w / 2, h * y, w * 0.86, Math.round(h * size), weight, face);
}

///////////////
// The paint
///////////////

// The box's paint: the frames and posts (`blue`, with rubbed pale edges), the sunk panels
// (`panel`), the mouldings round them (`edge`), the roof, and the black and the metals of the
// fittings. `lift` lightens the blue for the doors seen inside, lit by the warm room.
export function paints(lift = 0) {
  const rubbed = canvasTex(128, 256, (pen, w, h) => drawWear(pen, w, h, true, WEAR, 0.3));   // the boards' grain and rubbed paint, uneven as 01, 05, 08 and 10 show it
  const sunk = canvasTex(128, 256, (pen, w, h) => drawWear(pen, w, h, false, WEAR, 0.3));
  const chalk = canvasTex(128, 128, (pen, w, h) => drawWear(pen, w, h, false, WEAR, 0.6));
  const paint = (color, wear, rough, glow = PAINT.glow) => {
    const material = std(new THREE.Color(color).offsetHSL(0, 0, lift).getStyle(), { rough, emissive: glow, ei: PAINT.lift });
    material.map = wear;
    return material;
  };
  return {
    blue: paint(PAINT.body, rubbed, 0.6),
    panel: paint(PAINT.panel, sunk, 0.66),
    edge: paint(PAINT.edge, rubbed, 0.5),
    roof: paint(PAINT.roof, chalk, 0.85, '#3C4650'),
    black: std('#0B0D12', { rough: 0.5 }),
    brass: std('#B08A3E', { rough: 0.32, metal: 0.45 }),
    steel: std('#A4A6A0', { rough: 0.35, metal: 0.55 }),
  };
}

// The cream the doors are painted inside, worn the same way.
function creams() {
  const rubbed = canvasTex(128, 256, (pen, w, h) => drawWear(pen, w, h, true, CREAM.ground, 0.88));  // painted white, the grain all but gone (13, 34)
  const paint = (color) => {
    const material = std(color, { rough: 0.5, emissive: CREAM.glow, ei: CREAM.lift });
    material.map = rubbed;
    return material;
  };
  return { blue: paint(CREAM.body), panel: paint(CREAM.panel), edge: paint(CREAM.edge) };
}

// A flat face drawn once and shared by every mesh that shows it: the windows, the sign.
export const drawn = (w, h, draw, ppm) => new THREE.MeshBasicMaterial({ map: canvasTex(Math.round(w * ppm), Math.round(h * ppm), draw), toneMapped: false });

///////////////
// The police box
///////////////

// One door leaf, built from its hinge: the hinge stands at the post on `side` (-1 left, +1
// right, seen from outside), 0.52 m out from the middle, and the leaf reaches to the meeting
// stile in the middle of the face. Three sunk panels in raised frames, each with a moulding
// round it, under a window on a sill. `back` builds only the board, frame, panels and window,
// to lay over the slab's other side. Returns the window.
function leaf(p, side, paint, glass, back = false) {
  const across = (d) => -side * d;                  // `d` metres from the hinge toward the middle
  const mid = across(0.2675);
  if (!back) box(p, DOOR, 1.93, 0.035, paint.panel, across(0.26), 1.065, -0.0125);
  const frame = heap(p);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  if (back) frame.put(paint.panel, cube, [across(0.26), 1.065, 0.007], [0, 0, 0], [DOOR, 1.93, 0.006]);
  frame.put(paint.blue, cube, [across(0.03), 1.065, 0.0225], [0, 0, 0], [0.06, 1.93, 0.035]);
  frame.put(paint.blue, cube, [across(0.4975), 1.065, 0.0225], [0, 0, 0], [0.045, 1.93, 0.035]);
  for (const [y0, y1] of RAILS) frame.put(paint.blue, cube, [mid, (y0 + y1) / 2, 0.0225], [0, 0, 0], [0.415, y1 - y0, 0.035]);
  for (let i = 0; i < 3; i += 1) {
    const y0 = RAILS[i][1];
    const y1 = RAILS[i + 1][0];
    frame.put(paint.edge, cube, [mid, y0 + 0.007, 0.011], [0, 0, 0], [0.39, 0.014, 0.012]);
    frame.put(paint.edge, cube, [mid, y1 - 0.007, 0.011], [0, 0, 0], [0.39, 0.014, 0.012]);
    for (const d of [0.067, 0.468]) frame.put(paint.edge, cube, [across(d), (y0 + y1) / 2, 0.011], [0, 0, 0], [0.014, y1 - y0, 0.012]);
  }
  // The window's surround, its two sides narrowing the opening to the window, and its sill.
  const [y0, y1] = [RAILS[3][1], RAILS[4][0]];
  const sides = (0.415 - PANE[0]) / 2;
  for (const d of [0.06 + sides / 2, 0.475 - sides / 2]) frame.put(paint.blue, cube, [across(d), (y0 + y1) / 2, 0.0175], [0, 0, 0], [sides, y1 - y0, 0.025]);
  frame.put(paint.edge, cube, [mid, y0 - 0.004, 0.045], [0, 0, 0], [0.45, 0.02, 0.034]);
  frame.put(paint.edge, cube, [mid, y1 + 0.003, 0.03], [0, 0, 0], [0.43, 0.014, 0.02]);
  for (const d of [0.06 + sides, 0.475 - sides]) frame.put(paint.edge, cube, [across(d), (y0 + y1) / 2, 0.03], [0, 0, 0], [0.012, y1 - y0, 0.02]);
  frame.done();
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(...PANE), glass);
  pane.position.set(mid, (y0 + y1) / 2, back ? 0.012 : 0.0066);
  p.add(pane);
  return pane;
}

// What the front doors carry outside: the telephone hatch on the left door, a panel standing
// proud of the door filling its top panel, with the plate on it, its hinges on the left and a
// D-shaped pull on the right ("PULL TO OPEN"); on the right door the Yale lock with its keyhole,
// the handle below it, and the strip that covers the line where the doors meet (01, 07, 08, 12).
// The right door's matching panel is left plain: the St John Ambulance roundel came back on the
// eleventh Doctor's box, not this one.
function frontFittings(left, right, paint) {
  const bits = heap(left);
  bits.put(paint.blue, new THREE.BoxGeometry(0.37, 0.342, 0.013), [0.2675, HATCH, 0.0115]);
  for (const y of [HATCH - 0.11, HATCH + 0.11]) bits.put(paint.black, new THREE.BoxGeometry(0.012, 0.04, 0.008), [0.09, y, 0.02]);
  bits.put(paint.steel, new THREE.TorusGeometry(0.03, 0.0045, 5, 10, Math.PI), [0.448, HATCH, 0.021], [0, Math.PI / 2, Math.PI / 2]);
  for (const y of [HATCH - 0.03, HATCH + 0.03]) bits.put(paint.steel, new THREE.BoxGeometry(0.014, 0.01, 0.006), [0.448, y, 0.021]);
  bits.done();
  sign(left, 0.335, 0.318, drawPlate, { x: 0.2675, y: HATCH, z: 0.0185, ppm: 900 });
  const lock = heap(right);
  lock.put(paint.black, new THREE.BoxGeometry(0.008, 1.93, 0.038), [-0.516, 1.065, 0.023]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14), [-0.49, 1.22, 0.046], [Math.PI / 2, 0, 0]);
  lock.put(paint.black, new THREE.BoxGeometry(0.003, 0.012, 0.004), [-0.49, 1.22, 0.053]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.02, 0.02, 0.006, 14), [-0.49, 1.06, 0.043], [Math.PI / 2, 0, 0]);
  lock.put(paint.brass, new THREE.SphereGeometry(0.018, 12, 8), [-0.49, 1.06, 0.061]);
  lock.put(paint.brass, new THREE.CylinderGeometry(0.006, 0.006, 0.018, 8), [-0.49, 1.06, 0.05], [Math.PI / 2, 0, 0]);
  lock.done();
}

// One face of the box in a group turned so that its +z is the face's outward side: the sign
// box over the doors, its black strip framed in a raised blue moulding and its top under the
// cornice, and the two leaves. Returns the leaves' hinges, left then right.
function face(g, k, paint, lit) {
  const f = new THREE.Group();
  f.rotation.y = (k * Math.PI) / 2;
  g.add(f);
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const bits = heap(f);
  bits.put(paint.blue, cube, [0, 2.165, 0.65], [0, 0, 0], [1.04, 0.27, 0.1]);
  bits.put(paint.edge, cube, [0, 2.269, 0.706], [0, 0, 0], [0.996, 0.018, 0.012]);
  bits.put(paint.edge, cube, [0, 2.111, 0.706], [0, 0, 0], [0.996, 0.018, 0.012]);
  for (const sx of [-1, 1]) bits.put(paint.edge, cube, [sx * 0.489, 2.19, 0.706], [0, 0, 0], [0.018, 0.14, 0.012]);
  // The lintel between the posts under the sign, and the sill under the doors.
  bits.put(paint.blue, cube, [0, 2.03, 0.64], [0, 0, 0], [1.04, 0.05, 0.05]);
  bits.put(paint.blue, cube, [0, 0.12, 0.64], [0, 0, 0], [1.04, 0.04, 0.06]);
  bits.done();
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.14), lit.signs[0]);
  strip.position.set(0, 2.19, 0.7012);
  f.add(strip);
  return [-1, 1].map((side) => {
    const door = hinge(f, side * DOOR, 0, 0.6);
    leaf(door, side, paint, lit.windows[0]);
    return door;
  });
}

// How lit the box looks, 0 standing on its berth to 1 in flight: the lamp, the windows and the
// signs. Flight (depart, the vortex, orbit) calls it through the parts build returns.
const STAR = 0.62 * (0.9 / HALO);                  // the star's size at rest, as glow() made it
export function shining(lit, glass, halo, star) {
  return (level) => {
    for (const material of lit.windows) material.color.setRGB(...WINDOWS[0].map((c, i) => c + (WINDOWS[1][i] - c) * level));
    for (const material of lit.signs) material.color.setScalar(SIGNS[0] + (SIGNS[1] - SIGNS[0]) * level);
    glass.color.set(LAMP.rest).lerp(new THREE.Color(LAMP.lit), level);
    halo.material.opacity = 0.8 * level;
    star.material.opacity = level;
    // Lit, the lamp burns as a white star well past its glass, the brightest point on the box (38).
    star.scale.setScalar(STAR * (1 + 2.4 * level));
  };
}

// The lamp on the roof (05): a square base, a dark ring, the ribbed glass drum, tall, behind four
// glazing bars banded top and bottom, and a dark metal cap and finial. Its top is 2.906 m up at
// the prop's size, 5.8 m on the box (PRODUCT.md), the glass half as tall again as it was. Returns the glass.
export const LENS = 2.788;                           // the middle of the glass, up the box
function lantern(body, paint) {
  const glass = basic(LAMP.lit);
  glass.toneMapped = false;                         // the vortex's grade cannot dim it
  glass.map = canvasTex(96, 16, drawRibs);
  box(body, 0.22, 0.035, 0.22, paint.roof, 0, 2.6575, 0, false);
  const bits = heap(body);
  bits.put(paint.black, new THREE.CylinderGeometry(0.092, 0.1, 0.03, 16), [0, 2.69, 0]);
  for (const y of [2.711, 2.865]) bits.put(paint.black, new THREE.CylinderGeometry(0.084, 0.084, 0.012, 16), [0, y, 0]);
  for (let i = 0; i < 4; i += 1) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    bits.put(paint.black, new THREE.BoxGeometry(0.013, 0.15, 0.013), [0.08 * Math.sin(a), LENS, 0.08 * Math.cos(a)], [0, a, 0]);
  }
  bits.put(paint.black, new THREE.CylinderGeometry(0.052, 0.096, 0.03, 16), [0, 2.886, 0]);
  bits.put(paint.black, new THREE.CylinderGeometry(0.01, 0.014, 0.02, 8), [0, 2.9, 0]);
  bits.put(paint.black, new THREE.SphereGeometry(0.014, 10, 8), [0, 2.9, 0]);
  bits.done();
  cyl(body, 0.075, 0.075, 0.15, glass, 0, LENS, 0, 20, false);
  return glass;
}

export function build(g) {
  const paint = paints();
  const body = new THREE.Group();
  body.scale.setScalar(SIZE);
  g.add(body);
  // The plinth, in two steps.
  box(body, 1.5, 0.05, 1.5, paint.blue, 0, 0.025, 0);
  box(body, 1.44, 0.07, 1.44, paint.blue, 0, 0.085, 0);
  // The corner posts, each with a raised strip down both outer faces and a cap under the cornice.
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(body, 0.16, 2.3, 0.16, paint.blue, sx * 0.6, 1.2, sz * 0.6);
      box(body, 0.014, 2.18, 0.09, paint.edge, sx * 0.687, 1.18, sz * 0.6, false);
      box(body, 0.09, 2.18, 0.014, paint.edge, sx * 0.6, 1.18, sz * 0.687, false);
      box(body, 0.18, 0.04, 0.18, paint.blue, sx * 0.6, 0.15, sz * 0.6, false);
    }
  }
  const lit = { windows: [drawn(...PANE, drawWindow, 420)], signs: [drawn(0.96, 0.14, drawSign, 640)] };
  const [left, right] = face(body, 0, paint, lit);
  for (let k = 1; k < 4; k += 1) face(body, k, paint, lit);
  frontFittings(left, right, paint);
  // The roof: a cornice over the signs, then two steps and a shallow pyramid with a flat top in
  // pale chalky blue-grey (05).
  box(body, 1.46, 0.1, 1.46, paint.blue, 0, 2.35, 0);
  box(body, 1.47, 0.02, 1.47, paint.edge, 0, 2.31, 0, false);
  box(body, 1.32, 0.08, 1.32, paint.roof, 0, 2.44, 0);
  box(body, 1.16, 0.07, 1.16, paint.roof, 0, 2.515, 0);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * Math.SQRT2, 0.56 * Math.SQRT2, 0.09, 4, 1, false, Math.PI / 4), paint.roof);
  roof.position.y = 2.595;
  roof.castShadow = true;
  body.add(roof);
  const glass = lantern(body, paint);
  // The halo round the lamp, in a group that grows it to HALO: what flight sets its scale to is
  // grown with it. It starts at the size it always had, so the box measures as it did.
  const lens = new THREE.Group();
  lens.position.y = LENS;
  lens.scale.setScalar(HALO / 0.9);
  body.add(lens);
  const halo = glow(lens, '#E2F0FF', 0.9 * (0.9 / HALO), 0, 0, 0, 0.35);
  const star = glow(lens, '#F4F8FF', 0.62 * (0.9 / HALO), 0, 0, 0, 0);  // a white core that reads as a lit star in the vortex and in space (37, 38)
  star.material.depthTest = false;                  // the lamp's glass and cap never hide it: it burns past them (38)
  star.renderOrder = 5;
  // Every surface, so that depart can fade the box away. The lamp, the windows and the signs
  // (`keep`) stay brightest as it goes, as in frames 35 and 36.
  const skin = [];
  const seen = new Set();
  const bright = new Set([glass, ...lit.windows, ...lit.signs]);
  g.traverse((child) => {
    if (!(child.isMesh || child.isSprite) || child === halo || child === star || seen.has(child.material)) return;
    seen.add(child.material);
    skin.push({ material: child.material, opacity: child.material.opacity, transparent: child.material.transparent, keep: bright.has(child.material) });
  });
  const shine = shining(lit, glass, halo, star);
  shine(0);
  return { left, right, lamp: glass, lit: new THREE.Color(LAMP.lit), halo, star, skin, body, shine };
}

///////////////
// The doors from inside
///////////////

// What the doors carry on their inner side, each piece cast (ironwork.js): on the left door the back of
// the telephone cupboard, a japanned steel case with its cable stapled down the stile, and a bolt at its
// head; on the right door the brass rim lock, its knob and its key plate, and a pull; and on both their
// butt hinges and a kick plate worn bright at the toe (13, 34).
function innerFittings(left, right) {
  const face = facing([0, 0, -0.063], [0, 0, -1]);    // seen from the room: x runs to the left leaf's hinge, z out of the door
  for (const [door, s] of [[left, -1], [right, 1]]) {
    const iron = yard(door, 'tardis-door-iron');
    iron.metal(face, (c) => {
      const span = (a, b) => (s < 0 ? [-b, -a] : [a, b]);
      for (const y of [0.32, 1.073, 1.82]) {
        c.plate(...span(0.006, 0.066), y - 0.062, y + 0.062, 0, 0.006, M.brass, 0.002);
        for (const [dx, dy] of [[0.022, -0.045], [0.05, 0], [0.022, 0.045]]) c.turned(s * dx, y + dy, [[0.007, 0.006, M.steel, 0.9], [0.0055, 0.0078, M.steel, 1], [0, 0.007, M.deep, 0.6]], 9);
        for (const k of [-2, -1, 0, 1, 2]) c.pipe([[0, y + k * 0.025 - 0.0115, 0.006], [0, y + k * 0.025 + 0.0115, 0.006]], 0.0105, M.brass, 10);
        for (const k of [-1, 1]) knob(c, 0, y + k * 0.068, 0.006, 0.009, M.brass, 9);
      }
      c.plate(...span(0.045, 0.485), 0.108, 0.232, 0, 0.004, M.brass, 0.002);
      for (const dx of [0.065, 0.2, 0.33, 0.465]) for (const y of [0.122, 0.218]) c.turned(s * dx, y, [[0.006, 0.004, M.steel, 0.9], [0.0045, 0.0058, M.steel, 1], [0, 0.0055, M.deep, 0.7]], 8);
      if (s < 0) {
        const [x0, x1, y0, y1] = [-0.4325, -0.1025, HATCH - 0.155, HATCH + 0.155];
        c.plate(x0, x1, y0, y1, 0, 0.078, M.black, 0.012, M.iron);
        c.plate(x0 + 0.018, x1 - 0.018, y0 + 0.018, y1 - 0.018, 0.078, 0.088, M.black, 0.005, M.steel);
        for (const x of [x0 + 0.034, x1 - 0.034]) for (const y of [y0 + 0.034, y1 - 0.034]) c.turned(x, y, [[0.009, 0.088, M.brass, 0.9], [0.007, 0.092, M.brass, 1], [0, 0.0925, M.brass, 1]], 10);
        for (let k = 0; k < 5; k += 1) c.quad([x0 + 0.06, y1 - 0.075 - k * 0.018, 0.0885], [x1 - 0.06, y1 - 0.075 - k * 0.018, 0.0885], [x1 - 0.06, y1 - 0.065 - k * 0.018, 0.096], [x0 + 0.06, y1 - 0.065 - k * 0.018, 0.096], M.iron, [0.4, 0.4, 1, 1]);
        printed(c, 'phone', -0.35, -0.185, y0 + 0.055, y0 + 0.108, 0.0892);
        c.turned(x1 - 0.032, HATCH - 0.02, [[0.012, 0.088, M.brass, 0.9], [0.01, 0.1, M.brass, 1], [0, 0.101, M.brass, 1]], 12);
        // The cable, down to the lower rail and across to the hinge.
        c.pipe([[-0.26, y0 + 0.02, 0.04], [-0.262, y0 - 0.03, 0.03], [-0.24, 1.075, 0.012], [-0.12, 1.07, 0.01], [-0.06, 1.0, 0.01], [-0.048, 0.8, 0.01], [-0.05, 0.42, 0.01], [-0.02, 0.26, 0.012]], 0.0065, M.cloth, 8, 40);
        for (const [x, y] of [[-0.18, 1.0735], [-0.05, 0.9], [-0.049, 0.66], [-0.05, 0.47]]) c.plate(x - 0.011, x + 0.011, y - 0.006, y + 0.006, 0.004, 0.019, M.brass, 0.003);
        // The bolt at its head.
        c.plate(-0.5, -0.462, 1.78, 1.95, 0, 0.005, M.brass, 0.002);
        c.pipe([[-0.481, 1.79, 0.013], [-0.481, 2.02, 0.013]], 0.008, M.steel, 9);
        for (const y of [1.81, 1.92]) c.plate(-0.495, -0.467, y - 0.01, y + 0.01, 0.004, 0.024, M.brass, 0.004);
        knob(c, -0.481, 1.79, 0.02, 0.013, M.brass, 12);
      } else {
        const [x, y] = [0.445, 1.05];
        c.plate(x - 0.058, x + 0.05, y - 0.085, y + 0.085, 0, 0.034, M.brass, 0.006);
        c.plate(x - 0.048, x + 0.04, y - 0.075, y + 0.075, 0.034, 0.038, M.bronze, 0.003);
        for (const dx of [-0.049, 0.041]) for (const dy of [-0.076, 0.076]) c.turned(x + dx, y + dy, [[0.0055, 0.034, M.steel, 0.9], [0.004, 0.0375, M.steel, 1], [0, 0.037, M.deep, 0.7]], 8);
        c.turned(x - 0.018, y + 0.032, [[0.021, 0.038, M.brass, 0.8], [0.018, 0.043, M.brass, 1], [0.0085, 0.046, M.brass, 0.9], [0.008, 0.058, M.brass, 0.9], [0.018, 0.066, M.brass, 1], [0.0235, 0.078, M.brass, 1], [0.021, 0.09, M.brass, 1], [0.011, 0.0965, M.brass, 1], [0, 0.0975, M.edge, 1]], 22);
        c.turned(x - 0.012, y - 0.034, [[0.017, 0.038, M.brass, 0.9], [0.0155, 0.041, M.brass, 1], [0.0045, 0.0412, M.brass, 1], [0.0042, 0.036, M.deep, 0.2], [0, 0.036, M.deep, 0.2]], 18);
        c.quad([x - 0.0145, y - 0.0525, 0.0414], [x - 0.0095, y - 0.0525, 0.0414], [x - 0.0105, y - 0.036, 0.0414], [x - 0.0135, y - 0.036, 0.0414], M.deep, 0.2);
        // The pull under it, its grip bright with use.
        c.pipe([[x, 0.72, 0.0], [x, 0.722, 0.035], [x, 0.75, 0.05], [x, 0.85, 0.05], [x, 0.878, 0.035], [x, 0.88, 0.0]], 0.0085, M.brass, 10, 30);
        for (const dy of [0.72, 0.88]) c.turned(x, dy, [[0.02, 0, M.brass, 0.7], [0.018, 0.006, M.brass, 1], [0.01, 0.008, M.brass, 1]], 14);
      }
    });
    iron.done();
  }
}

let built = null;                                   // the doors in the room, for idle to light by what is outside

// The inside of the police box doors, set in the bulkhead at the top of the ramp. They are the
// box's own front doors, both faces of them, standing where the box's doors stand once the box is
// moved into the room (THRESHOLD.room minus THRESHOLD.ship), so the doors seen from the hangar
// through the doorway are these, swinging in as the box's swing in. Inside they are painted
// cream, the frame round them too, and over them the back of the sign box is a black band, the
// sign's words lit through it and reversed (14), set in a bronze surround in the bulkhead.
// Returns the two hinges, left then right seen from outside, the windows' inner panes and the
// light let in across the landing.
export function innerDoors(scene, mats) {
  const { room, ship, scale } = THRESHOLD;
  const size = SIZE * scale;                        // inside, the doors are at the prop's own size
  const half = THRESHOLD.half * scale;
  const top = room[1] + THRESHOLD.high * scale;
  const gap = DOOR * size;                          // half the box's front: both doors stand in the opening
  const band = room[1] - scale * ship[1] + 2.43;     // the back of the sign band over the doors, where the roundels' band over them ends
  const wall = [PIT, Math.max(EAVE, band + 0.26)];  // the bulkhead's foot and top: up past the band, not at the eave (13, 14)
  const across = BULKHEAD.half;                     // half its width: the flat wall, meeting the round wall at both ends
  const back = room[2] + 0.16 * size;               // its middle, just behind the doors
  box(scene, across - gap, wall[1] - wall[0], 0.25, mats.panel, -(across + gap) / 2, (wall[0] + wall[1]) / 2, back);
  box(scene, across - gap, wall[1] - wall[0], 0.25, mats.panel, (across + gap) / 2, (wall[0] + wall[1]) / 2, back);
  box(scene, gap * 2, wall[1] - top, 0.25, mats.panel, 0, (wall[1] + top) / 2, back);
  box(scene, gap * 2, room[1] - wall[0], 0.25, mats.panel, 0, (wall[0] + room[1]) / 2, back);
  // The recess the doors stand in: two olive-bronze jambs proud of the bulkhead, outboard of the
  // bronze surround so the studded posts show between them, up to the surround's head. The black
  // band over the doors is the recess's head, as in the source: nothing crosses in front of it, so
  // its reversed lit words and the bulbs at its foot read from the platform and the landing (14, 34).
  const reveal = 0.14;
  const face = back - 0.125 - reveal / 2;
  const jamb = 0.88 * size + 0.08;                  // the jambs' middles: clear of the surround and of the open leaves
  const head = band - 2.43 + 2.58 * size;            // the surround's top, in the room
  for (const sx of [-1, 1]) box(scene, 0.14, head - room[1], reveal, mats.rib, sx * jamb, (room[1] + head) / 2, face);
  const inner = new THREE.Group();
  inner.name = 'tardis-doors';
  inner.position.set(room[0] - scale * ship[0], room[1] - scale * ship[1], room[2] - scale * ship[2]);
  inner.scale.setScalar(size);
  scene.add(inner);
  const outer = paints(0.1);
  const within = creams();
  // The box's front posts and the back of its sign box, seen from inside.
  const frame = heap(inner);
  for (const sx of [-1, 1]) {
    frame.put(within.blue, new THREE.BoxGeometry(0.16, 2.28, 0.16), [sx * 0.6, 1.24, 0.6]);
    frame.put(within.edge, new THREE.BoxGeometry(0.03, 1.88, 0.04), [sx * 0.535, 1.08, 0.505]);  // stops at the band's foot, so the band's ends run straight (13)
  }
  frame.put(outer.black, new THREE.BoxGeometry(1.04, 0.36, 0.15), [0, 2.2, 0.6]);  // between the posts and a little behind their faces: no shared plane at the corners (13, 34)
  frame.put(within.blue, new THREE.BoxGeometry(1.36, 0.05, 0.2), [0, 2.4, 0.6]);
  frame.put(within.edge, new THREE.BoxGeometry(1.36, 0.03, 0.05), [0, 2.005, 0.5]);
  // The bronze surround in the bulkhead, stepped out round the box's frame.
  // Cast plates with a rolled brass bead along their inner edge, a stepped rib outside it, and round studs
  // up the posts and the plates (13, 34).
  const stud = new THREE.SphereGeometry(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2);
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k += 1) frame.put(mats.brass, stud, [sx * 0.6, 0.4 + k * 0.38, 0.52], [0, 0, 0], [0.016, 0.016, 0.012]);
  const cast = yard(inner, 'tardis-doors-surround', { keep: true });
  cast.metal(facing([0, 0, 0.57], [0, 0, -1]), (c) => {
    for (const sx of [-1, 1]) {
      const span = (a, b) => (sx < 0 ? [-b, -a] : [a, b]);
      for (const [y0, y1] of [[0, 0.84], [0.846, 1.66], [1.666, 2.375]]) c.plate(...span(0.682, 0.88), y0, y1, -0.05, 0, M.bronze, 0.008);
      c.plate(...span(0.835, 0.875), 0, 2.375, 0, 0.014, M.dull, 0.005);
      c.pipe([[sx * 0.69, 0, 0.004], [sx * 0.69, 2.39, 0.004]], 0.014, M.brass, 12);
      for (let k = 0; k < 9; k += 1) c.turned(sx * 0.77, 0.13 + k * 0.27, [[0.021, 0, M.brass, 0.7], [0.019, 0.007, M.brass, 1], [0.011, 0.013, M.brass, 1], [0, 0.015, M.brass, 1]], 14);
    }
    c.plate(-0.88, 0.88, 2.381, 2.58, -0.05, 0, M.bronze, 0.008);
    c.plate(-0.86, 0.86, 2.535, 2.57, 0, 0.014, M.dull, 0.005);
    c.pipe([[-0.69, 2.39, 0.004], [0.69, 2.39, 0.004]], 0.014, M.brass, 12);
    for (const s of [-1, 1]) knob(c, s * 0.69, 2.39, 0.004, 0.015, M.brass, 12);
    for (let k = 0; k < 7; k += 1) c.turned(-0.78 + k * 0.26, 2.465, [[0.021, 0, M.brass, 0.7], [0.019, 0.007, M.brass, 1], [0.011, 0.013, M.brass, 1], [0, 0.015, M.brass, 1]], 14);
  });
  cast.done();
  frame.done();
  // Four bulbs along the foot of the band, lit (14).
  const bulbs = heap(inner);
  const bulbLit = basic('#FFF4DC', { fog: false });
  for (const x of [-0.45, -0.15, 0.15, 0.45]) bulbs.put(bulbLit, new THREE.SphereGeometry(0.028, 8, 4), [x, 2.08, 0.505]);
  bulbs.done();
  sign(inner, 1.04, 0.2, drawBand, { y: 2.2, z: 0.517, ry: Math.PI, ppm: 520 }).name = 'tardis-band';  // between the posts' inner faces, so its ends run straight down them, no notch (13)
  // The two leaves on their hinges: the outer face as on the box, and the inner face laid over
  // the slab's other side.
  const outside = drawn(...PANE, drawWindow, 300);
  const pane = drawn(...PANE, drawPanes, 300);
  const hinges = [-1, 1].map((side) => {
    const door = hinge(inner, side * DOOR, 0, 0.6);
    leaf(door, side, outer, outside);
    const back = new THREE.Group();
    back.position.z = -0.025;
    back.scale.z = -1;
    door.add(back);
    leaf(back, side, within, pane, true);
    return door;
  });
  frontFittings(hinges[0], hinges[1], outer);
  innerFittings(hinges[0], hinges[1]);
  // What comes in from outside while they stand open, across the landing to its edge.
  const daylight = new THREE.MeshBasicMaterial({ map: canvasTex(32, 128, drawDaylight), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const [x0, y0, z0] = room;
  const floor = new THREE.BufferGeometry();
  const corners = [[-half, z0 - 0.02], [half, z0 - 0.02], [half * 1.45, HEAD], [-half * 1.45, HEAD]].map(([x, z]) => [x0 + x, y0 + 0.014, z]);
  floor.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => corners[i]), 3));
  floor.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => [[0, 0], [1, 0], [1, 1], [0, 1]][i]), 2));
  const lit = new THREE.Mesh(floor, daylight);
  lit.visible = false;
  scene.add(lit);
  built = { left: hinges[0], right: hinges[1], lit, panes: [pane], open: 0, strength: HANGAR.strength };
  return built;
}

///////////////
// What is outside, seen from in
///////////////

// The light through the doors' frosted panes and across the landing, by where the box is. In
// the hangar the panes blaze near white, as the daylit panes do in frames 13 and 14. In orbit
// the panes are dark, with the sun's colour in them, and so is the light let in. Taking off and
// landing, the vortex's fire and blue flicker in the glass.
const HANGAR = { panes: '#ECEEF2', light: '#C8D8F0', strength: 0.4 };
const ORBIT = { panes: 0.2, strength: 0.55 };
const FIRE = new THREE.Color(1.0, 0.5, 0.16);
const ICE = new THREE.Color(0.3, 0.52, 1.0);
const TINT = new THREE.Color();

// `parts` is what inside() returned; left out, the doors built last. Every frame while aboard.
export function idle(t, parts, drive = {}) {
  const doors = parts?.panes ? parts : built;
  if (!doors) return;
  const flying = drive.phase === 'lift' || drive.phase === 'vortex' || drive.phase === 'land';
  if (flying) {
    const flicker = 0.5 + 0.5 * Math.sin(t * 9.3) * Math.sin(t * 3.1 + 1.2);
    TINT.copy(FIRE).lerp(ICE, flicker).multiplyScalar(0.45 + 0.55 * (drive.flight ?? 1) * (0.6 + 0.4 * Math.sin(t * 23)));
    doors.strength = HANGAR.strength;
  } else if (drive.outside === 'orbit') {
    TINT.set(drive.sky ?? '#FFE2A8').multiplyScalar(ORBIT.panes);
    doors.lit.material.color.set(drive.sky ?? '#FFE2A8');
    doors.strength = ORBIT.strength;
  } else {
    TINT.set(HANGAR.panes);
    doors.lit.material.color.set(HANGAR.light);
    doors.strength = HANGAR.strength;
  }
  for (const pane of doors.panes) pane.color.copy(TINT);
  doors.lit.material.opacity = doors.open * doors.strength;
}

// The doors `ajar` open, 0 shut to 1 wide: both swing inward, the left one with its notice the
// mirror of the right, so the owner walks through the whole front. The box's own swing into the
// box and the ones in the room into the room the same way. `inner` is what inside() returned.
export function swing(ajar, parts, inner) {
  for (const pair of [parts, inner]) {
    if (!pair?.left) continue;
    const open = (pair === inner ? INNER_OPEN : OPEN) * ajar;
    pair.right.rotation.y = -open;
    pair.left.rotation.y = open;
  }
  if (!inner?.lit) return;
  inner.open = ajar;
  inner.lit.visible = ajar > 0;
  inner.lit.material.opacity = ajar * (inner.strength ?? HANGAR.strength);
  inner.lit.scale.x = 0.1 + 0.9 * ajar;
}

// The doors can be clicked from inside: they open, or shut.
export const controls = [{ id: 'doors', part: 'tardis-doors', kind: 'doors', label: 'The doors', act: 'doors', seconds: 0.2 }];

///////////////
// Leaving the berth
///////////////

// While the box is see-through, only its nearest surfaces are drawn, so it fades as one thing
// rather than showing its own insides: a copy of every surface that only fills the depth is
// drawn just before it. Made the first time it is needed.
function veil(parts, on) {
  if (!parts.veil) {
    const fill = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true });
    const meshes = [];
    parts.body.traverse((child) => {
      if (child.isMesh) meshes.push(child);
    });
    parts.veil = meshes.map((mesh) => {
      const copy = new THREE.Mesh(mesh.geometry, fill);
      copy.renderOrder = 1;
      copy.visible = false;
      mesh.add(copy);
      return { mesh, copy };
    });
  }
  if (parts.veiled === on) return;
  parts.veiled = on;
  for (const { mesh, copy } of parts.veil) {
    copy.visible = on;
    mesh.renderOrder = on ? 2 : 0;
  }
}

// As the series shows it (35, 36): a slow fade over several seconds, the box going out and coming
// back six times, each time fainter, its lamp flaring at every ebb, and then it is gone. Coming
// back is the same, played the other way.
const PULSES = 6;
export const depart = {
  style: 'vanish',
  seconds: 7,
  frame(p, parts) {
    const ebb = 0.5 - 0.5 * Math.cos(p * PULSES * Math.PI * 2);
    const left = Math.max(0, 1 - p) ** 0.85;
    const seen = p <= 0 ? 1 : left * (1 - 0.7 * ebb) * Math.min(1, (1 - p) * 6);
    if (parts.body) veil(parts, seen < 0.999);
    for (const item of parts.skin) {
      const clear = item.transparent || seen < 0.999;
      if (item.material.transparent !== clear) {
        item.material.transparent = clear;
        item.material.needsUpdate = true;
      }
      item.material.opacity = item.opacity * (item.keep ? Math.min(1, seen * 2.2) : seen);
    }
    parts.shine?.(p <= 0 ? 0 : 1);
    const flare = p <= 0 ? 0 : 0.25 + 0.75 * ebb;
    if (p > 0) parts.lamp.color.copy(parts.lit).multiplyScalar(0.6 + 0.9 * flare);
    parts.halo.material.opacity = p <= 0 ? 0 : (0.3 + 0.7 * flare) * Math.min(1, seen * 3);
    parts.halo.scale.setScalar(p <= 0 ? 0.9 : 0.9 + 1.3 * flare);
    if (parts.star) parts.star.material.opacity = p <= 0 ? 0 : Math.min(1, (0.6 + 0.4 * flare) * Math.min(1, seen * 3));
  },
};

// The doors seen from inside, in the console room's zone.
export function inside({ zones, mats }) {
  return innerDoors(zones.console, mats);
}
