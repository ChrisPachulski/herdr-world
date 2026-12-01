// The Razor Crest's worn skins, laid over the Blender hull's paints as their pictures: today's
// drawn quilt of mismatched plates, their seams and light lips, grime streaking aft, stains and
// soot, and the ochre thinned and flaking over it. Each is a tile `metres` across in the model's
// uv metres, drawn in the paint's own tones round its hex, and faintly self-lit as today's skin
// was, so a flank in shadow keeps its plates rather than going flat slate.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { HULL, hash } from './kit.js';

const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;

// A colour `k` lighter (or darker, below 0) than `hex`.
function tone(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(Math.min(255, Math.max(0, v * (1 + k)))));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// Five plate tones round `hex`, as HULL.patches are round HULL.hull.
const shades = (hex) => [0, 0.05, -0.04, 0.09, -0.07].map((k) => tone(hex, k)).map((rgb) => '#' + new THREE.Color(rgb).getHexString());

// A field of mismatched plates, `mx` pixels a metre: rows of plates of differing lengths in the
// given tones, each edged with a dark hairline seam and a faint light lip, some with an inset
// panel or a row of vents.
function plates(pen, w, h, mx, seed, tones) {
  let y = 0;
  let row = 0;
  while (y < h) {
    const tall = Math.min(h - y, (0.35 + 0.8 * hash(seed + row * 3.7)) * mx);
    let x = -hash(seed + row * 1.3) * mx;
    let k = 0;
    while (x < w) {
      const long = (0.5 + 1.7 * hash(seed + row * 13.1 + k * 7.3)) * mx;
      const s = seed + row * 5.1 + k * 2.9;
      const metal = tones[Math.floor(hash(s) * tones.length) % tones.length];
      const shade = (hash(s + 0.5) - 0.5) * 0.05 - 0.025;
      const face = pen.createLinearGradient(x, y, x + long, y + tall * 2);
      face.addColorStop(0, tone(metal, shade + 0.024));
      face.addColorStop(1, tone(metal, shade - 0.027));
      pen.fillStyle = face;
      pen.fillRect(x, y, long, tall);
      pen.fillStyle = 'rgba(18, 18, 17, 0.32)';
      pen.fillRect(x, y, long * (0.55 + 0.45 * hash(s + 8.9)), 1);
      pen.fillRect(x, y, 1, tall);
      pen.fillStyle = 'rgba(214, 208, 196, 0.23)';
      pen.fillRect(x + 1.5, y + 1.5, long * (0.28 + 0.65 * hash(s + 7.4)), 1.2);
      const pick = hash(s + 1.7);
      if (pick < 0.22 && long > 40 && tall > 30) {
        const [iw, ih] = [long * (0.3 + 0.3 * hash(s + 2.1)), tall * (0.3 + 0.35 * hash(s + 2.7))];
        const [ix, iy] = [x + (long - iw) * hash(s + 3.3), y + (tall - ih) * hash(s + 3.9)];
        pen.fillStyle = 'rgba(30, 30, 29, 0.14)';
        pen.fillRect(ix, iy, iw, ih);
        pen.strokeStyle = 'rgba(16, 16, 15, 0.6)';
        pen.lineWidth = 1.2;
        pen.strokeRect(ix, iy, iw, ih);
      } else if (pick < 0.3 && long > 30) {
        pen.fillStyle = 'rgba(22, 22, 21, 0.5)';
        for (let n = 0; n < 4; n += 1) pen.fillRect(x + long * (0.2 + n * 0.15), y + tall * 0.3, Math.max(1, long * 0.05), tall * 0.4);
      } else if (pick < 0.42) {
        pen.fillStyle = 'rgba(24, 23, 21, 0.42)';
        for (let n = 4; n < long - 4; n += 9) pen.fillRect(x + n, y + 4, 1.6, 1.6);
      }
      x += long;
      k += 1;
    }
    y += tall;
    row += 1;
  }
}

