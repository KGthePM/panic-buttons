// Puts together what goes in the app, in desktop/stage:
//   app/    Electron's part, the server and the packages the server needs
//   pages/  the built TV and phone pages, with the audio of this edition
//   node stage.mjs [--edition=full]
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDITIONS } from './editions.mjs';
import { checkPrivate } from './private.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const STAGE = join(HERE, 'stage');
const APP = join(STAGE, 'app');
const DIST = join(ROOT, 'client', 'dist');

const name = process.argv.find((a) => a.startsWith('--edition='))?.split('=')[1] ?? 'full';
const edition = EDITIONS[name];
if (!edition?.ready) {
  console.error(edition ? `The ${name} edition can't be built yet. See docs/PLAN-packaging.md.` : `There is no "${name}" edition.`);
  process.exit(1);
}
const run = (command, cwd) => execSync(command, { cwd, stdio: 'inherit' });

if (!existsSync(join(ROOT, 'client', 'node_modules'))) run('npm ci --no-audit --no-fund', join(ROOT, 'client'));
run('npm run build --silent -- --logLevel error', join(ROOT, 'client'));

rmSync(STAGE, { recursive: true, force: true });
mkdirSync(APP, { recursive: true });
cpSync(DIST, join(STAGE, 'pages'), { recursive: true, filter: (from) => !edition.leaveOut(relative(DIST, from).split(sep).join('/')) });
cpSync(join(HERE, 'app'), join(APP, 'desktop'), { recursive: true });
cpSync(join(ROOT, 'server'), join(APP, 'server'), { recursive: true });
mkdirSync(join(APP, 'scripts'));
cpSync(join(ROOT, 'scripts', 'updates.mjs'), join(APP, 'scripts', 'updates.mjs'));
// The server shares some files with the pages.
cpSync(join(ROOT, 'client', 'src'), join(APP, 'client', 'src'), { recursive: true, filter: (from) => !/\.(jsx|css)$/.test(from) });

const { version, description, dependencies } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
writeFileSync(join(APP, 'package.json'), `${JSON.stringify({
  name: 'panic-buttons', productName: 'Panic Buttons', version, description, edition: name, private: true, type: 'module',
  main: 'desktop/main.mjs', desktopName: 'panic-buttons.desktop', author: 'Panic Buttons', license: 'SEE LICENSE IN LICENSE', homepage: 'https://github.com/KGthePM/panic-buttons', dependencies,
}, null, 2)}\n`);
// Exactly the versions the game was tested with.
const lock = JSON.parse(readFileSync(join(ROOT, 'package-lock.json'), 'utf8'));
delete lock.packages[''].devDependencies;
writeFileSync(join(APP, 'package-lock.json'), JSON.stringify(lock, null, 2));
run('npm ci --omit=dev --no-audit --no-fund --loglevel=error', APP);
checkPrivate(STAGE);
console.log(`Ready to pack: Panic Buttons ${version}, ${name}.`);
