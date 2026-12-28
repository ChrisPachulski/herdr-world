// The fob watch a Time Lord hides in: a silver hunter case, engraved in circular Gallifreyan, worn smooth
// where a thumb goes; a crown that presses to spring the lid and turns to wind it; under glass a dial of
// script that moves, and hands that run backwards when they feel like it; behind, a second lid over the
// movement. What rises from it is different each time it is opened, and once it is only a watch.
import { THREE, canvasTex } from '../../../../storyboard/rig.js';
import { ZERO } from '../plan.js';
import { MM, TAU, burn, clamp, hash, heightTex, weld, rope, script, slab, turned } from './kit.js';

const R = 25 * MM;                                  // half the case across
const HINGE = [-25.7 * MM, 9.2 * MM];               // the lid's hinge: across and up
const BEHIND = [-25.7 * MM, 4.1 * MM];              // the back's
const OPEN = 2.2;                                   // how far each swings
const LINKS = 34;                                   // of its chain
const LINK = 5.3 * MM;                              // from one to the next
const BOW = [0, 6.6 * MM, -41 * MM];                // where the chain starts
const GOLD = '#FFC452';

// What is in it, by turns.
const WITHIN = ['voices', 'knocks', 'watch', 'home', 'name'];
const SAYS = {
  voices: 'It is whispering. It knows your name',
  knocks: 'Four knocks. Then four more',
  watch: 'Only a watch. It even has the right time',
  home: 'A burnt orange sky, from memory',
  name: (f) => (f.waiting ? `It says ${f.waiting} is waiting for you` : 'A name, and it will not say whose'),
};

///////////////
// Its drawing
///////////////

const about = (count, act) => { for (let k = 0; k < count; k += 1) act((k / count) * TAU, k); };
// The wheel and its satellites are cut across the dome. Leave the rolled lip plain.
function lidCut(pen, w, relief) {
  pen.save();
  pen.translate(w / 2, w / 2);
  pen.scale(w / 1000, w / 1000);
  pen.rotate(-0.91);
  if (!relief) {
    const silver = pen.createLinearGradient(-430, -90, 440, 20);
    silver.addColorStop(0, '#74828B');
    silver.addColorStop(0.42, '#91A0AB');
    silver.addColorStop(0.82, '#CEDCEA');
    silver.addColorStop(1, '#F0F6FD');
    pen.fillStyle = silver;
    pen.fillRect(-720, -720, 1440, 1440);
  }
  pen.strokeStyle = relief ? '#3C3C3C' : '#556774';
  pen.fillStyle = relief ? '#181818' : '#3A4C57';
  pen.lineCap = 'round';
  const ring = (x, y, r, width = 5, start = 0, end = TAU) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(x, y, r, start, end);
    pen.stroke();
  };
  const line = (x, y, endX, endY, width = 4) => {
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(endX, endY);
    pen.stroke();
  };
  const eye = (x, y, r) => {
    ring(x, y, r, 4);
    pen.beginPath();
    pen.arc(x, y, r * 0.38, 0, TAU);
    pen.fill();
  };
  ring(0, 0, 452, 6);
  pen.clip();
  for (const [x, y, r] of [[-114, -170, 207], [230, -125, 175], [103, 106, 113], [218, 237, 132]]) {
    ring(x, y, r, 6);
    ring(x, y, r - 13, 3);
    ring(x, y, r - 34, 4, -1.2, 3.9);
  }
  ring(-114, -170, 155, 4);
  ring(-114, -170, 122, 6, 1.5, 6.1);
  ring(94, 50, 249, 4, 3.3, 6.5);
  ring(0, 0, 412, 3, 0.6, 3.75);
  ring(279, 51, 99, 4, 1, 5.8);
  ring(203, -15, 62, 5);
  ring(94, -99, 79, 5);
  ring(145, 62, 134, 4, 0.04, 3.22);

  // Small, uneven groups of letters follow the larger arcs.
  for (const [cx, cy, radius, start, end, count] of [
    [0, 0, 408, 1.88, 3.67, 17], [0, 0, 412, -1.37, 0.48, 14],
    [-114, -170, 139, 2.9, 5.8, 9], [230, -125, 117, -1.9, 1.8, 8],
    [279, 51, 76, -0.4, 2.3, 5], [103, 106, 68, -0.8, 2.6, 6], [218, 237, 74, 0, 5.8, 8],
  ]) {
    for (let i = 0; i < count; i += 1) {
      const a = start + (end - start) * i / (count - 1);
      const r = 10 + hash(i + radius) * 14;
      const x = cx + radius * Math.cos(a), y = cy + radius * Math.sin(a);
      ring(x, y, r, 4, a - 1.7, a + 3.5);
      if (i % 3) eye(x, y, r * 0.48);
      else line(x, y, x - 2 * r * Math.cos(a), y - 2 * r * Math.sin(a));
    }
  }
  for (const chord of [
    [-411, -207, 147, -133], [-301, -366, 367, 216], [-123, -432, 172, 386],
    [-325, 36, 425, 141], [-246, 318, 86, -354], [7, -27, 395, -113],
    [121, 430, 382, -287], [192, 313, 405, -84], [-45, -397, 421, 86],
  ]) line(...chord);
  for (const p of [[-169, -153, 19], [-90, -171, 11], [180, -172, 15], [234, 22, 23], [310, 94, 10], [145, 294, 14]]) eye(...p);

  // Two interlocked stars with a pierced hub.
  ring(7, -27, 127, 8);
  ring(7, -27, 115, 3);
  about(12, (a, k) => {
    const x = 7 + 125 * Math.cos(a), y = -27 + 125 * Math.sin(a);
    const b = a + TAU * 4 / 12;
    line(x, y, 7 + 125 * Math.cos(b), -27 + 125 * Math.sin(b), k % 2 ? 4 : 3);
    if (!(k % 2)) eye(x, y, 9);
  });
  ring(7, -27, 52);
  eye(7, -27, 25);
  pen.restore();
}
// The back: barleycorn engine turning and a worn shield with a figure of two loops in it.
function backCut(pen, w) {
  const c = w / 2;
  pen.lineWidth = 0.0022 * w;
  for (let k = 0; k < 44; k += 1) {
    pen.strokeStyle = k % 2 ? '#5C5C5C' : '#9E9E9E';
    const r = 0.13 + (k / 44) * 0.31;
    pen.beginPath();
    for (let i = 0; i <= 288; i += 1) {
      const a = (i / 288) * TAU;
      const rr = (r + 0.0035 * Math.sin(a * 36 + k * Math.PI)) * w;
      pen.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr);
    }
    pen.stroke();
  }
  pen.strokeStyle = '#262626';
  pen.lineWidth = 0.007 * w;
  for (const r of [0.125, 0.455]) { pen.beginPath(); pen.arc(c, c, r * w, 0, TAU); pen.stroke(); }
  pen.fillStyle = '#7A7A7A';
  pen.beginPath();
  pen.arc(c, c, 0.12 * w, 0, TAU);
  pen.fill();
  pen.strokeStyle = '#242424';
  pen.lineWidth = 0.009 * w;
  pen.beginPath();
  for (let i = 0; i <= 80; i += 1) {
    const a = (i / 80) * TAU;
    pen.lineTo(c + 0.085 * w * Math.sin(a), c + 0.042 * w * Math.sin(2 * a));
  }
  pen.stroke();
}

