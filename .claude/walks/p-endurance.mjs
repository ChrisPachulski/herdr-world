// Photograph the current Endurance model in the board's staged scenes.
// Run with the ship rig. OUT and PAIRS can name empty directories for the captures and pairs.
// ONLY selects numbered frames. CAMS optionally overrides fields of the staged cameras.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

function emptyOutput(directory) {
  mkdirSync(directory, { recursive: true });
  if (readdirSync(directory).length) throw new Error(`Choose an empty output directory: ${directory}`);
}

function imageBytes(url, format) {
  const prefix = `data:image/${format};base64,`;
  if (!url.startsWith(prefix) || url.length === prefix.length) throw new Error(`No ${format} image was captured`);
  return Buffer.from(url.slice(prefix.length), 'base64');
}

export default async function capturePairs({ page }, {
  refs = path.join(process.env.REFS || path.join(os.homedir(), 'herdr-ships', 'refs', 'endurance'), 'frames'),
  ours = path.resolve(process.env.OUT || process.argv[4] || 'endurance-captures'),
  pairs = path.resolve(process.env.PAIRS || `${ours}.pairs`),
  only = process.env.ONLY,
  cameras = process.env.CAMS ? JSON.parse(process.env.CAMS) : {},
  pairsOnly = process.env.PAIRS_ONLY === '1',
} = {}) {
  if (pairsOnly) throw new Error('Pairs require a fresh capture. Unset PAIRS_ONLY.');
  if (path.resolve(ours) === path.resolve(pairs)) throw new Error('Captures and pairs need distinct output directories');
  const files = readdirSync(refs).filter((name) => /^\d\d-.+\.jpg$/.test(name)).sort();
  const numbers = Array.from({ length: 45 }, (_, index) => String(index + 1).padStart(2, '0'));
  if (files.map((name) => name.slice(0, 2)).join() !== numbers.join()) throw new Error('Expected one reference for each Endurance frame 01–45');
  const wanted = only ? new Set(only.split(',').map((n) => n.trim().padStart(2, '0'))) : new Set(numbers);
  for (const nn of wanted) if (!numbers.includes(nn)) throw new Error(`Unknown Endurance frame: ${nn}`);

  emptyOutput(ours);
  emptyOutput(pairs);
  const stage = await page.evaluateHandle(async () => {
    const [{ default: endurance }, { photography, STILLS }] = await Promise.all([
      import('/world/ships/endurance.js'),
      import('/world/ships/endurance/inspection.js'),
    ]);
    const { renderer, camera } = window.herdrWorld;
    return { capture: photography(endurance, renderer, camera.aspect), stills: STILLS };
  });

  const manifest = {};
  try {
    for (const name of files) {
      const nn = name.slice(0, 2);
      if (!wanted.has(nn)) continue;
      const reference = readFileSync(path.join(refs, name));
      const [png, jpeg] = await stage.evaluate(async ({ capture, stills }, { nn, title, source, override }) => {
        const still = stills[nn];
        if (!still) throw new Error(`No staged camera for Endurance frame ${nn}`);
        const raw = capture(nn, { ...still, ...override });
        const load = async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          return image;
        };
        const halves = await Promise.all([load(source), load(raw)]);
        const height = 600;
        const header = 34;
        const widths = halves.map((image) => Math.round(image.width * height / image.height));
        const pair = document.createElement('canvas');
        pair.width = widths[0] + widths[1];
        pair.height = height + header;
        const pen = pair.getContext('2d', { alpha: false });
        pen.fillStyle = '#151515';
        pen.fillRect(0, 0, pair.width, header);
        pen.fillStyle = '#FFFFFF';
        pen.font = '20px sans-serif';
        pen.textAlign = 'center';
        pen.textBaseline = 'middle';
        pen.imageSmoothingQuality = 'high';
        pen.drawImage(halves[0], 0, header, widths[0], height);
        pen.drawImage(halves[1], widths[0], header, widths[1], height);
        pen.fillText(`${nn} reference — ${title}`, widths[0] / 2, header / 2);
        pen.fillText(`${nn} Endurance — staged capture`, widths[0] + widths[1] / 2, header / 2);
        return [raw, pair.toDataURL('image/jpeg', 0.9)];
      }, { nn, title: name.slice(3, -4), source: `data:image/jpeg;base64,${reference.toString('base64')}`, override: cameras[nn] });
      const capture = imageBytes(png, 'png');
      const pair = imageBytes(jpeg, 'jpeg');
      const rawFile = path.join(ours, `${nn}.png`);
      const pairFile = path.join(pairs, `${nn}.jpg`);
      writeFileSync(rawFile, capture, { flag: 'wx' });
      writeFileSync(pairFile, pair, { flag: 'wx' });
      manifest[nn] = { reference: sha256(reference), capture: sha256(capture), pair: sha256(pair) };
      console.log(`PAIR ${pairFile}`);
    }
  } finally {
    await stage.dispose();
  }

  for (const [nn, made] of Object.entries(manifest)) {
    if (made.capture !== sha256(readFileSync(path.join(ours, `${nn}.png`)))
      || made.pair !== sha256(readFileSync(path.join(pairs, `${nn}.jpg`)))) throw new Error(`Frame ${nn} changed after capture`);
  }
  writeFileSync(path.join(pairs, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
}
