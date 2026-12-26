// The radio: the station list, what each game plays, and what the host may change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { Room } from '../server/engine/Room.js';
import { radioView, songOver, startShuffled, tuneRadio } from '../server/engine/radio.js';
import { hasHost } from '../server/engine/host.js';
import { modes } from '../server/modes/index.js';
import { DIALS, STATIONS, nextTo, onBand, stationOf } from '../client/src/audio/stations.js';
import { drawLine } from '../client/src/audio/dj-bag.js';

const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
const make = (extra = {}) => new Room({ io, modes: { ...modes, ...extra }, roomCode: 'TEST', seed: 1 });
const radio = (room) => room.publicSnapshot().radio;

test('every station has its file and its own place on the dial', () => {
  for (const s of STATIONS) {
    assert.ok(existsSync(new URL(`../client/public/audio/music/${s.file}`, import.meta.url)), s.file);
    assert.ok(s.freq > DIALS[s.band].from && s.freq < DIALS[s.band].to, `${s.name} is on the dial`);
    assert.ok(s.name && s.kind);
  }
  for (const key of ['id', 'freq', 'name', 'file']) assert.equal(new Set(STATIONS.map((s) => s[key])).size, STATIONS.length, key);
});

test('every game starts on a real station, and its quiet phases exist', () => {
  for (const m of Object.values(modes)) {
    if (m.music) assert.ok(stationOf(m.music), m.id);
    for (const phase of m.quietIn ?? []) assert.ok(m.phases[phase], `${m.id} ${phase}`);
  }
});

test('each game brings its own station, and the picker has one too', () => {
  const room = make();
  const lounge = radio(room).tune;
  assert.ok(stationOf(lounge));
  room.pickMode('hot-wire');
  assert.deepEqual(radio(room), { on: true, djs: true, band: 'fm', shuffle: false, tune: 'cold-sweat', level: 'full', volume: { all: 10, music: 7 } });
  room.toPicker();
  assert.equal(radio(room).tune, lounge);
});

test("the host's pick sticks to that game only", () => {
  const room = make();
  room.pickMode('hot-wire');
  assert.ok(!tuneRadio(room, { tune: 'sunburn' }).error);
  room.pickMode('mayday');
  assert.equal(radio(room).tune, modes.mayday.music);
  room.pickMode('hot-wire');
  assert.equal(radio(room).tune, 'sunburn');
});

test('power is for the whole room, and picking a station turns it on', () => {
  const room = make();
  tuneRadio(room, { on: false });
  room.pickMode('mayday');
  assert.equal(radio(room).on, false);
  tuneRadio(room, { tune: 'sunburn' });
  assert.equal(radio(room).on, true);
});

test('AM: no DJs or hosts over the songs, and they come back after it', () => {
  const room = make();
  room.tvSockets.add('tv');
  room.pickMode('hot-wire');
  tuneRadio(room, { band: 'am' });
  assert.equal(radio(room).band, 'am');
  assert.equal(radio(room).djs, false);
  assert.equal(hasHost(room), false);
  tuneRadio(room, { on: false });
  assert.equal(radio(room).djs, true);
  tuneRadio(room, { band: 'fm' });
  assert.deepEqual([radio(room).on, radio(room).djs, radio(room).tune], [true, true, 'cold-sweat']);
  assert.equal(hasHost(room), true);
});

test('AM songs follow each other, and each band goes on where it was', () => {
  const room = make();
  const songs = onBand('am').map((s) => s.id);
  tuneRadio(room, { tune: 'sunburn' });
  tuneRadio(room, { tune: songs[0] });
  songOver(room, { tune: 'sunburn' }); // late
  assert.equal(radio(room).tune, songs[0]);
  songOver(room, { tune: songs[0] });
  assert.equal(radio(room).tune, songs[1]);
  tuneRadio(room, { band: 'fm' });
  assert.equal(radio(room).tune, 'sunburn');
  tuneRadio(room, { band: 'am' });
  assert.equal(radio(room).tune, songs[1]);
  assert.equal(nextTo('am', songs.at(-1)).id, songs[0]);
  assert.equal(nextTo('fm', onBand('fm')[0].id, -1).id, 'sunburn');
});

test('a game always starts on FM, and AM is back at the game list', () => {
  const room = make();
  tuneRadio(room, { tune: 'panic-proof' });
  room.pickMode('hot-wire');
  assert.equal(radio(room).tune, 'cold-sweat');
  tuneRadio(room, { band: 'am' }); // in the lobby
  room.setBots(4);
  assert.deepEqual(room.startGame(), {});
  assert.equal(radio(room).band, 'fm');
  tuneRadio(room, { band: 'am' }); // during the game: the host's choice
  assert.equal(radio(room).band, 'am');
  room.toPicker();
  assert.equal(radio(room).band, 'am');
  room.pickMode('hot-wire');
  assert.equal(radio(room).band, 'fm');
});

