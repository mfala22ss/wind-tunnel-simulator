"""Traces every photo that may show a car of the catalogue and keeps the best one for each car.

python3 outlines.py <match.json> <meta.json> <photos folder> <masks folder> > outlines.json
Needs numpy and Pillow. A photo that fits several generations goes to the one whose published length, height and wheelbase it fits clearly better, or to none."""
import hashlib
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image

import outline

NOTES = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'photo-notes.json')))  # photos looked at by eye: the nose's side, 'no' when it is not that car, or 'side: car' when I named the car myself
ERROR = lambda f, row: abs(f['shape']) + (1.6 * abs((f['axles'][1] - f['axles'][0]) / (row['base'] / row['long']) - 1) if row['base'] else 0.03) + 0.6 * abs(f['lean'])
SURE = 1  # a weaker vote on where the nose is needs a look by eye
CLEAR = 0.02  # how much better the best generation must fit than the next


def facing(name, cats):
    """Which way the nose points, from what I saw in the photo or from its own title and categories: 1 left, -1 right, 0 not said."""
    if name in NOTES:
        return {'left': 1, 'right': -1}[NOTES[name].split(':')[0]]
    title, text = name.lower(), (name + ' ' + ' '.join(cats)).lower()
    left, right = 'facing left' in text, 'facing right' in text
    if not (left or right):
        left, right = (bool(re.search(rf'\b{w}\b(?![- ]?hand)', title)) for w in ('left', 'right'))
    return 0 if left == right else 1 if left else -1


def chosen(name, rows):
    """The car I named when I looked at the photo."""
    car = NOTES.get(name, '').partition(': ')[2]
    return [(9, i) for i, r in enumerate(rows) if r[0] == car][:1]


def one(job):
    name, key, folder, masks, rows, cats = job
    photo, mask = f'{folder}/{key}.jpg', f'{masks}/{key}.png'
    if not (os.path.exists(photo) and os.path.exists(mask)):
        return name, [], 'no picture'
    if NOTES.get(name) == 'no':
        return name, [], 'looked at and refused'
    p, m = np.array(Image.open(photo).convert('RGB')), np.array(Image.open(mask).convert('L'))
    if p.shape[:2] != m.shape:
        return name, [], 'sizes differ'
    named = NOTES.get(name, '').partition(': ')[2]
    tiers = ((0, outline.STRICT), (1, outline.LOOSE)) + (((1, outline.SEEN),) if named else ())
    curve = f'{masks}/../curves/{key}.svg'
    curve = curve if os.path.exists(curve) else None
    good, why = [], ''
    for score, i, r in rows:
        row = dict(long=r[5], wide=r[6], high=r[7], base=r[8])
        for turned, limits in tiers:
            f, why_ = outline.measure(p, m, row, curve=curve, limits=limits)
            if f:
                break
            why = why_ if not turned else why
        else:
            continue
        known, vote = facing(name, cats), outline.front(p, m, f)
        if (known or np.sign(vote)) < 0:
            f, _ = outline.measure(p, m, row, flip=True, curve=curve, limits=limits)
        f['sure'], f['turned'] = 9 if known else abs(float(vote)), turned
        if f['sure'] < SURE:
            why = 'which end is the nose'
            continue
        good.append((ERROR(f, row), score, i, f))
    good.sort(key=lambda g: g[0])
    if len(good) > 1 and good[1][0] - good[0][0] < CLEAR and len(rows) > 1:
        return name, [], 'which generation'
    return name, [(e, s, i, f) for e, s, i, f in good[:1]], why


def main(match, meta, folder, masks):
    m, meta = json.load(open(match)), json.load(open(meta))
    rows = m['rows']
    jobs = [(n, hashlib.md5(n.encode()).hexdigest()[:16], folder, masks, [(s, i, rows[i]) for s, i in (chosen(n, rows) or c)], meta[n]['cats']) for n, c in m['out'].items()]
    best, reasons = {}, {}
    with ProcessPoolExecutor(8) as pool:
        for name, found, why in pool.map(one, jobs, chunksize=8):
            if not found:
                reasons[why.split(' off')[0]] = reasons.get(why.split(' off')[0], 0) + 1
            for e, s, i, f in found:
                f = {k: (np.round(v, 4).tolist() if isinstance(v, np.ndarray) else v) for k, v in f.items()}
                best.setdefault(i, []).append(dict(f, error=round(e, 4), photo=name, by=meta[name].get('by', ''), licence=meta[name].get('lic', '')))
    for i in best:
        best[i].sort(key=lambda f: f['error'] + (0 if f['glass'] else 0.012) + 0.2 * f['turned'])
    print(len(best), 'cars traced', reasons, file=sys.stderr)
    json.dump({rows[i][0]: v for i, v in best.items()}, sys.stdout, default=float)


if __name__ == '__main__':
    main(*sys.argv[1:5])
