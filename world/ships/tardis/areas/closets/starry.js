// What the observatory and the star chart room share: turned, bevelled and bent shapes that carry
// their texture coordinates in metres, walnut and brass, books, rolled charts and green lamps, the
// engraver's constellation figures, and the sky itself, worked out by the eye's own line of sight.
import { THREE, std, canvasTex } from './kit.js';
import { merge, hash, TAU } from '../../kit.js';
import { PAIR } from './orbits.js';

export { TAU, hash };

///////////////
// Shapes
///////////////

function shape(position, normal, uv, index) {
  const made = new THREE.BufferGeometry();
  made.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  made.setIndex(index);
  return made;
}

// Turned on a lathe: \`profile\` is [[r, y], ...] from the bottom up. Gentle bends are smooth and
// sharp ones stay sharp, as a chisel leaves them.
export function turned(profile, segs = 20, from = 0, arc = TAU) {
  if (arc === TAU) segs = Math.min(segs, Math.ceil(5 + Math.max(...profile.map(([r]) => r)) * 95));   // no more sides than its size can show
  const position = [], normal = [], uv = [], index = [];
  const runs = [];
  for (let i = 0; i + 1 < profile.length; i += 1) {
    const [r0, y0] = profile[i], [r1, y1] = profile[i + 1];
    const long = Math.hypot(r1 - r0, y1 - y0) || 1;
    runs.push([(y1 - y0) / long, (r0 - r1) / long, long]);
  }
  const between = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > 0.72 ? [a[0] + b[0], a[1] + b[1]] : null);
  const wide = Math.max(...profile.map(([r]) => r));
  let v = 0;
  runs.forEach((run, i) => {
    const ends = [between(runs[i - 1], run) ?? run, between(run, runs[i + 1]) ?? run];
    const start = position.length / 3;
    for (let e = 0; e < 2; e += 1) {
      const [r, y] = profile[i + e];
      const size = Math.hypot(ends[e][0], ends[e][1]) || 1;
      for (let k = 0; k <= segs; k += 1) {
        const a = from + (k / segs) * arc;
        position.push(r * Math.sin(a), y, r * Math.cos(a));
        normal.push((ends[e][0] / size) * Math.sin(a), ends[e][1] / size, (ends[e][0] / size) * Math.cos(a));
        uv.push((k / segs) * arc * wide, v + e * run[2]);
      }
    }
    v += run[2];
    for (let k = 0; k < segs; k += 1) {
      const a = start + k, b = a + segs + 1;
      if (profile[i][0] > 1e-5) index.push(a, a + 1, b + 1);
      if (profile[i + 1][0] > 1e-5) index.push(a, b + 1, b);
    }
  });
  return shape(position, normal, uv, index);
}

// A raised panel w by h facing +z, its back at z = 0 and its face at z = d, all four edges bevelled
// by b. \`cuts\` columns let it bend to a round wall; \`across\` lays the grain along x.
export function slab(w, h, d, b = 0.008, cuts = 1, across = false) {
  const position = [], normal = [], uv = [], index = [];
  b = Math.min(b, w * 0.45, h * 0.45, d);
  const quad = (p, n) => {
    const at = position.length / 3;
    const size = Math.hypot(...n);
    for (const [x, y, z] of p) {
      position.push(x, y, z);
      normal.push(n[0] / size, n[1] / size, n[2] / size);
      const s = Math.abs(n[0]) > 0.9 * size ? z : x;
      const t = Math.abs(n[1]) > 0.9 * size ? z : y;
      uv.push(...(across ? [t, s] : [s, t]));
    }
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const X = w / 2, Y = h / 2, low = d - b;
  for (let k = 0; k < cuts; k += 1) {
    const o0 = -X + (w * k) / cuts, o1 = -X + (w * (k + 1)) / cuts;
    const i0 = k ? o0 : -X + b, i1 = k + 1 < cuts ? o1 : X - b;
    quad([[i0, -Y + b, d], [i1, -Y + b, d], [i1, Y - b, d], [i0, Y - b, d]], [0, 0, 1]);
    quad([[o0, -Y, low], [o1, -Y, low], [i1, -Y + b, d], [i0, -Y + b, d]], [0, -1, 1]);
    quad([[i0, Y - b, d], [i1, Y - b, d], [o1, Y, low], [o0, Y, low]], [0, 1, 1]);
    if (low > 1e-4) {
      quad([[o0, -Y, 0], [o1, -Y, 0], [o1, -Y, low], [o0, -Y, low]], [0, -1, 0]);
      quad([[o0, Y, low], [o1, Y, low], [o1, Y, 0], [o0, Y, 0]], [0, 1, 0]);
    }
  }
  quad([[-X, Y, low], [-X, -Y, low], [-X + b, -Y + b, d], [-X + b, Y - b, d]], [-1, 0, 1]);
  quad([[X, -Y, low], [X, Y, low], [X - b, Y - b, d], [X - b, -Y + b, d]], [1, 0, 1]);
  if (low > 1e-4) {
    quad([[-X, Y, 0], [-X, -Y, 0], [-X, -Y, low], [-X, Y, low]], [-1, 0, 0]);
    quad([[X, -Y, 0], [X, Y, 0], [X, Y, low], [X, -Y, low]], [1, 0, 0]);
  }
  return shape(position, normal, uv, index);
}

// A board lying flat, its top at y = 0 and h thick, w by d, all round bevelled.
export const board = (w, d, h, b = 0.008, cuts = 1) => slab(w, d, h, b, cuts, true).rotateX(-Math.PI / 2).translate(0, -h, 0);

// A flat outline [[s, n], ...] drawn along stations { at, side, out }: a rib, a rail, a frame.
export function swept(stations, section, shut = true) {
  const position = [], normal = [], uv = [], index = [];
  const count = section.length - (shut ? 0 : 1);
  // The section runs from +s to -s over the face that looks out; the stations may run either way.
  const { side: S, out: N } = stations[0], [A, B] = [stations[0].at, stations[1].at];
  const ahead = [S[1] * N[2] - S[2] * N[1], S[2] * N[0] - S[0] * N[2], S[0] * N[1] - S[1] * N[0]].reduce((sum, x, k) => sum + x * (B[k] - A[k]), 0) < 0;
  let u = 0;
  for (let j = 0; j < count; j += 1) {
    const [s0, n0] = section[j], [s1, n1] = section[(j + 1) % section.length];
    const long = Math.hypot(s1 - s0, n1 - n0);
    const flat = [(n1 - n0) / long, (s0 - s1) / long];
    const start = position.length / 3;
    let v = 0;
    stations.forEach((st, i) => {
      if (i) v += Math.hypot(...st.at.map((x, k) => x - stations[i - 1].at[k]));
      for (const [s, n, e] of [[s0, n0, 0], [s1, n1, 1]]) {
        position.push(...st.at.map((x, k) => x + st.side[k] * s + st.out[k] * n));
        normal.push(...st.side.map((x, k) => x * flat[0] + st.out[k] * flat[1]));
        uv.push(u + e * long, v);
      }
      if (i) {
        const a = start + (i - 1) * 2;
        if (ahead) index.push(a, a + 3, a + 1, a, a + 2, a + 3); else index.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    });
    u += long;
  }
  return shape(position, normal, uv, index);
}

// A round bar from a to b, and a bent one through points.
export function bar(a, b, r, sides = 8, r1 = r) {
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from);
  const long = way.length();
  return turned([[r, 0], [r1, long]], sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.divideScalar(long))).translate(...a);
}
export function bent(points, r, segs = 12, sides = 6, round = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), round);
  const made = new THREE.TubeGeometry(curve, segs, r, sides, round);
  const long = curve.getLength();
  const uv = made.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i) * TAU * r, uv.getX(i) * long);
  return made;
}
export function hoop(R, r, segs = 40, sides = 6, arc = TAU) {
  const made = new THREE.TorusGeometry(R, r, sides, segs, arc);
  const uv = made.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getY(i) * TAU * r, uv.getX(i) * arc * R);
  return made;
}
// A flat ring facing +z, its texture run round it: u along, v from its inner edge to its outer, 0 to 1.
export function dial(r0, r1, segs = 48, rows = 1) {
  const position = [], normal = [], uv = [], index = [];
  for (let i = 0; i <= rows; i += 1) for (let k = 0; k <= segs; k += 1) {
    const a = (k / segs) * TAU, r = r0 + ((r1 - r0) * i) / rows;
    position.push(Math.sin(a) * r, Math.cos(a) * r, 0);
    normal.push(0, 0, 1);
    uv.push(k / segs, i / rows);
  }
  for (let i = 0; i < rows; i += 1) for (let k = 0; k < segs; k += 1) {
    const a = i * (segs + 1) + k, b = a + segs + 1;
    index.push(a, b + 1, b, a, a + 1, b + 1);
  }
  return shape(position, normal, uv, index);
}
// A toothed wheel facing +z, r to its teeth's tips, its rim \`rim\` wide.
export function gear(r, teeth, deep, thick, rim = r * 0.25) {
  const position = [], normal = [], uv = [], index = [];
  const out = [];
  for (let k = 0; k < teeth; k += 1) for (const [f, q] of [[0, -deep], [0.18, 0], [0.45, 0], [0.63, -deep]]) {
    const a = ((k + f) / teeth) * TAU;
    out.push([Math.cos(a), Math.sin(a), r + q]);
  }
  const point = (x, y, z, n) => { position.push(x, y, z); normal.push(...n); uv.push(x, y + z); return position.length / 3 - 1; };
  out.forEach(([c0, s0, r0], k) => {
    const [c1, s1, r1] = out[(k + 1) % out.length];
    const inner = r - deep - rim;
    const a = point(c0 * inner, s0 * inner, thick, [0, 0, 1]), b = point(c0 * r0, s0 * r0, thick, [0, 0, 1]);
    const c = point(c1 * r1, s1 * r1, thick, [0, 0, 1]), d = point(c1 * inner, s1 * inner, thick, [0, 0, 1]);
    index.push(a, b, c, a, c, d);
    const e = [s1 * r1 - s0 * r0, c0 * r0 - c1 * r1], size = Math.hypot(...e);
    const n = [e[0] / size, e[1] / size, 0];
    const p = point(c0 * r0, s0 * r0, 0, n), q = point(c1 * r1, s1 * r1, 0, n), s = point(c1 * r1, s1 * r1, thick, n), t = point(c0 * r0, s0 * r0, thick, n);
    index.push(p, q, s, p, s, t);
  });
  return shape(position, normal, uv, index);
}
// Set a piece's texture coordinates into a cell [u0, v0, u1, v1] of an atlas, by its own extent.
export function cell(piece, [u0, v0, u1, v1]) {
  const uv = piece.attributes.uv;
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (let i = 0; i < uv.count; i += 1) { a = Math.min(a, uv.getX(i)); b = Math.max(b, uv.getX(i)); c = Math.min(c, uv.getY(i)); d = Math.max(d, uv.getY(i)); }
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, u0 + ((uv.getX(i) - a) / (b - a || 1)) * (u1 - u0), v0 + ((uv.getY(i) - c) / (d - c || 1)) * (v1 - v0));
  return piece;
}

