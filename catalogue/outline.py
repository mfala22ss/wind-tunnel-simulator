"""Measures a car's outline in a side-view photo: used by outlines.py.

The photo comes with a mask (white where the car is). From the two the outline is read off as shares of the car's length and height,
together with where its wheels stand, where the windscreen and the rear glass meet the body, the line under the windows and the colour of the paint.
measure() returns None with a reason when the photo is not a clean side view."""
import numpy as np

import curves

STRICT = dict(lean=0.035, shape=0.1, base=0.05)
LOOSE = dict(lean=0.075, shape=0.17, base=0.11)  # photos taken a little from the front or back, for cars with nothing better
SEEN = dict(lean=0.13, shape=0.2, base=0.25, eye=True)  # photos I looked at and named by hand (photo-notes.json)
STATIONS = 65  # places along the car where the height of the outline is kept


def runs(on):
    """Start and end of every run of true values."""
    edge = np.flatnonzero(np.diff(np.concatenate([[0], on.astype(int), [0]])))
    return edge[::2], edge[1::2]


def smooth(v, wide):
    k = np.hanning(2 * wide + 3)[1:-1]
    return np.convolve(np.pad(v, wide, mode='edge'), k / k.sum(), mode='valid')


def level(v, wide, how):
    return np.array([how(v[max(0, i - wide):i + wide + 1]) for i in range(len(v))])


def circle(x, y):
    """The circle nearest to the points: middle across, middle up, radius."""
    a = np.c_[x, y, np.ones(len(x))]
    p = np.linalg.lstsq(a, x * x + y * y, rcond=None)[0]
    return p[0] / 2, p[1] / 2, float(np.sqrt(max(0, p[2] + p[0] ** 2 / 4 + p[1] ** 2 / 4)))


def outline(mask, curve=None):
    """Top and bottom of the car, column by column, in pixels; from the smooth curve (curves.py) when there is one that agrees with the mask."""
    on = mask > 127
    keep = on.sum(0) > 0.03 * mask.shape[0]
    a, b = runs(keep)
    if not len(a):
        return None
    k = int(np.argmax(b - a))
    a, b = int(a[k]), int(b[k])
    part = on[:, a:b]
    top, bottom = part.argmax(0).astype(float), (part.shape[0] - part[::-1].argmax(0)).astype(float)
    fine = curve and curves.edge(curve, a, b - a)
    if fine and np.median(np.abs(fine[0] - top)) < 1.5 and np.median(np.abs(fine[1] - bottom)) < 1.5:
        top, bottom = fine
    return a, top, bottom


def wheels(bottom):
    """The two lowest lumps under the car, as circles."""
    n = len(bottom)
    under = np.median(bottom[int(0.38 * n):int(0.62 * n)])
    found = []
    for lo, hi in ((0.03, 0.45), (0.55, 0.97)):
        x = np.arange(int(lo * n), int(hi * n))
        y = bottom[x]
        low = y.max()
        if low - under < 0.012 * n:
            return None
        near = x[y > under + 0.35 * (low - under)]
        s, e = runs(np.isin(x, near))
        k = max(range(len(s)), key=lambda i: y[s[i]:e[i]].max())
        arc = x[s[k]:e[k]]
        if len(arc) < 0.04 * n:
            return None
        cx, cy, r = circle(arc.astype(float), bottom[arc])
        found.append((cx, low, r))
    return found


def corner(x, z):
    """Where a line bends in the most between its ends, and by how much: the foot of the windscreen or of the rear glass."""
    if len(x) < 5:
        return None, 0
    chord = z[0] + (z[-1] - z[0]) * (x - x[0]) / (x[-1] - x[0])
    d = chord - z
    k = int(np.argmax(d))
    return k, float(d[k])


def paint(photo, box):
    """The commonest colour of the doors."""
    x0, x1, y0, y1 = box
    p = photo[y0:y1, x0:x1].reshape(-1, 3).astype(float)
    return np.median(p, 0) if len(p) > 30 else None


def windows(photo, mask, frame, coat):
    """The line under the side windows and their ends, or None when glass and paint look alike."""
    left, x0, ground, tall, long, flip = frame
    h, w = mask.shape
    xs = np.arange(int(0.16 * long), int(0.92 * long))
    low = np.full(len(xs), np.nan)
    far = np.abs(photo.astype(float) - coat).sum(2) > 75
    for i, x in enumerate(xs):
        c = left + x
        if c >= w:
            break
        y0, y1 = int(ground - 0.93 * tall), int(ground - 0.5 * tall)
        col = far[y0:y1, c] & (mask[y0:y1, c] > 127)
        a, b = runs(col)
        if len(a):
            k = int(np.argmax(b - a))
            if b[k] - a[k] > 0.1 * tall:
                low[i] = (ground - (y0 + b[k])) / tall
    ok = np.isfinite(low)
    if ok.mean() < 0.35:
        return None
    mid = np.median(low[ok])
    ok &= np.abs(low - mid) < 0.06
    if ok.mean() < 0.33 or mid < 0.52:
        return None
    slope, base = np.polyfit(xs[ok] / long, low[ok], 1)
    if abs(slope) > 0.16 or np.std(low[ok] - slope * xs[ok] / long - base) > 0.022:
        return None
    a, b = xs[ok][0] / long, xs[ok][-1] / long
    ends = [base + slope * 0.3, base + slope * 0.7]
    return dict(belt=ends[::-1] if flip else ends, ends=[1 - b, 1 - a] if flip else [a, b])


