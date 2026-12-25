// A cricket ball, one side of it still being kept shiny by someone. Rubbed, it takes a shine, and a shone ball
// swings; bowled, it goes off down the corridor as a real one would, off the floor and the walls, and
// the ship, who is tidy, rolls it back.
import { THREE } from '../../../../storyboard/rig.js';
import { AREAS, LEVEL } from '../plan.js';
import { FACE } from '../kit.js';
import { MM, TAU, canvasTex, clamp, hash, heightTex } from './kit.js';
import { strike } from './finds.js';

const R = 36 * MM;
const LONG = 7;                                     // seconds it may go before it is let lie
const at = AREAS.find((area) => area.id === 'west').anchors.cricket.at;

const p = new THREE.Vector3(), v = new THREE.Vector3(), step = new THREE.Vector3(), axis = new THREE.Vector3(), turn = new THREE.Quaternion(), was = new THREE.Vector3();

// Where its middle is, in the ship's coordinates, turned by what it has rolled since.
function put(f, to) {
  const o = f.own;
  step.copy(to).sub(o.p);
  const far = step.length();
  if (far > 1e-6) {
    axis.set(step.z, 0, -step.x);
    if (axis.lengthSq() > 1e-12) o.q.premultiply(turn.setFromAxisAngle(axis.normalize(), far / R));
  }
  o.p.copy(to);
  f.body.position.copy(f.root.worldToLocal(was.copy(to)));
  o.ball.quaternion.copy(f.root.quaternion).invert().multiply(o.q);
  f.body.position.y -= R;
}

function bowl(f) {
  const o = f.own;
  const view = f.drive.view;
  o.ball.getWorldPosition(o.p);
  o.ball.getWorldQuaternion(o.q);
  o.v.set(0, 0.02, -1).applyQuaternion(view ? view.getWorldQuaternion(turn) : turn.identity());
  if (o.v.y < -0.75) o.v.setY(-0.75);
  o.v.normalize().multiplyScalar(10.5);
  o.swing.set(-o.v.z, 0, o.v.x).normalize().multiplyScalar(5 * o.shine * (hash(f.count) > 0.5 ? 1 : -1));
  o.list = f.solids();
  o.path = [o.p.clone()];
  o.start = f.t;
  o.hits = 0;
  o.far = 0;
  o.home = false;
  f.release();
  f.root.worldToLocal(f.body.position.copy(o.p));
  put(f, o.p.clone());
  f.say('bowl');
  o.flying = true;
}

// A frame of its going: what it meets first along its way turns it back, less a share.
function fly(f, dt) {
  const o = f.own;
  for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 90) {
    const h = Math.min(left, 1 / 90);
    o.v.y -= 9.8 * h;
    if (o.hits === 0) o.v.addScaledVector(o.swing, h);
  }
  p.copy(o.p);
  let rest = Math.min(dt, 0.1);
  for (let bounce = 0; bounce < 3 && rest > 1e-4; bounce += 1) {
    v.copy(o.v).multiplyScalar(rest);
    const far = v.length();
    if (far < 1e-6) break;
    const hit = strike(o.list, p, v, far + R);
    if (!hit) { p.add(v); break; }
    const free = Math.max(0, hit.distance - R / Math.max(0.25, Math.abs(hit.normal.dot(v) / far)));
    p.addScaledVector(v, free / far);
    rest *= 1 - clamp(free / far);
    const into = o.v.dot(hit.normal);
    if (into < 0) {
      const flat = hit.normal.y > 0.7;
      o.v.addScaledVector(hit.normal, -into * (flat && -into < 0.5 ? 1 : 1.55));
      if (flat) o.v.multiplyScalar(Math.exp(-dt * 0.5));
      if (-into > 0.55) { o.hits += 1; f.say(flat ? 'bounce' : 'wall', clamp(-into / 7)); }
    }
    if (hit.distance < R) p.addScaledVector(hit.normal, Math.min(0.01, R - hit.distance));
  }
  o.far += p.distanceTo(o.p);
  put(f, p);
  if (o.p.distanceTo(o.path[o.path.length - 1]) > 0.12) o.path.push(o.p.clone());
  const still = o.v.length() < 0.22;
  o.v.x *= Math.exp(-dt * 0.35);
  o.v.z *= Math.exp(-dt * 0.35);
  if (still || f.t - o.start > LONG || o.p.y < f.root.position.y - 1.2) {
    // At rest somewhere. A moment, and then the floor seems to lean the other way.
    o.flying = false;
    f.state.score = o.far > 11 ? 'Six! Straight down the corridor' : o.far > 6 ? 'Four. The ship fielded it' : o.hits > 6 ? 'Caught behind, by a wall' : 'No ball. Try again, wrist higher';
    f.after(1.1, () => comes(f));
  }
}
function comes(f) {
  const o = f.own;
  const home = f.root.position.clone();
  home.y += R;
  // Back the way it went, along the floor.
  const points = [...o.path.reverse().map((q) => new THREE.Vector3(q.x, home.y, q.z)), home];
  points[0].copy(o.p).setY(home.y);
  const run = [0];
  for (let i = 1; i < points.length; i += 1) run.push(run[i - 1] + points[i].distanceTo(points[i - 1]));
  const long = run[run.length - 1];
  const drop = o.p.y - home.y;
  f.say('rolls', clamp(long / 2.6, 1.2, 5));
  f.run('home', clamp(long / 2.6, 1.2, 5), (q) => {
    const s = q * long;
    let i = 1;
    while (i < run.length - 1 && run[i] < s) i += 1;
    const k = (s - run[i - 1]) / (run[i] - run[i - 1] || 1);
    p.copy(points[i - 1]).lerp(points[i], clamp(k));
    p.y += drop * Math.max(0, 1 - q * 12);
    put(f, p);
  }, { then: () => {
    f.say('home');
    f.home();
    o.ball.quaternion.identity();
  } });
}

