// The Invisible Jet's own tests: the floor plan's joins, how the plan's cockpit lines up (the
// canopy over the eyes, the panel seen under the hoods), the jet's visibility (invisible at rest
// but for a faint outline, the outline flickering into view for boarding and fading once seated,
// the owner in mid-air, the switch making it solid and the flight), the vanish's timing, and the
// flight's route from the runway up through the cloud.
import test from 'node:test';
import assert from 'node:assert/strict';
import { missedJoins } from '../testkit.mjs';
import { standAt, walkStep, within } from '../../floorplan.js';

// The column's panels and the flight's pictures are drawn on a canvas. Here a canvas that draws
// nothing stands in.
globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })), set: (kept, key, value) => { kept[key] = value; return true; } }) }) };

const { THREE } = await import('../../../storyboard/rig.js');
const { default: jet, visibility } = await import('../invisiblejet.js');
const plan = await import('./plan.js');
const kit = await import('./kit.js');
const flight = await import('./flight.js');

const PLAN = jet.interior.plan;
const { SILL, SEAT_PAN, HELM, LEFT, VANISH, CANOPY, HOODS, PANEL, panelZ, canopyAt } = plan;

test("the invisible jet's floor joins: the rail strip to the cushions, and across between the seats", () => {
  assert.deepEqual(missedJoins([
    ['rail strip down onto the left cushion', PLAN, SILL, [0.7, 3.05], [0.55, 3.05]],
    ['left cushion over the seat rails to the pilot’s', PLAN, SEAT_PAN, [0.3, 3.05], [-0.3, 3.05]],
  ]), []);
});

test('both seat eyes stand over the seat deck, 0.8 to 1.6 m above it', () => {
  for (const eye of [HELM.eye, LEFT.eye]) {
    const under = standAt(PLAN, eye[0], eye[2], SEAT_PAN);
    assert.ok(under && Math.abs(under.y - SEAT_PAN) < 1e-6, `${eye}`);
    assert.ok(eye[1] - under.y >= 0.8 && eye[1] - under.y <= 1.6);
  }
});

test('the shut canopy clears both seated heads by more than 18 cm, above and beside', () => {
  for (const [x, y, z] of [HELM.eye, LEFT.eye]) {
    const { half, top } = canopyAt(z);
    const over = SILL + (top - SILL) * Math.sqrt(1 - (x / half) ** 2);
    assert.ok(over - y > 0.18, `over the eye ${over - y}`);
    const beside = half * Math.sqrt(1 - ((y - SILL) / (top - SILL)) ** 2);
    assert.ok(beside - Math.abs(x) > 0.18, `beside the eye ${beside - Math.abs(x)}`);
  }
  assert.ok(CANOPY.front > HELM.eye[2] + 0.9, 'the front bow is well ahead of the eye');
});

test("from either seat the panel shows under the hood's lip, down from its top", () => {
  const [lipZ, lipY] = HOODS.lip;
  for (const [, y, z] of [HELM.eye, LEFT.eye]) {
    const slope = (lipY - y) / (lipZ - z);
    const seen = y + slope * (panelZ(PANEL.y1) - z);
    assert.ok(seen >= PANEL.y1 - 0.03, `the line over the lip meets the panel at ${seen}`);
    assert.ok(lipY < y, 'the lip is below the eye');
  }
});

test('the hull and the cockpit come from Wonder Woman 1984, and the right seat is the helm', () => {
  assert.match(jet.after, /Wonder Woman 1984/);
  assert.ok(HELM.eye[0] < 0 && LEFT.eye[0] > 0, 'the pilot on the right (starboard), Diana on the left');
  assert.equal(jet.interior.flight.view, 'windows');
  assert.equal(jet.interior.entry, 'walk');
});

// A drive for the visibility at time t.
const at = (phase, flight = 0, more = {}) => ({ phase, flight, ...more });
const { OUTLINE } = plan;
const { buildShip: buildJet } = await import('../index.js');
const panelPart = await import('./panel.js');
// A fresh jet on its berth, as the world builds it, and its hull's parts.
const freshHull = () => buildJet('invisiblejet').userData.parts;

