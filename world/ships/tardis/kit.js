// The TARDIS's shared kit: drawing helpers, shape helpers and the materials every part of the
// inside is built from. Every file in this folder may import from here; none changes it. A
// helper a builder needs that is not here is written in that builder's own file.
import { THREE, std, basic, cyl, canvasTex, sign, text, fitFont } from '../../../storyboard/rig.js';
import { metal, rust, bone } from './worn.js';

export const TAU = Math.PI * 2;
export const FACE = '"Gill Sans", "Gill Sans MT", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif';

///////////////
// Drawing
///////////////

export function ring(pen, x, y, r) {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.stroke();
}

export function disc(pen, x, y, r) {
  pen.beginPath();
  pen.arc(x, y, r, 0, TAU);
  pen.fill();
}

// Circular Gallifreyan: a ring of rings, dots and the strokes that join them.
export function gallifreyan(pen, x, y, r, color, seed) {
  pen.strokeStyle = color;
  pen.fillStyle = color;
  pen.lineWidth = Math.max(1, r * 0.05);
  ring(pen, x, y, r);
  pen.lineWidth = Math.max(1, r * 0.025);
  ring(pen, x, y, r * 0.86);
  for (let i = 0; i < 5; i += 1) {
    const a = seed * 1.3 + i * 1.257;
    const d = r * (0.42 + 0.12 * ((seed + i) % 3));
    const s = r * (0.13 + 0.05 * ((seed * 3 + i) % 4));
    const cx = x + Math.cos(a) * d;
    const cy = y + Math.sin(a) * d;
    ring(pen, cx, cy, s);
    if ((seed + i) % 2) disc(pen, cx + Math.cos(a) * s * 0.45, cy + Math.sin(a) * s * 0.45, s * 0.22);
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * s, cy + Math.sin(a) * s);
    pen.lineTo(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86);
    pen.stroke();
  }
  ring(pen, x, y, r * 0.2);
}

// Bronze wall with roundels set in a honeycomb, `across` roundels to the width of the canvas: each
// a black hexagonal frame edged with short fins round a round amber lens with rings (frames 40, 41).
export function drawRoundels(across) {
  return (pen, w, h) => {
    pen.fillStyle = '#9A7A40';
    pen.fillRect(0, 0, w, h);
    const s = w / across;
    for (let row = -1; row * s * 1.5 < h + s; row += 1) {
      for (let col = -1; col * s * 1.732 < w + s; col += 1) {
        const x = col * s * 1.732 + (row % 2 ? s * 0.866 : 0);
        const y = row * s * 1.5;
        drawRoundel(pen, x, y, s * 0.95, (row * 7 + col * 3) % 11 === 0);
      }
    }
  };
}

