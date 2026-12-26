// Hot Wire on the TV. ARM, LIVE and BOOM share one arena that stays mounted, so
// the wire, the players and the boom all happen in the same place; BREAK is the
// scoreboard and GAME_END the replay. During INTRO the arena waits while the hosts talk. Nothing here may hint at how long the
// fuse has left beyond wire.stage (0, 1, 2).
import { TeamBadge, endTitle } from '../teams/teams.jsx';
import { useEffect, useRef } from 'react';
import { useGame } from '../store.js';
import { colorOf } from '../ui.jsx';
import { playZap, playBoom, playStatic, useCrackle } from './wireSounds.js';
import HostCaption from '../tv/HostCaption.jsx';
import { useHost } from './useHost.js';
import { Lives, livesLeft, nameIn, reducedMotion, useEarlyBoom } from './hotwire-ui.jsx';

const VOL = 0.7; // a little under the phones: the holder's phone should be the loud one

export default function TvHotWire({ st }) {
  const wire = useGame((s) => s.wire);
  const connected = useGame((s) => s.connected);
  const paused = !!st.timer?.paused;
  const live = st.phase === 'LIVE';

  useHost(st);
  const early = useEarlyBoom(st);
  useEffect(() => { if (early) playBoom(1); }, [early?.key]);
  useCrackle(connected && live && !paused, Math.max(0, ...wire.wires.map((w) => w.stage)), 0.55);
  const passN = wire.pass?.n;
  useEffect(() => { if (passN) playZap(VOL); }, [passN]);
  const jams = wire.jammed.length;
  const prevJams = useRef(jams);
  useEffect(() => {
    if (jams > prevJams.current && live) playStatic(VOL);
    prevJams.current = jams;
  }, [jams]);
  const prevPhase = useRef(st.phase);
  useEffect(() => {
    if (st.phase === 'BOOM' && prevPhase.current === 'LIVE') playBoom(1);
    prevPhase.current = st.phase;
  }, [st.phase]);

  const caption = <HostCaption className={`hw-host ${st.phase.toLowerCase()}`} />;
  if (st.phase === 'GAME_END') return <><EndScreen st={st} />{caption}</>;
  return (
    <><div className={`hw-tv ${paused ? 'hw-paused' : ''}`}>
      {st.phase === 'BREAK' ? <Board st={st} /> : <Arena key={`arena-${st.round}`} st={st} wire={wire} paused={paused} early={early?.boom} />}
      {/* outside the arena, so the shake doesn't show its edges */}
      {(st.phase === 'BOOM' || early) && <div key={early?.key ?? `flash-${st.round}`} className="hw-white" />}
    </div>{caption}</>
  );
}

// ---------- the arena ----------
const W = 1920;
const H = 968;
const CX = W / 2;
const CY = H / 2;
const RING = { rx: 420, ry: 170 }; // the live ring round the centre text
const TILE = { w: 320, h: 150 };

// Seats sit on an ellipse, clockwise from the top in join order. 3 to 10 tiles
// never overlap at this size.
function seatPositions(ids) {
  return Object.fromEntries(ids.map((id, i) => {
    const a = -Math.PI / 2 + (i / ids.length) * Math.PI * 2;
    return [id, { x: CX + 772 * Math.cos(a), y: CY + 386 * Math.sin(a) }];
  }));
}

