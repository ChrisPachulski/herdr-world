// Makes fit-eleventh.glb, the eleventh Doctor's outfit, in code from two of the models beside it. Its jacket is
// the long coat of fit-pinstripe.glb cut off at the hip, its fronts drawn apart; its trousers and boots are
// fit-leather.glb's below the jacket, cut above the ankle. The shirt, its collar and cuffs, the bow tie, the braces,
// the trousers' waistband and turn-ups, the boots' legs, the buttons and every edge's lining are shaped here.
// All of it is laid out again on one set of maps, which are worked out here: Donegal tweed with its flecks and
// elbow patches, striped shirting, burgundy silk, the two models' own folds carried over, and the shade of each
// part on the next from 220 directions. Nothing is read but the two files, and nothing is asked of any service.
//
// It is a steps module of the photo rig, run in a page of this checkout, and writes OUT (or the file beside it):
//   BERTH=tardis CLOCK=live node tests/rig/run.mjs "" world/ships/tardis/props/make-eleventh.mjs <out dir>
export const clock = 'live';
export default async ({ page }) => {
  const { writeFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const got = await page.evaluate(async () => (await import('/world/ships/tardis/props/make-eleventh.mjs')).made().catch((error) => { throw new Error(error.stack); }));
  const to = process.env.OUT || fileURLToPath(new URL('./fit-eleventh.glb', import.meta.url));
  await writeFile(to, Buffer.from(got.glb, 'base64'));
  console.log('MADE', to, JSON.stringify(got.said));
};

const V = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  unit: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t),
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
// What each triangle is of; the painting (PAINT) asks this number.
const OF = { jacket: 0, shirt: 1, collar: 2, bow: 3, brace: 4, brass: 5, legs: 6, band: 7, turnup: 8, boot: 9, shaft: 10, button: 11, lining: 12, cuff: 13, dark: 14, lace: 15, tab: 16 };
// How finely each is drawn on the maps, beside the jacket's 1.
const FINE = { 1: 1.15, 2: 1.15, 3: 1.7, 4: 1.35, 5: 1.4, 6: 0.72, 7: 0.9, 8: 0.9, 9: 0.85, 10: 0.85, 11: 1.5, 12: 0.3, 13: 0.7, 14: 0.2, 15: 0.8, 16: 1.2 };

///////////////
// Shapes
///////////////

// A sheet: at(u, v) for u, v from 0 to 1 in nu by nv squares, seen from the side its u cross v points to.
function sheet(out, part, nu, nv, at, back = false) {
  const p = [];
  for (let i = 0; i <= nu; i += 1) for (let j = 0; j <= nv; j += 1) p.push({ p: at(i / nu, j / nv), l: [i / nu, j / nv] });
  const id = (i, j) => p[i * (nv + 1) + j];
  for (let i = 0; i < nu; i += 1) for (let j = 0; j < nv; j += 1) {
    const q = [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j + 1)];
    for (const t of [[0, 1, 2], [0, 2, 3]]) out.push({ part, own: true, v: (back ? [...t].reverse() : t).map((k) => ({ p: [...q[k].p], l: q[k].l })) });
  }
}
// Rings one over the other, each a list of points, closed round.
function loft(out, part, rings, back = false) {
  const n = rings[0].length;
  for (let r = 0; r < rings.length - 1; r += 1) for (let k = 0; k < n; k += 1) {
    const m = (k + 1) % n;
    const q = [[rings[r][k], k, r], [rings[r][m], k + 1, r], [rings[r + 1][m], k + 1, r + 1], [rings[r + 1][k], k, r + 1]].map(([p, a, b]) => ({ p: [...p], l: [a / n, b / (rings.length - 1)] }));
    for (const t of [[0, 1, 2], [0, 2, 3]]) out.push({ part, own: true, v: (back ? [...t].reverse() : t).map((i) => ({ p: [...q[i].p], l: q[i].l })) });
  }
}
function lid(out, part, ring, y, down = false) {
  const c = ring.reduce((s, p) => V.add(s, p, 1 / ring.length), [0, 0, 0]);
  c[1] += y;
  ring.forEach((p, k) => { const q = ring[(k + 1) % ring.length]; out.push({ part, own: true, v: (down ? [c, q, p] : [c, p, q]).map((at) => ({ p: [...at], l: [0.5, 0.5] })) }); });
}
// A small turned button facing n.
function button(out, at, n, r, part = OF.button, sides = 10) {
  const up = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const a = V.unit(V.cross(up, n));
  const b = V.cross(n, a);
  const ring = (k, high) => Array.from({ length: sides }, (_, i) => V.add(V.add(V.add(at, a, k * r * Math.cos((i * TAU) / sides)), b, k * r * Math.sin((i * TAU) / sides)), n, high));
  const rings = [ring(1, -0.001), ring(1, 0.0022), ...(sides > 8 ? [ring(0.8, 0.0034), ring(0.62, 0.0024)] : [])];
  loft(out, part, rings);
  lid(out, part, rings.at(-1), 0);
}
function bar(out, part, a, b, wide, thick, n) {
  const along = V.unit(V.sub(b, a));
  const side = V.unit(V.cross(n, along));
  const ring = (p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => V.add(V.add(p, side, (i * wide) / 2), n, (j * thick) / 2));
  loft(out, part, [ring(a), ring(b)]);
}

///////////////
// The two models
///////////////

async function opened(name) {
  const { loadProp } = await import('./props.js');
  const prop = await loadProp(name);
  const g = prop.geometry;
  const [p, n, uv, ix] = [g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array, g.index.array];
  const image = prop.material.map.image;
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const pixels = pen.getImageData(0, 0, canvas.width, canvas.height).data;
  const ink = (u, v) => { const o = (Math.min(canvas.height - 1, Math.max(0, Math.floor(v * canvas.height))) * canvas.width + Math.min(canvas.width - 1, Math.max(0, Math.floor(u * canvas.width)))) * 4; return [pixels[o], pixels[o + 1], pixels[o + 2]]; };
  const tris = [];
  for (let i = 0; i < ix.length; i += 3) {
    const v = [0, 1, 2].map((k) => { const j = ix[i + k]; return { p: [...p.slice(j * 3, j * 3 + 3)], n: [...n.slice(j * 3, j * 3 + 3)], d: [uv[j * 2], uv[j * 2 + 1]] }; });
    const c = [0, 0, 0];
    for (const w of [[1, 1, 1], [3, 1, 1], [1, 3, 1], [1, 1, 3]]) { const s = w[0] + w[1] + w[2]; const at = ink(...[0, 1].map((k) => (v[0].d[k] * w[0] + v[1].d[k] * w[1] + v[2].d[k] * w[2]) / s)); at.forEach((x, k) => { c[k] += x / 4; }); }
    tris.push({ v, ink: c });
  }
  return { tris, maps: { colour: prop.material.map, normal: prop.material.normalMap, rough: prop.material.roughnessMap } };
}
const key = (p) => p.map((x) => Math.round(x * 5000)).join(',');
const middle = (t) => [0, 1, 2].map((k) => (t.v[0].p[k] + t.v[1].p[k] + t.v[2].p[k]) / 3);
const faceOf = (t) => V.unit(V.cross(V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p)));
const blend = (a, b, t) => ({ p: V.mix(a.p, b.p, t), n: V.unit(V.mix(a.n, b.n, t)), d: V.mix(a.d, b.d, t) });
// What is left of the triangles where f is over 0.
function clipped(tris, f) {
  const out = [];
  for (const t of tris) {
    const h = t.v.map((v) => f(v.p));
    if (h.every((x) => x >= 0)) { out.push(t); continue; }
    if (h.every((x) => x <= 0)) continue;
    const ring = [];
    for (let i = 0; i < 3; i += 1) {
      const j = (i + 1) % 3;
      if (h[i] >= 0) ring.push(t.v[i]);
      if (h[i] >= 0 !== h[j] >= 0) ring.push(h[i] > h[j] ? blend(t.v[i], t.v[j], h[i] / (h[i] - h[j])) : blend(t.v[j], t.v[i], h[j] / (h[j] - h[i])));
    }
    for (let k = 1; k < ring.length - 1; k += 1) out.push({ ...t, v: [ring[0], ring[k], ring[k + 1]].map((v) => ({ ...v })) });
  }
  return out;
}
// Every edge that asks for it cut at its middle, so neighbours stay joined.
function finer(tris, asks) {
  const out = [];
  for (const t of tris) {
    const cut = [0, 1, 2].map((i) => asks(t.v[i].p, t.v[(i + 1) % 3].p));
    const m = [0, 1, 2].map((i) => (cut[i] ? blend(t.v[i], t.v[(i + 1) % 3], 0.5) : null));
    const n = cut.filter(Boolean).length;
    const put = (...v) => out.push({ ...t, v: v.map((x) => ({ ...x })) });
    if (!n) out.push(t);
    else if (n === 3) { put(t.v[0], m[0], m[2]); put(m[0], t.v[1], m[1]); put(m[2], m[1], t.v[2]); put(m[0], m[1], m[2]); }
    else if (n === 1) { const i = cut.indexOf(true); const [a, b, c] = [t.v[i], t.v[(i + 1) % 3], t.v[(i + 2) % 3]]; put(a, m[i], c); put(m[i], b, c); }
    else { const i = cut.indexOf(false); const [a, b, c] = [t.v[i], t.v[(i + 1) % 3], t.v[(i + 2) % 3]]; const [bc, ca] = [m[(i + 1) % 3], m[(i + 2) % 3]]; put(a, b, bc); put(a, bc, ca); put(ca, bc, c); }
  }
  return out;
}
const edgesOf = (tris) => {
  const edges = new Map();
  tris.forEach((t, k) => { for (let i = 0; i < 3; i += 1) { const [a, b] = [key(t.v[i].p), key(t.v[(i + 1) % 3].p)]; if (a === b) continue; const id = a < b ? a + '|' + b : b + '|' + a; if (!edges.has(id)) edges.set(id, []); edges.get(id).push([k, i]); } });
  return edges;
};
// A ray from o along d: how far to the first triangle, or null.
function hit(tris, o, d) {
  let best = null;
  for (const t of tris) {
    const [a, e1, e2] = [t.v[0].p, V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p)];
    const p = V.cross(d, e2);
    const det = V.dot(e1, p);
    if (Math.abs(det) < 1e-12) continue;
    const s = V.sub(o, a);
    const u = V.dot(s, p) / det;
    const q = V.cross(s, e1);
    const v = V.dot(d, q) / det;
    const far = V.dot(e2, q) / det;
    if (u >= 0 && v >= 0 && u + v <= 1 && far > 0 && (!best || far < best.far)) best = { far, n: faceOf(t) };
  }
  return best && { ...best, p: V.add(o, d, best.far) };
}
// How far out the triangles reach round c at the height y, n ways round.
function round(tris, c, y, n, most = 0.2) {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    const d = [Math.sin(a), 0, Math.cos(a)];
    const got = hit(tris, [c[0] + d[0] * most, y, c[1] + d[2] * most], [-d[0], 0, -d[2]]);
    return got ? most - got.far : null;
  }).map((r, k, all) => r ?? [1, -1, 2, -2, 3, -3].map((j) => all[(k + j + n) % n]).find((x) => x !== null) ?? 0.05);
}