// A piece without the faces whose front cannot be seen from anywhere among the points `eyes`.
function facing(piece, eyes) {
  const p = piece.attributes.position.array;
  const keep = [];
  for (let i = 0; i < p.length; i += 9) {
    const ax = p[i], ay = p[i + 1], az = p[i + 2];
    const ux = p[i + 3] - ax, uy = p[i + 4] - ay, uz = p[i + 5] - az, vx = p[i + 6] - ax, vy = p[i + 7] - ay, vz = p[i + 8] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const flat = nx * ax + ny * ay + nz * az;
    if (eyes.some((e) => nx * e[0] + ny * e[1] + nz * e[2] > flat)) keep.push(i / 3);
  }
  if (keep.length * 9 === p.length) return piece;
  if (!keep.length) return null;
  const made = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(piece.attributes)) {
    const out = new Float32Array(keep.length * 3 * itemSize);
    keep.forEach((from, k) => out.set(array.subarray(from * itemSize, (from + 3) * itemSize), k * 3 * itemSize));
    made.setAttribute(name, new THREE.BufferAttribute(out, itemSize));
  }
  return made;
}

// Small parts joined by material, each in a tint of its own where the material takes one. on() gives
// a place of its own to put things in; round() a wall bent to a drum: x runs round it in metres from
// the middle of its back, z out from it toward the room.
export function stack(parent) {
  const sheets = new Map();
  const posed = (at, turn, size) => new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size));
  const place = (base, warp) => ({
    put(material, geometry, at = [0, 0, 0], turn = [0, 0, 0], size = 1, tint = null) {
      const piece = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      piece.applyMatrix4(base.clone().multiply(posed(at, turn, size)));
      warp?.(piece);
      if (material.vertexColors) {
        const c = new THREE.Color(tint ?? '#FFFFFF');
        const paint = new Float32Array(piece.attributes.position.count * 3);
        for (let i = 0; i < paint.length; i += 3) { paint[i] = c.r; paint[i + 1] = c.g; paint[i + 2] = c.b; }
        piece.setAttribute('color', new THREE.BufferAttribute(paint, 3));
      }
      if (!sheets.has(material)) sheets.set(material, []);
      sheets.get(material).push(piece);
    },
    on: (at, turn = [0, 0, 0], size = 1) => place(base.clone().multiply(posed(at, turn, size)), warp),
    round: (cz, R) => place(new THREE.Matrix4(), (piece) => {
      const p = piece.attributes.position, n = piece.attributes.normal;
      for (let i = 0; i < p.count; i += 1) {
        const a = p.getX(i) / R, r = R - p.getZ(i), c = Math.cos(a), s = Math.sin(a), nx = n.getX(i), nz = n.getZ(i);
        p.setXYZ(i, r * s, p.getY(i), cz - r * c);
        n.setXYZ(i, nx * c - nz * s, n.getY(i), nx * s + nz * c);
      }
    }),
    // With `eyes`, points round all the space the eye can stand in, a face that turns its back on
    // every one of them is left out: nobody can ever see it. Only for what never moves.
    done(eyes = null) {
      const made = [];
      for (const [material, whole] of sheets) {
        const pieces = eyes && material.side === THREE.FrontSide ? whole.map((piece) => facing(piece, eyes)).filter(Boolean) : whole;
        if (!pieces.length) continue;
        const colours = material.vertexColors ? pieces.map((piece) => piece.attributes.color.array) : null;
        const mesh = merge(parent, pieces, material);
        if (colours) {
          const all = new Float32Array(mesh.geometry.attributes.position.count * 3);
          let at = 0;
          for (const part of colours) { all.set(part, at); at += part.length; }
          mesh.geometry.setAttribute('color', new THREE.BufferAttribute(all, 3));
        }
        made.push(mesh);
      }
      sheets.clear();
      return made;
    },
  });
  return place(new THREE.Matrix4(), null);
}

///////////////
// Finishes
///////////////

const repeated = (texture, per, up = per) => {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1 / per, 1 / up);
  return texture;
};

// Old walnut, its grain up v: 0.8 m to the tile. Drawn pale, for a material's colour to deepen.
export function walnut(size = 512) {
  return repeated(canvasTex(size, size, (pen, w, h) => {
    pen.fillStyle = '#B99A7C';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 26; k += 1) {
      const x = hash(k * 3.1) * w, wide = 14 + hash(k * 5.3) * 50;
      for (const dx of [-w, 0, w]) {
        const g = pen.createLinearGradient(x + dx - wide, 0, x + dx + wide, 0);
        const tone = k % 3 ? '70,38,18' : '236,204,160';
        g.addColorStop(0, 'rgba(' + tone + ',0)');
        g.addColorStop(0.5, 'rgba(' + tone + ',0.3)');
        g.addColorStop(1, 'rgba(' + tone + ',0)');
        pen.fillStyle = g;
        pen.fillRect(x + dx - wide, 0, wide * 2, h);
      }
    }
    const heart = [0.3, 0.78].map((c) => c * w);
    for (let k = 0; k < 230; k += 1) {
      const x = (k / 230) * w + (hash(k * 7.7) - 0.5) * 5;
      pen.strokeStyle = 'rgba(' + (hash(k * 2.3) > 0.3 ? '58,28,12' : '30,14,8') + ',' + (0.12 + hash(k * 4.1) * 0.4) + ')';
      pen.lineWidth = 0.6 + hash(k * 6.7) * 1.5;
      pen.beginPath();
      for (let s = 0; s <= 16; s += 1) {
        const y = (s / 16) * h, turn = (y / h) * TAU;
        let sway = Math.sin(turn + x * 0.012) * 3 + Math.sin(turn * 2 + x * 0.03) * 1.5;
        for (const c of heart) sway += (x < c ? -1 : 1) * 20 * Math.exp(-(((x - c) / 46) ** 2)) * (0.5 + 0.5 * Math.cos(turn + c));
        pen.lineTo(x + sway, y);
      }
      pen.stroke();
    }
    pen.fillStyle = 'rgba(26,12,6,0.5)';
    for (let k = 0; k < 1500; k += 1) pen.fillRect(hash(k * 3.7) * w, hash(k * 9.1) * h, 1, 3 + hash(k * 1.3) * 9);
  }), 0.8);
}

// Brass that hands have polished and years have dulled: 0.5 m to the tile.
function tarnish() {
  return repeated(canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#F2EAD8';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k += 1) {
      const r = 8 + hash(k * 3.3) * 42, x = hash(k * 5.9) * w, y = hash(k * 7.1) * h;
      for (const [dx, dy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const g = pen.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, k % 3 ? 'rgba(92,58,24,0.13)' : 'rgba(255,250,226,0.25)');
        g.addColorStop(1, 'rgba(92,58,24,0)');
        pen.fillStyle = g;
        pen.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      }
    }
    for (let k = 0; k < 160; k += 1) {
      pen.strokeStyle = k % 2 ? 'rgba(70,42,16,0.2)' : 'rgba(255,255,240,0.3)';
      pen.lineWidth = 0.7;
      const x = hash(k * 2.9) * w, y = hash(k * 4.7) * h;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x + (hash(k * 8.3) - 0.5) * 60, y + (hash(k * 6.1) - 0.5) * 12);
      pen.stroke();
    }
  }), 0.5);
}