test('at rest on its berth the jet is invisible: only a faint outline shimmer shows where it stands', () => {
  const seen = visibility({}, false, at('docked'), 0);
  assert.ok(seen.hidden && seen.gone === 1, 'invisible from the first frame, with no break-up to watch');
  assert.ok(seen.show > 0.1 && seen.show < 0.5, `the outline faint, not gone: ${seen.show}`);
  assert.equal(seen.near, 0, 'and only from a distance');
  assert.equal(seen.crew, false, 'no seats or lamps hanging over the berth');
  // The hull as built, before anyone boards: the skin broken up, the shell's edge faintly lit.
  const parts = freshHull();
  assert.equal(parts.veil.uGone.value, 1, 'the skin is gone');
  assert.equal(parts.skin.opacity, 0);
  const shimmer = parts.shell.material.uniforms.uShow.value;
  assert.ok(shimmer > 0.1 && shimmer < 0.5, `the shimmer is faint: ${shimmer}`);
  assert.ok(parts.shell.meshes.every((mesh) => mesh.visible), 'the outline is drawn');
  assert.ok(parts.lines.every((line) => line.material.opacity > 0), 'the glints are faintly there');
  assert.equal(parts.crew.visible, false, 'the cockpit does not show');
  assert.ok(parts.lights.every((light) => !light.visible), 'nor the lamps');
  assert.ok(parts.casters.every((mesh) => !mesh.castShadow), 'and it casts no shadow');
  // Left standing, it stays so.
  assert.equal(visibility({}, false, at('docked'), 0).gone, 1);
});

test('boarding, the outline flickers into view, a step appears, and it holds until the owner sits', () => {
  const parts = {};
  visibility(parts, false, at('docked'), 0);
  const board = at('docked', 0, { ajar: 0.4 });
  const samples = [];
  for (let t = 10; t < 10 + OUTLINE.flicker; t += 1 / 30) samples.push(visibility(parts, false, board, t));
  assert.ok(samples.some((seen) => seen.show === 1) && samples.some((seen) => seen.show === OUTLINE.rest), 'it flickers: on and off');
  assert.ok(samples.some((seen) => seen.gone < 0.6), 'the hull flashes back in patches as it flickers');
  assert.ok(samples.every((seen) => seen.hidden), 'it is still the invisible jet');
  const held = visibility(parts, false, board, 10 + OUTLINE.flicker + 0.5);
  assert.ok(held.show === 1 && held.near === 1 && held.gone === 1, 'held in full, near as well as far');
  assert.ok(held.crew && held.flare === 1, 'the cockpit shows and the glints flare');
  // The step: the ladder folds out of the flank, its treads coming into view.
  const hull = freshHull();
  assert.ok(hull.treads.every((tread) => !tread.rung.visible) && hull.rails.every((rail) => !rail.visible), 'no ladder at rest');
  jet.interior.doors(1, hull);
  assert.ok(hull.treads.every((tread) => tread.rung.visible) && hull.rails.every((rail) => rail.visible), 'the ladder is out');
});

