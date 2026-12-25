// The glass way, behind its sonic door (kit.js has the room's coordinates): a gallery of clear glass hung in
// open space, and at its end a round room with a fountain playing in it (glass-fountain.js). Its hull is
// panes three metres wide held in blades of meteoric iron no thicker than a finger, over one's head, on
// either side and under one's feet; between two lines of light one walks out among the stars. What is
// beyond the glass is the space the ship hangs in, live: one shell round all of it opens on that
// (openspace.js), and nothing else is drawn there.
import { THREE, std, heap } from './kit.js';
import { TAU, steps, both, cast, turned, vine, tube, hoop, ball, bare, block, sheet } from './glass-cast.js';
import { glasslight, WAY, ROUND, NECK, PORTAL } from './glass-light.js';
import { openOnSpace } from '../../openspace.js';
import { glimpse, GLIMPSE } from '../../self.js';
import { fountain } from './glass-fountain.js';
import { voice } from './glass-voice.js';

const UP = 0.004;                                     // the floor, clear of what runs under the door
const DEEP = 0.95;                                    // how far the hull goes on under the floor
const { cos, sin, PI, sqrt } = Math;
const bayAt = (k) => WAY.from - (k + 0.5) * WAY.bay;  // the middle of bay k
const ribAt = (k) => WAY.from - k * WAY.bay;

// The outline of an arch "half" wide each way that springs at "spring", from its right foot over.
const archOf = (half, spring, n) => [[half, 0], [half, spring * 0.5], ...steps(0, PI, n).map((a) => [half * cos(a), spring + half * sin(a)]), [-half, spring * 0.5], [-half, 0]];
const path = (points) => new THREE.Path(points.map(([x, y]) => new THREE.Vector2(x, y)));

///////////////
// Surfaces
///////////////

// Iron that fell from the sky, cut, etched and polished: its crystals grew for a million years, and lie across one another in long bright blades.
const SKYIRON = `
  float close = smoothstep(0.0022, 0.0005, length(fwidth(vAt)));
  float n1 = gNoise(vAt * 6.0);
  float blade = 0.0;
  float ground2 = 0.5;
  vec3 warp = vAt * grainy + 0.35 * (vec3(gNoise(vAt * 40.0), gNoise(vAt * 40.0 + 5.0), gNoise(vAt * 40.0 + 11.0)) - 0.5);
  for (int i = 0; i < 4; i++) {
    vec3 m = i == 0 ? vec3(0.577, 0.577, 0.577) : i == 1 ? vec3(-0.577, 0.577, 0.577) : i == 2 ? vec3(0.577, -0.577, 0.577) : vec3(0.577, 0.577, -0.577);
    float s = dot(warp, m) + float(i) * 13.7;
    float id = floor(s) + float(i) * 101.0;
    float runs = gNoise(vec3(dot(warp, m.yzx * vec3(1.0, -1.0, 1.0)) * 0.10, id * 3.7, float(i) * 5.0));
    if (runs > 0.60) { blade = gHash(id); ground2 = smoothstep(0.0, 0.16, fract(s)) * smoothstep(1.0, 0.84, fract(s)); }
  }
  tone *= mix(1.0, 0.62 + 0.55 * blade + 0.18 * ground2, close);
  rough = clamp(rough + 0.12 * (n1 - 0.5) + close * (0.16 * (0.5 - blade)), 0.05, 1.0);
  shut = 0.6 * max(hollow, 0.0) + 0.25 * close * (1.0 - ground2);
  tone = mix(tone, vec3(0.92, 0.90, 0.86), 0.35 * max(-hollow, 0.0));
  n = normalize(n + 0.03 * close * (blade - 0.5));
`;
const SILVER = `
  float n1 = gNoise(vAt * 9.0);
  float close = smoothstep(0.004, 0.001, length(fwidth(vAt)));
  shut = max(hollow, 0.0);
  tone = mix(tone, vec3(0.16, 0.13, 0.11), 0.75 * shut);
  rough = clamp(rough + 0.10 * (n1 - 0.5) + 0.05 * close * (gNoise(vAt * vec3(240.0, 90.0, 240.0)) - 0.5) + 0.3 * shut, 0.04, 1.0);
`;
// Clear glass, all but unseen: what it throws back, more as one looks along it, and the least waver of an old
// pane in that.
const PANES = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  if (dot(n, way) > 0.0) n = -n;
  vec3 slow = vAt * vec3(1.1, 0.8, 1.1) + floor((-2.0 - vAt.z) / 3.0) * 3.1;
  n = normalize(n + (vec3(gNoise(slow), gNoise(slow + 9.0), gNoise(slow + 19.0)) - 0.5) * 0.014);
  float c = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.030 + 0.24 * pow(1.0 - c, 5.0);
  vec3 back = reflect(way, n);
  vec3 seen = min(gSky(back, 1.4), vec3(0.8));
  // The fountain's heart, a point of light in each pane.
  vec3 to = G_HEART - vAt;
  float miss = length(to - back * dot(to, back));
  seen += G_WARM * heart * step(0.0, dot(to, back)) * (1.6 * exp(-miss * miss / 0.004) + 0.06 * exp(-miss * miss / 0.06));
  seen *= F;
  // Dust, which only the sun shows.
  float motes = gNoise(vAt * 55.0) * gNoise(vAt * 7.0);
  seen += gSun(vAt) * 0.006 * motes;
  float cover = F * 0.85;
