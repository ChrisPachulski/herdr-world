// The rocky landing site seen by the hull cameras during the braking leg.
import { THREE, canvasTex } from '../../../storyboard/rig.js';

const horizon = '#738FA5';
const hash = (i) => ((Math.imul(i + 73, 1597334677) ^ Math.imul(i + 37, 3812015801)) >>> 0) / 4294967296;

function groundRelief(x, z) {
  const low = 5 * Math.sin(x * 0.039 + Math.sin(z * 0.059)) + 4 * Math.sin(z * 0.056 + x * 0.01);
  const wide = Math.sin(x * 0.012 + z * 0.018) * 15 + Math.cos(z * 0.019) * 11;
  const flat = THREE.MathUtils.smoothstep(Math.hypot(x, z), 8, 48);
  const folds = Math.abs(Math.sin(x * 0.023 + z * 0.036 + low * 0.09)) ** 2;
  const rough = 2.4 * Math.cos(x * 0.27 + z * 0.19) * Math.sin(z * 0.18)
    + 0.58 * Math.sin(x * 0.62 - z * 0.39) * Math.cos(z * 0.48);
  return { height: (wide * 0.55 + low + 12 * folds + rough) * flat - 4, low, folds };
}

export function terrainAt(x, z) {
  return groundRelief(x, z).height;
}

export function landingSite(parent) {
  const site = new THREE.Group();
  parent.add(site);
  const ground = new THREE.PlaneGeometry(900, 900, 110, 110);
  ground.rotateX(-Math.PI / 2);
  const positions = ground.attributes.position;
  const tones = new Float32Array(positions.count * 3);
  const tone = new THREE.Color();
  for (let i = 0; i < positions.count; i += 1) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const { height, low, folds } = groundRelief(x, z);
    positions.setY(i, height);
    const strata = 0.15 * Math.sin(z * 0.26 + x * 0.072 + low * 0.37);
    tone.set('#83959E').multiplyScalar(0.43 + 0.29 * hash(i + 225) + 0.27 * folds + 0.14 * Math.sin(low) + strata);
    tones.set(tone.toArray(), i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(tones, 3));
  ground.computeVertexNormals();
  const grain = canvasTex(256, 256, (pen, w, h) => {
    pen.fillStyle = '#B4B4B4';
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 5600; i += 1) {
      const a = hash(i * 13 + 7);
      pen.fillStyle = i % 3 ? `rgba(36,39,42,${0.06 + a * 0.12})` : `rgba(243,241,228,${0.12 + a * 0.17})`;
      pen.fillRect(w * hash(i * 2 + 8), h * hash(i * 3 + 18), 2 + a * 4, 1 + a * 2);
    }
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(92, 92);
  const soil = new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, bumpMap: grain, bumpScale: 0.18, roughness: 0.96 }));
  soil.userData.terrainMap = grain;
  soil.name = 'rocinante-landing-ridges';
  site.add(soil);
  const shale = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
  for (const [x, z, height, base] of [[-33, 22, 20, 6], [-12, 24, 13, 4.6], [9, 37, 28, 6], [26, 16, 17, 5],
    [33, -13, 14, 5], [67, -42, 38, 11], [-37, -24, 23, 7], [-82, -47, 45, 11],
    [110, 92, 38, 10], [-9, 8, 5, 3.7], [7, 11, 7, 4.7], [-2, -6, 3, 2.9], [4, -15, 7, 3.8]]) {
    const rock = new THREE.Mesh(new THREE.CylinderGeometry(base * 0.08, base, height, 9, 5), shale);
    const vertices = rock.geometry.attributes.position;
    const colors = new Float32Array(vertices.count * 3);
    for (let i = 0; i < vertices.count; i += 1) {
      const h = (vertices.getY(i) + height / 2) / height;
      vertices.setX(i, vertices.getX(i) * (0.70 + 0.46 * hash(x + i % 7)) + base * h * h * 0.6);
      vertices.setZ(i, vertices.getZ(i) * (0.52 + 0.20 * h + 0.22 * hash(z + i % 7)));
      tone.set('#72848D').multiplyScalar(0.47 + 0.39 * hash(i % 7 + x * 5) + h * 0.27);
      colors.set(tone.toArray(), i * 3);
    }
    rock.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    rock.geometry.computeVertexNormals();
    rock.position.set(x, terrainAt(x, z) + height * 0.40, z);
    rock.rotation.z = -0.19;
    site.add(rock);
  }
  const sun = new THREE.DirectionalLight('#DDEBFF', 1.85);
  sun.position.set(-65, 108, 40);
  site.add(sun, new THREE.HemisphereLight(horizon, '#515C64', 1.15));
  return site;
}

