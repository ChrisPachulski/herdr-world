// A brass cylinder key with a worn bow, its thin silver chain heaped beside it: the key of the ship
// herself. Touched, it warms, light runs up through its teeth, it stands on its tip and casts about
// like a water diviner, then lies level on the air and points to the console. Touched again it finds a
// keyhole of light, goes in and turns, and a small blue door opens a crack on somewhere warm. A third
// time it goes cold and drops, its chain running after it. In flight it glows by itself, slowly.
import { THREE, mat, metals, lit, cut, shape, circle, put, group, shade, halo, motes, clockwork, sounds, canvasTex, dataTex, cloud, scratch, hash, mix, ease, bump, back, clamp, disc, ring, join, TAU } from './craft.js';

const MID = 0.028;                                  // from its tip to where it balances
const LINKS = 72;
const PITCH = 0.0043;                               // from one link's middle to the next
const HOLE = [0, 0.062, -0.014];                    // the keyhole of light
const FACING = 0.72;                                // how far its door is turned to the right
const DOOR = { left: -0.048, right: 0.013, low: -0.056, high: 0.052 };
const WARM = 15;                                    // seconds it waits in the air to be asked again

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// The way it lies for a tip that points along one line and a face turned to another.
function aim(tip, face) {
  const y = tip.clone().normalize().negate();
  const z = face.clone().addScaledVector(y, -face.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z));
}

// Its outline: tip at the bottom, teeth to the right, a bow worn a little out of true.
function outline() {
  const points = [[0.0004, 0], [0.0012, 0.0008], [0.0013, 0.0052], [0.0037, 0.0086], [0.0037, 0.0092], [0.0019, 0.0116], [0.0019, 0.0124], [0.003, 0.0141], [0.003, 0.0147], [0.0012, 0.0172], [0.0012, 0.018], [0.0035, 0.0209], [0.0035, 0.0214], [0.0022, 0.0232], [0.0022, 0.024], [0.0042, 0.0266], [0.0042, 0.029], [0.0056, 0.0293], [0.006, 0.0299], [0.006, 0.0326]];
  for (let k = 0; k <= 44; k += 1) {
    const a = -1.05 + (k / 44) * (Math.PI + 2.1);
    const r = 0.0124 * (1 + 0.035 * Math.cos(3 * (a - Math.PI / 2))) - 0.0003 * Math.max(0, Math.cos(a - 0.7)) ** 6;
    points.push([Math.cos(a) * r, 0.0444 + Math.sin(a) * r]);
  }
  points.push([-0.006, 0.0326], [-0.006, 0.0299], [-0.0056, 0.0293], [-0.0042, 0.029], [-0.0042, 0.0046], [-0.0034, 0.0022], [-0.0012, 0]);
  return points;
}

// What is cut into its face, drawn once in colour and once in depth.
function engrave(pen, w, h, ink, light) {
  const at = (x, y) => [(x / 0.027 + 0.5) * w, (1 - y / 0.0585) * h];
  const s = w / 0.027;
  const px = w / 512;
  pen.lineCap = 'round';
  for (const [x, wide] of [[-0.0024, 0.0011], [-0.0002, 0.0007]]) {
    pen.strokeStyle = ink; pen.lineWidth = wide * s;
    pen.beginPath(); pen.moveTo(...at(x, -0.002)); pen.lineTo(...at(x, 0.0285)); pen.stroke();
    if (light) { pen.strokeStyle = light; pen.lineWidth = 2; pen.beginPath(); pen.moveTo(...at(x + wide / 2, 0)); pen.lineTo(...at(x + wide / 2, 0.0285)); pen.stroke(); }
  }
  pen.strokeStyle = ink; pen.fillStyle = ink;
  const [cx, cy] = at(0, 0.0425);
  const round = (x, y, r, wide) => { pen.lineWidth = wide * px; pen.beginPath(); pen.arc(cx + x * s, cy - y * s, r * s, 0, TAU); pen.stroke(); };
  round(0, 0, 0.0056, 4); round(0, 0, 0.0049, 2); round(-0.0012, 0.0006, 0.0024, 3); round(0.0021, -0.0017, 0.0013, 3); round(0.0019, 0.0021, 0.0009, 2.5);
  for (const [x, y, r] of [[-0.0012, 0.0006, 0.0008], [0.0021, -0.0017, 0.0004], [-0.0027, -0.0027, 0.0005], [0.0005, 0.0041, 0.0004]]) { pen.beginPath(); pen.arc(cx + x * s, cy - y * s, r * s, 0, TAU); pen.fill(); }
  pen.font = '700 ' + Math.round(27 * px) + 'px Georgia, serif';
  pen.textAlign = 'center';
  pen.fillText('TYPE 40', ...at(0, 0.0341));
  pen.lineWidth = 2 * px;
  for (const [a, b] of [[0.4, 0.0049], [2.5, 0.0049], [4.1, 0.0049]]) { pen.beginPath(); pen.moveTo(cx - 0.0012 * s + Math.cos(a) * 0.0024 * s, cy - 0.0006 * s + Math.sin(a) * 0.0024 * s); pen.lineTo(cx + Math.cos(a) * b * s, cy + Math.sin(a) * b * s); pen.stroke(); }
}