// One roundel drawn at (x, y), `r` to the frame's corners: the finned black frame, and the lit
// lens with its rings, or a dark plate where `plate` (41).
export function drawRoundel(pen, x, y, r, plate = false) {
  pen.strokeStyle = '#2A2420';
  pen.lineWidth = Math.max(1, r * 0.05);
  for (let k = 0; k < 36; k += 1) {
    const a = (k / 36) * TAU;
    const off = (((a % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3));
    const edge = (r * Math.cos(Math.PI / 6)) / Math.cos(off > Math.PI / 6 ? off - Math.PI / 3 : off);
    pen.beginPath();
    pen.moveTo(x + Math.cos(a) * edge * 0.98, y + Math.sin(a) * edge * 0.98);
    pen.lineTo(x + Math.cos(a) * edge * 1.1, y + Math.sin(a) * edge * 1.1);
    pen.stroke();
  }
  pen.fillStyle = '#16120E';
  pen.beginPath();
  for (let k = 0; k <= 6; k += 1) {
    const a = Math.PI / 6 + (k * Math.PI) / 3;
    if (k) pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    else pen.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  pen.fill();
  if (plate) {
    pen.fillStyle = '#2E241A';
    disc(pen, x, y, r * 0.5);
    return;
  }
  const lit = pen.createRadialGradient(x, y, 0, x, y, r * 0.52);
  lit.addColorStop(0, '#FFF2CC');
  lit.addColorStop(0.3, '#FFC060');
  lit.addColorStop(1, '#9A5A20');
  pen.fillStyle = lit;
  disc(pen, x, y, r * 0.52);
  pen.strokeStyle = 'rgba(150,90,30,0.55)';
  pen.lineWidth = Math.max(1, r * 0.03);
  for (const k of [0.2, 0.32, 0.44]) ring(pen, x, y, r * k);
}

// A floor of metal grating lit from beneath: worn bars over gaps that glow with the lamps
// under the floor. `across` and `along` are how often its tile repeats.
export function grated(across, along, color, light, strength) {
  const tile = (gap, bar, edge) => {
    const texture = canvasTex(128, 128, (pen, w, h) => {
      pen.fillStyle = gap;
      pen.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i += 1) {
        pen.fillStyle = bar;
        pen.fillRect(i * 16, 0, 6, h);
        pen.fillRect(0, i * 16 + 8, w, 4);
        if (edge) {
          pen.fillStyle = edge;
          pen.fillRect(i * 16, 0, 1, h);
        }
      }
    });
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(across, along);
    return texture;
  };
  const material = std(color, { rough: 0.55, metal: 0.25, emissive: light, ei: strength });
  material.map = tile('#2A1A0E', '#9C8668', '#D2BC94');
  material.emissiveMap = tile('#FFFFFF', '#000000');
  return material;
}

///////////////
// Shapes
///////////////

export const dummy = new THREE.Object3D();

// Pieces of one material joined into one mesh, keeping their normals and, where they all have
// them, their texture coordinates. An indexed piece is laid out flat first.
export function merge(parent, pieces, material) {
  pieces = pieces.map((piece) => (piece.index ? piece.toNonIndexed() : piece));   // the joined mesh has no index of its own
  let count = 0;
  for (const piece of pieces) count += piece.attributes.position.count;
  const mapped = pieces.every((piece) => piece.attributes.uv);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = mapped ? new Float32Array(count * 2) : null;
  let at = 0;
  for (const piece of pieces) {
    position.set(piece.attributes.position.array, at * 3);
    normal.set(piece.attributes.normal.array, at * 3);
    if (uv) uv.set(piece.attributes.uv.array, at * 2);
    at += piece.attributes.position.count;
    piece.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

// Many small pieces of one material drawn as one mesh. Each piece is [geometry, at, toward]:
// it is moved to `at` and turned so its +z faces `toward`, or left unturned without one.
export function batch(parent, pieces, material) {
  const made = pieces.map(([geometry, at, toward]) => {
    dummy.position.set(...at);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    if (toward) dummy.lookAt(...toward);
    dummy.updateMatrix();
    return (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(dummy.matrix);
  });
  return merge(parent, made, material);
}

// A heap of small parts in several materials, put one at a time and joined by material when done.
export function heap(parent) {
  const piles = new Map();
  return {
    put(material, geometry, at, turn = [0, 0, 0], size = [1, 1, 1]) {
      dummy.position.set(...at);
      dummy.rotation.set(...turn);
      dummy.scale.set(...size);
      dummy.updateMatrix();
      const piece = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(dummy.matrix);
      if (!piles.has(material)) piles.set(material, []);
      piles.get(material).push(piece);
    },
    done() {
      for (const [material, pieces] of piles) merge(parent, pieces, material);
    },
  };
}

// A round bar from a to b.
export function rod(parent, a, b, r, material, sides = 6) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const mesh = cyl(parent, r, r, from.distanceTo(to), material, 0, 0, 0, sides, false);
  mesh.position.copy(from).lerp(to, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return mesh;
}

// A tube along a smooth curve through `points`.
export function tube(parent, points, r, material, segs = 16, sides = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, r, sides, false), material);
  parent.add(mesh);
  return mesh;
}

// A coiled cord from a to b: `turns` loops of radius r about the line between them.
export function coil(parent, a, b, turns, r, thick, material) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const along = to.clone().sub(from);
  const side = new THREE.Vector3(0, 1, 0).cross(along).normalize();
  if (side.lengthSq() < 0.5) side.set(1, 0, 0);
  const up = along.clone().cross(side).normalize();
  const points = [];
  for (let i = 0; i <= turns * 10; i += 1) {
    const u = i / (turns * 10);
    const a2 = u * turns * TAU;
    points.push(from.clone().addScaledVector(along, u).addScaledVector(side, Math.cos(a2) * r).addScaledVector(up, Math.sin(a2) * r).toArray());
  }
  return tube(parent, points, thick, material, turns * 10, 4);
}

// A coral strut along a curve through `points`: ridged, twisting, thinning from r0 to r1 and
// flared where it grows from the floor.
export function coral(parent, points, r0, r1, material, segs, sides, seed) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segs, false);
  const position = [];
  const uv = [];
  const index = [];
  const c = new THREE.Vector3();
  const length = curve.getLength();
  for (let i = 0; i <= segs; i += 1) {
    const u = i / segs;
    curve.getPointAt(u, c);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const r = (r0 + (r1 - r0) * u) * (1 + 0.9 * (1 - u) ** 8) * (1 + 0.07 * Math.sin(u * 23 + seed) + 0.04 * Math.sin(u * 61 + seed * 2));
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * TAU;
      const k = r * (1 + 0.14 * Math.sin(a * 5 + u * 8 + seed) + 0.07 * Math.sin(a * 3 - u * 13) + 0.05 * Math.sin(a * 9 + u * 31));
      const cos = Math.cos(a) * k;
      const sin = Math.sin(a) * k;
      position.push(c.x + cos * n.x + sin * b.x, c.y + cos * n.y + sin * b.y, c.z + cos * n.z + sin * b.z);
      uv.push((j / sides) * Math.max(1, Math.round((TAU * (r0 + r1)) / 2 / 0.25)), (u * length) / 0.25 + seed);
    }
  }
  for (let i = 0; i < segs; i += 1) {
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  parent.add(mesh);
  return mesh;
}

