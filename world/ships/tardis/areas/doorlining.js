// The lining of a round-headed doorway through a wall: jambs and soffit in one run of moulded panels, square
// to the way through all the way round, so no grain is ever drawn out along it. Laid in the doorway's own
// frame: x across from its middle, y up from its floor, z through the wall.
import { THREE } from '../../../../storyboard/rig.js';
import { LOW } from './glowing.js';
import { strips } from './zero-walls.js';

// The line of the opening from its left foot over its head to its right, w wide and t tall, grown by "grow":
// frames for strips(), "e" out from the opening and "f" along z ("way" 1 or -1), at "z".
export function archLine(w, t, z = 0, way = 1, grow = 0, sides = LOW ? 14 : 40) {
  const r = w / 2;
  const spring = t - r;
  const out = [];
  let s = 0;
  for (const y of [0, spring * 0.5]) out.push({ p: [-r - grow, y, z], e: [-1, 0, 0], f: [0, 0, way], s: y });
  for (let k = 0; k <= sides; k += 1) { const a = Math.PI - (Math.PI * k) / sides; const [c, d] = [Math.cos(a), Math.sin(a)]; out.push({ p: [c * (r + grow), spring + d * (r + grow), z], e: [c, d, 0], f: [0, 0, way], s: spring + ((Math.PI * k) / sides) * r }); }
  s = spring + Math.PI * r;
  for (const y of [spring * 0.5, 0]) out.push({ p: [r + grow, y, z], e: [1, 0, 0], f: [0, 0, way], s: s + spring - y });
  return out;
}

// Line it from z0 to z1. "pile" takes the pieces (bedroom-kit.js crew), "wood" and "metal" their materials;
// "place" stands the doorway's frame in the room. Deep enough, it is panelled: rails across it every half metre or
// so and a bead round each field. It stands 14 mm into the way at most.
export function lining(pile, { wood, metal }, { w, t, z0, z1, place = new THREE.Matrix4() }) {
  const deep = z1 - z0;
  const across = archLine(w, t).map(({ p, e, s }) => ({ p, e: [0, 0, 1], f: e.map((v) => -v), s }));
  const put = (material, section) => pile.lay(material, strips(section, across), place);
  if (deep < 0.16) {
    put(wood, [[z0, 0.001], [z0 + deep * 0.1, 0.008], [z0 + deep * 0.3, 0.004], [z0 + deep * 0.7, 0.004], [z0 + deep * 0.9, 0.008], [z1, 0.001]]);
    put(metal, [[z0 + deep * 0.4, 0.004], [z0 + deep * 0.44, 0.011], [z0 + deep * 0.56, 0.011], [z0 + deep * 0.6, 0.004]]);
    return;
  }
  const edge = Math.min(0.05, deep * 0.16);
  put(wood, [[z0, 0.001], [z0 + 0.006, 0.012], [z0 + edge, 0.012], [z0 + edge + 0.01, 0.004], [z0 + edge + 0.02, 0.001], [z1 - edge - 0.02, 0.001], [z1 - edge - 0.01, 0.004], [z1 - edge, 0.012], [z1 - 0.006, 0.012], [z1, 0.001]]);
  for (const z of [z0 + edge * 0.5, z1 - edge * 0.5]) put(metal, [[z - 0.004, 0.0118], [z - 0.0025, 0.0145], [z + 0.0025, 0.0145], [z + 0.004, 0.0118]]);
  // The rails, and in the middle of each field a raised tablet.
  const long = across.at(-1).s;
  const many = Math.max(4, Math.round(long / 0.62));
  const find = (s) => { let k = 1; while (k < across.length - 1 && across[k].s < s) k += 1; const [a, b] = [across[k - 1], across[k]]; const q = (s - a.s) / ((b.s - a.s) || 1); const mix = (u, v) => u.map((x, i) => x + (v[i] - x) * q); const f = mix(a.f, b.f); const l = Math.hypot(...f); return { p: mix(a.p, b.p), f: f.map((v) => v / l) }; };
  const bit = (s0, s1, section, material) => {
    const n = Math.max(1, Math.ceil((s1 - s0) / 0.09));
    pile.lay(material, strips(section, Array.from({ length: n + 1 }, (_, i) => { const s = s0 + ((s1 - s0) * i) / n; const { p, f } = find(s); return { p, e: [0, 0, 1], f, s }; })), place);
  };
  const [a, b] = [z0 + edge + 0.004, z1 - edge - 0.004];
  for (let k = 0; k <= many; k += 1) {
    const s = (k / many) * long;
    bit(Math.max(0, s - 0.03), Math.min(long, s + 0.03), [[a, 0.0125], [b, 0.0125]], wood);
    if (k === many) continue;
    const [s0, s1] = [s + 0.075, s + long / many - 0.075];
    bit(s0 + 0.012, s1 - 0.012, [[a + 0.036, 0.001], [a + 0.04, 0.0085], [a + 0.058, 0.0125], [b - 0.058, 0.0125], [b - 0.04, 0.0085], [b - 0.036, 0.001]], wood);
    // A fillet of brass round the field, in the shadow between tablet and rail.
    for (const z of [a + 0.026, b - 0.026]) bit(s0, s1, [[z - 0.0035, 0.001], [z - 0.002, 0.007], [z + 0.002, 0.007], [z + 0.0035, 0.001]], metal);
    for (const q of [s0, s1]) bit(q - 0.0035, q + 0.0035, [[a + 0.0225, 0.001], [a + 0.0245, 0.007], [b - 0.0245, 0.007], [b - 0.0225, 0.001]], metal);
  }
}
