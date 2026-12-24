// The star chart room, behind its sonic door (kit.js has the room's coordinates): a map room two
// storeys high under a painted vault. One comes in under its gallery, and the great map in gilt relief
// stands across the far wall; to the left a wall of rolled charts over plan chests, in the middle a round
// table with the stars standing up out of its glass, and over that, clear of the map, a great brass
// model of the heavens. A stair made of drawers climbs to a gallery of more drawers, and a clock.
import { THREE, std, basic, canvasTex, lighting, shadows, FLOOR_UP, FRONT } from './kit.js';
import { TAU, SERIF, hash, turned, slab, board, bar, bent, hoop, dial, gear, swept, stack, finishes, polished, greenGlass, bankers, backs, book, engrave, star, around, hemispheres } from './starry.js';
import { gallifreyan } from '../../kit.js';

const X0 = -2, X1 = 10, F = -FRONT, B = -10;           // the walls: left, right, the door's and the far one
const SPRING = 5.36, CROWN = 7;                        // where the vault leaves the walls, and its top
const DECK = 2.8, EDGE = { x: 8.1, d: 2.4 };           // the gallery's floor, along the right wall and over the door
const STAIR = { x: 4.5, going: 0.225, rise: 0.175, n: 16, d: 8.5 };   // its first riser, its treads, and its near side
const TABLE = [4, -5.3], TOP = 0.865, WIDE = 1.15;     // the chart table: its middle, its height, half its width
const HUNG = 4.6;                                      // the middle of the model over it
const MAP = { x: 1.5, y: 2.98, w: 4.2, h: 3.82, r: 1.5 };
const GLOBE = [1.7, -3.35];

///////////////
// Light
///////////////

const WARM = '#FFB46A';
// Small lamps, each lighting only what is near it: where, how far it reaches, how strong.
const GLIMS = [
  [0.0, 2.3, -1.55, 0.7, 2.0],                                                    // the lantern inside the door
  [-1.28, 3.1, -4.33, 0.6, 1.3], [-1.28, 3.1, -8.07, 0.6, 1.3],                     // on the wall of charts
  [3.34, 1.44, -1.06, 0.62, 3.0],                                                     // the reading lamp in the nook
  [9.05, 2.4, -8.62, 0.75, 2.4],                                                    // inside the glazed case
  [9.5, 4.72, -2.62, 0.6, 1.2], [9.5, 4.72, -7.9, 0.6, 1.2], [9.4, 4.8, -5.26, 0.55, 1.2],   // along the gallery
  [0.35, 4.72, -0.92, 0.6, 1.2], [7.15, 4.72, -0.92, 0.6, 1.2],
  [5.03, 1.62, -8.5, 0.5, 1.1], [5.55, 3.05, -9.7, 0.5, 1.6], [6.55, 3.85, -9.7, 0.5, 1.6], [7.55, 4.62, -9.7, 0.5, 1.6],                       // the stair's foot, the sheets over it
  [6.3, 2.3, -1.62, 0.8, 3.0], [8.95, 2.3, -3.05, 0.8, 3.0],                       // the lanterns over the atlases
];
// Shelves the light falls away in: the box each fills, and the wall it goes back to (x or z).
const NOOKS = [
  ['x', X0, 0.42, 0.93, 5.02, -9.95, -2.44], ['x', X1, 0.34, 0.1, 2.64, -8.45, -0.86],
  ['z', F, 0.34, 0.1, 2.64, 4.4, 9.46], ['z', F, 0.34, DECK, 5.02, -1.3, 2.55], ['z', F, 0.34, DECK, 5.02, 5.2, 9.1],
];
const g3 = (v) => v.toFixed(3);
const SHADE = (() => {
  const warm = new THREE.Color(WARM);
  return `
// What the gallery's floor and the table's top keep from a lamp on their other side.
float chartBar(vec3 p, vec3 l) {
  float open = 1.0;
  float a = p.y - ${g3(DECK - 0.08)}, b = l.y - ${g3(DECK - 0.08)};
  if (a * b < 0.0) {
    vec3 c = mix(p, l, a / (a - b));
    float s = 0.03 + 0.09 * abs(a);
    open *= 1.0 - max(smoothstep(${g3(EDGE.x)} - s, ${g3(EDGE.x)} + s, c.x), smoothstep(${g3(-EDGE.d)} - s, ${g3(-EDGE.d)} + s, c.z));
  }
  a = p.y - ${g3(TOP - 0.03)}; b = l.y - ${g3(TOP - 0.03)};
  if (a * b < 0.0) {
    vec3 c = mix(p, l, a / (a - b));
    float s = 0.02 + 0.16 * abs(a);
    open *= smoothstep(${g3(WIDE)} - s, ${g3(WIDE)} + s, distance(c.xz, vec2(${g3(TABLE[0])}, ${g3(TABLE[1])})));
  }
  return open;
}
// Nine hundred years: no hand's breadth quite as clean as the next, and dust on what looks up.
float chartAge(vec3 p, vec3 n) {
  vec3 q = p * 2.1 + vec3(1.7 * sin(p.y * 1.3 + p.z), 1.1 * sin(p.x * 1.9), 1.5 * sin(p.x + p.y * 1.7));
  float broad = sin(q.x + 1.3 * sin(q.z)) * sin(q.y * 1.4 + q.z), fine = sin(q.x * 5.3 + 2.0 * sin(q.y * 3.1)) * sin(q.z * 4.7 + 2.0 * sin(q.x * 2.9));
  return 1.0 + 0.17 * broad + 0.09 * fine + 0.1 * smoothstep(0.9, 1.0, n.y);
}
// Shade far back in the shelves, and close under the gallery.
float chartNook(vec3 p, vec3 n) {
  float s = 1.0;
${NOOKS.map(([axis, wall, deep, y0, y1, u0, u1]) => {
    const u = axis === 'x' ? 'p.z' : 'p.x';
    return `  if (p.y > ${g3(y0)} && p.y < ${g3(y1)} && ${u} > ${g3(u0)} && ${u} < ${g3(u1)}) s *= mix(0.38, 1.0, smoothstep(0.0, ${g3(deep)}, abs(p.${axis} - (${g3(wall)}))));`;
  }).join('\n')}
  if (p.y < ${g3(DECK - 0.16)} && (p.x > ${g3(EDGE.x)} || p.z > ${g3(-EDGE.d)})) s *= 1.0 - 0.4 * exp(-(${g3(DECK - 0.16)} - p.y) / 0.22) * (1.0 - abs(n.y));
  return s;
}
vec3 chartGlim(vec3 p, vec3 n, vec3 eye, vec3 body, vec3 gloss, float power, float sharp, vec3 at, float reach, float strong) {
  vec3 way = at - p;
  float d = length(way);
  if (d > reach * 4.0 || (p.y - ${g3(DECK - 0.08)}) * (at.y - ${g3(DECK - 0.08)}) < 0.0) return vec3(0.0);
  way /= max(d, 1e-3);
  float fall = strong * (1.0 - smoothstep(reach * 1.4, reach * 4.0, d)) / (1.0 + 3.0 * d * d / (reach * reach));
  float on = max(dot(n, way), 0.0);
  float glint = pow(max(dot(n, normalize(way + eye)), 0.0), power) * (0.1 + 1.6 * sharp * sharp) * step(0.001, on);
  return fall * (body * max((dot(n, way) + 0.3) / 1.3, 0.0) + gloss * glint);
}
vec3 chartGlims(vec3 p, vec3 n, vec3 eye, vec3 body, vec3 gloss, float power, float sharp) {
  vec3 s = vec3(0.0);
${GLIMS.map(([x, y, z, r, k]) => `  s += chartGlim(p, n, eye, body, gloss, power, sharp, vec3(${g3(x)}, ${g3(y)}, ${g3(z)}), ${g3(r)}, ${g3(k * 2.4)});`).join('\n')}
  return s * vec3(${g3(warm.r)}, ${g3(warm.g)}, ${g3(warm.b)});
}
`;
})();
// The kit's light with this room's own shadows, shaded shelves and small lamps let into it.
function lit(ctx, how) {
  const base = lighting(ctx, how);
  const light = (material) => {
    base(material);
    const was = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      was(shader, renderer);
      shader.fragmentShader = SHADE + shader.fragmentShader
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse = reflectedLight.directSpecular = vec3(0.0);   // no lamp of another room comes through the walls')
        .replace('float on = max(dot(n, way), 0.0);', 'fall *= chartBar(vInRoom, lampAt[i]);\n    float on = max(dot(n, way), 0.0);')
        .replace('vec3 gloss = mix(', 'body *= chartAge(vInRoom, n);\n  vec3 gloss = mix(')
        .replace('float shade = shut.x * shut.y * shut.z;', 'float shade = shut.x * shut.y * shut.z * chartNook(vInRoom, n);')
        .replace('vec3 back = reflect(-eye, n);', 'got += shade * chartGlims(vInRoom, n, eye, body, gloss, power, sharp);\n  vec3 back = reflect(-eye, n);');
    };
    material.customProgramCacheKey = () => 'starcharts ' + key;
    return material;
  };
  light.lamps = base.lamps;
  return light;
}

///////////////
// The room
///////////////

const PARTS = { shell, vault, frieze, deck, railing, stair, chartWall, underLeft, greatMap, overStair, underRight, desk, glazedCase, doorWall, nook, galleryDrawers, clockWall, lookout, table, globe, model };

export function build(ctx, only = Object.keys(PARTS)) {
  const { room, plain } = ctx;
  const light = lit(ctx, {
    lamps: [
      { at: [TABLE[0], 1.8, TABLE[1]], color: '#6CBCFF', power: 3.4, reach: 1.45 },   // the stars over the table
      { at: [TABLE[0], HUNG, TABLE[1]], color: '#FFC688', power: 4.3, reach: 3.2 },     // the model's sun
      { at: [MAP.x, 4.55, -8.35], color: '#FFC98C', power: 3.4, reach: 1.9 },           // the lamps over the great map
      { at: [-0.75, 3.0, -6.2], color: '#FFB468', power: 3.2, reach: 1.9 },             // the wall of charts
      { at: [9.42, 1.16, -4.95], color: '#FFCE8E', power: 4.6, reach: 0.72 },           // the desk
      { at: [4, 4.75, -1.75], color: '#FFBE78', power: 2.8, reach: 1.6 },              // the clock over the door
    ],
    sky: '#3B3642', bounce: '#38281A',
  });
  const f = finishes(light, { lampLine: '#FFBC6C', window: '#7A5226', to: [0.2, -0.3, -0.3] });
  f.walnut.color.set('#9A8268');                       // browner than the observatory's, whose lamps are cooler
  f.dark.color.set('#75624F');
  f.grain.repeat.set(1 / 0.42, 1 / 0.62);              // finer in the grain, for joinery seen from a hand's breadth
  const at = { ctx, room, plain, light, f, own: owned(light, f), pile: stack(room), soft: shadows(room), idles: [], globes: [] };
  for (const name of only) PARTS[name](at);
  if (at.globes.length) lampGlasses(at);
  // Everywhere an eye can be: in the doorway, on the floor, on the stair and the gallery.
  const eyes = [1.2, 4.7].flatMap((y) => [[-1.6, y, -0.6], [9.4, y, -0.6], [-1.6, y, -9.75], [9.4, y, -9.75], [-1.2, y, 3], [1.2, y, 3]]);
  for (const mesh of at.pile.done(eyes)) if (mesh.material === at.own.rolls) wound(mesh);
  at.own.rolls.side = THREE.FrontSide;
  at.soft.done();
  return { idle(t, how) { for (const each of at.idles) each(t, how); } };
}

// The lamps' round glasses, each with a little light about it.
function lampGlasses({ room, globes }) {
  const glasses = orbs(globes.length, 'lit = mix(vec3(1.0, 0.5, 0.17), vec3(1.0, 0.86, 0.58), pow(1.0 - sqrt(rim), 0.6)) * (0.9 + 0.2 * n.y);');
  globes.forEach(([x, y, z, r], k) => glasses.setMatrixAt(k, new THREE.Matrix4().makeScale(r, r, r).setPosition(x, y, z)));
  room.add(glasses, sparks(globes.flatMap(([x, y, z]) => [x, y, z]), globes.flatMap(() => [0.34, 0.14, 0.035]), globes.map(([, , , r]) => r * 8), true));
}

// The finishes this room adds to the pair's own.
function owned(light, f) {
  const tinted = (o) => Object.assign(std('#FFFFFF', { flat: false, ...o }), { vertexColors: true });
  const metres = (map, per, up = per) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / per, 1 / up); return map; };
  const spines = tinted({ rough: 0.46, emissive: '#080402' });
  spines.map = backs();
  const lens = basic('#FFFFFF');
  lens.map = canvasTex(64, 64, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [q, tone] of [[0, '#FFE9BC'], [0.42, '#FFBE66'], [0.72, '#C06C22'], [0.79, '#4A220A'], [0.83, '#C08A44'], [0.88, '#F0C880'], [0.95, '#8A5A28'], [1, '#2A1608']]) g.addColorStop(q, tone);
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
  });
  // Gold leaf: brighter than the brass, its red ground showing where it is rubbed.
  const gilt = tinted({ rough: 0.27, metal: 0.72, emissive: '#2C1A06', ei: 0.8 });
  gilt.color.set('#EFC374');
  gilt.map = metres(canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#FFF4DC'; pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 150; k += 1) { const x = hash(k * 3.7) * w, y = hash(k * 5.1) * h, r = 5 + hash(k * 7.7) * 22; for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); g.addColorStop(0, k % 7 ? 'rgba(170,96,40,0.05)' : 'rgba(130,48,24,0.1)'); g.addColorStop(1, 'rgba(150,70,30,0)'); pen.fillStyle = g; pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } }
  }), 0.3);
  light(polished(gilt, { lampLine: '#FFC884', window: '#7A5226', to: [0.2, -0.3, -0.3], strong: 1.1 }));
  const damask = std('#FFFFFF', { rough: 0.7, flat: false, emissive: '#02050A' });
  damask.map = metres(canvasTex(512, 512, silk), 0.62);
  const cloth = std('#FFFFFF', { rough: 0.95, flat: false, emissive: '#03040A' });
  cloth.map = metres(canvasTex(256, 256, runner), 0.8, 0.8);
  cloth.map.offset.set(0.5, 0.5);
  cloth.bumpMap = cloth.map; cloth.bumpScale = 0.6;
  const worldly = tinted({ rough: 0.35, emissive: '#080502' });
  worldly.map = canvasTex(512, 256, oldWorld);
  const card = tinted({ rough: 0.8, emissive: '#0E0A05' });
  card.map = canvasTex(512, 64, inked);
  const hide = tinted({ rough: 0.36, emissive: '#060201' });
  hide.map = canvasTex(256, 256, buttoned);
  hide.bumpMap = hide.map; hide.bumpScale = 1.4;
  return {
    worldly: light(worldly), card: light(card), hide: light(hide), spines: light(spines), rolls: light(rolledPaper()), lens, gilt, damask: light(damask), cloth: light(cloth), metres,
    band: light(polished(Object.assign(tinted({ rough: 0.2, metal: 0.82, emissive: '#1A1006', side: THREE.DoubleSide }), { map: f.dull, color: new THREE.Color('#D8B06A') }), { lampLine: '#FFBC6C', window: '#7A5226', to: [0.2, -0.3, -0.3] })),
    plain: light(tinted({ rough: 0.42, emissive: '#080503' })), paper: light(tinted({ rough: 0.85, emissive: '#0C0905' })),
    glass: light(greenGlass()), bulb: basic('#FFF0CC'), glow: basic('#FFD08A'),
    touch: contact(), sheen: sheen(), crystal: light(tinted({ rough: 0.08, emissive: '#1C5A66', ei: 0.7 })), pane: basic('#BFD8E0', { opacity: 0.07, depthWrite: false }),
  };
}

// The edge of a shelf or an upright, w by h, with the two faces that run `deep` back from it.
function rim(w, h, deep, across = false) {
  const face = flat(w, h).translate(0, 0, deep), long = across ? w : h, off = across ? h / 2 : w / 2;
  const sides = [-1, 1].map((e) => { const g = across ? flat(long, deep).rotateX(-e * Math.PI / 2) : flat(deep, long).rotateY(e * Math.PI / 2); return g.translate(across ? 0 : e * off, across ? e * off : 0, deep / 2); });
  const made = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv']) made.setAttribute(name, new THREE.Float32BufferAttribute([face, ...sides].flatMap((g) => [...g.toNonIndexed().attributes[name].array]), name === 'uv' ? 2 : 3));
  if (across) { const uv = made.attributes.uv; for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i)); }
  return made;
}
// The soft dark under a thing that stands on a table or a shelf: put it as a flat face.
function contact() {
  const m = basic('#FFFFFF', { opacity: 1, depthWrite: false });
  m.map = canvasTex(64, 64, (pen, w, h) => { const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); for (const [q, a] of [[0, 0.8], [0.5, 0.5], [1, 0]]) g.addColorStop(q, 'rgba(4,2,1,' + a + ')'); pen.clearRect(0, 0, w, h); pen.fillStyle = g; pen.fillRect(0, 0, w, h); });
  m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2;
  return m;
}
// What a pane of glass gives back: slanting bands of the room's light, brighter to its edges.
function sheen() {
  const m = basic('#FFE8C8', { opacity: 1, depthWrite: false });
  m.map = canvasTex(256, 256, (pen, w, h) => {
    pen.clearRect(0, 0, w, h);
    for (const [x, wide, a] of [[20, 46, 0.13], [78, 14, 0.1], [150, 70, 0.1], [232, 10, 0.12]]) { const g = pen.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,240,215,' + a * 1.5 + ')'); g.addColorStop(0.7, 'rgba(255,240,215,' + a * 0.3 + ')'); g.addColorStop(1, 'rgba(255,240,215,0)'); pen.fillStyle = g; pen.beginPath(); pen.moveTo(x + 40, 0); pen.lineTo(x + 40 + wide, 0); pen.lineTo(x - 40 + wide, h); pen.lineTo(x - 40, h); pen.fill(); }
    pen.strokeStyle = 'rgba(200,240,230,0.35)'; pen.lineWidth = 3; pen.strokeRect(1, 1, w - 2, h - 2);
  });
  return m;
}
const touch = (place, own, x, y, z, w, d, turn = 0) => place.put(own.touch, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, y + 0.0015, z], [0, turn, 0]);
// A flat face w by h whose texture runs in metres from its middle.
const flat = (w, h) => { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, (uv.getX(i) - 0.5) * w, (uv.getY(i) - 0.5) * h); return g; };
// Each wall as a place of its own, z out from it: along the left x is how far in from the door, along
// the right and over the door it runs the other way.
const left = (pile) => pile.on([X0, 0, 0], [0, Math.PI / 2, 0]);
const right = (pile) => pile.on([X1, 0, 0], [0, -Math.PI / 2, 0]);
const back = (pile) => pile.on([0, 0, B]);
const fore = (pile) => pile.on([0, 0, F], [0, Math.PI, 0]);
const PALE = ['#F0E0D2', '#D6C4B6', '#E6D2C2', '#C8B6AA'];

// The floor of glossed herringbone, scuffed where one walks, and the walls in silk over panelling.
function shell({ ctx, pile, light, f, own }) {
  const w = ctx.c.w, t = ctx.c.t, long = F - B, mid = (F + B) / 2;
  const parquet = std('#FFFFFF', { rough: 0.27, flat: false, emissive: '#060301' });
  parquet.map = own.metres(canvasTex(504, 504, herringbone), 0.76);
  parquet.bumpMap = parquet.map;
  parquet.bumpScale = 0.5;
  // Boards darker toward the walls, dulled along the ways walked, no two metres alike.
  parquet.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec2 at = vInRoom.xz;
        float worn = 0.5 + 0.25 * sin(at.x * 1.7 + 1.3 * sin(at.y * 1.1)) + 0.25 * sin(at.y * 2.3 + 1.7 * sin(at.x * 0.9 + 2.0));
        float fine = 0.5 + 0.5 * sin(at.x * 9.0 + 3.0 * sin(at.y * 5.0)) * sin(at.y * 7.0 + 2.0 * sin(at.x * 6.0));
        float path = exp(-pow(at.x * 0.9, 2.0)) + exp(-pow((length(at - vec2(${g3(TABLE[0])}, ${g3(TABLE[1])})) - 2.0) * 1.6, 2.0));
        roughnessFactor = clamp(roughnessFactor + 0.16 * worn * fine + 0.12 * path * fine, 0.0, 1.0);
        diffuseColor.rgb *= vec3(0.74, 0.66, 0.58) * (1.0 + 0.4 * worn + 0.12 * fine * path);
        waxed = (1.0 - 0.45 * worn * fine) * (1.0 - 0.5 * min(path, 1.0) * (0.4 + 0.6 * fine));`)
      // Its wax gives back the lit map, the lamps and the glow of the table, drawn out as they lie further off.
      .replace('#include <opaque_fragment>', `{
        vec3 wn = normalize(mix(vec3(0.0, 1.0, 0.0), normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix)), 0.55));
        vec3 we = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom), wr = reflect(-we, wn);
        float graze = 0.05 + 0.95 * pow(1.0 - max(we.y, 0.0), 4.0);
        vec3 back = vec3(0.0);
        if (wr.z < -0.02) {
          float wt = (${g3(B)} - vInRoom.z) / wr.z; vec2 wp = (vInRoom + wr * wt).xy - vec2(${g3(MAP.x)}, ${g3(MAP.y)});
          float blur = 0.08 + 0.1 * wt; vec2 inn = smoothstep(vec2(${g3(MAP.w / 2)}, ${g3(MAP.h / 2)}) + blur, vec2(${g3(MAP.w / 2)}, ${g3(MAP.h / 2)}) - blur, abs(wp));
          back += inn.x * inn.y * mix(vec3(0.10, 0.16, 0.24), vec3(0.62, 0.36, 0.13), smoothstep(${g3(MAP.r - 0.1)} - blur, ${g3(MAP.r + 0.1)} + blur, length(wp)));
        }
        ${[[-1.28, 3.1, -4.33], [-1.28, 3.1, -8.07], [5.03, 1.62, -8.53], [0, 2.32, -1.55], [6.3, 2.32, -1.62], [8.95, 2.32, -3.05], [3.34, 1.44, -1.06], [4, HUNG, -5.3]].map(([a, b, c], k) => `{ vec3 wl = vec3(${g3(a)}, ${g3(b)}, ${g3(c)}) - vInRoom; float wd = length(wl); vec3 off = wr - wl / wd; off.y *= 0.4; back += vec3(1.0, 0.56, 0.22) * ${k === 7 ? '1.6' : '0.9'} * exp(-dot(off, off) * ${k === 7 ? '90.0' : '240.0'}); }`).join('\n        ')}
        outgoingLight += back * graze * waxed * 1.75;
        float round0 = distance(vInRoom.xz, vec2(${g3(TABLE[0])}, ${g3(TABLE[1])}));
        outgoingLight += diffuseColor.rgb * vec3(0.16, 0.6, 1.0) * 1.5 * smoothstep(0.7, 1.5, round0) * exp(-pow(max(round0 - 1.2, 0.0) / 1.15, 2.0));
      }
      #include <opaque_fragment>`);
    shader.fragmentShader = 'float waxed = 1.0;\n' + shader.fragmentShader;
  };
  parquet.customProgramCacheKey = () => 'starcharts-floor';
  light(parquet);
  pile.put(parquet, flat(X1 - X0, long).rotateX(-Math.PI / 2), [4, FLOOR_UP, mid]);
  pile.put(parquet, flat(w, FRONT).rotateX(-Math.PI / 2), [0, FLOOR_UP, F / 2]);
  // The throat.
  for (const s of [-1, 1]) pile.put(f.dark, slab(FRONT, t, 0.0002, 0.0001), [(s * w) / 2, t / 2, F / 2], [0, (-s * Math.PI) / 2, 0]);
  pile.put(f.dark, slab(w, FRONT, 0.0002, 0.0001).rotateX(Math.PI / 2), [0, t, F / 2]);
  // The walls.
  pile.put(own.damask, flat(long, SPRING), [X0, SPRING / 2, mid], [0, Math.PI / 2, 0]);
  pile.put(own.damask, flat(long, SPRING), [X1, SPRING / 2, mid], [0, -Math.PI / 2, 0]);
  pile.put(own.damask, flat(X1 - X0, SPRING), [4, SPRING / 2, B]);
  pile.put(own.damask, flat(-w / 2 - X0, SPRING), [(X0 - w / 2) / 2, SPRING / 2, F], [0, Math.PI, 0]);
  pile.put(own.damask, flat(X1 - w / 2, SPRING), [(X1 + w / 2) / 2, SPRING / 2, F], [0, Math.PI, 0]);
  pile.put(own.damask, flat(w, SPRING - t), [0, (SPRING + t) / 2, F], [0, Math.PI, 0]);
}

