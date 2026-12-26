// How to split up and how to count: on the host's phone and on the TV.
import { socket } from '../socket.js';
import { nameIn } from '../words.js';

const HOWS = [['random', 'Random', 'tap for new teams'], ['captains', 'Captains', 'they pick'], ['bots', 'Humans vs Bots', 'all of you']];
const SCORES = [['average', 'Average', 'fair for uneven teams'], ['sum', 'Sum', 'everything added up']];

export function TeamSettings({ st }) {
  const { teams } = st;
  const seg = (key, list, label) => (
    <div className="seg" role="group" aria-label={label}>
      {list.map(([v, name, small]) => <button key={v} className={teams[key] === v ? 'on' : ''} aria-pressed={teams[key] === v} onClick={() => socket.emit('host:teamsSet', { [key]: v })}>{name} <small>{small}</small></button>)}
    </div>
  );
  return <div className="tp-setup tm-setup">{seg('how', HOWS, 'How to split up')}{seg('score', SCORES, 'Team score')}</div>;
}
// Whose turn it is to pick, or null.
export const pickLine = (st) => {
  const { turn, captains } = st.teams;
  return turn !== null && captains.every(Boolean) ? `${nameIn(st, captains[turn])}, pick somebody on your phone!` : null;
};
