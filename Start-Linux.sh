#!/usr/bin/env bash
# Starts Panic Buttons. Also used by Start-Mac.command.
cd "$(dirname "${BASH_SOURCE[0]}")" || exit 1
# From an app menu, a Node.js installed with nvm isn't on the path yet.
if ! command -v node >/dev/null && [ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]; then . "${NVM_DIR:-$HOME/.nvm}/nvm.sh"; fi
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  echo "Panic Buttons needs Node.js. Get the LTS version from https://nodejs.org and start again."
  [ -t 0 ] && read -r -p "Press Enter to close."
  exit 1
fi
exec node scripts/start.mjs "$@"
