// What the squash court's great faces are made of, near to: lime plaster off a trowel, limewashed over and
// over, crazed, flaking where the damp is, and marked by the ball; quartered oak, boards laid and nailed,
// and glazed brick no two of which lie quite level. Pictures to tile, and the shader that lays the plaster's.
import { THREE, canvasTex, tiling, scatter } from './kit.js';
import { TAU } from '../../kit.js';

const ink = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
// A picture of numbers, not colours, that tiles.
const numbers = (w, h, draw) => {
  const texture = canvasTex(w, h, draw);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
};
// The same, laid out 1024 across and kept at three quarters of it: 2 mm of wall to the dot.
const fine = (draw) => numbers(768, 768, (pen) => { pen.scale(0.75, 0.75); draw(pen, 1024, 1024); });
// Something drawn at (x, y) within r of it, and again over the edges it crosses.
const round = (pen, w, h, x, y, r, draw) => {
  for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) {
    if (x + dx < -r || x + dx > w + r || y + dy < -r || y + dy > h + r) continue;
    pen.save(); pen.translate(x + dx, y + dy); draw(); pen.restore(); }
};

///////////////
// Plaster
///////////////

const MARKS = 1.5, SKIN = 2.2, HIGH = 1.1;            // how many metres each picture spans

// What balls and rackets leave: red how dark a smudge is, blue how bare a scrape; green its rank, from the first
// to be there (0) to the last (1), so that a place much played on shows them all and a quiet one few.
const marksPicture = () => fine((pen, w, h) => {
  const r = (k) => scatter(k * 1.713 + 3);
  pen.fillStyle = 'rgb(0,255,0)';
  pen.fillRect(0, 0, w, h);
  pen.lineCap = 'round';
  for (let k = 0; k < 420; k += 1) {
    const rank = Math.round(20 + 225 * r(k * 5.1)), dark = 110 + 145 * r(k * 3.3), long = 8 + 17 * r(k * 7.7) ** 2.2, wide = 6 + 7 * r(k * 2.9), n = 15 + Math.round(9 * r(k * 9.7)), a = r(k * 4.9) * TAU;
    round(pen, w, h, r(k * 11.3) * w, r(k * 13.9) * h, 40, () => {
      pen.rotate(a);
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, ink(dark * 0.75, rank, 0, 0.75));
      g.addColorStop(0.7, ink(dark * 0.6, rank, 0, 0.55));
      g.addColorStop(1, ink(0, rank, 0, 0));
      pen.save();
      pen.scale(long * 0.62, wide * 0.95);
      pen.fillStyle = g;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
      // Rubber dragged over a grained wall: short streaks side by side, thickest where it struck.
      for (let j = 0; j < n; j += 1) {
        const v = (r(k * 31 + j * 1.9) - 0.5) * 2, u = (r(k * 17 + j * 3.1) - 0.5) * long, l = (0.3 + 0.7 * r(k + j * 7.3)) * long * Math.sqrt(1 - v * v * 0.9);
        pen.strokeStyle = ink(dark, rank, 0, 0.3 + 0.6 * r(k * 3 + j));
        pen.lineWidth = 0.9 + 1.7 * r(k * 7 + j * 5);
        pen.beginPath();
        pen.moveTo(u - l / 2, v * wide);
        pen.lineTo(u + l / 2, v * wide + (r(j + k) - 0.5) * 1.6);
        pen.stroke();
      }
    });
  }
  for (let k = 0; k < 60; k += 1) {
    const rank = Math.round(40 + 210 * r(k * 6.1 + 2)), long = 30 + 110 * r(k * 8.3) ** 2, a = r(k * 5.7 + 9) * TAU, bow = (r(k * 3.7) - 0.5) * long * 0.7;
    round(pen, w, h, r(k * 23.3 + 5) * w, r(k * 19.9 + 7) * h, 160, () => {
      pen.rotate(a);
      for (const [off, t] of [[0, 1.8], [2.4, 0.8]]) {
        pen.strokeStyle = ink(k % 3 ? 0 : 210, rank, k % 3 ? 235 : 0, 0.8);
        pen.lineWidth = t * (0.5 + r(k));
        pen.beginPath();
        pen.moveTo(0, off);
        pen.quadraticCurveTo(long / 2, bow + off, long, off * 1.4);
        pen.stroke();
      }
    });
  }
});

