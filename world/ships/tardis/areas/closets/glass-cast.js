// The shapes the glass way (glass.js) and its fountain (glass-fountain.js) are cast, drawn and cut in.
import { THREE } from './kit.js';

export const TAU = Math.PI * 2;
const { cos, sin } = Math;
export const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
export const both = (half) => [...half, ...half.slice().reverse().map(([a, b]) => [a, -b])];

// A section run along a line of stations. The section is [[out, across], ...], in order across, its
// outside on the side away from the wall; a station is { at, out, side }, where it stands and which
// way those two go there. Corners sharper than 40 degrees stay sharp. Each corner's uv.x says how
// deep in a hollow it lies, or below nothing how proud an edge, for the grime and the wear.
export function cast(section, stations, { closed = false, ends = 0.5 } = {}) {
  const parts = [];
  for (let j = 0; j + 1 < section.length; j += 1) {
    const [da, db] = [section[j + 1][0] - section[j][0], section[j + 1][1] - section[j][1]];
    const l = Math.hypot(da, db) || 1e-6;
    parts.push([db / l, -da / l]);
  }
  const corner = section.map((_, j) => {
    const [p, q] = [parts[j - 1], parts[j]];
    if (!p || !q) return { p: p ?? q, q: q ?? p, deep: ends };
    const turn = Math.atan2(p[0] * q[1] - p[1] * q[0], p[0] * q[0] + p[1] * q[1]);
    const deep = Math.max(-1, Math.min(1, -turn / 1.1));
    if (Math.abs(turn) > 0.7) return { p, q, deep };
    const l = Math.hypot(p[0] + q[0], p[1] + q[1]);
    const m = [(p[0] + q[0]) / l, (p[1] + q[1]) / l];
    return { p: m, q: m, deep };
  });
  const count = closed ? stations.length : stations.length - 1;
  const size = count * parts.length * 6;
  const [position, normal, uv] = [new Float32Array(size * 3), new Float32Array(size * 3), new Float32Array(size * 2)];
  let n = 0;
  const spot = (s, j, m) => {
    const [a, b] = section[j];
    for (let k = 0; k < 3; k += 1) {
      position[n * 3 + k] = s.at[k] + s.out[k] * a + s.side[k] * b;
      normal[n * 3 + k] = s.out[k] * m[0] + s.side[k] * m[1];
    }
    uv[n * 2] = corner[j].deep;
    n += 1;
  };
  for (let i = 0; i < count; i += 1) {
    const [s, t] = [stations[i], stations[(i + 1) % stations.length]];
    for (let j = 0; j < parts.length; j += 1) {
      const [m0, m1] = [corner[j].q, corner[j + 1].p];
      const from = n;
      spot(s, j, m0); spot(s, j + 1, m1); spot(t, j + 1, m1);
      spot(s, j, m0); spot(t, j + 1, m1); spot(t, j, m0);
      // Each pair of faces wound to look the way its corners do.
      let look = 0;
      for (let f = from * 3; f < (from + 6) * 3; f += 9) {
        const [ux, uy, uz] = [position[f + 3] - position[f], position[f + 4] - position[f + 1], position[f + 5] - position[f + 2]];
        const [vx, vy, vz] = [position[f + 6] - position[f], position[f + 7] - position[f + 1], position[f + 8] - position[f + 2]];
        look += (uy * vz - uz * vy) * normal[from * 3] + (uz * vx - ux * vz) * normal[from * 3 + 1] + (ux * vy - uy * vx) * normal[from * 3 + 2];
      }
      if (look < 0) for (const [a, b] of [[1, 2], [4, 5]]) {
        for (const [list, w] of [[position, 3], [normal, 3], [uv, 2]]) for (let k = 0; k < w; k += 1) {
          const [x, y] = [(from + a) * w + k, (from + b) * w + k];
          [list[x], list[y]] = [list[y], list[x]];
        }
      }
    }
  }
  return made(position, normal, uv);
}
export function made(position, normal, uv) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}
// Turned on a lathe about the upright: [[radius, height], ...] from the foot up, all round or a part.
export const turned = (section, sides = 24, from = 0, sweep = TAU) => cast(section, Array.from({ length: sweep >= TAU ? sides : sides + 1 }, (_, i) => {
  const a = from + (i / sides) * sweep;
  return { at: [0, 0, 0], out: [sin(a), 0, cos(a)], side: [0, 1, 0] };
}), { closed: sweep >= TAU });
// A round bar of radius r along points, and a ring of one.
export function tube(points, r, segs = 12, sides = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const g = new THREE.TubeGeometry(curve, segs, r, sides, closed);
  return bare(g);
}
export const hoop = (r, thick, round = 24, sides = 5) => bare(new THREE.TorusGeometry(r, thick, sides, round));
export const ball = (r, w = 8, h = 6) => bare(new THREE.SphereGeometry(r, w, h));
// A shape of three's own, neither hollow nor worn.
export function bare(geometry) {
  const uv = geometry.attributes.uv;
  if (uv) uv.array.fill(0);
  return geometry;
}
// The four sides of a box w by d about the upright, their corners eased by e, for a section to run round.
export function boxed(w, d, e = 0.01) {
  const [x, z] = [w / 2, d / 2];
  const sides = [[[x, z - e], [x, -z + e], [1, 0]], [[x - e, -z], [-x + e, -z], [0, -1]], [[-x, -z + e], [-x, z - e], [-1, 0]], [[-x + e, z], [x - e, z], [0, 1]]];
  return sides.flatMap(([a, b, out]) => [a, b].map((p) => ({ at: [p[0], 0, p[1]], out: [out[0], 0, out[1]], side: [0, 1, 0] })));
}
export const block = (w, h, d, e = 0.01) => cast([[0, 0], [0, h - e], [-e, h], [-Math.min(w, d) / 2, h]], boxed(w, d, e), { closed: true, ends: 0 });

