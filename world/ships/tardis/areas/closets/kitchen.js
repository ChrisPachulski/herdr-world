// The boot cupboard, behind its sonic door (kit.js has the room's coordinates): a low passage of boots
// that opens on a timbered hall, its racks full to the roof with nine hundred years of footwear. A
// stove lights it, rain runs down its great window and throws the leads' shadow over wet flags, a
// stair goes up to a balcony, a cobbler has gone for tea, and one boot is too big for any shelf.
import { THREE, std, basic, canvasTex, lighting, panel, tiling, shadows, shell, heap, scatter, FLOOR_UP } from './kit.js';
import { metal } from '../../worn.js';
import { TAU, disc, roundel } from '../../kit.js';
import { HALLS } from '../../plan.js';
import { MAKES, NOISE, shoes, tallOf } from './kitchen-boots.js';
import { furnish, turned } from './kitchen-things.js';

const W0 = -8, W1 = 2, D0 = 3, D1 = 14, RIDGE = -3;    // the hall: from W0 to W1 across, D0 to D1 in from the door
const EAVES = 5.5, SLOPE = 0.58;
const roofAt = (x) => EAVES + SLOPE * (5 - Math.abs(x - RIDGE));
const DECK = 2.9;                                     // the balcony's floor
const EDGE = -6.2, BACK = 12.1;                       // its edges, down the left wall and across the back
const STAIR = { x: 0.32, from: 5, to: 10.6, steps: 16 };
const PASSAGE = 2.36;                                 // the way in's low head
const STOVE = [-2.3, -8.9];
const OUT = [0.363, 0.932];                           // the way the stove's doors face
const FIRE = [STOVE[0] + OUT[0] * 0.6, 0.86, STOVE[1] + OUT[1] * 0.6];
const PANE = { x: RIDGE, half: 1.9, y0: 3.56, z: -13.96 };
const crown = (x) => 7.0 - 0.95 * Math.abs((x - PANE.x) / PANE.half) ** 2.4;   // the window's head
const GREAT = { x: -4.1, z: -6.1, turn: 0.5, size: 7 };
const CHANDELIER = [-2.4, 4.55, -6.1];
const PEG_LAMP = [-4.35, 2.36, -12.75], DOOR_LAMP = [-0.72, 1.96, -2.72], BENCH_LAMP = [-7.42, 1.45, -4.56], UPPER_LAMP = [-6.12, 4.72, -10.8];
const rgb = (r, g, b, a = 1) => 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
const mix = (a, b, t) => a + (b - a) * t;
const f = (n) => Number(n).toFixed(4);
const vec = (v) => 'vec3(' + v.map(f).join(', ') + ')';

///////////////
// Light
///////////////

// What the hall adds to the kit's lamps: what stands between a lamp and a place, the fire shining out
// of its doors alone, the window's own light laid over the floor with its leads and its running rain.
const HALL = NOISE + `
uniform float time;
uniform float flash;
uniform vec3 moon;
const vec3 MOON = ${vec([-0.187, 0.475, -0.86])};
float slab(vec3 p, vec3 way, float far, vec3 lo, vec3 hi) {
  vec3 inv = 1.0 / (way + vec3(1e-5));
  vec3 a = (lo - p) * inv, b = (hi - p) * inv, near = min(a, b), past = max(a, b);
  float t0 = max(max(near.x, near.y), max(near.z, 0.03)), t1 = min(min(past.x, past.y), min(past.z, far));
  return 1.0 - smoothstep(0.0, 0.08, t1 - t0);
}
float ball(vec3 p, vec3 way, float far, vec3 c, float r) {
  vec3 to = c - p;
  float t = dot(to, way);
  if (t < 0.02 || t > far) return 1.0;
  return smoothstep(r * 0.55, r * 1.3, length(to - way * t));
}
float decks(vec3 p, vec3 way, float far) {
  return slab(p, way, far, vec3(${f(W0)}, ${f(DECK - 0.3)}, ${f(-D1)}), vec3(${f(EDGE)}, ${f(DECK)}, ${f(-D0)})) * slab(p, way, far, vec3(${f(W0)}, ${f(DECK - 0.3)}, ${f(-D1)}), vec3(${f(W1)}, ${f(DECK)}, ${f(-BACK)}));
}
float greatBoot(vec3 p, vec3 way, float far) {
  return ball(p, way, far, ${vec([GREAT.x - 0.05, 1.35, GREAT.z - 0.1])}, 0.5) * ball(p, way, far, ${vec([GREAT.x + 0.42, 0.42, GREAT.z + 0.7])}, 0.45);
}
float through(int i, vec3 p, vec3 way, float far) {
  if (i == 0) return mix(0.24, 1.0, smoothstep(-0.25, 0.5, dot(-way, vec3(${f(OUT[0])}, 0.0, ${f(OUT[1])})))) * decks(p, way, far) * greatBoot(p, way, far);
  if (i == 1) return decks(p, way, far);
  if (i == 2) return -p.z < 3.0 ? 1.0 : smoothstep(2.6, 1.2, abs(p.x));
  if (i == 3) return decks(p, way, far) * greatBoot(p, way, far) * ball(p, way, far, ${vec([STOVE[0], 0.8, STOVE[1]])}, 0.62);
  return decks(p, way, far);
}
// How much of the window's light comes through at a point of its own face, x and y.
float lights(vec2 q, float blur) {
  float x = q.x - (${f(PANE.x)}), top = 7.0 - 0.95 * pow(abs(x) / ${f(PANE.half)}, 2.4);
  float in1 = smoothstep(-blur, blur, ${f(PANE.half)} - abs(x)) * smoothstep(-blur, blur, q.y - ${f(PANE.y0)}) * smoothstep(-blur, blur, top - q.y);
  float bar = abs(fract(x / 0.95 + 0.5) - 0.5) * 0.95, transom = min(abs(q.y - 4.72), abs(q.y - 5.9));
  float lead = abs(fract(x / 0.19 + 0.5) - 0.5) * 0.19, across = abs(fract((q.y - ${f(PANE.y0)}) / 0.232 + 0.5) - 0.5) * 0.232;
  float fine = smoothstep(0.0, 0.012 + blur * 0.6, lead) * smoothstep(0.0, 0.012 + blur * 0.6, across);
  return in1 * smoothstep(0.03, 0.05 + blur, bar) * smoothstep(0.02, 0.05 + blur, transom) * mix(1.0, fine, clamp(1.0 - blur * 5.0, 0.25, 1.0));
}
float moonlit(vec3 p) {
  float t = (${f(PANE.z)} - p.z) / MOON.z;
  if (t < 0.0) return 0.0;
  vec3 hit = p + MOON * t;
  float rain = 0.62 + 0.75 * bootNoise(vec3(hit.x * 7.0, hit.y * 2.2 + time * 0.9, time * 0.15)) * bootNoise(vec3(hit.x * 19.0, hit.y * 5.0 + time * 1.7, 3.0)) * 1.6;
  return lights(hit.xy, 0.012 + 0.011 * t) * rain * decks(p, MOON, t);
}
// Shade no wall's corner gives: under the balcony, down the passage, up in the roof.
float hollow(vec3 p) {
  float d = -p.z, k = 1.0;
  if (p.y < 2.76 && d > 3.0) k *= 1.0 - 0.38 * max(smoothstep(-5.7, -7.3, p.x), smoothstep(11.6, 13.3, d));
  if (d < 3.0) k *= 0.8;
  return k * (1.0 - 0.45 * smoothstep(5.0, 8.3, p.y));
}
// How deep in a rack a place is: dark at the back, open at the front.
float nook(vec3 p) {
  float d = -p.z, e = d < 3.0 ? 1.1 - abs(p.x) : min(min(p.x + 8.0, 2.0 - p.x), min(d - 3.0, 14.0 - d));
  if (p.x > 0.3 && p.x < 0.8 && d > 5.6 && p.y < (d - 5.0) * 0.518) e = 0.74 - p.x;
  return mix(0.34, 1.0, smoothstep(0.0, d < 3.0 ? 0.26 : 0.36, e));
}
`;
// The wet floor gives back what shines over it: the window, the fire between its doors, the lamps.
const MIRROR = `
  {
    float dull = roughnessFactor, wet = 1.0 - smoothstep(0.12, 0.75, dull);
    vec3 r = reflect(-eye, normalize(mix(vec3(0.0, 1.0, 0.0), n, 0.45)));
    float fres = 0.05 + 0.95 * pow(1.0 - clamp(dot(eye, vec3(0.0, 1.0, 0.0)), 0.0, 1.0), 4.0);
    vec3 seen = sky * 0.5;
    float t = (${f(PANE.z)} - vInRoom.z) / min(r.z, -1e-3);
    if (r.z < -0.02) { vec3 hit = vInRoom + r * t; seen += moon * (0.5 + flash) * lights(hit.xy, 0.02 + 0.05 * dull * t); }
    vec3 out3 = vec3(${f(OUT[0])}, 0.0, ${f(OUT[1])});
    vec3 mouth = ${vec([STOVE[0] + OUT[0] * 0.47, 0.8, STOVE[1] + OUT[1] * 0.47])};
    float s = dot(mouth - vInRoom, out3) / min(dot(r, out3), -1e-3);
    if (dot(r, out3) < -0.02 && s > 0.0) { vec3 hit = vInRoom + r * s - mouth; float side = dot(hit, vec3(out3.z, 0.0, -out3.x)); vec2 q = vec2((side + 0.05 * (bootNoise(vInRoom * 9.0) - 0.5) * s) / (0.17 + 0.05 * dull * s), hit.y / (0.42 + 0.9 * dull * s)); seen += lampTint[0] * 0.75 * exp(-dot(q, q)); }
    for (int i = 1; i < 6; i++) { vec3 to = lampAt[i] - vInRoom; float a = max(dot(to, r), 0.0); float away = length(to - r * a); float w = 0.07 + 0.16 * dull * a; seen += lampTint[i] * 1.2 * exp(-away * away / (w * w)) * through(i, vInRoom, normalize(to), length(to)); }
    got += seen * fres * wet * hollow(vInRoom);
  }
`;

