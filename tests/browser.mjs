// Optional browser checks. Run with node tests/browser.mjs in a checkout with Playwright.
// All answers and prompts go to the disposable CLI in fixture.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { connect, fixture } from './fixture.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function visit(t) {
  let browser;
  t.after(() => browser?.close());
  const f = await fixture(t);
  const stream = await connect(t, f.base);
  const first = await stream.until((a) => a.dialog?.question === 'Read A?');
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM,
    args: process.platform === 'darwin' ? ['--use-gl=angle', '--use-angle=metal'] : ['--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const open = async (query = '?open=demo/w1:p1') => page.goto(f.base + '/' + query, { waitUntil: 'domcontentloaded' });
  return { ...f, ...stream, first, page, errors, open };
}

test('changing the question with identical buttons disarms Enter and a new choice still works', { timeout: 60000 }, async (t) => {
  const { page, open, errors, state, save, inputs, keys, first } = await visit(t);
  await open();
  await page.waitForFunction(() => document.querySelector('#panel-question').textContent === 'Read A?');
  const pick = async () => {
    // Keep pressing only until the short delay for a newly presented question elapses.
    await page.locator('#panel-talk').focus();
    for (let i = 0; i < 25 && await page.locator('#panel-confirm').isHidden(); i++) {
      await page.keyboard.press('1');
      await page.waitForTimeout(70);
    }
    assert.ok(await page.locator('#panel-confirm').isVisible());
  };
  await pick();
  assert.deepEqual(inputs(), []);
  state.screens['w1:p1'] = 'Read B?\n1. Yes\n2. No';
  save();
  assert.equal((await keys({ seq: first.seq, revision: first.dialog.revision })).status, 409);
  await page.waitForFunction(() => document.querySelector('#panel-question').textContent === 'Read B?');
  assert.ok(await page.locator('#panel-confirm').isHidden());
  await page.keyboard.press('Enter');
  await pick();
  const answer = page.waitForResponse((r) => r.url().endsWith('/api/keys'));
  await page.keyboard.press('Enter');
  assert.equal((await answer).status(), 200);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['1'] }]);
  assert.deepEqual(errors, []);
});

test('a delayed success clears only what was sent, and switching away and back preserves a draft', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, errors } = await visit(t);
  await open('?open=demo/w1:p2');
  const box = page.locator('#panel-text');
  const slow = Promise.withResolvers();
  const sent = Promise.withResolvers();
  await page.route('**/api/prompt', async (route) => {
    const response = await route.fetch();
    sent.resolve();
    await slow.promise;
    await route.fulfill({ response });
  });
  await box.fill('First reply');
  await box.press('Enter');
  await sent.promise;
  await box.fill('Draft two');
  slow.resolve();
  await page.locator('#panel-sent').waitFor();
  assert.equal(await box.inputValue(), 'Draft two');
  await page.locator('[data-session="demo/w1:p1"]').click();
  await page.locator('#panel-question').waitFor();
  await page.locator('[data-session="demo/w1:p2"]').click();
  assert.equal(await box.inputValue(), 'Draft two');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await box.waitFor();
  assert.equal(await box.inputValue(), 'Draft two');
  assert.deepEqual(inputs(), [{ cmd: 'prompt', pane: 'w1:p2', args: ['First reply'] }]);
  assert.deepEqual(errors, []);
});

