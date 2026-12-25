// The bench the small finds are made on: the light they carry with them, their metals, glass, wood and
// cloth, the shapes they are cut from, the clockwork that moves them and the sounds they make. A find
// lies wherever its room happens to be lit, so each mirrors a small studio of warm lamps of its own and
// reads as well in a dark corridor as on a lamplit table. Used by the finds in this folder only.
import { THREE, canvasTex, basic } from '../../../../storyboard/rig.js';
import { skinned, dataTex, reliefOf, drawWalnut, drawBronze, drawHide, drawLinen, sheet, turned, bead, block, bar, plump, join, crew, hash } from '../props/bedroom-kit.js';
import { gallifreyan, ring, disc, FACE, TAU } from '../kit.js';
import { LOW } from '../areas/glowing.js';

export { THREE, canvasTex, basic, dataTex, reliefOf, sheet, turned, bead, block, bar, plump, join, crew, hash, gallifreyan, ring, disc, FACE, TAU, LOW };

// The next of a run of numbers from 0 to 1 that seem to come by chance, the same run every time.
let drawnSoFar = 0;
export const chance = () => hash((drawnSoFar += 1) * 1.618);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (p) => p * p * (3 - 2 * p);
export const bump = (p) => Math.sin(clamp(p) * Math.PI);
export const out = (p) => 1 - (1 - p) ** 3;                                   // quick away, slow to land
export const back = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;       // a little past, and home
export const bounce = (p) => { const n = 7.5625; return p < 1 / 2.75 ? n * p * p : p < 2 / 2.75 ? n * (p - 1.5 / 2.75) ** 2 + 0.75 : p < 2.5 / 2.75 ? n * (p - 2.25 / 2.75) ** 2 + 0.9375 : n * (p - 2.625 / 2.75) ** 2 + 0.984375; };

///////////////
// Light
///////////////

