// An opening on space itself: a ceiling, a dome or a whole gallery of the TARDIS that shows, live, the
// space round the hangar or, out in a system, that system, with neither the hall nor the box in it.
// The room makes the call here; world/outside.js does the drawing, from what the call leaves on the
// mesh (userData.outside 'space').
//
//   const { uniforms, light } = openOnSpace(mesh, { centre });
import { THREE } from '../../../storyboard/rig.js';

// Which way up space hangs over the ship's rooms, the same in all of them. They are nowhere in
// particular, so it is ours to say. When the giant is highest over the hangar it stands toward `over`
// ([x, z]), its upper edge `top` radians up, and the axis everything wheels on leans `roll` off the
// level, so that it rises on one side, passes high over the rooms and sets on the other; and the sun, the
// moons and the other worlds go the same way, so there is something to see whichever way one looks. A world
// so near that it fills much of the sky, as from an orbit, has its edge only `limb` up: its curve
// stands behind the walls and space over it.
export const HUNG = { over: [1, -0.1], top: 1.03, limb: 0.66, roll: -0.7 };

// Open `mesh` on space: at every pixel it covers it shows the space round the hangar or, out in a
// system, that system, live, as the owner's eye would see it there, with neither the hall nor the
// ship in it. Its shape is never seen, only what it shows, so it may face any way and go all round.
//   centre   the point of the room ([x, y, z]) that lies where the ship does
//   seen     (eye) => whether the opening can be seen at all from a point of the room; nothing is
//            drawn for it from where it cannot
//   all      true for an opening that goes all round, so the whole view is drawn without working
//            out which part of it is covered
//   rim      how high the walls stand round it (radians over the level) as its light is reckoned
//   round    true where a shader looks space up by direction (SPACE_LOOK's spaceFrom): only then is the
//            picture of it all round drawn
//   hung     its own way up, in place of HUNG
// Any number of rooms may; what is drawn is drawn once a frame for all that are in sight.
//
// Returns { light, uniforms }, kept as space moves for as long as the room is drawn:
//   light    what falls in, in the room's coordinates: `sun` (a Vector4: the way to it, and how much
//            of it shows, 0 to 1), `sunTint`, `body` (the way to the middle of what shows of the world
//            the ship is by, and how strongly it shines), `bodyTint`, `wide.value` (the tangent of half
//            the angle that fills)
//   uniforms the same for a shader, and space itself to be looked up: see SPACE_LOOK
export function openOnSpace(mesh, { centre = [0, 1.7, 0], seen = null, all = false, rim = 0.35, round = false, hung = HUNG } = {}) {
  const light = { sun: new THREE.Vector4(0, 1, 0, 0), sunTint: new THREE.Color('#FFD9A8'), body: new THREE.Vector4(0, 1, 0, 0.5), bodyTint: new THREE.Color('#8FB6EA'), wide: { value: 0.23 } };
  const uniforms = {
    spaceSun: { value: light.sun },
    spaceSunTint: { value: light.sunTint },
    spaceBody: { value: light.body },
    spaceBodyTint: { value: light.bodyTint },
    spaceBodyWide: light.wide,
    spaceRound: { value: null },
    spaceTurn: { value: new THREE.Matrix3() },
    spacePicture: { value: null },
    spaceSize: { value: new THREE.Vector2(1, 1) },
  };
  mesh.userData.outside = 'space';
  mesh.userData.space = { centre, seen, all, rim, round, hung, light, uniforms };
  return { light, uniforms };
}

// For a shader given those uniforms: `spaceFrom(way, blur)` is the light that comes from the way
// `way`, any length, in the room's coordinates, for water and metal to mirror and crystal to bend; `blur`
// is 0 for sharp to 1 for all of it run together. It is linear light, not toned: add it to a
// lit material's own (outgoingLight), or tone it. `spaceAt(pixel)` is the picture behind a pixel
// (gl_FragCoord.xy, bent as one likes) at full sharpness, toned and in the page's own colours: put it
// out as it is, from a material with toneMapped false.
export const SPACE_LOOK = `
uniform samplerCube spaceRound;
uniform mat3 spaceTurn;
uniform sampler2D spacePicture;
uniform vec2 spaceSize;
vec3 spaceFrom( vec3 way, float blur ) { return textureLod( spaceRound, spaceTurn * way, clamp( blur, 0.0, 1.0 ) * log2( float( textureSize( spaceRound, 0 ).x ) ) ).rgb; }
vec3 spaceAt( vec2 pixel ) { return texture2D( spacePicture, clamp( pixel / spaceSize, 0.0, 1.0 ) ).rgb; }
`;
