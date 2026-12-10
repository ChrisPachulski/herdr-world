// Under the grating: the stairs down from the pit, and the space beneath the console room. The
// underside of the platform with the rotor's glass column coming down through it into a cage of
// coral roots round the engine's golden heart; the grating overhead on its joists, the console
// room seen up through it and the lamps that light it from below; cables everywhere; the
// Doctor's workbench, his tool chest and shelves of spare parts; a hammock slung between two
// struts; and a mechanic's creeper left by the roots.
import { THREE, std, basic, canvasTex, glow, sign, text, fitFont } from '../../../../storyboard/rig.js';
import { TAU, FACE, disc, ring, gallifreyan, merge, rod, coral } from '../kit.js';
import { PIT, DECK, STAIR, UNDER, WELL, STRUTS, AREAS, PLAN, CLEAR, DANGLING, HUNG_LAMP, CRATES, CAGE, BUNDLES, toll } from '../plan.js';
import { metal, plain } from '../worn.js';

const CEIL = PIT - 0.05;                            // the underside of the grating
const ROOM = 6.9;                                   // the round wall down here, from the middle
const DISH = 4.3;                                   // the platform's underside reaches this far out
const GAP = 0.32;                                   // half the gap in the wall's pipes, in radians, where the stairs come down
const KEEP = AREAS.find((entry) => entry.id === 'under').anchors;
const HANG = UNDER + PLAN.eye + CLEAR;              // nothing overhead hangs lower: the eye's height and its clearance (plan.js)

const polar = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
const jit = (i, k = 0) => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const swing = (p) => 0.5 - 0.5 * Math.cos(p * Math.PI);

///////////////
// Drawing
///////////////

// Bars of the grating seen from beneath: dark iron, their edges catching the light above.
// `part` picks the colour, the shape seen through (alpha) or the glowing edges.
function drawGrate(part) {
  return (pen, w, h) => {
    pen.fillStyle = part === 'alpha' ? '#181818' : '#000000';
    pen.fillRect(0, 0, w, h);
    const bar = part === 'alpha' ? '#FFFFFF' : part === 'map' ? '#4A3B2C' : '#000000';
    for (let i = 0; i < 6; i += 1) {
      const at = (i * w) / 6;
      pen.fillStyle = bar;
      pen.fillRect(at, 0, 4, h);
      pen.fillRect(0, at + 10, w, 3);
      if (part === 'edge') {
        pen.fillStyle = '#FFFFFF';
        pen.fillRect(at, 0, 1.5, h);
        pen.fillRect(0, at + 10, w, 1.2);
      }
    }
  };
}

// Deck plates underfoot: worn, riveted, oil-stained, and every so often a panel of grating
// glowing from below.
function drawPlates(part) {
  return (pen, w, h) => {
    const n = 4;
    const s = w / n;
    pen.fillStyle = part === 'map' ? '#2A2520' : '#000000';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i += 1) {
      for (let j = 0; j < n; j += 1) {
        const x = i * s;
        const y = j * s;
        const grille = (i === 1 && j === 2) || (i === 3 && j === 0);
        if (part === 'glow') {
          if (!grille) continue;
          pen.fillStyle = '#FFFFFF';
          for (let k = 0; k < 6; k += 1) pen.fillRect(x + 8 + k * ((s - 16) / 6) + 4, y + 8, (s - 16) / 6 - 8, s - 16);
          continue;
        }
        const tone = 52 + Math.round(jit(i, j) * 22);
        pen.fillStyle = grille ? '#151210' : `rgb(${tone + 8},${tone},${tone - 8})`;
        pen.fillRect(x + 3, y + 3, s - 6, s - 6);
        if (grille) {
          pen.fillStyle = '#4A3E30';
          for (let k = 0; k <= 6; k += 1) pen.fillRect(x + 8 + k * ((s - 16) / 6), y + 8, 4, s - 16);
          continue;
        }
        pen.strokeStyle = 'rgba(255,240,210,0.07)';
        pen.lineWidth = 2;
        for (let k = 0; k < 3; k += 1) {
          pen.beginPath();
          pen.arc(x + s * jit(i + k, j), y + s * jit(j + k, i), s * (0.2 + 0.3 * jit(i, k)), 0, 1.2);
          pen.stroke();
        }
        const stain = pen.createRadialGradient(x + s * 0.6, y + s * 0.4, 0, x + s * 0.6, y + s * 0.4, s * 0.35);
        stain.addColorStop(0, `rgba(10,8,6,${0.25 + 0.35 * jit(j, i)})`);
        stain.addColorStop(1, 'rgba(10,8,6,0)');
        pen.fillStyle = stain;
        pen.fillRect(x, y, s, s);
        pen.fillStyle = '#7A6A58';
        for (const [rx, ry] of [[10, 10], [s - 10, 10], [10, s - 10], [s - 10, s - 10]]) disc(pen, x + rx, y + ry, 3);
      }
    }
  };
}

// The wall: dark bronze bulkhead panels, ribbed and riveted, each with a small dim roundel
// near its top like the great ones in the room above.
function drawBulkhead(part) {
  return (pen, w, h) => {
    if (part === 'glow') {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, w, h);
      const lit = pen.createRadialGradient(w / 2, h * 0.16, 0, w / 2, h * 0.16, w * 0.1);
      lit.addColorStop(0, '#FFFFFF');
      lit.addColorStop(0.7, '#B0B0B0');
      lit.addColorStop(1, '#000000');
      pen.fillStyle = lit;
      disc(pen, w / 2, h * 0.16, w * 0.1);
      return;
    }
    pen.fillStyle = '#2E2014';
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#4A3320';
    pen.fillRect(w * 0.05, h * 0.04, w * 0.9, h * 0.92);
    pen.fillStyle = '#3A2818';
    pen.fillRect(w * 0.05, h * 0.34, w * 0.9, h * 0.05);
    pen.fillRect(w * 0.05, h * 0.72, w * 0.9, h * 0.04);
    for (const x of [0.25, 0.75]) {
      const rib = pen.createLinearGradient(w * (x - 0.03), 0, w * (x + 0.03), 0);
      rib.addColorStop(0, '#2A1C10');
      rib.addColorStop(0.5, '#6A4A2C');
      rib.addColorStop(1, '#2A1C10');
      pen.fillStyle = rib;
      pen.fillRect(w * (x - 0.03), h * 0.39, w * 0.06, h * 0.33);
    }
    pen.fillStyle = '#7A5A38';
    for (let i = 0; i < 9; i += 1) {
      disc(pen, w * (0.09 + i * 0.1025), h * 0.07, 2.5);
      disc(pen, w * (0.09 + i * 0.1025), h * 0.93, 2.5);
    }
    pen.strokeStyle = '#1C120A';
    pen.lineWidth = w * 0.025;
    ring(pen, w / 2, h * 0.16, w * 0.12);
    pen.fillStyle = '#D89848';
    disc(pen, w / 2, h * 0.16, w * 0.1);
    const grime = pen.createLinearGradient(0, h * 0.6, 0, h);
    grime.addColorStop(0, 'rgba(12,8,4,0)');
    grime.addColorStop(1, 'rgba(12,8,4,0.55)');
    pen.fillStyle = grime;
    pen.fillRect(0, 0, w, h);
  };
}

// The pegboard over the bench, each tool's outline painted on it. One outline is empty.
function drawPegboard(pen, w, h) {
  pen.fillStyle = '#6E4C2C';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#3A2614';
  for (let x = 10; x < w; x += 18) for (let y = 10; y < h; y += 18) disc(pen, x, y, 2.2);
  pen.strokeStyle = '#E8D8B0';
  pen.lineWidth = 3;
  const outline = (x, y, ww, hh) => pen.strokeRect(x, y, ww, hh);
  outline(w * 0.06, h * 0.12, w * 0.05, h * 0.55);
  outline(w * 0.13, h * 0.12, w * 0.04, h * 0.5);
  outline(w * 0.2, h * 0.1, w * 0.12, h * 0.16);
  outline(w * 0.62, h * 0.1, w * 0.035, h * 0.6);
  outline(w * 0.68, h * 0.1, w * 0.035, h * 0.52);
  outline(w * 0.74, h * 0.1, w * 0.035, h * 0.44);
  outline(w * 0.8, h * 0.1, w * 0.035, h * 0.36);
  // The empty one: a slim body, a ring at its tip.
  pen.strokeStyle = '#F4E6C0';
  pen.lineWidth = 3;
  pen.strokeRect(w * 0.45, h * 0.2, w * 0.03, h * 0.52);
  ring(pen, w * 0.465, h * 0.16, w * 0.022);
  pen.setLineDash([6, 6]);
  pen.strokeRect(w * 0.44, h * 0.12, w * 0.05, h * 0.64);
  pen.setLineDash([]);
  // A page pinned up, in circular Gallifreyan.
  pen.fillStyle = '#E8DEC4';
  pen.fillRect(w * 0.87, h * 0.08, w * 0.11, h * 0.4);
  gallifreyan(pen, w * 0.925, h * 0.22, w * 0.04, '#2A3A5A', 3);
  gallifreyan(pen, w * 0.925, h * 0.38, w * 0.028, '#2A3A5A', 7);
  pen.fillStyle = '#B03020';
  disc(pen, w * 0.925, h * 0.1, 4);
}

// A blueprint of the console, in white on blue, annotated in Gallifreyan.
function drawBlueprint(pen, w, h) {
  pen.fillStyle = '#1E3C70';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(200,220,255,0.18)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += 16) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
  for (let y = 0; y < h; y += 16) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  pen.strokeStyle = '#E8F0FF';
  pen.lineWidth = 2;
  const cx = w * 0.36;
  const cy = h * 0.5;
  for (const r of [h * 0.38, h * 0.14]) {
    pen.beginPath();
    for (let k = 0; k <= 6; k += 1) {
      const a = (k * Math.PI) / 3;
      if (k) pen.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      else pen.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    pen.stroke();
  }
  for (let k = 0; k < 6; k += 1) {
    const a = (k * Math.PI) / 3;
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * h * 0.14, cy + Math.sin(a) * h * 0.14);
    pen.lineTo(cx + Math.cos(a) * h * 0.38, cy + Math.sin(a) * h * 0.38);
    pen.stroke();
  }
  ring(pen, cx, cy, h * 0.06);
  gallifreyan(pen, w * 0.78, h * 0.3, h * 0.17, '#E8F0FF', 5);
  gallifreyan(pen, w * 0.8, h * 0.74, h * 0.11, '#E8F0FF', 2);
}

// One face of the platform's underside, its wide edge (the top of the canvas) against the
// platform: riveted bronze plates, two vents glowing with the lamps inside the platform, a
// stamped roundel, and the rotor's green light along its narrow edge round the collar.
function drawDish(part) {
  return (pen, w, h) => {
    const glow = part === 'glow';
    pen.fillStyle = glow ? '#000000' : '#4E3822';
    pen.fillRect(0, 0, w, h);
    if (!glow) {
      pen.fillStyle = '#3A2816';
      for (const x of [0.33, 0.66]) pen.fillRect(w * x - 2, 0, 4, h);
      pen.fillRect(0, h * 0.5 - 2, w, 4);
      pen.fillStyle = '#8A6A44';
      for (let i = 0; i < 16; i += 1) {
        disc(pen, w * (0.03 + i * 0.0625), h * 0.06, 2);
        disc(pen, w * (0.03 + i * 0.0625), h * 0.46, 2);
      }
      pen.strokeStyle = '#2A1C0E';
      pen.lineWidth = 3;
      ring(pen, w * 0.5, h * 0.26, h * 0.13);
      gallifreyan(pen, w * 0.5, h * 0.26, h * 0.1, '#7A5A34', 6);
    }
    for (const x of [0.1, 0.72]) {
      pen.fillStyle = glow ? '#000000' : '#1A120A';
      pen.fillRect(w * x, h * 0.14, w * 0.18, h * 0.24);
      pen.fillStyle = glow ? '#E08A38' : '#C88A48';
      for (let k = 0; k < 5; k += 1) pen.fillRect(w * x + 4, h * 0.16 + k * h * 0.045, w * 0.18 - 8, h * 0.022);
    }
    const line = pen.createLinearGradient(0, h * 0.94, 0, h);
    line.addColorStop(0, glow ? 'rgba(40,255,190,0)' : 'rgba(60,90,70,0)');
    line.addColorStop(1, glow ? 'rgba(40,255,190,0.35)' : 'rgba(60,90,70,0.5)');
    pen.fillStyle = line;
    pen.fillRect(0, h * 0.94, w, h * 0.06);
  };
}