test('a session opens before the deck loads, and a missing unused hull cannot block the fleet', { timeout: 60000 }, async (t) => {
  const { page, open, errors } = await visit(t);
  const waiting = Promise.withResolvers();
  const paths = [];
  page.on('request', (r) => paths.push(new URL(r.url()).pathname));
  await page.route('**/world/deck.js', async (route) => {
    await waiting.promise;
    await route.continue();
  });
  await page.route('**/world/ships/anvil/hull.glb', (r) => r.fulfill({ status: 404 }));
  try {
    const opening = open();
    await page.locator('#panel-question').waitFor({ timeout: 4500 });
    assert.equal(await page.locator('#panel-question').textContent(), 'Read A?');
    waiting.resolve();
    await opening;
    await page.waitForFunction(() => window.herdrWorld?.fleet.entries().length === 2);
    assert.equal(await page.locator('#panel-question').textContent(), 'Read A?');
    assert.equal(paths.includes('/world/ships/anvil/hull.glb'), false);
    // Wait for a settled frame. No background work should fetch the stores
    // while the owner is reading the session that opened on arrival.
    await page.waitForFunction(() => window.herdrWorld.renderer.info.render.calls > 10);
    assert.deepEqual(paths.filter((p) => p.endsWith('/hull.glb')), ['/world/ships/kestrel/hull.glb']);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.herdrWorld.podium.facts()?.name === 'Mule');
    assert.ok(paths.includes('/world/ships/mule/hull.glb'));
    assert.equal(paths.filter((p) => p.endsWith('/kestrel/hull.glb')).length, 1);
    assert.equal(paths.filter((p) => p.endsWith('/station.glb')).length, 1);
    assert.deepEqual(errors, []);
  } finally {
    waiting.resolve();
  }
});

