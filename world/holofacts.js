// What the ship hologram says about a ship, and where it stands on screen beside the New
// space sheet. Nothing here touches the page or three.js, so node --test can hold it to
// what it promises (world/podium.test.mjs).

// A ship's callouts: its name, its class, what it is modelled on, its true size and what is
// inside it. `size` is the ship's entry in world/ships/sizes.json. A ship walked into has
// its hull built smaller than its rooms (the Falcon at three quarters); the plan's `scale`
// grows the hull back to true size, so the Enterprise reads 289 m and not 26. A plan whose rooms
// are built smaller than its hull on purpose (the TARDIS's doors inside, at the prop's size, in a
// box twice that) names the hull's own scale as `trueScale`.
export function shipFacts(spec, size) {
  const plan = spec.interior?.plan ?? null;
  const scale = plan?.trueScale ?? plan?.threshold?.scale ?? plan?.hull?.scale ?? 1;
  const long = (size.fore + size.aft) * scale;
  const across = size.half * 2 * scale;
  const tall = size.tall * scale;
  const measure = tall > Math.max(long, across) ? { word: 'tall', metres: tall } : across > long ? { word: 'across', metres: across } : { word: 'long', metres: long };
  measure.text = `${metres(measure.metres)} ${measure.word}`;
  return {
    name: spec.name,
    kind: spec.role,
    source: spec.after ? `Modelled on ${spec.after}` : 'An original design',
    measure,
    inside: insideOf(spec, size),
  };
}

// Metres to three figures at most: 289 m, 35.4 m, 5.8 m.
export function metres(value) {
  return `${value >= 100 ? Math.round(value) : Math.round(value * 10) / 10} m`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const named = (name) => name.replace(/^the /i, '').replace(/^./, (first) => first.toUpperCase());

// How the owner gets in, how many areas the plan has and which, how many seats, and the
// point on the hull a callout's line goes to: the doorway, the beam's spot, or the seat.
function insideOf(spec, size) {
  const room = spec.interior;
  if (!room) {
    return { how: 'seat', head: 'Seat only', line: '1 seat', areas: 0, seats: 1, names: 'Boarded straight into the pilot\u2019s seat', anchor: spec.seat?.eye ?? [0, size.tall * 0.6, 0] };
  }
  const areas = room.plan?.areas ?? [];
  const seats = (room.controls ?? []).filter((control) => control.act === 'sit').length;
  // The room it is flown from first, then the plan's own order: three names at most.
  const helm = (area) => (/^(the )?(cockpit|bridge|control room|console room)$/i.test(area.name) ? 0 : 1);
  const names = areas.map((area, at) => ({ area, at })).sort((a, b) => helm(a.area) - helm(b.area) || a.at - b.at).slice(0, 3).map(({ area }) => named(area.name));
  const more = areas.length - names.length;
  const listed = names.length ? [...names, ...(more > 0 ? [`${more} more`] : [])].join('  \u00b7  ') : '';
  const beam = room.entry === 'beam';
  const hull = room.plan?.hull?.ship;
  const anchor = beam
    ? (hull && Math.hypot(...hull) > 0.5 ? hull : [0, size.tall * 0.6, 0])
    : room.plan?.threshold?.ship ?? [0, size.tall * 0.5, 0];
  return {
    how: beam ? 'beam' : 'walk',
    head: beam ? 'Beamed aboard' : 'Walked in',
    line: [plural(areas.length, 'area', 'areas'), seats ? plural(seats, 'seat', 'seats') : ''].filter(Boolean).join('  ·  '),
    areas: areas.length,
    seats,
    names: listed,                                  // 'Cockpit  ·  Ramp  ·  Main hold  ·  11 more'
    anchor,
  };
}

// The screen split while the sheet is open: the hologram's stage on the left, the sheet on
// the right, meeting at one seam. Below 900 px across there is no room for both side by
// side, so the stage takes the top of the screen and the sheet the rest beneath it.
// Every box is { x, y, w, h } in CSS pixels.
export const GUTTER = 16;                           // the sheet's distance from the screen's edges
export function split(width, height) {
  if (width >= 900) {
    const seam = Math.round(width / 2);
    return {
      side: true,
      stage: { x: 0, y: 0, w: seam, h: height },
      sheet: { x: seam, y: GUTTER, w: width - seam - GUTTER, h: height - GUTTER * 2 },
    };
  }
  const seam = Math.round(Math.min(height * 0.4, 420));
  return {
    side: false,
    stage: { x: 0, y: 0, w: width, h: seam },
    sheet: { x: GUTTER / 2, y: seam, w: width - GUTTER, h: height - seam - GUTTER / 2 },
  };
}

// Where the ship itself may be drawn inside the stage: clear of the title above it and the
// callouts below it, and of the stage's edges. `top` and `bottom` are the heights the
// title and the callouts take. Gives the middle and the half width and half height, in
// stage pixels.
export function hullSpot(stage, top, bottom, margin = 28) {
  const w = Math.max(80, stage.w - margin * 2);
  const h = Math.max(60, stage.h - top - bottom - margin * 2);
  return { x: stage.w / 2, y: top + margin + h / 2, rx: w / 2, ry: h / 2 };
}

// The scale bar beside the hull, in stage pixels: `half` its half length on screen, `hull`
// the hull's outline through a whole turn at zoom 1 ({ l, r, t, b }), the point it turns
// about (`c`) and the emitter's foot (`foot`, the lowest its pool or column reaches),
// `ceiling` the top of the callouts below. A ship longest along the ground has the bar
// lying under it, below the hull and the emitter both and above the callouts; a ship
// taller than it is long has it standing at its left, clear of its side. Gives the bar's
// two ends, the first its foot or its left end.
export const BAR_GAP = 20;                          // pixels kept between the bar and what it must clear
export function scaleBar({ word, half, hull, zoom = 1, wide, ceiling }) {
  const at = (edge, middle) => middle + (edge - middle) * zoom;
  const l = at(hull.l, hull.c.x);
  const r = at(hull.r, hull.c.x);
  const t = at(hull.t, hull.c.y);
  const b = at(hull.b, hull.c.y);
  if (word === 'tall') {
    const x = Math.max(14, l - BAR_GAP);
    const y = (t + b) / 2;
    return [{ x, y: y + half }, { x, y: y - half }];
  }
  const y = Math.min(ceiling - BAR_GAP, Math.max(b, hull.foot) + BAR_GAP);
  const x = Math.min(wide - 14 - half, Math.max(14 + half, (l + r) / 2));
  return [{ x: x - half, y }, { x: x + half, y }];
}

// How many machines to a row on the sheet: as many as fit `room` at the widest tile's
// width, then the rows made as near equal as that allows, so five go three and two, not
// four and one.
export function evenColumns(count, room, widest, gap) {
  const most = Math.max(1, Math.floor((room + gap) / (widest + gap)));
  return Math.ceil(count / Math.ceil(count / most));
}
