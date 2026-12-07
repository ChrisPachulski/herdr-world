// Physical signs in the hangar, including the names drawn over the main view on their own layer.
import { canvasTex } from '../storyboard/rig.js';
import { GRAPHICS } from './graphics.js';

export const LABELS = 2;

// Keep layout in the sign's design pixels and rasterize at the same density as the world canvas:
// the screen's, up to the graphics level's most pixels per CSS pixel (graphics.js).
export function displayTexture(width, height, paint) {
  const density = Math.min(GRAPHICS.pixelRatio, Math.max(1, globalThis.devicePixelRatio || 1));
  return canvasTex(Math.round(width * density), Math.round(height * density), (g, w, h) => {
    if (w !== width || h !== height) g.scale(w / width, h / height);
    paint?.(g, width, height);
  });
}
