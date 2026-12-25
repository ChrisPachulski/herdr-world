// A banana, on the reading table, ripe tonight. It peels in four strips from the stalk, and is eaten in four
// bites; put down, there is another one, as there always is. A sonic will take its age back or forward.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { AREAS } from '../plan.js';
import { FACE } from '../kit.js';
import { MM, TAU, bend, clamp, hash, lerp, sheet, smooth, turned } from './kit.js';

const table = AREAS.find((area) => area.id === 'library').anchors.journal.at;
const LONG = 178 * MM, FAT = 17.5 * MM;
const ARC = 1.35;                                   // how far round it bends, in radians
const FROM = 0.3;                                   // where a strip stops coming away, along it from the tip
const NU = 10, NV = 26;

// Its middle line, from the tip (s 0) to the stalk (1), lying on its side, and its radius there.
const line = (s) => {
  const a = (s - 0.5) * ARC;
  const r = LONG / ARC;
  return { at: [Math.sin(a) * r, FAT * 0.98 + 0.0016 * (2 * s - 1) ** 2, r * (1 - Math.cos(a)) - 0.012], along: [Math.cos(a), 0, Math.sin(a)], out: [Math.sin(a), 0, -Math.cos(a)] };
};
const fat = (s) => FAT * Math.min(1, 0.32 + 1.5 * s ** 0.5) * (s < 0.86 ? 1 : lerp(1, 0.3, smooth((s - 0.86) / 0.14))) * (1 - 0.06 * Math.cos(s * 6));
const round = (s, a, shrink = 1, five = 0.045) => {
  const c = line(s);
  const r = fat(s) * shrink * (1 + five * Math.cos(a * 5));
  const [u, v] = [Math.cos(a) * r, Math.sin(a) * r];
  return [c.at[0] + c.out[0] * u, c.at[1] + v, c.at[2] + c.out[2] * u];
};
// A strip of the skin, q of the way peeled: past FROM it curls away outward from the line.
const strip = (k, q, shrink = 1) => (u, v) => {
  const a = ((k + u) / 4) * TAU + 0.4;
  const s = v;
  const shut = round(s, a, shrink);
  if (q <= 0 || s <= FROM) return shut;
  const c = line(FROM);
  const mid = ((k + 0.5) / 4) * TAU + 0.4;
  const foot = round(FROM, a, shrink);
  const away = [c.out[0] * Math.cos(mid), Math.sin(mid), c.out[2] * Math.cos(mid)];
  const side = [-c.out[0] * Math.sin(mid), Math.cos(mid), -c.out[2] * Math.sin(mid)];
  const l = (s - FROM) * LONG;
  const curl = (q * (2.5 + 0.35 * Math.sin(k * 2.1))) / ((1 - FROM) * LONG);
  const [run, out] = [Math.sin(curl * l) / curl, (1 - Math.cos(curl * l)) / curl];
  const wide = (u - 0.5) * fat(s) * 1.45;
  const own = (foot[0] - c.at[0]) * away[0] + (foot[1] - c.at[1]) * away[1] + (foot[2] - c.at[2]) * away[2];
  const at = [0, 1, 2].map((i) => c.at[i] + c.along[i] * run + away[i] * (out + own * (1 - 0.25 * (s - FROM))) + side[i] * wide);
  const w = smooth(clamp(q * 4));
  return at.map((x, i) => lerp(shut[i], x, w));
};
// What is inside, up to e along it, its end bitten hollow.
const flesh = (e) => (u, v) => {
  const s = lerp(0.03, e, Math.min(1, v * 1.25));
  const k = Math.max(0, (v - 0.8) / 0.2);
  const a = u * TAU;
  const shrink = 0.86 * (e > 0.95 ? 1 - k * k : k < 0.3 ? 1 - 0.12 * (k / 0.3) ** 2 : 0.88 * (1 - (k - 0.3) / 0.7)) + 0.0001;
  // Whole, it ends in a blunt round tip of its own, clear of the skin's narrowing neck.
  const own = e > 0.95 && s > 0.78 ? (FAT * Math.sqrt(Math.max(0, 1 - ((s - 0.78) / (e - 0.78)) ** 2.4))) / fat(s) : 1;
  const at = round(s, a, Math.min(shrink, e > 0.95 ? 0.86 : shrink) * Math.min(1, own), 0.02);
  const c = line(e);
  const hollow = e > 0.95 ? 0 : smooth(clamp((k - 0.2) / 0.8)) * 0.0075 + k * (1 - k) * (0.006 * Math.sin(a * 4 + e * 9) + 0.003 * Math.sin(a * 9 + 1));
  return at.map((x, i) => x - c.along[i] * hollow);
};