// Hammock canvas: faded stripes along its length.
function drawStripes(pen, w, h) {
  const colors = ['#D8C8A0', '#8A3A2A', '#D8C8A0', '#2C3E5A'];
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = colors[i % 4];
    pen.fillRect(0, (i * h) / 8, w, h / 8);
  }
  pen.fillStyle = 'rgba(40,30,20,0.18)';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, 0, 1, h);
}

// The side of a packing crate, stencilled.
function drawCrate(pen, w, h) {
  pen.fillStyle = '#7A5A34';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5A3E22';
  for (let y = 0; y < h; y += h / 5) pen.fillRect(0, y, w, 3);
  pen.fillStyle = '#4A321A';
  pen.fillRect(0, 0, w, 10);
  pen.fillRect(0, h - 10, w, 10);
  pen.fillRect(0, 0, 10, h);
  pen.fillRect(w - 10, 0, 10, h);
  text(pen, 'TYPE 40', w / 2, h * 0.44, { font: `700 ${Math.round(h * 0.16)}px ${FACE}`, color: 'rgba(30,20,12,0.8)', align: 'center', track: '2px' });
  text(pen, 'SPARES', w / 2, h * 0.68, { font: `700 ${Math.round(h * 0.2)}px ${FACE}`, color: 'rgba(30,20,12,0.8)', align: 'center', track: '3px' });
}

// The fuse board: dials, a row of fuses and lettering in two scripts.
function drawBoard(pen, w, h) {
  pen.fillStyle = '#3A3A34';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#1A1A16';
  pen.lineWidth = 4;
  pen.strokeRect(4, 4, w - 8, h - 8);
  for (let i = 0; i < 3; i += 1) {
    const x = w * (0.2 + i * 0.3);
    pen.fillStyle = '#E8E0C8';
    disc(pen, x, h * 0.22, w * 0.1);
    pen.strokeStyle = '#2A2420';
    pen.lineWidth = 2;
    ring(pen, x, h * 0.22, w * 0.1);
    pen.beginPath();
    pen.moveTo(x, h * 0.22);
    pen.lineTo(x + Math.cos(-0.6 - i) * w * 0.08, h * 0.22 + Math.sin(-0.6 - i) * w * 0.08);
    pen.strokeStyle = '#B02818';
    pen.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    pen.fillStyle = i % 3 ? '#C8B080' : '#8A2A1A';
    pen.fillRect(w * (0.1 + i * 0.1), h * 0.45, w * 0.06, h * 0.14);
  }
  gallifreyan(pen, w * 0.25, h * 0.8, w * 0.1, '#C8B890', 4);
  text(pen, 'ZERO POINT', w * 0.68, h * 0.78, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#C8B890', align: 'center' });
  text(pen, 'FIELD', w * 0.68, h * 0.86, { font: `700 ${Math.round(h * 0.06)}px ${FACE}`, color: '#C8B890', align: 'center' });
}

// A soft round halo, brightest in the middle.
function drawHalo(pen, w, h) {
  const light = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  light.addColorStop(0, 'rgba(255,255,255,1)');
  light.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  light.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
}

// A shaft of light falling through the grating: bright at the top, fading toward the floor.
function drawShaft(pen, w, h) {
  const fall = pen.createLinearGradient(0, 0, 0, h);
  fall.addColorStop(0, 'rgba(255,255,255,0.9)');
  fall.addColorStop(0.5, 'rgba(255,255,255,0.3)');
  fall.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = fall;
  pen.fillRect(0, 0, w, h);
  const side = pen.createLinearGradient(0, 0, w, 0);
  side.addColorStop(0, 'rgba(0,0,0,1)');
  side.addColorStop(0.3, 'rgba(0,0,0,0)');
  side.addColorStop(0.7, 'rgba(0,0,0,0)');
  side.addColorStop(1, 'rgba(0,0,0,1)');
  pen.globalCompositeOperation = 'destination-out';
  pen.fillStyle = side;
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
}

///////////////
// Shapes
///////////////

const local = new THREE.Matrix4();
const whole = new THREE.Matrix4();
const turnQ = new THREE.Quaternion();
const turnE = new THREE.Euler();
const atV = new THREE.Vector3();
const sizeV = new THREE.Vector3();

// A place by the wall, `a` round from the doors and `r` out, on the floor down here: its own +z
// faces the roots, so what stands there faces whoever comes to it from the middle.
function spot(a, r, y = UNDER) {
  return new THREE.Matrix4().compose(new THREE.Vector3(...polar(a, r, y)), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a + Math.PI, 0)), new THREE.Vector3(1, 1, 1));
}

// Every still part, joined by material when done. `at(frame)` sets the place the next parts are
// measured from; parts put with no frame are in the room's own coordinates.
function stack(parent) {
  const piles = new Map();
  let frame = new THREE.Matrix4();
  const keep = (material, piece) => {
    if (!piles.has(material)) piles.set(material, []);
    piles.get(material).push(piece);
  };
  return {
    at(next) {
      frame = next ?? new THREE.Matrix4();
    },
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      local.compose(atV.set(...at), turnQ.setFromEuler(turnE.set(turn[0], turn[1], turn[2], turn[3] ?? 'XYZ')), sizeV.set(...size));
      whole.multiplyMatrices(frame, local);
      keep(material, (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(whole));
    },
    // A round bar from a to b, in the current frame.
    bar(material, a, b, r, sides = 6) {
      const from = new THREE.Vector3(...a);
      const to = new THREE.Vector3(...b);
      const geometry = new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides, 1, true);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
      geometry.translate(...from.lerp(to, 0.5).toArray());
      keep(material, geometry.toNonIndexed().applyMatrix4(frame));
      geometry.dispose();
    },
    // A cable along a smooth curve through `points`, in the current frame.
    cable(material, points, r, segs = 12, sides = 4) {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const geometry = new THREE.TubeGeometry(curve, segs, r, sides, false);
      keep(material, geometry.toNonIndexed().applyMatrix4(frame));
      geometry.dispose();
    },
    // Coral grown along `points` (see kit.coral), in the room's own coordinates.
    grow(material, points, r0, r1, segs, sides, seed) {
      const scratch = new THREE.Group();
      const mesh = coral(scratch, points, r0, r1, material, segs, sides, seed);
      keep(material, mesh.geometry.toNonIndexed());
      mesh.geometry.dispose();
    },
    done() {
      for (const [material, pieces] of piles) merge(parent, pieces, material);
    },
  };
}

// A cable hung between two points, sagging `sag` below the line between them.
function sagging(a, b, sag, count = 7) {
  const points = [];
  for (let i = 0; i <= count; i += 1) {
    const u = i / count;
    points.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  return points;
}

// A sheet hung from both ends and sagging between them: `long` along x, `wide` along z, its
// lowest point `sag` below its ends, its sides curling up. Facing up, with texture coordinates.
// `from` and `to` (-1 to 1 along it) and `cover` (of its width) give a piece of the same sheet,
// `lift` above it: a blanket lying in it.
function slung(long, wide, sag, along = 16, across = 6, from = -1, to = 1, cover = 1, lift = 0) {
  const position = [];
  const uv = [];
  const index = [];
  for (let i = 0; i <= along; i += 1) {
    const u = i / along;
    const s = from + (to - from) * u;
    for (let j = 0; j <= across; j += 1) {
      const v = j / across;
      const c = (2 * v - 1) * cover;
      const pinch = 0.35 + 0.65 * Math.sqrt(1 - s * s);
      position.push(s * long / 2, -sag * (1 - s * s) + 0.12 * c * c * pinch + lift, c * wide / 2 * pinch);
      uv.push(u, v);
    }
  }
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const a = i * (across + 1) + j;
      const b = a + across + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

// A texture made from a drawing, repeating `across` by `along` times.
function tiled(w, h, draw, across, along) {
  const texture = canvasTex(w, h, draw);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(across, along);
  return texture;
}

// A lit surface drawn on a canvas.
function painted(w, h, draw, o = {}) {
  const material = std('#FFFFFF', { rough: o.rough ?? 0.8, metal: o.metal ?? 0, side: o.side });
  material.map = canvasTex(w, h, draw);
  return material;
}

///////////////
// The stairs
///////////////

// The stairs down under the grating: a well in the floor of the pit, back left, with steps
// falling from the wall toward the platform into the lit level below, a brass rail round it, and
// iron legs under the stringers where they come down into the space below.
// The treads' grating: worn grey steel punched in a square grid, the light under the console
// room glowing up through the holes; its relief from the same picture, so the lands stand proud.
function treadGrate() {
  const tile = (land, hole) => {
    const texture = canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = land;
      pen.fillRect(0, 0, w, h);
      if (land !== '#000000') {
        for (let k = 0; k < 40; k += 1) {
          pen.fillStyle = jit(k, 3) > 0.5 ? 'rgba(30,22,14,0.28)' : 'rgba(200,190,170,0.16)';
          pen.fillRect(jit(k, 1) * w, jit(k, 2) * h, 6 + 20 * jit(k, 4), 4 + 14 * jit(k, 5));
        }
      }
      pen.fillStyle = hole;
      for (let i = 0; i < 8; i += 1) for (let j = 0; j < 8; j += 1) pen.fillRect(i * 16 + 4, j * 16 + 4, 9, 9);
    });
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(8, 2);
    return texture;
  };
  const material = std('#FFFFFF', { rough: 0.5, metal: 0.45, emissive: '#FFA04A', ei: 0.45 });
  material.map = tile('#8C8478', '#160E08');
  material.emissiveMap = tile('#000000', '#FFFFFF');
  material.bumpMap = material.map;
  material.bumpScale = 3;
  return material;
}

// The treads as the target has them: open steel grating, a square mesh right across each tread
// that the dark under the stair shows through, its bars lit warm along their edges; a steel nosing
// along its front set with a row of small amber lit slots, each barred across; and no risers.
// At the lowest graphics level the tread is a plain steel plate and the slots one plain amber strip.
const MESH = 0.043;                                 // a square of the grating, bar to bar, in metres
const SLOTS = 28;                                   // the lit slots along a nosing
function openTread(across, deep) {
  if (plain) return { grate: std('#4A4038', { rough: 0.55, metal: 0.4, side: THREE.DoubleSide }), slots: basic('#C07A2A') };
  const cells = 4;                                  // squares to a tile
  const draw = (alpha) => (pen, w, h) => {
    const c = w / cells;
    const bar = c * 0.3;
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < cells; k += 1) {
      for (const [x, y, bw, bh] of [[k * c - bar / 2, 0, bar, h], [0, k * c - bar / 2, w, bar]]) {
        if (alpha) {
          pen.fillStyle = '#FFFFFF';
          pen.fillRect(x, y, bw, bh);
          if (x < 0) pen.fillRect(x + w, y, bw, bh);
          if (y < 0) pen.fillRect(x, y + h, bw, bh);
          continue;
        }
        const g = bw < bh ? pen.createLinearGradient(x, 0, x + bw, 0) : pen.createLinearGradient(0, y, 0, y + bh);
        g.addColorStop(0, '#F0D0A0');               // the edge that catches the light
        g.addColorStop(0.35, '#A89070');
        g.addColorStop(1, '#4A3A2A');
        pen.fillStyle = g;
        pen.fillRect(x, y, bw, bh);
        if (x < 0) pen.fillRect(x + w, y, bw, bh);
        if (y < 0) pen.fillRect(x, y + h, bw, bh);
      }
    }
    if (!alpha) {
      for (let k = 0; k < 30; k += 1) {             // rust and grime in patches over the bars
        pen.fillStyle = jit(k, 7) > 0.5 ? 'rgba(90,44,16,0.35)' : 'rgba(20,14,8,0.35)';
        pen.fillRect(jit(k, 8) * w, jit(k, 9) * h, 4 + 16 * jit(k, 10), 4 + 16 * jit(k, 11));
      }
    }
  };
  const tile = (alpha) => {
    const texture = canvasTex(128, 128, draw(alpha));
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(across / (MESH * cells), deep / (MESH * cells));
    texture.anisotropy = 8;
    if (alpha) texture.colorSpace = THREE.NoColorSpace;
    return texture;
  };
  const grate = std('#FFFFFF', { rough: 0.42, metal: 0.55, side: THREE.DoubleSide, emissive: '#7A5226', ei: 0.75 });
  grate.map = tile(false);
  grate.emissiveMap = grate.map;
  grate.alphaMap = tile(true);
  grate.alphaTest = 0.35;
  // The nosing's face: dark steel, and on it the slots, each a small lit amber window barred across.
  const strip = canvasTex(1024, 32, (pen, w, h) => {
    pen.fillStyle = '#1E140C';
    pen.fillRect(0, 0, w, h);
    const pitch = w / SLOTS;
    for (let k = 0; k < SLOTS; k += 1) {
      const x = k * pitch + pitch * 0.17;
      const sw = pitch * 0.66;
      const g = pen.createLinearGradient(0, 3, 0, h - 3);
      g.addColorStop(0, '#F09A3C');
      g.addColorStop(0.5, '#FFE4B4');
      g.addColorStop(1, '#E08C34');
      pen.fillStyle = g;
      pen.fillRect(x, 3, sw, h - 6);
      pen.fillStyle = 'rgba(110,52,12,0.75)';
      for (const y of [0.26, 0.4, 0.54, 0.68, 0.82]) pen.fillRect(x, h * y, sw, 1.4);
      pen.strokeStyle = 'rgba(10,6,2,0.9)';
      pen.lineWidth = 2;
      pen.strokeRect(x, 3, sw, h - 6);
    }
  });
  const slots = basic('#FFE0BC');                  // a little toward amber, so the lit slots never read white
  slots.map = strip;
  return { grate, slots };
}

