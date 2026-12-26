// The boot cupboard, behind its sonic door (kit.js has the room's coordinates): a low passage of boots
// that opens on a timbered hall, its racks full to the roof with nine hundred years of footwear. A
// stove lights it, rain runs down its great window and throws the leads' shadow over wet flags, a
// stair goes up to a balcony, a cobbler has gone for tea, and one boot is too big for any shelf.
import { THREE, std, basic, canvasTex, lighting, panel, tiling, shadows, shell, heap, scatter, FLOOR_UP } from './kit.js';
import { metal } from '../../worn.js';
import { TAU, disc, roundel } from '../../kit.js';
import { MAKES, NOISE, shoes, tallOf } from './kitchen-boots.js';
import { furnish, turned } from './kitchen-things.js';
import { framing, glazing, oaken, rubble } from './kitchen-window.js';
import { prizes } from './kitchen-prizes.js';
import { cards, posted } from './kitchen-fittings.js';
import { shine, shineOn } from '../../self.js';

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
  if (p.y < 2.76 && d > 3.0) k *= 1.0 - 0.2 * max(smoothstep(-5.7, -7.3, p.x), smoothstep(11.6, 13.3, d));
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

// The window's own timber and leads: the panes light the faces that turn to them, and lie in what is wet or bright.
const BESIDE = `
  {
    float off = max(vInRoom.z - (${f(PANE.z)}), 0.0);
    got += moon * 0.075 * (1.0 + 3.0 * flash) * body * shade * (0.35 + 0.65 * max(0.0, 1.0 - abs(plane.z))) * (exp(-off / 0.05) + 0.12 * exp(-off / 0.22) * max(plane.y, 0.0));
    vec3 r = reflect(-eye, n);
    if (r.z < -0.02) { vec2 hit = (vInRoom + r * ((${f(PANE.z)} - vInRoom.z) / r.z)).xy; got += moon * 0.16 * (1.0 + 4.0 * flash) * lights(hit, 0.02 + 0.3 * roughnessFactor) * sharp * sharp * (0.06 + 0.94 * pow(1.0 - max(dot(n, eye), 0.0), 4.0)); }
  }
`;

// Returns lit(material, how): how 'pane' for the window's frame, 'racks' for what stands in them, 'flat' for timber with true flat faces, 'floor' for the wet flags. It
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
          { vec3 to = vec3(-3.4, 0.5, -7.6) - vInRoom; float far = length(to); to /= far; got += lampTint[0] * (0.27 + 0.13 * smoothstep(-5.6, -7.0, vInRoom.x) * smoothstep(2.9, 2.6, vInRoom.y)) / (1.0 + 0.06 * far * far) * shade * body * max((dot(n, to) + 0.4) / 1.4, 0.0); }
          { vec3 to = vec3(0.0, 1.5, -0.4) - vInRoom; float far = length(to); to /= far; got += lampTint[2] * 0.22 / (1.0 + 0.5 * far * far) * smoothstep(-3.6, -3.0, vInRoom.z) * shade * body * max((dot(n, to) + 0.4) / 1.4, 0.0); }
          got += moon * ${how.includes('iron') ? '0.25' : how.includes('flat') ? '0.62' : '1.0'} * (1.0 + 2.5 * flash) * smoothstep(0.0, 0.15, dot(plane, MOON)) * moonlit(vInRoom) * (body * max(dot(n, MOON), 0.0) + gloss * pow(max(dot(n, normalize(MOON + eye)), 0.0), power) * (0.2 + 1.8 * sharp * sharp));
          ${how === 'floor' ? MIRROR : how === 'pane' ? BESIDE : ''}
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

