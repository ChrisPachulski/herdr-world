// The console room's floors and what stands on them: the round platform of steel mesh on its
// wheel of radial beams, lit white from the light boxes under it; the pit round it and the steps
// down to it at the back; the walkway from the doors and the landing at its head; the open iron
// stair round the wall from the landing over the ladder up to the gallery over the doors' end;
// the iron ladder on the wall from the pit to the stair's landing; the rusty pipe rails with their yellow foam rolls; the
// cables and clutter under the walkway; and the jump seat. Every measurement is read from
// plan.js. The design this follows is written out in the ship's design file.
import { THREE, std, basic, canvasTex, glow } from '../../../storyboard/rig.js';
import { TAU, heap, merge, cable, coil } from './kit.js';
import { leather, rust, plain } from './worn.js';
import { PIT, LANDING, FOOT, HEAD, WIDE, LAND, DECK, WALL, STAIR, STEPS, WELL, BENCH, SEAT, PERCH, GALLERY, CLIMB, climbY, LADDER, ladderAt, rampY, BULKHEAD, PIPES, HOLE as OPENING } from './plan.js';

const FACE = BULKHEAD.face;                         // the flat wall round the doors, which the landing meets
const WALL_FOOT = WALL - 0.02;                      // where brackets meet the wall
const TILE = [0.4, 0.35];                           // one tile of the mesh: eight holes across, eight rows of them
const SPOKES = 12;                                  // the platform's radial beams
const RING = DECK - 1.5;                            // the platform's inner ring beam
const BOXES = [1.15, DECK - 0.12];                  // the light boxes run from here out to the edge
const PIT_STRIPS = 24;                              // the long white light strips under the pit's grating, all round (16, 23)
const LOW = -0.5;                                   // the light boxes' tops, under the mesh
// How hard each outer bay's box burns, spoke by spoke: some blaze, some glow, some are dark, never
// an even sheet (16, 22, 23, 24).
const BURNS = [1, 0.25, 0.8, 1, 0.1, 0.55, 1, 0.3, 0.9, 0.15, 1, 0.6];
const heat = (i) => (BURNS[i] >= 0.75 ? 'hot' : BURNS[i] >= 0.4 ? 'warm' : 'dark');
const TROUGH = PIT - 0.45;                          // the floor of the hole under the walkway
const HOLE = { ...OPENING, z1: FACE };              // the hole in the pit under the walkway (plan.js)
const RAIL = { r: DECK - 0.08, top: 1.0, mid: 0.55, pipe: 0.025, post: 0.018 };  // the pipe's and the uprights' radii: 5 cm pipe on slim uprights (39, 44)
// The platform's rails, in three sections (frames 14, 16, 21): bearings from, to.
const SECTIONS = [[Math.asin((WIDE + 0.27) / RAIL.r), 1.4], [1.9, Math.PI - Math.asin((STEPS.half - 0.02) / RAIL.r)]];  // the first starts beside the walkway's rail, the second ends at the back steps'
// Runs of yellow foam on the top pipe: section, the bearing the run starts at, how many rolls.
const FOAM = [[0, SECTIONS[0][0] + 0.03, 4], [0, 0.96, 5], [1, 1.98, 5], [1, 2.45, 4]];
const TREADS = 9;                                   // the open stair's treads, 0.1 m apart: no more than half that off the slope the feet walk
// The hole in the landing the ladder comes up through: either side of the ladder, and how far in.
export const HATCH = { half: LADDER.half, r0: LADDER.hatch, r1: PERCH.r1 };  // as far in from the ladder as the eye needs to come up through it
const HELM = [SEAT.eye[0], SEAT.eye[2]];             // where the pilot stands at the console, on the floor
const WELL_TOP = Math.max(WELL.foot, DECK + 0.02);  // where the well's cut in the pit starts: under the platform there is no pit

const hash = (n) => {
  const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return s - Math.floor(s);
};
const at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
// A point [x, y, z] under the platform as [x, z], moved out sideways to the well's wall if it falls
// in the well's mouth.
const offWell = ([x, , z]) => {
  const along = x * Math.sin(STAIR) + z * Math.cos(STAIR);
  const side = x * Math.cos(STAIR) - z * Math.sin(STAIR);
  if (Math.abs(side) >= WELL.wall || along < WELL.foot || along > WELL.head) return [x, z];
  const out = Math.sign(side) * WELL.wall;
  return [along * Math.sin(STAIR) + out * Math.cos(STAIR), along * Math.cos(STAIR) - out * Math.sin(STAIR)];
};
const across = (a) => [Math.cos(a), 0, -Math.sin(a)];  // along the round, toward lower bearings
const plus = (p, d, k = 1) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

///////////////
// Drawing
///////////////

// Steel mesh: a plate punched with round holes in rows, the holes cut clean through (alpha), the
// plate's lands worn paler at their edges. Eight holes across, eight rows down, more than half of
// it open, so the light boxes under it show bright through it (16, 23).
function drawMesh(pen, w, h, open = 0.4) {
  pen.fillStyle = '#8C8A86';                         // grey steel; each floor's material tones it
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i += 1) {
    pen.fillStyle = hash(i) > 0.5 ? 'rgba(60,56,50,0.25)' : 'rgba(210,214,212,0.18)';
    pen.fillRect(hash(i * 3.1) * w, hash(i * 5.7) * h, 2 + 5 * hash(i * 7.3), 2 + 5 * hash(i * 9.1));
  }
  const dx = w / 8;
  const dy = h / 8;
  pen.globalCompositeOperation = 'destination-out';
  for (let row = 0; row <= 8; row += 1) {
    for (let col = -1; col <= 8; col += 1) {
      const x = (col + (row % 2) * 0.5 + 0.25) * dx;
      const y = (row + 0.5) * dy;
      pen.beginPath();
      pen.arc(x, y, dx * open, 0, TAU);
      pen.fill();
    }
  }
  pen.globalCompositeOperation = 'source-over';
}

// The dark under the pit's grating: near black, a little warmer toward the wall where the wall
// lamps reach, and a pale spill round the platform's foot where the light boxes leak out.
function drawBelow(size) {
  return (pen, w, h) => {
    pen.fillStyle = '#060504';
    pen.fillRect(0, 0, w, h);
    const s = w / size;
    const pool = (x, z, r, color) => {
      const cx = (x / size + 0.5) * w;
      const cy = (z / size + 0.5) * h;
      const light = pen.createRadialGradient(cx, cy, 0, cx, cy, r * s);
      light.addColorStop(0, color);
      light.addColorStop(1, 'rgba(0,0,0,0)');
      pen.fillStyle = light;
      pen.fillRect(0, 0, w, h);
    };
    pen.globalCompositeOperation = 'lighter';
    const spill = pen.createRadialGradient(w / 2, h / 2, (DECK - 0.1) * s, w / 2, h / 2, (DECK + 1.6) * s);
    spill.addColorStop(0, 'rgba(190,198,208,0.55)');
    spill.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = spill;
    pen.fillRect(0, 0, w, h);
    // The long strips themselves are boxes under the grating (pit()); here the ring of light along the wall's foot.
    pen.strokeStyle = 'rgba(200,214,226,0.4)';
    pen.lineWidth = 0.22 * s;
    pen.beginPath();
    pen.arc(w / 2, h / 2, 8.7 * s, 0, TAU);
    pen.stroke();
    for (let i = 0; i < 18; i += 1) {
      const a = (i / 18) * TAU + 0.1;
      const p = at(a, 9.6 - 1.2 * hash(i), 0);
      pool(p[0], p[2], 1.1 + 0.8 * hash(i * 2.3), `rgba(150,90,40,${0.12 + 0.12 * hash(i * 4.1)})`);
    }
    pen.globalCompositeOperation = 'source-over';
  };
}

// The jump seat's worn cream-tan vinyl: stained, scuffed, crazed with cracks, a seam round it.
function drawVinyl(pen, w, h) {
  pen.fillStyle = '#DCCA9A';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i += 1) {
    const r = 8 + 40 * hash(i * 2.7);
    const x = hash(i * 1.3) * w;
    const y = hash(i * 3.9) * h;
    const stain = pen.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, hash(i) > 0.6 ? 'rgba(200,176,130,0.16)' : 'rgba(250,242,220,0.25)');
    stain.addColorStop(1, 'rgba(0,0,0,0)');
    pen.fillStyle = stain;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  pen.strokeStyle = 'rgba(150,124,84,0.3)';
  pen.lineWidth = 1;
  for (let i = 0; i < 12; i += 1) {
    let x = hash(i * 5.3) * w;
    let y = hash(i * 9.1) * h;
    pen.beginPath();
    pen.moveTo(x, y);
    for (let k = 0; k < 5; k += 1) {
      x += (hash(i * 17 + k) - 0.5) * 22;
      y += (hash(i * 23 + k) - 0.5) * 22;
      pen.lineTo(x, y);
    }
    pen.stroke();
  }
  pen.strokeStyle = 'rgba(90,66,32,0.5)';
  pen.lineWidth = 2;
  pen.setLineDash([5, 4]);
  pen.strokeRect(w * 0.05, h * 0.05, w * 0.9, h * 0.9);
  pen.setLineDash([]);
}

