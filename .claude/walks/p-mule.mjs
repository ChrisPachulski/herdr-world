// Matched shots of the Mule as it is: for each frame of the reference board (refs/mule/board.md),
// the camera put where it best matches that frame's view of our ship, and a pair made of the frame
// (left) and our shot (right), the same height. The Mule is an original design and the frames are
// real craft of its kind (flying cranes, cab-over trucks, nose-loading freighters, holds, cargo
// spacecraft). It is walked into, so the inside frames are matched with the room that is its
// nearest: the cab for the flight decks, the landing for the hatch, the crew room for the bunks,
// the lower bay for the load station and the systems desk, the spine, the pod and the engine bay.
//
// Outside, docked: the camera orbits the berthed hull at the frame's angle, with the other ships and
// whatever of the hangar stands in the line of sight hidden; a frame on a plain ground (a drawing)
// hides the hangar altogether against that colour. Inside: the owner is dropped into the frame's
// area (voyage.drop('mule', area)) and the camera is pinned in the ROOM's coordinates, which are the
// hull's (scale 1, turn 0), not through the berthed craft's matrix as the outside views are.
// The way aboard (SCENE): the boarding scene held at the moment the frame matches, the camera held
// outside; it runs last, so a boarding that does not play costs only its own frames. Flight: the
// owner is dropped into the cab, sits at the helm (press('mule-seat'), one Esc to close the window)
// and takes off with T; frames 38 to 42 are caught through the windscreen from the helm, labelled
// so, until the world can show the lift from the deck while the owner is aboard. 12 is shot in
// orbit with V.
//
//   PORT=<port> UNCAP=1 node run.mjs "" p-mule.mjs <ours dir>
//
// ONLY=<n,n,...> shoots only those frames. The ship's own code is untouched; the camera is held by
// wrapping the page's render, in this page only. The berth is this page's own (w-mule.mjs). Pairs
// go to PAIRS (default ../pairs beside this rig), the frames are read from REFS (default
// ../../refs/mule).
//
// The camera engine below (pin, keepOrbit, toWorld, clear, restore, snap, pair) is p-heron.mjs's
// with the ship's id, middle and size lifted out into SHIP, MID and BOX, so it serves any seat-only
// ship given those three and its own view lists.
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rep, until, key, closePanel } from './common.mjs';
import { docked } from './w-mule.mjs';

const SHIP = 'mule';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REFS = process.env.REFS || path.join(HERE, '..', '..', 'refs', SHIP);
const PAIRS = process.env.PAIRS || path.join(HERE, '..', 'pairs');
const H = 600;                                                      // every shot's height; its width follows its frame
const SEAT = { eye: [0, 4.62, 8.05], look: [0, 4.42, 28.05] };      // mule.js SEAT
const MID = [0, 3.5, 0];                                            // the hull's middle, for views round it in orbit
const BOX = { x: [-5.6, 5.6], y: [0.3, 7.5], z: [-9, 11] };         // the hull's extent, for lines of sight to it
const DOWN = 3.0;                                                   // mule.js: the stair is down by 2.6 and folds at 8.8