// Its brass, which can be made to glow from the tip up and to end at the sheet of light it goes into.
function hotBrass() {
  const map = canvasTex(512, 1024, (pen, w, h) => {
    pen.fillStyle = '#A8793A'; pen.fillRect(0, 0, w, h);
    cloud(pen, w, h, 22, 'rgba(62,32,10,', 0.36, 5);
    cloud(pen, w, h, 9, 'rgba(236,186,96,', 0.2, 9);
    // Dark where no thumb reaches, bright at the rim and where the engraving is rubbed.
    const thumb = pen.createRadialGradient(w / 2, h * 0.241, 0, w / 2, h * 0.241, 236);
    for (const [k, ink] of [[0, 'rgba(244,196,110,0.4)'], [0.5, 'rgba(120,72,26,0.12)'], [0.84, 'rgba(58,30,8,0.6)'], [0.95, 'rgba(90,52,16,0.3)'], [1, 'rgba(255,220,140,0.5)']]) thumb.addColorStop(k, ink);
    pen.fillStyle = thumb; disc(pen, w / 2, h * 0.241, 236);
    engrave(pen, w, h, 'rgba(48,26,8,0.82)', 'rgba(255,232,170,0.6)');
    for (let k = 0; k < 150; k += 1) scratch(pen, w, h, k, hash(k) > 0.5 ? 'rgba(255,236,180,0.3)' : 'rgba(60,34,12,0.26)');
  });
  const deep = dataTex(256, 512, (pen, w, h) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, h); engrave(pen, w, h, '#404040', null); });
  const m = mat('#FFFFFF', { map, rough: 0.36, metal: 0.95, shine: 0.62 });
  m.bumpMap = deep;
  m.bumpScale = 2.4;
  m.transparent = true;                             // drawn after its door, which it stands before
  const u = { uHeat: { value: 0 }, uRun: { value: 1 }, uCut: { value: -1 }, uCold: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vKey;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKey = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vKey; uniform float uHeat; uniform float uRun; uniform float uCut; uniform float uCold;')
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'if (vKey.y < uCut) discard;',
        'float front = uRun * 0.075;',
        'float lit = smoothstep(front, front - 0.012, vKey.y);',
        'float teeth = smoothstep(0.034, 0.02, vKey.y) * (0.45 + 0.55 * smoothstep(-0.003, 0.003, vKey.x)) + 0.14;',
        'float edge = exp(-pow((vKey.y - front) / 0.004, 2.0)) * step(uRun, 0.999);',
        'float rim = uCut > 0.0 ? exp(-(vKey.y - uCut) / 0.0016) : 0.0;',
        'diffuseColor.rgb *= 1.0 - 0.88 * clamp(1.4 * teeth * lit * uHeat, 0.0, 1.0);',
        'totalEmissiveRadiance += mix(vec3(0.9, 0.1, 0.005), vec3(1.0, 0.27, 0.02), uHeat) * (teeth * lit * uHeat * 1.15 + edge * 2.2 * min(1.0, uHeat * 3.0)) + vec3(1.0, 0.8, 0.45) * rim * 2.5 + vec3(0.12, 0.3, 0.5) * uCold;',
      ].join('\n'));
  };
  m.customProgramCacheKey = () => 'find-doorkey';
  return { m, u };
}

