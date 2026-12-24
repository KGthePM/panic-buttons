// Camping mode: this computer makes its own wifi, for places without internet or
// signal. Linux with NetworkManager only. Turned on from the TV page.
//
// The wifi lives in NetworkManager's memory (`save no`), so a reboot clears it.
// If the game dies without cleaning up, the next start does it (recover).
//   NMCLI   where the program is, if it's not on the PATH
import { execFile, execFileSync } from 'node:child_process';
import { randomInt } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const NAME = 'PanicButtons'; // what phones see
export const PROFILE = 'Panic Buttons camping'; // what NetworkManager calls it
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // nothing that looks like something else
const env = { ...process.env, LC_ALL: 'C' };
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// onChange() runs whenever `state` ('off', 'opening', 'on') or `ip` changes.
// onProblem(text) is for the people at the TV.
export function makeCamp({ onChange, onProblem, checkMs = 4_000 }) {
  const program = process.env.NMCLI ?? 'nmcli';
  const file = join(process.env.XDG_CONFIG_HOME || join(homedir(), '.config'), 'panic-buttons', 'camp.json');
  const camp = { state: 'off', ip: null, name: NAME, password: null, start, stop, stopNow, recover };
  let run = null; // the current try; anything from an older one is ignored
  let closing = Promise.resolve();

  // password: the same every time, so phones come back by themselves.
  // owner: the game that has the wifi now. previous: the wifi to go back to.
  const saved = (() => { try { return JSON.parse(readFileSync(file, 'utf8')) ?? {}; } catch { return {}; } })();
  const save = (patch) => {
    Object.assign(saved, patch);
    try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(saved), { mode: 0o600 }); } catch (e) { console.warn(`⚠️  Could not save ${file}: ${e.message}`); }
  };
  const nm = (...args) => new Promise((resolve, reject) => {
    execFile(program, args, { env, timeout: 45_000 }, (e, out, err) => (e ? reject(Object.assign(e, { said: err.trim() })) : resolve(out.trim())));
  });
  const set = (state, ip = null) => { camp.state = state; camp.ip = ip; onChange(); };
  const remove = () => nm('connection', 'delete', 'id', PROFILE).then(() => true, () => false);
  const goBack = (uuid) => (uuid ? nm('--wait', '0', 'connection', 'up', 'uuid', uuid).catch(() => {}) : null); // may be out of range by now

  // A wifi card that can host. A spare one first, so the computer stays online.
  async function findCard() {
    if (await nm('radio', 'wifi') !== 'enabled') throw Object.assign(new Error(), { forPeople: "Turn this computer's wifi on first. Airplane mode has to be off." });
    const cards = (await nm('-t', '-f', 'TYPE,STATE,DEVICE', 'device')).split('\n').map((l) => l.split(':'))
      .filter(([type]) => type === 'wifi').sort((a, b) => (a[1] === 'connected') - (b[1] === 'connected'));
    for (const [, , card] of cards) if (await nm('-g', 'WIFI-PROPERTIES.AP', 'device', 'show', card) === 'yes') return card;
    throw Object.assign(new Error(), { forPeople: "This computer's wifi card can't make its own wifi. A travel router can do it instead." });
  }
  const usedBy = (card, what) => nm('-g', `GENERAL.${what}`, 'device', 'show', card).then((s) => (s === '--' ? '' : s));

  async function open(card, mine) {
    await nm('--wait', '30', 'connection', 'up', 'id', PROFILE);
    for (let i = 0; i < 20 && run === mine; i += 1) {
      const ip = (await nm('-g', 'IP4.ADDRESS', 'device', 'show', card)).match(/\d+\.\d+\.\d+\.\d+/)?.[0];
      if (ip) {
        if (run === mine) set('on', ip);
        return;
      }
      await wait(500);
    }
    if (run === mine) throw new Error('the wifi got no address');
  }

  // A laptop that slept loses the wifi, so put it back. If somebody picked another
  // wifi themselves, they win.
  async function watch(card, mine) {
    for (;;) {
      await wait(checkMs);
      if (run !== mine) return;
      let now;
      try { now = await usedBy(card, 'CONNECTION'); } catch { now = ''; }
      if (run !== mine) return;
      if (now === PROFILE) continue;
      if (now) {
        stop(false);
        onProblem('This computer joined another wifi, so camping mode is off.');
        return;
      }
      if (camp.state !== 'opening') { console.warn('🏕️  The wifi went away. Putting it back…'); set('opening'); }
      await open(card, mine).catch((e) => console.warn(`⚠️  Not yet: ${e.said || e.message}`));
    }
  }

  async function start() {
    if (camp.state !== 'off') return;
    const mine = run = Symbol('camp');
    set('opening');
    try {
      await closing;
      const card = await findCard();
      const previous = await usedBy(card, 'CON-UUID');
      if (run !== mine) return;
      if (!saved.password) save({ password: Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('') });
      camp.password = saved.password;
      save({ owner: process.pid, previous });
      await remove();
      if (run !== mine) return;
      console.log('🏕️  Making our own wifi…');
      // 2.4 GHz and plain WPA2: every phone knows it, and it gets through a tent best.
      await nm('connection', 'add', 'save', 'no', 'type', 'wifi', 'ifname', card, 'con-name', PROFILE, 'autoconnect', 'no', 'ssid', NAME,
        '802-11-wireless.mode', 'ap', '802-11-wireless.band', 'bg',
        'wifi-sec.key-mgmt', 'wpa-psk', 'wifi-sec.proto', 'rsn', 'wifi-sec.pairwise', 'ccmp', 'wifi-sec.group', 'ccmp', 'wifi-sec.pmf', 'disable', 'wifi-sec.psk', saved.password,
        'ipv4.method', 'shared', 'ipv6.method', 'disabled');
      if (run !== mine) { await remove(); return; }
      await open(card, mine);
      if (run !== mine) return;
      console.log(`🏕️  Camping mode is on. Wifi: ${NAME}, password: ${saved.password}`);
      watch(card, mine);
    } catch (e) {
      if (run !== mine) return;
      console.error(`❌ Camping mode: ${e.forPeople ?? (e.said || e.message)}`);
      stop();
      onProblem(e.forPeople ?? (e.code === 'ENOENT' ? 'Camping mode needs NetworkManager on this computer.' : "This computer couldn't make its own wifi. The reason is in the game's window."));
    }
  }
  function stop(back = true) {
    if (camp.state === 'off') return closing;
    run = null;
    console.log('🏕️  Camping mode is off.');
    const { owner, previous } = saved;
    set('off');
    if (owner === process.pid) {
      closing = (async () => {
        await remove();
        if (back) await goBack(previous);
        if (!run) save({ owner: null, previous: null });
      })();
    }
    return closing;
  }
  // The game is quitting: no time for promises.
  function stopNow() {
    if (saved.owner !== process.pid) return;
    const now = (...args) => { try { execFileSync(program, args, { env, timeout: 5_000, stdio: 'ignore' }); } catch { /* already gone */ } };
    now('connection', 'delete', 'id', PROFILE);
    if (saved.previous) now('--wait', '0', 'connection', 'up', 'uuid', saved.previous);
    save({ owner: null, previous: null });
  }
  // Did an earlier game die with its wifi still on?
  function recover() {
    if (!saved.owner || alive(saved.owner)) return closing;
    const { previous } = saved;
    save({ owner: null, previous: null });
    closing = remove().then((there) => { if (there) { console.log('🏕️  Cleaned up the camping wifi from last time.'); return goBack(previous); } return null; });
    return closing;
  }
  return camp;
}
