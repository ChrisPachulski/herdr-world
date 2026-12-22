// The proving ground's pages: a scoreboard for each ship and one summary of the fleet. Each
// is one file that needs nothing else, so it opens from a folder, from a CI run's artifacts or
// from an attachment. A verdict is always a word as well as a colour.
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const seconds = (ms) => (ms >= 60000 ? `${Math.floor(ms / 60000)} min ${Math.round((ms % 60000) / 1000)} s` : `${(ms / 1000).toFixed(1)} s`);

export const STAGES = [
  ['check', 'Contract', 'node world/ships/check.mjs ends PASS'],
  ['bounds', 'Bounds', 'the hull measures what sizes.json says'],
  ['hull', 'Hull budget', 'triangles and bytes of each hull.glb'],
  ['floor', 'Floor probe', 'a drawn floor within 5 cm of the plan on a 10 cm grid'],
  ['walk', 'Walk', 'every room walked by the real cabin, no area missed'],
  ['tests', 'Own tests', "the ship's own test files"],
];

// What a stage came to: ok, known (it passes only by findings kept as known), failed, or not run.
export function verdict(stage) {
  if (!stage) return 'not run';
  if (stage.skipped) return 'skipped';
  if (!stage.ok) return 'FAILED';
  return stage.known?.length ? 'known' : 'ok';
}
export const shipVerdict = (ship) => (!ship.ok ? 'FAILED' : ship.known.length ? 'known' : 'ok');

const STYLE = `
:root { color-scheme: light dark; --ink: #1c2430; --soft: #5b6676; --line: #d5dae2; --paper: #fbfcfd; --card: #ffffff; --ok: #1f7a4d; --known: #9a6700; --bad: #b3261e; --skip: #6b7280; }
@media (prefers-color-scheme: dark) { :root { --ink: #e6e9ee; --soft: #9aa4b2; --line: #2d3541; --paper: #12161c; --card: #1a2028; --ok: #5ac98c; --known: #e0b252; --bad: #ff8a80; --skip: #9aa4b2; } }
* { box-sizing: border-box; }
body { margin: 0; padding: 32px clamp(16px, 4vw, 56px) 64px; background: var(--paper); color: var(--ink); font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
h1 { font-size: 28px; line-height: 1.2; margin: 0 0 4px; }
h2 { font-size: 18px; margin: 36px 0 10px; }
p { margin: 6px 0; max-width: 78ch; }
a { color: inherit; }
.lede { color: var(--soft); }
.chip { display: inline-block; padding: 1px 9px; border-radius: 999px; border: 1px solid currentColor; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.ok { color: var(--ok); } .known { color: var(--known); } .FAILED { color: var(--bad); } .skipped, .not { color: var(--skip); }
table { border-collapse: collapse; width: 100%; background: var(--card); border: 1px solid var(--line); }
th, td { text-align: left; padding: 7px 10px; border-bottom: 1px solid var(--line); vertical-align: top; }
th { font-size: 12.5px; color: var(--soft); font-weight: 600; }
td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; }
.scroll { overflow-x: auto; }
.tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin: 18px 0 8px; }
.tile { background: var(--card); border: 1px solid var(--line); padding: 12px 14px; }
.tile b { display: block; font-size: 24px; line-height: 1.2; font-variant-numeric: tabular-nums; }
.tile span { color: var(--soft); font-size: 12.5px; }
ul.plain { margin: 6px 0; padding-left: 20px; } ul.plain li { margin: 3px 0; max-width: 110ch; }
.map { position: relative; display: inline-block; background: var(--card); border: 1px solid var(--line); padding: 10px; max-width: 100%; overflow: auto; }
.map img { display: block; image-rendering: pixelated; }
.map svg { position: absolute; left: 10px; top: 10px; }
.legend span { display: inline-block; margin: 0 14px 4px 0; font-size: 12.5px; }
.legend i { display: inline-block; width: 11px; height: 11px; margin-right: 5px; vertical-align: -1px; }
code { font: 13px ui-monospace, SFMono-Regular, Menlo, monospace; }
footer { margin-top: 44px; color: var(--soft); font-size: 12.5px; }
`;

const chip = (word) => `<span class="chip ${word.split(' ')[0]}">${esc(word)}</span>`;
const list = (items, empty) => (items.length ? `<ul class="plain">${items.map((item) => `<li>${esc(item)}</li>`).join('')}</ul>` : `<p class="lede">${esc(empty)}</p>`);
const page = (title, body) => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${STYLE}</style></head><body>\n${body}\n</body></html>\n`;

function mapOf(map) {
  if (!map) return '';
  const scale = Math.max(1, Math.min(8, Math.floor(880 / map.width)));
  const [w, h] = [map.width * scale, map.height * scale];
  const colours = { hole: '#d00000', low: '#d00000', high: '#d00000', over: '#ff7b00' };
  const marks = map.marks.map(([x, y, kind]) => `<rect x="${x - 0.5}" y="${y - 0.5}" width="1" height="1" fill="${colours[kind]}"/>`).join('');
  const track = map.track.length > 1 ? `<polyline points="${map.track.map(([x, y]) => `${x},${y}`).join(' ')}" fill="none" stroke="#000" stroke-opacity="0.75" stroke-width="${(1.6 / scale).toFixed(2)}" stroke-linejoin="round"/>` : '';
  const spawns = map.spawns.map(({ at: [x, y] }) => `<circle cx="${x}" cy="${y}" r="${(3 / scale).toFixed(2)}" fill="#fff" stroke="#000" stroke-width="${(1 / scale).toFixed(2)}"/>`).join('');
  return `<h2>The rooms from above</h2>