function stairs(scene, mats, step) {
  const well = new THREE.Group();
  well.name = 'tardis-under-stairs';
  well.rotation.y = STAIR;
  scene.add(well);
  const z0 = WELL.foot;
  const z1 = WELL.head;
  const deep = 0.3;                                 // how far the well's walls reach below the pit floor
  const count = Math.round((PIT - UNDER) / WELL.rise);
  const rise = (PIT - UNDER) / count;
  const run = (z1 - z0) / count;
  const slope = (z) => UNDER + ((z - z0) / (z1 - z0)) * (PIT - UNDER);  // the stair's line, through the middle of every tread
  const pile = stack(well);
  // The stringers: grey steel gone dark with grime, rubbed bright where hands and boots catch them.
  const stringer = metal(std('#5A5248', { rough: 0.6, metal: 0.5 }), { grime: 0.95, chips: 0.06, bare: '#9A8E78', relief: 0.4, dirt: '#1E160E' });
  // The head of the well: a plate from the top step out under the grating's lip, which the feet walk on.
  pile.put(step, new THREE.BoxGeometry(2 * WELL.step, 0.05, run * 0.5 + 0.13), [0, PIT - 0.035, z1 + 0.065 - run * 0.25]);
  // The treads: open grating on a steel nosing with its lit slots, and open behind (openTread()).
  const across = 2 * WELL.step;
  const tread = run + 0.03;
  const open = openTread(across, tread);
  const nosing = metal(std('#8A7058', { rough: 0.45, metal: 0.55, emissive: '#4A2E14', ei: 1 }), { grime: 0.8, chips: 0.05, bare: '#9A8E78', relief: 0.3, dirt: '#1E160E' });
  const grating = new THREE.PlaneGeometry(across, tread).rotateX(-Math.PI / 2);
  const lip = new THREE.BoxGeometry(across, 0.07, 0.035);
  const lit = new THREE.PlaneGeometry(across - 0.04, 0.052).rotateY(Math.PI);
  for (let i = 0; i < count - 1; i += 1) {
    const y = PIT - rise * (i + 1);
    const z = z1 - (i + 1) * run;
    const front = z - tread / 2;
    pile.put(open.grate, grating, [0, y - 0.006, z]);
    pile.put(nosing, lip, [0, y - 0.035, front + 0.0175]);
    pile.put(open.slots, lit, [0, y - 0.035, front - 0.0015]);
  }
  const fall = -Math.atan2(PIT - UNDER, z1 - z0);
  const length = Math.hypot(PIT - UNDER, z1 - z0);
  // The back plate under the treads, along the stair's line a hand below them: dim rusty steel,
  // streaked, that each open riser shows behind it (the target), never the black under the level.
  const soffit = plain ? std('#3E2A1C', { rough: 0.8, metal: 0.3, side: THREE.DoubleSide }) : (() => {
    const m = std('#ACACAC', { rough: 0.8, metal: 0.3, side: THREE.DoubleSide, emissive: '#2A1E14', ei: 1 });
    m.map = canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#4A3A2C';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 60; k += 1) {            // rust run down the plate in streaks
        pen.fillStyle = jit(k, 12) > 0.5 ? 'rgba(120,58,22,0.35)' : 'rgba(24,14,8,0.4)';
        pen.fillRect(jit(k, 13) * w, jit(k, 14) * h * 0.5, 2 + 6 * jit(k, 15), h * (0.2 + 0.6 * jit(k, 16)));
      }
      for (let k = 0; k < 40; k += 1) {
        pen.fillStyle = jit(k, 17) > 0.5 ? 'rgba(150,96,52,0.25)' : 'rgba(30,18,10,0.3)';
        disc(pen, jit(k, 18) * w, jit(k, 19) * h, 4 + 18 * jit(k, 20));
      }
    });
    m.map.wrapS = THREE.RepeatWrapping;
    m.map.wrapT = THREE.RepeatWrapping;
    m.map.repeat.set(2, 3);
    return m;
  })();
  pile.put(soffit, new THREE.PlaneGeometry(2 * WELL.step, length).rotateX(-Math.PI / 2), [0, (PIT + UNDER) / 2 - 0.2, (z0 + z1) / 2], [fall, 0, 0]);
  // The stringers either side, the handrails over them on their balusters from the newel posts up,
  // and iron legs under them. Below the newels the stair's foot is open to either side (plan.js WELL).
  const newel = WELL.newel;
  const held = Math.hypot(PIT - slope(newel), z1 - newel);
  for (const sx of [-WELL.stringer, WELL.stringer]) {
    pile.put(stringer, new THREE.BoxGeometry(0.05, 0.3, length), [sx, (PIT + UNDER) / 2 - 0.15, (z0 + z1) / 2], [fall, 0, 0]);
    pile.put(mats.brass, new THREE.CylinderGeometry(0.025, 0.025, held, 6).rotateX(Math.PI / 2), [sx, slope((newel + z1) / 2) + 0.95, (newel + z1) / 2], [fall, 0, 0]);
    pile.bar(mats.brass, [sx, slope(newel), newel], [sx, slope(newel) + 1.0, newel], 0.03);
    pile.put(mats.brass, new THREE.SphereGeometry(0.045, 8, 6), [sx, slope(newel) + 1.02, newel]);
    for (const z of [z0 + (z1 - z0) * 0.34, z0 + (z1 - z0) * 0.72]) {
      const top = UNDER + ((z - z0) / (z1 - z0)) * (PIT - UNDER) - 0.32;
      pile.put(mats.iron, new THREE.BoxGeometry(0.07, top - UNDER, 0.07), [sx, (top + UNDER) / 2, z]);
      pile.put(mats.iron, new THREE.BoxGeometry(0.16, 0.03, 0.16), [sx, UNDER + 0.015, z]);
    }
    for (let k = 1; k <= 4; k += 1) {
      const z = newel + k * ((z1 - 0.15 - newel) / 4);
      pile.bar(mats.brass, [sx, slope(z), z], [sx, slope(z) + 0.95, z], 0.018);
    }
  }
  // The well's mouth, lit warm from the level below, its outer faces dark.
  const mid = (z0 + z1) / 2;
  for (const sx of [-1, 1]) {
    sign(well, z1 - z0, deep, drawWell, { x: sx * WELL.wall, y: PIT - deep / 2, z: mid, ry: -sx * Math.PI / 2, ppm: 40 });
    pile.put(mats.bronze, new THREE.PlaneGeometry(z1 - z0, deep), [sx * (WELL.wall + 0.01), PIT - deep / 2, mid], [0, sx * Math.PI / 2, 0]);
  }
  sign(well, 2 * WELL.wall, deep, drawWell, { y: PIT - deep / 2, z: z1, ry: Math.PI, ppm: 40 });
  pile.put(mats.bronze, new THREE.BoxGeometry(2 * WELL.wall + 0.06, deep, 0.12), [0, PIT - deep / 2, z0 - 0.06]);
  const studs = WELL.wall - 0.13;                   // the bolts along the foot's lintel, either side of the middle
  for (let k = 0; k < 7; k += 1) pile.put(mats.brass, new THREE.SphereGeometry(0.018, 5, 3), [-studs + (k * studs) / 3, PIT - deep / 2, z0 + 0.005]);
  pile.done();
  // The rail along the well's two sides, from where it comes out from under the platform's drum
  // to its head; its inner end is open, where the stairs go on down under the platform, and a
  // little in from the cut's edges, clear of the feet that walk along them.
  const top = PIT + 0.95;
  const r0 = Math.max(z0, DECK + 0.4);
  for (const sx of [-WELL.rail, WELL.rail]) {
    for (const z of [r0, (r0 + z1) / 2, z1]) rod(well, [sx, PIT, z], [sx, top, z], 0.025, mats.brass);
    rod(well, [sx, top, r0], [sx, top, z1], 0.03, mats.brass);
    rod(well, [sx, PIT + 0.5, r0], [sx, PIT + 0.5, z1], 0.018, mats.brass);
  }
}

// A wall of the stairwell: dark where it meets the floor above, glowing amber toward the level below.
function drawWell(pen, w, h) {
  const light = pen.createLinearGradient(0, 0, 0, h);
  light.addColorStop(0, '#2A160A');
  light.addColorStop(0.5, '#6A3A16');
  light.addColorStop(1, '#F0A050');
  pen.fillStyle = light;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(20,10,4,0.5)';
  pen.lineWidth = 2;
  for (let x = 0; x < w; x += w / 6) {
    pen.beginPath();
    pen.moveTo(x, 0);
    pen.lineTo(x, h);
    pen.stroke();
  }
}

///////////////
// Overhead
///////////////

