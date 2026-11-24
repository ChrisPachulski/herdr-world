// The Halo's engines: the four concentric ring engines on the ring's trailing edge, the main
// engine's bell in its mounting ring at the end of the spine and the reaction-jet pipe either side
// of it, and how they all burn with what the ship is doing: dark and cold on the berth, the lift
// jets under the pods as it rises off the deck, the ring engines' cyan band and the main engine's
// long white flame as it flies.
//
// The ring engines are Hall thrusters at the size of a crewed craft (frames 15, 16): a dark nacelle
// astride the ring's trailing edge, faired forward into the ring; on its face, square to the flow,
// a dark rim with bolt tabs, a proud white ceramic ring, the channel sunk between it and the inner
// white ring, and the dark inner magnet round the centre pole with its hole; a hollow cathode on a
// bracket off the rim, on the outboard side. Firing, the channel glows as one continuous cyan band
// and throws a hollow cyan plume, and the cathode a small violet point. The main engine is the
// X-15's kind (frames 05, 06): a bell grown out of the boat-tail's riveted mounting ring, fluted
// inside with the tubes of its wall, an orange-red line just inside its lip, its outer skin
// heat-tinted straw to bronze to blue toward the exit; a small reaction-jet pipe stands off the
// flank either side. It burns a long white flame (frame 42). The lift jets are the pair of nozzles
// under the port, bottom and starboard pods (ring.js builds them and hands their exits over as
// parts.lift): as the ship rises each throws a short pale jet down, and the deck under the ring is
// washed with their light, fading as the ship climbs (frames 14, 43). Weathering: heat tint on
// every nozzle, soot on the ring's trailing skin round each ring engine and on the boat-tail ahead
// of the bell.
//
// No point lights: faces lit by their own emissive maps, additive sprites, and plumes drawn by a
// shader that stretches each one aft (or down) by how hard it burns. At rest every plume is folded
// into its nozzle and hidden, so it adds nothing to the hull's measured size.
//
// What this file gives (halo.js puts the hull together from it and the other outside parts):
//   outside(g, m, parts)            builds into g; returns { engines }, what motion lights
//   motion(t, parts, drive)         every frame the ship is boarded: the burn with drive.phase and drive.flight
//   thrust(drive)                   how hard the lift jets and the engines burn, 0 to 1 each
import { THREE, glow, canvasTex } from '../../../storyboard/rig.js';
import { PAL, surfaces, bar, pane, decal, superellipse, clamp, smooth, hash } from './kit.js';
import { AXIS, RING, RING_ENGINES, MAIN, STERN, PODS, section, round } from './plan.js';

const TAU = Math.PI * 2;
const SIDES = 12;                                   // round each ring engine
const BELL_SIDES = 18;                              // round the main engine's bell
const FLUTES = 32;                                  // round the bell's fluted inside: sixteen ridges
const CYAN = PAL.burn;                              // the ring engines' firing glow, #7FE3FF
const VIOLET = '#C7A6FF';                           // the cathode's spark (frame 15)
const WHITE = '#FFF3DE';                            // the main engine's flame
const JET = '#E4F4FF';                              // the lift jets

///////////////
// The shapes
///////////////

// The ring engine's nacelle, [r, z] from its blunt nose aft to the rim of its face; and its face,
// in pieces so each crease stays sharp: the rim sloping up to the outer ceramic ring and over its
// top, the channel's outer wall, its floor (the band that glows), its inner wall, and the inner
// ceramic ring's top running in over the magnet to the centre pole.
const E = RING_ENGINES;
const NACELLE = [[0, -4.06], [0.30, -4.12], [0.50, -4.31], [E.r, -4.58], [E.r, -5.22], [0.515, E.face]];
const FACE_PIECES = [
  [[0.515, E.face], [0.43, -5.395], [0.40, -5.39]],
  [[0.40, -5.39], [0.395, -5.29]],
  [[0.395, -5.29], [0.315, -5.29]],
  [[0.315, -5.29], [0.305, -5.39]],
  [[0.305, -5.39], [0.25, -5.385], [0, -5.37]],
];
// Where each piece runs on the face's drawing, as shares of its height from the top: the drawing
// is one strip from the rim (top) to the centre (bottom), each piece given its own band of it.
const FACE_BANDS = [[0, 0.30], [0.30, 0.40], [0.40, 0.52], [0.52, 0.62], [0.62, 1]];
// The rim's bolt tabs (six, the first half a step round from the cathode), and the cathode: off
// the rim on the outboard side, its orifice just aft of the face.
const TABS = { r: 0.485, count: 6, wide: 0.075, deep: 0.06, proud: 0.022 };
const CATHODE = { off: 0.64, r: 0.055, z0: -5.02, z1: -5.36 };

// The main engine's bell, [r, z]: its outer skin from inside the mounting ring out to the lip and
// the lip rolled over, then the orange-red band just inside it, the fluted wall down to the throat,
// and the injector plate across the throat.
const BELL = [[MAIN.throat, -6.30], [0.53, -6.95], [MAIN.exit, MAIN.end], [0.712, -7.585], [0.69, -7.598]];
const BAND = [[0.69, -7.598], [0.665, -7.53]];
const FLUTED = [[0.665, -7.53], [0.31, -6.56]];
const THROAT = [[0.31, -6.56], [0, -6.52]];
// The reaction-jet pipes: each stands off the flank on a strut, runs aft beside the bell, and ends
// in a small flared nozzle; `from` and `to` along z.
const PIPE = { from: -5.95, to: -6.98, r: 0.042, strut: -6.15 };

