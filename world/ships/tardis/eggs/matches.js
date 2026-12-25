// A box of safety matches from a lighthouse, its tray a little open. First click: the tray slides, a match
// climbs out, strikes itself down the side and stands burning on the lid, and the printed lighthouse lights
// its lamp for company. Second: somebody blows it out from far off, and its smoke asks who. Third: a spark
// runs down the smoke and lights it again; it burns backwards till the wood is new, bows, goes home, and the
// box glows once through its paper. They never get any shorter.
import { THREE, mat, put, group, shade, halo, motes, clockwork, sounds, canvasTex, hash, mix, ease, bump, out, back, clamp, crew, block, cloud, tiled, shape, roundRect, disc, LOW } from './craft.js';

const [L, W, H] = [0.053, 0.036, 0.0165];            // the sleeve
const CARD = 0.0007;
const STICK = 0.0415;                               // a match, without its head
const AJAR = 0.009;                                 // how far the tray stands open at rest
const OPEN = 0.036;
const HOME = { x: -0.0215, y: 0.0122, z: 0.0035, rx: 0, rz: -Math.PI / 2 };

// The label, all but its lamp, which is drawn by itself so that it can be lit.
function label(pen, w, h) {
  pen.fillStyle = '#E9D6A4';
  pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#103C8C';
  pen.lineWidth = 9;
  pen.strokeRect(15, 15, w - 30, h - 30);
  pen.lineWidth = 2;
  pen.strokeRect(25, 25, w - 50, h - 50);
  // The night, the moon and the sea.
  pen.fillStyle = '#0E4CA8';
  pen.fillRect(34, 34, 168, h - 68);
  pen.fillStyle = '#E9D6A4';
  disc(pen, 172, 66, 13);
  pen.fillStyle = '#0E4CA8';
  disc(pen, 166, 62, 12);
  pen.fillStyle = '#E9D6A4';
  for (const [x, y] of [[54, 58], [70, 104], [180, 120], [56, 158], [186, 176], [140, 50]]) disc(pen, x, y, 1.8);
  pen.strokeStyle = '#E9D6A4';
  pen.lineWidth = 3;
  for (let row = 0; row < 3; row += 1) {
    pen.beginPath();
    for (let x = 36; x <= 200; x += 4) pen.lineTo(x, 262 + row * 15 + Math.sin(x * 0.17 + row * 2) * 4);
    pen.stroke();
  }
  // The rock and the lighthouse, blue, with a door like one we know.
  pen.fillStyle = '#0A1F48';
  pen.beginPath();
  for (const [x, y] of [[62, 278], [78, 252], [96, 246], [140, 244], [156, 256], [176, 280]]) pen.lineTo(x, y);
  pen.fill();
  pen.fillStyle = '#F3E6C0';
  pen.beginPath();
  for (const [x, y] of [[92, 250], [102, 122], [134, 122], [144, 250]]) pen.lineTo(x, y);
  pen.fill();
  pen.fillStyle = '#2A7BE4';
  for (const [y0, y1] of [[140, 164], [188, 212]]) {
    const at = (y) => 10 * ((y - 122) / 128);
    pen.beginPath();
    for (const [x, y] of [[102 - at(y0), y0], [134 + at(y0), y0], [134 + at(y1), y1], [102 - at(y1), y1]]) pen.lineTo(x, y);
    pen.fill();
  }
  pen.fillStyle = '#103C8C';
  pen.fillRect(110, 222, 16, 28);
  pen.fillRect(97, 116, 42, 7);
  pen.fillRect(106, 92, 24, 25);
  pen.beginPath();
  for (const [x, y] of [[100, 93], [118, 74], [136, 93]]) pen.lineTo(x, y);
  pen.fill();
  pen.fillStyle = '#F3E6C0';
  pen.fillRect(112, 226, 5, 6);
  pen.fillRect(119, 226, 5, 6);
  pen.fillRect(110, 96, 16, 18);
  // The words.
  pen.textAlign = 'center';
  pen.fillStyle = '#B23322';
  pen.font = '700 56px Georgia, serif';
  pen.fillText('FANG', 346, 96, 250);
  pen.fillText('ROCK', 346, 148, 250);
  pen.fillStyle = '#103C8C';
  pen.fillRect(226, 168, 240, 34);
  pen.fillStyle = '#E9D6A4';
  pen.font = '700 23px Georgia, serif';
  pen.fillText('SAFETY MATCHES', 346, 193, 226);
  pen.fillStyle = '#103C8C';
  pen.font = 'italic 23px Georgia, serif';
  pen.fillText('They see you through', 346, 238, 240);
  pen.font = '600 17px Georgia, serif';
  pen.fillText('CONTENTS: ENOUGH', 346, 282, 240);
  // Years in pockets: foxing, rubbed edges, a crease.
  for (let k = 0; k < 46; k += 1) { pen.fillStyle = 'rgba(110,66,20,' + 0.12 * hash(k) + ')'; disc(pen, hash(k * 3.3) * w, hash(k * 5.1) * h, 3 + 22 * hash(k * 7.7)); }
  for (let k = 0; k < 190; k += 1) {
    const [u, side] = [hash(k * 2.1), k % 4];
    pen.fillStyle = 'rgba(246,234,204,' + (0.3 + 0.5 * hash(k * 9)) + ')';
    disc(pen, side < 2 ? u * w : side === 2 ? 0 : w, side < 2 ? side * h : u * h, 2 + 7 * hash(k * 4.7) ** 2);
  }
  pen.strokeStyle = 'rgba(250,240,214,0.55)';
  pen.lineWidth = 2;
  pen.beginPath();
  pen.moveTo(w - 92, 0);
  pen.lineTo(w, 74);
  pen.stroke();
}
// Red phosphorus on brown paper, scraped down its middle by all who came before.
function striker(pen, w, h) {
  pen.fillStyle = '#4A2A20';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < 520; k += 1) { pen.fillStyle = hash(k) > 0.5 ? 'rgba(20,8,6,0.5)' : 'rgba(150,92,70,0.4)'; disc(pen, hash(k * 1.7) * w, hash(k * 3.9) * h, 0.8 + 1.2 * hash(k * 6.1)); }
  for (let k = 0; k < 34; k += 1) {
    const y = h * (0.28 + 0.44 * hash(k * 2.3));
    const x = hash(k * 5.9) * w * 0.6;
    pen.strokeStyle = 'rgba(214,170,130,' + (0.12 + 0.3 * hash(k * 7.3)) + ')';
    pen.lineWidth = 1 + 2 * hash(k * 8.1);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.lineTo(x + w * (0.2 + 0.3 * hash(k)), y + 5 * (hash(k * 11) - 0.5));
    pen.stroke();
  }
}