// Its skin: red its tone, green the rank at which the wash comes away there, blue the crazing.
const skinPicture = () => fine((pen, w, h) => {
  const r = (k) => scatter(k * 2.317 + 11);
  pen.fillStyle = 'rgb(128,255,0)';
  pen.fillRect(0, 0, w, h);
  pen.globalCompositeOperation = 'source-over';
  // The wash comes off in plates, a plate at a time out from where it began.
  for (let k = 0; k < 84; k += 1) {
    const x = r(k * 3.1) * w, y = r(k * 5.3) * h, s = 16 + 130 * r(k * 7.9) ** 2.4, first = 0.14 + 0.5 * r(k * 2.7);
    for (let ring = 5; ring >= 0; ring -= 1) round(pen, w, h, x, y, s * 1.7, () => {
      pen.fillStyle = 'rgb(128,' + Math.round(255 * Math.min(1, first + ring * 0.085)) + ',0)';
      pen.beginPath();
      const n = 40;
      for (let j = 0; j < n; j += 1) { const a = (j / n) * TAU, d = s * (0.22 + 0.17 * ring) * (0.92 + 0.3 * Math.sin(a * 2 + k * 1.7) + 0.2 * Math.sin(a * 3 + k * 2.9 + ring * 0.3) + 0.1 * Math.sin(a * 7 + k + ring) + 0.16 * (r(k * 41 + ring * 7 + j * 1.31) - 0.5)); pen.lineTo(Math.cos(a) * d * 1.15, Math.sin(a) * d); }
      pen.fill();
    });
  }
  // The brush, crossing itself; and the trowel's broad arcs. In red alone.
  pen.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 900; k += 1) {
    const long = 60 + 180 * r(k * 1.9), a = (k % 2 ? 0.2 : 1.4) + (r(k * 4.3) - 0.5) * 0.9;
    round(pen, w, h, r(k * 6.7) * w, r(k * 9.1) * h, 250, () => {
      pen.rotate(a);
      pen.strokeStyle = ink(255, 0, 0, 0.02 + 0.035 * r(k));
      pen.lineWidth = 1 + 7 * r(k * 3.9) ** 2;
      pen.beginPath();
      pen.moveTo(-long / 2, 0);
      pen.quadraticCurveTo(0, 14 * (r(k * 8.8) - 0.5), long / 2, 0);
      pen.stroke();
    });
  }
  pen.globalCompositeOperation = 'multiply';
  for (let k = 0; k < 420; k += 1) {
    const long = 50 + 200 * r(k * 2.3), a = r(k * 5.9) * TAU;
    round(pen, w, h, r(k * 7.1 + 1) * w, r(k * 8.3 + 2) * h, 250, () => {
      pen.rotate(a);
      pen.strokeStyle = ink(Math.round(196 + 50 * r(k)), 255, 255, 0.55);
      pen.lineWidth = 1 + 10 * r(k * 5.3) ** 2;
      pen.beginPath();
      pen.arc(0, long, long, -1.9, -1.2);
      pen.stroke();
    });
  }
  // Crazing: hair cracks from joint to joint of an uneven net. In blue alone.
  pen.globalCompositeOperation = 'lighter';
  const N = 9, at = (i, j) => { const [a, b] = [((i % N) + N) % N, ((j % N) + N) % N], k = a + b * N; return [((i + 0.1 + 0.8 * r(k * 3.7)) / N) * w, ((j + 0.1 + 0.8 * r(k * 5.9)) / N) * h]; };
  for (let j = -1; j <= N; j += 1) for (let i = -1; i <= N; i += 1) for (const [di, dj] of [[1, 0], [0, 1]]) {
    const key = (((i + N) % N) + ((j + N) % N) * N) * 2 + di;
    if (r(key * 7.3) < 0.36) continue;
    const [p, q] = [at(i, j), at(i + di, j + dj)];
    pen.strokeStyle = ink(0, 0, 255, 0.35 + 0.6 * r(key));
    pen.lineWidth = 0.8 + 0.9 * r(key * 1.7);
    pen.beginPath();
    pen.moveTo(...p);
    for (let s = 1; s < 9; s += 1) { const t = s / 9, wob = 13 * Math.sin(t * Math.PI); pen.lineTo(p[0] + (q[0] - p[0]) * t + (r(key * 13 + s) - 0.5) * wob, p[1] + (q[1] - p[1]) * t + (r(key * 17 + s) - 0.5) * wob); }
    pen.lineTo(...q);
    pen.stroke();
  }
  pen.globalCompositeOperation = 'source-over';
});