// The little door: blue, its panels and panes drawn in light.
function drawDoor(pen, w, h) {
  const g = pen.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#123A78'); g.addColorStop(0.5, '#0C2A5C'); g.addColorStop(1, '#081C40');
  pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8FC4FF'; pen.lineWidth = 4; pen.strokeRect(4, 4, w - 8, h - 8);
  for (let row = 0; row < 4; row += 1) for (let col = 0; col < 2; col += 1) {
    const [x, y, pw, ph] = [w * (0.1 + col * 0.42), h * (0.045 + row * 0.24), w * 0.37, h * 0.2];
    if (row === 0) {
      pen.fillStyle = '#FFD890'; pen.fillRect(x, y, pw, ph);
      pen.fillStyle = 'rgba(255,255,240,0.6)'; pen.fillRect(x, y + ph * 0.5, pw, ph * 0.5);
      pen.strokeStyle = '#0C2A5C'; pen.lineWidth = 5;
      pen.beginPath(); for (const k of [1, 2]) { pen.moveTo(x + (pw * k) / 3, y); pen.lineTo(x + (pw * k) / 3, y + ph); } pen.moveTo(x, y + ph / 2); pen.lineTo(x + pw, y + ph / 2); pen.stroke();
    } else {
      pen.fillStyle = 'rgba(2,10,30,0.45)'; pen.fillRect(x, y, pw, ph);
      pen.strokeStyle = 'rgba(130,190,255,0.85)'; pen.lineWidth = 2.5; pen.strokeRect(x, y, pw, ph);
      pen.strokeStyle = 'rgba(130,190,255,0.3)'; pen.strokeRect(x + 7, y + 7, pw - 14, ph - 14);
    }
  }
}

