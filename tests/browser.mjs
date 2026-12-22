// Optional browser checks. Run with node tests/browser.mjs in a checkout with Playwright.
// All answers and prompts go to the disposable CLI in fixture.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { asks, connect, fixture } from './fixture.mjs';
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
  state.screens['w1:p1'] = asks('Read B?');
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
  state.screens['w1:p2'] = asks('Open the private file?');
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

// ---- the answering desk ----
// Both made-up sessions wait on the same question in the same folder, so they are one card.
async function atDesk(t, screens = [asks('Read A?'), asks('Read A?')]) {
  const seen = await visit(t);
  const { page, state, save, open } = seen;
  state.agents[1].agent_status = 'blocked';
  state.agents[1].state_change_seq = 5;
  [state.screens['w1:p1'], state.screens['w1:p2']] = screens;
  save();
  await page.route('**/world/hangar.js', (route) => route.abort());
  await open('');
  await page.waitForFunction(() => document.title.startsWith('(2)'));
  await page.keyboard.press('i');
  await page.locator('#desk .desk-card .desk-keys').first().waitFor();
  // Keep pressing until the moment a newly shown question's answers are dead has passed.
  const pick = async (key = '1') => {
    for (let i = 0; i < 25 && !(await page.locator('.desk-confirm').count()); i++) {
      await page.keyboard.press(key);
      await page.waitForTimeout(70);
    }
    assert.equal(await page.locator('.desk-confirm').count(), 1);
  };
  return { ...seen, pick };
}

test('the desk joins the same question into one card, names every session before sending, and takes two keys', { timeout: 60000 }, async (t) => {
  const { page, inputs, errors, pick } = await atDesk(t);
  assert.equal(await page.locator('#desk .desk-card').count(), 1);
  assert.deepEqual(await page.locator('#desk .desk-dest b').allInnerTexts(), ['Alpha', 'Beta']);
  assert.match(await page.locator('#desk .desk-who').innerText(), /2 sessions ask this/);
  await pick();
  assert.equal(await page.locator('.desk-confirm').innerText(), 'Enter sends \u201c1 Yes\u201d to 2 sessions: Alpha in Synthetic on DEMO; Beta in Synthetic on DEMO. Any other key drops it.');
  assert.deepEqual(inputs(), [], 'one key sends nothing');
  await page.keyboard.press('x');
  assert.equal(await page.locator('.desk-confirm').count(), 0, 'any other key drops the pick');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  assert.deepEqual(inputs(), [], 'Enter alone sends nothing');
  await pick();
  const answers = Promise.all([0, 1].map(() => page.waitForResponse((r) => r.url().endsWith('/api/keys'))));
  await page.keyboard.press('Enter');
  assert.deepEqual((await answers).map((r) => r.status()), [200, 200]);
  assert.deepEqual(inputs().map((sent) => [sent.cmd, sent.pane, sent.args]).sort(), [['send-keys', 'w1:p1', ['1']], ['send-keys', 'w1:p2', ['1']]]);
  assert.deepEqual(errors, []);
});

test('a question that changes under a pick on the desk drops it, and the two questions become two cards', { timeout: 60000 }, async (t) => {
  const { page, state, save, inputs, errors, pick } = await atDesk(t);
  await pick();
  // Herdr counts no change of state here: the bridge finds the new question by reading again.
  state.screens['w1:p2'] = asks('Delete B?');
  save();
  await page.waitForFunction(() => document.querySelectorAll('#desk .desk-card').length === 2, null, { timeout: 20000 });
  assert.equal(await page.locator('.desk-confirm').count(), 0);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  assert.deepEqual(inputs(), []);
  assert.deepEqual(await page.locator('#desk .desk-question').allInnerTexts(), ['Read A?', 'Delete B?']);
  assert.deepEqual(errors, []);
});

test('a click on a desk answer for several sessions only picks it; with one taken out it goes to the other alone', { timeout: 60000 }, async (t) => {
  const { page, inputs, errors } = await atDesk(t);
  await page.waitForTimeout(700);
  await page.locator('#desk .desk-keys [data-key="1"]').click();
  await page.locator('.desk-go').waitFor();
  assert.equal(await page.locator('.desk-go').innerText(), 'Send to 2 sessions');
  assert.deepEqual(inputs(), []);
  // Space or Enter with the keyboard on an answer button must not press it.
  await page.locator('#desk .desk-keys [data-key="2"]').focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  assert.deepEqual(inputs(), []);
  await page.getByRole('checkbox', { name: /Beta/ }).uncheck();
  assert.equal(await page.locator('.desk-confirm').count(), 0, 'changing who it goes to drops the pick');
  const answer = page.waitForResponse((r) => r.url().endsWith('/api/keys'));
  await page.locator('#desk .desk-keys [data-key="2"]').click();
  assert.equal((await answer).status(), 200);
  // The bridge walks the highlight to the answer first (Down), then sends its number.
  assert.deepEqual(inputs().map((sent) => [sent.pane, sent.args]).at(-1), ['w1:p1', ['2']]);
  assert.ok(inputs().every((sent) => sent.pane === 'w1:p1'));
  assert.deepEqual(errors, []);
});

test('Esc leaves the desk without answering, its button counts who waits, and a window opened from it closes back onto it', { timeout: 60000 }, async (t) => {
  const { page, inputs, errors, pick } = await atDesk(t, [asks('Read A?'), asks('Read C?')]);
  assert.equal(await page.locator('#desk .desk-card').count(), 2);
  await pick();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.desk-confirm').count(), 0);
  assert.ok(await page.locator('#desk').isVisible(), 'the first Esc only drops the pick');
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#desk').isHidden());
  const button = page.locator('#corner button[aria-label^="Answering desk"]');
  assert.equal(await button.getAttribute('data-count'), '2');
  await button.click();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('o');
  await page.locator('#panel-question').waitFor();
  assert.equal(await page.locator('#panel-question').innerText(), 'Read C?');
  assert.ok(await page.locator('#desk').isHidden());
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#desk').isVisible());
  assert.ok(await page.locator('#panel').isHidden());
  // Systems, over the desk, lists the desk's own keys and takes Esc first.
  await page.keyboard.press('y');
  await page.locator('#systems').waitFor();
  assert.match(await page.locator('#systems').innerText(), /THE ANSWERING DESK/i);
  await page.keyboard.press('Escape');
  assert.ok(await page.locator('#desk').isVisible());
  assert.deepEqual(inputs(), []);
  assert.deepEqual(errors, []);
});
