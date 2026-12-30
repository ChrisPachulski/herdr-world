// The inside made ready before it is seen. Each deck lays pictures of its own on its walls and its
// deck plates, and the hull cameras on the cockpit's displays and in ops show a landing site drawn by
// shaders of its own. Left to the first look, a deck's pictures were all sent to the graphics card in
// the middle of its first drawing and the frame waited for every one. Here they go up between frames,
// one a frame from the owner's first moment aboard, the decks nearest the owner first, then the lift's car, and then the
// landing site is built and its shaders made.
import { THREE } from '../../../storyboard/rig.js';
import { landedSite } from './approach.js';

// The pictures on whatever is drawn under `root`: not the ones the world itself draws into.
export function picturesOf(root) {
  const found = new Set();
  root.traverse(({ material }) => {
    for (const made of [material ?? []].flat()) for (const value of Object.values(made)) if (value?.isTexture && !value.isRenderTargetTexture) found.add(value);
  });
  return found;
}

// The landing site's shaders, made for a picture as the hull cameras draw it (world/outside.js), and
// each first used once made: that waits for all the graphics card has been sent, and left to the first
// look at the displays it came on top of drawing the hall for them.
function readySite(renderer) {
  const site = landedSite();
  const picture = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(picture);
  try {
    renderer.compileAsync(site, new THREE.PerspectiveCamera()).then(() => {
      site.traverse(({ material }) => {
        for (const made of [material ?? []].flat()) for (const program of renderer.properties?.get(made).programs?.values() ?? []) program.getUniforms();
      });
    }).catch(() => {}).finally(() => picture.dispose());
  } finally {
    renderer.setRenderTarget(was);
  }
}

// What readies the inside in `scene`, a step each time it is called with the cabin's `drive`, whose
// renderer is there from the first frame drawn aboard. While the world holds the picture for the
// inside's shaders (world/hangar.js) nothing is drawn, and nothing is sent to slow them. A picture
// still being fetched is left for a later step. `areas` are the plan's, whose spawns give each deck's floor.
export function ahead(scene, areas) {
  let decks = null;
  let left = true;
  let frame = -1;
  return ({ renderer, feet } = {}) => {
    if (!left || !renderer || renderer.info.render.frame === frame) return;
    frame = renderer.info.render.frame;
    decks ??= [
      ...areas.map(({ id, zone = id, spawn }) => ({ floor: spawn.at[1], pictures: picturesOf(scene.children.find(({ userData }) => userData.zone === zone)) })),
      ...scene.children.filter(({ name }) => name === 'roci-lift-car').map((car) => ({ floor: Infinity, pictures: picturesOf(car) })),
    ];
    const far = ({ floor }) => Math.abs(floor - (feet?.y ?? 0));
    decks.sort((a, b) => far(a) - far(b));
    for (const { pictures } of decks) {
      for (const picture of pictures) {
        if (!picture.version) continue;
        for (const deck of decks) deck.pictures.delete(picture);
        renderer.initTexture(picture);
        return;
      }
    }
    if (decks.some(({ pictures }) => pictures.size)) return;
    left = false;
    readySite(renderer);
  };
}