///////////////
// The roundel
///////////////

// One roundel of the wall, as the frames show it close (40, 41, 33): a low black hexagonal frame,
// its face drawn with the short radial fins that edge it all round like a heat sink's, round a
// truly round lens with concentric rings, pale amber when lit. Some places hold a plain dark
// round plate instead (41). Facing +z, its middle at the origin, `d` the lens's width; the frame's
// corners are 0.95 d out, its face `proud` in front of the wall. Returns { frame, lens }, two
// geometries for a builder to set by the hundred into one heap with the materials `fins` and
// `lens` (or `plate`) from materials(): 36 and 14 triangles.
export function roundel(d, proud = 0.025) {
  const corner = d * 0.95;
  const hole = d * 0.52;
  const position = [];
  const uv = [];
  const index = [];
  const put = (x, y, z) => {
    position.push(x, y, z);
    uv.push(0.5 + x / (2 * corner), 0.5 + y / (2 * corner));
    return position.length / 3 - 1;
  };
  // The face: a ring of twelve quads from the round hole out to the hexagon's sides and corners.
  const rim = [];
  for (let k = 0; k < 12; k += 1) {
    const a = Math.PI / 6 + (k * Math.PI) / 6;
    const out = k % 2 ? corner * Math.cos(Math.PI / 6) : corner;
    rim.push([put(Math.cos(a) * hole, Math.sin(a) * hole, proud), put(Math.cos(a) * out, Math.sin(a) * out, proud)]);
  }
  for (let k = 0; k < 12; k += 1) {
    const [a, b] = rim[k];
    const [c, e] = rim[(k + 1) % 12];
    index.push(a, b, e, a, e, c);
  }
  // Its six outer sides, down to the wall.
  for (let k = 0; k < 6; k += 1) {
    const a0 = Math.PI / 6 + (k * Math.PI) / 3;
    const a1 = a0 + Math.PI / 3;
    const p = [put(Math.cos(a0) * corner, Math.sin(a0) * corner, proud), put(Math.cos(a0) * corner, Math.sin(a0) * corner, 0), put(Math.cos(a1) * corner, Math.sin(a1) * corner, proud), put(Math.cos(a1) * corner, Math.sin(a1) * corner, 0)];
    index.push(p[0], p[1], p[3], p[0], p[3], p[2]);
  }
  const frame = new THREE.BufferGeometry();
  frame.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  frame.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  frame.setIndex(index);
  frame.computeVertexNormals();
  const lens = new THREE.CircleGeometry(hole * 1.02, 14).translate(0, 0, proud * 0.4);
  return { frame, lens };
}

