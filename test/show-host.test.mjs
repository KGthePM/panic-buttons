// Lily, Ruby and Tank in Total Panic and Team Panic: what they say when.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAINT_LINES, faintLine, gameOf, newTalk, nextStreak, noticeTeams, said, slipFalls, standingsMoment, teamMoment, whatNow, winnerLine } from '../client/src/total/show-host.js';
import { afterBoom } from '../client/src/hotwire/host.js';
import { afterDraw } from '../client/src/highmoon/host.js';

const CLIPS = JSON.parse(readFileSync(new URL('../client/src/audio/host-clips.json', import.meta.url)));
const sure = () => 0;
const never = () => 0.99;
const row = (id, before, gained, place = null, more = {}) => ({ id, color: 0, before, gained, points: before + gained, place, ...more });
function tour(rows, over = {}) {
  const table = [...rows].sort((a, b) => b.points - a.points);
  for (const r of table) r.rank = table.findIndex((q) => q.points === r.points) + 1;
  return { at: 2, count: 6, length: 'full', last: false, done: { mode: 'x', crew: false, early: false }, table, teams: null, ...over };
}

test('the standings: the special before the ordinary, once each, and a quiet one after two', () => {
  const lead = tour([row('a', 10, 3, 4), row('b', 7, 10, 1), row('c', 5, 7, 2)]);
  assert.equal(standingsMoment(lead, {}, sure), 'new-leader');
  assert.equal(standingsMoment(lead, { said: ['new-leader'] }, sure), 'standings');
  assert.equal(standingsMoment(lead, { said: ['new-leader'] }, never), null);
  assert.equal(standingsMoment(lead, { streak: 2 }, sure), null);
  assert.equal(standingsMoment(lead, { told: true }, sure), null, 'they just talked about the team that won');
  assert.equal(standingsMoment(tour([row('a', 10, 7, 2), row('b', 7, 5, 3), row('c', 4, 10, 1)]), {}, sure), 'last-won');
  assert.equal(standingsMoment(tour([row('a', 10, 10, 1), row('b', 7, 4, 4), row('c', 5, 5, 3)]), {}, sure), 'runaway');
  assert.equal(standingsMoment(tour([row('a', 10, 5, 3), row('b', 7, 7, 2), row('c', 5, 4, 4)]), {}, sure), 'close');
  assert.equal(standingsMoment(tour([row('a', 0, 10, 1), row('b', 0, 1, 7)], { at: 1 }), {}, sure), 'standings', 'after one game nobody took over or ran away');
  assert.equal(nextStreak(1, true), 2);
  assert.equal(nextStreak(2, false), 0);
});

test('the standings: the final always gets its line, a stopped game none, Mayday its own', () => {
  const rows = () => [row('a', 5, 6), row('b', 5, 6)];
  assert.equal(standingsMoment(tour(rows(), { last: true, done: { early: true } }), { streak: 5, told: true }, never), 'final');
  assert.equal(standingsMoment(tour(rows(), { done: { early: true } }), {}, sure), null);
  assert.equal(standingsMoment(tour(rows(), { done: { crew: true } }), { streak: 2 }, never), 'rescued');
  assert.equal(standingsMoment(tour([row('a', 5, 0), row('b', 5, 0)], { done: { crew: true } }), {}, never), 'sunk');
});

test('every line over the standings fits before the lobby opens', () => {
  for (const m of ['standings', 'new-leader', 'runaway', 'close', 'last-won', 'rescued', 'sunk', 'final']) for (const c of CLIPS.total[m]) assert.ok(c.s < 10, `${m} ${c.s}`);
});

test('a team wins: its own coach, and quiet before the big moment', () => {
  const t = (won, scores, how = 'random') => ({ how, won, scores });
  assert.equal(teamMoment(t(0, [10, 6]), null, never), 'scream-wins');
  assert.equal(teamMoment(t(1, [6, 10]), null, never), 'sweat-wins');
  assert.equal(teamMoment(t(0, [10, 6], 'bots'), null, never), 'human-wins');
  assert.equal(teamMoment(t(1, [6, 10], 'bots'), null, never), 'bot-wins');
  assert.equal(teamMoment(t(null, [6, 6]), null, never), 'level');
  assert.equal(teamMoment(t(0, [10, 3]), null, sure), 'thrashing');
  assert.equal(teamMoment(t(0, [30, 29]), null, sure), 'close');
  assert.equal(teamMoment(t(null, [0, 0]), null, sure), null, 'stopped before anybody scored');
  assert.equal(teamMoment(t(0, [10, 6]), { last: true }, sure), null);
  assert.equal(teamMoment(t(0, [10, 6]), { last: false }, never), null);
});

