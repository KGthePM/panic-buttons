// Every station on the radio, for the server, the TV and the host's phone.
// To add one: put the loop in client/public/audio/music/ and add a line here.
// `freq` is its place on the dial (86 to 110), `kind` tells the host what to expect.
// `solo` is a station with words of its own: no DJs and no hosts talk over it.
export const STATIONS = [
  { id: 'cold-sweat', freq: 88.1, name: 'Cold Sweat', kind: 'Tense groove', file: 'music-a-loop.mp3' },
  { id: 'tick-tock', freq: 91.5, name: 'Tick Tock FM', kind: 'Steady suspense', file: 'music-b-loop.mp3' },
  { id: 'last-call', freq: 94.3, name: 'Last Call Lounge', kind: 'Dark, slow lounge', file: 'music-c-loop.mp3' },
  { id: 'sugar-rush', freq: 97.7, name: 'Sugar Rush', kind: 'Bright and busy', file: 'music-e-loop.mp3' },
  { id: 'panic-fm', freq: 99.0, name: 'Panic FM', kind: 'The Panic Buttons song', file: 'panic-buttons-song.mp3', solo: true },
  { id: 'easy-does-it', freq: 100.3, name: 'Easy Does It', kind: 'Smooth and mellow', file: 'music-f-loop.mp3' },
  { id: 'heavy-boots', freq: 102.9, name: 'Heavy Boots', kind: 'Slow, heavy beat', file: 'music-g-loop.mp3' },
  { id: 'night-shift', freq: 105.5, name: 'Night Shift', kind: 'Slow and spooky', file: 'music-h-loop.mp3' },
  { id: 'sunburn', freq: 108.1, name: 'Sunburn FM', kind: 'Beach party', file: 'music-i-loop.mp3' },
];
export const stationOf = (id) => STATIONS.find((s) => s.id === id) ?? null;
export const DIAL = [86, 110];
export const dialPct = (freq) => ((freq - DIAL[0]) / (DIAL[1] - DIAL[0])) * 100;