// What every find mirrors: a big warm lamp high on the left, a small hot one beside it, a cool window
// behind on the right, a row of amber roundels low round the walls, on dark brown. Made once.
let studio = null;
export function around() {
  if (studio || LOW) return studio;
  const [w, h] = [256, 128];
  const data = new Uint16Array(w * h * 4);
  const spot = (lon, lat, a, b, wide, tall, edge) => {
    let d = lon - a;
    d = Math.atan2(Math.sin(d), Math.cos(d)) * Math.cos(lat);
    const k = Math.max(Math.abs(d) / wide, Math.abs(lat - b) / tall);
    return k < 1 ? 1 : Math.exp(-(((k - 1) / edge) ** 2));
  };
  for (let j = 0; j < h; j += 1) {
    const lat = ((j + 0.5) / h - 0.5) * Math.PI;
    for (let i = 0; i < w; i += 1) {
      const lon = ((i + 0.5) / w) * TAU;
      const up = 0.5 + lat / Math.PI;
      const rgb = [0.1 + 0.24 * up, 0.075 + 0.19 * up, 0.055 + 0.15 * up];
      const add = (k, r, g, b) => { rgb[0] += k * r; rgb[1] += k * g; rgb[2] += k * b; };
      add(spot(lon, lat, 2.2, 0.85, 0.42, 0.26, 0.35), 9, 6.8, 4.6);
      add(spot(lon, lat, 1.3, 0.55, 0.05, 0.2, 0.6), 14, 11, 8);
      add(spot(lon, lat, 5.2, 0.5, 0.2, 0.42, 0.3), 2.2, 3.0, 4.2);
      const u = (lon / TAU) * 14;
      add(Math.exp(-((Math.hypot((u - Math.round(u)) * 0.45, lat - 0.08) / 0.07) ** 2)), 3.4, 2.0, 0.9);
      rgb.forEach((v, c) => { data[(j * w + i) * 4 + c] = THREE.DataUtils.toHalfFloat(v); });
      data[(j * w + i) * 4 + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  studio = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  studio.mapping = THREE.EquirectangularReflectionMapping;
  studio.magFilter = studio.minFilter = THREE.LinearFilter;
  studio.needsUpdate = true;
  return studio;
}

// A material that carries its light with it. `shine` is how strongly it mirrors the studio.
export function carry(material, shine = 1) {
  if (LOW) {
    material.emissive?.copy(material.color).multiplyScalar(0.35);
    if (material.map && material.emissive) { material.emissiveMap = material.map; material.emissive.set('#FFFFFF').multiplyScalar(0.3); }
    material.metalness = Math.min(material.metalness ?? 0, 0.25);
    return material;
  }
  material.envMap = around();
  material.envMapIntensity = shine;
  return material;
}

///////////////
// Materials
///////////////

const kept = new Map();
const once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
// Whether a material is one that several finds share.
export const shared = (material) => [...kept.values()].includes(material);

// A plain one: colour, how rough, how metal, and a picture if it has one.
export function mat(color, { rough = 0.55, metal = 0, map = null, relief = null, deep = 1, side = THREE.FrontSide, glow = null, power = 1, opacity, flat = false, shine = 1, tinted = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map, side, flatShading: flat, vertexColors: tinted });
  if (relief && !LOW) { m.normalMap = relief; m.normalScale.set(deep, deep); }
  if (opacity !== undefined) { m.transparent = true; m.opacity = opacity; }
  carry(m, shine);
  if (glow) { m.emissive.set(glow); m.emissiveIntensity = power; m.emissiveMap = null; }
  return m;
}
// Shared by every find that asks for the same one, so never change one of these: mat() makes your own.
export const metals = {
  brass: () => once('brass', () => worn('#C79A4E', 0.24, 0.95, 1)),
  oldBrass: () => once('oldBrass', () => worn('#8E6A34', 0.4, 0.9, 1.6)),
  silver: () => once('silver', () => worn('#D9DAD8', 0.2, 0.96, 0.8)),
  steel: () => once('steel', () => worn('#9A9FA4', 0.32, 0.92, 1.2)),
  copper: () => once('copper', () => worn('#C0714A', 0.28, 0.95, 1.2)),
  gold: () => once('gold', () => worn('#E8B44E', 0.16, 0.98, 0.5)),
  iron: () => once('iron', () => worn('#3A3632', 0.55, 0.8, 2)),
  pewter: () => once('pewter', () => worn('#7E7C78', 0.42, 0.9, 1.6)),
};
// Metal handled for years: cloudy tarnish and fine scratches in its gloss, a few in its face.
export function worn(color, rough, metal, wear = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  if (!LOW) {
    m.map = tile(canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#FFFFFF';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 60, 'rgba(88,58,26,', 0.09 * wear, 11);
      for (let k = 0; k < 50 * wear; k += 1) { pen.fillStyle = 'rgba(40,24,10,' + 0.2 * hash(k) + ')'; disc(pen, hash(k * 3.1) * w, hash(k * 5.7) * h, 0.6 + 1.6 * hash(k * 7.9)); }
    }));
    m.roughnessMap = tile(dataTex(256, 256, (pen, w, h) => {
      pen.fillStyle = 'rgb(0,150,255)';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 60, 'rgba(0,255,190,', 0.16 * wear, 11);
      for (let k = 0; k < 140; k += 1) scratch(pen, w, h, k, 'rgba(0,' + (hash(k) > 0.5 ? 235 : 70) + ',255,0.35)');
    }));
    m.metalnessMap = m.roughnessMap;
    m.roughness = Math.min(1, rough * 1.7);
  }
  return carry(m, 1.1);
}
const tile = (texture) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; return texture; };
export { tile as tiled };
// Soft stains that run off one side and on at the other. `ink` is 'rgba(r,g,b,' to be closed with a strength.
export function cloud(pen, w, h, count, ink, strength, seed = 0) {
  for (let k = 0; k < count; k += 1) {
    const [x, y, r] = [hash(k * 1.3 + seed) * w, hash(k * 2.9 + seed + 1) * h, (0.05 + 0.18 * hash(k * 4.7 + seed)) * w];
    for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
      g.addColorStop(0, ink + strength * (0.4 + 0.6 * hash(k + seed * 2)) + ')');
      g.addColorStop(1, ink + '0)');
      pen.fillStyle = g;
      pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    }
  }
}
export function scratch(pen, w, h, k, ink) {
  const [x, y, a, l] = [hash(k * 1.9) * w, hash(k * 4.3) * h, hash(k * 6.1) * TAU, (0.04 + 0.2 * hash(k * 8.7)) * w];
  pen.strokeStyle = ink;
  pen.lineWidth = 0.5 + hash(k * 2.7);
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
  pen.stroke();
}
const skin = (draw, o, color, shine = 1) => { const m = skinned(256, 256, draw, { ...o, color }); return carry(m, shine); };
export const stuffs = {
  walnut: () => once('walnut', () => skin(drawWalnut, { rough: 0.36, strength: 1.2, gloss: true, tile: 0.22 }, '#E8D8C8')),
  ebony: () => once('ebony', () => skin(drawWalnut, { rough: 0.3, strength: 1, gloss: true, tile: 0.2 }, '#4A3C36')),
  oak: () => once('oak', () => skin(drawWalnut, { rough: 0.6, strength: 1.6, tile: 0.25 }, '#FFE2B4')),
  hide: () => once('hide', () => skin(drawHide, { rough: 0.5, strength: 2, gloss: true, tile: 0.16 }, '#FFFFFF', 1.4)),
  tan: () => once('tan', () => skin(drawHide, { rough: 0.6, strength: 2, tile: 0.14 }, '#F8D0A0', 2)),
  linen: () => once('linen', () => skin(drawLinen, { rough: 0.95, strength: 1.4, side: THREE.DoubleSide, tile: 0.2 }, '#FFFFFF')),
  paper: () => once('paper', () => mat('#EFE6D0', { rough: 0.92, side: THREE.DoubleSide })),
};
// Wood, hide or bronze in a colour of your own: skins(drawWalnut, {...}).
export const skins = { walnut: drawWalnut, bronze: drawBronze, hide: drawHide, linen: drawLinen };
export const ownSkin = (draw, o, color) => skin(draw, o, color);

