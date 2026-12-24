#!/usr/bin/env python3
"""Render the radio DJs' lines with Kokoro, with a radio sound on the voice.

scripts/dj_script.json has each DJ's voice, and every station's lines: "Name: what
they say", or a list of those for a conversation. "games" has what the hosts say
during a game, by moment.

  python3 scripts/render_djs.py                          # everything, into the game
  python3 scripts/render_djs.py --out DIR --station last-call --mix     # to listen: also over the song
  python3 scripts/render_djs.py --out DIR --station last-call --voices am_onyx,bm_george   # compare voices
  python3 scripts/render_djs.py --game dont-move         # what a game's hosts say, into the game (--out DIR to listen first)

Into the game: client/public/audio/dj/*.mp3 and the list the TV reads,
client/src/audio/dj-clips.json. The hosts' lines go to audio/host and host-clips.json,
with the text for the captions. Kokoro is only needed here, never while playing.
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
HOST = REPO / "client/public/audio/host"
HOST_LIST = REPO / "client/src/audio/host-clips.json"
KOKORO_PY = Path.home() / "Applications/kokoro-tts/bin/python"
# Small speaker, hard compression, and one loudness for every DJ.
RADIO = ("highpass=f=180,lowpass=f=6500,equalizer=f=2500:t=q:w=1:g=3,"
         "acompressor=threshold=-24dB:ratio=5:attack=5:release=120:makeup=4,"
         "loudnorm=I=-16:TP=-1.5:LRA=7")
# For a DJ with "clean": in the room, not on the radio.
CLEAN = "highpass=f=70,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=150:makeup=2,loudnorm=I=-16:TP=-1.5:LRA=7"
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
def in_a_jar(x):
    # Dull, with a glassy ring: every sound comes back off the wall a few times.
    x = np.convolve(x, np.hanning(9) / np.hanning(9).sum(), "same")
    out = np.concatenate([x, np.zeros(2400)])
    for ms, loud in [(4.1, .55), (7.3, .4), (11.9, .3), (19, .22), (31, .14), (47, .08)]:
        n = int(ms * 24)
        out[n:n + len(x)] += loud * x
    return out
def say(turn):
    # "lang": "a" lets a Spanish or Italian voice speak English, with its accent.
    lang = turn.get("lang", turn["voice"][0])
    if lang not in pipes:
        pipes[lang] = KPipeline(repo_id="hexgrad/Kokoro-82M", lang_code=lang)
    audio = np.concatenate([a for _, _, a in pipes[lang](turn["text"], voice=turn["voice"], speed=turn["speed"])])
    loud = np.where(np.abs(audio) > 0.01 * np.abs(audio).max())[0]
    audio = audio[max(0, loud[0] - 1200):loud[-1] + 4800]
    if turn.get("jar"):
        audio = in_a_jar(audio)
    # Everyone in a conversation is equally loud.
    return audio * 0.08 / np.sqrt(np.mean(audio[np.abs(audio) > 0.01 * np.abs(audio).max()] ** 2))
for job in json.load(open(sys.argv[1])):
    turns = [say(t) for t in job["turns"]]
    sf.write(job["wav"], np.concatenate(turns), 24000, subtype="FLOAT")
    for n, t in enumerate(turns):
        sf.write(f"{job['wav']}.{n}.wav", t, 24000, subtype="FLOAT")
    json.dump([len(t) / 24000 for t in turns], open(job["wav"] + ".json", "w"))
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


# { game: { moment: [{ file, dj, s: seconds, turns: [{ at, who, text }] }] } }
def save_host(game, moments, jobs):
    done = {j["name"]: j for j in jobs}
    lists = json.loads(HOST_LIST.read_text()) if HOST_LIST.exists() else {}
    lists[game] = {}
    for moment, lines in moments.items():
        lists[game][moment] = []
        for n, line in enumerate(lines, 1):
            job = done[f"{game}-{moment}-{n}"]
            turns, at = [], 0
            for turn, long in zip([line] if isinstance(line, str) else line, json.loads(Path(job["wav"] + ".json").read_text())):
                who, text = turn.split(": ", 1)
                turns.append({"at": round(at, 2), "who": who, "text": text})
                at += long
            lists[game][moment].append({"file": f"{job['name']}.mp3", "dj": " and ".join(dict.fromkeys(t["who"] for t in turns)),
                                        "s": round(job["s"], 2), "turns": turns})
    HOST_LIST.write_text(json.dumps(lists, indent=1, ensure_ascii=False) + "\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, help="somewhere else than the game")
    ap.add_argument("--station")
    ap.add_argument("--game")
    ap.add_argument("--only", help="with --game and --out: just these lines again, like zap-3,color-1")
    ap.add_argument("--voices", help="comma-separated, instead of the DJs' own")
    ap.add_argument("--mix", action="store_true")
    args = ap.parse_args()
    if not args.out and (args.station or args.voices or args.mix):
        ap.error("the game always gets everything: use --out for a part, other voices or a mix")
    if args.game and (args.station or args.mix):
        ap.error("--game goes without --station and --mix")
    if args.only and not (args.game and args.out):
        ap.error("--only goes with --game and --out")
    out = args.out or (HOST if args.game else GAME)
    out.mkdir(parents=True, exist_ok=True)

    script = json.loads((REPO / "scripts/dj_script.json").read_text())
    songs = dict(re.findall(r"id: '([^']+)'.*file: '([^']+)'", (REPO / "client/src/audio/stations.js").read_text()))
    stations = {args.station: script["stations"][args.station]} if args.station else script["stations"]

    if args.game:
        stations = {f"{args.game}-{moment}": lines for moment, lines in script["games"][args.game].items()}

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
        if args.only:
            jobs = [j for j in jobs if j["name"].removeprefix(f"{args.game}-") in args.only.split(",")]
        todo = Path(tmp) / "jobs.json"
        todo.write_text(json.dumps(jobs))
        subprocess.run([str(KOKORO_PY), "-W", "ignore", "-c", KOKORO_SRC, str(todo)], check=True)
        if not args.out:
            for old in out.glob(f"{args.game}-*.mp3" if args.game else "*.mp3"):
                old.unlink()
        for job in jobs:
            mp3 = out / f"{job['name']}.mp3"
            if any(t.get("clean") for t in job["turns"]):  # everyone gets their own sound
                files = [arg for n in range(len(job["turns"])) for arg in ("-i", f"{job['wav']}.{n}.wav")]
                own = ";".join(f"[{n}]{CLEAN if t.get('clean') else RADIO},aresample=44100[t{n}]" for n, t in enumerate(job["turns"]))
                joined = "".join(f"[t{n}]" for n in range(len(job["turns"])))
                ffmpeg(*files, "-filter_complex", f"{own};{joined}concat=n={len(job['turns'])}:v=0:a=1[out]", "-map", "[out]", "-ar", 44100, "-ac", 1, "-q:a", 5, mp3)
            else:
                ffmpeg("-i", job["wav"], "-af", RADIO, "-ar", 44100, "-ac", 1, "-q:a", 5, mp3)
            if args.mix:
                mix(mp3, REPO / "client/public/audio/music" / songs[job["station"]], out / f"{job['name']}-mix.mp3")
            job["s"] = seconds(mp3)
            print(f"{job['name']}: {job['s']:.1f}s")
        if args.game and not args.out:
            save_host(args.game, script["games"][args.game], jobs)
    if not args.out and not args.game:
        LIST.write_text(json.dumps(clips, indent=2) + "\n")


if __name__ == "__main__":
    main()