// The hull's coordinates: the deck y = 0, the nose toward +z. The cab is z 6.4 to 10.8, y 3.2 to 6.0,
// its windscreen at z 10.75; the spine runs z -8.1 to 6.9 at y 4.1 to 5.7, with ML-12 on both
// flanks; the three pairs of pods hang either side of it (x 0.35 to 3.25, y 1.4 to 4.1, centred at
// z -5.2, -0.6 and 4.0); the crossbar and its engines at the stern (x +-4.9, z -7.6, and the centre
// engine at z -8.6); legs at x +-2.6, z 6.6 and -6.4. Looking toward +z puts +x on the left, so +x
// is the port side: a port profile is shot from +x (nose to the left), a starboard one from -x.
// `sky` hides the hangar and sets the background; `up` is the camera's up for a view straight down.
const OUTSIDE = [
  { n: '01', eye: [-13, 0.8, 19], look: [0, 3.4, 1], fov: 50, note: 'front three-quarter, low, from starboard' },
  { n: '02', eye: [0, 1.2, 25], look: [0, 3.4, 2], fov: 42, note: 'head-on' },
  { n: '03', eye: [32, 2.2, 0.5], look: [0, 3.4, 0.5], fov: 40, note: 'port profile; the pods where the Mi-10 straddles its load' },
  { n: '04', eye: [27, 1.8, 0], look: [0, 3.4, 0], fov: 44, note: 'port profile; three pods a side where the CH-54 carries one' },
  { n: '05', eye: [14, 0.8, 17], look: [0, 4.0, -2], fov: 55, note: 'port side from low and forward' },
  { n: '06', eye: [-4.2, 1.2, 9.5], look: [-1.0, 4.6, 2.0], fov: 75, note: 'up along the cab\'s flank to the pods and the spine' },
  { n: '07', eye: [0, 60, 0.01], look: [0, 0, 0], fov: 25, up: [-1, 0, 0], sky: '#FFFFFF', note: 'from straight above, the drawing\'s plan view' },
  { n: '09', eye: [9, 2.0, 21], look: [0, 4.0, 2], fov: 45, note: 'front three-quarter from port, the cab narrower than the load' },
  { n: '11', eye: [-9, 1.5, 12], look: [0, 4.4, 8.6], fov: 55, missing: 'a nose visor (ours: the cab\'s nose, shut)' },
  { n: '13', eye: [5.5, 5.6, 4], look: [1.1, 4.9, 1.0], fov: 40, note: 'the ML-12 marking on the spine\'s flank; no service stencils' },
  { n: '18', eye: [4.2, 2.0, 11], look: [1.8, 2.8, 6.1], fov: 50, missing: 'a nose cargo door and loader (ours: the forward pod, a shut box)' },
  { n: '19', eye: [0, 2.6, 20.5], look: [0, 3.9, 9], fov: 42, note: 'the cab head-on' },
  { n: '25', eye: [-7.5, 2.6, 4.5], look: [-1.0, 4.2, 8.5], fov: 55, missing: 'an aft-facing station (ours: the cab\'s flank behind its side window)' },
  { n: '26', eye: [-34, 3, 0], look: [0, 3.4, 0], fov: 38, sky: '#FFFFFF', missing: 'a cutaway of its spaces (ours: the hull from starboard; inside, only the cab)' },
  { n: '27', eye: [6.5, 3.2, -11], look: [1.8, 2.8, 4], fov: 50, missing: 'a walk-in hold (ours: the cargo pods, shut boxes, along their row)' },
  { n: '29', eye: [0, 3.0, -15], look: [0, 2.8, 4], fov: 45, missing: 'netted pallets in a hold (ours: the two rows of pods either side of the spine)' },
  { n: '30', eye: [0, 9, 12], look: [0, 3, -9], fov: 50, missing: 'a hold seen to its ramp (ours: the spine and pods from above the cab)' },
  { n: '31', eye: [4.5, 0.6, 8.5], look: [1.8, 1.4, 0], fov: 60, missing: 'roller tracks (ours: the pods\' flat undersides over the deck)' },
  { n: '33', eye: [0, 2.4, 9], look: [0, 2.6, -8], fov: 65, missing: 'a walk-in cargo module (ours: between the two rows of pods, from under the cab)' },
  { n: '34', eye: [6.5, 2.6, 2.5], look: [3.25, 2.6, -1.5], fov: 50, missing: 'cargo nets and bags (ours: a pod\'s ribbed flank)' },
];

// The boarding scene held at `t` seconds (mule.js: the stair swings down by 2.6, the owner is at its
// foot at 6.5 and through the hatch at 7.75), shot from outside.
const SCENE = [
  { n: '08', t: DOWN, eye: [12, 2.0, 7.5], look: [0, 3.0, 6.8], fov: 50, note: 'the cab from port, the crew stair down under it' },
  { n: '10', t: DOWN, eye: [7, 1.2, 18], look: [0, 3.5, 6], fov: 50, missing: 'a nose visor and ramp (ours: the crew stair down under the cab)' },
  { n: '14', t: DOWN, eye: [10, 1.6, 13], look: [0, 3.0, 8], fov: 45, note: 'the crew stair down from the cab\'s belly, from port' },
  { n: '16', t: DOWN, eye: [0, 1.3, 20], look: [0, 3.0, 7], fov: 45, missing: 'a nose door, ramp and hold (ours: the crew stair down under the cab)' },
  { n: '17', t: DOWN, eye: [4, 1.7, 30], look: [0, 3.5, 3], fov: 40, missing: 'a nose door and ramp (ours: the crew stair down under the cab)' },
  { n: '35', t: DOWN, eye: [0.8, 1.5, 9.8], look: [0, 3.2, 7.3], fov: 55, note: 'the lit hatch in the cab\'s belly over the stair' },
];