///////////////
// The outfit
///////////////

// The shirt's front, across x at the height y.
const SHIRT = [[0.9, 0.07], [0.98, 0.084], [1.02, 0.095], [1.08, 0.095], [1.14, 0.091], [1.2, 0.086], [1.3, 0.075], [1.36, 0.062], [1.42, 0.038], [1.46, 0.018], [1.49, 0.002], [1.53, -0.02]];
const along = (rows, y) => { const k = rows.findIndex(([h]) => h >= y); if (k <= 0) return rows[Math.max(0, k)][1]; const [a, b] = [rows[k - 1], rows[k]]; const t = (y - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; };
const shirtAt = (x, y) => along(SHIRT, y) - 2.9 * x * x - 9 * Math.abs(x) ** 3 + 0.0022 * Math.sin(y * 34 + x * 21) * smooth(1.42, 1.3, y) * smooth(0.99, 1.05, y);
const WAIST = 0.998;

function garment(coat, under) {
  const out = [];
  // The jacket: the coat without what is in its opening and at its neck and cuffs.
  const tan = (t) => t.ink[0] - t.ink[2] > 34 && t.ink[0] > 66;
  const away = (t) => {
    const [x, y, z] = middle(t);
    if (Math.max(...t.v.map((v) => v.p[1])) < 0.78) return true;
    const n = faceOf(t);
    if (Math.abs(x) > 0.23 && y < 0.93 && n[1] < -0.55) return true;                         // the sleeves' dark ends
    if (y < 0.97 && Math.abs(x) < 0.215 && n[0] * x + n[2] * (z + 0.01) < 0) return true;     // the coat's inside
    if (tan(t)) return false;
    if (y > 1.47 && t.ink[2] > 105) return true;                                            // the old collar's linen
    return (Math.abs(x) < 0.108 && z > -0.035) || (y > 1.44 && Math.hypot(x, z + 0.06) < 0.1);
  };
  let gone = coat.tris.map(away);
  const edges = edgesOf(coat.tris);
  for (let round = 0; round < 2; round += 1) {
    const near = coat.tris.map(() => [0, 0]);
    for (const these of edges.values()) for (const [a] of these) for (const [b] of these) if (a !== b) near[a][gone[b] ? 1 : 0] += 1;
    gone = gone.map((g, k) => (g && near[k][0] >= 3 && middle(coat.tris[k])[1] < 1.44 ? false : !g && near[k][1] >= 2 && !near[k][0] ? true : g));
  }
  let jacket = coat.tris.filter((_, k) => !gone[k]).map((t) => ({ ...t, part: OF.jacket, v: t.v.map((v) => ({ ...v, p: [...v.p] })) }));
  // Its fronts drawn a little apart, so the shirt and the braces show.
  for (const t of jacket) for (const v of t.v) {
    const [x, y, z] = v.p;
    const k = smooth(0.2, 0.09, Math.abs(x)) * smooth(-0.02, 0.03, z) * smooth(1.47, 1.34, y);
    v.p[0] += Math.sign(x) * 0.02 * k;
    v.p[2] += 0.004 * k;
  }
  jacket = clipped(jacket, ([, y]) => y - 0.77);
  for (let k = 0; k < 2; k += 1) jacket = finer(jacket, (a, b) => Math.hypot(...V.sub(a, b)) > 0.045 && Math.min(a[1], b[1]) < 0.86 && Math.abs(a[0] + b[0]) < 0.46 && a[2] + b[2] > 0);
  // Cut at the hip, rounded away at the fronts' corners.
  jacket = clipped(jacket, ([x, y, z]) => y - 0.8 - (Math.abs(x) < 0.225 ? 0.07 * smooth(0.0, 0.05, z) * Math.max(0, Math.min(1, (0.185 - Math.abs(x)) / 0.085)) ** 2.2 : 0));
  // Only what hangs together with the most of it.
  {
    const joined = edgesOf(jacket);
    const of = jacket.map((_, k) => k);
    const top = (k) => { while (of[k] !== k) k = of[k] = of[of[k]]; return k; };
    for (const these of joined.values()) for (const [k] of these) of[top(k)] = top(these[0][0]);
    const size = new Map();
    jacket.forEach((_, k) => size.set(top(k), (size.get(top(k)) ?? 0) + 1));
    jacket = jacket.filter((_, k) => size.get(top(k)) >= 14);
  }
  out.push(...jacket);
  // Its edges turned under: the cloth's thickness, then its lining.
  {
    // (Not where the coat's own cloth already turns in, at its lapels and collar.)
    const rim = [...edgesOf(jacket).values()].filter((these) => these.length === 1).map(([[k, i]]) => ({ t: jacket[k], i })).filter(({ t, i }) => { const [a, b] = [t.v[i].p, t.v[(i + 1) % 3].p]; const y = (a[1] + b[1]) / 2; const n = faceOf(t); if (Math.abs(a[0]) > 0.225) return y < 0.93; const front = Math.abs(a[1] - b[1]) > 0.8 * Math.abs(a[0] - b[0]) && a[2] > 0 && Math.abs(a[0]) < 0.17; return front ? y < 1.3 && n[2] > 0.45 : y < 0.9; });
    const at = new Map();
    const put = (v, n, d) => { const id = key(v.p); const held = at.get(id) ?? { p: v.p, n: [0, 0, 0], d: [0, 0, 0] }; held.n = V.add(held.n, n); held.d = V.add(held.d, d); at.set(id, held); };
    for (const { t, i } of rim) {
      const [a, b, c] = [t.v[i], t.v[(i + 1) % 3], t.v[(i + 2) % 3]];
      const e = V.unit(V.sub(b.p, a.p));
      let d = V.sub(c.p, a.p);
      d = V.unit(V.add(d, e, -V.dot(d, e)));
      put(a, faceOf(t), d);
      put(b, faceOf(t), d);
    }
    const strip = (v) => { const { p, n, d } = at.get(key(v.p)); const [N, D] = [V.unit(n), V.unit(d)]; return [p, V.add(V.add(p, N, -0.0055), D, 0.0006), V.add(V.add(p, N, -0.0085), D, 0.032)]; };
    for (const { t, i } of rim) {
      const [a, b] = [strip(t.v[i]), strip(t.v[(i + 1) % 3])];
      const corner = Math.abs(a[0][0]) < 0.15 && a[0][2] > 0 && a[0][1] < 0.93;               // (nothing to turn under at the fronts' corners)
      for (const r of corner ? [0] : [0, 1]) for (const q of [[a[r], a[r + 1], b[r]], [b[r], a[r + 1], b[r + 1]]]) out.push({ part: r ? OF.lining : OF.jacket, edge: !r, own: true, v: q.map((p) => ({ p: [...p], l: [0, 0] })) });
    }
  }
  // The inside of its collar, from its edge down to the shirt's.
  for (const [[k, i], more] of edgesOf(jacket).values()) {
    const ends = [jacket[k].v[i].p, jacket[k].v[(i + 1) % 3].p];
    if (more || Math.min(ends[0][1], ends[1][1]) < 1.45) continue;
    const rows = ends.map((p) => { const A = V.unit([-p[0], 0, -0.045 - p[2]]); return [p, V.add([p[0], p[1] - 0.002, p[2]], A, 0.0025), V.add([p[0], p[1] - 0.03, p[2]], A, 0.003)]; });
    for (const r of [0, 1]) for (const q of [[rows[0][r], rows[0][r + 1], rows[1][r]], [rows[1][r], rows[0][r + 1], rows[1][r + 1]]]) {
      const n = V.cross(V.sub(q[1], q[0]), V.sub(q[2], q[0]));
      const face = V.dot(n, [-q[0][0], 0.05, -0.045 - q[0][2]]) < 0 ? [q[0], q[2], q[1]] : q;
      out.push({ part: OF.jacket, edge: true, own: true, v: face.map((p) => ({ p: [...p], l: [0, 0] })) });
    }
  }
  // Its three buttons, on the wearer's right (the holes on the left are painted), and three on each sleeve.
  for (const y of [1.115, 1.02, 0.925]) {
    const got = hit(jacket, [-0.124, y, 0.5], [0, 0, -1]);
    if (got) button(out, V.add(got.p, got.n, 0.001), got.n, 0.0105);
  }
  for (const s of [-1, 1]) for (const y of [0.888, 0.906, 0.924]) {
    const got = hit(jacket, [s * 0.6, y, -0.052], [-s, 0, 0]);
    if (got) button(out, V.add(got.p, got.n, 0.0004), got.n, 0.0068, OF.button, 6);
  }
  // The shirt's cuffs, a finger's width past the sleeves: an oval in the plane of each sleeve's end.
  for (const s of [-1, 1]) {
    const end = [...edgesOf(jacket).values()].filter((these) => these.length === 1).map(([[k, i]]) => jacket[k].v[i].p).filter((p) => p[0] * s > 0.225 && p[1] < 0.93);
    const span = [0, 1, 2].map((k) => [Math.min(...end.map((p) => p[k])), Math.max(...end.map((p) => p[k]))]);
    const c = span.map(([a, b]) => (a + b) / 2);
    // The plane through its ends: how the height runs across it and along it.
    const slope = [0, 2].map((k) => { const top = end.reduce((sum, p) => sum + (p[k] - c[k]) * (p[1] - c[1]), 0); return top / end.reduce((sum, p) => sum + (p[k] - c[k]) ** 2, 1e-9); });
    const down = V.unit([slope[0], -1, slope[1]]);
    const oval = (k, more) => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; const x = Math.sin(a) * ((span[0][1] - span[0][0]) / 2) * k; const z = Math.cos(a) * ((span[2][1] - span[2][0]) / 2) * k; return V.add([c[0] + x, c[1] + x * slope[0] + z * slope[1], c[2] + z], down, more); });
    loft(out, OF.cuff, [oval(0.8, 0.0135), oval(0.82, 0.012), oval(0.82, -0.004)]);
    loft(out, OF.cuff, [oval(0.8, 0.0135), oval(0.77, -0.004)], true);
    lid(out, OF.dark, oval(0.77, -0.004), 0, true);
  }

  // The shirt's front, and its collar: the band that stands round the neck, and the leaf folded over it.
  sheet(out, OF.shirt, 10, 15, (u, v) => { const x = (u - 0.5) * 0.34; const y = 0.955 + v * 0.55; return [x * (1 - 0.35 * smooth(1.42, 1.5, y)), y, shirtAt(x, y)]; });
  const NECK = { z: -0.045, rx: 0.063, rz: 0.051 };
  const neck = (a, y, more = 0) => [Math.sin(a) * (NECK.rx + more), y, NECK.z + Math.cos(a) * (NECK.rz + more)];
  const back = (a) => (1 - Math.cos(a)) / 2;
  const rise = (a) => 1.51 + 0.072 * back(a);
  const N = 24;
  const ringAt = (y, more) => Array.from({ length: N }, (_, k) => { const a = (k / N) * TAU; return neck(a, y(a), more); });
  loft(out, OF.collar, [ringAt((a) => 1.468 + 0.05 * back(a), 0.004), ringAt((a) => rise(a), 0)]);
  loft(out, OF.collar, [ringAt((a) => rise(a), 0), ringAt((a) => 1.468 + 0.05 * back(a), -0.003)]);
  lid(out, OF.dark, ringAt((a) => 1.478 + 0.05 * back(a), -0.003), 0);
  const leaf = (u, v, under) => {
    const a = 0.13 + u * (TAU - 0.26);
    const front = (1 + Math.cos(a)) / 2;
    const side = a < Math.PI ? 1 : -1;
    const wide = 0.04 + 0.03 * front ** 5;
    const swing = side * 0.62 * front ** 6 * v;
    const over = Math.sin(Math.min(1, v * 5) * Math.PI * 0.5);
    const p = neck(a + swing, rise(a) + 0.0035 * Math.sin(Math.min(1, v * 5) * Math.PI) - Math.max(0, v - 0.1) * wide * 1.1, 0.0052 * over + v * v * (0.003 + 0.024 * front ** 3) - (under ? 0.0022 : 0));
    return p;
  };
  sheet(out, OF.collar, 24, 4, (u, v) => leaf(u, v ** 1.4, false), true);
  sheet(out, OF.collar, 24, 1, (u, v) => leaf(u, 0.45 + v * 0.55, true));
  sheet(out, OF.collar, 24, 1, (u, v) => leaf(u, 1, v > 0.5), true);
  for (const u of [0, 1]) sheet(out, OF.collar, 4, 1, (k, v) => leaf(u, 0.12 + k * 0.88, v > 0.5), u === 0);

  // The bow tie: two leaves a side, the front one gathered at the knot, set a little askew by hand.
  {
    const [cy, cz, lean] = [1.4865, 0.0275, -0.045];
    const set = ([x, y, z]) => [x * Math.cos(lean) - y * Math.sin(lean), cy + x * Math.sin(lean) + y * Math.cos(lean), cz + z - 0.9 * x * x * 3];
    for (const s of [-1, 1]) for (const [long, tall, behind, drop, turn] of [[0.0605, 0.0315, 0, 0, 0], [0.066, 0.0285, -0.0085, -0.003, s * -0.05]]) {
      const wing = (u, v, face) => {
        const w = (v - 0.5) * 2;
        const open = 0.0115 + (tall - 0.0115) * smooth(0, 1, u ** 0.75) + 0.0016 * Math.sin(u * 7);
        const x = 0.007 + u * (long - 0.007) - 0.005 * w * w * u * u + 0.003 * Math.abs(w) * u;
        const y = w * open + drop * u + x * turn;
        const puff = Math.sqrt(Math.max(0, 1 - w ** 4)) * (0.0052 + 0.0045 * Math.sin(Math.min(1, u * 1.15) * Math.PI)) * smooth(1.04, 0.86, u);
        const pleat = 0.0026 * Math.cos(w * Math.PI * 2.6) * (1 - u) ** 1.5 * (1 - w * w);
        return set([s * x, y, behind + (face ? puff + pleat : -puff * 0.45) - 0.006 * u]);
      };
      sheet(out, OF.bow, 7, behind ? 4 : 8, (u, v) => wing(u, v, true), s < 0);
      sheet(out, OF.bow, 4, 2, (u, v) => wing(u, v, false), s > 0);
    }
    const knot = Array.from({ length: 6 }, (_, r) => { const t = -1 + (r / 5) * 2; const k = Math.max(0.2, (1 - Math.abs(t) ** 3.2)) ** 0.5; return Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; const [c, d] = [Math.sin(a), Math.cos(a)]; return set([Math.sign(c) * Math.abs(c) ** 0.7 * (0.0105 + 0.0012 * t * t) * k, t * 0.0165, 0.0035 + Math.sign(d) * Math.abs(d) ** 0.8 * 0.0105 * k]); }); });
    loft(out, OF.bow, knot);
    lid(out, OF.bow, knot[5], 0.0006);
    lid(out, OF.bow, knot[0], -0.0006, true);
  }

  // The braces over the shirt, each with its brass slide, ending in leather tabs on the waistband's buttons.
  for (const s of [-1, 1]) {
    const mid = (y) => s * (0.066 + 0.018 * smooth(1.05, 1.42, y));
    const on = (x, y, high) => [x, y, shirtAt(x, y) + high];
    const strap = (u, v) => { const y = 1.032 + v * 0.42; const x = mid(y) + (u - 0.5) * 0.031; return on(x, y, 0.0036 - 0.0014 * (2 * u - 1) ** 4); };
    sheet(out, OF.brace, 2, 10, strap);
    for (const u of [0, 1]) sheet(out, OF.brace, 1, 10, (k, v) => { const p = strap(u, v); return [p[0], p[1], p[2] - (u ? k : 1 - k) * 0.004]; });
    {
      const y = 1.165;
      const x = mid(y);
      const frame = (dx, dy, high) => on(x + dx, y + dy, high);
      const [w, h] = [0.0195, 0.0125];
      const ring = (k, high) => [[-w, -h], [w, -h], [w, h], [-w, h]].map(([a, b]) => frame(a * k + Math.sign(a) * 0, b * k, high));
      loft(out, OF.brass, [ring(1.06, 0.003), ring(1, 0.0068), ring(0.8, 0.0072), ring(0.74, 0.0046)]);
      bar(out, OF.brass, frame(-w, 0, 0.0062), frame(w, 0, 0.0062), 0.004, 0.0026, [0, 0, 1]);
    }
    const y0 = 1.034;
    const foot = 0.976;
    {
      const x = mid(y0);
      const ring = (k, high) => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU; return on(x + Math.cos(a) * 0.0175 * k, y0 + Math.sin(a) * 0.0135 * k, high); });
      loft(out, OF.tab, [ring(1, 0.002), ring(1, 0.0062), ring(0.86, 0.0072)]);
      lid(out, OF.tab, ring(0.86, 0.0072), 0);
      for (const k of [-1, 1]) {
        const tab = (u, v) => { const yy = y0 - 0.004 - v * (y0 - 0.004 - foot + 0.012); const xx = x + k * (0.005 + 0.02 * v ** 0.8) + (u - 0.5) * 0.0125; const z = Math.max(shirtAt(xx, yy), yy < WAIST + 0.004 ? waistAt(xx, Math.min(yy, WAIST)) : -1); return [xx, yy, z + 0.0046 - 0.001 * (2 * u - 1) ** 2]; };
        sheet(out, OF.tab, 2, 6, tab, true);
        for (const u of [0, 1]) sheet(out, OF.tab, 1, 6, (q, v) => { const p = tab(u, v); return [p[0], p[1], p[2] - (u ? q : 1 - q) * 0.0042]; }, true);
        const p = tab(0.5, 0.86);
        button(out, V.add(p, [0, 0, 1], 0.0006), V.unit([p[0] * 4, 0, 1]), 0.0068, OF.button, 8);
      }
    }
  }

  // The trousers: the top of their front, in the jacket's opening; the legs, cut above the ankle and turned up.
  sheet(out, OF.band, 12, 6, (u, v) => { const x = (u - 0.5) * 0.35; const y = 0.885 + v * (WAIST - 0.885); return [x, y, waistAt(x, y)]; });
  sheet(out, OF.band, 12, 1, (u, v) => { const x = (u - 0.5) * 0.35; return [x, WAIST, waistAt(x, WAIST) - v * 0.012]; });
  const CUT = 0.158;
  const legs = clipped(clipped(under.tris.filter((t) => { const [x, y] = middle(t); return y < 0.96 && !(y > 0.74 && Math.abs(x) > 0.196); }), ([, y]) => 0.93 - y), ([, y]) => y - CUT);
  // Their seat drawn in under the jacket's back.
  const seat = (v) => { const [x, y, z] = v.p; return { ...v, p: [x * (1 - 0.05 * smooth(0.7, 0.82, y)), y, z < -0.03 ? -0.03 + (z + 0.03) * (1 - 0.36 * smooth(0.62, 0.8, y)) : z] }; };
  out.push(...legs.map((t) => ({ ...t, part: OF.legs, v: t.v.map(seat) })));
  for (const s of [-1, 1]) {
    const leg = under.tris.filter((t) => middle(t)[0] * s > 0);
    const c = [s * 0.13, -0.052];
    const n = 16;
    const r = round(leg, c, CUT + 0.012, n);
    const cloth = (y, more, k = 1) => r.map((q, i) => { const a = (i / n) * TAU; const at = q * k + (0.066 - q) * 0.35 + more; return [c[0] + Math.sin(a) * at, y + 0.004 * Math.cos(a) + 0.0016 * Math.sin(a * 3 + s), c[1] + Math.cos(a) * at]; });
    loft(out, OF.turnup, [cloth(CUT - 0.004, 0.0045), cloth(CUT + 0.001, 0.0108), cloth(CUT + 0.036, 0.0112), cloth(CUT + 0.0395, 0.0062), cloth(CUT + 0.038, -0.002)]);
    loft(out, OF.turnup, [cloth(CUT - 0.004, 0.0045), cloth(CUT + 0.02, -0.004)], true);
    // The boot's own leg inside it, laced.
    const shaft = (y) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; const k = smooth(0.085, 0.15, y); const f = Math.cos(a) > 0 ? 0.088 - 0.036 * k : 0.063 - 0.008 * k; return [c[0] - s * 0.002 + Math.sin(a) * (0.0425 + 0.002 * k) * (1 + 0.012 * Math.sin(y * 260)), y, c[1] - 0.004 + Math.cos(a) * f]; });
    loft(out, OF.shaft, [0.068, 0.1, 0.136, 0.182].map(shaft));
    lid(out, OF.dark, shaft(0.18), 0);
    for (const y of [0.108, 0.122, 0.136, 0.15]) {
      const k = smooth(0.085, 0.15, y);
      const z = c[1] - 0.004 + 0.088 - 0.036 * k;
      for (const q of [-1, 1]) bar(out, OF.lace, [c[0] - q * 0.0145, y - 0.0045, z - 0.0035], [c[0] + q * 0.0145, y + 0.0045, z - 0.0035], 0.0034, 0.003, V.unit([0, 0.4, 1]));
    }
  }
  out.push(...clipped(under.tris.filter((t) => middle(t)[1] < 0.14), ([, y, z]) => 0.088 + Math.min(0.026, Math.max(0, 0.4 * (z + 0.02))) - y).map((t) => ({ ...t, part: OF.boot })));
  return out;
}
// The trousers' front, with their waistband standing 3 mm proud.
function waistAt(x, y) {
  return 0.066 + 0.026 * smooth(0.89, 1.0, y) - 2.35 * x * x + 0.003 * smooth(0.9585, 0.9615, y);
}

