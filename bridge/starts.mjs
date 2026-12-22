// How many programs the bridge has started, by what they were, and when: `herdr` for a call to
// the Herdr command, `ssh` for a call over ssh, `claude` for a naming call, `who` for the check
// of who asked for the page. The live line (bridge/line.mjs) exists to bring this number down,
// so the bridge counts it itself and `node bridge/check.mjs` and `node bridge/measure.mjs` can
// read it from the running bridge rather than guess.
const HOUR = 3600000;

export function createStarts(clock = Date.now) {
  const total = Object.create(null);
  let recent = [];                                  // [when, kind] for the last hour
  return {
    count(kind) {
      const now = clock();
      total[kind] = (total[kind] ?? 0) + 1;
      recent.push([now, kind]);
      if (recent.length > 4096 && now - recent[0][0] > HOUR) recent = recent.filter(([at]) => now - at <= HOUR);
    },
    // Every start since the bridge came up, and those of the last hour, each by kind.
    report() {
      const now = clock();
      recent = recent.filter(([at]) => now - at <= HOUR);
      const hour = Object.create(null);
      for (const [, kind] of recent) hour[kind] = (hour[kind] ?? 0) + 1;
      const sum = (counts) => Object.values(counts).reduce((a, b) => a + b, 0);
      return { total: { ...total }, all: sum(total), lastHour: { ...hour }, allLastHour: sum(hour) };
    },
  };
}

// The bridge's own count. A test makes its own with createStarts.
export const starts = createStarts();
