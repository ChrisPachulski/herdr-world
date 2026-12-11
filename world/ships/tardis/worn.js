// Wear on the TARDIS's inside (storyboard/wear, through the ship kit), with its own maps laid over
// wear's for the surfaces that are not painted metal: the coral is bone, pitted with pores and run
// with low ridges, darker in its hollows; the seat is cream leather, creased and rubbed. The room's
// light is its own lamps' and goes teal in flight, so wear adds no fill of its own here (fill 0):
// it only grimes, chips and roughens. A builder wears a material with bone(), metal() or leather()
// after making it; each leaves it as it is where wear does (Node, the lowest level).
import { THREE } from '../../../storyboard/rig.js';
import { wear, relief, occlude } from '../../../storyboard/shipkit.js';

// Whether the page draws at the lowest graphics level, read as wear reads it: there what wear and
// the shade would add is left off, and so is what this ship adds over them (the roundels' halos,
// the grating's underside).
export const plain = (() => {
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('graphics');
  if (['low', 'medium', 'high', 'ultra'].includes(asked)) return asked === 'low';
  return globalThis.document?.querySelector?.('meta[name="herdr-world-graphics"]')?.content === 'low';
})();

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};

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
  wear(material, { ship: 'tardis', room: 'room', scale: 1.7, grime: 0.75, chips: 0, relief: 1.2, spread: 0.25, dirt: '#2E2216', contrast: 1.1, fill: 0, ahead: 0, ...how });
  return material.userData.wear ? lay(material, boneMaps()) : material;
}

// Metal handled for years: brass, copper, iron and steel, rubbed bright at the edges and grimed in
// the corners, a few chips through to bare metal. `how` as wear's.
export function metal(material, how = {}) {
  return wear(material, { ship: 'tardis', room: 'room', scale: 6, grime: 0.55, chips: 0.04, relief: 0.25, spread: 0.3, bare: '#C8B48A', bareRough: 0.3, bareMetal: 0.7, dirt: '#24180E', fill: 0, ahead: 0, ...how });
}

// Cream leather: creased where it bends, rubbed paler on the crowns and darker where hands and
// grime have been, as wear's map and a height for its creases. Tiled about every half metre.
let hides = null;
function hideMaps() {
  if (hides) return hides;
  const N = 256;
  const creases = Array.from({ length: 18 }, (_, k) => {
    const x = hash(k * 2.3 + 1) * N;
    const y = hash(k * 3.7 + 2) * N;
    const a = (hash(k * 5.1 + 3) - 0.5) * 1.2 + (k % 3 ? 0 : Math.PI / 2);
    const len = 30 + 90 * hash(k * 7.9 + 4);
    return { x, y, a, len, bend: (hash(k * 1.3 + 5) - 0.5) * 0.6, k };
  });
  const paint = (pen, w, h, line, edge, base, blots) => {
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    for (const [ink, count] of blots) {
      for (let k = 0; k < count; k += 1) {
        const x = hash(k * 4.7 + count) * w;
        const y = hash(k * 6.1 + count + 1) * h;
        const r = 10 + 40 * hash(k * 8.3 + 2);
        for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
          const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
          g.addColorStop(0, ink);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          pen.fillStyle = g;
          pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
        }
      }
    }
    for (const c of creases) {
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        for (const [ink, width, off] of [[edge, 3, 1.5], [line, 1.6, 0]]) {
          pen.strokeStyle = ink;
          pen.lineWidth = width;
          pen.beginPath();
          for (let s = 0; s <= 1.0001; s += 0.1) {
            const a = c.a + c.bend * (s - 0.5);
            const t = (s - 0.5) * c.len;
            pen.lineTo(c.x + dx + Math.cos(a) * t - Math.sin(a) * off, c.y + dy + Math.sin(a) * t + Math.cos(a) * off);
          }
          pen.stroke();
        }
      }
    }
  };
  const height = canvas(N, N, (pen, w, h) => paint(pen, w, h, 'rgba(60,60,60,0.8)', 'rgba(160,160,160,0.5)', 'rgb(128,128,128)', [['rgba(150,150,150,0.25)', 30]]));
  const grime = canvas(N, N, (pen, w, h) => paint(pen, w, h, 'rgba(150,140,0,0.7)', 'rgba(255,120,0,0.3)', 'rgb(235,128,0)', [['rgba(140,150,0,0.35)', 24], ['rgba(255,110,0,0.5)', 14]]));
  if (!height || !grime) return null;
  const normal = relief(height, { strength: 2.5, wrap: true });
  if (normal) normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  hides = { wear: data(grime), relief: normal };
  return hides;
}

export function leather(material, how = {}) {
  wear(material, { ship: 'tardis', room: 'room', scale: 2.6, grime: 0.6, chips: 0, relief: 0.7, spread: 0.2, dirt: '#5A4426', contrast: 1.2, fill: 0, ahead: 0, ...how });
  return material.userData.wear ? lay(material, hideMaps()) : material;
}

// Scaffold pipe left to rust: its paint flaked through in patches to dark rust, grimed and rough.
export function rust(material, how = {}) {
  return wear(material, { ship: 'tardis', room: 'room', scale: 5, grime: 0.85, chips: 0.14, relief: 0.45, spread: 0.4, bare: '#4A2A16', bareRough: 0.95, bareMetal: 0.1, dirt: '#3A1E0C', contrast: 1.2, fill: 0, ahead: 0, ...how });
}

// The room's shade (storyboard/wear/shade.js) for a zone of the inside, over every worn material
// drawn there and nowhere else: the inside makes its materials once for all its zones, and a
// material shaded in place carries this zone's shade wherever it is drawn. Most of this room's
// light is its own glow (the wall, the coral), which the shade leaves alone, so here the shade
// takes `glow` of the glow as well. Call it once the whole inside is built.
const SHADED = 'reflectedLight.directSpecular *= wearAoLamps;\n#endif';
export function shadeRoom(scene, zone, how = {}, glow = 0.8) {
  if (!zone) return null;
  const elsewhere = new Set();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    for (let p = o; p; p = p.parent) if (p === zone) return;
    elsewhere.add(o.material);
  });
  const state = occlude(zone, { ...how, only: (mesh) => !elsewhere.has(mesh.material) && (!how.only || how.only(mesh)) });
  if (!state) return null;
  const share = glow.toFixed(3);
  zone.traverse((o) => {
    const m = o.isMesh ? o.material : null;
    if (!m || m.defines?.WEAR_AO === undefined || m.defines.WEAR_AO_GLOW !== undefined) return;
    m.defines = { ...m.defines, WEAR_AO_GLOW: share };
    const worn = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      worn(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(SHADED, `${SHADED}\n#ifdef WEAR_AO_GLOW\ntotalEmissiveRadiance *= mix( 1.0, wearAo, WEAR_AO_GLOW );\n#endif`);
    };
    m.needsUpdate = true;
  });
  return state;
}