///////////////
// Laid out flat
///////////////

// Each part's own round normals: neighbours within 48 degrees run into each other.
function rounded(tris) {
  const own = tris.filter((t) => t.own);
  const at = new Map();
  for (const t of own) {
    t.face = V.cross(V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p));
    for (const v of t.v) { const id = t.part + ':' + key(v.p); if (!at.has(id)) at.set(id, []); at.get(id).push(t.face); }
  }
  for (const t of own) for (const v of t.v) v.n = V.unit(at.get(t.part + ':' + key(v.p)).reduce((sum, f) => (V.dot(V.unit(f), V.unit(t.face)) > 0.67 ? V.add(sum, f) : sum), [0, 0, 0]));
}
// Charts of neighbours that face much the same way, each flat on its own plane, turned to its least box and packed
// on shelves at the largest scale at which they all fit.
function laid(tris, size, gap) {
  const flat = tris.map((t) => V.unit(V.cross(V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p))));
  const area = tris.map((t) => Math.hypot(...V.cross(V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p))) / 2);
  const kind = (t) => t.part + (t.edge ? 100 : 0);
  // A sliver, thinner than a texel, goes with whatever it lies beside.
  const thin = tris.map((t, k) => (2 * area[k]) / Math.max(...[0, 1, 2].map((i) => Math.hypot(...V.sub(t.v[i].p, t.v[(i + 1) % 3].p)))) < 0.006);
  const near = tris.map(() => []);
  for (const these of edgesOf(tris).values()) for (const [a] of these) for (const [b] of these) if (a !== b && kind(tris[a]) === kind(tris[b])) near[a].push(b);
  const chart = tris.map(() => -1);
  const charts = [];
  const order = tris.map((_, k) => k).sort((a, b) => area[b] - area[a]);
  for (const seed of order) {
    if (chart[seed] >= 0) continue;
    const id = charts.length;
    let sum = V.add([0, 0, 0], flat[seed], area[seed]);
    const own = [seed];
    chart[seed] = id;
    let wait = [...near[seed]];
    while (wait.length) {
      wait = wait.filter((j) => chart[j] < 0);
      let best = -1;
      let most = 0.62;
      const n = V.unit(sum);
      for (let i = wait.length - 1; i >= 0; i -= 1) {
        const d = thin[wait[i]] ? Math.max(0.63, V.dot(n, flat[wait[i]])) : V.dot(n, flat[wait[i]]);
        if (d > most) { most = d; best = i; }
      }
      if (best < 0) break;
      const k = wait.splice(best, 1)[0];
      chart[k] = id;
      own.push(k);
      sum = V.add(sum, flat[k], area[k]);
      wait.push(...near[k].filter((j) => chart[j] < 0));
    }
    charts.push({ own, n: V.unit(sum) });
  }
  for (const c of charts) {
    const up = Math.abs(c.n[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
    const a = V.unit(V.cross(up, c.n));
    const b = V.cross(c.n, a);
    const fine = FINE[tris[c.own[0]].part] ?? 1;
    const k = tris[c.own[0]].edge ? 0.6 : fine;
    let best = null;
    for (let step = 0; step < 18; step += 1) {
      const q = (step / 18) * (Math.PI / 2);
      const [s, o] = [Math.sin(q), Math.cos(q)];
      const at = c.own.map((i) => tris[i].v.map((v) => { const [x, y] = [V.dot(v.p, a), V.dot(v.p, b)]; return [(x * o - y * s) * k, (x * s + y * o) * k]; }));
      const all = at.flat();
      const box = [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))];
      const cost = (box[2] - box[0]) * (box[3] - box[1]);
      if (!best || cost < best.cost * 0.97) best = { cost, at, box };
    }
    Object.assign(c, best);
    c.w = c.box[2] - c.box[0];
    c.h = c.box[3] - c.box[1];
    if (c.h > c.w) { c.at = c.at.map((t) => t.map(([x, y]) => [y, -x])); c.box = [c.box[1], -c.box[2], c.box[3], -c.box[0]]; [c.w, c.h] = [c.h, c.w]; }
  }
  // On a skyline: each chart, tallest first, where its top comes lowest.
  charts.sort((a, b) => b.h - a.h || b.w - a.w);
  const pack = (scale) => {
    const sky = new Float64Array(size);
    for (const c of charts) {
      const tries = [[Math.ceil(c.w * scale) + 2 * gap, Math.ceil(c.h * scale) + 2 * gap, false], [Math.ceil(c.h * scale) + 2 * gap, Math.ceil(c.w * scale) + 2 * gap, true]];
      let best = null;
      for (const [w, h, turned] of tries) {
        if (w > size) continue;
        for (let x = 0; x + w <= size; x += 4) {
          let y = 0;
          for (let i = x; i < x + w; i += 1) if (sky[i] > y) y = sky[i];
          if (y + h <= size && (!best || y + h < best.y + best.h)) best = { x, y, w, h, turned };
        }
      }
      if (!best) return false;
      for (let i = best.x; i < best.x + best.w; i += 1) sky[i] = best.y + best.h;
      c.put = best;
    }
    return true;
  };
  let [low, high] = [200, 1400];
  for (let i = 0; i < 12; i += 1) { const m = (low + high) / 2; if (pack(m)) low = m; else high = m; }
  pack(low);
  for (const c of charts) c.own.forEach((i, j) => tris[i].v.forEach((v, q) => {
    const [x, y] = [(c.at[j][q][0] - c.box[0]) * low + gap, (c.at[j][q][1] - c.box[1]) * low + gap];
    v.uv = (c.put.turned ? [c.put.x + y, c.put.y + c.put.h - x] : [c.put.x + x, c.put.y + y]).map((at) => at / size);
  }));
  return { charts: charts.length, scale: Math.round(low) };
}

