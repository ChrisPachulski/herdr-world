# The proving ground

Checks every ship of the fleet with one command and asks no model anything.

    node tests/proving/run.mjs                 every ship, all of it
    node tests/proving/run.mjs --still         the part that needs no browser
    node tests/proving/run.mjs kestrel tie     these ships
    node tests/proving/run.mjs --walk --runs 5 the walks five times over, naming every leg that differs

It ends with an exit code (0 proven, 1 a fault, 2 a wrong command, 3 something was not run, which is never a pass) and writes a scoreboard to `.planning/proving`, or to the folder given with `--out`: `index.html` with a line for each ship, a page for each, and `report.json`. `--again` keeps what the folder holds and runs only what is missing. The browser is found as `tests/rig/README.md` says.

## Without a browser

- **The contract**: `world/ships/check.mjs`, with its triangle budgets for the hull and the rooms.
- **The ship's own tests**: every `*.test.mjs` in its folder.
- **Bounds**: the ship as built against its line in `world/ships/sizes.json`, to the centimetre.
- **The model**: `hull.glb` within 2,500,000 bytes and 40,000 triangles.
- **The floors** (`floor.mjs`): every 10 cm of every floor of the plan has a floor drawn within 5 cm of it. The end of a tread and a stair the plan walks as a slope are allowed for and counted. What moves with the owner, a lift's car say, is looked for again with the owner standing there.
- **The walk over the plan alone** (`dry.mjs`): the same walk as in the page, the feet moved by the engine's own step.

## In the page

`walk.mjs` opens a browser on a made-up fleet with the page's clock held (`tests/rig`), boards the ship, goes out through the doors and back in (or beams), and walks to every room on the page's own keys: `aboard.mjs` finds the way over the plan, turns the head along it and holds W. Lifts and ladders are pointed at and worked with F, a lid over one opened first; one the walk finds no place to point at from is worked by its name and listed on the ship's page. So is what the chest alone passed through. On the way it looks at the floor drawn under every quarter metre and at what the eye passes through, and it asks for every shader that did not compile and every error the page wrote. What a frame costs in each room is written beside what one costs in the Falcon's corridor; it is a reading, not a fault, since a busy machine changes it.

No walk starts while the machine's load is over `--load` (40); such a ship is said to be not run.

## Whose fault it is

Each fault names its kind and whose it is. A leg that stops is walked twice more before it counts, and one that then passes is written down as tried again. If the same leg can be walked over the plan alone, what stops it is the ship's; if not, the fault is given to the walk.

`seeds.mjs` plants one fault at a time in a throwaway copy of the checkout and says whether it was caught and named: a floor 10 cm off, doors that stay shut, a room cut off, a hull too heavy, bounds that no longer match, and others.