// The grating overhead, seen from beneath: bars against the room above, which shows through
// them, on radial joists and two ring beams; under each lamp that lights the pit from below, its
// housing; and the underside of the platform, a six-sided dish with the rotor's column coming
// down out of it.
function overhead(room, mats, pile, look) {
  const outline = new THREE.Shape();
  outline.absarc(0, 0, ROOM + 0.05, 0, TAU, false);
  const inner = new THREE.Path();
  inner.absarc(0, 0, 3.6, 0, TAU, true);
  outline.holes.push(inner);
  const hole = new THREE.Path();
  const along = [Math.sin(STAIR), Math.cos(STAIR)];
  const across = [Math.cos(STAIR), -Math.sin(STAIR)];
  [[WELL.foot, -WELL.half], [WELL.foot, WELL.half], [WELL.head, WELL.half], [WELL.head, -WELL.half]].forEach(([r, w], i) => {
    const x = r * along[0] + w * across[0];
    const z = r * along[1] + w * across[1];
    if (i) hole.lineTo(x, z);
    else hole.moveTo(x, z);
  });
  outline.holes.push(hole);
  const grate = std('#FFFFFF', { rough: 0.55, metal: 0.3, emissive: '#FFA050', ei: 0.6 });
  grate.map = tiled(96, 96, drawGrate('map'), 2.5, 2.5);
  grate.alphaMap = tiled(96, 96, drawGrate('alpha'), 2.5, 2.5);
  grate.emissiveMap = tiled(96, 96, drawGrate('edge'), 2.5, 2.5);
  grate.transparent = true;
  grate.depthWrite = false;
  const ceiling = new THREE.Mesh(new THREE.ShapeGeometry(outline, 48).rotateX(Math.PI / 2), grate);
  ceiling.position.y = CEIL;
  ceiling.renderOrder = -1;
  room.add(ceiling);
  // Radial joists, clear of the stairs' shaft, and two ring beams, open where the stairs come down.
  const web = new THREE.BoxGeometry(0.03, 0.22, ROOM - DISH);
  const flange = new THREE.BoxGeometry(0.14, 0.025, ROOM - DISH);
  for (let k = 0; k < 24; k += 1) {
    const a = (k / 24) * TAU;
    if (Math.abs(a - STAIR) < Math.asin((WELL.wall + 0.07) / DISH)) continue;
    const at = (y) => polar(a, (ROOM + DISH) / 2, y);
    pile.put(mats.iron, k % 2 ? flange : web, at(k % 2 ? CEIL - 0.03 : CEIL - 0.11), [0, a, 0]);
    if (k % 2 === 0) pile.put(mats.iron, flange, at(CEIL - 0.22), [0, a, 0]);
  }
  for (const r of [5.3, 6.5]) {
    const open = Math.asin((WELL.half + 0.1) / r);
    const start = STAIR + open;
    pile.put(mats.frame, new THREE.CylinderGeometry(r, r, 0.22, 64, 1, true, start, TAU - 2 * open), [0, CEIL - 0.11, 0]);
    const arc = TAU - 2 * open;
    pile.put(mats.iron, new THREE.RingGeometry(r - 0.07, r + 0.07, 64, 1, 0, arc).rotateX(Math.PI / 2), [0, CEIL - 0.22, 0], [0, STAIR - (Math.PI / 2 - arc - open), 0]);
  }
  // The lamps that shine up through the pit floor, in the same places the room above shows them.
  const can = new THREE.CylinderGeometry(0.16, 0.12, 0.16, 10);
  const spill = new THREE.CircleGeometry(0.5, 12).rotateX(Math.PI / 2);
  for (let i = 0; i < 18; i += 1) {
    const a = ((i + 0.5) / 18) * TAU;
    if (Math.abs(a - STAIR) < 0.22) continue;
    pile.put(mats.iron, can, polar(a, 5.9, CEIL - 0.1));
    pile.put(look.halo, spill, polar(a, 5.9, CEIL - 0.03));
  }
  // The platform's underside: a six-sided dish, its corners at 30 degrees and every 60 from there
  // as the console's are, ribbed, piped, with a lit seam, riveted hatches and glowing vents. The
  // face the stair comes down under is left open to the platform's dark underside, so a head
  // going down the stair passes under the platform's edge with room to spare.
  const turn = Math.PI / 6;
  const foot = 1.75;                                // the dish's bottom, from the middle
  const drop = 0.6;                                 // how far the dish hangs below the platform
  const reach = (y) => foot + ((DISH - foot) * (y - (PIT - drop))) / drop;
  const open = turn + Math.PI / 6 + (Math.PI / 3) * Math.round((STAIR - turn - Math.PI / 6) / (Math.PI / 3));  // the middle of the face over the stair
  const shut = (b) => Math.abs(Math.atan2(Math.sin(b - open), Math.cos(b - open))) > 0.1;
  const dish = new THREE.CylinderGeometry(DISH, foot, drop, 5, 1, true, open + Math.PI / 6, (TAU * 5) / 6);
  const plates = dish.attributes.uv;
  for (let i = 0; i < plates.count; i += 1) plates.setX(i, (plates.getX(i) * 5) / 6);  // its picture is six faces round: keep each face's one
  pile.put(look.dish, dish, [0, PIT - drop / 2, 0]);
  pile.put(mats.bronze, new THREE.CircleGeometry(foot, 6).rotateX(Math.PI / 2), [0, PIT - drop, 0]);
  const edge = Math.atan2(drop, DISH - foot);
  const face = Math.atan2(drop, (DISH - foot) * Math.cos(turn));
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6;
    pile.put(mats.copper, new THREE.BoxGeometry(0.12, 0.08, Math.hypot(DISH - foot, drop) + 0.05), polar(a, (DISH + foot) / 2, PIT - drop / 2 - 0.05), [-edge, a, 0, 'YXZ']);
    const b = a + turn;
    if (!shut(b)) continue;
    const r = 3.0;
    const y = PIT - drop + (drop * (r / Math.cos(turn) - foot)) / (DISH - foot);
    pile.put(mats.iron, new THREE.BoxGeometry(0.95, 0.03, 0.62), polar(b, r, y - 0.035), [-face, b, 0, 'YXZ']);
    for (const sx of [-0.4, 0.4]) pile.put(mats.brass, new THREE.SphereGeometry(0.03, 5, 3), polar(b + sx / r, r, y - 0.06));
  }
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6;
    if (shut(a + turn)) pile.bar(look.seam, polar(a, reach(PIT - 0.3) + 0.004, PIT - 0.3), polar(a + TAU / 6, reach(PIT - 0.3) + 0.004, PIT - 0.3), 0.012, 3);
  }
  for (let k = 0; k < 6; k += 1) {
    const a = turn + (k * TAU) / 6 + 0.14;
    pile.bar(mats.copper, polar(a, foot + 0.12, PIT - drop), polar(a, DISH - 0.25, PIT - 0.08), 0.035, 6);
    pile.bar(mats.brass, polar(a + 0.06, foot + 0.15, PIT - drop), polar(a + 0.04, DISH - 0.3, PIT - 0.1), 0.02, 5);
  }
  pile.put(look.rotor, new THREE.TorusGeometry(0.82, 0.018, 4, 28).rotateX(Math.PI / 2), [0, PIT - drop - 0.012, 0]);
}

// Roots of coral under the grating, carrying on from the foot of each strut in the room above:
// one along the underside toward the platform, one out toward the wall.
function strutRoots(pile, mats) {
  for (let i = 0; i < 6; i += 1) {
    const { a, r: R } = STRUTS[i];
    const material = i % 2 ? mats.coral : mats.coralDark;
    const inward = [[R, PIT + 0.02, 0], [R - 0.05, CEIL - 0.14, 0.01], [R - 0.5, CEIL - 0.3, 0.03], [R - 1.05, CEIL - 0.3, 0.06], [R - 1.7, PIT - 0.16, 0.07]];
    pile.grow(material, inward.map(([r, y, s]) => polar(a + s, r, y)), 0.3, 0.07, 14, 6, i * 1.3);
    const side = i % 2 ? 0.05 : -0.05;
    const outward = [[R, PIT + 0.02, 0], [R + 0.08, CEIL - 0.14, side * 0.2], [R + 0.7, CEIL - 0.34, side], [R + 1.4, CEIL - 0.4, side * 2], [R + 2.0, CEIL - 0.28, side * 2.6], [R + 2.4, CEIL - 0.05, side * 3]];
    if (Math.abs(a + side * 2 - STAIR) > 0.3) pile.grow(material, outward.map(([r, y, s]) => polar(a + s, r, y)), 0.3, 0.06, 20, 6, i * 2.1);
  }
}

///////////////
// The roots
///////////////

// The rotor's roots: its glass column coming down from the platform into a cage of coral that
// grips the floor, and at the bottom of it the engine's golden heart, turning in brass rings.
function roots(room, mats, pile, look) {
  const top = PIT - 0.6;
  const base = UNDER + 1.1;
  pile.put(mats.brass, new THREE.CylinderGeometry(0.62, 0.7, 0.18, 16), [0, top - 0.09, 0]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.62, 0.55, 0.14, 16), [0, base + 0.07, 0]);
  for (const y of [top - 0.45, top - 0.95, base + 0.35]) pile.put(mats.copper, new THREE.TorusGeometry(0.47, 0.03, 5, 20).rotateX(Math.PI / 2), [0, y, 0]);
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * TAU;
    pile.bar(k % 2 ? mats.copper : mats.brass, polar(a, 0.47, base + 0.14), polar(a, 0.47, top - 0.18), 0.018, 5);
  }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, top - base - 0.32, 24, 1, true), look.glass);
  glass.position.y = (top + base) / 2 - 0.02;
  room.add(glass);
  // The crystals inside the column, rising and falling with the rotor above.
  const crystals = new THREE.Group();
  room.add(crystals);
  const bits = [];
  for (const [x, z, r, h] of [[0, 0, 0.07, 0.4], [0.15, 0, 0.045, 0.3], [-0.15, 0.03, 0.045, 0.33], [0.02, 0.15, 0.04, 0.28], [-0.04, -0.15, 0.04, 0.25]]) {
    bits.push(new THREE.CylinderGeometry(r, r * 1.15, h, 6).translate(x, top - 0.22 - h / 2, z).toNonIndexed());
    bits.push(new THREE.CylinderGeometry(r * 1.15, 0, r * 2.6, 6).translate(x, top - 0.22 - h - r * 1.3, z).toNonIndexed());
  }
  merge(crystals, bits, look.crystal);
  // The heart: a ball of golden light inside a cradle of brass, three rings turning round it.
  const heart = new THREE.Group();
  heart.position.y = (UNDER + 0.16 + base) / 2;
  room.add(heart);
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.17, 2), look.heart);
  heart.add(core);
  const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 1), look.aura);
  heart.add(shell);
  const halo = glow(heart, '#FFC860', 2.4, 0, 0, 0, 0.9);
  const spark = glow(heart, '#FFFFFF', 0.9, 0, 0, 0, 1);
  const gyro = [0.35, 0.4, 0.45].map((r, i) => {
    const hoop = new THREE.Group();
    heart.add(hoop);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 4, 28), i === 1 ? mats.copper : mats.brass);
    band.rotation.x = i === 0 ? Math.PI / 2 : 0;
    band.rotation.y = i === 2 ? Math.PI / 2 : 0;
    hoop.add(band);
    return hoop;
  });
  pile.put(mats.bronze, new THREE.CylinderGeometry(0.9, 1.15, 0.16, 18), [0, UNDER + 0.08, 0]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.92, 0.035, 5, 24).rotateX(Math.PI / 2), [0, UNDER + 0.16, 0]);
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * TAU + 0.4;
    pile.bar(mats.brass, polar(a, 0.85, UNDER + 0.16), polar(a, 0.6, base + 0.04), 0.03, 6);
  }
  // The cage of coral: roots from the dish, swelling out round the heart and gripping the floor,
  // then running off across it.
  for (let k = 0; k < CAGE.roots; k += 1) {
    const a = (k / CAGE.roots) * TAU + CAGE.from;
    const twist = k % 2 ? CAGE.twist : -CAGE.twist;
    pile.grow(k % 3 ? mats.coralDark : mats.coral, CAGE.path.map(([r, h, s]) => polar(a + twist * s, r, UNDER + h)), 0.2, 0.11, 24, 8, k * 1.9);
  }
  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * TAU + 0.5 + jit(k) * 0.3;
    const reach = 2.8 + jit(k, 2) * 1.6;
    const wander = (jit(k, 3) - 0.5) * 0.5;
    const path = [[1.55, UNDER + 0.08, 0], [2.1, UNDER + 0.05, wander * 0.4], [reach - 0.6, UNDER + 0.05, wander], [reach, UNDER - 0.1, wander * 1.3]];
    if (Math.abs(a + wander - STAIR) < 0.25) continue;
    pile.grow(k % 3 ? mats.coralDark : mats.coral, path.map(([r, y, s]) => polar(a + s, r, y)), 0.17, 0.05, 16, 6, k * 2.7);
  }
  return { crystals, heart, core, shell, halo, spark, gyro };
}

///////////////
// Cables
///////////////

