// The Heron's flight between the hangar and the path round the planet, as seen from the flight deck's
// windows (interior.flight, contract.md, "Flying from inside"). A tail-sitter's own profile, as the
// DC-X and the lunar module flew it (34, 38, 39, 41): it climbs straight up on its main engine with
// the station falling away below; pitches over toward the canopy's side on its thruster quads until
// it flies nose first, the canopy looking down on the station as it shrinks; coasts; flips over to
// fly tail first; and brakes on its main engine, the planet it is bound for rising in the chin
// windows under the tail and the sun in the overhead window; then it coasts into its path. Coming
// home it is the same from the planet to the station.
//
// It is drawn in its own coordinates: the ship at the origin with its canopy looking toward -z and
// its nose toward +y, as the world places the hull (the hull's +z on the effect's -z). The sky, the
// sun and both bodies are carried with the eye and turned as the ship turns (plan.js course), so the
// ship and the room stay still and the outside wheels past the windows. The hull flies in it too,
// as body.js builds it, its engine and its quads lit for the moment of the course. What it looks
// like depends on p alone: the stars are placed by a hash of their number.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { kit } from '../../../storyboard/shipkit.js';
import { hash, PAINT, ACCENT } from './kit.js';
import { FLIGHT, ENGINE, RCS, course, halfAt } from './plan.js';
import { flying, look } from './body.js';

export const SECONDS = FLIGHT.seconds;
const FIELD = 2400;                                 // the stars, over the whole sky
const SKY = 1500;                                   // how far off they are
const FAR = 9000;                                   // the deepest the effect is drawn
const BODY = 600;                                   // the radius of the station and of the planet

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (a, b, x) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// The station's face: grey plating in bands of panels with a dark trench round its middle.
function stationFace(pen, w, h) {
  pen.fillStyle = '#7C8188';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    const x = hash(i * 2 + 11) * w;
    const y = hash(i * 2 + 12) * h;
    const k = 100 + Math.floor(hash(i + 400) * 50);
    pen.fillStyle = `rgb(${k},${k + 4},${k + 10})`;
    pen.fillRect(x, y, w * (0.004 + 0.02 * hash(i + 900)), h * (0.003 + 0.01 * hash(i + 1300)));
  }
  pen.fillStyle = '#2C3036';
  pen.fillRect(0, h * 0.495, w, h * 0.012);
}

// The planet's face: banded cloud over ocean and land, from a hash, the same every time.
function planetFace(tint) {
  return (pen, w, h) => {
    pen.fillStyle = tint.sea;
    pen.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i += 1) {
      const x = hash(i * 3 + 51) * w;
      const y = h * (0.15 + 0.7 * hash(i * 3 + 52));
      const r = w * (0.01 + 0.05 * hash(i * 3 + 53));
      pen.fillStyle = tint.land;
      pen.beginPath();
      pen.ellipse(x, y, r * 1.6, r, 0, 0, Math.PI * 2);
      pen.fill();
    }
    for (let i = 0; i < 40; i += 1) {
      const y = h * hash(i + 700);
      pen.fillStyle = `rgba(255,255,255,${0.1 + 0.25 * hash(i + 760)})`;
      pen.fillRect(0, y, w, h * (0.004 + 0.02 * hash(i + 820)));
    }
  };
}

// A soft round glow, for the sun and the engine's light.
let halo = null;
function haloTexture() {
  halo ??= canvasTex(128, 128, (pen) => {
    const r = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.15, 'rgba(255,255,255,0.75)');
    r.addColorStop(0.45, 'rgba(255,255,255,0.12)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = r;
    pen.fillRect(0, 0, 128, 128);
  });
  return halo;
}

// Where the ship is on its way at p: how far it has climbed from the body it left (in body radii
// over its surface) and how far it still is from the one it is bound for. By the cruise the body it
// left is a globe under the canopy, whole within the centre pane, and shrinking.
function distances(p) {
  const left = 0.05 + 1.2 * ease(0, 0.3, p) ** 1.5 + 8 * ease(0.25, 0.7, p);
  const ahead = 0.18 + 9 * (1 - ease(0.45, 0.95, p));
  return { left, ahead };
}

// Where things stand in the sky before the ship turns, as unit vectors from the ship: the sun, off
// the course's side and behind the canopy, so the body under the canopy in the cruise and the one
// under it in the braking burn both show their lit side, a terminator across them; the body left
// behind, straight under the tail; and the body it is bound for, high over the nose and a little
// forward along the course. Nose first that one is behind the canopy, over the cabin's back; once
// flipped tail first it lies 27 degrees under the canopy's level, so its limb rises in the chin
// windows and the foot of the centre pane through the braking burn.
const SUN = new THREE.Vector3(0.4, 0.15, 0.9).normalize();
const LEFT = new THREE.Vector3(0, -1, 0);
const BOUND = new THREE.Vector3(0, 1, -0.5).normalize();
const PITCH = new THREE.Vector3(1, 0, 0);

// The sky at p as seen from the ship, in the effect's coordinates: the sun's way, the way to the
// body left behind and to the one bound for (unit vectors), and how far off each body's middle is,
// in its radii. The ship turns nose toward the canopy's side and later over to tail first; the sky
// turns the other way about it.
export function sky(p) {
  const turn = new THREE.Quaternion().setFromAxisAngle(PITCH, course(p).pitch);
  const { left, ahead } = distances(p);
  return {
    sun: SUN.clone().applyQuaternion(turn),
    from: LEFT.clone().applyQuaternion(turn),
    to: BOUND.clone().applyQuaternion(turn),
    left: 1 + left,
    ahead: 1 + ahead,
  };
}

