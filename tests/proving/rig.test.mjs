// The proving ground's own small parts, checked without proving a ship: the picture writer, the
// verdict words, the hull reader, and that known.json names only ships of the catalog.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { png } from './png.mjs';
import { verdict, shipVerdict, shipPage, fleetPage } from './page.mjs';
import { glbTriangles, GLB_LIMIT } from './measure.mjs';
import { CATALOG } from '../../world/ships/catalog.js';

test('a picture is written as a PNG whose rows inflate to the pixels given', () => {
  const pixels = new Uint8Array(3 * 2 * 4).map((_, n) => n);
  const file = png(3, 2, pixels);
  assert.deepEqual([...file.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(file.readUInt32BE(16), 3);
  assert.equal(file.readUInt32BE(20), 2);
  const at = file.indexOf('IDAT');
  const rows = inflateSync(file.subarray(at + 4, at + 4 + file.readUInt32BE(at - 4)));
  assert.equal(rows.length, (3 * 4 + 1) * 2);
  assert.deepEqual([...rows.subarray(1, 13)], [...pixels.subarray(0, 12)]);
});

test('a stage that passes only by kept findings is known, never ok', () => {
  assert.equal(verdict(undefined), 'not run');
  assert.equal(verdict({ ok: true }), 'ok');
  assert.equal(verdict({ ok: true, known: ['x'] }), 'known');
  assert.equal(verdict({ ok: false, known: ['x'] }), 'FAILED');
  assert.equal(shipVerdict({ ok: true, known: [{ stage: 'floor', text: 'x' }] }), 'known');
  assert.equal(shipVerdict({ ok: false, known: [] }), 'FAILED');
});

test('the pages name a failing finding and escape what they are given', () => {
  const ship = { id: 'falcon', name: 'A <ship>', ok: false, ms: 1200, stages: { bounds: { ok: false, rows: [], findings: ['BOUND CHANGED: fore'] } }, findings: [{ stage: 'bounds', text: 'BOUND CHANGED: fore' }], known: [], notes: [], tighter: [] };
  const run = { command: 'node tests/prove.mjs falcon', jobs: 1, when: 'now', commit: 'commit x', host: 'a host', gpu: 'No frame rate was read.', ms: 1200, fleet: [] };
  const page = shipPage(ship, run);
  assert.match(page, /BOUND CHANGED: fore/);
  assert.match(page, /A &lt;ship&gt;/);
  assert.doesNotMatch(page, /A <ship>/);
  assert.match(fleetPage([ship], run), /FAILED/);
});

test('a hull is read from its own file, and known.json names only ships of the catalog', () => {
  const hull = fileURLToPath(new URL('../../world/ships/kestrel/hull.glb', import.meta.url));
  const triangles = glbTriangles(hull);
  assert.ok(Number.isInteger(triangles) && triangles > 1000 && triangles <= 45000, `${triangles} triangles`);
  assert.equal(GLB_LIMIT, 2621440);
  const kept = JSON.parse(readFileSync(new URL('./known.json', import.meta.url), 'utf8'));
  for (const id of Object.keys(kept.ships)) assert.ok(CATALOG.some((ship) => ship.id === id), `${id} is not a ship`);
});
