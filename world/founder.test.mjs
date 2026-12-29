import test from 'node:test';
import assert from 'node:assert/strict';
import { swapOf, swapLine, swapAboard, startedLine } from './founder.js';
import { SHIPS } from './ships/index.js';

const [a, b] = SHIPS;
const fleet = (online = true) => ({
  machines: [
    { id: 'tower', name: 'Tower', online, workspaces: [
      { id: 'w1', label: 'alpha', ship: a.id },
      { id: 'w2', label: 'beta', ship: a.id },
      { id: 'w3', label: 'gamma', ship: b.id },
    ] },
  ],
});

test('a space on a ship of its own changes alone, and the line names it, its machine and the ship it leaves', () => {
  const swap = swapOf(fleet(), 'tower', 'w3');
  assert.equal(swap.was, b.id);
  assert.deepEqual(swap.sharing, []);
  assert.equal(swapLine(swap), `gamma on Tower leaves the ${b.name} for the ship you pick. Droids take the ${b.name} back to the stores and bring the new one out to its berth.`);
});

test('the spaces sharing a ship move with it, and the line says so', () => {
  const swap = swapOf(fleet(), 'tower', 'w1');
  assert.deepEqual(swap.sharing.map((entry) => entry.id), ['w2']);
  assert.match(swapLine(swap), /, and beta, which shares it, moves with it\./);
  const three = fleet();
  three.machines[0].workspaces.push({ id: 'w4', label: 'delta', ship: a.id });
  assert.match(swapLine(swapOf(three, 'tower', 'w1')), /, and the 2 other spaces that share it move with it\./);
});

test('a space on a machine not answering changes too, with those that share its ship', () => {
  const swap = swapOf(fleet(false), 'tower', 'w1');
  assert.deepEqual([swap.was, swap.dark, swap.sharing.map((entry) => entry.id)], [a.id, true, ['w2']]);
  assert.equal(swapOf(fleet(), 'tower', 'w1').dark, false);
});

test('the line for a machine not answering says so, and that the new ship stands dark until it does', () => {
  assert.equal(swapLine(swapOf(fleet(false), 'tower', 'w3')), `gamma on Tower leaves the ${b.name} for the ship you pick. Tower is not answering, so the new ship stands dark on the berth until it does.`);
  assert.match(swapLine(swapOf(fleet(false), 'tower', 'w1')), /, and beta, which shares it, moves with it\. Tower is not answering/);
});

test('no swap is offered for a space or a machine that is gone, answering or not', () => {
  assert.equal(swapOf(fleet(false), 'tower', 'gone'), null);
  assert.equal(swapOf(fleet(), 'tower', 'gone'), null);
  assert.equal(swapOf(fleet(), 'studio', 'w1'), null);
  assert.equal(swapOf(null, 'tower', 'w1'), null);
});

test('aboard a docked ship, Change ship takes the first space berthed with it', () => {
  assert.deepEqual(swapAboard(fleet(), { machine: 'tower', ship: a.id, docked: true }), { machine: 'tower', workspace: 'w1' });
  assert.deepEqual(swapAboard(fleet(), { machine: 'tower', ship: b.id, docked: true }), { machine: 'tower', workspace: 'w3' });
});

test('aboard, Change ship is not offered off the berth, for a ship with no space, or on a machine not answering', () => {
  assert.equal(swapAboard(fleet(), { machine: 'tower', ship: a.id, docked: false }), null);
  assert.equal(swapAboard(fleet(), { machine: 'tower', ship: SHIPS[2].id, docked: true }), null);
  assert.equal(swapAboard(fleet(false), { machine: 'tower', ship: a.id, docked: true }), null);
  assert.equal(swapAboard(fleet(), null), null);
  assert.equal(swapAboard(null, { machine: 'tower', ship: a.id, docked: true }), null);
});

test('a new space says droids bring its ship out, and opens on a question when it asks one', () => {
  assert.equal(startedLine({ ship: 'Ship', machine: 'Tower' }), "Droids are bringing the Ship out to Tower's bay");
  assert.equal(startedLine({ ship: 'Ship', machine: 'Tower', waiting: true }), "The new space opened on a question. Droids are bringing the Ship out to Tower's bay");
});

test('a new space whose ship could not be told to its bridge says so in place of the droids', () => {
  const unsent = { whose: "tower's own bridge", why: 'ssh: connect timed out' };
  assert.equal(startedLine({ ship: 'Ship', machine: 'Tower', unsent }), "The new space started, but tower's own bridge could not be told its ship, so it may be berthed with another. Change ship sets it once that bridge answers.");
  assert.match(startedLine({ ship: 'Ship', machine: 'Tower', waiting: true, unsent }), /^The new space opened on a question, but tower's own bridge could not be told its ship/);
});