// A polished thing shows the room round it: the dark floor, a bright line of lamps where the wall
// meets the roof, the shade over it, and the window's own colour where it looks that way.
export function polished(material, { lampLine = '#FFB868', window = '#5A78D0', to = [0, 0.2, -1], strong = 1 } = {}) {
  const c = (hex) => { const k = new THREE.Color(hex); return 'vec3(' + [k.r, k.g, k.b].map((v) => v.toFixed(3)).join(',') + ')'; };
  const way = new THREE.Vector3(...to).normalize().toArray().map((v) => v.toFixed(3)).join(',');
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = (shader, renderer) => {
    was?.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', '{\n'
      + '  vec3 pn = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));\n'
      + '  vec3 pe = normalize((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom);\n'
      + '  vec3 pr = reflect(-pe, pn);\n'
      + '  float over = smoothstep(-0.55, 0.05, pr.y) * (1.0 - 0.45 * smoothstep(0.35, 0.75, pr.y));\n  diffuseColor.rgb *= 0.4 + 0.85 * over;\n'
      + '  float line = exp(-pow((pr.y - 0.2) / 0.1, 2.0)) * (0.65 + 0.35 * sin(atan(pr.x, pr.z) * 12.0)) + 0.35 * exp(-pow((pr.y - 0.62) / 0.16, 2.0));\n'
      + '  float pane = smoothstep(0.72, 0.9, dot(pr, vec3(' + way + ')));\n'
      + '  outgoingLight += diffuseColor.rgb * (1.0 - roughnessFactor) * ' + strong.toFixed(2) + ' * (' + c(lampLine) + ' * line * 1.5 + ' + c(window) + ' * pane * 1.1);\n'
      + '}\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'starry-polished ' + strong + lampLine + window + way + key;
  return material;
}

// The two rooms' common finishes, lit: \`shine\` as polished() takes it.
export function finishes(light, shine = {}) {
  const grain = walnut();
  const dull = tarnish();
  const wood = (color, rough, own = '#0A0402') => {
    const m = std(color, { rough, flat: false, emissive: own });
    m.map = grain;
    m.bumpMap = grain;
    m.bumpScale = 0.6;
    m.vertexColors = true;
    return light(m);
  };
  const metalled = (color, rough, own) => {
    const m = std(color, { rough, metal: 0.85, flat: false, emissive: own });
    m.map = dull;
    m.vertexColors = true;
    return light(polished(m, shine));
  };
  return {
    grain, dull,
    walnut: wood('#94704E', 0.4, '#0B0603'),
    dark: wood('#664A38', 0.44, '#070403'),
    brass: metalled('#D8B06A', 0.18, '#1A1006'),
    bronze: metalled('#8E6A48', 0.34, '#0C0704'),
    enamel: light(Object.assign(polished(std('#2A5A48', { rough: 0.2, flat: false, emissive: '#03100C' }), { ...shine, strong: 0.5 }), { vertexColors: true, map: dull })),
    iron: metalled('#34363E', 0.42, '#060608'),
  };
}

///////////////
// The things in both rooms
///////////////

// Books' backs, sixteen of them on one sheet, each with its bands and gilt.
const BACKS = 16;
export function backs() {
  const hide = ['#5A2018', '#23384E', '#3A4426', '#6A4422', '#2A2230', '#7A2A22', '#1E4640', '#54381E', '#40202E', '#2E3A5A', '#735630', '#3C1A14', '#26324A', '#4E5A34', '#803E24', '#1C2A2A'];
  return canvasTex(512, 256, (pen, w, h) => {
    const s = w / BACKS;
    hide.forEach((tone, k) => {
      const x = k * s;
      pen.fillStyle = tone;
      pen.fillRect(x, 0, s, h);
      for (let j = 0; j < 60; j += 1) {
        pen.fillStyle = j % 2 ? 'rgba(0,0,0,0.16)' : 'rgba(255,220,170,0.09)';
        pen.fillRect(x + hash(k * 9 + j) * s, hash(k * 5 + j * 3) * h, 2 + hash(j) * 6, 1 + hash(j * 7) * 5);
      }
      const gold = k % 5 === 3 ? '#C8B490' : '#E0AC50';
      const bands = 3 + (k % 3);
      for (let b = 0; b <= bands; b += 1) {
        const y = h * (0.07 + (0.84 * b) / bands);
        pen.fillStyle = 'rgba(0,0,0,0.4)';
        pen.fillRect(x, y + 4, s, 3);
        pen.fillStyle = 'rgba(255,230,190,0.18)';
        pen.fillRect(x, y - 1, s, 4);
        pen.fillStyle = gold;
        pen.fillRect(x + 2, y - 4, s - 4, 1.5);
        pen.fillRect(x + 2, y + 8, s - 4, 1.5);
      }
      const y = h * (0.07 + 0.84 / bands) + 12;
      pen.fillStyle = k % 3 ? '#1C0E0A' : '#7A2018';
      pen.fillRect(x + 3, y, s - 6, (h * 0.84) / bands - 22);
      pen.fillStyle = gold;
      for (let j = 0; j < 4; j += 1) pen.fillRect(x + 6 + hash(k + j) * 3, y + 6 + j * 8, s - 12 - hash(k * 3 + j) * 8, 2.4);
      pen.strokeStyle = gold;
      pen.lineWidth = 1.3;
      for (let b = 2; b < bands; b += 1) {
        const cy = h * (0.07 + (0.84 * (b + 0.55)) / bands);
        pen.beginPath();
        for (let j = 0; j <= 10; j += 1) { const r = j % 2 ? 3 : 8, a = (j / 10) * TAU; pen.lineTo(x + s / 2 + Math.sin(a) * r, cy + Math.cos(a) * r); }
        pen.stroke();
      }
    });
  });
}
// One book standing with its rounded back to +z, w thick, h tall, d deep, its foot at y = 0.
export function book(w, h, d, back, bare = 3) {
  const position = [], normal = [], uv = [], index = [];
  const u = (f) => (back + 0.04 + f * 0.92) / BACKS;
  const quad = (p, n, t) => {
    const at = position.length / 3;
    p.forEach((q, i) => { position.push(...q); normal.push(...(Array.isArray(n[0]) ? n[i] : n)); uv.push(...t[i]); });
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  };
  const X = w / 2, bow = w * 0.28;
  const arc = [[-X, -bow, -0.9], [0, 0, 0], [X, -bow, 0.9]];
  for (let k = 0; k < 2; k += 1) {
    const [x0, z0, a0] = arc[k], [x1, z1, a1] = arc[k + 1];
    const n0 = [Math.sin(a0), 0, Math.cos(a0)], n1 = [Math.sin(a1), 0, Math.cos(a1)];
    quad([[x0, 0, z0], [x1, 0, z1], [x1, h, z1], [x0, h, z0]], [n0, n1, n1, n0], [[u(k / 2), 0], [u((k + 1) / 2), 0], [u((k + 1) / 2), 1], [u(k / 2), 1]]);
  }
  const plain = [[u(0.04), 0.02], [u(0.08), 0.02], [u(0.08), 0.05], [u(0.04), 0.05]];
  quad([[-X, h, -bow], [X, h, -bow], [X, h, -d], [-X, h, -d]], [0, 1, 0], plain);
  if (bare & 2) quad([[X, 0, -bow], [X, 0, -d], [X, h, -d], [X, h, -bow]], [1, 0, 0], plain);
  if (bare & 1) quad([[-X, 0, -d], [-X, 0, -bow], [-X, h, -bow], [-X, h, -d]], [-1, 0, 0], plain);
  return shape(position, normal, uv, index);
}
// A shelf of them from x0 to x1, standing on y with their backs at z: heights, girths and leans vary.
export function shelve(place, material, [x0, x1], y, z, tall, seed, full = 0.9) {
  const high = (k) => tall * (0.7 + hash(k * 2.9) * 0.28);
  let x = x0, k = seed * 31;
  while (x < x0 + (x1 - x0) * full) {
    const w = 0.028 + hash(k * 1.7) * 0.036, h = high(k);
    if (x + w > x1) break;
    const last = x + w * 2.4 > x0 + (x1 - x0) * full;
    const lean = last ? 0.16 : hash(k * 4.3) > 0.9 ? 0.05 : 0;
    place.put(material, book(w * 0.96, h, 0.16, Math.floor(hash(k * 6.1) * BACKS), (x === x0 || high(k - 1) < h - 0.01 || last ? 1 : 0) + (last || high(k + 1) < h - 0.01 ? 2 : 0)), [x + w / 2 + (last ? h * 0.09 : 0), y, z - hash(k * 3.1) * 0.018], [0, 0, lean], 1, new THREE.Color().setScalar(0.75 + hash(k * 5.7) * 0.45));
    x += w + (last ? 0.05 : 0.001);
    k += 1;
  }
}

// Rolled charts: eight ends and eight wraps on one sheet, ends in its upper half.
const ROLLS = 8;
export function rolled() {
  const paper = ['#E8D6AE', '#DCC493', '#C9AE7C', '#EFE4C6', '#8FA8B4', '#D8BC8A', '#B89468', '#E2CFA2'];
  return canvasTex(512, 256, (pen, w, h) => {
    const s = w / ROLLS;
    paper.forEach((tone, k) => {
      const x = (k + 0.5) * s, y = h / 4;
      pen.fillStyle = tone;
      pen.fillRect(k * s, 0, s, h);
      pen.fillStyle = 'rgba(38,20,8,0.88)';
      pen.beginPath();
      pen.arc(x, y, s * 0.13, 0, TAU);
      pen.fill();
      pen.strokeStyle = 'rgba(70,40,16,0.75)';
      pen.lineWidth = 1.4;
      pen.beginPath();
      for (let j = 0; j <= 150; j += 1) { const a = j * 0.24 + k, r = s * (0.13 + (0.34 * j) / 150); pen.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      pen.stroke();
      const g = pen.createLinearGradient(0, h / 2, 0, h);
      g.addColorStop(0, 'rgba(60,34,12,0.55)');
      g.addColorStop(0.25, 'rgba(60,34,12,0)');
      g.addColorStop(1, 'rgba(60,34,12,0.3)');
      pen.fillStyle = g;
      pen.fillRect(k * s, h / 2, s, h / 2);
      pen.strokeStyle = 'rgba(80,60,30,0.35)';
      for (let j = 0; j < 5; j += 1) { pen.beginPath(); pen.arc(k * s + hash(k * 7 + j) * s, h * (0.55 + hash(k + j * 3) * 0.4), 8 + j * 4, 0, 2); pen.stroke(); }
      const ribbon = ['#8A1E1A', '#24507A', '#3A5A30', '#6A2A5A'][k % 4];
      pen.fillStyle = ribbon;
      if (k % 3 !== 2) pen.fillRect(k * s, h * 0.68, s, 9);
      if (k % 4 === 1) { pen.fillStyle = '#A01E18'; pen.beginPath(); pen.arc(x, h * 0.7, 9, 0, TAU); pen.fill(); }
    });
  });
}
// One roll lying along z, its end at z = 0 facing +z, r round and \`long\` back from there.
export function roll(r, long, k, sides = 8) {
  const position = [], normal = [], uv = [], index = [];
  const v = (f) => 0.02 + f * 0.46, u = (f) => (k + 0.03 + f * 0.94) / ROLLS;
  for (let i = 0; i <= sides; i += 1) {
    const a = (i / sides) * TAU, c = Math.cos(a), s = Math.sin(a);
    position.push(c * r, s * r, 0, c * r, s * r, -long);
    normal.push(c, s, 0, c, s, 0);
    uv.push(u(i / sides), v(1), u(i / sides), v(0));
    // Its underside lies on the shelf, unseen.
    if (i && Math.sin(a - Math.PI / sides) > -0.5) index.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  }
  const at = position.length / 3;
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * TAU;
    position.push(Math.cos(a) * r, Math.sin(a) * r, 0);
    normal.push(0, 0, 1);
    uv.push((k + 0.5 + Math.cos(a) * 0.48) / ROLLS, 0.75 + Math.sin(a) * 0.24);
    if (i > 1) index.push(at, at + i - 1, at + i);
  }
  return shape(position, normal, uv, index);
}

// Green glass lit from within: brightest where the lamp stands behind it, pale at its rim.
export function greenGlass() {
  const m = std('#0E4A30', { rough: 0.12, flat: false, emissive: '#0F7A46', ei: 0.75, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float up = abs(inverseTransformDirection(normalize(vNormal), viewMatrix).y);\n  totalEmissiveRadiance *= 1.7 * pow(1.0 - up * 0.92, 1.6) + 0.06;');
  };
  m.customProgramCacheKey = () => 'starry-green';
  return m;
}
// A banker's lamp standing at the place's origin, its shade along x, its light at y = 0.33.
export function bankers(place, brass, glass, bulb) {
  place.put(brass, turned([[0.088, 0], [0.088, 0.014], [0.05, 0.024], [0.016, 0.045], [0.011, 0.07], [0.018, 0.086], [0.01, 0.102], [0.009, 0.4], [0.016, 0.412], [0, 0.44]], 13));
  const stations = [];
  for (let k = 0; k <= 8; k += 1) {
    const f = k / 8 - 0.5, close = 1 - 0.12 * (2 * Math.abs(f)) ** 6;
    stations.push({ at: [f * 0.27, 0.32, 0], side: [0, 0, close], out: [0, close, 0] });
  }
  const half = [];
  for (let k = 0; k <= 8; k += 1) { const a = (k / 8) * Math.PI; half.push([Math.cos(a) * 0.066, Math.sin(a) * 0.075]); }
  const shade = swept(stations, half.reverse(), false);
  const sp = shade.attributes.position, sn = shade.attributes.normal;
  for (let i = 0; i < sp.count; i += 1) { const y = (sp.getY(i) - 0.32) / 0.0056, z = sp.getZ(i) / 0.0044, q = Math.hypot(y, z) || 1; sn.setXYZ(i, 0, y / q, z / q); }
  place.put(glass, shade);
  for (const s of [-1, 1]) {
    const end = new THREE.CircleGeometry(0.06, 10, 0, Math.PI);
    place.put(glass, end, [s * 0.134, 0.32, 0], [0, (s * Math.PI) / 2, 0], [1, 1.1, 1]);
  }
  place.put(brass, bar([-0.14, 0.32, 0.066], [0.14, 0.32, 0.066], 0.004, 5));
  place.put(brass, bar([-0.14, 0.32, -0.066], [0.14, 0.32, -0.066], 0.004, 5));
  place.put(bulb, turned([[0, -0.09], [0.017, -0.08], [0.02, 0], [0.017, 0.08], [0, 0.09]], 8), [0, 0.345, 0], [0, 0, Math.PI / 2]);
}

///////////////
// The engraver
///////////////

// Constellation figures, each in a box from -1 to 1, y down: \`body\` closed outlines, \`lines\` open
// ones, \`stars\` where its stars stand.
const FIGURES = {
  lion: {
    body: [[[-0.98, -0.2], [-0.9, -0.42], [-0.76, -0.6], [-0.5, -0.66], [-0.24, -0.46], [0.2, -0.38], [0.55, -0.42], [0.74, -0.22], [0.72, 0.08], [0.84, 0.36], [0.72, 0.7], [0.88, 0.8], [0.6, 0.83], [0.52, 0.6], [0.54, 0.34], [0.34, 0.2], [0, 0.22], [-0.26, 0.26], [-0.32, 0.5], [-0.4, 0.78], [-0.6, 0.82], [-0.52, 0.6], [-0.52, 0.32], [-0.72, 0.36], [-0.96, 0.5], [-1.0, 0.36], [-0.78, 0.14], [-0.72, 0.0], [-0.9, -0.04]]],
    lines: [[[0.7, -0.3], [0.96, -0.46], [0.92, -0.76], [1.06, -0.9]], [[-0.82, -0.34], [-0.78, -0.36]], [[-0.62, -0.58], [-0.66, -0.3], [-0.52, 0.02], [-0.6, 0.2]], [[-0.46, -0.62], [-0.44, -0.3], [-0.34, -0.02], [-0.42, 0.2]], [[-0.3, -0.5], [-0.26, -0.24], [-0.18, 0], [-0.26, 0.2]], [[0.5, 0.3], [0.46, 0.05], [0.56, -0.16]]],
    stars: [[-0.78, -0.4], [-0.5, -0.6], [-0.42, -0.1], [-0.5, 0.3], [0.5, -0.36], [0.72, -0.1], [0.9, -0.74], [0.6, 0.7]],
  },
  bull: {
    body: [[[-0.7, 0.02], [-0.78, -0.24], [-0.62, -0.42], [-0.4, -0.44], [-0.1, -0.62], [0.3, -0.5], [0.66, -0.52], [0.9, -0.3], [0.86, 0.1], [0.6, 0.26], [0.3, 0.3], [0.14, 0.34], [0.2, 0.6], [0.05, 0.84], [-0.1, 0.8], [0.0, 0.58], [-0.12, 0.36], [-0.34, 0.4], [-0.5, 0.62], [-0.74, 0.6], [-0.72, 0.5], [-0.56, 0.46], [-0.5, 0.22], [-0.6, 0.14]]],
    lines: [[[-0.7, -0.32], [-0.94, -0.46], [-0.98, -0.8], [-0.86, -0.92]], [[-0.5, -0.42], [-0.44, -0.72], [-0.6, -0.96]], [[-0.62, -0.2], [-0.58, -0.22]], [[-0.36, -0.4], [-0.3, -0.1], [-0.42, 0.16]], [[-0.2, -0.54], [-0.12, -0.2], [-0.24, 0.2]], [[0.88, -0.3], [1.0, -0.1], [0.94, 0.3], [1.04, 0.44]]],
    stars: [[-0.94, -0.84], [-0.6, -0.92], [-0.6, -0.2], [-0.4, 0.04], [0.2, -0.46], [0.8, -0.3], [0.04, 0.7]],
  },
  bear: {
    body: [[[-0.96, 0.02], [-0.88, -0.2], [-0.7, -0.34], [-0.64, -0.48], [-0.54, -0.36], [-0.24, -0.44], [0.2, -0.5], [0.6, -0.42], [0.84, -0.12], [0.8, 0.2], [0.86, 0.56], [0.92, 0.72], [0.62, 0.74], [0.6, 0.46], [0.4, 0.28], [0.36, 0.62], [0.16, 0.7], [0.14, 0.3], [-0.2, 0.26], [-0.2, 0.62], [-0.44, 0.7], [-0.42, 0.34], [-0.5, 0.24], [-0.62, 0.56], [-0.86, 0.6], [-0.7, 0.2], [-0.74, 0.1]]],
    lines: [[[-0.74, -0.16], [-0.7, -0.17]], [[-0.5, -0.3], [-0.38, -0.06], [-0.46, 0.2]], [[0.44, 0.26], [0.4, 0], [0.52, -0.24]], [[0.8, -0.2], [1.0, -0.3], [1.08, -0.2]], [[-0.96, 0.02], [-0.8, 0.02]]],
    stars: [[0.24, -0.42], [0.66, -0.3], [0.6, 0.12], [0.2, 0.1], [-0.3, -0.36], [-0.68, -0.3], [-0.94, 0.0]],
  },
  swan: {
    body: [[[-1.0, 0.1], [-0.88, 0.0], [-0.74, 0.04], [-0.46, -0.02], [-0.2, -0.12], [-0.26, -0.5], [-0.06, -0.94], [0.1, -0.7], [0.2, -0.76], [0.24, -0.5], [0.34, -0.52], [0.3, -0.2], [0.5, -0.1], [0.94, -0.18], [0.84, 0.02], [0.96, 0.18], [0.5, 0.14], [0.26, 0.2], [0.4, 0.5], [0.26, 0.52], [0.24, 0.76], [0.1, 0.72], [0.0, 0.94], [-0.2, 0.56], [-0.16, 0.16], [-0.46, 0.12], [-0.76, 0.14], [-0.88, 0.12]]],
    lines: [[[-0.1, -0.7], [0.0, -0.16]], [[0.04, -0.62], [0.1, -0.16]], [[0.18, -0.5], [0.2, -0.14]], [[-0.06, 0.62], [0.0, 0.16]], [[0.12, 0.6], [0.1, 0.18]], [[0.24, 0.44], [0.18, 0.18]], [[0.5, 0.0], [0.86, 0.0]], [[-0.84, 0.06], [-0.82, 0.05]]],
    stars: [[-0.94, 0.06], [-0.4, 0.05], [0.06, 0.02], [0.56, 0.02], [-0.04, -0.8], [0.02, 0.82]],
  },
  eagle: {
    body: [[[-0.2, -0.76], [-0.02, -0.9], [0.14, -0.74], [0.16, -0.5], [0.46, -0.66], [0.96, -0.6], [0.82, -0.36], [0.9, -0.24], [0.68, -0.12], [0.72, 0.04], [0.48, 0.02], [0.28, 0.14], [0.2, 0.4], [0.34, 0.84], [0.1, 0.72], [0.0, 0.92], [-0.12, 0.72], [-0.36, 0.82], [-0.2, 0.4], [-0.28, 0.14], [-0.5, 0.04], [-0.72, 0.06], [-0.68, -0.12], [-0.92, -0.22], [-0.82, -0.36], [-0.96, -0.6], [-0.46, -0.66], [-0.14, -0.5], [-0.1, -0.68]]],
    lines: [[[0.3, -0.5], [0.76, -0.4]], [[0.3, -0.36], [0.72, -0.2]], [[0.26, -0.2], [0.58, -0.04]], [[-0.3, -0.5], [-0.76, -0.4]], [[-0.3, -0.36], [-0.72, -0.2]], [[-0.26, -0.2], [-0.58, -0.04]], [[0.02, -0.76], [0.04, -0.75]], [[0, 0.44], [0, 0.8]]],
    stars: [[0, -0.76], [0.8, -0.5], [-0.8, -0.5], [0.02, -0.1], [0, 0.6]],
  },
  crab: {
    body: [[[-0.44, 0.0], [-0.34, -0.26], [0, -0.36], [0.34, -0.26], [0.44, 0.0], [0.3, 0.3], [0, 0.4], [-0.3, 0.3]], [[-0.5, -0.5], [-0.8, -0.66], [-0.76, -0.98], [-0.56, -0.8], [-0.5, -0.98], [-0.32, -0.8], [-0.34, -0.56]], [[0.5, -0.5], [0.8, -0.66], [0.76, -0.98], [0.56, -0.8], [0.5, -0.98], [0.32, -0.8], [0.34, -0.56]]],
    lines: [[[-0.3, -0.26], [-0.56, -0.3], [-0.44, -0.5]], [[0.3, -0.26], [0.56, -0.3], [0.44, -0.5]], ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => [[s * 0.4, -0.06 + k * 0.1], [s * 0.78, -0.16 + k * 0.17], [s * 0.96, 0.08 + k * 0.24]])), [[-0.2, -0.1], [0, -0.2], [0.2, -0.1]], [[-0.24, 0.1], [0, 0.02], [0.24, 0.1]]],
    stars: [[-0.6, -0.84], [0.6, -0.84], [-0.16, 0], [0.18, 0.02], [0, 0.32]],
  },
  scorpion: {
    body: [[[-0.6, 0.1], [-0.5, -0.12], [-0.2, -0.2], [0.14, -0.16], [0.4, -0.02], [0.56, 0.2], [0.74, 0.3], [0.86, 0.1], [0.8, -0.2], [0.62, -0.4], [0.5, -0.62], [0.36, -0.6], [0.4, -0.74], [0.66, -0.8], [0.76, -0.5], [0.98, -0.26], [1.04, 0.16], [0.84, 0.5], [0.52, 0.44], [0.26, 0.28], [-0.1, 0.3], [-0.46, 0.28]], [[-0.8, -0.24], [-1.0, -0.4], [-0.9, -0.72], [-0.8, -0.48], [-0.66, -0.66], [-0.62, -0.36]], [[-0.8, 0.44], [-1.0, 0.56], [-0.92, 0.88], [-0.8, 0.66], [-0.68, 0.84], [-0.62, 0.54]]],
    lines: [[[-0.54, 0.0], [-0.74, -0.06], [-0.72, -0.28]], [[-0.54, 0.2], [-0.74, 0.28], [-0.7, 0.5]], ...[0, 1, 2].flatMap((k) => [[[-0.3 + k * 0.2, -0.18], [-0.36 + k * 0.22, -0.46], [-0.5 + k * 0.24, -0.56]], [[-0.3 + k * 0.2, 0.3], [-0.34 + k * 0.22, 0.58], [-0.46 + k * 0.24, 0.72]]]), [[-0.2, -0.18], [-0.16, 0.06], [-0.22, 0.28]], [[0.06, -0.16], [0.1, 0.06], [0.02, 0.28]], [[0.3, -0.06], [0.24, 0.28]], [[0.56, 0.2], [0.48, 0.42]], [[0.78, 0.3], [0.86, 0.48]], [[0.84, 0.0], [1.02, -0.04]]],
    stars: [[-0.86, -0.6], [-0.86, 0.76], [-0.4, 0.06], [0.0, 0.06], [0.4, 0.2], [0.8, 0.4], [0.94, 0.0], [0.7, -0.5], [0.42, -0.66]],
  },
  fish: {
    body: [[[-1.0, 0.0], [-0.7, -0.24], [-0.2, -0.36], [0.2, -0.3], [0.56, -0.12], [0.98, -0.4], [0.88, 0.0], [0.98, 0.38], [0.56, 0.12], [0.2, 0.28], [-0.2, 0.34], [-0.7, 0.2]]],
    lines: [[[-0.66, -0.2], [-0.54, 0.0], [-0.66, 0.18]], [[-0.8, -0.05], [-0.78, -0.06]], [[-0.3, -0.35], [-0.1, -0.6], [0.2, -0.52], [0.16, -0.3]], [[-0.2, 0.34], [0.0, 0.54], [0.12, 0.3]], ...[0, 1, 2, 3].map((k) => [[-0.36 + k * 0.2, -0.24 + k * 0.03], [-0.28 + k * 0.2, 0.0], [-0.36 + k * 0.2, 0.24 - k * 0.03]]), [[0.62, -0.06], [0.9, -0.28]], [[0.62, 0.06], [0.9, 0.26]], [[0.62, 0], [0.84, 0]]],
    stars: [[-0.9, 0], [-0.2, -0.3], [0.3, 0.0], [0.92, -0.3], [0.92, 0.3]],
  },
  whale: {
    body: [[[-0.98, 0.06], [-0.9, -0.24], [-0.6, -0.42], [-0.2, -0.38], [0.16, -0.12], [0.46, 0.04], [0.68, -0.06], [0.72, -0.34], [0.5, -0.56], [0.62, -0.78], [0.8, -0.66], [1.02, -0.8], [1.0, -0.56], [0.9, -0.4], [0.94, 0.0], [0.72, 0.28], [0.36, 0.36], [-0.1, 0.4], [-0.56, 0.4], [-0.74, 0.24], [-0.6, 0.12]]],
    lines: [[[-0.74, -0.16], [-0.7, -0.18]], [[-0.98, 0.06], [-0.8, 0.1], [-0.6, 0.1]], [[-0.4, 0.36], [-0.3, 0.7], [-0.06, 0.66], [-0.12, 0.4]], [[-0.5, -0.42], [-0.6, -0.72], [-0.8, -0.8]], [[-0.44, -0.42], [-0.36, -0.76], [-0.16, -0.84]], [[-0.4, 0.3], [0, 0.26], [0.4, 0.22]], [[-0.5, 0.18], [0, 0.12], [0.4, 0.12]], [[-0.3, -0.36], [-0.2, -0.1]], [[-0.1, -0.26], [0, -0.04]], [[0.1, -0.14], [0.16, 0.04]]],
    stars: [[-0.7, -0.17], [-0.3, 0.0], [0.2, 0.1], [0.7, 0.16], [0.84, -0.6], [-0.3, 0.6]],
  },
  hare: {
    body: [[[-0.9, 0.0], [-0.84, -0.2], [-0.64, -0.28], [-0.4, -0.72], [-0.2, -0.86], [-0.22, -0.6], [-0.42, -0.24], [-0.1, -0.24], [0.3, -0.36], [0.66, -0.2], [0.8, 0.02], [0.94, -0.1], [0.96, 0.08], [0.8, 0.2], [0.94, 0.5], [0.72, 0.5], [0.5, 0.3], [0.1, 0.28], [-0.3, 0.24], [-0.66, 0.5], [-0.8, 0.46], [-0.56, 0.18], [-0.7, 0.08]]],
    lines: [[[-0.72, -0.1], [-0.68, -0.11]], [[-0.4, -0.5], [-0.3, -0.7]], [[0.4, 0.26], [0.34, 0.0], [0.5, -0.14], [0.7, 0]], [[-0.38, -0.16], [-0.3, 0.04], [-0.4, 0.2]]],
    stars: [[-0.7, -0.1], [-0.26, -0.8], [0, 0], [0.5, -0.24], [0.8, 0.44], [-0.7, 0.44]],
  },
  serpent: {
    body: [[[-0.98, -0.4], [-0.8, -0.56], [-0.6, -0.44], [-0.5, -0.1], [-0.3, 0.2], [-0.06, 0.1], [0.06, -0.24], [0.3, -0.42], [0.54, -0.2], [0.6, 0.14], [0.78, 0.3], [1.02, 0.12], [0.86, 0.46], [0.56, 0.34], [0.4, 0.0], [0.3, -0.2], [0.18, -0.06], [0.06, 0.28], [-0.24, 0.44], [-0.54, 0.22], [-0.68, -0.14], [-0.76, -0.32]]],
    lines: [[[-0.98, -0.4], [-1.1, -0.34]], [[-1.1, -0.34], [-1.18, -0.4]], [[-1.1, -0.34], [-1.16, -0.24]], [[-0.8, -0.46], [-0.78, -0.46]], [[-0.62, -0.18], [-0.46, -0.24]], [[-0.44, 0.2], [-0.34, 0.06]], [[-0.1, 0.36], [-0.12, 0.14]], [[0.2, -0.16], [0.08, -0.26]], [[0.38, -0.12], [0.5, -0.26]], [[0.5, 0.2], [0.64, 0.12]]],
    stars: [[-0.8, -0.46], [-0.52, 0.04], [-0.18, 0.28], [0.14, -0.2], [0.46, -0.14], [0.68, 0.32]],
  },
  ship: {
    body: [[[-0.96, 0.14], [-0.7, 0.24], [-0.2, 0.3], [0.4, 0.26], [0.74, 0.06], [0.8, -0.24], [0.98, -0.3], [0.94, 0.1], [0.74, 0.5], [0.3, 0.64], [-0.3, 0.64], [-0.7, 0.5]], [[-0.44, -0.72], [0.0, -0.66], [0.4, -0.76], [0.52, -0.4], [0.42, -0.04], [0.0, 0.04], [-0.4, -0.02], [-0.32, -0.36]]],
    lines: [[[0.0, -0.98], [0.02, 0.3]], [[-0.5, -0.76], [0.46, -0.8]], [[0.0, -0.98], [-0.9, 0.12]], [[0.0, -0.98], [0.84, -0.26]], [[-0.16, -0.68], [-0.08, -0.34], [-0.16, 0.02]], [[0.2, -0.7], [0.28, -0.36], [0.2, 0.0]], ...[0, 1, 2, 3, 4].map((k) => [[-0.5 + k * 0.24, 0.42], [-0.66 + k * 0.24, 0.9]]), [[-0.8, 0.36], [0.76, 0.36]], [[-0.7, 0.48], [0.74, 0.46]], [[0.0, -0.98], [0.2, -0.92], [0.34, -0.98]]],
    stars: [[0.0, -0.96], [-0.86, 0.16], [0.88, -0.24], [-0.4, 0.6], [0.36, 0.6], [0.46, -0.42]],
  },
  lyre: {
    body: [[[-0.3, 0.8], [0.3, 0.8], [0.44, 0.5], [0.3, 0.32], [-0.3, 0.32], [-0.44, 0.5]]],
    lines: [[[-0.36, 0.4], [-0.74, -0.1], [-0.5, -0.56], [-0.66, -0.84]], [[0.36, 0.4], [0.74, -0.1], [0.5, -0.56], [0.66, -0.84]], [[-0.28, 0.36], [-0.6, -0.1], [-0.4, -0.52]], [[0.28, 0.36], [0.6, -0.1], [0.4, -0.52]], [[-0.62, -0.56], [0.62, -0.56]], [[-0.62, -0.5], [0.62, -0.5]], ...[-2, -1, 0, 1, 2].map((k) => [[k * 0.1, -0.52], [k * 0.08, 0.6]]), [[-0.3, 0.62], [0.3, 0.62]]],
    stars: [[-0.66, -0.8], [0.66, -0.8], [-0.3, 0.7], [0.3, 0.7], [0, -0.54]],
  },
  crown: {
    body: [[[-0.8, 0.5], [-0.9, -0.3], [-0.5, 0.1], [-0.4, -0.5], [-0.1, 0.02], [0.0, -0.7], [0.1, 0.02], [0.4, -0.5], [0.5, 0.1], [0.9, -0.3], [0.8, 0.5], [0.0, 0.62]]],
    lines: [[[-0.8, 0.32], [0, 0.44], [0.8, 0.32]], [[-0.5, 0.42], [-0.46, 0.42]], [[0.0, 0.52], [0.04, 0.52]], [[0.5, 0.42], [0.46, 0.42]]],
    stars: [[-0.9, -0.34], [-0.4, -0.54], [0, -0.74], [0.4, -0.54], [0.9, -0.34]],
  },
  goblet: {
    body: [[[-0.56, -0.8], [0.56, -0.8], [0.5, -0.3], [0.24, 0.02], [0.08, 0.12], [0.1, 0.5], [0.4, 0.76], [0, 0.84], [-0.4, 0.76], [-0.1, 0.5], [-0.08, 0.12], [-0.24, 0.02], [-0.5, -0.3]]],
    lines: [[[-0.54, -0.8], [0, -0.68], [0.54, -0.8]], [[-0.52, -0.42], [0, -0.3], [0.52, -0.42]], [[-0.1, 0.3], [0, 0.34], [0.1, 0.3]], [[0.54, -0.66], [0.86, -0.5], [0.72, -0.16], [0.4, -0.16]], [[-0.54, -0.66], [-0.86, -0.5], [-0.72, -0.16], [-0.4, -0.16]]],
    stars: [[-0.56, -0.8], [0.56, -0.8], [0, -0.3], [0, 0.4], [0.34, 0.78], [-0.34, 0.78]],
  },
  // A tall box with a lamp on it.
  box: {
    straight: true,
    body: [[[-0.44, 0.92], [-0.44, 0.82], [-0.38, 0.82], [-0.38, -0.6], [-0.44, -0.6], [-0.44, -0.72], [-0.34, -0.72], [-0.34, -0.8], [-0.1, -0.84], [-0.1, -0.98], [0.1, -0.98], [0.1, -0.84], [0.34, -0.8], [0.34, -0.72], [0.44, -0.72], [0.44, -0.6], [0.38, -0.6], [0.38, 0.82], [0.44, 0.82], [0.44, 0.92]]],
    lines: [[[0, -0.6], [0, 0.82]], ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => [[s * 0.08, -0.5 + k * 0.33], [s * 0.3, -0.5 + k * 0.33], [s * 0.3, -0.24 + k * 0.33], [s * 0.08, -0.24 + k * 0.33], [s * 0.08, -0.5 + k * 0.33]])), ...[-1, 1].map((s) => [[s * 0.19, -0.5], [s * 0.19, -0.24]])],
    stars: [[0, -0.98], [-0.44, -0.66], [0.44, -0.66], [-0.44, 0.88], [0.44, 0.88], [0, 0.1]],
  },
};
export const FIGURED = Object.keys(FIGURES);

