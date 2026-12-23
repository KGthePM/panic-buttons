#!/usr/bin/env python3
"""Render the radio DJs' lines with Kokoro, with a radio sound on the voice.

scripts/dj_script.json has each DJ's voice, and every station's lines: "Name: what
they say", or a list of those for a conversation.

  python3 scripts/render_djs.py                          # everything, into the game
  python3 scripts/render_djs.py --out DIR --station last-call --mix     # to listen: also over the song
  python3 scripts/render_djs.py --out DIR --station last-call --voices am_onyx,bm_george   # compare voices

Into the game: client/public/audio/dj/*.mp3 and the list the TV reads,
client/src/audio/dj-clips.json. Kokoro is only needed here, never while playing.
"""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
GAME = REPO / "client/public/audio/dj"
LIST = REPO / "client/src/audio/dj-clips.json"
KOKORO_PY = Path.home() / "Applications/kokoro-tts/bin/python"
# Small speaker, hard compression, and one loudness for every DJ.
RADIO = ("highpass=f=180,lowpass=f=6500,equalizer=f=2500:t=q:w=1:g=3,"
         "acompressor=threshold=-24dB:ratio=5:attack=5:release=120:makeup=4,"
         "loudnorm=I=-16:TP=-1.5:LRA=7")
# As in client/src/audio: LEVEL.full, TALKING and the fade in music.js, VOICE in djs.js.
FULL, TALKING, FADE = 0.3, 0.25, 0.6
VOICE_GAIN = 0.6
LEAD = 2.0  # seconds of song before the DJ starts

# Runs inside Kokoro's own Python, so the model loads once.
KOKORO_SRC = r"""
import json, sys
import numpy as np, soundfile as sf
from kokoro import KPipeline
pipes = {}
def say(turn):
    lang = turn["voice"][0]
    if lang not in pipes:
        pipes[lang] = KPipeline(repo_id="hexgrad/Kokoro-82M", lang_code=lang)
    audio = np.concatenate([a for _, _, a in pipes[lang](turn["text"], voice=turn["voice"], speed=turn["speed"])])
    loud = np.where(np.abs(audio) > 0.01 * np.abs(audio).max())[0]
    audio = audio[max(0, loud[0] - 1200):loud[-1] + 4800]
    # Everyone in a conversation is equally loud.
    return audio * 0.08 / np.sqrt(np.mean(audio[np.abs(audio) > 0.01 * np.abs(audio).max()] ** 2))
for job in json.load(open(sys.argv[1])):
    sf.write(job["wav"], np.concatenate([say(t) for t in job["turns"]]), 24000, subtype="FLOAT")
"""


def ffmpeg(*args):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *map(str, args)], check=True)


def seconds(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)],
                         capture_output=True, text=True, check=True).stdout
    return float(out)


def mix(voice, song, out):
    end = LEAD + seconds(voice)
    # The music dips just before the first word and comes back after the last.
    dip = f"min(1\\,max(0\\,(t-{LEAD - FADE})/{FADE}))*min(1\\,max(0\\,({end + FADE}-t)/{FADE}))"
    ffmpeg("-t", end + 5, "-i", song, "-i", voice, "-filter_complex",
           f"[0]volume='{FULL}*(1-{1 - TALKING}*{dip})':eval=frame,aresample=44100[m];"
           f"[1]volume={VOICE_GAIN},aresample=44100,aformat=channel_layouts=stereo,adelay={int(LEAD * 1000)}:all=1[v];"
           f"[m][v]amix=inputs=2:duration=first:normalize=0,volume=1.6,alimiter=limit=0.95,afade=t=out:st={end + 3}:d=2",
           "-q:a", 3, out)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, help="somewhere else than the game")
    ap.add_argument("--station")
    ap.add_argument("--voices", help="comma-separated, instead of the DJs' own")
    ap.add_argument("--mix", action="store_true")
    args = ap.parse_args()
    if not args.out and (args.station or args.voices or args.mix):
        ap.error("the game always gets everything: use --out for a part, other voices or a mix")
    out = args.out or GAME
    out.mkdir(parents=True, exist_ok=True)

    script = json.loads((REPO / "scripts/dj_script.json").read_text())
    songs = dict(re.findall(r"id: '([^']+)'.*file: '([^']+)'", (REPO / "client/src/audio/stations.js").read_text()))
    stations = {args.station: script["stations"][args.station]} if args.station else script["stations"]

    clips = {}
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for station, lines in stations.items():
            clips[station] = []
            for n, line in enumerate(lines, 1):
                turns = [t.split(": ", 1) for t in ([line] if isinstance(line, str) else line)]
                clips[station].append({"file": f"{station}-{n}.mp3", "dj": " and ".join(dict.fromkeys(who for who, _ in turns))})
                for voice in args.voices.split(",") if args.voices else [None]:
                    name = f"{station}-{n}" + (f"-{voice}" if voice else "")
                    jobs.append({"name": name, "station": station, "wav": f"{tmp}/{name}.wav",
                                 "turns": [{**script["djs"][who], **({"voice": voice} if voice else {}), "text": text}
                                           for who, text in turns]})
        todo = Path(tmp) / "jobs.json"
        todo.write_text(json.dumps(jobs))
        subprocess.run([str(KOKORO_PY), "-W", "ignore", "-c", KOKORO_SRC, str(todo)], check=True)
        if not args.out:
            for old in out.glob("*.mp3"):
                old.unlink()
        for job in jobs:
            mp3 = out / f"{job['name']}.mp3"
            ffmpeg("-i", job["wav"], "-af", RADIO, "-ar", 44100, "-ac", 1, "-q:a", 5, mp3)
            if args.mix:
                mix(mp3, REPO / "client/public/audio/music" / songs[job["station"]], out / f"{job['name']}-mix.mp3")
            print(f"{job['name']}: {seconds(mp3):.1f}s")
    if not args.out:
        LIST.write_text(json.dumps(clips, indent=2) + "\n")


if __name__ == "__main__":
    main()
