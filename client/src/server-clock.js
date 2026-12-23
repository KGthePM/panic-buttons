// The server's clock, as seen from this device. Fed by every snapshot's
// timer.serverNow, so a tap can say when it happened in server time.
let offset = 0;
export function noteServerNow(t) {
  if (t) offset = t - Date.now();
}
export const serverNow = () => Date.now() + offset;
