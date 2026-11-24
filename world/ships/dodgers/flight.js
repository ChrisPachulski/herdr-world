// Duck Dodgers' ship between the hangar and the space's system, as seen through the bridge's
// window (interior.flight, contract.md, "Flying from inside"). The series shows the ship lifting
// away level on its two nacelle flames (03), drawn up a tractor beam (12, the junkyard's own) and
// cruising in deep blue space with star specks and pale nebula streaks (04, 05, 24, 29, 40). No
// frame shows it jump or go to hyperspace, so the run is kept plain: no streaks, no tunnel, only
// space as the series paints it, saturated mid-blue to deep blue, scattered pale specks, soft
// four-pointed stars, some of them green, speckled pale-blue ribbons (the long arc beyond the
// window in 24 and 29) and the broad teal-green arcs of 40, with near specks sliding past the
// window as the ship speeds up, cruises and slows. Outbound it runs to a planet, the owner's own
// "run to the planet": the dark slate-blue cratered world 40 shows the ship running toward, small
// ahead at first and filling a third of the window by the end. Home is the same run with no planet
// ahead. The pacing and the planet's growth are invention.
//
// It is drawn in its own coordinates: the ship at the origin, its nose toward -z. Everything is
// carried along with the eye that looks at it. What it looks like depends on p alone: the specks
// and stars are placed by a hash of their number, and each picture sets only where they are.
import { THREE, canvasTex } from '../../../storyboard/rig.js';
import { PAL, TAU, clamp, hash } from './kit.js';

export const SECONDS = { out: 9, home: 7 };
const SKY = 1500;                                   // the sky's sphere
const SPECKS = 1400;                                // pale specks painted on the sky
const STARS = 46;                                   // soft four-pointed stars painted on it
const NEAR = 700;                                   // specks near enough to slide past the window
const FIELD = { x: 90, y: 55, deep: 420 };          // the box they are scattered in round the eye, and how deep it runs ahead
const SPEED = 60;                                   // the cruise's speed past the near specks, m/s
const EASE = 0.25;                                  // the share of the run spent speeding up, and slowing down
const TURN = 0.22;                                  // how far the sky turns about the eye over the run, radians: the ship's course bending
const PLANET = { far: 1200, from: 0.03, to: 0.36, x: 0.18, y: -0.06 };  // the planet ahead: its distance, its angular radius at the start and the end, and how far off the nose it lies (radians across and up)

// How far the ship has gone at p over a run of `seconds`: speeding up evenly over the first EASE of
// it, cruising, and slowing evenly over the last.
export function travelled(p, seconds) {
  const v = SPEED * seconds;
  const q = clamp(p);
  if (q < EASE) return (v * q * q) / (2 * EASE);
  if (q <= 1 - EASE) return v * (EASE / 2 + q - EASE);
  const end = v * (1 - EASE);
  return end - (v * (1 - q) * (1 - q)) / (2 * EASE);
}