// What the roundels are made of: the frame's black face with its fins drawn on, the lens lit
// amber with its rings, and the dark plate. materials() hands them out as `fins`, `lens` and
// `plate`; a builder dims or tints `lens` for the flight light and the cloister bell.
function roundelMaterials() {
  // The frame's face: dark bronze, bevelled pale at its rim and round the hole, its radial fins
  // raised slats, each lit along one edge and shadowed along the other (40, 41).
  const fins = canvasTex(256, 256, (pen, w, h) => {
    const face = pen.createRadialGradient(w / 2, h / 2, w * 0.27, w / 2, h / 2, w * 0.5);
    face.addColorStop(0, '#9A7A4C');
    face.addColorStop(0.1, '#3A2A18');
    face.addColorStop(0.85, '#2E2214');
    face.addColorStop(1, '#7A603C');
    pen.fillStyle = face;
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 24; k += 1) {
      const a = (k / 24) * TAU;
      for (const [off, color, width] of [[0.035, '#0C0806', 5], [0, '#A88A5C', 4]]) {
        pen.strokeStyle = color;
        pen.lineWidth = width;
        pen.beginPath();
        pen.moveTo(w / 2 + Math.cos(a + off) * w * 0.3, h / 2 + Math.sin(a + off) * h * 0.3);
        pen.lineTo(w / 2 + Math.cos(a + off * 0.6) * w * 0.47, h / 2 + Math.sin(a + off * 0.6) * h * 0.47);
        pen.stroke();
      }
    }
    pen.strokeStyle = '#120C08';
    pen.lineWidth = 5;
    ring(pen, w / 2, h / 2, w * 0.285);
  });
  // The lens: a hot centre dying to dim amber and orange at its edge, with faint rings; clear
  // outside its circle, so a square of it is cut truly round (alphaTest).
  const rings = canvasTex(128, 128, (pen, w, h) => {
    const lit = pen.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.47);
    lit.addColorStop(0, '#FFF6D8');
    lit.addColorStop(0.2, '#FFE0A0');
    lit.addColorStop(0.55, '#F0A850');
    lit.addColorStop(0.85, '#B86E28');
    lit.addColorStop(1, '#7A4418');
    pen.fillStyle = lit;
    disc(pen, w / 2, h / 2, w * 0.47);
    pen.strokeStyle = 'rgba(150,84,30,0.45)';
    pen.lineWidth = 2;
    for (const k of [0.17, 0.27, 0.37]) ring(pen, w / 2, h / 2, w * k);
  });
  const frame = std('#FFFFFF', { rough: 0.5, metal: 0.4 });
  frame.map = fins;
  frame.bumpMap = fins;
  frame.bumpScale = 3;
  frame.emissive.set('#4A3218');
  frame.emissiveMap = fins;
  const lens = basic('#FFFFFF');
  lens.map = rings;
  lens.alphaTest = 0.5;
  return { fins: frame, lens, plate: std('#2E2418', { rough: 0.5, metal: 0.4 }) };
}

///////////////
// Skins
///////////////

// A number from 0 to 1 that is always the same for the same `n`.
export const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

// The coral's skin (frames 16, 19, 39): tan, rough and porous, crusted, stained brown in patches,
// with darker grooves running along its length. Drawn to repeat, as coral() lays its uv: across
// round the strut and along it, a unit every quarter metre. Used as the colour and the relief.
// A glowing bulb that reads round: its light falls off toward the rim it is seen at. Its idle
// sets the emissive colour.
function roundGlow() {
  const material = std('#2A1E10', { rough: 0.35, flat: false, emissive: '#FFC878', ei: 1 });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float face = abs(dot(normalize(vNormal), normalize(vViewPosition)));\n  totalEmissiveRadiance *= 0.3 + 0.95 * face * face;');
  };
  material.customProgramCacheKey = () => 'tardis-bulb';
  return material;
}