// Glass: clear where one looks straight through it, bright at its edges, with the lamps in it. Draw
// what is inside first; `body` is how much of its own colour it keeps in the middle.
export function glass(color = '#E8F2F4', { body = 0.08, edge = 0.75, rough = 0.03, side = THREE.FrontSide, shine = 1.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, transparent: true, depthWrite: false, side });
  carry(m, shine);
  if (LOW) { m.opacity = 0.3; return m; }
  const u = { value: new THREE.Vector2(body, edge) };
  m.userData.clear = u.value;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uClear = u;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uClear;').replace('#include <opaque_fragment>', `
      float seen = pow( 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 2.4 );
      diffuseColor.a = clamp( mix( uClear.x, uClear.y, seen ) + dot( reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3( 0.5 ) ), 0.0, 1.0 );
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'find-glass';
  return m;
}
// Lit from within, seen as it is.
export const lit = (color, power = 1, o = {}) => { const m = new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false, ...o }); m.color.multiplyScalar(power); return m; };

///////////////
// Shapes
///////////////

// Turned on the lathe with its curves rounded: the profile's points are joined by a smooth line, but
// for a point given a third value 1, which is a hard edge.
export function lathe(profile, sides = 40, fine = 4) {
  const points = [];
  const smooth = (from, to) => {
    const run = profile.slice(from, to + 1).map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
    if (run.length < 3) { points.push(...run); return; }
    points.push(...new THREE.SplineCurve(run).getPoints((run.length - 1) * fine).map((p) => { p.x = Math.max(0, p.x); return p; }));
  };
  let from = 0;
  const parts = [];
  for (let k = 1; k < profile.length; k += 1) if (profile[k][2] || k === profile.length - 1) {
    points.length = 0;
    smooth(from, k);
    parts.push(new THREE.LatheGeometry([...points], sides));
    from = k;
  }
  return parts.length === 1 ? parts[0] : join(parts);
}
// A flat shape given thickness, its edges bevelled; its face toward +z, its back at z = 0.
export function cut(shape, thick, bevel = 0.001, segs = 10) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-5, thick - bevel * 2), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: segs });
  return g.translate(0, 0, bevel);
}
export const shape = (points, holes = []) => {
  const s = Array.isArray(points) ? new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))) : points;
  for (const hole of holes) s.holes.push(hole);
  return s;
};
export const circle = (r, x = 0, y = 0) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
export function roundRect(w, h, r) {
  const s = new THREE.Shape();
  const [x, y] = [-w / 2, -h / 2];
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}
// A toothed wheel lying in the xy plane, `spokes` cut out of it.
export function gear(r, teeth, thick, { spokes = 0, hub = 0.25, tooth = 0.12, hole = 0.08 } = {}) {
  const points = [];
  for (let k = 0; k < teeth; k += 1) for (const [t, d] of [[0, 1 - tooth], [0.2, 1], [0.45, 1], [0.65, 1 - tooth]]) {
    const a = ((k + t) / teeth) * TAU;
    points.push([Math.cos(a) * r * d, Math.sin(a) * r * d]);
  }
  const holes = [circle(r * hole)];
  for (let k = 0; k < spokes; k += 1) {
    const [a0, a1] = [((k + 0.12) / spokes) * TAU, ((k + 0.88) / spokes) * TAU];
    const p = new THREE.Path();
    p.absarc(0, 0, r * (1 - tooth) * 0.84, a0, a1, false);
    p.absarc(0, 0, r * hub, a1 - 0.1, a0 + 0.1, true);
    p.closePath();
    holes.push(p);
  }
  return cut(shape(points, holes), thick, Math.min(thick * 0.2, r * 0.02), 8);
}
// One mesh under a parent.
export function put(parent, geometry, material, at = [0, 0, 0], turn = [0, 0, 0], size = 1) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at);
  m.rotation.set(...turn);
  if (Array.isArray(size)) m.scale.set(...size); else m.scale.setScalar(size);
  parent.add(m);
  return m;
}
export function group(parent, at = [0, 0, 0], turn = [0, 0, 0]) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.rotation.set(...turn);
  parent?.add(g);
  return g;
}

