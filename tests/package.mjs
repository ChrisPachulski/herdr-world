// Packs herdr-world as npm would, unpacks it in a scratch folder and runs the demo from there, so
// what is missing from the package is missed here and not by a visitor. Nothing is published.
//
//   node tests/package.mjs [keep]      keep: print the unpacked folder and leave it
//
// It asks the running demo for every file the page's modules import or name, and for a waiting
// question, and prints how many files it asked for.
import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tokenOf } from './fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratch = mkdtempSync(join(tmpdir(), 'herdr-world-package-'));
let child = null;
try {
  const [{ filename, size, files }] = JSON.parse(execFileSync('npm', ['pack', '--json', '--pack-destination', scratch], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 * 1024 * 1024 }));
  execFileSync('tar', ['-xzf', join(scratch, filename), '-C', scratch]);
  rmSync(join(scratch, filename));
  const home = join(scratch, 'package');
  console.log('packed ' + files.length + ' files, ' + (size / 1e6).toFixed(1) + ' MB');
  const { bin, dependencies } = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8'));
  if (dependencies) throw new Error('the package has dependencies');
  child = spawn(process.execPath, [join(home, bin['herdr-world']), 'demo', '--no-open'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const base = await new Promise((resolve, reject) => {
    let said = '';
    child.stdout.on('data', (chunk) => {
      said += chunk;
      const found = said.match(/open +(http:\S+)/);
      if (found) resolve(found[1]);
    });
    child.on('close', () => reject(new Error('the demo stopped at start-up')));
  });

  // Every file of the checkout the page's own modules name: imports, and models, sounds, pictures
  // and data by their file names.
  const inPackage = new Set(files.map((file) => file.path));
  const checkout = ['world', 'storyboard', 'vendor'].flatMap((folder) => readdirSync(join(root, folder), { recursive: true }).map((file) => posix.join(folder, file.split('\\').join('/'))).filter((file) => statSync(join(root, file)).isFile()));
  const modules = checkout.filter((file) => /\.(js|css|html)$/.test(file));
  const text = new Map(modules.map((file) => [file, readFileSync(join(root, file), 'utf8')]));
  const all = [...text.values()].join('\n');
  const wanted = new Set(modules);
  for (const [file, body] of text) for (const [, name] of body.matchAll(/(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g)) wanted.add(posix.join(posix.dirname(file), name));
  for (const file of checkout) if (/\.(glb|mp3|webp|jpg|png|woff2|json)$/.test(file) && all.includes(posix.basename(file))) wanted.add(file);
  const absent = [...wanted].filter((file) => checkout.includes(file) && !inPackage.has(file));
  if (absent.length) throw new Error('left out of the package: ' + absent.join(', '));
  let asked = 0;
  for (const file of wanted) {
    if (!checkout.includes(file)) continue;          // named in a comment or for the sake of an example
    const answer = await fetch(base + '/' + file);
    if (answer.status !== 200) throw new Error(file + ' is answered with ' + answer.status);
    await answer.arrayBuffer();
    asked += 1;
  }
  const token = await tokenOf(base);
  const reader = (await fetch(base + '/events?t=' + token)).body.pipeThrough(new TextDecoderStream()).getReader();
  let said = '';
  while (!/"dialog":\{[^{}]*"question":"[^"]+/.test(said)) said = said.slice(-200000) + (await reader.read()).value;
  await reader.cancel();
  console.log('PASS: the demo ran from the unpacked package, gave ' + asked + ' of ' + asked + ' files the page names, and a question waits');
  if (process.argv[2] === 'keep') console.log(home);
} catch (error) {
  console.error('FAILED: ' + error.message);
  process.exitCode = 1;
} finally {
  if (child && child.exitCode === null) {
    const closed = new Promise((resolve) => child.once('close', resolve));
    child.kill();
    await closed;
  }
  if (process.argv[2] !== 'keep' || process.exitCode) rmSync(scratch, { recursive: true, force: true });
}