test('shuffle stays on its band', () => {
  const room = make();
  tuneRadio(room, { shuffle: true });
  for (let i = 0; i < 30; i += 1) { assert.equal(stationOf(radio(room).tune).band, 'fm'); songOver(room, { tune: radio(room).tune }); }
  const fm = radio(room).tune;
  tuneRadio(room, { band: 'am' });
  assert.equal(radio(room).shuffle, false);
  tuneRadio(room, { shuffle: true });
  for (let i = 0; i < 10; i += 1) {
    const now = radio(room).tune;
    assert.equal(stationOf(now).band, 'am');
    songOver(room, { tune: now });
    assert.notEqual(radio(room).tune, now);
  }
  tuneRadio(room, { band: 'fm' });
  assert.deepEqual([radio(room).shuffle, radio(room).tune], [true, fm]);
});

test('the volume goes from 0 to 10, each knob on its own', () => {
  const room = make();
  tuneRadio(room, { volume: { music: 3 } });
  assert.deepEqual(radio(room).volume, { all: 10, music: 3 });
  for (const all of [-1, 11, 2.5, '5', null, NaN]) tuneRadio(room, { volume: { all } });
  tuneRadio(room, { volume: 'loud' });
  tuneRadio(room, { volume: null });
  assert.deepEqual(radio(room).volume, { all: 10, music: 3 });
  tuneRadio(room, { volume: { all: 0 } });
  assert.deepEqual(radio(room).volume, { all: 0, music: 3 });
});

test('nonsense from a phone changes nothing', () => {
  const room = make();
  const before = radio(room);
  for (const tune of ['nope', 7, null, {}, '__proto__']) assert.ok(tuneRadio(room, { tune }).error);
  tuneRadio(room, { on: 'yes' });
  tuneRadio(room, { shuffle: 'yes' });
  assert.deepEqual(radio(room), before);
});

test('the music steps back during a game, and Don\'t Move races are silent', () => {
  const room = make();
  const level = (mode, phase) => { room.mode = modes[mode]; room.phase = phase; return radioView(room).level; };
  assert.equal(level('hot-wire', 'LOBBY'), 'full');
  assert.equal(level('hot-wire', 'LIVE'), 'low');
  assert.equal(level('hot-wire', 'GAME_END'), 'full');
  assert.equal(level('dont-move', 'LOBBY'), 'full');
  assert.equal(level('dont-move', 'READY'), 'off');
  assert.equal(level('dont-move', 'LIVE'), 'off');
  assert.equal(level('dont-move', 'BREAK'), 'low');
});

test('a game without a music line is silent until the host picks something', () => {
  const room = make({ mute: { ...modes['hot-wire'], id: 'mute', music: undefined } });
  room.pickMode('mute');
  assert.equal(radio(room).tune, null);
  tuneRadio(room, { tune: 'sunburn' });
  assert.equal(radio(room).tune, 'sunburn');
});

test('every station has DJ lines, and every recording is on the list', () => {
  const clips = JSON.parse(readFileSync(new URL('../client/src/audio/dj-clips.json', import.meta.url)));
  const script = JSON.parse(readFileSync(new URL('../scripts/dj_script.json', import.meta.url)));
  const voiced = onBand('fm').filter((s) => s.id !== 'primal'); // AM has no DJs, and Primal FM's aren't recorded yet
  assert.deepEqual(Object.keys(clips).sort(), voiced.map((s) => s.id).sort());
  for (const s of voiced) {
    const count = script.stations[s.id].length + script.stories[s.id].length + script.late[s.id].length;
    assert.equal(clips[s.id].length, count, `${s.id}: run scripts/render_djs.py`);
  }
  const files = readdirSync(new URL('../client/public/audio/dj/', import.meta.url)).sort();
  assert.deepEqual(files, Object.values(clips).flat().map((c) => c.file).sort());
});

test('a DJ says everything once before repeating, and never the same line twice in a row', () => {
  const clips = ['a', 'b', 'c', 'd'].map((file) => ({ file, dj: file < 'c' ? 'One' : 'Two' }));
  let heard = ['other-station'];
  const said = [];
  for (let i = 0; i < 40; i += 1) { const r = drawLine(clips, heard); heard = r.heard; said.push(r.clip.file); }
  for (let i = 0; i < 40; i += 4) assert.equal(new Set(said.slice(i, i + 4)).size, 4);
  for (let i = 1; i < 40; i += 1) assert.notEqual(said[i], said[i - 1]);
  assert.ok(heard.includes('other-station'), 'other stations keep their place');
  assert.equal(drawLine([], heard).clip, null);
});

