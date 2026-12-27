// The release runs what CI runs: the test job of release.yml is ci.yml's word for word, from the
// machine it runs on to its last step, so the two cannot drift apart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), 'utf8');

// A job's text from its 'runs-on' line to the line before the next job, or to the end of the file.
function body(text, job) {
  const from = text.indexOf(`\n  ${job}:\n`);
  assert.ok(from >= 0, `there is a job called ${job}`);
  const rest = text.slice(from + 1);
  const next = rest.slice(1).search(/\n  [\w-]+:\n/);
  const whole = next < 0 ? rest : rest.slice(0, next + 1);
  const at = whole.indexOf('\n    runs-on:');
  assert.ok(at >= 0, `the job ${job} says where it runs`);
  return whole.slice(at).trimEnd();
}

test("the release's test job is CI's, from its machines to its last step", () => {
  const [ci, release] = [body(read('ci.yml'), 'test'), body(read('release.yml'), 'test')];
  assert.ok(ci.includes('--test-shard=') && ci.includes('tests/package.mjs'), 'CI deals the tests out and checks the package');
  assert.equal(release, ci);
});

test('the release waits for the tag check before its tests, and for its tests before it publishes', () => {
  const release = read('release.yml');
  assert.match(release, /\n  test:\n(    .*\n)*?    needs: tag\n/);
  assert.match(release, /\n  release:\n(    .*\n)*?    needs: test\n/);
});