// Its face, as heights: the trowel's sweeps with the ridge each leaves at its edge, grit dragged, pinholes.
const highPicture = () => fine((pen, w, h) => {
  const r = (k) => scatter(k * 1.931 + 23);
  pen.fillStyle = 'rgb(128,128,128)';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 90; k += 1) {
    const s = 60 + 150 * r(k * 3.3);
    round(pen, w, h, r(k * 5.1) * w, r(k * 7.7) * h, s, () => {
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, s), v = k % 2 ? 176 : 84;
      g.addColorStop(0, ink(v, v, v, 0.4));
      g.addColorStop(1, ink(v, v, v, 0));
      pen.fillStyle = g;
      pen.fillRect(-s, -s, 2 * s, 2 * s);
    });
  }
  for (let k = 0; k < 60; k += 1) {
    const big = 260 + 420 * r(k * 4.7), from = r(k * 6.3) * TAU, sweep = 0.25 + 0.4 * r(k * 2.1);
    round(pen, w, h, r(k * 8.9) * w, r(k * 9.7) * h, big + 20, () => {
      for (const [off, v, t, a] of [[-34, 108, 60, 0.12], [-16, 116, 30, 0.14], [0, 158, 7, 0.3], [6, 112, 9, 0.24]]) {
        pen.strokeStyle = ink(v, v, v, a);
        pen.lineWidth = t;
        pen.beginPath();
        pen.arc(0, 0, big + off, from, from + sweep);
        pen.stroke();
      }
    });
  }
  for (let k = 0; k < 5200; k += 1) {
    const x = r(k * 1.37) * w, y = r(k * 2.71) * h, v = k % 5 ? 158 : 70, s = 0.8 + 1.7 * r(k * 3.9) ** 2;
    pen.fillStyle = ink(v, v, v, 0.35);
    pen.beginPath();
    pen.ellipse(x, y, s * 1.6, s, r(k) * 3, 0, TAU);
    pen.fill();
  }
  for (let k = 0; k < 70; k += 1) {                    // pinholes, each with its drag
    const x = r(k * 12.7) * w, y = r(k * 15.1) * h, s = 1.6 + 3.2 * r(k * 2.2) ** 2;
    pen.fillStyle = 'rgb(38,38,38)';
    pen.beginPath();
    pen.arc(x, y, s, 0, TAU);
    pen.fill();
    pen.strokeStyle = ink(150, 150, 150, 0.6);
    pen.lineWidth = 1.2;
    pen.beginPath();
    pen.arc(x, y, s + 1.2, 0.4, 2.9);
    pen.stroke();
  }
});