// Returns lit(material, how): how 'racks' for what stands in them, 'flat' for timber with true flat faces, 'floor' for the wet flags. It
// lays the hall's own shadows over what the kit's light() does; were the kit's words to change they would be left out.
function lamps(ctx, own) {
  const light = lighting(ctx, {
    lamps: [
      { at: FIRE, color: '#FFAA74', power: 9.5, reach: 2.5 },
      { at: PEG_LAMP, color: '#FFD0A0', power: 4.4, reach: 1.5 },
      { at: DOOR_LAMP, color: '#FFCC9C', power: 3.6, reach: 1.25 },
      { at: CHANDELIER, color: '#FFD2A4', power: 4.6, reach: 2.2 },
      { at: BENCH_LAMP, color: '#FFCE9C', power: 4.0, reach: 1.1 },
      { at: UPPER_LAMP, color: '#FFCC9A', power: 4.4, reach: 2.1 },
    ],
    sky: '#2C364C', bounce: '#2A2019',
  });
  const lit = (material, how = '') => {
    light(material);
    const was = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      was.call(material, shader, renderer);
      Object.assign(shader.uniforms, own);
      const noisy = shader.fragmentShader.includes('float bootNoise');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', (noisy ? HALL.replace(NOISE, '') : HALL) + 'void main() {')
        .replace('* 3.0);\n    float on', '* 3.0) * through(i, vInRoom, way, d);\n    float on')
        .replace('vec3 n = normalize(mat3(toRoom)', 'vec3 plane = normalize(cross(dFdx(vInRoom), dFdy(vInRoom)));\n  plane *= sign(dot(plane, (toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom));\n  vec3 n = normalize(mat3(toRoom)')
        .replace('float sharp = clamp(', (how.includes('flat') ? 'n = normalize(mix(plane, n, clamp(3.2 / length((toRoom * vec4(cameraPosition, 1.0)).xyz - vInRoom), 0.12, 1.0)));\n  ' : '') + 'float sharp = clamp(')
        .replace('float glint = pow(', (how === 'floor' ? 'float glint = 0.2 * ' : 'float glint = ') + 'smoothstep(0.0, 0.2, dot(plane, way)) * pow(')
        .replace('float shade = shut.x * shut.y * shut.z;', 'float shade = shut.x * shut.y * shut.z * hollow(vInRoom)' + (how.includes('racks') ? ' * nook(vInRoom)' : '') + ';')
        .replace('outgoingLight += got;', `{ vec3 to = vec3(${f(RIDGE)}, 5.4, -13.3) - vInRoom; float far = length(to); to /= far; got += moon * ${how.includes('iron') ? '0.12' : '0.5'} * (1.0 + 3.0 * flash) * shade * decks(vInRoom, to, far) / (1.0 + 0.12 * far * far) * body * smoothstep(0.0, 0.3, dot(plane, to)) * max(dot(n, to), 0.0); }
          // What the firelit flags throw back up into the racks, and what the lamp in the passage sends back off its boards.
          { vec3 to = vec3(-3.4, 0.5, -7.6) - vInRoom; float far = length(to); to /= far; got += lampTint[0] * 0.27 / (1.0 + 0.07 * far * far) * shade * body * max((dot(n, to) + 0.4) / 1.4, 0.0); }
          { vec3 to = vec3(0.0, 1.5, -0.4) - vInRoom; float far = length(to); to /= far; got += lampTint[2] * 0.22 / (1.0 + 0.5 * far * far) * smoothstep(-3.6, -3.0, vInRoom.z) * shade * body * max((dot(n, to) + 0.4) / 1.4, 0.0); }
          got += moon * ${how.includes('iron') ? '0.25' : how.includes('flat') ? '0.62' : '1.0'} * (1.0 + 2.5 * flash) * smoothstep(0.0, 0.15, dot(plane, MOON)) * moonlit(vInRoom) * (body * max(dot(n, MOON), 0.0) + gloss * pow(max(dot(n, normalize(MOON + eye)), 0.0), power) * (0.2 + 1.8 * sharp * sharp));
          ${how === 'floor' ? MIRROR : ''}
          outgoingLight = totalEmissiveRadiance + got;   // the corridors' own lamps hang near enough to reach in here through the wall: they are left out`);
    };
    material.customProgramCacheKey = () => key + ' boot-hall ' + how;
    return material;
  };
  lit.lamps = light.lamps;
  return lit;
}

///////////////
// Pictures
///////////////

// Plain old oak, its grain up the picture: knots, shakes, the long scallops an adze leaves.
const oakPicture = () => canvasTex(1024, 1024, (pen, w, h) => {
  pen.fillStyle = '#C6B498';
  pen.fillRect(0, 0, w, h);
  const knots = Array.from({ length: 2 }, (_, k) => [scatter(k * 7.1) * w, scatter(k * 3.3 + 2) * h, 6 + 6 * scatter(k * 5)]);
  const bend = (x, y) => knots.reduce((sum, [kx, ky, r]) => sum + Math.sign(x - kx || 1) * r * 2.2 * Math.exp(-(((x - kx) / (r * 3)) ** 2) - ((y - ky) / (r * 5)) ** 2), 0);
  for (let k = 0; k < 520; k += 1) {
    const x = scatter(k * 2.7) * w, y0 = scatter(k * 4.3 + 2) * h, l = 160 + scatter(k * 6.1) * 700;
    pen.strokeStyle = k % 4 === 0 ? rgb(255, 232, 192, 0.12 + 0.12 * scatter(k)) : rgb(58, 40, 24, 0.05 + 0.24 * scatter(k * 9.7) ** 2);
    pen.lineWidth = 0.8 + scatter(k * 3.1) ** 3 * 4;
    for (const dy of [0, -h]) {
      pen.beginPath();
      for (let y = y0; y < y0 + l; y += 22) pen.lineTo(x + bend(x, y % h) + 3 * Math.sin(y * 0.006 + k), y + dy);
      pen.stroke();
    }
  }
  for (const [x, y, r] of knots) for (let n = 5; n > 0; n -= 1) { pen.fillStyle = n % 2 ? rgb(70, 38, 16, 0.4) : rgb(120, 78, 42, 0.45); pen.beginPath(); pen.ellipse(x, y, r * n * 0.2, r * n * 0.3, 0, 0, TAU); pen.fill(); }
  for (let k = 0; k < 15; k += 1) {                                                            // shakes: dark, with a lit lip
    const x = scatter(k * 11.3) * w, y = scatter(k * 5.9) * h, l = 40 + 260 * scatter(k * 7.7) ** 2;
    for (const [dx, ink, wide] of [[0, rgb(24, 14, 6, 0.6), 1.2 + 1.4 * scatter(k)], [2.4, rgb(255, 236, 200, 0.22), 1.2]]) { pen.strokeStyle = ink; pen.lineWidth = wide; pen.beginPath(); pen.moveTo(x + dx, y); pen.quadraticCurveTo(x + dx + 5 * Math.sin(k), y + l / 2, x + dx + 2 * Math.cos(k), y + l); pen.stroke(); }
  }
  for (let k = 0; k < 60; k += 1) {
    const x = scatter(k * 3.9 + 5) * w, y = scatter(k * 8.3) * h, r = 40 + 70 * scatter(k);
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, k % 2 ? rgb(255, 236, 204, 0.13) : rgb(40, 22, 8, 0.17));
    g.addColorStop(1, rgb(80, 50, 20, 0));
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
});
// The same laid as boards, five across, their joints and their nails.
const boardsPicture = (oak) => canvasTex(640, 640, (pen, w, h) => {
  for (let k = 0; k < 5; k += 1) {
    const s = w / 5, dy = scatter(k * 3.1) * 380;
    pen.drawImage(oak.image, 60 + k * 190, dy, 150, 640, k * s, 0, s, h);
    pen.fillStyle = k % 2 ? rgb(30, 16, 6, 0.16 * scatter(k * 7) + 0.05) : rgb(255, 232, 200, 0.1);
    pen.fillRect(k * s, 0, s, h);
    pen.fillStyle = rgb(8, 4, 2, 0.92);
    pen.fillRect(k * s - 1.5, 0, 4, h);
    pen.fillStyle = rgb(255, 236, 206, 0.2);
    pen.fillRect(k * s + 3, 0, 1.6, h);
    const end = (0.2 + 0.6 * scatter(k * 5.7)) * h;
    pen.fillStyle = rgb(8, 4, 2, 0.85);
    pen.fillRect(k * s, end, s, 2.6);
    for (const y of [end - 12, end + 14, (end + h * 0.5) % h]) for (const x of [0.2, 0.8]) { pen.fillStyle = '#17110C'; disc(pen, (k + x) * s, y, 2.6); }
  }
});