export function create({ outbound = true } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#010103');
  const made = [];
  const keep = (thing) => {
    made.push(thing);
    return thing;
  };
  const carried = new THREE.Group();
  scene.add(carried);

  // Light: the sun's (SUN), a little fill, and the engine's thrown up from under the tail.
  const sunlight = new THREE.DirectionalLight('#FFF2DC', 1.8);
  scene.add(sunlight);
  scene.add(new THREE.AmbientLight('#5A6274', 0.4));
  const enginelight = new THREE.DirectionalLight('#FFB070', 0);
  enginelight.position.set(0, -100, 0);
  scene.add(enginelight);

  // The stars, over the whole sky.
  const spread = new Float32Array(FIELD * 3);
  const tints = new Float32Array(FIELD * 3);
  for (let i = 0; i < FIELD; i += 1) {
    const up = 2 * hash(i * 3 + 7001) - 1;
    const round = hash(i * 3 + 7002) * Math.PI * 2;
    const off = Math.sqrt(1 - up * up);
    spread.set([off * Math.cos(round) * SKY, up * SKY, off * Math.sin(round) * SKY], i * 3);
    const b = 0.35 + 0.65 * hash(i * 3 + 7003) ** 2;
    const warm = hash(i * 3 + 7004);
    tints.set([b, b * (0.92 + 0.08 * warm), b * (1.05 - 0.2 * warm)], i * 3);
  }
  const field = keep(new THREE.BufferGeometry());
  field.setAttribute('position', new THREE.BufferAttribute(spread, 3));
  field.setAttribute('color', new THREE.BufferAttribute(tints, 3));
  const stars = new THREE.Points(field, keep(new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false, fog: false })));
  stars.frustumCulled = false;
  stars.renderOrder = -1;
  carried.add(stars);

  // The sun, far off.
  const sun = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: haloTexture(), color: '#FFE9C0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false })));
  sun.position.copy(SUN).multiplyScalar(SKY * 0.9);
  sun.scale.setScalar(160);
  carried.add(sun);

  // The body the ship leaves, under its tail at the start, and the one it is bound for, over its
  // nose along the course (sky()): the station and the planet, the other way round coming home.
  const sphere = keep(new THREE.SphereGeometry(1, 64, 32));
  const station = new THREE.Mesh(sphere, keep(new THREE.MeshStandardMaterial({ map: keep(canvasTex(512, 256, stationFace)), roughness: 0.85, metalness: 0.2 })));
  const planet = new THREE.Mesh(sphere, keep(new THREE.MeshStandardMaterial({ map: keep(canvasTex(512, 256, planetFace(outbound ? { sea: '#2F5D86', land: '#6B7A4A' } : { sea: '#5A4A7A', land: '#8A7A5A' }))), roughness: 0.9 })));
  const [from, to] = outbound ? [station, planet] : [planet, station];
  for (const body of [from, to]) {
    body.scale.setScalar(BODY);
    carried.add(body);
  }

  // The engine's glow under the tail, and a puff at each thruster quad.
  const tail = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: haloTexture(), color: '#FFB070', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false })));
  tail.position.set(0, ENGINE.bell.exit - 1.4, 0);
  scene.add(tail);
  const puffs = RCS.quads.bearings.map((a) => {
    const r = halfAt(RCS.quads.y) * 1.25;
    const puff = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: haloTexture(), color: '#E8F0FF', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false })));
    puff.position.set(-r * Math.sin(a), RCS.quads.y, -r * Math.cos(a));
    scene.add(puff);
    return puff;
  });

  const ship = flying(kit(ACCENT, PAINT));
  scene.add(ship.group);

  const eye = new THREE.Vector3();
  return {
    scene,
    seconds: SECONDS,
    depth: { near: 0.1, far: FAR },
    frame(p, camera) {
      const now = course(p);
      const seen = sky(p);
      // The sky is carried with the eye, turned as sky() has it: the stars and the sun with it, the
      // two bodies set along their ways.
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      carried.rotation.x = now.pitch;
      carried.updateMatrixWorld(true);
      from.position.copy(LEFT).multiplyScalar(BODY * seen.left);
      to.position.copy(BOUND).multiplyScalar(BODY * seen.ahead);
      from.visible = seen.left < 8;
      to.visible = seen.ahead < 10.5;
      sunlight.position.copy(seen.sun).multiplyScalar(100);
      // The engine and the quads.
      enginelight.intensity = 1.6 * now.main;
      tail.visible = now.main > 0.02;
      tail.scale.setScalar(4 + 10 * now.main);
      tail.material.opacity = 0.85 * now.main;
      puffs.forEach((puff, i) => {
        const on = now.rcs * (0.5 + 0.5 * Math.sin(p * 400 + i * 1.7));
        puff.visible = on > 0.05;
        puff.scale.setScalar(0.4 + 0.9 * on);
        puff.material.opacity = 0.7 * on;
      });
      look(ship.parts, { phase: 'jump', main: now.main, rcs: now.rcs, vapour: 0, wash: 0, sway: [0, 0], stroke: 0, pitch: now.pitch, gear: false }, p * SECONDS);
    },
    dispose() {
      ship.group.removeFromParent();
      for (const thing of made) thing.dispose();
    },
  };
}