// The sky: the series' blue, deepest overhead and underfoot and brightest round the horizon,
// speckled pale ribbons, specks and soft four-pointed stars. The canvas runs from straight up (top)
// to straight down (bottom) and once round (left to right).
function skyFace(pen, w, h) {
  const fill = pen.createLinearGradient(0, 0, 0, h);
  fill.addColorStop(0, '#0A1E4E');
  fill.addColorStop(0.32, '#1A4790');
  fill.addColorStop(0.5, PAL.space);
  fill.addColorStop(0.68, '#1A4790');
  fill.addColorStop(1, '#0A1E4E');
  pen.fillStyle = fill;
  pen.fillRect(0, 0, w, h);
  // The ribbons, painted as the series paints them: a speckle of pale blue along a slow curve,
  // thick in the middle and thin at the ends. The first is the long arc across the view ahead.
  const ribbons = [
    { x0: 0.08, x1: 0.44, y: 0.44, bow: -0.09, thick: 0.05, color: '#4AB1FA' },
    { x0: 0.5, x1: 0.82, y: 0.36, bow: 0.06, thick: 0.035, color: '#3E8FE0' },
    { x0: 0.62, x1: 1.05, y: 0.6, bow: -0.05, thick: 0.04, color: '#3265BD' },
    { x0: -0.05, x1: 0.2, y: 0.66, bow: 0.04, thick: 0.03, color: '#3E8FE0' },
  ];
  // The teal-green arcs of 40: broad, soft and faint.
  ribbons.push({ x0: 0.3, x1: 0.62, y: 0.3, bow: 0.16, thick: 0.07, color: '#2FC3A8' }, { x0: 0.7, x1: 0.95, y: 0.5, bow: -0.12, thick: 0.05, color: '#36B89E' });
  ribbons.forEach((band, j) => {
    pen.fillStyle = band.color;
    for (let i = 0; i < 9000; i += 1) {
      const s = hash(j * 9001 + i * 3 + 1);
      const along = band.x0 + (band.x1 - band.x0) * s;
      const middle = band.y + band.bow * Math.sin(Math.PI * s);
      const spread = band.thick * Math.sin(Math.PI * s) * (hash(j * 9001 + i * 3 + 2) * 2 - 1);
      const x = (((along % 1) + 1) % 1) * w;
      const y = (middle + spread) * h;
      pen.globalAlpha = 0.25 + 0.5 * hash(j * 9001 + i * 3 + 3);
      pen.fillRect(x, y, 2, 2);
    }
  });
  pen.globalAlpha = 1;
  for (let i = 0; i < SPECKS; i += 1) {
    const x = hash(i * 4 + 11) * w;
    const y = (0.04 + 0.92 * hash(i * 4 + 12)) * h;
    const r = 0.6 + 1.6 * hash(i * 4 + 13) ** 4;
    pen.fillStyle = hash(i * 4 + 14) > 0.7 ? '#9FE8FF' : '#E8F4FF';
    pen.beginPath();
    pen.arc(x, y, r, 0, TAU);
    pen.fill();
  }
  // Soft four-pointed stars: a pale glow and a thin cross through it.
  for (let i = 0; i < STARS; i += 1) {
    const x = hash(i * 5 + 701) * w;
    const y = (0.12 + 0.76 * hash(i * 5 + 702)) * h;
    const s = (3 + 7 * hash(i * 5 + 703) ** 2) * (h / 1024);
    const glow = pen.createRadialGradient(x, y, 0, x, y, s * 2.2);
    glow.addColorStop(0, 'rgba(230, 246, 255, 0.9)');
    glow.addColorStop(1, 'rgba(120, 190, 255, 0)');
    pen.fillStyle = glow;
    pen.fillRect(x - s * 2.2, y - s * 2.2, s * 4.4, s * 4.4);
    pen.fillStyle = hash(i * 5 + 704) > 0.6 ? 'rgba(150, 255, 200, 0.9)' : 'rgba(240, 250, 255, 0.85)';
    pen.fillRect(x - s * 3, y - 0.6, s * 6, 1.2);
    pen.fillRect(x - 0.6, y - s * 3, 1.2, s * 6);
  }
}

// The planet's face: dark slate blue, mottled with craters, its lit side to the upper left and its
// night side falling to near black (40). Painted on an equirectangular canvas.
function planetFace(pen, w, h) {
  pen.fillStyle = '#1F2C44';
  pen.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i += 1) {
    const x = hash(i * 3 + 5001) * w;
    const y = (0.08 + 0.84 * hash(i * 3 + 5002)) * h;
    const r = (1 + 9 * hash(i * 3 + 5003) ** 3) * (w / 1024);
    pen.fillStyle = hash(i * 3 + 5004) > 0.5 ? 'rgba(10, 16, 30, 0.55)' : 'rgba(70, 92, 130, 0.35)';
    pen.beginPath();
    pen.ellipse(x, y, r * 1.4, r, 0, 0, TAU);
    pen.fill();
  }
  // The night side: the half of the sphere facing away from the light, darkened.
  const night = pen.createLinearGradient(0, 0, w, 0);
  night.addColorStop(0, 'rgba(4, 8, 18, 0)');
  night.addColorStop(0.35, 'rgba(4, 8, 18, 0)');
  night.addColorStop(0.6, 'rgba(4, 8, 18, 0.75)');
  night.addColorStop(0.9, 'rgba(4, 8, 18, 0.75)');
  night.addColorStop(1, 'rgba(4, 8, 18, 0)');
  pen.fillStyle = night;
  pen.fillRect(0, 0, w, h);
}