// The glare of a lit bay as it shows through the mesh from above (16, 23): the holes blazing white,
// the lands a dim steel. Added over the mesh, so it stays bright where the holes are finer than a
// pixel and the mesh's own alpha would average the light down to grey.
function drawGlare(pen, w, h) {
  pen.fillStyle = '#7A8684';
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = '#FFFFFF';
  const dx = w / 8;
  const dy = h / 8;
  for (let row = 0; row <= 8; row += 1) {
    for (let col = -1; col <= 8; col += 1) {
      pen.beginPath();
      pen.arc((col + (row % 2) * 0.5 + 0.25) * dx, (row + 0.5) * dy, dx * 0.45, 0, TAU);
      pen.fill();
    }
  }
}

// One cell of a light box: a lamp behind smoked amber glass, a pale gold heart that falls off
// through amber to a deep brown at the box's lip, with the lamp's two tubes just showing.
function drawLamp(pen, w, h) {
  pen.fillStyle = '#2A1206';
  pen.fillRect(0, 0, w, h);
  pen.save();
  pen.translate(w / 2, h * 0.46);
  pen.scale(1, h / w);
  const heart = pen.createRadialGradient(0, 0, 0, 0, 0, w * 0.62);
  heart.addColorStop(0, '#FFE9BE');
  heart.addColorStop(0.22, '#FFC878');
  heart.addColorStop(0.5, '#D9822E');
  heart.addColorStop(0.8, '#7A3A10');
  heart.addColorStop(1, 'rgba(42,18,6,0)');
  pen.fillStyle = heart;
  pen.fillRect(-w / 2, -w / 2, w, w);
  pen.restore();
  for (const y of [0.34, 0.58]) {
    const tube = pen.createLinearGradient(0, h * (y - 0.07), 0, h * (y + 0.07));
    tube.addColorStop(0, 'rgba(255,240,208,0)');
    tube.addColorStop(0.5, 'rgba(255,240,208,0.85)');
    tube.addColorStop(1, 'rgba(255,240,208,0)');
    pen.fillStyle = tube;
    pen.fillRect(w * 0.16, h * (y - 0.07), w * 0.68, h * 0.14);
  }
}

// The green the pump fills under the console: a soft ring over the middle light boxes.
function drawPool(pen, w, h) {
  const m = w / 2;
  const fill = pen.createRadialGradient(m, m, m * 0.4, m, m, m);
  fill.addColorStop(0, 'rgba(255,255,255,0)');
  fill.addColorStop(0.25, 'rgba(255,255,255,0.9)');
  fill.addColorStop(0.7, 'rgba(255,255,255,0.7)');
  fill.addColorStop(1, 'rgba(255,255,255,0)');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
}

///////////////
// Shapes
///////////////

const UP = new THREE.Vector3(0, 1, 0);
const aim = new THREE.Object3D();

// A flat four-sided piece through a, b, c, d, facing up.
function quad(a, b, c, d) {
  const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
  const [p, q, r, s] = n.y < 0 ? [a, d, c, b] : [a, b, c, d];
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...p, ...q, ...r, ...p, ...r, ...s], 3));
  geometry.computeVertexNormals();
  return geometry;
}

// A band round the room between r0 and r1 from bearing a0 to a1, in `steps` pieces, its floor
// at y(a).
function band(r0, r1, a0, a1, y, steps) {
  const pieces = [];
  for (let i = 0; i < steps; i += 1) {
    const u = a0 + ((a1 - a0) * i) / steps;
    const v = a0 + ((a1 - a0) * (i + 1)) / steps;
    pieces.push(quad(at(u, r0, y(u)), at(u, r1, y(u)), at(v, r1, y(v)), at(v, r0, y(v))));
  }
  return pieces;
}

// Texture coordinates laid flat in metres, one mesh tile to TILE, so the mesh is the same size
// on every floor.
function planar(geometry) {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = flat.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    uv[i * 2] = p.getX(i) / TILE[0];
    uv[i * 2 + 1] = p.getZ(i) / TILE[1];
  }
  flat.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return flat;
}

// Texture coordinates that fit one picture to a piece of a band: across it from bearing a0 to a1,
// and out along it from r0 to r1.
function fitted(geometry, r0, r1, a0, a1) {
  const p = geometry.attributes.position;
  const uv = new Float32Array(p.count * 2);
  const middle = (a0 + a1) / 2;
  for (let i = 0; i < p.count; i += 1) {
    const off = Math.atan2(p.getX(i), p.getZ(i)) - middle;
    uv[i * 2] = 0.5 + Math.atan2(Math.sin(off), Math.cos(off)) / (a1 - a0);
    uv[i * 2 + 1] = (Math.hypot(p.getX(i), p.getZ(i)) - r0) / (r1 - r0);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

// A round bar from a to b, put on a heap.
function bar(pile, material, a, b, r, sides = 6) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()));
  pile.put(material, new THREE.CylinderGeometry(r, r, from.distanceTo(to), sides, 1, true), from.clone().lerp(to, 0.5).toArray(), [turn.x, turn.y, turn.z]);
}

// A square beam `w` wide and `h` deep from a to b (not upright), put on a heap.
function beam(pile, material, a, b, w, h) {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  aim.position.copy(from).lerp(to, 0.5);
  aim.lookAt(to);
  pile.put(material, new THREE.BoxGeometry(w, h, from.distanceTo(to)), aim.position.toArray(), [aim.rotation.x, aim.rotation.y, aim.rotation.z]);
}

// An upright post of square section from y0 to y1.
function post(pile, material, x, z, y0, y1, w, turn = 0) {
  pile.put(material, new THREE.BoxGeometry(w, y1 - y0, w), [x, (y0 + y1) / 2, z], [0, turn, 0]);
}

// A pipe round the room's middle at radius r and height y, from bearing a0 to a1.
function arc(pile, material, r, a0, a1, y, thick, radial = 5) {
  const pipe = new THREE.TorusGeometry(r, thick, radial, Math.max(4, Math.round((a1 - a0) * r * 3)), a1 - a0);
  pipe.rotateX(Math.PI / 2);
  pipe.rotateY(a1 - Math.PI / 2);
  pile.put(material, pipe, [0, y, 0]);
}

// A lumpy ball for a foam roll: an icosphere whose points are pushed in and out by a hash of where
// they are, so shared corners move together and it stays closed. `v` picks the variant.
function lump(v) {
  // A soft roll: a sphere stretched along the pipe later, swelled, dented and pitted by where each
  // point lies, so neighbouring points move together and it reads lumpy and matte (14, 21, 39).
  const geometry = new THREE.SphereGeometry(1, 10, 7);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + 0.04 * Math.sin(x * 3.1 + v * 1.7) * Math.cos(z * 2.7 + v) + 0.025 * Math.sin(y * 4.3 + v * 2.3);   // smooth stuffed rolls, barely uneven (the target)
    p.setXYZ(i, x * k, y * k, z * k);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A flat pad: a box of `w`, `h` and `d` with its edges eased a little, not puffed (21, 26, 27).
function pad(w, h, d) {
  const geometry = new THREE.BoxGeometry(w, h, d, 4, 2, 4);
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const nx = (2 * p.getX(i)) / w;
    const nz = (2 * p.getZ(i)) / d;
    const top = p.getY(i) > 0;
    if (top) p.setY(i, p.getY(i) * (1 - 0.25 * Math.max(nx * nx, nz * nz) ** 4));
  }
  geometry.computeVertexNormals();
  return geometry;
}

// A cable or coil the kit's fittings make, taken off the throwaway group it was built in and put
// on a heap.
const loose = new THREE.Group();
function hang(pile, material, mesh) {
  loose.remove(mesh);
  pile.put(material, mesh.geometry, [0, 0, 0]);
  mesh.geometry.dispose();
}

///////////////
// Materials
///////////////

// The steel mesh the floors are made of, its holes cut clean through, so the light boxes and the
// dark show through. Alpha to coverage with no alpha test: close to, the holes are cut sharp; far
// off, where the holes are finer than a pixel and the picture's alpha is their average, the
// floor is drawn that much see-through, as the real mesh looks. `tone` darkens it for the pit's
// iron.
function meshFloor(texture, tone, cut = 0) {
  const material = std(tone, { rough: 0.6, metal: 0.3, side: THREE.DoubleSide });
  material.map = texture;
  material.alphaToCoverage = !cut;
  material.alphaTest = cut;
  // The platform's mesh is blended by its alpha as well, so wherever the holes are finer than a
  // pixel the white under it still shows through in the share they are open, on any renderer;
  // and the white from the boxes catches the lands' edges, so the steel reads grey from above.
  material.transparent = cut > 0;
  material.emissive.set('#000000');
  return material;
}

