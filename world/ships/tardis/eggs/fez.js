// A fez on the trunks: dark red felt with its nap up, a stitched hem, a silk lining with its maker's label,
// and a black silk tassel on a cord that swings whenever the hat does. The first click and it tips itself
// to the owner. The second and it rises to where a head would be, very pleased with itself, until a pop
// from nowhere knocks it spinning off with a neat smoking hole clean through. The third and a patch of
// somebody's old clothes sews itself on. Three holes, three patches; then it shakes them off, new again.
import { THREE, TAU, LOW, canvasTex, reliefOf, tiled, metals, mat, lathe, put, group, crew, join, shade, halo, motes, clockwork, spring, sounds, clamp, mix, ease, bump, out, back, hash } from './craft.js';

const [R0, R1, H] = [0.086, 0.064, 0.13];           // the brim, the crown, how tall
const wide = (y) => mix(R0, R1, y / H);
const onWall = (a, y, off = 0) => new THREE.Vector3(Math.sin(a) * (wide(y) + off), y, Math.cos(a) * (wide(y) + off));
const SLANT = 0.12;                                 // the shots come from a little above
const HOLES = [{ a: -0.2, y: 0.074 }, { a: 0.5, y: 0.047 }, { a: -0.86, y: 0.054 }];
const BORE = 0.0058;
const STITCHES = 22;
const TASSEL = 0.78;                                // the side it hangs on

// Pressed felt: short hairs every way over a cloudy ground.
function drawFelt(pen, w, h) {
  pen.fillStyle = '#C8C8C8';
  pen.fillRect(0, 0, w, h);
  for (let k = 0; k < w * 6; k += 1) {
    const [x, y, a, l] = [hash(k * 1.7) * w, hash(k * 3.3) * h, hash(k * 5.9) * TAU, 3 + 8 * hash(k * 7.1)];
    const v = Math.round(90 + 165 * hash(k * 9.7));
    pen.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)';
    pen.lineWidth = 0.6 + hash(k * 2.1);
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5 - 2, x + Math.cos(a) * l, y + Math.sin(a) * l);
    pen.stroke();
  }
}
// What the patches are cut from: a brown pinstriped suit, a very long scarf, a spotted bow tie.
const CLOTHS = [
  (pen, w) => {
    pen.fillStyle = '#5A3D28'; pen.fillRect(0, 0, w, w);
    for (let k = 0; k < w; k += 3) { pen.fillStyle = 'rgba(20,10,4,0.28)'; pen.fillRect(0, k, w, 1); }
    for (let k = 8; k < w; k += 21) { pen.fillStyle = '#9DB9CC'; pen.fillRect(k, 0, 2.4, w); }
  },
  (pen, w) => {
    ['#B5532B', '#D9A441', '#6B4A2E', '#8C8F5A', '#C9B79A', '#7A3148'].forEach((c, k) => { pen.fillStyle = c; pen.fillRect(0, (k * w) / 6, w, w / 6 + 1); });
    pen.strokeStyle = 'rgba(30,14,6,0.4)'; pen.lineWidth = 1.4;
    for (let y = 0; y < w; y += 7) for (let x = 0; x < w; x += 8) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 4, y + 5); pen.lineTo(x + 8, y); pen.stroke(); }
  },
  (pen, w) => {
    pen.fillStyle = '#23375E'; pen.fillRect(0, 0, w, w);
    for (let y = 0; y < 6; y += 1) for (let x = 0; x < 6; x += 1) { pen.fillStyle = '#EDE6D2'; pen.beginPath(); pen.arc((x + (y % 2) * 0.5 + 0.25) * w / 6, (y + 0.5) * w / 6, w / 30, 0, TAU); pen.fill(); }
    for (let k = 0; k < w; k += 3) { pen.fillStyle = 'rgba(8,10,24,0.2)'; pen.fillRect(k, 0, 1, w); }
  },
];
function drawLabel(pen, w, h) {
  pen.fillStyle = '#E9DDBE'; pen.fillRect(0, 0, w, h);
  pen.strokeStyle = '#8A6A2C'; pen.lineWidth = 3; pen.strokeRect(9, 9, w - 18, h - 18);
  pen.lineWidth = 1; pen.strokeRect(15, 15, w - 30, h - 30);
  pen.fillStyle = '#5B1218'; pen.textAlign = 'center';
  pen.font = 'italic 600 34px Georgia, serif'; pen.fillText('Tarboosh & Sons', w / 2, h * 0.4);
  pen.font = '17px Georgia, serif'; pen.fillText('HATTERS TO THE UNADVISED', w / 2, h * 0.6);
  pen.font = 'italic 16px Georgia, serif'; pen.fillText('size 7 1/8, both hearts', w / 2, h * 0.8);
}