///////////////
// Making it
///////////////

const wheel = (r, teeth, thick) => weld([
  [turned([[r * 0.7, 0], [r * 0.9, 0, 1], [r * 0.9, thick, 1], [r * 0.7, thick, 1], [r * 0.7, 0, 1]].map(([x, y, h]) => [x * MM, y * MM, h]), { sides: 36 })],
  ...Array.from({ length: teeth }, (_, k) => [slab(r * 0.13 * MM, r * 0.2 * MM, thick * 0.9 * MM, { round: r * 0.02 * MM, edge: 0, steps: 1 }).rotateX(-Math.PI / 2), [Math.sin((k / teeth) * TAU) * r * 0.95 * MM, (thick / 2) * MM, Math.cos((k / teeth) * TAU) * r * 0.95 * MM], [0, (k / teeth) * TAU, 0]]),
  ...[0, 1, 2, 3].map((k) => [new THREE.BoxGeometry(r * 0.12 * MM, thick * 0.7 * MM, r * 1.5 * MM), [0, (thick / 2) * MM, 0], [0, (k * Math.PI) / 4, 0]]).slice(0, 2),
  [new THREE.CylinderGeometry(r * 0.18 * MM, r * 0.18 * MM, thick * 1.5 * MM, 16), [0, (thick / 2) * MM, 0]],
]);

