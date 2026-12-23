#!/usr/bin/env python3
"""Render the radio DJs' lines with Kokoro, with a radio sound on the voice.

Lines and voices are in scripts/dj_script.json, keyed by station id. To audition
several DJs for one station, give --script another file: any keys, plus "station".

  python3 scripts/render_djs.py OUT                      # OUT/<station>-<n>.mp3, voice only
  python3 scripts/render_djs.py OUT --mix                # also OUT/<station>-<n>-mix.mp3, over the song
  python3 scripts/render_djs.py OUT --station last-call --voices am_onyx,bm_george   # compare voices
"""
import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
KOKORO_PY = Path.home() / "Applications/kokoro-tts/bin/python"
# Small speaker, hard compression, and one loudness for every DJ.
RADIO = ("highpass=f=180,lowpass=f=6500,equalizer=f=2500:t=q:w=1:g=3,"
         "acompressor=threshold=-24dB:ratio=5:attack=5:release=120:makeup=4,"
         "loudnorm=I=-16:TP=-1.5:LRA=7")
# As in client/src/audio/music.js: LEVEL.full, TALKING, and the fade.
FULL, TALKING, FADE = 0.3, 0.25, 0.6
VOICE_GAIN = 0.6
LEAD = 2.0  # seconds of song before the DJ starts

# Runs inside Kokoro's own Python, so the model loads once.
KOKORO_SRC = r"""
import json, sys
import numpy as np, soundfile as sf
from kokoro import KPipeline
pipes = {}
for job in json.load(open(sys.argv[1])):
    lang = job["voice"][0]
    pipe = pipes.setdefault(lang, None) or KPipeline(repo_id="hexgrad/Kokoro-82M", lang_code=lang)
    pipes[lang] = pipe
    audio = np.concatenate([a for _, _, a in pipe(job["text"], voice=job["voice"], speed=job["speed"])])
    loud = np.where(np.abs(audio) > 0.01 * np.abs(audio).max())[0]
    audio = audio[max(0, loud[0] - 1200):loud[-1] + 4800]
    sf.write(job["wav"], audio, 24000)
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
    ap.add_argument("out", type=Path)
    ap.add_argument("--script", type=Path, default=REPO / "scripts/dj_script.json")
    ap.add_argument("--station")
    ap.add_argument("--voices", help="comma-separated, instead of the DJ's own")
    ap.add_argument("--mix", action="store_true")
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    script = json.loads(args.script.read_text())
    songs = dict(re.findall(r"id: '([^']+)'.*file: '([^']+)'", (REPO / "client/src/audio/stations.js").read_text()))
    if args.station:
        script = {args.station: script[args.station]}

    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for station, dj in script.items():
            for voice in args.voices.split(",") if args.voices else [dj["voice"]]:
                for n, text in enumerate(dj["lines"], 1):
                    name = f"{station}-{n}" + (f"-{voice}" if args.voices else "")
                    jobs.append({"name": name, "station": dj.get("station", station), "text": text, "voice": voice,
                                 "speed": dj["speed"], "wav": f"{tmp}/{name}.wav"})
        todo = Path(tmp) / "jobs.json"
        todo.write_text(json.dumps(jobs))
        subprocess.run([str(KOKORO_PY), "-W", "ignore", "-c", KOKORO_SRC, str(todo)], check=True)
        for job in jobs:
            mp3 = args.out / f"{job['name']}.mp3"
            ffmpeg("-i", job["wav"], "-af", RADIO, "-ar", 44100, "-ac", 1, "-q:a", 4, mp3)
            if args.mix:
                mix(mp3, REPO / "client/public/audio/music" / songs[job["station"]], args.out / f"{job['name']}-mix.mp3")
            print(f"{job['name']}: {seconds(mp3):.1f}s")


if __name__ == "__main__":
    main()