function coralSkin() {
  const texture = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#CCAE84';                      // warm bone to tan, the stipple and pits doing the work, not bark (the target's struts)
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 46; k += 1) {
      const x = hash(k * 3.7) * w;
      const y = hash(k * 5.3 + 1) * h;
      const r = 14 + hash(k * 7.1 + 2) * 46;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const stain = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        stain.addColorStop(0, k % 3 ? 'rgba(98,86,58,0.22)' : 'rgba(226,216,180,0.3)');
        stain.addColorStop(1, 'rgba(110,78,44,0)');
        pen.fillStyle = stain;
        pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
    pen.lineWidth = 3;
    for (let k = 0; k < 14; k += 1) {
      const x0 = hash(k * 9.1 + 4) * w;
      pen.strokeStyle = `rgba(120,92,52,${0.1 + 0.1 * hash(k * 2.3)})`;  // faint grooves along it, never a wood grain (19, 26)
      pen.beginPath();
      pen.moveTo(x0, 0);
      for (let y = 0; y <= h; y += 16) pen.lineTo(x0 + Math.sin(y * 0.05 + k) * 7 + Math.sin(y * 0.17 + k * 2) * 3, y);
      pen.stroke();
    }
    // Pits: small dark holes scattered over it, each with a pale lip on its lower side (the target).
    for (let k = 0; k < 90; k += 1) {
      const x = hash(k * 8.31 + 21) * w;
      const y = hash(k * 6.17 + 23) * h;
      const r = 1.2 + 3.2 * hash(k * 3.93 + 25) ** 2;
      pen.fillStyle = 'rgba(232,210,170,0.35)';
      disc(pen, x + 0.6, y + 0.9, r * 1.15);
      pen.fillStyle = 'rgba(48,30,14,0.75)';
      disc(pen, x, y, r);
    }
    // A fine gritty stipple, pale and dark, and thin crack lines across it (16, 39).
    for (let k = 0; k < 2600; k += 1) {
      const x = hash(k * 1.91 + 11) * w;
      const y = hash(k * 2.77 + 13) * h;
      const r = 0.4 + hash(k * 4.13 + 17) ** 3 * 1.3;
      pen.fillStyle = hash(k * 6.7) > 0.45 ? 'rgba(60,46,22,0.42)' : 'rgba(226,210,166,0.35)';
      disc(pen, x, y, r);
    }
    pen.lineWidth = 0.8;
    for (let k = 0; k < 22; k += 1) {
      let [x, y] = [hash(k * 3.3 + 7) * w, hash(k * 4.1 + 9) * h];
      pen.strokeStyle = 'rgba(96,74,36,0.2)';     // hairline cracks, not dark veins (39)
      pen.beginPath();
      pen.moveTo(x, y);
      for (let j = 0; j < 6; j += 1) {
        x += (hash(k * 9 + j * 1.3) - 0.5) * 22;
        y += (hash(k * 7 + j * 2.9) - 0.5) * 22;
        pen.lineTo(x, y);
      }
      pen.stroke();
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.25, 0.25);
  return texture;
}

