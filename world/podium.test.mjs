// The ship podium's projection: what its callouts say about each ship, and where the
// projection and the New space sheet stand on screen.
//
//   node --test world/podium.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

// The hull lettering is drawn on a canvas. Here a canvas that draws nothing stands in, as in
// world/ships/sizes.mjs and the worker that traces ships for the page (holoworker.js).
const pen = new Proxy({}, {
  get: (kept, key) => (key === 'measureText' ? (words) => ({ width: String(words).length * 10 }) : key in kept ? kept[key] : () => ({ addColorStop() {} })),
  set: (kept, key, value) => {
    kept[key] = value;
    return true;
  },
});
globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) };
const { SHIPS, buildShip } = await import('./ships/index.js');
const { shipFacts, split, hullSpot, metres, GUTTER, scaleBar, evenColumns, BAR_GAP } = await import('./holofacts.js');
const { thinness, shapeOf } = await import('./hologram.js');
const { hullParts, hullSize, traceShip } = await import('./holotrace.js');

const measured = new Map(SHIPS.map((spec) => [spec.id, hullSize(hullParts(buildShip(spec.id))).size]));
const factsOf = (id) => shipFacts(SHIPS.find((spec) => spec.id === id), measured.get(id));
const SCREENS = [[1280, 800], [1512, 982], [1920, 1080], [2560, 1440], [900, 700], [899, 700], [700, 900], [390, 844]];

test('every ship has a name, a class, a source, a size and what is inside it to show', () => {
  for (const spec of SHIPS) {
    const facts = factsOf(spec.id);
    assert.equal(facts.name, spec.name);
    assert.equal(facts.kind, spec.role);
    assert.ok(facts.kind.length > 0, spec.id);
    assert.equal(facts.source, spec.after ? `Modelled on ${spec.after}` : 'An original design');
    assert.match(facts.measure.text, /^\d+(\.\d)? m (long|across|tall)$/, spec.id);
    assert.ok(facts.measure.metres > 1 && facts.measure.metres < 400, `${spec.id} ${facts.measure.metres}`);
    assert.ok(['walk', 'beam', 'seat'].includes(facts.inside.how), spec.id);
    assert.ok(facts.inside.head && facts.inside.line, spec.id);
  }
});

test('a ship walked into or beamed aboard counts its plan’s areas and seats; one without rooms is seat only', () => {
  for (const spec of SHIPS) {
    const { inside } = factsOf(spec.id);
    if (!spec.interior) {
      assert.equal(inside.how, 'seat', spec.id);
      assert.equal(inside.head, 'Seat only');
      continue;
    }
    assert.equal(inside.how, spec.interior.entry === 'beam' ? 'beam' : 'walk', spec.id);
    assert.equal(inside.areas, spec.interior.plan.areas.length, spec.id);
    assert.equal(inside.seats, spec.interior.controls.filter((control) => control.act === 'sit').length, spec.id);
    assert.ok(inside.line.startsWith(`${inside.areas} area`), `${spec.id}: ${inside.line}`);
  }
});

test('the areas named are at most three, the room the ship is flown from first, then how many more', () => {
  assert.equal(factsOf('falcon').inside.names, 'Cockpit  ·  Ramp  ·  Ring corridor  ·  11 more');
  assert.equal(factsOf('enterprise').inside.names.split('  ·  ')[0], 'Bridge');
  assert.equal(factsOf('invisiblejet').inside.names, 'Cockpit');
  for (const spec of SHIPS.filter((ship) => ship.interior)) {
    const parts = factsOf(spec.id).inside.names.split('  ·  ');
    const more = /^\d+ more$/.test(parts.at(-1)) ? 1 : 0;
    assert.ok(parts.length - more <= 3, spec.id);
    assert.equal(parts.length - more + (more ? Number(parts.at(-1).split(' ')[0]) : 0), spec.interior.plan.areas.length, spec.id);
  }
});

test('the size is the ship’s true size: a hull built smaller than its rooms is grown back by its plan’s scale', () => {
  const near = (id, word, low, high) => {
    const { measure } = factsOf(id);
    assert.equal(measure.word, word, id);
    assert.ok(measure.metres >= low && measure.metres <= high, `${id}: ${measure.text}`);
  };
  near('falcon', 'long', 34, 36);                   // 34.75 m on screen; the hull is built at three quarters
  near('enterprise', 'long', 285, 293);             // 289 m; the hull is built at a ninth
  near('tie', 'tall', 8.4, 9.4);                    // 8.8 m, without the gantry it stands in
  near('tardis', 'tall', 5.7, 5.9);                 // the box, 5.8 m to the top of its lamp (PRODUCT.md)
  near('irongiant', 'tall', 14, 17);
});

