// The art gallery's angel, touched. She is the room's own (areas/closets/angel.js) and never moves while she is
// looked at; stone is heard over stone when she has moved, and a sonic puts out the lamps, which is all she needs.
import { touched } from './touch.js';
import { TAU } from './kit.js';

const FELT = ['Cold. Do not look away', 'It is only a statue. Keep telling it so', 'You blinked'];

export default touched({
  id: 'gallery-angel',
  name: 'A statue',
  room: 'art',
  at: [1.5, 0.98, 10.45],                             // the box ends short of the plinth's edge, where a smaller one stands (rooms/art-angel.js)
  reach: [0.9, 2.1, 0.6],
  on: 'weeping-angel',
  line: (f) => (f.state.lamps ? 'The sonic says stone. The lamps say otherwise' : f.state.felt ? FELT[(f.state.felt - 1) % FELT.length] : 'A statue. Do not blink'),
  sound: {
    grind: (s) => s.stone({ for: 0.9, loud: 0.22, pitch: 40 }),
    scrape: (s) => s.stone({ for: 1.5, loud: 0.5, pitch: 46 }),
  },
  work(f) {
    f.state.felt = (f.state.felt ?? 0) + 1;
    f.state.lamps = false;
    f.room.group.getObjectByName('weeping-angel')?.userData.touch?.('touch');
    f.say('grind');
  },
  sonic(f) {
    f.state.lamps = true;
    f.room.group.getObjectByName('weeping-angel')?.userData.touch?.('sonic');
  },
  every(f) {
    const moved = f.room.group.getObjectByName('weeping-angel')?.userData.moved ?? 0;
    if (moved > (f.own.moved ?? 0)) f.say('scrape');
    f.own.moved = moved;
  },
  sketch(pen, x, y, s) {
    // Wings folded behind, a gown, and hands over the face.
    for (const k of [-1, 1]) {
      pen.beginPath();
      pen.moveTo(x + k * s * 0.07, y - s * 0.2);
      pen.quadraticCurveTo(x + k * s * 0.3, y - s * 0.46, x + k * s * 0.24, y + s * 0.1);
      pen.quadraticCurveTo(x + k * s * 0.22, y + s * 0.24, x + k * s * 0.12, y + s * 0.3);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(x + k * s * 0.08, y - s * 0.16);
      pen.quadraticCurveTo(x + k * s * 0.05, y + s * 0.05, x + k * s * 0.15, y + s * 0.4);
      pen.stroke();
      pen.beginPath();
      pen.moveTo(x + k * s * 0.1, y - s * 0.1);
      pen.lineTo(x + k * s * 0.025, y - s * 0.27);
      pen.stroke();
    }
    pen.beginPath();
    pen.arc(x, y - s * 0.28, s * 0.07, 0, TAU);
    pen.stroke();
    pen.beginPath();
    pen.moveTo(x - s * 0.15, y + s * 0.4);
    pen.lineTo(x + s * 0.15, y + s * 0.4);
    pen.stroke();
  },
});
