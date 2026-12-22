// Checks on what keeps the bridge to the account that runs it: no page of it in another site's
// frame, the page and its token only for this account, and its files readable by it alone.
//
//   node --test bridge/
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { NO_FRAMES, packed, REFUSED, UNTOLD, LATE, BUSY, ALONE_WARNING, ANY_WARNING, anyAccount, accountNotes, gate, server, sameAccount, lsofOwns, procOwner, procAddress, lockDown, keepFile, keepPaste, pasteCommand, claimCommand, PRIVATE_DIR, PRIVATE_FILE } from './server.mjs';

const modeOf = (item) => statSync(item).mode & 0o777;
const scratch = () => mkdtempSync(path.join(tmpdir(), 'herdr-world-gate-'));

// ---- frames ----

// One request to the bridge's server on `port`, with the Host the bridge allows unless told otherwise.
function ask(port, pathname, host = `127.0.0.1:${process.env.PORT || 4180}`) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: pathname, headers: { host, connection: 'close' } }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('every answer the bridge gives forbids framing, and the page with its token goes to this account', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const answers = {
      page: await ask(port, '/'),
      file: await ask(port, '/world/index.html'),
      missing: await ask(port, '/world/no-such-file.js'),
      outside: await ask(port, '/nowhere'),
      api: await ask(port, '/api/state'),
      events: await ask(port, '/events?t=wrong'),
      host: await ask(port, '/', 'evil.example:80'),
    };
    assert.equal(answers.page.status, 200);
    assert.match(answers.page.body, /herdr-world-token" content="[0-9a-f]{48}"/);
    assert.deepEqual(Object.fromEntries(Object.entries(answers).map(([name, answer]) => [name, answer.status])), { page: 200, file: 200, missing: 404, outside: 404, api: 403, events: 403, host: 403 });
    for (const [name, answer] of Object.entries(answers)) {
      assert.equal(answer.headers['x-frame-options'], 'DENY', name);
      assert.equal(answer.headers['content-security-policy'], "frame-ancestors 'none'", name);
    }
    assert.deepEqual(NO_FRAMES, { 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'" });
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('another account asking for the page is refused, without the token', async () => {
  const real = gate.sameAccount;
  gate.sameAccount = async () => false;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const page = await ask(port, '/');
    assert.equal(page.status, 403);
    assert.equal(page.body, REFUSED);
    assert.doesNotMatch(page.body, /[0-9a-f]{48}/);
    assert.equal(page.headers['x-frame-options'], 'DENY');
    const file = await ask(port, '/world/index.html');
    assert.equal(file.status, 200, 'the code itself stays open');
  } finally {
    gate.sameAccount = real;
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

// The audit of 2026-12-02: a system that cannot tell its accounts apart gave the page and its
// token to every account on the machine.
test('a system that cannot tell whose the client is refuses the page, without the token', async () => {
  const real = { sameAccount: gate.sameAccount, any: gate.any };
  gate.sameAccount = async () => null;
  gate.any = false;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const page = await ask(port, '/');
    assert.equal(page.status, 403);
    assert.equal(page.body, UNTOLD);
    assert.match(page.body, /HERDR_WORLD_ANY_ACCOUNT=1/);
    assert.doesNotMatch(page.body, /[0-9a-f]{48}/);
    assert.match(page.headers['content-type'], /^text\/plain/);
  } finally {
    Object.assign(gate, real);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('with HERDR_WORLD_ANY_ACCOUNT=1 the check is not made and the page is served', async () => {
  const real = { sameAccount: gate.sameAccount, any: gate.any };
  let asked = 0;
  gate.sameAccount = async () => {
    asked += 1;
    return null;
  };
  gate.any = anyAccount({ HERDR_WORLD_ANY_ACCOUNT: '1' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const page = await ask(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, /herdr-world-token" content="[0-9a-f]{48}"/);
    assert.equal(asked, 0, 'the account is not asked at all');
  } finally {
    Object.assign(gate, real);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('only HERDR_WORLD_ANY_ACCOUNT=1 opts in, and start-up says who gets the page', () => {
  assert.equal(anyAccount({ HERDR_WORLD_ANY_ACCOUNT: '1' }), true);
  for (const env of [{}, { HERDR_WORLD_ANY_ACCOUNT: '0' }, { HERDR_WORLD_ANY_ACCOUNT: 'yes' }, { HERDR_WORLD_ANY_ACCOUNT: '' }, undefined]) assert.equal(anyAccount(env), false, JSON.stringify(env));
  assert.deepEqual(accountNotes(false, true), { warning: null, reach: 'this machine only, and only the account that runs it' });
  assert.deepEqual(accountNotes(false, false), { warning: ALONE_WARNING, reach: 'this machine only' });
  assert.deepEqual(accountNotes(true, true), { warning: ANY_WARNING, reach: 'this machine only, any account' });
  assert.deepEqual(accountNotes(true, false), { warning: ANY_WARNING, reach: 'this machine only, any account' });
  assert.equal(ANY_WARNING, 'WARNING: HERDR_WORLD_ANY_ACCOUNT=1: any account on this machine can open the page and drive your agents');
  assert.equal(ALONE_WARNING, 'WARNING: this system gives the bridge no way to tell its accounts apart, so the page is refused to everyone. HERDR_WORLD_ANY_ACCOUNT=1 gives it to any account on this machine.');
  assert.equal(UNTOLD, 'This system gives the bridge no way to tell its accounts apart, so the page is not given out. Start the bridge with HERDR_WORLD_ANY_ACCOUNT=1 to give it to any account on this machine.\n');
});

// ---- whose connection ----

// lsof -nP -a -iTCP@127.0.0.1:4180 -sTCP:ESTABLISHED -Fpun, as it answers on macOS: the client
// (process 2180) and the bridge's end of the same connection (process 6552), both of account 501.
const LSOF = ['p2180', 'u501', 'f32', 'n127.0.0.1:62332->127.0.0.1:4180', 'p6552', 'u501', 'f18', 'n127.0.0.1:4180->127.0.0.1:62332', ''].join('\n');

test('lsof letting in the client lists its connection to the bridge under this account', () => {
  assert.equal(lsofOwns(LSOF, '127.0.0.1:62332', '127.0.0.1:4180', 501), true);
});

test('lsof listing another port, another account or only the bridge end refuses the client', () => {
  assert.equal(lsofOwns(LSOF, '127.0.0.1:62333', '127.0.0.1:4180', 501), false, 'another port');
  assert.equal(lsofOwns(LSOF, '127.0.0.1:62332', '127.0.0.1:4181', 501), false, 'another bridge');
  assert.equal(lsofOwns(LSOF, '127.0.0.1:62332', '127.0.0.1:4180', 502), false, 'another account');
  // lsof run by the owner does not list a second account's process, only the bridge's own end,
  // which reads the other way round.
  const bridgeEndOnly = ['p6552', 'u501', 'f18', 'n127.0.0.1:4180->127.0.0.1:62332', ''].join('\n');
  assert.equal(lsofOwns(bridgeEndOnly, '127.0.0.1:62332', '127.0.0.1:4180', 501), false, 'reversed');
  // The uid of one process is not carried over to the next.
  const unowned = ['p6552', 'u501', 'f18', 'p7000', 'f3', 'n127.0.0.1:62332->127.0.0.1:4180', ''].join('\n');
  assert.equal(lsofOwns(unowned, '127.0.0.1:62332', '127.0.0.1:4180', 501), false, 'no u line');
  assert.equal(lsofOwns('', '127.0.0.1:62332', '127.0.0.1:4180', 501), false, 'nothing listed');
});

// /proc/net/tcp with the bridge listening on 43052 (A82C), a client of account 1001 on 62332
// (F37C) and the bridge's end of that connection, which belongs to account 1000.
const TCP = `  sl  local_address rem_address   st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 0100007F:A82C 00000000:0000 0A 00000000:00000000 00:00000000 00000000  1000        0 31337 1 0000000000000000 100 0 0 10 0
   1: 0100007F:F37C 0100007F:A82C 01 00000000:00000000 00:00000000 00000000  1001        0 40001 1 0000000000000000 20 4 30 10 -1
   2: 0100007F:A82C 0100007F:F37C 01 00000000:00000000 00:00000000 00000000  1000        0 40002 1 0000000000000000 20 4 30 10 -1
`;
const TCP6 = `  sl  local_address                         remote_address                        st tx_queue rx_queue tr tm->when retrnsmt   uid  timeout inode
   0: 0000000000000000FFFF00000100007F:F37C 0000000000000000FFFF00000100007F:A82C 01 00000000:00000000 00:00000000 00000000  1002        0 50001 1 0000000000000000 20 4 30 10 -1
   1: 00000000000000000000000001000000:C350 00000000000000000000000001000000:A82C 01 00000000:00000000 00:00000000 00000000  1003        0 50002 1 0000000000000000 20 4 30 10 -1
`;

test('addresses are written as /proc writes them', () => {
  assert.equal(procAddress('127.0.0.1', 4180, 8), '0100007F:1054');
  assert.equal(procAddress('::ffff:127.0.0.1', 4180, 8), '0100007F:1054');
  assert.equal(procAddress('127.0.0.1', 4180, 32), '0000000000000000FFFF00000100007F:1054');
  assert.equal(procAddress('::1', 80, 32), '00000000000000000000000001000000:0050');
  assert.equal(procAddress('::1', 80, 8), null);
});

test('/proc/net/tcp gives the account of the client end of the connection, never the bridge end', () => {
  const bridge = { address: '127.0.0.1', port: 43052 };
  assert.equal(procOwner(TCP, { address: '127.0.0.1', port: 62332 }, bridge), 1001);
  assert.equal(procOwner(TCP, { address: '127.0.0.1', port: 62333 }, bridge), null, 'no such connection');
  assert.equal(procOwner(TCP, { address: '127.0.0.1', port: 62332 }, { address: '127.0.0.1', port: 43053 }), null, 'another bridge');
  assert.equal(procOwner(TCP6, { address: '127.0.0.1', port: 62332 }, bridge), 1002);
  assert.equal(procOwner(TCP6, { address: '::1', port: 50000 }, { address: '::1', port: 43052 }), 1003);
});

test('a connection from this account is let in, and one nobody holds is refused', { skip: !['darwin', 'linux'].includes(process.platform) }, async () => {
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const accepted = new Promise((resolve) => listener.once('connection', resolve));
  const client = net.connect(listener.address().port, '127.0.0.1');
  const socket = await accepted;
  try {
    assert.equal(await sameAccount(socket), true);
    const nobody = { remoteAddress: '127.0.0.1', remotePort: socket.remotePort === 1 ? 2 : 1, localAddress: '127.0.0.1', localPort: listener.address().port };
    assert.equal(await sameAccount(nobody), false);
  } finally {
    client.destroy();
    socket.destroy();
    await new Promise((resolve) => listener.close(resolve));
  }
});

test('a system with no way to tell its accounts apart is not asked', async () => {
  assert.equal(await sameAccount({ remoteAddress: '127.0.0.1', remotePort: 1, localAddress: '127.0.0.1', localPort: 2 }, 'win32'), null);
});

// ---- a late check ----

// A stand-in for lsof in a scratch folder: an executable script with the given body.
function standIn(dir, body) {
  const file = path.join(dir, 'lsof');
  writeFileSync(file, '#!/bin/sh\n' + body + '\n');
  chmodSync(file, 0o755);
  return file;
}
const ASKER = { remoteAddress: '127.0.0.1', remotePort: 62332, localAddress: '127.0.0.1', localPort: 4180 };
const listing = (uid) => `printf 'p2180\\nu${uid}\\nf32\\nn127.0.0.1:62332->127.0.0.1:4180\\n'`;

test('an lsof that does not finish within the limit is late', { skip: typeof process.getuid !== 'function' }, async () => {
  const dir = scratch();
  try {
    assert.equal(await sameAccount(ASKER, 'darwin', { lsof: standIn(dir, 'exec sleep 5'), limit: 200 }), LATE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an lsof that lists the connection under this account says yes', { skip: typeof process.getuid !== 'function' }, async () => {
  const dir = scratch();
  try {
    assert.equal(await sameAccount(ASKER, 'darwin', { lsof: standIn(dir, listing(process.getuid())), limit: 5000 }), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an lsof that lists the connection under another account says no', { skip: typeof process.getuid !== 'function' }, async () => {
  const dir = scratch();
  try {
    assert.equal(await sameAccount(ASKER, 'darwin', { lsof: standIn(dir, listing(process.getuid() + 1)), limit: 5000 }), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an lsof that is not there cannot tell', { skip: typeof process.getuid !== 'function' }, async () => {
  const dir = scratch();
  try {
    assert.equal(await sameAccount(ASKER, 'darwin', { lsof: path.join(dir, 'no-such-lsof'), limit: 5000 }), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The server with the check stood in for by `answers`, one per ask; `run` gets the port and
// the list of asks made so far.
async function withAnswers(answers, run) {
  const real = { sameAccount: gate.sameAccount, any: gate.any };
  const asked = [];
  gate.sameAccount = async () => {
    asked.push(answers[asked.length]);
    return asked.at(-1);
  };
  gate.any = false;
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await run(server.address().port, asked);
  } finally {
    Object.assign(gate, real);
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}
const TOKEN_IN_PAGE = /herdr-world-token" content="([0-9a-f]{48})"/;

test('a late check that is yes when asked again gives the page', async () => {
  await withAnswers([LATE, true], async (port, asked) => {
    const page = await ask(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, TOKEN_IN_PAGE);
    assert.equal(asked.length, 2);
  });
});

test('a late check that is no when asked again is refused', async () => {
  await withAnswers([LATE, false], async (port, asked) => {
    const page = await ask(port, '/');
    assert.equal(page.status, 403);
    assert.equal(page.body, REFUSED);
    assert.equal(asked.length, 2);
  });
});

test('a check late twice tells the browser to try again shortly, without the token', async () => {
  let token = null;
  await withAnswers([true], async (port) => {
    token = (await ask(port, '/')).body.match(TOKEN_IN_PAGE)[1];
  });
  await withAnswers([LATE, LATE], async (port, asked) => {
    const page = await ask(port, '/');
    assert.equal(page.status, 503);
    assert.equal(page.headers['retry-after'], '2');
    assert.equal(page.headers['cache-control'], 'no-store');
    assert.equal(page.headers['content-type'], 'text/html; charset=utf-8');
    assert.equal(page.body, BUSY);
    assert.match(page.body, /<meta http-equiv="refresh" content="2">/);
    assert.match(page.body, /<title>herdr-world<\/title>/);
    assert.equal(page.body.includes(token), false, 'no token');
    assert.equal(page.body.includes('<script'), false, 'no script');
    assert.doesNotMatch(page.body, /[0-9a-f]{48}/);
    assert.equal(asked.length, 2);
  });
});

test('a check that says yes at once is asked only once', async () => {
  await withAnswers([true, true], async (port, asked) => {
    const page = await ask(port, '/');
    assert.equal(page.status, 200);
    assert.match(page.body, TOKEN_IN_PAGE);
    assert.equal(asked.length, 1);
  });
});

test('the try-again answer forbids framing', async () => {
  await withAnswers([LATE, LATE], async (port) => {
    const page = await ask(port, '/');
    assert.equal(page.status, 503);
    for (const [name, value] of Object.entries(NO_FRAMES)) assert.equal(page.headers[name], value, name);
  });
});

// ---- files ----

test('start-up shuts the keep folder, its claims and the pasted images, and the bridge files in them', () => {
  const dir = scratch();
  try {
    const keep = path.join(dir, 'keep');
    const pastes = path.join(dir, 'pastes');
    const paste = 'paste-20261202-120000-abcdef.png';
    for (const folder of [keep, path.join(keep, 'claims'), pastes]) {
      mkdirSync(folder, { recursive: true });
      chmodSync(folder, 0o755);
    }
    const files = [path.join(keep, 'berths.json'), path.join(keep, 'launchers.json'), path.join(keep, 'names.json'), path.join(keep, 'seen.json'), path.join(keep, 'planets.json'), path.join(keep, 'claims', 'w1.json'), path.join(pastes, paste)];
    const other = path.join(keep, 'notes.txt');
    for (const file of [...files, other]) {
      writeFileSync(file, '{}');
      chmodSync(file, 0o644);
    }
    lockDown(keep, pastes);
    for (const folder of [keep, path.join(keep, 'claims'), pastes]) assert.equal(modeOf(folder), PRIVATE_DIR, folder);
    for (const file of files) assert.equal(modeOf(file), PRIVATE_FILE, file);
    assert.equal(modeOf(other), 0o644, 'a file the bridge did not write is left alone');
    lockDown(path.join(dir, 'absent'), path.join(dir, 'absent-too'));
    assert.equal(existsSync(path.join(dir, 'absent')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the bridge writes its files 0600, also over one another account could read before', () => {
  const dir = scratch();
  try {
    const file = path.join(dir, 'berths.json');
    keepFile(file, '{}\n');
    assert.equal(modeOf(file), PRIVATE_FILE);
    chmodSync(file, 0o644);
    keepFile(file, '{"a":1}\n');
    assert.equal(modeOf(file), PRIVATE_FILE);
    assert.equal(readFileSync(file, 'utf8'), '{"a":1}\n');
    const pastes = path.join(dir, 'cache', 'pastes');
    const kept = keepPaste(Buffer.from('x'), 'paste-20261202-120000-abcdef.png', pastes);
    assert.equal(modeOf(pastes), PRIVATE_DIR);
    assert.equal(modeOf(kept), PRIVATE_FILE);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a paste and a claim left on another machine are made 0600 in 0700 folders there', () => {
  const home = scratch();
  try {
    const env = { ...process.env, HOME: home };
    const name = 'paste-20261202-120000-abcdef.png';
    const said = execFileSync('sh', ['-c', pasteCommand(name)], { env, input: Buffer.from('image') }).toString().trim();
    assert.equal(said, path.join(home, '.cache', 'herdr-world', 'pastes', name));
    assert.equal(readFileSync(said, 'utf8'), 'image');
    assert.equal(modeOf(said), PRIVATE_FILE);
    assert.equal(modeOf(path.dirname(said)), PRIVATE_DIR);
    const body = JSON.stringify({ workspace: 'w1', ship: 'rocinante', slot: 2, at: 1 });
    execFileSync('sh', ['-c', claimCommand('w1', body)], { env });
    const claim = path.join(home, '.config', 'herdr-world', 'claims', 'w1.json');
    assert.deepEqual(JSON.parse(readFileSync(claim, 'utf8')), JSON.parse(body));
    assert.equal(modeOf(claim), PRIVATE_FILE);
    assert.equal(modeOf(path.dirname(claim)), PRIVATE_DIR);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test('the browser can revalidate a model or script but never reuse the page and token', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const request = (url, etag) => new Promise((resolve, reject) => {
    const headers = { host: '127.0.0.1:' + (process.env.PORT || 4180), connection: 'close' };
    if (etag) headers['if-none-match'] = etag;
    http.get({ host: '127.0.0.1', port, path: url, headers }, (res) => {
      let bytes = 0;
      res.on('data', (chunk) => { bytes += chunk.length; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, bytes }));
    }).on('error', reject);
  });
  try {
    for (const path of ['/world/main.js', '/world/ships/mule/hull.glb']) {
      const first = await request(path);
      assert.equal(first.status, 200);
      assert.ok(first.headers.etag);
      assert.match(first.headers['cache-control'], /no-cache/);
      const same = await request(path, first.headers.etag);
      assert.equal(same.status, 304);
      assert.equal(same.bytes, 0);
      assert.equal((await request(path, '"old"')).bytes, first.bytes);
    }
    const page = await request('/', '*');
    assert.equal(page.status, 200);
    assert.equal(page.headers['cache-control'], 'no-store');
    assert.equal(page.headers.etag, undefined);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('a small script is sent gzip from its first answer, a model once its packed copy is ready and raw before that, and either raw to a browser that does not ask', async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const request = (url, more = {}) => new Promise((resolve, reject) => {
    const headers = { host: '127.0.0.1:' + (process.env.PORT || 4180), connection: 'close', ...more };
    http.get({ host: '127.0.0.1', port, path: url, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    }).on('error', reject);
  });
  try {
    await packed.idle();
    // A model, or a script too large to wait for: raw first, gzip once the copy is made.
    for (const big of ['/world/ships/mule/hull.glb', '/vendor/three/three.core.js']) {
      const first = await request(big, { 'accept-encoding': 'gzip' });
      assert.equal(first.status, 200);
      assert.equal(first.headers['content-encoding'], undefined, big);
      assert.equal(Number(first.headers['content-length']), first.body.length);
      assert.equal(first.headers.vary, 'accept-encoding');
      await packed.idle();
      const later = await request(big, { 'accept-encoding': 'gzip, deflate' });
      assert.equal(later.status, 200);
      assert.equal(later.headers['content-encoding'], 'gzip', big);
      assert.equal(later.headers.vary, 'accept-encoding');
      assert.equal(later.headers.etag, first.headers.etag);
      assert.equal(Number(later.headers['content-length']), later.body.length);
      assert.ok(later.body.length < first.body.length);
      assert.deepEqual(gunzipSync(later.body), first.body);
    }
    // A small script: gzip at once, the same bytes inside as the file sent raw.
    const plain = await request('/world/main.js');
    assert.equal(plain.status, 200);
    assert.equal(plain.headers['content-encoding'], undefined);
    const first = await request('/world/main.js', { 'accept-encoding': 'gzip' });
    assert.equal(first.status, 200);
    assert.equal(first.headers['content-encoding'], 'gzip');
    assert.equal(first.headers.vary, 'accept-encoding');
    assert.equal(first.headers.etag, plain.headers.etag);
    assert.equal(Number(first.headers['content-length']), first.body.length);
    assert.ok(first.body.length < plain.body.length);
    assert.deepEqual(gunzipSync(first.body), plain.body);
    const later = await request('/world/main.js', { 'accept-encoding': 'gzip, deflate' });
    assert.deepEqual(later.body, first.body);
    assert.deepEqual((await request('/world/main.js')).body, plain.body);
    const same = await request('/world/main.js', { 'accept-encoding': 'gzip', 'if-none-match': first.headers.etag });
    assert.equal(same.status, 304);
    assert.equal(same.body.length, 0);
    assert.equal(same.headers.vary, 'accept-encoding');
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
