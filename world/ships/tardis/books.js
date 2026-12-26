// Every book in the TARDIS. Each has a number, and from its number, for good, its own title, author,
// size, binding, colours, tools, label, wear and age (books/titles.js, books/look.js): no two numbers
// share a title and volume or a look, and each room takes its books from numbers of its own
// (ROOMS in books/titles.js), so no two books in the ship are alike. books.test.mjs proves it.
//
// A room asks for a stock of books, sets them out, and has them drawn as one mesh:
//
//   const books = stock('kitchen');                                // a room's name in ROOMS
//   books.shelf({ at: [x, y, z], turn, long, tall, deep });        // a shelf filled, backs to +z before 'turn'; gives the gaps left
//   books.pile({ at: [x, y, z], turn, many });                     // some lying one on another; gives { top, books }
//   books.one({ at: [x, y, z], turn, lie: 'stand' | 'flat' | 'face' }); // one on its foot, on its side, or open face down ('slope': how far its boards are let down)
//   books.open({ at: [x, y, z], turn, wide, high });               // one lying open, its two pages printed; 'book' a name in LARGE, 'pages' its own picture
//   books.done(parent, { light, emissive, glow });                 // one mesh for the books and one for each open pair of pages
//
// 'at' is where the books' left front foot stands in the parent's own frame (a pile's, an open one's: its
// middle), y the board they stand on. 'turn' is a turn about y, or [x, y, z]; 'frame' (a Matrix4) may stand
// for a place already turned. 'light' is the room's own light() (closets/kit.js) or anything else done
// to the material. A second lot in the same room says how many numbers to leave free: stock('kitchen', 200).
import { THREE } from '../../../storyboard/rig.js';
import { ROOMS, LARGE, chance, nameOf } from './books/titles.js';
import { lookOf } from './books/look.js';
import { sorts, grain, tables } from './books/press.js';
import { PAINT, SHELF, CASE_CELLS } from './books/shader.js';
import { printed } from './books/pages.js';
import { plain as LOW } from './worn.js';

export { ROOMS, LARGE, nameOf, lookOf };

///////////////
// Taking books down and standing them up
///////////////

// A room's books in the order of their numbers. next(fits) gives the first that will do; one that will
// not is kept back and offered again.
function supply(room, skip = 0) {
  const { from, many } = ROOMS[room];
  let n = from + skip;
  const held = [];
  return {
    next(fits = () => true, tries = 12) {
      for (let k = 0; k < held.length; k += 1) if (fits(held[k])) return held.splice(k, 1)[0];
      for (let k = 0; k < tries; k += 1) {
        if (n >= from + many) throw new Error(`the ${room}'s numbers are all given out: give it more in books/titles.js ROOMS`);
        const one = lookOf(n);
        n += 1;
        if (fits(one)) return one;
        held.push(one);
      }
      return null;
    },
    back(one) { held.unshift(one); },
  };
}

// A shelf 'long' by 'tall' filled from its left: sets shoulder to shoulder, odd volumes, some leaning, some
// lying in a pile, a gap here and there. Gives where each stands, in the shelf's own metres: its foot's left
// corner, its turn in the shelf's plane, and whether its leaves are to the front.
function standing(books, long, tall, seed, { gaps = 0.022, piles = 0.04, leans = 0.06 } = {}) {
  const rand = ((k) => () => chance(seed, (k += 1)))(900);
  const row = [], left = [];
  const room = tall - 0.008;
  let x = 0.002 + rand() * 0.004;
  let upright = 0;
  while (x < long - 0.012) {
    const kind = rand();
    if (kind < piles && long - x > 0.27) {
      // Two to five lying one on another, the largest undermost, a few with their leaves out.
      const many = 2 + Math.floor(rand() * 4);
      const lot = [];
      let high = 0;
      while (lot.length < many) {
        const one = books.next((b) => b.h < Math.min(0.27, long - x - 0.004) && b.w < 0.06, 6);
        if (!one) break;
        if (high + one.w > room * 0.86) { books.back(one); break; }
        lot.push(one);
        high += one.w;
      }
      lot.sort((p, q) => q.h * q.deep - p.h * p.deep);
      const most = lot[0]?.h ?? 0;
      let y = 0;
      for (const one of lot) {
        const over = rand() < 0.14;
        const shift = (most - one.h) * rand();
        row.push({ one, x: over ? x + shift : x + shift + one.h, y: over ? y + one.w : y, angle: over ? -Math.PI / 2 : Math.PI / 2, pages: rand() < 0.2, from: x + shift, to: x + shift + one.h });
        y += one.w + 0.0004;
      }
      if (lot.length) x += most + 0.005;
      upright = 0;
    } else if (kind < piles + leans && upright > 0 && long - x > 0.15) {
      // One or two leaning on the book before them.
      const lean = 0.1 + rand() * 0.2;
      const many = rand() < 0.6 ? 1 : 2;
      for (let k = 0; k < many; k += 1) {
        const one = books.next((b) => b.h < room - 0.012 && b.w < 0.05, 6);
        if (!one) break;
        const foot = k ? x : x + Math.min(one.h, row.at(-1).one.h + 0.004) * Math.sin(lean) + 0.0008;
        const to = foot + one.w / Math.cos(lean) + 0.0006;
        if (to > long - 0.004) { books.back(one); break; }
        row.push({ one, x: foot, y: 0, angle: lean, pages: false, from: foot - one.h * Math.sin(lean), to });
        x = to;
      }
      const wide = 0.004 + rand() * 0.03;
      if (wide > 0.02) left.push([x, x + wide]);
      x += wide;
      upright = 0;
    } else if (kind < piles + leans + gaps && row.length) {
      const wide = 0.02 + rand() * 0.06;
      left.push([x, Math.min(long, x + wide)]);
      x += wide;
      upright = 0;
    } else {
      const one = books.next((b) => b.h <= room && b.w <= long - x - 0.002, 8);
      if (!one) break;
      row.push({ one, x, y: 0, angle: 0, pages: false, from: x, to: x + one.w });
      x += one.w + 0.0005 + (rand() < 0.06 ? 0.002 + rand() * 0.004 : 0);
      upright += 1;
    }
  }
  if (long - x > 0.03) left.push([x, long]);
  return { row, left };
}

