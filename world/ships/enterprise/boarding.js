// The berth and room pads share the same cool column. The beam moves the owner on the
// cabin's usual cut. Each room emitter is addressed independently.
import { THREE } from '../../../storyboard/rig.js';
import { PADS, TRANSPORTER, SHUTTLEBAY } from './plan.js';

const SECONDS = 4.2;
const CUT = 0.5;
const TINT = '#DCEFFF';
const clamp = (p) => Math.min(1, Math.max(0, p));
const rise = (p, a, b) => {
  const v = clamp((p - a) / (b - a));
  return v * v * (3 - 2 * v);
};

const lineFragment = `
  varying float light;
  void main() {
    gl_FragColor = vec4(0.93, 0.97, 1.0, light);
  }
`;

function spiralGeometry() {
  const segments = [];
  for (let i = 0; i < 1584; i += 1) {
    const band = Math.floor(i / 24);
    const offset = (i % 24) / 24;
    const angle = offset * 6.283 + band * 2.39;
    const height = (band + 0.82 * offset) / 66;
    const radius = 0.68 + 0.28 * Math.sin(i * 12.43) ** 2;
    const arc = 0.09 + 0.65 * Math.sin(i * 5.12) ** 2;
    segments.push(angle, height, radius, angle + arc, height + 0.006, radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(segments, 3));
  return geometry;
}

const spirals = spiralGeometry();
const sheet = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0);

