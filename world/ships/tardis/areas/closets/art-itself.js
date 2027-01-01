// The gallery's picture of itself, on the pier of the last bay: the room as it is, painted from the corner by the
// far wall over the heads of whoever stands there. It is only ever painted again while nobody is looking at it,
// and as the room then stood: whoever looked, where they stood to look, and behind them one more of the Silents
// (silent.js) than the time before, looking straight out of it. Turned round to, they are never there, which is as
// much as anybody ever remembers of one. Left, the room is painted empty again.
import { THREE } from './kit.js';
import { sighted } from './art-stance.js';
import { age, cover } from './art-paintings.js';
import { selfIn } from '../../self.js';
import { POSES } from '../../silent.js';
import { FURNISHED } from '../../plan.js';

const { PI, abs, atan2, floor, hypot, max, min, tan } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v));

export const MOST = POSES.length;                   // as many as there are ways they stand
// Where it is painted from and what that looks at: from the corner by the far wall, over the rope, the pier it
// hangs on and the arch beside it; and from across the bay, for whoever stands where the first does not show.
export const VIEWS = [
  { eye: { x: -2.6, y: 2.7, d: 17.55 }, aim: { x: 5.0, y: 1.2, d: 12.9 } },
  { eye: { x: 5.4, y: 2.7, d: 17.6 }, aim: { x: -1.6, y: 1.2, d: 14.2 } },
];
const ACROSS = 70;                                  // degrees, side to side
const SHAPE = 4 / 3;
export const AWAY = 0.3;                            // seconds out of sight before it is painted again
const GLANCE = 0.2;                                 // less than this since it was drawn for them, it may still be looked at (a page with a panel over it draws 8 times a second)
const STEP = 0.1;                                   // the most one turn counts for: a page left alone is not a long look away
const BODY = 0.5;                                   // the room one of them takes: half its width, and a little
const APART = 1.2;                                  // from the middle of one to the middle of the next
const CLEAR = 0.55;                                 // off the line from the painter to whoever looked
const OPEN = 0.8;                                   // and off the line from them to the picture
const COUNTED = 0.82;                               // as far as this from the line to another, one of them hides next to none of it
const HID = 30;                                     // how much worse a place is, in metres, for one being right before another there: anywhere else first
const BAY = { x: [-4.5 + 0.16 + BODY, 7.5 - 0.16 - BODY], d: [12.35 + 0.2 + BODY, 18 - 0.1 - BODY] };   // the last bay's floor, a body in from its walls
const BLOCKS = FURNISHED.art.filter((each) => Array.isArray(each));   // what stands in the room (plan.js)
const NEAR = 3.5;                                   // nearer the painter than this whoever looked would fill the picture,
const ROOM = 5;                                     // and the others keep this far off it where the floor lets them, not to stand before everything in it
const WITHIN = 0.52;                                // how far off the middle of the picture, in radians, one is still well in it

///////////////
// When it is painted again
///////////////

// What is kept of it between pictures: the last turn's time, how long it has gone unlooked at, where it was last
// looked at from, how many stood about whoever looked in the last picture, and how many the picture begun last has.
export const sitting = () => ({ last: 0, gone: AWAY, from: null, count: 0, shown: -1 });

// One frame later: t the time, seen whether any of it was looked at in the last, from where { x, d } in the room
// whoever walks it stands (null when they are out of it), ready whether the room is all there to be painted.
// Returns the picture to paint now, { count, you }, or null while the one there stands.
export function watched(s, t, seen, from, ready = true) {
  s.gone = seen ? 0 : s.gone + min(STEP, max(0, t - s.last));
  s.last = t;
  if (seen && from) s.from = { x: from.x, d: from.d };
  if (s.gone < AWAY || !ready) return null;
  // Out of the room they take the company with them.
  if (!from) { s.from = null; s.count = 0; }
  if (s.from) {
    s.count = min(MOST, s.count + 1);
    const you = s.from;
    s.from = null;
    s.shown = s.count;
    return { count: s.count, you };
  }
  if (s.shown !== 0 && !s.count) { s.shown = 0; return { count: 0, you: null }; }
  return null;
}

///////////////
// Where they stand
///////////////

// How far the point p is from the line between a and b.
const off = (p, a, b) => {
  const [ux, ud] = [b[0] - a[0], b[1] - a[1]];
  const along = clamp(((p[0] - a[0]) * ux + (p[1] - a[1]) * ud) / (ux * ux + ud * ud || 1));
  return hypot(p[0] - a[0] - ux * along, p[1] - a[1] - ud * along);
};