// The soft shade a small thing stands in, laid a hair over what it stands on. half [x, z].
export function shade(parent, x, z, strength = 0.6, at = [0, 0]) {
  const map = once('shade', () => canvasTex(128, 128, (pen, w) => {
    const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [t, a] of [[0, 1], [0.45, 0.82], [0.62, 0.42], [0.8, 0.14], [1, 0]]) g.addColorStop(t, 'rgba(10,5,2,' + a + ')');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, w);
  }));
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: strength, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = put(parent, new THREE.PlaneGeometry(x * 2.9, z * 2.9).rotateX(-Math.PI / 2), m, [at[0], 0.0012, at[1]]);
  mesh.renderOrder = -1;
  mesh.raycast = () => {};
  mesh.userData.shade = true;
  mesh.userData.unpointed = true;
  return mesh;
}
// A soft light: a sprite that glows, always facing the eye. Its strength is .material.opacity.
export function halo(parent, color, size, at = [0, 0, 0], opacity = 0) {
  const map = once('halo', () => canvasTex(128, 128, (pen, w) => {
    const g = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    for (const [t, a] of [[0, 1], [0.12, 0.62], [0.3, 0.26], [0.6, 0.07], [1, 0]]) g.addColorStop(t, 'rgba(255,255,255,' + a + ')');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, w);
  }));
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, fog: false, toneMapped: false }));
  s.scale.setScalar(size);
  s.position.set(...at);
  s.raycast = () => {};
  parent.add(s);
  return s;
}
// Motes: n small lights whose place, size and strength you set each frame with set(i, x, y, z, size, k).
export function motes(parent, n, color, { additive = true, soft = true } = {}) {
  const g = new THREE.BufferGeometry();
  const place = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const look = new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', place);
  g.setAttribute('look', look);
  const material = new THREE.ShaderMaterial({
    uniforms: { uInk: { value: new THREE.Color(color) }, uTall: { value: 900 } },
    vertexShader: 'attribute vec2 look; varying float k; uniform float uTall; void main() { k = look.y; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = look.y <= 0.0 ? 0.0 : clamp(look.x * uTall * projectionMatrix[1][1] * 0.5 / -p.z, 1.0, 256.0); }',
    fragmentShader: 'uniform vec3 uInk; varying float k; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = ' + (soft ? 'exp(-d * d * 4.0) - 0.018' : 'smoothstep(1.0, 0.75, d)') + '; if (a <= 0.0) discard; gl_FragColor = vec4(uInk, a * k); #include <colorspace_fragment>\n }',
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false,
  });
  material.fragmentShader = material.fragmentShader.replace('; #include', ';\n#include');
  const points = new THREE.Points(g, material);
  points.frustumCulled = false;
  points.raycast = () => {};
  points.onBeforeRender = (r) => { material.uniforms.uTall.value = r.domElement.height; };
  parent.add(points);
  return {
    points, color: material.uniforms.uInk.value,
    set(i, x, y, z, size, k) { place.setXYZ(i, x, y, z); look.setXY(i, size, k); },
    done() { place.needsUpdate = true; look.needsUpdate = true; },
    n,
  };
}

