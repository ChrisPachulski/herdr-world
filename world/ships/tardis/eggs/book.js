// A book that opens: two boards and a round back, a block of pages that sinks into the fold, a page on
// either side, and a leaf that curls as it is turned. Shut, it lies on its back board, its face up,
// its back toward -x. page(i, pen, w, h) draws page i: 0 the left of the first opening, 1 its right.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { MM, clamp, hash, join, lerp, sheet, slab, smooth, bend } from './kit.js';

const BOARD = 2.4 * MM;
const OVER = 3 * MM;                                // how far the boards stand out past the pages
const NU = 22, NV = 4;

export function book(f, { w, h, thick, face, back = face, pages, page, size = [640, 880], ink = '#E8DCC0' }) {
  const T = thick + 2 * BOARD;
  const x0 = -w / 2;
  const [pw, ph] = [w - OVER, h - 2 * OVER];
  const b = { open: 0, at: 0, spreads: Math.ceil(pages / 2), turning: false, T, w, h };
  const share = () => 0.06 + 0.88 * (b.at / Math.max(1, b.spreads - 1));   // of the pages, how many lie to the left
  // How high the pages stand, x in from the fold, on a side t thick.
  const rise = (x, t) => t * (1 - 0.94 * Math.exp(-x / (6.5 * MM))) + 0.6 * MM * Math.exp(-(((x - 22 * MM) / (14 * MM)) ** 2)) * Math.min(1, t / (6 * MM));

  const edges = canvasTex(64, 256, (pen, cw, ch) => {
    pen.fillStyle = '#FFFFFF';
    pen.fillRect(0, 0, cw, ch);
    for (let k = 0; k < 90; k += 1) { pen.fillStyle = 'rgba(70,46,20,' + (0.1 + 0.4 * hash(k * 3.1)).toFixed(2) + ')'; pen.fillRect(0, hash(k * 1.7) * ch, cw, 0.8 + 1.4 * hash(k)); }
  });
  const cut = f.finish({ ink, map: edges, rough: 0.9, worn: 0.5, dirt: '#7A5A34', soft: 0.4, side: THREE.DoubleSide });
  const sides = (t, y) => join([
    [sheet((u, v) => [u * pw, y(v * rise(u * pw, t)), ph / 2], NU, 1)], [sheet((u, v) => [u * pw, y(v * rise(u * pw, t)), -ph / 2], NU, 1)], [sheet((u, v) => [pw, y(v * rise(pw, t)), (0.5 - u) * ph], 1, 1)],
  ]);

  f.put(slab(w, h, BOARD, { round: 3 * MM, edge: 0.7 * MM }).rotateX(-Math.PI / 2), back, [0, BOARD / 2, 0]);
  const cover = new THREE.Group();
  cover.position.set(x0, T / 2, 0);
  f.body.add(cover);
  b.cover = cover;
  b.board = f.put(slab(w, h, BOARD, { round: 3 * MM, edge: 0.7 * MM }).rotateX(-Math.PI / 2), face, [w / 2, T / 2 - BOARD / 2, 0], [0, 0, 0], cover);
  // The back, rounded, with its raised bands.
  const spine = new THREE.Group();
  f.body.add(spine);
  f.put(sheet((u, v) => {
    const a = (u - 0.5) * Math.PI * 0.98;
    const band = [0.2, 0.4, 0.6, 0.8].reduce((sum, at) => sum + Math.exp(-(((v - at) / 0.012) ** 2)), 0) * 0.9 * MM;
    return [-Math.cos(a) * (4 * MM + band) - 0.4 * MM, Math.sin(-a) * T * 0.5 * -1, (0.5 - v) * h];
  }, 14, 60), back, [0, 0, 0], [0, 0, 0], spine);
  b.spine = spine;

  // Pages: what lies to the right, and in the cover's turn what lies to the left.
  const texture = () => canvasTex(...size, (pen, cw, ch) => { pen.fillStyle = ink; pen.fillRect(0, 0, cw, ch); });
  b.maps = { left: texture(), right: texture(), over: texture(), under: texture() };
  const leafOf = (map) => f.finish({ map, ink: '#D6CEC2', rough: 0.88, worn: 0.1, dirt: '#8A6A40', soft: 0.55 });
  const right = new THREE.Group();
  right.position.set(x0, BOARD, 0);
  f.body.add(right);
  const own = { right: null, left: null };
  const rightAt = (t) => (u, v) => [u * pw, rise(u * pw, t) + 0.12 * MM, (0.5 - v) * ph];
  const leftAt = (t) => (u, v) => [(1 - u) * pw, T / 2 - BOARD - rise((1 - u) * pw, t) - 0.12 * MM, (0.5 - v) * ph];
  const split = () => { const l = thick * share(); return [l, thick - l]; };
  let [tl, tr] = split();
  b.right = f.put(sheet(rightAt(tr), NU, NV), leafOf(b.maps.right), [0, 0, 0], [0, 0, 0], right);
  b.left = f.put(sheet(leftAt(tl), NU, NV), leafOf(b.maps.left), [0, 0, 0], [0, 0, 0], cover);
  own.right = f.put(sides(tr, (y) => y), cut, [0, 0, 0], [0, 0, 0], right);
  own.left = f.put(sides(tl, (y) => T / 2 - BOARD - y), cut, [0, 0, 0], [0, 0, 0], cover);
  b.rightPages = right;
  Object.defineProperty(b, 'high', { get: () => tr });   // how thick the pages to the right are now
  const stack = () => {
    [tl, tr] = split();
    bend(b.right.geometry, rightAt(tr), NU, NV);
    bend(b.left.geometry, leftAt(tl), NU, NV);
    own.right.geometry.dispose();
    own.right.geometry = sides(tr, (y) => y);
    own.left.geometry.dispose();
    own.left.geometry = sides(tl, (y) => T / 2 - BOARD - y);
  };

  // The leaf in the air: p from lying on the right to lying on the left, its outer edge leading.
  const curl = (p) => {
    const xs = [0], ys = [0];
    for (let i = 1; i <= NU; i += 1) {
      const u = (i - 0.5) / NU;
      const a = Math.PI * smooth(clamp(p * 1.55 - 0.55 * (1 - u)));
      xs.push(xs[i - 1] + (Math.cos(a) * pw) / NU);
      ys.push(ys[i - 1] + (Math.sin(a) * pw) / NU);
    }
    return (u, v) => {
      const i = Math.round(u * NU);
      return [xs[i], ys[i] + lerp(rise(u * pw, tr), rise(u * pw, tl), p) + (0.3 + 0.9 * Math.sin(p * Math.PI)) * MM + 0.0016 * Math.sin(p * Math.PI) * Math.sin(v * 3 + 1), (0.5 - v) * ph];
    };
  };
  const over = f.put(sheet(curl(0), NU, NV), leafOf(b.maps.over), [0, 0, 0], [0, 0, 0], right);
  const under = f.put(sheet((u, v) => curl(0)(1 - u, v), NU, NV), leafOf(b.maps.under), [0, 0, 0], [0, 0, 0], right);
  over.visible = under.visible = false;
  const lift = (p) => { const at = curl(p); bend(over.geometry, at, NU, NV); bend(under.geometry, (u, v) => at(1 - u, v), NU, NV); };

  const draw = (map, i) => {
    const pen = map.image?.getContext?.('2d');
    if (!pen) return;
    pen.save();
    page(i, pen, ...size);
    // The shade in the fold.
    const inner = i % 2 ? 0 : size[0];
    const g = pen.createLinearGradient(inner, 0, i % 2 ? size[0] * 0.2 : size[0] * 0.8, 0);
    g.addColorStop(0, 'rgba(40,24,8,0.55)');
    g.addColorStop(0.35, 'rgba(40,24,8,0.14)');
    g.addColorStop(1, 'rgba(40,24,8,0)');
    pen.fillStyle = g;
    pen.fillRect(0, 0, ...size);
    pen.restore();
    map.needsUpdate = true;
  };
  b.draw = () => { draw(b.maps.left, b.at * 2); draw(b.maps.right, b.at * 2 + 1); };
  b.drawSide = (side) => draw(b.maps[side], b.at * 2 + (side === 'right' ? 1 : 0));
  // Swing the cover: 0 shut, 1 open flat, the pages to the left going with it.
  b.swing = (k) => {
    b.open = k;
    cover.rotation.z = k * Math.PI;
    spine.position.set(x0, lerp(T / 2, 4 * MM, clamp(k)), 0);
    spine.rotation.z = (k * Math.PI) / 2;
    b.left.visible = own.left.visible = true;
  };
  // Go to an opening at once, or turn one leaf toward it.
  b.jump = (n) => { b.at = clamp(n, 0, b.spreads - 1); stack(); b.draw(); };
  b.turn = (way, then) => {
    const to = b.at + way;
    if (b.turning || to < 0 || to >= b.spreads) return false;
    b.turning = true;
    const first = Math.min(b.at, to);
    draw(b.maps.over, first * 2 + 1);
    draw(b.maps.under, first * 2 + 2);
    if (way > 0) draw(b.maps.right, to * 2 + 1);
    else draw(b.maps.left, to * 2);
    lift(way > 0 ? 0 : 1);
    over.visible = under.visible = true;
    f.run('leaf', 0.85, (p) => lift(way > 0 ? p : 1 - p), { then: () => {
      b.at = to;
      stack();
      b.draw();
      over.visible = under.visible = false;
      b.turning = false;
      then?.();
    } });
    return true;
  };
  b.swing(0);
  return b;
}
