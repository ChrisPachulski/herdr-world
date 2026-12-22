// The crew's two droids as Blender builds them: astromech.py and protocol.py beside this file
// write astromech.glb and protocol.glb (their parts are in astromech_parts/ and protocol_parts/,
// to the measures there). Each model is a tree of named nodes on the pivots they turn about; this
// file reads the two once, hands out a copy for each of the crew that shares their geometry, and
// paints every material by its name: the shell and the panels in the droid's own two colours,
// the bare metal, the glass and the lamps the same on all of them. The shapes are smooth and
// bevelled, so they are lit as real surfaces are, with the hangar mirrored in the metal (the
// deck's own reflection map), a grain of scuffs and grime over the paint, and the shade a droid
// casts on itself, which Blender bakes onto every vertex (kit.py shade_in). The paints are
// world/blender/models.js's, shared with every other model the page reads from Blender.
import { GRAPHICS } from '../graphics.js';
import { THREE } from '../../storyboard/rig.js';
import { bytesOf, modelOf, finish, lamp } from '../blender/models.js';
import { unpack } from '../ships/glb.js';

export const LEAN = (18 * Math.PI) / 180;           // how far an astromech's body leans back when it rolls on three legs
const TUCK = 0.2;                                   // how far its centre leg is drawn up into the skirt when it stands on two
const LAMP = '#EAF4FF';                             // every lamp and lit eye: plain white, never a state colour
let HALL = null;                                    // the hangar as polished metal mirrors it, once the deck has made it

// The deck hands over its reflection map (deck.js buildDeck), and every droid made after that
// shows the hangar in its metal.
export function mirrored(texture) {
  HALL = texture;
}

// The two models, read once as this module loads, unpacked (they are packed as every model here
// is, world/blender/pack.mjs) and kept to copy from. Their meshes carry only
// their material's name until a copy is painted. Nothing waits for them as the page loads: the
// deck is made and drawn without them, and the crew and the tow's marshal are made once ready
// has resolved. A model that cannot be read says so once and leaves its kind out.
const read = (name) => bytesOf(new URL('./' + name + '.glb', import.meta.url)).then(unpack).then(modelOf).catch((error) => {
  console.error('FAILED: world/droids/' + name + '.glb could not be read, so there are no ' + name + ' droids.', error);
  return null;
});
let astro = null;
let walker = null;
// The tow has a protocol droid at every level. Only the roaming crew needs
// the other model. Start the independent reads together.
export const ready = Promise.all([GRAPHICS.crew ? read('astromech') : null, read('protocol')]).then(([a, w]) => {
  astro = a;
  walker = w;
});

// Whether a kind's model is there now: read, once ready has resolved.
export const has = (kind) => !!(kind === 'astromech' ? astro : kind === 'protocol' ? walker : null);

function model(kind) {
  if (!has(kind)) throw new Error('the ' + kind + ' model is not here: it is made only once world/droids/model.js ready has resolved, and only when has(\'' + kind + '\')');
  return kind === 'astromech' ? astro : walker;
}

// What every droid of a kind shares, made once for each reflection map.
const COMMON = new Map();
function common(shine) {
  if (!COMMON.has(shine)) {
    COMMON.set(shine, {
      metal: finish('#AEB3BA', shine, { rough: 0.4, metal: 1, mirror: 1.2 }),
      dark: finish('#0C0D10', shine, { rough: 0.78, plain: true }),
      lens: finish('#040506', shine, { rough: 0.05, mirror: 1.6, plain: true }),
      lamp: lamp(LAMP),
      hose: finish('#B8792A', shine, { rough: 0.66, glow: 0.05 }),
      joint: finish('#2C2E33', shine, { rough: 0.48, metal: 0.85, mirror: 1.1 }),
      wire_a: finish('#8E2A22', shine, { rough: 0.6, glow: 0.08, plain: true }),
      wire_b: finish('#D8D2C4', shine, { rough: 0.6, glow: 0.05, plain: true }),
    });
  }
  return COMMON.get(shine);
}

// A copy of a model with every mesh painted: by its material's name, or as the shell. A node of
// several pieces (a body, a leg) is posed as one, so it is marked rigid: the owner's view draws
// its pieces gathered into a few meshes that go wherever it goes (still.js).
function dressed(source, paints, shell) {
  const frame = source.clone(true);
  frame.traverse((child) => {
    if (child.isMesh) child.material = paints[child.material.name] ?? shell;
    else if (child !== frame && child.children.some((piece) => piece.isMesh)) child.userData.rigid = true;
  });
  frame.updateMatrixWorld(true);
  return frame;
}

function named(frame, kind, name) {
  const found = frame.getObjectByName(name);
  if (!found) throw new Error('the ' + kind + ' model has no ' + name);
  return found;
}