///////////////
// Clockwork
///////////////

// What a find does in its own time. go(seconds, (p) => ..., wait) plays a move after `wait` seconds, p
// from 0 to 1, always ending on exactly 1; at(wait, () => ...) does something once. tick(t) each frame.
// `busy` is so until the last of them is over.
export function clockwork() {
  let now = null;
  let moves = [];
  return {
    go(seconds, move, wait = 0) { moves.push({ from: (now ?? 0) + wait, seconds, move }); },
    at(wait, act) { moves.push({ from: (now ?? 0) + wait, seconds: 0, move: act }); },
    tick(t) {
      if (now === null) for (const m of moves) m.from += t;
      now = t;
      const due = moves;
      moves = [];
      const left = due.filter((m) => {
        if (t < m.from) return true;
        const p = m.seconds > 0 ? Math.min(1, (t - m.from) / m.seconds) : 1;
        m.move(p);
        return p < 1;
      });
      moves = [...left, ...moves];
    },
    get busy() { return moves.length > 0; },
    clear() { moves = []; },
  };
}
// A value that follows `to` on a spring: stiff is how fast, damp 1 stops dead, less swings past.
export function spring(value = 0, stiff = 12, damp = 0.5) {
  let speed = 0;
  return {
    value, to: value,
    push(v) { speed += v; },
    tick(dt) {
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
        const h = Math.min(left, 1 / 120);
        speed += ((this.to - this.value) * stiff * stiff - speed * 2 * damp * stiff) * h;
        this.value += speed * h;
      }
      return this.value;
    },
  };
}

///////////////
// Sound
///////////////

