// What every file of the Naboo royal starship shares: its materials, inside and out, as The Phantom
// Menace shows them (a hull of hand-polished royal chromium; a pale, spotless main hold of smooth
// ivory panels, brushed grey deck and gold trim; a cool, pale, softly lit throne room; a cockpit of
// pale grey plating ruled with panel lines, a pale console, dark leather seats and a dark and silver
// floor, as the set was built), the chrome's reflections, the pieces many small parts are gathered
// into so each room draws in a few calls, the painters for the cockpit's screens and the walls, how
// a display shows the sessions of a space, and the blink of a tell-tale while a session waits on
// the owner.
import { THREE, std, basic, canvasTex, text } from '../../../storyboard/rig.js';
import { palette, smoothed, wear } from '../../../storyboard/shipkit.js';

const TAU = Math.PI * 2;

// A fixed scatter: the same number every time for the same i.
export function hash(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

///////////////
// Colours
///////////////

// The hull outside, as the ship file paints it: mirror chrome, no markings anywhere.
export const HULL = {
  hull: '#EEF1F5',
  plate: '#D3D8DF',
  dark: '#4C5159',
  accent: '#C9A55A',
  chrome: '#D8DCE1',
  satin: '#C9CFD7',
  visor: '#0B1219',
  iron: '#3F444B',
};

export const HULL_PAINT = { hull: HULL.hull, plate: HULL.plate, dark: HULL.dark, rough: 0.05, metal: 1 };

let nozzle = null;
export function nozzleFace() {
  return nozzle ??= canvasTex(64, 64, (pen, w, h) => {
    const r = w / 2;
    const ring = pen.createRadialGradient(r, h / 2, 0, r, h / 2, r);
    ring.addColorStop(0, '#121C33');
    ring.addColorStop(0.7, '#17264A');
    ring.addColorStop(0.79, '#305FD4');
    ring.addColorStop(0.88, '#A4CDFF');
    ring.addColorStop(0.96, '#82A8FE');
    ring.addColorStop(1, '#203F98');
    pen.fillStyle = ring;
    pen.fillRect(0, 0, w, h);
  });
}

// The lamps of the inside: the warm lamp at the ramp's head, the hold's cool ceiling lamps, the
// droid bay, the hyperdrive's glow, the throne room's light pillars and its hologram, the cockpit's
// overhead lamp and dash glow, and the lift car's lamp.
export const LAMPS = {
  ramp: '#FFF1D2',
  ceiling: '#F7F3EA',
  bay: '#BFE6FF',
  hyperdrive: '#9FD8FF',
  sconce: '#EEF1FA',
  holo: '#5AA8FF',
  overhead: '#FFE6C4',
  dash: '#7FE3FF',
  car: '#FFF1D2',
  strip: '#FFF4D8',
};

///////////////
// Chrome
///////////////

// What the chrome reflects: a painted hall, lamps overhead, a pale horizon, a dark floor.
let hall = null;
export function surroundings() {
  if (hall) return hall;
  hall = canvasTex(512, 256, (pen, w, h) => {
    const sky = pen.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1A1F26');
    sky.addColorStop(0.2, '#4A535E');
    sky.addColorStop(0.44, '#8C96A2');
    sky.addColorStop(0.5, '#E6ECF1');
    sky.addColorStop(0.52, '#3A4048');
    sky.addColorStop(0.72, '#1E2228');
    sky.addColorStop(1, '#0C0E11');
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = '#FFFFFF';
    for (let i = 0; i < 8; i += 1) {
      pen.fillRect(i * (w / 8) + 10, h * 0.15, w / 8 - 20, 5);
      pen.fillRect(i * (w / 8) + 28, h * 0.3, w / 8 - 56, 3);
    }
    pen.fillStyle = 'rgba(255, 255, 255, 0.55)';
    for (let i = 0; i < 16; i += 1) pen.fillRect(i * (w / 16) + 6, h * 0.42, 4, h * 0.07);
  });
  hall.mapping = THREE.EquirectangularReflectionMapping;
  return hall;
}

// A polished metal that shows the hall in it.
export function mirror(color, rough, metal, o = {}) {
  const material = std(color, { rough, metal, flat: false, side: o.side });
  material.envMap = surroundings();
  material.envMapIntensity = o.shine ?? 1.1;
  return material;
}

// Whether a scene's background is a daylit sky: a plain colour bright enough to be day, not the
// black of space or a hangar's dark.
function daylit(background) {
  if (!background?.isColor) return false;
  return 0.2126 * background.r + 0.7152 * background.g + 0.0722 * background.b > 0.25;
}

// The land and sky round a climbing ship, as only its chrome sees them: a great sphere drawn from
// inside, the sky's own colour overhead whitening to a bright horizon, and below it the dark green
// and olive hills of Naboo, darker straight down. One sphere, made once, tinted by the scene's sky.
let land = null;
const WHITE = new THREE.Color('#FFFFFF');
function horizon(sky) {
  if (!land) {
    const paint = canvasTex(512, 256, (pen, w, h) => {
      const fall = pen.createLinearGradient(0, 0, 0, h);
      fall.addColorStop(0, '#C8D0DA');
      fall.addColorStop(0.47, '#FFFFFF');
      fall.addColorStop(0.5, '#857F68');
      fall.addColorStop(0.56, '#655D4D');
      fall.addColorStop(0.75, '#443C35');
      fall.addColorStop(1, '#302D2E');
      pen.fillStyle = fall;
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 42; i += 1) {
        const x = hash(i * 5 + 1) * w;
        const y = h * (0.12 + 0.32 * hash(i * 5 + 2));
        const r = 8 + 42 * hash(i * 5 + 3);
        const haze = pen.createRadialGradient(x, y, 0, x, y, r);
        haze.addColorStop(0, 'rgba(255, 250, 244, 0.57)');
        haze.addColorStop(1, 'rgba(255, 250, 244, 0)');
        pen.fillStyle = haze;
        pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      for (let i = 0; i < 3; i += 1) {
        pen.beginPath();
        pen.moveTo(0, h * (0.51 + i * 0.056));
        for (let x = 0; x <= w; x += 8) {
          pen.lineTo(x, h * (0.51 + i * 0.056) + 6 * Math.sin(2 * Math.PI * x / w * (i + 3) + i));
        }
        pen.lineTo(w, h);
        pen.lineTo(0, h);
        pen.fillStyle = 'rgba(48, 45, 39, 0.17)';
        pen.fill();
      }
    });
    const glow = new THREE.MeshBasicMaterial({ map: paint, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false });
    land = new THREE.Mesh(new THREE.SphereGeometry(1500, 24, 16), glow);
    land.renderOrder = -10;
  }
  land.material.color.copy(sky).lerp(WHITE, 0.15);
  return land;
}

// What the hull's chrome shows: the scene it stands in, caught in a cube from a point in the hull
// (`centre`, in the group's coordinates) with the hull itself left out: the hangar's deck, walls and
// lamps on the berth, sky and ground on the climb, black space and its planet in orbit. It is caught
// on the first picture the hull is drawn in and every `every` pictures after; until then the
// materials keep the painted hall. Hang what this returns on one mesh of the hull as its
// onBeforeRender, with the material that mesh draws in as `watch`.
//
// The cube is caught a step a frame, so no frame is held up by it: the first time a scene is caught
// (and again with the land round it), the programs it is drawn with into the cube (untoned, in
// linear colour, so every material needs a program of its own for it) are compiled a few
// milliseconds' worth at a time and off the page's thread where the browser can
// (renderer.compileAsync), as storyboard/wear/probe.js does for a room; then one face of the cube a
// frame; then, the first time only, the hull's materials compiled with the cube in them before it is
// swapped in (set in place at once, they would compile on the frame they are next drawn).
export function liveSurroundings(g, materials, watch, centre, every = 90) {
  const target = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const camera = new THREE.CubeCamera(0.3, 6000, target);
  const spot = new THREE.Vector3();
  const compiled = new WeakMap();                     // scene -> Set of 'land' / 'bare' it is compiled for
  let count = 0;
  let busy = false;
  let swapped = false;
  let background;
  let stage;
  let view = null;
  const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  // Each step's milliseconds, for the line logged once the cube is first in.
  const steps = [];
  const tick = (name, t) => { if (!swapped) steps.push([name, performance.now() - t]); };
  const some = (list) => ({ traverse: (fn) => list.forEach(fn), traverseVisible: () => {} });
  const firstUse = async (renderer, list) => {
    const programs = new Set();
    for (const m of list) for (const program of renderer.properties.get(m).programs?.values() ?? []) programs.add(program);
    let until = 0;
    for (const program of programs) {
      if (performance.now() > until) {
        await frame();
        until = performance.now() + 4;
      }
      program.getUniforms();
    }
  };
  // The scene as the cube sees it: the hull hidden, the land round the point where the sky is daylit.
  const stand = (renderer, scene) => {
    const shown = g.visible;
    g.visible = false;
    g.localToWorld(spot.set(...centre));
    camera.position.copy(spot);
    camera.updateMatrixWorld();
    if (camera.coordinateSystem !== renderer.coordinateSystem) {
      camera.coordinateSystem = renderer.coordinateSystem;
      camera.updateCoordinateSystem();
    }
    // Under a daylit sky the cube also catches the land the ship climbs from: dark green hills
    // below a bright horizon, so the belly goes dark olive-bronze and the back carries the sky (frame 10).
    const land = daylit(scene.background) ? horizon(scene.background) : null;
    if (land) {
      land.position.copy(spot);
      land.updateMatrixWorld();
      scene.add(land);
    }
    return () => {
      if (land) scene.remove(land);
      g.visible = shown;
    };
  };
  const capture = async (renderer, scene) => {
    // The programs for the cube, a slice a frame, the cube's target bound and the scene stood as the
    // cube sees it while they are made; each slice's ready before the next is begun.
    const kind = daylit(scene.background) ? 'land' : 'bare';
    const known = compiled.get(scene) ?? new Set();
    compiled.set(scene, known);
    if (!known.has(kind)) {
      // What is shown, but the hull; one of each material on a like geometry (more would only look
      // up the same program).
      const things = [];
      const hull = new Set();
      const seen = new Set();
      g.traverse((o) => hull.add(o));
      scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite) || hull.has(o)) return;
        const key = [o.type, ...[o.material].flat().map((m) => m?.id), ...Object.keys(o.geometry?.attributes ?? {}), ...Object.keys(o.geometry?.morphAttributes ?? {})].join();
        if (seen.has(key)) return;
        seen.add(key);
        things.push(o);
      });
      if (kind === 'land') things.push(horizon(scene.background));
      for (let i = 0; i < things.length;) {
        await frame();
        const until = performance.now() + 4;
        const slice = [];
        while (i < things.length && (performance.now() < until || !slice.length) && slice.length < 12) slice.push(things[i++]);
        const t = performance.now();
        const back = stand(renderer, scene);
        const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
        let made;
        try {
          renderer.setRenderTarget(target, 0);
          made = renderer.compileAsync(some(slice), camera.children[0], scene);
        } finally {
          renderer.setRenderTarget(...was);
          back();
        }
        tick('compile', t);
        await made;
      }
      // Each program first used (its uniforms looked up, three's onFirstUse), a slice a frame.
      await firstUse(renderer, things.flatMap((o) => [o.material].flat()));
      known.add(kind);
    }
    // The cube, a face a frame, the shadows as the page last drew them; mipmaps made with the last.
    for (let face = 0; face < 6; face += 1) {
      await frame();
      const t = performance.now();
      const back = stand(renderer, scene);
      const shadows = renderer.shadowMap.autoUpdate;
      const xr = renderer.xr.enabled;
      const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel()];
      const mipmaps = target.texture.mipmapsAutoUpdate;
      try {
        renderer.shadowMap.autoUpdate = false;
        renderer.xr.enabled = false;
        if (face < 5) target.texture.mipmapsAutoUpdate = false;
        renderer.setRenderTarget(target, face, 0);
        if (renderer.state.buffers.depth.getReversed() && renderer.autoClear === false) renderer.clearDepth();
        renderer.render(scene, camera.children[face]);
      } finally {
        target.texture.mipmapsAutoUpdate = mipmaps;
        renderer.setRenderTarget(...was);
        renderer.xr.enabled = xr;
        renderer.shadowMap.autoUpdate = shadows;
        back();
      }
      tick('face', t);
    }
    target.texture.needsPMREMUpdate = true;
    if (swapped) return;
    // The hull's materials with the cube in them, compiled for the page while they still show the
    // painted hall: each is given the cube only while compileAsync makes its program, which three
    // keeps for the material, so the swap after finds it made.
    await frame();
    const meshes = [];
    g.traverse((o) => { if (o.isMesh && materials.includes(o.material)) meshes.push(o); });
    const kept = materials.map((m) => [m, m.envMap]);
    let made;
    const t = performance.now();
    try {
      for (const m of materials) m.envMap = target.texture;
      made = renderer.compileAsync(some(meshes), view, scene);
    } finally {
      for (const [m, envMap] of kept) m.envMap = envMap;
    }
    tick('hull compile', t);
    await made;
    await firstUse(renderer, materials);
    await frame();
    const t2 = performance.now();
    for (const m of materials) {
      if (m.envMap === target.texture) continue;
      m.envMap = target.texture;
      m.envMapIntensity *= 1.8;
      m.needsUpdate = true;
    }
    tick('swap', t2);
    swapped = true;
    const [name, ms] = steps.reduce((a, b) => (b[1] > a[1] ? b : a));
    console.info(`naboo cube: first caught over ${steps.length} steps, the longest ${ms.toFixed(1)} ms (${name}), programs ${renderer.info.programs?.length}`);
  };
  // The cube is caught after the picture being drawn is finished, never in the middle of it, and
  // only from a picture drawn straight to the screen.
  return (renderer, scene, eye, geometry, material) => {
    if (busy || material !== watch || !scene?.isScene || renderer.getRenderTarget() !== null) return;
    if (stage === scene && background === scene.background && count++ % every !== 0) return;
    stage = scene;
    background = scene.background;
    view = eye;
    count = count || 1;
    busy = true;
    capture(renderer, scene).catch((error) => console.error('FAILED: the Naboo\'s chrome did not catch its surroundings.', error)).finally(() => { busy = false; });
  };
}

