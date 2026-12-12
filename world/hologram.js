// A ship drawn as a projection of blue light, the way the podium shows the ship picked for a
// new space: faint inner surfaces, a bright rim where the hull turns away, bright edges,
// scanlines, a flicker and now and then a glitch, standing in a cone of light rising from
// the emitter. The same projection stands over the podium on the deck and on the sheet's
// stage elsewhere (podium.js). Everything is in units of the ship's longest side: the
// emitter is at the origin and the ship floats over it, turning about its own middle.
import { THREE } from '../storyboard/rig.js';
import { loadShip } from './ships/index.js';
import { traceShip } from './holotrace.js';

export const LIFT = 0.16;                           // how far over the emitter the ship floats, in ship lengths
const EMITTER = 0.16;                               // the emitter's radius
export const POOL = EMITTER * 2.6;                  // the radius of the emitter's pool of light
const DUST = 150;                                   // motes rising in the cone

// The uniforms every part of the projection shares: one clock, one flicker, one glitch.
export function holoClock() {
  return {
    uTime: { value: 0 },
    uFlicker: { value: 1 },
    uGlitch: { value: 0 },                          // how far the glitching band is thrown sideways
    uGlitchY: { value: 0.5 },                       // where it is, 0 the bottom of the ship to 1 its top
    uColor: { value: new THREE.Color('#2a7fff') },
    uRim: { value: new THREE.Color('#9fdcff') },
  };
}

const glitchVertex = /* glsl */ `
  uniform float uTime, uGlitch, uGlitchY, uHeight;
  varying float vH;
  vec3 glitched(vec3 p) {
    float h = p.y / uHeight;
    float band = smoothstep(0.07, 0.0, abs(h - uGlitchY));
    p.x += band * uGlitch * 0.05;
    p.z += band * uGlitch * 0.02;
    vH = h;
    return p;
  }
`;

const scanFragment = /* glsl */ `
  uniform float uTime, uFlicker, uReveal, uFade, uThin, uStrength;
  uniform vec3 uColor, uRim;
  varying float vH;
  float scan() {
    return 0.62 + 0.38 * sin(gl_FragCoord.y * 1.3 - uTime * 7.0);
  }
  float sweep() {
    float at = fract(vH * 0.45 - uTime * 0.16);
    return exp(-pow((at - 0.5) * 10.0, 2.0));
  }
  float front() {
    return uReveal < 0.999 ? smoothstep(0.05, 0.0, abs(uReveal - vH)) : 0.0;
  }
`;