<p class="lede">Every charted floor, 10 cm to a point, the nose up the page. The black line is where the feet went at 60 frames a second; white dots are the areas' spawns; red is a floor probe that missed, orange one with something drawn over the floor.</p>
<div class="map"><img alt="The ship's floors seen from above, each area in its own colour" width="${w}" height="${h}" src="data:image/png;base64,${map.png}"><svg width="${w}" height="${h}" viewBox="0 0 ${map.width} ${map.height}" role="img" aria-label="The walk's track and the floor probe's misses">${track}${spawns}${marks}</svg></div>
<p class="legend">${map.areas.map((area) => `<span><i style="background:${area.colour}"></i>${esc(area.id)}</span>`).join('')}</p>`;
}

export function shipPage(ship, run) {
  const { stages } = ship;
  const rows = STAGES.map(([key, name, what]) => {
    const stage = stages[key];
    let figures = '';
    if (key === 'check' && stage) figures = esc(stage.lines.find((line) => line.startsWith('PASS')) ?? `${stage.findings.length} FAIL lines`) + (stage.warnings ? `, ${stage.warnings} warnings` : '');
    if (key === 'bounds' && stage) figures = stage.rows.map((row) => `${row.field} ${row.now}${row.ok ? '' : ` (sizes.json ${row.kept})`}`).join(' · ');
    if (key === 'hull' && stage) figures = stage.files.map((hull) => `${esc(hull.file)}: ${hull.triangles.toLocaleString('en')} of ${hull.most.toLocaleString('en')} triangles, ${hull.bytes.toLocaleString('en')} of ${stage.limit.toLocaleString('en')} bytes`).join('<br>');
    if (key === 'floor' && stage) figures = `${stage.probes.toLocaleString('en')} probes, ${stage.gaps.toLocaleString('en')} off the plan`;
    if (key === 'walk' && stage) figures = stage.runs.map((walk) => `${walk.rate} frames a second: ${walk.legs.filter((leg) => leg.ok).length} of ${walk.legs.length} legs, ${stage.areas - walk.missed.length} of ${stage.areas} areas, ${walk.metres} m`).join('<br>');
    if (key === 'tests' && stage) figures = stage.none ? 'the ship has no test file of its own' : `${stage.pass} passed, ${stage.fail} failed${stage.skipped ? `, ${stage.skipped} skipped` : ''} in ${stage.files.length} file${stage.files.length > 1 ? 's' : ''}`;
    return `<tr><td><b>${name}</b><br><span class="lede">${esc(what)}</span></td><td>${chip(verdict(stage))}</td><td>${figures}</td><td class="n">${stage?.ms ? seconds(stage.ms) : ''}</td></tr>`;
  }).join('');
  const extra = Object.entries(stages).filter(([key]) => !STAGES.some(([known]) => known === key)).map(([key, stage]) => `<tr><td><b>${esc(key)}</b></td><td>${chip(verdict(stage))}</td><td></td><td></td></tr>`).join('');
  const walk = stages.walk?.runs[0];
  const legs = walk ? `<h2>The walk, leg by leg</h2><p class="lede">At ${walk.rate} frames a second: ${walk.metres} m on foot in ${walk.seconds} s of the ship's own time.</p><div class="scroll"><table><tr><th>Leg</th><th>Result</th><th>What stopped it</th></tr>${walk.legs.map((leg) => `<tr><td>${esc(leg.name)}</td><td>${chip(leg.ok ? 'ok' : 'FAILED')}</td><td>${esc(leg.detail)}</td></tr>`).join('')}</table></div>` : '';
  const floor = stages.floor?.areas ? `<h2>The floor probe, area by area</h2><div class="scroll"><table><tr><th>Area</th><th class="n">Probes</th><th class="n">Off the plan</th><th>First misses</th></tr>${stages.floor.areas.map((area) => `<tr><td>${esc(area.id)}</td><td class="n">${area.probes.toLocaleString('en')}</td><td class="n">${area.gaps}</td><td>${area.first.map(esc).join('<br>')}</td></tr>`).join('')}</table></div>` : '';
  const state = shipVerdict(ship);
  return page(`${ship.name}: proving ground`, `<p><a href="index.html">The fleet</a></p>
<h1>${esc(ship.name)} ${chip(state)}</h1>
<p class="lede">${state === 'ok' ? 'Every stage passed.' : state === 'known' ? 'Every stage passed, some only by findings kept as known in tests/proving/known.json.' : `${ship.findings.length} finding${ship.findings.length > 1 ? 's' : ''} failed this ship.`} Proved in ${seconds(ship.ms)} by <code>node tests/prove.mjs ${esc(ship.id)}</code>, with no model called.</p>
<h2>Stages</h2><div class="scroll"><table><tr><th>Stage</th><th>Result</th><th>Measured</th><th class="n">Took</th></tr>${rows}${extra}</table></div>
<h2>Findings that fail the ship</h2>${list(ship.findings.map((finding) => finding.text), 'None.')}
<h2>Findings kept as known</h2>${list(ship.known.map((finding) => finding.text), 'None.')}
${ship.tighter.length ? `<h2>Better than what is kept</h2>${list(ship.tighter, '')}` : ''}
<h2>What the walk had to do by hand</h2>${list(ship.notes, 'Nothing: every door opened as the owner walked up and every control was pointed at and clicked.')}
${mapOf(ship.map)}
${legs}
${floor}
<footer>${esc(run.when)} · ${esc(run.commit)} · ${esc(run.host)}</footer>`);
}