// The vault: old gilt figures on a blue-green heaven, between ribs, small lamps for its stars.
function vault({ pile, light, f, own, room, plain, idles }) {
  const half = (F - B) / 2, mid = (F + B) / 2, up = CROWN - SPRING;
  const R = (half * half + up * up) / (2 * up), cy = CROWN - R, open = Math.asin(half / R), N = 14;
  const heaven = std('#FFFFFF', { rough: 0.62, flat: false, emissive: '#FFFFFF', ei: 0.15 });
  heaven.map = heaven.emissiveMap = canvasTex(840, 1434, heavens);
  light(heaven);
  const on = (a, r = R) => [cy + r * Math.cos(a), mid - r * Math.sin(a)];
  for (let b = 0; b < 2; b += 1) {
    const position = [], normal = [], uv = [], index = [];
    for (let i = 0; i <= N; i += 1) {
      const a = -open + (2 * open * i) / N, [y, z] = on(a);
      for (const e of [0, 1]) { position.push(X0 + b * 6 + e * 6, y, z); normal.push(0, -Math.cos(a), Math.sin(a)); uv.push(b ? 1 - e : e, b ? 1 - i / N : i / N); }
      if (i) { const k = i * 2; index.push(k - 2, k + 1, k - 1, k - 2, k, k + 1); }
    }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    made.setIndex(index);
    pile.put(heaven, made);
  }
  // Ribs of walnut with a gilt bead, from wall to wall.
  const arc = (x, r) => Array.from({ length: N + 1 }, (_, i) => { const a = -open + (2 * open * i) / N, [y, z] = on(a, r); return { at: [x, y, z], side: [1, 0, 0], out: [0, -Math.cos(a), Math.sin(a)] }; });
  for (const x of [X0 + 0.07, 1, 4, 7, X1 - 0.07]) {
    pile.put(f.walnut, swept(arc(x, R + 0.02), [[0.11, 0], [0.08, 0.14], [-0.08, 0.14], [-0.11, 0]], false), [0, 0, 0], [0, 0, 0], 1, '#C4AEA0');
    pile.put(own.gilt, swept(arc(x, R - 0.12), [[0.022, 0], [0, 0.024], [-0.022, 0]], false));
  }
  for (const a of [-0.36, 0, 0.36]) {
    const [y, z] = on(a, R - 0.005);
    pile.put(f.walnut, slab(X1 - X0, 0.12, 0.09, 0.03, 1, true), [4, y, z], [Math.PI / 2 - a, 0, 0], 1, '#C4AEA0');
    for (const x of [1, 4, 7]) if (a || x !== 4) { const [yy, zz] = on(a, R - 0.13); pile.put(own.gilt, turned([[0.13, 0], [0.12, 0.03], [0.06, 0.04], [0, 0.085]], 10), [x, yy, zz], [Math.PI - a, 0, 0]); }
  }
  // The ends of the vault, each with a fan of the ship's roundels, lit.
  for (const s of [-1, 1]) {
    const edge = Array.from({ length: 15 }, (_, i) => { const a = -open + (2 * open * i) / 14; return new THREE.Vector2(Math.sin(a) * R, cy + R * Math.cos(a)); });
    const end = pile.on([s < 0 ? X0 : X1, 0, mid], [0, (-s * Math.PI) / 2, 0]);
    end.put(f.dark, new THREE.ShapeGeometry(new THREE.Shape(edge)), [0, 0, 0.002], [0, 0, 0], 1, '#A08A7C');
    for (const [x, y, r] of [[0, 6.12, 0.42], [-1.02, 6.02, 0.34], [1.02, 6.02, 0.34], [-1.9, 5.86, 0.27], [1.9, 5.86, 0.27], [-2.62, 5.7, 0.2], [2.62, 5.7, 0.2]]) {
      end.put(f.bronze, turned([[r, 0], [r * 0.9, 0.06], [r * 0.72, 0.03]], 6), [x, y, 0.003], [Math.PI / 2, 0, 0]);
      end.put(own.lens, new THREE.CircleGeometry(r * 0.73, 16), [x, y, 0.035]);
    }
  }
  // The stars themselves.
  const spots = [], tint = [], size = [];
  for (let k = 0; k < (plain ? 160 : 420); k += 1) {
    const [y, z] = on((hash(k * 3.1) * 2 - 1) * open * 0.96, R - 0.03);
    spots.push(X0 + 0.2 + hash(k * 7.3) * 11.6, y, z); size.push(0.02 + 0.05 * hash(k * 5.9) ** 5);
    const c = new THREE.Color(['#FFE2B0', '#FFFFFF', '#BFDCFF'][k % 3]); tint.push(c.r, c.g, c.b);
  }
  const lamps = sparks(spots, tint, size);
  room.add(lamps);
  idles.push((t) => { lamps.material.uniforms.time.value = t * 0.5; });
}

// Points of light, each its own size in metres and its own colour, twinkling; or `soft`, only the glow
// in the air about a lamp.
function sparks(spots, tint, size, soft = false) {
  const cloud = new THREE.BufferGeometry();
  cloud.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  cloud.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  cloud.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, tall: { value: 800 } },
    vertexShader: 'attribute float size; attribute vec3 color; uniform float time; uniform float tall; varying vec3 vTint; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = max(2.0, size * 1.6 * projectionMatrix[1][1] * tall / -p.z); vTint = color * (0.75 + 0.35 * sin(time * 1.7 + position.x * 40.0 + position.y * 23.0)); }',
    fragmentShader: soft ? 'varying vec3 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = (1.0 - r) * (1.0 - r) * (1.0 - r) * 0.55; gl_FragColor = vec4(vTint * a, 1.0);\n#include <colorspace_fragment>\n }' : 'varying vec3 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float a = exp(-r * r * 30.0) * 1.15 + 0.16 * exp(-r * 4.5) * (1.0 - r) * (1.0 - r); gl_FragColor = vec4(mix(vTint, vec3(1.0), exp(-r * r * 40.0) * 0.7) * a, 1.0);\n#include <colorspace_fragment>\n }',
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false,
  });
  const points = new THREE.Points(cloud, material);
  points.onBeforeRender = (renderer) => { material.uniforms.tall.value = renderer.domElement?.height ?? 800; };
  return points;
}

// Under the vault a frieze of roundels over a brass-lined rail, and a skirting at the floor.
function frieze({ pile, f, own, ctx }) {
  const w = ctx.c.w, long = F - B, mid = (F + B) / 2;
  const row = (place, wide, n, skip) => {
    place.put(f.dark, slab(wide, 0.34, 0.03, 0.004, 1, true), [0, 5.19, 0]);
    place.put(f.walnut, slab(wide, 0.1, 0.14, 0.06, 1, true), [0, 5.36, 0], [0, 0, 0], 1, '#D8C4B6');
    place.put(f.walnut, slab(wide, 0.07, 0.1, 0.04, 1, true), [0, 5.0, 0], [0, 0, 0], 1, '#D8C4B6');
    place.put(own.gilt, slab(wide, 0.018, 0.018, 0.008, 1, true), [0, 5.045, 0.07]);
    for (let k = 0; k < n; k += 1) {
      const x = -wide / 2 + ((k + 0.5) * wide) / n;
      place.put(f.bronze, turned([[0.135, 0.02], [0.12, 0.06], [0.094, 0.04]], 6), [x, 5.195, 0.01], [Math.PI / 2, 0, 0]);
      place.put((k * 5 + skip) % 7 ? own.lens : f.bronze, new THREE.CircleGeometry(0.098, 10), [x, 5.195, 0.052]);
    }
  };
  row(pile.on([X0, 0, mid], [0, Math.PI / 2, 0]), long, 8, 1);
  row(pile.on([X1, 0, mid], [0, -Math.PI / 2, 0]), long, 8, 4);
  row(pile.on([4, 0, B]), X1 - X0, 11, 3);
  row(pile.on([4, 0, F], [0, Math.PI, 0]), X1 - X0, 11, 6);
  const skirt = (place, wide) => { place.put(f.walnut, slab(wide, 0.2, 0.035, 0.02, 1, true), [0, 0.1, 0], [0, 0, 0], 1, '#B8A498'); };
  skirt(pile.on([(X1 + w / 2 + 0.15) / 2, 0, F], [0, Math.PI, 0]), X1 - w / 2 - 0.15);
  skirt(pile.on([(X0 - w / 2 - 0.15) / 2, 0, F], [0, Math.PI, 0]), -X0 - w / 2 - 0.15);
}

///////////////
// The gallery and its stair
///////////////

// A cast bracket reaching w out and h down from its corner at the origin: a curved web between two edges.
function arm(w, h, thick = 0.05) {
  const outer = [], n = 6;
  for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI / 2; outer.push([w * (1 - Math.cos(a)), -h * (1 - Math.sin(a))]); }
  const inner = outer.map(([x, y], i) => { const a = (i / n) * Math.PI / 2, q = 0.045 + 0.02 * Math.sin(a * 2); return [Math.max(0, x - q * Math.sin(a + 0.4)), Math.min(0, y + q * Math.cos(a - 0.4))]; });
  const shape0 = new THREE.Shape([...outer, ...inner.reverse()].map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape0, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
}
// The gallery: boards on joists, a carved edge with a gilt bead, bronze posts under it.
function deck({ pile, f, own }) {
  const wide = X1 - EDGE.x, deepF = EDGE.d - FRONT;
  pile.put(f.walnut, flat(wide, F - B).rotateX(-Math.PI / 2), [(X1 + EDGE.x) / 2, DECK, (F + B) / 2]);
  pile.put(f.walnut, flat(deepF, EDGE.x - X0).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), [(X0 + EDGE.x) / 2, DECK, F - deepF / 2]);
  pile.put(f.dark, flat(wide, F - B).rotateX(Math.PI / 2), [(X1 + EDGE.x) / 2, DECK - 0.1, (F + B) / 2]);
  pile.put(f.dark, flat(deepF, EDGE.x - X0).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), [(X0 + EDGE.x) / 2, DECK - 0.1, F - deepF / 2]);
  // The runner along it.
  pile.put(own.cloth, flat(0.8, 7.9).rotateX(-Math.PI / 2), [8.86, DECK + 0.006, -5.5]);
  pile.put(own.cloth, flat(0.8, 9.9).rotateX(-Math.PI / 2), [3.95, DECK + 0.006, -1.62], [0, Math.PI / 2, 0]);
  for (let k = 0; k < 11; k += 1) pile.put(f.walnut, slab(0.07, deepF, 0.09, 0.012), [X0 + 0.5 + k * 0.92, DECK - 0.09, F - deepF / 2], [Math.PI / 2, 0, 0], 1, '#A8968A');
  for (let k = 0; k < 7; k += 1) pile.put(f.walnut, slab(wide, 0.07, 0.09, 0.012, 1, true), [(X1 + EDGE.x) / 2, DECK - 0.09, -2.9 - k * 0.93], [Math.PI / 2, 0, 0], 1, '#A8968A');
  const edge = (place, long) => {
    place.put(f.walnut, slab(long, 0.24, 0.05, 0.012, 1, true), [0, DECK - 0.09, 0], [0, 0, 0], 1, '#E6D2C2');
    place.put(f.walnut, slab(long, 0.05, 0.08, 0.02, 1, true), [0, DECK + 0.002, 0], [0, 0, 0], 1, '#F0E0D2');
    place.put(own.gilt, slab(long, 0.022, 0.066, 0.01, 1, true), [0, DECK - 0.055, 0]);
    place.put(own.gilt, slab(long, 0.016, 0.06, 0.007, 1, true), [0, DECK - 0.185, 0]);
    for (let x = -long / 2 + 0.24; x < long / 2 - 0.1; x += 0.6) place.put(own.gilt, turned([[0.034, 0], [0.024, 0.014], [0, 0.02]], 6), [x, DECK - 0.12, 0.049], [Math.PI / 2, 0, 0]);
  };
  edge(pile.on([(X0 + EDGE.x) / 2, 0, -EDGE.d + 0.05], [0, Math.PI, 0]), EDGE.x - X0);
  edge(pile.on([EDGE.x + 0.05, 0, -(EDGE.d + STAIR.d) / 2], [0, -Math.PI / 2, 0]), STAIR.d - EDGE.d);
  for (const [x, d] of [[3.4, 2.46], [8.16, 2.46], [8.16, 3.9], [8.16, 6.9], [8.16, 8.46]]) {
    pile.put(f.bronze, turned([[0.085, 0], [0.085, 0.1], [0.06, 0.13], [0.05, 0.2], [0.04, 2.24], [0.058, 2.27], [0.042, 2.31], [0.095, 2.56]], 13), [x, 0, -d]);
    pile.put(own.gilt, turned([[0.05, 1.18], [0.064, 1.22], [0.05, 1.26]], 22), [x, 0, -d]);
    for (const a of d === 2.46 ? [0, 2, 3] : [1, 3]) pile.on([x, 0, -d], [0, (a * Math.PI) / 2, 0]).put(f.bronze, arm(0.46, 0.58), [0.035, 2.61, 0]);
  }
}

// The railing: turned bronze posts, brass bars, and a star in a ring in every bay.
function railing(at) {
  const { pile, f, own } = at;
  const bay = (place, long, climb = 0, star8 = true) => {
    const y = (x) => (x / long) * climb;
    const n = Math.max(2, Math.round(long / 0.145));
    for (let k = 1; k < n; k += 1) {
      const x = (k / n) * long, mid = Math.abs(x - long / 2) < 0.13;
      if (mid && star8) continue;
      place.put(f.brass, bar([x, y(x) + 0.09, 0], [x, y(x) + 0.95, 0], 0.0095, 3));
    }
    if (star8) {
      const x = long / 2, h = y(x) + 0.52;
      place.put(f.brass, hoop(0.14, 0.011, 16, 3), [x, h, 0]);
      for (const e of [0, 1]) place.put(own.gilt, starry(6, 0.125, 0.05, 0.016), [x, h, 0], [0, e * Math.PI, 0]);
      place.put(f.brass, bar([x, y(x) + 0.09, 0], [x, h - 0.14, 0], 0.0095, 3));
      place.put(f.brass, bar([x, h + 0.14, 0], [x, y(x) + 0.95, 0], 0.0095, 3));
    }
    const rail = (h, section, material, tint) => place.put(material, swept([{ at: [0, h, 0], side: [0, 0, 1], out: [0, 1, 0] }, { at: [long, h + climb, 0], side: [0, 0, 1], out: [0, 1, 0] }], section), [0, 0, 0], [0, 0, 0], 1, tint);
    rail(0.075, [[0.018, 0], [0.018, 0.02], [-0.018, 0.02], [-0.018, 0]], f.brass);
    rail(0.945, [[0.03, 0], [0.036, 0.022], [0.026, 0.046], [0, 0.056], [-0.026, 0.046], [-0.036, 0.022], [-0.03, 0]], f.walnut, '#FFE6D0');
  };
  const post = (x, y, z, high = 1.02) => {
    pile.put(f.bronze, turned([[0.036, 0], [0.034, 0.1], [0.026, 0.3], [0.019, high - 0.12], [0.034, high]], 8), [x, y, z]);
    pile.put(own.gilt, turned([[0.02, high], [0.037, high + 0.035], [0, high + 0.078]], 8), [x, y, z]);
  };
  const run = (from, to, n, turn, along) => {
    const step = (to - from) / n;
    for (let k = 0; k <= n; k += 1) {
      const [x, z] = along(from + k * step);
      post(x, DECK, z);
      if (k < n) bay(pile.on([x, DECK, z], [0, turn, 0]), step, 0, k % 2 === 1);
    }
  };
  run(X0 + 0.02, 8.14, 9, 0, (x) => [x, -EDGE.d - 0.0 + 0.0]);
  run(EDGE.d, STAIR.d + 0.03, 5, Math.PI / 2, (d) => [8.14, -d]);
  // Up the stair.
  const x0 = 5.03, x1 = 8.14, slope = STAIR.rise / STAIR.going, y0 = (x0 - STAIR.x) * slope + 0.06, z = -(STAIR.d + 0.03);
  post(x0, 0, z, y0 + 1.03);
  const mid = (x0 + x1) / 2;
  post(mid, (mid - STAIR.x) * slope + 0.02, z);
  bay(pile.on([x0, y0, z]), mid - x0, (mid - x0) * slope, false);
  bay(pile.on([mid, y0 + (mid - x0) * slope, z]), x1 - mid, DECK - (y0 + (mid - x0) * slope), false);
  // The lamp on the stair's foot.
  pile.put(f.brass, turned([[0.03, 0], [0.05, 0.02], [0.02, 0.05], [0.03, 0.08]], 14), [x0, y0 + 1.09, z]);
  at.globes.push([x0, y0 + 1.23, z, 0.078]);
}

// A drawer's front on a face at z, standing proud: bevelled, two brass cups or one, a card in a brass
// frame; drawn out by `out`, with its own sides and what lies in it.
// A little card with something written on it, one of eight.
function carded(w, h, k) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i += 1) uv.setXY(i, ((k % 4) + uv.getX(i)) / 4, (Math.floor(k / 4) % 2 + uv.getY(i)) / 2); return g; }
const CUP = turned([[0.036, 0], [0.028, 0.018], [0, 0.026]], 6, Math.PI / 2, Math.PI);
function drawer(place, { f, own }, w, h, x, y, z, k, { out = 0, cups = 2, near = true, charts = true } = {}) {
  const tint = new THREE.Color(PALE[Math.floor(hash(k * 3.3) * 4)]).multiplyScalar(1.0 + hash(k * 7.1) * 0.42);
  place.put(f.walnut, slab(w, h, 0.026, 0.009, 1, true), [x, y, z + out], [0, 0, 0], 1, tint);
  const face = z + out + 0.026;
  for (const s of cups > 1 ? [-1, 1] : [0]) place.put(f.brass, CUP, [x + s * w * 0.29, y + (cups > 1 ? 0.004 : -h * 0.1), face - 0.001], [Math.PI / 2, 0, 0], 1.12);
  const cy = cups > 1 ? y : y + h * 0.24;
  if (near) place.put(f.brass, new THREE.PlaneGeometry(0.108, 0.048), [x, cy, face + 0.0012]);
  place.put(own.card, carded(0.092, 0.032, k), [x, cy, face + (near ? 0.0026 : 0.001)], [0, 0, 0], 1, ['#E8D8B0', '#DCC898', '#EFE4C8'][k % 3]);
  if (!out) return;
  for (const s of [-1, 1]) place.put(f.walnut, new THREE.BoxGeometry(0.014, h * 0.8, out), [x + s * (w / 2 - 0.02), y - h * 0.06, z + out / 2], [0, 0, 0], 1, '#F0DCCB');
  place.put(f.dark, flat(w - 0.05, out).rotateX(-Math.PI / 2), [x, y - h * 0.3, z + out / 2], [0, 0, 0], 1, '#4A3C34');
  if (!charts) return;
  // Loose sheets, a little askew, and a roll or two on them.
  for (let q = 0; q < 3; q += 1) place.put(own.paper, new THREE.PlaneGeometry(w * (0.8 - q * 0.06), out * 0.86).rotateX(-Math.PI / 2), [x + (hash(k + q) - 0.5) * 0.03, y - h * 0.24 + q * 0.008, z + out / 2], [0, (hash(k * 3 + q) - 0.5) * 0.1, 0], 1, ['#D8C08C', '#E8D8AE', '#C8B078'][(q + k) % 3]);
  chart(place, own, 0.03, w * 0.62, k, [x - w * 0.31 + 0.02, y - h * 0.24 + 0.05, z + out * 0.55], [0, -Math.PI / 2 + 0.06, 0], { near: true, ribbon: true });
}
// A plan chest w by h by deep, its drawers shallow; `open` lists those drawn out, [row, how far].
function chest(place, at, w, h, deep, rows, seed, { cols = 1, open = [], cups = 2, near = true } = {}) {
  const { f, own } = at;
  place.put(f.dark, flat(w - 0.02, h - 0.1), [0, h / 2 + 0.03, deep - 0.014], [0, 0, 0], 1, '#8A7A70');
  for (const s of [-1, 1]) place.put(f.dark, slab(0.05, h - 0.09, deep, 0.008), [s * (w / 2 - 0.025), 0.09 + (h - 0.09) / 2, 0], [0, 0, 0], 1, '#E0CCBE');
  place.put(f.dark, slab(w, 0.09, deep + 0.015, 0.012, 1, true), [0, 0.045, 0]);
  place.put(f.walnut, board(w + 0.02, deep + 0.05, 0.04, 0.013), [0, h + 0.04, (deep + 0.05) / 2], [0, 0, 0], 1, '#F0DCCB');
  place.put(f.brass, slab(w, 0.012, 0.006, 0.002, 1, true), [0, h - 0.012, deep]);
  const each = (h - 0.12) / rows, wide = (w - 0.1) / cols;
  for (let c = 0; c < cols; c += 1) for (let r = 0; r < rows; r += 1) {
    const out = open.find(([a, , b = 0]) => a === r && b === c)?.[1] ?? 0;
    drawer(place, at, wide - 0.016, each - 0.016, -w / 2 + 0.05 + (c + 0.5) * wide, 0.1 + (r + 0.5) * each, deep - 0.016, seed * 17 + r * 3 + c * 29, { out, cups, near });
  }
}

// The stair: treads with worn brass edges and a runner, over a chest of drawers that climbs with them.
function stair(at) {
  const { pile, f, own, soft } = at;
  const { x: x0, going, rise, n, d } = STAIR, wide = 10 - d, z = -(d + 10) / 2;
  const side = pile.on([0, 0, -(d + 0.06)]);
  for (let k = 0; k < n; k += 1) {
    const x = x0 + (k + 0.5) * going, y = (k + 1) * rise;
    if (k < n - 1) {
      pile.put(f.walnut, board(going + 0.035, wide, 0.035, 0.01), [x - 0.012, y, z], [0, 0, 0], 1, PALE[k % 4]);
      pile.put(own.cloth, flat(going, 0.72).rotateX(-Math.PI / 2), [x, y + 0.004, z]);
    }
    pile.put(f.walnut, slab(wide, rise, 0.012, 0.002, 1, true), [x - going / 2 + 0.01, y - rise / 2, z], [0, -Math.PI / 2, 0], 1, '#A8948A');
    pile.put(own.cloth, flat(0.72, rise), [x - going / 2 - 0.0035, y - rise / 2 - 0.01, z], [0, -Math.PI / 2, 0]);
    pile.put(f.brass, bar([x - going / 2 - 0.012, y - rise + 0.012, z - 0.4], [x - going / 2 - 0.012, y - rise + 0.012, z + 0.4], 0.006, 3));
    if (k < n - 1) pile.put(f.brass, slab(wide, 0.02, 0.004, 0.001, 1, true), [x - going / 2 - 0.0295, y - 0.018, z], [0, -Math.PI / 2, 0]);
    side.put(f.dark, slab(going + 0.002, y - 0.03, 0.03, 0.001), [x, (y - 0.03) / 2, 0]);
  }
  // Its drawers, two steps wide, each column a drawer taller than the last.
  const open = { '4,2': 0.2, '6,1': 0.27, '7,4': 0.16 };
  for (let c = 0; c < n / 2; c += 1) {
    const x = x0 + (c * 2 + 1) * going, w = going * 2 - 0.03;
    side.put(f.walnut, slab(0.022, (c * 2 + 1) * rise - 0.03, 0.05, 0.006), [x - going, ((c * 2 + 1) * rise - 0.03) / 2, 0], [0, 0, 0], 1, '#E0CCBE');
    for (let r = 0; r < c; r += 1) drawer(side, at, w, rise * 2 - 0.022, x, 0.02 + (r + 0.5) * rise * 2, 0.03, c * 13 + r * 5, { cups: 1, near: false, out: open[c + ',' + r] ?? 0 });
    side.put(f.walnut, slab(w, rise - 0.05, 0.02, 0.012, 1, true), [x, c * rise * 2 + rise / 2 - 0.01, 0.03], [0, 0, 0], 1, PALE[c % 4]);
  }
  // A string of walnut along the wall, and the light under the landing.
  pile.put(f.walnut, slab(4.5, 0.24, 0.03, 0.01, 1, true), [x0 + 1.82, 1.62, B], [0, 0, Math.atan2(rise, going)], 1, '#C8B4A6');
  soft.put(x0 + 1.9, -d + 0.02, 4.2, 0.9);
  soft.put(x0 + 0.05, z, 0.5, 1.7);
}

///////////////
// Charts, and the walls that hold them
///////////////