///////////////
// Painted
///////////////

const NOISE = `
float h1(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
vec3 h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vn(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); i += 400.0;
  return mix(mix(mix(h1(i), h1(i + vec3(1, 0, 0)), f.x), mix(h1(i + vec3(0, 1, 0)), h1(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(h1(i + vec3(0, 0, 1)), h1(i + vec3(1, 0, 1)), f.x), mix(h1(i + vec3(0, 1, 1)), h1(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { return 0.5 * vn(p) + 0.3 * vn(p * 2.1 + 5.0) + 0.2 * vn(p * 4.3 + 9.0); }
`;
// The elbows' patches: how far in from the edge of one, in metres, over 0 inside it; the sleeve's middle runs from the
// shoulder to the cuff.
const PATCH = `
float patchIn(vec3 p) {
  float s = sign(p.x), t = clamp((1.42 - p.y) / 0.54, 0.0, 1.0);
  vec2 mid = vec2(mix(0.205, 0.285, t), mix(-0.045, -0.035, t));
  vec2 d = vec2(p.x * s, p.z) - mid;
  float a = atan(d.x, -d.y) - 0.62;                       // 0 straight back, turned a little outward
  float across = a * 0.052, up = p.y - 1.115;
  float k = length(vec2(across / 0.047, up / 0.085));
  float r = pow(pow(abs(across) / 0.047, 2.6) + pow(abs(up) / 0.085, 2.6), 1.0 / 2.6);
  return step(0.19, p.x * s) * (1.0 - r) * 0.047 - step(p.x * s, 0.19);
}
`;
// How far the cloth stands proud at a point, in metres.
const PROUD = `
float proud(vec3 p, float part, vec2 l) {
  if (part < 0.5) {
    float edge = patchIn(p);
    float weave = 0.00045 * (vn(vec3(p.x * 520.0, p.y * 150.0, p.z * 520.0)) + vn(vec3(p.x * 150.0, p.y * 520.0, p.z * 150.0)));
    float lift = 0.0016 * smoothstep(-0.0005, 0.0022, edge);
    float seam = -0.0007 * smoothstep(0.0016, 0.0, abs(edge - 0.0055)) * step(0.35, fract((p.y + p.z) * 160.0));
    return mix(weave, 0.00022 * vn(p * 420.0), step(0.0, edge)) + lift + seam;
  }
  if (part < 1.5) {
    float strip = 0.0012 * smoothstep(0.0175, 0.0163, abs(p.x)) + 0.0008 * (1.0 - smoothstep(0.0008, 0.0016, abs(abs(p.x) - 0.0128)));
    return strip + 0.0035 * fbm(vec3(p.x * 13.0, p.y * 7.0, 3.0)) + 0.002 * vn(vec3(p.x * 40.0 + p.y * 12.0, p.y * 9.0, 1.0));
  }
  if (part < 2.5) return -0.0006 * (1.0 - smoothstep(0.0, 0.02, abs(l.y - 0.86))) + 0.0009 * vn(p * 70.0);
  if (part < 3.5) return 0.0011 * vn(vec3(p.x * 26.0, p.y * 210.0, p.z * 40.0)) + 0.00005 * sin(p.x * 3600.0 + p.y * 2400.0);
  if (part < 4.5) return 0.00025 * sin(p.y * 2300.0) - 0.0006 * (1.0 - smoothstep(0.0, 0.05, abs(abs(l.x - 0.5) - 0.38)));
  if (part > 5.5 && part < 8.5) {
    float twill = 0.00018 * sin((p.x + p.y + p.z) * 2300.0);
    float fly = part > 6.5 && part < 7.5 ? 0.0016 * smoothstep(0.0, 0.0016, p.x) * smoothstep(0.962, 0.958, p.y) - 0.0007 * (1.0 - smoothstep(0.0, 0.0012, abs(p.x - 0.022))) * step(p.y, 0.958) : 0.0;
    float turn = part > 7.5 ? -0.0006 * (1.0 - smoothstep(0.0, 0.0016, abs(p.y - 0.164))) : 0.0;
    return twill + fly + turn + 0.002 * fbm(vec3(p.x * 16.0, p.y * 9.0, p.z * 16.0));
  }
  if (part > 8.5 && part < 10.5) return 0.0008 * fbm(p * 60.0) + 0.0003 * vn(p * 300.0) + (part > 9.5 ? -0.0011 * (1.0 - smoothstep(0.0, 0.0018, abs(abs(p.x - sign(p.x) * 0.128) - 0.0195))) * step(-0.03, p.z) : 0.0);
  if (part > 15.5) return 0.0005 * vn(p * 260.0);
  return 0.0;
}
`;