///////////////
// Batching
///////////////

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

// A heap of triangles for one material, made into one mesh at the end.
export function bin() {
  return { position: [], normal: [], uv: [] };
}

// One flat piece through four corners, turned to face `facing`; normals per corner if given, for a
// surface that curves on.
export function quad(into, corners, facing, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]], normals = null) {
  const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
  const order = dot(n, facing) >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
  for (const k of order) {
    into.position.push(...corners[k]);
    into.normal.push(...(normals ? normals[k] : dot(n, facing) >= 0 ? n : [-n[0], -n[1], -n[2]]));
    into.uv.push(...uvs[k]);
  }
}

// How far a box of half sizes `half` is eased at its edges: a slim part by a third of its half
// thickness, a stout one by two centimetres at most; a sliver or a stud stays a plain box.
function easeOf(half) {
  const thin = Math.min(...half);
  return thin < 0.006 || Math.max(...half) < 0.03 ? 0 : Math.min(0.02, thin * 0.36);
}

// A box about `c` with its three axes, half sizes along them, and which faces to leave off
// ('+u', '-u', '+v', '-v', '+w', '-w'). Its edges are eased inside those sizes and carry the normals
// of the faces they join, so the light rolls round them; an edge of a face left off stays square,
// since the box stands against something there.
export function block(into, c, axes, half, skip = []) {
  const dirs = axes.map(unit);
  const ease = easeOf(half);
  const off = (d, s) => skip.includes(`${s > 0 ? '+' : '-'}${'uvw'[d]}`);
  const normal = (d, s) => dirs[d].map((x) => x * s);
  // The corner of face `d` nearest the box's corner `signs`, drawn in from the eased edges round it.
  const corner = (d, signs) => {
    const along = signs.map((s, k) => s * (half[k] - (k === d || off(k, s) ? 0 : ease)));
    return [0, 1, 2].map((k) => c[k] + along[0] * dirs[0][k] + along[1] * dirs[1][k] + along[2] * dirs[2][k]);
  };
  const faces = [
    [0, 1, [[1, -1, -1], [1, 1, -1], [1, 1, 1], [1, -1, 1]]],
    [0, -1, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]]],
    [1, 1, [[-1, 1, -1], [-1, 1, 1], [1, 1, 1], [1, 1, -1]]],
    [1, -1, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]]],
    [2, 1, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]]],
    [2, -1, [[-1, -1, -1], [-1, 1, -1], [1, 1, -1], [1, -1, -1]]],
  ];
  for (const [d, s, corners] of faces) if (!off(d, s)) quad(into, corners.map((signs) => corner(d, signs)), normal(d, s));
  if (!ease) return;
  // The twelve edges, then the eight corners.
  const sum = (a, b) => a.map((x, k) => x + b[k]);
  for (const [d, e] of [[0, 1], [1, 2], [2, 0]]) {
    for (const s of [-1, 1]) {
      for (const r of [-1, 1]) {
        if (off(d, s) || off(e, r)) continue;
        const end = (g) => [0, 1, 2].map((k) => (k === d ? s : k === e ? r : g));
        const [a, b] = [normal(d, s), normal(e, r)];
        quad(into, [corner(d, end(-1)), corner(d, end(1)), corner(e, end(1)), corner(e, end(-1))], sum(a, b), undefined, [a, a, b, b]);
      }
    }
  }
  for (const i of [-1, 1]) {
    for (const j of [-1, 1]) {
      for (const k of [-1, 1]) {
        const signs = [i, j, k];
        if (signs.some((s, d) => off(d, s))) continue;
        const points = signs.map((_, d) => corner(d, signs));
        const normals = signs.map((s, d) => normal(d, s));
        const out = sum(sum(normals[0], normals[1]), normals[2]);
        const order = dot(cross(sub(points[1], points[0]), sub(points[2], points[0])), out) >= 0 ? [0, 1, 2] : [0, 2, 1];
        for (const d of order) {
          into.position.push(...points[d]);
          into.normal.push(...normals[d]);
          into.uv.push(0, 0);
        }
      }
    }
  }
}

