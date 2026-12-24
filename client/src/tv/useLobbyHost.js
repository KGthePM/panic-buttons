// Lily at the door (lobby-host.js says what about). The TV only, between games. Unlike
// the game hosts she waits for sound: a welcome nobody hears is a waste of a welcome.
import { useEffect, useRef } from 'react';
import { djBusy } from '../audio/djs.js';
import { hostBusy, hushHost, sayHost } from '../audio/host.js';
import { musicOnAir } from '../audio/music.js';
import { soundOn } from '../audio/sound.js';
import { canBeHeard, isLobby, lookAround, newDoor, notice, said, whatNow } from './lobby-host.js';

const LONG = 'pb_lily_long'; // when this TV last heard the long welcome
const ROOM = 'pb_lily_room'; // the room that had its welcome
const CAPTION = 60;
const load = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const save = (key, v) => { try { localStorage.setItem(key, v); } catch { /* then she says it again */ } };

export function useLobbyHost(st) {
  const door = useRef(null);
  door.current ??= newDoor();
  const lobby = isLobby(st?.phase);
  const on = !!st?.radio.djs;

  useEffect(() => { if (st) notice(door.current, lookAround(st, musicOnAir()), Date.now()); }, [st]);
  // Never over the countdown. A game's own host starts after this.
  useEffect(() => { if (!lobby || !on) hushHost(); }, [lobby, on]);
  useEffect(() => {
    if (!lobby || !on) return undefined;
    const t = setInterval(() => {
      const d = door.current;
      if (!d.seen || !soundOn() || hostBusy() || djBusy()) return;
      d.seen.onAir = musicOnAir();
      const now = Date.now();
      const next = whatNow(d, now, { longAt: Number(load(LONG)), opened: load(ROOM) === d.seen.room });
      if (!next) return;
      const ms = sayHost('lobby', next.moment, { delay: 600, only: next.only, fits: (c) => canBeHeard(c, d.seen), split: CAPTION });
      said(d, next.moment, now, ms);
      if (next.moment !== 'open') return;
      save(ROOM, d.seen.room);
      if (next.only.includes(0)) save(LONG, now);
    }, 500);
    return () => clearInterval(t);
  }, [lobby, on]);
}