const VERT = `
in vec3 position; in vec3 aN; in vec2 aUv; in vec2 aD; in vec2 aL; in vec2 aPart; in vec3 aDu; in vec3 aDv; in vec3 aNu; in vec3 aNv;
out vec3 vP; out vec3 vN; out vec2 vD; out vec2 vL; flat out vec2 vPart; flat out vec3 vDu; flat out vec3 vDv; flat out vec3 vNu; flat out vec3 vNv;
void main() { vP = position; vN = aN; vD = aD; vL = aL; vPart = aPart; vDu = aDu; vDv = aDv; vNu = aNu; vNv = aNv; gl_Position = vec4(aUv.x * 2.0 - 1.0, aUv.y * 2.0 - 1.0, 0.0, 1.0); }
`;
const HEAD = `
precision highp float; precision highp int;
in vec3 vP; in vec3 vN; in vec2 vD; in vec2 vL; flat in vec2 vPart; flat in vec3 vDu; flat in vec3 vDv; flat in vec3 vNu; flat in vec3 vNv;
uniform sampler2D uColour0, uColour1, uNormal0, uNormal1, uShade; uniform float uWhat; uniform vec2 uSize;
out vec4 fragColor;
`;
const PAINT = HEAD + NOISE + PATCH + PROUD + `
vec3 tweed(vec3 p) {
  vec3 ink = vec3(0.462, 0.378, 0.296);
  float warp = vn(vec3(p.x * 760.0, p.y * 170.0, p.z * 760.0)), weft = vn(vec3(p.x * 170.0, p.y * 760.0, p.z * 170.0));
  ink *= 0.74 + 0.27 * warp + 0.25 * weft;
  ink = mix(ink, vec3(0.62, 0.53, 0.42), 0.34 * smoothstep(0.62, 0.9, vn(vec3(p.x * 330.0, p.y * 330.0, p.z * 330.0) + 40.0)));
  ink = mix(ink, vec3(0.24, 0.17, 0.12), 0.40 * smoothstep(0.62, 0.9, vn(p * 310.0 + 90.0)));
  for (int k = 0; k < 2; k++) {
    // Donegal's flecks: bits of other wool caught in the yarn.
    vec3 q = p * (k == 0 ? 112.0 : 74.0) + float(k) * 31.7;
    q.y *= 0.8;
    vec3 i = floor(q), r = h3(i + 500.0);
    float d = length((fract(q) - 0.25 - 0.5 * r) * vec3(1.0, 1.4, 1.0));
    float pick = h1(i + 900.0), size = 0.12 + 0.17 * r.x;
    vec3 fleck = pick < 0.34 ? vec3(0.84, 0.78, 0.66) : pick < 0.52 ? vec3(0.70, 0.38, 0.18) : pick < 0.66 ? vec3(0.36, 0.42, 0.47) : pick < 0.78 ? vec3(0.47, 0.47, 0.26) : vec3(0.17, 0.11, 0.08);
    ink = mix(ink, fleck, step(0.42, h1(i + 77.0)) * smoothstep(size, size * 0.45, d) * 0.86);
  }
  return ink * (0.92 + 0.16 * fbm(p * 9.0));
}
float lum(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }
void main() {
  float part = floor(vPart.x + 0.5);
  bool model = vPart.y > 0.5;
  vec3 p = vP, n = normalize(vN);
  vec3 ink = vec3(0.5); float rough = 0.9, metal = 0.0, fold = 1.0;
  if (model) {
    // The model's own folds: its cloth's light and dark, beside what it is on the whole.
    float own = part < 0.5 ? lum(textureLod(uColour0, vD, 1.5).rgb) / 0.565 : lum(textureLod(uColour1, vD, 1.0).rgb) / 0.135;
    fold = part < 0.5 ? pow(clamp(own, 0.76, 1.24), 0.9) : clamp(own, 0.75, 1.5);
    vec3 m = (part < 0.5 ? texture(uNormal0, vD).xyz : texture(uNormal1, vD).xyz) * 2.0 - 1.0;
    m.y = -m.y;
    vec3 t = vDu - n * dot(vDu, n), b = vDv - n * dot(vDv, n);
    float k = 1.0 / sqrt(max(max(dot(t, t), dot(b, b)), 1e-12));
    float deep = part < 0.5 ? 1.15 : part < 6.5 ? 0.6 : 1.0;
    n = normalize(t * k * m.x * deep + b * k * m.y * deep + n * m.z);
  }
  // Its own weave and stitching over that, by how the surface stands proud either way.
  {
    float e = 0.0005;
    float here = proud(p, part, vL);
    vec3 up = vec3(proud(p + vec3(e, 0, 0), part, vL), proud(p + vec3(0, e, 0), part, vL), proud(p + vec3(0, 0, e), part, vL)) - here;
    up /= e;
    n = normalize(n - clamp(up - n * dot(up, n), -0.9, 0.9));
  }
  if (part < 0.5) {
    ink = tweed(p);
    float edge = patchIn(p);
    vec3 suede = vec3(0.27, 0.155, 0.095) * (0.8 + 0.4 * fbm(p * 60.0));
    suede = mix(suede, vec3(0.62, 0.47, 0.30), (1.0 - smoothstep(0.0004, 0.0013, abs(edge - 0.0055))) * step(0.35, fract((p.y + p.z) * 160.0)));
    float on = smoothstep(-0.0004, 0.0004, edge);
    ink = mix(ink * (1.0 - 0.45 * smoothstep(-0.005, 0.0, edge)), suede, on);
    rough = mix(0.95, 0.8, on);
    if (!model) fold = 0.8;
    if (p.x > 0.09 && p.x < 0.15 && p.z > 0.05) for (int k = 0; k < 3; k++) { vec2 d = abs(vec2(p.x - 0.124, p.y - 1.115 + 0.095 * float(k))); ink *= 1.0 - 0.75 * smoothstep(0.012, 0.0105, d.x) * smoothstep(0.0022, 0.0010, d.y); }
  } else if (part < 1.5 || part == 13.0 || part < 2.5) {
    float across = part < 1.5 ? p.x : part < 2.5 ? vL.x * 0.47 : vL.x * 0.2;
    ink = vec3(0.885, 0.85, 0.80);
    float stripe = abs(fract(across / 0.0105) - 0.5) * 0.0105;
    ink = mix(ink, vec3(0.60, 0.40, 0.44), 0.8 * smoothstep(0.0016, 0.0007, stripe));
    float fine = abs(fract(across / 0.0105 + 0.5) - 0.5) * 0.0105;
    ink = mix(ink, vec3(0.62, 0.66, 0.74), 0.5 * smoothstep(0.0012, 0.0004, fine));
    ink *= 0.96 + 0.06 * vn(p * 700.0);
    if (part < 1.5) {
      // Small pearl buttons down the front.
      for (int k = 0; k < 6; k++) { float d = length(vec2(p.x, p.y - (1.42 - 0.078 * float(k)))); ink = mix(ink, vec3(0.55, 0.5, 0.45), smoothstep(0.0078, 0.0062, d) * 0.6); ink = mix(ink, vec3(0.95, 0.93, 0.88), smoothstep(0.0062, 0.0052, d)); ink = mix(ink, vec3(0.4, 0.33, 0.3), smoothstep(0.0016, 0.0008, min(length(vec2(abs(p.x) - 0.0016, p.y - (1.42 - 0.078 * float(k)))), 1.0))); }
    }
    rough = 0.82;
  } else if (part < 3.5) {
    ink = vec3(0.365, 0.048, 0.098) * (0.82 + 0.3 * vn(vec3(p.x * 40.0, p.y * 420.0, p.z * 60.0)));
    rough = 0.5;
  } else if (part < 4.5) {
    ink = vec3(0.36, 0.055, 0.10) * (0.86 + 0.24 * vn(vec3(p.x * 900.0, p.y * 260.0, 1.0)));
    float side = abs(vL.x - 0.5);
    ink = mix(ink, vec3(0.19, 0.022, 0.045), smoothstep(0.035, 0.015, abs(side - 0.36)));
    rough = 0.72;
  } else if (part < 5.5) {
    ink = vec3(0.86, 0.67, 0.34) * (0.8 + 0.3 * fbm(p * 220.0)); rough = 0.34; metal = 0.75;
  } else if (part < 8.5) {
    ink = vec3(0.292, 0.268, 0.262);
    ink *= 0.82 + 0.34 * vn(vec3(p.x * 640.0, p.y * 150.0, p.z * 640.0));
    if (part > 7.5) ink = vec3(0.375, 0.345, 0.33) * (0.82 + 0.34 * vn(vec3(p.x * 640.0, p.y * 150.0, p.z * 640.0)));
    if (part > 6.5 && part < 7.5) ink *= 1.0 - 0.45 * (1.0 - smoothstep(0.0006, 0.0018, abs(p.y - 0.9596))) - 0.4 * (1.0 - smoothstep(0.0004, 0.0014, abs(p.x))) * step(p.y, 0.96);
    rough = 0.9;
  } else if (part < 10.5) {
    ink = vec3(0.135, 0.118, 0.11) * (0.8 + 0.5 * fbm(p * 38.0));
    float worn = smoothstep(0.55, 0.8, fbm(p * 24.0 + 3.0)) * (part < 9.5 ? smoothstep(0.05, 0.16, p.z) : 0.3);
    ink = mix(ink, vec3(0.22, 0.19, 0.17), worn * 0.6);
    if (part < 9.5 && p.y < 0.022) { ink = vec3(0.085, 0.075, 0.07); fold = 1.0; }
    rough = p.y < 0.022 ? 0.8 : 0.36 + 0.2 * worn;
  } else if (part < 11.5) { ink = vec3(0.23, 0.135, 0.08) * (0.7 + 0.7 * fbm(p * 210.0)); rough = 0.34;
  } else if (part < 12.5) { ink = vec3(0.36, 0.20, 0.15) * (0.9 + 0.15 * sin(p.y * 900.0)); rough = 0.55;
  } else if (part < 14.5) { ink = vec3(0.16, 0.13, 0.115); rough = 0.95;
  } else if (part < 15.5) { ink = vec3(0.085, 0.078, 0.075); rough = 0.7;
  } else { ink = vec3(0.30, 0.17, 0.095) * (0.75 + 0.5 * fbm(p * 160.0)); rough = 0.5; }
  if (uWhat < 0.5) {
    float shade = texture(uShade, gl_FragCoord.xy / uSize).r;
    float k = mix(0.32, 1.06, pow(clamp(shade * 1.25, 0.0, 1.0), 0.85));
    fragColor = vec4(clamp(ink * k * fold, 0.0, 1.0), 1.0);
  } else if (uWhat < 1.5) {
    // As the page's own reader will undo it (three's getTangentFrame, its y turned over).
    vec3 f = normalize(vN), t = vNu - f * dot(vNu, f), b = vNv - f * dot(vNv, f);
    float k = 1.0 / sqrt(max(max(dot(t, t), dot(b, b)), 1e-12));
    vec3 m = normalize(inverse(mat3(t * k, -b * k, f)) * n);
    fragColor = vec4(m * 0.5 + 0.5, 1.0);
  } else fragColor = vec4(1.0, rough, metal, 1.0);
}
`;