function make(f) {
  const silver = f.finish({ ink: '#CBD8E4', rough: 0.22, metal: 0.93, worn: 0.21, dirt: '#28374A' });
  const rubbed = f.finish({ ink: '#E6EEF9', rough: 0.12, metal: 0.97, worn: 0.11, dirt: '#293646' });
  const engraved = f.finish({
    map: canvasTex(1024, 1024, (pen, w) => lidCut(pen, w, false)),
    height: heightTex(1024, 1024, (pen, w) => lidCut(pen, w, true)),
    deep: 0.00039, rough: 0.21, metal: 0.9, worn: 0.23, dirt: '#273341',
  });
  const turnedBack = f.finish({ ink: '#C4D2DE', rough: 0.24, metal: 0.93, worn: 0.42, dirt: '#233146', height: heightTex(1024, 1024, backCut), deep: 0.0004 });
  const gold = f.finish({ ink: '#F2C264', rough: 0.2, metal: 1, worn: 0.12 });
  const blued = f.finish({ ink: '#2A3FA8', rough: 0.2, metal: 1, worn: 0.1 });
  const ruby = f.finish({ ink: '#A80C28', rough: 0.08, coat: 1, worn: 0, glow: '#FF1038', bright: 0.12 });
  const mm = (rows) => rows.map(([r, y, h]) => [r * MM, y * MM, h]);

  // A smooth band with a polished shoulder at each seam.
  f.put(turned(mm([[21.8, 4.2], [24.5, 4.2, 1], [25.05, 4.9], [25.25, 6.6], [25.05, 8.3], [24.5, 9, 1], [21.6, 9, 1], [21.2, 8.3, 1], [21.2, 8.1]]), { sides: 96 }), silver);

  // The pendant: its neck, the crown and the bow the chain hangs from.
  f.put(turned(mm([[3.4, -26.4], [3.0, -27.5], [2.5, -28.6], [2.5, -29.6, 1]]).map(([r, y, h]) => [r, -y, h]).map(([r, y, h]) => [r, y, h]), { sides: 28 }).rotateX(-Math.PI / 2), silver, [0, 6.6 * MM, 0]);
  const crown = new THREE.Group();
  crown.position.set(0, 6.6 * MM, -29.6 * MM);
  f.body.add(crown);
  f.part('crown', crown, 0.003);
  f.put(turned(mm([[0, 0], [3.1, 0, 1], [3.9, 0.5, 1], [4.1, 1.4], [4.1, 3.2], [3.7, 4.2, 1], [2.4, 5.0], [0, 5.3]]), { sides: 96, wave: (a, i) => (i >= 2 && i <= 5 ? 1 + 0.035 * Math.sin(a * 24) : 1) }).rotateX(-Math.PI / 2), rubbed, [0, 0, 0], [0, 0, 0], crown);
  const loop = Array.from({ length: 19 }, (_, k) => {
    const a = -2.62 + (k / 18) * 5.24;
    return [Math.sin(a) * 8.2 * MM, 6.6 * MM, (-33.4 - Math.cos(a) * 7.6) * MM];
  });
  f.put(rope([[-2.4 * MM, 6.6 * MM, -27.6 * MM], ...loop, [2.4 * MM, 6.6 * MM, -27.6 * MM]], (u) => (0.95 + 0.25 * Math.sin(u * Math.PI)) * MM, { segs: 60, sides: 12 }), silver);

  // The dial: midnight enamel under an engine-turned ring of the twelve hours in the old numerals, three
  // rings of gold script over it that turn each at its own pace, and blued hands.
  const enamel = canvasTex(1024, 1024, (pen, w) => {
    const c = w / 2;
    const deep = pen.createRadialGradient(c, c, 0, c, c, c);
    for (const [at, ink] of [[0, '#1C2450'], [0.55, '#0E1434'], [0.74, '#0A0E26'], [0.75, '#9C958A'], [0.985, '#B4AC9C'], [1, '#5A5244']]) deep.addColorStop(at, ink);
    pen.fillStyle = deep;
    pen.fillRect(0, 0, w, w);
    pen.strokeStyle = 'rgba(120,140,220,0.16)';
    pen.lineWidth = 1;
    about(120, (a) => { pen.beginPath(); pen.moveTo(c + Math.cos(a) * 40, c + Math.sin(a) * 40); pen.lineTo(c + Math.cos(a + 0.5) * 380, c + Math.sin(a + 0.5) * 380); pen.stroke(); });
    pen.strokeStyle = '#1A1A2A';
    about(60, (a, k) => { pen.lineWidth = k % 5 ? 2 : 6; pen.beginPath(); pen.moveTo(c + Math.cos(a) * 492, c + Math.sin(a) * 492); pen.lineTo(c + Math.cos(a) * (k % 5 ? 480 : 474), c + Math.sin(a) * (k % 5 ? 480 : 474)); pen.stroke(); });
    about(12, (a, k) => script(pen, c + Math.sin(a) * 430, c - Math.cos(a) * 430, 36, k + 40, { ink: '#14142A', weight: 2.6, words: 2 + (k % 3) }));
    pen.strokeStyle = '#8A7A50';
    pen.lineWidth = 5;
    pen.beginPath();
    pen.arc(c, c, 385, 0, TAU);
    pen.stroke();
  });
  const face = f.finish({ map: enamel, rough: 0.35, coat: 1, worn: 0.06 });
  const dial = new THREE.Group();
  dial.position.y = 8.1 * MM;
  f.body.add(dial);
  f.part('dial', dial);
  f.put(new THREE.CircleGeometry(21.4 * MM, 64).rotateX(-Math.PI / 2), face, [0, 0, 0], [0, 0, 0], dial);
  const layer = (r, y, draw) => {
    const drawn = canvasTex(512, 512, (pen, w) => { pen.clearRect?.(0, 0, w, w); draw(pen, w); });
    const m = f.finish({ map: drawn, clear: true, ink: '#F0C060', rough: 0.3, metal: 0.9, worn: 0, glowMap: drawn, glow: '#000000' });
    return f.put(new THREE.CircleGeometry(r * MM, 48).rotateX(-Math.PI / 2), m, [0, y * MM, 0], [0, 0, 0], dial);
  };
  const rings = [
    layer(15.6, 0.12, (pen, w) => {
      pen.strokeStyle = '#FFFFFF';
      pen.lineWidth = 3;
      for (const r of [0.485, 0.455]) { pen.beginPath(); pen.arc(w / 2, w / 2, r * w, 0.3, 5.9); pen.stroke(); }
      about(9, (a, k) => script(pen, w / 2 + Math.cos(a) * w * 0.4, w / 2 + Math.sin(a) * w * 0.4, w * 0.062, k + 3, { ink: '#FFFFFF', weight: 2.2, words: 3 }));
    }),
    layer(10.6, 0.26, (pen, w) => script(pen, w / 2, w / 2, w * 0.47, 12, { ink: '#FFFFFF', weight: 1.5, words: 6 })),
    layer(5.4, 0.4, (pen, w) => script(pen, w / 2, w / 2, w * 0.46, 23, { ink: '#FFFFFF', weight: 2, words: 4 })),
  ];
  const hand = (long, wide, y) => {
    const shape = new THREE.Shape();
    shape.moveTo(-wide * 0.22, 2.6).lineTo(-wide * 0.2, -long * 0.55).quadraticCurveTo(-wide, -long * 0.68, -wide * 0.16, -long * 0.82).lineTo(0, -long).lineTo(wide * 0.16, -long * 0.82).quadraticCurveTo(wide, -long * 0.68, wide * 0.2, -long * 0.55).lineTo(wide * 0.22, 2.6).closePath();
    return f.put(new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 10 }).scale(MM, MM, MM).rotateX(Math.PI / 2), blued, [0, y * MM, 0], [0, 0, 0], dial);
  };
  const hour = hand(10.8, 1.9, 0.75);
  const minute = hand(16.6, 1.5, 1.05);
  f.put(turned(mm([[0, 0], [1.3, 0, 1], [1.3, 0.9], [0.8, 1.4], [0, 1.5]]), { sides: 24 }), gold, [0, 0, 0], [0, 0, 0], dial);
  f.put(turned(mm([[21.5, 9.0], [21.4, 9.5], [16, 10.25], [8, 10.65], [0, 10.75]]), { sides: 56 }), f.finish({ glass: true, ink: '#DCE8FF', alpha: 0.03, rough: 0.03, worn: 0.05 })).userData.unpointed = true;

  // The lid on its hinge, engraved without and, within, written round in a hand that burns when it is open.
  const lid = new THREE.Group();
  lid.position.set(HINGE[0], HINGE[1], 0);
  f.body.add(lid);
  f.part('lid', lid);
  const shell = { sides: 72 };
  const lidCentre = [-HINGE[0], 0, 0];
  f.put(turned(mm([[23.2, 0.15], [24.6, 0.05, 1], [25.1, 0.45], [25.15, 1.05], [24.7, 1.65], [23.9, 2.1], [23.1, 2.3], [22.55, 2.22, 1], [22.4, 2.1]]), shell), rubbed, lidCentre, [0, 0, 0], lid);
  f.put(turned(mm([[22.4, 2.1], [22.15, 2.33], [20, 2.76], [16, 3.36], [12, 3.79], [8, 4.07], [4, 4.23], [0, 4.28]]), shell), engraved, lidCentre, [0, 0, 0], lid);
  const words = canvasTex(1024, 1024, (pen, w) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, w, w);
    pen.translate(w, 0);
    pen.scale(-1, 1);
    script(pen, w / 2, w / 2, w * 0.4, 8, { ink: '#FFFFFF', weight: 1.3, words: 7 });
    about(28, (a, k) => script(pen, w / 2 + Math.cos(a) * w * 0.44, w / 2 + Math.sin(a) * w * 0.44, w * 0.017, k, { ink: '#FFFFFF', weight: 4, words: 2, rim: true }));
  });
  const inside = f.finish({ ink: '#EFE2C4', rough: 0.16, metal: 1, worn: 0.25, height: words, deep: -0.00022, glowMap: words, glow: '#000000' });
  f.put(turned(mm([[0, 3.2], [14, 2.75], [21.4, 1.3], [23.2, 0.15]]), shell), inside, [-HINGE[0], 0, 0], [0, 0, 0], lid);
  f.put(slab(5 * MM, 1.1 * MM, 1.6 * MM, { round: 0.5 * MM }).rotateY(Math.PI / 2), rubbed, [-HINGE[0] + 25.3 * MM, 0.5 * MM, 0], [0, 0, 0], lid);

  // Within the back, as a watchmaker leaves them, who mended it and when.
  const scratched = f.finish({ ink: '#E4E1DA', rough: 0.2, metal: 1, worn: 0.45, dirt: '#1E1610', height: heightTex(512, 512, (pen, w) => {
    pen.fillStyle = '#2A2A2A';
    pen.textAlign = 'center';
    pen.font = 'italic 600 34px Georgia, serif';
    ['cleaned  J.S.  1913', 'cleaned  J.S.  1913', 'cleaned  J.S.  1913', 'please stop opening it'].forEach((words, k) => { pen.save(); pen.translate(w / 2 + 8 * Math.sin(k * 2), w * (0.36 + k * 0.1)); pen.rotate(0.05 * Math.sin(k * 3 + 1)); pen.fillText(words, 0, 0); pen.restore(); });
    pen.strokeStyle = '#4A4A4A';
    pen.lineWidth = 2;
    for (const r of [0.47, 0.455]) { pen.beginPath(); pen.arc(w / 2, w / 2, w * r, 0, TAU); pen.stroke(); }
  }), deep: 0.00025 });
  // The back, on a hinge of its own, and the movement under it: three trains of wheels, jewels, and a
  // balance that beats as two hearts do.
  const back = new THREE.Group();
  back.position.set(BEHIND[0], BEHIND[1], 0);
  f.body.add(back);
  f.part('back', back);
  f.put(turned(mm([[0, -4.1], [9, -3.9], [18, -3.0], [23, -1.4], [24.6, -0.4], [24.6, 0, 1], [23.4, 0, 1]]), shell), turnedBack, [-BEHIND[0], 0, 0], [0, 0, 0], back);
  f.put(turned(mm([[23.4, 0], [22.6, -0.7], [17.6, -2.2], [9, -3.1], [0, -3.3]]), shell), scratched, [-BEHIND[0], 0, 0], [0, 0, 0], back);
  f.put(slab(6 * MM, 0.9 * MM, 1.4 * MM, { round: 0.4 * MM }).rotateY(Math.PI / 2), rubbed, [-BEHIND[0] + 25 * MM, -0.4 * MM, 0], [0, 0, 0], back);
  const striped = heightTex(512, 512, (pen, w) => {
    for (let k = -8; k < 24; k += 1) {
      const g = pen.createLinearGradient(k * 34, k * 8, k * 34 + 33, k * 8 + 9);
      g.addColorStop(0, '#707070');
      g.addColorStop(0.5, '#989898');
      g.addColorStop(1, '#707070');
      pen.fillStyle = g;
      pen.save();
      pen.rotate(0.24);
      pen.fillRect(k * 34, -200, 33.4, w * 2);
      pen.restore();
    }
  });
  f.put(new THREE.CircleGeometry(22 * MM, 56).rotateX(Math.PI / 2), f.finish({ ink: '#E8D9AE', rough: 0.3, metal: 0.5, worn: 0.1, height: striped, deep: 0.0006 }), [0, 4.3 * MM, 0]);
  const movement = new THREE.Group();
  f.body.add(movement);
  const works = [[-6.4, 5.6, 8.6, 30, 3.3, 1], [6.4, 8.4, 5.4, 22, 3.0, -1.6], [11.6, -1.2, 5.8, 24, 3.4, 1.48], [1.2, -3.0, 4.0, 18, 2.9, -2.2]].map(([x, z, r, teeth, y, pace]) => {
    const g = f.put(wheel(r, teeth, 0.8), gold, [x * MM, y * MM, z * MM], [0, 0, 0], movement);
    f.put(new THREE.SphereGeometry(0.85 * MM, 16, 10).scale(1, 0.5, 1), ruby, [x * MM, (y - 0.25) * MM, z * MM], [0, 0, 0], movement);
    return { g, pace };
  });
  // Bridges over the wheels' arbors, screwed down with blued screws.
  for (const [x, z, l, w, turn] of [[-9, 13.5, 15, 5.2, 0.5], [12.5, 13, 12, 5, -0.7], [12, -11, 13, 5.4, 0.8]]) {
    f.put(slab(l * MM, w * MM, 1.1 * MM, { round: w * 0.48 * MM, edge: 0.25 * MM, steps: 8 }).rotateX(Math.PI / 2), silver, [x * MM, 3.7 * MM, z * MM], [0, turn, 0], movement);
    for (const k of [-0.36, 0.36]) f.put(turned(mm([[0, -0.6], [0.95, -0.6, 1], [1.05, -0.3, 1], [1.05, 0, 1]]), { sides: 14 }), blued, [(x + Math.cos(turn) * l * k) * MM, 3.0 * MM, (z - Math.sin(turn) * l * k) * MM], [0, k * 7, 0], movement);
  }
  const balance = new THREE.Group();
  balance.position.set(-7.6 * MM, 3.0 * MM, -8.2 * MM);
  movement.add(balance);
  f.put(weld([
    [new THREE.TorusGeometry(6.6 * MM, 0.42 * MM, 8, 36).rotateX(Math.PI / 2)],
    [new THREE.BoxGeometry(13 * MM, 0.4 * MM, 0.8 * MM)],
    ...Array.from({ length: 10 }, (_, k) => [new THREE.CylinderGeometry(0.4 * MM, 0.4 * MM, 1.1 * MM, 10).rotateX(Math.PI / 2), [Math.sin((k / 10) * TAU) * 7.1 * MM, 0, Math.cos((k / 10) * TAU) * 7.1 * MM], [0, (k / 10) * TAU, 0]]),
  ]), gold, [0, 0, 0], [0, 0, 0], balance);
  f.put(rope(Array.from({ length: 60 }, (_, k) => [Math.cos(k * 0.52) * (0.8 + k * 0.062) * MM, 0.3 * MM, Math.sin(k * 0.52) * (0.8 + k * 0.062) * MM]), 0.09 * MM, { segs: 100, sides: 3 }), blued, [-7.6 * MM, 3.0 * MM, -8.2 * MM], [0, 0, 0], movement);
  f.put(new THREE.SphereGeometry(1.0 * MM, 16, 10).scale(1, 0.5, 1), ruby, [-7.6 * MM, 2.5 * MM, -8.2 * MM], [0, 0, 0], movement);
  const heart = f.halo(GOLD, 0.03);
  heart.position.set(-7.6 * MM, 2.2 * MM, -8.2 * MM);
  f.body.add(heart);

  // The hinges' knuckles, the case's and the lids' by turns.
  const knuckle = (z, wide) => [turned(mm([[0, 0], [1.05, 0, 1], [1.05, wide, 1], [0, wide]]), { sides: 16 }).rotateX(Math.PI / 2), [0, 0, z * MM]];
  f.put(weld([knuckle(-5.4, 2.1), knuckle(-1.1, 2.2), knuckle(3.3, 2.1)]), silver, [HINGE[0], HINGE[1], 0]);
  f.put(weld([knuckle(-3.2, 2.0), knuckle(1.2, 2.0)]), silver, [0, 0, 0], [0, 0, 0], lid);
  f.put(weld([knuckle(-5.4, 2.1), knuckle(-1.1, 2.2), knuckle(3.3, 2.1)]), silver, [BEHIND[0], BEHIND[1], 0]);
  f.put(weld([knuckle(-3.2, 2.0), knuckle(1.2, 2.0)]), silver, [0, 0, 0], [0, 0, 0], back);

  // The chain, link through link, and the bar on its end.
  const long = 3.4 * MM, wide = 1.55 * MM;
  const link = rope(Array.from({ length: 14 }, (_, k) => {
    const a = (k / 14) * TAU;
    return [Math.cos(a) * wide, 0, Math.sign(Math.sin(a)) * (long - wide) * Math.min(1, Math.abs(Math.sin(a)) * 3) + Math.sin(a) * wide];
  }), 0.52 * MM, { segs: 14, sides: 5, closed: true });
  const chain = new THREE.InstancedMesh(link, silver, LINKS);
  chain.frustumCulled = false;
  f.body.add(chain);
  f.part('chain', chain);
  const bar = new THREE.Group();
  f.body.add(bar);
  f.put(weld([
    [turned(mm([[0, -11.6], [1.3, -11.2], [1.6, -10.2], [1.0, -9.2, 1], [0.95, -4], [1.25, 0], [0.95, 4], [1.0, 9.2, 1], [1.6, 10.2], [1.3, 11.2], [0, 11.6]]), { sides: 18 }).rotateZ(Math.PI / 2)],
    [new THREE.TorusGeometry(1.7 * MM, 0.42 * MM, 8, 18).rotateY(Math.PI / 2), [0, 0, -2.4 * MM]],
  ]), silver, [0, 0, 0], [0, 0, 0], bar);

  const light = f.halo(GOLD, 0.09);
  light.position.set(0, 11 * MM, 0);
  f.body.add(light);
  const seam = f.halo(GOLD, 0.02);
  seam.position.set(R, 9.4 * MM, 0.006);
  f.body.add(seam);
  const rising = f.motes({ count: 130, color: '#FFD27A', size: 0.0011, spread: 0.012, to: ringShape() });
  rising.position.set(0, 11 * MM, 0);
  f.body.add(rising);

  Object.assign(f, { movement, lid, back, crown, dial, rings, hourHand: hour, minuteHand: minute, works, balance, heart, light, seam, rising, inside, chain, bar, open: 0, behind: 0, glow: 0, pulse: 0, beat: 0, angle: 0, pace: 1, wound: 0, wind: 0, turn: 0, press: 0 });
  Object.assign(f.state, { opened: 0, within: null });
  hang(f);
  dress(f);
}