// The same, square to the room: a box `w` by `h` by `d` about [x, y, z].
export const cube = (into, w, h, d, x, y, z, skip = []) => block(into, [x, y, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [w / 2, h / 2, d / 2], skip);

// A round rod from a to b, with `asked` faces, or more where it is thick enough for them to show; one
// of four or fewer is a wire or a bar, and stays so.
export function rod(into, a, b, radius, asked = 6) {
  const sides = asked <= 4 ? asked : Math.max(asked, radius >= 0.08 ? 24 : radius >= 0.03 ? 16 : radius >= 0.012 ? 12 : 8);
  const axis = unit(sub(b, a));
  const side = unit(Math.abs(axis[1]) > 0.9 ? cross(axis, [1, 0, 0]) : cross(axis, [0, 1, 0]));
  const up = cross(side, axis);
  for (let k = 0; k < sides; k += 1) {
    const ring = [k, k + 1].map((i) => {
      const t = (i / sides) * TAU;
      return [0, 1, 2].map((d) => Math.cos(t) * side[d] + Math.sin(t) * up[d]);
    });
    const corners = [
      [0, 1, 2].map((d) => a[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[0][d] * radius),
      [0, 1, 2].map((d) => b[d] + ring[1][d] * radius),
      [0, 1, 2].map((d) => a[d] + ring[1][d] * radius),
    ];
    quad(into, corners, unit([0, 1, 2].map((d) => ring[0][d] + ring[1][d])), undefined, [ring[0], ring[0], ring[1], ring[1]]);
  }
}

// A shape's corners shaded smooth: where faces meet at less than `crease` the corners they share
// take the mean of their normals, so a rolled edge reads as rolled; sharper edges keep theirs.
export function soften(geometry, crease = 50) {
  const p = geometry.attributes.position.array;
  const n = geometry.attributes.normal.array;
  const faces = new Float32Array(n.length);
  for (let i = 0; i < p.length; i += 9) {
    const e = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
    const f = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
    const c = unit(cross(e, f));
    for (let k = 0; k < 3; k += 1) faces.set(c, i + k * 3);
  }
  const shared = new Map();
  const keyOf = (i) => `${Math.round(p[i] * 1e4)},${Math.round(p[i + 1] * 1e4)},${Math.round(p[i + 2] * 1e4)}`;
  for (let i = 0; i < p.length; i += 3) {
    const key = keyOf(i);
    if (!shared.has(key)) shared.set(key, []);
    shared.get(key).push(i);
  }
  const least = Math.cos((crease * Math.PI) / 180);
  for (const list of shared.values()) {
    for (const i of list) {
      const own = [faces[i], faces[i + 1], faces[i + 2]];
      const sum = [0, 0, 0];
      for (const j of list) {
        const other = [faces[j], faces[j + 1], faces[j + 2]];
        if (dot(own, other) >= least) for (let d = 0; d < 3; d += 1) sum[d] += other[d];
      }
      n.set(unit(sum), i);
    }
  }
  geometry.attributes.normal.needsUpdate = true;
  return geometry;
}

// The normals of a heap where flat pieces run on into each other at less than `crease` radians, as
// round a lining, an arch or a lathed foot: shared, so the curve is lit as a curve. A piece that was
// given normals of its own keeps them, and so does a corner sharper than that.
function flowing(geometry, crease = 0.6) {
  const at = geometry.attributes.position.array;
  const given = geometry.attributes.normal.array;
  const shared = smoothed(new THREE.BufferGeometry().setAttribute('position', geometry.attributes.position), crease).attributes.normal.array;
  for (let i = 0; i < at.length; i += 9) {
    const point = (k) => [at[i + k], at[i + k + 1], at[i + k + 2]];
    const face = unit(cross(sub(point(3), point(0)), sub(point(6), point(0))));
    for (let k = i; k < i + 9; k += 3) {
      if (face[0] * given[k] + face[1] * given[k + 1] + face[2] * given[k + 2] < 0.9999) continue;
      for (let d = 0; d < 3; d += 1) given[k + d] = shared[k + d];
    }
  }
}

// One mesh of everything put in `into`, or null when nothing was, drawn by the normals its parts
// carry. A material marked metrePlate has its flat faces mapped in room metres, so a panel texture
// keeps one scale on every part.
export function mesh(parent, into, material, name = '') {
  if (!into.position.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(into.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(into.normal, 3));
  if (material.userData.metrePlate) {
    const uvs = into.uv;
    for (let i = 0; i < into.position.length / 3; i += 1) {
      const j = i * 3;
      // Each triangle whole from the one side, so none is stretched between two round an eased edge.
      const first = j - (j % 9);
      const [nx, ny, nz] = [0, 1, 2].map((d) => Math.abs(into.normal[first + d] + into.normal[first + 3 + d] + into.normal[first + 6 + d]));
      const flat = ny > Math.max(nx, nz);
      uvs[i * 2] = into.position[j + (nx > nz && !flat ? 2 : 0)];
      uvs[i * 2 + 1] = into.position[j + (flat ? 2 : 1)];
    }
  }
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(into.uv, 2));
  geometry.computeBoundingSphere();
  if (material.isMeshStandardMaterial) {
    flowing(geometry);
    material.flatShading = false;
  }
  const made = new THREE.Mesh(geometry, material);
  made.name = name;
  parent.add(made);
  return made;
}

// An unseen box round a small control, so it is easier to point at: a key, a lever, a seat.
const REACH = new THREE.BoxGeometry(1, 1, 1);
const UNSEEN = new THREE.MeshBasicMaterial({ visible: false });
export function hitBox(parent, name, w, h, d, x, y, z, turn = 0) {
  const made = new THREE.Mesh(REACH, UNSEEN);
  made.scale.set(w, h, d);
  made.position.set(x, y, z);
  made.rotation.y = turn;
  made.name = name;
  parent.add(made);
  return made;
}

// A seat's blocks: its back, its cushion and its arms round a gap where the seated eye is, so the
// eye is over the floor though the feet cannot walk into the seat. `at` is [x, z] of the eye;
// `back` is +1 when the seat's back is toward +z (it faces aft), -1 when toward -z.
export const seatBlocks = ([x, z], wide = 0.6, back = -1) => [
  { at: [x, z + back * 0.2], half: [wide / 2 + 0.1, 0.15] },
  { at: [x, z - back * 0.195], half: [wide / 2 + 0.1, 0.145] },
  { at: [x - wide / 2 + 0.03, z], half: [0.15, 0.07] },
  { at: [x + wide / 2 - 0.03, z], half: [0.15, 0.07] },
];

///////////////
// Painters
///////////////

// A material drawn on a canvas and repeated; `metre` maps it in room metres (see mesh above).
export function painted(draw, size, o = {}) {
  const map = canvasTex(size[0], size[1], draw);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = std(o.color ?? '#FFFFFF', { rough: o.rough ?? 0.75, metal: o.metal ?? 0.2, flat: false, side: o.side });
  material.map = map;
  if (o.metre) material.userData.metrePlate = true;
  return material;
}

// One metre of the hold's walls: ivory panels with pale seams round them and a fine inset line.
export function ivoryPanel(pen, w, h, base = '#E6E1D6', seam = '#D2C9B8') {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = seam;
  pen.fillRect(0, 0, w, 3);
  pen.fillRect(0, 0, 3, h);
  pen.strokeStyle = 'rgba(210, 201, 184, 0.7)';
  pen.lineWidth = 1.5;
  pen.strokeRect(w * 0.1, h * 0.1, w * 0.8, h * 0.8);
  pen.fillStyle = 'rgba(255, 255, 255, 0.35)';
  pen.fillRect(0, 3, w, 1);
}

// One metre of the hold's deck: brushed grey plate, its grain running along the ship, and seams.
export function brushedDeck(pen, w, h, base = '#A2A7AE') {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  // A fine grain along the plate, the left half's mirrored in the right, so one plate meets the
  // next without a step in it and the repeat does not show.
  for (let i = 0; i < 48; i += 1) {
    const x = (w / 2) * hash(i + 9);
    pen.fillStyle = i % 2 ? 'rgba(255, 255, 255, 0.05)' : 'rgba(40, 44, 50, 0.04)';
    pen.fillRect(x, 0, 1 + (i % 3 === 0 ? 1 : 0), h);
    pen.fillRect(w - 1 - x, 0, 1 + (i % 3 === 0 ? 1 : 0), h);
  }
  // A soft sheen across the middle of the plate, as polished plate holds the light.
  const sheen = pen.createLinearGradient(0, 0, w, 0);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
  // A fine seam round the plate.
  pen.fillStyle = 'rgba(70, 74, 80, 0.4)';
  pen.fillRect(0, 0, w, 1);
  pen.fillRect(0, 0, 1, h);
}

// One metre of a smooth curved wall panel: pale, lighter down its middle and shading softly toward
// its edges as a panel bowed toward the room would, a fine seam between it and the next. No inset
// frames: the royal ship's walls are seamless and soft-edged.
export function smoothPanel(pen, w, h, base = '#E9E6DF', seam = 'rgba(150, 146, 136, 0.55)') {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  const bow = pen.createLinearGradient(0, 0, w, 0);
  bow.addColorStop(0, 'rgba(120, 116, 108, 0.16)');
  bow.addColorStop(0.18, 'rgba(255, 255, 255, 0.04)');
  bow.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
  bow.addColorStop(0.82, 'rgba(255, 255, 255, 0.04)');
  bow.addColorStop(1, 'rgba(120, 116, 108, 0.16)');
  pen.fillStyle = bow;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = seam;
  pen.fillRect(0, 0, Math.max(1, w * 0.012), h);
}

// One metre of the cockpit's plating, as the set has it: pale grey plates, square and cut on the
// slant, with small inset plates and fasteners. Each seam is a fine groove, its shadowed lip
// above and its lit lip below, each plate a shade of its own and darkening a little toward its
// seams, so the plates read as plates (the relief itself is in platingRelief).
const PLATES = [[0, 0, 0.55, 0, 0.55, 0.42, 0, 0.42], [0.55, 0, 1, 0, 1, 0.12, 0.55, 0.42], [0.55, 0.42, 1, 0.12, 1, 0.74, 0.55, 0.74], [0.55, 0.74, 1, 0.74, 1, 1, 0.55, 1], [0, 0.42, 0.55, 0.42, 0.55, 1, 0.3, 1], [0, 0.42, 0.3, 1, 0, 1]];
const SEAMS = [[0, 0, 1, 0], [0, 0, 0, 1], [0, 0.42, 0.55, 0.42], [0.55, 0.42, 1, 0.12], [0.55, 0, 0.55, 1], [0.55, 0.74, 1, 0.74], [0, 0.42, 0.3, 1]];
const INSETS = [[0.08, 0.08, 0.3, 0.2], [0.66, 0.82, 0.24, 0.1]];
const FASTENERS = [[0.12, 0.5], [0.45, 0.5], [0.62, 0.3], [0.92, 0.3], [0.62, 0.95], [0.92, 0.95]];
function outline(pen, w, h, corners) {
  pen.beginPath();
  for (let i = 0; i < corners.length; i += 2) pen[i ? 'lineTo' : 'moveTo'](corners[i] * w, corners[i + 1] * h);
  pen.closePath();
}
export function plating(pen, w, h) {
  pen.fillStyle = '#CACDD1';
  pen.fillRect(0, 0, w, h);
  PLATES.forEach((corners, i) => {
    outline(pen, w, h, corners);
    pen.fillStyle = `rgba(${i % 2 ? '255, 255, 255' : '90, 96, 104'}, ${0.04 + 0.03 * (i % 3)})`;
    pen.fill();
  });
  const ruled = (offset, color, width) => {
    pen.strokeStyle = color;
    pen.lineWidth = width;
    pen.beginPath();
    for (const [x0, y0, x1, y1] of SEAMS) {
      pen.moveTo(x0 * w, y0 * h + offset);
      pen.lineTo(x1 * w, y1 * h + offset);
    }
    pen.stroke();
  };
  ruled(0, 'rgba(110, 116, 124, 0.35)', Math.max(4, w * 0.02));
  ruled(-1, 'rgba(70, 75, 82, 0.55)', Math.max(1.5, w * 0.006));
  ruled(1.5, 'rgba(255, 255, 255, 0.5)', Math.max(1, w * 0.004));
  for (const [x, y, iw, ih] of INSETS) {
    pen.fillStyle = 'rgba(255, 255, 255, 0.12)';
    pen.fillRect(x * w, y * h, iw * w, ih * h);
    pen.strokeStyle = 'rgba(80, 85, 92, 0.35)';
    pen.lineWidth = 1;
    pen.strokeRect(x * w, y * h, iw * w, ih * h);
    pen.fillStyle = 'rgba(255, 255, 255, 0.45)';
    pen.fillRect(x * w, (y + ih) * h, iw * w, 1);
  }
  for (const [x, y] of FASTENERS) {
    pen.fillStyle = 'rgba(70, 75, 82, 0.45)';
    pen.fillRect(w * x - 2, h * y - 2, 4, 4);
    pen.fillStyle = 'rgba(255, 255, 255, 0.5)';
    pen.fillRect(w * x - 1, h * y + 2, 3, 1);
  }
}

// The plating's relief, for its bump map: the plates level, each seam a groove, the inset plates
// standing a little proud and the fasteners sunk.
export function platingRelief(pen, w, h) {
  pen.fillStyle = '#B4B4B4';
  pen.fillRect(0, 0, w, h);
  for (const [width, shade] of [[Math.max(6, w * 0.024), '#8C8C8C'], [Math.max(2, w * 0.008), '#3C3C3C']]) {
    pen.strokeStyle = shade;
    pen.lineWidth = width;
    pen.beginPath();
    for (const [x0, y0, x1, y1] of SEAMS) {
      pen.moveTo(x0 * w, y0 * h);
      pen.lineTo(x1 * w, y1 * h);
    }
    pen.stroke();
  }
  pen.fillStyle = '#D2D2D2';
  for (const [x, y, iw, ih] of INSETS) pen.fillRect(x * w, y * h, iw * w, ih * h);
  pen.fillStyle = '#5A5A5A';
  for (const [x, y] of FASTENERS) pen.fillRect(w * x - 2, h * y - 2, 4, 4);
}

// One metre of the cockpit's floor, as the set has it: polished dark grey with broad silver bands
// and fine silver seams between the plates, a soft sheen across the dark.
export function blackSilver(pen, w, h) {
  pen.fillStyle = '#5E6269';
  pen.fillRect(0, 0, w, h);
  const sheen = pen.createLinearGradient(0, 0, w * 0.6, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.06)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w * 0.6, h);
  pen.fillStyle = '#B3B8BF';
  pen.fillRect(w * 0.62, 0, w * 0.26, h);
  pen.fillStyle = 'rgba(205, 210, 216, 0.6)';
  pen.fillRect(0, 0, w, Math.max(1, h * 0.008));
  pen.fillRect(0, 0, Math.max(1, w * 0.008), h);
  pen.fillStyle = 'rgba(70, 74, 80, 0.5)';
  pen.fillRect(w * 0.6, 0, Math.max(1, w * 0.008), h);
  pen.fillRect(w * 0.9, 0, Math.max(1, w * 0.008), h);
}

// The ramp well's side walls, one metre square: pale panels, a gold rail line a hand's height
// above the tread and a lit strip under the ceiling are laid on as geometry; this is the panel.
export const wellPanel = (pen, w, h) => ivoryPanel(pen, w, h, '#ECE5D7', '#D6CCBA');

///////////////
// The cockpit's screens (drawn at 360 ppm)
///////////////

export const DISPLAY = { back: '#05101A', ink: '#7FE3FF', gold: '#E8C46A', frame: '#B8964A', red: '#FF4B3E' };

function frame(pen, w, h) {
  pen.fillStyle = DISPLAY.back;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = DISPLAY.frame;
  pen.lineWidth = Math.max(2, h * 0.025);
  pen.strokeRect(h * 0.03, h * 0.03, w - h * 0.06, h - h * 0.06);
}

// The pilot's scope: range rings and contacts on the left, heading and speed on the right.
export function scope(pen, w, h) {
  frame(pen, w, h);
  const cx = h * 0.52;
  const cy = h * 0.5;
  const r = h * 0.4;
  pen.strokeStyle = 'rgba(127, 227, 255, 0.55)';
  pen.lineWidth = 2;
  for (const k of [1, 0.66, 0.33]) {
    pen.beginPath();
    pen.arc(cx, cy, r * k, 0, TAU);
    pen.stroke();
  }
  pen.beginPath();
  pen.moveTo(cx - r, cy);
  pen.lineTo(cx + r, cy);
  pen.moveTo(cx, cy - r);
  pen.lineTo(cx, cy + r);
  pen.stroke();
  pen.fillStyle = '#FFD27A';
  for (const [dx, dy] of [[0.3, -0.45], [-0.55, 0.2], [0.62, 0.38]]) pen.fillRect(cx + dx * r - 3, cy + dy * r - 3, 6, 6);
  const left = h * 1.05;
  pen.fillStyle = '#0D2232';
  pen.fillRect(left, h * 0.14, w - left - h * 0.08, h * 0.3);
  pen.fillStyle = DISPLAY.ink;
  for (let i = 0; i < 9; i += 1) pen.fillRect(left + 6 + i * ((w - left - h * 0.14) / 9), h * (i % 2 ? 0.34 : 0.3), 2, h * (i % 2 ? 0.06 : 0.1));
  text(pen, 'HDG 274', left + 4, h * 0.62, { font: `700 ${Math.round(h * 0.13)}px ${FACE}`, color: '#DCEFF8', track: '2px' });
  text(pen, 'SUB 0.00', left + 4, h * 0.82, { font: `600 ${Math.round(h * 0.1)}px ${FACE}`, color: DISPLAY.gold, track: '2px' });
}

// The middle screen: the ship seen from above, and the power to each engine and the hyperdrive.
export function plan(pen, w, h) {
  frame(pen, w, h);
  const mx = w * 0.5;
  const top = h * 0.12;
  const len = h * 0.56;
  const at = (x, z) => [mx + x * (len / 26.3), top + (13.9 - z) * (len / 26.3)];
  pen.strokeStyle = DISPLAY.gold;
  pen.lineWidth = 2;
  pen.beginPath();
  for (const [z, x] of [[13.9, 0], [9, 1.5], [4, 2.36], [0, 2.5], [-4, 2.16], [-8, 1.33], [-12.4, 0], [-8, -1.33], [-4, -2.16], [0, -2.5], [4, -2.36], [9, -1.5], [13.9, 0]]) pen.lineTo(...at(x, z));
  pen.stroke();
  for (const side of [-1, 1]) {
    pen.beginPath();
    for (const [z, x] of [[3.2, 1.6], [-2.6, 6.2], [-6.9, 6.2], [-6.0, 1.6]]) pen.lineTo(...at(side * x, z));
    pen.stroke();
    pen.beginPath();
    pen.moveTo(...at(side * 6.2, 2.6));
    pen.lineTo(...at(side * 6.8, -4.2));
    pen.lineTo(...at(side * 6.2, -11.0));
    pen.lineTo(...at(side * 5.6, -4.2));
    pen.closePath();
    pen.stroke();
  }
  for (const [i, fill, color] of [[0, 0.82, DISPLAY.ink], [1, 0.8, DISPLAY.ink], [2, 0.64, '#FFD27A']]) {
    const y = h * (0.74 + i * 0.075);
    pen.fillStyle = '#12202C';
    pen.fillRect(w * 0.12, y, w * 0.76, h * 0.045);
    pen.fillStyle = color;
    pen.fillRect(w * 0.12, y, w * 0.76 * fill, h * 0.045);
  }
}

// The co-pilot's screen: the deflector shield fore and aft, and the comms band.
export function shield(pen, w, h) {
  frame(pen, w, h);
  for (const [cx, sweep, label] of [[0.24, 1.7, 'FORE'], [0.58, 1.55, 'AFT']]) {
    pen.strokeStyle = '#1A3346';
    pen.lineWidth = h * 0.07;
    pen.beginPath();
    pen.arc(w * cx, h * 0.52, h * 0.27, Math.PI * 0.75, Math.PI * 2.25);
    pen.stroke();
    pen.strokeStyle = DISPLAY.ink;
    pen.beginPath();
    pen.arc(w * cx, h * 0.52, h * 0.27, Math.PI * 0.75, Math.PI * sweep);
    pen.stroke();
    text(pen, label, w * cx, h * 0.6, { font: `700 ${Math.round(h * 0.1)}px ${FACE}`, color: '#DCEFF8', align: 'center', track: '2px' });
  }
  pen.fillStyle = DISPLAY.gold;
  for (let i = 0; i < 5; i += 1) pen.fillRect(w * 0.78, h * (0.2 + i * 0.13), w * (0.06 + (i % 3) * 0.04), h * 0.07);
}

// The comms trace.
export function wave(pen, w, h) {
  frame(pen, w, h);
  pen.strokeStyle = '#6DFFC4';
  pen.lineWidth = 2;
  pen.beginPath();
  for (let i = 0; i <= 40; i += 1) pen.lineTo(w * (0.08 + i * 0.021), h * (0.5 + Math.sin(i * 0.8) * 0.22 * Math.cos(i * 0.17)));
  pen.stroke();
}

// Three round gauges in gold bezels: cabin pressure, temperature and the hull's own heat.
export function gauges(pen, w, h) {
  pen.fillStyle = '#1B1E22';
  pen.fillRect(0, 0, w, h);
  for (const [i, sweep] of [[0, 1.55], [1, 1.9], [2, 1.35]]) {
    const cx = w * (0.18 + i * 0.32);
    const cy = h * 0.5;
    const r = h * 0.36;
    pen.fillStyle = DISPLAY.back;
    pen.beginPath();
    pen.arc(cx, cy, r, 0, TAU);
    pen.fill();
    pen.strokeStyle = '#C9A55A';
    pen.lineWidth = Math.max(2, h * 0.05);
    pen.stroke();
    pen.strokeStyle = '#FFD27A';
    pen.lineWidth = Math.max(2, h * 0.03);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.cos(Math.PI * sweep) * r * 0.8, cy + Math.sin(Math.PI * sweep) * r * 0.8);
    pen.stroke();
  }
}