function painted(THREE, tris, models, WIDE) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.autoClear = false;
  const n = tris.length * 3;
  const fields = { position: 3, aN: 3, aUv: 2, aD: 2, aL: 2, aPart: 2, aDu: 3, aDv: 3, aNu: 3, aNv: 3 };
  const data = Object.fromEntries(Object.entries(fields).map(([name, size]) => [name, new Float32Array(n * size)]));
  // Which way u and v run over a triangle.
  const runs = (v, of) => {
    const [e1, e2] = [V.sub(v[1].p, v[0].p), V.sub(v[2].p, v[0].p)];
    const [a, b] = [[v[1][of][0] - v[0][of][0], v[1][of][1] - v[0][of][1]], [v[2][of][0] - v[0][of][0], v[2][of][1] - v[0][of][1]]];
    const f = V.cross(e1, e2);
    const l = V.dot(f, f) || 1e-20;
    const g = (k) => V.add(V.cross(e2, f).map((x) => (x * a[k]) / l), V.cross(f, e1).map((x) => (x * b[k]) / l));
    return [g(0), g(1)];
  };
  tris.forEach((t, i) => {
    const [du, dv] = t.v[0].d ? runs(t.v, 'd') : [[1, 0, 0], [0, 1, 0]];
    const [nu, nv] = runs(t.v, 'uv');
    t.v.forEach((v, j) => {
      const o = i * 3 + j;
      const put = (name, x) => data[name].set(x, o * fields[name]);
      put('position', v.p); put('aN', v.n); put('aUv', v.uv); put('aD', v.d ?? [0, 0]); put('aL', v.l ?? [0, 0]); put('aPart', [t.part, t.v[0].d ? 1 : 0]);
      put('aDu', du); put('aDv', dv); put('aNu', nu); put('aNv', nv);
    });
  });
  const geometry = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(fields)) geometry.setAttribute(name, new THREE.BufferAttribute(data[name], size));
  const target = (size, type, depth = false) => new THREE.WebGLRenderTarget(size, size, { type, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: depth, generateMipmaps: false });
  const scene = new THREE.Scene();
  const mesh = new THREE.Mesh(geometry, null);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // The shade: from each of many directions, what of the outfit that way can see.
  const shade = target(WIDE, THREE.HalfFloatType);
  {
    const seen = target(1024, THREE.HalfFloatType, true);
    seen.texture.magFilter = seen.texture.minFilter = THREE.NearestFilter;
    const far = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'uniform mat4 uSee; out float vZ; void main() { gl_Position = uSee * vec4(position, 1.0); vZ = gl_Position.z; }', fragmentShader: 'in float vZ; out vec4 c; void main() { c = vec4(vZ, 0.0, 0.0, 1.0); }', uniforms: { uSee: { value: new THREE.Matrix4() } } });
    const add = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation,
      vertexShader: 'precision highp float;' + VERT, uniforms: { uSee: far.uniforms.uSee, uSeen: { value: seen.texture }, uWay: { value: new THREE.Vector3() }, uShare: { value: 0 } },
      fragmentShader: 'precision highp float; in vec3 vP; in vec3 vN; uniform mat4 uSee; uniform sampler2D uSeen; uniform vec3 uWay; uniform float uShare; out vec4 c; void main() { vec3 n = normalize(vN); float k = dot(n, uWay); if (k <= 0.02) discard; vec4 q = uSee * vec4(vP + n * 0.0022, 1.0); float d = 0.0; for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) - 0.5; d += step(q.z - 0.0016, texture(uSeen, q.xy * 0.5 + 0.5 + o / 1024.0).r); } c = vec4(k * uShare * d * 0.25); }' });
    const middleOf = new THREE.Vector3(0, 0.8, 0);
    const COUNT = 220;
    renderer.setRenderTarget(shade); renderer.setClearColor(0x000000, 0); renderer.clear();
    let whole = 0;
    const ways = Array.from({ length: COUNT }, (_, k) => { const y = 1 - (2 * (k + 0.5)) / COUNT; const a = k * 2.39996; const r = Math.sqrt(1 - y * y); return [Math.cos(a) * r, y, Math.sin(a) * r]; });
    for (const w of ways) whole += Math.max(0, w[1]) * 1;
    for (const w of ways) {
      const way = new THREE.Vector3(...w);
      const eye = new THREE.OrthographicCamera(-1.02, 1.02, 1.02, -1.02, 0.01, 4);
      eye.position.copy(middleOf).addScaledVector(way, 2);
      eye.up.set(Math.abs(w[1]) > 0.95 ? 1 : 0, Math.abs(w[1]) > 0.95 ? 0 : 1, 0);
      eye.lookAt(middleOf); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
      far.uniforms.uSee.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
      mesh.material = far;
      renderer.setRenderTarget(seen); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(scene, camera);
      add.uniforms.uWay.value.copy(way);
      add.uniforms.uShare.value = (0.72 + 0.28 * w[1]) / (whole * 0.98);         // more of the light from over it
      mesh.material = add;
      renderer.setRenderTarget(shade); renderer.render(scene, camera);
    }
  }

  const full = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  full.frustumCulled = false;
  const flat = new THREE.Scene();
  flat.add(full);
  // Each chart's edge run out past itself, so no seam shows the ground between.
  const spread = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, uniforms: { uFrom: { value: null } }, vertexShader: 'in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'precision highp float; uniform sampler2D uFrom; out vec4 c; void main() { ivec2 at = ivec2(gl_FragCoord.xy); c = texelFetch(uFrom, at, 0); if (c.a > 0.5) return; vec4 s = vec4(0.0); ivec2 most = textureSize(uFrom, 0) - 1; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec4 q = texelFetch(uFrom, clamp(at + ivec2(x, y), ivec2(0), most), 0); s += q * step(0.5, q.a); } c = s.a > 0.5 ? s / s.a : vec4(0.0); }' });
  const run = (from, times) => {
    let [a, b] = [from, target(WIDE, from.texture.type)];
    for (let i = 0; i < times; i += 1) { spread.uniforms.uFrom.value = a.texture; full.material = spread; renderer.setRenderTarget(b); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(flat, camera); [a, b] = [b, a]; }
    return a;
  };
  const maps = Object.fromEntries(models.flatMap((m, k) => [['uColour' + k, m.maps.colour], ['uNormal' + k, m.maps.normal]]).map(([name, map]) => { const t = map.clone(); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return [name, { value: t }]; }));
  const paint = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, depthTest: false, vertexShader: 'precision highp float;' + VERT, fragmentShader: PAINT, uniforms: { ...maps, uShade: { value: null }, uWhat: { value: 0 }, uSize: { value: new THREE.Vector2(WIDE, WIDE) } } });
  paint.uniforms.uShade.value = shade.texture;
  const out = [];
  for (const what of [0, 1, 2]) {
    paint.uniforms.uWhat.value = what;
    const to = target(WIDE, THREE.UnsignedByteType);
    mesh.material = paint;
    renderer.setRenderTarget(to); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera);
    const done = run(to, 14);
    const pixels = new Uint8Array(WIDE * WIDE * 4);
    renderer.readRenderTargetPixels(done, 0, 0, WIDE, WIDE, pixels);
    out.push(pixels);
  }
  const wrong = renderer.info.programs.filter((p) => p.diagnostics && !p.diagnostics.runnable).map((p) => p.diagnostics.fragmentShader.log + p.diagnostics.vertexShader.log);
  renderer.dispose();
  if (wrong.length) throw new Error('a shader failed: ' + wrong.join('\n'));
  return out;
}
// Halved to size, as a JPEG's bytes. Row 0 is v = 0: glTF counts v from the picture's top, and so was it painted.
async function pictured(pixels, from, size, quality, ground) {
  const k = from / size;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const pen = canvas.getContext('2d');
  const image = pen.createImageData(size, size);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const sum = [0, 0, 0, 0];
    for (let j = 0; j < k; j += 1) for (let i = 0; i < k; i += 1) { const o = ((y * k + j) * from + x * k + i) * 4; if (pixels[o + 3] > 127) { for (let c = 0; c < 3; c += 1) sum[c] += pixels[o + c]; sum[3] += 1; } }
    const o = (y * size + x) * 4;
    for (let c = 0; c < 3; c += 1) image.data[o + c] = sum[3] ? sum[c] / sum[3] : ground[c];
    image.data[o + 3] = 255;
  }
  pen.putImageData(image, 0, 0);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', quality));
  return new Uint8Array(await blob.arrayBuffer());
}

