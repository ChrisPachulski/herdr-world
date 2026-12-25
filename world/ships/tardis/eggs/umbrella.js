// A black umbrella with a red question mark for its handle, lying along the foot of the wall, furled and
// buttoned. Clicked, it gets up, opens with a whoomph, turns once and leans back on its rim so that one looks
// into it, and it rains in there; clicked again it tilts its head, the rain draws up into a small thundercloud with one flicker in it, and then the sun
// comes out with a hand's breadth of rainbow; a third time it shakes itself dry like a dog, furls,
// buttons itself and lies down. Every second time round the rain falls upward.
import { THREE, mat, metals, lathe, put, group, shade, halo, motes, clockwork, spring, sounds, canvasTex, tiled, scratch, hash, mix, ease, bump, back, out, bounce, clamp, bar, sheet, crew, lit, TAU, LOW } from './craft.js';

const RIBS = 8;
const APEX = 0.842;                                 // where the ribs hang from, above the handle's end
const LONG = 0.52;                                  // a rib
const STAY = 0.26;                                  // a stretcher
const STEPS = 24;
const RED = 0.0125;                                 // half the thickness of the handle
const WEDGE = Math.PI / RIBS;                       // half a gore

// A rib's curve at open o, 0 furled to 1 full: [out from the shaft, height] at s along it.
function ribs(o) {
  const line = [[0.006, APEX]];
  for (let k = 0; k < STEPS; k += 1) {
    const s = (k + 0.5) / STEPS;
    const a = mix(0.012, 1.5 - 0.92 * s ** 1.25, o);
    const [r, y] = line[k];
    line.push([r + Math.sin(a) * LONG / STEPS, y - Math.cos(a) * LONG / STEPS]);
  }
  return (s) => {
    const f = clamp(s) * STEPS;
    const k = Math.min(STEPS - 1, Math.floor(f));
    return [mix(line[k][0], line[k + 1][0], f - k), mix(line[k][1], line[k + 1][1], f - k)];
  };
}
const full = ribs(1);
// How thick the furled cloth is, s down from its top.
const furl = (s) => 0.0085 + 0.0185 * Math.sin(clamp(s / 0.86) * Math.PI / 2) ** 0.8 - 0.05 * Math.max(0, s - 0.86) ** 1.3;

// A grid whose corners are laid again whenever it moves: n pieces of cols by rows.
function moving(n, cols, rows) {
  const g = new THREE.BufferGeometry();
  const count = n * (cols + 1) * (rows + 1);
  const place = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const uv = new Float32Array(count * 2);
  const index = [];
  for (let k = 0, i = 0; k < n; k += 1) for (let b = 0; b <= rows; b += 1) for (let a = 0; a <= cols; a += 1, i += 1) {
    uv.set([a / cols, b / rows], i * 2);
    if (a < cols && b < rows) index.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2);
  }
  g.setAttribute('position', place);
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.6, 0), 0.6);
  return { g, lay(at) {
    for (let k = 0, i = 0; k < n; k += 1) for (let b = 0; b <= rows; b += 1) for (let a = 0; a <= cols; a += 1, i += 1) place.setXYZ(i, ...at(k, a / cols, b / rows));
    place.needsUpdate = true;
    g.computeVertexNormals();
  } };
}