#ifdef G_SELF
  // And whoever looks into it, as the ship's glass has them (self.js).
  float k = 0.10 + 0.45 * pow(1.0 - c, 4.0);
  vec4 me = glimpsed(vShip, vec2(0.0), 0.008);
  seen = seen * (1.0 - k * me.a) + me.rgb * k;
  cover = max(cover, k * me.a);
#endif
  gl_FragColor = vec4(seen, clamp(cover, 0.0, 1.0));
`;
// The floor: the same glass, a hand thick, a line of light let into it along either side of the walk, which
// runs on toward the fountain. The sun lies on it only as on dusted glass, and the frame's shadow with it.
const FLOOR = `
  vec3 way = normalize(vAt - vEye);
  vec2 q = vAt.xz;
  vec3 n = normalize(vec3(0.010 * (gNoise(vec3(q * 1.7, 1.0)) - 0.5), 1.0, 0.010 * (gNoise(vec3(q * 1.7, 9.0)) - 0.5)));
  float c = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.035 + 0.965 * pow(1.0 - c, 5.0);
#ifdef G_PLAIN
  vec3 seen = gSky(reflect(way, n), 1.0) * F;
#else
  vec3 back = reflect(way, n);
  vec3 seen = gBehind(back, vec3(F)) + gRoom(vAt + vec3(0.0, 0.002, 0.0), back, 0.8, vec3(0.0)) * F;
#endif
  float mirrors = max(F, 0.09);
  vec4 me = glimpsed(vShip, vec2(0.0), 0.015);
  seen = seen * (1.0 - mirrors * me.a) + me.rgb * mirrors;
  gShown *= 1.0 - me.a;
  float fine = length(fwidth(q)) * 0.7;
  float k = gPath(q);
  float beat = gBeat(q);
  float line = smoothstep(0.0045 + fine, 0.0015, k) * min(1.0, 0.006 / fine + 0.25);
  seen += G_LINE * line * (1.0 + 0.9 * beat);
  seen += G_LINE * (0.045 * exp(-k / 0.05) + 0.007 * exp(-k / 0.25)) * beat;
  // Where slab meets slab, over the hull's blades.
  float along = mod(-2.0 - vAt.z, 3.0);
  float join = vAt.z > -17.1 ? min(along, 3.0 - along) : 9.0;
  float seam = smoothstep(0.0015 + fine, 0.0, join) * min(1.0, 0.002 / fine) * step(vAt.z, -1.9);
  seen += seam * (G_LINE * 0.16 + 0.3 * sunTint);
  // Fine dust and the wear of nine hundred years of feet, seen only where light falls across it.
  float near = smoothstep(0.006, 0.0015, length(fwidth(q)));
  float dust = 0.55 + 0.5 * gNoise(vec3(q * 1.3, 4.0)) + near * 0.5 * (gNoise(vec3(q * 170.0, 3.0)) - 0.5);
  vec3 sun = gSun(vAt);
  float ahead = 0.5 + 1.5 * pow(max(dot(way, sunWay), 0.0), 2.0);
  seen += sun * vec3(0.72, 0.86, 1.0) * 0.018 * dust * ahead * max(sunWay.y, 0.0);
  seen += bodyTint * 0.004 * dust * max(bodyWay.y, 0.0);
#ifndef G_PLAIN
  seen += gFire(vAt) * 0.60;
#endif
  vec3 to = G_HEART - vAt;
  seen += G_WARM * heart * 0.003 * dust / (1.0 + 0.25 * dot(to, to));
  seen += G_LINE * 0.06 * exp(-max(length(vec2(q.x, q.y + 20.0)) - 0.50, 0.0) / 0.10) * step(q.y, -17.0);
  gl_FragColor = vec4(seen, clamp(max(F * 0.9 + 0.015, mirrors * me.a) + line, 0.0, 1.0));
`;
// The thread of light along the inner edge of each blade.
const THREAD = `
  float beat = gBeat(vAt.xz);
  gl_FragColor = vec4(G_LINE * (0.30 + 0.22 * beat) * vUvG.y, 1.0);
