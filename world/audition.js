// The audition page: the sound foundry's takes for the twelve original ships, each beside the
// sound the ship has now, for the owner to hear and keep or bin. The bridge serves it at
// /audition to the account that runs it, as it serves the world (bridge/server.mjs), and
// bridge/audition.mjs does what the buttons ask.
//
// A take is played here as the hangar would play it: the two sounds that run on go round the
// same stretch of the file (ROUND and MARGIN from sound.js), and an engine can be heard at the
// speeds and through the muffling the hangar gives it (engineOf, hear), so a take that only
// sounds right standing still is found out before it is kept.
//
// Keeping and binning are buttons only. No key keeps anything: the page's two keys stop the
// sound and go back to the hangar, and Systems (Y) lists them, as on every screen.
import { ROUND, MARGIN, engineOf } from './sound.js';

export const WHAT = {
  cabin: 'heard all round while you are aboard; runs on',
  engine: 'heard from the ship as it flies, and faintly beside it on its berth; runs on',
  launch: 'as it winds up and lifts off',
  jump: 'as it leaves for another system',
  board: 'the way in and out',
};

// The ways an engine is heard in the hangar: how fast it runs and whether it comes through a hull.
// `t` is seconds since it was started here.
export const HOWS = [
  { id: 'flying', name: 'flying out', at: () => ({ rate: engineOf('outbound').rate, muffled: false }) },
  { id: 'winding', name: 'winding up and lifting', at: (t) => ({ rate: (t < 4 ? engineOf('winding', t) : engineOf('lifting', t - 4)).rate, muffled: false }) },
  { id: 'charging', name: 'charging to leave', at: (t) => ({ rate: engineOf('charging', t).rate, muffled: false }) },
  { id: 'berth', name: 'beside it on its berth', at: () => ({ rate: 0.7, muffled: true }) },
  { id: 'aboard', name: 'from aboard, in flight', at: () => ({ rate: engineOf('outbound').rate, muffled: true }) },
];

// How a file of this kind is played: round and round a stretch of it, or once.
export function playing(kind, how = 'flying', t = 0) {
  const loop = ROUND[kind] ? { from: MARGIN, to: MARGIN + ROUND[kind] } : null;
  const heard = kind === 'engine' ? (HOWS.find((one) => one.id === how) ?? HOWS[0]).at(t) : { rate: 1, muffled: false };
  return { loop, rate: heard.rate, muffled: heard.muffled };
}

// What the foundry knows of a ship, in a sentence, from takes.json's `ships`.
export function sentence(facts) {
  if (!facts) return '';
  const sizes = [...new Set(facts.engines.map((r) => r.toFixed(2)))].join(' and ');
  const count = ['no', 'one', 'two', 'three', 'four', 'five', 'six'][facts.engines.length] ?? String(facts.engines.length);
  const drive = { bell: 'rocket bell', burner: 'afterburning engine', jet: 'jet', pipe: 'buried jet pipe', fan: 'ducted fan', hall: 'ring thruster and bell', glow: 'glow drive', core: 'bell on a spinning core' }[facts.drive] ?? facts.drive;
  const way = { canopy: 'a canopy', stair: 'a stair let down', ramp: 'a ramp', door: 'a steel door', lift: 'a lift pad', cage: 'a lift cage', hatch: 'a hatch and porch' }[facts.way_in] ?? facts.way_in;
  return `${count[0].toUpperCase()}${count.slice(1)} ${drive}${facts.engines.length === 1 ? '' : 's'} with exits of ${sizes} m radius; ${facts.long.toFixed(1)} m long; boarded by ${way}.`;
}

// What the screening measured of a take, as short lines; a line that is over its limit is marked.
export function measuredLines(take, limits = {}) {
  const m = take.measured;
  if (!m) return [{ text: 'not screened: run build.py', over: true }];
  const lines = [{ text: `${m.lufs.toFixed(1)} LUFS, ${m.seconds.toFixed(2)} s`, over: false }];
  if (m.seam_step !== undefined) lines.push({ text: `seam ${Math.max(m.seam_step, m.seam_click).toFixed(2)}, swell ${m.even_db.toFixed(1)} dB`, over: Math.max(m.seam_step, m.seam_click) > (limits.seam ?? Infinity) });
  if (m.car !== undefined) lines.push({ text: `car ${m.car.toFixed(2)}`, over: m.car > (limits.car ?? Infinity) });
  // Too like another ship's take: under the screening's limit for two ships' sounds of this kind.
  const least = (m.kind === 'engine' ? limits.apart : limits.others) ?? -Infinity;
  if (m.nearest) lines.push({ text: `nearest ${m.nearest.replace(/-(\d)$/, ' take $1').replace(/\/[a-z]+ /, ' ')} at ${m.nearest_db.toFixed(1)} dB`, over: m.nearest_db < least });
  if (m.passes === false) lines.push({ text: 'fails the screening', over: true });
  return lines;
}

