// Everything on the radio, for the server, the TV and the host's phone.
// FM is background music, with DJs. AM is songs with words: no DJs and no hosts
// talk over them.
// To add one: put the file in client/public/audio/music/ and add a line here.
// `freq` is its place on the dial (FM 86 to 110, AM 540 to 1700), `kind` tells the
// host what to expect. AM songs follow each other in the order of this list.
export const STATIONS = [
  { id: 'primal', band: 'fm', freq: 86.5, name: 'Primal FM', kind: 'Drums and bones', file: 'music-j-loop.mp3' },
  { id: 'cold-sweat', band: 'fm', freq: 88.1, name: 'Cold Sweat', kind: 'Tense groove', file: 'music-a-loop.mp3' },
  { id: 'tick-tock', band: 'fm', freq: 91.5, name: 'Tick Tock FM', kind: 'Steady suspense', file: 'music-b-loop.mp3' },
  { id: 'last-call', band: 'fm', freq: 94.3, name: 'Last Call Lounge', kind: 'Dark, slow lounge', file: 'music-c-loop.mp3' },
  { id: 'sugar-rush', band: 'fm', freq: 97.7, name: 'Sugar Rush', kind: 'Bright and busy', file: 'music-e-loop.mp3' },
  { id: 'easy-does-it', band: 'fm', freq: 100.3, name: 'Easy Does It', kind: 'Smooth and mellow', file: 'music-f-loop.mp3' },
  { id: 'heavy-boots', band: 'fm', freq: 102.9, name: 'Heavy Boots', kind: 'Slow, heavy beat', file: 'music-g-loop.mp3' },
  { id: 'night-shift', band: 'fm', freq: 105.5, name: 'Night Shift', kind: 'Slow and spooky', file: 'music-h-loop.mp3' },
  { id: 'sunburn', band: 'fm', freq: 108.1, name: 'Sunburn FM', kind: 'Beach party', file: 'music-i-loop.mp3' },
  { id: 'panic-buttons', band: 'am', freq: 580, name: 'Panic Buttons', kind: 'The theme song', file: 'panic-buttons-song.mp3' },
  { id: 'panic-rock', band: 'am', freq: 880, name: 'Panic Rock', kind: 'Rock, with Grandma', file: 'panic-rock-song.mp3' },
  { id: 'dont-press-me', band: 'am', freq: 970, name: "Don't Press Me", kind: 'A forbidden love', file: 'dont-press-me-song.mp3' },
  { id: 'panic-slide', band: 'am', freq: 1180, name: 'Panic Slide', kind: 'Everybody up!', file: 'panic-slide-song.mp3' },
  { id: 'panic-proof', band: 'am', freq: 1300, name: 'Panic Proof', kind: 'Disco for survivors', file: 'panic-proof-song.mp3' },
  { id: 'big-red-button', band: 'am', freq: 1660, name: 'Big Red Button', kind: 'A shanty. Sorry, Dave', file: 'big-red-button-song.mp3' },
];
export const stationOf = (id) => STATIONS.find((s) => s.id === id) ?? null;
export const onBand = (band) => STATIONS.filter((s) => s.band === band);
// The station next to this one on its band, round and round. step: 1 or -1.
export function nextTo(band, id, step = 1) {
  const all = onBand(band);
  const at = all.findIndex((s) => s.id === id);
  return at < 0 ? all[0] : all[(at + step + all.length) % all.length];
}

export const DIALS = {
  fm: { from: 86, to: 110, marks: [88, 96, 104] },
  am: { from: 540, to: 1700, marks: [740, 1430] },
};
export const dialPct = (band, freq) => ((freq - DIALS[band].from) / (DIALS[band].to - DIALS[band].from)) * 100;
export const freqText = (s) => (s.band === 'fm' ? s.freq.toFixed(1) : String(s.freq));

// The volume, 0 to 10: all is everything the TV plays, music only the radio's.
export const VOLUME = { all: 10, music: 7 };
export const isVolume = (v) => Number.isInteger(v) && v >= 0 && v <= 10;