// Whether one of them has room to stand with its middle at (x, d): on the last bay's floor, a body clear of its
// walls and of all that stands there.
const free = (x, d) => x >= BAY.x[0] && x <= BAY.x[1] && d >= BAY.d[0] && d <= BAY.d[1] && BLOCKS.every(([bx, bd, a, b]) => (b === undefined ? hypot(x - bx, d - bd) > a + BODY : abs(x - bx) > a + BODY || abs(d - bd) > b + BODY));
// Every place of the bay with that room, a quarter of a metre apart.
const SPOTS = [];
for (let d = BAY.d[0]; d <= BAY.d[1] + 1e-9; d += 0.25) for (let x = BAY.x[0]; x <= BAY.x[1] + 1e-9; x += 0.25) if (free(x, d)) SPOTS.push([x, d]);

// How far from the painter at `view.eye` the place p is, and how far off the middle of what is painted.
const sight = (view, p) => {
  const [ax, ad] = [view.aim.x - view.eye.x, view.aim.d - view.eye.d];
  const [px, pd] = [p[0] - view.eye.x, p[1] - view.eye.d];
  const far = hypot(px, pd);
  return { far, askew: Math.acos(clamp((ax * px + ad * pd) / ((hypot(ax, ad) || 1) * (far || 1)), -1, 1)) };
};
// Where it is painted from for a picture with you { x, d } in it: the first of its places that has you well in
// what is seen from there, and failing both, the one you are not right under that has you nearer the middle.
export function vantage(you) {
  if (!you) return VIEWS[0];
  const p = [you.x, you.d];
  const well = (view) => { const seen = sight(view, p); return seen.far >= NEAR && seen.askew <= WITHIN; };
  const off1 = (view) => { const seen = sight(view, p); return seen.askew + (seen.far < NEAR ? 9 : 0); };
  return VIEWS.find(well) ?? VIEWS.reduce((one, other) => (off1(one) <= off1(other) ? one : other));
}

// Where n of them stand behind you { x, d }, who stand looking at the picture hung at pic { x, d }: two by two,
// each pair further behind and wider than the last, as near that as the room has floor for; APART from you and
// from one another, in the picture as it is painted from `view` and not close under the painter, CLEAR of the
// painter's sight of you and never between you and the picture, and where there is floor for it none before
// another, so that they can be counted. [x, d] each, fewer than n when there is no room.
export function company(pic, you, n, view = vantage(you)) {
  const far = hypot(you.x - pic.x, you.d - pic.d) || 1;
  const back = [(you.x - pic.x) / far, (you.d - pic.d) / far];
  const side = [-back[1], back[0]];
  const at = [you.x, you.d];
  const from = [view.eye.x, view.eye.d];
  const stood = [];
  for (let k = 0; k < n; k += 1) {
    const row = 1 + floor(k / 2);
    const [behind, wide] = [0.45 + 0.9 * row, (k % 2 ? 1 : -1) * (0.7 + 0.3 * row)];
    const want = [at[0] + back[0] * behind + side[0] * wide, at[1] + back[1] * behind + side[1] * wide];
    let [best, least] = [null, Infinity];
    for (const q of SPOTS) {
      const seen = sight(view, q);
      if (seen.far < NEAR || seen.askew > WITHIN || [at, ...stood].some((each) => hypot(q[0] - each[0], q[1] - each[1]) < APART) || off(q, from, at) < CLEAR || off(q, at, [pic.x, pic.d]) < OPEN) continue;
      // Beside you is a worse place than one behind you, and further forward than you a worse one than beside;
      // close under the painter is the worst there is.
      const behind1 = (q[0] - at[0]) * back[0] + (q[1] - at[1]) * back[1];
      const cost1 = hypot(q[0] - want[0], q[1] - want[1]) + (behind1 < -0.3 ? 2.5 : behind1 < 0.3 ? 1 : 0) + (seen.far < ROOM ? 20 + 2 * (ROOM - seen.far) : 0);
      if (cost1 >= least) continue;
      // How much of one of them another hides from the painter, here: 0 next to none of it, 1 all.
      const hid = max(0, ...[at, ...stood].map((each) => 1 - min(off(q, from, each), off(each, from, q)) / COUNTED));
      const cost = cost1 + HID * hid;
      if (cost < least) [best, least] = [q, cost];
    }
    if (best) stood.push([...best]);
  }
  return stood;
}

