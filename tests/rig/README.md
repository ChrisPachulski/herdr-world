# The walk rig

Runs a walk script in a headless browser against the real page, with nothing real behind it: the bridge it starts serves this checkout over a made-up fleet, with the ship asked for at its berth.

    BERTH=kestrel node tests/rig/run.mjs "" .claude/walks/w-kestrel.mjs /tmp/kestrel

Playwright and Chromium are found as `tests/browser.mjs` finds them: `PLAYWRIGHT_MODULE` can point to an existing Playwright module entry file and `CHROMIUM` to a browser executable; without them the `playwright` package here or under npm's global root is used.

- **`run.mjs`** opens the page at the query given (`""` for the plaza), 1280x800, hands the steps module its helpers and ends with the verdict. Exit 0 is a pass. Each reason it is not is a `FAILED:` line: the walk's own `WALK FAILED`, an area missed, a step that threw, an error in the page, anything the page wrote with console.error, and each shader that did not compile (three reports that with console.error alone, and what it draws is simply missing).
- **`stand.mjs`** is the made-up fleet: one machine from `fleet.example.json`, one space with two sessions for each ship, up to eight, and a stand-in for Herdr's command. It lives in a scratch folder with a home of its own. Every request to it that is not a GET is refused before it leaves the page.
- **`clock.mjs`** holds the page's time. It moves only while the walk waits, a sixtieth of a second a frame, so the feet take the same strides on a busy machine as on a quiet one, and a limit of 60 seconds is 60 seconds of the page's. What the world leaves to chance falls the same way each time. `CLOCK=live`, or `export const clock = 'live'` in a steps module, gives the machine's own time back.
- **`pin.mjs`** holds the hall's layout as first sent. It matters on a live bridge (`PORT=<port>`), where spaces open and close under a walk; `PIN=0`, or `export const pin = false`, turns it off.
- **`walk.mjs`** walks with held keys (`walkTo`, `route`, `until`, `key`). A waypoint is reached when the last stride passed within `tol` of it. `where: '<area>'` ends a walk where the feet cross into that area.
- **`common.mjs`** adds `board`, `legs` (which prints `WALK PASSED` and `AREAS MISSED`), `face`, `aim`, `fps` and `closePanel`. The scripts in `.claude/walks` import it through the small file of the same name there.
- **`lib.mjs`** opens the browser and has the rest of the helpers: `shot`, `press` (work a control by its id, even one the owner could never point at), `point` (move the pointer onto a part and say what the room finds under it).

With a bridge of your own, `PORT=<port>` walks that one, and `BERTH=<ship>` then berths the ship in the page alone (`walk-with-berth.mjs`). The bridge must serve this checkout; port 4180 is always refused.

`TIMING=1` puts the seconds before each line and adds the page's own account of its start. `PROFILE=1` says where the page's thread went. `HEADED=1` opens the installed Google Chrome.