// Stone flags, no two of a size, worn hollow; the second picture beside it is their height (red) and
// how rough they are (green): wet lies in the hollows and shines.
function flagsPictures() {
  const T = [0, 0.18, 0.36, 0.61, 0.8, 1];
  const laid = [];
  T.slice(0, -1).forEach((y0, r) => {
    let x = -scatter(r * 5 + 2) * 0.3, k = 0;
    const first = x;
    while (x < first + 1 - 0.02) {
      let wide = 0.17 + 0.2 * scatter(r * 13 + k * 3);
      if (first + 1 - (x + wide) < 0.16) wide = first + 1 - x;
      laid.push({ x, y: y0, w: wide, h: T[r + 1] - y0, seed: r * 31 + k * 7 + 1 });
      x += wide;
      k += 1;
    }
  });
  const outline = (pen, S, { x, y, w, h, seed }, dx, inset) => {
    const j = (n) => (scatter(seed + n) - 0.5) * 0.007, r = 0.013, at = (a, b) => [(a + dx) * S, b * S];
    const c = [[x + inset + j(1), y + inset + j(2)], [x + w - inset + j(3), y + inset + j(4)], [x + w - inset + j(5), y + h - inset + j(6)], [x + inset + j(7), y + h - inset + j(8)]];
    pen.beginPath();
    c.forEach((q, i) => {
      const was = c[(i + 3) % 4], next = c[(i + 1) % 4], cut = r * (0.5 + scatter(seed + i * 5));
      const to = (o) => { const l = Math.hypot(o[0] - q[0], o[1] - q[1]); return [q[0] + ((o[0] - q[0]) / l) * cut, q[1] + ((o[1] - q[1]) / l) * cut]; };
      pen[i ? 'lineTo' : 'moveTo'](...at(...to(was)));
      pen.quadraticCurveTo(...at(...q), ...at(...to(next)));
    });
    pen.closePath();
  };
  const colour = canvasTex(1024, 1024, (pen, S) => {
    pen.fillStyle = '#1C1611';
    pen.fillRect(0, 0, S, S);
    for (const flag of laid) for (const dx of [0, 1]) {
      const { x, y, w, h, seed } = flag;
      pen.save();
      outline(pen, S, flag, dx, 0.0035);
      pen.fillStyle = 'hsl(' + (26 + scatter(seed) * 16) + ',' + (6 + scatter(seed + 1) * 9) + '%,' + (34 + scatter(seed + 2) * 13) + '%)';
      pen.fill();
      pen.clip();
      for (let n = 0; n < 260; n += 1) {
        const px = (x + dx + scatter(seed + n * 3) * w) * S, py = (y + scatter(seed + n * 5 + 1) * h) * S;
        pen.fillStyle = n % 3 ? rgb(24, 18, 13, 0.17) : rgb(226, 212, 186, 0.12);
        pen.beginPath();
        pen.ellipse(px, py, 0.6 + 4 * scatter(seed + n * 7) ** 4, 0.6 + 2.6 * scatter(seed + n * 9) ** 3, scatter(n) * 3, 0, TAU);
        pen.fill();
      }
      const cx = (x + dx + w * 0.5) * S, cy = (y + h * 0.5) * S, worn = pen.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * S * 0.62);
      worn.addColorStop(0, rgb(220, 206, 180, 0.17));
      worn.addColorStop(0.65, rgb(150, 136, 112, 0.03));
      worn.addColorStop(1, rgb(14, 9, 5, 0.34));
      pen.fillStyle = worn;
      pen.fillRect((x + dx) * S, y * S, w * S, h * S);
      for (let n = 0; n < 5; n += 1) {                                                         // its bedding, and here and there a crack that wanders
        const crack = n === 0 && scatter(seed * 3) > 0.66;
        if (n === 0 && !crack) continue;
        pen.strokeStyle = crack ? rgb(12, 8, 5, 0.62) : n % 2 ? rgb(18, 12, 8, 0.13) : rgb(230, 216, 190, 0.1);
        pen.lineWidth = crack ? 1.3 : 2 + 5 * scatter(seed + n);
        pen.beginPath();
        let px = x + dx + w * scatter(seed + n * 40), py = y;
        pen.moveTo(px * S, py * S);
        while (py < y + h) { py += 0.012; px += (scatter(seed * 7 + py * 900 + n) - 0.5) * 0.018 + 0.003 * (scatter(seed + n) - 0.5); pen.lineTo(px * S, py * S); }
        pen.stroke();
      }
      pen.restore();
    }
    for (let n = 0; n < 110; n += 1) {                                                         // mud trodden in
      const x = scatter(n * 3.7) * S, y = scatter(n * 6.1) * S, r = 10 + 60 * scatter(n * 9.1) ** 2;
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rgb(74, 48, 24, 0.42));
      g.addColorStop(1, rgb(74, 48, 24, 0));
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
  });
  const how = canvasTex(512, 512, (pen, S) => {
    pen.fillStyle = rgb(40, 128, 0);                                                            // the joints: low, and water stands in them
    pen.fillRect(0, 0, S, S);
    for (const flag of laid) for (const dx of [0, 1]) for (let n = 0; n < 9; n += 1) { outline(pen, S, flag, dx, 0.002 + n * 0.0014); pen.fillStyle = rgb(64 + n * 11 + 14 * scatter(flag.seed), 165, 0); pen.fill(); }
    for (let n = 0; n < 900; n += 1) { const g = scatter(n * 5.3); pen.fillStyle = rgb(g > 0.5 ? 210 : 90, 175, 0, 0.16); disc(pen, scatter(n * 3.1) * S, scatter(n * 7.3) * S, 1 + 5 * scatter(n) ** 2); }
    for (let n = 0; n < 26; n += 1) {                                                          // where water lies
      const x = scatter(n * 3.3 + 1) * S, y = scatter(n * 8.9) * S, r = 18 + 52 * scatter(n * 4.1);
      for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
        const g = pen.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        g.addColorStop(0, rgb(126, 22, 0, 0.95));
        g.addColorStop(0.55, rgb(126, 40, 0, 0.75));
        g.addColorStop(1, rgb(126, 120, 0, 0));
        pen.fillStyle = g;
        pen.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
      }
    }
  });
  how.colorSpace = THREE.NoColorSpace;
  return { colour, how };
}

// Rubble under old limewash: rounded stones, their joints sunk, soot and damp over them.
const stonePicture = () => canvasTex(768, 768, (pen, S) => {
  pen.fillStyle = '#8E826E';
  pen.fillRect(0, 0, S, S);
  let y = 0, r = 0;
  while (y < S - 1) {
    let h = 34 + 44 * scatter(r * 7.3);
    if (S - y - h < 34) h = S - y;
    let x = -scatter(r * 3) * 90, k = 0;
    const first = x;
    while (x < first + S - 2) {
      let w = h * (0.7 + 1.7 * scatter(r * 17 + k * 5));
      if (first + S - (x + w) < 40) w = first + S - x;
      const seed = r * 41 + k * 3, l = 54 + 20 * scatter(seed), hue = 30 + 14 * scatter(seed + 1), full = 10 + 11 * scatter(seed + 2);
      const corner = (n, px, py) => [px + (scatter(seed + n * 7) - 0.5) * 13, py + (scatter(seed + n * 11) - 0.5) * 10];
      const at = [corner(1, x + 6, y + 6), corner(2, x + w * 0.5, y + 4), corner(3, x + w - 6, y + 6), corner(4, x + w - 4, y + h * 0.5), corner(5, x + w - 6, y + h - 6), corner(6, x + w * 0.5, y + h - 4), corner(7, x + 6, y + h - 6), corner(8, x + 4, y + h * 0.5)];
      for (const dx of [0, S]) for (const [grow, ink] of [[1.0, 'hsla(' + hue + ',' + full + '%,' + (l - 15) + '%,0.5)'], [0.95, 'hsla(' + hue + ',' + full + '%,' + (l - 5) + '%,0.8)'], [0.88, 'hsl(' + hue + ',' + full + '%,' + l + '%)'], [0.72, 'hsl(' + hue + ',' + full + '%,' + (l + 2.5) + '%)']]) {
        const mx = x + w / 2, my = y + h / 2, q = at.map(([a, b]) => [mx + (a - mx) * grow + dx, my + (b - my) * grow - (1 - grow) * 9]);
        pen.fillStyle = ink;
        pen.beginPath();
        q.forEach((p, i) => { const n = q[(i + 1) % 8], m = [mix(p[0], n[0], 0.75), mix(p[1], n[1], 0.75)], o = [mix(p[0], n[0], 0.25), mix(p[1], n[1], 0.25)]; if (!i) { const was = q[7]; pen.moveTo(mix(was[0], p[0], 0.75), mix(was[1], p[1], 0.75)); } pen.quadraticCurveTo(p[0], p[1], o[0], o[1]); pen.lineTo(m[0], m[1]); });
        pen.fill();
      }
      x += w;
      k += 1;
    }
    y += h;
    r += 1;
  }
  // Limewash gone over all of it, thick in the joints, flaked off here and there; soot and damp.
  for (let n = 0; n < 420; n += 1) { const px = scatter(n * 3.9) * S, py = scatter(n * 7.7) * S, l = 20 + 70 * scatter(n * 2.3), a = scatter(n * 5.1) * 0.9 - 0.45; pen.strokeStyle = n % 4 ? rgb(236, 226, 204, 0.11) : rgb(60, 46, 30, 0.09); pen.lineWidth = 4 + 12 * scatter(n); pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); pen.stroke(); }
  for (let n = 0; n < 5200; n += 1) { pen.fillStyle = n % 2 ? rgb(255, 248, 230, 0.16) : rgb(44, 34, 22, 0.15); disc(pen, scatter(n * 3.3) * S, scatter(n * 5.9) * S, 0.5 + 1.5 * scatter(n * 7.1) ** 4); }
  for (let n = 0; n < 34; n += 1) { const px = scatter(n * 9.7) * S, py = scatter(n * 4.9) * S, q = 50 + 130 * scatter(n); const g = pen.createRadialGradient(px, py, 0, px, py, q); g.addColorStop(0, n % 3 ? rgb(58, 44, 28, 0.2) : rgb(255, 246, 224, 0.14)); g.addColorStop(1, rgb(58, 44, 28, 0)); pen.fillStyle = g; pen.fillRect(px - q, py - q, 2 * q, 2 * q); }
});

// What the window looks out on: hills going away in the rain, a lane, one lit cottage, and something
// small and blue a long way up the lane.
const duskPicture = () => canvasTex(1024, 640, (pen, w, h) => {
  const air = pen.createLinearGradient(0, 0, 0, h * 0.62);
  for (const [at, ink] of [[0, '#16233E'], [0.45, '#34507A'], [0.8, '#7D94AE'], [1, '#B9B9AE']]) air.addColorStop(at, ink);
  pen.fillStyle = air;
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 60; k += 1) {
    const x = scatter(k * 3.1) * w, y = scatter(k * 5.7) ** 1.3 * h * 0.42, r = 50 + 130 * scatter(k * 7.9);
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, k % 3 ? rgb(18, 28, 50, 0.34) : rgb(150, 172, 196, 0.2));
    g.addColorStop(1, rgb(40, 60, 90, 0));
    pen.save();
    pen.translate(x, y);
    pen.scale(2, 0.55);
    pen.translate(-x, -y);
    pen.fillStyle = g;
    pen.fillRect(x - r, y - r, r * 2, r * 2);
    pen.restore();
  }
  const hill = (y, rise, freq, seed, ink) => {
    pen.fillStyle = ink;
    pen.beginPath();
    pen.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) pen.lineTo(x, h * (y - rise * (0.55 * Math.sin(x * freq + seed) + 0.3 * Math.sin(x * freq * 2.3 + seed * 2) + 0.05 * Math.sin(x * freq * 11))));
    pen.lineTo(w, h);
    pen.fill();
  };
  hill(0.52, 0.12, 0.006, 1, '#6E839A');
  hill(0.58, 0.09, 0.008, 3.2, '#4C6276');
  hill(0.65, 0.07, 0.0065, 5.1, '#33475A');
  hill(0.74, 0.05, 0.005, 0.4, '#22332F');
  // The lane, wet and pale, up to the hill's shoulder.
  pen.fillStyle = '#7F8E98';
  pen.beginPath();
  pen.moveTo(360, h);
  pen.bezierCurveTo(470, 560, 640, 520, 560, 478);
  pen.bezierCurveTo(520, 452, 600, 432, 640, 424);
  pen.lineTo(648, 425);
  pen.bezierCurveTo(618, 440, 560, 454, 592, 474);
  pen.bezierCurveTo(720, 520, 640, 570, 600, h);
  pen.fill();
  // The cottage: its window and door lit, smoke lying over.
  pen.fillStyle = '#18222A';
  pen.fillRect(236, 408, 84, 40);
  pen.beginPath();
  pen.moveTo(226, 410);
  pen.lineTo(250, 380);
  pen.lineTo(308, 380);
  pen.lineTo(330, 410);
  pen.fill();
  pen.fillRect(292, 364, 12, 24);
  for (const [x, y, a, b] of [[248, 420, 12, 12], [292, 420, 12, 12], [270, 420, 11, 27]]) {
    const g = pen.createRadialGradient(x + a / 2, y + b / 2, 0, x + a / 2, y + b / 2, 46);
    g.addColorStop(0, rgb(255, 176, 72, 0.55));
    g.addColorStop(1, rgb(255, 150, 50, 0));
    pen.fillStyle = g;
    pen.fillRect(x - 46, y - 46, 104, 104);
    pen.fillStyle = '#FFD27A';
    pen.fillRect(x, y, a, b);
  }
  for (let k = 0; k < 16; k += 1) {
    pen.fillStyle = rgb(190, 204, 216, 0.09);
    disc(pen, 300 + k * 13, 356 - k * 4 + 5 * Math.sin(k), 7 + k * 1.8);
  }
  // Up the lane.
  const g = pen.createRadialGradient(645, 402, 0, 645, 402, 34);
  g.addColorStop(0, rgb(210, 230, 255, 0.85));
  g.addColorStop(1, rgb(150, 190, 255, 0));
  pen.fillStyle = g;
  pen.fillRect(611, 368, 68, 68);
  const [bx, by] = [645, 428];                          // its foot; a box with a lamp, two lit windows, panelled doors
  for (const [ink, x, y, a, b] of [['#0B2C74', -10, -36, 20, 36], ['#15479E', -8.5, -33, 17, 33], ['#0B2C74', -11, -38, 22, 4], ['#0E3380', -7, -41, 14, 3], ['#F4F8FF', -7, -31, 5.6, 6], ['#F4F8FF', 1.4, -31, 5.6, 6], ['#0B2C74', -0.7, -33, 1.4, 33], ['#0E3380', -7, -23, 5.6, 9], ['#0E3380', 1.4, -23, 5.6, 9], ['#0E3380', -7, -12, 5.6, 9], ['#0E3380', 1.4, -12, 5.6, 9], ['#F4F8FF', -1.5, -45, 3, 4]]) { pen.fillStyle = ink; pen.fillRect(bx + x, by + y, a, b); }
});

