// The hangar's glow: lit trims, signs, the podium's light and the stars carry a soft halo, as a
// game's would. Only on the hangar floor with the podium's sheet shut; a ship's rooms, flight and
// the sheet are left exactly as they are drawn.
//
// The frame is drawn to the screen as it always was (each material keeps its own tone mapping),
// then copied, its brightest parts blurred over five sizes, and the halo added over the screen.
// Working on the finished picture keeps today's colours.
import { THREE } from '../storyboard/rig.js';
import { UnrealBloomPass } from '../vendor/three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from '../vendor/three/addons/postprocessing/Pass.js';

// Only bright, strongly coloured light glows: the hall's trims and signs are cyan, amber and red,
// while a white hull in the lamps is as bright but has no colour, and must not glow.
// Measured: the hall's lit lines are drawn at full brightness, the most saturated hull in the fleet
// (the Planet Express ship's green) peaks at 0.95 of it.
export const BLOOM = { strength: 0.6, radius: 0.5, bright: [0.965, 1.0], colour: [0.35, 0.7] };

export function createGlow(renderer) {
  const size = new THREE.Vector2();
  let frame = null;                                 // the finished picture, copied
  const source = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.strength, BLOOM.radius, 0.02);
  const copy = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tFrame: { value: null }, uBright: { value: new THREE.Vector2(...BLOOM.bright) }, uColour: { value: new THREE.Vector2(...BLOOM.colour) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tFrame; uniform vec2 uBright; uniform vec2 uColour; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tFrame, vUv).rgb;
        float top = max(c.r, max(c.g, c.b));
        float colour = top > 0.0 ? (top - min(c.r, min(c.g, c.b))) / top : 0.0;
        gl_FragColor = vec4(c * smoothstep(uBright.x, uBright.y, top) * smoothstep(uColour.x, uColour.y, colour), 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  }));
  const add = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tGlow: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tGlow; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tGlow, vUv).rgb, 1.0); }',
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  }));

  function fit() {
    renderer.getDrawingBufferSize(size);
    if (frame && frame.image.width === size.x && frame.image.height === size.y) return;
    frame?.dispose();
    frame = new THREE.FramebufferTexture(size.x, size.y);
    copy.material.uniforms.tFrame.value = frame;
    source.setSize(Math.max(1, Math.round(size.x / 2)), Math.max(1, Math.round(size.y / 2)));
    bloom.setSize(size.x, size.y);
  }

  return {
    // After the frame is on the screen: lay its glow over it.
    render() {
      fit();
      const keep = renderer.autoClear;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.copyFramebufferToTexture(frame);
      renderer.setRenderTarget(source);
      renderer.clear();
      copy.render(renderer);
      bloom.render(renderer, null, source, 0, false);
      add.material.uniforms.tGlow.value = bloom.renderTargetsHorizontal[0].texture;
      renderer.setRenderTarget(null);
      add.render(renderer);
      renderer.autoClear = keep;
    },
  };
}