const STATION = [...'abcdefgh'].map((file) => ({ file, dj: 'One' }))
  .concat([1, 2, 3, 4].map((story) => ({ file: `s${story}`, dj: 'One', story })), { file: 'late', dj: 'One', late: true });
const listen = (times, late, heard = []) => {
  const said = [];
  for (let i = 0; i < times; i += 1) { const r = drawLine(STATION, heard, late); heard = r.heard; said.push(r.clip.file); }
  return said;
};

test('a story is told in order, with something else between two parts', () => {
  for (let run = 0; run < 200; run += 1) {
    const said = listen(36, false);
    for (let i = 0; i < 36; i += 12) {
      const round = said.slice(i, i + 12);
      assert.equal(new Set(round).size, 12, 'everything once');
      assert.deepEqual(round.filter((f) => f.startsWith('s')), ['s1', 's2', 's3', 's4']);
    }
    for (let i = 1; i < said.length; i += 1) assert.ok(!(said[i][0] === 's' && said[i - 1][0] === 's'), said.join());
  }
});

test('a part that was cut off comes again before the next one', () => {
  const heard = ['a', 's1', 'b'];
  for (let i = 0; i < 100; i += 1) {
    const { clip } = drawLine(STATION, heard); // never saved: cut off every time
    if (clip.story) assert.equal(clip.file, 's2');
  }
});

test('the late line only comes after midnight, once a round', () => {
  for (let run = 0; run < 50; run += 1) {
    assert.ok(!listen(30, false).includes('late'));
    assert.equal(listen(13, true).filter((f) => f === 'late').length, 1);
  }
});

test('the DJs have their own switch, and the music stays as it was', () => {
  const room = make();
  tuneRadio(room, { djs: false });
  assert.deepEqual([radio(room).djs, radio(room).on], [false, true]);
  tuneRadio(room, { djs: 'yes' });
  assert.equal(radio(room).djs, false);
  tuneRadio(room, { tune: 'sunburn' });
  assert.equal(radio(room).djs, false);
});

test('shuffle: the song plays on, then every station gets a turn, never twice in a row', () => {
  const room = make();
  const said = [radio(room).tune];
  tuneRadio(room, { shuffle: true });
  assert.equal(radio(room).tune, said[0], 'switching it on cuts nothing off');
  for (let i = 1; i < 40; i += 1) { songOver(room, { tune: radio(room).tune }); said.push(radio(room).tune); }
  assert.equal(new Set(said.slice(0, onBand('fm').length)).size, onBand('fm').length);
  for (let i = 1; i < said.length; i += 1) assert.notEqual(said[i], said[i - 1]);
});

test('shuffle goes on across games, and Don\'t Move races stay silent', () => {
  const room = make();
  startShuffled(room);
  const { tune } = radio(room);
  for (const id of Object.keys(modes)) { room.pickMode(id); assert.equal(radio(room).tune, tune, id); }
  room.mode = modes['dont-move'];
  room.phase = 'LIVE';
  assert.deepEqual([radio(room).tune, radio(room).level], [tune, 'off']);
});

test('a song only ends once, and only on shuffle', () => {
  const room = make();
  const lounge = radio(room).tune;
  songOver(room, { tune: lounge });
  assert.equal(radio(room).tune, lounge, 'a single station stays on');
  tuneRadio(room, { shuffle: true });
  songOver(room, { tune: lounge });
  const { tune } = radio(room);
  assert.notEqual(tune, lounge);
  songOver(room, { tune: lounge }); // a second TV
  songOver(room, {});
  assert.equal(radio(room).tune, tune);
});

test('picking a station ends shuffle; switching it off keeps the song', () => {
  const room = make();
  tuneRadio(room, { on: false });
  tuneRadio(room, { shuffle: true });
  assert.deepEqual([radio(room).on, radio(room).shuffle], [true, true]);
  songOver(room, { tune: radio(room).tune });
  const { tune } = radio(room);
  tuneRadio(room, { shuffle: false });
  assert.deepEqual([radio(room).shuffle, radio(room).tune], [false, tune]);
  tuneRadio(room, { shuffle: true });
  tuneRadio(room, { tune: 'sunburn' });
  assert.deepEqual([radio(room).shuffle, radio(room).tune], [false, 'sunburn']);
});
