// A heavy envelope of dark blue paper, sealed in red wax with a circle of script. First click: the seal
// cracks, the flap swings back and a cream card slides out to lean on it, saying where something still
// unfound is. Second: the card turns over, and there is a map with a small cross. Third: the card goes
// home, the flap comes down and the wax melts whole. The number on the paper is another each time.
import { THREE, mat, cut, shape, roundRect, put, group, shade, halo, clockwork, sounds, canvasTex, cloud, hash, mix, ease, bump, back, clamp, TAU } from './craft.js';

const [W, H] = [0.15, 0.104];                       // the envelope
const [CW, CH] = [0.134, 0.088];                    // the card
const FLAP = 0.062;
const LEAN = 0.95;                                  // how far card and flap lean back
const HAND = '"Snell Roundhand", "Apple Chancery", cursive';

// An outline with the feathery edge of paper made by hand.
function deckled(corners) {
  const points = [];
  corners.forEach(([x, y], k) => {
    const [u, v] = corners[(k + 1) % corners.length];
    const n = Math.max(2, Math.round(Math.hypot(u - x, v - y) / 0.004));
    for (let i = 0; i < n; i += 1) {
      const s = i ? 0.001 : 0;
      points.push([mix(x, u, i / n) + (hash(k * 31 + i * 3.7) - 0.5) * s, mix(y, v, i / n) + (hash(k * 17 + i * 5.3) - 0.5) * s]);
    }
  });
  return shape(points);
}
// A picture laid over a flat piece by where its points lie.
function spread(g) {
  const [p, uv] = [g.attributes.position, g.attributes.uv];
  for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / W + 0.5, p.getY(i) / H + 0.5);
  return g;
}