// Everything a find sounds like is made as it is heard, through the page's own sound and at the level
// the owner has picked there; with sound off, or none in the page, every call does nothing. Times are
// seconds from now, levels about 0.02 (a tick) to 0.2 (loud).
function desk() {
  const sound = globalThis.window?.herdrWorld?.sound;
  if (!sound || sound.level?.() === 'off') return null;
  const tap = sound.tap?.();
  return tap && tap.context.state === 'running' ? tap : null;
}
function envelope(context, from, len, level, attack, into) {
  const g = context.createGain();
  g.gain.setValueAtTime(0.0001, from);
  g.gain.linearRampToValueAtTime(level, from + Math.min(attack, len * 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, from + len);
  g.connect(into);
  return g;
}
let hiss = null;
export const sounds = {
  // One note: from f to `to`, of a wave, len long, `vib` [times a second, by how many hertz].
  tone(f, { at = 0, to = f, len = 0.3, level = 0.08, wave = 'sine', attack = 0.005, vib = null, band = 0, q = 1 } = {}) {
    const tap = desk();
    if (!tap) return;
    const { context, master } = tap;
    const from = context.currentTime + at;
    let into = master;
    if (band) { into = context.createBiquadFilter(); into.type = 'lowpass'; into.frequency.value = band; into.Q.value = q; into.connect(master); }
    const g = envelope(context, from, len, level, attack, into);
    const o = context.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f, from);
    if (to !== f) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), from + len);
    o.connect(g);
    o.start(from);
    o.stop(from + len + 0.02);
    if (vib) {
      const [v, by] = [context.createOscillator(), context.createGain()];
      v.frequency.value = vib[0];
      by.gain.value = vib[1];
      v.connect(by).connect(o.frequency);
      v.start(from);
      v.stop(from + len + 0.02);
    }
    o.onended = () => { g.disconnect(); if (into !== master) into.disconnect(); };
  },
  // Something struck: a note and the partials of what it is made of.
  struck(f, { at = 0, len = 1.2, level = 0.08, of = 'bell' } = {}) {
    const partials = { bell: [[1, 1, 1], [2.01, 0.5, 0.7], [2.76, 0.4, 0.5], [5.4, 0.22, 0.25], [8.9, 0.1, 0.12]], glass: [[1, 1, 1], [2.32, 0.35, 0.6], [4.25, 0.3, 0.35], [6.63, 0.12, 0.2]], wood: [[1, 1, 0.12], [2.7, 0.5, 0.06], [4.9, 0.3, 0.04]], comb: [[1, 1, 1], [3.9, 0.25, 0.18], [9.2, 0.12, 0.06]], tin: [[1, 0.8, 0.3], [1.51, 0.7, 0.24], [2.63, 0.6, 0.2], [3.87, 0.5, 0.14], [5.1, 0.3, 0.1]] }[of];
    for (const [k, l, d] of partials) sounds.tone(f * k, { at, len: Math.max(0.03, len * d), level: level * l, attack: 0.002 });
  },
  // Air: a burst or a rush of noise through a band that goes from f to `to`.
  air(f, { at = 0, to = f, len = 0.2, level = 0.08, q = 1.2, attack = 0.004, kind = 'bandpass' } = {}) {
    const tap = desk();
    if (!tap) return;
    const { context, master } = tap;
    if (hiss?.context !== context) {
      const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = chance() * 2 - 1;
      hiss = { context, buffer };
    }
    const from = context.currentTime + at;
    const g = envelope(context, from, len, level, attack, master);
    const band = context.createBiquadFilter();
    band.type = kind;
    band.Q.value = q;
    band.frequency.setValueAtTime(f, from);
    if (to !== f) band.frequency.exponentialRampToValueAtTime(Math.max(20, to), from + len);
    const n = context.createBufferSource();
    n.buffer = hiss.buffer;
    n.loop = true;
    n.connect(band).connect(g);
    n.start(from, chance());
    n.stop(from + len + 0.02);
    n.onended = () => g.disconnect();
  },
  click(at = 0, level = 0.05, f = 3200) { sounds.air(f, { at, len: 0.018, level, q: 3 }); sounds.tone(f * 0.4, { at, len: 0.02, level: level * 0.5 }); },
  thud(at = 0, level = 0.12, f = 90) { sounds.tone(f, { at, to: f * 0.5, len: 0.16, level }); sounds.air(400, { at, len: 0.06, level: level * 0.4, kind: 'lowpass' }); },
  // Clockwork winding or running: n ticks, `gap` apart, growing by `more` a tick.
  ratchet(n, gap = 0.05, { at = 0, level = 0.035, f = 2600, more = 1 } = {}) { for (let k = 0, t = at; k < n; k += 1, t += gap, gap *= more) sounds.click(t, level * (0.8 + 0.4 * hash(k)), f * (1 + 0.1 * (k % 2))); },
  // A tune in semitones over f, null a rest: 'comb' for a musical box, 'bell', 'glass'.
  tune(notes, step = 0.22, f = 880, { at = 0, level = 0.06, of = 'comb', len = 1.1 } = {}) { notes.forEach((n, k) => { if (n !== null) sounds.struck(f * 2 ** (n / 12), { at: at + k * step, len, level, of }); }); },
};

///////////////
// What is kept
///////////////

// Something a find remembers in this browser from one visit to the next.
export function keep(key, value) {
  const name = 'herdr-world:tardis:find:' + key;
  try {
    const store = globalThis.window?.localStorage;
    if (value !== undefined) store?.setItem(name, JSON.stringify(value));
    return JSON.parse(store?.getItem(name) ?? 'null');
  } catch {
    return null;                                    // kept for this visit only, by whoever asked
  }
}