///////////////
// The platform
///////////////

// Light coming up through a mesh floor: drawn over the mesh, added to it, strongest through the
// holes and seen face on, fading out toward grazing angles where the mesh's lands close up.
function seenThrough(color, strength, map) {
  return new THREE.ShaderMaterial({
    uniforms: { tint: { value: new THREE.Color(color) }, strength: { value: strength }, map: { value: map } },
    vertexShader: 'varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vUv = uv; vNormal = normalMatrix * normal; vView = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: 'uniform vec3 tint; uniform float strength; uniform sampler2D map; varying vec2 vUv; varying vec3 vNormal; varying vec3 vView; void main() { float facing = abs(dot(normalize(vNormal), normalize(vView))); float hole = 1.0 - texture2D(map, vUv).a; gl_FragColor = vec4(tint * strength * smoothstep(0.22, 0.8, facing) * mix(0.18, 1.0, hole), 1.0); }',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

// The round platform: steel mesh on a wheel of twelve radial beams, a ring beam at RING and the
// edge ring, braced across each bay; under it the white light boxes between the beams, so the
// spokes show dark against white, and the dark drum round it all down to the pit. The pool of
// green the pump fills lies over the middle boxes. Returns the pool's material.
function platform(room, mats, floors, pile, glare) {
  floors.push(new THREE.CircleGeometry(DECK, 64).rotateX(-Math.PI / 2));
  const bay = TAU / SPOKES;
  for (let i = 0; i < SPOKES; i += 1) {
    const a = i * bay;
    beam(pile, mats.iron, at(a, 1.15, -0.13), at(a, DECK - 0.05, -0.13), 0.09, 0.22);
    // A lighter spoke down the middle of every outer bay, and braces crossing each half of it, so
    // the light under the mesh shows in small cells between black beams, not as one wedge (16, 22, 23, 24).
    beam(pile, mats.iron, at(a + bay / 2, RING, -0.12), at(a + bay / 2, DECK - 0.05, -0.12), 0.07, 0.2);
    for (const [s0, s1] of [[0.04, bay / 2 - 0.04], [bay / 2 + 0.04, bay - 0.04]]) {
      beam(pile, mats.iron, at(a + s0, DECK - 0.15, -0.09), at(a + s1, RING + 0.12, -0.09), 0.05, 0.12);
      beam(pile, mats.iron, at(a + s1, DECK - 0.15, -0.09), at(a + s0, RING + 0.12, -0.09), 0.05, 0.12);
    }
    // Legs under the edge down to the pit; one that would come down in the well's mouth stands
    // beside it instead, in line with the shaft's wall, clear of a body going down the stair.
    post(pile, mats.iron, ...offWell(at(a + bay / 2, DECK - 0.25, 0)), TROUGH, -0.24, 0.12, a + bay / 2);
  }
  // The two lighter rings across the outer bays are drawn coarser: under the mesh no one sees their facets.
  for (const [r, thick, per] of [[1.15, 0.06, 14], [RING, 0.07, 14], [RING + (DECK - RING) / 3, 0.05, 8], [RING + (2 * (DECK - RING)) / 3, 0.05, 8], [DECK - 0.04, 0.08, 14]]) pile.put(mats.iron, new THREE.TorusGeometry(r, thick, 4, Math.round(r * per)).rotateX(Math.PI / 2), [0, -0.1, 0]);
  // The light boxes (16, 22, 23, 24): green-teal ones under the console in every bay, and a white
  // one filling every outer bay between the ring beam and the edge, each a wedge clipped between
  // its two spokes with a dark gap under every beam, so the wheel reads black over the light.
  const lit = { hot: [], warm: [], dark: [] };
  const teal = [];
  const bays = { hot: [[], [], []], warm: [[], [], []], dark: [[], [], []] };  // each by its three rings of cells, inner to outer
  const spill = { hot: [], warm: [], dark: [] };
  const gap = 0.09;
  const mid = (RING + DECK) / 2;
  for (let i = 0; i < SPOKES; i += 1) {
    const a0 = i * bay + gap / BOXES[0];
    teal.push(...band(BOXES[0], RING - 0.1, a0, (i + 1) * bay - gap / BOXES[0], () => LOW, 4));
    // Each outer bay in six cells, split by its middle spoke and the two ring beams, a dark gap
    // under every beam so the light shows between them (16, 22, 23).
    const third = (DECK - 0.14 - (RING + 0.1)) / 3;
    for (const [h0, h1] of [[i * bay, (i + 0.5) * bay], [(i + 0.5) * bay, (i + 1) * bay]]) {
      for (let k = 0; k < 3; k += 1) {
        const r0 = RING + 0.1 + k * third + (k ? 0.05 : 0);
        const r1 = RING + 0.1 + (k + 1) * third - (k < 2 ? 0.05 : 0);
        const [b0, b1] = [h0 + gap / mid, h1 - gap / mid];
        lit[heat(i)].push(...band(r0, r1, b0, b1, () => LOW, 2).map((g) => fitted(g, r0, r1, b0, b1)));
        spill[heat(i)].push(...band(r0 + 0.03, r1 - 0.03, b0 + 0.02, b1 - 0.02, () => LOW + 0.25, 2));
        bays[heat(i)][k].push(...band(r0 - 0.01, r1 + 0.01, h0 + 0.06 / mid, h1 - 0.06 / mid, () => 0.012, 2));
      }
    }
    // A hot box blooms up through the mesh (16, 24).
    if (heat(i) === 'hot') glow(room, '#FFB468', 1.2, ...at((i + 0.5) * bay, mid, 0.06), 0.3);
  }
  const lamp = canvasTex(128, 128, drawLamp);
  for (const [cells, tone] of [[lit.hot, '#FFFFFF'], [lit.warm, '#A89A8C'], [lit.dark, '#4A423A']]) {
    const box = basic(tone, { fog: false, side: THREE.DoubleSide });
    box.map = lamp;
    merge(room, cells, box);
  }
  // Each lit box's light blows up through the mesh as a faint amber haze over its bay.
  merge(room, spill.hot, basic('#FFB060', { fog: false, opacity: 0.18, depthWrite: false, additive: true, side: THREE.DoubleSide }));
  merge(room, spill.warm, basic('#FFA050', { fog: false, opacity: 0.08, depthWrite: false, additive: true, side: THREE.DoubleSide }));
  merge(room, teal, basic('#1E9C80', { fog: false, side: THREE.DoubleSide }));
  // The dark under the boxes.
  const dark = basic('#050403');
  const floor = new THREE.Mesh(new THREE.CircleGeometry(DECK - 0.06, 48).rotateX(-Math.PI / 2), dark);  // a little in from the edge, clear of a head going down the stair under it
  floor.position.y = LOW - 0.04;
  room.add(floor);
  // The edge stays open: the lower floor and its light strips show past it, between the legs (16, 22).
  pile.put(mats.iron, new THREE.CylinderGeometry(DECK, DECK, 0.12, 64, 1, true), [0, -0.11, 0]);
  // The pump's green, over the middle boxes.
  const pool = basic('#3CF0B0', { opacity: 0, depthWrite: false });
  pool.map = canvasTex(128, 128, drawPool);
  const sheet = new THREE.Mesh(new THREE.CircleGeometry(RING + 0.35, 40).rotateX(-Math.PI / 2), pool);
  sheet.position.y = LOW + 0.02;
  sheet.renderOrder = 1;
  room.add(sheet);
  return { pool, bays };
}

///////////////
// The pit
///////////////

// The pit round the platform: dark iron mesh over the dark, cut away round the platform, under the
// walkway and for the well; the iron coaming round the well and the pipes along the wall's foot.
function pit(room, mats, pitFloors, pile, glare) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, WALL_FOOT + 0.12, 0, TAU, false);
  // The platform, the well's mouth and the hole under the walkway, as one cut (in the shape's x,
  // -z), so no sliver of floor is left across the well where it meets the platform's edge.
  const edge = DECK - 0.02;
  const join = Math.sqrt(edge ** 2 - HOLE.z0 ** 2);
  const cut = new THREE.Path();
  const from = Math.atan2(join, HOLE.z0);
  const reach = Math.asin(WELL.half / edge);        // the bearings either side of the stair where the well's sides meet the edge
  const onWell = (r, w, y = 0) => [r * Math.sin(STAIR) + w * Math.cos(STAIR), y, r * Math.cos(STAIR) - w * Math.sin(STAIR)];
  const round = [];
  let past = false;
  for (let i = 0; i <= 72; i += 1) {
    const a = from + ((TAU - 2 * from) * i) / 72;
    if (Math.abs(a - STAIR) < reach) continue;
    if (a > STAIR && !past) {
      round.push(at(STAIR - reach, edge, 0), onWell(WELL.head, -WELL.half), onWell(WELL.head, WELL.half), at(STAIR + reach, edge, 0));
      past = true;
    }
    round.push(at(a, edge, 0));
  }
  round.forEach((p, i) => (i ? cut.lineTo(p[0], -p[2]) : cut.moveTo(p[0], -p[2])));
  for (const [x, z] of [[-HOLE.x, HOLE.z0], [-HOLE.x, HOLE.z1], [HOLE.x, HOLE.z1], [HOLE.x, HOLE.z0]]) cut.lineTo(x, -z);
  shape.holes.push(cut);
  const ground = new THREE.ShapeGeometry(shape, 48).rotateX(-Math.PI / 2);
  pitFloors.push(ground.clone().translate(0, PIT, 0));
  const below = basic('#FFFFFF', { fog: false });
  const size = 2 * (WALL_FOOT + 0.2);
  below.map = canvasTex(512, 512, drawBelow(size));
  // The ground's texture coordinates are its own x and -z, in metres: fit the picture to them.
  below.map.repeat.set(1 / size, 1 / size);
  below.map.offset.set(0.5, 0.5);
  const under = new THREE.Mesh(ground, below);
  under.position.y = PIT - 0.09;
  room.add(under);
  // The long white light strips under the grating, radiating all round (16, 23), skipped where the
  // hole under the walkway and the well open the pit.
  const strips = [];
  const inHole = (x, z) => Math.abs(x) < HOLE.x + 0.3 && z > HOLE.z0 - 0.3;
  for (let i = 0; i < PIT_STRIPS; i += 1) {
    const a = (i / PIT_STRIPS) * TAU + 0.13;
    const r0 = DECK + 0.5 + 0.3 * hash(i * 1.9);
    const r1 = WALL - 1.0 - 0.3 * hash(i * 4.3);
    const mid = (r0 + r1) / 2;
    const [cx, , cz] = at(a, mid, 0);
    let skip = false;
    for (let k = 0; k <= 8; k += 1) {
      const [px, , pz] = at(a, r0 + ((r1 - r0) * k) / 8, 0);
      const off = Math.atan2(px, pz) - STAIR;      // the bearing's turn off the stair's, taken the short way round
      if (inHole(px, pz) || (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.32 && Math.hypot(px, pz) < WELL.head + 0.4)) skip = true;
    }
    if (skip || inHole(cx, cz)) continue;
    pile.put(mats.under, new THREE.BoxGeometry(0.2, 0.03, r1 - r0), [cx, PIT - 0.07, cz], [0, a, 0]);
    const side = across(a);
    // Each strip shows through the grating as a few short patches, not one long stripe (16, 23).
    for (let k = 0; k < 2; k += 1) {
      const s0 = r0 + ((r1 - r0) * (k + 0.1 + 0.2 * hash(i * 7.1 + k))) / 2;
      const s1 = s0 + ((r1 - r0) * (0.3 + 0.2 * hash(i * 3.3 + k))) / 2;
      strips.push(planar(quad(plus(at(a, s0, PIT - 0.04), side, 0.08), plus(at(a, s0, PIT - 0.04), side, -0.08), plus(at(a, s1, PIT - 0.04), side, -0.08), plus(at(a, s1, PIT - 0.04), side, 0.08))));
    }
  }
  merge(room, strips, basic('#FFD8A8', { opacity: 0.32, additive: true, fog: false, depthWrite: false })).renderOrder = 2;
  // The coaming round the well, on its two sides. Its foot, under the platform's edge, is left
  // open: a head going down the stair passes through there.
  const turn = [0, STAIR, 0];
  const mid = (WELL.head + WELL_TOP) / 2;
  for (const sx of [-1, 1]) pile.put(mats.iron, new THREE.BoxGeometry(0.12, 0.14, WELL.head - WELL_TOP + 0.2), onWell(mid, sx * (WELL.half + 0.06), PIT + 0.05), turn);
  // Pipes along the foot of the wall, a fat one and a thin one, rust and iron, clamped down, in
  // runs with gaps between them; the gap across from the doors is where the pit's floor runs on to
  // the wall (plan.js MOUTH), and the gap behind the well's head is where it is walked round (PIPES).
  for (const [a0, a1] of PIPES) {
    arc(pile, mats.rust, WALL - 0.3, a0, a1, PIT + 0.13, 0.11, 6);
    arc(pile, mats.iron, WALL - 0.58, a0 + 0.04, a1 - 0.04, PIT + 0.07, 0.05, 4);
    for (let a = a0 + 0.12; a < a1; a += 0.3) pile.put(mats.iron, new THREE.BoxGeometry(0.06, 0.28, 0.5), at(a, WALL - 0.44, PIT + 0.12), [0, a, 0]);
  }
}

///////////////
// The walkway, the landing and the back steps
///////////////

// A rail of rusty pipe through `points` (the tops of its uprights): the top pipe, a mid pipe
// RAIL.mid lower, slim round uprights at every point (44).
function pipeRail(pile, mats, points, foot, thin = 1) {
  for (let i = 0; i < points.length; i += 1) {
    const [x, y, z] = points[i];
    bar(pile, mats.rust, [x, foot(points[i]), z], [x, y + 0.03, z], RAIL.post * thin, 6);
    // A clamp where the upright meets each pipe.
    for (const drop of [0, RAIL.top - RAIL.mid]) pile.put(mats.rust, new THREE.CylinderGeometry(RAIL.pipe * thin + 0.008, RAIL.pipe * thin + 0.008, 0.03, 6), [x, y - drop, z]);
    if (i === 0) continue;
    const prev = points[i - 1];
    bar(pile, mats.rust, prev, points[i], RAIL.pipe * thin);
    bar(pile, mats.rust, plus(prev, [0, -(RAIL.top - RAIL.mid), 0]), plus(points[i], [0, -(RAIL.top - RAIL.mid), 0]), RAIL.pipe * 0.7 * thin);
  }
}

// The walkway down from the landing to the platform, and the landing inside the doors with the
// step off its left end onto the stair: mesh on iron stringers and cross beams, posts down to the
// hole beneath, a rusty pipe rail each side (frames 15, 14).
function walkway(mats, floors, pile) {
  const z0 = FOOT;
  floors.push(quad([-WIDE, 0, z0], [WIDE, 0, z0], [WIDE, LANDING, HEAD], [-WIDE, LANDING, HEAD]));
  for (const sx of [-1, 1]) beam(pile, mats.iron, [sx * (WIDE + 0.04), -0.14, z0], [sx * (WIDE + 0.04), LANDING - 0.14, HEAD], 0.08, 0.26);
  for (let k = 0; k <= 6; k += 1) {
    const z = z0 + ((HEAD - z0) * k) / 6;
    pile.put(mats.iron, new THREE.BoxGeometry(2 * WIDE, 0.06, 0.06), [0, rampY(z) - 0.05, z]);
  }
  // The landing.
  floors.push(quad([-LAND, LANDING, HEAD], [LAND, LANDING, HEAD], [LAND, LANDING, FACE], [-LAND, LANDING, FACE]));
  for (const sx of [-1, 1]) pile.put(mats.iron, new THREE.BoxGeometry(0.08, 0.26, FACE - HEAD), [sx * (LAND + 0.04), LANDING - 0.14, (HEAD + FACE) / 2]);
  pile.put(mats.iron, new THREE.BoxGeometry(2 * LAND + 0.16, 0.26, 0.08), [0, LANDING - 0.14, HEAD]);
  for (let k = 1; k < 4; k += 1) pile.put(mats.iron, new THREE.BoxGeometry(2 * LAND, 0.06, 0.06), [0, LANDING - 0.05, HEAD + ((FACE - HEAD) * k) / 4]);
  for (let k = 1; k < 5; k += 1) pile.put(mats.iron, new THREE.BoxGeometry(0.06, 0.06, FACE - HEAD), [-LAND + (k * 2 * LAND) / 5, LANDING - 0.06, (HEAD + FACE) / 2]);
  // Posts down into the hole.
  for (const sx of [-1, 1]) {
    post(pile, mats.iron, sx * (LAND - 0.3), HEAD + 0.4, TROUGH, LANDING - 0.27, 0.16);
    post(pile, mats.iron, sx * (LAND - 0.3), FACE - 0.3, TROUGH, LANDING - 0.27, 0.16);
    post(pile, mats.iron, sx * (WIDE - 0.2), (FOOT + HEAD) / 2, TROUGH, rampY((FOOT + HEAD) / 2) - 0.27, 0.12);
  }
  // The rails: up the walkway each side, and round the landing's open edges to the wall.
  const onRamp = (x, z) => [x, rampY(z) + RAIL.top, z];
  const onLanding = (x, z) => [x, LANDING + RAIL.top, z];
  const footOf = (p) => (p[2] <= HEAD + 0.01 && Math.abs(p[0]) < WIDE + 0.01 ? rampY(p[2]) : LANDING);
  for (const sx of [-1, 1]) {
    const x = sx * (WIDE - 0.04);
    pipeRail(pile, mats, [onRamp(x, FOOT + 0.12), onRamp(x, FOOT + (HEAD - FOOT) * 0.33), onRamp(x, FOOT + (HEAD - FOOT) * 0.67), onLanding(x, HEAD + 0.04), onLanding(sx * (LAND - 0.04), HEAD + 0.04)], footOf);
  }
  pipeRail(pile, mats, [onLanding(LAND - 0.04, HEAD + 0.04), onLanding(LAND - 0.04, (HEAD + FACE) / 2), onLanding(LAND - 0.04, FACE - 0.1)], footOf);
  pipeRail(pile, mats, [onLanding(-LAND + 0.04, HEAD + 0.04), onLanding(-LAND + 0.04, (HEAD + FACE) / 2), onLanding(-LAND + 0.04, FACE - 0.1)], footOf);
}

// The steps down from the back of the platform into the pit, toward the corridor: five mesh
// treads between iron stringers, a rusty pipe rail each side.
function backSteps(mats, floors, pile) {
  const count = 5;
  const run = (STEPS.top - STEPS.bottom) / (count + 1);
  for (let i = 0; i < count; i += 1) {
    const z = STEPS.top - (i + 1) * run;
    const y = (PIT * (i + 1)) / (count + 1);
    floors.push(quad([-STEPS.half, y, z + run / 2 + 0.01], [STEPS.half, y, z + run / 2 + 0.01], [STEPS.half, y, z - run / 2 - 0.01], [-STEPS.half, y, z - run / 2 - 0.01]));
    pile.put(mats.iron, new THREE.BoxGeometry(STEPS.half * 2, 0.05, 0.05), [0, y - 0.025, z + run / 2]);
  }
  // The head of the steps, level with the platform, from inside its edge to the first tread, so
  // there is no gap between the platform's round edge and the steps.
  floors.push(quad([-STEPS.half, 0, STEPS.top + 0.14], [STEPS.half, 0, STEPS.top + 0.14], [STEPS.half, 0, STEPS.top - run / 2 + 0.02], [-STEPS.half, 0, STEPS.top - run / 2 + 0.02]));
  for (const sx of [-1, 1]) beam(pile, mats.iron, [sx * (STEPS.half + 0.03), -0.16, STEPS.top + 0.1], [sx * (STEPS.half + 0.03), PIT - 0.1, STEPS.bottom], 0.06, 0.3);
  for (const sx of [-1, 1]) {
    const x = sx * (STEPS.half - 0.02);
    pipeRail(pile, mats, [[x, RAIL.top, STEPS.top + 0.06], [x, RAIL.top + PIT / 2, (STEPS.top + STEPS.bottom) / 2], [x, PIT + RAIL.top, STEPS.bottom]], (p) => PIT * Math.min(1, Math.max(0, (STEPS.top - p[2]) / (STEPS.top - STEPS.bottom))));
  }
}

///////////////
// The rails round the platform
///////////////

// Three sections of rusty pipe rail round the platform's edge, the walkway's head, the back steps
// and most of the left side left open; yellow foam rolls bound round the top pipe at the
// walkway's head and by the seat, and black rubber sleeves on the lower pipe (14, 16, 21).
function platformRails(mats, pile) {
  for (const [i, [a0, a1]] of SECTIONS.entries()) {
    arc(pile, mats.rust, RAIL.r, a0, a1, RAIL.top, RAIL.pipe, 10);
    arc(pile, mats.rust, RAIL.r, a0, a1, RAIL.mid, RAIL.pipe * 0.7, 8);
    const count = Math.max(2, Math.round(((a1 - a0) * RAIL.r) / 1.2) + 1);
    for (let k = 0; k < count; k += 1) {
      const a = a0 + ((a1 - a0) * k) / (count - 1);
      const [x, , z] = at(a, RAIL.r, 0);
      bar(pile, mats.rust, [x, 0, z], [x, RAIL.top + 0.03, z], RAIL.post, 6);
    }
  }
  // Four lumpy rolls, each a different squashed ball, put on the pipe in fat split lengths, a
  // forearm thick and four or five to a run (14, 21, 26, 39).
  const rolls = [0, 1, 2, 3].map((v) => lump(v));
  for (const [s, from, count] of FOAM) {
    const a1 = SECTIONS[s][1];
    for (let k = 0; k < count; k += 1) {
      const seed = s * 13 + from * 7 + k;
      const a = from + (k * 0.27) / RAIL.r + 0.006 * hash(seed * 2.1);
      if (a > a1 - 0.08) break;
      const fat = 0.085 * (0.92 + 0.16 * hash(seed));
      pile.put(mats.foam, rolls[Math.floor(hash(seed * 3.3) * 4)], at(a, RAIL.r, RAIL.top + 0.012 * (hash(seed * 5.5) - 0.5)), [0.12 * (hash(seed * 7.7) - 0.5), a, -Math.PI / 2 + 0.08 * (hash(seed * 9.1) - 0.5)], [fat, 0.125 + 0.012 * hash(seed * 1.7), fat * (0.88 + 0.2 * hash(seed * 4.9))]);
    }
  }
}

///////////////
// The stair and the gallery
///////////////

// The open steel stair round the wall (frames 15, 44): from the small landing over the ladder's
// head, deep in on the left, it climbs back toward the doors to the gallery over the doors' end.
// Mesh treads with no risers on two curved black stringers, wall brackets under them, a rusty pipe
// rail on the inner side; the landing and the gallery mesh on iron brackets from the wall, the
// rail on along their inner edges and across their ends, and the hatch the ladder comes up through.
function stairAndGallery(mats, floors, pile) {  // `floors` takes the treads, the landing's and the gallery's mesh
  const run = (CLIMB.head - CLIMB.foot) / TREADS;
  const slope = (a) => climbY(Math.sin(a), Math.cos(a));
  for (let k = 0; k < TREADS; k += 1) {
    const lo = CLIMB.foot + k * run - run * 0.02;
    const hi = CLIMB.foot + (k + 1) * run + run * 0.02;
    const y = PERCH.y + ((GALLERY.y - PERCH.y) * (k + 0.5)) / TREADS;
    floors.push(...band(CLIMB.r0, CLIMB.r1, lo, hi, () => y, 2));
    for (const a of [lo, hi]) beam(pile, mats.rust, at(a, CLIMB.r0, y - 0.015), at(a, CLIMB.r1, y - 0.015), 0.015, 0.025);  // thin edges, so the mesh reads open (15)
  }
  // The stringers, following the slope a little under the treads.
  const along = 10;
  for (const r of [CLIMB.r0 - 0.03, CLIMB.r1 + 0.03]) {
    for (let i = 0; i < along; i += 1) {
      const u = CLIMB.foot + ((CLIMB.head - CLIMB.foot) * i) / along;
      const v = CLIMB.foot + ((CLIMB.head - CLIMB.foot) * (i + 1)) / along;
      beam(pile, mats.iron, at(u, r, slope(u) - 0.2), at(v, r, slope(v) - 0.2), 0.05, 0.22);
    }
  }
  // The landing at the stair's foot, with the hatch cut out of it over the ladder, and the
  // gallery on from the stair's head over the doors' end.
  const low = () => PERCH.y;
  floors.push(...band(PERCH.r0, PERCH.r1, PERCH.end, LADDER.a - HATCH.half, low, 1));
  floors.push(...band(PERCH.r0, PERCH.r1, LADDER.a + HATCH.half, CLIMB.foot, low, 3));
  floors.push(...band(PERCH.r0, HATCH.r0, LADDER.a - HATCH.half, LADDER.a + HATCH.half, low, 1));
  floors.push(...band(GALLERY.r0, GALLERY.r1, CLIMB.head, GALLERY.end, () => GALLERY.y, 6));
  for (const r of [PERCH.r0 - 0.03, PERCH.r1 + 0.03]) {
    arc(pile, mats.iron, r, PERCH.end, CLIMB.foot, PERCH.y - 0.1, 0.06, 4);
    arc(pile, mats.iron, r, CLIMB.head, GALLERY.end, GALLERY.y - 0.1, 0.06, 4);
  }
  for (const a of [LADDER.a - HATCH.half, LADDER.a + HATCH.half]) beam(pile, mats.iron, at(a, HATCH.r0, PERCH.y - 0.06), at(a, PERCH.r1, PERCH.y - 0.06), 0.05, 0.12);
  beam(pile, mats.iron, at(LADDER.a - HATCH.half, HATCH.r0, PERCH.y - 0.06), at(LADDER.a + HATCH.half, HATCH.r0, PERCH.y - 0.06), 0.05, 0.12);
  for (const [a, y] of [[PERCH.end, PERCH.y], [GALLERY.end, GALLERY.y]]) pile.put(mats.iron, new THREE.BoxGeometry(0.08, 0.2, WALL_FOOT - PERCH.r0), at(a, (WALL_FOOT + PERCH.r0) / 2, y - 0.1), [0, a, 0]);
  // Brackets from the wall: an arm under the deck or the stringers and a strut below it.
  const brackets = [];
  for (let a = CLIMB.foot + 0.08; a < CLIMB.head; a += 0.14) brackets.push([a, slope(a) - 0.3]);
  for (let a = CLIMB.head + 0.06; a < GALLERY.end; a += 0.13) brackets.push([a, GALLERY.y - 0.16]);
  for (let a = CLIMB.foot - 0.06; a > PERCH.end; a -= 0.13) if (Math.abs(a - LADDER.a) > HATCH.half + 0.04) brackets.push([a, PERCH.y - 0.16]);
  for (const [a, y] of brackets) {
    beam(pile, mats.iron, at(a, WALL_FOOT, y), at(a, PERCH.r0 - 0.05, y), 0.06, 0.08);
    beam(pile, mats.iron, at(a, WALL_FOOT, y - 0.7), at(a, PERCH.r0 + 0.25, y - 0.04), 0.05, 0.05);
  }
  // The rail on the inner edge: from the wall across the landing's far end, along it, up the
  // stair, along the gallery and across its end to the wall.
  const r = PERCH.r0 - 0.06;                        // over the inner stringer, just off the walkable band, so feet stopped at its edge never reach it
  const path = [at(PERCH.end + 0.04, PERCH.r1 + 0.28, PERCH.y + RAIL.top)];
  for (let i = 0; i <= 3; i += 1) {
    const a = PERCH.end + 0.04 + ((CLIMB.foot - PERCH.end - 0.04) * i) / 3;
    path.push(at(a, r, slope(a) + RAIL.top));
  }
  for (let i = 1; i <= 6; i += 1) {
    const a = CLIMB.foot + ((CLIMB.head - CLIMB.foot) * i) / 6;
    path.push(at(a, r, slope(a) + RAIL.top));
  }
  for (let i = 1; i <= 4; i += 1) {
    const a = CLIMB.head + ((GALLERY.end - 0.04 - CLIMB.head) * i) / 4;
    path.push(at(a, r, GALLERY.y + RAIL.top));
  }
  path.push(at(GALLERY.end - 0.04, GALLERY.r1 + 0.28, GALLERY.y + RAIL.top));
  pipeRail(pile, mats, path, (p) => climbY(p[0], p[2]), 0.6);
}

///////////////
// The ladder
///////////////

// The iron ladder on the wall left of the console (frames 21, 30): two flat stiles 0.45 apart
// stood off the wall on brackets, round rungs every 0.3 m, from the pit floor up through the
// landing's hatch to a metre above it. Its foot and its head are each a group of their own, by
// which the ladder is worked. Returns them.
function ladder(room, mats, pile) {
  const a = LADDER.a;
  const r = LADDER.wall - 0.02;
  const side = across(a);
  const top = PERCH.y + 1.0;
  // The foot's group is the lowest 1.5 m only: the owner stands under a metre off the wall to work
  // it, and a group much taller would hold the eye inside its surrounds, where nothing near is
  // pointed at (cabin.js aimAt).
  const FOOT_TOP = PIT + 1.5;
  const ends = [['tardis-ladder-foot', PIT, FOOT_TOP], ['tardis-ladder-head', PERCH.y - 0.3, top]];
  const groups = ends.map(([name, y0, y1]) => {
    const group = new THREE.Group();
    group.name = name;
    group.position.set(...at(a, r, (y0 + y1) / 2));
    room.add(group);
    return { group, pile: heap(group), y0, y1 };
  });
  const onPile = (y) => groups.find((g) => y >= g.y0 && y <= g.y1) ?? null;
  const put = (material, geometry, p, turn) => {
    const owner = onPile(p[1]);
    if (owner) owner.pile.put(material, geometry, [p[0] - owner.group.position.x, p[1] - owner.group.position.y, p[2] - owner.group.position.z], turn);
    else pile.put(material, geometry, p, turn);
  };
  // The stiles, in lengths that fall in the foot, the middle and the head.
  const cuts = [PIT, FOOT_TOP, PERCH.y - 0.3, top];
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const mid = (cuts[i] + cuts[i + 1]) / 2;
    for (const sx of [-1, 1]) put(mats.iron, new THREE.BoxGeometry(0.035, cuts[i + 1] - cuts[i] - 0.004, 0.07), plus(at(a, r, mid), side, sx * 0.225), [0, a, 0]);
  }
  for (const sx of [-1, 1]) put(mats.iron, new THREE.BoxGeometry(0.03, 0.03, 0.08), plus(at(a, r, top), side, sx * 0.225), [0, a, 0]);
  const rung = new THREE.CylinderGeometry(0.022, 0.022, 0.45, 8, 1, true);  // dark iron, thick enough to read from the platform (30)
  for (let y = PIT + 0.3; y < top - 0.05; y += 0.3) put(mats.iron, rung, at(a, r, y), [0, a, -Math.PI / 2]);
  // Brackets standing it off the wall.
  for (const y of [PIT + 0.4, 0.6, PERCH.y + 0.7]) {
    for (const sx of [-1, 1]) put(mats.iron, new THREE.BoxGeometry(0.03, 0.04, WALL_FOOT + 0.04 - r), plus(at(a, (r + WALL_FOOT + 0.04) / 2, y), side, sx * 0.225), [0, a, 0]);
  }
  for (const g of groups) g.pile.done();
  return groups.map((g) => g.group);
}