// The wall panels' rough crusted bronze (40), to repeat about once a metre. A builder lays it on
// `mats.panel` and `mats.rib` with uv in metres.
export function crustSkin() {
  const texture = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#625A4C';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k += 1) {
      const x = hash(k * 2.1 + 1) * w;
      const y = hash(k * 3.9 + 2) * h;
      const r = 20 + hash(k * 5.7 + 3) * 50;
      const wash = pen.createRadialGradient(x, y, 0, x, y, r);
      wash.addColorStop(0, hash(k * 1.3) > 0.5 ? 'rgba(140,104,56,0.25)' : 'rgba(40,26,12,0.25)');
      wash.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = wash;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // Large dark stains run down it, wrapped round the tile so they carry on across it (41, 40).
    for (let k = 0; k < 9; k += 1) {
      const x = hash(k * 6.3 + 11) * w;
      const y = hash(k * 2.7 + 13) * h;
      const r = 60 + hash(k * 4.1 + 17) * 70;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const stain = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        stain.addColorStop(0, 'rgba(28,18,6,0.42)');
        stain.addColorStop(1, 'rgba(28,18,6,0)');
        pen.fillStyle = stain;
        pen.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
    // Hammered: shallow soft dents, dark in the hollow and fading out, so the bump reads as beaten
    // metal and not as an even speckle (40, 41).
    for (let k = 0; k < 140; k += 1) {
      const x = hash(k * 9.1 + 21) * w;
      const y = hash(k * 7.7 + 23) * h;
      const r = 5 + hash(k * 3.3 + 27) * 9;
      const dent = pen.createRadialGradient(x - r * 0.25, y - r * 0.25, 0, x, y, r);
      dent.addColorStop(0, 'rgba(26,16,6,0.34)');
      dent.addColorStop(0.6, 'rgba(26,16,6,0.12)');
      dent.addColorStop(1, 'rgba(26,16,6,0)');                                 // no lit rim: a rim drew each dent as a printed ring
      pen.fillStyle = dent;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let k = 0; k < 2600; k += 1) {
      const x = hash(k * 3.3 + 5) * w;
      const y = hash(k * 4.9 + 7) * h;
      const tone = hash(k * 8.7 + 3);
      pen.fillStyle = tone < 0.5 ? 'rgba(30,20,8,0.3)' : 'rgba(170,132,78,0.22)';
      pen.fillRect(x, y, 1 + hash(k * 6.1 + 9) * 1.5, 1 + hash(k * 7.3 + 1) * 1.5);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

///////////////
// Materials
///////////////

// The materials the inside is built from, made once for the whole inside and passed to every
// builder as `mats`. Share them: a new material for a part that looks like one of these costs a
// draw call and a shader.
export function materials() {
  const skin = coralSkin();
  const skinned = (color, rough) => {
    const material = std(color, { rough, flat: false });
    material.map = skin;
    material.bumpMap = skin;
    material.bumpScale = 0.8;
    return material;
  };
  return {
    // The metals worn by years of hands: grimed in the corners, rubbed and chipped at the edges (worn.js).
    brass: metal(std('#B8904A', { rough: 0.35, metal: 0.4, flat: false }), { bare: '#E8C878' }),
    copper: metal(std('#B0663C', { rough: 0.4, metal: 0.4, flat: false }), { bare: '#E0A070' }),
    bronze: std('#4A3420', { rough: 0.6, metal: 0.2, flat: false }),
    iron: metal(std('#2C2622', { rough: 0.5, metal: 0.3, flat: false }), { bare: '#6A625A', grime: 0.4 }),
    steel: metal(std('#98A0A2', { rough: 0.38, metal: 0.4, flat: false }), { bare: '#D0D4D2' }),
    drum: std('#2E241A', { rough: 0.6, metal: 0.2 }),
    frame: std('#6E4318', { rough: 0.6, metal: 0.2, side: THREE.DoubleSide }),
    recess: std('#4A2A0E', { rough: 0.8 }),
    bulkhead: std('#B47634', { rough: 0.8 }),
    // The coral room as the frames show it (design.md, "Lighting and materials").
    coral: bone(skinned('#E0CCB0', 0.92)),                                         // the coral's own skin, drawn: tan, porous, stained, grooved (16, 19, 39)
    coralDark: bone(skinned('#8E7A52', 0.95), { grime: 1 }),                                     // the same in shadow and stained darker, for roots, hollows and the undersides of limbs (16, 39)
    sand: skinned('#D6BE8A', 0.92),                                            // the struts and the console's legs: the roots' golden tan, never cream (19, 39, 44)
    panel: std('#B48C4A', { rough: 0.75, metal: 0.25 }),                       // the wall's lit bronze-gold rough panels between the ribs (17, 20, 33); crustSkin() for its crust
    rib: std('#8A6A3A', { rough: 0.7, metal: 0.3 }),                           // the broad raised bronze bands between the panels, up over the dome; never black (17, 20)
    boss: std('#17130F', { rough: 0.6, metal: 0.35 }),                         // a roundel's black finned frame, where it is not drawn with `fins` (40)
    ...roundelMaterials(),                                                     // fins, lens, plate: the roundel's frame, its lit lens and the dark plate (40, 41)
    amber: basic('#FFB45A'),                                                   // a small amber light, lit
    bulb: roundGlow(),                                                         // the lamp bars' round amber-white bulbs, hottest in the middle (31, 41, 43)
    band: std('#1C1814', { rough: 0.7, metal: 0.3 }),                          // the dark shelf round the wall at the console's height that carries them (39, 43)
    ceiling: basic('#E6DCC0'),                                                 // the small cream canopy round the rotor's top (17, 20, 21)
    mesh: std('#50585A', { rough: 0.5, metal: 0.5, side: THREE.DoubleSide }),  // the platform's grey steel mesh, dark over the dark, seen through (16, 23, 39)
    under: basic('#FFFFFF', { fog: false, side: THREE.DoubleSide }),           // the white light boxes under the platform, the only bright thing in the floor (16, 23, 24)
    rust: rust(std('#7E6248', { rough: 0.85, metal: 0.35 })),                      // the rails' thin rusty scaffold pipe, lit, its uprights and clamps (14, 21, 39, 44)
    sleeve: std('#141210', { rough: 0.9 }),                                    // the black sleeves on the lower rail (39)
    foam: std('#8A5E32', { rough: 0.5, flat: false, emissive: '#2A1A0A' }),     // the head rolls on the rails: tan leather like the seat's, a little darker, a slight sheen (the target)
    cream: std('#D8CBAA', { rough: 0.8 }),                                     // the console's rim, the bolster, the seat, the rotor's foot discs (19, 26, 29, 43)
    rubber: std('#1A1918', { rough: 0.62, flat: false }),                       // the round black cables and ribbed hoses hung in slack loops (17, 21, 31, 40)
    glass: basic('#B8F2DC', { opacity: 0.18 }),                                // the rotor's clear glass, pale green at rest, the tubes inside it plain to see (31)
    green: basic('#58E8B0'),                                                   // the console's top glowing green, through its glass insets only (29, 24)
  };
}

///////////////
// Fittings
///////////////

// A cable or hose hung from `a` to `b`, sagging `sag` metres below the straight line at its
// middle. The shell drapes them from the dome, the console round the rotor, the deck under the
// walkway (frames 17, 21, 31, 15).
export function cable(parent, a, b, sag, r, material, segs = 12) {
  const points = [];
  for (let i = 0; i <= 8; i += 1) {
    const u = i / 8;
    points.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u]);
  }
  return tube(parent, points, r, material, segs, 6);
}

///////////////
// Sketches
///////////////

// Plain stand-ins for a part not built yet. A builder replaces them with the real thing.

// A board with a name on it, facing `facing` (a yaw: 0 faces +z, toward the viewer at +z).
export function nameBoard(parent, words, at, facing = 0) {
  return sign(parent, 2.4, 0.5, (pen, w, h) => {
    pen.fillStyle = '#1A120C';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#C29A52';
    pen.lineWidth = 4;
    pen.strokeRect(3, 3, w - 6, h - 6);
    text(pen, words, w / 2, h * 0.68, { font: fitFont(pen, words, w * 0.9, Math.round(h * 0.5), FACE, 600, 3), color: '#F0D9A8', align: 'center', track: '3px' });
  }, { x: at[0], y: at[1], z: at[2], ry: facing, ppm: 100, fog: false, double: true });
}

// Ribs of a round-walled corridor along a line through `points` ([x, z]) on a floor at `y`: a
// strip of grating underfoot, an arch every `every` metres and a lamp strip overhead.
export function ribs(parent, points, y, radius, axis, every, mats) {
  const floor = grated(4, 1, '#8A7660', '#FF9A45', 0.5);
  const lamp = basic('#FFD8A0');
  const pile = heap(parent);
  const chord = Math.sqrt(radius * radius - axis * axis);
  const low = Math.asin(axis / radius);             // how far below level the arch runs down to the floor
  const arch = new THREE.TorusGeometry(radius, 0.05, 4, 18, Math.PI + 2 * low).rotateZ(-low);
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az] = points[i];
    const [bx, bz] = points[i + 1];
    const length = Math.hypot(bx - ax, bz - az);
    const turn = Math.atan2(bx - ax, bz - az);
    const mid = [(ax + bx) / 2, y, (az + bz) / 2];
    pile.put(floor, new THREE.PlaneGeometry(chord * 2, length).rotateX(-Math.PI / 2), [mid[0], y + 0.01, mid[2]], [0, turn, 0]);
    pile.put(lamp, new THREE.BoxGeometry(0.3, 0.03, length), [mid[0], y + axis + radius - 0.05, mid[2]], [0, turn, 0]);
    const count = Math.max(1, Math.round(length / every));
    for (let k = 0; k <= count; k += 1) pile.put(mats.brass, arch, [ax + ((bx - ax) * k) / count, y + axis, az + ((bz - az) * k) / count], [0, turn, 0]);
  }
  pile.done();
}