test('seated, the outline fades again and the owner sits in mid-air: the seats and the column stay, the tub and hull do not', () => {
  const parts = {};
  visibility(parts, false, at('docked'), 0);
  visibility(parts, false, at('docked', 0, { ajar: 1 }), 1);
  visibility(parts, false, at('docked', 0, { ajar: 1 }), 1 + OUTLINE.flicker + 1);
  const sat = 1 + OUTLINE.flicker + 2;
  visibility(parts, false, at('docked', 0, { ajar: 1, seated: true }), sat);
  const fading = visibility(parts, false, at('docked', 0, { ajar: 1, seated: true }), sat + OUTLINE.fade / 2);
  assert.ok(fading.show > OUTLINE.rest && fading.show < 1, `fading ${fading.show}`);
  const seated = visibility(parts, false, at('docked', 0, { ajar: 0, seated: true }), sat + OUTLINE.fade + 0.1);
  assert.ok(seated.show === OUTLINE.rest && seated.near === 0, 'the outline is back to its faint rest');
  assert.ok(seated.gone === 1 && seated.crew, 'the hull gone round a cockpit that shows');
  // The hull and the room as idle leaves them, seated.
  const hull = freshHull();
  const room = jet.interior.build(new THREE.Scene(), buildJet('invisiblejet').userData.paint);
  for (const t of [0, 1, 1 + OUTLINE.flicker + 1, sat + OUTLINE.fade + 0.1]) {
    const drive = at('docked', 0, { t, seated: t > sat, ajar: t > sat ? 0 : t > 0 ? 1 : 0, feet: t > sat ? { x: HELM.eye[0], y: SEAT_PAN, z: 3.05 } : null });
    jet.idle(t, hull, null, room, drive);
  }
  assert.equal(hull.veil.uGone.value, 1, 'the hull is gone');
  assert.ok(hull.crew.visible, "the hull's own seats and column show for anyone looking in from outside");
  assert.equal(room.cockpit.veil.uGone.value, 1, "the room's tub is gone with it");
  const breaks = (mesh) => mesh.material?.customProgramCacheKey?.() === 'ij-dissolve';
  const named = (name) => room.cockpit.seats[0].parent.getObjectByName(name);
  assert.ok(named('ij-bulkhead') && breaks(named('ij-bulkhead')), 'the bulkhead breaks up');
  assert.ok(named('ij-tub').children.filter((mesh) => mesh.isMesh).every(breaks), 'the tub breaks up');
  const kept = [];
  for (const name of ['ij-seat', 'ij-seat-left', 'ij-column']) named(name).traverse((mesh) => mesh.isMesh && mesh.material.visible !== false && kept.push(breaks(mesh)));
  assert.ok(kept.length > 10 && kept.every((dissolving) => !dissolving), 'the seats and the column never do');
});

test('the visibility switch makes the whole jet appear solid, and switching back makes it vanish', () => {
  const built = panelPart.build({ zones: { cockpit: new THREE.Group() } });
  assert.equal(built.invisible, true, 'the switch stands at INVISIBLE ON');
  const control = panelPart.controls.find((entry) => entry.id === 'ij-visibility');
  control.move(1, built, { count: 1 });
  assert.equal(built.invisible, false, 'thrown, it is off');
  const hull = freshHull();
  const inner = { panel: built };
  for (let t = 0; t <= VANISH.back + 0.2; t += 0.1) jet.idle(t, hull, null, inner, at('docked', 0, { t, seated: true }));
  assert.equal(hull.veil.uGone.value, 0, 'the whole jet is there, solid');
  assert.equal(hull.skin.opacity, 1);
  assert.ok(hull.shell.meshes.every((mesh) => !mesh.visible), 'with no outline over it');
  assert.ok(hull.casters.some((mesh) => mesh.castShadow), 'casting its shadow');
  control.move(1, built, { count: 2 });
  assert.equal(built.invisible, true, 'thrown again, it is on');
  const from = VANISH.back + 1;
  for (let t = from; t <= from + VANISH.out + 0.2; t += 0.1) jet.idle(t, hull, null, inner, at('docked', 0, { t, seated: true }));
  assert.equal(hull.veil.uGone.value, 1, 'and the jet is gone again');
  // The same, timed.
  const parts = {};
  let seen = visibility(parts, true, at('docked'), 10);
  assert.ok(!seen.hidden && seen.gone === 1, 'starts to come back');
  seen = visibility(parts, true, at('docked'), 10 + VANISH.back / 2);
  assert.ok(seen.gone > 0.2 && seen.gone < 0.8, `halfway ${seen.gone}`);
  assert.equal(visibility(parts, true, at('docked'), 10 + VANISH.back + 0.1).gone, 0, 'solid');
  seen = visibility(parts, false, at('docked'), 20);
  assert.ok(seen.hidden && seen.gone === 0, 'starts to go');
  assert.equal(visibility(parts, false, at('docked'), 20 + VANISH.out + 0.1).gone, 1, 'gone');
});

