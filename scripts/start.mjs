// The launcher behind Start-Windows.bat, Start-Mac.command and Start-Linux.sh.
// Looks for an update, installs and builds only what changed, opens the TV page
// and runs the game.
//   --bar        start with bar mode on
//   --no-update  don't look for a new version
//   --shortcut   Linux: put the game in the app menu, then stop
import { execSync, spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { ZIP, findUpdate, pull, whyNot } from './updates.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CLIENT = join(ROOT, 'client');
const PORT = Number(process.env.PORT ?? 3003);
const TV = `http://localhost:${PORT}/tv`;
const args = process.argv.slice(2);
const { version } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

const say = (text) => console.log(text);
const ask = (question) => new Promise((done) => {
  if (!process.stdin.isTTY) return done(null);
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  let answer = null;
  rl.on('SIGINT', () => process.exit(0));
  rl.on('close', () => done(answer));
  rl.question(question, (a) => { answer = a.trim().toLowerCase(); rl.close(); });
});
// Double-clicked windows vanish when we stop, so wait until it's been read.
async function stop(text) {
  say(`\n${text}\n`);
  await ask('Press Enter to close.');
  process.exit(1);
}

// ---------- only do what changed ----------
const read = (file) => { try { return readFileSync(file, 'utf8'); } catch { return ''; } };
const hash = (text) => createHash('sha1').update(text).digest('hex');
const run = (command, cwd) => execSync(command, { cwd, stdio: 'inherit' });

function install(dir) {
  const stamp = join(dir, 'node_modules', '.panic-buttons');
  const want = hash(read(join(dir, 'package-lock.json')));
  if (read(stamp) === want) return;
  say(dir === ROOT ? 'Installing. This takes a minute the first time…' : 'Installing the TV and phone pages…');
  // ci, not install: it never edits package-lock.json, which would block updates.
  run('npm ci --no-audit --no-fund --loglevel=error', dir);
  writeFileSync(stamp, want);
}

function filesIn(path) {
  const info = statSync(path);
  if (!info.isDirectory()) return [`${path} ${info.size} ${info.mtimeMs}`];
  return readdirSync(path).sort().flatMap((name) => filesIn(join(path, name)));
}
function build() {
  const stamp = join(CLIENT, 'dist', '.panic-buttons');
  let commit = ''; // it's in the footer
  try { commit = execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { /* a zip */ }
  const parts = ['src', 'public', 'index.html', 'vite.config.js', 'package-lock.json'].map((f) => join(CLIENT, f));
  const want = hash([version, commit, ...parts.flatMap(filesIn)].join('\n'));
  if (read(stamp) === want) return;
  say('Building the pages…');
  run('npm run build --silent -- --logLevel error', CLIENT);
  writeFileSync(stamp, want);
}

// ---------- updates ----------
async function update() {
  const found = await findUpdate(version);
  if (!found) return;
  say(`\nVersion ${found.version} is out (you have ${version}).`);
  for (const line of found.news.slice(0, 12)) say(`  ${line}`);
  const no = whyNot(ROOT);
  if (no === 'zip') return say(`Download it here, and unzip it to a new folder:\n  ${ZIP}\n`);
  if (no) return say(`Not updating: ${no}.\n`);
  const answer = await ask('Get it now? [Y/n] ');
  if (answer === null || answer.startsWith('n')) return say('Staying on this version.\n');
  try { pull(ROOT); } catch { return say("The update didn't work, so nothing changed. Starting the version you have.\n"); }
  say('Updated.\n');
  // Carry on with the new launcher, not this old one.
  process.exit(spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--no-update', ...args], { stdio: 'inherit' }).status ?? 0);
}

// ---------- starting ----------
function openTv() {
  const [cmd, list] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', TV]]
    : process.platform === 'darwin' ? ['open', [TV]] : ['xdg-open', [TV]];
  const child = spawn(cmd, list, { stdio: 'ignore', detached: true });
  child.on('error', () => say(`Open this in a browser: ${TV}`));
  child.unref();
}
const portTaken = () => new Promise((done) => {
  const s = createConnection({ port: PORT, host: '127.0.0.1' });
  s.on('connect', () => { s.destroy(); done(true); });
  s.on('error', () => done(false));
});
const ourGame = () => fetch(`http://127.0.0.1:${PORT}/api/status`, { signal: AbortSignal.timeout(2000) })
  .then((r) => r.json()).then((j) => /Panic Buttons/.test(j.status), () => false);

function shortcut() {
  const dir = join(process.env.XDG_DATA_HOME || join(homedir(), '.local', 'share'), 'applications');
  const quoted = join(ROOT, 'Start-Linux.sh').replace(/(["`$\\])/g, '\\$1').replace(/\\/g, '\\\\').replace(/%/g, '%%');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'panic-buttons.desktop'), `[Desktop Entry]\nType=Application\nName=Panic Buttons\nComment=A loud, fast party game pack\nExec="${quoted}"\nIcon=applications-games\nTerminal=true\nCategories=Game;\n`);
  say('Panic Buttons is in your app menu now. If you move this folder, run this again.');
}

async function main() {
  const node = parseInt(process.versions.node, 10);
  if (node < 18) return stop(`Your Node.js (${process.versions.node}) is too old for the game. Get the LTS version from https://nodejs.org and start again.`);
  if (args.includes('--shortcut')) return process.platform === 'linux' ? shortcut() : stop('The shortcut is only for Linux.');

  say(`Panic Buttons ${version}`);
  if (node < 20) say(`(Node.js ${process.versions.node} is old. The game may work, but 20 or newer is better: https://nodejs.org)`);
  if (await portTaken()) {
    if (!await ourGame()) return stop(`Another program is using port ${PORT}. Close it, or set PORT to another number.`);
    say('The game is already running, so here is the TV page.');
    return openTv();
  }
  if (!args.includes('--no-update')) await update();
  try {
    install(ROOT);
    install(CLIENT);
    build();
  } catch {
    return stop('That didn\'t work. The reason is above. The first start and updates need internet.');
  }
  await import('../server/index.js');
  while (!await ourGame()) await new Promise((r) => setTimeout(r, 200));
  say(`\nOpening ${TV}\nTo stop the game, close this window or press Ctrl+C.`);
  openTv();
}
main();