// Plain round walls `r` from `at` ([x, y, z], y the floor), `tall` high, open where `gaps`
// ([[angle, half width in radians], ...], angles as atan2(x, z)) say, with a floor.
export function roundRoom(parent, at, r, tall, gaps, color) {
  const wall = std(color, { rough: 0.85, side: THREE.BackSide });
  const sorted = gaps.map(([a, w]) => [((a % TAU) + TAU) % TAU, w]).sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < sorted.length; i += 1) {
    const from = sorted[i][0] + sorted[i][1];
    const to = (i + 1 < sorted.length ? sorted[i + 1][0] : sorted[0][0] + TAU) - (i + 1 < sorted.length ? sorted[i + 1][1] : sorted[0][1]);
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, tall, Math.max(6, Math.round((to - from) * 8)), 1, true, from, to - from), wall);
    mesh.position.set(at[0], at[1] + tall / 2, at[2]);
    parent.add(mesh);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), grated(r, r, '#8A7660', '#FF9A45', 0.35));
  floor.position.set(at[0], at[1] + 0.005, at[2]);
  parent.add(floor);
  return wall;
}

// Plain square walls round a rectangle `half` either side of `at` ([x, y, z], y the floor),
// `tall` high, with a gap `gap` wide wherever `doors` ([[x, z], ...]) touch a wall, and a floor.
export function squareRoom(parent, at, half, tall, doors, gap, color) {
  const wall = std(color, { rough: 0.85, side: THREE.DoubleSide });
  const [cx, y, cz] = at;
  const sides = [
    { from: [cx - half[0], cz + half[1]], to: [cx + half[0], cz + half[1]] },
    { from: [cx + half[0], cz + half[1]], to: [cx + half[0], cz - half[1]] },
    { from: [cx + half[0], cz - half[1]], to: [cx - half[0], cz - half[1]] },
    { from: [cx - half[0], cz - half[1]], to: [cx - half[0], cz + half[1]] },
  ];
  for (const { from, to } of sides) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const dir = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    const cuts = doors.map(([x, z]) => (x - from[0]) * dir[0] + (z - from[1]) * dir[1]).filter((u, i) => {
      const [x, z] = doors[i];
      const off = Math.abs((x - from[0]) * dir[1] - (z - from[1]) * dir[0]);
      return off < 0.6 && u > 0 && u < length;
    }).sort((p, q) => p - q);
    const pieces = [];
    let start = 0;
    for (const u of cuts) {
      pieces.push([start, u - gap / 2]);
      start = u + gap / 2;
    }
    pieces.push([start, length]);
    for (const [u0, u1] of pieces) {
      if (u1 - u0 < 0.01) continue;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(u1 - u0, tall), wall);
      const mid = (u0 + u1) / 2;
      mesh.position.set(from[0] + dir[0] * mid, y + tall / 2, from[1] + dir[1] * mid);
      mesh.rotation.y = Math.atan2(dir[0], dir[1]) - Math.PI / 2;
      parent.add(mesh);
    }
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(half[0] * 2, half[1] * 2).rotateX(-Math.PI / 2), grated(half[0], half[1], '#8A7660', '#FF9A45', 0.35));
  floor.position.set(cx, y + 0.005, cz);
  parent.add(floor);
  return wall;
}

// A line kept as written, read back when shown.
export const said = (text) => atob(text);