// The flame: a blue foot, a dark place over the head, a yellow body and an orange skin.
function flame() {
  const material = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uSize: { value: 0 }, uLean: { value: 0 } },
    vertexShader: 'varying vec2 q; void main() { q = vec2(uv.x * 2.0 - 1.0, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 q; uniform float uT; uniform float uSize; uniform float uLean;
      void main() {
        float y = q.y;
        float x = q.x * 1.5 - uLean * y * y - (sin(uT * 5.1 - y * 5.0) * 0.16 + sin(uT * 12.7 - y * 9.0) * 0.06) * y * y;
        float tall = 0.05 + 0.86 * uSize;
        float h = y / tall;
        if (h >= 1.0 || uSize < 0.01) discard;
        float w = 1.28 * pow(h, 0.5) * pow(1.0 - h, 0.85) * mix(0.5, 1.0, uSize);
        float d = abs(x) / max(w, 0.001);
        float skin = 1.0 - smoothstep(0.5, 1.0, d);
        float body = 1.0 - smoothstep(0.05, 0.85, d);
        vec3 c = mix(vec3(1.0, 0.24, 0.03), vec3(1.0, 0.66, 0.2), body);
        c = mix(c, vec3(1.0, 0.93, 0.68), body * smoothstep(0.16, 0.42, h) * (1.0 - smoothstep(0.6, 1.0, h)));
        float foot = 1.0 - smoothstep(0.04, 0.24, h);
        c = mix(c, vec3(0.12, 0.3, 1.0), foot);
        float a = skin * mix(1.0, 0.55, foot) * (1.0 - 0.55 * body * (1.0 - smoothstep(0.1, 0.34, h)));
        gl_FragColor = vec4(c * a * 1.15, a * 0.6);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.0165, 0.029).translate(0, 0.0145, 0), material);
  mesh.renderOrder = 5;
  mesh.raycast = () => {};
  return { mesh, u: material.uniforms };
}

