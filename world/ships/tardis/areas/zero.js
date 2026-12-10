// The Doctor's bedroom, which is also the zero room: a round room of pale roundels, softly lit,
// under a low dome, lit from a slowly turning oculus of Gallifreyan script. It is dressed: a carved
// four-poster hung with embroidered drapes over an embroidered quilt and heaped cushions, a trunk at
// its foot, layered rugs, a velvet wingback with a side table and its lamp by a full bookcase, a
// writing desk under the brass-framed round window on a nebula, and framed pictures between the
// roundels. In the middle is the zero field, a ring of light in the floor where a few small things
// float and turn and never land. The doors slide apart as the owner comes to them. Its surfaces are
// worn and shaded with the ship kit's wear (storyboard/shipkit.js).
import { THREE, std, basic, canvasTex, glow } from '../../../../storyboard/rig.js';
import { wear, cheaperLamps, occlude, palette } from '../../../../storyboard/shipkit.js';
import { pools, LOW } from './glowing.js';
import { TAU, heap, gallifreyan } from '../kit.js';
import { LEVEL, ZERO, AREAS, BEDROOM, tollAt, ARCH } from '../plan.js';
import { outline, standing } from './corridors.js';
import { hash, bundle } from './wardrobe.js';

const [CX, CZ] = ZERO.at;
const R = ZERO.r;
const WALL = 4.0;                                   // the wall's height, where the dome starts
const DOME = 6.5;                                   // the radius of the dome's sphere
const BASE = LEVEL + WALL - Math.sqrt(DOME * DOME - R * R);
const RIM = Math.asin(R / DOME);                    // the dome's foot, as an angle from its top
const EYE = 0.2;                                    // the oculus, as an angle from the dome's top
const PLATE = 1.6;                                  // half the flat wall the doors are framed in, out to where the round wall meets it
const GAP = Math.asin(PLATE / R);                   // half the opening in the round wall the flat wall fills
// How high the opening in the wall goes: over the crown of the round-headed doorway it frames.
const LINTEL = ARCH.tall + 0.2;
const FIELD = 1.25;                                 // the zero field's radius
const at = (a, r, y) => [CX + r * Math.sin(a), y, CZ + r * Math.cos(a)];
const anchors = AREAS.find((entry) => entry.id === 'zero').anchors;
const SHIP = 'tardis-zero';                         // the wear's own fill and programs for this room (storyboard/wear)
const BOOKCASE = [1.95, 2.75];                      // the bookcase's reach round the wall, as angles

///////////////
// Surfaces
///////////////

// Pale wall with roundels in a honeycomb, one metre to the tile: the colour, and the soft light
// in the roundels' hollows.
function roundels() {
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#000000' : '#A88E78';
    pen.fillRect(0, 0, w, h);
    // Aged plaster: a mottle of warmer and darker patches.
    if (!lit) {
      for (let k = 0; k < 220; k += 1) {
        pen.fillStyle = `rgba(${k % 2 ? '70,44,30' : '190,150,110'},${0.05 + 0.05 * hash(k)})`;
        pen.beginPath();
        pen.arc(hash(k * 3.1) * w, hash(k * 5.7) * h, 6 + 18 * hash(k * 7.3), 0, TAU);
        pen.fill();
      }
    }
    const s = w / 2;
    // Each roundel is a dish let into the wall: a hard rim, and a crescent of shadow under its
    // upper lip.
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
      const disc = (r, dy = 0) => {
        pen.beginPath();
        pen.arc(x, y + dy, r, 0, TAU);
        pen.fill();
      };
      if (lit) {
        // The roundel's own glow: a small warm core in its dish, and only a soft fall-off on the
        // plaster just past its dark rim, so the wall between them reads as plaster.
        const halo = pen.createRadialGradient(x, y, s * 0.4, x, y, s * 0.62);
        halo.addColorStop(0, 'rgba(255,190,130,0.2)');
        halo.addColorStop(1, 'rgba(255,190,130,0)');
        pen.fillStyle = halo;
        disc(s * 0.62);
        pen.fillStyle = '#000000';
        disc(s * 0.4);
        const glow = pen.createRadialGradient(x, y - s * 0.02, 0, x, y, s * 0.3);
        glow.addColorStop(0, '#FFF2DC');
        glow.addColorStop(0.35, '#FFD08A');
        glow.addColorStop(0.75, '#C07434');
        glow.addColorStop(1, '#3A1A08');
        pen.fillStyle = glow;
        disc(s * 0.3);
        continue;
      }
      // Grime gathered under each rim.
      pen.fillStyle = 'rgba(50,30,18,0.4)';
      disc(s * 0.47, s * 0.05);
      // The dark bronze ring the roundel is sunk in, lit along its upper edge, shadowed below.
      pen.fillStyle = '#3A2414';
      disc(s * 0.42);
      pen.strokeStyle = '#9A7444';
      pen.lineWidth = s * 0.025;
      pen.beginPath();
      pen.arc(x, y, s * 0.4, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
      pen.strokeStyle = '#1E120A';
      pen.beginPath();
      pen.arc(x, y, s * 0.4, Math.PI * 0.1, Math.PI * 0.9);
      pen.stroke();
      pen.strokeStyle = '#6A4C2C';
      pen.lineWidth = s * 0.015;
      pen.beginPath();
      pen.arc(x, y, s * 0.33, 0, TAU);
      pen.stroke();
      // The dish inside it.
      const dish = pen.createRadialGradient(x, y + s * 0.02, 0, x, y + s * 0.04, s * 0.3);
      dish.addColorStop(0, '#F0E4D0');
      dish.addColorStop(0.7, '#C8A884');
      dish.addColorStop(1, '#6A4A30');
      pen.fillStyle = dish;
      disc(s * 0.3);
    }
  };
  const map = canvasTex(256, 256, draw(false));
  const glow = canvasTex(256, 256, draw(true));
  for (const texture of [map, glow]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  const wall = std('#FFF4EC', { rough: 0.8, flat: false, emissive: '#FFE0C4', ei: 1.5 });
  wall.map = map;
  wall.emissiveMap = glow;
  return wall;
}

// Polished stone flags, dark warm brown, laid in rings round the zero field with their joints
// running out from it, each flag its own shade, clouded and finely veined; rings of brass inlaid
// round the field and Gallifreyan circles inlaid in it.
function stone() {
  const texture = canvasTex(1024, 1024, (pen, w) => {
    const c = w / 2;
    const px = c / R;                               // pixels to the metre
    pen.fillStyle = '#5A3420';
    pen.fillRect(0, 0, w, w);
    const courses = [[0, FIELD + 0.36, 1], [FIELD + 0.36, 2.85, 9], [2.85, 3.95, 15], [3.95, R + 0.3, 21]];
    let k = 0;
    const joints = [];
    for (const [r0, r1, n] of courses) {
      const turn = hash(n * 3.3);
      for (let s = 0; s < n; s += 1, k += 1) {
        const a0 = ((s + turn) / n) * TAU;
        const a1 = ((s + 1 + turn) / n) * TAU;
        const tone = 0.82 + 0.3 * hash(k * 1.9);
        pen.fillStyle = `rgb(${Math.round(112 * tone)},${Math.round(74 * tone)},${Math.round(50 * tone)})`;
        pen.beginPath();
        pen.arc(c, c, r1 * px, a0, a1);
        pen.arc(c, c, r0 * px, a1, a0, true);
        pen.closePath();
        pen.fill();
        if (n > 1) joints.push([a0, r0, r1]);
      }
    }
    // Clouds in the stone, lighter and darker.
    for (let m = 0; m < 900; m += 1) {
      pen.fillStyle = `rgba(${m % 2 ? '50,26,14' : '170,110,70'},${0.04 + 0.05 * hash(m * 4.3)})`;
      pen.beginPath();
      pen.arc(hash(m * 1.7) * w, hash(m * 2.3) * w, 6 + 30 * hash(m * 3.1), 0, TAU);
      pen.fill();
    }
    // Its fine veins: short crooked dark lines all over.
    pen.lineWidth = 1;
    for (let m = 0; m < 3200; m += 1) {
      const [x, y] = [hash(m * 1.31) * w, hash(m * 2.77) * w];
      const a = hash(m * 3.9) * TAU;
      const l = 4 + 12 * hash(m * 5.1);
      pen.strokeStyle = `rgba(36,18,8,${0.08 + 0.12 * hash(m * 6.7)})`;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      pen.lineTo(x + Math.cos(a + 1.2) * l * 1.6, y + Math.sin(a + 1.2) * l * 1.6);
      pen.stroke();
    }
    // The joints, dark, each with a worn pale arris beside it.
    for (const [a, r0, r1] of joints) {
      for (const [color, width, off] of [['rgba(26,12,6,0.75)', 2.2, 0], ['rgba(220,160,110,0.14)', 1, 2]]) {
        pen.strokeStyle = color;
        pen.lineWidth = width;
        pen.beginPath();
        pen.moveTo(c + Math.cos(a) * r0 * px + off, c + Math.sin(a) * r0 * px + off);
        pen.lineTo(c + Math.cos(a) * r1 * px + off, c + Math.sin(a) * r1 * px + off);
        pen.stroke();
      }
    }
    for (const r of [2.85, 3.95]) {
      pen.strokeStyle = 'rgba(26,12,6,0.75)';
      pen.lineWidth = 2.2;
      pen.beginPath();
      pen.arc(c, c, r * px, 0, TAU);
      pen.stroke();
    }
    // Brass inlaid round the field: a broad band and two narrow ones.
    for (const [r, width] of [[FIELD + 0.08, 0.05], [FIELD + 0.2, 0.03], [FIELD + 0.33, 0.045]]) {
      pen.strokeStyle = '#7A4A22';
      pen.lineWidth = width * px;
      pen.beginPath();
      pen.arc(c, c, r * px, 0, TAU);
      pen.stroke();
      pen.strokeStyle = 'rgba(230,170,100,0.35)';
      pen.lineWidth = Math.max(1, width * px * 0.25);
      pen.beginPath();
      pen.arc(c, c, r * px - width * px * 0.2, 0, TAU);
      pen.stroke();
    }
    gallifreyan(pen, c, c, FIELD * px * 0.92, 'rgba(110,62,28,0.85)', 11);
  });
  const floor = std('#E0D0B8', { rough: 0.24, flat: false });
  floor.map = texture;
  return floor;
}

