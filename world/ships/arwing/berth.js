// The Arwing's berth: the work platform it is climbed from and the hangar's dressing round it, all
// of it ground equipment in one group that stays on the berth when the ship flies (stock.js
// ground). arwing.js builds it beside the hull and hands its group and the gate's leaf on as the
// hull's parts `stand` and `gate`; hull.js canopy() swings the leaf with the way in.
//
// The platform is the hangar's green scissor-lift work stand (frames 21, 22) on the pilot's left: a
// green chassis on casters, three stages of crossed green arms on grey pivots, a ram, the main deck
// on the lift as a closed green tray, and its rolled-out extension deck on two open truss girders
// reaching inboard over the left blade's low front ridge to the padded lip on the nose's shoulder.
// Under the extension's inboard end the lift's closed service column stands on the deck; the
// doorway's box is inside it (plan.js THRESHOLD). The guard rail stands both sides outboard of the
// gate, and the steep stair climbs the lift's outboard end. The dressing is the hangar's (21, 22):
// the blue deck patch with a plain red disc and a plain green bar where the source paints its
// marks, a yellow-and-black hazard stripe ahead of the nose, three hexagonal tanks in gold frames,
// a grey service cart with a green screen, and the hose from the cart to the lift. Every marking is
// a plain shape: no emblem, lettering or logo.
//
// berth(g, m) builds it into `g` and returns { base, leaf }: the ground group, and the gate's leaf
// on its hinge.
import { THREE, std, glow, sign } from '../../../storyboard/rig.js';
import { hinge, ground } from '../stock.js';
import { PAL, batch, lit } from './kit.js';
import { DECK, STAND, STAIR, LIFT, DRESS, SKIN } from './plan.js';

///////////////
// Measures
///////////////

// The height of the pod's flank at x and z, as the hull is lofted from plan.js SKIN: flat over
// the top to its edge, then straight down and out to the shoulder chine.
export function podY(x, z) {
  const i = Math.max(1, SKIN.findIndex((row) => row[0] >= z));
  const [a, b] = [SKIN[i - 1], SKIN[i]];
  const k = (z - a[0]) / (b[0] - a[0]);
  const at = (j) => a[j] + (b[j] - a[j]) * k;
  const [sx, sy, tx, ty] = [at(5), at(6), at(7), at(8)];
  if (x <= tx) return ty;
  return ty + ((x - tx) * (sy - ty)) / (sx - tx);
}

// A point measured from the cart's middle on the deck, in its own turned coordinates, as a point
// of the berth.
export function onCart([lx, ly, lz]) {
  const { at, turn } = DRESS.cart;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [at[0] + lx * c + lz * s, ly, at[1] - lx * s + lz * c];
}
// The short port on the cart's side toward the lift that the hose leaves by, in the cart's own
// coordinates: from its root on the side to its open end.
export const PORT = { from: [0.55, 0.30, -0.24], to: [0.66, 0.30, -0.24] };

///////////////
// The work platform
///////////////