// And what stands nearer, on clear ground: a dry stone wall with a gate in it, and a bare thorn.
const nearPicture = () => canvasTex(1024, 512, (pen, w, h) => {
  pen.clearRect(0, 0, w, h);
  pen.strokeStyle = '#0E1517';
  pen.lineCap = 'round';
  const twig = (x, y, a, l, t) => {
    if (t < 0.7) return;
    const nx = x + Math.cos(a) * l, ny = y + Math.sin(a) * l;
    pen.lineWidth = t;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(a + 0.3) * l * 0.5, y + Math.sin(a + 0.3) * l * 0.5, nx, ny);
    pen.stroke();
    twig(nx, ny, a - 0.32 - 0.3 * scatter(nx), l * 0.8, t * 0.68);
    twig(nx, ny, a + 0.3 + 0.35 * scatter(ny), l * 0.76, t * 0.64);
  };
  twig(770, 400, -1.72, 74, 17);
  twig(772, 402, -1.2, 58, 11);
  pen.fillStyle = '#0C1214';                                                                   // the wall's own body, dark between its stones
  for (const [a, b] of [[0, 370], [522, w]]) { pen.beginPath(); pen.moveTo(a, h); for (let x = a; x <= b; x += 8) pen.lineTo(x, 372 + 7 * Math.sin(x * 0.008)); pen.lineTo(b, h); pen.fill(); }
  for (let row = 0; row < 7; row += 1) {
    let x = -scatter(row) * 40;
    while (x < w) {
      const s = 24 + scatter(x + row * 7) * 46, y = 366 + row * 22 + 7 * Math.sin(x * 0.008);
      if (x + s < 372 || x > 520) {
        pen.fillStyle = 'hsl(208,' + (9 + 10 * scatter(x * 3)) + '%,' + (12 + 11 * scatter(x * 5 + row) + (row ? 0 : 11)) + '%)';
        pen.beginPath();
        pen.ellipse(x + s / 2, y + 11, s / 2 - 1.2, 10.8, 0, 0, TAU);
        pen.fill();
      }
      x += s;
    }
  }
  pen.lineWidth = 8;                                                                            // the gate, standing open a little
  pen.strokeStyle = '#1A2224';
  for (const y of [376, 402, 428, 456]) { pen.beginPath(); pen.moveTo(382, y); pen.lineTo(512, y - 6); pen.stroke(); }
  for (const x of [384, 512]) { pen.lineWidth = 13; pen.beginPath(); pen.moveTo(x, 356); pen.lineTo(x, 500); pen.stroke(); }
  pen.fillStyle = '#0F1614';
  pen.fillRect(0, 498, w, 20);
  for (let n = 0; n < 260; n += 1) { pen.strokeStyle = n % 2 ? '#0F1614' : '#1C2820'; pen.lineWidth = 2; const x = scatter(n * 3) * w; pen.beginPath(); pen.moveTo(x, h); pen.lineTo(x + 8 * Math.sin(n), h - 14 - 34 * scatter(n * 7)); pen.stroke(); }
});

///////////////
// The window's glass
///////////////