// Inside, in the room's coordinates (the hull's). `area` is the plan's area the owner is dropped
// into, `zone` the room's zone; the cab: floor y 3.5, the seats at x +-0.8, z 11.15 (eye y 4.72), the
// pedestal between them, the panel's face at z 11.9, the windscreen over it, the shaft (solid, x +-0.55)
// at z 9.1 to 10.45, so an eye at z 10.5 or less is kept to an aisle, x 0.6 or more; the hatch landing z 8.45 to 9.1. Each part judges its own frames from here; the eyes below
// are a first placing that the part moves to the frame's camera place.
const HELMEYE = [0.8, 4.72, 11.05];
const INSIDE = [
  { n: '15', area: 'well', zone: 'cab', eye: [0, 5.0, 8.7], look: [0, 3.5, 9.9], fov: 75, note: 'the landing, looking down the shaft to the stair and the hatch' },
  { n: '20', area: 'cab', zone: 'cab', eye: [0.05, 5.0, 10.6], look: [0, 4.4, 12.5], fov: 75, note: 'from between and behind the seats' },
  { n: '21', area: 'cab', zone: 'cab', eye: [0, 5.25, 10.55], look: [0, 4.6, 12.5], fov: 85, note: 'from behind the seats, high, the overhead and the panel' },
  { n: '22', area: 'cab', zone: 'cab', eye: HELMEYE, look: [0.3, 4.5, 14], fov: 70, note: 'from the pilot seat, the windscreen and its posts' },
  { n: '23', area: 'cab', zone: 'cab', eye: [0, 4.85, 10.65], look: [0, 4.15, 11.9], fov: 75, note: 'straight at the panel' },
  { n: '24', area: 'cab', zone: 'cab', eye: HELMEYE, look: [0.6, 3.9, 12], fov: 70, note: 'from the seat: the yoke and the panel' },
  { n: '28', area: 'cab', zone: 'cab', eye: [0.4, 4.9, 11.4], look: [0.2, 4.3, 8.8], fov: 75, note: 'the cab\'s back wall and the shaft behind the seats' },
  { n: '36', area: 'crew', zone: 'crew', eye: [-1.1, 5.1, 6.0], look: [0.9, 4.3, 7.6], fov: 80, note: 'the crew room, bunks to port' },
  { n: '37', area: 'crew', zone: 'crew', eye: [-0.6, 4.9, 7.8], look: [1.1, 4.4, 6.3], fov: 70, note: 'the bunks and the drawers' },
  { n: '25', area: 'lower', zone: 'lower', eye: [0, 2.45, 6.45], look: [0, 2.0, -13.55], fov: 60, note: 'the load station\'s aft window' },
  { n: '32', area: 'lower', zone: 'lower', eye: [0.0, 2.4, 7.55], look: [1.2, 2.2, 7.55], fov: 70, note: 'the systems desk' },
  { n: '33', area: 'spine', zone: 'spine', eye: [0, 5.9, 4.0], look: [0, 5.7, -8], fov: 70, note: 'the spine passage' },
  { n: '34', area: 'spine', zone: 'spine', eye: [-0.4, 5.9, 0], look: [0.9, 5.5, -3], fov: 60, note: 'the stowage racks and nets' },
  { n: '35', area: 'spine', zone: 'spine', eye: [0.82, 6.4, 3.0], look: [0.82, 4.8, 2.35], fov: 60, note: 'the drop trunk hatch and its yellow frame' },
  { n: '27', area: 'pod', zone: 'pod', eye: [2.2, 3.0, 3.6], look: [1.7, 2.4, 0.5], fov: 70, note: 'the walked-in pod, along its length' },
  { n: '29', area: 'pod', zone: 'pod', eye: [1.7, 3.0, 0.6], look: [1.7, 2.2, 3.5], fov: 70, note: 'the pod\'s lashed load' },
  { n: '30', area: 'pod', zone: 'pod', eye: [1.7, 3.2, 3.5], look: [1.7, 2.0, 1.0], fov: 60, note: 'the pod toward its aft end' },
  { n: '31', area: 'pod', zone: 'pod', eye: [1.7, 2.6, 2.4], look: [1.7, 1.65, 1.0], fov: 60, note: 'the pod floor' },
];

