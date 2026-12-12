// The ship podium in the middle of the deck. A new space starts here, and while the New space
// sheet is open the ship picked for it is shown as a projection (hologram.js) on the left of
// the screen, the sheet on the right. Opened on the deck near the podium, the view glides
// round to frame the podium's own projection on the left, and glides back to where the
// owner stood when the sheet closes. Opened anywhere else (a seat, far down the deck), the
// same projection is drawn on a stage of its own over the dimmed world. Either way the
// ship's name, class, source, true size and what is inside it stand round it as callouts,
// it turns by itself, a drag turns it, a scroll zooms it a little, and a few idle seconds
// later it eases back to turning. With the sheet shut the podium shows, one after another, the
// ships waiting in the stores for a space, each with its name on a board over it.
import { THREE, sign, text, fitFont } from '../storyboard/rig.js';
import { CZ as HUB_Z, EYE, EMIT, T, FACE } from './deck.js';
import { CATALOG as SHIPS } from './ships/catalog.js';
import { createProjector, LIFT, POOL } from './hologram.js';
import { split, hullSpot, scaleBar } from './holofacts.js';

const EMIT_Y = EMIT;                                // the top of the podium's emitter column
const IDLE_SIZE = 13;                               // metres a stores ship is projected at, its length or its height, the larger
const NAMES_R = 17.5;                               // metres from the podium's middle to the ring of the stores ships' names on the floor
const IDLE_EVERY = 9;                               // seconds each stores ship is shown for
const IDLE_TURN = 0.3;                              // radians a second it turns
const REACH = 42;                                   // metres from the podium within which the deck's own projection is framed
const BACK = 19;                                    // metres the view stands back from the podium's middle to frame it
const GLIDE = 950;                                  // milliseconds the view takes to glide round
const AUTO = 0.42;                                  // radians a second the projection turns by itself
const IDLE = 3.2;                                   // seconds after the last drag or scroll before it turns by itself again
const FILL = 0.84;                                  // how much of the room left for the hull it takes at zoom 1
const ZOOM = [0.75, 1.4];                           // the least and most a scroll zooms it
const TIP = 0.2;                                    // radians a drag up or down tips it, at most
const TILT = 0.26;                                  // radians the stage looks down at the projection
const SPAN = [3, 22];                               // metres the deck's projection may be drawn, shortest and longest
const TURNS = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);

const quadVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

function quadMaterial(fragmentShader, uniforms, blending = THREE.NoBlending) {
  return new THREE.ShaderMaterial({ uniforms, vertexShader: quadVertex, fragmentShader, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
}

// The glow round the projection: drawn again on its own at half size, blurred at a quarter
// and again at an eighth, and laid back over the screen.
function createBloom() {
  const target = (scale, depthBuffer = false) => ({ scale, rt: new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer }) });
  const src = target(2, true);                       // with depth, so the hull hides its insides from the glow too
  const near = [target(4), target(4)];
  const far = [target(8), target(8)];
  const blur = quadMaterial(/* glsl */ `
    uniform sampler2D tMap;
    uniform vec2 uStep;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tMap, vUv) * 0.227027;
      c += (texture2D(tMap, vUv + uStep * 1.3846) + texture2D(tMap, vUv - uStep * 1.3846)) * 0.3162162;
      c += (texture2D(tMap, vUv + uStep * 3.2308) + texture2D(tMap, vUv - uStep * 3.2308)) * 0.0702703;
      gl_FragColor = c;
    }
  `, { tMap: { value: null }, uStep: { value: new THREE.Vector2() } });
  const lay = quadMaterial(/* glsl */ `
    uniform sampler2D tNear, tFar;
    uniform float uNear, uFar;
    varying vec2 vUv;
    void main() {
      gl_FragColor = vec4(texture2D(tNear, vUv).rgb * uNear + texture2D(tFar, vUv).rgb * uFar, 1.0);
    }
  `, { tNear: { value: null }, tFar: { value: null }, uNear: { value: 0.6 }, uFar: { value: 0.8 } }, THREE.AdditiveBlending);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur);
  quad.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(quad);
  const still = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return {
    flat,
    still,
    quad,
    lay,
    // Bloom `scene` seen by `camera` over `region` of the screen (CSS pixels, from the top left).
    run(gl, scene, camera, region, full) {
      for (const entry of [src, ...near, ...far]) {
        const w = Math.max(1, Math.round(region.w / entry.scale));
        const h = Math.max(1, Math.round(region.h / entry.scale));
        if (entry.rt.width !== w || entry.rt.height !== h) entry.rt.setSize(w, h);
      }
      const clear = gl.getClearAlpha();
      const colour = gl.getClearColor(new THREE.Color());
      gl.setRenderTarget(src.rt);
      gl.setClearColor(0x000000, 0);
      gl.clear(true, true, false);
      gl.render(scene, camera);
      gl.setClearColor(colour, clear);
      for (const [from, pair] of [[src.rt, near], [near[1].rt, far]]) {
        blur.uniforms.tMap.value = from.texture;
        blur.uniforms.uStep.value.set(1 / pair[0].rt.width, 0);
        quad.material = blur;
        gl.setRenderTarget(pair[0].rt);
        gl.render(flat, still);
        blur.uniforms.tMap.value = pair[0].rt.texture;
        blur.uniforms.uStep.value.set(0, 1 / pair[1].rt.height);
        gl.setRenderTarget(pair[1].rt);
        gl.render(flat, still);
      }
      lay.uniforms.tNear.value = near[1].rt.texture;
      lay.uniforms.tFar.value = far[1].rt.texture;
      gl.setRenderTarget(null);
      gl.setViewport(region.x, full.h - region.y - region.h, region.w, region.h);
      quad.material = lay;
      gl.render(flat, still);
    },
  };
}