// Lays plaster on a material by where a point of it is in the room. `damp` how far the wash has come away there
// and `marks` how much the ball has been at it, both 0 to 1, in the shader's own words: `q` is the point on its
// wall in metres, `vInRoom` in the room, `skin2` slow clouds. Goes on before the lamps (kit.js), whose names it uses.
export function plasters() {
  const own = { marksTile: { value: marksPicture() }, skinTile: { value: skinPicture() }, highTile: { value: highPicture() } };
  return {
    tiles: own,
    lay(material, { damp = '0.2 + 0.35 * smoothstep(0.52, 0.72, skin2.r)', marks = '0.0', coat = 'vec3(0.40, 0.27, 0.17)', deep = 0.0065 } = {}) {
      const was = material.onBeforeCompile, key = material.customProgramCacheKey?.() ?? '';
      material.onBeforeCompile = (shader, renderer) => {
        was?.call(material, shader, renderer);
        Object.assign(shader.uniforms, own);
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', `#include <common>\nuniform sampler2D marksTile;\nuniform sampler2D skinTile;\nuniform sampler2D highTile;\nvec2 wallAt;\nvec3 wallU;\nvec3 wallV;\nfloat wallBare;\nfloat wallHigh(vec2 q) { return texture2D(highTile, q / ${HIGH.toFixed(2)}).r + 0.6 * texture2D(highTile, q.yx / 2.63 + 0.31).r; }`)
          .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 face = abs(mat3(toRoom) * inverseTransformDirection(normalize(vNormal), viewMatrix));
  wallU = face.x > max(face.y, face.z) ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  wallV = face.y > max(face.x, face.z) ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  wallAt = vec2(dot(vInRoom, wallU), dot(vInRoom, wallV));
  vec2 q = wallAt;
  vec3 skin = texture2D(skinTile, q / ${SKIN.toFixed(2)}).rgb;
  vec3 skin2 = texture2D(skinTile, q.yx / 6.3 + 0.37).rgb;
  float wet = clamp(${damp}, 0.0, 1.0);
  wallBare = smoothstep(skin.g - 0.012, skin.g + 0.012, wet);
  float over = smoothstep(-0.012, 0.012, wet - texture2D(skinTile, (q + vec2(0.0022, 0.0034)) / ${SKIN.toFixed(2)}).g);
  diffuseColor.rgb *= (0.68 + 0.64 * skin.r) * (0.36 + 1.28 * skin2.r);
  diffuseColor.rgb *= 1.0 - 0.6 * skin.b * smoothstep(0.42, 0.62, skin2.r) * (1.0 - wallBare);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${coat} * (0.7 + 0.6 * skin.r), wallBare * 0.82);
  // The lip of the wash: its shade on the coat below, its broken edge pale.
  diffuseColor.rgb *= 1.0 - 0.55 * max(wallBare - over, 0.0);
  diffuseColor.rgb += 0.16 * max(over - wallBare, 0.0);
  float played = (0.25 + 1.5 * smoothstep(0.36, 0.66, texture2D(skinTile, q / 3.7 + 0.13).r)) * clamp(${marks}, 0.0, 0.98);
  if (played > 0.001) {
    vec3 m1 = texture2D(marksTile, q / ${MARKS.toFixed(2)}).rgb, m2 = texture2D(marksTile, mat2(0.8, 0.6, -0.6, 0.8) * q / 1.17 + 0.41).rgb;
    float on1 = smoothstep(m1.g - 0.05, m1.g + 0.05, played), on2 = smoothstep(m2.g - 0.05, m2.g + 0.05, played);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.046, 0.05), 0.6 * max(m1.r * on1, m2.r * on2));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.4), 0.6 * max(m1.b * on1, m2.b * on2));
  }
}`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float e = 0.0014;
  float h = wallHigh(wallAt);
  vec2 rise = vec2(wallHigh(wallAt + vec2(e, 0.0)) - h, wallHigh(wallAt + vec2(0.0, e)) - h) * (${deep.toFixed(4)} / e) * (1.0 + 0.8 * wallBare);
  vec3 stood = mat3(toRoom) * inverseTransformDirection(normal, viewMatrix);
  stood = normalize(stood - rise.x * wallU - rise.y * wallV);
  normal = normalize((viewMatrix * vec4(stood * mat3(toRoom), 0.0)).xyz);
}`);
      };
      material.customProgramCacheKey = () => 'plaster ' + damp + marks + coat + deep + key;
      return material;
    },
  };
}

///////////////
// Wood
///////////////

