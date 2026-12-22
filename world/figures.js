// The day's figures: how long agents waited on the owner. Worked out the same way by the bridge
// (from its log, for the days gone by) and by the page (for today, with the waits still open
// counted up to now), and worded once for the desk and the fleet board.
import { STALE } from './words.js';

// A wait is { start, end, how, floor }: `end` null while it is still open, `how` who answered it
// ('desk', 'window', 'elsewhere' for the terminal itself or another page, 'gone' for a pane that
// closed), `floor` true when the bridge was not watching when it began, so its length is a
// floor. `from` and `to` bound the period; a wait belongs to the period it began in, and the
// time it cost to every period it ran through.
//
// Gives: waits (how many began), answered (how many of them ended), open, medianMs and worstMs
// (from blocking to its end; the median over those that ended, the worst over all of them, an
// open one counted up to now), tooLong (those that reached STALE), lostMs (the time agents stood
// blocked inside the period, whenever their wait began), perHour, fromDesk and its share of
// those answered, and floors.
export function figures(waits, { from, to, now }) {
  const edge = Math.min(now, to);
  const mine = waits.filter((wait) => wait.start >= from && wait.start < to);
  const span = (wait) => Math.max(0, (wait.end ?? now) - wait.start);
  const ended = mine.filter((wait) => wait.end !== null && wait.end !== undefined);
  const lengths = ended.map(span).sort((a, b) => a - b);
  const middle = lengths.length >> 1;
  const medianMs = !lengths.length ? null : lengths.length % 2 ? lengths[middle] : Math.round((lengths[middle - 1] + lengths[middle]) / 2);
  const answered = ended.filter((wait) => wait.how !== 'gone');
  const fromDesk = answered.filter((wait) => wait.how === 'desk').length;
  const hours = Math.max(0, edge - from) / 3600000;
  return {
    waits: mine.length,
    answered: ended.length,
    open: mine.length - ended.length,
    medianMs,
    worstMs: mine.length ? Math.max(...mine.map(span)) : null,
    tooLong: mine.filter((wait) => span(wait) >= STALE).length,
    lostMs: waits.reduce((sum, wait) => sum + Math.max(0, Math.min(wait.end ?? now, to) - Math.max(wait.start, from)), 0),
    perHour: hours > 0 ? mine.length / hours : 0,
    fromDesk,
    deskShare: answered.length ? fromDesk / answered.length : null,
    floors: mine.filter((wait) => wait.floor).length,
  };
}

// Midnight, local time, at the start of the day `ms` falls in.
export function dayStart(ms) {
  const date = new Date(ms);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

// A length of time as the board words it: 40 S, 3 MIN, 1 H 20 MIN.
export function lasted(ms) {
  if (ms === null || ms === undefined) return '';
  if (ms < 60000) return `${Math.round(ms / 1000)} S`;
  const minutes = Math.round(ms / 60000);
  if (minutes < 60) return `${minutes} MIN`;
  return minutes % 60 ? `${Math.floor(minutes / 60)} H ${minutes % 60} MIN` : `${minutes / 60} H`;
}

// Agent-hours, to one decimal: 0.3, 2.5, 14.
export function hoursLost(ms) {
  const hours = ms / 3600000;
  return hours >= 10 ? String(Math.round(hours)) : hours.toFixed(1);
}

// The day in three figures, for the desk's head and the fleet board: the median wait, how many
// waited too long, and the agent-hours lost. A day with no waits says so.
export function figureParts(fig) {
  if (!fig || !fig.waits) return ['NO WAITS TODAY'];
  return [
    fig.medianMs === null ? `${fig.waits} WAITING, NONE ANSWERED YET` : `MEDIAN WAIT ${lasted(fig.medianMs)}`,
    `${fig.tooLong} WAITED TOO LONG`,
    `${hoursLost(fig.lostMs)} AGENT-HOURS LOST`,
  ];
}

// Today's figures as the page works them out: the waits the bridge says ended today, each
// [start, end, how, floor], and the ones still open, read off the fleet's picture.
export function todayFigures(state, now) {
  const ended = (state?.ledger?.ended ?? []).map(([start, end, how, floor]) => ({ start, end, how, floor: Boolean(floor) }));
  const open = (state?.machines ?? []).flatMap((machine) => (machine.online ? machine.workspaces : []).flatMap((workspace) => workspace.agents
    .filter((agent) => agent.status === 'blocked')
    .map((agent) => ({ start: agent.since, end: null, how: null, floor: Boolean(agent.approx) }))));
  const from = dayStart(now);
  return figures([...ended, ...open], { from, to: from + 86400000, now });
}
