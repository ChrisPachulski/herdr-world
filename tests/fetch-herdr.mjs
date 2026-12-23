// Fetches the released Herdr that bridge/herdr-real.test.mjs holds the bridge's way to Herdr against.
//
//   node tests/fetch-herdr.mjs      prints the path of the binary it left in .planning/herdr/
//
// One version, from Herdr's own GitHub release and nowhere else, and a file is kept only when its
// SHA-256 is the one written here. The four sums were computed on 2026-12-23 from the files that
// release gave. .planning/ is out of git, so the binary is never committed. Nothing is installed:
// the file is not on any PATH, and only that test starts it.
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const VERSION = '0.9.5';
const RELEASE = 'https://github.com/herdrdev/herdr/releases/download/v' + VERSION + '/';
const FILES = {
  'linux-x64': ['herdr-linux-x86_64', '14d9e8bc8b4a9e0118d77c32266f76d461f09b40342eb23752960bd89f59929d'],
  'linux-arm64': ['herdr-linux-aarch64', '17d7536f2da50859523680ef279dffcac8e4a235f4e46fe8da6c2ec44141897c'],
  'darwin-x64': ['herdr-macos-x86_64', '5fb0a908ec7f6745e3e245738b06bfad56c46391c391ab3c0955fbead01f1369'],
  'darwin-arm64': ['herdr-macos-aarch64', 'fb77c2232a05a8035421382c894392f4174e4e38a18e48af3dd0290157c3a7e2'],
};
const CACHE = fileURLToPath(new URL('../.planning/herdr/', import.meta.url));
const [name, sha] = FILES[process.platform + '-' + process.arch] ?? [];
const file = name ? path.join(CACHE, name + '-' + VERSION) : null;
const sum = (bytes) => createHash('sha256').update(bytes).digest('hex');

// The binary for this machine when it is in the cache and is the one pinned here, or null.
export function cached() {
  return file && existsSync(file) && sum(readFileSync(file)) === sha ? file : null;
}

async function fetched() {
  if (!file) throw new Error('no Herdr ' + VERSION + ' is listed here for ' + process.platform + ' ' + process.arch);
  if (cached()) return file;
  const response = await fetch(RELEASE + name);
  if (!response.ok) throw new Error('GitHub answered ' + response.status + ' for ' + RELEASE + name);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sum(bytes) !== sha) throw new Error('the file fetched is not the Herdr ' + VERSION + ' pinned here (its SHA-256 is ' + sum(bytes) + '), so it was not kept');
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(file + '.part', bytes, { mode: 0o755 });
  renameSync(file + '.part', file);
  chmodSync(file, 0o755);
  return file;
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  try {
    console.log(await fetched());
  } catch (error) {
    console.error('FAILED: ' + error.message + (error.cause ? ' (' + error.cause.message + ')' : ''));
    process.exitCode = 1;
  }
}