// A flat sheet through pairs of points { at, to }, each with the way it faces, its uv in metres (or as given).
export function sheet(rows) {
  const [position, normal, uv] = [[], [], []];
  let run = 0;
  const us = rows.map((p, i) => { if (i) run += Math.hypot(...p.at.map((v, k) => v - rows[i - 1].at[k])); return p.u ?? run; });
  for (let i = 0; i + 1 < rows.length; i += 1) {
    const [p, q] = [rows[i], rows[i + 1]];
    const [lp, lq] = [p, q].map((r) => Math.hypot(...r.to.map((v, k) => v - r.at[k])));
    const v = (r, l, end) => (end ? r.v1 ?? l : r.v0 ?? 0);
    const a = [[p.at, p.out, [us[i], v(p, lp, 0)]], [q.at, q.out, [us[i + 1], v(q, lq, 0)]], [q.to, q.out, [us[i + 1], v(q, lq, 1)]], [p.to, p.out, [us[i], v(p, lp, 1)]]];
    const e = [0, 1, 2].map((k) => a[1][0][k] - a[0][0][k]);
    const f = [0, 1, 2].map((k) => a[3][0][k] - a[0][0][k]);
    const look = (e[1] * f[2] - e[2] * f[1]) * p.out[0] + (e[2] * f[0] - e[0] * f[2]) * p.out[1] + (e[0] * f[1] - e[1] * f[0]) * p.out[2];
    for (const k of look >= 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { position.push(...a[k][0]); normal.push(...a[k][1]); uv.push(...a[k][2]); }
  }
  return made(new Float32Array(position), new Float32Array(normal), new Float32Array(uv));
}

// A stem along points, each with its own thickness: [x, y, z, r].
export function vine(points, segs, sides = 8) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const g = new THREE.TubeGeometry(curve, segs, 1, sides, false);
  const { position, normal } = g.attributes;
  const at = new THREE.Vector3();
  for (let i = 0; i <= segs; i += 1) {
    const k = (i / segs) * (points.length - 1);
    const j = Math.min(points.length - 2, Math.floor(k));
    const f = k - j;
    const r = points[j][3] + (points[j + 1][3] - points[j][3]) * f * f * (3 - 2 * f);
    curve.getPoint(i / segs, at);
    curve.getPointAt(i / segs, at);
    for (let q = 0; q <= sides; q += 1) {
      const n = i * (sides + 1) + q;
      position.setXYZ(n, at.x + normal.getX(n) * r, at.y + normal.getY(n) * r, at.z + normal.getZ(n) * r);
    }
  }
  return bare(g);
}
// The solid that a list of planes { n: [x, y, z], w } shuts in (n . p <= w), each face flat.
export function cut(planes) {
  const [position, normal, uv] = [[], [], []];
  planes.forEach(({ n, w }, i) => {
    const a = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, n[2], -n[1]];
    const l = Math.hypot(...a);
    const u = a.map((v) => v / l);
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]];
    let face = [[-9, -9], [9, -9], [9, 9], [-9, 9]].map(([p, q]) => [0, 1, 2].map((k) => n[k] * w + u[k] * p + v[k] * q));
    planes.forEach((other, j) => {
      if (j === i) return;
      const off = (p) => p[0] * other.n[0] + p[1] * other.n[1] + p[2] * other.n[2] - other.w;
      const next = [];
      face.forEach((p, k) => {
        const q = face[(k + 1) % face.length];
        const [dp, dq] = [off(p), off(q)];
        if (dp <= 1e-9) next.push(p);
        if ((dp <= 1e-9) !== (dq <= 1e-9)) { const s = dp / (dp - dq); next.push(p.map((x, m) => x + (q[m] - x) * s)); }
      });
      face = next;
    });
    for (let k = 1; k + 1 < face.length; k += 1) for (const p of [face[0], face[k], face[k + 1]]) { position.push(...p); normal.push(...n); uv.push(0, 0); }
  });
  return made(new Float32Array(position), new Float32Array(normal), new Float32Array(uv));
}
export { cos, sin };