// Flight, caught as it happens. `state` is the sortie's ('lifting' off the berth) and `h` how high
// its base must be; the eye is on the deck in the berth's coordinates, and the camera keeps `follow`
// metres over the ship's base in view. In the order they happen.
// Caught through the windscreen from the helm (the owner aboard), at the heights the frames show.
const THROUGH = 'through the windscreen from the helm, the owner aboard (the world does not yet show the lift from the deck)';
const LIFTOFF = [
  { n: '40', state: 'lifting', h: 1.0, eye: HELMEYE, look: [0.8, 4.2, 31], fov: 70, note: `just off its berth, ${THROUGH}` },
  { n: '41', state: 'lifting', h: 3.0, eye: HELMEYE, look: [0.8, 4.3, 31], fov: 70, note: `rising, the lift thrusters lit, ${THROUGH}` },
  { n: '38', state: 'lifting', h: 5.0, eye: HELMEYE, look: [0.8, 4.6, 31], fov: 70, note: `the pods carried up with it, ${THROUGH}` },
  { n: '39', state: 'lifting', h: 7.0, eye: HELMEYE, look: [0.8, 4.9, 31], fov: 70, note: `rising off its berth, ${THROUGH}` },
  { n: '42', state: 'lifting', h: 9.0, eye: HELMEYE, look: [0.8, 5.2, 31], fov: 70, note: `high over the bay, ${THROUGH}` },
];

// In orbit, round the ship's middle in the frame of the world's own orbit camera: `r` metres to its
// right, `u` up and `b` back from the ship toward that camera; `look` the same way.
const ORBIT = [
  { n: '12', r: 4, u: 14, b: 24, look: [0, 0, 0], fov: 40, note: 'in orbit, from above, the planet behind' },
];

// Hide every HTML overlay: only the world's canvas is in the picture.
const bare = (page) => page.evaluate(() => {
  const view = document.getElementById('view');
  for (const el of document.body.querySelectorAll('*')) if (el !== view && !el.contains(view)) el.style.visibility = 'hidden';
});

// Hold the camera at a view from now on, put in place before every picture taken with it, after
// everything else in the frame has moved it. A view is { eye, look, up, fov } in the world, or
// { follow } (the look kept that far over the ship's base as it flies), or { orbit } (set round the
// ship in the scene the world draws in orbit, from the basis saved by keepOrbit).
const pin = (page, view) => page.evaluate(([v, ship, mid]) => {
  const w = window.herdrWorld;
  const { camera, renderer, voyage, sorties } = w;
  w.pinned = v;
  if (w.camMask === undefined) w.camMask = camera.layers.mask;
  camera.layers.mask = w.camMask;
  if (w.pinWrapped) return;
  w.pinWrapped = true;
  const place = (scene) => {
    const p = w.pinned;
    if (!p) return;
    const V = camera.position.constructor;
    let eye = new V(...(p.eye ?? [0, 0, 0]));
    let look = new V(...(p.look ?? [0, 0, -1]));
    let up = new V(...(p.up ?? [0, 1, 0]));
    if (p.follow !== undefined) {
      const t = sorties.track(p.key);
      look = t.at.clone().add(new V(0, p.follow, 0));
    }
    if (p.orbit) {
      const craft = scene?.children?.find((o) => o.userData?.spec?.id === ship);
      if (!craft || !w.orbitBasis) return;
      craft.updateMatrixWorld(true);
      const q = craft.getWorldQuaternion(new craft.quaternion.constructor());
      const middle = craft.localToWorld(new V(...mid));
      const [r, u, b] = w.orbitBasis.map((a) => new V(...a).applyQuaternion(q));
      const at = (x, y, z) => middle.clone().addScaledVector(r, x).addScaledVector(u, y).addScaledVector(b, z);
      eye = at(p.orbit.r, p.orbit.u, p.orbit.b);
      look = at(...p.orbit.look);
      up = u;
    }
    camera.position.copy(eye);
    camera.up.copy(up).normalize();
    camera.lookAt(look);
    camera.up.set(0, 1, 0);
    if (camera.fov !== p.fov) {
      camera.fov = p.fov;
      camera.updateProjectionMatrix();
    }
    if (p.only) camera.layers.set(31);                              // on a plain ground: only what is on the ship's own layer
    camera.updateMatrixWorld(true);
  };
  const pre = voyage.prerender;
  voyage.prerender = (r) => {
    place(w.scene);
    return pre(r);
  };
  const render = renderer.render.bind(renderer);
  renderer.render = (scene, cam) => {
    if (cam === camera) place(scene);
    const done = render(scene, cam);
    // A picture asked for is read off the canvas straight after the world is drawn into it.
    if (cam === camera && w.grab) {
      const take = w.grab;
      w.grab = null;
      take(renderer.domElement.toDataURL('image/png'));
    }
    return done;
  };
}, [view, SHIP, MID]);