// The scissor lift, its decks, the service column, the padded lip, the guard rail and the stair,
// into the batch. Every number comes from plan.js STAND, LIFT, STAIR and DECK.
function platform(kit, mat) {
  const { green, arm, steel, column, dark, pad, warn, plate, rubber } = mat;
  const { lip, inner, gate, outer, z0, z1, rail } = STAND;
  const mid = (z0 + z1) / 2;
  const deep = z1 - z0;
  const wall = gate + 0.04;                           // the column's outboard wall, just past the gate
  const top = DECK - 0.06;                            // the deck plate's underside
  const tray = 3.20;                                  // the main deck's inboard end, over the lift

  // The chassis on the deck: a low green frame on four casters, with hazard plates on its long
  // sides.
  const { x0, x1, chassis, under, stages } = LIFT;
  const [cx, cz] = [(x0 + x1) / 2, (LIFT.z0 + LIFT.z1) / 2];
  const [cw, cd] = [x1 - x0, LIFT.z1 - LIFT.z0];
  kit.add(new THREE.BoxGeometry(cw, chassis - 0.17, cd), green, cx, (chassis + 0.17) / 2, cz);
  for (const z of [LIFT.z0 - 0.004, LIFT.z1 + 0.004]) kit.add(new THREE.BoxGeometry(cw - 0.3, 0.07, 0.008), warn, cx, chassis - 0.07, z);
  for (const x of [x0 + 0.1, x1 - 0.1]) {
    for (const z of [LIFT.z0 + 0.09, LIFT.z1 - 0.09]) {
      kit.add(new THREE.CylinderGeometry(0.075, 0.075, 0.06, 8), rubber, x, 0.075, z, 0, Math.PI / 2);
      kit.add(new THREE.BoxGeometry(0.1, 0.03, 0.1), steel, x, 0.16, z);
    }
  }

  // The three scissor stages, from pins just over the chassis to pins inside the main deck's tray:
  // on each side two crossed green arms, a grey pin across the lift at every joint and every
  // crossing, and the ram that lifts the first stage.
  const [xa, xb] = [x0 + 0.1, x1 - 0.1];
  const low = chassis + 0.05;
  const step = (under + 0.05 - low) / stages;
  const pin = (x, y) => kit.add(new THREE.CylinderGeometry(0.035, 0.035, cd - 0.02, 6, 1, true), steel, x, y, cz, 0, Math.PI / 2);
  for (let s = 0; s < stages; s += 1) {
    const [ya, yb] = [low + s * step, low + (s + 1) * step];
    for (const z of [LIFT.z0 + 0.06, LIFT.z1 - 0.06]) {
      kit.bar([xa, ya, z - 0.025], [xb, yb, z - 0.025], 0.045, 0.07, arm, 0.08);
      kit.bar([xb, ya, z + 0.025], [xa, yb, z + 0.025], 0.045, 0.07, arm, 0.08);
    }
    pin((xa + xb) / 2, (ya + yb) / 2);
  }
  for (let s = 0; s <= stages; s += 1) for (const x of [xa, xb]) pin(x, low + s * step);
  kit.bar([x0 + 0.22, chassis + 0.04, cz], [(xa + xb) / 2 - 0.08, low + step * 0.42, cz], 0.1, 0.1, steel);
  kit.bar([(xa + xb) / 2 - 0.1, low + step * 0.38, cz], [(xa + xb) / 2, low + step / 2, cz], 0.05, 0.05, column);

  // The main deck on the lift: a closed green tray from the deck's underside up to the deck plate.
  // The extension deck rolled out of it inboard: two open truss girders (a top chord, a bottom
  // chord and diagonals) over the blade, tied across by two cross members; the tray's sides
  // carry an inset panel over a hazard plate; the deck plate over both, the joint between them,
  // ribbed tread strips, and hazard edges at the gate and the stair's head.
  kit.add(new THREE.BoxGeometry(outer - tray, top - under, deep), green, (tray + outer) / 2, (under + top) / 2, mid);
  for (const side of [-1, 1]) {
    const face = mid + side * (deep / 2 + 0.003);
    kit.add(new THREE.BoxGeometry(outer - tray - 0.16, top - under - 0.2, 0.006), arm, (tray + outer) / 2, (under + top) / 2 + 0.05, face);
    kit.add(new THREE.BoxGeometry(outer - tray - 0.16, 0.06, 0.008), warn, (tray + outer) / 2, under + 0.07, face);
  }
  for (const z of [z0 + 0.03, z1 - 0.03]) {
    kit.bar([inner, top - 0.04, z], [tray, top - 0.04, z], 0.05, 0.08, arm);
    kit.bar([wall, under + 0.035, z], [tray, under + 0.035, z], 0.05, 0.07, arm);
    for (let i = 0; i < 3; i += 1) {
      const [xl, xr] = [wall + ((tray - wall) * i) / 3, wall + ((tray - wall) * (i + 1)) / 3];
      const [yl, yr] = i % 2 === 0 ? [under + 0.05, top - 0.06] : [top - 0.06, under + 0.05];
      kit.bar([xl, yl, z], [xr, yr, z], 0.04, 0.05, arm);
    }
  }
  for (const x of [wall + (tray - wall) / 3, wall + (2 * (tray - wall)) / 3]) kit.add(new THREE.BoxGeometry(0.05, 0.05, deep - 0.06), arm, x, under + 0.035, mid);
  kit.add(new THREE.BoxGeometry(outer - inner, 0.06, deep), green, (inner + outer) / 2, DECK - 0.03, mid);
  kit.add(new THREE.BoxGeometry(0.04, 0.008, deep - 0.02), arm, tray, DECK + 0.004, mid);
  for (const k of [1 / 3, 2 / 3]) kit.add(new THREE.BoxGeometry(outer - wall - 0.2, 0.005, 0.03), arm, (wall + outer) / 2 + 0.05, DECK + 0.0025, z0 + deep * k);
  kit.add(new THREE.BoxGeometry(0.06, 0.006, deep - 0.1), warn, gate, DECK + 0.003, mid);
  kit.add(new THREE.BoxGeometry(0.05, 0.008, deep - 0.06), warn, outer - 0.03, DECK + 0.004, mid);

  // The lift's service column under the extension's inboard end, closed on every face: grey, a
  // green band under the deck, a hazard band at its foot, an access panel and vents on its outboard
  // face and a panel on its fore face.
  kit.add(new THREE.BoxGeometry(wall - inner, top, deep), column, (inner + wall) / 2, top / 2, mid);
  kit.add(new THREE.BoxGeometry(wall - inner + 0.02, 0.18, deep + 0.02), green, (inner + wall) / 2, top - 0.35, mid);
  kit.add(new THREE.BoxGeometry(wall - inner + 0.02, 0.12, deep + 0.02), warn, (inner + wall) / 2, 0.06, mid);
  kit.add(new THREE.BoxGeometry(0.008, 0.95, 0.46), dark, wall + 0.004, 1.05, mid);
  kit.add(new THREE.BoxGeometry(0.012, 0.85, 0.38), column, wall + 0.008, 1.05, mid);
  for (let i = 0; i < 4; i += 1) kit.add(new THREE.BoxGeometry(0.01, 0.025, 0.5), dark, wall + 0.005, 1.78 - i * 0.07, mid);
  kit.add(new THREE.BoxGeometry(0.36, 1.1, 0.008), dark, (inner + wall) / 2 + 0.08, 1.0, z1 + 0.004);
  kit.add(new THREE.BoxGeometry(0.3, 1.0, 0.012), column, (inner + wall) / 2 + 0.08, 1.0, z1 + 0.006);

  // The padded lip over the nose's left shoulder: a pad level with the deck, a roll along its inner
  // edge with a hazard line on it, and the bumper hanging from the roll down to the pod's flank,
  // following the flank's fall toward the nose so it meets it all along.
  kit.add(new THREE.BoxGeometry(inner - lip, 0.09, deep - 0.08), pad, (lip + inner) / 2, DECK - 0.045, mid);
  kit.add(new THREE.CylinderGeometry(0.05, 0.05, deep - 0.08, 6), pad, lip, DECK - 0.05, mid, 0, Math.PI / 2);
  kit.add(new THREE.BoxGeometry(0.05, 0.012, deep - 0.08), warn, lip + 0.05, DECK + 0.006, mid);
  const [za, zb] = [z0 + 0.06, z1 - 0.06];
  const foot = (z) => Math.min(DECK - 0.12, podY(lip + 0.03, z) + 0.005);
  const flap = new THREE.Shape([new THREE.Vector2(za, DECK - 0.06), new THREE.Vector2(za, foot(za)), new THREE.Vector2(zb, foot(zb)), new THREE.Vector2(zb, DECK - 0.06)]);
  kit.add(new THREE.ExtrudeGeometry(flap, { depth: 0.06, bevelEnabled: false }), pad, lip + 0.06, 0, 0, -Math.PI / 2);

  // The guard rail along both sides of the deck outboard of the gate, kept within the deck's fore
  // and aft edges: top and mid rails, toe boards, a post at the stair's head, and the gate's posts
  // with their yellow caps.
  for (const z of [z0 + 0.02, z1 - 0.02]) {
    for (const y of [0.5, rail]) kit.bar([gate, DECK + y, z], [outer, DECK + y, z], 0.04, 0.04, green, 0.04);
    kit.add(new THREE.BoxGeometry(outer - gate, 0.1, 0.02), green, (gate + outer) / 2, DECK + 0.05, z);
    kit.add(new THREE.BoxGeometry(0.045, rail, 0.04), green, outer - 0.02, DECK + rail / 2, z);
    kit.add(new THREE.BoxGeometry(0.06, rail + 0.04, 0.04), green, gate, DECK + (rail + 0.04) / 2, z);
    kit.add(new THREE.BoxGeometry(0.08, 0.05, 0.05), warn, gate, DECK + rail + 0.065, z);
  }

  // The stair: steep treads, a green stringer each side, a handrail each side on posts, newels at
  // the foot. Seven treads and the deck make the eight risers; each tread's leading edge, the one
  // met on the way up, carries a hazard-yellow nosing standing 4 mm proud of the tread's face and
  // top, so the two never share a face.
  const smid = (STAIR.z0 + STAIR.z1) / 2;
  const wide = STAIR.z1 - STAIR.z0;
  for (let i = 1; i < STAIR.risers; i += 1) {
    const edge = STAIR.foot - i * STAIR.tread;
    kit.add(new THREE.BoxGeometry(STAIR.tread, 0.04, wide), plate, edge - STAIR.tread / 2, i * STAIR.rise - 0.02, smid);
    kit.add(new THREE.BoxGeometry(0.05, 0.048, wide - 0.004), warn, edge - 0.025 + 0.004, i * STAIR.rise - 0.02, smid);
  }
  for (const z of [STAIR.z0 - 0.03, STAIR.z1 + 0.03]) {
    kit.bar([STAIR.foot - 0.05, 0.1, z], [STAIR.head, DECK - 0.1, z], 0.05, 0.2, green);
    kit.bar([STAIR.foot, 0.95, z], [STAIR.head, DECK + rail, z], 0.04, 0.04, green, 0.04);
    for (const k of [1, 2]) {
      const x = STAIR.foot - (k * (STAIR.foot - STAIR.head)) / 3;
      kit.add(new THREE.BoxGeometry(0.04, 0.95, 0.04), green, x, (k * DECK) / 3 + 0.475, z);
    }
    kit.add(new THREE.BoxGeometry(0.07, 1.0, 0.07), green, STAIR.foot, 0.5, z);
    kit.add(new THREE.BoxGeometry(0.09, 0.05, 0.09), warn, STAIR.foot, 1.02, z);
  }

  // The work lamp on the post at the stair's head: its housing and lens (its glow is a sprite).
  kit.add(new THREE.BoxGeometry(0.12, 0.08, 0.1), dark, outer - 0.02, DECK + rail + 0.06, z0 + 0.02);
  kit.add(new THREE.BoxGeometry(0.1, 0.012, 0.08), lit('#FFF1D6'), outer - 0.02, DECK + rail + 0.016, z0 + 0.02);
}