test('the winner: by hat, by a whisker, shared, or a whole team', () => {
  const won = (table, teams = null, how, rnd = never) => winnerLine({ table, teams }, how, rnd);
  assert.deepEqual(won([row('a', 9, 9, 1, { proof: true, color: 3 }), row('b', 9, 0)]), { game: 'total', moment: 'hat', only: [3] });
  assert.equal(won([row('a', 9, 1, 1, { proof: true }), row('b', 9, 0)], null, undefined, sure).moment, 'whisker');
  assert.equal(won([row('a', 9, 0, 1, { proof: true }), row('b', 9, 0, 1, { proof: true })]).moment, 'shared');
  assert.deepEqual(won([], [{ rank: 2 }, { rank: 1 }], 'bots'), { game: 'teams', moment: 'proof-bot', only: null });
  assert.equal(won([], [{ rank: 1 }, { rank: 1 }], 'random').moment, 'shared');
  assert.equal(CLIPS.total.hat.length, 10, 'one for each character');
});

test('before they faint: phones and TV agree on the line, and nobody drops before it is over', () => {
  assert.equal(CLIPS.total['before-faint'].length, FAINT_LINES.length);
  CLIPS.total['before-faint'].forEach((c, i) => assert.ok(c.s * 1000 <= FAINT_LINES[i] + 300, `${i}: ${c.s}`));
  for (let n = 0; n < 9; n += 1) {
    assert.ok(FAINT_LINES[faintLine([row('a', n, 0), row('b', 3, 0)])]);
    assert.ok(faintLine([row('a', n, 0, 1, { team: 0 })]) > 0, 'no "one of you" for a team');
  }
});

test('Ruby drops her betting slip only after all the games', () => {
  assert.equal(slipFalls({ length: 'full', count: 6 }, sure), true);
  assert.equal(slipFalls({ length: 'quick', count: 3 }, sure), false);
});

test('making the teams: about how they are made, and about shuffling again and again', () => {
  const talk = newTalk();
  const st = { phase: 'TEAMS', teams: { how: 'random', turn: null, of: { a: 0, b: 1, c: 0, d: 1 } } };
  const see = (patch, now) => { st.teams = { ...st.teams, ...patch }; noticeTeams(talk, st.teams, now); };
  see({}, 0);
  assert.equal(whatNow(talk, st, 0), 'making');
  said(talk, 'making', 5_000);
  see({ of: { a: 1, b: 1, c: 0, d: 1 } }, 10_000);
  assert.equal(talk.redraws, 0, 'the host moved somebody');
  for (const a of [0, 1, 0, 1]) see({ of: { a, b: 1 - a, c: 0, d: 1 } }, 12_000);
  assert.equal(talk.redraws, 3);
  assert.equal(whatNow(talk, st, 12_500), null, 'still tapping');
  assert.equal(whatNow(talk, st, 14_000), 'reshuffled');
  said(talk, 'reshuffled', 20_000);
  see({ how: 'bots' }, 21_000);
  assert.equal(whatNow(talk, st, 24_000), 'humans-bots');
  said(talk, 'humans-bots', 28_000);
  see({ how: 'captains', turn: 0 }, 29_000);
  assert.equal(whatNow(talk, st, 90_000), null, 'three lines, then the DJs have the floor');
});

test('setting up: with teams that comes first, and every moment has lines', () => {
  const talk = newTalk();
  assert.equal(whatNow(talk, { phase: 'TOTAL', teams: null }, 0), 'setup');
  assert.equal(whatNow(talk, { phase: 'TOTAL', teams: {} }, 0), 'total');
  said(talk, 'total', 5_000);
  assert.equal(whatNow(talk, { phase: 'TOTAL', teams: {} }, 40_000), null);
  assert.equal(whatNow(talk, { phase: 'TOTAL', teams: {} }, 56_000), 'setup');
  for (const [phase, m] of [['TOTAL', 'setup'], ['TOTAL', 'total'], ['TEAMS', 'making'], ['TEAMS', 'captains'], ['TEAMS', 'reshuffled'], ['TEAMS', 'humans-bots']]) assert.ok(CLIPS[gameOf(phase, m)][m]?.length, m);
});

test('hitting your own teammate gets a line, in Hot Wire once a game', () => {
  const boom = { round: 3, boom: { id: 'a', livesLeft: 2 }, left: 4, maxLives: 3, passes: null };
  assert.deepEqual(afterBoom({ ...boom, ownTeam: true, streak: 2 }, never), { when: 'BREAK', moment: 'own-team' });
  assert.equal(afterBoom({ ...boom, ownTeam: true, streak: 2, said: ['own-team'] }, never), null);
  const result = { duel: false, sheriff: [], back: [], steps: [{ id: 'a', target: 'b', what: 'zap' }], gone: ['b'], fastest: null, sundown: false, fooled: null };
  assert.deepEqual(afterDraw({ result, next: 'draw', ownTeam: true, streak: 2 }, never), { moment: 'own-team' });
  assert.equal(afterDraw({ result, next: 'draw', ownTeam: true, streak: 2, said: ['own-team'] }, never), null);
  assert.equal(afterDraw({ result, next: 'ride', ownTeam: true }, sure), null);
});
