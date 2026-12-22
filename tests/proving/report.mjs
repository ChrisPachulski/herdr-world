// The scoreboard: what the proving ground found, as plain pages with nothing to load.
const esc = (text) => String(text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sum = (list, of) => list.reduce((total, entry) => total + of(entry), 0);

// One fault of a walk said again by the next is one fault. A leg the page would not walk is the
// walk's own to answer for only if it cannot be walked over the plan alone either (dry.mjs).
export function faultsOf(row) {
  const dry = row.still?.measured?.dry;
  const all = [...(row.still?.faults ?? []), ...row.walks.flatMap((walked) => walked.faults.map((fault) => {
    if (fault.kind !== 'stopped' || !dry) return fault;
    const id = fault.what.match(/^room (\S+):/)?.[1];
    return dry.missed.some((entry) => entry.id === id) ? fault : { ...fault, whose: 'ship', what: `${fault.what}; over the plan alone the same walk gets there, so what stops it is what the page draws or shuts` };
  }))];
  const seen = new Set();
  return all.filter(({ kind, what }) => !seen.has(`${kind} ${what}`) && seen.add(`${kind} ${what}`));
}

// { state: proven | fault | not run, word, faults }
export function verdict(row, { still = false, walk = false, runs = 1 } = {}) {
  const faults = faultsOf(row);
  const missing = [!walk && !row.still && 'the part with no browser', !still && row.walks.length < runs && `${runs === 1 ? 'the walk' : `${runs - row.walks.length} of ${runs} walks`}${row.held ? ` (${row.held})` : ''}`].filter(Boolean);
  const real = faults.filter((fault) => fault.whose !== 'run');
  const state = real.length ? 'fault' : missing.length || faults.length ? 'not run' : 'proven';
  const parts = [];
  if (row.still) parts.push(`${row.still.tests.passed} of ${row.still.tests.ran} tests, ${sum(row.still.measured?.floor ?? [], (room) => room.probed).toLocaleString('en-US')} places of floor, ${row.still.seconds} s at load ${row.still.load}`);
  for (const walked of row.walks) parts.push(`${walked.rooms.filter((room) => room.ok).length} of ${walked.rooms.length} rooms walked, ${walked.strides?.metres ?? 0} m, ${walked.seconds} s at load ${walked.load}${walked.retried.length ? `, tried again: ${walked.retried.map((leg) => leg.id).join(', ')}` : ''}`);
  if (missing.length) parts.push(`not run: ${missing.join(' and ')}`);
  return { state, faults, word: `${{ proven: 'PROVEN', fault: `${faults.length} FAULT${faults.length > 1 ? 'S' : ''}`, 'not run': 'NOT RUN' }[state]}  ${parts.join('; ')}` };
}

// What differs between the walks of one ship: { legs, walks, flicker: [{ leg, said: [...] }] }.
export function flicker(walks) {
  const legs = new Map();
  walks.forEach((walked, run) => {
    const say = (leg, word) => {
      if (!legs.has(leg)) legs.set(leg, Array(walks.length).fill('nothing'));
      legs.get(leg)[run] = word;
    };
    for (const room of walked.rooms) say(`room ${room.id}`, room.ok ? (room.tries > 1 ? `reached at try ${room.tries}` : 'reached') : `not reached: ${room.why}`);
    if (walked.doors) say('the way out and in', walked.doors.in ? 'walked' : 'not walked');
    for (const { kind, what } of walked.faults) if (!['stopped', 'cut off'].includes(kind)) say(`${kind}: ${what.replace(/\(-?[\d., -]+\)/g, '').replace(/^\d+ of \d+ /, '')}`, 'found');
  });
  return { legs: legs.size, walks: walks.length, flicker: [...legs].filter(([, said]) => new Set(said).size > 1).map(([leg, said]) => ({ leg, said })) };
}

export function steadiness(rows) {
  const out = [];
  let [legs, unsteady] = [0, 0];
  const twice = rows.filter((row) => row.walks.length > 1);
  for (const row of twice) {
    const got = flicker(row.walks);
    legs += got.legs;
    unsteady += got.flicker.length;
    for (const { leg, said } of got.flicker) out.push(`FLICKERS ${row.ship}, ${leg}: ${said.join(' / ')} (loads ${row.walks.map((walked) => walked.load).join(', ')})`);
  }
  out.push(twice.length ? `${legs - unsteady} of ${legs} legs came out the same in every walk, over ${twice.length} ships walked ${Math.min(...twice.map((row) => row.walks.length))} times or more` : 'no ship was walked twice, so nothing can be said of what differs');
  return out;
}

const STYLE = `body{font:15px/1.5 system-ui,sans-serif;margin:2rem auto;max-width:72rem;padding:0 1rem;color:#1d232b;background:#fafaf8}
table{border-collapse:collapse;width:100%;margin:1rem 0}th,td{text-align:left;padding:.35rem .7rem .35rem 0;border-bottom:1px solid #d9d9d2;vertical-align:top}
th{font-weight:600}td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}.fault{color:#a3200d;font-weight:600}.proven{color:#17653a;font-weight:600}.held{color:#6b5300;font-weight:600}
a{color:inherit}h1{font-size:1.4rem}h2{font-size:1.1rem;margin-top:2rem}ul{padding-left:1.2rem}@media(prefers-color-scheme:dark){body{color:#e4e4de;background:#15181c}th,td{border-color:#33383f}.fault{color:#ff9a86}.proven{color:#7fd3a0}.held{color:#e2c15c}}`;
const page = (title, body) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(title)}</title><style>${STYLE}</style><body>${body}</body></html>\n`;
const table = (heads, rows) => `<table><tr>${heads.map((head) => `<th${head.startsWith('#') ? ' class="n"' : ''}>${esc(head.replace(/^#/, ''))}</th>`).join('')}</tr>${rows.map((cells) => `<tr>${cells.map((cell, i) => `<td${heads[i].startsWith('#') ? ' class="n"' : ''}>${cell}</td>`).join('')}</tr>`).join('')}</table>`;
const state = (row) => { const { state: word } = verdict(row); return `<span class="${word === 'not run' ? 'held' : word}">${word}</span>`; };
const said = (faults) => (faults.length ? `<ul>${faults.map(({ kind, whose, what }) => `<li>${whose === 'ship' ? '' : `(${whose}) `}${esc(kind)}: ${esc(what)}</li>`).join('')}</ul>` : '<p>None.</p>');
const slowest = (walked) => [...(walked?.rates ?? [])].sort((a, b) => b.ms - a.ms)[0];

function shipPage(row, told) {
  const { still, walks } = row;
  const body = [`<p><a href="index.html">All ships</a></p><h1>${esc(row.ship)}: ${state(row)}</h1><h2>Faults</h2>${said(faultsOf(row))}`];
  if (still) {
    const { measured } = still;
    body.push(`<h2>Without a browser</h2><p>${still.seconds} s at load ${still.load}. Its own tests: ${still.tests.passed} of ${still.tests.ran} passed, in ${still.tests.files} files.</p><ul>${still.contract.map((text) => `<li>${esc(text)}</li>`).join('')}</ul>`);
    if (measured) {
      body.push(table(['Bound', '#Measured, m', '#In sizes.json, m'], Object.entries(measured.bounds).map(([side, value]) => [side, value, measured.kept?.[side] ?? ''])));
      if (measured.model) body.push(`<p>hull.glb: ${measured.model.bytes.toLocaleString('en-US')} bytes, ${measured.model.triangles.toLocaleString('en-US')} triangles.</p>`);
      body.push(table(['Room', '#Floor places probed', '#Off by more than 5 cm', '#Ends of treads', '#Stair slopes', 'Walked over the plan alone'], measured.floor.map((room) => [esc(room.id), room.probed, room.off, room.edges, room.treads, esc(measured.dry.missed.find((entry) => entry.id === room.id)?.why ?? 'yes')])));
    }
  }
  walks.forEach((walked, i) => {
    body.push(`<h2>Walk ${i + 1}</h2><p>${walked.seconds} s at load ${walked.load}. ${walked.strides ? `${walked.strides.metres} m walked, the floor looked at under ${walked.strides.looked} strides.` : ''} ${walked.programs ?? 0} shader programs.</p>`);
    const chest = (walked.strides?.through ?? []).filter(([what]) => what.startsWith('chest '));
    if (chest.length) body.push(`<p>At chest height, 1.15 m, the owner passed through: ${chest.map(([what, at]) => `${esc(what.slice(6))} at (${at.join(', ')})`).join('; ')}. The plans are held to the eye alone, so this is a reading.</p>`);
    if (walked.unpointed?.length) body.push(`<p>Worked by name, since the walk found no place to point at them from: ${walked.unpointed.map(esc).join(', ')}. The owner may well find one, so this is a reading.</p>`);
    body.push(table(['Room', 'Reached', '#Tries', 'By', '#Frame, ms', '#Triangles', '#Draws'], walked.rooms.map((room) => {
      const rate = walked.rates.find((entry) => entry.id === room.id);
      return [esc(room.id), room.ok ? 'yes' : esc(room.why), room.tries ?? '', esc((room.links ?? []).join(', ')), rate?.ms ?? '', rate?.triangles?.toLocaleString('en-US') ?? '', rate?.calls ?? ''];
    })));
  });
  if (walks.length > 1) {
    const { flicker: moved, legs } = flicker(walks);
    body.push(`<h2>From walk to walk</h2><p>${legs - moved.length} of ${legs} legs came out the same every time.</p>${moved.length ? table(['Leg', 'Walk by walk'], moved.map(({ leg, said: words }) => [esc(leg), esc(words.join(' / '))])) : ''}`);
  }
  if (told.pace?.ms) body.push(`<p>A frame in the Falcon's corridor took ${told.pace.ms} ms on this machine, at load ${told.pace.load}.</p>`);
  return page(row.ship, body.join(''));
}

