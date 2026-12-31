// The game server, in a process of its own. The window (main.mjs) says when to stop.
process.parentPort.on('message', ({ data }) => {
  // exit runs the server's own cleaning up: the bar mode tunnel and the camping wifi.
  if (data === 'stop') process.exit(0);
});
await import('../server/index.js');