///////////////
// The material
///////////////

const shared = () => ({ bkSorts: { value: sorts() }, bkGrain: { value: grain() } });
const bare = (key) => '#include <' + key + '>';

// 'adds' to a material's shader, each after the chunk it is named for, or in its place where that is
// the picture; whatever the room does to the material as well (its light, its wear) goes on being done.
function dressed(material, name, uniforms, vertex, adds) {
  const was = material.onBeforeCompile;
  const key = material.customProgramCacheKey?.() ?? '';
  material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
    was?.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace(bare('common'), () => bare('common') + vertex[0]).replace(bare('project_vertex'), () => bare('project_vertex') + vertex[1]);
    for (const [chunk, add] of Object.entries(adds)) shader.fragmentShader = shader.fragmentShader.replace(bare(chunk), () => (chunk === 'map_fragment' || chunk === 'emissivemap_fragment' ? add : bare(chunk) + '\n' + add));
  };
  material.customProgramCacheKey = () => key + '-' + name;
  return material;
}

const MESH = {
  common: `
varying vec4 vBk;
vec3 bkLit;
float bkGilt;
float bkRough;
vec2 bkSlope;
${PAINT}`,
  map_fragment: `
{
  int id = int( vBk.x + 0.5 );
  vec2 p = vBk.yz, gx = dFdx( p ), gy = dFdy( p );
  float px = max( max( length( gx ), length( gy ) ), 1e-6 );
  BkSkin k;
  k.gilt = 0.0; k.rough = 0.8; k.slope = vec2( 0.0 );
  if ( vBk.w < 0.5 ) { k = bkBack( id, p, gx, gy ); float s = p.x / bkRow( id, 0 ).x * 2.0 - 1.0; k.color *= 1.0 - 0.3 * pow( abs( s ), 5.0 ); }
  else if ( vBk.w < 1.5 ) k = bkBoard( id, p, gx, gy, bkRow( id, 2 ).w );
  else if ( vBk.w < 2.5 ) { float w = bkRow( id, 0 ).x; k.color = bkLeaves( id, p.x, p.y, p.y, px ) * ( 0.55 + 0.45 * smoothstep( 0.0, 0.004, min( p.x, w - p.x ) - 0.0026 ) ); }
  else if ( vBk.w < 3.5 ) k.color = bkLeaves( id, p.x, p.y, 1.0, px );
  else if ( vBk.w < 4.5 ) { k.color = bkDye( bkRow( id, 1 ).x ) * 0.95; k.rough = 0.5; }
  else if ( vBk.w < 5.5 ) k.color = bkDye( bkRow( id, 5 ).y );
  else { float w = bkRow( id, 0 ).x, in_ = min( min( p.x, w - p.x ) - 0.0026, p.y - 0.003 ); k.color = in_ < 0.0 ? bkDye( bkRow( id, 1 ).x ) * 0.95 : bkLeaves( id, p.x, p.y, p.y, px ) * ( 0.5 + 0.5 * smoothstep( 0.0, 0.004, in_ ) ); }
  diffuseColor.rgb *= k.color;
  bkLit = k.color + k.gilt * vec3( 0.3, 0.17, 0.05 );
  bkGilt = k.gilt; bkRough = k.rough; bkSlope = k.slope;
}`,
  roughnessmap_fragment: 'roughnessFactor = clamp( bkRough * roughness * 1.4, 0.12, 1.0 );',
  metalnessmap_fragment: 'metalnessFactor = max( metalnessFactor, bkGilt * 0.75 );',
  normal_fragment_maps: `
{
  vec3 ax = dFdx( - vViewPosition ), ay = dFdy( - vViewPosition );
  vec2 gx = dFdx( vBk.yz ), gy = dFdy( vBk.yz );
  float det = gx.x * gy.y - gx.y * gy.x;
  if ( abs( det ) > 1e-16 ) normal = normalize( normal + ( ( ax * gy.y - ay * gx.y ) * bkSlope.x + ( ay * gx.x - ax * gy.x ) * bkSlope.y ) / det );
}`,
  emissivemap_fragment: 'totalEmissiveRadiance *= bkLit;',
};

///////////////
// Books in the round
///////////////

