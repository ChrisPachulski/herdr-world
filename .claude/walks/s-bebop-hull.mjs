// Supplemental hull views from the board. Draw a local copy without boarding.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SHOTS = [
  { name: '01-low-port-bow', day: true, at: [15.5, 1.58, 15.1], look: [1.15, 3.01, 8.85], fov: 45 },
  { name: '02-high-head-on', sea: 0, at: [0, 12.7, 46], look: [0, 3.88, 1], fov: 25 },
  { name: '03-sea-departure', sea: 1, at: [0, 1.55, -51], look: [0, 6.9, -6], fov: 39 },
  { name: '03-cold-astern', at: [0, 3.9, -37], look: [0, 3.45, -6], fov: 33 },
  { name: '04-stern-cold', at: [17.8, 0.8, -27], look: [0, 2.95, -4], fov: 37, roll: -0.27 },
  { name: '05-stern-powered', power: 1, at: [17.8, 0.8, -27], look: [0, 2.95, -4], fov: 37, roll: -0.27 },
  { name: '06-ventral-intakes', at: [10.25, -3.6, 1.4], look: [2.65, 2.26, -5.45], fov: 56, roll: 0.19 },
  { name: '07-stern-below-powered', power: 1, at: [-7.1, -7.45, -28], look: [0, 3.0, -7.1], fov: 47, roll: 0.4 },
  { name: '08-mars', mars: true, power: 0.6, at: [19, 22, -72], look: [0, 2.2, -4], fov: 47, roll: -0.23 },
  { name: '09-banked-deck', day: true, at: [6.6, 17, 12.4], look: [0, 3.45, 7.9], fov: 42, roll: 0.47 },
  { name: '10-port-livery', day: true, at: [10.7, 4.52, -1.37], look: [3.13, 4.08, -1.33], fov: 37 },
  { name: '11-crane-pockets', day: true, at: [7.2, 4.47, -3.17], look: [2.83, 5.92, -6.68], fov: 45, roll: -0.17 },
  { name: '12-anchor-stowed', anchor: 0, at: [0, 7.45, -3.3], look: [0, 5.45, -7.2], fov: 61 },
  { name: '12-anchor-extended', anchor: 1, at: [-7.3, 8.32, -0.1], look: [-6.4, 5.92, -6.76], fov: 62, roll: 0.13 },
  { name: '13-sea-stance', sea: 0, at: [11.6, 1.12, -11.4], look: [5.2, 1.3, -8.67], fov: 52 },
  { name: '17-deck-edge', day: true, at: [6.4, 3.74, 9.3], look: [1.85, 2.93, 8.3], fov: 66 },
  { name: '24-bridge-glass', at: [-1.19, 6.77, 7.95], look: [0, 5.95, 2.79], fov: 38 },
];