function Arena({ st, wire, paused, early }) {
  const { phase } = st;
  const seats = st.players.filter((p) => !p.pending);
  const pos = seatPositions(seats.map((p) => p.id));
  const boom = phase === 'BOOM' ? st.boom : early ?? null;
  const wires = phase === 'LIVE' ? wire.wires : [];
  const holders = [...new Set(wires.map((w) => w.holderId))];
  const holder = holders.length === 1 ? holders[0] : null;
  const out = new Set(st.outIds ?? []);
  const stage = Math.max(0, ...wires.map((w) => w.stage));
  const big = boom?.id ?? holder;
  const name = big ? nameIn(st, big) : '';
  const gone = (id) => seats.find((p) => p.id === id)?.connected === false;

  return (
    <div className={`hw-arena s${stage} ${boom ? 'booming' : ''}`}>
      <WireCanvas
        phase={phase}
        paused={paused}
        stage={stage}
        holderIds={holders}
        pass={phase === 'LIVE' ? wire.pass : null}
        pos={pos}
        alive={seats.filter((p) => !out.has(p.id)).map((p) => p.id)}
        colors={Object.fromEntries(seats.map((p) => [p.id, colorOf(st, p.id)]))}
      />
      <div className="hw-center">
        {phase === 'INTRO' && <div className="hw-c-big">Hot Wire</div>}
        {phase === 'ARM' && <><div className="hw-c-big">Round {st.round}</div><div className="hw-c-sub">{st.two ? 'Phones up. Two wires.' : 'Phones up. The wire is live.'}</div></>}
        {!boom && holder && (
          <>
            <div className="hw-c-name" style={{ color: colorOf(st, holder), '--len': Math.max(6, name.length) }}>{name}</div>
            <div className="hw-c-sub">{`has ${wires.length > 1 ? 'BOTH wires' : 'the wire'}${gone(holder) ? ', but is offline' : ''}`}</div>
          </>
        )}
        {!boom && holders.length > 1 && (
          <>
            {holders.map((id) => <div key={id} className="hw-c-name two" style={{ color: colorOf(st, id), '--len': Math.max(8, nameIn(st, id).length) }}>{nameIn(st, id)}</div>)}
            <div className="hw-c-sub">have the wires</div>
          </>
        )}
        {boom && (
          <>
            <div className="hw-c-name" style={{ color: colorOf(st, boom.id), '--len': Math.max(6, name.length) }}>{name}</div>
            <div className="hw-c-boom">{boom.out ? 'is out!' : 'loses a life'}</div>
            {!boom.out && <div className="hw-c-sub">{livesLeft(boom.livesLeft)}</div>}
          </>
        )}
      </div>
      {seats.map((p) => {
        const hit = boom?.id === p.id;
        const cls = [
          'hw-seat',
          holders.includes(p.id) && !hit ? 'holder' : '',
          hit ? 'cracked' : '',
          out.has(p.id) && !hit ? 'out' : '',
          wire.jammed.includes(p.id) && phase === 'LIVE' ? 'jammed' : '',
          p.connected ? '' : 'offline',
        ].join(' ');
        return (
          <div key={p.id} className={cls} data-pid={p.id} style={{ left: pos[p.id].x, top: pos[p.id].y, '--pc': colorOf(st, p.id), '--len': Math.max(9, p.name.length) }}>
            <TeamBadge st={st} id={p.id} className="tm-corner" />
            <div className="hw-seat-name">{p.name}</div>
            <div className="hw-seat-row">
              {out.has(p.id) && !hit
                ? <span className="hw-seat-tag">Spark</span>
                : <Lives n={st.lives?.[p.id] ?? 0} max={st.maxLives ?? 0} popped={hit} />}
              {!p.connected && !p.bot && <span className="hw-seat-off">offline</span>}
            </div>
            {wire.jammed.includes(p.id) && phase === 'LIVE' && <div className="hw-noise" aria-label="jammed" />}
            {hit && <Crack />}
          </div>
        );
      })}
    </div>
  );
}

function Crack() {
  return (
    <svg className="hw-crack" viewBox="0 0 320 150" preserveAspectRatio="none" aria-hidden="true">
      <path d="M168 70 L128 44 L96 52 L60 18 L42 0 M168 70 L196 38 L190 14 L206 0 M168 70 L226 78 L262 62 L320 74 M168 70 L182 108 L172 128 L186 150 M168 70 L118 92 L84 88 L40 116 L0 112 M128 44 L118 92 M226 78 L182 108 M96 52 L84 88 M262 62 L286 110 L276 150" />
    </svg>
  );
}

// ---------- drawing the wire ----------
const rand = (a, b) => a + Math.random() * (b - a);