const smoothly = (pen, points, shut) => {
  const n = points.length;
  const at = (i) => (shut ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  pen.moveTo(...points[0]);
  for (let i = 0; i < (shut ? n : n - 1); i += 1) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    pen.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
};

// A star as an engraver cuts one: \`points\` rays about a clear middle.
export function star(pen, x, y, r, points = 6, turn = 0) {
  pen.beginPath();
  for (let k = 0; k < points * 2; k += 1) {
    const a = turn + (k / (points * 2)) * TAU, q = k % 2 ? r * 0.36 : r;
    pen.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q);
  }
  pen.closePath();
  pen.fill();
}

// One figure engraved at (x, y), s from its middle to its edge: washed, hatched along its underside,
// outlined, and its stars set and joined.
export function engrave(pen, name, x, y, s, { turn = 0, flip = false, ink = '#3A2210', wash = null, hatch = 0.5, gold = ink, fine = 1, weld = false } = {}) {
  const figure = FIGURES[name];
  const c = Math.cos(turn), n = Math.sin(turn);
  const to = ([a, b]) => { const q = (flip ? -a : a) * s, r = b * s; return [x + q * c - r * n, y + q * n + r * c]; };
  const trace = (points, shut) => {
    const placed = points.map(to);
    if (figure.straight) { pen.moveTo(...placed[0]); for (const p of placed.slice(1)) pen.lineTo(...p); if (shut) pen.closePath(); } else smoothly(pen, placed, shut);
  };
  const outline = () => { pen.beginPath(); for (const part of figure.body) trace(part, true); };
  pen.save();
  pen.lineJoin = pen.lineCap = 'round';
  pen.strokeStyle = ink;
  if (wash) { outline(); pen.fillStyle = wash; pen.fill(); }
  if (hatch) {
    pen.save();
    outline();
    pen.clip();
    pen.globalAlpha = hatch;
    pen.lineWidth = Math.max(0.5, s * 0.006) * fine;
    pen.beginPath();
    const step = Math.max(2.6, s * 0.045);
    for (let q = -s * 1.5; q < s * 1.5; q += step) {
      const long = s * (0.25 + 0.55 * hash(Math.round(q / step) * 3.3 + s));
      const a = x + q, b = y + s * 0.95;
      pen.moveTo(a, b);
      pen.quadraticCurveTo(a + long * 0.3, b - long * 0.7, a + long * 0.8, b - long * 1.15);
    }
    pen.stroke();
    pen.restore();
  }
  outline();
  pen.lineWidth = Math.max(0.9, s * 0.018) * fine;
  pen.stroke();
  pen.lineWidth = Math.max(0.6, s * 0.01) * fine;
  pen.beginPath();
  for (const line of figure.lines) trace(line, false);
  pen.stroke();
  pen.fillStyle = pen.strokeStyle = gold;
  const stars = figure.stars.map(to);
  if (weld) {
    pen.globalAlpha = 0.6;
    pen.beginPath();
    stars.forEach((p, i) => (i ? pen.lineTo(...p) : pen.moveTo(...p)));
    pen.stroke();
    pen.globalAlpha = 1;
  }
  stars.forEach(([a, b], i) => star(pen, a, b, s * (i % 3 ? 0.055 : 0.085), i % 3 ? 5 : 8, turn));
  pen.restore();
}

