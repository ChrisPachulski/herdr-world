// The day beyond the greenhouse's glass: a park about a lake, late in the afternoon. It is painted sharp, all the way
// round, with its lights far brighter than its darks, and then seen as a lens holding the near leaves sharp would see
// it: every point of light spread to a disc. Across the picture goes round; up it is height, finest at the horizon.
// Its alpha: the boughs over the roof.
const ROUND = `
varying vec2 vPane;
vec3 wayAt(vec2 pane) {
  float az = (pane.x - 0.5) * 6.2831853;
  float s = pane.y * 2.0 - 1.0;
  float up_ = clamp(s * (0.35 + 0.65 * abs(s)), -0.9999, 0.9999);
  return vec3(sin(az) * sqrt(1.0 - up_ * up_), up_, -cos(az) * sqrt(1.0 - up_ * up_));
}
`;
export const SHARP = ROUND + `
// One line of trees: x along it, e up it from its foot in its own heights. (how much of it is there, how the light falls on it)
vec2 trees(float x, float e, float seed) {
  vec2 got = vec2(0.0);
  float n0 = floor(x);
  for (int j = -1; j <= 1; j++) {
    float n = n0 + float(j);
    float a = noise(vec3(n, seed, 1.0));
    float b = noise(vec3(n, seed, 6.0));
    float tall = 0.50 + 0.50 * a;
    float at = x - n - 0.5 - (b - 0.5) * 0.6;
    // A trunk, and the crown: a heap of rounds, each lit on its upper side.
    got.x = max(got.x, step(abs(at + 0.02 * sin(e * 9.0)), 0.020 + 0.014 * (1.0 - e)) * step(e, tall * 0.6) * step(0.0, e));
    for (int q = 0; q < 6; q++) {
      float k = float(q);
      float u = noise(vec3(n * 7.0 + k, seed, 3.0));
      float v = noise(vec3(n * 7.0 + k, seed, 12.0));
      vec2 c = vec2((u - 0.5) * (0.62 + 0.3 * b), tall * (0.44 + 0.50 * v) - abs(u - 0.5) * 0.30);
      float r = 0.17 + 0.13 * noise(vec3(n * 7.0 + k, seed, 21.0));
      vec2 p = (vec2(at, e) - c) / r;
      float d = length(p) + (noise(vec3(x * 34.0, e * 34.0, seed)) - 0.5) * 0.55 + (noise(vec3(x * 90.0, e * 90.0, seed)) - 0.5) * 0.35;
      if (d < 1.0) got = vec2(1.0, max(got.y, clamp(0.35 + 0.65 * p.y, 0.0, 1.0)));
    }
  }
  return got;
}
void main() {
  vec3 d = wayAt(vPane);
  float az = (vPane.x - 0.5) * 6.2831853;
  float e = d.y / max(length(d.xz), 0.05);
  float toward = pow(0.5 + 0.5 * cos(az - atan(sunWay.x, -sunWay.z)), 3.0);
  vec3 seen = heaven(normalize(vec3(d.x, max(d.y, 0.0), d.z))) * mix(vec3(0.90, 0.82, 0.78), vec3(0.95), smoothstep(0.05, 0.75, d.y));
  vec2 over = d.xz / max(d.y + 0.30, 0.2);
  float puff = noise(vec3(over * 1.6, 2.0)) * 0.55 + noise(vec3(over * 3.7, 8.0)) * 0.30 + noise(vec3(over * 8.3, 5.0)) * 0.15;
  float edge = smoothstep(0.46, 0.62, puff) * smoothstep(0.02, 0.22, d.y);
  seen = mix(seen, mix(vec3(0.62, 0.52, 0.50), vec3(1.75, 1.22, 0.72), smoothstep(0.50, 0.74, puff + 0.12 * toward)), edge * 0.72);
  vec3 mist = mix(vec3(0.34, 0.42, 0.42), vec3(1.30, 0.82, 0.40), toward);
  float ground = e;
  // Hills behind everything, gone blue.
  float ridge = 0.13 + 0.09 * noise(vec3(az * 1.4, 1.0, 3.0)) + 0.03 * noise(vec3(az * 5.0, 2.0, 3.0));
  seen = mix(seen, mix(vec3(0.20, 0.28, 0.33), mist, 0.55 + 0.35 * smoothstep(ridge, 0.0, e)), smoothstep(ridge + 0.006, ridge - 0.006, e));
  // The lake lies between its far shore and ours; the far trees stand in it upside down.
  float shore = -0.115 + 0.075 * (noise(vec3(az * 1.7, 7.0, 2.0)) - 0.5) + 0.02 * (noise(vec3(az * 7.0, 3.0, 2.0)) - 0.5);
  bool wet = e < 0.0 && e > shore;
  float look = wet ? -e * 1.25 + 0.012 * sin(e * 900.0 + 6.0 * noise(vec3(az * 30.0, e * 60.0, 1.0))) : e;
  if (wet) seen = heaven(normalize(vec3(d.x, 0.06 - e, d.z))) * vec3(0.55, 0.50, 0.48);
  for (int k = 2; k >= 0; k--) {
    float n = float(k);
    if (wet && k == 0) continue;
    float foot = k == 0 ? shore - 0.05 : 0.012 * n - 0.012;
    float high = k == 0 ? 0.62 : 0.30 - 0.07 * n;
    float up = ((k == 0 ? e : look) - foot) / high;
    if (up < 0.0 || up > 1.2) continue;
    float x = az * (k == 0 ? 2.1 : 4.6 + 2.5 * n) + n * 5.3 + 1.7;
    // The near ones stand in clumps, with the lake and the light between them.
    float here = k == 0 ? step(0.55, noise(vec3(floor(x) * 1.0, 4.0, 9.0))) : step(0.22, noise(vec3(floor(x), 14.0 + n, 9.0)));
    vec2 t = trees(x, up, n * 3.0 + 2.0) * here;
    if (t.x < 0.5) continue;
    float speck = noise(vec3(x * 60.0, up * 60.0, n));
    vec3 leaf = mix(vec3(0.014, 0.026, 0.012), mix(vec3(0.085, 0.125, 0.030), vec3(0.200, 0.120, 0.030), step(0.70, noise(vec3(floor(x), 2.0, 5.0)))), t.y * (0.45 + 0.75 * speck));
    leaf += vec3(1.9, 1.05, 0.22) * toward * smoothstep(0.55, 0.95, t.y) * smoothstep(0.40, 0.85, speck);
    // Chinks of sky through the crown.
    leaf = mix(leaf, vec3(2.6, 1.9, 1.15) * (0.35 + toward), step(0.90, noise(vec3(x * 47.0, up * 47.0, n + 3.0))) * step(0.3, up));
    leaf = mix(leaf, mist * 0.85, 0.05 + 0.24 * n);
    seen = wet ? mix(seen, leaf * 0.7, 0.75) : leaf;
  }
  if (wet) {
    float glint = step(0.93 - 0.10 * toward, noise(vec3(az * 260.0, e * 700.0, 3.0)));
    seen += vec3(7.5, 4.9, 2.3) * glint * (0.05 + toward * 1.4) * smoothstep(0.0, -0.02, e);
    seen = mix(seen, mist, smoothstep(-0.05, 0.0, e) * 0.40);
  } else if (e <= shore) {
    // Our own bank: long grass with the sun low across it, seed heads and flowers in it.
    vec2 land = d.xz / max(-d.y, 0.02);
    float near = clamp((shore - e) * 1.6, 0.0, 1.0);
    float blade = noise(vec3(az * 210.0, e * 26.0, 4.0));
    vec3 grass = mix(vec3(0.070, 0.100, 0.026), vec3(0.028, 0.046, 0.016), sqrt(near)) * (0.45 + 0.65 * noise(vec3(land * 0.9, 5.0)) + 0.75 * blade);
    grass += vec3(0.62, 0.40, 0.09) * (0.15 + toward) * smoothstep(0.45, 0.75, noise(vec3(land * vec2(0.9, 0.35), 9.0))) * (1.0 - near * 0.75) * (0.4 + blade);
    float bloom = noise(vec3(floor(vec2(az * 74.0, e * 74.0)), 2.0));
    if (bloom > 0.965) grass = mix(vec3(1.5, 1.3, 1.0), mix(vec3(1.5, 0.35, 0.35), vec3(0.75, 0.45, 1.3), step(0.985, bloom)), step(0.975, bloom)) * (1.0 - near * 0.5);
    seen = grass;
  }
  float high = noise(vec3(d.xz / max(d.y, 0.15) * 1.9, 11.0)) * 0.7 + noise(vec3(d.xz / max(d.y, 0.15) * 5.5, 13.0)) * 0.3;
  gl_FragColor = vec4(seen, high);
}`;
export const SOFT = ROUND + `
uniform sampler2D sharp;
void main() {
  vec4 here = textureLod(sharp, vPane, 0.0);
  float up_ = wayAt(vPane).y;
  vec3 sum = vec3(0.0);
  float all = 0.0;
  float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;
  // A disc of looks, even all over, a little heavier at its rim, as an old lens has it.
  for (int k = 0; k < TAPS; k++) {
    float r = sqrt((float(k) + 0.5) / float(TAPS));
    float a = float(k) * 2.3999632 + spin * 0.12;
    vec2 off = vec2(cos(a), sin(a)) * r * 0.036;
    float y = clamp(up_ + off.y, -0.999, 0.999);
    vec2 at = vec2(vPane.x + off.x / 6.2831853 / max(sqrt(1.0 - up_ * up_), 0.25), 0.5 + 0.5 * sign(y) * (sqrt(0.1225 + 2.6 * abs(y)) - 0.35) / 1.3);
    float w = 0.75 + 0.45 * smoothstep(0.7, 1.0, r);
    sum += textureLod(sharp, at, 0.0).rgb * w;
    all += w;
  }
  gl_FragColor = vec4(sum / all, here.a);
}`;