// Shapes the light can gather into over the dial: a ring of script, and a city under a glass dome.
function ringShape() {
  const list = [];
  const ring = (x, y, r, n) => { for (let k = 0; k < n; k += 1) list.push([x + Math.cos((k / n) * TAU) * r, 0.024, y + Math.sin((k / n) * TAU) * r]); };
  ring(0, 0, 0.021, 46);
  about(5, (a, k) => ring(Math.cos(a) * 0.0145, Math.sin(a) * 0.0145, 0.0035 + 0.001 * (k % 3), 12));
  ring(0, 0, 0.005, 14);
  return list;
}
function cityShape() {
  const list = [];
  for (let k = 0; k < 44; k += 1) { const a = (k / 43) * Math.PI; list.push([Math.cos(a) * 0.022, 0.004, -Math.sin(a) * 0.024 + 0.01]); }
  for (const [x, h, w] of [[-0.013, 0.008, 0.003], [-0.008, 0.013, 0.0025], [-0.003, 0.02, 0.003], [0.003, 0.016, 0.0025], [0.008, 0.011, 0.003], [0.013, 0.007, 0.0025]]) {
    for (let k = 0; k < 12; k += 1) list.push([x + (k % 2 ? w : -w) * 0.5 * (1 - k / 14), 0.004, 0.01 - (k / 11) * h]);
  }
  return list;
}

