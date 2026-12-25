// The six segments of a key that puts time in order, scattered about the ship and each passing for some
// ordinary thing. With a sonic in the hand the thing gives itself away, a cold glint in it that was not
// there before; worked with the sonic it lets its crystal go, which is off at once to its cradle in the
// library's round room (keytotime.js). The thing itself is none the worse.
import { THREE, carry, halo, clockwork, sounds, keep, ease, bump, hash } from './craft.js';

export const SEGMENTS = 6;
export const freed = () => new Set(keep('segments') ?? []);
let known = null;
export const freedNow = () => (known ??= freed());
export function free(k) {
  freedNow().add(k);
  keep('segments', [...freedNow()]);
}
export function unfree() {
  freedNow().clear();
  keep('segments', []);
}

export const crystal = () => carry(new THREE.MeshStandardMaterial({ color: '#BFE6FF', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.72, flatShading: true, emissive: '#3E86C8', emissiveIntensity: 0.5, side: THREE.DoubleSide }), 2.2);

// The cube of side 1 about its middle, cleft in six: segment k is one of its faces drawn in to a point a
// little off the middle, its face left as it was cut, uneven.
export function segmentShape(k) {
  const heart = [0.06, -0.04, 0.05];
  const [axis, sign] = [k >> 1, k % 2 ? 1 : -1];
  const [i, j] = [0, 1, 2].filter((n) => n !== axis);
  const at = (a, b, up = 0.5) => { const p = [0, 0, 0]; p[axis] = sign * up; p[i] = a; p[j] = b; return p; };
  const n = 3;
  const grid = [];
  for (let u = 0; u <= n; u += 1) for (let v = 0; v <= n; v += 1) {
    const edge = u === 0 || v === 0 || u === n || v === n;
    const [a, b] = [u / n - 0.5, v / n - 0.5];
    grid.push(at(a + (edge ? 0 : 0.12 * (hash(k * 7 + u * 3 + v) - 0.5)), b + (edge ? 0 : 0.12 * (hash(k * 5 + u + v * 3) - 0.5)), edge ? 0.5 : 0.5 - 0.09 * hash(k * 11 + u * 5 + v * 2)));
  }
  const position = [];
  const face = (a, b, c) => { const m = [0, 1, 2].map((d) => (a[d] + b[d] + c[d]) / 3 - heart[d]); const e = [0, 1, 2].map((d) => b[d] - a[d]); const f = [0, 1, 2].map((d) => c[d] - a[d]); const x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; position.push(...(x[0] * m[0] + x[1] * m[1] + x[2] * m[2] > 0 ? [...a, ...b, ...c] : [...a, ...c, ...b])); };
  for (let u = 0; u < n; u += 1) for (let v = 0; v < n; v += 1) {
    const [a, b, c, d] = [grid[u * (n + 1) + v], grid[(u + 1) * (n + 1) + v], grid[u * (n + 1) + v + 1], grid[(u + 1) * (n + 1) + v + 1]];
    if ((u + v + k) % 2) { face(a, b, c); face(b, d, c); } else { face(a, b, d); face(a, d, c); }
  }
  for (let u = 0; u < n; u += 1) {
    face(grid[u * (n + 1)], grid[(u + 1) * (n + 1)], heart);
    face(grid[u * (n + 1) + n], grid[(u + 1) * (n + 1) + n], heart);
    face(grid[u], grid[u + 1], heart);
    face(grid[n * (n + 1) + u], grid[n * (n + 1) + u + 1], heart);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

// Segment k hidden in a find. `parent` is the find's group and `at` where in it the crystal shows. In the
// find's click: `if (hidden.click(ctx)) return;` before anything else; in its frame: `hidden.frame(t, dt, ctx)`.
export function hide(k, parent, at) {
  const play = clockwork();
  let piece = null;
  const glint = halo(parent, '#A8DCFF', 0.05, at, 0);
  return {
    click(ctx) {
      if (!ctx.sonic || freedNow().has(k)) return false;
      if (play.busy) return true;
      free(k);
      piece ??= new THREE.Mesh(segmentShape(k), crystal());
      parent.add(piece);
      sounds.tune([0, 7, 14, 19, 26], 0.09, 932, { of: 'glass', level: 0.05, len: 1.8 });
      sounds.tone(466, { at: 0.5, to: 1864, len: 1.6, level: 0.03, attack: 0.6, vib: [7, 12] });
      play.go(2.6, (p) => {
        const up = ease(Math.min(1, p / 0.55));
        piece.position.set(at[0], at[1] + up * 0.16, at[2]);
        piece.rotation.set(p * 3, p * 7, p * 2);
        piece.scale.setScalar(Math.max(1e-4, 0.045 * up * (p > 0.8 ? 1 - ease((p - 0.8) / 0.2) : 1)));
        glint.position.copy(piece.position);
        glint.scale.setScalar(0.08 + 0.5 * bump((p - 0.62) / 0.38));
        glint.material.opacity = 0.7 * ease(Math.min(1, p * 4)) * (p < 1 ? 1 : 0);
        if (p === 1) { parent.remove(piece); ctx.tell('segment', k); ctx.say?.('That was never what it looked like. Something in the library is a piece less empty'); }
      });
      return true;
    },
    frame(t, dt, ctx) {
      play.tick(t);
      if (play.busy) return;
      glint.position.set(...at);
      glint.scale.setScalar(0.05);
      glint.material.opacity = ctx.sonic && !freedNow().has(k) ? 0.3 + 0.25 * Math.sin(t * 5 + k) : 0;
    },
    get busy() { return play.busy; },
  };
}