// Words set round a circle, each letter upright to its middle; \`a\` where they are centred.
export function around(pen, words, x, y, r, a, font, color, inward = false) {
  pen.save();
  pen.font = font;
  pen.fillStyle = color;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  const widths = [...words].map((ch) => pen.measureText(ch).width * 1.12);
  const long = widths.reduce((p, q) => p + q, 0);
  let at = -long / 2;
  [...words].forEach((ch, i) => {
    const b = a + ((inward ? -1 : 1) * (at + widths[i] / 2)) / r;
    pen.save();
    pen.translate(x + Math.sin(b) * r, y - Math.cos(b) * r);
    pen.rotate(inward ? b + Math.PI : b);
    pen.fillText(ch, 0, 0);
    pen.restore();
    at += widths[i];
  });
  pen.restore();
}

export const SERIF = '"Hoefler Text", "Baskerville", "Palatino", Georgia, serif';
// Two hemispheres side by side, as an old engraver set them: figures, circles, a cartouche.
export function hemispheres(pen, w, h) {
  pen.fillStyle = '#E2CD9E';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 80; k += 1) { const x = hash(k * 3) * w, y = hash(k * 5) * h, r = 12 + hash(k * 7) * 60; const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(130,84,30,0.15)'); g.addColorStop(1, 'rgba(130,84,30,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
  const ink = '#33200E';
  pen.strokeStyle = ink;
  pen.lineWidth = 2.5; pen.strokeRect(9, 9, w - 18, h - 18);
  pen.lineWidth = 0.8; pen.strokeRect(15, 15, w - 30, h - 30);
  [[w * 0.27, 0], [w * 0.73, 1]].forEach(([x, k]) => {
    const y = h * 0.54, r = w * 0.215;
    const deep = pen.createRadialGradient(x, y, 0, x, y, r);
    deep.addColorStop(0, k ? '#2C5A74' : '#34508A'); deep.addColorStop(1, k ? '#143448' : '#182A58');
    pen.fillStyle = deep;
    pen.beginPath(); pen.arc(x, y, r, 0, TAU); pen.fill();
    pen.fillStyle = 'rgba(214,160,72,0.5)';
    pen.beginPath(); pen.arc(x, y, r * 1.09, 0, TAU); pen.arc(x, y, r, 0, TAU, true); pen.fill();
    pen.strokeStyle = ink;
    for (const [q, wide] of [[1.09, 1.6], [1.03, 0.7], [1, 1.8], [0.72, 0.7], [0.4, 0.6]]) { pen.lineWidth = wide; pen.beginPath(); pen.arc(x, y, r * q, 0, TAU); pen.stroke(); }
    pen.strokeStyle = '#E8C47C'; for (const q of [0.72, 0.4]) { pen.lineWidth = 0.9; pen.beginPath(); pen.arc(x, y, r * q, 0, TAU); pen.stroke(); }
    pen.globalAlpha = 0.6; pen.lineWidth = 0.7;
    for (let j = 0; j < 12; j += 1) { const a = (j / 12) * TAU; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r); pen.stroke(); }
    pen.globalAlpha = 1; pen.strokeStyle = ink;
    for (let j = 0; j < 180; j += 1) { const a = (j / 180) * TAU, q = j % 5 ? 1.05 : 1.0; pen.beginPath(); pen.moveTo(x + Math.sin(a) * r * q, y - Math.cos(a) * r * q); pen.lineTo(x + Math.sin(a) * r * 1.09, y - Math.cos(a) * r * 1.09); pen.stroke(); }
    const own = k ? ['ship', 'whale', 'scorpion', 'eagle', 'goblet', 'crab'] : ['bear', 'lion', 'swan', 'bull', 'lyre', 'serpent'];
    own.forEach((name, j) => { const a = (j / 5) * TAU; const q = j === 5 ? 0 : 0.62; engrave(pen, name, x + Math.sin(a) * r * q, y - Math.cos(a) * r * q, r * 0.27, { ink, gold: '#7A1E10', wash: ['#E8C08A', '#DCD6B8', '#D8A878'][j % 3], turn: j === 5 ? 0 : a * 0.25, hatch: 0.45, fine: 0.9 }); });
    for (let j = 0; j < 60; j += 1) { const a = hash(j + k * 50) * TAU, q = Math.sqrt(hash(j * 3 + k)) * r * 0.96; pen.fillStyle = '#FFE6A8'; star(pen, x + Math.sin(a) * q, y - Math.cos(a) * q, 1.4 + 2 * hash(j * 9), 5); }
    around(pen, k ? 'HEMISPHÆRIVM AVSTRALE' : 'HEMISPHÆRIVM BOREALE', x, y, r * 1.17, 0, '600 13px ' + SERIF, ink);
  });
  pen.fillStyle = ink;
  pen.textAlign = 'center';
  pen.font = '700 25px ' + SERIF;
  pen.fillText('PLANISPHÆRIVM CÆLESTE', w / 2, 46);
  pen.font = 'italic 13px ' + SERIF;
  pen.fillText('per omnia tempora atque spatia', w / 2, h - 28);
}