// Cables: hung in loops from the platform's underside to the joists, dropped from the collar to
// the floor and run across it to the wall, and a few left dangling, one of them live. The
// dangling ones are kept apart so they can sway.
function cables(room, pile, look) {
  const kinds = [look.rubber, look.red, look.ochre, look.slate];
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU + jit(i) * 0.3;
    const out = jit(i, 1) > 0.5 ? 6.5 : 5.4;
    const b = a + (jit(i, 2) - 0.5) * 0.5;
    if (Math.abs(b - STAIR) < 0.3 || Math.abs(a - STAIR) < 0.25) continue;
    // Each loop sags as far as it would, short of where it would hang over HANG.
    const headroom = (p, q, thick) => Math.min(p[1], q[1]) - HANG - thick;
    const from = polar(a, DISH - 0.25, PIT - 0.08);
    const to = polar(b, out, CEIL - 0.2);
    const thick = 0.025 + jit(i, 4) * 0.02;
    pile.cable(kinds[i % 4], sagging(from, to, Math.min(0.35 + jit(i, 3) * 0.3, headroom(from, to, thick))), thick);
    if (i % 3 === 0) {
      const [p, q] = [polar(a + 0.04, DISH - 0.3, PIT - 0.1), polar(b + 0.05, out, CEIL - 0.2)];
      pile.cable(kinds[(i + 1) % 4], sagging(p, q, Math.min(0.45 + jit(i, 5) * 0.3, headroom(p, q, 0.018))), 0.018);
    }
  }
  // From the collar down and away across the floor to the wall, in three bundles.
  for (const [n, a0] of BUNDLES) {
    for (let j = 0; j < n; j += 1) {
      const a = a0 + j * 0.09;
      const lift = 0.03 + j * 0.035;
      const end = a + (j - n / 2) * 0.02 + 0.08;
      const path = [polar(a, 1.3, PIT - 0.58), polar(a + 0.04, 1.55, PIT - 1.0), polar(a + 0.08, 1.7, UNDER + 1.0), polar(a + 0.1, 2.05, UNDER + lift + 0.04), polar(a + 0.14, 4.2, UNDER + lift), polar(end, 5.9, UNDER + lift), polar(end, ROOM - 0.15, UNDER + lift), polar(end, ROOM - 0.12, UNDER + 0.9)];
      pile.cable(kinds[(j + n) % 4], path, 0.032 - j * 0.003, 28, 4);
    }
  }
  // The dangling ones: each hangs from a joist and swings about where it is hung.
  const hung = [];
  for (const [a, r, drop] of DANGLING) {
    const at = polar(a, r, CEIL - 0.22);
    const pivot = new THREE.Group();
    pivot.position.set(...at);
    room.add(pivot);
    const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0.04, -drop * 0.4, 0.02], [-0.03, -drop * 0.8, 0.01], [0.02, -drop, -0.04]].map((p) => new THREE.Vector3(...p)));
    pivot.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.022, 4, false), hung.length % 2 ? look.red : look.rubber));
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 6), look.copperBright.clone());
    tip.material.emissive = new THREE.Color('#000000');
    tip.position.set(0.02, -drop - 0.03, -0.04);
    pivot.add(tip);
    const lamp = glow(pivot, '#FFFFFF', 0.22, 0.02, -drop - 0.06, -0.04, 0);
    const sparks = glow(pivot, '#BFE8FF', 0.5, 0.02, -drop - 0.05, -0.04, 0);
    const crackle = glow(pivot, '#FFFFFF', 0.18, 0.02, -drop - 0.05, -0.04, 0);
    hung.push({ pivot, phase: a * 3.1, tip, lamp, sparks, crackle, drop, facing: a + Math.PI });
  }
  // A brass tag on each, with the name of the session it is wired to: one canvas, a row each.
  const names = canvasTex(512, 64 * hung.length, (pen, w, h) => {
    pen.fillStyle = '#B8903E';
    pen.fillRect(0, 0, w, h);
  });
  const brass = std('#FFFFFF', { rough: 0.45, metal: 0.4, emissive: '#FFFFFF', ei: 0.3, side: THREE.DoubleSide });
  brass.map = names;
  brass.emissiveMap = names;
  hung.forEach((cable, i) => {
    const plate = new THREE.PlaneGeometry(0.4, 0.05);
    const uv = plate.attributes.uv;
    for (let k = 0; k < uv.count; k += 1) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / hung.length);
    const tag = new THREE.Mesh(plate, brass);
    tag.position.set(0.02, -cable.drop + 0.12, -0.04);
    tag.rotation.y = cable.facing;
    tag.visible = false;
    cable.pivot.add(tag);
    cable.tag = tag;
  });
  const live = hung[2];
  return { hung, sparks: live.sparks, crackle: live.crackle, names, listed: '' };
}

// Paint each cable's tag with the name of its session.
function label(wires, sessions) {
  const pen = wires.names.image?.getContext?.('2d');
  if (!pen) return;
  const { width: w } = wires.names.image;
  wires.hung.forEach((cable, i) => {
    const y = i * 64;
    const face = pen.createLinearGradient(0, y, 0, y + 64);
    face.addColorStop(0, '#E8C878');
    face.addColorStop(0.5, '#B8903E');
    face.addColorStop(1, '#8A6828');
    pen.fillStyle = face;
    pen.fillRect(0, y, w, 64);
    pen.strokeStyle = '#5A3E14';
    pen.lineWidth = 4;
    pen.strokeRect(6, y + 6, w - 12, 52);
    const name = sessions[i]?.name ?? '';
    if (name) text(pen, name.toUpperCase(), w / 2, y + 44, { font: fitFont(pen, name.toUpperCase(), w * 0.86, 30, FACE, 600, 2), color: '#2A1A08', align: 'center', track: '2px' });
    cable.tag.visible = !!name;
  });
  wires.names.needsUpdate = true;
}

// Light each dangling cable by the session it is wired to: working pulses teal and crackles,
// blocked goes red on the cloister bell's stroke, done is gold, idle is dim. With no session
// berthed, one cable sparks now and then, as it always has.
const LIGHT = { working: new THREE.Color('#3FE8D8'), blocked: new THREE.Color('#FF2A18'), done: new THREE.Color('#FFC848'), idle: new THREE.Color('#6A5A48') };
function wire(t, wires, drive, stir) {
  const sessions = (drive.sessions ?? []).slice(0, wires.hung.length);
  const listed = sessions.map((entry) => entry.name).join('|');
  if (listed !== wires.listed) {
    wires.listed = listed;
    label(wires, sessions);
  }
  wires.hung.forEach((cable, i) => {
    const session = sessions[i];
    const random = !sessions.length && i === 2;
    const crack = Math.max(0, Math.sin(t * 13.7 + i * 2.9) * Math.sin(t * 2.3 + 1.1 + i) * Math.sin(t * 0.71 + i * 0.5) - 0.55 + 0.4 * stir) * 2.4;
    let glowing = 0;
    let sparking = random ? crack : 0;
    let color = LIGHT.idle;
    if (session?.status === 'working') {
      color = LIGHT.working;
      glowing = 0.6 + 0.4 * Math.sin(t * 3.1 + i);
      sparking = Math.max(0.15, crack + 0.25);
    } else if (session?.status === 'blocked') {
      color = LIGHT.blocked;
      glowing = 0.15 + 0.85 * toll(t);
    } else if (session?.status === 'done') {
      color = LIGHT.done;
      glowing = 0.7;
    } else if (session) {
      glowing = 0.25;
    }
    cable.tip.material.emissive.copy(color).multiplyScalar(glowing);
    cable.lamp.material.color.copy(color);
    cable.lamp.material.opacity = glowing * 0.9;
    cable.sparks.material.opacity = Math.min(1, sparking);
    cable.crackle.material.opacity = Math.min(1, sparking * 1.5);
    cable.sparks.scale.setScalar(0.5 + 0.4 * Math.sin(t * 31 + i));
  });
}

///////////////
// Round the walls
///////////////

// The wall, its pipes and brackets, the floor plates, and the shafts of light from above.
function shell(room, mats, pile, look) {
  const wallTex = tiled(256, 256, drawBulkhead('map'), 24, 1);
  const glowTex = tiled(256, 256, drawBulkhead('glow'), 24, 1);
  const wall = std('#FFFFFF', { rough: 0.7, metal: 0.3, side: THREE.BackSide, emissive: '#FFA040', ei: 0.45 });
  wall.map = wallTex;
  wall.emissiveMap = glowTex;
  metal(wall, { scale: 2, grime: 0.75, chips: 0.02, relief: 0.3, bare: '#7A6A52' });   // aged plate, grimed
  const sheet = new THREE.Mesh(new THREE.CylinderGeometry(ROOM, ROOM, CEIL - UNDER, 72, 1, true), wall);
  sheet.position.y = (CEIL + UNDER) / 2;
  room.add(sheet);
  const deck = std('#FFFFFF', { rough: 0.75, metal: 0.25, emissive: '#FF8A35', ei: 0.45 });
  deck.map = tiled(512, 512, drawPlates('map'), 6, 6);
  deck.emissiveMap = tiled(512, 512, drawPlates('glow'), 6, 6);
  metal(deck, { scale: 2, grime: 0.8, chips: 0.04, relief: 0.4, bare: '#8A8070' });   // scuffed deck plate
  const floor = new THREE.Mesh(new THREE.CircleGeometry(ROOM, 72).rotateX(-Math.PI / 2), deck);
  floor.position.y = UNDER;
  room.add(floor);
  // Pipes round the wall, open where the stairs come down; brackets; a valve wheel here and there.
  const arc = TAU - 2 * GAP;
  const pipe = (r, thick, y, material) => {
    const geometry = new THREE.TorusGeometry(r, thick, 5, 48, arc).rotateX(Math.PI / 2);
    const gapAt = Math.PI / 2 - (arc + GAP);
    pile.put(material, geometry, [0, y, 0], [0, STAIR - gapAt, 0]);
  };
  pipe(ROOM - 0.16, 0.08, UNDER + 0.45, mats.copper);
  pipe(ROOM - 0.14, 0.05, UNDER + 0.66, mats.iron);
  pipe(ROOM - 0.2, 0.1, CEIL - 0.42, mats.bronze);
  for (let k = 0; k < 30; k += 1) {
    const a = (k / 30) * TAU;
    if (Math.abs(a - STAIR) < GAP + 0.05) continue;
    pile.put(mats.iron, new THREE.BoxGeometry(0.06, 0.4, 0.3), polar(a, ROOM - 0.15, UNDER + 0.56), [0, a, 0]);
    pile.put(mats.iron, new THREE.BoxGeometry(0.06, 0.06, 0.34), polar(a, ROOM - 0.17, CEIL - 0.42), [0, a, 0]);
  }
  const wheel = new THREE.TorusGeometry(0.13, 0.018, 4, 14);
  const spoke = new THREE.BoxGeometry(0.24, 0.015, 0.015);
  for (const a of [0.95, 3.4, 5.1]) {
    const at = polar(a, ROOM - 0.36, UNDER + 0.45);
    pile.put(look.red, wheel, at, [0, a, 0]);
    pile.put(look.red, spoke, at, [0, a, 0.6]);
    pile.put(look.red, spoke, at, [0, a, -0.9]);
    pile.put(mats.iron, new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6).rotateX(Math.PI / 2), polar(a, ROOM - 0.25, UNDER + 0.45), [0, a, 0]);
  }
  // Shafts of light falling through the grating from the room above.
  const beam = basic('#FFC27A', { opacity: 0.11, additive: true, side: THREE.DoubleSide, fog: false });
  beam.map = canvasTex(32, 128, drawShaft);
  const shafts = [];
  for (let k = 0; k < 11; k += 1) {
    const a = (k / 11) * TAU + jit(k, 7) * 0.4;
    if (Math.abs(a - STAIR) < 0.4) continue;
    const r = 3.4 + jit(k, 8) * 2.4;
    const w = 0.5 + jit(k, 9) * 0.5;
    const h = 2.0 + jit(k, 10) * 0.7;
    const plane = new THREE.PlaneGeometry(w, h);
    for (const t of [0, Math.PI / 2]) shafts.push(plane.clone().rotateY(t + a).translate(...polar(a, r, CEIL - h / 2)).toNonIndexed());
  }
  merge(room, shafts, beam);
}

///////////////
// The Doctor's corner
///////////////

