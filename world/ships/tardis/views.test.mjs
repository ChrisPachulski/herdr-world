// The TARDIS is never seen out of her own windows: not live, through the doors or the glass, nor
// painted in what lies beyond a pane. (A picture on a wall, a toy or a tile may well be of her.)
//
//   node --test world/ships/tardis/views.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// Every canvas keeps the upright shapes filled on it, and in what colour.
const drawnOn = () => {
  const filled = [];
  const kept = { fillStyle: '#000000' };
  let path = [];
  const pen = new Proxy(kept, {
    get: (_, key) => {
      if (key === 'fillRect') return (x, y, w, h) => { filled.push([kept.fillStyle, Math.abs(w), Math.abs(h)]); };
      if (key === 'beginPath') return () => { path = []; };
      if (key === 'rect') return (x, y, w, h) => { path.push([x, y], [x + w, y + h]); };
      if (key === 'moveTo' || key === 'lineTo') return (x, y) => { path.push([x, y]); };
      if (key === 'fill') return () => { if (path.length > 1 && path.length < 9) { const [xs, ys] = [0, 1].map((k) => path.map((p) => p[k])); filled.push([kept.fillStyle, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]); } };
      if (key === 'measureText') return (words) => ({ width: String(words).length * 10 });
      if (key === 'createImageData' || key === 'getImageData') return (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4 * (w || 1) * (h || 1)) });
      return key in kept ? kept[key] : () => ({ addColorStop() {} });
    },
    set: (_, key, value) => { kept[key] = value; return true; },
  });
  return { filled, pen };
};
globalThis.document = { createElement: () => { const { filled, pen } = drawnOn(); return { width: 0, height: 0, filled, getContext: () => pen }; } };

const { THREE } = await import('../../../storyboard/rig.js');
const spec = (await import('../tardis.js')).default;

// Her own blue, as any of the painters have mixed it: deep, and far more blue than green or red.
const hers = (ink) => {
  if (typeof ink !== 'string' || /,\s*0?\.[0-6]\d*\)$/.test(ink)) return false;
  const c = new THREE.Color();
  try { c.setStyle(ink.replace(/rgba\(([^,]+,[^,]+,[^,]+),.*\)/, 'rgb($1)')); } catch { return false; }
  const { h, s, l } = c.getHSL({}, THREE.SRGBColorSpace);
  return h > 0.56 && h < 0.66 && s > 0.45 && l > 0.14 && l < 0.5;
};
const upright = ([ink, w, h]) => w >= 5 && h / w > 1.4 && h / w < 2.6 && hers(ink);

test('a box painted in a view would be known for what it is', () => {
  assert.ok(upright(['#15479E', 17, 33]));
  assert.ok(upright(['#1D4A9A', 52, 104]));
  assert.ok(!upright(['#16233E', 1024, 397]));
  assert.ok(!upright(['#FFD27A', 11, 27]));
});

test('her hull is put out of sight in whatever her doors and windows show live', () => {
  const { interior } = spec;
  assert.ok(!interior.keepHull && !interior.hullInView && !interior.flight?.hull);
});

test('no picture that lies beyond a pane has an upright blue box in it', () => {
  const inner = spec.interior.build(new THREE.Scene());
  const groups = Object.entries(inner.corridors.rooms).map(([name, holder]) => [name, holder.room?.group]).filter(([, group]) => group);
  assert.ok(groups.length > 8, 'the rooms behind the sonic doors are built');
  let looked = 0;
  for (const [name, group] of groups) group.traverse((mesh) => {
    for (const material of [mesh.material].flat()) {
      if (!material?.isShaderMaterial) continue;
      for (const [key, uniform] of Object.entries(material.uniforms)) {
        const filled = uniform.value?.isTexture && uniform.value.image?.filled;
        if (!filled) continue;
        looked += 1;
        if (name === 'tardis-door-sickbay' && key === 'crowd') continue;  // the back row of medicine bottles, some of them blue
        const box = filled.find(upright);
        assert.equal(box, undefined, `${name}: the picture "${key}" of ${mesh.name || 'a mesh'} has a box in it: ${box}`);
      }
    }
  });
  assert.ok(looked > 3, 'some pictures beyond panes were looked at');
});