///////////////
// The sky
///////////////

// Four clouds of soft noise, tiled, for the sky to fold into its nebula and its planet's bands.
let clouds = null;
function cloudy() {
  if (clouds) return clouds;
  const N = 256;
  const out = new Uint8Array(N * N * 4);
  const total = new Float32Array(N * N * 4);
  for (let oct = 0; oct < 6; oct += 1) {
    const M = 4 << oct, share = 0.5 ** oct * 0.5, step = N / M;
    const grid = new Float32Array(M * M * 4);
    let seed = 7919 * (oct + 1);
    for (let i = 0; i < grid.length; i += 1) { seed = (seed * 16807) % 2147483647; grid[i] = seed / 2147483647; }
    for (let y = 0; y < N; y += 1) {
      const gy = Math.floor(y / step), fy = y / step - gy, sy = fy * fy * (3 - 2 * fy), r0 = gy * M, r1 = ((gy + 1) % M) * M;
      for (let x = 0; x < N; x += 1) {
        const gx = Math.floor(x / step), fx = x / step - gx, sx = fx * fx * (3 - 2 * fx), gx1 = (gx + 1) % M;
        const a = (r0 + gx) * 4, b = (r0 + gx1) * 4, c = (r1 + gx) * 4, d = (r1 + gx1) * 4, at = (y * N + x) * 4;
        for (let k = 0; k < 4; k += 1) {
          const top = grid[a + k] + (grid[b + k] - grid[a + k]) * sx, low = grid[c + k] + (grid[d + k] - grid[c + k]) * sx;
          total[at + k] += (top + (low - top) * sy) * share;
        }
      }
    }
  }
  for (let i = 0; i < out.length; i += 1) out[i] = Math.max(0, Math.min(255, ((total[i] - 0.5) * 1.9 + 0.5) * 255));
  clouds = new THREE.DataTexture(out, N, N, THREE.RGBAFormat);
  clouds.wrapS = clouds.wrapT = THREE.RepeatWrapping;
  clouds.magFilter = THREE.LinearFilter;
  clouds.minFilter = THREE.LinearMipmapLinearFilter;
  clouds.generateMipmaps = true;
  clouds.needsUpdate = true;
  return clouds;
}