// The workbench: a scarred top on iron legs, a pegboard of tools, a shelf of jars, a vice, an
// anglepoise lamp, the console's blueprint, a gutted panel, the timey-wimey detector, 3-D glasses,
// a mug of tea gone cold and a banana. Returns the lamp and the detector, which can be worked.
function workbench(room, mats, pile, look) {
  const a = KEEP.workbench.facing - Math.PI;
  const frame = spot(a, 5.75);
  pile.at(frame);
  const wood = look.wood;
  pile.put(wood, new THREE.BoxGeometry(2.4, 0.07, 0.8), [0, 0.885, 0]);
  for (const sx of [-1.1, 1.1]) for (const sz of [-0.33, 0.33]) pile.put(mats.iron, new THREE.BoxGeometry(0.06, 0.85, 0.06), [sx, 0.425, sz]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.25, 0.03, 0.7), [0, 0.22, 0]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.25, 0.06, 0.04), [0, 0.82, 0.38]);
  pile.put(look.ochre, new THREE.BoxGeometry(0.5, 0.26, 0.4), [-0.6, 0.37, -0.05], [0, 0.1, 0]);
  pile.put(look.slate, new THREE.BoxGeometry(0.42, 0.2, 0.36), [0.55, 0.34, 0.05], [0, -0.15, 0]);
  pile.put(mats.copper, new THREE.TorusGeometry(0.16, 0.04, 6, 14).rotateX(Math.PI / 2), [0.05, 0.27, 0.1]);
  // The pegboard, the tools hung on it, and the shelf above.
  pile.put(look.peg, new THREE.PlaneGeometry(2.4, 1.3), [0, 1.62, -0.4]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.5, 0.05, 0.05), [0, 0.96, -0.4]);
  pile.put(mats.iron, new THREE.BoxGeometry(2.5, 0.05, 0.05), [0, 2.29, -0.4]);
  pile.put(wood, new THREE.BoxGeometry(2.4, 0.04, 0.3), [0, 2.32, -0.27]);
  const peg = (x, y) => [-1.2 + x * 2.4, 2.27 - y * 1.3, -0.37];
  pile.put(mats.steel, new THREE.BoxGeometry(0.06, 0.62, 0.02), peg(0.085, 0.42));
  pile.put(mats.steel, new THREE.TorusGeometry(0.06, 0.018, 4, 10), peg(0.085, 0.12));
  pile.put(wood, new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), peg(0.15, 0.4));
  pile.put(mats.iron, new THREE.BoxGeometry(0.22, 0.07, 0.07), peg(0.15, 0.12));
  pile.put(look.red, new THREE.BoxGeometry(0.26, 0.16, 0.05), peg(0.26, 0.2));
  for (const [i, length] of [0.78, 0.68, 0.57, 0.47].entries()) {
    const at = peg(0.64 + i * 0.06, 0.1 + length * 0.36);
    pile.put(i % 2 ? look.ochre : look.red, new THREE.CylinderGeometry(0.022, 0.022, length * 0.45, 6), [at[0], at[1] + length * 0.12, at[2]]);
    pile.put(mats.steel, new THREE.CylinderGeometry(0.008, 0.008, length * 0.4, 4), [at[0], at[1] - length * 0.25, at[2]]);
  }
  for (const [i, x] of [-1.05, -0.85, -0.7, 0.75, 0.9, 1.05].entries()) {
    const h = 0.12 + jit(i, 11) * 0.1;
    pile.put(i % 3 ? look.amberGlass : look.greenGlass, new THREE.CylinderGeometry(0.05, 0.05, h, 8), [x, 2.34 + h / 2, -0.27]);
  }
  pile.put(look.ochre, new THREE.BoxGeometry(0.4, 0.22, 0.24), [-0.1, 2.45, -0.28]);
  pile.put(look.slate, new THREE.BoxGeometry(0.3, 0.16, 0.22), [0.3, 2.42, -0.28]);
  // The vice, the blueprint, the gutted panel, the soldering iron, the glasses, the mug, the banana.
  pile.put(mats.steel, new THREE.BoxGeometry(0.2, 0.12, 0.18), [0.98, 0.98, 0.25]);
  pile.put(mats.steel, new THREE.BoxGeometry(0.2, 0.1, 0.05), [0.98, 1.06, 0.38]);
  pile.put(mats.steel, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5).rotateZ(Math.PI / 2), [0.98, 1.0, 0.43]);
  pile.put(look.print, new THREE.PlaneGeometry(0.8, 0.52).rotateX(-Math.PI / 2), [-0.2, 0.922, 0.05], [0, 0.12, 0]);
  pile.put(mats.bronze, new THREE.BoxGeometry(0.62, 0.04, 0.38), [0.32, 0.96, -0.14], [0.5, -0.2, 0]);
  pile.put(look.panelFace, new THREE.PlaneGeometry(0.56, 0.32).rotateX(-Math.PI / 2), [0.32, 0.983, -0.135], [0.5, -0.2, 0]);
  for (let k = 0; k < 4; k += 1) pile.cable(kinds(look)[k], [[0.12 + k * 0.1, 0.95, -0.02], [0.1 + k * 0.12, 0.93, 0.12], [0.02 + k * 0.15, 0.925, 0.26]], 0.008, 6, 4);
  pile.put(mats.iron, new THREE.CylinderGeometry(0.05, 0.06, 0.03, 8), [-0.95, 0.935, 0.28]);
  pile.bar(mats.steel, [-0.95, 0.95, 0.28], [-0.82, 1.08, 0.2], 0.008, 4);
  pile.put(look.rubber, new THREE.CylinderGeometry(0.018, 0.018, 0.14, 6), [-0.78, 1.12, 0.17], [0, 0, -0.85]);
  const lenses = [[-0.42, 0.25, look.red3d], [-0.32, 0.25, look.cyan3d]];
  pile.put(look.rubber, new THREE.BoxGeometry(0.24, 0.012, 0.012), [-0.37, 0.93, 0.21]);
  for (const [x, z, material] of lenses) pile.put(material, new THREE.BoxGeometry(0.075, 0.004, 0.045), [x, 0.927, z]);
  pile.put(look.rubber, new THREE.BoxGeometry(0.008, 0.008, 0.16), [-0.49, 0.928, 0.29], [0, -0.2, 0]);
  pile.put(look.rubber, new THREE.BoxGeometry(0.008, 0.008, 0.16), [-0.25, 0.928, 0.29], [0, 0.2, 0]);
  pile.put(look.cream, new THREE.CylinderGeometry(0.045, 0.04, 0.1, 10), [0.68, 0.97, 0.2]);
  pile.put(look.cream, new THREE.TorusGeometry(0.03, 0.008, 4, 8), [0.73, 0.97, 0.2], [0, Math.PI / 2, 0]);
  pile.put(look.tea, new THREE.CircleGeometry(0.038, 10).rotateX(-Math.PI / 2), [0.68, 1.01, 0.2]);
  const banana = new THREE.CatmullRomCurve3([[-0.72, 0.965, 0.08], [-0.64, 0.948, 0.0], [-0.54, 0.948, -0.03], [-0.44, 0.962, -0.02]].map((p) => new THREE.Vector3(...p)));
  pile.put(look.banana, new THREE.TubeGeometry(banana, 8, 0.022, 5, false), [0, 0, 0]);
  // A stool for whoever works here.
  pile.put(look.wood, new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), [0.25, 0.66, 0.85]);
  for (let k = 0; k < 3; k += 1) {
    const b = (k / 3) * TAU;
    pile.bar(mats.iron, [0.25 + 0.12 * Math.sin(b), 0.64, 0.85 + 0.12 * Math.cos(b)], [0.25 + 0.22 * Math.sin(b), 0, 0.85 + 0.22 * Math.cos(b)], 0.016, 5);
  }
  pile.at(null);
  // The anglepoise lamp, which can be switched off and on: its arm nods as it goes.
  const lamp = new THREE.Group();
  lamp.name = 'tardis-under-lamp';
  lamp.applyMatrix4(frame);
  room.add(lamp);
  const foot = new THREE.Group();
  foot.position.set(-0.95, 0.92, -0.2);
  lamp.add(foot);
  const parts = stack(foot);
  parts.put(mats.iron, new THREE.CylinderGeometry(0.09, 0.1, 0.03, 12), [0, 0.015, 0]);
  parts.bar(look.slate, [0, 0.02, 0], [0.12, 0.5, 0.15], 0.014, 5);
  parts.done();
  const head = new THREE.Group();
  head.position.set(0.12, 0.5, 0.15);
  foot.add(head);
  const arm = stack(head);
  arm.bar(look.slate, [0, 0, 0], [0.38, 0.06, 0.28], 0.012, 5);
  arm.put(look.slate, new THREE.CylinderGeometry(0.035, 0.11, 0.16, 12, 1, true), [0.42, -0.03, 0.3], [0, 0, 0.45], [1, 1, 1]);
  arm.done();
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12).rotateX(Math.PI / 2), look.bulb.clone());
  bulb.position.set(0.455, -0.1, 0.3);
  bulb.rotation.z = 0.45;
  head.add(bulb);
  const shine = glow(head, '#FFE2B0', 0.8, 0.45, -0.14, 0.3, 0.8);
  const light = new THREE.PointLight('#FFE0B0', 2.4, 7, 1);
  light.position.set(0.45, -0.35, 0.3);
  head.add(light);
  // The timey-wimey detector: a box with a dial, an egg timer on top and an aerial with a bulb.
  const detector = new THREE.Group();
  detector.name = 'tardis-under-detector';
  detector.applyMatrix4(frame);
  room.add(detector);
  const body = new THREE.Group();
  body.position.set(0.45, 0.92, 0.18);
  body.rotation.y = -0.25;
  detector.add(body);
  const kit = stack(body);
  kit.put(look.wood, new THREE.BoxGeometry(0.3, 0.2, 0.2), [0, 0.1, 0]);
  kit.put(mats.brass, new THREE.BoxGeometry(0.32, 0.02, 0.22), [0, 0.21, 0]);
  kit.put(look.cream, new THREE.CircleGeometry(0.06, 14), [-0.06, 0.1, 0.101]);
  kit.put(mats.brass, new THREE.TorusGeometry(0.062, 0.008, 4, 14), [-0.06, 0.1, 0.102]);
  kit.put(look.red, new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), [0.07, 0.13, 0.11]);
  kit.put(look.slate, new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8).rotateX(Math.PI / 2), [0.07, 0.07, 0.11]);
  kit.bar(mats.steel, [0.1, 0.22, -0.05], [0.13, 0.62, -0.08], 0.006, 4);
  kit.done();
  const needle = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.05, 0.004), look.red);
  needle.geometry.translate(0, 0.022, 0);
  needle.position.set(-0.06, 0.1, 0.106);
  body.add(needle);
  const timer = new THREE.Group();
  timer.position.set(-0.04, 0.32, 0);
  body.add(timer);
  const glassBits = stack(timer);
  glassBits.put(look.glassClear, new THREE.CylinderGeometry(0.035, 0.002, 0.08, 8), [0, 0.04, 0]);
  glassBits.put(look.glassClear, new THREE.CylinderGeometry(0.002, 0.035, 0.08, 8), [0, -0.04, 0]);
  glassBits.put(look.sand, new THREE.CylinderGeometry(0.0, 0.03, 0.035, 8), [0, -0.062, 0]);
  glassBits.put(mats.brass, new THREE.CylinderGeometry(0.045, 0.045, 0.012, 8), [0, 0.086, 0]);
  glassBits.put(mats.brass, new THREE.CylinderGeometry(0.045, 0.045, 0.012, 8), [0, -0.086, 0]);
  glassBits.done();
  const tipBulb = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), look.dimBulb.clone());
  tipBulb.position.set(0.13, 0.64, -0.08);
  body.add(tipBulb);
  const ding = glow(body, '#FFE8A0', 0.5, 0.13, 0.64, -0.08, 0);
  return { lamp: { head, light, bulb, shine, full: light.intensity }, detector: { body, needle, timer, tipBulb, ding } };
}

const kinds = (look) => [look.rubber, look.red, look.ochre, look.slate];