///////////////
// Written
///////////////

// Meshopt's vertex stream, version 0: each byte of a row against the row before, by sixteens in 0, 2, 4 or 8 bits.
export function vertices(rows, stride) {
  const count = rows.length / stride;
  const out = [0xa0];
  const block = Math.min(256, Math.floor(8192 / stride) & ~15);
  let last = rows.slice(0, stride);
  for (let from = 0; from < count; from += block) {
    const n = Math.min(block, count - from);
    const wide = (n + 15) & ~15;
    for (let k = 0; k < stride; k += 1) {
      const d = new Uint8Array(wide);
      let p = last[k];
      for (let i = 0; i < n; i += 1) { const v = rows[(from + i) * stride + k]; const x = ((v - p) << 24) >> 24; d[i] = ((x << 1) ^ (x >> 7)) & 255; p = v; }
      const head = new Uint8Array((wide / 16 + 3) >> 2);
      const body = [];
      for (let g = 0; g < wide; g += 16) {
        const these = d.subarray(g, g + 16);
        const sizeOf = (bits) => 2 * bits + these.reduce((s, x) => s + (x >= (1 << bits) - 1 ? 1 : 0), 0);
        const sizes = [these.every((x) => !x) ? 0 : 99, sizeOf(2), sizeOf(4), 16];
        const how = sizes.indexOf(Math.min(...sizes));
        head[(g / 16) >> 2] |= how << (((g / 16) & 3) * 2);
        if (how === 3) body.push(...these);
        else if (how) {
          const bits = how * 2;
          const top = (1 << bits) - 1;
          for (let i = 0; i < 16; i += 8 / bits) { let byte = 0; for (let j = 0; j < 8 / bits; j += 1) byte = (byte << bits) | Math.min(these[i + j], top); body.push(byte); }
          for (const x of these) if (x >= top) body.push(x);
        }
      }
      for (const x of head) out.push(x);
      for (const x of body) out.push(x);
    }
    last = rows.slice((from + n - 1) * stride, (from + n) * stride);
  }
  for (let i = stride; i < 32; i += 1) out.push(0);
  out.push(...rows.slice(0, stride));
  return new Uint8Array(out);
}
// And its plain list of numbers, version 1: each against the nearer of the last two runs.
export function numbers(list) {
  const out = [0xd1];
  const last = [0, 0];
  let on = 0;
  for (const x of list) {
    if (Math.abs(x - last[on]) >= 30) on ^= 1;
    const d = x - last[on];
    let v = (((d << 1) ^ (d >> 31)) << 1) | on;
    v >>>= 0;
    do { out.push((v & 127) | (v > 127 ? 128 : 0)); v >>>= 7; } while (v);
    last[on] = x;
  }
  out.push(0, 0, 0, 0);
  return new Uint8Array(out);
}
// A list of numbers in steps of 2 to the power e, as meshopt's exponential filter keeps them.
const stepped = (list, e) => { const out = new Int32Array(list.length); list.forEach((x, i) => { out[i] = (e << 24) | (Math.round(x * 2 ** -e) & 0xffffff); }); return new Uint8Array(out.buffer); };

