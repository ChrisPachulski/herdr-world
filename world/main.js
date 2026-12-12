// Start-up: build the deck, listen to the bridge, and draw.
//
// For checking a view without the mouse, the page takes:
//   ?at=x,z&look=x,y,z   stand here and face there
//   ?open=<agent key>    open that agent's panel once the fleet has arrived
//   ?drop=<ship>:<area>  board the first docked ship of that kind straight into that area of its
//                        rooms (the TARDIS: ?drop=tardis:library), once the fleet has arrived
//   ?pilots=0            leave the ships' pilots out, to compare
import { createHud } from './hud.js';

const token = document.querySelector('meta[name="herdr-world-token"]').content;
const canvas = document.getElementById('view');
const hud = createHud({ token, canvas, stale: reloadSoon });
let hangar = null;
let state = null;
let live = false;
let toOpen = new URLSearchParams(location.search).get('open');

// When the bridge restarts it stops recognising this page, and every button would be
// refused. So the page loads itself again, once, and comes back standing where it was.
// It holds off while a reply is half written; the notice in the corner says to reload.
function reloadSoon() {
  if (hud.hasDrafts()) return;
  if (Date.now() - Number(sessionStorage.getItem('herdr-world-reloaded') || 0) < 15000) return;
  sessionStorage.setItem('herdr-world-reloaded', String(Date.now()));
  const walker = hangar?.walker;
  if (walker) sessionStorage.setItem('herdr-world-spot', JSON.stringify({ x: walker.feet.x, y: walker.feet.y, z: walker.feet.z, yaw: walker.yaw(), at: Date.now() }));
  window.location.reload();
}

// Connect before importing any graphics. Searching, reading and replying
// continue to work if the machine cannot create a WebGL context.
const source = new EventSource(`/events?t=${token}`);
source.onmessage = (event) => {
  state = JSON.parse(event.data);
  live = true;
  hud.update(state);
  hud.setLive(true);
  if (toOpen && state.machines.some((m) => m.workspaces.some((w) => w.agents.some((a) => a.key === toOpen)))) {
    hud.openPanel(toOpen);
    toOpen = null;
  }
  draw();
};
source.onerror = () => {
  live = false;
  const refused = source.readyState === EventSource.CLOSED;
  hud.setLive(false, refused);
  hangar?.setLive(false);
  if (refused) reloadSoon();
};

function draw() {
  if (!hangar) return;
  hangar.setLive(live);
  if (state) hangar.update(state).catch((error) => console.error('The deck could not show this fleet.', error));
}

import('./hangar.js').then(({ createHangar }) => {
  hangar = createHangar(hud, canvas);
  draw();
}).catch((error) => {
  console.warn('The 3D deck could not start.', error);
  document.getElementById('enter-go').textContent = 'Deck unavailable';
  document.getElementById('enter-go').disabled = true;
});
