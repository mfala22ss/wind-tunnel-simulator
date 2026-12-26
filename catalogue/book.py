"""Packs the traced outlines for the page and lends each untraced car the outline of the most alike traced one.

python3 book.py <outlines.json> <models-roads.js> <index_files> <credits.md>
Writes index_files/outlines-cars.js (read by road-traced.js) and the list of photos with their authors and licences."""
import json
import re
import sys
from pathlib import Path

import numpy as np

DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
FINE = 4095
WINDOW = {'Saloon': (.28, .93), 'Hatchback': (.24, .965), 'Estate': (.29, .975), 'SUV': (.26, .97), 'Sports': (.32, .93), 'Pickup': (.28, .66)}  # usual foot of the windscreen and of the rear glass
OPEN = 0.13  # a roof shorter than this share of the length is a car photographed with its roof down
SWITCH = {'Saloon': {'Sports': .5, 'Estate': 1.2}, 'Sports': {'Saloon': .5}, 'Hatchback': {'SUV': .9, 'Estate': .8}, 'Estate': {'Hatchback': .8, 'Saloon': 1.2, 'SUV': .8}, 'SUV': {'Hatchback': .9, 'Estate': .8}}


def pack(shares):
    out = ''
    for v in shares:
        k = int(round(FINE * min(1, max(0, float(v)))))
        out += DIGITS[k >> 6] + DIGITS[k & 63]
    return out


def clean(text):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', text)).replace('|', '/').strip() or 'not stated'


def shape(trace, style):
    """One photo's trace as the two short texts road-traced.js reads, or None if it cannot be a closed car."""
    up, down = np.minimum(1, trace['up']), np.maximum(0, trace['down'])
    s = np.linspace(0, 1, len(up))
    high = np.flatnonzero(up >= 0.955)
    head, end = s[high[0]], s[np.flatnonzero(up >= 0.95)[-1]]
    if end - head < OPEN or up[(s >= head) & (s <= end)].min() < 0.94:
        return None
    usual = WINDOW.get(style, (.2, .97))
    glass, (cowl, dip), (deck, drop) = trace['glass'], trace['cowl'], trace['deck']
    foot = cowl if dip > 0.02 and 0.06 < cowl < head - 0.04 else glass['ends'][0] - 0.03 if glass else usual[0]
    foot = float(np.clip(foot, 0.05, head - 0.05))
    at_foot = float(np.interp(foot, s, up))
    if glass:
        belt = [float(np.clip(v, max(.55, at_foot - .015), at_foot + .07)) for v in glass['belt']]
        belt[1] = float(np.clip(belt[1], belt[0] - .05, belt[0] + .05))
    else:
        belt = [float(np.clip(at_foot + 0.01, .56, .78))] * 2
    if drop > 0.02 and deck > end + 0.03:
        heel = deck
    else:
        after = np.flatnonzero((s > end) & (up < belt[1] + 0.02))
        heel = s[after[0]] if len(after) else 0.968
    heel = float(np.clip(heel, end + 0.02, 0.972))
    a, b = trace['axles']
    tyre = trace['tyre']
    chin = np.interp(np.linspace(0, max(0.02, a - 1.2 * tyre), 6), s, down)
    tail = np.interp(np.linspace(min(0.98, b + 1.2 * tyre), 1, 6), s, down)
    sides = glass['ends'] if glass else [0, 0]  # where the side windows start and stop, if they could be seen
    if sides[1] - sides[0] < 0.25 or sides[1] > heel or sides[0] < foot - 0.02:
        sides = [0, 0]
    return pack([*up, *chin, *tail]), pack([a, b, tyre, foot, head, end, heel, *belt, *sides])


def far(row, other):
    """How unlike two cars are: body, years, proportions, maker. Made to rank, not to measure."""
    style = 0 if row[4] == other[4] else SWITCH.get(row[4], {}).get(other[4])
    if style is None:
        return None
    ratio = 9 * abs(np.log((row[5] / row[7]) / (other[5] / other[7])))
    bases = 5 * abs(row[8] / row[5] - other[8] / other[5]) if row[8] and other[8] else 0.15
    size = 1.2 * abs(np.log(row[5] / other[5]))
    return style + ratio + bases + size + abs(row[2] - other[2]) / 12 - (0.55 if row[1] == other[1] else 0) - (0.35 if row[0].split()[:2] == other[0].split()[:2] else 0)


def main(source, models, target, credits):
    text = Path(models).read_text()
    cars = json.loads(re.search(r'cars: (\[\[.*?\]\]),\ntrucks:', text, re.S).group(1))
    by_name, found, book, own = {r[0]: i for i, r in enumerate(cars)}, json.load(open(source)), [], {}
    for name in sorted(found):
        row = cars[by_name[name]]
        for trace in found[name]:
            packed = shape(trace, row[4])
            if packed:
                own[by_name[name]] = len(book)
                book.append((name, *packed, trace['coat'], trace['photo'].replace('File:', ''), clean(trace['by']), clean(trace['licence']), trace['turned']))
                break
    of = []
    for i, row in enumerate(cars):
        if i in own:
            of.append(own[i] + 1)
            continue
        near = sorted((d + 0.1 * book[k][7], k) for k, j in ((own[j], j) for j in own) if (d := far(row, cars[j])) is not None)
        of.append(-near[0][1] - 1 if near and near[0][0] < 4 else 0)
    lines = ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in book)
    (Path(target) / 'outlines-cars.js').write_text(
        '/* Side outlines of cars measured in photos from Wikimedia Commons (credits in catalogue/PHOTOS.md) by catalogue/outline.py and packed by catalogue/book.py; read by road-traced.js.\n'
        '   list: name, outline, marks, paint colour, photo, by, licence, 1 when the photo was taken a little from the front or back. of: for each car of the catalogue in order, +n is its own outline, -n one borrowed from the most alike car, 0 none. */\n'
        f'Tunnel.OUTLINES = {{ list: [\n{lines}\n], of: {json.dumps(of, separators=(",", ":"))} }};\n')
    page = ['# Photo credits', '', 'The side outlines in `index_files/outlines-cars.js` were measured in these photos from Wikimedia Commons. No photo is included in this project.', '', '| Car | Photo | By | Licence |', '| --- | --- | --- | --- |']
    for n, _, _, _, title, by, licence, _ in book:
        page.append(f"| {n.replace('|', '/')} | [{title}](https://commons.wikimedia.org/wiki/File:{title.replace(' ', '_').replace('(', '%28').replace(')', '%29')}) | {by} | {licence} |")
    Path(credits).write_text('\n'.join(page) + '\n')
    print(len(book), 'own,', sum(b[7] for b in book), 'of them turned,', sum(v < 0 for v in of), 'borrowed,', of.count(0), 'none')


if __name__ == '__main__':
    main(*sys.argv[1:5])
