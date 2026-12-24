// Other people's ships in orbit: the hulls they are made of, and the lanes they keep to.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { THREE } from '../storyboard/rig.js';
import { createTraffic, warmTraffic, HULLS } from './traffic.js';

const pathOf = (far, radius) => ({ n: new THREE.Vector3(0, 0, -1), out: new THREE.Vector3(0, 1, 0), heading: new THREE.Vector3(1, 0, 0), centre: new THREE.Vector3(), far, radius });

test('every passing hull has a far version to be read, and comes with its hull and its engines lit', async () => {
  for (const id of Object.keys(HULLS)) assert.ok(existsSync(new URL('./ships/' + id + '/far.glb', import.meta.url)), id);
  await warmTraffic();
});

test('passing ships stay clear of the ground and of the ship they pass, and are gone while the way is shut', () => {
  const scene = new THREE.Scene();
  const traffic = createTraffic(scene);
  const craft = scene.children.filter((child) => child.name.startsWith('passing '));
  assert.ok(craft.length >= 5);
  for (const span of [8, 35, 120]) {
    const path = pathOf(Math.max(800 * 1.13, 800 * 1.06 + span), 800);
    const own = path.out.clone().multiplyScalar(path.far);
    for (let t = 0; t < 700; t += 1) {
      traffic.fly(path, span, true, 5000 + t);
      for (const ship of craft) {
        assert.ok(ship.visible);
        assert.ok(ship.position.length() > 800 * 1.015, ship.name + ' over the ground');
        assert.ok(ship.position.distanceTo(own) > span * 0.5 + 12, ship.name + ' clear of a ship ' + span + ' m long');
      }
    }
  }
  traffic.fly(pathOf(904, 800), 35, false, 9000);
  assert.ok(craft.every((ship) => !ship.visible));
  traffic.dispose();
});
