// Camping mode against a stand-in for nmcli: no test ever touches the real wifi.
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { NAME, PROFILE, makeCamp } from '../server/camp.js';
import { lanAddress } from '../server/lan.js';

const dir = mkdtempSync(join(tmpdir(), 'pb-camp-'));
const fake = join(dir, 'nmcli.cjs');
const world = join(dir, 'world.json'); // { radio, ap, active, profile, failUp }
const log = join(dir, 'log');
const file = join(dir, 'panic-buttons', 'camp.json');
writeFileSync(fake, `#!${process.execPath}
const fs = require('fs');
const a = process.argv.slice(2), line = a.join(' ');
const w = JSON.parse(fs.readFileSync(${JSON.stringify(world)}));
const keep = () => fs.writeFileSync(${JSON.stringify(world)}, JSON.stringify(w));
fs.appendFileSync(${JSON.stringify(log)}, line + '\\n');
const no = (t) => { console.error(t); process.exit(10); };
if (line === 'radio wifi') console.log(w.radio);
else if (line.startsWith('-t -f TYPE')) console.log('ethernet:unavailable:eth0\\nwifi:connected:wlan0\\nwifi-p2p:disconnected:p2p-dev-wlan0');
else if (line.includes('PROPERTIES.AP')) console.log(w.ap);
else if (line.includes('GENERAL.CON-UUID')) console.log(w.active === 'Home' ? 'home-uuid' : w.active ? 'camp-uuid' : '');
else if (line.includes('GENERAL.CONNECTION')) console.log(w.active || '--');
else if (line.includes('IP4.ADDRESS')) console.log(w.active === ${JSON.stringify(PROFILE)} ? '10.42.0.1/24' : '192.168.1.5/24');
else if (line.includes('connection delete')) { if (!w.profile) no('unknown'); w.profile = false; if (w.active !== 'Home') w.active = ''; keep(); }
else if (line.includes('connection add')) { w.profile = true; keep(); }
else if (line.includes('up uuid home-uuid')) { w.active = 'Home'; keep(); }
else if (line.includes('connection up id')) { if (w.failUp || !w.profile) no('Error: no secrets'); w.active = ${JSON.stringify(PROFILE)}; keep(); }
else no('what? ' + line);
`);
chmodSync(fake, 0o755);
process.env.NMCLI = fake;
process.env.XDG_CONFIG_HOME = dir;
after(() => rmSync(dir, { recursive: true }));

const HOME = { radio: 'enabled', ap: 'yes', active: 'Home', profile: false };
const now = () => JSON.parse(readFileSync(world, 'utf8'));
const setWorld = (patch) => writeFileSync(world, JSON.stringify({ ...now(), ...patch }));
beforeEach(() => { writeFileSync(world, JSON.stringify(HOME)); writeFileSync(log, ''); rmSync(file, { force: true }); });

function make() {
  const seen = [];
  const problems = [];
  const camp = makeCamp({ onChange: () => seen.push(camp.state), onProblem: (t) => problems.push(t), checkMs: 50 });
  return { camp, seen, problems };
}
const until = async (fn, what) => {
  for (let i = 0; i < 500; i += 1) { if (fn()) return; await new Promise((r) => { setTimeout(r, 10); }); }
  assert.fail(`never happened: ${what}`);
};

test('on: our own wifi and its address. Off: back to the old wifi', async () => {
  const { camp, seen, problems } = make();
  await camp.start();
  assert.equal(camp.ip, '10.42.0.1');
  assert.match(camp.password, /^[a-z2-9]{10}$/);
  assert.match(readFileSync(log, 'utf8'), new RegExp(`add save no .*ssid ${NAME} .*psk ${camp.password} `));
  await camp.stop();
  assert.deepEqual(seen, ['opening', 'on', 'off']);
  assert.deepEqual([now().active, now().profile, camp.ip, problems.length], ['Home', false, null, 0]);
  const again = make().camp;
  await again.start();
  assert.equal(again.password, camp.password, 'phones remember the wifi');
  await again.stop();
});

test('when it cannot work, it says why and goes back to the old wifi', async () => {
  for (const [patch, why] of [[{ radio: 'disabled' }, /wifi on first/], [{ ap: 'no' }, /travel router/], [{ failUp: true }, /couldn't make/]]) {
    setWorld({ ...HOME, failUp: false, ...patch });
    const { camp, problems } = make();
    await camp.start();
    await camp.stop();
    assert.match(problems.join(), why);
    assert.deepEqual([camp.state, now().active, now().profile], ['off', 'Home', false]);
  }
});

test('cancelling halfway leaves nothing behind', async () => {
  const { camp } = make();
  const starting = camp.start();
  await until(() => readFileSync(log, 'utf8').includes('connection add'), 'the wifi is being made');
  await camp.stop();
  await starting;
  assert.deepEqual([camp.state, now().active, now().profile], ['off', 'Home', false]);
});

test('after a nap the wifi comes back, but a wifi somebody picks wins', async () => {
  const { camp, seen, problems } = make();
  await camp.start();
  setWorld({ active: '' });
  await until(() => seen.length === 4, 'back on');
  assert.deepEqual(seen, ['opening', 'on', 'opening', 'on']);
  setWorld({ active: 'Cafe' });
  await until(() => camp.state === 'off', 'off');
  await camp.stop();
  assert.match(problems[0], /another wifi/);
  assert.doesNotMatch(readFileSync(log, 'utf8'), /up uuid home-uuid/);
});

test('quitting puts the old wifi back at once', async () => {
  const { camp } = make();
  await camp.start();
  camp.stopNow();
  assert.deepEqual([now().active, now().profile], ['Home', false]);
  await camp.stop();
});

test('the wifi of a game that died is cleaned up, one that still runs is left alone', async () => {
  const dead = spawnSync(process.execPath, ['-e', '']).pid;
  mkdirSync(join(dir, 'panic-buttons'), { recursive: true });
  const left = { active: PROFILE, profile: true };
  setWorld(left);
  writeFileSync(file, JSON.stringify({ owner: process.ppid, previous: 'home-uuid' }));
  await make().camp.recover();
  assert.equal(now().active, PROFILE);
  writeFileSync(file, JSON.stringify({ owner: dead, previous: 'home-uuid' }));
  await make().camp.recover();
  assert.deepEqual([now().active, now().profile], ['Home', false]);
});

test('without a saved wifi nothing runs at the start', async () => {
  assert.equal(existsSync(file), false);
  await make().camp.recover();
  assert.equal(readFileSync(log, 'utf8'), '');
});

test('the address skips Docker, VPNs, virtual machines and dead ends', () => {
  const v4 = (address, internal = false) => [{ family: 'IPv4', address, internal }];
  const junk = { lo: v4('127.0.0.1', true), docker0: v4('172.17.0.1'), 'vEthernet (WSL)': v4('172.20.0.1'), tailscale0: v4('100.64.0.1'), eth0: v4('169.254.3.4') };
  assert.equal(lanAddress({ ...junk, wlan0: v4('192.168.1.5') }), '192.168.1.5');
  assert.equal(lanAddress(junk), null);
});
