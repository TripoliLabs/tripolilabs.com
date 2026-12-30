#!/usr/bin/env python3
"""Copies the sensor box renders from Atrigrid into public/node.

    python3 scripts/import_node.py [path/to/atrigrid] [git ref, default origin/main]

Run it again whenever the box changes there. It reads the committed files of the
given ref, so work in progress in that checkout is neither read nor touched. The
renders must be a series of pictures of the box coming apart, on a transparent
background. They are copied as they are, in both sizes.
"""
import subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent
REPO = sys.argv[1] if len(sys.argv) > 1 else HERE.parent / 'atrigrid'
REF = sys.argv[2] if len(sys.argv) > 2 else 'origin/main'
FROM = 'apps/dashboard/src/assets/node'
SIZES = {'large': 'hi', 'small': 'lo'}
COUNT = 20                         # data-frames in Page.astro


def git(*args):
    return subprocess.run(['git', '-C', str(REPO), *args], check=True, capture_output=True).stdout


for size, folder in SIZES.items():
    names = sorted(git('ls-tree', '--name-only', REF, f'{FROM}/{folder}/').decode().split())
    out = HERE / 'public/node' / size
    out.mkdir(parents=True, exist_ok=True)
    for i in range(COUNT):
        (out / f'{i:02d}.webp').write_bytes(git('show', f'{REF}:{names[i * len(names) // COUNT]}'))
print(f'{COUNT} pictures from {REF} ({git("rev-parse", "--short", REF).decode().strip()})')
