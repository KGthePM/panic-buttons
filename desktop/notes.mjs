// The text for a release: this version's part of CHANGELOG.md.
//   node desktop/notes.mjs v0.24.0    stops if that isn't the version in package.json
import { readFileSync } from 'node:fs';
import { newsOf } from '../scripts/updates.mjs';

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const { version } = JSON.parse(read('package.json'));
const stop = (why) => { console.error(`::error::${why}`); process.exit(1); };

const tag = process.argv[2];
if (tag && tag !== `v${version}`) stop(`The tag is ${tag}, but package.json says ${version}.`);
const news = newsOf(read('CHANGELOG.md'), version);
if (!news) stop(`CHANGELOG.md has nothing about ${version}.`);
console.log(`${news}

**First time?** Windows and Mac warn about apps from makers they don't know. [How to open it](https://github.com/KGthePM/panic-buttons#install). The Mac version is for Apple chips (M1 and newer) and macOS 13 or newer.`);