const gl = (v) => (Array.isArray(v) ? 'vec3(' + v.map((x) => x.toFixed(4)).join(', ') + ')' : v.toFixed(4));

// heaven(from, way, now, fine): the colour of the sky seen from a point of the room along a way, both
// in the room's coordinates, at `now` of the clock (orbits.js). The nebula and the stars are at no
// distance and turn slowly past; two worlds go round each other a little way off, one ringed and one
// blue with a moon, so they slide against the stars as one walks. fine 0 leaves the stars out.
export const HEAVEN = `
uniform sampler2D swirl;
const vec3 POLE = ${gl(PAIR.pole)};
vec3 wheel(vec3 v, float a) { float c = cos(a), s = sin(a); return v * c + cross(POLE, v) * s + POLE * dot(POLE, v) * (1.0 - c); }
float gone(float now, float period) { return 6.2831853 * fract(now / period); }
vec3 about(float a, float turn) { return wheel(vec3(cos(a), 0.0, 0.0) + cross(${gl(PAIR.square)}, vec3(1.0, 0.0, 0.0)) * sin(a), turn); }
// What a ball r about c leaves of the sun at p.
float leaves(vec3 p, vec3 c, float r, vec3 sun) { vec3 m = c - p; float a = dot(m, sun); return a > 0.0 ? smoothstep(r * 0.86, r * 1.08, length(m - a * sun)) : 1.0; }
// How much of a ball r about c lies along a way, and its face there.
float ballAt(vec3 from, vec3 way, vec3 c, float r, float px, out vec3 n) {
  vec3 to = c - from;
  float b = dot(to, way), q = sqrt(max(dot(to, to) - b * b, 0.0)), soft = max(px * 80.0, 0.02);
  n = (way * (b - sqrt(max(r * r - q * q, 0.0))) - to) / r;
  return (1.0 - smoothstep(r - soft, r + soft * 0.4, q)) * step(0.0, b);
}
float sprout(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 sown(vec2 p, float many, float px, float now, float thick, float bright) {
  // Each layer turned its own way, so no two layers' rows can show.
  float tilt = many * 1.7;
  mat2 lean = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt));
  vec2 g = lean * p * many;
  vec2 c = floor(g);
  float h = sprout(c);
  if (h > thick) return vec3(0.0);
  float loose = many > 10.0 ? 0.16 : 0.32;
  vec2 spot = c + loose + (1.0 - 2.0 * loose) * vec2(sprout(c + 17.3), sprout(c + 41.9));
  float size = pow(sprout(c + 5.1), 7.0);
  float r = length(g - spot) / many / px;
  float twinkle = 1.0 + 0.4 * sin(now * (1.2 + 4.0 * sprout(c + 3.3)) + h * 400.0) * (0.35 + 0.65 * sprout(c + 9.7));
  float heat = sprout(c + 23.7);
  vec3 tint = heat < 0.24 ? vec3(1.0, 0.62, 0.36) : heat < 0.45 ? vec3(1.0, 0.86, 0.62) : heat < 0.75 ? vec3(0.95, 0.96, 1.0) : vec3(0.58, 0.74, 1.0);
  float width = 0.75 + 1.5 * size;
  float core = exp(-r * r / (width * width)) * (0.22 + 1.5 * size + 0.35 * sprout(c + 2.2));
  float halo = size * 0.5 * exp(-r / (2.5 + 9.0 * size));
  vec2 q = abs(transpose(lean) * (g - spot)) / many / px;
  float ray = size * size * 0.9 * (exp(-q.x * 0.9) * exp(-q.y * 0.09) + exp(-q.y * 0.9) * exp(-q.x * 0.09));
  float whole = 1.0 - smoothstep(loose * 0.4, loose * 0.97, length(g - spot));
  return tint * (core + halo + ray) * twinkle * bright * whole;
}
float ringed(float rr) {
  float grain = texture2D(swirl, vec2(rr * 1.7, 0.37)).r * 0.6 + texture2D(swirl, vec2(rr * 6.1, 0.71)).g * 0.5;
  float on = smoothstep(1.28, 1.34, rr) * (1.0 - smoothstep(2.3, 2.36, rr));
  on *= 1.0 - 0.94 * smoothstep(1.93, 1.945, rr) * (1.0 - smoothstep(2.0, 2.015, rr));
  on *= mix(0.32, 1.0, smoothstep(1.5, 1.62, rr));
  return on * clamp(0.28 + 1.05 * grain, 0.0, 1.0);
}
// The blue world: seas and brown land under drawn-out cloud, thin bright air at its edge.
vec3 living(vec3 sky, vec3 from, vec3 way, vec3 c, vec3 moon, vec3 other, vec3 sun, float px, float now) {
  const float r = ${gl(PAIR.blue)};
  vec3 to = c - from, n;
  float b = dot(to, way), q = sqrt(max(dot(to, to) - b * b, 0.0));
  float on = ballAt(from, way, c, r, px, n);
  float rim = exp(-max(q - r, 0.0) / (r * 0.05)) * step(0.0, b) * (1.0 - on);
  sky += vec3(0.25, 0.55, 1.0) * rim * 0.55 * smoothstep(-0.3, 0.8, dot(normalize(from + way * b - c), sun));
  if (on <= 0.0) return sky;
  vec2 g = vec2(atan(n.x, n.z) / 6.2831853 + gone(now, 240.0) / 6.2831853, n.y * 0.5);
  vec2 w = vec2(g.x + gone(now, 960.0) / 6.2831853, g.y);
  float land = texture2D(swirl, g * vec2(2.0, 1.4) + 0.13).r * 0.6 + texture2D(swirl, g * vec2(5.0, 4.0)).g * 0.4;
  float fold = texture2D(swirl, w * vec2(2.0, 2.4) + 0.4).g - 0.5;
  float cloud = smoothstep(0.46, 0.72, texture2D(swirl, w * vec2(3.0, 6.0) + fold * 0.22).b * 0.65 + texture2D(swirl, w * vec2(9.0, 15.0) + fold * 0.4).a * 0.35);
  float shore = smoothstep(0.50, 0.545, land);
  vec3 skin = mix(vec3(0.012, 0.085, 0.24), mix(vec3(0.16, 0.22, 0.09), vec3(0.42, 0.29, 0.15), smoothstep(0.54, 0.7, land)), shore);
  skin = mix(skin, vec3(0.86, 0.92, 0.98), max(cloud * 0.92, smoothstep(0.80, 0.9, abs(n.y) + 0.12 * (land - 0.5))));
  float day = dot(n, sun), light = smoothstep(-0.08, 0.9, day) * leaves(c + n * r, moon, ${gl(PAIR.moon.r)}, sun) * leaves(c + n * r, other, ${gl(PAIR.ringed)}, sun);
  float gleam = pow(max(dot(n, normalize(sun - way)), 0.0), 70.0) * (1.0 - shore) * (1.0 - cloud) * light;
  float edge = pow(1.0 - max(dot(n, -way), 0.0), 3.0);
  vec3 orb = skin * (mix(vec3(1.0, 0.5, 0.3), vec3(1.0, 0.96, 0.9), smoothstep(-0.05, 0.35, day)) * light * 1.05 + vec3(0.008, 0.012, 0.03)) + vec3(1.0, 0.9, 0.7) * gleam * 0.7 + vec3(0.2, 0.48, 1.0) * edge * light * 0.7;
  return mix(sky, orb, on);
}
// Its moon, grey and bare, one face always to it, dark in its shadow.
vec3 bare(vec3 sky, vec3 from, vec3 way, vec3 c, vec3 home, vec3 sun, float px) {
  const float r = ${gl(PAIR.moon.r)};
  vec3 n;
  float on = ballAt(from, way, c, r, px, n);
  if (on <= 0.0) return sky;
  vec3 face = normalize(home - c), side = normalize(cross(POLE, face));
  vec2 g = vec2(dot(n, side), dot(n, cross(face, side)));
  float dust = texture2D(swirl, g * 0.4 + 0.3 + 0.21 * step(0.0, dot(n, face))).r + 0.6 * texture2D(swirl, g * 1.3).b;
  return mix(sky, vec3(0.62, 0.68, 0.78) * (0.35 + 0.8 * dust) * smoothstep(-0.05, 0.8, dot(n, sun)) * leaves(c + n * r, home, ${gl(PAIR.blue)}, sun) + vec3(0.004, 0.006, 0.014), on);
}
vec3 heaven(vec3 from, vec3 way, float now, float fine) {
  float turn = gone(now, ${gl(PAIR.stars)});
  vec3 still = wheel(way, -turn);
  vec2 p = still.xy / max(1.0 - still.z, 0.12);
  float px = max(length(fwidth(p)) * 0.7, 1e-5);
  // The nebula: a slanting river of lit gas, folded through itself, with dark lanes down its middle.
  vec2 w = vec2(texture2D(swirl, p * 0.42 + vec2(0.1, 0.33)).r, texture2D(swirl, p * 0.42 + vec2(0.61, 0.12)).g) - 0.5;
  float broad = texture2D(swirl, p * 0.55 + w * 0.42).r;
  float mid = texture2D(swirl, p * 1.25 - w * 0.75 + 0.2).g;
  float thin = texture2D(swirl, p * 2.9 + w * 1.5 + mid * 0.18).b;
  float wisp = texture2D(swirl, p * 6.3 - w * 2.0 + thin * 0.12).a;
  float s = dot(p - vec2(0.03, 0.12), vec2(0.93, -0.37)) + w.x * 0.3;
  float along = dot(p, vec2(0.37, 0.93));
  float river = exp(-s * s * 15.0);
  float gas = smoothstep(0.34, 0.86, broad * 0.45 + mid * 0.4 + thin * 0.2) * (river * 1.25 + 0.05);
  float edge = smoothstep(0.42, 0.75, thin * 0.6 + wisp * 0.45);
  float lane = smoothstep(0.48, 0.7, mid * 0.6 + wisp * 0.25 + 0.22 * exp(-s * s * 160.0)) * river;
  vec3 hue = mix(vec3(0.05, 0.3, 0.55), vec3(0.42, 0.1, 0.62), smoothstep(-0.16, 0.2, s + w.y * 0.5));
  hue = mix(hue, vec3(0.98, 0.15, 0.5), smoothstep(0.5, 0.8, mid) * river * 0.8);
  hue = mix(hue, vec3(1.0, 0.52, 0.5), smoothstep(0.75, 1.1, gas) * 0.6);
  vec3 sky = vec3(0.0035, 0.006, 0.02) + vec3(0.012, 0.018, 0.055) * broad;
  sky += hue * gas * (0.32 + 0.9 * edge);
  sky += vec3(0.1, 0.55, 0.6) * pow(thin, 3.0) * exp(-pow(s + 0.24, 2.0) * 40.0) * 0.55;
  sky *= 1.0 - 0.93 * lane;
  sky = pow(sky, vec3(1.28)) * 1.35;
  if (fine > 0.0) {
    float crowd = 0.35 + 0.65 * river;
    sky += sown(p + 3.7, 4.6, px, now, 0.75, 1.4);
    sky += sown(p + 1.1, 19.0, px, now, 0.55, 0.85) * (1.0 - 0.5 * lane);
    sky += sown(p + 7.9, 58.0, px, now, crowd * 0.8, 0.5) * (1.0 - 0.85 * lane);
    if (fine > 1.0) sky += sown(p + 13.3, 130.0, px, now, crowd, 0.3) * (1.0 - 0.9 * lane);
  }
  // The two worlds and the moon, where the clock has them.
  vec3 sun = wheel(${gl(PAIR.sun)}, turn);
  vec3 across = about(gone(now, ${gl(PAIR.period)}), turn) * ${gl(PAIR.apart / 2)};
  vec3 mid0 = ${gl(PAIR.middle)} + across, blue = ${gl(PAIR.middle)} - across;
  vec3 mo = blue + about(gone(now, ${gl(PAIR.moon.period)}), turn) * ${gl(PAIR.moon.far)};
  float R = ${gl(PAIR.ringed)};
  bool nearer = dot(blue - mid0, way) < 0.0, before = dot(mo - blue, way) < 0.0;
  if (!nearer) { if (!before) sky = bare(sky, from, way, mo, blue, sun, px); sky = living(sky, from, way, blue, mo, mid0, sun, px, now); if (before) sky = bare(sky, from, way, mo, blue, sun, px); }
  // The ringed one, its rings and the shade each throws on the other.
  vec3 axis = wheel(${gl(PAIR.axis)}, turn);
  vec3 ax = normalize(cross(axis, vec3(0.0, 0.0, 1.0)));
  vec3 az = cross(ax, axis);
  vec3 to = mid0 - from;
  float b = dot(to, way);
  float q = sqrt(max(dot(to, to) - b * b, 0.0));
  float soft = max(px * 80.0, 0.02);
  float ball = (1.0 - smoothstep(R - soft, R + soft * 0.4, q)) * step(0.0, b);
  float tb = b - sqrt(max(R * R - q * q, 0.0));
  float tr = dot(to, axis) / dot(way, axis);
  vec3 hr = from + way * tr - mid0;
  float rr = length(hr) / R;
  float ring = tr > 0.0 ? ringed(rr) : 0.0;
  float along2 = dot(hr, sun);
  float off = length(hr - sun * along2);
  float dim = along2 < 0.0 ? smoothstep(R * 0.93, R * 1.05, off) : 1.0;
  vec3 ringTone = mix(vec3(0.5, 0.27, 0.16), vec3(1.0, 0.8, 0.54), smoothstep(0.3, 0.7, texture2D(swirl, vec2(rr * 2.3, 0.15)).r)) * (0.06 + 0.94 * dim) * 0.82;
  float air = exp(-max(q - R, 0.0) / (R * 0.05)) * step(0.0, b) * (1.0 - ball);
  vec3 n = (from + way * tb - mid0) / R;
  float day = dot(n, sun);
  sky += vec3(0.95, 0.62, 0.4) * air * 0.4 * smoothstep(-0.3, 0.8, dot(normalize(from + way * b - mid0), sun));
  if (ring > 0.0 && !(ball > 0.5 && tr > tb)) sky = mix(sky, ringTone, ring * 0.9 * (1.0 - ball));
  if (ball > 0.0) {
    float lat = dot(n, axis);
    vec2 g = vec2(atan(dot(n, ax), dot(n, az)) / 6.2832 + now * 0.0016, lat * 0.5);
    float fold = texture2D(swirl, g * vec2(1.0, 0.9)).r - 0.5;
    float curl = texture2D(swirl, g * vec2(3.0, 4.0) + fold * 0.25).g - 0.5;
    float fleck = texture2D(swirl, g * vec2(6.0, 13.0) + curl * 0.35).b - 0.5;
    float y = lat + fold * 0.07 + curl * 0.035;
    float band = 0.5 + 0.5 * sin(y * 19.0 + sin(y * 7.0) * 2.0);
    float belt = 0.5 + 0.5 * sin(y * 43.0 + 1.3);
    vec3 skin = mix(vec3(0.74, 0.42, 0.18), vec3(0.96, 0.74, 0.44), band);
    skin = mix(skin, vec3(0.62, 0.24, 0.14), smoothstep(0.55, 0.95, belt) * 0.55);
    skin = mix(skin, vec3(0.5, 0.42, 0.5), smoothstep(0.62, 0.98, abs(lat)) * 0.8);
    skin *= 1.0 + fleck * 0.55;
    vec2 spot = (vec2(fract(g.x + 0.18) - 0.5, lat + 0.34)) * vec2(6.0, 9.0);
    skin = mix(skin, vec3(0.85, 0.3, 0.16), 0.75 * smoothstep(1.0, 0.55, length(spot)));
    float light = smoothstep(-0.12, 1.0, day);
    vec3 lit = mix(vec3(1.0, 0.45, 0.25), vec3(1.0, 0.92, 0.8), smoothstep(-0.05, 0.4, day)) * light * 0.98;
    float ts = -dot(n, axis) / dot(sun, axis);
    if (ts > 0.0) lit *= 1.0 - 0.72 * ringed(length(n + sun * ts));
    lit *= leaves(mid0 + n * R, blue, ${gl(PAIR.blue)}, sun);
    float rim = pow(1.0 - max(dot(n, -way), 0.0), 3.0);
    vec3 orb = skin * (lit + vec3(0.012, 0.014, 0.035)) + vec3(1.0, 0.6, 0.38) * rim * light * 0.5;
    sky = mix(sky, orb, ball);
    if (ring > 0.0 && tr < tb) sky = mix(sky, ringTone, ring * 0.9);
  }
  if (nearer) { if (!before) sky = bare(sky, from, way, mo, blue, sun, px); sky = living(sky, from, way, blue, mo, mid0, sun, px, now); if (before) sky = bare(sky, from, way, mo, blue, sun, px); }
  return sky;
}
`;