test('what the ship stands on is not part of it: the TIE’s gantry is left out of its size and its trace', () => {
  const tie = measured.get('tie');
  assert.ok(Math.max(tie.half * 2, tie.fore + tie.aft) < 9, JSON.stringify(tie));
  const traced = traceShip('tie');
  assert.equal(traced.faces.length % 9, 0);
  assert.equal(traced.faces.length, traced.normals.length);
  assert.equal(traced.lines.length % 6, 0);
  assert.deepEqual(traced.sizes, tie);
});

test('a trace is one ship length long, stands on the emitter and is centred over it', () => {
  for (const id of ['falcon', 'wasp', 'heron', 'endurance']) {
    const { faces } = traceShip(id);
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < faces.length; i += 1) {
      low[i % 3] = Math.min(low[i % 3], faces[i]);
      high[i % 3] = Math.max(high[i % 3], faces[i]);
    }
    const span = Math.max(...high.map((value, axis) => value - low[axis]));
    assert.ok(Math.abs(span - 1) < 1e-3, `${id} ${span}`);
    assert.ok(Math.abs(low[1]) < 1e-3, `${id} stands at ${low[1]}`);
    assert.ok(Math.abs(low[0] + high[0]) < 1e-3 && Math.abs(low[2] + high[2]) < 1e-3, `${id} is off centre`);
  }
});

test('the line from the inside callout goes to a point on or near the hull', () => {
  for (const spec of SHIPS) {
    const size = measured.get(spec.id);
    const { anchor } = factsOf(spec.id).inside;
    assert.equal(anchor.length, 3, spec.id);
    assert.ok(anchor.every(Number.isFinite), spec.id);
    const slack = 3;
    assert.ok(anchor[2] <= size.fore + slack && anchor[2] >= -size.aft - slack, `${spec.id} z ${anchor[2]}`);
    assert.ok(Math.abs(anchor[0]) <= size.half + slack, `${spec.id} x ${anchor[0]}`);
    assert.ok(anchor[1] >= -size.below - slack && anchor[1] <= size.tall + slack, `${spec.id} y ${anchor[1]}`);
  }
});

test('metres are shown to three figures at most', () => {
  assert.equal(metres(289.1), '289 m');
  assert.equal(metres(34.94), '34.9 m');
  assert.equal(metres(5.8), '5.8 m');
  assert.equal(metres(10), '10 m');
});

test('the projection and the sheet meet at one seam and never overlap, at every screen size', () => {
  for (const [w, h] of SCREENS) {
    const { side, stage, sheet } = split(w, h);
    const overlap = !(stage.x + stage.w <= sheet.x || sheet.x + sheet.w <= stage.x || stage.y + stage.h <= sheet.y || sheet.y + sheet.h <= stage.y);
    assert.ok(!overlap, `${w}x${h}`);
    if (side) {
      assert.equal(stage.x + stage.w, sheet.x, `${w}x${h}: the seam`);
      assert.equal(stage.x, 0);
      assert.equal(stage.h, h);
    } else {
      assert.equal(stage.y + stage.h, sheet.y, `${w}x${h}: the seam`);
      assert.equal(stage.w, w);
    }
    assert.ok(sheet.x + sheet.w <= w && sheet.y + sheet.h <= h, `${w}x${h}: the sheet stays on screen`);
    assert.ok(w - (sheet.x + sheet.w) <= GUTTER && h - (sheet.y + sheet.h) <= GUTTER, `${w}x${h}: no strip of screen left beside the sheet`);
  }
});

test('the projection has the whole left half of a wide screen and the sheet the right half', () => {
  for (const [w, h] of SCREENS.filter(([w]) => w >= 900)) {
    const { side, stage, sheet } = split(w, h);
    assert.ok(side, `${w}x${h}`);
    assert.ok(Math.abs(stage.w - w / 2) <= 1, `${w}x${h}`);
    assert.equal(sheet.w, w - stage.w - GUTTER);
    assert.equal(sheet.h, h - GUTTER * 2);
  }
  assert.equal(split(899, 700).side, false);
});

test('the hull is given the room between the title and the callouts, inside the stage', () => {
  for (const [w, h] of SCREENS) {
    const { stage } = split(w, h);
    const top = Math.round(stage.h * 0.22);
    const bottom = Math.round(stage.h * 0.2);
    const spot = hullSpot(stage, top, bottom, 20);
    assert.ok(spot.y - spot.ry >= top + 20 - 0.5, `${w}x${h}: under the title`);
    assert.ok(spot.y + spot.ry <= stage.h - bottom - 20 + 0.5, `${w}x${h}: over the callouts`);
    assert.ok(spot.x - spot.rx >= 20 - 0.5 && spot.x + spot.rx <= stage.w - 20 + 0.5, `${w}x${h}: inside the stage`);
  }
});

