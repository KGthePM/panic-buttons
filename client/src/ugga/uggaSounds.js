// So far only the sounds you can't play without: a danger or a growl on your phone, and
// whether your word was right. The real ones come with the real screens.
import { playable } from '../audio/sound.js';
import { hiss, tone } from '../audio/synth.js';

const with_ = (fn) => (vol = 1) => { const a = playable(); if (a) fn(a.ctx, a.out, vol); };
const knock = with_((c, o, v) => { tone(c, o, 'sine', 320, 150, 0.09, 0.9 * v); hiss(c, o, 'bandpass', 1800, 900, 0.04, 0.6 * v); });
export const playKnock = (vol) => { knock(vol); setTimeout(() => knock(vol), 130); };
export const playGrowl = with_((c, o, v) => { tone(c, o, 'sawtooth', 120, 62, 0.9, 0.8 * v); hiss(c, o, 'lowpass', 700, 180, 0.9, 0.9 * v); });
export const playBonk = with_((c, o, v) => tone(c, o, 'triangle', 392, 784, 0.16, 0.6 * v));
export const playWrong = with_((c, o, v) => tone(c, o, 'square', 150, 95, 0.3, 0.35 * v));