function written(tris, pictures) {
  const seen = new Map();
  const [position, normal, uv, index] = [[], [], [], []];
  // Neighbours one after another, so the lists run on.
  const order = tris.map((_, k) => k).sort((a, b) => tris[a].v[0].uv[1] - tris[b].v[0].uv[1] || tris[a].v[0].uv[0] - tris[b].v[0].uv[0]);
  for (const k of order) {
    const ids = tris[k].v.map((v) => {
      const at = [...v.p.map((x) => Math.round(x * 16384)), ...v.n.map((x) => Math.round(x * 256)), ...v.uv.map((x) => Math.round(x * 8192))].join();
      if (!seen.has(at)) { seen.set(at, seen.size); position.push(...v.p); normal.push(...v.n); uv.push(...v.uv); }
      return seen.get(at);
    });
    if (new Set(ids).size === 3) index.push(...ids);
  }
  const count = seen.size;
  const views = [];
  const parts = [];
  let [size, plain] = [0, 0];
  const put = (body) => { const at = size; parts.push([at, body]); size += Math.ceil(body.length / 4) * 4; return at; };
  const packed = (body, stride, many, mode, filter) => {
    views.push({ buffer: 1, byteOffset: plain, byteLength: stride * many, ...(mode === 'ATTRIBUTES' ? { byteStride: stride } : {}), extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: put(body), byteLength: body.length, byteStride: stride, count: many, mode, ...(filter ? { filter } : {}) } } });
    plain += Math.ceil((stride * many) / 4) * 4;
    return views.length - 1;
  };
  const list = (values, width, e) => packed(vertices(stepped(values, e), width * 4), width * 4, count, 'ATTRIBUTES', 'EXPONENTIAL');
  const round = (x) => Math.round(x * 16384) / 16384;
  const [least, most] = [Math.min, Math.max].map((pick) => [0, 1, 2].map((k) => { let best = round(position[k]); for (let i = k; i < position.length; i += 3) best = pick(best, round(position[i])); return best; }));
  const accessors = [
    { bufferView: list(position, 3, -14), componentType: 5126, count, type: 'VEC3', min: least, max: most },
    { bufferView: list(normal, 3, -8), componentType: 5126, count, type: 'VEC3' },
    { bufferView: list(uv, 2, -13), componentType: 5126, count, type: 'VEC2' },
    { bufferView: packed(numbers(index), 2, index.length, 'INDICES'), componentType: 5123, count: index.length, type: 'SCALAR' },
  ];
  const images = pictures.map((body) => { views.push({ buffer: 0, byteOffset: put(body), byteLength: body.length }); return { bufferView: views.length - 1, mimeType: 'image/jpeg' }; });
  const json = {
    asset: { version: '2.0', generator: 'make-eleventh.mjs' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name: 'fit-eleventh' }],
    extensionsUsed: ['EXT_meshopt_compression'], extensionsRequired: ['EXT_meshopt_compression'],
    meshes: [{ name: 'fit-eleventh', primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name: 'fit-eleventh', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 2 } }, normalTexture: { index: 1 } }],
    textures: images.map((_, source) => ({ source })), images, accessors, bufferViews: views,
    buffers: [{ byteLength: size }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }],
  };
  let text = JSON.stringify(json);
  text += ' '.repeat((4 - (text.length % 4)) % 4);
  const glb = new Uint8Array(28 + text.length + size);
  const view = new DataView(glb.buffer);
  [[0, 0x46546c67], [4, 2], [8, glb.length], [12, text.length], [16, 0x4e4f534a], [20 + text.length, size], [24 + text.length, 0x004e4942]].forEach(([at, x]) => view.setUint32(at, x, true));
  glb.set(new TextEncoder().encode(text), 20);
  for (const [at, body] of parts) glb.set(body, 28 + text.length + at);
  return { glb, count, triangles: index.length / 3 };
}

// The whole of it, in the page.
export async function made() {
  const { THREE } = await import('/storyboard/rig.js');
  const models = [await opened('fit-pinstripe'), await opened('fit-leather')];
  const tris = garment(...models).filter((t) => Math.hypot(...V.cross(V.sub(t.v[1].p, t.v[0].p), V.sub(t.v[2].p, t.v[0].p))) > 1e-9);
  // On its feet, about its own middle.
  const all = tris.flatMap((t) => t.v);
  const [low, x0, x1, z0, z1] = [Math.min(...all.map((v) => v.p[1])), ...[0, 2].flatMap((k) => [Math.min(...all.map((v) => v.p[k])), Math.max(...all.map((v) => v.p[k]))])];
  rounded(tris);
  const lay = laid(tris, 1024, 2);
  const WIDE = 2048;
  const [colour, normal, rough] = painted(THREE, tris, models, WIDE);
  for (const v of all) v.p = [v.p[0] - (x0 + x1) / 2, v.p[1] - low, v.p[2] - (z0 + z1) / 2];
  const pictures = [await pictured(colour, WIDE, 1024, 0.88, [90, 70, 52]), await pictured(normal, WIDE, 1024, 0.86, [128, 128, 255]), await pictured(rough, WIDE, 512, 0.8, [255, 230, 0])];
  const { glb, count, triangles } = written(tris, pictures);
  const parts = {};
  for (const t of tris) { const name = Object.keys(OF).find((k) => OF[k] === t.part); parts[name] = (parts[name] ?? 0) + 1; }
  let text = '';
  for (let i = 0; i < glb.length; i += 8192) text += String.fromCharCode(...glb.subarray(i, i + 8192));
  return { glb: btoa(text), said: { triangles, count, bytes: glb.length, pictures: pictures.map((p) => p.length), ...lay, parts, shift: [(x0 + x1) / 2, low, (z0 + z1) / 2] } };
}
