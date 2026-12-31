// The Panic Buttons app: starts the game server and shows the TV page.
// Phones join over the network, exactly as when the game runs from its folder.
//   PORT          another port than 3003
//   --bar         start with bar mode on
import { app, BrowserWindow, dialog, ipcMain, Menu, powerSaveBlocker, shell, utilityProcess } from 'electron';
import { createWriteStream, readFileSync } from 'node:fs';
import { createConnection } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRelease } from '../scripts/updates.mjs'; // stage.mjs puts it there

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3003);
const ORIGIN = `http://localhost:${PORT}`;
const PAGES = app.isPackaged ? join(process.resourcesPath, 'pages') : join(HERE, '..', '..', 'pages');
const { version, edition } = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'));
const LOOK_MS = 30 * 60_000; // how long an answer about updates counts
const STOP_MS = 12_000; // putting the normal wifi back after camping takes a while

let server = null;
let win = null;
let quitting = false;

const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const portTaken = () => new Promise((done) => {
  const s = createConnection({ port: PORT, host: '127.0.0.1' });
  s.on('connect', () => { s.destroy(); done(true); });
  s.on('error', () => done(false));
});
const answers = () => fetch(`http://127.0.0.1:${PORT}/api/status`, { signal: AbortSignal.timeout(2000) })
  .then((r) => r.json()).then((j) => /Panic Buttons/.test(j.status), () => false);

function giveUp(title, text) {
  dialog.showErrorBox(title, text);
  app.quit();
}

function startServer() {
  const env = { ...process.env, PORT: String(PORT), PAGES_DIR: PAGES };
  // Apps on a Mac don't look where Homebrew puts cloudflared (bar mode).
  if (process.platform === 'darwin') env.PATH = [env.PATH, '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).join(':');
  server = utilityProcess.fork(join(HERE, 'server.mjs'), process.argv.includes('--bar') ? ['--bar'] : [], { env, stdio: 'pipe', serviceName: 'Panic Buttons server' });
  // There's no terminal to read, so what the server says goes in a file. New every start.
  const file = join(app.getPath('userData'), 'game.log');
  const log = createWriteStream(file);
  log.on('error', () => {});
  for (const out of [server.stdout, server.stderr]) out.on('data', (d) => log.write(d));
  server.on('exit', (code) => {
    server = null;
    if (!quitting) giveUp('The game stopped', `Something went wrong (${code}). Start Panic Buttons again.\n\nWhat happened is in:\n${file}`);
  });
}

// Ask first: the server has a tunnel and a wifi to close.
async function stopServer() {
  if (!server) return;
  const gone = new Promise((r) => { server.once('exit', r); });
  server.postMessage('stop');
  await Promise.race([gone, wait(STOP_MS)]);
  server?.kill();
}

// The page asks when the game list is on screen (client/src/tv/AppUpdate.jsx), so
// never during a game.
let looked = null;
ipcMain.handle('update', () => {
  if (!looked || Date.now() - looked.at > LOOK_MS) looked = { at: Date.now(), answer: findRelease({ version, edition }) };
  return looked.answer;
});

const ours = (url) => { try { return new URL(url).origin === ORIGIN; } catch { return false; } };
app.on('web-contents-created', (_e, page) => {
  page.setWindowOpenHandler(({ url }) => {
    if (ours(url)) return { action: 'allow' }; // a test player's phone, in dev mode
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  page.on('will-navigate', (e, url) => {
    if (ours(url)) return;
    e.preventDefault();
    if (/^https?:/.test(url)) shell.openExternal(url);
  });
});

function openWindow() {
  win = new BrowserWindow({ width: 1280, height: 760, minWidth: 640, minHeight: 400, title: 'Panic Buttons', backgroundColor: '#FFC61A', autoHideMenuBar: true, webPreferences: { preload: join(HERE, 'preload.cjs') } });
  win.on('closed', () => { win = null; });
  win.loadURL(`${ORIGIN}/tv`);
}

function menu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : [{ label: 'Game', submenu: [{ role: 'quit' }] }]),
    { role: 'editMenu' },
    { label: 'View', submenu: [{ role: 'togglefullscreen' }, { role: 'reload' }, { role: 'toggleDevTools' }] },
  ]));
}

async function main() {
  menu();
  if (await portTaken()) {
    // Started from its folder already? Then show that one.
    if (!await answers()) return giveUp(`Port ${PORT} is taken`, `Another program is using port ${PORT}, and the game needs it. Close that program and start Panic Buttons again.`);
  } else {
    startServer();
    for (let i = 0; !await answers(); i += 1) {
      if (!server) return undefined; // it has already said why
      if (i > 100) return giveUp("The game didn't start", 'The game server gives no answer. Try again, or restart the computer.');
      await wait(200);
    }
  }
  powerSaveBlocker.start('prevent-display-sleep');
  return openWindow();
}

// The TV has nobody at the mouse to click for sound.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (e) => {
    if (quitting) { if (server) e.preventDefault(); return; }
    quitting = true;
    if (!server) return;
    e.preventDefault();
    stopServer().finally(() => { server = null; app.quit(); });
  });
  app.whenReady().then(main);
}