// Old leaded panes, each set at its own slight lean, with rain standing on them in beads and running
// down them in crooked lines; through them the wall and the thorn slide before the hills as one walks,
// and the room's own lamps show in them.
function glazing(own, lit) {
  const outline = new THREE.Shape();
  const { x: mid, half, y0, z } = PANE;
  outline.moveTo(-half, y0);
  outline.lineTo(half, y0);
  for (let k = 0; k <= 24; k += 1) { const x = half - (k / 24) * 2 * half; outline.lineTo(x, crown(mid + x)); }
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(outline), new THREE.ShaderMaterial({
    uniforms: { far: { value: duskPicture() }, close: { value: nearPicture() }, lampA: { value: lit.lamps[0] }, lampB: { value: lit.lamps[3] }, lampC: { value: lit.lamps[5] }, ...own },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D far; uniform sampler2D close; uniform float time; uniform float flash; uniform vec3 lampA; uniform vec3 lampB; uniform vec3 lampC;
varying vec3 vAt; varying vec3 vEye;
float grain(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u); return mix(mix(grain(i), grain(i + vec2(1, 0)), u.x), mix(grain(i + vec2(0, 1)), grain(i + vec2(1, 1)), u.x), u.y); }
float dome(vec2 d, float r) { return sqrt(max(0.0, 1.0 - dot(d, d) / (r * r))) * r; }
// How thick the water stands at a point of the glass, in metres.
float water(vec2 p) {
  float h = 0.0, clear = 0.0;
  for (int k = 0; k < 2; k++) {
    float wide = k == 0 ? 0.062 : 0.038, lane = floor(p.x / wide), s = grain(vec2(lane, 3.0 + float(k)));
    if (grain(vec2(lane, 9.0 + float(k))) > 0.86) continue;
    float T = time * (0.035 + 0.06 * s) + s * 17.0;
    T += 0.03 * sin(T * 31.0) + 0.012 * sin(T * 83.0);
    float y = 7.3 - fract(T) * 4.1;
    float x = (lane + 0.5) * wide + wide * 0.2 * (noise(vec2(p.y * 9.0, lane)) - 0.5) + wide * 0.32 * (noise(vec2(p.y * 2.1, lane + 40.0)) - 0.5);
    float r = k == 0 ? 0.0085 : 0.0055;
    vec2 to = vec2(p.x - x, (p.y - y) * (p.y > y ? 0.55 : 0.95));
    h = max(h, dome(to, r));
    float up = p.y - y;
    if (up > 0.0) {
      float dry = exp(-up * 1.6), w = r * 0.72;
      clear = max(clear, dry * (1.0 - smoothstep(w * 0.8, w * 1.5, abs(p.x - x))));
      h = max(h, dome(vec2(p.x - x, 0.0), w * 0.75) * 0.34 * dry);
      float bead = floor(p.y / 0.021);
      h = max(h, dome(vec2(p.x - x - 0.003 * (grain(vec2(bead, lane)) - 0.5), p.y - (bead + 0.5) * 0.021), 0.0034 * grain(vec2(bead, lane + 5.0))) * dry);
    }
  }
  for (int k = 0; k < 3; k++) {
    float size = k == 0 ? 0.052 : k == 1 ? 0.024 : 0.0115;
    vec2 g = p / size + float(k) * 7.3, cell = floor(g);
    float s = grain(cell + 1.7), life = fract(s * 9.0 + time * 0.018 * (0.5 + s));
    if (s < (k == 0 ? 0.7 : 0.3) + 0.45 * noise(p * 3.1 + float(k) * 5.0)) continue;
    vec2 at = (fract(g) - 0.5 - (vec2(grain(cell + 3.1), grain(cell + 6.7)) - 0.5) * 0.5) * size;
    at.x *= 1.0 + 0.3 * noise(p * 160.0);
    float r = size * (0.12 + 0.25 * grain(cell + 8.8)) * smoothstep(0.0, 0.4, life) * smoothstep(1.0, 0.97, life);
    h = max(h, dome(at * vec2(1.1, 0.92), max(r, 1e-4)) * (1.0 - clear) * 0.8);
  }
  return h;
}
vec3 outdoors(vec2 p, vec2 slope, float near) {
  vec2 a = p + slope * 46.0;                       // the hills
  vec3 seen = texture2D(far, 1.0 - abs(1.0 - abs(vec2(a.x / 118.0 + 0.5, (a.y - 1.0) / 73.0 + 0.36)))).rgb;
  vec2 b = p + slope * 7.5;                         // the wall and the thorn
  vec4 wall = texture2D(close, clamp(vec2((b.x + 0.4) / 19.0 + 0.5, (b.y - 0.2) / 9.5 + 0.06), 0.002, 0.998));
  wall = mix(wall, vec4(0.014, 0.02, 0.018, 1.0), smoothstep(0.35, -0.5, b.y));
  seen = mix(seen, wall.rgb * vec3(0.7, 0.85, 1.05) + vec3(0.008, 0.012, 0.018), wall.a);
  for (float k = 1.0; k < 4.0; k++) {               // rain, falling aslant at three depths
    vec2 r = p + slope * (2.0 + k * 3.0);
    r = vec2((r.x + r.y * 0.1) * (9.0 - k * 1.6), r.y * (0.5 + 0.12 * k) + time * (7.5 - k));
    float s = grain(vec2(floor(r.x), k));
    seen += vec3(0.05, 0.065, 0.085) * step(0.62, grain(vec2(floor(r.x), floor(r.y + s * 7.0)))) * smoothstep(0.5, 0.1, abs(fract(r.x) - 0.5)) * fract(r.y + s * 7.0) * (0.8 + 4.0 * flash) * mix(0.3, 1.0, near);
  }
  return seen * (0.95 + flash * vec3(2.2, 2.6, 3.4));
}
void main() {
  vec2 p = vAt.xy;
  vec2 pane = floor(vec2(p.x / 0.19 + 0.5, (p.y - ${f(y0)}) / 0.232 + 0.5));
  vec2 lean = (vec2(grain(pane + 1.0), grain(pane + 5.0)) - 0.5) * 0.045 + (vec2(noise(p * 13.0), noise(p * 13.0 + 9.0)) - 0.5) * 0.03;
  float e = 0.0006, h = water(p);
  vec2 tilt = vec2(water(p + vec2(e, 0.0)) - h, water(p + vec2(0.0, e)) - h) / e;
  float near = smoothstep(7.5, 2.2, length(vAt - vEye));
  tilt = clamp(tilt, -1.6, 1.6) * mix(0.1, 1.0, near);
  float wet = smoothstep(0.0002, 0.0012, h) * mix(0.12, 1.0, near);
  vec3 way = normalize(vAt - vEye);
  vec2 slope = way.xy / max(-way.z, 0.18) + lean + tilt * 0.62 * wet;
  vec3 seen = outdoors(p, slope, near);
  seen = mix(seen, seen * 1.25 + vec3(0.012, 0.016, 0.024), wet);
  seen *= 1.0 - 0.55 * wet * smoothstep(0.7, 1.6, length(tilt));
  // Breath on the panes low down, wiped once with a sleeve and written in.
  float low = p.y - ${f(y0)};
  float mist = smoothstep(1.15, 0.1, low + 0.45 * noise(p * 3.0)) * 0.55 * (1.0 - wet) * smoothstep(0.16, 0.34, length((p - vec2(-0.55, ${f(y0 + 0.75)})) * vec2(1.0, 1.25)) + 0.08 * noise(p * 11.0));
  vec2 m = p - vec2(0.72, ${f(y0 + 0.72)});
  float drawn = min(abs(length(m) - 0.15), min(abs(length(m - vec2(0.045, 0.04)) - 0.058), abs(length(m + vec2(0.065, 0.04)) - 0.04)));
  drawn = min(drawn, abs(length(m - vec2(-0.04, 0.078)) - 0.026));
  mist *= smoothstep(0.005, 0.01, drawn);
  seen = mix(seen, vec3(0.055, 0.07, 0.092) + 0.35 * outdoors(p, slope + vec2(0.05), near), mist);
  // The panes are green at heart, streaked, and hold the room's lamps.
  seen *= mix(vec3(0.86, 0.97, 0.93), vec3(1.0), grain(pane + 2.0)) * (0.92 + 0.1 * noise(vec2(p.x * 40.0, p.y * 3.0)));
  vec3 n = normalize(vec3(-(lean * 0.7 + tilt * wet), 1.0)), back = reflect(way, n), here = vAt + vec3(0.0, 0.0, ${f(z)});
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(-way, n), 0.0), 5.0);
  vec3 glints = lampA * pow(max(dot(back, normalize(${vec([FIRE[0] - mid, FIRE[1], FIRE[2] - z])} - vAt)), 0.0), 700.0) + lampB * pow(max(dot(back, normalize(${vec([CHANDELIER[0] - mid, CHANDELIER[1], CHANDELIER[2] - z])} - vAt)), 0.0), 900.0) + lampC * pow(max(dot(back, normalize(${vec([UPPER_LAMP[0] - mid, UPPER_LAMP[1], UPPER_LAMP[2] - z])} - vAt)), 0.0), 1400.0);
  seen += glints * (0.12 + fres) * 1.6 + vec3(0.05, 0.032, 0.018) * fres;
  gl_FragColor = vec4(seen, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.position.set(mid, 0, z);
  mesh.name = 'boot window';
  return mesh;
}

///////////////
// Shapes
///////////////

const V3 = (p) => new THREE.Vector3(...p);
const flatGeometry = (position, normal, uv) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
};
let cut = 0;
// A squared timber from a to b through any points between: w across, h deep, its long edges taken off
// by c, its grain along it (uv in metres, each cut from another part of the tree). An upright's w runs along x.
export function timber(points, w, h, { c = 0.012, ends = false } = {}) {
  cut += 1;
  const at = points.map(V3), position = [], normal = [], uv = [];
  const from = [scatter(cut * 3.7) * 3, scatter(cut * 5.1) * 3];
  const ring = c ? [[-w / 2 + c, -h / 2], [w / 2 - c, -h / 2], [w / 2, -h / 2 + c], [w / 2, h / 2 - c], [w / 2 - c, h / 2], [-w / 2 + c, h / 2], [-w / 2, h / 2 - c], [-w / 2, -h / 2 + c]] : [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
  const rows = at.map((p, i) => {
    const dir = (at[i + 1] ?? p).clone().sub(at[i - 1] ?? p).normalize();
    const side = new THREE.Vector3(0, 1, 0).cross(dir);
    if (side.length() < 0.12) side.set(1, 0, 0);
    side.normalize();
    const up = dir.clone().cross(side).normalize();
    return ring.map(([x, y]) => p.clone().addScaledVector(side, x).addScaledVector(up, y));
  });
  const n = ring.length, a = new THREE.Vector3(), b = new THREE.Vector3();
  let v = from[1];
  for (let i = 0; i < rows.length - 1; i += 1) {
    const run = at[i].distanceTo(at[i + 1]);
    let u = from[0];
    for (let j = 0; j < n; j += 1) {
      const k = (j + 1) % n, wide = Math.hypot(ring[k][0] - ring[j][0], ring[k][1] - ring[j][1]);
      const q = [rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]];
      a.copy(q[1]).sub(q[0]);
      b.copy(q[3]).sub(q[0]);
      a.cross(b).normalize();
      for (const [m, uu, vv] of [[0, u, v], [1, u + wide, v], [2, u + wide, v + run], [0, u, v], [2, u + wide, v + run], [3, u, v + run]]) { position.push(...q[m].toArray()); normal.push(...a.toArray()); uv.push(uu, vv); }
      u += wide;
    }
    v += run;
  }
  if (ends) for (const [row, s] of [[rows[0], -1], [rows.at(-1), 1]]) {
    a.copy(row[1]).sub(row[0]);
    b.copy(row[n - 1]).sub(row[0]);
    a.cross(b).normalize().multiplyScalar(s);
    for (let j = 1; j < n - 1; j += 1) for (const m of s > 0 ? [0, j, j + 1] : [0, j + 1, j]) { position.push(...row[m].toArray()); normal.push(...a.toArray()); uv.push(from[0] + ring[m][0], from[1] + ring[m][1]); }
  }
  return flatGeometry(position, normal, uv);
}
// A round hole in a face let back to a deeper, smaller one: the splay of the window.
const splay = (outer, inner) => {
  const position = [], normal = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  let u = 0;
  for (let i = 0; i < outer.length - 1; i += 1) {
    const q = [outer[i], outer[i + 1], inner[i + 1], inner[i]].map(V3), run = q[0].distanceTo(q[1]);
    a.copy(q[1]).sub(q[0]);
    b.copy(q[3]).sub(q[0]);
    b.cross(a).normalize();
    for (const [m, uu, vv] of [[0, u, 0], [2, u + run, 0.3], [1, u + run, 0], [0, u, 0], [3, u, 0.3], [2, u + run, 0.3]]) { position.push(...q[m].toArray()); normal.push(...b.toArray()); uv.push(uu, vv); }
    u += run;
  }
  return flatGeometry(position, normal, uv);
};

///////////////
// The room
///////////////

