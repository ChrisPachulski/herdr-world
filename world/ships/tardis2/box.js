// The police box as Blender builds it (box.py beside this file writes box.glb): the box of
// tardis/box.js to the same measures, its frames, posts, cornice and roof chamfered so their
// edges catch the light. What is drawn on canvases (the windows, the signs, the plate on the
// telephone hatch, the lamp's ribbed glass) and the lamp's halo are the first box's, as are how
// it fades from its berth and how its doors swing.
import { THREE, basic, glow, sign, canvasTex } from '../../../storyboard/rig.js';
import { parse } from '../glb.js';
import { paints, drawn, drawWindow, drawSign, drawPlate, drawRibs, shining, PANE, LENS, HALO, LAMP, HATCH } from '../tardis/box.js';
import { SIZE } from '../tardis/plan.js';

// The model's bytes, read once as the ship's module loads: fetched from the bridge in the
// browser, read from disk under node.
const MODEL = new URL('./box.glb', import.meta.url);
const BYTES = MODEL.protocol === 'file:'
  ? new Uint8Array((await import('node:fs')).readFileSync(MODEL))
  : new Uint8Array(await (await fetch(MODEL)).arrayBuffer());

const DRAWN = new Set(['window', 'sign', 'lamp']);  // the faces drawn on canvases: no shadows, never painted

export function build(g) {
  const paint = paints();
  const lit = { windows: [drawn(...PANE, drawWindow, 420)], signs: [drawn(0.96, 0.14, drawSign, 640)] };
  const glass = basic(LAMP.lit);
  glass.toneMapped = false;                         // the vortex's grade cannot dim it
  glass.map = canvasTex(96, 16, drawRibs);
  const by = { ...paint, window: lit.windows[0], sign: lit.signs[0], lamp: glass };
  const body = new THREE.Group();
  body.scale.setScalar(SIZE);
  g.add(body);
  for (const node of parse(BYTES, (m) => by[m.name] ?? paint.blue)) body.add(node);
  body.traverse((child) => {
    if (!child.isMesh) return;
    child.castShadow = !DRAWN.has(child.name) && !DRAWN.has(child.material.name);
    child.receiveShadow = child.castShadow;
  });
  const left = body.getObjectByName('left');
  const right = body.getObjectByName('right');
  sign(left, 0.335, 0.318, drawPlate, { x: 0.2675, y: HATCH, z: 0.0185, ppm: 900 });
  // The halo round the lamp, as the first box has it.
  const lens = new THREE.Group();
  lens.position.y = LENS;
  lens.scale.setScalar(HALO / 0.9);
  body.add(lens);
  const halo = glow(lens, '#E2F0FF', 0.9 * (0.9 / HALO), 0, 0, 0, 0.35);
  const star = glow(lens, '#F4F8FF', 0.62 * (0.9 / HALO), 0, 0, 0, 0);
  star.material.depthTest = false;
  star.renderOrder = 5;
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