// Quartered oak, its grain along the picture's height, 0.8 m by 1.6: open pores, the year's lines, the rays' pale flecks.
export const oakPicture = (plain) => canvasTex(plain ? 512 : 768, plain ? 1024 : 1536, (pen, W, H) => {
  const w = 1024, h = 2048, r = (k) => scatter(k * 1.577 + 7);
  pen.scale(W / w, H / h);
  pen.fillStyle = '#CDB595';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 34; k += 1) {
    const x = r(k * 3.9) * w, t = 20 + 90 * r(k * 2.3);
    for (const dx of [0, x + t > w ? -w : 0]) { pen.fillStyle = k % 2 ? ink(112, 74, 40, 0.1) : ink(244, 226, 196, 0.12); pen.fillRect(x + dx, 0, t, h); }
  }
  const drift = (k, y) => 9 * Math.sin((y / h) * TAU + k * 0.31) + 5 * Math.sin((y / h) * TAU * 2 + k * 0.17);
  // The years, close in some places and wide in others.
  let x = 0, n = 0;
  while (x < w) {
    pen.strokeStyle = ink(92, 56, 28, 0.08 + 0.2 * r(n * 2.9));
    pen.lineWidth = 0.8 + 1.8 * r(n * 4.1);
    pen.beginPath();
    for (let y = 0; y <= h; y += 64) pen.lineTo(x + drift(x * 0.02, y), y);
    pen.stroke();
    x += 5 + 17 * r(n * 5.7) * (0.6 + 0.6 * Math.sin(n * 0.21));
    n += 1;
  }
  // Pores: thousands of short dark lines, thickest along the years.
  for (let shade = 0; shade < 5; shade += 1) {
    pen.strokeStyle = ink(64 - shade * 5, 36, 16, 0.13 + 0.07 * shade);
    pen.lineWidth = 0.8 + 0.22 * shade;
    pen.beginPath();
    for (let k = shade; k < 11000; k += 5) {
      const px = r(k * 1.13) * w, y = r(k * 2.39) * h, l = 5 + 34 * r(k * 3.7) ** 2;
      pen.moveTo(px, y);
      pen.lineTo(px + (r(k) - 0.5) * 1.6, y + l);
    }
    pen.stroke();
  }
  for (let k = 0; k < 620; k += 1) {
    const l = 7 + 34 * r(k * 6.1) ** 2, t = 1.2 + 3 * r(k * 3.7);
    pen.save();
    pen.translate(r(k * 4.7) * w, r(k * 8.3) * h);
    pen.rotate(0.22 + 0.5 * (r(k * 2.1) - 0.5));
    pen.fillStyle = ink(246, 226, 190, 0.12 + 0.2 * r(k * 9.1));
    pen.beginPath();
    pen.ellipse(0, 0, l, t, 0, 0, TAU);
    pen.fill();
    pen.restore();
  }
});

