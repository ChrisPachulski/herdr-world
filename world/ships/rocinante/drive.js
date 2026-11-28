// The bell's axial plume and the short white jets at the engineering corners.
import { THREE } from '../../../storyboard/rig.js';

const cold = new THREE.Color('#11161D');
const hot = new THREE.Color('#DDF2FF');
const lipLight = new THREE.Color('#47799E');

function jet(parent, top, bottom, length, color, opacity, segments = 12, rings = 2, turbulent = false) {
  const geometry = new THREE.CylinderGeometry(top, bottom, length, segments, rings, true);
  const positions = geometry.attributes.position;
  const neck = (top * 0.54) / ((top + bottom) / 2);
  for (let i = 0; i < positions.count; i += 1) {
    const v = geometry.attributes.uv.getY(i);
    if (!turbulent && v === 0.5) positions.setXYZ(i, positions.getX(i) * neck, length * 0.31, positions.getZ(i) * neck);
    if (turbulent) {
      const angle = geometry.attributes.uv.getX(i) * Math.PI * 2;
      const radius = 1 + (0.21 * Math.sin(v * 39 + angle * 3) + 0.11 * Math.sin(v * 71 - angle * 2)) * Math.sin(Math.PI * v);
      positions.setXYZ(i, positions.getX(i) * radius, positions.getY(i), positions.getZ(i) * radius);
    }
  }
  geometry.translate(0, -length / 2, 0);
  geometry.computeVertexNormals();
  const material = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0 }, tint: { value: new THREE.Color(color) } },
    vertexShader: `
      varying vec2 along;
      varying vec3 normalInView;
      varying vec3 towardEye;
      void main() {
        along = uv;
        vec4 vertex = modelViewMatrix * vec4(position, 1.0);
        normalInView = normalMatrix * normal;
        towardEye = -vertex.xyz;
        gl_Position = projectionMatrix * vertex;
      }
    `,
    fragmentShader: `
      varying vec2 along;
      varying vec3 normalInView;
      varying vec3 towardEye;
      uniform float strength;
      uniform vec3 tint;
      void main() {
        float fade = smoothstep(0.0, 0.84, along.y);
        float edge = pow(smoothstep(0.0, 1.0, abs(dot(normalize(normalInView), normalize(towardEye)))), 2.5);
        float plume = 0.82 + 0.18 * sin(31.0 * along.y + sin(18.85 * along.x + 7.0 * along.y));
        float cloud = 0.54 + 0.24 * sin(84.0 * along.y + 2.0 * sin(25.13 * along.x - 17.0 * along.y))
                         + 0.13 * sin(167.0 * along.y - 18.85 * along.x) + 0.09 * sin(421.0 * along.y + 37.70 * along.x);
        gl_FragColor = vec4(tint, strength * fade * edge * ${turbulent ? 'cloud' : 'plume'});
        #include <colorspace_fragment>
      }
    `,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.full = opacity;
  parent.add(mesh);
  return mesh;
}

export function driveAt(parent, { at, radius, core, lip }) {
  const plume = new THREE.Group();
  plume.name = 'epstein-plume';
  plume.position.set(...at);
  parent.add(plume);
  const length = radius * 8.5;
  const layers = [
    jet(plume, radius * 0.94, radius * 0.10, length, '#78AEEF', 0.25),
    jet(plume, radius * 0.77, radius * 0.055, length * 0.84, '#BDDFFF', 0.56),
    jet(plume, radius * 0.63, radius * 0.027, length * 0.70, '#F2FFFF', 0.96),
  ];
  const vents = [-1, 1].flatMap((x) => [-1, 1].map((z) => {
    const vent = jet(parent, 0.081, 0.14, 1.42, '#E2F2F9', 0.83, 6, 1);
    vent.position.set(x * 2.324, 2.56, z * 1.644);
    vent.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(x, -0.19, z).normalize());
    vent.visible = false;
    vent.scale.y = 0.001;
    return vent;
  }));
  const drive = { core, lip, plume, layers, vents };
  burn({ drive }, 0);
  return drive;
}

export function descentWake(parent) {
  const wake = jet(parent, 1.05, 4.4, 105, '#E2F1F4', 0.70, 12, 18, true);
  wake.name = 'epstein-descent-wake';
  wake.position.y = 0.24;
  wake.material.blending = THREE.NormalBlending;
  wake.material.uniforms.strength.value = wake.userData.full;
  return wake;
}

export function burn(parts, strength) {
  const drive = parts?.drive;
  if (!drive) return;
  const level = Math.min(1, Math.max(0, strength));
  drive.plume.visible = level > 0.02;
  drive.plume.scale.set(1, drive.plume.visible ? 0.25 + 0.75 * level : 0.001, 1);
  drive.core?.color.copy(cold).lerp(hot, level);
  drive.lip?.emissive.copy(lipLight).lerp(hot, level * 0.82).multiplyScalar(level * 1.55);
  for (const layer of drive.layers) layer.material.uniforms.strength.value = level * layer.userData.full;
}

export function vent(parts, strength) {
  for (const vent of parts?.drive?.vents ?? []) {
    vent.visible = strength > 0.01;
    vent.material.uniforms.strength.value = vent.userData.full * Math.sqrt(strength);
    vent.scale.y = vent.visible ? 0.34 + 0.66 * strength : 0.001;
  }
}