///////////////
// Under the walkway
///////////////

// The hole in the pit under the walkway (frame 15): a dark floor below the pit's, walled round,
// heaped with cable runs and hoses, coiled hoses, a few crates, a dust sheet and broken panels.
function clutter(room, mats, pile) {
  pile.put(mats.drum, new THREE.BoxGeometry(2 * HOLE.x, 0.04, HOLE.z1 - HOLE.z0), [0, TROUGH - 0.02, (HOLE.z0 + HOLE.z1) / 2]);
  for (const sx of [-1, 1]) pile.put(mats.iron, new THREE.BoxGeometry(0.06, PIT - TROUGH, HOLE.z1 - HOLE.z0), [sx * HOLE.x, (PIT + TROUGH) / 2, (HOLE.z0 + HOLE.z1) / 2]);
  pile.put(mats.iron, new THREE.BoxGeometry(2 * HOLE.x, PIT - TROUGH, 0.06), [0, (PIT + TROUGH) / 2, HOLE.z0]);
  pile.put(mats.iron, new THREE.BoxGeometry(2 * HOLE.x, PIT - TROUGH + 0.3, 0.06), [0, (PIT + TROUGH) / 2, HOLE.z1 - 0.03]);
  const y = TROUGH + 0.03;
  // Light coming up through the walkway's mesh (15): long white strips on the floor of the hole
  // either side, and two hung under the ramp.
  for (const sx of [-1, 1]) {
    pile.put(mats.under, new THREE.BoxGeometry(0.16, 0.03, HOLE.z1 - HOLE.z0 - 0.6), [sx * 2.1, TROUGH + 0.05, (HOLE.z0 + HOLE.z1) / 2]);
    beam(pile, mats.under, [sx * 0.6, rampY(FOOT + 0.3) - 0.3, FOOT + 0.3], [sx * 0.6, rampY(HEAD - 0.1) - 0.3, HEAD - 0.1], 0.14, 0.03);
  }
  // Cable runs along the hole, some lying in it, some hung from under the walkway.
  for (let i = 0; i < 16; i += 1) {
    const x = -2.4 + 4.8 * hash(i * 3.3);
    const r = 0.03 + 0.03 * hash(i * 5.1);
    const thick = r > 0.035 ? mats.rubber : i % 3 ? mats.rubber : mats.iron;
    hang(pile, thick, cable(loose, [x, y + r, HOLE.z0 + 0.4 + 0.8 * hash(i)], [x + (hash(i * 7) - 0.5) * 1.6, y + r, HOLE.z1 - 0.3 - 0.8 * hash(i * 2)], -0.06, r, thick, 14));
  }
  for (let i = 0; i < 8; i += 1) {
    const z = 4.5 + 0.55 * i;
    const sx = i % 2 ? 1 : -1;
    const top = [sx * (LAND - 0.55), rampY(z) - 0.2, z];
    hang(pile, mats.rubber, cable(loose, top, [sx * (1.6 + 0.8 * hash(i)), y + 0.03, z + 0.6], 0.25, 0.035, mats.rubber, 10));
  }
  // Coiled hoses lying on the floor.
  for (const [x, z, turns] of [[-1.7, 6.2, 4], [1.9, 8.6, 3], [0.5, 5.2, 3]]) hang(pile, mats.rubber, coil(loose, [x, y, z], [x, y + 0.14, z], turns, 0.3, 0.03, mats.rubber));
  // Crates, a dust sheet heaped up, and broken panels leaning on the walls.
  for (const [x, z, w, h, d, turn, material] of [[-2.2, 8.7, 0.6, 0.45, 0.5, 0.2, mats.drum], [-2.15, 8.25, 0.42, 0.32, 0.4, -0.3, mats.bronze], [2.15, 6.9, 0.55, 0.5, 0.55, 0.5, mats.drum], [1.2, 9.2, 0.5, 0.38, 0.45, 0.1, mats.steel]]) pile.put(material, new THREE.BoxGeometry(w, h, d), [x, TROUGH + h / 2, z], [0, turn, 0]);
  pile.put(mats.cream, new THREE.IcosahedronGeometry(0.5, 1), [-0.6, TROUGH + 0.08, 7.6], [0, 0.7, 0], [1.2, 0.22, 0.8]);
  for (const [x, z, turn, lean] of [[2.6, 5.4, Math.PI / 2, 0.35], [-2.62, 7.3, -Math.PI / 2, -0.3], [0.3, 9.62, 0, 0.25]]) pile.put(mats.panel, new THREE.BoxGeometry(1.0, 0.7, 0.04), [x - 0.1 * Math.sign(x), TROUGH + 0.32, z], [lean, turn, 0.15]);
}