// Boards laid and nailed, eight across 1.12 m, 2.24 m of their length, cut from `oak`: no two of one tree,
// a dark joint between them, their ends broken, two nails to a joist, and what shoes have done.
export const boardsPicture = (oak, plain) => canvasTex(plain ? 512 : 768, plain ? 1024 : 1536, (pen, W, H) => {
  const w = 1024, h = 2048, N = 8, s = w / N, r = (k) => scatter(k * 2.117 + 5);
  pen.scale(W / w, H / h);
  const { image } = oak, [iw, ih] = [image.width, image.height];
  for (let i = 0; i < N; i += 1) {
    const end = Math.round((0.12 + 0.76 * r(i * 7.3)) * 5) / 5 * h * 0.9 + 60;
    for (const [y0, y1, k] of [[0, end, i], [end, h, i + 40]]) {
      // Past the picture's foot the board runs on from its head.
      const from = k === i ? i + 40 : k;
      const sx = r(from * 3.1) * iw * 0.8, tall = y1 - y0, sy = r(from * 5.7) * ih * 0.2;
      pen.drawImage(image, sx, sy, iw * 0.14, ih * 0.62, i * s, y0, s, tall);
      const t = r(from * 9.1);
      pen.fillStyle = t > 0.5 ? ink(58, 30, 12, 0.42 * (t - 0.5) * 2) : ink(240, 214, 172, 0.34 * (0.5 - t) * 2);
      pen.fillRect(i * s, y0, s, tall);
    }
    // Trodden pale along its middle, the dirt gathered at its edges.
    const g = pen.createLinearGradient(i * s, 0, (i + 1) * s, 0);
    for (const [at, a] of [[0, 0.55], [0.07, 0.16], [0.3, 0], [0.7, 0], [0.93, 0.16], [1, 0.55]]) g.addColorStop(at, ink(34, 18, 8, a));
    pen.fillStyle = g;
    pen.fillRect(i * s, 0, s, h);
    pen.fillStyle = ink(18, 9, 4, 0.95);
    pen.fillRect(i * s - 1.6, 0, 3.2, h);
    pen.fillRect(i * s, end - 1.3, s, 2.6);
    pen.fillStyle = ink(250, 226, 184, 0.32);
    pen.fillRect(i * s + 2, 0, 1.3, h);
    pen.fillRect(i * s, end + 1.5, s, 1.1);
    for (const y of [end - 13, end + 13, 210, 620, 1030, 1440, 1850]) for (const u of [0.2, 0.8]) {
      if (Math.abs(y - end) > 13 && Math.abs(y - end) < 70) continue;
      const x = (i + u) * s + (r(i * 3 + y) - 0.5) * 6;
      pen.fillStyle = ink(24, 14, 8, 0.85);
      pen.beginPath();
      pen.arc(x, y, 3.4, 0, TAU);
      pen.fill();
      pen.fillStyle = ink(150, 120, 88, 0.55);
      pen.beginPath();
      pen.arc(x - 0.8, y - 0.8, 1.5, 0, TAU);
      pen.fill();
      pen.fillStyle = ink(30, 16, 8, 0.12);             // rust run into the wood
      pen.beginPath();
      pen.ellipse(x, y + 6, 4, 15, 0, 0, TAU);
      pen.fill();
    }
  }
  for (let k = 0; k < 130; k += 1) {
    const x = r(k * 3.7) * w, y = r(k * 5.9) * h, a = r(k * 2.7) * TAU;
    pen.strokeStyle = k % 3 ? ink(250, 230, 196, 0.1 + 0.16 * r(k)) : ink(24, 12, 6, 0.12 + 0.2 * r(k));
    pen.lineWidth = 0.8 + 1.8 * r(k * 8) ** 2;
    pen.beginPath();
    pen.arc(x, y, 30 + 200 * r(k * 6.7), a, a + 0.1 + 0.3 * r(k * 4.3));
    pen.stroke();
  }
});