// A quiet panel of engraved lines, in the corner where the list of sessions is drawn.
export function quiet(pen, w, h) {
  pen.fillStyle = '#2A2D31';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(184, 150, 74, 0.35)';
  pen.lineWidth = 2;
  for (let i = 1; i < 6; i += 1) {
    pen.beginPath();
    pen.arc(w * 0.5, h * 1.6, h * (0.7 + i * 0.16), Math.PI * 1.15, Math.PI * 1.85);
    pen.stroke();
  }
}

// The radar sweep that turns over the pilot's scope.
export function beam(pen, w, h) {
  pen.clearRect(0, 0, w, h);
  for (let k = 0; k < 12; k += 1) {
    pen.fillStyle = `rgba(127, 227, 255, ${0.42 * (1 - k / 12)})`;
    pen.beginPath();
    pen.moveTo(w / 2, h / 2);
    pen.arc(w / 2, h / 2, w / 2, -k * 0.07, -(k + 1) * 0.07, true);
    pen.closePath();
    pen.fill();
  }
}

///////////////
// The materials of the inside, made once and shared by every file
///////////////

// The deck's plates are two metres square: the painted plate spread over two of the room's metres.
const plates = (material) => {
  material.map.repeat.set(0.5, 0.5);
  return material;
};

let shared = null;
export function surfaces() {
  if (shared) return shared;
  shared = {
    // The ramp's well and the main hold: pale, cool, polished.
    wall: painted(smoothPanel, [128, 128], { rough: 0.5, metal: 0.05, metre: true }),
    well: painted(wellPanel, [128, 128], { rough: 0.55, metal: 0.05, metre: true }),
    cove: std('#EEE9DF', { rough: 0.6, metal: 0.05 }),
    // The hold's coves and ceiling: the same ivory.
    holdCove: std('#EEE9DF', { rough: 0.6, metal: 0.05 }),
    seam: std('#D2C9B8', { rough: 0.6, metal: 0.05 }),
    deck: plates(painted(brushedDeck, [256, 256], { rough: 0.3, metal: 0.2, metre: true })),
    runner: plates(painted((pen, w, h) => brushedDeck(pen, w, h, '#B6BBC1'), [256, 256], { rough: 0.3, metal: 0.2, metre: true })),
    // The hold's wall panels, standing proud of the wall, each one bowed toward the room.
    wallPanel: painted((pen, w, h) => smoothPanel(pen, w, h, '#E9E4D9', 'rgba(0, 0, 0, 0)'), [128, 128], { rough: 0.5, metal: 0.05 }),
    tread: std('#CFCCC5', { rough: 0.6, metal: 0.1 }),
    gold: std('#C9A55A', { rough: 0.35, metal: 0.7 }),
    rail: std('#B6BCC4', { rough: 0.3, metal: 0.5 }),
    plinth: std('#4C5159', { rough: 0.5, metal: 0.3 }),
    cushion: std('#3E4C66', { rough: 0.9 }),
    station: std('#C4C7CC', { rough: 0.45, metal: 0.2 }),
    cases: std('#6E2A2A', { rough: 0.6, metal: 0.1 }),
    strip: basic(LAMPS.strip),
    telltale: basic('#FFB627'),
    // Chrome inside, one material for every rail, collar and lever that shines.
    chrome: mirror('#DDE1E6', 0.12, 1),
    // The throne room: cool, pale and softly lit, in the same clean language as the rest.
    throneWall: painted((pen, w, h) => smoothPanel(pen, w, h, '#E6E6E2', 'rgba(140, 144, 150, 0.5)'), [128, 128], { rough: 0.45, metal: 0.05, metre: true }),
    throneFloor: std('#B9BCC0', { rough: 0.35, metal: 0.1 }),
    upholstery: std('#4F5D70', { rough: 0.85 }),
    // The Queen's seat: its pale frame and its padded blue, shaded smooth.
    throneFrame: std('#E3E1DB', { rough: 0.32, metal: 0.08, flat: false }),
    throneCushion: std('#4A5872', { rough: 0.78, flat: false }),
    dais: std('#DADAD6', { rough: 0.4, metal: 0.05 }),
    pad: std('#1B1E22', { rough: 0.35, metal: 0.4 }),
    // The cockpit.
    lining: std('#C4C7CC', { rough: 0.45, metal: 0.2 }),
    panel: std('#8F9399', { rough: 0.5, metal: 0.25 }),
    dash: std('#3C4046', { rough: 0.55, metal: 0.2 }),
    console: std('#B7BBC1', { rough: 0.45, metal: 0.15 }),
    // The seats: a dark leather shell with a soft sheen, tan leather cushions, both shaded smooth.
    seatShell: std('#5A4334', { rough: 0.48, metal: 0.05, flat: false }),
    // Gold trim on the seats and the throne, shaded smooth so a rail reads round.
    trim: std('#C9A55A', { rough: 0.35, metal: 0.7, flat: false }),
    seatCushion: std('#A27C55', { rough: 0.62, flat: false }),
    harness: std('#2A2C31', { rough: 0.85 }),
    glass: basic('#A8D4EC', { opacity: 0.1, side: THREE.DoubleSide, fog: false }),
  };
  return shared;
}