///////////////
// The jump seat
///////////////

// The jump seat (frames 21, 22, 23, 24, 26, 27, 33): the one seat in every frame is a salvaged
// two-place bench on one pedestal by the console, turned toward the helm. Two fat rounded squabs
// and two tall rounded backs side by side in worn, cracked cream-tan vinyl, on a steel frame; a
// bent-tube foot rest at the front; a round foot plate bolted to the mesh.
// A cushion: a rounded box w by h by d, a sphere pushed out toward its box, soft at every edge.
function cushion(w, h, d, sag = 0, seed = 0, segs = [16, 10]) {
  const geometry = new THREE.SphereGeometry(1, ...segs).rotateZ(Math.PI / 2);   // its poles on the pad's ends, so no seam gathers to a point on its face (19, 22, 26)
  const p = geometry.attributes.position;
  const push = (v) => Math.sign(v) * Math.abs(v) ** 0.22;     // squared off, its corners and edges soft (the target)
  for (let i = 0; i < p.count; i += 1) {
    const x = push(p.getX(i));
    const y = push(p.getY(i));
    const z = push(p.getZ(i));
    // A little sunk in the middle of its face where it is sat on, its sides near true.
    const dent = sag * Math.max(0, 1 - x * x) * Math.max(0, 1 - z * z) * (y > 0 ? 1 : 0.3);
    const slump = 1 + 0.015 * Math.sin(x * 3 + seed * 2.1) * Math.cos(z * 2.4 + seed);
    p.setXYZ(i, (x * w * slump) / 2, (y * h) / 2 - dent * h, (z * d * slump) / 2);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// The piping round a cushion's face: a thin round welt along the rounded rectangle where its face
// meets its sides, the face across `axis` ('y' a squab's top, 'z' a back's front).
function piping(w, h, d, axis) {
  const [a, b, off] = axis === 'y' ? [w / 2, d / 2, h * 0.43] : [w / 2, h / 2, d * 0.43];
  const c = Math.min(a, b) * 0.3;
  const points = [];
  for (const [cx, cy, a0] of [[a - c, b - c, 0], [-(a - c), b - c, Math.PI / 2], [-(a - c), -(b - c), Math.PI], [a - c, -(b - c), Math.PI * 1.5]]) {
    for (let k = 0; k <= 4; k += 1) {
      const t = a0 + (k / 4) * (Math.PI / 2);
      const [u, v] = [cx + Math.cos(t) * c, cy + Math.sin(t) * c];
      points.push(axis === 'y' ? new THREE.Vector3(u, off, v) : new THREE.Vector3(u, v, off));
    }
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 16, 0.009, 3, true);
}

function jumpSeat(room, mats) {
  const seat = new THREE.Group();
  seat.position.set(BENCH[0], 0, BENCH[1]);
  seat.rotation.y = Math.atan2(HELM[0] - BENCH[0], HELM[1] - BENCH[1]);
  room.add(seat);
  const vinyl = leather(std('#8E6232', { rough: 0.38, metal: 0.04, flat: false, emissive: '#6A4422' }), { grime: 0.45, relief: 0.35, dirt: '#5A3A1E' });  // tan leather with a slight sheen and a few creases, darker in its seams (the target; worn.js)
  vinyl.emissiveIntensity = 0.36;                 // a warm fill from the lit wall behind, so the squab tops read tan in the shade of the console (the target)
  // The console's green glow falls on the squabs too, but leather under it reads as tan leather
  // in the warm room (the target): the light it gives back (linear) is pulled toward a warm tan of about the same weight.
  const worn = plain ? null : vinyl.onBeforeCompile;
  const kept = vinyl.customProgramCacheKey?.call(vinyl) ?? '';
  if (worn) vinyl.onBeforeCompile = (shader, renderer) => {
    worn?.call(vinyl, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'float seatLight = dot(outgoingLight, vec3(0.3, 0.55, 0.15));\nseatLight *= mix(0.8, 1.7, smoothstep(0.03, 0.3, seatLight));\noutgoingLight = mix(outgoingLight, seatLight * vec3(1.55, 0.84, 0.36), 0.9);\n#include <opaque_fragment>');
  };
  if (worn) vinyl.customProgramCacheKey = () => kept + '-tan-worn';
  const welt = std('#7A5430', { rough: 0.45, metal: 0.04, flat: false, emissive: '#2A1A0C', ei: 0.2 });  // the piping, a shade darker
  const own = heap(seat);
  // The pedestal: foot plate, column, a gas strut and the head the frame turns on.
  own.put(mats.iron, new THREE.CylinderGeometry(0.28, 0.31, 0.04, 16), [0, 0.02, 0]);
  own.put(mats.iron, new THREE.CylinderGeometry(0.07, 0.09, 0.38, 10), [0, 0.22, 0]);
  own.put(mats.iron, new THREE.CylinderGeometry(0.02, 0.02, 0.34, 6), [0.08, 0.22, -0.1], [0.5, 0, 0.3]);
  own.put(mats.iron, new THREE.BoxGeometry(0.34, 0.06, 0.3), [0, 0.43, 0]);
  // The frame, dark, and the back's three struts rising behind the tall backs.
  own.put(mats.sleeve, new THREE.BoxGeometry(1.02, 0.05, 0.44), [0, 0.48, 0.02]);
  for (const sx of [-0.5, 0.5]) own.put(mats.iron, new THREE.BoxGeometry(0.045, 0.72, 0.04), [sx, 0.86, -0.34], [-0.16, 0, 0]);
  own.put(mats.iron, new THREE.BoxGeometry(1.16, 0.04, 0.04), [0, 0.66, -0.32], [-0.16, 0, 0]);
  // Two fat squabs side by side and behind them two tall back pads touching, their tops a little
  // over the console's (26); chunky bolsters at the ends.
  for (const sx of [-0.27, 0.27]) {
    const k = sx > 0 ? 1 : 0;
    own.put(vinyl, cushion(0.46, 0.17, 0.48, 0.15, k), [sx, 0.57 - 0.015 * k, 0.04], [0.05 * k, 0, 0.04 - 0.08 * k]);
    own.put(welt, piping(0.46, 0.17, 0.48, 'y'), [sx, 0.57 - 0.015 * k, 0.04], [0.05 * k, 0, 0.04 - 0.08 * k]);
    own.put(vinyl, cushion(0.52, 0.66, 0.15, 0.1, k + 2), [sx, 0.97, -0.28], [-0.16, 0, 0.03 - 0.06 * k]);
    own.put(welt, piping(0.52, 0.66, 0.15, 'z'), [sx, 0.97, -0.28], [-0.16, 0, 0.03 - 0.06 * k]);
  }
  for (const sx of [-0.54, 0.54]) own.put(vinyl, cushion(0.1, 0.18, 0.5, 0.2, sx * 9, [10, 6]), [sx, 0.65, 0.02]);   // the bolsters coarser, to pay for the piping
  // The foot rest: one bent tube from the column out in front and back.
  const rest = [[-0.06, 0.14, 0.06], [-0.3, 0.15, 0.24], [-0.38, 0.19, 0.42], [-0.2, 0.22, 0.5], [0.2, 0.22, 0.5], [0.38, 0.19, 0.42], [0.3, 0.15, 0.24], [0.06, 0.14, 0.06]];
  const curve = new THREE.CatmullRomCurve3(rest.map((p) => new THREE.Vector3(...p)));
  own.put(mats.iron, new THREE.TubeGeometry(curve, 18, 0.016, 5, false), [0, 0, 0]);
  own.done();
}

///////////////
// The floors
///////////////

// Build into the console room's zone. Returns what idle moves: the green pool and the white light
// under the platform.
export function build({ zones, mats }) {
  const room = zones.console;
  const pile = heap(room);
  // The rails are worn copper-red pipe with a sheen and a little of their own colour as light (the
  // target), and the stair's and walkway's iron near black (15, 39, 44).
  const lit = { rust: rust(std('#74452A', { rough: 0.5, metal: 0.35, emissive: '#3A1C0C', ei: 0.25 })), iron: std('#241C16', { rough: 0.7, metal: 0.35 }) };
  const floors = [];
  const pitFloors = [];
  const glare = basic('#FFFFFF', { opacity: 0.8, additive: true, fog: false, depthWrite: false });
  glare.map = canvasTex(128, 112, drawGlare);
  glare.map.wrapS = THREE.RepeatWrapping;
  glare.map.wrapT = THREE.RepeatWrapping;
  // The platform's wheel of spokes and rings near black against the light under it (16, 23, 24).
  const { pool, bays } = platform(room, { ...mats, iron: std('#0C0B0A', { rough: 0.7, metal: 0.3 }) }, floors, pile, glare);
  pit(room, mats, pitFloors, pile, glare);
  const warm = { ...mats, rust: lit.rust, iron: lit.iron };
  const stairFloors = [];
  walkway(warm, floors, pile);
  backSteps(warm, floors, pile);
  platformRails(warm, pile);
  stairAndGallery(warm, stairFloors, pile);
  ladder(room, warm, pile);
  clutter(room, mats, pile);
  jumpSeat(room, mats);
  pile.done();
  const texture = canvasTex(128, 112, drawMesh);
  // The platform's own mesh: thin grey steel lands round wide holes, cut clean (alpha test as well
  // as coverage), so the white boxes blaze up through it between the black spokes (16, 23, 24).
  const open = canvasTex(128, 112, (pen, w, h) => drawMesh(pen, w, h, 0.36));
  for (const each of [texture, open]) {
    each.wrapS = THREE.RepeatWrapping;
    each.wrapT = THREE.RepeatWrapping;
  }
  // Warm grey steel, a little over a third open, so the boxes glow through it amber
  // and the lands read dark against them (16, 22, 23, 24).
  const steel = meshFloor(open, '#6A6458', 0.02);
  steel.emissive.set('#2E2820');                   // warm grey steel from eye level too, where the holes close up, never a black disc (39, 19)
  steel.roughness = 0.42;                          // worn smooth by feet, so the lamps slide along it
  // The light up through the mesh: the outer bays amber, palest by the console and deepening to the edge, the inner teal, the walkway warm; bright
  // seen straight down and fading toward grazing, as a lit box behind a mesh does (16, 23, 24, 15).
  const inner = [];
  for (let i = 0; i < SPOKES; i += 1) inner.push(...band(1.22, RING - 0.12, (i * TAU) / SPOKES + 0.04, ((i + 1) * TAU) / SPOKES - 0.04, () => 0.011, 2));
  ['#FFDCA6', '#FFBC6C', '#FF9A40'].forEach((tint, k) => {
    for (const [cells, strength] of [[bays.hot, 1.7], [bays.warm, 0.8], [bays.dark, 0.42]]) merge(room, cells[k].map(planar), seenThrough(tint, strength * [1, 0.75, 0.5][k], open)).renderOrder = 3;
  });                                              // no bay wholly dark: the mesh's pattern always catches some light from under it (16, 23)
  merge(room, inner.map(planar), seenThrough('#3CDCB4', 0.28, open)).renderOrder = 3;
  const lift = 0.012;
  const ramp = [quad([-WIDE + 0.12, lift, FOOT + 0.1], [WIDE - 0.12, lift, FOOT + 0.1], [WIDE - 0.12, LANDING + lift, HEAD], [-WIDE + 0.12, LANDING + lift, HEAD]),
    quad([-LAND + 0.15, LANDING + lift, HEAD + 0.1], [LAND - 0.15, LANDING + lift, HEAD + 0.1], [LAND - 0.15, LANDING + lift, FACE - 0.2], [-LAND + 0.15, LANDING + lift, FACE - 0.2])];
  merge(room, ramp.map(planar), seenThrough('#FFE6CC', 0.42, open)).renderOrder = 3;
  // The mesh's underside a plate's depth below it, dark: the holes show their walls and the lands
  // of the far side shift against the near as the eye moves, so the floor reads as a grating with
  // thickness and not a printed sheet (16, 23, 39).
  if (!plain) merge(room, floors.map((g) => planar(g.clone().translate(0, -0.035, 0))), meshFloor(open, '#0A0C0B', 0.02));
  merge(room, floors.map(planar), steel);
  // The stair's and the gallery's treads: open dark rusty mesh, its holes kept open across the
  // room by coverage rather than a cut, so the lit gold wall behind shows through a dark grid and
  // the treads never close up into solid planks at a distance (15, 44).
  // Lit gold from behind and below by the wall's lamps, so from the walkway the underside reads as
  // a lit lattice over the black stringers, never solid planks (44).
  const stairSteel = meshFloor(canvasTex(128, 112, (pen, w, h) => drawMesh(pen, w, h, 0.47)), '#7A5C36', 0);
  stairSteel.map.wrapS = THREE.RepeatWrapping;
  stairSteel.map.wrapT = THREE.RepeatWrapping;
  stairSteel.map.repeat.set(0.9, 0.9);
  stairSteel.alphaTest = 0.04;
  stairSteel.emissive.set('#8A5A20');            // the treads lit gold from the lamps behind, a lattice, not black slats (15, 44)
  // The gold coming through the treads' holes from the lamps behind them: a bright lattice (44).
  merge(room, stairFloors.map((piece) => planar(piece.clone())), seenThrough('#FFB04A', 1.6, stairSteel.map)).renderOrder = 3;
  merge(room, stairFloors.map(planar), stairSteel);
  merge(room, pitFloors.map(planar), meshFloor(texture, '#5E5852'));
  // The warm light from the boxes under the platform, and a dim amber one under the walkway.
  const white = new THREE.PointLight('#FFCB94', 3.2, 8.5, 1.2);
  white.position.set(0, -0.3, 0);
  room.add(white);
  const amber = new THREE.PointLight('#FFA860', 2.2, 5.5, 1.3);
  amber.position.set(0, PIT + 0.2, 7.0);
  room.add(amber);
  return { pool, white: { light: white, base: white.intensity }, away: 0, shine: 1, last: null };
}

///////////////
// The controls
///////////////

// The ladder, up from the pit to the landing at the stair's foot and down again: climbed, not walked.
export const controls = [
  {
    id: 'ladder-up',
    part: 'tardis-ladder-foot',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: up to the stair',
    to: { at: ladderAt(LADDER.head, PERCH.y), from: ladderAt(LADDER.wall - 0.4, PIT), facing: LADDER.a, seconds: 3.6, how: 'climb', turn: true },
  },
  {
    id: 'ladder-down',
    part: 'tardis-ladder-head',
    kind: 'ladder',
    act: 'go',
    label: 'Ladder: down to the pit',
    to: { at: ladderAt(LADDER.foot, PIT), from: ladderAt(LADDER.wall - 0.4, PERCH.y), facing: LADDER.a, seconds: 3.6, how: 'climb', turn: true },
  },
];

///////////////
// Idle
///////////////

const LEVELS = [1, 0.35, 1.7];                      // the console's lights knob: normal, dim, bright

// The green under the console: in orbit it swells with the rotor's beat, the pump fills it, and it
// flashes as the pump vents. The white under the platform follows the lights knob and flickers as
// the ship lifts and lands.
export function idle(t, parts, drive = {}, all = {}) {
  if (!parts?.pool) return;
  const dt = parts.last === null ? 0 : Math.min(0.1, Math.max(0, t - parts.last));
  parts.last = t;
  const desk = all?.console ?? {};
  const phase = drive.phase ?? 'docked';
  parts.away += ((phase === 'orbit' ? 1 : 0) - parts.away) * Math.min(1, dt * 0.8);
  parts.shine += ((LEVELS[desk.level ?? 0] ?? 1) - parts.shine) * Math.min(1, dt * 3);
  const beat = 0.5 + 0.5 * Math.sin(desk.beat ?? t);
  const vented = t - (desk.vented ?? -9);
  const burst = vented >= 0 && vented < 1.5 ? (1 - vented / 1.5) ** 2 : 0;
  parts.pool.opacity = Math.min(0.85, 0.22 + 0.45 * parts.away * beat + 0.13 * (desk.pressure ?? 0) + 0.9 * burst) * Math.min(1.2, parts.shine);
  const flight = drive.flight ?? 0;
  const flicker = phase === 'lift' || phase === 'land' ? 1 - 0.3 * flight * Math.round(hash(Math.floor(t * 6))) : 1;
  parts.white.light.intensity = parts.white.base * parts.shine * flicker * (drive.cloister ? 0.7 : 1);
}