let record;
export function landedSite() {
  if (!record) {
    record = new THREE.Scene();
    record.background = new THREE.Color(horizon);
    record.fog = new THREE.FogExp2(horizon, 0.005);
    landingSite(record);
  }
  return record;
}

export function overcast(parent) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1850, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 sky; void main() {
      sky = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
    fragmentShader: `varying vec3 sky;
      void main() {
        vec3 ray = normalize(sky);
        float height = max(0.0, ray.y);
        float streak = sin(38.0 * height + sin(ray.x * 8.0 + ray.z * 12.0)) * 0.5
          + sin(77.0 * height + ray.z * 15.0 + sin(ray.x * 25.0)) * 0.22;
        vec3 color = mix(vec3(0.26,0.47,0.54), vec3(0.085,0.20,0.32), smoothstep(0.0,0.68,height));
        color = mix(color, vec3(0.43,0.61,0.66), 0.4 * smoothstep(0.02,0.58,streak));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  dome.visible = false;
  dome.renderOrder = -2;
  parent.add(dome);
  return dome;
}

export function gate(parent) {
  const ring = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(27, 0.48, 8, 96), new THREE.MeshBasicMaterial({ color: '#75E6EF' }));
  ring.add(rim);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(26.9, 96), new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 point; void main(){point=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `
      varying vec2 point;
      void main(){
        float r = length(point);
        float ripple = sin(38.0*r + point.x*point.y*31.0)*0.5+0.5;
        float veil = 0.23 + 0.48*pow(r,4.0) + ripple*0.13;
        gl_FragColor = vec4(mix(vec3(0.01,0.23,0.44),vec3(0.11,0.78,0.85),pow(r,3.0)),veil);
      }
    `,
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
  }));
  ring.add(halo);
  parent.add(ring);
  return ring;
}

export function ilus(parent) {
  const planet = new THREE.Mesh(new THREE.SphereGeometry(56, 48, 32), new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 globe;
      varying vec3 sight;
      varying vec3 normalInView;
      void main() {
        globe = normalize(position);
        vec4 vertex = modelViewMatrix * vec4(position, 1.0);
        sight = -vertex.xyz;
        normalInView = normalMatrix * normal;
        gl_Position = projectionMatrix * vertex;
      }
    `,
    fragmentShader: `
      varying vec3 globe;
      varying vec3 sight;
      varying vec3 normalInView;
      float seed(vec3 p) {
        return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
      }
      float noise(vec3 p) {
        vec3 i = floor(p);
        vec3 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(seed(i), seed(i + vec3(1,0,0)), f.x), mix(seed(i + vec3(0,1,0)), seed(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(seed(i + vec3(0,0,1)), seed(i + vec3(1,0,1)), f.x), mix(seed(i + vec3(0,1,1)), seed(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 p = normalize(globe);
        float land = 0.7 * noise(p * 9.0) + 0.3 * noise(p * 23.0);
        vec3 cloudAt = p * 20.0 + vec3(1.5 * noise(p * 4.0), noise(p * 8.0), 3.1);
        float cloud = smoothstep(0.40, 0.69, noise(cloudAt) * 0.64 + noise(cloudAt * 2.6) * 0.24 + noise(cloudAt * 5.0) * 0.12);
        vec3 n = normalize(normalInView);
        float lit = 0.52 + 0.48 * max(dot(n, normalize(vec3(-0.3, 0.55, 0.76))), 0.0);
        float rim = pow(1.0 - max(0.0, dot(n, normalize(sight))), 4.0);
        vec3 soil = mix(vec3(0.070,0.125,0.235), vec3(0.27,0.23,0.22), smoothstep(0.36, 0.63, land));
        vec3 color = mix(soil, vec3(0.64,0.72,0.83), 0.88 * cloud) * lit;
        gl_FragColor = vec4(color + vec3(0.14,0.34,0.68) * rim, 1.0);
        #include <colorspace_fragment>
      }
    `,
  }));
  parent.add(planet);
  return planet;
}

export function disposeScenery(scenery) {
  const materials = new Set();
  scenery.traverse((part) => {
    part.geometry?.dispose();
    part.userData.terrainMap?.dispose();
    if (part.material) materials.add(part.material);
  });
  for (const material of materials) material.dispose();
  scenery.removeFromParent();
}
