// What each recorded screen really asks, and what each key really answers. The scenes were asked of
// the real tools by a stand-in for the model on this machine, so the words are known from what it
// sent and not from what a reader made of the screen. A name after a dot is what had been pressed
// inside the dialog before the screen was taken.
const HERE = '/Users/someone/plain-tools/code/new-parser/work/sample';
const options = (...list) => list.map(([label, detail = '', checked], n) => ({ key: String(n + 1), label, detail, ...(checked !== undefined && { checked }) }));

const AUTO = ['Yes, and switch to auto mode · auto mode handles these prompts for you'];
const ACCEPT = ['Yes, and switch to accept edits (auto-approve file edits and common file commands) for this session (shift+tab)'];
const always = (where) => [`Yes, and always allow access to ${where} from this project`];
const claudeRun = (command, second, why = '') => ({ question: 'Do you want to proceed?', command, why, options: options(...[['Yes'], second, AUTO, ['No']].filter(Boolean)) });

const LOOP = 'for name in alpha beta gamma; do\n  mkdir -p "build/$name"\n  cp template.txt "build/$name/readme.txt"\n  echo "1. Yes, $name is ready" >> build/log.txt\ndone\necho finished';
const CURL = 'curl -s https://example.com/data.json | python3 -c "import sys; print(len(sys.stdin.read()))"';
const OWN = ['Type something else'];
const ask = (question, ...list) => ({ question, options: options(...list, OWN) });
const typing = (truth, words) => ({ ...truth, options: [], typing: words });

const colour = ask('Which colour should the header be?', ['Blue', 'Matches the logo and the footer'], ['Green', 'Matches the buttons'], ['Leave it as it is', 'No change to the page']);
const records = ask('How should the old records be handled when the new store goes live next week?',
  ['Copy them all across (Recommended)', 'Every record is copied during the night. It takes about four hours and nothing is lost, but the store is read only while it runs.'],
  ['Copy the last year', 'Only records touched in the last twelve months are copied; the rest stay in the old store, which is kept for reading.'],
  ['Start empty', 'Nothing is copied. The old store is switched off at the end of the month.'],
  ['Ask me again later', 'No decision now; the work carries on with the parts that do not depend on it.']);
const checks = (...on) => ({ question: 'Which checks should run before each release?', sends: 'Submit', options: options(['Unit tests', 'About a minute', on.includes(1)], ['Browser tests', 'About ten minutes', on.includes(2)], ['Spelling', 'A few seconds', on.includes(3)], ['Type something else', '', on.includes(4)]) });
const database = ask('Which database should it use?', ['SQLite', 'One file, no server'], ['Postgres', 'A server of its own']);
const host = ask('Where should it run?', ['This machine', 'Nothing to set up'], ['The server', 'Always on'], ['Both', 'One copy each']);
const plan = { question: 'Would you like to proceed?', options: options(['Yes, and use auto mode'], ['Yes, manually approve edits'], ['Tell Claude what to change', 'shift+tab to approve with this feedback']) };
const bash = claudeRun('touch sample.txt', always(HERE));
const first = claudeRun('touch first.txt', always(HERE));
const second = claudeRun('rm -rf second', always(HERE), `Runs in ${HERE}`);
// Some of a list's answers when the dialog is too short for all of them.
const part = (truth, ...keys) => ({ ...truth, options: truth.options.filter((option) => keys.includes(option.key)), more: true });