const AGES = [
  { ink: '#A8C24A', spots: 0, says: 'Last Tuesday\'s. Still green' },
  { ink: '#F4D040', spots: 0.25, says: 'Tonight\'s. Just right' },
  { ink: '#E0B030', spots: 1, says: 'Next week\'s. Banana bread' },
];
function skin(pen, w, h, spots) {
  pen.fillStyle = '#FFFFFF';
  pen.fillRect(0, 0, w, h);
  // Greener at both ends, bruised at the edges, freckled as it ages: v runs up from the tip.
  const ends = pen.createLinearGradient(0, h, 0, 0);
  ends.addColorStop(0, 'rgba(60,40,20,0.95)');
  ends.addColorStop(0.035, 'rgba(120,120,40,0.45)');
  ends.addColorStop(0.16, 'rgba(255,255,255,0)');
  ends.addColorStop(0.8, 'rgba(170,190,60,0)');
  ends.addColorStop(1, 'rgba(120,150,40,0.75)');
  pen.fillStyle = ends;
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = 'rgba(120,84,20,0.28)';
  pen.lineWidth = 3;
  for (const x of [0.2, 0.62]) { pen.beginPath(); for (let y = 0; y <= h; y += 16) pen.lineTo(w * x + 3 * Math.sin(y * 0.05), y); pen.stroke(); }
  for (let k = 0; k < 40 + 420 * spots; k += 1) {
    const r = 1 + 5 * hash(k * 1.7) ** 3 * (0.4 + spots);
    pen.fillStyle = 'rgba(70,40,14,' + (0.25 + 0.5 * hash(k * 2.3)).toFixed(2) + ')';
    pen.beginPath();
    pen.ellipse(hash(k * 5.1) * w, hash(k * 7.3) * h, r, r * (1 + 2 * hash(k * 9.7)), 0, 0, TAU);
    pen.fill();
  }
}

// The grower's sticker, on the first strip and going with it, its words along the fruit.
const patch = (q) => (u, v) => strip(0, q, 1.014)((1.42 - (v - 0.5) * 0.92 - 0.4) / (TAU / 4), 0.53 + (u - 0.5) * 0.12);
const from = new THREE.Vector3(), to = new THREE.Vector3();
function show(f) {
  const o = f.own;
  bend(o.label.geometry, patch(o.peeled[0]), 8, 8);
  // The stalk stays on the end of it too.
  const near = lerp(0.12, 0.8, smooth(clamp(o.peeled[0] * 3)));
  from.set(...strip(0, o.peeled[0], near)(0.5, 0.94));
  to.set(...strip(0, o.peeled[0], near)(0.5, 0.995));
  o.stalk.position.copy(to);
  const off = smooth(clamp(o.peeled[0] * 1.5));
  f.hold.size = 0.2 + 0.035 * off;                  // held a little further off and lower, so that the whole of it is in sight
  f.hold.at[2] = 0.012 - 0.026 * off;
  o.stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
  o.strips.forEach(({ outer, inner }, k) => {
    bend(outer.geometry, strip(k, o.peeled[k]), NU, NV);
    bend(inner.geometry, strip(k, o.peeled[k], 0.955), NU, NV);
  });
}
function fresh(f) {
  const o = f.own;
  o.peeled = [0, 0, 0, 0];
  o.next = 0;
  o.end = 0.97;
  o.meat.visible = true;
  bend(o.meat.geometry, flesh(o.end), 24, 30);
  show(f);
}
function ages(f, n) {
  const o = f.own;
  o.age = n;
  o.outer.uniforms.uInk.value.set(AGES[n].ink);
  o.outer.uniforms.uMap.value = o.skins[n];
}