// Strip maple, a strip every 57 mm, end joints broken, 2.28 m square.
export const mapleStrips = 40;
export const maplePicture = (plain) => canvasTex(plain ? 1024 : 1280, plain ? 1024 : 1280, (pen, W) => {
  const w = 1600, h = 1600, s = w / mapleStrips, r = (k) => scatter(k * 1.193 + 2);
  pen.scale(W / w, W / w);
  for (let i = 0; i < mapleStrips; i += 1) {
    let y = -r(i * 3.3) * 480;
    while (y < h) {
      const long = 200 + r(i * 7.1 + y) * 420, t = r(i * 11.3 + y * 0.7);
      pen.fillStyle = 'hsl(' + (32 + t * 8) + ',' + (26 + r(i + y) * 14) + '%,' + (50 + r(i * 5.1 + y) * 17) + '%)';
      pen.fillRect(i * s, y, s, long);
      pen.save();
      pen.beginPath();
      pen.rect(i * s, y, s, long);
      pen.clip();
      const heart = r(i * 13 + y * 0.3) > 0.66;
      for (let k = 0; k < (heart ? 7 : 11); k += 1) {
        const gx = i * s + r(i * 17 + k * 3 + y) * s;
        pen.strokeStyle = k % 3 ? ink(96, 56, 26, 0.13 + 0.12 * r(k + i)) : ink(255, 232, 186, 0.2);
        pen.lineWidth = 0.7 + r(k * 5 + i) * 1.5;
        pen.beginPath();
        if (heart) { const c = (i + 0.5) * s, d = 3 + k * 2.6, y1 = y + long * (0.2 + 0.09 * k); pen.moveTo(c - d - 3, y + long); pen.quadraticCurveTo(c - d, y1, c, y1 - 26); pen.quadraticCurveTo(c + d, y1, c + d + 3, y + long); }
        else { pen.moveTo(gx, y); pen.bezierCurveTo(gx + (r(k * 9 + i) - 0.5) * 11, y + long * 0.3, gx + (r(k * 5 + i) - 0.5) * 11, y + long * 0.7, gx, y + long); }
        pen.stroke();
      }
      // Bird's eyes in one strip or another.
      if (r(i * 23 + y) > 0.86) for (let k = 0; k < 16; k += 1) { pen.fillStyle = ink(104, 58, 24, 0.4); pen.beginPath(); pen.ellipse(i * s + r(k * 3 + i) * s, y + r(k * 7 + i) * long, 1.7, 2.6, 0, 0, TAU); pen.fill(); }
      pen.restore();
      pen.fillStyle = ink(38, 18, 6, 0.85);
      pen.fillRect(i * s, y + long - 1.4, s, 1.8);
      y += long;
    }
    pen.fillStyle = ink(38, 18, 6, 0.7);
    pen.fillRect(i * s - 0.9, 0, 1.8, h);
    pen.fillStyle = ink(255, 232, 190, 0.2);
    pen.fillRect(i * s + 1.2, 0, 1.1, h);
  }
  // Black off the soles of shoes, turned on the ball of the foot.
  for (let k = 0; k < 74; k += 1) {
    const x = r(k * 3.7 + 5) * w, y = r(k * 5.9 + 6) * h, big = 16 + r(k * 8) * 90;
    for (let j = 0; j < 5; j += 1) {
      pen.strokeStyle = ink(24, 16, 12, (0.08 + 0.22 * r(k * 2.1)) * (1 - j * 0.14));
      pen.lineWidth = 0.8 + 1.7 * r(k + j);
      pen.beginPath();
      pen.arc(x, y, big + j * 2.1, k + 0.05 * j, k + 0.2 + 0.4 * r(k * 4) - 0.03 * j);
      pen.stroke();
    }
  }
});

///////////////
// Glazed brick
///////////////

