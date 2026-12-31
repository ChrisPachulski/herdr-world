// The 3D view can arrive after the session window.
import { THREE } from '../storyboard/rig.js';
import { buildDeck, EYE, BOARD } from './deck.js';
import { START, CZ } from './bowl.js';
import { createFleet } from './fleet.js';
import { createBuilds, readyShips } from './builds.js';
import { createTow } from './tow.js';
import { createPodium } from './podium.js';
import { createCrew } from './crew.js';
import { loadFigure } from './people/figure.js';
import { createPilots } from './people/pilots.js';
import { twinsOf } from './people/aboard.js';
import { createSorties } from './sorties.js';
import { createFar } from './ships/far.js';
import { createVoyage } from './voyage.js';
import { globeOf } from './living.js';
import { createRing } from './wall.js';
import { createGlow } from './glow.js';
import { createWalker } from './walker.js';
import { createTargets } from './targets.js';
import { loadShip } from './ships/index.js';
import { tickBays, doorOpen, galleryLamp } from './bays.js';
import { mirrorHolograms, cutting } from './mirror.js';
import { seeBanners, renderBanners, LABELS } from './upright.js';
import { cutTransmission, dropTransmission } from './transmission.js';
import { FRAME } from './floorplan.js';
import { GRAPHICS, createCadence } from './graphics.js';
import { createSound, NEAR } from './sound.js';
import { rehearse, pictures as smallPictures } from './rehearse.js';