// One book's faces, standing on y = 0 with its back to +z and its foot's left corner at the origin: a
// rounded back with its bands standing out of it, two boards proud of the leaves, the leaves' three edges.
// 'fine' for one that is walked up to; 'hides' leaves out sides no one sees (1 left, 2 right, 4 head, 8 fore edge, 16 tail).
function shapeOf(out, slot, one, matrix, { fine = true, hides = 0, plain = false } = {}) {
  const { w, h, deep: d, bulge, bands } = one;
  const at = new THREE.Vector3(), toward = new THREE.Vector3();
  const corner = ([x, y, z], [nx, ny, nz], [u, v], face) => {
    at.set(x, y, z).applyMatrix4(matrix);
    toward.set(nx, ny, nz).transformDirection(matrix);
    out.position.push(at.x, at.y, at.z);
    out.normal.push(toward.x, toward.y, toward.z);
    out.bk.push(slot, u, v, face);
  };
  const quad = (p, n, t, face) => { for (const i of [0, 1, 2, 0, 2, 3]) corner(p[i], Array.isArray(n[0]) ? n[i] : n, t[i], face); };
  const cols = plain ? 2 : fine && !LOW ? 5 : 3;
  // Up the back: a row at each edge of every band.
  const rows = [[0, 0]];
  if (fine && !LOW && bands) {
    const pitch = (h * 0.91) / (bands + 1);
    for (let k = 1; k <= bands; k += 1) { const y = h * 0.045 + pitch * k; for (const [dy, up] of [[-0.0031, 0], [-0.0013, 1], [0.0013, 1], [0.0031, 0]]) rows.push([y + dy, up * 0.0019]); }
  }
  rows.push([h, 0]);
  const on = (i, up) => { const s = (i / cols) * 2 - 1; const lean = s * (0.3 + 48 * bulge); const l = Math.hypot(lean, 1); return { x: (i / cols) * w, z: -bulge * (1 - Math.sqrt(1 - s * s * 0.93)) + up * (1 - 0.6 * s * s), n: [lean / l, 0, 1 / l] }; };
  for (let r = 0; r + 1 < rows.length; r += 1) {
    const [[y0, u0], [y1, u1]] = [rows[r], rows[r + 1]];
    for (let i = 0; i < cols; i += 1) {
      const [a, b, c, e] = [on(i, u0), on(i + 1, u0), on(i + 1, u1), on(i, u1)];
      quad([[a.x, y0, a.z], [b.x, y0, b.z], [c.x, y1, c.z], [e.x, y1, e.z]], [a.n, b.n, c.n, e.n], [[a.x, y0], [b.x, y0], [c.x, y1], [e.x, y1]], 0);
    }
  }
  const back = -bulge * 0.74, t = Math.min(0.0028, w * 0.16), e = 0.0036;
  if (!(hides & 2)) quad([[w, 0, back], [w, 0, -d], [w, h, -d], [w, h, back]], [1, 0, 0], [[0, 0], [d, 0], [d, h], [0, h]], 1);
  if (!(hides & 1)) quad([[0, 0, -d], [0, 0, back], [0, h, back], [0, h, -d]], [-1, 0, 0], [[d, 0], [0, 0], [0, h], [d, h]], 1);
  for (const [side, y, ny] of [[4, h, 1], [16, 0, -1]]) {
    if (hides & side) continue;
    const inset = y - ny * e;
    const turned = (p, n, tt, face) => (ny > 0 ? quad(p, n, tt, face) : quad([p[1], p[0], p[3], p[2]], n, [tt[1], tt[0], tt[3], tt[2]], face));
    if (!fine) {                                       // from further off one face does for the leaves and the boards round them
      turned([[0, y, back], [w, y, back], [w, y, -d], [0, y, -d]], [0, ny, 0], [[0, 0], [w, 0], [w, d], [0, d]], 6);
      continue;
    }
    turned([[t, inset, back + 0.001], [w - t, inset, back + 0.001], [w - t, inset, -d + e], [t, inset, -d + e]], [0, ny, 0], [[t, 0], [w - t, 0], [w - t, d], [t, d]], 2);
    for (const x of [0, w - t]) turned([[x, y, back], [x + t, y, back], [x + t, y, -d], [x, y, -d]], [0, ny, 0], [[0, 0], [t, 0], [t, d], [0, d]], 4);
    // Under the head's cap, and the boards' inner sides over the leaves.
    { quad(ny > 0 ? [[t, inset, back + 0.001], [t, inset, -d], [t, y, -d], [t, y, back]] : [[t, y, back], [t, y, -d], [t, inset, -d], [t, inset, back + 0.001]], [1, 0, 0], [[0, 0], [d, 0], [d, e], [0, e]], 4); quad(ny > 0 ? [[w - t, inset, -d], [w - t, inset, back + 0.001], [w - t, y, back], [w - t, y, -d]] : [[w - t, y, -d], [w - t, y, back], [w - t, inset, back + 0.001], [w - t, inset, -d]], [-1, 0, 0], [[d, 0], [0, 0], [0, e], [d, e]], 4); }
    const cap = Array.from({ length: cols }, (_, i) => [on(i, 0), on(i + 1, 0)]);
    for (const [a, b] of cap) turned([[a.x, y, a.z], [b.x, y, b.z], [Math.min(w - t, Math.max(t, b.x)), y, back - 0.001], [Math.min(w - t, Math.max(t, a.x)), y, back - 0.001]], [0, ny, 0], [[a.x, 0], [b.x, 0], [b.x, 0.002], [a.x, 0.002]], 4);
  }
  if (!(hides & 8)) {
    // The fore edge, hollowed as a rounded back makes it.
    const n = fine ? 4 : 2;
    const hollow = (i) => { const s = (i / n) * 2 - 1; return -d + e + bulge * 0.7 * (1 - s * s) - 0.0004; };
    for (let i = 0; i < n; i += 1) {
      const [x0, x1] = [t + ((w - 2 * t) * i) / n, t + ((w - 2 * t) * (i + 1)) / n];
      quad([[x1, e, hollow(i + 1)], [x0, e, hollow(i)], [x0, h - e, hollow(i)], [x1, h - e, hollow(i + 1)]], [0, 0, -1], [[x1, 0], [x0, 0], [x0, h], [x1, h]], 3);
    }
    for (const x of [0, w - t]) { quad([[x + t, 0, -d], [x, 0, -d], [x, h, -d], [x + t, h, -d]], [0, 0, -1], [[0, 0], [t, 0], [t, h], [0, h]], 4); quad(x ? [[x, 0, -d], [x, 0, -d + e + bulge], [x, h, -d + e + bulge], [x, h, -d]] : [[t, 0, -d + e + bulge], [t, 0, -d], [t, h, -d], [t, h, -d + e + bulge]], [x ? -1 : 1, 0, 0], [[0, 0], [t, 0], [t, h], [0, h]], 4); }
  }
  if (one.ribbon && fine) {
    // A ribbon hanging out of its tail and curling away behind.
    const run = [[0, e, -d + 0.02], [0.004, 0.001, -d - 0.004], [0.008, 0.0012, -d - 0.03], [0.004, 0.0012, -d - 0.052]].map(([x, y, z]) => [w * 0.5 + x, y, z]);
    for (let i = 0; i < 3; i += 1) quad([[run[i][0] - 0.0025, run[i][1], run[i][2]], [run[i][0] + 0.0025, run[i][1], run[i][2]], [run[i + 1][0] + 0.0025, run[i + 1][1], run[i + 1][2]], [run[i + 1][0] - 0.0025, run[i + 1][1], run[i + 1][2]]], [1, 0, 0], [[0, 0], [0.005, 0], [0.005, 0.03], [0, 0.03]], 5);
  }
}

