// A long line in short pieces, so nobody reads the end of a story before it's
// told, or after the boom cut it off. Broken at commas and full stops where
// possible; each piece gets its share of the time by its length.
export function pieces({ at, who, text }, until, max) {
  const clauses = text.split(/(?<=[.,?!])\s+/).flatMap((c) => {
    if (c.length <= max) return [c];
    const size = c.length / Math.ceil(c.length / max); // even parts, no lonely last word
    const out = [''];
    for (const word of c.split(' ')) {
      const last = out.at(-1);
      if (last && last.length + word.length + 1 > Math.min(max, size + 6)) out.push(word);
      else out[out.length - 1] = last ? `${last} ${word}` : word;
    }
    return out;
  });
  const lines = [];
  for (const c of clauses) {
    const last = lines.at(-1);
    // Whatever comes after a pause ("...") stays a surprise.
    if (last && (last === '...' || !last.endsWith('...')) && last.length + c.length < max) lines[lines.length - 1] = `${last} ${c}`;
    else lines.push(c);
  }
  const total = lines.join('').length;
  let done = 0;
  return lines.map((line) => {
    const piece = { at: at + ((until - at) * done) / total, who, text: line };
    done += line.length;
    return piece;
  });
}
