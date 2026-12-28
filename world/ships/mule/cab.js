// The Mule's flight deck (area cab), and the two extras on the hatch landing behind it (area well):
// the jump seat folded on the landing's starboard wall and the extinguisher by the hatch lever.
//
// Two seats side by side on floor rails, the pilot's to port at the helm, each with its cloth
// cushions, armrests, headrest and four-point harness, its control column with a W-yoke and its
// rudder pedals. Between them the pedestal: three thrust levers for the three engines (the
// pedestal's master, `mule-throttle`), the red-knobbed LIFT lever for the lift thrusters, the trim
// wheel in its side, the parking brake and the dock button. Ahead the main panel runs the full
// width under a black glareshield: six flight dials before each seat, the three-engine stack, the
// status screen with the sessions on it, the twelve annunciators and the load panel (the pods'
// latch lamps, the hook load and the balance needle); knee-holes under the seats' instruments open
// onto the footwell, the pedals and the chin windows. Overhead, between the eyebrow windows, the
// switch panel: five rows of switches, red guards, two rotary selectors, two radio heads and a red
// button. The windscreen in three panes between two heavy riveted posts, a wiper standing on each
// outer pane, a sun visor at each outer corner and a fan clipped to the port post; a side window
// beside each seat over a side ledge, the eyebrows over the seats and the chin under the nose.
// The walls are framed every half metre, quilted olive aft of the side windows, conduit along the
// roof's edges, tread plate underfoot, a dome lamp and a red night lamp in the roof. Headsets on
// hooks, a microphone on its coiled cord, a clipboard with the route chart on the co-pilot's ledge,
// the compass on the glareshield, grab handles, placards.
//
// The references are the flying cranes' and freighters' flight decks (refs/mule/board.md, frames
// 19 to 24, 15, 28, 32, 36): the Mule's own design, not a copy of any of them. Every window is put
// where the hull's glass is, by plan.js's onFace, onChin and GLAZING moved in by the shell's
// thickness, so the window seen from the seat is the window seen from the deck.
//
// The deck lives with what the ship does (drive): docked, nothing moves but one annunciator,
// GND PWR, blinking slowly while the cart's cable is in; lifting, the panel comes up bright, the
// engine needles climb as each engine lights, the levers go forward, the hook load reads the pods
// taking up; in the burn everything loose judders with the shake.
import { THREE, std, box, cyl, ball, sign, glow, text, fitFont, canvasTex } from '../../../storyboard/rig.js';
import { CABIN, DOORS, CAB, FLOOR, CEILING, SEATS, HELM, STATUS, SHAFT, GLAZING, PODS, onFace, onChin } from './plan.js';
import { roundedBox, smoothed, wear } from '../../../storyboard/shipkit.js';
import { PAL, FACE, mats, lit, hash, tube, stencil, gauge, toggles, bake } from './kit.js';
import { throttle } from './flight.js';

export const AREAS = [CABIN];
export const DOORWAYS = DOORS.cab;

///////////////
// Measurements
///////////////

const HALF = CAB.half - CAB.wall;                   // the room's half width, 1.45
const AFT = CAB.aft;                                // the landing's back, against the crew room
const ROOF = CEILING.cab;                           // 5.6
const DECK = FLOOR.cab;                             // 3.5
const PANEL = 11.9;                                 // the main panel's face
const TOP = 4.42;                                   // the panel's top edge, under the glareshield
const MID = 0.6;                                    // the centre section's half width
const LOW = DECK + 0.07;                            // the centre section's foot: 0.85 under its top
const KNEE = 3.95;                                  // the foot of the seats' instruments, over the knee-holes
const SHIELD = { y: 4.47, z0: 11.83, z1: 12.45 };   // the glareshield's top, its padded brow and its front
const NOSE = 13.0;                                  // the footwell's front, under the chin windows
const OVER = { z0: 10.62, z1: 11.45, half: 0.24, wing: 0.6, wingZ: 11.0, low: ROOF - 0.18 };
const PED = { half: 0.22, z0: 11.25, z1: 11.9, top: DECK + 0.75 };
const LEDGE = { x0: HALF - 0.16, z0: 10.6, z1: 11.75, y: 4.18 };
const FRAMES = [8.5, 9.0, 9.5, 10.0, 10.5, 11.0, 11.5];
const WIN = GLAZING.side;
const BROW = GLAZING.eyebrow;
const PILOT = SEATS.pilot.at[0];                    // 0.8: the seats stand at +/- this

// The hull's glass moved in by the shell's thickness, as the stub placed it: never a second cab.
const inward = (p) => [p[0] * 0.92, p[1], p[2] - CAB.wall];
const face = (u, v) => inward(onFace(u, v));
const chin = (u, v) => inward(onChin(u, v));
const vAt = (y) => (CAB.roof - y) / (CAB.roof - CAB.sill[1]);
const V_ROOF = vAt(ROOF);                           // where the face crosses the ceiling, 0.2
const V_SHIELD = vAt(SHIELD.y);                     // and the glareshield
const INTO = [0, -0.625, -0.781];                   // square off the windscreen, into the room
const frontAt = (y) => Math.min(PANEL, face(1, vAt(y))[2]);                         // the side wall's forward edge at height y
const windowAft = WIN.z0;
const windowFore = (y) => WIN.z1 - 0.3 + (0.3 * (y - WIN.y0)) / (WIN.y1 - WIN.y0);   // the side window's raked forward edge
const ROOM = [0, 4.6, 10.6];                        // a point in the room's middle, for which way a face looks

const clamp = (v) => Math.min(1, Math.max(0, v));
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const V = (p) => new THREE.Vector3(...p);
const UP = new THREE.Vector3(0, 1, 0);

// How the cab's own drawn surfaces are worn, as the ship's kit wears its plain ones.
const WORN = { ship: 'mule', room: 'room', ahead: 0, dirt: '#33291E', bare: '#8C8F90', scale: 1.1, grime: 0.3, chips: 0, relief: 0.25, spread: 0.2 };

///////////////
// Shapes
///////////////

// A moulded part: a box with its edges rolled over by r.
function soft(parent, w, h, d, material, x, y, z, r) {
  const mesh = new THREE.Mesh(roundedBox(w, h, d, r), material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A rivet's or a screw's low round head on a face that looks along `out`.
function rivet(parent, [x, y, z], r, material, out) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, r * 0.8, 8, 1, true), material);
  mesh.quaternion.setFromUnitVectors(UP, V(out).normalize());
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A box from a to b, w across and d deep, its depth turned toward `out`: posts, straps, rails.
function bar(parent, a, b, w, d, material, out = [0, 0, 1]) {
  const from = V(a);
  const to = V(b);
  const along = to.clone().sub(from);
  const length = along.length();
  along.normalize();
  const o = V(out);
  o.addScaledVector(along, -o.dot(along)).normalize();
  const side = new THREE.Vector3().crossVectors(along, o);
  const mesh = box(parent, w, length, d, material, 0, 0, 0, false);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, along, o));
  return mesh;
}

// Flat polygons gathered into one mesh, each turned to look toward a point, with uv when given.
function sheet() {
  const position = [];
  const uv = [];
  return {
    add(points, toward, uvOf = null) {
      const p = points.map(V);
      const n = new THREE.Vector3().crossVectors(p[1].clone().sub(p[0]), p[2].clone().sub(p[0]));
      const flip = n.dot(V(toward).sub(p[0])) < 0;
      for (let i = 1; i < p.length - 1; i += 1) {
        for (const v of flip ? [p[0], p[i + 1], p[i]] : [p[0], p[i], p[i + 1]]) {
          position.push(v.x, v.y, v.z);
          if (uvOf) uv.push(...uvOf(v));
        }
      }
    },
    // A canvas-mapped rectangle: its middle, the way its picture's right and up run, its size, and
    // the part of the canvas it shows ([u0, v0, u1, v1], v from the canvas's foot).
    plate(at, right, up, w, h, [u0, v0, u1, v1]) {
      const c = V(at);
      const r = V(right).multiplyScalar(w / 2);
      const u = V(up).multiplyScalar(h / 2);
      const bl = c.clone().sub(r).sub(u);
      const br = c.clone().add(r).sub(u);
      const tr = c.clone().add(r).add(u);
      const tl = c.clone().sub(r).add(u);
      for (const [v, s, t] of [[bl, u0, v0], [br, u1, v0], [tr, u1, v1], [bl, u0, v0], [tr, u1, v1], [tl, u0, v1]]) {
        position.push(v.x, v.y, v.z);
        uv.push(s, t);
      }
    },
    // The same, kept `edge` metres in from the rolled edges of the body it lies on.
    label(at, right, up, w, h, [u0, v0, u1, v1], edge = 0.016) {
      const [du, dv] = [(edge / w) * (u1 - u0), (edge / h) * (v1 - v0)];
      this.plate(at, right, up, w - 2 * edge, h - 2 * edge, [u0 + du, v0 + dv, u1 - du, v1 - dv]);
    },
    mesh(parent, material) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      if (uv.length) geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geometry.computeVertexNormals();
      const mesh = new THREE.Mesh(geometry, material);
      parent.add(mesh);
      return mesh;
    },
  };
}

// A window: one pane, looking into the room, which the world outside is drawn through.
function pane(parent, corners) {
  const s = sheet();
  s.add(corners, ROOM);
  const mesh = s.mesh(parent, new THREE.MeshBasicMaterial({ color: '#000000', side: THREE.DoubleSide }));
  mesh.userData.outside = 'window';
  return mesh;
}

// A padded blanket on the side wall at `side`, between z0 and z1 and up from y0 to y1: rolled in to the
// wall all round, so it ends in a soft edge against the frames, with a stud at each corner and
// halfway up. Its picture runs on across it, a tile every 0.25 m.
const ROLL = [[0, 0], [0.003, 0.011], [0.012, 0.02], [0.028, 0.0255], [0.05, 0.027]];   // in from the edge, out from the wall
function blanket(parent, material, stud, side, z0, z1, y0, y1) {
  const line = (a, b) => [...ROLL.map(([d, out]) => [a + d, out]), ...ROLL.map(([d, out]) => [b - d, out]).reverse()];
  const [across, up] = [line(z0, z1), line(y0, y1)];
  const thick = ROLL.at(-1)[1];
  const at = ([z, a], [y, b]) => [side * (HALF - 0.001 - (a * b) / thick), y, z];
  const s = sheet();
  for (let i = 1; i < across.length; i += 1) {
    for (let j = 1; j < up.length; j += 1) s.add([at(across[i - 1], up[j - 1]), at(across[i], up[j - 1]), at(across[i], up[j]), at(across[i - 1], up[j])], [-side * 50, up[j][0], across[i][0]], (v) => [v.z / 0.25, v.y / 0.25]);
  }
  const mesh = s.mesh(parent, material);
  smoothed(mesh.geometry, 1.2);
  for (const z of [z0 + 0.032, z1 - 0.032]) for (const y of [y0 + 0.024, (y0 + y1) / 2, y1 - 0.024]) rivet(parent, [side * (HALF - 0.027), y, z], 0.0075, stud, [-side, 0, 0]);
  return mesh;
}

// Pictures of one material joined into one mesh in `parent`.
function joined(parent, meshes) {
  const shape = new THREE.BufferGeometry();
  for (const name of Object.keys(meshes[0].geometry.attributes)) {
    const size = meshes[0].geometry.attributes[name].itemSize;
    shape.setAttribute(name, new THREE.Float32BufferAttribute(meshes.flatMap((mesh) => [...mesh.geometry.attributes[name].array]), size));
  }
  for (const mesh of meshes) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  const mesh = new THREE.Mesh(shape, meshes[0].material);
  parent.add(mesh);
  return mesh;
}

// A turned ring or lens on the panel's face: `rings` are [radius, out], out toward the seats.
function turnedOn(parent, [x, y, z], rings, sides, material) {
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(rings.map(([r, out]) => new THREE.Vector2(r, out)), sides), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// A coiled cord: `turns` of a helix r wide wound round a curve through `points`; `ref` is a way
// across the curve.
function coil(parent, points, r, turns, thick, material, ref = [1, 0, 0]) {
  const path = new THREE.CatmullRomCurve3(points.map(V));
  const curve = new THREE.Curve();
  const tangent = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const across = V(ref);
  curve.getPoint = (t, target = new THREE.Vector3()) => {
    const p = path.getPoint(t);
    path.getTangent(t, tangent);
    n.crossVectors(tangent, across).normalize();
    b.crossVectors(tangent, n);
    const a = t * turns * Math.PI * 2;
    return target.copy(p).addScaledVector(n, r * Math.cos(a)).addScaledVector(b, r * Math.sin(a));
  };
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, turns * 7, thick, 4, false), material);
  parent.add(mesh);
  return mesh;
}

// A ring standing in front of a dial or a button: its bezel. `out` is the way the face looks.
function ring(parent, [x, y, z], r, material, out = [0, 0, -1], thick = 0.007) {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(r, thick, r > 0.07 ? 5 : 3, r > 0.07 ? 28 : 16), material);
  mesh.position.set(x, y, z);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), V(out));
  parent.add(mesh);
  return mesh;
}

// A knob standing out of a face along `out`, with a white index line across its top when
// `pointer` is given.
function knob(parent, [x, y, z], r, material, out = [0, 0, -1], pointer = null) {
  const o = V(out);
  const k = cyl(parent, r, r * 1.1, r * 1.3, material, x, y, z, 8, false);
  k.quaternion.setFromUnitVectors(UP, o);
  k.position.addScaledVector(o, r * 0.65);
  if (pointer) {
    const p = box(parent, r * 0.22, r * 0.1, r * 0.8, pointer, 0, 0, 0, false);
    p.quaternion.copy(k.quaternion);
    p.position.copy(k.position).addScaledVector(o, r * 0.66);
    p.translateZ(r * 0.4);
  }
  return k;
}

// A toggle switch on a face: its boss and its bat thrown up (1) or down (-1) along `up`; with a
// red guard over it when `guard`.
function toggle(parent, m, [x, y, z], out, up, thrown = 1, guard = false) {
  const o = V(out);
  const u = V(up);
  const at = V([x, y, z]);
  const boss = cyl(parent, 0.007, 0.009, 0.008, m.chrome, 0, 0, 0, 6, false);
  boss.quaternion.setFromUnitVectors(UP, o);
  boss.position.copy(at).addScaledVector(o, 0.004);
  bar(parent, at.clone().addScaledVector(o, 0.006).toArray(), at.clone().addScaledVector(o, 0.026).addScaledVector(u, 0.012 * thrown).toArray(), 0.006, 0.006, m.chrome, up);
  if (!guard) return;
  const side = new THREE.Vector3().crossVectors(o, u).normalize();
  const foot = (s, lift) => at.clone().addScaledVector(side, s * 0.016).addScaledVector(u, -0.018).addScaledVector(o, lift).toArray();
  for (const s of [-1, 1]) bar(parent, foot(s, 0), foot(s, 0.034), 0.004, 0.034, m.danger, up);
  bar(parent, foot(-1, 0.034), foot(1, 0.034), 0.004, 0.034, m.danger, up);
}

