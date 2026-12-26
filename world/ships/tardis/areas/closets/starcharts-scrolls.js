// The star chart room's rolled charts, some twelve hundred of them, no two alike: plain rolls, rolls on
// turned rollers with knobs of wood, ivory, ebony or brass, and cases of leather, lacquer and brass. Each
// is put down as the box it just fits, and each point of the box works out where the eye's line meets the
// thing itself: a true round at any distance, its edge smoothed by how near the line comes to missing it.
import { THREE, std, canvasTex } from './kit.js';
import { TAU, hash } from './starry.js';

const g3 = (v) => v.toFixed(3);
const vec = (hex) => { const c = new THREE.Color(hex); return `vec3(${g3(c.r)}, ${g3(c.g)}, ${g3(c.b)})`; };
const table = (name, list) => `const vec3 ${name}[${list.length}] = vec3[${list.length}](${list.map(vec).join(', ')});`;

// Ribbons, tapes and cords; the leathers and lacquers of the cases; the woods and bones of the rollers.
const RIBBONS = ['#A01E1C', '#1F4E8A', '#7A2466', '#C0912E', '#1E6A4A', '#B8AE98', '#5A1420', '#2A7A86'];
const HIDES = ['#6E1A16', '#1C3A5E', '#234A32', '#5C3418', '#241C2C', '#7C4A1C', '#0F4A52', '#5A1C48', '#8E1A12', '#101014', '#C8B48A', '#3A2A66'];
const TURNED = ['#7A4422', '#E6D8B4', '#1C1512', '#4E140C', '#C89A4C', '#D8C6A0'];
const SHEETS = 12;
// The wall of holes they lie in: its back, where it begins from the door, how deep it is.
export const FACE = { x: -2, from: 2.46, deep: 0.4 };
const FRONT = FACE.x + FACE.deep - 0.016, LIP = 0.011;   // where its boards are full thick, and half of one

