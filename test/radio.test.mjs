// The radio: the station list, what each game plays, and what the host may change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { Room } from '../server/engine/Room.js';
import { radioView, tuneRadio } from '../server/engine/radio.js';
import { modes } from '../server/modes/index.js';
import { DIAL, STATIONS, stationOf } from '../client/src/audio/stations.js';
import { drawLine } from '../client/src/audio/dj-bag.js';

const io = { sockets: { sockets: new Map() }, to: () => ({ emit() {} }) };
const make = (extra = {}) => new Room({ io, modes: { ...modes, ...extra }, roomCode: 'TEST', seed: 1 });
const radio = (room) => room.publicSnapshot().radio;

test('every station has its file and its own place on the dial', () => {
  for (const s of STATIONS) {
    assert.ok(existsSync(new URL(`../client/public/audio/music/${s.file}`, import.meta.url)), s.file);
    assert.ok(s.freq > DIAL[0] && s.freq < DIAL[1], `${s.name} is on the dial`);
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
  assert.deepEqual(radio(room), { on: true, djs: true, tune: 'cold-sweat', level: 'full' });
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

test('nonsense from a phone changes nothing', () => {
  const room = make();
  const before = radio(room);
  for (const tune of ['nope', 7, null, {}, '__proto__']) assert.ok(tuneRadio(room, { tune }).error);
  tuneRadio(room, { on: 'yes' });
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
  assert.deepEqual(Object.keys(clips).sort(), STATIONS.map((s) => s.id).sort());
  for (const s of STATIONS) assert.equal(clips[s.id].length, script.stations[s.id].length, `${s.id}: run scripts/render_djs.py`);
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

test('the DJs have their own switch, and the music stays as it was', () => {
  const room = make();
  tuneRadio(room, { djs: false });
  assert.deepEqual([radio(room).djs, radio(room).on], [false, true]);
  tuneRadio(room, { djs: 'yes' });
  assert.equal(radio(room).djs, false);
  tuneRadio(room, { tune: 'sunburn' });
  assert.equal(radio(room).djs, false);
});
