// What fingers on the screen mean. One or more down: hold. The last one up: let
// go. No DOM in here, so the rules can be tested.
//
// able: this player may run right now. A finger that was already down when that
// starts counts from then (Go, or the guard turning away). After a catch, a pause
// or a stop from the server it's spent: it has to come up first.
export function makeFinger({ send, now, onChange = () => {} }) {
  const down = new Set();
  let able = false;
  let spent = false;
  let running = false;
  let told = false; // the server heard hold and not letGo
  let shown = '';

  const show = () => {
    const key = `${running}${spent}`;
    if (key !== shown) { shown = key; onChange({ running, spent }); }
  };
  const start = (at) => {
    if (running || !able || spent || !down.size) return;
    running = told = true;
    send('hold', at);
  };
  const end = (at) => {
    // Also after the server ended the run: it may have heard a newer hold.
    if (told) send('letGo', at);
    running = told = false;
  };
  return {
    down(id, at = now()) {
      down.add(id);
      start(at);
      show();
    },
    up(id, at = now()) {
      if (!down.delete(id) || down.size) return;
      end(at);
      spent = false;
      show();
    },
    // Every finger is gone: another app, a locked phone, this screen closing.
    clear(at = now()) {
      down.clear();
      end(at);
      spent = false;
      show();
    },
    able(yes) {
      able = yes;
      if (yes) start(now());
      else running = false;
      show();
    },
    stop() {
      running = false;
      spent = down.size > 0;
      show();
    },
    beat() {
      if (running) send('still', now());
    },
  };
}