const about = (at, turn, frame) => {
  const [rx, ry, rz] = Array.isArray(turn) ? turn : [0, turn ?? 0, 0];
  const made = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(...(at ?? [0, 0, 0]));
  return frame ? frame.clone().multiply(made) : made;
};
const moved = (matrix, [x, y, z], [rx, ry, rz] = [0, 0, 0], order = 'XYZ') => matrix.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, order)).setPosition(x, y, z));

export function stock(room, skip = 0) {
  const books = supply(room, skip);
  const set = [];                                     // { one, matrix, how }
  const opened = [];
  let laid = 0;
  const lay = (one, matrix, how) => { set.push({ one, matrix, how }); return one; };
  // One lying on its board, its back to +z and its head to the left, on y = 0, about x = 0.
  const flat = (one, matrix, x, y, z, turn, over = false) => lay(one, moved(matrix, [x, y, z], [0, turn, 0]).multiply(new THREE.Matrix4().makeRotationZ(over ? -Math.PI / 2 : Math.PI / 2).setPosition(over ? -one.h / 2 : one.h / 2, over ? one.w : 0, one.deep / 2)), { fine: true });
  return {
    shelf({ at, turn = 0, frame, long, tall, deep = 0.2, fine = false, plain = false, heads = true, seed = null, fits = null, ...how }) {
      const place = about(at, turn, frame);
      laid += 1;
      const some = fits ? { ...books, next: (does, tries) => books.next((b) => fits(b) && does(b), tries * 4) } : books;
      const { row, left } = standing(some, long, tall, seed ?? ROOMS[room].from + skip * 7 + laid, how);
      row.forEach((put, i) => {
        const one = put.one.deep > deep - 0.012 ? { ...put.one, deep: deep - 0.012 } : put.one;
        const [before, after] = [row[i - 1], row[i + 1]];
        const beside = (other) => other && put.angle === 0 && other.angle === 0 && other.one.h >= one.h - 0.004 && other.one.front <= one.front + 0.003 && Math.abs(other.from < put.from ? put.from - other.to : other.from - put.to) < 0.003;
        const hides = 8 + 16 + (heads ? 0 : 4) + (beside(before) ? 1 : 0) + (beside(after) ? 2 : 0);
        const matrix = moved(place, [put.x, put.y, -one.front], [0, 0, put.angle]);
        if (put.pages) matrix.multiply(new THREE.Matrix4().makeRotationY(Math.PI).setPosition(one.w, 0, -one.deep));
        lay(one, matrix, { fine, plain, hides: put.pages ? 16 : Math.abs(put.angle) > 1 ? 8 : put.angle ? (heads ? 24 : 28) : hides });
      });
      return left;
    },
    pile({ at, turn = 0, frame, many = 3, loose = 1, most = 0.3, fits = () => true }) {
      const place = about(at, turn, frame);
      laid += 1;
      const seed = ROOMS[room].from + skip * 7 + laid;
      const lot = [];
      for (let k = 0; k < many; k += 1) { const one = books.next((b) => b.h <= most && b.w < 0.062 && fits(b), 30); if (one) lot.push(one); }
      lot.sort((p, q) => q.h * q.deep - p.h * p.deep);
      let top = 0;
      lot.forEach((one, k) => {
        flat(one, place, (chance(seed, k * 5) - 0.5) * 0.03 * loose, top, (chance(seed, k * 5 + 1) - 0.5) * 0.03 * loose, (chance(seed, k * 5 + 2) - 0.5) * 0.5 * loose, chance(seed, k * 5 + 3) < 0.2);
        top += one.w + 0.0004;
      });
      return { top, books: lot };
    },
    one({ at, turn = 0, frame, lie = 'flat', slope = 0.3, most = 0.3, fits = () => true }) {
      const place = about(at, turn, frame);
      const one = books.next((b) => b.h <= most && fits(b), 40);
      if (!one) return null;
      if (lie === 'stand') return lay(one, place, { fine: true });
      if (lie === 'flat') return flat(one, place, 0, 0, 0, 0);
      // Open and face down: its two halves let down either side of its back, which stands uppermost.
      for (const s of [-1, 1]) opened.push({ one, face: true, matrix: place, s, slope });
      return one;
    },
    // A book lying open at its middle, 'wide' across both pages by 'high': gives it, with its title on its pages.
    open({ at, turn = 0, frame, wide = 0.42, high = 0.29, thick = 0.026, book = null, pages = null, tint = '#FFFFFF', fits = () => true }) {
      const one = book ? lookOf(LARGE[book]) : books.next((b) => b.bound !== 'paper' && b.bound !== 'file' && fits(b), 40);
      opened.push({ one, matrix: about(at, turn, frame), wide, high, thick, pages, tint });
      return one;
    },
    // Whatever was set out, drawn: 'light' is done to each material; 'emissive' and 'glow' give the books back
    // a little of their own colour where no lamp reaches. 'bent' [z, r] bends what was set out along a
    // straight wall round a drum's, r its radius and (0, z) its middle.
    done(parent, { light = (m) => m, emissive = '#FFC890', glow = 0.1, rough = 0.7, deep = null, bent = null } = {}) {
      const lit = (material) => (deep === null ? light(material) : light(material, { deep })) ?? material;
      const slots = set.length + opened.length;
      if (!slots) return null;
      const press = tables(slots);
      const out = { position: [], normal: [], bk: [] };
      const numbers = [];
      for (const { one, matrix, how } of set) {
        const slot = press.put(one);
        numbers.push(one.n);
        shapeOf(out, slot, one, matrix, how);
      }
      const group = new THREE.Group();
      group.name = 'tardis-books-' + room;
      const round = ({ position: p, normal: n }) => {
        if (!bent) return;
        const [cz, r] = bent;
        for (let i = 0; i < p.length; i += 3) { const a = p[i] / r, away = r - p[i + 2], [c, s] = [Math.cos(a), Math.sin(a)], [nx, nz] = [n[i], n[i + 2]]; p[i] = away * s; p[i + 2] = cz - away * c; n[i] = nx * c - nz * s; n[i + 2] = nx * s + nz * c; }
      };
      for (const each of opened) {
        const slot = press.put(each.one);
        if (!numbers.includes(each.one.n)) numbers.push(each.one.n);
        if (each.face) faceDown(out, slot, each); else lyingOpen(out, slot, each, group, lit, { emissive, glow, round });
      }
      for (let slot = 0; slot < slots; slot += 1) press.letter(slot);
      round(out);
      const { about: bkAbout, lines, cells } = press.sent();
      const shape = new THREE.BufferGeometry();
      for (const [name, size] of [['position', 3], ['normal', 3], ['bk', 4]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(out[name], size));
      const material = new THREE.MeshStandardMaterial({ roughness: rough, emissive, emissiveIntensity: glow });
      lit(material);
      dressed(material, 'books', { ...shared(), bkAbout: { value: bkAbout }, bkLines: { value: lines }, bkCells: { value: cells } }, ['\nattribute vec4 bk;\nvarying vec4 vBk;', '\nvBk = bk;'], MESH);
      const mesh = new THREE.Mesh(shape, material);
      mesh.name = 'tardis-books-' + room;
      mesh.userData.books = numbers;
      group.add(mesh);
      parent.add(group);
      return group;
    },
  };
}

// Half the faces of a book open and face down over (0, 0, 0), its head to -z: its back uppermost, and a board let down to one side of it.
function faceDown(out, slot, { one, matrix, s, slope }) {
  const wide = one.deep, h = one.h, up = wide * Math.sin(slope) + 0.004, t = 0.003, leaf = Math.max(0.004, one.w * 0.4), mid = one.w / 2;
  const at = new THREE.Vector3(), toward = new THREE.Vector3();
  const quad = (p, n, uv, face) => { for (const i of (s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])) { at.set(p[i][0] * s, p[i][1], p[i][2]).applyMatrix4(matrix); toward.set(n[0] * s, n[1], n[2]).transformDirection(matrix); out.position.push(at.x, at.y, at.z); out.normal.push(toward.x, toward.y, toward.z); out.bk.push(slot, uv[i][0], uv[i][1], face); } };
  const [c, k] = [Math.cos(slope), Math.sin(slope)];
  const [x0, y0, x1, y1] = [mid, up, mid + wide * c, up - wide * k + 0.001];
  const [a, b] = [h / 2, -h / 2];
  quad([[x0, y0, a], [x1, y1, a], [x1, y1, b], [x0, y0, b]], [k, c, 0], [[0, 0], [wide, 0], [wide, h], [0, h]], 1);
  quad([[0, y0 + 0.002, a], [x0, y0, a], [x0, y0, b], [0, y0 + 0.002, b]], [0.16, 1, 0], [[mid, 0], [mid + s * mid, 0], [mid + s * mid, h], [mid, h]], 0);
  for (const z of [a, b]) {
    const p = [[x0, y0 - t, z], [x1, y1 - t, z], [x1, y1, z], [x0, y0, z]];
    const q = [[x0, y0 - t - leaf, z * 0.975], [x1 - 0.004, Math.max(0.0004, y1 - t - leaf * 0.7), z * 0.975], [x1 - 0.004, y1 - t, z * 0.975], [x0, y0 - t, z * 0.975]];
    const n = [0, 0, Math.sign(z)];
    const flip = (list) => (z > 0 ? list : [list[1], list[0], list[3], list[2]]);
    quad(flip(p), n, flip([[0, 0], [wide, 0], [wide, t], [0, t]]), 4);
    quad(flip(q), n, flip([[0, 0.02], [0, wide], [leaf, wide], [leaf, 0.02]]), 3);
  }
  quad([[x1, y1 - t, a], [x1, y1 - t, b], [x1, y1, b], [x1, y1, a]], [1, 0, 0], [[0, 0], [t, 0], [t, h], [0, h]], 4);
}