// A jagged line from a to b: midpoint displacement, `amp` px of wander.
function boltPath(a, b, amp) {
  let pts = [a, b];
  for (let step = 0; step < 5; step++) {
    const next = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const off = rand(-amp, amp);
      next.push({ x: (p.x + q.x) / 2 - ((q.y - p.y) / len) * off, y: (p.y + q.y) / 2 + ((q.x - p.x) / len) * off }, q);
    }
    pts = next;
    amp /= 2;
  }
  return pts;
}
function strokePts(g, pts, color, width, alpha) {
  g.globalAlpha = alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.stroke();
}
function drawBolt(g, pts, color, scale = 1) {
  strokePts(g, pts, color, 26 * scale, 0.14);
  strokePts(g, pts, color, 12 * scale, 0.4);
  strokePts(g, pts, '#FFF8DC', 4.5 * scale, 1);
}
const onRing = (toward) => {
  const a = Math.atan2((toward.y - CY) / RING.ry, (toward.x - CX) / RING.rx);
  return { x: CX + RING.rx * Math.cos(a), y: CY + RING.ry * Math.sin(a) };
};
// Where the line from the centre meets the seat's tile.
const tileEdge = (p) => {
  const dx = CX - p.x;
  const dy = CY - p.y;
  const k = Math.min(TILE.w / 2 / (Math.abs(dx) || 1), TILE.h / 2 / (Math.abs(dy) || 1));
  return { x: p.x + dx * k, y: p.y + dy * k };
};

const FLIGHT_MS = 320;
const REDRAW_MS = [95, 60, 34]; // how often the wire changes shape, per stage
const SPARKS_PER_S = [22, 60, 140];