test('taking off, a jet made solid vanishes on the roll; it stays gone in flight and comes back solid as it settles', () => {
  const parts = {};
  visibility(parts, true, at('docked'), 0);
  assert.equal(visibility(parts, true, at('docked'), 5).gone, 0, 'solid on the berth');
  assert.equal(visibility(parts, true, at('lift', 0.02), 6).hidden, false, 'still there as it starts to roll');
  assert.equal(visibility(parts, true, at('lift', VANISH.lift + 0.01), 7).hidden, true, 'going on the roll');
  for (const [phase, t] of [['jump', 13], ['drop', 20], ['orbit', 30]]) {
    const seen = visibility(parts, true, at(phase, 1), t);
    assert.ok(seen.hidden && seen.gone === 1 && seen.show === 1, `${phase}: gone, its outline at full`);
  }
  assert.ok(visibility(parts, true, at('lift', 0.5), 40).hidden, 'leaving orbit for home');
  assert.ok(visibility(parts, true, at('land', 0.8), 50).hidden, 'flying in to the berth');
  assert.equal(visibility(parts, true, at('land', 0.2), 52).hidden, false, 'settling');
  assert.equal(visibility(parts, true, at('docked'), 60).gone, 0, 'solid on the berth');
});

test('left invisible, the jet flies invisible and lands invisible, its outline faint again on the berth', () => {
  const parts = {};
  visibility(parts, false, at('docked'), 0);
  for (const [phase, flight_, t] of [['lift', 0.5, 4], ['jump', 1, 8], ['orbit', 1, 20], ['land', 0.1, 30]]) {
    assert.ok(visibility(parts, false, at(phase, flight_), t).hidden, phase);
  }
  const home = visibility(parts, false, at('docked', 0, { seated: true }), 40);
  assert.ok(home.hidden && home.gone === 1 && home.show === OUTLINE.rest, 'invisible on the berth');
});

test('switching back while it is still coming back turns it round from where it is, with no jump', () => {
  const twins = [{}, {}];
  for (const parts of twins) visibility(parts, true, at('docked'), 0);
  const coming = twins.map((parts) => visibility(parts, true, at('docked'), 1.0).gone);
  const going = twins.map((parts) => visibility(parts, false, at('docked'), 1.0).gone);
  assert.ok(Math.abs(going[0] - coming[0]) < 1e-9, `${coming[0]} then ${going[0]}`);
  const still = visibility(twins[0], false, at('docked'), 1.4).gone;
  const again = visibility(twins[1], true, at('docked'), 1.4).gone;
  assert.ok(still < 1 && Math.abs(again - still) < 0.03, `going at ${still}, coming back again from ${again}`);
});

test('the glints flare only while the hull goes or comes back', () => {
  assert.equal(kit.sparkle(5, null, null), 0);
  assert.ok(kit.sparkle(10.5, 10, null) > 0.9, 'flared as it breaks up');
  assert.equal(kit.sparkle(10 + VANISH.out, 10, null), 0, 'quiet once gone');
  assert.ok(kit.sparkle(20.5, 10, 20) > 0.9, 'flared as it comes back');
  assert.equal(kit.sparkle(20 + VANISH.back + 0.01, 10, 20), 0);
  assert.equal(kit.gone(10, 10, null), 0);
  assert.equal(kit.gone(10 + VANISH.out, 10, null), 1);
});