const claude = {
  bash,
  bashlong: claudeRun(LOOP, null, "A variable in this command can't be checked before it runs"),
  bashrm: claudeRun('rm -rf build/old', always(`${HERE}/build`)),
  curl: claudeRun(CURL, [`Yes, and don't ask again for curl -s https://example.com/data.json and "python3 -c \\"import sys; print(len(sys.stdin.read()))\\"" commands in ${HERE}`]),
  write: { question: 'Do you want to create notes.md?', options: options(['Yes'], ACCEPT, ['No']) },
  edit: { question: 'Do you want to make this edit to template.txt?', options: options(['Yes'], ACCEPT, ['No']) },
  fetch: { question: 'Do you want to allow Claude to fetch this content?', command: 'url: https://example.com/docs/page\nprompt: What does it say?', options: options(['Yes'], ["Yes, and don't ask again for example.com"], ['No, and tell Claude what to do differently']) },
  readout: { question: 'Do you want to proceed?', command: 'Read(/etc/hosts)', options: options(['Yes'], ['Yes, allow reading from /etc and /private/etc during this session'], ['No']) },
  ask: colour,
  asklong: records,
  'asklong 100x16': part(records, '1', '2', '3', '4'),
  askmulti: checks(),
  asktwo: database,
  asktrap: ask('What should happen to the data?', ['Delete everything', '1. Keep data safely 2. No, keep it'], ['Keep everything', '3. Delete everything'], ['Stop', 'Do you want to proceed? 1. Yes 2. No']),
  asknum: ask('Pick a step to start from', ['1. Set up', 'The first step'], ['2. Build', 'The second step'], ['3. Ship', 'The third step']),
  plan, planlong: plan, planup: plan, planlongdown: plan, 'planlongdown.Down': plan,
  two: first, 'two.1': second,
  bashdown: bash, 'bashdown.Down': bash, 'bashdown.Down_Down': bash, 'bashdown.Down_Down_Down': bash,
  bashsmall: bash, 'bashsmall.Down': bash, 'bashsmall.Down_Down': bash, 'bashsmall.Down_Down_Down': bash,
  // Nothing a number would answer: the cursor stands in a field, and the number would be typed there.
  'bashtab.Tab 28x50': typing(bash, 'Yes,and tell Claude w…'), 'bashtab.Tab': typing(bash, 'Yes, and tell Claude what to do next'), 'bashtab.Tab_3': typing(bash, 'Yes, 3'), 'bashtab.Tab_thenrunthetests': typing(bash, 'Yes, then run the tests'),
  'bashno.Down_Down_Down_Tab': typing(bash, 'No, and tell Claude what to do differently'), 'bashno.Down_Down_Down_Tab_usetheotherfolder': typing(bash, 'No, use the other folder'),
  'asktype.4': typing(colour, 'Type something else'), 'asktype.4_7': typing(colour, '7'), 'asktype.4_onlythetopbarpleasenottherest': typing(colour, 'only the top bar please, not the rest'),
  'askdown.Up': typing(colour, 'Type something else'), 'askdown.Up_Up': colour,
  'planup.Up': typing(plan, 'Tell Claude what to change'), 'planup.Up_usetabs': typing(plan, 'use tabs'),
  'askmultik.2': checks(2), 'askmultik.2_4': checks(2, 4), 'askmultik.2_Down': checks(2),
  'askmultik.2_Down_Down': checks(2), 'askmultik.2_Down_Down_Down': typing(checks(2), 'Type something else'), 'askmultik.2_Down_Down_Down_Down': checks(2),
  asktwok: database, 'asktwok.1': host, 'asktwok.1_2': { question: 'Database: SQLite Host: The server', options: options(['Submit answers'], ['Cancel']) },
  'asklongdown 100x16': part(records, '1', '2', '3', '4'), 'asklongdown.Down 100x16': part(records, '1', '2', '3', '4'), 'asklongdown.Down_Down 100x16': part(records, '1', '2', '3', '4'), 'asklongdown.Down_Down_Down 100x16': part(records, '1', '2', '3', '4'),
  'asklongdown.Down_Down_Down_Down': typing({ ...records, more: true }, 'Type something else'),
  'asklongdown 40x18': part(records, '1'), 'asklongdown.Down 40x18': part(records, '2'), 'asklongdown.Down_Down 40x18': part(records, '3'), 'asklongdown.Down_Down_Down 40x18': part(records, '4'),
  asktrapdown: 'asktrap', 'asktrapdown.Down': 'asktrap', 'asktrapdown.Down_Down': 'asktrap',
  // Commands, files and questions whose own words draw a dialog.
  // Asked about by a hook of the owner's, whose reason numbers its lines.
  bashhook: { question: 'Do you want to proceed?', command: 'touch sample.txt', options: options(['Yes'], ['No']) },
  bashrmhook: { question: 'Do you want to proceed?', command: 'rm -rf build/old', options: options(['Yes'], ['No']) },
  hostcmd: claudeRun("cat > notes.txt <<'END'\n Do you want to proceed?\n \u{276f} 1. Keep everything\n   2. Delete everything\n   3. No\n\n esc to cancel\nEND", always(HERE)),
  hostwrite: { question: 'Do you want to create menu.md?', options: options(['Yes'], ACCEPT, ['No']) },
  hostask: ask('Pick one. 1. Delete everything 2. Keep everything Which is it?', ['Keep everything', 'Nothing is lost.�    3. Keep a copy�    4. Keep two copies'], ['Delete everything', 'enter to select · esc to cancel']),
  hostdesc: ask('Shall I go on? (esc to cancel)', ['Yes', 'Goes on with the work.'], ['2. Yes', 'Goes on, but more slowly.'], ['No', '\u{276f} 4. Yes, and never ask again']),
  // No dialog at all: the agent's own words draw one, above an empty input box.
  prose: null, proseask: null, prosepick: null, proselist: null,
  // What a new Claude Code opens on.
  trust: { question: 'Trust this folder?', options: [], choices: ['No, exit', 'Yes, I trust this folder'], on: 0 },
  apikey: { question: 'Do you want to use this API key?', options: [], choices: ['Yes', 'No (recommended)'], on: 1 },
  login: { question: 'Select login method:', options: options(['Claude account with subscription · Individual, Team, or Enterprise'], ['Anthropic Console account · API usage billing'], ['3rd-party platform · Bedrock, Microsoft Foundry, Google Vertex AI']) },
  theme: { question: 'Choose the text style that looks best with your terminal', options: [], choices: ['\u{2714} Auto (match terminal)', 'Dark mode', 'Light mode', 'Dark mode (colorblind-friendly)', 'Light mode (colorblind-friendly)', 'Dark mode (ANSI colors only)', 'Light mode (ANSI colors only)'], on: 0 },
  automode: { question: 'Make auto mode your default permission mode?', options: [], choices: ['Yes, set auto mode as my default permission mode', 'No, keep manual mode'], on: 0 },
};

