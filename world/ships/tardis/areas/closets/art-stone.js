// Limestone a long time out of doors, worked out from where each point lies in the carving, so it has
// no seam: grain and pits, black where the rain has run, moss in the hollows, lichen in two colours,
// dust on what faces up, one mended crack. It reads the carving's tint as how open a place lies.
const NOISE = `
varying vec3 vCarved; varying vec3 vCut;
float h3(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float f3(vec3 p) { return n3(p) * 0.55 + n3(p * 2.1 + 7.0) * 0.29 + n3(p * 4.3 + 3.0) * 0.16; }
`;
const WEATHER = `#include <color_fragment>
  {
    vec3 p = vCarved + 20.0; vec3 n0 = normalize(vCut); float open = vColor.r;
    float bed = f3(p * vec3(8.0, 15.0, 8.0));
    vec3 c = mix(vec3(0.400, 0.385, 0.335), vec3(0.600, 0.580, 0.510), smoothstep(0.10, 0.95, bed));
    c = mix(c, vec3(0.42, 0.350, 0.250), 0.20 * smoothstep(0.60, 0.72, f3(p * vec3(3.0, 46.0, 3.0) + 4.0)));
    c *= 0.92 + 0.16 * n3(p * 390.0);
    float pit = smoothstep(0.64, 0.76, f3(p * 88.0)) * smoothstep(0.40, 0.62, n3(p * 13.0));
    c *= 1.0 - 0.34 * pit;
    c = mix(c, c * 1.22, smoothstep(0.86, 1.0, open));
    float run = smoothstep(0.52, 0.74, f3(vec3(p.x * 34.0, p.y * 1.8, p.z * 34.0))) * (1.0 - abs(n0.y)) * smoothstep(0.35, 0.6, f3(p * 3.0 + 9.0));
    c = mix(c, vec3(0.050, 0.043, 0.036), 0.62 * run);
    c = mix(c, vec3(0.105, 0.135, 0.045), 0.50 * smoothstep(0.62, 0.25, open) * smoothstep(0.42, 0.62, f3(p * 8.0 + 2.0)));
    float up = smoothstep(-0.15, 0.55, n0.y);
    float spots = f3(p * 24.0);
    c = mix(c, vec3(0.42, 0.45, 0.33), 0.72 * up * smoothstep(0.585, 0.625, spots) * smoothstep(0.42, 0.55, f3(p * 5.0 + 1.0)));
    c = mix(c, vec3(0.62, 0.27, 0.035), 0.38 * smoothstep(0.630, 0.690, f3(p * 41.0 + 11.0)) * smoothstep(0.55, 0.66, f3(p * 4.0 + 6.0)));
    c = mix(c, vec3(0.46, 0.435, 0.380), 0.30 * smoothstep(0.55, 0.95, n0.y));
    // Broken across the skirt once, and set again with lime.
    float gap = abs(dot(vCarved - vec3(0.06, 0.40, 0.0), normalize(vec3(0.55, 0.83, 0.12))) + 0.035 * (f3(p * 11.0) - 0.5)) + step(0.30, abs(vCarved.x)) + step(vCarved.z, -0.06);   // in the skirt alone, not the wings behind it
    c = mix(c, vec3(0.58, 0.56, 0.50), 0.5 * (1.0 - smoothstep(0.0016, 0.0040, gap)) * smoothstep(0.35, 0.55, f3(p * 17.0)));
    c *= mix(1.0, 0.42, (1.0 - smoothstep(0.0002, 0.0011, gap)));
    diffuseColor.rgb = c * 0.84 * mix(0.20, 1.0, open);
  }`;
const GRAIN = `#include <normal_fragment_maps>
  {
    vec3 p = vCarved + 20.0;
    float up1 = 0.00045 * n3(p * 260.0) + 0.0022 * f3(p * 46.0) - 0.0011 * smoothstep(0.64, 0.76, f3(p * 88.0)) * smoothstep(0.40, 0.62, n3(p * 13.0));
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    float fade = 1.0 - smoothstep(2.5, 6.0, length(vViewPosition));
    normal = normalize(abs(det) * normal - fade * 0.75 * sign(det) * (dFdx(up1) * r1 + dFdy(up1) * r2));
  }`;
export function weathered(material, plain = false) {
  material.vertexColors = true;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 vCarved;\nvarying vec3 vCut;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCarved = position; vCut = normal;');
    shader.fragmentShader = NOISE + shader.fragmentShader.replace('#include <color_fragment>', () => WEATHER);
    if (!plain) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', () => GRAIN);
  };
  material.customProgramCacheKey = () => 'weathered-stone ' + plain;
  return material;
}