// The world's own orbit camera, saved as three directions in the ship's frame (its right, its up
// and back toward the ship from it), so views can be set round the ship as it goes round.
const keepOrbit = (page) => page.evaluate((ship) => {
  const w = window.herdrWorld;
  const { camera } = w;
  let craft = null;
  const seen = new Set();
  const find = (o) => { if (!craft && o.userData?.spec?.id === ship && o.parent && o.parent.isScene && o.parent !== w.scene) craft = o; };
  const render = w.renderer.render;
  return new Promise((done) => {
    w.renderer.render = (scene, cam) => {
      if (!seen.has(scene)) { seen.add(scene); scene.children.forEach(find); }
      const out = render(scene, cam);
      if (craft && cam === camera) {
        w.renderer.render = render;
        const q = craft.getWorldQuaternion(camera.quaternion.clone()).invert();
        const V = camera.position.constructor;
        const e = camera.matrixWorld.elements;
        const r = new V(e[0], e[1], e[2]).applyQuaternion(q);
        const u = new V(e[4], e[5], e[6]).applyQuaternion(q);
        const b = new V(e[8], e[9], e[10]).applyQuaternion(q);
        w.orbitBasis = [r.toArray(), u.toArray(), b.toArray()];
        done(w.orbitBasis);
      }
      return out;
    };
    setTimeout(() => done(null), 20000);
  });
}, SHIP);

// A view in the hull's coordinates, in the hangar's: through the berthed craft's own matrix as it
// stood when the run began.
const toWorld = (page, view) => page.evaluate((v) => {
  const w = window.herdrWorld;
  const V = w.camera.position.constructor;
  const m = w.shipHome;
  const at = (p) => new V(...p).applyMatrix4(m).toArray();
  const dir = (p) => new V(...p).transformDirection(m).toArray();
  return { eye: at(v.eye), look: v.look ? at(v.look) : null, up: v.up ? dir(v.up) : null, fov: v.fov, follow: v.follow, key: w.shipKey };
}, view);

// Outside: the other ships hidden, and whatever of the hangar stands between the eye and the hull;
// or, on a plain ground, everything but the hull itself, against that colour.
const clear = (page, views) => page.evaluate(([list, box]) => {
  const { sorties, scene } = window.herdrWorld;
  for (const o of window.shipHidden ?? []) o.visible = true;
  window.shipHidden = [];
  if (window.shipSky === undefined) window.shipSky = { background: scene.background, fog: scene.fog };
  scene.background = window.shipSky.background;
  scene.fog = window.shipSky.fog;
  const craft = window.shipCraft;
  craft.updateMatrixWorld(true);
  const own = new Set();
  craft.traverse((o) => own.add(o));
  for (const s of sorties.list()) {
    const made = s.key === window.herdrWorld.shipKey ? null : sorties.craft(s.key)?.craft;
    if (made && made.visible) {
      made.visible = false;
      window.shipHidden.push(made);
    }
  }
  const solid = [];
  scene.traverse((o) => {
    if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.visible && !own.has(o)) solid.push(o);
  });
  const sky = list.find((v) => v.sky)?.sky;
  if (sky) {
    for (const o of solid) {
      o.visible = false;
      window.shipHidden.push(o);
    }
    const mark = (o) => {
      o.layers.enable(31);
      o.children.forEach(mark);
    };
    mark(craft);
    scene.traverse((o) => {
      if (o.isLight) o.layers.enable(31);
    });
    const tone = craft.children.find((o) => o.material?.color)?.material.color.clone();
    if (tone) scene.background = tone.set(sky);
    scene.fog = null;
    return window.shipHidden.length;
  }
  // Lines of sight from each eye to points over the hull, and up the column it rises in: any
  // hangar box they cross is hidden.
  const V = craft.position.constructor;
  const pts = [];
  const steps = (a, b, n) => [...Array(n + 1).keys()].map((i) => a + ((b - a) * i) / n);
  for (const x of steps(box.x[0], box.x[1], 4)) for (const z of steps(box.z[0], box.z[1], 6)) for (const y of [...steps(box.y[0], box.y[1], 3), box.y[1] + 4, box.y[1] + 8]) pts.push(craft.localToWorld(new V(x, y, z)));
  for (const v of list) {
    const eye = new V(...v.eye);
    for (const o of solid) {
      if (!o.visible || !o.geometry) continue;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      if (b.max.y <= 0.3 && v.eye[1] > 0.2) continue;
      for (const to of pts) {
        const d = to.clone().sub(eye);
        const far = d.length();
        d.normalize();
        let lo = 0;
        let hi = far - 0.5;
        let hit = true;
        for (const k of ['x', 'y', 'z']) {
          if (Math.abs(d[k]) < 1e-9) {
            if (eye[k] < b.min[k] || eye[k] > b.max[k]) hit = false;
            continue;
          }
          let a = (b.min[k] - eye[k]) / d[k];
          let c = (b.max[k] - eye[k]) / d[k];
          if (a > c) [a, c] = [c, a];
          lo = Math.max(lo, a);
          hi = Math.min(hi, c);
          if (lo > hi) hit = false;
        }
        if (hit) {
          o.visible = false;
          window.shipHidden.push(o);
          break;
        }
      }
    }
  }
  return window.shipHidden.length;
}, [views, BOX]);