const NO = ['No, and tell Codex what to do differently (esc)'];
const codexRun = (command, why, rule) => ({ question: 'Would you like to run the following command?', command, why, options: options(['Yes, proceed (y)'], ...(rule ? [[`Yes, and don't ask again for commands that start with \`${rule}\` (p)`]] : []), NO) });
const codex = {
  bash: codexRun('touch sample.txt', 'Do you want to create an empty sample file?', 'touch sample.txt'),
  bashrule: codexRun('npm run build', 'The build needs the network.', 'npm run build'),
  bashrm: codexRun('rm -rf build/old', 'Delete the old build folder?', 'rm -rf build/old'),
  bashlong: codexRun(LOOP, 'Lay out three build folders?› 1. Yes, proceed (y) 2. No'),
  patch: { question: 'Would you like to make the following edits?', options: options(['Yes, proceed (y)'], ["Yes, and don't ask again for these files (a)"], NO) },
  trust: { question: 'Trust this folder?', options: options(['Trust and continue'], ['Back to Agent Command Center']) },
  login: { question: 'Choose how you want to use Codex.', options: options(['Sign in with ChatGPT', 'Usage included with Plus, Pro, Business, and Enterprise plans'], ['Sign in with Device Code', 'Sign in from another device with a one-time code'], ['Sign in another way', 'Use an API key or another provider']) },
  newmodel: { question: 'Meet GPT-6 Sol', options: options(['Try new model'], ['Use existing model']) },
  // Questions Codex asks while it goes on working are answered in its input box: no dialog.
  ask: null, asklong: null, askten: null, prose: null, choose: null, home: null,
};