export default {
  id: 'cricket',
  name: 'Cricket ball',
  room: 'west',
  place: { at: [at[0], 0.6, at[2]], turn: 0.7 },
  line: (f) => (f.held ? 'Bowl it. Mind the lamps' : f.state.score ? f.state.score : 'Cricket ball. Owzat?'),
  reach: [0.1, 0.09, 0.1],
  hold: { at: [0, R, 0], size: 0.098, face: [0.5, 0.4, 0.35] },
  parts: { shine: (f) => (f.own.shine > 0.95 ? 'That will swing' : 'Rub this side on your trousers') },
  make(f) {
    const o = f.own;
    // Its cover in relief: the grain, the great seam with its six rows of stitching, the quarter seams.
    const cover = heightTex(1024, 512, (pen, w, h) => {
      for (let k = 0; k < 5200; k += 1) { pen.fillStyle = hash(k * 1.9) > 0.5 ? 'rgba(150,150,150,0.4)' : 'rgba(100,100,100,0.4)'; pen.fillRect(hash(k * 3.7) * w, hash(k * 7.9) * h, 3, 2); }
      for (let k = 0; k < 70; k += 1) { pen.strokeStyle = 'rgba(70,70,70,0.6)'; pen.lineWidth = 1 + 2 * hash(k); pen.beginPath(); const [x, y] = [hash(k * 5.3) * w, h * (0.55 + 0.42 * hash(k * 9.1))]; pen.moveTo(x, y); pen.lineTo(x + 40 * (hash(k * 2.2) - 0.5), y + 26 * (hash(k * 4.4) - 0.5)); pen.stroke(); }
      pen.fillStyle = '#9C9C9C';
      pen.fillRect(0, h * 0.455, w, h * 0.09);
      pen.fillStyle = '#4A4A4A';
      pen.fillRect(0, h * 0.498, w, 3);
      for (const y of [0.464, 0.478, 0.491, 0.509, 0.522, 0.536]) for (let k = 0; k < 92; k += 1) { pen.fillStyle = '#F4F4F4'; pen.beginPath(); pen.ellipse(((k + 0.5) / 92) * w, h * y, w * 0.0036, h * 0.0052, y < 0.5 ? 0.5 : -0.5, 0, TAU); pen.fill(); }
      pen.strokeStyle = '#6A6A6A';
      pen.lineWidth = 2;
      for (const x of [0.25, 0.75]) { pen.beginPath(); pen.moveTo(w * x, 0); pen.lineTo(w * x, h * 0.45); pen.stroke(); }
      for (const x of [0, 0.5]) { pen.beginPath(); pen.moveTo(w * x, h * 0.55); pen.lineTo(w * x, h); pen.stroke(); }
    });
    const print = (worn) => canvasTex(1024, 512, (pen, w, h) => {
      pen.fillStyle = worn ? '#7E3A28' : '#8C1410';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 120; k += 1) {
        const [x, y, r] = [hash(k * 3.1) * w, hash(k * 6.7) * h, 10 + 50 * hash(k * 1.3)];
        const g = pen.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, worn ? 'rgba(186,120,84,0.4)' : 'rgba(110,8,8,0.35)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        pen.fillStyle = g;
        pen.fillRect(x - r, y - r, r * 2, r * 2);
      }
      pen.fillStyle = '#E8D8B4';
      for (const y of [0.464, 0.478, 0.491, 0.509, 0.522, 0.536]) for (let k = 0; k < 92; k += 1) { pen.beginPath(); pen.ellipse(((k + 0.5) / 92) * w, h * y, w * 0.0036, h * 0.0052, y < 0.5 ? 0.5 : -0.5, 0, TAU); pen.fill(); }
      // What is left of its gold stamp.
      pen.textAlign = 'center';
      pen.fillStyle = 'rgba(232,190,96,' + (worn ? 0.25 : 0.75) + ')';
      pen.font = '700 34px ' + FACE;
      pen.fillText('SPECIAL COUNTY', w * 0.5, h * 0.26);
      pen.font = '600 24px ' + FACE;
      pen.fillText('5 1/2 oz   .   NOT OUT', w * 0.5, h * 0.325);
    });
    // Half a ball, with its own half of the drawing.
    const half = (top) => {
      const g = new THREE.SphereGeometry(R, 56, 20, 0, TAU, top ? 0 : Math.PI / 2, Math.PI / 2);
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) / 2 + (top ? 0.5 : 0));
      return g;
    };
    o.ball = new THREE.Group();
    o.ball.position.y = R;
    f.body.add(o.ball);
    o.gloss = f.finish({ map: print(false), height: cover, deep: 0.0011, rough: 0.42, coat: 0.25, worn: 0.3, dirt: '#3A0C08' });
    f.part('shine', f.put(half(true), o.gloss, [0, 0, 0], [0, 0, 0], o.ball));
    f.put(half(false), f.finish({ map: print(true), height: cover, deep: 0.0014, rough: 0.78, worn: 0.9, dirt: '#5A3A26' }), [0, 0, 0], [0, 0, 0], o.ball);
    Object.assign(o, { shine: 0, p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), swing: new THREE.Vector3(), path: [], flying: false });
  },
  work(f, part) {
    const o = f.own;
    if (part === 'shine') {
      const from = o.shine;
      f.say('rub');
      f.run('rub', 0.9, (q) => {
        o.shine = Math.min(1, from + 0.34 * q);
        o.gloss.uniforms.uCoat.value = 0.25 + 0.75 * o.shine;
        o.gloss.uniforms.uRough.value = 0.42 - 0.26 * o.shine;
        o.ball.position.x = Math.sin(q * TAU * 3) * 0.007 * Math.sin(q * Math.PI);
        o.ball.rotation.z = Math.sin(q * TAU * 3 + 0.6) * 0.18 * Math.sin(q * Math.PI);
      });
      return;
    }
    f.stop('rub');
    bowl(f);
  },
  every(f, dt) {
    if (f.own.flying) fly(f, dt);
  },
  settles: 16,
  sound: {
    rub: (s) => { for (let k = 0; k < 5; k += 1) s.noise({ band: 1500 + (k % 2) * 500, q: 0.8, at: k * 0.16, for: 0.15, loud: 0.3, rise: 0.05 }); },
    bowl: (s) => s.noise({ band: 500, to: 1800, q: 1.4, for: 0.34, loud: 0.45, rise: 0.1 }),
    bounce: (s, hard = 1) => s.thud({ loud: 0.25 + 0.6 * hard, pitch: 210 }).ring(1250, { for: 0.25, loud: 0.05 * hard }),
    wall: (s, hard = 1) => s.thud({ loud: 0.3 + 0.6 * hard, pitch: 150 }).ring(420, { for: 0.8, loud: 0.12 * hard }),
    rolls: (s, long = 2) => s.noise({ band: 210, to: 170, q: 1.4, for: long, loud: 0.4, rise: 0.3, fall: 'held' }),
    home: (s) => s.thud({ loud: 0.25, pitch: 240 }).tick({ loud: 0.12, pitch: 1500 }),
  },
  sketch(pen, x, y, s, h) {
    h.loop(x, y, s * 0.29);
    h.curve(Array.from({ length: 9 }, (_, k) => [x + s * 0.09 * Math.cos(-1.3 + k * 0.325) , y + s * 0.285 * Math.sin(-1.5 + k * 0.375)]));
    h.curve(Array.from({ length: 9 }, (_, k) => [x - s * 0.04 + s * 0.09 * Math.cos(-1.3 + k * 0.325), y + s * 0.288 * Math.sin(-1.5 + k * 0.375)]));
    for (let k = 0; k < 11; k += 1) h.line([x + s * 0.02, y - s * 0.23 + k * s * 0.046], [x + s * 0.09, y - s * 0.215 + k * s * 0.046], 1);
    h.shade(x - s * 0.24, y + s * 0.02, s * 0.2, s * 0.22, 4);
  },
};
