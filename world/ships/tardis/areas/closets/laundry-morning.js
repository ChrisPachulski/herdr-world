// What the laundry's rose window looks out on: early morning on a world that keeps one face to its two
// suns, so here the morning never ends. The gold sun and its small companion stay low over the hills
// and go round each other there (orbits.js), and their glow goes with them.
import { THREE, canvasTex } from './kit.js';
import { DAWN, dawnAt } from './orbits.js';
import { morning } from './laundry-shapes.js';

const ACROSS = 1.6, DOWN = 1.2;                       // the picture, in heights of its scene: the measure DAWN is in
const ink = (hex) => 'vec3(' + new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ') + ')';
const n = (v) => v.toFixed(4);

// The view through a pane at z 0 that looks along -z, the picture `size` metres wide and high, `beyond` it.
export function morningView({ beyond, size, at }) {
  const picture = (land) => canvasTex(1280, 960, (pen, w, h) => { pen.scale(1.25, 1.25); morning(pen, w / 1.25, h / 1.25, land); });
  const suns = [new THREE.Vector3(), new THREE.Vector3()];
  const material = new THREE.ShaderMaterial({
    uniforms: { sky: { value: picture(false) }, land: { value: picture(true) }, suns: { value: suns }, tint: { value: new THREE.Color('#FFFFFF') } },
    vertexShader: 'varying vec3 vAt; varying vec3 vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D sky; uniform sampler2D land; uniform vec3 suns[2]; uniform vec3 tint; varying vec3 vAt; varying vec3 vEye;
      float puff(vec2 p, float r) { float x = length(p) / r; return x < 0.5 ? 1.0 - 1.1 * x : max(0.9 - 0.9 * x, 0.0); }
      vec3 disc(vec3 c, vec2 p, float r, vec3 skin) {
        c = mix(c, skin, 0.7 * puff(p, r * 1.9));
        float soft = max(fwidth(p.x), 0.001);
        return mix(c, skin, smoothstep(r + soft, r - soft, length(p)));
      }
      void main() {
        vec3 way = vAt - vEye;
        vec2 hit = vAt.xy + way.xy * (${n(beyond)} / max(-way.z, 1e-3));
        vec2 uv = clamp((hit - vec2(${at.map(n).join(', ')})) / vec2(${size.map(n).join(', ')}) + 0.5, 0.002, 0.998);
        vec2 p = vec2(uv.x * ${n(ACROSS)}, (1.0 - uv.y) * ${n(DOWN)});
        vec2 a = p - suns[0].xy, b = p - suns[1].xy;
        vec3 c = texture2D(sky, uv).rgb * mix(vec3(0.78, 0.80, 0.88), vec3(0.86, 0.64, 0.50), smoothstep(0.1, 0.55, p.y));
        c = mix(c, ${ink('#FFBE6A')}, 0.42 * puff(a, 0.7));
        c = mix(c, ${ink('#FFD583')}, 0.7 * puff(a, 0.2));
        c = mix(c, ${ink('#FF7436')}, 0.7 * puff(b, 0.12));
        // The nearer of the two goes before the other.
        if (suns[1].z > 0.0) c = disc(c, a, ${n(DAWN.r[0])}, ${ink('#FFFDF0')});
        c = disc(c, b, ${n(DAWN.r[1])}, ${ink('#E83A16')});
        if (suns[1].z <= 0.0) c = disc(c, a, ${n(DAWN.r[0])}, ${ink('#FFFDF0')});
        vec4 ground = texture2D(land, uv);
        c = mix(c, ground.rgb, ground.a);
        c = mix(c, ${ink('#FFC87C')}, 0.2 * puff(a, 0.6));
        gl_FragColor = vec4(c * tint, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  mesh.name = 'laundry morning';
  return { mesh, tick: (seconds) => dawnAt(seconds, suns) };
}
