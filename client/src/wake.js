// A phone that was locked or lost its signal can sit on a dead connection without
// knowing. When it wakes, ask the server something: no quick answer, reconnect now
// instead of waiting for the next heartbeat. The seat comes back by itself.
const ANSWER_MS = 2_500;

export async function checkAlive(socket) {
  if (socket.connected) {
    try { await socket.timeout(ANSWER_MS).emitWithAck('clock:ping'); return true; } catch { /* dead */ }
  }
  socket.disconnect().connect(); // also skips the wait between two tries
  return false;
}

export function reconnectOnWake(socket) {
  let busy = false;
  const check = () => {
    if (busy || document.hidden) return;
    busy = true;
    checkAlive(socket).finally(() => { busy = false; });
  };
  document.addEventListener('visibilitychange', check);
  window.addEventListener('online', check);
  window.addEventListener('pageshow', (e) => { if (e.persisted) check(); }); // back from the browser's page cache
}