export function create({ outbound = true } = {}) {
  const seconds = outbound ? SECONDS.out : SECONDS.home;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL.space);
  const carried = new THREE.Group();
  scene.add(carried);
  const geometries = [];
  const materials = [];
  const textures = [];
  const keep = (thing) => {
    if (thing.isBufferGeometry) geometries.push(thing);
    else if (thing.isTexture) textures.push(thing);
    else materials.push(thing);
    return thing;
  };

  // The sky, round the eye and behind everything.
  const sky = new THREE.Mesh(keep(new THREE.SphereGeometry(SKY, 40, 20)), keep(new THREE.MeshBasicMaterial({
    map: keep(canvasTex(2048, 1024, skyFace)),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  })));
  sky.name = 'dodgers-space';
  sky.renderOrder = -1000;
  carried.add(sky);

  // The planet ahead, outbound only: it grows from small to a third of the window as the run ends.
  let planet = null;
  if (outbound) {
    planet = new THREE.Mesh(keep(new THREE.SphereGeometry(1, 48, 24)), keep(new THREE.MeshBasicMaterial({ map: keep(canvasTex(1024, 512, planetFace)), fog: false, toneMapped: false })));
    planet.name = 'dodgers-planet';
    planet.position.set(Math.sin(PLANET.x) * PLANET.far, Math.sin(PLANET.y) * PLANET.far, -Math.cos(PLANET.x) * PLANET.far);
    planet.rotation.y = 2.3;
    planet.renderOrder = -500;
    carried.add(planet);
  }

  // The near specks: points scattered in a box round the eye, sliding aft past the window as the
  // ship goes forward, and wrapped round to the far end when they pass behind.
  const seeds = new Float32Array(NEAR * 3);
  for (let i = 0; i < NEAR; i += 1) {
    seeds[i * 3] = (hash(i * 3 + 2001) * 2 - 1) * FIELD.x;
    seeds[i * 3 + 1] = (hash(i * 3 + 2002) * 2 - 1) * FIELD.y;
    seeds[i * 3 + 2] = hash(i * 3 + 2003) * FIELD.deep;
  }
  const spots = new Float32Array(NEAR * 3);
  const cloud = keep(new THREE.BufferGeometry());
  cloud.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  const specks = new THREE.Points(cloud, keep(new THREE.PointsMaterial({
    color: '#D8ECFF',
    size: 2.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  })));
  specks.name = 'dodgers-specks';
  specks.frustumCulled = false;
  carried.add(specks);

  const eye = new THREE.Vector3();
  const place = (q) => {
    const gone = travelled(q, seconds);
    for (let i = 0; i < NEAR; i += 1) {
      const ahead = (((seeds[i * 3 + 2] - gone) % FIELD.deep) + FIELD.deep) % FIELD.deep;
      spots[i * 3] = seeds[i * 3];
      spots[i * 3 + 1] = seeds[i * 3 + 1];
      spots[i * 3 + 2] = 40 - ahead;
    }
    cloud.attributes.position.needsUpdate = true;
    sky.rotation.y = TURN * q;
    if (planet) {
      const share = gone / travelled(1, seconds);
      const angle = PLANET.from + (PLANET.to - PLANET.from) * share * share;
      planet.scale.setScalar(PLANET.far * Math.tan(angle));
    }
  };
  place(0);
  return {
    scene,
    seconds,
    depth: { near: 0.5, far: 4000 },
    frame(p, camera) {
      if (camera) carried.position.copy(eye.setFromMatrixPosition(camera.matrixWorld));
      place(clamp(p));
      carried.updateMatrixWorld(true);
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
