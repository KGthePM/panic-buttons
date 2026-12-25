// Which line a DJ says next: random, but nothing comes back until the whole
// station has been heard. `heard` is what this TV has already played.
// A station's story comes in order, never two parts in a row, and is spread over
// all the other lines. The late lines only come when it's `late`.
const LATE_ODDS = 1 / 3; // so on shuffle not every station gets serious at once

export function drawLine(all, heard, late = false, rnd = Math.random) {
  const clips = all.filter((c) => late || !c.late);
  const last = heard.filter((f) => clips.some((c) => c.file === f)).at(-1); // on this station
  let left = clips.filter((c) => !heard.includes(c.file));
  let kept = heard;
  if (!left.length) {
    left = clips.filter((c) => c.file !== last || clips.length === 1);
    kept = heard.filter((f) => !all.some((c) => c.file === f));
  }
  const pick = (from) => from[Math.floor(rnd() * from.length)] ?? null;
  const story = left.filter((c) => c.story).sort((a, b) => a.story - b.story);
  const serious = left.filter((c) => c.late);
  const loose = left.filter((c) => !c.story && !c.late);
  const inStory = clips.find((c) => c.file === last)?.story;
  let clip;
  if (serious.length && rnd() < LATE_ODDS) clip = pick(serious);
  else if (story.length && !(inStory && loose.length) && rnd() < (2 * story.length) / (story.length + loose.length)) [clip] = story;
  else {
    // Another host than last time, on a station with several.
    const lastDj = clips.find((c) => c.file === heard.at(-1))?.dj;
    const fresh = loose.filter((c) => c.dj !== lastDj);
    clip = pick(fresh.length ? fresh : loose.length ? loose : left);
  }
  return { clip, heard: clip ? [...kept, clip.file] : heard };
}