// Eight papers side by side, each as its back looks once it is rolled: the chart shows through, and years.
function papers() {
  const paper = ['#E8D6AE', '#DCC493', '#C9AE7C', '#EFE4C6', '#8FA8B4', '#D8BC8A', '#B89468', '#E2CFA2'];
  return canvasTex(1024, 256, (pen, w, h) => {
    const s = w / 8;
    paper.forEach((tone, k) => {
      pen.save(); pen.beginPath(); pen.rect(k * s, 0, s, h); pen.clip();
      pen.fillStyle = tone; pen.fillRect(k * s, 0, s, h);
      pen.strokeStyle = k === 4 ? 'rgba(230,240,250,0.45)' : 'rgba(80,50,24,0.24)'; pen.lineWidth = 1;
      for (let j = 0; j < 7; j += 1) { pen.beginPath(); pen.arc(k * s + hash(k * 7 + j) * s, hash(k + j * 3) * h, 10 + j * 7, 0, TAU); pen.stroke(); }
      for (let j = 0; j < 44; j += 1) { const x = k * s + hash(k * 3 + j) * s, y = hash(k * 5 + j * 7) * h, r = 3 + hash(j) * 22, g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, j % 3 ? 'rgba(96,54,20,0.2)' : 'rgba(255,244,214,0.24)'); g.addColorStop(1, 'rgba(96,54,20,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
      pen.restore();
    });
  });
}
const RIBBON = ['#8E1E1A', '#234E7C', '#7A2A58', '#8E1E1A', '#B08A3A', '#2E5A3A'];
// A chart is put down as the box it just fits, and each point of it works out where the eye's line meets
// the roll itself: a true round, its end wound and hollow, its outer edge laid down along it and a
// ribbon round it. (A box says what is in it by its corners, once all are joined: wound() below.)
function rolledPaper() {
  const m = std('#FFFFFF', { rough: 0.78, flat: false, emissive: '#0C0804', side: THREE.DoubleSide });
  m.vertexColors = true;
  m.map = papers();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec4 rollA;\nattribute vec4 rollB;\nattribute vec4 rollC;\nvarying vec4 vRollA;\nvarying vec4 vRollB;\nvarying vec4 vRollC;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRollA = rollA; vRollB = rollB; vRollC = rollC;');
    shader.fragmentShader = 'varying vec4 vRollA;\nvarying vec4 vRollB;\nvarying vec4 vRollC;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `
  vec3 rollN;
  {
    vec3 eyeAt = (toRoom * vec4(cameraPosition, 1.0)).xyz, look = normalize(vInRoom - eyeAt), from = eyeAt - vRollA.xyz, W = normalize(vRollB.xyz);
    float R = vRollA.w, L = vRollB.w, dW = dot(look, W), oW = dot(from, W);
    // Pressed a little flat by its own years, and sunk on what it lies on.
    float flatter = 1.0 + 0.24 * fract(vRollC.z * 7.31), seed = vRollC.z;
    vec3 X = normalize(cross(W, vec3(0.02, 1.0, 0.03))), Y = cross(W, X), tone;
    vec2 dp = vec2(dot(look, X), dot(look, Y) * flatter), op = vec2(dot(from, X), (dot(from, Y) - (R - R / flatter)) * flatter);
    float qa = max(dot(dp, dp), 1e-7), qb = dot(op, dp), q = qb * qb - qa * (dot(op, op) - R * R);
    float te = dW > 0.0 ? -oW / dW : (L - oW) / min(dW, -1e-5);
    vec2 pe = op + te * dp;
    float far = length(vInRoom - eyeAt), paperAt = (vRollC.x + 0.5) / 8.0;
    if (dot(pe, pe) <= R * R) {
      float a = atan(pe.x, pe.y) / 6.28318 + seed, rr = length(pe) / R, hole = 0.26 + 0.16 * fract(seed * 3.7);
      hole *= 1.0 + 0.12 * sin(a * 12.566 + seed * 20.0);
      tone = textureLod(map, vec2(paperAt, 0.5), 5.0).rgb;
      if (rr < hole) {
        float ti = (-qb + sqrt(max(qb * qb - qa * (dot(op, op) - R * R * hole * hole), 0.0))) / qa;
        vec2 pi = normalize(op + ti * dp);
        rollN = -(X * pi.x + Y * pi.y);
        tone *= 0.55 * exp(-abs((ti - te) * dW) / (R * 0.9));
      } else {
        // Wound tighter within than without, no two turns alike, the last one sprung.
        float winds = 11.0 + 7.0 * fract(seed * 5.3), run = pow((rr - hole) / (1.0 - hole), 0.8 + 0.5 * fract(seed * 11.0));
        float turn = run * winds + fract(a) + 0.35 * sin(run * 9.0 + seed * 30.0) + 0.16 * sin(a * 18.85 + run * 6.0), each = floor(turn);
        turn = fract(turn);
        float thin = 0.1 + 0.16 * fract(sin(each * 12.99 + seed * 78.2) * 43758.5);
        float gap = smoothstep(0.0, thin, turn) * smoothstep(1.0, 1.0 - thin * 0.6, turn), blur = clamp(far * winds * 0.0019 / (R * (1.0 - hole)) - 0.35, 0.0, 1.0);
        tone *= mix(mix(0.42 + 0.3 * fract(sin(each * 4.1 + seed) * 971.3), 1.04, gap), 0.84, blur) * (0.74 + 0.26 * smoothstep(hole, hole + 0.25, rr)) * (0.94 + 0.12 * fract(sin(each * 7.7 + seed * 9.0) * 317.7));
        float sprung = smoothstep(0.88, 0.9, rr) * smoothstep(0.93, 0.91, rr) * smoothstep(0.34, 0.0, fract(a));
        tone *= 1.0 - 0.75 * sprung;
        vec2 outward = normalize(pe);
        rollN = normalize((dW > 0.0 ? -W : W) + (X * outward.x + Y * outward.y) * (turn - 0.5) * 0.3 * (1.0 - blur));
      }
      tone *= 0.62 + 0.38 * smoothstep(0.98, 0.35, pe.y / R);
    } else {
      if (q <= 0.0) discard;
      float ts = (-qb - sqrt(q)) / qa, h = oW + ts * dW;
      if (h < 0.0 || h > L) discard;
      vec2 p = normalize(op + ts * dp);
      float a = fract(atan(p.x, p.y) / 6.28318 + seed + 0.006 * sin(h * 21.0 + seed * 9.0)), off = min(h, L - h);
      rollN = normalize(X * p.x + Y * p.y * flatter);
      tone = textureLod(map, vec2((vRollC.x + 0.04 + 0.92 * a) / 8.0, h / max(L, 0.3)), max(0.0, log2(far * 1.3))).rgb;
      tone *= mix(0.4, 1.0, smoothstep(0.0, 0.004, a * 6.28318 * R)) * (0.93 + 0.12 * smoothstep(0.05, 0.0, 1.0 - a));    // the outer sheet's edge
      tone *= 0.74 + 0.26 * smoothstep(0.0, 0.012, off);
      tone *= 0.5 + 0.5 * smoothstep(0.95, 0.1, p.y);                                                                    // dark where it lies on the shelf
      if (vRollC.y >= 0.0) {
        // Its ribbon, and tied on top of it a bow: two loops, a knot, two tails.
        vec3 silk = vRollC.y < 0.5 ? RIB0 : vRollC.y < 1.5 ? RIB1 : vRollC.y < 2.5 ? RIB2 : vRollC.y < 3.5 ? RIB3 : vRollC.y < 4.5 ? RIB4 : RIB5;
        float v = h - (L > 0.4 ? 0.5 : 0.3) * L, u = atan(p.x, -p.y) * R, band = v / 0.0062, on = 1.0 - smoothstep(0.9, 1.05, abs(band)), lit = 0.75 + 0.35 * (1.0 - band * band);
        float under = 1.0 - smoothstep(1.0, 2.4, abs(band));
        if (vRollC.w > 0.5) {
          vec2 w = vec2(abs(u), v);
          vec2 e = mat2(0.94, 0.34, -0.34, 0.94) * (w - vec2(0.0175, -0.003)) / vec2(0.0165, 0.0088);
          float loop = length(e), tail = length(w - vec2(0.85, 1.0) * clamp(dot(w, vec2(0.85, 1.0)) / 1.7225, 0.0, 0.027)) - 0.0034, knot = length(w / vec2(0.0058, 0.0062));
          under = max(under, max(1.0 - smoothstep(1.0, 1.5, loop), 1.0 - smoothstep(0.0, 0.004, tail)));
          if (tail < 0.0) { on = 1.0; lit = 0.72 + 0.3 * sin(v * 300.0); }
          if (loop < 1.0) { on = 1.0; lit = loop < 0.42 ? 0.3 : 0.62 + 0.75 * smoothstep(1.0, 0.7, loop) * smoothstep(0.42, 0.62, loop); rollN = normalize(rollN + (X * sign(p.x) * e.x + W * e.y) * 0.45); }
          if (knot < 1.0) { on = 1.0; lit = 1.15 - 0.5 * knot * knot; }
        }
        tone = mix(tone * (1.0 - 0.5 * under), silk * lit, on);
      }
    }
    diffuseColor.rgb *= tone;
  }`.replace(/RIB(\d)/g, (_, k) => { const c = new THREE.Color(RIBBON[k]); return `vec3(${g3(c.r)}, ${g3(c.g)}, ${g3(c.b)})`; }))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mat3(viewMatrix) * (transpose(mat3(toRoom)) * rollN));');
  };
  m.customProgramCacheKey = () => 'starcharts-roll';
  return m;
}
// The joined boxes read back: for each its near end's middle, its girth, which way it lies and how far.
function wound(mesh) {
  const p = mesh.geometry.attributes.position.array, uv = mesh.geometry.attributes.uv.array, count = p.length / 3;
  const A = new Float32Array(count * 4), Bs = new Float32Array(count * 4), Cs = new Float32Array(count * 4);
  for (let i = 0; i < count;) {
    const both = uv[i * 2 + 1] >= 1, n = both ? 36 : 30, v = (k) => [0, 1, 2].map((j) => p[(i + k) * 3 + j]);
    const a = v(0), b = v(1), c = v(2), away = v(7).map((q, j) => q - b[j]), long = Math.hypot(...away);
    const code = uv[i * 2], paper = Math.floor(code), part = (code - paper) * 10, hue = Math.floor(part + 0.2) - 1, bow = part - Math.floor(part + 0.2) > 0.25 ? 1 : 0;
    for (let k = i; k < i + n; k += 1) {
      A.set([(a[0] + c[0]) / 2, (a[1] + c[1]) / 2, (a[2] + c[2]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2], k * 4);
      Bs.set([away[0] / long, away[1] / long, away[2] / long, long], k * 4);
      Cs.set([paper, hue, uv[i * 2 + 1] % 1, bow], k * 4);
    }
    i += n;
  }
  for (const [name, array] of [['rollA', A], ['rollB', Bs], ['rollC', Cs]]) mesh.geometry.setAttribute(name, new THREE.BufferAttribute(array, 4));
}
// One chart rolled up, lying along z with its end at the place's own z = 0, facing +z.
function chart(place, own, r, long, k, at, turn, { near = false, ribbon = false, both = false, tint = null } = {}) {
  const a = [-r, -r, 0], b = [r, -r, 0], c = [r, r, 0], d = [-r, r, 0], [e, f, g, h] = [a, b, c, d].map(([x, y]) => [x, y, -long]);
  const faces = [[a, b, c, d], [b, f, g, c], [e, a, d, h], [d, c, g, h], [e, f, b, a], ...(both ? [[f, e, h, g]] : [])];
  const made = new THREE.BufferGeometry(), hue = Math.floor(hash(k * 9.7) * 6);
  made.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap((q) => [0, 1, 2, 0, 2, 3].flatMap((j) => q[j])), 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(faces.length * 18).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(faces.length * 12).map((_, i) => (i % 2 ? hash(k * 4.3) * 0.98 + (both ? 1 : 0) : Math.floor(hash(k * 3.7) * 8) + (ribbon ? (hue + 1) / 10 + (near ? 0.05 : 0) : 0) + 0.001)), 2));
  const spot = place.on(at, turn);
  spot.put(own.rolls, made, [0, 0, 0], [0, 0, 0], 1, tint ?? new THREE.Color().setScalar(0.72 + hash(k * 5.3) * 0.34));
}

// The left wall: rolled charts in their pigeonholes right up to the frieze, over plan chests, with
// a long ladder on a brass rail and two lamps on brackets.
function chartWall(at) {
  const { pile, f, own, soft } = at;
  const wall = left(pile), from = 2.46, W = 1.87, D = 0.4, long = 4 * W;
  wall.put(f.dark, flat(long, 4.1), [from + long / 2, 2.98, 0.004], [0, 0, 0], 1, '#B8A294');
  const drawn = [[[4, 0.2]], [[2, 0.1]], [[3, 0.26]], [[5, 0.1]]];
  for (let b = 0; b < 4; b += 1) {
    const bay = wall.on([from + (b + 0.5) * W, 0, 0]);
    chest(bay, at, W - 0.02, 0.86, 0.56, 6, b + 1, { open: drawn[b] });
    soft.put(X0 + 0.42, -(from + (b + 0.5) * W), 1.15, W + 0.4);
    for (const [cols, rows, low, high, far] of [[4, 5, 0.94, 2.82, false], [3, 4, 2.96, 4.95, true]]) {
      const cw = (W - 0.1) / cols, ch = (high - low) / rows;
      for (let i = 1; i < cols; i += 1) bay.put(f.walnut, rim(0.022, high - low, D), [(-cols / 2 + i) * cw, (low + high) / 2, 0], [0, 0, 0], 1, PALE[(i + b) % 4]);
      for (let j = 0; j <= rows; j += 1) bay.put(f.walnut, rim(W - 0.1, 0.022, D - 0.004, true), [0, low + j * ch, 0], [0, 0, 0], 1, PALE[(j + b) % 4]);
      for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) holed(bay, at, (-cols / 2 + i + 0.5) * cw, low + j * ch + 0.012, cw - 0.03, ch - 0.03, D, b * 97 + i * 13 + j * 31 + (far ? 500 : 0), far);
    }
    // A little card in brass under some of them.
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 5; j += 1) if (hash(b * 7 + i * 3 + j * 11) > 0.45) bay.put(own.card, carded(0.074, 0.02, i + j * 3 + b), [(-2 + i + 0.5) * 0.4425, 0.94 + j * 0.376, D - 0.0025], [0, 0, 0], 1, '#E8D8B0');
  }
  for (let b = 0; b <= 4; b += 1) {
    const x = from + b * W + (b ? (b === 4 ? -0.03 : 0) : 0.03);
    wall.put(f.walnut, slab(0.1, 4.1, 0.47, 0.012), [x, 2.95, 0], [0, 0, 0], 1, '#EEDCCC');
    wall.put(own.gilt, slab(0.016, 3.6, 0.478, 0.006), [x, 2.95, 0]);
    for (const y of [1.04, 4.86]) wall.put(own.gilt, turned([[0.034, 0], [0.026, 0.014], [0.012, 0.014], [0, 0.026]], 10), [x, y, 0.47], [Math.PI / 2, 0, 0]);
  }
  wall.put(f.walnut, slab(long, 0.07, 0.52, 0.02, 1, true), [from + long / 2, 2.89, 0], [0, 0, 0], 1, '#F0DCCB');
  wall.put(own.gilt, slab(long, 0.014, 0.528, 0.005, 1, true), [from + long / 2, 2.885, 0]);
  wall.put(f.walnut, slab(long, 0.09, 0.53, 0.03, 1, true), [from + long / 2, 4.99, 0], [0, 0, 0], 1, '#F0DCCB');
  // What has been left on the ledge.
  chart(wall, own, 0.042, 0.8, 11, [3.0, 0.944, 0.5], [0, -Math.PI / 2 + 0.05, 0], { near: true, ribbon: true, both: true });
  chart(wall, own, 0.034, 0.62, 23, [5.3, 0.936, 0.5], [0, -Math.PI / 2 - 0.06, 0], { near: true, ribbon: true, both: true });
  chart(wall, own, 0.038, 0.7, 31, [6.9, 0.94, 0.49], [0, -Math.PI / 2 + 0.03, 0], { near: true, both: true });
  // The lamps on the pilasters.
  for (const x of [from + W, from + 3 * W]) bracket(wall.on([x, 3.1, 0.47]), at, 0.25, [X0 + 0.72, 3.1, -x]);
  // The rail and the ladder.
  const RAIL = 4.66, Z = 0.62;
  wall.put(f.brass, bar([from + 0.05, RAIL, Z], [from + long - 0.05, RAIL, Z], 0.016, 8));
  for (let b = 0; b <= 4; b += 1) wall.put(f.brass, bar([from + 0.05 + b * (W - 0.025), RAIL, 0.46], [from + 0.05 + b * (W - 0.025), RAIL, Z], 0.011, 6));
  ladder(wall.on([5.02, 0, 0]), at, [0.05, 1.24], [RAIL, Z + 0.03], 15);
  soft.put(X0 + 1.2, -5.02, 0.5, 0.75);
}
// What lies in one pigeonhole: mostly charts as they were thrown in, here a few books, there a brass case.
function holed(bay, { f, own }, cx, cy, cw, ch, D, k, far) {
  const kind = hash(k * 1.3);
  if (kind < 0.04) return;
  if (!far && kind < 0.12) { for (let q = 0; q < 3; q += 1) bay.put(own.spines, book(0.052, cw * (0.7 - q * 0.08), 0.26, Math.floor(hash(k + q * 3) * 16)), [cx + cw * (0.35 - q * 0.04), cy + 0.027 + q * 0.055, D - 0.03 - hash(k * 3 + q) * 0.04], [0, 0, Math.PI / 2]); return; }
  if (kind < 0.18) { for (const s of far ? [0] : [-1, 1]) bay.put(f.brass, turned([[0.054, -0.16], [0.054, 0], [0.062, 0.004], [0.061, 0.02], [0.046, 0.034], [0.022, 0.042], [0, 0.044]], far ? 7 : 18), [cx + s * 0.075, cy + 0.062, D - 0.03 + s * 0.02], [Math.PI / 2, 0, 0]); return; }
  const big = (far ? 0.056 : 0.043) + hash(k * 2.7) * 0.02, across = Math.max(2, Math.floor(cw / (big * 2.06))), most = far ? 5 : 5.8;
  const count = Math.min(across + Math.max(1, across - 1), 1 + Math.floor(hash(k * 5.1) * most));
  const slide = (hash(k * 8.1) - 0.5) * Math.max(0, cw - Math.min(count, across) * big * 2.06) * 0.8;
  for (let q = 0; q < count; q += 1) {
    const up = q >= across ? 1 : 0, r = big * (0.8 + hash(k + q * 7) * 0.2), nth = up ? q - across + 0.5 : q;
    const x = cx + slide + (nth - (Math.min(count, across) - 1) / 2) * big * 2.06;
    if (Math.abs(x - cx) > cw / 2 - r * 0.9) continue;
    const z = D - 0.05 + (hash(k * 9 + q * 5) - 0.3) * (far ? 0.12 : 0.15);
    chart(bay, own, r, 0.26, k * 3 + q * 11, [x, cy + r + up * big * 1.7, z], [(hash(k + q) - 0.5) * 0.07, (hash(k * 2 + q) - 0.5) * 0.16, 0], { near: !far && cy < 2.2, ribbon: hash(k * 6 + q * 5) > 0.75 });
  }
}
// A brass arm out from the wall with a globe of glass lit on it.
function bracket(place, { f, globes }, reach, spot, r = 0.075) {
  place.put(f.brass, turned([[0.055, 0], [0.045, 0.014], [0, 0.03]], 10), [0, -0.12, 0], [Math.PI / 2, 0, 0]);
  place.put(f.brass, bent([[0, -0.12, 0.02], [0, -0.17, reach * 0.4], [0, -0.16, reach * 0.8], [0, -0.09, reach]], 0.009, 6, 5));
  place.put(f.brass, turned([[0.012, -0.1], [0.052, -0.07], [0.04, -0.05]], 10), [0, 0, reach]);
  globes.push([...spot, r]);
  place.put(f.brass, turned([[0.03, r * 0.9], [0, r + 0.03]], 8), [0, 0, reach]);
}
// A ladder from its foot [y, z] to its head [y, z], brass at its ends.
function ladder(place, { f }, foot, top, rungs) {
  const long = Math.hypot(top[0] - foot[0], top[1] - foot[1]), lean = Math.atan2(top[1] - foot[1], top[0] - foot[0]);
  const lie = (y) => foot[1] + ((y - foot[0]) / (top[0] - foot[0])) * (top[1] - foot[1]);
  const mid = [0, (foot[0] + top[0]) / 2, (foot[1] + top[1]) / 2];
  for (const s of [-1, 1]) {
    const stile = place.on([s * 0.23, mid[1], mid[2]], [lean, 0, 0]);
    for (const e of [0, 1]) stile.put(f.walnut, slab(0.034, long, 0.037, 0.009), [0, 0, 0], [0, e * Math.PI, 0], 1, '#FFE4CC');
    place.put(f.brass, new THREE.CylinderGeometry(0.036, 0.036, 0.024, 10), [s * 0.23, 0.036, foot[1]], [0, 0, Math.PI / 2]);
    place.put(f.brass, slab(0.042, 0.12, 0.044, 0.004), [s * 0.23, foot[0] + 0.09, lie(foot[0] + 0.09)], [lean, 0, 0]);
    place.put(f.brass, bent([[s * 0.23, top[0] - 0.05, top[1]], [s * 0.23, top[0] + 0.03, top[1] - 0.005], [s * 0.23, top[0] + 0.03, top[1] - 0.05], [s * 0.23, top[0] - 0.02, top[1] - 0.06]], 0.008, 4, 4));
  }
  for (let k = 0; k < rungs; k += 1) { const y = foot[0] + 0.24 + (k * (top[0] - foot[0] - 0.4)) / (rungs - 1); place.put(f.walnut, bar([-0.23, y, lie(y)], [0.23, y, lie(y)], 0.0165, 5), [0, 0, 0], [0, 0, 0], 1, k % 3 ? '#FFDCC0' : '#D8B49A'); }
}

// Panelling along a wall's foot, w wide, its rail at `high`.
function panelled(place, f, w, n, high = 0.95) {
  place.put(f.dark, slab(w, high, 0.02, 0.002), [0, high / 2, 0], [0, 0, 0], 1, '#C8B4A8');
  place.put(f.walnut, slab(w, 0.06, 0.055, 0.02, 1, true), [0, high, 0], [0, 0, 0], 1, '#F0DCCB');
  for (let k = 0; k < n; k += 1) place.put(f.walnut, slab(w / n - 0.13, high - 0.34, 0.03, 0.03), [-w / 2 + ((k + 0.5) * w) / n, high / 2 + 0.05, 0.01], [0, 0, 0], 1, PALE[k % 4]);
}
// A bevelled frame round an opening w by h: `section` [[out, proud], ...] from its inner edge.
function moulded(w, h, section) {
  const position = [], normal = [], uv = [], index = [];
  for (const [nx, ny, high, wide] of [[0, 1, h / 2, w / 2], [0, -1, h / 2, w / 2], [1, 0, w / 2, h / 2], [-1, 0, w / 2, h / 2]]) for (let j = 0; j + 1 < section.length; j += 1) {
    const [s0, n0] = section[j], [s1, n1] = section[j + 1], long = Math.hypot(s1 - s0, n1 - n0), lean = -(n1 - n0) / long, up = (s1 - s0) / long;
    const at = position.length / 3;
    for (const [e, s, z] of [[-1, s0, n0], [1, s0, n0], [1, s1, n1], [-1, s1, n1]]) {
      const along = e * (wide + s);
      position.push(nx * (high + s) - ny * along, ny * (high + s) + nx * along, z);
      normal.push(nx * lean, ny * lean, up); uv.push(s, along);
    }
    // Wound so that its front looks out.
    index.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}
const FRAME = [[0, 0.02], [0.012, 0.032], [0.024, 0.026], [0.04, 0.05], [0.058, 0.056], [0.07, 0.044], [0.075, 0]];
function framed(place, own, picture, w, h, tint = '#FFFFFF') {
  if (picture) place.put(picture, new THREE.PlaneGeometry(w, h), [0, 0, 0.018]);
  place.put(own.gilt, moulded(w, h, FRAME), [0, 0, 0], [0, 0, 0], 1, tint);
}
// A brass picture lamp over a frame, its middle at the place's own.
function overLamp(place, { f, own }, wide, out = 0.24) {
  for (const s of wide > 0.6 ? [-1, 1] : [0]) place.put(f.brass, bent([[s * wide * 0.3, 0, 0.01], [s * wide * 0.3, 0.1, out * 0.4], [s * wide * 0.3, 0.07, out]], 0.007, 7, 5));
  place.put(f.brass, turned([[0, -wide / 2], [0.03, -wide / 2 + 0.006], [0.03, wide / 2 - 0.006], [0, wide / 2]], 14, -0.7, 4.1), [0, 0.06, out], [0, 0, Math.PI / 2]);
  place.put(own.bulb, bar([-wide / 2 + 0.02, 0.05, out], [wide / 2 - 0.02, 0.05, out], 0.011, 6));
}
// Six single sheets on one picture, each hung or pinned by its number.
const SHEETS = new WeakMap();
function folio(at, k, w, h) {
  if (!SHEETS.has(at.room)) { const m = std('#FFFFFF', { rough: 0.55, flat: false, emissive: '#0C0805' }); m.map = canvasTex(960, 840, (pen, W, H) => folios(pen, W, H)); SHEETS.set(at.room, at.light(m)); }
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, ((k % 3) + uv.getX(i)) / 3, ((k < 3 ? 1 : 0) + uv.getY(i)) / 2);
  return [SHEETS.get(at.room), g];
}

// Inside the door on the left, under the gallery: two hemispheres in a gilt frame, a brass bin of charts.
function underLeft(at) {
  const { pile, f, own, light, soft } = at;
  const wall = left(pile);
  panelled(wall.on([1.45, 0, 0]), f, 1.9, 2);
  const two = std('#FFFFFF', { rough: 0.5, flat: false, emissive: '#0C0805' });
  two.map = canvasTex(640, 512, (pen, w, h) => hemispheres(pen, w, h));
  light(two);
  framed(wall.on([1.45, 1.66, 0]), own, two, 1.24, 0.99);
  framed(right(pile).on([-5.24, 4.05, 0]), own, two, 1.24, 0.99);
  overLamp(right(pile).on([-5.24, 4.68, 0]), at, 0.6, 0.55);
  bin(at, -1.66, 2.02, 7);
  // The same panelling either side of the map's chests on the far wall.
  panelled(back(pile).on([-0.9, 0, 0]), f, 1.1, 1);
  panelled(back(pile).on([3.92, 0, 0]), f, 1.12, 1);
}
// A bin of beaten brass with long charts standing in it.
function bin({ pile, f, own, soft }, x, d, many) {
  const c = pile.on([x, 0, -d]);
  c.put(f.brass, turned([[0.14, 0], [0.15, 0.04], [0.165, 0.3], [0.185, 0.5], [0.2, 0.545], [0.19, 0.56], [0.172, 0.4]], 18));
  for (const y of [0.12, 0.44]) c.put(own.gilt, turned([[0.15 + y * 0.07, y - 0.012], [0.166 + y * 0.07, y], [0.15 + y * 0.07, y + 0.012]], 20));
  for (let k = 0; k < many; k += 1) {
    const a = k * 2.4, r = k ? 0.1 : 0;
    chart(c, own, 0.034 + hash(k * 3 + x) * 0.016, 1, k * 7 + Math.round(d * 10), [Math.sin(a) * r * 1.7, 0.98 - hash(k * 5) * 0.22, Math.cos(a) * r * 1.7], [-Math.PI / 2 + Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0], { near: true, ribbon: k % 2 === 0 });
  }
  soft.put(x, -d, 0.62, 0.62);
}

///////////////
// The great map
///////////////

// The engraver's figures as outlines: what he draws is taken down rather than inked.
const TRACED = new Map();
function traced(name) {
  if (TRACED.has(name)) return TRACED.get(name);
  const paths = [];
  let path = [], line = null, last = null;
  const pen = {
    save() {}, restore() {}, clip() {},
    beginPath() { path = []; },
    moveTo(x, y) { path.push(line = [[x, y]]); last = [x, y]; },
    lineTo(x, y) { if (!path.length) path.push(line = []); line.push([x, y]); last = [x, y]; },
    bezierCurveTo(a, b, c, d, x, y) { const [p, q] = last; line.push([(p + 3 * a + 3 * c + x) / 8, (q + 3 * b + 3 * d + y) / 8], [x, y]); last = [x, y]; },
    closePath() {},
    stroke() { if (paths.at(-1) !== path) paths.push(path); },
    fill() { if (paths.at(-1) !== path) paths.push(path); },
  };
  engrave(pen, name, 0, 0, 1, { hatch: 0 });
  const [body, lines, ...stars] = paths;
  const found = { body, lines, stars: stars.map(([p]) => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]) };
  TRACED.set(name, found);
  return found;
}
// One figure in relief, s from its middle to its edge and h proud: rounded over at its outline as if
// beaten up from behind, its inner lines cut dark, its stars set in it.
function relief(place, { own }, name, s, h, { tint = '#FFFFFF', gem = '#FFF4D8' } = {}) {
  const { body, lines, stars } = traced(name);
  for (const outline of body) {
    let ring = outline.map(([x, y]) => new THREE.Vector2(x * s, -y * s));
    ring = ring.filter((p, i) => p.distanceTo(ring[(i + 1) % ring.length]) > s * 0.004);
    ring = ring.filter((p, i) => { if (i % 2 === 0) return true; const a = ring[i - 1], b = ring[(i + 1) % ring.length]; return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / (b.distanceTo(a) || 1) > s * (s < 0.18 ? 0.034 : 0.026); });   // no more points than its bends need
    if (THREE.ShapeUtils.area(ring) < 0) ring.reverse();
    const n = ring.length, position = [], normal = [], uv = [], index = [];
    const out = ring.map((p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n], d = new THREE.Vector2(b.y - a.y, a.x - b.x); return d.normalize(); });
    ring.forEach((p, i) => { position.push(p.x - out[i].x * h * 0.45, p.y - out[i].y * h * 0.45, h); normal.push(out[i].x * 0.36, out[i].y * 0.36, 0.93); uv.push(p.x, p.y); });
    ring.forEach((p, i) => { position.push(p.x, p.y, 0); normal.push(out[i].x * 0.95, out[i].y * 0.95, 0.3); uv.push(p.x, p.y + h); });
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(ring, [])) { const [p, q, r] = [ring[a], ring[b], ring[c]]; if ((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0) index.push(a, b, c); else index.push(a, c, b); }
    for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; index.push(n + i, n + j, j, n + i, j, i); }
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    made.setIndex(index);
    place.put(own.gilt, made, [0, 0, 0], [0, 0, 0], 1, tint);
  }
  const cut = [], up = h + 0.0012, wide = Math.max(0.0016, s * 0.009);
  for (const line of lines) for (let i = 2; i < line.length; i += 2) {
    const [a, b] = [line[i - 2], line[i]], dx = b[0] - a[0], dy = b[1] - a[1], q = (wide / (Math.hypot(dx, dy) || 1)) * 0.5;
    const [ox, oy] = [dy * q, dx * q];
    const p = [[a[0] * s - ox, -a[1] * s - oy], [b[0] * s - ox, -b[1] * s - oy], [b[0] * s + ox, -b[1] * s + oy], [a[0] * s + ox, -a[1] * s + oy]];
    for (const j of [0, 1, 2, 0, 2, 3]) cut.push(p[j][0], p[j][1], up);
  }
  if (cut.length) {
    const made = new THREE.BufferGeometry();
    made.setAttribute('position', new THREE.Float32BufferAttribute(cut, 3));
    made.setAttribute('normal', new THREE.Float32BufferAttribute(cut.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
    made.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((cut.length / 3) * 2), 2));
    place.put(own.plain, made, [0, 0, 0], [0, 0, 0], 1, '#5E3410');
  }
  stars.forEach(([x, y], i) => place.put(own.plain, starry(i % 3 ? 2 : 4, s * (i % 3 ? 0.075 : 0.11), s * 0.035, s * 0.07), [x * s, -y * s, h], [0, 0, i], 1, gem));
}
// A star of n points in relief, its middle raised to h.
function starry(n, R, r, h, turn = 0) {
  const position = [], normal = [], uv = [];
  const spot = (k) => { const a = turn + (k / (n * 2)) * TAU, q = k % 2 ? r : R; return [Math.sin(a) * q, Math.cos(a) * q, 0]; };
  for (let k = 0; k < n * 2; k += 1) {
    const a = spot(k + 1), b = spot(k), m = new THREE.Vector3(...a).cross(new THREE.Vector3(...b)).normalize();
    const side = new THREE.Vector3(b[0] - 0, b[1] - 0, -h).cross(new THREE.Vector3(a[0], a[1], -h)).multiplyScalar(-1).normalize();
    if (side.z < 0) side.multiplyScalar(-1);
    position.push(0, 0, h, ...a, ...b);
    for (let j = 0; j < 3; j += 1) { normal.push(side.x, side.y, side.z); uv.push(position[position.length - 9 + j * 3], position[position.length - 8 + j * 3]); }
  }
  // Wound to face out along +z.
  for (let i = 0; i < position.length; i += 9) {
    const [ax, ay, , bx, by, , cx, cy] = position.slice(i, i + 9);
    if ((bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0) for (let j = 0; j < 3; j += 1) { [position[i + 3 + j], position[i + 6 + j]] = [position[i + 6 + j], position[i + 3 + j]]; }
  }
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return made;
}
// A ring lying on the wall, r0 to r1, its section [[out, proud], ...] turned.
const ringed = (section, segs = 64) => turned(section, segs).rotateX(Math.PI / 2);

// The great map across the far wall: the heavens as one wheel of blue enamel on old vellum, its figures,
// rings and stars all in gilt relief, a hand that goes round it, and plan chests under it.
function greatMap(at) {
  const { pile, f, own, light, soft, room, idles, plain } = at;
  const wall = back(pile), c = wall.on([MAP.x, MAP.y, 0]);
  const sheet = std('#FFFFFF', { rough: 0.5, flat: false, emissive: '#0A0705' });
  sheet.map = canvasTex(1216, 1106, vellum);
  sheet.bumpMap = sheet.map; sheet.bumpScale = 0.5;
  c.put(light(sheet), new THREE.PlaneGeometry(MAP.w, MAP.h), [0, 0, 0.03]);
  c.put(f.walnut, moulded(MAP.w, MAP.h, [[0, 0.03], [0.02, 0.05], [0.03, 0.09], [0.1, 0.11], [0.16, 0.09], [0.17, 0]]), [0, 0, 0], [0, 0, 0], 1, '#E6D0C0');
  c.put(own.gilt, moulded(MAP.w, MAP.h, [[-0.012, 0.03], [0.002, 0.052], [0.022, 0.056], [0.03, 0.09]]));
  c.put(own.gilt, moulded(MAP.w + 0.16, MAP.h + 0.16, [[0, 0.105], [0.014, 0.122], [0.03, 0.12], [0.044, 0.1]]));
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) c.put(own.gilt, starry(8, 0.12, 0.05, 0.05), [sx * (MAP.w / 2 + 0.09), sy * (MAP.h / 2 + 0.09), 0.105]);
  // The wheel's rings.
  const wheel = c.on([0, 0, 0.032]), R = MAP.r;
  wheel.put(own.gilt, ringed([[R + 0.16, 0], [R + 0.145, 0.04], [R + 0.115, 0.034]]));
  wheel.put(own.gilt, ringed([[R + 0.03, 0.034], [R + 0.012, 0.046], [R - 0.016, 0]]));
  const band = std('#FFFFFF', { rough: 0.32, metal: 0.55, flat: false, emissive: '#1A1006' });
  band.map = canvasTex(2048, 48, lettered);
  wheel.put(light(band), dial(R + 0.03, R + 0.117, 64), [0, 0, 0.034]);
  for (const r of [1.27, 0.82, 0.4]) wheel.put(own.gilt, ringed([[r + 0.014, 0], [r, 0.02], [r - 0.014, 0]], 44));
  wheel.put(own.gilt, ringed([[0.96, 0], [0.948, 0.016], [0.936, 0]], 48), [0.15, 0.1, 0], [0, 0, 0], 1, '#FFB890');          // the ecliptic, in redder gold
  for (let k = 0; k < 48; k += 1) { const a = (k / 48) * TAU; wheel.put(own.gilt, starry(k % 4 ? 2 : 4, k % 4 ? 0.024 : 0.045, k % 4 ? 0.008 : 0.016, 0.014), [Math.sin(a) * (R - 0.11), Math.cos(a) * (R - 0.11), 0], [0, 0, -a]); }
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU; wheel.put(own.gilt, slab(0.012, 0.41, 0.012, 0.005), [Math.sin(a) * 1.045, Math.cos(a) * 1.045, 0], [0, 0, -a]); }
  ['lion', 'bull', 'scorpion', 'fish', 'crab', 'eagle', 'whale', 'ship', 'swan', 'serpent', 'hare', 'bear'].forEach((name, k) => { const a = (k / 12) * TAU; relief(wheel.on([Math.sin(a) * 1.045, Math.cos(a) * 1.045, 0], [0, 0, (hash(k * 3) - 0.5) * 0.3]), at, name, 0.2, 0.017, { tint: ['#FFFFFF', '#FFE2C0', '#FFF2DC'][k % 3] }); });
  ['lyre', 'crown', 'goblet', 'eagle', 'hare', 'fish'].forEach((name, k) => { const a = (k / 6) * TAU + 0.26; relief(wheel.on([Math.sin(a) * 0.61, Math.cos(a) * 0.61, 0], [0, 0, (hash(k * 7) - 0.5) * 0.4]), at, name, 0.15, 0.014, { tint: '#FFE8CC', gem: '#BFE4FF' }); });
  // At the middle of everything, a tall box among the rays.
  wheel.put(own.gilt, starry(24, 0.35, 0.2, 0.035));
  wheel.put(own.gilt, ringed([[0.2, 0], [0.18, 0.045], [0.155, 0.03]], 22));
  wheel.put(own.plain, new THREE.CircleGeometry(0.165, 32), [0, 0, 0.03], [0, 0, 0], 1, '#0A1838');
  { const { body } = traced('box'); const ring = body[0].map(([x, y]) => new THREE.Vector2(x * 0.13, -y * 0.13)); wheel.put(own.plain, new THREE.ExtrudeGeometry(new THREE.Shape(ring), { depth: 0.014, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1 }), [0, 0, 0.03], [0, 0, 0], 1, '#2E62C8'); for (const [x, y] of [[-0.024, 0.04], [0.024, 0.04]]) wheel.put(own.glow, new THREE.PlaneGeometry(0.026, 0.024), [x, y, 0.0495]); }
  // The four corners: a sun, a moon, a comet and a wind star, each in its ring.
  const corner = (sx, sy) => { const q = c.on([sx * 1.74, sy * 1.54, 0.032]); q.put(own.gilt, ringed([[0.285, 0], [0.265, 0.026], [0.24, 0]], 22)); return q; };
  const sun = corner(-1, 1);
  sun.put(own.gilt, starry(16, 0.22, 0.12, 0.03)); sun.put(own.gilt, ringed([[0.11, 0], [0.09, 0.036], [0, 0.058]], 20));
  const moon = corner(1, 1), limb = [];
  for (let k = 0; k <= 16; k += 1) { const a = -2.3 + (k / 16) * 4.6; limb.push(new THREE.Vector2(-Math.cos(a) * 0.18, Math.sin(a) * 0.18)); }
  for (let k = 0; k <= 12; k += 1) { const a = 1.75 - (k / 12) * 3.5; limb.push(new THREE.Vector2(0.055 - Math.cos(a) * 0.135, Math.sin(a) * 0.135)); }
  moon.put(own.gilt, new THREE.ExtrudeGeometry(new THREE.Shape(limb), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 1 }));
  for (const [x, y, s] of [[0.08, 0.02, 0.05], [0.13, 0.1, 0.03], [0.14, -0.08, 0.034]]) moon.put(own.plain, starry(5, s, s * 0.4, 0.014), [x, y, 0], [0, 0, 0], 1, '#FFF4D8');
  const comet = corner(-1, -1);
  comet.put(own.gilt, starry(8, 0.1, 0.045, 0.035), [0.1, 0.08, 0]);
  for (let k = 0; k < 5; k += 1) comet.put(own.gilt, bent([[0.07, 0.05, 0.008], [-0.02 - k * 0.012, -0.02 + (k - 2) * 0.03, 0.012], [-0.12, -0.08 + (k - 2) * 0.055, 0.004]], 0.007, 4, 4));
  const wind = corner(1, -1);
  wind.put(own.gilt, starry(4, 0.22, 0.05, 0.032)); wind.put(own.gilt, starry(4, 0.15, 0.04, 0.024, Math.PI / 4), [0, 0, 0], [0, 0, 0], 1, '#E8A878');
  // Its hand, and two worlds going round on their rings.
  for (const [r, long, speed, tone, size] of [[1.27, 1.27, 0.03, '#C86A3A', 0.05], [0.82, 0.82, -0.055, '#4E9AC8', 0.04]]) {
    const hand = new THREE.Group();
    hand.position.set(MAP.x, MAP.y, B + 0.082);
    room.add(hand);
    const p = stack(hand);
    p.put(f.brass, new THREE.ExtrudeGeometry(new THREE.Shape([[-0.012, 0.2], [0, 0.165], [0.012, 0.2], [0.02, 0.32], [0.007, 0.36], [0.005, long], [-0.005, long], [-0.007, 0.36], [-0.02, 0.32]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.006, bevelEnabled: false }));
    p.put(own.plain, ringed([[size, 0], [size * 0.72, size * 0.7], [0, size]], 16), [0, r, 0.004], [0, 0, 0], 1, tone);
    p.put(f.brass, ringed([[size * 1.5, 0], [size * 1.12, 0.008]], 18), [0, r, 0.002]);
    p.done();
    idles.push((t) => { hand.rotation.z = -t * speed - r; });
  }
  // Its lamps.
  for (const x of [-1.05, 1.05]) overLamp(c.on([x, MAP.h / 2 + 0.06, 0.1]), at, 1.1, 0.34);
  // Under it, chests with drawers left open, and what is on them.
  chest(wall.on([1.5, 0, 0]), at, 3.7, 0.8, 0.6, 5, 9, { cols: 3, open: [[3, 0.2, 0], [2, 0.1, 1], [4, 0.24, 2]] });
  soft.put(1.5, B + 0.5, 4.3, 1.2);
  const top = wall.on([1.5, 0.845, 0.3]);
  touch(top, own, -0.86, 0, 0.14, 1.3, 0.36); touch(top, own, 0.64, 0, 0.13, 0.52, 0.42); touch(top, own, 1.35, 0, 0.05, 0.3, 0.3);
  chart(top, own, 0.045, 0.95, 5, [-1.35, 0.045, 0.1], [0, -Math.PI / 2 + 0.12, 0], { near: true, ribbon: true, both: true });
  chart(top, own, 0.036, 0.8, 8, [-1.2, 0.036, 0.2], [0, -Math.PI / 2 - 0.08, 0], { near: true, ribbon: true, both: true });
  for (let k = 0; k < 4; k += 1) top.put(own.spines, book(0.05, 0.34 - k * 0.03, 0.25, k * 3 + 1), [0.62 + hash(k) * 0.03, 0.026 + k * 0.052, 0.14 - k * 0.01], [0, 0.1 - hash(k * 5) * 0.3, Math.PI / 2]);
  top.put(f.brass, turned([[0.07, 0], [0.072, 0.012], [0.03, 0.022], [0.014, 0.05], [0.02, 0.07], [0.012, 0.09], [0.012, 0.13]], 12), [1.35, 0, 0.05]);
  for (const turn of [[0, 0, 0], [0, Math.PI / 2, 0], [Math.PI / 2 - 0.4, 0, 0]]) top.put(f.brass, hoop(0.13, 0.006, 16, 3), [1.35, 0.27, 0.05], turn);
  top.put(own.plain, new THREE.SphereGeometry(0.035, 9, 7), [1.35, 0.27, 0.05], [0, 0, 0], 1, '#3E78B8');
}

// Up the wall beside the stair, single sheets climbing with it.
function overStair(at) {
  const wall = back(at.pile);
  [5.55, 6.55, 7.55].forEach((x, k) => { const y = (x - 4.4) * 0.778 + 1.72; const c = wall.on([x, y, 0], [0, 0, (hash(k * 3) - 0.5) * 0.02]); framed(c, at.own, null, 0.62, 0.8, ['#FFFFFF', '#E8C8A8', '#FFF0DC'][k]); c.put(...folio(at, k, 0.62, 0.8), [0, 0, 0.018]); overLamp(wall.on([x, y + 0.5, 0]), at, 0.4, 0.15); });
}

///////////////
// Under the gallery
///////////////

// A run of books, big atlases among them, from x0 to x1 on a shelf at y with their backs at z.
function tomes(place, own, x0, x1, y, z, tall, seed, full = 0.92) {
  const over = (y > 1.5 && y < 2.5) || y > DECK + 1.3;            // nobody sees the tops of the highest
  const high = (k) => tall * (0.62 + hash(k * 2.9) * 0.36);
  let x = x0, k = seed * 31;
  while (x < x0 + (x1 - x0) * full) {
    const w = (0.058 + hash(k * 1.7) ** 2 * 0.088) * (tall > 0.5 ? 1.3 : 1), h = high(k);
    if (x + w > x1) break;
    const last = x + w * 2.2 > x0 + (x1 - x0) * full;
    const made = book(w * 0.96, h, 0.2, Math.floor(hash(k * 6.1) * 16), (x === x0 || high(k - 1) < h - 0.01 || last ? 1 : 0) + (last || high(k + 1) < h - 0.01 ? 2 : 0));
    if (over) made.setIndex([...made.index.array].filter((_, i) => i < 12 || i > 17));
    place.put(own.spines, made, [x + w / 2 + (last ? h * 0.1 : 0), y, z - hash(k * 3.1) * 0.03], [0, 0, last ? 0.17 : 0], 1, new THREE.Color().setScalar(0.72 + hash(k * 5.7) * 0.5));
    x += w + (last ? 0.06 : 0.001);
    k += 1;
  }
}
// A bookcase w wide against a wall, its shelves at the heights given, bays of its own.
function bookcase(place, at, w, bays, foot, shelves, top, seed, { deep = 0.34, cupboard = true } = {}) {
  const { f, own } = at;
  place.put(f.dark, flat(w, top - foot), [0, (top + foot) / 2, 0.004], [0, 0, 0], 1, '#B09A8C');
  const wide = w / bays;
  for (let b = 0; b <= bays; b += 1) {
    const x = -w / 2 + b * wide + (b ? (b === bays ? -0.03 : 0) : 0.03);
    place.put(f.walnut, rim(0.06, top - foot, deep + 0.03), [x, (top + foot) / 2, 0], [0, 0, 0], 1, '#EEDCCC');
    place.put(own.gilt, flat(0.012, (top - foot) * 0.86), [x, (top + foot) / 2, deep + 0.032]);
  }
  place.put(f.walnut, slab(w, 0.08, deep + 0.07, 0.03, 1, true), [0, top, 0], [0, 0, 0], 1, '#F0DCCB');
  if (cupboard) {
    place.put(f.dark, slab(w, 0.09, deep + 0.05, 0.012, 1, true), [0, foot + 0.045, 0]);
    for (let b = 0; b < bays * 2; b += 1) {
      const x = -w / 2 + ((b + 0.5) * wide) / 2, h = shelves[0] - foot - 0.15;
      place.put(f.walnut, slab(wide / 2 - 0.05, h, deep, 0.012), [x, foot + 0.1 + h / 2, 0], [0, 0, 0], 1, PALE[(b + seed) % 4]);
      place.put(f.dark, moulded(wide / 2 - 0.2, h - 0.15, [[0, 0], [0.012, 0.012], [0.03, 0.01], [0.036, 0]]), [x, foot + 0.1 + h / 2, deep], [0, 0, 0], 1, '#FFFFFF');
      place.put(f.brass, turned([[0.006, 0], [0.014, 0.02], [0.012, 0.03], [0, 0.035]], 10), [x + (b % 2 ? -1 : 1) * (wide / 4 - 0.06), foot + 0.16 + h * 0.55, deep], [Math.PI / 2, 0, 0]);
    }
  }
  shelves.forEach((y, j) => {
    place.put(f.walnut, rim(w - 0.05, 0.026, deep, true), [0, y - 0.013, 0], [0, 0, 0], 1, PALE[(j + seed) % 4]);
    const next = shelves[j + 1] ?? top - 0.05;
    for (let b = 0; b < bays; b += 1) {
      const x0 = -w / 2 + b * wide + 0.045, x1 = x0 + wide - 0.09, k = seed * 5 + j * 7 + b * 3, kind = hash(k * 1.9);
      if (kind < 0.12) for (let q = 0; q < Math.floor((x1 - x0) / 0.105) * 1.6; q += 1) { const n = Math.floor((x1 - x0) / 0.105), up = q >= n; chart(place, own, 0.043 + hash(k + q) * 0.007, 0.25, k + q, [x0 + 0.055 + (up ? q - n + 0.5 : q) * 0.105, y + 0.05 + (up ? 0.088 : 0), deep - 0.04 - hash(k * 3 + q) * 0.05], [0, 0, 0], { ribbon: q % 3 === 0 }); }
      else if (kind < 0.3) { const by = hash(k * 4.4) > 0.5 ? 1 : 0; curio(place, at, by ? x1 - 0.18 : x0 + 0.18, y, deep * 0.55, k); tomes(place, own, by ? x0 : x0 + 0.42, by ? x1 - 0.36 : x1, y, deep - 0.05, next - y - 0.04, k, 0.8); }
      else tomes(place, own, x0, x1, y, deep - 0.05, next - y - 0.04, k, 0.72 + hash(k * 2.3) * 0.26);
    }
  });
}
// One of the brass things a shelf may hold: a globe, an arc with its arms, a glass of sand.
function curio(place, { f, own }, x, y, z, k) {
  touch(place, own, x, y, z, 0.3, 0.24);
  const c = place.on([x, y, z], [0, (hash(k) - 0.5) * 0.8, 0]), kind = k % 3;
  if (kind === 0) {
    c.put(f.brass, turned([[0.06, 0], [0.05, 0.016], [0.014, 0.034], [0.012, 0.1]], 10));
    c.put(own.worldly, new THREE.SphereGeometry(0.095, 13, 9), [0, 0.2, 0], [0, k, 0.4], 1, ['#FFD8B0', '#C8E0F4', '#F4F0D0'][Math.floor(hash(k * 3) * 3)]);
    c.put(f.brass, hoop(0.106, 0.005, 14, 3), [0, 0.2, 0]);
  } else if (kind === 1) {
    c.put(f.brass, hoop(0.17, 0.009, 12, 4, Math.PI * 0.6), [0, 0.215, 0], [0, 0, Math.PI + 0.63]);
    for (const a of [-0.66, 0, 0.94]) c.put(f.brass, bar([0, 0.215, 0], [Math.sin(a) * 0.17, 0.215 - Math.cos(a) * 0.17, 0], 0.005, 4));
    c.put(f.brass, bar([-0.07, 0.17, 0.022], [0.05, 0.225, 0.022], 0.015, 9));
    c.put(f.walnut, slab(0.26, 0.02, 0.05, 0.006), [0, 0.01, -0.025]);
  } else {
    for (const q of [0, 0.24]) c.put(f.brass, turned([[0.076, 0], [0.076, 0.02], [0, 0.021]], 12), [0, q, 0]);
    for (let q = 0; q < 3; q += 1) { const a = (q / 3) * TAU; c.put(f.brass, bar([Math.sin(a) * 0.064, 0.02, Math.cos(a) * 0.064], [Math.sin(a) * 0.064, 0.24, Math.cos(a) * 0.064], 0.005, 4)); }
    c.put(own.plain, turned([[0.045, 0.022], [0.05, 0.07], [0.007, 0.13], [0.05, 0.19], [0.045, 0.238]], 10), [0, 0, 0], [0, 0, 0], 1, '#C8D4D0');
  }
}

function underRight(at) {
  const wall = right(at.pile), { soft } = at;
  bookcase(wall.on([-2.36, 0, 0]), at, 2.9, 2, 0, [0.74, 1.2, 1.66, 2.1], 2.59, 3);
  bookcase(wall.on([-7.68, 0, 0]), at, 1.5, 1, 0, [0.74, 1.2, 1.66, 2.1], 2.59, 7);
  soft.put(9.78, -2.36, 0.9, 3.3);
  soft.put(9.78, -7.68, 0.9, 1.9);
}

// The draughtsman's desk between the books: a chart half drawn on its slope, a green lamp, and over it
// sheets pinned up with red thread run between them.
function desk(at) {
  const { pile, f, own, light, soft, room, plain } = at;
  const wall = right(pile).on([-5.4, 0, 0]);
  panelled(wall, f, 3.0, 4, 0.95);
  for (const s of [-1, 1]) chest(wall.on([s * 0.62, 0, 0.06]), at, 0.44, 0.7, 0.64, 4, 40 + s, { cups: 1, open: s > 0 ? [[2, 0.14]] : [] });
  wall.put(f.walnut, board(1.74, 0.78, 0.045, 0.014), [0, 0.785, 0.42], [0, 0, 0], 1, '#F4E0D0');
  wall.put(own.plain, board(1.56, 0.6, 0.004, 0.002), [0, 0.788, 0.42], [0, 0, 0], 1, '#173A3C');
  wall.put(own.gilt, moulded(1.5, 0.54, [[0, 0], [0.004, 0.0015], [0.008, 0]]).rotateX(-Math.PI / 2), [0, 0.7885, 0.42]);
  // The slope and the chart on it.
  const slope = wall.on([-0.12, 0.8, 0.44], [-Math.PI / 2 + 0.26, 0, 0]);
  slope.put(f.walnut, slab(0.98, 0.6, 0.03, 0.008, 1, true), [0, 0.02, 0.05], [0, 0, 0], 1, '#E0CCBC');
  for (const s of [-1, 1]) wall.put(f.walnut, new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8), [-0.12 + s * 0.44, 0.85, 0.22]);
  slope.put(f.walnut, slab(0.98, 0.022, 0.05, 0.006, 1, true), [0, -0.27, 0.05]);
  const draft = std('#FFFFFF', { rough: 0.8, flat: false, emissive: '#0A0805' });
  draft.map = canvasTex(768, 480, drafted);
  slope.put(light(draft), new THREE.PlaneGeometry(0.84, 0.525), [0, 0.02, 0.0815], [0, 0, 0.02]);
  for (const [x, y] of [[-0.4, 0.26], [0.4, 0.27], [-0.4, -0.22]]) slope.put(f.brass, turned([[0.012, 0], [0.01, 0.005], [0, 0.007]], 10), [x, y, 0.082], [Math.PI / 2, 0, 0]);
  slope.put(f.brass, bar([0.1, 0.05, 0.095], [0.3, -0.12, 0.09], 0.0045, 7, 0.001));
  slope.put(f.brass, bar([0.1, 0.05, 0.095], [0.34, -0.04, 0.09], 0.0045, 7, 0.001));
  slope.put(f.brass, turned([[0.01, -0.006], [0.011, 0.004], [0.005, 0.012], [0, 0.014]], 10), [0.1, 0.05, 0.095], [Math.PI / 2, 0, 0]);
  slope.put(f.brass, slab(0.4, 0.034, 0.004, 0.002, 1, true), [-0.14, -0.13, 0.082], [0, 0, 0.12]);
  bankers(wall.on([0.6, 0.79, 0.34], [0, -0.35, 0], 1.18), f.brass, own.glass, own.bulb);
  touch(wall, own, 0.6, 0.789, 0.34, 0.34, 0.34); touch(wall, own, 0.34, 0.789, 0.62, 0.16, 0.16); touch(wall, own, -0.74, 0.786, 0.3, 0.24, 0.36);
  // Ink, pens in a pot, a mug gone cold, a note of hand.
  for (const [x, tone] of [[-0.76, '#101430'], [-0.68, '#4A0E0E']]) { wall.put(own.plain, turned([[0.027, 0], [0.027, 0.03], [0.012, 0.038], [0.013, 0.05]], 10), [x, 0.79, 0.2], [0, 0, 0], 1, tone); wall.put(f.brass, turned([[0.015, 0], [0.013, 0.014], [0, 0.018]], 12), [x, 0.838, 0.2]); }
  wall.put(own.plain, turned([[0.035, 0], [0.04, 0.094], [0.036, 0.09], [0.033, 0.03], [0, 0.03]], 14), [-0.74, 0.79, 0.36], [0, 0, 0], 1, '#D8D0BC');
  for (let k = 0; k < 4; k += 1) wall.put(f.walnut, bar([-0.74 + (hash(k) - 0.5) * 0.02, 0.81, 0.36], [-0.74 + (hash(k * 3) - 0.5) * 0.09, 0.98 + hash(k * 5) * 0.04, 0.36 + (hash(k * 7) - 0.5) * 0.08], 0.0042, 6, 0.002), [0, 0, 0], [0, 0, 0], 1, ['#FFD890', '#C86048', '#6A90C0', '#E8E0D0'][k]);
  wall.put(own.plain, turned([[0.036, 0], [0.042, 0.008], [0.043, 0.092], [0.039, 0.09], [0.038, 0.06], [0, 0.06]], 14), [0.34, 0.79, 0.62], [0, 0, 0], 1, '#23497E');
  wall.put(own.plain, bent([[0.38, 0.865, 0.62], [0.408, 0.86, 0.62], [0.41, 0.825, 0.62], [0.38, 0.81, 0.62]], 0.006, 5, 5), [0, 0, 0], [0, 0, 0], 1, '#23497E');
  chart(wall, own, 0.032, 0.6, 14, [0.12, 0.822, 0.13], [0, -Math.PI / 2, 0], { near: true, ribbon: true, both: true });
  // Pinned over it, and the thread from pin to pin.
  const pins = [];
  [[-1.12, 1.76, 3, 0.44, 0.58], [-0.5, 1.6, 1, 0.42, 0.54], [0.06, 1.88, 4, 0.4, 0.52], [0.62, 1.72, 2, 0.36, 0.46], [1.16, 1.84, 5, 0.42, 0.55]].forEach(([x, y, k, w, h], j) => {
    const turn = (hash(j * 3.7) - 0.5) * 0.16, [material, sheet] = folio(at, k, w, h);
    const q = wall.on([x, y, 0.012], [0, 0, turn]);
    q.put(own.paper, slab(w + 0.012, h + 0.012, 0.004, 0.002), [0, 0, -0.004], [0, 0, 0], 1, '#C8AE7C');
    q.put(material, sheet, [0, 0, 0.001]);
    const pin = [x + Math.sin(-turn) * (h / 2 - 0.03), y + h / 2 - 0.03, 0.02];
    pins.push(pin);
    wall.put(own.plain, new THREE.OctahedronGeometry(0.01, 0), pin, [0, 0, 0], 1, '#B02418');
  });
  // Two more pins, a scrap under each.
  for (const [x, y, k] of [[-0.42, 2.26, 3], [0.98, 1.36, 6]]) { pins.push([x, y, 0.02]); wall.put(own.card, carded(0.15, 0.075, k), [x + 0.01, y - 0.025, 0.012], [0, 0, 0.1 - k * 0.03]); wall.put(own.plain, new THREE.OctahedronGeometry(0.01, 0), [x, y, 0.02], [0, 0, 0], 1, '#B02418'); }
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 2], [5, 4], [1, 6], [3, 6]]) wall.put(own.plain, bar(pins[a], pins[b], 0.0017, 3), [0, 0, 0], [0, 0, 0], 1, '#C8281C');
  soft.put(9.55, -5.4, 1.1, 2.1);
  soft.put(9.5, -5.4, 0.8, 1.6);
  // The stool, pushed back as somebody got up.
  soft.put(8.5, -5.5, 0.72, 0.72);
  const c = pile.on([8.5, 0, -5.5], [0, 0.5, 0]);
  for (let k = 0; k < 4; k += 1) { const a = (k / 4) * TAU + 0.785; c.put(f.walnut, bar([Math.sin(a) * 0.23, 0, Math.cos(a) * 0.23], [Math.sin(a) * 0.13, 0.56, Math.cos(a) * 0.13], 0.017, 8, 0.022), [0, 0, 0], [0, 0, 0], 1, '#FFE4CC'); }
  c.put(f.brass, hoop(0.2, 0.009, 22, 5), [0, 0.2, 0], [Math.PI / 2, 0, 0]);
  c.put(f.walnut, turned([[0.17, 0.55], [0.2, 0.57], [0.2, 0.6], [0.18, 0.605]], 24), [0, 0, 0], [0, 0, 0], 1, '#F0DCCB');
  c.put(own.hide, turned([[0.185, 0.6], [0.2, 0.63], [0.17, 0.66], [0.06, 0.672], [0, 0.668]], 24));
}
// Under the stair's landing, a glazed case of instruments with its own light.
function glazedCase(at) {
  const { pile, f, own, soft, light } = at;
  const c = pile.on([9.06, 0, -8.98]), w = 1.84, deep = 0.46;
  c.put(f.dark, slab(w, 0.62, deep, 0.01), [0, 0.31, 0]);
  for (const s of [-1, 1]) { c.put(f.walnut, slab(w / 2 - 0.08, 0.46, 0.02, 0.016), [s * w * 0.245, 0.34, deep], [0, 0, 0], 1, PALE[s + 1]); c.put(f.brass, turned([[0.006, 0], [0.014, 0.02], [0, 0.03]], 10), [s * 0.06, 0.4, deep + 0.018], [Math.PI / 2, 0, 0]); }
  c.put(f.walnut, board(w + 0.04, deep + 0.06, 0.04, 0.012), [0, 0.66, deep / 2 + 0.01], [0, 0, 0], 1, '#F0DCCB');
  c.put(own.damask, flat(w, 1.96), [0, 1.64, 0.004]);
  for (const s of [-1, 1]) { c.put(f.walnut, slab(0.09, 1.96, deep, 0.012), [s * (w / 2 - 0.045), 1.64, 0], [0, 0, 0], 1, '#EEDCCC'); c.put(f.walnut, flat(deep, 1.96), [s * (w / 2 - 0.09), 1.64, deep / 2], [0, (-s * Math.PI) / 2, 0], 1, '#A08C80'); }
  c.put(f.walnut, slab(0.05, 1.96, 0.03, 0.01), [0, 1.64, deep - 0.03], [0, 0, 0], 1, '#EEDCCC');
  c.put(f.walnut, slab(w, 0.12, deep + 0.03, 0.02, 1, true), [0, 2.58, 0], [0, 0, 0], 1, '#F0DCCB');
  c.put(own.gilt, slab(w, 0.018, deep + 0.04, 0.006, 1, true), [0, 2.535, 0]);
  c.put(own.bulb, bar([-w / 2 + 0.12, 2.49, deep - 0.08], [w / 2 - 0.12, 2.49, deep - 0.08], 0.012, 6));
  c.put(own.sheen, new THREE.PlaneGeometry(w - 0.16, 1.86), [0, 1.62, deep - 0.012]);
  [1.24, 1.84].forEach((y) => { c.put(own.plain, board(w - 0.18, deep - 0.06, 0.012, 0.003), [0, y, deep / 2 - 0.02], [0, 0, 0], 1, '#3E625C'); c.put(own.plain, flat(w - 0.18, deep - 0.06).rotateX(Math.PI / 2), [0, y - 0.012, deep / 2 - 0.02], [0, 0, 0], 1, '#3E625C'); });
  // An astrolabe cut with an old round writing, and what else has been kept.
  const writ = std('#FFFFFF', { rough: 0.3, metal: 0.6, flat: false, emissive: '#1C1206' });
  writ.map = canvasTex(256, 256, (pen, W) => { pen.fillStyle = '#C89A50'; pen.fillRect(0, 0, W, W); gallifreyan(pen, W / 2, W / 2, W * 0.44, '#3A1E08', 5); });
  light(writ);
  for (const [x, y, r] of [[-0.45, 0.88, 0.2], [0.52, 1.99, 0.13]]) {
    c.put(writ, new THREE.CircleGeometry(r * 0.92, 26), [x, y, 0.2], [-0.12, 0, 0]);
    c.put(f.brass, ringed([[r, -0.01], [r * 1.02, 0.008], [r * 0.9, 0.014], [r * 0.88, 0.002]], 26), [x, y, 0.2], [-0.12, 0, 0]);
    c.put(f.brass, bar([x - r * 0.8, y - r * 0.4, 0.222], [x + r * 0.8, y + r * 0.4, 0.222], 0.006, 6));
    c.put(f.walnut, slab(r, 0.02, 0.12, 0.006), [x, y - r - 0.008, 0.12]);
  }
  curio(c, at, 0.42, 0.665, 0.2, 9);
  curio(c, at, -0.6, 1.24, 0.2, 11); curio(c, at, 0.56, 1.24, 0.2, 7);
  curio(c, at, -0.4, 1.84, 0.2, 6);
  c.put(own.crystal, new THREE.OctahedronGeometry(0.09, 0), [0.14, 1.375, 0.2], [0, 0.3, 0], [0.7, 1.2, 0.7], '#5AC8E0');
  c.put(f.brass, turned([[0.05, 0], [0.04, 0.016], [0.012, 0.03], [0.034, 0.05], [0.03, 0.054]], 12), [0.14, 1.24, 0.2]);
  touch(c, own, 0.14, 1.24, 0.2, 0.2, 0.2);
  soft.put(9.06, -8.5, 2.2, 0.7);
}

// A lantern of six panes on a short chain from the gallery's boards.
const LANTERNS = [[0, -1.55], [6.3, -1.62], [8.95, -3.05]];
function lantern(l, { f, own }) {
  l.put(f.brass, bar([0, 2.52, 0], [0, 2.7, 0], 0.006, 5));
  l.put(f.brass, turned([[0.1, 2.44], [0.11, 2.45], [0.06, 2.5], [0, 2.54]], 6));
  l.put(f.brass, turned([[0, 2.17], [0.07, 2.2], [0.075, 2.22]], 6));
  l.put(own.glow, turned([[0.05, 2.22], [0.078, 2.44]], 6));
  for (let k = 0; k < 6; k += 1) { const a = (k / 6) * TAU; l.put(f.brass, bar([Math.sin(a) * 0.07, 2.21, Math.cos(a) * 0.07], [Math.sin(a) * 0.1, 2.45, Math.cos(a) * 0.1], 0.006, 4)); }
}

// Round the door: its case, a lantern hung before it, two long charts let down from brass rollers, and
// beyond the reading nook a wall of atlases.
function doorWall(at) {
  const { ctx, pile, f, own, light, soft } = at;
  const wall = fore(pile);                            // x runs the other way here
  const w = ctx.c.w, t = ctx.c.t;
  // The case is thin where it meets the way through, and stands proud only out past the feet that come round it.
  for (const s of [-1, 1]) {
    wall.put(f.walnut, slab(0.1, t + 0.06, 0.015, 0.006), [s * (w / 2 + 0.05), (t + 0.06) / 2, 0]);
    wall.put(own.gilt, slab(0.014, t, 0.03, 0.005), [s * (w / 2 + 0.103), t / 2, 0]);
    wall.put(f.walnut, slab(0.06, t + 0.06, 0.045, 0.018), [s * (w / 2 + 0.14), (t + 0.06) / 2, 0]);
  }
  wall.put(f.walnut, slab(w + 0.42, 0.16, 0.08, 0.03, 1, true), [0, t + 0.13, 0]);
  wall.put(f.brass, slab(0.46, 0.07, 0.01, 0.004), [0, t + 0.13, 0.078]);
  const strip = std('#FFFFFF', { rough: 0.6, flat: false, emissive: '#070A10', side: THREE.DoubleSide });
  strip.map = canvasTex(640, 640, (pen) => { pen.scale(640 / 768, 640 / 768); scroll(pen, 384, 768, 0); pen.translate(384, 0); scroll(pen, 384, 768, 1); });
  light(strip);
  for (const s of [-1, 1]) {
    const c = wall.on([s * 1.22, -0.28, 0]);
    c.put(f.brass, turned([[0, -0.48], [0.028, -0.48], [0.042, -0.46], [0.042, 0.46], [0.028, 0.48], [0, 0.48]], 16), [0, 2.72, 0.07], [0, 0, Math.PI / 2]);
    const sheet = new THREE.PlaneGeometry(0.86, 1.64, 1, 14), p = sheet.attributes.position, uv = sheet.attributes.uv;
    for (let i = 0; i < p.count; i += 1) { p.setZ(i, 0.01 * Math.sin((p.getY(i) + s) * 3.1) + 0.02 * Math.max(0, -p.getY(i) - 0.55)); uv.setX(i, (uv.getX(i) + (s > 0 ? 1 : 0)) / 2); }
    sheet.computeVertexNormals();
    c.put(strip, sheet, [0, 1.88, 0.06]);
    c.put(f.walnut, turned([[0, -0.47], [0.016, -0.46], [0.02, -0.43], [0.02, 0.43], [0.016, 0.46], [0, 0.47]], 12), [0, 1.055, 0.065], [0, 0, Math.PI / 2]);
    c.put(f.brass, turned([[0, -0.02], [0.014, 0], [0.003, 0.14]], 8), [0, 0.9, 0.07]);
  }
  for (const [x, z] of LANTERNS) lantern(pile.on([x, 0, z]), at);
  // A corridor's wall ends a hand's breadth inside this one at x = 7.77: an upright of each case stands over it.
  bookcase(wall.on([-6.93, 0, 0]), at, 5.0, 3, 0, [0.74, 1.2, 1.66, 2.1], 2.59, 13);
  soft.put(6.93, F - 0.2, 5.4, 0.9);
}

// Beside the door, under the gallery: a leather settle by a tall lamp, and a book left open on its table.
function nook(at) {
  const { pile, f, own, soft } = at;
  panelled(fore(pile).on([-3.1, 0, 0]), f, 2.5, 3);
  framed(fore(pile).on([-2.72, 1.62, 0]), own, null, 0.62, 0.8, '#E8C8A8');
  fore(pile).on([-2.72, 1.62, 0]).put(...folio(at, 5, 0.62, 0.8), [0, 0, 0.018]);
  soft.put(2.62, -1.2, 1.35, 1.35);
  const b = fore(pile).on([-2.5, 0, 0.06]);
  for (const e of [-1, 1]) {
    b.put(f.walnut, slab(0.09, 0.62, 0.62, 0.014), [e * 0.72, 0.31, 0], [0, 0, 0], 1, '#F0DCCB');
    b.put(own.hide, bent([[e * 0.72, 0.66, 0.02], [e * 0.72, 0.67, 0.3], [e * 0.72, 0.64, 0.6], [e * 0.72, 0.52, 0.64]], 0.062, 10, 10));
    b.put(own.hide, pillow(0.66, 0.6, 0.15), [e * 0.335, 0.42, 0.33], [-Math.PI / 2, 0, 0]);
    b.put(own.hide, pillow(0.66, 0.56, 0.14), [e * 0.335, 0.78, 0.06], [-0.12, 0, 0]);
  }
  b.put(f.walnut, slab(1.4, 0.7, 0.05, 0.012, 1, true), [0, 0.7, 0], [0, 0, 0], 1, '#D8C4B6');
  b.put(f.walnut, slab(1.4, 0.26, 0.58, 0.012, 1, true), [0, 0.2, 0], [0, 0, 0], 1, '#D8C4B6');
  b.put(f.walnut, bar([-0.76, 1.06, 0.02], [0.76, 1.06, 0.02], 0.032, 12), [0, 0, 0], [0, 0, 0], 1, '#F0DCCB');
  b.put(own.cloth, pillow(0.42, 0.42, 0.17), [0.42, 0.72, 0.21], [-0.3, 0.25, 0.16]);
  b.put(own.cloth, pillow(0.42, 0.42, 0.1), [0.42, 0.72, 0.205], [-0.3, 0.25 + Math.PI, -0.16]);
  const c = pile.on([3.42, 0, -1.12]);
  soft.put(3.42, -1.12, 0.7, 0.7);
  c.put(f.walnut, turned([[0.19, 0], [0.18, 0.03], [0.03, 0.08], [0.045, 0.2], [0.026, 0.3], [0.05, 0.5], [0.23, 0.545], [0.25, 0.565], [0.235, 0.58], [0, 0.58]], 22), [0, 0, 0], [0, 0, 0], 1, '#F0DCCB');
  c.put(f.brass, turned([[0.075, 0.58], [0.075, 0.6], [0.018, 0.63], [0.013, 0.78], [0.02, 0.8], [0.012, 0.82], [0.011, 1.36]], 16), [-0.08, 0, 0.06]);
  c.put(own.shade ??= cone(at), turned([[0.2, 1.3], [0.11, 1.55]], 28), [-0.08, 0, 0.06]);
  c.put(own.gilt, turned([[0.198, 1.292], [0.204, 1.3], [0.198, 1.31]], 28), [-0.08, 0, 0.06]);
  for (const s of [-1, 1]) c.put(own.paper, slab(0.13, 0.19, 0.014, 0.006).rotateX(-Math.PI / 2), [0.07 + s * 0.064, 0.582, -0.04], [0, 0.4, s * -0.09], 1, '#EADCB8');
}
// A stuffed cushion w by h, its middle risen by `deep`, facing +z.
function pillow(w, h, deep) {
  const made = new THREE.PlaneGeometry(w, h, 6, 6), p = made.attributes.position;
  for (let i = 0; i < p.count; i += 1) { const a = Math.abs(p.getX(i) / w) * 2, b = Math.abs(p.getY(i) / h) * 2; p.setZ(i, deep * Math.max(0, (1 - a ** 4) * (1 - b ** 4)) ** 0.6 + 0.004 * Math.sin(p.getX(i) * 40) * Math.sin(p.getY(i) * 33)); p.setX(i, p.getX(i) * (1 - 0.05 * b * b)); }
  made.computeVertexNormals();
  const n = made.attributes.normal;
  for (let i = 0; i < n.count; i += 1) { const v = new THREE.Vector3(n.getX(i), n.getY(i), n.getZ(i) + 0.7).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return made;
}
// A lampshade of parchment with the bulb behind it.
function cone() {
  const m = basic('#FFFFFF', { side: THREE.DoubleSide });
  m.map = canvasTex(64, 64, (pen, w, h) => { const g = pen.createLinearGradient(0, 0, 0, h); for (const [q, tone] of [[0, '#C88A44'], [0.35, '#F2C47C'], [0.7, '#FFE2A6'], [1, '#D89A50']]) g.addColorStop(q, tone); pen.fillStyle = g; pen.fillRect(0, 0, w, h); pen.fillStyle = 'rgba(120,60,20,0.25)'; for (let k = 0; k < 8; k += 1) pen.fillRect(k * 8, 0, 1, h); });
  m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping;
  m.map.repeat.set(4, 3.6);
  return m;
}

///////////////
// Up on the gallery
///////////////

// The gallery's long wall: drawers from floor to frieze, some left out, a ladder on its rail.
function galleryDrawers(at) {
  const { pile, f, own } = at;
  const wall = right(pile);
  const open = [[[4, 0.17, 0]], [[3, 0.14, 0]], [[4, 0.19, 1]], [[2, 0.16, 1]]];
  [1.72, 3.56, 7.0, 8.9].forEach((d, b) => {
    chest(wall.on([-d, DECK, 0]), at, 1.76, 2.1, 0.42, 6, 50 + b, { cols: 2, cups: 1, near: false, open: open[b] });
    if (b) wall.put(f.walnut, slab(0.09, 2.1, 0.45, 0.012), [-d + 0.925, DECK + 1.05, 0], [0, 0, 0], 1, '#EEDCCC');
  });
  panelled(wall.on([-5.24, DECK, 0]), f, 1.55, 2, 0.7);
  for (const d of [2.62, 7.9]) bracket(wall.on([-d, 4.72, 0.44]), at, 0.08, [X1 - 0.52, 4.72, -d], 0.06);
  const RAIL = DECK + 2.0;
  wall.put(f.brass, bar([-4.44, RAIL, 0.5], [-0.9, RAIL, 0.5], 0.013, 8));
  for (const d of [0.9, 2.64, 4.44]) wall.put(f.brass, bar([-d, RAIL, 0.4], [-d, RAIL, 0.5], 0.01, 6));
  ladder(wall.on([-3.1, DECK, 0]), at, [0.05, 0.64], [2.0, 0.53], 6);
}

// Over the door, between two cases of books, the clock: gilt rings on night blue, a hand for the hour
// and one for the minute, and a third for something slower.
function clockWall(at) {
  const { pile, f, own, light, room, idles } = at;
  const wall = fore(pile);
  bookcase(wall.on([-0.62, 0, 0]), at, 3.85, 3, DECK, [DECK + 0.1, DECK + 0.74, DECK + 1.42], 4.94, 21, { deep: 0.3, cupboard: false });
  bookcase(wall.on([-7.15, 0, 0]), at, 3.8, 3, DECK, [DECK + 0.1, DECK + 0.72, DECK + 1.36], 4.94, 29, { deep: 0.3, cupboard: false });
  for (const x of [-0.35, -7.15]) bracket(wall.on([x, 4.72, 0.33]), at, 0.07, [-x, 4.72, F - 0.4], 0.055);
  const c = wall.on([-4.02, 3.94, 0]), R = 0.86;
  c.put(f.walnut, slab(2.4, 2.2, 0.05, 0.02), [0, -0.02, 0], [0, 0, 0], 1, '#D8C4B6');
  const face = std('#FFFFFF', { rough: 0.35, flat: false, emissive: '#080A12' });
  face.map = canvasTex(640, 640, dialled);
  c.put(light(face), new THREE.CircleGeometry(R, 64), [0, 0, 0.056]);
  c.put(own.gilt, ringed([[R + 0.1, 0.04], [R + 0.08, 0.1], [R + 0.03, 0.12], [R - 0.02, 0.058]], 52));
  c.put(own.gilt, ringed([[0.63, 0.056], [0.617, 0.07], [0.605, 0.056]], 36));
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU; c.put(own.gilt, starry(2, 0.055, 0.02, 0.02), [Math.sin(a) * 0.745, Math.cos(a) * 0.745, 0.056], [0, 0, -a]); }
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) c.put(own.gilt, starry(8, 0.12, 0.05, 0.04), [sx * 1.0, sy * 0.85 - 0.04, 0.05]);
  [[0.42, 0.034, TAU / 3600, 1.2], [0.6, 0.024, TAU / 120, 4.4], [0.7, 0.012, -TAU / 900, 2.6]].forEach(([long, wide, speed, from], k) => {
    const hand = new THREE.Group();
    hand.position.set(4.02, 3.94, F - 0.075 - k * 0.012);
    hand.rotation.y = Math.PI;
    room.add(hand);
    const p = stack(hand), blade = new THREE.Shape([[-wide * 0.5, -0.12], [wide * 0.5, -0.12], [wide * 0.35, long * 0.55], [wide * 1.3, long * 0.68], [0, long], [-wide * 1.3, long * 0.68], [-wide * 0.35, long * 0.55]].map(([x, y]) => new THREE.Vector2(x, y)));
    p.put(k === 2 ? own.plain : own.gilt, new THREE.ExtrudeGeometry(blade, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 1 }), [0, 0, 0], [0, 0, 0], 1, k === 2 ? '#6AB4F0' : '#FFFFFF');
    p.put(own.gilt, ringed([[0.045, 0], [0.04, 0.012], [0, 0.016]], 20));
    p.done();
    idles.push((t) => { hand.rotation.z = -(from + t * speed); });
  });
}

// At the gallery's near end a brass spyglass on its tripod, trained on the model, and a stool.
function lookout(at) {
  const { pile, f, own } = at;
  const c = pile.on([-1.55, DECK, -1.55], [0, 0.95, 0]);
  for (let k = 0; k < 3; k += 1) { const a = (k / 3) * TAU + 0.5; c.put(f.walnut, bar([Math.sin(a) * 0.3, 0.02, Math.cos(a) * 0.3], [Math.sin(a) * 0.03, 1.16, Math.cos(a) * 0.03], 0.014, 8, 0.017), [0, 0, 0], [0, 0, 0], 1, '#FFE4CC'); c.put(f.brass, turned([[0.004, 0], [0.018, 0.03], [0.018, 0.07]], 8), [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3]); }
  c.put(f.brass, turned([[0.05, 1.14], [0.05, 1.18], [0.02, 1.2], [0.02, 1.28]], 14));
  const tube = c.on([0, 1.32, 0], [Math.PI / 2 - 0.02, 0, 0]);
  tube.put(f.brass, turned([[0, -0.4], [0.02, -0.4], [0.024, -0.34], [0.02, -0.33], [0.02, -0.2], [0.028, -0.19], [0.028, -0.02], [0.034, -0.01]], 18));
  tube.put(f.walnut, turned([[0.034, -0.01], [0.035, 0.24]], 18), [0, 0, 0], [0, 0, 0], 1, '#C86A4A');
  tube.put(f.brass, turned([[0.036, 0.24], [0.042, 0.25], [0.044, 0.34], [0.038, 0.345], [0.034, 0.32], [0, 0.318]], 18));
  const wall = left(pile).on([1.48, 0, 0]);
  panelled(wall.on([0, DECK, 0]), f, 1.94, 2, 0.8);
  framed(wall.on([0, 4.22, 0], [0, 0, 0.01]), own, null, 0.7, 0.9);
  wall.on([0, 4.22, 0], [0, 0, 0.01]).put(...folio(at, 4, 0.7, 0.9), [0, 0, 0.018]);
}

///////////////
// The table, the globe and the model
///////////////

function table(at) {
  const { pile, f, own, soft, room, light, plain, idles } = at;
  const c = pile.on([TABLE[0], 0, TABLE[1]]);
  const rug = std('#FFFFFF', { rough: 0.95, flat: false, emissive: '#020308' });
  rug.map = canvasTex(960, 960, carpet);
  rug.bumpMap = rug.map; rug.bumpScale = 0.9;
  light(rug);
  c.put(rug, new THREE.CircleGeometry(2.05, 48).rotateX(-Math.PI / 2), [0, FLOOR_UP + 0.007, 0]);
  c.put(own.paper, turned([[2.065, 0], [2.04, 0.012]], 48), [0, FLOOR_UP, 0], [0, 0, 0], 1, '#7A5A30');
  soft.put(TABLE[0], TABLE[1], 3.1, 3.1);
  soft.put(TABLE[0], TABLE[1], 1.9, 1.9);
  // The rim, moulded and banded with brass, its apron hung with small drawers, the baluster and six feet.
  const G = 0.985;
  c.put(f.walnut, turned([[1.05, TOP - 0.15], [1.06, TOP - 0.075], [1.12, TOP - 0.06], [WIDE, TOP - 0.03], [WIDE - 0.02, TOP], [G + 0.03, TOP + 0.006]], 66), [0, 0, 0], [0, 0, 0], 1, '#F4E0D0');
  c.put(f.brass, turned([[G + 0.036, TOP + 0.004], [G + 0.016, TOP + 0.016], [G - 0.004, TOP + 0.002]], 66));
  c.put(own.gilt, turned([[1.066, TOP - 0.15], [1.054, TOP - 0.138]], 60));
  for (let k = 0; k < 12; k += 1) { const a = ((k + 0.5) / 12) * TAU, q = c.on([Math.sin(a) * 1.045, TOP - 0.108, Math.cos(a) * 1.045], [0, a, 0]); q.put(f.walnut, slab(0.4, 0.058, 0.022, 0.008, 1, true), [0, 0, 0], [0, 0, 0], 1, PALE[k % 4]); q.put(f.brass, turned([[0.012, 0.01], [0, 0.022]], 8), [0, 0, 0.022], [Math.PI / 2, 0, 0]); }
  c.put(f.walnut, turned([[0.3, 0.09], [0.3, 0.13], [0.16, 0.19], [0.15, 0.24], [0.22, 0.34], [0.23, 0.42], [0.13, 0.53], [0.28, 0.66], [0.8, TOP - 0.13], [1.02, TOP - 0.13]], 28));
  for (const [r, y] of [[0.234, 0.38], [0.142, 0.55], [0.306, 0.11]]) c.put(f.brass, turned([[r - 0.012, y - 0.016], [r + 0.008, y], [r - 0.012, y + 0.016]], 24));
  for (let k = 0; k < 6; k += 1) {
    const leg = c.on([0, 0, 0], [0, (k / 6) * TAU, 0]);
    leg.put(f.walnut, bent([[0, 0.14, 0.2], [0, 0.21, 0.4], [0, 0.15, 0.58], [0, 0.055, 0.7], [0, 0.05, 0.8]], 0.045, 8, 6));
    leg.put(f.brass, turned([[0.05, 0], [0.058, 0.03], [0, 0.09]], 10), [0, 0, 0.82]);
    leg.put(f.walnut, bent([[0, 0.6, 0.16], [0, 0.66, 0.4], [0, TOP - 0.14, 0.86]], 0.026, 4, 5));
  }
  // The chart, lit from under its glass, a sweep going round it.
  const chart0 = basic('#FFFFFF');
  chart0.map = canvasTex(1024, 1024, (pen, w) => litChart(pen, w));
  const time = { value: 0 };
  chart0.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.fragmentShader = 'uniform float time;\n' + shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  vec2 at = vMapUv - 0.5;\n  float turn = fract(atan(at.y, at.x) / 6.28318 + time * 0.035);\n  float r = length(at) * 2.0;\n  float sweep = pow(turn, 12.0) * smoothstep(1.0, 0.965, turn) * smoothstep(1.0, 0.9, r) * smoothstep(0.05, 0.2, r);\n  float wave = exp(-pow((r - fract(time * 0.07) * 1.2) * 22.0, 2.0)) * 0.35;\n  diffuseColor.rgb *= 0.8 + 1.1 * sweep + wave;\n  diffuseColor.rgb += vec3(0.02, 0.11, 0.14) * sweep;');
  };
  chart0.customProgramCacheKey = () => 'starcharts-chart';
  c.put(chart0, new THREE.CircleGeometry(G, 64).rotateX(-Math.PI / 2), [0, TOP, 0]);
  // Twenty-seven worlds stand up out of it, each on its own thread of light, over their places on the glass.
  const worlds = orbs(27, `float kind = mod(vKind * 3.0 + 1.0, 8.0); vec2 at = vec2(fract(atan(n.z, n.x) / 6.28318 + time * 0.03 + vKind * 0.17), 0.5 + asin(clamp(n.y, -1.0, 1.0)) / 3.14159);
    vec3 skin = textureLod(map, (vec2(mod(kind, 4.0), 1.0 - floor(kind / 4.0)) + clamp(at, 0.01, 0.99)) * vec2(0.25, 0.5), 1.0).rgb;
    lit = skin * mix(vec3(0.16, 0.2, 0.3), vec3(0.55, 1.05, 1.3), smoothstep(0.5, -0.9, n.y)) + skin * 0.22 + vec3(0.25, 0.7, 1.0) * rim * 0.75;`, { map: { value: own.skins ??= canvasTex(1024, 512, planets) } });
  const lines = [], spots = [], frame = new THREE.Matrix4(), tones = ['#FFC88A', '#8AD8FF', '#FF9A6A', '#C8FFD0', '#E0C0FF', '#FFF0C0'];
  for (let k = 0; k < 27; k += 1) {
    const n = k === 0 ? 0 : k < 9 ? 1 : 2, a = n ? ((k - (n === 1 ? 1 : 9)) / (n === 1 ? 8 : 18)) * TAU + n * 0.3 : 0, r = n * G * 0.19;
    const high = k ? 0.16 + (n === 1 ? 0.3 : 0.08) + hash(k * 3.1) * 0.3 : 0.74, size = k ? 0.017 + hash(k * 3) * 0.02 : 0.062;
    spots.push([Math.sin(a) * r, high, -Math.cos(a) * r * 0.92, size, k]);
    worlds.setColorAt(k, new THREE.Color(tones[k % 6]));
    lines.push(Math.sin(a) * r, 0.002, -Math.cos(a) * r * 0.92, Math.sin(a) * r, high - size, -Math.cos(a) * r * 0.92);
  }
  worlds.position.set(TABLE[0], TOP, TABLE[1]);
  const threads = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), new THREE.LineBasicMaterial({ color: '#4AB8E8', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false }));
  threads.position.copy(worlds.position);
  room.add(threads);
  room.add(worlds);
  // Round them a loose dome of stars, some joined into figures, turning slowly.
  const dome = new THREE.Group();
  dome.position.set(TABLE[0], TOP, TABLE[1]);
  room.add(dome);
  const at0 = [], tint = [], size = [], joined = [];
  const paint = ['#FFFFFF', '#A8D8FF', '#FFD9A0', '#BFF0FF'].map((tone) => new THREE.Color(tone));
  const put = (p, s, k) => { at0.push(...p); const q = paint[Math.floor(hash(k * 3.9) * 4)]; tint.push(q.r, q.g, q.b); size.push(s); };
  for (let k = 0; k < (plain ? 90 : 170); k += 1) { const a = hash(k * 1.7) * TAU, r = Math.sqrt(hash(k * 2.9)) * 0.93, top = 0.98 * Math.sqrt(1 - r * r * 0.9); put([Math.sin(a) * r, 0.03 + hash(k * 4.1) ** 0.8 * top, Math.cos(a) * r], 0.007 + 0.009 * hash(k * 5.3) ** 3, k + 500); }
  ['swan', 'lion', 'bear', 'lyre', 'serpent', 'crown', 'ship', 'eagle'].forEach((name, j) => {
    const a = (j / 8) * TAU, high = 0.42 + hash(j * 7) * 0.3, r = 0.7;
    const points = traced(name).stars.map(([x, y], i) => { const b = a + x * 0.27; return [Math.sin(b) * (r + 0.03 * Math.sin(i * 2)), high - y * 0.17, Math.cos(b) * (r + 0.03 * Math.sin(i * 2))]; });
    points.forEach((p, i) => { put(p, 0.017 + 0.009 * hash(i + j), j * 11 + i); if (i) joined.push(...points[i - 1], ...p); });
  });
  dome.add(sparks(at0, tint, size));
  const net = new THREE.BufferGeometry();
  net.setAttribute('position', new THREE.Float32BufferAttribute(joined, 3));
  dome.add(new THREE.LineSegments(net, new THREE.LineBasicMaterial({ color: '#58B8E8', transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false })));
  const paths = new THREE.LineBasicMaterial({ color: '#FFC878', transparent: true, opacity: 0.6, depthWrite: false, toneMapped: false });
  for (const [r, high, lean] of [[0.187, 0.42, 0.1], [0.374, 0.24, -0.08], [0.86, 0.12, 0.05]]) {
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 80 }, (_, k) => new THREE.Vector3(Math.sin((k / 80) * TAU) * r, 0, Math.cos((k / 80) * TAU) * r * 0.92))), paths);
    ring.position.set(TABLE[0], TOP + high, TABLE[1]); ring.rotation.x = lean;
    room.add(ring);
  }
  const glow = at.light.lamps[0], full = glow.clone();
  idles.push((t) => {
    time.value = worlds.material.uniforms.time.value = t;
    dome.rotation.y = t * 0.05;
    dome.children[0].material.uniforms.time.value = t;
    glow.copy(full).multiplyScalar(0.92 + 0.08 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 2.3));
    for (const [x, y, z, s, k] of spots) { frame.makeScale(s, s, s).setPosition(x, y + 0.012 * Math.sin(t * 0.6 + k), z); worlds.setMatrixAt(k, frame); }
    worlds.instanceMatrix.needsUpdate = true;
  });
  idles.at(-1)(0);
  // Left on its rim and its glass.
  const g = c.on([0, TOP + 0.004, 0]);
  touch(g, own, -0.8, 0, -0.34, 0.2, 0.2); touch(g, own, -0.2, 0, 0.9, 0.3, 0.14, 0.5); touch(g, own, 0.66, 0, 0.52, 0.26, 0.26);
  const legs = g.on([-0.62, 0, 0.62], [0, 0.6, 0]);
  legs.put(f.brass, bar([0, 0.012, 0], [0.17, 0.006, 0.06], 0.006, 8, 0.0015)); legs.put(f.brass, bar([0, 0.012, 0], [0.17, 0.006, -0.05], 0.006, 6, 0.0015)); legs.put(f.brass, turned([[0.013, 0], [0.015, 0.012], [0.006, 0.022], [0.009, 0.03], [0, 0.034]], 12));
  g.put(f.brass, hoop(0.085, 0.009, 24, 4), [0.66, 0.012, 0.52], [Math.PI / 2, 0, 0]);
  g.put(own.pane, new THREE.CircleGeometry(0.08, 24).rotateX(-Math.PI / 2), [0.66, 0.012, 0.52]);
  g.put(f.walnut, turned([[0.008, 0.09], [0.015, 0.115], [0.012, 0.2], [0.017, 0.235], [0, 0.243]], 14), [0.66, 0.014, 0.52], [Math.PI / 2, 0, -0.7]);
  g.put(f.bronze, turned([[0.045, 0], [0.048, 0.012], [0.038, 0.026], [0.014, 0.036], [0.02, 0.055], [0, 0.068]], 20), [-0.8, 0, -0.34]);
  touch(g, own, -0.72, 0.004, -0.02, 0.16, 0.56, 0.35);
  chart(g, own, 0.034, 0.46, 19, [-0.64, 0.04, 0.2], [0, 0.35, 0], { near: true, ribbon: true, both: true });
  // Somebody's banana.
  const peel = Array.from({ length: 6 }, (_, k) => { const a = -0.75 + (k / 5) * 1.5; return [Math.sin(a) * 0.105, 0.02, 0.105 - Math.cos(a) * 0.105]; });
  const fruit = bent(peel, 0.0185, 16, 8), fp = fruit.attributes.position, spine = new THREE.CatmullRomCurve3(peel.map((q) => new THREE.Vector3(...q)));
  for (let i = 0; i <= 16; i += 1) { const m = spine.getPointAt(i / 16), k = Math.min(1, 0.32 + 2.6 * Math.min(i / 16, 1 - i / 16)); for (let j = 0; j <= 8; j += 1) { const n = i * 9 + j; fp.setXYZ(n, m.x + (fp.getX(n) - m.x) * k, m.y + (fp.getY(n) - m.y) * k, m.z + (fp.getZ(n) - m.z) * k); } }
  fruit.computeVertexNormals();
  g.put(own.plain, fruit, [-0.2, 0, 0.86], [0, 0.5, 0], 1.1, '#F2C22E');
}

// A celestial globe in its cradle by the way in, as high as one's waist: figures in gold on deep blue.
function globe(at) {
  const { pile, f, own, light, soft, room, idles } = at;
  const c = pile.on([GLOBE[0], 0, GLOBE[1]]), R = 0.4, Y = 0.86;
  const skin = std('#FFFFFF', { rough: 0.22, flat: false, emissive: '#04060C' });
  skin.map = canvasTex(1024, 512, celestial);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 18), light(skin));
  const tilt = new THREE.Group();
  tilt.position.set(GLOBE[0], Y, GLOBE[1]);
  tilt.rotation.z = -0.41;
  tilt.add(ball);
  room.add(tilt);
  idles.push((t) => { ball.rotation.y = t * 0.03; });
  // Its meridian, cut with degrees, and the walnut horizon it sits in.
  const m = c.on([0, Y, 0], [0, 0, -0.41]);
  m.put(f.brass, turned([[R + 0.02, -0.011], [R + 0.05, -0.011], [R + 0.05, 0.011], [R + 0.02, 0.011]], 48), [0, 0, 0], [Math.PI / 2, 0, 0]);
  for (const s of [-1, 1]) m.put(f.brass, turned([[0.02, 0], [0.024, 0.02], [0.01, 0.04], [0, 0.05]], 14), [0, s * (R + 0.045), 0], [s > 0 ? 0 : Math.PI, 0, 0]);
  c.put(f.walnut, turned([[R + 0.13, Y - 0.03], [R + 0.17, Y - 0.005], [R + 0.16, Y + 0.012], [R + 0.075, Y + 0.012]], 52), [0, 0, 0], [0, 0, 0], 1, '#F4E0D0');
  const zodiac = std('#FFFFFF', { rough: 0.4, flat: false, emissive: '#0C0805' });
  zodiac.map = canvasTex(1024, 48, (pen, w, h) => { pen.fillStyle = '#DCC48E'; pen.fillRect(0, 0, w, h); pen.fillStyle = INK; for (let k = 0; k < 360; k += 1) pen.fillRect((k / 360) * w, 0, 1, k % 5 ? 6 : 12); pen.font = '600 19px ' + SERIF; pen.textAlign = 'center'; ['LEO', 'TAVRVS', 'SCORPIVS', 'PISCES', 'CANCER', 'AQVILA', 'CETVS', 'ARGO', 'CYGNVS', 'SERPENS', 'LEPVS', 'VRSA'].forEach((word, k) => pen.fillText(word, ((k + 0.5) / 12) * w, 36)); });
  c.put(light(zodiac), dial(R + 0.085, R + 0.15, 52).rotateX(-Math.PI / 2), [0, Y + 0.0135, 0]);
  for (let k = 0; k < 4; k += 1) {
    const leg = c.on([0, 0, 0], [0, (k / 4) * TAU + 0.4, 0]);
    leg.put(f.walnut, turned([[0.024, 0.06], [0.034, 0.24], [0.024, 0.4], [0.034, 0.44], [0.022, 0.49], [0.036, Y - 0.03]], 9), [0, 0, R + 0.1], [0, 0, 0], 1, '#EEDCCC');
    leg.put(f.brass, turned([[0.028, 0], [0.034, 0.03], [0.024, 0.06]], 14), [0, 0, R + 0.1]);
    leg.put(f.walnut, bent([[0, 0.19, R + 0.1], [0, 0.23, 0.26], [0, 0.18, 0.05]], 0.018, 5, 5));
  }
  c.put(f.brass, turned([[0, 0.13], [0.06, 0.17], [0.02, 0.24], [0, 0.3]], 14));
  soft.put(GLOBE[0], GLOBE[1], 1.5, 1.5);
}

// Round things too many or too fine to be cut in facets: each is a face turned always to the eye and
// shaded as the ball it stands for. `paint` gives `lit` from `n`, the way out of the ball in the
// ship's own directions, `rim`, how near its edge, and `vTint` and `vKind`, its colour and number.
function orbs(count, paint, uniforms = {}) {
  const face = new THREE.PlaneGeometry(2, 2);
  face.setAttribute('kind', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, k) => k), 1));
  const mesh = new THREE.InstancedMesh(face, new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, ...uniforms },
    vertexShader: 'attribute float kind; varying vec2 vAt; varying vec3 vTint; varying float vKind; varying vec3 vSpot; void main() { vAt = position.xy; vKind = kind; vTint = vec3(1.0);\n#ifdef USE_INSTANCING_COLOR\n vTint = instanceColor;\n#endif\n vec4 mid = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); vSpot = mid.xyz; vec4 p = modelViewMatrix * mid; p.xy += position.xy * length(instanceMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform float time; uniform mat4 toRoom; uniform sampler2D map; varying vec2 vAt; varying vec3 vTint; varying float vKind; varying vec3 vSpot; void main() { float r2 = dot(vAt, vAt); if (r2 > 1.0) discard; vec3 n = normalize(transpose(mat3(viewMatrix)) * vec3(vAt, sqrt(1.0 - r2))); float rim = pow(1.0 - sqrt(1.0 - r2), 2.0); vec3 lit = vec3(0.0);\n' + paint + '\n gl_FragColor = vec4(lit, 1.0);\n#include <colorspace_fragment>\n }',
    toneMapped: false,
  }), count);
  mesh.frustumCulled = false;
  return mesh;
}

// The model of the heavens: a lamp for a sun, seven worlds on geared arms, and round them the great
// hoops of the sky with its stars, hung from the vault. One small blue light is finding its way in it.
function model(at) {
  const { pile, room, f, own, light, plain, idles } = at;
  const [x, z] = TABLE, R = 1.42;
  const hang = pile.on([x, 0, z]);
  hang.put(f.brass, turned([[0.014, HUNG + R], [0.014, 6.62], [0.05, 6.65], [0.07, 6.72], [0.22, 6.86], [0.23, 6.9]], 14));
  for (const y of [6.2, 6.4]) hang.put(f.brass, turned([[0.014, y - 0.02], [0.03, y], [0.014, y + 0.02]], 8));
  // The hoops stand still but for a slow turning of the whole sky.
  const sky = new THREE.Group();
  sky.position.set(x, HUNG, z);
  room.add(sky);
  const s = stack(sky);
  const strap = (r, wide) => new THREE.CylinderGeometry(r, r, wide, 52, 1, true);
  for (const turn of [0, Math.PI / 2]) { s.put(own.band, strap(R, 0.05), [0, 0, 0], [Math.PI / 2, 0, turn]); s.put(own.band, dial(R - 0.02, R + 0.008, 52), [0, 0, 0], turn ? [0, Math.PI / 2, 0] : [0, 0, 0]); }
  for (const lat of [0.41, -0.41, 1.16, -1.16]) s.put(own.band, strap(R * Math.cos(lat) - 0.004, 0.022), [0, R * Math.sin(lat), 0]);
  const scale = std('#FFFFFF', { rough: 0.28, metal: 0.62, flat: false, emissive: '#241806', side: THREE.DoubleSide });
  scale.map = canvasTex(2048, 64, graduated);
  scale.color.set('#C8A874');
  light(scale);
  s.put(scale, strap(R + 0.004, 0.085)); for (const e of [-1, 1]) s.put(own.band, dial(R - 0.01, R + 0.012, 52), [0, e * 0.0425, 0], [Math.PI / 2, 0, 0]);
  s.put(scale, strap(R - 0.02, 0.14), [0, 0, 0], [0.41, 0, 0]);
  for (const y of [-1, 1]) s.put(f.brass, turned([[0.012, -0.05], [0.055, 0], [0.014, 0.06]], 12), [0, y * R, 0], [y > 0 ? 0 : Math.PI, 0, 0]);
  s.put(f.brass, turned([[0.012, 0], [0.02, 0.06], [0, 0.2]], 8), [0, -R - 0.03, 0], [Math.PI, 0, 0]);
  s.done();
  // Its stars, out on the hoops' own sphere, joined into figures.
  const spots = [], tint = [], size = [], joined = [], paint = ['#FFFFFF', '#A8D8FF', '#FFD9A0', '#FFB078'].map((tone) => new THREE.Color(tone));
  const put = (p, w, k) => { spots.push(...p); const c = paint[Math.floor(hash(k * 3.9) * 4)]; tint.push(c.r, c.g, c.b); size.push(w); };
  const onSphere = (a, b) => [Math.sin(a) * Math.cos(b) * R * 0.97, Math.sin(b) * R * 0.97, Math.cos(a) * Math.cos(b) * R * 0.97];
  ['lion', 'bull', 'scorpion', 'fish', 'crab', 'eagle', 'whale', 'ship', 'swan', 'serpent', 'hare', 'bear'].forEach((name, j) => {
    const a = (j / 12) * TAU, b = (j % 2 ? -0.42 : 0.4) + 0.12 * Math.sin(j * 3);
    const points = traced(name).stars.map(([px, py]) => onSphere(a + (px * 0.3) / Math.cos(b), b - py * 0.26));
    points.forEach((p, i) => { put(p, 0.045 + 0.02 * hash(i + j * 3), j * 11 + i); if (i) joined.push(...points[i - 1], ...p); });
  });
  for (let k = 0; k < (plain ? 80 : 240); k += 1) put(onSphere(hash(k * 1.7) * TAU, Math.asin(hash(k * 2.9) * 2 - 1)), 0.012 + 0.02 * hash(k * 5.3) ** 3, k + 500);
  const stars = sparks(spots, tint, size);
  sky.add(stars);
  const net = new THREE.BufferGeometry();
  net.setAttribute('position', new THREE.Float32BufferAttribute(joined, 3));
  sky.add(new THREE.LineSegments(net, new THREE.LineBasicMaterial({ color: '#8AB8E0', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false })));
  // The sun, in a collar of gilt rays, and the wheels that drive the rest.
  const core = pile.on([x, HUNG, z]);
  core.put(f.brass, bar([0, -R, 0], [0, R, 0], 0.011, 10));
  const sun = orbs(1, 'vec3 p = n * 5.0; float boil = sin(p.x * 2.1 + time * 0.3 + 2.0 * sin(p.y * 1.7 - time * 0.2)) * sin(p.z * 2.3 + 1.6 * sin(p.x * 1.9 + time * 0.25)); lit = mix(vec3(0.9, 0.16, 0.01), vec3(1.0, 0.62, 0.19), pow(1.0 - sqrt(rim), 0.8)) * (1.0 + 0.24 * boil);');
  sun.setMatrixAt(0, new THREE.Matrix4().makeScale(0.17, 0.17, 0.17).setPosition(x, HUNG, z));
  room.add(sun);
  const halo = sparks([x, HUNG, z], [0.2, 0.08, 0.018], [1.3], true);
  room.add(halo);
  for (let k = 0; k < 20; k += 1) { const a = (k / 20) * TAU, far = k % 2 ? 0.27 : 0.33; core.put(own.gilt, turned([[0.014, 0], [0, far - 0.19]], 5), [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19], [Math.PI / 2, 0, -a], 1); }
  core.put(own.gilt, turned([[0.176, -0.012], [0.2, 0], [0.176, 0.012]], 30));
  // Lit by it, each turning under its own skin; the night side keeps a little blue.
  const skins = own.skins ??= canvasTex(1024, 512, planets);
  const balls = orbs(7, `mat3 way = mat3(toRoom); vec3 m = way * n; vec3 sunward = normalize(vec3(${g3(x)}, ${g3(HUNG)}, ${g3(z)}) - vSpot);
    float day = smoothstep(-0.18, 0.95, dot(m, sunward));
    float lean = 0.35; vec3 q = vec3(m.x * cos(lean) - m.y * sin(lean), m.x * sin(lean) + m.y * cos(lean), m.z);
    vec2 at = vec2(fract(atan(q.z, q.x) / 6.28318 + time * 0.02 * (1.0 + 0.4 * vKind)), 0.5 + asin(clamp(q.y, -1.0, 1.0)) / 3.14159);
    vec2 cellAt = vec2(mod(vKind, 4.0), 1.0 - floor(vKind / 4.0));
    vec3 skin = textureLod(map, (cellAt + clamp(at, 0.01, 0.99)) * vec2(0.25, 0.5), 0.0).rgb;
    lit = skin * (day * vec3(1.25, 1.02, 0.78) + vec3(0.05, 0.06, 0.1)) + vec3(1.0, 0.7, 0.4) * rim * day * 0.35;`, { map: { value: skins }, toRoom: { value: at.ctx.toRoom } });
  room.add(balls);
  const seat0 = new THREE.Matrix4();
  // Each world: how far out, how big, how fast, how high its arm, which of the eight skins.
  [[0.36, 0.034, 0.5, -0.3, 0], [0.5, 0.052, 0.36, -0.34, 1], [0.66, 0.06, 0.27, -0.38, 2], [0.8, 0.044, 0.2, -0.42, 3], [0.98, 0.135, 0.11, -0.46, 4], [1.14, 0.105, 0.075, -0.5, 5], [1.25, 0.07, 0.05, -0.54, 6]].forEach(([r, w, speed, low, k]) => {
    const arm = new THREE.Group();
    arm.position.set(x, HUNG, z);
    room.add(arm);
    const p = stack(arm);
    p.put(f.brass, turned([[0.011, low - 0.012], [0.04, low], [0.011, low + 0.012]], 10));
    p.put(f.brass, bent([[0, low, 0], [r * 0.6, low - 0.012, 0], [r * 0.94, low + 0.02, 0], [r, low + 0.1, 0], [r, -w * 0.9, 0]], 0.0075, 11, 5));
    p.put(f.brass, bent([[0, low, 0], [-0.1, low + 0.005, 0], [-0.17, low - 0.01, 0]], 0.0075, 3, 5));
    p.put(f.brass, turned([[0, -0.03], [0.028, 0], [0, 0.03]], 8), [-0.18, low - 0.01, 0]);
    if (k === 5) for (const [a, b, tone] of [[1.35, 1.75, '#FFFFFF'], [1.82, 2.2, '#D8B088']]) p.put(own.band, dial(w * a, w * b, 44), [r, 0, 0], [Math.PI / 2 + 0.4, 0.2, 0], 1, tone);
    if (k === 2 || k === 4) for (let q = 0; q < (k === 2 ? 1 : 3); q += 1) { const a = q * 2.1 + 0.4, e = w + 0.04 + q * 0.026; p.put(own.plain, new THREE.SphereGeometry(0.011, 6, 5), [r + Math.cos(a) * e, 0.01, Math.sin(a) * e], [0, 0, 0], 1, ['#D8D8D8', '#E0B080', '#9AB0C0'][q]); }
    p.done();
    idles.push((t) => { const a = k * 1.9 + t * speed * 0.35; arm.rotation.y = a; balls.setMatrixAt(k, seat0.makeScale(w, w, w).setPosition(x + Math.cos(a) * r, HUNG, z - Math.sin(a) * r)); balls.instanceMatrix.needsUpdate = true; });
    idles.at(-1)(0);
  });
  const wheels = [[0.17, 24, 0.12, -0.62, 0], [0.09, 12, -0.24, -0.62, 0.252]].map(([r, teeth, speed, y, off]) => {
    const wheel = new THREE.Group();
    wheel.position.set(x + off, HUNG + y, z);
    room.add(wheel);
    const p = stack(wheel);
    p.put(own.band, gear(r, teeth, 0.014, 0.008, r * 0.24), [0, 0, 0], [Math.PI / 2, 0, 0]);
    for (let q = 0; q < 5; q += 1) p.put(f.brass, slab(0.014, r * 0.76, 0.006, 0.002), [Math.sin((q / 5) * TAU) * r * 0.38, 0, Math.cos((q / 5) * TAU) * r * 0.38], [-Math.PI / 2, 0, -(q / 5) * TAU]);
    p.put(f.brass, turned([[0.02, -0.02], [0.024, 0], [0.02, 0.02]], 8));
    p.done();
    return [wheel, speed];
  });
  core.put(f.brass, bar([0.252, -0.74, 0], [0.252, -0.5, 0], 0.008, 8));
  core.put(f.brass, bar([0, -0.74, 0], [0.252, -0.74, 0], 0.01, 8));
  const motes = sparks(Array.from({ length: 270 }, (_, k) => (k % 3 === 1 ? 0.5 + hash(k * 3.1) * 5.4 : (hash(k * 3.1) - 0.5) * 8)), Array.from({ length: 270 }, (_, k) => [0.3, 0.2, 0.1][k % 3]), Array.from({ length: 90 }, () => 0.006));
  motes.position.set(x, 0, z);
  room.add(motes);
  const lost = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.05, 0.026), basic('#3E7CF0'));
  room.add(lost);
  const lamp = at.light.lamps[1], full = lamp.clone();
  idles.push((t) => {
    sky.rotation.y = t * 0.02;
    motes.rotation.y = t * 0.011; motes.position.y = 0.12 * Math.sin(t * 0.07);
    stars.material.uniforms.time.value = balls.material.uniforms.time.value = t;
    sun.material.uniforms.time.value = t;
    for (const [wheel, speed] of wheels) wheel.rotation.y = t * speed;
    const a = t * 0.13;
    lost.position.set(x + 0.8 * Math.sin(a * 2.1), HUNG + 0.42 + 0.3 * Math.sin(a * 1.3 + 1), z + 0.8 * Math.cos(a * 1.7));
    lost.rotation.y = t * 1.5;
    lamp.copy(full).multiplyScalar(1 + 0.025 * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 3.1));
  });
}

///////////////
// The drawing
///////////////

const INK = '#33200E';
function aged(pen, w, h, base = '#E2CD9E', seed = 1) {
  pen.fillStyle = base;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { const x = hash(k * 3 + seed) * w, y = hash(k * 5 + seed) * h, r = 20 + hash(k * 7) * w * 0.09; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, k % 4 ? 'rgba(130,84,30,0.13)' : 'rgba(255,240,200,0.2)'); g.addColorStop(1, 'rgba(130,84,30,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  pen.strokeStyle = 'rgba(90,54,20,0.2)';
  pen.lineWidth = 2;
  for (const x of [w / 3, (w * 2) / 3]) { pen.beginPath(); pen.moveTo(x, 0); pen.lineTo(x, h); pen.stroke(); }
}
const rings = (pen, x, y, list) => { for (const [r, wide] of list) { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.stroke(); } };
const ticks = (pen, x, y, r0, r1, n, every, r2) => { pen.beginPath(); for (let k = 0; k < n; k += 1) { const a = (k / n) * TAU, q = k % every ? r1 : r2; pen.moveTo(x + Math.sin(a) * r0, y - Math.cos(a) * r0); pen.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } pen.stroke(); };

// Silk for the walls: a lattice of pointed ovals in a paler thread, a star or a moon in each.
function silk(pen, W) {
  pen.fillStyle = '#143844'; pen.fillRect(0, 0, W, W);
  const pale = '#28606A', dim = '#1E4C58', H = W / 2;
  const oval = (x, y, sx, sy) => { pen.beginPath(); pen.moveTo(x, y - sy); pen.bezierCurveTo(x + sx * 0.3, y - sy * 0.55, x + sx, y - sy * 0.45, x + sx, y); pen.bezierCurveTo(x + sx, y + sy * 0.45, x + sx * 0.3, y + sy * 0.55, x, y + sy); pen.bezierCurveTo(x - sx * 0.3, y + sy * 0.55, x - sx, y + sy * 0.45, x - sx, y); pen.bezierCurveTo(x - sx, y - sy * 0.45, x - sx * 0.3, y - sy * 0.55, x, y - sy); };
  const motif = (x, y, kind) => {
    oval(x, y, H * 0.5, H); pen.strokeStyle = pale; pen.lineWidth = 9; pen.stroke();
    oval(x, y, H * 0.41, H * 0.82); pen.strokeStyle = dim; pen.lineWidth = 4; pen.stroke();
    for (const s of [-1, 1]) for (let k = 0; k < 5; k += 1) { const v = (k - 2) * 0.17, u = 0.31 - Math.abs(k - 2) * 0.045; pen.save(); pen.translate(x + s * H * u, y + H * v * 1.25); pen.rotate(s * (0.7 + v)); pen.fillStyle = k % 2 ? dim : pale; pen.beginPath(); pen.ellipse(0, 0, 9, 25, 0, 0, TAU); pen.fill(); pen.restore(); }
    pen.fillStyle = pale; star(pen, x, y, 52, 8); pen.fillStyle = '#143844'; pen.beginPath(); pen.arc(x, y, 17, 0, TAU); pen.fill(); pen.fillStyle = '#3E828A'; if (kind) { pen.beginPath(); pen.arc(x, y, 13, 0, TAU); pen.fill(); pen.fillStyle = '#143844'; pen.beginPath(); pen.arc(x + 6, y - 2, 11, 0, TAU); pen.fill(); } else star(pen, x, y, 14, 6);
    pen.fillStyle = pale; for (const s of [-1, 1]) { star(pen, x, y + s * H * 0.44, 18, 6); pen.beginPath(); pen.arc(x, y + s * H * 0.62, 7, 0, TAU); pen.fill(); }
  };
  for (const [x, y, k] of [[0, 0, 0], [W, 0, 0], [0, W, 0], [W, W, 0], [H, H, 1], [H, -H, 1], [H, W + H, 1], [-H, H, 1], [W + H, H, 1]]) motif(x, y, k);
  for (let k = 0; k < W; k += 2) { pen.fillStyle = 'rgba(' + (hash(k) > 0.6 ? '120,190,190,' : '4,14,20,') + (0.03 + hash(k * 3) * 0.16) + ')'; pen.fillRect(k, 0, 1, W); }
}

// A cushion of old oxblood leather: buttoned in diamonds, creased, rubbed pale where it is sat on, piped.
function buttoned(pen, w, h) {
  pen.fillStyle = '#4E1812'; pen.fillRect(0, 0, w, h);
  const s = w / 4;
  for (let i = -1; i <= 5; i += 1) for (let j = -1; j <= 9; j += 1) { const x = (i + (j % 2 ? 0.5 : 0)) * s, y = j * s * 0.5, g = pen.createRadialGradient(x, y + s * 0.0, 0, x, y, s * 0.5); g.addColorStop(0, 'rgba(24,5,3,0.85)'); g.addColorStop(0.45, 'rgba(24,5,3,0.12)'); g.addColorStop(1, 'rgba(196,96,66,0.2)'); pen.fillStyle = g; pen.beginPath(); pen.moveTo(x, y - s * 0.5); pen.lineTo(x + s * 0.5, y); pen.lineTo(x, y + s * 0.5); pen.lineTo(x - s * 0.5, y); pen.fill(); }
  pen.strokeStyle = 'rgba(20,4,2,0.6)'; pen.lineWidth = 1.6;
  for (let i = -5; i < 9; i += 1) for (const e of [-1, 1]) { pen.beginPath(); pen.moveTo(i * s + s * 0.0, 0); pen.lineTo(i * s + e * h, h); pen.stroke(); }
  for (let i = 0; i <= 4; i += 1) for (let j = 0; j <= 8; j += 1) { const x = (i + (j % 2 ? 0.5 : 0)) * s, y = j * s * 0.5; pen.fillStyle = '#6A2A1E'; pen.beginPath(); pen.arc(x, y, 4.4, 0, TAU); pen.fill(); pen.fillStyle = 'rgba(255,190,150,0.35)'; pen.beginPath(); pen.arc(x - 1.2, y - 1.4, 1.6, 0, TAU); pen.fill(); }
  for (let k = 0; k < 120; k += 1) { const x = hash(k * 3) * w, y = hash(k * 7) * h; pen.strokeStyle = k % 2 ? 'rgba(20,4,2,0.25)' : 'rgba(220,130,96,0.14)'; pen.lineWidth = 0.8; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + (hash(k * 5) - 0.5) * 34, y + (hash(k * 9) - 0.5) * 34); pen.stroke(); }
  pen.strokeStyle = '#7A3626'; pen.lineWidth = 7; pen.strokeRect(5, 5, w - 10, h - 10); pen.strokeStyle = 'rgba(16,3,2,0.8)'; pen.lineWidth = 2; pen.strokeRect(10, 10, w - 20, h - 20);
}

// The cards on the drawers and shelves, eight of them, in a small brown hand.
function inked(pen, w, h) {
  ['Kasterborous', 'Mutter’s Spiral', 'Medusa Casc.', 'Andromeda', 'Horsehead', 'Isop', 'Acteon', 'Unfiled'].forEach((word, k) => {
    const x = (k % 4) * (w / 4), y = Math.floor(k / 4) * (h / 2);
    pen.fillStyle = ['#EADCB4', '#DCC898', '#F0E6CA', '#E2D0A2'][k % 4]; pen.fillRect(x, y, w / 4, h / 2);
    pen.strokeStyle = 'rgba(120,70,30,0.6)'; pen.lineWidth = 1; pen.strokeRect(x + 3, y + 3, w / 4 - 6, h / 2 - 6);
    pen.fillStyle = INK; pen.font = 'italic 600 18px ' + SERIF; pen.textAlign = 'center'; pen.fillText(word, x + w / 8, y + 21);
  });
}
// An old globe's skin: brown seas, lands nobody has been to, its circles.
function oldWorld(pen, w, h) {
  pen.fillStyle = '#C8AE78'; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 22; k += 1) { const x = hash(k * 3.1) * w, y = h * (0.15 + hash(k * 5.7) * 0.7); pen.fillStyle = ['#8A6A38', '#A07A40', '#7A6A3C'][k % 3]; pen.beginPath(); for (let j = 0; j <= 14; j += 1) { const a = (j / 14) * TAU, r = (12 + hash(k * 7) * 34) * (0.65 + 0.5 * hash(k * 11 + (j % 14))); pen.lineTo(x + Math.cos(a) * r * 1.4, y + Math.sin(a) * r); } pen.fill(); pen.strokeStyle = '#4A3014'; pen.lineWidth = 1.2; pen.stroke(); }
  pen.strokeStyle = 'rgba(70,40,14,0.5)'; pen.lineWidth = 0.8;
  for (let k = 0; k <= 16; k += 1) { pen.beginPath(); pen.moveTo((k / 16) * w, 0); pen.lineTo((k / 16) * w, h); pen.stroke(); }
  for (let k = 1; k < 8; k += 1) { pen.beginPath(); pen.moveTo(0, (k / 8) * h); pen.lineTo(w, (k / 8) * h); pen.stroke(); }
}

// The runner on the stair and the gallery: night blue between borders of gold, a star down its middle.
function runner(pen, w, h) {
  pen.fillStyle = '#14234E'; pen.fillRect(0, 0, w, h);
  for (const s of [0, 1]) { const at = (x, wide) => (s ? w / 2 + x : w / 2 - x - wide); pen.fillStyle = '#5E1E1C'; pen.fillRect(at(0.36 * w, 0.14 * w), 0, 0.14 * w, h); pen.fillStyle = '#C89A50'; pen.fillRect(at(0.35 * w, 4), 0, 4, h); pen.fillRect(at(0.455 * w, 3), 0, 3, h); for (let k = 0; k < 8; k += 1) pen.fillRect(at(0.4 * w, 7), k * 32 + 12, 7, 7); }
  pen.fillStyle = '#C8A058'; star(pen, w / 2, h / 2, 34, 8); pen.fillStyle = '#8A6A3A'; star(pen, w / 2, 0, 20, 6); star(pen, w / 2, h, 20, 6);
  for (let k = 0; k < h; k += 3) { pen.fillStyle = k % 2 ? 'rgba(0,0,0,0.2)' : 'rgba(255,240,210,0.05)'; pen.fillRect(0, k, w, 1.4); pen.fillRect(k, 0, 1, h); }
}

// Boards three by one, each course a step on from the last; what runs off one edge comes in at the other.
function herringbone(pen, W) {
  pen.fillStyle = '#140A06'; pen.fillRect(0, 0, W, W);
  const N = 12, s = W / N, tones = ['#5E3B26', '#4C2F1D', '#6C482D', '#563522', '#472B1A', '#724D32'];
  const lay = (x, y, bw, bh, k) => {
    pen.fillStyle = tones[Math.floor(hash(k) * 6)];
    pen.fillRect(x + 0.8, y + 0.8, bw - 1.6, bh - 1.6);
    for (let q = 0; q < 12; q += 1) {
      pen.fillStyle = q % 2 ? 'rgba(20,8,3,0.3)' : 'rgba(255,200,140,0.09)';
      if (bw > bh) pen.fillRect(x + hash(k + q) * bw * 0.3 + 2, y + 3 + hash(k * 3 + q) * (bh - 6), bw * 0.66, 1);
      else pen.fillRect(x + 3 + hash(k * 3 + q) * (bw - 6), y + hash(k + q) * bh * 0.3 + 2, 1, bh * 0.66);
    }
    pen.fillStyle = 'rgba(255,214,160,0.12)'; pen.fillRect(x + 1, y + 1, bw - 2, 1); pen.fillRect(x + 1, y + 1, 1, bh - 2);
  };
  for (let x = 0; x < N; x += 1) for (let y = 0; y < N; y += 1) {
    const k = (((x - y) % 6) + 6) % 6;
    if (k === 0 || k === 5) for (const dx of [0, -W]) for (const dy of [0, -W]) lay(x * s + dx, y * s + dy, k ? s : s * 3, k ? s * 3 : s, x * 17 + y * 5 + k);
  }
}

// The vault's two bays: great figures in old gold on a blue-green sky, their circles and paths, the
// plaster darkened by lamps and cracked here and there.
function heavens(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  for (const [q, tone] of [[0, '#0C2438'], [0.5, '#1A5566'], [1, '#0C2438']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) { const x = hash(k * 3.3) * w, y = hash(k * 5.9) * h, r = 50 + hash(k * 7.1) * 190, q = pen.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, ['rgba(60,150,160,0.13)', 'rgba(4,10,22,0.2)', 'rgba(20,40,90,0.16)'][k % 3]); q.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = q; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  const gold = '#D8A650', W = w / 2;
  for (let b = 0; b < 2; b += 1) {
    pen.save();
    pen.beginPath(); pen.rect(b * W, 0, W, h); pen.clip();
    pen.translate(b * W, 0);
    pen.strokeStyle = gold; pen.globalAlpha = 0.5;
    rings(pen, W * (b ? 1.2 : -0.2), h / 2, [[W * 0.9, 2], [W * 0.93, 1], [W * 1.5, 2], [W * 2.1, 1.5]]);
    pen.lineWidth = 1; for (let k = 0; k < 9; k += 1) { pen.beginPath(); pen.moveTo(W * (b ? 1.2 : -0.2), h / 2); const a = -1.4 + k * 0.35; pen.lineTo(W * (b ? 1.2 : -0.2) + (b ? -1 : 1) * Math.cos(a) * 1800, h / 2 + Math.sin(a) * 1800); pen.stroke(); }
    pen.globalAlpha = 1;
    [['bull', 'swan', 'scorpion'], ['lion', 'whale', 'eagle']][b].forEach((name, k) => engrave(pen, name, W * 0.5, h * (0.18 + k * 0.32), W * 0.36, { turn: [0.2, -0.15, 0.1][k] + b * 0.1, flip: b === 1, ink: gold, gold: '#FFE8B0', wash: 'rgba(216,166,80,0.17)', hatch: 0.8, join: true, fine: 0.95 }));
    pen.fillStyle = '#F0D08C';
    for (let k = 0; k < 260; k += 1) star(pen, 12 + hash(k * 3 + b) * (W - 24), hash(k * 7 + b) * h, 1.4 + hash(k * 5 + b) ** 4 * 7, k % 3 ? 4 : 6);
    pen.strokeStyle = gold; pen.lineWidth = 5; pen.strokeRect(34, 20, W - 68, h - 40); pen.lineWidth = 1.5; pen.strokeRect(44, 30, W - 88, h - 60);
    pen.restore();
  }
  // Soot.
  for (let k = 0; k < 26; k += 1) { const x = hash(k * 9.1) * w, y = hash(k * 4.3) * h, r = 60 + hash(k * 2.1) * 200, q = pen.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(8,5,4,0.26)'); q.addColorStop(1, 'rgba(8,5,4,0)'); pen.fillStyle = q; pen.fillRect(x - r, y - r, r * 2, r * 2); }
}

// Under the map's gilt: vellum with its borders, a wheel of blue enamel, circles, paths, and names.
function vellum(pen, w, h) {
  aged(pen, w, h, '#D8BF8A', 4);
  for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h]]) { const q = pen.createRadialGradient(x, y, 0, x, y, w * 0.42); q.addColorStop(0, 'rgba(70,34,10,0.5)'); q.addColorStop(1, 'rgba(70,34,10,0)'); pen.fillStyle = q; pen.fillRect(0, 0, w, h); }
  pen.strokeStyle = pen.fillStyle = INK;
  pen.lineWidth = 4; pen.strokeRect(20, 20, w - 40, h - 40); pen.lineWidth = 1.2; pen.strokeRect(29, 29, w - 58, h - 58); pen.strokeRect(46, 46, w - 92, h - 92);
  for (let k = 0; k < 100; k += 1) if (k % 2) { pen.fillRect(29 + (k / 100) * (w - 58), 32, (w - 58) / 100, 11); pen.fillRect(29 + (k / 100) * (w - 58), h - 43, (w - 58) / 100, 11); pen.fillRect(32, 29 + (k / 100) * (h - 58), 11, (h - 58) / 100); pen.fillRect(w - 43, 29 + (k / 100) * (h - 58), 11, (h - 58) / 100); }
  const x = w / 2, y = h / 2, m = w / MAP.w, r = MAP.r * m;
  // Fine circles run out from the wheel over the vellum.
  pen.globalAlpha = 0.4; rings(pen, x, y, [[r * 1.16, 1], [r * 1.22, 2], [r * 1.3, 1], [r * 1.42, 1]]);
  for (let k = 0; k < 72; k += 1) { const a = (k / 72) * TAU; pen.lineWidth = 0.8; pen.beginPath(); pen.moveTo(x + Math.sin(a) * r * 1.1, y - Math.cos(a) * r * 1.1); pen.lineTo(x + Math.sin(a) * r * 1.5, y - Math.cos(a) * r * 1.5); pen.stroke(); }
  pen.globalAlpha = 1;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const cx = x + sx * 1.74 * m, cy = y - sy * 1.54 * m; const q = pen.createRadialGradient(cx, cy, 0, cx, cy, 0.26 * m); q.addColorStop(0, sx * sy > 0 ? '#3A2C6A' : '#7A2A22'); q.addColorStop(1, sx * sy > 0 ? '#16123A' : '#40120E'); pen.fillStyle = q; pen.beginPath(); pen.arc(cx, cy, 0.26 * m, 0, TAU); pen.fill(); }
  const sea = pen.createRadialGradient(x, y, 0, x, y, r);
  for (const [q, tone] of [[0, '#2E68A8'], [0.55, '#17406F'], [0.86, '#0E264E'], [1, '#081632']]) sea.addColorStop(q, tone);
  pen.fillStyle = sea; pen.beginPath(); pen.arc(x, y, r + 4, 0, TAU); pen.fill();
  pen.save(); pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.clip();
  // The river of stars.
  for (let k = 0; k < 90; k += 1) { const u = hash(k * 1.3) * 2 - 1, v = (hash(k * 2.7) - 0.5) * 0.3 + 0.18 * Math.sin(u * 2.4), px = x + (u * 0.83 - v * 0.55) * r, py = y + (u * 0.55 + v * 0.83) * r, q = pen.createRadialGradient(px, py, 0, px, py, r * 0.16); q.addColorStop(0, 'rgba(150,196,226,0.12)'); q.addColorStop(1, 'rgba(150,196,226,0)'); pen.fillStyle = q; pen.fillRect(px - r * 0.16, py - r * 0.16, r * 0.32, r * 0.32); }
  pen.fillStyle = 'rgba(255,248,226,0.7)';
  for (let k = 0; k < 2200; k += 1) { const u = hash(k * 1.3) * 2 - 1, v = (hash(k * 2.7) + hash(k * 4.9) - 1) * 0.2 + 0.18 * Math.sin(u * 2.4); pen.fillRect(x + (u * 0.83 - v * 0.55) * r, y + (u * 0.55 + v * 0.83) * r, 1.5, 1.5); }
  pen.restore();
  pen.strokeStyle = '#D8AC5E'; pen.globalAlpha = 0.7;
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.lineWidth = k % 2 ? 0.8 : 1.4; pen.beginPath(); pen.moveTo(x + Math.sin(a) * r * 0.27, y - Math.cos(a) * r * 0.27); pen.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); pen.stroke(); }
  pen.lineWidth = 1; for (const q of [0.32, 0.47, 0.6, 0.76, 0.93]) rings(pen, x, y, [[r * q, 0.9]]);
  ticks(pen, x, y, r * 0.955, r * 0.975, 360, 10, r * 0.99);
  pen.globalAlpha = 1;
  pen.fillStyle = '#FFE8B0';
  for (let k = 0; k < 420; k += 1) { const a = hash(k * 1.7) * TAU, q = Math.sqrt(hash(k * 3.1)) * r * 0.94; star(pen, x + Math.sin(a) * q, y - Math.cos(a) * q, 1.4 + 5 * hash(k * 7) ** 5, k % 3 ? 4 : 6, a); }
  ['Skaro', 'Karn', 'Metebelis', 'Sontar', 'Traken', 'Logopolis', 'Vortis', 'Peladon', 'Mondas', 'Telos', 'Argolis', 'Alzarius'].forEach((word, k) => around(pen, word + ' ' + 'αβγδε'[k % 5], x, y, 1.327 * m, ((k + 0.5) / 12) * TAU, 'italic 600 19px ' + SERIF, '#FFF0CC', k > 2 && k < 9));
  // What is written small along the foot.
  pen.fillStyle = INK; pen.font = 'italic 19px ' + SERIF; pen.textAlign = 'center';
  pen.fillText('malvs · lvpvs · malvs · lvpvs', x, h - 58);
  pen.font = '700 27px ' + SERIF; pen.fillText('TABVLA  STELLARVM  OMNIVM  TEMPORVM', x, 78);
}
// The words round the wheel, cut in brass.
function lettered(pen, w, h) {
  pen.fillStyle = '#E0B868'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2C1606';
  for (let k = 0; k < 360; k += 1) pen.fillRect((k / 360) * w, h - (k % 10 ? 7 : 13), 1.6, 13);
  pen.font = '700 24px ' + SERIF; pen.textAlign = 'center';
  ['LEO', 'TAVRVS', 'SCORPIVS', 'PISCES', 'CANCER', 'AQVILA', 'CETVS', 'ARGO', 'CYGNVS', 'SERPENS', 'LEPVS', 'VRSA'].forEach((word, k) => { for (const dx of k ? [0] : [0, w]) { pen.fillText(word, (k / 12) * w + dx, 27); } star(pen, ((k + 0.5) / 12) * w, 18, 9, 6); });
}
function graduated(pen, w, h) {
  pen.fillStyle = '#D8B878'; pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#2A1808';
  for (let k = 0; k < 360; k += 1) pen.fillRect((k / 360) * w, 0, 1.6, k % 5 ? 10 : 18);
  pen.fillRect(0, h - 5, w, 2);
  pen.font = '700 27px ' + SERIF; pen.textAlign = 'center';
  for (let k = 0; k < 36; k += 1) if (k % 3) pen.fillText(String(k * 10), ((k + 0.5) / 36) * w, 47); else { star(pen, ((k + 0.5) / 36) * w, 38, 13, 8); pen.fillStyle = '#D8B878'; pen.beginPath(); pen.arc(((k + 0.5) / 36) * w + 2, 38, 3.4, 0, TAU); pen.fill(); pen.fillStyle = '#2A1808'; }
}

// The clock's face: a day of two dozen hours, the moon's month within it, round writing at its heart.
function dialled(pen, w) {
  const c = w / 2, g = pen.createRadialGradient(c, c, 0, c, c, c);
  for (const [q, tone] of [[0, '#22508C'], [0.7, '#132E60'], [1, '#0A1838']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  pen.fillStyle = '#DCC48E'; pen.beginPath(); pen.arc(c, c, c * 0.985, 0, TAU); pen.arc(c, c, c * 0.74, 0, TAU, true); pen.fill();
  pen.strokeStyle = pen.fillStyle = INK;
  rings(pen, c, c, [[c * 0.97, 2], [c * 0.93, 1.2], [c * 0.76, 2]]); pen.lineWidth = 1.4; ticks(pen, c, c, c * 0.93, c * 0.95, 120, 5, c * 0.97);
  ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((word, k) => around(pen, word, c, c, c * 0.845, (k / 12) * TAU, '700 32px ' + SERIF, INK));
  for (let k = 0; k < 16; k += 1) { const a = (k / 16) * TAU, x = c + Math.sin(a) * c * 0.58, y = c - Math.cos(a) * c * 0.58, turn = Math.cos(a); pen.fillStyle = '#F2E4C8'; pen.beginPath(); pen.arc(x, y, 21, 0, TAU); pen.fill(); pen.fillStyle = '#0C1430'; pen.beginPath(); pen.arc(x, y, 21, -Math.PI / 2, Math.PI / 2, k > 7); pen.ellipse(x, y, Math.abs(turn) * 21, 21, 0, Math.PI / 2, -Math.PI / 2, (turn > 0) === (k > 7)); pen.fill(); }
  pen.fillStyle = '#FFE8B0'; for (let k = 0; k < 160; k += 1) { const a = hash(k * 1.7) * TAU, q = Math.sqrt(hash(k * 3.1)) * c * 0.7; star(pen, c + Math.sin(a) * q, c - Math.cos(a) * q, 1.4 + 3 * hash(k * 7) ** 4, 4); }
  gallifreyan(pen, c, c, c * 0.4, '#E8BE70', 3);
}

// The globe's sky, figures strung along its belt and over its caps.
function celestial(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  for (const [q, tone] of [[0, '#0E1E48'], [0.5, '#1C4078'], [1, '#0E1E48']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#C89A50'; pen.lineWidth = 1; pen.globalAlpha = 0.6;
  for (let k = 0; k < 24; k += 1) { pen.beginPath(); pen.moveTo((k / 24) * w, 0); pen.lineTo((k / 24) * w, h); pen.stroke(); }
  for (let k = 1; k < 9; k += 1) { pen.beginPath(); pen.moveTo(0, (k / 9) * h); pen.lineTo(w, (k / 9) * h); pen.stroke(); }
  pen.globalAlpha = 1; pen.strokeStyle = '#E87A50'; pen.lineWidth = 2.5; pen.beginPath(); for (let k = 0; k <= 64; k += 1) pen.lineTo((k / 64) * w, h / 2 + Math.sin((k / 64) * TAU) * h * 0.13); pen.stroke();
  ['lion', 'scorpion', 'fish', 'crab', 'whale', 'ship', 'bull', 'hare'].forEach((name, k) => engrave(pen, name, ((k + 0.5) / 8) * w, h * (0.52 + (k % 2 ? 0.12 : -0.08)), 56, { ink: '#E8BE70', gold: '#FFF0C8', wash: 'rgba(232,190,112,0.28)', hatch: 0.5, join: true, fine: 1.2 }));
  ['swan', 'eagle', 'bear', 'serpent', 'lyre'].forEach((name, k) => engrave(pen, name, ((k + 0.3) / 5) * w, h * (k % 2 ? 0.8 : 0.23), 48, { ink: '#E8BE70', gold: '#FFF0C8', wash: 'rgba(232,190,112,0.22)', hatch: 0.4, fine: 1.2 }));
  pen.fillStyle = '#FFF0C8'; for (let k = 0; k < 420; k += 1) star(pen, hash(k * 3) * w, hash(k * 7) * h, 1 + 3.4 * hash(k * 5) ** 4, 4);
  for (let k = 0; k < 40; k += 1) { const x = hash(k * 3.7) * w, y = hash(k * 9.7) * h, r = 14 + hash(k) * 50, q = pen.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(90,60,20,0.2)'); q.addColorStop(1, 'rgba(90,60,20,0)'); pen.fillStyle = q; pen.fillRect(x - r, y - r, r * 2, r * 2); }
}

// Eight worlds' skins, four to a row.
function planets(pen, w, h) {
  const s = w / 4, tones = [['#8A7A6A', '#5A4C40'], ['#E8C890', '#B88A4A'], ['#2E6AA8', '#4A8A4A'], ['#C0522A', '#7A2E18'], ['#D8A878', '#8A5030'], ['#E6D09A', '#B8965A'], ['#4AA0B8', '#1E5A88'], ['#D06A38', '#5A8A78']];
  tones.forEach(([base, dark], k) => {
    const x = (k % 4) * s, y = Math.floor(k / 4) * s;
    pen.save(); pen.beginPath(); pen.rect(x, y, s, s); pen.clip();
    pen.fillStyle = base; pen.fillRect(x, y, s, s);
    if (k === 0 || k === 3) for (let j = 0; j < 70; j += 1) { const cx = x + hash(j * 3 + k) * s, cy = y + hash(j * 7 + k) * s, r = 3 + hash(j * 5) ** 3 * 26; pen.fillStyle = dark; pen.globalAlpha = 0.35; pen.beginPath(); pen.arc(cx, cy, r, 0, TAU); pen.fill(); pen.globalAlpha = 0.3; pen.strokeStyle = '#FFE8C8'; pen.lineWidth = 1.5; pen.beginPath(); pen.arc(cx, cy, r, 2.4, 5.2); pen.stroke(); }
    else if (k === 2) { pen.globalAlpha = 0.9; for (let j = 0; j < 34; j += 1) { pen.fillStyle = j % 3 ? dark : '#A89858'; const cx = x + (0.2 + 0.3 * Math.floor(hash(j) * 3)) * s + (hash(j * 3) - 0.5) * 60, cy = y + s * (0.25 + hash(j * 5) * 0.5); pen.beginPath(); pen.ellipse(cx, cy, 6 + hash(j * 7) * 20, 5 + hash(j * 9) * 14, hash(j) * 3, 0, TAU); pen.fill(); } pen.fillStyle = 'rgba(255,255,255,0.7)'; pen.fillRect(x, y, s, 22); pen.fillRect(x, y + s - 18, s, 18); for (let j = 0; j < 30; j += 1) { pen.globalAlpha = 0.3; pen.beginPath(); pen.ellipse(x + hash(j * 11) * s, y + hash(j * 13) * s, 10 + hash(j) * 40, 3 + hash(j * 3) * 6, 0.2, 0, TAU); pen.fill(); } }
    else for (let j = 0; j < 40; j += 1) { pen.globalAlpha = 0.14 + hash(j * 3 + k) * 0.3; pen.fillStyle = j % 3 === 0 ? '#FFF2DC' : dark; const yy = y + hash(j * 7 + k) * s, tall = 3 + hash(j * 5) * 16; pen.beginPath(); pen.moveTo(x, yy); for (let q = 0; q <= 16; q += 1) pen.lineTo(x + (q / 16) * s, yy + Math.sin((q / 16) * TAU * 2 + j) * 4); for (let q = 16; q >= 0; q -= 1) pen.lineTo(x + (q / 16) * s, yy + tall + Math.sin((q / 16) * TAU * 2 + j) * 4); pen.fill(); }
    if (k === 4) { pen.globalAlpha = 0.9; pen.fillStyle = '#A83A1E'; pen.beginPath(); pen.ellipse(x + s * 0.6, y + s * 0.64, 24, 14, 0, 0, TAU); pen.fill(); pen.strokeStyle = '#F0D0A0'; pen.lineWidth = 2; pen.stroke(); }
    pen.restore();
  });
}

// The chart on the desk, half of it inked, the rest in pencil.
function drafted(pen, w, h) {
  aged(pen, w, h, '#E6D8B4', 11);
  pen.strokeStyle = 'rgba(70,80,110,0.4)'; pen.lineWidth = 0.7;
  for (let k = 0; k < 24; k += 1) { pen.beginPath(); pen.moveTo((k / 24) * w, 0); pen.lineTo((k / 24) * w, h); pen.stroke(); if (k < 15) { pen.beginPath(); pen.moveTo(0, (k / 15) * h); pen.lineTo(w, (k / 15) * h); pen.stroke(); } }
  const x = w * 0.42, y = h * 0.52;
  rings(pen, x, y, [[h * 0.44, 1], [h * 0.3, 1], [h * 0.16, 1]]);
  pen.strokeStyle = INK; pen.lineWidth = 2.4; for (const r of [0.44, 0.415, 0.3]) { pen.beginPath(); pen.arc(x, y, h * r, 2.2, 5.1); pen.stroke(); }
  pen.lineWidth = 1; pen.save(); pen.beginPath(); pen.moveTo(x, y); pen.arc(x, y, h * 0.46, 2.2, 5.1); pen.clip(); ticks(pen, x, y, h * 0.415, h * 0.43, 180, 5, h * 0.44); pen.restore();
  engrave(pen, 'ship', x - h * 0.14, y - h * 0.08, h * 0.13, { ink: INK, gold: '#8A1E10', wash: 'rgba(60,100,150,0.3)', hatch: 0.6, join: true });
  engrave(pen, 'swan', x + h * 0.14, y + h * 0.12, h * 0.13, { ink: 'rgba(80,80,110,0.6)', gold: 'rgba(80,80,110,0.7)', hatch: 0 });
  gallifreyan(pen, w * 0.86, h * 0.26, h * 0.15, INK, 7);
  pen.fillStyle = INK; pen.font = 'italic 17px ' + SERIF; pen.textAlign = 'left';
  ['Not here any more?', 'moved — or taken', '27, always 27', 'ask Donna'].forEach((line, k) => pen.fillText(line, w * 0.76, h * 0.56 + k * 27));
  pen.strokeStyle = '#A02A1A'; pen.lineWidth = 2; pen.beginPath(); pen.ellipse(w * 0.83, h * 0.615, 74, 15, -0.03, 0, TAU); pen.stroke();
  pen.strokeStyle = 'rgba(110,60,20,0.35)'; pen.lineWidth = 6; pen.beginPath(); pen.arc(w * 0.9, h * 0.88, 34, 0.4, 5.6); pen.stroke();
}

// Six single sheets: a figure each on its grid, with a name and a scale.
function folios(pen, w, whole) {
  const W = w / 3, h = whole / 2;
  [['swan', 'Cygnvs', '#D8E0DC'], ['whale', 'Cetvs', '#E8D2A0'], ['scorpion', 'Scorpivs', '#E2D4B4'], ['ship', 'Argo', '#E6D6AC'], ['lion', 'Leo', '#DCC28A'], ['bear', 'Vrsa', '#D4DAD6']].forEach(([name, word, base], n) => {
    const k = n % 3;
    pen.save();
    pen.beginPath(); pen.rect(k * W, n < 3 ? 0 : h, W, h); pen.clip();
    pen.translate(k * W, n < 3 ? 0 : h);
    aged(pen, W, h, base, n * 9 + 2);
    pen.strokeStyle = pen.fillStyle = INK;
    pen.lineWidth = 2.5; pen.strokeRect(14, 14, W - 28, h - 28); pen.lineWidth = 0.8; pen.strokeRect(20, 20, W - 40, h - 40);
    pen.save(); pen.beginPath(); pen.rect(20, 20, W - 40, h - 84); pen.clip();
    pen.globalAlpha = 0.45;
    for (let j = 0; j < 8; j += 1) { rings(pen, W * (k === 1 ? 1.2 : -0.1), -90, [[150 + j * 66, 0.9]]); pen.beginPath(); pen.moveTo(W * (k === 1 ? 1.2 : -0.1), -90); pen.lineTo((j / 7) * W * 2 - W * 0.4, h + 60); pen.stroke(); }
    pen.globalAlpha = 1;
    engrave(pen, name, W / 2, h * 0.45, W * 0.37, { ink: INK, gold: '#8A1E10', wash: ['rgba(60,100,150,0.3)', 'rgba(50,110,110,0.3)', 'rgba(180,70,40,0.3)'][k], hatch: 0.65, join: true, turn: [0.3, -0.12, 0.1][k] });
    for (let j = 0; j < 60; j += 1) star(pen, 24 + hash(j * 3 + k) * (W - 48), 24 + hash(j * 7 + k) * (h - 100), 1.5 + 3.5 * hash(j * 5 + k) ** 4, 5);
    pen.restore();
    pen.beginPath(); pen.moveTo(20, h - 64); pen.lineTo(W - 20, h - 64); pen.stroke();
    pen.textAlign = 'center'; pen.font = '700 24px ' + SERIF; pen.fillText(word, W / 2, h - 38);
    for (let j = 0; j < 20; j += 1) if (j % 2) pen.fillRect(W * 0.2 + (j / 20) * W * 0.6, h - 31, (W * 0.6) / 20, 4);
    pen.restore();
  });
}

// The roller charts by the door: a night-blue strip of sky with a white grid, spectra and tables.
function scroll(pen, w, h, which) {
  const g = pen.createLinearGradient(0, 0, 0, h);
  for (const [q, tone] of which ? [[0, '#3A1830'], [0.5, '#5A2444'], [1, '#2C1226']] : [[0, '#16326A'], [0.5, '#1E4484'], [1, '#122A5C']]) g.addColorStop(q, tone);
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = pen.fillStyle = '#E4ECF4';
  pen.lineWidth = 2.5; pen.strokeRect(12, 12, w - 24, h - 24);
  pen.globalAlpha = 0.35; pen.lineWidth = 0.8;
  for (let k = 1; k < 12; k += 1) { pen.beginPath(); pen.moveTo(12, 12 + k * ((h - 24) / 12)); pen.lineTo(w - 12, 12 + k * ((h - 24) / 12)); pen.stroke(); }
  for (let k = 1; k < 6; k += 1) { pen.beginPath(); pen.moveTo(12 + k * ((w - 24) / 6), 12); pen.lineTo(12 + k * ((w - 24) / 6), h - 12); pen.stroke(); }
  pen.globalAlpha = 1;
  const x = w / 2, y = h * 0.27;
  rings(pen, x, y, [[128, 2], [120, 0.8], [78, 1], [30, 1]]);
  ticks(pen, x, y, 120, 124, 120, 10, 128);
  engrave(pen, which ? 'serpent' : 'ship', x, y, 74, { ink: '#E4ECF4', gold: '#FFD98A', wash: 'rgba(220,235,250,0.14)', hatch: 0.3, join: true, fine: 1.2 });
  for (let k = 0; k < 150; k += 1) star(pen, 16 + hash(k * 3) * (w - 32), 16 + hash(k * 7) * (h - 32), 1.2 + 4 * hash(k * 5) ** 5, 5);
  if (which) {
    // A moon's faces through its month.
    for (let k = 0; k < 12; k += 1) {
      const mx = 66 + (k % 4) * ((w - 132) / 3), my = h * 0.565 + Math.floor(k / 4) * 62, turn = Math.cos((k / 12) * TAU);
      pen.fillStyle = '#F2E4C8'; pen.beginPath(); pen.arc(mx, my, 23, 0, TAU); pen.fill();
      pen.fillStyle = '#1E0C1C'; pen.beginPath(); pen.arc(mx, my, 23, -Math.PI / 2, Math.PI / 2, k > 5); pen.ellipse(mx, my, Math.abs(turn) * 23, 23, 0, Math.PI / 2, -Math.PI / 2, (turn > 0) === (k > 5)); pen.fill();
      pen.strokeStyle = '#E4ECF4'; pen.lineWidth = 1.2; rings(pen, mx, my, [[23.5, 1.2]]);
    }
  } else for (let k = 0; k < 5; k += 1) {
    const yy = h * 0.52 + k * 32, bar1 = pen.createLinearGradient(40, 0, w - 40, 0);
    ['#5A2A9A', '#2A5AD0', '#2AA890', '#C8C040', '#D87A2A', '#A82A20'].forEach((tone, j) => bar1.addColorStop(j / 5, tone));
    pen.globalAlpha = 0.85; pen.fillStyle = bar1; pen.fillRect(40, yy, w - 80, 18); pen.globalAlpha = 1;
    pen.fillStyle = '#0A1430'; for (let j = 0; j < 16; j += 1) pen.fillRect(44 + hash(j * 3 + k * 17) * (w - 92), yy, 1 + hash(j + k) * 3, 18);
  }
  pen.fillStyle = '#E4ECF4';
  pen.font = '600 20px ' + SERIF; pen.textAlign = 'center'; pen.fillText(which ? 'LVNATIONES' : 'SPECTRA', x, h * 0.505);
  pen.font = 'italic 12.5px ' + SERIF; pen.globalAlpha = 0.85;
  const lines = ['Stella quæque suam lvcem scribit, et qvi legit', 'novit vnde venerit et qvando moritvra sit.', 'In linea nigra latet qvod abest: ferrvm,', 'calx, natrivm, et ignotvm qvoddam metallvm', 'Gallifreiæ solivs, semel tantvm visvm.', 'Colores vetervm solivm ad rvbrvm cadvnt,', 'ivniorvm ad cærvlevm; nostræ navis nvllvs.', 'Mensvræ svmptæ per annos nongentos.'];
  for (let k = 0; k < 8; k += 1) pen.fillText(lines[(k + which * 3) % 8], x, h * (which ? 0.815 : 0.775) + k * 14.5);
  pen.globalAlpha = 1;
}

// The rug: rings of figures in gold and ivory on night blue, a border of stars.
function carpet(pen, w) {
  const c = w / 2;
  pen.fillStyle = '#0E1836'; pen.fillRect(0, 0, w, w);
  const band = (r0, r1, tone) => { pen.fillStyle = tone; pen.beginPath(); pen.arc(c, c, c * r1, 0, TAU); pen.arc(c, c, c * r0, 0, TAU, true); pen.fill(); };
  band(0.93, 1, '#6A2A24'); band(0.8, 0.93, '#1C3A66'); band(0.55, 0.8, '#101E48'); band(0, 0.55, '#5A2420');
  pen.strokeStyle = '#D0A45C';
  rings(pen, c, c, [[c * 0.985, 5], [c * 0.93, 4], [c * 0.8, 4], [c * 0.55, 4], [c * 0.53, 1.5], [c * 0.82, 1.5]]);
  pen.fillStyle = '#D8B878';
  for (let k = 0; k < 40; k += 1) { const a = (k / 40) * TAU; if (k % 2) star(pen, c + Math.sin(a) * c * 0.865, c - Math.cos(a) * c * 0.865, 19, 8, a); else { pen.beginPath(); pen.arc(c + Math.sin(a) * c * 0.865, c - Math.cos(a) * c * 0.865, 7, 0, TAU); pen.fill(); } }
  for (let k = 0; k < 90; k += 1) { const a = (k / 90) * TAU; pen.fillRect(c + Math.sin(a) * c * 0.957 - 3, c - Math.cos(a) * c * 0.957 - 3, 6, 6); }
  ['fish', 'swan', 'crab', 'eagle', 'hare', 'scorpion', 'whale', 'lion', 'ship', 'bull'].forEach((name, k) => { const a = (k / 10) * TAU; engrave(pen, name, c + Math.sin(a) * c * 0.675, c - Math.cos(a) * c * 0.675, c * 0.115, { turn: a, ink: '#E0B868', gold: '#F4E4BC', wash: 'rgba(224,184,104,0.2)', hatch: 0.4, fine: 1.6 }); });
  // The weave, and years of feet.
  for (let k = 0; k < w; k += 3) { pen.fillStyle = k % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,240,210,0.05)'; pen.fillRect(0, k, w, 1.5); pen.fillRect(k, 0, 1, w); }
  for (let k = 0; k < 60; k += 1) { const a = hash(k) * TAU, r = (0.6 + hash(k * 3) * 0.4) * c, q = 30 + hash(k * 7) * 90, x = c + Math.sin(a) * r, y = c - Math.cos(a) * r, g = pen.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, k % 2 ? 'rgba(190,170,140,0.1)' : 'rgba(6,4,8,0.2)'); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - q, y - q, q * 2, q * 2); }
}

// The lit chart: a deep blue-green glass with everything on it in light, twenty-seven worlds hung in
// its middle in one pattern.
function litChart(pen, w) {
  const c = w / 2;
  const g = pen.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, '#1C7C96'); g.addColorStop(0.35, '#0E4C6C'); g.addColorStop(0.8, '#082C4C'); g.addColorStop(1, '#0C4660');
  pen.fillStyle = g; pen.fillRect(0, 0, w, w);
  for (let k = 0; k < 240; k += 1) { const a = hash(k * 1.7) * TAU, r = Math.sqrt(hash(k * 2.3)) * c, q = 16 + hash(k * 5) * 70, x = c + Math.sin(a) * r, y = c + Math.cos(a) * r, s = pen.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, ['rgba(60,190,220,0.12)', 'rgba(150,90,220,0.12)', 'rgba(4,14,34,0.22)'][k % 3]); s.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = s; pen.fillRect(x - q, y - q, q * 2, q * 2); }
  const lit = '#A8F0FF';
  pen.strokeStyle = pen.fillStyle = lit;
  pen.shadowColor = '#3AC8F0'; pen.shadowBlur = 7;
  rings(pen, c, c, [[c * 0.985, 4], [c * 0.93, 1.4], [c * 0.72, 1.4], [c * 0.46, 1.4]]);
  pen.lineWidth = 1.2; ticks(pen, c, c, c * 0.93, c * 0.945, 360, 10, c * 0.97);
  pen.shadowBlur = 0;
  pen.globalAlpha = 0.35;
  for (let k = 0; k < 24; k += 1) { const a = (k / 24) * TAU; pen.beginPath(); pen.moveTo(c + Math.sin(a) * c * 0.46, c - Math.cos(a) * c * 0.46); pen.lineTo(c + Math.sin(a) * c * 0.93, c - Math.cos(a) * c * 0.93); pen.stroke(); }
  pen.globalAlpha = 1;
  for (let k = 0; k < 24; k += 1) around(pen, String(k), c, c, c * 0.905, (k / 24) * TAU, '600 21px ' + SERIF, '#C8F6FF', true);
  ['swan', 'bear', 'crown', 'serpent', 'eagle', 'lyre', 'whale', 'ship', 'goblet', 'lion'].forEach((name, k) => { const a = (k / 10) * TAU; engrave(pen, name, c + Math.sin(a) * c * 0.585, c - Math.cos(a) * c * 0.585, c * 0.105, { turn: a, ink: '#7ADCF4', gold: '#FFFFFF', wash: 'rgba(120,220,255,0.12)', hatch: 0, join: true, fine: 1.3 }); });
  pen.fillStyle = '#FFFFFF';
  for (let k = 0; k < 420; k += 1) { const a = hash(k * 3.3) * TAU, r = Math.sqrt(hash(k * 7.1)) * c * 0.92; pen.globalAlpha = 0.4 + 0.6 * hash(k); star(pen, c + Math.sin(a) * r, c - Math.cos(a) * r, 1.2 + 3.6 * hash(k * 9) ** 4, 4); }
  pen.globalAlpha = 1;
  // The bright paths and the worlds.
  pen.strokeStyle = '#FFD890'; pen.lineWidth = 2; pen.shadowColor = '#FFB040'; pen.shadowBlur = 8;
  pen.beginPath(); pen.ellipse(c * 1.06, c * 0.94, c * 0.84, c * 0.55, 0.5, 0, TAU); pen.stroke();
  const tones = ['#FFC88A', '#8AD8FF', '#FF9A6A', '#C8FFD0', '#E0C0FF', '#FFF0C0'];
  for (let k = 0; k < 27; k += 1) {
    const ringNo = k === 0 ? 0 : k < 9 ? 1 : 2, n = ringNo === 1 ? 8 : 18, a = ringNo ? ((k - (ringNo === 1 ? 1 : 9)) / n) * TAU + ringNo * 0.3 : 0, r = ringNo * c * 0.19, s = (k === 0 ? 24 : 8 + hash(k * 3) * 9);
    const x = c + Math.sin(a) * r, y = c - Math.cos(a) * r * 0.92, q = pen.createRadialGradient(x - s * 0.35, y - s * 0.35, 0, x, y, s);
    q.addColorStop(0, '#FFFFFF'); q.addColorStop(0.4, tones[k % 6]); q.addColorStop(1, 'rgba(20,60,90,0.9)');
    pen.shadowColor = tones[k % 6]; pen.shadowBlur = 14;
    pen.fillStyle = q; pen.beginPath(); pen.arc(x, y, s, 0, TAU); pen.fill();
  }
  pen.shadowBlur = 0;
}