function shellMaterial(clock, own) {
  return new THREE.ShaderMaterial({
    uniforms: { ...clock, ...own },
    vertexShader: /* glsl */ `
      ${glitchVertex}
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vec4 at = modelViewMatrix * vec4(glitched(position), 1.0);
        vView = -at.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * at;
      }
    `,
    fragmentShader: /* glsl */ `
      ${scanFragment}
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        if (vH > uReveal + 0.002) discard;
        float facing = abs(dot(normalize(vNormal), normalize(vView)));
        float rim = pow(1.0 - facing, 2.4);
        float inner = gl_FrontFacing ? 1.0 : 0.45;
        float a = (0.016 + uThin * 0.05 + rim * (0.2 + uThin * 0.16)) * inner * scan() + sweep() * 0.03 + front() * 0.7;
        a *= uFlicker * uFade;
        gl_FragColor = vec4(mix(uColor, uRim, rim), a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

// The hull as depth only, drawn first: the edges and surfaces inside the ship (its rooms,
// ladders, furniture) and on its far side then fail the depth test, so the projection shows
// the outside of the ship as an eye would see it, not every line of it at once. Pushed back a
// little so the hull's own edges and skin, at the same depth, still pass.
function maskMaterial(clock, own) {
  return new THREE.ShaderMaterial({
    uniforms: { ...clock, ...own },
    vertexShader: /* glsl */ `
      ${glitchVertex}
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(glitched(position), 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uReveal, uFade;
      varying float vH;
      void main() {
        if (vH > uReveal + 0.002 || uFade < 0.5) discard;
        gl_FragColor = vec4(0.0);
      }
    `,
    colorWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 4,
  });
}

function edgeMaterial(clock, own, hidden = false) {
  return new THREE.ShaderMaterial({
    uniforms: { ...clock, ...own, uStrength: { value: hidden ? 0.07 : 1 } },
    vertexShader: /* glsl */ `
      ${glitchVertex}
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(glitched(position), 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      ${scanFragment}
      void main() {
        if (vH > uReveal + 0.002) discard;
        float a = (0.4 + uThin * 0.3) * (0.68 + 0.32 * scan()) + sweep() * 0.2 + front() * 0.8;
        gl_FragColor = vec4(mix(uColor, uRim, 0.55), a * uFlicker * uFade * uStrength);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthFunc: hidden ? THREE.GreaterDepth : THREE.LessEqualDepth,
    blending: THREE.AdditiveBlending,
  });
}

// A ship's trace, as holotrace.js gives it, made into what the projection draws: one
// geometry of its surfaces, one of its edges, its box in ship lengths, and the way from
// the ship's own metres to those lengths.
export function shapeOf(data) {
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.BufferAttribute(data.faces, 3));
  shell.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  const edges = new THREE.BufferGeometry();
  edges.setAttribute('position', new THREE.BufferAttribute(data.lines, 3));
  const fit = new THREE.Matrix4().fromArray(data.fit);
  const toUnit = (p) => new THREE.Vector3(...p).applyMatrix4(fit);
  const box = { min: toUnit(data.min), max: toUnit(data.max) };
  const height = box.max.y - box.min.y;
  const reach = Math.max(...[[box.min.x, box.min.z], [box.max.x, box.min.z], [box.min.x, box.max.z], [box.max.x, box.max.z]].map(([x, z]) => Math.hypot(x, z)));
  // Up to 600 of its corners, for working out its outline on screen as it turns.
  const every = Math.max(1, Math.ceil(data.faces.length / 3 / 600));
  const points = [];
  for (let i = 0; i < data.faces.length; i += 3 * every) points.push(new THREE.Vector3(data.faces[i], data.faces[i + 1], data.faces[i + 2]));
  return { shell, edges, box, height, reach, points, toUnit, facts: data.facts, sizes: data.sizes, triangles: data.faces.length / 9 };
}

// How flat a ship is, 0 for one a third as tall as it is long or taller, up to 1 for one a
// fifth as tall or flatter. A flat hull shows the projector little but its top and edges, so
// its surfaces and edges are drawn that much brighter to stand out as well as the others.
export function thinness(height) {
  const t = Math.min(1, Math.max(0, (height - 0.2) / 0.13));
  return 1 - t * t * (3 - 2 * t);
}

// The emitter's pool of light, the cone rising from it, and the motes drifting up in it.
function buildBeam(clock) {
  const beam = new THREE.Group();
  const own = { uTop: { value: 0.3 }, uHigh: { value: LIFT + 0.1 } };
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { ...clock, ...own },
    vertexShader: /* glsl */ `
      uniform float uTop, uHigh;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        vUv = uv;
        vec3 p = position;
        float r = mix(${EMITTER.toFixed(3)}, uTop, p.y);
        p.xz *= r / max(0.0001, length(position.xz));
        p.y *= uHigh;
        vec4 at = modelViewMatrix * vec4(p, 1.0);
        vView = -at.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * at;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFlicker;
      uniform vec3 uColor, uRim;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vView;
      void main() {
        float side = 1.0 - abs(dot(normalize(vNormal), normalize(vView)));
        float a = vUv.x * 6.2831853;
        float rays = 0.55 + 0.25 * sin(a * 23.0 + uTime * 0.9) + 0.2 * sin(a * 9.0 - uTime * 1.7);
        float fall = pow(1.0 - vUv.y, 1.6);
        float scan = 0.75 + 0.25 * sin(gl_FragCoord.y * 1.3 - uTime * 7.0);
        float alpha = fall * rays * scan * (0.08 + side * 0.3) * uFlicker;
        gl_FragColor = vec4(mix(uColor, uRim, fall * 0.5), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  }));
  cone.frustumCulled = false;
  beam.add(cone);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(POOL, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: clock,
    vertexShader: /* glsl */ `
      varying vec2 vAt;
      void main() {
        vAt = position.xz / ${POOL.toFixed(3)};
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime, uFlicker;
      uniform vec3 uColor, uRim;
      varying vec2 vAt;
      void main() {
        float r = length(vAt);
        float glow = exp(-r * r * 9.0) * 0.65;
        float ring = smoothstep(0.035, 0.0, abs(r - 0.4)) * 0.8 + smoothstep(0.02, 0.0, abs(r - 0.62)) * 0.35 * (0.6 + 0.4 * sin(atan(vAt.y, vAt.x) * 6.0 + uTime));
        gl_FragColor = vec4(mix(uColor, uRim, glow), (glow + ring) * uFlicker * smoothstep(1.0, 0.8, r));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  pool.position.y = 0.002;
  beam.add(pool);

  const seeds = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i += 1) {
    seeds[i * 3] = Math.random();
    seeds[i * 3 + 1] = Math.random() * Math.PI * 2;
    seeds[i * 3 + 2] = Math.sqrt(Math.random());
  }
  const motes = new THREE.BufferGeometry();
  motes.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DUST * 3), 3));
  motes.setAttribute('seed', new THREE.BufferAttribute(seeds, 3));
  const dust = new THREE.Points(motes, new THREE.ShaderMaterial({
    uniforms: { ...clock, ...own, uSize: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uTop, uHigh, uSize;
      attribute vec3 seed;
      varying float vLife;
      void main() {
        float life = fract(seed.x + uTime * 0.06);
        float y = life * (uHigh + 0.25);
        float r = mix(${EMITTER.toFixed(3)}, uTop * 1.05, min(1.0, y / uHigh)) * seed.z;
        float a = seed.y + uTime * 0.12;
        vec4 at = modelViewMatrix * vec4(cos(a) * r, y, sin(a) * r, 1.0);
        vLife = life;
        gl_PointSize = uSize * 2.6 / -at.z;
        gl_Position = projectionMatrix * at;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uFlicker;
      uniform vec3 uRim;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * sin(vLife * 3.14159) * 0.55 * uFlicker;
        gl_FragColor = vec4(uRim, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  }));
  dust.frustumCulled = false;
  beam.add(dust);
  return { beam, own, dust };
}

// The projector: its beam, and the ships it shows. `show(id)` swaps the ship: the one shown
// fades while the new one is drawn up out of the beam from its keel. A ship is traced once,
// off the page's own thread (holoworker.js), so a pick never stalls a frame; until its
// trace is back the ship before it stays. `warm(ids)` traces ships ahead of being picked.
// `ready(id)` is called as each ship's trace arrives.
export function createProjector({ ready } = {}) {
  const clock = holoClock();
  const root = new THREE.Group();
  const spin = new THREE.Group();                   // turns, tips and zooms the ship about its middle; the beam stays put
  spin.position.y = LIFT;
  root.add(spin);
  const { beam, own, dust } = buildBeam(clock);
  root.add(beam);
  const traced = new Map();
  let current = null;                               // { id, trace, group, own, born }
  const leaving = [];
  let glitchAt = 2;
  let glitchEnd = 0;
  let dipAt = 1;

  const asked = new Set();
  let wanted = null;                                // the ship to show once its trace is back
  let clockNow = 0;
  let worker = null;
  try {
    worker = new Worker(new URL('./holoworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.error) {
        failed(data.id, data.error);
        return;
      }
      traced.set(data.id, shapeOf(data));
      arrived(data.id);
    };
    worker.onerror = () => {
      worker.terminate();
      worker = null;
      for (const id of asked) if (!traced.has(id)) traceHere(id);
    };
  } catch {
    worker = null;
  }
  function failed(id, error) {
    console.warn(`The preview of ${id} could not be drawn.`, error);
    if (wanted === id) swap(null, clockNow);
  }
  async function traceHere(id) {
    try {
      await loadShip(id);
      traced.set(id, shapeOf(traceShip(id)));
      arrived(id);
    } catch (error) {
      failed(id, error);
    }
  }
  function ask(id) {
    if (traced.has(id) || asked.has(id)) return;
    asked.add(id);
    if (worker) worker.postMessage({ id });
    else traceHere(id);
  }
  function arrived(id) {
    if (wanted === id) swap(id, clockNow);
    ready?.(id);
  }

  function instance(id, now) {
    const shape = traced.get(id);
    const mine = { uHeight: { value: Math.max(0.01, shape.height) }, uReveal: { value: 0 }, uFade: { value: 1 }, uThin: { value: thinness(shape.height) } };
    const group = new THREE.Group();
    const mask = new THREE.Mesh(shape.shell, maskMaterial(clock, mine));
    mask.renderOrder = -1;                          // before any of the light
    group.add(mask);
    group.add(new THREE.Mesh(shape.shell, shellMaterial(clock, mine)));
    group.add(new THREE.LineSegments(shape.edges, edgeMaterial(clock, mine)));
    group.add(new THREE.LineSegments(shape.edges, edgeMaterial(clock, mine, true)));  // the hidden edges, a faint ghost
    for (const child of group.children) child.frustumCulled = false;
    group.position.y = -shape.height / 2;
    spin.add(group);
    return { id, shape, group, own: mine, born: now };
  }

  function swap(id, now) {
    if ((current?.id ?? null) === id) return;
    if (current) leaving.push({ ...current, left: now });
    current = id ? instance(id, now) : null;
    if (current) {
      spin.position.y = LIFT + current.shape.height / 2;
      own.uTop.value = Math.min(0.62, current.shape.reach * 0.92);
      own.uHigh.value = LIFT + current.shape.height * 0.35;
    }
  }

  function drop(entry) {
    entry.group.removeFromParent();
    for (const child of entry.group.children) child.material.dispose();
  }

  return {
    root,
    spin,
    clock,
    dust,
    current: () => current,
    shape: (id) => traced.get(id) ?? null,
    show(id, now) {
      wanted = id;
      if (!id) {
        swap(null, now);
      } else if (traced.has(id)) {
        swap(id, now);
      } else {
        ask(id);
      }
    },
    warm(ids) {
      for (const id of ids) ask(id);
    },
    tick(now) {
      clockNow = now;
      clock.uTime.value = now;
      // Now and then the projection stutters: a band of it is thrown sideways for a moment.
      if (now > glitchAt) {
        glitchEnd = now + 0.09 + Math.random() * 0.16;
        glitchAt = now + 2.4 + Math.random() * 4.2;
        clock.uGlitchY.value = 0.1 + Math.random() * 0.8;
        clock.uGlitch.value = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.8);
      }
      if (now > glitchEnd) clock.uGlitch.value = 0;
      if (now > dipAt + 0.07) dipAt = now + 0.6 + Math.random() * 3.2;
      const dip = now > dipAt ? 0.62 + Math.random() * 0.2 : 1;
      clock.uFlicker.value = (0.93 + 0.05 * Math.sin(now * 23.0) * Math.sin(now * 7.3)) * (clock.uGlitch.value ? 0.8 : 1) * dip;
      if (current) current.own.uReveal.value = Math.min(1.05, (now - current.born) / 0.75);
      for (let i = leaving.length - 1; i >= 0; i -= 1) {
        const fade = 1 - (now - leaving[i].left) / 0.3;
        leaving[i].own.uFade.value = Math.max(0, fade);
        if (fade <= 0) drop(leaving.splice(i, 1)[0]);
      }
    },
    clear() {
      for (const entry of leaving.splice(0)) drop(entry);
      if (current) drop(current);
      current = null;
    },
  };
}
