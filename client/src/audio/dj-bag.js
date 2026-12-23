// Which line a DJ says next: random, but nothing comes back until the whole
// station has been heard. `heard` is what this TV has already played.
export function drawLine(clips, heard, rnd = Math.random) {
  let left = clips.filter((c) => !heard.includes(c.file));
  let kept = heard;
  if (!left.length) {
    const last = heard.at(-1);
    left = clips.filter((c) => c.file !== last || clips.length === 1);
    kept = heard.filter((f) => !clips.some((c) => c.file === f));
  }
  // Another host than last time, on a station with several.
  const lastDj = clips.find((c) => c.file === heard.at(-1))?.dj;
  const fresh = left.filter((c) => c.dj !== lastDj);
  const from = fresh.length ? fresh : left;
  const clip = from[Math.floor(rnd() * from.length)] ?? null;
  return { clip, heard: clip ? [...kept, clip.file] : heard };
}
