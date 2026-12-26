// What the fountain in the glass way sounds like, made as it is heard and played through the page's own
// sound at the level the owner has picked there: with sound off, or none in the page, it is silent. Water
// running over glass, drops that ring where they fall, and under them the bowl's own faint singing; all of
// it nearer as one nears, from the side it stands on. It goes by the fountain's own time: when that
// stands still the water sinks away and only the singing hangs there, and when it runs back each ring swells and stops short.
const SCALE = [587.33, 659.26, 880, 987.77, 1174.66, 1318.51, 1760, 1975.53];   // the notes its drops fall on
const NEAR = 2.4;                                     // metres at which it is half as loud as beside it

export function voice() {
  let made = null;
  let next = 0;
  let n = 0;
  const rand = () => { n += 1; const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

  function start(context, master) {
    const out = context.createGain();
    out.gain.value = 0;
    const pan = context.createStereoPanner();
    out.connect(pan).connect(master);
    const seconds = 5;
    const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
    const data = buffer.getChannelData(0);
    let low = 0;
    let seed = 4711;
    for (let i = 0; i < data.length; i += 1) {
      seed = (seed * 16807) % 2147483647;
      const white = (seed / 2147483647) * 2 - 1;
      low += (white - low) * 0.12;
      data[i] = white * 0.35 + low * 1.3;
    }
    // Its end laid over its beginning, so that it goes round without a seam.
    const weld = Math.floor(context.sampleRate * 0.4);
    for (let i = 0; i < weld; i += 1) { const k = i / weld; data[i] = data[i] * Math.sqrt(k) + data[data.length - weld + i] * Math.sqrt(1 - k); }
    const water = context.createBufferSource();
    water.buffer = buffer;
    water.loop = true;
    water.loopEnd = seconds - 0.4;
    const band = (type, frequency, q, level) => {
      const filter = context.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = frequency;
      filter.Q.value = q;
      const gain = context.createGain();
      gain.gain.value = level;
      water.connect(filter).connect(gain).connect(out);
      return { filter, gain };
    };
    const [wash, hiss, gurgle] = [band('bandpass', 620, 0.7, 0.10), band('highpass', 3200, 0.5, 0.018), band('bandpass', 1450, 3.5, 0.03)];
    water.start();
    // The bowl sings: a few pure tones, a hair apart, so that they beat slowly.
    const song = context.createGain();
    song.gain.value = 0;
    song.connect(out);
    for (const [hz, level] of [[293.66, 0.5], [294.3, 0.4], [440, 0.32], [440.9, 0.26], [739.99, 0.12], [1174.66, 0.05]]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.value = hz;
      gain.gain.value = level;
      osc.connect(gain).connect(song);
      osc.start();
    }
    return { context, out, pan, water, wash, hiss, gurgle, song };
  }

  // One drop on glass: a short high ring, a little sharp as it lands.
  function drop(level, back) {
    const { context, out } = made;
    const now = context.currentTime + 0.01 + rand() * 0.05;
    const hz = SCALE[Math.floor(rand() * SCALE.length)] * (rand() < 0.3 ? 2 : 1);
    const long = 0.12 + 0.35 * rand();
    for (const [times, share] of [[1, 1], [2.76, 0.25]]) {
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.frequency.setValueAtTime(hz * times * 0.94, now);
      osc.frequency.exponentialRampToValueAtTime(hz * times, now + 0.03);
      gain.gain.setValueAtTime(0.0001, now);
      if (back) {
        gain.gain.exponentialRampToValueAtTime(level * share, now + long);
        gain.gain.linearRampToValueAtTime(0, now + long + 0.012);
      } else {
        gain.gain.exponentialRampToValueAtTime(level * share, now + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + long);
      }
      osc.connect(gain).connect(out);
      osc.start(now);
      osc.stop(now + long + 0.03);
      osc.onended = () => gain.disconnect();
    }
  }

  return {
    // Every frame: `off` metres away, `side` -1 left to 1 right, `rate` how its time runs, how it plays
    // (`jets`, `sheet`, `rain`, 0 to 1 each), `bright` its light, `ring` 1 while it is sounding.
    hear({ off, side, rate, jets, sheet, rain, bright, ring }) {
      const sound = globalThis.window?.herdrWorld?.sound;
      if (!sound || sound.level?.() === 'off') return;
      const tap = sound.tap?.();
      if (!tap || tap.context.state !== 'running') return;
      const { context, master } = tap;
      if (made?.context !== context) made = start(context, master);
      const now = context.currentTime;
      const loud = 1 / (1 + (off / NEAR) ** 2);
      const runs = Math.min(1, Math.abs(rate));
      const to = (param, value, pace = 0.12) => param.setTargetAtTime(value, now, pace);
      // It dies away by itself when it is no longer kept going: nothing else says that the room was left.
      made.out.gain.cancelScheduledValues(now);
      to(made.out.gain, 0.9 * loud);
      made.out.gain.setTargetAtTime(0, now + 0.4, 0.25);
      to(made.pan.pan, 0.75 * side * Math.min(1, off / 1.5));
      to(made.water.playbackRate, 0.25 + 0.75 * runs, 0.2);
      to(made.wash.gain.gain, (0.03 + 0.11 * sheet + 0.03 * jets) * runs);
      to(made.hiss.gain.gain, (0.004 + 0.018 * sheet + 0.012 * jets) * runs / (1 + off * 0.25));
      to(made.gurgle.gain.gain, (0.01 + 0.05 * jets) * runs);
      to(made.gurgle.filter.frequency, 1300 + 420 * Math.sin(now * 2.3) * Math.sin(now * 0.7 + 1), 0.1);
      to(made.song.gain, 0.010 + 0.05 * Math.max(0, bright - 1) + 0.09 * ring, 0.4);
      if (now > next && runs > 0.3) {
        next = now + 0.05 + (0.10 + 0.5 * rand()) / (0.3 + jets + 1.6 * rain);
        drop(0.022 * (0.4 + 0.6 * rand()), rate < 0);
      }
    },
  };
}
