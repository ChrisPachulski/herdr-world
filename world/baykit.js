// What the crew gallery is made of (bays.js builds it): its painted and plated surfaces as
// canvas textures, a few shapes that follow the gallery's curve with their texture laid in
// metres, and the merge that turns the many small parts of each bay into one mesh per material,
// so the detail costs triangles and not draws. Textures are made once and shared by every build.
import { THREE, canvasTex, text, fitFont } from '../storyboard/rig.js';
import { CZ } from './bowl.js';
import { FACE } from './deck.js';

const TAU = Math.PI * 2;
export const HAZARD = '#E0B22A';                    // the yellow of hazard paint, as deck.js has it

// A seeded generator, so the wear is the same on every load.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const made = new Map();                             // textures by name, made once
function once(name, make) {
  if (!made.has(name)) made.set(name, make());
  return made.get(name);
}
function tiled(map, colour = true) {
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  if (!colour) map.colorSpace = THREE.NoColorSpace;
  return map;
}
// Scuffs and grime over a texture: soft dark blots and fine light scratches.
function wear(g, w, h, rand, { blots = 30, scratches = 40, dark = 0.16, light = 0.05 } = {}) {
  for (let i = 0; i < blots; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 8 + rand() * 40;
    const blot = g.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(0,0,0,${dark * (0.3 + rand() * 0.7)})`);
    blot.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = blot;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < scratches; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const a = rand() * TAU;
    const long = 6 + rand() * 40;
    g.strokeStyle = `rgba(190,205,225,${light * (0.3 + rand())})`;
    g.lineWidth = 0.6 + rand();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
    g.stroke();
  }
}

// The gallery's floor: 1.2 m plates of tread plate, four to the texture (2.4 m), bevelled,
// bolted at the corners, worn darker where the droids roll. With its roughness map.
export function floorPlates() {
  return once('floor', () => {
    const S = 512;
    const P = S / 2;
    const draw = (g, rough) => {
      const rand = seeded(31);
      g.fillStyle = rough ? '#6A6A6A' : '#0D1015';
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 4; i += 1) {
        const x = (i % 2) * P;
        const y = Math.floor(i / 2) * P;
        g.fillStyle = rough ? '#585858' : ['#232A33', '#252C36', '#212831', '#242B34'][i];
        g.fillRect(x + 3, y + 3, P - 6, P - 6);
        // The tread: short raised bars in alternate directions.
        for (let ty = 10; ty < P - 10; ty += 16) {
          for (let tx = 10; tx < P - 10; tx += 16) {
            const turn = ((tx + ty) / 16) % 2 ? 0.7 : -0.7;
            g.save();
            g.translate(x + tx, y + ty);
            g.rotate(turn);
            g.fillStyle = rough ? '#7A7A7A' : 'rgba(150,170,195,0.07)';
            g.fillRect(-5, -1.2, 10, 2.4);
            g.restore();
          }
        }
        if (!rough) {
          g.fillStyle = 'rgba(170,195,230,0.09)';
          g.fillRect(x + 3, y + 3, P - 6, 2);
          g.fillRect(x + 3, y + 3, 2, P - 6);
          g.fillStyle = 'rgba(0,0,0,0.4)';
          g.fillRect(x + 3, y + P - 5, P - 6, 2);
          g.fillRect(x + P - 5, y + 3, 2, P - 6);
        }
        for (const [bx, by] of [[11, 11], [P - 11, 11], [11, P - 11], [P - 11, P - 11]]) {
          g.fillStyle = rough ? '#999999' : '#0B0E12';
          g.beginPath();
          g.arc(x + bx, y + by, 4, 0, TAU);
          g.fill();
          if (!rough) {
            g.fillStyle = 'rgba(180,200,230,0.18)';
            g.beginPath();
            g.arc(x + bx - 1, y + by - 1, 1.6, 0, TAU);
            g.fill();
          }
        }
      }
      if (!rough) wear(g, S, S, rand, { blots: 26, scratches: 60, dark: 0.22, light: 0.06 });
      else wear(g, S, S, rand, { blots: 0, scratches: 60, light: 0.5 });
    };
    const map = tiled(canvasTex(S, S, (g) => draw(g, false)));
    map.userData.rough = tiled(canvasTex(S, S, (g) => draw(g, true)), false);
    return map;
  });
}

// The back wall, one bay of it 2.6 m wide and the full 6.65 m high, laid in metres: a dark kick
// plate at the foot, two rows of panels with recessed seams and countersunk fixings, a vent grille
// in every upper panel, the band for the services at the top, grime gathered low.
export const WALL_TEX = { w: 2.6, h: 6.65 };
export function wallPanels() {
  return once('wall', () => {
    const W = 512;
    const H = 1310;
    const m = W / WALL_TEX.w;                      // pixels per metre
    const y = (metres) => H - metres * m;          // the texture's top is the wall's top
    return tiled(canvasTex(W, H, (g) => {
      const rand = seeded(77);
      g.fillStyle = '#1D232B';
      g.fillRect(0, 0, W, H);
      const panel = (x0, y0, x1, y1, tone) => {
        const fade = g.createLinearGradient(0, y1, 0, y0);
        fade.addColorStop(0, tone[0]);
        fade.addColorStop(1, tone[1]);
        g.fillStyle = fade;
        g.fillRect(x0, y1, x1 - x0, y0 - y1);
        g.fillStyle = 'rgba(0,0,0,0.55)';
        g.fillRect(x0, y1, x1 - x0, 3);
        g.fillRect(x1 - 3, y1, 3, y0 - y1);
        g.fillStyle = 'rgba(160,185,220,0.08)';
        g.fillRect(x0, y0 - 2, x1 - x0, 2);
        g.fillRect(x0, y1, 2, y0 - y1);
        for (const fx of [x0 + 12, x1 - 12]) {
          for (const fy of [y1 + 12, y0 - 12, (y0 + y1) / 2]) {
            g.fillStyle = '#12161B';
            g.beginPath();
            g.arc(fx, fy, 3.2, 0, TAU);
            g.fill();
          }
        }
      };
      // The kick plate, 0.3 m, ribbed.
      g.fillStyle = '#15191F';
      g.fillRect(0, y(0.3), W, 0.3 * m);
      for (let x = 0; x < W; x += 14) {
        g.fillStyle = 'rgba(150,170,200,0.05)';
        g.fillRect(x, y(0.3) + 4, 6, 0.3 * m - 8);
      }
      // Lower panels to the trim at 2.6 m, upper ones to 5.0 m.
      for (const [x0, x1] of [[0, W / 2], [W / 2, W]]) {
        panel(x0 + 2, y(0.32), x1 - 2, y(2.55), ['#222932', '#262E38']);
        panel(x0 + 2, y(2.65), x1 - 2, y(5.0), ['#232A33', '#1F252D']);
        // A grille in each upper panel.
        const gx = x0 + (x1 - x0) * 0.22;
        const gw = (x1 - x0) * 0.56;
        g.fillStyle = '#101317';
        g.fillRect(gx, y(4.6), gw, 0.28 * m);
        for (let k = 0; k < 9; k += 1) {
          g.fillStyle = 'rgba(150,175,205,0.12)';
          g.fillRect(gx + 4, y(4.6) + 4 + k * 6, gw - 8, 2);
        }
      }
      // The services band at the top, darker, with a seam.
      g.fillStyle = '#161A20';
      g.fillRect(0, 0, W, y(5.0));
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, y(5.0) - 3, W, 3);
      // Grime gathered low, and scuffs at the height of a droid's arms.
      const low = g.createLinearGradient(0, y(1.4), 0, H);
      low.addColorStop(0, 'rgba(0,0,0,0)');
      low.addColorStop(1, 'rgba(0,0,0,0.28)');
      g.fillStyle = low;
      g.fillRect(0, y(1.4), W, 1.4 * m);
      wear(g, W, H, rand, { blots: 20, scratches: 50, dark: 0.12, light: 0.05 });
    }));
  });
}

// The ceiling between two ribs, laid in metres (2.6 by 3 m to the texture): coffered panels of
// perforated acoustic plate with a seam down each side.
export function ceilingPanels() {
  return once('ceiling', () => {
    const W = 512;
    const H = 590;
    return tiled(canvasTex(W, H, (g) => {
      const rand = seeded(5);
      g.fillStyle = '#0E1115';
      g.fillRect(0, 0, W, H);
      for (const [x0, y0] of [[0, 0], [W / 2, 0], [0, H / 2], [W / 2, H / 2]]) {
        g.fillStyle = '#181C22';
        g.fillRect(x0 + 6, y0 + 6, W / 2 - 12, H / 2 - 12);
        g.fillStyle = 'rgba(0,0,0,0.5)';
        for (let yy = y0 + 18; yy < y0 + H / 2 - 14; yy += 9) {
          for (let xx = x0 + 18; xx < x0 + W / 2 - 14; xx += 9) g.fillRect(xx, yy, 2, 2);
        }
        g.fillStyle = 'rgba(150,175,210,0.06)';
        g.fillRect(x0 + 6, y0 + 6, W / 2 - 12, 2);
      }
      wear(g, W, H, rand, { blots: 10, scratches: 0, dark: 0.2 });
    }));
  });
}

// Hazard paint: yellow and black at 45 degrees, chipped. Laid along u, one repeat each 0.5 m.
export function hazard() {
  return once('hazard', () => {
    const map = canvasTex(256, 64, (g) => {
      const rand = seeded(13);
      g.fillStyle = HAZARD;
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#14171C';
      for (let x = -64; x < 256 + 64; x += 64) {
        g.beginPath();
        g.moveTo(x, 64);
        g.lineTo(x + 32, 64);
        g.lineTo(x + 96, 0);
        g.lineTo(x + 64, 0);
        g.closePath();
        g.fill();
      }
      for (let i = 0; i < 70; i += 1) {
        g.fillStyle = `rgba(40,44,50,${0.3 + rand() * 0.6})`;
        g.beginPath();
        g.arc(rand() * 256, rand() * 64, 0.5 + rand() * 2.5, 0, TAU);
        g.fill();
      }
    });
    return tiled(map);
  });
}

// A soft round pool of light, white in the middle to nothing at the edge, for laying on a floor
// or a bench under a lamp (drawn adding).
export function pool() {
  return once('pool', () => canvasTex(256, 256, (g) => {
    const fall = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    fall.addColorStop(0, 'rgba(255,255,255,1)');
    fall.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    fall.addColorStop(0.7, 'rgba(255,255,255,0.15)');
    fall.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = fall;
    g.fillRect(0, 0, 256, 256);
  }));
}

// A tool board, 2.6 by 1.3 m: pegboard with each tool's outline painted where it hangs.
export function pegboard() {
  return once('pegboard', () => canvasTex(1024, 512, (g) => {
    const rand = seeded(91);
    g.fillStyle = '#1B2027';
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = '#0D1014';
    for (let y = 14; y < 512; y += 22) for (let x = 14; x < 1024; x += 22) g.fillRect(x - 2, y - 2, 4, 4);
    g.fillStyle = '#0B0E12';
    g.fillRect(0, 470, 1024, 42);
    text(g, 'RETURN EVERY TOOL TO ITS OUTLINE', 30, 500, { font: `700 26px ${FACE}`, color: '#8FA6C0', track: '3px' });
    wear(g, 1024, 512, rand, { blots: 14, scratches: 30, dark: 0.18 });
  }));
}

// The crates' stencilled numbers, one sheet of cells (CRATE_CELL) so every crate's number shares
// a material: each cell a two-figure number in worn white paint over a small part code, clear
// round them, for the flat place a crate's front leaves.
export const CRATE_CELL = { cols: 8, rows: 4, count: 32, aspect: 1.6 };   // cells across and down, and each cell's width over its height
export function crateNumbers() {
  return once('crateNumbers', () => canvasTex(1280, 400, (g) => {
    const rand = seeded(17);
    const [w, h] = [1280 / CRATE_CELL.cols, 400 / CRATE_CELL.rows];
    g.clearRect(0, 0, 1280, 400);
    for (let i = 0; i < CRATE_CELL.count; i += 1) {
      const [x, y] = [(i % CRATE_CELL.cols) * w, Math.floor(i / CRATE_CELL.cols) * h];
      const n = 1 + Math.floor(rand() * 98);
      text(g, String(n).padStart(2, '0'), x + w / 2, y + h * 0.66, { font: `700 60px ${FACE}`, color: 'rgba(232,236,240,0.9)', align: 'center', track: '4px' });
      text(g, 'P-' + String(1000 + Math.floor(rand() * 8999)), x + w / 2, y + h * 0.9, { font: `700 14px ${FACE}`, color: 'rgba(232,236,240,0.7)', align: 'center', track: '2px' });
      g.save();                                     // the paint worn through in places
      g.globalCompositeOperation = 'destination-out';
      for (let s = 0; s < 18; s += 1) g.fillRect(x + rand() * w, y + rand() * h, 1 + rand() * 4, 1 + rand() * 2);
      g.restore();
    }
  }));
}

// The thruster's data plate, on the flat place its model leaves on the barrel: its name, its
// mark and the warning the old skin carried.
export function dataPlate() {
  return once('dataPlate', () => canvasTex(256, 116, (g) => {
    const rand = seeded(23);
    g.fillStyle = '#C9CED5';
    g.fillRect(0, 0, 256, 116);
    g.fillStyle = '#2A3038';
    g.fillRect(0, 0, 256, 26);
    text(g, 'MAIN DRIVE', 128, 20, { font: `700 18px ${FACE}`, color: '#E8ECF0', align: 'center', track: '3px' });
    text(g, 'THR-7', 128, 66, { font: `700 38px ${FACE}`, color: '#1E232A', align: 'center', track: '4px' });
    text(g, 'DO NOT STEP', 128, 100, { font: `700 18px ${FACE}`, color: '#8A2A22', align: 'center', track: '3px' });
    wear(g, 256, 116, rand, { blots: 4, scratches: 10, dark: 0.15, light: 0.1 });
  }));
}

// Lettering on its own (transparent round it), stencilled and a little worn: for paint on a floor
// or a wall. Returns the texture and its width per unit height.
export function stencil(words, colour = '#D8DEE6') {
  return once('stencil:' + words + colour, () => {
    const H = 128;
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `700 96px ${FACE}`;
    const W = Math.max(64, Math.ceil(((probe.measureText ? probe.measureText(words).width : words.length * 50) + words.length * 10 + 40) / 4) * 4);
    const map = canvasTex(W, H, (g) => {
      const rand = seeded(words.length * 131);
      g.clearRect(0, 0, W, H);
      text(g, words, W / 2, 104, { font: `700 96px ${FACE}`, color: colour, align: 'center', track: '10px' });
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 160; i += 1) {
        g.fillStyle = `rgba(0,0,0,${0.3 + rand() * 0.7})`;
        g.beginPath();
        g.arc(rand() * W, rand() * H, 0.6 + rand() * 2.2, 0, TAU);
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
    });
    map.userData.aspect = W / H;
    return map;
  });
}

// A lit sign: a dark plate with a bar of the machine's colour and lettering, "w" by "h" pixels.
// "lines" are [words, size, colour] from the top.
export function plate(key, w, h, accent, lines, { bar = 'left' } = {}) {
  return once('plate:' + key + accent, () => canvasTex(w, h, (g) => {
    g.fillStyle = '#080B10';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(124,203,255,0.035)';
    for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
    g.fillStyle = accent;
    if (bar === 'left') g.fillRect(0, 0, Math.max(8, w * 0.012), h);
    else g.fillRect(0, h - Math.max(6, h * 0.05), w, Math.max(6, h * 0.05));
    g.strokeStyle = 'rgba(220,235,255,0.18)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
    let y = 0;
    for (const [words, size, colour, align = 'left'] of lines) {
      y += size * 1.12;
      const x = align === 'center' ? w / 2 : bar === 'left' ? w * 0.05 : w * 0.04;
      text(g, words, x, y, { font: fitFont(g, words, w * 0.9, size, FACE, 700, 3), color: colour === 'accent' ? accent : colour, align, track: '3px' });
    }
  }));
}

// A diagnostic screen: a trace and a few readouts in the machine's colour.
export function readout(accent, seed) {
  return once('readout:' + accent + seed, () => canvasTex(512, 320, (g) => {
    const rand = seeded(seed);
    g.fillStyle = '#04070B';
    g.fillRect(0, 0, 512, 320);
    g.strokeStyle = 'rgba(124,203,255,0.12)';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      g.beginPath();
      g.moveTo(x, 60);
      g.lineTo(x, 300);
      g.stroke();
    }
    g.strokeStyle = accent;
    g.lineWidth = 3;
    g.beginPath();
    let v = 180;
    for (let x = 0; x < 512; x += 8) {
      v = Math.max(90, Math.min(290, v + (rand() - 0.5) * 40));
      if (x === 0) g.moveTo(x, v);
      else g.lineTo(x, v);
    }
    g.stroke();
    text(g, 'DIAG  ' + String(Math.floor(rand() * 900 + 100)), 16, 40, { font: `700 30px ${FACE}`, color: accent, track: '3px' });
    text(g, 'NOMINAL', 496, 40, { font: `700 26px ${FACE}`, color: '#6DFFA8', align: 'right', track: '3px' });
  }));
}

// A flat ring piece between radii r0 and r1 at height y, round the hall's middle from bearing a0
// to a1 (each a function of the radius, so an end can be cut straight), facing up or down. Its uv
// is in metres: u along the arc at r0, v out from r0.
export function ringPiece(r0, r1, a0, a1, y, { down = false, segments = 240, rows = 3 } = {}) {
  const positions = [];
  const uvs = [];
  const index = [];
  for (let j = 0; j <= rows; j += 1) {
    const r = r0 + ((r1 - r0) * j) / rows;
    const from = a0(r);
    const to = a1(r);
    for (let i = 0; i <= segments; i += 1) {
      const a = from + ((to - from) * i) / segments;
      positions.push(Math.sin(a) * r, y, CZ + Math.cos(a) * r);
      uvs.push(a * r0, r - r0);
    }
  }
  const row = segments + 1;
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < segments; i += 1) {
      const a = j * row + i;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      if (down) index.push(a, b, c, b, d, c);
      else index.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A band of wall at radius r, from bearing a0 to a1 and height y0 to y1, facing the hall's middle
// (in) or away from it. Its uv is in metres: u along the arc, v up.
export function wallBand(r, a0, a1, y0, y1, { inward = true, segments = 240 } = {}) {
  const positions = [];
  const uvs = [];
  const index = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = a0 + ((a1 - a0) * i) / segments;
    for (const y of [y0, y1]) {
      positions.push(Math.sin(a) * r, y, CZ + Math.cos(a) * r);
      uvs.push(a * r, y);
    }
  }
  for (let i = 0; i < segments; i += 1) {
    const a = i * 2;
    if (inward) index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    else index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A straight bar, w by h by d, its four long edges rounded to `r` in `steps` faces each with the
// light rolling round them, its two ends cut flat (they stand against something): `along` is the
// axis it runs, 'x', 'y' or 'z'. 48 triangles, where a box with every edge so rounded is 300.
export function bar(w, h, d, along = 'x', r = 0.02, steps = 2) {
  const size = [w, h, d];
  const a = 'xyz'.indexOf(along);
  const [u, v] = [(a + 1) % 3, (a + 2) % 3];
  const [hu, hv, ha] = [size[u] / 2, size[v] / 2, size[a] / 2];
  const round = Math.min(r, hu, hv);
  const ring = [];                                  // round the bar: the place on its side, and the way it faces there
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([su, sv], k) => {
    for (let i = 0; i <= steps; i += 1) {
      const turn = (k + i / steps) * (Math.PI / 2);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      ring.push([su * (hu - round) + round * c, sv * (hv - round) + round * s, c, s]);
    }
  });
  const positions = [];
  const normals = [];
  const put = (pu, pv, pa, nu, nv, na) => {
    const [p, n] = [[0, 0, 0], [0, 0, 0]];
    [p[u], p[v], p[a], n[u], n[v], n[a]] = [pu, pv, pa, nu, nv, na];
    positions.push(...p);
    normals.push(...n);
  };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    for (const [[pu, pv, nu, nv], end] of [[p, -ha], [q, -ha], [q, ha], [p, -ha], [q, ha], [p, ha]]) put(pu, pv, end, nu, nv, 0);
    for (const end of [-1, 1]) {
      const [b, c] = end > 0 ? [p, q] : [q, p];
      for (const [pu, pv] of [[0, 0], b, c]) put(pu, pv, end * ha, 0, 0, end);
    }
  });
  return new THREE.BufferGeometry()
    .setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
}

// A colour of a shared material: what is painted with it is laid by merge() into the one mesh of
// `into` (a material that reads its corners' colours), its corners multiplied by the colour. So
// paints that differ only in colour draw as one.
export function dyed(into, color) {
  const paint = new THREE.MeshBasicMaterial({ color });
  paint.userData.into = into;
  return paint;
}

// Turns every plain mesh under "root" into one mesh per material, in root's frame: the many
// boxes of a bay draw as a handful of meshes, and those of a colour of a shared material (dyed)
// go with that material's. A mesh under anything marked userData.keep (a
// door's leaves, a screen, a pane the mirror reads) is left as it is. The groups the merge leaves
// empty go too: the renderer walks every object in the scene each frame, drawn or not.
export function merge(root) {
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  const lists = new Map();
  const gone = [];
  const kept = (object) => {
    for (let o = object; o && o !== root; o = o.parent) if (o.userData.keep) return true;
    return false;
  };
  root.traverse((object) => {
    if (!object.isMesh || object.isInstancedMesh || Array.isArray(object.material) || kept(object)) return;
    const geometry = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld);
    geometry.applyMatrix4(matrix);
    if (matrix.determinant() < 0) {                 // mirrored: each triangle's corners the other way round, so it still faces out
      for (const attribute of Object.values(geometry.attributes)) {
        const [a, n] = [attribute.array, attribute.itemSize];
        for (let t = 0; t < attribute.count; t += 3) {
          for (let c = 0; c < n; c += 1) [a[(t + 1) * n + c], a[(t + 2) * n + c]] = [a[(t + 2) * n + c], a[(t + 1) * n + c]];
        }
      }
    }
    const { into } = object.material.userData;
    if (into) {
      const { count } = geometry.attributes.position;
      const [shade, { r, g, b }] = [geometry.attributes.color, object.material.color];
      const color = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) color.set([r * (shade ? shade.getX(i) : 1), g * (shade ? shade.getY(i) : 1), b * (shade ? shade.getZ(i) : 1)], i * 3);
      geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    }
    const material = into ?? object.material;
    if (!lists.has(material)) lists.set(material, { list: [], order: object.renderOrder, shadow: object.receiveShadow });
    lists.get(material).list.push(geometry);
    gone.push(object);
  });
  const emptied = new Set();
  for (const object of gone) {
    emptied.add(object.parent);
    object.removeFromParent();
    object.geometry.dispose();
  }
  for (let group of emptied) {
    while (group && group !== root && !group.children.length && !group.userData.keep && (group.type === 'Group' || group.type === 'Object3D')) {
      const above = group.parent;
      group.removeFromParent();
      group = above;
    }
  }
  for (const [material, { list, order, shadow }] of lists) {
    const count = list.reduce((sum, g) => sum + g.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const shaded = list.some((g) => g.attributes.color);   // a model's baked shade (models.js), white where a piece has none
    const color = shaded ? new Float32Array(count * 3).fill(1) : null;
    let at = 0;
    for (const g of list) {
      position.set(g.attributes.position.array, at * 3);
      const shade = shaded && g.attributes.color;
      for (let i = 0; shade && i < shade.count; i += 1) color.set([shade.getX(i), shade.getY(i), shade.getZ(i)], (at + i) * 3);
      if (g.attributes.normal) normal.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, at * 2);
      at += g.attributes.position.count;
      g.dispose();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (shaded) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.receiveShadow = shadow;
    root.add(mesh);
  }
  return lists.size;
}