export default {
  id: 'doorkey',
  area: 'console',
  place: 'on the landing just inside the doors, by the frame',
  line: 'Spare key. She knows whose it is',
  build() {
    const g = new THREE.Group();
    const play = clockwork();
    const silver = metals.silver();
    const { m: brass, u } = hotBrass();
    const under = shade(g, 0.03, 0.012, 0.6, [-0.03, 0.004]);
    under.rotation.y = 0.45;
    shade(g, 0.034, 0.028, 0.4, [0.03, -0.004]);

    // The key, hung from where it balances.
    const key = group(g);
    const body = group(key, [0, -MID, 0]);
    const own = (geometry) => { const [p, uv] = [geometry.attributes.position, geometry.attributes.uv]; for (let k = 0; k < p.count; k += 1) uv.setXY(k, p.getX(k) / 0.027 + 0.5, p.getY(k) / 0.0585); return geometry; };
    const eye = [0, 0.0523];
    const blank = own(cut(shape(outline(), [circle(0.0024, ...eye)]), 0.0022, 0.0004, 12).translate(0, 0, -0.0011));
    const rims = [1, -1].map((side) => own(new THREE.TorusGeometry(0.0062, 0.0004, 5, 34).translate(0, 0.0425, side * 0.0011)));
    put(body, join([blank, ...rims]), brass).renderOrder = 6;
    const loop = put(body, new THREE.TorusGeometry(0.0036, 0.00048, 6, 28), silver, [0, 0.0553, 0]);
    const glint = halo(body, '#FFF0C8', 0.02, [-0.0085, 0.0525, 0.0016], 0);
    const glow = halo(key, '#FF9A3C', 0.075, [0, -0.012, 0], 0);

    // The chain: links that hang, drag and heap, each a quarter turned from the last.
    const chain = new THREE.InstancedMesh(new THREE.TorusGeometry(0.00135, 0.00036, 4, 8).scale(1.55, 1, 1), silver, LINKS);
    chain.frustumCulled = false;
    g.add(chain);
    const now = Array.from({ length: LINKS }, (_, k) => {
      const a = (k / LINKS) * TAU;
      const r = 0.017 + 0.007 * Math.sin(a * 2 + 0.6) + 0.004 * Math.sin(a * 5);
      const far = Math.sin(a / 2) ** 0.5;
      return V(0.012 + far * 0.024 + Math.cos(a * 2 + 2.4) * r * far, 0.001, -0.012 + far * 0.012 + Math.sin(a * 2 + 2.4) * r * 0.8 * far);
    });
    const was = now.map((p) => p.clone());
    const high = new Float32Array(LINKS).fill(0.001);
    const [hang, d, q, m4, one, along, spin] = [V(), V(), new THREE.Quaternion(), new THREE.Matrix4(), V(1, 1, 1), V(1, 0, 0), new THREE.Quaternion()];
    let awake = 1;
    const step = (h) => {
      for (let k = 0; k < LINKS; k += 1) {
        // A link laid over another lies higher.
        let floor = 0.0009;
        for (let j = 0; j < k - 2; j += 1) if (Math.abs(now[j].x - now[k].x) < 0.0021 && Math.abs(now[j].z - now[k].z) < 0.0021) { floor = Math.min(0.0045, high[j] + 0.0011); break; }
        high[k] += (floor - high[k]) * 0.2;
        const down = now[k].y < high[k] + 0.0006;
        const drag = down ? 0.72 : 0.985;
        d.copy(now[k]).sub(was[k]).multiplyScalar(drag);
        was[k].copy(now[k]);
        now[k].add(d);
        now[k].y -= 9.8 * h * h * 0.8;
      }
      for (let n = 0; n < 14; n += 1) {
        now[0].copy(hang);
        for (let k = 0; k < LINKS; k += 1) {
          const [a, b] = [now[k], now[(k + 1) % LINKS]];
          d.copy(b).sub(a);
          const long = d.length() || 1e-6;
          if (long > PITCH || long < PITCH * 0.82) {
            d.multiplyScalar((long - (long > PITCH ? PITCH : PITCH * 0.82)) / long / 2);
            a.add(d); b.sub(d);
          }
          // A link can only be bent so far against the next.
          const c = now[(k + 2) % LINKS];
          d.copy(c).sub(a);
          const wide = d.length() || 1e-6;
          if (wide < PITCH * 1.45) { d.multiplyScalar(((wide - PITCH * 1.45) / wide) * 0.2); a.add(d); c.sub(d); }
        }
        for (let k = 0; k < LINKS; k += 1) if (now[k].y < high[k]) now[k].y = high[k];
      }
      now[0].copy(hang);
      // It hangs down one side of the key, never through it.
      spin.copy(key.quaternion).invert();
      for (let k = 1; k < LINKS; k += 1) {
        d.copy(now[k]).sub(key.position);
        if (d.lengthSq() > 0.0012) continue;
        d.applyQuaternion(spin);
        const y = d.y + MID;
        if (y < 0 || y > 0.053 || Math.abs(d.z) > 0.0024 || Math.abs(d.x) > (y > 0.0326 ? 0.0125 : 0.006)) continue;
        d.z = d.z < 0 ? -0.0024 : 0.0024;
        now[k].copy(d.applyQuaternion(key.quaternion).add(key.position));
      }
    };
    const drawChain = () => {
      for (let k = 0; k < LINKS; k += 1) {
        const [a, b] = [now[(k + LINKS - 1) % LINKS], now[(k + 1) % LINKS]];
        d.copy(b).sub(a).normalize();
        q.setFromUnitVectors(along, d).multiply(spin.setFromAxisAngle(along, k % 2 ? 0.95 : -0.6 + 0.2 * hash(k)));
        chain.setMatrixAt(k, m4.compose(now[k], q, one));
      }
      chain.instanceMatrix.needsUpdate = true;
    };

    // The door in the air, its keyhole first.
    const door = group(g, HOLE, [0, FACING, 0]);
    const [dw, dh] = [DOOR.right - DOOR.left, DOOR.high - DOOR.low];
    const [mx, my] = [(DOOR.left + DOOR.right) / 2, (DOOR.low + DOOR.high) / 2];
    const beyond = lit('#FFFFFF', 1, { transparent: true, opacity: 0, depthWrite: false, map: canvasTex(128, 256, (pen, w, h) => { const l = pen.createRadialGradient(w * 0.7, h * 0.55, 4, w * 0.7, h * 0.55, h * 0.7); l.addColorStop(0, '#FFF6DC'); l.addColorStop(0.35, '#FFCE7A'); l.addColorStop(1, '#D8661E'); pen.fillStyle = l; pen.fillRect(0, 0, w, h);
      // Somewhere warm, with round lamps in its walls and a green light going up its middle.
      for (let row = 0; row < 11; row += 1) for (let col = 0; col < 7; col += 1) { const [x, y] = [(col + (row % 2) * 0.5) * 21 + 3, row * 18 + 6]; const l = pen.createRadialGradient(x, y, 1, x, y, 8); l.addColorStop(0, 'rgba(255,240,196,0.75)'); l.addColorStop(0.75, 'rgba(255,214,140,0.5)'); l.addColorStop(1, 'rgba(190,90,24,0.35)'); pen.fillStyle = l; disc(pen, x, y, 8); }
      const haze = pen.createRadialGradient(w * 0.78, h * 0.5, 4, w * 0.78, h * 0.5, w * 0.5); haze.addColorStop(0, 'rgba(255,244,210,1)'); haze.addColorStop(0.35, 'rgba(255,226,160,0.8)'); haze.addColorStop(1, 'rgba(255,190,100,0)');
      pen.fillStyle = haze; pen.fillRect(0, 0, w, h);
      const [x, y] = [w * 0.8, h * 0.66];
      const tube = pen.createLinearGradient(x - 7, 0, x + 7, 0); tube.addColorStop(0, 'rgba(70,190,160,0.9)'); tube.addColorStop(0.5, 'rgba(226,255,244,1)'); tube.addColorStop(1, 'rgba(70,190,160,0.9)');
      pen.fillStyle = tube; pen.fillRect(x - 6, h * 0.2, 12, h * 0.44);
      pen.fillStyle = '#7A4014';
      pen.beginPath(); pen.moveTo(x - 8, y - 9); pen.lineTo(x + 8, y - 9); pen.lineTo(x + 24, y + 3); pen.lineTo(x + 21, y + 9); pen.quadraticCurveTo(x + 6, y + 14, x + 9, y + 34); pen.lineTo(x - 9, y + 34); pen.quadraticCurveTo(x - 6, y + 14, x - 21, y + 9); pen.lineTo(x - 24, y + 3); pen.closePath(); pen.fill();
      pen.fillStyle = '#A85E20'; pen.fillRect(0, h * 0.8, w, h * 0.2);
      for (let k = 0; k < 6; k += 1) { pen.fillStyle = 'rgba(255,206,120,0.35)'; pen.fillRect(0, h * 0.8 + k * k * 1.6, w, 1.5); }
    }) });
    put(door, new THREE.PlaneGeometry(dw, dh), beyond, [mx, my, 0]).renderOrder = 2;
    const leaf = group(door, [DOOR.left, 0, 0]);
    const blue = lit('#FFFFFF', 1, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, map: canvasTex(256, 452, drawDoor) });
    put(leaf, new THREE.PlaneGeometry(dw, dh), blue, [dw / 2, my, 0]).renderOrder = 3;
    const post = lit('#9CCBFF', 1.1, { transparent: true, opacity: 0, depthWrite: false });
    const frame = new THREE.Path([[DOOR.left, DOOR.low], [DOOR.left, DOOR.high], [DOOR.right, DOOR.high], [DOOR.right, DOOR.low]].map(([x, y]) => new THREE.Vector2(x, y)));
    const e = 0.0016;
    put(door, cut(shape([[DOOR.left - e, DOOR.low - e], [DOOR.right + e, DOOR.low - e], [DOOR.right + e, DOOR.high + e], [DOOR.left - e, DOOR.high + e]], [frame]), 0.0016, 0.0004), post).renderOrder = 4;
    const slot = new THREE.Shape();
    slot.absarc(0, 0.0022, 0.0036, -1.05, Math.PI + 1.05, false);
    slot.lineTo(-0.0033, -0.0078); slot.lineTo(0.0033, -0.0078); slot.closePath();
    const gold = lit('#FFE2A0', 1.3, { transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const hole = put(door, new THREE.ShapeGeometry(slot, 20), gold, [0, 0, 0.0006]);
    hole.renderOrder = 5;
    const star = halo(door, '#FFC060', 0.06, [0, 0, 0.002], 0);
    const spill = halo(door, '#FFA848', 0.17, [0.0, -0.004, 0.004], 0);
    const pool = halo(g, '#FFFFFF', 0.001, [0, 0, 0], 0);
    pool.visible = false;
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.15).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: pool.material.map, color: '#FFA040', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    carpet.position.set(0.012, 0.0016, 0.022);
    carpet.raycast = () => {};
    g.add(carpet);
    const dust = motes(g, 26, '#FFD080');

    ///////////////
    // How it lies, stands and points
    ///////////////
    const normal = V(Math.sin(FACING), 0, Math.cos(FACING));
    const hinge = V(DOOR.left, 0, 0).applyAxisAngle(V(0, 1, 0), FACING).add(V(...HOLE));
    const up = V(0, 1, 0);
    const bowWay = V(0.9, 0.035, -0.43).normalize();
    const lying = { c: V(-0.056, 0.0014, 0.017).addScaledVector(bowWay, MID), q: aim(bowWay.clone().negate(), up) };
    const standing = (yaw) => ({ c: V(-0.008, MID + 0.0012, 0.008), q: aim(V(0, -1, 0), V(Math.sin(yaw), 0, Math.cos(yaw))) });
    const inDoor = (out, roll) => ({ c: V(...HOLE).addScaledVector(normal, MID + out), q: aim(normal.clone().negate(), V(Math.cos(roll) * Math.cos(FACING), Math.sin(roll), -Math.cos(roll) * Math.sin(FACING))) });
    const pose = { c: lying.c.clone(), q: lying.q.clone() };
    const state = { count: 0, heat: 0, want: 0, run: 1, cut: -1, cold: 0, air: 0, open: 0, show: 0, slit: 0, waited: 0, up: false, spill: 0 };
    const console_ = V(-0.55, 0, -0.84);
    const move = (seconds, to, wait, curve = ease, arc = 0) => {
      let from = null;
      let goal = null;
      play.go(seconds, (p) => {
        from ??= { c: pose.c.clone(), q: pose.q.clone() };
        goal ??= typeof to === 'function' ? to() : to;
        const k = curve(p);
        pose.c.lerpVectors(from.c, goal.c, k);
        pose.c.y += arc * bump(p);
        pose.q.slerpQuaternions(from.q, goal.q, k);
      }, wait);
    };
    const fall = (wait = 0) => {
      state.up = false;
      state.want = 0;
      play.go(0.5, (p) => { state.cold = 0.8 * bump(p); }, wait);
      for (const [k, f] of [5200, 4700, 5600].entries()) sounds.click(wait + 0.05 + k * 0.13, 0.025, f);
      play.go(0.45, (p) => { state.air = 1 - p; }, wait);
      move(0.26, () => { const s = standing(0.5); return { c: s.c.setY(MID + 0.002), q: s.q }; }, wait + 0.45, (p) => p * p);
      move(0.3, lying, wait + 0.71, (p) => p * p);
      // It lands on its tip, slaps down flat, and chatters.
      play.go(0.34, (p) => { pose.c.y = lying.c.y + 0.0045 * Math.abs(Math.cos(p * Math.PI * 2.5)) * (1 - p) * clamp(p * 9); }, wait + 1.02);
      // The chain is thrown out from under it and heaps where it likes.
      play.at(wait + 0.8, () => { for (let k = 1; k < LINKS; k += 1) { const near = clamp(1 - now[k].distanceTo(hang) / 0.05); was[k].x -= near * (0.0025 + 0.002 * hash(k + state.count)); was[k].z -= near * 0.0024 * Math.sin((k / LINKS) * TAU + state.count); } });
      sounds.struck(2350, { at: wait + 0.71, of: 'tin', len: 0.5, level: 0.05 });
      sounds.struck(1720, { at: wait + 1.01, of: 'tin', len: 0.9, level: 0.07 });
      sounds.thud(wait + 1.01, 0.04, 160);
      for (const k of [0.13, 0.22, 0.28]) sounds.struck(1900, { at: wait + 1.01 + k, of: 'tin', len: 0.3, level: 0.03 });
      for (let k = 0; k < 16; k += 1) sounds.struck(5200 + 2400 * hash(k), { at: wait + 0.6 + k * 0.055 + 0.03 * hash(k * 3), of: 'glass', len: 0.12, level: 0.012 });
    };

    const settle = () => {
      hang.set(0, 0.0583 - MID, 0).applyQuaternion(key.quaternion).add(key.position);
    };
    key.position.copy(pose.c);
    key.quaternion.copy(pose.q);
    settle();
    for (let k = 0; k < 45; k += 1) step(1 / 90);
    drawChain();
    door.visible = false;

    return {
      group: g,
      line: () => ['Spare key. She knows whose it is', 'It wants a lock. Any lock', 'Do shut the door after you'][state.count % 3],
      click(part, ctx) {
        if (play.busy) return;
        const n = state.count % 3;
        state.count += 1;
        state.waited = 0;
        if (n === 0) {
          state.up = true;
          state.want = 0.75;
          // The console stands in the middle of the ship.
          g.updateWorldMatrix(true, false);
          const middle = g.worldToLocal(V(0, 0, 0)).setY(0);
          if (middle.length() > 0.5) console_.copy(middle.normalize());
          play.go(0.75, (p) => { state.run = p; });
          sounds.tone(196, { to: 392, len: 0.9, level: 0.05, attack: 0.3, wave: 'triangle' });
          [0, 4, 7, 11, 14].forEach((s, k) => sounds.struck(1046 * 2 ** (s / 12), { at: 0.1 + k * 0.12, of: 'glass', len: 0.7, level: 0.02 }));
          sounds.air(3000, { at: 0.5, to: 1200, len: 0.4, level: 0.02 });
          move(0.7, () => standing(0.5), 0.55, back, 0.006);
          // It casts about, one way and the other.
          play.go(1.7, (p) => { const s = standing(0.5 + 2.3 * Math.sin(p * TAU * 1.25) * (1 - p * 0.35) * ease(clamp(p * 4))); pose.c.copy(s.c); pose.q.copy(s.q); }, 1.3);
          sounds.tone(294, { at: 1.2, to: 311, len: 2, level: 0.035, attack: 0.4, vib: [5, 5], wave: 'triangle' });
          move(0.75, () => ({ c: V(-0.004, 0.046, 0.004), q: aim(console_.clone().setY(-0.12), up) }), 3.05, back);
          play.go(0.75, (p) => { state.air = p; }, 3.05);
          sounds.tone(392, { at: 3.05, to: 587, len: 0.7, level: 0.04, attack: 0.05 });
          sounds.struck(1175, { at: 3.6, of: 'bell', len: 1.4, level: 0.045 });
        }
        if (n === 1) {
          state.up = true;
          state.want = 1;
          play.go(0.5, (p) => { state.slit = back(p); }, 0.35);
          sounds.struck(1568, { at: 0.4, of: 'glass', len: 1.4, level: 0.04 });
          sounds.air(500, { at: 0.3, to: 2400, len: 0.7, level: 0.02, attack: 0.3 });
          play.go(0.4, (p) => { state.air = 1 - p; });
          move(1.0, inDoor(0.017, 0), 0.05, ease, 0.012);
          play.go(0.5, (p) => { state.show = ease(p); }, 1.0);
          const at = (out) => { state.cut = Math.max(-1, out < 0 ? -out : -1); };
          play.go(0.4, (p) => { const out = mix(0.017, -0.026, p * p); const s = inDoor(out, 0); pose.c.copy(s.c); at(out); }, 1.25);
          sounds.ratchet(5, 0.05, { at: 1.42, level: 0.035, f: 3800 });
          const roll = (from, to) => (p) => { const s = inDoor(-0.026, mix(from, to, back(p))); pose.c.copy(s.c); pose.q.copy(s.q); };
          play.go(0.32, roll(0, -1.5), 1.85);
          sounds.click(2.03, 0.09, 1900); sounds.thud(2.05, 0.12, 140);
          play.go(0.85, (p) => { state.open = 0.44 * back(p); state.spill = ease(p); }, 2.3);
          sounds.tone(310, { at: 2.32, to: 420, len: 0.5, level: 0.02, wave: 'sawtooth', band: 900, vib: [17, 30] });
          [0, 7, 12, 16].forEach((s, k) => sounds.tone(262 * 2 ** (s / 12), { at: 2.5 + k * 0.07, len: 1.7, level: 0.03, attack: 0.4 }));
          play.go(0.38, (p) => { state.open = 0.44 * (1 - p * p); state.spill = 1 - p * p; }, 4.25);
          sounds.thud(4.62, 0.13, 120); sounds.click(4.63, 0.06, 1500);
          play.go(0.28, roll(-1.5, 0), 4.8);
          sounds.click(4.93, 0.07, 2100);
          play.go(0.36, (p) => { const out = mix(-0.026, 0.017, ease(p)); const s = inDoor(out, 0); pose.c.copy(s.c); at(out); }, 5.15);
          play.go(0.6, (p) => { state.show = 1 - ease(p); state.slit = 1 - ease(p); }, 5.4);
          sounds.air(2400, { at: 5.4, to: 400, len: 0.6, level: 0.02 });
          move(0.7, () => ({ c: V(0.002, 0.044, 0.012), q: standing(0.35).q }), 5.6, back);
          play.go(0.7, (p) => { state.air = p; }, 5.6);
        }
        if (n === 2) fall();
      },
      frame(t, dt, ctx) {
        const h = Math.min(dt, 0.05);
        play.tick(t);
        // Nobody asks: it lies down again by itself, and the next click goes on from there.
        if (state.up && !play.busy) { state.waited += h; if (state.waited > WARM) { if (state.count % 3 === 2) state.count += 1; fall(); } }
        const flying = ctx.phase && ctx.phase !== 'docked' ? 0.3 + 0.2 * Math.sin(t * 1.25) : 0;
        state.heat += (Math.max(state.want, flying) - state.heat) * (1 - Math.exp(-h * 3.2));
        u.uHeat.value = state.heat * (1 + 0.05 * Math.sin(t * 13) * state.want);
        u.uRun.value = state.run;
        u.uCut.value = state.cut;
        u.uCold.value = state.cold;
        glow.material.opacity = (0.34 * state.heat * state.run + 0.12 * state.cold) * (state.cut > 0 ? 0.3 : 1);

        // Now and then the lamps find its rim.
        glint.material.opacity = 0.75 * bump(clamp(((t * 0.16) % 1) * 9)) ** 2 * (state.up ? 0 : 1);
        // Where it is, with the tremble of a thing that hums, and carried round on its door.
        key.position.copy(pose.c);
        key.quaternion.copy(pose.q);
        key.position.y += Math.sin(t * 1.9) * 0.0018 * state.air;
        if (state.air > 0) key.quaternion.premultiply(spin.setFromAxisAngle(up, (Math.sin(t * 2.3) * 0.05 + Math.sin(t * 31) * 0.008) * state.air));
        if (state.open > 0) {
          spin.setFromAxisAngle(up, state.open);
          key.position.sub(hinge).applyQuaternion(spin).add(hinge);
          key.quaternion.premultiply(spin);
        }
        const flat = Math.abs(V(0, 0, 1).applyQuaternion(key.quaternion).y);
        loop.rotation.y = mix(1.5, 0.42, flat);
        under.position.set(key.position.x, under.position.y, key.position.z);
        under.scale.x = mix(0.4, 1, flat);
        under.material.opacity = 0.6 * clamp(1 - (key.position.y - 0.002) / 0.05, 0.25, 1);

        // The door and what comes out of it.
        door.visible = state.slit > 0.001 || state.show > 0.001;
        leaf.rotation.y = state.open;
        hole.visible = state.open < 0.05;
        hole.scale.setScalar(Math.max(0.001, state.slit));
        gold.opacity = clamp(state.slit);
        star.material.opacity = 0.7 * clamp(state.slit) * (0.9 + 0.1 * Math.sin(t * 11)) * (1 - 0.6 * state.spill);
        beyond.opacity = state.open > 0.002 ? state.show : 0;
        blue.opacity = 0.93 * state.show;
        post.opacity = state.show;
        spill.material.opacity = 0.6 * state.spill;
        carpet.material.opacity = 0.5 * state.spill;
        for (let k = 0; k < dust.n; k += 1) {
          const p = (t * (0.22 + 0.2 * hash(k)) + hash(k * 3)) % 1;
          const side = (hash(k * 7) - 0.3) * 0.03;
          dust.set(k, HOLE[0] + normal.x * p * 0.07 + side, HOLE[1] - 0.03 + 0.07 * hash(k * 5) + 0.012 * Math.sin(p * 5 + k), HOLE[2] + normal.z * p * 0.07, 0.0016 + 0.0016 * hash(k * 9), state.spill * bump(p));
        }
        dust.done();

        // The chain moves only while there is something to run after.
        d.copy(hang);
        settle();
        if (play.busy || d.distanceToSquared(hang) > 1e-9) awake = 1.6;
        if (awake > 0) {
          awake -= h;
          const n = Math.max(1, Math.ceil(h * 90));
          const goal = hang.clone();
          const start = d.clone();
          for (let k = 1; k <= n; k += 1) { hang.lerpVectors(start, goal, k / n); step(1 / 90); }
          drawChain();
        }
      },
    };
  },
};
