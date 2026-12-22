// Fetches a released Herdr binary from its GitHub release, for the tests that hold the bridge
// to a real one (bridge/herdr.real.test.mjs) and for the recorder (bridge/recorded/record.mjs).
//
//   node tests/fetch-herdr.mjs [folder]      prints the path of the binary it left there
//
// Only versions listed here are fetched, and a file is kept only when its SHA-256 is the one
// Herdr itself published for it (distribution/latest.json in herdrdev/herdr at v0.9.5).
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const RELEASES = {
  '0.9.5': {
    'linux-x64': ['herdr-linux-x86_64', '14d9e8bc8b4a9e0118d77c32266f76d461f09b40342eb23752960bd89f59929d'],
    'linux-arm64': ['herdr-linux-aarch64', '17d7536f2da50859523680ef279dffcac8e4a235f4e46fe8da6c2ec44141897c'],
    'darwin-x64': ['herdr-macos-x86_64', '5fb0a908ec7f6745e3e245738b06bfad56c46391c391ab3c0955fbead01f1369'],
    'darwin-arm64': ['herdr-macos-aarch64', 'fb77c2232a05a8035421382c894392f4174e4e38a18e48af3dd0290157c3a7e2'],
  },
};
const version = process.env.HERDR_VERSION || '0.9.5';
const found = RELEASES[version]?.[`${process.platform}-${process.arch}`];
if (!found) {
  console.error(`FAILED: no Herdr ${version} is listed here for ${process.platform} ${process.arch}`);
  process.exit(1);
}
const [name, sha] = found;
const folder = path.resolve(process.argv[2] || '.planning/herdr');
const file = path.join(folder, `${name}-${version}`);
const sum = (bytes) => createHash('sha256').update(bytes).digest('hex');
if (!existsSync(file) || sum(readFileSync(file)) !== sha) {
  const response = await fetch(`https://github.com/herdrdev/herdr/releases/download/v${version}/${name}`);
  if (!response.ok) {
    console.error(`FAILED: GitHub answered ${response.status} for Herdr ${version}`);
    process.exit(1);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (sum(bytes) !== sha) {
    console.error(`FAILED: the file fetched is not the Herdr ${version} that Herdr published (its SHA-256 is ${sum(bytes)})`);
    process.exit(1);
  }
  mkdirSync(folder, { recursive: true });
  writeFileSync(file, bytes);
}
chmodSync(file, 0o755);
console.log(file);
