// The made-up fleet the demo shows: five machines, their spaces, and what each session is on.
// Every name, repository, number and line of output here is invented.
//
// A session goes round its tasks: it is asked something, works through its steps (each a number
// of seconds and what it then puts on its screen), may stop at a question until somebody answers,
// finishes, rests and takes the next task. `lead` is how many seconds into its first task it is
// when the demo starts, so a visitor walks in on a fleet that is already at work.

export const say = (text) => ({ say: text });
export const ran = (command, ...out) => ({ tool: 'Bash', of: command, out });
export const read = (file, lines) => ({ tool: 'Read', of: file, out: ['Read ' + lines + ' lines'] });
export const edited = (file, added, gone) => ({ tool: 'Update', of: file, out: ['Added ' + added + ' lines, removed ' + gone + ' lines'] });
export const wrote = (file, lines) => ({ tool: 'Write', of: file, out: ['Wrote ' + lines + ' lines to ' + file] });

// The three kinds of question Claude Code stops at. `then` gives the steps after each answer.
const shell = (command, why, whole, yes, no) => ({ kind: 'command', command, why, ask: 'Do you want to proceed?', options: [['Yes'], ["Yes, and don't ask again for " + whole], ['No, and tell Claude what to do differently (esc)']], then: [yes, yes, no] });
const change = (file, lines, yes, no) => ({ kind: 'edit', file, lines, ask: 'Do you want to make this edit to ' + file.split('/').pop() + '?', options: [['Yes'], ['Yes, allow all edits during this session (shift+tab)'], ['No, and tell Claude what to do differently (esc)']], then: [yes, yes, no] });
const choose = (head, ask, ...answers) => ({ kind: 'choice', head, ask, options: [...answers.map(([label, detail]) => [label, detail]), ['Type something.']], then: [...answers.map(([, , steps]) => steps), null] });
const held = [[4, say('Understood, I have left it as it was. Tell me how you would like it done.')]];