export default {
  id: 'umbrella',
  area: 'corridor',
  place: 'lying along the foot of the wall',
  line: 'An umbrella, with a question',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const under = shade(g, 0.4, 0.045, 0.75);
    const wet = shade(g, 0.27, 0.27, 0);
    const body = group(g);                          // stands, leans and lies down
    const turn = group(body);                       // goes round its own shaft

    // The handle: a red question mark, the dot of it on the shaft, its hook at the foot.
    const red = mat('#980711', { rough: 0.12, shine: 0.95 });
    const dot = 0.1925;
    const mark = [[0, 0.03], [0, 0.05], [-0.006, 0.068], [-0.024, 0.086], [-0.04, 0.106], [-0.045, 0.13], [-0.036, 0.157], [-0.014, 0.176], [0.012, 0.1775], [0.034, 0.163], [0.045, 0.14], [0.045, 0.122]].map(([z, v]) => [0, dot - v, z]);
    const still = crew(turn);
    still.put(red, bar(mark, (t) => RED * (0.8 + 0.2 * Math.sin(Math.PI * clamp(t * 1.1))), 44, 16));
    still.put(red, new THREE.SphereGeometry(RED * 0.86, 18, 12), mark.at(-1));
    still.put(red, new THREE.SphereGeometry(RED * 0.8, 18, 10), mark[0]);
    still.put(red, new THREE.SphereGeometry(0.0155, 22, 14), [0, dot + 0.004, 0]);
    const brass = metals.brass();
    still.put(brass, lathe([[0, 0], [0.0068, 0, 1], [0.0074, 0.003], [0.0062, 0.008], [0.0074, 0.013], [0.0068, 0.016, 1], [0, 0.016]], 28, 2), [0, dot - 0.032, 0]);
    still.put(brass, lathe([[0, 0], [0.0088, 0, 1], [0.0098, 0.0015], [0.0098, 0.004], [0.0084, 0.0055, 1], [0.0082, 0.018, 1], [0.0092, 0.0195], [0.0092, 0.022], [0.0078, 0.024, 1], [0, 0.024]], 32, 2), [0, dot + 0.016, 0]);
    // The shaft: cane, with its knots and its honey colour.
    const cane = canvasTex(64, 512, (pen, w, h) => {
      pen.fillStyle = '#B07A3C';
      pen.fillRect(0, 0, w, h);
      for (let k = 0; k < 90; k += 1) { pen.fillStyle = 'rgba(' + (hash(k) > 0.5 ? '70,34,10,' : '232,182,104,') + 0.16 + ')'; pen.fillRect(hash(k * 3) * w, hash(k * 5) * h, 1 + 2 * hash(k * 7), 40 + 120 * hash(k * 9)); }
      for (const y of [70, 215, 372, 480]) { pen.fillStyle = 'rgba(52,24,8,0.8)'; pen.fillRect(0, y, w, 4); pen.fillStyle = 'rgba(250,210,140,0.6)'; pen.fillRect(0, y + 5, w, 3); }
    });
    still.put(mat('#FFFFFF', { map: cane, rough: 0.28 }), new THREE.CylinderGeometry(0.0058, 0.0062, 0.65, 24, 1, true), [0, 0.535, 0]);
    // Its ferrule, and the cap that holds the cloth.
    still.put(brass, lathe([[0.0105, 0], [0.0112, 0.002], [0.0085, 0.006], [0.0062, 0.009, 1], [0.0058, 0.036], [0.0046, 0.053, 1], [0.0052, 0.054], [0.005, 0.0575], [0, 0.0585]], 32, 2), [0, APEX - 0.001, 0]);
    still.done?.();

    // The cloth: eight gores of midnight silk, question marks woven in, hemmed in red and stitched.
    const weave = canvasTex(512, 768, (pen, w, h) => {
      pen.fillStyle = '#2C2E48';
      pen.fillRect(0, 0, w, h);
      // The sheen, which runs down each gore on both sides of its middle.
      for (const [x, wide, ink] of [[0.27, 0.2, '160,166,214'], [0.7, 0.24, '140,136,196'], [0.5, 0.1, '20,20,44']]) for (let k = 0; k < 24; k += 1) {
        const half = wide * w * (1 - k / 24);
        pen.fillStyle = 'rgba(' + ink + ',0.026)';
        pen.fillRect(x * w - half, 0, half * 2, h);
      }
      for (let y = 0; y < h; y += 3) { pen.fillStyle = 'rgba(190,190,240,' + (0.03 + 0.07 * hash(y)) + ')'; pen.fillRect(0, y, w, 1); }
      for (let x = 0; x < w; x += 3) { pen.fillStyle = 'rgba(8,8,26,' + (0.06 + 0.12 * hash(x + 7)) + ')'; pen.fillRect(x, 0, 1, h); }
      // The question marks, drawn wider toward the top, where the gore is narrow.
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.font = 'bold 74px Georgia, serif';
      for (let j = 0; j < 7; j += 1) {
        const s = 0.24 + j * 0.112;
        const part = full(s)[0] / full(1)[0];
        const many = Math.max(1, Math.round(part * 4.4));
        for (let k = 0; k < many; k += 1) {
          pen.save();
          pen.translate((k + 0.5) / many * w, s * h);
          pen.rotate((j + k) % 2 ? 0.16 : -0.16);
          pen.scale(0.92 / part, 0.92);
          pen.fillStyle = 'rgba(14,14,38,0.5)';
          pen.fillText('?', 2, 3);
          pen.fillStyle = 'rgba(196,198,250,0.62)';
          pen.fillText('?', 0, 0);
          pen.restore();
        }
      }
      // The seams down both sides, and the hem at the foot, piped in the handle's red.
      for (const x of [0, w - 9]) { pen.fillStyle = 'rgba(12,12,30,0.75)'; pen.fillRect(x, 0, 9, h); }
      for (const x of [14, w - 17]) for (let y = 4; y < h; y += 13) { pen.fillStyle = 'rgba(206,204,240,0.7)'; pen.fillRect(x, y, 3, 8); }
      pen.fillStyle = '#B0182A';
      pen.fillRect(0, h - 13, w, 13);
      pen.fillStyle = 'rgba(255,150,140,0.6)';
      pen.fillRect(0, h - 10, w, 3);
      for (let x = 2; x < w; x += 14) { pen.fillStyle = 'rgba(206,204,240,0.75)'; pen.fillRect(x, h - 26, 8, 3); }
    });
    const cloth = mat('#666A80', { map: weave, rough: 0.45, side: THREE.DoubleSide, shine: 0.7 });
    cloth.emissiveMap = weave;
    const own = new THREE.Color('#FFFFFF').multiplyScalar(0.1);
    cloth.emissive.copy(own);
    const gores = moving(RIBS, 10, 12);
    const canopy = put(turn, gores.g, cloth);
    canopy.frustumCulled = false;
    const wires = moving(RIBS * 2, 4, 8);
    const frame = put(turn, wires.g, brass);
    frame.frustumCulled = false;
    const tips = new THREE.InstancedMesh(lathe([[0, -0.004], [0.0026, -0.003], [0.0032, 0], [0.0022, 0.003], [0.0018, 0.009], [0, 0.0095]], 10, 1), brass, RIBS);
    tips.frustumCulled = false;
    turn.add(tips);
    const runner = put(turn, lathe([[0.0066, 0], [0.0092, 0, 1], [0.0096, 0.002], [0.0082, 0.005], [0.0082, 0.018], [0.0104, 0.021], [0.0104, 0.025, 1], [0.0066, 0.025]], 28, 2), brass);
    // The strap about it, and its button.
    const strap = group(turn, [0, APEX - LONG * 0.8, 0]);
    put(strap, lathe([[0.0272, -0.0062], [0.0284, -0.0058], [0.0286, 0], [0.0284, 0.0058], [0.0272, 0.0062]], 40, 2), mat('#8E1420', { rough: 0.4, side: THREE.DoubleSide, shine: 0.7 }));
    const button = put(strap, lathe([[0, 0], [0.0062, 0, 1], [0.0066, 0.0012], [0.0056, 0.0026], [0.0036, 0.0021], [0, 0.0026]], 28), brass, [0.0205, 0, 0.0205], [Math.PI / 2, 0, -Math.PI / 4]);
    button.rotation.set(Math.PI / 2, 0, 0);
    button.position.set(0.0195, 0, 0.0208);
    button.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.68, 0, 0.73));

    // Beads of rain on the silk, on both its faces.
    const BEADS = 44;
    const wetness = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), mat('#C6DCFF', { rough: 0.05, shine: 1.5, glow: '#5C78B0', power: 0.5 }), BEADS);
    wetness.frustumCulled = false;
    wetness.raycast = () => {};
    turn.add(wetness);

    const spot = new THREE.Object3D();
    let laid = '';
    // Lays cloth, ribs and stretchers: open o, wound about the shaft u, the cloth's flap f.
    const lay = (o, u, f) => {
      const key = o.toFixed(4) + u.toFixed(3) + f.toFixed(3) + state.damp.toFixed(2);
      if (key === laid) return;
      laid = key;
      const rib = ribs(o);
      const skin = (k, a, b) => {
        const w = a * 2 - 1;
        const v = 1 - b;                            // the hem is at the picture's foot
        const s = v * (1 - 0.085 * (1 - w * w) * v);
        const d = 1 - Math.abs(w);
        const [r, y] = rib(s);
        const slack = 0.42 * Math.sqrt(Math.max(0, full(s)[0] ** 2 - r * r)) * Math.sin(WEDGE);
        const loose = r * Math.cos(WEDGE) / Math.cos(w * WEDGE) + (slack + f * 0.035 * s * s - 0.011 * s * o * (1 - u)) * (1 - w * w) + 0.0016;
        const angle = (k * 2 + 1 + w) * WEDGE;
        const wound = angle + d * 2.1 * (0.35 + 0.65 * s);
        const tight = furl(s) * (0.44 + 0.56 * d) - (w > 0 ? 0.0009 : 0);
        const [rr, aa] = [mix(loose, tight, u), mix(angle, wound, u)];
        return [Math.sin(aa) * rr, y, Math.cos(aa) * rr];
      };
      gores.lay(skin);
      for (let k = 0; k < BEADS; k += 1) {
        const [x, y, z] = skin(k % RIBS, 0.12 + 0.76 * hash(k * 4.1), 0.04 + 0.7 * hash(k * 6.7));
        const lift = k % 3 ? -0.002 : 0.002;
        const far = Math.hypot(x, z) || 1;
        spot.position.set(x + x / far * lift, y + lift, z + z / far * lift);
        spot.rotation.set(0, 0, 0);
        spot.scale.setScalar(Math.max(0.0001, state.damp * o * (0.0022 + 0.0026 * hash(k * 2.9))));
        spot.updateMatrix();
        wetness.setMatrixAt(k, spot.matrix);
      }
      wetness.instanceMatrix.needsUpdate = true;
      const [mr, my] = rib(0.45);
      const foot = my - Math.sqrt(Math.max(0, STAY * STAY - (mr - 0.009) ** 2));
      runner.position.y = foot - 0.0225;
      wires.lay((k, a, b) => {
        const t = (k % RIBS) * 2 * WEDGE;
        const [r, y] = k < RIBS ? rib(b) : [mix(0.009, mr, b), mix(foot, my, b)];
        const [side, deep] = [Math.cos(a * TAU) * 0.0019, Math.sin(a * TAU) * 0.0019 - 0.002];
        const rr = r + deep * (1 - o);
        return [Math.sin(t) * rr + Math.cos(t) * side, y + deep * o, Math.cos(t) * rr - Math.sin(t) * side];
      });
      const [er, ey] = rib(1);
      const [br] = rib(0.96);
      for (let k = 0; k < RIBS; k += 1) {
        const t = k * 2 * WEDGE;
        const r = mix(er, 0.0175, u);
        spot.position.set(Math.sin(t) * r, ey, Math.cos(t) * r);
        spot.rotation.set(-Math.atan2(er - br, 0.04 * LONG), t, 0, 'YXZ');
        spot.scale.setScalar(1 + 0.5 * o);
        spot.updateMatrix();
        tips.setMatrixAt(k, spot.matrix);
      }
      tips.instanceMatrix.needsUpdate = true;
    };

    // The weather, all of it under the cloth.
    const sky = group(g);
    const DROPS = 110;
    const water = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).scale(0.0024, 0.021, 0.0024), lit('#BFE0FF', 1, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), DROPS);
    const RINGS = 24;
    const rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.84, 1, 20).rotateX(-Math.PI / 2), lit('#A8D0F0', 1, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), RINGS);
    for (const m of [water, rings]) { m.frustumCulled = false; m.raycast = () => {}; sky.add(m); }
    const tint = new THREE.Color();
    for (let k = 0; k < DROPS; k += 1) water.setColorAt(k, tint.setScalar(0));
    for (let k = 0; k < RINGS; k += 1) rings.setColorAt(k, tint.setScalar(0));
    const fallen = Array.from({ length: DROPS }, (_, k) => ({ p: hash(k * 3.3), a: hash(k) * TAU, r: Math.sqrt(hash(k * 7)) * 0.34, on: false }));
    const splash = Array.from({ length: RINGS }, () => ({ age: 9, x: 0, z: 0, y: 0 }));
    let next = 0;
    // The thundercloud: dark below, pale above.
    const PUFFS = 26;
    const inside = group(sky, [0, 0.07, -0.6]);          // the middle of the opened cloth
    const dull = motes(inside, PUFFS, '#535A72', { additive: false });
    const pale = motes(inside, PUFFS, '#C9D0DC', { additive: false });
    const bolt = put(inside, new THREE.ShapeGeometry(new THREE.Shape([[0.006, 0], [-0.016, -0.052], [-0.002, -0.049], [-0.014, -0.108], [0.02, -0.036], [0.006, -0.039], [0.022, 0]].map(([x, y]) => new THREE.Vector2(x, y)))), lit('#FFF2B8', 1.3, { side: THREE.DoubleSide, transparent: true }), [0.01, 0.48, 0.09], [0, 0, 0], 1.25);
    bolt.visible = false;
    const flash = halo(inside, '#CFE0FF', 0.6, [0, 0.52, 0]);
    // The sun, and the rainbow it makes.
    const sun = put(inside, new THREE.SphereGeometry(0.029, 20, 12), lit('#FFD66B', 1.15), [-0.1, 0.5, 0]);
    const warm = halo(inside, '#FFB84A', 0.62, [-0.1, 0.5, 0.01]);
    const heart = halo(inside, '#FFF3C4', 0.2, [-0.1, 0.5, 0.03]);
    const pool = halo(inside, '#FFC670', 0.5, [0, 0.26, 0]);
    const bow = sheet(48, 10, (u, v) => { const [a, r] = [Math.PI * (1 - u), mix(0.105, 0.16, v)]; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
    const hues = new Float32Array(49 * 11 * 3);
    for (let j = 0, i = 0; j <= 10; j += 1) for (let u = 0; u <= 48; u += 1, i += 1) {
      tint.setHSL(mix(0.78, 0, j / 10), 1, 0.46).multiplyScalar(Math.sin(Math.PI * clamp(j / 10)) ** 0.6 * Math.min(1, Math.min(u, 48 - u) / 13));
      hues.set([tint.r, tint.g, tint.b], i * 3);
    }
    bow.setAttribute('color', new THREE.BufferAttribute(hues, 3));
    const rainbow = put(inside, bow, lit('#FFFFFF', 1, { vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0.05, 0.3, 0.04], [-0.45, 0, 0]);
    for (const m of [bolt, sun, rainbow]) m.raycast = () => {};
    const spray = motes(g, 70, '#CFE8FF', { soft: false });

    const state = { step: 0, round: 0, up: 0, open: 0, wound: 1, flap: 0, spin: 0, lean: 0, tilt: 0, face: 0, damp: 0, rain: 0, cloud: 0, clear: 0, sun: 0, bow: 0, dry: -1, shake: 0, strap: 1, flick: 0 };
    const sway = spring(0, 11, 0.16);
    const patter = { next: 0 };
    lay(0, 1, 0);

    return {
      group: g,
      line: () => ['An umbrella, with a question', state.round % 2 ? 'Raining up now. It does that' : 'The rain is on the inside', 'Bright spells. Mind the shake'][state.step],
      click(part, ctx) {
        if (play.busy) return;
        const s = state;
        if (s.step === 0) {
          // It turns to whoever is there, gets up, shivers its button open, and opens.
          s.face = ctx?.eye ? Math.max(-0.55, Math.min(0.55, Math.atan2(ctx.eye.x, Math.max(0.3, ctx.eye.z)))) : 0;
          sounds.air(500, { to: 900, len: 0.5, level: 0.03 });
          sounds.struck(300, { at: 0.12, of: 'wood', level: 0.06 });
          play.go(0.95, (p) => { s.up = p < 0.16 ? -0.03 * bump(p / 0.32) : back(clamp((p - 0.16) / 0.84)); if (p === 1) s.up = 1; });
          sounds.thud(0.8, 0.07, 130);
          sounds.click(1.12, 0.06, 2400);
          play.go(0.16, (p) => { s.strap = 1 - p; }, 1.12);
          play.go(0.4, (p) => { s.wound = 1 - ease(p); s.flap = 0.3 * bump(p); }, 1.18);
          sounds.air(260, { at: 1.5, to: 1100, len: 0.24, level: 0.1, attack: 0.1, q: 0.6 });
          sounds.air(190, { at: 1.68, to: 90, len: 0.4, level: 0.2, q: 0.5, kind: 'lowpass' });
          sounds.click(1.74, 0.07, 1800);
          play.go(0.62, (p) => { s.open = p < 1 ? back(p ** 1.5) : 1; s.flap = 0.9 * bump(p) - 0.3 * bump(clamp(p * 2 - 1)); }, 1.48);
          play.go(1.9, (p) => { s.spin = ease(p) * TAU; }, 1.7);
          play.go(1.0, (p) => { s.lean = p < 1 ? back(p) : 1; }, 1.95);
          sounds.thud(2.6, 0.06, 150);
          play.at(1.8, () => sway.push(1.6));
          play.go(1.2, (p) => { s.rain = p; s.damp = p; }, 2.7);
          s.step = 1;
        } else if (s.step === 1) {
          sounds.struck(240, { of: 'wood', level: 0.05 });
          play.go(0.9, (p) => { s.tilt = back(p); });
          play.go(0.8, (p) => { s.rain = 1 - p; }, 0.2);
          play.go(1.3, (p) => { s.cloud = ease(p); }, 0.3);
          sounds.tone(58, { at: 1.75, to: 34, len: 1.7, level: 0.14, wave: 'triangle', vib: [9, 6] });
          sounds.air(150, { at: 1.75, to: 60, len: 1.6, level: 0.13, q: 0.5, kind: 'lowpass' });
          sounds.air(3400, { at: 1.68, to: 800, len: 0.09, level: 0.06 });
          play.go(0.62, (p) => { s.flick = p < 1 ? (p < 0.22 ? 1 : p < 0.36 ? 0.15 : p < 0.62 ? 0.85 : (1 - p) * 1.4) : 0; }, 1.65);
          play.at(1.68, () => sway.push(-0.9));
          play.go(1.5, (p) => { s.clear = ease(p); }, 2.7);
          play.go(1.6, (p) => { s.sun = ease(p); }, 2.9);
          play.go(1.8, (p) => { s.bow = ease(p); }, 3.7);
          sounds.tune([0, 4, 7, 11, 14, 16, 19], 0.13, 784, { at: 3.7, level: 0.03, of: 'glass', len: 1.4 });
          s.step = 2;
        } else {
          play.go(0.5, (p) => { s.sun = 1 - p; s.bow = 1 - p; s.cloud = 1 - p; s.lean = s.tilt = 1 - ease(p); });
          // Wound up first, then shaken from one end to the other.
          play.go(1.25, (p) => { s.shake = p < 1 ? Math.sin(p * p * 64) * 0.55 * bump(p) ** 0.7 : 0; s.flap = Math.sin(p * p * 64 - 1.2) * 0.7 * bump(p); }, 0.45);
          play.go(1.9, (p) => { s.dry = p < 1 ? p : -1; s.damp = 1 - p; }, 0.62);
          for (let k = 0; k < 9; k += 1) sounds.air(520 + 60 * (k % 2), { at: 0.55 + 0.34 * Math.sqrt(k) + 0.012 * k, to: 260, len: 0.1, level: 0.075, q: 0.7 });
          sounds.air(5200, { at: 0.75, to: 3000, len: 0.9, level: 0.02, q: 0.8 });
          play.go(0.6, (p) => { s.open = 1 - ease(p); s.flap = -0.25 * bump(p); }, 1.95);
          sounds.air(900, { at: 1.95, to: 220, len: 0.5, level: 0.08, q: 0.6 });
          sounds.click(2.5, 0.05, 1700);
          play.go(0.55, (p) => { s.wound = ease(p); s.spin = TAU * (1 + ease(p)); }, 2.5);
          sounds.air(1500, { at: 2.55, to: 2400, len: 0.4, level: 0.03 });
          play.go(0.14, (p) => { s.strap = p; }, 3.05);
          sounds.click(3.18, 0.07, 2600);
          play.go(0.95, (p) => { s.up = 1 - bounce(p); }, 3.4);
          for (const [at, l] of [[3.75, 0.1], [4.09, 0.05], [4.26, 0.025]]) { sounds.struck(260, { at, of: 'wood', level: l }); sounds.thud(at, l * 0.7, 110); }
          play.at(4.36, () => { s.spin = 0; s.round += 1; });
          s.step = 0;
        }
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const s = state;
        const d = Math.min(dt, 0.05);
        const off = sway.tick(dt) * 0.22;
        const live = clamp(s.up);
        // Leaning, it rests on its rim, handle held out to the owner.
        const lying = 1.32 * s.lean;
        const [rimR, rimY] = ribs(s.open)(1);
        const heel = Math.max(0, (rimR + 0.004) * Math.sin(lying) - rimY * Math.cos(lying)) * clamp(s.lean * 4);
        const stand = 0.44 * ease(live) + 0.34 * s.lean;
        body.position.set(-0.45 * (1 - s.up), mix(0.0425, 0, live) + 0.02 * bump(live) + 0.012 * Math.abs(s.shake) + heel, stand);
        body.rotation.order = 'YXZ';
        body.rotation.y = s.face * ease(live);
        body.rotation.z = (-Math.PI / 2 - 0.035) * (1 - s.up) + (off * (1 - 0.6 * s.lean) - 0.09 * s.tilt) * live + 0.05 * s.shake;
        body.rotation.x = -lying + off * 0.25 * live;
        // Lying, it rests on its cloth and its cap, and has rolled until the hook touches the floor.
        turn.rotation.y = 0.69 * (1 - ease(live)) - Math.PI / 2 * ease(live) + s.spin + s.shake;
        lay(s.open, s.wound, s.flap);
        strap.visible = s.strap > 0.02;
        strap.scale.set(1 + 0.5 * (1 - s.strap), Math.max(0.05, s.strap), 1 + 0.5 * (1 - s.strap));
        under.material.opacity = 0.75 * (1 - live);
        sky.position.z = stand;
        sky.rotation.y = s.face;
        wet.position.x = -Math.sin(s.face) * 0.5 * s.lean;
        wet.position.z = stand - Math.cos(s.face) * 0.5 * s.lean;
        wet.material.opacity += (Math.max(0.3 * live * clamp(s.open), 0.62 * s.rain) - wet.material.opacity) * (1 - Math.exp(-d * 1.5));

        // Rain: each drop falls from the cloth, rings on the floor and begins again.
        const rising = s.round % 2 === 1;
        const top = 0.38;
        if (s.rain > 0 && t > patter.next) { patter.next = t + 0.05 + 0.09 * Math.random(); sounds.struck(1500 + 1700 * Math.random(), { of: 'glass', level: 0.006 * s.rain, len: 0.12 }); sounds.air(4200, { len: 0.05, level: 0.008 * s.rain }); }
        for (let k = 0; k < DROPS; k += 1) {
          const f = fallen[k];
          f.p += d * (1.55 + 0.5 * hash(k * 13));
          if (f.p >= 1) {
            if (f.on) { Object.assign(splash[next], { age: 0, x: Math.sin(f.a) * f.r, z: Math.cos(f.a) * f.r * 0.45 - 0.5, y: rising ? -1 : 0.003 }); next = (next + 1) % RINGS; }
            f.p %= 1;
            f.a = Math.random() * TAU;
            f.r = Math.sqrt(Math.random()) * 0.32;
            f.on = hash(k * 17) < s.rain;
          }
          const x = Math.sin(f.a) * f.r;
          const roof = top + Math.sqrt(0.16 - x * x);
          const q = f.p * f.p * 0.7 + f.p * 0.3;
          spot.position.set(x, rising ? 0.01 + q * (roof - 0.01) : roof * (1 - q) + 0.01, Math.cos(f.a) * f.r * 0.45 - 0.5);
          spot.rotation.set(0, 0, 0);
          spot.scale.setScalar(f.on ? 1 : 0.0001);
          spot.updateMatrix();
          water.setMatrixAt(k, spot.matrix);
          water.setColorAt(k, tint.setScalar(f.on ? 0.75 * Math.min(1, f.p * 8) : 0));
        }
        for (let k = 0; k < RINGS; k += 1) {
          const f = splash[k];
          f.age += d * 2.4;
          const a = clamp(f.age);
          spot.position.set(f.x, Math.max(0.003, f.y), f.z);
          spot.scale.setScalar(0.004 + 0.034 * out(a));
          spot.updateMatrix();
          rings.setMatrixAt(k, spot.matrix);
          rings.setColorAt(k, tint.setScalar(f.y < 0 ? 0 : 0.6 * (1 - a) ** 1.5));
        }
        for (const m of [water, rings]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }

        // The cloud gathers, darkens, and is thinned to a wisp by the sun.
        for (let k = 0; k < PUFFS; k += 1) {
          const [a, r] = [k * 2.4 + 0.12 * Math.sin(t * 0.3 + k), Math.sqrt((k + 0.5) / PUFFS) * 0.17 * mix(1.7, 1, s.cloud)];
          const [x, z] = [Math.sin(a) * r * 1.15 + 0.07 * s.clear, Math.cos(a) * r * 0.55];
          const y = 0.52 + 0.13 * (hash(k * 9.7) - 0.25) * (1.25 - r / 0.17) + 0.004 * Math.sin(t * 0.9 + k);
          const size = (0.145 + 0.09 * hash(k * 3.7)) * (0.5 + 0.5 * s.cloud);
          dull.set(k, x, y - 0.02, z, size, s.cloud * (1 - s.clear) * 0.95);
          pale.set(k, x, y + 0.045, z + 0.01, size * 0.72, s.cloud * mix(0.24, k % 2 ? 0.34 : 0.06, s.clear));
        }
        dull.done();
        pale.done();
        dull.color.set('#535A72').lerp(tint.set('#E6EEFF'), s.flick * 0.8);
        bolt.visible = s.flick > 0.5;
        flash.material.opacity = s.flick * 0.8;

        // The sun swings up from behind it.
        sun.visible = s.sun > 0.01;
        sun.scale.setScalar(Math.max(0.01, s.sun));
        heart.material.opacity = 0.9 * s.sun;
        sun.position.y = warm.position.y = 0.46 + 0.13 * s.sun;
        heart.position.y = sun.position.y + 0.028;        // toward a standing eye, so it lies over the disc
        warm.material.opacity = s.sun * (0.8 + 0.04 * Math.sin(t * 1.6));
        pool.material.opacity = 0.22 * s.sun;
        rainbow.material.opacity = 0.95 * s.bow * (0.93 + 0.07 * Math.sin(t * 1.1));
        rainbow.scale.setScalar(1.15 + 0.25 * s.bow);
        cloth.emissive.copy(own).add(tint.set('#FFB060').multiplyScalar(0.4 * s.sun)).add(tint.set('#C8D8FF').multiplyScalar(0.7 * s.flick));

        // What it throws off when it shakes: out along the hem, round, and down.
        for (let k = 0; k < spray.n; k += 1) {
          const age = s.dry < 0 ? -1 : s.dry * 1.9 - hash(k * 3.1) * 0.95;
          if (age < 0 || age > 0.62) { spray.set(k, 0, 0, 0, 0, 0); continue; }
          const a = hash(k * 7.7) * TAU + (k % 2 ? 1 : -1) * age * 0.9;
          const r = 0.43 + age * (0.35 + 0.5 * hash(k * 11));
          const y = 0.58 + age * (0.5 + 0.7 * hash(k * 5)) - 3.4 * age * age;
          spray.set(k, Math.sin(a) * r, Math.max(0.004, y), 0.44 + Math.cos(a) * r, 0.006 + 0.005 * hash(k), y > 0.004 ? 0.9 : 0);
        }
        spray.done();
      },
    };
  },
};
