// A ship in space flies nose first (turns.js): heading home out of its path round a planet it
// banks round through a half turn about its own size and flies back nose first, and a swing
// across to another body turns the nose onto the way it is carried. Sampled finely, the nose
// against the way the ship is really moving, frame by frame.
//
//   node --test world/turns.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { THREE } = await import('../storyboard/rig.js');
const { homeward, banked, facing, noseOf, smooth, orbitStep, HOME } = await import('./turns.js');

const SIZES = JSON.parse(readFileSync(new URL('./ships/sizes.json', import.meta.url), 'utf8'));
const spanOf = (s) => Math.max(2 * s.half, s.fore + s.aft, s.tall);
const DT = 1 / 120;

// The nose, frame by frame, as voyage.js headHome poses the ship: from how it sat in its path,
// eased onto the turn's own pose over the hold.
function homeRun({ span, speed, upright, from }) {
  const at = new THREE.Vector3(120, 8, -40);
  const heading = new THREE.Vector3(0.6, 0.05, 0.8).normalize();
  const inward = new THREE.Vector3(0.8, 0, -0.6);
  inward.addScaledVector(heading, -inward.dot(heading)).normalize();
  const way = homeward({ at, heading, inward, speed, span });
  const start = from ?? facing(heading, upright);
  const frames = [];
  for (let t = 0; t <= way.seconds + 1e-9; t += DT) {
    const pose = way.pose(t);
    const q = start.clone().slerp(banked(pose.nose, upright, pose.roll, pose.toward), smooth(t / HOME.hold));
    frames.push({ t, at: pose.at, q, nose: noseOf(q, upright) });
  }
  return { way, frames, heading, inward, at };
}

test('heading home, every ship turns round and flies back nose first, the turn smooth and about its own size', () => {
  for (const [id, size] of Object.entries(SIZES)) {
    const span = spanOf(size);
    const upright = size.tall > 10 && size.tall > (size.fore + size.aft) * 1.2;
    for (const speed of [8, 25, 70]) {
      const { way, frames, heading, inward, at } = homeRun({ span, speed, upright });
      const turned = HOME.hold + HOME.turn;
      let last = null;
      let widest = 0;
      for (let i = 1; i < frames.length; i += 1) {
        const a = frames[i - 1];
        const b = frames[i];
        const moved = b.at.clone().sub(a.at);
        const pace = moved.length() / DT;
        assert.ok(pace > 0.5, `${id} at ${speed} m/s stops dead at ${b.t.toFixed(2)} s`);
        const dot = b.nose.dot(moved.normalize());
        // Nose first throughout: the hold, the turn and the run away.
        assert.ok(dot > 0.97, `${id} at ${speed} m/s is not nose first at ${b.t.toFixed(2)} s: nose . way = ${dot.toFixed(3)}`);
        if (b.t > turned) assert.ok(dot > 0.999, `${id} flies home off its nose at ${b.t.toFixed(2)} s: ${dot.toFixed(4)}`);
        // Smooth: the hull turns no faster than a ship does, and its rate of turn changes gently.
        const rate = a.q.angleTo(b.q) / DT;
        assert.ok(rate < 2.2, `${id} at ${speed} m/s snaps round at ${b.t.toFixed(2)} s: ${rate.toFixed(2)} rad/s`);
        if (last !== null) assert.ok(Math.abs(rate - last) < 0.06, `${id} at ${speed} m/s jerks at ${b.t.toFixed(2)} s: ${last.toFixed(3)} to ${rate.toFixed(3)} rad/s`);
        last = rate;
        widest = Math.max(widest, b.at.clone().sub(at).dot(inward));
      }
      // It does turn round: back the way it came in, its nose the other way from where it started.
      const end = frames[frames.length - 1];
      assert.ok(end.nose.dot(heading) < -0.99, `${id} never turned round: ${end.nose.dot(heading).toFixed(3)}`);
      assert.ok(end.at.clone().sub(at).dot(heading) < -300, `${id} does not fly back the way it came`);
      // About its own size across, and readable: the turn takes seconds, not a blink.
      assert.ok(widest > span * 1.4 && widest < span * 2.6 + 15, `${id}'s turn is ${widest.toFixed(1)} m across for a ${span.toFixed(1)} m ship`);
      assert.ok(Math.abs(way.across - widest) < 0.5, `${id}'s turn is not the width it means to be`);
    }
  }
});

test('heading home, a ship that dips its nose to the planet in its path still turns smoothly into the turn', () => {
  const heading = new THREE.Vector3(0.6, 0.05, 0.8).normalize();
  const down = new THREE.Vector3(0, -1, 0);
  const dipped = facing(heading.clone().multiplyScalar(Math.cos(0.9)).addScaledVector(down, Math.sin(0.9)).normalize(), false);
  const { frames } = homeRun({ span: 24, speed: 30, upright: false, from: dipped });
  let last = null;
  for (let i = 1; i < frames.length; i += 1) {
    const moved = frames[i].at.clone().sub(frames[i - 1].at).normalize();
    assert.ok(frames[i].nose.dot(moved) > 0, `nose against the way at ${frames[i].t.toFixed(2)} s`);
    const rate = frames[i - 1].q.angleTo(frames[i].q) / DT;
    if (last !== null) assert.ok(Math.abs(rate - last) < 0.06, `jerks at ${frames[i].t.toFixed(2)} s`);
    last = rate;
  }
});