export function build(ctx) {
  const { room, plain } = ctx;
  const own = { time: { value: 0 }, flash: { value: 0 }, moon: { value: new THREE.Color('#86AEEC').multiplyScalar(4.2) } };
  const lit = lamps(ctx, own);
  const pile = heap(room), blot = shadows(room);

  // What things are made of.
  const oakMap = oakPicture(), boardMap = tiling(boardsPicture(oakMap), 0.9);
  tiling(oakMap, 1.1, 1.5);
  const wood = (color, rough = 0.72, how = '', bump = 2.4) => { const m = std(color, { flat: false, rough }); m.map = m.bumpMap = oakMap; m.bumpScale = bump; return lit(m, how + ' flat'); };
  const boarded = (color, rough, how = '') => { const m = std(color, { flat: false, rough }); m.map = m.bumpMap = boardMap; m.bumpScale = 3; return lit(m, how + ' flat'); };
  const oak = wood('#83735E'), rack = wood('#988A74', 0.64, 'racks'), rackBack = boarded('#655A4C', 0.9, 'racks'), dark = wood('#50453A', 0.62), pale = wood('#B2A188', 0.52);
  const knob = lit(Object.assign(std('#B2A188', { flat: false, rough: 0.42 }), { map: tiling(oakMap.clone(), 2, 0.35) }));
  const deck = boarded('#8C7F6A', 0.56), roof = boarded('#625A4E', 0.9), lining = boarded('#776A58', 0.7);
  const stoneMap = tiling(stonePicture(), 2.6);
  const stone = lit(Object.assign(std('#D8CCB8', { flat: false, rough: 0.92 }), { map: stoneMap, bumpMap: stoneMap, bumpScale: 4.5 }));
  const flags = flagsPictures();
  tiling(flags.colour, 3.4);
  tiling(flags.how, 3.4);
  const floor = lit(Object.assign(std('#C8BCA8', { flat: false, rough: 1 }), { map: flags.colour, bumpMap: flags.how, bumpScale: 5, roughnessMap: flags.how }), 'floor');
  const slate = lit(Object.assign(std('#B4A898', { flat: false, rough: 0.7 }), { map: flags.colour, bumpMap: flags.how, bumpScale: 4 }));
  const iron = lit(metal(std('#3A3632', { flat: false, rough: 0.5, metal: 0.55, emissive: '#050302' })));
  const brass = lit(metal(std('#C8963E', { flat: false, rough: 0.26, metal: 0.8, emissive: '#1C1003' })));

  ///////////////
  // Walls, floor and roof
  ///////////////
  shell(ctx, { floor, ceiling: null, sides: stone, back: null, front: stone, throat: lining, lobby: lining });
  {
    // The roof: two slopes of boards on rafters and purlins, carried on hammerbeams.
    const long = D1 - D0, run = Math.hypot(5, 5 * SLOPE), pitch = Math.atan(SLOPE);
    for (const s of [-1, 1]) {
      const g = panel(long, run);
      pile.put(roof, g.rotateZ(Math.PI / 2).rotateX(Math.PI / 2), [RIDGE + s * 2.5, EAVES + 2.5 * SLOPE, -(D0 + D1) / 2], [0, 0, -s * pitch]);
      for (let d = D0 + 0.3; d < D1; d += 0.62) pile.put(dark, timber([[RIDGE + s * 5, EAVES - 0.05, -d], [RIDGE, EAVES + 5 * SLOPE - 0.05, -d]], 0.08, 0.1, { c: 0 }), [0, 0, 0]);
      for (const out of [1.7, 3.35]) pile.put(oak, timber([[RIDGE + s * out, roofAt(RIDGE + out) - 0.17, -D0], [RIDGE + s * out, roofAt(RIDGE + out) - 0.17, -D1]], 0.16, 0.2, { c: 0.02 }), [0, 0, 0]);
      pile.put(oak, timber([[RIDGE + s * 4.93, EAVES - 0.1, -D0], [RIDGE + s * 4.93, EAVES - 0.1, -D1]], 0.16, 0.26, { c: 0.02 }), [0, 0, 0]);   // the wall plate
    }
    pile.put(oak, timber([[RIDGE, 8.24, -D0], [RIDGE, 8.24, -D1]], 0.16, 0.3, { c: 0.02 }), [0, 0, 0]);
    for (const d of [5, 7.9, 10.8]) {
      const z = -d, beam = (points, w, h, c = 0.025) => pile.put(oak, timber(points, w, h, { c, ends: true }), [0, 0, 0]);
      for (const s of [-1, 1]) {
        const X = (out) => RIDGE + s * out;
        beam([[X(5), roofAt(X(5)) - 0.13, z], [X(0), roofAt(RIDGE) - 0.13, z]], 0.22, 0.26);
        beam([[X(4.86), 4.2, z], [X(4.86), 5.45, z]], 0.2, 0.22);
        beam([[X(5), 5.36, z], [X(3.0), 5.36, z]], 0.24, 0.26);                                  // the hammerbeam
        beam([[X(3.12), 5.3, z], [X(3.12), roofAt(X(3.12)) - 0.2, z]], 0.2, 0.2);
        const curve = (p0, p1, p2, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [0, 1].map((k) => (1 - t) ** 2 * p0[k] + 2 * t * (1 - t) * p1[k] + t * t * p2[k]).concat(z); });
        beam(curve([X(4.8), 4.3], [X(4.8), 5.27], [X(3.2), 5.29], 7), 0.15, 0.17, 0);
        beam(curve([X(3.1), 5.5], [X(2.7), 6.9], [X(0.05), 7.28], 8), 0.17, 0.19, 0);
        pile.put(oak, turned([[0, -0.3], [0.062, -0.23], [0.045, -0.19], [0.1, -0.11], [0.12, 0.02]], 9), [X(3.12), 5.24, z]);
      }
      beam([[RIDGE - 2.05, 7.42, z], [RIDGE + 2.05, 7.42, z]], 0.2, 0.24);
      beam([[RIDGE, 7.4, z], [RIDGE, 8.2, z]], 0.18, 0.18);
    }
  }
  {
    // The back wall, thick about the window, whose splay goes back to the glass.
    pile.put(stone, panel(10, 8.4), [RIDGE, 4.2, -D1]);
    const face = 13.72, half = PANE.half + 0.24, edge = (x) => crown(PANE.x + ((x - PANE.x) * PANE.half) / half) + 0.2;
    const outline = new THREE.Shape([[-5.3, 2.9], [-0.7, 2.9], [-0.7, roofAt(-0.7)], [RIDGE, roofAt(RIDGE)], [-5.3, roofAt(-5.3)]].map((p) => new THREE.Vector2(...p)));
    const N = 24, ring = [[PANE.x - half, PANE.y0 - 0.1], ...Array.from({ length: N + 1 }, (_, k) => { const x = PANE.x - half + (k / N) * 2 * half; return [x, edge(x)]; }), [PANE.x + half, PANE.y0 - 0.1]];
    const glass = [[PANE.x - PANE.half, PANE.y0], ...Array.from({ length: N + 1 }, (_, k) => { const x = PANE.x - PANE.half + (k / N) * 2 * PANE.half; return [x, crown(x)]; }), [PANE.x + PANE.half, PANE.y0]];
    outline.holes.push(new THREE.Path(ring.map((p) => new THREE.Vector2(...p))));
    pile.put(stone, new THREE.ShapeGeometry(outline), [0, 0, -face]);
    const g = splay(ring.map(([x, y]) => [x, y, -face]), glass.map(([x, y]) => [x, y, PANE.z]));
    pile.put(stone, g, [0, 0, 0]);
    room.add(glazing(own, lit));
    // Its sill, its mullions and transoms, and the leads between.
    pile.put(oak, timber([[PANE.x - half - 0.08, PANE.y0 - 0.05, -13.79], [PANE.x + half + 0.08, PANE.y0 - 0.05, -13.79]], 0.36, 0.09, { c: 0.02, ends: true }), [0, 0, 0]);
    const z = PANE.z + 0.05;
    pile.put(oak, timber(glass.slice(1, -1).filter((_, k) => k % 2 === 0).map(([x, y]) => [x, y - 0.03, z]), 0.09, 0.1, { c: 0.02 }), [0, 0, 0]);
    for (const x of [-1.9, -0.95, 0, 0.95, 1.9]) pile.put(oak, timber([[PANE.x + x, PANE.y0, z], [PANE.x + x, crown(PANE.x + x), z]], 0.075, 0.11, { c: 0.024 }), [0, 0, 0]);
    for (const y of [4.72, 5.9]) pile.put(oak, timber([[PANE.x - PANE.half, y, z], [PANE.x + PANE.half, y, z]], 0.1, 0.07, { c: 0.022 }), [0, 0, 0]);
    const lead = lit(std('#4A4C50', { flat: false, rough: 0.5, metal: 0.4, emissive: '#04060A' }));
    for (let k = -9; k <= 9; k += 1) if (k % 5) { const x = PANE.x + k * 0.19; pile.put(lead, timber([[x, PANE.y0, PANE.z + 0.004], [x, crown(x), PANE.z + 0.004]], 0.011, 0.011, { c: 0 }), [0, 0, 0]); }
    for (let y = PANE.y0 + 0.232; y < 6.95; y += 0.232) {
      const reach = PANE.half * Math.min(1, Math.max(0, (7.0 - y) / 0.95) ** (1 / 2.4));
      if (reach > 0.1) pile.put(lead, timber([[PANE.x - reach, y, PANE.z + 0.004], [PANE.x + reach, y, PANE.z + 0.004]], 0.011, 0.011, { c: 0 }), [0, 0, 0]);
    }
    // The ship's own roundels, let into the gable either side of it and over the way in, burning low.
    const fins = lit(Object.assign(std('#FFFFFF', { flat: false, rough: 0.4, metal: 0.35, emissive: '#3A2412' }), { map: ctx.mats.fins.map, emissiveMap: ctx.mats.fins.map }));
    const lens = basic('#D8A878');
    lens.map = ctx.mats.lens.map;
    const { frame, lens: eye } = roundel(0.34, 0.05);
    for (const s of [-1, 1]) for (const [x, y] of [[2.62, 6.05], [2.62, 5.35], [2.05, 7.22]]) for (const [m, part, up] of [[fins, frame, 0], [lens, eye, 0.012]]) pile.put(m, part, [RIDGE + s * (x + (x > 2.5 ? 0.18 : 0)), y, -face + up], [0, 0, 0], [1, 1, 1]);
  }

  ///////////////
  // The balcony, and the stair to it
  ///////////////
  const across = (m, points, w, h, how) => pile.put(m, timber(points, w, h, how), [0, 0, 0]);
  {
    const top = DECK + FLOOR_UP, flat = (x0, x1, d0, d1) => {
      const g = panel(d1 - d0, x1 - x0).rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
      pile.put(deck, g, [(x0 + x1) / 2, top, -(d0 + d1) / 2]);
      pile.put(lining, panel(d1 - d0, x1 - x0).rotateX(Math.PI / 2).rotateY(Math.PI / 2), [(x0 + x1) / 2, DECK - 0.05, -(d0 + d1) / 2]);
    };
    flat(W0, EDGE, D0, D1);
    flat(EDGE, STAIR.x, BACK, D1);
    flat(STAIR.x, W1, STAIR.to, D1);
    for (let d = D0 + 0.35; d < D1 - 0.1; d += 0.58) across(dark, [[W0, DECK - 0.12, -d], [EDGE, DECK - 0.12, -d]], 0.1, 0.14, { c: 0 });
    for (let x = EDGE + 0.4; x < STAIR.x; x += 0.62) across(dark, [[x, DECK - 0.12, -BACK], [x, DECK - 0.12, -D1]], 0.1, 0.14, { c: 0 });
    across(oak, [[EDGE + 0.02, DECK - 0.13, -D0], [EDGE + 0.02, DECK - 0.13, -BACK - 0.08]], 0.16, 0.27, { c: 0.024 });
    across(oak, [[EDGE - 0.06, DECK - 0.13, -BACK], [STAIR.x + 0.06, DECK - 0.13, -BACK]], 0.16, 0.27, { c: 0.024 });
    across(oak, [[STAIR.x, DECK - 0.13, -STAIR.to], [W1, DECK - 0.13, -STAIR.to]], 0.12, 0.24, { c: 0.02 });
    // Posts, their feet on stone, and the braces that spread at their heads.
    const post = (x, d, ways) => {
      across(oak, [[x, 0.14, -d], [x, DECK - 0.25, -d]], 0.17, 0.17, { c: 0.03 });
      pile.put(stone, timber([[x, 0, -d], [x, 0.15, -d]], 0.27, 0.27, { c: 0.03, ends: true }), [0, 0, 0]);
      blot.put(x, -d, 0.62, 0.62);
      for (const [dx, dd] of ways) across(oak, Array.from({ length: 6 }, (_, i) => { const t = i / 5, a = (t * Math.PI) / 2; return [x + dx * 0.72 * (1 - Math.cos(a)), 1.92 + 0.74 * Math.sin(a), -d - dd * 0.72 * (1 - Math.cos(a))]; }), 0.1, 0.12, { c: 0 });
    };
    for (const d of [5, 7.9, 10.8]) post(EDGE, d, [[0, 1], [0, -1]]);
    post(EDGE, BACK, [[0, -1], [1, 0]]);
    for (const x of [-3.9, -1.6]) post(x, BACK, [[1, 0], [-1, 0]]);
    // The rail: posts, a hand-worn top, square bars.
    const rail = (a, b, y0 = DECK, y1 = DECK) => {
      const run = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(run / 0.19));
      const at = (t, y) => [mix(a[0], b[0], t), mix(y0, y1, t) + y, -mix(a[1], b[1], t)];
      across(pale, [at(0, 1.0), at(0.5, 0.994), at(1, 1.0)], 0.075, 0.055, { c: 0.018 });
      across(oak, [at(0, 0.12), at(1, 0.12)], 0.06, 0.05, { c: 0.01 });
      for (let k = 1; k < n; k += 1) across(oak, [at(k / n, 0.12), at(k / n, 0.98)], 0.034, 0.034, { c: 0 });
    };
    const newel = (x, d, y = DECK, foot = 0) => {
      across(oak, [[x, y - foot, -d], [x, y + 1.08, -d]], 0.11, 0.11, { c: 0.018 });
      pile.put(knob, turned(y ? [[0.03, 0], [0.058, 0.012], [0.058, 0.026], [0.032, 0.044], [0.05, 0.078], [0.058, 0.11], [0.044, 0.148], [0, 0.166]] : [[0.05, 0], [0.07, 0.012], [0.07, 0.026], [0.038, 0.04], ...Array.from({ length: 9 }, (_, k) => { const a = -0.95 + k * 0.315; return [0.063 * Math.cos(Math.min(a, Math.PI / 2)), 0.1 + 0.063 * Math.sin(a)]; })], y ? 14 : 20), [x, y + 1.08, -d]);
    };
    const stops = [3.36, 5, 7.9, 10.8, BACK];
    for (let k = 0; k < 4; k += 1) { rail([EDGE, stops[k]], [EDGE, stops[k + 1]]); newel(EDGE, stops[k + 1]); }
    const back = [EDGE, -3.9, -1.6, STAIR.x];
    for (let k = 0; k < 3; k += 1) { rail([back[k], BACK], [back[k + 1], BACK]); newel(back[k + 1], BACK); }
    rail([STAIR.x, BACK], [STAIR.x, STAIR.to]);
    newel(STAIR.x, STAIR.to, DECK, 0.3);
    newel(STAIR.x, STAIR.from + 0.06, 0);
    rail([STAIR.x, STAIR.from + 0.06], [STAIR.x, STAIR.to], 0.02, DECK);
    // The stair: treads worn in the middle, risers, a string either side.
    const go = (STAIR.to - STAIR.from) / STAIR.steps, up = DECK / STAIR.steps;
    for (let k = 0; k < STAIR.steps; k += 1) {
      const y = (k + 0.5) * up + 0.004, d = STAIR.from + k * go;
      across(pale, [[STAIR.x, y - 0.02, -d - go / 2], [1.0, y - 0.026, -d - go / 2], [W1, y - 0.02, -d - go / 2]], go + 0.045, 0.04, { c: 0.012 });
      pile.put(dark, panel(W1 - STAIR.x, up), [(W1 + STAIR.x) / 2, y - 0.04 - up / 2, -d - 0.01]);
    }
    across(oak, [[STAIR.x, -0.06, -STAIR.from - 0.05], [STAIR.x, DECK - 0.1, -STAIR.to]], 0.06, 0.32, { c: 0.012 });
  }

  ///////////////
  // The racks
  ///////////////
  const boots = shoes((m) => lit(m, 'racks'), { places: [10, 28] });
  const card = canvasTex(128, 128, (pen, S) => {
    pen.fillStyle = '#DAD2C6';
    pen.fillRect(0, 0, S, S);
    for (let k = 0; k < 500; k += 1) { pen.fillStyle = k % 2 ? rgb(60, 44, 28, 0.1) : rgb(255, 250, 240, 0.14); pen.fillRect(scatter(k * 3) * S, scatter(k * 7) * S, 3 + 14 * scatter(k), 1.2); }
    pen.strokeStyle = rgb(255, 248, 232, 0.55);
    pen.lineWidth = 3;
    pen.strokeRect(1, 1, S - 2, S - 2);
    pen.fillStyle = '#F6EEDC';
    pen.fillRect(38, 44, 52, 38);
    pen.strokeStyle = '#6A2A1E';
    pen.lineWidth = 1.5;
    pen.strokeRect(41, 47, 46, 32);
    pen.fillStyle = rgb(40, 28, 18, 0.8);
    for (const [y, w] of [[54, 30], [61, 36], [68, 22]]) pen.fillRect(46, y, w, 2.4);
  });
  const cardboard = ['#8E6A44', '#6E3A2C', '#B8A480', '#46584F'].map((c) => lit(Object.assign(std(c, { flat: false, rough: 0.85 }), { map: card }), 'racks'));
  let seed = 1;
  const next = () => scatter((seed += 1) * 1.37);
  // Each wall's own way of reckoning: along it, up, and out from it; and which way it faces.
  const WALLS = {
    left: [(run, y, out) => [W0 + out, y, -run], Math.PI / 2], right: [(run, y, out) => [W1 - out, y, -run], -Math.PI / 2],
    front: [(run, y, out) => [run, y, -D0 - out], Math.PI], back: [(run, y, out) => [run, y, -D1 + out], 0],
    passageLeft: [(run, y, out) => [-1.1 + out, y, -run], Math.PI / 2], passageRight: [(run, y, out) => [1.1 - out, y, -run], -Math.PI / 2],
    under: [(run, y, out) => [0.74 - out, y, -run], -Math.PI / 2],
  };
  const COMMON = ['army', 'army', 'army', 'walking', 'walking', 'brogue', 'chelsea', 'strapped', 'strapped', 'riding', 'riding', 'welly', 'cowboy', 'button', 'canvas', 'canvas', 'suede', 'suede', 'spat', 'fur', 'clog', 'poulaine', 'space', 'army', 'walking', 'brogue', 'brogue', 'chelsea', 'chelsea', 'strapped', 'riding', 'welly', 'button', 'cowboy'];
  const WORN = ['army', 'army', 'walking', 'walking', 'brogue', 'chelsea', 'strapped', 'riding', 'riding', 'welly', 'welly', 'canvas', 'cowboy', 'suede', 'button'];
  // One pair on a shelf, its middle at run: toes out as a rule, some turned, some lying down.
  function pair(wall, make, run, y, deep, { mud = 0, dust = 0, size = 1, shade = 1, odd = next(), dye } = {}) {
    const [spot, face] = WALLS[wall], w = (MAKES[make].rows[1][3] * 2 + 0.012) * size, long = MAKES[make].rows[1][1] * size;
    const colour = dye ?? MAKES[make].dyes[Math.floor(next() * MAKES[make].dyes.length)];
    const lean = MAKES[make].rows.at(-1)[0] > 0.24 && !['space', 'fur'].includes(make) ? 0.045 : 0.006;
    for (const s of [-1, 1]) {
      const heelOut = odd > 0.92, side = odd > 0.84 && !heelOut;
      const yaw = face + (heelOut ? Math.PI : side ? (next() > 0.5 ? 1 : -1) * 1.45 : 0) + (next() - 0.5) * 0.34;
      const out = heelOut ? deep - 0.02 - 0.085 * size : side ? deep * 0.5 + s * 0.055 : Math.max(0.09, deep - 0.012 - long - 0.03 * next());
      // Seen from the front the left shoe stands on the wearer's left: +x of a shoe whose toe is +z.
      const x = side ? 0 : s * (w / 2 + 0.006 * next());
      boots.put({ make, right: s < 0, at: spot(run + (wall === 'front' ? -x : x) * (face === Math.PI / 2 ? -1 : 1), y, out), yaw, size, dye: colour, mud, dust, shade: shade * (0.8 + 0.2 * next()), lean: [(next() - 0.5) * lean * 2, (next() - 0.6) * lean] });
    }
  }
  // One shelf filled from end to end, whatever fits under the next.
  function fill(wall, y, from, to, clear, deep, how = {}) {
    const fits = (how.of ?? COMMON).filter((make) => tallOf(make) * (how.size ?? 1) < clear - 0.012), high = fits.filter((make) => tallOf(make) > clear * 0.6), wants = !high.length ? fits : [...fits, ...high, ...high, ...high, ...high, ...high];
    let run = from + 0.03;
    while (run < to - 0.16) {
      const make = wants[Math.floor(next() * wants.length)], size = (how.size ?? 1) * (0.93 + 0.13 * next());
      const odd = next(), side = odd > 0.84 && odd <= 0.92, step = side ? 0.32 : (MAKES[make].rows[1][3] * 4 + 0.03) * size;
      if (run + step > to - 0.01) break;
      const luck = next();
      if (luck < 0.03 && clear > 0.2) {                                                         // a box or two, or nothing at all
        const [spot, face] = WALLS[wall], m = cardboard[Math.floor(next() * 4)], h = 0.1 + 0.03 * next();
        for (let k = 0; k < (clear > 0.3 ? 1 + Math.round(next()) : 1); k += 1) {
          const turn = face + (next() - 0.5) * 0.2;
          pile.put(m, new THREE.BoxGeometry(0.2, h, 0.3), spot(run + 0.12, y + h / 2 + k * (h + 0.012), deep / 2), [0, turn, 0]);
          pile.put(m, new THREE.BoxGeometry(0.212, 0.034, 0.312), spot(run + 0.12, y + h - 0.01 + k * (h + 0.012), deep / 2), [0, turn, 0]);
        }
        run += 0.27;
      } else if (luck > 0.955) run += 0.16 + 0.2 * next();
      else {
        pair(wall, make, run + step / 2, y, deep, { ...how, size, odd, mud: next() < (how.muddy ?? 0.35) ? 0.015 + 0.09 * next() ** 2 : 0, dust: (how.dust ?? 0.3) * (0.4 + next()) });
        run += step + 0.012 + 0.05 * next() ** 2;
      }
    }
  }
  // A shelf's board from end to end, its uprights every so far, and what stands on it.
  const board = (wall, y, from, to, deep, m = rack) => { const [spot] = WALLS[wall]; pile.put(m, timber([spot(from, y - 0.014, deep / 2), spot(to, y - 0.014, deep / 2)], deep, 0.028, { c: y > 2.3 && wall === 'front' ? 0 : 0.005 }), [0, 0, 0]); };
  const upright = (wall, run, y0, y1, deep) => { const [spot] = WALLS[wall], sideways = wall === 'front' || wall === 'back'; pile.put(rack, timber([spot(run, y0, deep / 2), spot(run, y1, deep / 2)], sideways ? 0.045 : deep, sideways ? deep : 0.045, { c: y0 > 1 ? 0 : 0.007 }), [0, 0, 0]); };
  const stood = (wall, y, spans, clear, deep, how) => {
    for (const [from, to, posts] of spans) {
      board(wall, y, from, to, deep);
      const stops = [from, ...posts.filter((p) => p > from + 0.1 && p < to - 0.1), to];
      for (let k = 0; k < stops.length - 1; k += 1) fill(wall, y, stops[k] + 0.03, stops[k + 1] - 0.03, clear, deep, how);
    }
  };
  const every = (from, to, about) => { const n = Math.max(1, Math.round((to - from) / about)); return Array.from({ length: n + 1 }, (_, k) => from + ((to - from) * k) / n); };
  const levels = (from, to, gaps) => { const out = []; let y = from, k = 0; while (y + 0.2 < to) { const gap = Math.min(gaps[k % gaps.length], to - y); out.push([y, gap]); y += gap; k += 1; } return out; };
  const GAPS = [0.49, 0.29, 0.25, 0.35, 0.23, 0.43, 0.26];
  const DEEP = 0.36;
  {
    // Down the passage, either side of whoever comes in: the ones worn yesterday.
    for (const [wall, from, to] of [['passageLeft', 1.32, 2.94], ['passageRight', 0.56, 2.94]]) {
      const posts = every(from, to, 0.85);
      for (const [y, clear] of levels(0.1, 2.3, [0.5, 0.36, 0.33, 0.3, 0.38, 0.3])) stood(wall, y, [[from, to, posts]], clear, 0.28, { muddy: y < 1 ? 0.8 : 0.4, dust: 0.05, size: 0.94, of: WORN });
      for (const p of posts) upright(wall, p, 0, PASSAGE, 0.28);
    }
    // The left wall, under the balcony and over it; the cobbler has the stretch between.
    const low = every(6.75, 13.5, 1.12), high = every(3.42, 13.5, 1.12);
    for (const [y, clear] of levels(0.1, 2.72, [0.48, 0.42, 0.3, 0.34, 0.28, 0.4])) stood('left', y, [[6.75, 13.5, low]], clear, DEEP, { muddy: 0.5, dust: 0.25 });
    for (const [y, clear] of levels(DECK + 0.1, 5.32, [0.5, 0.33, 0.3, 0.42, 0.27, 0.36])) stood('left', y, [[3.42, 13.5, high]], clear, DEEP, { muddy: 0.15, dust: 0.7 });
    for (const p of low) upright('left', p, 0, 2.74, DEEP);
    for (const p of high) upright('left', p, DECK, 5.4, DEEP);
    // The wall with the way in: from the floor to the roof, shorter as the gable narrows.
    const posts = every(-7.6, -1.24, 1.06), over = every(-1.24, 1.6, 1.0);
    for (const [y, clear] of levels(0.1, 7.5, GAPS)) {
      const reach = y + clear < EAVES ? 9 : 5 - (y + clear - EAVES) / SLOPE, from = Math.max(-7.6, RIDGE - reach + 0.05), to = Math.min(y < PASSAGE + 0.3 ? -1.24 : 1.6, RIDGE + reach - 0.05);
      const crossing = y > DECK - 0.35 && y < DECK + 0.02;                                        // the balcony comes through here
      if (to - from > 0.4) stood('front', y, [[crossing ? EDGE + 0.12 : from, to, [...posts, ...over]]], clear, DEEP, { muddy: y < 1.5 ? 0.5 : 0.1, dust: y < 2.4 ? 0.2 : 0.85 });
    }
    for (const p of [...posts, ...over.slice(1)]) upright('front', p, p > -1.2 ? PASSAGE + 0.3 : 0, Math.min(7.6, roofAt(p) - 0.1), DEEP);
    // The right wall, up over the stair.
    const right = every(3.42, 13.5, 1.12), stairTop = (d) => (d < STAIR.from ? 0 : Math.min(DECK, (DECK * (d - STAIR.from)) / (STAIR.to - STAIR.from)) + 0.1);
    for (const [y, clear] of levels(0.1, 5.32, GAPS)) {
      const to = y > DECK + 0.08 ? 13.5 : Math.min(13.5, STAIR.from + ((y - 0.2) / DECK) * (STAIR.to - STAIR.from));
      if (to > 3.8) stood('right', y, [[3.42, to, right]], clear, DEEP, { muddy: 0.25, dust: y < 2 ? 0.15 : 0.5 });
    }
    for (const p of right) upright('right', p, stairTop(p), 5.4, DEEP);
    // Under the stair.
    const wedge = every(6.6, 13.5, 1.15);
    for (const [y, clear] of levels(0.08, 2.72, [0.46, 0.4, 0.36, 0.42, 0.34, 0.4])) {
      const from = STAIR.from + ((y + 0.42) / DECK) * (STAIR.to - STAIR.from) + 0.1;
      if (from < 12.9) stood('under', y, [[Math.max(6.6, from), 13.5, wedge]], clear, DEEP, { muddy: 0.7, dust: 0.15, of: y < 0.2 ? ['welly', 'welly', 'army', 'strapped'] : undefined });
    }
    for (const p of wedge) upright('under', p, 0, Math.min(2.72, stairTop(p) - 0.25), DEEP);
    const side = new THREE.Shape([[STAIR.from + 0.4, 0], [13.6, 0], [13.6, 2.75], [STAIR.to, 2.75]].map((p) => new THREE.Vector2(...p)));
    pile.put(rackBack, new THREE.ShapeGeometry(side).rotateY(-Math.PI / 2).scale(1, 1, -1).scale(-1, 1, 1), [0.74, 0, 0]);
    // On the balcony, either side of the window.
    for (const [from, to] of [[-7.6, -5.32], [-0.68, 1.6]]) {
      const ends = every(from, to, 1.1);
      for (const [y, clear] of levels(DECK + 0.1, 5.3, [0.38, 0.5, 0.31, 0.36, 0.28, 0.4])) stood('back', y, [[from, to, ends]], clear, DEEP, { muddy: 0.2, dust: 0.6 });
      for (const p of ends) upright('back', p, DECK, 5.4, DEEP);
    }
    // Boards behind them all.
    const behind = (wall, from, to, y0, y1) => { const [spot, face] = WALLS[wall]; pile.put(rackBack, panel(y1 - y0, to - from).rotateZ(Math.PI / 2), spot((from + to) / 2, (y0 + y1) / 2, 0.012), [0, face, 0]); };
    behind('left', 6.75, 13.5, 0, 2.74);
    behind('left', 3.42, 13.5, DECK, 5.4);
    behind('right', 3.42, 13.5, 0, 5.4);
    behind('front', -7.6, -1.24, 0, 5.4);
    behind('front', -1.24, 1.6, PASSAGE + 0.3, 5.4);
    behind('back', -7.6, -5.32, DECK, 5.4);
    behind('back', -0.68, 1.6, DECK, 5.4);
  }
  // The portal the passage comes out by.
  for (const s of [-1, 1]) across(oak, [[s * 1.16, 0, -D0 - 0.12], [s * 1.16, PASSAGE + 0.1, -D0 - 0.12]], 0.16, 0.26, { c: 0.025 });
  across(oak, [[-1.45, PASSAGE + 0.13, -D0 - 0.14], [1.45, PASSAGE + 0.13, -D0 - 0.14]], 0.3, 0.27, { c: 0.03, ends: true });

  const things = furnish({ room, lit, own, timber, pile, blot, boots, iron, brass, oak, pale, dark, stone, slate, plain, places: { stove: STOVE, out: OUT, great: GREAT, wheel: CHANDELIER, bench: BENCH_LAMP, passage: DOOR_LAMP, pegs: PEG_LAMP, upper: UPPER_LAMP, bucket: [-5.25, -11.3], settle: [-5.15, -8.95] } });

  pile.done();
  blot.done();
  const eyeAt = [0, 1.7, -0.5];
  const shared = boots.done(room, eyeAt);
  // The shaft off the hub runs up through where this hall stands. Neither is ever seen from the other,
  // so while the feet are in here the hub's zone is not drawn, and while they are by the hub this is not.
  const inside = new THREE.Group();
  inside.add(...room.children);
  room.add(inside);
  let hub = null;

  // The fire gutters, the lamps breathe, the rain runs; now and then the sky over the hills lights up.
  const base = lit.lamps.map((tint) => tint.clone());
  const seen = new THREE.Vector3(), was = new THREE.Vector3(...eyeAt), facing = new THREE.Vector3(), faced = new THREE.Vector3(0, 0, -1);
  return {
    idle(t, drive) {
      things.idle(t);
      const near = t % 27;
      own.flash.value = t < 1 ? 0 : Math.max(0, Math.exp(-near * 7) * (0.55 + 0.45 * Math.sin(near * 60)) + 0.75 * Math.exp(-Math.abs(near - 0.42) * 14) * (near > 0.3 ? 1 : 0));
      const lick = 0.86 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.07 * Math.sin(t * 17.7 + 1) + 0.05 * Math.sin(t * 1.3);
      lit.lamps[0].copy(base[0]).multiplyScalar(lick);
      for (const k of [1, 2, 3, 4, 5]) lit.lamps[k].copy(base[k]).multiplyScalar(0.95 + 0.04 * Math.sin(t * (9 + k)) * Math.sin(t * 2.3 + k));
      const feet = drive?.feet;
      if (!feet) return;
      seen.set(feet.x, feet.y + 1.7, feet.z).applyMatrix4(ctx.toRoom);
      if (!hub) { let top = room; while (top.parent) top = top.parent; hub = top.getObjectByName('zone:hall'); }
      const here = seen.z < 0.6 && seen.z > -D1 && seen.x > W0 && seen.x < W1;
      if (hub && here) hub.visible = false;                                                     // the ship settles anew each frame what is drawn, so it is back at the first step outside
      inside.visible = here || feet.z < HALLS.loopEast[0][1] + 0.4;
      facing.set(-Math.sin(feet.yaw ?? 0), 0, -Math.cos(feet.yaw ?? 0)).transformDirection(ctx.toRoom);
      if (here && (seen.distanceToSquared(was) > 0.06 || facing.dot(faced) < 0.98)) { was.copy(seen); faced.copy(facing); shared.sort(seen.toArray(), [facing.x, facing.z]); }
    },
  };
}