///////////////
// The hangar dressing
///////////////

// The flat markings on the deck, in three layers each a few millimetres over the one under it and
// each drawn with its own polygon offset: the patch, the hazard stripe's yellow and black bands
// and its white edge line; the patch's panel seams and the bar's dark edge; the disc and the bar.
// Each layer is one mesh, coloured by its corners.
function markings(base) {
  const layers = [[], [], []];
  // A flat polygon, its corners as [x, z] running clockwise seen from above.
  const poly = (layer, color, pts) => layers[layer].push({ color, pts });
  const rect = (layer, color, x, z, hx, hz) => poly(layer, color, [[x - hx, z + hz], [x + hx, z + hz], [x + hx, z - hz], [x - hx, z - hz]]);
  const { patch, mark, bar, stripe } = DRESS;
  rect(0, PAL.deckBlue, patch.at[0], patch.at[1], patch.half[0], patch.half[1]);
  for (const x of [-2.6, 2.6]) rect(1, '#1C4688', x, patch.at[1], 0.02, patch.half[1] - 0.02);
  for (const z of [-2.0, 4.8, 8.0]) rect(1, '#1C4688', patch.at[0], z, patch.half[0] - 0.02, 0.02);
  const disc = [];
  for (let i = 0; i < 36; i += 1) disc.push([mark.at[0] + mark.r * Math.cos((i / 36) * Math.PI * 2), mark.at[1] - mark.r * Math.sin((i / 36) * Math.PI * 2)]);
  poly(2, '#B8242B', disc);
  rect(1, '#16351C', bar.at[0], bar.at[1], bar.half[0] + 0.05, bar.half[1] + 0.05);
  rect(2, '#3DBE4E', bar.at[0], bar.at[1], bar.half[0], bar.half[1]);
  // The stripe: yellow and black slanted bands side by side, never over one another, trimmed at
  // its ends; and the white line along its side toward the way in.
  const [hz, pitch, lean] = [stripe.wide / 2, 0.3, 0.26];
  const trim = (v) => Math.max(-stripe.half, Math.min(stripe.half, v));
  for (let x = -stripe.half - lean, i = 0; x < stripe.half; x += pitch, i += 1) {
    poly(0, i % 2 ? '#141414' : PAL.hazard, [[trim(x + lean), stripe.z + hz], [trim(x + pitch + lean), stripe.z + hz], [trim(x + pitch), stripe.z - hz], [trim(x), stripe.z - hz]]);
  }
  rect(0, '#E9ECEF', 0, stripe.z + hz + 0.14, stripe.half, 0.04);

  const tint = new THREE.Color();
  layers.forEach((list, layer) => {
    const position = [];
    const color = [];
    for (const { color: hex, pts } of list) {
      tint.set(hex);
      for (let i = 1; i < pts.length - 1; i += 1) {
        for (const [px, pz] of [pts[0], pts[i], pts[i + 1]]) {
          position.push(px, 0.005 + layer * 0.0025, pz);
          color.push(tint.r, tint.g, tint.b);
        }
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const material = std('#FFFFFF', { rough: 0.8, metal: 0.05 });
    material.vertexColors = true;
    material.polygonOffset = true;
    material.polygonOffsetFactor = -1 - layer;
    material.polygonOffsetUnits = -2 - 2 * layer;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    base.add(mesh);
  });
}

// The three tanks off the right wing, lying along x, two below and one nested over them: each a
// white drum with bronze end caps and a grey hatch on a dark rim, inside a gold hexagonal frame (a band at each
// end and a bar along each of its six edges) with silver bolts at the corners of the end toward
// the ship, and a green strap over its top.
function tanks(kit, mat) {
  const { tank, bronze, gold, steel, dark, arm } = mat;
  const { at, r, long } = DRESS.tanks;
  const apothem = r * Math.cos(Math.PI / 6);
  const x = at[0];
  const half = long / 2;
  const lift = 0.04;                                  // the frame's bottom bars stand clear of the deck
  for (const [z, y] of [[at[1] - 1.5 * r, apothem + lift], [at[1] + 1.5 * r, apothem + lift], [at[1], 2 * apothem + lift]]) {
    kit.add(new THREE.CylinderGeometry(r * 0.84, r * 0.84, long - 0.2, 14), tank, x, y, z, 0, 0, Math.PI / 2);
    for (const side of [-1, 1]) {
      kit.add(new THREE.CylinderGeometry(r * 0.7, r * 0.76, 0.08, 12), bronze, x + side * (half - 0.06), y, z, 0, 0, Math.PI / 2);
      kit.add(new THREE.CircleGeometry(r * 0.5, 10), dark, x + side * (half - 0.015), y, z, side * Math.PI / 2);
      kit.add(new THREE.CircleGeometry(r * 0.42, 10), steel, x + side * (half - 0.008), y, z, side * Math.PI / 2);
      kit.add(new THREE.CylinderGeometry(r, r, 0.12, 6, 1, true), gold, x + side * (half - 0.06), y, z, 0, 0, Math.PI / 2);
    }
    for (let k = 0; k < 6; k += 1) {
      const a = (k * Math.PI) / 3;
      const [vy, vz] = [y + r * Math.sin(a) * 0.97, z + r * Math.cos(a) * 0.97];
      kit.bar([x - half + 0.06, vy, vz], [x + half - 0.06, vy, vz], 0.07, 0.07, gold);
      kit.add(new THREE.OctahedronGeometry(0.045), steel, x + half - 0.005, vy, vz);
    }
    kit.add(new THREE.BoxGeometry(0.16, 0.03, r + 0.04), arm, x, y + apothem + 0.012, z);
  }
}

// The service cart off the right bow, turned toward the way in: a grey body on four wheels, a
// darker top and foot, yellow plates on its sides, vents and a handle behind, the port the hose
// leaves by, and on its face the green screen and keypad (a sign: a plain grid, bars and keys, no
// lettering).
function cart(base, kit, mat) {
  const { grey, dark, warn, steel, rubber } = mat;
  const { half, high, turn } = DRESS.cart;
  const place = (geometry, material, p, rz = 0) => kit.add(geometry, material, ...onCart(p), turn, 0, rz);
  const [w, d] = [half[0] * 2, half[1] * 2];
  const body = high - 0.25;
  place(new THREE.BoxGeometry(w, body, d), grey, [0, 0.14 + body / 2, 0]);
  place(new THREE.BoxGeometry(w + 0.03, 0.06, d + 0.03), dark, [0, high - 0.08, 0]);
  place(new THREE.BoxGeometry(w + 0.02, 0.05, d + 0.02), dark, [0, 0.165, 0]);
  for (const side of [-1, 1]) place(new THREE.BoxGeometry(0.008, 0.26, d * 0.62), warn, [side * (half[0] + 0.004), 0.55, 0]);
  for (let i = 0; i < 2; i += 1) place(new THREE.BoxGeometry(w * 0.6, 0.025, 0.008), dark, [0, 0.38 + i * 0.08, -half[1] - 0.004]);
  for (const side of [-1, 1]) place(new THREE.BoxGeometry(0.03, 0.22, 0.03), steel, [side * (half[0] - 0.08), high + 0.03, -half[1] - 0.05]);
  kit.bar(onCart([-half[0] + 0.08, high + 0.13, -half[1] - 0.05]), onCart([half[0] - 0.08, high + 0.13, -half[1] - 0.05]), 0.035, 0.035, steel, 0.035);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) place(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 8), rubber, [sx * (half[0] - 0.1), 0.07, sz * (half[1] - 0.08)], Math.PI / 2);
  kit.bar(onCart(PORT.from), onCart(PORT.to), 0.07, 0.07, steel);

  const face = sign(base, w - 0.12, 0.6, (pen, pw, ph) => {
    pen.fillStyle = '#2A2F35';
    pen.fillRect(0, 0, pw, ph);
    const [sx, sy, sw, sh] = [pw * 0.07, ph * 0.08, pw * 0.86, ph * 0.52];
    pen.fillStyle = '#0D1A10';
    pen.fillRect(sx - pw * 0.03, sy - ph * 0.04, sw + pw * 0.06, sh + ph * 0.08);
    const shade = pen.createLinearGradient(0, sy, 0, sy + sh);
    shade.addColorStop(0, '#5BFF7A');
    shade.addColorStop(1, '#2FC24E');
    pen.fillStyle = shade;
    pen.fillRect(sx, sy, sw, sh);
    pen.strokeStyle = 'rgba(10, 70, 26, 0.75)';
    pen.lineWidth = Math.max(1, pw / 220);
    for (let i = 1; i < 12; i += 1) {
      pen.beginPath();
      pen.moveTo(sx + (sw * i) / 12, sy);
      pen.lineTo(sx + (sw * i) / 12, sy + sh);
      pen.stroke();
    }
    for (let i = 1; i < 6; i += 1) {
      pen.beginPath();
      pen.moveTo(sx, sy + (sh * i) / 6);
      pen.lineTo(sx + sw, sy + (sh * i) / 6);
      pen.stroke();
    }
    pen.fillStyle = 'rgba(8, 60, 22, 0.85)';
    [0.55, 0.3, 0.7, 0.45, 0.8, 0.6].forEach((v, i) => pen.fillRect(sx + sw * (0.06 + i * 0.15), sy + sh * (1 - v), sw * 0.08, sh * v));
    const ky = ph * 0.72;
    pen.fillStyle = PAL.hazard;
    pen.fillRect(pw * 0.06, ky, pw * 0.18, ph * 0.24);
    pen.fillStyle = '#141414';
    for (let i = 0; i < 4; i += 1) pen.fillRect(pw * (0.07 + i * 0.045), ky + ph * 0.02, pw * 0.02, ph * 0.2);
    pen.fillStyle = '#15181C';
    pen.fillRect(pw * 0.3, ky, pw * 0.4, ph * 0.24);
    pen.fillStyle = '#A9B1BA';
    for (let row = 0; row < 3; row += 1) for (let col = 0; col < 5; col += 1) pen.fillRect(pw * (0.32 + col * 0.075), ky + ph * (0.02 + row * 0.075), pw * 0.055, ph * 0.05);
    pen.fillStyle = PAL.screenGreen;
    pen.fillRect(pw * 0.78, ky + ph * 0.03, pw * 0.06, ph * 0.06);
    pen.fillStyle = PAL.amberLamp;
    pen.fillRect(pw * 0.86, ky + ph * 0.03, pw * 0.06, ph * 0.06);
    pen.fillStyle = '#3A4048';
    pen.fillRect(pw * 0.78, ky + ph * 0.13, pw * 0.14, ph * 0.08);
  }, { ppm: 320, ry: turn });
  face.position.set(...onCart([0, 0.14 + body - 0.33, half[1] + 0.003]));
}

