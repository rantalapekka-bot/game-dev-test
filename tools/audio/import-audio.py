"""Bring the third-party audio (other than the Ninja Adventure pack) into public/assets/, from downloads on disk.

Usage:  python tools/audio/import-audio.py <downloads folder>

The downloads folder holds each source unpacked in its own folder (see SOURCES below for where each comes from):
  casino/   Kenney's Casino Audio, unzipped (CC0)
  rpg/      Kenney's RPG Audio, unzipped (CC0)
  iced/     TAD's "Iced Village" archive, unzipped (CC-BY 4.0)
  elyvilon/ Elyvilon's "And the Candles Burned Low..." MP3 (CC-BY 4.0)
  snowdry/  qubodup's "4 dry snow steps", unpacked from its .7z (CC0)

Kenney's files are copied untouched, with their license files. The two CC-BY music tracks are re-encoded to Ogg
Vorbis at a lower bitrate (the originals are 7 and 6 MB MP3s), and qubodup's snow steps are evened out in loudness
(his notes say they are "very quiet and you will have to normalize them") and made 44.1 kHz mono. Each derived
folder gets a README with the source, the author, the license and what was changed. Needs ffmpeg: on the PATH, in
$FFMPEG, or from the imageio-ffmpeg Python package.
"""
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OUT = REPO / 'public' / 'assets'

# Copied untouched: (source folder, file inside it, destination under public/assets/).
COPIES = [
    ('casino', 'License.txt', 'kenney-casino/License.txt'),
    ('casino', 'Audio/card-place-1.ogg', 'kenney-casino/card-place-1.ogg'),
    ('casino', 'Audio/card-place-2.ogg', 'kenney-casino/card-place-2.ogg'),
    ('casino', 'Audio/card-place-3.ogg', 'kenney-casino/card-place-3.ogg'),
    ('casino', 'Audio/card-shuffle.ogg', 'kenney-casino/card-shuffle.ogg'),
    ('casino', 'Audio/card-slide-1.ogg', 'kenney-casino/card-slide-1.ogg'),
    ('rpg', 'license.txt', 'kenney-rpg/license.txt'),
    ('rpg', 'OGG/bookOpen.ogg', 'kenney-rpg/bookOpen.ogg'),
    ('rpg', 'OGG/bookClose.ogg', 'kenney-rpg/bookClose.ogg'),
    ('rpg', 'OGG/bookFlip1.ogg', 'kenney-rpg/bookFlip1.ogg'),
    ('rpg', 'OGG/bookFlip2.ogg', 'kenney-rpg/bookFlip2.ogg'),
    ('rpg', 'OGG/bookFlip3.ogg', 'kenney-rpg/bookFlip3.ogg'),
    ('rpg', 'OGG/doorOpen_1.ogg', 'kenney-rpg/doorOpen_1.ogg'),
]

# Music, re-encoded: (source folder, file, destination).
MUSIC = [
    ('iced', 'Iced Village.mp3', 'music/iced-village.ogg'),
    ('elyvilon', 'elyvilon_-_full_moon_over_yuletide_eve_-_10_and_the_candles_burned_low_deep_into_the_night.mp3', 'music/candles-burned-low.ogg'),
]

MUSIC_README = """# Music by others (CC-BY 4.0), re-encoded

These tracks are re-encoded to Ogg Vorbis (quality 3, about 112 kbit/s) by `tools/audio/import-audio.py`, so the game
loads faster. Nothing else was changed. Both are licensed under Creative Commons Attribution 4.0
(https://creativecommons.org/licenses/by/4.0/) and are credited in the game's credits screen and in ASSETS.md.

| File | Track | Author | Source |
|------|-------|--------|--------|
| `iced-village.ogg` | "Iced Village" | TAD | https://opengameart.org/content/iced-village |
| `candles-burned-low.ogg` | "And the Candles Burned Low Deep into the Night", from *Full Moon Over Yuletide Eve* | Elyvilon | https://opengameart.org/content/frosty-winter-holiday-comfy-storybook-theme-music-full-moon-over-yuletide-eve |
"""

STEPS_README = """# Snow steps (CC0), evened out

From "4 dry snow steps" by Iwan "qubodup" Gabovitch, https://opengameart.org/content/4-dry-snow-steps. His notes
(`info.txt`, kept here) say: "Do what you want with them or see the license as 'Public Domain Dedication' or 'CC0'."
`tools/audio/import-audio.py` raised each step to a peak of -3 dB (his notes say they are very quiet), made it
44.1 kHz mono and encoded it as Ogg Vorbis.
"""


def ffmpeg() -> str:
    if os.environ.get('FFMPEG'):
        return os.environ['FFMPEG']
    found = shutil.which('ffmpeg')
    if found:
        return found
    try:
        import imageio_ffmpeg  # type: ignore

        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        sys.exit('ffmpeg not found: put it on the PATH, set FFMPEG, or pip install imageio-ffmpeg')


def peak_db(ff: str, src: Path) -> float:
    out = subprocess.run([ff, '-hide_banner', '-i', str(src), '-af', 'volumedetect', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.search(r'max_volume: (-?[\d.]+) dB', out).group(1))


def encode(ff: str, src: Path, dst: Path, args: list[str]) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([ff, '-hide_banner', '-loglevel', 'error', '-y', '-i', str(src), '-vn', *args, '-c:a', 'libvorbis', str(dst)], check=True)


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    ff = ffmpeg()
    for folder, name, dest in COPIES:
        d = OUT / dest
        d.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src / folder / name, d)
    for folder, name, dest in MUSIC:
        encode(ff, src / folder / name, OUT / dest, ['-q:a', '3'])
    (OUT / 'music' / 'README.md').write_text(MUSIC_README, encoding='utf-8')
    steps = src / 'snowdry' / 'qubodup-snow_steps_dry'
    for i in range(1, 5):
        f = steps / f'snow_step_dry-0{i}.flac'
        gain = -3 - peak_db(ff, f)
        encode(ff, f, OUT / 'snow-steps' / f'snow-step-{i}.ogg', ['-af', f'volume={gain:.1f}dB', '-ar', '44100', '-ac', '1', '-q:a', '4'])
    shutil.copyfile(steps / 'info.txt', OUT / 'snow-steps' / 'info.txt')
    (OUT / 'snow-steps' / 'README.md').write_text(STEPS_README, encoding='utf-8')
    size = sum(p.stat().st_size for d in ['kenney-casino', 'kenney-rpg', 'music', 'snow-steps'] for p in (OUT / d).iterdir())
    print(f'Wrote {len(COPIES)} copies, {len(MUSIC)} tracks and 4 snow steps ({size // 1024} KiB) to {OUT}')


if __name__ == '__main__':
    main()