///////////////
// The painting of it
///////////////

// Laid on with the room's own brush (art-paintings.js cover) over a picture of the room, `bytes` (wide by high,
// four to a point, its first row the lowest), which is its drawing and stays under it: broad where there is nothing
// but wall and floor, closer where there is something, and with a brush of a few hairs on faces, hands and gilding.
// Each is a piece of work short enough to do between two frames.
const FINE = 4;                                     // points of the picture to one of the map of where it is busy
function strokes(pen, W, H, bytes, wide, high, plain) {
  const [w, h] = [floor(wide / FINE), floor(high / FINE)];
  const small = new Float32Array(w * h * 3);
  const busy = new Float32Array(w * h);             // how far apart the lights and darks are about each point of the map
  const light = (at) => bytes[at] * 0.3 + bytes[at + 1] * 0.59 + bytes[at + 2] * 0.11;
  // The map, a band of it at a time.
  const map = (from, to) => () => {
    for (let j = from; j < to; j += 1) for (let i = 0; i < w; i += 1) {
      let [r, g, b, least, most] = [0, 0, 0, 255, 0];
      for (let q = 0; q < FINE; q += 1) for (let p = q % 2; p < FINE; p += 2) { const at = ((high - 1 - (j * FINE + q)) * wide + i * FINE + p) * 4; r += bytes[at]; g += bytes[at + 1]; b += bytes[at + 2]; const l = light(at); least = min(least, l); most = max(most, l); }
      const many = FINE * FINE / 2;
      small.set([r / many, g / many, b / many], (j * w + i) * 3);
      busy[j * w + i] = most - least;
    }
  };
  const cell = (u, v) => clamp(floor(v * h), 0, h - 1) * w + clamp(floor(u * w), 0, w - 1);
  const grey = (i, j) => { const at = (clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)) * 3; return small[at] * 0.3 + small[at + 1] * 0.59 + small[at + 2] * 0.11; };
  const slope = (u, v) => { const [i, j] = [floor(u * w), floor(v * h)]; return [grey(i + 1, j) - grey(i - 1, j), grey(i, j + 1) - grey(i, j - 1)]; };
  // How much there is to draw at a place: within a point of the map and from one to the next.
  const much = (u, v) => { const [gx, gy] = slope(u, v); return max(busy[cell(u, v)], hypot(gx, gy)); };
  // Along an edge where there is one; where there is none, the way a right hand lays it on.
  const way = (u, v) => { const [gx, gy] = slope(u, v); return hypot(gx, gy) > 4 ? atan2(gy, gx) + PI / 2 : -0.62; };
  const soft = (u, v) => { const at = cell(u, v) * 3; return [small[at], small[at + 1], small[at + 2]]; };
  const sharp = (u, v) => { const x = clamp(floor(u * wide), 0, wide - 1); const y = clamp(floor((1 - v) * high), 0, high - 1); const at = (y * wide + x) * 4; return [bytes[at], bytes[at + 1], bytes[at + 2]]; };
  const where = (least, most, colour) => (u, v) => { const k = much(u, v); return k >= least && k < most ? colour(u, v) : null; };
  const tiles = (n) => Array.from({ length: n * n }, (_, k) => [(k % n) / n, floor(k / n) / n, (k % n + 1) / n, (floor(k / n) + 1) / n]);
  const [many, size] = plain ? [0.3, 0.6] : [1, 1];
  const pass = (n, each, colour, how) => tiles(n).map((box, k) => () => cover(pen, W, H, colour, { ...how, n: each * many / (n * n), l: how.l * size, w: how.w * size, way, seed: how.seed + k, box }));
  let sheet = null;
  const drawing = () => {
    sheet = Object.assign(globalThis.document.createElement('canvas'), { width: wide, height: high });
    const on = sheet.getContext('2d');
    const all = on.createImageData(wide, high);
    for (let y = 0; y < high; y += 1) all.data.set(bytes.subarray((high - 1 - y) * wide * 4, (high - y) * wide * 4), y * wide * 4);
    on.putImageData(all, 0, 0);
    pen.drawImage(sheet, 0, 0, W, H);
  };
  // The drawing found again through the paint, before the last of it goes on.
  const found = () => { pen.globalAlpha = 0.55; pen.drawImage(sheet, 0, 0, W, H); pen.globalAlpha = 1; };
  const bands = plain ? 2 : 6;
  return [
    drawing,
    ...Array.from({ length: bands }, (_, k) => map(floor((h * k) / bands), floor((h * (k + 1)) / bands))),
    ...pass(3, 9000, where(0, 13, soft), { l: 30, w: 10, sway: 0.34, tone: 0.045, bristle: 0.12, seed: 301 }),
    ...pass(4, 30000, where(0, 34, soft), { l: 13, w: 4.4, sway: 0.24, tone: 0.04, bristle: 0.1, seed: 311 }),
    ...pass(6, 62000, where(13, 90, sharp), { l: 6, w: 1.9, sway: 0.14, tone: 0.03, bristle: 0, seed: 331 }),
    found,
    ...pass(6, 90000, where(34, 999, sharp), { l: 4, w: 1.25, sway: 0.1, tone: 0.015, bristle: 0, seed: 371 }),
    () => age(pen, W, H, { glaze: 0.03, weave: 0.022, edge: 0.2, seed: 411 }),
  ];
}

