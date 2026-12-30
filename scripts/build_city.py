#!/usr/bin/env python3
"""Writes public/city.bin: every building the page draws, and where each one lands in the logo.

    python3 scripts/build_city.py [path/to/atrigrid] [path/to/branding]

Reads Atrigrid's public terrain pack (apps/dashboard/public/planner-data) and the
shapes of the TripoliLabs mark. Needs numpy and scipy.

Everything is in metres on a flat plane: +x east, +y north, origin at the
Al-Tall clock tower. The file is little-endian int16:

    header   [buildings, targets]
    columns  x, y (m) | ground, height, radius (0.1 m) | target index
    targets  x, y (m) | radius (0.1 m)

The first target is the orange dot. A building's radius gives a circle of the
same area as its footprint. The last four "buildings" are the islands.
"""
import gzip, json, math, re, struct, sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent.parent
ATRIGRID = Path(sys.argv[1] if len(sys.argv) > 1 else HERE.parent / 'atrigrid')
BRANDING = Path(sys.argv[2] if len(sys.argv) > 2 else HERE.parent / 'branding')
sys.path.insert(0, str(BRANDING))
from tripolilabs_city_shapes_round13 import DOTS_HYBRID, OLD_CITY, OUTLINE  # noqa: E402
from tripolilabs_city_shapes_round14 import ISLANDS, ISLANDS_TIGHT, QALAMOUN, QALAMOUN_SHIFT  # noqa: E402

LAT0, LON0 = 34.43692, 35.83846
KX, KY = 111320 * math.cos(math.radians(LAT0)), 110940.0
UNIT = 90.92                       # metres per unit of the logo's grid
HEART = (471.0, -240.0)            # the logo's orange dot, on the old city
STROKE = 3.4                       # the outline's width, in logo units


def xy(lat, lon):
    return (lon - LON0) * KX, (lat - LAT0) * KY


def world(u, v):
    return HEART[0] + (u - OLD_CITY[0]) * UNIT, HEART[1] - (v - OLD_CITY[1]) * UNIT


def along(path, step, shift=(0, 0)):
    """Points every `step` units along an SVG path made of M, C and Z."""
    n = [float(v) for v in re.findall(r'-?\d+\.?\d*', path)]
    p = np.array(n).reshape(-1, 2)
    pts = [p[0]]
    for i in range(1, len(p) - 2, 3):
        a, b, c, d = p[i - 1], p[i], p[i + 1], p[i + 2]
        for t in np.linspace(0, 1, 13)[1:]:
            pts.append((1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d)
    pts.append(p[0])
    pts = np.array(pts) + shift
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    at = np.arange(0, s[-1], step)
    return np.c_[np.interp(at, s, pts[:, 0]), np.interp(at, s, pts[:, 1])]


# ---- ground and buildings ----------------------------------------------------
pack = ATRIGRID / 'apps/dashboard/public/planner-data'
b = gzip.decompress((pack / 'tripoli.agtp').read_bytes())
n = struct.unpack('<I', b[6:10])[0]
head = json.loads(b[10:10 + n])
rows, cols, bb = head['ground']['rows'], head['ground']['cols'], head['bbox']
dem = np.frombuffer(b, '<i2', rows * cols, 10 + n).reshape(rows, cols) * head['ground']['scale']
gx0, gy1 = xy(bb['north'], bb['west'])
gx1, gy0 = xy(bb['south'], bb['east'])


def ground(x, y):
    c = min(cols - 1, max(0, round((x - gx0) / (gx1 - gx0) * (cols - 1))))
    r = min(rows - 1, max(0, round((gy1 - y) / (gy1 - gy0) * (rows - 1))))
    return max(0.0, float(dem[r, c]))


out = []
for f in json.loads(gzip.decompress((pack / 'tripoli-buildings.geojson.gz').read_bytes()))['features']:
    g = f['geometry']
    for poly in [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']:
        r = np.array([xy(c[1], c[0]) for c in poly[0]])
        x, y = r[:, 0], r[:, 1]
        a = abs(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1])) / 2
        if a < 14:
            continue
        cx, cy = x[:-1].mean(), y[:-1].mean()
        out.append((cx, cy, ground(cx, cy), f['properties']['h'], min(60, math.sqrt(a / math.pi))))
city = np.array(out)

# ---- the mark ------------------------------------------------------------------
marks = [(*world(*OLD_CITY), 2.5)]
for u, v in DOTS_HYBRID:
    d = math.hypot(u - OLD_CITY[0], v - OLD_CITY[1])
    if d > 0.5:
        marks.append((*world(u, v), 1.75 + 0.75 * math.cos(2 * math.pi * d / 31)))
for u, v in np.r_[along(OUTLINE, 0.45), along(QALAMOUN, 0.45, QALAMOUN_SHIFT)]:
    marks.append((*world(u, v), STROKE / 2))
islands_at = len(marks)
for i in ISLANDS_TIGHT:
    marks.append((*world(i['x'], i['y']), 2.0 + 1.6 * i['rel']))
marks = np.array(marks)
marks[:, 2] *= UNIT

# every target gets its nearest free building; the rest join one of the targets near them
rng = np.random.default_rng(7)
target = np.full(len(city), -1)
tree = cKDTree(city[:, :2])
for t in rng.permutation(np.arange(1, islands_at)):
    k = 64
    while True:
        near = tree.query(marks[t, :2], k)[1]
        free = near[target[near] < 0]
        if len(free):
            target[free[0]] = t
            break
        k *= 4
rest = np.flatnonzero(target < 0)
near = cKDTree(marks[1:islands_at, :2]).query(city[rest, :2], 12)[1] + 1
target[rest] = near[np.arange(len(rest)), rng.integers(0, 12, len(rest))]

isl = [(*world(i['x'], i['y']), 0, 0, math.sqrt(i['area_m2'] / math.pi)) for i in ISLANDS]
city = np.r_[city, np.array(isl)]
target = np.r_[target, np.arange(islands_at, islands_at + 4)]

cols_ = [city[:, 0], city[:, 1], city[:, 2] * 10, city[:, 3] * 10, city[:, 4] * 10, target,
         marks[:, 0], marks[:, 1], marks[:, 2] * 10]
data = np.concatenate([[len(city), len(marks)], *cols_]).round().astype('<i2')
(HERE / 'public/city.bin').write_bytes(data.tobytes())
print(f'{len(city) - 4} buildings, {len(marks)} targets, {data.nbytes // 1024} KB,'
      f' {len(gzip.compress(data.tobytes())) // 1024} KB gzipped; heights to {city[:, 3].max()} m')