// A book lying open on its boards about (0, 0, 0), its foot to +z: two blocks of leaves that swell from the
// gutter and fall to their edges, each with a printed page on it.
function lyingOpen(out, slot, { one, matrix, wide, high, thick, pages, tint }, group, lit, { emissive, glow, round }) {
  const at = new THREE.Vector3(), toward = new THREE.Vector3();
  const half = wide / 2, n = LOW ? 5 : 12, page = { position: [], normal: [], uv: [] };
  const push = (into, p, nor) => { at.set(...p).applyMatrix4(matrix); toward.set(...nor).transformDirection(matrix); into.position.push(at.x, at.y, at.z); into.normal.push(toward.x, toward.y, toward.z); };
  const quad = (p, nor, uv, face, s = 1) => { for (const i of (s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2])) { push(out, p[i], nor); out.bk.push(slot, uv[i][0], uv[i][1], face); } };
  for (const s of [-1, 1]) {
    const tall = s < 0 ? 1 : 0.82;
    const lift = (t) => 0.005 + thick * tall * (0.34 + 0.66 * Math.sin(Math.PI * (0.08 + 0.7 * t ** 0.62))) * (1 - 0.2 * t);
    const slope = (t) => { const d = (lift(Math.min(1, t + 0.01)) - lift(Math.max(0, t - 0.01))) / (0.02 * half); const l = Math.hypot(d, 1); return [(-s * d) / l, 1 / l, 0]; };
    for (let i = 0; i < n; i += 1) {
      const [t0, t1] = [i / n, (i + 1) / n];
      for (const [t, k] of s > 0 ? [[t0, 1], [t1, 1], [t1, 0], [t0, 1], [t1, 0], [t0, 0]] : [[t1, 1], [t0, 1], [t0, 0], [t1, 1], [t0, 0], [t1, 0]]) { push(page, [s * t * half, lift(t), (k - 0.5) * high], slope(t)); page.uv.push(0.5 + s * t * 0.5, 1 - k); }
      for (const e of [1, -1]) { const z = (e * high) / 2; quad([[s * t0 * half, 0.005, z], [s * t1 * half, 0.005, z], [s * t1 * half, lift(t1), z], [s * t0 * half, lift(t0), z]], [0, 0, e], [[0, t0 * half], [0, t1 * half], [lift(t1), t1 * half], [lift(t0), t0 * half]], 3, s * e); }
    }
    quad([[s * half, 0.005, high / 2], [s * half, 0.005, -high / 2], [s * half, lift(1), -high / 2], [s * half, lift(1), high / 2]], [s, 0, 0], [[0, 0], [0, high], [lift(1), high], [lift(1), 0]], 3, s);
    const b = 0.006;
    quad([[0, 0.005, high / 2 + b], [s * (half + b), 0.005, high / 2 + b], [s * (half + b), 0.005, -high / 2 - b], [0, 0.005, -high / 2 - b]], [0, 1, 0], [[0, 0], [half, 0], [half, high], [0, high]], 4, s);
    quad([[s * (half + b), 0, high / 2 + b], [s * (half + b), 0, -high / 2 - b], [s * (half + b), 0.005, -high / 2 - b], [s * (half + b), 0.005, high / 2 + b]], [s, 0, 0], [[0, 0], [0.01, 0], [0.01, 0.005], [0, 0.005]], 4, s);
    for (const e of [1, -1]) { const z = e * (high / 2 + b); quad([[0, 0, z], [s * (half + b), 0, z], [s * (half + b), 0.005, z], [0, 0.005, z]], [0, 0, e], [[0, 0], [0.01, 0], [0.01, 0.005], [0, 0.005]], 4, s * e); }
  }
  round(page);
  const shape = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(page[name], size));
  const map = pages ?? printed(one.n, wide / high, wide);
  const leaf = new THREE.Mesh(shape, lit(new THREE.MeshStandardMaterial({ map, color: tint, roughness: 0.88, emissive, emissiveMap: map, emissiveIntensity: glow })));
  leaf.name = 'tardis-book-pages';
  group.add(leaf);
}