// Grime streaking along the hull (`aft` the way it runs across the picture), and dark stains.
function weather(pen, w, h, mx, seed, count, aft = 1) {
  for (let i = 0; i < count; i += 1) {
    const long = mx * (0.4 + 2.6 * hash(seed + i * 3.1));
    const [x, y] = [w * hash(seed + i * 5.3), h * hash(seed + i * 7.7)];
    const end = x + aft * long;
    const run = pen.createLinearGradient(x, 0, end, 0);
    run.addColorStop(0, `rgba(40, 33, 26, ${0.08 + 0.12 * hash(seed + i)})`);
    run.addColorStop(1, 'rgba(40, 33, 26, 0)');
    pen.fillStyle = run;
    pen.fillRect(Math.min(x, end), y, long, 1 + 3 * hash(seed + i * 9.1));
  }
  for (let i = 0; i < count / 4; i += 1) {
    const [x, y] = [w * hash(seed + i * 4.3 + 0.2), h * hash(seed + i * 6.1 + 0.4)];
    const r = mx * (0.2 + 0.7 * hash(seed + i * 2.2));
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, `rgba(28, 24, 20, ${0.12 + 0.18 * hash(seed + i * 1.9)})`);
    stain.addColorStop(1, 'rgba(28, 24, 20, 0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// The ochre, thin and flaking over the whole tile: speckled darker, worn through in soft patches
// and chips to the bare metal beneath, so a sheet of it breaks up at its seams and edges.
function flaking(pen, w, h, mx, seed) {
  pen.fillStyle = HULL.yellow;
  pen.globalAlpha = 0.62;
  pen.fillRect(0, 0, w, h);
  pen.globalAlpha = 1;
  for (let i = 0; i < 38; i += 1) {
    const r = mx * (0.05 + 0.16 * hash(seed + i * 7.7));
    const [x, y, turn] = [w * hash(seed + i * 2.9), h * hash(seed + i * 4.3), hash(seed + i * 3.9) * TAU];
    pen.fillStyle = tone(HULL.hull, (hash(seed + i * 9.1) - 0.5) * 0.2);
    pen.globalAlpha = 0.5 + 0.4 * hash(seed + i * 1.3);
    pen.beginPath();
    for (let k = 0; k < 9; k += 1) {
      const angle = turn + k * TAU / 9;
      const reach = r * (0.32 + 0.75 * hash(seed + i * 21.9 + k * 7.6));
      const at = [x + Math.cos(angle) * reach * 1.4, y + Math.sin(angle) * reach * 0.72];
      if (k) pen.lineTo(...at);
      else pen.moveTo(...at);
    }
    pen.closePath();
    pen.fill();
  }
  pen.globalAlpha = 1;
  for (let i = 0; i < 900; i += 1) {
    pen.fillStyle = `rgba(96, 74, 34, ${0.12 + 0.2 * hash(seed + i * 1.9)})`;
    pen.beginPath();
    pen.ellipse(w * hash(seed + i * 3.7), h * hash(seed + i * 5.1), 2 + 7 * hash(seed + i * 2.3), 0.6 + 1.2 * hash(seed + i), (hash(seed + i * 8.9) - 0.5) * 0.6, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 150; i += 1) {
    const r = 0.6 + 1.6 * hash(seed + i * 3.3) ** 2;
    pen.fillStyle = tone(HULL.tarnish, (hash(seed + i * 8.3) - 0.5) * 0.3);
    pen.beginPath();
    pen.ellipse(w * hash(seed + i * 4.9), h * hash(seed + i * 6.7), r * (1 + hash(seed + i * 2.1)), r, hash(seed + i) * Math.PI, 0, TAU);
    pen.fill();
  }
  for (let i = 0; i < 60; i += 1) {
    const [x, y] = [w * hash(seed + i * 11.3), h * hash(seed + i * 13.7)];
    pen.fillStyle = tone(HULL.tarnish, (hash(seed + i) - 0.5) * 0.25);
    pen.fillRect(x, y, lerp(4, 18, hash(seed + i * 2.7)), lerp(1, 3, hash(seed + i * 3.1)));
  }
}

// Soot thickening towards one edge of the tile (an engine drum's nozzle end).
function sooted(pen, w, h, strength) {
  const soot = pen.createLinearGradient(0, h, 0, 0);
  soot.addColorStop(0, `rgba(26, 23, 20, ${strength})`);
  soot.addColorStop(1, 'rgba(18, 15, 13, 0)');
  pen.fillStyle = soot;
  pen.fillRect(0, 0, w, h);
}

// Lays a worn skin on `material` (a lit paint of hullglb's): its picture drawn in tones round
// `hex`, `metres` to a tile, the paint's colour made white so the picture is the colour, the
// picture also lit faintly (`glow`) as today's skin was. `ochre` lays the flaking ochre over
// it, `soot` darkens one edge.
export function wornSkin(material, hex, seed, { metres = 4, ochre = false, soot = 0, glow = 0.06 } = {}) {
  if (!material || material.userData.skinned) return material;
  const map = canvasTex(512, 512, (pen, w, h) => {
    const mx = w / metres;
    pen.fillStyle = hex;
    pen.fillRect(0, 0, w, h);
    plates(pen, w, h, mx, seed, shades(ochre ? HULL.hull : hex));
    if (ochre) flaking(pen, w, h, mx, seed + 3);
    weather(pen, w, h, mx, seed + 7, 28, 1);
    if (soot) sooted(pen, w, h, soot);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(1 / metres, 1 / metres);
  material.map = map;
  material.color.set('#F2EADF');                    // a warm cast, as today's worn metal reads
  material.emissive = new THREE.Color('#FFFFFF');
  material.emissiveMap = map;
  material.emissiveIntensity = glow;
  material.bumpMap = map;
  material.bumpScale = 0.02;
  material.userData.skinned = true;
  material.needsUpdate = true;
  return material;
}