// The plumes as they burn hardest: how far they reach, and how wide they are where they leave the
// nozzle and at their far end.
const RING_PLUME = { long: 3.8, r0: 0.37, r1: 0.62 };
const MAIN_PLUME = { long: 7.5, r0: 0.62, r1: 1.15 };
const MAIN_CORE = { long: 2.6, r0: 0.46, r1: 0.16 };
const LIFT_PLUME = { long: 1.5, r0: 0.085, r1: 0.27 };
const WASH = { size: 13, z: RING.at[2], fade: 9 };  // the light on the deck: its width, its middle, the climb over which it fades

// A shape of revolution round an engine's own axis, parallel to the spine's, through [cx, cy]. Its
// section `profile` is [r, z] points run from the front aft and then in toward the middle, so its
// faces point outward (as kit.js loft has them); a point at r 0 closes it in a fan. `sides` round
// it; `wave` grows every other side by that share (flutes), and `flat` shades each face flat. uv
// runs round it (u) and down the profile by length, v from `v0` at its first point to `v1` at its
// last.
function spin(parent, profile, sides, material, cx, cy, { wave = 0, flat = false, v0 = 1, v1 = 0 } = {}) {
  const lengths = [0];
  for (let i = 1; i < profile.length; i += 1) lengths.push(lengths[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]));
  const total = lengths[lengths.length - 1];
  const position = [];
  const uv = [];
  const index = [];
  const rows = profile.map(([r, z], i) => {
    const v = v0 + ((v1 - v0) * lengths[i]) / total;
    const at = position.length / 3;
    if (r < 1e-6) {
      position.push(cx, cy, z);
      uv.push(0.5, v);
      return { at, fan: true };
    }
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const k = r * (1 + (j % 2 ? wave : 0));
      position.push(cx + k * Math.sin(a), cy + k * Math.cos(a), z);
      uv.push(j / sides, v);
    }
    return { at, fan: false };
  });
  for (let i = 0; i < rows.length - 1; i += 1) {
    const [p, q] = [rows[i], rows[i + 1]];
    for (let j = 0; j < sides; j += 1) {
      if (p.fan) index.push(p.at, q.at + j + 1, q.at + j);
      else if (q.fan) index.push(p.at + j, p.at + j + 1, q.at);
      else index.push(p.at + j, p.at + j + 1, q.at + j, p.at + j + 1, q.at + j + 1, q.at + j);
    }
  }
  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  if (flat) geometry = geometry.toNonIndexed();
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Everything that stands still, merged into one mesh a material so the engines cost a handful of
// draw calls: each mesh in `scratch` baked into `into`'s coordinates.
function bake(scratch, into, name) {
  scratch.updateMatrixWorld(true);
  const byMaterial = new Map();
  scratch.traverse((child) => {
    if (!child.isMesh) return;
    if (!byMaterial.has(child.material)) byMaterial.set(child.material, []);
    byMaterial.get(child.material).push(child);
  });
  const made = [];
  for (const [material, meshes] of byMaterial) {
    const position = [];
    const normal = [];
    const uv = [];
    const index = [];
    for (const mesh of meshes) {
      const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
      if (!geometry.attributes.normal) geometry.computeVertexNormals();
      const base = position.length / 3;
      const { position: p, normal: n, uv: t } = geometry.attributes;
      for (let i = 0; i < p.count; i += 1) {
        position.push(p.getX(i), p.getY(i), p.getZ(i));
        normal.push(n.getX(i), n.getY(i), n.getZ(i));
        uv.push(t ? t.getX(i) : 0, t ? t.getY(i) : 0);
      }
      if (geometry.index) for (const i of geometry.index.array) index.push(base + i);
      else for (let i = 0; i < p.count; i += 1) index.push(base + i);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${name}-${made.length}`;
    mesh.castShadow = !material.transparent;
    mesh.receiveShadow = !material.transparent;
    into.add(mesh);
    made.push(mesh);
  }
  return made;
}

///////////////
// The finishes
///////////////

// A band of heat tint across a drawing from y0 to y1: steel going straw, bronze, violet and blue,
// as stainless goes when it is run hot, and back toward grey at the hottest end.
function tint(pen, w, y0, y1, strength = 1) {
  const band = pen.createLinearGradient(0, y0, 0, y1);
  band.addColorStop(0, 'rgba(184, 155, 94, 0)');
  band.addColorStop(0.25, `rgba(184, 155, 94, ${0.55 * strength})`);
  band.addColorStop(0.5, `rgba(138, 106, 74, ${0.75 * strength})`);
  band.addColorStop(0.72, `rgba(96, 82, 128, ${0.7 * strength})`);
  band.addColorStop(0.9, `rgba(70, 96, 140, ${0.6 * strength})`);
  band.addColorStop(1, `rgba(90, 100, 112, ${0.5 * strength})`);
  pen.fillStyle = band;
  pen.fillRect(0, y0, w, y1 - y0);
}

// The ring engine's nacelle (u round, v from its nose at the top to its rim at the bottom): dark
// steel, a seam ring and its rivets where the fairing meets the barrel, six long seams with rivet
// rows, a service plate, and heat tint over the last third toward the face.
function nacelleSkin() {
  return canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = PAL.steel;
    pen.fillRect(0, 0, w, h);
    const nose = pen.createLinearGradient(0, 0, 0, h * 0.35);
    nose.addColorStop(0, 'rgba(20, 22, 26, 0.55)');
    nose.addColorStop(1, 'rgba(20, 22, 26, 0)');
    pen.fillStyle = nose;
    pen.fillRect(0, 0, w, h * 0.35);
    tint(pen, w, h * 0.62, h, 0.9);
    pen.lineWidth = 2;
    for (const y of [0.33, 0.62, 0.93]) {
      pen.strokeStyle = 'rgba(12, 14, 17, 0.8)';
      pen.beginPath();
      pen.moveTo(0, y * h);
      pen.lineTo(w, y * h);
      pen.stroke();
      pen.fillStyle = 'rgba(190, 196, 204, 0.55)';
      for (let x = 4; x < w; x += 12) pen.fillRect(x, y * h + 4, 3, 3);
    }
    for (let i = 0; i < 6; i += 1) {
      const x = ((i + 0.5) / 6) * w;
      pen.strokeStyle = 'rgba(12, 14, 17, 0.7)';
      pen.beginPath();
      pen.moveTo(x, h * 0.33);
      pen.lineTo(x, h * 0.93);
      pen.stroke();
      pen.fillStyle = 'rgba(190, 196, 204, 0.4)';
      for (let y = h * 0.36; y < h * 0.9; y += 10) pen.fillRect(x + 4, y, 3, 3);
    }
    pen.strokeStyle = 'rgba(160, 168, 176, 0.5)';
    pen.strokeRect(w * 0.18, h * 0.4, w * 0.12, h * 0.16);
    pen.fillStyle = 'rgba(14, 16, 18, 0.35)';
    for (let i = 0; i < 18; i += 1) pen.fillRect(hash(i + 3) * w, h * (0.9 + 0.08 * hash(i + 40)), 2 + 6 * hash(i + 9), h * 0.1);
  });
}

// The ring engine's face, one strip from the rim (top) to the centre (bottom), each piece in its
// band (FACE_BANDS): the dark rim with its bolt heads, the white outer ceramic ring, the channel
// dark between the walls, the inner ceramic ring, the dark magnet, the grey pole, its hole.
// `glowing` draws instead where the face shines when it fires: the channel's floor and the walls'
// feet.
function faceSkin(glowing = false) {
  return canvasTex(256, 512, (pen, w, h) => {
    const [rim, outer, floor, inner, middle] = FACE_BANDS.map(([a, b]) => [a * h, b * h]);
    if (glowing) {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, w, h);
      const wall = (y0, y1, up) => {
        const fade = pen.createLinearGradient(0, y0, 0, y1);
        fade.addColorStop(up ? 1 : 0, '#FFFFFF');
        fade.addColorStop(up ? 0 : 1, 'rgba(255, 255, 255, 0)');
        pen.fillStyle = fade;
        pen.fillRect(0, y0, w, y1 - y0);
      };
      wall(outer[0] + (outer[1] - outer[0]) * 0.3, outer[1], true);
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, floor[0], w, floor[1] - floor[0]);
      wall(inner[0], inner[0] + (inner[1] - inner[0]) * 0.7, false);
      return;
    }
    // The rim: dark, its bolt heads round it, sloping up to the outer ceramic ring.
    pen.fillStyle = '#2B2F35';
    pen.fillRect(0, rim[0], w, rim[1] - rim[0]);
    pen.fillStyle = 'rgba(200, 206, 214, 0.7)';
    for (let i = 0; i < 24; i += 1) pen.fillRect(((i + 0.25) / 24) * w, rim[0] + (rim[1] - rim[0]) * 0.22, 4, 6);
    pen.fillStyle = PAL.ceramic;
    pen.fillRect(0, rim[0] + (rim[1] - rim[0]) * 0.55, w, (rim[1] - rim[0]) * 0.45);
    // The outer wall, white going sooty toward the channel.
    const wall = pen.createLinearGradient(0, outer[0], 0, outer[1]);
    wall.addColorStop(0, PAL.ceramic);
    wall.addColorStop(1, '#8E8A82');
    pen.fillStyle = wall;
    pen.fillRect(0, outer[0], w, outer[1] - outer[0]);
    pen.fillStyle = '#17191C';
    pen.fillRect(0, floor[0], w, floor[1] - floor[0]);
    const back = pen.createLinearGradient(0, inner[0], 0, inner[1]);
    back.addColorStop(0, '#8E8A82');
    back.addColorStop(1, PAL.ceramic);
    pen.fillStyle = back;
    pen.fillRect(0, inner[0], w, inner[1] - inner[0]);
    // The middle, by radius: the inner ceramic ring's top to r 0.25, the magnet to 0.17, the pole
    // to 0.05, the hole.
    const span = middle[1] - middle[0];
    const at = (r) => middle[0] + span * (r <= 0.25 ? 0.16 + 0.84 * (1 - r / 0.25) : ((0.305 - r) / 0.055) * 0.16);
    pen.fillStyle = PAL.ceramic;
    pen.fillRect(0, middle[0], w, at(0.25) - middle[0]);
    pen.fillStyle = '#24272B';
    pen.fillRect(0, at(0.25), w, at(0.17) - at(0.25));
    pen.fillStyle = '#9EA4AB';
    pen.fillRect(0, at(0.17), w, at(0.11) - at(0.17));
    pen.fillStyle = '#C6CBD1';
    pen.fillRect(0, at(0.11), w, at(0.05) - at(0.11));
    pen.fillStyle = '#0B0C0E';
    pen.fillRect(0, at(0.05), w, h - at(0.05));
    pen.fillStyle = 'rgba(30, 32, 36, 0.8)';
    for (let i = 0; i < 8; i += 1) pen.fillRect(((i + 0.5) / 8) * w, at(0.14), 4, 4);
  });
}

// The bell's outside (u round, v from the mounting ring at the top to just inside the lip at the
// bottom): steel with hoops and the faint lines of its wall tubes, heat-tinted from the middle to
// the lip; the lip itself bare; the orange-red band inside it.
function bellSkin() {
  return canvasTex(512, 512, (pen, w, h) => {
    pen.fillStyle = '#5A5F66';
    pen.fillRect(0, 0, w, h);
    tint(pen, w, h * 0.12, h * 0.86, 1);
    pen.strokeStyle = 'rgba(30, 32, 36, 0.25)';
    pen.lineWidth = 1;
    for (let i = 0; i < 72; i += 1) {
      const x = (i / 72) * w;
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, h * 0.86);
      pen.stroke();
    }
    pen.fillStyle = 'rgba(24, 26, 30, 0.55)';
    for (const y of [0.18, 0.42, 0.66]) pen.fillRect(0, y * h, w, 5);
    pen.fillStyle = 'rgba(210, 214, 220, 0.45)';
    for (const y of [0.18, 0.42, 0.66]) for (let x = 6; x < w; x += 16) pen.fillRect(x, y * h - 4, 3, 3);
    pen.fillStyle = '#9AA0A8';
    pen.fillRect(0, h * 0.86, w, h * 0.06);
    pen.fillStyle = '#D9482C';
    pen.fillRect(0, h * 0.92, w, h * 0.08);
  });
}

// The bell's fluted inside (u round, v from the lip at the top to the throat at the bottom): the
// close rows of its bright wall tubes, each lit down its crown, bronzed toward the throat and
// sooted only at its very end (frame 05).
function flutedSkin() {
  return canvasTex(512, 256, (pen, w, h) => {
    pen.fillStyle = '#8A8E95';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 96; i += 1) {
      const x = (i / 96) * w;
      const tube = pen.createLinearGradient(x, 0, x + w / 96, 0);
      tube.addColorStop(0, 'rgba(34, 36, 40, 0.65)');
      tube.addColorStop(0.45, 'rgba(232, 234, 238, 0.8)');
      tube.addColorStop(1, 'rgba(34, 36, 40, 0.65)');
      pen.fillStyle = tube;
      pen.fillRect(x, 0, w / 96, h);
    }
    const deep = pen.createLinearGradient(0, 0, 0, h);
    deep.addColorStop(0, 'rgba(176, 132, 86, 0)');
    deep.addColorStop(0.55, 'rgba(176, 132, 86, 0.3)');
    deep.addColorStop(1, 'rgba(40, 32, 24, 0.55)');
    pen.fillStyle = deep;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#D9482C';
    pen.fillRect(0, 0, w, 6);
  });
}

// Soot: a dark stain that fades out at its edges, with streaks along the flow toward the bottom;
// `side` darkens it most in the middle across, where a nacelle stands, with a bronze edge of heat
// either side. Drawn where it lies only (a decal).
function sootSkin(side) {
  return canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (let i = 0; i < 60; i += 1) {
      const x = hash(i * 7 + (side ? 2 : 1)) * w;
      const across = side ? 1 - Math.abs(x / w - 0.5) * 2 : 1;
      const long = h * (0.35 + 0.6 * hash(i * 13 + 5));
      const a = (0.08 + 0.14 * hash(i * 3 + 11)) * (side ? 0.4 + 0.6 * across : 1);
      const streak = pen.createLinearGradient(0, h - long, 0, h);
      streak.addColorStop(0, 'rgba(26, 22, 18, 0)');
      streak.addColorStop(1, `rgba(26, 22, 18, ${a.toFixed(3)})`);
      pen.fillStyle = streak;
      pen.fillRect(x, h - long, 3 + 9 * hash(i * 5 + 2), long);
    }
    const base = pen.createLinearGradient(0, 0, 0, h);
    base.addColorStop(0, 'rgba(30, 24, 18, 0)');
    base.addColorStop(1, 'rgba(30, 24, 18, 0.5)');
    pen.fillStyle = base;
    pen.fillRect(0, 0, w, h);
    if (side) {
      const middle = pen.createLinearGradient(0, 0, w, 0);
      middle.addColorStop(0, 'rgba(118, 90, 60, 0)');
      middle.addColorStop(0.38, 'rgba(118, 90, 60, 0.35)');
      middle.addColorStop(0.5, 'rgba(40, 32, 26, 0.6)');
      middle.addColorStop(0.62, 'rgba(118, 90, 60, 0.35)');
      middle.addColorStop(1, 'rgba(118, 90, 60, 0)');
      pen.fillStyle = middle;
      pen.fillRect(0, 0, w, h);
    }
  });
}

// The glow ring laid over a face when it fires: a soft band at the channel's radius.
function annulus() {
  return canvasTex(256, 256, (pen, w, h) => {
    const c = w / 2;
    const ring = pen.createRadialGradient(c, c, 0, c, c, c);
    ring.addColorStop(0, 'rgba(255, 255, 255, 0)');
    ring.addColorStop(0.46, 'rgba(255, 255, 255, 0.05)');
    ring.addColorStop(0.62, 'rgba(255, 255, 255, 1)');
    ring.addColorStop(0.74, 'rgba(255, 255, 255, 0.7)');
    ring.addColorStop(0.86, 'rgba(255, 255, 255, 0.12)');
    ring.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = ring;
    pen.fillRect(0, 0, w, h);
  });
}

// The light of the lift jets on the deck: a bright spot under each of the three lift pods (as
// the sheet lies under the ring) and a pale wash spreading round them.
function washSkin() {
  return canvasTex(512, 512, (pen, w, h) => {
    const c = w / 2;
    const spread = pen.createRadialGradient(c, c, 0, c, c, c);
    spread.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    spread.addColorStop(0.55, 'rgba(255, 255, 255, 0.18)');
    spread.addColorStop(1, 'rgba(255, 255, 255, 0)');
    pen.fillStyle = spread;
    pen.fillRect(0, 0, w, h);
    const across = PODS.r / WASH.size;
    for (const x of [0.5 - across, 0.5, 0.5 + across]) {
      const spot = pen.createRadialGradient(x * w, c, 0, x * w, c, w * 0.14);
      spot.addColorStop(0, 'rgba(255, 255, 255, 1)');
      spot.addColorStop(0.35, 'rgba(255, 255, 255, 0.45)');
      spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pen.fillStyle = spot;
      pen.fillRect(0, 0, w, h);
    }
  });
}

let finished = null;
// The engines' own finishes: drawn skins over plain surfaces, made once and shared. What glows
// (the faces, the throat) and the plumes are made for each hull, so one ship's burn never lights
// another's.
function finishes() {
  if (finished) return finished;
  const mats = surfaces();
  const skinned = (map, rough, metal, flat = false) => new THREE.MeshStandardMaterial({ color: '#FFFFFF', map, roughness: rough, metalness: metal, flatShading: flat });
  const soot = (side) => decal(new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: sootSkin(side), roughness: 0.9, metalness: 0.1 }));
  finished = {
    nacelle: skinned(nacelleSkin(), 0.5, 0.6),
    bell: skinned(bellSkin(), 0.42, 0.7),
    fluted: skinned(flutedSkin(), 0.45, 0.3, true),
    face: faceSkin(),
    faceGlow: faceSkin(true),
    annulus: annulus(),
    wash: washSkin(),
    ringSoot: soot(true),
    tailSoot: soot(false),
    pipe: mats.steel,
    heat: mats.heat,
    tab: mats.lip,
    dark: mats.graphite,
  };
  return finished;
}

// An additive sheet drawn with `map`, out until the engines light it.
function sheen(map, color) {
  return new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide });
}

///////////////
// The plumes
///////////////

// Each plume is a cone of `sides` round its own axis, many to a draw: every point carries the
// nozzle's middle, its way round (spoke), the plume's widths, how far along the plume it lies and
// a share of the full reach (heat), and the shader lays it out aft, or down to the deck, as long
// as `reach` says. Its position attribute holds only the nozzle's middle, so a plume adds nothing
// to the hull's measured size; it is never culled, and hidden whenever it does not burn.
const plumeVertex = `
attribute vec3 centre;
attribute vec2 spoke;
attribute vec3 shape;
attribute float heat;
uniform float reach;
uniform float floorY;
varying float vAlong;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float along = shape.z;
  float r = mix(shape.x, shape.y, along);
#ifdef DOWN
  vec3 side = vec3(spoke.x, 0.0, spoke.y);
  vec3 p = centre + side * r + vec3(0.0, -along * heat * reach, 0.0);
  p.y = max(p.y, floorY);
#else
  vec3 side = vec3(spoke.x, spoke.y, 0.0);
  vec3 p = centre + side * r + vec3(0.0, 0.0, -along * heat * reach);
#endif
  vec4 seen = modelViewMatrix * vec4(p, 1.0);
  vAlong = along;
  vNormal = normalize(normalMatrix * side);
  vView = -seen.xyz;
  gl_Position = projectionMatrix * seen;
}`;
const plumeFragment = `
uniform vec3 edge;
uniform vec3 core;
uniform float level;
uniform float time;
uniform float hot;
varying float vAlong;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  float facing = abs(dot(normalize(vNormal), normalize(vView)));
  float body = pow(facing, 1.3);
  float tail = pow(1.0 - vAlong, 1.5);
  float flicker = 0.86 + 0.14 * sin(time * 47.0 + vAlong * 29.0) * sin(time * 31.0 - vAlong * 13.0);
  float a = level * body * tail * flicker;
  vec3 colour = mix(edge, core, clamp(hot * (1.0 - vAlong * 1.4), 0.0, 1.0));
  gl_FragColor = vec4(colour, clamp(a, 0.0, 1.0));
  #include <colorspace_fragment>
}`;

// Plumes from `nozzles` ([x, y, z] each, the middle of its exit) shaped by `shape` ({ long, r0,
// r1 }), with `sides` round each, edge and core `colours`; `down` lays them down the y axis
// instead of aft, `hot` is how much of the plume shows the core's colour.
function plumes(parent, nozzles, shape, sides, colours, { down = false, hot = 0.8 } = {}) {
  const centre = [];
  const spoke = [];
  const form = [];
  const heat = [];
  const index = [];
  for (const at of nozzles) {
    for (const along of [0, 1]) {
      const base = centre.length / 3;
      for (let j = 0; j < sides; j += 1) {
        const a = (j / sides) * TAU;
        centre.push(...at);
        spoke.push(Math.sin(a), Math.cos(a));
        form.push(shape.r0, shape.r1, along);
        heat.push(1);
      }
      if (along === 1) {
        const top = base - sides;
        for (let j = 0; j < sides; j += 1) {
          const k = (j + 1) % sides;
          index.push(top + j, top + k, base + j, top + k, base + k, base + j);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(centre, 3));
  geometry.setAttribute('centre', new THREE.Float32BufferAttribute(centre, 3));
  geometry.setAttribute('spoke', new THREE.Float32BufferAttribute(spoke, 2));
  geometry.setAttribute('shape', new THREE.Float32BufferAttribute(form, 3));
  geometry.setAttribute('heat', new THREE.Float32BufferAttribute(heat, 1));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      reach: { value: 0 },
      floorY: { value: -1e4 },
      level: { value: 0 },
      time: { value: 0 },
      hot: { value: hot },
      edge: { value: new THREE.Color(colours[0]) },
      core: { value: new THREE.Color(colours[1]) },
    },
    defines: down ? { DOWN: '' } : {},
    vertexShader: plumeVertex,
    fragmentShader: plumeFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.visible = false;
  mesh.userData.long = shape.long;
  parent.add(mesh);
  return mesh;
}

// A glow at `at` that is out until the engines light it, and folded back to `rest` (inside the
// hull) while it is out, so it adds nothing to the hull's measured size.
function spark(parent, color, size, at, rest = at) {
  const sprite = glow(parent, color, size, ...rest, 0);
  sprite.visible = false;
  sprite.userData = { size, at, rest };
  sprite.scale.setScalar(0.001);
  return sprite;
}

///////////////
// The weathering
///////////////

// The surfaces of the hull built so far that a stain can lie on: `only` when it is a mesh, or
// every mesh on show that is not landing gear or ground equipment.
function surfacesOf(g, only) {
  if (only?.isMesh) return [only];
  const list = [];
  g.traverse((child) => {
    if (!child.isMesh) return;
    for (let up = child; up && up !== g.parent; up = up.parent) if (!up.visible || up.userData.gear || up.userData.ground) return;
    list.push(child);
  });
  return list;
}

const caster = new THREE.Raycaster();
// The point on `meshes` met by a line from `from` toward `to` (hull coordinates), stood `lift`
// off the skin back toward `from`; or `fallback` when the line meets nothing.
function onSkin(g, meshes, from, to, lift, fallback) {
  const a = g.localToWorld(new THREE.Vector3(...from));
  const b = g.localToWorld(new THREE.Vector3(...to));
  const way = b.clone().sub(a);
  caster.set(a, way.clone().normalize());
  caster.far = way.length();
  const hit = caster.intersectObjects(meshes, false)[0];
  if (!hit) return fallback;
  const p = g.worldToLocal(hit.point.clone());
  return p.add(new THREE.Vector3(...from).sub(p).normalize().multiplyScalar(lift)).toArray();
}

// A stain through a grid of points on the skin (rows of [x, y, z]), uv across (u) and along (v,
// 1 at the first row). Its faces point outward when each row runs round toward port and the rows
// run aft, as kit.js loft has it.
function sheet(parent, rows, material) {
  const position = [];
  const uv = [];
  const index = [];
  const across = rows[0].length;
  rows.forEach((row, i) => row.forEach((p, j) => {
    position.push(...p);
    uv.push(j / (across - 1), 1 - i / (rows.length - 1));
  }));
  for (let i = 0; i < rows.length - 1; i += 1) {
    for (let j = 0; j < across - 1; j += 1) {
      const a = i * across + j;
      const c = a + across;
      index.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Soot on the ring's outer and inner skins round each ring engine, from just ahead of its nacelle
// to the trailing edge; and round the boat-tail, ahead of the bell's mounting ring.
function stains(g, scratch, parts, look) {
  g.updateMatrixWorld(true);
  const ring = surfacesOf(g, parts.ring);
  const zs = [-3.95, RING.trail + 0.02];
  const spread = [-0.30, -0.15, 0, 0.15, 0.30];
  for (const a of E.angles) {
    for (const outer of [true, false]) {
      // Each row runs round the ring toward port and the rows run aft, so the outer sheet faces
      // out; the inner one runs the other way round to face the axis.
      const way = outer ? spread : spread.slice().reverse();
      const rows = zs.map((z) => way.map((d) => {
        const b = a + d;
        const guess = round(b, RING.r + (outer ? 0.09 : -0.09), z);
        return outer
          ? onSkin(g, ring, round(b, RING.r + 1.6, z), [0, AXIS, z], 0.012, guess)
          : onSkin(g, ring, round(b, RING.r - 1.0, z), round(b, RING.r + 0.6, z), 0.012, guess);
      }));
      sheet(scratch, rows, look.ringSoot);
    }
  }
  const spine = surfacesOf(g, parts.spine);
  const AROUND = 16;
  const tail = [STERN.boat - 0.55, STERN.mount + 0.08].map((z) => {
    const [, w, cy, up, down, n] = section(z);
    return Array.from({ length: AROUND + 1 }, (_, j) => {
      const [x, y] = superellipse(w, up, down, n, (j / AROUND) * TAU);
      return onSkin(g, spine, [x * 3, cy + y * 3, z], [0, cy, z], 0.01, [x * 1.02, cy + y * 1.02, z]);
    });
  });
  sheet(scratch, tail, look.tailSoot);
}

///////////////
// Outside
///////////////

export function outside(g, m, parts = {}) {
  const look = finishes();
  // What glows is the hull's own: the faces' channels and the bell's throat.
  const face = new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: look.face, emissive: '#000000', emissiveMap: look.faceGlow, roughness: 0.75, metalness: 0.15 });
  const throat = new THREE.MeshStandardMaterial({ color: '#2A2C30', emissive: '#000000', roughness: 0.6, metalness: 0.5 });
  const scratch = new THREE.Group();

  // The soot, laid on the ring and the spine as they are built.
  stains(g, scratch, parts, look);

  // ---- the four ring engines ----
  const faces = [];
  const cathodes = [];
  for (const a of E.angles) {
    const [cx, cy] = round(a, E.at, 0);
    const out = [Math.sin(a), Math.cos(a)];       // outboard, away from the spine
    spin(scratch, NACELLE, SIDES, look.nacelle, cx, cy);
    FACE_PIECES.forEach((piece, i) => spin(scratch, piece, SIDES, face, cx, cy, { v0: 1 - FACE_BANDS[i][0], v1: 1 - FACE_BANDS[i][1] }));
    // Bolt tabs round the rim, each a small plate lapped over the rim's edge.
    for (let k = 0; k < TABS.count; k += 1) {
      const t = a + ((k + 0.5) / TABS.count) * TAU;
      const [sx, sy] = [Math.sin(t), Math.cos(t)];
      const [tx, ty] = [Math.cos(t), -Math.sin(t)];
      const at = (r, w, z) => [cx + sx * r + tx * w, cy + sy * r + ty * w, z];
      const [r0, r1, h] = [TABS.r - TABS.deep / 2, TABS.r + TABS.deep / 2, TABS.wide / 2];
      const z = E.face - 0.012 - TABS.proud;
      pane(scratch, [at(r0, -h, z), at(r1, -h, z), at(r1, h, z), at(r0, h, z)], look.tab, [cx, cy, z - 1]);
      pane(scratch, [at(r1, -h, z), at(r1 + 0.012, -h, E.face + 0.06), at(r1 + 0.012, h, E.face + 0.06), at(r1, h, z)], look.tab, [cx + sx * 2, cy + sy * 2, z]);
    }
    // The cathode: a short tube on a bracket off the outboard rim, its orifice facing aft.
    const [ox, oy] = [cx + out[0] * CATHODE.off, cy + out[1] * CATHODE.off];
    spin(scratch, [[CATHODE.r, CATHODE.z0], [CATHODE.r, CATHODE.z1], [0, CATHODE.z1 - 0.008]], 6, look.dark, ox, oy);
    bar(scratch, [cx + out[0] * 0.50, cy + out[1] * 0.50, -5.14], [ox - out[0] * 0.03, oy - out[1] * 0.03, -5.14], 0.07, 0.05, look.pipe);
    faces.push([cx, cy, E.face - 0.03]);
    cathodes.push([ox, oy, CATHODE.z1 - 0.04]);
  }

  // ---- the main engine and its reaction-jet pipes ----
  spin(scratch, BELL, BELL_SIDES, look.bell, 0, AXIS, { v0: 1, v1: 0.08 });
  spin(scratch, BAND, BELL_SIDES, look.bell, 0, AXIS, { v0: 0.07, v1: 0.0 });
  spin(scratch, FLUTED, FLUTES, look.fluted, 0, AXIS, { wave: 0.035, flat: true });
  spin(scratch, THROAT, 16, throat, 0, AXIS);
  for (const [px, py] of MAIN.pipes) {
    const side = Math.sign(px);
    spin(scratch, [[PIPE.r, PIPE.from], [PIPE.r, PIPE.to + 0.08]], 6, look.pipe, px, py);
    spin(scratch, [[PIPE.r * 1.5, -6.42], [PIPE.r * 1.5, -6.52]], 6, look.pipe, px, py);
    spin(scratch, [[PIPE.r * 1.05, PIPE.to + 0.09], [PIPE.r * 1.9, PIPE.to]], 6, look.heat, px, py);
    bar(scratch, [side * (section(PIPE.strut)[1] - 0.03), py, PIPE.strut], [px, py, PIPE.strut], 0.05, 0.12, look.pipe);
  }
  bake(scratch, g, 'halo-engines');

  // ---- what burns: the glow rings on the faces, the plumes, the sparks, the light on the deck ----
  const quads = new THREE.Group();
  const ringGlow = sheen(look.annulus, CYAN);
  for (const at of faces) {
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), ringGlow);
    quad.position.set(...at);
    quad.rotation.y = Math.PI;
    quads.add(quad);
  }
  const [rings] = bake(quads, g, 'halo-engines-glow');
  rings.visible = false;
  rings.renderOrder = 1;

  const flame = {
    ring: plumes(g, faces.map(([x, y]) => [x, y, E.face - 0.02]), RING_PLUME, 10, ['#2FA8FF', CYAN], { hot: 0.9 }),
    main: plumes(g, [[0, AXIS, MAIN.end - 0.04]], MAIN_PLUME, 14, ['#9FCBFF', WHITE], { hot: 1.0 }),
    core: plumes(g, [[0, AXIS, MAIN.end + 0.1]], MAIN_CORE, 12, ['#FFD9A0', '#FFFFFF'], { hot: 1.0 }),
  };
  // The lift jets' exits, as ring.js built them, or where they stand under the pods.
  const lift = liftExits(parts.lift);
  flame.lift = plumes(g, lift, LIFT_PLUME, 6, ['#8FC8FF', JET], { down: true, hot: 0.9 });
  const sparks = {
    faces: faces.map((at) => spark(g, CYAN, 1.9, [at[0], at[1], at[2] - 0.15])),
    cathodes: cathodes.map((at) => spark(g, VIOLET, 0.42, at)),
    exit: spark(g, WHITE, 2.8, [0, AXIS, MAIN.end - 0.3], [0, AXIS, MAIN.end + 0.3]),
    throat: spark(g, '#FFC890', 1.1, [0, AXIS, -6.75]),
    lift: lift.map((at) => spark(g, JET, 0.8, [at[0], at[1] - 0.06, at[2]])),
  };
  const wash = new THREE.Mesh(new THREE.PlaneGeometry(WASH.size, WASH.size), sheen(look.wash, '#FFE7C8'));
  wash.rotation.x = -Math.PI / 2;
  wash.position.set(0, RING.at[1] - PODS.r, WASH.z);
  wash.scale.setScalar(0.001);
  wash.visible = false;
  wash.renderOrder = 1;
  wash.name = 'halo-engines-wash';
  g.add(wash);

  return { engines: { root: g, face, throat, rings, flame, sparks, wash, deck: null } };
}

// Where the lift jets leave their nozzles: as given, or two under each lift pod.
function liftExits(given) {
  if (Array.isArray(given) && given.length) return given;
  const exits = [];
  for (const a of PODS.lift) {
    const [cx, cy] = round(a, PODS.r, 0);
    for (const dz of [0.40, -0.40]) exits.push([cx, cy - PODS.rad - 0.12, PODS.z + dz]);
  }
  return exits;
}

///////////////
// The burn
///////////////

// How hard each part of the engines burns with what the ship is doing, 0 to 1:
//   jets    the lift jets under the pods, in the hangar: from the moment it spools up on its
//           berth while it rises off the deck and clears it, and again as it settles home
//   burn    the ring engines and the main engine: lighting as it leaves the deck, flat out on the
//           way out and in, idling as it settles
// Both 0 when it is docked or drive.flight is 0.
export function thrust(drive = {}) {
  const phase = drive.phase ?? 'docked';
  const f = phase === 'docked' ? 0 : clamp(drive.flight ?? 0);
  if (f <= 0) return { jets: 0, burn: 0 };
  const hangar = (drive.outside ?? 'hangar') === 'hangar';
  if (phase === 'lift') return { jets: hangar ? smooth(f / 0.12) * (1 - smooth((f - 0.6) / 0.3)) : 0, burn: f * smooth((f - 0.35) / 0.45) };
  if (phase === 'land') return { jets: hangar ? smooth(f / 0.08) : 0, burn: 0.3 * f };
  return { jets: 0, burn: f };
}

const here = new THREE.Vector3();
const black = new THREE.Color('#000000');
const cyan = new THREE.Color(CYAN);
const hotWhite = new THREE.Color('#FFE2B8');

// Light a sprite to `k` of its full size and brightness, or put it out.
function shine(sprite, k, flicker = 1) {
  const on = k > 0.005;
  sprite.visible = on;
  sprite.material.opacity = on ? Math.min(1, k * flicker) : 0;
  sprite.scale.setScalar(on ? sprite.userData.size * (0.55 + 0.45 * k) : 0.001);
  sprite.position.fromArray(on ? sprite.userData.at : sprite.userData.rest);
}

// Burn a plume at `k`, reaching `reach` metres.
function burn(mesh, k, t, reach) {
  const on = k > 0.005;
  mesh.visible = on;
  const u = mesh.material.uniforms;
  u.level.value = on ? k : 0;
  u.reach.value = on ? reach : 0;
  u.time.value = t;
}

export function motion(t, parts, drive = {}) {
  const e = parts?.engines;
  if (!e) return;
  const { jets, burn: level } = thrust(drive);
  // How high the hull stands over its berth: the deck is where it stood docked.
  e.root.getWorldPosition(here);
  if (e.deck === null || (drive.phase ?? 'docked') === 'docked') e.deck = here.y;
  const rise = Math.max(0, here.y - e.deck);
  const flick = 0.9 + 0.1 * Math.sin(t * 37) * Math.sin(t * 23 + 1.3);

  // The ring engines: the channel's band, the glow ring over it, the plume, the cathode's spark.
  e.face.emissive.copy(black).lerp(cyan, Math.min(1, level * 1.2));
  e.face.emissiveIntensity = 0.3 + 0.9 * level;
  e.rings.visible = level > 0.005;
  e.rings.material.opacity = Math.min(1, level * 1.1 * flick);
  burn(e.flame.ring, level, t, RING_PLUME.long * (0.35 + 0.65 * level));
  for (const sprite of e.sparks.faces) shine(sprite, level * 0.85, flick);
  for (const sprite of e.sparks.cathodes) shine(sprite, level, 0.8 + 0.2 * Math.sin(t * 61));

  // The main engine: the throat white-hot, the long flame and its bright core.
  e.throat.emissive.copy(black).lerp(hotWhite, level);
  e.throat.emissiveIntensity = 0.5 + 1.5 * level;
  burn(e.flame.main, level, t, MAIN_PLUME.long * (0.3 + 0.7 * level));
  burn(e.flame.core, level, t, MAIN_CORE.long * (0.5 + 0.5 * level));
  shine(e.sparks.exit, level, flick);
  shine(e.sparks.throat, level * 0.9, flick);

  // The lift jets, down to the deck and no further, and their light on it, fading as it climbs.
  burn(e.flame.lift, jets, t, LIFT_PLUME.long * (0.55 + 0.45 * jets));
  e.flame.lift.material.uniforms.floorY.value = 0.03 - rise;
  for (const sprite of e.sparks.lift) shine(sprite, jets, flick);
  const wash = jets * (1 - smooth(rise / WASH.fade));
  e.wash.visible = wash > 0.005;
  e.wash.material.opacity = wash * 0.8 * flick;
  e.wash.position.y = e.wash.visible ? 0.03 - rise : RING.at[1] - PODS.r;
  e.wash.scale.setScalar(e.wash.visible ? 1 + rise * 0.06 : 0.001);
}