// Stone flags, no two of a size, worn hollow; the second picture beside it is their height (red) and
// how rough they are (green): wet lies in the hollows and shines.
function flagsPictures(plain) {
  const fine = plain ? 1024 : 2048;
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
  const colour = canvasTex(fine, fine, (pen, S) => {
    pen.fillStyle = '#1C1611';
    pen.fillRect(0, 0, S, S);
    for (const flag of laid) for (const dx of [0, 1]) {
      const { x, y, w, h, seed } = flag;
      pen.save();
      outline(pen, S, flag, dx, 0.0035);
      pen.fillStyle = 'hsl(' + (26 + scatter(seed) * 16) + ',' + (6 + scatter(seed + 1) * 9) + '%,' + (34 + scatter(seed + 2) * 13) + '%)';
      pen.fill();
      pen.clip();
      for (let n = 0; n < (plain ? 260 : 900); n += 1) {
        const px = (x + dx + scatter(seed + n * 3) * w) * S, py = (y + scatter(seed + n * 5 + 1) * h) * S;
        pen.fillStyle = n % 3 ? rgb(24, 18, 13, 0.2) : rgb(232, 218, 192, 0.15);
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
        const crack = n === 0 && scatter(seed * 3) > 0.9;
        if (n === 0 && !crack) continue;
        pen.strokeStyle = crack ? rgb(12, 8, 5, 0.62) : n % 2 ? rgb(18, 12, 8, 0.09) : rgb(230, 216, 190, 0.07);
        pen.lineWidth = crack ? 1.3 : 6 + 22 * scatter(seed + n);
        pen.beginPath();
        let px = x + dx + w * scatter(seed + n * 40), py = y;
        pen.moveTo(px * S, py * S);
        while (py < y + h) { py += 0.012; px += (scatter(seed * 7 + py * 900 + n) - 0.5) * 0.018 + 0.003 * (scatter(seed + n) - 0.5); pen.lineTo(px * S, py * S); }
        pen.stroke();
      }
      // The mason's chisel, all one way on each; a shell or two that was mud before there were feet; its edges knocked off.
      if (!plain) {
        const way = 0.5 + 0.7 * scatter(seed + 4), [ox, oy] = [(x + dx) * S, y * S];
        for (let n = 0; n < 240; n += 1) { const px = ox + scatter(seed + n * 11) * w * S, py = oy + scatter(seed + n * 13) * h * S, l = 6 + 20 * scatter(n * 3); pen.strokeStyle = n % 2 ? rgb(16, 10, 6, 0.16) : rgb(238, 224, 198, 0.13); pen.lineWidth = 1 + 1.2 * scatter(n); pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + Math.cos(way) * l, py + Math.sin(way) * l); pen.stroke(); }
        if (scatter(seed + 9) > 0.94) { const px = ox + (0.3 + 0.4 * scatter(seed + 6)) * w * S, py = oy + (0.3 + 0.4 * scatter(seed + 7)) * h * S; for (const [ink, o] of [[rgb(20, 13, 8, 0.6), 0], [rgb(236, 222, 196, 0.4), 2]]) { pen.strokeStyle = ink; pen.lineWidth = 3; pen.beginPath(); for (let q = 0; q < 60; q += 1) { const a = q * 0.28, r = 3 + q * 0.62; pen.lineTo(px + o + Math.cos(a) * r, py + o + Math.sin(a) * r); } pen.stroke(); } }
        for (let n = 0; n < 9; n += 1) { const side = Math.floor(scatter(seed + n * 21) * 4), t = scatter(seed + n * 23), px = ox + (side % 2 ? t * w : side ? w : 0) * S, py = oy + (side % 2 ? (side > 1 ? h : 0) : t * h) * S, r = 5 + 13 * scatter(seed + n * 27); pen.fillStyle = rgb(24, 17, 12, 0.6); pen.beginPath(); for (let q = 0; q < 7; q += 1) pen.lineTo(px + Math.cos(q * 0.9) * r * (0.6 + 0.6 * scatter(n + q * 3)), py + Math.sin(q * 0.9) * r * (0.6 + 0.6 * scatter(n * 3 + q))); pen.fill(); }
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
  let window = null;

  // What things are made of.
  const wood = (color, rough = 0.72, how = '') => lit(oaken(color, { rough }), how + ' flat'), boarded = (color, rough, how = '') => lit(oaken(color, { rough, laid: true }), how + ' flat');
  const oak = wood('#705842'), rack = wood('#7A6650', 0.64, 'racks'), rackBack = boarded('#4C3F32', 0.9, 'racks'), dark = wood('#392D22', 0.62), pale = wood('#957F61', 0.52), knob = pale;
  const deck = boarded('#6B5B48', 0.56), roof = boarded('#483B2E', 0.9), lining = boarded('#584A3A', 0.7);
  const stone = lit(rubble('#8D8574')), dressed = lit(rubble('#9C927F', { dressed: true }));
  const flags = flagsPictures(plain);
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
      const z = -d, beam = (points, w, h, c = 0.025, ends = false) => pile.put(oak, timber(points, w, h, { c, ends }), [0, 0, 0]);
      for (const s of [-1, 1]) {
        const X = (out) => RIDGE + s * out;
        beam([[X(5), roofAt(X(5)) - 0.13, z], [X(0), roofAt(RIDGE) - 0.13, z]], 0.22, 0.26);
        beam([[X(4.86), 4.2, z], [X(4.86), 5.45, z]], 0.2, 0.22);
        beam([[X(5), 5.36, z], [X(3.0), 5.36, z]], 0.24, 0.26, 0.025, true);                     // the hammerbeam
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
    const LEDGE = 5.43, FAR = 4.98;                   // over the racks the thick of it goes on out to the side walls, and carries the roundels
    const outline = new THREE.Shape([[-5.3, 2.9], [-0.7, 2.9], [-0.7, LEDGE], [RIDGE + FAR, LEDGE], [RIDGE + FAR, roofAt(RIDGE + FAR)], [RIDGE, roofAt(RIDGE)], [RIDGE - FAR, roofAt(RIDGE - FAR)], [RIDGE - FAR, LEDGE], [-5.3, LEDGE]].map((p) => new THREE.Vector2(...p)));
    for (const s of [-1, 1]) pile.put(stone, panel(FAR - 2.3, D1 - face).rotateX(Math.PI / 2), [RIDGE + s * (FAR + 2.3) / 2, LEDGE, -(D1 + face) / 2]);
    const N = 24, ring = [[PANE.x - half, PANE.y0 - 0.1], ...Array.from({ length: N + 1 }, (_, k) => { const x = PANE.x - half + (k / N) * 2 * half; return [x, edge(x)]; }), [PANE.x + half, PANE.y0 - 0.1]];
    const glass = [[PANE.x - PANE.half, PANE.y0], ...Array.from({ length: N + 1 }, (_, k) => { const x = PANE.x - PANE.half + (k / N) * 2 * PANE.half; return [x, crown(x)]; }), [PANE.x + PANE.half, PANE.y0]];
    outline.holes.push(new THREE.Path(ring.map((p) => new THREE.Vector2(...p))));
    pile.put(stone, new THREE.ShapeGeometry(outline), [0, 0, -face]);
    const g = splay(ring.map(([x, y]) => [x, y, -face]), glass.map(([x, y]) => [x, y, PANE.z]));
    pile.put(dressed, g, [0, 0, 0]);
    window = glazing({ PANE, crown, own, plain, tints: [lit.lamps[0], lit.lamps[3], lit.lamps[5]], lamps: [FIRE, CHANDELIER, UPPER_LAMP].map(([x, y, z]) => vec([x - PANE.x, y, z - PANE.z])) });
    room.add(window.mesh);
    framing({ pile, lit, PANE, crown, glass, half, plain });
    // The ship's own roundels, let into the gable either side of it and over the way in, burning low.
    const fins = lit(Object.assign(std('#FFFFFF', { flat: false, rough: 0.4, metal: 0.35, emissive: '#3A2412' }), { map: ctx.mats.fins.map, emissiveMap: ctx.mats.fins.map }));
    const lens = basic('#D8A878');
    lens.map = ctx.mats.lens.map;
    const { frame, lens: eye } = roundel(0.34, 0.05);
    for (const s of [-1, 1]) for (const [x, y] of [[2.62, 5.98], [2.05, 7.22]]) for (const [m, part, up] of [[fins, frame, 0], [lens, eye, 0.012]]) pile.put(m, part, [RIDGE + s * (x + (x > 2.5 ? 0.18 : 0)), y, -face + up], [0, 0, 0], [1, 1, 1]);
  }

  ///////////////
  // The balcony, and the stair to it
  ///////////////
  const across = (m, points, w, h, how) => pile.put(m, timber(points, w, h, how), [0, 0, 0]);
  {
    const top = DECK + FLOOR_UP, flat = (x0, x1, d0, d1) => {
      const g = panel(d1 - d0, x1 - x0), { uv } = g.attributes;
      // Its three pieces are one floor: the boards run on from each to the next, a whole one at the edge of it.
      for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) + d0 - BACK + 18, uv.getY(i) - x1 + 20);
      g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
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
      posted({ pile, oak, iron, pale }, x, d, Math.round(d * 3 - x * 2));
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
      const baluster = plain ? null : turned([[0.015, 0], [0.018, 0.03], [0.011, 0.055], [0.0215, 0.2], [0.0105, 0.36], [0.0175, 0.62], [0.0115, 0.72], [0.0155, 0.86]], 6);
      for (let k = 1; k < n; k += 1) if (plain) across(oak, [at(k / n, 0.12), at(k / n, 0.98)], 0.034, 0.034, { c: 0 }); else pile.put(oak, baluster, at(k / n, 0.12));
    };
    const newel = (x, d, y = DECK, foot = 0) => {
      across(oak, [[x, y - foot, -d], [x, y + 1.08, -d]], 0.11, 0.11, { c: 0.018 });
      pile.put(knob, turned(y ? [[0.03, 0], [0.058, 0.012], [0.058, 0.026], [0.032, 0.044], [0.05, 0.078], [0.058, 0.11], [0.044, 0.148], [0, 0.166]] : [[0.05, 0], [0.07, 0.012], [0.07, 0.026], [0.038, 0.04], ...Array.from({ length: 7 }, (_, k) => { const a = -0.95 + k * 0.42; return [0.063 * Math.cos(Math.min(a, Math.PI / 2)), 0.1 + 0.063 * Math.sin(a)]; })], y ? 11 : 18), [x, y + 1.08, -d]);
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
  const card1 = cards({ lit, brass, pile });
  const boots = shoes((m) => lit(m, 'racks'), { places: [8, 15] });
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
      for (let k = 0; k < stops.length - 1; k += 1) {
        fill(wall, y, stops[k] + 0.03, stops[k + 1] - 0.03, clear, deep, how);
        // What stands there, or stood there once, on a card at the shelf's edge.
        const [spot, face] = WALLS[wall], run = stops[k + 1] - stops[k];
        if (run > 0.5 && scatter(y * 31 + from + k * 7.3) > (y > 0.3 && y < 2.4 ? 0.36 : 0.62)) card1(spot(mix(stops[k], stops[k + 1], 0.3 + 0.4 * scatter(y * 17 + k)), y - 0.014, deep), face);
      }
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
    // On the balcony, left of the window; to its right, at the head of the stair, the best of them have a case.
    for (const [from, to] of [[-7.6, -5.32]]) {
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
  }
  // The portal the passage comes out by.
  for (const s of [-1, 1]) across(oak, [[s * 1.16, 0, -D0 - 0.12], [s * 1.16, PASSAGE + 0.1, -D0 - 0.12]], 0.16, 0.26, { c: 0.025 });
  across(oak, [[-1.45, PASSAGE + 0.13, -D0 - 0.14], [1.45, PASSAGE + 0.13, -D0 - 0.14]], 0.3, 0.27, { c: 0.03, ends: true });

  // Left on the window's sill to dry, by somebody small, and one that has lost its fellow.
  for (const [make, x, size, yaw, dye, mud] of [['welly', -1.62, 0.52, 0.25, '#7E241C', 0.03], ['welly', -1.40, 0.56, -0.12, '#A67C2A', 0.05], ['army', 0.62, 0.60, 0.5, undefined, 0.02]]) for (const s of make === 'army' ? [1] : [-1, 1]) {
    boots.put({ make, right: s < 0, at: [PANE.x + x + s * 0.052, PANE.y0 - 0.008, -13.775], yaw: yaw + s * 0.09, size, dye, mud, dust: 0.1, lean: [s * 0.004, 0] });
  }

  const things = furnish({ room, lit, own, timber, pile, blot, boots, iron, brass, oak, pale, dark, stone, slate, plain, places: { measures: { STAIR, DECK, EDGE }, stove: STOVE, out: OUT, great: GREAT, wheel: CHANDELIER, bench: BENCH_LAMP, passage: DOOR_LAMP, pegs: PEG_LAMP, upper: UPPER_LAMP, bucket: [-5.25, -11.3], settle: [-5.15, -8.95] } });

  const best = prizes(room, [0.48, DECK + FLOOR_UP, -D1 + 0.002]);

  pile.done();
  blot.done();
  const eyeAt = [0, 1.7, -0.5];
  const shared = boots.done(room, eyeAt);
  // Whoever walks here is in what is wet of the flags, and in the great window from the balcony.
  const dim = { sky: '#6A5A48', side: '#6A4428', ground: '#3A2A1C', strong: 1.4 };
  shineOn(room, floor, { level: FLOOR_UP, strong: 0.85, edge: 0.9, soft: 0.018, broken: 0.3, grain: 0.08, by: 'mix(0.6, 1.0, 1.0 - smoothstep(0.12, 0.75, roughnessFactor))', reach: 3, light: dim });
  shine(window.mesh, { strong: 0.34, edge: 0.7, soft: 0.004, ripple: 0.01, reach: 4, light: dim });

  // The fire gutters, the lamps breathe, the rain runs; now and then the sky over the hills lights up.
  const base = lit.lamps.map((tint) => tint.clone());
  const seen = new THREE.Vector3(), was = new THREE.Vector3(...eyeAt), facing = new THREE.Vector3(), faced = new THREE.Vector3(0, 0, -1);
  return {
    idle(t, drive) {
      things.idle(t);
      window.tick(t);
      best.tick(t);
      const near = t % 27;
      own.flash.value = t < 1 ? 0 : Math.max(0, Math.exp(-near * 7) * (0.55 + 0.45 * Math.sin(near * 60)) + 0.75 * Math.exp(-Math.abs(near - 0.42) * 14) * (near > 0.3 ? 1 : 0));
      const lick = 0.86 + 0.1 * Math.sin(t * 7.3) * Math.sin(t * 3.1) + 0.07 * Math.sin(t * 17.7 + 1) + 0.05 * Math.sin(t * 1.3);
      lit.lamps[0].copy(base[0]).multiplyScalar(lick);
      for (const k of [1, 2, 3, 4, 5]) lit.lamps[k].copy(base[k]).multiplyScalar(0.95 + 0.04 * Math.sin(t * (9 + k)) * Math.sin(t * 2.3 + k));
      const feet = drive?.feet;
      if (!feet) return;
      seen.set(feet.x, feet.y + 1.7, feet.z).applyMatrix4(ctx.toRoom);
      const here = seen.z < 0.6 && seen.z > -D1 && seen.x > W0 && seen.x < W1;
      facing.set(-Math.sin(feet.yaw ?? 0), 0, -Math.cos(feet.yaw ?? 0)).transformDirection(ctx.toRoom);
      if (here && (seen.distanceToSquared(was) > 0.06 || facing.dot(faced) < 0.98)) { was.copy(seen); faced.copy(facing); shared.sort(seen.toArray(), [facing.x, facing.z]); }
    },
  };
}
