import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appFile, findRelease, findUpdate, isNewer, newsOf, whatsNew } from '../scripts/updates.mjs';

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

// ---------- the app ----------
const release = (tag, ...names) => ({ ok: true, json: async () => ({ tag_name: tag, assets: names.map((name) => ({ name, browser_download_url: `https://x/${name}` })) }) });
const mine = { version: '0.24.0', edition: 'full', platform: 'win32' };

test('the app hears about a newer release, with the file for its own system and edition', async (t) => {
  const get = t.mock.method(globalThis, 'fetch', async () => release('v0.25.0', 'Panic-Buttons-Lite-Windows.exe', 'Panic-Buttons-Mac-Apple.dmg', 'Panic-Buttons-Windows.exe'));
  assert.deepEqual(await findRelease(mine), { version: '0.25.0', url: 'https://x/Panic-Buttons-Windows.exe' });
  assert.deepEqual(await findRelease({ ...mine, edition: 'lite' }), { version: '0.25.0', url: 'https://x/Panic-Buttons-Lite-Windows.exe' });
  assert.equal(await findRelease({ ...mine, platform: 'linux' }), null, 'nothing for this system');
  assert.match(get.mock.calls[0].arguments[0], /\/releases\/latest$/);
});

test('the app says nothing about the same version, without a release or without internet', async (t) => {
  let answer = async () => release('v0.24.0', 'Panic-Buttons-Windows.exe');
  t.mock.method(globalThis, 'fetch', () => answer());
  assert.equal(await findRelease(mine), null);
  answer = async () => ({ ok: false, status: 404 });
  assert.equal(await findRelease(mine), null);
  answer = async () => { throw new Error('offline'); };
  assert.equal(await findRelease(mine), null);
});

test('the builds have the names the app and the download links look for', () => {
  const yml = file('desktop/electron-builder.yml');
  for (const platform of ['win32', 'darwin', 'linux']) assert.ok(yml.includes(`artifactName: ${appFile(platform)}\n`), platform);
});

test('a release gets the changelog lines of its own version', () => {
  const log = '# x\n\n## 0.3.0 (d)\n- c\n\n## 0.2.0 (d)\n- b\n- b2\n\n## 0.1.0\n- a\n';
  assert.equal(newsOf(log, '0.2.0'), '- b\n- b2');
  assert.equal(newsOf(log, '0.1.0'), '- a');
  assert.equal(newsOf(log, '0.4.0'), null);
});
