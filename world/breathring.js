// The breath under water, as the ship shows it: a ring of twelve bubbles low in the view that comes up
// only after a good while under and loses them one by one, and the line the ship has to say when the
// owner runs out. Made the first time it is wanted; cabin.js tells it how the breath stands.
const SVG = 'http://www.w3.org/2000/svg';
const COUNT = 12;
const SAID = 7;                                     // seconds a line stays up

// What the ship says at the first breath after there was none left, the first time and the ones after.
const LINES = [
  'Time Lords have a respiratory bypass. You do not.',
  'Still no gills, then.',
  'The duck manages this without fuss.',
  'She has turned the bubbles up. It will not help.',
];
export const lineFor = (times) => LINES[Math.min(times, LINES.length) - 1] ?? LINES[0];

// How full each bubble is, from the first to go to the last, with `left` of the breath remaining.
export const bubbles = (left) => Array.from({ length: COUNT }, (_, k) => Math.min(1, Math.max(0, left * COUNT - (COUNT - 1 - k))));

export function createBreathRing() {
  let root = null;
  let ring = null;
  let dots = [];
  let words = null;
  let until = 0;
  let drawn = '';

  function make() {
    if (root || !globalThis.document?.body?.append || !document.createElementNS) return !!root;
    root = document.createElement('div');
    root.id = 'breath';
    ring = document.createElementNS(SVG, 'svg');
    ring.setAttribute('viewBox', '-60 -60 120 120');
    ring.setAttribute('aria-hidden', 'true');
    const circle = (x, y, r, kind) => {
      const made = document.createElementNS(SVG, 'circle');
      made.setAttribute('cx', x.toFixed(2));
      made.setAttribute('cy', y.toFixed(2));
      made.setAttribute('r', r);
      if (kind) made.setAttribute('class', kind);
      return made;
    };
    ring.append(circle(0, 0, 40, 'line'), circle(0, 0, 33, 'line'));
    dots = Array.from({ length: COUNT }, (_, k) => {
      const a = (k / COUNT) * Math.PI * 2 - Math.PI / 2;
      const r = [5.6, 3.8, 4.8][k % 3];
      const group = document.createElementNS(SVG, 'g');
      group.append(circle(Math.cos(a) * 40, Math.sin(a) * 40, r, 'bubble'), circle(Math.cos(a) * 40 - r * 0.32, Math.sin(a) * 40 - r * 0.36, r * 0.24, 'shine'));
      group.style.transformOrigin = `${(Math.cos(a) * 40).toFixed(1)}px ${(Math.sin(a) * 40).toFixed(1)}px`;
      ring.append(group);
      return group;
    });
    words = document.createElement('p');
    words.setAttribute('role', 'status');
    root.append(ring, words);
    document.body.append(root);
    return true;
  }

  return {
    // Each frame: `air` as swim.js airOf has it.
    show(air, now) {
      if (!root && air.sign <= 0 && !until) return;
      if (!make()) return;
      const up = Math.round(air.sign * 100) / 100;
      const full = bubbles(air.left).map((v) => Math.round(v * 20) / 20);
      const next = `${up} ${full} ${air.faint > 0}`;
      if (next !== drawn) {
        drawn = next;
        ring.style.opacity = String(up);
        ring.dataset.last = air.faint > 0 ? 'yes' : 'no';
        full.forEach((v, k) => {
          dots[k].style.opacity = String(v > 0 ? 0.35 + 0.65 * v : 0);
          dots[k].style.transform = `scale(${v > 0 ? 0.55 + 0.45 * v : 1.7})`;
        });
      }
      if (until && now > until) {
        until = 0;
        words.dataset.up = 'no';
      }
    },
    say(line, now) {
      if (!make()) return;
      words.textContent = line;
      words.dataset.up = 'yes';
      until = now + SAID;
    },
    // Out of the ship: nothing of it is left on the screen.
    away() {
      if (!root) return;
      ring.style.opacity = '0';
      words.dataset.up = 'no';
      words.textContent = '';
      until = 0;
      drawn = '';
    },
  };
}