///////////////
// The film's palette
///////////////

// The colours the frames show inside and out (design.md, "Lighting and materials"). No gold and no
// royal blue anywhere: the materials above that carry them belong to the old rooms and go with them.
export const TONE = {
  cream: '#E6DCC6',                                 // the throne room's walls and swept ribs (27, 28, 30)
  bulkhead: '#D4D3CD',                              // the hold's and corridor's moulded grey-white bulkheads (31, 32, 35)
  white: '#ECEBE6',                                 // consoles, window frames, housings, pilasters (18 to 26, 34, 35)
  black: '#17181B',                                 // padded seats, office chairs, cases and cargo nets (18, 23, 33, 35)
  slate: '#2D3035',                                 // the hold's, corridor's and bay's floor (32, 35)
  inlay: '#D9DAD6',                                 // the white lines inlaid in it
  stone: '#8C8E92',                                 // the throne room's floor (27)
  maroon: '#6B1F2A',                                // the benches' cushions (28, 30)
  silver: '#C9CDD2',                                // the throne, the tank, the half-sphere pods (28, 35, 37)
  machinery: '#3A3D42',                             // the ramp's bay and the gear bays under the belly (15, 16)
  plank: '#45484D',                                 // the ramp's tread (16)
  stripe: '#C8C9C6',                                // the two pale stripes along it
};