test('the flight rolls down the runway, climbs low over the city and up through the cloud; home is the same the other way', () => {
  const out = flight.route(0, true);
  assert.ok(out.along === 0 && out.alt < 5, 'on the runway at the start');
  assert.ok(flight.route(0.08, true).alt < 5, 'still rolling');
  const low = flight.route(0.4, true).alt;
  assert.ok(low > 100 && low < 400, `low over the city ${low}`);
  assert.ok(flight.route(1, true).alt > 1200, 'above the cloud at the end');
  assert.ok(flight.route(0, false).alt > 1200, 'home starts above the cloud');
  const home = flight.route(1, false);
  assert.ok(home.along < 1e-6 && home.alt < 5, 'and ends on the runway');
  for (const outbound of [true, false]) {
    const effect = flight.create({ outbound });
    const camera = new THREE.PerspectiveCamera();
    for (let p = 0; p <= 1.0001; p += 0.05) {
      effect.frame(p, camera, outbound);
      const { amount } = flight.shine(p, outbound);
      assert.ok(amount >= 0 && amount <= 1, `shine ${amount}`);
    }
    effect.dispose();
  }
});

// The probe, as the judges run it. The ship is built as it is when the owner walks in (the canopy
// swung up, the ladder out, the room built beside the hull) and the plan's floor is felt with
// rays: straight down from 0.5 m over a 10 cm grid, then walking at every edge.
const { buildShip } = await import('../index.js');
const NEAR = 0.1;                                                         // the world camera's near plane (world/main.js)
const craft = buildShip('invisiblejet');
const { parts: hullParts, paint } = craft.userData;
const room = new THREE.Scene();
const roomParts = jet.interior.build(room, paint);
jet.interior.doors(1, hullParts, roomParts);
craft.updateMatrixWorld(true);
room.updateMatrixWorld(true);
const solids = [];
for (const root of [craft.userData.hull, room]) {
  root.traverse((child) => {
    let up = child;
    while (up && up.visible) up = up.parent;
    if (child.isMesh && !up && child.material?.visible !== false && child.material?.additive !== true && child.material?.blending !== THREE.AdditiveBlending && !(child.material?.opacity < 0.5)) solids.push(child);
  });
}
const caster = new THREE.Raycaster();
const first = (from, direction, far) => {
  caster.set(new THREE.Vector3(...from), new THREE.Vector3(...direction).normalize());
  caster.far = far;
  return caster.intersectObjects(solids, false)[0] ?? null;
};
const GRID = 0.1;
// Every point of a polygon's footprint on the 10 cm grid, shape by shape, with the floor's height.
function grid(shapes, floorOf) {
  const points = [];
  for (const shape of shapes) {
    const at = shape.at ?? [0, 0];
    const reach = shape.half ? Math.max(...shape.half) + 0.3 : shape.points ? 40 : 0.3;
    for (let x = Math.ceil((at[0] - reach) / GRID) * GRID; x <= at[0] + reach; x += GRID) {
      for (let z = Math.ceil((at[1] - reach) / GRID) * GRID; z <= at[1] + reach; z += GRID) {
        if (!within(shape, x, z)) continue;
        const y = floorOf(shape, x, z);
        if (y !== null) points.push([+x.toFixed(2), y, +z.toFixed(2)]);
      }
    }
  }
  return points;
}

test('a ray straight down from 0.5 m over every 10 cm of the cockpit floor meets a drawn floor within 5 cm of the plan', () => {
  const lost = [];
  for (const area of PLAN.areas) {
    for (const [x, y, z] of grid(area.shapes, (shape, px, pz) => (standAt(PLAN, px, pz, shape.y)?.y ?? null))) {
      const hit = first([x, y + 0.5, z], [0, -1, 0], 2);
      if (!hit || Math.abs(hit.point.y - y) > 0.05) lost.push(`${x},${z} plan ${y} drawn ${hit ? hit.point.y.toFixed(2) + ' ' + hit.object.name : 'nothing'}`);
    }
  }
  assert.deepEqual(lost.slice(0, 12), [], `${lost.length} points`);
});

