// The server's clock, as seen from this device, so "show this at time T" happens
// on every phone and the TV together, and a tap can say when it happened.
//
// Each sync is a short burst of pings. The quickest round trip has the least
// room for error (at most half of it), so that one sets the clock.
const BURST = 5;
const PING_GAP_MS = 150;
const EVERY_MS = 30_000;
const TIMEOUT_MS = 2_000;

let offset = 0;
export const serverNow = () => Date.now() + offset;

// samples: { sent, got, server }, where sent and got are this device's clock.
export function bestOffset(samples) {
  const best = samples.reduce((a, b) => (b.got - b.sent < a.got - a.sent ? b : a));
  return best.server - (best.sent + best.got) / 2;
}

async function burst(socket) {
  const samples = [];
  for (let i = 0; i < BURST && socket.connected; i++) {
    const sent = Date.now();
    try {
      const server = await socket.timeout(TIMEOUT_MS).emitWithAck('clock:ping');
      samples.push({ sent, got: Date.now(), server });
    } catch { /* lost: the others will do */ }
    await new Promise((r) => { setTimeout(r, PING_GAP_MS); });
  }
  if (samples.length) offset = bestOffset(samples);
}

// On every connect, every 30 seconds, and when a locked phone wakes up.
export function syncClock(socket) {
  let busy = false;
  const sync = () => {
    if (busy || !socket.connected) return;
    busy = true;
    burst(socket).finally(() => { busy = false; });
  };
  const onShow = () => { if (!document.hidden) sync(); };
  socket.on('connect', sync);
  document.addEventListener('visibilitychange', onShow);
  const timer = setInterval(sync, EVERY_MS);
  sync();
  return () => {
    clearInterval(timer);
    socket.off('connect', sync);
    document.removeEventListener('visibilitychange', onShow);
  };
}