// The lit colours: lamps and screens, drawn with basic materials so they glow.
export const GLOWS = {
  white: '#F4F6FF',                                 // slot lamps, lamp discs, the ramp's round lamps, the skylights
  red: '#FF2A2A',                                   // the cockpit's small lamps, the hold's arm and bulkhead lamps
  redWash: '#B3203A',                               // the cockpit's red light (18 to 23)
  orange: '#FF8A2A',                                // the displays and the gauge (21, 25, 26)
  cyan: '#6FF0FF',                                  // the line art on them (26)
  green: '#5BEA7A',                                 // the lit keys beside the scope (26)
  blue: '#7FB8FF',                                  // the light inside the hyperdrive housings (34)
  holo: '#CFE4FF',                                  // the hologram, pale blue-white (28)
  strip: '#FFF3DE',                                 // the benches' lit strip and the throne room's coves
};

///////////////
// The film's floors and walls (painters)
///////////////

// Round inlaid lines on a floor tile: arcs about the tile's corners, so each tile's arcs run on into
// its neighbours' and the floor reads as one sweep of curves rather than a grid.
function arcs(pen, w, h, color, width) {
  pen.strokeStyle = color;
  pen.lineWidth = width;
  for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) {
    for (const k of [0.38, 0.62]) {
      pen.beginPath();
      pen.arc(cx, cy, w * k, 0, TAU);
      pen.stroke();
    }
  }
}

