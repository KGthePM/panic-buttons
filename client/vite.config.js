import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// The footer's version: the number in the root package.json, then the commit
// this was built from (left off if there's no git, as in a downloaded zip).
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
let commit = '';
try { commit = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { /* no git */ }

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(commit ? `${version} (${commit})` : version) },
  server: { port: 5175, host: true, proxy: { '/socket.io': { target: 'http://localhost:3003', ws: true } } },
});