export default async ({ page }, { out = path.resolve(process.argv[4]), frames = process.env.ONLY?.split(',') } = {}) => {
  const shotList = frames ? SHOTS.filter(({ name }) => frames.includes(name.slice(0, 2))) : SHOTS;
  if (!shotList.length) return [];
  await mkdir(out, { recursive: true });
  await page.waitForFunction(() => window.herdrWorld?.renderer);
  const shots = await page.evaluate(async (settings) => {
    const [{ THREE }, { buildShip, hideGround }, { anchor, burn, seaPose }] = await Promise.all([
      import('/storyboard/rig.js'), import('/world/ships/index.js'), import('/world/ships/bebop/hull.js'),
    ]);
    const world = window.herdrWorld;
    const scene = new THREE.Scene();
    const craft = buildShip('bebop');
    const { parts } = craft.userData;
    const receiver = new THREE.Group();
    const skin = new THREE.MeshStandardMaterial({ color: '#A8AFB0', roughness: 0.74 });
    const plate = new THREE.MeshStandardMaterial({ color: '#CBD2CB', roughness: 0.69 });
    const seal = new THREE.MeshStandardMaterial({ color: '#434247', roughness: 0.84 });
    const panel = new THREE.Shape();
    panel.moveTo(-1.45, -1.22);
    panel.lineTo(1.1, -1.22);
    panel.lineTo(1.58, -0.56);
    panel.lineTo(1.58, 0.75);
    panel.lineTo(0.9, 1.28);
    panel.lineTo(-1.12, 1.28);
    panel.lineTo(-1.45, 0.8);
    panel.closePath();
    receiver.add(new THREE.Mesh(new THREE.ExtrudeGeometry(panel, { depth: 0.08, bevelSize: 0.09, bevelThickness: 0.075, bevelSegments: 1 }), plate));
    const shipSide = new THREE.Mesh(new THREE.BoxGeometry(1.85, 3.85, 0.98), skin);
    shipSide.position.set(-0.83, 0.2, -0.46);
    receiver.add(shipSide);
    const joint = new THREE.Mesh(new THREE.BoxGeometry(0.055, 2.35, 0.03), seal);
    joint.position.set(-0.64, 0.018, 0.15);
    receiver.add(joint);
    const sky = new THREE.Color('#5D88AD');
    const space = new THREE.Color('#141821');
    const sunlight = new THREE.DirectionalLight('#FFF0D9', 2.7);
    sunlight.position.set(11, 13, -6);
    const ambient = new THREE.HemisphereLight('#B8CFE1', '#615353', 0.38);
    scene.add(craft, receiver, sunlight, ambient);
    const skyPoints = new Float32Array(1150 * 3);
    for (let i = 0; i < skyPoints.length / 3; i += 1) {
      const up = (i + 0.5) / (skyPoints.length / 3) * 2 - 1;
      const around = i * Math.PI * (3 - Math.sqrt(5));
      const ring = Math.sqrt(1 - up * up);
      skyPoints.set([325 * ring * Math.cos(around), 325 * up, 325 * ring * Math.sin(around)], i * 3);
    }
    const skyGeometry = new THREE.BufferGeometry();
    skyGeometry.setAttribute('position', new THREE.BufferAttribute(skyPoints, 3));
    const stars = new THREE.Points(skyGeometry, new THREE.PointsMaterial({ color: '#9296A8', size: 0.72, toneMapped: false }));
    scene.add(stars);
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(220, 220), new THREE.ShaderMaterial({
      vertexShader: `
        varying vec2 water;
        void main() {
          water = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        varying vec2 water;
        void main() {
          float crest = sin(water.y * 8.0 + sin(water.x * 0.67) * 1.8)
            + 0.68 * sin(water.y * 16.3 - water.x * 0.91);
          float shine = smoothstep(1.05, 1.6, crest) * (0.52 + 0.48 * sin(water.x * 3.1));
          float distanceFromHull = length(water) / 85.;
          vec3 color = mix(vec3(0.075, 0.17, 0.36), vec3(0.28, 0.45, 0.61), clamp(distanceFromHull, 0., 1.));
          gl_FragColor = vec4(color + shine * vec3(0.27, 0.43, 0.52), 1.);
        }`,
    }));
    ocean.rotation.x = -Math.PI / 2;
    scene.add(ocean);
    const terrain = new THREE.Mesh(new THREE.SphereGeometry(430, 48, 28), new THREE.ShaderMaterial({
      uniforms: { sun: { value: new THREE.Vector3(0.8, 0.9, -0.4).normalize() } },
      vertexShader: `
        varying vec3 surface;
        void main() {
          surface = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        }`,
      fragmentShader: `
        uniform vec3 sun;
        varying vec3 surface;
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3. - 2. * f);
          return mix(mix(fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.54),
                         fract(sin(dot(i + vec2(1., 0.), vec2(127.1, 311.7))) * 43758.54), f.x),
                     mix(fract(sin(dot(i + vec2(0., 1.), vec2(127.1, 311.7))) * 43758.54),
                         fract(sin(dot(i + vec2(1., 1.), vec2(127.1, 311.7))) * 43758.54), f.x), f.y);
        }
        void main() {
          vec3 n = normalize(surface);
          vec2 p = n.xz;
          float rock = noise(p * 25.) * 0.5 + noise(p * 85.) * 0.32 + noise(p * 260.) * 0.18;
          vec2 cell = fract(p * 46. + noise(p * 36.) * 0.3) - 0.5;
          float rim = 1. - smoothstep(0.025, 0.07, abs(length(cell) - 0.25));
          vec3 hue = mix(vec3(0.15, 0.061, 0.046), vec3(0.48, 0.224, 0.155), rock + rim * 0.1);
          gl_FragColor = vec4(hue * (0.43 + 0.57 * max(0., dot(n, sun))), 1.);
        }`,
    }));
    terrain.position.set(0, -447, 25);
    scene.add(terrain);
    try {
      return settings.map(({ name, sea, day, mars = false, power = 0, anchor: extension, at, look, fov, roll = 0 }) => {
        const afloat = sea !== undefined;
        scene.background = afloat || day ? sky : space;
        ocean.visible = afloat || day;
        stars.visible = !ocean.visible;
        terrain.visible = mars;
        sunlight.color.set(mars ? '#E9A47F' : '#FFF0D9');
        sunlight.intensity = mars ? 1.7 : 2.7;
        ambient.intensity = afloat || day ? 0.85 : 0.29;
        seaPose(parts, afloat, sea);
        if (!afloat) {
          hideGround(craft);
          parts.portRail.visible = true;
          parts.masts.visible = false;
          burn(parts, power);
        }
        anchor(parts, 0, extension);
        receiver.visible = extension === 1;
        if (receiver.visible) {
          const fitting = parts.anchors[0];
          const tip = fitting.point.localToWorld(new THREE.Vector3(0, 0.27, 0));
          const launch = fitting.point.parent.getWorldPosition(new THREE.Vector3());
          const inward = tip.clone().sub(launch).normalize();
          receiver.position.copy(tip).addScaledVector(inward, 0.13);
          receiver.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), inward.negate());
        }
        const camera = new THREE.PerspectiveCamera(fov, world.camera.aspect, 0.04, 1100);
        camera.position.set(...at);
        camera.lookAt(...look);
        camera.rotateZ(roll);
        world.renderer.render(scene, camera);
        return [name, world.renderer.domElement.toDataURL('image/png').split(',')[1]];
      });
    } finally {
      const disposable = new Set();
      scene.traverse((object) => {
        if (object.geometry) disposable.add(object.geometry);
        if (object.material) disposable.add(object.material);
      });
      for (const item of disposable) item.dispose();
    }
  }, shotList);
  for (const [name, data] of shots) await writeFile(path.join(out, name + '.png'), Buffer.from(data, 'base64'));
  return shots.map(([name]) => name);
};