// Four metres of the hold's dark slate floor, white curved lines inlaid in it (32, 35).
export function slateFloor(pen, w, h) {
  pen.fillStyle = TONE.slate;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 0; i < 4; i += 1) pen.fillRect((w / 4) * i + 2, 0, w / 8, h);
  pen.fillStyle = 'rgba(0, 0, 0, 0.35)';
  pen.fillRect(0, 0, w, 1);
  pen.fillRect(0, 0, 1, h);
  arcs(pen, w, h, TONE.inlay, Math.max(2, w * 0.008));
}

// Four metres of the throne room's grey floor, finer curved lines inlaid in it (27, 28).
export function stoneFloor(pen, w, h) {
  pen.fillStyle = TONE.stone;
  pen.fillRect(0, 0, w, h);
  const sheen = pen.createLinearGradient(0, 0, w, h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.05)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0.05)');
  pen.fillStyle = sheen;
  pen.fillRect(0, 0, w, h);
  arcs(pen, w, h, 'rgba(215, 216, 212, 0.75)', Math.max(1.5, w * 0.005));
}

// One metre of a moulded wall: the throne room's warm cream, or the hold's grey-white, bowed toward
// the room between fine seams. No inset frames and no ruled panel lines.
export const creamPanel = (pen, w, h) => smoothPanel(pen, w, h, TONE.cream, 'rgba(150, 138, 116, 0.45)');
export const bulkheadPanel = (pen, w, h) => smoothPanel(pen, w, h, TONE.bulkhead, 'rgba(120, 122, 126, 0.5)');

///////////////
// The materials of the rebuilt rooms, made once and shared by every file
///////////////

// The floors' painted tiles are four metres square: the picture spread over four of the room's metres.
const tiles = (material) => {
  material.map.repeat.set(0.25, 0.25);
  return material;
};

// The light that fills the rooms between their lamps: cool and pale from above, as the skylights
// throw it, and a softer grey off the polished floors.
palette('naboo', {
  sky: new THREE.Color('#DCE2EE').multiplyScalar(0.2),
  ground: new THREE.Color('#B4B0AE').multiplyScalar(0.14),
  ahead: new THREE.Color('#000000'),
});

// What each shared material is made of close to: a photographed set (storyboard/wear/sets) laid over
// the colour it has. The Queen's own ship, polished daily: hardly any grime and no paint chipped.
// Each mirrors a little of the room, which also keeps it out of the plain finishes the rooms' heaps
// are joined into (../naboo.js).
const WORN = { ship: 'naboo', room: 'room', ahead: 0, dirt: '#5A5450', scale: 1.4, grime: 0.03, chips: 0, relief: 0, spread: 0.04, mirror: 0.25 };
const ENAMEL = { set: 'plastic', setScale: 0.6, setStrength: [0.35, 1.2, 0.8] };
const BRUSHED = { set: 'metal', setScale: 0.4, setStrength: [1.4, 2, 1.2] };
const POLISHED = { set: 'marble', setScale: 2.4, setStrength: [0.1, 0.3, 0.12], mirror: 0.35, fill: 0.5 };
const GRAINS = {
  cream: ENAMEL,
  creamPlain: ENAMEL,
  bulkhead: ENAMEL,
  bulkheadPlain: ENAMEL,
  white: ENAMEL,
  machinery: { ...BRUSHED, grime: 0.2, mirror: 0.4 },
  slate: POLISHED,
  stone: POLISHED,
  black: { set: 'leather', setScale: 0.5, setStrength: [0.8, 4, 2] },
  maroon: { set: 'canvas', setScale: 0.3, setStrength: [0.8, 1.6, 0.8], mirror: 0.05 },
  silver: { set: 'metal', setScale: 0.4, setStrength: [0.5, 0.6, 0.8], mirror: 0 },   // it keeps the hall it mirrors
  plank: { set: 'grit', setScale: 0.6, setStrength: [0.6, 1.2, 0.8], grime: 0.2 },
  stripe: ENAMEL,
};

