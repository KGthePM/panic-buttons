// 4-letter room codes: no vowels, no confusable letters.
import { randomBytes } from 'node:crypto';

const ALPHABET = 'BCDFGHJKLMNPQRSTVWXZ';

export function makeRoomCode(taken) {
  for (let i = 0; i < 1000; i++) {
    let code = '';
    for (let j = 0; j < 4; j++) {
      code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    }
    if (!taken.has(code)) return code;
  }
  throw new Error('Could not generate a unique room code');
}

export function makeToken() {
  // Random join token, 24 hex chars.
  return randomBytes(12).toString('hex');
}