export default {
  id: 'banana',
  name: 'Banana',
  room: 'library',
  place: { at: [table[0] + 0.32, 1.25, table[2] + 0.14], turn: -0.6 },
  line: (f) => {
    const o = f.own;
    if (!f.held) return f.state.eaten ? 'A banana. There is always another' : 'A banana. Always take one to a party';
    if (o.said) return o.said;
    return o.next < 4 ? 'Peel it' : o.end > 0.4 ? 'Good source of potassium' : 'Only the skin. Mind where you leave it';
  },
  reach: [0.2, 0.05, 0.09],
  hold: { at: [0, FAT, 0.012], size: 0.2, face: [Math.PI / 2 - 0.35, 0, 0], off: [0, 0] },
  make(f) {
    const o = f.own;
    o.skins = AGES.map(({ spots }) => canvasTex(256, 1024, (pen, w, h) => skin(pen, w, h, spots)));
    o.outer = f.finish({ ink: AGES[1].ink, map: o.skins[1], rough: 0.48, coat: 0.18, worn: 0.12, dirt: '#5A3A10', soft: 0.45, side: THREE.DoubleSide });
    const pith = f.finish({ ink: '#F2E6B8', rough: 0.85, worn: 0.25, dirt: '#C8A860', soft: 0.6, side: THREE.DoubleSide });
    const cream = f.finish({ ink: '#DCC284', rough: 0.6, worn: 0.18, dirt: '#D8BC7C', soft: 0.7, side: THREE.DoubleSide });
    o.strips = [0, 1, 2, 3].map((k) => ({ outer: f.put(sheet(strip(k, 0), NU, NV), o.outer), inner: f.put(sheet(strip(k, 0, 0.955), NU, NV), pith) }));
    o.meat = f.put(sheet(flesh(0.97), 24, 30), cream);
    // The stalk goes with the first strip, the dark tip stays.
    const top = line(1);
    o.stalk = f.put(turned([[4.6, 0], [4.0, 5], [3.6, 11], [4.4, 16], [4.8, 18, 1], [3.6, 18.6], [0, 18.2]].map(([r, y, h]) => [r * MM, y * MM, h]), { sides: 10, wave: (a) => 1 + 0.08 * Math.cos(a * 5) }), f.finish({ ink: '#8A8A34', rough: 0.7, worn: 0.6, dirt: '#3A2810' }), top.at);
    const tip = line(0);
    f.put(new THREE.SphereGeometry(5.2 * MM, 12, 8).scale(0.6, 1, 1), f.finish({ ink: '#2A1C10', rough: 0.9, worn: 0.4 }), tip.at);
    // A grower's sticker, on the side that shows.
    const label = canvasTex(256, 256, (pen, w) => {
      pen.clearRect(0, 0, w, w);
      pen.fillStyle = '#1E4A9C';
      pen.beginPath(); pen.ellipse(w / 2, w / 2, w * 0.48, w * 0.36, 0, 0, TAU); pen.fill();
      pen.strokeStyle = '#F6E27A'; pen.lineWidth = 8;
      pen.beginPath(); pen.ellipse(w / 2, w / 2, w * 0.42, w * 0.3, 0, 0, TAU); pen.stroke();
      pen.fillStyle = '#FFFFFF'; pen.textAlign = 'center';
      pen.font = '800 36px ' + FACE; pen.fillText('VILLENGARD', w / 2, w * 0.5, w * 0.74);
      pen.font = '600 22px ' + FACE; pen.fillText('formerly weapons', w / 2, w * 0.62, w * 0.62);
    });
    o.label = f.put(sheet(patch(0), 8, 8), f.finish({ map: label, cut: true, rough: 0.35, coat: 0.5, worn: 0.2, side: THREE.DoubleSide }));
    o.age = 1;
    fresh(f);
  },
  work(f) {
    const o = f.own;
    o.said = null;
    if (o.next < 4) {
      const k = [0, 2, 1, 3][o.next];
      o.next += 1;
      f.say('peel');
      f.run('peel' + k, 0.75, (p) => {
        o.peeled[k] = p;
        show(f);
      });
      return;
    }
    if (o.end > 0.4) {
      const from = o.end;
      const to = Math.max(0.36, from - 0.16);
      f.say('bite');
      f.run('bite', 0.18, (p) => { o.end = lerp(from, to, p); bend(o.meat.geometry, flesh(o.end), 24, 30); if (o.end < 0.4) o.end = 0.36; });
      f.state.eaten = true;
      return;
    }
    f.say('flop');
    f.run('flop', 0.8, (p) => { o.peeled = o.peeled.map((_, k) => 1 + 0.16 * Math.sin(p * TAU * 2 + k) * (1 - p)); show(f); }, { ease: (p) => p });
  },
  sonic(f) {
    const o = f.own;
    ages(f, (o.age + 1) % AGES.length);
    o.said = AGES[o.age].says;
    f.say('ripens');
  },
  taken(f) { f.own.said = null; },
  // Put down, it is another banana altogether.
  lain(f) {
    ages(f, 1);
    fresh(f);
  },
  sound: {
    peel: (s) => s.noise({ band: 900, to: 2600, q: 1.6, for: 0.5, loud: 0.35, rise: 0.12 }).tick({ at: 0.03, loud: 0.2, pitch: 900 }),
    bite: (s) => s.noise({ band: 700, q: 1.2, for: 0.12, loud: 0.5, rise: 0.02 }).noise({ band: 420, q: 2, at: 0.25, for: 0.1, loud: 0.3 }).noise({ band: 460, q: 2, at: 0.48, for: 0.1, loud: 0.26 }),
    flop: (s) => s.thud({ loud: 0.3, pitch: 190 }).thud({ at: 0.2, loud: 0.2, pitch: 170 }),
    ripens: (s) => s.tone({ pitch: 1900, to: 2300, for: 0.5, loud: 0.2, warble: [26, 180] }),
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.36, y - s * 0.12], [x - s * 0.2, y + s * 0.16], [x + s * 0.12, y + s * 0.2], [x + s * 0.36, y - s * 0.06], [x + s * 0.42, y - s * 0.16]]);
    h.curve([[x - s * 0.36, y - s * 0.12], [x - s * 0.14, y + s * 0.02], [x + s * 0.12, y + s * 0.03], [x + s * 0.32, y - s * 0.1], [x + s * 0.4, y - s * 0.19]]);
    h.curve([[x - s * 0.3, y - s * 0.02], [x - s * 0.1, y + s * 0.1], [x + s * 0.14, y + s * 0.11], [x + s * 0.34, y - s * 0.07]], 0.9);
    h.dot(x - s * 0.36, y - s * 0.12, s * 0.018);
    h.shade(x - s * 0.1, y + s * 0.08, s * 0.24, s * 0.1, 4);
  },
};
