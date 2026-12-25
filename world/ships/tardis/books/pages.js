// What is printed on the two pages of a book that lies open: its title along their heads, its own
// matter in two blocks, a drop letter, here and there a cut or a table, and what readers left on it.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { gallifreyan } from '../kit.js';
import { plain as LOW } from '../worn.js';
import { chance, nameOf, compose } from './titles.js';

const MATTER = `
It is generally agreed in {place} that no {beast} ever asked for a {thing}, and that this was the beginning of the trouble.
We were at {place} by {sky}, and had lost by then two {things}, a {trade_one} and all sense of proportion.
The {people} hold that {idea} is a sort of weather, and dress for it.
Let the {food} stand until it no longer resents you.
I put the question to a {trade_one}, who said that {idea} was all very well in {place} but would not do on {world}.
There are {num} ways of getting this wrong, of which the first is the most popular.
Of the {adj} {thing} nothing more was heard until {year}, when it was found to have been in the {room} all along.
{first} said nothing. The {beast} said a good deal.
By {sky} the {trade} had gone home, and there remained only the {adj} {land} and the sound of somebody else’s {thing}.
Take a {thing}, not too new, and hold it as one would hold a {beast} that has had bad news.
It has been objected that {idea} cannot be weighed; the objector had plainly never been to {world}.
The door was open. It had been open, as {first} afterwards worked out, since {year}.
A sound was heard, like a great key drawn along the strings of a piano, and there was a box where no box had been.
Here the manuscript is damaged by {food}.
What follows was told me by a {trade_one} of {place}, who had it from the {beast}.
On {world} the same word serves for {idea} and for {food}, and the wise traveller nods at both.
No one who has seen {sky} over {place} will need this chapter; everybody else should read it twice.
The {people} arrived on a Tuesday. By Thursday they had been asked to leave, and by Saturday they had been thanked.
See Plate {small}, in which the {beast} is shown somewhat larger than it would like.
“You will find,” said {first} {sur}, “that it is always the {trade_one}.” It was not, however, the {trade_one}.
A stranger in a long coat asked the year, seemed pleased with it, and ran.
It rained upon {place}; it rained upon the {things}; it rained, {first} thought, on purpose.
Measure twice, reverse the polarity once, and stand well back from the {part}.
This edition restores the passage about the {beast}, which had been left out at the {beast}’s request.
I have been to {world} only once, and would be grateful not to be asked about it.
In the margin a former owner has written: No. And lower down: Oh, all right.
`.trim().split('\n');