///////////////
// Its chain
///////////////

const a = new THREE.Vector3(), b = new THREE.Vector3(), down = new THREE.Vector3(), side = new THREE.Vector3();
const matrix = new THREE.Matrix4(), turning = new THREE.Quaternion(), along = new THREE.Vector3(0, 0, 1), roll = new THREE.Quaternion();
const ONE = new THREE.Vector3(1, 1, 1);

// How it was let fall: from the bow round in a loose loop on whatever the watch lies on.
function hang(f) {
  const curve = new THREE.CatmullRomCurve3([BOW, [0.004, 0.0022, -0.05], [0.022, 0.0012, -0.062], [0.047, 0.0012, -0.05], [0.05, 0.0012, -0.022], [0.036, 0.0012, -0.004], [0.043, 0.0012, 0.02], [0.062, 0.0012, 0.026], [0.074, 0.0012, 0.008]].map((p) => new THREE.Vector3(...p)));
  const long = curve.getLength();
  f.lying = Array.from({ length: LINKS + 1 }, (_, i) => curve.getPointAt(Math.min(1, (i * LINK) / long)));
  f.links = f.lying.map((p) => p.clone());
  f.before = f.links.map((p) => p.clone());
  drape(f, f.lying);
}
function drape(f, points) {
  for (let i = 0; i < LINKS; i += 1) {
    a.copy(points[i + 1]).sub(points[i]);
    const l = a.length() || 1;
    turning.setFromUnitVectors(along, a.multiplyScalar(1 / l));
    // Each link lies across the last; those lying down all lean over, as links do.
    roll.setFromAxisAngle(along, (i % 2 ? Math.PI / 2 : 0) + 0.5 * (1 - f.k) * (i % 2 ? -1 : 1) + 0.12 * Math.sin(i * 2.3));
    matrix.compose(b.copy(points[i]).lerp(points[i + 1], 0.5), turning.multiply(roll), ONE);
    f.chain.setMatrixAt(i, matrix);
  }
  f.chain.instanceMatrix.needsUpdate = true;
  a.copy(points[LINKS]).sub(points[LINKS - 1]).normalize();
  f.bar.position.copy(points[LINKS]).addScaledVector(a, 2.6 * MM);
  f.bar.quaternion.setFromUnitVectors(along, a);
}
// Held, it hangs from the bow in the ship's own down, slides round the edge of the case and swings.
function sway(f, dt) {
  const k = clamp(f.k * 1.5);
  if (k <= 0) {
    if (!f.laid) drape(f, f.lying);
    f.laid = true;
    return;
  }
  const back = f.body.matrixWorld.clone().invert();
  if (f.laid) {
    f.links.forEach((p, i) => p.copy(f.lying[i]).applyMatrix4(f.body.matrixWorld));
    f.before.forEach((p, i) => p.copy(f.links[i]));
    f.laid = false;
  }
  // Down is down the view, so that it hangs below the watch however steeply one looks at the hand.
  if (f.drive?.view) down.setFromMatrixColumn(f.drive.view.matrixWorld, 1).multiplyScalar(-9.8);
  else down.set(0, -9.8, 0);
  const steps = Math.max(1, Math.min(6, Math.round(dt * 240)));
  const h = Math.min(dt, 0.05) / steps;
  for (let s = 0; s < steps; s += 1) {
    for (let i = 1; i <= LINKS; i += 1) {
      const p = f.links[i];
      a.copy(p).sub(f.before[i]).multiplyScalar(0.985).clampLength(0, 1.6 * h);   // never flung about by the hand
      f.before[i].copy(p);
      p.add(a).addScaledVector(down, h * h);
    }
    f.links[0].set(...BOW).applyMatrix4(f.body.matrixWorld);
    for (let turn = 0; turn < 14; turn += 1) for (let i = 1; i <= LINKS; i += 1) {
      const [p, q] = [f.links[i - 1], f.links[i]];
      a.copy(q).sub(p);
      const l = a.length() || 1e-6;
      a.multiplyScalar((l - LINK) / l);
      if (i > 1) {
        p.addScaledVector(a, 0.5);
        q.addScaledVector(a, -0.5);
      } else q.sub(a);
    }
    // Off the case: a link inside its round is pushed out over the edge, to the side away from the lid.
    for (let i = 3; i <= LINKS; i += 1) {
      b.copy(f.links[i]).applyMatrix4(back);
      const r = Math.hypot(b.x, b.z);
      if (r < R + 0.0035 && b.y > -0.004 && b.y < 0.017) {
        b.x += b.x > -0.012 ? 0.0009 : 0;
        const out = (R + 0.0035) / (Math.hypot(b.x, b.z) || 1e-6);
        b.x += (b.x * out - b.x) * 0.5;
        b.z += (b.z * out - b.z) * 0.5;
        f.links[i].copy(b.applyMatrix4(f.body.matrixWorld));
      }
    }
  }
  drape(f, f.links.map((p, i) => side.copy(p).applyMatrix4(back).clone().lerp(f.lying[i], 1 - k)));
}