// The tool chest: red, on castors, five drawers (one of them slides out), a toolbox on top, a
// spare mallet leant against it, and spanners on a board on the wall in order of size.
function toolChest(room, mats, pile, look) {
  const a = KEEP.tools.facing - Math.PI;
  const frame = spot(a, 6.0);
  pile.at(frame);
  pile.put(look.chest, new THREE.BoxGeometry(0.8, 1.0, 0.5), [0, 0.6, 0]);
  for (const sx of [-0.34, 0.34]) for (const sz of [-0.2, 0.2]) pile.put(look.rubber, new THREE.CylinderGeometry(0.05, 0.05, 0.04, 8).rotateZ(Math.PI / 2), [sx, 0.05, sz]);
  for (let k = 0; k < 5; k += 1) {
    if (k === 1) continue;
    const y = 1.02 - k * 0.19;
    pile.put(look.chest, new THREE.BoxGeometry(0.74, 0.16, 0.02), [0, y, 0.26]);
    pile.put(mats.steel, new THREE.BoxGeometry(0.4, 0.02, 0.03), [0, y + 0.04, 0.28]);
  }
  pile.put(look.slate, new THREE.BoxGeometry(0.62, 0.18, 0.3), [0.02, 1.19, 0], [0, 0.1, 0]);
  pile.put(look.red, new THREE.BoxGeometry(0.64, 0.02, 0.3), [0.02, 1.32, -0.12], [-0.9, 0.1, 0]);
  pile.put(mats.steel, new THREE.BoxGeometry(0.03, 0.2, 0.06), [-0.1, 1.33, 0.02], [0, 0, 0.3]);
  pile.put(look.ochre, new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), [0.15, 1.36, 0.04], [0.2, 0, -0.2]);
  pile.put(look.wood, new THREE.CylinderGeometry(0.03, 0.03, 0.85, 6), [0.55, 0.42, 0.12], [0, 0, -0.25]);
  pile.put(mats.iron, new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10).rotateZ(Math.PI / 2), [0.65, 0.84, 0.12], [0, 0, -0.25]);
  pile.put(look.wood, new THREE.BoxGeometry(1.4, 0.9, 0.04), [-0.25, 1.75, -0.55]);
  for (let k = 0; k < 9; k += 1) {
    const h = 0.18 + k * 0.035;
    const x = -0.85 + k * 0.14;
    pile.put(mats.steel, new THREE.BoxGeometry(0.04, h, 0.015), [x, 1.95 - h / 2, -0.52]);
    pile.put(mats.steel, new THREE.TorusGeometry(0.03 + k * 0.004, 0.01, 4, 8), [x, 1.97, -0.52]);
  }
  pile.at(null);
  const drawer = new THREE.Group();
  drawer.name = 'tardis-under-drawer';
  drawer.applyMatrix4(frame);
  room.add(drawer);
  const slide = new THREE.Group();
  drawer.add(slide);
  const box = stack(slide);
  box.put(look.chest, new THREE.BoxGeometry(0.74, 0.16, 0.02), [0, 0.83, 0.26]);
  box.put(mats.steel, new THREE.BoxGeometry(0.4, 0.02, 0.03), [0, 0.87, 0.28]);
  box.put(mats.iron, new THREE.BoxGeometry(0.72, 0.02, 0.46), [0, 0.76, 0.03]);
  for (let k = 0; k < 6; k += 1) box.put(k % 2 ? mats.steel : look.ochre, new THREE.BoxGeometry(0.05, 0.02, 0.3), [-0.28 + k * 0.11, 0.78, 0.04], [0, 0.1 * (k - 3), 0]);
  box.done();
  return { slide };
}

// Shelves of spare parts by the wall: crystals for the rotor, roundels, valves, coils and boxes.
function spares(room, mats, pile, look) {
  pile.at(spot(3.35, 6.1));
  for (const sx of [-0.9, 0.9]) for (const sz of [-0.2, 0.2]) pile.put(mats.iron, new THREE.BoxGeometry(0.04, 2.3, 0.04), [sx, 1.15, sz]);
  for (const y of [0.15, 0.7, 1.25, 1.8, 2.28]) pile.put(mats.steel, new THREE.BoxGeometry(1.84, 0.03, 0.44), [0, y, 0]);
  for (let k = 0; k < 5; k += 1) pile.put(look.crystal, new THREE.CylinderGeometry(0.045, 0.05, 0.42, 6).rotateZ(Math.PI / 2), [-0.6 + k * 0.03, 1.31 + k * 0.045, -0.1 + k * 0.06]);
  for (let k = 0; k < 4; k += 1) pile.put(look.lens, new THREE.CircleGeometry(0.17, 18), [0.15 + k * 0.05, 0.92, -0.16 + k * 0.04], [-0.25, 0, 0]);
  for (let k = 0; k < 3; k += 1) pile.put(look.red, new THREE.TorusGeometry(0.09, 0.02, 4, 12), [-0.55 + k * 0.25, 0.27, 0.05], [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 3; k += 1) pile.put(mats.copper, new THREE.TorusGeometry(0.12, 0.035, 5, 12).rotateX(Math.PI / 2), [0.5, 0.2 + k * 0.07, 0]);
  for (const [x, y, w] of [[0.55, 1.36, 0.4], [-0.15, 1.88, 0.5], [0.55, 1.9, 0.36], [-0.55, 0.82, 0.38]]) pile.put(look.ochre, new THREE.BoxGeometry(w, w * 0.6, 0.34), [x, y + w * 0.06, 0]);
  for (let k = 0; k < 6; k += 1) pile.put(k % 2 ? look.amberGlass : look.greenGlass, new THREE.CylinderGeometry(0.05, 0.05, 0.16, 8), [-0.75 + k * 0.12, 2.38, 0.05]);
  pile.at(null);
  // Crates, a spare length of rotor glass in a cradle and a coil of heavy cable, by the far wall.
  for (const [a, r, y, s, turn] of CRATES) pile.put(look.crate, new THREE.BoxGeometry(s, s, s), polar(a, r, UNDER + y + s / 2), [0, a + turn, 0]);
  pile.at(spot(1.55, 5.75));
  for (const sx of [-0.8, 0.8]) pile.put(mats.iron, new THREE.BoxGeometry(0.1, 0.3, 0.5), [sx, 0.15, 0]);
  pile.put(look.tube, new THREE.CylinderGeometry(0.32, 0.32, 2.2, 18, 1, true).rotateZ(Math.PI / 2), [0, 0.62, 0]);
  for (const sx of [-1.1, -0.4, 0.4, 1.1]) pile.put(mats.brass, new THREE.TorusGeometry(0.325, 0.025, 4, 18).rotateY(Math.PI / 2), [sx, 0.62, 0]);
  pile.at(null);
  for (let k = 0; k < 4; k += 1) pile.put(look.rubber, new THREE.TorusGeometry(0.42 - k * 0.02, 0.05, 5, 16).rotateX(Math.PI / 2), polar(0.9, 6.2, UNDER + 0.05 + k * 0.1));
  // The fuse board on the wall by the hanging lamp, with a big knife switch under it.
  pile.at(spot(5.55, ROOM - 0.12));
  pile.put(look.board, new THREE.PlaneGeometry(1.0, 1.0), [0, 1.65, 0]);
  pile.put(mats.iron, new THREE.BoxGeometry(1.08, 1.08, 0.06), [0, 1.65, -0.035]);
  pile.put(look.slate, new THREE.BoxGeometry(0.3, 0.4, 0.08), [0, 0.95, 0.02]);
  pile.put(mats.copper, new THREE.BoxGeometry(0.04, 0.3, 0.04), [-0.06, 1.02, 0.12], [0.5, 0, 0]);
  pile.put(mats.copper, new THREE.BoxGeometry(0.04, 0.3, 0.04), [0.06, 1.02, 0.12], [0.5, 0, 0]);
  pile.put(look.rubber, new THREE.BoxGeometry(0.2, 0.04, 0.04), [0, 1.14, 0.2]);
  pile.at(null);
}

// The hammock, slung between two iron struts by the wall: striped canvas, a pillow, a blanket
// half off it and a book left open face down, with a crate beside it for a table. It swings
// when pushed, and sways while the TARDIS flies.
function hammock(room, mats, pile, look) {
  const a = KEEP.hammock.facing - Math.PI;
  const frame = spot(a, 5.5);
  const hook = 1.55;
  pile.at(frame);
  for (const sx of [-1.75, 1.75]) {
    pile.put(mats.iron, new THREE.BoxGeometry(0.12, CEIL - UNDER, 0.12), [sx, (CEIL - UNDER) / 2, 0]);
    pile.put(mats.iron, new THREE.BoxGeometry(0.26, 0.04, 0.26), [sx, 0.02, 0]);
    pile.put(mats.brass, new THREE.TorusGeometry(0.05, 0.012, 4, 8), [sx * 0.96, hook, 0], [0, Math.PI / 2, 0]);
  }
  pile.put(look.crate, new THREE.BoxGeometry(0.5, 0.5, 0.5), [-2.35, 0.25, 0.25], [0, 0.3, 0]);
  pile.put(look.cream, new THREE.CylinderGeometry(0.045, 0.04, 0.1, 10), [-2.25, 0.55, 0.3]);
  for (let k = 0; k < 3; k += 1) pile.put(k % 2 ? look.red : look.slate, new THREE.BoxGeometry(0.22, 0.04, 0.16), [-2.42, 0.52 + k * 0.04, 0.15], [0, 0.2 * k, 0]);
  pile.at(null);
  const hung = new THREE.Group();
  hung.name = 'tardis-under-hammock';
  hung.applyMatrix4(frame);
  room.add(hung);
  const push = new THREE.Group();
  push.position.y = hook;
  hung.add(push);
  const sway = new THREE.Group();
  push.add(sway);
  const bed = new THREE.Mesh(slung(2.1, 0.95, 0.42), look.canvas);
  bed.position.y = 0.95 - hook;
  sway.add(bed);
  const rig = stack(sway);
  for (const sx of [-1, 1]) {
    rig.put(look.wood, new THREE.CylinderGeometry(0.025, 0.025, 0.95, 6).rotateX(Math.PI / 2), [sx * 1.05, 1.07 - hook, 0]);
    for (const sz of [-0.42, -0.14, 0.14, 0.42]) rig.bar(look.rope, [sx * 1.68, 0, 0], [sx * 1.05, 1.08 - hook, sz], 0.008, 4);
  }
  rig.put(look.cream, new THREE.SphereGeometry(0.2, 10, 6), [-0.78, 0.82 - hook, 0], [0, 0, 0.2], [1.3, 0.45, 0.9]);
  rig.put(look.blanket, slung(2.1, 0.95, 0.42, 10, 6, -0.05, 0.85, 1.08, 0.035), [0, 0.95 - hook, 0]);
  rig.put(look.red, new THREE.BoxGeometry(0.16, 0.012, 0.22), [-0.2, 0.62 - hook, 0.05], [0, 0.4, 0.5]);
  rig.put(look.red, new THREE.BoxGeometry(0.16, 0.012, 0.22), [-0.08, 0.62 - hook, 0.08], [0, 0.4, -0.5]);
  rig.done();
  return { push, sway };
}

// The mechanic's creeper the Doctor lies on to work under things, left by the roots with a
// cushion on it and a bag of tools beside it. It rolls when nudged.
function creeper(room, mats, look) {
  const a = 5.15;
  const holder = new THREE.Group();
  holder.name = 'tardis-under-creeper';
  holder.applyMatrix4(spot(a, 2.75));
  room.add(holder);
  const roll = new THREE.Group();
  holder.add(roll);
  const bits = stack(roll);
  bits.put(look.chest, new THREE.BoxGeometry(0.5, 0.04, 1.05), [0, 0.11, 0]);
  bits.put(look.red, new THREE.BoxGeometry(0.42, 0.05, 0.3), [0, 0.155, -0.33]);
  for (const sx of [-0.2, 0.2]) for (const sz of [-0.42, 0, 0.42]) bits.put(look.rubber, new THREE.SphereGeometry(0.04, 6, 4), [sx, 0.045, sz]);
  bits.done();
  const bag = stack(holder);
  bag.put(look.leather, new THREE.CylinderGeometry(0.16, 0.16, 0.5, 10).rotateZ(Math.PI / 2), [0.55, 0.15, 0.25], [0, 0.3, 0]);
  bag.bar(look.leather, [0.4, 0.3, 0.2], [0.7, 0.3, 0.3], 0.02, 4);
  bag.put(mats.steel, new THREE.BoxGeometry(0.03, 0.03, 0.3), [0.5, 0.31, 0.5], [0, 0.6, 0]);
  bag.done();
  return { roll };
}

// The lamp hung on its flex from a joist, in a wire cage, by the fuse board. It swings in flight.
function hangingLamp(room, mats, look) {
  const pivot = new THREE.Group();
  pivot.position.set(...polar(...HUNG_LAMP, CEIL - 0.22));
  room.add(pivot);
  const drop = 0.32;
  const bits = stack(pivot);
  bits.bar(look.rubber, [0, 0, 0], [0, -drop, 0], 0.01, 4);
  bits.put(mats.iron, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), [0, -drop - 0.04, 0]);
  for (let k = 0; k < 6; k += 1) {
    const b = (k / 6) * TAU;
    bits.bar(mats.iron, [0.05 * Math.sin(b), -drop - 0.06, 0.05 * Math.cos(b)], [0.1 * Math.sin(b), -drop - 0.2, 0.1 * Math.cos(b)], 0.006, 3);
    bits.bar(mats.iron, [0.1 * Math.sin(b), -drop - 0.2, 0.1 * Math.cos(b)], [0.02 * Math.sin(b), -drop - 0.32, 0.02 * Math.cos(b)], 0.006, 3);
  }
  bits.done();
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), look.bulb.clone());
  bulb.position.y = -drop - 0.19;
  pivot.add(bulb);
  const halo = glow(pivot, '#FFC07A', 1.2, 0, -drop - 0.19, 0, 0.7);
  const light = new THREE.PointLight('#FFB868', 2.2, 11, 1);
  light.position.y = -drop - 0.25;
  pivot.add(light);
  return { pivot, light, bulb, halo, full: light.intensity, color: light.color.clone(), white: bulb.material.color.clone(), warm: halo.material.color.clone() };
}