function blend(a, b, share) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), share).getHexString();
}

// An astromech in its two colours: the painted shell and the panels on it. Its dome is bare
// metal, darker on a dark droid. Front is +z; it stands 1.09 before scaling. Gives back the
// nodes the crew poses: the body that leans about the shoulders, the dome that turns on it (as
// head), the outer legs and their feet (its right first), and the centre leg that comes out of
// the skirt; and, as own, the paints that are this droid's alone.
export function astromech(hull, accent, shine = HALL) {
  const source = model('astromech');
  const dark = new THREE.Color(hull).getHSL({}).l < 0.4;
  const shell = finish(hull, shine, { rough: 0.55, mirror: 0.7, glow: 0.035 });
  const paints = {
    ...common(shine),
    hull: shell,
    accent: finish(accent, shine, { rough: 0.36, metal: 0.4, mirror: 1, glow: 0.05 }),
    dome: finish(dark ? blend('#C6CACF', hull, 0.6) : '#C6CACF', shine, { rough: 0.34, metal: 1, mirror: 1.35 }),
  };
  const frame = dressed(source, paints, shell);
  const root = new THREE.Group();
  root.add(frame);
  const part = (name) => named(frame, 'astromech', name);
  const legs = ['right', 'left'].map((side) => ({ leg: part('leg_' + side), foot: part('foot_' + side) }));
  const centre = { leg: part('leg_centre'), foot: part('foot_centre') };
  const shoulder = legs[0].leg.position.y;
  centre.rest = centre.leg.position.y;
  centre.ankle = new THREE.Vector3().addVectors(centre.leg.position, centre.foot.position);  // from the shoulders, in the body's own frame
  centre.sole = shoulder + centre.ankle.y - new THREE.Box3().setFromObject(centre.foot).min.y;  // the sole under its ankle
  return { root, frame, head: part('dome'), body: part('body'), legs, centre, shoulder, reach: -legs[0].foot.position.y, own: [shell, paints.accent, paints.dome] };
}

// Stands an astromech between upright on two legs (lean 0) and rolling on three (lean 1): the
// body goes back about the shoulders, the outer legs trail and their feet stay flat, the whole
// droid comes down as the legs slope, and the centre leg comes out of the skirt until its foot
// is flat on the floor ahead. Gives back how far the droid has come down.
export function stance(droid, lean) {
  const { centre, shoulder, reach } = droid;
  const turn = LEAN * lean;
  const drop = reach * (1 - Math.cos(turn));
  droid.body.rotation.x = -turn;
  for (const { leg, foot } of droid.legs) {
    leg.rotation.x = turn;
    foot.rotation.x = -turn;
  }
  // How far out along the body's axis the centre ankle must be for its sole to meet the floor.
  const out = centre.ankle.y - (centre.sole - (shoulder - drop) - centre.ankle.z * Math.sin(turn)) / Math.cos(turn);
  centre.leg.position.y = centre.rest - out * lean + TUCK * (1 - lean);
  centre.leg.visible = lean > 0.02;
  centre.foot.rotation.x = turn;
  return drop;
}

// A protocol droid in its two colours: its plating, and the odd shin. painted makes the plating
// paint, not polished metal. Front is +z; it stands 1.75 before scaling. Gives back the nodes
// the crew poses: the torso that bows about the hips, the head, each leg's hip and knee and each
// arm's shoulder and elbow (its right first), where its hands hang under the elbows, and, as own,
// the paints that are this droid's alone.
export function protocol(plate, accent, painted = false, shine = HALL) {
  const source = model('protocol');
  const shell = painted
    ? finish(plate, shine, { rough: 0.45, mirror: 0.8, glow: 0.035 })
    : finish(plate, shine, { rough: 0.26, metal: 1, mirror: 1.45, glow: 0.05 });
  const paints = { ...common(shine), plate: shell, accent: finish(accent, shine, { rough: 0.3, metal: 1, mirror: 1.35, glow: 0.04 }) };
  const frame = dressed(source, paints, shell);
  const root = new THREE.Group();
  root.add(frame);
  const part = (name) => named(frame, 'protocol', name);
  const legs = ['right', 'left'].map((side) => ({ hip: part('leg_' + side), knee: part('shin_' + side) }));
  const arms = ['right', 'left'].map((side) => ({ shoulder: part('arm_' + side), elbow: part('forearm_' + side) }));
  const elbow = arms[1].elbow;
  const hand = new THREE.Box3().setFromObject(elbow).min.y - elbow.getWorldPosition(new THREE.Vector3()).y;
  return { root, frame, head: part('head'), torso: part('torso'), legs, arms, hand, hip: legs[0].hip.position.y, own: [shell, paints.accent] };
}
