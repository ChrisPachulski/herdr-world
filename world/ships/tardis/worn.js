// Wear on the TARDIS's inside (storyboard/wear, through the ship kit): its own fill of amber light,
// and its own maps laid over wear's for the surfaces that are not painted metal. The coral is bone:
// pitted with pores and run with low ridges, darker in its hollows. A builder wears a material with
// bone() or metal() after making it; both leave it as it is where wear does (Node, the lowest level).
import { THREE } from '../../../storyboard/rig.js';
import { wear, relief, palette } from '../../../storyboard/shipkit.js';

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

// The room's fill: what the amber lamps leave in the air, warm above and dark below; no glass ahead.
palette('tardis', {
  sky: new THREE.Color('#6A3E16').multiplyScalar(0.5),
  ground: new THREE.Color('#1C1008').multiplyScalar(0.4),
  ahead: new THREE.Color('#000000'),
});

const canvas = (w, h, draw) => {
  if (typeof globalThis.document?.createElement !== 'function') return null;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const pen = out.getContext?.('2d');
  if (!pen?.getImageData) return null;
  draw(pen, w, h);
  return out;
};
const data = (source) => {
  const texture = new THREE.CanvasTexture(source);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

// The pores and ridges of bone, as a height (light raised, dark sunk) and as wear's map (its red how
// clean: dark in the pores, so the grime settles there; its green the roughness). Tiled; made once.
let bones = null;
function boneMaps() {
  if (bones) return bones;
  const N = 256;
  const pits = Array.from({ length: 120 }, (_, k) => ({
    x: hash(k * 3.1 + 1) * N, y: hash(k * 5.7 + 2) * N,
    r: 1.6 + 6 * hash(k * 7.3 + 3) ** 2, s: 0.55 + 0.9 * hash(k * 2.9 + 4), a: hash(k * 1.7 + 5) * Math.PI,
  }));
  const ridges = Array.from({ length: 16 }, (_, k) => ({ x: hash(k * 9.1 + 7) * N, w: 3 + 7 * hash(k * 4.3 + 8), k }));
  const paint = (pen, w, h, pit, ridge, base) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (const r of ridges) {
      pen.strokeStyle = ridge(r);
      pen.lineWidth = r.w;
      for (const dx of [-w, 0, w]) {
        pen.beginPath();
        for (let y = -8; y <= h + 8; y += 8) pen.lineTo(r.x + dx + Math.sin(y * 0.045 + r.k) * 9 + Math.sin(y * 0.13 + r.k * 2) * 3, y);
        pen.stroke();
      }
    }
    for (const p of pits) {
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        pen.save();
        pen.translate(p.x + dx, p.y + dy);
        pen.rotate(p.a);
        pen.scale(1, p.s);
        const g = pen.createRadialGradient(0, 0, 0, 0, 0, p.r * 1.6);
        for (const [at, ink] of pit(p)) g.addColorStop(at, ink);
        pen.fillStyle = g;
        pen.beginPath();
        pen.arc(0, 0, p.r * 1.6, 0, Math.PI * 2);
        pen.fill();
        pen.restore();
      }
    }
  };
  const height = canvas(N, N, (pen, w, h) => paint(pen, w, h,
    () => [[0, 'rgb(10,10,10)'], [0.55, 'rgb(60,60,60)'], [0.7, 'rgb(150,150,150)'], [1, 'rgba(128,128,128,0)']],
    () => 'rgba(190,190,190,0.35)', 'rgb(128,128,128)'));
  const grime = canvas(N, N, (pen, w, h) => paint(pen, w, h,
    () => [[0, 'rgb(95,150,0)'], [0.55, 'rgb(170,140,0)'], [0.75, 'rgb(255,128,0)'], [1, 'rgba(255,128,0,0)']],
    () => 'rgba(255,110,0,0.5)', 'rgb(255,128,0)'));
  if (!height || !grime) return null;
  const normal = relief(height, { strength: 4.5, wrap: true });
  if (normal) normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  bones = { wear: data(grime), relief: normal };
  return bones;
}

// A material's own maps in place of wear's (the uniforms wear gives it are read when it is drawn).
function lay(material, maps) {
  const own = material.userData.wear;
  if (!own || !maps) return material;
  if (maps.wear) own.wearMap = { value: maps.wear };
  if (maps.relief) own.wearNormalMap = { value: maps.relief };
  return material;
}

// Bone: coral and the console's crusted top. `how` as wear's, over these.
export function bone(material, how = {}) {
  wear(material, { ship: 'tardis', room: 'room', scale: 1.7, grime: 0.75, chips: 0, relief: 1.2, spread: 0.25, dirt: '#2E2216', contrast: 1.1, fill: 0.7, tint: '#FFE2BC', ahead: 0, ...how });
  return material.userData.wear ? lay(material, boneMaps()) : material;
}