export function fleetPage(ships, run) {
  const count = (word) => ships.filter((ship) => shipVerdict(ship) === word).length;
  const areas = ships.reduce((sum, ship) => sum + (ship.stages.walk?.areas ?? 0), 0);
  const missed = ships.reduce((sum, ship) => sum + (ship.stages.walk?.missed.length ?? 0), 0);
  const probes = ships.reduce((sum, ship) => sum + (ship.stages.floor?.probes ?? 0), 0);
  const shown = STAGES.filter(([key]) => ships.some((ship) => ship.stages[key]));
  const rows = ships.map((ship) => `<tr><td><a href="${esc(ship.id)}.html">${esc(ship.name)}</a></td><td>${chip(shipVerdict(ship))}</td>${shown.map(([key]) => `<td>${chip(verdict(ship.stages[key]))}</td>`).join('')}<td class="n">${ship.stages.walk ? `${ship.stages.walk.areas - ship.stages.walk.missed.length}/${ship.stages.walk.areas}` : ''}</td><td class="n">${seconds(ship.ms)}</td></tr>`).join('');
  const failing = ships.flatMap((ship) => ship.findings.map((finding) => `${ship.name}: ${finding.text}`));
  const known = ships.flatMap((ship) => ship.known.map((finding) => `${ship.name}: ${finding.text}`));
  const fleet = run.fleet ?? [];
  return page('The proving ground: the fleet', `<h1>The proving ground</h1>
<p class="lede">${ships.length} ship${ships.length > 1 ? 's' : ''} proved by <code>${esc(run.command)}</code> in ${seconds(run.ms)} of wall time, ${run.jobs} at a time, with no model called. ${esc(run.gpu)}</p>
<div class="tiles">
<div class="tile"><b class="ok">${count('ok')}</b><span>ships with every stage clean</span></div>
<div class="tile"><b class="known">${count('known')}</b><span>ships passing with findings kept as known</span></div>
<div class="tile"><b class="FAILED">${count('FAILED')}</b><span>ships failing</span></div>
<div class="tile"><b>${areas - missed}/${areas}</b><span>areas walked</span></div>
<div class="tile"><b>${probes.toLocaleString('en')}</b><span>floor probes</span></div>
<div class="tile"><b>${seconds(run.ms)}</b><span>wall time</span></div>
</div>
${fleet.length ? `<h2>The fleet's shared checks</h2><div class="scroll"><table><tr><th>Check</th><th>Result</th><th>Measured</th><th class="n">Took</th></tr>${fleet.map((stage) => `<tr><td><b>${esc(stage.name)}</b><br><span class="lede">${esc(stage.what)}</span></td><td>${chip(verdict(stage))}</td><td>${esc(stage.words ?? '')}</td><td class="n">${stage.ms ? seconds(stage.ms) : ''}</td></tr>`).join('')}</table></div>${list(fleet.flatMap((stage) => stage.findings ?? []), '')}` : ''}
<h2>Ship by ship</h2><div class="scroll"><table><tr><th>Ship</th><th>Verdict</th>${shown.map(([, name]) => `<th>${name}</th>`).join('')}<th class="n">Areas</th><th class="n">Took</th></tr>${rows}</table></div>
<h2>Findings that fail a ship</h2>${list(failing, 'None.')}
<h2>Findings kept as known</h2>${list(known, 'None.')}
${run.repeat ? `<h2>Run again and again</h2><p>${esc(run.repeat)}</p>` : ''}
<footer>${esc(run.when)} · ${esc(run.commit)} · ${esc(run.host)}</footer>`);
}
