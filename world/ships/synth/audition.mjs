#!/usr/bin/env node
// A page to hear the made sounds on, each take beside the others and beside what the ship has today:
//
//   node world/ships/synth/audition.mjs --takes <folder> --choices <file.json> [--port 4890] [--open]
//
// The folder is one make.mjs wrote. Keep and bin are written to the choices file as they are
// pressed: { "tug/engine-a": { verdict, note, at, sum } }, `sum` being the file that was heard, so a
// take that is made anew asks to be heard again. Nothing goes into the repository from here.
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TAKES } from './voices.mjs';

const WORLD = new URL('../../', import.meta.url);
const ORDER = ['board', 'cabin', 'engine', 'launch', 'jump'];
const VERDICTS = ['keep', 'bin', null];
const sumOf = (bytes) => createHash('sha256').update(bytes).digest('hex').slice(0, 16);

export function audition({ takes, choices }) {
  const read = () => (existsSync(choices) ? JSON.parse(readFileSync(choices, 'utf8')) : {});
  const made = () => JSON.parse(readFileSync(join(takes, 'made.json'), 'utf8'));
  const today = (id, kind) => fileURLToPath(new URL(`ships/${id}/sound/${kind}.mp3`, WORLD));

  function list() {
    const chosen = read();
    const ships = new Map();
    for (const { id, kind, take, file, ok } of made()) {
      if (!ships.has(id)) ships.set(id, new Map());
      const kinds = ships.get(id);
      if (!kinds.has(kind)) kinds.set(kind, { kind, today: existsSync(today(id, kind)) ? `today/${id}/${kind}` : null, takes: [] });
      const name = `${id}/${kind}-${take}`;
      const sum = sumOf(readFileSync(join(takes, file)));
      const said = chosen[name]?.sum === sum ? chosen[name] : null;
      kinds.get(kind).takes.push({ name, take, sum, ok, sound: `take/${name}`, verdict: said?.verdict ?? null, note: said?.note ?? '' });
    }
    return {
      takes: Object.entries(TAKES).map(([take, { name, says }]) => ({ take, name, says })),
      ships: [...ships].map(([id, kinds]) => ({ id, slots: ORDER.filter((kind) => kinds.has(kind)).map((kind) => kinds.get(kind)) })),
    };
  }

  function choose({ name, verdict, note, sum }) {
    const one = made().find(({ id, kind, take }) => `${id}/${kind}-${take}` === name);
    if (!one || !VERDICTS.includes(verdict) || typeof note !== 'string') throw Error('That is no choice');
    if (sum !== sumOf(readFileSync(join(takes, one.file)))) throw Error('This take was made anew since the page was opened: reload it and listen again');
    const all = read();
    if (verdict || note) all[name] = { verdict, note: note.slice(0, 500), at: new Date().toISOString(), sum };
    else delete all[name];
    writeFileSync(`${choices}.new`, `${JSON.stringify(all, null, 1)}\n`);   // whole or not at all
    renameSync(`${choices}.new`, choices);
  }

  function sound(path) {
    const [, from, id, rest] = path.match(/^\/(today|take)\/([a-z0-9]+)\/([a-z]+(?:-[a-z])?)$/) ?? [];
    const one = from && made().find((each) => each.id === id && (from === 'today' ? each.kind === rest : `${each.kind}-${each.take}` === rest));
    if (!one) return null;
    const file = from === 'today' ? today(id, one.kind) : join(takes, one.file);
    return existsSync(file) ? readFileSync(file) : null;
  }

  return createServer((request, response) => {
    const send = (code, type, body) => response.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
    // Only the page itself, on this machine: no other site may choose for the owner.
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(request.headers.host ?? '')) return send(403, 'text/plain', 'Not from here');
    const { pathname } = new URL(request.url, 'http://localhost');
    try {
      if (request.method === 'POST' && pathname === '/choose') {
        if (request.headers['content-type'] !== 'application/json') return send(415, 'text/plain', 'Not from here');
        let body = '';
        request.on('data', (part) => { body += part; if (body.length > 4000) request.destroy(); });
        request.on('end', () => {
          try { choose(JSON.parse(body)); send(200, 'application/json', '{}'); } catch (error) { send(400, 'text/plain', error.message); }
        });
        return undefined;
      }
      if (pathname === '/') return send(200, 'text/html; charset=utf-8', readFileSync(new URL('audition.html', import.meta.url)));
      if (pathname === '/list') return send(200, 'application/json', JSON.stringify(list()));
      if (pathname === '/sound.js') return send(200, 'text/javascript', readFileSync(new URL('sound.js', WORLD)));
      const bytes = sound(pathname);
      return bytes ? send(200, 'audio/mpeg', bytes) : send(404, 'text/plain', 'Not here');
    } catch (error) { return send(500, 'text/plain', error.message); }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const words = process.argv.slice(2);
  const after = (name) => (words.includes(name) ? words[words.indexOf(name) + 1] : undefined);
  const [takes, choices, port] = [after('--takes'), after('--choices'), Number(after('--port') ?? 4890)];
  if (!takes || !choices || !existsSync(join(takes, 'made.json'))) {
    console.error('Use: audition.mjs --takes <a folder make.mjs wrote> --choices <file.json> [--port 4890] [--open]');
    process.exit(1);
  }
  const server = audition({ takes: resolve(takes), choices: resolve(choices) });
  server.on('error', (error) => { console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use: give another with --port` : error.message); process.exit(1); });
  server.listen(port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${port}/`;
    console.log(`Listen at ${url}  Choices go to ${resolve(choices)}  Ctrl-C ends it`);
    if (words.includes('--open')) spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' }).on('error', () => {});
  });
}
