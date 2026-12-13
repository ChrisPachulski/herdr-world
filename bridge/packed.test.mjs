// The bridge's gzip copies of its static files: made in the background, kept only while they
// match the file, smaller than it and within the cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createPacked } from './packed.mjs';

const ask = (encoding) => ({ headers: encoding === undefined ? {} : { 'accept-encoding': encoding } });

async function withFiles(files, body) {
  const dir = mkdtempSync(path.join(tmpdir(), 'packed-'));
  try {
    const paths = {};
    for (const [name, data] of Object.entries(files)) {
      paths[name] = path.join(dir, name);
      writeFileSync(paths[name], data);
    }
    return await body(paths);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const text = (n) => Buffer.from('const ship = "hull";\n'.repeat(Math.ceil(n / 21)).slice(0, n));

test('a packed file gunzips to exactly the file\'s bytes', () => withFiles({ 'a.js': text(50000) }, async ({ 'a.js': file }) => {
  const packed = createPacked();
  const data = readFileSync(file);
  packed.pack(file, 'e1', data);
  await packed.idle();
  const gz = packed.take(file, 'e1');
  assert.ok(gz);
  assert.ok(gz.length < data.length);
  assert.deepEqual(zlib.gunzipSync(gz), data);
}));

test('nothing is served packed before pack has finished', () => withFiles({ 'a.js': text(50000) }, async ({ 'a.js': file }) => {
  const packed = createPacked();
  packed.pack(file, 'e1', readFileSync(file));
  assert.equal(packed.take(file, 'e1'), null);
  await packed.idle();
  assert.ok(packed.take(file, 'e1'));
}));

test('another etag for the same file gives null and drops the old entry', () => withFiles({ 'a.js': text(50000) }, async ({ 'a.js': file }) => {
  const packed = createPacked();
  packed.pack(file, 'e1', readFileSync(file));
  await packed.idle();
  assert.equal(packed.take(file, 'e2'), null);
  assert.equal(packed.take(file, 'e1'), null);
}));

test('a result not smaller than the data is not stored', () => withFiles({ 'r.glb': crypto.randomBytes(20000) }, async ({ 'r.glb': file }) => {
  const packed = createPacked();
  packed.pack(file, 'e1', readFileSync(file));
  await packed.idle();
  assert.equal(packed.take(file, 'e1'), null);
}));

test('the cap drops the oldest first and never stores a single entry larger than it', async () => {
  const one = text(200000);
  const size = zlib.gzipSync(one, { level: 6 }).length;
  const packed = createPacked({ most: size * 2 + 10 });
  packed.pack('/a.js', 'e', one);
  packed.pack('/b.js', 'e', one);
  await packed.idle();
  assert.ok(packed.take('/a.js', 'e'));
  assert.ok(packed.take('/b.js', 'e'));
  packed.pack('/c.js', 'e', one);
  await packed.idle();
  assert.equal(packed.take('/a.js', 'e'), null);
  assert.ok(packed.take('/b.js', 'e'));
  assert.ok(packed.take('/c.js', 'e'));
  const small = createPacked({ most: size - 1 });
  small.pack('/a.js', 'e', one);
  await small.idle();
  assert.equal(small.take('/a.js', 'e'), null);
});

test('wants only the packable extensions', () => {
  const packed = createPacked();
  for (const ext of ['.js', '.mjs', '.css', '.json', '.glb', '.svg']) assert.equal(packed.wants(ask('gzip'), '/x/f' + ext, 5000), true, ext);
  for (const ext of ['.png', '.jpg', '.html', '.wav', '.txt', '']) assert.equal(packed.wants(ask('gzip'), '/x/f' + ext, 5000), false, ext);
});

test('wants nothing below the size floor', () => {
  const packed = createPacked({ least: 1024 });
  assert.equal(packed.wants(ask('gzip'), '/f.js', 1023), false);
  assert.equal(packed.wants(ask('gzip'), '/f.js', 1024), true);
});

test('wants gzip only when accept-encoding lists it with a q that is not 0', () => {
  const packed = createPacked();
  const yes = ['gzip', 'gzip, deflate, br', 'br;q=1.0, gzip;q=0.5', 'GZIP', 'deflate, gzip;q=0.001'];
  const no = [undefined, '', 'identity', 'gzip;q=0', 'gzip;q=0.0', 'gzip; q=0', '*', 'br, deflate', 'x-gzip-not'];
  for (const header of yes) assert.equal(packed.wants(ask(header), '/f.js', 5000), true, header);
  for (const header of no) assert.equal(packed.wants(ask(header), '/f.js', 5000), false, String(header));
});

test('two pack calls for the same file and etag compress once', async () => {
  const packed = createPacked();
  const one = text(50000);
  const calls = [];
  const realGzip = zlib.gzip;
  const spy = test.mock.method(zlib, 'gzip', (...args) => { calls.push(args); return realGzip(...args); });
  try {
    packed.pack('/a.js', 'e', one);
    packed.pack('/a.js', 'e', one);
    await packed.idle();
    packed.pack('/a.js', 'e', one);
    await packed.idle();
  } finally {
    spy.mock.restore();
  }
  assert.equal(calls.length, 1);
});