// Twelve papers side by side, each as its back looks once it is rolled: the chart shows through, and years.
function papers() {
  const paper = ['#E8D6AE', '#D8BE8C', '#C09E68', '#F0E6CC', '#1C3560', '#DCC290', '#A67C4C', '#E2CFA2', '#7E97A6', '#EAD9B8', '#B7A57E', '#123A40'];
  return canvasTex(1200, 256, (pen, w, h) => {
    const s = w / SHEETS;
    paper.forEach((tone, k) => {
      const night = k === 4 || k === 11, x0 = k * s;
      pen.save(); pen.beginPath(); pen.rect(x0, 0, s, h); pen.clip();
      pen.fillStyle = tone; pen.fillRect(x0, 0, s, h);
      for (let j = 0; j < 40; j += 1) { const x = x0 + hash(k * 3 + j) * s, y = hash(k * 5 + j * 7) * h, r = 4 + hash(j) * 26, g = pen.createRadialGradient(x, y, 0, x, y, r), dark = night ? '4,10,24' : '96,54,20'; g.addColorStop(0, j % 3 ? 'rgba(' + dark + ',0.22)' : 'rgba(255,244,214,' + (night ? 0.07 : 0.24) + ')'); g.addColorStop(1, 'rgba(' + dark + ',0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2); }
      pen.strokeStyle = night ? 'rgba(232,190,104,0.85)' : k % 3 ? 'rgba(84,48,22,0.34)' : 'rgba(40,72,120,0.36)'; pen.lineWidth = night ? 1.3 : 1;
      for (let j = 0; j < 5; j += 1) { pen.beginPath(); pen.arc(x0 + s * hash(k * 7 + j * 3), h * hash(k + j * 3.3), 12 + j * 9, 0, TAU); pen.stroke(); }
      for (let j = 0; j < 7; j += 1) { pen.beginPath(); pen.moveTo(x0 + s * hash(k + j * 5), h * hash(k * 3 + j)); for (let q = 1; q < 4; q += 1) pen.lineTo(x0 + s * hash(k + j * 5 + q * 11), h * hash(k * 3 + j + q * 0.07)); pen.stroke(); }
      pen.fillStyle = night ? '#FFE3A0' : 'rgba(150,40,24,0.55)';
      for (let j = 0; j < 26; j += 1) { pen.beginPath(); pen.arc(x0 + s * hash(k * 13 + j), h * hash(k * 17 + j * 5), 0.8 + 1.6 * hash(j * 3), 0, TAU); pen.fill(); }
      // Creases across it, and one edge foxed.
      pen.fillStyle = 'rgba(60,34,12,0.16)'; for (let j = 0; j < 3; j += 1) pen.fillRect(x0, h * hash(k * 19 + j), s, 1.5);
      const g = pen.createLinearGradient(0, 0, 0, 26); g.addColorStop(0, 'rgba(70,38,12,0.5)'); g.addColorStop(1, 'rgba(70,38,12,0)'); pen.fillStyle = g; pen.fillRect(x0, 0, s, 26);
      pen.restore();
    });
  });
}

// What an eye's line meets, in the roll's own measure: z along it from its near end, y down.
const MEET = `
${table('ribbons', RIBBONS)}
${table('hides', HIDES)}
${table('turnery', TURNED)}
float bits(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mist(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(bits(i), bits(i + vec2(1.0, 0.0)), f.x), mix(bits(i + vec2(0.0, 1.0)), bits(i + 1.0), f.x), f.y); }
// Each part the line may meet: where, facing which way, and how much of the point it covers, told from how near the
// line comes to missing it. The nearest that covers half the point is what is seen.
float point, reach, cover = 0.0;                    // how wide a point is a metre off, the length of the line's own measure, and what is covered
void met(float at, float c, vec3 face, float part, inout float t, inout vec3 n, inout float id) {
  if (at <= 0.0 || c <= 0.0) return;
  if (c >= 0.5 ? at < t || cover < 0.5 : cover <= 0.0) { t = at; n = face; id = part; }
  cover = max(cover, c);
}
void drum(vec3 o, vec3 d, float r, float h0, float h1, float part, inout float t, inout vec3 n, inout float id) {
  float a = max(dot(d.xy, d.xy), 1e-12), b = dot(o.xy, d.xy), root = sqrt(max(b * b - a * (dot(o.xy, o.xy) - r * r), 0.0)), t0 = (-b - root) / a;
  float over = 1.0 / (abs(d.z) < 1e-6 ? 1e-6 : d.z), ta = (h0 - o.z) * over, tb = (h1 - o.z) * over, t1 = min(ta, tb), at = max(t0, t1);
  float in_ = min((root - b) / a, max(ta, tb)) - at, slope = length(vec2(dFdx(in_), dFdy(in_))) + 1e-9;
  float c = clamp(0.5 + min((r - abs(o.x * d.y - o.y * d.x) / sqrt(a)) / (point * at * reach), in_ / slope), 0.0, 1.0);
  met(at, c, t1 > t0 ? vec3(0.0, 0.0, -sign(d.z)) : vec3(normalize(o.xy + at * d.xy), 0.0), t1 > t0 ? part : part + 0.5, t, n, id);
}
void ball(vec3 o, vec3 d, float r, float mid, float half_, float part, inout float t, inout vec3 n, inout float id) {
  vec3 s = vec3(1.0 / r, 1.0 / r, 1.0 / half_), p = (o - vec3(0.0, 0.0, mid)) * s, w = d * s;
  float a = dot(w, w), b = dot(p, w), away = dot(p, p) - b * b / a, at = (-b - sqrt(max(a * (1.0 - away), 0.0))) / a;
  met(at, clamp(0.5 + (1.0 - sqrt(max(away, 0.0))) * min(r, half_) / (point * at * reach), 0.0, 1.0), normalize((p + at * w) * s), part, t, n, id);
}
void meet(vec3 o, vec3 d, float R, float L, float kind, float seed, inout float t, inout vec3 n, inout float id) {
  drum(o, d, R, 0.0, L, 0.0, t, n, id);
  if (kind < 0.5) return;
  if (kind < 1.5) {
    float s = R * (0.34 + 0.12 * fract(seed * 2.9)), e = R * (0.5 + 0.5 * fract(seed * 6.1)), f = fract(seed * 8.3);
    drum(o, d, s, -e, L + e, 1.0, t, n, id);
    if (f < 0.4) { drum(o, d, s * 1.6, -e * 0.45, -e * 0.2, 1.0, t, n, id); ball(o, d, s * 1.6, -e - s * 0.9, s * 1.5, 2.0, t, n, id); ball(o, d, s * 1.6, L + e + s * 0.9, s * 1.5, 2.0, t, n, id); }
    else if (f < 0.7) { drum(o, d, s * 1.9, -e - s * 0.7, -e, 2.0, t, n, id); ball(o, d, s * 1.0, -e - s * 0.7, s * 0.9, 2.0, t, n, id); drum(o, d, s * 1.9, L + e, L + e + s * 0.7, 2.0, t, n, id); }
    else { drum(o, d, s * 1.7, -e * 0.95, -e * 0.7, 2.0, t, n, id); ball(o, d, s * 1.35, -e - s * 1.1, s * 2.0, 2.0, t, n, id); ball(o, d, s * 1.35, L + e + s * 1.1, s * 2.0, 2.0, t, n, id); }
    return;
  }
  float c = min(0.05 + 0.05 * fract(seed * 5.7), L * 0.3);
  drum(o, d, R * 1.07, -0.008, c, 3.0, t, n, id);
  drum(o, d, R * 1.12, c - 0.005, c + 0.004, 4.0, t, n, id);
  drum(o, d, R * 1.12, -0.005, 0.006, 4.0, t, n, id);
  drum(o, d, R * 1.07, L - 0.03, L + 0.002, 3.0, t, n, id);
  if (kind > 2.5) { ball(o, d, R * 0.98, -0.009, R * 0.42, 5.0, t, n, id); if (kind > 3.5) ball(o, d, R * 0.24, -0.009 - R * 0.5, R * 0.24, 4.0, t, n, id); }
}
`;

const PAINT = `
  vec3 rollN; float rollRough = 0.8, rollMetal = 0.0;
  {
    vec3 eyeAt = (toRoom * vec4(cameraPosition, 1.0)).xyz, W = normalize(vRollB.xyz);
    vec3 X = normalize(cross(W, vec3(0.02, 1.0, 0.03))), Y = cross(W, X);
    float R = vRollA.w, L = vRollB.w, kind = ONLY, sheet = floor(vRollC.y + 0.5), seed = vRollC.z, tied = floor(vRollC.w + 0.5);
    // Pressed a little flat by its own years, and sunk on what it lies on.
    float flatter = kind < 0.5 ? 1.0 + 0.2 * fract(seed * 7.31) : 1.0;
    mat3 M = mat3(X, Y, W);
    vec3 o = (eyeAt - vRollA.xyz) * M, look = vBox - eyeAt, n = vec3(0.0), d;
    point = length(dFdx(normalize(look)));
    // Behind the boards about its hole: nothing to be seen.
    if (vRollE.w > 0.0 && vBox.x < ${g3(FRONT)} && eyeAt.x > ${g3(FRONT)}) {
      vec3 c = mix(eyeAt, vBox, (eyeAt.x - ${g3(FRONT)}) / (eyeAt.x - vBox.x));
      if (-c.z - ${g3(FACE.from)} < vRollE.x - ${g3(LIP)} || -c.z - ${g3(FACE.from)} > vRollE.y + ${g3(LIP)} || c.y < vRollE.z - ${g3(LIP)} || c.y > vRollE.w + ${g3(LIP)}) { GONE }
    }
    o.y = (o.y - (R - R / flatter)) * flatter;
    float t = 1e9, id = -1.0;
    d = look * M; d.y *= flatter; reach = length(d);
    meet(o, d, R, L, kind, seed, t, n, id);
    if (cover < EDGE) { GONE }
    diffuseColor.a = cover;
    vec3 p = o + t * d;
    rollAt = vRollA.xyz + M * vec3(p.x, p.y / flatter + (R - R / flatter), p.z);
    vec3 there = transpose(mat3(toRoom)) * (rollAt - toRoom[3].xyz), seen = (viewMatrix * vec4(there, 1.0)).xyz;
    gl_FragDepth = clamp(0.5 + 0.5 * dot(vDeep, vec4(seen, 1.0)) / -seen.z, 0.0, 1.0);
    float far = length(rollAt - eyeAt), px = far * 0.0011;
    rollN = normalize(X * n.x + Y * n.y * flatter + W * n.z);
    vec3 tone = vec3(0.6);
    vec2 pe = p.xy; float rr = length(pe) / R, h = p.z, turnAt = atan(p.x, p.y) / 6.28318;
    vec2 cellAt = vec2(1.0 / ${SHEETS}.0, 1.0);
    bool onEnd = abs(n.z) > 0.35;
    vec2 rub = onEnd ? pe * 60.0 + seed * 40.0 : vec2(turnAt * 9.0 + seed * 40.0, h * 26.0);
    float grime = mist(rub) * 0.6 + mist(rub * 3.4 + 7.0) * 0.4;
    if (id < 0.25) {
      if (kind > 1.5) tone = vec3(0.2);
      else {
      float a = turnAt + seed, hole = kind > 0.5 ? 0.3 : 0.24 + 0.2 * fract(seed * 3.7);
      hole *= 1.0 + (kind > 0.5 ? 0.0 : 0.14) * sin(a * 12.566 + seed * 20.0);
      tone = textureLod(map, vec2((sheet + 0.5) * cellAt.x, 0.5), 5.0).rgb;
      if (sheet == 4.0 || sheet == 11.0) tone = mix(tone, vec3(0.62, 0.5, 0.32), 0.55);     // a night chart is dark on its face alone
      if (rr < hole) {
        float qa = max(dot(d.xy, d.xy), 1e-12), qb = dot(o.xy, d.xy);
        float ti = (-qb + sqrt(max(qb * qb - qa * (dot(o.xy, o.xy) - R * R * hole * hole), 0.0))) / qa;
        vec2 pi = normalize(o.xy + ti * d.xy);
        rollN = -normalize(X * pi.x + Y * pi.y);
        float into = abs((ti - t) * d.z) / R;
        tone *= 0.62 * exp(-into * 0.75) * (0.85 + 0.15 * sin(into * 9.0 + pi.x * 5.0));
      } else {
        // Wound tighter within than without, no two turns alike, the last one sprung.
        float winds = 9.0 + 9.0 * fract(seed * 5.3), run = pow((rr - hole) / (1.0 - hole), 0.75 + 0.6 * fract(seed * 11.0));
        float turn = run * winds + fract(a) + 0.4 * sin(run * 9.0 + seed * 30.0) + 0.18 * sin(a * 18.85 + run * 6.0), each = floor(turn);
        turn = fract(turn);
        float thin = 0.12 + 0.2 * fract(sin(each * 12.99 + seed * 78.2) * 43758.5);
        float gap = smoothstep(0.0, thin, turn) * smoothstep(1.0, 1.0 - thin * 0.6, turn), blur = clamp(px * winds * 1.7 / (R * (1.0 - hole)) - 0.35, 0.0, 1.0);
        tone *= mix(mix(0.3 + 0.35 * fract(sin(each * 4.1 + seed) * 971.3), 1.06, gap), 0.82, blur) * (0.7 + 0.3 * smoothstep(hole, hole + 0.25, rr)) * (0.88 + 0.2 * fract(sin(each * 7.7 + seed * 9.0) * 317.7));
        float sprung = smoothstep(0.86, 0.885, rr) * smoothstep(0.93, 0.905, rr) * smoothstep(0.4, 0.0, fract(a));
        tone *= 1.0 - 0.8 * sprung;
        rollN = normalize((n.z < 0.0 ? -W : W) + (X * pe.x + Y * pe.y) / R / rr * ((turn - 0.5) * 0.35 * (1.0 - blur) + 1.3 * smoothstep(0.93, 1.0, rr)));
      }
      tone *= (0.82 + 0.3 * grime) * (0.6 + 0.4 * smoothstep(0.98, 0.3, pe.y / R));
      }
    } else if (id < 0.75) {
      float a = fract(turnAt + seed + 0.006 * sin(h * 21.0 + seed * 9.0)), off = min(h, L - h);
      if (kind < 1.5) {
        tone = textureLod(map, vec2((sheet + 0.03 + 0.94 * a) * cellAt.x, h / max(L, 0.3)), max(0.0, log2(px * 900.0))).rgb;
        tone *= mix(0.32, 1.0, smoothstep(0.0, 0.004 + px, a * 6.28318 * R)) * (0.9 + 0.2 * smoothstep(0.05, 0.0, 1.0 - a));   // the outer sheet's edge
        float torn = off - 0.004 - 0.007 * mist(vec2(a * 40.0, seed * 50.0)) * step(0.5, fract(seed * 17.0));
        tone *= 0.66 + 0.34 * smoothstep(0.0, 0.01, torn);
        tone *= 0.8 + 0.34 * grime;
        rollN = normalize(rollN + (W * (mist(vec2(a * 14.0, h * 40.0)) - 0.5) + X * (mist(vec2(a * 22.0 + 9.0, h * 13.0)) - 0.5)) * 0.24);
      } else if (kind < 2.5) {
        // Leather over board: grained, tooled with thin gold, a seam under it.
        tone = hides[int(sheet)] * (0.62 + 0.75 * grime); rollRough = 0.42 + 0.25 * grime;
        float line = min(abs(h - L * 0.36), min(abs(h - L * 0.36 - 0.008), abs(h - L * 0.62)));
        float gold = 1.0 - smoothstep(0.0008, 0.0016 + px * 0.5, line);
        vec2 st = vec2((fract(turnAt * 8.0) - 0.5) * 6.28318 * R / 8.0, h - L * 0.49);
        float q = atan(st.x, st.y), star = 0.0065 + 0.0035 * cos(q * 8.0);
        gold = max(gold, (1.0 - smoothstep(star, star + 0.001 + px * 0.5, length(st))) * smoothstep(0.0022, 0.003, length(st)));
        tone = mix(tone, vec3(0.86, 0.6, 0.24), gold * (0.55 + 0.45 * grime)); rollMetal = gold * 0.6; rollRough = mix(rollRough, 0.3, gold);
      } else if (kind < 3.5) {
        tone = vec3(0.78, 0.54, 0.24) * (0.45 + 0.8 * grime); rollMetal = 0.8; rollRough = 0.24 + 0.3 * grime;
        float etched = abs(fract(h * 44.0) - 0.5); tone *= 1.0 - 0.35 * smoothstep(0.47, 0.5, etched);
      } else {
        // Lacquer, with gold dust sown in it and a crane's flight of stars round it.
        tone = hides[int(sheet)] * (0.8 + 0.3 * grime); rollRough = 0.14;
        float dust = step(0.985, bits(floor(vec2(turnAt * 300.0, h * 700.0)))) * (1.0 - clamp(px * 500.0 - 0.4, 0.0, 1.0)), wave = abs(sin(turnAt * 18.85 + h * 30.0) * 0.02 - h + L * 0.55);
        float gold = max(dust * 0.8, 1.0 - smoothstep(0.0016, 0.0026 + px, wave));
        tone = mix(tone, vec3(0.92, 0.66, 0.26), gold); rollMetal = gold * 0.7;
      }
      tone *= 0.42 + 0.58 * smoothstep(1.0, 0.05, p.y / R);                                       // dark where it lies on the shelf
      if (kind < 1.5 && tied > 0.5) {
        float v = h - (L > 0.4 ? 0.5 : 0.26 + 0.12 * fract(seed * 3.3)) * L, u = atan(p.x, -p.y) * R;
        vec3 silk = ribbons[int(floor(fract(seed * 23.7) * 8.0))];
        float wide = tied < 2.5 ? 0.0062 : tied < 3.5 ? 0.0013 : 0.0085, on, lit, under;
        if (tied > 2.5 && tied < 3.5) { v = min(abs(v), abs(v - 0.014 - 0.02 * u)); silk = vec3(0.42, 0.3, 0.17) * (0.7 + 0.6 * step(0.5, fract(u * 260.0))); }
        else if (tied > 3.5) silk = vec3(0.62, 0.52, 0.36);
        float band = v / wide; on = 1.0 - smoothstep(0.9, 1.05 + px / wide, abs(band)); lit = 0.7 + 0.4 * (1.0 - band * band); under = 1.0 - smoothstep(1.0, 2.4, abs(band));
        if (tied > 1.5 && tied < 2.5) {
          // On top of it a bow: two loops, a knot, two tails.
          vec2 w = vec2(abs(u), v);
          vec2 e = mat2(0.94, 0.34, -0.34, 0.94) * (w - vec2(0.0175, -0.003)) / vec2(0.0165, 0.0088);
          float loop = length(e), tail = length(w - vec2(0.85, 1.0) * clamp(dot(w, vec2(0.85, 1.0)) / 1.7225, 0.0, 0.027)) - 0.0034, knot = length(w / vec2(0.0058, 0.0062));
          under = max(under, max(1.0 - smoothstep(1.0, 1.5, loop), 1.0 - smoothstep(0.0, 0.004, tail)));
          if (tail < 0.0) { on = 1.0; lit = 0.72 + 0.3 * sin(v * 300.0); }
          if (loop < 1.0) { on = 1.0; lit = loop < 0.42 ? 0.3 : 0.62 + 0.75 * smoothstep(1.0, 0.7, loop) * smoothstep(0.42, 0.62, loop); rollN = normalize(rollN + (X * sign(p.x) * e.x + W * e.y) * 0.45); }
          if (knot < 1.0) { on = 1.0; lit = 1.15 - 0.5 * knot * knot; }
        }
        tone = mix(tone * (1.0 - 0.5 * under), silk * lit, on); rollRough = mix(rollRough, 0.5, on);
        if (tied < 1.5 || tied > 3.5) {
          // Sealed: a cake of wax pressed over the tape, its rim run out, a star stood up in it.
          vec2 w = vec2(u - R * 0.5, v); float q = atan(w.x, w.y), r = length(w), edge = 0.0125 * (1.0 + 0.07 * sin(q * 3.0 + seed * 30.0) + 0.05 * sin(q * 7.0 + seed * 70.0));
          tone *= 1.0 - 0.55 * smoothstep(edge * 1.35, edge, r);
          if (r < edge) {
            float face = 0.0072, starry = 0.0042 + 0.0022 * cos(q * 5.0);
            tone = (tied > 3.5 ? vec3(0.36, 0.015, 0.012) : vec3(0.5, 0.02, 0.015)) * (0.8 + 0.4 * smoothstep(starry + 0.0006, starry, r));
            float slope = smoothstep(face, face + 0.0015, r) - 1.4 * smoothstep(edge - 0.003, edge, r) * -1.0 - 1.8 * smoothstep(face - 0.0012, face, r) * smoothstep(face + 0.0014, face, r);
            rollN = normalize(rollN + (X * w.x * sign(-p.y) + W * w.y) / max(r, 1e-4) * slope * 0.7); rollRough = 0.24;
          }
        }
      }
    } else if (id < 1.75) {
      tone = turnery[int(floor(fract(seed * 13.1) * 6.0))]; rollRough = 0.34;
      float ivory = step(0.55, tone.g); tone *= 0.7 + 0.5 * mist(vec2(h * 160.0, turnAt * 6.0 + seed * 9.0));
      if (id < 1.25) tone *= 0.72 + 0.28 * smoothstep(0.1, 0.3, abs(fract(rr * 9.0 + 0.4 * grime) - 0.5) * 2.0);
      tone *= mix(0.45, 1.0, smoothstep(0.0, 0.35 * R, h < L * 0.5 ? -h : h - L));
    } else if (id < 2.75) {
      tone = turnery[int(floor(fract(seed * 13.1) * 6.0))] * (0.75 + 0.45 * mist(vec2(h * 120.0, turnAt * 9.0 + seed * 5.0))); rollRough = 0.2;
      if (fract(seed * 13.1) > 0.66 && fract(seed * 13.1) < 0.834) { rollMetal = 0.75; }
    } else if (id < 4.0) {
      bool brass = kind > 2.5 && kind < 3.5;
      tone = brass ? vec3(0.8, 0.56, 0.25) * (0.5 + 0.7 * grime) : hides[int(sheet)] * (0.7 + 0.7 * grime); rollRough = kind > 3.5 ? 0.14 : 0.4; rollMetal = brass ? 0.8 : 0.0;
      if (id < 3.25 && !brass) {
        // Its end, stamped: rings, a star of eight, and dots between its points.
        // no two makers' stamps alike: a star's outline, a moon, a flower of six, a wheel of dots.
        float q = atan(pe.x, pe.y) + seed * 40.0, fine = px / R, pick = fract(seed * 31.0), thin = 0.012;
        float gold = 1.0 - smoothstep(thin, thin * 2.0 + fine, abs(rr - 0.86)), mark;
        if (pick < 0.3) { float star = 0.4 + 0.17 * cos(q * (pick < 0.15 ? 8.0 : 5.0)); mark = 1.0 - smoothstep(thin * 1.5, thin * 3.0 + fine, abs(rr - star)); mark = max(mark, 1.0 - smoothstep(0.1, 0.12 + fine, rr)); }
        else if (pick < 0.55) { mark = (1.0 - smoothstep(0.44, 0.46 + fine, rr)) * smoothstep(0.36, 0.38 + fine, length(pe / R - 0.2 * vec2(cos(seed * 40.0), -sin(seed * 40.0)))); }
        else if (pick < 0.8) { mark = 1.0 - smoothstep(thin * 1.4, thin * 3.0 + fine, abs(rr - 0.62 * sqrt(abs(cos(q * 3.0))))); }
        else { mark = 1.0 - smoothstep(0.035, 0.05 + fine, length(vec2((abs(fract(q * 1.9099) - 0.5)) * 0.52 * rr, rr - 0.56))); mark = max(mark, 1.0 - smoothstep(thin, thin * 2.0 + fine, abs(rr - 0.3))); }
        gold = max(gold, mark) * (0.45 + 0.55 * grime);
        tone = mix(tone, vec3(0.82, 0.56, 0.22), gold); rollMetal = gold * 0.65; rollRough = mix(rollRough, 0.28, gold);
      }
      if (id > 3.25) tone *= 0.42 + 0.58 * smoothstep(1.0, 0.05, p.y / R);
    } else if (id < 4.75) {
      // A rim of brass; thinner than a point it is only so much of one, or it breaks up into dots.
      float wide = clamp((id < 4.25 ? 0.05 * R : 0.009) / (px * 1.6), 0.0, 1.0);
      tone = vec3(0.86, 0.6, 0.27) * (0.5 + 0.7 * grime) * (0.3 + 0.7 * wide); rollMetal = 0.8; rollRough = 0.22;
    }
    else {
      tone = kind > 3.5 ? hides[int(sheet)] * 0.9 : vec3(0.84, 0.58, 0.26) * (0.55 + 0.6 * grime); rollMetal = kind > 3.5 ? 0.0 : 0.8; rollRough = 0.16;
      float ring = abs(rr - 0.62); if (kind < 3.5) tone *= 1.0 - 0.5 * (1.0 - smoothstep(0.02, 0.04 + px / R, ring));
    }
    if (rollMetal > 0.0) {
      // Metal shows the room: the dark floor, a line of lamps, the shade above.
      vec3 back = reflect(normalize(rollAt - eyeAt), rollN);
      float over = smoothstep(-0.5, 0.1, back.y) * (1.0 - 0.5 * smoothstep(0.4, 0.8, back.y)) , line = exp(-pow((back.y - 0.22) / 0.13, 2.0));
      tone *= mix(1.0, 0.3 + 0.75 * over + 1.5 * line, rollMetal);
    }
    // Dust, thick on what has not been moved for a century.
    float old = 0.25 + 0.75 * step(0.55, fract(seed * 19.0)), lying = smoothstep(0.55, 1.0, rollN.y) * old * (0.35 + 0.65 * grime);
    tone = mix(tone, vec3(0.42, 0.36, 0.28), lying * 0.42); rollRough = mix(rollRough, 0.95, lying * 0.7); rollMetal *= 1.0 - lying * 0.6;
    diffuseColor.rgb *= tone * vRollD;
  }`;

// Of the box's six faces only three can ever be seen at once: it has but three, and turns them to the eye.
const TURNED_TO = `  float shown = 1.0;
  if (rollE.w > 0.0) {
    // How far into its hole the eye sees past the boards on either side, over and under: the box goes no further.
    vec3 eyeIn = (toRoom * vec4(cameraPosition, 1.0)).xyz, start = instanceMatrix[3].xyz;
    float ex = eyeIn.x - (${g3(FRONT)}), wide = length(instanceMatrix[0].xyz) + 0.03, see = 9.0;
    if (ex > 0.01) {
      vec2 e = vec2(-eyeIn.z - ${g3(FACE.from)}, eyeIn.y), p = vec2(-start.z - ${g3(FACE.from)}, start.y);
      vec2 low = rollE.xz - ${g3(LIP)} - e, high = e - rollE.yw - ${g3(LIP)}, a = p + wide - e, b = e - p + wide;
      if (low.x > 0.0) see = min(see, ex * (a.x / low.x - 1.0));
      if (low.y > 0.0) see = min(see, ex * (a.y / low.y - 1.0));
      if (high.x > 0.0) see = min(see, ex * (b.x / high.x - 1.0));
      if (high.y > 0.0) see = min(see, ex * (b.y / high.y - 1.0));
      shown = clamp((max(see, 0.0) + 0.004 - (${g3(FRONT)} - start.x)) / max(-instanceMatrix[2].x, 0.001), 0.0, 1.0);
    }
  }
  {
    vec3 from = (toRoom * vec4(cameraPosition, 1.0)).xyz - instanceMatrix[3].xyz;
    transformed.x *= dot(from, instanceMatrix[0].xyz) < 0.0 ? -1.0 : 1.0;
    transformed.y *= dot(from, instanceMatrix[1].xyz) < 0.0 ? -1.0 : 1.0;
    if (dot(from, instanceMatrix[2].xyz) > 0.5 * dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)) transformed.z = 1.0 - transformed.z;
  }
  transformed.z *= shown;
  if (shown <= 0.0) transformed = vec3(0.0);
`;
// The material they are all drawn in; `light` is the room's own.
export function rolledPaper(light, plain, shared = null) {
  const m = std('#FFFFFF', { rough: 0.78, flat: false, emissive: '#0A0603' });
  m.map = shared ?? papers();
  light(m);
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    was(shader, renderer);
    // The room lights what is seen at vInRoom: here that is the point met, not the box's.
    shader.vertexShader = 'attribute vec4 rollA;\nattribute vec4 rollB;\nattribute vec4 rollC;\nattribute vec3 rollD;\nattribute vec4 rollE;\nvarying vec4 vRollE;\nvarying vec4 vRollA;\nvarying vec4 vRollB;\nvarying vec4 vRollC;\nvarying vec3 vRollD;\nvarying vec4 vDeep;\n'
      + shader.vertexShader.replace(/\bvInRoom\b/g, 'vBox').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + TURNED_TO + '  vRollA = rollA; vRollB = rollB; vRollC = rollC; vRollD = rollD; vRollE = rollE;\n  vDeep = vec4(projectionMatrix[0][2], projectionMatrix[1][2], projectionMatrix[2][2], projectionMatrix[3][2]);');
    shader.fragmentShader = shader.fragmentShader.replace('varying vec3 vInRoom;', '// Leaves a point of the box where the roll is not: no part of it covered, and nothing further worked out.\n#define GONE ' + (plain ? 'discard;' : 'gl_FragColor = vec4(0.0); gl_FragDepth = 1.0; return;') + '\nvarying vec3 vBox;\nvec3 rollAt;\nvarying vec4 vRollE;\nvarying vec4 vRollA;\nvarying vec4 vRollB;\nvarying vec4 vRollC;\nvarying vec3 vRollD;\nvarying vec4 vDeep;\n#define ONLY ' + (shared ? '0.0' : 'floor(vRollC.x + 0.5)') + '\n#define EDGE ' + (plain ? '0.45' : '0.2') + '\n').replace(/\bvInRoom\b/g, 'rollAt')
      .replace('void main() {', MEET + '\nvoid main() {')
      // In its hole a roll has the wall's own lamps, the sun of the model and the lamp of this wall: the rest are too far off to tell.
      .replace('wallFind(rollAt, n);', 'if (vRollE.w > 0.0) wallHeld(rollAt, n, vRollE); else wallFind(rollAt, n);')
      .replace('#include <map_fragment>', PAINT)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  roughnessFactor = rollRough; metalnessFactor = rollMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mat3(viewMatrix) * (transpose(mat3(toRoom)) * rollN));');
  };
  m.customProgramCacheKey = () => 'starcharts-rolls ' + (shared ? 'simple ' : '') + (plain ? 'plain ' : '') + key;
  if (!plain) {
    // Each edge covers as much of its point as it does; what is under keeps its own opacity.
    Object.assign(m, { alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  }
  m.side = THREE.DoubleSide;                       // done() leaves every marker in, and the turned faces are wound either way
  m.userData.charts = [];
  if (!shared) m.userData.simple = rolledPaper(light, plain, m.map);       // for the plain rolls, seven in ten: a shader that knows of nothing else
  return m;
}

// Papers of many ages: fresh, foxed, smoked, gone brown in some fire's neighbourhood.
const AGES = ['#FFFFFF', '#FFF2DC', '#F0D8B4', '#E0BC90', '#C89C70', '#A8805C', '#D8D0C0', '#F4DCC0'].map((tone) => new THREE.Color(tone));
export const KIND = { roll: 0, roller: 1, leather: 2, brass: 3, lacquer: 4 };
// One chart rolled up, lying along z with its end at the place's own z = 0, facing +z: a marker, three
// corners that say where it lies, and in the material's list what it is. `k` settles all that is not given.
export function chart(place, own, r, long, k, at, turn, { near = false, ribbon = false, tint = null, kind = null, tied = null, sheet = null } = {}) {
  const list = own.rolls.userData.charts, pick = hash(k * 1.93 + 0.7);
  const what = kind ?? (pick < 0.72 ? 0 : pick < 0.86 ? 1 : pick < 0.94 ? 2 : pick < 0.965 ? 3 : 4);
  const lace = hash(k * 9.7);
  list.push({
    r, long, kind: what, seed: hash(k * 4.3) * 0.98 + 0.01,
    sheet: sheet ?? Math.floor(hash(k * 3.7) * SHEETS),
    tied: tied ?? (ribbon ? (near ? 2 : 1) : lace < 0.13 ? 1 : lace < 0.26 ? 2 : lace < 0.42 ? 3 : lace < 0.52 ? 4 : 0),
    tint: tint ? new THREE.Color(tint) : AGES[Math.floor(hash(k * 5.3) * AGES.length)].clone().multiplyScalar(0.72 + 0.34 * hash(k * 6.9)),
  });
  if (place.lies) {                                // where it lies is known already: no marker is wanted
    const M = place.lies.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at)), e = M.elements, c = list.at(-1);
    c.a = new THREE.Vector3(e[12], e[13], e[14]); c.way = new THREE.Vector3(-e[8], -e[9], -e[10]).normalize(); c.hole = place.hole;
    return;
  }
  const made = new THREE.BufferGeometry(), id = list.length - 1;
  made.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, -1, 0, 1, 0], 3));
  made.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  made.setAttribute('uv', new THREE.Float32BufferAttribute([id, 0, id, 0, id, 0], 2));
  place.on(at, turn).put(own.rolls, made);
}
// The markers read back, and every roll's box laid down.
export function wound(room, mesh) {
  const { charts, simple } = mesh.material.userData, p = mesh.geometry.attributes.position.array, uv = mesh.geometry.attributes.uv.array;
  for (let i = 0; i < uv.length / 2; i += 3) {
    const c = charts[Math.round(uv[i * 2])], v = (k) => new THREE.Vector3(...p.slice((i + k) * 3, (i + k) * 3 + 3));
    c.a = v(0); c.way = v(1).sub(c.a).normalize();
  }
  mesh.removeFromParent();
  mesh.geometry.dispose();
  laidDown(room, simple, charts.filter((c) => c.kind === 0));
  laidDown(room, mesh.material, charts.filter((c) => c.kind !== 0));
}
function laidDown(room, material, charts) {
  const F = [[[-1, -1, 0], [-1, 1, 0], [1, 1, 0], [1, -1, 0]], [[1, 1, 0], [1, 1, 1], [1, -1, 1], [1, -1, 0]], [[-1, 1, 0], [-1, 1, 1], [1, 1, 1], [1, 1, 0]]], N = [[0, 0, -1], [1, 0, 0], [0, 1, 0]];
  const box = new THREE.BufferGeometry();
  box.setAttribute('position', new THREE.Float32BufferAttribute(F.flatMap((q) => [0, 1, 2, 0, 2, 3].flatMap((j) => q[j])), 3));
  box.setAttribute('normal', new THREE.Float32BufferAttribute(N.flatMap((n) => Array(6).fill(n).flat()), 3));
  box.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(36), 2));
  const n = charts.length, A = new Float32Array(n * 4), Bs = new Float32Array(n * 4), Cs = new Float32Array(n * 4), D = new Float32Array(n * 3), E = new Float32Array(n * 4);
  const inst = new THREE.InstancedMesh(box, material, n), M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), up = new THREE.Vector3(0.02, 1, 0.03);
  charts.forEach((c, k) => {
    const wide = c.r * (c.kind > 1 ? 1.13 : 1.01), over = c.kind === 0 ? 0.0005 : c.kind === 1 ? c.r * 2.6 : c.kind === 2 ? 0.009 : c.r * 0.8 + 0.01;
    Z.copy(c.way); X.crossVectors(Z, up).normalize(); Y.crossVectors(Z, X);
    const start = c.a.clone().addScaledVector(Z, -over);
    inst.setMatrixAt(k, M.makeBasis(X.multiplyScalar(wide), Y.multiplyScalar(wide), Z.multiplyScalar(c.long + over * 2)).setPosition(start));
    A.set([c.a.x, c.a.y, c.a.z, c.r], k * 4); Bs.set([c.way.x, c.way.y, c.way.z, c.long], k * 4);
    Cs.set([c.kind, c.sheet, c.seed, c.tied], k * 4); D.set([c.tint.r, c.tint.g, c.tint.b], k * 3); if (c.hole) E.set(c.hole, k * 4);
  });
  for (const [name, array, size] of [['rollA', A, 4], ['rollB', Bs, 4], ['rollC', Cs, 4], ['rollD', D, 3], ['rollE', E, 4]]) box.setAttribute(name, new THREE.InstancedBufferAttribute(array, size));
  inst.name = 'charts';
  inst.computeBoundingSphere();
  room.add(inst);
  return inst;
}