export const FLEET = [
  { id: 'tower', name: 'TOWER', slot: 'hub', spaces: [
    { id: 'w1', label: 'storefront', ship: 'falcon', slotAt: 0, sessions: [
      { name: 'Staging migrations', lead: 60, tasks: [
        { ask: 'Staging is two migrations behind production. Bring it up to date.', steps: [
          [6, ran('npm run migrate:status staging', '0041_add_invoice_due_dates   pending', '0042_index_customer_email    pending')],
          [12, read('db/migrations/0042_index_customer_email.sql', 14)],
          [14, say('Two are pending. The first adds a column with a default, the second builds an index concurrently, so neither locks a table for long. I can apply both now.')],
        ], question: shell('npm run migrate staging', 'Apply the two pending migrations to the staging database', 'npm run migrate commands in ~/work/storefront', [
          [5, ran('npm run migrate staging', '0041_add_invoice_due_dates   applied in 0.4 s', '0042_index_customer_email    applied in 21.8 s')],
          [8, ran('npm run test:smoke staging', '18 passed, 0 failed')],
          [5, say('Staging now matches production: both migrations are in, and the 18 smoke tests pass against it.')],
        ], held) },
        { ask: 'The checkout page shifts when the total loads. Find out why and fix it.', steps: [
          [9, read('src/checkout/Total.tsx', 88)],
          [16, say('The total renders as nothing until the price call returns, and then pushes the button down by a line.')],
          [12, edited('src/checkout/Total.tsx', 7, 2)],
          [18, ran('npm run test checkout', 'Tests: 31 passed, 31 total')],
        ], end: 'The row now keeps its height while the price loads, so nothing under it moves. All **31** checkout tests pass.' },
      ] },
      { name: 'Upload retries', lead: 38, tasks: [
        { ask: 'The upload client gives up on the first dropped connection. Make it retry with backoff and cover it with a test.', steps: [
          [6, read('src/upload/client.ts', 182)],
          [12, say('Every chunk goes through `sendChunk`, so the retry belongs there: three tries, doubling the wait from 250 ms, only on a dropped connection or a 5xx, never on a 4xx.')],
          [16, edited('src/upload/client.ts', 31, 4)],
          [20, wrote('src/upload/client.test.ts', 64)],
          [24, ran('npm test upload', 'retries a dropped connection', 'gives up after three tries', 'never retries a 4xx', 'Tests: 15 passed, 15 total')],
          [22, ran('npm run lint', 'No problems found')],
        ], end: 'Uploads now survive a dropped connection: three tries with a doubling wait, and a clear error after the last. **15** tests pass, three of them new.' },
        { ask: 'Now show the retry in the progress bar, so nobody thinks it is stuck.', steps: [
          [8, read('src/upload/Progress.tsx', 61)],
          [18, edited('src/upload/Progress.tsx', 19, 3)],
          [26, ran('npm test upload', 'Tests: 17 passed, 17 total')],
        ], end: 'The bar turns amber and says "Trying again" with the try it is on, then carries on from where it was.' },
      ] },
      { name: 'Release notes', lead: 70, tasks: [
        { ask: 'Write the release notes for 2.4 from the pull requests merged since 2.3.', steps: [
          [8, ran('git log v2.3..main --merges --oneline | wc -l', '41')],
          [20, wrote('docs/releases/2.4.md', 58)],
          [14, say('Four headline changes go up top, then the fixes grouped by area.')],
        ], end: 'The notes are in `docs/releases/2.4.md`. Two pull requests had no description, so I described them from their diffs; those are worth a look before it goes out.' },
      ] },
    ] },
    { id: 'w2', label: 'field notes', ship: 'tardis', slotAt: 1, sessions: [
      { name: 'Week summary', lead: 100, tasks: [
        { ask: "Summarise this week's field notes into one page.", steps: [
          [9, read('notes/thursday.md', 64)],
          [16, read('notes/friday.md', 91)],
          [18, wrote('notes/summary.md', 41)],
        ], end: 'Done: `notes/summary.md`, one page, three themes, and the open questions at the end.' },
      ] },
    ] },
  ] },
  { id: 'studio', name: 'STUDIO', slot: 'near-left', spaces: [
    { id: 'w1', label: 'atlas api', ship: 'endurance', slotAt: 0, sessions: [
      { name: 'Rate limits', lead: 45, tasks: [
        { ask: 'Add rate limiting to the public API.', steps: [
          [7, read('src/api/router.ts', 240)],
          [15, say('One middleware chain serves every route, so the limiter can sit there. Before I write it I need one decision from you.')],
        ], question: choose('Rate limits', 'How should the API limit requests?',
          ['Per API key', 'Each key gets its own budget, so a noisy customer only slows themselves.', [[6, edited('src/api/router.ts', 12, 1)], [9, wrote('src/api/limit.ts', 73)], [12, ran('npm test api', 'Tests: 52 passed, 52 total')], [4, say('Each key now has a budget of 600 requests a minute, and a refused call says when to come back.')]]],
          ['Per IP address', 'Works for anonymous calls too, but customers behind one office network share a budget.', [[6, edited('src/api/router.ts', 10, 1)], [9, wrote('src/api/limit.ts', 58)], [12, ran('npm test api', 'Tests: 50 passed, 50 total')], [4, say('Each address now has a budget of 600 requests a minute.')]]],
          ['Both, key first', 'Per key when a key is sent, per address when it is not.', [[6, edited('src/api/router.ts', 15, 1)], [9, wrote('src/api/limit.ts', 96)], [12, ran('npm test api', 'Tests: 57 passed, 57 total')], [4, say('Calls with a key are counted by the key, and the rest by address.')]]]) },
        { ask: 'Write the page of the API docs that covers the new limits.', steps: [
          [12, read('docs/api/errors.md', 120)],
          [22, wrote('docs/api/limits.md', 47)],
        ], end: 'The page is in `docs/api/limits.md`, with the headers a client should read and an example of waiting its turn.' },
      ] },
      { name: 'Flaky sign-in test', lead: 30, tasks: [
        { ask: 'The sign-in test fails about one run in ten on CI. Find out why.', steps: [
          [14, ran('for i in $(seq 40); do npx vitest run auth || echo FAIL; done | grep -c FAIL', '4')],
          [18, say('Four in forty. Every failure is the token expiry test, and each one ran across a second boundary: it makes a token that lasts one second and checks it against the real clock.')],
          [16, edited('src/auth/auth.test.ts', 6, 2)],
          [40, ran('for i in $(seq 200); do npx vitest run auth || echo FAIL; done | grep -c FAIL', '0')],
        ], end: 'It was the test, not the code. With the clock held still it passes **200** runs out of 200.' },
        { ask: 'Are there other tests that lean on the real clock?', steps: [
          [12, ran('grep -rln "Date.now()" src --include="*.test.ts"', 'src/billing/invoice.test.ts', 'src/session/timeout.test.ts')],
          [26, edited('src/session/timeout.test.ts', 5, 3)],
          [18, edited('src/billing/invoice.test.ts', 4, 2)],
          [20, ran('npx vitest run', 'Tests: 418 passed, 418 total')],
        ], end: 'Two more did. Both now use a clock the test sets itself, and the whole suite passes.' },
      ] },
      { name: 'Slow search query', lead: 85, tasks: [
        { ask: 'Search takes four seconds for large accounts. Make it fast.', steps: [
          [10, ran('psql atlas_dev -f explain.sql', 'Seq Scan on documents  (rows=1840211)', 'Execution Time: 4127.6 ms')],
          [22, wrote('db/migrations/0043_documents_search_index.sql', 9)],
          [20, ran('psql atlas_dev -f explain.sql', 'Bitmap Heap Scan on documents  (rows=214)', 'Execution Time: 38.2 ms')],
        ], end: 'It read all 1.8 million rows. With an index on account and search text the same query takes **38 ms**, down from 4.1 s.' },
      ] },
    ] },
    { id: 'w2', label: 'design system', ship: 'serenity', slotAt: 1, sessions: [
      { name: 'Dark theme tokens', lead: 20, tasks: [
        { ask: 'Move the dark theme onto tokens, one component at a time.', steps: [
          [10, ran('grep -rlE "#[0-9a-f]{6}" src/components | wc -l', '27')],
          [18, edited('src/components/Button.css', 14, 14)],
          [18, edited('src/components/Field.css', 11, 11)],
          [18, edited('src/components/Dialog.css', 17, 16)],
          [24, ran('npm run test:visual', '212 stories compared, 0 changed')],
        ], end: 'Three components moved, 24 to go. The visual tests find no difference in any of the 212 stories.' },
      ] },
      { name: 'Icon audit', lead: 95, tasks: [
        { ask: 'Which icons are drawn but never used?', steps: [
          [12, ran('node scripts/icon-usage.mjs', '184 icons, 31 never imported')],
          [18, wrote('docs/icon-audit.md', 44)],
        ], end: '31 of the 184 are never imported. The list is in `docs/icon-audit.md`; I have deleted nothing.' },
      ] },
    ] },
  ] },
  { id: 'laptop', name: 'LAPTOP', slot: 'near-right', spaces: [
    { id: 'w1', label: 'nightly evals', ship: 'rocinante', slotAt: 0, sessions: [
      { name: 'Eval sweep', lead: 26, tasks: [
        { ask: 'Run the nightly sweep and tell me what moved.', steps: [
          [12, ran('python run_evals.py --suite nightly', 'suite 1 of 6: extraction    0.912')],
          [26, ran('python run_evals.py --resume', 'suite 2 of 6: routing       0.874', 'suite 3 of 6: summaries     0.803')],
          [30, ran('python run_evals.py --resume', 'suite 4 of 6: long files    0.761', 'suite 5 of 6: tables        0.889')],
          [28, ran('python run_evals.py --resume', 'suite 6 of 6: refusals      0.968')],
        ], end: 'Five suites are within a point of last night. **Long files** fell from 0.803 to 0.761, all of it on inputs over 200 pages.' },
      ] },
      { name: 'Score chart', lead: 74, tasks: [
        { ask: "Chart last week's scores against this week's.", steps: [
          [10, read('results/history.csv', 912)],
          [20, wrote('charts/weekly.py', 52)],
          [14, ran('python charts/weekly.py', 'saved charts/weekly.svg')],
        ], end: 'The chart is in `charts/weekly.svg`: one line a suite, with the two model changes marked.' },
      ] },
    ] },
    { id: 'w2', label: 'docs site', ship: 'planetexpress', slotAt: 1, sessions: [
      { name: 'Docs search', lead: 58, tasks: [
        { ask: 'Add search to the docs site.', steps: [
          [9, read('site.config.mjs', 77)],
          [17, say('The site is static, so an index made at build time and read in the browser needs no server.')],
          [14, edited('site.config.mjs', 9, 0)],
        ], question: change('src/layouts/Page.astro', ["  import Header from '../components/Header.astro';", "+ import Search from '../components/Search.astro';", '  ---', '  <Header>', '+   <Search placeholder="Search the docs" />', '  </Header>'], [
          [5, edited('src/layouts/Page.astro', 2, 0)],
          [12, ran('npm run build', '148 pages, search index 212 kB')],
          [5, say('Search is in the header of every page. The index is 212 kB and is only fetched on the first key.')],
        ], held) },
        { ask: 'Check every link in the docs.', steps: [
          [22, ran('npm run check:links', '1,306 links, 3 broken')],
          [20, edited('src/content/install.md', 3, 3)],
          [18, ran('npm run check:links', '1,306 links, 0 broken')],
        ], end: 'Three links were broken, all in the install guide after its headings changed. They are fixed.' },
      ] },
      { name: 'Install guide', lead: 66, tasks: [
        { ask: 'Read the install guide as a newcomer and fix what is unclear.', steps: [
          [14, read('src/content/install.md', 133)],
          [24, edited('src/content/install.md', 21, 38)],
        ], end: 'It is 17 lines shorter. The one command now comes first, and what it needs is said before it, not after it fails.' },
      ] },
    ] },
  ] },
  { id: 'homelab', name: 'HOMELAB', slot: 'far-left', spaces: [
    { id: 'w1', label: 'photo index', ship: 'razorcrest', slotAt: 0, sessions: [
      { name: 'Rebuild the index', lead: 34, tasks: [
        { ask: 'Rebuild the photo index and keep the albums.', steps: [
          [10, ran('./index.sh --dry-run', '12,480 photos, 96 albums')],
          [34, ran('./index.sh --rebuild', '4,000 of 12,480')],
          [34, ran('./index.sh --rebuild --resume', '12,480 of 12,480')],
        ], end: 'Rebuilt: **12,480** photos, and all 96 albums came through with the same counts as before.' },
      ] },
      { name: 'Duplicate finder', lead: 52, tasks: [
        { ask: 'Find the duplicate photos and clear them out.', steps: [
          [12, ran('./dupes.sh --report', '318 pairs with the same contents, 2.1 GB')],
          [14, say('All 318 pairs are the same byte for byte. I would keep the copy that is in an album and move the other to the trash folder, where it stays for 30 days.')],
        ], question: shell('./dupes.sh --move-to-trash --keep-albums', 'Move 318 duplicate photos to the trash folder', './dupes.sh commands in ~/photos', [
          [6, ran('./dupes.sh --move-to-trash --keep-albums', '318 moved, 2.1 GB')],
          [6, ran('./index.sh --dry-run', '12,162 photos, 96 albums')],
          [4, say('Moved 318 photos to the trash folder. Every album still has all its photos.')],
        ], held) },
      ] },
    ] },
    { id: 'w2', label: 'backups', ship: 'anvil', slotAt: 1, sessions: [
      { name: 'Restore drill', lead: 90, tasks: [
        { ask: "Prove that last night's backup can be restored.", steps: [
          [12, ran('restic snapshots --latest 1', '1 snapshot, 41.8 GiB')],
          [28, ran('restic restore latest --target /tmp/drill', '88,213 files restored')],
          [22, ran('./compare.sh /tmp/drill', '88,213 files compared, 0 differ')],
        ], end: 'It restores: **88,213** files, and none of them differ from the live copy.' },
      ] },
    ] },
  ] },
  { id: 'buildbox', name: 'BUILDBOX', slot: 'far-right', spaces: [
    { id: 'w1', label: 'mobile app', ship: 'bebop', slotAt: 0, sessions: [
      { name: 'Order alerts', lead: 56, tasks: [
        { ask: 'Wire up push notifications for order updates.', steps: [
          [9, read('ios/App/Notifications.swift', 96)],
          [15, say('The app already asks for permission, so what is missing is one handler and the call from the server.')],
          [14, edited('server/orders/notify.ts', 22, 1)],
        ], question: change('ios/App/AppDelegate.swift', ['  func application(_ app: UIApplication,', '+     didReceiveRemoteNotification info: [AnyHashable: Any]) {', '+   OrderAlerts.shared.handle(info)', '+ }'], [
          [5, edited('ios/App/AppDelegate.swift', 3, 0)],
          [16, ran('xcodebuild test -scheme App', '94 tests passed')],
          [5, say('An order that changes state now sends one alert, and tapping it opens that order. All 94 tests pass.')],
        ], held) },
        { ask: 'Keep the alerts quiet at night unless a delivery is at the door.', steps: [
          [14, read('server/orders/notify.ts', 118)],
          [22, edited('server/orders/notify.ts', 16, 4)],
          [18, ran('npm test orders', 'Tests: 40 passed, 40 total')],
        ], end: 'Between 22:00 and 07:00 only "at the door" gets through; the rest wait for the morning in one summary.' },
      ] },
      { name: 'Offline orders', lead: 18, tasks: [
        { ask: 'Make the order list work offline.', steps: [
          [10, read('ios/App/OrderStore.swift', 154)],
          [20, say('The store throws its list away when a refresh fails. I will keep the last 50 orders on disk and show how old they are.')],
          [24, edited('ios/App/OrderStore.swift', 48, 12)],
          [30, ran('xcodebuild test -scheme App', '97 tests passed')],
        ], end: 'With no signal the list shows the last 50 orders and when they were fetched. It refreshes by itself once the phone is back.' },
      ] },
    ] },
    { id: 'w2', label: 'render queue', ship: 'milano', slotAt: 1, sessions: [
      { name: 'Product shots', lead: 44, tasks: [
        { ask: 'Render the product shots again with the new lighting.', steps: [
          [12, ran('./render.sh --preset studio --all', '6 of 48')],
          [38, ran('./render.sh --resume', '22 of 48')],
          [38, ran('./render.sh --resume', '48 of 48')],
        ], end: 'All **48** are done. Two came out brighter than the rest; I have listed them in `renders/check.txt`.' },
      ] },
      { name: 'Queue cleanup', lead: 80, tasks: [
        { ask: 'Why are there jobs in the queue from last month?', steps: [
          [11, ran('./queue.sh list --older-than 7d', '9 jobs, all "waiting for a worker"')],
          [22, read('queue/worker.py', 208)],
          [18, edited('queue/worker.py', 8, 3)],
        ], end: 'A worker that died kept its claim for good. Claims now run out after ten minutes, and the nine old jobs have finished.' },
      ] },
    ] },
  ] },
];
