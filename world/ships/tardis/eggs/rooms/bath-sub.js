// A clockwork submarine on the lip of the great pool, tin and brass, somebody's best toy in 1912. Wound up and
// let go it slips into the water, chugs round, blows its tanks and goes under, looks about with its
// periscope, and comes home. The second time something with a long neck comes up behind it. The third time
// they have made friends. It sails the real pool: the one who winds it can follow it round.
import { THREE, TAU, hash, clamp, lerp, smooth, brass, copper, steel, group, words, rope, turned, folded, join, windingKey, screw, heightTex, canvasTex, unpointed, FACE, own } from './bits.js';

const WATER = -0.12;                                  // the pool's face under the floor (areas/closets/bathroom.js)
const MID = [0.95, 1.3], WIDE = [0.8, 0.72];        // the round it sails, from where it lies: across, and out toward the steps
const BEAST = 2.6;                                    // how much bigger it is than was thought
const LAP = 15;                                       // seconds out and home

const LIES = 1.32;                                    // broadside to the pool, on its lip

export default {
  id: 'bath-sub',
  name: 'A clockwork submarine',
  room: 'bathroom',
  place: { at: [1.32, 0.35, 8.72], turn: LIES, upright: true, far: 0.6 },
  far: 14,
  reach: [0.1, 0.09, 0.2],
  line: (f) => f.state.says ?? 'A tin submarine. The key is still in it',
  hold: { face: [0.32, 1.1, 0], size: 0.15 },
  parts: { key: (f) => (f.state.wound ? 'Wound. Let it go' : 'The key'), hull: (f) => (f.state.wound ? 'Let it go' : 'The Nautilette. Keep out of salt water') },
  sound: {
    wind: (s) => { for (let k = 0; k < 11; k += 1) s.tick({ at: k * 0.075, loud: 0.32, pitch: 1500 + (k % 2) * 240 }); },
    splash: (s) => { s.noise({ band: 900, to: 2400, q: 0.7, for: 0.4, loud: 0.5, rise: 0.02 }); for (let k = 0; k < 7; k += 1) s.tone({ pitch: 480 + 420 * hash(k), to: 900 + 700 * hash(k), at: 0.12 + k * 0.06, for: 0.07, loud: 0.14 }); },
    chug: (s) => { for (let k = 0; k < 8; k += 1) { s.tone({ wave: 'square', pitch: 74, to: 60, band: 300, at: k * 0.13, for: 0.06, loud: 0.28 }); s.tick({ at: k * 0.13 + 0.06, loud: 0.06, pitch: 1800 }); } },
    dive: (s) => { s.tone({ wave: 'sawtooth', pitch: 330, band: 900, to: 520, for: 0.28, loud: 0.26 }); s.tone({ wave: 'sawtooth', pitch: 330, band: 900, to: 520, at: 0.36, for: 0.32, loud: 0.26 }); for (let k = 0; k < 22; k += 1) s.tone({ pitch: 240 + 380 * hash(k * 3), to: 520 + 700 * hash(k * 5), at: 0.6 + k * 0.075, for: 0.09, loud: 0.14 }); },
    ping: (s) => s.ring(1480, { for: 1.6, loud: 0.2, parts: [[1, 1], [1.003, 0.7], [2, 0.12]] }),
    beast: (s) => { s.tone({ wave: 'sawtooth', pitch: 92, to: 138, band: 330, q: 3, for: 1.5, loud: 0.5, rise: 0.4, warble: [5, 6] }); s.tone({ wave: 'sawtooth', pitch: 61, to: 90, band: 210, q: 3, for: 1.6, loud: 0.45, rise: 0.4 }); s.noise({ band: 700, to: 1700, for: 0.9, loud: 0.3, rise: 0.3 }); },
    friend: (s) => { s.tone({ pitch: 392, to: 587, for: 0.35, loud: 0.3, rise: 0.05 }); s.tone({ pitch: 587, to: 494, for: 0.5, loud: 0.3, at: 0.4, rise: 0.05 }); s.ring(1480, { at: 1, for: 0.9, loud: 0.14 }); },
    home: (s) => { s.noise({ band: 1600, to: 600, for: 0.35, loud: 0.35 }); s.thud({ at: 0.25, loud: 0.4, pitch: 260 }); s.tick({ at: 0.5, loud: 0.3, pitch: 1300 }); },
  },
  make(f) {
    const paint = f.finish({ rough: 0.3, coat: 0.7, worn: 0.55, dirt: '#5A3A1E', height: heightTex(1024, 256, (pen, w, h) => { pen.strokeStyle = 'rgba(40,40,40,0.9)'; pen.lineWidth = 2.5; for (const x of [0.2, 0.36, 0.52, 0.68, 0.84]) { pen.beginPath(); pen.moveTo(w * x, 0); pen.lineTo(w * x, h); pen.stroke(); for (let k = 0; k < 26; k += 1) for (const s of [-9, 9]) { const g = pen.createRadialGradient(w * x + s, (k + 0.5) * (h / 26), 0, w * x + s, (k + 0.5) * (h / 26), 3.6); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, 'rgba(128,128,128,0)'); pen.fillStyle = g; pen.fillRect(w * x + s - 4, (k + 0.5) * (h / 26) - 4, 8, 8); } } }), deep: 0.0008,
      map: canvasTex(1024, 256, (pen, w, h) => {
        // Round is up, along is across: cream above, red below, a line of gold between them.
        pen.fillStyle = '#C8321E';
        pen.fillRect(0, 0, w, h);
        pen.fillStyle = '#EFE0BC';
        pen.fillRect(0, h * 0.25, w, h * 0.5);
        pen.fillStyle = '#D8A63A';
        pen.fillRect(0, h * 0.245, w, 6);
        pen.fillRect(0, h * 0.745, w, 6);
        for (const y of [0.34, 0.66]) { pen.save(); pen.translate(w * 0.5, h * y); if (y < 0.5) pen.scale(1, -1); else pen.scale(-1, 1); words(pen, 'NAUTILETTE', 0, 0, 30, { font: FACE, style: '700', color: '#1E3A6A', spread: 0.14 }); pen.restore(); }
        pen.fillStyle = 'rgba(120,124,130,0.95)';
        for (let k = 0; k < 46; k += 1) { pen.beginPath(); pen.ellipse(hash(k * 3) * w, hash(k * 7) * h, 1 + 7 * hash(k * 5) ** 2, 1 + 3 * hash(k), hash(k * 9) * 3, 0, TAU); pen.fill(); }
      }) });
    const metal = brass(f), red = copper(f), grey = steel(f);
    const boat = group(f, [0, 0.0265, 0]);
    // The hull, along z, its bow toward +z.
    const along = turned([[0, -0.082], [0.003, -0.0815], [0.0068, -0.075], [0.0125, -0.061], [0.0172, -0.042], [0.0196, -0.018], [0.02, 0.01], [0.0193, 0.034], [0.0168, 0.054], [0.0118, 0.069], [0.0052, 0.0775], [0, 0.079]], { sides: 56, flat: false });
    for (let i = 0, uv = along.attributes.uv; i < uv.count; i += 1) uv.setXY(i, uv.getY(i), uv.getX(i));
    const hull = f.put(along.rotateX(Math.PI / 2), paint, [0, 0, 0], [0, 0, 0], boat);
    f.part('hull', hull);
    // The tower with its rail and hatch, the deck, the planes, the rudder and the screw.
    const tower = f.put(folded([[0.0112, 0], [0.0106, 0.004], [0.0098, 0.012], [0.0102, 0.0155], [0.0092, 0.0162], [0, 0.0162]], (a) => 1, { sides: 40, n: 20, round: false }), paint, [0, 0.0168, 0.004], [0, 0, 0], boat);
    tower.scale.z = 1.7;
    f.put(join([[turned([[0, 0.0022], [0.0052, 0.002], [0.006, 0.0012], [0.006, 0]], { sides: 30 }), [0, 0.033, 0.0095]], [new THREE.TorusGeometry(0.0022, 0.0005, 8, 20), [0, 0.0358, 0.0095]], ...[-1, 1].flatMap((s) => [0, 1, 2].map((k) => [turned([[0.0021, 0], [0.0029, 0.0004], [0.0029, 0.0012], [0.0019, 0.0016]], { sides: 22 }), [s * 0.0188, 0.0035, -0.012 + k * 0.017], [0, 0, -s * Math.PI / 2 * 0.94]])), ...[-1, 1].map((s) => [rope([[s * 0.0045, 0.0193, 0.03], [s * 0.0055, 0.0255, 0.035], [0, 0.0265, 0.039]], 0.0004, { segs: 10, sides: 6 })])]), metal, [0, 0, 0], [0, 0, 0], boat);
    const glow = f.finish({ ink: '#FFE2A0', rough: 0.2, coat: 1, worn: 0, glow: '#FFB040', bright: 0.25 });
    f.put(join([-1, 1].flatMap((s) => [0, 1, 2].map((k) => [new THREE.SphereGeometry(0.0019, 16, 10), [s * 0.0196, 0.0035, -0.012 + k * 0.017], [0, 0, 0], [0.4, 1, 1]]))), glow, [0, 0, 0], [0, 0, 0], boat);
    const fin = (w, l) => { const shape = new THREE.Shape(); shape.moveTo(0, -l / 2); shape.quadraticCurveTo(w * 0.8, -l * 0.5, w, -l * 0.1); shape.quadraticCurveTo(w, l * 0.35, 0, l / 2); return new THREE.ExtrudeGeometry(shape, { depth: 0.0007, bevelEnabled: true, bevelSize: 0.0003, bevelThickness: 0.0003, bevelSegments: 2 }).rotateX(Math.PI / 2); };
    f.put(join([[fin(0.019, 0.019), [0.011, 0.001, -0.052]], [fin(0.019, 0.019), [-0.011, 0.001, -0.052], [0, 0, Math.PI]], [fin(0.014, 0.014), [0.015, 0.002, 0.045]], [fin(0.014, 0.014), [-0.015, 0.002, 0.045], [0, 0, Math.PI]], [fin(0.019, 0.02), [0, 0.008, -0.058], [0, 0, Math.PI / 2]], [fin(0.017, 0.02), [0, -0.008, -0.058], [0, 0, -Math.PI / 2]]]), red, [0, 0, 0], [0, 0, 0], boat);
    const screwAt = group(f, [0, 0, -0.084], [0, 0, 0], boat);
    f.put(join([[turned([[0, 0.006], [0.0018, 0.004], [0.0024, 0], [0, 0]], { sides: 18 }), [0, 0, 0], [-Math.PI / 2, 0, 0]], ...[0, 1, 2].map((k) => { const a = (k / 3) * TAU; return [new THREE.SphereGeometry(1, 14, 10), [Math.sin(a) * 0.0062, Math.cos(a) * 0.0062, -0.002], [0, 0.0, -a], [0.0034, 0.0056, 0.0007]]; })]), metal, [0, 0, 0], [0, 0, 0], screwAt);
    const scope = group(f, [0, 0.0325, -0.006], [0, 0, 0], boat);
    f.put(join([[rope([[0, -0.012, 0], [0, 0.0095, 0], [0, 0.0125, 0.0012], [0, 0.013, 0.0046]], 0.00095, { segs: 18, sides: 10 })], [turned([[0.0009, 0], [0.0015, 0.0004], [0.0015, 0.0016], [0, 0.0016]], { sides: 18 }), [0, 0.013, 0.0042], [Math.PI / 2, 0, 0]]]), metal, [0, 0, 0], [0, 0, 0], scope);
    const key = group(f, [0.0193, 0.002, -0.031], [0, Math.PI / 2, 0], boat);
    const keyTurn = group(f, [0, 0, 0.0018], [0, 0, 0], key);
    f.put(windingKey(0.0105), grey, [0, 0, 0], [0, 0, 0], keyTurn);
    f.part('key', key, 0.004);
    // The wooden cradle it stands in when it is not at sea.
    const cradle = group(f);
    f.put(join([[0.03, 0.019], [-0.034, 0.0185]].flatMap(([z, r]) => [[new THREE.TorusGeometry(r + 0.0022, 0.0022, 8, 26, Math.PI * 0.74), [0, 0.0265, z], [0, 0, Math.PI * 1.13]], [new THREE.BoxGeometry(0.044, 0.0032, 0.006), [0, 0.0018, z]]]).concat([[new THREE.BoxGeometry(0.005, 0.0024, 0.066), [0.017, 0.0014, -0.002]], [new THREE.BoxGeometry(0.005, 0.0024, 0.066), [-0.017, 0.0014, -0.002]]])), f.finish({ ink: '#8A5A30', rough: 0.6, worn: 0.6 }), [0, 0, 0], [0, 0, 0], cradle);

    // The other one: a neck and head, two humps, dark and wet, kept under the floor until it is wanted.
    const beast = group(f, [0, -1, 0]);
    const hide = f.finish({ ink: '#3A5A46', rough: 0.24, coat: 0.8, worn: 0.5, dirt: '#1A2A1E', height: heightTex(128, 128, (pen, w, h) => { for (let k = 0; k < 160; k += 1) { pen.strokeStyle = k % 2 ? 'rgba(220,220,220,0.5)' : 'rgba(30,30,30,0.6)'; pen.beginPath(); pen.arc(hash(k * 3) * w, hash(k * 5) * h, 4 + 4 * hash(k), 0, Math.PI); pen.stroke(); } }), deep: 0.0012 });
    const neck = group(f, [0, 0, 0], [0, 0, 0], beast);
    f.put(join([
      [rope([[0, -0.07, -0.03], [0, 0.02, -0.028], [0, 0.085, -0.012], [0, 0.128, 0.004], [0, 0.144, 0.026], [0, 0.139, 0.05]], (u) => 0.0195 - 0.0085 * Math.sin(u * Math.PI * 0.62) + (u > 0.8 ? 0.005 * Math.sin((u - 0.8) * 5 * Math.PI) : 0), { segs: 44, sides: 18 })],
      ...[-1, 1].flatMap((s) => [[new THREE.SphereGeometry(0.0042, 16, 12), [s * 0.0088, 0.152, 0.03]], [new THREE.ConeGeometry(0.0019, 0.0095, 10), [s * 0.0058, 0.163, 0.018], [-0.4, 0, -s * 0.25]]]),
    ]), hide, [0, 0, 0], [0, 0, 0], neck);
    f.put(join([-1, 1].map((s) => [new THREE.SphereGeometry(0.0021, 14, 10), [s * 0.0112, 0.1535, 0.0325]])), f.finish({ ink: '#FFD24A', rough: 0.05, coat: 1, worn: 0, glow: '#FFB020', bright: 0.4 }), [0, 0, 0], [0, 0, 0], neck);
    f.put(join([[new THREE.SphereGeometry(1, 28, 18), [0, -0.012, -0.12], [0, 0, 0], [0.034, 0.042, 0.052]], [new THREE.SphereGeometry(1, 24, 16), [0, -0.02, -0.215], [0, 0, 0], [0.026, 0.036, 0.042]], [rope([[0, -0.05, -0.25], [0, -0.004, -0.29], [0, 0.022, -0.31], [0, 0.03, -0.33]], (u) => 0.011 * (1 - 0.8 * u), { segs: 16, sides: 10 })]]), hide, [0, 0, 0], [0, 0, 0], beast);
    beast.visible = false;
    unpointed(beast);
    // What the water does: a ring spreading, a wake, and bubbles.
    const ripple = own(f, 'float r = length(vUvs - 0.5) * 2.0; float k = 0.0; for (int i = 0; i < 3; i++) { float at = fract(uTime * 0.5 + float(i) / 3.0); k += smoothstep(0.045, 0.0, abs(r - at)) * (1.0 - at); } out_ = vec4(vec3(0.75, 0.95, 0.92), k * uOn * 0.4);', { uniforms: { uOn: { value: 0 } }, add: true });
    const rings = [0, 1].map(() => { const m = f.put(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), ripple.clone(), [0, -1, 0]); m.material.uniforms.uFront = f.look.uFront; m.material.uniforms.uTime = f.look.uTime; m.userData.unpointed = true; m.visible = false; m.renderOrder = 3; return m; });
    const bubbles = f.motes({ count: 60, color: '#D8FFF6', size: 0.0055, spread: 0.018 });
    f.body.add(bubbles);
    f.own = { boat, screwAt, scope, keyTurn, cradle, beast, neck, rings, bubbles };
    f.own.peep = (v) => { scope.position.y = 0.0325 + 0.012 * v; };
    f.state.trips = 0;
  },
  work(f, part) {
    const { own: o, state } = f;
    if (state.sea) { state.says = 'It will be back. They always come back'; return; }
    if (part === 'key' || !state.wound) {
      f.say('wind');
      const at = o.keyTurn.rotation.z;
      f.run('wind', 0.9, (p) => { o.keyTurn.rotation.z = at - p * TAU * 1.5; });
      state.wound = true;
      state.says = 'Wound. Let it go';
      return;
    }
    // Out of the hand, back on the lip, and in.
    state.sea = true;
    state.says = undefined;
    f.drop();
    f.after(0.6, () => { state.left = f.t; state.trips += 1; state.did = {}; f.say('splash'); });
  },
  every(f, dt) {
    const { own: o, state } = f;
    const water = WATER - f.root.position.y;
    if (state.wound) o.keyTurn.rotation.z += dt * (state.sea ? 2.4 : 0.25);
    if (!state.sea || !state.left) return;
    const { boat, beast, rings, bubbles } = o;
    const u = clamp((f.t - state.left) / LAP);
    // Once round, from the lip and home to it, begun and ended gently.
    const on = smooth(clamp(u * 1.02 - 0.01)) * 0.35 + u * 0.65;
    const a = on * TAU;
    // The course is laid in the room; the find lies turned in it.
    const [ct, st] = [Math.cos(LIES), Math.sin(LIES)];
    const spot = (q) => { const [x, z] = course(q); return [x * ct - z * st, x * st + z * ct]; };
    const course = (q) => [MID[0] - Math.cos(q) * WIDE[0] * 1.0 - 0.0, MID[1] - Math.sin(q + Math.PI / 2) * WIDE[1] + Math.sin(q * 2) * 0.12];
    const pull = smooth(clamp(u / 0.09)) * smooth(clamp((1 - u) / 0.09));
    const [x, z] = spot(a), [x2, z2] = spot(a + 0.02);
    const under = smooth(clamp((u - 0.3) / 0.08)) * smooth(clamp((0.74 - u) / 0.08));
    const peep = u > 0.46 && u < 0.62 ? Math.sin(((u - 0.46) / 0.16) * Math.PI) : 0;
    const float = water + 0.004 + Math.sin(f.t * 2.1) * 0.0025;
    boat.position.set(lerp(0, x, pull), lerp(0.0265 + 0.05 * Math.sin(clamp(pull) * Math.PI), float - under * (0.155 - 0.113 * peep), pull), lerp(0, z, pull));
    const heading = Math.atan2(x2 - x, z2 - z);
    boat.rotation.set((clamp((u - 0.3) / 0.04) * clamp((0.38 - u) / 0.04) * 4 - clamp((u - 0.66) / 0.04) * clamp((0.74 - u) / 0.04) * 4) * 0.09 + Math.sin(f.t * 1.7) * 0.02, pull < 1 ? lerp(u < 0.5 ? 0 : TAU * Math.round(heading / TAU), heading, pull) : heading, Math.sin(f.t * 1.3) * 0.05 * pull);
    o.screwAt.rotation.z += dt * 26;
    o.peep(clamp(under * 1.2));
    o.scope.rotation.y = peep ? Math.sin(f.t * 1.4) * 2.4 : 0;
    const say = (name, when, ...given) => { if (u > when && !state.did[name + when]) { state.did[name + when] = true; f.say(name, ...given); } };
    for (const k of [0.06, 0.14, 0.22, 0.78, 0.86]) say('chug', k);
    say('dive', 0.3);
    for (const k of [0.42, 0.52, 0.6]) say('ping', k);
    rings[0].visible = pull > 0.5;
    rings[0].position.set(boat.position.x, water + 0.003, boat.position.z);
    rings[0].material.uniforms.uOn.value = pull * (1 - under * (1 - peep));
    bubbles.position.set(boat.position.x, boat.position.y, boat.position.z);
    bubbles.set({ bright: under * (1 - peep) * 0.9, rise: Math.max(0.02, water - boat.position.y), spread: 0.03 });
    // From the second trip it is not alone.
    const company = state.trips > 1 ? smooth(clamp((u - 0.44) / 0.07)) * smooth(clamp((0.9 - u) / 0.07)) : 0;
    beast.visible = company > 0.001;
    if (beast.visible) {
      if (state.trips > 2) say('friend', 0.5); else say('beast', 0.48);
      const back = state.trips > 2 ? 0.2 : 0.34;
      const [bx, bz] = spot(a - back), [cx, cz] = spot(a - back + 0.03);
      beast.position.set(bx + (state.trips > 2 ? 0.12 : 0), water - 0.2 * BEAST * (1 - company) + 0.004 * Math.sin(f.t * 1.6), bz);
      beast.rotation.y = Math.atan2(cx - bx, cz - bz);
      beast.scale.setScalar(BEAST);
      o.neck.rotation.set(0.12 + 0.1 * Math.sin(f.t * 1.9) + (peep ? 0.22 : 0), state.trips > 2 ? 0.5 * Math.sin(f.t * 1.4) : 0.18 * Math.sin(f.t * 1.1), 0);
      rings[1].position.set(beast.position.x, water + 0.004, beast.position.z);
      rings[1].material.uniforms.uOn.value = company;
    }
    rings[1].visible = beast.visible;
    state.says = u < 0.3 ? 'There it goes' : under > 0.5 && peep < 0.2 ? 'It has gone under' : peep ? (state.trips > 1 ? 'It has been noticed' : 'It is looking for you') : u > 0.8 ? (state.trips > 2 ? 'They seem to be friends' : state.trips > 1 ? 'Something is following it home' : 'Home again') : 'It is on its way';
    if (u >= 1) {
      f.say('home');
      boat.position.set(0, 0.0265, 0);
      boat.rotation.set(0, 0, 0);
      rings.forEach((r) => { r.visible = false; });
      bubbles.set({ bright: 0 });
      beast.visible = false;
      o.peep(0);
      Object.assign(state, { sea: false, left: 0, wound: false, says: state.trips > 2 ? 'Home, and a friend made. It will want to go again' : state.trips > 1 ? 'Home, in rather a hurry. Again?' : 'Home, and quite dry inside. Again?' });
    }
  },
  sketch(pen, x, y, s, h) {
    h.curve([[x - s * 0.38, y + s * 0.02], [x - s * 0.2, y - s * 0.08], [x + s * 0.2, y - s * 0.09], [x + s * 0.38, y + s * 0.02], [x + s * 0.2, y + s * 0.13], [x - s * 0.2, y + s * 0.12], [x - s * 0.38, y + s * 0.02]]);
    h.box(x - s * 0.06, y - s * 0.19, s * 0.16, s * 0.1);
    h.curve([[x, y - s * 0.19], [x, y - s * 0.3], [x + s * 0.05, y - s * 0.31]]);
    for (const k of [-0.12, 0, 0.12]) h.loop(x + k * s, y + s * 0.01, s * 0.025);
    h.curve([[x - s * 0.4, y + s * 0.18], [x - s * 0.2, y + s * 0.15], [x, y + s * 0.19], [x + s * 0.2, y + s * 0.15], [x + s * 0.4, y + s * 0.18]], 1);
  },
};