// 'thing', drawn elsewhere, is this one of the great books: so the ship's list has it.
export function known(thing, name) { thing.userData.books = [LARGE[name]]; return thing; }

// 'many' of a room's books as bare colours, for backs too small to letter: three texels each, in rows of
// 'across' books: its colour and how tall it is, its label's and how thick it is, its foil's and how it is bound.
export function tints(room, many, across) {
  const bytes = new Uint8Array(many * 12), numbers = [];
  for (let k = 0; k < many; k += 1) {
    const one = lookOf(ROOMS[room].from + k);
    numbers.push(one.n);
    bytes.set([...one.a, Math.round(255 * Math.min(1, Math.max(0, (one.h - 0.15) / 0.18))), ...one.b, Math.min(255, Math.round(one.w * 2500)), ...one.foil, one.bands * 16 + one.kind], k * 12);
  }
  const map = new THREE.DataTexture(bytes, across * 3, many / across, THREE.RGBAFormat);
  map.needsUpdate = true;
  return { map, numbers };
}

///////////////
// Walls of them
///////////////

const FINE = LOW ? 0.0105 : 0.0056;                   // a texel of the far sheet, in metres of shelf
const ATONCE = 24;                                    // openings painted afresh in one frame
const WIDE = LOW ? 2048 : 4096;                       // and how wide that sheet is

