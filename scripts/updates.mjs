// Is there a newer version on GitHub, and may this copy update itself?
// The number that counts is "version" in the root package.json on main, so
// players only hear about an update when that goes up.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'KGthePM/panic-buttons';
const RAW = `https://raw.githubusercontent.com/${REPO}/main`;
export const ZIP = `https://github.com/${REPO}/archive/refs/heads/main.zip`;

const parts = (v) => String(v).split('.').map((n) => parseInt(n, 10) || 0);
export function isNewer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

// The changelog's bullet points for every version after this one.
export function whatsNew(changelog, since) {
  let fresh = false;
  const lines = [];
  for (const line of changelog.split(/\r?\n/)) {
    const heading = line.match(/^## (\d+\.\d+\.\d+)/);
    if (heading) fresh = isNewer(heading[1], since);
    else if (fresh && line.startsWith('- ')) lines.push(line);
  }
  return lines;
}

// One version's part of the changelog, for its release. Null if it has none.
export function newsOf(changelog, version) {
  const part = changelog.split(/^## /m).find((p) => p.split(/\s/, 1)[0] === version);
  return part?.slice(part.indexOf('\n')).trim() || null;
}

// { version, news }, or null if there's nothing newer or no internet.
export async function findUpdate(current, ms = 2500) {
  const signal = AbortSignal.timeout(ms);
  const get = async (file) => {
    const res = await fetch(`${RAW}/${file}`, { signal });
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    return res.text();
  };
  try {
    const { version } = JSON.parse(await get('package.json'));
    if (!isNewer(version, current)) return null;
    const news = await get('CHANGELOG.md').then((t) => whatsNew(t, current), () => []);
    return { version, news };
  } catch { return null; }
}

// ---------- the app (desktop/) ----------
// Its downloads keep the same name in every release, so a link to the latest one
// always works. electron-builder.yml makes the files, a test keeps the names equal.
export const LATEST = `https://github.com/${REPO}/releases/latest/download`;
const SYSTEM = { win32: 'Windows.exe', darwin: 'Mac-Apple.dmg', linux: 'Linux.deb' };
export const appFile = (platform, edition = 'full') => `Panic-Buttons-${edition === 'full' ? '' : `${edition[0].toUpperCase()}${edition.slice(1)}-`}${SYSTEM[platform]}`;

// The app looks at published releases, not at main: the number there goes up
// before the downloads exist. GitHub's "latest" is never a draft or a test version.
// { version, url }, or null: nothing newer, nothing for this edition, no internet.
export async function findRelease({ version, edition, platform = process.platform }, ms = 5000) {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(ms) });
    if (!res.ok) return null;
    const { tag_name: tag, assets } = await res.json();
    const newest = tag.replace(/^v/, '');
    const file = assets.find((a) => a.name === appFile(platform, edition));
    return file && isNewer(newest, version) ? { version: newest, url: file.browser_download_url } : null;
  } catch { return null; }
}

const git = (root, ...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// Why this copy can't update itself, or null if it can. Anything that looks like
// somebody's own work is left alone.
export function whyNot(root) {
  if (!existsSync(join(root, '.git'))) return 'zip';
  try {
    const origin = git(root, 'config', 'remote.origin.url').replace(/\.git$/, '').toLowerCase();
    if (!/github\.com[/:]/.test(origin) || !origin.endsWith(REPO.toLowerCase())) return 'this is a copy of your own';
    if (git(root, 'branch', '--show-current') !== 'main') return "this copy isn't on the main branch";
    if (git(root, 'status', '--porcelain', '--untracked-files=no')) return 'this copy has changes of its own';
    return null;
  } catch { return "git isn't working here"; }
}

// Only ever moves forward: if the histories differ, git refuses and nothing changes.
export const pull = (root) => execFileSync('git', ['pull', '--ff-only', '--quiet', 'origin', 'main'], { cwd: root, stdio: 'inherit' });