// Everything hidden shown again, the sky and the camera given back.
const restore = (page) => page.evaluate(() => {
  const { scene } = window.herdrWorld;
  for (const o of window.shipHidden ?? []) o.visible = true;
  window.shipHidden = [];
  if (window.shipSky) {
    scene.background = window.shipSky.background;
    scene.fog = window.shipSky.fog;
  }
  window.herdrWorld.pinned = null;
});

// The font for the pairs' labels: FONT, or the first of a few common ones found on this machine.
function font() {
  if (process.env.FONT) return process.env.FONT;
  const roots = ['/System/Library/Fonts/Supplemental', '/usr/share/fonts', path.join(process.env.SystemRoot || 'C:\\Windows', 'Fonts')];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    const found = readdirSync(root, { recursive: true }).map(String).find((f) => /^(Arial Bold|DejaVuSans-Bold|arialbd)\.ttf$/i.test(path.basename(f)));
    if (found) return path.join(root, found);
  }
  return null;
}

// The frame for `n`, and its width at the shots' height.
function frameOf(n) {
  const frames = path.join(REFS, 'frames');
  const ref = readdirSync(frames).find((f) => f.startsWith(`${n}-`) && f.endsWith('.jpg'));
  if (!ref) return null;
  const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', path.join(frames, ref)], { encoding: 'utf8' }).trim().split(' ').map(Number);
  return { file: path.join(frames, ref), name: ref.replace(/\.jpg$/, ''), width: Math.max(400, Math.min(1600, Math.round((H * w) / h))) };
}

// The pair for frame `n`: the frame and our shot, both 600 px high, side by side, each labelled over
// its top. A label is set in a box as wide as its half, at 20 px or smaller, on two lines if it must,
// so a long one is never cut off at the edges.
export function pair(n, ours, { missing = null, note = null } = {}) {
  const ref = frameOf(n);
  if (!ref || !existsSync(ours)) return null;
  mkdirSync(PAIRS, { recursive: true });
  const out = path.join(PAIRS, `${n}.jpg`);
  const face = font();
  const typed = face ? ['-font', face] : [];
  const width = (file) => {
    const [w, h] = execFileSync('magick', ['identify', '-format', '%w %h', file], { encoding: 'utf8' }).trim().split(' ').map(Number);
    return Math.round((H * w) / h);
  };
  const label = (text, w) => {
    const tall = (pt) => Number(execFileSync('magick', [...typed, '-pointsize', String(pt), '-size', `${w - 24}x`, `caption:${text}`, '-format', '%h', 'info:'], { encoding: 'utf8' }).trim());
    let pt = 20;
    while (pt > 11 && tall(pt) > 52) pt -= 1;
    return ['(', ...typed, '-background', '#111111', '-fill', '#F2F2F2', '-pointsize', String(pt), '-size', `${w - 24}x`, '-gravity', 'center', `caption:${text}`, '-extent', `${w}x56`, ')'];
  };
  const half = (file, text) => ['(', ...label(text, width(file)), '(', file, '-resize', `x${H}`, ')', '-gravity', 'center', '-append', ')'];
  const ourText = missing ? `ours ${n}: MISSING ${missing}` : note ? `ours ${n} (${note})` : `ours ${n}`;
  execFileSync('magick', [
    ...half(ref.file, `reference ${ref.name}`),
    ...half(ours, ourText),
    '-background', '#111111', '+append', '-quality', '88', out,
  ]);
  return out;
}