// A room's walls of shelves, tens of thousands of books: only each shelf's opening is a face, and what
// stands behind it is found as it is drawn (books/shader.js SHELF), book by book from their numbers. From
// further off, where a letter is less than a pixel, the books are read off a sheet they are painted on
// once, each opening its own piece of it. Lettering takes longest to set, so it is set a little a frame,
// the shelves nearest the eye first.
//
//   const walls = shelves('library');              // or shelves('starcharts', 0, { wood: '#5B3C2C' }): the boards seen between the books
//   walls.add([x, y, z], [nx, nz], w, h);            // an opening w by h, its middle there, facing n
//   walls.done(parent, material, [another, ...]);    // a mesh for each lot: add(..., 1) puts an opening in the second lot
//   walls.idle(eye);                                 // each frame
export function shelves(room, skip = 0, { wood = new THREE.Color(0.21, 0.078, 0.034) } = {}) {
  const books = supply(room, skip);
  const openings = [];
  const put = [];
  const numbers = [];
  const cases = [];
  const uniforms = { ...shared(), bkAbout: { value: null }, bkLines: { value: null }, bkCells: { value: null }, bkCases: { value: null }, bkFar: { value: null }, bkFarSize: { value: new THREE.Vector2(1, 1) }, bkTexel: { value: FINE }, bkWood: { value: new THREE.Color(wood) } };
  let press = null, target = null, brush = null, painted = 0, waiting = [], near = null, set = 0;
  let [x, y, high] = [0, 0, 0];
  return {
    openings,
    add(at, n, w, h, lot = 0) {
      const k = openings.length;
      const { row } = standing(books, w, h, ROOMS[room].from + skip * 7 + 100000 + k);
      const first = put.length;
      row.sort((p, q) => p.from - q.from);
      const cell = w / CASE_CELLS;
      for (let c = 0; c < CASE_CELLS; c += 1) {
        const [a, b] = [c * cell - 0.001, (c + 1) * cell + 0.001];
        const lo = row.findIndex((each) => each.to > a && each.from < b);
        cases.push(lo < 0 ? 0 : first + lo + 1, lo < 0 ? 0 : row.findLastIndex((each) => each.to > a && each.from < b) - lo + 1, 0, 0);
      }
      for (const each of row) { put.push(each); numbers.push(each.one.n); }
      const [pw, ph] = [Math.ceil(w / FINE), Math.ceil(h / FINE)];
      if (x + pw + 2 > WIDE) { x = 0; y += high + 2; high = 0; }
      openings.push({ at, n, w, h, lot, first, many: row.length, px: x + 1, py: y + 1, pw, ph });
      x += pw + 2;
      high = Math.max(high, ph);
    },
    done(parent, ...materials) {
      press = tables(put.length + 2);
      press.put({ ...put[0].one, front: 1, w: 0.001 }, { x: -9 });       // so that the first book has a neighbour
      for (const { one, x: px, y: py, angle, pages } of put) press.put(one, { x: px, y: py, angle, pages });
      press.put({ ...put[0].one, front: 1, w: 0.001 }, { x: 9 });
      const rows = Math.ceil(openings.length / 32);
      const table = new Float32Array(rows * 32 * CASE_CELLS * 4);
      table.set(cases);
      const held = new THREE.DataTexture(table, 32 * CASE_CELLS, rows, THREE.RGBAFormat, THREE.FloatType);
      held.needsUpdate = true;
      uniforms.bkCases.value = held;
      const sent = press.sent();
      uniforms.bkAbout.value = sent.about;
      uniforms.bkLines.value = sent.lines;
      uniforms.bkCells.value = sent.cells;
      uniforms.bkFarSize.value.set(WIDE, y + high + 2);
      waiting = openings.map((_, k) => k);
      return materials.map((material, lot) => {
        const kept = { position: [], normal: [], uv: [], bkSpot: [], bkCase: [] };
        openings.forEach(({ at, n, w, h, lot: whose, px, py }, k) => {
          if (whose !== lot) return;
          const t = [n[1], -n[0]];                    // to the right as the face is looked at
          for (const [s, u] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
            kept.position.push(at[0] + t[0] * (s - 0.5) * w, at[1] + (u - 0.5) * h, at[2] + t[1] * (s - 0.5) * w);
            kept.normal.push(n[0], 0, n[1]);
            kept.uv.push(s, u);
            kept.bkSpot.push(s * w, u * h, w, h);
            kept.bkCase.push(k, px, py);
          }
        });
        const shape = new THREE.BufferGeometry();
        for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['bkSpot', 4], ['bkCase', 3]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(kept[name], size));
        dressed(material, 'shelves', uniforms, WALL_VERTEX, WALL);
        const mesh = new THREE.Mesh(shape, material);
        mesh.name = 'tardis-shelves-' + room;
        mesh.userData.books = lot ? [] : numbers;
        // The far sheet, painted when the walls are first seen and again, a few openings a frame, once every book is lettered.
        mesh.onBeforeRender = (renderer) => {
          if (painted > openings.length) return;
          if (!target) {
            target = sheetOf(uniforms.bkFarSize.value);
            brush = painter(openings, uniforms);
            brush.paint(renderer, target, 0, openings.length, false);
            uniforms.bkFar.value = target.texture;
          } else if (!waiting.length) {
            target.texture.generateMipmaps = painted + ATONCE >= openings.length;
            brush.paint(renderer, target, painted, Math.min(ATONCE, openings.length - painted), true);
            painted += ATONCE;
            if (painted >= openings.length) { painted = Infinity; brush.done(); }
          }
        };
        parent.add(mesh);
        return mesh;
      });
    },
    // Letters more of the books, for as many milliseconds as there are to spare. Says whether any are left.
    idle(eye, spare = 3) {
      if (!waiting.length || !press) return false;
      const { x: ex, y: ey, z: ez } = eye;
      if (!near || set > 40 || Math.hypot(ex - near.x, ez - near.z) > 0.8) {
        near = { x: ex, z: ez };
        set = 0;
        const far = (k) => { const [ax, ay, az] = openings[k].at; return (ax - ex) ** 2 + (ay - ey) ** 2 + (az - ez) ** 2; };
        const from = new Map(waiting.map((k) => [k, far(k)]));
        waiting.sort((p, q) => from.get(q) - from.get(p));
      }
      // Close by, words are wanted soon; further off a band stands for them (shader.js) and they can take their time.
      const [ax, , az] = openings[waiting.at(-1)].at;
      const some = Math.hypot(ax - ex, az - ez) < 4 ? spare : spare * 0.2;
      const start = performance.now();
      while (waiting.length && performance.now() - start < some) {
        const { first, many } = openings[waiting.pop()];
        for (let k = 0; k < many; k += 1) press.letter(first + 1 + k);
        set += 1;
      }
      press.sent();
      return true;
    },
  };
}

function sheetOf(size) {
  const made = new THREE.WebGLRenderTarget(size.x, size.y, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
  made.texture.anisotropy = LOW ? 2 : 8;
  return made;
}
// Every opening seen square on, painted side by side: its colours as their square roots, and how far in it
// is as alpha. Gives paint(renderer, target, from, many, finer) for some of them: all at once when they are
// first seen, one look to a texel, and again a few a frame once their books are lettered, four looks to each.
function painter(openings, uniforms) {
  const { x: W, y: H } = uniforms.bkFarSize.value;
  const kept = { position: [], spot: [], row: [] };
  openings.forEach(({ w, h, px, py, pw, ph }, k) => {
    for (const [s, u] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const [a, b] = [s ? pw + 1 : -1, u ? ph + 1 : -1];                // a texel over each edge, so nothing dark is mixed in there
      kept.position.push(((px + a) / W) * 2 - 1, ((py + b) / H) * 2 - 1, 0);
      kept.spot.push((a / pw) * w, (b / ph) * h, w, h);
      kept.row.push(k);
    }
  });
  const shape = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['spot', 4], ['row', 1]]) shape.setAttribute(name, new THREE.Float32BufferAttribute(kept[name], size));
  const finer = { value: 0 };
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, bkFar: { value: null }, bkFiner: finer }, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
    vertexShader: 'attribute vec4 spot; attribute float row; varying vec4 vSpot; varying float vRow; void main() { vSpot = spot; vRow = row; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: `varying vec4 vSpot; varying float vRow; uniform float bkTexel; uniform float bkFiner;