let film = null;
export function fabric() {
  if (film) return film;
  film = {
    // Walls and moulded shapes.
    cream: painted(creamPanel, [128, 128], { rough: 0.55, metal: 0.02, metre: true }),
    creamPlain: std(TONE.cream, { rough: 0.55, metal: 0.02, flat: false }),
    bulkhead: painted(bulkheadPanel, [128, 128], { rough: 0.5, metal: 0.05, metre: true }),
    bulkheadPlain: std(TONE.bulkhead, { rough: 0.5, metal: 0.05, flat: false }),
    white: std(TONE.white, { rough: 0.4, metal: 0.05, flat: false }),
    machinery: std(TONE.machinery, { rough: 0.6, metal: 0.4 }),
    // Floors.
    slate: tiles(painted(slateFloor, [512, 512], { rough: 0.35, metal: 0.15, metre: true })),
    stone: tiles(painted(stoneFloor, [512, 512], { rough: 0.3, metal: 0.1, metre: true })),
    // Soft things and metal.
    black: std(TONE.black, { rough: 0.8, metal: 0.05, flat: false }),
    maroon: std(TONE.maroon, { rough: 0.85, flat: false }),
    silver: mirror(TONE.silver, 0.12, 1),
    plank: std(TONE.plank, { rough: 0.6, metal: 0.2 }),
    stripe: std(TONE.stripe, { rough: 0.5, metal: 0.1 }),
    // Lamps and lit faces.
    lampWhite: basic(GLOWS.white),
    lampRed: basic(GLOWS.red),
    lampOrange: basic(GLOWS.orange),
    lampGreen: basic(GLOWS.green),
    lampBlue: basic(GLOWS.blue),
    lampStrip: basic(GLOWS.strip),
  };
  for (const [name, grain] of Object.entries(GRAINS)) wear(film[name], { ...WORN, ...grain });
  return film;
}

///////////////
// The ship's door language
///////////////

// The outline of a round-headed opening, as [u, v] across the wall and up it from the middle of its
// sill: up one jamb, over the half circle of the head, down the other. Every doorway, arch and
// shaft mouth aboard is this shape (frames 18, 27, 31, 32, 38, 39).
export function roundHead(half, high, sides = 64) {
  const spring = Math.max(0, high - half);
  const points = [[half, 0], [half, spring]];
  for (let k = 1; k < sides; k += 1) {
    const a = (Math.PI * k) / sides;
    points.push([Math.cos(a) * half, spring + Math.sin(a) * half]);
  }
  points.push([-half, spring], [-half, 0]);
  return points;
}

// A flat wall with a round-headed opening in it, into a heap. `at` is the middle of the opening's
// sill [x, y, z]; `along` the wall's direction across the opening ([1, 0, 0] for a wall square to
// the ship); `facing` the side it is seen from. The wall runs `from` to `to` along it (measured from
// the opening's middle, `from` < -half, `to` > half) and from the sill up to `top`. `depth` adds the
// opening's reveal, that deep behind the face: its jambs and the underside of its head.
export function openWall(into, { at, along, facing, half, high, from, to, top, depth = 0, sides = 64 }) {
  const up = [0, 1, 0];
  const place = ([u, v], back = 0) => [0, 1, 2].map((d) => at[d] + u * along[d] + v * up[d] - back * facing[d]);
  const outline = roundHead(half, high, sides);
  const contour = [[from, 0], ...outline.slice().reverse(), [to, 0], [to, top], [from, top]].map(([u, v]) => new THREE.Vector2(u, v));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  for (const tri of THREE.ShapeUtils.triangulateShape(contour, [])) {
    const corners = tri.map((i) => place([contour[i].x, contour[i].y]));
    const n = unit(cross(sub(corners[1], corners[0]), sub(corners[2], corners[0])));
    const order = dot(n, facing) >= 0 ? [0, 1, 2] : [0, 2, 1];
    for (const k of order) {
      into.position.push(...corners[k]);
      into.normal.push(...facing);
      into.uv.push(contour[tri[k]].x, contour[tri[k]].y);
    }
  }
  if (depth <= 0) return;
  const spring = Math.max(0, high - half);
  for (let i = 0; i < outline.length - 1; i += 1) {
    const [p, q] = [outline[i], outline[i + 1]];
    const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const inward = mid[1] > spring + 1e-6 ? [-mid[0], spring - mid[1]] : [-Math.sign(mid[0]), 0];
    const toward = unit([0, 1, 2].map((d) => inward[0] * along[d] + inward[1] * up[d]));
    // Round the head each corner looks to the middle of the arch; down a jamb, straight across. A
    // painted wall shows the middle of its panel here, not the panel over again on every piece.
    const look = ([u, v]) => {
      const [x, y] = mid[1] > spring + 1e-6 ? [-u, spring - v] : inward;
      return unit([0, 1, 2].map((d) => x * along[d] + y * up[d]));
    };
    quad(into, [place(p), place(q), place(q, depth), place(p, depth)], toward, [[0.5, i / 8], [0.5, (i + 1) / 8], [0.5 + depth, (i + 1) / 8], [0.5 + depth, i / 8]], [look(p), look(q), look(q), look(p)]);
  }
}

// A flat round face, `r` across, about `c`, looking along `normal`: a lamp disc, a pad, a gauge.
export function roundel(into, c, normal, r, asked = 20) {
  const sides = Math.max(asked, r >= 0.09 ? 32 : r >= 0.03 ? 20 : asked);
  const n = unit(normal);
  const side = unit(Math.abs(n[1]) > 0.9 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]));
  const up = cross(n, side);
  const rim = (t) => [0, 1, 2].map((d) => c[d] + (Math.cos(t) * side[d] + Math.sin(t) * up[d]) * r);
  const flat = (t) => [0.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t)];
  for (let k = 0; k < sides; k += 1) {
    const [a, b] = [k, k + 1].map((i) => (i / sides) * TAU);
    const corners = [[c, [0.5, 0.5]], [rim(a), flat(a)], [rim(b), flat(b)]];
    const face = unit(cross(sub(corners[1][0], c), sub(corners[2][0], c)));
    for (const [at, uv] of dot(face, n) >= 0 ? corners : [corners[0], corners[2], corners[1]]) {
      into.position.push(...at);
      into.normal.push(...n);
      into.uv.push(...uv);
    }
  }
}

///////////////
// Sessions
///////////////

// A session's state as the rest of the world shows it: its colour and its word.
export const STATE = { blocked: '#FF6B5A', done: '#8BE39A', unknown: '#FFD45A', working: '#86CBFF', idle: '#EFE3A6' };
export const WORD = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const FACE = '"Avenir Next Condensed", "Arial Narrow", sans-serif';
export const EMPTY = ['No space yet:', 'press Shift N'];

// The sessions, whoever needs the owner first.
export const ranked = (sessions) => [...(sessions ?? [])].sort((a, b) => (RANK[a.status] ?? 2) - (RANK[b.status] ?? 2));

// A key string for what a display of sessions shows, so it is redrawn only when that changes.
export const sessionKey = (drive) => JSON.stringify([!!drive.empty, (drive.sessions ?? []).map((entry) => [entry.key, entry.name, entry.status, entry.ctx ?? null])]);

///////////////
// Waiting on the owner
///////////////

// Whether a red tell-tale is lit at time t: steady off while nothing waits, blinking about twice a
// second while a session waits on the owner (drive.cloister). `phase` staggers lamps.
export const blink = (t, cloister, phase = 0) => !!cloister && (t * 2.2 + phase) % 1 < 0.5;
