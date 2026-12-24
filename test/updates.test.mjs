import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findUpdate, isNewer, whatsNew } from '../scripts/updates.mjs';

const file = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');

test('versions compare as numbers, not text', () => {
  assert.equal(isNewer('0.10.0', '0.9.9'), true);
  assert.equal(isNewer('1.0.0', '0.99.0'), true);
  assert.equal(isNewer('0.2.0', '0.2.0'), false);
  assert.equal(isNewer('0.1.9', '0.2.0'), false);
});

test("what's new lists only the versions you missed", () => {
  const log = '# x\n\n## 0.3.0 (d)\n- c\n\n## 0.2.0 (d)\n- b\n\n## 0.1.0\n- a\n';
  assert.deepEqual(whatsNew(log, '0.1.0'), ['- c', '- b']);
  assert.deepEqual(whatsNew(log, '0.3.0'), []);
});

test('no internet means no update, not an error', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  assert.equal(await findUpdate('0.1.0'), null);
});

test('the newest changelog entry is the version in package.json', () => {
  const { version } = JSON.parse(file('package.json'));
  assert.equal(file('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)/m)[1], version);
  assert.equal(JSON.parse(file('package-lock.json')).version, version);
});
