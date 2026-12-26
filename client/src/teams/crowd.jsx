// The two teams as the characters from Total Panic, each team in its own cape. On
// the TV they stand around; on a phone they're a list you can tap.
import { colorOf } from '../ui.jsx';
import { HeadPic, PersonPic } from '../total/figures.jsx';
import { Badge, looksOf, playersOf } from './teams.jsx';

// One player, standing. onPick: whoever is at the mouse may move them.
export function Stander({ st, p, look, pose = 'stand', onPick, note }) {
  const Tag = onPick ? 'button' : 'div';
  return (
    <Tag className={`tm-one ${p.connected ? '' : 'offline'}`} style={{ '--pc': colorOf(st, p.id) }} {...(onPick ? { type: 'button', onClick: () => onPick(p.id), 'aria-label': `${p.name}: other team` } : {})}>
      <PersonPic seat={p.color} pose={pose} look={look} />
      <b>{p.name}</b>
      {note && <small>{note}</small>}
    </Tag>
  );
}

// A team on the TV. wide and high: the room its people have, in stage pixels.
export function Crowd({ st, team, wide, high, poseOf = () => 'stand', onPick, noteOf = () => null, className = '', children }) {
  const look = looksOf(st)[team];
  const people = playersOf(st, team);
  // As large as fits, in as few rows as that takes.
  const sizeFor = (rows) => Math.min(wide / Math.ceil(people.length / rows), (high / rows - 40) / 1.2);
  const size = Math.floor(Math.min(230, people.length > 1 ? Math.max(sizeFor(1), sizeFor(2)) : sizeFor(1)));
  return (
    <section className={`tm-crowd ${className}`} style={{ '--tc': look.color, '--one': `${size}px` }}>
      <h2><Badge look={look} />{look.name}{children}</h2>
      <div className="tm-people">
        {people.length === 0 && <p>Nobody yet</p>}
        {people.map((p) => <Stander key={p.id} st={st} p={p} look={look} pose={poseOf(p)} onPick={onPick} note={noteOf(p)} />)}
      </div>
    </section>
  );
}

// Both teams next to each other on a phone. onPick: the host moves people.
export function TeamLists({ st, me, onPick }) {
  return (
    <div className="tm-lists">
      {looksOf(st).map((look, team) => (
        <section key={look.name} style={{ '--tc': look.color }}>
          <h3><Badge look={look} />{look.name}</h3>
          {playersOf(st, team).map((p) => {
            const Tag = onPick ? 'button' : 'div';
            return <Tag key={p.id} className={p.id === me ? 'me' : ''} style={{ '--pc': colorOf(st, p.id) }} {...(onPick ? { type: 'button', onClick: () => onPick(p.id), 'aria-label': `${p.name}: other team` } : {})}><HeadPic seat={p.color} /><b>{p.name}</b>{onPick && <i aria-hidden="true">{team ? '‹' : '›'}</i>}</Tag>;
          })}
        </section>
      ))}
    </div>
  );
}