///////////////
// Pictures
///////////////

// The glareshield's top: slate vinyl with a fine grain, a stitched edge, a placard strip, warning
// tiles, and, over the slope to the glass, two rows of demister vents. The canvas is 1 : 2.8; its
// top is the glass side and its right the starboard side, as the pilot sees it.
function shieldTop() {
  const map = canvasTex(1024, 360, (pen, w, h) => {
    pen.fillStyle = '#80868B';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) {
      pen.fillStyle = hash(i) > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.08)';
      pen.fillRect(hash(i + 7) * w, hash(i + 13) * h, 2 + hash(i + 3) * 4, 1);
    }
    const cut = h * 0.385;                                          // the slope above, the flat below
    pen.fillStyle = '#4A4F53';
    pen.fillRect(0, cut - 6, w, 6);
    pen.fillStyle = '#7A8187';
    pen.fillRect(0, cut, w, 2);
    for (const row of [h * 0.12, h * 0.26]) {                       // the demister slots
      for (let i = 0; i < 26; i += 1) {
        const x = 40 + i * ((w - 80) / 25);
        pen.fillStyle = '#16181A';
        pen.fillRect(x - 12, row - 5, 24, 10);
        pen.fillStyle = '#B3B8BC';
        pen.fillRect(x - 12, row + 5, 24, 1.5);
      }
    }
    pen.fillStyle = '#C79A22';                                      // the anti-glare paint's edge, in ochre
    pen.fillRect(0, h - 10, w, 5);
    pen.fillStyle = '#34383B';
    pen.fillRect(60, cut + 26, 330, 44);                            // two placards
    pen.fillRect(w - 390, cut + 26, 330, 44);
    pen.fillStyle = '#D9D6CA';
    pen.font = `700 26px ${FACE}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillText('ML-12  FLIGHT DECK', 225, cut + 48);
    pen.fillText('NO LOOSE ARTICLES', w - 225, cut + 48);
    for (const [x, c] of [[470, '#C23B22'], [510, '#D9A21B'], [550, '#4FB26A'], [w - 550, '#4FB26A'], [w - 510, '#D9A21B'], [w - 470, '#C23B22']]) {
      pen.fillStyle = '#1B1D1F';
      pen.fillRect(x - 16, cut + 30, 32, 36);
      pen.fillStyle = c;
      pen.fillRect(x - 11, cut + 35, 22, 26);
    }
    pen.strokeStyle = 'rgba(0,0,0,0.5)';                            // stitching along both edges
    pen.setLineDash([9, 7]);
    pen.lineWidth = 2;
    pen.strokeRect(14, cut + 14, w - 28, h - cut - 36);
    pen.setLineDash([]);
    pen.fillStyle = '#9AA0A6';
    for (let i = 0; i < 12; i += 1) {
      pen.beginPath();
      pen.arc(60 + i * ((w - 120) / 11), h - 34, 3.5, 0, Math.PI * 2);
      pen.fill();
    }
    pen.fillStyle = 'rgba(255,255,255,0.05)';                       // a worn patch where hands rest
    pen.fillRect(w * 0.7, cut + 90, 200, 110);
  });
  return wear(new THREE.MeshStandardMaterial({ map, roughness: 0.8, metalness: 0.05, side: THREE.DoubleSide }), { ...WORN, set: 'leather', setScale: 0.45, setStrength: [0.25, 2.2, 1], mirror: 0.2 });
}

// The deck underfoot: 0.6 m panels, a dark joint round each and a screw at its corners; the raised
// lozenges on them are the photographed tread plate's.
function treadPlate() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#5C6267';
    pen.fillRect(0, 0, w, h);
    pen.strokeStyle = '#23272A';
    pen.lineWidth = 3;
    pen.strokeRect(0, 0, w, h);
    for (const [x, y] of [[10, 10], [w - 10, 10], [10, h - 10], [w - 10, h - 10]]) {
      pen.fillStyle = '#2C3033';
      pen.beginPath();
      pen.arc(x, y, 4, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#8C9399';
      pen.beginPath();
      pen.arc(x, y, 3, 0, Math.PI * 2);
      pen.fill();
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return wear(new THREE.MeshStandardMaterial({ map, roughness: 0.65, metalness: 0.4 }), { ...WORN, set: 'plate', setScale: 0.5, setStrength: [1.4, 2.8, 1.2], grime: 0.4, mirror: 0.35 });
}

// Quilted insulation blankets: olive cloth stitched in diamonds, a button at each crossing; one
// tile is 0.25 m. The puff between the seams is relief, so the lamps shade it, not paint.
const seams = (u, v) => [u + v - 0.5, u - v - 0.5].map((a) => Math.abs(Math.sin(Math.PI * a)));
function puffed(u, v) {
  const [a, b] = seams(u, v);
  return (a * b) ** 0.7;
}
function quilting() {
  const map = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#76806A';
    pen.fillRect(0, 0, w, h);
    const seam = (dash, wide, color) => {
      pen.setLineDash(dash);
      pen.strokeStyle = color;
      pen.lineWidth = wide;
      pen.beginPath();
      pen.moveTo(0, h / 2);
      pen.lineTo(w / 2, 0);
      pen.lineTo(w, h / 2);
      pen.lineTo(w / 2, h);
      pen.closePath();
      pen.stroke();
      pen.setLineDash([]);
    };
    seam([], 14, 'rgba(40,46,32,0.16)');            // the cloth drawn in along the seam
    seam([], 6, 'rgba(40,46,32,0.3)');
    seam([7, 5], 2, '#A3A98F');                     // the thread
    for (const [x, y] of [[0, h / 2], [w / 2, 0], [w, h / 2], [w / 2, h]]) {
      pen.fillStyle = '#4A523E';
      pen.beginPath();
      pen.arc(x, y, 6, 0, Math.PI * 2);
      pen.fill();
    }
  });
  const relief = canvasTex(256, 256, (pen, w, h) => {
    const face = pen.createImageData?.(w, h);
    if (!face?.data) return;                        // no canvas to draw on (the tests)
    const step = 1 / w;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const [u, v] = [(x + 0.5) / w, 1 - (y + 0.5) / h];
        const nx = (puffed(u - step, v) - puffed(u + step, v)) * w * 0.09;
        const ny = (puffed(u, v - step) - puffed(u, v + step)) * w * 0.09;
        const long = Math.hypot(nx, ny, 1);
        face.data.set([127.5 * (1 + nx / long), 127.5 * (1 + ny / long), 127.5 * (1 + 1 / long), 255], (y * w + x) * 4);
      }
    }
    pen.putImageData(face, 0, 0);
  });
  relief.colorSpace = THREE.NoColorSpace;
  for (const texture of [map, relief]) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  return wear(new THREE.MeshStandardMaterial({ map, normalMap: relief, roughness: 0.95, metalness: 0 }), { ...WORN, set: 'canvas', setScale: 0.16, setStrength: [0.7, 1.1, 0.8], grime: 0.35 });
}

// Lettering on a canvas, fitted to `room` pixels wide.
function words(pen, string, x, y, size, room, color = PAL.ink, align = 'center', weight = 700) {
  const font = fitFont(pen, string, room, Math.round(size), FACE, weight, 1);
  text(pen, string, x, y, { font, color, align, base: 'middle' });
}

// A screwed-on plate: dark, a light edge, a screw head in each corner. `ppm` is the canvas's
// pixels a metre.
function plateOn(pen, x, y, w, h, ground, ppm) {
  pen.fillStyle = ground;
  pen.fillRect(x, y, w, h);
  pen.strokeStyle = 'rgba(255,255,255,0.16)';
  pen.lineWidth = Math.max(1, ppm * 0.003);
  pen.strokeRect(x + 1, y + 1, w - 2, h - 2);
  const r = Math.max(1.5, ppm * 0.004);
  pen.fillStyle = '#8D959C';
  for (const [sx, sy] of [[x + r * 2.2, y + r * 2.2], [x + w - r * 2.2, y + r * 2.2], [x + r * 2.2, y + h - r * 2.2], [x + w - r * 2.2, y + h - r * 2.2]]) {
    pen.beginPath();
    pen.arc(sx, sy, r, 0, Math.PI * 2);
    pen.fill();
  }
}

// A grid of circuit breakers: black buttons in white collars.
function breakers(pen, x, y, cols, rows, pitch) {
  for (let i = 0; i < cols; i += 1) {
    for (let j = 0; j < rows; j += 1) {
      const cx = x + (i + 0.5) * pitch;
      const cy = y + (j + 0.5) * pitch;
      pen.fillStyle = '#D8D8D0';
      pen.beginPath();
      pen.arc(cx, cy, pitch * 0.32, 0, Math.PI * 2);
      pen.fill();
      pen.fillStyle = '#101214';
      pen.beginPath();
      pen.arc(cx, cy, pitch * 0.22, 0, Math.PI * 2);
      pen.fill();
    }
  }
}

///////////////
// The main panel
///////////////

// The panel is laid out in metres from its top left corner as the seats see it (port at the
// left): px across, py down. The seats' sections run 0 to 0.85 and 2.05 to 2.9 across and 0.47
// down, over the knee-holes; the centre 0.85 to 2.05 across and the full 0.85 down.
const PANEL_W = HALF * 2;
const PANEL_H = TOP - LOW;
const PANEL_PPM = 560;
const PANEL_GLOW = 0.6;                             // how strongly its dials and lettering are lit from behind
const WING = HALF - MID;                            // 0.85
const WING_H = TOP - KNEE;                          // 0.47
const toPanel = (px, py, out = 0.006) => [HALF - px, TOP - py, PANEL - out];

// Every dial on the panel: where it is, how big, what it shows. Each seat has its six in two
// rows (speed, attitude, altitude; turn, heading, climb), a clock and one system dial; the
// engine stack is three columns (port, centre, starboard) of four; the load panel has the hook.
const SEAT_DIALS = [
  ['asi', 0.48, 0.11], ['att', 0.63, 0.11], ['alt', 0.78, 0.11],
  ['turn', 0.48, 0.27], ['hdg', 0.63, 0.27], ['vsi', 0.78, 0.27],
];
const ENGINE_ROWS = ['N1', 'TEMP', 'FLOW', 'OIL'];
const TILES = ['LIFT', 'MAIN P', 'MAIN C', 'MAIN S', 'BEACON', 'LATCH OK', 'HOOK', 'FUEL LOW', 'HYD', 'DOOR', 'PARK BRK', 'GND PWR'];
const tileAt = (i) => [1.25 + (i % 6) * 0.08, 0.365 + Math.floor(i / 6) * 0.068];
const LAMPS = PODS.map((pod, i) => [pod.id, 1.765 + (pod.side > 0 ? 0 : 0.07), 0.095 + Math.floor(i / 2) * 0.055]);
const DIALS = [
  ...[1, -1].flatMap((side) => {
    const at = (px) => (side > 0 ? px : PANEL_W - px);
    return [
      ...SEAT_DIALS.map(([kind, px, py]) => ({ kind, side, px: at(px), py, r: 0.058 })),
      { kind: 'clock', side, px: at(0.12), py: 0.11, r: 0.042 },
      { kind: side > 0 ? 'hyd' : 'oxy', side, px: at(0.25), py: 0.11, r: 0.042 },
    ];
  }),
  ...[0, 1, 2].flatMap((col) => ENGINE_ROWS.map((kind, row) => ({ kind, engine: col, px: 0.925 + col * 0.1, py: 0.125 + row * 0.105, r: 0.044 }))),
  { kind: 'hook', px: 1.965, py: 0.16, r: 0.05 },
];

// The attitude ball: sky over ground, banked and pitched, the aircraft's mark fixed over it.
function attitude(pen, cx, cy, r, s) {
  pen.save();
  pen.fillStyle = PAL.bezel;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
  pen.beginPath();
  pen.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  pen.clip();
  pen.translate(cx, cy);
  pen.rotate(s.bank);
  const drop = s.pitch * r * 0.8;
  pen.fillStyle = '#3E7DB8';
  pen.fillRect(-r, -r, r * 2, r + drop);
  pen.fillStyle = '#7A5230';
  pen.fillRect(-r, drop, r * 2, r * 2);
  pen.strokeStyle = '#F4F2EA';
  pen.lineWidth = Math.max(1.5, r * 0.05);
  pen.beginPath();
  pen.moveTo(-r, drop);
  pen.lineTo(r, drop);
  pen.stroke();
  for (const k of [-2, -1, 1, 2]) {
    const half = r * (k % 2 ? 0.18 : 0.3);
    pen.beginPath();
    pen.moveTo(-half, drop - k * r * 0.18);
    pen.lineTo(half, drop - k * r * 0.18);
    pen.stroke();
  }
  pen.restore();
  pen.strokeStyle = '#F2A23A';
  pen.lineWidth = Math.max(2, r * 0.08);
  pen.beginPath();
  pen.moveTo(cx - r * 0.5, cy);
  pen.lineTo(cx - r * 0.15, cy);
  pen.lineTo(cx, cy + r * 0.12);
  pen.lineTo(cx + r * 0.15, cy);
  pen.lineTo(cx + r * 0.5, cy);
  pen.stroke();
}

// The heading card: a rose turned to the heading, the lubber line at its top.
function heading(pen, cx, cy, r, s) {
  pen.fillStyle = PAL.bezel;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
  pen.fillStyle = '#15181B';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.84, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#E8E6DC';
  for (let i = 0; i < 36; i += 1) {
    const a = s.heading * Math.PI * 2 + (i / 36) * Math.PI * 2 - Math.PI / 2;
    const long = i % 3 === 0;
    pen.lineWidth = Math.max(1, r * (long ? 0.04 : 0.025));
    pen.beginPath();
    pen.moveTo(cx + Math.cos(a) * r * 0.8, cy + Math.sin(a) * r * 0.8);
    pen.lineTo(cx + Math.cos(a) * r * (long ? 0.66 : 0.72), cy + Math.sin(a) * r * (long ? 0.66 : 0.72));
    pen.stroke();
    if (i % 9 === 0) words(pen, 'NESW'[i / 9], cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, r * 0.24, r * 0.3, '#E8E6DC');
  }
  pen.strokeStyle = '#F2A23A';
  pen.lineWidth = Math.max(2, r * 0.06);
  pen.beginPath();
  pen.moveTo(cx, cy - r * 0.84);
  pen.lineTo(cx, cy - r * 0.3);
  pen.stroke();
}

// The clock: a plain face, its hands still while the ship is.
function clock(pen, cx, cy, r) {
  gauge(pen, cx, cy, r, 0, '', '#E8E6DC');
  pen.fillStyle = '#15181B';
  pen.beginPath();
  pen.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
  pen.fill();
  pen.strokeStyle = '#E8E6DC';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    pen.lineWidth = Math.max(1, r * 0.05);
    pen.beginPath();
    pen.moveTo(cx + Math.sin(a) * r * 0.76, cy - Math.cos(a) * r * 0.76);
    pen.lineTo(cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62);
    pen.stroke();
  }
  for (const [a, long] of [[(10.1 / 12) * Math.PI * 2, 0.45], [(8 / 60) * Math.PI * 2, 0.66]]) {
    pen.lineWidth = Math.max(1.5, r * 0.07);
    pen.beginPath();
    pen.moveTo(cx, cy);
    pen.lineTo(cx + Math.sin(a) * r * long, cy - Math.cos(a) * r * long);
    pen.stroke();
  }
}

// The shade of a dial's rim on its face, which lies at the bottom of it: deepest under the upper edge,
// where the light comes from.
function sunk(pen, cx, cy, r) {
  const shade = pen.createRadialGradient(cx, cy + r * 0.1, r * 0.55, cx, cy + r * 0.1, r * 0.98);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  shade.addColorStop(1, 'rgba(0,0,0,0.85)');
  pen.fillStyle = shade;
  pen.beginPath();
  pen.arc(cx, cy, r, 0, Math.PI * 2);
  pen.fill();
}

// One dial drawn at pixels (cx, cy), radius r pixels, from the state.
function dial(pen, d, cx, cy, r, s) {
  if (d.kind === 'att') return attitude(pen, cx, cy, r, s);
  if (d.kind === 'hdg') return heading(pen, cx, cy, r, s);
  if (d.kind === 'clock') return clock(pen, cx, cy, r);
  if (d.engine !== undefined) {
    const e = s.engines[d.engine];
    const value = { N1: e, TEMP: e > 0 ? 0.1 + 0.75 * e : 0, FLOW: e * 0.9, OIL: e > 0 ? 0.45 + 0.25 * e : 0.05 }[d.kind];
    return gauge(pen, cx, cy, r, value, d.kind, '#E8E6DC');
  }
  const [value, label] = {
    asi: [s.speed, 'SPEED'],
    alt: [s.alt, 'ALT'],
    turn: [0.5 + s.bank * 1.5, 'TURN'],
    vsi: [s.climb, 'CLIMB'],
    hyd: [0.64, 'HYD'],
    oxy: [0.78, 'OXY'],
    hook: [s.hook, 'HOOK T'],
  }[d.kind];
  return gauge(pen, cx, cy, r, value, label, '#E8E6DC');
}

// A drawn panel face as an enamelled plate: lit by the room's lamps and worn, its lettering and
// dials lit from behind by `glow`.
function backlit(map, glow, color = '#FFFFFF') {
  return wear(new THREE.MeshStandardMaterial({ map, color, emissive: '#FFFFFF', emissiveMap: map, emissiveIntensity: glow, roughness: 0.6, metalness: 0.1 }), { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [1, 1.6, 1.4], grime: 0.15, mirror: 0.2 });
}

// The whole panel face from the state: the plates, the dials, the annunciators, the load panel,
// the nameplate and the placards. The status screen and the modelled bezels, knobs, switches and
// lamps stand in front of it.
function drawPanel(pen, w, h, s) {
  const k = w / PANEL_W;
  const P = (m) => m * k;
  const ink = '#C9CDD2';
  pen.fillStyle = '#56616B';
  pen.fillRect(0, 0, w, h);
  for (const side of [1, -1]) {
    const at = (px, pw = 0) => (side > 0 ? px : PANEL_W - px - pw);
    plateOn(pen, P(at(0.02, 0.32)), P(0.03), P(0.32), P(0.42), '#2E3338', k);
    plateOn(pen, P(at(0.38, 0.46)), P(0.025), P(0.46), P(0.33), '#1E2226', k);
    words(pen, side > 0 ? 'PILOT' : 'CO-PILOT', P(at(0.18)), P(0.43), P(0.024), P(0.28), ink);
    words(pen, 'FLIGHT', P(at(0.63)), P(0.395), P(0.02), P(0.18), ink);
    toggles(pen, P(at(0.05, 0.28)), P(at(0.05, 0.28) + 0.28), P(0.34), P(0.035), 5, (i) => i % 2 === 0, () => false);
    const names = ['NAV', side > 0 ? 'STROBE' : 'ICE', 'PITOT', 'WIPER', 'FAN'];
    names.forEach((name, i) => words(pen, name, P(at(0.05 + (i + 0.5) * 0.056)), P(0.385), P(0.014), P(0.052), ink));
    words(pen, 'WARN', P(at(0.12)), P(0.205), P(0.014), P(0.06), ink);
    words(pen, 'CAUT', P(at(0.25)), P(0.205), P(0.014), P(0.06), ink);
  }
  // The engine stack.
  plateOn(pen, P(0.865), P(0.015), P(0.32), P(0.49), '#1E2226', k);
  words(pen, 'ENGINES', P(1.025), P(0.033), P(0.02), P(0.25), ink);
  ['PORT', 'CTR', 'STBD'].forEach((name, i) => words(pen, name, P(0.925 + i * 0.1), P(0.065), P(0.016), P(0.08), ink));
  // The screen's surround and the annunciators under it.
  plateOn(pen, P(1.19), P(0.0), P(0.52), P(0.32), '#121417', k);
  words(pen, 'STATUS', P(1.45), P(0.02), P(0.014), P(0.1), '#8A9298');
  plateOn(pen, P(1.2), P(0.325), P(0.5), P(0.15), '#121417', k);
  const shades = { green: '#2E9E5A', amber: '#E0A030', red: '#D8402E', white: '#E6E6DC' };
  TILES.forEach((name, i) => {
    const [px, py] = tileAt(i);
    const lit = s.tiles[i];
    pen.fillStyle = lit ? shades[lit] : '#24272A';
    pen.fillRect(P(px - 0.036), P(py - 0.027), P(0.072), P(0.054));
    pen.strokeStyle = '#0A0B0C';
    pen.lineWidth = 2;
    pen.strokeRect(P(px - 0.036), P(py - 0.027), P(0.072), P(0.054));
    words(pen, name, P(px), P(py), P(0.016), P(0.064), lit ? '#111111' : '#7A8086');
  });
  // The load panel: the pods' latch lamps laid out as the pods hang, the hook load, the balance.
  plateOn(pen, P(1.715), P(0.015), P(0.32), P(0.49), '#1E2226', k);
  words(pen, 'LOAD', P(1.875), P(0.033), P(0.02), P(0.25), ink);
  for (const [id, px, py] of LAMPS) {
    pen.fillStyle = '#0E2A18';
    pen.beginPath();
    pen.arc(P(px), P(py), P(0.016), 0, Math.PI * 2);
    pen.fill();
    words(pen, id, P(px + 0.032), P(py), P(0.014), P(0.03), ink);
  }
  words(pen, 'BALANCE', P(1.875), P(0.29), P(0.016), P(0.2), ink);
  const bx = P(1.875);
  const by = P(0.41);
  const br = P(0.1);
  pen.strokeStyle = '#E8E6DC';
  pen.lineWidth = Math.max(1, P(0.003));
  pen.beginPath();
  pen.arc(bx, by, br, Math.PI * 1.2, Math.PI * 1.8);
  pen.stroke();
  for (let i = 0; i <= 8; i += 1) {
    const a = Math.PI * 1.2 + (i / 8) * Math.PI * 0.6;
    const tick = i % 4 === 0 ? 0.82 : 0.9;
    pen.beginPath();
    pen.moveTo(bx + Math.cos(a) * br, by + Math.sin(a) * br);
    pen.lineTo(bx + Math.cos(a) * br * tick, by + Math.sin(a) * br * tick);
    pen.stroke();
  }
  words(pen, 'P', bx - br * 0.95, by - br * 0.2, P(0.016), P(0.02), ink);
  words(pen, 'S', bx + br * 0.95, by - br * 0.2, P(0.016), P(0.02), ink);
  const ba = Math.PI * 1.2 + clamp(s.balance) * Math.PI * 0.6;
  pen.strokeStyle = '#F2A23A';
  pen.lineWidth = Math.max(2, P(0.004));
  pen.beginPath();
  pen.moveTo(bx, by);
  pen.lineTo(bx + Math.cos(ba) * br * 0.95, by + Math.sin(ba) * br * 0.95);
  pen.stroke();
  words(pen, 'HOIST', P(1.78), P(0.488), P(0.015), P(0.08), ink);
  words(pen, 'RELEASE', P(1.95), P(0.488), P(0.015), P(0.1), '#E05A48');
  // The band under it all: the nameplate, the ignition switches, the knobs, the limits placard.
  plateOn(pen, P(0.865), P(0.515), P(1.17), P(0.325), '#2E3338', k);
  plateOn(pen, P(1.27), P(0.53), P(0.36), P(0.06), '#14161A', k);
  words(pen, 'ML-12   MULE', P(1.45), P(0.56), P(0.032), P(0.32), PAL.band);
  words(pen, 'IGNITION', P(1.03), P(0.56), P(0.016), P(0.22), ink);
  ['P', 'C', 'S'].forEach((name, i) => words(pen, name, P(0.95 + i * 0.08), P(0.74), P(0.016), P(0.04), ink));
  ['PANEL', 'FLOOD', 'DOME', 'COM', 'VOL'].forEach((name, i) => words(pen, name, P(1.29 + i * 0.08), P(0.74), P(0.013), P(0.07), ink));
  breakers(pen, P(0.9), P(0.77), 8, 1, P(0.04));
  plateOn(pen, P(1.72), P(0.61), P(0.29), P(0.2), '#14161A', k);
  ['MAX LOAD 40 T', 'POD LIMIT 7 T', 'HOOK LIMIT 12 T', 'NO LIFT WITH', 'STAIR DOWN'].forEach((line, i) => words(pen, line, P(1.865), P(0.64 + i * 0.035), P(0.019), P(0.26), i < 3 ? '#E8E6DC' : '#E05A48', 'center', 600));
  for (const d of DIALS) {
    dial(pen, d, P(d.px), P(d.py), P(d.r), s);
    sunk(pen, P(d.px), P(d.py), P(d.r));
  }
}

// What the panel shows, from what the ship is doing, rounded so it is drawn again only when a
// needle would move.
function panelState(drive = {}) {
  const phase = drive.phase ?? 'docked';
  const flight = clamp(drive.flight ?? 0);
  const want = throttle(drive);
  const up = phase === 'docked' ? 0 : phase === 'lift' ? flight : phase === 'land' ? 1 - flight : 1;
  const q = (v, n = 60) => Math.round(v * n) / n;
  const tiles = TILES.map(() => null);
  tiles[0] = want.lifts > 0.02 ? 'amber' : null;
  tiles[1] = want.mains > 0.02 ? 'white' : null;
  tiles[2] = want.centre > 0.02 ? 'white' : null;
  tiles[3] = want.mains > 0.02 ? 'white' : null;
  tiles[4] = want.beacon ? 'red' : null;
  tiles[5] = 'green';
  tiles[6] = want.sag > 0.05 ? 'amber' : null;
  tiles[9] = (drive.ajar ?? 0) > 0.02 ? 'red' : null;
  tiles[10] = phase === 'docked' ? 'amber' : null;
  const swing = phase === 'lift' ? Math.sin(Math.PI * flight) : phase === 'land' ? -Math.sin(Math.PI * flight) : 0;
  return {
    engines: [q(want.mains), q(want.centre), q(want.mains)],
    speed: q(phase === 'orbit' ? 0.7 : 0.85 * up * (phase === 'lift' ? ramp(flight, 0.5, 1) : 1)),
    alt: q(0.9 * up),
    climb: q(0.5 + 0.4 * swing),
    heading: q(0.62 + 0.3 * up, 30),
    bank: 0,
    pitch: q(phase === 'lift' ? 0.18 * swing : 0, 30),
    hook: q(0.42 + 0.3 * want.sag),
    balance: q(0.5 + 0.06 * want.sag),
    tiles,
    power: q(phase === 'docked' ? 0.82 : 0.82 + 0.18 * Math.min(1, up * 3), 20),
  };
}

///////////////
// The status screen
///////////////

// The sessions of the spaces berthed with the ship, in green type on black.
function drawStatus(pen, w, h, list, empty) {
  pen.fillStyle = PAL.screenBack;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(124,255,176,0.1)';
  pen.lineWidth = 1;
  for (let y = 4; y < h; y += 4) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  words(pen, 'ML-12  SESSIONS', w * 0.05, h * 0.12, h * 0.1, w * 0.6, PAL.screen, 'left');
  pen.fillStyle = PAL.screen;
  pen.fillRect(w * 0.05, h * 0.2, w * 0.9, 2);
  if (empty || !list.length) {
    words(pen, 'NO SPACE YET', w / 2, h * 0.5, h * 0.11, w * 0.8, PAL.screen);
    words(pen, 'PRESS SHIFT N', w / 2, h * 0.68, h * 0.08, w * 0.8, PAL.screen);
    return;
  }
  list.slice(0, 5).forEach((row, i) => {
    const y = h * (0.32 + i * 0.14);
    const state = String(row.status ?? '').toUpperCase();
    const hot = /BLOCK|WAIT|NEED|INPUT/.test(state);
    words(pen, String(row.name ?? row.key ?? '').toUpperCase(), w * 0.05, y, h * 0.085, w * 0.6, PAL.screen, 'left', 600);
    words(pen, state, w * 0.95, y, h * 0.075, w * 0.3, hot ? PAL.amber : PAL.screen, 'right', 600);
  });
  if (list.length > 5) words(pen, `+${list.length - 5} MORE`, w * 0.95, h * 0.94, h * 0.065, w * 0.3, PAL.screen, 'right');
}

///////////////
// The overhead, the pedestal and the ledges, drawn
///////////////

const OVER_W = OVER.wing * 2;
const OVER_L = OVER.z1 - OVER.z0;
const OVER_PPM = 420;
const OVER_ROWS = [['FUEL', [0, 5]], ['HYDRAULIC', [2]], ['ELECTRIC', [0]], ['LIGHTS', []], ['LIFT', [1, 4]]];
const overRowZ = (i) => OVER.z0 + 0.1 + i * 0.145;
const overX = (j) => 0.2 - ((j + 0.5) * 0.4) / 6;   // the switches across a row, port to starboard

// The overhead's face, as seen looking up from the seats: canvas up is aft, left is port.
function drawOverhead(pen, w, h) {
  const k = w / OVER_W;
  const P = (m) => m * k;
  const ink = '#C9CDD2';
  pen.fillStyle = '#3A4046';
  pen.fillRect(0, 0, w, h);
  plateOn(pen, P(OVER.wing - OVER.half), 0, P(OVER.half * 2), h, '#2A2E33', k);
  OVER_ROWS.forEach(([name, guarded], i) => {
    const y = P(overRowZ(i) - OVER.z0);
    words(pen, name, P(OVER.wing), y - P(0.045), P(0.018), P(0.4), ink);
    toggles(pen, P(OVER.wing - 0.2), P(OVER.wing + 0.2), y, P(0.03), 6, (j) => (i + j) % 3 !== 0, (j) => guarded.includes(j));
  });
  for (const side of [1, -1]) {
    const x0 = side > 0 ? 0 : OVER.wing + OVER.half;
    plateOn(pen, P(x0 + 0.01), P(0.01), P(OVER.wing - OVER.half - 0.02), P(OVER.wingZ - OVER.z0 - 0.02), '#2A2E33', k);
    pen.fillStyle = '#0A0C0A';
    pen.fillRect(P(x0 + 0.05), P(0.05), P(0.18), P(0.06));
    words(pen, side > 0 ? '127.40' : '133.95', P(x0 + 0.14), P(0.08), P(0.04), P(0.16), '#FFB15C', 'center', 600);
    words(pen, side > 0 ? 'COM 1' : 'COM 2', P(x0 + 0.14), P(0.135), P(0.016), P(0.12), ink);
    words(pen, side > 0 ? 'NAV MODE' : 'LIGHTING', P(x0 + 0.18), P(0.33), P(0.016), P(0.12), ink);
    if (side < 0) words(pen, 'EMER', P(x0 + 0.29), P(0.33), P(0.016), P(0.08), '#E05A48');
    breakers(pen, P(x0 + 0.03), P(0.17), 7, 1, P(0.042));
  }
  words(pen, 'HARNESS ON FOR LIFT', P(OVER.wing), h - P(0.035), P(0.018), P(0.44), PAL.band);
}

const PED_W = PED.half * 2;
const PED_L = PED.z1 - PED.z0;
const PED_H = PED.top - DECK;
const PED_PPM = 400;
const LEVERS = [0.07, -0.02, -0.11];                // the three thrust levers across the pedestal, port to starboard
const LIFT_X = 0.165;
const BRAKE = [0.12, PED.z0 + 0.08];
const DOCK = [-0.1, PED.z0 + 0.08];

// The pedestal's top (forward at the top, port at the left), and its two sides.
function drawPedestal(pen, w, h) {
  const k = w / (PED_W + PED_L * 2);
  const P = (m) => m * k;
  const ink = '#C9CDD2';
  pen.fillStyle = '#2B2F33';
  pen.fillRect(0, 0, w, h);
  plateOn(pen, 0, 0, P(PED_W), P(PED_L), '#202327', k);
  for (const x of [...LEVERS, LIFT_X]) {
    pen.fillStyle = '#060708';
    pen.fillRect(P(PED.half - x - 0.009), P(0.06), P(0.018), P(0.26));
  }
  words(pen, 'MAX', P(PED.half - 0.02), P(0.045), P(0.016), P(0.06), ink);
  words(pen, 'IDLE', P(PED.half - 0.02), P(0.34), P(0.016), P(0.06), ink);
  ['P', 'C', 'S'].forEach((name, i) => words(pen, name, P(PED.half - LEVERS[i]), P(0.36), P(0.018), P(0.03), '#E8E6DC'));
  words(pen, 'LIFT', P(PED.half - LIFT_X), P(0.36), P(0.018), P(0.06), '#E05A48');
  pen.fillStyle = '#14161A';
  pen.fillRect(P(0.04), P(0.39), P(0.36), P(0.11));
  words(pen, 'COM 1   COM 2   INT', P(0.22), P(0.41), P(0.016), P(0.34), ink);
  words(pen, 'PARK BRAKE', P(PED.half - BRAKE[0]), P(0.632), P(0.016), P(0.16), PAL.hazard);
  words(pen, 'DOCK  HOME', P(PED.half - DOCK[0]), P(0.632), P(0.016), P(0.16), PAL.band);
  const side = (x0, title, lines) => {
    plateOn(pen, P(x0 + 0.02), P(0.03), P(PED_L - 0.04), P(0.3), '#202327', k);
    words(pen, title, P(x0 + PED_L / 2), P(0.06), P(0.024), P(0.4), ink);
    lines.forEach((line, i) => words(pen, line, P(x0 + PED_L / 2), P(0.12 + i * 0.05), P(0.02), P(0.5), '#9AA2A8', 'center', 600));
    plateOn(pen, P(x0 + 0.02), P(0.38), P(PED_L - 0.04), P(0.33), '#2E3338', k);
    breakers(pen, P(x0 + 0.06), P(0.56), 6, 2, P(0.07));
  };
  side(PED_W, 'INTERCOM', ['PILOT   CREW   LOAD', 'HOT MIC  OFF', 'CALL  SYSTEMS']);
  side(PED_W + PED_L, 'PITCH TRIM', ['NOSE DOWN', '', 'NOSE UP']);
  toggles(pen, P(PED_W + 0.1), P(PED_W + PED_L - 0.1), P(0.46), P(0.04), 4, (i) => i !== 1, () => false);
}

const LEDGE_W = HALF - LEDGE.x0;
const LEDGE_L = LEDGE.z1 - LEDGE.z0;

// The two side ledges' tops, port then starboard: breakers forward, switches aft.
function drawLedges(pen, w, h) {
  const k = w / (LEDGE_W * 2);
  const P = (m) => m * k;
  const ink = '#C9CDD2';
  pen.fillStyle = '#2B2F33';
  pen.fillRect(0, 0, w, h);
  for (const i of [0, 1]) {
    const x0 = i * LEDGE_W;
    plateOn(pen, P(x0 + 0.01), P(0.03), P(LEDGE_W - 0.02), P(0.55), '#202327', k);
    words(pen, 'BREAKERS', P(x0 + LEDGE_W / 2), P(0.06), P(0.016), P(LEDGE_W - 0.03), ink);
    breakers(pen, P(x0 + 0.02), P(0.09), 3, 10, P(0.04));
    plateOn(pen, P(x0 + 0.01), P(0.62), P(LEDGE_W - 0.02), P(0.5), '#202327', k);
    toggles(pen, P(x0 + 0.02), P(x0 + LEDGE_W - 0.02), P(0.72), P(0.026), 4, (j) => (i + j) % 2 === 0, () => false);
    toggles(pen, P(x0 + 0.02), P(x0 + LEDGE_W - 0.02), P(0.82), P(0.026), 4, (j) => j !== 2, (j) => j === 3);
    words(pen, i ? 'CABIN' : 'CAB AIR', P(x0 + LEDGE_W / 2), P(0.66), P(0.016), P(LEDGE_W - 0.03), ink);
    words(pen, i ? 'WIPER' : 'HEAT', P(x0 + LEDGE_W / 2), P(0.88), P(0.016), P(LEDGE_W - 0.03), ink);
    pen.fillStyle = '#14161A';
    pen.fillRect(P(x0 + 0.015), P(0.95), P(LEDGE_W - 0.03), P(0.12));
    words(pen, i ? 'CHARTS' : 'CHECKLIST', P(x0 + LEDGE_W / 2), P(1.01), P(0.017), P(LEDGE_W - 0.04), '#9AA2A8');
  }
}

// The route chart on the clipboard: a grid, contours, the route out from the pad and its
// waypoints, a table under it.
function drawChart(pen, w, h) {
  pen.fillStyle = '#ECE8DA';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(70,110,150,0.35)';
  pen.lineWidth = 1;
  for (let x = 0; x < w; x += w / 8) {
    pen.beginPath();
    pen.moveTo(x, h * 0.12);
    pen.lineTo(x, h * 0.72);
    pen.stroke();
  }
  for (let y = h * 0.12; y < h * 0.72; y += w / 8) {
    pen.beginPath();
    pen.moveTo(0, y);
    pen.lineTo(w, y);
    pen.stroke();
  }
  pen.strokeStyle = 'rgba(150,110,60,0.6)';
  for (let c = 0; c < 5; c += 1) {
    pen.beginPath();
    for (let i = 0; i <= 24; i += 1) {
      const a = (i / 24) * Math.PI * 2;
      const r = w * (0.08 + c * 0.06) * (0.85 + 0.3 * hash(c * 31 + (i % 24)));
      const x = w * 0.62 + Math.cos(a) * r;
      const y = h * 0.42 + Math.sin(a) * r * 0.8;
      if (i) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    }
    pen.stroke();
  }
  pen.strokeStyle = '#B0361F';
  pen.lineWidth = 3;
  pen.setLineDash([6, 4]);
  pen.beginPath();
  pen.moveTo(w * 0.15, h * 0.64);
  pen.lineTo(w * 0.35, h * 0.4);
  pen.lineTo(w * 0.62, h * 0.32);
  pen.lineTo(w * 0.86, h * 0.18);
  pen.stroke();
  pen.setLineDash([]);
  pen.fillStyle = '#B0361F';
  for (const [x, y] of [[0.15, 0.64], [0.35, 0.4], [0.62, 0.32], [0.86, 0.18]]) {
    pen.beginPath();
    pen.arc(w * x, h * y, 5, 0, Math.PI * 2);
    pen.fill();
  }
  words(pen, 'ML-12  ROUTE', w / 2, h * 0.06, h * 0.05, w * 0.9, '#1A1C20');
  pen.fillStyle = '#1A1C20';
  for (let i = 0; i < 4; i += 1) pen.fillRect(w * 0.08, h * (0.77 + i * 0.045), w * (0.3 + 0.5 * hash(i + 3)), 2);
  words(pen, 'PAD  >  ORBIT', w * 0.08, h * 0.95, h * 0.04, w * 0.6, '#1A1C20', 'left');
}

///////////////
// Seats, columns and pedals
///////////////

// The dark frames, shells and housings take more of the light the cream walls throw back than their
// first finish gave them, and mirror it a little: from behind no lamp faces them.
function relit(part, fill) {
  if (/^enamel\|0\.(6\|0\.2|7\|0\.1|75\|0)\|/.test(part.userData.baked ?? '')) wear(part.material, { ...part.material.userData.wearWith, fill, mirror: 0.45 });
}

// A crew seat on floor rails, facing forward: the carriage, its column, the pan with a front roll
// and side bolsters, the back with its lumbar pad and bolsters, the headrest on two posts, the
// four-point harness laid over it to its buckle, the armrests on their posts, the height lever.
function chair(parent, m, k, at, name) {
  const g = new THREE.Group();
  g.position.set(...at);
  g.name = name;
  parent.add(g);
  for (const sx of [-0.17, 0.17]) {
    box(g, 0.05, 0.03, 0.82, m.steel, sx, 0.015, 0.02, false);
    for (const sz of [-0.38, 0.42]) box(g, 0.08, 0.04, 0.04, m.trim, sx, 0.02, sz, false);
  }
  box(g, 0.42, 0.05, 0.36, m.trim, 0, 0.06, 0, false);
  cyl(g, 0.06, 0.085, 0.26, m.trim, 0, 0.2, 0, 10, false);
  soft(g, 0.47, 0.06, 0.46, m.trim, 0, 0.36, 0.01, 0.025);
  soft(g, 0.4, 0.08, 0.42, k.cloth, 0, 0.43, 0.0, 0.03);
  const roll = cyl(g, 0.045, 0.045, 0.42, k.cloth, 0, 0.435, 0.22, 10, false);
  roll.rotation.z = Math.PI / 2;
  for (const sx of [-0.215, 0.215]) soft(g, 0.06, 0.1, 0.42, k.seam, sx, 0.445, 0.0, 0.026);
  soft(g, 0.03, 0.06, 0.08, k.red, 0.25, 0.33, 0.19, 0.012);
  const back = new THREE.Group();
  back.position.set(0, 0.42, -0.25);
  back.rotation.x = -0.12;
  g.add(back);
  soft(back, 0.48, 0.74, 0.07, m.trim, 0, 0.39, -0.04, 0.032);
  soft(back, 0.38, 0.6, 0.07, k.cloth, 0, 0.36, 0.025, 0.03);
  soft(back, 0.36, 0.13, 0.05, k.cloth, 0, 0.15, 0.07, 0.024);
  for (const sx of [-0.21, 0.21]) soft(back, 0.06, 0.62, 0.11, k.seam, sx, 0.37, 0.03, 0.028);
  for (const sx of [-0.08, 0.08]) cyl(back, 0.01, 0.01, 0.1, m.chrome, sx, 0.79, -0.01, 6, false);
  soft(back, 0.3, 0.17, 0.09, k.cloth, 0, 0.9, 0.0, 0.035);
  soft(back, 0.32, 0.19, 0.05, m.trim, 0, 0.9, -0.05, 0.024);
  // Behind, as the aisles see it: a padded cloth panel let into the shell, the crew's map pouch under
  // its flap, a steel tube either side to pull past by, and the headrest's shell screwed on.
  soft(back, 0.35, 0.36, 0.024, k.seam, 0, 0.5, -0.078, 0.011);
  for (const y of [0.44, 0.56]) box(back, 0.35, 0.004, 0.0245, m.trim, 0, y, -0.0785, false);
  soft(back, 0.33, 0.2, 0.034, k.cloth, 0, 0.18, -0.083, 0.015);
  soft(back, 0.34, 0.075, 0.014, k.seam, 0, 0.265, -0.099, 0.006);
  for (const sx of [-0.09, 0.09]) {
    bar(back, [sx, 0.3, -0.107], [sx, 0.17, -0.102], 0.022, 0.004, k.strap, [0, 0, -1]);
    box(back, 0.032, 0.024, 0.006, m.chrome, sx, 0.215, -0.106, false);
  }
  for (const sx of [-0.208, 0.208]) {
    tube(back, [sx, 0.1, -0.092], [sx, 0.68, -0.092], 0.0085, m.steel, 10);
    for (const y of [0.1, 0.68]) soft(back, 0.024, 0.03, 0.026, m.steel, sx, y, -0.084, 0.008);
  }
  for (const sx of [-0.12, 0.12]) for (const y of [0.85, 0.95]) rivet(back, [sx, y, -0.0755], 0.008, m.steel, [0, 0, -1]);
  // The harness: the shoulder straps over the top of the back down to the buckle, the lap belts
  // from the pan's sides, the crotch strap, the buckle.
  for (const sx of [-1, 1]) {
    bar(back, [sx * 0.1, 0.76, -0.02], [sx * 0.1, 0.72, 0.065], 0.045, 0.006, k.strap, [0, 1, 0]);
    bar(back, [sx * 0.1, 0.72, 0.065], [sx * 0.06, 0.12, 0.075], 0.045, 0.006, k.strap, [0, 0, 1]);
    bar(g, [sx * 0.21, 0.475, -0.16], [sx * 0.04, 0.48, 0.06], 0.045, 0.006, k.strap, [0, 1, 0]);
    box(back, 0.05, 0.035, 0.012, m.chrome, sx * 0.075, 0.42, 0.08, false);
  }
  bar(g, [0, 0.475, 0.2], [0, 0.48, 0.07], 0.045, 0.006, k.strap, [0, 1, 0]);
  cyl(g, 0.04, 0.04, 0.015, m.chrome, 0, 0.49, 0.06, 12, false);
  // The armrests, on posts at the back's frame, padded on top.
  for (const sx of [-0.275, 0.275]) {
    box(g, 0.035, 0.24, 0.035, m.trim, sx, 0.57, -0.2, false);
    soft(g, 0.07, 0.05, 0.36, k.cloth, sx, 0.71, -0.04, 0.022);
    box(g, 0.072, 0.02, 0.36, m.trim, sx, 0.68, -0.04, false);
  }
  bake(back);
  bake(g);
  // A finer, softer weave than the bags' and blankets' of the other rooms.
  for (const part of [...back.children, ...g.children]) {
    if (part.userData.baked?.startsWith('cloth')) wear(part.material, { ...WORN, fill: 4, set: 'canvas', setScale: 0.14, setStrength: [0.8, 0.9, 0.8] });
    relit(part, 9);
  }
  return g;
}

// A control column with its W-yoke for the seat at x: the boot at the floor, the column leaning
// back to the hub (into `fixed`), and the yoke (into `live`, returned): its bar and horns, the
// grips with their thumb buttons, the badge.
function column(fixed, live, m, k, x) {
  cyl(fixed, 0.075, 0.05, 0.12, m.rubber, x, DECK + 0.06, 11.76, 10, false);
  box(fixed, 0.2, 0.02, 0.2, m.trim, x, DECK + 0.01, 11.76, false);
  tube(fixed, [x, DECK + 0.1, 11.75], [x, 4.17, 11.56], 0.026, m.steel, 10);
  const yoke = new THREE.Group();
  yoke.position.set(x, 4.25, 11.52);
  live.add(yoke);
  soft(yoke, 0.085, 0.12, 0.08, k.black, 0, -0.02, 0.0, 0.022);
  box(yoke, 0.05, 0.03, 0.01, m.band, 0, 0.0, -0.041, false);
  box(yoke, 0.22, 0.032, 0.035, k.black, 0, -0.065, -0.005, false);
  for (const s of [-1, 1]) {
    bar(yoke, [s * 0.1, -0.065, -0.005], [s * 0.16, 0.05, -0.005], 0.034, 0.035, k.black, [0, 0, -1]);
    const grip = cyl(yoke, 0.02, 0.022, 0.13, m.rubber, s * 0.17, 0.1, -0.005, 10, false);
    grip.rotation.z = s * 0.12;
    cyl(yoke, 0.012, 0.012, 0.012, m.danger, s * 0.177, 0.17, -0.005, 8, false);
    box(yoke, 0.016, 0.016, 0.012, m.chrome, s * 0.15, 0.13, -0.025, false);
  }
  bake(yoke);
  return yoke;
}

// The rudder pedals for the seat at x, hung from a bar under the panel.
function pedals(parent, m, k, x) {
  tube(parent, [x - 0.2, 3.83, 12.2], [x + 0.2, 3.83, 12.2], 0.018, m.steel, 8);
  for (const s of [-1, 1]) {
    const px = x + s * 0.12;
    bar(parent, [px, 3.83, 12.2], [px, 3.64, 12.02], 0.025, 0.02, m.steel, [0, 0, -1]);
    const plate = box(parent, 0.1, 0.2, 0.025, m.trim, px, 3.66, 11.99, false);
    plate.rotation.x = -0.75;
    for (const dy of [-0.05, 0, 0.05]) {
      const rib = box(parent, 0.085, 0.012, 0.01, k.black, px, 3.66 + dy * Math.cos(0.75), 11.99 + dy * Math.sin(0.75) - 0.014, false);
      rib.rotation.x = -0.75;
    }
  }
}

///////////////
// The room
///////////////

export function build({ zones }) {
  const zone = zones.cab;
  const m = mats();
  for (const material of Object.values(m)) delete material.userData.faceted;   // the moulded parts bring normals of their own
  const k = {
    cloth: std('#4E5E72', { rough: 1, flat: false }),            // seat cloth, a worn blue
    seam: std('#3E4B5C', { rough: 1, flat: false }),             // its bolsters, a shade darker
    strap: std(PAL.strap, { rough: 1, flat: false }),         // harness webbing
    black: std('#1C1E21', { rough: 0.6, metal: 0.2, flat: false }),         // yokes, knobs, bezels, the brow's pad
    edge: std('#A2A8AD', { rough: 0.6, metal: 0.2, flat: false }), // the bead down each post's face
    red: std(PAL.danger, { rough: 0.6, metal: 0.2, flat: false }), // the red handles
    grip: std('#CFCBBC', { rough: 0.55, flat: false }), // the thrust levers' grips
    shield: shieldTop(),                            // the glareshield's top: slate vinyl, vents, placards
    post: std('#737B83', { rough: 0.6, metal: 0.2 }), // the windscreen posts and cheeks, painted slate, lighter than the trim
    paint: std('#8B949B', { rough: 0.75 }),         // the panel's painted body
    rivet: std('#83898F', { rough: 0.45, metal: 0.6, flat: false }),
    smoke: std('#3A2A20', { rough: 0.3, opacity: 0.72, side: THREE.DoubleSide }),
    tread: treadPlate(),
    quilt: quilting(),
    // The dials' glass: nothing of its own but what it mirrors, added over the face behind it.
    glass: wear(new THREE.MeshStandardMaterial({ color: '#5E5E5E', roughness: 0.07, metalness: 1, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), { ...WORN, grime: 0.1, relief: 0, spread: 0.05, fill: 0, mirror: 2 }),
  };
  const cab = new THREE.Group();
  zone.add(cab);
  const fixed = new THREE.Group();
  cab.add(fixed);
  const live = new THREE.Group();
  cab.add(live);

  // The floor: tread plate in the aisles beside the shaft, across the deck behind and between the
  // seats, and on into the footwell under the panel to the nose.
  const floor = sheet();
  const tile = (v) => [v.x / 0.6, v.z / 0.6];
  const down = [0, DECK + 1, 10.5];
  const shaftSide = SHAFT.half + 0.05;
  const shaftFore = SHAFT.z1 + 0.05;
  for (const s of [-1, 1]) floor.add([[s * shaftSide, DECK, SHAFT.z0], [s * HALF, DECK, SHAFT.z0], [s * HALF, DECK, shaftFore], [s * shaftSide, DECK, shaftFore]], down, tile);
  for (const s of [-1, 1]) floor.add([[s * shaftSide, DECK - 0.002, SHAFT.z0 - 0.05], [s * HALF, DECK - 0.002, SHAFT.z0 - 0.05], [s * HALF, DECK - 0.002, SHAFT.z0 + 0.05], [s * shaftSide, DECK - 0.002, SHAFT.z0 + 0.05]], down, tile);   // under the landing's edge, so no crack shows where the aisle's plate meets it
  floor.add([[-HALF, DECK, shaftFore], [HALF, DECK, shaftFore], [HALF, DECK, PANEL], [-HALF, DECK, PANEL]], down, tile);
  floor.add([[-HALF, DECK, PANEL], [HALF, DECK, PANEL], [chin(1, 1)[0], DECK, NOSE], [chin(-1, 1)[0], DECK, NOSE]], down, tile);
  floor.mesh(fixed, k.tread);

  // The side walls, cream, cut round the side windows; forward they run to the panel's face and
  // up under the windscreen's slope.
  const walls = sheet();
  for (const s of [-1, 1]) {
    const wp = (z, y) => [s * HALF, y, z];
    walls.add([wp(AFT, DECK), wp(PANEL, DECK), wp(PANEL, WIN.y0), wp(AFT, WIN.y0)], ROOM);
    walls.add([wp(AFT, WIN.y0), wp(windowAft, WIN.y0), wp(windowAft, WIN.y1), wp(AFT, WIN.y1)], ROOM);
    walls.add([wp(windowFore(WIN.y0), WIN.y0), wp(PANEL, WIN.y0), wp(frontAt(5.45), 5.45), wp(frontAt(WIN.y1), WIN.y1), wp(WIN.z1, WIN.y1)], ROOM);
    walls.add([wp(AFT, WIN.y1), wp(frontAt(WIN.y1), WIN.y1), wp(frontAt(ROOF), ROOF), wp(AFT, ROOF)], ROOM);
  }
  walls.mesh(fixed, m.wall);

  // The ceiling: painted panels round the shaft's lid, the eyebrow windows and their wells.
  const roof = sheet();
  const front = frontAt(ROOF);
  const rp = (x0, x1, z0, z1) => roof.add([[x0, ROOF, z0], [x1, ROOF, z0], [x1, ROOF, z1], [x0, ROOF, z1]], [0, DECK, 10.5]);
  rp(-HALF, HALF, AFT, SHAFT.z0);
  for (const s of [-1, 1]) rp(s * shaftSide, s * HALF, SHAFT.z0, shaftFore);
  rp(-HALF, HALF, shaftFore, BROW.z0);
  rp(-BROW.x0, BROW.x0, BROW.z0, BROW.z1);
  for (const s of [-1, 1]) rp(s * BROW.x1, s * HALF, BROW.z0, BROW.z1);
  rp(-HALF, HALF, BROW.z1, front);
  const well = ROOF + CAB.wall;
  for (const s of [-1, 1]) {
    const [xa, xb] = [s * BROW.x0, s * BROW.x1];
    const mid = [s * 0.7, ROOF, 11.3];
    roof.add([[xa, ROOF, BROW.z0], [xb, ROOF, BROW.z0], [xb, well, BROW.z0], [xa, well, BROW.z0]], mid);
    roof.add([[xa, ROOF, BROW.z1], [xb, ROOF, BROW.z1], [xb, well, BROW.z1], [xa, well, BROW.z1]], mid);
    roof.add([[xa, ROOF, BROW.z0], [xa, ROOF, BROW.z1], [xa, well, BROW.z1], [xa, well, BROW.z0]], mid);
    roof.add([[xb, ROOF, BROW.z0], [xb, ROOF, BROW.z1], [xb, well, BROW.z1], [xb, well, BROW.z0]], mid);
  }
  roof.mesh(fixed, m.wall);

  // The quilted blankets between the frames, their rolled edges tucked in against them, on the side walls aft of the side windows.
  const quilt = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) quilt.push(blanket(fixed, k.quilt, m.steel, s, FRAMES[i] + 0.017, i === 2 ? windowAft - 0.022 : FRAMES[i + 1] - 0.017, DECK + 0.1, ROOF - 0.03));
    quilt.push(blanket(fixed, k.quilt, m.steel, s, windowAft + 0.017, FRAMES[4] - 0.017, DECK + 0.1, WIN.y0 - 0.03));
  }
  joined(fixed, quilt);

  // The frames every half metre: up each wall (round the side windows) and across the roof
  // (round the shaft's lid, the overhead and the eyebrows).
  for (const z of FRAMES) {
    for (const s of [-1, 1]) {
      const x = s * (HALF - 0.035);
      const rib = (y0, y1) => box(fixed, 0.07, y1 - y0, 0.05, m.trim, x, (y0 + y1) / 2, z, false);
      if (z < windowAft - 0.03 || z > WIN.z1 + 0.03) rib(DECK, ROOF);
      else {
        const sill = z > windowFore(WIN.y0) - 0.03 ? WIN.y0 + ((z + 0.03 - (WIN.z1 - 0.3)) / 0.3) * (WIN.y1 - WIN.y0) : WIN.y0;
        rib(DECK, Math.min(WIN.y1, sill));
        rib(WIN.y1, ROOF);
      }
    }
    const gaps = [];
    if (z > SHAFT.z0 && z < shaftFore) gaps.push([-shaftSide, shaftSide]);
    if (z > OVER.z0 && z < OVER.z1) gaps.push(z < OVER.wingZ ? [-OVER.wing, OVER.wing] : [-OVER.half, OVER.half]);
    if (z > BROW.z0 && z < BROW.z1) gaps.push([BROW.x0, BROW.x1], [-BROW.x1, -BROW.x0]);
    gaps.sort((a, b) => a[0] - b[0]);
    let from = -HALF;
    for (const [a, b] of [...gaps, [HALF, HALF]]) {
      if (a - from > 0.05) box(fixed, a - from, 0.05, 0.05, m.trim, (a + from) / 2, ROOF - 0.025, z, false);
      from = Math.max(from, b);
    }
  }

  // Conduit along the roof's edges, clamped at each frame, and a junction box forward.
  for (const s of [-1, 1]) {
    tube(fixed, [s * 1.36, ROOF - 0.08, AFT + 0.05], [s * 1.36, ROOF - 0.08, 11.72], 0.022, m.steel, 8);
    tube(fixed, [s * 1.29, ROOF - 0.05, AFT + 0.05], [s * 1.29, ROOF - 0.05, 11.7], 0.015, k.black, 6);
    for (const z of FRAMES) box(fixed, 0.14, 0.03, 0.03, m.trim, s * 1.33, ROOF - 0.07, z + 0.05, false);
    box(fixed, 0.1, 0.14, 0.12, m.console, s * 1.36, ROOF - 0.12, 11.6, false);
  }

  // The windows: the windscreen's three panes from the ceiling down, the chin under the panel, the
  // side windows beside the seats and the eyebrows over them.
  for (const [u0, u1, v0, v1] of GLAZING.windscreen) {
    const top = Math.max(v0, V_ROOF);
    pane(cab, [face(u0, top), face(u1, top), face(u1, v1), face(u0, v1)]);
  }
  for (const [u0, u1, v0, v1] of GLAZING.chin) pane(cab, [chin(u0, v0), chin(u1, v0), chin(u1, v1), chin(u0, v1)]);
  for (const s of [-1, 1]) {
    const x = s * (HALF - 0.01);
    pane(cab, [[x, WIN.y0, windowAft], [x, WIN.y0, windowFore(WIN.y0)], [x, WIN.y1, WIN.z1], [x, WIN.y1, windowAft]]);
    pane(cab, [[s * BROW.x0, well, BROW.z0], [s * BROW.x1, well, BROW.z0], [s * BROW.x1, well, BROW.z1], [s * BROW.x0, well, BROW.z1]]);
  }

  // Round the windscreen: the cheeks from the side walls in to the glass, the outer frame strip,
  // the header under the ceiling's edge and the two heavy posts between the panes, riveted.
  const surround = sheet();
  const vs = [V_ROOF, 0.35, 0.5, 0.65, 0.8, V_SHIELD];
  for (const s of [-1, 1]) {
    for (let i = 0; i < vs.length - 1; i += 1) {
      const e0 = face(s, vs[i]);
      const e1 = face(s, vs[i + 1]);
      surround.add([[s * HALF, e0[1], Math.min(PANEL, e0[2])], e0, e1, [s * HALF, e1[1], Math.min(PANEL, e1[2])]], ROOM);
      surround.add([face(s, vs[i]), face(s * 0.95, vs[i]), face(s * 0.95, vs[i + 1]), face(s, vs[i + 1])], ROOM);
    }
  }
  surround.mesh(fixed, k.post);
  const inn = (p, f = 1) => [p[0], p[1] + INTO[1] * 0.03 * f, p[2] + INTO[2] * 0.03 * f];
  bar(fixed, inn(face(-1.02, V_ROOF + 0.02)), inn(face(1.02, V_ROOF + 0.02)), 0.09, 0.07, k.post, INTO);
  for (const u of [-0.34, 0.34]) {
    bar(fixed, inn(face(u, V_ROOF)), inn(face(u, V_SHIELD + 0.02)), 0.06, 0.06, k.post, INTO);
    bar(fixed, inn(face(u, V_ROOF + 0.01), 3.2), inn(face(u, V_SHIELD + 0.01), 3.0), 0.02, 0.014, k.edge, INTO);    // a bright bead down the post's face, which takes the dome's light
    for (let i = 1; i < 15; i += 1) {
      for (const du of [-0.02, 0.02]) {
        const p = inn(face(u + du, V_ROOF + ((V_SHIELD - V_ROOF) * i) / 15), 2.25);
        rivet(fixed, p, 0.008, k.rivet, INTO);
      }
    }
  }
  for (let i = 0; i < 16; i += 1) {
    const p = inn(face(-0.95 + (1.9 * i) / 15, V_ROOF + 0.02), 2.25);
    rivet(fixed, [p[0], p[1] - 0.02, p[2]], 0.008, k.rivet, INTO);
  }

  // Round the chin: its frame and centre web, the footwell's sides and front.
  const nose = sheet();
  const cq = (u0, u1, v0, v1) => nose.add([chin(u0, v0), chin(u1, v0), chin(u1, v1), chin(u0, v1)], ROOM);
  cq(-1, -0.85, 0, 1);
  cq(-0.12, 0.12, 0, 1);
  cq(0.85, 1, 0, 1);
  for (const [u0, u1] of [[-0.85, -0.12], [0.12, 0.85]]) {
    cq(u0, u1, 0, 0.1);
    cq(u0, u1, 0.9, 1);
  }
  nose.add([chin(-1, 1), chin(1, 1), [chin(1, 1)[0], DECK, NOSE], [chin(-1, 1)[0], DECK, NOSE]], ROOM);
  for (const s of [-1, 1]) nose.add([[s * HALF, DECK, PANEL], [s * HALF, SHIELD.y, PANEL], face(s, V_SHIELD), chin(s, 0), chin(s, 1), [chin(s, 1)[0], DECK, NOSE]], [0, 4.0, 12.3]);
  nose.mesh(fixed, m.trim);

  // The glareshield: its padded brow over the panel, its matt top on to the glass; the instrument
  // glow strip under the brow; the compass on its stalk in the middle.
  // One textured top, flat over the panel (0.62 deep, with the pad's lip in front of it) and fallen
  // gently to the glass over the demister grille; its picture reads from the seat.
  const pad = cyl(fixed, 0.032, 0.032, HALF * 2 - 0.02, k.black, 0, SHIELD.y - 0.03, SHIELD.z0 + 0.01, 10, false);
  pad.rotation.z = Math.PI / 2;
  const nearGlass = face(0, V_SHIELD)[2];
  const top = sheet();
  const flat = SHIELD.z1 - SHIELD.z0;
  const fall = nearGlass - SHIELD.z1;
  const cut = flat / (flat + fall);
  top.plate([0, SHIELD.y + 0.002, SHIELD.z0 + flat / 2], [-1, 0, 0], [0, 0, 1], HALF * 2 - 0.02, flat, [0, 0, 1, cut]);
  const drop = 0.07;
  const slope = Math.hypot(fall, drop);
  top.plate([0, SHIELD.y - drop / 2 + 0.002, SHIELD.z1 + fall / 2], [-1, 0, 0], [0, -drop / slope, fall / slope], HALF * 2 - 0.2, slope, [0.04, cut, 0.96, 1]);
  top.mesh(fixed, k.shield);
  box(fixed, HALF * 2 - 0.2, 0.05, 0.02, k.black, 0, SHIELD.y - 0.04, nearGlass - 0.01, false);               // the coaming lip where the grille meets the glass
  box(fixed, HALF * 2 - 0.1, 0.008, 0.012, lit('#FFC27A'), 0, SHIELD.y - 0.068, SHIELD.z0 + 0.03, false);
  cyl(fixed, 0.016, 0.03, 0.1, k.black, 0, SHIELD.y + 0.05, SHIELD.z0 + 0.25, 10, false);
  soft(fixed, 0.1, 0.07, 0.08, k.black, 0, SHIELD.y + 0.13, SHIELD.z0 + 0.25, 0.016);
  box(fixed, 0.06, 0.035, 0.004, lit('#E8DCB0'), 0, SHIELD.y + 0.135, SHIELD.z0 + 0.208, false);
  box(fixed, 0.004, 0.04, 0.005, m.danger, 0, SHIELD.y + 0.135, SHIELD.z0 + 0.205, false);

  // The panel's body: the seats' sections over the knee-holes, the centre down to the pedestal;
  // the faces drawn on one canvas in front of them, the status screen at its middle.
  for (const s of [-1, 1]) {
    box(fixed, WING, TOP - KNEE, 0.24, k.paint, s * (HALF - WING / 2), (TOP + KNEE) / 2, PANEL + 0.12, false);
    box(fixed, WING + 0.01, 0.025, 0.25, m.trim, s * (HALF - WING / 2), KNEE - 0.0125, PANEL + 0.12, false);
  }
  box(fixed, MID * 2, TOP - LOW, 0.3, k.paint, 0, (TOP + LOW) / 2, PANEL + 0.15, false);
  box(fixed, 0.62, LOW - DECK, 0.3, m.trim, 0, (LOW + DECK) / 2, PANEL + 0.15, false);
  const panelTex = canvasTex(Math.round(PANEL_W * PANEL_PPM), Math.round(PANEL_H * PANEL_PPM), (pen, w, h) => drawPanel(pen, w, h, panelState()));
  const panelMat = backlit(panelTex, PANEL_GLOW * 0.82);
  const faceSheet = sheet();
  const uvx = (px) => px / PANEL_W;
  const uvy = (py) => 1 - py / PANEL_H;
  faceSheet.plate([HALF - WING / 2, TOP - WING_H / 2, PANEL - 0.003], [-1, 0, 0], [0, 1, 0], WING, WING_H, [uvx(0), uvy(WING_H), uvx(WING), uvy(0)]);
  faceSheet.plate([0, (TOP + LOW) / 2, PANEL - 0.003], [-1, 0, 0], [0, 1, 0], MID * 2, PANEL_H, [uvx(WING), uvy(PANEL_H), uvx(PANEL_W - WING), uvy(0)]);
  faceSheet.plate([-HALF + WING / 2, TOP - WING_H / 2, PANEL - 0.003], [-1, 0, 0], [0, 1, 0], WING, WING_H, [uvx(PANEL_W - WING), uvy(WING_H), uvx(PANEL_W), uvy(0)]);
  faceSheet.mesh(cab, panelMat);
  const statusTex = canvasTex(512, 266, (pen, w, h) => drawStatus(pen, w, h, [], false));
  const statusSheet = sheet();
  statusSheet.plate([STATUS[0], STATUS[1], PANEL - 0.012], [-1, 0, 0], [0, 1, 0], 0.48, 0.25, [0, 0, 1, 1]);
  const status = statusSheet.mesh(cab, new THREE.MeshBasicMaterial({ map: statusTex, toneMapped: false }));
  status.name = 'mule-status';
  for (const [w, h, dx, dy] of [[0.52, 0.02, 0, 0.135], [0.52, 0.02, 0, -0.135], [0.02, 0.29, 0.25, 0], [0.02, 0.29, -0.25, 0]]) box(fixed, w, h, 0.02, k.black, STATUS[0] + dx, STATUS[1] + dy, PANEL - 0.012, false);
  // The modelled bezels round every dial, the knobs, the switches and the lamps.
  // Each dial lies at the foot of its bezel's chamfer, under a domed glass.
  const glasses = [];
  for (const d of DIALS) {
    const at = toPanel(d.px, d.py, 0.008);
    const foot = toPanel(d.px, d.py, 0.0032);
    const { r } = d;
    const sides = r > 0.05 ? 26 : 20;
    turnedOn(fixed, foot, [[r + 0.014, 0], [r + 0.0125, 0.0085], [r + 0.005, 0.0135], [r * 0.95, 0.0115], [r * 0.86, 0]], sides, k.black);
    glasses.push(turnedOn(cab, foot, [[r * 0.94, 0.0095], [r * 0.6, 0.0142], [0.0001, 0.016]], sides, k.glass));
    for (const a of [0.8, 2.4, 3.9, 5.5]) rivet(fixed, [at[0] + Math.cos(a) * (d.r + 0.016), at[1] + Math.sin(a) * (d.r + 0.016), at[2] - 0.001], 0.005, k.rivet, [0, 0, -1]);
  }
  for (const glass of glasses) {
    // Shaded as if it stood out three times as far, so a lamp's glint crosses it.
    const { normal } = glass.geometry.attributes;
    for (let i = 0; i < normal.count; i += 1) normal.setXYZ(i, ...V([normal.getX(i) * 3, normal.getY(i), normal.getZ(i) * 3]).normalize().toArray());
    glass.updateMatrix();
    glass.geometry = glass.geometry.toNonIndexed().applyMatrix4(glass.matrix);
  }
  joined(cab, glasses);
  for (const side of [1, -1]) {
    const at = (px) => (side > 0 ? px : PANEL_W - px);
    for (const px of [0.48, 0.78]) knob(fixed, toPanel(at(px), 0.38, 0.004), 0.013, k.black, [0, 0, -1], m.lamp);
    for (let i = 0; i < 5; i += 1) toggle(fixed, m, toPanel(at(0.05 + (i + 0.5) * 0.056), 0.34, 0.004), [0, 0, -1], [0, 1, 0], i % 2 === 0 ? 1 : -1);
    // The two warning lenses, each a lit middle in a darker moulded edge.
    for (const [px, rim, lens] of [[0.12, '#5A130D', '#A8281C'], [0.25, '#523808', '#9A6C18']]) {
      box(fixed, 0.05, 0.034, 0.016, lit(rim), ...toPanel(at(px), 0.24, 0.01), false);
      box(fixed, 0.04, 0.024, 0.006, lit(lens), ...toPanel(at(px), 0.24, 0.02), false);
    }
  }
  for (let i = 0; i < 3; i += 1) toggle(fixed, m, toPanel(0.95 + i * 0.08, 0.66, 0.004), [0, 0, -1], [0, 1, 0], -1, true);
  for (let i = 0; i < 5; i += 1) knob(fixed, toPanel(1.29 + i * 0.08, 0.68, 0.004), 0.016, k.black, [0, 0, -1], m.lamp);
  for (const [, px, py] of LAMPS) {
    const lens = cyl(fixed, 0.013, 0.013, 0.012, lit('#3BFF7A'), ...toPanel(px, py, 0.008), 8, false);
    lens.rotation.x = Math.PI / 2;
  }
  toggle(fixed, m, toPanel(1.78, 0.45, 0.004), [0, 0, -1], [0, 1, 0], -1);
  toggle(fixed, m, toPanel(1.95, 0.45, 0.004), [0, 0, -1], [0, 1, 0], -1, true);
  // The one annunciator that blinks while docked: GND PWR, lit over its drawn tile.
  const [gx, gy] = tileAt(11);
  const blink = box(live, 0.072, 0.054, 0.004, lit(PAL.amber), ...toPanel(gx, gy, 0.007), false);

  // The pedestal between the seats: its body and kick plate, its faces drawn, the three thrust
  // levers (the master), the LIFT lever, the trim wheel, the brake and the dock button.
  box(fixed, PED_W, PED_H, PED_L, m.console, 0, DECK + PED_H / 2, (PED.z0 + PED.z1) / 2, false);
  box(fixed, PED_W + 0.02, 0.08, PED_L + 0.02, m.trim, 0, DECK + 0.04, (PED.z0 + PED.z1) / 2, false);
  const pedTex = canvasTex(Math.round((PED_W + PED_L * 2) * PED_PPM), Math.round(PED_H * PED_PPM), drawPedestal);
  const pedSheet = sheet();
  const pw = PED_W + PED_L * 2;
  const pz = (PED.z0 + PED.z1) / 2;
  pedSheet.label([0, PED.top + 0.002, pz], [-1, 0, 0], [0, 0, 1], PED_W, PED_L, [0, 1 - PED_L / PED_H, PED_W / pw, 1]);
  pedSheet.label([PED.half + 0.002, DECK + PED_H / 2, pz], [0, 0, -1], [0, 1, 0], PED_L, PED_H, [PED_W / pw, 0, (PED_W + PED_L) / pw, 1]);
  pedSheet.label([-PED.half - 0.002, DECK + PED_H / 2, pz], [0, 0, 1], [0, 1, 0], PED_L, PED_H, [(PED_W + PED_L) / pw, 0, 1, 1]);
  pedSheet.mesh(cab, backlit(pedTex, 0.3));
  for (let i = 0; i < 4; i += 1) knob(fixed, [0.15 - i * 0.1, PED.top, PED.z1 - 0.445], 0.014, k.black, [0, 1, 0], m.lamp);
  const gang = new THREE.Group();
  gang.name = 'mule-throttle';
  live.add(gang);
  const pivotZ = PED.z1 - 0.19;
  const levers = LEVERS.map((x) => {
    const lever = new THREE.Group();
    lever.position.set(x, PED.top, pivotZ);
    gang.add(lever);
    box(lever, 0.016, 0.17, 0.016, m.chrome, 0, 0.085, 0, false);
    soft(lever, 0.05, 0.034, 0.045, k.grip, 0, 0.18, 0, 0.014);
    bake(lever);
    return lever;
  });
  const liftLever = new THREE.Group();
  liftLever.position.set(LIFT_X, PED.top, pivotZ);
  live.add(liftLever);
  box(liftLever, 0.016, 0.15, 0.016, m.chrome, 0, 0.075, 0, false);
  ball(liftLever, 0.026, m.danger, 0, 0.165, 0, 10, 8, false);
  bake(liftLever);
  const trim = new THREE.Group();
  trim.position.set(-PED.half - 0.004, DECK + 0.5, pz + 0.05);
  live.add(trim);
  const wheel = cyl(trim, 0.11, 0.11, 0.03, k.black, 0, 0, 0, 18, false);
  wheel.rotation.z = Math.PI / 2;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    box(trim, 0.034, 0.012, 0.012, m.lamp, 0, Math.cos(a) * 0.11, Math.sin(a) * 0.11, false);
  }
  bake(trim);
  cyl(fixed, 0.025, 0.02, 0.05, m.hazard, BRAKE[0], PED.top + 0.025, BRAKE[1], 16, false);
  box(fixed, 0.06, 0.014, 0.014, m.hazard, BRAKE[0], PED.top + 0.05, BRAKE[1], false);
  const dockY = PED.top + 0.015;
  const dock = cyl(live, 0.028, 0.03, 0.025, m.band, DOCK[0], dockY, DOCK[1], 12, false);
  dock.name = 'mule-dock';
  ring(fixed, [DOCK[0], PED.top + 0.006, DOCK[1]], 0.036, k.black, [0, 1, 0], 0.008);

  // The seats, their columns and pedals.
  chair(cab, m, k, SEATS.pilot.at, 'mule-seat-pilot');
  chair(cab, m, k, SEATS.copilot.at, 'mule-seat-copilot');
  const yokes = [PILOT, -PILOT].map((x) => column(fixed, live, m, k, x));
  for (const x of [PILOT, -PILOT]) pedals(fixed, m, k, x);

  // The overhead: its body between the eyebrows, its face drawn, the switches modelled in front
  // in five rows with red guards, the two rotary selectors, the radio heads' frames and knobs,
  // the red button.
  box(fixed, OVER.half * 2, ROOF - OVER.low, OVER_L, m.console, 0, (ROOF + OVER.low) / 2, (OVER.z0 + OVER.z1) / 2, false);
  for (const s of [-1, 1]) box(fixed, OVER.wing - OVER.half, ROOF - OVER.low, OVER.wingZ - OVER.z0, m.console, (s * (OVER.half + OVER.wing)) / 2, (ROOF + OVER.low) / 2, (OVER.z0 + OVER.wingZ) / 2, false);
  // Its sides and its back: a cover plate on each, screwed on, with the slots its radios are cooled by.
  const midY = (ROOF + OVER.low) / 2;
  for (const s of [-1, 1]) {
    const x = s * (OVER.wing + 0.002);
    const z = (OVER.z0 + OVER.wingZ) / 2;
    soft(fixed, 0.012, 0.13, 0.33, k.paint, x, midY, z, 0.005);
    for (let i = 0; i < 4; i += 1) box(fixed, 0.004, 0.011, 0.15, k.black, x + s * 0.0055, midY - 0.036 + i * 0.024, z + 0.055, false);
    for (const dy of [-0.05, 0.05]) for (const dz of [-0.15, 0.15]) rivet(fixed, [x + s * 0.0062, midY + dy, z + dz], 0.007, k.rivet, [s, 0, 0]);
    soft(fixed, 0.5, 0.13, 0.012, k.paint, s * 0.3, midY, OVER.z0 - 0.002, 0.005);
    for (const dx of [-0.23, 0.23]) for (const dy of [-0.05, 0.05]) rivet(fixed, [s * 0.3 + dx, midY + dy, OVER.z0 - 0.0082], 0.007, k.rivet, [0, 0, -1]);
  }
  const overTex = canvasTex(Math.round(OVER_W * OVER_PPM), Math.round(OVER_L * OVER_PPM), drawOverhead);
  const overSheet = sheet();
  const ox = (x) => (OVER.wing - x) / OVER_W;
  const oz = (z) => 1 - (z - OVER.z0) / OVER_L;
  const oy = OVER.low - 0.002;
  overSheet.plate([0, oy, (OVER.z0 + OVER.z1) / 2], [-1, 0, 0], [0, 0, -1], OVER.half * 2, OVER_L, [ox(OVER.half), oz(OVER.z1), ox(-OVER.half), oz(OVER.z0)]);
  for (const s of [-1, 1]) {
    const xa = s > 0 ? OVER.wing : -OVER.half;
    const xb = s > 0 ? OVER.half : -OVER.wing;
    overSheet.plate([(xa + xb) / 2, oy, (OVER.z0 + OVER.wingZ) / 2], [-1, 0, 0], [0, 0, -1], OVER.wing - OVER.half, OVER.wingZ - OVER.z0, [ox(xa), oz(OVER.wingZ), ox(xb), oz(OVER.z0)]);
  }
  overSheet.mesh(cab, backlit(overTex, 0.5, '#5A5A5A'));
  OVER_ROWS.forEach(([, guarded], i) => {
    for (let j = 0; j < 6; j += 1) toggle(fixed, m, [overX(j), oy, overRowZ(i)], [0, -1, 0], [0, 0, -1], (i + j) % 3 !== 0 ? 1 : -1, guarded.includes(j));
  });
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 0 : OVER.wing + OVER.half;
    const wx = (px) => OVER.wing - x0 - px;          // a point of the wing's canvas, across, in the room
    const head = [wx(0.14), oy, OVER.z0 + 0.08];
    for (const [w, d, dx, dz] of [[0.2, 0.012, 0, -0.037], [0.2, 0.012, 0, 0.037], [0.012, 0.086, 0.1, 0], [0.012, 0.086, -0.1, 0]]) box(fixed, w, 0.012, d, k.black, head[0] + dx, oy - 0.006, head[2] + dz, false);
    for (const px of [0.28, 0.32]) knob(fixed, [wx(px), oy, head[2]], 0.012, k.black, [0, -1, 0]);
    knob(fixed, [wx(0.18), oy, OVER.z0 + 0.27], 0.02, k.black, [0, -1, 0], m.lamp);
    if (s < 0) {
      cyl(fixed, 0.02, 0.022, 0.02, m.danger, wx(0.29), oy - 0.01, OVER.z0 + 0.28, 12, false);
      ring(fixed, [wx(0.29), oy - 0.004, OVER.z0 + 0.28], 0.026, m.hazard, [0, -1, 0], 0.006);
    }
  }

  // The side ledges under the side windows: shelves on brackets, their tops drawn.
  const ledgeTex = canvasTex(Math.round(LEDGE_W * 2 * 300), Math.round(LEDGE_L * 300), drawLedges);
  const ledgeSheet = sheet();
  for (const s of [-1, 1]) {
    const cx = (s * (HALF + LEDGE.x0)) / 2;
    box(fixed, LEDGE_W, 0.05, LEDGE_L, m.console, cx, LEDGE.y - 0.025, (LEDGE.z0 + LEDGE.z1) / 2, false);
    box(fixed, 0.03, 0.06, LEDGE_L, m.trim, s * (LEDGE.x0 + 0.015), LEDGE.y - 0.055, (LEDGE.z0 + LEDGE.z1) / 2, false);
    for (const z of [LEDGE.z0 + 0.1, LEDGE.z1 - 0.1]) bar(fixed, [s * (HALF - 0.01), LEDGE.y - 0.3, z], [s * (LEDGE.x0 + 0.02), LEDGE.y - 0.05, z], 0.03, 0.03, m.trim, [0, 0, 1]);
    const i = s > 0 ? 0 : 1;
    ledgeSheet.label([cx, LEDGE.y + 0.002, (LEDGE.z0 + LEDGE.z1) / 2], [-1, 0, 0], [0, 0, 1], LEDGE_W, LEDGE_L, [i / 2, 0, (i + 1) / 2, 1]);
  }
  ledgeSheet.mesh(cab, backlit(ledgeTex, 0.3));

  // Round the side windows and the eyebrows: their frames, the side window's latch.
  for (const s of [-1, 1]) {
    const x = s * (HALF - 0.025);
    const corners = [[WIN.y0, windowAft], [WIN.y0, windowFore(WIN.y0)], [WIN.y1, WIN.z1], [WIN.y1, windowAft]];
    corners.forEach(([ya, za], i) => {
      const [yb, zb] = corners[(i + 1) % 4];
      bar(fixed, [x, ya, za], [x, yb, zb], 0.06, 0.05, m.trim, [-s, 0, 0]);
    });
    box(fixed, 0.03, 0.12, 0.03, m.chrome, s * (HALF - 0.06), (WIN.y0 + WIN.y1) / 2, windowAft + 0.06, false);
    box(fixed, 0.03, 0.03, 0.06, k.black, s * (HALF - 0.075), (WIN.y0 + WIN.y1) / 2 + 0.05, windowAft + 0.08, false);
    for (const [a, b] of [[[BROW.x0, BROW.z0], [BROW.x1, BROW.z0]], [[BROW.x0, BROW.z1], [BROW.x1, BROW.z1]], [[BROW.x0, BROW.z0], [BROW.x0, BROW.z1]], [[BROW.x1, BROW.z0], [BROW.x1, BROW.z1]]]) {
      bar(fixed, [s * a[0], ROOF - 0.02, a[1]], [s * b[0], ROOF - 0.02, b[1]], 0.05, 0.04, m.trim, [0, -1, 0]);
    }
  }

  // The wipers standing on the outer panes, the sun visors at the outer corners with their red
  // handles, the fan clipped to the port post.
  const onGlass = (p, f = 0.012) => [p[0], p[1] + INTO[1] * f, p[2] + INTO[2] * f];
  for (const s of [-1, 1]) {
    const pivot = onGlass(face(s * 0.66, 0.92));
    bar(fixed, pivot, onGlass(face(s * 0.62, 0.55)), 0.016, 0.01, k.black, INTO);
    bar(fixed, onGlass(face(s * 0.61, 0.62), 0.02), onGlass(face(s * 0.6, 0.3), 0.02), 0.022, 0.012, k.black, INTO);
    const boss = cyl(fixed, 0.022, 0.022, 0.03, m.steel, ...pivot, 10, false);
    boss.quaternion.setFromUnitVectors(UP, V(INTO));
    const visor = new THREE.Group();
    visor.position.set(s * 1.0, ROOF - 0.05, front - 0.1);
    visor.rotation.x = -0.9;
    cab.add(visor);
    const outline = [[-0.2, 0], [0.2, 0], [0.24, -0.1], [0.16, -0.24], [-0.16, -0.24], [-0.24, -0.1]];
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))), k.smoke);
    glass.rotation.x = Math.PI / 2;
    visor.add(glass);
    outline.forEach(([ax, ay], i) => {
      const [bx, by] = outline[(i + 1) % outline.length];
      bar(visor, [ax, 0.004, ay], [bx, 0.004, by], 0.016, 0.012, m.trim, [0, 1, 0]);
    });
    soft(visor, 0.09, 0.025, 0.03, k.red, s * 0.14, -0.01, -0.235, 0.011);
    cyl(visor, 0.012, 0.012, 0.42, m.steel, 0, 0, 0, 6, false).rotation.z = Math.PI / 2;
    bake(visor);
  }
  const postAt = inn(face(0.34, 0.52));
  const fan = new THREE.Group();
  fan.position.set(postAt[0] + 0.07, postAt[1] - 0.04, postAt[2] - 0.12);
  fan.rotation.y = Math.PI + 0.35;
  live.add(fan);
  soft(fan, 0.04, 0.06, 0.06, k.black, 0, -0.08, 0.04, 0.012);
  bar(fan, [0, -0.06, 0.05], [-0.07, 0.02, 0.13], 0.025, 0.02, k.black, [0, 1, 0]);
  const motor = cyl(fan, 0.035, 0.04, 0.07, k.black, 0, 0, -0.01, 10, false);
  motor.rotation.x = Math.PI / 2;
  ring(fan, [0, 0, 0.035], 0.085, m.chrome, [0, 0, 1], 0.005);
  ring(fan, [0, 0, 0.035], 0.05, m.chrome, [0, 0, 1], 0.003);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    bar(fan, [0, 0, 0.04], [Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.04], 0.003, 0.003, m.chrome, [0, 0, 1]);
  }
  const blades = new THREE.Group();
  blades.position.set(0, 0, 0.03);
  fan.add(blades);
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2;
    const blade = box(blades, 0.035, 0.07, 0.005, std('#2E3A44', { rough: 0.5 }), Math.sin(a) * 0.04, Math.cos(a) * 0.04, 0, false);
    blade.rotation.set(0, 0.4, -a);
  }
  bake(blades);
  bake(fan);

  // Grab handles on the forward frames and the roof over the seats.
  const handle = (a, b, out) => {
    const o = V(out).multiplyScalar(0.06);
    const A = V(a);
    const B = V(b);
    tube(fixed, a, A.clone().add(o).toArray(), 0.012, m.steel, 6);
    tube(fixed, b, B.clone().add(o).toArray(), 0.012, m.steel, 6);
    tube(fixed, A.clone().add(o).toArray(), B.clone().add(o).toArray(), 0.014, m.rubber, 8);
  };
  for (const s of [-1, 1]) {
    handle([s * (HALF - 0.06), 4.75, 11.53], [s * (HALF - 0.06), 5.2, 11.53], [0, 0, -1]);
    handle([s * 0.85, ROOF - 0.03, 9.75], [s * 0.85, ROOF - 0.03, 10.25], [0, -1, 0]);
  }

  // The headsets on their hooks aft of the side windows, the microphone on its coiled cord at the
  // pilot's left, the clipboard with the route chart on the co-pilot's ledge.
  const swing = [];
  for (const s of [-1, 1]) {
    const hook = [s * (HALF - 0.05), 4.98, windowAft - 0.18];
    soft(fixed, 0.06, 0.08, 0.025, m.trim, s * (HALF - 0.015), hook[1], hook[2], 0.01);
    bar(fixed, [s * (HALF - 0.02), hook[1] - 0.02, hook[2]], [s * (HALF - 0.09), hook[1] + 0.01, hook[2]], 0.012, 0.012, m.chrome, [0, 1, 0]);
    const set = new THREE.Group();
    set.position.set(s * (HALF - 0.09), hook[1] + 0.01, hook[2]);
    live.add(set);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 6, 14, Math.PI), k.black);
    band.position.set(0, -0.085, 0);
    band.rotation.y = Math.PI / 2;
    set.add(band);
    for (const dz of [-0.085, 0.085]) {
      cyl(set, 0.048, 0.048, 0.04, k.black, 0, -0.1, dz, 12, false).rotation.x = Math.PI / 2;
      cyl(set, 0.04, 0.04, 0.012, m.rubber, 0, -0.1, dz * 0.72, 12, false).rotation.x = Math.PI / 2;
    }
    bar(set, [0, -0.11, 0.1], [-s * 0.05, -0.16, 0.17], 0.008, 0.008, k.black, [1, 0, 0]);
    box(set, 0.02, 0.02, 0.03, m.rubber, -s * 0.05, -0.165, 0.175, false);
    bar(set, [0, -0.14, -0.1], [0, -0.45, -0.12], 0.008, 0.008, k.black, [1, 0, 0]);
    bake(set);
    swing.push({ part: set, axis: 'x', phase: s });
  }
  const micClip = [HALF - 0.05, 4.62, 11.7];
  soft(fixed, 0.03, 0.05, 0.04, m.trim, HALF - 0.02, micClip[1] + 0.02, micClip[2], 0.01);
  const mic = new THREE.Group();
  mic.position.set(...micClip);
  live.add(mic);
  soft(mic, 0.035, 0.1, 0.055, k.black, 0, -0.06, 0, 0.014);
  box(mic, 0.036, 0.04, 0.045, std('#3A3D41', { rough: 0.8 }), 0, -0.04, -0.006, false);
  box(mic, 0.01, 0.03, 0.02, m.danger, -0.02, -0.07, 0, false);
  bake(mic);
  swing.push({ part: mic, axis: 'z', phase: 0.5 });
  coil(fixed, [[HALF - 0.05, 4.5, 11.7], [HALF - 0.08, 4.33, 11.62], [HALF - 0.1, 4.26, 11.5], [HALF - 0.08, LEDGE.y + 0.03, 11.38]], 0.012, 22, 0.0035, k.black, [1, 0, 0]);
  const board = new THREE.Group();
  board.position.set(-(HALF - LEDGE_W / 2), LEDGE.y + 0.006, 11.2);
  board.rotation.y = 0.12;
  cab.add(board);
  box(board, 0.15, 0.008, 0.31, std('#6A4A2E', { rough: 0.8 }), 0, 0, 0, false);
  box(board, 0.07, 0.014, 0.03, m.chrome, 0, 0.007, 0.13, false);
  sign(board, 0.13, 0.25, drawChart, { x: 0, y: 0.006, z: -0.02, rx: -Math.PI / 2, rz: Math.PI, ppm: 1100 });
  bake(board);

  // The dome lamp and the red night lamp in the roof.
  cyl(fixed, 0.1, 0.12, 0.03, m.trim, 0, ROOF - 0.015, shaftFore + 0.07, 16, false);
  cyl(fixed, 0.085, 0.085, 0.012, lit('#FFE6C4'), 0, ROOF - 0.034, shaftFore + 0.07, 16, false);
  glow(cab, '#FFE6C4', 0.45, 0, ROOF - 0.07, shaftFore + 0.07, 0.45);
  cyl(fixed, 0.05, 0.06, 0.03, m.trim, -0.95, ROOF - 0.015, 9.3, 10, false);
  cyl(fixed, 0.04, 0.04, 0.01, lit('#D2261A'), -0.95, ROOF - 0.034, 9.3, 10, false);
  for (const dx of [-0.03, 0, 0.03]) box(fixed, 0.006, 0.006, 0.1, m.trim, -0.95 + dx, ROOF - 0.042, 9.3, false);

  // Placards on the quilting aft of the side windows.
  stencil(cab, 'HARNESS ON\nFOR LIFT', 0.03, { color: PAL.stencil, ground: '#E8E4D6', frame: '#1A1C20', at: { x: HALF - 0.03, y: 5.15, z: 9.25, ry: -Math.PI / 2 } });
  stencil(cab, 'CREW 2 + 1\nNO SMOKING', 0.03, { color: PAL.stencil, ground: '#E8E4D6', frame: '#1A1C20', at: { x: -(HALF - 0.03), y: 5.15, z: 9.25, ry: Math.PI / 2 } });

  // The landing: the jump seat folded on the starboard wall, the extinguisher in its bracket on
  // the port wall by the hatch lever.
  const jx = -(HALF - 0.03);
  const jz = AFT + 0.36;
  for (const dz of [-0.24, 0.24]) tube(fixed, [jx + 0.02, DECK + 0.05, jz + dz], [jx + 0.02, DECK + 1.6, jz + dz], 0.018, m.steel, 8);
  box(fixed, 0.06, 0.56, 0.44, m.trim, jx + 0.04, DECK + 1.15, jz, false);
  box(fixed, 0.05, 0.5, 0.4, m.webbing, jx + 0.08, DECK + 1.15, jz, false);
  box(fixed, 0.07, 0.42, 0.42, m.trim, jx + 0.1, DECK + 0.62, jz, false);
  box(fixed, 0.03, 0.38, 0.38, k.cloth, jx + 0.15, DECK + 0.62, jz, false);
  for (const dz of [-0.09, 0.09]) box(fixed, 0.012, 0.62, 0.04, k.strap, jx + 0.112, DECK + 1.05, jz + dz, false);
  box(fixed, 0.02, 0.05, 0.08, m.chrome, jx + 0.17, DECK + 0.8, jz, false);
  stencil(cab, 'JUMP SEAT', 0.032, { color: PAL.white, ground: '#26292D', at: { x: jx + 0.012, y: DECK + 1.5, z: jz, ry: Math.PI / 2 } });
  const ex = HALF - 0.11;
  const ez = AFT + 0.32;
  cyl(fixed, 0.07, 0.07, 0.4, m.danger, ex, DECK + 0.3, ez, 14, false);
  ball(fixed, 0.07, m.danger, ex, DECK + 0.5, ez, 12, 6, false);
  cyl(fixed, 0.025, 0.03, 0.07, k.black, ex, DECK + 0.6, ez, 8, false);
  bar(fixed, [ex, DECK + 0.64, ez], [ex - 0.02, DECK + 0.66, ez + 0.1], 0.02, 0.012, m.chrome, [0, 1, 0]);
  bar(fixed, [ex, DECK + 0.62, ez - 0.01], [ex, DECK + 0.68, ez - 0.09], 0.016, 0.01, m.chrome, [0, 1, 0]);
  cyl(fixed, 0.016, 0.016, 0.006, m.lamp, ex - 0.03, DECK + 0.6, ez, 8, false).rotation.z = Math.PI / 2;
  tube(fixed, [ex, DECK + 0.6, ez - 0.02], [ex - 0.03, DECK + 0.45, ez - 0.075], 0.011, k.black, 6);
  tube(fixed, [ex - 0.03, DECK + 0.45, ez - 0.075], [ex - 0.02, DECK + 0.2, ez - 0.08], 0.011, k.black, 6);
  for (const y of [DECK + 0.18, DECK + 0.42]) box(fixed, 0.1, 0.03, 0.17, m.trim, ex + 0.02, y, ez, false);
  box(fixed, 0.03, 0.56, 0.08, m.trim, HALF - 0.02, DECK + 0.36, ez, false);
  stencil(cab, 'FIRE EXT', 0.045, { color: PAL.white, ground: PAL.danger, at: { x: HALF - 0.012, y: DECK + 0.78, z: ez, ry: -Math.PI / 2 } });

  bake(fixed);
  // The cream walls and roof as smooth sprayed panels, not the coarser enamel of the small fittings.
  for (const part of fixed.children) relit(part, 9);
  for (const part of fixed.children) if (part.userData.baked?.startsWith('enamel|0.8|0|')) wear(part.material, { ...WORN, set: 'plastic', setScale: 0.6, setStrength: [1.5, 0.9, 1.5], chips: 0.004, mirror: 0.2 });

  // The lights: the dome, warm, and the instrument glow low over the panel.
  const dome = new THREE.PointLight('#FFE6C4', 3.2, 5.5, 1.6);
  dome.position.set(0, ROOF - 0.3, 10.8);
  zone.add(dome);
  const glowLight = new THREE.PointLight('#FFB15C', 0.6, 2.4, 1.6);
  glowLight.position.set(0, SHIELD.y + 0.2, 11.55);
  zone.add(glowLight);

  return {
    cab,
    panel: { tex: panelTex, mat: panelMat, key: '', at: -Infinity },
    status: { tex: statusTex, key: null },
    levers,
    liftLever,
    trim,
    dock,
    dockY,
    yokes,
    swing,
    fan: blades,
    blink,
    glowLight,
    push: 0,
    now: 0,
  };
}

///////////////
// Controls
///////////////

const sit = (name, seatAt, label, helm) => ({
  id: helm ? 'mule-seat' : `mule-seat-${name}`,
  part: `mule-seat-${name}`,
  kind: 'seat',
  act: 'sit',
  label,
  seat: { eye: seatAt.eye, look: seatAt.look, helm, stand: seatAt.stand },
});

export const controls = [
  sit('pilot', { ...SEATS.pilot, eye: HELM.eye, look: HELM.look }, "Pilot's seat: sit and fly", true),
  sit('copilot', SEATS.copilot, "Co-pilot's seat: sit", false),
  {
    id: 'mule-throttle',
    part: 'mule-throttle',
    kind: 'lever',
    act: 'depart',
    label: 'Throttles: lift off',
    seconds: 0.8,
    move: (p, own) => {
      if (own) own.push = Math.sin(Math.PI * p);
    },
  },
  {
    id: 'mule-dock',
    part: 'mule-dock',
    kind: 'button',
    act: 'home',
    label: 'Dock: fly home',
    seconds: 0.4,
    move: (p, own) => {
      if (own?.dock) own.dock.position.y = own.dockY - 0.01 * Math.sin(Math.PI * p);
    },
  },
  {
    id: 'mule-sessions',
    part: 'mule-status',
    kind: 'screen',
    act: 'sessions',
    label: 'Status screen: sessions',
    seconds: 0.3,
  },
];

///////////////
// Every frame
///////////////

const REST = -0.38;                                 // a thrust lever pulled back to idle
const FULL = 0.38;                                  // and pushed to the stop

// The levers from the engines, the needles from the flight (drawn again only when one would
// move), the glow, GND PWR blinking while docked, the sessions on the screen, the shake.
export function idle(t, own, drive = {}) {
  if (!own?.levers) return;
  own.now = t;
  const want = throttle(drive);
  const phase = drive.phase ?? 'docked';
  const docked = phase === 'docked';
  const flight = clamp(drive.flight ?? 0);
  const push = 0.35 * (own.push ?? 0);
  const power = [want.mains, want.centre, want.mains];
  own.levers.forEach((lever, i) => {
    lever.rotation.x = REST + (FULL - REST) * Math.max(power[i], push);
  });
  own.liftLever.rotation.x = REST + (FULL - REST) * Math.max(want.lifts, push);
  own.trim.rotation.x = docked ? 0 : 0.6 * flight;
  const s = panelState(drive);
  const key = JSON.stringify(s);
  if (key !== own.panel.key && t - own.panel.at > 0.125) {
    own.panel.key = key;
    own.panel.at = t;
    const canvas = own.panel.tex.image;
    drawPanel(canvas.getContext('2d'), canvas.width, canvas.height, s);
    own.panel.tex.needsUpdate = true;
    own.panel.mat.emissiveIntensity = PANEL_GLOW * s.power;
    own.glowLight.intensity = 0.6 + 5 * (s.power - 0.82);
  }
  own.blink.visible = docked;
  if (docked) own.blink.material.color.set(Math.floor(t / 1.2) % 2 ? PAL.amber : '#3A2810');
  const list = drive.sessions ?? [];
  const rows = list.map((row) => `${row.name}|${row.status}`).join(';') + (drive.empty ? '!' : '');
  if (rows !== own.status.key) {
    own.status.key = rows;
    const canvas = own.status.tex.image;
    drawStatus(canvas.getContext('2d'), canvas.width, canvas.height, list, !!drive.empty);
    own.status.tex.needsUpdate = true;
  }
  const shake = clamp(drive.shake ?? 0);
  own.cab.position.set(0.004 * shake * Math.sin(t * 31), 0.003 * shake * Math.sin(t * 27 + 1), 0);
  own.yokes.forEach((yoke, i) => {
    yoke.rotation.x = (phase === 'lift' ? -0.1 * Math.sin(Math.PI * flight) : 0) + shake * 0.03 * Math.sin(t * 9 + i);
    yoke.rotation.z = shake * 0.05 * Math.sin(t * 7 + i * 2);
  });
  for (const { part, axis, phase: k } of own.swing) part.rotation[axis] = shake * 0.35 * Math.sin(t * 6.3 + k * 2);
  if (!docked) own.fan.rotation.z = t * 25;
}

// Nothing is added round the hull while boarding: the cab is seen through its glass.
export function cockpit() {
  return {};
}