// canvas: the mesh the picture is on, w by h metres, in `room`; texture: its canvas; pic: where it hangs { x, d };
// later(task): work for when there is time; whole(): whether the room is all there; shown(): once the picture has
// been changed. Returns what is run each frame with the time and where whoever walks the ship stands in the room
// ({ x, d }, or null out of it).
export function itself({ room, canvas, texture, pic, later, whole = () => true, shown = () => {}, plain = false }) {
  const s = sitting();
  const { width: w, height: h } = canvas.geometry.parameters;
  const ends = [-w / 2, -h / 2, 0, w / 2, h / 2, 0];
  const place = new Float32Array(Array.from({ length: 25 }, (_, k) => [((k % 5) / 4 - 0.5) * w, (floor(k / 5) / 4 - 0.5) * h, 0]).flat());   // five by five points of it
  const [picture, eyeAt] = [new THREE.Matrix4(), new THREE.Vector3()];
  let [seen, taking, job, next, ready] = [false, false, null, null, null];
  // Looked at: some of it in the page's own picture, from before it.
  canvas.onBeforeRender = (renderer, scene, camera) => {
    if (taking || seen || renderer.getRenderTarget()) return;   // (only the page's own picture is anybody looking)
    if (canvas.worldToLocal(eyeAt.setFromMatrixPosition(camera.matrixWorld)).z <= 0) return;
    seen = sighted(picture.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(canvas.matrixWorld).elements, ends, place);
  };

  // The painter: nothing to see, drawn with every picture of the room, so that the page's own renderer is to hand
  // when there is a picture to take.
  const hand = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false }));
  hand.name = 'art-itself-painter';
  hand.userData.sitting = s;                          // for whoever asks how it stands
  hand.frustumCulled = false;
  let met = false;
  hand.onBeforeRender = (renderer, scene) => {
    if (taking || renderer.getRenderTarget()) return;
    // The first the painter sees of the page: the company is made ahead, one of them at a time, and what
    // draws them, so that the first picture with them in it holds nothing up.
    if (!met) {
      met = true;
      const me = selfIn(scene);
      for (let k = 0; k < MOST; k += 1) later(() => { me.rehearse(); }, 3);
      later(() => { renderer.compileAsync?.(me.body, eye, scene)?.catch?.(() => {}); }, 3);
    }
    if (job) { const sat = job; job = null; take(renderer, scene, sat); }
  };
  room.add(hand);

  const [wide, high] = plain ? [800, 600] : [1600, 1200];
  const eye = new THREE.PerspectiveCamera((2 * Math.atan(tan((ACROSS * PI) / 360) / SHAPE) * 180) / PI, SHAPE, 0.1, 90);
  const bytes = new Uint8Array(wide * high * 4);
  // It is drawn twice as large each way and brought down, four points to one, so that no edge in it is ragged;
  // and lighter than the room, as a picture is that has only its own lamp to be seen by.
  const over = plain ? 1 : 2;
  const [lens, glass] = [new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), new THREE.Scene()];
  const down = new THREE.ShaderMaterial({ uniforms: { from: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D from; varying vec2 at; void main() { gl_FragColor = vec4(pow(texture2D(from, at).rgb, vec3(0.6)), 1.0); }' });
  glass.add(Object.assign(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), down), { frustumCulled: false }));
  const spot = (x, y, d) => room.localToWorld(new THREE.Vector3(x, y, -d));
  // Turned to face `to` from `from`, as self.js has a turn: 0 looks along -z.
  const facing = (from, to) => atan2(-(to.x - from.x), -(to.z - from.z));
  const turned = (a) => atan2(Math.sin(a), Math.cos(a));
  let [target, brought] = [null, null];

  // Who is in it: you where you stood, looking up at it; and the others behind, half turned from what they were
  // about to whoever paints it, and every face of them straight to the front.
  function cast({ count, you }, view) {
    const hung = spot(pic.x, 0, pic.d);
    const painter = spot(view.eye.x, 0, view.eye.d);
    const mine = spot(you.x, 0, you.d);
    const others = company(pic, you, count, view).map(([x, d], k) => {
      const at = spot(x, 0, d);
      const [front, round] = [facing(at, painter), turned(facing(at, mine) - facing(at, painter))];
      const turn = clamp(round * 0.35, -0.5, 0.5);
      return { at: at.toArray(), yaw: front + turn, turn: -turn, nod: k % 2 ? 0.02 : 0.1 };
    });
    return { at: mine.toArray(), yaw: facing(mine, hung), nod: 0.2, others, light: {
      sky: '#5E627C', side: '#4C4244', ground: '#3C2C20',
      lamps: [
        { at: spot(1.5, 5.6, 14.9).toArray(), color: '#FFD9A8', power: 10 },
        { at: spot(pic.x, 3.9, pic.d + 0.7).toArray(), color: '#FFD6A0', power: 3.2 },
        { at: spot(1.5, 2.6, 16.0).toArray(), color: '#FF9A50', power: 4 },
        { at: spot(-0.4, 6.4, 9.6).toArray(), color: '#98B8FF', power: 7 },
      ],
    } };
  }

  // The room drawn from the painter's place as the page draws it, toned as the page is, so that nothing is made
  // anew for it; read back, and laid on a canvas of its own a little at a time.
  function take(renderer, scene, sat) {
    if (!target) {
      target = new THREE.WebGLRenderTarget(wide * over, high * over);
      brought = new THREE.WebGLRenderTarget(wide, high, { depthBuffer: false });
      down.uniforms.from.value = target.texture;
      target.isXRRenderTarget = true;
      target.texture.colorSpace = THREE.SRGBColorSpace;
    }
    const view = vantage(sat.you);
    room.updateWorldMatrix(true, false);
    eye.position.copy(spot(view.eye.x, view.eye.y, view.eye.d));
    eye.lookAt(spot(view.aim.x, view.aim.y, view.aim.d));
    eye.updateMatrixWorld(true);
    const [before, xr, shadows, clear] = [renderer.getRenderTarget(), renderer.xr.enabled, renderer.shadowMap.autoUpdate, renderer.autoClear];
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.autoClear = true;
    renderer.setRenderTarget(target);
    renderer.state.buffers.depth.setMask(true);
    taking = true;
    const draw = () => renderer.render(scene, eye);
    if (sat.you) selfIn(scene).sat(renderer, eye, { ...cast(sat, view), coded: true }, draw); else draw();
    renderer.setRenderTarget(brought);
    renderer.render(glass, lens);
    taking = false;
    renderer.readRenderTargetPixels(brought, 0, 0, wide, high, bytes);
    renderer.autoClear = clear;
    renderer.xr.enabled = xr;
    renderer.shadowMap.autoUpdate = shadows;
    renderer.setRenderTarget(before);
    const { width: W, height: H } = texture.image;
    next ??= Object.assign(globalThis.document.createElement('canvas'), { width: W, height: H });
    const work = strokes(next.getContext('2d'), W, H, bytes, wide, high, plain);
    work.forEach((piece, k) => later(() => { piece(); if (k === work.length - 1) ready = sat; }, 3));
  }

  const tick = (t, from) => {
    const looked = seen;
    seen = false;
    // What has been painted goes up once nobody has it in view.
    if (ready && !looked && s.gone > GLANCE) {
      texture.image.getContext('2d').drawImage(next, 0, 0);
      texture.needsUpdate = true;
      ready = null;
      shown();
    }
    // A look that comes while one is being painted is a look all the same: it is kept, and paints the next.
    job = watched(s, t, looked, from, !job && !ready && !taking && whole()) ?? job;
  };
  return Object.assign(tick, { state: s, eye, painter: hand });
}
