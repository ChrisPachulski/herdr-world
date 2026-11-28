// The moving hull returns its own power rig when the Kelvin geometry is installed.
import { glow, sign } from '../../../storyboard/rig.js';
import { BOW, LEVEL, SCALE, SHUTTLEBAY, toShip } from './plan.js';

const [, BAY_FLOOR, BAY_SILL] = toShip(SHUTTLEBAY.stern.at);

export function buildDrive(g, parts) {
  if (parts.power) return;
  const at = ([x, y, z]) => [x * SCALE, LEVEL + y * SCALE, BOW + z * SCALE];
  parts.power = {
    impulse: [-4.3, 4.3].map((x) => glow(g, '#FF603C', 1.05, ...at([x, 3.6, -128.2]), 0)),
    nacelles: [-33, 33].map((x) => glow(g, '#75DFFF', 1.05, ...at([x, 6.5, -289]), 0)),
  };
}

export function burn(parts, level) {
  const { impulse = [], nacelles = [], collector, bay } = parts?.power ?? {};
  const p = Math.min(1, Math.max(0, level));
  for (const flare of impulse) {
    flare.visible = p > 0;
    flare.material.opacity = p * 0.82;
  }
  for (const flare of nacelles) {
    flare.visible = p > 0;
    flare.material.opacity = p * 0.82;
  }
  if (collector) collector.emissiveIntensity = 0.027 + 0.9 * p;
  if (bay) {
    bay.open.visible = p <= 0.025;
    bay.closed.visible = !bay.open.visible;
    if (!bay.open.visible) bay.arrival.visible = false;
  }
  if (p === 0 && parts?.power?.escort) parts.power.escort.visible = false;
}

export function arrivalPose(seconds) {
  const t = seconds % 24;
  if (t >= 7.5) return null;
  const p = t / 7.5;
  const turn = Math.max(0, 1 - 2.25 * p);
  return {
    at: [1.78 * turn * turn, BAY_FLOOR + 0.27 + 0.47 * (1 - p), BAY_SILL - 3.12 + 4.45 * p],
    turn: -0.23 * turn,
  };
}

// The same shuttle clears the aft opening and continues along the lit centre lane.
export function shuttleApproach(parts, seconds, phase) {
  const bay = parts?.power?.bay;
  if (!bay) return;
  const pose = phase === 'docked' && bay.open.visible ? arrivalPose(seconds) : null;
  bay.arrival.visible = !!pose;
  if (!pose) return;
  bay.arrival.position.set(...pose.at);
  bay.arrival.rotation.y = pose.turn;
}

// The escort accelerates ahead during lift, then banks away to starboard during the exterior leg.
export function hangar(parts, _level, { state, progress, clearance }) {
  const escort = parts?.power?.escort;
  if (!escort) return;
  const lift = state === 'lifting';
  if (state !== 'outbound') delete escort.userData.launchClearance;
  if (!lift && state !== 'outbound') {
    escort.visible = false;
    return;
  }
  if (state === 'outbound') escort.userData.launchClearance ??= clearance;
  const p = lift ? progress : Math.min(1, Math.abs(clearance - escort.userData.launchClearance) / 36);
  escort.visible = p < 1 || lift;
  if (!escort.visible) return;
  const turn = p * p;
  escort.position.set(lift ? -2.88 + 0.85 * p : -2.03 + 26 * turn,
    lift ? LEVEL + 2.31 - 0.66 * p : LEVEL + 1.65 + 3.1 * turn,
    lift ? BOW + 4.55 + 0.85 * p : BOW + 5.4 + 24 * p);
  escort.rotation.y = lift ? -0.13 + 0.13 * p : 1.08 * turn;
  escort.rotation.z = lift ? 0 : -0.37 * p;
}

// Teal telemetry on the glass tracks the factor used by the navigation controls.
export function warpTelemetry(viewer, wide, tall) {
  const display = sign(viewer, wide, tall, () => {}, { z: 0.025, ppm: 180, transparent: true, fog: false });
  display.renderOrder = 2;
  const texture = display.material.map;
  const page = texture.image;
  const pen = page.getContext('2d');
  const { width: w, height: h } = page;
  let last = '';
  return (phase, factor) => {
    const key = `${phase}|${factor}`;
    if (last === key) return;
    last = key;
    pen.clearRect(0, 0, w, h);
    const outline = (points) => {
      pen.beginPath();
      points.forEach(([x, y], i) => (i ? pen.lineTo(x * w, y * h) : pen.moveTo(x * w, y * h)));
      pen.closePath();
      pen.fill();
      pen.stroke();
    };
    pen.fillStyle = 'rgba(12, 88, 96, 0.42)';
    pen.strokeStyle = 'rgba(113, 239, 237, 0.64)';
    pen.lineWidth = Math.max(1, w * 0.002);
    outline([[0.29, 0.03], [0.71, 0.03], [0.76, 0.13], [0.68, 0.16], [0.32, 0.16], [0.24, 0.13]]);
    if (phase === 'jump') {
      outline([[0.019, 0.03], [0.155, 0.03], [0.13, 0.14], [0.074, 0.22], [0.019, 0.22]]);
      outline([[0.981, 0.03], [0.845, 0.03], [0.87, 0.14], [0.926, 0.22], [0.981, 0.22]]);
      pen.fillStyle = '#8DD9DC';
      pen.font = `${Math.round(h * 0.026)}px monospace`;
      pen.textAlign = 'left';
      pen.fillText('COURSE', w * 0.034, h * 0.10);
      pen.fillText('LOCKED', w * 0.034, h * 0.155);
      pen.textAlign = 'right';
      pen.fillText('WARP', w * 0.964, h * 0.10);
      pen.fillText('STABLE', w * 0.964, h * 0.155);
    }
    pen.fillStyle = '#B2FAF4';
    pen.font = `600 ${Math.round(h * 0.044)}px monospace`;
    pen.textAlign = 'center';
    pen.fillText(`WARP FACTOR ${factor.toFixed(3)}`, w * 0.5, h * 0.113);
    texture.needsUpdate = true;
  };
}