///////////////
// Working it
///////////////

const kind = (f) => f.state.within;
// Everything that hangs on how far it is open.
function dress(f) {
  f.lid.rotation.z = f.open * OPEN;
  f.back.rotation.z = -f.behind * OPEN;
  f.movement.visible = f.behind > 0.001;
  f.crown.position.z = (-29.6 + 1.1 * f.press) * MM;
  f.crown.rotation.z = f.turn;
}
function opens(f) {
  const { state } = f;
  state.within = WITHIN[state.opened % WITHIN.length];
  state.opened += 1;
  f.wound = 0;
  f.rising.shape(kind(f) === 'home' ? cityShape() : ringShape());
  f.say('latch');
  f.run('press', 0.22, (p) => { f.press = Math.sin(p * Math.PI); dress(f); });
  f.spring('lid', 1, (v) => { f.open = v; dress(f); }, { stiff: 210, damp: 11, push: 9 });
  f.want = true;
  const lit = { voices: 1, knocks: 0.35, watch: 0, home: 0.9, name: 0.8 }[kind(f)];
  f.run('glow', kind(f) === 'watch' ? 0.1 : 1.3, (p) => { f.glow = lit * p; });
  f.after(0.35, () => {
    if (!f.want) return;
    f.say(kind(f));
    if (kind(f) === 'home' || kind(f) === 'name') f.run('gather', 2.6, (p) => { f.gather = p; });
  });
  f.since2 = f.t;
}
function shuts(f, quick = false) {
  f.want = false;
  const was = f.glow;
  f.run('glow', 0.25, (p) => { f.glow = was * (1 - p); });
  const g = f.gather ?? 0;
  f.run('gather', 0.25, (p) => { f.gather = g * (1 - p); });
  f.spring('lid', 0, (v) => { f.open = Math.max(0, v); dress(f); }, { stiff: quick ? 420 : 260, damp: 30 });
  f.after(quick ? 0.12 : 0.17, () => f.say('snap'));
}
function winds(f) {
  f.say('ratchet', f.wound);
  const from = f.turn;
  f.run('turn', 0.32, (p) => { f.turn = from + p * 0.9; dress(f); });
  f.wound += 1;
  f.wind = Math.min(9, f.wind + 2.6);
  if (f.wound % 4 === 0) {
    f.say('full');
    f.run('surge', 2.4, (p) => { f.pulse = Math.sin(p * Math.PI) * 0.9; f.gather = Math.max(f.gather ?? 0, kind(f) === 'watch' ? 0 : p); });
    if (kind(f) === 'watch') { f.state.within = 'voices'; f.run('glow', 1.6, (p) => { f.glow = p; }); f.say('voices'); }
  }
}
function behind(f, to) {
  const from = f.behind;
  if (to === (f.showing ?? 0)) return;
  f.showing = to;
  if (to) {
    if (f.want) shuts(f);
    f.turnTo([0, Math.PI, 0], 0.8);
    f.after(0.55, () => { f.say('latch'); f.spring('back', 1, (v) => { f.behind = v; dress(f); }, { stiff: 150, damp: 12, from }); });
  } else {
    f.spring('back', 0, (v) => { f.behind = Math.max(0, v); dress(f); }, { stiff: 260, damp: 30, from });
    f.after(0.16, () => f.say('snap'));
    if (f.held) f.turnTo([0, 0, 0], 0.8);
  }
}