export function createHangar(hud, canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: GRAPHICS.antialias, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, GRAPHICS.pixelRatio));   // the level's most pixels per CSS pixel (graphics.js)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = GRAPHICS.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;              // redrawn when a bay is rebuilt and while a ship is flying
  if (GRAPHICS.transmission) cutTransmission(renderer);   // what is seen through glass is drawn again only where the glass reads it
  else dropTransmission();                             // no glass hull shows what is behind it, so the pass is never drawn
  if (GRAPHICS.mirror) cutting(renderer);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 4000);
  // The main renderer draws world labels separately while the owner is in the open hall.
  camera.layers.enable(LABELS);
  const deck = buildDeck(scene, renderer);
  scene.add(galleryLamp());
  const wall = createRing(scene, 0, BOARD.y, CZ, BOARD);
  const eyeAt = new THREE.Vector3();                // the eye's place in the world, for the ring's size
  const tow = createTow(scene, deck.door);
  let crew = null;
  const fleet = createFleet(deck, () => {
    renderer.shadowMap.needsUpdate = true;
    crew?.refresh();
  }, { tow, scene });
  crew = GRAPHICS.crew ? createCrew(scene, fleet, camera) : null;   // scenery: a level may go without it
  let voyage = null;
  let pilots = null;                                  // the ships' pilots, once their figure is read; with the crew, and `?pilots=0` leaves them out to compare
  const walker = createWalker(camera, canvas, () => hud.busy() || voyage.busy(), () => fleet.walk(), doorOpen, () => (voyage?.scene() ? [] : [...(crew?.bodies() ?? []), ...(pilots?.bodies() ?? [])]), () => fleet.towing());
  const podium = createPodium({ deck, renderer, camera, walker, seen: () => !voyage?.scene() });
  // The holograms the gallery's glass reflects: the projections over the berths, the podium's beams
  // and the ship on show over it, drawn into the glass's probes with their depth (mirror.js).
  const podiumBeams = { root: deck.podium.beams };   // the emitter's beams up to the ship on show
  mirrorHolograms(() => {
    const ship = podium.hologram(renderer.getPixelRatio() * window.innerHeight);
    return [...fleet.holograms(), podiumBeams, ...(ship ? [ship] : [])];
  });
  // The hangar is drawn with its glow where the graphics level has it; `?glow=0` draws it plain, to compare.
  const glowing = GRAPHICS.glow && new URLSearchParams(window.location.search).get('glow') !== '0';
  const glow = createGlow(renderer);
  const sorties = createSorties(scene, fleet, {
    shadow: () => {
      renderer.shadowMap.needsUpdate = true;
    },
  });
  voyage = createVoyage({ canvas, camera, scene, sorties, walker, openPanel: (key) => hud.openPanel(key), panelOpen: () => hud.panelOpen(), panelKey: () => hud.panelKey(), toast: (message) => hud.toast(message), launch: (body) => hud.launch(body), reply: (key) => hud.reply(key), newSpace: (asked) => hud.newSpace(asked), keep: (space, world) => hud.keepWorld(space, world), hangar: { busy: () => fleet.towing() && !hud.busy(), rush: () => fleet.rush() } });

  // A docked ship far off is drawn as its far version; `?far=0` draws every ship in full, to compare.
  const far = new URLSearchParams(window.location.search).get('far') === '0' ? null : createFar(camera, {
    ships: () => sorties.list().filter((ship) => ship.state === 'docked').map(({ key }) => ({ key, craft: sorties.craft(key).craft })),
    held: () => voyage.holding(),
    height: () => window.innerHeight * renderer.getPixelRatio(),
    settled: () => hangar.done !== '',              // the ships stand in place (readyHangar)
  });

  // A ship whose space has closed is not taken back to the stores while it is out flying or
  // the owner is aboard it; it goes once it is home and empty.
  fleet.holdWith((key) => {
    const flight = sorties.track(key);
    return (flight && flight.state !== 'docked') || voyage.holding() === key;
  });
  // Nor is any ship moved to another berth while one is flying under its own power or the owner
  // is aboard one: the layout waits for it to settle. A ship away beyond the mouth does not hold
  // it up; it comes home to wherever its berth has gone.
  fleet.pinWith((key) => {
    const flight = sorties.track(key);
    return (flight && flight.state !== 'docked' && flight.state !== 'away') || voyage.holding() === key;
  });

  // What is so now, for the ships' sounds (sound.js): where the eye is and which way its right
  // hand points, the ships off their berths, the docked one the owner stands by, and the trip.
  const sound = createSound();
  hud.hearing(sound);
  const ear = { eye: new THREE.Vector3(), right: new THREE.Vector3() };
  function listen() {
    camera.getWorldPosition(ear.eye);
    ear.right.setFromMatrixColumn(camera.matrixWorld, 0);
    const trip = voyage.heard();
    const flights = [];
    let beside = null;
    for (const ship of sorties.list()) {
      if (ship.state === 'docked') {
        const off = trip.aboard || !ship.box ? Infinity : ship.box.distanceToPoint(ear.eye);
        if (off < NEAR && (!beside || off < beside.off)) beside = { id: ship.id, at: ship.home, off };
      } else if (ship.state !== 'away') {
        const { t, at, vanish } = sorties.track(ship.key);
        flights.push({ key: ship.key, id: ship.id, state: ship.state, t, at, fades: vanish });
      }
    }
    sound.tick({ ...ear, ...trip, flights, beside, reading: hud.panelOpen() });
  }

  const query = new URLSearchParams(window.location.search);
  const numbers = (name) => (query.get(name) || '').split(',').map(Number);
  let state = null;
  let live = false;
  let toDrop = query.get('drop')?.split(':') ?? null;   // [ship, area]: tried each frame until the ship is in its bay

  const controller = {
    camera, fleet, walker, podium,
    ships: () => sorties.list(),
    board: (key) => voyage.board(key),
    helm: (key) => voyage.helm(key),
    away: () => voyage.busy(),
    here: () => voyage.here(),
    screen: () => voyage.screen(),
    flyTo: (world, key) => voyage.flyTo(world, key),
    flying: () => voyage.space(),
    globe: (planet) => globeOf(renderer, planet),
    travelling: () => voyage.travelling(),
    pilots: () => pilots,
  };
  hud.attach({ ...controller, targets: createTargets(controller) });

  function redraw() {
    if (state) wall.draw(state, Date.now(), live);
  }

  // Load just the ships with berths. A late batch must not put back an old
  // snapshot, nor should one unavailable ship keep the others out of the hall.
  // Each ship's hulls are built as its file arrives, one build a task (builds.js), so the time
  // between files is used and a frame can be drawn between two builds; the fleet takes them as
  // its ships stand. Each build asks the newest state whether its hull is still wanted.
  let latest = null;
  const unavailable = new Set();
  const builds = createBuilds();
  // Each hull's shaders are asked for as soon as it is built, off the page's thread where the browser
  // can, while the other files still arrive. The ships are first shown once those are made: drawn
  // before, the first picture of them made every one in turn, with the page held.
  const HULL_WAIT = 20000;                            // milliseconds the ships are held back for that, at most
  let hulls = Promise.resolve();                      // settled once every hull built so far has its shaders
  function prepare(id, wanted) {
    const craft = fleet.prepare(id, wanted);
    if (craft) hulls = Promise.all([hulls, renderer.compileAsync(craft, camera, scene).catch((error) => console.error('FAILED: a hull did not compile ahead.', error))]);
    return craft;
  }
  async function update(next) {
    latest = next;
    await readyShips({
      state: next, loadShip, prepare, builds, newest: () => latest, unavailable,
      failed: (id, error) => {
        console.warn('The ship ' + id + ' could not be loaded.', error);
        hud.toast('A ship could not load. Its sessions are still available.');
      },
    });
    await Promise.race([hulls, new Promise((done) => setTimeout(done, HULL_WAIT))]);
    if (latest !== next) return;
    state = next;
    fleet.update(next);
    const moving = fleet.moving();
    podium.idle((next.free ?? []).filter((id) => !moving.has(id)));
    voyage.update(next);
    redraw();
  }

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }

  // The ship the owner stands looking at is made ready to board: its room built and its shaders
  // compiled and first drawn before F, which otherwise held the first picture aboard up by as much
  // as three seconds. Only with the view at rest, where the moment the build takes is not seen, and
  // left off where the owner moves on. A ship whose rooms take seconds to build (interior.slow) is
  // left until it is boarded at a level without `views`.
  const REST = 250;                                   // milliseconds the view rests on a ship first
  const AT_HAND = 30;                                 // metres from a ship it is made ready within, at a level without `views`
  const rested = { at: new THREE.Vector3(), turn: new THREE.Quaternion(), key: null, since: 0 };
  function readyFaced(now) {
    const key = voyage.flying() || hud.busy() ? null : hud.faced();
    const moved = rested.at.distanceToSquared(camera.position) > 1e-5 || Math.abs(rested.turn.dot(camera.quaternion)) < 0.99999;
    rested.at.copy(camera.position);
    rested.turn.copy(camera.quaternion);
    if (key !== rested.key || moved) {
      rested.key = key;
      rested.since = now;
      return;
    }
    if (!key || now - rested.since < REST) return;
    const ship = sorties.list().find((entry) => entry.key === key);
    const { interior } = sorties.craft(key)?.craft.userData.spec ?? {};
    if (!GRAPHICS.views && (interior?.slow || !(ship?.box?.distanceToPoint(camera.position) < AT_HAND))) return;
    if (!aheads.has(key)) {
      const room = voyage.ready(key);
      aheads.set(key, room ? readyAhead(room) : null);
      return;
    }
    try {
      if (aheads.get(key)?.next().done) aheads.set(key, null);
    } catch (error) {
      console.error('FAILED: the room ahead was not made ready.', error);
      aheads.set(key, null);
    }
  }
  const aheads = new Map();                           // ship key -> the steps its room is made ready by, or null once they are done
  function* readyAhead(room) {
    const things = yield* readyRoom(room);
    yield* rehearse(renderer, unlike(things), room, [null]);
  }
  // One of each kind among `things`: of a material and a layout of its geometry.
  function unlike(things) {
    const seen = new Set();
    return things.filter((o) => {
      const key = [o.type, !!o.isInstancedMesh, ...[o.material].flat().map((m) => m?.id), ...Object.keys(o.geometry?.attributes ?? {}), ...Object.keys(o.geometry?.morphAttributes ?? {})].join();
      return !seen.has(key) && seen.add(key);
    });
  }

  // Every ship in the hangar is compiled once it is in place, not on first sight: a part first
  // seen while turning round, or on stepping out of a ship, held the picture up by as much as two
  // seconds. At once the first time, and again whenever the ships change, once they have stood still
  // a second.
  const SETTLE = 1000;                                // milliseconds the ships stand unchanged first
  const hangar = { ships: '', since: 0, done: '' };
  function readyHangar(now) {
    const ships = sorties.list().filter((ship) => ship.state === 'docked').map((ship) => ship.key).join();
    if (ships !== hangar.ships) {
      hangar.ships = ships;
      hangar.since = now;
    }
    if (!ships || ships === hangar.done || (hangar.done && now - hangar.since < SETTLE) || voyage.scene()) return;
    hangar.done = ships;
    renderer.compileAsync(scene, camera).catch((error) => console.error('FAILED: the hangar did not compile.', error));
    for (const ship of sorties.list()) sorties.craft(ship.key)?.craft.userData.spec.interior?.kept?.read();   // the rooms joined ahead of time, once the hall is up (ships/fixed.js)
  }

  // A ship's room is drawn only once its shaders are compiled and first used, a few milliseconds a
  // frame: drawn at once, the first picture compiled them all in one frame and held the page up
  // for seconds on boarding a big room (Enterprise engineering, the Bebop's hangar). From the
  // moment of boarding, the room's things are handed to compileAsync a slice a frame (off the
  // page's thread where the browser can), then each program is first used (its uniforms looked up,
  // three's onFirstUse) a slice a frame. Once the owner is in the room and until what is in sight
  // there is done, the picture before it stays on screen; the rest of the room is readied behind its
  // picture, a slice a frame. A room not done in COMPILE_WAIT milliseconds is drawn all the same. A room compiled ahead (readyFaced) is readied again all the same, as its lamps may
  // have changed since: what is already made is only looked up.
  const COMPILE_WAIT = 6000;
  const LONG = 100;                                   // milliseconds of it one frame counts for, at most: the building of a big ship's rooms is not a wait for its shaders
  const COMPILE_SLICE = 4;                            // milliseconds a frame of it, and
  const HELD_SLICE = 24;                              // while the picture is held for it, with nothing moving to be slowed
  const MOST_SLICE = 200;
  let slice = COMPILE_SLICE;
  const readying = new WeakMap();                     // room scene -> its readying (`free` once it is drawn all the same), or 'ready'
  function* readyRoom(room) {
    const things = [];
    room.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) things.push(o); });
    yield* readyThings(things, camera, room);
    return things;
  }
  // `things` compiled for `scene` as `eye` sees it, a slice a frame, then first used; `bind`, when
  // given, is called round each compile to set the renderer and scene up as they will be drawn,
  // and returns what puts them back.
  function* readyThings(things, eye, scene, bind = null) {
    const some = (list) => ({ traverse: (fn) => list.forEach(fn), traverseVisible: () => {} });
    const materials = new Set();
    const waits = [];
    // A dozen things at a time, as many dozens as the frame's slice has room for.
    for (let i = 0; i < things.length;) {
      const until = performance.now() + slice;
      do {
        const dozen = things.slice(i, i + 12);
        i += dozen.length;
        for (const o of dozen) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) materials.add(m);
        const back = bind?.();
        try {
          waits.push(renderer.compileAsync(some(dozen), eye, scene));
        } finally {
          back?.();
        }
      } while (i < things.length && performance.now() < until);
      yield;
    }
    let done = false;
    Promise.all(waits).then(() => { done = true; }, () => { done = true; });
    while (!done) yield;
    const programs = new Set();
    for (const m of materials) {
      for (const program of renderer.properties.get(m).programs?.values() ?? []) programs.add(program);   // glass seen from both sides has two
    }
    let until = performance.now() + slice;
    for (const program of programs) {
      if (performance.now() > until) {
        yield;
        until = performance.now() + slice;
      }
      program.getUniforms();
    }
  }
  // What the room shows of the world outside through its windows and doorway (world/outside.js,
  // world/portal.js) is the hangar drawn into a picture of its own, untoned and in linear colour,
  // so every material in it needs a program of its own for that: drawn at once, the first picture
  // through the windows compiled them all in one frame (1.4 s on the Planet Express). They are
  // readied the same way, after the room's own, from a picture's target and with the boarded hull
  // put out of sight as the windows put it.
  const PICTURE_TARGET = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const pictureEye = new THREE.PerspectiveCamera();
  function* readyOutside(view) {
    const { scene: outside, hull } = view;
    const found = [];
    outside.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) found.push(o); });
    outside.traverse((o) => { if (o.isLine) found.push(o); });   // out of sight or not: a world's path shows for a while and goes
    const things = unlike(found);
    yield* readyThings(things, pictureEye, outside, () => {
      const was = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel(), hull?.visible];
      renderer.setRenderTarget(PICTURE_TARGET);
      if (hull) hull.visible = false;
      return () => {
        renderer.setRenderTarget(was[0], was[1], was[2]);
        if (hull) hull.visible = was[3];
      };
    });
    return things;
  }
  // The hangar as the pictures show it is readied once the ships are in place (readyHangar), a
  // slice a frame and holding nothing up, so that boarding seldom has to wait for it: then only a
  // hull with a lamp of its own, put out of sight, changes what the programs are made for. Then each
  // is drawn once out of sight (rehearse.js), into pictures like the rooms' own (outside.js, portal.js).
  const pictures = { ships: '', steps: null, done: '' };
  function readyPictures() {
    if (pictures.ships !== hangar.done) {
      pictures.ships = hangar.done;
      pictures.steps = hangar.done ? readyHall(pictures.ships) : null;
    }
    if (!pictures.steps) return;
    let finished = false;
    try {
      finished = pictures.steps.next().done;
    } catch (error) {
      console.error('FAILED: the hangar did not compile ahead for the pictures.', error);
      finished = true;
    }
    if (finished) {
      pictures.steps = null;
      pictures.done = pictures.ships;
    }
  }
  function* readyHall(ships) {
    yield* readyShadows();
    const things = yield* readyOutside({ scene, hull: null });
    pictures.done = ships;                          // a room may be shown from here on
    const spare = sorties.list().some(({ key }) => sorties.craft(key)?.craft.userData.spec.interior?.flight?.dockedPicture);
    yield* rehearse(renderer, things, scene, smallPictures(spare ? [4, 2] : [4]));
  }
  // Three draws the shadows with materials of its own. The hall's are first drawn before it has counted
  // the lights there, and with shaders for none; the next time they are drawn they are made again for
  // all of them, and that was in the first picture of the hall seen from aboard.
  function* readyShadows() {
    const casters = [];
    scene.traverseVisible((o) => { if (o.isMesh && o.castShadow && !casters.some((c) => !!c.isInstancedMesh === !!o.isInstancedMesh && !!c.isSkinnedMesh === !!o.isSkinnedMesh)) casters.push(o); });
    const material = new THREE.MeshDepthMaterial({ side: THREE.BackSide });
    yield* readyThings(casters.map((o) => Object.create(o, { material: { value: material } })), pictureEye, scene, () => {
      const [was, fog] = [renderer.getRenderTarget(), scene.fog];
      renderer.setRenderTarget(PICTURE_TARGET);
      scene.fog = null;                             // a shadow is drawn without the scene, so without its fog
      return () => {
        renderer.setRenderTarget(was);
        scene.fog = fog;
      };
    });
  }
  // What is in sight in the room as the owner comes in, then the world outside it; `shown` is called
  // once those are ready, and the rest of the room is readied behind its picture.
  function* readyBoth(room, shown) {
    const sighted = [];
    room.traverseVisible((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) sighted.push(o); });
    yield* readyThings(sighted, camera, room);
    const view = voyage.outside();
    const lit = !!view?.hull?.getObjectByProperty('isLight', true);
    if (view && (pictures.done !== hangar.done || !hangar.done || lit)) yield* readyOutside(view);
    shown();
    yield* readyRoom(room);
    if (view) yield* rehearse(renderer, [], view.scene, smallPictures([4]));   // the sky behind the hall
  }
  function roomHeld(room, now, inside) {
    if (!room) return false;
    let held = readying.get(room);
    if (held === 'ready') return false;
    if (!held) {
      held = { waited: 0, last: now, steps: readyBoth(room, () => { held.free = true; }) };
      readying.set(room, held);
    }
    let finished = false;
    // At least as much of a held frame goes to it as to everything else a frame does, up to MOST_SLICE.
    slice = inside && !held.free ? Math.min(MOST_SLICE, Math.max(HELD_SLICE, now - held.last)) : COMPILE_SLICE;
    try {
      finished = held.steps.next().done;
    } catch (error) {
      console.error('FAILED: the room did not compile ahead.', error);
      finished = true;
    } finally {
      slice = COMPILE_SLICE;
    }
    if (finished) {
      readying.set(room, 'ready');
      return false;
    }
    held.waited += Math.min(now - held.last, LONG);
    held.last = now;
    if (held.waited > COMPILE_WAIT) held.free = true;
    return inside && !held.free;
  }

  renderer.info.autoReset = false;                    // counted over the whole frame: the world, then the podium's projection and its glow
  const cadence = createCadence();
  let last = performance.now();
  let hearing = true;
  function frame(now) {
    requestAnimationFrame(frame);                     // asked for first, so a frame that fails cannot stop the next one
    const panel = hud.panelOpen() || hud.searching() || !!document.body.dataset.systems;
    const active = fleet.towing() || !!podium.mode() || voyage.travelling() || (!panel && (voyage.flying() || walker.moving()));
    const step = cadence(now, { hidden: document.hidden, active, panel });
    if (!step) return;
    if (step.draw) renderer.info.reset();
    const dt = Math.min(FRAME, (now - last) / 1000);
    last = now;
    if (!voyage.flying()) walker.update(dt);
    fleet.tick(now / 1000);
    if (crew && !voyage.scene()) {
      // The crew is scenery. If it ever fails it is stood down where it is, and says so once.
      try {
        crew.tick(dt, now / 1000);
      } catch (error) {
        console.error('FAILED: the roaming crew stopped and has been stood down.', error);
        crew = null;
      }
    }
    if (pilots && !voyage.scene()) {
      // Scenery as the crew is: if they ever fail they are stood down, and say so once.
      try {
        pilots.tick(dt, now / 1000);
      } catch (error) {
        console.error('FAILED: the pilots stopped and have been stood down.', error);
        pilots = null;
      }
    }
    sorties.tick(dt, now / 1000);
    if (tow.tick(dt, now / 1000)) renderer.shadowMap.needsUpdate = true;
    podium.tick(now / 1000, dt, panel);
    if (toDrop && live && voyage.drop(toDrop[0], toDrop[1] || null)) {
      hud.start(false);
      toDrop = null;
    }
    voyage.tick(dt, now / 1000);
    far?.tick(now / 1000, !!voyage.scene());
    if (hearing) {
      // Scenery to the ear: if it ever fails it goes quiet, and says so once.
      try {
        listen();
      } catch (error) {
        console.error('FAILED: the ships\' sounds stopped.', error);
        hearing = false;
        sound.choose('off');
      }
    }
    deck.streaks.aim(camera);
    if (deck.space.tick(now / 1000, renderer.getPixelRatio())) renderer.shadowMap.needsUpdate = true;   // the sun has moved on round the hangar
    if (!voyage.scene()) wall.fit(camera.getWorldPosition(eyeAt));
    const overlay = !voyage.scene() && seeBanners(camera, fleet.plan(), !voyage.flying()) && !podium.mode();
    // Capture the mirror after navigation, ships and lighting have reached their poses for this frame.
    const flying = sorties.list().some((ship) => ship.state !== 'docked' && ship.state !== 'away');
    const moving = fleet.towing() || flying;
    if (!voyage.scene()) tickBays(dt, { owner: camera.position, eye: camera, crew: crew?.where() ?? [], renderer: step.draw ? renderer : null, scene, seconds: now / 1000, state, moving });
    hud.frame();
    if (!step.draw) return;
    if (!voyage.room()) readyFaced(now);               // it may draw on the page itself, so only where the whole frame is drawn after it
    readyHangar(now);
    const room = voyage.room();
    // Nobody is in two places: a pilot of the hall whose figure is aboard with the owner is out of sight
    // while the owner is inside. The pilots' own tick, which rests meanwhile, shows it again as the owner
    // steps out.
    if (pilots && room && voyage.scene() === room) for (const pilot of twinsOf(pilots.where(), voyage.aboard())) pilot.copy.root.visible = false;
    const holding = roomHeld(room, now, !!room && voyage.scene() === room);
    if (!room) readyPictures();                        // not from aboard: a room is drawn as fast as it goes, and what this waits for would hold its picture up
    if (holding) return;
    voyage.prerender(renderer);                         // every level: it bakes the system's sky and draws what the cabin's windows show, which a flight needs
    if (overlay) camera.layers.disable(LABELS);
    else camera.layers.enable(LABELS);
    renderer.render(voyage.scene() ?? scene, camera);
    camera.layers.enable(LABELS);
    podium.render(voyage.here()?.ship === 'tie');
    if (overlay) renderBanners(renderer, scene, camera, [wall.object, deck.space.chart, podium.board(), ...fleet.holograms().filter((unit) => unit.solid).map((unit) => unit.root)]);
    if (glowing && !voyage.scene() && !podium.mode()) glow.render();
  }

  // The owner arrives in the plaza, facing the podium with the fleet round it. `?at=x,z` (or
  // x,y,z: a terrace is y 7) stands them elsewhere, on the floor there nearest that height.
  const arrive = query.has('at') ? numbers('at') : [START.x, START.z];
  const [ax, ay, az] = arrive.length === 3 ? arrive : [arrive[0], 0, arrive[1]];
  const [lx, ly, lz] = query.has('look') ? numbers('look') : [0, 6, CZ];
  walker.go(new THREE.Vector3(ax, ay, az), new THREE.Vector3(lx, ly, lz), 0);
  if (query.has('at')) hud.start(false);
  const spot = JSON.parse(sessionStorage.getItem('herdr-world-spot') || 'null');
  sessionStorage.removeItem('herdr-world-spot');
  if (spot && Date.now() - spot.at < 30000 && !query.has('at')) {
    walker.go(new THREE.Vector3(spot.x, spot.y ?? 0, spot.z), new THREE.Vector3(spot.x - Math.sin(spot.yaw) * 10, (spot.y ?? 0) + EYE, spot.z - Math.cos(spot.yaw) * 10), 0);
    hud.start(false);
  }
  window.addEventListener('resize', resize);
  setInterval(() => {
    fleet.recheck();
    redraw();
  }, 5000);
  resize();
  requestAnimationFrame(frame);
  window.herdrWorld = { renderer, scene, camera, fleet, walker, sorties, voyage, crew, tow, podium, sound, far, pilots: () => pilots };
  if (GRAPHICS.crew && query.get('pilots') !== '0') {
    loadFigure(new URL('./people/pilot.glb', import.meta.url)).then((figure) => {
      pilots = createPilots(scene, figure, () => ({ spaces: fleet.spaces(), berths: fleet.berths(), flight: (key) => sorties.track(key), walk: fleet.walk(), plan: fleet.plan(), droids: crew?.where() ?? [], ships: sorties.list() }), camera);
    }).catch((error) => console.error('FAILED: the pilots\' figure did not load.', error));
  }

  return {
    walker, update,
    setLive(value) {
      live = value;
      if (!live) redraw();
    },
  };
}