`;
// A slab of cast glass: clear through its faces, sea-green and full of light at its edges.
const SLAB = `
  vec3 way = normalize(vAt - vEye);
  vec3 n = normalize(vOut);
  if (dot(n, way) > 0.0) n = -n;
  float c = clamp(-dot(way, n), 0.0, 1.0);
  float F = 0.04 + 0.96 * pow(1.0 - c, 5.0);
  float side = 1.0 - smoothstep(0.5, 0.9, abs(n.y));
  vec3 seen = gAround(vAt, reflect(way, n), 0.5) * F;
  float bands = 0.25 + 1.1 * pow(gNoise(vec3(vAt.xz * 5.0, vAt.y * 110.0)), 2.0) + 0.5 * pow(1.0 - c, 2.0);
  seen += side * bands * (vec3(0.030, 0.085, 0.078) + gSun(vAt) * vec3(0.10, 0.22, 0.20) + bodyTint * 0.12);
  seen += (1.0 - side) * gSun(vAt) * 0.05;
  gl_FragColor = vec4(seen, clamp(F + 0.06 + 0.62 * side, 0.0, 1.0));
`;

// At the turn of every hour, by the clock the ship is told (drive.clock), the fountain's own time runs back, for a minute.
const struck = (clock) => clock !== undefined && clock % 3600 < 60;

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, c, plain } = ctx;
  const way = glasslight(ctx);
  const metal = (color, rough, much, wear, own = '', uniforms = {}) => way.lit(std(color, { rough, metal: much, flat: false }), { wear, own, uniforms });
  const iron = metal('#84878E', 0.24, 0.95, SKYIRON, 'uniform float grainy;\n', { grainy: { value: 330 } });
  const silver = metal('#D9D6CF', 0.13, 0.97, SILVER);
  const gold = metal('#E8B66A', 0.16, 0.96, SILVER);
  const pile = heap(room);
  const put = (...a) => pile.put(...a);
  const far = (n, low) => (plain ? low : n);
  const thread = way.seen(THREAD);
  const mid = (WAY.from + WAY.to) / 2;

  ///////////////
  // Space
  ///////////////
  // One shell round all of it, out of the glass's reach, a hole in it where the ship's own wall and door are.
  const [low, high] = [-1.7, 7.3];
  const plan = [[1.32, 0], [1.32, -0.9], [2.78, -1.75], [2.78, -17.4]];
  for (const a of steps(1.02, PI, 14)) plan.push([sin(a) * 2.95, ROUND.at + cos(a) * 2.95]);
  const all = [...plan, ...plan.slice(0, -1).reverse().map(([x, z]) => [-x, z])];
  const hull = [];
  const quad = (p, q, s, t) => hull.push(...p, ...q, ...s, ...p, ...s, ...t);
  for (let i = 0; i + 1 < all.length; i += 1) { const [[x0, z0], [x1, z1]] = [all[i], all[i + 1]]; quad([x0, low, z0], [x1, low, z1], [x1, high, z1], [x0, high, z0]); }
  const flat = new THREE.ShapeGeometry(new THREE.Shape(all.map(([x, z]) => new THREE.Vector2(x, z)))).toNonIndexed().attributes.position.array;
  for (const y of [low, high]) for (let i = 0; i < flat.length; i += 3) hull.push(flat[i], y, flat[i + 1]);
  const before = new THREE.Shape([[-1.32, low], [1.32, low], [1.32, high], [-1.32, high]].map(([x, y]) => new THREE.Vector2(x, y)));
  before.holes.push(path(archOf(PORTAL.half - 0.004, PORTAL.spring, 24).reverse()));
  const wall = new THREE.ShapeGeometry(before, 1).toNonIndexed().attributes.position.array;
  for (let i = 0; i < wall.length; i += 3) hull.push(wall[i], wall[i + 1], -0.002);
  const shellGeometry = new THREE.BufferGeometry();
  shellGeometry.setAttribute('position', new THREE.Float32BufferAttribute(hull, 3));
  const space = new THREE.Mesh(shellGeometry, new THREE.MeshBasicMaterial({ color: '#010208', side: THREE.DoubleSide }));
  space.name = 'tardis-glass-space';
  space.renderOrder = -1;
  way.open(openOnSpace(space, { centre: new THREE.Vector3(0, 1.7, mid).applyMatrix4(ctx.toRoom.clone().invert()).toArray(), all: true, round: true, rim: -1.5 }));
  room.add(space);

  ///////////////
  // The hull
  ///////////////
  // Blades: slender seen from within, deeper than they are wide, a thread of light along the inner edge.
  const BLADE = both([[-0.006, -0.0125], [0.052, -0.0110], [0.060, -0.0060]]);
  const SLIM = both([[-0.006, -0.0095], [0.036, -0.0085], [0.042, -0.0048]]);
  const lineOf = (section) => { const d = Math.max(...section.map(([a]) => a)); return [[d + 0.0006, -0.0022], [d + 0.0006, 0.0022]]; };
  const lit = (geometry) => { geometry.attributes.uv.array.fill(1); return geometry; };
  const over = [[WAY.half, 0], [WAY.half, 1.5], ...steps(0, PI, far(44, 28)).map((a) => [WAY.half * cos(a), WAY.spring + WAY.half * sin(a)]), [-WAY.half, 1.5], [-WAY.half, 0]];
  const facing = ([x, y]) => (y > WAY.spring ? [-x / WAY.half, -(y - WAY.spring) / WAY.half, 0] : [-Math.sign(x), 0, 0]);
  const hoopAt = over.map((p) => ({ at: [p[0], p[1], 0], out: facing(p), side: [0, 0, 1] }));
  const belly = steps(0, PI, far(32, 18)).map((a) => { const n = [-cos(a) / WAY.half, sin(a) / DEEP]; const l = Math.hypot(...n); return { at: [WAY.half * cos(a), -DEEP * sin(a), 0], out: [n[0] / l, n[1] / l, 0], side: [0, 0, 1] }; });
  const [rib, ribLine, keelRib] = [cast(BLADE, hoopAt), lit(cast(lineOf(BLADE), hoopAt)), cast(SLIM, belly)];
  for (let k = 0; k <= WAY.bays; k += 1) {
    put(iron, rib, [0, 0, ribAt(k)]);
    put(thread, ribLine, [0, 0, ribAt(k)]);
    put(iron, keelRib, [0, 0, ribAt(k)]);
  }
  // The shoe either side where floor and wall meet.
  for (const s of [-1, 1]) put(silver, cast([[-0.01, -0.022], [0.022, -0.022], [0.022, 0.012], [0.010, 0.022], [-0.01, 0.022]], [WAY.from, WAY.to].map((z) => ({ at: [s * WAY.half, 0, z], out: [-s, 0, 0], side: [0, 1, 0] }))), [0, 0, 0]);

  // The round room's: nine blades from under the floor's middle out, up the wall and over to a ring that leaves the crown open.
  const drumLine = [[ROUND.r, 0], [ROUND.r, 2.1], ...steps(0, ROUND.eye, far(22, 14)).map((b) => [ROUND.r * cos(b), ROUND.drum + ROUND.r * sin(b)])];
  const ribUp = drumLine.map(([r, y]) => { const b = y > ROUND.drum ? Math.atan2(y - ROUND.drum, r) : 0; return { at: [0, y, r], out: [0, -sin(b), -cos(b)], side: [1, 0, 0] }; });
  const under = steps(0, PI / 2 - 0.05, far(18, 10)).map((a) => { const n = [cos(a) / ROUND.r, sin(a) / DEEP]; const l = Math.hypot(...n); return { at: [0, -DEEP * sin(a), ROUND.r * cos(a)], out: [0, n[1] / l, -n[0] / l], side: [1, 0, 0] }; });
  const [stave, staveLine, below] = [cast(SLIM, ribUp), lit(cast(lineOf(SLIM), ribUp)), cast(SLIM, under)];
  for (let k = 0; k < 9; k += 1) {
    const a = k * ROUND.step;
    if (k) { put(iron, stave, [0, 0, ROUND.at], [0, a, 0]); put(thread, staveLine, [0, 0, ROUND.at], [0, a, 0]); }
    else {
      // Over the arch it begins at the arch's head.
      const top = ribUp.filter(({ at }) => at[1] > NECK.spring + NECK.half);
      const part = [{ ...ribUp[0], at: [0, NECK.spring + NECK.half, ROUND.r] }, ...top];
      put(iron, cast(SLIM, part), [0, 0, ROUND.at]);
      put(thread, lit(cast(lineOf(SLIM), part)), [0, 0, ROUND.at]);
    }
    put(iron, below, [0, 0, ROUND.at], [0, a, 0]);
  }
  const eyeAt = [ROUND.r * cos(ROUND.eye), ROUND.drum + ROUND.r * sin(ROUND.eye)];
  put(silver, turned([[eyeAt[0] - 0.016, eyeAt[1] - 0.030], [eyeAt[0] + 0.016, eyeAt[1] - 0.030], [eyeAt[0] + 0.018, eyeAt[1] + 0.004], [eyeAt[0] - 0.016, eyeAt[1] + 0.004], [eyeAt[0] - 0.016, eyeAt[1] - 0.030]], far(72, 36)), [0, 0, ROUND.at]);
  const ringed = (material, section, from, to, n) => put(material, cast(section, steps(from, to, n).map((a) => ({ at: [ROUND.r * sin(a), 0, ROUND.r * cos(a)], out: [-sin(a), 0, -cos(a)], side: [0, 1, 0] }))), [0, 0, ROUND.at]);
  ringed(silver, [[-0.01, -0.022], [0.022, -0.022], [0.022, 0.012], [0.010, 0.022], [-0.01, 0.022]], 0.67, TAU - 0.67, far(80, 44));
  // Where the blades meet under the fountain: a long drop of iron, a point of light at its end.
  put(iron, turned([[0.0, -DEEP - 0.42], [0.010, -DEEP - 0.36], [0.022, -DEEP - 0.20], [0.040, -DEEP - 0.07], [0.062, -DEEP - 0.02], [0.066, -DEEP + 0.01], [0.045, -DEEP + 0.045], [0.0, -DEEP + 0.055]], far(32, 16)), [0, 0, ROUND.at]);

  // The arches: slim hoops at either end of the way in and of the way through to the round room.
  const drumAt = (x) => ROUND.at + sqrt(ROUND.r ** 2 - x * x);
  const arch = (half, spring, z, slight = 1) => {
    const n = far(40, 24);
    const line = archOf(half, spring, n).map(([x, y], i) => { const a = i < 2 ? 0 : i > n + 2 ? PI : ((i - 2) / n) * PI; return { at: [x, y, typeof z === 'function' ? z(x) : z], out: [-cos(a), -sin(a), 0], side: [0, 0, 1] }; });
    put(iron, cast(SLIM.map(([p, q]) => [p * slight, q]), line), [0, 0, 0]);
    put(thread, lit(cast(lineOf(SLIM.map(([p, q]) => [p * slight, q])), line)), [0, 0, 0]);
  };
  arch(PORTAL.half, PORTAL.spring, WAY.from, 0.7);
  arch(NECK.half, NECK.spring, WAY.to);
  arch(NECK.half, NECK.spring, drumAt);

  ///////////////
  // The glass
  ///////////////
  const clear = { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide };
  const glass = way.seen(PANES, { more: clear });
  const panes = heap(room);
  const loft = (points, z0, z1, out) => sheet(points.map((p) => ({ at: [p[0], p[1], typeof z0 === 'function' ? z0(p[0]) : z0], to: [p[0], p[1], typeof z1 === 'function' ? z1(p[0]) : z1], out: out(p) })));
  const outOf = (half, spring) => ([x, y]) => (y > spring ? [-x / half, -(y - spring) / half, 0] : [-Math.sign(x), 0, 0]);
  panes.put(glass, loft(over.slice(2, -2), WAY.from, WAY.to, ([x, y]) => [-x / WAY.half, -(y - WAY.spring) / WAY.half, 0]), [0, 0, 0]);
  // The two flat walls apart from the rest: each of them mirrors whoever stands before it, and so does the floor.
  const inShip = ctx.toRoom.clone().invert();
  const mirror = (mesh, normal, at) => glimpse(mesh, { normal: new THREE.Vector3(...normal).applyMatrix3(way.fromRoom).toArray(), at: new THREE.Vector3(...at).applyMatrix4(inShip).toArray(), light: { sky: '#46546E', side: '#2C3444', ground: '#6A5C46' } });
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(loft([[s * WAY.half, 0], [s * WAY.half, WAY.spring]], WAY.from, WAY.to, () => [-s, 0, 0]));
    const own = mirror(wall, [-s, 0, 0], [s * WAY.half, 0, mid]);
    wall.material = way.seen(PANES, { more: clear, set: { G_SELF: 1 }, head: GLIMPSE, uniforms: own.uniforms });
    wall.renderOrder = 2;
    room.add(wall);
  }
  panes.put(glass, loft(archOf(PORTAL.half, PORTAL.spring, far(24, 16)), -0.004, WAY.from, outOf(PORTAL.half, PORTAL.spring)), [0, 0, 0]);
  panes.put(glass, loft(archOf(NECK.half, NECK.spring, far(32, 20)), WAY.to, drumAt, outOf(NECK.half, NECK.spring)), [0, 0, 0]);
  for (const [half, spring, z] of [[PORTAL.half, PORTAL.spring, WAY.from], [NECK.half, NECK.spring, WAY.to]]) {
    const shape = new THREE.Shape(over.map(([x, y]) => new THREE.Vector2(x, y)));
    shape.holes.push(path(archOf(half, spring, 28).reverse()));
    panes.put(glass, new THREE.ShapeGeometry(shape, 1), [0, 0, z]);
  }
  const wallOf = (a, y0) => ({ at: [ROUND.r * sin(a), y0, ROUND.at + ROUND.r * cos(a)], to: [ROUND.r * sin(a), ROUND.drum, ROUND.at + ROUND.r * cos(a)], out: [-sin(a), 0, -cos(a)] });
  panes.put(glass, sheet(steps(ROUND.step, TAU - ROUND.step, far(70, 42)).map((a) => wallOf(a, 0))), [0, 0, 0]);
  panes.put(glass, sheet(steps(-ROUND.step, ROUND.step, far(32, 20)).map((a) => { const x = ROUND.r * sin(a); return wallOf(a, Math.abs(x) < NECK.half ? NECK.spring + sqrt(NECK.half ** 2 - x * x) : 0); })), [0, 0, 0]);
  panes.put(glass, new THREE.SphereGeometry(ROUND.r, far(54, 36), far(16, 10), 0, TAU, 0, PI / 2), [0, ROUND.drum, ROUND.at]);
  panes.done();
  room.children.at(-1).renderOrder = 2;

  const ground = new THREE.MeshBasicMaterial();
  const floors = heap(room);
  const slab = (w, z0, z1) => floors.put(ground, new THREE.PlaneGeometry(w, z0 - z1).rotateX(-PI / 2), [0, UP, (z0 + z1) / 2]);
  slab(PORTAL.half * 2, 0, WAY.from);
  slab(WAY.half * 2, WAY.from, WAY.to);
  { const shape = new THREE.Shape([[-NECK.half, -WAY.to], [NECK.half, -WAY.to], ...steps(NECK.half, -NECK.half, 16).map((x) => [x, -drumAt(x)])].map(([x, y]) => new THREE.Vector2(x, y))); const g = new THREE.ShapeGeometry(shape, 1).rotateX(-PI / 2); floors.put(ground, g, [0, UP, 0]); }
  floors.put(ground, new THREE.CircleGeometry(ROUND.r, far(72, 40)).rotateX(-PI / 2), [0, UP, ROUND.at]);
  floors.done();
  const deck = room.children.at(-1);
  deck.renderOrder = 1;
  deck.material = way.seen(FLOOR, { more: { transparent: true, premultipliedAlpha: true, depthWrite: false }, head: GLIMPSE, uniforms: mirror(deck, [0, 1, 0], [0, UP, mid]).uniforms });

  // The wall the ship's door is hung in: a plate of the same iron, all there is of the ship out here.
  const jamb = new THREE.Shape(archOf(PORTAL.half, PORTAL.spring, 28).map(([x, y]) => new THREE.Vector2(x, y)));
  const r = c.w / 2;
  jamb.holes.push(path([[-r, 0], ...steps(PI, 0, 24).map((a) => [r * cos(a), c.t - r + r * sin(a)]), [r, 0]]));
  const slate = metal('#4E5054', 0.34, 0.9, SKYIRON, 'uniform float grainy;\n', { grainy: { value: 150 } });
  put(slate, new THREE.ShapeGeometry(jamb, 1).rotateY(PI), [0, 0, -0.006]);
  arch(PORTAL.half, PORTAL.spring, -0.03, 0.7);

  ///////////////
  // The fountain
  ///////////////
  const well = fountain(ctx, way, { iron, silver, gold });

  ///////////////
  // What has been left here
  ///////////////
  // A bench to look at the stars from: one slab of glass on two hoops of silver.
  const [bx, bz] = [-1.86, bayAt(2)];
  const cold = way.seen(SLAB, { more: { transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.DoubleSide } });
  const things = heap(room);
  things.put(cold, block(0.36, 0.036, 1.56, 0.006), [bx, 0.43, bz]);
  // A small shelf of the same glass on the last blade but one, for whatever anyone wants to put down.
  { const n = 24; things.put(cold, cast([[0, 0], [0.003, 0.002], [0.003, 0.012], [0, 0.014], [-0.095, 0.014]], steps(-PI / 2, PI / 2, n).map((a) => ({ at: [-2.49 + 0.098 * cos(a) * 1.55, 0.986, -14.13 + 0.098 * sin(a)], out: [cos(a), 0, sin(a)], side: [0, 1, 0] })), { ends: 0 }), [0, 0, 0]); }
  things.done();
  room.children.at(-1).renderOrder = 3;
  for (const e of [-0.5, 0.5]) {
    const n = 40;
    const round = steps(0, TAU, n).slice(0, -1).map((a) => { const [x, y] = [0.21 * Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.62, 0.213 * Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.62]; return { at: [bx + x, 0.216 + y, bz + e], p: [x, y] }; });
    round.forEach((s, i) => { const [p, q] = [round[(i + n - 1) % n].p, round[(i + 1) % n].p]; const t = [q[0] - p[0], q[1] - p[1]]; const l = Math.hypot(...t); s.out = [t[1] / l, -t[0] / l, 0]; s.side = [0, 0, 1]; });
    put(silver, cast([[-0.012, -0.020], [-0.002, -0.022], [0, -0.018], [0, 0.018], [-0.002, 0.022], [-0.012, 0.020], [-0.012, -0.020]], round, { closed: true }), [0, 0, 0]);
  }
  put(silver, vine([[-2.487, 0.86, -14.13, 0.006], [-2.44, 0.885, -14.13, 0.0055], [-2.39, 0.945, -14.13, 0.005], [-2.375, 0.985, -14.13, 0.0045]], 18, 8), [0, 0, 0]);
  // On the bench, a paper bag, and what has rolled out of it.
  const bag = turned([[0.0, 0.0], [0.046, 0.0], [0.05, 0.03], [0.046, 0.08], [0.049, 0.13], [0.054, 0.165], [0.049, 0.13]], 24);
  { const p = bag.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getZ(i), p.getX(i)); const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; const q = (1 + 0.10 * sin(a * 3 + y * 60) * (0.2 + y * 6)) / Math.max(Math.abs(sin(a)) ** 1.6 + Math.abs(cos(a)) ** 1.6, 0.001) ** 0.6; p.setXYZ(i, x * q * 1.1 + 0.05 * y, y + (y > 0.16 ? 0.007 * (Math.round((a / TAU) * 16) % 2 ? 1 : -1) : 0), z * q * 0.62); } bag.computeVertexNormals(); }
  put(way.lit(std('#E9DFC6', { rough: 0.9, flat: false, side: THREE.DoubleSide }), { wear: `
  tone *= 0.72 + 0.4 * gNoise(vAt * 40.0);
  tone = mix(tone, vec3(0.55, 0.05, 0.04), 0.8 * step(0.80, fract((vAt.x + vAt.z) * 62.0)));