export function printed(n, shape = 1.45, wide = 0.42) {
  const own = nameOf(n);
  const u = (k) => chance(n * 8 + 7, k);
  const w = LOW ? 512 : wide < 0.34 ? 896 : 1280, h = Math.round(w / shape);
  const map = canvasTex(w, h, (pen) => {
    const rag = 206 + u(1) * 20;
    pen.fillStyle = 'rgb(' + [rag + 12, rag - 4, rag - 40].map(Math.round).join(',') + ')';
    pen.fillRect(0, 0, w, h);
    for (let k = 0; k < 70; k += 1) {                 // foxed, and browner to its edges
      const [x, y, r] = [u(k * 3 + 20) * w, u(k * 3 + 21) * h, (0.004 + u(k * 3 + 22) ** 3 * 0.09) * w];
      const g = pen.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(146,96,44,' + (0.05 + 0.13 * u(k + 300)) + ')');
      g.addColorStop(1, 'rgba(146,96,44,0)');
      pen.fillStyle = g;
      pen.fillRect(x - r, y - r, r * 2, r * 2);
    }
    const ink = '#2A1C12';
    let line = 0;
    const face = ['Georgia, serif', 'Baskerville, Georgia, serif', '"Hoefler Text", Georgia, serif'][Math.floor(u(2) * 3)];
    const size = (h / 30) * (0.86 + u(3) * 0.24);
    for (const side of [0, 1]) {
      const [x0, x1] = side ? [w * 0.545, w * 0.945] : [w * 0.055, w * 0.455];
      pen.fillStyle = ink;
      pen.textBaseline = 'alphabetic';
      pen.textAlign = 'center';
      pen.font = 'italic ' + size * 0.82 + 'px ' + face;
      pen.fillText(side ? own.author || own.title : own.title, (x0 + x1) / 2, h * 0.066, (x1 - x0) * 0.8);
      pen.textAlign = side ? 'right' : 'left';
      pen.fillText(String(2 * Math.floor(20 + u(4) * 180) + side), side ? x1 : x0, h * 0.066);
      pen.fillRect(x0, h * 0.079, x1 - x0, 1.2);
      let y = h * 0.13;
      const cut = u(6 + side) < 0.55;
      const [cy, ch] = [h * (0.2 + 0.4 * u(8 + side)), h * 0.25];
      if (side === 0 || u(9) < 0.4) {
        pen.textAlign = 'center';
        pen.font = size * 1.15 + 'px ' + face;
        pen.fillText('CHAPTER ' + ['I', 'II', 'IV', 'VII', 'IX', 'XII', 'XIV', 'XXI', 'XL'][Math.floor(u(10 + side) * 9)], (x0 + x1) / 2, y);
        y += size * 1.9;
      }
      pen.textAlign = 'left';
      pen.font = size + 'px ' + face;
      let first = true, drawn = false;
      while (y < h * 0.93) {
        const words = compose(MATTER[Math.floor(chance(n + line * 131, 41) * MATTER.length)], n * 8 + line, 42).split(' ');
        line += 1;
        let x = x0 + (first ? 0 : size * 1.2), run = [], wide = 0, drop = 0;
        if (first) {
          pen.font = size * 3.1 + 'px ' + face;
          pen.fillStyle = u(12) < 0.4 ? '#7A1E14' : ink;
          pen.fillText(words[0][0], x0, y + size * 1.62);
          drop = pen.measureText(words[0][0]).width + size * 0.25;
          words[0] = words[0].slice(1).toUpperCase();
          pen.fillStyle = ink;
          pen.font = size + 'px ' + face;
          x = x0 + drop;
        }
        let rows = 0;
        const space = pen.measureText(' ').width;
        const set = (last) => {
          const spare = last || run.length < 2 ? 0 : (x1 - x - wide + space) / (run.length - 1);
          let at = x;
          for (const [word, long] of run) { pen.fillText(word, at, y); at += long + space + spare; }
          y += size * 1.24;
          rows += 1;
          x = first && rows < 2 ? x0 + drop : x0;
          run = [];
          wide = 0;
          // A cut let into the page, and its words under it.
          if (cut && !drawn && y > cy) { drawn = true; figure(pen, (x0 + x1) / 2, y + ch * 0.42, ch * 0.44, n + side, ink); pen.textAlign = 'center'; pen.font = 'italic ' + size * 0.78 + 'px ' + face; pen.fillText('Fig. ' + (1 + Math.floor(u(13) * 60)) + '.', (x0 + x1) / 2, y + ch * 0.99); pen.textAlign = 'left'; pen.font = size + 'px ' + face; y += ch + size * 1.6; }
        };
        for (const word of words) {
          const long = pen.measureText(word).width;
          if (run.length && x + wide + long > x1) set(false);
          if (y > h * 0.94) break;
          run.push([word, long]);
          wide += long + space;
        }
        if (run.length && y <= h * 0.94) set(true);
        if (first && rows < 2) y += size * 1.24 * (2 - rows);
        first = false;
      }
    }
    if (u(14) < 0.4) {                                // what a reader wrote beside it
      pen.save();
      pen.translate(w * 0.965, h * (0.3 + 0.4 * u(15)));
      pen.rotate(-1.45);
      pen.fillStyle = 'rgba(30,50,110,0.75)';
      pen.font = 'italic ' + size * 0.9 + 'px "Bradley Hand", "Segoe Script", cursive';
      pen.textAlign = 'center';
      pen.fillText(['No.', 'I was there. It was raining.', 'See over', 'Rubbish!', 'Ask Donna', 'He means Tuesday', 'Not a banana'][Math.floor(u(16) * 7)], 0, 0);
      pen.restore();
    }
    const gutter = pen.createLinearGradient(w * 0.4, 0, w * 0.6, 0);
    for (const [t, a] of [[0, 0], [0.3, 0.1], [0.5, 0.62], [0.7, 0.1], [1, 0]]) gutter.addColorStop(t, 'rgba(48,26,8,' + a + ')');
    pen.fillStyle = gutter;
    pen.fillRect(0, 0, w, h);
    const rim = pen.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.62);
    rim.addColorStop(0, 'rgba(110,66,26,0)');
    rim.addColorStop(1, 'rgba(96,56,20,0.42)');
    pen.fillStyle = rim;
    pen.fillRect(0, 0, w, h);
  });
  map.anisotropy = LOW ? 1 : 8;
  return map;
}