export function beamColumn(parent, at, height, radius) {
  const column = new THREE.Group();
  column.position.set(...at);
  column.scale.set(radius, height, radius);
  column.visible = false;
  parent.add(column);
  const uniforms = { energy: { value: 0 }, time: { value: 0 } };
  const winding = new THREE.LineSegments(spirals, new THREE.ShaderMaterial({
    uniforms, fragmentShader: lineFragment,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      uniform float energy;
      uniform float time;
      varying float light;
      void main() {
        float y = fract(position.y + time * 0.35);
        float peak = smoothstep(0.42, 0.79, energy);
        float turn = position.x + y * 23.0 + time * 5.1;
        float r = position.z * (0.78 + 0.24 * peak + 0.14 * sin(y * 44.0 - time * 9.0));
        float ends = smoothstep(0.0, 0.035, y) * (1.0 - smoothstep(0.965, 1.0, y));
        float spark = 0.34 + 0.66 * pow(0.5 + 0.5 * sin(y * 71.0 + position.z * 48.0 - time * 12.0), 4.0);
        float strands = fract(sin(floor(position.y * 66.0) * 91.47) * 43758.54);
        light = (0.19 + 0.81 * energy) * spark * ends * smoothstep(strands - 0.12, strands, 0.31 + 0.79 * peak);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(cos(turn) * r, y, sin(turn) * r, 1.0);
      }
    `,
  }));
  winding.frustumCulled = false;
  column.add(winding);
  const core = new THREE.ShaderMaterial({
    uniforms, transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `
      varying vec2 point;
      void main() {
        point = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float energy;
      uniform float time;
      varying vec2 point;
      void main() {
        float peak = smoothstep(0.48, 0.80, energy);
        float drift = 0.11 * sin(point.y * 32.0 - time * 9.0) + 0.053 * sin(point.y * 79.0 + time * 7.0);
        float across = abs(point.x * 2.0 - 1.0 + drift);
        float end = smoothstep(0.0, 0.038, point.y) * (1.0 - smoothstep(0.962, 1.0, point.y));
        float waist = 1.0 + 0.29 * sin(point.y * 54.0 + time * 7.0);
        float core = exp(-3.8 * across * across * waist) * (1.0 - smoothstep(0.48, 0.98, across));
        float flutter = 0.79 + 0.21 * sin(point.y * 64.0 - time * 18.0);
        gl_FragColor = vec4(mix(vec3(0.71, 0.87, 1.0), vec3(1.0, 0.98, 0.93), peak),
          core * end * flutter * peak * 0.36);
      }
    `,
  });
  const volume = [0, Math.PI / 3, 2 * Math.PI / 3].map((turn) => {
    const face = new THREE.Mesh(sheet, core);
    face.rotation.y = turn;
    face.scale.x = 1.29;
    column.add(face);
    return face;
  });
  return (energy, time) => {
    column.visible = energy > 0.004;
    column.userData.energy = energy;
    volume.forEach((face) => { face.visible = energy > 0.48; });
    uniforms.energy.value = energy;
    uniforms.time.value = time;
  };
}

const berthColumns = new WeakMap();
export function cockpit(g, m, parts) {
  if (!parts?.pad) return {};
  const show = beamColumn(g, PADS.hangar.at, 2.45, 0.53);
  berthColumns.set(parts, show);
  parts.halo?.material.color.set('#90DFFF');
  for (const lamp of parts.lamps ?? []) lamp.material.color.set(TINT);
  return {};
}

// Until the refit supplies its own pads, use the existing centres and the ceiling over them.
export function roomBeams(zone, pads = TRANSPORTER.SIX.map(([x, z]) => ({
  at: [x, TRANSPORTER.Y + TRANSPORTER.RISE, z],
  height: TRANSPORTER.NOOK_HIGH - TRANSPORTER.RISE,
  radius: 0.42,
}))) {
  const bank = new THREE.Group();
  bank.name = 'enterprise-transporter-beams';
  zone.add(bank);
  const emitters = pads.map(({ at, height, radius }) => beamColumn(bank, at, height, radius));
  return (levels, time) => emitters.forEach((show, i) => show(levels[i] ?? 0, time + i * 0.23));
}

// The test panel sweeps the six emitters in pairs. Each pair holds a short low-power diagnostic
// before opening its core. Landing and return still use pad one.
export function circuitBeams(t, own) {
  if (own?.beaming || !own?.setBeam) return;
  const test = (own.test ?? -1) * 7.4;
  const pulse = (p) => (0.36 * rise(p, 0, 0.10) + 0.64 * rise(p, 0.33, 0.50)) * (1 - rise(p, 0.71, 1));
  own.setBeam(padLevels((i) => pulse((test - Math.floor(i / 2) * 2.45 - (i % 2) * 0.11) / 2.4)), t);
}

const padLevels = (pick) => Array.from({ length: 6 }, (_, i) => pick(i));

function berthSignals(parts, energy, levers) {
  if (parts?.halo) parts.halo.material.opacity = 0.48 * energy;
  (parts?.lamps ?? []).forEach((lamp, i) => {
    lamp.visible = energy > (i + 0.5) / 6;
  });
  (parts?.sliders ?? []).forEach((slider, i) => {
    slider.userData.rest ??= slider.position.z;
    slider.position.z = slider.userData.rest + 0.2 * clamp(levers * 1.15 - i * 0.075);
  });
}

export const beam = {
  seconds: SECONDS,
  cut: CUT,
  frame(p, { leaving, parts, room, where, done }) {
    const t = p * SECONDS;
    const energy = done ? 0 : rise(p, 0, 0.2) * (1 - rise(p, 0.84, 1));
    const dark = done ? 0 : rise(p, 0.02, 0.22) * (1 - rise(p, 0.68, 0.98));
    const levers = done ? 0 : rise(p, 0.02, 0.2) * (1 - rise(p, 0.78, 0.96));
    const inRoom = where ? where === 'room' : leaving ? p < CUT : p >= CUT;
    const roomEnergy = inRoom ? energy : 0;
    const berthEnergy = inRoom ? 0 : energy;
    if (parts) {
      berthColumns.get(parts)?.(berthEnergy, t);
      berthSignals(parts, berthEnergy, levers);
    }
    const own = room?.transporter;
    if (own) {
      own.padEnergy = padLevels((i) => i === 0 ? roomEnergy : 0);
      own.setBeam?.(own.padEnergy, t);
      own.energy = roomEnergy;
      own.beaming = !done;
      own.dark = dark;
      if (done) {
        own.armed = -1;
        own.raised = [0, 0, 0];
        own.levels = [0, 0, 0];
      }
      own.sliders?.forEach((knob, i) => {
        knob.position.z = 0.2 - 0.36 * clamp(levers * 1.15 - i * 0.075);
      });
    }
    const fade = done ? 0 : rise(p, 0.4, 0.49) * (1 - rise(p, 0.51, 0.62));
    return { fade, tint: TINT };
  },
};

// The default berth action still beams. The marked shuttle staging point is selected
// only once the arrival hall has a working deck and return route.
export function shuttleBoarding([x, y, z]) {
  const { at, radius } = SHUTTLEBAY.berth;
  return Math.abs(y - at[1]) < 0.8 && Math.hypot(x - at[0], z - at[2]) <= radius ? 'shuttlebay' : null;
}
