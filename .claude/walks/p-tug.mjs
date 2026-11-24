// Matched shots of the Tug as it is now, one for each frame of its reference board: outside,
// the camera stands where the frame's camera stood round a real craft of its kind, at the
// frame's angle and framing, round the berthed hull; inside, the boarding scene is held aboard
// and the eye is put where the frame's camera stood in its cab; the seat view is the seat's
// own. Each shot is <dir>/ours/<NN>.png, and <dir>/pairs/<NN>.jpg puts the board's frame on
// the left and ours on the right at one height. A frame with nothing of ours to match (a room
// the Tug lacks) still gets a pair, ours showing the nearest place, labelled "missing".
//
//   cd <dir>/rig && PORT=<port> UNCAP=1 node run.mjs "" p-tug.mjs <dir>/ours
//   cd <dir>/rig && node p-tug.mjs          (the pairs again from the shots already taken)
//
// <dir> is the folder holding this rig; the board is <dir>/../refs/tug (TUG_DIR, TUG_REFS
// override them). Nothing here changes the ship: the other ships are hidden from view in this
// page while the hull is shot from outside, and the HUD is hidden while a shot is taken.
import path from 'node:path';
import { mkdirSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { until, key } from './common.mjs';
import { SHIP, ensureBerth, keyOf, cam } from './w-tug.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIR = process.env.TUG_DIR || path.resolve(here, '..');
const REFS = process.env.TUG_REFS || path.resolve(DIR, '..', 'refs', SHIP, 'frames');
const OURS = path.join(DIR, 'ours');
const PAIRS = path.join(DIR, 'pairs');
// A font magick can open for the labels: TUG_FONT, else the first system font found.
const FONT = [process.env.TUG_FONT, path.join(path.sep, 'System', 'Library', 'Fonts', 'Helvetica.ttc'), path.join(path.sep, 'usr', 'share', 'fonts', 'truetype', 'dejavu', 'DejaVuSans.ttf')].find((f) => f && existsSync(f));

// [NN, how, ..., note]. 'out': eye, look, fov round the berthed hull. 'cab': eye, look, fov
// aboard, the scene held with the cab door shut. 'hold': a moment of the boarding scene.
// 'seat': seated, the head turned by Q for `turn` ms. 'lift': the take-off from the berth.
// A note that starts with "missing" says the Tug has no such place.
const SHOTS = [
  ['01', 'out', [20, 1.7, 1.5], [0, 3.0, 1.5], 48, 'true side from the tank side, nose left, at eye height'],
  ['02', 'out', [0.6, 1.4, 12.5], [0, 3.0, 4.5], 62, 'head-on at the bow, low: bumper, ladder, floodlights'],
  ['03', 'out', [13, 1.6, 15], [0, 3.2, 1.5], 50, 'front three-quarter from the tank side, low'],
  ['04', 'out', [7, 1.5, 12], [0, 3.3, 3], 62, 'front three-quarter, close and low'],
  ['05', 'out', [14, 20, 18], [0, 2.5, 0], 45, 'high above, front three-quarter'],
  ['06', 'out', [-9, 1.2, 7], [-1.8, 4.6, 3.0], 55, 'low on the cab side, looking up at the cab'],
  ['07', 'out', [-11, 1.6, 15], [-1.5, 3.8, 2.5], 45, 'front three-quarter to the cab corner'],
  ['08', 'out', [-12, 14, 14], [0, 3.0, 0], 50, 'from above, bow near and to the right'],
  ['09', 'out', [12, 6, 13], [0, 3.2, 2], 50, 'bow three-quarter from a little above, bow left'],
  ['10', 'out', [-23, 3.2, 1.2], [0, 3.2, 1.2], 45, 'side profile from the cab side, nose right'],
  ['11', 'out', [0, 2.8, 32], [0, 3.6, 0], 26, 'head-on from far off, long lens'],
  ['12', 'out', [1.8, 0.4, -10.4], [0.3, 3.0, -6.0], 70, 'low behind the stern, the engines from below'],
  ['13', 'out', [5.5, 3.2, 9.5], [0, 2.2, 5.3], 60, 'the pushing bar close, from a little above'],
  ['14', 'out', [16, 1.7, 9], [0, 3.2, 1], 45, 'side three-quarter from the front, low'],
  ['15', 'out', [5, 0.25, 6.5], [0, 2.3, 0], 75, 'from the deck, looking up under the hull at the legs'],
  ['16', 'out', [9, 1.7, 10], [0, 2.6, 0.5], 55, 'landed, three-quarter at eye height'],
  ['17', 'out', [11, 1.9, -10.5], [0, 3.0, -2], 60, 'from behind and to the side, the engines (the bay wall stops the camera 11 m aft)'],
  ['18', 'out', [1.6, 1.0, 8.0], [0.1, 3.3, 5.4], 65, 'low at the bow corner, up the ladder'],
  ['19', 'out', [2.8, 8.5, 8.5], [-0.4, 3.6, 2.5], 65, 'from above, down onto the catwalk'],
  ['20', 'out', [-4.6, 1.3, 8.5], [-2.3, 3.9, 1.0], 65, 'low under the deck edge, the cab corner'],
  ['21', 'out', [2.6, 2.0, 8.0], [0.1, 2.6, 5.6], 60, 'beside the ladder'],
  ['22', 'out', [5.5, 1.5, 13], [0, 3.6, 4], 60, 'front three-quarter: ladder, catwalk and the cab door'],
  ['23', 'cab', [-0.95, 4.5, 3.4], [-1.8, 3.5, 3.9], 70, 'in the doorway, looking down into the one-seat cab'],
  ['24', 'hold', 12.6, 'at the cab door, swung open'],
  ['25', 'cab', [-1.1, 4.35, 3.55], [-2.1, 3.55, 4.7], 65, 'standing by the panel, looking down at it and out'],
  ['26', 'cab', [-1.05, 4.4, 2.5], [-2.3, 3.9, 4.85], 72, 'the panel and visor posts, wider'],
  ['27', 'cab', [-1.25, 4.3, 1.35], [-2.0, 3.85, 4.85], 75, 'from the back of the cab, over the seat to the panel'],
  ['28', 'cab', [-1.15, 4.3, 3.25], [-2.0, 3.75, 4.85], 70, 'over the seat\'s shoulder to the panel'],
  ['29', 'cab', [-2.55, 4.3, 1.4], [-1.3, 3.6, 4.6], 75, 'from the back corner: throttles, brake console, door'],
  ['30', 'cab', [-1.95, 4.3, 3.55], [-2.25, 4.55, 4.85], 70, 'the grapple station: lever, overhead panel, visor'],
  ['31', 'cab', [-2.1, 4.35, 3.6], [-2.6, 3.9, 4.5], 60, 'the grapple lever at the right hand'],
  ['32', 'seat', 0, 'the seat\'s own view'],
  ['33', 'cab', [-1.8, 4.45, 1.3], [-1.8, 4.0, 4.85], 70, 'down the cab from its back wall'],
  ['34', 'cab', [-1.8, 4.6, 2.85], [-1.8, 3.75, 4.7], 70, 'over the seat to the panel'],
  ['35', 'out', [5.5, 6.2, 11.5], [1.6, 4.6, 8.4], 50, 'the grapple arm\'s end and claws'],
  ['36', 'out', [3.2, 3.4, 12.2], [1.6, 2.8, 10.0], 55, 'missing: no grapple fixture; nearest, the claws close'],
  ['37', 'cab', [-1.8, 4.25, 3.95], [1.6, 5.2, 8.6], 70, 'from the seat, looking out to the grapple arm (nothing held)'],
  ['38', 'out', [-8, 1.4, 14], [0.8, 3.6, 5], 55, 'low three-quarter: cab behind, arm ahead'],
  ['39', 'out', [10, 1.8, 12.5], [1.6, 3.6, 7.5], 50, 'the arm side-on (no glowing billet)'],
  ['40', 'out', [1.8, 6.2, 1.0], [-1.8, 3.6, -2.4], 55, 'missing: no winch; nearest, the plated box behind the cab'],
  ['41', 'out', [-5, 3.0, -10.5], [0, 2.9, -6], 60, 'missing: no engine room; nearest, the engines from outside'],
  ['42', 'out', [0, 3.2, -10.6], [0, 2.9, -5.5], 70, 'missing: no engine bay; nearest, between the engines from aft'],
  ['43', 'cab', [-1.2, 4.45, 1.3], [-2.3, 3.9, 4.0], 75, 'missing: no mess; nearest, the cab from its back'],
  ['44', 'cab', [-1.0, 4.3, 3.0], [-1.9, 3.5, 3.9], 70, 'missing: no bunks; nearest, the seat from the side'],
  ['45', 'lift', 'the take-off from the berth'],
];

const bare = (page, on) => page.evaluate((hide) => {
  let tag = document.getElementById('matched-bare');
  if (hide && !tag) {
    tag = document.createElement('style');
    tag.id = 'matched-bare';
    tag.textContent = 'body > *:not(#view) { visibility: hidden !important; }';
    document.head.append(tag);
  }
  if (!hide && tag) tag.remove();
}, on);
// Hide every ship but the Tug, so the hull is seen alone on its berth.
const alone = (page) => page.evaluate((id) => {
  const { sorties } = window.herdrWorld;
  for (const s of sorties.list()) {
    const found = sorties.craft(s.key);
    if (found) found.craft.visible = s.id === id;
  }
}, SHIP);
// Hold the boarding scene and, while `pose` is set, put the eye there instead of the scene's.
const patch = (page) => page.evaluate(async (id) => {
  const spec = (await import(`/world/ships/${id}.js`)).default;
  const b = spec.boarding;
  if (b.plain) return;
  b.plain = b.frame;
  b.frame = function (t, parts) {
    const r = b.plain.call(this, t, parts);
    const p = window.matchedPose;
    return p ? { ...r, at: p.at, look: p.look, fov: p.fov, fade: 0, inside: true } : r;
  };
}, SHIP);
const unpatch = (page) => page.evaluate(async (id) => {
  const b = (await import(`/world/ships/${id}.js`)).default.boarding;
  window.matchedPose = null;
  if (b.plain) {
    b.frame = b.plain;
    delete b.plain;
  }
}, SHIP);

export function pairs() {
  mkdirSync(PAIRS, { recursive: true });
  const frames = readdirSync(REFS);
  for (const [nn, how, ...rest] of SHOTS) {
    const note = rest[rest.length - 1];
    const ref = frames.find((f) => f.startsWith(`${nn}-`));
    const ours = path.join(OURS, `${nn}.png`);
    if (!ref || !existsSync(ours)) {
      console.log(`PAIR ${nn} FAILED: ${ref ? 'no shot of ours' : 'no reference frame'}`);
      continue;
    }
    const left = path.join(PAIRS, `.${nn}-l.png`);
    const right = path.join(PAIRS, `.${nn}-r.png`);
    const missing = note.startsWith('missing');
    const label = (src, out, text, colour) => execFileSync('magick', [src, '-resize', 'x600', '-background', '#101418', '-gravity', 'North', '-splice', '0x46', '-fill', colour, ...(FONT ? ['-font', FONT] : []), '-pointsize', '20', '-annotate', '+0+12', text, out]);
    label(path.join(REFS, ref), left, `${nn}  reference: ${ref.replace(/^\d+-|\.jpg$/g, '')}`, '#E8EEF4');
    label(ours, right, `${nn}  ours${missing ? ' (MISSING)' : ''}: ${note.replace(/^missing: /, '')}`, missing ? '#FF9A5A' : '#E8EEF4');
    execFileSync('magick', [left, right, '-background', '#101418', '-splice', '6x0', '+append', '-quality', '88', path.join(PAIRS, `${nn}.jpg`)]);
    execFileSync('rm', ['-f', left, right]);
    console.log(`pair ${path.join(PAIRS, `${nn}.jpg`)}`);
  }
}

export default async ({ page, wait, shot }) => {
  console.log('berth', await ensureBerth(page, wait));
  const k = await keyOf(page);
  await page.click('#enter-go').catch(() => {});
  await wait(1000);
  const outside = SHOTS.filter(([, how]) => how === 'out');
  for (const [nn, , eye, look, fov] of outside) {
    await alone(page);
    await cam(page, eye, look, fov);
    await wait(700);
    await bare(page, true);
    await shot(nn);
    await bare(page, false);
  }
  await page.evaluate(() => { const c = window.herdrWorld.camera; c.fov = 60; c.updateProjectionMatrix(); });
  await page.evaluate((id) => { const { sorties } = window.herdrWorld; for (const s of sorties.list()) { const f = sorties.craft(s.key); if (f) f.craft.visible = true; } }, SHIP);

  // Aboard: board, hold the scene, and stand where each cab frame's camera stood.
  await cam(page, [12, 2.3, 4], [0, 3.2, 1], 60);
  await wait(600);
  console.log('board', await page.evaluate((kk) => window.herdrWorld.voyage.board(kk), k));
  await until(page, (r) => r.mode === 'approach' || r.mode === 'scene', 20000);
  await patch(page);
  for (const [nn, how, a, b, c] of SHOTS) {
    if (how === 'hold') {
      await page.evaluate(() => { window.matchedPose = null; });
      await page.evaluate((s) => window.herdrWorld.voyage.hold(s), a);
    } else if (how === 'cab') {
      await page.evaluate((p) => { window.matchedPose = p; }, { at: a, look: b, fov: c });
      await page.evaluate(() => window.herdrWorld.voyage.hold(16.8));
    } else {
      continue;
    }
    await wait(700);
    await bare(page, true);
    await shot(nn);
    await bare(page, false);
  }
  await unpatch(page);
  await key(page, 'Space');
  await until(page, (r) => r.mode === 'seated', 20000);
  await wait(1800);
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.evaluate(() => { const c = document.getElementById('panel-close'); if (c && c.offsetParent) c.click(); });
  await wait(500);
  for (const [nn, how, turn] of SHOTS.filter(([, how]) => how === 'seat').sort((x, y) => x[2] - y[2])) {
    if (turn) {
      await page.keyboard.down('KeyQ');
      await wait(turn);
      await page.keyboard.up('KeyQ');
    }
    await wait(600);
    await bare(page, true);
    await shot(nn);
    await bare(page, false);
  }
  // The take-off, watched from the berth as every ship's is.
  await key(page, 'KeyT');
  await page.waitForFunction((id) => ['lifting', 'outbound'].includes(window.herdrWorld.sorties.list().find((s) => s.id === id)?.state), SHIP, { timeout: 30000, polling: 50 }).catch(() => {});
  await wait(900);
  await bare(page, true);
  await shot('45');
  await bare(page, false);
  console.log('state at 45', await page.evaluate((id) => window.herdrWorld.sorties.list().find((s) => s.id === id)?.state, SHIP));
  pairs();
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) pairs();