export default {
  id: 'blueletter',
  area: 'bedroom',
  place: 'half under the pillow end of the coverlet',
  line: 'Dark blue, sealed, and addressed to you',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    let [step, glow] = [0, 0];
    shade(g, W * 0.52, H * 0.54, 0.7);
    const flat = group(g, [0, 0.0004, 0], [-Math.PI / 2, 0, 0]);   // x along it, y up it, z off the table

    // The paper: fibres in the blue, and a number in white ink on the pocket.
    let pen = null;
    const weave = (p, w, h) => {
      p.fillStyle = '#1D3C74'; p.fillRect(0, 0, w, h);
      cloud(p, w, h, 40, 'rgba(120,160,220,', 0.1, 3);
      for (let k = 0; k < 400; k += 1) {
        const [x, y, a] = [hash(k * 1.7) * w, hash(k * 3.3) * h, hash(k * 5.9) * TAU];
        p.strokeStyle = 'rgba(170,200,245,' + 0.16 * hash(k * 2.3) + ')';
        p.beginPath(); p.moveTo(x, y); p.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); p.stroke();
      }
    };
    const blue = canvasTex(512, 354, (p, w, h) => { pen = p; weave(p, w, h); });
    const number = () => {
      weave(pen, 512, 354);
      pen.fillStyle = '#E6EAF2'; pen.font = 'italic 46px ' + HAND; pen.textAlign = 'right';
      pen.fillText('No. ' + (1 + Math.floor(Math.random() * 12)), 478, 322);
      blue.needsUpdate = true;
    };
    number();
    const paper = mat('#FFFFFF', { rough: 0.8, map: blue, side: THREE.DoubleSide, shine: 1.3 });
    const plain = mat('#FFFFFF', { rough: 0.85, map: canvasTex(256, 256, weave), side: THREE.DoubleSide, shine: 1.3 });
    const [x, y] = [W / 2, H / 2];
    const sheetOf = (parent, corners, m, z) => put(parent, spread(cut(deckled(corners), 0.0007, 0.0002)), m, [0, 0, z]);
    sheetOf(flat, [[-x, -y], [x, -y], [x, y], [-x, y]], plain, 0);
    sheetOf(flat, [[-x, -y], [x, -y], [x, y - 0.001], [0.012, -0.004], [-0.012, -0.004], [-x, y - 0.001]], paper, 0.0022);
    const flap = group(flat, [0, y, 0.0031]);
    sheetOf(flap, [[-x, 0], [-0.009, -FLAP], [0.009, -FLAP], [x, 0]], plain, 0);

    // The wax, broken across the middle: half stays on the flap.
    const stamp = canvasTex(256, 256, (p, w) => {
      p.fillStyle = '#A81F22'; p.fillRect(0, 0, w, w);
      const loop = (cx, cy, r, wide) => { for (const [d, ink] of [[1.6, '#F08070'], [0, '#5A0A10']]) { p.strokeStyle = ink; p.lineWidth = wide; p.beginPath(); p.arc(cx + d, cy + d, r, 0, TAU); p.stroke(); } };
      for (const l of [[128, 128, 108, 5], [128, 128, 94, 2.5], [108, 116, 44, 4], [162, 150, 30, 3.5], [150, 84, 16, 3], [98, 176, 13, 3], [108, 116, 18, 3]]) loop(...l);
    });
    const wax = mat('#B02226', { rough: 0.3, side: THREE.DoubleSide, glow: '#FF5A20', power: 0 });
    const face = mat('#FFFFFF', { rough: 0.32, map: stamp });
    const rim = [[0.0098, 0.0016], [0.0103, 0.0025], [0.0113, 0.0028], [0.0123, 0.002], [0.0125, 0.0008], [0.0122, 0]].map(([r, h]) => new THREE.Vector2(r, h));
    const half = (parent, at, from) => {
      const s = group(parent, at);
      put(s, new THREE.LatheGeometry(rim, 24, from + Math.PI / 2, Math.PI).rotateX(Math.PI / 2), wax);
      put(s, new THREE.CircleGeometry(0.0101, 24, from, Math.PI), face, [0, 0, 0.0017]);
      return s;
    };
    const SEAL = -FLAP + 0.004;
    const upper = half(flap, [0, SEAL, 0.0007], 0);
    const lower = half(flat, [0, y + SEAL, 0.0038], Math.PI);
    const warm = halo(flat, '#FF7A38', 0.06, [0, y + SEAL, 0.008], 0);

    // The card: a line in a fine hand on one side, a map on the other.
    let ink = null;
    const cream = (p, w, h) => { p.fillStyle = '#F3E9D2'; p.fillRect(0, 0, w, h); cloud(p, w, h, 30, 'rgba(150,110,50,', 0.08, 6); p.strokeStyle = '#2B4A86'; p.lineWidth = 2; p.strokeRect(18, 18, w - 36, h - 36); };
    const words = canvasTex(640, 420, (p, w, h) => { ink = p; cream(p, w, h); });
    const write = (said) => {
      cream(ink, 640, 420);
      const lines = [''];
      for (const word of String(said).split(' ')) { const last = lines.at(-1); if (last && (last + ' ' + word).length > 21) lines.push(word); else lines[lines.length - 1] = (last + ' ' + word).trim(); }
      const size = Math.min(58, 250 / lines.length);
      ink.fillStyle = '#1B2C58'; ink.textAlign = 'center'; ink.font = 'italic ' + size + 'px ' + HAND;
      lines.forEach((l, k) => ink.fillText(l, 320, 222 + (k - (lines.length - 1) / 2) * size * 1.25));
      words.needsUpdate = true;
    };
    const chart = canvasTex(640, 420, (p, w, h) => {
      cream(p, w, h);
      p.strokeStyle = '#1B2C58'; p.lineWidth = 4;
      p.beginPath(); p.moveTo(70, 340); p.lineTo(70, 80); p.lineTo(380, 80); p.moveTo(450, 80); p.lineTo(570, 80); p.lineTo(570, 230); p.stroke();
      p.lineWidth = 2;
      for (let k = 0; k < 7; k += 1) p.strokeRect(84, 100 + k * 34, 34, 28);
      for (const r of [62, 50, 14]) { p.beginPath(); p.arc(270, 225, r, 0, TAU); p.stroke(); }
      p.strokeStyle = '#B3262A'; p.lineWidth = 7;
      p.beginPath(); p.moveTo(482, 288); p.lineTo(512, 318); p.moveTo(512, 288); p.lineTo(482, 318); p.stroke();
      p.fillStyle = '#1B2C58'; p.font = 'italic 32px ' + HAND; p.textAlign = 'center'; p.fillText('Not to scale. Nothing here is', 330, 380);
    });
    const card = group(flat, [0, -0.003, 0.0012]);
    const leaf = group(card);
    put(leaf, cut(roundRect(CW, CH, 0.002), 0.0007, 0.0002), mat('#F3E9D2', { rough: 0.8 }), [0, 0, -0.00035]);
    put(leaf, new THREE.PlaneGeometry(CW - 0.002, CH - 0.002), mat('#FFFFFF', { rough: 0.8, map: words }), [0, 0, 0.0005]);
    put(leaf, new THREE.PlaneGeometry(CW - 0.002, CH - 0.002), mat('#FFFFFF', { rough: 0.8, map: chart }), [0, 0, -0.0005], [0, Math.PI, 0]);

    // Drawn up out of the pocket first, then leant on the flap.
    const slide = (p) => {
      const [a, b] = [ease(clamp(p / 0.6)), ease(clamp((p - 0.5) / 0.5))];
      card.position.set(0, mix(mix(-0.003, 0.092, a), y + Math.cos(LEAN) * CH / 2 - 0.004, b), mix(mix(0.0012, 0.012, a), Math.sin(LEAN) * CH / 2 + 0.006, b) + 0.012 * bump(b));
      card.rotation.x = LEAN * b;
    };
    const lift = (p) => { flap.rotation.x = -(Math.PI - LEAN) * p; };
    return {
      group: g,
      line: () => ['Dark blue, sealed, and addressed to you', 'There is something on the other side', 'Read it, then put it back as it was'][step],
      click(part, ctx) {
        if (play.busy) return;
        if (step === 0) {
          write(ctx?.hint?.() ?? 'The library. The round room. Bring a light');
          sounds.click(0.12, 0.08, 1800); sounds.air(900, { at: 0.35, to: 2200, len: 0.4, level: 0.035 });
          sounds.air(1500, { at: 0.95, to: 3400, len: 0.7, level: 0.03, attack: 0.2 });
          play.go(0.3, (p) => { upper.position.x = lower.position.x = 0.0006 * Math.sin(p * 22) * (1 - p); });
          play.go(0.8, (p) => lift(back(p)), 0.28);
          play.go(1.3, slide, 0.9);
        } else if (step === 1) {
          sounds.air(1200, { to: 3000, len: 0.35, level: 0.04, attack: 0.1 }); sounds.click(0.85, 0.03, 1500);
          const from = card.position.clone();
          play.go(0.95, (p) => {
            leaf.rotation.y = Math.PI * ease(p);
            const k = 0.07 * bump(p);
            card.position.set(from.x, from.y - Math.sin(LEAN) * k, from.z + Math.cos(LEAN) * k);
          });
        } else {
          sounds.air(3200, { to: 1100, len: 0.9, level: 0.03, attack: 0.2 }); sounds.thud(1.85, 0.05, 160);
          sounds.air(500, { at: 1.95, to: 240, len: 0.9, level: 0.04, attack: 0.3 });
          play.go(1.2, (p) => slide(1 - p));
          play.at(1.22, () => { leaf.rotation.y = 0; });
          play.go(0.65, (p) => lift(1 - ease(p)), 1.22);
          play.go(1.2, (p) => { glow = bump(p); const k = 1 + 0.1 * glow; upper.scale.set(k, k, 1 - 0.35 * glow); lower.scale.copy(upper.scale); }, 1.9);
          play.at(3.12, number);
        }
        step = (step + 1) % 3;
      },
      frame(t) {
        play.tick(t);
        wax.emissiveIntensity = glow * 0.7;
        warm.material.opacity = glow * 0.5;
      },
    };
  },
};