// Specks of dust turning in the light.
function dust(room) {
  const count = 260;
  const home = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const a = jit(i, 21) * TAU;
    const r = 2.0 + Math.sqrt(jit(i, 22)) * 4.2;
    home.set(polar(a, r, UNDER + 0.3 + jit(i, 23) * 2.3), i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(home.slice(), 3));
  const speck = new THREE.PointsMaterial({ color: '#FFD9A0', size: 0.03, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  speck.map = canvasTex(32, 32, drawHalo);
  const points = new THREE.Points(geometry, speck);
  room.add(points);
  return { points, home };
}

///////////////
// Materials
///////////////

// The materials only this level needs; the rest come from the shared kit.
function looks() {
  const glass = basic('#9CF8E0', { opacity: 0.16, additive: true, side: THREE.DoubleSide, fog: false });
  return {
    halo: (() => {
      const material = basic('#FFB860', { opacity: 0.5, additive: true, fog: false });
      material.map = canvasTex(64, 64, drawHalo);
      return material;
    })(),
    seam: basic('#B8682A'),
    dish: (() => {
      const material = std('#FFFFFF', { rough: 0.6, metal: 0.25, emissive: '#FFFFFF', ei: 0.9 });
      material.map = tiled(256, 128, drawDish('map'), 6, 1);
      material.emissiveMap = tiled(256, 128, drawDish('glow'), 6, 1);
      return material;
    })(),
    rotor: basic('#5CFFD0', { fog: false }),
    glass,
    glassClear: basic('#CFEFFF', { opacity: 0.25, additive: true, side: THREE.DoubleSide }),
    crystal: basic('#43F2BE', { opacity: 0.8, additive: true, fog: false }),
    heart: basic('#FFE6A0', { fog: false }),
    aura: basic('#FFB040', { opacity: 0.35, additive: true, fog: false }),
    bulb: basic('#FFF2D0'),
    dimBulb: basic('#6A5A40'),
    lens: basic('#E8A050'),
    sand: basic('#D8B878'),
    rubber: std('#16120F', { rough: 0.8 }),
    red: std('#7A2418', { rough: 0.6 }),
    ochre: std('#8A6224', { rough: 0.7 }),
    slate: std('#33424A', { rough: 0.6, metal: 0.2 }),
    chest: std('#A02A1C', { rough: 0.45, metal: 0.2 }),
    wood: std('#6A4426', { rough: 0.85 }),
    cream: std('#D8CCB0', { rough: 0.8, flat: false }),
    tea: std('#6A3A1A', { rough: 0.3 }),
    banana: std('#E0C040', { rough: 0.7, flat: false }),
    red3d: basic('#D82020', { opacity: 0.8 }),
    cyan3d: basic('#20C8D8', { opacity: 0.8 }),
    amberGlass: std('#B0702A', { rough: 0.25, metal: 0.1 }),
    greenGlass: std('#3A7A5A', { rough: 0.25, metal: 0.1 }),
    rope: std('#B8A27A', { rough: 0.95 }),
    blanket: std('#4A5A3A', { rough: 0.95, flat: false, side: THREE.DoubleSide }),
    leather: std('#5A3420', { rough: 0.8 }),
    copperBright: std('#E09060', { rough: 0.3, metal: 0.5 }),
    tube: basic('#7CF2D4', { opacity: 0.18, additive: true, side: THREE.DoubleSide }),
    peg: painted(512, 280, drawPegboard),
    print: painted(256, 168, drawBlueprint, { rough: 0.95 }),
    panelFace: painted(128, 80, (pen, w, h) => {
      pen.fillStyle = '#3A3A30';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 7; k += 1) {
        pen.fillStyle = ['#C83020', '#E0B030', '#30A060', '#D8D0B0'][k % 4];
        disc(pen, 14 + k * 16, h * 0.35, 5);
      }
      pen.fillStyle = '#D8D0B0';
      disc(pen, w * 0.3, h * 0.72, 12);
      disc(pen, w * 0.7, h * 0.72, 12);
    }),
    canvas: (() => {
      const material = std('#FFFFFF', { rough: 0.95, flat: false, side: THREE.DoubleSide });
      material.map = canvasTex(128, 64, drawStripes);
      return material;
    })(),
    crate: painted(128, 128, drawCrate, { rough: 0.9 }),
    board: painted(256, 256, drawBoard),
  };
}

///////////////
// The level
///////////////

export function build({ zones, mats }) {
  // The treads: a fine open grating, the light under the console room glowing up through it, its
  // bars standing proud and grimed (relief from its own picture).
  const step = treadGrate();
  stairs(zones.console, mats, metal(step, { grime: 0.6, chips: 0.03, relief: 0 }));
  const room = zones.under;
  const look = looks();
  const pile = stack(room);
  overhead(room, mats, pile, look);
  strutRoots(pile, mats);
  const core = roots(room, mats, pile, look);
  const wires = cables(room, pile, look);
  shell(room, mats, pile, look);
  const bench = workbench(room, mats, pile, look);
  const chest = toolChest(room, mats, pile, look);
  spares(room, mats, pile, look);
  const bed = hammock(room, mats, pile, look);
  const board = creeper(room, mats, look);
  pile.done();
  const heartLight = new THREE.PointLight('#FFC060', 2.0, 10, 1);
  heartLight.position.y = UNDER + 0.7;
  room.add(heartLight);
  const work = hangingLamp(room, mats, look);
  const motes = dust(room);
  return { core, wires, bench, chest, bed, board, heartLight, work, motes, red: new THREE.Color('#FF2A1A') };
}

///////////////
// What can be worked
///////////////

export const controls = [
  { id: 'under-hammock', part: 'tardis-under-hammock', kind: 'swing', label: 'Hammock: give it a push', seconds: 4.5, move: (p, parts) => {
    parts.bed.push.rotation.x = 0.32 * Math.sin(p * Math.PI * 5) * (1 - p) ** 1.4;
  } },
  { id: 'under-lamp', part: 'tardis-under-lamp', kind: 'switch', label: 'Bench lamp', seconds: 0.6, move: (p, parts, state) => {
    const lamp = parts.bench.lamp;
    const lit = state.on ? 1 - p : p;
    lamp.light.intensity = lamp.full * lit;
    lamp.shine.material.opacity = 0.8 * lit;
    lamp.bulb.material.color.setScalar(0.25 + 0.75 * lit);
    lamp.head.rotation.z = -0.12 * Math.sin(p * Math.PI);
  } },
  { id: 'under-detector', part: 'tardis-under-detector', kind: 'gadget', label: 'Timey-wimey detector', seconds: 2.4, move: (p, parts) => {
    const gadget = parts.bench.detector;
    gadget.timer.rotation.z = Math.PI * swing(Math.min(1, p * 2));
    gadget.needle.rotation.z = Math.sin(p * Math.PI * 9) * 0.9 * (1 - p);
    const ding = Math.max(0, Math.sin(p * Math.PI * 3)) * (1 - p);
    gadget.ding.material.opacity = ding;
    gadget.tipBulb.material.color.setRGB(0.42 + 0.58 * ding, 0.35 + 0.6 * ding, 0.25 + 0.4 * ding);
  } },
  { id: 'under-drawer', part: 'tardis-under-drawer', kind: 'drawer', label: 'Tool chest drawer', seconds: 0.7, move: (p, parts, state) => {
    parts.chest.slide.position.z = 0.36 * (state.on ? swing(p) : 1 - swing(p));
  } },
  { id: 'under-creeper', part: 'tardis-under-creeper', kind: 'creeper', label: "Mechanic's creeper", seconds: 1.6, move: (p, parts) => {
    parts.board.roll.position.z = 0.55 * Math.sin(p * Math.PI);
  } },
];

///////////////
// While aboard
///////////////

// The crystals in the column rise and fall with the rotor above; the heart breathes and its
// rings turn, faster in flight; dust drifts; the dangling cables and the hanging lamp sway, more
// so in flight; each dangling cable is wired to a session of the space and lit by how it is,
// the working ones crackling; and the hanging lamp burns red while the cloister bell rings.
export function idle(t, parts, drive = {}) {
  if (!parts?.core) return;
  const stir = Math.max(drive.flight ?? 0, Math.max(0, 1 - (drive.kick ?? Infinity) / 1.5) * 0.6);
  const shake = drive.shake ?? 0;
  const s = Math.sin(t * 1.25);
  const { core, wires, heartLight, work, motes } = parts;
  core.crystals.position.y = (0.06 + 0.1 * stir) * s;
  const beat = 0.5 + 0.5 * Math.sin(t * 2.2) * Math.sin(t * 2.2);
  core.core.scale.setScalar(1 + 0.08 * beat + 0.2 * stir);
  core.shell.scale.setScalar(1 + 0.12 * Math.sin(t * 1.1) + 0.3 * stir);
  core.halo.material.opacity = 0.65 + 0.25 * beat + 0.1 * stir;
  core.halo.scale.setScalar(2.4 * (1 + 0.1 * beat + 0.5 * stir));
  heartLight.intensity = 1.7 + 0.7 * beat + 3.0 * stir;
  const pace = 1 + 3 * stir;
  core.gyro[0].rotation.y = t * 0.5 * pace;
  core.gyro[1].rotation.x = t * 0.37 * pace;
  core.gyro[2].rotation.z = t * 0.29 * pace;
  for (const [i, cable] of wires.hung.entries()) {
    cable.pivot.rotation.x = 0.05 * Math.sin(t * 0.6 + cable.phase) + shake * 0.25 * Math.sin(t * 6.5 + i);
    cable.pivot.rotation.z = 0.04 * Math.sin(t * 0.47 + cable.phase * 1.7) + shake * 0.2 * Math.sin(t * 5.3 + i * 2);
  }
  wire(t, wires, drive, stir);
  work.pivot.rotation.x = 0.03 * Math.sin(t * 0.9) + shake * 0.3 * Math.sin(t * 3.1);
  work.pivot.rotation.z = shake * 0.22 * Math.sin(t * 2.6 + 1);
  parts.bed.sway.rotation.x = shake * 0.18 * Math.sin(t * 1.9) + 0.015 * Math.sin(t * 0.4);
  if (drive.cloister) {
    const bell = toll(t);
    work.light.color.copy(work.color).lerp(parts.red, 0.4 + 0.6 * bell);
    work.light.intensity = work.full * (0.6 + 0.8 * bell);
    work.bulb.material.color.copy(work.white).lerp(parts.red, 0.5 + 0.5 * bell);
    work.halo.material.color.copy(work.warm).lerp(parts.red, 0.6 + 0.4 * bell);
  } else {
    work.light.color.copy(work.color);
    work.light.intensity = work.full;
    work.bulb.material.color.copy(work.white);
    work.halo.material.color.copy(work.warm);
  }
  const at = motes.points.geometry.attributes.position;
  for (let i = 0; i < at.count; i += 1) {
    const k = i * 3;
    at.array[k] = motes.home[k] + 0.25 * Math.sin(t * 0.13 + i * 1.7);
    at.array[k + 1] = motes.home[k + 1] + 0.3 * Math.sin(t * 0.09 + i * 2.3);
    at.array[k + 2] = motes.home[k + 2] + 0.25 * Math.cos(t * 0.11 + i * 0.9);
  }
  at.needsUpdate = true;
}
