// Wording and ordering shared by the deck, the fleet wall and the heads-up display.
export const STATE_LABEL = { blocked: 'NEEDS YOU', done: 'FINISHED', unknown: 'UNSURE', working: 'WORKING', idle: 'STANDING BY' };
export const RANK = { blocked: 0, done: 1, unknown: 2, working: 3, idle: 4 };
export const STALE = 10 * 60000;                    // a wait this long is flagged as too long
export const LONG = 30 * 60000;                     // work this long is flagged as a long haul

export function known(status) {
  return status in RANK ? status : 'unknown';
}

// A session's name: the label on its pane, else the one the owner gave its tab (unless the
// tab holds several sessions, when it would name them all alike), else what the agent calls
// itself.
export function nameOf(agent) {
  return agent.label || (agent.tab?.named && !agent.tab.shared && agent.tab.label) || agent.name || agent.title || agent.kind;
}

// The name of a tab that several sessions share, when it has one: it says where they are, not
// what any of them is doing. '' for a session alone in its tab.
export function sharedTab(agent) {
  return agent.tab?.shared && agent.tab.named ? agent.tab.label : '';
}

// The tab a session is in, by its place in Herdr's tab bar. Its name, if the owner gave it
// one, is the session's name. '' when Herdr did not say.
export function tabOf(agent) {
  return agent.tab ? `tab ${agent.tab.place}` : '';
}

// Parts of a line joined by dots, for a box that wraps: each part's own spaces do not break
// and the dot stays with the part before it, so a line breaks only between parts and never
// leaves a figure apart from its label or starts with a dot.
export function strung(parts) {
  return parts.filter(Boolean).map((part) => String(part).replace(/ /g, '\u00a0')).join('\u00a0\u00b7  ');
}

// The same parts set into `node` as boxes of their own, each led by its dot. The line breaks
// only between boxes, and world.css (.strand) keeps the dot that would start a line out of
// sight, so a wrapped line neither ends nor starts on a dot. A part given as a list is one box,
// for words that must stay together (a figure and the badge after it).
export function strand(node, parts) {
  const doc = node.ownerDocument;
  const line = doc.createElement('span');
  line.className = 'strand-line';
  for (const item of parts.filter((entry) => entry && (!Array.isArray(entry) || entry.length))) {
    const box = doc.createElement('span');
    box.append(...[item].flat());
    line.append(box);
  }
  node.classList.add('strand');
  node.replaceChildren(line);
  return node;
}

// How much of its context a session has used, as its own status line words it, or ''.
export function ctxOf(agent) {
  const gauge = agent.meter?.gauges.find((item) => item.name.toLowerCase() === 'ctx');
  return gauge ? `ctx ${gauge.pct}%` : '';
}

// The one to open when a workspace is faced as a whole: whoever has waited longest on the
// owner, or else the session that was worked in last. `list` holds the workspace's agents,
// or anything with an `agent` in it.
export function leadOf(workspace, list) {
  const agentOf = (item) => item.agent ?? item;
  const waiting = list.filter((item) => agentOf(item).status === 'blocked').sort((a, b) => agentOf(a).since - agentOf(b).since)[0];
  return waiting ?? list.find((item) => agentOf(item).key === workspace.latest) ?? list[0] ?? null;
}

// An agent's name is only how its session began. This is what the session is for, in a
// line: `topic` is what screen.js found on its screen. A recap opens with the goal and
// goes on to progress that is soon out of date, so only its first clause is kept.
export function topicLine(topic) {
  if (!topic) return '';
  if (topic.kind !== 'recap') return `You last asked: ${topic.text}`;
  const first = (topic.text.match(/^.*?[.!?;](?=\s|$)/)?.[0] ?? topic.text).replace(/[;.]$/, '');
  return /^goal:/i.test(first) ? `Goal: ${first.slice(5).trim()}` : `Recap: ${first}`;
}

function span(ms) {
  const minutes = Math.floor(ms / 60000);
  if (minutes < 60) return `${minutes} MIN`;
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? `${hours} H ${minutes % 60} MIN` : `${hours} H`;
}

// The bridge only knows how long it has watched an agent. When the state began before it
// started watching, the time is a floor and is worded as one.
export function waitedLine(agent, now) {
  const ms = Math.max(0, now - agent.since);
  if (ms < 60000) return agent.approx ? 'WAITING' : 'WAITED UNDER 1 MIN';
  return `WAITED ${agent.approx ? 'OVER ' : ''}${span(ms)}`;
}

export function sinceShort(agent, now) {
  const ms = Math.max(0, now - agent.since);
  if (ms < 60000) return 'NOW';
  return `${span(ms)}${agent.approx ? '+' : ''}`;
}

// The day's waits in figures (bridge/waits.mjs), as parts of a line: how long an answer took,
// how long agents stood waiting in all, and how many answers came from the desk. Nothing is
// said of what has not happened yet. A wait already running when the bridge first looked makes
// the longest a floor.
export function dayParts(day) {
  if (!day) return [];
  const took = (minutes) => (minutes < 1 ? 'UNDER 1 MIN' : span(Math.round(minutes) * 60000));
  return [
    ...(day.answered ? [`MEDIAN ${took(day.median)}`, `WORST ${day.floor && day.worst >= 1 ? 'OVER ' : ''}${took(day.worst)}`] : []),
    ...(day.hours >= 0.1 ? [`${day.hours} H BLOCKED`] : []),
    ...(day.answered ? [`${Math.round(day.desk * 100)}% FROM THE DESK`] : []),
  ];
}

export function clock(ms) {
  const date = new Date(ms);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

// What a machine that is not answering says on its signs: that it is not set up, or that it is
// not answering and when it was last seen, with the day when that was not today.
export function darkLine(machine, now = Date.now()) {
  if (machine.source === 'none') return 'NOT SET UP';
  if (!machine.lastSeen) return 'NOT ANSWERING';
  const seen = new Date(machine.lastSeen);
  const today = new Date(now).toDateString() === seen.toDateString();
  const day = today ? '' : `${seen.getDate()} ${seen.toLocaleString('en-GB', { month: 'short' }).toUpperCase()} `;
  return `NOT ANSWERING  \u00b7  LAST SEEN ${day}${clock(machine.lastSeen)}`;
}

// Every agent in the fleet as one row, most urgent first: longest wait, then finished,
// unsure, longest work, standing by.
export function roster(state) {
  const list = [];
  for (const machine of state.machines) {
    for (const workspace of machine.workspaces) {
      for (const agent of workspace.agents) list.push({ machine, workspace, agent, status: known(agent.status) });
    }
  }
  return list.sort((a, b) => RANK[a.status] - RANK[b.status] || a.agent.since - b.agent.since);
}