function WireCanvas(props) {
  const ref = useRef(null);
  const now = useRef(props);
  now.current = props;
  const flights = useRef([]);

  // A pass that just happened starts a flight (not one from before a refresh).
  const passN = props.pass?.n;
  useEffect(() => {
    if (!passN || reducedMotion()) return;
    const { pass, pos } = now.current;
    flights.current.push({ to: pass.to, a: pos[pass.from] ?? { x: CX, y: CY }, b: pos[pass.to], color: now.current.colors[pass.to], t: 0 });
  }, [passN]);

  const still = reducedMotion();
  // Reduced motion: one drawing per change instead of a loop.
  const stillKey = still ? `${props.phase}|${props.holderIds}|${props.stage}|${props.alive.length}` : '';
  useEffect(() => {
    const g = ref.current.getContext('2d');
    g.lineCap = 'round';
    g.lineJoin = 'round';
    let raf;
    let last = performance.now();
    let sinceShape = 1e9;
    let shape = null;
    let sparks = [];

    const reshape = () => {
      const { phase, holderIds, pos, alive, colors, stage } = now.current;
      shape = { bolts: [], ring: [], ends: [] };
      if (phase === 'BOOM') return;
      // the ring round the centre
      const color = holderIds.length === 1 ? colors[holderIds[0]] : '#FFC83D';
      const wobble = [5, 9, 15][stage];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2;
        const r = 1 + rand(-wobble, wobble) / RING.rx;
        shape.ring.push({ x: CX + RING.rx * r * Math.cos(a), y: CY + (RING.ry + rand(-wobble, wobble)) * Math.sin(a) });
      }
      shape.ring[72] = shape.ring[0];
      shape.ringColor = color;
      if (phase === 'ARM' || phase === 'INTRO') {
        // Nobody holds it yet: it licks at one player after another.
        const a = pos[alive[(Math.random() * alive.length) | 0]];
        const b = pos[alive[(Math.random() * alive.length) | 0]];
        for (const p of [a, b]) if (p) shape.bolts.push({ pts: boltPath(onRing(p), tileEdge(p), 60), color: '#FFC83D', scale: 0.8 });
      } else {
        for (const id of holderIds) {
          if (!pos[id] || flights.current.some((f) => f.to === id)) continue; // still in the air
          const s = onRing(pos[id]);
          const e = tileEdge(pos[id]);
          shape.ends.push(e);
          shape.bolts.push({ pts: boltPath(s, e, 34 + stage * 16), color: colors[id], scale: 1 + stage * 0.3 });
          for (let i = 0; i < 1 + stage; i++) shape.bolts.push({ pts: boltPath(s, e, 70 + stage * 26), color: colors[id], scale: 0.45 });
        }
      }
    };

    const draw = (dt) => {
      const { phase, stage } = now.current;
      sinceShape += dt;
      if (sinceShape > (phase === 'ARM' || phase === 'INTRO' ? 130 : REDRAW_MS[stage])) { sinceShape = 0; reshape(); }
      g.clearRect(0, 0, W, H);
      if (shape.ring.length) drawBolt(g, shape.ring, shape.ringColor, 0.55 + stage * 0.2);
      for (const b of shape.bolts) drawBolt(g, b.pts, b.color, b.scale);

      for (const f of flights.current) {
        f.t += dt;
        const p = Math.min(1, f.t / FLIGHT_MS);
        const at = (k) => ({ x: f.a.x + (f.b.x - f.a.x) * k, y: f.a.y + (f.b.y - f.a.y) * k });
        const head = at(p);
        drawBolt(g, boltPath(at(Math.max(0, p - 0.55)), head, 46), f.color, 1.7);
        g.globalAlpha = 1;
        g.fillStyle = '#FFFFFF';
        g.beginPath();
        g.arc(head.x, head.y, 20, 0, Math.PI * 2);
        g.fill();
        for (let i = 0; i < 3; i++) sparks.push(newSpark(head));
        if (p >= 1) { f.done = true; sinceShape = 1e9; }
      }
      flights.current = flights.current.filter((f) => !f.done);
      if (!still) {
        for (const end of shape.ends) {
          let n = (SPARKS_PER_S[stage] * dt) / 1000;
          while (n > 0) { if (Math.random() < n) sparks.push(newSpark(end)); n -= 1; }
        }
      }

      g.lineWidth = 4;
      g.strokeStyle = '#FFE9A8';
      sparks = sparks.filter((s) => (s.life -= dt) > 0);
      for (const s of sparks) {
        s.vy += dt * 0.0016;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        g.globalAlpha = Math.min(1, s.life / 220);
        g.beginPath();
        g.moveTo(s.x, s.y);
        g.lineTo(s.x - s.vx * 26, s.y - s.vy * 26);
        g.stroke();
      }
      g.globalAlpha = 1;
    };
    const newSpark = (p) => ({ x: p.x, y: p.y, vx: rand(-0.55, 0.55), vy: rand(-0.7, 0.25), life: rand(200, 620) });

    if (still) { draw(0); return undefined; }
    const tick = (t) => {
      const dt = Math.min(60, t - last);
      last = t;
      draw(dt);
      raf = requestAnimationFrame(tick);
    };
    // Paused: keep the last frame on screen and stop the loop.
    if (props.paused) { if (!shape) draw(0); return undefined; }
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [props.paused, stillKey]);

  return <canvas ref={ref} width={W} height={H} className="hw-canvas" aria-hidden="true" />;
}