// A swing from the planet to a moon and back (1 to 9 in orbit), from all round the path, to
// moons as systems.js places them (3.2 to 5.4 planet radii out, leaning up to 0.2 radians off the
// path's plane): the path's middle is carried across far faster than the ship goes round.
// It banks round toward the new body if that lies to one side or behind, crosses, and comes onto
// the new path the way it was going: nose first all the way, never stopping or going backwards.
test('swinging across to another body, the ship turns and flies nose first all the way', () => {
  const planet = new THREE.Vector3(0, 0, 0);
  const n = new THREE.Vector3(0, 1, 0);
  const u = new THREE.Vector3(1, 0, 0);
  for (const moon of [new THREE.Vector3(-1250, 280, 700), new THREE.Vector3(1700, -300, -1650), new THREE.Vector3(-300, -120, -2380)]) {
    const rings = [{ far: 717, rate: 0.04, radius: 450 }, { far: 209, rate: 0.075, radius: 90 }];
    for (const [from, to] of [[0, 1], [1, 0]]) {
      for (let start = 0; start < Math.PI * 2; start += Math.PI / 6) {
        const label = `${from} to ${to}, from ${start.toFixed(2)} round, moon ${moon.length().toFixed(0)} m off`;
        const path = { n, u, v: new THREE.Vector3().crossVectors(n, u), at: new THREE.Vector3(), out: new THREE.Vector3(), heading: new THREE.Vector3(), gaze: new THREE.Vector3(), centre: new THREE.Vector3(), far: 0, rate: 0, radius: 0 };
        const o = { path, angle: start, focus: from, shift: null, steer: {} };
        const bodies = { at: (i) => (i ? moon : planet), ring: (i) => rings[i] };
        orbitStep(o, bodies, 0);
        for (let t = 0; t < 3; t += DT) orbitStep(o, bodies, DT);
        o.shift = { centre: path.centre.clone(), far: path.far, rate: path.rate, radius: path.radius, t: 0, seconds: Math.min(6, 2.6 + moon.length() / 1300) };
        o.focus = to;
        let was = path.at.clone();
        let lastRate = null;
        let nose = path.nose.clone();
        let swung = 0;
        for (let t = 0; t < 16; t += DT) {
          orbitStep(o, bodies, DT);
          if (o.shift) swung = t;
          const moved = path.at.clone().sub(was);
          was = path.at.clone();
          assert.ok(moved.length() / DT > 5, `${label}: all but stops at ${t.toFixed(2)} s`);
          const dot = path.nose.dot(moved.clone().normalize());
          assert.ok(dot > 0.97, `${label}: not nose first at ${t.toFixed(2)} s: ${dot.toFixed(3)}`);
          const rate = nose.angleTo(path.nose) / DT;
          nose = path.nose.clone();
          assert.ok(rate < 1.45, `${label}: the nose snaps round at ${t.toFixed(2)} s: ${rate.toFixed(2)} rad/s`);
          if (lastRate !== null) assert.ok(Math.abs(rate - lastRate) < 0.05, `${label}: the turn jerks at ${t.toFixed(2)} s`);
          lastRate = rate;
        }
        assert.ok(swung < 13, `${label}: the swing never ended`);
        // Round the new body now, along its path again, at its distance.
        assert.ok(path.nose.dot(path.heading) > 0.999, `${label}: the nose never came back onto the path`);
        assert.ok(Math.abs(path.at.distanceTo(bodies.at(to)) - rings[to].far) < 0.5, `${label}: not on the new path`);
      }
    }
  }
});

test('going round a body, the nose is exactly along the path', () => {
  const n = new THREE.Vector3(0.1, 1, 0).normalize();
  const u = new THREE.Vector3(1, 0, 0).addScaledVector(n, -n.x).normalize();
  const path = { n, u, v: new THREE.Vector3().crossVectors(n, u), at: new THREE.Vector3(), out: new THREE.Vector3(), heading: new THREE.Vector3(), gaze: new THREE.Vector3(), centre: new THREE.Vector3(), far: 0, rate: 0, radius: 0 };
  const o = { path, angle: 0.3, focus: 0, shift: null, steer: {} };
  const bodies = { at: () => new THREE.Vector3(), ring: () => ({ far: 600, rate: 0.04, radius: 400 }) };
  orbitStep(o, bodies, 0);
  let was = null;
  for (let t = 0; t < 20; t += 1 / 30) {
    orbitStep(o, bodies, 1 / 30);
    assert.ok(path.nose.dot(path.heading) > 0.99999, `off the path at ${t.toFixed(2)} s`);
    assert.ok(path.roll < 0.05, 'banks while going round');
    // The lean must not flip from side to side: 0.04 radians a second is 0.0013 a frame.
    const q = banked(path.nose, false, path.roll, path.toward, path.out);
    if (was) assert.ok(was.angleTo(q) < 0.002, `the ship jumps ${was.angleTo(q).toFixed(4)} radians at ${t.toFixed(2)} s`);
    was = q;
  }
});