// A hull's outline through a whole turn and the emitter's foot, in stage pixels, as podium.js
// measures them: a long ship over its pool, the callouts' tops at 620.
const LONG = { l: 90, r: 550, t: 220, b: 430, c: { x: 320, y: 330 }, foot: 520 };

test('a lying scale bar is below the hull at every turn and below the emitter, and above the callouts', () => {
  const [a, b] = scaleBar({ word: 'long', half: 200, hull: LONG, wide: 640, ceiling: 620 });
  assert.equal(a.y, b.y);
  assert.equal(a.y, LONG.foot + BAR_GAP);           // the pool reaches lower than the hull, so the pool sets it
  assert.ok(a.y <= 620 - BAR_GAP);
  assert.equal(b.x - a.x, 400);
  const high = scaleBar({ word: 'long', half: 200, hull: { ...LONG, foot: 300 }, wide: 640, ceiling: 620 })[0];
  assert.equal(high.y, LONG.b + BAR_GAP);           // a hull lower than the pool sets it
});

test('a lying scale bar never runs into the callouts or off the stage, however far the ship is zoomed', () => {
  for (const zoom of [0.75, 1, 1.15]) {
    const [a, b] = scaleBar({ word: 'across', half: 300, hull: { ...LONG, foot: 610 }, zoom, wide: 640, ceiling: 620 });
    assert.ok(a.y <= 620 - BAR_GAP, `zoom ${zoom}`);
    assert.ok(a.x >= 14 && b.x <= 640 - 14, `zoom ${zoom}`);
  }
});

test('a standing scale bar is left of the hull at every turn, zoomed as the hull is', () => {
  const tall = { l: 200, r: 440, t: 150, b: 510, c: { x: 320, y: 330 }, foot: 560 };
  const [foot, top] = scaleBar({ word: 'tall', half: 170, hull: tall, wide: 640, ceiling: 620 });
  assert.equal(foot.x, top.x);
  assert.equal(foot.x, tall.l - BAR_GAP);
  assert.equal(foot.y - top.y, 340);
  assert.ok(foot.y > top.y, 'the first end is its foot');
  const zoomed = scaleBar({ word: 'tall', half: 170, hull: tall, zoom: 1.15, wide: 640, ceiling: 620 })[0];
  assert.equal(zoomed.x, 320 + (200 - 320) * 1.15 - BAR_GAP);
});

test('machines stand in an even grid, the rows as near equal as the room allows', () => {
  assert.equal(evenColumns(5, 578, 183, 5), 3);     // 1280 x 800: three and two
  assert.equal(evenColumns(5, 898, 183, 5), 3);     // 1920 x 1080: four would fit, but four and one is uneven
  assert.equal(evenColumns(5, 1200, 183, 5), 5);    // all five in a row when they fit
  assert.equal(evenColumns(5, 438, 183, 5), 2);     // narrower than the owner's screens: two, two and one
  assert.equal(evenColumns(4, 898, 183, 5), 4);
  assert.equal(evenColumns(5, 100, 183, 5), 1);
});

test('a flat hull is drawn brighter, and one a third as tall as it is long or taller is not', () => {
  assert.equal(thinness(0.15), 1);
  assert.equal(thinness(0.2), 1);
  assert.equal(thinness(0.34), 0);
  assert.equal(thinness(1), 0);
  for (let h = 0.2; h < 0.34; h += 0.01) assert.ok(thinness(h + 0.01) <= thinness(h), `falls as the hull grows taller, at ${h}`);
  const height = (id) => {
    const size = measured.get(id);
    return size.tall / Math.max(size.fore + size.aft, size.half * 2, size.tall);
  };
  assert.ok(thinness(height('naboo')) > 0.9, `naboo ${height('naboo')}`);
  assert.equal(thinness(height('tie')), 0);
  assert.ok(thinness(height('razorcrest')) < 0.1, `razorcrest ${height('razorcrest')}: nearly a third as tall, barely brightened`);
});

test('the projection brings its own room information even before boarding is loaded', () => {
  const trace = traceShip('mule');
  const shape = shapeOf(trace);
  assert.equal(shape.facts.name, 'Mule');
  assert.equal(shape.facts.inside.how, 'walk');
  assert.ok(shape.facts.inside.areas > 1);
});