// `seen()` says whether the deck is being drawn at all (not while the owner is aboard or away).
export function createPodium({ deck, renderer, camera, walker, seen = () => true }) {
  const el = (id) => document.getElementById(id);
  const projector = createProjector();
  let painted = null;                               // the ship the callouts and the framing were last made for
  const holo = new THREE.Scene();
  holo.add(projector.root);
  const stageCam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
  const bloom = createBloom();
  // The world under the projection is dimmed: a little on the deck, where the podium is part
  // of the picture, and almost wholly under the stage, which is the projection's own, with
  // a pool of the projector's light in it. On the deck the bands behind the title and the
  // callouts (uTop and uFoot, measured up from the stage's foot) are darkened nearly as far,
  // so none of the deck's lettering runs behind theirs.
  const dim = quadMaterial(/* glsl */ `
    varying vec2 vUv;
    uniform vec4 uStage;
    uniform float uDark, uPool, uBands, uTop, uFoot;
    void main() {
      vec2 at = (vUv - uStage.xy) / uStage.zw;
      float pool = exp(-pow(length((at - vec2(0.5, 0.32)) * vec2(1.0, 1.5)), 2.0) * 3.0) * uPool;
      float bands = max(smoothstep(uTop - 0.08, uTop, at.y), 1.0 - smoothstep(uFoot, uFoot + 0.08, at.y)) * step(at.x, 1.0) * uBands;
      gl_FragColor = vec4(mix(vec3(0.004, 0.01, 0.022), vec3(0.02, 0.07, 0.13), pool), min(0.985, uDark + bands));
    }
  `, { uStage: { value: new THREE.Vector4(0, 0, 0.5, 1) }, uDark: { value: 0.8 }, uPool: { value: 1 }, uBands: { value: 0 }, uTop: { value: 0.8 }, uFoot: { value: 0.2 } }, THREE.NormalBlending);

  let shown = null;                                 // the ship id picked on the sheet, or null
  let spare = [];                                   // the ships in the stores, shown in turn while the sheet is shut
  let idleAt = -Infinity;                           // when the stores ship on show was put up
  let idleOn = null;                                // the stores ship on show, or null
  let idleAngle = 0;
  let idleSpan = IDLE_SIZE;                         // metres to one of the stores ship's lengths
  let idleHigh = 1;                                 // its height, in its lengths
  let board = null;                                 // its name board over the projection
  const boardHolder = new THREE.Group();
  deck.podium.group.add(boardHolder);
  // The ring of names on the floor round the dais: every ship in the stores, the one on show lit.
  const names = new THREE.Group();
  deck.podium.group.add(names);
  let named = '';
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.09), new THREE.MeshBasicMaterial({ color: T.holo, transparent: true, opacity: 0.95, fog: false, depthWrite: false }));
  mark.rotation.order = 'YXZ';
  mark.visible = false;
  names.add(mark);
  function paintNames() {
    const key = spare.join();
    if (key === named) return;
    named = key;
    for (const child of [...names.children]) {
      if (child === mark) continue;
      child.geometry.dispose();
      child.material.map?.dispose();
      child.material.dispose();
      child.removeFromParent();
    }
    spare.forEach((id, i) => {
      const spec = SHIPS.find((ship) => ship.id === id);
      const word = (spec?.name ?? id).toUpperCase();
      const a = (i / spare.length) * Math.PI * 2;
      const span = Math.min(6, (Math.PI * 2 * NAMES_R) / spare.length - 0.6);
      const plate = sign(names, span, 0.85, (g, w, h) => {
        text(g, word, w / 2, h * 0.74, { font: fitFont(g, word, w * 0.96, Math.round(h * 0.7), FACE, 700, 5), color: '#FFFFFF', align: 'center', track: '5px' });
      }, { x: Math.sin(a) * NAMES_R, y: 0.05, z: Math.cos(a) * NAMES_R, ppm: 80, transparent: true, fog: false });
      plate.rotation.set(-Math.PI / 2, 0, a);
      plate.material.depthWrite = false;
      plate.material.opacity = 0.55;
      plate.material.color.set('#9FC4EA');
      plate.userData.ship = id;
      plate.userData.angle = a;
    });
  }
  function lightNames(on) {
    let lit = null;
    for (const child of names.children) {
      if (child === mark) continue;
      const hot = child.userData.ship === on;
      child.material.opacity = hot ? 1 : 0.55;
      child.material.color.set(hot ? '#FFFFFF' : '#9FC4EA');
      if (hot) lit = child;
    }
    mark.visible = !!lit;
    if (lit) {
      const a = lit.userData.angle;
      const r = NAMES_R - 0.55;
      mark.position.set(Math.sin(a) * r, 0.055, Math.cos(a) * r);
      mark.rotation.set(-Math.PI / 2, a, 0, 'YXZ');
    }
  }
  let facts = null;
  let mode = null;                                  // null (sheet shut), 'deck' or 'stage'
  let back = null;                                  // where the owner stood on the deck before the glide
  let layout = split(window.innerWidth, window.innerHeight);
  let spot = { x: 0, y: 0, rx: 100, ry: 100 };      // where the hull may be drawn, in screen pixels
  let boxes = null;                                 // the two callouts below the hull, in the stage's pixels
  let deckAim = null;                               // the deck view: its distance from the podium, which way the projection faces, and its size
  let stageAim = null;                              // the stage view: what it was fitted to, its distance and its shift
  let bounds = null;                                // the hull's outline through a whole turn and the emitter's foot, on screen, and what they were measured for
  const turn = { angle: 0, speed: AUTO, tilt: 0, zoom: 1, input: -Infinity, dragging: null };
  let now = 0;
  const v = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  const scratch = new THREE.PerspectiveCamera();
  scratch.rotation.order = 'YXZ';

  function paintFacts() {
    if (!facts) return;
    el('holo-name').textContent = facts.name;
    el('holo-kind').textContent = facts.kind;
    el('holo-source').textContent = facts.source;
    el('holo-size-value').textContent = facts.measure.text.replace(/ [a-z]+$/, '');
    el('holo-size-word').textContent = facts.measure.word;
    el('holo-inside-head').textContent = facts.inside.head;
    el('holo-inside-line').textContent = facts.inside.line;
    el('holo-inside-names').textContent = facts.inside.names;
    el('holo-inside-names').hidden = !facts.inside.names;
  }

  function place() {
    layout = split(window.innerWidth, window.innerHeight);
    const sheet = el('founder');
    for (const [name, box] of [['stage', layout.stage], ['sheet', layout.sheet]]) {
      for (const key of ['x', 'y', 'w', 'h']) sheet.style.setProperty(`--${name}-${key}`, `${box[key]}px`);
    }
    sheet.dataset.split = layout.side ? 'side' : 'stack';
    measure();
  }

  // Where the hull may be drawn: below the title and above the callouts, in screen pixels.
  function measure() {
    const stage = layout.stage;
    const title = el('holo-title').getBoundingClientRect();
    const calls = el('holo-calls').getBoundingClientRect();
    const top = Math.max(0, title.bottom - stage.y);
    const bottom = calls.height ? Math.max(0, stage.y + stage.h - calls.top) : 0;
    const at = hullSpot(stage, top, bottom, layout.side ? 22 : 8);
    spot = { x: stage.x + at.x, y: stage.y + at.y, rx: at.rx, ry: at.ry };
    stageAim = null;
    const rect = (id) => {
      const r = el(id).getBoundingClientRect();
      return { x: r.left - stage.x, y: r.top - stage.y, w: r.width, h: r.height };
    };
    boxes = { size: rect('holo-size'), inside: rect('holo-inside') };
    dim.uniforms.uTop.value = 1 - (title.bottom + 8 - stage.y) / stage.h;
    dim.uniforms.uFoot.value = calls.height ? 1 - (calls.top - 8 - stage.y) / stage.h : 0;
    bounds = null;
    el('holo-leads').setAttribute('viewBox', `0 0 ${stage.w} ${stage.h}`);
  }

  const shape = () => projector.current()?.shape ?? null;
  const box = () => shape()?.box ?? { min: { x: -0.5, y: 0, z: -0.5 }, max: { x: 0.5, y: 0.3, z: 0.5 } };

  // From a view's own -1 to 1 to screen pixels: the whole window, or the stage's part of it.
  const onWindow = (p) => ({ x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight });
  const onStageRect = (p) => ({ x: layout.stage.x + (p.x + 1) / 2 * layout.stage.w, y: layout.stage.y + (1 - p.y) / 2 * layout.stage.h });

  // The ship's outline on screen through a whole turn: its corners at sixteen turns, as
  // `view` sees them with the projection's root at `root`.
  function outline(view, root, toScreen) {
    const { min, max } = box();
    const high = max.y - min.y;
    const points = shape()?.points ?? [min, max];
    const out = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
    const lift = new THREE.Matrix4().makeTranslation(0, LIFT + high / 2, 0);
    const drop = new THREE.Matrix4().makeTranslation(0, -high / 2, 0);
    for (const angle of TURNS) {
      m.copy(root).multiply(lift).multiply(spin.makeRotationY(angle)).multiply(drop);
      for (const point of points) {
        const p = toScreen(v.copy(point).applyMatrix4(m).project(view));
        out.l = Math.min(out.l, p.x);
        out.r = Math.max(out.r, p.x);
        out.t = Math.min(out.t, p.y);
        out.b = Math.max(out.b, p.y);
      }
    }
    return out;
  }
  const fitOf = (out) => Math.min((spot.rx * 2 * FILL) / Math.max(1, out.r - out.l), (spot.ry * 2 * FILL) / Math.max(1, out.b - out.t));

  // The board over a stores ship on show: its name, its class, and that it waits for a space.
  function paintBoard(spec) {
    if (board) {
      board.geometry.dispose();
      board.material.map?.dispose();
      board.material.dispose();
      board.removeFromParent();
      board = null;
    }
    if (!spec) return;
    const high = box().max.y - box().min.y;
    idleHigh = high;
    idleSpan = IDLE_SIZE / Math.max(1, high);
    const y = EMIT_Y + idleSpan * (LIFT + high) + 2.4;
    const name = spec.name.toUpperCase();
    const under = `${(spec.role ?? 'Ship').toUpperCase()}  ·  IN THE STORES  ·  READY FOR A NEW SPACE`;
    board = sign(boardHolder, 9, 1.5, (g, w, h) => {
      g.fillStyle = 'rgba(4,14,26,0.82)';
      g.fillRect(0, 0, w, h);
      g.fillStyle = T.holo;
      g.fillRect(0, 0, w, h * 0.05);
      g.fillRect(0, h * 0.95, w, h * 0.05);
      text(g, name, w / 2, h * 0.56, { font: fitFont(g, name, w * 0.9, Math.round(h * 0.46), FACE, 700, 6), color: '#FFFFFF', align: 'center', track: '6px' });
      text(g, under, w / 2, h * 0.84, { font: fitFont(g, under, w * 0.9, Math.round(h * 0.17), FACE, 700, 3), color: T.holo, align: 'center', track: '3px' });
    }, { x: 0, y, z: 0, ppm: 110, transparent: true, fog: false, double: true });
  }

  // The deck view: stand back from the podium on the side the owner is on, raised so the eye
  // looks a little down at the ship, and turned so the ship's outline sits in the spot. The
  // projection is drawn as big as it must be to fill the spot from there, and faces the view.
  function frameDeck() {
    let dx = walker.position.x;
    let dz = walker.position.z - HUB_Z;
    if (Math.hypot(dx, dz) < 1) {
      dx = 0;
      dz = 1;
    }
    const length = Math.hypot(dx, dz);
    const stand = new THREE.Vector3(dx / length * BACK, 0, HUB_Z + dz / length * BACK);
    const distance = Math.hypot(stand.x, stand.z - HUB_Z);
    const face = Math.atan2(stand.x, stand.z - HUB_Z);
    const high = box().max.y - box().min.y;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = window.innerWidth / window.innerHeight;
    scratch.fov = camera.fov;
    scratch.aspect = aspect;
    scratch.near = camera.near;
    scratch.far = camera.far;
    scratch.updateProjectionMatrix();
    let span = 10;
    let eye = 0;
    let yaw = 0;
    let pitch = 0;
    const want = { x: spot.x, y: spot.y };
    const root = new THREE.Matrix4();
    for (let round = 0; round < 7; round += 1) {
      const centre = new THREE.Vector3(0, EMIT_Y + span * (LIFT + high / 2), HUB_Z);
      eye = centre.y + distance * 0.17;
      scratch.position.set(stand.x, eye, stand.z);
      yaw = Math.atan2(-(centre.x - stand.x), -(centre.z - stand.z));
      pitch = Math.atan2(centre.y - eye, distance);
      const ndc = { x: (want.x / window.innerWidth) * 2 - 1, y: 1 - (want.y / window.innerHeight) * 2 };
      for (let i = 0; i < 8; i += 1) {
        scratch.rotation.set(pitch, yaw, 0);
        scratch.updateMatrixWorld(true);
        v.copy(centre).project(scratch);
        yaw -= Math.atan(v.x * tanV * aspect) - Math.atan(ndc.x * tanV * aspect);
        pitch += Math.atan(v.y * tanV) - Math.atan(ndc.y * tanV);
      }
      scratch.rotation.set(pitch, yaw, 0);
      scratch.updateMatrixWorld(true);
      root.compose(new THREE.Vector3(0, EMIT_Y, HUB_Z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face), new THREE.Vector3(span, span, span));
      const out = outline(scratch, root, onWindow);
      span = Math.min(SPAN[1], Math.max(SPAN[0], span * fitOf(out)));
      want.x += spot.x - (out.l + out.r) / 2;
      want.y += spot.y - (out.t + out.b) / 2;
    }
    const look = new THREE.Vector3(stand.x - Math.sin(yaw) * Math.cos(pitch) * 10, eye + Math.sin(pitch) * 10, stand.z - Math.cos(yaw) * Math.cos(pitch) * 10);
    deckAim = { span, distance, face };
    return { stand, look, lift: eye - EYE };
  }

  // The stage view: a camera of its own looking down a little at the ship, far enough back
  // that its outline fills the spot, and shifted so the outline's middle is the spot's.
  function frameStage() {
    const stage = layout.stage;
    const key = `${painted}|${stage.w}x${stage.h}|${spot.x},${spot.y},${spot.rx},${spot.ry}`;
    if (stageAim?.key === key) return;
    const high = box().max.y - box().min.y;
    const centreY = LIFT + high / 2;
    stageCam.aspect = stage.w / stage.h;
    let distance = 4;
    const shift = { x: 0, y: 0 };
    for (let round = 0; round < 7; round += 1) {
      stageCam.position.set(0, centreY + Math.sin(TILT) * distance, Math.cos(TILT) * distance);
      stageCam.lookAt(0, centreY, 0);
      stageCam.setViewOffset(stage.w, stage.h, shift.x, shift.y, stage.w, stage.h);
      stageCam.updateProjectionMatrix();
      stageCam.updateMatrixWorld(true);
      const out = outline(stageCam, new THREE.Matrix4(), onStageRect);
      distance /= fitOf(out);
      shift.x += (out.l + out.r) / 2 - spot.x;
      shift.y += (out.t + out.b) / 2 - spot.y;
    }
    stageAim = { key, distance };
  }

  // A point of the ship, in its own units, on the screen in the stage's own pixels.
  function onStage(point, view, toScreen) {
    const ship = projector.current()?.group;
    if (!ship) return { x: 0, y: 0 };
    const p = toScreen(v.copy(point).applyMatrix4(ship.matrixWorld).project(view));
    return { x: p.x - layout.stage.x, y: p.y - layout.stage.y };
  }

  // The hull's outline through a whole turn at zoom 1 and the point it turns about, and the
  // emitter's foot (its pool, and on the deck the podium's column under it), in the stage's
  // own pixels. Measured again only when the view, the projection or the ship has moved:
  // on the stage once a pick, on the deck each frame of a glide.
  function hullBounds(view, toScreen) {
    const root = projector.root.matrixWorld;
    const key = `${painted}|${view.matrixWorld.elements.map((n) => n.toFixed(3))}|${view.projectionMatrix.elements.map((n) => n.toFixed(4))}|${root.elements.map((n) => n.toFixed(3))}`;
    if (bounds?.key === key) return bounds;
    const out = outline(view, root, toScreen);
    const sx = layout.stage.x;
    const sy = layout.stage.y;
    const c = toScreen(v.setFromMatrixPosition(projector.spin.matrixWorld).project(view));
    let foot = -Infinity;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      foot = Math.max(foot, toScreen(v.set(Math.cos(a) * POOL, 0, Math.sin(a) * POOL).applyMatrix4(root).project(view)).y);
      if (mode === 'deck') foot = Math.max(foot, toScreen(v.set(Math.cos(a) * 2.5, 0.8, HUB_Z + Math.sin(a) * 2.5).project(view)).y);
    }
    bounds = { key, l: out.l - sx, r: out.r - sx, t: out.t - sy, b: out.b - sy, c: { x: c.x - sx, y: c.y - sy }, foot: foot - sy };
    return bounds;
  }

  // The lines from the callouts to the hull: from the size to a scale bar beside the hull,
  // from what is inside to the doorway, the seat or the spot it is beamed aboard from. The
  // same few lines are moved every frame; nothing is made or measured.
  const pin = (id, name, value) => el(id).setAttribute(name, value);
  function paintLeads(view, toScreen) {
    const s = shape();
    el('holo-leads').style.visibility = s && facts && boxes ? '' : 'hidden';
    if (!s || !facts || !boxes) return;
    // The size as a scale bar, as long on screen as the ship is at its middle: under the
    // ship as long as it is long or across, clear of the hull at every turn and of the
    // emitter's foot and above the callouts; or beside it as tall as it is tall, clear of
    // the hull's side at every turn.
    const { min, max } = s.box;
    const word = facts.measure.word;
    const extent = word === 'tall' ? max.y - min.y : word === 'across' ? max.x - min.x : max.z - min.z;
    const ship = projector.current().group;
    const middle = new THREE.Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2).applyMatrix4(ship.matrixWorld);
    const scale = new THREE.Vector3().setFromMatrixScale(ship.matrixWorld).x;
    const across = new THREE.Vector3().setFromMatrixColumn(view.matrixWorld, word === 'tall' ? 1 : 0).normalize();
    const flat = (p) => {
      const q = toScreen(v.copy(p).project(view));
      return { x: q.x - layout.stage.x, y: q.y - layout.stage.y };
    };
    const from = flat(middle);
    const to = flat(middle.clone().addScaledVector(across, extent * scale / 2));
    const half = Math.hypot(to.x - from.x, to.y - from.y);
    const [a, b] = scaleBar({ word, half, hull: hullBounds(view, toScreen), zoom: turn.zoom, wide: layout.stage.w, ceiling: Math.min(boxes.size.y, boxes.inside.y) });
    const door = onStage(s.toUnit(facts.inside.anchor), view, toScreen);
    const { size, inside } = boxes;
    const mid = a;                                  // the bar's foot when it stands, its left end when it lies
    const tick = (p, q) => {
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = -(q.y - p.y) / len * 6;
      const ny = (q.x - p.x) / len * 6;
      return `M${(p.x + nx).toFixed(1)},${(p.y + ny).toFixed(1)}L${(p.x - nx).toFixed(1)},${(p.y - ny).toFixed(1)}`;
    };
    // A line rises from the callout's top edge as near under its point as the edge reaches,
    // then turns to the point.
    const lead = (from, to) => `M${from.x.toFixed(1)},${from.y.toFixed(1)}L${from.x.toFixed(1)},${Math.min(from.y - 14, to.y + 26).toFixed(1)}L${to.x.toFixed(1)},${to.y.toFixed(1)}`;
    const under = (box, to) => ({ x: Math.min(box.x + box.w - 14, Math.max(box.x + 14, to.x)), y: box.y - 4 });
    const sizeFrom = under(size, mid);
    const insideFrom = under(inside, door);
    pin('holo-measure', 'd', `M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}${tick(a, b)}${tick(b, a)}`);
    pin('holo-lead-size', 'd', lead(sizeFrom, mid));
    pin('holo-lead-inside', 'd', lead(insideFrom, door));
    for (const [id, at] of [['holo-dot-size', mid], ['holo-dot-inside', door], ['holo-ring', door]]) {
      pin(id, 'cx', at.x.toFixed(1));
      pin(id, 'cy', at.y.toFixed(1));
    }
  }

  // Dragging across the stage turns the ship and tips it a little; a scroll zooms it.
  const stageEl = el('founder-stage');
  stageEl.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    turn.dragging = { x: event.clientX, y: event.clientY, at: performance.now(), id: event.pointerId };
    turn.speed = 0;
    turn.input = now;
    stageEl.setPointerCapture?.(event.pointerId);
    stageEl.dataset.dragging = 'true';
    event.preventDefault();
  });
  stageEl.addEventListener('pointermove', (event) => {
    const drag = turn.dragging;
    if (!drag || drag.id !== event.pointerId) return;
    const t = performance.now();
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    turn.angle += dx * 0.009;
    turn.tilt = Math.min(TIP, Math.max(-TIP, turn.tilt + dy * 0.003));
    turn.speed = Math.max(-6, Math.min(6, (dx * 0.009) / Math.max(0.008, (t - drag.at) / 1000)));
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.at = t;
    turn.input = now;
  });
  const letGo = (event) => {
    if (!turn.dragging || turn.dragging.id !== event.pointerId) return;
    if (performance.now() - turn.dragging.at > 90) turn.speed = 0;
    turn.dragging = null;
    turn.input = now;
    delete stageEl.dataset.dragging;
  };
  stageEl.addEventListener('pointerup', letGo);
  stageEl.addEventListener('pointercancel', letGo);
  stageEl.addEventListener('wheel', (event) => {
    event.preventDefault();
    turn.zoom = Math.min(ZOOM[1], Math.max(ZOOM[0], turn.zoom * Math.exp(-event.deltaY * 0.0012)));
    turn.input = now;
  }, { passive: false });
  window.addEventListener('resize', () => {
    if (!mode) return;
    place();
    if (mode === 'deck') {
      const go = frameDeck();
      walker.go(go.stand, go.look, 0, go.lift);
    }
  });

  // The stores ship on show over the podium, in the world and kept in its depth, without the
  // sheet's dimming or glow; its light laid on twice (it adds), so with no glow round it it still
  // reads across the hall. Drawn by `view` into whatever is being drawn, `pixels` high.
  function drawIdle(view, pixels, occludeBackEdges = false) {
    const keep = renderer.autoClear;
    renderer.autoClear = false;
    projector.root.position.set(0, EMIT_Y, HUB_Z);
    projector.root.rotation.set(0, 0, 0);
    projector.root.scale.setScalar(idleSpan);
    projector.spin.rotation.set(0, idleAngle, 0, 'XYZ');
    projector.spin.scale.setScalar(1);
    projector.dust.material.uniforms.uSize.value = pixels * 0.0026 * idleSpan;
    projector.root.updateMatrixWorld(true);
    // GreaterDepth lines would also pass behind the TIE's solid doorway jambs.
    const hidden = occludeBackEdges ? [] : null;
    if (hidden) projector.spin.traverse((item) => {
      if (item.isLineSegments && item.visible && item.material.depthFunc === THREE.GreaterDepth) {
        item.visible = false;
        hidden.push(item);
      }
    });
    renderer.render(holo, view);
    renderer.render(holo, view);
    if (hidden) for (const item of hidden) item.visible = true;
    renderer.autoClear = keep;
  }

  return {
    // Project a ship by its id, or none. Its callouts follow once it is on show.
    show(id) {
      if (id === shown) return;
      shown = id;
      idleOn = null;
      idleAt = -Infinity;
      paintBoard(null);
      projector.show(id, now);
    },
    // The ships in the stores, ready for a new space: shown one after another while the sheet is shut.
    idle(ids) {
      const next = [...ids];
      if (next.join() === spare.join()) return;
      spare = next;
      paintNames();
      lightNames(idleOn);
      if (idleOn && !spare.includes(idleOn)) idleAt = -Infinity;
    },
    // The sheet has opened. `onDeck` is true when the owner is walking the deck, not aboard or
    // away; then, near enough to the podium, the deck's own projection is framed. `ships` are
    // traced on demand. Preparing just the next one keeps the other ships in the stores.
    open({ onDeck, ships = [] }) {
      place();
      const near = onDeck && Math.hypot(walker.position.x, walker.position.z - HUB_Z) < REACH;
      mode = near ? 'deck' : 'stage';
      el('founder').dataset.stage = mode;
      document.body.dataset.founder = mode;
      Object.assign(turn, { angle: -Math.PI / 2 - 0.3, speed: AUTO, tilt: 0, zoom: 1, input: -Infinity, dragging: null });
      projector.warm(ships.slice(0, 1));
      if (near) {
        back = { stand: walker.position.clone(), yaw: walker.yaw(), pitch: camera.rotation.x, lift: walker.lift() };
        const go = frameDeck();
        walker.go(go.stand, go.look, GLIDE, go.lift);
      }
    },
    close() {
      if (mode === 'deck' && back) {
        const look = new THREE.Vector3(back.stand.x - Math.sin(back.yaw) * Math.cos(back.pitch) * 10, back.stand.y + Math.sin(back.pitch) * 10, back.stand.z - Math.cos(back.yaw) * Math.cos(back.pitch) * 10);
        walker.go(back.stand, look, GLIDE * 0.8, Math.max(0, back.lift));
      }
      back = null;
      mode = null;
      deckAim = null;
      delete el('founder').dataset.stage;
      delete document.body.dataset.founder;
    },
    mode: () => mode,
    facts: () => facts,
    spot: () => ({ ...spot }),
    aim: () => ({ deck: deckAim, stage: stageAim }),
    tick(seconds, dt = 1 / 60, covered = false) {
      now = seconds;
      // The stores take turns only while the podium can be seen. Leave the
      // current projection in place behind a session without fetching the next.
      if (!mode && !shown && !covered && seen()) {
        if (spare.length && seconds - idleAt > IDLE_EVERY) {
          const next = spare[(spare.indexOf(idleOn) + 1) % spare.length];
          idleAt = seconds;
          if (next !== idleOn) {
            idleOn = next;
            projector.show(next, seconds);
            const following = spare[(spare.indexOf(next) + 1) % spare.length];
            if (following !== next) projector.warm([following]);
          }
        } else if (!spare.length && idleOn) {
          idleOn = null;
          projector.show(null, seconds);
        }
        idleAngle += IDLE_TURN * dt;
      }
      projector.tick(seconds);
      // The ship on show has changed: its callouts, and on the deck a short glide to frame it.
      const on = projector.current()?.id ?? null;
      if (on !== painted) {
        painted = on;
        const spec = SHIPS.find((ship) => ship.id === on);
        facts = spec ? shape().facts : null;
        el('founder-stage').dataset.empty = String(!facts);
        paintFacts();
        if (!mode && !shown) paintBoard(spec ?? null);
        lightNames(on);
        // A ship newly on show stands side on, a little short of broadside and turning into
        // it, so its first frame fills the stage; unless the owner has just turned it by hand.
        if (on && seconds - turn.input > IDLE) {
          const { min, max } = box();
          // A ship as tall as it is long (a TIE's wing panels) hides itself side on: three-quarter.
          const tall = max.y - min.y >= 0.8 * Math.max(max.x - min.x, max.z - min.z);
          turn.angle = (max.z - min.z >= max.x - min.x ? -Math.PI / 2 : 0) - (tall ? Math.PI / 4 : 0.3);
          turn.tilt = 0;
        }
        if (mode) {
          measure();
          if (mode === 'deck') {
            const go = frameDeck();
            walker.go(go.stand, go.look, 450, go.lift);
          }
        }
      }
      if (board) {
        // The board turns to face the owner, wherever they stand round the podium.
        boardHolder.rotation.y = Math.atan2(camera.position.x, camera.position.z - HUB_Z);
        board.visible = !mode && !shown && !!projector.current();
      }
      if (!mode) return;
      // Left alone a few seconds, it eases back to turning by itself and levels off.
      if (!turn.dragging) {
        const idle = seconds - turn.input > IDLE;
        const goal = idle ? AUTO : turn.speed * Math.exp(-dt * 3);
        turn.speed += (goal - turn.speed) * Math.min(1, dt * (idle ? 1.2 : 6));
        if (idle) turn.tilt += (0 - turn.tilt) * Math.min(1, dt * 1.2);
        turn.angle += turn.speed * dt;
      }
      projector.spin.rotation.set(turn.tilt, turn.angle, 0, 'XYZ');
      projector.spin.scale.setScalar(turn.zoom);
    },
    // Drawn after the world: on the deck into it, keeping its depth; on the stage over the
    // world dimmed. Then the glow over either.
    // The ship on show as the hall's glass reflects it (mirror.js mirrorHolograms): the scene it
    // is drawn from, a sphere round it there, and how it is drawn, as the owner's view draws it
    // with the sheet shut, in a picture `pixels` high. Null while none is on show over the podium.
    hologram(pixels) {
      if (mode || !seen() || shown || !projector.current()) return null;
      const half = (idleSpan * (LIFT + idleHigh)) / 2;
      return {
        root: holo,
        sphere: new THREE.Sphere(new THREE.Vector3(0, EMIT_Y + half, HUB_Z), Math.hypot(idleSpan * 0.75, half) + 0.5),
        draw: (gl, view) => drawIdle(view, pixels),
      };
    },
    // The nameplate over the idle podium ship, so open-hall banners behind it do not cover it.
    board() {
      return boardHolder;
    },
    render(occludeBackEdges = false) {
      if (!mode) {
        // Sheet shut: the stores ship on show stands over the podium in the world, kept in its
        // depth, without the sheet's dimming or glow. Its light is laid on twice (it adds), so
        // with no glow round it it still reads across the hall.
        if (!seen() || shown || !projector.current()) return;
        drawIdle(camera, renderer.getPixelRatio() * window.innerHeight, occludeBackEdges);
        return;
      }
      const full = { w: window.innerWidth, h: window.innerHeight };
      const stage = layout.stage;
      const keep = renderer.autoClear;
      renderer.autoClear = false;
      dim.uniforms.uStage.value.set(stage.x / full.w, 1 - (stage.y + stage.h) / full.h, stage.w / full.w, stage.h / full.h);
      dim.uniforms.uDark.value = mode === 'deck' ? 0.6 : 0.975;
      dim.uniforms.uPool.value = mode === 'deck' ? 0 : 1;
      dim.uniforms.uBands.value = mode === 'deck' ? 0.37 : 0.01;
      renderer.setViewport(0, 0, full.w, full.h);
      bloom.quad.material = dim;
      renderer.render(bloom.flat, bloom.still);
      let view = camera;
      let region = { x: 0, y: 0, w: full.w, h: full.h };
      let toScreen = onWindow;
      if (mode === 'deck') {
        const span = deckAim?.span ?? 8;
        projector.root.position.set(0, EMIT_Y, HUB_Z);
        projector.root.rotation.set(0, deckAim?.face ?? 0, 0);
        projector.root.scale.setScalar(span);
        projector.dust.material.uniforms.uSize.value = renderer.getPixelRatio() * full.h * 0.0026 * span;
        projector.root.updateMatrixWorld(true);
        renderer.render(holo, camera);
      } else {
        frameStage();
        projector.root.position.set(0, 0, 0);
        projector.root.rotation.set(0, 0, 0);
        projector.root.scale.setScalar(1);
        projector.dust.material.uniforms.uSize.value = renderer.getPixelRatio() * stage.h * 0.0045;
        projector.root.updateMatrixWorld(true);
        renderer.setViewport(stage.x, full.h - stage.y - stage.h, stage.w, stage.h);
        renderer.clearDepth();
        renderer.render(holo, stageCam);
        view = stageCam;
        region = stage;
        toScreen = onStageRect;
      }
      bloom.run(renderer, holo, view, region, full);
      renderer.setViewport(0, 0, full.w, full.h);
      renderer.autoClear = keep;
      paintLeads(view, toScreen);
    },
  };
}