// A picture of the world as drawn, read off the canvas in the frame it is drawn, so a busy page's
// compositor cannot hold it up; written to <dir>/<n>.png. `when` holds it until the sortie is in
// that state and that high (or past it), and gives back what it was when taken.
async function snap(page, dir, n, when = null) {
  // On a starved machine a picture can be lost between the page and here and the call never comes
  // back: each try is given up after GIVE seconds, and a second try is made once.
  const GIVE = Number(process.env.GIVE || 150);
  const once = () => Promise.race([grab(page, when), new Promise((done) => setTimeout(() => done(null), GIVE * 1000))]);
  const got = (await once()) ?? (console.log(`  ${n}: no picture in ${GIVE} s, trying again`), await once());
  if (!got) throw new Error(`FAILED: no frame drawn for ${n}`);
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${n}.png`);
  writeFileSync(file, Buffer.from(got.data.split(',')[1], 'base64'));
  console.log(`shot ${file}${when ? `  (${got.state}, base ${got.h} m up)` : ''}`);
  return file;
}

// The next picture the world draws once `when` holds, as a data URL, with the sortie's state.
function grab(page, when) {
  return page.evaluate((c) => new Promise((done) => {
    const w = window.herdrWorld;
    const t0 = performance.now();
    const order = ['docked', 'winding', 'lifting', 'outbound', 'arriving', 'inbound', 'landing'];
    const ready = () => {
      if (!c) return true;
      const t = w.sorties.track(w.shipKey);
      const h = t.at.y - w.shipBase;
      const since = (performance.now() - (w.shipSince?.[t.state] ?? performance.now())) / 1000;
      if (c.state === 'landing') return (t.state === 'landing' && h <= c.h) || t.state === 'docked' && w.shipLanded;
      if (t.state !== c.state) return order.indexOf(t.state) > order.indexOf(c.state);
      return c.h !== undefined ? h >= c.h : since >= (c.after ?? 0);
    };
    const wait = () => {
      if (performance.now() - t0 > 90000) return done(null);
      if (!ready()) return requestAnimationFrame(wait);
      const t = w.sorties.track(w.shipKey);
      const info = { state: t.state, h: +(t.at.y - w.shipBase).toFixed(2) };
      w.grab = (data) => done({ data, ...info });
      setTimeout(() => { if (w.grab) { w.grab = null; done(null); } }, 20000);
    };
    wait();
  }), when);
}

// The size of the page for frame `n`: the frame's shape, H high.
const fit = async (page, n) => {
  const ref = frameOf(n);
  await page.setViewportSize({ width: ref ? ref.width : 900, height: H });
};

// Only the frames named in ONLY (a comma list of numbers), when it is set.
const ONLY = process.env.ONLY ? new Set(process.env.ONLY.split(',').map((s) => s.padStart(2, '0'))) : null;
const wanted = (list) => list.filter((view) => !ONLY || ONLY.has(view.n));

export default async ({ page, wait }) => {
  const made = [];
  const dir = path.resolve(process.argv[4] || path.join(HERE, '..', 'ours'));    // run.mjs's <outdir>
  const keep = (view, file) => made.push([view.n, file, { missing: view.missing ?? null, note: view.note ?? null }]);
  const told = await docked(page);
  console.log('berthed in this page', JSON.stringify(told));
  await wait(2500);
  await page.click('#enter-go').catch(() => {});
  await wait(1500);
  // The berthed hull as it stands, and the sortie's state changes timed, for the flight shots.
  await page.evaluate((k) => {
    const w = window.herdrWorld;
    w.shipKey = k;
    window.shipCraft = w.sorties.craft(k).craft;
    window.shipCraft.updateMatrixWorld(true);
    w.shipHome = window.shipCraft.matrixWorld.clone();
    w.shipBase = w.sorties.track(k).home.y;
    w.shipSince = {};
    let last = null;
    const watch = () => {
      const s = w.sorties.track(k).state;
      if (s !== last) {
        w.shipSince[s] = performance.now();
        if (s === 'landing') w.shipLanded = true;
        last = s;
      }
      requestAnimationFrame(watch);
    };
    watch();
  }, told.key);

  // Outside, docked.
  for (const view of wanted(OUTSIDE)) {
    const v = await toWorld(page, view);
    await fit(page, view.n);
    const hidden = await clear(page, [{ ...v, sky: view.sky ?? null }]);
    await pin(page, { ...v, only: !!view.sky });
    await bare(page);
    await wait(1400);
    console.log(view.n, 'hid', hidden);
    keep(view, await snap(page, dir, view.n));
  }
  await restore(page);

  // Inside: dropped into each area in turn, the camera pinned in the room's coordinates.
  const inside = wanted(INSIDE);
  const lift = wanted(LIFTOFF);
  const orbit = wanted(ORBIT);
  const drop = async (area, zone) => {
    console.log('drop', area, await page.evaluate(([id, a]) => window.herdrWorld.voyage.drop(id, a), [SHIP, area]));
    await page.waitForFunction((z) => window.herdrWorld.voyage.report().cabin?.zone === z, zone, { timeout: 150000 });
    await page.setViewportSize({ width: 1280, height: 800 });
    await wait(1500);
    await closePanel(page);
  };
  let at = null;
  for (const view of inside) {
    if (at !== view.area) {
      if (at) await page.evaluate(() => { window.herdrWorld.pinned = null; for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
      await drop(view.area, view.zone);
      at = view.area;
    }
    await fit(page, view.n);
    await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
    await bare(page);
    await wait(1200);
    keep(view, await snap(page, dir, view.n));
  }
  if (inside.length) await restore(page);

  // Flight: dropped into the cab, at the helm, T, each frame caught through the windscreen as the
  // ship rises; then orbit with V, and home with the dock control.
  if (lift.length || orbit.length) {
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    if (at !== 'cab') await drop('cab', 'cab');
    await page.evaluate((id) => window.herdrWorld.voyage.press('mule-seat'), SHIP);
    await wait(1500);
    await page.keyboard.press('Escape');
    await wait(800);
    await closePanel(page);
    console.log('seated', JSON.stringify((await page.evaluate(() => window.herdrWorld.voyage.report().cabin))?.sitting));
    await key(page, 'KeyT');
    await until(page, (r) => r.phase === 'lift', 20000);
    for (const view of lift) {
      await fit(page, view.n);
      await pin(page, { eye: view.eye, look: view.look, fov: view.fov });
      await bare(page);
      keep(view, await snap(page, dir, view.n, { state: view.state, h: view.h, after: view.after }));
    }
    await restore(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
  }
  if (orbit.length) {
    await until(page, (r) => r.phase === 'orbit', 150000);
    await wait(2000);
    await key(page, 'KeyV');
    await wait(1500);
    await bare(page);
    console.log('orbit basis', JSON.stringify(await keepOrbit(page)));
    for (const view of orbit) {
      await fit(page, view.n);
      await pin(page, { orbit: view, fov: view.fov });
      await wait(1400);
      keep(view, await snap(page, dir, view.n));
    }
    await restore(page);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.evaluate(() => { for (const el of document.body.querySelectorAll('*')) el.style.visibility = ''; });
    await key(page, 'KeyV');
  }
  if (lift.length || orbit.length) {
    await until(page, (r) => r.phase === 'orbit', 150000);
    await page.evaluate(() => window.herdrWorld.voyage.press('mule-dock'));
    const home = await until(page, (r) => r.phase === 'docked', 150000);
    console.log('home', home.phase);
  }

  // The way aboard: the scene held at each frame's moment. It runs last; a boarding that does not
  // play costs only its own frames.
  const scene = wanted(SCENE);
  if (scene.length) {
    try {
      await page.setViewportSize({ width: 1280, height: 800 });
      console.log('board', await page.evaluate((k) => window.herdrWorld.voyage.board(k), told.key));
      await until(page, (r) => r.mode === 'scene', 90000);
      for (const view of scene) {
        await page.evaluate((t) => window.herdrWorld.voyage.hold(t), view.t);
        const v = await toWorld(page, view);
        await fit(page, view.n);
        const hidden = await clear(page, [v]);
        await pin(page, v);
        await bare(page);
        await wait(1500);
        console.log(view.n, 'held at', view.t, 'hid', hidden);
        keep(view, await snap(page, dir, view.n));
      }
      await restore(page);
    } catch (e) {
      console.log('FAILED: the way aboard did not play:', String(e.message || e).split('\n')[0]);
    }
  }

  // The pairs: every frame with a shot of ours in the folder, this run's or an earlier one's, so a
  // run with ONLY still leaves a pair for every frame shot so far.
  console.log('shot this run:', made.map(([n]) => n).join(' ') || 'none');
  for (const view of [...OUTSIDE, ...SCENE, ...INSIDE, ...LIFTOFF, ...ORBIT].sort((a, b) => a.n.localeCompare(b.n))) {
    const file = path.join(dir, `${view.n}.png`);
    console.log('pair', existsSync(file) ? pair(view.n, file, { missing: view.missing ?? null, note: view.note ?? null }) : `${view.n}: no shot yet`);
  }
};