// The hose from the cart's port across the deck, under the nose and past the left blade's fore
// point, to a port on the lift's chassis: a pale hose lying on the deck along plan.js DRESS.hose,
// rising to the port at each end.
function hose(kit, mat) {
  const r = 0.045;
  const route = DRESS.hose;
  const [ex, ez] = route[route.length - 1];
  const points = [
    new THREE.Vector3(...onCart(PORT.to)),
    ...route.slice(0, -1).map(([x, z], i) => new THREE.Vector3(x, i === 0 ? 0.1 : r + 0.015, z)),
    new THREE.Vector3(ex, r + 0.015, ez + 0.5),
    new THREE.Vector3(ex, 0.25, ez),
  ];
  // The smooth run through those points, sampled and held off the deck where it would sag into it.
  const run = new THREE.CatmullRomCurve3(points, false, 'centripetal').getPoints(56);
  for (const p of run) p.y = Math.max(p.y, r + 0.005);
  kit.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(run), 28, r, 6, false), mat.pale);
  kit.add(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 6), mat.steel, ex, 0.25, ez - 0.02, 0, Math.PI / 2);
}

///////////////
// The berth
///////////////

// The berth: the work platform with its lamp, the hangar's dressing, and the gate's leaf on its
// hinge, all in the one ground group. The leaf swings in as the canopy lifts (doors).
export function berth(g) {
  const base = ground(g);
  const kit = batch();
  const mat = {
    green: std(PAL.liftGreen, { rough: 0.55, metal: 0.15 }),
    arm: std('#2D6B2A', { rough: 0.55, metal: 0.2 }),
    steel: std('#8E96A0', { rough: 0.45, metal: 0.55 }),
    column: std('#7A828C', { rough: 0.65, metal: 0.2 }),
    dark: std('#2A2E34', { rough: 0.8, metal: 0.1 }),
    rubber: std('#17191C', { rough: 0.9 }),
    pad: std('#454B54', { rough: 0.85 }),
    warn: std(PAL.hazard, { rough: 0.6 }),
    plate: std('#4A515B', { rough: 0.7, metal: 0.3 }),
    tank: std('#DCE1E6', { rough: 0.45, metal: 0.1, flat: false }),
    bronze: std('#C49A55', { rough: 0.5, metal: 0.3, flat: false }),
    gold: std(PAL.ring, { rough: 0.35, metal: 0.6, side: THREE.DoubleSide }),
    grey: std('#A3AAB3', { rough: 0.55, metal: 0.25 }),
    pale: std('#C9CED4', { rough: 0.6, flat: false }),
  };
  platform(kit, mat);
  tanks(kit, mat);
  cart(base, kit, mat);
  hose(kit, mat);
  kit.done(base);
  markings(base);
  glow(base, '#FFE9C2', 0.8, STAND.outer - 0.02, DECK + STAND.rail, STAND.z0 + 0.02, 0.7);

  // The gate's leaf: a top rail, a mid rail and a stile, hung on the after gate post and swinging
  // in toward the cockpit about it (doors).
  const { gate, z0, z1, rail } = STAND;
  const leaf = hinge(base, gate, DECK, z1 - 0.02);
  const span = z1 - z0 - 0.08;
  const hang = batch();
  for (const y of [0.5, rail - 0.04]) hang.bar([0, y, 0], [0, y, -span], 0.04, 0.04, mat.green, 0.04);
  hang.add(new THREE.BoxGeometry(0.04, rail - 0.1, 0.04), mat.green, 0, (rail + 0.02) / 2, -span);
  hang.add(new THREE.BoxGeometry(0.045, 0.08, 0.045), mat.warn, 0, rail - 0.04, -span);
  hang.done(leaf, false);
  return { base, leaf };
}