function work(f, part) {
  if (part === 'back') return behind(f, f.showing ? 0 : 1);
  if (part === 'chain') {
    f.say('jingle');
    f.links.forEach((p, i) => { p.x += Math.sin(i * 0.7 + f.t) * 0.0006 * (i / 6); p.z += 0.0004 * (i / 6); });
    return undefined;
  }
  if (f.showing) return behind(f, 0);
  if (!f.want) return opens(f);
  if (part === 'crown') return winds(f);
  if (part === 'dial') {
    // A tap on the glass, and the hands think again.
    f.say('glass');
    f.pace = f.pace < 0 ? 1 : -7;
    f.mood = f.t + 3;
    return undefined;
  }
  return shuts(f);
}

const FULL = { at: [0, 0.007, -0.008], size: 0.074 };
const WIDE = { at: [-0.013, 0.012, -0.008], size: 0.082 };
function every(f, dt) {
  const { t } = f;
  // It is held a little further off as the lid comes out.
  const wide = Math.max(f.open, f.behind);
  f.hold.at = FULL.at.map((v, i) => v + (WIDE.at[i] - v) * clamp(wide) * (f.showing ? 0 : 1));
  f.hold.size = FULL.size + (WIDE.size - FULL.size) * clamp(wide);

  // The hands: with the hour when it is only a watch; otherwise on their own way, back as often as on.
  if (kind(f) === 'watch' && f.want) {
    const want = (f.hour / 12) * TAU;
    f.angle += (want - f.angle) * Math.min(1, dt * 4);
  } else if (f.want || f.k > 0) {
    if (t > (f.mood ?? 0)) {
      f.mood = t + 2 + 4 * hash(Math.floor(t * 3.1));
      f.pace = [-1, 1, -5, 0, -2, 3][Math.floor(hash(Math.floor(t * 7.7)) * 6)];
    }
    f.angle += dt * 0.05 * (f.pace - f.wind * 3);
  }
  f.wind = Math.max(0, f.wind - dt * 2.2);
  const beat = Math.floor(t * 5) / 5 + Math.min(0.2, (t * 5) % 1);
  f.hourHand.rotation.y = -f.angle;
  f.minuteHand.rotation.y = -f.angle * 12 - 0.004 * Math.sin(beat * 31);

  const awake = Math.max(f.glow, f.pulse);
  // Four knocks, a rest, and again.
  const bar = (t - (f.since2 ?? 0) - 0.35) % 2.4;
  const knock = kind(f) === 'knocks' && f.want ? [0, 0.28, 0.56, 0.84].reduce((sum, at) => sum + (bar > at ? Math.exp(-(bar - at) * 11) : 0), 0) : 0;
  if (kind(f) === 'knocks' && f.want && f.lastBar > bar) f.say('knocks');
  f.lastBar = bar;
  const spin = f.want ? 0.25 + f.wind : 0.02;
  f.rings.forEach((ring, i) => {
    ring.rotation.y += dt * spin * [1, -1.7, 2.6][i] * (kind(f) === 'watch' ? 0 : 1);
    burn(ring.material, GOLD, 0.85 * awake + 1.4 * knock * (1 - i * 0.25));
  });
  const flicker = 0.88 + 0.12 * Math.sin(t * 7.3) * Math.sin(t * 3.1);
  burn(f.inside, GOLD, (2.3 * awake + 1.5 * knock) * flicker * clamp(f.open));
  const tint = kind(f) === 'knocks' ? '#FF7A3C' : kind(f) === 'home' ? '#FF9A4A' : GOLD;
  f.light.set(clamp(f.open) * (0.1 * awake * flicker + 0.2 * knock), 0.11 + 0.06 * awake, tint);
  f.rising.set({ bright: clamp(f.open) * (0.95 * awake + knock), rise: 0.05 + 0.05 * f.pulse, gather: f.gather ?? 0, tint });
  // Shut and lying there, now and then a thread of gold at its edge, as if something within turned over.
  const sleep = f.k < 0.05 && !f.want ? Math.max(0, Math.sin(t * 0.42 + 1) - 0.93) * 14 : 0;
  f.seam.set(sleep * 0.35, 0.022);

  // The movement goes only while its back is open: the balance beats twice and rests, twice and rests.
  if (f.behind > 0.01) {
    const two = (t % 1.05) / 1.05;
    const hit = Math.exp(-((two - 0.12) ** 2) * 260) + 0.7 * Math.exp(-((two - 0.34) ** 2) * 260);
    f.balance.rotation.y = Math.sin(t * 6) * 1.9;
    for (const { g, pace } of f.works) g.rotation.y += dt * pace * (0.35 + hit);
    f.heart.set(0.75 * hit * f.behind, 0.026);
    const turn = Math.floor(t / 1.05);
    if (turn !== f.beat && f.held) { f.beat = turn; f.say('hearts'); }
  } else f.heart.set(0);
  if (f.held && f.want) {
    const second = Math.floor(t * 2);
    if (second !== f.second) { f.second = second; f.say('tick', second % 2); }
  }
  sway(f, dt);
}