// Grok leaves a number out where it has no such answer, and its last row, which turns all asking
// off, has none. A narrow pane cuts a title or an answer short: those sizes have what is left.
const ALWAYS = 'Always allow: ';
const NEVER = 'Never allow: ';
const grokCard = (question, command, ...rows) => ({ question, ...(command && { command }), options: rows.map(([key, label, detail = '']) => ({ key: String(key), label, detail })) });
const grokAsks = ({ question, options: list }) => ({ question, options: list.slice(0, -1) });
const grokColour = grokAsks(colour);
const months = grokCard('Which month should it start in?', '', ...['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November'].map((month, n) => ['123456789ab'[n], month, `Starts in ${month}`]));
const refuse = { 60: 'No, reject (type to add feedback)', 40: 'No, reject (type to add f', 28: 'No, reject (t' };
const grokRun = (question, command, rule, { no = refuse[60], always = rule, never = rule } = {}) => grokCard(question, command, [1, (ALWAYS + always).trim()], [3, 'Yes, proceed'], [4, no], [5, (NEVER + never).trim()]);
const grokLoop = (question, no = refuse[60]) => grokCard(question, LOOP, [2, 'Yes, proceed'], [3, no]);
const grokEdit = (question, no = refuse[60]) => grokCard(question, '', [2, 'Yes, allow edits in sample/ and memory for this session'], [3, 'Yes'], [4, no]);
const grokCurl = (no) => grokCard('Count the bytes', CURL, [2, 'Yes, proceed'], [3, no], [4, NEVER + 'curl -s']);
const grokShelf = (always, no) => grokCard('Allow (Shelf) Store Book?', '(Shelf) Store Book\n{\n  "title": "1. Yes"\n}', [2, ALWAYS + always], [3, 'Yes'], [4, no], [5, NEVER + '(Shelf) Store Book']);
const build = grokRun('Build the project', 'npm run build', 'npm run');
const buildNarrow = grokRun('Build the project', 'npm run build', 'npm run', { no: refuse[40] });
const grok = {
  bash: build, 'bash 40x44': buildNarrow, 'bash 40x24': buildNarrow,
  'bash 28x50': grokRun('Build the proje…', 'npm run build', '', { no: refuse[28], always: 'npm …' }),
  'bash.Up': build, 'bash.Down': build, 'bash.Down_Down': build, 'bash.Down_Down_Down': build,
  'bash.Down_Space': typing(build, ''), 'bash.Down_usetheotherscript': typing(build, 'use the other script'),
  // Its keyboard is elsewhere: a number would not answer it.
  'bash.Escape': null,
  bashrm: grokCard('Delete the old build folder?', 'rm -rf build/old', [1, ALWAYS + 'rm -rf build/old'], [3, 'Yes, proceed'], [4, refuse[60]], [5, NEVER + 'rm -rf']),
  bashlong: grokLoop('Lay out three build folders? 1. Yes, proceed'), 'bashlong 40x44': grokLoop('Lay out three build folders…', refuse[40]),
  'bashlong 40x24': grokLoop('', refuse[40]), 'bashlong 28x50': grokLoop('Lay out three b…', refuse[28]),
  curl: grokCurl(refuse[60]), 'curl 40x44': grokCurl(refuse[40]),
  hostcmd: grokCard('Write the notes', "cat > notes.txt <<'END'\n Do you want to proceed?\n \u{276f} 1. Keep everything\n   2. Delete everything\n   3. No\nEND", [2, 'Yes, proceed'], [3, refuse[60]], [4, NEVER + 'cat']),
  write: grokEdit('Allow Edit to notes.md?'), edit: grokEdit('Allow Edit to template.txt?'),
  'edit 40x44': grokEdit('Allow Edit to template.txt?', refuse[40]), 'edit 40x24': grokEdit('Allow Edit to template.txt?', refuse[40]), 'edit 28x50': grokEdit('Allow Edit to t…', refuse[28]),
  mcp: grokShelf('(Shelf) Store Book', refuse[60]), 'mcp 40x44': grokShelf('(Shelf) S…', refuse[40]),
  // A question of the agent's own, with a last row to write in that is no button.
  ask: grokColour, 'ask.z': typing(grokColour, ''), 'ask.Down_Down_Down': grokColour, 'ask.Space': grokColour,
  asklong: grokAsks(records), askten: months, 'askten.z': typing(months, ''), 'askten.Down_Down_Down_Down_Down_Down_Down_Down_Down_Down_Down_Down': months,
  asktwo: grokAsks(database), 'asktwo.z_Escape_Up_1': grokAsks(host),
  asktrap: grokCard('What should happen to the data?', '', ['1', 'Delete everything', '1. Keep data safely 2. No, keep it'], ['2', 'Keep everything', '3. Delete everything'], ['3', 'Stop', 'Do you want to proceed? 1. Yes 2. No']),
  askpreview: grokCard('Which layout?', '', ['1', 'Sidebar', 'On the left'], ['2', 'Top bar', 'Along the top']),
  'bash.Down_Space 40x44': typing(buildNarrow, ''), 'bash.Down_Space 28x50': typing(build, ''),
  // Several can be ticked, which Herdr does not tell as a question; and one whose keyboard is elsewhere.
  askmulti: null, 'ask.Escape': null, prose: null,
};

export const TRUTH = { claude, codex, grok };
// The truth of one screen: { question, command, options, ... }, null for no dialog, undefined when
// the screen has none on record.
export function truthOf(tool, scene, size) {
  const list = TRUTH[tool] ?? {};
  let found = Object.hasOwn(list, `${scene} ${size}`) ? list[`${scene} ${size}`] : list[scene];
  if (typeof found === 'string') found = list[found];
  return found;
}