test('the same ray over the open ladder, the landing and the rail strip meets a drawn tread within 5 cm of the porch floor', () => {
  const lost = [];
  for (let x = plan.LADDER.head - 0.3; x <= plan.LADDER.foot; x += GRID) {
    for (let z = plan.LADDER.z0 + 0.05; z <= plan.LADDER.z1 - 0.05; z += GRID) {
      const y = jet.interior.plan.porch.floor(x, z, 1);
      if (y === null || y < 0.01) continue;
      const hit = first([x, y + 0.5, z], [0, -1, 0], 2);
      if (!hit || Math.abs(hit.point.y - y) > 0.05) lost.push(`${x.toFixed(2)},${z.toFixed(2)} plan ${y} drawn ${hit ? hit.point.y.toFixed(2) + ' ' + hit.object.name : 'nothing'}`);
    }
  }
  assert.deepEqual(lost.slice(0, 12), [], `${lost.length} points`);
});

// Walk from every grid point toward each of the four ways until the plan stops the feet, in strides
// as the walker takes them, and give back where each walk stopped.
function stops(area) {
  const found = new Map();
  for (const [x, y, z] of grid(area.shapes, (shape, px, pz) => (standAt(PLAN, px, pz, shape.y)?.y ?? null))) {
    if (Math.round(x * 10) % 2 || Math.round(z * 10) % 2) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      let feet = { x, y, z };
      for (let i = 0; i < 80; i += 1) {
        const next = walkStep(feet, dx * 0.05, dz * 0.05, (px, pz) => standAt(PLAN, px, pz, feet.y), PLAN);
        if (!next || Math.hypot(next.x - feet.x, next.z - feet.z) < 1e-6) break;
        feet = { x: next.x, y: next.y, z: next.z };
      }
      found.set(`${feet.x.toFixed(3)},${feet.z.toFixed(3)}`, { feet, heading: [dx, dz] });
    }
  }
  return [...found.values()];
}

test('walking to every edge of the cockpit floor stops the eye more than the near plane plus 5 cm from any drawn face, and leaves the feet over drawn floor', () => {
  const close = [];
  const over = [];
  for (const area of PLAN.areas) {
    for (const { feet, heading } of stops(area)) {
      const eye = [feet.x, feet.y + PLAN.eye, feet.z];
      for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [0, -1, 0], [heading[0], 0.3, heading[1]], [heading[0], -0.5, heading[1]]]) {
        const hit = first(eye, d, NEAR + 0.05);
        if (hit) close.push(`eye ${eye.map((v) => v.toFixed(2))} ${hit.distance.toFixed(3)} m to ${hit.object.name} along ${d}`);
      }
      const under = first([feet.x, feet.y + 0.5, feet.z], [0, -1, 0], 2);
      if (!under || Math.abs(under.point.y - feet.y) > 0.05) over.push(`feet ${feet.x.toFixed(2)},${feet.z.toFixed(2)}`);
    }
  }
  assert.deepEqual(over.slice(0, 8), [], `${over.length} stops off the floor`);
  assert.deepEqual(close.slice(0, 8), [], `${close.length} eyes too near`);
});

test('on the deck, walking at each block of the porch stops the eye more than the near plane plus 5 cm from any drawn face of the hull', () => {
  const close = [];
  const PORCH = jet.interior.plan.porch;
  const inside = (x, z) => PORCH.blocks.some((b) => within(b.kind ? b : { ...b, kind: 'circle' }, x, z));
  for (let x = -9; x <= 9; x += 0.2) {
    for (let z = -12; z <= 12; z += 0.2) {
      if (inside(x, z)) continue;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!inside(x + dx * 0.05, z + dz * 0.05)) continue;     // a stop: the next stride would enter a block
        const eye = [x, PLAN.eye, z];
        for (const d of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0], [dx, 0.3, dz], [dx, -0.5, dz]]) {
          const hit = first(eye, d, NEAR + 0.05);
          if (hit) close.push(`eye ${x.toFixed(1)},${z.toFixed(1)} ${hit.distance.toFixed(3)} m to ${hit.object.name} along ${d}`);
        }
      }
    }
  }
  assert.deepEqual(close.slice(0, 8), [], `${close.length} eyes too near`);
});