export default {
  id: 'fobwatch',
  name: 'Fob watch',
  room: 'zero',
  light: { level: 0.76, tint: '#E1EDFF', from: [-0.47, 0.6, -0.57] },
  place: { at: [ZERO.at[0] - 1.645, 1.25, ZERO.at[1] - 2.585], turn: 0.5 },
  line: (f) => (f.want ? (typeof SAYS[kind(f)] === 'function' ? SAYS[kind(f)](f) : SAYS[kind(f)]) : f.held ? 'Fob watch. Warm, as if someone had only just put it down' : 'Fob watch. Someone is hiding in it'),
  reach: [0.09, 0.03, 0.1],
  hold: { ...FULL, face: [Math.PI / 2 - 0.16, 0, 0] },
  parts: {
    lid: (f) => (f.want ? 'Shut it, quickly' : 'Its lid, worn by one thumb'),
    crown: (f) => (f.want ? 'Wind it. It likes that' : 'Its crown'),
    dial: (f) => (kind(f) === 'watch' ? SAYS.watch : 'The hands go as they please'),
    back: (f) => (f.showing ? 'Two hearts, in brass' : 'There is a second lid behind'),
    chain: 'Its chain',
  },
  make,
  work,
  every,
  left(f) {
    if (f.want) shuts(f, true);
    if (f.showing) behind(f, 0);
    f.wind = 0;
  },
  sound: {
    latch: (s) => s.tick({ loud: 0.6 }).ring(3100, { for: 0.25, loud: 0.12, at: 0.01 }),
    snap: (s) => s.tick({ loud: 0.8, pitch: 1700 }).thud({ loud: 0.25, pitch: 260 }).ring(2400, { for: 0.3, loud: 0.12 }),
    tick: (s, odd) => s.tick({ loud: 0.12, pitch: odd ? 3400 : 2700 }),
    glass: (s) => s.ring(2900, { for: 0.35, loud: 0.14 }).tick({ loud: 0.12, pitch: 5200 }),
    jingle: (s) => { for (let k = 0; k < 7; k += 1) s.ring(3600 + 500 * Math.sin(k * 2.4), { at: k * 0.045 + 0.02 * Math.sin(k), for: 0.22, loud: 0.07, pan: 0.3 }); },
    ratchet: (s, n) => { for (let k = 0; k < 5; k += 1) s.tick({ at: k * 0.055, loud: 0.3, pitch: 2300 + n * 60 + k * 40 }); },
    full: (s) => s.ring(660, { for: 2.4, loud: 0.3 }).ring(990, { at: 0.08, for: 2.2, loud: 0.22 }).tone({ pitch: 220, to: 440, for: 2.2, loud: 0.25, rise: 0.8 }),
    voices: (s) => { s.murmur({ for: 3, loud: 0.42 }); for (const [k, p] of [220, 277, 330, 415].entries()) s.tone({ pitch: p, for: 3.6, rise: 1.4, loud: 0.13, at: k * 0.12, warble: [4.5, 2], pan: (k - 1.5) * 0.4 }); },
    knocks: (s) => { for (const at of [0, 0.28, 0.56, 0.84]) s.thud({ at, loud: 0.75, pitch: 92 }); },
    watch: (s) => s.tick({ at: 0.1, loud: 0.2 }),
    home: (s) => { for (const [k, p] of [146.8, 220, 293.7, 370, 440].entries()) s.tone({ wave: 'triangle', pitch: p, for: 4, rise: 1.6, loud: 0.16, at: k * 0.18, warble: [5, 2.5], pan: (k - 2) * 0.3 }); },
    name: (s) => s.murmur({ for: 1.6, loud: 0.5, pitch: 130, count: 2 }).ring(1320, { at: 1.5, for: 1.8, loud: 0.12 }),
    hearts: (s) => s.thud({ loud: 0.4, pitch: 62 }).thud({ at: 0.21, loud: 0.3, pitch: 54 }),
  },
  sketch(pen, x, y, s, h) {
    h.loop(x, y + s * 0.06, s * 0.27);
    h.loop(x, y + s * 0.06, s * 0.235);
    script(pen, x, y + s * 0.06, s * 0.19, 3, { ink: 'rgba(48,40,34,0.75)', weight: 1.2 });
    h.box(x - s * 0.03, y - s * 0.27, s * 0.06, s * 0.055);
    h.loop(x, y - s * 0.32, s * 0.055);
    h.curve([[x + s * 0.05, y - s * 0.34], [x + s * 0.24, y - s * 0.42], [x + s * 0.34, y - s * 0.2], [x + s * 0.42, y - s * 0.3]]);
    h.shade(x + s * 0.12, y + s * 0.18, s * 0.2, s * 0.18, 5);
  },
};