// The mark the smoke makes, foot to tip, as the owner sees it.
const MARK = new THREE.CatmullRomCurve3([[0, 0.0135], [0, 0.0185], [0.0034, 0.0225], [0.0076, 0.0275], [0.0066, 0.0335], [0, 0.0365], [-0.0064, 0.034], [-0.008, 0.029]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(89);

export default {
  id: 'matches',
  area: 'library',
  place: 'on the hearth, at its side, or on the reading table',
  line: 'Matches. They have never run out',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    shade(g, L / 2, W / 2, 0.8);
    // The sleeve: one card folded round, blue paper on it, the label over the top.
    const sleeve = group(g);
    const blue = mat('#1E3E72', { rough: 0.6 });
    const skinOf = new THREE.ExtrudeGeometry(shape(roundRect(W, H, 0.0011), [new THREE.Path(roundRect(W - CARD * 2, H - CARD * 2, 0.0006).getPoints(4).reverse())]), { depth: L - 0.0004, bevelEnabled: true, bevelSize: 0.00015, bevelThickness: 0.0002, bevelSegments: 2, curveSegments: 5 });
    put(sleeve, skinOf.translate(0, 0, -(L - 0.0004) / 2).rotateY(Math.PI / 2), blue, [0, H / 2, 0]);
    // Plain grey card inside, seen where the tray has left it.
    put(sleeve, new THREE.PlaneGeometry(L - 0.0004, W - CARD * 2 - 0.0004).rotateX(-Math.PI / 2), mat('#4A3E30', { rough: 1, shine: 0.3 }), [0, 0.00098, 0]);
    // Its glow from within shows the matches lying there, dark against it.
    const within = canvasTex(256, 172, (pen, w, h) => {
      const r = pen.createRadialGradient(w * 0.6, h / 2, 0, w * 0.6, h / 2, w * 0.5);
      r.addColorStop(0, '#FFFFFF');
      r.addColorStop(0.5, '#8A8A8A');
      r.addColorStop(1, '#000000');
      pen.fillStyle = r;
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = 'rgba(0,0,0,0.8)';
      for (let k = 0; k < 9; k += 1) pen.fillRect(18, 14 + k * 17 + 4 * hash(k), w - 36, 6);
    });
    const paper = mat('#B9A98C', { map: canvasTex(512, 344, label), rough: 0.62, shine: 0.62 });
    if (!LOW) { paper.emissive.set('#FF5E14'); paper.emissiveMap = within; paper.emissiveIntensity = 0; }
    const top = new THREE.PlaneGeometry(L - 0.0014, W - 0.0016).rotateX(-Math.PI / 2);
    put(sleeve, top, paper, [0, H + 0.00025, 0]);
    // The printed lamp and its beams.
    const beam = put(sleeve, top, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, map: canvasTex(512, 344, (pen, w, h) => {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, w, h);
      const r = pen.createRadialGradient(118, 105, 2, 118, 105, 92);
      r.addColorStop(0, '#FFE9A0');
      r.addColorStop(0.25, '#C98A30');
      r.addColorStop(1, '#000000');
      pen.fillStyle = r;
      for (const far of [[36, 74, 36, 132], [200, 74, 200, 132]]) { pen.beginPath(); pen.moveTo(118, 101); pen.lineTo(far[0], far[1]); pen.lineTo(far[2], far[3]); pen.lineTo(118, 109); pen.fill(); }
      disc(pen, 118, 105, 17);
    }) }), [0, H + 0.0004, 0]);
    beam.renderOrder = 2;
    beam.raycast = () => {};
    const rough = mat('#FFFFFF', { map: canvasTex(512, 116, striker), rough: 0.95, shine: 0.7 });
    for (const k of [1, -1]) put(sleeve, new THREE.PlaneGeometry(L - 0.002, H - 0.0036), rough, [0, H / 2, k * (W / 2 + 0.00025)], [0, k > 0 ? 0 : Math.PI, 0]);
    // The tray and those that stay in it.
    const tray = group(g, [AJAR, 0, 0]);
    const pile = crew(tray);
    // Straw card and split aspen, both with a run of fibres in them.
    const grain = tiled(canvasTex(256, 256, (pen, w, h) => {
      pen.fillStyle = '#F4EEE2';
      pen.fillRect(0, 0, w, h);
      cloud(pen, w, h, 14, 'rgba(120,80,40,', 0.2, 5);
      for (let k = 0; k < 170; k += 1) { pen.fillStyle = hash(k) > 0.4 ? 'rgba(110,70,30,' + 0.3 * hash(k * 3) + ')' : 'rgba(255,252,240,0.5)'; pen.fillRect(hash(k * 1.9) * w, hash(k * 4.7) * h, 14 + 60 * hash(k * 6.3), 1 + hash(k * 8.9)); }
    }));
    grain.repeat.set(26, 26);
    const card = mat('#A8946C', { rough: 0.9, shine: 0.75, map: grain });
    const [tl, tw, th, thick] = [L - 0.001, W - 0.0024, H - 0.0032, 0.0007];
    pile.put(card, block(tl, thick, tw, 0.0002), [0, 0.0014, 0]);
    for (const k of [-1, 1]) {
      pile.put(card, block(tl, th, thick, 0.0002), [0, 0.0012 + th / 2, k * (tw - thick) / 2]);
      pile.put(blue, block(thick, th, tw, 0.0002), [k * (tl - thick) / 2, 0.0012 + th / 2, 0]);
    }
    const aspen = mat('#C9A068', { rough: 0.75, shine: 0.8, map: grain });
    const red = mat('#8E1410', { rough: 0.74, shine: 0.85 });
    const tip = () => new THREE.SphereGeometry(0.00158, 14, 10).scale(1, 1.42, 1);
    const lay = (x, y, z, turn) => {
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      pile.put(aspen, block(STICK, 0.0019, 0.0019, 0.00018), [x, y, z], [0, turn, 0]);
      pile.put(red, tip().rotateZ(-Math.PI / 2), [x + (STICK / 2 + 0.0004) * c, y, z - (STICK / 2 + 0.0004) * s], [0, turn, 0]);
    };
    for (let k = 0; k < 11; k += 1) lay(-0.0005 + 0.0022 * (hash(k * 3) - 0.5), 0.0092 + 0.0007 * hash(k), -0.0143 + k * 0.00286, 0.03 * (hash(k * 7) - 0.5));
    lay(0.0004, 0.0117, -0.0085, 0.09);
    lay(-0.0012, 0.0115, 0.0118, -0.05);
    pile.done();
    // The one that comes out. Its wood chars from the head down, and heals again.
    const hero = group(g);
    const stick = new THREE.CylinderGeometry(0.00134, 0.00134, STICK, 4, 30).rotateY(Math.PI / 4).translate(0, STICK / 2, 0).toNonIndexed();
    stick.computeVertexNormals();
    const high = stick.attributes.position;
    const ink = new THREE.BufferAttribute(new Float32Array(high.count * 3).fill(1), 3);
    stick.setAttribute('color', ink);
    const wood = put(hero, stick, mat('#C9A068', { rough: 0.75, shine: 0.8, tinted: true })).material;
    if (LOW) wood.emissiveIntensity = 0.15;          // or what is burnt would shine
    const headSkin = mat('#8E1410', { rough: 0.74, shine: 0.85 });
    const head = put(hero, new THREE.SphereGeometry(0.0016, 24, 18).scale(1, 1.42, 1), headSkin, [0, STICK + 0.0005, 0]);
    let drawn = -1;
    const char = (k) => {
      if (Math.abs(k - drawn) < 0.004) return;
      drawn = k;
      const line = STICK * (1 - 0.46 * k) + 0.0005;
      for (let i = 0; i < high.count; i += 1) {
        const y = high.getY(i);
        const burnt = k > 0.002 ? clamp((y - line) / 0.004 + 0.5) : 0;
        const toast = k > 0.002 ? clamp((y - line) / 0.011 + 1) : 0;
        ink.setXYZ(i, mix(mix(1, 0.62, toast), 0.035, burnt), mix(mix(1, 0.4, toast), 0.028, burnt), mix(mix(1, 0.24, toast), 0.026, burnt));
      }
      ink.needsUpdate = true;
      headSkin.color.set('#8E1410').lerp(new THREE.Color('#15100E'), clamp(k * 5));
      if (LOW) headSkin.emissive.copy(headSkin.color).multiplyScalar(0.35);
      head.scale.set(1 - 0.16 * k, 1 - 0.1 * k, 1 - 0.2 * k);
    };
    char(0);
    // Fire, its light, and smoke.
    const fire = flame();
    g.add(fire.mesh);
    const near = halo(g, '#FF9A3C', 0.075);
    near.material.depthTest = false;                // or the table would cut it with a straight edge
    const ember = halo(g, '#FF4A14', 0.009);
    const pools = [[0.17, 0.0016, 0.6]].map(([size, y, most]) => {
      const m = put(g, new THREE.CircleGeometry(size / 2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#FF8E36', map: near.material.map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), [0, y, 0]);
      m.raycast = () => {};
      m.renderOrder = 1;
      return { m, most };
    });
    const doze = halo(g, '#FF8A30', 0.1, [0.008, H * 0.8, 0]);
    doze.material.depthTest = false;
    const [STROKE, DOT, WISP] = [90, 9, 48];
    const smoke = motes(g, STROKE + DOT + WISP, '#C9CDD6', { additive: false });
    smoke.points.renderOrder = 6;
    const spark = halo(g, '#FFD070', 0.016);
    const chips = motes(g, 16, '#FFC060');           // what flies off the striker

    const pose = { ...HOME, hop: 0 };
    const state = { count: 0, stage: 0, home: true, size: 0, want: 0, flare: 0, lean: 0, wind: 0, char: 0, burn: 0, asked: 0, gone: 1, hold: 0, smoke: 0, wantSmoke: 0, glow: 0, spark: -1, crackle: 0, chips: 9 };
    const move = (seconds, to, wait, hop = 0, how = ease) => {
      let from = null;
      play.go(seconds, (p) => {
        from ??= { ...pose };
        if (typeof to === 'function') to = to();
        const k = how(p);
        for (const n of Object.keys(to)) pose[n] = mix(from[n], to[n], k);
        pose.hop = hop * bump(p);
      }, wait);
    };
    const pull = (to, seconds, wait, how = ease) => { let from = null; play.go(seconds, (p) => { from ??= tray.position.x; tray.position.x = mix(from, to, how(p)); }, wait); };
    const tap = (at, f = 1500) => sounds.struck(f, { at, of: 'wood', level: 0.05, len: 0.6 });
    const rustle = (at) => { sounds.air(1100, { at, to: 1900, len: 0.36, level: 0.035, q: 0.8, attack: 0.06 }); for (let k = 0; k < 5; k += 1) tap(at + 0.08 + k * 0.055 + 0.02 * hash(k), 1700 + 700 * hash(k * 3)); };
    const top0 = { x: 0.0165, y: H + 0.0003, z: -0.0085, rx: 0, rz: 0 };

    const strike = () => {
      pull(OPEN, 0.55, 0, back);
      rustle(0);
      play.at(0.62, () => { state.home = false; pose.x = tray.position.x + HOME.x; });
      move(0.3, { x: 0.031, y: 0.0135 }, 0.64);
      move(0.42, { x: 0.036, y: 0.0132, rz: 0 }, 0.96, 0.004, back);
      tap(1.3, 1900);
      // Over the side, drawn back, and down the striker.
      const low = { y: 0.0285, z: W / 2 + 0.0405, rx: -2.02 };
      move(0.55, { ...low, x: -0.008, rz: 0.12 }, 1.55, 0.022);
      move(0.2, { x: -0.0125, rz: 0.24 }, 2.12, 0, out);
      move(0.24, { x: 0.0135, rz: -0.22 }, 2.36, 0, (p) => p * p);
      sounds.air(2300, { at: 2.36, to: 5200, len: 0.27, level: 0.1, q: 0.6, attack: 0.03 });
      play.at(2.45, () => { state.chips = 0; });
      play.at(2.5, () => { state.want = 1; state.flare = 1; state.size = 0.4; state.burn = 1; });
      sounds.air(420, { at: 2.52, to: 1500, len: 0.8, level: 0.12, q: 0.5, attack: 0.05 });
      sounds.air(5200, { at: 2.54, to: 2600, len: 0.5, level: 0.035, q: 0.7, attack: 0.03 });
      // A flourish, and up on the lid.
      move(0.7, top0, 2.66, 0.02);
      tap(3.34, 1200);
      play.go(0.4, (p) => { pose.rz = 0.1 * Math.sin(p * 9) * (1 - p); }, 3.36);
    };
    const blow = () => {
      // From a long way off: the breath is heard before it arrives.
      sounds.air(260, { to: 700, len: 1.3, level: 0.06, q: 0.9, attack: 0.7 });
      play.go(0.75, (p) => { state.wind = 1.5 * bump(p); pose.rz = -0.12 * bump(p); }, 0.45);
      sounds.air(340, { at: 1.25, to: 900, len: 0.6, level: 0.09, q: 0.8, attack: 0.2 });
      play.go(0.4, (p) => { state.wind = 3 * ease(p); pose.rz = -0.24 * ease(p); if (p === 1) { state.want = 0; state.size = 0; state.wantSmoke = 1; state.smoke = 0.5; } }, 1.3);
      play.go(0.8, (p) => { state.wind = 3 * (1 - p); pose.rz = -0.24 * (1 - p) * Math.cos(p * 9); }, 1.72);
      sounds.air(5200, { at: 1.72, to: 2400, len: 0.7, level: 0.02, q: 0.8 });
      play.go(1.7, (p) => { state.gone = 0; state.hold = 1.4; state.asked = ease(p); }, 2.0);
      sounds.tone(415, { at: 3.05, to: 440, len: 0.2, level: 0.03, attack: 0.03 });
      sounds.tone(466, { at: 3.3, to: 740, len: 0.42, level: 0.035, attack: 0.04 });
    };
    const relight = () => {
      // A spark at the top of the smoke runs down it to the head. If the mark still hangs there, it goes.
      state.hold = -1;
      play.go(0.75, (p) => { state.spark = p < 1 ? 1 - p * p : -1; }, 0.25);
      sounds.tone(2400, { at: 0.25, to: 700, len: 0.75, level: 0.018, attack: 0.1 });
      sounds.air(4200, { at: 0.3, to: 1500, len: 0.7, level: 0.02, q: 1.5, attack: 0.3 });
      play.at(1.0, () => { state.want = 1; state.flare = 0.7; state.size = 0.3; state.wantSmoke = 0; state.smoke = 0; });
      sounds.air(500, { at: 1.0, to: 1300, len: 0.45, level: 0.09, q: 0.6, attack: 0.03 });
      // It burns backwards, and the wood is new.
      play.at(1.2, () => { state.burn = 0; });
      play.go(1.5, (p) => { state.char = Math.min(state.char, 1 - ease(p)); }, 1.3);
      sounds.tune([0, 4, 7, 12], 0.3, 1046, { at: 1.4, level: 0.014, of: 'glass', len: 0.9 });
      move(0.45, () => ({ rx: 0.8 * bow[0], rz: -0.8 * bow[1] }), 3.0);
      move(0.4, { rx: 0, rz: 0 }, 3.7, 0, back);
      play.at(3.95, () => { state.want = 0; });
      sounds.air(900, { at: 3.98, to: 300, len: 0.16, level: 0.04 });
      // Home, and to bed.
      move(0.5, { x: 0.031, y: 0.0135, z: HOME.z }, 4.2, 0.018);
      tap(4.7, 1900);
      move(0.45, { y: 0.0128, rz: -Math.PI / 2 }, 4.75);
      move(0.25, { x: OPEN + HOME.x, y: HOME.y }, 5.2);
      play.at(5.48, () => { state.home = true; Object.assign(pose, HOME); });
      pull(0, 0.42, 5.6, (p) => p * p * (2.2 - 1.2 * p));
      rustle(5.6);
      sounds.thud(6.0, 0.05, 190);
      play.go(2.4, (p) => { state.glow = bump(p) ** 1.4; }, 6.3);
      sounds.tone(392, { at: 6.5, to: 294, len: 1.5, level: 0.022, attack: 0.4 });
      pull(AJAR, 0.9, 8.8);
      sounds.air(1000, { at: 8.9, to: 1500, len: 0.5, level: 0.015, q: 0.8, attack: 0.15 });
    };
    const bow = [1, 0];
    const at = new THREE.Vector3();

    return {
      group: g,
      line: () => ['Matches. They have never run out', 'It minds a draught. So who is there?', 'Out? It is only thinking'][state.stage],
      click(part, ctx) {
        if (play.busy) return;
        [strike, blow, relight][state.stage]();
        state.stage = (state.stage + 1) % 3;
        state.count += 1;
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = Math.min(dt, 0.1);
        hero.position.set(pose.x + (state.home ? tray.position.x : 0), pose.y + pose.hop, pose.z);
        hero.rotation.set(pose.rx, 0, pose.rz);
        at.set(0, STICK + 0.0004, 0).applyEuler(hero.rotation).add(hero.position);
        const yaw = Math.atan2(ctx.eye.x - at.x, ctx.eye.z - at.z);
        const [rx, rz] = [Math.cos(yaw), -Math.sin(yaw)];
        bow[0] = Math.cos(yaw);
        bow[1] = Math.sin(yaw);
        // The flame, the light it throws, and what it does to the wood.
        state.size += (state.want - state.size) * (1 - Math.exp(-step * (state.want ? 5 : 16)));
        state.flare *= Math.exp(-step * 2.6);
        const restless = ctx.phase === 'flight' || ctx.buzz > 0.05 ? 2 : 1;
        const flick = 1 + (0.05 * Math.sin(t * 11.3) + 0.045 * Math.sin(t * 17.9 + 1) + 0.05 * Math.sin(t * 4.1)) * restless;
        state.lean += (state.wind - state.lean) * (1 - Math.exp(-step * 14));
        const size = state.size * flick * (1 - 0.16 * clamp(state.lean, 0, 3));
        fire.mesh.visible = size > 0.02;
        fire.mesh.position.set(at.x, at.y - 0.0026, at.z);
        fire.mesh.rotation.y = yaw;
        fire.mesh.scale.setScalar(1 + 0.75 * state.flare);
        fire.u.uT.value = t % 600;
        fire.u.uSize.value = clamp(size, 0, 1.08);
        fire.u.uLean.value = state.lean * rx;
        near.position.set(at.x, at.y + 0.009, at.z);
        near.material.opacity = 0.5 * size + 0.5 * state.flare * state.want;
        near.scale.setScalar(0.075 * (1 + 0.7 * state.flare));
        pools[0].m.position.set(at.x, 0.0016, at.z);
        pools[0].m.material.opacity = pools[0].most * size;
        beam.material.opacity = size * (0.62 + 0.38 * Math.sin(t * 1.6)) * (state.home ? 0 : 1);
        if (state.want && state.burn) state.char += (1 - state.char) * (1 - Math.exp(-step * 0.55));
        char(state.char);
        if (state.want && t > state.crackle) { if (state.crackle) sounds.click(0, 0.006, 4200); state.crackle = t + 1.2 + 2.6 * hash(t); }
        // Smoke: a thread that never quite ends, and the mark, which does.
        state.smoke += (state.wantSmoke - state.smoke) * (1 - Math.exp(-step * 2));
        ember.position.copy(at);
        ember.material.opacity = state.smoke * (0.5 + 0.25 * Math.sin(t * 2.2));
        if (state.asked === 1 && state.gone < 1) { if (state.hold > 0) state.hold -= step; else state.gone = Math.min(1, state.gone + step / (state.hold < -0.5 ? 0.6 : 2.6)); }
        const loose = ease(state.gone);
        const puff = (i, x, y, z, wide, k) => smoke.set(i, at.x + rx * x, at.y + y, at.z + rz * x + z, wide, k);
        for (let k = 0; k < STROKE; k += 1) {
          const u = k / (STROKE - 1);
          const spot = MARK[k];
          const seen = clamp((state.asked * 1.15 - u) * 9) * (1 - loose) * (state.gone < 1 ? 1 : 0);
          const stray = 0.00025 + 0.007 * loose;
          puff(k, spot.x + stray * Math.sin(k * 2.4 + t * 0.9) + 0.0004 * Math.sin(t * 1.4 + u * 7), spot.y + stray * Math.cos(k * 1.7 + t * 0.7) + 0.012 * loose, 0, 0.0025 + 0.0011 * Math.sin(u * 11 - t * 1.3) ** 2 + 0.0008 * hash(k) + 0.005 * loose, (0.26 + 0.2 * hash(k * 3)) * seen);
        }
        for (let k = 0; k < DOT; k += 1) puff(STROKE + k, 0.0006 * Math.sin(k * 2.4), 0.0088 + 0.0006 * Math.cos(k * 2.4) + 0.01 * loose, 0, 0.0036 + 0.004 * loose, 0.4 * clamp(state.asked * 8) * (1 - loose) * (state.gone < 1 ? 1 : 0));
        const reach = mix(0.0065, 0.046, loose);
        const thread = (p) => 0.0042 * p * Math.sin(p * 7 - t * 1.5) * loose;
        for (let k = 0; k < WISP; k += 1) {
          const p = (t * 0.22 + k / WISP) % 1;
          puff(STROKE + DOT + k, thread(p), 0.001 + p * reach, 0, 0.0021 + 0.0034 * p * loose, 0.34 * state.smoke * (1 - p) ** 0.8);
        }
        smoke.done();
        state.chips = Math.min(9, state.chips + step);
        chips.points.visible = state.chips < 0.9;
        if (chips.points.visible) {
          for (let k = 0; k < chips.n; k += 1) {
            const [age, last] = [Math.max(0, state.chips - 0.008 * k), 0.3 + 0.4 * hash(k * 3)];
            const y = 0.009 + (0.05 + 0.13 * hash(k * 5)) * age - 0.42 * age * age;
            chips.set(k, -0.012 + 0.0018 * k + (0.03 + 0.1 * hash(k * 7)) * age, Math.max(0.0015, y), W / 2 + 0.001 + (0.03 + 0.09 * hash(k * 9)) * age, 0.0022, age > 0 ? clamp(1.4 * (1 - age / last)) : 0);
          }
          chips.done();
        }
        spark.visible = state.spark >= 0;
        if (spark.visible) { spark.position.set(at.x + rx * thread(state.spark), at.y + state.spark * 0.046, at.z + rz * thread(state.spark)); spark.material.opacity = 0.75 + 0.25 * Math.sin(t * 40); }
        if (!LOW) paper.emissiveIntensity = 2.8 * state.glow;
        doze.material.opacity = 0.5 * state.glow;
      },
    };
  },
};