// The sky's own finish, for whatever closes an opening: \`now\` is its clock, shared with whoever
// mirrors it.
export function heavenly(ctx, now, fine = 2) {
  return new THREE.ShaderMaterial({
    uniforms: { toRoom: { value: ctx.toRoom }, now, swirl: { value: cloudy() } },
    vertexShader: 'uniform mat4 toRoom; varying vec3 vInRoom; void main() { vInRoom = (toRoom * modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform mat4 toRoom; uniform float now; varying vec3 vInRoom;\n' + HEAVEN + '\nvoid main() {\n  vec3 eye = (toRoom * vec4(cameraPosition, 1.0)).xyz;\n  vec3 c = heaven(eye, normalize(vInRoom - eye), now, ' + fine.toFixed(1) + ');\n  gl_FragColor = vec4(c / (1.0 + max(c - 0.8, 0.0) * 0.6), 1.0);\n  #include <colorspace_fragment>\n}',
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}
// A floor that mirrors the sky through a round window, r about (x, y) on the plane z = \`at\`, blurring
// with its own roughness. Laid on before light().
export function mirrored(material, now, { x, y, r, z }, strong = 1) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.now = now;
    shader.uniforms.swirl = { value: cloudy() };
    shader.fragmentShader = 'uniform float now;\n' + HEAVEN + shader.fragmentShader.replace('#include <opaque_fragment>', '{\n'
      + '  vec3 me = (toRoom * vec4(cameraPosition, 1.0)).xyz;\n'
      + '  vec3 ml = normalize(vInRoom - me);\n'
      + '  vec3 mn = normalize(mat3(toRoom) * inverseTransformDirection(normal, viewMatrix));\n'
      + '  vec3 mr = reflect(ml, normalize(mix(vec3(0.0, 1.0, 0.0), mn, 0.35)));\n'
      + '  float mt = (' + z.toFixed(3) + ' - vInRoom.z) / min(mr.z, -1e-3);\n'
      + '  vec3 mh = vInRoom + mr * mt;\n'
      + '  float blur = 0.03 + 0.09 * mt;\n'
      + '  float pane = 1.0 - smoothstep(' + r.toFixed(3) + ' - blur, ' + r.toFixed(3) + ' + blur, length(mh.xy - vec2(' + x.toFixed(3) + ', ' + y.toFixed(3) + ')));\n'
      + '  float graze = 0.1 + 0.9 * pow(1.0 - max(-ml.y, 0.0), 3.0);\n'
      + '  vec3 seen = heaven(vInRoom, mr, now, 0.0);\n'
      + '  outgoingLight += seen * pane * graze * (1.0 - roughnessFactor) * ' + strong.toFixed(2) + ' * mix(vec3(1.0), diffuseColor.rgb * 2.0, metalnessFactor);\n'
      + '}\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => 'starry-mirror ' + [x, y, r, z, strong].join(' ');
  return material;
}