export default {
  id: 'fez', area: 'wardrobe', place: 'on the trunks of the parlour', line: 'A fez. It is sure that it suits you',
  build() {
    const play = clockwork();
    const g = new THREE.Group();
    const under = shade(g, R0, R0, 0.7);
    const hat = group(g);
    hat.rotation.order = 'YXZ';

    ///////////////
    // The hat
    ///////////////

    const bores = { value: HOLES.map(({ a, y }) => new THREE.Vector4(Math.sin(a), Math.cos(a), y, 0)) };
    const hot = { value: new THREE.Vector3() };
    // Cloth with the holes truly cut through it, scorched round each, and the light caught in its nap.
    const holed = (m, nap) => {
      m.onBeforeCompile = (s) => {
        s.uniforms.uBore = bores;
        s.uniforms.uHot = hot;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHat = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHat;\nuniform vec4 uBore[3];\nuniform vec3 uHot;')
          .replace('#include <color_fragment>', `#include <color_fragment>
          float ember = 0.0;
          for (int i = 0; i < 3; i++) {
            vec4 b = uBore[i];
            if (b.w <= 0.0) continue;
            float along = dot(vHat.xz, b.xy);
            vec2 off = vec2(vHat.x * b.y - vHat.z * b.x, vHat.y - b.z + along * ${SLANT.toFixed(3)});
            float turn = atan(off.y, off.x);
            float d = length(off) + 0.0002 * sin(turn * 5.0 + b.z * 90.0) + 0.0001 * sin(turn * 13.0);
            if (d < b.w) discard;
            diffuseColor.rgb *= mix(0.05, 1.0, smoothstep(b.w * 1.05, b.w * 2.3, d));
            ember += uHot[i] * (1.0 - smoothstep(b.w, b.w * 1.28, d));
          }`)
          .replace('#include <opaque_fragment>', `float edgeOn = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.6);
          outgoingLight += vec3(0.42, 0.055, 0.05) * edgeOn * ${nap.toFixed(2)} + vec3(1.5, 0.3, 0.03) * ember;
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => 'fez-' + nap;
      return m;
    };
    // At the lowest graphics a pictured cloth glows white; these keep the colour they were dyed.
    const dyed = (m) => { if (LOW) m.emissive.copy(m.color).multiplyScalar(0.5); return m; };
    const nap = tiled(canvasTex(256, 256, drawFelt));
    const rise = reliefOf(128, 128, drawFelt, 1.6);
    if (rise) tiled(rise);
    const pleats = canvasTex(1024, 8, (pen, w, h) => { for (let x = 0; x < w; x += 1) { const v = Math.round(178 + 60 * Math.sin((x / w) * TAU * 40) + 16 * hash(x)); pen.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; pen.fillRect(x, 0, 1, h); } });
    const felt = holed(dyed(mat('#820D17', { rough: 1, map: nap, relief: rise, deep: 0.95, shine: 0.85 })), 0.3);
    const silk = holed(dyed(mat('#B98E4C', { rough: 0.4, shine: 0.85, map: pleats })), 0.1);
    // Its texture laid by size, so the nap is one scale over wall and crown.
    const laid = (geometry, flat) => {
      const [p, uv] = [geometry.attributes.position, geometry.attributes.uv];
      for (let k = 0; k < p.count; k += 1) if (flat) uv.setXY(k, p.getX(k) / 0.06, p.getZ(k) / 0.06); else uv.setXY(k, uv.getX(k) * 8, p.getY(k) / 0.06);
      return geometry;
    };
    put(hat, join([
      laid(lathe([[R0 - 0.0034, 0.0008], [R0 - 0.0016, 0], [R0 - 0.0002, 0.0012], [R0 - 0.0002, 0.005], [R0 - 0.0008, 0.0088], [wide(0.0108) - 0.0007, 0.0108, 1], [wide(0.014) - 0.0001, 0.014], [wide(0.05) - 0.0004, 0.05], [wide(0.09) - 0.0004, 0.09], [wide(H - 0.008), H - 0.008], [R1 - 0.0012, H - 0.0028], [R1 - 0.0045, H - 0.0004]], 48, 2)),
      laid(lathe([[R1 - 0.0045, H - 0.0004], [R1 - 0.007, H - 0.0002], [0.036, H - 0.0012], [0.012, H - 0.0016], [0, H - 0.0014]], 48, 2), true),
    ]), felt);
    put(hat, lathe([[0, H - 0.005], [R1 - 0.008, H - 0.005], [R1 - 0.0045, H - 0.01], [wide(0.06) - 0.003, 0.06], [wide(0.018) - 0.003, 0.018]], 40, 2), silk);
    const still = crew(hat);
    const hide = mat('#4A2612', { rough: 0.8 });
    still.put(hide, lathe([[wide(0.02) - 0.0029, 0.02], [wide(0.019) - 0.0044, 0.019], [wide(0.01) - 0.0048, 0.01], [R0 - 0.0045, 0.0016], [R0 - 0.0032, 0.0008]], 48, 2));
    // The maker's label, sewn into the back of the lining.
    const label = new THREE.PlaneGeometry(1, 1, 10, 1);
    { const p = label.attributes.position; for (let k = 0; k < p.count; k += 1) { const [x, y] = [p.getX(k), 0.055 + p.getY(k) * 0.03]; const a = Math.PI - (x * 0.058) / wide(y); const v = onWall(a, y, -0.0038); p.setXYZ(k, v.x, v.y, v.z); } label.computeVertexNormals(); }
    put(hat, label, mat('#FFFFFF', { rough: 0.8, map: canvasTex(384, 200, drawLabel), side: THREE.DoubleSide }));

    // One stitch, laid along x; many of them drawn at once.
    const stitch = new THREE.CylinderGeometry(1, 1, 2, 6, 1, true).rotateZ(Math.PI / 2);
    const holder = new THREE.Object3D();
    const thread = mat('#B4603F', { rough: 0.6 });
    const hem = new THREE.InstancedMesh(stitch, thread, 96);
    for (let k = 0; k < 96; k += 1) {
      const a = (k / 96) * TAU;
      holder.position.copy(onWall(a, 0.0125, 0.0001));
      holder.rotation.set(0, a, 0);
      holder.scale.set(0.0018, 0.00042, 0.0004);
      holder.updateMatrix();
      hem.setMatrixAt(k, holder.matrix);
    }
    hat.add(hem);
    // Stray hairs of the nap, that soften its outline.
    {
      const N = LOW ? 0 : 640;
      const p = new Float32Array(N * 9);
      const n = new Float32Array(N * 9);
      for (let k = 0; k < N; k += 1) {
        const [a, y, l] = [hash(k * 1.1) * TAU, 0.002 + 0.127 * hash(k * 2.3), 0.0008 + 0.0014 * hash(k * 3.7)];
        const [lean, up] = [(hash(k * 5.1) - 0.5) * 0.03, (hash(k * 6.3) - 0.4) * 0.002];
        [onWall(a, y, -0.0004), onWall(a + 0.0022, y, -0.0004), onWall(a + lean, y + up, l)].forEach((v, i) => { p.set([v.x, v.y, v.z], k * 9 + i * 3); n.set([Math.sin(a), 0.2, Math.cos(a)], k * 9 + i * 3); });
      }
      const fuzz = new THREE.BufferGeometry();
      fuzz.setAttribute('position', new THREE.BufferAttribute(p, 3));
      fuzz.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      const m = put(hat, fuzz, mat('#7C0F18', { rough: 1, side: THREE.DoubleSide, opacity: 0.5, shine: 0.5 }));
      m.raycast = () => {};
    }

    ///////////////
    // The tassel
    ///////////////

    const black = mat('#0B0A0E', { rough: 0.36, shine: 1.5 });
    const cordTex = tiled(canvasTex(64, 64, (pen, w) => { pen.fillStyle = '#FFFFFF'; pen.fillRect(0, 0, w, w); pen.strokeStyle = '#55505C'; pen.lineWidth = 9; for (let k = -1; k < 5; k += 1) { pen.beginPath(); pen.moveTo(k * 21.33, 0); pen.lineTo(k * 21.33 + 42.66, w); pen.stroke(); } }));
    cordTex.repeat.set(26, 1);
    const cord = dyed(mat('#1A181F', { rough: 0.4, map: cordTex, shine: 1.8 }));
    const lip = R1 + 0.0012;
    const away = (r, y) => new THREE.Vector3(Math.sin(TASSEL) * r, y, Math.cos(TASSEL) * r);
    still.put(cord, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([away(0, H + 0.0052), away(0.005, H + 0.0044), away(0.014, H + 0.0006), away(0.035, H + 0.0006), away(R1 - 0.008, H + 0.0014), away(R1 - 0.002, H + 0.0008), away(lip, H - 0.003)]), 30, 0.0016, 7));
    still.put(black, lathe([[0.0052, H - 0.0018], [0.0058, H + 0.001], [0.0046, H + 0.0034], [0.0022, H + 0.0062], [0, H + 0.0068]], 20, 3));
    still.done?.();
    const hinge = group(hat, away(lip, H - 0.003).toArray(), [0, TASSEL, 0]);
    const swing = group(hinge);
    swing.scale.setScalar(1.22);
    put(swing, new THREE.CylinderGeometry(0.0016, 0.0016, 0.026, 7, 1, true).translate(0, -0.012, 0), cord);
    put(swing, lathe([[0.0026, -0.0445], [0.0052, -0.042], [0.0062, -0.0345], [0.005, -0.0275], [0.0018, -0.0235], [0, -0.0232]], 20, 3), black);
    const gold = metals.gold();
    put(swing, join([-0.0432, -0.0414, -0.0396].map((y) => new THREE.TorusGeometry(0.0053, 0.00095, 6, 24).rotateX(Math.PI / 2).translate(0, y, 0))), gold);
    const skirt = group(swing, [0, -0.043, 0]);
    // Its threads: each a fine tapering strand with a bend of its own.
    const strands = [];
    for (let k = 0; k < 80; k += 1) {
      const a = k * 2.39996;
      const r = Math.sqrt((k + 0.5) / 80);
      const long = 0.047 + 0.005 * hash(k * 3.1);
      const s = new THREE.CylinderGeometry(0.00052, 0.00042, long, 3, 3, true).translate(0, -long / 2, 0);
      const p = s.attributes.position;
      for (let i = 0; i < p.count; i += 1) {
        const f = Math.max(0, -p.getY(i) / long);
        const spread = r * (0.0042 + 0.0042 * f ** 0.7) + 0.0012 * Math.sin(f * 4 + k) * f;
        p.setXYZ(i, p.getX(i) + Math.cos(a) * spread, p.getY(i), p.getZ(i) + Math.sin(a) * spread);
      }
      strands.push(s);
    }
    put(skirt, join(strands), black);

    ///////////////
    // The patches
    ///////////////

    const patches = HOLES.map(({ a, y }, n) => {
      const holderG = group(hat);
      const cloth = mat('#FFFFFF', { rough: 0.9, map: canvasTex(128, 128, CLOTHS[n]), side: THREE.DoubleSide, shine: 1.3 });
      const spots = [];
      const half = 0.0205;
      const skew = [0.16, -0.12, 0.3][n];
      const at = (side, x, v, off) => {
        const [c, s] = [Math.cos(skew), Math.sin(skew)];
        const [X, Y] = [(x * c - v * s) * half, (x * s + v * c) * half];
        const mid = y - SLANT * wide(y) * (side ? -1 : 1);
        return onWall(a + side * Math.PI + X / wide(mid), mid + Y, off);
      };
      const cuts = [0, 1].map((side) => {
        const geometry = new THREE.PlaneGeometry(2, 2, 9, 9);
        const p = geometry.attributes.position;
        for (let k = 0; k < p.count; k += 1) {
          const [x, v] = [p.getX(k), p.getY(k)];
          const rim = Math.max(Math.abs(x), Math.abs(v));
          const fray = 1 + 0.035 * Math.sin(x * 9 + n) * Math.cos(v * 8) - 0.09 * (Math.abs(x * v) ** 3);
          const w = at(side, x * fray, v * fray, rim > 0.99 ? 0.0002 : 0.0013 + 0.0007 * (1 - rim * rim));
          p.setXYZ(k, w.x, w.y, w.z);
        }
        geometry.computeVertexNormals();
        for (let k = 0; k < STITCHES; k += 1) {
          const q = (k / STITCHES) * 4;
          const [e, f] = [Math.floor(q), ((q % 1) * 2 - 1) * 0.9 + 0.05];
          const [x, v] = [[f, 1], [1, -f], [-f, -1], [-1, f]][e];
          const [from, to] = [at(side, x * (Math.abs(x) > 0.999 ? 0.8 : 0.9), v * (Math.abs(v) > 0.999 ? 0.8 : 0.9), 0.0017), at(side, x * (Math.abs(x) > 0.999 ? 1.09 : 0.98), v * (Math.abs(v) > 0.999 ? 1.09 : 0.98), 0.0004)];
          spots.push({ from, to });
        }
        return geometry;
      });
      const face = put(holderG, join(cuts), cloth);
      const sewn = new THREE.InstancedMesh(stitch, mat(['#E9D9A8', '#F0E4C8', '#E8B04A'][n], { rough: 0.6 }), STITCHES * 2);
      sewn.frustumCulled = false;
      holderG.add(sewn);
      const p = { holder: holderG, face, spots, sewn, down: 0, done: 0 };
      p.set = (down, done) => {
        p.down = down;
        p.done = done;
        holderG.visible = down > 0.001;
        const mid = onWall(a, y, 0);
        // It comes down out of the air in front of the hole, turning flat as it lands.
        const s = Math.max(0.001, back(clamp(down)));
        face.scale.setScalar(s);
        face.position.copy(mid).multiplyScalar(1 - s);
        spots.forEach(({ from, to }, k) => {
          const on = clamp(done * STITCHES - (k % STITCHES));
          holder.position.lerpVectors(from, to, 0.5);
          holder.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), to.clone().sub(from).normalize());
          holder.scale.set(Math.max(1e-6, from.distanceTo(to) * 0.5 * on), 0.00048 * on + 1e-7, 0.00048 * on + 1e-7);
          holder.updateMatrix();
          sewn.setMatrixAt(k, holder.matrix);
        });
        sewn.instanceMatrix.needsUpdate = true;
      };
      p.set(0, 0);
      return p;
    });
    const needle = group(hat);
    put(needle, new THREE.CylinderGeometry(0.0009, 0.00015, 0.032, 8).translate(0, 0.016, 0), metals.silver());
    put(needle, new THREE.TorusGeometry(0.0011, 0.0004, 5, 12).scale(1, 1.9, 1).translate(0, 0.033, 0), metals.silver());
    const tail = put(hat, new THREE.CylinderGeometry(0.00022, 0.00022, 1, 5, 1, true), thread);
    needle.visible = tail.visible = false;
    tail.scale.y = 0.001;

    ///////////////
    // What it does
    ///////////////

    const flash = halo(g, '#FFE2A0', 0.24);
    flash.material.depthTest = false;                // so the hat never cuts it in two
    const smoke = motes(g, 34, '#A79E98', { additive: false });
    const pose = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0 };
    const state = { count: 0, holes: 0, mended: 0, smoke: 0, last: -1 };
    const [outward, side, lagOut, lagSide, squash] = [spring(0.2, 13, 0.13), spring(0, 13, 0.11), spring(0, 19, 0.16), spring(0, 19, 0.16), spring(0, 24, 0.22)];
    const [was, speed, before, push, down, turned, up] = Array.from({ length: 7 }, () => new THREE.Vector3());
    const inverse = new THREE.Quaternion();
    const mouth = new THREE.Vector3();
    const toward = (ctx) => (ctx?.eye ? clamp(Math.atan2(ctx.eye.x, ctx.eye.z), -1.1, 1.1) : 0);

    const tipHat = (yaw) => {
      play.go(2.1, (p) => {
        const [ready, rest] = [bump(clamp(p / 0.2)), 1 - ease(clamp((p - 0.74) / 0.26))];
        const bow = ease(clamp((p - 0.12) / 0.22)) * rest;
        pose.y = 0.062 * bow;
        pose.pitch = -0.16 * ready + 0.72 * bow + 0.05 * Math.sin(p * 16) * bow;
        pose.yaw = yaw * ease(clamp(p / 0.25)) * rest;
        if (p === 1) { squash.push(-1.1); sounds.thud(0, 0.05, 130); }
      });
      sounds.air(700, { to: 1500, len: 0.3, level: 0.045, q: 0.6, at: 0.2 });
      sounds.tone(330, { at: 0.35, to: 494, len: 0.22, level: 0.04, wave: 'triangle' });
      sounds.tone(494, { at: 0.62, to: 415, len: 0.34, level: 0.04, wave: 'triangle' });
      sounds.air(1300, { to: 500, len: 0.3, level: 0.035, q: 0.6, at: 1.6 });
    };
    const shot = (yaw, eye) => {
      const n = state.holes;
      const top = clamp((eye?.y ?? 0.4) * 0.5, 0.15, 0.36);
      play.go(1.2, (p) => { pose.y = top * back(p) - 0.008 * bump(p / 0.15); pose.yaw = yaw * ease(p); pose.pitch = -0.2 * bump(p); });
      // Turned this way and that before a looking glass nobody else can see.
      play.go(2.2, (p) => {
        pose.y = top + 0.008 * Math.sin(p * TAU * 2);
        pose.yaw = yaw + 0.75 * Math.sin(p * TAU) * bump(p) ** 0.4;
        pose.roll = 0.16 * Math.sin(p * TAU * 1.5) * bump(p);
        pose.pitch = -0.62 * bump(p) ** 2;                 // chin up, so its lining shows
      }, 1.2);
      [0, 4, 7, 12, 11, 12].forEach((s, k) => sounds.tone(392 * 2 ** (s / 12), { at: 0.5 + k * 0.34, len: 0.26, level: 0.035, wave: 'triangle', attack: 0.03 }));
      const hit = 3.4;
      play.at(hit, () => {
        bores.value[n].w = BORE;
        hot.value.setComponent(n, 1);
        state.holes = n + 1;
        state.smoke = 1;
        flash.material.opacity = 1;
        outward.push(16);
        side.push(-22);
        sounds.air(1800, { to: 260, len: 0.16, level: 0.15, q: 0.5 });
        sounds.tone(240, { to: 60, len: 0.12, level: 0.13 });
        sounds.tone(1700, { at: 0.05, to: 420, len: 0.75, level: 0.028 });
      });
      play.go(0.95, (p) => {
        pose.y = top * (1 - p * p) + 0.34 * p * (1 - p);
        pose.z = -0.09 * bump(p);
        pose.x = 0.05 * Math.sin(p * TAU);
        pose.pitch = -TAU * out(clamp(p / 0.96));
        pose.yaw = yaw * (1 - p) + TAU * out(p);
        pose.roll = 0.4 * bump(p);
        if (p === 1) { pose.pitch = pose.yaw = 0; squash.push(-2.4); sounds.thud(0, 0.11, 115); }
      }, hit);
      play.go(1.3, (p) => {
        const left = (1 - p) ** 2;
        pose.y = 0.03 * bump(p / 0.24);
        pose.pitch = 0.3 * left * Math.sin(p * 17);
        pose.roll = 0.3 * left * Math.sin(p * 17 + 1.6) * clamp(p * 9);
      }, hit + 0.95);
      for (const [at, l] of [[0.32, 0.06], [0.62, 0.035], [0.84, 0.02]]) sounds.thud(hit + 0.95 + at, l, 140);
    };
    const mend = () => {
      const n = state.mended;
      const p1 = patches[n];
      play.go(0.55, (p) => { p1.set(Math.max(0.002, p), 0); if (p === 1) { squash.push(-0.5); state.smoke = 0; } });
      sounds.air(2400, { to: 700, len: 0.4, level: 0.04, q: 0.5 });
      play.go(3.5, (p) => {
        p1.set(1, p);
        needle.visible = tail.visible = p < 1;
        const q = p * STITCHES;
        const k = Math.min(STITCHES - 1, Math.floor(q));
        const { from, to } = p1.spots[k];
        const f = q - Math.floor(q);
        // In at the edge, out through the cloth, and away on the thread.
        const off = onWall(HOLES[n].a, HOLES[n].y).setY(0).normalize();
        const tipAt = to.clone().lerp(from, ease(f)).addScaledVector(off, 0.017 * bump(f) - 0.002);
        needle.position.copy(tipAt);
        needle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), off.clone().multiplyScalar(0.5).add(new THREE.Vector3(0.6, 0.6, 0)).normalize());
        const eyeAt = new THREE.Vector3(0, 0.033, 0).applyQuaternion(needle.quaternion).add(tipAt);
        const last = p1.spots[Math.max(0, k - 1)].from;
        tail.position.lerpVectors(eyeAt, last, 0.5);
        tail.scale.set(1, eyeAt.distanceTo(last), 1);
        tail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), last.clone().sub(eyeAt).normalize());
        pose.roll = 0.022 * Math.sin(q * TAU) * bump(p);
        if (p === 1) { state.mended = n + 1; pose.roll = 0; }
      }, 0.6);
      for (let k = 0; k < STITCHES; k += 1) { const at = 0.6 + (k / STITCHES) * 3.5; sounds.click(at, 0.022, 4200 + 300 * (k % 2)); sounds.air(2600, { at: at + 0.05, to: 4200, len: 0.09, level: 0.012, q: 1.5 }); }
      // The thread drawn tight, and a small proud shake.
      play.go(0.7, (p) => { pose.y = 0.018 * bump(p); pose.yaw = 0.34 * Math.sin(p * TAU * 2) * (1 - p); if (p === 1) squash.push(-0.7); }, 4.15);
      sounds.struck(1318, { at: 4.2, len: 0.7, level: 0.03 });
      sounds.struck(1760, { at: 4.34, len: 0.9, level: 0.03 });
    };
    // Round like a wet dog: stitches, patches and holes all fly off it.
    const renew = () => {
      play.go(1.9, (p) => {
        pose.y = 0.07 * bump(p);
        pose.yaw = TAU * 3 * ease(p);
        const q = ease(clamp((p - 0.25) / 0.4));
        patches.forEach((m, k) => { m.set(clamp(1 - q * 1.25 + k * 0.1) * (q < 1 ? 1 : 0), 1 - q); });
        for (const b of bores.value) b.w = BORE * (1 - clamp(q * 2));
        if (p === 1) { pose.yaw = 0; squash.push(-1.4); state.holes = state.mended = 0; sounds.thud(0, 0.06, 130); }
      });
      sounds.air(500, { to: 2600, len: 1.0, level: 0.06, q: 0.7, attack: 0.3 });
      sounds.tune([0, 4, 7, 12, 16], 0.1, 1046, { at: 0.8, level: 0.03 });
    };

    return {
      group: g,
      line: () => {
        if (state.holes > state.mended) return 'Somebody objected. It can be mended';
        if (state.mended === 3) return 'More patch than hat. It has had enough';
        if (state.count % 3 === 1) return 'It would look better on a head';
        return state.mended ? 'Good as new, it says. Do say hello' : 'A fez. It is sure that it suits you';
      },
      click(part, ctx) {
        if (play.busy) return;
        if (state.mended === 3) { state.count = 0; renew(); return; }
        const n = state.count % 3;
        state.count += 1;
        if (n === 0) tipHat(toward(ctx));
        if (n === 1) shot(toward(ctx), ctx?.eye);
        if (n === 2) mend();
      },
      frame(t, dt, ctx) {
        play.tick(t);
        const step = clamp(dt, 0.001, 0.05);
        hat.rotation.set(pose.pitch, pose.yaw, pose.roll);
        // However it is turned, its lowest edge never goes under what it stands on.
        up.set(0, 1, 0).applyQuaternion(hat.quaternion);
        const low = R0 * Math.sqrt(Math.max(0, 1 - up.y * up.y)) + H * Math.max(0, -up.y);
        hat.position.set(pose.x, Math.max(pose.y, low), pose.z);
        const s = clamp(squash.tick(dt), -0.12, 0.12);
        hat.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
        under.material.opacity = 0.7 / (1 + hat.position.y * 14);

        // The tassel hangs straight down in the world, trails what the hat does, and never enters the felt.
        inverse.copy(hat.quaternion).invert();
        const top = away(lip, H).applyQuaternion(hat.quaternion).add(hat.position);
        speed.copy(top).sub(was).divideScalar(step);
        was.copy(top);
        push.copy(speed).sub(before).clampLength(0, 1.2).applyQuaternion(inverse);
        before.copy(speed);
        turned.set(0, -1, 0).applyQuaternion(inverse);
        const [so, co] = [Math.sin(TASSEL), Math.cos(TASSEL)];
        const wall = 0.24;
        outward.to = clamp(Math.atan2(turned.x * so + turned.z * co, Math.max(0.12, -turned.y)), wall, 1.5);
        side.to = clamp(Math.atan2(turned.x * co - turned.z * so, Math.max(0.12, -turned.y)), -1.3, 1.3);
        if (state.last >= 0) { outward.push(-(push.x * so + push.z * co) * 6); side.push(-(push.x * co - push.z * so) * 6); }
        // Left alone, it stirs now and then.
        const beat = Math.floor(t / 7);
        if (beat !== state.last) { if (state.last >= 0 && !play.busy) side.push(1.5); state.last = beat; }
        const [o, d] = [outward.tick(dt), side.tick(dt)];
        const o1 = o < wall ? wall + (wall - o) * 0.35 : o;
        swing.rotation.set(-Math.min(o1, 1.7), 0, clamp(d, -1.5, 1.5));
        lagOut.to = -o1; lagSide.to = d;
        const [lo, ls] = [lagOut.tick(dt), lagSide.tick(dt)];
        skirt.rotation.set(clamp(lo + o1, -0.5, 0.06), 0, clamp(ls - d, -0.5, 0.5));

        flash.material.opacity *= Math.exp(-dt * 11);
        for (let k = 0; k < 3; k += 1) hot.value.setComponent(k, hot.value.getComponent(k) * Math.exp(-dt * 0.55));
        state.smoke *= Math.exp(-dt * 0.13);
        if (state.smoke < 0.04) state.smoke = 0;
        const h = HOLES[clamp(state.holes - 1, 0, 2)];
        mouth.copy(onWall(h.a, h.y - SLANT * wide(h.y), 0.001)).applyQuaternion(hat.quaternion).add(hat.position);
        flash.position.copy(mouth);
        for (let k = 0; k < smoke.n; k += 1) {
          const age = (t * 0.36 + k / smoke.n) % 1;
          const curl = Math.sin(age * 9 - t * 0.8) * 0.011 * age;
          smoke.set(k, mouth.x + curl, mouth.y + age * 0.12, mouth.z + 0.004 + 0.012 * age + Math.cos(age * 7 - t * 0.6) * 0.006 * age, 0.007 + 0.026 * age, state.smoke * 0.3 * (1 - age) * clamp(age * 12));
        }
        smoke.done();
      },
    };
  },
};
