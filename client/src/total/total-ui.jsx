// Total Panic, the tournament: what the TV and the phones share. The rules are in
// server/engine/total.js.
import { useEffect, useState } from 'react';
import { socket } from '../socket.js';
import { GAMES, gamesFor } from '../games.jsx';
import { listNames } from '../words.js';
import { looksOf } from '../teams/teams.jsx';
import { FAINT_LINES, FAINT_LINE_AT, faintLine } from './show-host.js';

export const nth = (n) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
export const points = (n) => `${n} ${n === 1 ? 'point' : 'points'}`;
export const gameNamed = (id) => GAMES.find((g) => g.id === id) ?? null;
export const send = (type, payload) => () => socket.emit(type, payload);
export const next = (st) => send('host:totalNext', { from: st.phase });

// "Game 2 of 3", or the one that counts double.
export const gameCount = ({ at, count, last }) => (last ? 'Final game, double points' : `Game ${at + 1} of ${count}`);

// How many of these moments (ms after this came on screen) have passed. The TV and
// the phones start together, so they tell the same story at the same time.
export function useSteps(times) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const timers = times.map((ms, i) => setTimeout(() => setStep(i + 1), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  return step;
}
// The standings: the old ones, then the points, then everybody finds their new place.
export const STANDINGS_STEPS = [1500, 3000];
// The end: they faint one by one, last place first. Then whoever is left has won: one
// player, or a whole team (proof). The hosts say a line first (hosted), and the phones
// have to know how long that takes: so the points decide which one it is.
export function finale(table, hosted = false) {
  const down = table.filter((r) => !r.proof).length;
  const gap = down > 5 ? 750 : 1000;
  const from = hosted ? FAINT_LINE_AT + FAINT_LINES[faintLine(table)] + 800 : 1800;
  return [...Array(down).keys()].map((i) => from + i * gap).concat(from + down * gap + 700);
}
export const isDown = (table, i, step) => !table[i].proof && table.length - i <= step;
export const winners = (table) => table.filter((r) => r.proof);
// { names, many }: of the players, or of the teams.
export function champions(st) {
  const { table, teams } = st.tour;
  const list = teams && st.teams ? looksOf(st).filter((_, i) => teams[i].rank === 1) : winners(table);
  return { names: listNames(list.map((r) => r.name)), many: list.length > 1 };
}

// What the last game was worth, when that needs a word.
export function lastWord(st) {
  const { done, table } = st.tour;
  if (!done) return null;
  const name = gameNamed(done.mode)?.name;
  if (done.early) return `${name} ended early, so no points.`;
  if (done.bonus && st.teams) return `${looksOf(st)[done.team].name} won ${name}: ${done.bonus} extra for each of them.`;
  if (!done.crew) return null;
  const won = Math.max(0, ...table.map((r) => r.gained));
  const { crew } = gameNamed(done.mode); // how a co-op game says it went
  return won ? `${crew.won} ${won} points for ${crew.all}.` : `${crew.lost} No points for anybody.`;
}

// How long, which games. On the host's phone, and on the TV for whoever is at its mouse.
export function Setup({ st }) {
  const { length, how, setup } = st.tour;
  const pick = how === 'pick';
  const set = (patch) => send('host:totalSet', patch);
  const seg = (label, on, patch, small) => <button className={on ? 'on' : ''} aria-pressed={on} onClick={set(patch)}>{label} <small>{small}</small></button>;
  return (
    <div className="tp-setup">
      <div className="seg" role="group" aria-label="How long">
        {seg('Quick', length === 'quick', { length: 'quick' }, `${setup.sizes.quick} games`)}
        {seg('Full', length === 'full', { length: 'full' }, `${setup.sizes.full} games`)}
      </div>
      <div className="seg" role="group" aria-label="Which games">
        {seg('Shuffle', !pick, { how: 'shuffle' }, 'a surprise')}
        {seg('Host’s pick', pick, { how: 'pick' }, 'in your order')}
      </div>
      <ul className={`tp-pool ${pick ? 'picking' : ''}`}>
        {gamesFor(st).filter((g) => !g.soon).map((g) => {
          const why = setup.out[g.id];
          const n = setup.picked.indexOf(g.id) + 1;
          return (
            <li key={g.id}>
              <button className={pick && n ? 'on' : ''} aria-pressed={pick ? n > 0 : undefined} disabled={!pick || !!why || (!n && setup.picked.length >= st.tour.count)} data-out={why ? '' : undefined} onClick={set({ toggle: g.id })}>
                {g.icon}<span><b>{g.name}</b>{why && <small>{why}</small>}</span>{pick && n > 0 && <i>{n}</i>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