test('start, search, open and switch sessions even if the entire 3D view is unavailable', { timeout: 30000 }, async (t) => {
  const { page, open, inputs, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  await open('');
  const search = page.getByRole('combobox', { name: 'Find a session' });
  await search.waitFor({ timeout: 4000 });
  await page.getByRole('option').first().waitFor();
  assert.match(await page.getByRole('option').first().innerText(), /Alpha/);
  const top = (await search.boundingBox()).y;
  await search.fill('synthetic Beta');
  assert.equal((await search.boundingBox()).y, top, 'filtering must not move the input');
  await search.press('Enter');
  await page.locator('#panel-text').fill('Keep me');
  await page.keyboard.press('Control+k');
  await search.fill('Alpha');
  await search.press('Enter');
  await page.locator('#panel-question').waitFor();
  await page.keyboard.press('Escape');
  await search.waitFor();
  await search.fill('Beta');
  await search.press('Enter');
  assert.equal(await page.locator('#panel-text').inputValue(), 'Keep me');
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('launch, orbit and return from a lazily loaded ship without sending input to its agents', { timeout: 120000 }, async (t) => {
  const { page, open, inputs, errors } = await visit(t);
  page.setDefaultTimeout(45000);
  const paths = [];
  page.on('request', (r) => paths.push(new URL(r.url()).pathname));
  await open('?graphics=low');
  await page.waitForFunction(() => window.herdrWorld?.sorties.list().some((s) => s.state === 'docked'));
  assert.equal(paths.includes('/world/droids/astromech.glb'), false, 'roaming crew is off at low graphics');
  await page.locator('#enter-go').click();
  await page.keyboard.press('Tab');
  await page.locator('#panel-question').waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('h');
  await page.waitForFunction(() => window.herdrWorld.voyage.here()?.ship === 'kestrel');
  await page.locator('#panel').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('#cockpit').waitFor();
  const skip = async () => {
    await page.locator('#skip-scene').waitFor();
    await page.keyboard.press('Space');
  };
  await page.keyboard.press('t');
  await skip();
  await page.waitForFunction(() => window.herdrWorld.voyage.report().mode === 'orbit');
  assert.equal(await page.evaluate(() => window.herdrWorld.voyage.report().bodies), 2);
  if (await page.locator('#panel').isVisible()) await page.keyboard.press('Escape');
  await page.keyboard.press('b');
  await skip();
  await page.waitForFunction(() => window.herdrWorld.voyage.here()?.docked);
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('an upload finishing on a different tab stays with the original reply and a held Enter sends nothing', { timeout: 30000 }, async (t) => {
  const { page, open, inputs, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  const pending = Promise.withResolvers();
  const resume = Promise.withResolvers();
  await page.route('**/api/attach**', async (route) => {
    const response = await route.fetch();
    pending.resolve(response.ok());
    await resume.promise;
    await route.fulfill({ response });
  });
  await open('?open=demo/w1:p2');
  const box = page.locator('#panel-text');
  await box.fill('First draft');
  await box.evaluate(async (input) => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    const items = new DataTransfer();
    items.items.add(new File([blob], 'blank.png', { type: 'image/png' }));
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: items, bubbles: true }));
  });
  assert.equal(await pending.promise, true);
  await page.locator('[data-session="demo/w1:p1"]').click();
  assert.equal(await page.locator('#panel-shots img').count(), 0);
  resume.resolve();
  await page.locator('[data-session="demo/w1:p2"]').click();
  await page.locator('#panel-shots [data-state="ready"]').waitFor();
  await box.dispatchEvent('keydown', { key: 'Enter', code: 'Enter', repeat: true });
  await page.waitForTimeout(300);
  assert.deepEqual(inputs(), []);
  assert.equal(await box.inputValue(), 'First draft');
  await box.press('Enter');
  await page.locator('#panel-sent').waitFor();
  assert.equal(inputs().length, 1);
  assert.equal(inputs()[0].pane, 'w1:p2');
  assert.match(inputs()[0].args[0], /^First draft\n.+paste-.+\.png$/);
  assert.equal(await page.locator('#panel-shots img').count(), 0);
  assert.deepEqual(errors, []);
});

test('closing a session releases the editor before the next deck or helm key', { timeout: 30000 }, async (t) => {
  const { page, open, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  await open('?open=demo/w1:p2');
  const focusedInside = await page.locator('#panel-text').evaluate((box) => {
    box.focus();
    box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
    return document.getElementById('panel').contains(document.activeElement);
  });
  assert.equal(focusedInside, false);
  assert.deepEqual(errors, []);
});

test('background alerts are opt-in and omit session names, paths and prompts', { timeout: 45000 }, async (t) => {
  const { page, open, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  // Observe the browser boundary without requesting OS permission or showing a real alert.
  await page.addInitScript(() => {
    window.notices = [];
    window.requests = 0;
    window.Notification = class {
      static permission = 'default';
      static async requestPermission() {
        window.requests++;
        this.permission = 'granted';
        return this.permission;
      }
      constructor(title, options) { window.notices.push({ title, ...options }); }
    };
  });
  await open('');
  await page.getByRole('option').first().waitFor();
  assert.equal(await page.evaluate(() => window.requests), 0);
  await page.keyboard.press('y');
  await page.getByRole('checkbox', { name: /Notify me/ }).check();
  assert.equal(await page.evaluate(() => window.requests), 1);
  await page.keyboard.press('Escape');
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { value: true }));
  const agent = state.agents[1];
  agent.agent_status = 'done';
  agent.state_change_seq++;
  save();
  await page.waitForFunction(() => window.notices.length > 0);
  agent.agent_status = 'blocked';
  agent.state_change_seq++;
  state.screens['w1:p2'] = 'Open the private file?\n1. Yes\n2. No';
  save();
  await page.waitForFunction(() => window.notices.length >= 2);
  const notices = await page.evaluate(() => window.notices);
  assert.equal(notices.length, 2);
  assert.match(notices[0].body, /finished/i);
  assert.match(notices[1].body, /needs you/i);
  assert.doesNotMatch(JSON.stringify(notices), /Beta|Synthetic|private|sample/);
  assert.deepEqual(errors, []);
});

test('an unavailable docked hull leaves its sessions usable, and a new berth still loads', { timeout: 90000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/ships/kestrel/hull.glb', (r) => r.fulfill({ status: 404 }));
  const attempted = page.waitForResponse((r) => r.url().endsWith('/kestrel/hull.glb'));
  await open('?graphics=low');
  assert.equal((await attempted).status(), 404);
  await page.getByRole('option', { name: /Alpha/ }).click();
  await page.locator('#panel-question').waitFor();
  state.workspaces.push({ workspace_id: 'w2', label: 'Another sample', number: 2 });
  state.tabs.push({ workspace_id: 'w2', tab_id: 'w2:t1' });
  state.agents.push({ ...state.agents[1], workspace_id: 'w2', pane_id: 'w2:p1', tab_id: 'w2:t1', name: 'Gamma' });
  state.screens['w2:p1'] = 'Another sample screen.';
  save();
  await page.waitForFunction(() => window.herdrWorld?.fleet.towing());
  await page.evaluate(() => window.herdrWorld.fleet.rush());
  await page.waitForFunction(() => window.herdrWorld?.fleet.entries().some((a) => a.key === 'demo/w2:p1'));
  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox');
  await search.fill('Gamma');
  await search.press('Enter');
  await page.waitForFunction(() => document.getElementById('panel-talk').textContent.includes('Another sample'));
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('opening Systems cancels an armed answer before the overlay handles its own keys', { timeout: 30000 }, async (t) => {
  const { page, open, inputs, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  await open();
  await page.locator('#panel-keys [data-key="1"]').waitFor();
  await page.waitForTimeout(700);
  await page.keyboard.press('1');
  assert.ok(await page.locator('#panel-confirm').isVisible());
  await page.keyboard.press('y');
  await page.locator('#systems').waitFor();
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#panel-confirm').isHidden());
  await page.keyboard.press('Enter');
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('a waiting session does not cover the destination machine at narrow widths', { timeout: 30000 }, async (t) => {
  const { page, open, errors, state, save } = await visit(t);
  state.workspaces[0].label = 'Navigation system';
  state.agents[0].name = 'Review the navigation spacing';
  save();
  await page.route('**/world/hangar.js', (route) => route.abort());
  await page.setViewportSize({ width: 390, height: 800 });
  await open();
  await page.locator('#panel-question').waitFor();
  await page.waitForFunction(() => document.getElementById('panel-tabs-title').textContent === 'Navigation system');
  const machine = await page.locator('#panel-tabs-sub .strand-line > span').first().boundingBox();
  const compass = await page.locator('#compass').boundingBox();
  assert.ok(machine.x + machine.width <= compass.x, 'the machine name fits before the waiting indicator');
  assert.equal(await page.locator('#panel').evaluate((p) => p.scrollWidth <= p.clientWidth), true);
  const tabs = await page.locator('#panel-tabs-list').boundingBox();
  const wait = await page.locator('#panel-tabs-list [aria-current] small').boundingBox();
  assert.ok(wait.x + wait.width <= tabs.x + tabs.width, 'keep the time visible on the current tab');
  assert.equal(await page.locator('#panel-now-line').evaluate((p) => p.scrollWidth <= p.clientWidth), true);
  assert.deepEqual(errors, []);
});

// Two sessions asking the very same thing and a third asking something else.
function asking(state) {
  const same = 'Run the checks?\n1. Yes\n2. No';
  Object.assign(state.agents[1], { agent_status: 'blocked', state_change_seq: 5 });
  state.agents.push({ ...state.agents[0], tab_id: 'w1:t3', pane_id: 'w1:p3', name: 'Gamma', state_change_seq: 6 });
  state.tabs.push({ workspace_id: 'w1', tab_id: 'w1:t3' });
  Object.assign(state.screens, { 'w1:p1': same, 'w1:p2': same, 'w1:p3': 'Delete it?\n1. Yes\n2. No' });
}

test('the desk opens without the 3D view, groups the same question, and sends to each session it lists', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  asking(state);
  save();
  await open('');
  await page.getByRole('option').nth(2).waitFor();
  await page.getByRole('button', { name: /^Answering desk/ }).click();
  const cards = page.locator('.desk-card:not([data-over])');
  await page.waitForFunction(() => document.querySelectorAll('.desk-card').length === 2 && document.querySelector('.desk-to').children.length === 2);
  assert.match(await cards.first().innerText(), /Alpha[\s\S]*Beta/);
  await page.waitForTimeout(900);
  await page.keyboard.press('1');
  assert.match(await page.locator('.desk-confirm:visible').innerText(), /Alpha on DEMO and Beta on DEMO/);
  await page.waitForTimeout(200);
  assert.deepEqual(inputs(), [], 'one key sends nothing');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /Sent 1 Yes to Alpha and Beta/.test(document.querySelector('#toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(inputs().map((item) => [item.pane, item.args[0]]).sort(), [['w1:p1', '1'], ['w1:p2', '1']]);
  assert.deepEqual(errors, []);
});

test('on the desk a session whose question changed under the click is refused, and only it', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  asking(state);
  save();
  await open('');
  await page.getByRole('option').nth(2).waitFor();
  await page.keyboard.press('j');
  await page.waitForFunction(() => document.querySelector('.desk-to')?.children.length === 2);
  const yes = page.locator('.desk-card').first().getByRole('button', { name: /^Yes/ });
  await page.waitForTimeout(900);
  state.screens['w1:p2'] = 'Delete everything?\n1. Yes\n2. No';
  save();
  await yes.click();
  await page.waitForFunction(() => /Not sent to Beta/.test(document.querySelector('#toast').textContent), null, { timeout: 20000 });
  assert.deepEqual(inputs().map((item) => item.pane), ['w1:p1']);
  assert.deepEqual(errors, []);
});

test('a click counts only on a card that has stood still, and a second click never lands on the next question', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  asking(state);
  state.screens['w1:p2'] = 'Third?\n1. Yes\n2. No';
  save();
  await open('');
  await page.getByRole('option').nth(2).waitFor();
  await page.keyboard.press('j');
  const yes = page.locator('.desk-card').first().getByRole('button', { name: /^Yes/ });
  await page.waitForFunction(() => document.querySelector('.desk-card h3')?.textContent === 'Run the checks?');
  await page.evaluate(() => document.querySelector('.desk-keys button').click());
  await page.waitForTimeout(1000);
  assert.deepEqual(inputs(), [], 'the card had only just come up');
  const box = await yes.boundingBox();
  await page.mouse.move(box.x + 8, box.y + 8);
  await page.mouse.down();
  await page.mouse.up();
  for (let i = 0; i < 200 && !inputs().length; i += 1) await page.waitForTimeout(100);
  state.agents[0].agent_status = 'working';
  state.agents[0].state_change_seq = 90;
  save();
  // Keep pressing the same spot while the answered card goes and the rest move up.
  for (let i = 0; i < 30; i += 1) {
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(100);
  }
  assert.deepEqual(inputs().map((item) => item.pane), ['w1:p1']);
  assert.deepEqual(errors, []);
});

test('a window opened from the desk goes back to it, and Esc on the desk answers nothing', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  asking(state);
  save();
  await open('');
  await page.getByRole('option').nth(2).waitFor();
  await page.keyboard.press('j');
  await page.waitForTimeout(900);
  await page.keyboard.press('o');
  await page.locator('#panel-question').waitFor();
  assert.ok(await page.locator('#desk').isHidden());
  await page.keyboard.press('Escape');
  await page.locator('#desk').waitFor();
  assert.ok(await page.locator('#panel').isHidden());
  await page.keyboard.press('y');
  assert.match(await page.locator('#systems').innerText(), /Leave the desk/i);
  await page.keyboard.press('y');
  await page.keyboard.press('Escape');
  await page.locator('#desk').waitFor({ state: 'hidden' });
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('an answer past the ninth is picked by its two digits, on the desk and in the window', { timeout: 60000 }, async (t) => {
  const { page, open, inputs, state, save, errors } = await visit(t);
  await page.route('**/world/hangar.js', (route) => route.abort());
  const colours = ['Red', 'Blue', 'Green', 'Gold', 'Grey', 'Black', 'White', 'Pink', 'Brown', 'Teal', 'Plum', 'Type something else'];
  state.agents[0].agent = 'claude';
  state.screens['w1:p1'] = ['─'.repeat(80), '  Ask \u{b7} Colour', '', '  Which colour?', ...colours.map((name, i) => '  ' + (i ? ' ' : '\u{276f}') + ' ' + (i + 1) + '. ' + name), '', '  \u{2191}/\u{2193} to navigate \u{b7} enter to select \u{b7} esc to cancel'].join('\n');
  save();
  await open('');
  await page.getByRole('option').first().waitFor();
  await page.keyboard.press('j');
  await page.locator('.desk-card h3', { hasText: 'Which colour?' }).waitFor();
  await page.waitForTimeout(900);
  await page.keyboard.press('1');
  assert.match(await page.locator('.desk-confirm:visible').innerText(), /1 Red/);
  await page.keyboard.press('1');
  assert.match(await page.locator('.desk-confirm:visible').innerText(), /11 Plum/);
  await page.keyboard.press('o');
  await page.locator('#panel-question').waitFor();
  await page.waitForTimeout(900);
  await page.keyboard.press('1');
  await page.keyboard.press('0');
  assert.match(await page.locator('#panel-confirm').innerText(), /10 Teal/);
  await page.keyboard.press('Escape');
  await page.locator('#desk').waitFor();
  assert.deepEqual(inputs(), [], 'picking sends nothing');
  assert.deepEqual(errors, []);
});

// A bridge whose log already holds three yeses to one command on two days, asked again now by a Claude
// session in a folder of the scratch home; approved rules may be written, there and nowhere else.
async function habit(t) {
  const f = await visit(t);
  const { page, state, save, home, keep, restart } = f;
  const folder = join(home, 'project');
  mkdirSync(folder);
  Object.assign(state.agents[0], { agent: 'claude', cwd: folder });
  const rule = '─'.repeat(80);
  const dash = '╌'.repeat(80);
  state.screens['w1:p1'] = [rule, ' Bash command', ' Run the tests', '', dash, ' npm test', dash, '', ' Do you want to proceed?', ' \u{276f} 1. Yes', "   2. Yes, and don't ask again for npm test commands in this project", '   3. No', '', ' tab to amend \u{b7} esc to cancel'].join('\n');
  save();
  const options = [{ key: '1', label: 'Yes' }, { key: '2', label: "Yes, and don't ask again for npm test commands in this project" }, { key: '3', label: 'No' }];
  const from = Date.now() - 3600000;
  const lines = [0, 1, 2].map((i) => {
    const at = from + i * 60000 - (i ? 0 : 86400000);
    const id = { by: 'then', m: 'demo', p: 'w8:p' + i, seq: 1 };
    return [{ at, ...id, t: 'blocked', since: at, kind: 'claude', folder }, { at: at + 1, ...id, t: 'question', same: 's' + i, question: 'Do you want to proceed?', command: 'npm test', options },
      { at: at + 9, ...id, t: 'answer', same: 's' + i, key: '1', label: 'Yes', via: 'desk', result: 'sent', took: 1 }, { at: at + 20, ...id, t: 'end', to: 'working', seen: at + 8 }];
  });
  for (const wait of lines) {
    const day = new Date(wait[0].at);
    const name = [day.getFullYear(), String(day.getMonth() + 1).padStart(2, '0'), String(day.getDate()).padStart(2, '0')].join('-');
    writeFileSync(join(keep, 'waits', name + '.jsonl'), wait.map((line) => JSON.stringify(line) + '\n').join(''), { flag: 'a' });
  }
  const fleet = JSON.parse(readFileSync(join(home, 'fleet.json')));
  writeFileSync(join(home, 'fleet.json'), JSON.stringify({ ...fleet, rules: true }));
  await restart();
  await page.route('**/world/hangar.js', (route) => route.abort());
  await f.open('');
  await page.getByRole('option').first().waitFor();
  await page.keyboard.press('j');
  await page.locator('.desk-card h3', { hasText: 'Do you want to proceed?' }).waitFor();
  return { ...f, folder };
}

test('a question of a tool nobody has recorded has no answer to press, on the desk or in the window, only plain keys', { timeout: 60000 }, async (t) => {
  const { page, state, save, inputs, errors, open } = await visit(t);
  state.agents[0].agent = 'gemini';
  state.agents[0].state_change_seq = 9;
  state.screens['w1:p1'] = 'Remove the old build?\n1. Allow once\n2. No';
  save();
  await page.route('**/world/hangar.js', (route) => route.abort());
  await open('');
  await page.getByRole('option').first().waitFor();
  await page.keyboard.press('j');
  const card = page.locator('.desk-card', { hasText: 'could not be read' });
  await card.waitFor();
  assert.match(await card.innerText(), /Remove the old build\?\s+1\. Allow once/);
  const said = ['Press Up', 'Press Down', 'Press Enter', 'Press 1', 'Press 2', 'Press 3', 'Cancel'];
  const labels = (keys) => keys.locator('button').evaluateAll((buttons) => buttons.map((button) => button.innerText.replace(/\s+/g, ' ').replace(/^.*(?=Press |Cancel)/, '')));
  assert.deepEqual(await labels(card.locator('.desk-keys')), said);
  await page.waitForTimeout(900);                   // a card has to stand still before a key on it counts
  await page.keyboard.press('o');
  await page.locator('#panel-question', { hasText: 'could not be read' }).waitFor();
  assert.deepEqual(await labels(page.locator('#panel-keys')), said);
  assert.deepEqual(inputs(), []);
  await page.waitForTimeout(900);
  await page.locator('#panel-keys button', { hasText: 'Press 2' }).click();
  for (let i = 0; i < 100 && !inputs().length; i += 1) await page.waitForTimeout(100);
  assert.deepEqual(inputs(), [{ cmd: 'send-keys', pane: 'w1:p1', args: ['2'] }], 'the key alone, with nothing added');
  assert.deepEqual(errors, []);
});

test('a suggested answer is off until it is picked, and then only words: it picks nothing, sends nothing and moves no answer', { timeout: 60000 }, async (t) => {
  const { page, inputs, errors } = await habit(t);
  assert.ok(await page.locator('.desk-advice').isHidden());
  const before = await page.locator('.desk-keys').boundingBox();
  await page.keyboard.press('y');
  await page.getByRole('button', { name: 'your past answers' }).click();
  await page.keyboard.press('y');
  await page.locator('.desk-advice').waitFor();
  assert.match(await page.locator('.desk-advice').innerText(), /Suggested: 1 Yes\. You have said yes to this command 3 times, and never no\./);
  assert.deepEqual(await page.locator('.desk-keys').boundingBox(), before);
  assert.equal(await page.locator('[data-chosen]').count(), 0);
  await page.waitForTimeout(900);
  await page.locator('.desk-advice').click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});

test('a standing rule is written only after its line and file have been shown, and is taken out again', { timeout: 60000 }, async (t) => {
  const { page, inputs, errors, folder } = await habit(t);
  const file = join(folder, '.claude', 'settings.local.json');
  await page.keyboard.press('r');
  const row = page.locator('#rules li');
  await row.waitFor();
  assert.match(await row.innerText(), /let Claude Code run npm test[\s\S]*You said yes 3 times on 2 days[\s\S]*Bash\(npm test\)/);
  assert.match(await page.locator('.rules-line').innerText(), /Of 4 questions .* would have answered 3 \(75%\) as you did and 0 otherwise/);
  await row.getByRole('button', { name: 'Approve' }).click();
  const write = row.getByRole('button', { name: 'Write it' });
  await write.waitFor();
  assert.match(await row.locator('.rules-fate').innerText(), /This writes Bash\(npm test\) into .*project\/\.claude\/settings\.local\.json on DEMO/);
  assert.equal(existsSync(file), false);
  await page.keyboard.press('Tab');
  await row.getByRole('button', { name: 'Approve' }).waitFor();
  await row.getByRole('button', { name: 'Approve' }).click();
  await write.waitFor();
  await page.waitForTimeout(600);
  const place = await write.boundingBox();
  await write.click();
  await row.getByRole('button', { name: 'Take it back' }).waitFor();
  assert.equal((await row.getByRole('button', { name: 'Take it back' }).boundingBox()).y, place.y, 'the rule keeps its place');
  assert.deepEqual(JSON.parse(readFileSync(file)), { permissions: { allow: ['Bash(npm test)'] } });
  await row.getByRole('button', { name: 'Take it back' }).click();
  await page.waitForTimeout(600);
  await row.getByRole('button', { name: 'Take it out' }).click();
  await row.getByRole('button', { name: 'Approve' }).waitFor();
  assert.deepEqual(JSON.parse(readFileSync(file)), { permissions: { allow: [] } });
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#desk').isVisible());
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});