// [file, text] of every page: index.html, and one for each ship.
export function pages(told) {
  const rows = Object.values(told.ships);
  const count = (word) => rows.filter((row) => verdict(row).state === word).length;
  const index = `<h1>The proving ground</h1><p>${count('proven')} of ${rows.length} ships proven, ${count('fault')} with a fault, ${count('not run')} not run in full. Begun ${esc(told.began)}.${told.pace?.ms ? ` A frame in the Falcon's corridor took ${told.pace.ms} ms, at load ${told.pace.load}.` : ''}</p>${table(['Ship', 'State', '#Tests', '#Floor places', '#Rooms walked', '#Metres', '#Slowest room, ms a frame', '#Load', 'Faults'], rows.map((row) => {
    const walked = row.walks.at(-1);
    const slow = slowest(walked);
    return [`<a href="${esc(row.ship)}.html">${esc(row.ship)}</a>`, state(row), row.still ? `${row.still.tests.passed}/${row.still.tests.ran}` : '', row.still?.measured ? sum(row.still.measured.floor, (room) => room.probed).toLocaleString('en-US') : '', walked ? `${walked.rooms.filter((room) => room.ok).length}/${walked.rooms.length}` : '', walked?.strides?.metres ?? '', slow ? `${slow.ms} (${esc(slow.id)})` : '', walked?.load ?? row.still?.load ?? '', faultsOf(row).map(({ kind, what }) => `${esc(kind)}: ${esc(what)}`).join('<br>')];
  }))}`;
  return [['index.html', page('The proving ground', index)], ...rows.map((row) => [`${row.ship}.html`, shipPage(row, told)])];
}
