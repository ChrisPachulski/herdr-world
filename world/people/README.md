# The pilots

A pilot stands by each ship that holds a space with a session, while the ship is home on its
berth (pilots.js). Every pilot is a copy of one figure, `pilot.glb` in this folder, read once by
three's own reader (figure.js). Any figure that meets what follows works with no change to the
code: replace `pilot.glb` and reload. `node --test world/people/people.test.mjs` checks the
file in this folder against it.

## What a pilot file must be

- **One .glb** (glTF 2.0, binary), everything inside it. Plain glTF: no Draco, Meshopt or KTX2
  compression, since the page carries no decoder for them. A generator that compresses must be
  asked not to, or the file written again uncompressed (Blender reads and writes both).
- **Metres, at true size.** A person 1.6 to 2.0 m to the top of the head or helmet, standing on
  y = 0, +y up, facing +z (glTF's own axes). The page scales every pilot by the hall's measure,
  2.3 / 1.7 (the hall is built to an eye 2.3 m up, as the droids' SCALE in crew.js says), so a
  1.85 m figure stands 2.5 m in the hall beside the owner's 2.3 m eye.
- **One skinned mesh**, at most two materials. Each material is a draw and a bone texture for
  every pilot out, and there may be 32.
- **A humanoid skeleton with the Mixamo bone names**: Hips, Spine, Spine1, Spine2, Neck, Head,
  LeftShoulder, LeftArm, LeftForeArm, LeftHand, the same on the right, LeftUpLeg, LeftLeg,
  LeftFoot, LeftToeBase and the same on the right. A `mixamorig` prefix (`mixamorig:Hips`,
  `mixamorigHips`, `mixamorig1_Hips`) is taken off as the file is read. More bones (fingers,
  HeadTop_End) are welcome and left alone.
- **Clips**, by these names (any case), each a loop whose last pose meets its first:
  - `idle`: standing at ease, breathing, a little weight shift.
  - `walk`: **in place**. The hips do not travel; each planted foot goes back under the body at
    one steady speed. The page measures that speed from LeftFoot and RightFoot as the file is
    read (figure.js gait, a foot counting as planted within 4 mm of its lowest) and moves the
    pilot at exactly it, times the hall's measure; the clip plays faster or slower as the pilot
    speeds up and slows down. A planted foot must not drift more than a centimetre over the
    floor at that speed (the test checks it). Without a walk clip a pilot stands where it is
    put.
  - `look`: standing and looking up and about at a ship.
  - `work`: busy with the hands before the chest, as at a panel.
  - `beckon`: facing ahead and waving someone over with one hand.
  A missing `look`, `work` or `beckon` is played as `idle`.
- **7,000 to 20,000 triangles.**
- **Textures**: none needed. At most one base colour map and one normal map, 1024 by 1024 each,
  PNG or JPEG inside the file.
- **Up to 3 MB.** The stand-in is 0.6 MB, most of it its clips sampled every thirtieth of a second.
- **No state colour** anywhere on it: nothing red, amber or green that glows, and no lamp. A
  pilot is scenery; the ship's banner says what its sessions are doing.
- **A licence that lets the repository publish it**, CC0 or as free, with where it came from
  written beside it. No film's character and no real person.

Clips are bound to bones by name, so one figure's clips play on another **only if both have the
same rest pose and bone axes**, as two figures from the same auto-rigger do. A figure from
anywhere else brings its own clips. Where a file came from (an image-to-3D generator and an
auto-rigger, Blender, a hand) does not matter to the reader.

## The stand-in

`pilot.glb` is a plain figure in an olive flight suit and a white helmet with a dark visor,
made here from simple shapes by `pilot.py` (12,980 triangles, 22 bones, two materials, the five
clips). It is this repository's own work under its licence, so it needs no other. Its walk is
worked out with each leg reaching for its foot, so a planted foot goes back at exactly 0.92 m a
second (1.25 m a second in the hall). To build it again:

    Blender --background --factory-startup --python world/people/pilot.py

## Cost

Each pilot is a copy of the read figure that shares its geometry, materials and clips and owns
only its bones and an animation mixer. Pilots cast no shadow (the deck's shadows are drawn only
when a bay changes, so whatever moves carries a dark disc instead, as the droids do), and the
curved glass shows them as it shows the droids: drawn by themselves in its pass, never gathered,
never cut finer (gather.js and mirror.js leave skinned meshes so). They come and go with the
crew's graphics setting: out at medium, high and ultra, not at low; `?pilots=0` leaves them out
to compare.