// Rounds dropped one after another into a box w by h, each coming to rest as low as it can: on the
// floor, against a side, in the dip between two. Gives [x, y, r] for as many as go in.
export function settle(w, h, radii, seed = 1) {
  const X = new Float64Array(radii.length), Y = new Float64Array(radii.length), R = new Float64Array(radii.length), lie = [];
  let n = 0, r = 0, bx = 0, by = Infinity;
  // Is there room for it there, and is that lower than the best yet?
  const attempt = (x, y) => {
    if (y >= by - 1e-6 || y + r > h || x < r - w / 2 - 1e-6 || x > w / 2 - r + 1e-6) return;
    for (let k = 0; k < n; k += 1) { const dx = X[k] - x, dy = Y[k] - y, s = R[k] + r - 2e-4; if (dx * dx + dy * dy < s * s) return; }
    bx = x; by = y;
  };
  radii.forEach((size, q) => {
    r = size; by = Infinity;
    const L = r - w / 2, E = w / 2 - r;
    attempt(L, r); attempt(E, r); attempt((hash(seed * 3.1 + q * 7.7) - 0.5) * (w - 2 * r), r);
    for (let i = 0; i < n; i += 1) { const s = r + R[i], over = s * s - (Y[i] - r) ** 2; if (over > 0) { const e = Math.sqrt(over); attempt(X[i] - e, r); attempt(X[i] + e, r); } }
    // Only when the floor is full need it lie on the others.
    if (by === Infinity) for (let i = 0; i < n; i += 1) {
      const p = R[i] + r;
      for (const side of [L, E]) { const e = p * p - (side - X[i]) ** 2; if (e > 0) attempt(side, Y[i] + Math.sqrt(e)); }
      for (let j = i + 1; j < n; j += 1) {
        const dx = X[j] - X[i], dy = Y[j] - Y[i], g = R[j] + r, dd = dx * dx + dy * dy;
        if (dd > (p + g) * (p + g) || dd < 1e-9) continue;
        const d = Math.sqrt(dd), along = (dd + p * p - g * g) / (2 * d), up = p * p - along * along;
        if (up < 0) continue;
        const e = Math.sqrt(up), s = dx >= 0 ? 1 : -1, x = X[i] + (dx * along - s * dy * e) / d;
        if (x > Math.min(X[i], X[j]) && x < Math.max(X[i], X[j])) attempt(x, Y[i] + (dy * along + s * dx * e) / d);
      }
    }
    if (by < Infinity) { X[n] = bx; Y[n] = by; R[n] = r; n += 1; lie.push([bx, by, r]); }
  });
  return lie;
}