// A cut about (x, y), r to its edge: an orrery, a section of some engine, a leaf, a ring of the old writing, a landscape.
function figure(pen, x, y, r, seed, ink) {
  const u = (k) => chance(seed * 8 + 1, k);
  pen.save();
  pen.translate(x, y);
  pen.strokeStyle = pen.fillStyle = ink;
  pen.lineWidth = 1.2;
  const kind = Math.floor(u(1) * 5);
  const ring = (a, b, c) => { pen.beginPath(); pen.arc(a, b, c, 0, Math.PI * 2); pen.stroke(); };
  if (kind === 0) for (let k = 1; k < 6; k += 1) { ring(0, 0, (r * k) / 5.4); const a = u(k + 3) * 6.3; pen.beginPath(); pen.arc((Math.cos(a) * r * k) / 5.4, (Math.sin(a) * r * k) / 5.4, 2 + u(k + 9) * 5, 0, 7); pen.fill(); }
  else if (kind === 1) {
    pen.strokeRect(-r * 1.3, -r * 0.7, r * 2.6, r * 1.4);
    for (let k = 0; k < 7; k += 1) { ring((u(k + 20) - 0.5) * 2 * r, (u(k + 30) - 0.5) * r, r * (0.08 + 0.24 * u(k + 40))); pen.beginPath(); pen.moveTo((u(k + 50) - 0.5) * 2.4 * r, -r * 0.7); pen.lineTo((u(k + 60) - 0.5) * 2.4 * r, r * 0.7); pen.stroke(); }
    for (let k = 0; k < 40; k += 1) { pen.beginPath(); pen.moveTo(-r * 1.3 + k * 4, r * 0.7); pen.lineTo(-r * 1.3 + k * 4 + 8, r * 0.7 - 8); pen.stroke(); }
  } else if (kind === 2) for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(0, r); pen.quadraticCurveTo(s * r * (0.6 + 0.5 * u(4)), 0, 0, -r); pen.stroke(); for (let k = 0; k < 8; k += 1) { pen.beginPath(); pen.moveTo(0, r * 0.8 - k * r * 0.2); pen.lineTo(s * r * 0.5 * Math.sin((k + 1) * 0.36), r * 0.55 - k * r * 0.2); pen.stroke(); } }
  else if (kind === 3) gallifreyan(pen, 0, 0, r, ink, Math.floor(u(5) * 90));
  else for (let k = 0; k < 9; k += 1) { pen.beginPath(); for (let i = 0; i <= 24; i += 1) pen.lineTo((i / 12 - 1) * r * 1.4, -r * 0.5 + k * r * 0.17 + Math.sin(i * (0.3 + 0.1 * u(k + 70)) + k * 2 + u(6) * 9) * r * 0.1); pen.stroke(); if (!k) ring(r * 0.6, -r * 0.75, r * 0.2); }
  pen.restore();
}