export function countLine(state) {
  const silent = state.total - state.filled;
  return `${state.kept} of ${state.total} kept from the foundry \u00b7 ${state.filled} have a sound \u00b7 ${silent} silent`;
}

// ---- the page ----

function start() {
  const token = document.querySelector('meta[name="herdr-world-token"]').content;
  const list = document.querySelector('#audition-list');
  const note = document.querySelector('#audition-note');
  const ask = async (body) => {
    const answer = await fetch('/api/audition', body
      ? { method: 'POST', headers: { 'content-type': 'application/json', 'x-herdr-world': token }, body: JSON.stringify(body) }
      : { headers: { 'x-herdr-world': token } });
    const said = await answer.json().catch(() => ({}));
    if (!answer.ok) throw new Error(said.error ?? `The bridge answered ${answer.status}.`);
    return said;
  };
  let noteTimer = 0;
  const say = (text) => {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => (note.hidden = true), 6000);
  };

  // One voice at a time, so two sounds are compared one after the other and never on top of each other.
  let context = null;
  let voice = null;                               // { source, gain, muffle, card, kind, how, began, timer }
  const buffers = new Map();
  const how = new Map();                          // ship -> the way its engine is being heard
  function samples(url) {
    if (!buffers.has(url)) {
      buffers.set(url, fetch(url, { cache: 'no-cache' })   // a kept take changes what a ship's own file holds
        .then((answer) => (answer.ok ? answer.arrayBuffer() : Promise.reject(new Error(`${url} answered ${answer.status}`))))
        .then((bytes) => context.decodeAudioData(bytes)));
    }
    return buffers.get(url);
  }
  function stop() {
    if (!voice) return;
    clearInterval(voice.timer);
    voice.gain.gain.setTargetAtTime(0, context.currentTime, 0.03);
    voice.source.stop(context.currentTime + 0.2);
    voice.card?.removeAttribute('data-sounding');
    voice = null;
  }
  async function play(card, url, kind, ship) {
    const same = voice?.card === card;
    context ??= new (globalThis.AudioContext ?? globalThis.webkitAudioContext)({ latencyHint: 'playback' });
    await context.resume();
    stop();
    if (same) return;
    let buffer;
    try {
      buffer = await samples(url);
    } catch (problem) {
      buffers.delete(url);
      say(`That sound could not be played: ${problem.message}`);
      return;
    }
    const way = how.get(ship) ?? 'flying';
    const first = playing(kind, way, 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    if (first.loop) {
      source.loop = true;
      source.loopStart = first.loop.from;
      source.loopEnd = first.loop.to;
    }
    source.playbackRate.value = first.rate;
    const muffle = context.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = first.muffled ? 420 : 18000;   // as sound.js muffles an engine heard through a hull
    const gain = context.createGain();
    gain.gain.value = 0.9;
    source.connect(muffle).connect(gain).connect(context.destination);
    const mine = { source, gain, muffle, card, kind, began: context.currentTime, timer: 0 };
    voice = mine;
    card.setAttribute('data-sounding', '');
    source.onended = () => {
      if (voice === mine) stop();
    };
    if (kind === 'engine') {
      mine.timer = setInterval(() => {
        const now = playing(kind, how.get(ship) ?? 'flying', context.currentTime - mine.began);
        source.playbackRate.setTargetAtTime(now.rate, context.currentTime, 0.2);
        muffle.frequency.setTargetAtTime(now.muffled ? 420 : 18000, context.currentTime, 0.15);
      }, 100);
    }
    source.start(0, first.loop ? first.loop.from : 0);
  }

  const make = (tag, className, text) => {
    const made = document.createElement(tag);
    if (className) made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
  };
  function playButton(card, label, url, kind, ship) {
    const button = make('button', 'play');
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z"/></svg>';
    button.addEventListener('click', () => play(card, url, kind, ship));
    return button;
  }
  async function choose(body, done) {
    try {
      stop();
      await ask(body);
      buffers.clear();                            // the ship's own file may hold another sound now
      await draw();
      say(done);
    } catch (problem) {
      say(problem.message);
    }
  }

  function slotRow(state, slot) {
    const row = make('section', 'audition-slot');
    const name = state.names[slot.ship].name;
    const title = make('h3', '', slot.kind === 'board' ? 'Way in' : slot.kind);
    title.append(make('small', '', WHAT[slot.kind]));
    if (slot.kind === 'engine') {
      const ways = make('div', 'audition-how');
      ways.setAttribute('role', 'radiogroup');
      ways.setAttribute('aria-label', `How the ${name}'s engine is heard`);
      for (const one of HOWS) {
        const label = make('label');
        const radio = make('input');
        radio.type = 'radio';
        radio.name = `how-${slot.ship}`;
        radio.checked = (how.get(slot.ship) ?? 'flying') === one.id;
        radio.addEventListener('change', () => {
          how.set(slot.ship, one.id);
          if (voice?.kind === 'engine') voice.began = context.currentTime;
        });
        label.append(radio, one.name);
        ways.append(label);
      }
      title.append(ways);
    }
    row.append(title);

    const present = make('div', 'audition-card');
    const top = make('div', 'top');
    if (slot.present) top.append(playButton(present, `Play the ${name}'s ${slot.kind} as it is now`, slot.url, slot.kind, slot.ship));
    top.append(make('span', 'name', 'Now'));
    present.append(top, make('p', slot.present ? 'measured' : 'silent', slot.present ? (slot.foundry ? 'a take you kept' : 'the sound it has today') : 'silent'));
    const acts = make('div', 'acts');
    if (slot.foundry) {
      const put = make('button', 'back', slot.was === 'silent' ? 'Make silent again' : 'Put back');
      put.type = 'button';
      put.addEventListener('click', () => choose({ action: 'back', ship: slot.ship, kind: slot.kind }, slot.was === 'silent' ? `The ${name}'s ${slot.kind} is silent again.` : `The ${name}'s ${slot.kind} is the sound it had before.`));
      acts.append(put);
    }
    present.append(acts);
    row.append(present);

    for (const take of slot.takes) {
      const card = make('div', 'audition-card');
      if (take.choice) card.dataset.choice = take.choice;
      const head = make('div', 'top');
      head.append(playButton(card, `Play take ${take.take} of the ${name}'s ${slot.kind}: ${take.reading}`, take.url, slot.kind, slot.ship), make('span', 'name', `${take.take} \u00b7 ${take.reading}`));
      const measured = make('p', 'measured');
      for (const line of measuredLines(take, state.limits)) {
        const piece = make(line.over ? 'b' : 'span', '', line.text);
        measured.append(piece, document.createElement('br'));
      }
      const buttons = make('div', 'acts');
      if (take.choice === 'kept') {
        buttons.append(make('span', 'state', 'Kept: in the hangar'));
      } else {
        const keep = make('button', 'keep', 'Keep');
        keep.type = 'button';
        keep.addEventListener('click', () => choose({ action: 'keep', ship: slot.ship, kind: slot.kind, take: take.take }, `Take ${take.take} is now the ${name}'s ${slot.kind}.`));
        buttons.append(keep);
      }
      if (take.choice !== 'binned') {
        const bin = make('button', 'bin', 'Bin');
        bin.type = 'button';
        bin.addEventListener('click', () => choose({ action: 'bin', ship: slot.ship, kind: slot.kind, take: take.take }, `Take ${take.take} of the ${name}'s ${slot.kind} is binned.`));
        buttons.append(bin);
      } else {
        buttons.append(make('span', 'state', 'Binned'));
      }
      card.append(head, measured, buttons);
      row.append(card);
    }
    if (!slot.takes.length) row.append(make('p', 'silent', 'No takes made yet: run python3 world/ships/sound/build.py.'));
    return row;
  }

  async function draw() {
    const state = await ask();
    document.querySelector('#audition-count').textContent = countLine(state);
    const nav = document.querySelector('#audition-ships');
    const at = window.scrollY;
    nav.replaceChildren();
    list.replaceChildren();
    for (const ship of state.ships) {
      const slots = state.slots.filter((slot) => slot.ship === ship);
      const link = make('a', '', state.names[ship].name);
      link.href = `#ship-${ship}`;
      if (slots.every((slot) => slot.present)) link.dataset.done = '';
      nav.append(link);
      const section = make('section', 'audition-ship');
      section.id = `ship-${ship}`;
      const head = make('header');
      head.append(make('h2', '', state.names[ship].name), make('span', 'role', state.names[ship].role), make('p', 'facts', sentence(state.facts?.[ship])));
      section.append(head, ...slots.map((slot) => slotRow(state, slot)));
      list.append(section);
    }
    window.scrollTo(0, at);
  }

  const typing = (target) => target instanceof HTMLInputElement && target.type !== 'radio';
  import('./corner.js').then(({ createCorner }) => {
    const corner = createCorner({ typing });
    const leave = () => {
      stop();
      location.href = '/';
    };
    corner.show({
      title: 'Audition',
      tools: [
        { id: 'leave', name: 'Back to the hangar', key: 'H', icon: 'exit', power: true, act: leave },
        { id: 'still', name: 'Stop the sound', key: 'S', icon: 'still', act: stop },
      ],
      keys: [],
      meta: () => [['Takes', document.querySelector('#audition-count').textContent]],
    });
    window.addEventListener('keydown', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || corner.isOpen() || typing(event.target)) return;
      if (event.code === 'KeyS') stop();
      if (event.code === 'KeyH') leave();
    });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  draw().catch((problem) => say(problem.message));
}

if (typeof document !== 'undefined') start();
