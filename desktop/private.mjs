// Stops a build that has somebody's home folder or email address in it. Packages
// from npm are left out: those name their own makers.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HOME = /(?:\/home\/|\/Users\/|[A-Z]:\\+Users\\+)[\w.-]+/g;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.(?:com|org|net|io|me|dev|edu|gov)\b/g;

export function checkPrivate(folder) {
  const found = [];
  for (const f of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const path = join(f.parentPath, f.name);
    if (!f.isFile() || /[\\/]node_modules[\\/]/.test(path)) continue;
    const text = readFileSync(path, 'latin1');
    for (const m of [...text.matchAll(HOME), ...text.matchAll(EMAIL)]) found.push(`${path}: ${m[0]}`);
  }
  if (!found.length) return;
  console.error(`This doesn't belong in a download:\n${found.join('\n')}`);
  process.exit(1);
}
