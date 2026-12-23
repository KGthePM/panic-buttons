// The clock sync math. The rest of it is pings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bestOffset } from '../client/src/server-clock.js';

test('the quickest ping sets the clock, however lopsided the slow ones are', () => {
  const ahead = 5_000; // the server's clock is 5 s ahead of this phone's
  const ping = (sent, up, down) => ({ sent, got: sent + up + down, server: sent + up + ahead });
  assert.equal(bestOffset([ping(0, 200, 10), ping(300, 4, 4), ping(600, 5, 300)]), ahead);
  assert.equal(bestOffset([ping(0, 30, 10)]), ahead + 10, 'off by at most half the round trip');
});