${PAINT}${SHELF}
void main() {
  vec3 sum = vec3( 0.0 );
  float deep = 0.0;
  vec2 dx = vec2( bkTexel * 0.6, 0.0 ), dy = vec2( 0.0, bkTexel * 0.6 );
  int looks = bkFiner > 0.5 ? 4 : 1;
  for ( int i = 0; i < looks; i ++ ) {
    vec2 at = clamp( vSpot.xy + ( looks == 1 ? vec2( 0.0 ) : vec2( float( i & 1 ), float( i >> 1 ) ) - 0.5 ) * bkTexel * 0.5, vec2( 0.0005 ), vSpot.zw - 0.0005 );
    BkHit k = bkLook( at, vec2( 0.0 ), vSpot.zw, int( vRow + 0.5 ), dx, dy, true );
    sum += ( k.skin + k.gilt * vec3( 0.1, 0.055, 0.015 ) ) * k.shade;
    deep += k.deep;
  }
  sum /= float( looks );
  gl_FragColor = vec4( sqrt( clamp( sum, 0.0, 1.0 ) ), deep / float( looks ) / BK_DEEP );
}`,
  });
  const scene = new THREE.Scene(), eye = new THREE.Camera();
  const mesh = new THREE.Mesh(shape, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    paint(renderer, target, from, many, fine) {
      shape.setDrawRange(from * 6, many * 6);
      finer.value = fine ? 1 : 0;
      const was = { target: renderer.getRenderTarget(), auto: renderer.autoClear, shadow: renderer.shadowMap.autoUpdate, xr: renderer.xr.enabled };
      renderer.xr.enabled = false;
      renderer.shadowMap.autoUpdate = false;
      renderer.autoClear = !fine;
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.setRenderTarget(was.target);
      renderer.autoClear = was.auto;
      renderer.shadowMap.autoUpdate = was.shadow;
      renderer.xr.enabled = was.xr;
    },
    done() { shape.dispose(); material.dispose(); },
  };
}

const WALL_VERTEX = [`
attribute vec4 bkSpot;
attribute vec3 bkCase;
varying vec4 vSpot;
varying vec3 vCase;
varying vec3 vEyeAt;
varying vec3 vAcross;
varying vec3 vUp;
varying vec3 vOut;`, `
vSpot = bkSpot;
vCase = bkCase;
vOut = normalize( mat3( modelMatrix ) * normal );
vUp = normalize( mat3( modelMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
vAcross = cross( vUp, vOut );
vec3 bkTo = cameraPosition - ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vEyeAt = vec3( dot( bkTo, vAcross ), dot( bkTo, vUp ), dot( bkTo, vOut ) );`];
const WALL = {
  common: `
varying vec4 vSpot;
varying vec3 vCase;
varying vec3 vEyeAt;
varying vec3 vAcross;
varying vec3 vUp;
varying vec3 vOut;
uniform sampler2D bkFar;
uniform vec2 bkFarSize;
uniform float bkTexel;
vec3 bkFace;
vec3 bkLit;
float bkGilt;
float bkRough;
${PAINT}${SHELF}`,
  map_fragment: `
{
  vec2 at = clamp( vSpot.xy, vec2( 0.0003 ), vSpot.zw - 0.0003 ), size = vSpot.zw;
  vec2 dx = dFdx( vSpot.xy ), dy = dFdy( vSpot.xy );
  vec2 slide = - vEyeAt.xy / max( vEyeAt.z, 0.03 );
  // Seen aslant, a pixel is long one way only: what counts is how much of the shelf it covers.
  float px = sqrt( length( dx ) * length( dy ) );
  float far = smoothstep( 0.72, 0.92, px / ( bkTexel * ( 1.0 + 0.8 * min( length( slide ), 1.6 ) ) ) );
  vec3 skin = vec3( 0.0 );
  vec3 face = vec3( 0.0, 0.0, 1.0 );
  bkGilt = 0.0;
  bkRough = 0.6;
  if ( far < 1.0 ) {
    BkHit k = bkLook( at, slide, size, int( vCase.x + 0.5 ), dx, dy, true );
    skin = k.skin * k.shade;
    bkGilt = k.gilt * k.shade * ( 1.0 - far );
    bkRough = k.rough;
    face = k.face;
  }
  if ( far > 0.0 ) {
    // Off the sheet, the eye's line followed in until it is as deep as what is painted there.
    vec2 by = 1.0 / ( bkTexel * bkFarSize ), from = vCase.yz / bkFarSize;
    vec2 left = vec2( slide.x > 0.0 ? size.x - at.x : at.x, slide.y > 0.0 ? size.y - at.y : at.y ) / max( abs( slide ), vec2( 1e-4 ) );
    float most = min( 0.12, min( left.x, left.y ) );
    vec2 gx = dx * by, gy = dy * by;
    float was = 0.0, t = most;
    // As many steps as what is met could shift by pixels, each a cheap look; only the last is a good one.
    float steps = floor( clamp( most * length( slide ) / max( 0.012, px * 1.6 ), 1.0, 9.0 ) );
    float lod = max( 0.0, log2( px / bkTexel ) );
    vec4 seen = vec4( 0.0 );
    for ( int i = 1; i <= 9; i ++ ) {
      float s = float( i ) / steps;
      if ( s > 1.001 ) break;
      t = most * s;
      seen.a = textureLod( bkFar, from + ( at + slide * t ) * by, lod ).a;
      if ( t >= seen.a * BK_DEEP ) break;
      was = t;
    }
    float mid = ( was + t ) * 0.5;
    seen = textureGrad( bkFar, from + ( at + slide * mid ) * by, gx, gy );
    vec3 off = seen.rgb * seen.rgb * ( 1.0 - 0.35 * smoothstep( 0.008, 0.03, mid - seen.a * BK_DEEP ) );
    skin = mix( skin, off, far );
    face = normalize( mix( face, vec3( 0.0, 0.0, 1.0 ), far ) );
    bkRough = mix( bkRough, 0.75, far );
  }
  diffuseColor.rgb *= skin;
  bkLit = skin * 0.8 + bkGilt * vec3( 0.9, 0.52, 0.16 );
  bkFace = normalize( vAcross * face.x + vUp * face.y + vOut * face.z );
}`,
  roughnessmap_fragment: 'roughnessFactor = mix( roughnessFactor * clamp( bkRough * 1.5, 0.45, 1.1 ), 0.34, bkGilt );',
  normal_fragment_maps: 'normal = normalize( ( viewMatrix * vec4( bkFace, 0.0 ) ).xyz );',
  emissivemap_fragment: 'totalEmissiveRadiance *= bkLit;',
};