def measure(photo, mask, row, flip=False, curve=None, limits=STRICT):
    """row: long, wide, high, base in metres. Returns (what was found, None) or (None, why not)."""
    got = outline(mask, curve)
    if got is None:
        return None, 'nothing found'
    left, top, bottom = got
    n = len(top)
    if n < 0.45 * mask.shape[1]:
        return None, 'too small'
    if left <= 1 and left + n >= mask.shape[1] - 1:
        return None, 'cut off'
    w = wheels(bottom)
    if not w:
        return None, 'no wheels'
    (a, ya, ra), (b, yb, rb) = w
    lean = (yb - ya) / (b - a)
    if abs(lean) > limits['lean']:
        return None, 'turned'
    if not limits.get('eye') and not 0.55 < ra / max(rb, 1e-6) < 1.8:  # a covered wheel shows only its foot, so this is loose
        return None, 'wheels differ'
    x = np.arange(n)
    ground = ya + lean * (x - a)
    z = ground - top
    wide = max(2, int(0.012 * n))
    z = level(level(z, wide, np.min), wide, np.max)  # aerials, mirrors and flags off
    broad = int(0.03 * n)
    flat = level(level(z, broad, np.min), broad, np.max)
    z = np.where(flat > 0.85 * np.max(z), flat, z)  # lumps on the roof narrower than 6% of the length: hatches left open, lamps, fins of aerials
    z = smooth(z, max(1, int(0.006 * n)))
    tall = float(np.max(z))
    shape = n / tall * (row['high'] / row['long'])
    if abs(shape - 1) > limits['shape']:
        return None, f'length to height off by {shape - 1:+.2f}'
    base = (b - a) / n
    if row['base'] and abs(base / (row['base'] / row['long']) - 1) > limits['base']:
        return None, f"wheelbase off by {base / (row['base'] / row['long']) - 1:+.2f}"
    at = np.linspace(0, n - 1, STATIONS)
    up = np.interp(at, x, z) / tall
    down = np.interp(at, x, smooth(ground - bottom, 2)) / tall
    coat = paint(photo, (left + int(0.4 * n), left + int(0.6 * n), int(ground[n // 2] - 0.52 * tall), int(ground[n // 2] - 0.3 * tall)))
    glass = windows(photo, mask, (left, 0, float(ground[n // 2]), tall, n, flip), coat) if coat is not None else None
    axles = [a / n, b / n]
    if flip:
        up, down, axles = up[::-1], down[::-1], [1 - axles[1], 1 - axles[0]]
    s = np.linspace(0, 1, STATIONS)
    roof = np.flatnonzero(up > 0.965)
    i, j = roof[0], roof[-1]
    k, deep = corner(s[2:i + 1], up[2:i + 1])
    cowl = [float(s[2 + k]), deep] if k is not None else [0.0, 0.0]
    k, deep = corner(s[j:STATIONS - 2], up[j:STATIONS - 2])
    deck = [float(s[j + k]), deep] if k is not None else [1.0, 0.0]
    return dict(up=up, down=down, axles=axles, tyre=min(ra, rb) / n, cowl=cowl, deck=deck, glass=glass, coat=None if coat is None else [int(v) for v in coat], shape=shape - 1, lean=lean, fine=bool(curve) and not float(top.sum()).is_integer()), None


NOSE = [0.481, 2.573, 1.213, 0.861, 0.137, -0.584]  # fitted to photos that name their side; on ones held out it was right every time the vote was above 1


def rise(up, s):
    """How far along the car the glass takes to climb from 0.72 to 0.95 of the height."""
    i = np.flatnonzero(up > 0.95)[0]
    j = np.flatnonzero(up[:i + 1] < 0.72)
    return float(s[i] - s[j[-1]]) if len(j) else 0.0


def front(photo, mask, found):
    """Above 0 when the nose is on the left, below when on the right; the size says how sure. Six signs vote: the red of the tail lamps,
    where the roof lies between the wheels, the longer overhang, the higher end (twice, wide and narrow) and the slope of the glass."""
    left, top, _ = outline(mask)
    n = len(top)
    red = []
    for lo, hi in ((0, 0.1), (0.9, 1)):
        c = slice(left + int(lo * n), left + int(hi * n))
        p = photo[:, c].astype(float)[mask[:, c] > 127]
        red.append(np.mean((p[:, 0] > 90) & (p[:, 0] > 1.9 * p[:, 1]) & (p[:, 0] > 1.7 * p[:, 2])) if len(p) else 0)
    up, (a, b) = found['up'], found['axles']
    s = np.linspace(0, 1, len(up))
    roof = np.flatnonzero(up > 0.93)
    signs = [10 * np.clip(red[1] - red[0], -0.1, 0.1) if min(red) < 0.25 else 0,
             10 * (0.5 * (s[roof[0]] + s[roof[-1]]) - 0.5 * (a + b)), 10 * ((1 - b) - a),
             5 * (up[-13:].mean() - up[:13].mean()), 5 * (up[-5:].mean() - up[:5].mean()), 5 * (rise(up, s) - rise(up[::-1], s))]
    return float(np.dot(NOSE, signs))