` }), bag, [bx + 0.03, 0.467, bz + 0.38], [0, 0.5, 0]);
  ['#C8281C', '#2E8A34', '#E0A418', '#7A2A8A', '#E06A28'].map((color) => way.lit(std(color, { rough: 0.45, flat: false }))).forEach((material, i) => {
    const [x, z] = [bx + 0.10 - 0.03 * i + 0.02 * sin(i * 5), bz + 0.27 - 0.05 * i + 0.012 * cos(i * 3)];
    put(material, ball(0.0105, 10, 8), [x, 0.477, z], [0, 0, 0], [1.5, 0.8, 1]);
    put(material, ball(0.0075, 8, 6), [x + 0.018, 0.4775, z], [0, 0, 0]);
  });
  // A spyglass on a slim pillar, turned on the stars.
  spyglass(put, { brass: silver, bronze: iron, dark: way.lit(std('#1A1614', { rough: 0.3, flat: false })), leather: way.lit(std('#4A1E12', { rough: 0.5, flat: false })) });
  // Someone's umbrella, left on a hook on one of the blades by its red handle.
  put(silver, vine([[2.45, 1.06, ribAt(3), 0.0055], [2.38, 1.045, ribAt(3), 0.0055], [2.31, 1.05, ribAt(3), 0.005], [2.285, 1.085, ribAt(3), 0.0045]], 18, 8), [0, 0, 0]);
  umbrella(put, { cloth: way.lit(std('#23202C', { rough: 0.75, flat: false })), red: way.lit(std('#B01E14', { rough: 0.18, flat: false })), steel: silver, at: [2.25, 1.02, ribAt(3)] });

  pile.done();
  way.move(0);
  well.move(0, null);
  // Glass and water bend what the shell shows: which way each point of its picture is.
  const spun = new THREE.Matrix4().setFromMatrix3(way.fromRoom);
  space.onBeforeRender = (renderer, scene, camera) => {
    way.shared.toPic.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(spun);
  };
  const state = way.ready(room);
  const feet = new THREE.Vector3();
  const sings = voice();
  let since = 0;
  return {
    well,
    idle(t, drive = {}) {
      way.move(t);
      let off = null;
      if (drive.feet) { feet.set(drive.feet.x, drive.feet.y, drive.feet.z).applyMatrix4(ctx.toRoom); off = Math.hypot(feet.x, feet.z - ROUND.at); }
      well.move(t, off, struck(drive.clock));
      if (off === null) return;
      const { state: now, play } = well;
      // To the right of whoever looks along their yaw.
      const to = new THREE.Vector3(-feet.x, 0, ROUND.at - feet.z).applyMatrix3(way.fromRoom);
      sings.hear({ off, side: (to.x * cos(drive.feet.yaw ?? 0) - to.z * sin(drive.feet.yaw ?? 0)) / Math.max(off, 0.3), rate: now.rate, bright: now.bright, jets: play.jets.value, sheet: play.sheet.value, rain: play.rain.value, ring: play.ring.value });
    },
    holding(open) {
      if (!open) since = 0;
      else since ||= performance.now();
      return state.holding && !(open && performance.now() - since > 2500);   // an open door is not looked through at nothing for long
    },
  };
}
// The fountain answers a touch, and a sonic (corridors.js hands on what a room behind a door lists here).
export const controls = [{
  id: 'glass-fountain',
  part: 'tardis-glass-fountain',
  label: 'The well of worlds',
  seconds: 0.6,
  move(p, held, state, parts) {
    const { well } = held ?? {};
    if (!well || well.tried === state.count) return;
    well.tried = state.count;
    if (parts?.tool) well.sound();
    else well.touched();
  },
}];

function spyglass(put, { brass, bronze, dark, leather }) {
  const at = [1.92, 0, bayAt(1)];
  put(bronze, turned([[0.17, 0], [0.17, 0.025], [0.155, 0.045], [0.12, 0.06], [0.08, 0.1], [0.055, 0.17], [0.042, 0.56], [0.06, 0.61], [0.04, 0.66], [0.034, 1.08], [0.062, 1.14], [0.02, 1.19]], 16), at);
  for (const y of [0.17, 0.61, 1.15]) put(brass, hoop(y > 1 ? 0.064 : 0.06, 0.008, 16, 3), [at[0], y, at[2]], [PI / 2, 0, 0]);
  put(brass, turned([[0.02, 1.18], [0.02, 1.27], [0.032, 1.28], [0.032, 1.3], [0.0, 1.31]], 12), at);
  for (const e of [-1, 1]) put(brass, tube([[0, 0, 0], [0.05 * e, 0.012, 0], [0.066 * e, 0.06, 0], [0.066 * e, 0.12, 0]], 0.0085, 8, 6).rotateY(0.92), [at[0], 1.29, at[2]]);
  const look = new THREE.Matrix4().makeTranslation(at[0], 1.415, at[2]).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.05, -0.92, 0, 'YXZ')));
  // Turned along its own length, the eye's end toward the way.
  const lay = (material, section, z, sides = 18) => put(material, turned(section, sides).rotateX(-PI / 2).translate(0, 0, z).applyMatrix4(look), [0, 0, 0]);
  lay(brass, [[0.05, 0], [0.062, 0.004], [0.062, 0.03], [0.055, 0.036], [0.055, 0.06], [0.05, 0.066]], 0.02 - 0.5 + 0.066);
  lay(leather, [[0.05, 0], [0.05, 0.34]], 0.28 - 0.15);
  lay(brass, [[0.05, 0], [0.058, 0.004], [0.058, 0.024], [0.05, 0.03], [0.05, 0.08]], -0.13 + 0.0);
  lay(brass, [[0.05, 0], [0.056, 0.004], [0.056, 0.022], [0.042, 0.028], [0.04, 0.16], [0.046, 0.165], [0.046, 0.18], [0.034, 0.186], [0.032, 0.31], [0.04, 0.316], [0.044, 0.33], [0.044, 0.352], [0.02, 0.356]].map(([r, y]) => [r, -y]).reverse(), 0.13);
  put(dark, new THREE.CircleGeometry(0.056, 20).rotateY(PI).translate(0, 0, -0.42).applyMatrix4(look), [0, 0, 0]);
}

function umbrella(put, { cloth, red, steel, at: [x, y, z] }) {
  const folds = turned([[0.004, 0], [0.012, 0.03], [0.026, 0.25], [0.036, 0.46], [0.034, 0.54], [0.02, 0.6], [0.008, 0.62]], 20);
  const p = folds.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.24 * sin(a * 7 + p.getY(i) * 8);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  folds.computeVertexNormals();
  const into = 0;
  put(cloth, folds, [x + into, y - 0.86, z], [0.02, 0, 0.03]);
  put(steel, bare(new THREE.CylinderGeometry(0.004, 0.003, 0.09, 6)), [x + into, y - 0.89, z]);
  put(steel, bare(new THREE.CylinderGeometry(0.0055, 0.0055, 0.16, 8)), [x + into - 0.018, y - 0.17, z]);
  put(red, tube([[into - 0.018, -0.10, 0], [into - 0.022, -0.02, 0], [into + 0.02, 0.025, 0.004], [into + 0.075, 0.046, 0.008], [into + 0.135, 0.02, 0.012], [into + 0.15, -0.045, 0.014], [into + 0.12, -0.075, 0.014]], 0.0145, 18, 6), [x, y, z]);
}