// The polish on the flags: the glowing roundels round the wall mirrored in them, each a soft gleam
// drawn out toward the eye; the lamps of `lamps` ([x, y, z, strength]) mirrored the same way; and
// the light through the round window lying on the floor before the desk, cool blue, crossed by the
// window's ring and bars. Worked out from where the eye's look, mirrored in the floor, meets the
// round wall, so each gleam lies under its own roundel. Added over the stone, not under the rugs;
// not at the lowest graphics level.
function sheen(room, lamps) {
  if (LOW) return [];
  const f = (value) => value.toFixed(3);
  const [bx, , bz] = anchors.bed.at;
  const by = at((BOOKCASE[0] + BOOKCASE[1]) / 2, 3.2, 0);
  const win = at(Math.PI, R - 0.04, LEVEL + 1.95);
  const high = LEVEL + 2.6;                         // the bookcase's top, past which its wall's roundels show
  const material = new THREE.ShaderMaterial({
    uniforms: { lamps: { value: lamps.map((l) => new THREE.Vector4(...l)) } },
    vertexShader: `
      varying vec3 seen;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        seen = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec4 lamps[${lamps.length}];
      varying vec3 seen;
      #define SHINE 0.85
      void main() {
        vec2 e = (seen.xz - vec2(${f(bx + 0.25)}, ${f(bz)})) / vec2(2.1, 1.75);
        if (dot(e, e) < 1.0) discard;
        if (length(seen.xz - vec2(${f(by[0])}, ${f(by[2])})) < 0.95) discard;
        vec3 v = normalize(cameraPosition - seen);
        vec3 r = vec3(-v.x, v.y, -v.z);
        vec2 o = seen.xz - vec2(${f(CX)}, ${f(CZ)});
        float a2 = max(dot(r.xz, r.xz), 1e-4);
        float b = dot(o, r.xz);
        float t = (-b + sqrt(max(0.0, b * b - a2 * (dot(o, o) - ${f(R * R)})))) / a2;
        vec3 hit = seen + r * t;
        float h = hit.y - ${f(LEVEL)};
        float ang = atan(hit.x - ${f(CX)}, hit.z - ${f(CZ)});
        vec2 q = vec2(ang / 6.28318 * 25.0, h / 1.25);
        float spread = 0.07 + 0.012 * t;
        vec2 g1 = q - floor(q + 0.5);
        vec2 g2 = q - floor(q) - 0.5;
        g1.y *= 0.6;
        g2.y *= 0.6;
        float lit = exp(-dot(g1, g1) / (spread * spread)) + exp(-dot(g2, g2) / (spread * spread));
        lit *= step(0.3, h) * step(h, 3.9);
        lit *= 1.0 - smoothstep(${f(GAP + 0.05)}, ${f(GAP - 0.05)}, abs(ang)) * smoothstep(${f(LINTEL + 0.1)}, ${f(LINTEL - 0.1)}, h);
        lit *= 1.0 - smoothstep(${f(BOOKCASE[0] - 0.12)}, ${f(BOOKCASE[0] + 0.05)}, ang) * smoothstep(${f(BOOKCASE[1] + 0.12)}, ${f(BOOKCASE[1] - 0.05)}, ang) * smoothstep(${f(high + 0.15)}, ${f(high - 0.15)}, hit.y);
        lit *= 0.5;
        vec2 across = normalize(vec2(-r.z, r.x));
        for (int i = 0; i < ${lamps.length}; i++) {
          vec3 l = normalize(lamps[i].xyz - seen);
          float side = dot(l.xz, across);
          float up = l.y - r.y;
          lit += lamps[i].w * exp(-side * side / 0.006) * exp(-up * up / 0.03);
        }
        float glance = 0.35 + 0.65 * pow(1.0 - v.y, 2.0);
        vec3 color = vec3(1.0, 0.66, 0.4) * lit * glance * SHINE;
        // The window's light: back along it from the floor to the window's plane.
        vec3 toward = normalize(vec3(-0.32, 0.9, -1.0));
        float s = (${f(win[2])} - seen.z) / toward.z;
        vec3 p = seen + toward * s;
        vec2 d = vec2(p.x - ${f(win[0])}, p.y - ${f(win[1])});
        float rho = length(d);
        float pane = smoothstep(0.86, 0.55, rho) * smoothstep(0.0, 0.3, s) * (0.75 + 0.25 * sin(d.x * 40.0 + d.y * 23.0) * sin(d.y * 37.0 - d.x * 11.0));
        pane *= 1.0 - 0.85 * smoothstep(0.025, 0.005, abs(rho - 0.62));
        float spoke = abs(fract(atan(d.y, d.x) / 1.5708) - 0.5) * 1.5708 * rho;
        pane *= 1.0 - 0.85 * step(0.6, rho) * smoothstep(0.03, 0.01, spoke);
        // Laid over the stone rather than added to it, so the patch reads cool and not lilac.
        float cool = pane * 0.3;
        color += vec3(0.12, 0.3, 0.75) * pane * 0.5;
        gl_FragColor = vec4(color, cool);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), material);
  mesh.position.set(CX, LEVEL + 0.004, CZ);
  mesh.renderOrder = 2;
  mesh.name = 'tardis-zero-sheen';
  room.add(mesh);
  return [mesh];
}

// The night outside the round window: stars, and a nebula across them.
function night() {
  return canvasTex(512, 512, (pen, w) => {
    pen.fillStyle = '#04040C';
    pen.fillRect(0, 0, w, w);
    for (const [x, y, r, color] of [[0.62, 0.4, 0.42, 'rgba(140, 60, 190, 0.6)'], [0.35, 0.62, 0.32, 'rgba(40, 100, 210, 0.55)'], [0.7, 0.55, 0.16, 'rgba(255, 150, 190, 0.45)'], [0.45, 0.45, 0.2, 'rgba(120, 160, 255, 0.35)'], [0.3, 0.3, 0.14, 'rgba(200, 90, 200, 0.35)']]) {
      const cloud = pen.createRadialGradient(x * w, y * w, 0, x * w, y * w, r * w);
      cloud.addColorStop(0, color);
      cloud.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pen.fillStyle = cloud;
      pen.fillRect(0, 0, w, w);
    }
    for (let i = 0; i < 420; i += 1) {
      const big = hash(i * 3.3) > 0.94;
      pen.fillStyle = `rgba(255, ${230 + Math.floor(hash(i) * 25)}, ${210 + Math.floor(hash(i * 2) * 45)}, ${0.35 + 0.65 * hash(i * 5.1)})`;
      pen.beginPath();
      pen.arc(hash(i * 7.7) * w, hash(i * 9.1) * w, big ? 2.2 : 0.5 + hash(i * 4.4), 0, TAU);
      pen.fill();
    }
  });
}

///////////////
// Shell
///////////////

// The round wall, facing in, in rows at `heights` above the floor, with uv in metres, leaving out
// the door's opening below LINTEL.
function drum(parent, material, heights) {
  const around = 64;
  const tiles = 25;
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  for (const h of heights) {
    for (let k = 0; k <= around; k += 1) {
      const a = (k / around) * TAU;
      position.push(...at(a, R, LEVEL + h));
      normal.push(-Math.sin(a), 0, -Math.cos(a));
      uv.push((k / around) * tiles, h / 1.25);
    }
  }
  for (let i = 0; i < heights.length - 1; i += 1) {
    for (let k = 0; k < around; k += 1) {
      const a = ((k + 0.5) / around) * TAU;
      if (heights[i] < LINTEL && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < GAP) continue;
      const p = i * (around + 1) + k;
      const q = p + around + 1;
      index.push(p, q, p + 1, p + 1, q, q + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  parent.add(new THREE.Mesh(geometry, material));
}

// The dome, its ribs, and the oculus at its top, which turns.
function dome(room, pile, mats) {
  const plaster = std('#FFFFFF', { rough: 0.9, flat: false, side: THREE.BackSide, emissive: '#3A2420', ei: 0.4 });
  plaster.map = canvasTex(LOW ? 16 : 512, LOW ? 128 : 256, (pen, w, h) => {
    const fall = pen.createLinearGradient(0, 0, 0, h);
    fall.addColorStop(0, '#40322E');
    fall.addColorStop(0.6, '#806660');
    fall.addColorStop(1, '#B89480');
    pen.fillStyle = fall;
    pen.fillRect(0, 0, w, h);
    // Mottled plaster: clouds of warmer and darker wash, and the lamps' warmth low on it.
    for (let k = 0; k < (LOW ? 0 : 420); k += 1) {
      pen.fillStyle = `rgba(${k % 3 ? '60,40,32' : '200,160,130'},${0.05 + 0.07 * hash(k * 1.7)})`;
      pen.beginPath();
      pen.ellipse(hash(k * 2.3) * w, hash(k * 4.1) * h, 6 + 22 * hash(k * 5.9), 4 + 12 * hash(k * 3.3), hash(k) * 3, 0, TAU);
      pen.fill();
    }
    const warm = pen.createLinearGradient(0, h * 0.55, 0, h);
    warm.addColorStop(0, 'rgba(255,170,100,0)');
    warm.addColorStop(1, 'rgba(255,170,100,0.25)');
    pen.fillStyle = warm;
    pen.fillRect(0, h * 0.55, w, h * 0.45);
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(DOME, 48, 7, 0, TAU, EYE, RIM - EYE), plaster);
  shell.position.set(CX, BASE, CZ);
  room.add(shell);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * TAU;
    const rib = new THREE.TorusGeometry(DOME - 0.04, 0.05, 3, 10, RIM - EYE).rotateZ(Math.PI / 2 - RIM).rotateY(a - Math.PI / 2);
    pile.put(mats.brass, rib, [CX, BASE, CZ]);
  }
  const cornice = new THREE.TorusGeometry(R - 0.05, 0.09, 4, 64).rotateX(Math.PI / 2);
  pile.put(mats.brass, cornice, [CX, LEVEL + WALL, CZ]);
  const rail = new THREE.TorusGeometry(R - 0.02, 0.03, 3, 60, TAU - 2 * GAP).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 - GAP);
  pile.put(mats.brass, rail, [CX, LEVEL + 0.95, CZ]);
  const ring = DOME * Math.sin(EYE);
  const top = BASE + DOME * Math.cos(EYE);
  pile.put(mats.brass, new THREE.TorusGeometry(ring, 0.1, 4, 32).rotateX(Math.PI / 2), [CX, top, CZ]);
  const script = canvasTex(512, 512, (pen, w) => {
    const glow = pen.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    glow.addColorStop(0, '#F4F0FF');
    glow.addColorStop(1, '#B8B0E0');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, w, w);
    gallifreyan(pen, w / 2, w / 2, w * 0.44, 'rgba(110, 96, 170, 0.75)', 5);
    for (const [x, y, r, seed] of [[0.27, 0.3, 0.11, 2], [0.74, 0.32, 0.09, 8], [0.7, 0.74, 0.1, 13]]) gallifreyan(pen, x * w, y * w, r * w, 'rgba(110, 96, 170, 0.6)', seed);
  });
  const eye = new THREE.Mesh(new THREE.CircleGeometry(ring, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: script, toneMapped: false }));
  eye.position.set(CX, top + 0.05, CZ);
  room.add(eye);
  return eye;
}

// The door's two leaves are one sheet of warm copper (the target's: a new penny in lamplight),
// pressed with dishes in the wall's honeycomb, each shaded as a bowl lit from above, a dark
// crescent under its upper rim and a lit lip along its lower; faint lilac lights lie between
// them. Its centre lens is glass pressed in rings, in a copper ring; the bar where the leaves
// meet stands proud. Drawn here for the door alone.
function copperDoor() {
  const s = 256;
  const draw = (lit) => (pen, w, h) => {
    pen.fillStyle = lit ? '#3E2E18' : '#C89A62';
    pen.fillRect(0, 0, w, h);
    if (!lit) {
      for (let k = 0; k < 240; k += 1) {
        pen.fillStyle = k % 2 ? 'rgba(255,222,176,0.05)' : 'rgba(90,40,12,0.06)';
        pen.fillRect(0, hash(k * 4.3) * h, w, 1 + 2 * hash(k * 7.1));
      }
    }
    for (const [x, y] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) {
      const r = s * 0.36;
      if (lit) continue;
      pen.save();
      pen.beginPath();
      pen.arc(x, y, r, 0, TAU);
      pen.clip();
      pen.fillStyle = '#C0905A';
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      const shade = pen.createRadialGradient(x, y + r * 0.45, 0, x, y + r * 0.45, r * 1.45);
      shade.addColorStop(0, 'rgba(255,214,160,0.18)');
      shade.addColorStop(0.4, 'rgba(0,0,0,0)');
      shade.addColorStop(0.68, 'rgba(60,24,6,0.42)');
      shade.addColorStop(1, 'rgba(40,14,2,0.72)');
      pen.fillStyle = shade;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
      pen.restore();
      pen.lineWidth = r * 0.08;
      pen.strokeStyle = 'rgba(255,232,190,0.85)';
      pen.beginPath();
      pen.arc(x, y, r * 0.97, Math.PI * 0.12, Math.PI * 0.88);
      pen.stroke();
      pen.lineWidth = r * 0.04;
      pen.strokeStyle = 'rgba(50,20,4,0.55)';
      pen.beginPath();
      pen.arc(x, y, r, Math.PI * 1.1, Math.PI * 1.9);
      pen.stroke();
    }
    if (lit) {
      // The lilac lights between the dishes, soft.
      for (const [x, y] of [[w / 2, 0], [0, h / 2], [w, h / 2], [w / 2, h]]) {
        const g = pen.createRadialGradient(x, y, 0, x, y, s * 0.4);
        g.addColorStop(0, 'rgba(210,170,250,0.22)');
        g.addColorStop(1, 'rgba(226,196,255,0)');
        pen.fillStyle = g;
        pen.fillRect(x - s * 0.4, y - s * 0.4, s * 0.8, s * 0.8);
      }
    }
  };
  const sheet = std('#FFFFFF', { rough: 0.38, metal: 0.15, flat: false });
  sheet.map = canvasTex(512, 512, draw(false));
  sheet.emissiveMap = canvasTex(512, 512, draw(true));
  for (const map of [sheet.map, sheet.emissiveMap]) {
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(1.25, 1.25);
  }
  sheet.emissive = new THREE.Color('#FFFFFF');
  sheet.emissiveIntensity = 1;
  const lens = new THREE.MeshBasicMaterial({ map: canvasTex(128, 128, (pen, w, h) => {
    const g = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.5, '#E6DEFF');
    g.addColorStop(1, '#A898D8');
    pen.fillStyle = g;
    pen.fillRect(0, 0, w, h);
    for (let k = 1; k < 9; k += 1) {
      pen.strokeStyle = k % 2 ? 'rgba(120,100,170,0.35)' : 'rgba(255,255,255,0.4)';
      pen.lineWidth = 2;
      pen.beginPath();
      pen.arc(w / 2, h / 2, k * 7, 0, TAU);
      pen.stroke();
    }
  }), toneMapped: false });
  const copper = std('#D49C5C', { rough: 0.3, metal: 0.35, flat: false, emissive: '#5A3C1C', ei: 1 });
  return { sheet, lens, copper };
}

// The door's frame, the corridor's own round, and two leaves that slide apart into the wall.
function doors(room, mats) {
  const look = [0, -1];
  const z = CZ + R - 0.27;
  const hole = outline('door', ZERO.door, ARCH.tall);
  const frame = new THREE.Shape([[PLATE, 0], [PLATE, LINTEL], [-PLATE, LINTEL], [-PLATE, 0], ...hole].map(([p, q]) => new THREE.Vector2(p, q)));
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(frame, 1), std('#D8D0C0', { rough: 0.85, flat: false }));
  plate.matrixAutoUpdate = false;
  plate.matrix.copy(standing([CX, LEVEL, z], look));
  room.add(plate);
  const trim = new THREE.Shape(hole.map(([p, q]) => new THREE.Vector2(p * 1.08, q * 1.03)));
  trim.holes.push(new THREE.Path(hole.map(([p, q]) => new THREE.Vector2(p, q))));
  const band = new THREE.Mesh(new THREE.ShapeGeometry(trim, 1).translate(0, 0, 0.01), mats.brass);
  band.matrixAutoUpdate = false;
  band.matrix.copy(plate.matrix);
  room.add(band);
  const { sheet: pale, lens: light, copper } = copperDoor();
  const seal = new THREE.TorusGeometry(0.24, 0.035, 6, 28, Math.PI);
  const leaves = [];
  for (const k of [-1, 1]) {
    const half = hole.filter(([p]) => p * k >= -0.001);
    if (k < 0) half.push([0, 0]);
    else half.unshift([0, 0]);
    const leaf = new THREE.Group();
    leaf.matrixAutoUpdate = false;
    leaf.userData.base = standing([CX, LEVEL, z + 0.1], look);
    leaf.userData.k = k;
    leaf.add(new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape(half.map(([p, q]) => new THREE.Vector2(p, q))), { depth: 0.04, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.02), pale));
    for (const side of [1, -1]) {
      // Each half of the seal on its own leaf, front and back: the back's is turned to face the
      // corridor, so it is drawn from the other side of its middle.
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.2, 20, (k < 0) === (side > 0) ? Math.PI / 2 : -Math.PI / 2, Math.PI), light);
      disc.position.set(0, 1.35, side * 0.025);
      if (side < 0) disc.rotation.y = Math.PI;
      leaf.add(disc);
      const rim = new THREE.Mesh(seal, copper);
      rim.position.set(0, 1.35, side * 0.03);
      rim.rotation.z = k < 0 ? Math.PI / 2 : -Math.PI / 2;
      leaf.add(rim);
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 2.5, 0.08), copper);   // the bar, standing proud
      edge.position.set(k * 0.015, 1.25, 0);
      leaf.add(edge);
    }
    room.add(leaf);
    leaves.push(leaf);
  }
  return leaves;
}

function slide(leaves, open) {
  const ease = open * open * (3 - 2 * open);
  for (const leaf of leaves) {
    leaf.matrix.copy(leaf.userData.base).multiply(new THREE.Matrix4().makeTranslation(leaf.userData.k * ease * (ZERO.door / 2 + 0.02), 0, 0));
    leaf.matrixWorldNeedsUpdate = true;
  }
}

///////////////
// Furniture
///////////////

// A group standing at `where` on the floor, looking along `facing` (0 toward -z).
function stand(room, where, facing) {
  const group = new THREE.Group();
  group.position.set(where[0], LEVEL, where[2]);
  group.rotation.y = facing;
  room.add(group);
  return group;
}

// Damask: a deep wine ground with a gold repeat of lilies in lozenges, for the drapes and the
// canopy's valance.
function drawDamask(pen, w, h) {
  // Heavy claret damask woven with gold scrolls: S-curves and curls, close all over.
  pen.fillStyle = '#4E141A';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 3) {
    pen.fillStyle = x % 6 ? 'rgba(0,0,0,0.14)' : 'rgba(255,200,150,0.04)';
    pen.fillRect(x, 0, 1.5, h);
  }
  pen.lineCap = 'round';
  const step = w / 4;
  for (let i = 0; i < 5; i += 1) {
    for (let j = 0; j < Math.ceil(h / step) + 1; j += 1) {
      const x = i * step + (j % 2) * step * 0.5;
      const y = j * step;
      pen.strokeStyle = 'rgba(196,150,80,0.75)';
      pen.lineWidth = w * 0.012;
      pen.beginPath();
      pen.moveTo(x - step * 0.3, y + step * 0.2);
      pen.bezierCurveTo(x - step * 0.1, y - step * 0.35, x + step * 0.1, y + step * 0.35, x + step * 0.3, y - step * 0.2);
      pen.stroke();
      for (const s of [-1, 1]) {
        pen.beginPath();
        pen.arc(x + s * step * 0.3, y + s * -0.12 * step, step * 0.08, 0, TAU * 0.8);
        pen.stroke();
      }
      pen.fillStyle = 'rgba(206,160,90,0.7)';
      pen.beginPath();
      pen.ellipse(x, y, step * 0.06, step * 0.1, 0.6, 0, TAU);
      pen.fill();
    }
  }
}

// The canopy's carved frieze: dark wood cut in a running scroll between beads.
function drawFrieze(pen, w, h) {
  pen.fillStyle = '#3A1C0E';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#5A3218';
  pen.fillRect(0, h * 0.08, w, h * 0.06);
  pen.fillRect(0, h * 0.86, w, h * 0.06);
  pen.strokeStyle = '#7A4A26';
  pen.lineWidth = h * 0.06;
  for (let x = 0; x < w; x += h) {
    pen.beginPath();
    pen.arc(x + h * 0.5, h * 0.5, h * 0.22, Math.PI * 0.2, Math.PI * 1.7);
    pen.stroke();
    pen.fillStyle = '#1E0E06';
    pen.beginPath();
    pen.arc(x + h * 0.5, h * 0.5, h * 0.08, 0, TAU);
    pen.fill();
    pen.fillStyle = '#6A3E20';
    pen.beginPath();
    pen.ellipse(x + h * 0.95, h * 0.5, h * 0.1, h * 0.18, 0, 0, TAU);
    pen.fill();
  }
}

// A trunk's tan leather, scuffed, stitched round.
function drawTan(pen, w, h) {
  pen.fillStyle = '#8A5A30';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 140; k += 1) {
    pen.fillStyle = k % 2 ? 'rgba(40,20,8,0.16)' : 'rgba(220,170,110,0.12)';
    pen.beginPath();
    pen.arc(hash(k * 1.9) * w, hash(k * 3.3) * h, 1 + 7 * hash(k * 5.1), 0, TAU);
    pen.fill();
  }
  pen.strokeStyle = 'rgba(60,30,10,0.6)';
  pen.setLineDash([3, 3]);
  pen.strokeRect(6, 6, w - 12, h - 12);
  pen.setLineDash([]);
}

// The quilt: slate-blue silk quilted in a diamond, worked all over in gold scrolls.
function drawQuilt(pen, w, h) {
  pen.fillStyle = '#3E4C66';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  const step = w / 5;
  for (let i = 0; i < 6; i += 1) {
    for (let j = 0; j < 6; j += 1) {
      const x = i * step + (j % 2) * step * 0.5;
      const y = j * step;
      pen.strokeStyle = 'rgba(200,160,90,0.7)';
      pen.lineWidth = w * 0.008;
      pen.beginPath();
      pen.arc(x, y, step * 0.25, Math.PI * 0.1, Math.PI * 1.4);
      pen.stroke();
      pen.beginPath();
      pen.arc(x + step * 0.18, y + step * 0.18, step * 0.12, Math.PI * 1.1, Math.PI * 2.6);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(x - step * 0.25, y);
      pen.quadraticCurveTo(x - step * 0.4, y + step * 0.3, x - step * 0.1, y + step * 0.35);
      pen.stroke();
    }
  }
  // The quilting: a stitched diamond, each pillow of it lit a little on top.
  pen.strokeStyle = 'rgba(16,22,36,0.5)';
  pen.lineWidth = 1.5;
  for (let k = -h; k < w; k += step / 2) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
}

// The throw over the foot: claret silk quilted in a diamond, a gold band near its ends.
function drawThrow(pen, w, h) {
  pen.fillStyle = '#6A1C22';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(30,6,8,0.55)';
  pen.lineWidth = 1.5;
  for (let k = -h; k < w; k += 12) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.moveTo(k, h);
    pen.lineTo(k + h, 0);
    pen.stroke();
  }
  pen.fillStyle = 'rgba(190,140,70,0.6)';
  pen.fillRect(0, h * 0.06, w, h * 0.04);
  pen.fillRect(0, h * 0.9, w, h * 0.04);
}

// A cushion's cover: brocade, a gold paisley on rust and claret, piped round.
function drawCushion(pen, w, h) {
  pen.fillStyle = '#6A2A20';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let k = 0; k < 9; k += 1) {
    const [x, y] = [((k % 3) + 0.5) * (w / 3), (Math.floor(k / 3) + 0.5) * (h / 3)];
    pen.fillStyle = k % 2 ? 'rgba(200,150,80,0.55)' : 'rgba(150,60,50,0.8)';
    pen.beginPath();
    pen.ellipse(x, y + h * 0.03, w * 0.09, h * 0.12, 0.5, 0, TAU);
    pen.fill();
    pen.strokeStyle = 'rgba(210,170,100,0.7)';
    pen.lineWidth = w * 0.015;
    pen.beginPath();
    pen.arc(x + w * 0.06, y - h * 0.09, w * 0.05, Math.PI * 0.5, Math.PI * 1.9);
    pen.stroke();
  }
  pen.strokeStyle = '#B08A48';
  pen.lineWidth = w * 0.03;
  pen.strokeRect(w * 0.02, h * 0.02, w * 0.96, h * 0.96);
}

// A lampshade's silk: cream, pleated, banded with a printed border of leaves top and bottom and
// a fringe at its foot.
function drawShade(pen, w, h) {
  pen.fillStyle = '#F2DEC0';
  pen.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 8) {
    pen.fillStyle = 'rgba(120,70,30,0.14)';
    pen.fillRect(x, 0, 3, h);
  }
  for (const y of [h * 0.12, h * 0.8]) {
    pen.fillStyle = '#8A3A2A';
    pen.fillRect(0, y - h * 0.05, w, h * 0.1);
    pen.fillStyle = '#D8A858';
    for (let x = 6; x < w; x += 16) {
      pen.beginPath();
      pen.ellipse(x, y, 5, 3, 0.6, 0, TAU);
      pen.fill();
    }
  }
  pen.fillStyle = '#B07838';
  for (let x = 0; x < w; x += 4) pen.fillRect(x, h * 0.92, 2, h * 0.08);
}

// A round rug woven as the library's is, in claret and gold: a lobed medallion in the middle, the
// field all over small interlocking figures on a dark lattice, a gold rosette and four leaves in
// every diamond, and round it a border of running flowered vine between guard stripes.
function drawRoundRug(pen, w) {
  const c = w / 2;
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const disc = (r, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    pen.arc(c, c, c * r, 0, TAU);
    pen.fill();
  };
  pen.fillStyle = '#2A1418';
  pen.fillRect(0, 0, w, w);
  disc(0.975, '#8A6434');
  disc(0.96, '#3A1418');
  disc(0.945, '#24161E');
  // The border's vine: a waving stem, and on it flowers in gold and claret with olive leaves.
  const n = 64;
  pen.strokeStyle = '#7A5A2E';
  pen.lineWidth = w * 0.004;
  pen.beginPath();
  for (let k = 0; k <= 720; k += 1) {
    const t = (k / 720) * TAU;
    const rr = c * (0.875 + 0.028 * Math.sin(t * n / 2));
    if (k === 0) pen.moveTo(c + Math.cos(t) * rr, c + Math.sin(t) * rr);
    else pen.lineTo(c + Math.cos(t) * rr, c + Math.sin(t) * rr);
  }
  pen.stroke();
  for (let k = 0; k < n; k += 1) {
    const t = ((k + 0.5) / n) * TAU;
    const rr = c * (0.875 + 0.028 * (k % 2 ? -1 : 1));
    const [x, y] = [c + Math.cos(t) * rr, c + Math.sin(t) * rr];
    pen.fillStyle = k % 2 ? '#C8A050' : '#8A2A24';
    for (let q = 0; q < 6; q += 1) {
      pen.beginPath();
      pen.ellipse(x + Math.cos((q * TAU) / 6) * w * 0.007, y + Math.sin((q * TAU) / 6) * w * 0.007, w * 0.0065, w * 0.0035, (q * TAU) / 6, 0, TAU);
      pen.fill();
    }
    pen.fillStyle = '#2A1418';
    pen.beginPath();
    pen.arc(x, y, w * 0.003, 0, TAU);
    pen.fill();
    const lt = t + TAU / n / 2;
    const lr = c * 0.875;
    pen.fillStyle = '#5A5A2A';
    pen.beginPath();
    pen.ellipse(c + Math.cos(lt) * lr, c + Math.sin(lt) * lr, w * 0.009, w * 0.004, lt + 0.7, 0, TAU);
    pen.fill();
  }
  disc(0.805, '#8A6434');
  for (let k = 0; k < 160; k += 1) {
    const t = (k / 160) * TAU;
    pen.fillStyle = k % 2 ? '#C8A050' : '#4A1418';
    pen.beginPath();
    pen.arc(c + Math.cos(t) * c * 0.8, c + Math.sin(t) * c * 0.8, w * 0.003, 0, TAU);
    pen.fill();
  }
  disc(0.79, '#5A1A1E');
  // The field.
  pen.save();
  pen.beginPath();
  pen.arc(c, c, c * 0.79, 0, TAU);
  pen.clip();
  const cell = w * 0.032;
  const grounds = ['#5A1A1E', '#62201E', '#4E161A', '#5E1E22'];
  const petals = ['#C8A050', '#B08848', '#D8B870', '#8A3A26', '#A07838'];
  const leaves = ['#7A5A2A', '#3A3448', '#9A7A3A', '#4A4A2A'];
  const diamond = (x, y, r) => {
    pen.beginPath();
    pen.moveTo(x, y - r);
    pen.lineTo(x + r, y);
    pen.lineTo(x, y + r);
    pen.lineTo(x - r, y);
    pen.closePath();
  };
  for (let j = 0; j < w / (cell / 2) + 2; j += 1) {
    for (let i = 0; i < w / cell + 2; i += 1) {
      const x = i * cell + (j % 2 ? cell / 2 : 0);
      const y = (j * cell) / 2;
      pen.fillStyle = grounds[Math.floor(rand() * grounds.length)];
      diamond(x, y, cell / 2);
      pen.fill();
      pen.strokeStyle = '#2A1014';
      pen.lineWidth = cell * 0.09;
      pen.stroke();
      pen.fillStyle = leaves[Math.floor(rand() * leaves.length)];
      for (let q = 0; q < 4; q += 1) {
        const a = (q * TAU) / 4 - Math.PI / 2;
        pen.beginPath();
        pen.ellipse(x + Math.cos(a) * cell * 0.26, y + Math.sin(a) * cell * 0.26, cell * 0.12, cell * 0.06, a + 0.5, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = petals[Math.floor(rand() * petals.length)];
      for (let q = 0; q < 8; q += 1) {
        const a = (q * TAU) / 8;
        pen.beginPath();
        pen.ellipse(x + Math.cos(a) * cell * 0.1, y + Math.sin(a) * cell * 0.1, cell * 0.07, cell * 0.035, a, 0, TAU);
        pen.fill();
      }
      pen.fillStyle = '#2A1014';
      pen.beginPath();
      pen.arc(x, y, cell * 0.04, 0, TAU);
      pen.fill();
    }
  }
  pen.restore();
  // The medallion: eight lobes of dark blue edged in gold round a claret middle with a gold rosette.
  const lobes = (r, color) => {
    pen.fillStyle = color;
    pen.beginPath();
    for (let k = 0; k <= 160; k += 1) {
      const t = (k / 160) * TAU;
      const rr = c * r * (0.82 + 0.18 * Math.abs(Math.cos(t * 4)));
      if (k === 0) pen.moveTo(c + Math.cos(t) * rr, c + Math.sin(t) * rr);
      else pen.lineTo(c + Math.cos(t) * rr, c + Math.sin(t) * rr);
    }
    pen.fill();
  };
  lobes(0.3, '#B08848');
  lobes(0.285, '#262A40');
  for (let k = 0; k < 16; k += 1) {
    const t = (k / 16) * TAU;
    pen.fillStyle = k % 2 ? '#C8A050' : '#8A3A26';
    pen.beginPath();
    pen.ellipse(c + Math.cos(t) * c * 0.21, c + Math.sin(t) * c * 0.21, w * 0.012, w * 0.006, t, 0, TAU);
    pen.fill();
  }
  disc(0.15, '#B08848');
  disc(0.14, '#5A1A1E');
  pen.fillStyle = '#C8A050';
  for (let q = 0; q < 8; q += 1) {
    const a = (q * TAU) / 8;
    pen.beginPath();
    pen.ellipse(c + Math.cos(a) * c * 0.07, c + Math.sin(a) * c * 0.07, c * 0.05, c * 0.022, a, 0, TAU);
    pen.fill();
  }
  disc(0.025, '#2A1014');
  // Worn: the pile thinner in patches.
  for (let k = 0; k < 700; k += 1) {
    pen.fillStyle = `rgba(${rand() < 0.5 ? '20,10,8' : '200,160,110'},0.05)`;
    pen.fillRect(rand() * w, rand() * w, 3 + rand() * 8, 2 + rand() * 4);
  }
}

// A plaid for the throw over the wingback's arm: slate blue crossed with rust and dark bands, a
// cream line between them.
function drawPlaid(pen, w, h) {
  pen.fillStyle = '#56607A';
  pen.fillRect(0, 0, w, h);
  for (const [color, at, wide] of [['rgba(150,70,34,0.7)', 0, 0.16], ['rgba(28,30,44,0.55)', 0.36, 0.08], ['rgba(150,70,34,0.5)', 0.55, 0.06], ['rgba(230,210,170,0.7)', 0.26, 0.015], ['rgba(230,210,170,0.6)', 0.75, 0.015], ['rgba(110,40,24,0.55)', 0.82, 0.08]]) {
    pen.fillStyle = color;
    pen.fillRect(at * w, 0, wide * w, h);
    pen.fillRect(0, at * h, w, wide * h);
  }
  // The twill: fine diagonal lines.
  pen.strokeStyle = 'rgba(0,0,0,0.08)';
  pen.lineWidth = 1;
  for (let k = -h; k < w; k += 3) {
    pen.beginPath();
    pen.moveTo(k, 0);
    pen.lineTo(k + h, h);
    pen.stroke();
  }
}

// Olive velvet pulled in to a button at each crossing of a diamond quilting, each diamond swelling
// and catching the light on its top, for the wingback's back.
function drawButtonedVelvet(pen, w, h) {
  pen.fillStyle = '#3A4220';
  pen.fillRect(0, 0, w, h);
  const across = 4;
  const c = w / across;
  for (let j = 0; j <= (h / c) * 2; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      const [x, y] = [i * c + (j % 2) * c / 2, (j * c) / 2];
      const swell = pen.createRadialGradient(x, y - c * 0.12, 0, x, y, c * 0.5);
      swell.addColorStop(0, '#6A7438');
      swell.addColorStop(1, '#2A3016');
      pen.fillStyle = swell;
      pen.beginPath();
      pen.moveTo(x, y - c / 2);
      pen.lineTo(x + c / 2, y);
      pen.lineTo(x, y + c / 2);
      pen.lineTo(x - c / 2, y);
      pen.fill();
    }
  }
  pen.fillStyle = '#1A1E0C';
  for (let j = 0; j <= (h / c) * 2 + 1; j += 1) {
    for (let i = 0; i <= across; i += 1) {
      pen.beginPath();
      pen.arc(i * c + ((j + 1) % 2) * c / 2, (j * c) / 2, c * 0.06, 0, TAU);
      pen.fill();
    }
  }
}

// A lampshade pleated all round: `n` folds from `top` to `bottom` radius, `tall` high, open
// at both ends, its middle at the origin.
function pleated(top, bottom, tall, n = 36) {
  const position = [];
  const uv = [];
  for (let k = 0; k < n; k += 1) {
    const ring = (i, r, y) => {
      const a = (i / n) * TAU;
      const fold = i % 2 ? 0.93 : 1;
      return [Math.sin(a) * r * fold, y, Math.cos(a) * r * fold];
    };
    const [a, b] = [ring(k, top, tall / 2), ring(k + 1, top, tall / 2)];
    const [d, e] = [ring(k, bottom, -tall / 2), ring(k + 1, bottom, -tall / 2)];
    position.push(...d, ...e, ...b, ...d, ...b, ...a);
    const [u0, u1] = [k / n, (k + 1) / n];
    uv.push(u0, 0, u1, 0, u1, 1, u0, 0, u1, 1, u0, 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// A cloth thrown over a rolled arm: across the profile `points` ([x, y]) and along z from z0 to
// z1, rippling a little toward its hanging end.
function draped(points, z0, z1, rows = 14, cols = 6) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const position = [];
  const uv = [];
  const grid = [];
  for (let i = 0; i <= rows; i += 1) {
    const p = curve.getPoint(i / rows);
    const row = [];
    for (let j = 0; j <= cols; j += 1) {
      const z = z0 + ((z1 - z0) * j) / cols;
      const ripple = 0.018 * (i / rows) * (i / rows) * Math.sin(j * 2.4 + i * 0.3);
      row.push([[p.x + ripple, p.y, z], [j / cols, i / rows]]);
    }
    grid.push(row);
  }
  for (let i = 0; i < rows; i += 1) {
    for (let j = 0; j < cols; j += 1) {
      for (const [a, b] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]) {
        position.push(...grid[a][b][0]);
        uv.push(...grid[a][b][1]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.computeVertexNormals();
  return geometry;
}

// The four-poster, its foot toward local -z: a carved dark frame with turned posts and a gilt-
// banded canopy, white linen under an embroidered quilt and a red throw, cushions heaped at its
// head, embroidered drapes gathered at the posts with gold tasselled cords, and a round rug under
// it on a larger one.
// A pillow `w` wide, `h` tall and `d` thick at its middle, thinning to its seams.
function pillow(w, h, d) {
  const shape = new THREE.BoxGeometry(w, h, d, 8, 6, 1);
  const p = shape.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const [u, v] = [(2 * p.getX(i)) / w, (2 * p.getY(i)) / h];
    const puff = Math.max(0.12, Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v * v)));
    p.setXYZ(i, p.getX(i) * (1 - 0.06 * v * v), p.getY(i) * (1 - 0.06 * u * u), p.getZ(i) * puff);
  }
  shape.computeVertexNormals();
  return shape;
}

function bed(room, mats) {
  const { at: where, facing } = anchors.bed;
  const group = stand(room, where, facing);
  const pile = heap(group);
  const wood = mats.bedWood;
  const linen = mats.linen;
  const [w, l] = [1.5, 2.1];
  pile.put(wood, new THREE.BoxGeometry(w + 0.1, 0.24, l + 0.1), [0, 0.32, 0]);
  pile.put(mats.gilt, new THREE.BoxGeometry(w + 0.12, 0.03, l + 0.12), [0, 0.42, 0]);
  pile.put(linen, new THREE.BoxGeometry(w, 0.22, l), [0, 0.55, 0]);
  const quilt = mats.quilt;
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.06, l * 0.76, 1, 1, 1), [0, 0.67, -l * 0.12]);
  pile.put(quilt, new THREE.BoxGeometry(w + 0.08, 0.42, 0.05), [0, 0.47, -l / 2 - 0.02]);
  for (const k of [-1, 1]) pile.put(quilt, new THREE.BoxGeometry(0.05, 0.38, l * 0.76), [k * (w / 2 + 0.03), 0.5, -l * 0.12]);
  // Gold piping along its edges.
  for (const k of [-1, 1]) pile.put(mats.gold, new THREE.BoxGeometry(0.018, 0.018, l * 0.76), [k * (w / 2 + 0.045), 0.7, -l * 0.12]);
  pile.put(mats.gold, new THREE.BoxGeometry(w + 0.1, 0.018, 0.018), [0, 0.7, -l / 2 - 0.045]);
  pile.put(mats.gold, new THREE.BoxGeometry(w + 0.08, 0.018, 0.02), [0, 0.705, l * 0.26]);
  // The red throw folded across the foot, falling over the sides.
  pile.put(mats.throw, new THREE.BoxGeometry(w + 0.14, 0.05, 0.55), [0, 0.715, -l / 2 + 0.3]);
  for (const k of [-1, 1]) {
    pile.put(mats.throw, new THREE.BoxGeometry(0.04, 0.42, 0.55), [k * (w / 2 + 0.07), 0.5, -l / 2 + 0.3]);
    // Its fringe.
    for (let f = 0; f < 11; f += 1) pile.put(mats.gold, new THREE.BoxGeometry(0.012, 0.08, 0.02), [k * (w / 2 + 0.072), 0.25, -l / 2 + 0.05 + f * 0.05]);
  }
  // The white sheet folded back over the quilt's head.
  pile.put(linen, new THREE.BoxGeometry(w + 0.1, 0.035, 0.3), [0, 0.715, l * 0.26 - 0.12]);
  pile.put(linen, new THREE.BoxGeometry(w + 0.1, 0.05, 0.035), [0, 0.7, l * 0.26 - 0.27]);
  // The pillows, layered against the headboard: damask shams at the back, linen pillows, two
  // embroidered cushions and a small oblong one in front, each plump in the middle and thin at
  // its seams, leaning back.
  // Soft and rounded: two white linen pillows against the headboard, three brocade cushions before
  // them, and a round one buttoned in the middle.
  for (const [x, y, z, tilt, turn, size, material] of [
    [-0.36, 0.92, l / 2 - 0.16, 0.3, 0.03, [0.66, 0.5, 0.22], linen], [0.36, 0.92, l / 2 - 0.16, 0.3, -0.03, [0.66, 0.5, 0.22], linen],
    [-0.38, 0.86, l / 2 - 0.36, 0.45, 0.2, [0.44, 0.44, 0.16], mats.brocade], [0.0, 0.87, l / 2 - 0.34, 0.4, 0, [0.44, 0.44, 0.16], mats.cushion], [0.38, 0.86, l / 2 - 0.36, 0.45, -0.2, [0.44, 0.44, 0.16], mats.brocade],
  ]) pile.put(material, pillow(...size), [x, y, z], [tilt, turn, 0]);
  const round = new THREE.CylinderGeometry(0.15, 0.15, 0.11, 18).rotateX(Math.PI / 2);
  const rp = round.attributes.position;
  for (let i = 0; i < rp.count; i += 1) {
    const rr = Math.hypot(rp.getX(i), rp.getY(i)) / 0.15;
    rp.setZ(i, rp.getZ(i) * (1 - 0.6 * rr * rr));
  }
  round.computeVertexNormals();
  pile.put(mats.cushion, round, [0.02, 0.82, l / 2 - 0.55], [0.45, 0, 0]);
  pile.put(mats.gold, new THREE.SphereGeometry(0.02, 6, 4), [0.02, 0.83, l / 2 - 0.61]);
  const board = new THREE.Shape();
  board.moveTo(-w / 2 - 0.05, 0);
  board.lineTo(w / 2 + 0.05, 0);
  board.lineTo(w / 2 + 0.05, 1.05);
  board.absarc(0, 1.05, w / 2 + 0.05, 0, Math.PI, false);
  board.lineTo(-w / 2 - 0.05, 0);
  board.holes.push(new THREE.Path().absarc(0, 1.08, 0.38, 0, TAU, true));
  pile.put(wood, new THREE.ExtrudeGeometry(board, { depth: 0.06, bevelEnabled: false, curveSegments: 12 }), [0, 0.2, l / 2 + 0.02]);
  pile.put(mats.gilt, new THREE.TorusGeometry(w / 2 + 0.05, 0.02, 3, 24, Math.PI), [0, 1.25, l / 2 + 0.01]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.4, 0.025, 4, 28), [0, 1.28, l / 2 + 0.05]);
  pile.put(std('#C8C0E0', { rough: 0.6, emissive: '#A8A0D0', ei: 0.35 }), new THREE.CircleGeometry(0.38, 28).rotateY(Math.PI), [0, 1.28, l / 2 + 0.05]);
  // Turned posts: a square foot, a swelling vase, rings, a long shaft and a finial.
  const turned = new THREE.LatheGeometry([[0.001, 0], [0.075, 0], [0.075, 0.42], [0.055, 0.46], [0.095, 0.62], [0.105, 0.78], [0.065, 0.92], [0.08, 0.97], [0.05, 1.02], [0.06, 1.1], [0.045, 1.18], [0.05, 1.5], [0.06, 1.56], [0.045, 1.62], [0.05, 2.1], [0.065, 2.16], [0.05, 2.2], [0.001, 2.22]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const posts = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => [i * (w / 2 + 0.06), j * (l / 2 + 0.06)]);
  for (const [x, z] of posts) {
    pile.put(wood, turned, [x, 0.08, z]);
    pile.put(mats.gilt, new THREE.TorusGeometry(0.08, 0.012, 3, 10).rotateX(Math.PI / 2), [x, 0.97, z]);
    // A turned neck and a ball finial in the wood.
    pile.put(wood, new THREE.CylinderGeometry(0.03, 0.045, 0.08, 10), [x, 2.36, z]);
    pile.put(wood, new THREE.SphereGeometry(0.075, 12, 8), [x, 2.46, z]);
  }
  // The canopy: a carved frieze all round with a gilt band, and a valance of the damask under it.
  for (const k of [-1, 1]) {
    pile.put(mats.frieze, new THREE.BoxGeometry(0.07, 0.22, l + 0.16), [k * (w / 2 + 0.06), 2.21, 0]);
    pile.put(mats.frieze, new THREE.BoxGeometry(w + 0.16, 0.22, 0.07), [0, 2.21, k * (l / 2 + 0.06)]);
    pile.put(mats.gilt, new THREE.BoxGeometry(0.075, 0.03, l + 0.17), [k * (w / 2 + 0.06), 2.27, 0]);
    pile.put(mats.gilt, new THREE.BoxGeometry(w + 0.17, 0.03, 0.075), [0, 2.27, k * (l / 2 + 0.06)]);
    pile.put(wood, new THREE.BoxGeometry(0.09, 0.04, l + 0.2), [k * (w / 2 + 0.06), 2.09, 0]);
    pile.put(wood, new THREE.BoxGeometry(w + 0.2, 0.04, 0.09), [0, 2.09, k * (l / 2 + 0.06)]);
  }
  pile.put(mats.drape, new THREE.PlaneGeometry(w + 0.12, l + 0.12).rotateX(Math.PI / 2), [0, 2.2, 0]);
  // The drapes gathered at each post, tied back with a gold cord and tassel.
  // Each falls in deep folds, gathered in at the tie and spreading to the floor and the canopy.
  const gather = new THREE.LatheGeometry([[0.001, 0], [0.24, 0.02], [0.23, 0.3], [0.17, 0.62], [0.08, 0.95], [0.09, 1.05], [0.17, 1.4], [0.24, 1.92], [0.001, 1.96]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
  const folds = gather.attributes.position;
  for (let i = 0; i < folds.count; i += 1) {
    const [fx, fy, fz] = [folds.getX(i), folds.getY(i), folds.getZ(i)];
    const k = 1 - 0.34 * (0.5 + 0.5 * Math.sin(Math.atan2(fx, fz) * 9 + fy * 1.5));
    folds.setXYZ(i, fx * k, fy, fz * k);
  }
  gather.computeVertexNormals();
  // And a curtain from the canopy down each long side from every post, drawn back to the post at
  // the tie, falling full above and below it.
  const curtain = (() => {
    const shape = new THREE.PlaneGeometry(1, 1, 14, 10);
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const u = p.getX(i) + 0.5;
      const y = (p.getY(i) + 0.5) * 2.08 + 0.02;
      const reach = 0.14 + 0.34 * Math.min(1, Math.abs(y - 1.0) / 1.0);
      p.setXYZ(i, 0.04 * Math.sin(u * 13) * (0.4 + 0.6 * Math.min(1, Math.abs(y - 1.0))), y, u * reach);
    }
    shape.computeVertexNormals();
    return shape;
  })();
  for (const [x, z] of posts) {
    pile.put(mats.drape, curtain, [x * 1.02, 0, z * 1.02], [0, z > 0 ? Math.PI : 0, 0]);
    pile.put(mats.drape, gather, [x * 1.02, 0.02, z * 1.02], [0, 0, 0], [1, 1, 0.6]);
    // A rope tie twice round, and a large tassel on it.
    for (const dy of [0.97, 1.03]) pile.put(mats.gold, new THREE.TorusGeometry(0.088, 0.024, 5, 14).rotateX(Math.PI / 2), [x * 1.02, dy, z * 1.02]);
    const tassel = [x * 1.02 + Math.sign(x) * 0.07, 0.74, z * 1.02];
    pile.put(mats.gold, new THREE.SphereGeometry(0.045, 8, 6), [tassel[0], tassel[1] + 0.2, tassel[2]]);
    pile.put(mats.gold, new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), [tassel[0], tassel[1] + 0.15, tassel[2]]);
    pile.put(mats.gold, new THREE.ConeGeometry(0.075, 0.3, 10, 1, true), tassel);
  }
  pile.done();
  const under = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(1.75, 1, 2.1), mats.rugUnder);
  under.position.set(0, 0.005, -0.25);
  group.add(under);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(1.35, 1, 1.6), mats.rug);
  rug.position.set(0, 0.009, -0.6);
  group.add(rug);
}

// The trunk at the bed's foot, banded in brass, a book or two and a folded shawl on its lid.
function trunk(pile, mats) {
  const { at: [x, z], half: [hx, hz] } = BEDROOM.trunk;
  pile.put(mats.trunk, new THREE.BoxGeometry(hx * 2, 0.42, hz * 2), [x, LEVEL + 0.21, z]);
  pile.put(mats.trunk, new THREE.CylinderGeometry(hx, hx, hz * 2, 10, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), [x, LEVEL + 0.42, z], [0, 0, 0], [1, 0.35, 1]);
  // Brass at every corner, two latches, two dark straps over the lid, a handle at each end.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0.03, 0.4]) pile.put(mats.brass, new THREE.BoxGeometry(0.06, 0.06, 0.06), [x + sx * (hx - 0.02), LEVEL + y, z + sz * (hz - 0.02)]);
  for (const dz of [-hz + 0.1, hz - 0.1]) pile.put(mats.strap, new THREE.BoxGeometry(hx * 2 + 0.006, 0.43, 0.045), [x, LEVEL + 0.215, z + dz]);
  for (const dz of [-0.12, 0.12]) pile.put(mats.brass, new THREE.BoxGeometry(0.012, 0.07, 0.05), [x + hx + 0.002, LEVEL + 0.37, z + dz]);
  for (const s of [-1, 1]) pile.put(mats.brass, new THREE.TorusGeometry(0.04, 0.008, 3, 8, Math.PI).rotateY(Math.PI / 2), [x, LEVEL + 0.28, z + s * (hz + 0.01)]);
  // A few books on the lid, and the shawl.
  for (const [dx, dz, th, tw, tl, turn, book] of [[0, 0.1, 0.05, 0.2, 0.28, 0.3, mats.redBook], [0.01, 0.08, 0.04, 0.18, 0.25, 0.1, mats.blueBook], [-0.01, 0.1, 0.045, 0.17, 0.24, -0.2, mats.redBook]]) {
    pile.put(book, new THREE.BoxGeometry(tw, th, tl), [x + dx, LEVEL + 0.49 + th / 2 + (book === mats.blueBook ? 0.05 : book === mats.redBook && turn < 0 ? 0.09 : 0), z + dz], [0, turn, 0]);
  }
  pile.put(mats.throw, new THREE.BoxGeometry(hx * 2, 0.03, 0.3), [x, LEVEL + 0.5, z - 0.2]);
  pile.put(mats.throw, new THREE.BoxGeometry(0.02, 0.3, 0.3), [x - hx - 0.012, LEVEL + 0.36, z - 0.2]);
}

// The writing desk under the round window: a carved top on turned legs with a drawer each side, a
// lamp, an open book, an inkwell and a small brass globe on it, and its chair pulled out.
function desk(room, pile, mats) {
  const { at: [x, z], half: [hx, hz] } = BEDROOM.desk;
  const top = LEVEL + 0.78;
  const wood = mats.bedWood;
  const front = mats.drawerWood;
  const face = z + hz - 0.03;                       // the drawers' fronts
  pile.put(wood, new THREE.BoxGeometry(hx * 2, 0.035, hz * 2), [x, top - 0.0175, z]);
  pile.put(wood, new THREE.BoxGeometry(hx * 2 - 0.03, 0.025, hz * 2 - 0.03), [x, top - 0.045, z]);
  // A brass handle hanging from two little roses, and a keyhole above it.
  const handle = (hx0, y) => {
    pile.put(mats.brass, new THREE.TorusGeometry(0.026, 0.004, 3, 8, Math.PI).rotateZ(Math.PI), [hx0, y + 0.006, face + 0.016]);
    for (const k of [-1, 1]) pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.008, 0.006, 6).rotateX(Math.PI / 2), [hx0 + k * 0.026, y + 0.006, face + 0.012]);
    pile.put(mats.brass, new THREE.BoxGeometry(0.014, 0.022, 0.004), [hx0, y + 0.032, face + 0.012]);
  };
  // Two pedestals of two drawers each, on turned legs.
  const ped = 0.46;
  const drop = 0.25;
  const leg = new THREE.LatheGeometry([[0.001,0],[0.022,0],[0.028,0.03],[0.02,0.06],[0.017,0.2],[0.028,0.28],[0.033,0.33],[0.025,0.38],[0.031,0.43],[0.03,0.475],[0.001,0.475]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  for (const side of [-1, 1]) {
    const px = x + side * (hx - 0.02 - ped / 2);
    pile.put(wood, new THREE.BoxGeometry(ped, drop, hz * 2 - 0.06), [px, top - 0.06 - drop / 2, z - 0.005]);
    for (const dy of [0.065, 0.19]) {
      pile.put(front, new THREE.BoxGeometry(ped - 0.05, 0.105, 0.012), [px, top - 0.06 - dy, face + 0.006]);
      handle(px, top - 0.06 - dy);
    }
    pile.put(wood, new THREE.BoxGeometry(ped + 0.01, 0.018, 0.018), [px, top - 0.06 - drop, face + 0.004]);
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) pile.put(wood, leg, [px + dx * (ped / 2 - 0.035), LEVEL, z + dz * (hz - 0.07)]);
  }
  // The drawer over the knees, and its carved apron.
  const knee = hx * 2 - 2 * ped - 0.04;
  pile.put(wood, new THREE.BoxGeometry(knee + 0.02, 0.1, hz * 2 - 0.06), [x, top - 0.1, z - 0.005]);
  pile.put(front, new THREE.BoxGeometry(knee - 0.04, 0.075, 0.012), [x, top - 0.1, face + 0.006]);
  handle(x, top - 0.1);
  pile.put(wood, new THREE.TorusGeometry(knee / 2, 0.012, 4, 12, Math.PI).rotateZ(Math.PI).scale(1, 0.22, 1), [x, top - 0.15, face + 0.004]);
  // On it: a book lying open, an inkwell, a brass orrery and a small lamp.
  const book = [x - 0.08, top, z + 0.06];
  pile.put(mats.redBook, new THREE.BoxGeometry(0.38, 0.01, 0.26), [book[0], top + 0.005, book[2]], [0, 0.12, 0]);
  for (const k of [-1, 1]) pile.put(mats.pages, new THREE.BoxGeometry(0.18, 0.016, 0.245), [book[0] + k * 0.088 * Math.cos(0.12), top + 0.018, book[2] - k * 0.088 * Math.sin(0.12)], [0, 0.12, -k * 0.07]);
  pile.put(mats.glass, new THREE.CylinderGeometry(0.03, 0.035, 0.06, 8), [x + 0.3, top + 0.03, z + 0.1]);
  pile.put(mats.pages, new THREE.PlaneGeometry(0.02, 0.2), [x + 0.31, top + 0.12, z + 0.1], [0, 0, -0.25]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10), [x + 0.5, top + 0.01, z - 0.12]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), [x + 0.5, top + 0.09, z - 0.12]);
  pile.put(mats.brass, new THREE.SphereGeometry(0.075, 12, 8), [x + 0.5, top + 0.24, z - 0.12]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.09, 0.005, 3, 18), [x + 0.5, top + 0.24, z - 0.12], [0.4, 0.2, 0]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.02, 10), [x - 0.52, top + 0.01, z - 0.12]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.01, 0.01, 0.32, 5), [x - 0.52, top + 0.17, z - 0.12]);
  pile.put(mats.shade, new THREE.CylinderGeometry(0.07, 0.12, 0.13, 12, 1, true), [x - 0.52, top + 0.36, z - 0.12]);
  glow(room, '#FFC880', 0.9, x - 0.52, top + 0.32, z - 0.1, 0.55);
  // The bentwood chair: a round leather seat in a bent hoop, four legs splayed a little and ringed
  // low down, the back legs running on up into a looped back with a smaller loop inside it.
  const { at: [cx, cz] } = BEDROOM.seat;
  const chair = stand(room, [cx, LEVEL, cz], 0.25);
  const bent = heap(chair);
  const up = new THREE.Vector3(0, 1, 0);
  const bar = (a, b, r) => {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const geometry = new THREE.CylinderGeometry(r, r, from.distanceTo(to), 6);
    geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, to.clone().sub(from).normalize()));
    bent.put(wood, geometry, from.clone().lerp(to, 0.5).toArray());
  };
  bent.put(wood, new THREE.TorusGeometry(0.2, 0.017, 5, 20).rotateX(Math.PI / 2), [0, 0.45, 0]);
  bent.put(mats.leather, new THREE.CylinderGeometry(0.195, 0.19, 0.04, 20), [0, 0.47, 0]);
  bent.put(mats.leather, new THREE.SphereGeometry(1, 14, 5, 0, TAU, 0, Math.PI / 2), [0, 0.488, 0], [0, 0, 0], [0.19, 0.03, 0.19]);
  for (const a of [0.8, 2.35, 3.93, 5.5]) bar([Math.sin(a) * 0.17, 0.45, Math.cos(a) * 0.17], [Math.sin(a) * 0.215, 0, Math.cos(a) * 0.215], 0.014);
  bent.put(wood, new THREE.TorusGeometry(0.197, 0.009, 4, 20).rotateX(Math.PI / 2), [0, 0.18, 0]);
  for (const k of [-1, 1]) bar([k * 0.14, 0.45, 0.14], [k * 0.155, 0.84, 0.2], 0.014);
  bent.put(wood, new THREE.TorusGeometry(0.155, 0.014, 5, 16, Math.PI), [0, 0.84, 0.2], [0.15, 0, 0]);
  bent.put(wood, new THREE.TorusGeometry(0.06, 0.009, 4, 14), [0, 0.76, 0.19], [0.15, 0, 0], [1, 1.5, 1]);
  bar([0, 0.47, 0.155], [0, 0.67, 0.175], 0.009);
  bent.done();
}

// Pictures in gilt frames hung between the roundels: little landscapes and a star chart.
function drawPicture(seed) {
  return (pen, w, h) => {
    const kind = seed % 5;
    if (kind === 1) {
      // A portrait: a dark ground, a sitter in black with a pale face and collar, an oval spandrel.
      pen.fillStyle = '#2A1E16';
      pen.fillRect(0, 0, w, h);
      const lit = pen.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.4, w * 0.6);
      lit.addColorStop(0, '#6A5038');
      lit.addColorStop(1, '#2A1E16');
      pen.fillStyle = lit;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#141010';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.95, w * 0.36, h * 0.4, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#E0D0B8';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.62, w * 0.12, h * 0.05, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#D0A880';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.4, w * 0.12, h * 0.15, 0, 0, TAU);
      pen.fill();
      pen.fillStyle = '#3A2418';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.3, w * 0.14, h * 0.09, 0, Math.PI, TAU);
      pen.fill();
      return;
    }
    if (kind === 3) {
      // A still life: a dark ground, a pot of flowers on a ledge.
      pen.fillStyle = '#1E1A14';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#4A3A28';
      pen.fillRect(0, h * 0.78, w, h * 0.22);
      pen.fillStyle = '#8A6A40';
      pen.beginPath();
      pen.ellipse(w * 0.5, h * 0.68, w * 0.13, h * 0.13, 0, 0, TAU);
      pen.fill();
      for (let k = 0; k < 9; k += 1) {
        pen.fillStyle = ['#C83A2A', '#E8D8B0', '#D8A040', '#A04A6A', '#E8E0D0'][k % 5];
        pen.beginPath();
        pen.arc(w * (0.32 + 0.36 * hash(seed * 7 + k)), h * (0.22 + 0.3 * hash(seed * 3 + k)), w * 0.06, 0, TAU);
        pen.fill();
      }
      return;
    }
    if (kind === 4) {
      // A chart of the stars: parchment, rings and constellations.
      pen.fillStyle = '#7A6440';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = '#2A1A0A';
      pen.lineWidth = 1;
      for (const r of [0.18, 0.3, 0.42]) {
        pen.beginPath();
        pen.arc(w / 2, h / 2, Math.min(w, h) * r, 0, TAU);
        pen.stroke();
      }
      pen.fillStyle = '#3A2A1A';
      for (let k = 0; k < 24; k += 1) pen.fillRect(w * hash(seed + k * 1.3), h * hash(seed + k * 2.9), 2, 2);
      return;
    }
    // A landscape or a sea at dusk, under a low sun, with a ship's sails on the sea.
    const sky = pen.createLinearGradient(0, 0, 0, h);
    const tones = [['#3A5A8A', '#D8A870'], ['#2A2A4A', '#8A6A8A'], ['#5A7A6A', '#E0C890']][kind === 2 ? 1 : (seed >> 1) % 3];
    sky.addColorStop(0, tones[0]);
    sky.addColorStop(1, tones[1]);
    pen.fillStyle = sky;
    pen.fillRect(0, 0, w, h);
    pen.fillStyle = 'rgba(255,240,200,0.9)';
    pen.beginPath();
    pen.arc(w * (0.2 + 0.6 * hash(seed)), h * 0.3, h * 0.07, 0, TAU);
    pen.fill();
    if (kind === 2) {
      pen.fillStyle = '#1E2A3A';
      pen.fillRect(0, h * 0.64, w, h * 0.36);
      pen.fillStyle = '#E8DCC0';
      for (const [px, ph] of [[0.42, 0.3], [0.52, 0.36], [0.6, 0.24]]) {
        pen.beginPath();
        pen.moveTo(w * px, h * 0.64);
        pen.lineTo(w * px, h * (0.64 - ph));
        pen.lineTo(w * (px + 0.07), h * 0.62);
        pen.fill();
      }
      pen.fillStyle = '#3A2414';
      pen.fillRect(w * 0.38, h * 0.63, w * 0.3, h * 0.04);
      return;
    }
    pen.fillStyle = 'rgba(40,40,30,0.85)';
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 8) pen.lineTo(x, h * (0.6 + 0.15 * hash(seed * 11 + x)));
    pen.lineTo(w, h);
    pen.fill();
    pen.fillStyle = '#1E2416';
    for (let k = 0; k < 5; k += 1) {
      pen.beginPath();
      pen.arc(w * hash(seed * 5 + k), h * 0.66, w * 0.06, 0, TAU);
      pen.fill();
    }
  };
}

// The pictures hang between the roundels: the wall's roundels sit at every whole tile (25 round,
// 1.25 m high) and the middle of each, so a picture's place is where one of those patterns has a
// gap: on the whole tiles at 1.875 m and 3.125 m up, and halfway between them at 2.5 m.
const TILE = TAU / 25;

// Geometries joined into one, by position, normal and uv.
function sew(list) {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  const out = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) {
    out.setAttribute(name, new THREE.Float32BufferAttribute(flat.flatMap((g) => Array.from(g.attributes[name].array)), size));
  }
  return out;
}
const PICTURES = [
  [-11.5, 2.5, 0.36, 0.44], [-11, 3.125, 0.44, 0.34], [-10, 1.875, 0.42, 0.34], [-9.5, 2.5, 0.32, 0.4], [-9, 3.125, 0.4, 0.3],
  [-8.5, 2.5, 0.34, 0.28], [11.5, 2.5, 0.34, 0.42], [11, 3.125, 0.44, 0.34], [7, 3.125, 0.4, 0.32], [7.5, 2.5, 0.32, 0.4],
  [7, 1.875, 0.42, 0.34], [5, 1.875, 0.44, 0.34], [3.5, 2.5, 0.34, 0.42], [-3.5, 2.5, 0.36, 0.3], [-5, 1.875, 0.44, 0.34], [-6, 3.125, 0.34, 0.42],
].map(([u, y, w, h]) => [u * TILE, y, w, h]);

function pictures(room, pile, mats) {
  // Every picture is painted into one sheet, each in its own cell, and hung as one mesh.
  const cells = 4;
  const sheet = canvasTex(512, 512, (pen, w) => {
    const c = w / cells;
    PICTURES.forEach(([, , pw, ph], k) => {
      const [x, y] = [(k % cells) * c, Math.floor(k / cells) * c];
      const [cw, ch] = pw > ph ? [c, (c * ph) / pw] : [(c * pw) / ph, c];
      pen.save();
      pen.translate(x, y);
      pen.beginPath();
      pen.rect(0, 0, cw, ch);
      pen.clip();
      drawPicture(k)(pen, cw, ch);
      // Old varnish: darker toward the edges.
      const age = pen.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.2, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
      age.addColorStop(0, 'rgba(60,40,10,0)');
      age.addColorStop(1, 'rgba(40,24,8,0.55)');
      pen.fillStyle = age;
      pen.fillRect(0, 0, cw, ch);
      pen.restore();
    });
  });
  const faces = [];
  PICTURES.forEach(([a, y, w, h], k) => {
    const plane = new THREE.PlaneGeometry(w, h);
    const [cw, ch] = w > h ? [1, h / w] : [w / h, 1];
    const [x0, y0] = [(k % cells) / cells, Math.floor(k / cells) / cells];
    const uv = plane.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, x0 + (uv.getX(i) * cw) / cells, 1 - y0 - ((1 - uv.getY(i)) * ch) / cells);
    plane.rotateY(a + Math.PI).translate(...at(a, R - 0.06, LEVEL + y));
    faces.push(plane);
    const frame = (dx, dy, fw, fh, depth = 0.035, inset = 0.05) => pile.put(mats.frame, new THREE.BoxGeometry(fw, fh, depth), at(a, R - inset, LEVEL + y + dy).map((v, i) => v + (i === 0 ? Math.cos(a) * dx : i === 2 ? -Math.sin(a) * dx : 0)), [0, a, 0]);
    frame(0, h / 2 + 0.025, w + 0.1, 0.05);
    frame(0, -h / 2 - 0.025, w + 0.1, 0.05);
    frame(w / 2 + 0.025, 0, 0.05, h);
    frame(-w / 2 - 0.025, 0, 0.05, h);
    // A brass picture light over it, and its light falling across the picture and its frame.
    pile.put(mats.brass, new THREE.CylinderGeometry(0.02, 0.02, w * 0.6, 6).rotateZ(Math.PI / 2), at(a, R - 0.15, LEVEL + y + h / 2 + 0.11), [0, a, 0]);
    pile.put(mats.brass, new THREE.BoxGeometry(0.02, 0.02, 0.1), at(a, R - 0.1, LEVEL + y + h / 2 + 0.09), [0, a, 0]);
    mats.pools.put(at(a, R - 0.08, LEVEL + y - 0.02), [-Math.sin(a), 0, -Math.cos(a)], w + 0.3, h + 0.4, 'fall', 0.12);
  });
  const painted = new THREE.MeshStandardMaterial({ map: sheet, roughness: 0.6 });
  const hung = new THREE.Mesh(sew(faces), painted);
  room.add(hung);
}

// A fern's frond: a narrow leaf pointed at its tip, 34 cm long, its leaflets cut along its edges.
const FROND = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (let k = 1; k <= 8; k += 1) shape.lineTo((k % 2 ? 0.045 : 0.025) * (1 - k / 9), (k / 8) * 0.34);
  for (let k = 8; k >= 1; k -= 1) shape.lineTo(-(k % 2 ? 0.045 : 0.025) * (1 - k / 9), (k / 8) * 0.34);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
})();

// An ivy leaf: a small heart, 7 cm across.
const IVY = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.035);
  shape.bezierCurveTo(0.05, -0.005, 0.04, 0.04, 0, 0.02);
  shape.bezierCurveTo(-0.04, 0.04, -0.05, -0.005, 0, -0.035);
  return new THREE.ShapeGeometry(shape, 3);
})();

// A potted fern, its fronds hung over the pot's rim.
function fern(pile, mats, [x, y, z], size = 1) {
  pile.put(mats.pot, new THREE.CylinderGeometry(0.11 * size, 0.08 * size, 0.18 * size, 10), [x, y + 0.09 * size, z]);
  for (let k = 0; k < 16; k += 1) {
    const a = (k / 16) * TAU + hash(k) * 0.4;
    const droop = 0.5 + 0.7 * hash(k * 3.1);
    pile.put(mats.leaf, FROND, [x, y + 0.17 * size, z], [droop * Math.cos(a), a, droop * Math.sin(a)], [size, size, size]);
  }
}

// The round table by the bed, where the fob watch is left, and the standing lamp at the bed's
// head, which is one of the room's two lights.
function bedside(room, pile, mats) {
  const watch = anchors.fobwatch.at;
  const wood = std('#3A2216', { rough: 0.5, flat: false });
  pile.put(wood, new THREE.CylinderGeometry(0.3, 0.3, 0.035, 20), [watch[0], watch[1] - 0.035, watch[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.035, 0.05, 0.55, 8), [watch[0], LEVEL + 0.29, watch[2]]);
  pile.put(wood, new THREE.CylinderGeometry(0.2, 0.22, 0.04, 14), [watch[0], LEVEL + 0.02, watch[2]]);
  const head = anchors.bed.at;
  const spot = [head[0] - 1.25, head[2] - 1.25];
  pile.put(mats.brass, new THREE.CylinderGeometry(0.018, 0.018, 1.5, 6), [spot[0], LEVEL + 0.75, spot[1]]);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.16, 0.18, 0.03, 14), [spot[0], LEVEL + 0.015, spot[1]]);
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, 0.3, 16, 1, true), mats.lampShade);
  shade.position.set(spot[0], LEVEL + 1.55, spot[1]);
  room.add(shade);
  return [spot[0], LEVEL + 1.5, spot[1]];
}

// The bookcase round the wall, full, with a cornice and a fern and a few curios on top; the velvet
// wingback before it with a cushion and a plaid thrown over its arm; and the little table by it
// with a lamp, a teapot and a cup.
// Leather bindings: oxblood, tan, brown, bottle green, navy, black and a few faded cloths.
const NAIL = new THREE.SphereGeometry(0.009, 5, 3);                // an upholstery nail's head
const SPINES = ['#5A1A14', '#6A2A1A', '#8A5A30', '#4A2E1A', '#2A3A24', '#1E2638', '#1A1410', '#7A4A24', '#3A1E18', '#9A7A4A', '#5A4A30', '#2E2A3A'];

// One book seen from the room: its spine (toward local -z, the room), its top and its two sides,
// the tone darker down the sides so each book stands apart.
function spine(thick, tall, deep, banded) {
  const [x, y, z] = [thick / 2, tall / 2, deep / 2];
  const position = [];
  const tone = [];
  const quad = (a, b, c, d, k) => {
    for (const p of [a, c, b, a, d, c]) position.push(...p);
    for (let i = 0; i < 6; i += 1) tone.push(k);
  };
  quad([-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], 1);
  quad([-x, y, -z], [x, y, -z], [x, y, z], [-x, y, z], 0.8);
  quad([x, -y, -z], [x, -y, z], [x, y, z], [x, y, -z], 0.55);
  quad([-x, -y, z], [-x, -y, -z], [-x, y, -z], [-x, y, z], 0.55);
  // Or only its gilt bands across the spine, a hair in front of it.
  if (banded) {
    position.length = 0;
    tone.length = 0;
    for (const h of [0.8, 0.68, -0.72]) quad([-x, y * h - 0.007, -z - 0.001], [x, y * h - 0.007, -z - 0.001], [x, y * h + 0.007, -z - 0.001], [-x, y * h + 0.007, -z - 0.001], 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tone', new THREE.Float32BufferAttribute(tone, 1));
  return geometry;
}

function reading(room, pile, mats) {
  const books = bundle();
  const [a0, a1] = BOOKCASE;
  const wood = mats.bedWood;
  const segs = Math.round((a1 - a0) * 14);
  const shelves = 7;
  for (let i = 0; i < shelves; i += 1) {
    const y = LEVEL + 0.08 + i * 0.4;
    pile.put(wood, new THREE.RingGeometry(4.62, R, segs, 1, a0 - Math.PI / 2, a1 - a0).rotateX(-Math.PI / 2), [CX, y, CZ]);
    if (i === shelves - 1) break;
    let n = 0;
    for (let a = a0 + 0.03; a < a1 - 0.03; n += 1) {
      const k = i * 1000 + n;
      // Now and then an ornament stands among the books: a jar, a carriage clock or a small globe.
      if (hash(k * 9.1) > 0.975) {
        const spot = at(a + 0.07 / 4.84, 4.8, y + 0.02);
        const what = Math.floor(hash(k * 2.2) * 3);
        if (what === 0) pile.put(mats.china, new THREE.LatheGeometry([[0.001, 0], [0.04, 0], [0.06, 0.07], [0.045, 0.15], [0.025, 0.18], [0.03, 0.2], [0.001, 0.2]].map(([r, h]) => new THREE.Vector2(r, h)), 8), spot);
        if (what === 1) {
          pile.put(mats.brass, new THREE.BoxGeometry(0.1, 0.14, 0.07), [spot[0], spot[1] + 0.07, spot[2]], [0, a, 0]);
          pile.put(mats.pages, new THREE.CircleGeometry(0.035, 10), at(a + 0.07 / 4.84, 4.76, y + 0.11), [0, a + Math.PI, 0]);
        }
        if (what === 2) {
          pile.put(mats.brass, new THREE.CylinderGeometry(0.008, 0.03, 0.06, 6), [spot[0], spot[1] + 0.03, spot[2]]);
          pile.put(mats.velvet, new THREE.SphereGeometry(0.065, 10, 7), [spot[0], spot[1] + 0.13, spot[2]]);
        }
        a += 0.15 / 4.84;
        continue;
      }
      // A run of a set: the same leather and height for a few books together.
      const set = Math.floor(n / 4 + hash(i * 7.7) * 3);
      const thick = 0.018 + 0.022 * hash(k * 1.7);
      const tall = (0.22 + 0.11 * hash(set * 2.3 + i)) * (0.94 + 0.08 * hash(k * 2.9));
      const deep = 0.17 + 0.05 * hash(set * 4.1);
      const lean = hash(k * 5.9) > 0.96 ? 0.2 : 0;
      const tone = SPINES[Math.floor(hash(set * 3.1 + i * 0.7) * SPINES.length)];
      const m = new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationZ(lean));
      m.setPosition(...at(a, 4.83 + 0.025 * hash(k * 6.3), y + 0.02 + tall / 2));
      books.add(spine(thick, tall, deep, false), m, tone);
      if (hash(k * 8.1) > 0.35) books.add(spine(thick, tall, deep, true), m, hash(k * 4.4) > 0.3 ? '#B08A44' : '#C8B890');
      a += (thick + 0.0015 + (hash(k * 7.3) > 0.96 ? 0.03 : 0)) / 4.84;
    }
  }
  const high = 0.08 + (shelves - 1) * 0.4;
  for (const a of [a0, a1]) pile.put(wood, new THREE.BoxGeometry(0.05, high + 0.1, 0.42), at(a, 4.81, LEVEL + (high + 0.1) / 2), [0, a, 0]);
  pile.put(wood, new THREE.CylinderGeometry(R - 0.02, R - 0.02, high, segs, 1, true, -a1, a1 - a0).scale(-1, 1, 1), [CX, LEVEL + high / 2, CZ]);
  pile.put(wood, new THREE.RingGeometry(4.56, R, segs, 1, a0 - 0.03 - Math.PI / 2, a1 - a0 + 0.06).rotateX(-Math.PI / 2), [CX, LEVEL + high + 0.08, CZ]);
  pile.put(mats.gilt, new THREE.TorusGeometry(4.57, 0.015, 3, segs, a1 - a0 + 0.06).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + a1 + 0.03), [CX, LEVEL + high + 0.07, CZ]);
  books.done(room, mats.books);
  // On top: a fern, a blue-and-white jar and a brass armillary sphere.
  const crown = LEVEL + high + 0.1;
  fern(pile, mats, at(a0 + 0.18, 4.8, crown), 1.2);
  // An ivy in a pot at the other end, trailing down over the shelves' face.
  pile.put(mats.pot, new THREE.CylinderGeometry(0.1, 0.08, 0.16, 10), at(a1 - 0.32, 4.8, crown + 0.08));
  for (let s = 0; s < 5; s += 1) {
    const a = a1 - 0.42 + s * 0.05;
    const long = 0.6 + 0.9 * hash(s * 3.7);
    for (let k = 0; k < 14; k += 1) {
      const d = (k / 14) * long;
      const leaf = at(a + 0.012 * Math.sin(k * 1.3 + s), 4.7 - 0.02 * Math.sin(k + s), crown + 0.1 - d);
      pile.put(mats.leaf, IVY, leaf, [0.3 * Math.sin(k * 2.1), a + Math.PI + 0.4 * Math.sin(k * 1.7 + s), 0.4 * Math.cos(k * 1.1)], [0.8, 0.8, 0.8]);
    }
  }
  pile.put(mats.china, new THREE.LatheGeometry([[0.001, 0], [0.07, 0], [0.1, 0.1], [0.08, 0.2], [0.04, 0.24], [0.05, 0.27], [0.001, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 12), at((a0 + a1) / 2, 4.8, crown));
  const arm = at(a1 - 0.15, 4.8, crown + 0.22);
  pile.put(mats.brass, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 10), at(a1 - 0.15, 4.8, crown + 0.02));
  pile.put(mats.brass, new THREE.CylinderGeometry(0.01, 0.01, 0.12, 5), at(a1 - 0.15, 4.8, crown + 0.08));
  for (const [rx, rz] of [[0, 0], [Math.PI / 2, 0], [0.4, 0.8]]) pile.put(mats.brass, new THREE.TorusGeometry(0.1, 0.006, 3, 20), arm, [rx, rz, 0]);

  // The wingback: olive velvet, buttoned up its back, its arms rolled outward over a row of brass
  // nails, wings sweeping up from the arms to the back, on short turned legs; a russet cushion in
  // it and a plaid thrown over the arm by the table, fringed. Its back is to the bookcase (local +z).
  const spot = at((a0 + a1) / 2, 3.3, LEVEL);
  const chair = stand(room, spot, Math.atan2(spot[0] - CX, spot[2] - CZ));
  const seat = heap(chair);
  const velvet = mats.velvet;
  const leg = new THREE.LatheGeometry([[0.001,0],[0.02,0],[0.026,0.025],[0.018,0.05],[0.03,0.09],[0.034,0.12],[0.03,0.16],[0.001,0.16]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  for (const k of [-1, 1]) for (const j of [-1, 1]) seat.put(mats.bedWood, leg, [k * 0.31, 0, j * 0.27]);
  seat.put(velvet, new THREE.BoxGeometry(0.74, 0.24, 0.64), [0, 0.28, 0]);
  seat.put(velvet, pillow(0.54, 0.56, 0.14), [0, 0.43, -0.06], [-Math.PI / 2, 0, 0]);
  seat.put(mats.tufted, new THREE.BoxGeometry(0.6, 0.76, 0.12), [0, 0.84, 0.27], [0.1, 0, 0]);
  seat.put(velvet, new THREE.CylinderGeometry(0.07, 0.07, 0.6, 12).rotateZ(Math.PI / 2), [0, 1.22, 0.31]);
  // The wings: from the arm's back half sweeping up and out to the back's top.
  const wing = new THREE.Shape();
  for (const [i, [z, y]] of [[0.02, 0.6], [0.0, 0.82], [0.05, 1.02], [0.14, 1.16], [0.26, 1.2], [0.34, 1.16], [0.34, 0.6]].entries()) {
    if (i === 0) wing.moveTo(-z, y);
    else wing.lineTo(-z, y);
  }
  const wingGeometry = new THREE.ExtrudeGeometry(wing, { depth: 0.07, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 4 }).rotateY(Math.PI / 2);
  for (const k of [-1, 1]) {
    seat.put(velvet, wingGeometry, [k * 0.35 - 0.035, 0, 0]);
    // The arm, rolled outward, its scrolled front edged with brass nails.
    seat.put(velvet, new THREE.BoxGeometry(0.11, 0.28, 0.62), [k * 0.35, 0.52, -0.03]);
    seat.put(velvet, new THREE.CylinderGeometry(0.08, 0.08, 0.62, 14).rotateX(Math.PI / 2), [k * 0.38, 0.68, -0.03]);
    seat.put(velvet, new THREE.CylinderGeometry(0.088, 0.088, 0.03, 14).rotateX(Math.PI / 2), [k * 0.38, 0.68, -0.345]);
    seat.put(velvet, new THREE.BoxGeometry(0.12, 0.32, 0.03), [k * 0.36, 0.46, -0.345]);
    for (let n = 0; n < 9; n += 1) {
      const a = -0.6 + (n / 8) * 3.6;
      seat.put(mats.brass, NAIL, [k * 0.38 + k * Math.cos(a) * 0.078, 0.68 + Math.sin(a) * 0.078, -0.362]);
    }
  }
  for (let n = 0; n < 13; n += 1) seat.put(mats.brass, NAIL, [-0.3 + n * 0.05, 0.385, -0.322]);
  seat.put(mats.cushion, pillow(0.42, 0.38, 0.12), [0, 0.76, 0.14], [-0.2, 0, 0.06]);
  // The plaid over the arm on the table's side, falling to a fringe.
  const side = -1;
  const fall = [[0.2, 0.5], [0.28, 0.66], [0.38, 0.775], [0.46, 0.73], [0.485, 0.6], [0.495, 0.4], [0.5, 0.2]].map(([x, y]) => [side * x, y]);
  seat.put(mats.plaid, draped(fall, -0.33, -0.06), [0, 0, 0]);
  for (let n = 0; n < 12; n += 1) seat.put(mats.fringe, new THREE.BoxGeometry(0.006, 0.07, 0.006), [side * 0.502, 0.165, -0.32 + n * 0.023]);
  seat.done();
  // The little table: a round top on a turned pedestal and a stepped foot; on it a lamp with a
  // pleated glowing shade on a brass stem, a teapot and a cup on its saucer.
  const table = at((a0 + a1) / 2 - 0.42, 3.4, LEVEL);
  const [tx, , tz] = table;
  pile.put(wood, new THREE.CylinderGeometry(0.255, 0.25, 0.03, 24), [tx, LEVEL + 0.635, tz]);
  pile.put(wood, new THREE.TorusGeometry(0.248, 0.012, 4, 24).rotateX(Math.PI / 2), [tx, LEVEL + 0.622, tz]);
  pile.put(wood, new THREE.LatheGeometry([[0.001,0.05],[0.05,0.05],[0.035,0.1],[0.028,0.18],[0.05,0.25],[0.056,0.3],[0.038,0.36],[0.024,0.45],[0.036,0.52],[0.028,0.57],[0.06,0.6],[0.06,0.62],[0.001,0.62]].map(([r, y]) => new THREE.Vector2(r, y)), 10), [tx, LEVEL, tz]);
  pile.put(wood, new THREE.LatheGeometry([[0.001,0],[0.19,0],[0.19,0.02],[0.15,0.04],[0.09,0.055],[0.001,0.06]].map(([r, y]) => new THREE.Vector2(r, y)), 18), [tx, LEVEL, tz]);
  const lamp = [tx - 0.06, LEVEL + 0.65, tz - 0.05];
  pile.put(mats.brass, new THREE.LatheGeometry([[0.001,0],[0.07,0],[0.066,0.02],[0.03,0.04],[0.02,0.07],[0.032,0.1],[0.012,0.12],[0.012,0.3],[0.024,0.32],[0.012,0.34],[0.012,0.4],[0.001,0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 10), lamp);
  const shade = new THREE.Mesh(pleated(0.09, 0.17, 0.2), mats.lampShade);
  shade.position.set(lamp[0], LEVEL + 1.1, lamp[2]);
  room.add(shade);
  glow(room, '#FFC880', 1.1, lamp[0], LEVEL + 1.04, lamp[2], 0.6);
  const pot = [tx + 0.1, LEVEL + 0.65, tz + 0.07];
  pile.put(mats.china, new THREE.LatheGeometry([[0.001,0],[0.045,0],[0.07,0.03],[0.075,0.06],[0.065,0.095],[0.04,0.115],[0.035,0.12],[0.001,0.12]].map(([r, y]) => new THREE.Vector2(r, y)), 14), pot);
  pile.put(mats.china, new THREE.SphereGeometry(0.016, 8, 5), [pot[0], pot[1] + 0.132, pot[2]]);
  pile.put(mats.china, new THREE.CylinderGeometry(0.007, 0.014, 0.1, 8), [pot[0] + 0.095, pot[1] + 0.075, pot[2]], [0, 0, -0.9]);
  pile.put(mats.china, new THREE.TorusGeometry(0.035, 0.007, 4, 10, Math.PI).rotateZ(Math.PI / 2), [pot[0] - 0.07, pot[1] + 0.065, pot[2]]);
  pile.put(mats.china, new THREE.LatheGeometry([[0.001,0],[0.025,0],[0.04,0.015],[0.043,0.05],[0.039,0.05],[0.036,0.018],[0.001,0.01]].map(([r, y]) => new THREE.Vector2(r, y)), 12), [tx + 0.12, LEVEL + 0.659, tz - 0.12]);
  pile.put(mats.china, new THREE.TorusGeometry(0.016, 0.004, 3, 8, Math.PI).rotateZ(-Math.PI / 2), [tx + 0.165, LEVEL + 0.688, tz - 0.12]);
  pile.put(mats.china, new THREE.CylinderGeometry(0.065, 0.045, 0.008, 14), [tx + 0.12, LEVEL + 0.654, tz - 0.12]);
}

// The round window on the stars, opposite the door.
function window_(room, pile, mats) {
  const where = at(Math.PI, R - 0.04, LEVEL + 1.95);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.85, 40), new THREE.MeshBasicMaterial({ map: night(), toneMapped: false }));
  glass.position.set(...where);
  room.add(glass);
  pile.put(mats.brass, new THREE.TorusGeometry(0.88, 0.07, 5, 40), where);
  pile.put(mats.brass, new THREE.TorusGeometry(1.0, 0.05, 4, 40), [where[0], where[1], where[2] + 0.01]);
  pile.put(mats.gilt, new THREE.TorusGeometry(0.94, 0.012, 3, 40), [where[0], where[1], where[2] + 0.06]);
  pile.put(mats.brass, new THREE.TorusGeometry(0.62, 0.015, 3, 32), [where[0], where[1], where[2] + 0.02]);
  for (let i = 0; i < 16; i += 1) pile.put(mats.brass, new THREE.SphereGeometry(0.03, 6, 4), [where[0] + Math.cos((i * TAU) / 16) * 0.97, where[1] + Math.sin((i * TAU) / 16) * 0.97, where[2] + 0.05]);
  for (let i = 0; i < 4; i += 1) pile.put(mats.brass, new THREE.BoxGeometry(0.03, 0.27, 0.02), [where[0] + Math.cos((i * TAU) / 4 + TAU / 8) * 0.75, where[1] + Math.sin((i * TAU) / 4 + TAU / 8) * 0.75, where[2] + 0.025], [0, 0, (i * TAU) / 4 + TAU / 8 + Math.PI / 2]);
}

///////////////
// The zero field
///////////////

// The ring in the floor, a faint pool of light inside it, and the things that float over it.
function field(room, mats) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(FIELD - 0.08, FIELD, 48).rotateX(-Math.PI / 2), basic('#C8C0FF', { additive: true, opacity: 0.8 }));
  ring.name = 'zero-field';
  ring.position.set(CX, LEVEL + 0.012, CZ);
  room.add(ring);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(FIELD - 0.08, 48).rotateX(-Math.PI / 2), basic('#6A60B0', { additive: true, opacity: 0.07 }));
  pool.position.set(CX, LEVEL + 0.01, CZ);
  room.add(pool);

  const things = [];
  const add = (mesh, y, spin) => {
    const holder = new THREE.Group();
    holder.add(mesh);
    holder.userData = { y, spin, x: mesh.position.x, z: mesh.position.z };
    mesh.position.set(0, 0, 0);
    holder.position.set(CX + holder.userData.x, LEVEL + y, CZ + holder.userData.z);
    room.add(holder);
    things.push(holder);
  };
  const book = new THREE.Group();
  const cover = std('#5A1E22', { rough: 0.8 });
  const pages = std('#F0E8D4', { rough: 0.9 });
  for (const k of [-1, 1]) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.21), cover);
    side.position.set(k * 0.075 * Math.cos(0.3), k * 0.0, 0);
    side.rotation.z = -k * 0.3;
    book.add(side);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.02, 0.2), pages);
    leaf.position.set(k * 0.07 * Math.cos(0.3), 0.014, 0);
    leaf.rotation.z = -k * 0.3;
    book.add(leaf);
  }
  book.position.set(-0.45, 0, 0.2);
  add(book, 1.25, 0.11);
  const cup = new THREE.Group();
  const china = std('#F4F2EE', { rough: 0.3, flat: false });
  cup.add(new THREE.Mesh(new THREE.LatheGeometry([[0.001, 0], [0.03, 0], [0.045, 0.02], [0.05, 0.075], [0.046, 0.075], [0.04, 0.02], [0.001, 0.012]].map(([r, y]) => new THREE.Vector2(r, y)), 14), china));
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 4, 10, Math.PI), china);
  handle.position.set(0.05, 0.04, 0);
  handle.rotation.z = -Math.PI / 2;
  cup.add(handle);
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.05, 0.012, 16), china);
  saucer.position.y = -0.06;
  cup.add(saucer);
  cup.position.set(0.4, 0, -0.3);
  add(cup, 1.55, -0.09);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 8), std('#9A1A14', { rough: 0.5, flat: false }));
  ball.position.set(0.15, 0, 0.5);
  add(ball, 0.95, 0.3);
  const feather = new THREE.Mesh(new THREE.PlaneGeometry(0.035, 0.24, 1, 4), std('#F4F0E8', { rough: 1, side: THREE.DoubleSide, emissive: '#C8C4D0', ei: 0.5 }));
  feather.position.set(-0.1, 0, -0.55);
  add(feather, 1.85, 0.05);
  const pocket = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.brass);
  pocket.position.set(0, 0, 0);
  add(pocket, 2.1, 0.2);
  return { ring, pool, things };
}

///////////////
// The room
///////////////

// The room's fill, warm from its glowing roundels and the lamps, a little rosy off the pale stone,
// for the wear (storyboard/wear).
palette(SHIP, { sky: new THREE.Color('#F0D0B8').multiplyScalar(1.6), ground: new THREE.Color('#8A5A3A').multiplyScalar(1.0), ahead: new THREE.Color('#000000') });

export function build({ zones, mats: kit }) {
  const room = zones.zero;
  // The room's own copy of the ship's brass, worn here without wearing it in other rooms.
  const tex = (draw, w, h, across = 1, down = 1) => {
    const map = canvasTex(w, h, draw);
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(across, down);
    return map;
  };
  const cloth = (draw, w, h, across, down, rough = 0.9) => {
    const material = std('#FFFFFF', { rough, flat: false, side: THREE.DoubleSide });
    material.map = tex(draw, w, h, across, down);
    return material;
  };
  const mats = {
    ...kit,
    brass: kit.brass.clone(),
    gilt: std('#C8A050', { rough: 0.3, metal: 0.6, flat: false }),
    frame: std('#7A5A28', { rough: 0.45, metal: 0.6, flat: false }),               // the pictures' old gilt, darkened
    bedWood: std('#3A1C0E', { rough: 0.42, flat: false }),
    strap: std('#3A2414', { rough: 0.7, flat: false }),
    linen: std('#EEE6DA', { rough: 0.95, flat: false }),
    quilt: cloth(drawQuilt, 256, 256, 1.4, 1.4),
    drape: cloth(drawDamask, 256, 256, 3, 4, 0.8),
    frieze: LOW ? std('#3A1C0E', { rough: 0.5, flat: false }) : cloth(drawFrieze, 512, 64, 4, 1, 0.5),
    brocade: LOW ? std('#3A2A44', { rough: 0.8, flat: false }) : cloth(drawCushion, 128, 128, 1, 1, 0.8),
    // At the lowest graphics level the throw and cushions stay plain cloth, as they were.
    throw: LOW ? std('#8A1E22', { rough: 0.9, flat: false }) : cloth(drawThrow, 256, 128, 2, 1),
    cushion: LOW ? std('#8A2A2A', { rough: 0.85, flat: false }) : cloth(drawCushion, 128, 128, 1, 1, 0.8),
    gold: std('#C89A48', { rough: 0.5, metal: 0.4, flat: false }),
    velvet: std('#4A5228', { rough: 0.85, flat: false }),
    tufted: LOW ? std('#4A5228', { rough: 0.85, flat: false }) : cloth(drawButtonedVelvet, 256, 320, 1, 1, 0.85),
    fringe: std('#C8B088', { rough: 0.9, flat: false }),
    leather: std('#4A1A12', { rough: 0.45, flat: false }),
    drawerWood: std('#4E2812', { rough: 0.38, flat: false }),
    velvetRed: std('#6A1A20', { rough: 0.85, flat: false }),
    plaid: LOW ? std('#56607A', { rough: 0.9, flat: false, side: THREE.DoubleSide }) : cloth(drawPlaid, 128, 128, 2, 2),
    trunk: LOW ? std('#8A5A30', { rough: 0.55, flat: false }) : cloth(drawTan, 128, 128, 1, 1, 0.55),
    redBook: std('#6A1A14', { rough: 0.7 }),
    blueBook: std('#1A2A44', { rough: 0.7 }),
    pages: std('#EDE2C8', { rough: 0.9 }),
    glass: std('#BFE0E8', { rough: 0.1, opacity: 0.4 }),
    china: std('#E8ECF4', { rough: 0.3, flat: false }),
    pot: std('#8A4A2A', { rough: 0.8, flat: false }),
    leaf: std('#3A6A2A', { rough: 0.8, side: THREE.DoubleSide }),
    shade: std('#FFFFFF', { rough: 1, flat: false, side: THREE.DoubleSide, emissive: '#FFD8A0', ei: 0.9 }),
    lampShade: std('#FFFFFF', { rough: 1, flat: false, side: THREE.DoubleSide, emissive: '#FFD8A0', ei: 0.9 }),
    books: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
    rug: std('#FFFFFF', { rough: 1, flat: false }),
    rugUnder: std('#FFFFFF', { rough: 1, flat: false }),
  };
  mats.rug.map = canvasTex(1024, 1024, drawRoundRug);
  const silk = canvasTex(256, 64, drawShade);
  silk.wrapS = THREE.RepeatWrapping;
  for (const shade of [mats.shade, mats.lampShade]) {
    shade.map = silk;
    shade.emissiveMap = silk;
  }
  mats.rugUnder.map = canvasTex(1024, 1024, (pen, w, h) => { drawRoundRug(pen, w, h); pen.fillStyle = 'rgba(20,8,8,0.3)'; pen.fillRect(0, 0, w, h); });
  mats.pools = pools('#FFE0B8');
  const pile = heap(room);
  const wall = roundels();
  drum(room, wall, [0, 0.95, LINTEL, WALL]);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 64).rotateX(-Math.PI / 2), stone());
  floor.position.set(CX, LEVEL + 0.002, CZ);
  room.add(floor);
  const eye = dome(room, pile, mats);
  window_(room, pile, mats);
  const lampAt = bedside(room, pile, mats);
  reading(room, pile, mats);
  trunk(pile, mats);
  desk(room, pile, mats);
  pictures(room, pile, mats);
  fern(pile, mats, [BEDROOM.fern.at[0], LEVEL, BEDROOM.fern.at[1]], 1.2);
  // A second rug by the wingback.
  const by = at((BOOKCASE[0] + BOOKCASE[1]) / 2, 3.2, LEVEL + 0.006);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(0.95, 40).rotateX(-Math.PI / 2), mats.rug);
  rug.position.set(...by);
  room.add(rug);
  // Worn and filled: the wood, brass and cloth, and the pale wall and floor, at the room's own fill;
  // at the lowest graphics level none of it.
  const worn = (material, how = {}) => wear(material, { ship: SHIP, room: 'room', ahead: 0, tint: '#FFF0E8', dirt: '#3A2A24', scale: 2, grime: 0.25, chips: 0, relief: 0.2, contrast: 1.2, mirror: 0.1, low: 0, ...how });
  for (const material of [mats.bedWood, mats.trunk, mats.linen, mats.throw, mats.cushion, mats.velvet, mats.velvetRed, mats.redBook, mats.blueBook, mats.pages, mats.pot, mats.books, mats.leather, mats.drawerWood, mats.fringe]) worn(material);
  for (const material of [mats.quilt, mats.drape, mats.plaid, mats.rug, mats.rugUnder, mats.tufted]) worn(material, { grime: 0.2, relief: 0.3 });
  for (const material of [mats.brass, mats.gilt, mats.gold, mats.frame]) worn(material, { grime: 0.15, mirror: 0.75, relief: 0.1 });
  worn(wall, { grime: 0.2, relief: 0.15, low: 0.3, under: 1.0 });
  worn(floor.material, { grime: 0.3, mirror: 0.2, relief: 0.15, fill: 0.5, tint: '#FFE4CC' });
  pile.done();
  bed(room, mats);
  const leaves = doors(room, mats);
  const zero = field(room, mats);

  const sky = new THREE.PointLight('#FFE8D8', SKY, 13, 1);
  sky.position.set(CX, LEVEL + 3.6, CZ);
  room.add(sky);
  const lamp = new THREE.PointLight('#FFC890', 1.6, 7, 1);
  lamp.position.set(...lampAt);
  room.add(lamp);
  // The room's shade in its creases and corners, baked from its own surfaces, but for the doors'
  // leaves, the turning oculus and what floats in the field.
  const painted = mats.pools.done(room);
  const table = at((BOOKCASE[0] + BOOKCASE[1]) / 2 - 0.42, 3.4, LEVEL + 1.04);
  const shine = sheen(room, [
    [...lampAt, 1.0],
    [table[0] - 0.06, table[1], table[2] - 0.05, 0.8],
    [BEDROOM.desk.at[0] - 0.52, LEVEL + 1.1, BEDROOM.desk.at[1] - 0.1, 0.6],
  ]);
  occlude(room, { skip: [...leaves, eye, ...zero.things, ...painted, ...shine], cell: 0.08 });
  cheaperLamps(room);
  return { eye, leaves, open: 0, lift: 0, ...zero, sky, base: sky.color.clone() };
}

// The oculus turns, the field breathes, the things in it drift and turn, and the doors slide
// apart while the owner is near them. Walking into the field lifts the owner (the plan's floor
// rises there); the ring brightens as they rise and the things in it gather round their eyes.
// The light from the oculus goes red with each stroke of the cloister bell.
const RED = new THREE.Color('#FF2A18');
const SKY = 4.4;                                    // the oculus light's strength
export function idle(t, parts, drive = {}) {
  if (!parts?.things) return;
  const bell = drive.cloister ? tollAt(t, Math.hypot(CX, CZ)) : 0;
  parts.sky.color.copy(parts.base).lerp(RED, bell);
  parts.sky.intensity = SKY * (1 + 0.8 * bell);
  parts.eye.rotation.y = t * 0.03;
  const breath = 0.5 + 0.5 * Math.sin(t * 0.7);
  const feet = drive.feet;
  const inField = feet && Math.hypot(feet.x - CX, feet.z - CZ) < FIELD;
  const rise = inField ? Math.min(1, Math.max(0, (feet.y - LEVEL) / ZERO.lift)) : 0;
  parts.ring.material.opacity = Math.min(1, 0.4 + 0.3 * breath + 0.3 * parts.lift + 0.6 * rise);
  parts.pool.material.opacity = 0.05 + 0.03 * breath + 0.12 * parts.lift + 0.2 * rise;
  parts.ring.scale.setScalar(1 + 0.04 * rise * Math.sin(t * 2.1));
  parts.things.forEach((thing, i) => {
    const { y, spin, x, z } = thing.userData;
    const swirl = t * 0.05 * (i % 2 ? 1 : -1);
    let px = CX + x * Math.cos(swirl) - z * Math.sin(swirl);
    let py = LEVEL + y + 0.07 * Math.sin(t * 0.5 + i * 1.7) + 0.5 * parts.lift;
    let pz = CZ + x * Math.sin(swirl) + z * Math.cos(swirl);
    if (rise > 0) {
      // Round the owner's head, slowly circling, each at its own height.
      const k = rise * rise * (3 - 2 * rise);
      const a = t * 0.25 + (i * TAU) / parts.things.length;
      const r = 0.55 + 0.1 * (i % 2);
      px += (feet.x + Math.sin(a) * r - px) * k;
      py += (feet.y + 1.45 + 0.25 * Math.sin(i * 2.1) + 0.04 * Math.sin(t * 0.9 + i) - py) * k;
      pz += (feet.z + Math.cos(a) * r - pz) * k;
    }
    thing.position.set(px, py, pz);
    thing.rotation.set(0.3 * Math.sin(t * 0.21 + i), t * spin * 3, 0.25 * Math.sin(t * 0.17 + i * 2));
  });
  const near = feet && Math.hypot(feet.x - CX, feet.z - (CZ + R)) < 3.0;
  const step = Math.min(0.1, Math.max(0, t - (parts.last ?? t)));
  parts.last = t;
  parts.open = near ? Math.min(1, parts.open + step * 1.6) : Math.max(0, parts.open - step);
  slide(parts.leaves, parts.open);
}

// A touch on the ring lifts everything in the field a little higher for a while.
export const controls = [{
  id: 'zero-field',
  part: 'zero-field',
  kind: 'field',
  label: 'Zero field',
  seconds: 6,
  move(p, parts) {
    if (parts) parts.lift = Math.sin(p * Math.PI);
  },
}];