// Bottle-green brick, 0.92 m square, in a pale old joint; `tall` the same as heights, each brick tipped its own way.
export const brickPicture = (tall = false, plain = false) => {
  const N = plain ? 512 : 768;
  const draw = (pen) => {
    const w = 1024, h = 1024, bw = w / 4, bh = h / 12, r = (k) => scatter(k * 1.871 + 13);
    pen.scale(N / w, N / h);
    pen.fillStyle = tall ? '#202020' : '#6E6852';
    pen.fillRect(0, 0, w, h);
    if (!tall) for (let k = 0; k < 2400; k += 1) { pen.fillStyle = k % 2 ? ink(40, 34, 22, 0.3) : ink(150, 140, 112, 0.3); pen.fillRect(r(k * 1.3) * w, r(k * 2.9) * h, 2.4, 2.4); }
    for (let row = 0; row < 12; row += 1) for (let col = -1; col < 5; col += 1) {
      const n = ((col + 4) % 4) + row * 4 + (row % 2) * 60, x = col * bw + (row % 2 ? bw / 2 : 0) + 2.6, y = row * bh + 2.6, a = bw - 5.2, b = bh - 5.2;
      pen.save();
      pen.beginPath();
      if (pen.roundRect) pen.roundRect(x, y, a, b, 7); else pen.rect(x, y, a, b);
      pen.clip();
      if (tall) {
        // Tipped, a little bellied, and rounded off at its edges.
        const lean = (r(n * 3.7) - 0.5) * 54, nod = (r(n * 6.1) - 0.5) * 44;
        const g = pen.createLinearGradient(x, y, x + a, y);
        g.addColorStop(0, 'rgb(' + [190 - lean, 190 - lean, 190 - lean].map(Math.round) + ')');
        g.addColorStop(1, 'rgb(' + [190 + lean, 190 + lean, 190 + lean].map(Math.round) + ')');
        pen.fillStyle = g;
        pen.fillRect(x, y, a, b);
        const v = pen.createLinearGradient(0, y, 0, y + b);
        v.addColorStop(0, nod > 0 ? ink(255, 255, 255, nod / 130) : ink(0, 0, 0, -nod / 130));
        v.addColorStop(1, nod > 0 ? ink(0, 0, 0, nod / 130) : ink(255, 255, 255, -nod / 130));
        pen.fillStyle = v;
        pen.fillRect(x, y, a, b);
        for (let k = 0; k < 7; k += 1) { pen.strokeStyle = ink(24, 24, 24, 0.2); pen.lineWidth = 15 - k * 2; pen.beginPath(); if (pen.roundRect) pen.roundRect(x, y, a, b, 7); else pen.rect(x, y, a, b); pen.stroke(); }
        for (let k = 0; k < 5; k += 1) { const d = 20 + 36 * r(n * 9 + k), cx = x + r(n * 7 + k) * a, cy = y + r(n * 5 + k) * b, q = pen.createRadialGradient(cx, cy, 0, cx, cy, d); q.addColorStop(0, k % 2 ? ink(230, 230, 230, 0.3) : ink(120, 120, 120, 0.3)); q.addColorStop(1, ink(180, 180, 180, 0)); pen.fillStyle = q; pen.fillRect(x, y, a, b); }
      } else {
        const odd = r(n * 17.3), hue = 150 + 26 * r(n * 5.1), rich = 34 + 20 * r(n), light = odd > 0.93 ? 27 : 13 + 9 * r(n * 3.3);
        const g = pen.createLinearGradient(0, y, 0, y + b);
        for (const [at, d] of [[0, 11], [0.1, 3], [0.7, 0], [1, -5]]) g.addColorStop(at, 'hsl(' + hue + ',' + rich + '%,' + (light + d) + '%)');
        pen.fillStyle = g;
        pen.fillRect(x, y, a, b);
        // The glaze pools dark, breaks pale over the edges, and is crazed.
        for (let j = 0; j < 7; j += 1) { const cx = x + r(n * 7 + j) * a, cy = y + r(n * 11 + j) * b, d = 14 + 42 * r(j + n), q = pen.createRadialGradient(cx, cy, 0, cx, cy, d); q.addColorStop(0, j % 2 ? ink(4, 16, 12, 0.34) : ink(120, 190, 140, 0.13)); q.addColorStop(1, ink(10, 24, 16, 0)); pen.fillStyle = q; pen.fillRect(x, y, a, b); }
        pen.strokeStyle = ink(176, 206, 160, 0.2);
        pen.lineWidth = 3;
        pen.strokeRect(x + 1, y + 1, a - 2, b - 2);
        if (odd < 0.4) { pen.strokeStyle = ink(8, 20, 14, 0.34); pen.lineWidth = 0.8; for (let j = 0; j < 7; j += 1) { pen.beginPath(); let [cx, cy] = [x + r(n + j * 3) * a, y]; pen.moveTo(cx, cy); while (cy < y + b) { cx += (r(cx + j) - 0.5) * 34; cy += 12; pen.lineTo(cx, cy); } pen.stroke(); } }
        // A corner struck off one or two, down to the biscuit.
        if (odd > 0.965) { pen.fillStyle = ink(170, 142, 100, 0.95); pen.beginPath(); const [cx, cy] = [x + (r(n) > 0.5 ? a : 0), y + (r(n * 2) > 0.5 ? b : 0)]; for (let j = 0; j < 9; j += 1) { const t = (j / 9) * TAU, d = 9 + 8 * r(n + j * 5); pen.lineTo(cx + Math.cos(t) * d * 1.3, cy + Math.sin(t) * d); } pen.fill(); }
      }
      pen.restore();
    }
  };
  return tiling(tall ? numbers(N, N, draw) : canvasTex(N, N, draw), 0.92);
};