// ---------- scoreboard ----------
function Board({ st }) {
  const booms = st.booms ?? [];
  const hit = new Set(booms.map((b) => b.id));
  const deltas = st.roundResult?.deltas ?? {};
  const clutch = (st.clutch ?? []).map((id) => nameIn(st, id));
  const seats = st.players.filter((p) => !p.pending)
    .sort((a, b) => (st.lives?.[b.id] ?? 0) - (st.lives?.[a.id] ?? 0) || b.score - a.score);
  return (
    <div className={`hw-board ${seats.length > 8 ? 'tall' : ''}`}>
      {clutch.length > 0 ? (
        <div className="hw-shout"><b>Clutch!</b><span>{clutch.join(' and ')} passed it with under 2 seconds to go. +1</span></div>
      ) : (
        <div className="hw-shout plain">
          <b>{[...hit].map((id, i) => <span key={id}>{i > 0 && ' & '}<span style={{ color: colorOf(st, id) }}>{nameIn(st, id)}</span></span>)}</b>
          <span>{booms.length === 1 && booms[0].out ? 'is out, and comes back as a Spark' : booms.length > 1 && hit.size === 1 ? 'blew up twice' : 'blew up'}</span>
        </div>
      )}
      <div className={`hw-rows ${seats.length > 5 ? 'two' : ''}`} style={{ '--rows': Math.ceil(seats.length / (seats.length > 5 ? 2 : 1)) }}>
        {seats.map((p) => {
          const n = st.lives?.[p.id] ?? 0;
          return (
            <div key={p.id} className={`hw-row ${n ? '' : 'out'} ${hit.has(p.id) ? 'hit' : ''}`} style={{ '--pc': colorOf(st, p.id), '--len': Math.max(9, p.name.length) }}>
              <span className="hw-row-name"><TeamBadge st={st} id={p.id} />{p.name}</span>
              {n ? <Lives n={n} max={st.maxLives} popped={hit.has(p.id)} /> : <span className="hw-seat-tag">Spark</span>}
              <span className="hw-row-delta">{deltas[p.id] ? `+${deltas[p.id]}` : ''}</span>
              <span className="hw-row-score">{p.score}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- end ----------
function EndScreen({ st }) {
  const end = st.end ?? {};
  const booms = end.booms ?? [];
  const deltas = end.finalDeltas ?? {};
  const ranked = [...st.players].filter((p) => !p.pending).sort((a, b) => b.score - a.score);
  const Name = ({ id }) => <b style={{ color: colorOf(st, id) }}>{nameIn(st, id)}</b>;
  const byTeam = endTitle(st);
  const winner = end.winner && !byTeam ? nameIn(st, end.winner) : null;
  return (
    <div className={`hw-tv hw-endscreen ${booms.length > 12 ? 'dense' : ''} ${booms.length > 20 ? 'packed' : ''} ${ranked.length > 8 ? 'many' : ''}`}>
      <h1 className="hw-winner" style={{ color: winner ? colorOf(st, end.winner) : undefined, '--len': Math.max(10, (byTeam ?? `${winner ?? 'Game'} wins`).length) }}>
        {byTeam ?? (winner ? `${winner} wins` : 'Game over')}
      </h1>
      <div className="hw-endcols">
        <section>
          <h2 className="hw-h2">Every boom</h2>
          {booms.length === 0 && <p className="lead">Nobody blew up.</p>}
          <ol className="hw-replay" style={{ '--cols': booms.length > 20 ? 5 : booms.length > 12 ? 4 : booms.length > 4 ? 3 : 2 }}>
            {booms.map((b, i) => (
              <li key={i} className={b.livesLeft <= 0 ? 'out' : ''} style={{ '--pc': colorOf(st, b.id), '--d': `${i * 90}ms`, '--len': Math.max(6, nameIn(st, b.id).length) }}>
                <span className="hw-rp-n">{b.round}</span>
                <span className="hw-rp-name">{nameIn(st, b.id)}</span>
                <span className="hw-rp-note">
                  {b.livesLeft <= 0 ? 'Out' : livesLeft(b.livesLeft)}
                  {/* A late boom can have nine Sparks on it: a count reads better than a wall of names. */}
                  {b.jammedBy?.length > 2 && <span className="hw-rp-jam">, jammed by {b.jammedBy.length} Sparks</span>}
                  {(b.jammedBy?.length === 1 || b.jammedBy?.length === 2) && <span className="hw-rp-jam">, jammed by {b.jammedBy.map((id, j) => <span key={id}>{j > 0 && ', '}<Name id={id} /></span>)}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="hw-h2">Points</h2>
          <ol className="hw-final">
            {ranked.map((p) => (
              <li key={p.id} style={{ '--pc': colorOf(st, p.id) }}>
                <span className="place">{ranked.filter((q) => q.score > p.score).length + 1}</span>
                <span className="hw-row-name"><TeamBadge st={st} id={p.id} />{p.name}</span>
                <span className="hw-row-delta">{deltas[p.id] ? `+${deltas[p.id]}` : ''}</span>
                <span className="hw-row-score">{p.score}</span>
              </li>
            ))}
          </ol>
          <p className="hw-key">+5 for {byTeam ? 'surviving' : 'winning'}, +1 for each jam that hit</p>
        </section>
      </div>
    </div>
  );
}
